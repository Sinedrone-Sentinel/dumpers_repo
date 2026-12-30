package telemetry

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	pb "github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go/internal/telemetry/telemetrypb"
)

func TestExposureAndDialAddress(t *testing.T) {
	cases := []struct {
		endpoint, exposure, dial string
	}{
		{"127.0.0.1:2942", "local", "127.0.0.1:2942"},
		{"0.0.0.0:2942", "external", "127.0.0.1:2942"},
		{"192.168.1.20:2942", "external", "127.0.0.1:2942"},
		{"[::1]:2942", "local", "127.0.0.1:2942"},
		{"[::]:2942", "external", "127.0.0.1:2942"},
	}
	for _, c := range cases {
		if got := Exposure(c.endpoint); got != c.exposure {
			t.Errorf("Exposure(%q) = %q, want %q", c.endpoint, got, c.exposure)
		}
		if got := DialAddress(c.endpoint); got != c.dial {
			t.Errorf("DialAddress(%q) = %q, want %q", c.endpoint, got, c.dial)
		}
	}
}

func writeLog(t *testing.T, dir, endpoint string) string {
	t.Helper()
	p := filepath.Join(dir, "Game.log")
	body := "<2026-12-19T14:26:15.104Z> [Notice] <Register Service> Service 'sc.game.telemetry.v1.GameTelemetryService' registered [Team_OnlineTech][gRPC]\n" +
		"<2026-12-19T14:26:15.107Z>    [sc.game.telemetry.v1.GameTelemetryService]: " + endpoint + " [Insecure]\n"
	if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestReadEndpoint(t *testing.T) {
	dir := t.TempDir()
	if ep, ok := ReadEndpoint(filepath.Join(dir, "missing.log")); ok || ep != defaultEndpoint {
		t.Fatalf("missing log: got %q %v", ep, ok)
	}
	p := writeLog(t, dir, "0.0.0.0:2942")
	ep, ok := ReadEndpoint(p)
	if !ok || ep != "0.0.0.0:2942" {
		t.Fatalf("got %q %v", ep, ok)
	}
}

func writeSettings(t *testing.T, dir, attrs, cfg string) {
	t.Helper()
	profile := filepath.Join(dir, "user", "client", "0", "Profiles", "default")
	if err := os.MkdirAll(profile, 0o755); err != nil {
		t.Fatal(err)
	}
	xml := `<Attributes>` + attrs + `</Attributes>`
	if err := os.WriteFile(filepath.Join(profile, "attributes.xml"), []byte(xml), 0o644); err != nil {
		t.Fatal(err)
	}
	if cfg != "" {
		if err := os.WriteFile(filepath.Join(dir, "user.cfg"), []byte(cfg), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func TestReadGameSettings(t *testing.T) {
	dir := t.TempDir()
	writeSettings(t, dir,
		`<Attr name="GameTelemetryEnabled" value="1"/><Attr name="GameTelemetryPassphrase" value=" secret-pass "/>`, "")
	s := ReadGameSettings(dir)
	if !s.Enabled || s.Passphrase != "secret-pass" || s.ActionsEnabled != "unknown" {
		t.Fatalf("unexpected settings %+v", s)
	}

	dir2 := t.TempDir()
	writeSettings(t, dir2,
		`<Attr name="GameTelemetryEnabled" value="1"/><Attr name="GameTelemetryPassphrase" value="x"/>`,
		"; comment\nserver.game.telemetry.trigger.actions.enabled = 1\n")
	if s := ReadGameSettings(dir2); s.ActionsEnabled != "true" {
		t.Fatalf("actions from user.cfg: %+v", s)
	}

	if s := ReadGameSettings(t.TempDir()); s.Enabled || s.Passphrase != "" {
		t.Fatalf("empty dir should be off: %+v", s)
	}
}

func TestBuilderFrame(t *testing.T) {
	b := NewBuilder()
	resp := &pb.TelemetryStreamResponse{
		Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
		Actor: &pb.ActorFrame{
			Vitals: &pb.ActorVitals{
				Health:    &pb.Gauge{Current: 45.04, Max: 100},
				Oxygen:    &pb.Gauge{Current: 100, Max: 100},
				HeartRate: 71.3,
			},
			State: &pb.ActorState{
				PlayerName: "Sinedrone",
				UecBalance: 1234,
				CrimeStat:  2,
				Location: &pb.ActorLocation{
					Hierarchy:     []*pb.LocationName{{Id: "stanton", DisplayName: "Stanton"}},
					ArmisticeZone: true,
				},
			},
		},
	}
	frame, player := b.Build(resp)
	if player != "Sinedrone" {
		t.Fatalf("player %q", player)
	}
	for _, group := range []string{"status", "vitals", "location", "crimestat", "wallet"} {
		if _, ok := frame[group]; !ok {
			t.Errorf("missing group %q in %v", group, frame)
		}
	}
	if v := frame["vitals"].(map[string]any)["health"].(float64); v != 45 {
		t.Errorf("health should round to 45, got %v", v)
	}
	if frame["wallet"].(map[string]any)["auec"].(int64) != 1234 {
		t.Errorf("wallet not carried")
	}
	if _, ok := frame["ship"]; ok {
		t.Errorf("no ship group when on foot")
	}

	// In the menu only the status group is sent, so nothing else can leak.
	menu, _ := b.Build(&pb.TelemetryStreamResponse{
		Game:  &pb.GameFrame{State: pb.GameState_GAME_STATE_FRONT_END},
		Actor: resp.Actor,
	})
	if len(menu) != 1 {
		t.Errorf("menu frame should only carry status, got %v", menu)
	}

	// Identical input gives identical bytes, so the uploader can skip unchanged frames.
	a, _ := json.Marshal(mustBuild(b, resp))
	c, _ := json.Marshal(mustBuild(b, resp))
	if string(a) != string(c) {
		t.Errorf("frames not stable")
	}
}

func TestBuilderKeepsTrackedContract(t *testing.T) {
	b := NewBuilder()
	inGame := func(contract *pb.ActorContract) *pb.TelemetryStreamResponse {
		return &pb.TelemetryStreamResponse{
			Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
			Actor: &pb.ActorFrame{
				Vitals: &pb.ActorVitals{Health: &pb.Gauge{Current: 100, Max: 100}},
				State:  &pb.ActorState{PlayerName: "Sinedrone", TrackedContract: contract},
			},
		}
	}

	first, _ := b.Build(inGame(&pb.ActorContract{
		Revision: 3,
		Details: &pb.ContractDetails{
			Title:               "Blackbox Retrieval",
			ObjectivesCompleted: 0,
			ObjectivesTotal:     2,
			CurrentObjective:    &pb.ContractObjective{Text: "Go to Keeger Belt Wreck Site"},
		},
	}))
	got, _ := first["contract"].(map[string]any)
	if got["title"] != "Blackbox Retrieval" || got["done"] != uint32(0) || got["total"] != uint32(2) {
		t.Fatalf("first contract frame: %v", first["contract"])
	}

	kept, _ := b.Build(inGame(&pb.ActorContract{Revision: 3}))
	got, _ = kept["contract"].(map[string]any)
	if got["title"] != "Blackbox Retrieval" || got["objective"] != "Go to Keeger Belt Wreck Site" {
		t.Fatalf("details should persist when the next frame omits them: %v", kept["contract"])
	}

	pending, _ := b.Build(inGame(&pb.ActorContract{Revision: 4}))
	got, _ = pending["contract"].(map[string]any)
	if got["title"] != "Blackbox Retrieval" {
		t.Fatalf("keep last details until the new revision sends them: %v", pending["contract"])
	}

	updated, _ := b.Build(inGame(&pb.ActorContract{
		Revision: 4,
		Details: &pb.ContractDetails{
			Title:               "Blackbox Retrieval",
			ObjectivesCompleted: 1,
			ObjectivesTotal:     2,
		},
	}))
	got, _ = updated["contract"].(map[string]any)
	if got["done"] != uint32(1) {
		t.Fatalf("new revision should replace details: %v", updated["contract"])
	}

	cleared, _ := b.Build(inGame(nil))
	if _, ok := cleared["contract"]; ok {
		t.Fatalf("untracked contract should clear: %v", cleared["contract"])
	}
}

func mustBuild(b *Builder, r *pb.TelemetryStreamResponse) Frame {
	f, _ := b.Build(r)
	return f
}

// fakeGame is a stand-in for the game's local telemetry service.
type fakeGame struct {
	pb.UnimplementedGameTelemetryServiceServer
	passphrase string
	mu         sync.Mutex
	frames     int
}

func (g *fakeGame) TelemetryStream(_ *pb.TelemetryStreamRequest, s grpc.ServerStreamingServer[pb.TelemetryStreamResponse]) error {
	md, _ := metadata.FromIncomingContext(s.Context())
	if got := md.Get("authorization"); len(got) == 0 || got[0] != "Bearer "+g.passphrase {
		return status.Error(codes.Unauthenticated, "bad passphrase")
	}
	tick := time.NewTicker(25 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case <-s.Context().Done():
			return nil
		case <-tick.C:
			g.mu.Lock()
			g.frames++
			n := g.frames
			g.mu.Unlock()
			err := s.Send(&pb.TelemetryStreamResponse{
				Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
				Actor: &pb.ActorFrame{
					Vitals: &pb.ActorVitals{Health: &pb.Gauge{Current: 100, Max: 100}},
					// The balance moves after a while so the uploader has a change to send.
					State: &pb.ActorState{PlayerName: "Sinedrone", UecBalance: int64(500 + 10*(n/60))},
				},
			})
			if err != nil {
				return err
			}
		}
	}
}

type recorded struct {
	path    string
	apikey  string
	bearer  string
	payload map[string]json.RawMessage
}

func TestUploaderEndToEnd(t *testing.T) {
	const passphrase = "game-passphrase-123"
	const memberKey = "dr_" + "0123456789abcdef0123456789abcdef0123456789abcdef"

	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := grpc.NewServer()
	pb.RegisterGameTelemetryServiceServer(srv, &fakeGame{passphrase: passphrase})
	go func() { _ = srv.Serve(lis) }()
	defer srv.Stop()

	var mu sync.Mutex
	var calls []recorded
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		rec := recorded{path: r.URL.Path, apikey: r.Header.Get("apikey"), bearer: r.Header.Get("Authorization")}
		_ = json.Unmarshal(raw, &rec.payload)
		mu.Lock()
		calls = append(calls, rec)
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer site.Close()

	dir := t.TempDir()
	writeLog(t, dir, lis.Addr().String())
	writeSettings(t, dir,
		`<Attr name="GameTelemetryEnabled" value="1"/><Attr name="GameTelemetryPassphrase" value="`+passphrase+`"/>`, "")

	u := Start(Options{ChannelDir: dir, SupabaseURL: site.URL, APIKey: memberKey})
	time.Sleep(3500 * time.Millisecond)
	u.Close()

	mu.Lock()
	defer mu.Unlock()
	var uploads, clears int
	for _, c := range calls {
		switch {
		case strings.HasSuffix(c.path, uploadRPCPath):
			uploads++
			if c.apikey != publicAnonKey || c.bearer != "Bearer "+publicAnonKey {
				t.Errorf("upload used the wrong site key headers")
			}
			var key string
			_ = json.Unmarshal(c.payload["p_api_key"], &key)
			if key != memberKey {
				t.Errorf("upload carried the wrong member key")
			}
			var frame map[string]json.RawMessage
			if err := json.Unmarshal(c.payload["p_frame"], &frame); err != nil {
				t.Fatalf("frame is not an object: %v", err)
			}
			var player, exposure string
			_ = json.Unmarshal(frame["player"], &player)
			_ = json.Unmarshal(frame["exposure"], &exposure)
			if player != "Sinedrone" || exposure != "local" {
				t.Errorf("frame handle/exposure wrong: %q %q", player, exposure)
			}
			if strings.Contains(string(c.payload["p_frame"]), passphrase) {
				t.Errorf("the game passphrase must never be uploaded")
			}
		case strings.HasSuffix(c.path, clearRPCPath):
			clears++
		}
	}
	// 3.5s of 20+ frames a second: at most one upload per 1.1s plus the first.
	if uploads < 2 || uploads > 4 {
		t.Errorf("expected 2-4 uploads (rate limited, change-driven), got %d", uploads)
	}
	if clears < 1 {
		t.Errorf("Close should clear the member's row")
	}
	fmt.Printf("uploads=%d clears=%d\n", uploads, clears)
}

func TestUploaderStaysQuietWhenTelemetryIsOff(t *testing.T) {
	dir := t.TempDir()
	writeSettings(t, dir, `<Attr name="GameTelemetryEnabled" value="0"/>`, "")
	hits := 0
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, uploadRPCPath) {
			hits++
		}
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer site.Close()
	u := Start(Options{ChannelDir: dir, SupabaseURL: site.URL, APIKey: "dr_abc"})
	time.Sleep(300 * time.Millisecond)
	u.Close()
	if hits != 0 {
		t.Fatalf("nothing should upload while telemetry is off, got %d", hits)
	}
}

// droppingGame ends or freezes its first stream after a few frames, the way the game does when
// the player dies and respawns, then streams normally.
type droppingGame struct {
	pb.UnimplementedGameTelemetryServiceServer
	freeze bool
	mu     sync.Mutex
	conns  int
}

func (g *droppingGame) TelemetryStream(_ *pb.TelemetryStreamRequest, s grpc.ServerStreamingServer[pb.TelemetryStreamResponse]) error {
	g.mu.Lock()
	g.conns++
	n := g.conns
	g.mu.Unlock()
	for i := 0; ; i++ {
		if n == 1 && i == 3 {
			if g.freeze {
				<-s.Context().Done()
			}
			return nil
		}
		err := s.Send(&pb.TelemetryStreamResponse{
			Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
			Actor: &pb.ActorFrame{
				Vitals: &pb.ActorVitals{Health: &pb.Gauge{Current: 100, Max: 100}},
				State:  &pb.ActorState{PlayerName: "Sinedrone", UecBalance: int64(100 * n)},
			},
		})
		if err != nil {
			return err
		}
		select {
		case <-s.Context().Done():
			return nil
		case <-time.After(25 * time.Millisecond):
		}
	}
}

func TestUploaderReconnectsAfterStreamDrops(t *testing.T) {
	oldDelay, oldSilence, oldCheck := reconnectDelay, streamSilence, streamCheckEvery
	reconnectDelay, streamSilence, streamCheckEvery = 100*time.Millisecond, 600*time.Millisecond, 50*time.Millisecond
	defer func() { reconnectDelay, streamSilence, streamCheckEvery = oldDelay, oldSilence, oldCheck }()

	for _, freeze := range []bool{false, true} {
		game := &droppingGame{freeze: freeze}
		lis, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		srv := grpc.NewServer()
		pb.RegisterGameTelemetryServiceServer(srv, game)
		go func() { _ = srv.Serve(lis) }()

		var mu sync.Mutex
		var balances []string
		site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			raw, _ := io.ReadAll(r.Body)
			if strings.HasSuffix(r.URL.Path, uploadRPCPath) {
				var body struct {
					Frame struct {
						Wallet json.RawMessage `json:"wallet"`
					} `json:"p_frame"`
				}
				_ = json.Unmarshal(raw, &body)
				mu.Lock()
				balances = append(balances, string(body.Frame.Wallet))
				mu.Unlock()
			}
			_, _ = w.Write([]byte(`{"ok":true}`))
		}))

		dir := t.TempDir()
		writeLog(t, dir, lis.Addr().String())
		writeSettings(t, dir, `<Attr name="GameTelemetryEnabled" value="1"/><Attr name="GameTelemetryPassphrase" value="p"/>`, "")

		u := Start(Options{ChannelDir: dir, SupabaseURL: site.URL, APIKey: "dr_abc"})
		deadline := time.Now().Add(5 * time.Second)
		for time.Now().Before(deadline) {
			mu.Lock()
			got := strings.Join(balances, " ")
			mu.Unlock()
			if strings.Contains(got, `"auec":200`) {
				break
			}
			time.Sleep(50 * time.Millisecond)
		}
		u.Close()
		srv.Stop()
		site.Close()

		mu.Lock()
		got := strings.Join(balances, " ")
		mu.Unlock()
		game.mu.Lock()
		conns := game.conns
		game.mu.Unlock()
		if conns < 2 || !strings.Contains(got, `"auec":200`) {
			t.Errorf("freeze=%v: no upload after the stream came back (connections %d, uploads %s)", freeze, conns, got)
		}
	}
}

// Backspacing to respawn sends an in-game frame with no actor state. That frame crashed 1.32.1.
func TestBuildSurvivesMissingParts(t *testing.T) {
	b := NewBuilder()
	frames := []*pb.TelemetryStreamResponse{
		{Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME}},
		{Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME}, Actor: &pb.ActorFrame{}},
		{
			Game:   &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
			Events: &pb.EventsFrame{Events: []*pb.GameEvent{{Type: pb.GameEvent_GAME_EVENT_TYPE_ACTOR_DEAD}}},
		},
		{},
	}
	for i, r := range frames {
		frame, _, ok := b.SafeBuild(r)
		if !ok {
			t.Fatalf("frame %d could not be read", i)
		}
		if _, has := frame["status"]; !has {
			t.Errorf("frame %d has no status", i)
		}
	}
	if b.life != "dead" {
		t.Errorf("death event not kept, life=%q", b.life)
	}

	// A ship with flight data but no flight state or instruments.
	out := ship(&pb.VehicleState{Name: "Cutlass Black", Flight: &pb.VehicleFlight{}})
	if out["name"] != "Cutlass Black" {
		t.Errorf("ship not built: %v", out)
	}
}

// An auto-rescue sends no respawn event. Live health coming back clears Downed.
func TestDownedClearsWhenHealthReturns(t *testing.T) {
	clock := time.Date(2026, 12, 20, 16, 25, 0, 0, time.UTC)
	b := NewBuilder()
	b.now = func() time.Time { return clock }
	life := func(health float32, events ...pb.GameEvent_GameEventType) string {
		r := &pb.TelemetryStreamResponse{
			Game:  &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME},
			Actor: &pb.ActorFrame{Vitals: &pb.ActorVitals{Health: &pb.Gauge{Current: health, Max: 100}}},
		}
		if len(events) > 0 {
			r.Events = &pb.EventsFrame{}
			for _, e := range events {
				r.Events.Events = append(r.Events.Events, &pb.GameEvent{Type: e})
			}
		}
		f, _ := b.Build(r)
		return f["status"].(map[string]any)["life"].(string)
	}
	if got := life(0, pb.GameEvent_GAME_EVENT_TYPE_ACTOR_DOWNED); got != "downed" {
		t.Fatalf("downed event: got %q", got)
	}
	clock = clock.Add(2 * time.Second)
	if got := life(100); got != "downed" {
		t.Errorf("health from just before the fall must not undo it, got %q", got)
	}
	clock = clock.Add(time.Minute)
	if got := life(0); got != "downed" {
		t.Errorf("still at 0 health stays downed, got %q", got)
	}
	if got := life(100); got != "alive" {
		t.Errorf("health back after a rescue should be alive, got %q", got)
	}
}

func TestGroundVehicleKeepsHeading(t *testing.T) {
	b := NewBuilder()
	heading := float32(247.4)
	frame, _ := b.Build(&pb.TelemetryStreamResponse{
		Game: &pb.GameFrame{State: pb.GameState_GAME_STATE_IN_GAME, GameMode: "PU"},
		Actor: &pb.ActorFrame{
			Vitals:      &pb.ActorVitals{Health: &pb.Gauge{Current: 100, Max: 100}, Gravity: 1},
			Environment: &pb.ActorEnvironment{BreathableAtmosphere: true, ExternalTemperature: 12},
			State:       &pb.ActorState{PlayerName: "Sinedrone", Locomotion: pb.ActorLocomotionState_ACTOR_LOCOMOTION_STATE_SEATED},
		},
		Vehicle: &pb.VehicleFrame{State: &pb.VehicleState{
			Name:   "Cyclone",
			Type:   pb.VehicleType_VEHICLE_TYPE_GROUND,
			Flight: &pb.VehicleFlight{Instruments: &pb.VehicleFlightInstruments{Speed: 18, Heading: heading}},
		}},
	})
	ship, _ := frame["ship"].(map[string]any)
	if ship["type"] != "ground" {
		t.Fatalf("type %v", ship["type"])
	}
	if ship["heading"] != 247.0 {
		t.Errorf("heading %v", ship["heading"])
	}
	if _, ok := frame["environment"]; !ok {
		t.Errorf("environment missing")
	}
	status := frame["status"].(map[string]any)
	if status["game_mode"] != "PU" {
		t.Errorf("game mode %v", status["game_mode"])
	}
}

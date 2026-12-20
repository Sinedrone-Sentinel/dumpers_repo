package telemetry

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/metadata"

	"github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go/internal/colors"
	pb "github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go/internal/telemetry/telemetrypb"
)

// Package variables so tests can shorten the waits.
var (
	reconnectDelay   = 5 * time.Second
	streamSilence    = 30 * time.Second
	streamCheckEvery = 5 * time.Second
)

const (
	minSendGap      = 1100 * time.Millisecond // the site refuses frames closer than 1s
	heartbeatEvery  = 15 * time.Second
	settingsPoll    = 15 * time.Second
	notAllowedDelay = 5 * time.Minute
	quietNotAllowed = 30 * time.Minute
	httpTimeout     = 10 * time.Second
	uploadRPCPath   = "/rest/v1/rpc/command_tent_upload_telemetry"
	clearRPCPath    = "/rest/v1/rpc/command_tent_clear_telemetry"
	maxFrameBytes   = 16 * 1024
)

// Options configures the Command Tent uploader.
type Options struct {
	// ChannelDir is the LIVE / PTU folder that holds Game.log and user.cfg.
	ChannelDir string
	// SupabaseURL is the project URL. Empty uses the default project.
	SupabaseURL string
	// APIKey is the member's existing dr_ key.
	APIKey string
	// Quiet is automatic mode: no note while game telemetry is off or the account has no
	// access, and the "Reading game telemetry" note waits for the first accepted frame.
	Quiet bool
}

// Uploader reads the game's local telemetry and uploads one reduced frame for this member.
// The passphrase comes from the game's own settings file, stays in memory and is never
// uploaded or printed.
type Uploader struct {
	opts    Options
	base    string
	http    *http.Client
	stop    chan struct{}
	done    chan struct{}
	once    sync.Once
	mu      sync.Mutex
	notes   map[string]bool
	sentAny atomic.Bool
}

// Start begins uploading in the background. It returns at once.
func Start(opts Options) *Uploader {
	base := strings.TrimRight(opts.SupabaseURL, "/")
	if base == "" {
		base = DefaultSupabaseURL
	}
	u := &Uploader{
		opts:  opts,
		base:  base,
		http:  &http.Client{Timeout: httpTimeout},
		stop:  make(chan struct{}),
		done:  make(chan struct{}),
		notes: map[string]bool{},
	}
	go u.run()
	return u
}

// Close stops the uploader and clears this member's row so teammates see "No signal".
func (u *Uploader) Close() {
	u.once.Do(func() {
		close(u.stop)
		select {
		case <-u.done:
		case <-time.After(3 * time.Second):
		}
		u.clear()
	})
}

// note prints a message once until reset, so a loop never spams the console.
func (u *Uploader) note(key, format string, args ...any) {
	u.mu.Lock()
	seen := u.notes[key]
	u.notes[key] = true
	u.mu.Unlock()
	if seen {
		return
	}
	fmt.Printf("  [Command Tent] "+format+"\n", args...)
}

func (u *Uploader) noted(key string) bool {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.notes[key]
}

func (u *Uploader) connectedNote(exposure string) {
	u.note("connected", "%sReading game telemetry%s (%s). Uploading your frame for Command Tent.", colors.Green, colors.Reset, exposure)
}

func (u *Uploader) resetNote(keys ...string) {
	u.mu.Lock()
	for _, k := range keys {
		delete(u.notes, k)
	}
	u.mu.Unlock()
}

func (u *Uploader) sleep(d time.Duration) bool {
	select {
	case <-u.stop:
		return false
	case <-time.After(d):
		return true
	}
}

func (u *Uploader) run() {
	defer close(u.done)
	for {
		select {
		case <-u.stop:
			return
		default:
		}

		settings := ReadGameSettings(u.opts.ChannelDir)
		if !settings.Enabled || settings.Passphrase == "" {
			if !u.opts.Quiet {
				u.note("off", "%sGame telemetry is off.%s In Star Citizen open Options, Comms, FOIP, VR & Head Tracking and turn on Game Telemetry. It is picked up the next time the game starts.", colors.Yellow, colors.Reset)
			}
			if !u.sleep(settingsPoll) {
				return
			}
			continue
		}
		u.resetNote("off")

		endpoint, _ := ReadEndpoint(filepath.Join(u.opts.ChannelDir, "Game.log"))
		exposure := Exposure(endpoint)
		if exposure == "external" {
			u.note("external", "%sGame telemetry is open to your network.%s Set Local Services Access to Local Only in Options, Comms, FOIP, VR & Head Tracking.", colors.Red, colors.Reset)
			if settings.ActionsEnabled == "true" {
				u.note("actions", "%sDevices on your network can also trigger game actions.%s Turn off Game Telemetry Actions unless you use them.", colors.Red, colors.Reset)
			}
		} else {
			u.resetNote("external", "actions")
		}

		delay := u.session(settings, endpoint, exposure)
		if u.sentAny.Swap(false) {
			u.clear()
		}
		if !u.sleep(delay) {
			return
		}
	}
}

// session streams until the game goes away or the uploader stops. It returns how long to
// wait before trying again.
func (u *Uploader) session(settings GameSettings, endpoint, exposure string) time.Duration {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go func() {
		select {
		case <-u.stop:
			cancel()
		case <-ctx.Done():
		}
	}()

	conn, err := grpc.NewClient(DialAddress(endpoint), grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		return reconnectDelay
	}
	defer conn.Close()

	// The game streams many frames a second. A long silence, including a connect that never
	// finishes, is a stream that died without closing (death, respawn, server change), so drop
	// it and reconnect.
	var lastRecv atomic.Int64
	lastRecv.Store(time.Now().UnixNano())
	go func() {
		tick := time.NewTicker(streamCheckEvery)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				if time.Since(time.Unix(0, lastRecv.Load())) > streamSilence {
					cancel()
					return
				}
			}
		}
	}()

	callCtx := metadata.AppendToOutgoingContext(ctx, "authorization", "Bearer "+settings.Passphrase)
	stream, err := pb.NewGameTelemetryServiceClient(conn).TelemetryStream(callCtx, &pb.TelemetryStreamRequest{})
	if err != nil {
		return reconnectDelay
	}

	builder := NewBuilder()
	var (
		lastSent     []byte
		lastSentAt   time.Time
		inflight     atomic.Bool
		blockedUntil atomic.Int64
		connected    bool
		lastPlayer   string
	)

	for {
		resp, err := stream.Recv()
		if err != nil {
			if connected && u.noted("connected") {
				u.note("closed", "Game telemetry stopped.")
				u.resetNote("connected")
			}
			return reconnectDelay
		}
		lastRecv.Store(time.Now().UnixNano())
		if !connected {
			connected = true
			u.resetNote("closed")
			if !u.opts.Quiet {
				u.connectedNote(exposure)
			}
		}

		if until := blockedUntil.Load(); until > 0 {
			if time.Now().UnixNano() < until {
				return time.Duration(until - time.Now().UnixNano())
			}
			blockedUntil.Store(0)
		}

		frame, player, ok := builder.SafeBuild(resp)
		if !ok {
			continue
		}
		// The game sends no player name in the menu. The same person is at this PC, so reuse
		// the name seen earlier in this session; until one is seen, nothing is uploaded.
		if player != "" {
			lastPlayer = player
		}
		if lastPlayer == "" {
			continue
		}
		player = lastPlayer
		frame["player"] = player
		frame["exposure"] = exposure
		frame["actions_enabled"] = settings.ActionsEnabled

		body, err := json.Marshal(frame)
		if err != nil || len(body) > maxFrameBytes {
			continue
		}
		now := time.Now()
		changed := !bytes.Equal(body, lastSent)
		due := (changed && now.Sub(lastSentAt) >= minSendGap) || now.Sub(lastSentAt) >= heartbeatEvery
		if !due || inflight.Load() {
			continue
		}

		inflight.Store(true)
		lastSent = body
		lastSentAt = now
		go func(payload []byte) {
			defer inflight.Store(false)
			switch u.upload(payload) {
			case "ok":
				u.sentAny.Store(true)
				u.connectedNote(exposure)
			case "not_allowed":
				wait := notAllowedDelay
				if u.opts.Quiet {
					wait = quietNotAllowed
				}
				blockedUntil.Store(time.Now().Add(wait).UnixNano())
			}
		}(body)
	}
}

// upload sends one frame and returns the server's answer ("ok", an error word, or "network").
func (u *Uploader) upload(frame []byte) string {
	payload := fmt.Sprintf(`{"p_api_key":%q,"p_frame":%s}`, u.opts.APIKey, frame)
	out, ok := u.rpc(uploadRPCPath, []byte(payload))
	if !ok {
		u.note("network", "%sCould not reach the site.%s Will keep trying.", colors.Yellow, colors.Reset)
		return "network"
	}
	u.resetNote("network")

	var res struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if json.Unmarshal(out, &res) != nil {
		return "network"
	}
	if res.OK {
		u.resetNote("not_allowed", "handle_mismatch", "invalid_key")
		return "ok"
	}
	switch res.Error {
	case "rate_limited":
		return "rate_limited"
	case "not_allowed":
		if u.opts.Quiet {
			break
		}
		u.note("not_allowed", "%sCommand Tent needs a verified RSI handle on your site account.%s Telemetry upload is paused.", colors.Yellow, colors.Reset)
	case "handle_mismatch":
		u.note("handle_mismatch", "%sYour in-game name does not match your verified RSI handle.%s Nothing is uploaded until they match.", colors.Yellow, colors.Reset)
	case "invalid_key":
		u.note("invalid_key", "%sYour API key was not accepted.%s Check LOG_WATCHER_API_KEY.", colors.Red, colors.Reset)
	}
	return res.Error
}

// clear removes this member's row so teammates see "No signal".
func (u *Uploader) clear() {
	payload := fmt.Sprintf(`{"p_api_key":%q}`, u.opts.APIKey)
	_, _ = u.rpc(clearRPCPath, []byte(payload))
}

func (u *Uploader) rpc(path string, body []byte) ([]byte, bool) {
	req, err := http.NewRequest(http.MethodPost, u.base+path, bytes.NewReader(body))
	if err != nil {
		return nil, false
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("apikey", publicAnonKey)
	req.Header.Set("Authorization", "Bearer "+publicAnonKey)
	res, err := u.http.Do(req)
	if err != nil {
		return nil, false
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 500 {
		return nil, false
	}
	return raw, true
}

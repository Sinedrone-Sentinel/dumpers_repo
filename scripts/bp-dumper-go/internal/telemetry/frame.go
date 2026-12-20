package telemetry

import (
	"math"
	"strings"
	"time"

	pb "github.com/Sinedrone-Sentinel/dumpers_repo/scripts/bp-dumper-go/internal/telemetry/telemetrypb"
)

// Frame is the compact upload: one key per share group plus the handle check.
// Numbers are rounded so a player standing still produces an identical frame.
type Frame map[string]any

// lifeSettle is how long after a downed or dead event health is ignored, so a frame
// from just before the fall cannot mark the player alive again.
const lifeSettle = 5 * time.Second

// Builder keeps the last life event, and clears it when live health says the player is up.
type Builder struct {
	life      string
	lifeSince time.Time
	now       func() time.Time
}

func NewBuilder() *Builder { return &Builder{life: "alive", now: time.Now} }

// SafeBuild is Build that skips a frame it cannot read (ok false) instead of stopping the app.
func (b *Builder) SafeBuild(r *pb.TelemetryStreamResponse) (frame Frame, playerName string, ok bool) {
	defer func() {
		if recover() != nil {
			frame, playerName, ok = nil, "", false
		}
	}()
	frame, playerName = b.Build(r)
	return frame, playerName, true
}

func (b *Builder) Build(r *pb.TelemetryStreamResponse) (frame Frame, playerName string) {
	for _, ev := range r.GetEvents().GetEvents() {
		switch ev.GetType() {
		case pb.GameEvent_GAME_EVENT_TYPE_ACTOR_DEAD:
			b.life = "dead"
			b.lifeSince = b.now()
		case pb.GameEvent_GAME_EVENT_TYPE_ACTOR_DOWNED:
			b.life = "downed"
			b.lifeSince = b.now()
		case pb.GameEvent_GAME_EVENT_TYPE_ACTOR_SPAWN, pb.GameEvent_GAME_EVENT_TYPE_ACTOR_RESPAWN:
			b.life = "alive"
		}
	}

	game := r.GetGame()
	actor := r.GetActor()
	// Health is in every live frame. An auto-rescue can skip the respawn event, so health
	// back above half clears a downed or dead event the game never followed up.
	if b.life != "alive" && game.GetState() == pb.GameState_GAME_STATE_IN_GAME &&
		b.now().Sub(b.lifeSince) >= lifeSettle && pct(actor.GetVitals().GetHealth()) > 50 {
		b.life = "alive"
	}
	st := actor.GetState()
	frame = Frame{"status": b.status(game, st)}

	if game.GetState() != pb.GameState_GAME_STATE_IN_GAME {
		return frame, st.GetPlayerName()
	}

	frame["vitals"] = vitals(actor.GetVitals())
	if loc := location(st.GetLocation(), game.GetDebug()); loc != nil {
		frame["location"] = loc
	}
	if v := r.GetVehicle().GetState(); v != nil && v.GetName() != "" && st.GetLocomotion() == pb.ActorLocomotionState_ACTOR_LOCOMOTION_STATE_SEATED {
		frame["ship"] = ship(v)
		if q := quantum(v.GetQuantumTravel()); q != nil {
			frame["quantum"] = q
		}
	}
	if w := weapons(r.GetWeapons()); w != nil {
		frame["weapons"] = w
	}
	if c := contract(st.GetTrackedContract()); c != nil {
		frame["contract"] = c
	}
	frame["crimestat"] = map[string]any{"level": st.GetCrimeStat()}
	frame["wallet"] = map[string]any{"auec": st.GetUecBalance()}
	if d := game.GetDebug(); d != nil && (d.GetNetwork() != nil || d.GetServer() != nil) {
		frame["connection"] = map[string]any{
			"ping_ms":    roundTo(float64(d.GetNetwork().GetPingMs()), 10),
			"server_fps": roundTo(float64(d.GetServer().GetFps()), 1),
		}
	}
	return frame, st.GetPlayerName()
}

func (b *Builder) status(g *pb.GameFrame, st *pb.ActorState) map[string]any {
	out := map[string]any{
		"game":      enumWord(g.GetState().String(), "GAME_STATE_"),
		"menu_open": g.GetMenuOpen(),
		"life":      b.life,
	}
	if g.GetState() != pb.GameState_GAME_STATE_IN_GAME {
		return out
	}
	out["locomotion"] = enumWord(st.GetLocomotion().String(), "ACTOR_LOCOMOTION_STATE_")
	if seat := strings.TrimSpace(st.GetSeatName()); seat != "" {
		out["seat"] = seat
	}
	if st.GetCrewRole() != pb.ActorCrewRole_ACTOR_CREW_ROLE_UNSPECIFIED {
		out["crew_role"] = enumWord(st.GetCrewRole().String(), "ACTOR_CREW_ROLE_")
	}
	if st != nil && st.OperatorMode != nil {
		out["operator_mode"] = enumWord(st.GetOperatorMode().String(), "ACTOR_OPERATOR_MODE_")
	}
	return out
}

func vitals(v *pb.ActorVitals) map[string]any {
	return map[string]any{
		"health":     pct(v.GetHealth()),
		"oxygen":     pct(v.GetOxygen()),
		"hunger":     pct(v.GetHunger()),
		"thirst":     pct(v.GetThirst()),
		"body_temp":  roundTo(float64(v.GetBodyTemperature().GetCurrent()), 0.5),
		"heart_rate": roundTo(float64(v.GetHeartRate()), 2),
	}
}

func location(l *pb.ActorLocation, d *pb.GameDebugInfo) map[string]any {
	if l == nil && d.GetShardId() == "" {
		return nil
	}
	path := make([]map[string]any, 0, len(l.GetHierarchy()))
	for _, h := range l.GetHierarchy() {
		path = append(path, map[string]any{"id": h.GetId(), "name": h.GetDisplayName()})
	}
	out := map[string]any{"path": path, "armistice": l.GetArmisticeZone()}
	if j := l.GetJurisdiction(); j != nil && j.GetDisplayName() != "" {
		out["jurisdiction"] = j.GetDisplayName()
	}
	if s := d.GetShardId(); s != "" {
		out["shard"] = s
	}
	return out
}

func ship(v *pb.VehicleState) map[string]any {
	out := map[string]any{
		"name":         v.GetName(),
		"manufacturer": v.GetManufacturer(),
		"type":         enumWord(v.GetType().String(), "VEHICLE_TYPE_"),
		"lights":       v.GetLightsEnabled(),
	}
	if v.Health != nil {
		out["hull"] = roundTo(float64(v.GetHealth())*100, 1)
	}
	if s := v.GetShields(); s != nil {
		out["shield"] = roundTo(float64(s.GetLevel())*100, 1)
	}
	if m := v.GetMasterMode(); m != nil {
		out["master_mode"] = enumWord(m.GetMode().String(), "VEHICLE_MASTER_MODE_")
	}
	if f := v.GetFlight(); f != nil {
		out["landed"] = f.GetState().GetIsLanded()
		if fs := f.GetState(); fs != nil && fs.Gear != nil {
			out["gear"] = enumWord(f.GetState().GetGear().String(), "VEHICLE_COMPONENT_DEPLOYMENT_STATE_")
		}
		in := f.GetInstruments()
		out["speed"] = roundTo(float64(in.GetSpeed()), 5)
		out["hydrogen"] = roundTo(float64(in.GetHydrogenFuel())*100, 1)
		if in != nil && in.QuantumFuel != nil {
			out["quantum_fuel"] = roundTo(float64(in.GetQuantumFuel())*100, 1)
		}
	}
	if a := v.GetAnnunciators(); a != nil {
		out["warnings"] = warnings(a)
	}
	return out
}

func warnings(a *pb.VehicleAnnunciator) int {
	n := 0
	for _, s := range []pb.VehicleAnnunciator_AnnunciatorState{
		a.GetPwr(), a.GetWpn(), a.GetThr(), a.GetShld(), a.GetCool(),
		a.GetQdrv(), a.GetRadr(), a.GetProx(), a.GetHit(), a.GetMisl(),
	} {
		if s >= pb.VehicleAnnunciator_ANNUNCIATOR_STATE_MINOR_FLASHING {
			n++
		}
	}
	return n
}

func quantum(q *pb.VehicleQuantumTravel) map[string]any {
	if q == nil {
		return nil
	}
	switch q.GetState() {
	case pb.QuantumTravelState_QUANTUM_TRAVEL_STATE_UNSPECIFIED, pb.QuantumTravelState_QUANTUM_TRAVEL_STATE_OFF:
		return nil
	}
	out := map[string]any{"state": enumWord(q.GetState().String(), "QUANTUM_TRAVEL_STATE_")}
	if d := q.GetDestination(); d != nil && d.GetDisplayName() != "" {
		out["destination"] = d.GetDisplayName()
	}
	if q.EtaSeconds != nil {
		out["eta_s"] = roundTo(float64(q.GetEtaSeconds()), 5)
	}
	if q.RemainingDistanceM != nil {
		out["distance_km"] = roundTo(q.GetRemainingDistanceM()/1000, 1000)
	}
	return out
}

func weapons(w *pb.WeaponsFrame) map[string]any {
	if w == nil || len(w.GetWeapons()) == 0 {
		return nil
	}
	ready := 0
	for _, g := range w.GetWeapons() {
		if g.GetReadyToFire() {
			ready++
		}
	}
	out := map[string]any{"preset": w.GetPresetName(), "ready": ready, "total": len(w.GetWeapons())}
	for _, c := range w.GetCountermeasures() {
		switch c.GetType() {
		case pb.Countermeasures_COUNTERMEASURE_TYPE_DECOY:
			out["flares"] = c.GetAmount()
		case pb.Countermeasures_COUNTERMEASURE_TYPE_NOISE:
			out["chaff"] = c.GetAmount()
		}
	}
	return out
}

func contract(c *pb.ActorContract) map[string]any {
	d := c.GetDetails()
	if d == nil || d.GetTitle() == "" {
		return nil
	}
	out := map[string]any{
		"title": d.GetTitle(),
		"giver": d.GetGiverName(),
		"done":  d.GetObjectivesCompleted(),
		"total": d.GetObjectivesTotal(),
	}
	if o := d.GetCurrentObjective(); o != nil && o.GetText() != "" {
		out["objective"] = o.GetText()
	}
	if d.EndsAtUnixMs != nil {
		out["ends_at_ms"] = d.GetEndsAtUnixMs()
	}
	return out
}

func pct(g *pb.Gauge) float64 {
	if g == nil || g.GetMax() <= 0 {
		return 0
	}
	return roundTo(float64(g.GetCurrent()/g.GetMax())*100, 1)
}

func roundTo(v, step float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v/step) * step
}

func enumWord(name, prefix string) string {
	return strings.ToLower(strings.TrimPrefix(name, prefix))
}

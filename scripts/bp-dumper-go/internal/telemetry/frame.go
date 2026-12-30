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
// It also keeps the last tracked-contract details: the game sends those once per revision.
type Builder struct {
	life         string
	lifeSince    time.Time
	now          func() time.Time
	contractData map[string]any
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
	if env := environment(actor.GetEnvironment()); env != nil {
		frame["environment"] = env
	}
	if loc := location(st.GetLocation(), game.GetDebug()); loc != nil {
		frame["location"] = loc
	}
	if v := r.GetVehicle().GetState(); v != nil && (v.GetName() != "" || v.GetClassName() != "") && st.GetLocomotion() == pb.ActorLocomotionState_ACTOR_LOCOMOTION_STATE_SEATED {
		frame["ship"] = ship(v)
		if q := quantum(v.GetQuantumTravel()); q != nil {
			frame["quantum"] = q
		}
	}
	if w := weapons(r.GetWeapons()); w != nil {
		frame["weapons"] = w
	}
	if r.GetTurret() != nil {
		w, _ := frame["weapons"].(map[string]any)
		if w == nil {
			w = map[string]any{}
		}
		w["turret_night_vision"] = r.GetTurret().GetLightAmplification()
		frame["weapons"] = w
	}
	if c := b.trackedContract(st.GetTrackedContract()); c != nil {
		frame["contract"] = c
	}
	frame["crimestat"] = map[string]any{"level": st.GetCrimeStat()}
	frame["wallet"] = map[string]any{"auec": st.GetUecBalance()}
	if conn := connection(game.GetDebug()); conn != nil {
		frame["connection"] = conn
	}
	return frame, st.GetPlayerName()
}

func (b *Builder) status(g *pb.GameFrame, st *pb.ActorState) map[string]any {
	out := map[string]any{
		"game":      enumWord(g.GetState().String(), "GAME_STATE_"),
		"menu_open": g.GetMenuOpen(),
		"life":      b.life,
	}
	if mode := strings.TrimSpace(g.GetGameMode()); mode != "" {
		out["game_mode"] = mode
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
		"health":       pct(v.GetHealth()),
		"oxygen":       pct(v.GetOxygen()),
		"hunger":       pct(v.GetHunger()),
		"thirst":       pct(v.GetThirst()),
		"body_temp":    roundTo(float64(v.GetBodyTemperature().GetCurrent()), 0.5),
		"heart_rate":   roundTo(float64(v.GetHeartRate()), 2),
		"gravity":      roundTo(float64(v.GetGravity()), 0.05),
		"pressure":     roundTo(float64(v.GetPressure()), 0.05),
		"intoxication": v.GetIntoxicationLevel(),
	}
}

func environment(e *pb.ActorEnvironment) map[string]any {
	if e == nil {
		return nil
	}
	return map[string]any{
		"external_temp": roundTo(float64(e.GetExternalTemperature()), 0.5),
		"radiation":     roundTo(float64(e.GetAmbientRadiationRate()), 0.1),
		"breathable":    e.GetBreathableAtmosphere(),
	}
}

func connection(d *pb.GameDebugInfo) map[string]any {
	if d == nil {
		return nil
	}
	out := map[string]any{
		"client_fps":       roundTo(float64(d.GetFps()), 1),
		"frame_time_ms":    roundTo(float64(d.GetFrameTimeMs()), 0.5),
		"main_thread_ms":   roundTo(float64(d.GetMainThreadMs()), 0.5),
		"render_thread_ms": roundTo(float64(d.GetRenderThreadMs()), 0.5),
	}
	if d.GpuMs != nil {
		out["gpu_ms"] = roundTo(float64(d.GetGpuMs()), 0.5)
	}
	if v := d.GetVram(); v != nil {
		out["vram_used_mb"] = v.GetUsedMb()
		out["vram_budget_mb"] = v.GetBudgetMb()
	}
	if n := d.GetNetwork(); n != nil {
		out["ping_ms"] = roundTo(float64(n.GetPingMs()), 10)
		out["packet_loss"] = roundTo(float64(n.GetPacketLossPercent()), 0.5)
		out["bits_in"] = n.GetBitsPerSecondIn()
		out["bits_out"] = n.GetBitsPerSecondOut()
	}
	if s := d.GetServer(); s != nil {
		out["server_fps"] = roundTo(float64(s.GetFps()), 1)
		out["server_frame_min_ms"] = roundTo(float64(s.GetMinFrameTimeMs()), 0.5)
		out["server_frame_max_ms"] = roundTo(float64(s.GetMaxFrameTimeMs()), 0.5)
		out["server_hitches"] = s.GetHitchCount()
	}
	if d.GetUniverseTimeUnixMs() != 0 {
		out["universe_time_ms"] = d.GetUniverseTimeUnixMs()
	}
	return out
}

func avail(a *pb.Availability) map[string]any {
	if a == nil {
		return nil
	}
	return map[string]any{"enabled": a.GetEnabled(), "active": a.GetActive()}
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
	if className := strings.TrimSpace(v.GetClassName()); className != "" {
		out["class_name"] = className
	}
	if v.Health != nil {
		out["hull"] = roundTo(float64(v.GetHealth())*100, 1)
	}
	if s := v.GetShields(); s != nil {
		out["shield"] = roundTo(float64(s.GetLevel())*100, 1)
		if faces := s.GetFaces(); len(faces) > 0 {
			rounded := make([]float64, 0, len(faces))
			for _, face := range faces {
				rounded = append(rounded, roundTo(float64(face)*100, 1))
			}
			out["shield_faces"] = rounded
		}
	}
	if m := v.GetMasterMode(); m != nil {
		out["master_mode"] = enumWord(m.GetMode().String(), "VEHICLE_MASTER_MODE_")
		out["master_mode_spooled"] = m.GetSpooled()
	}
	if d := v.GetDoors(); d != nil {
		out["doors"] = enumWord(d.GetOpenState().String(), "DOOR_OPEN_STATE_")
		out["doors_locked"] = enumWord(d.GetLockState().String(), "DOOR_LOCK_STATE_")
	}
	if p := v.GetPower(); p != nil {
		out["power"] = map[string]any{
			"powerplants": p.GetPowerplants(), "engines": p.GetEngines(), "weapons": p.GetWeapons(),
			"coolers": p.GetCoolers(), "life_support": p.GetLifeSupport(), "gravity": p.GetGravityGenerators(),
			"sensors": p.GetSensors(), "shield_generators": p.GetShieldGenerators(), "shield_emitters": p.GetShieldEmitters(),
		}
	}
	if f := v.GetFlight(); f != nil {
		if fs := f.GetState(); fs != nil {
			out["landed"] = fs.GetIsLanded()
			if fs.Gear != nil {
				out["gear"] = enumWord(fs.GetGear().String(), "VEHICLE_COMPONENT_DEPLOYMENT_STATE_")
			}
			if fs.Vtol != nil {
				out["vtol"] = enumWord(fs.GetVtol().String(), "VEHICLE_COMPONENT_DEPLOYMENT_STATE_")
			}
			if fs.Transformation != nil {
				out["transformation"] = enumWord(fs.GetTransformation().String(), "VEHICLE_COMPONENT_DEPLOYMENT_STATE_")
			}
		}
		if in := f.GetInstruments(); in != nil {
			out["speed"] = roundTo(float64(in.GetSpeed()), 5)
			out["hydrogen"] = roundTo(float64(in.GetHydrogenFuel())*100, 1)
			out["heading"] = roundTo(float64(in.GetHeading()), 1)
			out["radar_altitude"] = roundTo(float64(in.GetRadarAltitude()), 1)
			out["vertical_speed"] = roundTo(float64(in.GetVerticalSpeedIndicator()), 0.5)
			out["atmosphere"] = roundTo(float64(in.GetAtmosphericDensity()), 0.01)
			if in.QuantumFuel != nil {
				out["quantum_fuel"] = roundTo(float64(in.GetQuantumFuel())*100, 1)
			}
			if in.GMeter != nil {
				out["g"] = pct(in.GetGMeter())
			}
			if in.Altitude != nil {
				out["altitude"] = roundTo(float64(in.GetAltitude()), 1)
			}
			if b := in.GetBoost(); b != nil {
				out["boost"] = b.GetEngaged()
				out["boost_output"] = roundTo(float64(b.GetOutput())*100, 1)
				out["boost_reserves"] = roundTo(float64(b.GetReserves())*100, 1)
				out["boost_critical"] = b.GetCritical()
			}
		}
		if s := f.GetSettings(); s != nil {
			settings := map[string]any{
				"spacebreak_boost":  s.GetIfcsSpacebreakEnablesBoost(),
				"hud_scm":           s.GetAdvancedHudEnabledScm(),
				"hud_nav":           s.GetAdvancedHudEnabledNav(),
				"hud_labels":        s.GetAdvancedHudLabels(),
				"course_prediction": s.GetCoursePrediction(),
				"g_safe_boost_off":  s.GetIfcsGSafeDisabledByBoost(),
				"night_vision":      s.GetFlightLightAmplification(),
			}
			for key, a := range map[string]*pb.Availability{
				"coupled": s.GetIfcsCoupled(), "esp": s.GetIfcsEsp(), "gravity_comp": s.GetIfcsGravityCompensation(),
				"g_safe": s.GetIfcsGSafe(), "cruise": s.GetIfcsCruiseMode(), "speed_limiter": s.GetIfcsSpeedLimiter(),
				"proximity": s.GetIfcsProximityAssist(), "proximity_land": s.GetIfcsProximityAssistLanding(),
				"stability": s.GetIfcsStability(), "ifcs": s.GetIfcsCore(), "wind": s.GetIfcsWindCompensation(),
				"command": s.GetIfcsCommandBehaviour(),
			} {
				if item := avail(a); item != nil {
					settings[key] = item
				}
			}
			out["flight_settings"] = settings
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
	out := map[string]any{
		"state":       enumWord(q.GetState().String(), "QUANTUM_TRAVEL_STATE_"),
		"spool":       roundTo(float64(q.GetSpoolRatio())*100, 1),
		"calibration": roundTo(float64(q.GetCalibrationRatio())*100, 1),
	}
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
	names := make([]string, 0, len(w.GetWeapons()))
	for _, g := range w.GetWeapons() {
		if len(names) == 16 {
			break
		}
		if name := strings.TrimSpace(g.GetName()); name != "" {
			names = append(names, name)
		}
	}
	if len(names) > 0 {
		out["names"] = names
	}
	if s := w.GetSettings(); s != nil {
		out["settings"] = map[string]any{
			"convergence_fallback": s.GetFallbackConvergenceDistance(),
			"magnified":            s.GetMagnifiedUi(),
			"precision":            s.GetPrecisionLines(),
			"staggered":            s.GetStaggeredFire(),
			"lag_pips":             s.GetUseLagPips(),
			"single_pips":          s.GetUseSinglePips(),
			"fading_pips":          s.GetUseFadingPips(),
			"gimbals_locked":       s.GetGimbalsLocked(),
		}
	}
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

// trackedContract keeps the last details the game sent. Later frames of the same
// revision carry only the revision number, so dropping those frames would hide the contract.
func (b *Builder) trackedContract(c *pb.ActorContract) map[string]any {
	if c == nil {
		b.contractData = nil
		return nil
	}
	if details := contract(c); details != nil {
		b.contractData = details
		return details
	}
	if b.contractData != nil {
		return b.contractData
	}
	return nil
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

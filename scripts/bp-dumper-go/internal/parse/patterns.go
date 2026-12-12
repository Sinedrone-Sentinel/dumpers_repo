package parse

import "regexp"

var (
	PatternTimestamp        = regexp.MustCompile(`^<([0-9T:\-.Z]+)>`)
	PatternMarkerDefID      = regexp.MustCompile(`contractDefinitionId\[([^\]]+)\]`)
	PatternMissionGenerator = regexp.MustCompile(`generator name \[([^\]]+)\]`)
	PatternMissionContract  = regexp.MustCompile(`missionId \[([^\]]+)\].*contract \[([^\]]+)\]`)
	PatternAccepted         = regexp.MustCompile(
		`Added notification "Contract Accepted:\s*(?P<title>.*?)\s*MissionId:\s*\[(?P<guid>[^\]]+)\]`,
	)
	PatternAcceptedFallback = regexp.MustCompile(
		`Added notification "Contract Accepted:.*?MissionId:\s*\[(?P<guid>[^\]]+)\]`,
	)
	PatternEndMission = regexp.MustCompile(
		`<EndMission>.*MissionId\[([^\]]+)\].*CompletionType\[(\w+)\].*Reason\[([^\]]+)\]`,
	)
	PatternObjectiveID = regexp.MustCompile(`objectiveId \[([^\]]+)\]`)
	PatternMarkerPos   = regexp.MustCompile(`position \[x:\s*([+0-9.eE-]+),\s*y:\s*([+0-9.eE-]+),\s*z:\s*([+0-9.eE-]+)\]`)
	PatternDeliver     = regexp.MustCompile(
		`New Objective: (?P<text>Deliver .+?) to (?P<place>[^:"]+):\s*".*MissionId:\s*\[(?P<guid>[^\]]+)\].*ObjectiveId:\s*\[(?P<obj>dropoff_[^\]]+)\]`,
	)
	PatternDropoffDone = regexp.MustCompile(
		`ObjectiveUpserted>.*mission_id ([0-9a-fA-F-]+) - objective_id (dropoff_[^ ]+) - state MISSION_OBJECTIVE_STATE_COMPLETED`,
	)
	// pickup_ marker, or a "pick up" objective, on this mission.
	PatternPickupMarker  = regexp.MustCompile(`missionId \[([^\]]+)\].*objectiveId \[(pickup_[^\]]+)\]`)
	PatternPickupNotice  = regexp.MustCompile(`(?i)New Objective:.*pick\s*-?\s*up.*MissionId:\s*\[([^\]]+)\]`)
	PatternClientSpawned = regexp.MustCompile(`\[CSessionManager::OnClientSpawned\]\s+Spawned!`)
	PatternBlueprint     = regexp.MustCompile(`Added notification "Received Blueprint: ([^:]+):`)
	PatternExitMenu      = regexp.MustCompile(`Requesting game mode Frontend_Main/SC_Frontend`)
	// AFK / inactivity kick (seen before Frontend_Main in Game.log).
	PatternPlayerInactive = regexp.MustCompile(`Remote Disconnect - player inactive`)
	PatternCrash          = regexp.MustCompile(`Cloud Imperium Games public crash handler taking over`)
	PatternLogStarted     = regexp.MustCompile(`Log started on`)
	// Go RE2 has no lookahead — filter Frontend_* in IsPUEntryLine.
	PatternLoadingPU = regexp.MustCompile(`(?i)Loading screen for ([^:\n]+) : SC_\w+ closed`)
	PatternPUEntered = regexp.MustCompile(`taskname="OnClientEnteredGame".*gamerules="SC_(\w+)"`)

	RepInTitleRE     = regexp.MustCompile(`(?i)\[(\d+)\s*/\s*(\d+)\s*(?:rep)?\]`)
	LogNoiseTailRE   = regexp.MustCompile(`(?i)\s:\s*"\s*\[\d+\]\s*To Queue|\[\d+\]\s*To Queue`)
	HTMLTagRE        = regexp.MustCompile(`<[^>]+>`)
	ProductVersionRE = regexp.MustCompile(`([0-9]+)\.([0-9]+)`)
)

const (
	CrashRecoveryWindowSec     = 1800.0
	BlueprintCorrelationWindow = 5.0
	// Pause session_ping when in PU with no active missions and no mission/BP
	// log activity for this long (Dumper Apps is for mission + BP watching).
	MissionIdlePauseSec = 3600.0
	// After spawn, CIG re-emits Contract Accepted / CreateMarker for missions
	// still on the Accepted tab. Shared party jobs can vanish with no EndMission.
	SpawnConfirmWindowSec = 8.0
	ZeroMissionGUID       = "00000000-0000-0000-0000-000000000000"
)

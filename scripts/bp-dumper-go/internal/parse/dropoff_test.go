package parse

import "testing"

const rayariDrop = `<2026-12-01T02:13:47.601Z> [Notice] <CLocalMissionPhaseMarker::CreateMarker> Creating objective marker: missionId [33bb7e96-d848-4464-af75-43c2d90dba80], generator name [Rayari_RecoverItem], contract [Rayari_Rank0_Harvestable_Single_HeartOfTheWoods], contractDefinitionId[e72039d6-81bc-49d4-a54f-e3705938c3fd], objectiveId [dropoff_eacd0014-8c17-4950-b0bc-c483ef44a459_0], markerEntityId [28886], zoneHostId [929911756988], position [x: 205267.012525, y: 6260.750882, z: -124485.412183] [Team_MissionFeatures][Missions]`

const rayariDeliver = `<2026-12-01T02:13:47.604Z> [Notice] <SHUDEvent_OnNotification> Added notification "New Objective: Deliver 0/15 Heart of the Woods to Rayari Kaltag Research Outpost: " [89] to queue. New queue size: 2, MissionId: [33bb7e96-d848-4464-af75-43c2d90dba80], ObjectiveId: [dropoff_eacd0014-8c17-4950-b0bc-c483ef44a459_0] [Team_CoreGameplayFeatures][Missions][Comms]`

const rayariDone = `<2026-12-01T03:00:37.095Z> [Notice] <ObjectiveUpserted> Received ObjectiveUpserted push message for: mission_id 33bb7e96-d848-4464-af75-43c2d90dba80 - objective_id dropoff_eacd0014-8c17-4950-b0bc-c483ef44a459_0 - state MISSION_OBJECTIVE_STATE_COMPLETED - created 0 - flags=ShowInLog| [Team_GameServices][Missions]`

const miningDrop = `<2026-12-01T00:00:00.000Z> [Notice] <CLocalMissionPhaseMarker::CreateMarker> Creating objective marker: missionId [aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee], generator name [Shubin_ResourceGathering_ShipMining], contract [Shubin_RG_Discovery_ShipMining_Stanton_Lawful_Common_Agricium], contractDefinitionId[11111111-1111-1111-1111-111111111111], objectiveId [dropoff_aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee_0], markerEntityId [1], zoneHostId [1], position [x: 1, y: 2, z: 3] [Team_MissionFeatures][Missions]`

func TestRayariDropoffThenComplete(t *testing.T) {
	state := NewWatcherState()
	accept := `Added notification "Contract Accepted:  Additional Resources For Research: " [1] to queue. MissionId: [33bb7e96-d848-4464-af75-43c2d90dba80]`
	if PatternAccepted.FindStringSubmatch(accept) == nil && PatternAcceptedFallback.FindStringSubmatch(accept) == nil {
		t.Fatalf("accept regex missed %q", accept)
	}
	ApplyMissionLogLine(accept, state, 1)
	ApplyMissionLogLine(rayariDrop, state, 2)
	if !state.DropoffSync {
		t.Fatal("expected a snapshot after the drop-off marker")
	}
	active := state.Active["33bb7e96-d848-4464-af75-43c2d90dba80"]
	if active == nil || active.Dropoff == nil || active.Dropoff.Kind != "harvestable" {
		t.Fatalf("dropoff %#v", active)
	}
	if active.Dropoff.X < 205000 || active.Dropoff.Contract == "" {
		t.Fatalf("coords/contract %#v", active.Dropoff)
	}
	ApplyMissionLogLine(rayariDeliver, state, 3)
	if active.Dropoff.Place != "Rayari Kaltag Research Outpost" {
		t.Fatalf("place %q", active.Dropoff.Place)
	}
	if len(active.Dropoff.Cargo) != 0 || active.Dropoff.RequiresPickup {
		t.Fatalf("gem deliver is not a supply crate: %#v", active.Dropoff)
	}
	if !state.ConsumeDropoffSync() {
		t.Fatal("deliver line should request another snapshot")
	}
	ApplyMissionLogLine(rayariDone, state, 4)
	if active.Dropoff != nil {
		t.Fatal("completed drop-off should clear")
	}
	if !state.ConsumeDropoffSync() {
		t.Fatal("clear should request a snapshot")
	}
}

func TestMiningDropoffKeepsSupplyCargo(t *testing.T) {
	state := NewWatcherState()
	ApplyMissionLogLine(`Added notification "Contract Accepted:  Mining: " [1] to queue. MissionId: [aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee]`, state, 1)
	ApplyMissionLogLine(miningDrop, state, 2)
	active := state.Active["aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"]
	if active == nil || active.Dropoff == nil || active.Dropoff.Kind != "supply" || !state.DropoffSync {
		t.Fatalf("mining should route as supply: %#v sync %v", active, state.DropoffSync)
	}
	iron := `<2026-12-01T00:00:01.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "New Objective: Deliver 10 SCU of Iron to Shubin Processing: " [89] to queue. MissionId: [aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee], ObjectiveId: [dropoff_aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee_0] [Team_CoreGameplayFeatures][Missions][Comms]`
	ice := `<2026-12-01T00:00:02.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "New Objective: Deliver 8 SCU of Pressurized Ice to Shubin Processing: " [90] to queue. MissionId: [aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee], ObjectiveId: [dropoff_aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee_1] [Team_CoreGameplayFeatures][Missions][Comms]`
	ApplyMissionLogLine(iron, state, 3)
	ApplyMissionLogLine(ice, state, 4)
	if active.Dropoff.Place != "Shubin Processing" || len(active.Dropoff.Cargo) != 2 {
		t.Fatalf("cargo %#v", active.Dropoff)
	}
	if active.Dropoff.Cargo[0].Name != "Iron" || active.Dropoff.Cargo[0].Scu != 10 || active.Dropoff.Cargo[1].Name != "Pressurized Ice" || active.Dropoff.Cargo[1].Scu != 8 {
		t.Fatalf("cargo %#v", active.Dropoff.Cargo)
	}
	pickup := `<2026-12-01T00:00:03.000Z> Added notification "New Objective: Pick up 4 SCU of Iron from Port Olisar: " MissionId: [aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee], ObjectiveId: [pickup_aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee_0]`
	ApplyMissionLogLine(pickup, state, 5)
	if !active.Dropoff.RequiresPickup {
		t.Fatal("pickup on the same mission should block a buy route")
	}
}

func TestCourierKind(t *testing.T) {
	if DropoffKind("FTL_Courier") != "courier" || DropoffKind("Covalex_DeliveryPilot") != "delivery" || DropoffKind("Covalex_Hauling") != "hauling" || DropoffKind("Shubin_CareerBoard") != "supply" {
		t.Fatal("kind map")
	}
}

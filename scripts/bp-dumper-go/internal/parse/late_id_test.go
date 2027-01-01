package parse

import (
	"fmt"
	"testing"
)

const (
	lateGUID = "03f42000-aaf9-4c4f-ace0-000000000001"
	lateID   = "593a375f-1344-4eea-a8cb-caf3acbd9fb5"
)

func lateAccept(guid string) string {
	return fmt.Sprintf(`Added notification "Contract Accepted:  Kill Order: " [1] to queue. MissionId: [%s]`, guid)
}

func lateMarker(guid, id string) string {
	return fmt.Sprintf(`<CLocalMissionPhaseMarker::CreateMarker> Creating objective marker: missionId [%s], generator name [HeadHunters], contract [HH_KillShip], contractDefinitionId[%s], objectiveId [go_0], markerEntityId [1]`, guid, id)
}

func TestContractIDBeforeAcceptIsNotLate(t *testing.T) {
	state := NewWatcherState()
	ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 1)
	active := ApplyMissionLogLine(lateAccept(lateGUID), state, 2)
	if active == nil || active.ContractDefinitionID != lateID {
		t.Fatalf("accept should carry the id: %#v", active)
	}
	ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 3)
	if late := state.ConsumeLateIDs(); len(late) != 0 {
		t.Fatalf("nothing to send again, got %d", len(late))
	}
}

func TestLateContractIDIsSentOnce(t *testing.T) {
	for _, delay := range []float64{0, 1, 137, 4651} {
		state := NewWatcherState()
		active := ApplyMissionLogLine(lateAccept(lateGUID), state, 100)
		if active == nil || active.ContractDefinitionID != "" {
			t.Fatalf("accept should have no id yet: %#v", active)
		}
		if late := state.ConsumeLateIDs(); len(late) != 0 {
			t.Fatal("no id, nothing to send")
		}
		ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 100+delay)
		late := state.ConsumeLateIDs()
		if len(late) != 1 || late[0].GUID != lateGUID || late[0].ContractDefinitionID != lateID || late[0].DebugName != "Kill Order" {
			t.Fatalf("delay %v: %#v", delay, late)
		}
		if state.RecentLifecycle[0].ContractDefinitionID != lateID {
			t.Fatal("a blueprint received now should name the contract")
		}
		ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 101+delay)
		if again := state.ConsumeLateIDs(); len(again) != 0 {
			t.Fatal("repeated markers must not send again")
		}
	}
}

func TestLateContractIDWithoutAcceptTitle(t *testing.T) {
	state := NewWatcherState()
	state.RecordAccepted(lateGUID, 1, "")
	ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 2)
	if late := state.ConsumeLateIDs(); len(late) != 1 || late[0].ContractDefinitionID != lateID {
		t.Fatalf("%#v", late)
	}
}

func TestLateContractIDAfterMissionEnded(t *testing.T) {
	state := NewWatcherState()
	ApplyMissionLogLine(lateAccept(lateGUID), state, 1)
	state.RecordEnd(lateGUID, "Abandon", 2)
	ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 3)
	if late := state.ConsumeLateIDs(); len(late) != 0 {
		t.Fatal("an ended mission must not come back")
	}

	// Queued while the game was in the menu, ended before it could be sent
	state = NewWatcherState()
	ApplyMissionLogLine(lateAccept(lateGUID), state, 1)
	ApplyMissionLogLine(lateMarker(lateGUID, lateID), state, 2)
	state.RecordEnd(lateGUID, "Complete", 3)
	if late := state.ConsumeLateIDs(); len(late) != 0 {
		t.Fatal("an ended mission must not be sent")
	}
}

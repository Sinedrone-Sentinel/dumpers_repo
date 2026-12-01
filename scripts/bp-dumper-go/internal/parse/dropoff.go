package parse

import (
	"strconv"
	"strings"
)

// DropoffKind maps a Game.log generator to a member-facing turn-in kind.
// Mining, Hockrow, and recovery generators are not routed.
func DropoffKind(generator string) string {
	switch generator {
	case "Rayari_RecoverItem":
		return "harvestable"
	case "Covalex_Hauling", "RedWind_Hauling", "LingFamilyHauling_Hauling":
		return "hauling"
	case "FTL_Courier":
		return "courier"
	case "Covalex_DeliveryPilot":
		return "delivery"
	default:
		return ""
	}
}

func (s *WatcherState) ConsumeDropoffSync() bool {
	if s == nil || !s.DropoffSync {
		return false
	}
	s.DropoffSync = false
	return true
}

func cloneDropoff(d *Dropoff) *Dropoff {
	if d == nil {
		return nil
	}
	cp := *d
	return &cp
}

func (s *WatcherState) setDropoff(guid string, d Dropoff) {
	if s == nil || guid == "" || guid == ZeroMissionGUID {
		return
	}
	entry := s.GUIDMap[guid]
	if entry == nil {
		entry = &MissionEntry{DebugName: d.Contract, Generator: d.Generator}
		s.GUIDMap[guid] = entry
	}
	entry.Dropoff = cloneDropoff(&d)
	if active := s.Active[guid]; active != nil {
		active.Dropoff = cloneDropoff(&d)
		s.DropoffSync = true
	}
}

func (s *WatcherState) annotateDropoff(guid, objectiveID, text, place string) {
	entry := s.GUIDMap[guid]
	if entry == nil || entry.Dropoff == nil || entry.Dropoff.ObjectiveID != objectiveID {
		return
	}
	changed := false
	if text != "" && entry.Dropoff.Text != text {
		entry.Dropoff.Text = text
		changed = true
	}
	if place != "" && entry.Dropoff.Place != place {
		entry.Dropoff.Place = place
		changed = true
	}
	if active := s.Active[guid]; active != nil && active.Dropoff != nil {
		active.Dropoff = cloneDropoff(entry.Dropoff)
		if changed {
			s.DropoffSync = true
		}
	}
}

func (s *WatcherState) clearDropoff(guid, objectiveID string) {
	entry := s.GUIDMap[guid]
	if entry != nil && entry.Dropoff != nil && entry.Dropoff.ObjectiveID == objectiveID {
		entry.Dropoff = nil
	}
	if active := s.Active[guid]; active != nil && active.Dropoff != nil && active.Dropoff.ObjectiveID == objectiveID {
		active.Dropoff = nil
		s.DropoffSync = true
	}
}

func applyDropoffLine(line string, state *WatcherState) {
	if m := PatternDropoffDone.FindStringSubmatch(line); m != nil {
		state.clearDropoff(m[1], m[2])
		return
	}
	if m := PatternDeliver.FindStringSubmatch(line); m != nil {
		textIdx := PatternDeliver.SubexpIndex("text")
		placeIdx := PatternDeliver.SubexpIndex("place")
		guidIdx := PatternDeliver.SubexpIndex("guid")
		objIdx := PatternDeliver.SubexpIndex("obj")
		state.annotateDropoff(
			strings.TrimSpace(m[guidIdx]),
			strings.TrimSpace(m[objIdx]),
			strings.TrimSpace(m[textIdx]),
			strings.TrimSpace(m[placeIdx]),
		)
		return
	}
	obj := PatternObjectiveID.FindStringSubmatch(line)
	if obj == nil || !strings.HasPrefix(obj[1], "dropoff_") {
		return
	}
	contract := PatternMissionContract.FindStringSubmatch(line)
	if contract == nil {
		return
	}
	gen := ""
	if g := PatternMissionGenerator.FindStringSubmatch(line); g != nil {
		gen = g[1]
	}
	kind := DropoffKind(gen)
	if kind == "" {
		return
	}
	pos := PatternMarkerPos.FindStringSubmatch(line)
	if pos == nil {
		return
	}
	x, errX := strconv.ParseFloat(pos[1], 64)
	y, errY := strconv.ParseFloat(pos[2], 64)
	z, errZ := strconv.ParseFloat(pos[3], 64)
	if errX != nil || errY != nil || errZ != nil {
		return
	}
	state.setDropoff(contract[1], Dropoff{
		X:           x,
		Y:           y,
		Z:           z,
		Generator:   gen,
		Kind:        kind,
		Contract:    contract[2],
		ObjectiveID: obj[1],
	})
}

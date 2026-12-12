package parse

import (
	"regexp"
	"strconv"
	"strings"
)

var deliverCargoRe = regexp.MustCompile(`(?i)^(?:deliver\s+)?(?:\d+\s*/\s*)?(\d+)\s+SCU\s+of\s+(.+)$`)

// DropoffKind maps a Game.log generator to a member-facing turn-in kind.
// Hockrow and recovery generators are not routed. Mining supply orders are.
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
	case "Shubin_ResourceGathering_ShipMining", "Shubin_CareerBoard":
		return "supply"
	default:
		return ""
	}
}

func pickupKind(kind string) bool {
	return kind == "hauling" || kind == "courier" || kind == "delivery"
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
	if len(d.Cargo) > 0 {
		cp.Cargo = append([]DropoffCargo(nil), d.Cargo...)
	}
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
	d.RequiresPickup = entry.SawPickup || pickupKind(d.Kind)
	entry.Dropoff = cloneDropoff(&d)
	if active := s.Active[guid]; active != nil {
		active.Dropoff = cloneDropoff(&d)
		s.DropoffSync = true
	}
}

func parseDeliverCargo(text string) *DropoffCargo {
	body := strings.TrimSpace(text)
	if body == "" {
		return nil
	}
	m := deliverCargoRe.FindStringSubmatch(body)
	if m == nil {
		return nil
	}
	scu, err := strconv.Atoi(m[1])
	name := strings.Trim(strings.TrimSpace(m[2]), " .")
	if err != nil || scu <= 0 || scu > 100000 || name == "" {
		return nil
	}
	return &DropoffCargo{Name: name, Scu: scu}
}

func appendCargo(d *Dropoff, cargo DropoffCargo) bool {
	for _, have := range d.Cargo {
		if have.Scu == cargo.Scu && strings.EqualFold(have.Name, cargo.Name) {
			return false
		}
	}
	d.Cargo = append(d.Cargo, cargo)
	return true
}

func (s *WatcherState) notePickup(guid string) {
	if s == nil || guid == "" || guid == ZeroMissionGUID {
		return
	}
	entry := s.GUIDMap[guid]
	if entry == nil {
		entry = &MissionEntry{}
		s.GUIDMap[guid] = entry
	}
	entry.SawPickup = true
	if entry.Dropoff == nil || entry.Dropoff.RequiresPickup {
		return
	}
	entry.Dropoff.RequiresPickup = true
	if active := s.Active[guid]; active != nil {
		active.Dropoff = cloneDropoff(entry.Dropoff)
		s.DropoffSync = true
	}
}

func (s *WatcherState) annotateDropoff(guid, objectiveID, text, place string) {
	entry := s.GUIDMap[guid]
	if entry == nil || entry.Dropoff == nil {
		return
	}
	changed := false
	if text != "" && entry.Dropoff.Text != text {
		entry.Dropoff.Text = text
		changed = true
	}
	// A later commodity on this mission keeps the first place.
	if place != "" && (entry.Dropoff.Place == "" || entry.Dropoff.ObjectiveID == objectiveID) && entry.Dropoff.Place != place {
		entry.Dropoff.Place = place
		changed = true
	}
	if cargo := parseDeliverCargo(text); cargo != nil && appendCargo(entry.Dropoff, *cargo) {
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
	if m := PatternPickupMarker.FindStringSubmatch(line); m != nil {
		state.notePickup(m[1])
	} else if m := PatternPickupNotice.FindStringSubmatch(line); m != nil {
		state.notePickup(m[1])
	}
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

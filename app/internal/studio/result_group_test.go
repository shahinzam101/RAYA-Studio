package studio

import (
	"raya/internal/config"
	"testing"
)

func TestSoloResults(t *testing.T) {
	s := productionStudio(t)
	b := &s.cfg.Results[0]
	b.ID = "i2p-final-1"
	b.Rows = []config.ResultRow{{Winner: true}, {Badge: "مرحلهٔ پردیس"}, {Badge: "فرصت دوباره"}}
	for i, group := range []string{"silver", "campus", "retry", ""} {
		slide := Slide{Title: b.Name, Template: 9, Stats: b.ID, ResultGroup: group}
		cmd := Command{Action: "present", Mode: "take", Target: s.activeProjectID, Confirm: true, ConfigVersion: s.cfgVersion, Present: &Presentation{Slide: slide, Layout: "full", LCD: true}}
		if err := s.Apply(cmd, 100); err != nil {
			t.Fatal(err)
		}
		rows := s.Snapshot(false, false).Present.Slide.Board.Rows
		if len(b.Rows) != 3 {
			t.Fatal("mutated source")
		}
		if group == "" {
			if len(rows) != 3 {
				t.Fatal("lost teams")
			}
		} else if len(rows) != 1 || rows[0].Badge != b.Rows[i].Badge {
			t.Fatal(group)
		}
	}
	empty := b.Clone()
	empty.Rows = empty.Rows[:1]
	if selectResultGroup(&empty, "campus") == nil || selectResultGroup(&empty, "invalid") == nil {
		t.Fatal("empty category accepted")
	}
}

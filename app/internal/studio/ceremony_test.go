package studio

import (
	"raya/internal/config"
	"strings"
	"testing"
)

func TestCeremonyIsolation(t *testing.T) {
	dir := t.TempDir()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	s, err := NewStudio(ws, "test")
	if err != nil {
		t.Fatal(err)
	}
	o := &Ceremony{Project: s.activeProjectID, Page: 2, FixedPage: 2, Title: 70, Cycle: 5, Accent: "#fed123", Layout: "cards"}
	c := Command{Action: "ceremony", Mode: "lcd", Ceremony: o}
	if s.Apply(c, 1000) == nil {
		t.Fatal("missing confirmation")
	}
	c.Confirm = true
	if err = s.Apply(c, 1000); err != nil {
		t.Fatal(err)
	}
	if len(s.graphics) > 0 || s.lcd == nil || s.lcd.FixedPage != 2 {
		t.Fatal("LCD isolation")
	}
	c.Mode = "line"
	if err = s.Apply(c, 2000); err != nil {
		t.Fatal(err)
	}
	if len([]rune(s.graphics["ticker"].Heading)) < 2 {
		t.Fatal("team heading")
	}
	c.Mode = "film"
	o.Duration = 5000
	c.Target = "../other"
	if s.Apply(c, 3000) == nil {
		t.Fatal("invalid movie")
	}
	c.Target = strings.Repeat("a", 64) + ".webm"
	if err = s.Apply(c, 3000); err != nil {
		t.Fatal(err)
	}
	if s.graphics["screen"].End != 8000 || len(s.graphics) != 1 {
		t.Fatal("film timing")
	}
	s.Tick(9000)
	if len(s.graphics) != 0 || s.lcd == nil {
		t.Fatal("expiry")
	}
	s.Apply(Command{Action: "clear"}, 9000)
	if s.lcd != nil {
		t.Fatal("emergency")
	}
}

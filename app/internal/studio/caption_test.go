package studio

import (
	"raya/internal/config"
	"testing"
)

func TestCaptionSafety(t *testing.T) {
	ws, _, err := config.OpenWorkspace(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	s, err := NewStudio(ws, "test")
	if err != nil {
		t.Fatal(err)
	}
	c := Command{Action: "caption", Mode: "show", Confirm: true, Caption: &Caption{Project: s.activeProjectID, Text: "سلام رایا", Theme: "night", Position: "auto", Size: 50, Hold: 4}}
	if err := s.Apply(c, 100); err != nil {
		t.Fatal(err)
	}
	if s.caption.End != 4100 {
		t.Fatal("expiry")
	}
	s.Tick(4100)
	if s.caption != nil {
		t.Fatal("expired caption")
	}
	if err := s.Apply(c, 4200); err != nil {
		t.Fatal(err)
	}
	if err := s.Apply(Command{Action: "clear"}, 4300); err != nil {
		t.Fatal(err)
	}
	if s.caption != nil || s.Apply(c, 4400) == nil {
		t.Fatal("stale caption after emergency clear")
	}
	c.Caption.Epoch = s.captionEpoch
	c.Caption.Project = "other"
	if s.Apply(c, 4500) == nil {
		t.Fatal("project mismatch")
	}
}

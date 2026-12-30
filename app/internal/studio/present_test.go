package studio

import "testing"

func TestPresentRoutesAndPrivacy(t *testing.T) {
	s := productionStudio(t)
	input := &Presentation{Slide: Slide{Template: 2, Title: "سه مسیر"}, Script: "متن خصوصی", Layout: "left", LCD: true, Duration: .65}
	cmd := Command{Action: "present", Confirm: true, Target: s.activeProjectID, Present: input}
	apply := func(mode string, at int64) {
		t.Helper()
		cmd.Mode = mode
		if err := s.Apply(cmd, at); err != nil {
			t.Fatal(mode, err)
		}
	}
	apply("take", 100)
	original := s.Snapshot(false, false).Present
	if original.Script != "" || s.PromptView().Notes != input.Script {
		t.Fatal("script visibility")
	}
	input.Slide.Title = "future"
	input.Layout = "camera"
	apply("route", 150)
	if s.present.Slide.Title != "سه مسیر" || !s.present.LCD || s.present.ID != original.ID {
		t.Fatal("routing took preview")
	}
	apply("pause", 300)
	apply("pause", 400)
	apply("resume", 800)
	if s.present.Start != 600 || original.Start != 100 {
		t.Fatal("pause position or snapshot mutated")
	}
	apply("black", 850)
	if !s.present.Black {
		t.Fatal("no blackout")
	}
	apply("restore", 900)
	apply("replay", 950)
	if s.present.Black || s.present.ID == original.ID {
		t.Fatal("restore/replay")
	}
	apply("cut", 1000)
	if !s.present.Cut || s.present.Slide.Title != "future" {
		t.Fatal("cut")
	}
	cmd.Target = "wrong"
	if s.Apply(cmd, 1100) == nil {
		t.Fatal("stale project")
	}
	s.Apply(Command{Action: "clear"}, 1200)
	if s.present != nil || s.PromptView().Notes != "" {
		t.Fatal("failed clear")
	}
}

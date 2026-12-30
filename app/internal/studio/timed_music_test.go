package studio

import "testing"

func TestTimedResultsMusic(t *testing.T) {
	s := productionStudio(t)
	s.cfg.Brand.BuiltInBrand = "i2p"
	index := -1
	for i, slate := range s.cfg.Slates {
		if slate.Mood == "results-teaser" {
			index = i
			break
		}
	}
	if index < 0 {
		t.Fatal("missing teaser preset")
	}
	cmd := Command{Action: "show", Kind: "screen", Index: index, Seconds: 600, CountdownMode: "duration", Confirm: true}
	if err := s.Apply(cmd, 1000); err != nil {
		t.Fatal(err)
	}
	if s.clock.Deadline != 601000 || s.music == nil || !s.music.Loop || !s.music.ClockFade || s.music.Track != "awards-wait" {
		t.Fatal("timed track was not paired")
	}
	if err := s.Apply(Command{Action: "countdown", Mode: "pause"}, 3000); err != nil {
		t.Fatal(err)
	}
	if s.clock.Running || s.clock.Remaining != 598000 {
		t.Fatal("timer did not pause")
	}
	cmd.ModeText = "silent"
	if err := s.Apply(cmd, 4000); err != nil {
		t.Fatal(err)
	}
	if s.music == nil || !s.music.Fading || s.music.End != 4360 {
		t.Fatal("replaced countdown music did not fade")
	}
}

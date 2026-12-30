package studio

import "testing"

func TestMusicCue(t *testing.T) {
	s := &Studio{}
	c := Command{Action: "ceremony", Mode: "play", Target: "intro", Confirm: true, Ceremony: &Ceremony{Volume: 30}}
	if err := s.Apply(c, 1000); err != nil || s.music.End != 25000 {
		t.Fatal(err)
	}
	first := s.music
	c.Mode = "mix"
	c.Enabled = true
	if err := s.Apply(c, 1500); err != nil || !s.music.Duck || first.Duck {
		t.Fatal("mix changed earlier snapshot")
	}
	c.Mode = "fade"
	if err := s.Apply(c, 2000); err != nil || s.music.End != 3800 {
		t.Fatal("fade timing")
	}
	c.Mode = "play"
	c.Target = "outro"
	if err := s.Apply(c, 2300); err != nil || s.music.End != 34300 || s.music.ID == first.ID {
		t.Fatal("replace music")
	}
	c.Target = "unknown"
	if err := s.Apply(c, 2700); err == nil {
		t.Fatal("invalid track")
	}
}

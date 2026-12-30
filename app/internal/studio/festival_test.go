package studio

import "testing"

func TestFestivalTake(t *testing.T) {
	s := productionStudio(t)
	s.cfg.Brand.BuiltInBrand = "i2p"
	o := &Ceremony{Project: s.activeProjectID, Volume: 33, Mirror: true}
	c := Command{Action: "ceremony", Mode: "festival-intro", Target: "intro", Ceremony: o}
	if s.Apply(c, 1000) == nil {
		t.Fatal("unconfirmed take")
	}
	c.Confirm = true
	for _, slot := range []string{"intro", "break", "outro"} {
		c.Mode = "festival-" + slot
		c.Target = slot
		if err := s.Apply(c, 1000); err != nil {
			t.Fatal(err)
		}
		g := s.graphics["screen"]
		expectedEnd := 1000 + int64(bank[slot])*1000
		if slot == "break" {
			expectedEnd = 0
		}
		if g.Mood != c.Mode || g.End != 0 || s.music == nil || s.music.Track != slot || g.Start != s.music.Start || s.music.End != expectedEnd || s.music.Loop != (slot == "break") || s.lcd == nil || s.lcd.ID != g.ID {
			t.Fatal("paired take", slot)
		}
	}
	c.Target = "winner"
	if s.Apply(c, 1100) == nil || s.music.Track != "outro" {
		t.Fatal("invalid track disturbed live")
	}
	c.Mode = "camera"
	if err := s.Apply(c, 1300); err != nil || s.lcd != nil || !s.music.Fading || s.music.End > 1700 {
		t.Fatal("camera", err)
	}
	c.Mode = "festival-break"
	c.Target = ""
	o.Mirror = false
	if err := s.Apply(c, 2000); err != nil || s.music != nil || s.lcd != nil {
		t.Fatal("silent take", err)
	}
	s.cfg.Brand.BuiltInBrand = "none"
	if s.Apply(c, 2500) == nil {
		t.Fatal("blank project")
	}
}

package studio

import (
	"errors"
	"raya/internal/playout"
	"strings"
)

func festivalTrack(mode string) string {
	switch mode {
	case "festival-intro":
		return "intro"
	case "festival-break":
		return "break"
	case "festival-outro":
		return "outro"
	}
	return ""
}

func (s *Studio) festivalGraphic(mode string) Graphic {
	g := Graphic{Kind: "screen", Cue: "screen", Full: true, Mood: mode, Theme: "dark", Style: s.cfg.Styles["screen"]}
	g.Style.Enter = 420
	g.Style.Exit = 420
	g.Style.Hold = 0
	g.Heading = map[string]string{"festival-intro": "تیزر اعلام نتایج", "festival-break": "میان‌برنامه", "festival-outro": "اختتامیه"}[mode]
	return g
}

// Take the picture and its optional score in a single validated command.
// The final still holds until the director takes another shot.
func (s *Studio) festivalTake(c Command, now int64) error {
	track := festivalTrack(c.Mode)
	o := c.Ceremony
	invalid := errors.New("تنظیمات پخش جشنواره معتبر نیست")
	if track == "" || s.cfg.Brand.BuiltInBrand != "i2p" || o.Volume < 0 || o.Volume > 100 {
		return invalid
	}
	duration := bank[track] * 1000
	if c.Target != "" && c.Target != track {
		if !playout.AudioID.MatchString(c.Target) || o.Duration < 500 || o.Duration > 7200000 {
			return invalid
		}
		duration = min(duration, o.Duration)
	}
	g := s.festivalGraphic(c.Mode)
	s.activate(g, now, false)
	g = s.graphics["screen"]
	s.music = nil
	s.fx = nil
	if c.Target != "" {
		s.sequence++
		s.music = &Music{ID: s.sequence, Track: c.Target, Start: now, End: now + int64(duration), Volume: o.Volume, Out: duration, Fade: 180, Owner: g.ID}
		if track == "break" {
			s.music.End = 0
			s.music.Out = 0
			s.music.Loop = true
		}
	}
	if o.Mirror {
		s.disableSlideLCD()
		lcd := g
		s.lcd = &lcd
	}
	return nil
}

// An independent audio deck take or an independently routed LCD must survive.
func (s *Studio) leaveFestival(g Graphic, now int64) {
	if (!strings.HasPrefix(g.Mood, "festival-") && g.Mood != "results-teaser") || g.ID == 0 {
		return
	}
	if s.music != nil && s.music.Owner == g.ID {
		m := *s.music
		m.Fading = true
		if m.End == 0 || m.End > now+360 {
			m.End = now + 360
		}
		s.music = &m
	}
	if s.lcd != nil && s.lcd.ID == g.ID {
		s.lcd = nil
	}
}

func (s *Studio) startResultsMusic(g Graphic, now int64, volume int) {
	s.sequence++
	s.fx = nil
	s.music = &Music{ID: s.sequence, Track: "awards-wait", Start: now, Volume: volume, Loop: true, Fade: 500, Owner: g.ID, ClockFade: true}
}

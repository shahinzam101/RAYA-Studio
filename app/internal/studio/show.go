package studio

import (
	"errors"
	"raya/internal/playout"
)

type Music struct {
	ClockFade bool   `json:"clockFade,omitempty"`
	Owner     uint64 `json:"-"`
	In        int    `json:"in,omitempty"`
	Out       int    `json:"out,omitempty"`
	Loop      bool   `json:"loop,omitempty"`
	Fade      int    `json:"fade,omitempty"`

	ID     uint64 `json:"id"`
	Track  string `json:"track"`
	Start  int64  `json:"start"`
	End    int64  `json:"end"`
	Volume int    `json:"volume"`
	Duck   bool   `json:"duck"`
	Fading bool   `json:"fading"`
}

type Speaker struct {
	Face     string `json:"face,omitempty"`
	Motion   string `json:"motion,omitempty"`
	Name     string `json:"name"`
	Role     string `json:"role"`
	Org      string `json:"org"`
	Badge    string `json:"badge"`
	Accent   string `json:"accent"`
	Variant  string `json:"variant"`
	Position string `json:"position"`
	Font     int    `json:"font"`
	Width    int    `json:"width"`
	Hold     int    `json:"hold"`
	Portrait bool   `json:"portrait"`
}

func (s *Studio) showSpeaker(c Command, now int64) error {
	p := c.Ceremony.Speaker
	if p == nil || !hexColor.MatchString(p.Accent) || p.Font < 36 || p.Font > 64 || p.Width < 580 || p.Width > 1100 || p.Hold < 0 || p.Hold > 90 || len([]rune(p.Name)) > 60 || p.Name == "" || len([]rune(p.Role)) > 100 || len([]rune(p.Org)) > 100 || len([]rune(p.Badge)) > 28 {
		return errors.New("اطلاعات زیرنویس معتبر نیست")
	}
	switch p.Position {
	case "bottom-center", "bottom-left", "bottom-right":
	default:
		return errors.New("موقعیت نامعتبر")
	}
	switch p.Variant {
	case "night", "paper", "line":
	default:
		return errors.New("سبک نامعتبر")
	}
	mode := "guest"
	if c.Index < 0 {
		mode = "presenter"
	}
	g, err := s.MakeGraphic("lower", mode, c.Index)
	if err != nil && (c.Index < -1 || c.Index >= len(s.cfg.Guests)) {
		return err
	}
	g.Layout = nil
	g.Speaker = p
	g.MessageLook = nil
	g.Heading = p.Name
	g.Subtitle = p.Role
	g.Detail = p.Org
	g.Category = p.Badge
	if !p.Portrait {
		g.Asset = ""
	}
	g.Style.FontSize = p.Font
	g.Style.Scale = 1
	g.Style.Hold = p.Hold
	g.Style.Position = p.Position
	g.Style.Enter = 550
	g.Style.Exit = 360
	s.activate(g, now, false)
	return nil
}

func (s *Studio) soundtrack(c Command, now int64) error {
	o := c.Ceremony
	if o.Volume < 0 || o.Volume > 100 {
		return errors.New("سطح صدا معتبر نیست")
	}
	if c.Mode == "play" {
		if s.graphics["screen"].Mood == "film" {
			return errors.New("ابتدا پخش ویدیو را متوقف کنید")
		}
		var length int64
		if c.Target == "break" {
			length = 101956
		} else if sec := bank[c.Target]; sec > 0 {
			length = int64(sec) * 1000
		} else {
			if !playout.AudioID.MatchString(c.Target) || o.Duration < 500 || o.Duration > 7200000 {
				return errors.New("قطعه معتبر نیست")
			}
			length = int64(o.Duration)
		}
		out := o.Out
		if out == 0 {
			out = int(length)
		}
		if o.In < 0 || out > int(length) || out-o.In < 500 || o.Fade < 0 || o.Fade > 6000 {
			return errors.New("بازهٔ صدا معتبر نیست")
		}
		s.sequence++
		m := &Music{ID: s.sequence, Track: c.Target, Start: now, End: now + int64(out-o.In), Volume: o.Volume, Duck: c.Enabled, In: o.In, Out: out, Loop: o.Loop, Fade: o.Fade}
		if isFX(c.Target) {
			m.Loop = false
			s.fx = m
		} else {
			if m.Loop {
				m.End = 0
			}
			s.music = m
		}
		return nil
	}
	if c.Mode == "cutfx" {
		s.fx = nil
		return nil
	}
	if s.music == nil {
		return nil
	}
	m := *s.music
	switch c.Mode {
	case "mix":
		m.Volume = o.Volume
		m.Duck = c.Enabled
	case "fade":
		ms := int64(m.Fade)
		if ms == 0 {
			ms = 1800
		}
		if m.End == 0 || m.End > now+ms {
			m.End = now + ms
		}
		m.Fading = true
	case "stop":
		s.music = nil
		return nil
	}
	s.music = &m
	return nil
}

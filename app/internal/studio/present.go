package studio

import (
	"errors"
	"net/url"
	"raya/internal/config"
	"strings"
	"unicode/utf8"
)

type Slide struct {
	ResultGroup string              `json:"resultGroup,omitempty"`
	Board       *config.ResultBoard `json:"board,omitempty"`
	Template    int                 `json:"template"`
	Title       string              `json:"title"`
	Body        string              `json:"body"`
	Date        string              `json:"date"`
	Stats       string              `json:"stats"`
	Image       string              `json:"image"`
}

type Presentation struct {
	Slide    Slide   `json:"slide"`
	Layout   string  `json:"layout"`
	LCD      bool    `json:"lcd"`
	Light    bool    `json:"light"`
	Duration float64 `json:"duration"`
	Script   string  `json:"script,omitempty"`
	ID       uint64  `json:"id"`
	Start    int64   `json:"start"`
	Paused   bool    `json:"paused"`
	Position int64   `json:"position"`
	Black    bool    `json:"black"`
	Cut      bool    `json:"cut"`
}

func (q Slide) valid() bool {
	if q.Template < 1 || q.Template > 9 || strings.TrimSpace(q.Title) == "" {
		return false
	}
	if q.Image != "" {
		name, err := url.PathUnescape(strings.TrimPrefix(q.Image, "/media/"))
		if err != nil || !strings.HasPrefix(q.Image, "/media/") || name == "" || strings.ContainsAny(name, "/\\?#") || name == "." || name == ".." {
			return false
		}
	}
	return utf8.RuneCountInString(q.Title) <= 160 && utf8.RuneCountInString(q.Body) <= 2000 && utf8.RuneCountInString(q.Date) <= 200 && utf8.RuneCountInString(q.Stats) <= 100 && len(q.Image) <= 1024
}

func (s *Studio) presentation(c Command, now int64) error {
	invalid := errors.New("پروژه یا تنظیمات ارائه را بررسی کنید")
	if !c.Confirm || c.Target != s.activeProjectID {
		return invalid
	}
	if c.Mode == "off" {
		s.present = nil
		return nil
	}
	take := c.Mode == "take" || c.Mode == "cut"
	var p Presentation
	if !take {
		if s.present == nil {
			return errors.New("ابتدا یک اسلاید را پخش کنید")
		}
		p = *s.present
	}
	if take || c.Mode == "route" {
		if c.Present == nil {
			return invalid
		}
		switch c.Present.Layout {
		case "full", "left", "right", "lcd", "camera":
			p.Layout = c.Present.Layout
			p.LCD = c.Present.LCD || p.Layout == "lcd"
		default:
			return invalid
		}
		if take {
			in := c.Present
			if !in.Slide.valid() || in.Duration < 0 || in.Duration > 6 || utf8.RuneCountInString(in.Script) > 6000 {
				return invalid
			}
			p.Slide = in.Slide
			p.Slide.Board = nil
			if in.Slide.Template == 9 {
				if c.ConfigVersion != s.cfgVersion || c.Index < 0 || c.Index >= len(s.cfg.Results) {
					return invalid
				}
				b := s.cfg.Results[c.Index].Clone()
				if !strings.HasPrefix(b.ID, "i2p-final-") || b.ID != in.Slide.Stats {
					return invalid
				}
				if err := selectResultGroup(&b, in.Slide.ResultGroup); err != nil {
					return err
				}
				p.Slide.Title = b.Name
				p.Slide.Board = &b
			}
			p.Script = in.Script
			p.Light = in.Light
			p.Duration = in.Duration
			p.Cut = c.Mode == "cut"
			s.privatePrompt = Prompt{}
			if s.order != nil {
				s.order.Auto = false
				s.order.Director = ""
			}
			s.setSchedules(true, now)
		}
		if p.LCD {
			s.lcd = nil
		}
		if p.Layout != "lcd" {
			for kind, g := range s.graphics {
				if g.Full {
					s.leaveFestival(g, now)
					delete(s.graphics, kind)
				}
			}
			s.clock = nil
			s.countSpec = nil
		}
	}
	switch c.Mode {
	case "take", "cut", "replay":
		s.sequence++
		p.ID = s.sequence
		p.Start = now
		p.Position = 0
		p.Paused = false
		if c.Mode == "replay" {
			p.Cut = false
		}
	case "pause":
		if !p.Paused {
			p.Position = max(0, now-p.Start)
			p.Paused = true
		}
	case "resume":
		if p.Paused {
			p.Start = now - p.Position
			p.Paused = false
		}
	case "black":
		p.Black = true
	case "restore":
		p.Black = false
	case "route":
	default:
		return invalid
	}
	s.present = &p
	return nil
}

func (s *Studio) disableSlideLCD() {
	if s.present == nil {
		return
	}
	p := *s.present
	p.LCD = false
	if p.Layout == "lcd" {
		p.Layout = "camera"
	}
	s.present = &p
}

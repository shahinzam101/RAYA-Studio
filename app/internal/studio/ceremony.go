package studio

import (
	"errors"
	"regexp"
	"strings"
)

type Ceremony struct {
	Mirror      bool     `json:"mirror,omitempty"`
	ResultGroup string   `json:"resultGroup,omitempty"`
	In          int      `json:"in,omitempty"`
	Out         int      `json:"out,omitempty"`
	Loop        bool     `json:"loop,omitempty"`
	Fade        int      `json:"fade,omitempty"`
	Speaker     *Speaker `json:"speaker,omitempty"`
	FixedPage   int      `json:"fixedPage"`
	Project     string   `json:"project"`
	Layout      string   `json:"layout"`
	Accent      string   `json:"accent"`
	Page        int      `json:"page"`
	Cycle       int      `json:"cycle"`
	Title       int      `json:"title"`
	Winners     bool     `json:"winners"`
	Row         int      `json:"row"`
	Heading     string   `json:"heading"`
	Subtitle    string   `json:"subtitle"`
	Volume      int      `json:"volume"`
	Duration    int      `json:"duration"`
}

var hexColor = regexp.MustCompile("^#[a-fA-F0-9]{6}$")
var movie = regexp.MustCompile("^[a-f0-9]{64}[.](mp4|webm)$")

func (s *Studio) ceremony(c Command, now int64) error {
	o := c.Ceremony
	invalid := errors.New("تنظیمات مراسم یا پروژه معتبر نیست")
	if o == nil || o.Project != s.activeProjectID || !c.Confirm {
		return invalid
	}
	switch c.Mode {
	case "festival-intro", "festival-break", "festival-outro":
		return s.festivalTake(c, now)
	case "play", "mix", "fade", "stop", "cutfx":
		return s.soundtrack(c, now)
	case "speaker":
		return s.showSpeaker(c, now)
	case "black":
		s.disableSlideLCD()
		s.lcd = nil
		return nil
	case "camera":
		s.present = nil
		for k, g := range s.graphics {
			if g.Full || g.Mood == "award-line" {
				s.hide(k, now)
			}
		}
		return nil
	case "film", "tribute":
		if len([]rune(o.Heading)) > 100 || len([]rune(o.Subtitle)) > 220 {
			return invalid
		}
		g := Graphic{Kind: "screen", Cue: "screen", Full: true, Mood: c.Mode, Theme: "dark", Heading: o.Heading, Subtitle: o.Subtitle, Style: s.cfg.Styles["screen"]}
		g.Style.Enter = 500
		g.Style.Exit = 380
		g.Style.Hold = 0
		if c.Mode == "film" {
			if !movie.MatchString(c.Target) || o.Duration < 500 || o.Duration > 7200000 || o.Volume < 0 || o.Volume > 100 {
				return invalid
			}
			s.music = nil
			s.fx = nil
			g.Asset = "/api/films/" + c.Target
			g.Size = o.Volume
		}
		s.activate(g, now, false)
		if c.Mode == "film" {
			g = s.graphics["screen"]
			g.End = now + int64(o.Duration)
			s.graphics["screen"] = g
		}
		return nil
	case "board", "lcd", "line", "both":
		mode := ""
		if o.Winners && c.Mode != "line" {
			mode = "winners"
		}
		g, err := s.MakeGraphic("results", mode, c.Index)
		if err != nil {
			return err
		}
		b := g.Board
		if !hexColor.MatchString(o.Accent) {
			return invalid
		}
		if c.Mode == "line" {
			if o.Row < 0 || o.Row >= len(b.Rows) || len(b.Columns) == 0 {
				return invalid
			}
			row := b.Rows[o.Row]
			parts := []string{}
			for _, col := range b.Columns {
				switch strings.ToLower(col.Key) {
				case "rank", "index", "no":
					continue
				}
				if v := strings.TrimSpace(row.Values[col.Key]); v != "" {
					parts = append(parts, v)
				}
			}
			if len(parts) == 0 {
				return invalid
			}
			style := s.cfg.Styles["ticker"]
			style.Position = "bottom-center"
			style.Scale = 1
			style.Hold = 0
			style.Enter = 450
			style.Exit = 320
			s.activate(Graphic{Kind: "ticker", Cue: "ticker", Mood: "award-line", Style: style, Heading: parts[0], Subtitle: strings.Join(parts[1:], "   •   "), Category: b.Name, Detail: row.Badge, Asset: o.Accent}, now, false)
			return nil
		}
		if o.Page < 1 || o.Page > 12 || o.Title < 44 || o.Title > 100 || o.Cycle < 4 || o.Cycle > 60 {
			return invalid
		}
		switch o.Layout {
		case "auto", "table", "cards", "podium":
		default:
			return invalid
		}
		if o.ResultGroup != "" {
			if err := selectResultGroup(b, o.ResultGroup); err != nil {
				return err
			}
			g.ResultGroup = o.ResultGroup
		}
		b.Accent = o.Accent
		b.Layout = o.Layout
		b.PageSize = o.Page
		b.CycleSeconds = o.Cycle
		b.AutoCycle = true
		if o.FixedPage < 0 || o.FixedPage > (len(b.Rows)+o.Page-1)/o.Page {
			return invalid
		}
		g.FixedPage = o.FixedPage
		g.Look.AccentColor = o.Accent
		g.Look.TitleSize = o.Title
		g.Style.Hold = 0
		g.Style.Enter = 600
		g.Style.Exit = 360
		if c.Mode != "board" {
			s.sequence++
			g.ID = s.sequence
			g.Start = now
			s.disableSlideLCD()
			s.lcd = &g
		}
		if c.Mode != "lcd" {
			s.activate(g, now, false)
		}
		return nil
	}
	return invalid
}

package studio

import (
	"errors"
	"fmt"
	"raya/internal/config"
	"strings"
)

// Cue notes and director messages are never included in the program snapshot.
type Cue struct {
	ResultGroup string `json:"resultGroup,omitempty"`
	Label       string `json:"label"`
	Kind        string `json:"kind"`
	Notes       string `json:"notes"`
	Duration    int    `json:"duration"`
	Index       int    `json:"index"`
	Row         int    `json:"row"`
	Auto        bool   `json:"auto"`
	Track       string `json:"track"`
	File        string `json:"file"`
	Color       string `json:"color"`
	Volume      int    `json:"volume"`
	In          int    `json:"in"`
	Out         int    `json:"out"`
	LCD         bool   `json:"lcd"`
	Effect      string `json:"effect"`
}
type RunningOrder struct {
	List     []Cue  `json:"list"`
	Index    int    `json:"index"`
	Start    int64  `json:"start"`
	First    int64  `json:"first"`
	Until    int64  `json:"until"`
	Auto     bool   `json:"auto"`
	Done     []bool `json:"done"`
	Director string `json:"director"`
	Error    string `json:"error"`
	Version  uint64 `json:"version"`
	Config   int64  `json:"config"`
}
type Prompt struct {
	Label    string `json:"label"`
	Notes    string `json:"notes"`
	Next     string `json:"next"`
	Director string `json:"director"`
	Until    int64  `json:"until"`
}

func (s *Studio) PromptView() Prompt {
	s.mu.Lock()
	defer s.mu.Unlock()
	var p Prompt
	if a := s.present; a != nil {
		p.Label = a.Slide.Title
		p.Notes = a.Script
		if s.order != nil {
			p.Director = s.order.Director
		}
		return s.withPrivate(p)
	}
	if r := s.order; r != nil {
		p.Director = r.Director
		if r.Index >= 0 && r.Index < len(r.List) {
			q := r.List[r.Index]
			p.Label = q.Label
			p.Notes = q.Notes
			p.Until = r.Until
			if q.Kind == "reveal" && r.Config == int64(s.cfgVersion) && q.Index >= 0 && q.Index < len(s.cfg.Results) {
				b := s.cfg.Results[q.Index]
				if q.Row >= 0 && q.Row < len(b.Rows) {
					p.Notes = b.Name + "\n" + teamText(b, q.Row) + "\n" + p.Notes
				}
			}
		}
		if r.Index+1 < len(r.List) {
			p.Next = r.List[r.Index+1].Label
		}
	}
	return s.withPrivate(p)
}
func teamText(b config.ResultBoard, i int) string {
	parts := []string{}
	for _, col := range b.Columns {
		if v := strings.TrimSpace(b.Rows[i].Values[col.Key]); v != "" {
			parts = append(parts, v)
		}
	}
	return strings.Join(parts, " • ")
}

func isFX(t string) bool { return t == "faculty" || t == "winner" || t == "celebrate" }

var bank = map[string]int{"intro": 24, "outro": 32, "faculty": 8, "suspense": 15, "winner": 5, "celebrate": 12, "break": 60, "credits": 90, "talk": 180, "waiting": 180}

func (s *Studio) runCommand(c Command, now int64) error {
	if c.Target != s.activeProjectID || !c.Confirm {
		return errors.New("پروژه تغییر کرده است")
	}
	if c.Mode == "load" {
		if s.order != nil && c.RunVersion != s.order.Version {
			return errors.New("جدول اجرا تغییر کرده است")
		}
		if c.ConfigVersion != s.cfgVersion {
			return config.ErrVersionConflict
		}
		if len(c.List) == 0 || len(c.List) > 250 {
			return errors.New("جدول اجرا باید ۱ تا ۲۵۰ ردیف داشته باشد")
		}
		bytes := 0
		seen := map[[2]int]bool{}
		for i, q := range c.List {
			bytes += len(q.Label) + len(q.Notes) + len(q.File) + len(q.Effect)
			if bytes > 250000 || len(q.Effect) > 24 || len(q.File) > 80 {
				return errors.New("حجم جدول اجرا بیش از حد است")
			}
			if q.Kind == "reveal" {
				key := [2]int{q.Index, q.Row}
				if seen[key] {
					return errors.New("تیم تکراری در جدول اجرا")
				}
				seen[key] = true
			}
			if q.Kind == "guest" && (q.Index < 0 || q.Index >= len(s.cfg.Guests)) {
				return errors.New("مهمان انتخاب نشده")
			}
			if q.Kind == "music" && q.Track == "" {
				return errors.New("قطعه را انتخاب کنید")
			}
			if strings.TrimSpace(q.Label) == "" || len([]rune(q.Label)) > 100 || len(q.Notes) > 12000 || q.Volume < 0 || q.Volume > 100 || q.Duration < 1 || q.Duration > 7200 || q.In < 0 || q.Out < 0 || q.Out > 7200000 || q.In > 7200000 || q.Out > 0 && q.Out <= q.In || q.Track != "" && bank[q.Track] == 0 || q.Color != "" && !hexColor.MatchString(q.Color) {
				return fmt.Errorf("ردیف %d نیاز به اصلاح دارد", i+1)
			}
			switch q.Kind {
			case "film":
				if !movie.MatchString(q.File) {
					return errors.New("فیلم انتخاب نشده")
				}
			case "reveal", "faculty", "board":
				if q.Index < 0 || q.Index >= len(s.cfg.Results) || q.Kind == "reveal" && (q.Row < 0 || q.Row >= len(s.cfg.Results[q.Index].Rows)) {
					return errors.New("نتیجه پیدا نشد")
				}
				if q.Kind == "board" && q.ResultGroup != "" {
					board := s.cfg.Results[q.Index]
					if err := selectResultGroup(&board, q.ResultGroup); err != nil {
						return err
					}
				}
			case "festival-intro", "festival-break", "festival-outro":
				track := festivalTrack(q.Kind)
				if s.cfg.Brand.BuiltInBrand != "i2p" || bank[track] != q.Duration || (q.Track != "" && q.Track != track) {
					return errors.New("زمان یا صدای تیزر را بررسی کنید")
				}
			case "guest", "host", "camera", "thanks", "stats", "hold", "intro", "music", "finish":
			default:
				return errors.New("نوع آیتم نامعتبر است")
			}
		}
		s.sequence++
		s.order = &RunningOrder{List: c.List, Index: -1, Done: make([]bool, len(c.List)), Version: s.sequence, Config: int64(s.cfgVersion)}
		return nil
	}
	r := s.order
	if r == nil {
		return errors.New("جدول اجرا آماده نیست")
	}
	if c.Mode == "note" {
		if len([]rune(c.ModeText)) > 160 {
			return errors.New("پیام طولانی است")
		}
		s.privatePrompt.Director = ""
		r.Director = c.ModeText
		return nil
	}
	if c.Mode == "hold" {
		r.Auto = false
		return nil
	}
	if c.Mode != "go" || c.RunVersion != r.Version {
		return errors.New("وضعیت اجرا تغییر کرده است")
	}
	if c.Index >= 0 && c.Index < len(r.Done) && r.Done[c.Index] && r.List[c.Index].Kind == "reveal" && c.ModeText != "repeat" {
		return errors.New("این تیم قبلاً اعلام شده است")
	}
	if c.Enabled {
		connected := false
		for peer := range s.subs {
			if peer.role == "overlay" {
				connected = true
				break
			}
		}
		if !connected {
			return errors.New("اجرای خودکار به اتصال خروجی نیاز دارد")
		}
	}
	return s.takeCue(c.Index, now, c.Enabled)
}
func (s *Studio) takeCue(index int, now int64, auto bool) error {
	r := s.order
	if index < 0 || index >= len(r.List) || r.Config != int64(s.cfgVersion) {
		return errors.New("جدول را دوباره بررسی و آماده کنید")
	}
	q := r.List[index]
	color := q.Color
	if color == "" {
		color = "#68d9c8"
	}
	var g Graphic
	var err error
	var board *config.ResultBoard
	if q.Kind == "reveal" || q.Kind == "faculty" || q.Kind == "board" {
		g, err = s.MakeGraphic("results", "", q.Index)
		if err != nil {
			return err
		}
		board = g.Board
		board.Accent = color
		g.Look.AccentColor = color
		g.Style.Hold = 0
		if q.Kind == "board" {
			if err := selectResultGroup(board, q.ResultGroup); err != nil {
				return err
			}
			g.ResultGroup = q.ResultGroup
			for i, c := range r.List {
				if c.Kind == "reveal" && c.Index == q.Index && !r.Done[i] {
					return errors.New("ابتدا همهٔ تیم‌های این بخش را اعلام کنید")
				}
			}
		}
	}
	switch q.Kind {
	case "festival-intro", "festival-break", "festival-outro":
		g = s.festivalGraphic(q.Kind)
	case "host", "guest":
		mode := ""
		if q.Kind == "host" {
			mode = "presenter"
		}
		g, err = s.MakeGraphic("lower", mode, q.Index)
		if err != nil {
			return err
		}
		g.Style.Hold = min(12, q.Duration)
	case "intro":
		g, err = s.MakeGraphic("screen", "", q.Index)
		if err != nil {
			return err
		}
		if g.Mood != "results-teaser" {
			return errors.New("تیزر نتایج در پروژه پیدا نشد")
		}
		if err = s.armScene(g, Command{Seconds: q.Duration, CountdownMode: "duration"}, now); err != nil {
			return err
		}
		g.Clock = true
	case "board":
	case "film":
		g = Graphic{Kind: "screen", Cue: "screen", Full: true, Mood: "film", Theme: "dark", Asset: "/api/films/" + q.File, Heading: q.Label, Size: q.Volume, Style: s.cfg.Styles["screen"], MediaIn: q.In}
	case "faculty", "reveal", "stats", "thanks", "hold":
		g = Graphic{Kind: "screen", Cue: "screen", Full: true, Mood: "pro-" + q.Kind, Theme: "dark", Heading: q.Label, Style: s.cfg.Styles["screen"], Asset: color}
		if q.Kind == "faculty" {
			g.Heading = board.Name
			g.Subtitle = fmt.Sprintf("%d تیم", len(board.Rows))
		}
		if q.Kind == "reveal" {
			row := board.Rows[q.Row]
			g.Category = board.Name
			g.Detail = row.Badge
			parts := []string{}
			for _, col := range board.Columns {
				if col.Key != "rank" && col.Key != "no" && col.Key != "index" {
					if v := strings.TrimSpace(row.Values[col.Key]); v != "" {
						parts = append(parts, v)
					}
				}
			}
			if len(parts) == 0 {
				return errors.New("تیم بدون نام")
			}
			g.Heading = parts[0]
			g.Subtitle = strings.Join(parts[1:], " • ")
		}
		if q.Kind == "stats" {
			total, win, seen := 0, 0, 0
			for _, b := range s.cfg.Results {
				total += len(b.Rows)
				for _, v := range b.Rows {
					if v.Winner {
						win++
					}
				}
			}
			for i, v := range r.List {
				if r.Done[i] && v.Kind == "reveal" {
					seen++
				}
			}
			g.Subtitle = fmt.Sprintf("%d|%d|%d|%d", len(s.cfg.Results), total, win, seen)
		}
	}
	// Keep the live camera feed untouched. Only replace RAYA program layers.
	s.setSchedules(true, now)
	if q.Kind != "music" {
		s.leaveFestival(s.graphics["screen"], now)
		s.present = nil
		s.privatePrompt = Prompt{}
		s.clearCaption()
		clear(s.graphics)
		clear(s.queue)
		s.pendingMessage = nil
		s.messageQueue = nil
		if q.Kind != "intro" {
			s.clock = nil
			s.countSpec = nil
		}
		if g.Kind != "" {
			if g.Full {
				g.Style.Hold = 0
				g.Style.Enter = 600
				g.Style.Exit = 350
				g.Transition = q.Effect
			}
			s.activate(g, now, false)
			if q.Kind == "film" {
				g = s.graphics["screen"]
				g.End = now + int64(q.Duration)*1000
				if q.Out > q.In {
					g.End = now + int64(q.Out-q.In)
				}
				s.graphics["screen"] = g
			}
		}
		if q.LCD && g.Full && q.Kind != "film" && q.Kind != "intro" {
			copy := s.graphics[g.Kind]
			s.lcd = &copy
		} else if q.Kind == "faculty" || q.Kind == "reveal" || q.Kind == "finish" {
			s.lcd = nil
		}
	}
	if q.Kind == "intro" && s.cfg.Brand.BuiltInBrand == "i2p" && q.Track == "intro" {
		s.startResultsMusic(s.graphics["screen"], now, q.Volume)
	} else if festivalTrack(q.Kind) != "" {
		s.music = nil
		s.fx = nil
		if q.Track != "" {
			s.sequence++
			s.music = &Music{ID: s.sequence, Track: q.Track, Volume: q.Volume, Start: now, End: now + int64(q.Duration)*1000, Owner: s.graphics["screen"].ID, Fade: 180}
			if q.Kind == "festival-break" {
				s.music.End = 0
				s.music.Loop = true
			}
		}
	} else if q.Kind == "film" || q.Kind == "finish" {
		s.music = nil
		s.fx = nil
	} else if q.Track != "" {
		s.sequence++
		m := &Music{ID: s.sequence, Track: q.Track, Volume: q.Volume, Start: now, End: now + int64(bank[q.Track])*1000}
		if isFX(q.Track) {
			s.fx = m
		} else {
			s.music = m
		}
	}
	if r.First == 0 {
		r.First = now
	}
	r.Index = index
	r.Start = now
	r.Until = now + int64(q.Duration)*1000
	if q.Kind == "film" {
		r.Until = s.graphics["screen"].End
	}
	r.Done[index] = true
	r.Error = ""
	r.Director = ""
	r.Auto = auto && index+1 < len(r.List) && r.List[index+1].Kind != "reveal" && r.List[index+1].Kind != "board"
	s.sequence++
	r.Version = s.sequence
	return nil
}

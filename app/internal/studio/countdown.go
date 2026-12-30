package studio

import (
	"errors"
	"strings"
	"time"

	"raya/internal/config"
)

func overrideCountdown(base config.CountdownConfig, cmd Command) (config.CountdownConfig, error) {
	if cmd.Seconds < 0 || cmd.Seconds > config.MaxCountdownSeconds {
		return config.CountdownConfig{}, errors.New("مدت شمارش معکوس باید بین ۱ ثانیه و ۳۰ روز باشد.")
	}
	if cmd.CountdownMode != "" && cmd.CountdownMode != "duration" && cmd.CountdownMode != "target" {
		return config.CountdownConfig{}, errors.New("حالت شمارش معکوس معتبر نیست.")
	}
	d := base
	if cmd.CountdownMode != "" {
		d.Mode = cmd.CountdownMode
	} else if cmd.Seconds > 0 && cmd.Target == "" {
		d.Mode = "duration"
	} else if cmd.Target != "" && cmd.Seconds == 0 {
		d.Mode = "target"
	}
	if cmd.Seconds > 0 {
		d.Seconds = cmd.Seconds
	}
	if cmd.Target != "" {
		d.Target = cmd.Target
	}
	if cmd.AutoHide != nil {
		d.AutoHide = *cmd.AutoHide
	}
	if d.Mode == "target" && strings.TrimSpace(d.Target) == "" {
		return config.CountdownConfig{}, errors.New("زمان مقصد را وارد کنید.")
	}
	return d, nil
}

func (s *Studio) startCountdown(cmd Command, now int64) error {
	d, err := overrideCountdown(s.cfg.Countdown, cmd)
	if err != nil {
		return err
	}
	if d.Fullscreen && !cmd.Confirm {
		return errors.New("برای پخش تمام‌صفحه تأیید لازم است.")
	}
	if g, ok := s.graphics["screen"]; ok && (g.End == 0 || g.End > now) && (g.Clock || g.Mood == "soon" || g.Mood == "interval" || g.Mood == "break" || g.Mood == "promo" || g.Mood == "results-teaser") {
		if err := s.armScene(g, cmd, now); err != nil {
			return err
		}
		g.Clock = true
		s.graphics["screen"] = g
		return nil
	}
	if err := s.armClock(d, now); err != nil {
		return err
	}
	// An outgoing scene keeps its last displayed time during the transition.
	if outgoing, ok := s.graphics["screen"]; ok && outgoing.Clock {
		outgoing.Clock = false
		s.graphics["screen"] = outgoing
	}
	style := sceneTiming(s.cfg.Styles["countdown"], d.Look)
	style.Hold = 0
	layoutKey := "countdown"
	if d.Fullscreen {
		layoutKey = "countdownFull"
	}
	look := d.Look.Clone()
	s.activate(Graphic{Kind: "countdown", Style: style, Heading: d.Heading, Subtitle: d.Subtitle,
		Full: d.Fullscreen, Clock: true, Logo: d.Logo, Layout: s.layout(layoutKey),
		Theme: d.Theme, Mood: "countdown", Asset: d.Background, Still: d.Still, Look: &look}, now, false)
	return nil
}

func (s *Studio) setCountdown(cmd Command, now int64) error {
	if g, ok := s.graphics["screen"]; ok && (g.End == 0 || g.End > now) && (g.Clock || g.Mood == "soon" || g.Mood == "interval" || g.Mood == "break" || g.Mood == "promo" || g.Mood == "results-teaser") {
		base := s.cfg.Countdown
		if g.Clock && s.countSpec != nil {
			base = *s.countSpec
		} else if g.ReturnSeconds > 0 {
			base.Mode, base.Seconds = "duration", g.ReturnSeconds
		}
		d, err := overrideCountdown(base, cmd)
		if err != nil {
			return err
		}
		if err := s.armClock(d, now); err != nil {
			return err
		}
		s.retireCountdown(now)
		g.Clock = true
		s.graphics["screen"] = g
		return nil
	}
	if g, ok := s.graphics["countdown"]; ok && g.End == 0 {
		base := s.cfg.Countdown
		if s.countSpec != nil {
			base = *s.countSpec
		}
		d, err := overrideCountdown(base, cmd)
		if err != nil {
			return err
		}
		if err := s.armClock(d, now); err != nil {
			return err
		}
		s.graphics["countdown"] = g
		return nil
	}
	return s.startCountdown(cmd, now)
}

func (s *Studio) countdownAction(cmd Command, now int64) error {
	switch cmd.Mode {
	case "start":
		return s.startCountdown(cmd, now)
	case "set":
		return s.setCountdown(cmd, now)
	}
	if s.clock == nil || s.countSpec == nil {
		return errors.New("شمارش معکوس هنوز شروع نشده است.")
	}
	if !s.hasActiveClock(now) {
		return errors.New("برای نمایش دوباره، شمارش را از نو شروع کنید.")
	}
	switch cmd.Mode {
	case "pause":
		if s.clock.Running {
			s.clock.Remaining = max(0, s.clock.Deadline-now)
			s.clock.Running = false
		}
	case "resume":
		if !s.clock.Running && s.clock.Remaining > 0 {
			if s.countSpec.Mode == "target" {
				return s.armClock(*s.countSpec, now)
			}
			s.clock.Deadline = now + s.clock.Remaining
			s.clock.Running = true
		}
	case "reset":
		remaining := int64(s.countSpec.Seconds) * 1000
		if s.countSpec.Mode == "target" {
			target, err := time.Parse(time.RFC3339, s.countSpec.Target)
			if err != nil {
				return errors.New("زمان مقصد معتبر نیست.")
			}
			remaining = max(0, target.UnixMilli()-now)
		}
		s.clock = &Clock{Remaining: remaining}
	default:
		return errors.New("فرمان شمارش معکوس ناشناخته است.")
	}
	return nil
}

func (s *Studio) armClock(d config.CountdownConfig, now int64) error {
	deadline := now + int64(d.Seconds)*1000
	if d.Mode == "target" {
		target, err := time.Parse(time.RFC3339, d.Target)
		if err != nil {
			return errors.New("زمان مقصد معتبر نیست.")
		}
		deadline = target.UnixMilli()
	}
	if deadline <= now {
		return errors.New("زمان مقصد گذشته است.")
	}
	spec := d
	spec.Look = d.Look.Clone()
	s.clock = &Clock{Deadline: deadline, Running: true}
	s.countSpec = &spec
	return nil
}

func (s *Studio) retireCountdown(now int64) {
	if cd, ok := s.graphics["countdown"]; ok {
		cd.Clock = false
		s.graphics["countdown"] = cd
		s.hide("countdown", now)
	}
}

// armScene binds the shared authoritative clock to a timed full-screen slate.
func (s *Studio) armScene(g Graphic, cmd Command, now int64) error {
	d := s.cfg.Countdown
	if g.ReturnSeconds > 0 {
		d.Mode, d.Seconds = "duration", g.ReturnSeconds
	}
	var err error
	d, err = overrideCountdown(d, cmd)
	if err != nil {
		return err
	}
	if err := s.armClock(d, now); err != nil {
		return err
	}
	s.retireCountdown(now)
	return nil
}

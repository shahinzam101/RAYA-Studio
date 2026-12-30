package studio

import (
	"errors"
	"strings"
	"unicode/utf8"
)

// Caption is transient program state. The epoch prevents a delayed recognition
// result from restoring a caption after the operator clears the output.
type Caption struct {
	Project  string `json:"project"`
	Epoch    uint64 `json:"epoch"`
	Text     string `json:"text"`
	Theme    string `json:"theme"`
	Position string `json:"position"`
	Size     int    `json:"size"`
	Hold     int    `json:"hold"`
	End      int64  `json:"end"`
}

func (s *Studio) clearCaption() {
	s.caption = nil
	s.captionEpoch++
}

func (s *Studio) setCaption(cmd Command, now int64) error {
	if cmd.Caption == nil || cmd.Caption.Project != s.activeProjectID || cmd.Caption.Epoch != s.captionEpoch {
		return errors.New("وضعیت زیرنویس تغییر کرده است")
	}
	if cmd.Mode == "off" {
		s.clearCaption()
		return nil
	}
	c := *cmd.Caption
	c.Text = strings.Join(strings.Fields(c.Text), " ")
	if cmd.Mode != "show" || !cmd.Confirm || c.Text == "" || utf8.RuneCountInString(c.Text) > 140 || c.Size < 36 || c.Size > 66 || c.Hold < 2 || c.Hold > 20 {
		return errors.New("متن یا زمان زیرنویس معتبر نیست")
	}
	switch c.Theme {
	case "night", "gold", "paper", "plain":
	default:
		return errors.New("طرح زیرنویس معتبر نیست")
	}
	switch c.Position {
	case "auto", "top", "bottom":
	default:
		return errors.New("جای زیرنویس معتبر نیست")
	}
	c.End = now + int64(c.Hold)*1000
	s.caption = &c
	return nil
}

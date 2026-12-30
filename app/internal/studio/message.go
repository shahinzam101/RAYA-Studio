package studio

import (
	"errors"

	"raya/internal/config"
)

func isPinnedLogo(g Graphic) bool {
	return g.Kind == "event" || g.Kind == "university"
}

func (s *Studio) messageGraphic(m config.Message) Graphic {
	look := s.cfg.MessageLook
	style := s.cfg.Styles["message"]
	style.Hold = m.Hold
	style.FontSize = look.Font
	if m.Mode == "popup" {
		style.Position = "bottom-left"
	}
	return Graphic{
		Kind: "message", Cue: "message", Heading: m.Text, Message: &m, MessageLook: &look,
		Style: style, Layout: s.layout("message-" + m.Mode),
	}
}

func (s *Studio) playMessage(g Graphic, now int64) bool {
	for _, active := range s.graphics {
		if active.Full {
			return false
		}
	}
	s.activate(g, now, false)
	return true
}

func (s *Studio) messageAction(cmd Command, now int64) error {
	switch cmd.Mode {
	case "take", "queue":
		if cmd.Message == nil || !cmd.Message.Valid() {
			return errors.New("متن یا تنظیمات پیام معتبر نیست.")
		}
		if cmd.Mode == "queue" {
			if len(s.messageQueue) >= 20 {
				return errors.New("صف پیام‌ها پر است.")
			}
			s.messageQueue = append(s.messageQueue, *cmd.Message)
			return nil
		}
		m := *cmd.Message
		s.pendingMessage = nil
		if !s.playMessage(s.messageGraphic(m), now) {
			s.pendingMessage = &m
		}
	case "next":
		if len(s.messageQueue) == 0 {
			return errors.New("صف پیام‌ها خالی است.")
		}
		if s.pendingMessage != nil {
			return errors.New("یک پیام در انتظار آزاد شدن جایگاه است.")
		}
		m := s.messageQueue[0]
		s.messageQueue = s.messageQueue[1:]
		if !s.playMessage(s.messageGraphic(m), now) {
			s.pendingMessage = &m
		}
	case "hide":
		s.pendingMessage = nil
		s.hide("message", now)
	case "clear":
		s.pendingMessage = nil
		s.messageQueue = nil
		s.hide("message", now)
	default:
		return errors.New("فرمان پیام ناشناخته است.")
	}
	return nil
}

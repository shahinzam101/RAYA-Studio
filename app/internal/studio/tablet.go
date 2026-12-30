package studio

import "errors"

// SetPrivatePrompt updates the read-only presenter feed independently of on-air graphics.
// A nil field preserves its previous value. An empty script restores the active cue.
func (s *Studio) SetPrivatePrompt(project string, script, message *string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if project != s.activeProjectID || project == "" {
		return errors.New("پروژه تغییر کرده است. صفحهٔ مجری را دوباره باز کنید.")
	}
	if script != nil {
		s.privatePrompt.Notes = *script
	}
	if message != nil {
		s.privatePrompt.Director = *message
		if s.order != nil {
			s.order.Director = ""
		}
	}
	s.notifyControlOnly()
	return nil
}

// Called under Studio.mu by PromptView.
func (s *Studio) withPrivate(p Prompt) Prompt {
	if s.privatePrompt.Notes != "" {
		p.Notes = s.privatePrompt.Notes
		if p.Label == "" {
			p.Label = "متن مجری"
		}
	}
	if s.privatePrompt.Director != "" {
		p.Director = s.privatePrompt.Director
	}
	return p
}

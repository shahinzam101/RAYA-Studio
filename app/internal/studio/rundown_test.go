package studio

import (
	"fmt"
	"raya/internal/config"
	"sync"
	"testing"
)

func productionStudio(t *testing.T) *Studio {
	t.Helper()
	dir := t.TempDir()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	s, err := NewStudio(ws, "test")
	if err != nil {
		t.Fatal(err)
	}
	return s
}
func schedule(s *Studio, mode string, i int) Command {
	c := Command{Action: "run", Mode: mode, Target: s.activeProjectID, Confirm: true, Index: i, ConfigVersion: s.cfgVersion}
	if s.order != nil {
		c.RunVersion = s.order.Version
	}
	return c
}
func TestRundownGuards(t *testing.T) {
	s := productionStudio(t)
	c := schedule(s, "load", 0)
	c.List = []Cue{{Kind: "camera", Label: "Camera", Duration: 2}, {Kind: "faculty", Index: 0, Label: "College", Duration: 1, Auto: true, LCD: true}, {Kind: "reveal", Label: "Reveal", Duration: 2, LCD: true}, {Kind: "board", Label: "All", Duration: 5}}
	if err := s.Apply(c, 100); err != nil {
		t.Fatal(err)
	}
	go1 := schedule(s, "go", 0)
	go1.Enabled = true
	if s.Apply(go1, 190) == nil {
		t.Fatal("unattended auto")
	}
	s.SubscribeRole(false, "overlay")
	if err := s.Apply(go1, 200); err != nil {
		t.Fatal(err)
	}
	if s.Apply(go1, 201) == nil {
		t.Fatal("stale take")
	}
	if s.Deadline() != 2200 {
		t.Fatal(s.Deadline())
	}
	s.Tick(2200)
	s.Tick(4000)
	if s.order.Index != 1 || s.order.Auto || s.lcd == nil {
		t.Fatal("unexpected reveal")
	}
	if s.Apply(schedule(s, "go", 3), 4010) == nil {
		t.Fatal("unannounced entries")
	}
	if s.Apply(Command{Action: "show", Kind: "results", Index: 0, Confirm: true}, 4015) == nil {
		t.Fatal("unannounced board via shortcut")
	}
	if s.Apply(Command{Action: "ceremony", Mode: "lcd", Index: 0, Confirm: true, Ceremony: &Ceremony{Project: s.activeProjectID, Accent: "#cccccc"}}, 4016) == nil {
		t.Fatal("unannounced board via LCD")
	}
	note := schedule(s, "note", 0)
	note.ModeText = "private"
	if err := s.Apply(note, 4020); err != nil {
		t.Fatal(err)
	}
	if s.PromptView().Director != "private" || s.Snapshot(false, false).Order != nil {
		t.Fatal("privacy")
	}
	if err := s.Apply(schedule(s, "go", 2), 4100); err != nil {
		t.Fatal(err)
	}
	if s.lcd.Board != nil || s.lcd.Mood != "pro-reveal" || s.Apply(schedule(s, "go", 2), 4200) == nil {
		t.Fatal("replay guard")
	}
	if err := s.Apply(schedule(s, "go", 3), 4300); err != nil {
		t.Fatal(err)
	}
	s.Apply(Command{Action: "clear"}, 4400)
	s.Tick(99000)
	if s.order != nil || len(s.graphics) > 0 || s.music != nil || s.lcd != nil {
		t.Fatal("unsafe clear")
	}
}
func TestRapidProgram(t *testing.T) {
	s := productionStudio(t)
	sub := s.SubscribeRole(false, "overlay")
	c := schedule(s, "load", 0)
	c.List = []Cue{{Kind: "camera", Label: "A", Duration: 20}, {Kind: "stats", Label: "B", Duration: 10}}
	if err := s.Apply(c, s.Now()); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	for k := 0; k < 4; k++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < 500; i++ {
				s.Snapshot(i%2 == 0, false)
				s.PromptView()
			}
		}()
	}
	for i := 0; i < 1000; i++ {
		q := schedule(s, "go", i%2)
		q.ID = fmt.Sprintf("switch-%06d", i)
		if a := s.Command(q, s.Now()); !a.OK {
			t.Fatal(a.Error)
		}
	}
	wg.Wait()
	q := schedule(s, "go", 0)
	q.Enabled = true
	s.Apply(q, 100)
	s.Unsubscribe(sub)
	s.Tick(30000)
	if s.order.Auto || s.order.Index != 0 {
		t.Fatal("advanced after losing output")
	}
}

func TestProSound(t *testing.T) {
	s := productionStudio(t)
	opts := &Ceremony{Project: s.activeProjectID, Volume: 32, Loop: true, In: 1000, Out: 4000, Fade: 800}
	c := Command{Action: "ceremony", Mode: "play", Target: "waiting", Confirm: true, Ceremony: opts}
	if err := s.Apply(c, 100); err != nil {
		t.Fatal(err)
	}
	s.Tick(5000)
	if s.music == nil || s.music.End != 0 {
		t.Fatal("lost loop")
	}
	c.Target = "winner"
	if err := s.Apply(c, 5000); err != nil {
		t.Fatal(err)
	}
	if s.music.Track != "waiting" || s.fx == nil || s.fx.Loop {
		t.Fatal("fx collision")
	}
	opts.Out = 6000
	if s.Apply(c, 5010) == nil {
		t.Fatal("invalid out")
	}
	c.Mode = "fade"
	s.Apply(c, 5100)
	s.Tick(5900)
	if s.music != nil || s.fx == nil {
		t.Fatal("fade")
	}
	s.Apply(Command{Action: "clear"}, 6000)
	if s.fx != nil {
		t.Fatal("fx survives clear")
	}
}

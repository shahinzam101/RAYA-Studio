package desktop

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSubtitleDestination(t *testing.T) {
	s := &Service{}
	body := "1\r\n00:00:01,000 --> 00:00:03,000\r\nسلام"
	if _, e := s.WriteSubtitle(body); e == nil {
		t.Fatal("missing selection")
	}
	s.captionDir = t.TempDir()
	a, e := s.WriteSubtitle(body)
	if e != nil {
		t.Fatal(e)
	}
	b, e := s.WriteSubtitle(body)
	if e != nil || a == b {
		t.Fatal(b, e)
	}
	data, e := os.ReadFile(filepath.Join(s.captionDir, a))
	if e != nil || string(data) != body {
		t.Fatal(e)
	}
}

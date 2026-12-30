package desktop

import (
	"os"
	"path/filepath"
	"raya/internal/config"
	"raya/internal/playout"
	"testing"
)

type chosenFile struct {
	RuntimeBridge
	path string
}

func (f chosenFile) OpenFileDialog(string, string, []DialogFilter) (string, error) {
	return f.path, nil
}
func TestNativePlayout(t *testing.T) {
	dir := t.TempDir()
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	s := &Service{workspace: ws, bridge: chosenFile{}}
	if id, err := s.ImportPlayout(false); id != "" || err != nil {
		t.Fatal("cancel")
	}
	p := filepath.Join(dir, "آزمایش.mp4")
	if err = os.WriteFile(p, []byte("0000ftypisom"), 0600); err != nil {
		t.Fatal(err)
	}
	if err = os.Truncate(p, 64<<20); err != nil {
		t.Fatal(err)
	}
	s.bridge = chosenFile{path: p}
	id, err := s.ImportPlayout(false)
	if err != nil || !playout.MediaID.MatchString(id) {
		t.Fatal(id, err)
	}
	info, err := os.Stat(filepath.Join(dir, "films", id))
	if err != nil || info.Size() != 64<<20 {
		t.Fatal("size mismatch")
	}
	if err = os.WriteFile(p, []byte("not a movie!"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = s.ImportPlayout(false); err == nil {
		t.Fatal("invalid header accepted")
	}
}

package desktop

import (
	"errors"
	"os"
	"path/filepath"
	"raya/internal/playout"
)

// ImportPlayout only reads a path chosen by the operator in the native dialog.
func (s *Service) ImportPlayout(audio bool) (string, error) {
	filter := DialogFilter{DisplayName: "Video", Pattern: "*.mp4;*.webm"}
	if audio {
		filter = DialogFilter{DisplayName: "Music", Pattern: "*.mp3;*.wav;*.m4a;*.ogg"}
	}
	file, err := s.PickFile(filter.DisplayName, "", []DialogFilter{filter})
	if err != nil || file == "" {
		return "", err
	}
	f, err := os.Open(file)
	if err != nil {
		return "", err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || info.Size() > 2<<30 {
		return "", errors.New("فایل معتبر تا ۲ گیگابایت انتخاب کنید")
	}
	return playout.Import(s.workspace.Dir(), filepath.Base(file), f)
}

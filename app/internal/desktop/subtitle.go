package desktop

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// The renderer can only request a fresh .srt inside a user-picked directory.
func (s *Service) ChooseSubtitleFolder() (string, error) {
	dir, err := s.PickFolder("پوشهٔ ذخیرهٔ زیرنویس", "")
	if err != nil || dir == "" {
		return "", err
	}
	s.mu.Lock()
	s.captionDir = dir
	s.mu.Unlock()
	return dir, nil
}

func (s *Service) WriteSubtitle(body string) (string, error) {
	s.mu.Lock()
	dir := s.captionDir
	s.mu.Unlock()
	if dir == "" || len(body) > 32<<20 || !strings.Contains(body, " --> ") {
		return "", errors.New("invalid subtitle or folder")
	}
	file, err := os.CreateTemp(dir, "RAYA-"+time.Now().Format("20060102-150405")+"-*.srt")
	if err != nil {
		return "", err
	}
	_, err = file.WriteString(body)
	if closeErr := file.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		os.Remove(file.Name())
		return "", err
	}
	return filepath.Base(file.Name()), nil
}

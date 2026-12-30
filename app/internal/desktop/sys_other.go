//go:build !windows

package desktop

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func getWebView2Version() string {
	return ""
}

func driveLetterMounted(_ string) bool {
	return true
}

func checkDriveHealth(label, targetPath string) DriveHealth {
	clean := filepath.Clean(targetPath)
	dh := DriveHealth{
		Label:  label,
		Path:   clean,
		Volume: filepath.VolumeName(clean),
	}
	info, err := os.Stat(clean)
	if err != nil {
		if os.IsNotExist(err) {
			dh.Status = "offline"
		} else {
			dh.Status = "error"
		}
		dh.Error = err.Error()
		return dh
	}
	if !info.IsDir() {
		dh.Status = "error"
		dh.Error = "path is not a directory"
		return dh
	}
	dh.Status = "ok"
	return dh
}

func revealInExplorer(targetPath string) error {
	clean := filepath.Clean(targetPath)
	if _, err := os.Stat(clean); err != nil {
		return err
	}
	dir := clean
	if info, err := os.Stat(clean); err == nil && !info.IsDir() {
		dir = filepath.Dir(clean)
	}
	return openFolder(dir)
}

func openFolder(dirPath string) error {
	clean := filepath.Clean(dirPath)
	if _, err := os.Stat(clean); err != nil {
		return err
	}
	var cmd *exec.Cmd
	if runtime.GOOS == "darwin" {
		cmd = exec.Command("open", clean)
	} else if runtime.GOOS == "linux" {
		cmd = exec.Command("xdg-open", clean)
	} else {
		return errors.New("unsupported platform")
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}

func clampWindowBounds(b WindowBounds) WindowBounds {
	if b.Width < 480 {
		b.Width = 1440
	}
	if b.Height < 640 {
		b.Height = 900
	}
	return b
}

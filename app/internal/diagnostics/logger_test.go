package diagnostics

import (
	"encoding/json"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLoggerRotationRedactionAndRing(t *testing.T) {
	dir := t.TempDir()
	logger, err := New(Options{
		Dir:          dir,
		MaxFileBytes: 420,
		MaxBackups:   3,
		RingCapacity: 5,
		MinLevel:     slog.LevelDebug,
	})
	if err != nil {
		t.Fatalf("New logger failed: %v", err)
	}
	defer logger.Close()

	for i := 0; i < 12; i++ {
		logger.Info("desktop", "test.event", strings.Repeat("x", 90), map[string]any{
			"seq":      i,
			"token":    "super-secret-token",
			"password": "hunter2",
			"nested": map[string]any{
				"api_key": "abc-123",
				"safe":    "ok",
			},
		})
	}

	recent := logger.Recent(10)
	if len(recent) != 5 {
		t.Fatalf("expected ring capacity 5, got %d", len(recent))
	}
	if recent[4].Fields["token"] != "[REDACTED]" || recent[4].Fields["password"] != "[REDACTED]" {
		t.Fatalf("secret redaction failed: %+v", recent[4].Fields)
	}
	nested, ok := recent[4].Fields["nested"].(map[string]any)
	if !ok || nested["api_key"] != "[REDACTED]" || nested["safe"] != "ok" {
		t.Fatalf("nested redaction failed: %+v", recent[4].Fields)
	}

	files := logger.LogFiles()
	if len(files) < 2 || len(files) > 4 {
		t.Fatalf("expected rotation between 2 and 4 files (primary + max 3 backups), got %d: %v", len(files), files)
	}

	// Verify primary file contains valid JSONL lines.
	raw, err := os.ReadFile(filepath.Join(dir, DefaultLogFileName))
	if err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	if len(lines) == 0 {
		t.Fatal("primary log file empty")
	}
	var parsed Entry
	if err := json.Unmarshal([]byte(lines[0]), &parsed); err != nil {
		t.Fatalf("invalid JSONL record: %v (%q)", err, lines[0])
	}

	// Verify slog adapter forwards records cleanly.
	sl := slog.New(logger.SlogHandler("http"))
	sl.Warn("request slow", "event", "http.slow", "authorization", "Bearer xyz", "ms", 120)
	last := logger.Recent(1)[0]
	if last.Component != "http" || last.Event != "http.slow" || last.Fields["authorization"] != "[REDACTED]" {
		t.Fatalf("slog handler mismatch: %+v", last)
	}

	stats := logger.RuntimeStats()
	if stats.PID <= 0 || stats.Goroutines <= 0 || stats.GoVersion == "" {
		t.Fatalf("unexpected runtime stats: %+v", stats)
	}
}

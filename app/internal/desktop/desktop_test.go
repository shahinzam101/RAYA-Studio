package desktop

import (
	"bytes"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"raya/internal/config"
	"raya/internal/diagnostics"
	"raya/internal/integrations"
)

func TestPortableMigrationAndMediaLinks(t *testing.T) {
	base := t.TempDir()
	portableDir := filepath.Join(base, "portable", "data")
	appDataDir := filepath.Join(base, "appdata", "RAYA Studio")

	ws, _, err := config.OpenWorkspace(portableDir)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, _, err := ws.CreateProject("Portable Project", "test", "blank-studio"); err != nil {
		t.Fatal(err)
	}

	// Copy non-destructively to simulated AppData directory.
	mig, err := CopyPortableToAppData(portableDir, appDataDir)
	if err != nil {
		t.Fatalf("CopyPortableToAppData failed: %v", err)
	}
	if mig.Action != "copied" || mig.FilesCopied < 2 || !mig.RestartReq {
		t.Fatalf("unexpected migration result: %+v", mig)
	}
	// Source portable directory must remain completely intact.
	if _, err := os.Stat(filepath.Join(portableDir, "studio.json")); err != nil {
		t.Fatalf("portable source data missing after migration: %v", err)
	}
	if _, err := os.Stat(filepath.Join(appDataDir, "studio.json")); err != nil {
		t.Fatalf("migrated studio.json missing in target: %v", err)
	}
	if _, err := os.Stat(filepath.Join(appDataDir, MigrationMarkerFile)); err != nil {
		t.Fatalf("migration marker missing: %v", err)
	}

	// Test ImportPaths: small PNG copied into pool, MP4 linked in place without duplication.
	extDir := filepath.Join(base, "external-media")
	if err := os.MkdirAll(extDir, 0700); err != nil {
		t.Fatal(err)
	}
	var pngBuf bytes.Buffer
	_ = png.Encode(&pngBuf, image.NewNRGBA(image.Rect(0, 0, 4, 4)))
	pngPath := filepath.Join(extDir, "small.png")
	if err := os.WriteFile(pngPath, pngBuf.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	videoPath := filepath.Join(extDir, "big-clip.mp4")
	if err := os.WriteFile(videoPath, bytes.Repeat([]byte("V"), 2048), 0600); err != nil {
		t.Fatal(err)
	}
	bundlePath := filepath.Join(extDir, "show.zip")
	if err := os.WriteFile(bundlePath, []byte("PK\x03\x04"), 0600); err != nil {
		t.Fatal(err)
	}

	logger, _ := diagnostics.New(diagnostics.Options{RingCapacity: 50})
	storage := StorageStatus{
		Mode:          "custom",
		ActiveDataDir: appDataDir,
		AppDataDir:    appDataDir,
		PortableDir:   portableDir,
		LogsDir:       filepath.Join(base, "logs"),
	}
	links := OpenMediaLinksStore(appDataDir)
	wsApp, _, err := config.OpenWorkspace(appDataDir)
	if err != nil {
		t.Fatal(err)
	}
	svc := NewService(Config{
		AppInfo:      AppInfo{Name: "RAYA Studio", Version: "0.3.0"},
		Storage:      storage,
		Workspace:    wsApp,
		MediaLinks:   links,
		Logger:       logger,
		Integrations: integrations.NewDefaultRegistry(),
		ValidateMedia: func(ext string, data []byte) bool {
			return ext == ".png" && len(data) > 8
		},
	})

	imp, err := svc.ImportPaths([]string{pngPath, videoPath, bundlePath}, true)
	if err != nil {
		t.Fatalf("ImportPaths failed: %v", err)
	}
	if len(imp.ImportedAssets) != 1 || len(imp.LinkedMedia) != 1 || len(imp.ProjectBundles) != 1 {
		t.Fatalf("unexpected import breakdown: %+v", imp)
	}
	linkID := imp.LinkedMedia[0].ID
	resolved, mime, ok := svc.ResolveLinkedMediaPath(linkID)
	if !ok || resolved != videoPath || mime != "video/mp4" {
		t.Fatalf("ResolveLinkedMediaPath mismatch: ok=%v path=%q mime=%q", ok, resolved, mime)
	}

	// Simulate external file disappearing (disconnected drive/missing file) -> graceful offline status.
	_ = os.Remove(videoPath)
	refs, err := svc.ListMediaRefs()
	if err != nil || len(refs) != 1 || refs[0].Available {
		t.Fatalf("expected missing linked file flagged unavailable: err=%v refs=%+v", err, refs)
	}
	if _, _, ok := svc.ResolveLinkedMediaPath(linkID); ok {
		t.Fatal("missing linked file should not resolve for serving")
	}

	// OpenExternalURL must reject non-http(s) schemes.
	if err := svc.OpenExternalURL("file:///C:/Windows/win.ini"); err == nil {
		t.Fatal("expected file:// scheme rejection")
	}
	if err := svc.OpenExternalURL("javascript:alert(1)"); err == nil {
		t.Fatal("expected javascript: scheme rejection")
	}

	// Diagnostics bundle and ZIP export work cleanly.
	zipPath := filepath.Join(base, "diag.zip")
	exported, err := svc.ExportDiagnosticsZIP(zipPath)
	if err != nil || exported != zipPath {
		t.Fatalf("ExportDiagnosticsZIP failed: err=%v path=%q", err, exported)
	}
	if info, err := os.Stat(zipPath); err != nil || info.Size() == 0 {
		t.Fatalf("exported diagnostics zip invalid: err=%v", err)
	}

	// Unmounted drive letter check must return offline cleanly without hanging.
	dh := checkDriveHealth("media-root", `Z:\RAYA-NonExistent-Mount-Check`)
	if dh.Status != "offline" && dh.Status != "error" {
		t.Fatalf("expected offline/error for unmounted drive, got %+v", dh)
	}

	// Verify explicit -data-dir sets custom mode cleanly.
	customStatus := ResolveStorage(base, filepath.Join(base, "explicit"), false, true)
	if customStatus.Mode != "custom" || customStatus.MigrationRequired {
		t.Fatalf("unexpected custom storage status: %+v", customStatus)
	}
	if !strings.HasSuffix(customStatus.ActiveDataDir, "explicit") {
		t.Fatalf("unexpected ActiveDataDir: %s", customStatus.ActiveDataDir)
	}
	// Verify default integrations truthfully report unavailable.
	ints := svc.ListIntegrations()
	if len(ints) < 6 {
		t.Fatalf("expected >=6 integration descriptors, got %d", len(ints))
	}
	for _, it := range ints {
		if it.State != integrations.StateUnavailable || it.Enabled {
			t.Fatalf("expected honest unavailable integration, got %+v", it)
		}
	}

	// Verify native ExportProjectToFile & ImportProjectFromPath round-trip.
	exportZip := filepath.Join(base, "exported-show.zip")
	activeID, _, _ := wsApp.IndexSnapshot()
	if outPath, err := svc.ExportProjectToFile(activeID, "zip", exportZip); err != nil || outPath != exportZip {
		t.Fatalf("ExportProjectToFile failed: err=%v out=%q", err, outPath)
	}
	impProj, err := svc.ImportProjectFromPath(exportZip)
	if err != nil || impProj.Project.ID == "" {
		t.Fatalf("ImportProjectFromPath failed: err=%v res=%+v", err, impProj)
	}
}

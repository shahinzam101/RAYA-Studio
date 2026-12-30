package desktop

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"raya/internal/config"
	"raya/internal/diagnostics"
	"raya/internal/integrations"
)

// Service exposes typed desktop bindings to Wails (window.go.desktop.Service.*).
type Service struct {
	captionDir    string
	mu            sync.Mutex
	appInfo       AppInfo
	storage       StorageStatus
	prefsPath     string
	prefs         Preferences
	workspace     *config.Workspace
	mediaLinks    *MediaLinksStore
	logger        *diagnostics.Logger
	integrations  *integrations.Registry
	hooks         StudioHooks
	validateMedia func(ext string, data []byte) bool
	bridge        RuntimeBridge
}

// Config configures a desktop Service instance.
type Config struct {
	AppInfo       AppInfo
	Storage       StorageStatus
	Workspace     *config.Workspace
	MediaLinks    *MediaLinksStore
	Logger        *diagnostics.Logger
	Integrations  *integrations.Registry
	Hooks         StudioHooks
	ValidateMedia func(ext string, data []byte) bool
	Bridge        RuntimeBridge
}

// NewService constructs a Service ready to bind into Wails or call from HTTP routes.
func NewService(cfg Config) *Service {
	prefsPath := PrefsPath(cfg.Storage)
	prefs := LoadPreferences(prefsPath)
	cfg.Storage.DefaultProjectRoot = prefs.DefaultProjectRoot
	cfg.Storage.MediaRoots = slices.Clone(prefs.MediaRoots)
	if cfg.AppInfo.WebView2Ver == "" {
		cfg.AppInfo.WebView2Ver = getWebView2Version()
	}
	if cfg.AppInfo.PID == 0 {
		cfg.AppInfo.PID = os.Getpid()
	}
	if cfg.AppInfo.GoVersion == "" {
		cfg.AppInfo.GoVersion = runtime.Version()
	}
	if cfg.AppInfo.OS == "" {
		cfg.AppInfo.OS = runtime.GOOS
	}
	if cfg.AppInfo.Arch == "" {
		cfg.AppInfo.Arch = runtime.GOARCH
	}
	return &Service{
		appInfo:       cfg.AppInfo,
		storage:       cfg.Storage,
		prefsPath:     prefsPath,
		prefs:         prefs,
		workspace:     cfg.Workspace,
		mediaLinks:    cfg.MediaLinks,
		logger:        cfg.Logger,
		integrations:  cfg.Integrations,
		hooks:         cfg.Hooks,
		validateMedia: cfg.ValidateMedia,
		bridge:        cfg.Bridge,
	}
}

// SetBridge installs the Wails runtime bridge once the desktop window starts.
func (s *Service) SetBridge(bridge RuntimeBridge) {
	s.mu.Lock()
	s.bridge = bridge
	s.mu.Unlock()
}

// MediaLinks returns the backing path-linked media store.
func (s *Service) MediaLinks() *MediaLinksStore {
	return s.mediaLinks
}

func (s *Service) getBridge() RuntimeBridge {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.bridge
}

func (s *Service) GetAppInfo() AppInfo {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.appInfo
}

func (s *Service) GetPreferences() (Preferences, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cp := s.prefs
	cp.MediaRoots = slices.Clone(s.prefs.MediaRoots)
	return cp, nil
}

func (s *Service) SavePreferences(p Preferences) (Preferences, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	saved, err := SavePreferences(s.prefsPath, p)
	if err != nil {
		return Preferences{}, err
	}
	s.prefs = saved
	s.storage.DefaultProjectRoot = saved.DefaultProjectRoot
	s.storage.MediaRoots = slices.Clone(saved.MediaRoots)
	s.logger.Info("desktop", "prefs.saved", "Saved desktop preferences", map[string]any{
		"theme":  saved.Theme,
		"locale": saved.Locale,
	})
	cp := saved
	cp.MediaRoots = slices.Clone(saved.MediaRoots)
	return cp, nil
}

func (s *Service) GetWindowBounds() WindowBounds {
	s.mu.Lock()
	defer s.mu.Unlock()
	return clampWindowBounds(s.prefs.Window)
}

func (s *Service) SaveWindowBounds(b WindowBounds) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if b.Width < 480 {
		b.Width = 480
	}
	if b.Height < 640 {
		b.Height = 640
	}
	b.Valid = true
	s.prefs.Window = b
	_, err := SavePreferences(s.prefsPath, s.prefs)
	return err
}

func (s *Service) GetStorageStatus() StorageStatus {
	s.mu.Lock()
	defer s.mu.Unlock()
	cp := s.storage
	cp.MediaRoots = slices.Clone(s.prefs.MediaRoots)
	cp.DefaultProjectRoot = s.prefs.DefaultProjectRoot
	if s.prefs.DismissedMigration {
		cp.MigrationRequired = false
	}
	return cp
}

func (s *Service) MigratePortableData(mode string) (MigrationResult, error) {
	s.mu.Lock()
	status := s.storage
	prefs := s.prefs
	prefsPath := s.prefsPath
	s.mu.Unlock()

	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "copy":
		res, err := CopyPortableToAppData(status.PortableDir, status.AppDataDir)
		if err != nil {
			s.logger.Error("storage", "migration.failed", "Portable-to-AppData copy failed", map[string]any{
				"source": status.PortableDir,
				"target": status.AppDataDir,
				"error":  err.Error(),
			})
			return MigrationResult{}, err
		}
		s.mu.Lock()
		s.storage.MigratedFrom = res.SourceDir
		s.storage.MigrationRequired = false
		s.mu.Unlock()
		s.logger.Info("storage", "migration.copied", "Copied portable data into AppData", map[string]any{
			"files": res.FilesCopied,
			"bytes": res.BytesCopied,
		})
		return res, nil

	case "keep-portable":
		prefs.DismissedMigration = true
		if saved, err := SavePreferences(prefsPath, prefs); err == nil {
			s.mu.Lock()
			s.prefs = saved
			s.storage.MigrationRequired = false
			s.mu.Unlock()
		}
		return MigrationResult{
			Action:    "kept-portable",
			SourceDir: status.PortableDir,
			TargetDir: status.PortableDir,
		}, nil

	case "use-appdata":
		prefs.DismissedMigration = true
		if saved, err := SavePreferences(prefsPath, prefs); err == nil {
			s.mu.Lock()
			s.prefs = saved
			s.storage.MigrationRequired = false
			s.mu.Unlock()
		}
		return MigrationResult{
			Action:     "using-appdata",
			TargetDir:  status.AppDataDir,
			RestartReq: status.Mode != "appdata",
		}, nil

	default:
		return MigrationResult{}, errors.New("invalid migration mode; expected copy, keep-portable, or use-appdata")
	}
}

func (s *Service) SetProjectRoot(dir string) (StorageStatus, error) {
	trimmed := strings.TrimSpace(dir)
	if trimmed != "" {
		if !filepath.IsAbs(trimmed) {
			return StorageStatus{}, errors.New("project root must be an absolute path")
		}
		clean := filepath.Clean(trimmed)
		if info, err := os.Stat(clean); err != nil {
			return StorageStatus{}, fmt.Errorf("project root unavailable: %w", err)
		} else if !info.IsDir() {
			return StorageStatus{}, errors.New("project root must be a directory")
		}
		trimmed = clean
	}
	s.mu.Lock()
	next := s.prefs
	next.DefaultProjectRoot = trimmed
	saved, err := SavePreferences(s.prefsPath, next)
	if err != nil {
		s.mu.Unlock()
		return StorageStatus{}, err
	}
	s.prefs = saved
	s.storage.DefaultProjectRoot = saved.DefaultProjectRoot
	s.mu.Unlock()
	return s.GetStorageStatus(), nil
}

func (s *Service) AddMediaRoot(dir string) (Preferences, error) {
	trimmed := strings.TrimSpace(dir)
	if trimmed == "" || !filepath.IsAbs(trimmed) {
		return Preferences{}, errors.New("media root must be an absolute path")
	}
	clean := filepath.Clean(trimmed)
	info, err := os.Stat(clean)
	if err != nil {
		return Preferences{}, fmt.Errorf("media root unavailable: %w", err)
	}
	if !info.IsDir() {
		return Preferences{}, errors.New("media root must be a directory")
	}
	s.mu.Lock()
	next := s.prefs
	next.MediaRoots = append(slices.Clone(s.prefs.MediaRoots), clean)
	s.mu.Unlock()
	return s.SavePreferences(next)
}

func (s *Service) RemoveMediaRoot(dir string) (Preferences, error) {
	clean := strings.ToLower(filepath.Clean(strings.TrimSpace(dir)))
	s.mu.Lock()
	next := s.prefs
	filtered := make([]string, 0, len(s.prefs.MediaRoots))
	for _, item := range s.prefs.MediaRoots {
		if strings.ToLower(filepath.Clean(item)) != clean {
			filtered = append(filtered, item)
		}
	}
	next.MediaRoots = filtered
	s.mu.Unlock()
	return s.SavePreferences(next)
}

func (s *Service) PickFile(title, defaultDir string, filters []DialogFilter) (string, error) {
	b := s.getBridge()
	if b == nil {
		return "", errors.New("native dialogs unavailable in headless mode")
	}
	return b.OpenFileDialog(title, defaultDir, filters)
}

func (s *Service) PickFiles(title, defaultDir string, filters []DialogFilter) ([]string, error) {
	b := s.getBridge()
	if b == nil {
		return nil, errors.New("native dialogs unavailable in headless mode")
	}
	return b.OpenMultipleFilesDialog(title, defaultDir, filters)
}

func (s *Service) PickFolder(title, defaultDir string) (string, error) {
	b := s.getBridge()
	if b == nil {
		return "", errors.New("native dialogs unavailable in headless mode")
	}
	return b.OpenDirectoryDialog(title, defaultDir)
}

func (s *Service) PickSaveFile(title, defaultDir, defaultName string, filters []DialogFilter) (string, error) {
	b := s.getBridge()
	if b == nil {
		return "", errors.New("native dialogs unavailable in headless mode")
	}
	return b.SaveFileDialog(title, defaultDir, defaultName, filters)
}

// ImportPaths handles drag-drop or native-dialog file batches without duplicating large media.
// Small supported image/font files (<= 10 MiB) are optionally ingested into data/assets/.
// Larger files and audio/video files are linked in place in media-links.json.
func (s *Service) ImportPaths(paths []string, copySmallAssets bool) (ImportResult, error) {
	res := ImportResult{
		ImportedAssets: []MediaRef{},
		LinkedMedia:    []MediaRef{},
		ProjectBundles: []string{},
		Skipped:        []string{},
		Errors:         []string{},
	}
	for _, raw := range paths {
		clean := strings.TrimSpace(raw)
		if clean == "" {
			continue
		}
		abs, err := filepath.Abs(clean)
		if err != nil {
			res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", clean, err))
			continue
		}
		info, err := os.Stat(abs)
		if err != nil {
			res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", abs, err))
			continue
		}
		if info.IsDir() {
			res.Skipped = append(res.Skipped, abs)
			continue
		}
		ext := strings.ToLower(filepath.Ext(abs))
		if ext == ".json" || ext == ".zip" || ext == ".rayaproj" {
			res.ProjectBundles = append(res.ProjectBundles, abs)
			continue
		}

		canonicalExt := ext
		if canonicalExt == ".jpeg" {
			canonicalExt = ".jpg"
		}
		mime, isManagedKind := allowedManagedAssetExts[ext]
		if copySmallAssets && isManagedKind && info.Size() <= SmallAssetLimitBytes && s.workspace != nil {
			data, rerr := os.ReadFile(abs)
			if rerr != nil {
				res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", filepath.Base(abs), rerr))
				continue
			}
			if s.validateMedia != nil && !s.validateMedia(canonicalExt, data) {
				res.Errors = append(res.Errors, fmt.Sprintf("%s: invalid media content", filepath.Base(abs)))
				continue
			}
			savedName, serr := s.workspace.SaveAsset(canonicalExt, data)
			if serr != nil {
				res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", filepath.Base(abs), serr))
				continue
			}
			res.ImportedAssets = append(res.ImportedAssets, MediaRef{
				ID:         savedName,
				Mode:       "managed",
				AssetName:  savedName,
				SourcePath: abs,
				FileName:   filepath.Base(abs),
				Ext:        canonicalExt,
				Mime:       mime,
				SizeBytes:  info.Size(),
				ModTime:    info.ModTime().UTC().Format(time.RFC3339),
				URL:        "/media/" + savedName,
				Available:  true,
				AddedAt:    time.Now().UTC().Format(time.RFC3339),
			})
			continue
		}

		ref, lerr := s.mediaLinks.AddPath(abs)
		if lerr != nil {
			res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", filepath.Base(abs), lerr))
			continue
		}
		res.LinkedMedia = append(res.LinkedMedia, ref)
	}
	s.logger.Info("desktop", "media.import", "Processed path import batch", map[string]any{
		"managed": len(res.ImportedAssets),
		"linked":  len(res.LinkedMedia),
		"bundles": len(res.ProjectBundles),
		"errors":  len(res.Errors),
	})
	return res, nil
}

func (s *Service) ListMediaRefs() ([]MediaRef, error) {
	return s.mediaLinks.List(), nil
}

func (s *Service) RemoveMediaRef(id string) error {
	return s.mediaLinks.Remove(id)
}

func (s *Service) RevealInExplorer(targetPath string) error {
	return revealInExplorer(targetPath)
}

func (s *Service) GetDriveHealth() ([]DriveHealth, error) {
	status := s.GetStorageStatus()
	out := make([]DriveHealth, 0, 3+len(status.MediaRoots))
	out = append(out, checkDriveHealth("appdata", status.AppDataDir))
	if !strings.EqualFold(filepath.Clean(status.ActiveDataDir), filepath.Clean(status.AppDataDir)) {
		out = append(out, checkDriveHealth("data", status.ActiveDataDir))
	}
	if status.DefaultProjectRoot != "" {
		out = append(out, checkDriveHealth("project-root", status.DefaultProjectRoot))
	}
	for _, root := range status.MediaRoots {
		out = append(out, checkDriveHealth("media-root", root))
	}
	return out, nil
}

func (s *Service) GetDiagnostics(limit int) (DiagnosticsBundle, error) {
	if limit <= 0 || limit > diagnostics.DefaultRingCapacity {
		limit = 200
	}
	drives, _ := s.GetDriveHealth()
	overlays := 0
	if s.hooks.OverlayCount != nil {
		overlays = s.hooks.OverlayCount()
	}
	return DiagnosticsBundle{
		App:      s.GetAppInfo(),
		Runtime:  s.logger.RuntimeStats(),
		Storage:  s.GetStorageStatus(),
		Drives:   drives,
		Overlays: overlays,
		Logs:     s.logger.Recent(limit),
	}, nil
}

func (s *Service) ExportDiagnosticsZIP(targetPath string) (string, error) {
	dest := strings.TrimSpace(targetPath)
	if dest == "" {
		stamp := time.Now().Format("20060102-150405")
		picked, err := s.PickSaveFile("Export Diagnostics", "", fmt.Sprintf("raya-diagnostics-%s.zip", stamp), []DialogFilter{
			{DisplayName: "ZIP Archive (*.zip)", Pattern: "*.zip"},
		})
		if err != nil {
			return "", err
		}
		if picked == "" {
			return "", nil
		}
		dest = picked
	}
	if !filepath.IsAbs(dest) {
		return "", errors.New("diagnostics export path must be absolute")
	}
	bundle, err := s.GetDiagnostics(diagnostics.DefaultRingCapacity)
	if err != nil {
		return "", err
	}
	payload, err := json.MarshalIndent(bundle, "", "  ")
	if err != nil {
		return "", err
	}

	if err := os.MkdirAll(filepath.Dir(dest), 0700); err != nil {
		return "", err
	}
	f, err := os.Create(dest)
	if err != nil {
		return "", err
	}
	zw := zip.NewWriter(f)
	w, err := zw.Create("diagnostics.json")
	if err != nil {
		_ = zw.Close()
		_ = f.Close()
		return "", err
	}
	if _, err := w.Write(payload); err != nil {
		_ = zw.Close()
		_ = f.Close()
		return "", err
	}
	for _, logFile := range s.logger.LogFiles() {
		raw, rerr := os.ReadFile(logFile)
		if rerr != nil {
			continue
		}
		lw, lerr := zw.Create("logs/" + filepath.Base(logFile))
		if lerr != nil {
			continue
		}
		_, _ = lw.Write(raw)
	}
	if err := zw.Close(); err != nil {
		_ = f.Close()
		return "", err
	}
	if err := f.Close(); err != nil {
		return "", err
	}
	return dest, nil
}

func (s *Service) OpenLogsFolder() error {
	dir := s.logger.Dir()
	if dir == "" {
		dir = s.GetStorageStatus().LogsDir
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	return openFolder(dir)
}

func (s *Service) CopyText(text string) error {
	if len(text) > 1<<20 {
		return errors.New("clipboard text exceeds 1 MiB limit")
	}
	b := s.getBridge()
	if b == nil {
		return errors.New("clipboard unavailable in headless mode")
	}
	return b.ClipboardSetText(text)
}

func (s *Service) OpenExternalURL(rawURL string) error {
	trimmed := strings.TrimSpace(rawURL)
	if !config.HTTPURL(trimmed) {
		return errors.New("only http and https URLs are allowed")
	}
	b := s.getBridge()
	if b == nil {
		return errors.New("browser launcher unavailable in headless mode")
	}
	return b.BrowserOpenURL(trimmed)
}

func (s *Service) ListIntegrations() []integrations.Status {
	if s.hooks.Integrations != nil {
		return s.hooks.Integrations()
	}
	if s.integrations != nil {
		return s.integrations.List()
	}
	return []integrations.Status{}
}

func (s *Service) WindowMinimize() {
	if b := s.getBridge(); b != nil {
		b.WindowMinimize()
	}
}

func (s *Service) WindowToggleMaximize() {
	if b := s.getBridge(); b != nil {
		b.WindowToggleMaximize()
	}
}

func (s *Service) WindowIsMaximized() bool {
	if b := s.getBridge(); b != nil {
		return b.WindowIsMaximized()
	}
	return false
}

func (s *Service) WindowClose() {
	if b := s.getBridge(); b != nil {
		b.WindowClose()
	}
}

func (s *Service) SetWindowTitle(title string) {
	if b := s.getBridge(); b != nil {
		b.WindowSetTitle(strings.TrimSpace(title))
	}
}

func (s *Service) RequestQuit(force bool) error {
	b := s.getBridge()
	if b == nil {
		return errors.New("window quit unavailable in headless mode")
	}
	if !force && s.hooks.HasLiveOutput != nil && s.hooks.HasLiveOutput() {
		b.EmitEvent("desktop:confirm-quit", map[string]any{"live": true})
		return nil
	}
	b.Quit()
	return nil
}

// ResolveLinkedMediaPath looks up a registered external media ID for safe HTTP serving.
func (s *Service) ResolveLinkedMediaPath(id string) (path string, mime string, ok bool) {
	ref, found := s.mediaLinks.Get(id)
	if !found || !ref.Available || ref.SourcePath == "" {
		return "", "", false
	}
	return ref.SourcePath, ref.Mime, true
}

// ListAllAssets merges managed data/assets/ items and registered linked media items for GET /api/assets.
func (s *Service) ListAllAssets() ([]AssetInfo, error) {
	out := []AssetInfo{}
	if s.workspace != nil {
		managed, err := s.workspace.ListAssets()
		if err != nil {
			return nil, err
		}
		for _, a := range managed {
			out = append(out, AssetInfo{
				ID:           a.Name,
				Name:         a.Name,
				Mode:         "managed",
				URL:          "/media/" + a.Name,
				Ext:          a.Ext,
				Mime:         mimeForExt(a.Ext),
				SizeBytes:    a.SizeBytes,
				ModTime:      a.ModTime,
				Available:    true,
				ReferencedBy: config.NonNilSlice(a.ReferencedBy),
			})
		}
	}
	for _, ref := range s.mediaLinks.List() {
		out = append(out, AssetInfo{
			ID:           ref.ID,
			Name:         ref.FileName,
			Mode:         "linked",
			URL:          ref.URL,
			Ext:          ref.Ext,
			Mime:         ref.Mime,
			SizeBytes:    ref.SizeBytes,
			ModTime:      ref.ModTime,
			SourcePath:   ref.SourcePath,
			Available:    ref.Available,
			ReferencedBy: []string{},
		})
	}
	return out, nil
}

// ExportProjectToFile saves a project as .json or .zip using the native Windows Save dialog when targetPath is empty.
func (s *Service) ExportProjectToFile(id, format, targetPath string) (string, error) {
	if s.workspace == nil {
		return "", errors.New("workspace unavailable")
	}
	fmtLow := strings.ToLower(strings.TrimSpace(format))
	if fmtLow != "zip" {
		fmtLow = "json"
	}
	var (
		data []byte
		meta config.ProjectMeta
		err  error
	)
	if fmtLow == "zip" {
		data, meta, err = s.workspace.ExportProjectZIP(id)
	} else {
		data, meta, err = s.workspace.ExportProjectJSON(id)
	}
	if err != nil {
		return "", err
	}

	dest := strings.TrimSpace(targetPath)
	if dest == "" {
		ext := fmtLow
		defName := fmt.Sprintf("raya-project-%s.%s", meta.ID, ext)
		filter := DialogFilter{DisplayName: "JSON Project (*.json)", Pattern: "*.json"}
		if fmtLow == "zip" {
			filter = DialogFilter{DisplayName: "RAYA Archive (*.zip;*.rayaproj)", Pattern: "*.zip;*.rayaproj"}
		}
		picked, derr := s.PickSaveFile("Export Project", "", defName, []DialogFilter{filter})
		if derr != nil {
			return "", derr
		}
		if picked == "" {
			return "", nil
		}
		dest = picked
	}
	if !filepath.IsAbs(dest) {
		return "", errors.New("export path must be absolute")
	}
	if err := config.AtomicFile(dest, data); err != nil {
		return "", err
	}
	s.logger.Info("desktop", "project.exported", "Exported project bundle to file", map[string]any{
		"projectId": id,
		"format":    fmtLow,
		"path":      dest,
	})
	return dest, nil
}

// ImportProjectFromPath reads a local .json, .zip, or .rayaproj file and imports it safely.
func (s *Service) ImportProjectFromPath(filePath string) (ProjectBundleResult, error) {
	if s.workspace == nil {
		return ProjectBundleResult{}, errors.New("workspace unavailable")
	}
	abs, err := filepath.Abs(strings.TrimSpace(filePath))
	if err != nil || abs == "" {
		return ProjectBundleResult{}, errors.New("invalid project file path")
	}
	info, err := os.Stat(abs)
	if err != nil {
		return ProjectBundleResult{}, err
	}
	if info.IsDir() {
		return ProjectBundleResult{}, errors.New("expected a project file, got directory")
	}
	if info.Size() > config.MaxZipBytes {
		return ProjectBundleResult{}, errors.New("project bundle exceeds size limit")
	}
	body, err := os.ReadFile(abs)
	if err != nil {
		return ProjectBundleResult{}, err
	}
	ext := strings.ToLower(filepath.Ext(abs))
	baseName := strings.TrimSuffix(filepath.Base(abs), filepath.Ext(abs))
	isZip := ext == ".zip" || ext == ".rayaproj" || bytes.HasPrefix(body, []byte("PK\x03\x04"))

	var (
		meta config.ProjectMeta
		cfg  config.Config
		ver  uint64
	)
	if isZip {
		meta, cfg, ver, err = s.workspace.ImportProjectZIP(baseName, body, s.validateMedia)
	} else {
		meta, cfg, ver, err = s.workspace.ImportProjectJSON(baseName, body)
	}
	if err != nil {
		return ProjectBundleResult{}, err
	}
	if s.hooks.OnWorkspaceChanged != nil {
		s.hooks.OnWorkspaceChanged()
	}
	s.logger.Info("desktop", "project.imported", "Imported project bundle from path", map[string]any{
		"projectId": meta.ID,
		"name":      meta.Name,
		"zip":       isZip,
	})
	return ProjectBundleResult{Project: meta, Config: cfg, ConfigVersion: ver}, nil
}

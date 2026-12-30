package desktop

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"raya/internal/config"
)

const (
	AppFolderName        = "RAYA Studio"
	PortableFlagFile     = "portable.flag"
	PrefsFileName        = "prefs.json"
	MediaLinksFileName   = "media-links.json"
	MigrationMarkerFile  = ".migrated-from.json"
	SmallAssetLimitBytes = config.MaxAssetBytes // 10 MiB
)

var allowedManagedAssetExts = map[string]string{
	".png":   "image/png",
	".jpg":   "image/jpeg",
	".jpeg":  "image/jpeg",
	".webp":  "image/webp",
	".svg":   "image/svg+xml",
	".woff2": "font/woff2",
	".ttf":   "font/ttf",
	".otf":   "font/otf",
}

var knownMediaExts = map[string]string{
	".png":   "image/png",
	".jpg":   "image/jpeg",
	".jpeg":  "image/jpeg",
	".webp":  "image/webp",
	".svg":   "image/svg+xml",
	".gif":   "image/gif",
	".woff2": "font/woff2",
	".ttf":   "font/ttf",
	".otf":   "font/otf",
	".mp4":   "video/mp4",
	".mov":   "video/quicktime",
	".mkv":   "video/x-matroska",
	".webm":  "video/webm",
	".wav":   "audio/wav",
	".mp3":   "audio/mpeg",
	".flac":  "audio/flac",
	".ogg":   "audio/ogg",
	".m4a":   "audio/mp4",
}

// DefaultAppDataDir returns %APPDATA%\RAYA Studio on Windows (or OS config dir elsewhere).
func DefaultAppDataDir() string {
	base, err := os.UserConfigDir()
	if err != nil || base == "" {
		return filepath.Join(".", "data")
	}
	return filepath.Join(base, AppFolderName)
}

// DefaultLogsDir returns %LOCALAPPDATA%\RAYA Studio\logs on Windows (or OS cache dir elsewhere).
func DefaultLogsDir() string {
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		return filepath.Join(local, AppFolderName, "logs")
	}
	if cache, err := os.UserCacheDir(); err == nil && cache != "" {
		return filepath.Join(cache, AppFolderName, "logs")
	}
	return filepath.Join(DefaultAppDataDir(), "logs")
}

// DefaultWebView2DataDir returns %LOCALAPPDATA%\RAYA Studio\webview2 on Windows.
func DefaultWebView2DataDir() string {
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		return filepath.Join(local, AppFolderName, "webview2")
	}
	if cache, err := os.UserCacheDir(); err == nil && cache != "" {
		return filepath.Join(cache, AppFolderName, "webview2")
	}
	return filepath.Join(DefaultAppDataDir(), "webview2")
}

func fileExists(p string) bool {
	info, err := os.Stat(p)
	return err == nil && !info.IsDir()
}

func hasStudioData(dir string) (exists bool, hasV1Only bool) {
	hasV2 := fileExists(filepath.Join(dir, "studio.json"))
	hasV1 := fileExists(filepath.Join(dir, "config.json")) || fileExists(filepath.Join(dir, "config.backup.json"))
	return hasV2 || hasV1, !hasV2 && hasV1
}

type migrationMarker struct {
	SourceDir  string `json:"sourceDir"`
	MigratedAt string `json:"migratedAt"`
	Files      int    `json:"files"`
	Bytes      int64  `json:"bytes"`
}

func readMigrationMarker(appDataDir string) string {
	raw, err := os.ReadFile(filepath.Join(appDataDir, MigrationMarkerFile))
	if err != nil {
		return ""
	}
	var m migrationMarker
	if json.Unmarshal(raw, &m) != nil {
		return ""
	}
	return m.SourceDir
}

// ResolveStorage determines active data & log directories without mutating existing portable data.
// Precedence:
// 1. Explicit -data-dir -> "custom"
// 2. Explicit -portable or portable.flag next to exe -> "portable"
// 3. Existing AppData studio.json/config.json -> "appdata" (still reports PortableDetected if ./data/ exists)
// 4. Empty AppData + existing ./data/ -> seamlessly runs on ./data/ with MigrationRequired=true
// 5. Fresh install -> "appdata"
func ResolveStorage(exeDir, flagDataDir string, flagPortable bool, serverOnly bool) StorageStatus {
	appDataDir := DefaultAppDataDir()
	portableDir := filepath.Join(exeDir, "data")
	portableExists, portableV1 := hasStudioData(portableDir)
	appExists, _ := hasStudioData(appDataDir)
	migratedFrom := readMigrationMarker(appDataDir)

	status := StorageStatus{
		AppDataDir:       appDataDir,
		PortableDir:      portableDir,
		PortableDetected: portableExists,
		PortableHasV1:    portableV1,
		MigratedFrom:     migratedFrom,
		MediaRoots:       []string{},
	}

	if strings.TrimSpace(flagDataDir) != "" {
		abs, err := filepath.Abs(flagDataDir)
		if err != nil {
			abs = flagDataDir
		}
		status.Mode = "custom"
		status.ActiveDataDir = abs
		status.LogsDir = filepath.Join(abs, "logs")
		return status
	}

	portableFlag := fileExists(filepath.Join(exeDir, PortableFlagFile))
	if flagPortable || portableFlag {
		status.Mode = "portable"
		status.ActiveDataDir = portableDir
		status.LogsDir = filepath.Join(exeDir, "logs")
		return status
	}

	// Non-desktop server-only fallback preserves portable ./data/ seamlessly when AppData is empty.
	if appExists {
		status.Mode = "appdata"
		status.ActiveDataDir = appDataDir
		status.LogsDir = DefaultLogsDir()
		return status
	}

	if portableExists {
		status.Mode = "portable"
		status.ActiveDataDir = portableDir
		if serverOnly {
			status.LogsDir = filepath.Join(exeDir, "logs")
		} else {
			status.LogsDir = DefaultLogsDir()
		}
		status.MigrationRequired = true
		return status
	}

	status.Mode = "appdata"
	status.ActiveDataDir = appDataDir
	status.LogsDir = DefaultLogsDir()
	return status
}

// CopyPortableToAppData non-destructively copies portable data into targetDir with SHA-256 verification.
// It never removes or alters sourceDir.
func CopyPortableToAppData(sourceDir, targetDir string) (MigrationResult, error) {
	if sourceDir == "" || targetDir == "" {
		return MigrationResult{}, errors.New("source and target directories are required")
	}
	absSrc, _ := filepath.Abs(sourceDir)
	absDst, _ := filepath.Abs(targetDir)
	if strings.EqualFold(absSrc, absDst) {
		return MigrationResult{
			Action:    "skipped",
			SourceDir: absSrc,
			TargetDir: absDst,
		}, nil
	}
	exists, _ := hasStudioData(absSrc)
	if !exists {
		return MigrationResult{}, fmt.Errorf("no portable RAYA data found in %s", absSrc)
	}
	if err := os.MkdirAll(absDst, 0700); err != nil {
		return MigrationResult{}, err
	}

	var filesCopied int
	var bytesCopied int64

	copyFile := func(src, dst string) error {
		in, err := os.Open(src)
		if err != nil {
			return err
		}
		defer in.Close()

		srcHash := sha256.New()
		data, err := io.ReadAll(io.TeeReader(in, srcHash))
		if err != nil {
			return err
		}
		want := srcHash.Sum(nil)

		if err := config.AtomicFile(dst, data); err != nil {
			return err
		}
		gotBytes, err := os.ReadFile(dst)
		if err != nil {
			return err
		}
		got := sha256.Sum256(gotBytes)
		if !slices.Equal(want, got[:]) {
			return fmt.Errorf("sha256 mismatch after copying %s", filepath.Base(src))
		}
		filesCopied++
		bytesCopied += int64(len(data))
		return nil
	}

	topFiles := []string{
		"studio.json",
		"studio.backup.json",
		"config.json",
		"config.backup.json",
		"config.v1-backup.json",
		MediaLinksFileName,
		PrefsFileName,
	}
	for _, name := range topFiles {
		src := filepath.Join(absSrc, name)
		if fileExists(src) {
			if err := copyFile(src, filepath.Join(absDst, name)); err != nil {
				return MigrationResult{}, err
			}
		}
	}

	for _, sub := range []string{"projects", "assets"} {
		subSrc := filepath.Join(absSrc, sub)
		if info, err := os.Stat(subSrc); err != nil || !info.IsDir() {
			continue
		}
		err := filepath.WalkDir(subSrc, func(p string, d os.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			rel, err := filepath.Rel(subSrc, p)
			if err != nil {
				return err
			}
			dst := filepath.Join(absDst, sub, rel)
			if d.IsDir() {
				return os.MkdirAll(dst, 0700)
			}
			return copyFile(p, dst)
		})
		if err != nil {
			return MigrationResult{}, err
		}
	}

	marker, _ := json.MarshalIndent(migrationMarker{
		SourceDir:  absSrc,
		MigratedAt: time.Now().UTC().Format(time.RFC3339),
		Files:      filesCopied,
		Bytes:      bytesCopied,
	}, "", "  ")
	_ = config.AtomicFile(filepath.Join(absDst, MigrationMarkerFile), marker)

	return MigrationResult{
		Action:      "copied",
		SourceDir:   absSrc,
		TargetDir:   absDst,
		FilesCopied: filesCopied,
		BytesCopied: bytesCopied,
		RestartReq:  true,
	}, nil
}

// PrefsPath returns where prefs.json lives for the active storage status.
func PrefsPath(status StorageStatus) string {
	if status.Mode == "appdata" {
		return filepath.Join(status.AppDataDir, PrefsFileName)
	}
	return filepath.Join(status.ActiveDataDir, PrefsFileName)
}

// LoadPreferences reads operator desktop preferences, falling back to safe defaults.
func LoadPreferences(path string) Preferences {
	prefs := DefaultPreferences()
	raw, err := os.ReadFile(path)
	if err != nil {
		return prefs
	}
	if err := json.Unmarshal(raw, &prefs); err != nil {
		return DefaultPreferences()
	}
	return normalizePreferences(prefs)
}

func normalizePreferences(p Preferences) Preferences {
	if !slices.Contains([]string{"system", "light", "dark"}, p.Theme) {
		p.Theme = "system"
	}
	if !slices.Contains([]string{"fa", "en"}, p.Locale) {
		p.Locale = "fa"
	}
	if !slices.Contains([]string{"draft-only", "background-projects"}, p.AutoSaveMode) {
		p.AutoSaveMode = "draft-only"
	}
	if p.MediaRoots == nil {
		p.MediaRoots = []string{}
	}
	cleaned := make([]string, 0, len(p.MediaRoots))
	seen := make(map[string]struct{}, len(p.MediaRoots))
	for _, root := range p.MediaRoots {
		trimmed := strings.TrimSpace(root)
		if trimmed == "" || !filepath.IsAbs(trimmed) {
			continue
		}
		c := filepath.Clean(trimmed)
		key := strings.ToLower(c)
		if _, dup := seen[key]; !dup {
			seen[key] = struct{}{}
			cleaned = append(cleaned, c)
		}
	}
	p.MediaRoots = cleaned
	if root := strings.TrimSpace(p.DefaultProjectRoot); root != "" && filepath.IsAbs(root) {
		p.DefaultProjectRoot = filepath.Clean(root)
	} else if root != "" {
		p.DefaultProjectRoot = ""
	}
	p.Window = clampWindowBounds(p.Window)
	return p
}

// SavePreferences writes preferences atomically.
func SavePreferences(path string, p Preferences) (Preferences, error) {
	p = normalizePreferences(p)
	data, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return p, err
	}
	if err := config.AtomicFile(path, data); err != nil {
		return p, err
	}
	return p, nil
}

// MediaLinksStore manages path-based references to external media files without copying bytes.
type MediaLinksStore struct {
	mu    sync.RWMutex
	path  string
	items []MediaRef
}

type mediaLinksFile struct {
	Version int        `json:"version"`
	Items   []MediaRef `json:"items"`
}

// OpenMediaLinksStore loads or initializes media-links.json inside dataDir.
func OpenMediaLinksStore(dataDir string) *MediaLinksStore {
	s := &MediaLinksStore{
		path:  filepath.Join(dataDir, MediaLinksFileName),
		items: []MediaRef{},
	}
	if raw, err := os.ReadFile(s.path); err == nil {
		var f mediaLinksFile
		if json.Unmarshal(raw, &f) == nil && f.Items != nil {
			s.items = f.Items
		}
	}
	return s
}

func (s *MediaLinksStore) saveLocked() error {
	payload, err := json.MarshalIndent(mediaLinksFile{
		Version: 1,
		Items:   s.items,
	}, "", "  ")
	if err != nil {
		return err
	}
	return config.AtomicFile(s.path, payload)
}

func linkIDForPath(absPath string) string {
	sum := sha256.Sum256([]byte(strings.ToLower(filepath.Clean(absPath))))
	return hex.EncodeToString(sum[:12])
}

func mimeForExt(ext string) string {
	if m, ok := knownMediaExts[ext]; ok {
		return m
	}
	return "application/octet-stream"
}

func refreshRefAvailability(ref MediaRef) MediaRef {
	if ref.Mode != "linked" || ref.SourcePath == "" {
		return ref
	}
	vol := filepath.VolumeName(ref.SourcePath)
	ref.DriveRoot = vol
	if len(vol) == 2 && vol[1] == ':' {
		ref.DriveRoot = vol + `\`
	}
	if !driveLetterMounted(vol) {
		ref.Available = false
		return ref
	}
	info, err := os.Stat(ref.SourcePath)
	if err != nil || info.IsDir() {
		ref.Available = false
		return ref
	}
	ref.Available = true
	ref.SizeBytes = info.Size()
	ref.ModTime = info.ModTime().UTC().Format(time.RFC3339)
	return ref
}

// List returns all registered external media references with live availability status.
func (s *MediaLinksStore) List() []MediaRef {
	if s == nil {
		return []MediaRef{}
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]MediaRef, len(s.items))
	for i, item := range s.items {
		out[i] = refreshRefAvailability(item)
	}
	return out
}

// Get returns a single registered linked media entry by ID.
func (s *MediaLinksStore) Get(id string) (MediaRef, bool) {
	if s == nil || id == "" {
		return MediaRef{}, false
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, item := range s.items {
		if item.ID == id {
			return refreshRefAvailability(item), true
		}
	}
	return MediaRef{}, false
}

// AddPath registers a file by absolute path without duplicating its bytes.
func (s *MediaLinksStore) AddPath(sourcePath string) (MediaRef, error) {
	abs, err := filepath.Abs(sourcePath)
	if err != nil {
		return MediaRef{}, err
	}
	abs = filepath.Clean(abs)
	info, err := os.Stat(abs)
	if err != nil {
		return MediaRef{}, err
	}
	if info.IsDir() {
		return MediaRef{}, errors.New("cannot link a directory as a media file")
	}
	ext := strings.ToLower(filepath.Ext(abs))
	if ext == ".jpeg" {
		ext = ".jpg"
	}
	id := linkIDForPath(abs)
	vol := filepath.VolumeName(abs)
	driveRoot := vol
	if len(vol) == 2 && vol[1] == ':' {
		driveRoot = vol + `\`
	}
	ref := MediaRef{
		ID:         id,
		Mode:       "linked",
		SourcePath: abs,
		FileName:   filepath.Base(abs),
		Ext:        ext,
		Mime:       mimeForExt(ext),
		SizeBytes:  info.Size(),
		ModTime:    info.ModTime().UTC().Format(time.RFC3339),
		DriveRoot:  driveRoot,
		URL:        "/media-link/" + id,
		Available:  true,
		AddedAt:    time.Now().UTC().Format(time.RFC3339),
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	updated := false
	for i := range s.items {
		if s.items[i].ID == id {
			ref.AddedAt = s.items[i].AddedAt
			s.items[i] = ref
			updated = true
			break
		}
	}
	if !updated {
		s.items = append(s.items, ref)
	}
	if err := s.saveLocked(); err != nil {
		return MediaRef{}, err
	}
	return ref, nil
}

// Remove unregisters a linked media reference without deleting the user's file on disk.
func (s *MediaLinksStore) Remove(id string) error {
	if s == nil {
		return errors.New("media link store unavailable")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	idx := slices.IndexFunc(s.items, func(r MediaRef) bool { return r.ID == id })
	if idx < 0 {
		return errors.New("linked media item not found")
	}
	s.items = append(s.items[:idx], s.items[idx+1:]...)
	return s.saveLocked()
}

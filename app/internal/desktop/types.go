package desktop

import (
	"raya/internal/config"
	"raya/internal/diagnostics"
	"raya/internal/integrations"
)

// AppInfo summarizes runtime identity, mode, ports, and storage locations.
type AppInfo struct {
	Name        string `json:"name"`
	Version     string `json:"version"`
	BuildDate   string `json:"buildDate"`
	GoVersion   string `json:"goVersion"`
	OS          string `json:"os"`
	Arch        string `json:"arch"`
	Mode        string `json:"mode"`        // "desktop"|"headless"|"server-only"
	StorageMode string `json:"storageMode"` // "appdata"|"portable"|"custom"
	ServerURL   string `json:"serverUrl"`   // e.g. "http://127.0.0.1:18765"
	WSURL       string `json:"wsUrl"`       // e.g. "ws://127.0.0.1:18765/ws"
	DataDir     string `json:"dataDir"`
	LogsDir     string `json:"logsDir"`
	ExeDir      string `json:"exeDir"`
	WebView2Ver string `json:"webview2Version"`
	PID         int    `json:"pid"`
}

// WindowBounds stores the persisted desktop window geometry.
type WindowBounds struct {
	X         int  `json:"x"`
	Y         int  `json:"y"`
	Width     int  `json:"width"`
	Height    int  `json:"height"`
	Maximized bool `json:"maximized"`
	Valid     bool `json:"valid"`
}

// Preferences stores operator-local desktop preferences outside project configs.
type Preferences struct {
	Theme              string       `json:"theme"`        // "system"|"light"|"dark"
	Locale             string       `json:"locale"`       // "fa"|"en"
	ReducedMotion      bool         `json:"reducedMotion"`
	SidebarCollapsed   bool         `json:"sidebarCollapsed"`
	AutoSaveMode       string       `json:"autoSaveMode"` // "draft-only"|"background-projects"
	DefaultProjectRoot string       `json:"defaultProjectRoot"`
	MediaRoots         []string     `json:"mediaRoots"`
	DismissedMigration bool         `json:"dismissedMigration"`
	Window             WindowBounds `json:"window"`
}

// DefaultPreferences returns safe defaults for a fresh RAYA Studio desktop profile.
func DefaultPreferences() Preferences {
	return Preferences{
		Theme:        "system",
		Locale:       "fa",
		AutoSaveMode: "draft-only",
		MediaRoots:   []string{},
		Window: WindowBounds{
			Width:  1440,
			Height: 900,
		},
	}
}

// DialogFilter configures native OS open/save file dialog filters.
type DialogFilter struct {
	DisplayName string `json:"displayName"`
	Pattern     string `json:"pattern"` // e.g. "*.png;*.jpg;*.webp"
}

// MediaRef represents either a managed content-addressed asset or a path-linked external file.
type MediaRef struct {
	ID         string `json:"id"`
	Mode       string `json:"mode"` // "linked"|"managed"
	AssetName  string `json:"assetName,omitempty"`
	SourcePath string `json:"sourcePath,omitempty"`
	FileName   string `json:"fileName"`
	Ext        string `json:"ext"`
	Mime       string `json:"mime"`
	SizeBytes  int64  `json:"sizeBytes"`
	ModTime    string `json:"modTime,omitempty"`
	DriveRoot  string `json:"driveRoot,omitempty"`
	URL        string `json:"url"` // "/media/<name>" or "/media-link/<id>"
	Available  bool   `json:"available"`
	AddedAt    string `json:"addedAt"`
}

// ImportResult reports outcomes of a path-based drag-drop or dialog import batch.
type ImportResult struct {
	ImportedAssets []MediaRef `json:"importedAssets"`
	LinkedMedia    []MediaRef `json:"linkedMedia"`
	ProjectBundles []string   `json:"projectBundles"`
	Skipped        []string   `json:"skipped"`
	Errors         []string   `json:"errors"`
}

// DriveHealth describes mount status and free space for a storage or media root.
type DriveHealth struct {
	Label      string `json:"label"`  // "appdata"|"data"|"project-root"|"media-root"
	Path       string `json:"path"`
	Volume     string `json:"volume"` // e.g. "C:\\"
	Status     string `json:"status"` // "ok"|"low-space"|"offline"|"read-only"|"error"
	FreeBytes  uint64 `json:"freeBytes"`
	TotalBytes uint64 `json:"totalBytes"`
	Error      string `json:"error,omitempty"`
}

// StorageStatus summarizes active data storage mode and portable migration status.
type StorageStatus struct {
	Mode               string   `json:"mode"` // "appdata"|"portable"|"custom"
	ActiveDataDir      string   `json:"activeDataDir"`
	AppDataDir         string   `json:"appDataDir"`
	PortableDir        string   `json:"portableDir"`
	LogsDir            string   `json:"logsDir"`
	PortableDetected   bool     `json:"portableDetected"`
	PortableHasV1      bool     `json:"portableHasV1"`
	MigrationRequired  bool     `json:"migrationRequired"`
	MigratedFrom       string   `json:"migratedFrom,omitempty"`
	DefaultProjectRoot string   `json:"defaultProjectRoot,omitempty"`
	MediaRoots         []string `json:"mediaRoots"`
}

// MigrationResult summarizes a portable-to-AppData migration decision or copy.
type MigrationResult struct {
	Action      string `json:"action"` // "copied"|"kept-portable"|"using-appdata"|"skipped"
	SourceDir   string `json:"sourceDir,omitempty"`
	TargetDir   string `json:"targetDir"`
	FilesCopied int    `json:"filesCopied"`
	BytesCopied int64  `json:"bytesCopied"`
	RestartReq  bool   `json:"restartRequired"`
}

// DiagnosticsBundle aggregates runtime health, storage, drives, and recent logs.
type DiagnosticsBundle struct {
	App      AppInfo             `json:"app"`
	Runtime  diagnostics.Stats   `json:"runtime"`
	Storage  StorageStatus       `json:"storage"`
	Drives   []DriveHealth       `json:"drives"`
	Overlays int                 `json:"overlays"`
	Logs     []diagnostics.Entry `json:"logs"`
}

// AssetInfo describes a managed file in data/assets/ or a linked media file for HTTP listing.
type AssetInfo struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Mode         string   `json:"mode"` // "managed"|"linked"
	URL          string   `json:"url"`
	Ext          string   `json:"ext"`
	Mime         string   `json:"mime"`
	SizeBytes    int64    `json:"sizeBytes"`
	ModTime      string   `json:"modTime,omitempty"`
	SourcePath   string   `json:"sourcePath,omitempty"`
	Available    bool     `json:"available"`
	ReferencedBy []string `json:"referencedBy"`
}

// RuntimeBridge decouples internal/desktop from Wails runtime so headless tests work cleanly.
type RuntimeBridge interface {
	OpenFileDialog(title, defaultDir string, filters []DialogFilter) (string, error)
	OpenMultipleFilesDialog(title, defaultDir string, filters []DialogFilter) ([]string, error)
	OpenDirectoryDialog(title, defaultDir string) (string, error)
	SaveFileDialog(title, defaultDir, defaultName string, filters []DialogFilter) (string, error)
	ClipboardSetText(text string) error
	BrowserOpenURL(url string) error
	WindowMinimize()
	WindowToggleMaximize()
	WindowIsMaximized() bool
	WindowClose()
	WindowGetPosition() (int, int)
	WindowGetSize() (int, int)
	WindowSetTitle(title string)
	EmitEvent(name string, payload any)
	Quit()
}

// ProjectBundleResult mirrors /api/projects/import payload for native path imports.
type ProjectBundleResult struct {
	Project       config.ProjectMeta `json:"project"`
	Config        config.Config      `json:"config"`
	ConfigVersion uint64             `json:"configVersion"`
}

// StudioHooks provides read-only live telemetry and quit-guard callbacks from the studio core.
type StudioHooks struct {
	OverlayCount       func() int
	HasLiveOutput      func() bool
	Integrations       func() []integrations.Status
	OnWorkspaceChanged func()
}

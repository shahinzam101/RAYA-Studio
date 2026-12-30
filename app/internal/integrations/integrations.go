package integrations

import (
	"context"
	"net/http"
	"sync"
	"time"
)

// State describes the real runtime availability of an extension point.
type State string

const (
	StateUnavailable  State = "unavailable"
	StateDisconnected State = "disconnected"
	StateConnecting   State = "connecting"
	StateConnected    State = "connected"
	StateError        State = "error"
)

// Status is a safe, UI-facing descriptor for an integration.
type Status struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Kind         string   `json:"kind"` // "obs"|"rundown"|"teleprompter"|"remote"|"displays"|"module"
	State        State    `json:"state"`
	Enabled      bool     `json:"enabled"`
	Detail       string   `json:"detail,omitempty"`
	Capabilities []string `json:"capabilities,omitempty"`
	LastError    string   `json:"lastError,omitempty"`
	UpdatedAt    string   `json:"updatedAt,omitempty"`
}

// Integration is the base lifecycle contract shared by optional adapters.
type Integration interface {
	ID() string
	Name() string
	Kind() string
	Status() Status
	Start(ctx context.Context) error
	Stop(ctx context.Context) error
}

// OBSSceneInfo represents a scene exposed by OBS WebSocket v5.
type OBSSceneInfo struct {
	Name  string `json:"name"`
	Index int    `json:"index"`
}

// OBSStreamStatus represents OBS output state.
type OBSStreamStatus struct {
	Streaming bool `json:"streaming"`
	Recording bool `json:"recording"`
	Paused    bool `json:"paused"`
}

// OBSAdapter defines the future OBS WebSocket v5 integration contract.
type OBSAdapter interface {
	Integration
	Connect(ctx context.Context, addr, password string) error
	Disconnect() error
	GetScenes(ctx context.Context) ([]OBSSceneInfo, error)
	SwitchScene(ctx context.Context, name string) error
	SetSourceVisibility(ctx context.Context, scene, source string, visible bool) error
	GetStreamRecordStatus(ctx context.Context) (OBSStreamStatus, error)
	EnsureOverlaySource(ctx context.Context, scene, sourceName, overlayURL string, width, height int) error
}

// RundownItem represents a single show-flow cue entry.
type RundownItem struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Notes    string `json:"notes,omitempty"`
	Duration int    `json:"durationSec,omitempty"`
	CueKind  string `json:"cueKind,omitempty"`
	CueRef   string `json:"cueRef,omitempty"`
}

// RundownAdapter defines the future rundown/show-caller contract.
type RundownAdapter interface {
	Integration
	ListItems(ctx context.Context) ([]RundownItem, error)
	GetActiveItem(ctx context.Context) (*RundownItem, error)
	CueNext(ctx context.Context) (*RundownItem, error)
	JumpTo(ctx context.Context, id string) (*RundownItem, error)
	SyncFromExternal(ctx context.Context, source string) error
}

// TeleprompterState tracks scrolling and typography on a prompter output.
type TeleprompterState struct {
	Running   bool    `json:"running"`
	Speed     float64 `json:"speed"`
	FontScale float64 `json:"fontScale"`
	Progress  float64 `json:"progress"`
	Mirrored  bool    `json:"mirrored"`
}

// TeleprompterAdapter defines the future teleprompter sync contract.
type TeleprompterAdapter interface {
	Integration
	PushScript(ctx context.Context, id, text string) error
	SetScrollState(ctx context.Context, running bool, speed float64) error
	SetFontScale(ctx context.Context, scale float64) error
	State(ctx context.Context) (TeleprompterState, error)
}

// RemoteClient represents a paired companion remote controller.
type RemoteClient struct {
	ID         string `json:"id"`
	Label      string `json:"label"`
	RemoteAddr string `json:"remoteAddr"`
	PairedAt   string `json:"pairedAt"`
}

// RemoteControlAdapter defines the future LAN companion remote contract.
type RemoteControlAdapter interface {
	Integration
	StartLANBridge(ctx context.Context, listenAddr string) error
	StopLANBridge() error
	GeneratePairingCode(ctx context.Context) (string, time.Time, error)
	ConnectedClients() []RemoteClient
	RevokeClient(id string) error
}

// DisplayInfo describes a connected physical monitor.
type DisplayInfo struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	X       int     `json:"x"`
	Y       int     `json:"y"`
	Width   int     `json:"width"`
	Height  int     `json:"height"`
	Scale   float64 `json:"scale"`
	Primary bool    `json:"primary"`
}

// MonitorWindow describes an auxiliary confidence/output window.
type MonitorWindow struct {
	ID        string `json:"id"`
	DisplayID string `json:"displayId"`
	Role      string `json:"role"` // "confidence"|"program"|"prompter"
	URL       string `json:"url"`
}

// DisplayManager defines multi-monitor confidence/output window management.
type DisplayManager interface {
	Integration
	ListDisplays() ([]DisplayInfo, error)
	OpenMonitorWindow(displayID, role string) (MonitorWindow, error)
	CloseMonitorWindow(id string) error
	ActiveWindows() []MonitorWindow
}

// Event is a lightweight studio notification delivered to modules.
type Event struct {
	Type      string         `json:"type"`
	ProjectID string         `json:"projectId,omitempty"`
	Timestamp string         `json:"timestamp"`
	Data      map[string]any `json:"data,omitempty"`
}

// ModuleManifest describes an optional RAYA Studio extension module.
type ModuleManifest struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Version     string   `json:"version"`
	Description string   `json:"description,omitempty"`
	Author      string   `json:"author,omitempty"`
	Permissions []string `json:"permissions,omitempty"`
}

// ModulePlugin defines the future modular extension contract.
type ModulePlugin interface {
	Integration
	Manifest() ModuleManifest
	RegisterRoutes(mux *http.ServeMux)
	OnStudioEvent(ev Event)
}

// Registry tracks registered integrations and planned extension points honestly.
type Registry struct {
	mu      sync.RWMutex
	items   []Integration
	planned []Status
}

// NewDefaultRegistry returns a registry listing the planned Phase 04+ extension
// points truthfully with State == "unavailable" (zero fake connected toggles).
func NewDefaultRegistry() *Registry {
	now := time.Now().UTC().Format(time.RFC3339)
	return &Registry{
		planned: []Status{
			{
				ID:           "obs-websocket",
				Name:         "OBS WebSocket v5",
				Kind:         "obs",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "OBS recording clock and input color are available in the caption panel. Scene automation is unavailable.",
				Capabilities: []string{"scenes", "source-visibility", "overlay-provisioning"},
				UpdatedAt:    now,
			},
			{
				ID:           "rundown",
				Name:         "Rundown / Show Caller",
				Kind:         "rundown",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "Extension interface ready; use Broadcast Cue Deck meanwhile.",
				Capabilities: []string{"cue-list", "next-cue", "external-sync"},
				UpdatedAt:    now,
			},
			{
				ID:           "teleprompter",
				Name:         "Teleprompter",
				Kind:         "teleprompter",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "Extension interface ready; not bundled in this build.",
				Capabilities: []string{"script-push", "scroll-control", "mirror-output"},
				UpdatedAt:    now,
			},
			{
				ID:           "remote-control",
				Name:         "Companion LAN Remote",
				Kind:         "remote",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "Loopback-only by default (127.0.0.1); LAN pairing planned.",
				Capabilities: []string{"pairing-code", "client-revocation"},
				UpdatedAt:    now,
			},
			{
				ID:           "displays",
				Name:         "External Displays / Confidence Monitors",
				Kind:         "displays",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "Multi-monitor auxiliary window manager planned.",
				Capabilities: []string{"display-enumeration", "confidence-window"},
				UpdatedAt:    now,
			},
			{
				ID:           "modules",
				Name:         "Extension Modules",
				Kind:         "module",
				State:        StateUnavailable,
				Enabled:      false,
				Detail:       "Plugin host interface defined; no third-party modules loaded.",
				Capabilities: []string{"manifest", "routes", "studio-events"},
				UpdatedAt:    now,
			},
		},
	}
}

// Register attaches a concrete integration implementation (replacing any matching planned descriptor).
func (r *Registry) Register(item Integration) {
	if item == nil {
		return
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	id := item.ID()
	for i := range r.items {
		if r.items[i].ID() == id {
			r.items[i] = item
			return
		}
	}
	r.items = append(r.items, item)
	for i := 0; i < len(r.planned); i++ {
		if r.planned[i].ID == id {
			r.planned = append(r.planned[:i], r.planned[i+1:]...)
			break
		}
	}
}

// List returns the honest status of all active and planned integrations.
func (r *Registry) List() []Status {
	if r == nil {
		return []Status{}
	}
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]Status, 0, len(r.items)+len(r.planned))
	for _, item := range r.items {
		out = append(out, item.Status())
	}
	out = append(out, r.planned...)
	return out
}

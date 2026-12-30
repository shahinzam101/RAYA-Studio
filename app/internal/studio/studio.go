package studio

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	"raya/internal/config"
)

var (
	ErrActiveOutputRequiresConfirm = errors.New("خروجی پخش هم‌اکنون فعال است. برای تغییر پروژه، تأیید پاک‌سازی خروجی لازم است.")
)

type Graphic struct {
	ResultGroup   string              `json:"resultGroup,omitempty"`
	Transition    string              `json:"transition,omitempty"`
	MediaIn       int                 `json:"mediaIn,omitempty"`
	Speaker       *Speaker            `json:"speaker,omitempty"`
	FixedPage     int                 `json:"fixedPage,omitempty"`
	Message       *config.Message     `json:"message,omitempty"`
	MessageLook   *config.MessageLook `json:"messageLook,omitempty"`
	Promo         *config.Promo       `json:"promo,omitempty"`
	Board         *config.ResultBoard `json:"board,omitempty"`
	ID            uint64              `json:"id"`
	Kind          string              `json:"kind"`
	Cue           string              `json:"cue,omitempty"`
	Style         config.Style        `json:"style"`
	Start         int64               `json:"start"`
	End           int64               `json:"end"`
	Full          bool                `json:"full"`
	Heading       string              `json:"heading,omitempty"`
	Subtitle      string              `json:"subtitle,omitempty"`
	Detail        string              `json:"detail,omitempty"`
	Category      string              `json:"category,omitempty"`
	Asset         string              `json:"asset,omitempty"`
	Links         []config.Link       `json:"links,omitempty"`
	QR            string              `json:"qr,omitempty"`
	Size          int                 `json:"size,omitempty"`
	Scroll        bool                `json:"scroll,omitempty"`
	Speed         int                 `json:"speed,omitempty"`
	Logo          bool                `json:"logo,omitempty"`
	Clock         bool                `json:"clock,omitempty"`
	Layout        *config.Placement   `json:"layout,omitempty"`
	Theme         string              `json:"theme,omitempty"`
	Mood          string              `json:"mood,omitempty"`
	Variant       string              `json:"variant,omitempty"`
	Still         bool                `json:"still,omitempty"`
	Opacity       float64             `json:"opacity,omitempty"`
	Look          *config.SceneLook   `json:"look,omitempty"`
	ReturnSeconds int                 `json:"returnSeconds,omitempty"`
}

func (g Graphic) Clone() Graphic {
	cp := g
	if g.Message != nil {
		m := *g.Message
		cp.Message = &m
	}
	if g.MessageLook != nil {
		l := *g.MessageLook
		cp.MessageLook = &l
	}
	cp.Promo = g.Promo.Clone()
	if g.Board != nil {
		b := g.Board.Clone()
		cp.Board = &b
	}
	cp.Links = slices.Clone(g.Links)
	cp.Layout = g.Layout.Clone()
	if g.Look != nil {
		lk := g.Look.Clone()
		cp.Look = &lk
	}
	return cp
}

type Clock struct {
	Deadline  int64 `json:"deadline"`
	Remaining int64 `json:"remaining"`
	Running   bool  `json:"running"`
}

type Snapshot struct {
	Caption         *Caption                `json:"caption,omitempty"`
	CaptionEpoch    uint64                  `json:"captionEpoch"`
	Present         *Presentation           `json:"present,omitempty"`
	Order           *RunningOrder           `json:"order,omitempty"`
	FX              *Music                  `json:"fx,omitempty"`
	LCDs            int                     `json:"lcds,omitempty"`
	Prompts         int                     `json:"prompts,omitempty"`
	Music           *Music                  `json:"music,omitempty"`
	LCD             *Graphic                `json:"lcd,omitempty"`
	MessageQueue    []config.Message        `json:"messageQueue,omitempty"`
	PendingMessage  *config.Message         `json:"pendingMessage,omitempty"`
	Type            string                  `json:"type"`
	Boot            string                  `json:"boot"`
	Revision        uint64                  `json:"revision"`
	Now             int64                   `json:"now"`
	ActiveProjectID string                  `json:"activeProjectId,omitempty"`
	Projects        []config.ProjectSummary `json:"projects,omitempty"`
	Profiles        []config.ProfileSummary `json:"profiles,omitempty"`
	Brand           config.Branding         `json:"brand"`
	Graphics        map[string]Graphic      `json:"graphics"`
	Clock           *Clock                  `json:"clock"`
	Live            bool                    `json:"live"`
	Paused          bool                    `json:"paused"`
	Queued          []string                `json:"queued"`
	Overlays        int                     `json:"overlays"`
	Warning         string                  `json:"warning,omitempty"`
	Config          *config.Config          `json:"config,omitempty"`
	ConfigVersion   uint64                  `json:"configVersion,omitempty"`
}

type Command struct {
	Caption       *Caption        `json:"caption,omitempty"`
	Present       *Presentation   `json:"present,omitempty"`
	List          []Cue           `json:"list,omitempty"`
	RunVersion    uint64          `json:"runVersion,omitempty"`
	ModeText      string          `json:"modeText,omitempty"`
	Ceremony      *Ceremony       `json:"ceremony,omitempty"`
	Message       *config.Message `json:"message,omitempty"`
	ID            string          `json:"id"`
	Boot          string          `json:"boot,omitempty"`
	Action        string          `json:"action"`
	Kind          string          `json:"kind,omitempty"`
	Mode          string          `json:"mode,omitempty"`
	Index         int             `json:"index,omitempty"`
	Confirm       bool            `json:"confirm,omitempty"`
	Enabled       bool            `json:"enabled,omitempty"`
	Seconds       int             `json:"seconds,omitempty"`
	Target        string          `json:"target,omitempty"`
	CountdownMode string          `json:"countdownMode,omitempty"`
	AutoHide      *bool           `json:"autoHide,omitempty"`
	Config        json.RawMessage `json:"config,omitempty"`
	ConfigVersion uint64          `json:"configVersion,omitempty"`
}

type Ack struct {
	Type  string `json:"type"`
	ID    string `json:"id"`
	OK    bool   `json:"ok"`
	Error string `json:"error,omitempty"`
}

type Subscriber struct {
	role    string
	Event   chan struct{}
	control bool
}

const seenRingCap = 4096

type Studio struct {
	caption          *Caption
	captionEpoch     uint64
	present          *Presentation
	privatePrompt    Prompt
	order            *RunningOrder
	fx               *Music
	music            *Music
	lcd              *Graphic
	mu               sync.Mutex
	saveMu           sync.Mutex
	workspace        *config.Workspace
	activeProjectID  string
	cfg              config.Config
	cfgVersion       uint64
	workspaceVersion uint64
	warning          string
	boot             string
	startWall        int64
	startMono        time.Time
	revision         uint64
	sequence         uint64
	live             bool
	paused           bool
	graphics         map[string]Graphic
	clock            *Clock
	countSpec        *config.CountdownConfig
	queue            map[string]Graphic
	messageQueue     []config.Message
	pendingMessage   *config.Message
	socialDue        int64
	sponsorDue       int64
	socialIndex      int
	sponsorNext      int
	subs             map[*Subscriber]struct{}
	seen             map[string]Ack
	seenRing         [seenRingCap]string
	seenPos          int
	wake             chan struct{}
}

func NewStudio(workspace *config.Workspace, boot string) (*Studio, error) {
	meta, cfg, ver, warn, err := workspace.ActiveProject()
	if err != nil {
		return nil, err
	}
	return &Studio{
		workspace:        workspace,
		activeProjectID:  meta.ID,
		cfg:              cfg,
		cfgVersion:       ver,
		workspaceVersion: 1,
		warning:          warn,
		boot:             boot,
		startWall:        time.Now().UnixMilli(),
		startMono:        time.Now(),
		paused:           true,
		graphics:         make(map[string]Graphic),
		queue:            make(map[string]Graphic),
		subs:             make(map[*Subscriber]struct{}),
		seen:             make(map[string]Ack),
		wake:             make(chan struct{}, 1),
	}, nil
}

// Now returns a monotonic millisecond timestamp anchored to studio startup,
// insulating relative duration countdowns and hold timers from wall-clock steps.
func (s *Studio) Now() int64 {
	return s.startWall + time.Since(s.startMono).Milliseconds()
}

func (s *Studio) ActiveProjectID() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.activeProjectID
}

func (s *Studio) ConfigVersion() uint64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.cfgVersion
}

func (s *Studio) WorkspaceVersion() uint64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.workspaceVersion
}

func (s *Studio) HasLiveOutput() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.present != nil || s.fx != nil || s.music != nil || s.lcd != nil || s.caption != nil || len(s.graphics) > 0 || (s.clock != nil && s.clock.Running) || s.live
}

func (s *Studio) OverlayCount() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	count := 0
	for item := range s.subs {
		if !item.control && item.role != "present" {
			count++
		}
	}
	return count
}

func notifyChannel(ch chan struct{}) {
	select {
	case ch <- struct{}{}:
	default:
	}
}

func (s *Studio) changed() {
	s.revision++
	for sub := range s.subs {
		notifyChannel(sub.Event)
	}
	notifyChannel(s.wake)
}

func (s *Studio) notifyControlOnly() {
	s.revision++
	for sub := range s.subs {
		if sub.control {
			notifyChannel(sub.Event)
		}
	}
}

func (s *Studio) Subscribe(control bool) *Subscriber { return s.SubscribeRole(control, "") }
func (s *Studio) SubscribeRole(control bool, role string) *Subscriber {
	s.mu.Lock()
	defer s.mu.Unlock()
	sub := &Subscriber{role: role, Event: make(chan struct{}, 1), control: control}
	s.subs[sub] = struct{}{}
	if !control || role == "lcd" || role == "prompt" {
		s.notifyControlOnly()
	}
	return sub
}

func (s *Studio) Unsubscribe(sub *Subscriber) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.subs, sub)
	if s.order != nil && s.order.Auto && (sub.role == "control" || sub.role == "overlay") {
		left := false
		for peer := range s.subs {
			if peer.role == sub.role {
				left = true
				break
			}
		}
		if !left {
			s.order.Auto = false
			s.order.Error = "ارتباط قطع شد. ادامهٔ اجرا دستی است."
			s.changed()
		}
	}
	if !sub.control || sub.role == "lcd" || sub.role == "prompt" {
		s.notifyControlOnly()
	}
}

func (s *Studio) Snapshot(control bool, includeConfig bool) Snapshot {
	return s.SnapshotWithOptions(control, includeConfig, control)
}

func (s *Studio) SnapshotFor(sub *Subscriber, control bool, includeConfig bool) Snapshot {
	return s.SnapshotWithOptions(control, includeConfig, control)
}

// SnapshotWithOptions builds a state snapshot while allowing high-frequency control
// deltas to omit unchanged Config and Projects/Profiles payloads.
func (s *Studio) SnapshotWithOptions(control, includeConfig, includeWorkspace bool) Snapshot {
	s.mu.Lock()
	now := s.Now()
	graphics := make(map[string]Graphic, len(s.graphics))
	for k, g := range s.graphics {
		graphics[k] = g.Clone()
	}
	state := Snapshot{Caption: s.caption, CaptionEpoch: s.captionEpoch, LCD: s.lcd, Music: s.music, FX: s.fx,
		Type:            "state",
		Boot:            s.boot,
		Revision:        s.revision,
		Now:             now,
		ActiveProjectID: s.activeProjectID,
		Brand:           s.cfg.Brand,
		Graphics:        graphics,
		Live:            s.live,
		Paused:          s.paused,
		Queued:          []string{},
		ConfigVersion:   s.cfgVersion,
	}
	if s.clock != nil {
		clock := *s.clock
		state.Clock = &clock
	}
	if s.present != nil {
		p := *s.present
		if !control {
			p.Script = ""
		}
		state.Present = &p
	}
	if control {
		if s.order != nil {
			cp := *s.order
			cp.Done = slices.Clone(cp.Done)
			state.Order = &cp
		}
		if includeConfig {
			cfg := s.cfg.Clone()
			state.Config = &cfg
		}
		state.MessageQueue = slices.Clone(s.messageQueue)
		if s.pendingMessage != nil {
			pm := *s.pendingMessage
			state.PendingMessage = &pm
			state.Queued = append(state.Queued, "message")
		}
		for _, kind := range []string{"social", "sponsor"} {
			if _, ok := s.queue[kind]; ok {
				state.Queued = append(state.Queued, kind)
			}
		}
		for item := range s.subs {
			if item.role == "lcd" {
				state.LCDs++
			}
			if item.role == "prompt" {
				state.Prompts++
			}
			if !item.control && item.role != "present" {
				state.Overlays++
			}
		}
		state.Warning = s.warning
	}
	s.mu.Unlock()

	if control && includeWorkspace && s.workspace != nil {
		activeID, projects, profiles := s.workspace.IndexSnapshot()
		state.ActiveProjectID = activeID
		state.Projects = projects
		state.Profiles = profiles
	}
	return state
}

// BroadcastWorkspaceChange wakes control clients when non-active projects or profiles change.
func (s *Studio) BroadcastWorkspaceChange() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.workspaceVersion++
	s.notifyControlOnly()
}

func (s *Studio) Command(cmd Command, now int64) Ack {
	ack := Ack{Type: "ack", ID: cmd.ID}
	if len(cmd.ID) < 8 || len(cmd.ID) > 100 {
		ack.Error = "شناسهٔ فرمان معتبر نیست."
		return ack
	}

	s.mu.Lock()
	if cmd.Boot != "" && cmd.Boot != s.boot {
		s.mu.Unlock()
		ack.Error = "سرور دوباره راه‌اندازی شد. صفحه را بازخوانی کنید."
		return ack
	}
	if prior, ok := s.seen[cmd.ID]; ok {
		s.mu.Unlock()
		return prior
	}

	// Settings and restore persist to disk outside s.mu using saveMu.
	if cmd.Action == "settings" || cmd.Action == "restore" {
		s.mu.Unlock()
		return s.handleSettingsCommand(cmd, now)
	}

	ticked := s.Tick(now)
	if err := s.Apply(cmd, now); err != nil {
		ack.Error = err.Error()
		if ticked {
			s.changed()
		}
		s.mu.Unlock()
		return ack
	}
	ack.OK = true
	s.changed()
	s.recordSeenLocked(cmd.ID, ack)
	s.mu.Unlock()
	return ack
}

func (s *Studio) recordSeenLocked(id string, ack Ack) {
	if old := s.seenRing[s.seenPos]; old != "" {
		delete(s.seen, old)
	}
	s.seenRing[s.seenPos] = id
	s.seenPos = (s.seenPos + 1) % seenRingCap
	s.seen[id] = ack
}

func (s *Studio) handleSettingsCommand(cmd Command, now int64) Ack {
	ack := Ack{Type: "ack", ID: cmd.ID}
	s.saveMu.Lock()
	defer s.saveMu.Unlock()

	s.mu.Lock()
	if prior, ok := s.seen[cmd.ID]; ok {
		s.mu.Unlock()
		return prior
	}
	if cmd.ConfigVersion != s.cfgVersion {
		s.mu.Unlock()
		ack.Error = config.ErrVersionConflict.Error()
		return ack
	}
	activeID := s.activeProjectID
	curBrand := s.cfg.Brand.BuiltInBrand
	s.mu.Unlock()

	var next config.Config
	if cmd.Action == "settings" {
		var err error
		next, err = config.DecodeConfigWithBrand(cmd.Config, curBrand)
		if err != nil {
			ack.Error = fmt.Sprintf("تنظیمات معتبر نیست: %v", err)
			return ack
		}
	} else {
		if curBrand == "none" {
			next = config.NewBlankConfig()
		} else {
			next = config.NewI2PConfig()
		}
	}

	_, newVer, err := s.workspace.SaveProjectConfig(activeID, cmd.ConfigVersion, nil, next)
	if err != nil {
		ack.Error = fmt.Sprintf("ذخیرهٔ تنظیمات انجام نشد: %v", err)
		return ack
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	if s.activeProjectID != activeID {
		ack.Error = "پروژهٔ فعال تغییر کرده است."
		return ack
	}
	s.Tick(now)
	s.cfg, s.warning = next, ""
	s.cfgVersion = newVer
	s.workspaceVersion++
	s.socialIndex, s.sponsorNext = 0, 0
	s.setSchedules(s.paused, now)
	s.changed()
	ack.OK = true
	s.recordSeenLocked(cmd.ID, ack)
	return ack
}

// SaveActiveProjectConfig saves a validated config for activeProjectId via REST PUT /api/projects/{id}.
func (s *Studio) SaveActiveProjectConfig(projectID string, expectedVersion uint64, name *string, next config.Config) (config.ProjectMeta, uint64, error) {
	s.saveMu.Lock()
	defer s.saveMu.Unlock()

	s.mu.Lock()
	if projectID != s.activeProjectID {
		s.mu.Unlock()
		return s.workspace.SaveProjectConfig(projectID, expectedVersion, name, next)
	}
	if expectedVersion != 0 && expectedVersion != s.cfgVersion {
		s.mu.Unlock()
		return config.ProjectMeta{}, 0, config.ErrVersionConflict
	}
	s.mu.Unlock()

	meta, newVer, err := s.workspace.SaveProjectConfig(projectID, expectedVersion, name, next)
	if err != nil {
		return config.ProjectMeta{}, 0, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	if s.activeProjectID == projectID {
		s.cfg, s.warning = next, ""
		s.cfgVersion = newVer
		s.workspaceVersion++
		s.socialIndex, s.sponsorNext = 0, 0
		s.setSchedules(s.paused, s.Now())
		s.changed()
	}
	return meta, newVer, nil
}

// ActivateProject switches the on-air project. If live graphics, clock, or LIVE badge
// are active, both confirm and clearActive must be true.
func (s *Studio) ActivateProject(id string, confirm, clearActive bool) (config.ProjectMeta, config.Config, uint64, error) {
	s.saveMu.Lock()
	defer s.saveMu.Unlock()

	s.mu.Lock()
	if id == s.activeProjectID {
		meta, cfg, ver, _, err := s.workspace.GetProject(id)
		s.mu.Unlock()
		return meta, cfg, ver, err
	}
	hasLive := s.present != nil || s.fx != nil || s.music != nil || s.lcd != nil || s.caption != nil || len(s.graphics) > 0 || (s.clock != nil && s.clock.Running) || s.live
	if hasLive && (!confirm || !clearActive) {
		s.mu.Unlock()
		return config.ProjectMeta{}, config.Config{}, 0, ErrActiveOutputRequiresConfirm
	}
	s.mu.Unlock()

	meta, cfg, ver, warn, err := s.workspace.SetActiveProject(id)
	if err != nil {
		return config.ProjectMeta{}, config.Config{}, 0, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.Now()
	s.clearCaption()
	clear(s.graphics)
	s.lcd = nil
	s.order = nil
	s.privatePrompt = Prompt{}
	s.present = nil
	s.fx = nil
	s.music = nil
	clear(s.queue)
	s.pendingMessage, s.messageQueue = nil, nil
	s.clock, s.countSpec = nil, nil
	s.live = false
	s.activeProjectID = meta.ID
	s.cfg = cfg
	s.cfgVersion = ver
	s.workspaceVersion++
	s.warning = warn
	s.socialIndex, s.sponsorNext = 0, 0
	s.setSchedules(true, now)
	s.changed()
	return meta, cfg.Clone(), ver, nil
}

func (s *Studio) Apply(cmd Command, now int64) error {
	if r := s.order; r != nil {
		line := cmd.Mode == "line" && cmd.Ceremony != nil
		takingResults := cmd.Action == "present" && (cmd.Mode == "take" || cmd.Mode == "cut") && cmd.Present != nil && cmd.Present.Slide.Template == 9
		if takingResults || cmd.Action == "show" && cmd.Kind == "results" || cmd.Action == "ceremony" && (line || cmd.Mode == "board" || cmd.Mode == "both" || cmd.Mode == "lcd") {
			if r.Config != int64(s.cfgVersion) {
				return errors.New("پس از تغییر پروژه، جدول اجرا را دوباره آماده کنید")
			}
			for i, q := range r.List {
				if q.Kind == "reveal" && q.Index == cmd.Index && !r.Done[i] && (!line || q.Row == cmd.Ceremony.Row) {
					return errors.New("ابتدا تیم‌ها را از جدول اجرا اعلام کنید")
				}
			}
		}
	}
	if s.order != nil && (cmd.Action == "show" || cmd.Action == "hide" || cmd.Action == "ceremony" && cmd.Mode != "mix" && cmd.Mode != "cutfx" && cmd.Mode != "fade" && cmd.Mode != "stop") {
		s.order.Auto = false
	}
	switch cmd.Action {
	case "caption":
		return s.setCaption(cmd, now)
	case "present":
		return s.presentation(cmd, now)
	case "run":
		return s.runCommand(cmd, now)
	case "ceremony":
		return s.ceremony(cmd, now)
	case "message":
		return s.messageAction(cmd, now)
	case "show":
		if cmd.Kind == "countdown" {
			return s.startCountdown(cmd, now)
		}
		if cmd.Kind == "logos" {
			ev, err := s.MakeGraphic("event", "", 0)
			if err != nil {
				return err
			}
			uni, err := s.MakeGraphic("university", "", 0)
			if err != nil {
				return err
			}
			s.activate(ev, now, false)
			s.activate(uni, now, false)
			return nil
		}
		g, err := s.MakeGraphic(cmd.Kind, cmd.Mode, cmd.Index)
		if err != nil {
			return err
		}
		if g.Full && !cmd.Confirm {
			return errors.New("برای پخش تمام‌صفحه تأیید لازم است.")
		}
		if g.Kind == "screen" {
			timedCapable := g.Mood == "soon" || g.Mood == "interval" || g.Mood == "break" || g.Mood == "promo" || g.Mood == "results-teaser"
			hasOverride := cmd.Seconds != 0 || cmd.Target != "" || cmd.CountdownMode != ""
			if g.Clock || (timedCapable && hasOverride) {
				if err := s.armScene(g, cmd, now); err != nil {
					return err
				}
				g.Clock = true
			}
		}
		s.activate(g, now, false)
		if g.Mood == "results-teaser" && g.Clock && s.cfg.Brand.BuiltInBrand == "i2p" && cmd.ModeText != "silent" {
			s.startResultsMusic(s.graphics[g.Kind], now, 30)
		}
		if g.Kind == "sponsor" && s.cfg.SponsorAuto && !s.paused && s.hasEnabledSponsor() {
			s.sponsorDue = now + int64(s.cfg.SponsorInterval)*1000
		}
	case "hide":
		if cmd.Kind == "logos" {
			s.hide("event", now)
			s.hide("university", now)
			return nil
		}
		if !slices.Contains(config.GraphicKinds, cmd.Kind) {
			return errors.New("گرافیک ناشناخته است.")
		}
		s.hide(cmd.Kind, now)
	case "clear":
		s.clearCaption()
		clear(s.graphics)
		s.lcd = nil
		s.order = nil
		s.privatePrompt = Prompt{}
		s.present = nil
		s.fx = nil
		s.music = nil
		clear(s.queue)
		s.pendingMessage, s.messageQueue = nil, nil
		s.clock, s.countSpec = nil, nil
		s.live = false
		s.setSchedules(true, now)
	case "live":
		s.live = cmd.Enabled
	case "schedule":
		s.setSchedules(!cmd.Enabled, now)
	case "countdown":
		return s.countdownAction(cmd, now)
	case "settings", "restore":
		if cmd.ConfigVersion != s.cfgVersion {
			return config.ErrVersionConflict
		}
		var next config.Config
		if cmd.Action == "settings" {
			var err error
			next, err = config.DecodeConfigWithBrand(cmd.Config, s.cfg.Brand.BuiltInBrand)
			if err != nil {
				return fmt.Errorf("تنظیمات معتبر نیست: %w", err)
			}
		} else {
			if s.cfg.Brand.BuiltInBrand == "none" {
				next = config.NewBlankConfig()
			} else {
				next = config.NewI2PConfig()
			}
		}
		if s.workspace != nil {
			_, newVer, err := s.workspace.SaveProjectConfig(s.activeProjectID, s.cfgVersion, nil, next)
			if err != nil {
				return fmt.Errorf("ذخیرهٔ تنظیمات انجام نشد: %w", err)
			}
			s.cfgVersion = newVer
		} else {
			s.cfgVersion++
		}
		s.cfg, s.warning = next, ""
		s.socialIndex, s.sponsorNext = 0, 0
		s.setSchedules(s.paused, now)
	default:
		return errors.New("فرمان ناشناخته است.")
	}
	return nil
}

func (s *Studio) MakeGraphic(kind, mode string, index int) (Graphic, error) {
	g := Graphic{Kind: kind, Cue: kind, Style: s.cfg.Styles[kind], Layout: s.layout(kind)}
	if kind == "lower" || kind == "ticker" {
		look := s.cfg.MessageLook
		g.MessageLook = &look
	}
	switch kind {
	case "lower":
		guest := s.cfg.Presenter
		layoutKey := "host"
		if mode != "presenter" {
			if index < 0 || index >= len(s.cfg.Guests) {
				return g, errors.New("مهمان را انتخاب کنید.")
			}
			guest = s.cfg.Guests[index]
			layoutKey = "guest"
		}
		g.Heading, g.Subtitle, g.Detail, g.Category, g.Asset = guest.Name, guest.Title, guest.Organization, guest.Category, guest.Logo
		if layout := s.layout(layoutKey); layout != nil {
			g.Layout = layout
		}
		g.Variant = s.cfg.LowerThird
		g.Cue = "guest"
		if mode == "presenter" {
			g.Cue = "presenter"
		}
	case "social":
		if mode == "website" || mode == "instagram" || mode == "telegram" {
			g.Cue = mode
		}
		for _, link := range s.cfg.Links {
			selected := (mode == "" && slices.Contains(s.cfg.SocialPlatforms, link.Platform)) || mode == link.Platform
			if selected && strings.TrimSpace(link.Value) != "" {
				g.Links = append(g.Links, link)
			}
		}
		if len(g.Links) == 0 {
			return g, errors.New("نشانی این شبکه هنوز ثبت نشده است.")
		}
		if mode == "" && s.cfg.SocialMode == "sequential" {
			if index < 0 {
				index = 0
			}
			g.Links = []config.Link{g.Links[index%len(g.Links)]}
		}
	case "event":
		g.Asset = s.cfg.Brand.Logo
		g.Opacity = config.ClampRange(s.cfg.Brand.Opacity, 1, 0.1, 1)
		if !s.cfg.Brand.Animate {
			g.Style.Enter, g.Style.Exit = 0, 0
		}
	case "university":
		g.Asset = s.cfg.Brand.UniversityLogo
		g.Opacity = config.ClampRange(s.cfg.Brand.UniversityOpacity, 1, 0.1, 1)
		scale := config.ClampRange(s.cfg.Brand.UniversityScale, 1, 0.4, 2)
		if g.Style.Scale <= 0 {
			g.Style.Scale = scale
		} else {
			g.Style.Scale = config.ClampRange(g.Style.Scale*scale, 1, 0.4, 2)
		}
		if !s.cfg.Brand.Animate {
			g.Style.Enter, g.Style.Exit = 0, 0
		}
	case "sponsor":
		if index < 0 || index >= len(s.cfg.Sponsors) {
			return g, errors.New("حامی را انتخاب کنید.")
		}
		item := s.cfg.Sponsors[index]
		if !item.Enabled || item.Asset == "" {
			return g, errors.New("لوگوی فعال حامی را انتخاب کنید.")
		}
		g.Heading, g.Asset = item.Name, item.Asset
		g.Opacity = item.Opacity
	case "ticker":
		if index < 0 || index >= len(s.cfg.Ticker.Messages) {
			return g, errors.New("پیام را انتخاب کنید.")
		}
		g.Heading, g.Scroll, g.Speed = s.cfg.Ticker.Messages[index], s.cfg.Ticker.Scroll, s.cfg.Ticker.Speed
	case "qr":
		if !config.HTTPURL(s.cfg.QR.URL) {
			return g, errors.New("نشانی QR Code را وارد کنید.")
		}
		g.Heading, g.QR, g.Size = s.cfg.QR.Title, s.cfg.QR.URL, s.cfg.QR.Size
	case "segment":
		if index < 0 || index >= len(s.cfg.Segments) {
			return g, errors.New("عنوان برنامه را انتخاب کنید.")
		}
		g.Heading = s.cfg.Segments[index]
	case "screen":
		if index < 0 || index >= len(s.cfg.Slates) {
			return g, errors.New("صفحه را انتخاب کنید.")
		}
		slate := s.cfg.Slates[index]
		look := slate.Look.Clone()
		g.Full, g.Heading, g.Subtitle, g.Asset, g.Logo, g.Clock = true, slate.Heading, slate.Subtitle, slate.Background, slate.Logo, slate.Countdown
		g.Theme, g.Mood, g.Still, g.Look = slate.Theme, slate.Mood, slate.Still, &look
		g.Promo = slate.Promo.Clone()
		g.ReturnSeconds = slate.ReturnSeconds
		g.Style = sceneTiming(g.Style, slate.Look)
		if g.Mood == "" {
			g.Mood = config.SlateMoods[min(index, len(config.SlateMoods)-1)]
		}
		if slate.Layout != nil {
			g.Layout = slate.Layout.Clone()
		}
	case "results":
		if index < 0 || index >= len(s.cfg.Results) {
			return g, errors.New("جدول دانشکده را انتخاب کنید.")
		}
		board := s.cfg.Results[index].Clone()
		if mode == "winners" {
			winners := make([]config.ResultRow, 0, len(board.Rows))
			for _, r := range board.Rows {
				if r.Winner {
					winners = append(winners, r)
				}
			}
			if len(winners) == 0 {
				return g, errors.New("هیچ تیم برنده‌ای در این دانشکده علامت‌گذاری نشده است.")
			}
			board.Rows = winners
			if board.Subtitle != "" {
				board.Subtitle = "تیم‌های برگزیده — " + board.Subtitle
			}
		}
		look := board.Look.Clone()
		if board.Accent != "" && look.AccentColor == "" {
			look.AccentColor = board.Accent
		}
		g.Full = true
		g.Heading = board.Name
		g.Subtitle = board.Subtitle
		g.Theme = board.Theme
		if g.Theme == "" {
			g.Theme = "dark"
		}
		g.Mood = "results"
		g.Logo = board.Logo
		g.Look = &look
		g.Board = &board
		g.Cue = "results"
		g.Style = sceneTiming(g.Style, board.Look)
	default:
		return g, errors.New("گرافیک ناشناخته است.")
	}
	if (kind == "lower" || kind == "ticker" || kind == "segment" || kind == "screen" || kind == "results") && strings.TrimSpace(g.Heading) == "" {
		return g, errors.New("متن گرافیک را وارد کنید.")
	}
	return g, nil
}

func (s *Studio) layout(kind string) *config.Placement {
	if layout, ok := s.cfg.Layouts[kind]; ok {
		cp := layout
		return &cp
	}
	return nil
}

func sceneTiming(style config.Style, look config.SceneLook) config.Style {
	if look.Enter != nil {
		style.Enter = *look.Enter
	}
	if look.Exit != nil {
		style.Exit = *look.Exit
	}
	return style
}

func region(g Graphic) string {
	if g.Layout == nil {
		return g.Style.Position
	}
	column := []string{"left", "center", "right"}[min(2, g.Layout.X*3/1920)]
	row := []string{"top", "middle", "bottom"}[min(2, g.Layout.Y*3/1080)]
	if row == "middle" && column == "center" {
		return "center"
	}
	return row + "-" + column
}

func conflicts(a, b Graphic) bool {
	if a.Kind == "message" || b.Kind == "message" {
		return a.Kind == b.Kind
	}
	if a.Full || b.Full {
		return a.Full && b.Full
	}
	if a.Kind == b.Kind {
		return true
	}
	if a.Kind == "event" || b.Kind == "event" || a.Kind == "university" || b.Kind == "university" {
		return false
	}
	if (a.Kind == "lower" && b.Kind == "social") || (a.Kind == "social" && b.Kind == "lower") {
		return true
	}
	ap, bp := region(a), region(b)
	if ap == bp {
		return true
	}
	vertical := func(position string) string {
		if position == "center" {
			return "middle"
		}
		return strings.SplitN(position, "-", 2)[0]
	}
	if a.Kind == "ticker" || b.Kind == "ticker" {
		return vertical(ap) == vertical(bp)
	}
	if vertical(ap) == vertical(bp) {
		return strings.HasSuffix(ap, "center") || strings.HasSuffix(bp, "center")
	}
	return false
}

func (s *Studio) activate(g Graphic, now int64, automatic bool) {
	if g.Full && !automatic {
		s.present = nil
	}
	if g.Full && !automatic && s.graphics["ticker"].Mood == "award-line" {
		delete(s.graphics, "ticker")
	}
	if automatic {
		for _, active := range s.graphics {
			if active.Full || conflicts(active, g) {
				s.queue[g.Kind] = g
				return
			}
		}
	}
	for kind, active := range s.graphics {
		if active.Kind == "message" && g.Full {
			if s.pendingMessage == nil && active.End == 0 {
				s.pendingMessage = active.Message
			}
			delete(s.graphics, kind)
		}
		if !automatic && conflicts(active, g) {
			s.leaveFestival(active, now)
			delete(s.graphics, kind)
		}
		if !automatic && !g.Full && g.Kind != "message" && !isPinnedLogo(g) && active.Full {
			s.hide(kind, now)
		}
	}
	delete(s.queue, g.Kind)
	s.sequence++
	g.ID, g.Start = s.sequence, now

	if g.Style.Hold > 0 {
		g.End = now + int64(g.Style.Enter+g.Style.Hold*1000)
	}
	s.graphics[g.Kind] = g
	s.releaseUnusedClock()
}

func (s *Studio) releaseUnusedClock() {
	if !s.graphics["countdown"].Clock && !s.graphics["screen"].Clock {
		s.clock, s.countSpec = nil, nil
	}
}

func (s *Studio) hasActiveClock(now int64) bool {
	for _, kind := range []string{"screen", "countdown"} {
		if g := s.graphics[kind]; g.Clock && (g.End == 0 || g.End > now) {
			return true
		}
	}
	return false
}

func (s *Studio) hide(kind string, now int64) {
	delete(s.queue, kind)
	if g, ok := s.graphics[kind]; ok {
		s.leaveFestival(g, now)
		if g.End == 0 || g.End > now {
			g.End = now
			s.graphics[kind] = g
		}
	}
}

func (s *Studio) hasEnabledSponsor() bool {
	for _, sp := range s.cfg.Sponsors {
		if sp.Enabled && sp.Asset != "" {
			return true
		}
	}
	return false
}

func (s *Studio) setSchedules(paused bool, now int64) {
	s.paused = paused
	clear(s.queue)
	s.socialDue, s.sponsorDue = 0, 0
	if !paused && s.cfg.SocialRepeat {
		s.socialDue = now + int64(s.cfg.SocialInterval)*1000
	}
	if !paused && s.cfg.SponsorAuto && s.hasEnabledSponsor() {
		s.sponsorDue = now
	}
}

func (s *Studio) Tick(now int64) bool {
	changed := false
	if s.caption != nil && now >= s.caption.End {
		s.caption = nil
		changed = true
	}
	if s.fx != nil && now >= s.fx.End {
		s.fx = nil
		changed = true
	}
	if r := s.order; r != nil && r.Auto && now >= r.Until {
		r.Auto = false
		next := r.Index + 1
		if next < len(r.List) {
			if err := s.takeCue(next, now, r.List[next].Auto); err != nil {
				r.Error = err.Error()
			}
		}
		changed = true
	}
	if s.music != nil && s.music.End > 0 && now >= s.music.End {
		s.music = nil
		changed = true
	}
	for kind, g := range s.graphics {
		if g.End != 0 && g.End+int64(g.Style.Exit) <= now {
			delete(s.graphics, kind)
			if g.Clock {
				s.releaseUnusedClock()
			}
			changed = true
		}
	}
	if s.clock != nil && s.clock.Running && s.clock.Deadline <= now {
		s.clock = &Clock{}
		if s.music != nil && s.music.ClockFade {
			s.music = nil
		}
		if s.countSpec != nil && s.countSpec.AutoHide {
			s.hide("countdown", now)
			if s.graphics["screen"].Clock {
				s.hide("screen", now)
			}
		}
		changed = true
	}
	for _, kind := range []string{"social", "sponsor"} {
		if g, queued := s.queue[kind]; queued {
			s.activate(g, now, true)
			if _, stillQueued := s.queue[kind]; !stillQueued {
				changed = true
			}
		}
	}
	if s.socialDue != 0 && s.socialDue <= now {
		if g, err := s.MakeGraphic("social", "", s.socialIndex); err == nil {
			s.activate(g, now, true)
			s.socialIndex++
			changed = true
		}
		s.socialDue = now + int64(s.cfg.SocialInterval)*1000
	}
	if s.sponsorDue != 0 && s.sponsorDue <= now {
		for range s.cfg.Sponsors {
			index := s.sponsorNext % len(s.cfg.Sponsors)
			s.sponsorNext = (index + 1) % len(s.cfg.Sponsors)
			if g, err := s.MakeGraphic("sponsor", "", index); err == nil {
				s.activate(g, now, true)
				changed = true
				break
			}
		}
		if s.hasEnabledSponsor() {
			s.sponsorDue = now + int64(s.cfg.SponsorInterval)*1000
		} else {
			s.sponsorDue = 0
		}
	}
	if s.pendingMessage != nil && s.playMessage(s.messageGraphic(*s.pendingMessage), now) {
		s.pendingMessage = nil
		changed = true
	}
	return changed
}

func (s *Studio) Deadline() int64 {
	next := int64(0)
	add := func(value int64) {
		if value != 0 && (next == 0 || value < next) {
			next = value
		}
	}
	if s.music != nil {
		if s.music.End > 0 {
			add(s.music.End)
		}
	}
	if s.order != nil && s.order.Auto {
		add(s.order.Until)
	}
	if s.fx != nil {
		add(s.fx.End)
	}
	if s.caption != nil {
		add(s.caption.End)
	}
	add(s.socialDue)
	add(s.sponsorDue)
	if s.clock != nil && s.clock.Running {
		add(s.clock.Deadline)
	}
	for _, g := range s.graphics {
		if g.End != 0 {
			add(g.End + int64(g.Style.Exit))
		}
	}
	return next
}

func SchedulerWait(now, next int64) time.Duration {
	// Bound the sleep before converting milliseconds to nanoseconds. A
	// fixed calendar target can be much farther away than a time.Duration.
	return time.Duration(min(int64(time.Hour/time.Millisecond), max(1, next-now))) * time.Millisecond
}

func (s *Studio) Run(ctx context.Context) {
	for {
		s.mu.Lock()
		now := s.Now()
		if s.Tick(now) {
			s.changed()
		}
		next := s.Deadline()
		s.mu.Unlock()

		var timer *time.Timer
		var expired <-chan time.Time
		if next != 0 {
			timer = time.NewTimer(SchedulerWait(now, next))
			expired = timer.C
		}
		select {
		case <-ctx.Done():
		case <-s.wake:
		case <-expired:
		}
		if timer != nil {
			timer.Stop()
		}
		if ctx.Err() != nil {
			return
		}
	}
}

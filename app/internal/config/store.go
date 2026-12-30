package config

import (
	"archive/zip"
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

const (
	MaxZipBytes       = 64 << 20
	MaxAssetBytes     = 10 << 20
	MaxZipEntries     = 256
	studioIndexFile   = "studio.json"
	studioBackupFile  = "studio.backup.json"
	v1BackupFile      = "config.v1-backup.json"
	projectConfigFile = "config.json"
	projectBackupFile = "config.backup.json"
)

var (
	ErrProjectNotFound = errors.New("پروژه یافت نشد.")
	ErrProfileNotFound = errors.New("الگو یافت نشد.")
	ErrVersionConflict = errors.New("تنظیمات در پنل دیگری تغییر کرده است. آخرین نسخه را بارگذاری کنید.")
	ErrDeleteActive    = errors.New("امکان حذف پروژهٔ فعال پخش وجود ندارد.")
	ErrDeleteLast      = errors.New("حداقل یک پروژه باید در استودیو باقی بماند.")
	ErrDeleteBuiltIn   = errors.New("امکان حذف الگوهای پیش‌فرض سیستم وجود ندارد.")
	ErrInvalidImport   = errors.New("فایل ورودی پروژه معتبر نیست.")
)

type ConfigStore struct {
	Dir string
}

func (s ConfigStore) Load() (Config, string) {
	read := func(name string) (Config, error) {
		file, err := os.Open(filepath.Join(s.Dir, name))
		if err != nil {
			return Config{}, err
		}
		defer file.Close()
		data, err := io.ReadAll(io.LimitReader(file, MaxConfigBytes+1))
		if err != nil {
			return Config{}, err
		}
		return DecodeConfig(data)
	}
	cfg, primary := read(projectConfigFile)
	if primary == nil {
		return cfg, ""
	}
	if cfg, err := read(projectBackupFile); err == nil {
		return cfg, "پیکربندی اصلی در دسترس نبود. نسخهٔ پشتیبان بارگذاری شد."
	}
	if errors.Is(primary, os.ErrNotExist) {
		return Defaults(), ""
	}
	return Defaults(), "پیکربندی قابل خواندن نبود. تنظیمات پیش‌فرض فعال شد."
}

func (s ConfigStore) Save(cfg Config) error {
	return saveConfigAt(s.Dir, cfg)
}

func saveConfigAt(dir string, cfg Config) error {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	body, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	if len(body) > MaxConfigBytes {
		return errors.New("configuration exceeds size limit")
	}
	target := filepath.Join(dir, projectConfigFile)
	if info, err := os.Stat(target); err == nil && info.Size() <= MaxConfigBytes {
		old, err := os.ReadFile(target)
		if err == nil {
			if _, err := DecodeConfigWithBrand(old, cfg.Brand.BuiltInBrand); err == nil {
				if err := AtomicFile(filepath.Join(dir, projectBackupFile), old); err != nil {
					return err
				}
			}
		}
	}
	return AtomicFile(target, body)
}

func loadConfigAt(dir, builtInBrand string) (Config, string, error) {
	read := func(name string) (Config, error) {
		file, err := os.Open(filepath.Join(dir, name))
		if err != nil {
			return Config{}, err
		}
		defer file.Close()
		data, err := io.ReadAll(io.LimitReader(file, MaxConfigBytes+1))
		if err != nil {
			return Config{}, err
		}
		return DecodeConfigWithBrand(data, builtInBrand)
	}
	cfg, primary := read(projectConfigFile)
	if primary == nil {
		return cfg, "", nil
	}
	if cfg, err := read(projectBackupFile); err == nil {
		return cfg, "پیکربندی اصلی پروژه در دسترس نبود. نسخهٔ پشتیبان بارگذاری شد.", nil
	}
	if errors.Is(primary, os.ErrNotExist) {
		if builtInBrand == "none" {
			return NewBlankConfig(), "", nil
		}
		return NewI2PConfig(), "", nil
	}
	if builtInBrand == "none" {
		return NewBlankConfig(), "پیکربندی پروژه قابل خواندن نبود. تنظیمات پیش‌فرض استودیو فعال شد.", nil
	}
	return NewI2PConfig(), "پیکربندی پروژه قابل خواندن نبود. تنظیمات پیش‌فرض فعال شد.", nil
}

func AtomicFile(target string, b []byte) error {
	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	temp, err := os.CreateTemp(dir, ".raya-*")
	if err != nil {
		return err
	}
	tempName := temp.Name()
	defer os.Remove(tempName)
	_, writeErr := temp.Write(b)
	syncErr := temp.Sync()
	closeErr := temp.Close()
	if err := errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	var renameErr error
	for _, backoff := range []time.Duration{0, 10 * time.Millisecond, 25 * time.Millisecond, 50 * time.Millisecond} {
		if backoff > 0 {
			time.Sleep(backoff)
		}
		renameErr = os.Rename(tempName, target)
		if renameErr == nil {
			return nil
		}
	}
	return renameErr
}

type ProjectMeta struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Description  string `json:"description,omitempty"`
	ProfileID    string `json:"profileId,omitempty"`
	BuiltInBrand string `json:"builtInBrand"`
	Archived     bool   `json:"archived,omitempty"`
	CreatedAt    string `json:"createdAt"`
	UpdatedAt    string `json:"updatedAt"`
	LastOpenedAt string `json:"lastOpenedAt,omitempty"`
}

type ProjectSummary struct {
	ProjectMeta
	ConfigVersion uint64 `json:"configVersion"`
	Active        bool   `json:"active"`
}

type Profile struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Description  string `json:"description,omitempty"`
	BuiltIn      bool   `json:"builtIn"`
	BuiltInBrand string `json:"builtInBrand"`
	CreatedAt    string `json:"createdAt,omitempty"`
	Config       Config `json:"config"`
}

type ProfileSummary struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Description  string `json:"description,omitempty"`
	BuiltIn      bool   `json:"builtIn"`
	BuiltInBrand string `json:"builtInBrand"`
	CreatedAt    string `json:"createdAt,omitempty"`
}

type StudioIndex struct {
	Version         int           `json:"version"`
	ActiveProjectID string        `json:"activeProjectId"`
	Projects        []ProjectMeta `json:"projects"`
	Profiles        []Profile     `json:"profiles"`
}

type Workspace struct {
	mu       sync.Mutex
	dir      string
	index    StudioIndex
	versions map[string]uint64
}

func nowISO() string {
	return time.Now().UTC().Format(time.RFC3339)
}

func newID(prefix string) string {
	var b [6]byte
	if _, err := rand.Read(b[:]); err != nil {
		return fmt.Sprintf("%s-%d", prefix, time.Now().UnixNano())
	}
	return prefix + "-" + hex.EncodeToString(b[:])
}

func validID(id string) bool {
	if len(id) == 0 || len(id) > 64 {
		return false
	}
	for i := 0; i < len(id); i++ {
		c := id[i]
		if !((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_') {
			return false
		}
	}
	return true
}

func OpenWorkspace(dir string) (*Workspace, string, error) {
	if err := os.MkdirAll(filepath.Join(dir, "assets"), 0700); err != nil {
		return nil, "", err
	}
	if err := os.MkdirAll(filepath.Join(dir, "projects"), 0700); err != nil {
		return nil, "", err
	}
	w := &Workspace{
		dir:      dir,
		versions: make(map[string]uint64),
	}

	readIndex := func(name string) (StudioIndex, error) {
		raw, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			return StudioIndex{}, err
		}
		var idx StudioIndex
		if err := json.Unmarshal(raw, &idx); err != nil {
			return StudioIndex{}, err
		}
		if idx.Version != 2 || len(idx.Projects) == 0 {
			return StudioIndex{}, errors.New("invalid studio index")
		}
		return idx, nil
	}

	warning := ""
	if idx, err := readIndex(studioIndexFile); err == nil {
		w.index = idx
	} else if idx, berr := readIndex(studioBackupFile); berr == nil {
		w.index = idx
		pruned := w.pruneMissingProjectDirsLocked()
		warning = "فهرست اصلی پروژه‌ها در دسترس نبود. نسخهٔ پشتیبان بارگذاری شد."
		if pruned > 0 {
			warning = "فهرست اصلی پروژه‌ها در دسترس نبود. نسخهٔ پشتیبان بارگذاری شد و ورودی‌های حذف‌شده پاک‌سازی شدند."
		}
	} else if errors.Is(err, os.ErrNotExist) {
		migWarn, merr := w.bootstrapOrMigrateV1()
		if merr != nil {
			return nil, "", merr
		}
		warning = migWarn
	} else {
		// Corrupted studio.json and no valid backup; attempt recovery from existing project dirs or fresh bootstrap.
		migWarn, merr := w.recoverOrBootstrap()
		if merr != nil {
			return nil, "", merr
		}
		warning = migWarn
	}

	w.normalizeIndex()
	for _, p := range w.index.Projects {
		w.versions[p.ID] = 1
	}
	return w, warning, nil
}

func (w *Workspace) pruneMissingProjectDirsLocked() int {
	if len(w.index.Projects) == 0 {
		return 0
	}
	kept := make([]ProjectMeta, 0, len(w.index.Projects))
	removed := 0
	for _, p := range w.index.Projects {
		if info, err := os.Stat(w.projectDir(p.ID)); err == nil && info.IsDir() {
			kept = append(kept, p)
		} else {
			removed++
		}
	}
	if removed == 0 || len(kept) == 0 {
		return 0
	}
	w.index.Projects = kept
	return removed
}

func (w *Workspace) normalizeIndex() {
	w.index.Version = 2
	w.index.Projects = NonNilSlice(w.index.Projects)
	w.index.Profiles = NonNilSlice(w.index.Profiles)
	if !slices.ContainsFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == w.index.ActiveProjectID }) && len(w.index.Projects) > 0 {
		w.index.ActiveProjectID = w.index.Projects[0].ID
	}
}

func (w *Workspace) bootstrapOrMigrateV1() (string, error) {
	v1Path := filepath.Join(w.dir, projectConfigFile)
	v1BackupPath := filepath.Join(w.dir, projectBackupFile)
	_, errPrimary := os.Stat(v1Path)
	_, errBackup := os.Stat(v1BackupPath)

	ts := nowISO()
	if errPrimary == nil || errBackup == nil {
		// Migrate legacy v1 config.json into projects/i2p-default.
		if raw, err := os.ReadFile(v1Path); err == nil {
			if _, statErr := os.Stat(filepath.Join(w.dir, v1BackupFile)); errors.Is(statErr, os.ErrNotExist) {
				if err := AtomicFile(filepath.Join(w.dir, v1BackupFile), raw); err != nil {
					return "", err
				}
			}
		}
		cfg, warning := ConfigStore{Dir: w.dir}.Load()
		if cfg.Brand.BuiltInBrand == "" {
			cfg.Brand.BuiltInBrand = "i2p"
		}
		projID := "i2p-default"
		if err := saveConfigAt(w.projectDir(projID), cfg); err != nil {
			return "", err
		}
		w.index = StudioIndex{
			Version:         2,
			ActiveProjectID: projID,
			Projects: []ProjectMeta{{
				ID:           projID,
				Name:         "جشنوارهٔ ایده تا محصول (I2P)",
				Description:  "منتقل‌شده از پیکربندی قبلی",
				ProfileID:    "i2p-festival",
				BuiltInBrand: cfg.Brand.BuiltInBrand,
				CreatedAt:    ts,
				UpdatedAt:    ts,
				LastOpenedAt: ts,
			}},
			Profiles: []Profile{},
		}
		return warning, w.saveIndexLocked()
	}

	// Fresh workspace: initialize with a clean Blank Studio project.
	projID := "default"
	cfg := NewBlankConfig()
	if err := saveConfigAt(w.projectDir(projID), cfg); err != nil {
		return "", err
	}
	w.index = StudioIndex{
		Version:         2,
		ActiveProjectID: projID,
		Projects: []ProjectMeta{{
			ID:           projID,
			Name:         "پروژهٔ پیش‌فرض",
			Description:  "استودیوی خالی آمادهٔ شخصی‌سازی",
			ProfileID:    "blank-studio",
			BuiltInBrand: "none",
			CreatedAt:    ts,
			UpdatedAt:    ts,
			LastOpenedAt: ts,
		}},
		Profiles: []Profile{},
	}
	return "", w.saveIndexLocked()
}

func (w *Workspace) recoverOrBootstrap() (string, error) {
	entries, _ := os.ReadDir(filepath.Join(w.dir, "projects"))
	ts := nowISO()
	var recovered []ProjectMeta
	for _, entry := range entries {
		if !entry.IsDir() || !validID(entry.Name()) {
			continue
		}
		id := entry.Name()
		cfg, _, err := loadConfigAt(w.projectDir(id), "")
		if err != nil {
			continue
		}
		brand := cfg.Brand.BuiltInBrand
		if brand == "" {
			brand = "none"
		}
		recovered = append(recovered, ProjectMeta{
			ID:           id,
			Name:         id,
			BuiltInBrand: brand,
			CreatedAt:    ts,
			UpdatedAt:    ts,
		})
	}
	if len(recovered) > 0 {
		w.index = StudioIndex{
			Version:         2,
			ActiveProjectID: recovered[0].ID,
			Projects:        recovered,
			Profiles:        []Profile{},
		}
		return "فهرست پروژه‌ها خراب بود و از پوشهٔ پروژه‌ها بازیابی شد.", w.saveIndexLocked()
	}
	warn, err := w.bootstrapOrMigrateV1()
	if err != nil {
		return "", err
	}
	if warn == "" {
		warn = "فهرست پروژه‌ها قابل خواندن نبود. پروژهٔ پیش‌فرض ایجاد شد."
	}
	return warn, nil
}

func (w *Workspace) saveIndexLocked() error {
	body, err := json.MarshalIndent(w.index, "", "  ")
	if err != nil {
		return err
	}
	target := filepath.Join(w.dir, studioIndexFile)
	if old, err := os.ReadFile(target); err == nil {
		var tmp StudioIndex
		if json.Unmarshal(old, &tmp) == nil && tmp.Version == 2 {
			if err := AtomicFile(filepath.Join(w.dir, studioBackupFile), old); err != nil {
				return err
			}
		}
	}
	return AtomicFile(target, body)
}

func (w *Workspace) projectDir(id string) string {
	return filepath.Join(w.dir, "projects", id)
}

func (w *Workspace) Dir() string {
	return w.dir
}

func (w *Workspace) IndexSnapshot() (string, []ProjectSummary, []ProfileSummary) {
	w.mu.Lock()
	defer w.mu.Unlock()
	projects := make([]ProjectSummary, 0, len(w.index.Projects))
	for _, p := range w.index.Projects {
		ver := w.versions[p.ID]
		if ver == 0 {
			ver = 1
		}
		projects = append(projects, ProjectSummary{
			ProjectMeta:   p,
			ConfigVersion: ver,
			Active:        p.ID == w.index.ActiveProjectID,
		})
	}
	builtIns := BuiltInProfiles()
	profiles := make([]ProfileSummary, 0, len(builtIns)+len(w.index.Profiles))
	for _, prof := range builtIns {
		profiles = append(profiles, ProfileSummary{
			ID: prof.ID, Name: prof.Name, Description: prof.Description,
			BuiltIn: true, BuiltInBrand: prof.BuiltInBrand,
		})
	}
	for _, prof := range w.index.Profiles {
		profiles = append(profiles, ProfileSummary{
			ID: prof.ID, Name: prof.Name, Description: prof.Description,
			BuiltIn: false, BuiltInBrand: prof.BuiltInBrand, CreatedAt: prof.CreatedAt,
		})
	}
	return w.index.ActiveProjectID, projects, profiles
}

func (w *Workspace) ActiveProject() (ProjectMeta, Config, uint64, string, error) {
	w.mu.Lock()
	activeID := w.index.ActiveProjectID
	w.mu.Unlock()
	return w.GetProject(activeID)
}

func (w *Workspace) GetProject(id string) (ProjectMeta, Config, uint64, string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return ProjectMeta{}, Config{}, 0, "", ErrProjectNotFound
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return ProjectMeta{}, Config{}, 0, "", ErrProjectNotFound
	}
	meta := w.index.Projects[idx]
	cfg, warn, err := loadConfigAt(w.projectDir(id), meta.BuiltInBrand)
	if err != nil {
		return ProjectMeta{}, Config{}, 0, "", err
	}
	ver := w.versions[id]
	if ver == 0 {
		ver = 1
		w.versions[id] = 1
	}
	return meta, cfg.Clone(), ver, warn, nil
}

func (w *Workspace) findProfileLocked(profileID string) (Profile, bool) {
	for _, prof := range BuiltInProfiles() {
		if prof.ID == profileID {
			return prof, true
		}
	}
	for _, prof := range w.index.Profiles {
		if prof.ID == profileID {
			return prof, true
		}
	}
	return Profile{}, false
}

func (w *Workspace) CreateProject(name, description, profileID string) (ProjectMeta, Config, uint64, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	name = strings.TrimSpace(name)
	if name == "" || len(name) > 120 {
		return ProjectMeta{}, Config{}, 0, errors.New("نام پروژه باید بین ۱ تا ۱۲۰ نویسه باشد.")
	}
	if profileID == "" {
		profileID = "blank-studio"
	}
	prof, ok := w.findProfileLocked(profileID)
	if !ok {
		return ProjectMeta{}, Config{}, 0, ErrProfileNotFound
	}
	cfg := prof.Config.Clone()
	if cfg.Brand.BuiltInBrand == "" {
		cfg.Brand.BuiltInBrand = prof.BuiltInBrand
	}
	if cfg.Brand.BuiltInBrand == "" {
		cfg.Brand.BuiltInBrand = "none"
	}
	id := newID("proj")
	if err := saveConfigAt(w.projectDir(id), cfg); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	ts := nowISO()
	meta := ProjectMeta{
		ID:           id,
		Name:         name,
		Description:  strings.TrimSpace(description),
		ProfileID:    prof.ID,
		BuiltInBrand: cfg.Brand.BuiltInBrand,
		CreatedAt:    ts,
		UpdatedAt:    ts,
		LastOpenedAt: ts,
	}
	w.index.Projects = append(w.index.Projects, meta)
	w.versions[id] = 1
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	return meta, cfg.Clone(), 1, nil
}

func (w *Workspace) SaveProjectConfig(id string, expectedVersion uint64, name *string, cfg Config) (ProjectMeta, uint64, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return ProjectMeta{}, 0, ErrProjectNotFound
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return ProjectMeta{}, 0, ErrProjectNotFound
	}
	curVer := w.versions[id]
	if curVer == 0 {
		curVer = 1
	}
	if expectedVersion != 0 && expectedVersion != curVer {
		return ProjectMeta{}, 0, ErrVersionConflict
	}
	if err := cfg.Validate(); err != nil {
		return ProjectMeta{}, 0, err
	}
	if err := saveConfigAt(w.projectDir(id), cfg); err != nil {
		return ProjectMeta{}, 0, err
	}
	meta := &w.index.Projects[idx]
	if name != nil {
		trimmed := strings.TrimSpace(*name)
		if trimmed == "" || len(trimmed) > 120 {
			return ProjectMeta{}, 0, errors.New("نام پروژه معتبر نیست.")
		}
		meta.Name = trimmed
	}
	if cfg.Brand.BuiltInBrand != "" {
		meta.BuiltInBrand = cfg.Brand.BuiltInBrand
	}
	meta.UpdatedAt = nowISO()
	nextVer := curVer + 1
	w.versions[id] = nextVer
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, 0, err
	}
	return *meta, nextVer, nil
}

func (w *Workspace) PatchProject(id string, name, description *string, archived *bool, touchOpened bool) (ProjectMeta, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return ProjectMeta{}, ErrProjectNotFound
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return ProjectMeta{}, ErrProjectNotFound
	}
	meta := &w.index.Projects[idx]
	if name != nil {
		trimmed := strings.TrimSpace(*name)
		if trimmed == "" || len(trimmed) > 120 {
			return ProjectMeta{}, errors.New("نام پروژه باید بین ۱ تا ۱۲۰ نویسه باشد.")
		}
		meta.Name = trimmed
	}
	if description != nil {
		desc := strings.TrimSpace(*description)
		if len(desc) > 400 {
			return ProjectMeta{}, errors.New("توضیحات پروژه بیش از حد طولانی است.")
		}
		meta.Description = desc
	}
	if archived != nil {
		if *archived && id == w.index.ActiveProjectID {
			return ProjectMeta{}, errors.New("پروژهٔ فعال پخش را نمی‌توان بایگانی کرد.")
		}
		meta.Archived = *archived
	}
	ts := nowISO()
	if touchOpened {
		meta.LastOpenedAt = ts
	} else {
		meta.UpdatedAt = ts
	}
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, err
	}
	return *meta, nil
}

func (w *Workspace) SetActiveProject(id string) (ProjectMeta, Config, uint64, string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return ProjectMeta{}, Config{}, 0, "", ErrProjectNotFound
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return ProjectMeta{}, Config{}, 0, "", ErrProjectNotFound
	}
	meta := &w.index.Projects[idx]
	cfg, warn, err := loadConfigAt(w.projectDir(id), meta.BuiltInBrand)
	if err != nil {
		return ProjectMeta{}, Config{}, 0, "", err
	}
	meta.Archived = false
	meta.LastOpenedAt = nowISO()
	w.index.ActiveProjectID = id
	ver := w.versions[id]
	if ver == 0 {
		ver = 1
		w.versions[id] = 1
	}
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, Config{}, 0, "", err
	}
	return *meta, cfg.Clone(), ver, warn, nil
}

func (w *Workspace) DuplicateProject(id, newName string) (ProjectMeta, Config, uint64, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return ProjectMeta{}, Config{}, 0, ErrProjectNotFound
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return ProjectMeta{}, Config{}, 0, ErrProjectNotFound
	}
	src := w.index.Projects[idx]
	cfg, _, err := loadConfigAt(w.projectDir(id), src.BuiltInBrand)
	if err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	name := strings.TrimSpace(newName)
	if name == "" {
		name = src.Name + " (کپی)"
	}
	if len(name) > 120 {
		name = name[:120]
	}
	dstID := newID("proj")
	if err := saveConfigAt(w.projectDir(dstID), cfg); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	ts := nowISO()
	meta := ProjectMeta{
		ID:           dstID,
		Name:         name,
		Description:  src.Description,
		ProfileID:    src.ProfileID,
		BuiltInBrand: src.BuiltInBrand,
		CreatedAt:    ts,
		UpdatedAt:    ts,
		LastOpenedAt: ts,
	}
	w.index.Projects = append(w.index.Projects, meta)
	w.versions[dstID] = 1
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	return meta, cfg.Clone(), 1, nil
}

func (w *Workspace) DeleteProject(id string) ([]string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !validID(id) {
		return nil, ErrProjectNotFound
	}
	if id == w.index.ActiveProjectID {
		return nil, ErrDeleteActive
	}
	if len(w.index.Projects) <= 1 {
		return nil, ErrDeleteLast
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == id })
	if idx < 0 {
		return nil, ErrProjectNotFound
	}
	w.index.Projects = append(w.index.Projects[:idx], w.index.Projects[idx+1:]...)
	delete(w.versions, id)
	if err := w.saveIndexLocked(); err != nil {
		return nil, err
	}
	_ = os.RemoveAll(w.projectDir(id))
	// Refresh backup index so a later primary corruption never resurrects the deleted project.
	if body, err := json.MarshalIndent(w.index, "", "  "); err == nil {
		_ = AtomicFile(filepath.Join(w.dir, studioBackupFile), body)
	}
	return w.gcUnusedAssetsLocked()
}

func (w *Workspace) CreateProfile(projectID, name, description string) (ProfileSummary, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	name = strings.TrimSpace(name)
	if name == "" || len(name) > 120 {
		return ProfileSummary{}, errors.New("نام الگو باید بین ۱ تا ۱۲۰ نویسه باشد.")
	}
	idx := slices.IndexFunc(w.index.Projects, func(p ProjectMeta) bool { return p.ID == projectID })
	if idx < 0 {
		return ProfileSummary{}, ErrProjectNotFound
	}
	src := w.index.Projects[idx]
	cfg, _, err := loadConfigAt(w.projectDir(projectID), src.BuiltInBrand)
	if err != nil {
		return ProfileSummary{}, err
	}
	prof := Profile{
		ID:           newID("prof"),
		Name:         name,
		Description:  strings.TrimSpace(description),
		BuiltIn:      false,
		BuiltInBrand: cfg.Brand.BuiltInBrand,
		CreatedAt:    nowISO(),
		Config:       cfg.Clone(),
	}
	w.index.Profiles = append(w.index.Profiles, prof)
	if err := w.saveIndexLocked(); err != nil {
		return ProfileSummary{}, err
	}
	return ProfileSummary{
		ID: prof.ID, Name: prof.Name, Description: prof.Description,
		BuiltIn: false, BuiltInBrand: prof.BuiltInBrand, CreatedAt: prof.CreatedAt,
	}, nil
}

func (w *Workspace) DeleteProfile(id string) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	for _, builtIn := range BuiltInProfiles() {
		if builtIn.ID == id {
			return ErrDeleteBuiltIn
		}
	}
	idx := slices.IndexFunc(w.index.Profiles, func(p Profile) bool { return p.ID == id })
	if idx < 0 {
		return ErrProfileNotFound
	}
	w.index.Profiles = append(w.index.Profiles[:idx], w.index.Profiles[idx+1:]...)
	if err := w.saveIndexLocked(); err != nil {
		return err
	}
	_, _ = w.gcUnusedAssetsLocked()
	return nil
}

func (w *Workspace) SaveAsset(ext string, data []byte) (string, error) {
	sum := sha256.Sum256(data)
	name := hex.EncodeToString(sum[:12]) + ext
	target := filepath.Join(w.dir, "assets", name)
	if _, err := os.Stat(target); err != nil {
		if err := AtomicFile(target, data); err != nil {
			return "", err
		}
	}
	return name, nil
}

type ManagedAssetInfo struct {
	Name         string   `json:"name"`
	Ext          string   `json:"ext"`
	SizeBytes    int64    `json:"sizeBytes"`
	ModTime      string   `json:"modTime"`
	ReferencedBy []string `json:"referencedBy"`
}

// ListAssets returns all managed content-addressed files in data/assets/ with referencing project IDs.
func (w *Workspace) ListAssets() ([]ManagedAssetInfo, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	refs := make(map[string][]string)
	for _, p := range w.index.Projects {
		if cfg, _, err := loadConfigAt(w.projectDir(p.ID), p.BuiltInBrand); err == nil {
			for _, a := range CollectReferencedAssets(cfg) {
				refs[a] = append(refs[a], p.ID)
			}
		}
	}
	for _, prof := range w.index.Profiles {
		for _, a := range CollectReferencedAssets(prof.Config) {
			refs[a] = append(refs[a], "profile:"+prof.ID)
		}
	}
	assetsDir := filepath.Join(w.dir, "assets")
	entries, err := os.ReadDir(assetsDir)
	if err != nil {
		if os.IsNotExist(err) {
			return []ManagedAssetInfo{}, nil
		}
		return nil, err
	}
	out := make([]ManagedAssetInfo, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() || !AssetName.MatchString(entry.Name()) {
			continue
		}
		info, err := entry.Info()
		if err != nil {
			continue
		}
		out = append(out, ManagedAssetInfo{
			Name:         entry.Name(),
			Ext:          strings.ToLower(filepath.Ext(entry.Name())),
			SizeBytes:    info.Size(),
			ModTime:      info.ModTime().UTC().Format(time.RFC3339),
			ReferencedBy: NonNilSlice(refs[entry.Name()]),
		})
	}
	return out, nil
}

// ErrAssetInUse is returned when attempting to delete an asset still referenced by a project or profile.
var ErrAssetInUse = errors.New("این فایل هنوز در یک پروژه یا الگو استفاده می‌شود.")

// DeleteAsset removes an unreferenced managed asset from data/assets/.
func (w *Workspace) DeleteAsset(name string) error {
	if !AssetName.MatchString(name) {
		return errors.New("invalid asset name")
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	for _, p := range w.index.Projects {
		if cfg, _, err := loadConfigAt(w.projectDir(p.ID), p.BuiltInBrand); err == nil {
			if slices.Contains(CollectReferencedAssets(cfg), name) {
				return ErrAssetInUse
			}
		}
	}
	for _, prof := range w.index.Profiles {
		if slices.Contains(CollectReferencedAssets(prof.Config), name) {
			return ErrAssetInUse
		}
	}
	target := filepath.Join(w.dir, "assets", name)
	if err := os.Remove(target); err != nil {
		return err
	}
	return nil
}

func (w *Workspace) AssetPath(name string) (string, bool) {
	if !AssetName.MatchString(name) {
		return "", false
	}
	return filepath.Join(w.dir, "assets", name), true
}

func CollectReferencedAssets(cfg Config) []string {
	seen := make(map[string]struct{})
	add := func(v string) {
		if AssetName.MatchString(v) {
			seen[v] = struct{}{}
		}
	}
	add(cfg.Brand.Logo)
	add(cfg.Brand.UniversityLogo)
	add(cfg.Brand.Font)
	add(cfg.Presenter.Logo)
	for _, g := range cfg.Guests {
		add(g.Logo)
	}
	for _, sp := range cfg.Sponsors {
		add(sp.Asset)
	}
	add(cfg.Countdown.Background)
	add(cfg.Countdown.Look.Font)
	for _, sl := range cfg.Slates {
		add(sl.Background)
		add(sl.Look.Font)
		if sl.Promo != nil {
			add(sl.Promo.Portrait)
		}
	}
	out := make([]string, 0, len(seen))
	for k := range seen {
		out = append(out, k)
	}
	slices.Sort(out)
	return out
}

func remapConfigAssets(cfg *Config, mapping map[string]string) {
	if len(mapping) == 0 {
		return
	}
	remap := func(v *string) {
		if next, ok := mapping[*v]; ok {
			*v = next
		}
	}
	remap(&cfg.Brand.Logo)
	remap(&cfg.Brand.UniversityLogo)
	remap(&cfg.Brand.Font)
	remap(&cfg.Presenter.Logo)
	for i := range cfg.Guests {
		remap(&cfg.Guests[i].Logo)
	}
	for i := range cfg.Sponsors {
		remap(&cfg.Sponsors[i].Asset)
	}
	remap(&cfg.Countdown.Background)
	remap(&cfg.Countdown.Look.Font)
	for i := range cfg.Slates {
		remap(&cfg.Slates[i].Background)
		remap(&cfg.Slates[i].Look.Font)
		if cfg.Slates[i].Promo != nil {
			remap(&cfg.Slates[i].Promo.Portrait)
		}
	}
}

func (w *Workspace) GCUnusedAssets() ([]string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.gcUnusedAssetsLocked()
}

func (w *Workspace) gcUnusedAssetsLocked() ([]string, error) {
	referenced := make(map[string]struct{})
	collect := func(cfg Config) {
		for _, a := range CollectReferencedAssets(cfg) {
			referenced[a] = struct{}{}
		}
	}
	for _, p := range w.index.Projects {
		if cfg, _, err := loadConfigAt(w.projectDir(p.ID), p.BuiltInBrand); err == nil {
			collect(cfg)
		}
	}
	for _, prof := range w.index.Profiles {
		collect(prof.Config)
	}
	assetsDir := filepath.Join(w.dir, "assets")
	entries, err := os.ReadDir(assetsDir)
	if err != nil {
		return nil, err
	}
	var removed []string
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !AssetName.MatchString(name) {
			continue
		}
		if _, keep := referenced[name]; !keep {
			if os.Remove(filepath.Join(assetsDir, name)) == nil {
				removed = append(removed, name)
			}
		}
	}
	return removed, nil
}

type ProjectBundle struct {
	Version int         `json:"version"`
	Meta    ProjectMeta `json:"meta"`
	Config  Config      `json:"config"`
}

func (w *Workspace) ExportProjectJSON(id string) ([]byte, ProjectMeta, error) {
	meta, cfg, _, _, err := w.GetProject(id)
	if err != nil {
		return nil, ProjectMeta{}, err
	}
	bundle := ProjectBundle{Version: 2, Meta: meta, Config: cfg}
	data, err := json.MarshalIndent(bundle, "", "  ")
	if err != nil {
		return nil, ProjectMeta{}, err
	}
	return data, meta, nil
}

func (w *Workspace) ExportProjectZIP(id string) ([]byte, ProjectMeta, error) {
	meta, cfg, _, _, err := w.GetProject(id)
	if err != nil {
		return nil, ProjectMeta{}, err
	}
	bundleJSON, err := json.MarshalIndent(ProjectBundle{Version: 2, Meta: meta, Config: cfg}, "", "  ")
	if err != nil {
		return nil, ProjectMeta{}, err
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	pw, err := zw.Create("project.json")
	if err != nil {
		return nil, ProjectMeta{}, err
	}
	if _, err := pw.Write(bundleJSON); err != nil {
		return nil, ProjectMeta{}, err
	}
	for _, asset := range CollectReferencedAssets(cfg) {
		p, ok := w.AssetPath(asset)
		if !ok {
			continue
		}
		raw, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		aw, err := zw.Create("assets/" + asset)
		if err != nil {
			return nil, ProjectMeta{}, err
		}
		if _, err := aw.Write(raw); err != nil {
			return nil, ProjectMeta{}, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, ProjectMeta{}, err
	}
	return buf.Bytes(), meta, nil
}

func parseImportedProjectJSON(fallbackName string, body []byte) (string, string, Config, error) {
	if len(body) > MaxConfigBytes {
		return "", "", Config{}, errors.New("اندازهٔ فایل تنظیمات پروژه بیش از حد مجاز است.")
	}
	var probe struct {
		Version int             `json:"version"`
		Meta    *ProjectMeta    `json:"meta"`
		Config  json.RawMessage `json:"config"`
	}
	if err := json.Unmarshal(body, &probe); err != nil {
		return "", "", Config{}, ErrInvalidImport
	}
	if probe.Version == 2 && len(probe.Config) > 0 {
		brandHint := ""
		if probe.Meta != nil {
			brandHint = probe.Meta.BuiltInBrand
		}
		cfg, err := DecodeConfigWithBrand(probe.Config, brandHint)
		if err != nil {
			return "", "", Config{}, err
		}
		name := strings.TrimSpace(fallbackName)
		desc := ""
		if probe.Meta != nil {
			if name == "" {
				name = strings.TrimSpace(probe.Meta.Name)
			}
			desc = strings.TrimSpace(probe.Meta.Description)
		}
		if name == "" {
			name = "پروژهٔ واردشده"
		}
		return name, desc, cfg, nil
	}
	if probe.Version == 1 {
		cfg, err := DecodeConfig(body)
		if err != nil {
			return "", "", Config{}, err
		}
		name := strings.TrimSpace(fallbackName)
		if name == "" {
			name = "پروژهٔ واردشده"
		}
		return name, "", cfg, nil
	}
	return "", "", Config{}, ErrInvalidImport
}

func (w *Workspace) ImportProjectJSON(name string, body []byte) (ProjectMeta, Config, uint64, error) {
	resolvedName, desc, cfg, err := parseImportedProjectJSON(name, body)
	if err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	return w.insertImportedProject(resolvedName, desc, cfg)
}

func (w *Workspace) ImportProjectZIP(name string, body []byte, validateMedia func(ext string, data []byte) bool) (ProjectMeta, Config, uint64, error) {
	if len(body) > MaxZipBytes {
		return ProjectMeta{}, Config{}, 0, errors.New("بستهٔ ZIP بیش از سقف ۶۴ مگابایت است.")
	}
	zr, err := zip.NewReader(bytes.NewReader(body), int64(len(body)))
	if err != nil {
		return ProjectMeta{}, Config{}, 0, ErrInvalidImport
	}
	if len(zr.File) > MaxZipEntries {
		return ProjectMeta{}, Config{}, 0, ErrInvalidImport
	}

	var projectJSON []byte
	pendingAssets := make(map[string][]byte)
	var totalUnpacked int64

	for _, f := range zr.File {
		if f.FileInfo().IsDir() {
			continue
		}
		cleaned := path.Clean(strings.ReplaceAll(f.Name, "\\", "/"))
		if strings.HasPrefix(cleaned, "/") || strings.HasPrefix(cleaned, "..") || strings.Contains(cleaned, "/../") {
			return ProjectMeta{}, Config{}, 0, errors.New("مسیر غیرمجاز در فایل ZIP.")
		}
		limit := int64(MaxAssetBytes)
		if cleaned == "project.json" {
			limit = MaxConfigBytes
		} else if !strings.HasPrefix(cleaned, "assets/") || !AssetName.MatchString(strings.TrimPrefix(cleaned, "assets/")) {
			return ProjectMeta{}, Config{}, 0, errors.New("فایل غیرمنتظره در بستهٔ پروژه.")
		}
		rc, err := f.Open()
		if err != nil {
			return ProjectMeta{}, Config{}, 0, ErrInvalidImport
		}
		data, err := io.ReadAll(io.LimitReader(rc, limit+1))
		rc.Close()
		if err != nil || int64(len(data)) > limit {
			return ProjectMeta{}, Config{}, 0, errors.New("اندازهٔ یکی از فایل‌های بسته بیش از حد مجاز است.")
		}
		totalUnpacked += int64(len(data))
		if totalUnpacked > MaxZipBytes {
			return ProjectMeta{}, Config{}, 0, errors.New("حجم کل بسته پس از استخراج بیش از حد مجاز است.")
		}
		if cleaned == "project.json" {
			projectJSON = data
		} else {
			assetName := strings.TrimPrefix(cleaned, "assets/")
			ext := strings.ToLower(path.Ext(assetName))
			if validateMedia != nil && !validateMedia(ext, data) {
				return ProjectMeta{}, Config{}, 0, errors.New("فایل رسانهٔ نامعتبر در بستهٔ پروژه.")
			}
			pendingAssets[assetName] = data
		}
	}
	if len(projectJSON) == 0 {
		return ProjectMeta{}, Config{}, 0, errors.New("فایل project.json در بسته یافت نشد.")
	}
	resolvedName, desc, cfg, err := parseImportedProjectJSON(name, projectJSON)
	if err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}

	remap := make(map[string]string)
	for origName, data := range pendingAssets {
		ext := strings.ToLower(path.Ext(origName))
		savedName, err := w.SaveAsset(ext, data)
		if err != nil {
			return ProjectMeta{}, Config{}, 0, err
		}
		if savedName != origName {
			remap[origName] = savedName
		}
	}
	remapConfigAssets(&cfg, remap)
	return w.insertImportedProject(resolvedName, desc, cfg)
}

func (w *Workspace) insertImportedProject(name, description string, cfg Config) (ProjectMeta, Config, uint64, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(name) > 120 {
		name = name[:120]
	}
	id := newID("proj")
	if err := saveConfigAt(w.projectDir(id), cfg); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	ts := nowISO()
	brand := cfg.Brand.BuiltInBrand
	if brand == "" {
		brand = "none"
	}
	meta := ProjectMeta{
		ID:           id,
		Name:         name,
		Description:  description,
		BuiltInBrand: brand,
		CreatedAt:    ts,
		UpdatedAt:    ts,
		LastOpenedAt: ts,
	}
	w.index.Projects = append(w.index.Projects, meta)
	w.versions[id] = 1
	if err := w.saveIndexLocked(); err != nil {
		return ProjectMeta{}, Config{}, 0, err
	}
	return meta, cfg.Clone(), 1, nil
}

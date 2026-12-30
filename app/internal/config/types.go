package config

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	MaxConfigBytes      = 1 << 20
	MaxCountdownSeconds = 30 * 24 * 60 * 60
)

var (
	GraphicKinds    = []string{"lower", "social", "event", "university", "sponsor", "countdown", "ticker", "message", "qr", "segment", "screen", "results"}
	LayoutAnchors   = []string{"top-left", "top-center", "top-right", "middle-left", "center", "middle-right", "bottom-left", "bottom-center", "bottom-right"}
	BroadcastThemes = []string{"dark", "light", "event", "atmosphere"}
	SlateMoods      = []string{"soon", "interval", "technical", "ending", "thanks", "break", "apology", "results-teaser"}
	MessageModes    = []string{"bar", "crawl", "highlight", "popup"}

	HexColor    = regexp.MustCompile("^#[a-fA-F0-9]{6}$")
	AssetName   = regexp.MustCompile("^[0-9a-f]{24}\\.(png|jpg|webp|svg|woff2|ttf|otf)$")
	ResultKeyRe = regexp.MustCompile("^[a-zA-Z0-9_-]{1,32}$")
)

type Guest struct {
	Name         string `json:"name"`
	Title        string `json:"title"`
	Organization string `json:"organization"`
	Category     string `json:"category"`
	Logo         string `json:"logo"`
}

type Link struct {
	Platform string `json:"platform"`
	Label    string `json:"label"`
	Value    string `json:"value"`
}

type Sponsor struct {
	Name    string  `json:"name"`
	Asset   string  `json:"asset"`
	Enabled bool    `json:"enabled"`
	Opacity float64 `json:"opacity,omitempty"`
}

// Placement locates an anchor on the 1920 x 1080 design canvas.
type Placement struct {
	X      int     `json:"x"`
	Y      int     `json:"y"`
	Scale  float64 `json:"scale"`
	Anchor string  `json:"anchor"`
}

func (p Placement) Valid() bool {
	return p.X >= 0 && p.X <= 1920 && p.Y >= 0 && p.Y <= 1080 &&
		p.Scale >= .4 && p.Scale <= 2 && slices.Contains(LayoutAnchors, p.Anchor)
}

func (p *Placement) Clone() *Placement {
	if p == nil {
		return nil
	}
	cp := *p
	return &cp
}

type SceneMark struct {
	Layout  *Placement `json:"layout,omitempty"`
	Opacity *float64   `json:"opacity,omitempty"`
}

func (m SceneMark) Clone() SceneMark {
	cp := SceneMark{Layout: m.Layout.Clone()}
	if m.Opacity != nil {
		v := *m.Opacity
		cp.Opacity = &v
	}
	return cp
}

type SceneLook struct {
	BackgroundColor string    `json:"backgroundColor,omitempty"`
	AccentColor     string    `json:"accentColor,omitempty"`
	Intensity       *float64  `json:"intensity,omitempty"`
	Particles       *int      `json:"particles,omitempty"`
	Font            string    `json:"font,omitempty"`
	TitleSize       int       `json:"titleSize,omitempty"`
	Enter           *int      `json:"enter,omitempty"`
	Exit            *int      `json:"exit,omitempty"`
	LogoVariant     string    `json:"logoVariant,omitempty"`
	LogoSpacing     *int      `json:"logoSpacing,omitempty"`
	University      *bool     `json:"university,omitempty"`
	EventMark       SceneMark `json:"eventMark"`
	UniversityMark  SceneMark `json:"universityMark"`
}

func clonePtr[T any](p *T) *T {
	if p == nil {
		return nil
	}
	v := *p
	return &v
}

func (l SceneLook) Clone() SceneLook {
	cp := l
	cp.Intensity = clonePtr(l.Intensity)
	cp.Particles = clonePtr(l.Particles)
	cp.Enter = clonePtr(l.Enter)
	cp.Exit = clonePtr(l.Exit)
	cp.LogoSpacing = clonePtr(l.LogoSpacing)
	cp.University = clonePtr(l.University)
	cp.EventMark = l.EventMark.Clone()
	cp.UniversityMark = l.UniversityMark.Clone()
	return cp
}

func (l SceneLook) Valid() bool {
	for _, color := range []string{l.BackgroundColor, l.AccentColor} {
		if color != "" && !HexColor.MatchString(color) {
			return false
		}
	}
	for _, mark := range []SceneMark{l.EventMark, l.UniversityMark} {
		if (mark.Layout != nil && !mark.Layout.Valid()) ||
			(mark.Opacity != nil && (*mark.Opacity < .1 || *mark.Opacity > 1)) {
			return false
		}
	}
	for _, duration := range []*int{l.Enter, l.Exit} {
		if duration != nil && (*duration < 0 || *duration > 3000) {
			return false
		}
	}
	return LogoVariantValid(l.LogoVariant) && (l.LogoSpacing == nil || *l.LogoSpacing >= 0 && *l.LogoSpacing <= 130) && ValidAsset(l.Font) &&
		(l.TitleSize == 0 || l.TitleSize >= 44 && l.TitleSize <= 120) &&
		(l.Intensity == nil || *l.Intensity >= 0 && *l.Intensity <= 1) &&
		(l.Particles == nil || *l.Particles >= 0 && *l.Particles <= 8)
}

type Style struct {
	Position string  `json:"position"`
	Scale    float64 `json:"scale"`
	FontSize int     `json:"fontSize"`
	Hold     int     `json:"hold"`
	Enter    int     `json:"enter"`
	Exit     int     `json:"exit"`
	Color    string  `json:"color"`
}

type Branding struct {
	BuiltInBrand      string  `json:"builtInBrand,omitempty"`
	Locale            string  `json:"locale,omitempty"`
	OrgLabel          string  `json:"orgLabel,omitempty"`
	ThanksEyebrow     string  `json:"thanksEyebrow,omitempty"`
	Navy              string  `json:"navy"`
	Orange            string  `json:"orange"`
	White             string  `json:"white"`
	Ink               string  `json:"ink"`
	Font              string  `json:"font"`
	LogoVariant       string  `json:"logoVariant,omitempty"`
	Logo              string  `json:"logo"`
	Safe              int     `json:"safe"`
	Opacity           float64 `json:"opacity"`
	Animate           bool    `json:"animate"`
	UniversityLogo    string  `json:"universityLogo,omitempty"`
	UniversityOpacity float64 `json:"universityOpacity,omitempty"`
	UniversityScale   float64 `json:"universityScale,omitempty"`
}

type CountdownConfig struct {
	Heading    string    `json:"heading"`
	Subtitle   string    `json:"subtitle"`
	Target     string    `json:"target"`
	Seconds    int       `json:"seconds"`
	Mode       string    `json:"mode"`
	Fullscreen bool      `json:"fullscreen"`
	AutoHide   bool      `json:"autoHide"`
	Theme      string    `json:"theme,omitempty"`
	Background string    `json:"background,omitempty"`
	Logo       bool      `json:"logo"`
	Still      bool      `json:"still,omitempty"`
	Look       SceneLook `json:"look"`
}

type TickerConfig struct {
	Messages []string `json:"messages"`
	Scroll   bool     `json:"scroll"`
	Speed    int      `json:"speed"`
}

type QRConfig struct {
	URL   string `json:"url"`
	Title string `json:"title"`
	Size  int    `json:"size"`
}

type Promo struct {
	Format      string   `json:"format,omitempty"`
	Speaker     string   `json:"speaker,omitempty"`
	Role        string   `json:"role,omitempty"`
	Portrait    string   `json:"portrait,omitempty"`
	Cutout      bool     `json:"cutout,omitempty"`
	OrgLabel    string   `json:"orgLabel,omitempty"`
	Date        string   `json:"date,omitempty"`
	Time        string   `json:"time,omitempty"`
	Venue       string   `json:"venue,omitempty"`
	URL         string   `json:"url,omitempty"`
	QR          string   `json:"qr,omitempty"`
	Highlights  []string `json:"highlights,omitempty"`
	Description string   `json:"description,omitempty"`
}

func (p *Promo) Clone() *Promo {
	if p == nil {
		return nil
	}
	cp := *p
	cp.Highlights = slices.Clone(p.Highlights)
	return &cp
}

func (p Promo) Valid() bool {
	if !slices.Contains([]string{"", "workshop", "webinar"}, p.Format) ||
		(!slices.Contains([]string{SamplePortrait, KashefPortrait, ZenouziPortrait}, p.Portrait) && !ValidAsset(p.Portrait)) ||
		len(p.Speaker) > 160 || len(p.Role) > 260 || len(p.OrgLabel) > 160 || len(p.Date) > 90 || len(p.Time) > 50 ||
		len(p.Venue) > 130 || len(p.Description) > 330 || len(p.Highlights) > 3 ||
		(p.URL != "" && !HTTPURL(p.URL)) || (p.QR != "" && (!HTTPURL(p.QR) || len(p.QR) > 500)) {
		return false
	}
	for _, line := range p.Highlights {
		if len(line) > 140 {
			return false
		}
	}
	return true
}

type Slate struct {
	Promo         *Promo     `json:"promo,omitempty"`
	Heading       string     `json:"heading"`
	Subtitle      string     `json:"subtitle"`
	Background    string     `json:"background"`
	Logo          bool       `json:"logo"`
	Countdown     bool       `json:"countdown"`
	Theme         string     `json:"theme,omitempty"`
	Mood          string     `json:"mood,omitempty"`
	Still         bool       `json:"still,omitempty"`
	Layout        *Placement `json:"layout,omitempty"`
	Look          SceneLook  `json:"look"`
	ReturnSeconds int        `json:"returnSeconds,omitempty"`
}

func (s Slate) Clone() Slate {
	cp := s
	cp.Promo = s.Promo.Clone()
	cp.Layout = s.Layout.Clone()
	cp.Look = s.Look.Clone()
	return cp
}

type Message struct {
	Name     string `json:"name"`
	Category string `json:"category"`
	Text     string `json:"text"`
	Mode     string `json:"mode"`
	Theme    string `json:"theme"`
	Label    string `json:"label"`
	Icon     string `json:"icon"`
	Lines    int    `json:"lines"`
	Hold     int    `json:"hold"`
	Speed    int    `json:"speed"`
}

func (m Message) Valid() bool {
	return strings.TrimSpace(m.Text) != "" && utf8.RuneCountInString(m.Text) <= 600 &&
		utf8.RuneCountInString(m.Name) <= 70 && utf8.RuneCountInString(m.Category) <= 40 &&
		utf8.RuneCountInString(m.Label) <= 36 && slices.Contains(MessageModes, m.Mode) &&
		slices.Contains([]string{"light", "dark", "event"}, m.Theme) &&
		slices.Contains([]string{"", "info", "website", "instagram", "telegram", "qr"}, m.Icon) &&
		m.Lines >= 1 && m.Lines <= 6 && m.Hold >= 0 && m.Hold <= 600 && m.Speed >= 40 && m.Speed <= 300
}

type MessageLook struct {
	Face    string  `json:"face,omitempty"`
	Motion  string  `json:"motion,omitempty"`
	Palette string  `json:"palette,omitempty"`
	Width   int     `json:"width"`
	Padding int     `json:"padding"`
	Margin  int     `json:"margin"`
	Radius  int     `json:"radius"`
	Font    int     `json:"font"`
	Opacity float64 `json:"opacity"`
	Accent  string  `json:"accent"`
	Align   string  `json:"align"`
	Border  string  `json:"border"`
}

func (l MessageLook) Valid() bool {
	return slices.Contains([]string{"", "vazir", "noto", "yekan"}, l.Face) && slices.Contains([]string{"", "rise", "wipe", "soft", "slide"}, l.Motion) && slices.Contains([]string{"", "project", "indigo", "jade", "amber", "rose", "ice"}, l.Palette) && l.Width >= 0 && l.Width <= 1520 && (l.Width == 0 || l.Width >= 360) &&
		l.Padding >= 8 && l.Padding <= 48 && l.Margin >= 0 && l.Margin <= 150 &&
		l.Radius >= 0 && l.Radius <= 40 && l.Font >= 26 && l.Font <= 62 &&
		l.Opacity >= .55 && l.Opacity <= 1 && HexColor.MatchString(l.Accent) &&
		slices.Contains([]string{"right", "center", "left"}, l.Align) &&
		slices.Contains([]string{"edge", "outline", "none"}, l.Border)
}

type ResultColumn struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

type ResultRow struct {
	Values map[string]string `json:"values"`
	Badge  string            `json:"badge,omitempty"`
	Winner bool              `json:"winner,omitempty"`
}

func (r ResultRow) Clone() ResultRow {
	cp := r
	cp.Values = maps.Clone(r.Values)
	return cp
}

type ResultBoard struct {
	ID           string         `json:"id"`
	Name         string         `json:"name"`
	Eyebrow      string         `json:"eyebrow,omitempty"`
	Subtitle     string         `json:"subtitle,omitempty"`
	Footnote     string         `json:"footnote,omitempty"`
	Theme        string         `json:"theme,omitempty"`
	Accent       string         `json:"accent,omitempty"`
	Layout       string         `json:"layout,omitempty"`
	PageSize     int            `json:"pageSize,omitempty"`
	AutoCycle    bool           `json:"autoCycle,omitempty"`
	CycleSeconds int            `json:"cycleSeconds,omitempty"`
	Logo         bool           `json:"logo"`
	Look         SceneLook      `json:"look"`
	Columns      []ResultColumn `json:"columns"`
	Rows         []ResultRow    `json:"rows"`
}

func (b ResultBoard) Clone() ResultBoard {
	cp := b
	cp.Look = b.Look.Clone()
	cp.Columns = slices.Clone(b.Columns)
	if b.Rows != nil {
		cp.Rows = make([]ResultRow, len(b.Rows))
		for i, row := range b.Rows {
			cp.Rows[i] = row.Clone()
		}
	}
	return cp
}

func (b ResultBoard) Valid() bool {
	if !ResultKeyRe.MatchString(b.ID) || strings.TrimSpace(b.Name) == "" || len(b.Name) > 200 ||
		len(b.Eyebrow) > 200 || len(b.Subtitle) > 400 || len(b.Footnote) > 500 ||
		(b.Theme != "" && !slices.Contains(BroadcastThemes, b.Theme)) ||
		(b.Accent != "" && !HexColor.MatchString(b.Accent)) ||
		(b.Layout != "" && !slices.Contains([]string{"auto", "podium", "cards", "table"}, b.Layout)) ||
		(b.PageSize != 0 && (b.PageSize < 2 || b.PageSize > 24)) ||
		(b.CycleSeconds != 0 && (b.CycleSeconds < 4 || b.CycleSeconds > 60)) ||
		!b.Look.Valid() || len(b.Columns) == 0 || len(b.Columns) > 10 || len(b.Rows) > 100 {
		return false
	}
	seenKeys := make(map[string]struct{}, len(b.Columns))
	for _, col := range b.Columns {
		if !ResultKeyRe.MatchString(col.Key) || strings.TrimSpace(col.Label) == "" || len(col.Label) > 120 {
			return false
		}
		if _, dup := seenKeys[col.Key]; dup {
			return false
		}
		seenKeys[col.Key] = struct{}{}
	}
	for _, row := range b.Rows {
		if len(row.Badge) > 80 {
			return false
		}
		for k, v := range row.Values {
			if len(k) > 32 || len(v) > 300 {
				return false
			}
		}
	}
	return true
}

type Config struct {
	Messages            []Message            `json:"messages"`
	MessageLook         MessageLook          `json:"messageLook"`
	Version             int                  `json:"version"`
	Presenter           Guest                `json:"presenter"`
	Guests              []Guest              `json:"guests"`
	Links               []Link               `json:"links"`
	SocialMode          string               `json:"socialMode"`
	SocialPlatforms     []string             `json:"socialPlatforms"`
	SocialRepeat        bool                 `json:"socialRepeat"`
	SocialInterval      int                  `json:"socialInterval"`
	Sponsors            []Sponsor            `json:"sponsors"`
	SponsorAuto         bool                 `json:"sponsorAuto"`
	SponsorInterval     int                  `json:"sponsorInterval"`
	Countdown           CountdownConfig      `json:"countdown"`
	Ticker              TickerConfig         `json:"ticker"`
	QR                  QRConfig             `json:"qr"`
	Segments            []string             `json:"segments"`
	WebinarPresetsAdded bool                 `json:"webinarPresetsAdded"`
	WorkshopPresetAdded bool                 `json:"workshopPresetAdded"`
	JudgingPresetsAdded bool                 `json:"judgingPresetsAdded"`
	PromoCountdownAdded bool                 `json:"promoCountdownAdded"`
	ApologyPresetAdded  bool                 `json:"apologyPresetAdded"`
	ResultsTeaserAdded  bool                 `json:"resultsTeaserAdded"`
	ResultsPresetsAdded bool                 `json:"resultsPresetsAdded"`
	Results             []ResultBoard        `json:"results"`
	Slates              []Slate              `json:"slates"`
	Styles              map[string]Style     `json:"styles"`
	Brand               Branding             `json:"brand"`
	Keys                map[string]string    `json:"keys"`
	Theme               string               `json:"theme"`
	LowerThird          string               `json:"lowerThird"`
	Layouts             map[string]Placement `json:"layouts,omitempty"`
}

func (c Config) Clone() Config {
	cp := c
	cp.Messages = slices.Clone(c.Messages)
	cp.Guests = slices.Clone(c.Guests)
	cp.Links = slices.Clone(c.Links)
	cp.SocialPlatforms = slices.Clone(c.SocialPlatforms)
	cp.Sponsors = slices.Clone(c.Sponsors)
	cp.Ticker.Messages = slices.Clone(c.Ticker.Messages)
	cp.Segments = slices.Clone(c.Segments)
	cp.Countdown.Look = c.Countdown.Look.Clone()
	if c.Results != nil {
		cp.Results = make([]ResultBoard, len(c.Results))
		for i, b := range c.Results {
			cp.Results[i] = b.Clone()
		}
	}
	if c.Slates != nil {
		cp.Slates = make([]Slate, len(c.Slates))
		for i, sl := range c.Slates {
			cp.Slates[i] = sl.Clone()
		}
	}
	cp.Styles = maps.Clone(c.Styles)
	cp.Keys = maps.Clone(c.Keys)
	cp.Layouts = maps.Clone(c.Layouts)
	return cp
}

func LogoVariantValid(value string) bool {
	return slices.Contains([]string{"", "full", "bird", "wordmark", "custom"}, value)
}

func ValidAsset(value string) bool {
	return value == "" || AssetName.MatchString(value)
}

func HTTPURL(value string) bool {
	u, err := url.ParseRequestURI(value)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != "" && u.User == nil && len(value) <= 1500
}

func MessageLayout(kind string) bool {
	mode, found := strings.CutPrefix(kind, "message-")
	return found && slices.Contains(MessageModes, mode)
}

func NonNilSlice[T any](items []T) []T {
	if items == nil {
		return []T{}
	}
	return items
}

func ClampRange(value, fallback, minVal, maxVal float64) float64 {
	if value <= 0 {
		return fallback
	}
	return min(maxVal, max(minVal, value))
}

func DecodeConfig(body []byte) (Config, error) {
	return DecodeConfigWithBrand(body, "")
}

// DecodeConfigWithBrand parses and migrates a project config.
// When defaultBrand == "none" (or header.Brand.BuiltInBrand == "none"),
// Blank Studio defaults are used and I2P preset injection is suppressed.
func DecodeConfigWithBrand(body []byte, defaultBrand string) (Config, error) {
	if len(body) > MaxConfigBytes {
		return Config{}, errors.New("configuration exceeds size limit")
	}
	var header struct {
		Version  int
		Theme    *string
		Slates   json.RawMessage
		Messages json.RawMessage
		Results  json.RawMessage
		Styles   json.RawMessage
		Brand    struct {
			BuiltInBrand string `json:"builtInBrand"`
		}
	}
	if json.Unmarshal(body, &header) != nil || header.Version != 1 {
		return Config{}, errors.New("configuration version must be 1")
	}
	brandHint := header.Brand.BuiltInBrand
	if brandHint == "" {
		brandHint = defaultBrand
	}
	isBlank := brandHint == "none"

	var cfg Config
	if isBlank {
		cfg = NewBlankConfig()
	} else {
		cfg = NewI2PConfig()
	}
	baseStyles := maps.Clone(cfg.Styles)

	// Decode saved scenes independently of stock copy and optional timers.
	if header.Slates != nil {
		if !isBlank {
			cfg.WorkshopPresetAdded = false
			cfg.WebinarPresetsAdded = false
			cfg.PromoCountdownAdded = false
			cfg.ApologyPresetAdded = false
			cfg.ResultsTeaserAdded = false
		}
		cfg.Slates = nil
	}
	if header.Messages != nil {
		if !isBlank {
			cfg.JudgingPresetsAdded = false
		}
		cfg.Messages = nil
	}
	if header.Results != nil {
		if !isBlank {
			cfg.ResultsPresetsAdded = false
		}
		cfg.Results = nil
	}
	if err := json.Unmarshal(body, &cfg); err != nil {
		return Config{}, err
	}
	if cfg.Brand.BuiltInBrand == "" {
		if isBlank {
			cfg.Brand.BuiltInBrand = "none"
		} else {
			cfg.Brand.BuiltInBrand = "i2p"
		}
	}
	if !slices.Contains([]string{"", "i2p", "none"}, cfg.Brand.BuiltInBrand) {
		return Config{}, errors.New("invalid builtInBrand")
	}
	if cfg.Theme == "" {
		cfg.Theme = "dark"
	}

	for i := range cfg.Slates {
		if cfg.Slates[i].Mood == "" && i < len(SlateMoods) {
			cfg.Slates[i].Mood = SlateMoods[i]
		}
		if cfg.Slates[i].Theme == "" {
			cfg.Slates[i].Theme = "light"
		}
	}

	if cfg.Brand.BuiltInBrand != "none" {
		// Legacy v1 -> v1+ migrations apply strictly to I2P/legacy configs.
		if header.Theme == nil && len(cfg.Slates) > 0 {
			first := &cfg.Slates[0]
			if first.Heading == "به‌زودی آغاز می‌کنیم" && first.Subtitle == "" && first.Background == "" && !first.Countdown {
				first.Heading, first.Subtitle, first.Countdown = "تا آغاز پخش زنده", "جشنوارهٔ ایده تا محصول", true
			}
		}
		if header.Theme == nil && len(cfg.Slates) < 30 && !slices.ContainsFunc(cfg.Slates, func(s Slate) bool { return s.Mood == "break" }) {
			cfg.Slates = append(cfg.Slates, NewI2PConfig().Slates[5])
		}
		if !cfg.WorkshopPresetAdded && len(cfg.Slates) < 30 && !slices.ContainsFunc(cfg.Slates, func(s Slate) bool { return s.Mood == "promo" }) {
			cfg.Slates = append(cfg.Slates, WorkshopPreset())
		}
		cfg.WorkshopPresetAdded = true
		if !cfg.WebinarPresetsAdded {
			for _, preset := range WebinarPresets() {
				if len(cfg.Slates) >= 30 {
					break
				}
				if !slices.ContainsFunc(cfg.Slates, func(s Slate) bool {
					return s.Mood == "promo" && (s.Heading == preset.Heading || s.Promo != nil && s.Promo.Portrait == preset.Promo.Portrait)
				}) {
					cfg.Slates = append(cfg.Slates, preset)
				}
			}
			cfg.WebinarPresetsAdded = true
		}
		if !cfg.PromoCountdownAdded {
			for i := range cfg.Slates {
				if cfg.Slates[i].Mood != "promo" {
					continue
				}
				cfg.Slates[i].Countdown = true
				if cfg.Slates[i].ReturnSeconds == 0 {
					cfg.Slates[i].ReturnSeconds = 600
				}
				if cfg.Slates[i].Look.Exit == nil || *cfg.Slates[i].Look.Exit == 800 {
					exit := 1300
					cfg.Slates[i].Look.Exit = &exit
				}
			}
			cfg.PromoCountdownAdded = true
		}
		trimmedMessages := bytes.TrimSpace(header.Messages)
		explicitEmptyMessages := len(trimmedMessages) > 0 && (bytes.Equal(trimmedMessages, []byte("null")) || bytes.Equal(trimmedMessages, []byte("[]")))
		if !cfg.JudgingPresetsAdded && !explicitEmptyMessages {
			for _, preset := range JudgingMessagePresets() {
				if len(cfg.Messages) >= 100 {
					break
				}
				if !slices.ContainsFunc(cfg.Messages, func(m Message) bool {
					return m.Name == preset.Name || m.Text == preset.Text
				}) {
					cfg.Messages = append(cfg.Messages, preset)
				}
			}
		}
		cfg.JudgingPresetsAdded = true
		trimmedSlates := bytes.TrimSpace(header.Slates)
		explicitEmptySlates := len(trimmedSlates) > 0 && (bytes.Equal(trimmedSlates, []byte("null")) || bytes.Equal(trimmedSlates, []byte("[]")))
		if !cfg.ApologyPresetAdded && !explicitEmptySlates && len(cfg.Slates) < 30 && !slices.ContainsFunc(cfg.Slates, func(s Slate) bool { return s.Mood == "apology" }) {
			cfg.Slates = append(cfg.Slates, ApologyPreset(true))
		}
		cfg.ApologyPresetAdded = true
		if !cfg.ResultsTeaserAdded && !explicitEmptySlates && len(cfg.Slates) < 30 && !slices.ContainsFunc(cfg.Slates, func(s Slate) bool { return s.Mood == "results-teaser" }) {
			cfg.Slates = append(cfg.Slates, ResultsTeaserPreset(true))
		}
		cfg.ResultsTeaserAdded = true
		trimmedResults := bytes.TrimSpace(header.Results)
		explicitEmptyResults := len(trimmedResults) > 0 && (bytes.Equal(trimmedResults, []byte("null")) || bytes.Equal(trimmedResults, []byte("[]")))
		if !cfg.ResultsPresetsAdded && !explicitEmptyResults && len(cfg.Results) == 0 {
			cfg.Results = FacultyResultPresets()
		} else if len(cfg.Results) > 0 && isUntouchedSampleResults(cfg.Results) {
			cfg.Results = FacultyResultPresets()
		}
		cfg.ResultsPresetsAdded = true
	} else {
		cfg.WorkshopPresetAdded = true
		cfg.WebinarPresetsAdded = true
		cfg.PromoCountdownAdded = true
		cfg.JudgingPresetsAdded = true
		cfg.ApologyPresetAdded = true
		cfg.ResultsTeaserAdded = true
		cfg.ResultsPresetsAdded = true
	}

	if cfg.Brand.LogoVariant == "" && cfg.Brand.Logo != "" {
		cfg.Brand.LogoVariant = "custom"
	}

	// Guard against null or partial styles map in imported JSON.
	if cfg.Styles == nil {
		cfg.Styles = maps.Clone(baseStyles)
	} else {
		for _, kind := range GraphicKinds {
			if _, ok := cfg.Styles[kind]; !ok {
				cfg.Styles[kind] = baseStyles[kind]
			}
		}
	}

	// JSON imports may represent an intentionally empty list as null.
	cfg.Messages = NonNilSlice(cfg.Messages)
	cfg.Guests = NonNilSlice(cfg.Guests)
	cfg.Links = NonNilSlice(cfg.Links)
	cfg.SocialPlatforms = NonNilSlice(cfg.SocialPlatforms)
	cfg.Sponsors = NonNilSlice(cfg.Sponsors)
	cfg.Segments = NonNilSlice(cfg.Segments)
	cfg.Slates = NonNilSlice(cfg.Slates)
	cfg.Results = NonNilSlice(cfg.Results)
	for i := range cfg.Results {
		if cfg.Results[i].Theme == "" {
			cfg.Results[i].Theme = "dark"
		}
		if cfg.Results[i].Layout == "" {
			cfg.Results[i].Layout = "auto"
		}
		if cfg.Results[i].CycleSeconds == 0 {
			cfg.Results[i].CycleSeconds = 8
		}
		cfg.Results[i].Columns = NonNilSlice(cfg.Results[i].Columns)
		cfg.Results[i].Rows = NonNilSlice(cfg.Results[i].Rows)
		for j := range cfg.Results[i].Rows {
			if cfg.Results[i].Rows[j].Values == nil {
				cfg.Results[i].Rows[j].Values = map[string]string{}
			}
		}
	}
	cfg.Ticker.Messages = NonNilSlice(cfg.Ticker.Messages)
	if cfg.Keys == nil {
		cfg.Keys = map[string]string{}
	}
	cfg.Brand.UniversityOpacity = ClampRange(cfg.Brand.UniversityOpacity, 1, 0.1, 1)
	cfg.Brand.UniversityScale = ClampRange(cfg.Brand.UniversityScale, 1, 0.4, 2)
	return cfg, cfg.Validate()
}

func (c Config) Validate() error {
	if len(c.Messages) > 100 || !c.MessageLook.Valid() {
		return errors.New("تنظیمات ظاهر یا تعداد پیش‌تنظیم‌های پیام معتبر نیست.")
	}
	for _, message := range c.Messages {
		if !message.Valid() || strings.TrimSpace(message.Name) == "" {
			return errors.New("متن یا نام یکی از پیش‌تنظیم‌های پیام معتبر نیست.")
		}
	}
	if c.Version != 1 || len(c.Guests) > 500 || len(c.Links) > 25 || len(c.Sponsors) > 100 ||
		len(c.Slates) > 30 || len(c.Results) > 50 || len(c.Segments) > 100 || len(c.Ticker.Messages) > 100 {
		return errors.New("configuration exceeds list limits or has the wrong version")
	}
	seenResults := make(map[string]struct{}, len(c.Results))
	for _, board := range c.Results {
		if !board.Valid() {
			return errors.New("تنظیمات یکی از جدول‌های اعلام نتایج معتبر نیست.")
		}
		if _, dup := seenResults[board.ID]; dup {
			return errors.New("شناسهٔ جدول‌های اعلام نتایج باید یکتا باشد.")
		}
		seenResults[board.ID] = struct{}{}
	}
	for _, guest := range append([]Guest{c.Presenter}, c.Guests...) {
		if !ValidAsset(guest.Logo) || len(guest.Name)+len(guest.Title)+len(guest.Organization)+len(guest.Category) > 1600 {
			return errors.New("invalid guest fields")
		}
	}
	for _, link := range c.Links {
		if !slices.Contains([]string{"website", "instagram", "telegram", "linkedin", "custom"}, link.Platform) ||
			len(link.Value) > 350 || len(link.Label) > 120 {
			return errors.New("invalid social address")
		}
	}
	for _, sponsor := range c.Sponsors {
		if !ValidAsset(sponsor.Asset) || len(sponsor.Name) > 200 ||
			(sponsor.Opacity != 0 && (sponsor.Opacity < .1 || sponsor.Opacity > 1)) {
			return errors.New("invalid sponsor")
		}
	}
	for _, slate := range c.Slates {
		if !ValidAsset(slate.Background) || len(slate.Heading)+len(slate.Subtitle) > 1200 ||
			(slate.Theme != "" && !slices.Contains(BroadcastThemes, slate.Theme)) ||
			(slate.Mood != "" && slate.Mood != "promo" && !slices.Contains(SlateMoods, slate.Mood)) ||
			(slate.Promo != nil && !slate.Promo.Valid()) || (slate.Mood == "promo" && slate.Promo == nil) ||
			(slate.Layout != nil && !slate.Layout.Valid()) || !slate.Look.Valid() || slate.ReturnSeconds < 0 || slate.ReturnSeconds > 86400 {
			return errors.New("invalid full-screen slate")
		}
	}
	if !slices.Contains([]string{"", "i2p", "none"}, c.Brand.BuiltInBrand) {
		return errors.New("invalid built-in brand setting")
	}
	if !slices.Contains([]string{"", "fa", "en"}, c.Brand.Locale) {
		return errors.New("invalid brand locale")
	}
	if !LogoVariantValid(c.Brand.LogoVariant) || !slices.Contains(BroadcastThemes, c.Theme) || !slices.Contains([]string{"minimal", "editorial", "event"}, c.LowerThird) {
		return errors.New("invalid studio theme or lower-third treatment")
	}
	for kind, layout := range c.Layouts {
		if (!slices.Contains(GraphicKinds, kind) && kind != "host" && kind != "guest" && kind != "countdownFull" && !MessageLayout(kind)) || !layout.Valid() {
			return fmt.Errorf("invalid canvas layout for %s", kind)
		}
	}
	for _, message := range append(slices.Clone(c.Ticker.Messages), c.Segments...) {
		if len(message) > 2000 {
			return errors.New("message too long")
		}
	}
	b := c.Brand
	if !ValidAsset(b.Logo) || !ValidAsset(b.UniversityLogo) || !ValidAsset(b.Font) || !HexColor.MatchString(b.Navy) || !HexColor.MatchString(b.Orange) ||
		!HexColor.MatchString(b.White) || !HexColor.MatchString(b.Ink) || b.Safe < 0 || b.Safe > 200 || b.Opacity < 0.1 || b.Opacity > 1 ||
		(b.UniversityOpacity != 0 && (b.UniversityOpacity < 0.1 || b.UniversityOpacity > 1)) ||
		(b.UniversityScale != 0 && (b.UniversityScale < 0.4 || b.UniversityScale > 2)) ||
		len(b.OrgLabel) > 200 || len(b.ThanksEyebrow) > 200 {
		return errors.New("invalid branding settings")
	}
	for _, kind := range GraphicKinds {
		s := c.Styles[kind]
		if !slices.Contains([]string{"top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right", "center"}, s.Position) ||
			s.Scale < 0.4 || s.Scale > 2 || s.FontSize < 20 || s.FontSize > 96 ||
			s.Hold < 0 || s.Hold > 3600 || s.Enter < 0 || s.Enter > 3000 || s.Exit < 0 || s.Exit > 3000 ||
			(s.Color != "" && !HexColor.MatchString(s.Color)) {
			return fmt.Errorf("invalid graphic settings for %s", kind)
		}
	}
	d := c.Countdown
	if !slices.Contains([]string{"together", "sequential"}, c.SocialMode) ||
		c.SocialInterval < 5 || c.SocialInterval > 86400 || c.SponsorInterval < 1 || c.SponsorInterval > 86400 ||
		d.Seconds < 1 || d.Seconds > MaxCountdownSeconds || !slices.Contains([]string{"duration", "target"}, d.Mode) ||
		len(d.Heading)+len(d.Subtitle) > 1200 || c.Ticker.Speed < 20 || c.Ticker.Speed > 500 ||
		c.QR.Size < 180 || c.QR.Size > 540 || len(c.QR.Title) > 300 ||
		(c.QR.URL != "" && !HTTPURL(c.QR.URL)) || !ValidAsset(d.Background) ||
		(d.Theme != "" && !slices.Contains(BroadcastThemes, d.Theme)) || !d.Look.Valid() {
		return errors.New("invalid schedule, countdown, ticker, or QR settings")
	}
	if d.Mode == "target" {
		if _, err := time.Parse(time.RFC3339, d.Target); err != nil {
			return errors.New("invalid target date")
		}
	}
	for _, key := range c.Keys {
		if len(key) > 30 || strings.ContainsAny(key, "\r\n\t") {
			return errors.New("invalid shortcut")
		}
	}
	return nil
}

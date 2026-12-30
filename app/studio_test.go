package main

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"raya/internal/config"
	"raya/internal/server"
	"raya/internal/studio"
)

func newTestStudio(t *testing.T, dir, boot string) (*studio.Studio, *config.Workspace) {
	t.Helper()
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	st, err := studio.NewStudio(ws, boot)
	if err != nil {
		t.Fatal(err)
	}
	return st, ws
}

func newTestI2PStudio(t *testing.T, dir, boot string) (*studio.Studio, *config.Workspace) {
	t.Helper()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	return newTestStudio(t, dir, boot)
}

func TestBroadcastScheduler(t *testing.T) {
	s, _ := newTestI2PStudio(t, t.TempDir(), "test")
	start := int64(1700000000000)

	raw, _ := json.Marshal(func() config.Config {
		cfg := config.NewI2PConfig()
		cfg.SocialRepeat = true
		cfg.SocialInterval = 5
		clearStyle := cfg.Styles["lower"]
		clearStyle.Hold, clearStyle.Exit = 6, 500
		cfg.Styles["lower"] = clearStyle
		return cfg
	}())
	if res := s.Command(studio.Command{ID: "init-sched", Action: "settings", Config: raw, ConfigVersion: 1}, start); !res.OK {
		t.Fatal(res.Error)
	}

	accept := func(cmd studio.Command, now int64) {
		t.Helper()
		if result := s.Command(cmd, now); !result.OK {
			t.Fatal(result.Error)
		}
	}
	accept(studio.Command{ID: "schedule-1", Action: "schedule", Enabled: true}, start)
	lower := studio.Command{ID: "showlower-1", Action: "show", Kind: "lower", Mode: "presenter"}
	accept(lower, start)
	snap := s.Snapshot(true, false)
	id := snap.Graphics["lower"].ID
	accept(lower, start+1)
	if s.Snapshot(true, false).Graphics["lower"].ID != id {
		t.Fatal("retry replayed a live graphic")
	}
	s.Tick(start + 5000)
	if snap := s.Snapshot(true, false); len(snap.Queued) != 1 || snap.Queued[0] != "social" || len(snap.Graphics) != 1 {
		t.Fatalf("scheduled social did not wait for lower third: queued=%v graphics=%d", snap.Queued, len(snap.Graphics))
	}
	s.Tick(start + 7310)
	if snap := s.Snapshot(true, false); snap.Graphics["social"].ID == 0 || len(snap.Graphics) != 1 || len(snap.Queued) != 0 {
		t.Fatal("social did not drain from the queue after exit")
	}
	accept(studio.Command{ID: "show-lower-2", Action: "show", Kind: "lower", Mode: "presenter"}, start+7400)
	if _, ok := s.Snapshot(true, false).Graphics["social"]; ok {
		t.Fatal("manual lower third did not replace conflicting social")
	}
	accept(studio.Command{ID: "show-mark-1", Action: "show", Kind: "event"}, start+7500)
	screen := studio.Command{ID: "show-screen-1", Action: "show", Kind: "screen"}
	if s.Command(screen, start+7600).OK {
		t.Fatal("activated a full-screen slate without confirmation")
	}
	screen.ID, screen.Confirm = "show-screen-2", true
	accept(screen, start+7600)
	if snap := s.Snapshot(true, false); !snap.Graphics["screen"].Full || len(snap.Graphics) != 3 {
		t.Fatal("screen priority lost regular state before expiry")
	}
	accept(studio.Command{ID: "hide-all-1", Action: "clear"}, start+7800)
	s.Tick(start + 780000)
	snap = s.Snapshot(true, false)
	if len(snap.Graphics) != 0 || len(snap.Queued) != 0 || !snap.Paused {
		t.Fatal("emergency hide did not clear or stop automation")
	}
}

func TestSceneDraftCompatibilityAndTake(t *testing.T) {
	legacy, err := config.DecodeConfig([]byte(`{"version":1,"slates":[{"heading":"Existing Scene","logo":true}]}`))
	if err != nil || len(legacy.Slates) != 7 || legacy.Slates[0].Heading != "Existing Scene" ||
		legacy.Slates[1].Mood != "break" || legacy.Slates[5].Mood != "apology" || legacy.Slates[6].Mood != "results-teaser" || legacy.Countdown.Theme != "light" {
		t.Fatalf("legacy data did not retain its scene and gain the new default: %+v %v", legacy.Slates, err)
	}
	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	_, cfg, ver, _, _ := ws.ActiveProject()
	cfg.Layouts = map[string]config.Placement{
		"host":  {X: 1630, Y: 925, Anchor: "bottom-right", Scale: 1.15},
		"guest": {X: 240, Y: 925, Anchor: "bottom-left", Scale: .9},
	}
	cfg.Slates[0].Look.UniversityMark.Layout = &config.Placement{X: 1110, Y: 218, Scale: 1, Anchor: "center"}
	if _, _, err := s.SaveActiveProjectConfig("i2p-default", ver, nil, cfg); err != nil {
		t.Fatal(err)
	}

	first, _ := s.MakeGraphic("lower", "presenter", 0)
	second, _ := s.MakeGraphic("lower", "", 0)
	if first.Layout.X != 1630 || second.Layout.X != 240 {
		t.Fatal("host and guest layouts were not independent")
	}
	now := int64(1700000000000)
	screen := studio.Command{ID: "scene-with-timer", Action: "show", Kind: "screen", Confirm: true}
	if result := s.Command(screen, now); !result.OK {
		t.Fatal(result.Error)
	}
	snap := s.Snapshot(true, false)
	current := snap.Graphics["screen"]
	if !current.Clock || snap.Clock.Deadline != now+300000 || current.Look.UniversityMark.Layout.X != 1110 || current.Look.EventMark.Layout != nil {
		t.Fatal("the scene did not take its own clock and university geometry")
	}
	cfg.Slates[0].Look.UniversityMark.Layout = &config.Placement{X: 1600, Y: 108, Anchor: "center", Scale: 1}
	if _, _, err := s.SaveActiveProjectConfig("i2p-default", s.ConfigVersion(), nil, cfg); err != nil {
		t.Fatal(err)
	}
	if current.Look.UniversityMark.Layout.X != 1110 {
		t.Fatal("replacing saved geometry moved a graphic already on air")
	}
}

func TestCountdownAndSettingsRevision(t *testing.T) {
	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	_, cfg0, ver, _, _ := ws.ActiveProject()
	cfg0.Countdown.Seconds = 3
	if _, _, err := s.SaveActiveProjectConfig("i2p-default", ver, nil, cfg0); err != nil {
		t.Fatal(err)
	}
	base := int64(1700000000000)
	begin := s.Command(studio.Command{ID: "countdown-1", Action: "show", Kind: "countdown"}, base)
	if !begin.OK || s.Snapshot(true, false).Clock.Deadline != base+3000 {
		t.Fatal("countdown did not use server time")
	}
	s.Command(studio.Command{ID: "countdown-2", Action: "countdown", Mode: "pause"}, base+1100)
	if snap := s.Snapshot(true, false); snap.Clock.Running || snap.Clock.Remaining != 1900 {
		t.Fatal("incorrect pause")
	}
	s.Command(studio.Command{ID: "countdown-3", Action: "countdown", Mode: "resume"}, base+4000)
	if snap := s.Snapshot(true, false); !snap.Clock.Running || snap.Clock.Deadline != base+5900 {
		t.Fatal("incorrect resume")
	}
	s.Tick(base + 5900)
	if snap := s.Snapshot(true, false); snap.Clock.Running || snap.Graphics["countdown"].End != base+5900 {
		t.Fatal("countdown did not auto-hide at zero")
	}

	cfg, _ := json.Marshal(config.NewI2PConfig())
	curVer := s.ConfigVersion()
	first := s.Command(studio.Command{ID: "config-change-1", Action: "settings", Config: cfg, ConfigVersion: curVer}, base+6000)
	stale := s.Command(studio.Command{ID: "config-change-2", Action: "settings", Config: cfg, ConfigVersion: curVer}, base+6001)
	if !first.OK || stale.OK {
		t.Fatal("stale config overwrote the latest version")
	}
}

func TestPortableConfigRecovery(t *testing.T) {
	dir := t.TempDir()
	store := config.ConfigStore{Dir: dir}
	cfg := config.Defaults()
	cfg.Presenter.Name = "علی رضایی | Dr. Ali"
	if err := store.Save(cfg); err != nil {
		t.Fatal(err)
	}
	cfg.Presenter.Name = "عنوان بعدی"
	if err := store.Save(cfg); err != nil {
		t.Fatal(err)
	}
	if loaded, warning := store.Load(); warning != "" || loaded.Presenter.Name != cfg.Presenter.Name {
		t.Fatal("atomic replacement failed")
	}
	if err := os.WriteFile(filepath.Join(dir, "config.json"), []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if loaded, warning := store.Load(); warning == "" || loaded.Presenter.Name != "علی رضایی | Dr. Ali" {
		t.Fatal("invalid configuration did not fall back to backup")
	}
	// Dual corruption falls back cleanly to defaults with warning.
	if err := os.WriteFile(filepath.Join(dir, "config.backup.json"), []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if loaded, warning := store.Load(); warning == "" || loaded.Version != 1 {
		t.Fatal("dual corruption did not fall back to defaults with warning")
	}
	s, _ := newTestStudio(t, t.TempDir(), "fresh")
	snap := s.Snapshot(true, false)
	if len(snap.Graphics) != 0 || !snap.Paused || snap.Live {
		t.Fatal("startup restored ephemeral graphics state")
	}
}

func TestHTTPAndWebSocketRecovery(t *testing.T) {
	dir := t.TempDir()
	s, ws := newTestI2PStudio(t, dir, "test")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	webFS, err := fs.Sub(embedded, "web")
	if err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	srv := &server.Server{Studio: s, Workspace: ws, WebFS: webFS, Ctx: ctx, Shutdown: cancel, WG: &wg}
	httpServer := httptest.NewUnstartedServer(nil)
	defer httpServer.Close()
	srv.Host = httpServer.Listener.Addr().String()
	httpServer.Config.Handler = srv.Routes()
	httpServer.Start()

	for _, path := range []string{"/control", "/overlay", "/preview", "/health", "/static/graphics.js"} {
		resp, err := httpServer.Client().Get(httpServer.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != 200 {
			t.Fatalf("%s returned %d", path, resp.StatusCode)
		}
		if path == "/static/graphics.js" {
			if resp.Header.Get("Cache-Control") != "no-cache" || resp.Header.Get("ETag") == "" {
				t.Fatalf("%s Cache-Control=%q ETag=%q, want no-cache with ETag", path, resp.Header.Get("Cache-Control"), resp.Header.Get("ETag"))
			}
		} else if path != "/health" && resp.Header.Get("Cache-Control") != "no-store" {
			t.Fatalf("%s Cache-Control = %q, want no-store", path, resp.Header.Get("Cache-Control"))
		}
	}
	resp, err := httpServer.Client().Get(httpServer.URL + "/media/aaaaaaaaaaaaaaaaaaaaaaaa.png")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 404 {
		t.Fatal("missing asset was not handled")
	}

	req, _ := http.NewRequest(http.MethodPost, httpServer.URL+"/api/shutdown", bytes.NewReader(nil))
	req.Header.Set("Origin", "http://example.test")
	req.Header.Set("X-RAYA-Control", "1")
	resp, err = httpServer.Client().Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 403 {
		t.Fatal("cross-origin shutdown was not denied")
	}
	resp, err = httpServer.Client().Get(httpServer.URL + "/api/qr?target=https%3A%2F%2Fi2p.urmia.ac.ir")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := png.Decode(resp.Body); err != nil {
		resp.Body.Close()
		t.Fatal("invalid QR image", err)
	}
	resp.Body.Close()

	dial := func(role string) *websocket.Conn {
		t.Helper()
		options := &websocket.DialOptions{HTTPHeader: http.Header{"Origin": []string{httpServer.URL}}}
		c, _, err := websocket.Dial(ctx, strings.Replace(httpServer.URL, "http:", "ws:", 1)+"/ws?role="+role, options)
		if err != nil {
			t.Fatal(err)
		}
		c.SetReadLimit(2 << 20)
		t.Cleanup(func() { c.CloseNow() })
		return c
	}
	wait := func(c *websocket.Conn, predicate func(map[string]any) bool) map[string]any {
		t.Helper()
		for {
			var m map[string]any
			if err := wsjson.Read(ctx, c, &m); err != nil {
				t.Fatal(err)
			}
			if predicate(m) {
				return m
			}
		}
	}
	showed := func(m map[string]any) bool {
		graphics, _ := m["graphics"].(map[string]any)
		return graphics["lower"] != nil
	}
	control := dial("control")
	overlay := dial("overlay")
	wait(control, func(m map[string]any) bool { return m["type"] == "state" && m["config"] != nil })
	wait(overlay, func(m map[string]any) bool { return m["type"] == "state" && m["config"] == nil })

	// Boot mismatch check rejects stale queued command cleanly.
	if err := wsjson.Write(ctx, control, studio.Command{ID: "bad-boot-cmd", Boot: "stale-boot", Action: "clear"}); err != nil {
		t.Fatal(err)
	}
	wait(control, func(m map[string]any) bool {
		return m["type"] == "ack" && m["id"] == "bad-boot-cmd" && m["ok"] == false
	})

	cmd := studio.Command{ID: "lower-ws-test", Action: "show", Kind: "lower", Mode: "presenter"}
	if err := wsjson.Write(ctx, control, cmd); err != nil {
		t.Fatal(err)
	}
	var gotAck bool
	var nextCtrlState map[string]any
	for !gotAck || nextCtrlState == nil {
		var m map[string]any
		if err := wsjson.Read(ctx, control, &m); err != nil {
			t.Fatal(err)
		}
		if m["type"] == "ack" && m["id"] == "lower-ws-test" && m["ok"] == true {
			gotAck = true
		}
		if m["type"] == "state" && showed(m) {
			nextCtrlState = m
		}
	}
	// Subsequent state frames on cue change omit full Config when ConfigVersion didn't change.
	if nextCtrlState["config"] != nil {
		t.Fatal("expected control snapshot to omit unchanged config on cue change")
	}

	wait(overlay, showed)
	overlay.CloseNow()
	overlay = dial("overlay")
	wait(overlay, showed)
	otherControl := dial("control")
	wait(otherControl, showed)
	if err := wsjson.Write(ctx, otherControl, studio.Command{ID: "clear-ws-test", Action: "clear"}); err != nil {
		t.Fatal(err)
	}
	wait(overlay, func(m map[string]any) bool {
		graphics, _ := m["graphics"].(map[string]any)
		return m["type"] == "state" && len(graphics) == 0 && m["paused"] == true
	})
}

func TestSafeSVGAndMediaValidation(t *testing.T) {
	payload := []byte(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="#fff" d="M0 0h8v8z"/></svg>`)
	if !server.AllowedMedia(".svg", payload) || server.AllowedMedia(".svg", []byte("<svg><script>alert(1)</script></svg>")) {
		t.Fatal("SVG validation failed")
	}
	dir := t.TempDir()
	s, ws := newTestStudio(t, dir, "test")
	srv := &server.Server{Studio: s, Workspace: ws, Host: "127.0.0.1:18765"}

	// Both X-RAYA-Control and legacy X-I2P-Control headers work.
	for _, hdr := range []string{"X-RAYA-Control", "X-I2P-Control"} {
		req := httptest.NewRequest(http.MethodPost, "http://"+srv.Host+"/api/assets?name=example.svg", bytes.NewReader(payload))
		req.Header.Set("Origin", "http://"+srv.Host)
		req.Header.Set(hdr, "1")
		w := httptest.NewRecorder()
		srv.Routes().ServeHTTP(w, req)
		var result map[string]string
		body, _ := io.ReadAll(w.Result().Body)
		if w.Code != 200 || json.Unmarshal(body, &result) != nil || !config.AssetName.MatchString(result["asset"]) {
			t.Fatalf("upload failed for %s (%d): %s", hdr, w.Code, body)
		}
	}

	// Reject oversized PNG (> 4096x4096) and truncated WebP.
	var bigBuf bytes.Buffer
	bigImg := image.NewNRGBA(image.Rect(0, 0, 4100, 10))
	bigImg.Set(0, 0, color.NRGBA{R: 255, A: 255})
	_ = png.Encode(&bigBuf, bigImg)
	if server.AllowedMedia(".png", bigBuf.Bytes()) {
		t.Fatal("accepted PNG wider than 4096px")
	}
	if server.AllowedMedia(".webp", []byte("RIFF\x10\x00\x00\x00WEBPVP8 ")) {
		t.Fatal("accepted truncated WebP")
	}
	// Real bundled WebP assets must pass validWebP.
	if raw, err := os.ReadFile(filepath.Join("web", "assets", "preview-stage.webp")); err == nil {
		if !server.AllowedMedia(".webp", raw) {
			t.Fatal("rejected valid bundled WebP asset")
		}
	}
}

func TestIntegratedSceneClock(t *testing.T) {
	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	now := int64(1700000000000)
	run := func(cmd studio.Command, delta int64) {
		t.Helper()
		if err := s.Apply(cmd, now+delta); err != nil {
			t.Fatal(err)
		}
	}
	setCfg := func(mut func(*config.Config)) {
		_, cfg, ver, _, _ := ws.ActiveProject()
		mut(&cfg)
		if _, _, err := s.SaveActiveProjectConfig("i2p-default", ver, nil, cfg); err != nil {
			t.Fatal(err)
		}
	}

	take := studio.Command{Action: "show", Kind: "screen", Confirm: true}
	setCfg(func(c *config.Config) { c.Countdown.Seconds = 67 })
	run(take, 0)
	snap := s.Snapshot(true, false)
	first := snap.Graphics["screen"]
	if !first.Clock || snap.Clock.Deadline != now+67000 {
		t.Fatal("waiting duration")
	}
	setCfg(func(c *config.Config) { c.Countdown.Fullscreen = true })
	run(studio.Command{Action: "show", Kind: "countdown", Confirm: true}, 1000)
	snap = s.Snapshot(true, false)
	if len(snap.Graphics) != 1 || snap.Graphics["screen"].ID != first.ID || snap.Clock.Deadline != now+68000 {
		t.Fatal("timer replaced scene")
	}
	run(studio.Command{Action: "countdown", Mode: "pause"}, 3000)
	if s.Snapshot(true, false).Clock.Remaining != 65000 {
		t.Fatal("pause")
	}
	run(studio.Command{Action: "countdown", Mode: "resume"}, 6000)
	if s.Snapshot(true, false).Clock.Deadline != now+71000 {
		t.Fatal("resume")
	}
	run(studio.Command{Action: "countdown", Mode: "reset"}, 7000)
	if snap := s.Snapshot(true, false); snap.Clock.Running || snap.Clock.Remaining != 67000 {
		t.Fatal("reset")
	}
	setCfg(func(c *config.Config) { c.Slates[0].Countdown = false })
	run(take, 8000)
	if snap := s.Snapshot(true, false); snap.Clock != nil || snap.Graphics["screen"].Clock {
		t.Fatal("untimed")
	}
	setCfg(func(c *config.Config) {
		c.Countdown.Mode = "target"
		c.Countdown.Target = time.UnixMilli(now + 90000).UTC().Format(time.RFC3339)
	})
	run(studio.Command{Action: "show", Kind: "countdown", Confirm: true}, 9000)
	run(studio.Command{Action: "countdown", Mode: "pause"}, 10000)
	run(studio.Command{Action: "countdown", Mode: "resume"}, 12000)
	if snap := s.Snapshot(true, false); snap.Clock.Deadline != now+90000 || !snap.Graphics["screen"].Clock {
		t.Fatal("absolute target moved")
	}
	take.Index = 5
	run(take, 13000)
	if s.Snapshot(true, false).Clock.Deadline != now+313000 {
		t.Fatal("break duration")
	}
	take.Index = 1
	setCfg(func(c *config.Config) { c.Slates[1].Countdown = true })
	if err := s.Apply(take, now+91000); err == nil {
		t.Fatal("invalid target should fail")
	}
	if snap := s.Snapshot(true, false); snap.Graphics["screen"].Mood != "break" || snap.Clock.Deadline != now+313000 {
		t.Fatal("invalid target changed live output")
	}
	s.Tick(now + 313000)
	if snap := s.Snapshot(true, false); snap.Graphics["screen"].End != now+313000 || snap.Clock.Running {
		t.Fatal("timed screen should begin smooth exit at zero when autoHide is enabled")
	}
	s.Tick(now + 313000 + int64(s.Snapshot(true, false).Graphics["screen"].Style.Exit))
	if snap := s.Snapshot(true, false); snap.Clock != nil || len(snap.Graphics) > 0 {
		t.Fatal("timed screen should clear completely after its exit transition")
	}
	holdAtZero := false
	run(studio.Command{Action: "show", Kind: "screen", Index: 0, Confirm: true, Seconds: 5, AutoHide: &holdAtZero}, 315000)
	s.Tick(now + 320000)
	if snap := s.Snapshot(true, false); snap.Graphics["screen"].End != 0 || snap.Clock.Running {
		t.Fatal("screen should hold at zero when autoHide is false")
	}
	run(studio.Command{Action: "clear"}, 321000)
	if snap := s.Snapshot(true, false); snap.Clock != nil || len(snap.Graphics) > 0 {
		t.Fatal("clear")
	}
}

func TestOldWaitingPreset(t *testing.T) {
	c, err := config.DecodeConfig([]byte(`{"version":1,"slates":[{"heading":"به‌زودی آغاز می‌کنیم","logo":true,"countdown":false},{"heading":"custom"}]}`))
	if err != nil || !c.Slates[0].Countdown || c.Slates[1].Subtitle != "" {
		t.Fatal("migration", err)
	}
	c.Slates[0].Countdown = false
	b, _ := json.Marshal(c)
	saved, err := config.DecodeConfig(b)
	if err != nil || saved.Slates[0].Countdown {
		t.Fatal("opt out lost")
	}
}

func TestWorkshopPresetAndTake(t *testing.T) {
	legacy, err := config.DecodeConfig([]byte(`{"version":1,"theme":"dark","slates":[{"heading":"Existing Scene"}]}`))
	if err != nil || len(legacy.Slates) != 6 || legacy.Slates[0].Heading != "Existing Scene" {
		t.Fatalf("workshop migration changed the existing selection: %v", err)
	}
	dir := t.TempDir()
	_ = config.ConfigStore{Dir: dir}.Save(legacy)
	s, _ := newTestStudio(t, dir, "test")
	take := studio.Command{Action: "show", Kind: "screen", Index: 1}
	const now = 1700000000000
	if err := s.Apply(take, now); err == nil {
		t.Fatal("promo bypassed full-screen confirmation")
	}
	take.Confirm = true
	if err := s.Apply(take, now); err != nil {
		t.Fatal(err)
	}
	g := s.Snapshot(true, false).Graphics["screen"]
	if !g.Full || !g.Clock || g.ReturnSeconds != 600 || g.Promo == nil || g.Promo.Portrait != config.SamplePortrait || g.Promo.QR == "" {
		t.Fatalf("promo content/countdown did not reach the overlay: %+v", g)
	}
	if snap := s.Snapshot(true, false); snap.Clock == nil || !snap.Clock.Running || snap.Clock.Deadline != now+600_000 {
		t.Fatalf("expected 10-minute default countdown for promo slate: %+v", snap.Clock)
	}
	legacy.Slates[1].Promo.QR = "file:///local"
	if legacy.Validate() == nil {
		t.Fatal("accepted a non-web QR destination")
	}
	legacy.Slates = legacy.Slates[:1]
	saved, err := json.Marshal(legacy)
	if err != nil {
		t.Fatal(err)
	}
	reopened, err := config.DecodeConfig(saved)
	if err != nil || len(reopened.Slates) != 1 {
		t.Fatal("removed preset reappeared", err)
	}
}

func TestWebinarPresetUpgrade(t *testing.T) {
	cfg, err := config.DecodeConfig([]byte(`{"version":1,"theme":"dark","workshopPresetAdded":true,"slates":[{"heading":"Existing Scene"}]}`))
	if err != nil || len(cfg.Slates) != 5 || cfg.Slates[0].Heading != "Existing Scene" {
		t.Fatalf("upgrade changed the existing scene or missed a webinar: %v", err)
	}
	for i, portrait := range []string{config.KashefPortrait, config.ZenouziPortrait} {
		slate := cfg.Slates[i+1]
		if !slate.Logo || slate.Look.University != nil || slate.Promo.Format != "webinar" || slate.Promo.Portrait != portrait ||
			slate.Promo.QR != "https://www.aparat.com/uni_urumia/live" {
			t.Fatalf("unexpected webinar preset: %+v", slate)
		}
	}
	zenouzi := cfg.Slates[2].Promo
	if len(zenouzi.Highlights) != 2 || strings.Contains(strings.Join(zenouzi.Highlights, " "), "بنیان") {
		t.Fatal("Zenouzi's founder title must be omitted")
	}
	cfg.Slates = cfg.Slates[:2]
	raw, err := json.Marshal(cfg)
	if err != nil {
		t.Fatal(err)
	}
	reopened, err := config.DecodeConfig(raw)
	if err != nil || len(reopened.Slates) != 2 {
		t.Fatalf("deleted preset reappeared: %v", err)
	}
}

func TestUniversityLogoParityAndDefaults(t *testing.T) {
	cfg := config.Defaults()
	if cfg.Styles["event"].Position != "top-right" || cfg.Styles["university"].Position != "top-left" ||
		cfg.Styles["university"].Enter != 700 || cfg.Styles["university"].Exit != 600 ||
		cfg.Styles["screen"].Exit != 900 || cfg.Styles["countdown"].Exit != 900 {
		t.Fatalf("unexpected default styles: %+v", cfg.Styles)
	}
	if cfg.Brand.UniversityOpacity != 1 || cfg.Brand.UniversityScale != 1 {
		t.Fatalf("unexpected university brand defaults: %+v", cfg.Brand)
	}
	for i, slate := range cfg.Slates {
		if !slate.Logo || slate.Look.University != nil {
			t.Fatalf("slate %d did not preserve balanced logos: %+v", i, slate)
		}
	}

	legacyJSON := `{
		"version": 1,
		"brand": {"navy":"#101D32","orange":"#FF7828","white":"#F5F5F5","ink":"#0B1220","safe":64,"opacity":1,"animate":true},
		"styles": {"screen":{"position":"center","scale":1,"fontSize":46,"hold":0,"enter":700,"exit":600}}
	}`
	migrated, err := config.DecodeConfig([]byte(legacyJSON))
	if err != nil {
		t.Fatalf("legacy decode failed: %v", err)
	}
	if migrated.Brand.UniversityOpacity != 1 || migrated.Brand.UniversityScale != 1 ||
		migrated.Styles["university"].Position != "top-left" ||
		migrated.Styles["screen"].Exit != 600 || migrated.Styles["countdown"].Exit != 900 {
		t.Fatalf("migration did not preserve user exit or apply university defaults: brand=%+v styles=%+v", migrated.Brand, migrated.Styles)
	}

	clamped, err := config.DecodeConfig([]byte(`{
		"version": 1,
		"brand": {
			"navy":"#101D32","orange":"#FF7828","white":"#F5F5F5","ink":"#0B1220","safe":64,"opacity":1,
			"universityLogo":"0123456789abcdef01234567.png",
			"universityOpacity":0,
			"universityScale":3.5
		}
	}`))
	if err != nil || clamped.Brand.UniversityOpacity != 1 || clamped.Brand.UniversityScale != 2 {
		t.Fatalf("clamping failed: err=%v brand=%+v", err, clamped.Brand)
	}
	clampedLow, err := config.DecodeConfig([]byte(`{
		"version": 1,
		"brand": {
			"navy":"#101D32","orange":"#FF7828","white":"#F5F5F5","ink":"#0B1220","safe":64,"opacity":1,
			"universityOpacity":0.02,
			"universityScale":-1
		}
	}`))
	if err != nil || clampedLow.Brand.UniversityOpacity != 0.1 || clampedLow.Brand.UniversityScale != 1 {
		t.Fatalf("low clamping failed: err=%v brand=%+v", err, clampedLow.Brand)
	}
	if _, err := config.DecodeConfig([]byte(`{"version":1,"brand":{"navy":"#101D32","orange":"#FF7828","white":"#F5F5F5","ink":"#0B1220","safe":64,"opacity":1,"universityLogo":"../bad.png"}}`)); err == nil {
		t.Fatal("accepted invalid universityLogo asset")
	}

	bad := config.Defaults()
	bad.Brand.UniversityOpacity = 1.5
	if bad.Validate() == nil {
		t.Fatal("validate accepted out-of-range universityOpacity")
	}
	bad = config.Defaults()
	bad.Brand.UniversityScale = 0.2
	if bad.Validate() == nil {
		t.Fatal("validate accepted out-of-range universityScale")
	}

	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	_, curCfg, ver, _, _ := ws.ActiveProject()
	curCfg.Brand.UniversityLogo = "0123456789abcdef01234567.png"
	curCfg.Brand.UniversityOpacity = 0.75
	curCfg.Brand.UniversityScale = 0.85
	curCfg.Layouts = map[string]config.Placement{
		"university": {X: 120, Y: 90, Scale: 0.9, Anchor: "top-left"},
	}
	curCfg.Sponsors = []config.Sponsor{{Name: "Sponsor", Asset: "abcdef0123456789abcdef01.png", Enabled: true}}
	_, ver, _ = s.SaveActiveProjectConfig("i2p-default", ver, nil, curCfg)

	now := int64(1700000000000)
	for _, cmd := range []studio.Command{
		{ID: "univ-show-1", Action: "show", Kind: "university"},
		{ID: "event-show-1", Action: "show", Kind: "event"},
		{ID: "lower-show-1", Action: "show", Kind: "lower", Mode: "presenter"},
		{ID: "sponsor-show-1", Action: "show", Kind: "sponsor", Index: 0},
		{ID: "qr-show-1", Action: "show", Kind: "qr"},
	} {
		if res := s.Command(cmd, now); !res.OK {
			t.Fatalf("command %s failed: %s", cmd.ID, res.Error)
		}
	}
	snap := s.Snapshot(true, false)
	ug, ok := snap.Graphics["university"]
	if !ok || ug.Asset != "0123456789abcdef01234567.png" || ug.Opacity != 0.75 || ug.Style.Scale != 0.85 || ug.Layout == nil || ug.Layout.X != 120 {
		t.Fatalf("unexpected university graphic: %+v", ug)
	}
	for _, kind := range []string{"university", "event", "lower", "sponsor", "qr"} {
		if _, exists := snap.Graphics[kind]; !exists {
			t.Fatalf("university conflicted with %s", kind)
		}
	}
	for _, cmd := range []studio.Command{
		{ID: "segment-show-1", Action: "show", Kind: "segment", Index: 0},
		{ID: "social-show-1", Action: "show", Kind: "social", Mode: "website"},
		{ID: "ticker-show-1", Action: "show", Kind: "ticker", Index: 0},
	} {
		if res := s.Command(cmd, now+50); !res.OK {
			t.Fatalf("command %s failed: %s", cmd.ID, res.Error)
		}
		if _, exists := s.Snapshot(true, false).Graphics["university"]; !exists {
			t.Fatalf("university evicted by %s", cmd.Kind)
		}
	}

	curCfg.Brand.Animate = false
	_, _, _ = s.SaveActiveProjectConfig("i2p-default", ver, nil, curCfg)
	ugNoAnim, err := s.MakeGraphic("university", "", 0)
	if err != nil || ugNoAnim.Style.Enter != 0 || ugNoAnim.Style.Exit != 0 {
		t.Fatalf("animate=false did not zero university transitions: %+v %v", ugNoAnim.Style, err)
	}

	if res := s.Command(studio.Command{ID: "screen-over-univ", Action: "show", Kind: "screen", Index: 0, Confirm: true}, now+100); !res.OK {
		t.Fatalf("screen failed: %s", res.Error)
	}
	snap = s.Snapshot(true, false)
	if _, exists := snap.Graphics["university"]; !exists || !snap.Graphics["screen"].Full {
		t.Fatal("full screen did not keep university graphic underneath")
	}
	if res := s.Command(studio.Command{ID: "clear-univ", Action: "clear"}, now+200); !res.OK || len(s.Snapshot(true, false).Graphics) != 0 {
		t.Fatal("clear did not immediately clear graphics")
	}
}

func TestLiveCountdownOverridesAndSet(t *testing.T) {
	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	now := int64(1700000000000)

	if res := s.Command(studio.Command{ID: "cd-override-1", Action: "show", Kind: "countdown", Seconds: 90, CountdownMode: "duration"}, now); !res.OK {
		t.Fatalf("countdown override failed: %s", res.Error)
	}
	snap := s.Snapshot(true, true)
	if snap.Clock == nil || snap.Clock.Deadline != now+90000 || snap.Config.Countdown.Seconds != 300 {
		t.Fatalf("unexpected clock or mutated config: clock=%+v saved=%d", snap.Clock, snap.Config.Countdown.Seconds)
	}

	for _, bad := range []studio.Command{
		{ID: "cd-bad-1", Action: "show", Kind: "countdown", Seconds: config.MaxCountdownSeconds + 1},
		{ID: "cd-bad-2", Action: "show", Kind: "countdown", Seconds: -5},
		{ID: "cd-bad-3", Action: "show", Kind: "countdown", CountdownMode: "bogus"},
		{ID: "cd-bad-4", Action: "show", Kind: "countdown", CountdownMode: "target"},
		{ID: "cd-bad-5", Action: "show", Kind: "countdown", CountdownMode: "target", Target: time.UnixMilli(now - 1000).UTC().Format(time.RFC3339)},
	} {
		if res := s.Command(bad, now+100); res.OK {
			t.Fatalf("expected error for %+v", bad)
		}
	}
	if snap := s.Snapshot(true, false); snap.Clock == nil || snap.Clock.Deadline != now+90000 {
		t.Fatal("failed override mutated live clock")
	}

	if res := s.Command(studio.Command{ID: "cd-pause-1", Action: "countdown", Mode: "pause"}, now+10000); !res.OK || s.Snapshot(true, false).Clock.Running {
		t.Fatal("pause failed")
	}
	if res := s.Command(studio.Command{ID: "cd-set-1", Action: "countdown", Mode: "set", Seconds: 45}, now+15000); !res.OK {
		t.Fatalf("set failed: %s", res.Error)
	}
	snap = s.Snapshot(true, true)
	if !snap.Clock.Running || snap.Clock.Deadline != now+60000 || snap.Config.Countdown.Seconds != 300 {
		t.Fatalf("set did not re-arm or mutated config: clock=%+v", snap.Clock)
	}
	if res := s.Command(studio.Command{ID: "cd-reset-1", Action: "countdown", Mode: "reset"}, now+20000); !res.OK || s.Snapshot(true, false).Clock.Running || s.Snapshot(true, false).Clock.Remaining != 45000 {
		t.Fatalf("reset after set used wrong remaining: %+v", s.Snapshot(true, false).Clock)
	}

	if res := s.Command(studio.Command{ID: "show-interval-timed", Action: "show", Kind: "screen", Index: 1, Confirm: true, Seconds: 120}, now+25000); !res.OK {
		t.Fatalf("timed interval failed: %s", res.Error)
	}
	snap = s.Snapshot(true, true)
	if !snap.Graphics["screen"].Clock || snap.Clock.Deadline != now+145000 || snap.Config.Slates[1].Countdown {
		t.Fatalf("interval override failed or mutated config: screen=%+v clock=%+v", snap.Graphics["screen"], snap.Clock)
	}
	screenID := snap.Graphics["screen"].ID

	targetTime := time.UnixMilli(now + 200000).UTC().Format(time.RFC3339)
	if res := s.Command(studio.Command{ID: "cd-set-target", Action: "countdown", Mode: "set", CountdownMode: "target", Target: targetTime}, now+30000); !res.OK {
		t.Fatalf("set target on active screen failed: %s", res.Error)
	}
	snap = s.Snapshot(true, true)
	if snap.Graphics["screen"].ID != screenID || !snap.Clock.Running || snap.Clock.Deadline != now+200000 || snap.Config.Countdown.Mode != "duration" {
		t.Fatalf("set target lost screen or mutated config: screen=%+v clock=%+v cfg=%+v", snap.Graphics["screen"], snap.Clock, snap.Config.Countdown)
	}

	if res := s.Command(studio.Command{ID: "show-break-override", Action: "show", Kind: "screen", Index: 5, Confirm: true, Seconds: 180}, now+35000); !res.OK {
		t.Fatalf("break override failed: %s", res.Error)
	}
	_, curCfg, _, _, _ := ws.ActiveProject()
	if s.Snapshot(true, false).Clock.Deadline != now+215000 || curCfg.Slates[5].ReturnSeconds != 300 {
		t.Fatalf("break override wrong: clock=%+v returnSeconds=%d", s.Snapshot(true, false).Clock, curCfg.Slates[5].ReturnSeconds)
	}

	if res := s.Command(studio.Command{ID: "clear-before-set", Action: "clear"}, now+40000); !res.OK {
		t.Fatal(res.Error)
	}
	if res := s.Command(studio.Command{ID: "cd-set-fresh", Action: "countdown", Mode: "set", Seconds: 75}, now+41000); !res.OK {
		t.Fatalf("fresh set failed: %s", res.Error)
	}
	snap = s.Snapshot(true, false)
	if _, ok := snap.Graphics["countdown"]; !ok || !snap.Clock.Running || snap.Clock.Deadline != now+116000 {
		t.Fatalf("fresh set did not start standalone countdown: graphics=%+v clock=%+v", snap.Graphics, snap.Clock)
	}
}

func TestMessageTakesRespectFullScreenAndPriority(t *testing.T) {
	s, _ := newTestI2PStudio(t, t.TempDir(), "test")
	start := int64(1700000000000)
	run := func(cmd studio.Command, elapsed int64) {
		t.Helper()
		s.Tick(start + elapsed)
		if err := s.Apply(cmd, start+elapsed); err != nil {
			t.Fatal(err)
		}
	}
	pinned := config.MessageDefaults()[0]
	pinned.Hold = 0
	run(studio.Command{Action: "show", Kind: "screen", Index: 1, Confirm: true}, 0)
	run(studio.Command{Action: "show", Kind: "university"}, 20)
	snap := s.Snapshot(true, false)
	if !snap.Graphics["screen"].Full || snap.Graphics["screen"].End != 0 || snap.Graphics["university"].ID == 0 {
		t.Fatal("university take changed the full-screen slate")
	}
	run(studio.Command{Action: "message", Mode: "take", Message: &pinned}, 40)
	snap = s.Snapshot(true, false)
	if snap.PendingMessage == nil || snap.Graphics["message"].ID != 0 {
		t.Fatal("message was not held behind the slate")
	}
	run(studio.Command{Action: "show", Kind: "lower", Mode: "presenter"}, 60)
	snap = s.Snapshot(true, false)
	if snap.Graphics["screen"].End != start+60 || snap.PendingMessage == nil {
		t.Fatal("manual lower take did not end the full-screen hold")
	}
	s.Tick(start + 3000)
	snap = s.Snapshot(true, false)
	if snap.PendingMessage != nil || snap.Graphics["message"].Message == nil || snap.Graphics["lower"].ID == 0 {
		t.Fatal("message and lower third should both play once the full-screen scene exits")
	}
	messageID := snap.Graphics["message"].ID
	run(studio.Command{Action: "hide", Kind: "lower"}, 3100)
	s.Tick(start + 4500)
	if s.Snapshot(true, false).Graphics["message"].ID != messageID {
		t.Fatal("clearing the lower third restarted the message")
	}
	popup := config.MessageDefaults()[5]
	popup.Mode, popup.Hold = "popup", 2
	run(studio.Command{Action: "message", Mode: "queue", Message: &popup}, 4600)
	snap = s.Snapshot(true, false)
	if len(snap.MessageQueue) != 1 || snap.Graphics["message"].Message.Hold != 0 {
		t.Fatal("manual queue changed the pinned message")
	}
	run(studio.Command{Action: "message", Mode: "next"}, 4800)
	snap = s.Snapshot(true, false)
	if len(snap.MessageQueue) != 0 || snap.Graphics["message"].Message.Mode != "popup" || snap.Graphics["message"].End == 0 {
		t.Fatal("queued popup did not replace the message with a timed take")
	}
	s.Tick(start + 8500)
	snap = s.Snapshot(true, false)
	if snap.Graphics["message"].ID != 0 || snap.Graphics["university"].ID == 0 {
		t.Fatal("popup expiry changed the logo or failed")
	}
	run(studio.Command{Action: "message", Mode: "queue", Message: &popup}, 8900)
	run(studio.Command{Action: "clear"}, 8950)
	snap = s.Snapshot(true, false)
	if len(snap.Graphics) != 0 || len(snap.MessageQueue) != 0 || snap.PendingMessage != nil {
		t.Fatal("emergency clear left queued or live messages")
	}
}

func TestNullCollectionsImportDoesNotBreakOperatorPanel(t *testing.T) {
	cfg, err := config.DecodeConfig([]byte(`{"version":1,"theme":"dark","workshopPresetAdded":true,"webinarPresetsAdded":true,"messages":null,"guests":null,"links":null,"sponsors":null,"socialPlatforms":null,"ticker":{"messages":null},"segments":null,"slates":null,"keys":null,"styles":null}`))
	if err != nil {
		t.Fatal(err)
	}
	output, err := json.Marshal(cfg)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(output, []byte(":null")) {
		t.Fatal("import returned null collections to the operator panel")
	}
	if len(cfg.Guests)+len(cfg.Slates)+len(cfg.Messages) != 0 {
		t.Fatal("explicitly empty collections repopulated automatically")
	}
}

func TestCountdownLifetimeFollowsItsGraphic(t *testing.T) {
	s, _ := newTestI2PStudio(t, t.TempDir(), "test")
	start := int64(1700000000000)
	run := func(cmd studio.Command, elapsed int64) {
		t.Helper()
		s.Tick(start + elapsed)
		if err := s.Apply(cmd, start+elapsed); err != nil {
			t.Fatal(err)
		}
	}
	run(studio.Command{Action: "show", Kind: "countdown"}, 0)
	run(studio.Command{Action: "show", Kind: "segment"}, 1000)
	snap := s.Snapshot(true, false)
	if snap.Clock != nil || snap.Graphics["countdown"].ID != 0 {
		t.Fatal("a replaced clock survived after its graphic was removed")
	}
	run(studio.Command{Action: "show", Kind: "countdown"}, 1500)
	run(studio.Command{Action: "countdown", Mode: "pause"}, 1800)
	run(studio.Command{Action: "hide", Kind: "countdown"}, 2000)
	if err := s.Apply(studio.Command{Action: "countdown", Mode: "resume"}, start+2050); err == nil {
		t.Fatal("resume restarted a countdown after its exit began")
	}
	run(studio.Command{Action: "show", Kind: "screen", Confirm: true}, 3400)
	run(studio.Command{Action: "hide", Kind: "screen"}, 4200)
	run(studio.Command{Action: "show", Kind: "countdown", Seconds: 12}, 4300)
	run(studio.Command{Action: "show", Kind: "screen", Confirm: true, Index: 2}, 4400)
	snap = s.Snapshot(true, false)
	if snap.Clock == nil || snap.Clock.Deadline != start+16300 || snap.Graphics["countdown"].ID == 0 {
		t.Fatal("replacing an exiting slate cleared the independent clock")
	}
}

func TestCountdownDurationLimitMatchesSavedSettings(t *testing.T) {
	s, _ := newTestI2PStudio(t, t.TempDir(), "test")
	start := int64(1700000000000)
	if err := s.Apply(studio.Command{Action: "show", Kind: "countdown", Seconds: config.MaxCountdownSeconds, CountdownMode: "duration"}, start); err != nil {
		t.Fatal("the maximum supported settings duration was rejected by the live cue", err)
	}
	if s.Snapshot(true, false).Clock.Deadline != start+config.MaxCountdownSeconds*1000 {
		t.Fatal("live duration differed from its saved range")
	}
	if err := s.Apply(studio.Command{Action: "show", Kind: "countdown", Seconds: config.MaxCountdownSeconds + 1}, start); err == nil {
		t.Fatal("an over-limit duration was accepted")
	}
	if err := s.Apply(studio.Command{Action: "show", Kind: "countdown", CountdownMode: "target", Target: "9999-12-29T00:00:00Z"}, start); err != nil {
		t.Fatal("a valid fixed calendar target was rejected", err)
	}
	if delay := studio.SchedulerWait(start, s.Deadline()); delay != time.Hour {
		t.Fatalf("distant target produced a %v scheduler wait", delay)
	}
}

func TestJudgingPresetsAndMigration(t *testing.T) {
	judging := config.JudgingMessagePresets()
	if len(judging) != 30 {
		t.Fatalf("expected 30 slide/judging presets, got %d", len(judging))
	}
	for _, m := range judging {
		if !m.Valid() {
			t.Fatalf("invalid judging preset %q", m.Name)
		}
		if m.Theme != "dark" || m.Hold <= 0 {
			t.Fatalf("preset %q must default to dark timed display, got theme=%q hold=%d", m.Name, m.Theme, m.Hold)
		}
	}

	legacy := config.Defaults()
	legacy.Messages = legacy.Messages[:6]
	rawMap := map[string]any{}
	rawBytes, err := json.Marshal(legacy)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(rawBytes, &rawMap); err != nil {
		t.Fatal(err)
	}
	delete(rawMap, "judgingPresetsAdded")
	body, err := json.Marshal(rawMap)
	if err != nil {
		t.Fatal(err)
	}
	migrated, err := config.DecodeConfig(body)
	if err != nil {
		t.Fatal(err)
	}
	if !migrated.JudgingPresetsAdded || len(migrated.Messages) != 36 {
		t.Fatalf("expected 36 migrated messages with judgingPresetsAdded=true, got %d (flag=%v)", len(migrated.Messages), migrated.JudgingPresetsAdded)
	}

	migrated.Messages = migrated.Messages[:10]
	saved, err := json.Marshal(migrated)
	if err != nil {
		t.Fatal(err)
	}
	reloaded, err := config.DecodeConfig(saved)
	if err != nil {
		t.Fatal(err)
	}
	if len(reloaded.Messages) != 10 {
		t.Fatalf("deleted judging presets returned after save: got %d", len(reloaded.Messages))
	}
}

func TestLogosCombinedShowAndHide(t *testing.T) {
	s, _ := newTestI2PStudio(t, t.TempDir(), "test")
	start := int64(1700000000000)
	if err := s.Apply(studio.Command{Action: "show", Kind: "logos"}, start); err != nil {
		t.Fatal(err)
	}
	snap := s.Snapshot(true, false)
	if snap.Graphics["event"].ID == 0 || snap.Graphics["university"].ID == 0 {
		t.Fatal("expected both event and university logos active simultaneously")
	}
	if err := s.Apply(studio.Command{Action: "hide", Kind: "university"}, start+200); err != nil {
		t.Fatal(err)
	}
	snap = s.Snapshot(true, false)
	if snap.Graphics["event"].End != 0 || snap.Graphics["university"].End == 0 {
		t.Fatal("hiding university should keep event active")
	}
	if err := s.Apply(studio.Command{Action: "show", Kind: "logos"}, start+1000); err != nil {
		t.Fatal(err)
	}
	if err := s.Apply(studio.Command{Action: "hide", Kind: "logos"}, start+1200); err != nil {
		t.Fatal(err)
	}
	snap = s.Snapshot(true, false)
	if snap.Graphics["event"].End == 0 || snap.Graphics["university"].End == 0 {
		t.Fatal("hiding logos should end both marks")
	}
}

func TestPromoCountdownAndAutoHide(t *testing.T) {
	rawCfg := `{"version":1,"workshopPresetAdded":true,"webinarPresetsAdded":true,"slates":[` +
		`{"heading":"هنر اقناع در ارائه ایده","logo":true,"theme":"light","mood":"promo","look":{"exit":800},"promo":{"format":"webinar","speaker":"دکتر کاشف"}}` +
		`]}`
	cfg, err := config.DecodeConfig([]byte(rawCfg))
	if err != nil {
		t.Fatal(err)
	}
	if !cfg.PromoCountdownAdded || !cfg.Slates[0].Countdown || cfg.Slates[0].ReturnSeconds != 600 ||
		cfg.Slates[0].Look.Exit == nil || *cfg.Slates[0].Look.Exit != 1300 {
		t.Fatalf("unexpected promo countdown migration: %+v", cfg.Slates[0])
	}
	cfg.Slates[0].Countdown = false
	saved, _ := json.Marshal(cfg)
	reloaded, err := config.DecodeConfig(saved)
	if err != nil || reloaded.Slates[0].Countdown {
		t.Fatalf("promo countdown opt-out lost on reload: err=%v countdown=%v", err, reloaded.Slates[0].Countdown)
	}

	s, ws := newTestI2PStudio(t, t.TempDir(), "test")
	now := int64(1700000000000)
	_, curCfg, _, _, _ := ws.ActiveProject()
	webinarIndex := -1
	for i, sl := range curCfg.Slates {
		if sl.Mood == "promo" && sl.Heading == "هنر اقناع در ارائه ایده" {
			webinarIndex = i
			break
		}
	}
	if webinarIndex < 0 {
		t.Fatal("expected webinar preset")
	}
	if err := s.Apply(studio.Command{Action: "show", Kind: "screen", Index: webinarIndex, Confirm: true}, now); err != nil {
		t.Fatal(err)
	}
	snap := s.Snapshot(true, false)
	g := snap.Graphics["screen"]
	if !g.Clock || g.Style.Exit != 1300 || snap.Clock == nil || snap.Clock.Deadline != now+600_000 {
		t.Fatalf("expected active 10:00 webinar countdown with 1300ms exit: g=%+v clock=%+v", g, snap.Clock)
	}
	if err := s.Apply(studio.Command{Action: "countdown", Mode: "set", Seconds: 45}, now+10_000); err != nil {
		t.Fatal(err)
	}
	snap = s.Snapshot(true, false)
	if snap.Clock == nil || snap.Clock.Deadline != now+55_000 || snap.Graphics["screen"].End != 0 {
		t.Fatalf("expected hot-swapped timer on live webinar: clock=%+v g=%+v", snap.Clock, snap.Graphics["screen"])
	}
	if !s.Tick(now + 55_000) {
		t.Fatal("expected tick at deadline to start auto-hide")
	}
	if end := s.Snapshot(true, false).Graphics["screen"].End; end != now+55_000 {
		t.Fatalf("expected End at deadline (%d), got %d", now+55_000, end)
	}
	if !s.Tick(now + 55_000 + 1300) {
		t.Fatal("expected tick after exit duration to clear webinar screen")
	}
	if _, stillVisible := s.Snapshot(true, false).Graphics["screen"]; stillVisible {
		t.Fatal("expected webinar screen cleared after exit transition")
	}
}

func TestBlankProfileAndWorkspaceIsolation(t *testing.T) {
	// 1. Blank profile must have zero I2P leaks and never inject presets on decode.
	blank := config.NewBlankConfig()
	rawBlank, err := json.Marshal(blank)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(rawBlank), "i2p") || strings.Contains(string(rawBlank), "جشنواره") || strings.Contains(string(rawBlank), "urmia") {
		t.Fatalf("blank config contains I2P strings: %s", rawBlank)
	}
	decodedBlank, err := config.DecodeConfigWithBrand([]byte(`{"version":1,"brand":{"builtInBrand":"none","navy":"#161B26","orange":"#3978F6","white":"#F7F8FA","ink":"#111318","safe":64,"opacity":1},"slates":[{"heading":"Custom"}],"messages":[]}`), "none")
	if err != nil || len(decodedBlank.Slates) != 1 || len(decodedBlank.Messages) != 0 {
		t.Fatalf("blank config injected unexpected presets: err=%v slates=%d msgs=%d", err, len(decodedBlank.Slates), len(decodedBlank.Messages))
	}

	// 2. Fresh workspace initializes default Blank Studio project; v1 config migrates cleanly to i2p-default.
	freshDir := t.TempDir()
	wsFresh, _, err := config.OpenWorkspace(freshDir)
	if err != nil {
		t.Fatal(err)
	}
	activeID, projects, profiles := wsFresh.IndexSnapshot()
	if activeID != "default" || len(projects) != 1 || projects[0].BuiltInBrand != "none" || len(profiles) != 2 {
		t.Fatalf("unexpected fresh workspace state: active=%s projects=%+v profiles=%d", activeID, projects, len(profiles))
	}

	v1Dir := t.TempDir()
	v1Cfg := config.NewI2PConfig()
	v1Cfg.Presenter.Name = "مجری قدیمی"
	if err := (config.ConfigStore{Dir: v1Dir}).Save(v1Cfg); err != nil {
		t.Fatal(err)
	}
	wsMig, _, err := config.OpenWorkspace(v1Dir)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(v1Dir, "config.v1-backup.json")); err != nil {
		t.Fatal("v1 backup was not created during migration")
	}
	migMeta, migCfg, _, _, err := wsMig.ActiveProject()
	if err != nil || migMeta.ID != "i2p-default" || migCfg.Brand.BuiltInBrand != "i2p" || migCfg.Presenter.Name != "مجری قدیمی" {
		t.Fatalf("v1 migration lost state: meta=%+v presenter=%+v err=%v", migMeta, migCfg.Presenter, err)
	}

	// 3. Multi-project isolation + live active safety gate + asset GC + ZIP export/import.
	dir := t.TempDir()
	st, ws := newTestI2PStudio(t, dir, "boot-1")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var wg sync.WaitGroup
	srv := &server.Server{Studio: st, Workspace: ws, Host: "127.0.0.1:18765", Ctx: ctx, Shutdown: cancel, WG: &wg}
	handler := srv.Routes()

	doReq := func(method, path string, body []byte) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, "http://"+srv.Host+path, bytes.NewReader(body))
		req.Header.Set("Origin", "http://"+srv.Host)
		req.Header.Set("X-RAYA-Control", "1")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		return w
	}

	// Create Project B from blank-studio and upload an asset for it.
	w := doReq(http.MethodPost, "/api/projects", []byte(`{"name":"رویداد ب","profileId":"blank-studio"}`))
	if w.Code != http.StatusCreated {
		t.Fatalf("create project failed (%d): %s", w.Code, w.Body.String())
	}
	var created struct {
		Project       config.ProjectMeta `json:"project"`
		Config        config.Config      `json:"config"`
		ConfigVersion uint64             `json:"configVersion"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &created)

	// Start live lower third & live badge on active Project A.
	if res := st.Command(studio.Command{ID: "live-a-1", Action: "show", Kind: "lower", Mode: "presenter"}, 1700000000000); !res.OK {
		t.Fatal(res.Error)
	}
	if res := st.Command(studio.Command{ID: "live-a-2", Action: "live", Enabled: true}, 1700000000010); !res.OK {
		t.Fatal(res.Error)
	}

	// Edit & save Project B while Project A is live; Project A must remain completely unaffected.
	created.Config.Presenter.Name = "مجری پروژه ب"
	var pngBuf bytes.Buffer
	img := image.NewNRGBA(image.Rect(0, 0, 16, 16))
	_ = png.Encode(&pngBuf, img)
	upResp := doReq(http.MethodPost, "/api/assets?name=logo.png", pngBuf.Bytes())
	var upOut map[string]string
	_ = json.Unmarshal(upResp.Body.Bytes(), &upOut)
	assetFile := upOut["asset"]
	created.Config.Brand.Logo = assetFile

	savePayload, _ := json.Marshal(map[string]any{
		"configVersion": created.ConfigVersion,
		"config":        created.Config,
	})
	if sw := doReq(http.MethodPut, "/api/projects/"+created.Project.ID, savePayload); sw.Code != http.StatusOK {
		t.Fatalf("save non-active project failed (%d): %s", sw.Code, sw.Body.String())
	}
	// Stale version rejected with 409.
	if swStale := doReq(http.MethodPut, "/api/projects/"+created.Project.ID, savePayload); swStale.Code != http.StatusConflict {
		t.Fatalf("expected 409 on stale project version, got %d", swStale.Code)
	}

	snapA := st.Snapshot(true, true)
	if snapA.ActiveProjectID != "i2p-default" || snapA.Graphics["lower"].Heading == "مجری پروژه ب" || !snapA.Live {
		t.Fatal("editing non-active project leaked into active live studio")
	}

	// Switching active project while live without confirm+clearActive must fail with 409.
	if actFail := doReq(http.MethodPost, "/api/projects/"+created.Project.ID+"/activate", []byte(`{"confirm":false,"clearActive":false}`)); actFail.Code != http.StatusConflict {
		t.Fatalf("expected 409 activating over live output, got %d", actFail.Code)
	}

	// Export Project B as ZIP and re-import it as a new project.
	expW := doReq(http.MethodGet, "/api/projects/"+created.Project.ID+"/export?format=zip", nil)
	if expW.Code != http.StatusOK {
		t.Fatalf("zip export failed: %d", expW.Code)
	}
	impW := doReq(http.MethodPost, "/api/projects/import?format=zip&name=Imported", expW.Body.Bytes())
	if impW.Code != http.StatusCreated {
		t.Fatalf("zip import failed (%d): %s", impW.Code, impW.Body.String())
	}

	// Reject ZipSlip path in ZIP import.
	var badZip bytes.Buffer
	zw := zip.NewWriter(&badZip)
	f, _ := zw.Create("../evil.txt")
	_, _ = f.Write([]byte("x"))
	_ = zw.Close()
	if badW := doReq(http.MethodPost, "/api/projects/import?format=zip", badZip.Bytes()); badW.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for ZipSlip import, got %d", badW.Code)
	}

	// Activate Project B with confirmation -> clears live output atomically and swaps activeProjectId.
	if actOK := doReq(http.MethodPost, "/api/projects/"+created.Project.ID+"/activate", []byte(`{"confirm":true,"clearActive":true}`)); actOK.Code != http.StatusOK {
		t.Fatalf("activate failed (%d): %s", actOK.Code, actOK.Body.String())
	}
	snapB := st.Snapshot(true, true)
	if snapB.ActiveProjectID != created.Project.ID || len(snapB.Graphics) != 0 || snapB.Live || !snapB.Paused || snapB.Config.Presenter.Name != "مجری پروژه ب" {
		t.Fatalf("activation did not cleanly switch and clear stage: %+v", snapB)
	}

	// Deleting active project is forbidden; deleting built-in profile is forbidden.
	if delAct := doReq(http.MethodDelete, "/api/projects/"+created.Project.ID, nil); delAct.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 deleting active project, got %d", delAct.Code)
	}
	if delProf := doReq(http.MethodDelete, "/api/profiles/blank-studio", nil); delProf.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 deleting built-in profile, got %d", delProf.Code)
	}

	// Save custom profile, delete imported project, and verify asset referenced by active Project B + profile is preserved.
	var imported struct {
		Project config.ProjectMeta `json:"project"`
	}
	_ = json.Unmarshal(impW.Body.Bytes(), &imported)
	if delImp := doReq(http.MethodDelete, "/api/projects/"+imported.Project.ID, nil); delImp.Code != http.StatusOK {
		t.Fatalf("delete imported project failed: %d", delImp.Code)
	}
	if _, err := os.Stat(filepath.Join(dir, "assets", assetFile)); err != nil {
		t.Fatal("asset GC deleted file still referenced by active project")
	}

	// PATCH rename / archive / touchOpened + duplicate + custom profile CRUD + JSON export/import.
	patchW := doReq(http.MethodPatch, "/api/projects/"+created.Project.ID, []byte(`{"name":"پروژهٔ نهایی","archived":true}`))
	if patchW.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 archiving active project, got %d", patchW.Code)
	}
	patchOK := doReq(http.MethodPatch, "/api/projects/"+created.Project.ID, []byte(`{"name":"پروژهٔ نهایی","touchOpened":true}`))
	if patchOK.Code != http.StatusOK {
		t.Fatalf("patch active rename failed (%d): %s", patchOK.Code, patchOK.Body.String())
	}
	dupW := doReq(http.MethodPost, "/api/projects/"+created.Project.ID+"/duplicate", []byte(`{"name":"نسخهٔ دوم"}`))
	if dupW.Code != http.StatusCreated {
		t.Fatalf("duplicate failed (%d): %s", dupW.Code, dupW.Body.String())
	}
	var dupOut struct {
		Project config.ProjectMeta `json:"project"`
	}
	_ = json.Unmarshal(dupW.Body.Bytes(), &dupOut)
	if archW := doReq(http.MethodPatch, "/api/projects/"+dupOut.Project.ID, []byte(`{"archived":true}`)); archW.Code != http.StatusOK {
		t.Fatalf("archive non-active failed (%d): %s", archW.Code, archW.Body.String())
	}
	jsonExpW := doReq(http.MethodGet, "/api/projects/"+dupOut.Project.ID+"/export?format=json", nil)
	if jsonExpW.Code != http.StatusOK {
		t.Fatalf("json export failed: %d", jsonExpW.Code)
	}
	if jsonImpW := doReq(http.MethodPost, "/api/projects/import?format=json&name=FromJSON", jsonExpW.Body.Bytes()); jsonImpW.Code != http.StatusCreated {
		t.Fatalf("json import failed (%d): %s", jsonImpW.Code, jsonImpW.Body.String())
	}
	profW := doReq(http.MethodPost, "/api/profiles", []byte(`{"projectId":"`+created.Project.ID+`","name":"الگوی سفارشی","description":"تست"}`))
	if profW.Code != http.StatusCreated {
		t.Fatalf("create profile failed (%d): %s", profW.Code, profW.Body.String())
	}
	var profOut struct {
		Profile config.ProfileSummary `json:"profile"`
	}
	_ = json.Unmarshal(profW.Body.Bytes(), &profOut)
	if delProfOK := doReq(http.MethodDelete, "/api/profiles/"+profOut.Profile.ID, nil); delProfOK.Code != http.StatusOK {
		t.Fatalf("delete custom profile failed: %d", delProfOK.Code)
	}

	// Oversized upload triggers 413 MaxBytesError.
	huge := make([]byte, config.MaxAssetBytes+64)
	if overW := doReq(http.MethodPost, "/api/assets?name=big.png", huge); overW.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 on >10MiB upload, got %d", overW.Code)
	}

	// QR cache hit check.
	for i := 0; i < 2; i++ {
		qrW := doReq(http.MethodGet, "/api/qr?target=https%3A%2F%2Fexample.com%2Fraya", nil)
		if qrW.Code != http.StatusOK {
			t.Fatalf("qr request %d failed: %d", i, qrW.Code)
		}
	}
}

func TestConcurrentSettingsAndLiveCuesRace(t *testing.T) {
	st, _ := newTestStudio(t, t.TempDir(), "race-boot")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go st.Run(ctx)

	var wg sync.WaitGroup
	wg.Add(3)
	go func() {
		defer wg.Done()
		for i := 0; i < 15; i++ {
			st.Command(studio.Command{ID: "cue-show-" + string(rune('a'+i)), Action: "show", Kind: "lower", Mode: "presenter"}, st.Now())
			st.Snapshot(true, true)
		}
	}()
	go func() {
		defer wg.Done()
		for i := 0; i < 10; i++ {
			cfg := config.NewBlankConfig()
			cfg.Presenter.Name = "مجری " + string(rune('A'+i))
			raw, _ := json.Marshal(cfg)
			st.Command(studio.Command{ID: "cfg-save-" + string(rune('a'+i)), Action: "settings", Config: raw, ConfigVersion: st.ConfigVersion()}, st.Now())
		}
	}()
	go func() {
		defer wg.Done()
		for i := 0; i < 20; i++ {
			_ = st.Snapshot(false, false)
			_ = st.Snapshot(true, true)
		}
	}()
	wg.Wait()
}

func TestApologyPresetAndMigration(t *testing.T) {
	i2p := config.NewI2PConfig()
	blank := config.NewBlankConfig()
	for name, slates := range map[string][]config.Slate{"i2p": i2p.Slates, "blank": blank.Slates} {
		idx := -1
		for i, sl := range slates {
			if sl.Mood == "apology" {
				idx = i
				break
			}
		}
		if idx < 0 || slates[idx].Heading == "" || slates[idx].Subtitle == "" {
			t.Fatalf("missing default apology slate in %s", name)
		}
	}
	// Migrating existing saved I2P config adds the apology slate once; deleting keeps it removed.
	legacy, err := config.DecodeConfig([]byte(`{"version":1,"theme":"dark","workshopPresetAdded":true,"webinarPresetsAdded":true,"judgingPresetsAdded":true,"promoCountdownAdded":true,"slates":[{"heading":"تست"}]}`))
	if err != nil || !legacy.ApologyPresetAdded || !legacy.ResultsTeaserAdded || len(legacy.Slates) != 3 || legacy.Slates[1].Mood != "apology" || legacy.Slates[2].Mood != "results-teaser" {
		t.Fatalf("expected apology and results-teaser slate injection: err=%v slates=%+v", err, legacy.Slates)
	}
	legacy.Slates = legacy.Slates[:1]
	saved, _ := json.Marshal(legacy)
	reloaded, err := config.DecodeConfig(saved)
	if err != nil || len(reloaded.Slates) != 1 {
		t.Fatalf("deleted apology slate reappeared: err=%v len=%d", err, len(reloaded.Slates))
	}
}

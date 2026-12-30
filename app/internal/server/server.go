package server

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"raya/internal/playout"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/skip2/go-qrcode"

	"raya/internal/config"
	"raya/internal/studio"
)

const maxQRCacheEntries = 64

// DesktopProvider exposes optional desktop-layer endpoints to the HTTP server
// without introducing a circular import between internal/server and internal/desktop.
type DesktopProvider interface {
	ListAllAssets() (any, error)
	ResolveLinkedMediaPath(id string) (filePath string, mimeType string, ok bool)
	GetDiagnosticsJSON(limit int) (any, error)
	ListIntegrationsJSON() any
}

type Server struct {
	Studio         *studio.Studio
	Workspace      *config.Workspace
	WebFS          fs.FS
	Host           string
	Ctx            context.Context
	Shutdown       context.CancelFunc
	WG             *sync.WaitGroup
	TrustedOrigins []string
	Desktop        DesktopProvider

	qrMu        sync.Mutex
	qrCache     map[string][]byte
	qrOrder     []string
	staticETags sync.Map
}

func (s *Server) isTrustedOrigin(origin string) bool {
	if origin == "" {
		return false
	}
	return slices.Contains(s.TrustedOrigins, origin)
}

func (s *Server) cspHeader() string {
	extraFrames := ""
	if len(s.TrustedOrigins) > 0 {
		extraFrames = " " + strings.Join(s.TrustedOrigins, " ")
	}
	return "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ws://" + s.Host + "; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" + extraFrames + "; object-src 'none'; base-uri 'none'; form-action 'none'"
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	s.tabletRoutes(mux)
	for route, file := range map[string]string{"/present": "overlay.html", "/control": "control.html", "/prompt": "prompt.html", "/lcd": "overlay.html", "/overlay": "overlay.html", "/preview": "preview.html"} {
		mux.HandleFunc("GET "+route, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store")
			http.ServeFileFS(w, r, s.WebFS, file)
		})
	}
	mux.HandleFunc("GET /static/", s.serveStatic)
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /ws", s.websocket)
	mux.HandleFunc("GET /api/films", s.films)
	mux.HandleFunc("POST /api/films", s.films)
	mux.HandleFunc("GET /api/films/{file}", s.films)
	mux.HandleFunc("GET /media/{name}", s.asset)
	mux.HandleFunc("GET /media-link/{id}", s.mediaLink)
	mux.HandleFunc("GET /api/assets", s.listAssets)
	mux.HandleFunc("POST /api/assets", s.upload)
	mux.HandleFunc("DELETE /api/assets/{name}", s.deleteAsset)
	mux.HandleFunc("GET /api/diagnostics", s.diagnostics)
	mux.HandleFunc("GET /api/integrations", s.listIntegrations)
	mux.HandleFunc("GET /api/qr", s.qrImage)
	mux.HandleFunc("POST /api/shutdown", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		_ = http.NewResponseController(w).Flush()
		if s.Shutdown != nil {
			s.Shutdown()
		}
	})
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/control", http.StatusSeeOther)
	})

	// Multi-project & profile routes
	mux.HandleFunc("GET /api/projects", s.listProjects)
	mux.HandleFunc("POST /api/projects", s.createProject)
	mux.HandleFunc("POST /api/projects/import", s.importProject)
	mux.HandleFunc("GET /api/projects/{id}", s.getProject)
	mux.HandleFunc("PUT /api/projects/{id}", s.saveProject)
	mux.HandleFunc("PATCH /api/projects/{id}", s.patchProject)
	mux.HandleFunc("POST /api/projects/{id}/activate", s.activateProject)
	mux.HandleFunc("POST /api/projects/{id}/duplicate", s.duplicateProject)
	mux.HandleFunc("DELETE /api/projects/{id}", s.deleteProject)
	mux.HandleFunc("GET /api/projects/{id}/export", s.exportProject)
	mux.HandleFunc("POST /api/profiles", s.createProfile)
	mux.HandleFunc("DELETE /api/profiles/{id}", s.deleteProfile)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != s.Host {
			http.Error(w, "Unexpected Host", http.StatusForbidden)
			return
		}
		origin := r.Header.Get("Origin")
		sameOrigin := origin == "http://"+s.Host
		mutating := r.Method == http.MethodPost || r.Method == http.MethodPut ||
			r.Method == http.MethodPatch || r.Method == http.MethodDelete
		hasControl := r.Header.Get("X-RAYA-Control") == "1" || r.Header.Get("X-I2P-Control") == "1"
		allowedWSOrigin := (r.URL.Path == "/ws" || (r.Method == "GET" && strings.HasPrefix(r.URL.Path, "/api/films/"))) && s.isTrustedOrigin(origin)
		if (origin != "" && !sameOrigin && !allowedWSOrigin) || (mutating && (!sameOrigin || !hasControl)) {
			http.Error(w, "Origin denied", http.StatusForbidden)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		policy := s.cspHeader()
		if r.URL.Path == "/control" {
			policy = strings.Replace(policy, "media-src 'self'", "media-src 'self' blob:", 1)
			policy = strings.Replace(policy, "connect-src 'self'", "connect-src 'self' ws://127.0.0.1:4455", 1)
		}
		w.Header().Set("Content-Security-Policy", policy)
		if !strings.HasPrefix(r.URL.Path, "/static/") && !strings.HasPrefix(r.URL.Path, "/media/") && !strings.HasPrefix(r.URL.Path, "/media-link/") && r.URL.Path != "/api/qr" {
			w.Header().Set("Cache-Control", "no-store")
		}
		mux.ServeHTTP(w, r)
	})
}

func (s *Server) serveStatic(w http.ResponseWriter, r *http.Request) {
	rel := strings.TrimPrefix(path.Clean("/"+strings.TrimPrefix(r.URL.Path, "/static/")), "/")
	if rel == "" || rel == "." || strings.HasPrefix(rel, "..") || strings.Contains(rel, "/_") || strings.HasPrefix(rel, "_") {
		http.NotFound(w, r)
		return
	}
	data, err := fs.ReadFile(s.WebFS, rel)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	etagVal, ok := s.staticETags.Load(rel)
	var etag string
	if ok {
		etag = etagVal.(string)
	} else {
		sum := sha256.Sum256(data)
		etag = `"` + hex.EncodeToString(sum[:8]) + `"`
		s.staticETags.Store(rel, etag)
	}
	ext := strings.ToLower(filepath.Ext(rel))
	switch ext {
	case ".woff2", ".ttf", ".otf", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico":
		w.Header().Set("Cache-Control", "public, max-age=86400")
	default:
		w.Header().Set("Cache-Control", "no-cache")
	}
	w.Header().Set("ETag", etag)
	if match := r.Header.Get("If-None-Match"); match != "" && (match == etag || match == "*") {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	if ct := MediaTypes[ext]; ct != "" {
		w.Header().Set("Content-Type", ct)
	} else if ext == ".js" || ext == ".mjs" {
		w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
	} else if ext == ".css" {
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
	} else if ct := mime.TypeByExtension(ext); ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func (s *Server) websocket(w http.ResponseWriter, r *http.Request) {
	role := r.URL.Query().Get("role")
	if role != "control" && role != "overlay" && role != "lcd" && role != "prompt" && role != "present" {
		http.Error(w, "Invalid role", http.StatusBadRequest)
		return
	}
	origin := r.Header.Get("Origin")
	trustedDesktop := s.isTrustedOrigin(origin)
	if origin != "http://"+s.Host && !trustedDesktop {
		http.Error(w, "A same-origin browser is required", http.StatusForbidden)
		return
	}
	control := role == "control"
	var acceptOpts *websocket.AcceptOptions
	if trustedDesktop {
		acceptOpts = &websocket.AcceptOptions{OriginPatterns: []string{"wails.localhost"}}
	}
	c, err := websocket.Accept(w, r, acceptOpts)
	if err != nil {
		return
	}
	if s.WG != nil {
		s.WG.Add(1)
		defer s.WG.Done()
	}
	defer c.CloseNow()
	c.SetReadLimit(config.MaxConfigBytes + 8192)
	ctx, cancel := context.WithCancel(s.Ctx)
	defer cancel()
	ch := make(chan studio.Ack, 16)
	if control {
		if s.WG != nil {
			s.WG.Add(1)
		}
		go s.readCommands(ctx, c, ch, cancel)
	} else {
		ctx = c.CloseRead(ctx)
	}
	sub := s.Studio.SubscribeRole(control || role == "lcd" || role == "prompt", role)
	defer s.Studio.Unsubscribe(sub)
	keepalive := time.NewTicker(25 * time.Second)
	defer keepalive.Stop()

	send := func(message any) error {
		writeCtx, done := context.WithTimeout(ctx, 4*time.Second)
		defer done()
		return wsjson.Write(writeCtx, c, message)
	}

	var lastCfgVer uint64
	var lastWSVer uint64
	var lastProjectID string
	sendState := func() error {
		curVer := s.Studio.ConfigVersion()
		curWSVer := s.Studio.WorkspaceVersion()
		curProj := s.Studio.ActiveProjectID()
		includeCfg := control && (curVer != lastCfgVer || curProj != lastProjectID)
		includeWS := control && (curWSVer != lastWSVer || curProj != lastProjectID)
		if role == "prompt" {
			return send(map[string]any{"type": "state", "boot": "prompt", "now": s.Studio.Now(), "prompt": s.Studio.PromptView()})
		}
		snap := s.Studio.SnapshotWithOptions(control, includeCfg, includeWS)
		if role == "present" {
			snap.Graphics = nil
			snap.LCD = nil
			snap.Music = nil
			snap.FX = nil
			snap.Clock = nil
		}
		if role == "lcd" {
			snap.Graphics = nil
			snap.Music = nil
			snap.FX = nil
			snap.Clock = nil
		}
		if role == "overlay" {
			snap.LCD = nil
		}
		if err := send(snap); err != nil {
			return err
		}
		if includeCfg {
			lastCfgVer = snap.ConfigVersion
			lastProjectID = snap.ActiveProjectID
		}
		if includeWS {
			lastWSVer = curWSVer
		}
		return nil
	}

	if err := sendState(); err != nil {
		return
	}
	for {
		select {
		case <-ctx.Done():
			return
		case <-sub.Event:
			if err := sendState(); err != nil {
				return
			}
		case ack := <-ch:
			if err := send(ack); err != nil {
				return
			}
		case <-keepalive.C:
			pingCtx, done := context.WithTimeout(ctx, 4*time.Second)
			err := c.Ping(pingCtx)
			done()
			if err != nil {
				return
			}
		}
	}
}

func (s *Server) readCommands(ctx context.Context, c *websocket.Conn, out chan<- studio.Ack, cancel context.CancelFunc) {
	if s.WG != nil {
		defer s.WG.Done()
	}
	defer cancel()
	for {
		kind, data, err := c.Read(ctx)
		if err != nil {
			return
		}
		var cmd studio.Command
		ack := studio.Ack{Type: "ack", Error: "ساختار فرمان معتبر نیست."}
		if kind == websocket.MessageText && json.Unmarshal(data, &cmd) == nil {
			invalidFilm := false
			if cmd.Action == "run" && cmd.Mode == "load" {
				for _, q := range cmd.List {
					if q.Kind == "film" && !s.hasFilm(q.File) {
						invalidFilm = true
						break
					}
				}
			}
			if invalidFilm || cmd.Action == "ceremony" && ((cmd.Mode == "film" && (!filmID.MatchString(cmd.Target) || !s.hasFilm(cmd.Target))) || ((cmd.Mode == "play" || strings.HasPrefix(cmd.Mode, "festival-")) && playout.AudioID.MatchString(cmd.Target) && !s.hasFilm(cmd.Target))) {
				ack.ID = cmd.ID
				ack.Error = "فایل در کتابخانه موجود نیست."
			} else {
				ack = s.Studio.Command(cmd, s.Studio.Now())
			}
		}
		select {
		case <-ctx.Done():
			return
		case out <- ack:
		}
	}
}

func (s *Server) hasFilm(id string) bool {
	if !playout.MediaID.MatchString(id) || s.Workspace == nil {
		return false
	}
	info, err := os.Lstat(filepath.Join(s.Workspace.Dir(), "films", id))
	return err == nil && info.Mode().IsRegular()
}

func (s *Server) qrImage(w http.ResponseWriter, r *http.Request) {
	target := r.URL.Query().Get("target")
	if !config.HTTPURL(target) {
		http.Error(w, "Invalid URL", http.StatusBadRequest)
		return
	}

	s.qrMu.Lock()
	if s.qrCache != nil {
		if cached, ok := s.qrCache[target]; ok {
			s.qrMu.Unlock()
			w.Header().Set("Content-Type", "image/png")
			w.Header().Set("Cache-Control", "private, max-age=3600")
			_, _ = w.Write(cached)
			return
		}
	}
	s.qrMu.Unlock()

	data, err := qrcode.Encode(target, qrcode.High, 768)
	if err != nil {
		http.Error(w, "URL too long for QR", http.StatusBadRequest)
		return
	}

	s.qrMu.Lock()
	if s.qrCache == nil {
		s.qrCache = make(map[string][]byte, maxQRCacheEntries)
	}
	if _, exists := s.qrCache[target]; !exists {
		if len(s.qrOrder) >= maxQRCacheEntries {
			evict := s.qrOrder[0]
			s.qrOrder = s.qrOrder[1:]
			delete(s.qrCache, evict)
		}
		s.qrCache[target] = data
		s.qrOrder = append(s.qrOrder, target)
	}
	s.qrMu.Unlock()

	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Cache-Control", "private, max-age=3600")
	_, _ = w.Write(data)
}

func isConflictErr(err error) bool {
	return errors.Is(err, config.ErrVersionConflict) || errors.Is(err, studio.ErrActiveOutputRequiresConfirm)
}

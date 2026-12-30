package server

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"raya/internal/studio"
)

type tabletNetwork struct {
	IP   string `json:"ip"`
	Name string `json:"name"`
}

func tabletNetworks() []tabletNetwork {
	networks := []tabletNetwork{}
	adapters, _ := net.Interfaces()
	for _, nic := range adapters {
		if nic.Flags&net.FlagUp == 0 || nic.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := nic.Addrs()
		for _, addr := range addrs {
			prefix, err := netip.ParsePrefix(addr.String())
			if err != nil {
				continue
			}
			ip := prefix.Addr().Unmap()
			if ip.Is4() && ip.IsPrivate() {
				networks = append(networks, tabletNetwork{ip.String(), nic.Name})
			}
		}
	}
	// Prefer physical Wi-Fi over virtual adapters when both are available.
	slices.SortStableFunc(networks, func(a, b tabletNetwork) int {
		score := func(name string) int {
			name = strings.ToLower(name)
			switch {
			case strings.Contains(name, "virtual"), strings.Contains(name, "vethernet"), strings.Contains(name, "vpn"):
				return 2
			case strings.Contains(name, "wi-fi"), strings.Contains(name, "wlan"):
				return 0
			default:
				return 1
			}
		}
		return score(a.Name) - score(b.Name)
	})
	return networks
}

type tabletSession struct {
	server            *http.Server
	project, ip, link string
	viewers           atomic.Int32
}

func (s *Server) tabletRoutes(mux *http.ServeMux) {
	var mu sync.Mutex
	var session *tabletSession
	stop := func() {
		if session != nil {
			session.server.Close()
			session = nil
		}
	}
	ctx := s.Ctx
	if ctx == nil {
		ctx = context.Background()
	}
	context.AfterFunc(ctx, func() {
		mu.Lock()
		defer mu.Unlock()
		stop()
	})
	mux.HandleFunc("/api/tablet", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" && r.Method != "POST" {
			http.Error(w, "Method not allowed", 405)
			return
		}
		mu.Lock()
		defer mu.Unlock()
		project := s.Studio.ActiveProjectID()
		if session != nil && session.project != project {
			stop()
		}
		networks := tabletNetworks()
		if r.Method == "POST" {
			var op struct {
				Action, IP, Project string
				Script, Message     *string
			}
			if json.NewDecoder(http.MaxBytesReader(w, r.Body, 128<<10)).Decode(&op) != nil || op.Project != project || ctx.Err() != nil {
				http.Error(w, "پروژه یا اتصال تغییر کرده است. پنجره را دوباره باز کنید.", 409)
				return
			}
			switch op.Action {
			case "start":
				if !slices.ContainsFunc(networks, func(n tabletNetwork) bool { return n.IP == op.IP }) {
					http.Error(w, "شبکهٔ خصوصی در دسترس نیست.", 400)
					return
				}
				listener, err := net.Listen("tcp4", net.JoinHostPort(op.IP, "0"))
				if err != nil {
					http.Error(w, "اتصال به شبکه ممکن نشد.", 503)
					return
				}
				stop()
				session = s.startTablet(listener, project, op.IP)
			case "stop":
				stop()
			case "send":
				if (op.Script == nil && op.Message == nil) || (op.Script != nil && len([]rune(*op.Script)) > 12000) || (op.Message != nil && len([]rune(*op.Message)) > 160) {
					http.Error(w, "طول متن یا پیام را بررسی کنید.", 400)
					return
				}
				if err := s.Studio.SetPrivatePrompt(project, op.Script, op.Message); err != nil {
					http.Error(w, err.Error(), 409)
					return
				}
			default:
				http.Error(w, "درخواست نامعتبر است.", 400)
				return
			}
		}
		state := map[string]any{"project": project, "networks": networks, "prompt": s.Studio.PromptView()}
		if session != nil {
			state["ip"] = session.ip
			state["link"] = session.link
			state["viewers"] = session.viewers.Load()
		}
		writeJSON(w, http.StatusOK, state)
	})
}

func (s *Server) startTablet(listener net.Listener, project, ip string) *tabletSession {
	raw := make([]byte, 24)
	rand.Read(raw)
	token := base64.RawURLEncoding.EncodeToString(raw)
	host := listener.Addr().String()
	t := &tabletSession{project: project, ip: ip, link: "http://" + host + "/prompt#" + token}
	// The private listener has its own allowlist. It never proxies control, project or media routes.
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
		if r.Host != host || r.Method != "GET" || r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+host {
			http.Error(w, "Forbidden", 403)
			return
		}
		switch r.URL.Path {
		case "/prompt":
			http.ServeFileFS(w, r, s.WebFS, "prompt.html")
		case "/static/base.css", "/static/assets/Vazirmatn.woff2", "/static/prompt.js":
			s.serveStatic(w, r)
		case "/feed":
			if subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte("Bearer "+token)) != 1 || project != s.Studio.ActiveProjectID() {
				http.Error(w, "Forbidden", 403)
				return
			}
			t.viewers.Add(1)
			defer t.viewers.Add(-1)
			s.tabletStream(w, r, project)
		default:
			http.NotFound(w, r)
		}
	})
	t.server = &http.Server{Handler: handler, ReadHeaderTimeout: 4 * time.Second, IdleTimeout: 15 * time.Second, MaxHeaderBytes: 8192}
	go t.server.Serve(listener)
	return t
}

func (s *Server) tabletStream(w http.ResponseWriter, r *http.Request, project string) {
	sub := s.Studio.SubscribeRole(true, "prompt")
	defer s.Studio.Unsubscribe(sub)
	w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
	control := http.NewResponseController(w)
	encoder := json.NewEncoder(w)
	heartbeat := time.NewTicker(6 * time.Second)
	defer heartbeat.Stop()
	var previous studio.Prompt
	force := true
	for {
		version := s.Studio.WorkspaceVersion()
		if project != s.Studio.ActiveProjectID() {
			return
		}
		prompt := s.Studio.PromptView()
		// Project activation clears the prompt and increments the workspace
		// version. Drop a sample raced by a switch, even when A → B → A.
		if version != s.Studio.WorkspaceVersion() {
			continue
		}
		if force || prompt != previous {
			control.SetWriteDeadline(time.Now().Add(4 * time.Second))
			if encoder.Encode(map[string]any{"now": s.Studio.Now(), "prompt": prompt}) != nil || control.Flush() != nil {
				return
			}
			control.SetWriteDeadline(time.Time{})
			previous = prompt
		}
		select {
		case <-r.Context().Done():
			return
		case <-sub.Event:
			force = false
		case <-heartbeat.C:
			force = true
		}
	}
}

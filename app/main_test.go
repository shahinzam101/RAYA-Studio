package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
	"time"

	"raya/internal/config"
	"raya/internal/server"
	"raya/internal/studio"
)

func TestStaticETagCachingAndTrustedDesktopWSOrigin(t *testing.T) {
	dir := t.TempDir()
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	st, err := studio.NewStudio(ws, "test-boot")
	if err != nil {
		t.Fatal(err)
	}
	webFS := fstest.MapFS{
		"app.js":        {Data: []byte("console.log('raya');")},
		"raya-mark.svg": {Data: []byte(`<svg xmlns="http://www.w3.org/2000/svg"/>`)},
		"control.html":  {Data: []byte("<!doctype html><html></html>")},
	}
	srv := &server.Server{
		Studio:         st,
		Workspace:      ws,
		WebFS:          webFS,
		Host:           "127.0.0.1:18765",
		TrustedOrigins: []string{"http://wails.localhost"},
	}
	h := srv.Routes()

	// JS gets no-cache + ETag; subsequent If-None-Match returns 304.
	req1 := httptest.NewRequest(http.MethodGet, "http://"+srv.Host+"/static/app.js", nil)
	w1 := httptest.NewRecorder()
	h.ServeHTTP(w1, req1)
	if w1.Code != http.StatusOK || w1.Header().Get("Cache-Control") != "no-cache" || w1.Header().Get("ETag") == "" {
		t.Fatalf("unexpected static js headers: code=%d cc=%q etag=%q", w1.Code, w1.Header().Get("Cache-Control"), w1.Header().Get("ETag"))
	}
	req2 := httptest.NewRequest(http.MethodGet, "http://"+srv.Host+"/static/app.js", nil)
	req2.Header.Set("If-None-Match", w1.Header().Get("ETag"))
	w2 := httptest.NewRecorder()
	h.ServeHTTP(w2, req2)
	if w2.Code != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified, got %d", w2.Code)
	}

	// SVG gets public, max-age=86400.
	reqSVG := httptest.NewRequest(http.MethodGet, "http://"+srv.Host+"/static/raya-mark.svg", nil)
	wSVG := httptest.NewRecorder()
	h.ServeHTTP(wSVG, reqSVG)
	if wSVG.Code != http.StatusOK || wSVG.Header().Get("Cache-Control") != "public, max-age=86400" {
		t.Fatalf("unexpected svg cache header: code=%d cc=%q", wSVG.Code, wSVG.Header().Get("Cache-Control"))
	}

	// GET /api/assets works and omits missing/foreign origin errors.
	reqAssets := httptest.NewRequest(http.MethodGet, "http://"+srv.Host+"/api/assets", nil)
	wAssets := httptest.NewRecorder()
	h.ServeHTTP(wAssets, reqAssets)
	if wAssets.Code != http.StatusOK || !bytes.Contains(wAssets.Body.Bytes(), []byte(`"assets"`)) {
		t.Fatalf("GET /api/assets failed: code=%d body=%s", wAssets.Code, wAssets.Body.String())
	}

	// Workspace-gated delta snapshot omits Projects/Profiles when includeWorkspace == false.
	delta := st.SnapshotWithOptions(true, false, false)
	deltaJSON, err := json.Marshal(delta)
	if err != nil {
		t.Fatal(err)
	}
	if len(delta.Projects) != 0 || len(delta.Profiles) != 0 || len(deltaJSON) > 1024 {
		t.Fatalf("expected compact delta <=1024B without Projects/Profiles, got %dB: %s", len(deltaJSON), string(deltaJSON))
	}

	// CSP includes media-src 'self' and frame-ancestors trusted origin.
	reqHTML := httptest.NewRequest(http.MethodGet, "http://"+srv.Host+"/control", nil)
	wHTML := httptest.NewRecorder()
	h.ServeHTTP(wHTML, reqHTML)
	csp := wHTML.Header().Get("Content-Security-Policy")
	if !bytes.Contains([]byte(csp), []byte("media-src 'self'")) || !bytes.Contains([]byte(csp), []byte("http://wails.localhost")) {
		t.Fatalf("CSP missing desktop/media directives: %s", csp)
	}

	// Ensure Server.Studio.Now never moves backward under quick checks.
	t1 := st.Now()
	time.Sleep(time.Millisecond)
	if st.Now() < t1 {
		t.Fatal("monotonic clock regressed")
	}
}

func TestProbeExistingInstanceRejectsNonRAYA(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"status":"other"}`))
	}))
	defer ts.Close()
	addr := ts.Listener.Addr().String()
	if _, ok := probeExistingInstance(addr); ok {
		t.Fatal("expected non-RAYA /health response to be rejected")
	}
}

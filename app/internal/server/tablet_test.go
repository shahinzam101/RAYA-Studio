package server

import (
	"bytes"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"raya/internal/config"
	"raya/internal/studio"
)

func TestTabletFeed(t *testing.T) {
	dir := t.TempDir()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	st, err := studio.NewStudio(ws, "test")
	if err != nil {
		t.Fatal(err)
	}
	s := Server{Studio: st, Ctx: t.Context(), WebFS: os.DirFS("../../web"), Host: "127.0.0.1:18765"}
	routes := s.Routes()
	project := st.ActiveProjectID()
	send := func(auth bool) int {
		body, _ := json.Marshal(map[string]string{"project": project, "action": "send", "script": "private-script", "message": "private-note"})
		req := httptest.NewRequest("POST", "http://"+s.Host+"/api/tablet", bytes.NewReader(body))
		req.Header.Set("Origin", "http://"+s.Host)
		if auth {
			req.Header.Set("X-RAYA-Control", "1")
		}
		w := httptest.NewRecorder()
		routes.ServeHTTP(w, req)
		return w.Code
	}
	if send(false) != 403 || send(true) != 200 {
		t.Fatal("operator access control")
	}
	snap, _ := json.Marshal(st.Snapshot(false, false))
	if bytes.Contains(snap, []byte("private-")) {
		t.Fatal("private text leaked to program")
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	session := s.startTablet(listener, project, "127.0.0.1")
	defer session.server.Close()
	_, token, found := strings.Cut(session.link, "#")
	if !found || len(token) < 30 {
		t.Fatal("missing token")
	}
	qrRequest := httptest.NewRequest("GET", "http://"+s.Host+"/api/qr?target="+url.QueryEscape(session.link), nil)
	qr := httptest.NewRecorder()
	routes.ServeHTTP(qr, qrRequest)
	if qr.Code != 200 || qr.Header().Get("Content-Type") != "image/png" || !bytes.Equal(s.qrCache[session.link], qr.Body.Bytes()) {
		t.Fatal("tablet QR must include token fragment")
	}
	client := &http.Client{Timeout: 4 * time.Second}
	base := "http://" + listener.Addr().String()
	for path, want := range map[string]int{"/control": 404, "/api/tablet": 404, "/ws": 404, "/static/pro.js": 404, "/feed": 403, "/prompt": 200, "/static/prompt.js": 200, "/static/assets/Vazirmatn.woff2": 200} {
		res, err := client.Get(base + path)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != want {
			t.Fatalf("%s: %d", path, res.StatusCode)
		}
	}
	req, _ := http.NewRequest("GET", base+"/feed", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	decoder := json.NewDecoder(res.Body)
	read := func() studio.Prompt {
		var msg struct{ Prompt studio.Prompt }
		if err := decoder.Decode(&msg); err != nil {
			t.Fatal(err)
		}
		return msg.Prompt
	}
	if prompt := read(); prompt.Notes != "private-script" || prompt.Director != "private-note" {
		t.Fatal("missing presenter content")
	}
	st.Command(studio.Command{ID: "clear-from-tablet-test", Action: "clear"}, st.Now())
	if prompt := read(); prompt.Notes != "" || prompt.Director != "" {
		t.Fatal("emergency clear did not clear presenter")
	}
	session.server.Close()
	if decoder.Decode(&struct{}{}) == nil {
		t.Fatal("revoked session still streaming")
	}
}

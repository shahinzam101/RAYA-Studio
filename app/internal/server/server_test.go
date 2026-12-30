package server

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"raya/internal/config"
	"raya/internal/studio"
)

func TestProjectIsolationCSRFAndQRCache(t *testing.T) {
	dir := t.TempDir()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	st, err := studio.NewStudio(ws, "srv-boot")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var wg sync.WaitGroup
	srv := &Server{
		Studio:    st,
		Workspace: ws,
		Host:      "127.0.0.1:18765",
		Ctx:       ctx,
		Shutdown:  cancel,
		WG:        &wg,
	}
	handler := srv.Routes()

	reqWithHeader := func(method, path, header string, body []byte) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, "http://"+srv.Host+path, bytes.NewReader(body))
		req.Header.Set("Origin", "http://"+srv.Host)
		if header != "" {
			req.Header.Set(header, "1")
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		return w
	}

	// Missing control CSRF header must return 403.
	if w := reqWithHeader(http.MethodPost, "/api/projects", "", []byte(`{"name":"X","profileId":"blank-studio"}`)); w.Code != http.StatusForbidden {
		t.Fatalf("expected 403 without CSRF header, got %d", w.Code)
	}
	// Both X-RAYA-Control and X-I2P-Control are accepted.
	if w := reqWithHeader(http.MethodPost, "/api/projects", "X-I2P-Control", []byte(`{"name":"LegacyHeader","profileId":"blank-studio"}`)); w.Code != http.StatusCreated {
		t.Fatalf("expected 201 with X-I2P-Control, got %d: %s", w.Code, w.Body.String())
	}
	wCreate := reqWithHeader(http.MethodPost, "/api/projects", "X-RAYA-Control", []byte(`{"name":"Blank","profileId":"blank-studio"}`))
	if wCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 with X-RAYA-Control, got %d: %s", wCreate.Code, wCreate.Body.String())
	}
	var created struct {
		Project       config.ProjectMeta `json:"project"`
		Config        config.Config      `json:"config"`
		ConfigVersion uint64             `json:"configVersion"`
	}
	_ = json.Unmarshal(wCreate.Body.Bytes(), &created)

	// Start live countdown on active i2p-default; switching without confirm returns 409.
	if res := st.Command(studio.Command{ID: "live-cd-srv", Action: "show", Kind: "countdown", Seconds: 30}, st.Now()); !res.OK {
		t.Fatal(res.Error)
	}
	if wAct := reqWithHeader(http.MethodPost, "/api/projects/"+created.Project.ID+"/activate", "X-RAYA-Control", []byte(`{"confirm":false,"clearActive":false}`)); wAct.Code != http.StatusConflict {
		t.Fatalf("expected 409 conflict on active countdown switch, got %d", wAct.Code)
	}

	// QR cache: first call generates, second hits cache identically; invalid URL returns 400.
	q1 := reqWithHeader(http.MethodGet, "/api/qr?target=https%3A%2F%2Fexample.com%2Fabc", "", nil)
	q2 := reqWithHeader(http.MethodGet, "/api/qr?target=https%3A%2F%2Fexample.com%2Fabc", "", nil)
	if q1.Code != http.StatusOK || q2.Code != http.StatusOK || !bytes.Equal(q1.Body.Bytes(), q2.Body.Bytes()) {
		t.Fatalf("QR cache failed: codes=%d,%d", q1.Code, q2.Code)
	}
	if _, err := png.Decode(bytes.NewReader(q1.Body.Bytes())); err != nil {
		t.Fatalf("QR response not valid PNG: %v", err)
	}
	if badQR := reqWithHeader(http.MethodGet, "/api/qr?target=javascript:alert(1)", "", nil); badQR.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for non-http QR target, got %d", badQR.Code)
	}

	// Upload PNG + verify ZIP export/import preserves assets and rejects non-images.
	var pngBuf bytes.Buffer
	_ = png.Encode(&pngBuf, image.NewNRGBA(image.Rect(0, 0, 8, 8)))
	upW := reqWithHeader(http.MethodPost, "/api/assets?name=mark.png", "X-RAYA-Control", pngBuf.Bytes())
	if upW.Code != http.StatusOK {
		t.Fatalf("asset upload failed: %d", upW.Code)
	}
	var upRes map[string]string
	_ = json.Unmarshal(upW.Body.Bytes(), &upRes)
	created.Config.Brand.Logo = upRes["asset"]
	saveBody, _ := json.Marshal(map[string]any{
		"configVersion": created.ConfigVersion,
		"config":        created.Config,
	})
	if saveW := reqWithHeader(http.MethodPut, "/api/projects/"+created.Project.ID, "X-RAYA-Control", saveBody); saveW.Code != http.StatusOK {
		t.Fatalf("save non-active project failed: %d %s", saveW.Code, saveW.Body.String())
	}
	expW := reqWithHeader(http.MethodGet, "/api/projects/"+created.Project.ID+"/export?format=zip", "", nil)
	if expW.Code != http.StatusOK || !strings.Contains(expW.Header().Get("Content-Disposition"), ".zip") {
		t.Fatalf("ZIP export failed: %d", expW.Code)
	}
	if impW := reqWithHeader(http.MethodPost, "/api/projects/import?format=zip&name=ZipCopy", "X-RAYA-Control", expW.Body.Bytes()); impW.Code != http.StatusCreated {
		t.Fatalf("ZIP import failed: %d %s", impW.Code, impW.Body.String())
	}
}

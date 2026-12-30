package server

import (
	"net/http"
	"os"
	"path/filepath"
	"raya/internal/playout"
	"regexp"
)

var filmID = regexp.MustCompile("^[0-9a-f]{64}[.](webm|mp4)$")

func (s *Server) films(w http.ResponseWriter, r *http.Request) {
	dir := filepath.Join(s.Workspace.Dir(), "films")
	if id := r.PathValue("file"); id != "" {
		if !playout.MediaID.MatchString(id) {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, filepath.Join(dir, id))
		return
	}
	if r.Method == "GET" {
		entries, _ := os.ReadDir(dir)
		items := map[string]string{}
		for _, e := range entries {
			if !playout.MediaID.MatchString(e.Name()) || !e.Type().IsRegular() {
				continue
			}
			name, _ := os.ReadFile(filepath.Join(dir, e.Name()+".txt"))
			items[e.Name()] = string(name)
		}
		writeJSON(w, 200, items)
		return
	}

	id, err := playout.Import(s.Workspace.Dir(), r.URL.Query().Get("name"), r.Body)
	if err != nil {
		writeError(w, 400, "فایل نامعتبر، بیش از ۲ گیگابایت یا فضای ذخیره‌سازی ناکافی")
		return
	}
	writeJSON(w, 200, map[string]string{"id": id})
}

package server

import (
	"bytes"
	"encoding/binary"
	"encoding/xml"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"raya/internal/config"
)

const maxRasterDimension = 4096

var MediaTypes = map[string]string{
	".png":   "image/png",
	".jpg":   "image/jpeg",
	".webp":  "image/webp",
	".svg":   "image/svg+xml",
	".woff2": "font/woff2",
	".ttf":   "font/ttf",
	".otf":   "font/otf",
}

func (s *Server) asset(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	assetPath, ok := s.Workspace.AssetPath(name)
	if !ok {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", MediaTypes[filepath.Ext(name)])
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeFile(w, r, assetPath)
}

func (s *Server) mediaLink(w http.ResponseWriter, r *http.Request) {
	if s.Desktop == nil {
		http.NotFound(w, r)
		return
	}
	id := r.PathValue("id")
	filePath, mimeType, ok := s.Desktop.ResolveLinkedMediaPath(id)
	if !ok {
		http.NotFound(w, r)
		return
	}
	if mimeType != "" {
		w.Header().Set("Content-Type", mimeType)
	}
	w.Header().Set("Cache-Control", "no-cache")
	http.ServeFile(w, r, filePath)
}

func (s *Server) listAssets(w http.ResponseWriter, _ *http.Request) {
	if s.Desktop != nil {
		items, err := s.Desktop.ListAllAssets()
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"assets": items})
		return
	}
	managed, err := s.Workspace.ListAssets()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	type fallbackItem struct {
		ID           string   `json:"id"`
		Name         string   `json:"name"`
		Mode         string   `json:"mode"`
		URL          string   `json:"url"`
		Ext          string   `json:"ext"`
		Mime         string   `json:"mime"`
		SizeBytes    int64    `json:"sizeBytes"`
		ModTime      string   `json:"modTime"`
		Available    bool     `json:"available"`
		ReferencedBy []string `json:"referencedBy"`
	}
	items := make([]fallbackItem, 0, len(managed))
	for _, a := range managed {
		items = append(items, fallbackItem{
			ID:           a.Name,
			Name:         a.Name,
			Mode:         "managed",
			URL:          "/media/" + a.Name,
			Ext:          a.Ext,
			Mime:         MediaTypes[a.Ext],
			SizeBytes:    a.SizeBytes,
			ModTime:      a.ModTime,
			Available:    true,
			ReferencedBy: a.ReferencedBy,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"assets": items})
}

func (s *Server) deleteAsset(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	err := s.Workspace.DeleteAsset(name)
	if err != nil {
		switch {
		case errors.Is(err, config.ErrAssetInUse):
			writeError(w, http.StatusConflict, err.Error())
		case errors.Is(err, os.ErrNotExist):
			writeError(w, http.StatusNotFound, "فایل یافت نشد.")
		default:
			writeError(w, http.StatusBadRequest, err.Error())
		}
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) diagnostics(w http.ResponseWriter, r *http.Request) {
	limit := 100
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 {
			limit = parsed
		}
	}
	if s.Desktop != nil {
		data, err := s.Desktop.GetDiagnosticsJSON(limit)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, data)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":   "ok",
		"overlays": s.Studio.OverlayCount(),
		"live":     s.Studio.HasLiveOutput(),
	})
}

func (s *Server) listIntegrations(w http.ResponseWriter, _ *http.Request) {
	if s.Desktop != nil {
		writeJSON(w, http.StatusOK, map[string]any{"integrations": s.Desktop.ListIntegrationsJSON()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"integrations": []any{}})
}

func (s *Server) upload(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	ext := strings.ToLower(filepath.Ext(r.URL.Query().Get("name")))
	if ext == ".jpeg" {
		ext = ".jpg"
	}
	if _, ok := MediaTypes[ext]; !ok {
		http.Error(w, "فرمت فایل پشتیبانی نمی‌شود.", http.StatusBadRequest)
		return
	}
	_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(30 * time.Second))
	r.Body = http.MaxBytesReader(w, r.Body, config.MaxAssetBytes)
	data, err := io.ReadAll(r.Body)
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			http.Error(w, "سقف اندازهٔ فایل ۱۰ مگابایت است.", http.StatusRequestEntityTooLarge)
			return
		}
		http.Error(w, "خواندن فایل انجام نشد.", http.StatusBadRequest)
		return
	}
	if !AllowedMedia(ext, data) {
		http.Error(w, "محتوای فایل قابل استفاده نیست. فایل تصویری یا فونت معتبر انتخاب کنید.", http.StatusBadRequest)
		return
	}
	name, err := s.Workspace.SaveAsset(ext, data)
	if err != nil {
		http.Error(w, "ذخیرهٔ فایل انجام نشد.", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"asset": name})
}

func AllowedMedia(ext string, data []byte) bool {
	if len(data) < 12 {
		return false
	}
	switch ext {
	case ".png", ".jpg":
		cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
		want := map[string]string{".png": "png", ".jpg": "jpeg"}[ext]
		return err == nil && format == want && cfg.Width > 0 && cfg.Height > 0 &&
			cfg.Width <= maxRasterDimension && cfg.Height <= maxRasterDimension
	case ".webp":
		return validWebP(data)
	case ".svg":
		return SafeSVG(data)
	case ".woff2":
		return len(data) > 48 && string(data[:4]) == "wOF2"
	case ".otf":
		return string(data[:4]) == "OTTO"
	case ".ttf":
		return bytes.Equal(data[:4], []byte{0, 1, 0, 0})
	}
	return false
}

func validWebP(data []byte) bool {
	if len(data) < 26 || http.DetectContentType(data) != "image/webp" {
		return false
	}
	if string(data[:4]) != "RIFF" || string(data[8:12]) != "WEBP" {
		return false
	}
	chunk := string(data[12:16])
	switch chunk {
	case "VP8 ":
		if len(data) < 30 || data[23] != 0x9d || data[24] != 0x01 || data[25] != 0x2a {
			return false
		}
		w := int(binary.LittleEndian.Uint16(data[26:28]) & 0x3fff)
		h := int(binary.LittleEndian.Uint16(data[28:30]) & 0x3fff)
		return w > 0 && h > 0 && w <= maxRasterDimension && h <= maxRasterDimension
	case "VP8L":
		if len(data) < 25 || data[20] != 0x2f {
			return false
		}
		bits := binary.LittleEndian.Uint32(data[21:25])
		w := int(bits&0x3fff) + 1
		h := int((bits>>14)&0x3fff) + 1
		return w > 0 && h > 0 && w <= maxRasterDimension && h <= maxRasterDimension
	case "VP8X":
		if len(data) < 30 {
			return false
		}
		w := int(data[24]) | int(data[25])<<8 | int(data[26])<<16 + 1
		h := int(data[27]) | int(data[28])<<8 | int(data[29])<<16 + 1
		return w > 0 && h > 0 && w <= maxRasterDimension && h <= maxRasterDimension
	}
	return false
}

func SafeSVG(data []byte) bool {
	if len(data) > 2<<20 {
		return false
	}
	allowed := " svg g path rect circle ellipse line polyline polygon defs lineargradient radialgradient stop clippath mask pattern use symbol title desc text tspan "
	reader := xml.NewDecoder(bytes.NewReader(data))
	depth, roots := 0, 0
	for {
		token, err := reader.Token()
		if err == io.EOF {
			return roots == 1 && depth == 0
		}
		if err != nil {
			return false
		}
		switch t := token.(type) {
		case xml.Directive:
			return false
		case xml.ProcInst:
			if t.Target != "xml" {
				return false
			}
		case xml.StartElement:
			name := strings.ToLower(t.Name.Local)
			if !strings.Contains(allowed, " "+name+" ") || depth > 80 {
				return false
			}
			if depth == 0 {
				if name != "svg" {
					return false
				}
				roots++
			}
			depth++
			for _, attr := range t.Attr {
				key := strings.ToLower(attr.Name.Local)
				val := strings.ToLower(strings.TrimSpace(attr.Value))
				if strings.HasPrefix(key, "on") || key == "style" || key == "base" ||
					(key == "href" && !strings.HasPrefix(val, "#")) ||
					(strings.Contains(val, "url(") && !strings.HasPrefix(val, "url(#")) {
					return false
				}
			}
		case xml.EndElement:
			depth--
		case xml.CharData:
			if depth == 0 && len(bytes.TrimSpace(t)) > 0 {
				return false
			}
		}
	}
}

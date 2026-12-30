package server

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"raya/internal/config"
)

func (s *Server) listProjects(w http.ResponseWriter, _ *http.Request) {
	activeID, projects, profiles := s.Workspace.IndexSnapshot()
	writeJSON(w, http.StatusOK, map[string]any{
		"activeProjectId": activeID,
		"projects":        projects,
		"profiles":        profiles,
	})
}

func (s *Server) createProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		ProfileID   string `json:"profileId"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "ساختار درخواست معتبر نیست.")
		return
	}
	meta, cfg, ver, err := s.Workspace.CreateProject(req.Name, req.Description, req.ProfileID)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProfileNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusCreated, map[string]any{
		"project":       meta,
		"config":        cfg,
		"configVersion": ver,
	})
}

func (s *Server) getProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	meta, cfg, ver, warn, err := s.Workspace.GetProject(id)
	if err != nil {
		status := http.StatusInternalServerError
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	if id == s.Studio.ActiveProjectID() {
		ver = s.Studio.ConfigVersion()
	}
	resp := map[string]any{
		"project":       meta,
		"config":        cfg,
		"configVersion": ver,
	}
	if warn != "" {
		resp["warning"] = warn
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) saveProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	id := r.PathValue("id")
	body, err := io.ReadAll(io.LimitReader(r.Body, config.MaxConfigBytes+8192))
	if err != nil {
		writeError(w, http.StatusBadRequest, "خواندن درخواست انجام نشد.")
		return
	}
	var req struct {
		ConfigVersion uint64          `json:"configVersion"`
		Name          *string         `json:"name"`
		Config        json.RawMessage `json:"config"`
	}
	if err := json.Unmarshal(body, &req); err != nil || len(req.Config) == 0 {
		writeError(w, http.StatusBadRequest, "ساختار تنظیمات پروژه معتبر نیست.")
		return
	}
	existingMeta, _, _, _, err := s.Workspace.GetProject(id)
	if err != nil {
		status := http.StatusInternalServerError
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	nextCfg, err := config.DecodeConfigWithBrand(req.Config, existingMeta.BuiltInBrand)
	if err != nil {
		writeError(w, http.StatusBadRequest, fmt.Sprintf("تنظیمات معتبر نیست: %v", err))
		return
	}

	var (
		meta   config.ProjectMeta
		newVer uint64
	)
	if id == s.Studio.ActiveProjectID() {
		meta, newVer, err = s.Studio.SaveActiveProjectConfig(id, req.ConfigVersion, req.Name, nextCfg)
	} else {
		meta, newVer, err = s.Workspace.SaveProjectConfig(id, req.ConfigVersion, req.Name, nextCfg)
		if err == nil {
			s.Studio.BroadcastWorkspaceChange()
		}
	}
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrVersionConflict) {
			status = http.StatusConflict
		} else if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"project":       meta,
		"config":        nextCfg,
		"configVersion": newVer,
	})
}

func (s *Server) patchProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	id := r.PathValue("id")
	var req struct {
		Name        *string `json:"name"`
		Description *string `json:"description"`
		Archived    *bool   `json:"archived"`
		TouchOpened bool    `json:"touchOpened"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "ساختار درخواست معتبر نیست.")
		return
	}
	meta, err := s.Workspace.PatchProject(id, req.Name, req.Description, req.Archived, req.TouchOpened)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusOK, map[string]any{"project": meta})
}

func (s *Server) activateProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	id := r.PathValue("id")
	var req struct {
		Confirm     bool `json:"confirm"`
		ClearActive bool `json:"clearActive"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<10)).Decode(&req); err != nil && !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "ساختار درخواست معتبر نیست.")
		return
	}
	meta, cfg, ver, err := s.Studio.ActivateProject(id, req.Confirm, req.ClearActive)
	if err != nil {
		status := http.StatusBadRequest
		if isConflictErr(err) {
			status = http.StatusConflict
		} else if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"activeProjectId": meta.ID,
		"project":         meta,
		"config":          cfg,
		"configVersion":   ver,
	})
}

func (s *Server) duplicateProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	id := r.PathValue("id")
	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&req); err != nil && !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "ساختار درخواست معتبر نیست.")
		return
	}
	meta, cfg, ver, err := s.Workspace.DuplicateProject(id, req.Name)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusCreated, map[string]any{
		"project":       meta,
		"config":        cfg,
		"configVersion": ver,
	})
}

func (s *Server) deleteProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	removed, err := s.Workspace.DeleteProject(id)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":            true,
		"removedAssets": config.NonNilSlice(removed),
	})
}

func (s *Server) exportProject(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	format := strings.ToLower(r.URL.Query().Get("format"))
	if format == "" {
		format = "json"
	}
	switch format {
	case "json":
		data, meta, err := s.Workspace.ExportProjectJSON(id)
		if err != nil {
			status := http.StatusInternalServerError
			if errors.Is(err, config.ErrProjectNotFound) {
				status = http.StatusNotFound
			}
			writeError(w, status, err.Error())
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="raya-project-%s.json"`, meta.ID))
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(data)
	case "zip":
		data, meta, err := s.Workspace.ExportProjectZIP(id)
		if err != nil {
			status := http.StatusInternalServerError
			if errors.Is(err, config.ErrProjectNotFound) {
				status = http.StatusNotFound
			}
			writeError(w, status, err.Error())
			return
		}
		w.Header().Set("Content-Type", "application/zip")
		w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="raya-project-%s.zip"`, meta.ID))
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(data)
	default:
		writeError(w, http.StatusBadRequest, "فرمت خروجی پشتیبانی نمی‌شود.")
	}
}

func (s *Server) importProject(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(45 * time.Second))
	r.Body = http.MaxBytesReader(w, r.Body, config.MaxZipBytes)
	body, err := io.ReadAll(r.Body)
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "اندازهٔ فایل واردشده بیش از سقف مجاز است.")
			return
		}
		writeError(w, http.StatusBadRequest, "خواندن فایل ورودی انجام نشد.")
		return
	}
	name := r.URL.Query().Get("name")
	format := strings.ToLower(r.URL.Query().Get("format"))
	isZip := format == "zip" || strings.Contains(strings.ToLower(r.Header.Get("Content-Type")), "zip") || bytes.HasPrefix(body, []byte("PK\x03\x04"))

	var (
		meta config.ProjectMeta
		cfg  config.Config
		ver  uint64
	)
	if isZip {
		meta, cfg, ver, err = s.Workspace.ImportProjectZIP(name, body, AllowedMedia)
	} else {
		meta, cfg, ver, err = s.Workspace.ImportProjectJSON(name, body)
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusCreated, map[string]any{
		"project":       meta,
		"config":        cfg,
		"configVersion": ver,
	})
}

func (s *Server) createProfile(w http.ResponseWriter, r *http.Request) {
	defer r.Body.Close()
	var req struct {
		ProjectID   string `json:"projectId"`
		Name        string `json:"name"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "ساختار درخواست معتبر نیست.")
		return
	}
	prof, err := s.Workspace.CreateProfile(req.ProjectID, req.Name, req.Description)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProjectNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusCreated, map[string]any{"profile": prof})
}

func (s *Server) deleteProfile(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.Workspace.DeleteProfile(id); err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, config.ErrProfileNotFound) {
			status = http.StatusNotFound
		}
		writeError(w, status, err.Error())
		return
	}
	s.Studio.BroadcastWorkspaceChange()
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

//go:build desktop

package main

import (
	"bytes"
	"context"
	"io/fs"
	"net/http"
	"path"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"raya/internal/desktop"
	"raya/internal/diagnostics"
)

const desktopBuildAvailable = true

const singleInstanceID = "raya-studio-desktop-9f4e2a1c-7b3d-4e81-a6c2"

type wailsBridge struct {
	ctx context.Context
}

func toWailsFilters(filters []desktop.DialogFilter) []runtime.FileFilter {
	if len(filters) == 0 {
		return nil
	}
	out := make([]runtime.FileFilter, 0, len(filters))
	for _, f := range filters {
		if strings.TrimSpace(f.Pattern) == "" {
			continue
		}
		out = append(out, runtime.FileFilter{
			DisplayName: f.DisplayName,
			Pattern:     f.Pattern,
		})
	}
	return out
}

func (b *wailsBridge) OpenFileDialog(title, defaultDir string, filters []desktop.DialogFilter) (string, error) {
	return runtime.OpenFileDialog(b.ctx, runtime.OpenDialogOptions{
		Title:            title,
		DefaultDirectory: defaultDir,
		Filters:          toWailsFilters(filters),
	})
}

func (b *wailsBridge) OpenMultipleFilesDialog(title, defaultDir string, filters []desktop.DialogFilter) ([]string, error) {
	return runtime.OpenMultipleFilesDialog(b.ctx, runtime.OpenDialogOptions{
		Title:            title,
		DefaultDirectory: defaultDir,
		Filters:          toWailsFilters(filters),
	})
}

func (b *wailsBridge) OpenDirectoryDialog(title, defaultDir string) (string, error) {
	return runtime.OpenDirectoryDialog(b.ctx, runtime.OpenDialogOptions{
		Title:            title,
		DefaultDirectory: defaultDir,
	})
}

func (b *wailsBridge) SaveFileDialog(title, defaultDir, defaultName string, filters []desktop.DialogFilter) (string, error) {
	return runtime.SaveFileDialog(b.ctx, runtime.SaveDialogOptions{
		Title:            title,
		DefaultDirectory: defaultDir,
		DefaultFilename:  defaultName,
		Filters:          toWailsFilters(filters),
	})
}

func (b *wailsBridge) ClipboardSetText(text string) error {
	return runtime.ClipboardSetText(b.ctx, text)
}

func (b *wailsBridge) BrowserOpenURL(url string) error {
	runtime.BrowserOpenURL(b.ctx, url)
	return nil
}

func (b *wailsBridge) WindowMinimize() {
	runtime.WindowMinimise(b.ctx)
}

func (b *wailsBridge) WindowToggleMaximize() {
	runtime.WindowToggleMaximise(b.ctx)
}

func (b *wailsBridge) WindowIsMaximized() bool {
	return runtime.WindowIsMaximised(b.ctx)
}

func (b *wailsBridge) WindowClose() {
	runtime.Quit(b.ctx)
}

func (b *wailsBridge) WindowGetPosition() (int, int) {
	return runtime.WindowGetPosition(b.ctx)
}

func (b *wailsBridge) WindowGetSize() (int, int) {
	return runtime.WindowGetSize(b.ctx)
}

func (b *wailsBridge) WindowSetTitle(title string) {
	runtime.WindowSetTitle(b.ctx, title)
}

func (b *wailsBridge) EmitEvent(name string, payload any) {
	runtime.EventsEmit(b.ctx, name, payload)
}

func (b *wailsBridge) Quit() {
	runtime.Quit(b.ctx)
}

type memFile struct {
	name string
	data *bytes.Reader
	size int64
}

func (f *memFile) Stat() (fs.FileInfo, error) { return memFileInfo{name: f.name, size: f.size}, nil }
func (f *memFile) Read(p []byte) (int, error) { return f.data.Read(p) }
func (f *memFile) Close() error               { return nil }

type memFileInfo struct {
	name string
	size int64
}

func (i memFileInfo) Name() string       { return i.name }
func (i memFileInfo) Size() int64        { return i.size }
func (i memFileInfo) Mode() fs.FileMode  { return 0444 }
func (i memFileInfo) ModTime() time.Time { return time.Time{} }
func (i memFileInfo) IsDir() bool        { return false }
func (i memFileInfo) Sys() any           { return nil }

type memDirEntry struct {
	info memFileInfo
}

func (e memDirEntry) Name() string               { return e.info.Name() }
func (e memDirEntry) IsDir() bool                { return false }
func (e memDirEntry) Type() fs.FileMode          { return 0 }
func (e memDirEntry) Info() (fs.FileInfo, error) { return e.info, nil }

// desktopFS satisfies Wails v2's requirement for a root index.html without modifying web/.
type desktopFS struct {
	base      fs.FS
	indexHTML []byte
}

func (d desktopFS) Open(name string) (fs.File, error) {
	clean := strings.TrimPrefix(path.Clean("/"+name), "/")
	if clean == "" {
		clean = "."
	}
	if clean == "index.html" || clean == "control.html" {
		return &memFile{
			name: clean,
			data: bytes.NewReader(d.indexHTML),
			size: int64(len(d.indexHTML)),
		}, nil
	}
	return d.base.Open(clean)
}

func (d desktopFS) ReadDir(name string) ([]fs.DirEntry, error) {
	clean := strings.TrimPrefix(path.Clean("/"+name), "/")
	if clean == "" {
		clean = "."
	}
	entries, err := fs.ReadDir(d.base, clean)
	if err != nil {
		return nil, err
	}
	if clean == "." {
		hasIndex := false
		for _, e := range entries {
			if e.Name() == "index.html" {
				hasIndex = true
				break
			}
		}
		if !hasIndex {
			entries = append(entries, memDirEntry{info: memFileInfo{name: "index.html", size: int64(len(d.indexHTML))}})
		}
	}
	return entries, nil
}

func isDesktopOrigin(origin string) bool {
	return origin == "" || origin == "http://wails.localhost" || origin == "wails://wails.localhost"
}

func injectServerMeta(raw, metaTag []byte) []byte {
	if idx := bytes.Index(bytes.ToLower(raw), []byte("</head>")); idx >= 0 {
		var buf bytes.Buffer
		buf.Grow(len(raw) + len(metaTag))
		buf.Write(raw[:idx])
		buf.Write(metaTag)
		buf.Write(raw[idx:])
		return buf.Bytes()
	}
	return raw
}

func runDesktopApp(
	appCtx context.Context,
	cancel context.CancelFunc,
	webFS fs.FS,
	apiHandler http.Handler,
	host string,
	svc *desktop.Service,
	logger *diagnostics.Logger,
) error {
	serverURL := "http://" + host
	bounds := svc.GetWindowBounds()
	initWidth := bounds.Width
	initHeight := bounds.Height
	if initWidth < 480 {
		initWidth = 1440
	}
	if initHeight < 640 {
		initHeight = 900
	}

	var (
		mu       sync.Mutex
		wailsCtx context.Context
	)

	controlHTML, err := fs.ReadFile(webFS, "control.html")
	if err != nil {
		return err
	}
	metaTag := []byte(`<meta name="raya-server-url" content="` + serverURL + `">` + "\n")
	controlHTML = injectServerMeta(controlHTML, metaTag)
	previewHTML, _ := fs.ReadFile(webFS, "preview.html")
	if len(previewHTML) > 0 {
		previewHTML = injectServerMeta(previewHTML, metaTag)
	}
	overlayHTML, _ := fs.ReadFile(webFS, "overlay.html")
	if len(overlayHTML) > 0 {
		overlayHTML = injectServerMeta(overlayHTML, metaTag)
	}

	middleware := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			p := r.URL.Path
			switch {
			case p == "/health" ||
				strings.HasPrefix(p, "/api/") ||
				strings.HasPrefix(p, "/media/") ||
				strings.HasPrefix(p, "/media-link/"):
				if !isDesktopOrigin(r.Header.Get("Origin")) {
					http.Error(w, "Origin denied", http.StatusForbidden)
					return
				}
				clone := r.Clone(r.Context())
				clone.Host = host
				clone.Header = r.Header.Clone()
				// Proxy desktop requests in-process as loopback same-origin while preserving CSRF header checks.
				clone.Header.Set("Origin", serverURL)
				apiHandler.ServeHTTP(w, clone)
				return

			case p == "/" || p == "/control" || p == "/control.html":
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				w.Header().Set("Cache-Control", "no-store")
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write(controlHTML)
				return

			case p == "/preview":
				if len(previewHTML) > 0 {
					w.Header().Set("Content-Type", "text/html; charset=utf-8")
					w.Header().Set("Cache-Control", "no-store")
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write(previewHTML)
					return
				}
				clone := r.Clone(r.Context())
				clone.URL.Path = "/preview.html"
				next.ServeHTTP(w, clone)
				return

			case p == "/overlay" || p == "/present":
				if len(overlayHTML) > 0 {
					w.Header().Set("Content-Type", "text/html; charset=utf-8")
					w.Header().Set("Cache-Control", "no-store")
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write(overlayHTML)
					return
				}
				clone := r.Clone(r.Context())
				clone.URL.Path = "/overlay.html"
				next.ServeHTTP(w, clone)
				return

			case strings.HasPrefix(p, "/static/"):
				rel := path.Clean("/" + strings.TrimPrefix(p, "/static/"))
				if strings.Contains(rel, "/_") || strings.HasPrefix(rel, "/_") {
					http.NotFound(w, r)
					return
				}
				clone := r.Clone(r.Context())
				clone.URL.Path = rel
				next.ServeHTTP(w, clone)
				return
			}
			next.ServeHTTP(w, r)
		})
	}

	saveBounds := func(ctx context.Context) {
		if ctx == nil {
			return
		}
		maxed := runtime.WindowIsMaximised(ctx)
		if maxed {
			prev := svc.GetWindowBounds()
			if prev.Width < 480 {
				prev.Width = initWidth
			}
			if prev.Height < 640 {
				prev.Height = initHeight
			}
			prev.Maximized = true
			_ = svc.SaveWindowBounds(prev)
			return
		}
		x, y := runtime.WindowGetPosition(ctx)
		w, h := runtime.WindowGetSize(ctx)
		if w >= 480 && h >= 640 {
			_ = svc.SaveWindowBounds(desktop.WindowBounds{
				X:         x,
				Y:         y,
				Width:     w,
				Height:    h,
				Maximized: false,
			})
		}
	}

	wvUserData := desktop.DefaultWebView2DataDir()
	logger.Info("desktop", "wails.start", "Starting Wails v2 frameless window", map[string]any{
		"serverUrl":  serverURL,
		"wvUserData": wvUserData,
		"width":      initWidth,
		"height":     initHeight,
		"maximized":  bounds.Maximized,
	})

	runErr := wails.Run(&options.App{
		Title:            "RAYA Studio Pro",
		Width:            initWidth,
		Height:           initHeight,
		MinWidth:         480,
		MinHeight:        640,
		Frameless:        true,
		StartHidden:      true,
		BackgroundColour: options.NewRGBA(14, 15, 17, 255),
		AssetServer: &assetserver.Options{
			Assets:     desktopFS{base: webFS, indexHTML: controlHTML},
			Middleware: middleware,
		},
		DragAndDrop: &options.DragAndDrop{
			EnableFileDrop:     true,
			DisableWebViewDrop: true,
		},
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: singleInstanceID,
			OnSecondInstanceLaunch: func(data options.SecondInstanceData) {
				mu.Lock()
				ctx := wailsCtx
				mu.Unlock()
				if ctx == nil {
					return
				}
				runtime.WindowUnminimise(ctx)
				runtime.WindowShow(ctx)
				runtime.WindowSetAlwaysOnTop(ctx, true)
				runtime.WindowSetAlwaysOnTop(ctx, false)
				runtime.EventsEmit(ctx, "desktop:second-instance", map[string]any{
					"args": data.Args,
				})
			},
		},
		Windows: &windows.Options{
			WebviewUserDataPath: wvUserData,
			ResizeDebounceMS:    16,
			Theme:               windows.SystemDefault,
			DisablePinchZoom:    true,
			DisableWindowIcon:   false,
		},
		Bind: []any{
			svc,
		},
		OnStartup: func(ctx context.Context) {
			mu.Lock()
			wailsCtx = ctx
			mu.Unlock()
			svc.SetBridge(&wailsBridge{ctx: ctx})
			runtime.OnFileDrop(ctx, func(x, y int, paths []string) {
				runtime.EventsEmit(ctx, "desktop:file-drop", map[string]any{
					"x":     x,
					"y":     y,
					"paths": paths,
				})
			})
			// Ensure POST /api/shutdown or OS signal cleanly closes the Wails window too.
			go func() {
				select {
				case <-appCtx.Done():
					runtime.Quit(ctx)
				case <-ctx.Done():
				}
			}()
		},
		OnDomReady: func(ctx context.Context) {
			if bounds.Maximized {
				runtime.WindowMaximise(ctx)
			} else if bounds.Valid {
				runtime.WindowSetPosition(ctx, bounds.X, bounds.Y)
			}
			runtime.WindowShow(ctx)
		},
		OnBeforeClose: func(ctx context.Context) bool {
			saveBounds(ctx)
			return false
		},
		OnShutdown: func(ctx context.Context) {
			logger.Info("desktop", "wails.shutdown", "Desktop window closed", nil)
			cancel()
			// Allow HTTP server brief moment to drain.
			time.Sleep(50 * time.Millisecond)
		},
	})
	cancel()
	return runErr
}

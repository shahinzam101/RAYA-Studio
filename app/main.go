package main

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"

	"raya/internal/config"
	"raya/internal/desktop"
	"raya/internal/diagnostics"
	"raya/internal/integrations"
	"raya/internal/server"
	"raya/internal/studio"
)

//go:embed web
var embedded embed.FS

var (
	version               = "0.19.2-dev"
	buildDate             = "unknown"
	errDesktopUnavailable = errors.New("this binary was built without the desktop GUI tag; run with -server-only or use RAYA-Studio.exe")
)

type desktopHTTPAdapter struct {
	svc *desktop.Service
}

func (a desktopHTTPAdapter) ListAllAssets() (any, error) {
	return a.svc.ListAllAssets()
}

func (a desktopHTTPAdapter) ResolveLinkedMediaPath(id string) (string, string, bool) {
	return a.svc.ResolveLinkedMediaPath(id)
}

func (a desktopHTTPAdapter) GetDiagnosticsJSON(limit int) (any, error) {
	return a.svc.GetDiagnostics(limit)
}

func (a desktopHTTPAdapter) ListIntegrationsJSON() any {
	return a.svc.ListIntegrations()
}

func main() {
	if err := run(); err != nil {
		log.Print(err)
		if shouldShowFailureDialog() {
			showFailure(err.Error())
		}
		os.Exit(1)
	}
}

func shouldShowFailureDialog() bool {
	for _, name := range []string{"headless", "server-only", "no-browser", "diagnose", "version", "print-defaults"} {
		if f := flag.Lookup(name); f != nil && f.Value.String() == "true" {
			return false
		}
	}
	return true
}

func run() error {
	addr := flag.String("addr", "127.0.0.1:18765", "HTTP address on the loopback interface")
	data := flag.String("data-dir", "", "explicit data directory override (disables AppData migration)")
	noBrowser := flag.Bool("no-browser", false, "start without opening the operator panel")
	headless := flag.Bool("headless", false, "run HTTP/WS server only without GUI window or browser")
	serverOnly := flag.Bool("server-only", false, "run HTTP/WS server only without Wails desktop window")
	portable := flag.Bool("portable", false, "force portable ./data and ./logs next to executable")
	diagnose := flag.Bool("diagnose", false, "print runtime, storage, WebView2, and drive health JSON and exit")
	showVersion := flag.Bool("version", false, "print version metadata JSON and exit")
	migratePortable := flag.Bool("migrate-portable", false, "non-destructively copy portable ./data into AppData and exit")
	printDefaults := flag.Bool("print-defaults", false, "write the example configuration to stdout and exit")
	profile := flag.String("profile", "blank", "default profile for -print-defaults (blank by default)")
	flag.Parse()

	if *showVersion {
		mode := "server-only"
		if desktopBuildAvailable {
			mode = "desktop"
		}
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		return enc.Encode(map[string]any{
			"name":      "RAYA Studio",
			"version":   version,
			"buildDate": buildDate,
			"goVersion": runtime.Version(),
			"os":        runtime.GOOS,
			"arch":      runtime.GOARCH,
			"mode":      mode,
		})
	}

	if *printDefaults {
		encoder := json.NewEncoder(os.Stdout)
		encoder.SetIndent("", "  ")
		if config.IncludeFestivalPreset && strings.EqualFold(*profile, "i2p") {
			return encoder.Encode(config.NewI2PConfig())
		}
		return encoder.Encode(config.NewBlankConfig())
	}

	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exeDir := filepath.Dir(exe)
	isServerOnly := *headless || *serverOnly || !desktopBuildAvailable
	if *headless {
		*noBrowser = true
	}

	storage := desktop.ResolveStorage(exeDir, *data, *portable, isServerOnly)
	if *migratePortable {
		res, merr := desktop.CopyPortableToAppData(storage.PortableDir, storage.AppDataDir)
		if merr != nil {
			return merr
		}
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		return enc.Encode(res)
	}

	modeName := "desktop"
	if *headless {
		modeName = "headless"
	} else if isServerOnly {
		modeName = "server-only"
	}

	if *diagnose {
		logger, _ := diagnostics.New(diagnostics.Options{RingCapacity: 50})
		reg := integrations.NewDefaultRegistry()
		svc := desktop.NewService(desktop.Config{
			AppInfo: desktop.AppInfo{
				Name:        "RAYA Studio",
				Version:     version,
				BuildDate:   buildDate,
				Mode:        modeName,
				StorageMode: storage.Mode,
				DataDir:     storage.ActiveDataDir,
				LogsDir:     storage.LogsDir,
				ExeDir:      exeDir,
			},
			Storage:       storage,
			MediaLinks:    desktop.OpenMediaLinksStore(storage.ActiveDataDir),
			Logger:        logger,
			Integrations:  reg,
			ValidateMedia: server.AllowedMedia,
		})
		bundle, derr := svc.GetDiagnostics(50)
		if derr != nil {
			return derr
		}
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		return enc.Encode(bundle)
	}

	host, _, err := net.SplitHostPort(*addr)
	if err != nil || host != "127.0.0.1" {
		return errors.New("آدرس سرور باید در رابط محلی 127.0.0.1 باشد")
	}

	logger, lerr := diagnostics.New(diagnostics.Options{
		Dir:          storage.LogsDir,
		MirrorStderr: isServerOnly,
	})
	if lerr != nil {
		// Fallback to in-memory ring buffer rather than failing launch on unwritable log dir.
		logger, _ = diagnostics.New(diagnostics.Options{MirrorStderr: isServerOnly})
	}
	defer logger.Close()
	slog.SetDefault(slog.New(logger.SlogHandler("core")))

	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		if existingControlURL, ok := probeExistingInstance(*addr); ok {
			logger.Info("core", "instance.existing", "RAYA Studio is already running", map[string]any{
				"url": existingControlURL,
			})
			if isServerOnly && !*noBrowser {
				openBrowser(existingControlURL)
			}
			return nil
		}
		return fmt.Errorf("پورت %s در دسترس نیست. اگر برنامه باز است همان پنل را استفاده کنید. (%w)", *addr, err)
	}
	defer listener.Close()

	workspace, wsWarn, err := config.OpenWorkspace(storage.ActiveDataDir)
	if err != nil {
		return fmt.Errorf("پوشهٔ داده قابل استفاده نیست: %w", err)
	}
	if wsWarn != "" {
		logger.Warn("storage", "workspace.warning", wsWarn, map[string]any{"dataDir": storage.ActiveDataDir})
	}

	signalCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	ctx, cancel := context.WithCancel(signalCtx)
	defer cancel()

	st, err := studio.NewStudio(workspace, hex.EncodeToString(randomBytes(12)))
	if err != nil {
		return fmt.Errorf("راه‌اندازی استودیو انجام نشد: %w", err)
	}
	webFS, err := fs.Sub(embedded, "web")
	if err != nil {
		return err
	}

	actualHost := listener.Addr().String()
	reg := integrations.NewDefaultRegistry()
	mediaLinks := desktop.OpenMediaLinksStore(storage.ActiveDataDir)
	desktopSvc := desktop.NewService(desktop.Config{
		AppInfo: desktop.AppInfo{
			Name:        "RAYA Studio",
			Version:     version,
			BuildDate:   buildDate,
			Mode:        modeName,
			StorageMode: storage.Mode,
			ServerURL:   "http://" + actualHost,
			WSURL:       "ws://" + actualHost + "/ws",
			DataDir:     storage.ActiveDataDir,
			LogsDir:     storage.LogsDir,
			ExeDir:      exeDir,
		},
		Storage:      storage,
		Workspace:    workspace,
		MediaLinks:   mediaLinks,
		Logger:       logger,
		Integrations: reg,
		Hooks: desktop.StudioHooks{
			OverlayCount:       st.OverlayCount,
			HasLiveOutput:      st.HasLiveOutput,
			Integrations:       reg.List,
			OnWorkspaceChanged: st.BroadcastWorkspaceChange,
		},
		ValidateMedia: server.AllowedMedia,
	})

	var trustedOrigins []string
	if !isServerOnly {
		trustedOrigins = []string{"http://wails.localhost", "wails://wails.localhost"}
	}

	var wg sync.WaitGroup
	srv := &server.Server{
		Studio:         st,
		Workspace:      workspace,
		WebFS:          webFS,
		Host:           actualHost,
		Ctx:            ctx,
		Shutdown:       cancel,
		WG:             &wg,
		TrustedOrigins: trustedOrigins,
		Desktop:        desktopHTTPAdapter{svc: desktopSvc},
	}
	handler := srv.Routes()
	httpServer := &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}

	wg.Add(1)
	go func() {
		defer wg.Done()
		st.Run(ctx)
	}()

	shutdownDone := make(chan struct{})
	go func() {
		defer close(shutdownDone)
		<-ctx.Done()
		timeout, release := context.WithTimeout(context.Background(), 4*time.Second)
		defer release()
		_ = httpServer.Shutdown(timeout)
	}()

	url := "http://" + actualHost + "/control"
	logger.Info("core", "server.started", "RAYA Studio server listening", map[string]any{
		"url":         url,
		"mode":        modeName,
		"storageMode": storage.Mode,
		"dataDir":     storage.ActiveDataDir,
	})

	if !isServerOnly {
		serveErrCh := make(chan error, 1)
		go func() {
			err := httpServer.Serve(listener)
			if errors.Is(err, http.ErrServerClosed) {
				err = nil
			}
			serveErrCh <- err
		}()

		desktopErr := runDesktopApp(ctx, cancel, webFS, handler, actualHost, desktopSvc, logger)
		cancel()
		<-shutdownDone
		waitForWG(&wg, 3*time.Second)
		if desktopErr != nil {
			return desktopErr
		}
		return <-serveErrCh
	}

	if !*noBrowser {
		openBrowser(url)
	}
	err = httpServer.Serve(listener)
	if errors.Is(err, http.ErrServerClosed) {
		<-shutdownDone
		waitForWG(&wg, 3*time.Second)
		return nil
	}
	return err
}

func waitForWG(wg *sync.WaitGroup, timeout time.Duration) {
	waitDone := make(chan struct{})
	go func() {
		wg.Wait()
		close(waitDone)
	}()
	select {
	case <-waitDone:
	case <-time.After(timeout):
	}
}

func probeExistingInstance(addr string) (string, bool) {
	client := &http.Client{Timeout: 500 * time.Millisecond}
	req, err := http.NewRequest(http.MethodGet, "http://"+addr+"/health", nil)
	if err != nil {
		return "", false
	}
	resp, err := client.Do(req)
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", false
	}
	var payload struct {
		Status string `json:"status"`
	}
	if json.NewDecoder(resp.Body).Decode(&payload) != nil || payload.Status != "ok" {
		return "", false
	}
	return "http://" + addr + "/control", true
}

func openBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		log.Printf("Open the operator panel manually: %s (%v)", url, err)
		return
	}
	go func() {
		_ = cmd.Wait()
	}()
}

func randomBytes(size int) []byte {
	data := make([]byte, size)
	if _, err := rand.Read(data); err != nil {
		panic(err)
	}
	return data
}

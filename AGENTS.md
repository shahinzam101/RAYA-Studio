# RAYA Studio agent instructions

Read this file, [PROJECT_CONTEXT.md](docs/project/PROJECT_CONTEXT.md), [HANDOFF.md](docs/project/HANDOFF.md), and [TASKS.md](docs/project/TASKS.md) before changing any files. Check `git status --short --branch` and inspect the implementation and current diffs. The repository is the shared source of truth for Codex, Google Antigravity, and other contributors.

Run Go, Node and Windows build commands from app/. Source paths below are relative to that directory. The Go module uses go.sum and -mod=readonly.

## Product and architecture

- **RAYA Studio** (`RAYA / رایا`, *"Your creative companion."*) is a portable, multi-project graphics operator station for live events and broadcasts. A hardware switcher handles cameras and audio; OBS Studio composites a single transparent graphics Browser Source above the program feed.
- Windows 10 and 11 x64 are the primary deployment targets. Build one offline executable (`dist/RAYA/RAYA.exe`) with Go (`raya` module), embedded HTML, CSS, SVG, and Vanilla JavaScript modules. Use local WebSockets, REST endpoints, and portable JSON/ZIP bundles. Keep dependencies small and pinned.
- Preserve the loopback address `127.0.0.1:18765` and the `/control`, `/overlay`, `/preview`, `/health`, `/ws`, `/media/{name}`, `/api/assets`, `/api/qr`, and `/api/shutdown` routes. Preview must remain isolated. The Go scheduler (`internal/studio`) owns active live state, deadlines, collisions, and emergency hide.
- Root `main.go` embeds `web/` and wires `internal/config` (workspace index `data/studio.json`, per-project stores `data/projects/<id>/config.json`, reusable profiles `blank-studio` / `i2p-festival`, ZIP/JSON bundles, v1→v2 migration), `internal/studio` (active project playout, monotonic-backed countdown, off-lock persistence), and `internal/server` (HTTP/WS transport, QR cache, project/profile endpoints accepting `X-RAYA-Control: 1` and legacy `X-I2P-Control: 1`). `references/` holds original I2P branding references, `licenses/` contains notices, `docs/` holds architecture/schema guides, `dist/` is generated, and `data/` contains runtime state.
- Keep saved project configuration separate from ephemeral live state and from non-active project editing (`editingProjectId !== activeProjectId`). Validate inbound commands, asset uploads, and ZIP imports; write configuration atomically; and recover cleanly from corruption. Fresh processes start transparent with automation paused. Do not change OBS scenes, audio, or streaming settings.

## Design and performance

- Keep App Theme (`Light #F7F8FA` / `Dark #111318` / `System`, accent `#3978F6`, stored in `localStorage["raya.appTheme"]`) strictly independent of per-project Broadcast Theme (`light` / `dark` / `event` / `atmosphere` and `Brand` tokens).
- Keep the `i2p-festival` profile's original I2P and Urmia University assets and proportions intact when `builtInBrand === "i2p"`, and keep `blank-studio` (`builtInBrand === "none"`) completely free of I2P/Urmia artwork or copy. Keep full-screen scenes minimalist with ample negative space and a bare Persian timer. Preserve Persian-first RTL controls and isolate Latin URLs, usernames, and mixed text.
- Use restrained, interruptible directional reveals with stable holds. Keep animated elements compositor-friendly and pause/remove work when hidden (`.inactive-source`, `.designing`). Preserve the transparency of `/overlay`, including during reconnect and restart.
- Keep design edits in the private preview until an explicit save (`PUT /api/projects/{id}`). Reuse the shared graphics renderer (`web/graphics.js`) and 1920 × 1080 anchors (`web/studio-ui.js`). Read [REDESIGN.md](docs/project/REDESIGN.md) and [docs/THEME_SYSTEM.md](docs/THEME_SYSTEM.md) for the appearance, assets, and layout workflow.

## Working and completion

- Continue unfinished work and preserve the behavior that already works. Never discard changes from another contributor. Coordinate ownership before editing overlapping files concurrently. Obtain user approval before changing the stack and avoid broad rewrites.
- Run `gofmt -w` on edited Go files, `go test -race -count=1 ./...`, `go vet ./...`, and `node --check` across `web/*.js`. Run locally with `go run . -data-dir .\.test-data`. For an isolated test add `-no-browser -addr 127.0.0.1:18766`. Build the x64 release with `cmd /c build.bat` (`dist\RAYA\RAYA.exe`). The app should remain runnable after each milestone.
- Finish P0 first, then P1, then P2. For production verification, exercise multi-project/profile isolation, active-switch safety confirmation, Preview/LIVE separation, rapid replay and hide, emergency clearing, persistence, reconnection, offline startup, transparent OBS output, and actual laptop load.
- Update `docs/project/HANDOFF.md`, `docs/project/TASKS.md`, and `CHANGELOG.md` before finishing. Record failures, assumptions, and unverified behavior. Call work complete only after implementation and verification. Use meaningful milestone commits when appropriate. Never push without explicit user permission.

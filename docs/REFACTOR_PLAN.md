# RAYA Studio — Staged Refactor Plan

This plan sequences the transformation of `I2P Broadcast Studio` into `RAYA Studio` across **Stages 2–6** with strict non-overlapping file ownership, backward-compatible contracts, and explicit verification gates.

---

## 1. Stage Roadmap & File Ownership

### Stage 2 — Backend Core Refactor, Multi-Project Store & Profiles
**Goal:** Split the Go monolith into `internal/config`, `internal/studio`, `internal/server`, implement `data/studio.json` + per-project storage + built-in profiles (`blank-studio`, `i2p-festival`) + idempotent v1→v2 migration + ZIP/JSON export/import + concurrency/broadcast fixes.

- **`go-architect` owns:**
  - `go.mod` (preserve offline `vendor/` compatibility; keep module buildable offline)
  - `main.go` (root `//go:embed web`, flags, `WaitGroup` shutdown, `"RAYA Studio"` startup log)
  - `dialog_windows.go`, `dialog_other.go` (`"RAYA Studio"` dialog title + `UTF16PtrFromString` err check)
  - `internal/config/*` (extracted from `config.go` & `message.go`: `Config`, `StudioIndex`, `Profile`, `ProjectStore`, v1→v2 migration, `blank-studio` vs `i2p-festival` defaults, `styles: null` guard, Windows rename retry, ZIP bundle import/export, asset GC)
  - `internal/studio/*` (extracted from `studio.go`: `Studio`, active-only playout, `activeProject` switch gate, monotonic countdown base, off-lock persistence, config-version-gated WS snapshots)
  - `internal/server/*` (HTTP/WS routes, `/api/projects*`, `/api/profiles*`, LRU-cached `/api/qr`, WebP/upload `MaxBytesError` hardening, `X-RAYA-Control` + `X-I2P-Control` compat)
  - Remove legacy root `studio.go`, `config.go`, `message.go` after extraction, and update `studio_test.go` (or package tests).
- **Gate:** `go test -race -count=1 ./...` & `go vet ./...` pass; v1 `data/config.json` migrates losslessly; `Blank Studio` saves/reloads with zero I2P preset injection; editing Project B never mutates live Project A.

### Stage 3 — Graphics Engine Hardening, Brand Decoupling & Asset Optimization
**Goal:** Fix WAAPI lifecycle/idle/compositor bugs, remove unused/oversized I2P binary bloat, and gate I2P/Urmia fallback artwork cleanly behind `builtInBrand === "i2p"`.

- **`gfx-engineer` owns:**
  - `web/graphics.js`, `web/lower-motion.js`, `web/message-graphics.js`, `web/overlay-layout.js`, `web/silk.js`, `web/output.js`
  - `web/base.css`, `web/graphics.css`, `web/scenes.css`, `web/workshop.css`, `web/message-graphics.css`
  - `web/overlay.html`, `web/preview.html`
  - `web/assets/*` (remove unused `urmia-university.jpg`, optimize `i2p-logo.png` size while preserving visual quality, add RAYA favicon/app icon assets; keep `Vazirmatn.woff2`, `social/*.svg`, `preview-stage.webp`, and I2P profile artwork intact)
- **Key Deliverables:**
  - Fix `layer.leaving` / `fill: "both"` stuck visibility on reused IDs & exit-test recovery.
  - Cancel child WAAPI animations on interruption; pause infinite marquees & `.promo-timer-dot` under `.inactive-source` / `.designing`; eliminate 1s tick layout thrashing; optimize `promo` blur & exit mask performance.
  - Support `raya-preview` / `raya-preview-exit` alongside `i2p-preview` / `i2p-preview-exit`.
  - Gate `defaultLogo` / `universityLogo` / `wordmark` / `"جشنوارهٔ ایده تا محصول"` copy strictly on `brand.builtInBrand === "i2p"`, and replace hardcoded `portrait-cutout` slug checks with declarative metadata.
- **Gate:** `node --check` passes; 1080p Chrome render shows zero dropped frames/leak across rapid `show`/`hide`/`exit-test`; `Blank Studio` renders zero I2P/Urmia leaks; `I2P Festival` renders full parity.

### Stage 4 — RAYA Design System, Independent App Theme & Control Studio Modularization
**Goal:** Rebrand `/control` to **RAYA Studio** (`RAYA / رایا`, `"Your creative companion."`), implement independent `Light / Dark / System` App Theme (`#F7F8FA` / `#111318` / `#3978F6`), modularize `control.js`/`control.css`/`editors.js`, and wire Multi-Project + Profiles UI with active/editing isolation.

- **`design-lead` owns (Design Tokens, Shell HTML/CSS, Theme & Project UX):**
  - `web/control.html` (RAYA Studio title, favicon links, `/static/theme-init.js` head script, RAYA masthead + Project Switcher pill, editing-project context banner, Light/Dark/System App Theme switcher in Setup)
  - `web/theme-init.js` (pre-paint FOUC-free theme & `<meta name="theme-color">` resolver)
  - `web/tokens.css`, `web/shell.css`, `web/live.css`, `web/design.css`, `web/setup.css`, `web/jalali-picker.css` (split from `web/control.css`, applying `#F7F8FA` / `#111318` / `#3978F6` App Theme tokens and 390px OBS dock responsiveness)
  - `web/studio-ui.js` (separate `appThemes` vs `broadcastThemes`, shared placement/defaults helpers, event-agnostic labels)
  - `web/projects-ui.js` (Projects & Profiles Manager modal/drawer, JSON & ZIP import/export triggers, safe On-Air activation confirmation)
- **`fe-architect` owns (Control State Store, Modular JS & Shared Widgets):**
  - `web/api.js`, `web/store.js`, `web/control.js` (lean bootstrap), `web/live-deck.js`, `web/countdown-card.js`, `web/preview-model.js`
  - `web/form-primitives.js`, `web/editors.js` (event-agnostic labels when `builtInBrand !== "i2p"`), `web/layout-editor.js`, `web/message-desk.js` (slide deck visible only when judging presets exist), `web/jalali-picker.js` (clean redundant ternary), `web/transport.js`
  - Remove legacy `web/control.css` once split stylesheets are wired in `control.html`.
- **Note on coordination:** Stage 4 edits between `design-lead` (HTML/CSS/theme/projects-ui) and `fe-architect` (JS store/modules/editors) use explicit interfaces (`store.js` project/draft actions, `data-app-theme` attribute, and `projects-ui.js` mount hooks) so files never overlap.
- **Gate:** `node --check` passes across all `web/*.js`; zero console/404 errors on `/control`; `Light`/`Dark`/`System` switches instantaneously without dirtying project config; 390px OBS dock layout has `scrollWidth <= 390`; editing Project B in Design/Setup leaves Project A `/overlay` untouched.

### Stage 5 — Build Packaging, Docs & Comprehensive QA Verification
**Goal:** Package `dist/RAYA-Studio/RAYA.exe`, update user/agent documentation, and run full Go, Chrome 1920x1080 & 390px, persistence/migration, and performance regression verification.

- **`qa-engineer` owns:**
  - Automated Go unit/integration tests (`internal/...`, `studio_test.go`): project isolation, active-project switch safety gate, v1→v2 migration, `Blank Studio` vs `I2P Festival` parity, primary+backup+index corruption recovery, Persian Windows paths with ZWNJ, ZIP export/import, `-race` concurrent stress.
  - Headless Chrome E2E & performance verification at `1920x1080` and `390x844` (comparing against Stage 1 baseline in `#32`).
  - `TEST_REPORT.md` update with measured results and explicit limitations.
- **`go-architect` / `design-lead` finalize:**
  - `build.bat` (builds `dist/RAYA-Studio/RAYA.exe`, copies licenses/docs, runs `-print-defaults` for both profiles or sample config).
  - `README-FA.txt`, `AGENTS.md`, `HANDOFF.md`, `TASKS.md`, `CHANGELOG.md`, `.agent/rules/*`.

---

## 2. API & WebSocket Contract Changes

### 2.1 Backward-Compatible Routes (Preserved)
| Route | Behavior |
|---|---|
| `GET /control`, `/overlay`, `/preview`, `/health` | Unchanged URLs; `/overlay` reflects **only** `activeProject` |
| `GET /ws?role=control\|overlay` | Unchanged query param & command ACK protocol |
| `GET /media/{name}`, `POST /api/assets`, `GET /api/qr`, `POST /api/shutdown` | Preserved; POST/PUT/DELETE accept `X-RAYA-Control: 1` **or** `X-I2P-Control: 1` |

### 2.2 New Project & Profile Endpoints (`internal/server`)
All mutating routes require `Host == 127.0.0.1:<port>`, same-origin `Origin`, and `X-RAYA-Control: 1` (or `X-I2P-Control: 1`):

- `GET /api/projects` → `{ activeProjectId, projects: ProjectSummary[], profiles: ProfileSummary[] }`
- `POST /api/projects` → `{ name, profileId }` → creates new project from built-in or custom profile → `201 { project, config, configVersion }`
- `GET /api/projects/{id}` → `{ project, config, configVersion }` (reads any project safely without affecting `Studio` live state)
- `PUT /api/projects/{id}` → `{ configVersion, name?, config }` → validates & atomically saves; if `id == activeProjectId`, updates live `Studio.cfg` (preserving on-air elements); if `id != activeProjectId`, writes only to `data/projects/{id}/config.json` (`409` on `configVersion` mismatch)
- `POST /api/projects/{id}/activate` → `{ confirm, clearActive }` → rejects `409` if live graphics/clock/`LIVE` badge exist and `!clearActive || !confirm`; otherwise atomically clears live stage, pauses automation, switches `activeProjectId`, and broadcasts WS snapshot
- `POST /api/projects/{id}/duplicate` → `{ name? }` → clones project config & metadata
- `DELETE /api/projects/{id}` → deletes non-active project (`400` if `id == activeProjectId`) and runs safe asset ref-check GC
- `GET /api/projects/{id}/export?format=json|zip` → downloads portable `.json` or `.zip` bundle (with referenced `assets/*`)
- `POST /api/projects/import` → imports `.json` or `.zip` bundle as a new project (validating all assets via `allowedMedia` on ZIP import!)
- `POST /api/profiles` → `{ projectId, name, description }` → saves reusable custom profile
- `DELETE /api/profiles/{id}` → deletes custom profile (`400` for built-in `i2p-festival` / `blank-studio`)

### 2.3 WebSocket Snapshot & Command Updates
- `Snapshot` adds `ActiveProjectID string`, `Projects []ProjectSummary` (control-only), `Profiles []ProfileSummary` (control-only).
- `Snapshot.Config` is included on initial WS connect and whenever `configVersion` or `activeProjectId` changes (eliminating 1 MiB re-transmission on every clock/cue tick).
- Existing WS `settings` / `restore` commands remain supported on `activeProjectId` for backward compatibility, while `control` UI uses `PUT /api/projects/{id}` for unified active/non-active project saving.

---

## 3. Verification Gates (Must Pass Before Stage Completion)
1. **Static & Build Gate:** `gofmt -w`, `go vet ./...`, `go test -race -count=1 ./...`, `node --check` on all JS modules, `cmd /c build.bat` producing `dist/RAYA-Studio/RAYA.exe`.
2. **Migration & Isolation Gate:** Real v1 `data/config.json` upgrades cleanly to `i2p-default` (`builtInBrand: "i2p"`); `Blank Studio` shows zero I2P/Urmia/judging artifacts; editing Project B in Design/Setup produces zero WS state changes or visual glitches on live Project A `/overlay`.
3. **Theme & Responsive Gate:** App Theme (`Light #F7F8FA` / `Dark #111318` / `System`, `#3978F6`) toggles cleanly with zero FOUC and zero config dirtying; Broadcast Themes render faithfully; `/control` at `390×844` has zero horizontal overflow (`scrollWidth <= 390`).
4. **Performance & Graphics Gate:** 1080p headless Chrome & OBS Browser Source transparency (`alpha == 0` when idle), paused animations when hidden, exit-test & rapid replay recovery, and memory/FPS at or better than Stage 1 baseline.

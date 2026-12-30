# Technical Audit — I2P Broadcast Studio (Baseline for RAYA Studio)

**Audit Scope:** Full read-only baseline audit of `e:\I2P-Broadcast-Studio` (commit `473fb63`, branch `checkpoint/pre-raya-baseline`) covering Go backend, frontend architecture, graphics/performance, product/design system, and QA reliability.

---

## 1. Baseline Verification & Performance Metrics

### 1.1 Go Build, Vet & Test Suite
Measured on Windows (`windows/amd64`, Go `1.27.1`, `CGO_ENABLED=1`, `go.mod` targeting `go 1.23.0`):

| Check | Result | Timing / Details |
| :--- | :--- | :--- |
| `go vet ./...` | **PASS** | Exit code `0` |
| `go test -v -count=1 ./...` | **PASS** | `19/19` tests pass in `0.229s` |
| `go test -race -count=1 ./...` | **PASS** | `19/19` tests pass in `1.343s`–`1.463s` |
| Binary size (`dist/I2P-Broadcast-Studio/I2P-Broadcast.exe`) | `10,223,104` bytes | `~9.75 MiB` (`CGO_ENABLED=0`, `-trimpath -ldflags "-s -w"`, embeds `web/`) |

### 1.2 Server Startup, Resource Usage & WebSocket Latency
Measured against isolated `dist\I2P-Broadcast-Studio\I2P-Broadcast.exe` using `-no-browser` and temporary `-data-dir` (without modifying production `dist/data`):

| Metric | Measurement | Notes |
| :--- | :--- | :--- |
| `-print-defaults` CLI execution | `15.1 ms` | Cold/warm process spawn & JSON stdout |
| Startup to `/health` `200 OK` (5 runs) | `19.85 ms` min / `20.96 ms` p50 / `30.92 ms` p95 / `49.08 ms` max (`mean 28.23 ms`) | Single-run cold start measured `94.1 ms` |
| Persian `-data-dir` (`مسیر-تست-رایا`) | **PASS** | Starts & creates `assets\` cleanly |
| Server Idle Memory / CPU (0 clients) | `12.00–12.04 MB` WorkingSet, `45.60–45.66 MB` Private, `0.00%` CPU | `8` threads, `121` handles |
| Server Active Memory / CPU (WS + Chrome 1080p) | `17.45–19.05 MB` WorkingSet, `51.12–53.59 MB` Private, `0.00%` CPU | Measured over 2s windows |
| WS `control -> ack` roundtrip (30 cmds) | `0.71 ms` min / `0.88 ms` p50 / `1.66 ms` p95 / `2.15 ms` max (`mean 1.05 ms`) | Local loopback |
| WS `control -> overlay` state propagation (30 cmds) | `0.32 ms` min / `0.39 ms` p50 / `1.13 ms` p95 / `2.23 ms` max (`mean 0.57 ms`) | End-to-end broadcast |

### 1.3 Headless Chrome 1920×1080 Render Baseline
Measured in `chrome.exe` over 2s `rAF` windows per scene (`0` dropped frames `>20ms` or `>33ms`; `/control` HTTP `200` with `0` console errors):

| Scene | FPS | Frame Time (Mean / Max) | JS Heap | DOM Nodes | Active Anims | Style Recalcs | Chrome Tree Memory (WS / Priv) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `overlay_idle_empty` | `143.51` | `6.97 ms` / `13.1 ms` | `0.91 MB` | `14` | `0` | — | `576.84 MB` / `342.52 MB` |
| `lower_plus_logos_plus_qr` | `144.00` | `6.94 ms` / `11.1 ms` | `1.21 MB` | `39` | `11` | — | `595.52 MB` / `338.75 MB` |
| `message_crawl_plus_logos` | `144.01` | `6.94 ms` / `8.0 ms` | `1.68 MB` | `33` | `5` | `401` | `615.70 MB` / `352.46 MB` |
| `screen_soon_countdown_silk_particles` | `143.51` | `6.97 ms` / `13.8 ms` | `1.27 MB` | `97` | `19` | `759` | `684.30 MB` / `583.80 MB` |
| `screen_workshop_promo_qr` | `142.99` | `6.99 ms` / `17.3 ms` | `1.45 MB` / `—` | `115` | `17` | `1218` | `778.82 MB` / `732.46 MB` |

> [!NOTE]
> `screen_workshop_promo_qr` exhibits a notable GPU/compositor memory climb (`778.82 MB` WS / `732.46 MB` Private) and high style recalculations (`1218`) driven by `backdrop-filter: blur(20px)`, multi-layer `silk.js` SVGs, and the unresized `1536×1024` `i2p-logo.png`.

---

## 2. Existing Working Features Inventory (Regression Baseline)

All capabilities below currently work and must remain functional (with I2P-specific content isolated into the built-in `I2P Festival` profile):

- **Server & Protocol (`main.go`, `studio.go`, `config.go`, `message.go`)**:
  - Loopback-only (`127.0.0.1`) HTTP + WebSocket server with `Host`, `Origin`, and `X-I2P-Control: 1` CSRF guard.
  - `Cache-Control: no-store` on HTML/static routes; content-addressed immutable `/media/{name}` with SHA-256 naming and safe upload validation (PNG, JPEG, WebP, sanitized SVG, WOFF2, OTF, TTF).
  - Stateless `/api/qr` PNG generator; `/api/shutdown` graceful server shutdown.
  - Multi-tab optimistic locking via `configVersion`; `/overlay` auto-reload on `boot` change, 2s disconnect blanking, and `.inactive-source` ambient pause on OBS hide (`obsSourceVisibleChanged` / `visibilitychange`).
- **Live Operator Desk (`web/control.html`, `web/control.js`, `web/message-desk.js`)**:
  - **Lower Thirds (`lower`)**: Presenter + up to 500 searchable/importable/exportable guests; `minimal` / `editorial` / `event` variants; optional guest/host logo; independent `host` / `guest` canvas layouts.
  - **Social (`social`)**: Direct website/Instagram/Telegram cues + grouped (`together`) or sequential platform playback + auto-repeat scheduler.
  - **Brand Marks (`logos` / `event` / `university`)**: Coexistent top-right / top-left marks, configurable variant/opacity/scale/animation, plus manual `LIVE` badge.
  - **Sponsors (`sponsor`), QR (`qr`), Ticker (`ticker`), Segment (`segment`)**: Prev/next + auto sponsor rotation, 180–540px QR panels, static/scrolling ticker, segment headers.
  - **Countdown & Integrated Scene Clock (`countdown` / `screen`)**: Server-authoritative `duration` (1s–30d) and `target` (RFC3339 + Shamsi `jalali-picker.js`) and `break` return timer; live `set` / `pause` / `resume` / `reset` without mutating saved config; compact or fullscreen; `autoHide` at zero.
  - **Message Desk (`message`)**: 4 display modes (`bar`, `crawl`, `highlight`, `popup`), `dark`/`light`/`event` themes, 1–6 lines, pinned (`hold=0`) or timed hold, 20-item queue (`take`/`queue`/`next`/`hide`/`clear`), `pendingMessage` deferral behind full-screen slates, 36 presets (including 10-slide judging deck), search, CRUD/reorder, and `fitLiveOverlays` collision avoidance.
  - **Full-Screen Slates (`screen`)**: Confirmation gate, 9 slates (`soon`, `interval`, `technical`, `ending`, `thanks`, `break`, `workshop`, 2× `webinar` promo), per-scene `SceneLook`, `Promo` speaker cards, and `ReturnSeconds`.
- **Preview & Design (`web/preview.html`, `web/layout-editor.js`)**:
  - Private 16:9 `/preview` iframe with safe-area guides, exit-transition test (`آزمون خروج`), and preview clear.
  - Interactive drag, resize, arrow-key nudge (`Shift` 10px), guide snapping (`Alt` bypass), 9 anchors, X/Y/scale/opacity/variant/spacing controls, dual-logo lockup presets (`balanced`/`left`/`right`/`split`), and sponsor playlist preview.
- **Setup (`web/editors.js`)**:
  - 10 accordion editors, JSON export/import, restore defaults, configurable hotkeys (`F1`–`F7`, `Esc`), and 4 broadcast themes.

---

## 3. Audit Findings by Severity

### Critical Findings

#### C1. Single Flat `config.json` & Single `Studio.cfg` Prevent Multi-Project Isolation and Safe Background Editing
- **What is wrong**: `configStore` (`config.go:578-627`) reads/writes a single `data/config.json` + `config.backup.json` + `data/assets/`. `Studio` (`studio.go:106-108,304-323`) stores one `cfg` backing both `/overlay` live output and `/control` Setup/Design `draft`. Saving Setup or Design edits always mutates the live program config.
- **Why it matters**: Operators cannot manage multiple shows/events or safely prepare/edit Project B while Project A stays on-air on `/overlay` without risk of overwriting or leaking cues.
- **Where**: `config.go:578-627`, `studio.go:106-108,304-323`, `main.go:67-73,79,288,313`.
- **Proposed solution**: Introduce a workspace index (`data/studio.json` v2) tracking `activeProjectId`, `projects[]`, and `profiles[]` alongside per-project directories (`data/projects/<id>/config.json` + `config.backup.json`) and a shared content-addressed `data/assets/` store. Keep `Studio` bound strictly to `activeProject`, while non-active projects (`editingProjectId !== activeProjectId`) read/write via project-scoped REST (`GET/PUT /api/projects/{id}` with per-project `configVersion`). Require explicit confirmation to clear active live output when switching `activeProjectId`. Automatically migrate legacy `data/config.json` into an initial `I2P Festival` project (`builtInBrand: "i2p"`).
- **Implementation risk**: High — touches persistence, HTTP/WS APIs, and control UI state flow; concurrent edits to a non-active project across tabs must enforce per-project `configVersion`.
- **How it will be tested**: Integration tests verifying: (1) editing Project B leaves Project A `/overlay`, `s.graphics`, `s.clock`, and `s.cfg` untouched; (2) deleting `activeProjectId` or built-in profiles is rejected; (3) legacy v1 `data/config.json` migrates losslessly; (4) switching active project clears live output atomically after confirmation.

#### C2. Software Shell, Executable & Assets Hardcoded as I2P Broadcast Studio
- **What is wrong**: Browser page titles, masthead logo/wordmark, subtitle, Windows failure dialog, server startup log, build script output, and missing favicons identify the application itself as `I2P Broadcast Studio` instead of **RAYA Studio** (`RAYA / رایا`, tagline `"Your creative companion."`).
- **Why it matters**: RAYA Studio is an event-agnostic broadcast graphics tool; I2P Festival is a specific event profile, not the software identity.
- **Where**: `web/control.html:10,17-18`, `web/overlay.html:12`, `web/preview.html:12`, `main.go:104`, `dialog_windows.go:10`, `build.bat:15-27`, `go.mod:1`, `web/assets/` (no RAYA favicon/icon).
- **Proposed solution**: Rebrand shell chrome, titles, server log, Windows `MessageBoxW` title, favicons, and `build.bat` artifacts to **RAYA Studio** (`dist/RAYA-Studio/RAYA.exe`). Rename internal headers/messages (`X-I2P-Control` -> `X-RAYA-Control`, `i2p-preview*` -> `raya-preview*`) with temporary backward-compatible header acceptance in Go middleware if needed during rollout.
- **Implementation risk**: Medium — protocol/header renames must stay synchronized across Go and JS; Windows `.exe` icon embedding (`.syso`) must work cleanly under `CGO_ENABLED=0` or stay optional if no windres/rsrc tool is in PATH.
- **How it will be tested**: Build verification via `build.bat` producing `dist/RAYA-Studio/RAYA.exe`; headless Chrome check verifying titles, favicons, zero I2P branding in RAYA shell, and working upload/shutdown endpoints.

#### C3. App UI Theme and Broadcast Theme Coupled in `Config.Theme` Without System Mode or RAYA Tokens
- **What is wrong**: `config.go:22,278,296`, `web/studio-ui.js:3-8`, `web/control.css:1-86`, `web/control.js:120-144,314`, and `web/control.html:2,6,140-143` store the control panel's UI theme inside server-persisted `Config.Theme` using Apple-style colors (`#0B0C0F`, `#F5F5F7`, `#0A84FF`) mixed with broadcast themes (`event`, `atmosphere`), and have no `system` mode. `web/base.css:7-14` also hardcodes `color-scheme: dark` and I2P brand tokens into `:root` for all pages.
- **Why it matters**: App UI appearance (`Light / Dark / System` with `#F7F8FA` / `#111318` / `#3978F6`) is a local operator preference and must not mutate project `config.json`, trigger `configVersion` conflicts, or alter `/overlay` broadcast scenes.
- **Where**: `config.go:22,278,296,519,526,562`, `web/studio-ui.js:3-8`, `web/base.css:7-14`, `web/control.css:1-86`, `web/control.html:2,6,140-143`, `web/control.js:120-144,314`, `web/editors.js:335,356`.
- **Proposed solution**: Decouple `appTheme` (`light | dark | system`, stored in `localStorage`, resolved via `matchMedia('(prefers-color-scheme: dark)')` and a CSP-compliant blocking `/static/theme-init.js` script to avoid FOUC and dynamically update `<meta name="theme-color">`) from project `broadcastThemes` (`light | dark | event | atmosphere` for scenes/countdown/messages). Apply RAYA UI tokens (`#F7F8FA` / `#111318` / `#3978F6`). Keep `Config.Theme` accepted on decode for v1 backward compatibility.
- **Implementation risk**: Medium — `editors.js` scene theme pickers and `config.go` validation (`studioThemes`) must remain mapped to `broadcastThemes` so existing slates/countdowns still validate.
- **How it will be tested**: Chrome E2E verifying Light/Dark/System switching updates UI tokens and `theme-color` without sending WS `settings` commands or changing `/overlay`.

#### C4. Shared Graphics Engine & Project Defaults Hardcode I2P / Urmia Assets, Copy, and Palettes
- **What is wrong**:
  - **Backend**: `config.go:155-231,292-338` and `message.go:55-128` bake I2P/Urmia speakers, Aparat URLs, `i2p.urmia.ac.ir`, 30 judging slides, and `#101D32`/`#FF7828` into global `defaults()`. Worse, `decodeConfig()` (`config.go:381-460`) unconditionally injects I2P presets (`workshop`, `webinars`, `break`, 30 judging slides) whenever migration flags or `Theme` are omitted.
  - **Graphics Renderer & UI**: `web/graphics.js:7-17,33-38,156-167,184,199,271,301-303` hardcodes `i2p-logo.png`, `urmia-mark.png`, `i2p-wordmark.png`, speaker portrait slugs/cutouts, `aria-label="I2P"`, and `"جشنوارهٔ ایده تا محصول"`; `web/graphics.css`, `web/scenes.css`, `web/workshop.css`, and `web/message-graphics.css` hardcode plum/navy hex colors independent of `Brand` tokens; `web/message-desk.js:68-83,112,257-270` hardcodes the 10-slide I2P judging deck UI.
- **Why it matters**: Any non-I2P project (`Blank Studio` or new user event) leaks I2P/Urmia logos, festival URLs, and judging slides, and cannot cleanly express its own brand palette.
- **Where**: `config.go:155-231,292-338,381-460`, `message.go:55-128`, `web/graphics.js:7-38,105,156-199,265-303`, `web/graphics.css:80-151,163-216,280-332`, `web/scenes.css:1-106`, `web/workshop.css:1-21,147-156`, `web/message-graphics.css:6-31,96`, `web/message-desk.js:68-83,112,257-270`, `web/control.js:380,403,410,414,547,633-635,1059`, `web/editors.js:6,270,315-326,367-368`, `web/layout-editor.js:7,12,109-110`.
- **Proposed solution**: Move all I2P/Urmia copy, assets, judging presets, and `builtInBrand: "i2p"` fallback marks into the built-in `I2P Festival` profile. Introduce a clean `Blank Studio` profile (`builtInBrand: "none"`, neutral RAYA palette, empty guests/sponsors/judging deck). Gate legacy `decodeConfig` preset migrations strictly on I2P-profile/v1 migration context. Derive `event` theme and graphic accents from `Brand` CSS tokens with safe fallbacks, add explicit `cutout` metadata for promo portraits, and build message-desk category tabs dynamically from `config.messages`.
- **Implementation risk**: Medium-High — must preserve exact visual and functional parity for the `I2P Festival` profile while guaranteeing zero I2P leaks in `Blank Studio`.
- **How it will be tested**: Go unit tests for Blank profile round-trip (zero preset injection) + Chrome visual/DOM assertions comparing `Blank Studio` vs `I2P Festival`.

---

### High Findings

#### H1. Synchronous Disk I/O Held Under `Studio.mu` & Uncoordinated Shutdown with Active WebSockets
- **What is wrong**: `Studio.command()` (`studio.go:210`) holds `s.mu` across `s.store.save(next)` (`studio.go:304-322`), which runs `json.MarshalIndent`, reads and re-decodes existing `config.json`, and performs two `atomicFile()` write+`Sync()`+`Rename()` calls (`config.go:606-642`). Additionally, `main()` (`main.go:93-101,118-123`) spawns `go studio.run(ctx)` without a `WaitGroup`, and `server.Shutdown()` does not wait for hijacked WebSocket `readCommands` goroutines to finish in-flight commands.
- **Why it matters**: Slow storage or Windows Defender scans during `settings` stall every live cue, scheduler tick, and snapshot broadcast; shutting down during a save can interrupt persistence.
- **Where**: `studio.go:210,304-322`, `config.go:606-642`, `main.go:93-101,118-123`.
- **Proposed solution**: Validate/marshal under a short lock or per-project persistence queue outside `Studio.mu`, updating in-memory state after durable write (verifying `cfgVersion` didn't change), and join `sync.WaitGroup` for `Studio.run` and active WS handlers during shutdown.
- **Implementation risk**: Medium — must preserve strict linearizability of `cfgVersion` and disk order.
- **How it will be tested**: Stress test concurrent `settings` + `show` commands under `go test -race`, plus shutdown-during-command test.

#### H2. Duplicate Full-`Config` Snapshot Broadcast Storms on Connect/Disconnect/Tick
- **What is wrong**: `subscribe()` and `unsubscribe()` (`studio.go:153-167`) call `s.changed()`, waking all subscribers—including the newly added subscriber immediately before its `select` loop (`main.go:219-238`), causing two initial snapshots on every WS connect. `snapshot(true)` also calls `s.tick()` -> `s.changed()` (`studio.go:173-175`) on a read path and re-serializes the entire `Config` (up to 1 MiB) to every `control` client on every cue, tick, or overlay count change (`studio.go:185-188`).
- **Why it matters**: Unnecessary CPU, GC pressure, and WS traffic when multiple control tabs are open or an overlay reconnects.
- **Where**: `studio.go:153-207`, `main.go:219-238`.
- **Proposed solution**: Notify existing `control` subscribers only when `Overlays` count actually changes (not the newly subscribing client or `overlay` clients); remove `s.changed()` side-effect inside `snapshot()`; and omit `Config` (or send only when `ConfigVersion` changed vs client-known version / on initial connect).
- **Implementation risk**: Low-Medium — requires keeping `transport.js` / `control.js` aligned on when `state.config` is present.
- **How it will be tested**: WS integration test verifying 1 initial snapshot per dial, zero redundant broadcasts to other overlays on connect, and `Config` sent only on connect/config change.

#### H3. Shallow Reference Aliasing Across `Studio.mu` Boundary During Concurrent JSON Encoding
- **What is wrong**: `snapshot()` (`studio.go:177-190`) uses `maps.Clone(s.graphics)` and value-copy `cfg := s.cfg`, leaving pointer/slice/map fields (`Graphic.Promo`, `Graphic.Look`, `Graphic.Layout`, `Graphic.Links`, `Config.Slates`, `Config.Layouts`, `Config.Styles`, `PendingMessage`) aliasing `Studio` internals while `wsjson.Write` (`main.go:226-237`) encodes them outside `s.mu`.
- **Why it matters**: Any future in-place mutation of nested `Config` or `Graphic` slices/maps introduces an immediate Go data race.
- **Where**: `studio.go:169-207`, `main.go:226-237`.
- **Proposed solution**: Deep-clone mutable nested fields in `Snapshot` (or enforce copy-on-write immutability for `Config` and `Graphic` sub-objects).
- **Implementation risk**: Low.
- **How it will be tested**: High-concurrency `go test -race` test mixing `settings`, `show screen`, `message`, and multiple WS readers.

#### H4. Duplicated Client Graphic Assembly (`previewGraphic`) & Unencapsulated `draft` Mutations
- **What is wrong**: `web/control.js:362-609` reimplements Go's `makeGraphic` / countdown logic client-side (and `showPreview("countdown")` reads live `state.graphics.screen`), while `web/editors.js:337-338,442,452` mutates `draft` silently during initial DOM render, `web/layout-editor.js:233-253,281-329` mutates Setup fields (`brand`/`styles`/`sponsors`) under a `design` dirty flag, and `messageDesk.save()` (`web/control.js:63-68`) flushes unrelated unsaved `draft` edits. Also `university` fallback placement & `universityScale` logic is duplicated 3× (`layout-editor.js:60-69`, `control.js:363,392`, `graphics.js:624-646`).
- **Why it matters**: Causes preview/live coordinate drift, accidental dirty states, and unsafe cross-contamination once editing a non-active project.
- **Where**: `web/control.js:32-68,114-118,362-609`, `web/editors.js:74-78,337-338,442,452`, `web/layout-editor.js:60-89,233-253,281-329`, `web/graphics.js:624-646`.
- **Proposed solution**: Extract pure shared placement defaults (`resolvePlacement`), separate `preview-model.js`, make `editors.js` DOM rendering read-only without mutating `draft`, track dirty state per section/project, and isolate message-preset saves.
- **Implementation risk**: Medium — touches save/dirty lifecycle across control modules.
- **How it will be tested**: Verify opening Setup leaves `draft` deep-equal to server `config`; verify `resolvePlacement` outputs match `/overlay` and `/preview`.

#### H5. `control.js` (1,109L) & `control.css` (1,090L) Oversized Monoliths & Missing `dir="rtl"` on Output Pages
- **What is wrong**: `web/control.js` (54.7 KB) and `web/control.css` (42.8 KB) concentrate WS transport, draft store, preview synthesis, live deck, 193-line inline countdown card, theme picker, import/export, and all CSS breakpoints into two monoliths. Meanwhile `web/overlay.html:2` and `web/preview.html:2` omit `dir="rtl"`, affecting inherited RTL flex and `getComputedStyle(...).direction` checks (`web/graphics.js:664`).
- **Why it matters**: High regression risk when adding Multi-Project UI and App Theme; missing `dir="rtl"` causes subtle RTL layout/ticker drift.
- **Where**: `web/control.js:1-1109`, `web/control.css:1-1090`, `web/editors.js:1-506`, `web/overlay.html:2`, `web/preview.html:2`.
- **Proposed solution**: Split `control.js` into focused ES modules (`store.js`, `preview-model.js`, `live-deck.js`, `countdown-card.js`, `projects-ui.js`, `control.js`), split `control.css` by feature, and add `dir="rtl"` to `overlay.html` and `preview.html`.
- **Implementation risk**: Medium — must keep ES module import graph clean with zero circular dependencies.
- **How it will be tested**: Load `/control`, `/preview`, `/overlay` with zero console errors/404s and verify ticker/lower-third/slate RTL rendering.

#### H6. WAAPI `layer.leaving` / `fill: "both"` Visibility Lock & Expensive 1080p Exit Compositing
- **What is wrong**:
  1. `triggerPreviewExit()` (`web/graphics.js:705-732`) reuses `item.id` with `layer.leaving = true` and `fill: "both"` opacity `0`. Subsequent edits/resets reusing that `id` with `g.end = 0` never clear `layer.leaving`, inline opacity `0`, or `.exiting`.
  2. Full-screen slate exit (`web/scenes.css:337-352`, `web/graphics.js:527,541`, `web/workshop.css:179`, `web/silk.js:48-78`) simultaneously animates a 1080p `radial-gradient` `mask-image` (`@property --exit-hole`), 7–8 `filter: blur()` layers, and `backdrop-filter: blur(20px)` over large animated SVGs.
- **Why it matters**: Preview graphics can get stuck invisible after Design exit tests; simultaneous 1080p mask + multi-blur + `backdrop-filter` risks frame drops and >700 MB Chrome memory in OBS CEF at 1080p60.
- **Where**: `web/graphics.js:527,541,567-571,705-732,861-867`, `web/scenes.css:119-165,337-352`, `web/workshop.css:179`, `web/lower-motion.js:10-16,67-69`, `web/message-graphics.js:91,108-111`.
- **Proposed solution**: Reset `layer.leaving`, `.exiting`, `dataset.exiting`, and WAAPI exit animations whenever `!g.end || now < g.end` (and commit/cancel finished WAAPI animations instead of lingering `fill: "both"`). Replace `backdrop-filter: blur(20px)` on `.promo-timer` with a frosted/opaque gradient surface and replace per-frame `mask-image` + multi-element `filter: blur()` with compositor-friendly `transform` + `opacity` exit transitions.
- **Implementation risk**: Medium — requires visual QA on exit smoothness.
- **How it will be tested**: Interrupt Design `"آزمون خروج"` by dragging X/Y to verify immediate visibility recovery; profile 1080p60 exit + promo scenes in Chrome DevTools / OBS.

#### H7. Multi-Project & Corruption Recovery Test Gaps
- **What is wrong**: `studio_test.go` has zero coverage for multi-project isolation, `Blank Studio` zero-I2P-leak verification, dual-corruption (`config.json` + `config.backup.json` both corrupt/0-byte/`>1MB`), Persian Windows paths with ZWNJ (`\u200c`), or automated Chrome E2E tests.
- **Why it matters**: Refactoring into multi-project RAYA Studio without these gates risks silent data loss or regressions.
- **Where**: `studio_test.go:134-159` (and missing suites).
- **Proposed solution**: Add Go test suites for workspace/project CRUD, isolation, dual-corruption recovery, `"styles": null` imports, Persian Windows paths, and headless Chrome E2E scripts in Stage 5/6.
- **Implementation risk**: Low.
- **How it will be tested**: `go test -race -count=1 ./...` and automated Chrome E2E verification.

---

### Medium Findings

| ID | What is Wrong | Why it Matters | Where (`file:line`) | Proposed Solution | Risk | How to Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **M1** | `webApp.asset` & `upload` read `a.studio.store.dir` directly | Races if active/project storage path changes dynamically | `main.go:288,313` | Route through thread-safe `studio.assetPath()` / shared `assets/` store method | Low | `-race` test during project ops |
| **M2** | `s.seen` caches failed `Ack`s & lacks cross-restart `boot` check | Retrying after precondition fix returns cached error; queued command can replay on restart | `studio.go:124-125,212-236` | Cache terminal/OK Acks only (or attach `Boot` guard); use fixed ring buffer | Low | Unit test error retry & `Boot` mismatch |
| **M3** | Authoritative duration clock uses wall-clock `UnixMilli`; `reset` ignores `time.Parse` err; `armScene` hard-deletes `countdown` | Windows NTP/manual clock jumps skew duration timers; abrupt cut on existing countdown | `studio.go:172,471-473,654,691-710,802,829-861` | Track monotonic delta base for `duration` mode while projecting `Deadline`; check `Parse` error; smooth `hide` | Low-Med | Unit test injected clock & `reset` |
| **M4** | Unbounded `assets/` disk growth; weak WebP/font header checks; `8192×8192` raster limit; upload read errors all return `413` | Disk bloat; oversized 268 MB decoded textures; network abort reports wrong 413 message | `main.go:291-344`, `config.go:345` | Check `*http.MaxBytesError` vs `400`; cap raster dims (e.g. `4096×4096`); add project-aware asset GC | Low | Unit test `MaxBytesError`, truncated WebP, GC |
| **M5** | Flat `package main`; `"styles": null` wipes default `Styles`; asymmetric `university` vs `event` scaling | Import crashes on `"styles": null`; inconsistent scale math; tight package coupling | `config.go:20,464-476,546-554`, `studio.go:370-386` | Split into `internal/{config,studio,server}`; backfill nil/partial `Styles`; unify logo scale | Low | Extend `TestNullCollectionsImport...` |
| **M6** | Hard failure on port `18765` conflict; uncached `GET /api/qr` CPU work; ignored `UTF16PtrFromString` err | Second launch exits with modal error; repeated QR hits waste CPU | `main.go:52,74-77,399-413`, `dialog_windows.go:8-13` | Probe `/health` on bind conflict (handoff/open existing) or `-addr :0`; add bounded QR LRU cache | Low | Test QR cache & port-in-use behavior |
| **M7** | Duplicated `durationField` (Setup vs Live), `target` validation ignoring `serverNowOffset`, & `liveTimer.autoHide` leak into plain slates | Client/server time skew warning mismatch; unchecked live timer alters slate auto-hide | `web/editors.js:176-220,375-380`, `web/control.js:454-459,684-717,840-923` | Extract `createDurationControl()` & `isValidTargetISO(iso, now)`; gate `autoHide` on toggle | Low | Test duration pills & slate payload |
| **M8** | Cross-iframe `contentDocument` DOM reach; inconsistent `postMessage` types; `overlay.html` / `preview.html` lack `dir="rtl"` (also in H5) | Brittle Design inspector boundary | `web/layout-editor.js:152-158`, `web/output.js:13-19`, `web/control.js:449,600,1028` | Standardize `raya:preview*` `postMessage` bounds reporting | Low | Design drag/resize E2E test |
| **M9** | `jalali-picker.js` backwards RTL chevrons (`‹`/`›`) & orphaned popover on DOM rebuild; inconsistent Persian digits & search normalization | Confusing calendar navigation; floating popover left behind; missed `ي`/`ك`/digit searches | `web/jalali-picker.js:187-190,209-225,388`, `web/editors.js:154,282`, `web/message-desk.js:67,276` | Swap RTL arrows/use icons, auto-close on detach, unify `normalizePersianSearch()` & `fa-IR` formatters | Low | Picker detach & Arabic/Persian search tests |
| **M10** | Mid-enter interruption leaves child WAAPI animations running; hard-cut on repeated `show`; infinite WAAPI marquees & `.promo-timer-dot` ignore `.inactive-source` | Visual glitches on rapid cues; wasted CPU/GPU when OBS source is hidden | `web/graphics.js:452-459,585-609,659-672,787-830`, `web/message-graphics.js:72-88`, `web/workshop.css:212,242-243` | Cancel child animations on `leave()`; track & pause infinite WAAPI marquees on `.inactive-source` | Low-Med | Rapid toggle & `obsSourceVisibleChanged` tests |
| **M11** | Synchronous layout thrashing & redundant `#stage` CSS writes on every 1s clock tick | Runs full `render()` + `fitLiveOverlays()` forced reflow every second during countdowns | `web/graphics.js:743-745,762-910`, `web/overlay-layout.js:71-102` | Separate 1s `tickClock()` DOM text update from full `render()`; diff `brand` before writing CSS vars | Low-Med | DevTools Performance 10s countdown trace |
| **M12** | Unused `web/assets/urmia-university.jpg` (35.6 KB) & oversized `web/assets/i2p-logo.png` (1.37 MB, `1536×1024`) | Bloats embedded binary and `no-store` reload transfer/GPU texture decode | `web/assets/urmia-university.jpg`, `web/assets/i2p-logo.png`, `main.go:36,184` | Remove unused `urmia-university.jpg`; downscale/optimize bundled I2P logo (`≤384px`) | Low | Binary size & network payload check |
| **M13** | Narrow 390px OBS dock masthead layout pressure | Adding Project Switcher to `.mast-wrap` without responsive collapse risks horizontal overflow | `web/control.html:14-33`, `web/control.css:186-259,1035-1088` | Compact Project Pill in masthead/subheader collapsing cleanly under `485px` | Low | 390px viewport `scrollWidth <= 390` check |

---

### Low Findings

| ID | What is Wrong | Where (`file:line`) | Proposed Solution |
| :--- | :--- | :--- | :--- |
| **L1** | `tick()` wakes every 1s if `SponsorAuto` enabled with 0 enabled sponsors & double-checks newly queued items | `studio.go:738-765` | Skip `sponsorDue` when no enabled sponsor exists; skip duplicate queue pass |
| **L2** | `atomicFile` `os.Rename` has no transient `Access Denied` retry on Windows AV locks; `rundll32` process not waited; `upload` has no body read deadline | `config.go:629-642`, `main.go:108,291` | Short 3× retry on Windows `os.Rename`; `go cmd.Wait()`; `SetReadDeadline` in `upload` |
| **L3** | `seenIDs = seenIDs[1:]` periodic slice reallocation | `studio.go:230-235` | Fixed `[4096]string` ring buffer |
| **L4** | `sceneFonts` never evicts unused `FontFace` entries; `brand.opacity` skipped on existing `event` layer update | `web/graphics.js:101-114,347-348,859` | Evict stale font entries; sync opacity in `render()` update path |
| **L5** | Dead exports (`standaloneLogoDefault`, `toJalali`, `messageThemes`/`messageIcons`), identical ternary in `jalali-picker`, fragile `button.lastChild.textContent`, physical vs logical CSS properties in `control.css` | `web/studio-ui.js:110-112`, `web/jalali-picker.js:77-92,142-144`, `web/message-desk.js:4-5`, `web/control.js:173,183,195,755`, `web/control.css:176,216,636,649` | Remove dead exports, fix ternary, use explicit label `<span>`s, standardize CSS logical properties |
| **L6** | Product docs (`README-FA.txt`, `AGENTS.md`, `HANDOFF.md`) reference `I2P-Broadcast.exe` | Root `.md`/`.txt` files | Update docs upon RAYA Studio completion |

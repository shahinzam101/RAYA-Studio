# RAYA Studio Test & Performance Report

Independent QA verification report for the **RAYA Studio** (`0.2.0-alpha`) architecture, multi-project isolation, reusable profiles, theme decoupling, and asset optimization.

## 1. Test Environment & Isolation Guarantees

- **Host OS:** Windows (`amd64`), Go `1.27.1` (`CGO_ENABLED=1` for `-race`), Node.js `v22.23.3`, Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`).
- **Safety Guarantees:** All automated API, migration, corruption, Persian-path, and browser tests ran in isolated temporary directories under `C:\Windows\Temp` on dedicated ephemeral ports (`18977`–`18983`), never touching `dist/I2P-Broadcast-Studio/data/config.json` (verified unchanged via SHA-256 before and after every build/test cycle).

## 2. Cycle 1 & Cycle 2 Verification Summary

### 2.1 Static, Unit & Build Gates (Cycle 2 Final)

| Check | Scope | Result |
|---|---|---|
| `go vet ./...` | Root + `internal/{config,studio,server}` | **PASS** (exit 0) |
| `go test -race -count=1 ./...` | `raya` (21), `internal/config` (3), `internal/server` (1), `internal/studio` (1) | **26/26 PASS** (`-race` enabled) |
| `node --check` | All `web/*.js` ES modules | **PASS** |
| `cmd /c build.bat` | Portable Windows release build (`CGO_ENABLED=0 -mod=vendor -trimpath -ldflags "-s -w"`) | **PASS** (`dist\RAYA\RAYA.exe` `9,806,848` B + `README.md`, `README_FA.md`, `CHANGELOG.md`, `examples\config.sample.json`, `licenses\`) |

### 2.2 Automated Integration, Migration, Isolation & Security Suite (25/25 PASS)

Executed directly against the compiled `dist\RAYA\RAYA.exe` binary:

- **v1 → v2 Migration & Idempotency (3/3 PASS):**
  - Migrated v1 `data/config.json` into `studio.json` (`version: 2`, `activeProjectId: "i2p-default"`), preserving byte-identical `config.v1-backup.json`.
  - Restarted cleanly with zero duplicate projects or state drift.
- **13-Step Project Isolation Scenario (15/15 PASS):**
  1. Migrated I2P project retains `builtInBrand: "i2p"`, 36 messages, and original presenter/slates.
  2. Created `Blank Studio` (`builtInBrand: "none"`) with 0 guests, 0 messages, and zero I2P URLs/copy.
  3. Uploaded PNG asset (`POST /api/assets`) and customized Blank colors/presenter in the background while I2P remained active.
  4. Verified `i2p-default` remained byte-for-byte untouched.
  5. Activated Blank and switched back to I2P; confirmed I2P remained untouched.
  6. Duplicated I2P and edited the duplicate's presenter/slates; confirmed original `i2p-default` remained untouched.
  7. Exported Blank as ZIP (`2,041` B) and re-imported (`POST /api/projects/import?format=zip`) with bundled PNG served at `/media/...`.
  8. Restarted `RAYA.exe`; verified all 4 projects, active project ID, and imported assets recovered intact.
  9. Started live `lower` + `countdown` on active I2P via WS, edited Blank via `PUT /api/projects/{id}` in background, and verified zero interference with live `/overlay` output.
  10. Attempted `POST /api/projects/{id}/activate` while live cues/countdown were active without confirmation → rejected with `409 Conflict`.
  11. Confirmed activation (`confirm: true, clearActive: true`) → cleared active graphics/clock and updated `/overlay` brand cleanly.
  12. Verified `DELETE` on active project is rejected (`400`), while `DELETE` on inactive duplicate succeeds (`200`).
  13. Saved Blank as custom reusable profile (`POST /api/profiles`), created a new project from it, deleted the custom profile (`200`), and verified built-in profile deletion is rejected (`400`).
- **Corruption Recovery, Security & Persian Windows Paths (7/7 PASS):**
  - `studio.json` corruption → recovered from `studio.backup.json`.
  - Dual `studio.json` + `studio.backup.json` corruption → clean fallback without panic.
  - Project `config.json` corruption → recovered from `config.backup.json` with Persian warning.
  - ZIP path traversal (`../../evil.txt`) rejected (`400`, zero files written outside); SVG `<script>` rejected (`400`); missing `X-RAYA-Control` CSRF header rejected (`403`); stale `PUT` `configVersion` rejected (`409`).
  - Rapid 30-command burst + duplicate `id` deduplication + abrupt WebSocket disconnect/reconnect state recovery passed.
  - Persian Windows path with spaces and ZWNJ (`C:\Windows\Temp\مسیر تست‌رایا\داده`): startup, project creation, PNG upload/serve, ZIP export, and restart recovery passed.

### 2.3 Headless Chrome E2E Verification (14/14 PASS)

Tested at `1920×1080` (`/overlay`), `1440×900` (`/control`), and `390×844` (`/control` narrow OBS dock) with **0 console or runtime errors**:

- **App Theme (`light` / `dark` / `system`):** `theme-init.js` applies `data-app-theme` pre-paint (zero FOUC); verified `#F7F8FA` (`rgb(247, 248, 250)`) and `#111318` (`rgb(17, 19, 24)`) backgrounds; `#save` stays disabled (`dirty === false`).
- **Migrated I2P Project:** 12-tab judging deck + search (`"۷"` → 9 matches), webinar promo + `۱۰:۰۰` countdown, lower-third, logos, and message bar rendered cleanly with 0 broken images.
- **Projects Manager & Background Editing Isolation:** `#projects-dialog` lists projects and profiles; selecting another project for editing displays `#editing-banner` (`"ویرایش مجزا"`) without disturbing live `/overlay`.
- **Blank Studio Isolation & Cycle 2 Preview Fixes:**
  - Activating `Blank Studio` hides the judging slide deck, uses event-agnostic labels, and renders `/overlay` (`data-brand="custom"`) with zero `i2p-logo.png`, `i2p-wordmark.png`, `urmia-mark.png`, or `"جشنوارهٔ ایده تا محصول"` strings.
  - **Cycle 1 Bug #1 Fixed & Verified:** Switching `activeProjectId` immediately refreshes `#preview` and `#preview-label` to the newly active project's presenter (no stale previous-project graphic).
  - **Cycle 1 Bug #2 Fixed & Verified:** Activating a project with an empty `presenter.name` clears `#preview-label` (`"پیش‌نمایش پاک شده است."`) with zero error toast.
- **Design Tab Exit-Test Recovery:** Triggering `#design-exit` followed by an X coordinate edit immediately restores `opacity: 1` and clears `.exiting`.
- **390×844 OBS Dock:** `scrollWidth === 375 <= 390` across `live`, `design`, and `setup` tabs (zero horizontal overflow).

## 3. Stage 1 Baseline vs AFTER Performance Comparison

Measured in isolated loopback runs (`C:\Windows\Temp` data dirs, headless Chrome `1920×1080` over 2s `requestAnimationFrame` windows per scene). Note: AFTER benchmarks were recorded on the Cycle 1 `RAYA.exe` build (`9,806,336` B); Cycle 2 added Go unit tests and the `web/control.js` preview reset (`9,806,848` B, zero change to `/overlay` rendering or Go runtime hot paths).

| Metric | Stage 1 Baseline (`I2P-Broadcast.exe`) | AFTER (`RAYA.exe`) | Delta |
|---|---:|---:|---|
| Binary size | `10,223,104` B (`9.75 MiB`) | `9,806,336` B (`9.35 MiB`) *(Cycle 2: `9,806,848` B)* | **-416 KB (-4.1%)** |
| Startup to `/health` (5 runs) | min `19.85ms` / p50 `20.96ms` / mean `28.23ms` | min `28.63ms` / p50 `31.89ms` / mean `33.18ms` | +10.9ms p50 |
| Server Idle (0 clients) | `12.04 MB` WS / `45.66 MB` Priv / `0%` CPU | `10.44 MB` WS / `46.33 MB` Priv / `0%` CPU | **-1.60 MB WS** |
| Server Active (WS + Chrome) | `17.45–19.05 MB` WS / `0%` CPU | `15.56–18.16 MB` WS / `0%` CPU | **-0.9 to -1.9 MB WS** |
| WS `control → ack` (30 cmds) | p50 `0.88ms` / p95 `1.66ms` / mean `1.05ms` | p50 `0.48ms` / p95 `0.87ms` / mean `0.54ms` | **-45% p50** |
| WS `control → overlay` (30 cmds) | p50 `0.39ms` / p95 `1.13ms` / mean `0.57ms` | p50 `0.42ms` / p95 `0.83ms` / mean `0.50ms` | **-12% mean** |
| 1080p `overlay_idle_empty` | `143.51 fps` (`6.97ms`), `576.84 MB` Chrome WS | `142.49 fps` (`7.02ms`), `575.04 MB` WS | Parity |
| 1080p `lower_plus_logos_plus_qr` | `144.00 fps`, `recalcStyle: 27`, `0` drops | `138.99 fps`, `recalcStyle: 10`, `1` spike `76.4ms` (`p95: 7.2ms`) | **-63% recalc**, 1 GC/paint spike |
| 1080p `message_crawl_plus_logos` | `144.01 fps`, `615.70 MB` Chrome WS | `143.99 fps`, `604.86 MB` Chrome WS | **-10.8 MB WS** |
| 1080p `screen_soon_countdown` | `143.51 fps`, `684.30 MB` Chrome WS, `0` drops | `140.80 fps`, `632.66 MB` WS, `1` spike `48.5ms` (`p95: 7.2ms`) | **-51.6 MB WS**, 1 spike |
| 1080p `screen_workshop_promo_qr` | `142.99 fps`, `778.82 MB` Chrome WS | `143.50 fps`, `662.66 MB` WS, `0` drops | **-116.2 MB WS (-15%)** |

## 4. Known Limitations & Pending Physical Rehearsal

- **Live OBS Studio Capture:** Live OBS Studio hardware/encoder capture (`OBS 29.1.3` / `CEF 103`) was not invoked directly during this automated headless Chrome pass. CEF 103 compatibility (including replacing `color-mix()` with standard CSS variables) and `1920×1080` render behavior were verified in headless Chrome (`1920×1080` render metrics, transparent idle alpha check in Stage 3, and zero console/CSS errors). A final visual rehearsal inside the target OBS Studio scene collection and Custom Browser Dock is recommended prior to live broadcast.
- **Physical Venue Hardware:** Venue laptop thermal/encoder load under full camera + stream bitrate remains outside automated CI scope.

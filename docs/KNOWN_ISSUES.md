# Known Issues & Operational Notes — RAYA Studio

This document lists verified limitations, backward-compatibility behaviors, and operational boundaries in the current codebase (`RAYA Studio`).

---

## 1. Compatibility & Design Boundaries

- **Single-Port Loopback Binding (`127.0.0.1:18765`)**:
  - `main.go` binds strictly to `127.0.0.1` (default `127.0.0.1:18765`) for local security and deterministic OBS Browser Source URLs (`/overlay`, `/control`).
  - If port `18765` is already serving a healthy instance (`/health` returns `200 OK`), launching `RAYA.exe` a second time opens `/control` in the browser and exits cleanly instead of throwing a port collision error.
  - Because binding is loopback-only, OBS must run on the same machine as `RAYA.exe`.

- **Legacy Request Header & Preview Message Aliases**:
  - `internal/server/server.go` accepts both `X-RAYA-Control: 1` (primary) and `X-I2P-Control: 1` (legacy compatibility) on mutating endpoints.
  - `web/output.js`, `web/graphics.js`, and `web/control.js` accept both `raya-preview*` and `i2p-preview*` `postMessage` types for iframe communication.

- **Background Project Restore Restriction**:
  - In **تنظیمات** (`#setup`), the **پیش‌فرض‌ها** (`#restore`) button restores defaults for the **active** project via WebSocket `restore` and is disabled while editing a non-active background project (`editingProjectId !== activeProjectId`). To start fresh on a separate project, create a new project from `Blank Studio` or `I2P Festival` in the Project Manager.

- **Asset Garbage Collection Timing**:
  - Content-addressed files under `data/assets/` are shared across projects and profiles. Unused assets are garbage-collected when a project or custom profile is deleted (`DeleteProject`, `DeleteProfile`), not immediately when an individual image field inside a project is cleared.

---

## 2. Media, Font & Browser Constraints

- **Raster & WebP Dimension Cap (`4096×4096`)**:
  - `internal/server/media.go` rejects PNG, JPEG, and WebP uploads larger than `4096×4096` pixels or `10 MiB` (`MaxAssetBytes`) to prevent CEF/OBS GPU texture exhaustion.
  - Only `http://` and `https://` URLs are accepted for QR codes and promo links.

- **SVG Sanitization**:
  - Uploaded `.svg` files are sanitized via `SafeSVG` (`internal/server/media.go`); SVGs containing scripts, event handlers, or unsupported external references are rejected. Export complex vector artwork as transparent PNG (`<= 4096×4096`) if rejected.

- **Custom Font Embedding**:
  - Custom `.woff2`, `.ttf`, and `.otf` fonts are cached in `graphics.js` (`sceneFonts`, bounded to 8 entries) and loaded via `FontFace`. Rapidly switching among >8 distinct custom scene fonts evicts older `FontFace` instances from the map.

- **Browser / CEF Target**:
  - Control Studio and Overlay rely on modern CSS (`color-mix()`, `:has()`, CSS Grid, `aspect-ratio`, Web Animations API) tested against Chromium / OBS 29.1.3+ (CEF 103+). Older OBS versions with pre-CEF-103 engines are unsupported.

---

## 3. Live Operation & Multi-Tab Behavior

- **Active vs. Editing Project Split**:
  - Live tab (`پخش`), shortcuts (`F1`–`F7`, `Esc`), and `/overlay` always reflect `activeProjectId`.
  - Setup (`تنظیمات`) and Design (`طراحی`) operate on `editingProjectId`. Switching `activeProjectId` while graphics, a running countdown, or the manual `LIVE` badge are active requires confirmation and clears live output + pauses automation (`paused = true`).

- **Multi-Tab Optimistic Concurrency**:
  - Both active and background project saves enforce `configVersion` (`409 Conflict` if another tab saved newer changes). When a conflict is detected, the UI highlights an outdated notice and offers **بارگذاری آخرین تنظیمات** (`#reload-config`) without silently overwriting another operator's edits.

- **OBS Browser Source Caching**:
  - All HTTP responses set `Cache-Control: no-store` (except immutable `/media/{name}` assets), and `/overlay` auto-reloads when the server `boot` token changes. If an OBS Browser Source appears stale after a manual network/sleep interruption, click **Refresh cache of current page** in OBS source properties.

- **No Automatic Windows `.exe` Icon Resource**:
  - `build.bat` compiles `dist\RAYA\RAYA.exe` with `CGO_ENABLED=0` and zero external native toolchain dependencies (`windres`/`rsrc` not required); therefore no `.syso` PE icon resource is embedded into the Windows binary, while web entrypoints serve `web/assets/raya-mark.svg` favicons.

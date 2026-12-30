# RAYA Studio (`RAYA / رایا`)

**RAYA Studio** (*"Your creative companion."*, formerly built for I2P Broadcast Studio) is a portable, multi-project Windows broadcast graphics controller for live streams and university or studio events. An operator manages projects, reusable profiles, previews, and live takes from a browser or an OBS Custom Browser Dock. The studio hardware switcher owns camera selection and audio; OBS combines program video and audio with RAYA's transparent 1920 × 1080 graphics source.

## Broadcast workflow

1. Launch `dist/RAYA/RAYA.exe` on the OBS laptop and leave it running throughout the broadcast.
2. In OBS add `http://127.0.0.1:18765/overlay` as a 1920 × 1080 Browser Source above program video. Keep the source loaded and leave automatic scene refresh off unless required.
3. Open `http://127.0.0.1:18765/control` in the browser or an OBS Custom Browser Dock. Select or create a project from a profile (`Blank Studio` or `I2P Festival`), load real guests, copy, sponsors, links, fonts, and logos during rehearsal.
4. Prepare or edit inactive projects safely in **Setup** and **Design** without affecting the active on-air project on `/overlay`. Preview in the private monitor, take selected graphics live, and use emergency hide (`Esc`) when required. Verify actual streaming status in OBS; the optional `LIVE` badge is manual.
5. Shut down gracefully from the control panel when production ends. Export individual projects as `.json` or `.zip` (with media) or back up the portable `data/` directory.

## Architecture (`0.2.0-alpha`)

- **RAYA Core (`main.go`, `internal/config`, `internal/studio`, `internal/server`)**: Single offline Windows binary embedding `web/`. Loopback-only HTTP/WebSocket server (`127.0.0.1:18765`) with single-instance `/health` probe on port conflict and `WaitGroup`-tracked shutdown.
- **Multi-Project & Profile Store (`internal/config`, [docs/PROJECT_FORMAT.md](../PROJECT_FORMAT.md), [docs/PROFILE_SYSTEM.md](../PROFILE_SYSTEM.md))**:
  - `data/studio.json` (`version: 2`) tracks `activeProjectId`, project metadata, and user-saved custom profiles.
  - `data/projects/<id>/config.json` (+ `.backup.json`) stores each project's independent configuration (`1 MiB` limit, optimistic `configVersion`, atomic writes with Windows rename retry).
  - `data/assets/` stores shared content-addressed SHA-256 media files (`<=10 MiB`, `<=4096×4096`, sanitized SVG), garbage-collected across projects and profiles on delete.
  - Legacy v1 `data/config.json` migrates idempotently to `data/projects/i2p-default/` (`builtInBrand: "i2p"`, preserving `data/config.v1-backup.json`). Fresh workspaces start with a clean `blank-studio` (`builtInBrand: "none"`) project.
- **Live State & Active/Editing Isolation (`internal/studio`, `internal/server`)**: The server owns active live graphics, monotonic-backed countdown deadlines, collision avoidance, automatic rotations, and command deduplication. `/overlay` renders exclusively from `activeProjectId`; editing a non-active project executes via `PUT /api/projects/{id}` without touching live state. Switching `activeProjectId` while cues/clock/`LIVE` are active requires explicit `clearActive + confirm` (`409` guard).
- **Control Studio & Theme System (`web/`, [docs/THEME_SYSTEM.md](../THEME_SYSTEM.md))**: Modular Vanilla JS ES modules (`store.js`, `api.js`, `projects-ui.js`, `live-deck.js`, `countdown-card.js`, `preview-model.js`, `editors.js`, `layout-editor.js`, `message-desk.js`, `jalali-picker.js`, `studio-ui.js`) and split CSS (`tokens/shell/live/design/setup/jalali-picker.css`). App Theme (`Light #F7F8FA` / `Dark #111318` / `System`, `#3978F6`, pre-painted via `theme-init.js`) is stored in `localStorage` and completely independent of per-project Broadcast Themes (`light`, `dark`, `event`, `atmosphere`).

## Studio features & motion

- **Lower thirds, social & marks**: Interruptible layered WAAPI timelines (`web/lower-motion.js`, `web/graphics.js`), bundled offline Bootstrap Icons vectors, and configurable primary/secondary marks (with `i2p-festival` supporting the I2P bird + wordmark lockup and Urmia University mark alongside custom uploads).
- **Waiting scenes & countdowns**: Full-screen scenes (`soon`, `interval`, `technical`, `ending`, `thanks`, `break`, `promo`) share a bare fixed-width Persian timer (`[data-mood]`, silk SVG folds, `1300ms` feathered iris exit on `promo`), Persian Jalali date/time picker, and `AutoHide` zero-exit.
- **Announcements & messages**: Four transparent modes (`bar`, `crawl`, `highlight`, `popup`), local presets, 20-item queue, collision-aware relocation (`fitLiveOverlays`), full-screen deferral, and slide-mapped judging deck when slide presets are present.

## References and constraints

| Reference | Use |
|---|---|
| `web/assets/raya-mark.svg` | RAYA Studio blue-circle avatar and favicon. |
| `E:\i2p\logo (2).png` | Original I2P orange origami bird for the `i2p-festival` profile (`web/assets/i2p-logo.png`, optimized to 480×320 transparent PNG). |
| `E:\i2p\لوگو دانشگاه ارومیه.jpg` | Supplied official Urmia University mark (`web/assets/urmia-mark.png` alpha display asset for `i2p-festival`). |
| `references/poster_i2p_final.png` | Byte-for-byte reference from `E:\i2p\poster_i2p_final.png` for the I2P festival palette and hierarchy. |
| `web/assets/Vazirmatn.woff2` | Locally bundled OFL-licensed variable Persian/Latin typeface. |
| `docs/ARCHITECTURE_TARGET.md`, `docs/REFACTOR_PLAN.md` | RAYA Studio target architecture and staged refactor specification. |
| `docs/briefs/PROJECT_REQUIREMENTS.md` | Complete original brief followed by the cross-agent handoff addendum. |

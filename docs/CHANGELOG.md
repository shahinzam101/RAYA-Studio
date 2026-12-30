# Changelog

## 0.19.2

The Windows build starts blank and offers the festival as an optional sample. Run builds and tests under app/. Public builds use the bundled waiting and credits tracks for the countdown and break.

## 0.19.1

Updated the app, installer and repository branding with the blue-circle avatar. Windows icon includes native 16 and 32 pixel entries.

## 0.19.0

Shared podcast graphics, local video color comparison, optional live captions and automatic SRT export. Tested using simulated OBS and folder picker, native writer unit tests and a local WebM clip. Verify physical switcher, real OBS filters and native dialog on the production machine.

## 0.18.0

Full-screen Podcast Studio, eight director cues, OBS record clock, editable highlights, take exports, preflight, audio peaks and adjustable color presets.

## 0.17.0

Optional local OBS recording sync, separate SRT takes, timing offset, six adjustable camera looks and removal of the RAYA source filter.

## 0.16.0

Added offline Persian captions for live and podcast, review and automatic modes, overlay styling, private transcript edits, SRT export and guest rosters.

## 0.15.0

Podcast Studio includes per-project local episodes, manual timing, marker export, previewed lower thirds and private presenter scripts.

## 0.14.0

Festival roadmap now uses Lalezar headings, illuminated motifs and moving contours.

## RAYA Studio Pro 0.13.1

Use the supplied opening track on the timed I2P results teaser. Loop to the deadline and fade over the last 12 seconds. The intermission uses the supplied upbeat track and loops until stopped.

## RAYA Studio Pro 0.13.0 · 2026-12-28

- Added the I2P opening (24 seconds), intermission (60 seconds) and closing (32 seconds) to the ceremony desk and rundown. Each has a separate visual timeline, including Persian typography, kinetic geometric motifs, a five-count in the opening, the three pathways in the intermission and acknowledgements in the closing.
- Added three original instrumental scores in the existing bank slots. A validated festival take shares one start timestamp for the graphic, optional LCD mirror and optional score. Camera return fades the associated track. Custom music selection now includes intermission.
- Existing saved rundowns, manual tribute, timed teaser and video playback remain available.

## RAYA Studio Pro 0.12.0 · 2026-12-28

- Reworked faculty results for the festival. Lalezar display lettering and Vazirmatn team names, independent SVG medal, cap and second-chance emblems, category progress, staggered reveals, soft light trails and stationary names.
- Added team lower-third preview, category-aware team selection and a dedicated hide button in the ceremony desk. The operator must explicitly take a team.
- Added I2P award, announcement, speaker and ticker treatments. Isolate Instagram handles in RTL tickers. Keep solid fallback backgrounds on OBS 29 and skip prewarming non-image color values.
- The active festival project includes ten new announcement presets, seven ticker entries and the supplied Instagram account. Existing official results are unchanged.

## RAYA Studio Pro 0.11.0 · 2026-12-28

- Rebuilt faculty boards with a solid OBS-safe background, layered RGB gradients, silver award crests, turquoise and amber tiers, separate bilingual name tiles, and gentle motion. Full-board and category views share the same renderer.
- Present adds four previews, numeric shortcuts 1–4 and a next-category button. TAKE or CUT remains explicit. Empty choices are unavailable. Category selection also works in the ceremony desk and board cues.
- The server filters a cloned board for the selected category before sending it to the output. Existing projects default to the full board. No migration of results or OBS settings.

## RAYA Studio Pro 0.10.1 · 2026-12-28

Added grouped faculty results to Present, ceremony, Preview and LCD with a silver direct-admission band, campus judging and second-chance groups. Mixed-script team names preserve original spelling.

## RAYA Studio Pro 0.10.0 · 2026-12-27

- Added Present with an eight-slide editable I2P roadmap, Persian speaking scripts, separate preview, manual TAKE and CUT, LCD and speaker compositions, standalone /present output and offline GSAP/SVG animation.
- Added an opt-in private-network presenter link with QR, manual script overrides and director messages. The credentials are confined to the presenter feed on a separate port.
- The active project controls presentation playout. Clear and activation reset live presentation and private text.

## RAYA Studio Pro 0.9.0 · 2026-12-27

- Added a project-specific running order, manual GO, selective automatic advance, countdown, drift, private preview, preflight and replay guards. Existing hardware camera switching stays independent.
- Added the local presenter page, private direction, faculty cards, individual awards, live counts, LCD mirroring choices and timed VTR in/out.
- Added eight original music cues to the two previous tracks, a separate FX voice, analysis-based waveforms, fades, background attenuation and optional microphone sensing. Bundled audio stays offline.
- Drop stale take commands on reconnect and stop automatic advancement when the last controller or overlay disconnects.

## 0.8.0 · 2026-12-27

Added quick take and direct desk shortcuts, project-wide type, motion and color controls, native desktop media import, custom intro and outro tracks with per-file levels, local audition and automatic end fade. Avoid routing video bodies through the desktop webview bridge.

## 0.7.0 · 2026-12-27

Added custom host and guest signatures with three looks, independent timing, position, width, text, logo and accent controls. Added two original instrumental themes, ducking while a lower third is visible, manual dialogue mode, fade, stop, optional pairing and video interlock.

## 0.6.0 · 2026-12-27

Added a ceremony desk, standalone LCD output, timed MP4/WebM playout, team lower thirds, editable tribute cards, teaser seconds meter, animated scene wipes, faculty palettes and pinned pages. LCD participates in emergency clear and activation checks.

## 0.5.0 · 2026-12-26

- Graphics adds layer search, a nine-position anchor control, zoom and a canvas-only view.
- Media adds list view, sorting and a built-in font specimen. Projects separates the library and templates. Settings groups categories and links directly to the results editor.
- Refined Persian typography, rank badges, timer and program sequence. Results and teaser fit the safe area after content and font changes. Static boards no longer lose rows after the first page.

## 0.4.0 · 2026-12-26

Adaptive desktop workspace, private program monitor, compact 480 px window, focus mode, contextual Take, output connection counts and protected editing shortcuts.

## 2026-12-17

- **Business Webinar Portrait Update**: Extracted the new studio portrait for سیدجعفر زنوزی (`web/assets/jafar-zenouzi.webp`) cleanly from the supplied poster with transparent cutout edges for the *از ایده تا بیزینس* teaser.
- **Apology & Session Reschedule Full-Screen Scene (`apology`)**: Added a dedicated atmospheric `apology` scene mood (`internal/config/types.go`, `internal/config/presets.go`, `web/studio-ui.js`, `web/silk.js`, `web/scenes.css`, `web/graphics.js`) with warm bronze/midnight glow, unclipped centered explanation card, default *"با پوزش از همراهان گرامی"* preset across both `I2P Festival` and `Blank Studio`, and idempotent `ApologyPresetAdded` migration for existing I2P configs.

## 2026-12-15 — RAYA Studio `0.2.0-alpha`

- **Rebrand & Packaging**: Transformed **I2P Broadcast Studio** into **RAYA Studio** (`RAYA / رایا`, *"Your creative companion."*, `dist/RAYA/RAYA.exe` via `build.bat`), adding `web/assets/raya-mark.svg` app emblem/favicon, updating HTML titles, server logs, and Windows error dialogs (`dialog_windows.go`), and reducing binary size (`9.75 MiB` → `9.35 MiB`) by removing unused `urmia-university.jpg` and optimizing `i2p-logo.png` (`1.37 MB` → `67 KB`).
- **Backend Refactor (`internal/config`, `internal/studio`, `internal/server`)**: Split the Go monolith into focused internal packages with root `main.go` embedding `web/`, single-instance `/health` probe on `127.0.0.1:18765`, `WaitGroup`-tracked shutdown, off-lock persistence (`saveMu`), config-version-gated WS snapshots without `subscribe`/`unsubscribe` broadcast storms, monotonic-backed duration countdowns, bounded QR cache, and strict upload/ZIP validation.
- **Multi-Project Workspace & Reusable Profiles**: Implemented `data/studio.json` (v2) + `data/projects/<id>/config.json` + shared `data/assets/` with ref-checked asset GC, built-in profiles `blank-studio` (`builtInBrand: "none"`, zero I2P leaks) and `i2p-festival` (`builtInBrand: "i2p"`), custom user profiles, idempotent v1 `data/config.json` migration (`config.v1-backup.json`), portable JSON/ZIP export & import, and a `409` safety gate before replacing live on-air graphics on project switch.
- **App Theme vs Broadcast Theme & Modular Control Studio**: Separated device-local App Theme (`Light #F7F8FA` / `Dark #111318` / `System`, `#3978F6`, zero-FOUC `web/theme-init.js`) from per-project Broadcast Theme (`light`/`dark`/`event`/`atmosphere` + `Brand` tokens); modularized `control.js`/`control.css`/`editors.js` into `tokens/shell/live/design/setup/jalali-picker.css`, `api.js`, `store.js`, `projects-ui.js`, `preview-model.js`, `live-deck.js`, `countdown-card.js`, and `form-primitives.js`; added Project Switcher, non-blocking Editing Banner, and Projects & Profiles Manager dialog (`#projects-dialog`).
- **Graphics Engine Hardening**: Gated I2P/Urmia fallback marks and festival copy on `builtInBrand === "i2p"`, tokenized `event` surfaces via brand CSS variables, fixed reused-ID exit-test visibility recovery, paused infinite marquees and `.promo-timer-dot` when hidden, removed 1s clock-tick layout thrashing, and reduced `promo` blur compositor cost.
- **Documentation**: Added `docs/TECHNICAL_AUDIT.md`, `docs/ARCHITECTURE_CURRENT.md`, `docs/ARCHITECTURE_TARGET.md`, `docs/REFACTOR_PLAN.md`, `docs/PROJECT_FORMAT.md`, `docs/PROFILE_SYSTEM.md`, `docs/THEME_SYSTEM.md`, `docs/MIGRATION_GUIDE.md`, and `docs/KNOWN_ISSUES.md`, and updated `README.md`, `README-FA.txt`, `AGENTS.md`, `PROJECT_CONTEXT.md`, `HANDOFF.md`, and `TASKS.md`.

## 2026-12-14

- Created the project and shared agent handoff documentation. Preserved the original specification.
- Selected the supplied transparent I2P mark and poster as references and bundled Vazirmatn under the SIL Open Font License.
- Added the portable Go server, WebSocket state and command acknowledgements, atomic settings, emergency clearing and graphics scheduling.
- Implemented the Persian operator panel, isolated preview, and transparent OBS output for the nine graphics modules.
- Corrected full-screen confirmation, settings field construction, and static asset revalidation following browser and OBS checks.
- Built the Windows x64 release and portable ZIP. Recorded actual verification results and remaining rehearsal tasks.
- Redesigned the Persian operator panel around Live, Design and Setup. Added four studio themes, a 1920 × 1080 layout editor and three lower-third treatments.
- Added the supplied Urmia University mark, offline social brand vectors and a local preview-stage backdrop. Reworked the full-screen package with ivory and navy themes, configurable lighting and particles, and an unboxed Persian clock.
- Added independent scene-mark positions, scale, opacity and visibility, optional scene typography and timings, a Break Time clock and migration of legacy preset lists.
- Verified the 30 and 60 FPS OBS capture matrix and prepared the updated portable release and scene comparison gallery.
- Refined the animated full-screen palettes and compositions, grouped the two official marks with three placement presets, and added depth to the preview monitor.
- Sequenced lower-third entrances and exits by layer, added a dedicated blue Telegram cue, and captured the updated social, QR and full-screen treatments from OBS.

- Unified the waiting and return clocks, added per-scene vector folds and layered transitions, and packaged the updated Windows release with a separate OBS gallery.

- Added the canonical I2P lockup, per-scene logo variants and spacing, and an editable workshop motion poster with an OBS capture gallery.

- Added the Kashef and Zenouzi webinars with the supplied portraits, stream QR codes, and separate editable university and festival marks.
- Added first-class standalone Urmia University logo support (`university` graphic kind, branding logo/opacity/scale controls, non-conflicting placement, optical sizing/spacing balance, and light backing on dark backgrounds), live countdown presets and `set`/inline overrides without mutating saved config, coordinated 900 ms layered full-screen exit transitions with preview exit testing, RTL social overlay alignment and clean Telegram vector icon, and a redesigned animated `interval` ("میان‌برنامه") scene.

- Added the dedicated announcement desk and collision-safe message queue. Removed the university logo backing and corrected manual takes while a full-screen scene is active.

- Fixed subtitle playback alongside social and lower-third graphics. Bound standalone logos to the visible canvas, preserved transparency on purple and dark backgrounds, and documented Refresh for an outdated OBS Browser Source.

- Removed backdrop blur from the on-air social cards to avoid black rectangles in OBS. Improved transparent university mark contrast and separation from the event mark.

- Audited the Windows package and OBS playout. Fixed null imports, stale countdown state, inconsistent duration limits, conflicting preview clocks, and deletion after another tab changes presets.

- Added all 20 Stage-1 Judging Form questions mapped to the 10 webinar slides (combined per-slide presets + individual questions, dark timed defaults, one-time `judgingPresetsAdded` migration, and up to 6-line overlay typography) with a 1-click Slide & Question Quick-Cue Deck inside `زیرنویس و پیام روی تصویر`.

- Added 1-click combined dual-logo control (`logos` show/hide in `studio.go` and `هر دو لوگو با هم` + sequential mark preview preservation in `web/control.js`), aligned optical sizing across scenes/posters/overlays (`88×103px` Urmia vs `118×123px` I2P, independent scene opacity, auto-layering and 1-click logo reset in Design), and reorganized the Live panel grid and countdown card layout.

- Enabled smooth layered auto-exit at `00:00` for timed full-screen scenes (`soon`, `break`, `interval`) when `AutoHide` is enabled (`studio.go`, `web/control.js`), with a `پس از صفر با ترنزیشن محو شود` toggle in the Live Countdown card and matching preview exit sync.

- Redesigned the operator control panel (`/control` across `web/control.css`, `web/studio-ui.js`, and `web/control.html`) with an Apple macOS/iPadOS Pro Studio aesthetic: neutral obsidian and alabaster color tokens across Dark/Light/Event/Atmosphere themes, Apple System Blue (`#0A84FF`/`#007AFF`) & semantic colors, translucent frosted masthead/dialogs, segmented controls, specular hairline borders, iOS-style pill toggle switches, and refined range sliders without altering `/overlay` OBS alpha compositing.
- Replaced the native English Gregorian `datetime-local` input in both Live Countdown ("ساعت مشخص") and Setup Countdown settings with a custom Apple-style Persian Jalali (شمسى) date & 24-hour time picker (`web/jalali-picker.js`, `web/control.js`, `web/editors.js`, `web/control.css`): deterministic Jalali↔Gregorian conversion, Saturday-first RTL grid (`ش ی د س چ پ ج`), `۱۴۰۰–۱۴۲۰` year selector, 24-hour time steppers with `:00/:15/:30/:45` quick pills and `+۱۵ دقیقه` / `+۱ ساعت` / `امروز` actions, while preserving ISO RFC3339 target payloads and `/overlay` untouched.
- Added a default **10-minute (`600s`) pre-broadcast countdown** to all `promo` workshop and webinar teasers (`هنر اقناع در ارائه ایده`, `از ایده تا بیزینس`, `Prompt 2 Product`) with one-time `PromoCountdownAdded` migration (`config.go`, `studio.go`), a non-intrusive upper-left frosted capsule (`.promo-timer` in `web/workshop.css`, `web/graphics.js`) aligned optically with top logos without disturbing poster layout, Live & Setup controls (`web/control.js`, `web/editors.js`, `web/control.css`), and an upgraded feathered radial iris + staggered focus dissolve exit (`1300ms` default `Exit` in `web/scenes.css`, `web/graphics.js`) revealing the live camera feed smoothly at `00:00`.


## Windows distribution 0.14.0

Private source snapshot with Inno Setup packaging, a blank initial workspace and an operator guide for video podcasts. Uninstall preserves user projects.

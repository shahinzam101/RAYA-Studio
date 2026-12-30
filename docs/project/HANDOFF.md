# Development handoff

## 0.19.2

The Windows build starts blank and offers the festival as an optional sample. Run builds and tests under app/. Public builds use the bundled waiting and credits tracks for the countdown and break.

## 0.19.1

The approved blue-circle avatar is the current RAYA mark. The Windows ICO is in build/windows and the web mark is in web/assets.

## 0.19.0

Shared podcast graphics, local video color comparison, optional live captions and automatic SRT export. Tested using simulated OBS and folder picker, native writer unit tests and a local WebM clip. Verify physical switcher, real OBS filters and native dialog on the production machine.

## 0.18.0

Podcast uses the existing local OBS connection. Meter subscription is enabled only for the visible desk. Color previews use a single requested frame. Operator verifies picture, sound playback and remaining recording time.

## 0.17.0

Open Captions > OBS, connect locally on 4455 and opt in per session. Source filters persist in OBS. Disconnect disarms caption automation. SRT stays in memory until exported.

## 0.16.0

Desktop bundles TinyASR, Persian and Silero under web/asr. Keep notices in licenses. Session transcripts are memory-only and use their own clock. Validate WebView2 mic permissions on target hardware.

## 0.15.0

Podcast Studio includes per-project local episodes, manual timing, marker export, previewed lower thirds and private presenter scripts.

## 0.14.0

Shared roadmap templates 1–8 use local festival styling in slides.js and slides.css. Verify HDMI Extend and OBS before broadcast.

## RAYA Studio Pro 0.13.1

Open تیزر و موسیقی, expand تیزر زمان‌دار و میان‌پردهٔ دستی, enter minutes and take تیزر شمارش معکوس نتایج. The clock drives the fade. The standalone 24-second opener remains available. In میان‌برنامه, use قطع موسیقی for audio only or بازگشت به دوربین for picture and audio.

## RAYA Studio Pro 0.13.0 · 2026-12-28

Launch dist/RAYA-Desktop/RAYA-Studio.exe and open «تیزر و موسیقی» in the I2P project. Pick one of the three segments for silent preview, leave «همراه موسیقی» on for a paired take, optionally enable LCD mirroring, then take and confirm. «بازگشت به دوربین» releases the graphic and fades the paired bed. The last picture holds after the score ends. The source of program audio remains /overlay. LCD and private preview remain silent. Do not mix a rendered MP4 with another copy of the same score.
Use «انتخاب موسیقی و شنیدن نمونه» for individual library tracks. Slots preserve local selections. Longer personal music is capped at segment duration and shorter files end early. The new fixed-length rundown cues use the matching bank track or silence. Existing saved orders keep their old entries. The standalone MP4s are rendered from the same timeline at 1080p25 with 48 kHz stereo AAC.

## RAYA Studio Pro 0.12.0 · 2026-12-28

Use dist/RAYA-Desktop/RAYA-Studio.exe. Present > اعلام نتایج دانشکده‌ها > keys 1–4 preview the selected tier, TAKE runs the reveal, CUT is immediate. The light option suppresses ambient motion. In the ceremony scores desk, choosing a category also scopes the team selector. Selecting a team previews the caption. «پخش زیرنویس» takes it and «قطع زیرنویس» clears that layer. «بازبینی جدول» returns the preview to the board.
The official account @i2p.urmia.ac is in the event project's social links, ticker and messages. The result footer and individual award strap carry this fixed I2P identity. If the account changes, update the branded graphics as well as saved copy. Blank Studio has no I2P account added. Lalezar is embedded in web/assets with the SIL OFL in licenses and web. Album graphics and scripts remain local.

## RAYA Studio Pro 0.11.0 · 2026-12-28

Launch dist/RAYA-Desktop/RAYA-Studio.exe. In Present select «اعلام نتایج دانشکده‌ها», choose the faculty, then 1 silver / 2 campus / 3 second chance / 4 combined. Check Preview and use TAKE (Ctrl+Enter) or CUT (Ctrl+Shift+Enter). «بخش بعدی» advances the preview only. A faculty change retains the selected tier when available and otherwise previews all. To start the next faculty from silver, press 1. Enable the LCD mirror if needed. Use light mode for still graphics.
The 29.1.3 OBS installation uses CEF 103. The former color-mix gradients could be discarded and expose a black underlay. Keep a solid fallback on .faculty-air and use explicit RGB. Refresh the Browser Source cache after switching builds if old assets remain. The only OBS used for testing was a separate portable copy. Refresh the disconnected rehearsal file if project data changes.

## RAYA Studio Pro 0.10.1 · 2026-12-28

Use the active festival results project and open Present. The first deck is generated from official project result boards. Use TAKE for animation, CUT for an immediate switch. The regular presentation deck remains available. When the rundown is armed, scheduled individual reveals must be completed before their board goes live. Official boards use i2p-final- IDs. Winner flags indicate silver and the exact campus badge identifies campus entries. Recheck categories after manual edits.

## RAYA Studio Pro 0.10.0 · 2026-12-27

Present is in the left/right navigation rail next to Live. Use /overlay for the combined graphics layer above switcher video, /lcd for the shared studio display, /present for slides alone or /present?full=1 on a dedicated screen. Double-click to enter full screen. Add static=1 for static fallback. Program monitors the slide layer. Check camera framing in OBS. The side layouts leave the opposite side transparent, so the operator must frame the speaker appropriately. The dedicated full display follows the live slide even in camera mode.

The local editor library uses project-scoped localStorage and one previous version. Use JSON for handoff, including private notes and scripts. Media references require matching local library files. The bundled I2P-Roadmap.json and Present-FA.txt are beside the executable. Slides use the supplied official announcement and the brief. The UI starts with a neutral deck on blank projects.

Tablet uses a separate temporary listener on a chosen private IPv4 interface. Pair with a QR code on a trusted network. HTTP is unencrypted and anyone with this session link on that network can see the feed. Stop the session from the operator dialog. Firewall and client isolation can affect reachability. Text overrides clear on the next visual cue or slide. Keep notes private and never send the control surface to OBS.

## RAYA Studio Pro 0.9.0 · 2026-12-27

In Live, open جدول اجرا. Check the draft, fill in pronunciation and script, attach videos from the ceremony library and run preflight. Arm once and use GO. A second press confirms a repeat. Automatic advance is opt-in per row and stops before a scheduled reveal or board. While armed, pending teams block the full board on both the live and ceremony desks. Clear resets the armed order and its history. Drafts are device-local per project and do not travel with project bundles. Check them after changing source data. The generator is capped at 250 items, so verify all faculties on large projects.

Use one active /overlay with audio. Open /lcd and /prompt on separate displays on the same host. Keep /prompt and operator windows out of screen capture. No LAN or camera control was added. The presenter sees the next label and the current script. The operator can send private directions. Browser source count measures connected clients only.

The music shortcut opens the ceremony desk. Expand بانک موسیقی و افکت. Selection and local audition do not start a program take. OBS desktop capture can include local audition. Verify routing and headphones before going live. The input meter displays microphone RMS when enabled. Sensing uses the default input while the bank is open. It is not a program loudness meter. Browser audio routing and microphone support vary. No microphone audio is sent to the server. Music uses streaming media elements, native whole-file looping, approximate trimmed loops, and a dynamics compressor when Web Audio runs. No sample-accurate edit or guaranteed peak ceiling is claimed. Eight new original Sound cues were normalized and encoded as 48 kHz MP3. The two existing cues were retained.

Back up the active data and validate the studio before deployment. The 0.8.0 backup contains replaced files and a manifest of additions. Restore with the app closed. Do not remove runtime data.

## Desktop 0.8.0 · 2026-12-27

Use the four Live shortcuts. Quick take is opt-in until desk close. Standard introductions, tickers and announcements use project messageLook palette, face and motion under Host & Guests. The ceremony desk retains per-person overrides on this device. Choose Project palette for legacy colors. Noto Sans Arabic and B Yekan use installed fonts with Vazirmatn fallback.

ImportPlayout uses the native file chooser and streams into the workspace films directory. Only the ID crosses Wails. Desktop media playback reads loopback URLs directly. Browser controls still POST to /api/films. Music assignments and initial gain are local per project and file. Check system audio capture before auditioning. Files are shared locally and outside project exports.

## Desktop 0.7.0 · 2026-12-27

Live > ceremony > people stores local per-project speaker overrides separately from the original live cues. Music state is ephemeral in internal/studio/show.go. Only /overlay plays the embedded MP3s. Use one audible program source. Test playback permissions and mixer routing in OBS. The optional paired control sends a scene command followed by a music cue. Music starts with the teaser and lasts 24 seconds, independent of countdown duration. Long talks may need manual duck after the name fades.

## Desktop 0.6.0 · 2026-12-27

Open the ceremony desk from Live. The /lcd read-only websocket client runs in a browser on the same PC. Move it to the extended TV desktop and double click to enter fullscreen. Keep /overlay in OBS and select the presenter camera on the switcher. Camera return removes the ceremony scene and result strip. Clear also blacks LCD. Files in data/films are shared across projects, outside project backups. The producer selects a volume before take. Test the actual OBS decoder and audio routing in rehearsal. Per-board display preferences are local to the controller.

## Desktop 0.5.0 · 2026-12-26

Use build-desktop.bat with Go modules and the local TypeScript compiler. web/workbench.css is control-only. Edit workspace behavior in web/_ts/workspaces, then run npm run build:ui. Results and teaser share the stage fitter in web/graphics.js. Keep layout based on the 1920 × 1080 stage even in a small preview iframe. Static boards display all rows. Use automatic cycling for large lists to maintain readable type.

## Desktop 0.4.0 · 2026-12-26

Build with build-desktop.bat. Studio layout lives in web/_ts/studio-layout.ts and web/studio.css. The program and confidence monitors render control snapshots via /preview. Only external /overlay clients should count as outputs. The mode preference is local to raya.workspace. See TEST_REPORT.md for checks and limits.

## Status on 2026-12-15 (RAYA Studio `0.2.0-alpha` Transformation)

Rebranded and refactored **I2P Broadcast Studio** into **RAYA Studio** (`RAYA / رایا`, *"Your creative companion."*, `dist/RAYA/RAYA.exe`) across modular Go packages and modular Vanilla JS/CSS:

- **RAYA Core (`main.go`, `internal/config`, `internal/studio`, `internal/server`, `dialog_windows.go`, `build.bat`)**:
  - Split the single-package monolith into `raya/internal/config`, `raya/internal/studio`, and `raya/internal/server` while keeping `//go:embed web` in root `main.go`, loopback `127.0.0.1:18765`, `/health` single-instance probe, and `WaitGroup`-tracked graceful shutdown.
  - Added multi-project workspace (`data/studio.json` v2 + `data/projects/<id>/config.json` + shared `data/assets/`), built-in profiles (`blank-studio` with `builtInBrand: "none"`, `i2p-festival` with `builtInBrand: "i2p"`), custom user profiles, idempotent v1→v2 migration preserving `data/config.v1-backup.json`, portable JSON & ZIP project export/import with traversal/media validation, reference-checked asset GC, and `409` active-switch confirmation gate.
  - Fixed synchronous disk I/O under `Studio.mu` (`saveMu`), `subscribe`/`unsubscribe` broadcast storms, config-version-gated WS snapshots, monotonic countdown base, QR LRU cache, `*http.MaxBytesError` handling, and `<=4096×4096` raster dimension bounds. Accepts both `X-RAYA-Control: 1` and `X-I2P-Control: 1`.
- **Control Studio & Theme System (`web/control.html`, `web/theme-init.js`, `web/tokens.css`, `web/shell.css`, `web/live.css`, `web/design.css`, `web/setup.css`, `web/jalali-picker.css`, `web/api.js`, `web/store.js`, `web/projects-ui.js`, `web/studio-ui.js`, `web/preview-model.js`, `web/live-deck.js`, `web/countdown-card.js`, `web/form-primitives.js`, `web/control.js`, `web/editors.js`, `web/layout-editor.js`, `web/message-desk.js`, `web/jalali-picker.js`, `web/transport.js`)**:
  - Separated device-local **App Theme** (`Light #F7F8FA` / `Dark #111318` / `System`, `#3978F6`, zero-FOUC `theme-init.js`) from per-project **Broadcast Theme** (`light`, `dark`, `event`, `atmosphere`), so changing operator UI contrast never dirties project config.
  - Added Project Switcher pill, non-blocking Editing Context banner (`editingProjectId !== activeProjectId`), and `#projects-dialog` manager; kept Live strictly on `activeProjectId`.
  - Replaced hardcoded I2P labels/defaults in shared controls with `eventAgnosticLabels(builtInBrand)` and gated judging slide-cue deck visibility on slide presets.
- **Graphics Engine & Assets (`web/overlay.html`, `web/preview.html`, `web/graphics.js`, `web/lower-motion.js`, `web/message-graphics.js`, `web/output.js`, `web/*.css`, `web/assets/*`)**:
  - Added `web/assets/raya-mark.svg`, removed unused `web/assets/urmia-university.jpg`, optimized `web/assets/i2p-logo.png` (`1.37 MB` → `67 KB`), gated I2P/Urmia fallback marks/copy on `builtInBrand === "i2p"`, and tokenized `event` broadcast surfaces via `--navy`/`--orange`/`--white`/`--ink`.
  - Fixed reused-ID `layer.leaving`/exit-test visibility recovery, cancelled child WAAPI animations on interruption, paused infinite marquees and `.promo-timer-dot` when hidden, eliminated 1s tick layout thrashing, and removed heavy `promo` blur passes.
- **Documentation (`docs/`, `README.md`, `README-FA.txt`)**: Added `TECHNICAL_AUDIT.md`, `ARCHITECTURE_CURRENT.md`, `ARCHITECTURE_TARGET.md`, `REFACTOR_PLAN.md`, `PROJECT_FORMAT.md`, `PROFILE_SYSTEM.md`, `THEME_SYSTEM.md`, `MIGRATION_GUIDE.md`, and `KNOWN_ISSUES.md`.
- **Cycle 1 QA & Cycle 2 Status**: Cycle 1 QA (`dist/RAYA/RAYA.exe`, 21/21 Go `-race` tests, 25/25 migration/isolation/security integration tests, 13/13 headless Chrome E2E checks at `1920×1080` and `390×844`) passed with 2 UI preview bugs (`stale preview on active switch` and `empty presenter auto-preview toast` in `web/control.js`) and missing package-level `internal/*` unit tests queued for Cycle 2 verification.

## Status on 2026-12-15 (Promo Teaser Countdown & Iris Reveal)

Enabled 10-minute pre-broadcast countdowns (`Countdown: true`, `ReturnSeconds: 600`) and a smooth `1300ms` feathered radial iris camera reveal on `promo` workshop and webinar scenes (`config.go`, `studio.go`, `web/workshop.css`, `web/scenes.css`, `web/graphics.js`, `web/control.js`, `web/editors.js`). `.promo-timer` floats in the open upper-left header zone (`y=84..176`, aligned with the `y=130` logo band with automatic top-left logo clearance) so existing poster layout stays untouched, with Setup toggle/duration controls and optional Live countdown-card override inside `صفحهٔ تمام‌صفحه`.

## Status on 2026-12-15

Replaced the browser's English Gregorian `datetime-local` input in both Live (`web/control.js`) and Setup (`web/editors.js`) countdown target editors with a custom Apple-style Persian Jalali (شمسى) calendar & 24-hour time picker (`web/jalali-picker.js`, styled in `web/control.css`), outputting standard ISO RFC3339 timestamps for `clock.target` while leaving OBS `/overlay` files unchanged.

## Status on 2026-12-14

Redesigned the operator control panel (`/control`) in `web/control.css`, `web/studio-ui.js`, and `web/control.html` with an Apple-inspired macOS/iPadOS Pro Studio aesthetic:
- **Apple surface & color system**: neutral obsidian dark (`#0B0C0F`) and macOS light (`#F5F5F7`) palettes with Apple System Blue (`#0A84FF` / `#007AFF`) and semantic green/amber/red accents, refined `event` (navy + `#FF8A3D`) and `atmosphere` palettes, and updated theme swatches in `web/studio-ui.js`.
- **Frosted chrome & controls**: translucent `backdrop-filter` sticky masthead, floating dialogs, and notifications; macOS segmented mode switcher; hairline borders with top specular highlights; iOS-style pill toggle switches for checkboxes; custom range sliders; and crisp monitor bezel framing — leaving `/overlay` OBS graphics untouched.

### Previous countdown zero-transition update

Timed full-screen scenes (`soon`, `break`, `interval`) now trigger their smooth layered exit transition into an empty transparent stage when reaching `00:00` whenever `AutoHide` is enabled (`studio.go`, `web/control.js`, `web/control.css`), with an optional `پس از صفر با ترنزیشن محو شود` toggle in the Live Countdown card (defaulting to `countdown.autoHide`, which is `true`) and synchronized zero-exit preview.

### Previous dual-logo synchronization & panel polish

Added 1-click dual-logo synchronization, optical logo alignment, and Live panel polish across `studio.go`, `studio_test.go`, `web/scenes.css`, `web/graphics.css`, `web/studio-ui.js`, `web/graphics.js`, `web/control.html`, `web/control.js`, `web/control.css`, `web/layout-editor.js`, and `web/message-desk.js`:
- **Combined & independent logo controls**: added `logos` atomic show/hide in `studio.go`, a 1-click `هر دو لوگو با هم (I2P + دانشگاه)` card in Live, sequential preview preservation when previewing `event` or `university`, auto-enabled dual-logo layer preview in Design, and a `تراز و شفافیت پیش‌فرض لوگوها` reset button (`#design-reset-logos`).
- **Optical alignment & balance**: sized Urmia University mark to `88×103px` alongside `118×123px` I2P lockup, centered `stageDefault`/`logoLockup` horizontally and vertically (`cy=130` on Webinar promo), and made scene/poster university opacity default to `1` (`look.universityMark?.opacity ?? 1`) instead of inheriting standalone overlay opacity.
- **Tidy Live panel & countdown card**: eliminated the odd grid gap next to `QR Code`, added `.slide-cue-topic` to the Quick Slide Deck, and fixed `.countdown-transport` CSS `grid-area` inheritance so modes, presets, inputs, transport, and scene buttons align in clean full-width rows.

### Previous slide-mapped judging subtitles

Added slide-mapped Stage-1 judging subtitle presets for the 25 Azar webinar (`هنر اقناع در ارائه ایده`) across `message.go`, `config.go`, `studio_test.go`, `web/message-desk.js`, `web/message-graphics.css`, `web/graphics.js`, and `web/control.css`:
- **30 dark, timed presets (`judgingMessagePresets`)**: combines questions per slide (e.g. Slide 5 Q7+Q8, Slide 6 Q9+Q10+Q11) with 25–30s default holds alongside all individual questions (20s hold) and Slide 1/6 notes, plus one-time `judgingPresetsAdded` config migration preserving custom/explicitly empty lists.
- **1-click Slide & Question Quick-Cue Deck**: slide filter tabs (`اسلاید ۱..۱۰`, `عمومی`, `همه`), `اسلاید قبلی`/`اسلاید بعدی`, ASCII/Persian digit search, and 1-click `پخش`/`پیش‌نمایش`/`+ صف` buttons right inside `زیرنویس و پیام روی تصویر`.
- **Multi-line bar fit**: widened 4+ line `bar` overlays (`1640px`) and tuned `.message-overlay[data-lines="3..6"]` so 2- and 3-question slide cards fit on clean single lines without clipping.

### Previous release audit

Release audit verified the Windows executable, Chromium operator panel, settings copy and recovery, and OBS 29.1.3 at 1080p30 and 1080p60. Fixes cover empty JSON collections, countdown lifetime and duration limits, independent scene preview clocks, and an operator-tab race while confirming preset deletion. Details and limits are in TEST_REPORT. Run the audited executable or the refreshed portable ZIP. Existing runtime settings remain alongside the executable.

### Previous alpha-compositing repair

The alpha-compositing repair removes the live social card backdrop blur, which OBS 29.1.3 could render as an opaque black rectangle when a QR cue was also present. The same rounded social design uses its existing self-contained gradient. The official university silhouette remains transparent and uses a high-contrast white treatment over live footage. Bright full-screen layouts retain its navy artwork. Independent marks shift apart only if their live boxes collide. Existing message playout remains enabled.

### Previous playout repair

The playout repair makes messages share the picture with social cards, lower thirds and standalone marks. OBS chooses the nearest available space from the actual overlay sizes. A full-screen slate can still defer a message. The real OBS source had retained a renderer from an earlier build. Refreshing its Browser Source made the already-active university cue appear. The updated university artwork is transparent and a saved position can no longer clip the standalone marks off the canvas. Evidence from an isolated OBS session with a copy of the user's saved layout is in `dist/Playout-Check/`.

### Previous message release

The message release added four announcement modes, local presets, a manual FIFO and delayed takes for occupied lanes. Use the current `I2P-Broadcast.exe` from the release or ZIP. If the previous executable is in use during publication, the update is available beside it as `I2P-Broadcast-Messages.exe`. Close previous instances first. The separate university cue now sits above full-screen graphics and uses a transparent mark. Manual takes for standard foreground graphics end an active full-screen cue through its normal exit. See README-FA and TEST_REPORT for operator workflow and rehearsal results.

### Previous functional and visual polish pass

That pass completed the visual polish and refreshes the portable Windows x64 build (`dist/I2P-Broadcast-Studio/I2P-Broadcast.exe`). Close any previously running executable instance before launching. Changes span `config.go`, `studio.go`, `studio_test.go`, `web/graphics.js`, `web/graphics.css`, `web/scenes.css`, `web/silk.js`, `web/studio-ui.js`, `web/assets/social/telegram.svg`, `web/control.html`, `web/control.css`, `web/control.js`, `web/editors.js`, and `web/layout-editor.js`:
- **Urmia University logo parity & balance**: added first-class `"university"` graphic kind (`top-left` default) and `Branding` fields (`universityLogo`, `universityOpacity`, `universityScale`), non-conflict coexistence with `"event"` and lower-thirds, standalone Live cue & Design canvas drag/scale/opacity/lockup presets, optical size/spacing compensation, and light backing on dark grounds.
- **Live countdown controls**: added live `seconds` / `target` / `countdownMode` overrides on `show` (for `countdown` and timed-capable `screen` moods `soon`/`interval`/`break`) and `action: "countdown"` `mode: "set"` without mutating saved config; Live panel now displays live remaining time synced to `state.clock`, 1/3/5/10/15m presets, inline duration/target/break-return switching, and min+sec inputs in Setup.
- **Layered full-screen exit & alive scenes**: increased default `screen`/`countdown` `exit` to 900 ms (preserving user-saved exits and immediate `"clear"`), fixed non-promo `h1` exit targeting, implemented a 3-step layered exit dissolve + `آزمون خروج` (`preview-exit`) hook, fixed RTL social overlay alignment/`<bdi dir="ltr">` handles and `telegram.svg`, and redesigned `interval` ("میان‌برنامه") with active silk contours, eyebrow pill, divider, light sweep, and drifting particles.

All 12 Go tests, `go vet`, `node --check` across `web/*.js`, isolated browser/E2E checks at 1920x1080 and 390px, and `cmd /c build.bat` passed after final edits. Live OBS Browser Source capture and venue hardware/encoder load were not re-run in this pass and still require venue rehearsal.

### Previous webinar release

The preceding webinar milestone added two webinar presets from the supplied 25 and 26 Azar posters. Run `dist/I2P-Broadcast-Studio/I2P-Broadcast-Webinars.exe` after closing an older instance. The ZIP uses the standard executable name. The promos are editable full-screen scenes with separate event and university marks. Zenouzi's founder title is omitted. Both QR codes lead to the Aparat live URL printed on the posters. The OBS stills are in `dist/Webinar-Previews/index.html`. Existing configurations gain missing webinar presets once if there is room. Read TEST_REPORT for the production-independent checks.

### Previous workshop release

The preceding milestone added the workshop motion poster and three canonical I2P variants. The installed executable was open during publication. Run `dist/I2P-Broadcast-Studio/I2P-Broadcast-Workshop.exe` after closing the previous instance. The ZIP uses the standard `I2P-Broadcast.exe` name. Open the `dist/Workshop-Previews/index.html` gallery. The seeded Prompt 2 Product uses the supplied portrait and 23 Azar poster, with a QR target matching the listed Aparat stream. See REDESIGN for artwork provenance and README-FA for controls. Legacy configs gain the preset once when there is room. Deleting the seeded scene and saving keeps it removed. Preview, saved retake, 1080p30/60 OBS output and both live QR captures passed. Venue encoder load remains pending.

### Previous waiting scene release

The integrated waiting scene. Run `dist/I2P-Broadcast-Studio/I2P-Broadcast.exe` for this build. The older Motion executable is historical. See the 16-image `dist/Teaser-Previews/index.html` gallery. Changes cover studio.go, config.go, studio_test.go, web/control.js, editors.js, graphics.js, studio-ui.js, silk.js and scenes.css. Positive returnSeconds overrides the common clock. A timed scene takes ownership from standalone countdown and stays visible at zero. Legacy stock waiting pages gain a clock on load. A modern saved opt-out remains off. Small digit slots crowded the separator during the initial OBS pass. Wider fixed slots passed the repeated capture matrix. Eight Go tests, vet, Chromium operator checks, OBS 29.1.3 at both 30 and 60 FPS and the x64 build passed. Next rehearse with the actual encoder and confirm event copy and target time.

### Previous motion release
 OBS captures for this pass are in the release's `dist/Motion-Previews/` gallery. See [REDESIGN.md](REDESIGN.md) and [TEST_REPORT.md](TEST_REPORT.md).

- Lower-third entrance and exit sequencing lives in `web/lower-motion.js`. Emergency clear removes any retired layer, and ordinary interruption samples the current look before retracting.
- The full-screen atmosphere, preview wash, per-platform social cues, QR treatment, and three logo compositions are implemented. The supplied logos and the five existing local Bootstrap SVGs are still the source assets. Screenshots use fixture social addresses and names.
- The primary staging test used the installed OBS 29.1.3 binaries in a separate portable profile at 1080p60. Production encoding load and the venue laptop still need rehearsal.
- Windows had the existing installed executable open at publication. The refreshed executable also lives beside it as `dist/I2P-Broadcast-Studio/I2P-Broadcast-Motion.exe`, so it starts with the existing portable data after the current session exits. The updated ZIP contains the new version under the normal `I2P-Broadcast.exe` name.

The previous redesign introduced the three operator views, the preview-only design editor, the two approved full-screen marks, and the light-first scene family. The old operational and portability checks below remain useful context.

- New implementation lives primarily in `web/control.*`, `web/layout-editor.js`, `web/studio-ui.js`, `web/graphics.*`, `web/scenes.css`, and the additive configuration fields in `config.go` and `studio.go`.
- Browser verification exercised pointer placement and scaling, independent university geometry, theme persistence, both logos, private edits, a 390 px panel and acknowledged live confirmation.
- OBS 29.1.3 exposed a placement difference with individual CSS transform properties. Use a composed `transform` for percentage anchoring and scaling. OBS captures document the resulting full-screen output. Keep the requested preview-only asset separate from the transparent overlay.
- Saved presets are portable version-1 JSON. Legacy slates retain their order. A Break Time preset is appended on migration if the older config has room. Existing on-air positions are not affected by applying a new draft.
- Production rehearsal still needs the target laptop and encoder. Official art replacements should use the existing supplied university and festival assets when available.

The first portable Windows x64 release is built. The Go, Chromium and isolated OBS verification runs are recorded in [TEST_REPORT.md](TEST_REPORT.md). The latest engineering milestone was resolving operator dialog, settings editor and OBS asset-cache issues and verifying the live graphics workflow.

### Implemented and exercised

- Embedded loopback server and WebSocket state, acknowledgement, command deduplication, reconnect snapshots, duplicate instance rejection, and shutdown.
- Persian control panel, isolated preview, transparent 1080p OBS output, manual emergency clear, and automation pause.
- Presenter and guest introductions, website and Instagram, event mark and LIVE badge, sponsor rotation, countdown, scrolling announcement, QR, program title and confirmed full-screen slates.
- Portable configuration, atomic writes and backup recovery. Local asset upload and a persistent mixed Persian/Latin guest record were verified. Example settings and Persian rehearsal guides are included in the release.

### Implemented with verification remaining

- Default-browser launch exists. Automated EXE and OBS tests used `-no-browser`.
- Narrow rendering passed at 390 px in Chromium. A live test of the actual OBS Custom Browser Dock and its reserved keyboard shortcuts remains pending.
- SVG validation and upload passed with a simple logo. Test the final event assets, imported fonts, missing-media behavior in OBS, and all planned production shortcut assignments in rehearsal. SVG import supports static elements and internal references.
- A second Windows computer, actual studio video and encoding loads, 60 FPS motion performance, and the Antigravity UI were unavailable for verification. The supplied rules file uses the requested path.

### Pending features

- Optional OBS WebSocket scene control and extra animation presets. OBS WebSocket was used only by the isolated test runner to capture snapshots from OBS.

## Changes and decisions

- `main.go`, `config.go`, `studio.go`, `dialog_windows.go` and `studio_test.go` contain the portable server, configuration and media handling, live state machine, Windows launch feedback and verification.
- `web/` contains the operator panel, isolated preview, shared renderer, transport and original logo. `references/` contains the reference poster. `vendor/` and `licenses/` allow offline development builds with a local Go toolchain and provide notices.
- Configuration revisions prevent one panel from saving over another panel's newer settings. Runtime graphics and schedules start clear. Public event social accounts other than the poster website still require operator input.
- The default development HTTP proxy and sandboxed Chromium Crashpad startup failed. An approved direct fetch populated the vendored dependencies, and a temporary isolated Chrome profile outside the process sandbox provided browser verification.
- Browser testing exposed a blocked dialog form and a read-only textarea type. Confirmation buttons now resolve the explicit decision directly. The settings editor assigns `type` only to input elements. Live static scripts and styles revalidate on refresh after OBS retained a previous build's CSS during testing.

## Commands

```powershell
go run . -data-dir .\.test-data
go run . -no-browser -addr 127.0.0.1:18766 -data-dir .\.test-data
go test -race -count=1 -v ./...
go vet ./...
cmd /c build.bat
& '.\dist\RAYA\RAYA.exe'
```

For production rehearsal, launch `dist/RAYA/RAYA.exe` against a copy of your portable `data/` directory, confirm v1→v2 migration (`data/studio.json` + `data/projects/i2p-default/`), test creating/switching `Blank Studio` and custom projects alongside OBS `1920×1080` Browser Source and Custom Browser Dock (`390px`), and check encoder load on the destination laptop.


## Windows distribution 0.14.0

Private source snapshot with Inno Setup packaging, a blank initial workspace and an operator guide for video podcasts. Uninstall preserves user projects.

# I2P Broadcast Studio verification

## 0.19.0

Shared podcast graphics, local video color comparison, optional live captions and automatic SRT export. Tested using simulated OBS and folder picker, native writer unit tests and a local WebM clip. Verify physical switcher, real OBS filters and native dialog on the production machine.

## 0.18.0

Checked private graphics, saved episodes and marker download in Chrome. Simulated OBS v5 tested recording time, pause, retake boundaries, JSON highlights, input meters, preflight and color controls. Physical switcher and long-run OBS load unverified.

## 0.17.0

Go race, vet, typecheck, JS syntax and node --test tests/obs.test.js passed. Browser test with simulated authenticated OBS v5 and local sample audio covered late attachment, pause, resume, two SRT cues, +250 ms, separate takes, disarm and filter create/update/remove. Initial short waits under load could miss a cue. Finalization now runs separately and export waits for completion. Physical OBS, camera, WebView2, long recording and capture latency remain unverified.

## 0.16.0

Passed Go race suite, vet, TypeScript, 66 JS checks and headless Chrome with the release server and simulated audio. Verified guest selection, manual editing, raised caption, private review, auto overlay, emergency stop, private correction and three SRT cues. The original .gz requests returned empty in Chrome. Renamed compressed assets and retested successfully. Physical microphones, WebView2 downloads and sustained OBS load remain unverified.

## 0.15.0

Podcast Studio includes per-project local episodes, manual timing, marker export, previewed lower thirds and private presenter scripts. Browser checks on the desktop server covered 1920x1080 and 1366x768, persistence, lower thirds and presenter isolation. Physical OBS recording load and WebView2 downloads require workstation verification.

## 0.14.0

Desktop build, production race tests, vet, typecheck and 61 JS checks passed. Chrome rendered eight 1920x1080 roadmap frames. Physical LCD and OBS untested.

## RAYA Studio Pro 0.13.1

Checked input lengths, validated timed takes and replacement fades in the Go suite, and tested the renderer gain and loop logic with a simulated clock.

## RAYA Studio Pro 0.13.0 · 2026-12-28

The desktop amd64 build, production Go race suite including TestFestivalTake, vet, TypeScript and 61 JS syntax checks passed. Exercised preview isolation, explicit confirmation, paired music start, reconnect during the opener, manual camera return and fade, silent take, emergency clear, and arming the new intermission cue in an isolated project. The browser test checked advancing playback and no playing voices in LCD and preview. Portable OBS 29.1.3 captured all three styles, including the Persian countdown. Its test source was muted. No physical mixer, LCD or encoder soak test.
Audio was generated with Sound for this release. The spoken count in the opening take was replaced with five percussion cues edited from that take. Final MP3 measurements were -16.66, -16.63 and -15.99 LUFS integrated, with peaks at or below -1.60 dBTP. Standalone MP4s fully decoded with durations 24, 60 and 32 seconds, 600, 1500 and 800 frames respectively. Preview initially lacked the new stylesheet. It now shares the same CSS as program.

## RAYA Studio Pro 0.12.0 · 2026-12-28

Built and verified the Windows amd64 desktop binary with isolated festival data. All 43 nonempty states matched project names and order on /overlay and /lcd, including duplicates. A preliminary scroll-size check counted decorative overflow. A second check compared the actual rendered rectangles of names, laurels, titles, hints and counts against their containers in all 43 offline views and found no overlap with the edges. A separate portable OBS 29.1.3 Browser Source captured all four views for the 40-team faculty. No production OBS scene was edited.
Checked scoped picks (6/10/24), individual lower-third takes and hide, presenter plate, Instagram announcement, ticker, and social badge. Fixed mixed-direction @ placement and extraneous media requests for hex colors. Verified offline auto rotation, full screen and sampled frames from a silent 15-second review clip. Production-tagged Go race tests, vet, TypeScript, JS syntax (60 files) and desktop build passed. No physical LCD, production stream or sustained load test.

## RAYA Studio Pro 0.11.0 · 2026-12-28

Used an isolated copy of the active project's results with a loopback-only desktop binary. A portable OBS 29.1.3 Browser Source loaded /overlay alongside the browser test. Its captured 1920 × 1080 source showed the repaired background and three tiers for the 40-entry faculty. Automated checks exercised Preview isolation, TAKE sequence, CUT, reconnect, presenter text, mirrored LCD, category selection in ceremony, and arming a board cue. All 43 nonempty states matched project names in order with duplicates preserved and no overflowing team names. The literature campus group was unavailable as expected. The silver solo crest and extra spacing were added after the OBS check.
Desktop production Go race tests, vet, TypeScript, 60 JS syntax checks and the Windows amd64 desktop build passed. A disconnected HTML rehearsal was tested offline for animation, auto advance, empty-state disabling and keyboard selection. No changes were made to OBS profiles or live data. The physical installation and sustained encoder performance remain unverified.

## RAYA Studio Pro 0.10.1 · 2026-12-28

Compared the 412 registration records with 188 judged entries and 592 reviews. Matched 26 direct and 79 top-list entries by tracking code, faculty, name, rank, presentation type and score. Direct is a subset of the top list. The broadcast interpretation assigns 26 direct, 53 campus and 109 second chance. 224 unjudged registrations excluded. Equal names retained independently. The operator should confirm this interpretation as the source does not label a separate campus-only list.

In the 0.10.1 Windows desktop executable, automated browser tests compared the exact 188 strings and tier memberships in the presentation and LCD outputs. Initial bilingual wrapping overflow was fixed and all 11 boards passed layout checks at 1920 × 1080. Also verified the ceremony desk on the first board and 26 scheduled reveals. Go race suite, vet, TypeScript and 60 JavaScript syntax checks passed.

## RAYA Studio Pro 0.10.0 · 2026-12-27

Windows x64 desktop production build. Go race suite including TestPresentRoutesAndPrivacy and TestTabletFeed, vet, TypeScript build and JavaScript syntax checks passed. Browser tests used a temporary project and the executable in headless mode. The 1366×768 operator panel drove 1920×1080 graphic outputs. Eight SVG/HTML slides checked in static and animated modes. Verified preview isolation, LCD mirror, side and camera modes, pause, replay, blackout and restore, reconnect after reload, private text and messages, and 24 changes with static CUT before stopping and restoring the saved selection.

Tested a browser on the same host over the separate private IPv4 presenter listener, including QR generation, receiving the script and director message, and stopping sharing. Isolated portable OBS connected a muted 1080p Browser Source during tests. No physical tablet or HDMI panel, end-to-end live stream, native WebView2 file dialog or sustained FPS measurement. No physical camera feed in the Program monitor.

## RAYA Studio Pro 0.9.0 · 2026-12-27

Desktop production build tested in an isolated data directory. Go race suite with desktop and production tags, vet, TypeScript and JS checks passed. TestRapidProgram uses 1,000 changes with four concurrent readers and simulates loss of the final overlay. Separate tests cover stale GO, blocking early results, controller-only notes, clear, loop duration, invalid out points and independent effects.

Browser integration exercised a 64-item festival order, intro, host, faculty, reveal, prompt direction, LCD, emergency clearing, simultaneous music and effect, fade, import and playback of a WebM excerpt from 1 to 5 seconds at laptop control size. Tested the embedded HTTP application from the Windows executable in headless mode, not physical file selection in WebView2.

Portable OBS loaded a temporary 1920 × 1080 muted Browser Source and stayed connected alongside Chrome during a 24-switch run. No streaming, recording, camera switching or user profile edits. Connection checks do not measure dropped frames or audio fidelity. Ten MP3 files decoded with expected durations. Eight new files measured approximately −19.8 to −17.3 LUFS integrated. Hardware monitoring, input permission, long-session resource consumption, tablets, 4K and actual broadcast encoding remain unverified.

## Desktop 0.8.0 · 2026-12-27

Two browser animation-frame polling checks timed out under concurrent load. Direct timed checks confirmed advancing media and 42% volume. Ten subsequent switches between custom 6 s / 25 s silent MP3 fixtures and bundled intro/outro all advanced past 700 ms and reached the requested 31% level. This measures media element playback only. Passed production-tagged race tests, vet, TypeScript and 49 JS checks. Confirmed quick video take and settings-to-program palette propagation.

Desktop Go import tested with a stub picker, cancellation, a 64 MiB Persian-named fixture and a malformed header. Headless release with Chrome tested WebM playback, MP3 assignment, audition, 42% initial volume and saved project appearance on the presenter output. A short MP3 probe timed out once during concurrent checks. A 25-second probe passed. No matching Windows crash entry was found. The original reported crash was not reproduced. Real WebView2 picker, original file, OBS codecs and physical output are unverified.

## Desktop 0.7.0 · 2026-12-27

Isolated production executable in headless mode, Chrome with autoplay enabled. Played both embedded tracks (24 and 32 seconds), observed volume change from .30 to .066 and recovery, fade, muted LCD, paired tribute, emergency stop. Reviewed both speaker styles and corrected I2P palette precedence. Production OBS autoplay, mixer and hardware monitoring remain unverified.

## Desktop 0.6.0 · 2026-12-27

Passed desktop production Go race tests, vet, TypeScript and 47 JS checks. Isolated executable plus Chrome tested separate control, overlay and LCD, pinning page two, board and team takes, tribute, intro, six-second muted WebM import, advancing playback, automatic expiry, concurrent LCD and emergency clear. Fixed a rank field appearing before the team title. Native WebView2, MP4 codec support, actual OBS audio, 2 GB imports and physical camera/TV were not tested.

## Desktop 0.5.0 · 2026-12-26

Isolated desktop executable in headless mode, temporary data directory, Chrome with embedded assets. Visited all four workspaces at 490×760, 1366×768, 1920×1080 and 3840×2160 without horizontal overflow of their root containers. Exercised layer filter, canvas expansion and zoom, media sorting and list, template switch and results settings. Fixed missing list captions and stale zoom selection during checks.

On /overlay captured a confirmed results take, automatic second page, clear shortcut and teaser take. Previewed 11 festival boards plus a synthetic long title with cycling off. No clipped child overflow detected in sampled boards. The stress case scaled to 60%, so use cycling for dense data. This run did not measure production OBS load or test native multi-display DPI changes.

## Desktop 0.4.0 · 2026-12-26

Go unit, desktop race, vet, tsc and JS syntax checks passed. Chrome checked the embedded control page at 480×640 through 3840×2160. Verified single/dual persistence, focus and deck controls, F1, Esc, emergency clear preserving input, and independent I2P results preview while a different board was live. Isolated OBS portable Browser Source registered one output in short 1080p30 and 1080p60 sessions. No sustained encoder, GPU, physical multi-display or native interaction test.

## Broadcast motion refinement

The 19 requested and supplemental scene and overlay captures were taken from OBS Studio 29.1.3 at 1920 × 1080 and 60 FPS using a separate portable OBS profile. Open the `dist/Motion-Previews/index.html` gallery for the originals. The isolated test scene used the locally bundled stage image under the transparent graphics. Names and social handles in the captures are test fixtures.

- Verified idle and emergency transparency, both original marks on the full-screen scenes and corner presets, light/dark starting screens, title and social rendering, normal hide completion, and decoding the QR from the actual composed frame. Compared a portion of the starting scene away from logos and numbers across successive frames to verify changing background light.
- The final executable also passed an isolated OBS 30 FPS smoke check for full-screen branding, lower-third take and hide, Telegram, and emergency transparency.
- Chromium verified the production renderer's separate lower-third layers, the directional mask, the ordered exit, and interrupted replacement with emergency removal. At the editorial default, the body starts at 91 ms, the name at 280 ms and the role at 378 ms. On a normal 600 ms exit, the role, name, plate and key start withdrawing at 12, 66, 156 and 282 ms respectively.
- Chromium also passed the 390 px control layout, applying the lockup from a private draft, and the dedicated Telegram cue with its bundled blue-treated vector. Browser testing found that the new .47 intensity preset conflicted with the old .05 step. The final editor uses a .01 step, and applying layouts passed after the change.
- All six Go tests, Go vet, JavaScript checks, and building the Windows AMD64 executable passed. A development-machine OBS spot reading with the test QR scene active showed 60.0 FPS and 0.28 ms average frame render time. Performance with the production cameras and encoder remains unverified.

## Redesign verification

The redesign was verified on the development machine on 2026-12-14. OBS Studio 29.1.3 used its actual CEF 103 Browser Source in a separate portable copy, with both canvas and output set to 1920 × 1080. The output was tested after explicitly setting OBS and the source to 30 FPS and then 60 FPS. This did not use the festival's production profile. [OBS 29-era test protocol](https://github.com/obsproject/obs-websocket/blob/5.2.3/docs/generated/protocol.md)

| Test | Result |
|---|---|
| Browser views and layout | Chrome passed desktop and 390 px views, theme persistence, pointer drag and resizing, independent university-logo coordinates, explicit apply, transparent live output while editing, and confirmed full-screen takes. The OBS visibility event paused the ambient layer in the browser test. |
| Browser Source | Seven scenes in each of two themes at each frame rate. The 28 actual OBS frame captures are in `dist/Scene-Previews/`. The checks covered original-color marks, centered timer, correct background theme and opaque full-screen frames. Emergency clearing returned the source to zero alpha. A final navy-countdown check also passed a real Browser Source refresh at 60 FPS. |
| Backend and portability | Six Go tests passed, including legacy configuration migration, independent host and guest placements, stable on-air scene geometry, and the slate's own return timer. Go vet, JavaScript syntax checks and the Windows AMD64 build passed. |

With a scene visible and no encoder load, OBS spot readings reported 30.0 and 60.0 active FPS at their selected rates and 0.18–0.28 ms average frame render time across the capture matrix and final refresh check. The machine was a Windows development host using an NVIDIA RTX 3050 Laptop GPU. These readings describe the isolated Browser Source scene. The venue laptop, actual encoding load, and physical OBS dock rehearsal remain pending.

## Initial portable release verification

2026-12-14. Development host running Windows build 26300, Go 1.27.1 for amd64, Chrome 159 and OBS Studio 29.1.3. OBS checks used a separate portable copy with a temporary scene and 1920 × 1080 Browser Source. Portable-mode setup and screenshot request references are linked below. [OBS portable mode](https://obsproject.com/kb/portable-mode) · [OBS WebSocket test protocol](https://github.com/obsproject/obs-websocket/blob/5.2.3/docs/generated/protocol.md)

## Results

| Test | Observed result |
|---|---|
| Go module integrity, Go tests and vet, JavaScript syntax | `go mod verify`, all five `go test -count=1 -v ./...` tests, `go vet ./...`, and `node --check` for all browser modules passed. |
| Compiled Windows executable | Built with `cmd /c build.bat`. Started from a path containing spaces and Persian characters, with a different working directory. Created its portable data directory. A second process on the same port returned an explicit conflict. |
| Configuration and media | Saved and restored a mixed Persian/Latin guest record. Verified older backup on corrupt primary, stale settings rejection, missing media HTTP response, accepted static SVG, rejected scripted SVG, and imported a PNG through the HTTP interface. |
| Control UI and WebSocket | Observed preview isolation, lower-third motions, 390 px Chromium panel without horizontal overflow, lower-third/social collision handling, countdown continuity after reload, and explicit full-screen confirmation. Exercised 45 rapid show/hide pairs and a second client. |
| Additional graphics | Exercised Instagram, a program title, a scrolling ticker, and rotation of two sponsor entries. Generated and decoded the website QR after compositing a 1080p screenshot and compressing it as a quality-45 JPEG. |
| Recovery and emergency | Checked transparently empty startup, emergency clear, graceful shutdown, browser reconnection, and restart with automation paused and persisted guests intact. |
| Actual OBS Browser Source | At 1920 × 1080 the idle and cleared screenshots had zero alpha throughout. A Persian lower third rendered with transparent space around it and recovered across OBS's Browser Source refresh. Scheduled website graphics waited until the lower-third exit and appeared without operator action. |

## Measurements

Seven-second development-host samples with the application and two Chrome test tabs. CPU is expressed as a percentage of one logical core. Chrome RSS is the sum of the isolated browser process and children and can count shared pages more than once.

| Sample | Go CPU | Go RSS | Chrome CPU | Chrome summed RSS |
|---|---:|---:|---:|---:|
| Idle | 0.0% at sample resolution | 19.0 MiB | 0.0% at sample resolution | 709.4 MiB |
| Preview and live graphics active | 0.0% at sample resolution | 19.0 MiB | 0.9% | 642.2 MiB |

Separate OBS spot readings with the Browser Source and no encoder load showed 30.0 active FPS. The reported average render time was 0.18–0.23 ms and OBS memory was 157.31–157.56 MB. These readings describe the test scene and current machine.

## Rehearsal still required

- Copy and launch the release on the destination Windows laptop with networking off. Verify double-click opens the default browser. Automated startup runs used `-no-browser` and served the application over loopback.
- Verify the actual OBS Custom Browser Dock and all assigned shortcuts, official sponsor materials, imported fonts, long final names, and editable social addresses.
- Run the real scene stack and encoder at the intended output settings. Check 30/60 FPS behavior and scan the QR from an actual OBS recording at the intended stream bitrate.
- Follow [README-FA.txt](../README-FA.txt) for the operator checklist.


## Integrated waiting scenes · 2026-12-14

- Go tests passed 8/8 including stock migration, modern opt-out, manual and target deadlines, pause and resume, replacement safety, expired target rejection, hold at zero and clear. Vet and browser module syntax passed.
- Isolated Chromium on port 18869 verified private preview, confirmed take, unchanged scene DOM during restart, pause/resume/reset, full-screen overlap during crossfade, final removal and emergency clear.
- Portable OBS 29.1.3 with a 1920 × 1080 Browser Source on isolated loopback captured eight compositions in both themes at 30 and 60 FPS. Both marks, opaque frames, background movement with paused clock, in-place timer activation and emergency transparency passed. The first run exposed cramped digit spacing. The repeated matrix uses the wider final spacing. One test script incorrectly reused its socket variable for a state snapshot. The corrected harness passed both rates.
- OBS spot readings were 30.0 and 60.0 FPS with 0.21 ms average frame render time at each sample. These are OBS readings in isolation. Venue encoder load remains unverified. The gallery holds the 60 FPS stills.



## Workshop promo and canonical marks

- Nine Go tests passed, including the original waiting clock tests, one-time promo migration, full-screen confirmation, renderer payload, invalid QR destination rejection and removal persistence. Vet and module syntax passed.
- Chromium verified a private promo preview, confirmed take and saved retake, I2P variant and X/scale/opacity edits, pair spacing, university visibility and emergency clear. The live layer retained its existing marks during private editing.
- OBS 29.1.3 at 1920 × 1080 captured light and dark promos and all three I2P variants on Waiting at 30 and 60 FPS. Both promo frames decoded to the supplied poster's stream address. Normal hide and emergency clear returned alpha to zero. OBS reported 30.0 and 60.0 FPS in isolated spot checks with no encoder. The published stills are from 60 FPS.



## Kashef and Zenouzi webinar promos

- Ten Go tests passed, with migration from the preceding workshop release, title omission and deletion persistence covered. Vet and module syntax passed.
- The private Chromium preview verified the Zenouzi copy, separate university position, scale, opacity and show/hide, an unchanged event mark, a saved retake and emergency clear.
- The final executable was tested in OBS 29.1.3 at 1920 × 1080 and 60 FPS. Both marks were detected in all four captures and both themes decoded the Aparat live URL. Hiding the university mark preserved the event mark. Normal hide and emergency clear returned alpha to zero. The test used the isolated OBS profile without a venue encoder.

## Final functional and visual polish · 2026-12-14

- **Static checks (after final edit):**
  - `go test -count=1 -v ./...` -> PASS (12/12 Go tests passed, including `TestUniversityLogoParityAndDefaults` and `TestLiveCountdownOverridesAndSet`).
  - `go vet ./...` -> PASS.
  - `node --check` across all `web/*.js` (`control.js`, `editors.js`, `graphics.js`, `layout-editor.js`, `lower-motion.js`, `output.js`, `silk.js`, `studio-ui.js`, `transport.js`) -> PASS.
- **Isolated browser & E2E verification (`127.0.0.1:18766`, clean `POST /api/shutdown`):**
  - 44/44 live assertions passed with 0 console, page, or HTTP errors.
  - `/overlay` (1920 × 1080): verified balanced dual logos (`soon` light/dark, `interval`, `break`, `technical`, `ending`, `thanks`, `countdown`), light pill backing on dark ground, redesigned `interval` ("میان‌برنامه") with eyebrow pill/divider/light sweep/21 silk paths/6 particles, coordinated `.slate.exiting` dissolve (`~480ms` mid-exit and transparent `#stage` at `~1280ms`), RTL social overlays with `<bdi dir="ltr">` handles and clean `telegram.svg`, and simultaneous standalone `event` (`top-right`) + `university` (`top-left`).
  - `/control` (1440 × 900 desktop and 390 × 844 narrow dock): verified Live `university` cue row, continuous countdown readout, 1/3/5/10/15m presets, duration/target/break switching, Start/Pause/Resume/Reset, Design pointer drag/resize/opacity/scale/lockup presets/apply/`آزمون خروج` (`preview-exit`), Setup university branding & min+sec countdown inputs, and 0 horizontal overflow (`scrollWidth=390`) across all tabs. Caught and fixed RTL BiDi reversal on `.cue-summary` social handles (`<bdi dir="ltr">` in `web/control.js`), then re-verified clean.
- **Portable Windows x64 build:** rebuilt `dist/I2P-Broadcast-Studio/I2P-Broadcast.exe` and refreshed `examples/config.sample.json` via `cmd /c build.bat`.
- **Remaining verification:** live OBS Browser Source capture and actual venue laptop / camera / encoder load were not exercised in this pass and remain to be tested during venue rehearsal.


## Message desk and OBS take correction

- Thirteen Go tests passed. The added test covers a university take over a full-screen slate, a manual foreground take dismissing that slate, a message waiting behind a lower third, pinned and timed behavior, FIFO playback and emergency clear. Go vet and browser module syntax passed.
- A separate Chromium profile verified private preview, correct bidi fragments, one-action takes and hide, saved preset creation/copy/reorder/delete, actual pointer drag, and a 390 px control panel. A preview acknowledgement now refreshes the outline after the iframe has drawn.
- Isolated OBS 29.1.3 passed 1920 × 1080 at 30 and 60 FPS. Both a separate university take over intermission and transparent pixels around the logo were checked. The manual presenter take dismissed the full-screen cue. All four message modes captured successfully, the crawl advanced, and collision deferral, queued playback and clearing were exercised. Earlier harness runs exposed an escaped CSS variable and a stale test snapshot assertion. The corrected build and harness passed. The venue encoder and production profile were outside these runs.



## Simultaneous subtitle and logo playout

- The reported subtitle delay reproduced in the previous release with a copy of the portable settings. Instagram occupied the same broad band, so the subtitle waited. The new layout uses the displayed bounds and keeps the message live when an ordinary overlay arrives or leaves. Emergency clearing and full-screen deferral remain tested.
- In the actual idle OBS window the university cue was active on the server while its Browser Source showed the previous renderer. Refreshing the source exposed the logo immediately using the same cue. There was no active stream or recording during the check.
- The isolated 1920 × 1080 OBS reproduction used the saved university position and the same purple background. It checked the university mark, concurrent Instagram and subtitle, the subtitle returning without restarting, non-overlap with a presenter title, the off-canvas clamp, and fully transparent clear. The thirteen Go tests, vet and module syntax passed.



## Social card alpha and independent marks

- OBS 29.1.3 reproduced over 46,500 near-black pixels around the social card when QR was also active with the previous build. Removing the card backdrop blur eliminated the rectangle in the corrected Browser Source. The same purple backdrop, social and QR combination, overlapping saved mark anchors, and simultaneous subtitle take were used at 1920 × 1080. The evidence is in dist/Transparency-Check.
- The university artwork stays transparent and the mark moves clear of the festival logo when the configured positions meet. The source returned to fully transparent after emergency clear. Thirteen Go tests, vet and JavaScript syntax checks passed.



## بازبینی نسخهٔ ویندوز و خروجی OBS

| بخش | نتیجه |
|---|---|
| آزمون‌های Go | ۱۶ آزمون، همراه با ۸ اجرای دوباره با ترتیب تصادفی. پوشش خودکار کد Go برابر ۷۱٫۵٪ بود. |
| آزمون هم‌زمانی و بررسی کد | سه اجرای موفق آزمون race، به همراه Go vet و بررسی نحو فایل‌های JavaScript. |
| پنل در Chromium | پیش‌نمایش مستقل، تایمر و جایگزینی آن، راست‌به‌چپ، کشیدن گرافیک در چیدمان، مدیریت پیش‌تنظیم، تغییر هم‌زمان از پنل دوم، عرض ۳۹۰ پیکسل، ورودی JSON خالی و اتصال مجدد. |
| OBS 29.1.3 | هر دو نرخ ۳۰ و ۶۰ فریم در ۱۹۲۰×۱۰۸۰. هفت خانوادهٔ صحنه، QR قابل خواندن، کارت‌های اجتماعی و زیرنویس هم‌زمان، معرفی مجری و مهمان، نگه‌داشتن شمارش روی صفر، صف پیام، بارگذاری و نمایش خودکار حامی و پاک‌کردن اضطراری. |
| بستهٔ ویندوز | اجرای فایل x64 در پوشهٔ موقت فارسی، بازیابی از کپی پشتیبان تنظیمات کاربر، شروع با خروجی شفاف، رد اجرای هم‌زمان روی همان پورت و خاموش‌شدن عادی. |

### موارد اصلاح‌شده

- فهرست‌های خالی با مقدار JSON برابر null اکنون به شکل فهرست خالی به پنل می‌رسند. تنظیمات خالی عمداً دوباره با نمونه‌ها پر نمی‌شوند.
- اگر گرافیک تایمر با گرافیک دیگری جایگزین شود، ساعت جداگانه فعال نمی‌ماند. فرمان ادامه پس از شروع خروج تایمر نیز پذیرفته نمی‌شود.
- پنل پخش و تنظیمات مدت شمارش یک سقف مشترک ۳۰روزه دارند. زمان‌های دقیق دور باعث سرریز زمان انتظار برنامه نمی‌شوند.
- پیش‌نمایش یک صحنه، مدت همان صحنه را نشان می‌دهد. پیش‌نمایش تایمر زنده، مکث و ادامهٔ همان تایمر را دنبال می‌کند.
- اگر پنل دیگری فهرست پیش‌تنظیم‌ها را هنگام باز بودن تأیید حذف تغییر دهد، حذف انجام نمی‌شود و پنل درخواست انتخاب دوباره می‌کند.

### محدودهٔ آزمون

OBS با پروفایل پرتابل آزمایشی و کپی تنظیمات کاربر اجرا شد. پردازش تصویر دوربین، انکودر استریم و تمرین طولانی با تجهیزات سالن در این بررسی اندازه‌گیری نشدند. آزمون تصاویر در dist/Release-QA قرار دارد.

## Slide-mapped judging subtitles · 2026-12-14

- **Go checks (after final edits):** `go test -count=1 -v ./...` (all tests including `TestJudgingPresetsAndMigration` and `TestNullCollectionsImportDoesNotBreakOperatorPanel`), `go vet ./...`, and `node --check` on all `web/*.js` passed.
- **Isolated headless Chrome verification (`127.0.0.1:18767`, copied `dist/I2P-Broadcast-Studio/data/config.json`):** verified automatic migration to 36 total message presets (`6` existing + `30` judging/slide presets), Slide 1–10 tabs, 1-click live take on Slide 5 (Q7+Q8 together, `1640×134px`, zero clipping) and Slide 6 (Q9+Q10+Q11 together, `1640×169.5px`, zero clipping), ASCII/Persian digit search (`7` matching Q7), and `390×844` dock layout with zero horizontal overflow (`scrollWidth=375 <= 390`). Live OBS Studio capture of the new multi-question bar layout remains pending user rehearsal.

## Dual-logo synchronization, alignment & Live panel polish · 2026-12-14

- **Go & JS checks (after final edits):** `go test -count=1 ./...` (including `TestLogosCombinedShowAndHide`), `go vet ./...`, and `node --check` on all `web/*.js` passed.
- **Isolated headless Chrome verification (`127.0.0.1:18767`, copied runtime `data/config.json`):** verified `design-layer` auto-checking in Design, `#design-reset-logos` reset, 1-click `هر دو لوگو با هم` live take (`event` `118×123` top-right + `university` `88×103` top-left simultaneously), sequential preview preservation (`هر دو لوگو (I2P + دانشگاه)`), aligned Webinar poster marks (`cy=130`, `opacity=1`), single-row countdown controls, 2-second timed scene auto-exiting cleanly through `.slate.exiting` at `00:00` to an empty stage (`0` graphics), and `390×844` zero horizontal overflow (`scrollWidth=375 <= 390`). Live OBS Studio capture of the updated layout remains pending user rehearsal.

## Apple-inspired operator UI redesign · 2026-12-15

- **Static & build checks:** `go test -count=1 ./...`, `go vet ./...`, `node --check` across all `web/*.js`, and `cmd /c build.bat` passed.
- **Isolated headless Chrome verification (`127.0.0.1:18768`):** captured and visually inspected `1440×900` Live (Dark & Light Studio), Design, Setup, and `390×844` narrow dock views (`scrollWidth=375 <= 390`, zero console/runtime errors), confirming legible contrast, iOS pill switches, frosted masthead, segmented controls, and unchanged `/overlay` rendering.

## Persian Jalali date & 24h time picker · 2026-12-15

- **Calendar math & build checks:** Jalali↔Gregorian roundtrip & `Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Tehran' })` cross-check across 2020–2035 (`0` mismatches), `go test -count=1 ./...`, `go vet ./...`, `node --check` on all `web/*.js`, and `cmd /c build.bat` passed.
- **Headless Chrome E2E verification:** opened Live "ساعت مشخص" Jalali popover (`آذر ۱۴۰۵`, Saturday-first grid, `24h` LTR stepper, zero past-date warning for tomorrow, `Escape` closing popover without triggering emergency clear) and confirmed Setup tab mounts `.jalali-field` without native `input[type="datetime-local"]`.

## Promo & Webinar Teaser Countdown + Feathered Iris Exit · 2026-12-15

- **Go & static checks:** `go test -count=1 ./...` (including updated `TestWorkshopPresetAndTake` and new `TestPromoCountdownAndAutoHide`), `go vet ./...`, `node --check` on all `web/*.js`, and `cmd /c build.bat` passed.
- **Isolated headless Chrome E2E (`127.0.0.1:18771` & `127.0.0.1:18772`):** verified `هنر اقناع در ارائه ایده` and `از ایده تا بیزینس` webinars render `.promo-timer` at upper-left (`140,84..518,176`) with `[]` bounding-box collisions against logos, speaker card, details, footer, and QR code; confirmed `.screen-card` layout (`extra` grid area, full-width slate selector, full-width `پخش/پیش‌نمایش/مخفی` buttons, live `تنظیم با کارت شمارش` sync, zero card collisions across `1440×900`, `900×900`, and `390×844` with `0` console/runtime errors), Design & Setup audits, radial `mask-image` exit, and full layer cleanup post-exit.

## RAYA Studio 0.2.0-alpha Refactor & Multi-Project QA · 2026-12-15

Full verification details and Stage 1 Baseline vs AFTER performance benchmarks are documented in [docs/TEST_REPORT.md](../TEST_REPORT.md).

- **Go & static checks (Cycle 2 final):** `go vet ./...`, `go test -race -count=1 ./...` (**26/26 PASS** across root `raya` `21/21`, `internal/config` `3/3`, `internal/server` `1/1`, `internal/studio` `1/1`), `node --check` on all `web/*.js`, and `cmd /c build.bat` (`dist\RAYA\RAYA.exe` `9,806,848` B + `README.md`, `README_FA.md`, `CHANGELOG.md`, `examples\config.sample.json`, `licenses\`) passed. Legacy `dist\I2P-Broadcast-Studio\data\config.json` remained untouched.
- **Isolated integration, migration, isolation & security suite (`dist\RAYA\RAYA.exe`):** **25/25 PASS** covering idempotent v1 → v2 migration (`config.v1-backup.json` + `studio.json`), 13-step project isolation (`i2p-festival` vs `blank-studio`, background editing while active project stays live on `/overlay`, `409` live-switch confirmation gate, ZIP export/import, custom profiles), corruption recovery (`studio.json` and `config.json` primary/backup fallback), `../../` ZIP traversal rejection, SVG `<script>` rejection, CSRF `403`, rapid command bursts + WS reconnect, and Persian ZWNJ Windows paths (`C:\Windows\Temp\مسیر تست‌رایا\داده`).
- **Headless Chrome E2E (`1920×1080`, `1440×900`, `390×844`):** **14/14 PASS** with 0 console/runtime errors, verifying Light (`#F7F8FA`) / Dark (`#111318`) / System App Themes (zero FOUC, zero config dirtying), Blank Studio zero-I2P isolation, migrated I2P judging deck & webinar countdown, Cycle 2 preview-refresh and empty-presenter fixes on project switch, Design exit-test recovery, `390px` OBS dock (`scrollWidth=375 <= 390`), and **-15%** Chrome WorkingSet reduction on the workshop promo scene (`778.82 MB` → `662.66 MB`).
- **Unavailable environment / pending rehearsal:** live OBS Studio (`29.1.3` / `CEF 103`) capture and physical venue encoder load were not invoked directly during automated headless Chrome verification and remain recommended for venue rehearsal.




## Windows distribution 0.14.0

Private source snapshot with Inno Setup packaging, a blank initial workspace and an operator guide for video podcasts. Uninstall preserves user projects.
Smoke test of the installer file payload with registry and shortcuts disabled verified the executable hash, one blank project and one blank profile on first run. Full registration and uninstall not exercised.

# Development checklist

## 0.19.2

The Windows build starts blank and offers the festival as an optional sample. Run builds and tests under app/. Public builds use the bundled waiting and credits tracks for the countdown and break.

## 0.19.1

Verified the blue-circle icon at 16 and 32 pixels on light and dark surfaces.

## 0.19.0

Shared podcast graphics, local video color comparison, optional live captions and automatic SRT export. Tested using simulated OBS and folder picker, native writer unit tests and a local WebM clip. Verify physical switcher, real OBS filters and native dialog on the production machine.

## 0.18.0

Field checks pending on physical switcher, camera color and sustained recording load.

## 0.17.0

Verify mixer latency with a reference recording and inspect camera color on target hardware. Validate WebView2 permissions.

## 0.16.0

Implemented shared Persian caption controls and per-episode guest selection. Remaining field verification covers the production mixer and a sustained OBS recording.

## 0.15.0

Podcast Studio includes per-project local episodes, manual timing, marker export, previewed lower thirds and private presenter scripts.

## 0.14.0

[x] Restyle roadmap with motion and preserve existing deck content.

## RAYA Studio Pro 0.13.1

- [x] Wire supplied tracks to the timed results teaser and repeating intermission.

## RAYA Studio Pro 0.13.0 · 2026-12-28

- [x] Deliver three branded motion sequences with matching audio, private preview, LCD option and camera return.
- [x] Check the paired take and early exit in the isolated desktop build, check screenshots from portable OBS, and verify offline H.264 exports.
- [ ] Calibrate the actual studio mixer and OBS monitor setup with the presenter before the live transmission.

## RAYA Studio Pro 0.12.0 · 2026-12-28

- [x] Rework all eleven faculty boards and the I2P lower thirds. Keep the approved results intact and verify right-to-left handle isolation.
- [x] Scope the camera caption picker to the selected category and support a private review and independent hide.
- [ ] Rehearse on the venue hardware and check legibility from the back of the room with the encoder running.

## RAYA Studio Pro 0.11.0 · 2026-12-28

- [x] Repair OBS 29 results backgrounds and give each name its own bounded tile.
- [x] Add silver, campus, second chance and combined previews with explicit takes, category scripts, mirrored LCD, ceremony and board cue support. Keep the 188 official entries unchanged.
- [ ] Venue rehearsal with the actual switcher, LCD, audio and encoding load. Confirm legibility at audience distance, then decide when to take each group.

## RAYA Studio Pro 0.10.1 · 2026-12-28

- [x] Reconcile all 188 judged entries against both selection lists and verify all eleven faculty renders on program and LCD.
- [ ] Confirm the interpretation of the overlapping top-40-percent list with the event owner before broadcast.

## RAYA Studio Pro 0.10.0 · 2026-12-27

- [x] Add and validate project-specific Present, hardware-switcher layouts, tablet delivery, presenter privacy, manual takes, reconnect and static fallback.
- [ ] Verify on the physical tablet and HDMI panel with production network, framing and live encoder load. Check sustained 30/60 FPS and WebView2 import/export on event hardware.

## RAYA Studio Pro 0.9.0 · 2026-12-27

- [x] Run scheduler concurrency tests, stale command and result guards, private prompter, VTR and independent audio integration checks.
- [x] Verify an isolated portable OBS Browser Source alongside a 1080p browser output.
- [ ] Rehearse on actual switcher, LCD, studio mic and isolated headphones, measure sustained encoder and GPU load with the production scenes, and inspect 4K scaling.
- [ ] Validate native file chooser interaction with large production media. Confirm loop seams and final program levels on the studio chain. Consider a separate authenticated tablet transport and calibrated program metering.

## Desktop 0.8.0

- [x] Exercise browser film, audio and live style changes and native ingestion with a simulated chooser.
- [ ] Confirm the original failing video in the real WebView2 window and rehearse OBS audio before broadcast.

## Desktop 0.7.0

- [x] Check speaker preview, program takes, music duck, fade, LCD isolation and emergency stop.
- [ ] Rehearse actual microphone and music levels in OBS with a single audible /overlay source.

## Desktop 0.6.0

- [x] Check independent LCD, result takes, lower third, video expiry and emergency clear.
- [ ] Rehearse camera framing, TV exposure, WebView2 import, OBS codec and audio levels on production hardware.

## Desktop 0.5.0

- [x] Rework graphics, media, projects and settings and check compact layouts.
- [x] Check all eleven sample boards, long Persian copy and teaser rendering.
- [ ] Rehearse the final event data in OBS on the production displays and check legibility from audience distance.

## Desktop 0.4.0

- [x] Verify compact and dual layouts, isolated preview, emergency clear and OBS source connection.
- [ ] Validate sustained GPU and encoding load under production sources and moving the native window across physical displays.

A checked item has an implementation and verification recorded in [TEST_REPORT.md](TEST_REPORT.md). Unchecked items carry an explicit status.

## P0 — Critical livestream functionality

- [x] Transform I2P Broadcast Studio into RAYA Studio `0.2.0-alpha` (`internal/{config,studio,server}`, `dist/RAYA/RAYA.exe`, `data/studio.json` v2 multi-project store, `blank-studio` + `i2p-festival` profiles, idempotent v1→v2 migration, independent Light/Dark/System App Theme vs Broadcast Theme, active vs editing project isolation, and modular Control Studio UI/CSS).
- [ ] In progress — Cycle 2 fixes & final QA verification (`web/control.js` active-project switch preview clear, package-level `internal/*` Go unit tests, and final `RAYA.exe` build + OBS/Chrome verification).
- [x] Run the release audit at 1080p30 and 1080p60. Verify the Windows package, restart and reconnection, backup recovery, clock replacement, and concurrent preset operations.

- [x] Verify Browser Source transparency around social cards alongside QR and subtitles. Keep the two independent marks legible and clear of each other.

- [x] Repair simultaneous social cards, subtitles and university marks. Verify saved coordinates, automatic relocation, and resolution of the stale Browser Source renderer.

- [x] Preserve the complete brief, create shared handoff files and workspace rules, and include the approved branding reference.
- [x] Build the embedded loopback server, portable state, configuration backup and recovery.
- [x] Connect the transparent OBS Browser Source, Persian operator panel, isolated preview and emergency hide.
- [x] Exercise lower thirds, guest presets, website and Instagram, event mark, and live command synchronization.
- [x] Run automated checks and package the Windows x64 portable release.
- [ ] In progress — Shortcut behavior is implemented. Rehearse the shortcuts and confirm browser-reserved keys in the OBS Custom Browser Dock.
- [ ] Blocked — Rehearse with the actual studio source stack on the destination laptop. The laptop and production operator were unavailable in this session.

## P1 — Important production features

- [x] Add broadcast messages, reusable presets, a manual queue, overlap protection and private layout editing. Exercise messages and the transparent university cue in OBS.

- [x] Add the Kashef and Zenouzi webinar promos and verify independent university branding, both themes and the live QR.

- [x] Add canonical I2P variants, balanced university placement, private per-mark controls and the editable Prompt 2 Product promo. Verify both themes and live QR output in OBS.

- [x] Integrate the server clock into waiting and break scenes, preserve optional untimed mode and verify preview, restart, pause, fixed targets, layered scene replacement and both OBS frame rates.

- [x] Implement and exercise countdown, sponsor rotation, announcements, QR, program titles and confirmed full-screen slates.
- [x] Verify automatic rotation, browser reconnection and emergency clear. Record development-machine resource observations.
- [x] Include Persian setup, troubleshooting and a preflight checklist.
- [x] Redesign Live, Design and Setup, verify a 390 px layout and confirm the draft stays private until Apply.
- [x] Add four operator themes, three nameplate treatments, locally bundled social marks, and independent logo positions in the full-screen scene editor.
- [x] Add light-first full-screen art direction, two original marks, unboxed Persian time, per-scene controls, and a return clock for Break Time.
- [ ] Pending — Verify official sponsor materials, imported fonts and final public social links with the event team.
- [x] Capture all seven full-screen scenes at 1920 × 1080 in each theme at 30 and 60 FPS in OBS 29.1.3.
- [x] Capture the motion pass in actual OBS at 1080p60, including atmospheric scenes, logo compositions, styled socials, QR and all three lower-third treatments.
- [ ] Blocked — Measure sustained 60 FPS and encoding load under the intended production configuration. The production hardware and source stack were unavailable.

## P2 — Optional enhancements

- [ ] Pending — Optional OBS WebSocket scene control after the core rehearsal.
- [ ] Pending — Additional animation presets and advanced customization.


## Windows distribution 0.14.0

Private source snapshot with Inno Setup packaging, a blank initial workspace and an operator guide for video podcasts. Uninstall preserves user projects.

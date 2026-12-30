# I2P Broadcast Studio — Professional Portable OBS Graphics System

## 1. Project Objective

Build a complete, production-ready, lightweight, portable live broadcast graphics control system called **I2P Broadcast Studio**.

This application will be used during a real university event livestream in a professional studio equipped with multiple cameras, microphones, a hardware video switcher, and OBS Studio.

The hardware switcher already handles camera switching and studio audio. This application must focus on broadcast graphics, animated overlays, branding, and real-time graphics control.

This is NOT a generic streaming dashboard, a mockup, or a demonstration website. Build a fully functional application suitable for a real live production environment.

Prioritize reliability, performance, visual quality, and ease of operation.

## 2. Technology Stack

Use the following lightweight architecture:

- Backend: Go (Golang)
- Frontend: Vanilla JavaScript using ES modules where appropriate
- Styling: HTML5 and modern CSS3
- Graphics: SVG and CSS
- Animation: CSS animations and Web Animations API
- Real-time communication: WebSocket
- Persistent configuration: JSON
- Embedded assets: Go `embed` package
- Target platform: Windows 10 and Windows 11, x64

Do NOT use:

- Electron
- React, Vue, Angular, or other unnecessary frontend frameworks
- Python runtime
- Node.js runtime on the destination computer
- Docker
- External databases
- External APIs
- CDN dependencies
- Cloud services
- Heavy animation or rendering engines

Keep dependencies minimal. Any required Go dependencies must be compiled into the executable.

## 3. Portable Deployment

This project will be developed on one computer and transferred to a different Windows laptop used for the actual livestream.

The destination computer must NOT require Go, Node.js, Python, npm, or any development tools.

Produce a standalone Windows executable:

`I2P-Broadcast.exe`

Embed all required frontend files, fonts, icons, graphics, and default assets inside the executable.

Allow custom logos, fonts, and media to be imported at runtime and stored in a portable data directory next to the executable.

Requirements:

- Double-click to launch.
- No administrator privileges.
- No installation process.
- No hardcoded absolute file paths.
- No internet connection required.
- No external runtime dependencies.
- No unnecessary background services.
- Automatically open the control panel in the default browser.
- Provide a clear error if the required local port is unavailable.
- Prevent accidental duplicate server instances.
- Provide a graceful shutdown mechanism.
- Store configuration and imported assets in a portable local data directory.
- Handle Windows paths containing spaces and Persian characters correctly.

Use the default local address:

`http://127.0.0.1:18765`

Bind to localhost by default for security.

## 4. Application Architecture

Provide the following routes:

- `/control` — Broadcast operator control panel
- `/overlay` — Transparent OBS graphics output
- `/preview` — Graphics preview with a simulated studio background
- `/health` — Application health endpoint
- `/ws` — Real-time WebSocket connection

The control panel and OBS overlay must communicate through the local Go server.

The server must be the authoritative source of application state.

Implement:

- Real-time state synchronization
- Automatic WebSocket reconnection
- Full state synchronization after reconnection
- Reliable command delivery and acknowledgement
- Unique command IDs to prevent duplicate execution
- Safe handling of invalid commands
- Proper synchronization between multiple control panel clients
- Automatic recovery after refreshing the OBS Browser Source

Preview actions must never accidentally affect the live output.

## 5. Visual Identity and Art Direction

Create a premium broadcast graphics identity inspired by modern television production, professional technology conferences, esports broadcasts, and high-end motion design.

The visual identity should feel:

- Modern
- Minimal
- Sophisticated
- Technical
- Energetic
- Editorial
- Professional

Use the I2P event branding assets that I provide.

Default color palette:

- Deep navy: `#101D32`
- Festival orange: `#FF7828`
- Off-white: `#F5F5F5`
- Dark charcoal: `#0B1220`

These colors must be configurable.

If reference posters, logos, fonts, or motion graphics are available in the project directory, inspect them before implementing the visual system.

Treat the supplied I2P branding as the primary design reference.

Do not redesign, distort, recolor, or replace official logos without permission.

Avoid:

- Excessive cards and boxes
- Generic SaaS dashboard aesthetics
- Excessive rounded corners
- Heavy gradients
- Excessive shadows
- Unnecessary decorative icons
- Cheap-looking transitions
- Distracting animation
- Artificial glassmorphism
- Emoji-based interface icons

Use consistent typography, clean alignment, intentional negative space, and precise motion.

## 6. Broadcast Overlay Modules

Implement the following fully functional graphics modules.

### A. Animated Lower Thirds

Create professional animated name and title graphics for presenters, guests, speakers, judges, and organizers.

Fields:

- Full name
- Position or title
- Optional organization
- Optional category
- Optional logo

Features:

- Persian RTL support
- English LTR support
- Mixed Persian and English text support
- Configurable position
- Configurable size
- Configurable display duration
- Manual show and hide
- Automatic hide
- Replay animation
- Guest presets
- Quick selection of saved guests

Animation direction:

1. A small orange accent enters.
2. A navy graphic reveals through a directional mask.
3. The name appears with a smooth staggered reveal.
4. The subtitle follows.
5. The graphic holds without unnecessary movement.
6. All elements exit smoothly.

Use professional easing and carefully controlled timing.

Default timing:

- Entrance: approximately 600–800 ms
- Hold: 7–8 seconds
- Exit: approximately 500–700 ms

Make the timing configurable.

Do not use a basic fade-in text box as the final design.

### B. Website and Social Media Graphics

Create a dedicated animated social media overlay.

Supported platforms:

- Website
- Instagram
- Telegram
- LinkedIn
- Custom platform

Allow the operator to edit every address and username.

Provide multiple presentation modes:

- Website only
- Instagram only
- Selected platforms together
- Sequential rotation
- Manual display
- Automatic periodic display

Design:

Use a compact, elegant broadcast graphic near the bottom of the screen.

Use clean SVG platform icons, restrained orange accents, readable typography, and smooth mask-based animations.

The graphic must not occupy the entire bottom of the screen unnecessarily.

Default behavior:

- Display for 8 seconds.
- Hide automatically.
- Optional repeat every 5 minutes.
- Allow the operator to change both values.
- Automatic repetition must be disabled by default.

Prevent collisions with active guest lower thirds.

If a lower third is currently active, queue the scheduled social media graphic until the lower third has finished.

### C. Event Logo and LIVE Indicator

Support:

- Uploading the official I2P logo
- Transparent PNG and SVG
- Adjustable corner placement
- Adjustable size and opacity
- Optional entrance animation
- Independent visibility control
- Optional LIVE indicator

Keep the logo clean and unobtrusive.

The LIVE indicator must be manually controlled and must not falsely imply that OBS is streaming.

### D. Sponsor and Organizer Logos

Create a configurable logo rotation system.

Features:

- Import multiple logos.
- Reorder logos.
- Enable or disable individual logos.
- Configure display duration.
- Configure rotation interval.
- Manual next and previous controls.
- Smooth transitions.
- Preserve original logo proportions.
- Support transparent backgrounds.

Do not stretch or crop official logos.

### E. Event Countdown

Create a professional countdown overlay for the beginning of the event.

Support:

- Countdown to a specified date and time
- Manual duration countdown
- Start, pause, resume, and reset
- Editable heading and subtitle
- Optional automatic hide at zero
- Full-screen starting-soon layout
- Compact countdown overlay

Example Persian heading:

«تا آغاز پخش زنده I2P»

The countdown must remain synchronized across browser refreshes and reconnections.

Use server-authoritative timing rather than relying solely on browser timers.

### F. Announcement and News Ticker

Create a minimal broadcast announcement system.

Support:

- Static announcements
- Scrolling text
- Persian RTL
- English LTR
- Configurable scrolling speed
- Multiple saved messages
- Manual show and hide
- Automatic duration

The ticker must be readable and must not overlap other graphics.

### G. QR Code Overlay

Generate QR codes locally without external APIs.

Support:

- Website links
- Social media links
- Custom URLs
- Editable title
- Configurable position and size
- Manual show and hide
- Automatic hide

Ensure QR codes remain readable on compressed 1080p livestream video.

Use sufficient contrast and quiet-zone padding.

### H. Program Segment Titles

Allow the operator to display the current program segment.

Examples:

- Opening Ceremony
- Guest Interview
- Competition
- Presentation
- Awards Ceremony
- Closing Ceremony

All titles must be editable and support Persian.

Provide a restrained animated title graphic.

### I. Full-Screen Broadcast Screens

Create configurable full-screen graphics for:

- Starting Soon
- Intermission
- Technical Break
- Ending
- Thank You for Watching

Allow importing custom background images.

Support optional logos, headings, subtitles, and countdowns.

Clearly distinguish full-screen graphics from transparent overlays.

Full-screen graphics must require an explicit live activation command.

## 7. Professional Motion Design

Animations are a major part of this project.

Do not treat them as an afterthought.

Implement:

- Mask reveals
- Directional wipes
- Smooth slide transitions
- Staggered typography
- Animated accent lines
- Controlled scale transitions
- Professional easing curves
- Coordinated entrance and exit sequences

Prefer animation of `transform` and `opacity`.

Use clipping or masking selectively where visually necessary and performance-tested.

Avoid expensive continuous rendering.

Animations must:

- Be deterministic
- Be interruptible
- Support rapid show/hide commands
- Reset correctly before replay
- Never leave stuck or partially visible elements
- Never flash unwanted content
- Stop unnecessary work when hidden
- Behave correctly after reconnection

Support smooth rendering at 30 FPS and 60 FPS where the hardware permits.

## 8. Broadcast Operator Control Panel

Build a polished, dark-mode, Persian-first control interface with full RTL support.

The interface must work both as a normal browser page and inside an OBS Custom Browser Dock.

Use a responsive layout suitable for narrow OBS docks and larger desktop windows.

The main interface should contain:

### Live Status Bar

- Local server connection status
- Overlay connection status
- Active graphics
- Pending graphics
- Emergency graphics hide control

Do not confuse server connectivity with OBS streaming status.

### Preview Monitor

- 16:9 preview
- Simulated studio background
- Preview of selected graphics
- Safe-area guides
- Independent preview state
- Clear distinction between preview and live output

### Quick Actions

Provide large, clearly labeled buttons for:

- نمایش معرفی مجری
- نمایش معرفی مهمان
- نمایش سایت
- نمایش اینستاگرام
- نمایش حامیان
- نمایش QR Code
- نمایش اطلاعیه
- نمایش شمارش معکوس
- مخفی کردن همه گرافیک‌ها

### Guest Management

- Add guests
- Edit guests
- Delete guests
- Search guests
- Reorder guests
- Select and preview
- One-click live display
- Import and export guest lists

### Graphics Settings

- Position
- Scale
- Font
- Font size
- Color
- Display duration
- Animation speed
- Automatic repetition
- Visibility

### Operator Safety

Provide a prominent **Hide All Graphics** emergency button.

It must immediately clear every active overlay and full-screen graphic, cancel queued graphics, and pause automatic display schedules until explicitly resumed.

Provide a clear confirmation for activating full-screen graphics.

Avoid unnecessary confirmations for ordinary lower-third and social media operations.

## 9. Keyboard Shortcuts

Implement configurable keyboard shortcuts within the control panel.

Suggested defaults:

- F1: Presenter lower third
- F2: Selected guest lower third
- F3: Website
- F4: Instagram
- F5: Selected sponsor
- F6: Announcement
- F7: QR code
- Escape: Hide all graphics

Prevent shortcuts from interfering with text entry.

Handle browser-reserved keys where possible and allow remapping.

Clearly document that browser shortcuts require the control panel to have focus unless a separate global shortcut integration is implemented.

## 10. Graphics Layer Management

Implement a reliable graphics scheduling and priority system.

Rules:

- Lower thirds and social media graphics must not overlap.
- Scheduled graphics must wait when their target region is occupied.
- The event logo can remain visible independently.
- Full-screen graphics must take priority over regular overlays.
- Emergency hide must override everything.
- Expired graphics must never reappear after reconnecting.
- Manual actions must have priority over automatic rotation.
- Automatic schedules must be controllable and easy to disable.

Use a simple, predictable state machine rather than fragile chains of timers.

## 11. OBS Integration

The primary OBS integration must use Browser Source.

Provide a single unified transparent overlay at:

`http://127.0.0.1:18765/overlay`

Default canvas:

- Width: 1920
- Height: 1080
- Aspect ratio: 16:9
- Transparent background

The overlay must contain ONLY broadcast graphics.

Do not render:

- Control panel UI
- Debug information
- Preview backgrounds
- Scrollbars
- Connection status indicators
- Browser interface elements

When all graphics are hidden, the overlay must be completely transparent.

Provide configurable safe-area margins.

Ensure the layout scales correctly when OBS uses a different output resolution.

Provide instructions for adding the operator panel through:

`Docks → Custom Browser Docks`

Control panel URL:

`http://127.0.0.1:18765/control`

For OBS Browser Source, recommend keeping the source loaded when not visible and disabling automatic refresh on scene activation unless required by the operator.

The application must still recover correctly if OBS reloads the source.

OBS WebSocket scene control may be implemented as an optional, disabled-by-default extension only after all core graphics features are stable.

Do not make OBS WebSocket a requirement for basic graphics operation.

Do not automatically modify OBS scenes, streaming settings, audio settings, or start/stop streaming.

## 12. Performance Requirements

This application will run on the same laptop as OBS Studio.

Performance is critical.

Requirements:

- Minimal CPU usage when idle.
- Minimal memory usage.
- No unnecessary background rendering.
- No continuous JavaScript animation loops when nothing is visible.
- No polling-based communication.
- No unnecessary network requests.
- No repeated DOM reconstruction.
- No large uncompressed assets.
- No excessive GPU effects.
- No heavy blur or backdrop filters.
- Preload required fonts and assets.
- Cache imported graphics appropriately.
- Avoid memory leaks during repeated animation playback.
- Avoid unnecessary log spam.
- Avoid creating multiple browser rendering instances unnecessarily.

Measure actual performance instead of inventing benchmark results.

Test repeated show/hide operations, simultaneous preview and live output, and automatic graphic rotation.

Report observed resource usage and any limitations.

## 13. Persistence and Reliability

Persist:

- Guest lists
- Social media addresses
- Branding settings
- Imported assets
- Sponsor lists
- Graphics positions
- Animation preferences
- Display durations
- Keyboard shortcuts
- Automatic display preferences

Use JSON with safe, atomic writes.

Provide:

- Configuration backup
- Configuration import/export
- Restore defaults
- Recovery from invalid configuration files
- Clear error messages
- Safe handling of missing assets

Never allow a corrupted configuration file to prevent the application from launching.

Do not automatically restore visible graphics or resume automatic schedules after a full application restart. Start with a clean, transparent live overlay.

## 14. Persian Language Requirements

The operator interface must be Persian-first.

Implement proper:

- RTL layout
- Persian typography
- Unicode handling
- Mixed Persian and Latin text
- Text alignment
- Persian numerals where appropriate
- LTR display for URLs and social media usernames

Use supplied Persian font files if available.

Otherwise, use a suitable locally bundled font with a license that permits redistribution, such as Vazirmatn.

Do not load fonts from Google Fonts or any external service at runtime.

## 15. Testing Requirements

Before considering the project complete, test:

- Application startup
- Local server availability
- WebSocket connection
- WebSocket reconnection
- Preview isolation from live output
- Lower-third entrance and exit
- Rapid repeated show/hide commands
- Social media rotation
- Graphics collision prevention
- Countdown synchronization
- Emergency hide
- Configuration persistence
- Invalid configuration recovery
- Missing assets
- Persian text rendering
- Long names and titles
- Narrow OBS dock layout
- Transparent overlay background
- Multiple browser clients
- Port conflicts
- Application restart
- Offline operation
- Portable Windows executable

If OBS is installed and accessible, perform actual Browser Source integration testing.

If OBS or a second Windows computer is unavailable, clearly report that limitation and provide a manual verification checklist. Do not claim that unperformed tests passed.

## 16. Implementation Priorities

The actual livestream is tomorrow.

Implement the project in this order:

### Priority 1 — Essential Production Features

- Portable Go server
- Transparent OBS overlay
- Operator control panel
- Animated lower thirds
- Website and Instagram overlays
- Guest presets
- Logo overlay
- Preview/live separation
- Emergency hide
- Persistent settings
- Windows executable

### Priority 2 — Additional Broadcast Graphics

- Countdown
- Sponsor rotation
- Announcements
- QR codes
- Program segment titles
- Full-screen broadcast screens

### Priority 3 — Optional Enhancements

- Optional OBS WebSocket integration
- Advanced customization
- Additional animation presets

Do not sacrifice the reliability of Priority 1 to implement optional features.

Keep the application runnable and testable after each implementation phase.

## 17. Final Deliverables

Provide:

1. Complete working source code.
2. Compiled Windows x64 executable.
3. Portable release directory.
4. Build script named `build.bat`.
5. Persian setup guide.
6. OBS configuration instructions.
7. Test report with actual results.
8. Troubleshooting guide.
9. Example guest presets and branding configuration.
10. A concise pre-livestream operator checklist.

The final release should be located in:

`dist/I2P-Broadcast-Studio/`

Suggested release structure:

- `I2P-Broadcast.exe`
- `README-FA.txt`
- `data/` — Created automatically if missing
- `assets/` — Optional imported branding files
- `licenses/` — Required third-party license notices

Create a portable ZIP release if possible.

## 18. Execution Instructions

First, inspect the current project directory and all available reference assets.

Create a concise implementation plan and then immediately proceed with actual development.

Do not stop after providing a plan, architecture explanation, or sample code.

Create the files, implement the application, run tests, fix issues, build the executable, and prepare the final portable release.

Use available development tools and install necessary build dependencies on the development computer if required.

Do not require those dependencies on the destination laptop.

Do not overwrite or delete supplied branding assets.

If some branding assets or real social media addresses are missing, use clearly labeled editable placeholders and continue development.

Make reasonable technical decisions independently. Ask questions only when a missing requirement genuinely blocks implementation.

Do not add unrelated features.

The final result must feel like a dedicated professional broadcast graphics tool built specifically for the I2P event, not a generic web application.

**The highest priorities are production reliability, beautiful motion graphics, minimal resource usage, and effortless portable deployment.**

Start implementation now.

## 19. Multi-Agent Development and Cross-Agent Handoff

This project will be developed collaboratively using multiple AI coding agents, primarily OpenAI Codex and Google Antigravity.

The repository must serve as the shared source of truth. Do not rely on conversation history, agent-specific memory, or previous chat sessions.

Create and continuously maintain the following documentation files.

### AGENTS.md

Create this file in the project root as the primary instruction file for all coding agents.

Include:

- Project purpose and real-world usage
- Technology stack and architectural constraints
- Repository structure
- Development conventions
- Branding and design requirements
- Performance requirements
- OBS integration architecture
- Build and testing commands
- Security and reliability rules
- Implementation priorities
- Definition of done
- Rules for collaborating with other coding agents

Every agent must read this file before making changes.

### PROJECT_CONTEXT.md

Create a comprehensive project context document explaining:

- What I2P Broadcast Studio is
- Why the application is being built
- How it will be used during the actual livestream
- The hardware and OBS workflow
- All planned features
- The complete architecture
- Important technical decisions and their reasoning
- Visual identity and animation philosophy
- Portable deployment requirements
- Known constraints
- Relevant reference assets
- Original project requirements

Preserve the complete original project requirements so another agent can understand the project without access to the original conversation.

### HANDOFF.md

Create a continuously updated development handoff document.

Include:

- Current development status
- Last completed task
- Features that are fully implemented
- Features that are partially implemented
- Features that are not implemented
- Files recently created or modified
- Important implementation decisions
- Known bugs and limitations
- Actual test results
- Failed approaches and lessons learned
- Current build status
- Exact commands needed to run the application
- Exact commands needed to build the executable
- Recommended next task
- Any unfinished work that must be continued

Update this file after every significant development session and before finishing work.

Never mark a feature as complete unless it has actually been implemented and verified.

### TASKS.md

Maintain a structured development checklist organized by:

- P0 — Critical livestream functionality
- P1 — Important production features
- P2 — Optional enhancements

Use Markdown checkboxes and clearly distinguish completed, in-progress, blocked, and pending tasks.

For each blocked task, explain the blocker.

### CHANGELOG.md

Maintain a concise chronological record of significant changes, bug fixes, architecture updates, and release builds.

### Google Antigravity Compatibility

Create a concise workspace rules file at:

`.agent/rules/i2p-broadcast.md`

The rules should instruct Antigravity to read the root AGENTS.md, PROJECT_CONTEXT.md, HANDOFF.md, and TASKS.md before modifying the project.

If the installed Antigravity version uses a different workspace rules convention, adapt the configuration accordingly while preserving the shared root documentation.

### Collaboration Rules

All coding agents must:

1. Read the shared documentation before starting work.
2. Inspect the existing implementation before writing new code.
3. Continue unfinished work instead of rebuilding the project unnecessarily.
4. Preserve working functionality.
5. Avoid changing the technology stack without explicit user approval.
6. Avoid unnecessary architectural rewrites.
7. Respect the established branding and motion design system.
8. Check existing Git changes before modifying files.
9. Never discard another agent's uncommitted changes.
10. Avoid editing the same files concurrently with another agent.
11. Run relevant tests after changes.
12. Update HANDOFF.md, TASKS.md, and CHANGELOG.md before finishing.
13. Clearly document any assumptions, unresolved issues, and unverified behavior.
14. Never claim that a build or test succeeded unless it actually did.
15. Keep the application runnable throughout development.

Initialize a local Git repository if one does not already exist.

Use meaningful commits for completed milestones when appropriate. Do not push to a remote repository without explicit user permission.

The goal is seamless development continuity: another coding agent should be able to open the project directory, read the documentation, understand the entire project, and immediately continue from the exact current development state.

Do not treat documentation as a one-time task. Maintaining accurate shared project context is a mandatory part of every development session.

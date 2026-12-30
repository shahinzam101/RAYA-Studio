# RAYA Studio — Target Architecture

**Product:** RAYA Studio (`RAYA / رایا`)  
**Tagline:** *"Your creative companion."*  
**Deliverable:** Portable offline Windows x64 binary `dist/RAYA-Studio/RAYA.exe` (`127.0.0.1:18765`)

---

## 1. Architectural Vision & Separation of Concerns

RAYA Studio evolves the single-event `I2P Broadcast Studio` monolith into a modular, multi-project broadcast graphics studio where **software identity**, **operator UI appearance**, **project content/branding**, and **live on-air playout** are cleanly decoupled:

1. **Software Identity (RAYA Studio)** owns the executable (`RAYA.exe`), OS dialogs, HTML titles/favicons, masthead chrome, and workspace shell.
2. **App Theme (`Light / Dark / System`)** is an operator-local UI preference (`#F7F8FA` / `#111318` / `#3978F6`) stored outside project files so changing UI contrast never dirties broadcast config or affects `/overlay`.
3. **Broadcast Theme & Brand Tokens** live inside each project's `Config` and exclusively drive `/overlay` and `/preview` scene/overlay aesthetics.
4. **Projects & Reusable Profiles** isolate guests, links, sponsors, slates, messages, layouts, and branding per production while sharing content-addressed media in `data/assets/`.
5. **Active vs. Editing Project Split** lets an operator prepare, design, and preview Project B in **Setup** / **Design** while Project A remains safely **ON-AIR** on `/overlay` and **Live**.

---

## 2. System Boundaries & Component Map

```mermaid
flowchart LR
  subgraph Host["RAYA.exe (Go Loopback Server 127.0.0.1:18765)"]
    MAIN["main.go (CLI, embed web/, WaitGroup, Launch)"]
    SRV["internal/server (HTTP Routes, CSRF, WS Hub, QR Cache)"]
    STU["internal/studio (Live State Machine, Clock, Scheduler)"]
    CFG["internal/config (StudioIndex, ProjectStore, Profiles, v1->v2 Migration)"]
  end

  subgraph Data["Portable data/ Directory"]
    IDX["studio.json (activeProjectId, projects, custom profiles)"]
    PRJ_A["projects/proj-a/config.json (+backup)"]
    PRJ_B["projects/proj-b/config.json (+backup)"]
    AST["assets/<24hex>.<ext> (Shared SHA-256 Media Pool)"]
  end

  subgraph Browser["Operator Control Studio (/control)"]
    THEME["theme-init.js + App Theme (Light/Dark/System)"]
    LIVE["Live Tab (Active Project Only)"]
    EDIT["Design & Setup Tabs (Any Editing Project)"]
    PREV["/preview Iframe (Isolated Local Preview)"]
  end

  OBS["OBS Browser Source (/overlay 1920x1080 Transparent)"]

  MAIN --> SRV
  SRV --> STU
  SRV --> CFG
  STU --> CFG
  CFG --> IDX
  CFG --> PRJ_A
  CFG --> PRJ_B
  SRV --> AST
  STU -- "WS Snapshot (Active Project Only)" --> OBS
  STU -- "WS Snapshot (Active + Meta)" --> LIVE
  EDIT -- "REST /api/projects/{id} (Draft & Save)" --> SRV
  EDIT -- "postMessage (Draft Preview)" --> PREV
  LIVE -- "postMessage (Live Preview)" --> PREV
```

### 2.1 RAYA Core (Go Backend)
Root `main.go` retains `//go:embed web` (embedding `web/` at repository root without path shuffling), CLI flags (`-addr`, `-data-dir`, `-no-browser`, `-print-defaults`), graceful `WaitGroup`-tracked shutdown, and default browser launch, delegating to focused internal packages:

- **`internal/config`**:
  - `Config`, `Guest`, `Link`, `Sponsor`, `Slate`, `Promo`, `Message`, `MessageLook`, `Branding` (extended with `BuiltInBrand string` = `"i2p"` | `"none"` and optional `OrgLabel` / `ThanksEyebrow` overrides so non-I2P projects never inject hardcoded festival copy).
  - `StudioIndex` (`data/studio.json` + `data/studio.backup.json`): workspace manifest tracking `version: 2`, `activeProjectId`, `projects[]`, and user-saved `profiles[]`.
  - `Profile` registry: built-in immutable profiles (`i2p-festival`, `blank-studio`) + custom user profiles.
  - `ProjectStore`: per-project `config.json` + `config.backup.json` atomic writes (with bounded Windows `os.Rename` retry on transient AV/indexer lock) and corruption recovery.
  - Idempotent **v1 → v2 migration**: detects legacy `data/config.json` without `data/studio.json`, migrates it into `data/projects/i2p-default/` tagged `profileId: "i2p-festival"` and `builtInBrand: "i2p"`, and preserves backup integrity.
  - Portable **Project Bundle ZIP** export/import (`archive/zip` stdlib): packages `project.json` + referenced `assets/<hash>.<ext>` files for offline cross-laptop transfer, plus reference-checked asset garbage collection.

- **`internal/studio`**:
  - Owns `activeProjectId`, active `Config`, `configVersion`, live `graphics`, authoritative countdown `clock` (backed by monotonic elapsed tracking for `duration` mode alongside Unix ms projection), collision/queue scheduler, and command deduplication (`seen` ring).
  - Separates synchronous state mutation under `Studio.mu` from disk persistence (serialized writer / outside-lock flush) so slow disks never stall live cues or WebSocket ticks.
  - Lightweight WebSocket `Snapshot`: sends `Config` only on connect or when `configVersion` / `activeProjectId` changes; high-frequency ticks and live cue changes send lean live state without re-serializing up to 1 MiB of `Config`.
  - **Active Project Switch Gate**: refuses switching `activeProjectId` while graphics, active clock, or `LIVE` badge are on-air unless `clearActive: true` + `confirm: true` are provided, in which case live cues/queues/clock/badge are atomically cleared and automation is paused before loading the new project.

- **`internal/server`**:
  - Preserves loopback binding (`127.0.0.1:18765`), Host/Origin checks, `Cache-Control: no-store` on HTML/static routes, immutable `/media/{name}`, and strict CSP (`default-src 'self'`).
  - Accepts `X-RAYA-Control: 1` (and `X-I2P-Control: 1` for backward compatibility) on state-mutating POST/PUT/DELETE requests.
  - Exposes `/api/projects`, `/api/projects/{id}`, `/api/projects/{id}/activate`, `/api/projects/{id}/duplicate`, `/api/projects/{id}/export` (JSON & ZIP), `/api/projects/import` (JSON & ZIP), `/api/profiles`, `/api/profiles/{id}`, and bounded LRU-cached `GET /api/qr`.
  - Fixes `subscribe`/`unsubscribe` broadcast storms (no redundant self-wake on connect; notify `control` clients only when `Overlays` count changes).

### 2.2 Control Studio (`web/` Operator Interface)
- **Modular JS Architecture**:
  - `theme-init.js`: tiny classic blocking `<script src="/static/theme-init.js">` in `<head>` (CSP-safe) setting `data-app-theme` (`light` / `dark`) and `<meta name="theme-color">` before first paint.
  - `transport.js`, `api.js`: WS reconnect + REST helper (`X-RAYA-Control: 1`).
  - `store.js`: holds server live state (`activeProject`) separately from `editingProject` draft + dirty/outdated tracking (`per-project configVersion`).
  - `projects-ui.js`: masthead Project Switcher pill, editing-context banner, Projects & Profiles Manager dialog (create from profile, switch editing, activate for live, duplicate, save as profile, rename, delete, export/import JSON or ZIP).
  - `live-deck.js`, `countdown-card.js`, `message-desk.js`: Live operator desk bound strictly to `activeProject`.
  - `preview-model.js`, `layout-editor.js`, `editors.js`, `form-primitives.js`, `jalali-picker.js`, `studio-ui.js`: Design & Setup tools bound strictly to `editingProject`.
- **Modular CSS (`web/`)**: Split `control.css` into `tokens.css`, `shell.css`, `live.css`, `design.css`, `setup.css`, and `jalali-picker.css`, preserving RTL-first typography (`Vazirmatn`) and zero horizontal overflow down to `390px` OBS Custom Browser Docks.

### 2.3 Graphics Engine (`web/overlay.html`, `web/preview.html`, `web/graphics.js`, `web/output.js`)
- Shared 1920 × 1080 transparent renderer used by both `/overlay` and `/preview`.
- Accepts `raya-preview` / `raya-preview-exit` (plus legacy `i2p-preview` / `i2p-preview-exit`) postMessages.
- Cleans up `layer.leaving`, `.exiting`, `dataset.exiting`, and WAAPI animations whenever a reused layer ID returns to active state or exits complete; pauses infinite WAAPI marquees (`scrollTicker`, `crawlMessage`) and `.promo-timer-dot` on `.inactive-source` / `.designing`; caches DOM refs on active clock layers; optimizes `promo` compositor/blur cost and replaces oversized `i2p-logo.png` / removes unused `urmia-university.jpg`.
- Built-in I2P / Urmia marks render **only** when `brand.builtInBrand === "i2p"` (or when the user uploads custom assets); `Blank Studio` projects render zero fallback I2P/Urmia artwork.

---

## 3. Theme Architecture: App Theme vs. Broadcast Theme

| Dimension | App Theme (RAYA Studio UI) | Broadcast Theme (On-Air Graphics) |
|---|---|---|
| **Scope** | `/control` operator chrome, masthead, cards, dialogs, Setup/Design forms | `/overlay` and `/preview` (slates, countdown, lower thirds, messages) |
| **Modes** | `light`, `dark`, `system` (`prefers-color-scheme`) | `light`, `dark`, `event`, `atmosphere` (scenes); `dark`, `light`, `event` (messages); `minimal`, `editorial`, `event` (lower thirds) |
| **Palette Tokens** | Light: `#F7F8FA` bg, `#FFFFFF` surface, `#111318` text, `#3978F6` accent<br>Dark: `#111318` bg, `#181B22` surface, `#F4F6FA` text, `#3978F6` accent | Driven by project `Brand` (`navy`, `orange`, `white`, `ink`) + scene `SceneLook` (`backgroundColor`, `accentColor`) |
| **Persistence** | `localStorage` (`raya.appTheme`) — device/operator local | Per-project `config.json` (`brand`, `countdown.theme`, `slates[].theme`, `message.theme`) |
| **Config Dirtying** | **Never** marks project dirty or triggers server save | Saved per editing project via Setup/Design Apply |

---

## 4. Storage Schema & Reusable Profiles

### 4.1 Portable `data/` Layout
```text
data/
├── studio.json              # Workspace manifest (v2)
├── studio.backup.json
├── assets/                  # Shared content-addressed media (<24hex>.<ext>)
│   └── ...
└── projects/
    ├── i2p-default/
    │   ├── config.json      # Per-project Config (max 1 MiB)
    │   └── config.backup.json
    └── <project-id>/
        ├── config.json
        └── config.backup.json
```

### 4.2 `studio.json` Schema (v2)
```json
{
  "version": 2,
  "activeProjectId": "i2p-default",
  "projects": [
    {
      "id": "i2p-default",
      "name": "جشنوارهٔ ایده تا محصول (I2P)",
      "profileId": "i2p-festival",
      "builtInBrand": "i2p",
      "createdAt": "2026-12-15T10:00:00Z",
      "updatedAt": "2026-12-15T10:00:00Z"
    }
  ],
  "profiles": [
    {
      "id": "custom-1",
      "name": "قالب همایش",
      "description": "...",
      "builtIn": false,
      "builtInBrand": "none",
      "createdAt": "2026-12-15T12:00:00Z",
      "config": { "...": "full Config snapshot" }
    }
  ]
}
```

### 4.3 Built-In Profiles
1. **`blank-studio` ("استودیوی خالی — Blank Studio")**
   - `builtInBrand: "none"`, neutral RAYA palette (`navy: "#161B26"`, `orange: "#3978F6"`, `white: "#F7F8FA"`, `ink: "#111318"`).
   - Empty `guests`, `sponsors`, `messages` (or 2 neutral editable sample messages without `i2p.urmia.ac.ir`), generic `presenter` / `ticker` / `qr` placeholders, 6 neutral slates (`soon`, `interval`, `technical`, `ending`, `thanks`, `break`), `logo: false` / `university: false` when no custom asset is uploaded.
   - Fresh installs with no existing `data/config.json` initialize one default project from `blank-studio` (or allow immediate creation of an `i2p-festival` project from the switcher in 1 click).
2. **`i2p-festival` ("جشنوارهٔ ایده تا محصول — I2P")**
   - `builtInBrand: "i2p"`, original I2P colors (`#101D32`, `#FF7828`, `#F5F5F5`, `#0B1220`), bundled I2P + Urmia University lockup defaults, 3 Azar workshop/webinar promo slates, and 36 message presets (including the 30 slide-mapped judging cues).
   - Migration of any pre-existing v1 `data/config.json` maps into this profile without losing a single guest, layout, or uploaded asset.

---

## 5. Active vs. Editing Project Safety Rules

1. **Live Output Isolation:** `/overlay` and the **Live** tab read exclusively from `activeProject`. Editing or saving another project (`editingProjectId !== activeProjectId`) executes over REST (`/api/projects/{id}`) and never touches `Studio.graphics`, `Studio.clock`, `Studio.live`, or active `s.cfg`.
2. **Visual Context Banner:** Whenever `editingProjectId !== activeProjectId` in **Design** or **Setup**, a prominent status banner displays *"در حال ویرایش پروژهٔ «B» — خروجی زنده همچنان روی «A» است"* with 1-click **"بازگشت به پروژهٔ فعال"** and **"فعال‌سازی برای پخش"** actions.
3. **Live Tab Guard:** Switching to the **Live** tab always displays and operates `activeProject`. If the user wants to broadcast the project they were editing, they click **"فعال‌سازی برای پخش"**.
4. **On-Air Activation Confirmation:** Activating another project when `Object.keys(graphics).length > 0 || clock?.running || live` is blocked server-side (`409` / error) unless explicitly confirmed (`clearActive: true, confirm: true`), which atomically clears all live overlays/queues/clock/badge and pauses automation (`paused: true`) before swapping `activeProjectId`.
5. **Deletion Guard & Concurrency:** Deleting `activeProjectId` or built-in profiles is forbidden (`400`). Every project save carries its own optimistic `configVersion` to prevent silent multi-tab overwrites.

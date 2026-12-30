# Current Architecture — I2P Broadcast Studio (Baseline)

This document describes the current as-built monolith architecture at commit `473fb63` (`checkpoint/pre-raya-baseline`) prior to the RAYA Studio refactor.

---

## 1. High-Level System Topology

The entire application compiles into a single Windows (`amd64`, `CGO_ENABLED=0`) executable (`I2P-Broadcast.exe`, ~9.75 MiB) containing:
1. A flat Go `package main` backend (`main.go`, `studio.go`, `config.go`, `message.go`, `dialog_windows.go`, `dialog_other.go`).
2. All frontend HTML, ES modules, CSS, fonts, and media embedded via `//go:embed web` (`main.go:36`).
3. A single portable `data/` directory beside the executable (or passed via `-data-dir`), holding `config.json`, `config.backup.json`, and `assets/`.

```mermaid
flowchart LR
    subgraph Exe["I2P-Broadcast.exe (package main + embedded web/)"]
        HTTP["net/http Server\n127.0.0.1:18765"]
        WS["WebSocket Hub\n/ws?role=control|overlay"]
        Studio["Studio State & Scheduler\nsync.Mutex + run() loop"]
        Store["configStore\nsingle dir"]
        Embed["embed.FS (web/)"]
    end

    subgraph Disk["Portable Data Dir (data/)"]
        Cfg["config.json\nconfig.backup.json"]
        Assets["assets/<sha256_24>.ext"]
    end

    subgraph Browsers["Local Browser / OBS Clients"]
        Ctrl["/control\nOperator Panel (control.js)"]
        Prev["/preview (iframe)\nPrivate Preview (output.js)"]
        OBS["/overlay\nOBS Browser Source (output.js)"]
    end

    Ctrl -- "WS JSON Commands + Ack\nFull Snapshot (with Config)" --> WS
    Ctrl -- "postMessage (i2p-preview)" --> Prev
    OBS -- "WS Full Snapshot (no Config)" --> WS
    HTTP --> Embed
    HTTP -- "POST /api/assets\nGET /media/{name}" --> Assets
    WS --> Studio
    Studio --> Store
    Store --> Cfg
```

---

## 2. Go Backend Package & Concurrency Model

All server, domain, persistence, and OS dialog logic resides in `package main`:

| File | Lines | Responsibilities |
| :--- | :--- | :--- |
| `main.go` | 413 | CLI flags (`-addr`, `-data-dir`, `-no-browser`, `-print-defaults`), `127.0.0.1` listener, browser launch (`rundll32.exe` on Windows), HTTP middleware/routes, WS upgrade + read/write loops, asset upload/SVG sanitizer/serving, QR PNG endpoint, shutdown. |
| `studio.go` | 862 | `Studio` struct (`sync.Mutex`), `subscribe`/`unsubscribe`, `snapshot`, `command` idempotency (`seen` map), `apply` command dispatcher, `makeGraphic`, `conflicts` layout collision rules, `activate`/`hide`, `Clock` actions (`start`/`set`/`pause`/`resume`/`reset`), `tick()` & `run()` scheduler loop. |
| `config.go` | 642 | Schema structs (`Config`, `Branding`, `Slate`, `SceneLook`, `CountdownConfig`, `Promo`, `Placement`, `Style`), hardcoded I2P/Urmia `defaults()` & presets, `decodeConfig()` v1 migrations, `validate()`, `configStore` (`load`/`save`), `atomicFile()`. |
| `message.go` | 204 | `Message` & `MessageLook` validation, 6 general + 30 I2P judging slide presets (`messageDefaults`, `judgingMessagePresets`), `messageGraphic`, `playMessage`, `messageAction` (`take`/`queue`/`next`/`hide`/`clear`). |
| `dialog_windows.go` / `dialog_other.go` | 13 / 5 | Windows `user32.dll` `MessageBoxW` startup error dialog (no-op on non-Windows). |
| `studio_test.go` | 922 | 19 unit & integration tests (scheduler, scenes, countdown, config recovery, HTTP/WS, SVG upload, promos, logos, messages). |

### 2.1 Concurrency & Locking Flow

```mermaid
sequenceDiagram
    participant Ctrl as Control WS (readCommands)
    participant WSWrite as WS Writer Loop (per client)
    participant Studio as Studio (s.mu + s.wake)
    participant Sched as Studio.run() Goroutine
    participant Disk as configStore (Disk)

    Ctrl->>Studio: s.command(cmd, now) [acquires s.mu]
    Studio->>Studio: check s.seen[cmd.ID]
    Studio->>Studio: s.tick(now) -> s.apply(cmd, now)
    alt action == "settings" or "restore"
        Studio->>Disk: s.store.save(next) [HOLDS s.mu!]
    end
    Studio->>Studio: s.changed() -> s.revision++ + notify subs + s.wake
    Studio-->>Ctrl: Ack (released s.mu)
    Ctrl->>WSWrite: send Ack via buffered ch (cap 16)
    WSWrite->>Studio: s.snapshot(control) [acquires s.mu]
    WSWrite-->>Ctrl: wsjson.Write(Snapshot)

    Sched->>Studio: s.mu.Lock() -> s.tick(now) -> s.deadline()
    Sched->>Sched: sleep until min(deadline, 1h) or s.wake or ctx.Done()
```

- **State Ownership**: `Studio.mu` (`sync.Mutex`) guards all mutable runtime state (`graphics`, `clock`, `countSpec`, `queue`, `messageQueue`, `pendingMessage`, `cfg`, `cfgVersion`, `subs`, `seen`).
- **Scheduler**: `Studio.run(ctx)` computes `s.deadline()` (earliest of `socialDue`, `sponsorDue`, `clock.Deadline`, and `g.End + g.Style.Exit`), sleeps on a bounded `time.Timer` (capped at 1 hour via `schedulerWait`) or `s.wake` (`chan struct{}` buffered 1), and calls `tick(now)`.
- **Authoritative Clock**: `Studio.clock` stores `{Deadline, Remaining, Running}` in Unix milliseconds (`time.Now().UnixMilli()`). `countdown` and timed `screen` slates (`soon`, `interval`, `break`, `promo`) share this single `s.clock` instance.

---

## 3. HTTP, Security & Asset Pipeline (`main.go`)

Every HTTP request passes through a security wrapper (`main.go:169-186`):
- **Loopback Enforcement**: `main()` rejects any `-addr` whose host is not `127.0.0.1` (`main.go:64`).
- **Host & CSRF Guard**:
  - `r.Host` must exactly equal the bound listener address (`127.0.0.1:<port>`).
  - Non-empty `Origin` must equal `http://<host>`.
  - `POST` requests require both same-origin `Origin` and header `X-I2P-Control: 1`.
  - `/ws` upgrades strictly require `Origin == "http://<host>"` (`main.go:200`).
- **Response Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (overridden to `immutable` on `/media/{name}` and `private, max-age=3600` on `/api/qr`), and strict `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self' ws://<host>`).

### Routes
| Route | Handler | Behavior |
| :--- | :--- | :--- |
| `GET /`, `/control`, `/overlay`, `/preview`, `/static/` | `http.ServeFileFS` / `FileServerFS` | Serves embedded `web/` files (`no-store`). |
| `GET /health` | inline | Returns `{"status":"ok"}`. |
| `GET /ws?role=control\|overlay` | `webApp.websocket` | Upgrades WS (`coder/websocket`). `overlay` is read-closed; `control` spawns `readCommands`. 25s ping keepalive, 4s write timeout. |
| `GET /media/{name}` | `webApp.asset` | Validates `^[0-9a-f]{24}\.(png\|jpg\|webp\|svg\|woff2\|ttf\|otf)$`, serves from `<data-dir>/assets/` with sandbox CSP (`default-src 'none'; style-src 'unsafe-inline'; sandbox`). |
| `POST /api/assets?name=...` | `webApp.upload` | Caps body at `10 MiB`, validates content (`image.DecodeConfig` `<=8192×8192` for PNG/JPEG, `safeSVG` XML allowlist for SVG, header sniff/magic bytes for WebP/WOFF2/OTF/TTF), stores atomically under SHA-256[:12] hex name. |
| `GET /api/qr?target=...` | `webApp.qrImage` | Validates HTTP(S) URL (`<=1500` chars), encodes `768×768` PNG via `go-qrcode`. |
| `POST /api/shutdown` | inline | Flushes `{"ok":true}` and cancels root `context.Context`. |

---

## 4. Configuration & Persistence (`config.go`, `message.go`)

- **Single Store**: `configStore{dir}` loads `config.json`, falling back to `config.backup.json` on read/decode/validation failure, or `defaults()` if neither exists (emitting a Persian `warning` string on fallback).
- **Atomic Writes**: `save()` validates size (`<=1 MiB`), backs up valid existing `config.json` to `config.backup.json`, and writes via `atomicFile()` (`os.CreateTemp` `".i2p-*"` -> `Write` -> `Sync` -> `Close` -> `os.Rename`).
- **Schema & Migrations**: `Config` (`version: 1`) embeds I2P/Urmia defaults and runs one-time migrations in `decodeConfig()` controlled by `WorkshopPresetAdded`, `WebinarPresetsAdded`, `JudgingPresetsAdded`, and `PromoCountdownAdded`, plus `header.Theme == nil` legacy v0 detection.
- **Optimistic Locking**: `Studio.cfgVersion` starts at `1` and increments on every `settings` or `restore` command; stale client versions are rejected.

---

## 5. Frontend & Graphics Architecture (`web/`)

The frontend consists of vanilla ES modules and CSS stylesheets with zero build step:

```mermaid
flowchart TD
    subgraph ControlPage["/control (control.html + control.js)"]
        TransportC["transport.js (role=control)"]
        Editors["editors.js (Setup accordions)"]
        LayoutEd["layout-editor.js (Design inspector)"]
        MsgDesk["message-desk.js (36 presets & queue)"]
        Jalali["jalali-picker.js"]
        Draft["Mutable draft + previewGraphic()"]
    end

    subgraph PreviewFrame["/preview (preview.html + output.js)"]
        GfxP["graphics.js + msg/lower/silk"]
    end

    subgraph OverlayPage["/overlay (overlay.html + output.js)"]
        TransportO["transport.js (role=overlay)"]
        GfxO["graphics.js + msg/lower/silk"]
    end

    ControlPage -- "WS commands / state" --> Server["Go /ws"]
    Server -- "WS state (no config)" --> TransportO
    TransportO --> GfxO
    Draft -- "postMessage (i2p-preview)" --> PreviewFrame
    LayoutEd -. "direct contentDocument query" .-> PreviewFrame
    ControlPage --> Editors & LayoutEd & MsgDesk
    Editors --> Jalali
```

- **Transport (`web/transport.js`)**: Auto-reconnecting WS client (exponential backoff `250ms` -> `2500ms`), tracks server `boot` ID, queues in-flight `pending` commands (clearing them with an error if `boot` changes on reconnect).
- **Control (`web/control.js`, `editors.js`, `layout-editor.js`, `message-desk.js`)**: Holds live `state` and mutable `draft` config; synthesizes `Graphic` objects client-side (`previewGraphic()`) and posts them to the embedded `/preview` iframe via `postMessage("i2p-preview")`.
- **Renderer (`web/output.js`, `graphics.js`, `message-graphics.js`, `lower-motion.js`, `silk.js`, `overlay-layout.js`)**: Pure DOM + Web Animations API (`WAAPI`) renderer running on a `1920×1080` scaled `#stage`. `graphics.js` diffs `snapshot.graphics` by `kind` and `id`, schedules `enter`/`leave` animations, manages client clock countdown ticks, and calls `fitLiveOverlays()` to prevent overlay collisions.
- **OBS Integration (`web/output.js`)**: Listens for `obsSourceVisibleChanged` and `visibilitychange` to toggle `.inactive-source` (pausing ambient CSS animations), reloads on `boot` change, and blanks `#stage` 2s after WS disconnect.

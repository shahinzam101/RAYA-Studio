# RAYA Studio — Theme System (App Theme vs. Broadcast Theme)

RAYA Studio strictly separates the **App Theme** (the operator control surface at `/control`) from the **Broadcast Theme** (on-air graphics rendered at `/overlay` and `/preview`).

---

## 1. App Theme (RAYA Studio Interface)

App Theme controls only the `/control` operator chrome, masthead, cards, dialogs, and form inputs.

### Modes & Resolution (`web/theme-init.js`)
- **Supported preferences (`appThemes` in `web/studio-ui.js`)**:
  - `system` — *هماهنگ با سیستم* (default; tracks `prefers-color-scheme: dark` live)
  - `light` — *حالت روشن*
  - `dark` — *حالت تیره*
- **Persistence**: `localStorage["raya.appTheme"]` (device-local; **never** stored in project `config.json` and **never** dirties project save state).
- **Zero-FOUC Initialization**: `<script src="/static/theme-init.js"></script>` loads synchronously in `<head>` of `web/control.html` (CSP `default-src 'self'` compliant) before CSS paint, setting:
  - `document.documentElement.dataset.appTheme` (`"light"` | `"dark"`)
  - `document.documentElement.dataset.appThemePreference` (`"light"` | `"dark"` | `"system"`)
  - `document.documentElement.style.colorScheme`
  - `<meta name="theme-color">` (`#F7F8FA` for Light, `#111318` for Dark)
- **Runtime API**: `window.__rayaTheme` (`getPreference()`, `getResolved()`, `setPreference(pref)`, `subscribe(fn)`), bound to both `#app-theme-toggle` in the masthead and `#app-theme-options` in **تنظیمات (`#setup-panel`)**.

### Design Tokens (`web/tokens.css`)

| Token | Light (`[data-app-theme="light"]`) | Dark (`[data-app-theme="dark"]`) | Purpose |
|---|---|---|---|
| `--bg` | `#F7F8FA` | `#111318` | App canvas background |
| `--canvas` | `#FFFFFF` | `#181B22` | Ambient backdrop gradient target |
| `--surface` | `rgba(255, 255, 255, 0.96)` | `rgba(24, 27, 34, 0.94)` | Primary panels & dialogs |
| `--inset` | `#EEF1F6` | `#151820` | Nested cards & footers |
| `--raise` | `#FFFFFF` | `#20242E` | Interactive buttons & cards |
| `--raise-hover` | `#F2F4F8` | `#282D39` | Hover state |
| `--accent` | `#3978F6` | `#3978F6` | Primary RAYA brand accent |
| `--accent-hover` | `#2563EB` | `#4F88F8` | Primary button hover |
| `--accent-ink` | `#FFFFFF` | `#FFFFFF` | Text on `--accent` |
| `--accent-soft` | `rgba(57, 120, 246, 0.12)` | `rgba(57, 120, 246, 0.16)` | Soft selection & badges |
| `--text` | `#111318` | `#F4F6FA` | Primary ink |
| `--muted` | `#525969` | `#A1A8B8` | Secondary labels |
| `--dim` | `#737B8E` | `#737B8E` | Tertiary metadata |
| `--green` | `#15803D` | `#22C55E` | Online / On-Air indicator |
| `--amber` | `#B45309` | `#F59E0B` | Preview / Unsaved / Split-edit notice |
| `--danger-ink` | `#B91C1C` | `#F87171` | Destructive / Error text |

---

## 2. Broadcast Theme (On-Air Graphics & Scenes)

Broadcast Theme belongs to each project (`config.json`) and styles `/overlay` and `/preview` without affecting the operator UI shell.

### Layers of Broadcast Styling
1. **Project Broadcast Theme (`config.theme` & `broadcastThemes` in `studio-ui.js`)**:
   - `light` — *روشن (عاجی)* (`#F9F4ED` field, `#24253B` paper, `#EAB694` warm glow)
   - `dark` — *تیره (سرمه‌ای)* (`#101927` field, `#FCF1E8` paper, `#784B5B` warm glow)
   - `event` — *هویت رویداد* (`#F6EDE3` field, `#32253A` paper, derived from project `Brand` tokens)
   - `atmosphere` — *فضای شمارش* (`#161729` field, `#FFF3E9` paper, `#9C665F` warm glow)
   - Editable in Setup under **هویت بصری، تم پخش و لوگوها** (`editors.js`).
2. **Project Brand Tokens (`config.brand`)**:
   - `navy`, `orange`, `white`, `ink` are injected onto `#stage` by `applyBrand()` in `web/graphics.js` as `--navy`, `--orange`, `--white`, `--ink` alongside `--navy-rgb`, `--orange-rgb`, `--white-rgb`, `--ink-rgb`.
   - Non-I2P projects (`#stage:not([data-brand="i2p"])`) derive lower-third, social, strip, QR, `slate[data-theme="event"]`, and `message-overlay[data-theme="event"]` surfaces from these tokens; `builtInBrand: "i2p"` retains exact legacy festival styling via `#stage[data-brand="i2p"]`.
3. **Per-Scene & Per-Cue Overrides**:
   - **Full-screen Slates & Countdown**: `slate.theme` / `countdown.theme` (`broadcastThemes`) + `SceneLook` (`backgroundColor`, `accentColor`, `intensity`, `particles`, `font`, `titleSize`, `enter`, `exit`, `logoVariant`, `logoSpacing`).
   - **Lower Thirds (`config.lowerThird`)**: `editorial`, `minimal`, `event`.
   - **Messages (`message.theme`)**: `dark`, `light`, `event` + shared `MessageLook` (`accent`, `opacity`, `radius`, `padding`, `margin`, `font`, `align`, `border`).

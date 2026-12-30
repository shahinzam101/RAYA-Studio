# RAYA Studio — Reusable Profile System

Profiles are reusable project starter templates managed by `internal/config/presets.go`, `internal/config/store.go`, and `web/projects-ui.js`.

---

## 1. Built-In Profiles (`BuiltInProfiles()`)

Built-in profiles are read-only (`builtIn: true`) and cannot be deleted (`ErrDeleteBuiltIn`).

### A. `blank-studio` — *استودیوی خالی*
- **ID:** `blank-studio`
- **Brand Mode:** `builtInBrand: "none"`
- **Default Palette:** Neutral slate & RAYA blue (`navy: "#161B26"`, `orange: "#3978F6"`, `white: "#F7F8FA"`, `ink: "#111318"`, `messageLook.accent: "#3978F6"`).
- **Initial Content:**
  - Generic presenter (`"نام مجری"`, `"مجری برنامه"`), empty `guests[]`, empty `sponsors[]`, empty `messages[]` (no judging deck shown in `/control`).
  - Clean social link rows (`website`, `instagram`, `telegram`, `linkedin`, `custom`) with empty handles.
  - `logo: false` on countdown & slates; `url: ""` on QR; `ticker` `"به برنامه خوش آمدید"`; 6 neutral slates (`soon`, `interval`, `technical`, `ending`, `thanks`, `break`).
- **Renderer Behavior:** Because `builtInBrand == "none"`, `web/graphics.js` and `web/editors.js` suppress all I2P/Urmia fallback images (`i2p-logo.png`, `i2p-wordmark.png`, `urmia-mark.png`) and festival copy (`"جشنوارهٔ ایده تا محصول"`).
- **Default Workspace Seed:** Fresh installations with no existing `data/config.json` or `data/studio.json` automatically create project `"default"` from `blank-studio`.

### B. `i2p-festival` — *جشنوارهٔ ایده تا محصول (I2P)*
- **ID:** `i2p-festival`
- **Brand Mode:** `builtInBrand: "i2p"`
- **Default Palette:** Original festival colors (`navy: "#101D32"`, `orange: "#FF7828"`, `white: "#F5F5F5"`, `ink: "#0B1220"`, `messageLook.accent: "#d69267"`).
- **Initial Content:**
  - Complete Idea-to-Product sample presenter/guests, `i2p.urmia.ac.ir` website & QR, 6 festival segments, and 6 base slates (`logo: true`).
  - 3 promo slates (`Prompt 2 Product` workshop + `هنر اقناع در ارائه ایده` and `از ایده تا بیزینس` webinars) with 10-minute (`600s`) countdowns, `Cutout: true`, `OrgLabel: "جشنوارهٔ ایده تا محصول"`, and bundled speaker portraits (`behrad-ghasemi`, `sadra-kashef`, `jafar-zenouzi`).
  - 36 message presets (`MessageDefaults()` = 6 general festival cues + 30 `JudgingMessagePresets()` mapped to Slides 1–10).
- **Legacy v1 Migration:** Any existing `data/config.json` found on upgrade is migrated into project `i2p-default` tagged with `profileId: "i2p-festival"` and `builtInBrand: "i2p"`, preserving full visual and operational parity.

---

## 2. Custom User Profiles

Operators can snapshot any existing project into a reusable custom profile from **مدیریت پروژه‌ها و قالب‌ها (`#projects-dialog`)**:

- **Create Profile (`POST /api/profiles`)**:
  - Request: `{ "projectId": "<id>", "name": "<1..120 chars>", "description": "<optional>" }`
  - Loads the source project's saved `Config`, clones it into `StudioIndex.Profiles` (`builtIn: false`, `id: "prof-<hex>"`), preserves `builtInBrand` and asset hash references, and persists `data/studio.json`.
  - Ephemeral live state (active overlays, message queue, running countdowns, automation timers) is never stored in profiles.
- **Create Project from Profile (`POST /api/projects`)**:
  - Request: `{ "name": "<1..120 chars>", "description": "<optional>", "profileId": "<profileId>" }`
  - Clones `profile.Config` into `data/projects/<newId>/config.json`.
- **Delete Custom Profile (`DELETE /api/profiles/{id}`)**:
  - Built-in profiles (`blank-studio`, `i2p-festival`) return `400 Bad Request`.
  - Deleting a custom profile updates `studio.json` and runs `GCUnusedAssets` so shared assets still used by projects are kept safe.

---

## 3. BuiltInBrand UI & Renderer Behavior

| Capability | `builtInBrand: "i2p"` | `builtInBrand: "none"` |
|---|---|---|
| Primary / Secondary Mark Labels (`studio-ui.js`) | `لوگوی I2P` / `لوگوی دانشگاه ارومیه` | `لوگوی اصلی` / `لوگوی دوم` |
| Logo Variant Labels (`getLogoVariants`) | `ترکیب پرنده و I2P`, `فقط پرنده`, `فقط نوشتهٔ I2P`, `فایل سفارشی` | `ترکیب نشان و نوشته`, `فقط نشان`, `فقط نوشته`, `فایل سفارشی` |
| Empty `brand.logo` Fallback (`graphics.js`) | Renders bundled `i2p-logo.png` + `i2p-wordmark.png` | Renders nothing until operator uploads a logo |
| Empty `brand.universityLogo` Fallback | Renders bundled `urmia-mark.png` | Renders nothing until operator uploads a second logo |
| Promo & Thanks Default Org Text | Uses `brand.orgLabel` / `brand.thanksEyebrow` (defaults to `جشنوارهٔ ایده تا محصول`) | Empty unless configured in `brand.orgLabel` / `promo.orgLabel` / `brand.thanksEyebrow` |
| Setup Default Thumbnails (`editors.js`) | Shows bundled I2P / Urmia previews | Shows `"فایل انتخاب نشده"` until uploaded |

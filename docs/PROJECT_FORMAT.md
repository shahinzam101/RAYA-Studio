# RAYA Studio — Project & Workspace Format (`v2`)

This document specifies the portable workspace layout, JSON schemas, export/import bundles, and project REST APIs implemented in `internal/config` and `internal/server`.

---

## 1. Portable Directory Layout (`data/`)

```text
data/
├── studio.json                 # Workspace index (version: 2)
├── studio.backup.json          # Last valid studio.json backup
├── config.v1-backup.json       # Preserved original v1 config.json (after migration)
├── assets/                     # Shared content-addressed media pool (<24hex>.<ext>)
└── projects/
    ├── <projectId>/
    │   ├── config.json         # Project Config (version: 1, max 1 MiB)
    │   └── config.backup.json  # Last valid project config backup
    └── ...
```

### Key Rules
- **Atomic writes (`AtomicFile`)**: Writes go to a temporary `.raya-*` file in the same directory, call `Sync()` and `Close()`, and rename with bounded Windows lock retries (`0`, `10ms`, `25ms`, `50ms`).
- **Corruption recovery**:
  - `studio.json` → falls back to `studio.backup.json` → scans valid `projects/<id>/config.json` folders → bootstraps fresh `default` project if none exist.
  - Project `config.json` → falls back to `config.backup.json` → falls back to `NewBlankConfig()` (`builtInBrand == "none"`) or `NewI2PConfig()`.
- **Shared Assets (`data/assets/`)**:
  - Content-addressed by `sha256(bytes)[:12]` (24 lowercase hex chars) + extension (`.png`, `.jpg`, `.webp`, `.svg`, `.woff2`, `.ttf`, `.otf`), max `10 MiB` (`MaxAssetBytes`).
  - Garbage-collected (`GCUnusedAssets`) when deleting a project or custom profile; assets still referenced by any project or custom profile are retained.

---

## 2. `studio.json` (`StudioIndex`, `version: 2`)

```json
{
  "version": 2,
  "activeProjectId": "default",
  "projects": [
    {
      "id": "default",
      "name": "پروژهٔ پیش‌فرض",
      "description": "استودیوی خالی آمادهٔ شخصی‌سازی",
      "profileId": "blank-studio",
      "builtInBrand": "none",
      "archived": false,
      "createdAt": "2026-12-15T10:00:00Z",
      "updatedAt": "2026-12-15T10:00:00Z",
      "lastOpenedAt": "2026-12-15T10:00:00Z"
    }
  ],
  "profiles": []
}
```

| Field | Type | Notes |
|---|---|---|
| `version` | `int` | Must be `2`. |
| `activeProjectId` | `string` | ID of the project currently driving `/overlay` and **Live**. |
| `projects[]` | `ProjectMeta[]` | `id` (`^[a-z0-9-_]{1,64}$`), `name` (`1..120` chars), `description` (`<=400` chars), `profileId`, `builtInBrand` (`"i2p"` \| `"none"`), `archived`, RFC3339 timestamps. |
| `profiles[]` | `Profile[]` | User-saved reusable templates (`id`, `name`, `description`, `builtIn: false`, `builtInBrand`, `createdAt`, `config`). |

---

## 3. Project `config.json` Schema (`Config`)

Each project stores a self-contained `Config` (`version: 1`, max `MaxConfigBytes = 1 MiB`):

| Key | Go Type | Description |
|---|---|---|
| `version` | `int` | `1` (project schema version). |
| `theme` | `string` | Project **Broadcast Theme** default (`dark`, `light`, `event`, `atmosphere`). Independent of RAYA App Theme. |
| `lowerThird` | `string` | Lower-third treatment (`editorial`, `minimal`, `event`). |
| `brand` | `Branding` | `builtInBrand` (`"i2p"` \| `"none"`), `orgLabel`, `thanksEyebrow`, `navy`, `orange`, `white`, `ink`, `font`, `logoVariant` (`""`\|`full`\|`bird`\|`wordmark`\|`custom`), `logo`, `safe` (`0..200`), `opacity` (`0.1..1`), `animate`, `universityLogo`, `universityOpacity`, `universityScale` (`0.4..2`). |
| `presenter` / `guests` | `Guest` / `[]Guest` | `name`, `title`, `organization`, `category`, `logo` (max `500` guests). |
| `links` / `socialMode` / `socialPlatforms` / `socialRepeat` / `socialInterval` | `[]Link`, `string`, `[]string`, `bool`, `int` | Platforms: `website`, `instagram`, `telegram`, `linkedin`, `custom`. Modes: `together`, `sequential`. Interval `5..86400`s. |
| `sponsors` / `sponsorAuto` / `sponsorInterval` | `[]Sponsor`, `bool`, `int` | Up to `100` sponsors (`name`, `asset`, `enabled`, `opacity`). |
| `countdown` | `CountdownConfig` | `heading`, `subtitle`, `target` (RFC3339), `seconds` (`1..2592000`), `mode` (`duration`\|`target`), `fullscreen`, `autoHide`, `theme`, `background`, `logo`, `still`, `look` (`SceneLook`). |
| `ticker` | `TickerConfig` | `messages` (up to `100`), `scroll`, `speed` (`20..500`). |
| `qr` | `QRConfig` | `url`, `title`, `size` (`180..540`). |
| `segments` | `[]string` | Program segment titles (up to `100`). |
| `slates` | `[]Slate` | Up to `30` full-screen scenes (`mood`: `soon`, `interval`, `technical`, `ending`, `thanks`, `break`, `promo`; `promo` adds `format`, `speaker`, `role`, `portrait`, `cutout`, `orgLabel`, `date`, `time`, `venue`, `url`, `qr`, `highlights`, `description`; `returnSeconds` `0..86400`; `look` `SceneLook`). |
| `messages` / `messageLook` | `[]Message`, `MessageLook` | Up to `100` message presets (`mode`: `bar`\|`crawl`\|`highlight`\|`popup`, `theme`: `light`\|`dark`\|`event`, `lines` `1..6`, `hold` `0..600`, `speed` `40..300`) + shared `MessageLook`. |
| `styles` | `map[string]Style` | Per-kind defaults for `lower`, `social`, `event`, `university`, `sponsor`, `countdown`, `ticker`, `message`, `qr`, `segment`, `screen`. Missing/null keys are backfilled safely by `DecodeConfigWithBrand`. |
| `layouts` | `map[string]Placement` | Custom 1920×1080 canvas coordinates (`x`, `y`, `scale`, `anchor`) keyed by kind, `host`, `guest`, `countdownFull`, `message-{mode}`. |
| `keys` | `map[string]string` | Keyboard shortcuts (`presenter`, `guest`, `website`, `instagram`, `sponsor`, `ticker`, `qr`, `clear`). |

### Preset Injection Guard
`DecodeConfigWithBrand(body, defaultBrand)` only runs legacy I2P preset upgrades (`WorkshopPreset`, `WebinarPresets`, `JudgingMessagePresets`, `break` slate) when `builtInBrand != "none"`. `Blank Studio` projects (`builtInBrand: "none"`) never receive I2P presets on decode/save.

---

## 4. Export & Import Bundles

### JSON Bundle (`GET /api/projects/{id}/export?format=json`)
Downloads `raya-project-<id>.json` as a `ProjectBundle`:
```json
{
  "version": 2,
  "meta": { "id": "...", "name": "...", "builtInBrand": "none", "..." : "..." },
  "config": { "version": 1, "..." : "..." }
}
```
Import (`POST /api/projects/import`) accepts both v2 `ProjectBundle` JSON and legacy v1 `Config` JSON, always creating a new isolated project without touching `activeProjectId`.

### Portable ZIP Bundle (`GET /api/projects/{id}/export?format=zip`)
Downloads `raya-project-<id>.zip` (`MaxZipBytes = 64 MiB`, `MaxZipEntries = 256`) containing:
- `project.json` (`ProjectBundle` v2, max `1 MiB`)
- `assets/<24hex>.<ext>` (all assets referenced by `CollectReferencedAssets(cfg)`, max `10 MiB` each)

ZIP import (`ImportProjectZIP`) rejects path traversal (`/` prefix, `..`), rejects unexpected entries outside `project.json` and `assets/<24hex>.<ext>`, re-validates every media file via `AllowedMedia` (including SVG sanitization and `<=4096×4096` raster bounds), stores assets into `data/assets/`, remaps hashes if needed, and creates a new project.

---

## 5. Project HTTP Endpoints & Active/Editing Isolation

Mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`) require same-origin `Host`/`Origin` and `X-RAYA-Control: 1` (or legacy `X-I2P-Control: 1`).

| Method & Path | Purpose | Active / Live Impact |
|---|---|---|
| `GET /api/projects` | List `activeProjectId`, `projects[]`, `profiles[]` | Read-only |
| `POST /api/projects` | Create project from `profileId` | None (stays inactive until activated) |
| `GET /api/projects/{id}` | Load project `meta`, `config`, `configVersion` | None |
| `PUT /api/projects/{id}` | Save project `config` (optimistic `configVersion`, `409` on conflict) | Updates `Studio.cfg` **only** if `id == activeProjectId`; background edits do not affect `/overlay` |
| `PATCH /api/projects/{id}` | Update `name`, `description`, `archived` (forbidden if active), or `touchOpened` | Metadata only |
| `POST /api/projects/{id}/activate` | Switch `activeProjectId` | Returns `409` if live graphics/running clock/`LIVE` badge exist unless `clearActive: true` and `confirm: true`, which atomically clears live state & pauses automation |
| `POST /api/projects/{id}/duplicate` | Clone project config into a new project | None |
| `DELETE /api/projects/{id}` | Delete non-active project & GC unreferenced assets (`400` if active or last project) | None |
| `GET /api/projects/{id}/export?format=json\|zip` | Export portable JSON or ZIP bundle | Read-only |
| `POST /api/projects/import?format=json\|zip&name=...` | Import JSON or ZIP bundle as a new project | None |

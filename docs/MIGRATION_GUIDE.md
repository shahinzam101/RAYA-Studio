# RAYA Studio — v1 to v2 Migration & Rollback Guide

This guide explains how **RAYA Studio** (`RAYA.exe`) migrates existing single-project **I2P Broadcast Studio** (`data/config.json`) workspaces to the multi-project **v2** workspace format (`data/studio.json`), and how to back up or roll back safely.

---

## 1. Storage Layout Comparison

### Legacy v1 Layout (`I2P-Broadcast.exe`)
```text
data/
  config.json          # Single show configuration
  config.backup.json   # Automatic backup before each save
  assets/              # Content-addressed SHA-256 media files
```

### Current v2 Layout (`RAYA.exe`)
```text
data/
  studio.json                  # Workspace index (version: 2, activeProjectId, projects[], profiles[])
  studio.backup.json           # Automatic backup of studio.json
  config.v1-backup.json        # Preserved snapshot of original v1 config.json (created on migration)
  config.json                  # Original v1 file left untouched for safe rollback
  config.backup.json           # Original v1 backup left untouched
  projects/
    i2p-default/               # Migrated legacy project (or "default" on fresh install)
      config.json              # Per-project Config (version: 1)
      config.backup.json       # Per-project backup
  assets/                      # Shared content-addressed SHA-256 media store across all projects
```

---

## 2. Automatic v1 -> v2 Migration Behavior

Implemented in `internal/config/store.go` (`OpenWorkspace` / `bootstrapOrMigrateV1`):

1. **Trigger**: On startup, RAYA opens `data/studio.json` (falling back to `data/studio.backup.json` if primary is unreadable).
2. **If `studio.json` does not exist**:
   - **Existing v1 data detected** (`data/config.json` or `data/config.backup.json` exists):
     1. Copies raw `data/config.json` to `data/config.v1-backup.json` (if not already present) using `AtomicFile`.
     2. Loads and validates the v1 config (`ConfigStore.Load()`).
     3. Ensures `brand.builtInBrand` defaults to `"i2p"` when empty so legacy I2P/Urmia fallback marks and festival presets continue rendering identically.
     4. Writes the project config to `data/projects/i2p-default/config.json`.
     5. Creates `data/studio.json` (`version: 2`) with `activeProjectId: "i2p-default"` and metadata `{ id: "i2p-default", name: "جشنوارهٔ ایده تا محصول (I2P)", profileId: "i2p-festival", builtInBrand: "i2p" }`.
   - **Fresh workspace** (neither `studio.json` nor `config.json` exists):
     1. Seeds `data/projects/default/config.json` from `NewBlankConfig()` (`builtInBrand: "none"`).
     2. Creates `data/studio.json` (`version: 2`) with `activeProjectId: "default"` (`profileId: "blank-studio"`).
3. **Idempotency**: Subsequent restarts read `data/studio.json` directly and never re-run v1 migration or overwrite `projects/i2p-default/`.
4. **Media assets**: Existing files under `data/assets/` stay in place and remain referenced by their 24-hex SHA-256 filenames (`^[0-9a-f]{24}\.(png|jpg|webp|svg|woff2|ttf|otf)$`).

---

## 3. Manual Migration Steps for Operators

1. **Stop** any running `I2P-Broadcast.exe` instance cleanly (`خاموش کردن برنامه` / `/api/shutdown`).
2. **Back up** the entire `data/` folder before upgrading.
3. **Copy** your existing `data/` folder next to `RAYA.exe` (or point `RAYA.exe -data-dir <path>` to it).
4. **Launch** `RAYA.exe`. Verify:
   - Control panel opens at `http://127.0.0.1:18765/control`.
   - Project switcher displays `جشنوارهٔ ایده تا محصول (I2P)` as active.
   - OBS Browser Source (`http://127.0.0.1:18765/overlay`) renders identically with existing guests, slates, logos, and uploaded assets.

---

## 4. Importing Legacy v1 JSON Exports into RAYA Studio

You can import any exported v1 `.json` config in two ways:
- **As a new independent project**: Open **مدیریت پروژه‌ها و قالب‌ها** (`#project-switcher`) -> **ورود پروژه (JSON / ZIP)** (`POST /api/projects/import`).
- **Into the currently edited project**: Go to **تنظیمات** (`#setup`) -> **ورود تنظیمات** (`#import`), which replaces the currently selected editing project's configuration via `PUT /api/projects/{id}`.

> [!NOTE]
> Portable ZIP exports (`GET /api/projects/{id}/export?format=zip`) bundle `project.json`, `config.json`, and all referenced `assets/*` files together so projects move cleanly across laptops without missing logos or fonts.

---

## 5. Corruption Recovery & Rollback

### Automatic Recovery (`internal/config/store.go`)
- **Corrupt `studio.json`**: Falls back to `studio.backup.json`. If both fail, `recoverOrBootstrap()` scans `data/projects/*/config.json` to rebuild `studio.json` automatically with a warning banner.
- **Corrupt project `config.json`**: Falls back to `data/projects/<id>/config.backup.json`, or falls back to profile defaults (`NewI2PConfig()` / `NewBlankConfig()`) with an operator warning.

### Rolling Back to `I2P-Broadcast.exe` (v1)
Because v1 migration preserves `data/config.v1-backup.json` (and leaves `data/config.json` and `data/assets/` intact):
1. Stop `RAYA.exe`.
2. Restore `data/config.json` from `data/config.v1-backup.json` (or your pre-upgrade `data/` backup).
3. Launch `I2P-Broadcast.exe`.

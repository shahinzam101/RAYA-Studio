import type { LegacyStore, ProjectConfig } from "./types/studio.js";
import type { AutoSaveMode } from "./workspace-state.js";

const RECOVERY_PREFIX = "raya.draftRecovery.";

export interface DraftRecoveryRecord {
  projectId: string;
  configVersion: number;
  savedAt: string;
  config: ProjectConfig;
}

export interface AutoSaveController {
  schedule(projectId: string, configVersion: number, draft: ProjectConfig): void;
  clearRecovery(projectId: string): void;
  readRecovery(projectId: string): DraftRecoveryRecord | null;
  cancelPending(): void;
}

export function createAutoSaveController(options: {
  store: LegacyStore;
  getMode(): AutoSaveMode;
  getDebounceMs(): number;
  validate(): boolean;
  onRecoverySaved?(): void;
}): AutoSaveController {
  const { store, getMode, getDebounceMs, validate, onRecoverySaved } = options;
  let recoveryTimer: number | undefined;
  let remoteTimer: number | undefined;

  const cancelPending = () => {
    window.clearTimeout(recoveryTimer);
    window.clearTimeout(remoteTimer);
    recoveryTimer = undefined;
    remoteTimer = undefined;
  };

  const clearRecovery = (projectId: string) => {
    window.clearTimeout(recoveryTimer);
    recoveryTimer = undefined;
    if (!projectId) return;
    try {
      window.localStorage.removeItem(`${RECOVERY_PREFIX}${projectId}`);
    } catch {
      // ignore storage errors
    }
  };

  const readRecovery = (projectId: string): DraftRecoveryRecord | null => {
    if (!projectId) return null;
    try {
      const raw = window.localStorage.getItem(`${RECOVERY_PREFIX}${projectId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DraftRecoveryRecord;
      if (parsed?.projectId === projectId && parsed?.config?.version === 1) return parsed;
    } catch {
      // ignore corrupt recovery cache
    }
    return null;
  };

  const schedule = (projectId: string, configVersion: number, draft: ProjectConfig) => {
    if (!projectId) return;
    const wait = Math.max(400, getDebounceMs());

    // Always maintain lightweight local draft recovery (never touches OBS output).
    window.clearTimeout(recoveryTimer);
    recoveryTimer = window.setTimeout(() => {
      try {
        const record: DraftRecoveryRecord = {
          projectId,
          configVersion,
          savedAt: new Date().toISOString(),
          config: draft,
        };
        window.localStorage.setItem(`${RECOVERY_PREFIX}${projectId}`, JSON.stringify(record));
        onRecoverySaved?.();
      } catch {
        // ignore quota errors
      }
    }, Math.min(wait, 900));

    // SAFETY INVARIANT: Active on-air project edits remain in private preview until explicit Save.
    // Opt-in background PUT only runs when editing a NON-active project.
    window.clearTimeout(remoteTimer);
    if (
      getMode() === "background-projects" &&
      !store.isEditingActive() &&
      store.isOnline() &&
      !store.isSaving() &&
      !store.isOutdated()
    ) {
      remoteTimer = window.setTimeout(() => {
        if (
          getMode() === "background-projects" &&
          !store.isEditingActive() &&
          store.isDirty() &&
          store.isOnline() &&
          !store.isSaving() &&
          !store.isOutdated()
        ) {
          void store.saveEditingProject({ validate }).then((ok) => {
            if (ok) clearRecovery(projectId);
          });
        }
      }, wait);
    }
  };

  return {
    schedule,
    clearRecovery,
    readRecovery,
    cancelPending,
  };
}

const RECOVERY_PREFIX = "raya.draftRecovery.";
export function createAutoSaveController(options) {
    const { store, getMode, getDebounceMs, validate, onRecoverySaved } = options;
    let recoveryTimer;
    let remoteTimer;
    const cancelPending = () => {
        window.clearTimeout(recoveryTimer);
        window.clearTimeout(remoteTimer);
        recoveryTimer = undefined;
        remoteTimer = undefined;
    };
    const clearRecovery = (projectId) => {
        window.clearTimeout(recoveryTimer);
        recoveryTimer = undefined;
        if (!projectId)
            return;
        try {
            window.localStorage.removeItem(`${RECOVERY_PREFIX}${projectId}`);
        }
        catch {
        }
    };
    const readRecovery = (projectId) => {
        if (!projectId)
            return null;
        try {
            const raw = window.localStorage.getItem(`${RECOVERY_PREFIX}${projectId}`);
            if (!raw)
                return null;
            const parsed = JSON.parse(raw);
            if (parsed?.projectId === projectId && parsed?.config?.version === 1)
                return parsed;
        }
        catch {
        }
        return null;
    };
    const schedule = (projectId, configVersion, draft) => {
        if (!projectId)
            return;
        const wait = Math.max(400, getDebounceMs());
        window.clearTimeout(recoveryTimer);
        recoveryTimer = window.setTimeout(() => {
            try {
                const record = {
                    projectId,
                    configVersion,
                    savedAt: new Date().toISOString(),
                    config: draft,
                };
                window.localStorage.setItem(`${RECOVERY_PREFIX}${projectId}`, JSON.stringify(record));
                onRecoverySaved?.();
            }
            catch {
            }
        }, Math.min(wait, 900));
        window.clearTimeout(remoteTimer);
        if (getMode() === "background-projects" &&
            !store.isEditingActive() &&
            store.isOnline() &&
            !store.isSaving() &&
            !store.isOutdated()) {
            remoteTimer = window.setTimeout(() => {
                if (getMode() === "background-projects" &&
                    !store.isEditingActive() &&
                    store.isDirty() &&
                    store.isOnline() &&
                    !store.isSaving() &&
                    !store.isOutdated()) {
                    void store.saveEditingProject({ validate }).then((ok) => {
                        if (ok)
                            clearRecovery(projectId);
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

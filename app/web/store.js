import * as api from "./api.js";

const EDITING_STORAGE_KEY = "raya.editingProjectId";

function readStoredEditingId() {
  try {
    return window.localStorage.getItem(EDITING_STORAGE_KEY) || "";
  } catch (_) {
    return "";
  }
}

function writeStoredEditingId(id) {
  try {
    if (id) window.localStorage.setItem(EDITING_STORAGE_KEY, id);
    else window.localStorage.removeItem(EDITING_STORAGE_KEY);
  } catch (_) {}
}

export function createStore({
  onState = () => {},
  onActiveConfigChanged = () => {},
  onDraftChanged = () => {},
  onSaveStateChanged = () => {},
  onConnectionChanged = () => {},
  confirm = async () => true,
  notify = () => {},
} = {}) {
  let online = false;
  let bus = null;
  let state = null;
  let serverNowOffset = 0;

  let activeProjectId = "";
  let activeConfig = null;
  let activeConfigVersion = 0;
  let projects = [];
  let profiles = [];

  let editingProjectId = readStoredEditingId();
  let editingLoadStarted = false;
  let loadingEditing = false;
  let draft = null;
  let editingConfigVersion = 0;
  let dirty = false;
  let setupDirty = false;
  let outdated = false;
  let saving = false;
  let warnedOnce = false;

  const isEditingActive = () => !editingProjectId || editingProjectId === activeProjectId;

  function setEditingId(id) {
    editingProjectId = id || activeProjectId;
    writeStoredEditingId(editingProjectId);
  }

  function syncDraftFromActive() {
    if (!activeConfig) return;
    setEditingId(activeProjectId);
    draft = structuredClone(activeConfig);
    editingConfigVersion = activeConfigVersion;
    dirty = false;
    setupDirty = false;
    outdated = false;
    onDraftChanged();
    onSaveStateChanged();
  }

  async function loadEditingProject(id, { touch = false } = {}) {
    if (!id) return false;
    if (id === activeProjectId && activeConfig) {
      syncDraftFromActive();
      if (touch) api.patchProject(id, { touchOpened: true }).catch(() => {});
      return true;
    }
    loadingEditing = true;
    onSaveStateChanged();
    try {
      const res = await api.getProject(id);
      setEditingId(res.project.id);
      draft = structuredClone(res.config);
      editingConfigVersion = res.configVersion;
      dirty = false;
      setupDirty = false;
      outdated = false;
      if (res.warning) notify(res.warning, true);
      if (touch) api.patchProject(id, { touchOpened: true }).catch(() => {});
      onDraftChanged();
      return true;
    } catch (error) {
      notify(error.message || "بارگذاری پروژه انجام نشد.", true);
      if (activeConfig) syncDraftFromActive();
      return false;
    } finally {
      loadingEditing = false;
      onSaveStateChanged();
    }
  }

  function handleSnapshot(next) {
    const prevBoot = state?.boot;
    const prevActiveId = activeProjectId;
    const prevActiveVer = activeConfigVersion;
    const restarted = !!state && next.boot !== prevBoot;

    serverNowOffset = (next.now || Date.now()) - Date.now();
    const captionChanged=state?.captionEpoch!==next.captionEpoch || state?.caption?.end!==next.caption?.end || state?.boot!==next.boot || state?.activeProjectId!==next.activeProjectId;
    state = next;
    if(captionChanged)window.dispatchEvent(new Event("raya-caption-state"));

    if (next.activeProjectId) activeProjectId = next.activeProjectId;
    if (Array.isArray(next.projects)) projects = next.projects;
    if (Array.isArray(next.profiles)) profiles = next.profiles;
    if (next.config) {
      activeConfig = next.config;
      activeConfigVersion = next.configVersion || activeConfigVersion;
    }

    if (restarted && saving) {
      saving = false;
      notify("سرور دوباره راه‌اندازی شد. تنظیمات ذخیره‌شده را بررسی کنید.", true);
    }

    const activeChanged = next.activeProjectId !== prevActiveId ||
      activeConfigVersion !== prevActiveVer ||
      restarted;

    if (!editingProjectId || (projects.length && !projects.some((p) => p.id === editingProjectId))) {
      const missingStored = !!editingProjectId && projects.length > 0 && editingProjectId !== activeProjectId;
      setEditingId(activeProjectId);
      if (missingStored) {
        notify("پروژهٔ قبلی در دسترس نیست؛ به پروژهٔ فعال منتقل شدید.", true);
      }
      if (activeConfig) syncDraftFromActive();
    } else if (!editingLoadStarted) {
      editingLoadStarted = true;
      if (isEditingActive()) {
        syncDraftFromActive();
      } else {
        loadEditingProject(editingProjectId);
      }
    } else if (isEditingActive()) {
      if (activeChanged && activeConfig) {
        if (!dirty && !saving) syncDraftFromActive();
        else if (!saving && (restarted || editingConfigVersion !== activeConfigVersion)) outdated = true;
      }
    } else {
      const editingSummary = projects.find((p) => p.id === editingProjectId);
      if (editingSummary && editingSummary.configVersion && editingSummary.configVersion !== editingConfigVersion && !saving) {
        if (!dirty) loadEditingProject(editingProjectId);
        else outdated = true;
      }
    }

    if (activeChanged && activeConfig) {
      onActiveConfigChanged({ restarted, activeConfig });
    }

    onState({ state, activeConfig });
    onSaveStateChanged();

    if (next.warning && !warnedOnce) {
      warnedOnce = true;
      notify(next.warning, true);
    }
  }

  function markDirty(source = "setup") {
    dirty = true;
    if (source === "setup") setupDirty = true;
    onSaveStateChanged();
  }

  async function selectEditingProject(id) {
    if (!id) return false;
    if (id === editingProjectId && draft && !outdated) return true;
    if (dirty) {
      const ok = await confirm("تغییرات ذخیره‌نشده", "تغییرات ذخیره‌نشدهٔ پروژهٔ فعلی کنار گذاشته شوند؟");
      if (!ok) return false;
    }
    return loadEditingProject(id, { touch: true });
  }

  async function saveEditingProject({ validate = () => true } = {}) {
    if (!draft || saving || loadingEditing) return false;
    if (!validate()) return false;
    const targetId = editingProjectId || activeProjectId;
    if (!targetId) return false;
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.saveProject(targetId, {
        configVersion: editingConfigVersion,
        config: draft,
      });
      draft = structuredClone(res.config);
      editingConfigVersion = res.configVersion;
      dirty = false;
      setupDirty = false;
      outdated = false;
      if (targetId === activeProjectId) {
        activeConfig = structuredClone(res.config);
        activeConfigVersion = res.configVersion;
        onActiveConfigChanged({ restarted: false, activeConfig });
      }
      onDraftChanged();
      notify("تنظیمات ذخیره شد.");
      return true;
    } catch (error) {
      if (error.status === 409) {
        outdated = true;
      }
      notify(error.message || "ذخیرهٔ تنظیمات انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function reloadEditingProject() {
    if (!editingProjectId) return false;
    return loadEditingProject(editingProjectId);
  }

  async function importIntoEditingProject(importedConfig) {
    if (!editingProjectId || saving) return false;
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.saveProject(editingProjectId, {
        configVersion: editingConfigVersion,
        config: importedConfig,
      });
      draft = structuredClone(res.config);
      editingConfigVersion = res.configVersion;
      dirty = false;
      setupDirty = false;
      outdated = false;
      if (editingProjectId === activeProjectId) {
        activeConfig = structuredClone(res.config);
        activeConfigVersion = res.configVersion;
        onActiveConfigChanged({ restarted: false, activeConfig });
      }
      onDraftChanged();
      notify("تنظیمات وارد و ذخیره شد.");
      return true;
    } catch (error) {
      if (error.status === 409) outdated = true;
      notify(error.message || "وارد کردن تنظیمات انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function restoreActiveDefaults() {
    if (!bus || !isEditingActive() || saving) return false;
    const id = bus.send("restore", { configVersion: activeConfigVersion });
    if (!id) return false;
    saving = true;
    onSaveStateChanged();
    return true;
  }

  function handleAck(result) {
    if (!saving) return;
    if (result.ok) {
      saving = false;
      if (isEditingActive() && !dirty && activeConfig) syncDraftFromActive();
      notify("تنظیمات پیش‌فرض بازیابی شد.");
    } else {
      saving = false;
      if (isEditingActive()) outdated = editingConfigVersion !== activeConfigVersion;
    }
    onSaveStateChanged();
  }

  async function saveActiveMessages(entries) {
    if (!activeProjectId || !activeConfig || saving) return false;
    saving = true;
    onSaveStateChanged();
    try {
      const nextActive = { ...structuredClone(activeConfig), messages: structuredClone(entries) };
      const res = await api.saveProject(activeProjectId, {
        configVersion: activeConfigVersion,
        config: nextActive,
      });
      activeConfig = structuredClone(res.config);
      activeConfigVersion = res.configVersion;
      if (isEditingActive()) {
        if (!dirty) {
          syncDraftFromActive();
        } else if (draft) {
          draft.messages = structuredClone(res.config.messages);
          editingConfigVersion = res.configVersion;
        }
      }
      onActiveConfigChanged({ restarted: false, activeConfig });
      notify("فهرست پیام‌ها ذخیره شد.");
      return true;
    } catch (error) {
      notify(error.message || "ذخیرهٔ پیام‌ها انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function activateProject(id, { clearActive = false, confirm: confirmed = true } = {}) {
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.activateProject(id, { clearActive, confirm: confirmed });
      const wasEditingOldActive = isEditingActive() && !dirty;
      activeProjectId = res.activeProjectId;
      activeConfig = structuredClone(res.config);
      activeConfigVersion = res.configVersion;
      if (editingProjectId === id || wasEditingOldActive) {
        syncDraftFromActive();
      }
      onActiveConfigChanged({ restarted: false, activeConfig });
      notify(`پروژهٔ «${res.project.name}» برای پخش فعال شد.`);
      return true;
    } catch (error) {
      notify(error.message || "فعال‌سازی پروژه انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function createNewProject({ name, profileId }) {
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.createProject({ name, profileId });
      setEditingId(res.project.id);
      draft = structuredClone(res.config);
      editingConfigVersion = res.configVersion;
      dirty = false;
      setupDirty = false;
      outdated = false;
      onDraftChanged();
      notify(`پروژهٔ «${res.project.name}» ساخته شد و در حالت ویرایش قرار گرفت.`);
      return true;
    } catch (error) {
      notify(error.message || "ساخت پروژه انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function renameProject(id, name) {
    saving = true;
    onSaveStateChanged();
    try {
      await api.patchProject(id, { name });
      notify("نام پروژه تغییر یافت.");
      return true;
    } catch (error) {
      notify(error.message || "تغییر نام انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function duplicateProject(id) {
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.duplicateProject(id);
      notify(`کپی پروژه با نام «${res.project.name}» ساخته شد.`);
      return true;
    } catch (error) {
      notify(error.message || "کپی پروژه انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function archiveProject(id, archived) {
    saving = true;
    onSaveStateChanged();
    try {
      await api.patchProject(id, { archived });
      if (archived && id === editingProjectId && !isEditingActive() && !dirty && activeConfig) {
        syncDraftFromActive();
      }
      notify(archived ? "پروژه بایگانی شد." : "پروژه از بایگانی خارج شد.");
      return true;
    } catch (error) {
      notify(error.message || "تغییر وضعیت بایگانی انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function removeProject(id) {
    saving = true;
    onSaveStateChanged();
    try {
      await api.deleteProject(id);
      if (id === editingProjectId && activeConfig) {
        syncDraftFromActive();
      }
      notify("پروژه حذف شد.");
      return true;
    } catch (error) {
      notify(error.message || "حذف پروژه انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function importProjectFile(file) {
    saving = true;
    onSaveStateChanged();
    try {
      const baseName = file.name.replace(/\.(json|zip)$/i, "");
      const res = await api.importProject(file, baseName);
      adoptImportedProject(res);
      return true;
    } catch (error) {
      notify(error.message || "وارد کردن پروژه انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  function adoptImportedProject(res) {
    if (!res?.project?.id || !res?.config) return;
    setEditingId(res.project.id);
    draft = structuredClone(res.config);
    editingConfigVersion = res.configVersion;
    dirty = false;
    setupDirty = false;
    outdated = false;
    onDraftChanged();
    onSaveStateChanged();
    const en = document.documentElement.lang === "en";
    notify(en
      ? `Imported “${res.project.name}” for editing.`
      : `پروژهٔ «${res.project.name}» وارد شد و آمادهٔ ویرایش است.`);
  }

  function restoreRecoveredDraft(recoveredConfig) {
    if (!recoveredConfig || recoveredConfig.version !== 1) return false;
    draft = structuredClone(recoveredConfig);
    dirty = true;
    setupDirty = true;
    onDraftChanged();
    onSaveStateChanged();
    return true;
  }

  async function saveAsProfile({ projectId, name, description }) {
    saving = true;
    onSaveStateChanged();
    try {
      const res = await api.createProfile({ projectId, name, description });
      notify(`قالب «${res.profile.name}» ذخیره شد.`);
      return true;
    } catch (error) {
      notify(error.message || "ذخیرهٔ قالب انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  async function removeProfile(id) {
    saving = true;
    onSaveStateChanged();
    try {
      await api.deleteProfile(id);
      notify("قالب حذف شد.");
      return true;
    } catch (error) {
      notify(error.message || "حذف قالب انجام نشد.", true);
      return false;
    } finally {
      saving = false;
      onSaveStateChanged();
    }
  }

  return {
    bindBus(nextBus) {
      bus = nextBus;
    },
    setOnline(nextOnline) {
      online = nextOnline;
      if(!online)window.dispatchEvent(new Event("raya-caption-state"));
      onConnectionChanged(online);
      onSaveStateChanged();
    },
    handleSnapshot,
    handleAck,
    markDirty,
    selectEditingProject,
    saveEditingProject,
    reloadEditingProject,
    importIntoEditingProject,
    restoreActiveDefaults,
    saveActiveMessages,
    activateProject,
    createNewProject,
    renameProject,
    duplicateProject,
    archiveProject,
    removeProject,
    importProjectFile,
    adoptImportedProject,
    restoreRecoveredDraft,
    saveAsProfile,
    removeProfile,
    isOnline: () => online,
    getState: () => state,
    getServerNowOffset: () => serverNowOffset,
    getActiveProjectId: () => activeProjectId,
    getActiveConfig: () => activeConfig,
    getActiveConfigVersion: () => activeConfigVersion,
    getEditingProjectId: () => editingProjectId || activeProjectId,
    isEditingActive,
    getDraft: () => draft,
    getProjects: () => projects,
    getProfiles: () => profiles,
    isDirty: () => dirty,
    isSetupDirty: () => setupDirty,
    isOutdated: () => outdated,
    isSaving: () => saving || loadingEditing,
    hasLiveOutput: () => {
      if (!state) return false;
      return !!state.present || !!state.fx || !!state.music || !!state.lcd || Object.keys(state.graphics ?? {}).length > 0 || !!state.clock?.running || !!state.live;
    },
  };
}

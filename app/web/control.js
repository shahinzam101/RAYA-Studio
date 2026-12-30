import { exportProjectUrl, shutdownServer } from "./api.js";
import { createCountdownController } from "./countdown-card.js";
import { getKinds, makeEditors } from "./editors.js";
import { button, download, el, setButtonLabel } from "./form-primitives.js";
import { layoutEditor } from "./layout-editor.js";
import { createLiveDeck } from "./live-deck.js";
import { messageDesk } from "./message-desk.js";
import {
  buildDesignPreview,
  buildLivePreview,
  postPreviewExit,
  postPreviewSnapshot,
} from "./preview-model.js";
import { createProjectsUI } from "./projects-ui.js";
import { createStore } from "./store.js";
import { appThemes, icon } from "./studio-ui.js";
import { connect } from "./transport.js";

const get = (id) => document.getElementById(id);
const frame = get("preview");
for (const element of document.querySelectorAll("[data-icon]")) {
  element.prepend(icon(element.dataset.icon));
}

const views = {
  live: ["میز پخش", "گرافیک‌های برنامه را آماده کنید و به خروجی OBS بفرستید."],
  design: ["طراحی صحنه", "جای عناصر را روی بوم تغییر دهید و حرکتشان را آزمایش کنید."],
  setup: ["تنظیمات استودیو", "محتوا، هویت بصری و زمان‌بندی برنامه را آماده کنید."],
};

const confirmBox = get("confirm");
let confirmDecision;
for (const choice of confirmBox.querySelectorAll("button")) {
  choice.addEventListener("click", () => {
    confirmBox.close();
    confirmDecision?.(choice.value === "yes");
    confirmDecision = null;
  });
}
confirmBox.addEventListener("cancel", () => {
  confirmDecision?.(false);
  confirmDecision = null;
});

function confirm(title, detail) {
  if (confirmBox.open) return Promise.resolve(false);
  get("confirm-heading").textContent = title;
  get("confirm-body").textContent = detail;
  return new Promise((resolve) => {
    confirmDecision = resolve;
    confirmBox.showModal();
  });
}

let noticeTimer;
function notify(message, error = false) {
  const box = get("message");
  window.clearTimeout(noticeTimer);
  box.hidden = false;
  box.classList.toggle("error", error);
  box.textContent = message;
  noticeTimer = window.setTimeout(() => { box.hidden = true; }, error ? 8500 : 3600);
}

let preview = null;
let designPreview = null;
let previewCue = "presenter";
let previewExpireTimer;
let clockTicker;
let view = "live";
let guides = true;
let lastActiveProjectId = "";

/* RAYA App Theme Switcher (independent from Broadcast Theme) */
const themeManager = window.__rayaTheme;
const appThemeButtons = [];
const appThemeContainer = get("app-theme-options");
const appThemeToggleBtn = get("app-theme-toggle");
const appThemeCycle = ["system", "light", "dark"];
const appThemeTitles = {
  system: "ظاهر فعلی: هماهنگ با سیستم (کلیک برای تغییر)",
  light: "ظاهر فعلی: روشن (کلیک برای تغییر)",
  dark: "ظاهر فعلی: تیره (کلیک برای تغییر)",
};

if (appThemeContainer && themeManager) {
  for (const [id, theme] of Object.entries(appThemes)) {
    const tile = button("", () => themeManager.setPreference(id), "theme-option");
    tile.dataset.appThemeOption = id;
    const swatches = el("span", "", "theme-swatches");
    for (const color of theme.swatches) {
      const swatch = el("i");
      swatch.style.background = color;
      swatches.append(swatch);
    }
    tile.append(swatches, el("span", theme.label));
    appThemeContainer.append(tile);
    appThemeButtons.push(tile);
  }
}

function syncAppThemeUI(pref = themeManager?.getPreference() || "system") {
  for (const tile of appThemeButtons) {
    tile.setAttribute("aria-pressed", String(tile.dataset.appThemeOption === pref));
  }
  if (appThemeToggleBtn) {
    const iconName = pref === "light" ? "sun" : pref === "dark" ? "moon" : "system";
    const existingSvg = appThemeToggleBtn.querySelector("svg.ico");
    const nextSvg = icon(iconName);
    if (existingSvg) existingSvg.replaceWith(nextSvg);
    else appThemeToggleBtn.prepend(nextSvg);
    appThemeToggleBtn.title = appThemeTitles[pref] || appThemeTitles.system;
  }
}

appThemeToggleBtn?.addEventListener("click", () => {
  if (!themeManager) return;
  const current = themeManager.getPreference();
  const next = appThemeCycle[(appThemeCycle.indexOf(current) + 1) % appThemeCycle.length];
  themeManager.setPreference(next);
});
themeManager?.subscribe((pref) => syncAppThemeUI(pref));
syncAppThemeUI();

function postPreview() {
  const selection = view === "design" ? designPreview : view === "live" ? preview : undefined;
  const brand = view === "design"
    ? store.getDraft()?.brand ?? store.getActiveConfig()?.brand
    : preview?.brand ?? store.getActiveConfig()?.brand ?? store.getState()?.brand;
  postPreviewSnapshot(frame, brand, selection, guides);
}

function updatePreviewButtons() {
  const hasLivePreview = !!preview && Object.values(preview.graphics ?? {}).some((g) => !g.end || Date.now() < g.end + g.style.exit);
  const exitBtn = get("test-exit-preview");
  if (exitBtn) exitBtn.disabled = !hasLivePreview;
  const clearBtn = get("clear-preview");
  if (clearBtn) clearBtn.disabled = !preview;
}

function schedulePreviewCleanup() {
  window.clearTimeout(previewExpireTimer);
  updatePreviewButtons();
  if (!preview) return;
  const graphics = Object.values(preview.graphics ?? {});
  if (!graphics.length || graphics.some((g) => !g.end)) return;
  const maxFinish = Math.max(...graphics.map((g) => g.end + (g.style?.exit ?? 0)));
  previewExpireTimer = window.setTimeout(() => {
    if (!preview) return;
    const stillActive = Object.values(preview.graphics ?? {}).some((g) => !g.end || Date.now() < g.end + g.style.exit);
    if (!stillActive) {
      preview = null;
      previewCue = "";
      if (view === "live") get("preview-label").textContent = "پیش‌نمایش پایان یافت.";
      updatePreviewButtons();
      liveDeck.refresh();
    }
  }, Math.max(0, maxFinish - Date.now()) + 40);
}

function clearLivePreview(label = "پیش‌نمایش پاک شده است.") {
  window.clearTimeout(previewExpireTimer);
  preview = null;
  previewCue = "";
  if (view === "live") get("preview-label").textContent = label;
  updatePreviewButtons();
  liveDeck.refresh();
  postPreview();
}

function showPreview(kind, args = {}, config = store.getActiveConfig(), cue = kind, pinned = false) {
  if (!config) return;
  try {
    const state = store.getState();
    const result = buildLivePreview({
      kind,
      args,
      config,
      cue,
      pinned,
      liveClock: state?.clock ?? null,
      integratedScreen: kind === "countdown" ? state?.graphics?.screen ?? null : null,
      existingMarks: {
        event: preview?.graphics?.event ?? state?.graphics?.event,
        university: preview?.graphics?.university ?? state?.graphics?.university,
      },
      serverNowOffset: store.getServerNowOffset(),
    });
    previewCue = result.cue;
    preview = result.preview;
    if (view === "live") get("preview-label").textContent = preview.label;
    schedulePreviewCleanup();
    liveDeck.refresh();
    postPreview();
  } catch (error) {
    notify(error.message, true);
  }
}

function triggerPreviewExit() {
  if (view === "live" && preview) {
    preview.syncClock = false;
    const now = Date.now();
    for (const g of Object.values(preview.graphics ?? {})) {
      g.start = Math.min(g.start, now - (g.style?.enter ?? 0) - 50);
      g.end = now;
    }
    get("preview-label").textContent = `${preview.label} — آزمون خروج`;
    schedulePreviewCleanup();
    postPreview();
  }
}

function drawDesign(spec) {
  try {
    const state = store.getState();
    const res = buildDesignPreview({
      spec,
      previousPreview: designPreview,
      liveClock: state?.clock ?? null,
      serverNowOffset: store.getServerNowOffset(),
    });
    get("preview-label").textContent = res.label;
    if (spec.exitTest) {
      if (res.needsSyncBeforeExit) {
        designPreview = res.preview;
        postPreview();
      }
      postPreviewExit(frame);
      return;
    }
    designPreview = res.preview;
    postPreview();
  } catch (error) {
    notify(error.message, true);
  }
}

const store = createStore({
  confirm,
  notify,
  onState({ state }) {
    if (preview?.syncClock) {
      const offset = store.getServerNowOffset();
      preview.clock = state.clock?.running
        ? { ...state.clock, deadline: state.clock.deadline - offset }
        : { remaining: state.clock?.remaining ?? 0 };
      if (preview.autoHideClock) {
        const clockGraphic = preview.graphics.countdown ?? preview.graphics.screen;
        if (clockGraphic) {
          clockGraphic.end = preview.clock.running ? preview.clock.deadline
            : preview.clock.remaining > 0 ? 0 : Date.now();
          schedulePreviewCleanup();
        }
      }
      if (!state.clock) preview.syncClock = false;
      postPreview();
    }
    updateStatus();
    syncClockTicker();
    syncProjectsUI();
  },
  onActiveConfigChanged({ activeConfig }) {
    countdown.syncFromConfig(activeConfig);
    liveDeck.build();
    const currentActiveId = store.getActiveProjectId();
    const projectSwitched = currentActiveId !== lastActiveProjectId;
    if (activeConfig && projectSwitched) {
      lastActiveProjectId = currentActiveId;
      if (activeConfig.presenter?.name?.trim()) {
        showPreview("lower", { mode: "presenter" }, activeConfig, "presenter", true);
      } else {
        clearLivePreview();
      }
    } else if (activeConfig && preview) {
      if (previewCue === "presenter" && activeConfig.presenter?.name?.trim()) {
        showPreview("lower", { mode: "presenter" }, activeConfig, "presenter", true);
      } else {
        preview.brand = activeConfig.brand;
        postPreview();
      }
    }
  },
  onDraftChanged() {
    showEditors();
    designer.refresh();
    if (view === "design") postPreview();
  },
  onSaveStateChanged() {
    updateSave();
    syncProjectsUI();
  },
  onConnectionChanged() {
    updateStatus();
  },
});

const designer = layoutEditor(frame, () => store.getDraft(), drawDesign, (source = "design") => store.markDirty(source));

const countdown = createCountdownController({
  confirm,
  notify,
  sendLive,
  sendCommand: (action, fields) => bus.send(action, fields),
  showPreview,
  onTimerChange: () => liveDeck.syncScreenTimer(),
});

const liveDeck = createLiveDeck({
  root: get("actions"),
  countdown,
  getState: () => store.getState(),
  getConfig: () => store.getActiveConfig(),
  getOnline: () => store.isOnline(),
  getServerNowOffset: () => store.getServerNowOffset(),
  getPreview: () => preview,
  getPreviewCue: () => previewCue,
  sendLive,
  sendCommand: (action, fields) => bus.send(action, fields),
  showPreview,
  confirm,
  notify,
});

const messages = messageDesk(get("message-desk"), {
  send(mode, message) { sendLive("message", { mode, message }); },
  preview(message) { showPreview("message", { message }, store.getActiveConfig(), "message"); },
  save(entries) { return store.saveActiveMessages(entries); },
  confirm,
  notify,
});

const projectsUI = createProjectsUI({
  onSelectEditing: (id) => store.selectEditingProject(id),
  onActivateProject: (id, opts) => store.activateProject(id, opts),
  onCreateProject: (payload) => store.createNewProject(payload),
  onRenameProject: (id, name) => store.renameProject(id, name),
  onDuplicateProject: (id) => store.duplicateProject(id),
  onArchiveProject: (id, archived) => store.archiveProject(id, archived),
  onDeleteProject: (id) => store.removeProject(id),
  onExportProject: (id, format) => {
    const link = el("a");
    link.href = exportProjectUrl(id, format);
    link.download = "";
    link.click();
  },
  onImportProject: (file) => store.importProjectFile(file),
  onSaveProfile: (payload) => store.saveAsProfile(payload),
  onDeleteProfile: (id) => store.removeProfile(id),
  confirm,
  notify,
});

const bus = connect(
  "control",
  (next) => store.handleSnapshot(next),
  (connected) => store.setOnline(connected),
  (message) => notify(message, true),
  (result) => store.handleAck(result),
);
store.bindBus(bus);

function sendLive(action, fields) {
  const id = bus.send(action, fields);
  if (id && !store.getState()?.overlays && (action === "show" || (action === "message" && fields.mode === "take"))) {
    notify("فرمان ثبت شد. منبع OBS هنوز وصل نیست. در Browser Source نشانی /overlay را بررسی کنید.", true);
  }
  return id;
}

function showEditors() {
  const draft = store.getDraft();
  if (!draft) return;
  makeEditors(get("editors"), draft, () => store.markDirty("setup"), notify, (kind = "lower", args = { mode: "presenter", index: 0 }) => {
    location.hash = "live";
    showPreview(kind, args, store.getDraft(), kind === "lower" ? "presenter" : "screen");
  });
}

function syncProjectsUI() {
  projectsUI.update({
    activeProjectId: store.getActiveProjectId(),
    editingProjectId: store.getEditingProjectId(),
    projects: store.getProjects(),
    profiles: store.getProfiles(),
    hasLiveOutput: store.hasLiveOutput(),
    busy: store.isSaving(),
  });
}

function chooseView(next) {
  if (!Object.hasOwn(views, next)) next = "live";
  view = next;
  document.body.dataset.view = next;
  for (const tab of document.querySelectorAll("[data-view].mode")) {
    if (tab.dataset.view === next) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  const [title, detail] = views[next];
  get("page-title").textContent = title;
  get("page-description").textContent = detail;
  get("preset-access").hidden = next === "setup";
  get("workspace").hidden = next === "setup";
  get("setup-panel").hidden = next !== "setup";
  get("live-panel").hidden = next !== "live";
  get("activity").hidden = next !== "live";
  get("design-panel").hidden = next !== "design";
  get("clear-preview").hidden = next !== "live";
  get("test-exit-preview").hidden = next !== "live";
  get("monitor-mode").textContent = next === "design" ? "بوم طراحی" : "خصوصی";
  if (next === "live") get("preview-label").textContent = preview?.label || "پیش‌نمایش پاک شده است.";
  if (next === "design") designPreview = null;
  designer.activate(next === "design");
  updatePreviewButtons();
  postPreview();
}

for (const tab of document.querySelectorAll(".mode")) {
  tab.addEventListener("click", () => { location.hash = tab.dataset.view; });
}
window.addEventListener("hashchange", () => chooseView(location.hash.slice(1)));
get("preset-access").addEventListener("click", () => { location.hash = "setup"; });

function updateStatus() {
  const online = store.isOnline();
  const state = store.getState();
  const activeConfig = store.getActiveConfig();
  const kindLabels = getKinds(activeConfig?.brand?.builtInBrand);

  const server = get("server-status");
  server.textContent = online ? "سرور متصل" : "در حال اتصال";
  server.classList.toggle("online", online);
  const overlay = online && state?.overlays > 0;
  get("overlay-status").textContent = overlay ? `خروجی متصل (${state.overlays.toLocaleString("fa-IR")})` : "خروجی متصل نیست";
  get("overlay-dot").classList.toggle("online", overlay);

  const graphics = Object.values(state?.graphics ?? {});
  const names = (graphics.some((g) => g.full) ? graphics.filter((g) => g.full || ["event", "university"].includes(g.kind)) : graphics)
    .map((g) => kindLabels[g.kind] || g.kind)
    .filter(Boolean);
  if (state?.live && !graphics.some((g) => g.full)) names.push("LIVE");
  get("active").textContent = online && state ? names.join("، ") || "شفاف" : "—";
  get("cue-status").textContent = online && names.length ? "روی خروجی" : "آماده‌سازی";
  get("cue-status").classList.toggle("on-air", online && names.length > 0);
  get("queued").textContent = online && state ? state.queued.map((kind) => kindLabels[kind] || kind).filter(Boolean).join("، ") || "خالی" : "—";
  get("clear").disabled = !online;
  get("live-badge").disabled = !online;
  get("live-badge").checked = !!state?.live;
  get("automation").disabled = !online || !state;
  setButtonLabel(get("automation"), state?.paused ? "ازسرگیری نمایش خودکار" : "توقف نمایش خودکار");
  liveDeck.refresh();
  updateSave();
}

function updateSave() {
  const online = store.isOnline();
  const state = store.getState();
  const draft = store.getDraft();
  const dirty = store.isDirty();
  const setupDirty = store.isSetupDirty();
  const outdated = store.isOutdated();
  const saving = store.isSaving();
  const editingActive = store.isEditingActive();

  const status = get("save-status");
  status.classList.toggle("dirty", dirty || outdated);
  status.textContent = outdated ? "پنل دیگری تنظیمات این پروژه را تغییر داده است." :
    saving ? "در حال ذخیره…" : dirty ? "تغییرات ذخیره نشده است." : draft ? "تنظیمات ذخیره‌شده فعال است." : "در انتظار تنظیمات سرور";

  get("save").disabled = !online || !dirty || saving || outdated;
  get("layout-save").disabled = get("save").disabled;
  setButtonLabel(get("layout-save"), setupDirty ? "اعمال چیدمان و تنظیمات" : "اعمال چیدمان پخش");
  get("layout-status").textContent = outdated ? "تنظیمات جدید در پنل دیگری ذخیره شده‌اند." :
    saving ? "در حال اعمال روی پروژه…" : dirty ? "پس از ذخیره در پخش بعدی اعمال می‌شود." : "چیدمان روی بوم خصوصی نمایش داده می‌شود.";
  get("inspector-controls").inert = saving;
  get("restore").disabled = !online || saving || !editingActive;
  get("restore").title = editingActive ? "" : "بازگردانی پیش‌فرض فقط برای پروژهٔ فعال در دسترس است.";
  get("export").disabled = !draft;
  get("reload-config").hidden = !outdated;
  get("editors").inert = saving;
  messages.refresh(state, store.getActiveConfig(), online, saving);
}

function syncClockTicker() {
  window.clearInterval(clockTicker);
  clockTicker = undefined;
  countdown.updateReadout();
  if (store.getState()?.clock?.running) {
    clockTicker = window.setInterval(() => countdown.updateReadout(), 250);
  }
}

function validateEditors() {
  const invalid = [...get("editors").querySelectorAll("input[type=number]")].some((input) => !input.value || !input.validity.valid);
  if (invalid) notify("مقدار عددی تنظیمات را بررسی کنید.", true);
  return !invalid;
}

frame.addEventListener("load", () => { postPreview(); designer.outline(); });
window.addEventListener("message", (event) => {
  if (event.origin === location.origin && event.source === frame.contentWindow &&
      (event.data?.type === "raya-preview-painted" || event.data?.type === "i2p-preview-painted")) {
    designer.outline();
  }
});

get("guides").addEventListener("click", () => {
  guides = !guides;
  get("guides").setAttribute("aria-pressed", String(guides));
  postPreview();
});
get("clear-preview").addEventListener("click", () => clearLivePreview());
get("test-exit-preview").addEventListener("click", triggerPreviewExit);
get("clear").addEventListener("click", () => bus.send("clear"));
get("automation").addEventListener("click", () => bus.send("schedule", { enabled: !!store.getState()?.paused }));
get("live-badge").addEventListener("change", (event) => bus.send("live", { enabled: event.target.checked }));
get("save").addEventListener("click", () => store.saveEditingProject({ validate: validateEditors }));
get("layout-save").addEventListener("click", () => store.saveEditingProject({ validate: validateEditors }));
get("reload-config").addEventListener("click", async () => {
  if (await confirm("بارگذاری آخرین تنظیمات", "تغییرات ذخیره‌نشدهٔ این پنل کنار گذاشته می‌شوند.")) {
    await store.reloadEditingProject();
  }
});
get("export").addEventListener("click", () => {
  const draft = store.getDraft();
  if (draft) download(draft, `raya-config-${store.getEditingProjectId() || "project"}.json`);
});
get("import").addEventListener("change", async (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file || !store.getDraft() || store.isSaving()) return;
  try {
    if (file.size > 1048576) throw Error("حجم فایل تنظیمات زیاد است.");
    const imported = JSON.parse(await file.text());
    if (imported?.version !== 1) throw Error("نسخهٔ فایل تنظیمات معتبر نیست.");
    if (await confirm("وارد کردن تنظیمات", "فایل انتخاب‌شده جای تنظیمات پروژهٔ در حال ویرایش را می‌گیرد.")) {
      await store.importIntoEditingProject(imported);
    }
  } catch (error) {
    notify(error.message, true);
  }
});
get("restore").addEventListener("click", async () => {
  if (await confirm("بازگرداندن پیش‌فرض‌ها", "تنظیمات پیش‌فرض جای تنظیمات فعلی را می‌گیرند.")) {
    await store.restoreActiveDefaults();
  }
});
get("shutdown").addEventListener("click", async () => {
  if (!await confirm("خاموش کردن برنامه", "اتصال پنل و خروجی OBS بسته می‌شود.")) return;
  bus.send("clear");
  try {
    await shutdownServer();
    notify("برنامه خاموش شد.");
  } catch (error) {
    notify(error.message, true);
  }
});

document.addEventListener("keydown", (event) => {
  const state = store.getState();
  const activeConfig = store.getActiveConfig();
  if (!state || !activeConfig || !store.isOnline() || event.repeat || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || confirmBox.open || get("projects-dialog")?.open) {
    return;
  }
  const key = event.key.toLowerCase();
  const configured = activeConfig.keys || {};
  const command = Object.hasOwn(configured, "clear") && configured.clear.toLowerCase() === key ? "clear" :
    Object.entries(configured).find(([_, shortcut]) => shortcut.toLowerCase() === key)?.[0];
  if (!command) return;
  if (command !== "clear" && (view !== "live" || event.target.closest?.("input,textarea,select,[contenteditable=true]"))) return;
  const control = command === "clear" ? get("clear") : get(`take-${command}`);
  if (!control?.disabled) {
    event.preventDefault();
    control?.click();
  }
});

chooseView(location.hash.slice(1));
updateStatus();

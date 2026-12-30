import { exportProjectUrl, shutdownServer, uploadAsset } from "../api.js";
import { createCountdownController } from "../countdown-card.js";
import { getKinds, makeEditors } from "../editors.js";
import { button, download, el, setButtonLabel } from "../form-primitives.js";
import { layoutEditor } from "../layout-editor.js";
import { createLiveDeck } from "../live-deck.js";
import { messageDesk } from "../message-desk.js";
import { buildDesignPreview, buildLivePreview, postPreviewExit, postPreviewOptions, postPreviewSnapshot, postQueryLayers, } from "../preview-model.js";
import { createProjectsUI } from "../projects-ui.js";
import { createStore } from "../store.js";
import { appThemes, icon } from "../studio-ui.js";
import { connect } from "../transport.js";
import { createAutoSaveController } from "./autosave.js";
import { createCommandPalette } from "./command-palette.js";
import { createContextMenu } from "./context-menu.js";
import { installDropzone } from "./dropzone.js";
import { getLocale, setLocale, subscribeLocale, t, toggleLocale } from "./i18n.js";
import { createShell } from "./shell.js";
import { installGlobalShortcuts } from "./shortcuts.js";
import { attachSplitter } from "./split-panes.js";
import { createDesktopBridge } from "./wails-bridge.js";
import { createWorkspaceStateStore, DEFAULT_SPLITS, normalizeViewHash } from "./workspace-state.js";
import { createGraphicsWorkspace } from "./workspaces/graphics.js";
import { createHomeWorkspace } from "./workspaces/home.js";
import { createLiveWorkspace } from "./workspaces/live.js";
import { createMediaWorkspace } from "./workspaces/media.js";
import { createStudioLayout } from "./studio-layout.js";
import { createOutputsWorkspace } from "./workspaces/outputs.js";
import { createProjectsWorkspace } from "./workspaces/projects.js";
import { createSettingsWorkspace } from "./workspaces/settings.js";
const get = (id) => document.getElementById(id);
for (const element of document.querySelectorAll("[data-icon]")) {
    const name = element.dataset.icon;
    if (name)
        element.prepend(icon(name));
}
const bridge = createDesktopBridge();
const workspaceState = createWorkspaceStateStore();
const contextMenu = createContextMenu();
const frame = get("preview");
const viewfinder = get("shared-viewfinder");
const liveMonitorSlot = get("live-monitor-slot");
const graphicsCanvasSlot = get("graphics-canvas-slot");
const designPlane = get("design-plane");
const confirmBox = get("confirm");
let confirmDecision = null;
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
function confirmDialog(title, detail) {
    if (confirmBox.open)
        return Promise.resolve(false);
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
    noticeTimer = window.setTimeout(() => {
        box.hidden = true;
    }, error ? 8500 : 3600);
}
let preview = null;
let designPreview = null;
let previewCue = "presenter";
let prepared = null;
let previewExpireTimer;
let clockTicker;
let view = "live";
let guides = workspaceState.get().previewGuides;
let lastActiveProjectId = "";
let editorsMounted = false;
let editorsDirtyRender = false;
let missingMediaCount = 0;
let driveWarning = false;
let appVersion = "0.19.2";
let lastHomeRenderSig = "";
let lastProjectsRenderSig = "";
const themeManager = window.__rayaTheme;
const appThemeButtons = [];
const appThemeContainer = get("app-theme-options");
const appThemeCycle = ["system", "light", "dark"];
if (appThemeContainer && themeManager) {
    for (const [id, theme] of Object.entries(appThemes)) {
        const tile = button("", () => {
            themeManager.setPreference(id);
            workspaceState.syncDesktopPrefs(bridge, themeManager.getPreference(), getLocale());
        }, "theme-option");
        tile.dataset.appThemeOption = id;
        const swatches = el("span", "", "theme-swatches");
        for (const color of theme.swatches) {
            const sw = el("i");
            sw.style.background = color;
            swatches.append(sw);
        }
        const sample = el("span", "", "appearance-sample");
        sample.setAttribute("aria-hidden", "true");
        sample.append(el("i"), el("i"), el("i"));
        tile.append(sample, swatches, el("span", t(id === "light" ? "theme.light" : id === "dark" ? "theme.dark" : "theme.system")));
        appThemeContainer.append(tile);
        appThemeButtons.push(tile);
    }
}
function getThemeIconAndTitle(pref = themeManager?.getPreference() || "system") {
    const iconName = pref === "light" ? "sun" : pref === "dark" ? "moon" : "system";
    const label = t(pref === "light" ? "theme.light" : pref === "dark" ? "theme.dark" : "theme.system");
    return { iconName, title: `${t("title.theme")}: ${label}` };
}
function syncAppThemeUI(pref = themeManager?.getPreference() || "system") {
    for (const tile of appThemeButtons) {
        const opt = tile.dataset.appThemeOption;
        tile.setAttribute("aria-pressed", String(opt === pref));
        const lbl = tile.querySelector("span:last-child");
        if (lbl)
            lbl.textContent = t(opt === "light" ? "theme.light" : opt === "dark" ? "theme.dark" : "theme.system");
    }
    updateStatus();
}
themeManager?.subscribe((pref) => syncAppThemeUI(pref));
function isPreviewVisible() {
    return (view === "live" || view === "graphics") && !document.hidden;
}
function applyPreviewOptions(extra) {
    const ws = workspaceState.get();
    const pauseAmbient = extra?.pauseAmbient ?? (!isPreviewVisible() || !document.hasFocus());
    const payload = {
        guides: extra?.guides ?? guides,
        background: extra?.background ?? (view === "graphics" ? ws.previewBackground : "simulated"),
        safeArea: extra?.safeArea ?? (view === "graphics" ? ws.previewSafeArea : guides),
        crosshair: extra?.crosshair ?? (view === "graphics" && guides),
        pauseAmbient,
    };
    viewfinder.classList.toggle("is-checker", view === "graphics" && payload.background === "checker");
    postPreviewOptions(frame, payload);
}
function postPreview() {
    const selection = view === "graphics" ? designPreview : view === "live" ? preview : undefined;
    const brand = view === "graphics"
        ? store.getDraft()?.brand ?? store.getActiveConfig()?.brand
        : preview?.brand ?? store.getActiveConfig()?.brand ?? store.getState()?.brand;
    postPreviewSnapshot(frame, brand, selection, guides);
    applyPreviewOptions();
}
function updatePreviewButtons() {
    const hasLivePreview = !!preview && Object.values(preview.graphics ?? {}).some((g) => !g.end || Date.now() < g.end + (g.style?.exit ?? 0));
    const exitBtn = get("test-exit-preview");
    if (exitBtn)
        exitBtn.disabled = !hasLivePreview;
    const clearBtn = get("clear-preview");
    if (clearBtn)
        clearBtn.disabled = !preview;
}
function schedulePreviewCleanup() {
    window.clearTimeout(previewExpireTimer);
    updatePreviewButtons();
    if (!preview)
        return;
    const graphics = Object.values(preview.graphics ?? {});
    if (!graphics.length || graphics.some((g) => !g.end))
        return;
    const maxFinish = Math.max(...graphics.map((g) => (g.end ?? 0) + (g.style?.exit ?? 0)));
    previewExpireTimer = window.setTimeout(() => {
        if (!preview)
            return;
        const stillActive = Object.values(preview.graphics ?? {}).some((g) => !g.end || Date.now() < g.end + (g.style?.exit ?? 0));
        if (!stillActive) {
            preview = null;
            previewCue = "";
            if (view === "live")
                get("preview-label").textContent = t("live.previewEnded");
            updatePreviewButtons();
            liveDeck.refresh();
        }
    }, Math.max(0, maxFinish - Date.now()) + 40);
}
function clearLivePreview(label = t("live.previewCleared")) {
    window.clearTimeout(previewExpireTimer);
    preview = null;
    previewCue = "";
    if (view === "live")
        get("preview-label").textContent = label;
    updatePreviewButtons();
    liveDeck.refresh();
    postPreview();
}
function showPreview(kind, args = {}, config = store.getActiveConfig(), cue = kind, pinned = false) {
    if (!config)
        return;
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
        prepared = config === store.getActiveConfig() ? { cue, args, config } : null;
        previewCue = result.cue;
        preview = result.preview;
        if (view === "live")
            get("preview-label").textContent = preview.label;
        schedulePreviewCleanup();
        liveDeck.refresh();
        postPreview();
    }
    catch (error) {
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
        get("preview-label").textContent = `${preview.label} — ${t("live.previewExitSuffix")}`;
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
    }
    catch (error) {
        notify(error.message, true);
    }
}
const store = createStore({
    confirm: confirmDialog,
    notify,
    onState({ state }) {
        if (preview?.syncClock) {
            const offset = store.getServerNowOffset();
            preview.clock = state.clock?.running
                ? { ...state.clock, deadline: (state.clock.deadline ?? 0) - offset }
                : { remaining: state.clock?.remaining ?? 0 };
            if (preview.autoHideClock) {
                const clockGraphic = preview.graphics.countdown ?? preview.graphics.screen;
                if (clockGraphic) {
                    clockGraphic.end = preview.clock.running
                        ? preview.clock.deadline
                        : (preview.clock.remaining ?? 0) > 0
                            ? 0
                            : Date.now();
                    schedulePreviewCleanup();
                }
            }
            if (!state.clock)
                preview.syncClock = false;
            if (isPreviewVisible())
                postPreview();
        }
        updateStatus();
        syncClockTicker();
        syncProjectsUI();
        const listSig = `${store.getActiveProjectId()}|${store.getEditingProjectId()}|${store.hasLiveOutput()}|${state.overlays}|${store.getProjects().length}|${store.getProfiles().length}|${store.getProjects().map((p) => `${p.id}:${p.configVersion ?? 0}:${p.name}:${p.archived ? 1 : 0}`).join(",")}`;
        if (view === "home" && listSig !== lastHomeRenderSig) {
            lastHomeRenderSig = listSig;
            homeWs.render();
        }
        if (view === "projects" && listSig !== lastProjectsRenderSig) {
            lastProjectsRenderSig = listSig;
            projectsWs.render();
        }
    },
    onActiveConfigChanged({ activeConfig }) {
        countdown.syncFromConfig(activeConfig);
        liveDeck.build();
        const currentActiveId = store.getActiveProjectId();
        const projectSwitched = currentActiveId !== lastActiveProjectId;
        if (activeConfig && projectSwitched) {
            lastActiveProjectId = currentActiveId;
            workspaceState.pushRecentProject(currentActiveId);
            if (activeConfig.presenter?.name?.trim()) {
                showPreview("lower", { mode: "presenter" }, activeConfig, "presenter", true);
            }
            else {
                clearLivePreview();
            }
        }
        else if (activeConfig && preview) {
            if (previewCue === "presenter" && activeConfig.presenter?.name?.trim()) {
                showPreview("lower", { mode: "presenter" }, activeConfig, "presenter", true);
            }
            else {
                preview.brand = activeConfig.brand;
                if (isPreviewVisible())
                    postPreview();
            }
        }
        if (view === "media")
            void mediaWs.refresh();
    },
    onDraftChanged() {
        if (settingsWs.isBroadcastTabActive()) {
            mountEditorsNow();
        }
        else {
            editorsDirtyRender = true;
        }
        designer.refresh();
        graphicsWs.refreshLayerCatalog();
        if (view === "graphics")
            postPreview();
        checkRecoveryBanner();
    },
    onSaveStateChanged() {
        if (!store.isDirty())
            autoSave.clearRecovery(store.getEditingProjectId());
        updateSave();
        syncProjectsUI();
    },
    onConnectionChanged() {
        updateStatus();
    },
});
function validateEditors() {
    if (!editorsMounted)
        return true;
    const invalid = Array.from(get("editors").querySelectorAll("input[type=number]"))
        .some((input) => !input.value || !input.validity.valid);
    if (invalid)
        notify(t("error.invalidNumber"), true);
    return !invalid;
}
const autoSave = createAutoSaveController({
    store,
    getMode: () => workspaceState.get().autoSaveMode,
    getDebounceMs: () => workspaceState.get().autoSaveDebounceMs,
    validate: validateEditors,
});
const originalMarkDirty = store.markDirty.bind(store);
function markDirtyWithAutoSave(source = "setup") {
    originalMarkDirty(source);
    const draft = store.getDraft();
    if (draft) {
        autoSave.schedule(store.getEditingProjectId(), store.getActiveConfigVersion(), draft);
    }
}
const designer = layoutEditor(frame, () => store.getDraft(), drawDesign, (source = "design") => markDirtyWithAutoSave(source));
let bus;
function sendLive(action, fields = {}) {
    const id = bus.send(action, fields);
    if (id && !store.getState()?.overlays && (action === "show" || (action === "message" && fields.mode === "take"))) {
        notify(t("live.obsNotConnected"), true);
    }
    return id;
}
const countdown = createCountdownController({
    confirm: confirmDialog,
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
    getPrepared: () => prepared,
    sendLive,
    sendCommand: (action, fields) => bus.send(action, fields),
    showPreview,
    onOpenResults: () => {
        navigate("settings");
        settingsWs.openContentSection("results");
    },
    confirm: confirmDialog,
    notify,
});
const messages = messageDesk(get("message-desk"), {
    send(mode, message) { sendLive("message", { mode, message }); },
    preview(message) { showPreview("message", { message }, store.getActiveConfig(), "message"); },
    save(entries) { return store.saveActiveMessages(entries); },
    confirm: confirmDialog,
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
    confirm: confirmDialog,
    notify,
});
function mountEditorsNow() {
    const draft = store.getDraft();
    if (!draft)
        return;
    editorsMounted = true;
    editorsDirtyRender = false;
    makeEditors(get("editors"), draft, () => markDirtyWithAutoSave("setup"), notify, (kind = "lower", args = { mode: "presenter", index: 0 }) => {
        navigate("live");
        showPreview(kind, args, store.getDraft(), kind === "lower" ? "presenter" : "screen");
    });
}
const msgDeskEl = get("message-desk");
msgDeskEl.open = workspaceState.get().messageDeskOpen;
msgDeskEl.addEventListener("toggle", () => {
    workspaceState.update({ messageDeskOpen: msgDeskEl.open });
});
const homeWs = createHomeWorkspace({
    root: get("view-home"),
    store,
    bridge,
    onNavigate: (v) => navigate(v),
    onNewProject: () => navigate("projects"),
    onOpenContent: () => {
        navigate("settings");
        settingsWs.openContentSection();
    },
    onOpenResults: () => {
        navigate("settings");
        settingsWs.openContentSection("results");
    },
    onOpenOverlay: () => void bridge.openExternalURL(`${bridge.getServerBaseUrl()}/overlay`),
    onSelectProject: async (id) => {
        const ok = await store.selectEditingProject(id);
        if (ok)
            navigate("live");
    },
    notify,
});
const liveWs = createLiveWorkspace({
    onHideKind: (kind) => {
        if (kind === "live")
            bus.send("live", { enabled: false });
        else
            bus.send("hide", { kind });
    },
    onTriggerCueKey: (cmd) => {
        const btn = document.getElementById(cmd === "clear" ? "clear" : `take-${cmd}`);
        if (btn && !btn.disabled)
            btn.click();
    },
    onOpenContent: () => {
        navigate("settings");
        settingsWs.openContentSection();
    },
    onOpenGraphics: () => navigate("graphics"),
    onFilterCategory: (cat) => {
        liveDeck.setCategory?.(cat);
        if (cat === "messages")
            msgDeskEl.open = true;
        get("live-panel").querySelector(".split-pane-scroll")?.scrollTo(0, 0);
    },
});
const graphicsWs = createGraphicsWorkspace({
    layersListEl: get("layers-list"),
    designer,
    getDraft: () => store.getDraft(),
    getInitialBackground: () => {
        const bg = workspaceState.get().previewBackground;
        return bg === "checker" || bg === "black" ? bg : "simulated";
    },
    getInitialSafeArea: () => workspaceState.get().previewSafeArea,
    onBackgroundChange: (bg) => {
        workspaceState.update({ previewBackground: bg });
        applyPreviewOptions({ background: bg });
    },
    onSafeAreaToggle: (enabled) => {
        workspaceState.update({ previewSafeArea: enabled });
        applyPreviewOptions({ safeArea: enabled });
    },
    onApplyPreviewOptions: (opts) => applyPreviewOptions(opts),
    onEditContent: (sectionId) => {
        navigate("settings");
        settingsWs.openContentSection(sectionId);
    },
});
const projectsWs = createProjectsWorkspace({
    root: get("view-projects"),
    store,
    bridge,
    confirm: confirmDialog,
    notify,
    showContextMenu: (x, y, items) => contextMenu.show(x, y, items),
    onEditInGraphics: async (id) => {
        const ok = await store.selectEditingProject(id);
        if (ok)
            navigate("graphics");
    },
    onEditContent: async (id) => {
        const ok = await store.selectEditingProject(id);
        if (ok) {
            navigate("settings");
            settingsWs.openContentSection();
        }
    },
});
const mediaWs = createMediaWorkspace({
    root: get("view-media"),
    store,
    bridge,
    workspaceState,
    notify,
    confirm: confirmDialog,
    showContextMenu: (x, y, items) => contextMenu.show(x, y, items),
    onMissingCountChange: (count) => {
        missingMediaCount = count;
        updateStatus();
    },
    onAssignLogo: (slot, assetValue) => {
        const draft = store.getDraft();
        if (!draft)
            return;
        if (slot === "primary") {
            draft.brand.logo = assetValue;
            draft.brand.logoVariant = assetValue ? "custom" : "full";
        }
        else {
            draft.brand.universityLogo = assetValue;
        }
        markDirtyWithAutoSave("setup");
        if (settingsWs.isBroadcastTabActive() && editorsMounted)
            mountEditorsNow();
        else
            editorsDirtyRender = true;
        notify(t("media.logoAssigned"));
    },
});
const studioLayout = createStudioLayout(workspaceState, () => store.isOnline() ? store.getState() : null, () => store.getServerNowOffset());
const outputsWs = createOutputsWorkspace({
    paintMonitor: (target, source) => {
        if (source === "overlay")
            studioLayout.paint(target);
        else
            postPreviewSnapshot(target, preview?.brand ?? store.getActiveConfig()?.brand, preview, false);
    },
    root: get("view-outputs"),
    bridge,
    workspaceState,
    notify,
});
async function handleShutdown() {
    if (!(await confirmDialog(t("settings.shutdownConfirmTitle"), t("settings.shutdownConfirmBody"))))
        return;
    bus.send("clear");
    try {
        await shutdownServer();
        notify(t("settings.shutdownDone"));
    }
    catch (error) {
        notify(error.message, true);
    }
}
async function handleQuitRequest() {
    if (store.hasLiveOutput()) {
        const ok = await confirmDialog(t("confirm.quitTitle"), t("confirm.quitBody"));
        if (!ok)
            return;
    }
    await bridge.requestQuit(true);
}
const settingsWs = createSettingsWorkspace({
    root: get("view-settings"),
    navEl: get("settings-nav"),
    bodyEl: get("settings-content"),
    bridge,
    themeManager,
    workspaceState,
    onMountBroadcastEditors: () => {
        if (!editorsMounted || editorsDirtyRender)
            mountEditorsNow();
    },
    onShutdown: () => void handleShutdown(),
    onLocaleOrThemeChanged: () => {
        workspaceState.syncDesktopPrefs(bridge, themeManager?.getPreference() ?? "system", getLocale());
        updateStatus();
    },
    notify,
});
const shell = createShell({
    bridge,
    onNavigate: (dest) => navigate(dest),
    onOpenPalette: () => palette.toggle(),
    onToggleRail: () => {
        const next = !workspaceState.get().railCollapsed;
        workspaceState.update({ railCollapsed: next });
        shell.setRailCollapsed(next);
        workspaceState.syncDesktopPrefs(bridge, themeManager?.getPreference() ?? "system", getLocale());
        designer.outline();
    },
    onCycleTheme: () => {
        if (!themeManager)
            return;
        const current = themeManager.getPreference();
        const next = appThemeCycle[(appThemeCycle.indexOf(current) + 1) % appThemeCycle.length] ?? "system";
        themeManager.setPreference(next);
        workspaceState.syncDesktopPrefs(bridge, next, getLocale());
    },
    onToggleLocale: () => {
        const next = toggleLocale();
        workspaceState.syncDesktopPrefs(bridge, themeManager?.getPreference() ?? "system", next);
    },
    onOpenProjects: () => projectsUI.open(),
    onHideAll: () => bus.send("clear"),
    onQuit: () => void handleQuitRequest(),
});
shell.setRailCollapsed(workspaceState.get().railCollapsed);
const applySplitVars = () => {
    const sp = workspaceState.get().splits;
    document.documentElement.style.setProperty("--live-desk-w", `${sp.liveDeskWidth}px`);
    document.documentElement.style.setProperty("--gfx-layers-w", `${sp.graphicsLayersWidth}px`);
    document.documentElement.style.setProperty("--gfx-inspector-w", `${sp.graphicsInspectorWidth}px`);
    document.documentElement.style.setProperty("--media-inspector-w", `${sp.mediaInspectorWidth}px`);
};
applySplitVars();
attachSplitter({
    handle: get("split-live"),
    min: 340,
    max: 760,
    defaultSize: DEFAULT_SPLITS.liveDeskWidth,
    side: "end",
    getSize: () => workspaceState.get().splits.liveDeskWidth,
    setSize: (px) => document.documentElement.style.setProperty("--live-desk-w", `${px}px`),
    onCommit: (px) => { workspaceState.updateSplits({ liveDeskWidth: px }); designer.outline(); },
});
attachSplitter({
    handle: get("split-gfx-layers"),
    min: 185,
    max: 400,
    defaultSize: DEFAULT_SPLITS.graphicsLayersWidth,
    side: "start",
    getSize: () => workspaceState.get().splits.graphicsLayersWidth,
    setSize: (px) => document.documentElement.style.setProperty("--gfx-layers-w", `${px}px`),
    onCommit: (px) => { workspaceState.updateSplits({ graphicsLayersWidth: px }); designer.outline(); },
});
attachSplitter({
    handle: get("split-gfx-inspector"),
    min: 250,
    max: 460,
    defaultSize: DEFAULT_SPLITS.graphicsInspectorWidth,
    side: "end",
    getSize: () => workspaceState.get().splits.graphicsInspectorWidth,
    setSize: (px) => document.documentElement.style.setProperty("--gfx-inspector-w", `${px}px`),
    onCommit: (px) => { workspaceState.updateSplits({ graphicsInspectorWidth: px }); designer.outline(); },
});
function buildPaletteCommands() {
    const cmds = [
        { id: "nav-home", group: t("palette.grpNav"), label: t("nav.home"), shortcut: "Ctrl+1", iconName: "home", run: () => navigate("home") },
        { id: "nav-live", group: t("palette.grpNav"), label: t("nav.live"), shortcut: "Ctrl+2", iconName: "live", run: () => navigate("live") },
        { id: "nav-graphics", group: t("palette.grpNav"), label: t("nav.graphics"), shortcut: "Ctrl+3", iconName: "design", run: () => navigate("graphics") },
        { id: "nav-projects", group: t("palette.grpNav"), label: t("nav.projects"), shortcut: "Ctrl+4", iconName: "folder", run: () => navigate("projects") },
        { id: "nav-media", group: t("palette.grpNav"), label: t("nav.media"), shortcut: "Ctrl+5", iconName: "image", run: () => navigate("media") },
        { id: "nav-outputs", group: t("palette.grpNav"), label: t("nav.outputs"), shortcut: "Ctrl+6", iconName: "monitor", run: () => navigate("outputs") },
        { id: "nav-settings", group: t("palette.grpNav"), label: t("nav.settings"), shortcut: "Ctrl+7", iconName: "setup", run: () => navigate("settings") },
        {
            id: "live-clear",
            group: t("palette.grpLive"),
            label: t("title.hideAll"),
            shortcut: "Ctrl+Shift+Backspace",
            iconName: "stop",
            danger: true,
            run: () => { bus.send("clear"); },
        },
        {
            id: "live-guides",
            group: t("palette.grpLive"),
            label: t("palette.toggleGuides"),
            iconName: "frame",
            run: () => get("guides").click(),
        },
        {
            id: "live-logos",
            group: t("palette.grpLive"),
            label: t("palette.toggleLogos"),
            iconName: "stack",
            run: () => {
                navigate("live");
                document.getElementById("take-logos")?.click();
            },
        },
        {
            id: "nav-edit-content",
            group: t("palette.grpNav"),
            label: t("palette.editContent"),
            iconName: "edit",
            run: () => {
                navigate("settings");
                settingsWs.openContentSection();
            },
        },
        {
            id: "nav-results",
            group: t("palette.grpNav"),
            label: t("palette.openResults"),
            iconName: "layers",
            run: () => {
                navigate("settings");
                settingsWs.openContentSection("results");
            },
        },
        {
            id: "live-save",
            group: t("palette.grpSystem"),
            label: t("common.save"),
            shortcut: "Ctrl+S",
            iconName: "check",
            run: () => void store.saveEditingProject({ validate: validateEditors }),
        },
        {
            id: "sys-rail",
            group: t("palette.grpAppearance"),
            label: t("palette.toggleRail"),
            shortcut: "Ctrl+B",
            iconName: "sidebar",
            run: () => {
                const next = !workspaceState.get().railCollapsed;
                workspaceState.update({ railCollapsed: next });
                shell.setRailCollapsed(next);
            },
        },
        {
            id: "sys-lang",
            group: t("palette.grpAppearance"),
            label: t("palette.switchLang"),
            iconName: "globe",
            run: () => {
                const next = toggleLocale();
                workspaceState.syncDesktopPrefs(bridge, themeManager?.getPreference() ?? "system", next);
            },
        },
        { id: "theme-dark", group: t("palette.grpAppearance"), label: `${t("settings.appTheme")}: ${t("theme.dark")}`, iconName: "moon", run: () => { themeManager?.setPreference("dark"); } },
        { id: "theme-light", group: t("palette.grpAppearance"), label: `${t("settings.appTheme")}: ${t("theme.light")}`, iconName: "sun", run: () => { themeManager?.setPreference("light"); } },
        { id: "theme-system", group: t("palette.grpAppearance"), label: `${t("settings.appTheme")}: ${t("theme.system")}`, iconName: "system", run: () => { themeManager?.setPreference("system"); } },
        {
            id: "sys-overlay",
            group: t("palette.grpSystem"),
            label: t("palette.openOverlay"),
            iconName: "external",
            run: () => void bridge.openExternalURL(`${bridge.getServerBaseUrl()}/overlay`),
        },
    ];
    if (bridge.isDesktop) {
        cmds.push({
            id: "sys-diag",
            group: t("palette.grpSystem"),
            label: t("palette.exportDiag"),
            iconName: "terminal",
            run: async () => {
                try {
                    const out = await bridge.exportDiagnosticsZIP();
                    if (out)
                        notify(out);
                }
                catch (err) {
                    notify(err.message, true);
                }
            },
        });
    }
    for (const proj of store.getProjects().filter((p) => !p.archived)) {
        cmds.push({
            id: `proj-edit-${proj.id}`,
            group: t("palette.grpProjects"),
            label: `${t("projects.editLayout")}: ${proj.name}`,
            iconName: "folder",
            run: async () => {
                if (await store.selectEditingProject(proj.id))
                    navigate("graphics");
            },
        });
    }
    return cmds;
}
const palette = createCommandPalette(buildPaletteCommands, (id) => workspaceState.pushRecentCommand(id));
const viewEls = {
    home: get("view-home"),
    live: get("view-live"),
    graphics: get("view-graphics"),
    projects: get("view-projects"),
    media: get("view-media"),
    outputs: get("view-outputs"),
    settings: get("view-settings"),
};
function navigate(next, syncHash = true) {
    if (view === "outputs" && next !== "outputs")
        outputsWs.deactivate();
    view = next;
    document.body.dataset.view = next === "graphics" ? "design" : next === "settings" ? "setup" : next;
    workspaceState.update({ activeView: next });
    shell.setActiveView(next);
    if (syncHash && location.hash !== `#${next}`) {
        history.replaceState(null, "", `#${next}`);
    }
    for (const [id, elNode] of Object.entries(viewEls)) {
        elNode.hidden = id !== next;
    }
    studioLayout.resize();
    if (next === "live") {
        if (viewfinder.parentElement !== liveMonitorSlot)
            liveMonitorSlot.append(viewfinder);
        designPlane.hidden = true;
        designer.activate(false);
        get("monitor-mode").textContent = t("live.previewPrivate");
        get("preview-label").textContent = preview?.label || t("live.previewCleared");
        get("clear-preview").hidden = false;
        get("test-exit-preview").hidden = false;
        liveWs.relocalize();
        postPreview();
    }
    else if (next === "graphics") {
        if (viewfinder.parentElement !== graphicsCanvasSlot)
            graphicsCanvasSlot.append(viewfinder);
        designPreview = null;
        get("monitor-mode").textContent = t("graphics.canvasMode");
        get("clear-preview").hidden = true;
        get("test-exit-preview").hidden = true;
        designer.activate(true);
        graphicsWs.activate();
        postPreview();
        postQueryLayers(frame);
    }
    else {
        designer.activate(false);
        applyPreviewOptions({ pauseAmbient: true });
        if (next === "home")
            homeWs.activate();
        if (next === "projects")
            projectsWs.activate();
        if (next === "media")
            mediaWs.activate();
        if (next === "outputs")
            outputsWs.activate();
        if (next === "settings")
            settingsWs.activate();
    }
    updatePreviewButtons();
}
window.addEventListener("hashchange", () => navigate(normalizeViewHash(location.hash), false));
document.addEventListener("visibilitychange", () => applyPreviewOptions());
window.addEventListener("focus", () => applyPreviewOptions());
window.addEventListener("blur", () => applyPreviewOptions({ pauseAmbient: true }));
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
function updateStatus() {
    const online = store.isOnline();
    const state = store.getState();
    const activeConfig = store.getActiveConfig();
    const kindLabels = getKinds(activeConfig?.brand?.builtInBrand);
    const graphics = Object.values(state?.graphics ?? {});
    const names = (graphics.some((g) => g.full) ? graphics.filter((g) => g.full || ["event", "university"].includes(g.kind)) : graphics)
        .map((g) => g.full && g.heading ? g.heading : kindLabels[g.kind] || g.kind)
        .filter(Boolean);
    if (state?.live && !graphics.some((g) => g.full))
        names.push("LIVE");
    const pgmLabel = online && state ? names.join("، ") || t("status.transparent") : t("common.none");
    const onAir = online && names.length > 0;
    studioLayout.refresh();
    if (view === "outputs")
        outputsWs.refresh();
    get("active").title = pgmLabel;
    get("active").textContent = pgmLabel;
    get("cue-status").textContent = onAir ? t("live.cueOnAir") : t("live.cueReady");
    get("cue-status").classList.toggle("on-air", onAir);
    get("queued").textContent = online && state
        ? state.queued.map((kind) => kindLabels[kind] || kind).filter(Boolean).join("، ") || t("live.queueEmpty")
        : t("common.none");
    get("clear").disabled = !online;
    get("live-badge").disabled = !online;
    get("live-badge").checked = !!state?.live;
    get("automation").disabled = !online || !state;
    setButtonLabel(get("automation"), state?.paused ? t("live.resumeAuto") : t("live.pauseAuto"));
    const themeMeta = getThemeIconAndTitle();
    shell.setLiveIndicator(onAir);
    shell.updateTitlebarStatus({ online, onAir, themeIcon: themeMeta.iconName, themeTitle: themeMeta.title });
    const saveState = store.isOutdated()
        ? "conflict"
        : store.isSaving()
            ? "saving"
            : store.isDirty()
                ? "dirty"
                : "saved";
    const host = bridge.getServerBaseUrl().replace(/^https?:\/\//i, "");
    shell.updateStatusbar({
        host,
        online,
        overlays: state?.overlays ?? 0,
        saveState,
        pgmLabel,
        version: appVersion,
        missingMediaCount,
        driveWarning,
    });
    liveDeck.refresh();
    liveWs.updateStatus(state, activeConfig, online);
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
    status.textContent = outdated
        ? t("graphics.statusConflict")
        : saving
            ? t("status.saving")
            : dirty
                ? t("status.dirty")
                : draft
                    ? t("status.saved")
                    : t("status.serverConnecting");
    get("save").disabled = !online || !dirty || saving || outdated;
    get("layout-save").disabled = get("save").disabled;
    setButtonLabel(get("layout-save"), setupDirty ? t("graphics.applyBoth") : t("graphics.applyLayout"));
    get("layout-status").textContent = outdated
        ? t("graphics.statusConflict")
        : saving
            ? t("graphics.statusSaving")
            : dirty
                ? t("graphics.statusDirty")
                : t("graphics.statusClean");
    get("inspector-controls").inert = saving;
    get("restore").disabled = !online || saving || !editingActive;
    get("export").disabled = !draft;
    get("reload-config").hidden = !outdated;
    get("editors").inert = saving;
    messages.refresh(state, store.getActiveConfig(), online, saving);
}
function syncClockTicker() {
    countdown.updateReadout();
    const running = Boolean(store.getState()?.clock?.running);
    if (running && !clockTicker) {
        clockTicker = window.setInterval(() => countdown.updateReadout(), 250);
    }
    else if (!running && clockTicker) {
        window.clearInterval(clockTicker);
        clockTicker = undefined;
    }
}
let dismissedRecoveryFor = "";
function checkRecoveryBanner() {
    const banner = document.getElementById("recovery-banner");
    const textEl = document.getElementById("recovery-banner-text");
    if (!banner || !textEl)
        return;
    const projectId = store.getEditingProjectId();
    if (!projectId || dismissedRecoveryFor === projectId || store.isDirty()) {
        banner.hidden = true;
        return;
    }
    const rec = autoSave.readRecovery(projectId);
    if (!rec?.config) {
        banner.hidden = true;
        return;
    }
    const projName = store.getProjects().find((p) => p.id === projectId)?.name || projectId;
    textEl.textContent = t("recovery.banner", { name: projName });
    const discBtn = document.getElementById("recovery-discard");
    const restBtn = document.getElementById("recovery-restore");
    if (discBtn)
        discBtn.textContent = t("recovery.discard");
    if (restBtn)
        restBtn.textContent = t("recovery.restore");
    banner.hidden = false;
}
document.getElementById("recovery-restore")?.addEventListener("click", () => {
    const projectId = store.getEditingProjectId();
    const rec = autoSave.readRecovery(projectId);
    if (!rec?.config) {
        checkRecoveryBanner();
        return;
    }
    if (store.restoreRecoveredDraft?.(rec.config)) {
        notify(t("recovery.restored"));
    }
    dismissedRecoveryFor = projectId;
    checkRecoveryBanner();
});
document.getElementById("recovery-discard")?.addEventListener("click", () => {
    const projectId = store.getEditingProjectId();
    autoSave.clearRecovery(projectId);
    dismissedRecoveryFor = projectId;
    checkRecoveryBanner();
});
frame.addEventListener("load", () => {
    postPreview();
    designer.outline();
    if (view === "graphics")
        postQueryLayers(frame);
});
window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow)
        return;
    const data = event.data;
    if (data?.type === "raya-preview-painted" || data?.type === "i2p-preview-painted" || data?.type === "raya-layers") {
        designer.outline();
        if (Array.isArray(data.layers)) {
            graphicsWs.updatePaintedLayers(data.layers, data.state ?? null);
        }
    }
});
get("guides").addEventListener("click", () => {
    guides = !guides;
    workspaceState.update({ previewGuides: guides });
    get("guides").setAttribute("aria-pressed", String(guides));
    postPreview();
});
get("clear-preview").addEventListener("click", () => clearLivePreview());
get("test-exit-preview").addEventListener("click", triggerPreviewExit);
get("automation").addEventListener("click", () => bus.send("schedule", { enabled: !!store.getState()?.paused }));
get("live-badge").addEventListener("change", (event) => {
    bus.send("live", { enabled: event.target.checked });
});
get("save").addEventListener("click", () => void store.saveEditingProject({ validate: validateEditors }));
get("layout-save").addEventListener("click", () => void store.saveEditingProject({ validate: validateEditors }));
get("reload-config").addEventListener("click", async () => {
    if (await confirmDialog(t("confirm.reloadTitle"), t("confirm.reloadBody"))) {
        await store.reloadEditingProject();
    }
});
get("export").addEventListener("click", () => {
    const draft = store.getDraft();
    if (draft)
        download(draft, `raya-config-${store.getEditingProjectId() || "project"}.json`);
});
get("import").addEventListener("change", async (event) => {
    const inputEl = event.target;
    const file = inputEl.files?.[0];
    inputEl.value = "";
    if (!file || !store.getDraft() || store.isSaving())
        return;
    try {
        if (file.size > 1048576)
            throw Error(t("error.configTooLarge"));
        const imported = JSON.parse(await file.text());
        if (imported?.version !== 1)
            throw Error(t("error.configVersion"));
        if (await confirmDialog(t("confirm.importTitle"), t("confirm.importBody"))) {
            await store.importIntoEditingProject(imported);
        }
    }
    catch (error) {
        notify(error.message, true);
    }
});
get("restore").addEventListener("click", async () => {
    if (await confirmDialog(t("confirm.restoreTitle"), t("confirm.restoreBody"))) {
        await store.restoreActiveDefaults();
    }
});
installDropzone(bridge, {
    async onBrowserFiles(files) {
        for (const file of files) {
            if (/\.(json|zip)$/i.test(file.name)) {
                await store.importProjectFile(file);
                if (view === "projects")
                    projectsWs.render();
            }
            else {
                try {
                    await uploadAsset(file);
                    notify(t("media.uploaded", { name: file.name }));
                }
                catch (err) {
                    notify(err.message, true);
                }
            }
        }
        if (view === "media")
            void mediaWs.refresh();
    },
    async onDesktopPaths(paths) {
        try {
            const res = await bridge.importPaths(paths, true);
            if (!res)
                return;
            const mediaCount = (res.importedAssets?.length ?? 0) + (res.linkedMedia?.length ?? 0);
            if (mediaCount > 0)
                notify(t("media.linkedOk", { count: mediaCount }));
            if (res.projectBundles?.length) {
                let importedCount = 0;
                for (const bundlePath of res.projectBundles) {
                    try {
                        const imported = await bridge.importProjectFromPath(bundlePath);
                        if (imported) {
                            store.adoptImportedProject?.(imported);
                            importedCount++;
                        }
                    }
                    catch (err) {
                        notify(err.message, true);
                    }
                }
                if (importedCount > 0) {
                    notify(t("projects.bundleImported"));
                    if (view === "projects")
                        projectsWs.render();
                    if (view === "home")
                        homeWs.render();
                }
            }
            if (res.errors?.length)
                notify(res.errors[0], true);
            void mediaWs.refresh();
        }
        catch (err) {
            notify(err.message, true);
        }
    },
});
installGlobalShortcuts({
    openPalette: () => palette.toggle(),
    saveProject: () => void store.saveEditingProject({ validate: validateEditors }),
    toggleRail: () => {
        const next = !workspaceState.get().railCollapsed;
        workspaceState.update({ railCollapsed: next });
        shell.setRailCollapsed(next);
        designer.outline();
    },
    navigate: (dest) => navigate(dest),
    hasBlockingOverlay: () => Boolean(document.querySelector("dialog[open]")) ||
        palette.isOpen() ||
        contextMenu.isOpen() ||
        confirmBox.open ||
        Boolean(get("projects-dialog")?.open) ||
        Boolean(document.querySelector(".jalali-popover")),
    isLiveView: () => view === "live",
    triggerLiveHotkey(key, event) {
        const state = store.getState();
        const activeConfig = store.getActiveConfig();
        if (!state || !activeConfig || !store.isOnline())
            return false;
        const configured = activeConfig.keys || {};
        const command = Object.hasOwn(configured, "clear") && configured.clear?.toLowerCase() === key
            ? "clear"
            : Object.entries(configured).find(([, shortcut]) => shortcut.toLowerCase() === key)?.[0];
        if (!command)
            return false;
        const target = event.target;
        if (command !== "clear" && (view !== "live" || target?.closest?.("input,textarea,select,[contenteditable=true]"))) {
            return false;
        }
        const control = document.getElementById(command === "clear" ? "clear" : `take-${command}`);
        if (control && !control.disabled) {
            event.preventDefault();
            control.click();
            return true;
        }
        return false;
    },
    clearAll: () => {
        if (store.isOnline())
            bus.send("clear");
    },
});
subscribeLocale(() => {
    lastHomeRenderSig = "";
    lastProjectsRenderSig = "";
    studioLayout.localize();
    shell.relocalize();
    liveWs.relocalize();
    liveDeck.relocalize?.();
    graphicsWs.relocalize();
    settingsWs.relocalize();
    projectsUI.relocalize?.();
    messages.relocalize?.();
    if (editorsMounted)
        mountEditorsNow();
    get("monitor-mode").textContent = view === "graphics" ? t("graphics.canvasMode") : t("live.previewPrivate");
    if (view === "live" && !preview)
        get("preview-label").textContent = t("live.previewCleared");
    syncProjectsUI();
    liveWs.updateStatus(store.getState(), store.getActiveConfig(), store.isOnline());
    checkRecoveryBanner();
    if (view === "home")
        homeWs.render();
    if (view === "projects")
        projectsWs.render();
    if (view === "media")
        mediaWs.render();
    if (view === "outputs")
        outputsWs.render();
    updateStatus();
    designer.outline();
});
bus = connect("control", (next) => store.handleSnapshot(next), (connected) => store.setOnline(connected), (message) => notify(message, true), (result) => store.handleAck(result), bridge.isDesktop ? bridge.getWebSocketUrl("control") : "");
store.bindBus(bus);
window.dispatchEvent(new CustomEvent("raya-desk", { detail: {
        state: () => store.getState(), config: () => store.getActiveConfig(), online: () => store.isOnline(),
        send: (action, fields) => bus.send(action, fields),
        clear: () => bus.send("clear")
    } }));
bridge.onConfirmQuit(() => void handleQuitRequest());
bridge.onSecondInstance(() => notify("RAYA Studio focused"));
void (async () => {
    const info = await bridge.getAppInfo();
    if (info?.version)
        appVersion = info.version;
    const prefs = await workspaceState.hydrateFromDesktop(bridge, () => themeManager?.getPreference() ?? "system", getLocale);
    if (prefs) {
        if (prefs.locale === "en" || prefs.locale === "fa")
            setLocale(prefs.locale);
        if (prefs.theme && themeManager && prefs.theme !== themeManager.getPreference()) {
            themeManager.setPreference(prefs.theme);
        }
        shell.setRailCollapsed(workspaceState.get().railCollapsed);
    }
    if (bridge.isDesktop) {
        const drives = await bridge.getDriveHealth();
        driveWarning = drives.some((d) => d.status !== "ok");
    }
    updateStatus();
})();
const initialView = location.hash ? normalizeViewHash(location.hash) : workspaceState.get().activeView;
get("guides").setAttribute("aria-pressed", String(guides));
navigate(initialView, true);
updateStatus();

import { SECTION_DEFS } from "../../editors.js";
import { normalizePersianSearch } from "../../form-primitives.js";
import { icon } from "../../studio-ui.js";
import { bidiIsolate, formatBytes, getLocale, setLocale, t } from "../i18n.js";
export function createSettingsWorkspace(deps) {
    const { navEl, bridge, workspaceState, themeManager } = deps;
    let activeTab = "appearance";
    let storageStatus = null;
    let drives = [];
    let diag = null;
    let appInfo = null;
    let editorSectionFilter = "all";
    let editorSearch = "";
    const sectionEls = new Map();
    const registerSection = (id) => {
        const el = document.getElementById(`settings-sec-${id}`);
        if (el)
            sectionEls.set(id, el);
        return el;
    };
    registerSection("appearance");
    registerSection("broadcast");
    registerSection("storage");
    registerSection("autosave");
    registerSection("diagnostics");
    registerSection("about");
    const tabDefs = [
        { id: "appearance", label: () => t("settings.secAppearance"), iconName: "sun" },
        { id: "broadcast", label: () => t("settings.secBroadcast"), iconName: "design" },
        { id: "storage", label: () => t("settings.secStorage"), iconName: "hardDrive" },
        { id: "autosave", label: () => t("settings.secAutosave"), iconName: "clock" },
        { id: "diagnostics", label: () => t("settings.secDiagnostics"), iconName: "terminal" },
        { id: "about", label: () => t("settings.secAbout"), iconName: "info" },
    ];
    const pane = document.getElementById("settings-content");
    const renderNav = () => {
        navEl.replaceChildren();
        for (const tab of tabDefs) {
            if (tab.id === "appearance" || tab.id === "storage") {
                const heading = document.createElement("strong");
                heading.className = "pref-heading";
                const en = getLocale() === "en";
                heading.textContent = tab.id === "appearance"
                    ? (en ? "Workspace" : "محیط کار") : (en ? "System" : "سیستم");
                navEl.append(heading);
            }
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `settings-nav-item${activeTab === tab.id ? " is-active" : ""}`;
            if (activeTab === tab.id)
                btn.setAttribute("aria-current", "true");
            btn.append(icon(tab.iconName));
            const lbl = document.createElement("span");
            lbl.textContent = tab.label();
            btn.append(lbl);
            btn.addEventListener("click", () => {
                if (tab.id === "broadcast") {
                    editorSectionFilter = "all";
                    editorSearch = "";
                }
                setTab(tab.id);
            });
            navEl.append(btn);
            if (tab.id === "broadcast") {
                const results = document.createElement("button");
                results.className = "settings-nav-item";
                results.classList.toggle("is-active", activeTab === "broadcast" && editorSectionFilter === "results");
                results.append(icon("layers"), getLocale() === "en" ? "Results boards" : "جدول‌های نتایج");
                results.onclick = () => openContentSection("results");
                if (results.classList.contains("is-active")) {
                    btn.classList.remove("is-active");
                    btn.removeAttribute("aria-current");
                    results.setAttribute("aria-current", "true");
                }
                navEl.append(results);
            }
        }
    };
    const renderAppearance = () => {
        const langWrap = document.getElementById("locale-options");
        if (langWrap) {
            langWrap.replaceChildren();
            const current = getLocale();
            for (const [loc, label] of [
                ["fa", t("lang.fa")],
                ["en", t("lang.en")],
            ]) {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "theme-option";
                b.setAttribute("aria-pressed", String(current === loc));
                b.textContent = label;
                b.addEventListener("click", () => {
                    setLocale(loc);
                    deps.onLocaleOrThemeChanged();
                });
                langWrap.append(b);
            }
        }
        const motionCheck = document.getElementById("reduced-motion-toggle");
        if (motionCheck) {
            motionCheck.checked = workspaceState.get().reducedMotion;
            motionCheck.onchange = () => {
                workspaceState.update({ reducedMotion: motionCheck.checked });
                deps.onLocaleOrThemeChanged();
            };
        }
        for (const btn of document.querySelectorAll("#app-theme-options [data-app-theme-option]")) {
            const opt = btn.dataset.appThemeOption;
            const lbl = btn.querySelector("span:last-child");
            if (lbl)
                lbl.textContent = t(opt === "light" ? "theme.light" : opt === "dark" ? "theme.dark" : "theme.system");
            btn.setAttribute("aria-pressed", String((themeManager?.getPreference() ?? "system") === opt));
        }
    };
    const renderAutoSave = () => {
        const host = sectionEls.get("autosave");
        if (!host)
            return;
        host.replaceChildren();
        const h = document.createElement("h3");
        h.textContent = t("settings.autoSaveLabel");
        const sel = document.createElement("select");
        sel.append(new Option(t("settings.autoSaveDraftOnly"), "draft-only"), new Option(t("settings.autoSaveBgProjects"), "background-projects"));
        sel.value = workspaceState.get().autoSaveMode;
        sel.addEventListener("change", () => {
            const mode = sel.value === "background-projects" ? "background-projects" : "draft-only";
            workspaceState.update({ autoSaveMode: mode });
            deps.onLocaleOrThemeChanged();
        });
        const hint = document.createElement("p");
        hint.className = "ws-hint";
        hint.textContent = t("settings.autoSaveHint");
        host.append(h, sel, hint);
    };
    const loadStorageAndDrives = async () => {
        if (!bridge.isDesktop) {
            renderStorage();
            return;
        }
        storageStatus = await bridge.getStorageStatus();
        drives = await bridge.getDriveHealth();
        renderStorage();
    };
    const renderStorage = () => {
        const host = sectionEls.get("storage");
        if (!host)
            return;
        host.replaceChildren();
        const h = document.createElement("h3");
        h.textContent = t("settings.secStorage");
        host.append(h);
        if (!bridge.isDesktop) {
            const hint = document.createElement("p");
            hint.className = "ws-hint";
            hint.textContent = t("settings.browserOnlyHint");
            host.append(hint);
            return;
        }
        const kv = document.createElement("div");
        kv.className = "ws-kv-list";
        const row = (k, v) => {
            const r = document.createElement("div");
            r.className = "ws-kv-row";
            const ks = document.createElement("span");
            ks.className = "ws-kv-key";
            ks.textContent = k;
            const vs = document.createElement("span");
            vs.className = "ws-kv-val";
            if (typeof v === "string")
                vs.textContent = v;
            else
                vs.append(v);
            r.append(ks, vs);
            kv.append(r);
        };
        if (storageStatus) {
            row(t("home.storageMode"), storageStatus.mode);
            row(t("settings.dataDir"), bidiIsolate(storageStatus.activeDataDir, "ltr"));
            row(t("settings.logsDir"), bidiIsolate(storageStatus.logsDir, "ltr"));
            row(t("settings.projectRoot"), bidiIsolate(storageStatus.defaultProjectRoot || "—", "ltr"));
        }
        host.append(kv);
        const actions = document.createElement("div");
        actions.className = "button-set";
        const rootBtn = document.createElement("button");
        rootBtn.type = "button";
        rootBtn.textContent = t("settings.projectRoot");
        rootBtn.addEventListener("click", async () => {
            const picked = await bridge.pickFolder(t("settings.projectRoot"));
            if (picked) {
                storageStatus = await bridge.setProjectRoot(picked);
                renderStorage();
            }
        });
        const mediaBtn = document.createElement("button");
        mediaBtn.type = "button";
        mediaBtn.textContent = t("settings.addMediaRoot");
        mediaBtn.addEventListener("click", async () => {
            const picked = await bridge.pickFolder(t("settings.addMediaRoot"));
            if (picked) {
                await bridge.addMediaRoot(picked);
                await loadStorageAndDrives();
            }
        });
        actions.append(rootBtn, mediaBtn);
        host.append(actions);
        if (drives.length) {
            const dh = document.createElement("h3");
            dh.textContent = t("settings.drivesHealth");
            host.append(dh);
            const dList = document.createElement("div");
            dList.className = "ws-table";
            for (const d of drives) {
                const r = document.createElement("div");
                r.className = "drive-row";
                const label = document.createElement("span");
                label.append(`${d.label} `, bidiIsolate(d.volume || d.path, "ltr"));
                const val = document.createElement("span");
                val.className = `badge${d.status === "ok" ? " badge-live" : " badge-warning"}`;
                val.textContent = `${d.status} · ${formatBytes(d.freeBytes)}`;
                r.append(label, val);
                dList.append(r);
            }
            host.append(dList);
        }
    };
    const loadDiagnostics = async () => {
        diag = await bridge.getDiagnostics(100);
        renderDiagnostics();
    };
    const renderDiagnostics = () => {
        const host = sectionEls.get("diagnostics");
        if (!host)
            return;
        host.replaceChildren();
        const h = document.createElement("h3");
        h.textContent = t("settings.secDiagnostics");
        host.append(h);
        const actions = document.createElement("div");
        actions.className = "button-set";
        const refBtn = document.createElement("button");
        refBtn.type = "button";
        refBtn.textContent = t("common.refresh");
        refBtn.addEventListener("click", () => void loadDiagnostics());
        actions.append(refBtn);
        if (bridge.isDesktop) {
            const expBtn = document.createElement("button");
            expBtn.type = "button";
            expBtn.className = "primary";
            expBtn.textContent = t("settings.exportDiagnostics");
            expBtn.addEventListener("click", async () => {
                try {
                    const out = await bridge.exportDiagnosticsZIP();
                    if (out)
                        deps.notify(out);
                }
                catch (err) {
                    deps.notify(err.message, true);
                }
            });
            const logsBtn = document.createElement("button");
            logsBtn.type = "button";
            logsBtn.textContent = t("settings.openLogs");
            logsBtn.addEventListener("click", () => void bridge.openLogsFolder());
            actions.append(expBtn, logsBtn);
        }
        host.append(actions);
        const logBox = document.createElement("pre");
        logBox.className = "diag-logs mono";
        logBox.dir = "ltr";
        if (!diag?.logs?.length) {
            logBox.textContent = t("settings.noLogs");
        }
        else {
            logBox.textContent = diag.logs
                .slice(-60)
                .map((e) => `${e.ts} [${e.level}] ${e.component}:${e.event} ${e.msg}`)
                .join("\n");
        }
        host.append(logBox);
    };
    const applyEditorFilter = () => {
        const editorsRoot = document.getElementById("editors");
        if (!editorsRoot)
            return;
        const needle = normalizePersianSearch(editorSearch.trim());
        let matches = 0;
        for (const det of editorsRoot.querySelectorAll("details[data-section-id]")) {
            const id = det.dataset.sectionId || "";
            const secOk = editorSectionFilter === "all" || id === editorSectionFilter;
            let searchOk = true;
            if (needle) {
                const text = Array.from(det.querySelectorAll("summary, h3, .field > span:first-child, .switch-label"))
                    .map((n) => n.textContent || "")
                    .join(" ");
                searchOk = normalizePersianSearch(text).includes(needle);
            }
            const visible = secOk && searchOk;
            det.hidden = !visible;
            if (visible)
                matches++;
            if (visible && (editorSectionFilter !== "all" || needle)) {
                det.open = true;
            }
        }
        const empty = document.getElementById("settings-empty");
        if (empty) {
            empty.hidden = matches > 0;
            empty.textContent = getLocale() === "en" ? "No matching settings" : "تنظیمی با این عبارت پیدا نشد";
        }
    };
    const renderEditorsToolbar = () => {
        const host = document.getElementById("editors-toolbar");
        if (!host)
            return;
        const prevSearch = host.querySelector("#editors-search");
        const restoreFocus = Boolean(prevSearch && document.activeElement === prevSearch);
        const selStart = prevSearch?.selectionStart ?? null;
        const selEnd = prevSearch?.selectionEnd ?? null;
        host.replaceChildren();
        const en = getLocale() === "en";
        const pills = document.createElement("div");
        pills.className = "editors-section-pills";
        const addPill = (id, label) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `editors-pill${editorSectionFilter === id ? " is-active" : ""}`;
            btn.setAttribute("aria-pressed", String(editorSectionFilter === id));
            btn.textContent = label;
            btn.addEventListener("click", () => {
                editorSectionFilter = editorSectionFilter === id && id !== "all" ? "all" : id;
                renderNav();
                renderEditorsToolbar();
                pane.scrollTop = 0;
            });
            pills.append(btn);
        };
        addPill("all", t("settings.allSections"));
        for (const def of SECTION_DEFS) {
            addPill(def.id, en ? def.labelEn : def.labelFa);
        }
        const row = document.createElement("div");
        row.className = "ws-toolbar";
        const searchInp = document.createElement("input");
        searchInp.id = "editors-search";
        searchInp.type = "search";
        searchInp.className = "ws-search";
        searchInp.value = editorSearch;
        searchInp.placeholder = t("settings.searchContent");
        searchInp.setAttribute("aria-label", t("settings.searchContent"));
        searchInp.addEventListener("input", () => {
            editorSearch = searchInp.value;
            applyEditorFilter();
        });
        const expAll = document.createElement("button");
        expAll.type = "button";
        expAll.className = "quiet";
        expAll.textContent = t("settings.expandAll");
        expAll.addEventListener("click", () => {
            for (const det of document.querySelectorAll("#editors > details"))
                det.open = true;
        });
        const colAll = document.createElement("button");
        colAll.type = "button";
        colAll.className = "quiet";
        colAll.textContent = t("settings.collapseAll");
        colAll.addEventListener("click", () => {
            editorSectionFilter = "all";
            editorSearch = "";
            renderNav();
            renderEditorsToolbar();
            for (const det of document.querySelectorAll("#editors > details")) {
                det.hidden = false;
                det.open = false;
            }
        });
        row.append(searchInp, expAll, colAll);
        const sections = document.createElement("select");
        sections.className = "category-jump";
        sections.setAttribute("aria-label", t("settings.allSections"));
        sections.append(new Option(t("settings.allSections"), "all"));
        for (const def of SECTION_DEFS)
            sections.append(new Option(en ? def.labelEn : def.labelFa, def.id));
        sections.value = editorSectionFilter;
        sections.onchange = () => openContentSection(sections.value);
        row.prepend(sections);
        host.append(row, pills);
        applyEditorFilter();
        if (restoreFocus) {
            searchInp.focus({ preventScroll: true });
            if (selStart !== null && selEnd !== null)
                searchInp.setSelectionRange(selStart, selEnd);
        }
    };
    const renderAbout = () => {
        const meta = document.getElementById("about-meta-list");
        const openBtnLbl = document.getElementById("about-open-overlay-label");
        if (openBtnLbl)
            openBtnLbl.textContent = t("home.openOverlay");
        if (!meta)
            return;
        meta.replaceChildren();
        const addRow = (k, v) => {
            const r = document.createElement("div");
            r.className = "ws-kv-row";
            const ks = document.createElement("span");
            ks.className = "ws-kv-key";
            ks.textContent = k;
            const vs = document.createElement("span");
            vs.className = "ws-kv-val";
            if (typeof v === "string")
                vs.textContent = v;
            else
                vs.append(v);
            r.append(ks, vs);
            meta.append(r);
        };
        addRow(t("settings.versionLabel"), appInfo?.version || "0.5.0");
        addRow(t("settings.webViewLabel"), appInfo?.webview2Version || (bridge.isDesktop ? "WebView2" : "Browser"));
        addRow(t("settings.buildDateLabel"), bidiIsolate(appInfo?.buildDate || "—", "ltr"));
        addRow(t("settings.runtimeMode"), appInfo?.mode || (bridge.isDesktop ? "desktop" : "browser"));
        addRow(t("home.storageMode"), appInfo?.storageMode || "—");
        addRow(t("settings.dataDir"), bidiIsolate(appInfo?.dataDir || "—", "ltr"));
    };
    const loadAbout = async () => {
        if (!appInfo)
            appInfo = await bridge.getAppInfo();
        renderAbout();
    };
    document.getElementById("about-open-overlay")?.addEventListener("click", () => {
        void bridge.openExternalURL(`${bridge.getServerBaseUrl()}/overlay`);
    });
    const setTab = (tab) => {
        activeTab = tab;
        pane.scrollTop = 0;
        renderNav();
        for (const [id, el] of sectionEls) {
            el.hidden = id !== tab;
        }
        if (tab === "appearance")
            renderAppearance();
        if (tab === "broadcast") {
            deps.onMountBroadcastEditors();
            renderEditorsToolbar();
        }
        if (tab === "storage")
            void loadStorageAndDrives();
        if (tab === "autosave")
            renderAutoSave();
        if (tab === "diagnostics")
            void loadDiagnostics();
        if (tab === "about")
            void loadAbout();
    };
    const openContentSection = (sectionId) => {
        editorSearch = "";
        editorSectionFilter = sectionId && SECTION_DEFS.some((s) => s.id === sectionId) ? sectionId : "all";
        setTab("broadcast");
        if (sectionId) {
            const target = document.querySelector(`#editors > details[data-section-id="${sectionId}"]`);
            if (target) {
                target.open = true;
                target.scrollIntoView({ block: "nearest" });
            }
        }
    };
    const relocalize = () => {
        const map = [
            ["settings-title", () => t("settings.title")],
            ["settings-subtitle", () => t("settings.subtitle")],
            ["config-title", () => t("settings.contentHeader")],
            ["app-theme-heading", () => t("settings.appTheme")],
            ["app-theme-hint", () => t("theme.hint")],
            ["language-heading", () => t("settings.language")],
            ["reduced-motion-label", () => t("settings.reducedMotion")],
            ["import-label-text", () => t("settings.importConfig")],
            ["shutdown-label", () => t("settings.shutdownBtn")],
        ];
        for (const [id, fn] of map) {
            const el = document.getElementById(id);
            if (el)
                el.textContent = fn();
        }
        const btnLabels = [
            ["export", () => t("settings.exportConfig")],
            ["restore", () => t("settings.restoreDefaults")],
            ["reload-config", () => t("settings.reloadLatest")],
            ["save", () => t("common.save")],
        ];
        for (const [id, fn] of btnLabels) {
            const el = document.getElementById(id);
            const lbl = el?.querySelector(".btn-label");
            if (lbl)
                lbl.textContent = fn();
        }
        renderNav();
        if (activeTab === "appearance")
            renderAppearance();
        if (activeTab === "broadcast")
            renderEditorsToolbar();
        if (activeTab === "autosave")
            renderAutoSave();
        if (activeTab === "storage")
            renderStorage();
        if (activeTab === "diagnostics")
            renderDiagnostics();
        if (activeTab === "about")
            renderAbout();
    };
    document.getElementById("shutdown")?.addEventListener("click", deps.onShutdown);
    return {
        activate() {
            relocalize();
            setTab(activeTab);
        },
        setTab,
        openContentSection,
        relocalize,
        isBroadcastTabActive: () => activeTab === "broadcast" && !deps.root.hidden,
    };
}

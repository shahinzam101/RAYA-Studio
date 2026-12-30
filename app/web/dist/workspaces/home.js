import { icon } from "../../studio-ui.js";
import { bidiIsolate, formatDate, formatNumber, t } from "../i18n.js";
export function createHomeWorkspace(deps) {
    const { root, store, bridge } = deps;
    let storageStatus = null;
    let storageLoaded = false;
    const ensureStorage = async () => {
        if (storageLoaded || !bridge.isDesktop)
            return;
        storageLoaded = true;
        storageStatus = await bridge.getStorageStatus();
        if (!root.hidden)
            render();
    };
    const makeActionCard = (iconName, title, desc, onClick, accent = false) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `home-action-tile${accent ? " is-primary" : ""}`;
        const icoBox = document.createElement("span");
        icoBox.className = "home-action-icon";
        icoBox.append(icon(iconName));
        const copy = document.createElement("span");
        copy.className = "home-action-tile-copy";
        const strong = document.createElement("strong");
        strong.textContent = title;
        const small = document.createElement("small");
        small.textContent = desc;
        copy.append(strong, small);
        btn.append(icoBox, copy);
        btn.addEventListener("click", onClick);
        return btn;
    };
    const makeKvRow = (label, valueNode) => {
        const row = document.createElement("div");
        row.className = "home-kv-row";
        const k = document.createElement("span");
        k.textContent = label;
        const v = document.createElement("strong");
        if (typeof valueNode === "string")
            v.textContent = valueNode;
        else
            v.append(valueNode);
        row.append(k, v);
        return row;
    };
    const render = () => {
        if (root.hidden)
            return;
        root.replaceChildren();
        const state = store.getState();
        const online = store.isOnline();
        const projects = store.getProjects();
        const activeId = store.getActiveProjectId();
        const editingId = store.getEditingProjectId();
        const activeProj = projects.find((p) => p.id === activeId);
        const editingProj = projects.find((p) => p.id === editingId) ?? activeProj;
        const head = document.createElement("header");
        head.className = "ws-header";
        const titleBox = document.createElement("div");
        const h1 = document.createElement("h1");
        h1.textContent = t("home.title");
        const sub = document.createElement("p");
        sub.textContent = t("home.subtitle");
        titleBox.append(h1, sub);
        head.append(titleBox);
        root.append(head);
        if (storageStatus?.migrationRequired) {
            const mig = document.createElement("div");
            mig.className = "ws-banner is-warning";
            mig.append(icon("hardDrive"));
            const copy = document.createElement("div");
            copy.className = "ws-banner-copy";
            const st = document.createElement("strong");
            st.textContent = t("home.portableDetected");
            const sp = document.createElement("span");
            sp.textContent = t("home.portableDesc");
            copy.append(st, sp);
            const actions = document.createElement("div");
            actions.className = "button-set";
            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = "primary";
            copyBtn.textContent = t("home.migrateCopy");
            copyBtn.addEventListener("click", async () => {
                try {
                    const res = await bridge.migratePortableData("copy");
                    if (res) {
                        deps.notify(`${res.action} (${res.filesCopied})`);
                        storageStatus = await bridge.getStorageStatus();
                        render();
                    }
                }
                catch (err) {
                    deps.notify(err.message, true);
                }
            });
            const keepBtn = document.createElement("button");
            keepBtn.type = "button";
            keepBtn.className = "quiet";
            keepBtn.textContent = t("home.migrateKeep");
            keepBtn.addEventListener("click", async () => {
                try {
                    await bridge.migratePortableData("keep-portable");
                    storageStatus = await bridge.getStorageStatus();
                    render();
                }
                catch (err) {
                    deps.notify(err.message, true);
                }
            });
            actions.append(copyBtn, keepBtn);
            mig.append(copy, actions);
            root.append(mig);
        }
        const quick = document.createElement("section");
        quick.className = "home-quick-strip";
        const resultsCount = store.getDraft()?.results?.length ?? store.getActiveConfig()?.results?.length ?? 0;
        quick.append(makeActionCard("live", t("home.resumeLive"), t("home.resumeLiveDesc"), () => deps.onNavigate("live"), true), makeActionCard("design", t("home.openGraphics"), t("home.openGraphicsDesc"), () => deps.onNavigate("graphics")), makeActionCard("edit", t("home.editContent"), t("home.editContentDesc"), deps.onOpenContent), makeActionCard("layers", t("home.openResults"), t("home.openResultsDesc", { count: resultsCount }), deps.onOpenResults), makeActionCard("image", t("home.openMedia"), t("home.openMediaDesc"), () => deps.onNavigate("media")), makeActionCard("external", t("home.openOverlay"), t("home.openOverlayDesc"), deps.onOpenOverlay));
        root.append(quick);
        const grid = document.createElement("div");
        grid.className = "home-grid";
        const projSection = document.createElement("section");
        projSection.className = "ws-section";
        const projHead = document.createElement("div");
        projHead.className = "ws-section-head";
        const phTitle = document.createElement("h2");
        phTitle.textContent = t("home.recentProjects");
        const viewAll = document.createElement("button");
        viewAll.type = "button";
        viewAll.className = "text-btn";
        viewAll.textContent = t("home.viewAllProjects");
        viewAll.addEventListener("click", () => deps.onNavigate("projects"));
        projHead.append(phTitle, viewAll);
        projSection.append(projHead);
        const list = document.createElement("div");
        list.className = "ws-table";
        const sorted = [...projects]
            .filter((p) => !p.archived || p.id === activeId || p.id === editingId)
            .sort((a, b) => {
            if (a.id === activeId)
                return -1;
            if (b.id === activeId)
                return 1;
            return String(b.lastOpenedAt || b.updatedAt || "").localeCompare(String(a.lastOpenedAt || a.updatedAt || ""));
        })
            .slice(0, 8);
        if (!sorted.length) {
            const empty = document.createElement("p");
            empty.className = "ws-empty";
            empty.textContent = t("home.emptyProjects");
            list.append(empty);
        }
        else {
            for (const proj of sorted) {
                const row = document.createElement("button");
                row.type = "button";
                row.className = `ws-table-row is-interactive home-project-row${proj.id === activeId ? " is-active" : ""}`;
                const nameSpan = document.createElement("strong");
                nameSpan.textContent = proj.name || proj.id;
                row.append(nameSpan);
                const badges = document.createElement("span");
                badges.className = "projects-ws-badges";
                if (proj.id === activeId) {
                    const b = document.createElement("span");
                    b.className = "badge badge-live";
                    b.textContent = store.hasLiveOutput() ? t("project.badgeLive") : t("project.badgeActive");
                    badges.append(b);
                }
                if (proj.id === editingId && proj.id !== activeId) {
                    const b = document.createElement("span");
                    b.className = "badge badge-warning";
                    b.textContent = t("project.badgeEditing");
                    badges.append(b);
                }
                if (proj.builtInBrand === "i2p") {
                    const b = document.createElement("span");
                    b.className = "badge";
                    b.textContent = "I2P";
                    badges.append(b);
                }
                row.append(badges);
                const stamp = document.createElement("span");
                stamp.className = "project-meta";
                stamp.textContent = formatDate(proj.updatedAt || proj.createdAt) || t("common.none");
                row.append(stamp);
                row.addEventListener("click", () => deps.onSelectProject(proj.id));
                list.append(row);
            }
        }
        projSection.append(list);
        const sideCol = document.createElement("div");
        sideCol.className = "ws-section";
        const health = document.createElement("section");
        health.className = "ws-section";
        const hHead = document.createElement("div");
        hHead.className = "ws-section-head";
        const hTitle = document.createElement("h2");
        hTitle.textContent = t("home.systemHealth");
        hHead.append(hTitle);
        const hBody = document.createElement("div");
        hBody.className = "home-kv-list";
        const rawMode = storageStatus?.mode || (bridge.isDesktop ? "appdata" : bridge.env);
        const en = document.documentElement.lang === "en";
        const storageLabel = rawMode === "browser"
            ? (en ? "Web Browser" : "مرورگر وب")
            : rawMode === "obs-dock"
                ? (en ? "OBS Dock" : "داک OBS")
                : rawMode === "portable"
                    ? (en ? "Portable (./data/)" : "قابل‌حمل (./data/)")
                    : rawMode === "appdata"
                        ? "AppData"
                        : rawMode;
        hBody.append(makeKvRow(t("home.activeProject"), activeProj?.name || t("common.none")), makeKvRow(t("home.editingProject"), editingProj?.name || t("common.none")), makeKvRow(t("home.serverEndpoint"), bidiIsolate(bridge.getServerBaseUrl(), "ltr")), makeKvRow(t("home.obsClients"), formatNumber(online ? (state?.overlays ?? 0) : 0)), makeKvRow(t("home.storageMode"), storageLabel));
        health.append(hHead, hBody);
        const kbdPanel = document.createElement("section");
        kbdPanel.className = "ws-section";
        const kHead = document.createElement("div");
        kHead.className = "ws-section-head";
        const kTitle = document.createElement("h2");
        kTitle.textContent = t("home.shortcuts");
        kHead.append(kTitle);
        const kBody = document.createElement("div");
        kBody.className = "home-kv-list";
        const pairs = [
            [t("title.search"), "Ctrl+K"],
            [t("common.save"), "Ctrl+S"],
            [t("nav.collapse"), "Ctrl+B"],
            [t("title.hideAll"), "Ctrl+Shift+Backspace"],
            [t("nav.live"), "Ctrl+2"],
            [t("nav.graphics"), "Ctrl+3"],
        ];
        for (const [desc, key] of pairs) {
            const kbd = document.createElement("kbd");
            kbd.className = "shortcut";
            kbd.dir = "ltr";
            kbd.textContent = key;
            kBody.append(makeKvRow(desc, kbd));
        }
        kbdPanel.append(kHead, kBody);
        sideCol.append(health, kbdPanel);
        grid.append(projSection, sideCol);
        root.append(grid);
    };
    return {
        render,
        activate() {
            void ensureStorage();
            render();
        },
    };
}

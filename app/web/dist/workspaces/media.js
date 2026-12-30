import { deleteAsset, listAssets, uploadAsset } from "../../api.js";
import { normalizePersianSearch } from "../../form-primitives.js";
import { assetURL, portraitURL } from "../../graphics.js";
import { icon } from "../../studio-ui.js";
import { bidiIsolate, formatBytes, t } from "../i18n.js";
import { attachSplitter } from "../split-panes.js";
import { DEFAULT_SPLITS } from "../workspace-state.js";
const BUILTIN_ASSETS = [
    { name: "raya-mark.svg", url: "/static/assets/raya-mark.svg", kind: "logo" },
    { name: "Vazirmatn.woff2", url: "/static/assets/Vazirmatn.woff2", kind: "font" },
    { name: "i2p-logo.png", url: "/static/assets/i2p-logo.png", kind: "logo", i2pOnly: true },
    { name: "i2p-wordmark.png", url: "/static/assets/i2p-wordmark.png", kind: "logo", i2pOnly: true },
    { name: "urmia-mark.png", url: "/static/assets/urmia-mark.png", kind: "logo", i2pOnly: true },
    { name: "jafar-zenouzi.webp", url: portraitURL("jafar-zenouzi"), kind: "portrait", i2pOnly: true },
    { name: "behrad-ghasemi.jpg", url: portraitURL("behrad-ghasemi"), kind: "portrait", i2pOnly: true },
    { name: "sadra-kashef.webp", url: portraitURL("sadra-kashef"), kind: "portrait", i2pOnly: true },
];
function collectRefs(cfg, refs) {
    if (!cfg)
        return;
    const add = (asset, where) => {
        if (!asset || ["behrad-ghasemi", "sadra-kashef", "jafar-zenouzi"].includes(asset))
            return;
        const arr = refs.get(asset) ?? [];
        if (!arr.includes(where))
            arr.push(where);
        refs.set(asset, arr);
    };
    add(cfg.brand?.logo, "brand.logo");
    add(cfg.brand?.universityLogo, "brand.universityLogo");
    add(cfg.brand?.font, "brand.font");
    add(cfg.presenter?.logo, "presenter.logo");
    cfg.guests?.forEach((g, i) => add(g.logo, `guest[${i}]`));
    cfg.sponsors?.forEach((s, i) => add(s.asset, `sponsor[${i}]`));
    add(cfg.countdown?.background, "countdown.bg");
    add(cfg.countdown?.look?.font, "countdown.font");
    cfg.slates?.forEach((s, i) => {
        add(s.background, `slate[${i}].bg`);
        add(s.look?.font, `slate[${i}].font`);
        add(s.promo?.portrait, `slate[${i}].portrait`);
    });
}
function classifyExt(ext) {
    const low = ext.toLowerCase();
    if ([".woff2", ".ttf", ".otf"].includes(low))
        return "font";
    if ([".mp4", ".mov", ".mkv", ".webm", ".wav", ".mp3", ".flac"].includes(low))
        return "linked";
    if (low === ".svg")
        return "logo";
    return "image";
}
export function createMediaWorkspace(deps) {
    const { root, store, bridge } = deps;
    let listView = false;
    let sortBy = "default";
    let filter = "all";
    let searchQuery = "";
    let selectedId = "";
    let serverAssets = [];
    let items = [];
    let loadedOnce = false;
    const rebuildItems = async () => {
        const refs = new Map();
        collectRefs(store.getActiveConfig(), refs);
        collectRefs(store.getDraft(), refs);
        let assetsEndpointOk = false;
        try {
            const resp = (await listAssets());
            serverAssets = Array.isArray(resp) ? resp : Array.isArray(resp?.assets) ? resp.assets : [];
            assetsEndpointOk = true;
        }
        catch {
            serverAssets = [];
            assetsEndpointOk = false;
        }
        const linkedRefs = bridge.isDesktop ? await bridge.listMediaRefs() : [];
        const result = [];
        const seenNames = new Set();
        const isI2P = store.getDraft()?.brand?.builtInBrand === "i2p" ||
            store.getActiveConfig()?.brand?.builtInBrand === "i2p";
        for (const b of BUILTIN_ASSETS) {
            if (b.i2pOnly && !isI2P)
                continue;
            result.push({
                id: `builtin:${b.name}`,
                name: b.name,
                url: b.url,
                kind: b.kind,
                source: "builtin",
                ext: b.name.slice(b.name.lastIndexOf(".")),
                usedBy: b.i2pOnly ? ["i2p-festival"] : ["studio"],
                missing: false,
            });
        }
        for (const entry of serverAssets) {
            seenNames.add(entry.name);
            const usedBy = entry.usedBy?.length ? entry.usedBy : (refs.get(entry.name) ?? []);
            result.push({
                id: `managed:${entry.name}`,
                name: entry.name,
                url: entry.url || assetURL(entry.name),
                kind: classifyExt(entry.ext || entry.name.slice(entry.name.lastIndexOf("."))),
                source: "managed",
                ext: entry.ext || "",
                sizeBytes: entry.sizeBytes,
                usedBy,
                missing: !!entry.missing,
            });
        }
        for (const [name, usedBy] of refs) {
            if (seenNames.has(name))
                continue;
            const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
            result.push({
                id: `managed:${name}`,
                name,
                url: assetURL(name),
                kind: classifyExt(ext),
                source: "managed",
                ext,
                usedBy,
                missing: assetsEndpointOk,
            });
        }
        for (const ref of linkedRefs) {
            result.push({
                id: `linked:${ref.id}`,
                refId: ref.id,
                name: ref.fileName,
                url: ref.url,
                kind: "linked",
                source: "linked",
                ext: ref.ext,
                sizeBytes: ref.sizeBytes,
                sourcePath: ref.sourcePath,
                usedBy: [],
                missing: !ref.available,
            });
        }
        items = result;
        const missingCount = items.filter((i) => i.missing).length;
        deps.onMissingCountChange(missingCount);
        if (selectedId && !items.some((i) => i.id === selectedId))
            selectedId = "";
        if (!root.hidden)
            render();
    };
    const openContext = (x, y, item) => {
        const actions = [
            {
                label: t("media.copyUrl"),
                iconName: "copy",
                onSelect: async () => {
                    const fullUrl = item.url.startsWith("http") ? item.url : `${bridge.getServerBaseUrl()}${item.url}`;
                    if (await bridge.copyText(fullUrl))
                        deps.notify(t("common.copied"));
                },
            },
        ];
        if ((item.kind === "logo" || item.kind === "image") && !item.missing && item.source === "managed" && deps.onAssignLogo) {
            const assignVal = item.name;
            actions.push({
                label: t("media.useAsPrimary"),
                iconName: "mark",
                onSelect: () => deps.onAssignLogo?.("primary", assignVal),
            }, {
                label: t("media.useAsSecondary"),
                iconName: "mark",
                onSelect: () => deps.onAssignLogo?.("secondary", assignVal),
            });
        }
        if (item.sourcePath && bridge.isDesktop) {
            actions.push({
                label: t("common.reveal"),
                iconName: "folder",
                onSelect: () => void bridge.revealInExplorer(item.sourcePath),
            });
        }
        if (item.source !== "builtin") {
            actions.push({ separator: true });
            actions.push({
                label: t("common.delete"),
                iconName: "trash",
                danger: true,
                onSelect: async () => {
                    const ok = await deps.confirm(t("common.delete"), t("media.deleteConfirm", { name: item.name }));
                    if (!ok)
                        return;
                    try {
                        if (item.source === "linked" && item.refId)
                            await bridge.removeMediaRef(item.refId);
                        else
                            await deleteAsset(item.name);
                        await rebuildItems();
                    }
                    catch (err) {
                        deps.notify(err.message, true);
                    }
                },
            });
        }
        deps.showContextMenu(x, y, actions);
    };
    const handleUploadFiles = async (files) => {
        if (!files?.length)
            return;
        for (const file of Array.from(files)) {
            try {
                await uploadAsset(file);
                deps.notify(t("media.uploaded", { name: file.name }));
            }
            catch (err) {
                deps.notify(err.message, true);
            }
        }
        await rebuildItems();
    };
    const handleAddFromDisk = async () => {
        if (!bridge.isDesktop)
            return;
        const paths = await bridge.pickFiles(t("media.addFromDisk"), [
            { displayName: "Media & Fonts", pattern: "*.png;*.jpg;*.jpeg;*.webp;*.svg;*.woff2;*.ttf;*.otf;*.mp4;*.mov;*.mkv;*.webm;*.wav;*.mp3" },
        ]);
        if (!paths.length)
            return;
        try {
            const res = await bridge.importPaths(paths, true);
            if (res) {
                const total = (res.importedAssets?.length ?? 0) + (res.linkedMedia?.length ?? 0);
                deps.notify(t("media.linkedOk", { count: total }));
                await rebuildItems();
            }
        }
        catch (err) {
            deps.notify(err.message, true);
        }
    };
    const render = () => {
        if (root.hidden)
            return;
        const prevSearch = root.querySelector("#media-search");
        const restoreFocus = Boolean(prevSearch && document.activeElement === prevSearch);
        const selStart = prevSearch?.selectionStart ?? null;
        const selEnd = prevSearch?.selectionEnd ?? null;
        const oldScroll = root.querySelector(".media-grid")?.scrollTop ?? 0;
        root.replaceChildren();
        const head = document.createElement("header");
        head.className = "ws-header";
        const hCopy = document.createElement("div");
        const h1 = document.createElement("h1");
        h1.textContent = t("media.title");
        const p = document.createElement("p");
        p.textContent = t("media.subtitle");
        hCopy.append(h1, p);
        const hActions = document.createElement("div");
        hActions.className = "button-set";
        if (bridge.isDesktop) {
            const diskBtn = document.createElement("button");
            diskBtn.type = "button";
            diskBtn.className = "primary";
            diskBtn.append(icon("folder"));
            const sp = document.createElement("span");
            sp.textContent = t("media.addFromDisk");
            diskBtn.append(sp);
            diskBtn.addEventListener("click", () => void handleAddFromDisk());
            hActions.append(diskBtn);
        }
        const uploadLbl = document.createElement("label");
        uploadLbl.className = `file-button${bridge.isDesktop ? "" : " primary"}`;
        uploadLbl.append(icon("upload"));
        const upTxt = document.createElement("span");
        upTxt.textContent = t("media.uploadFile");
        const upInp = document.createElement("input");
        upInp.type = "file";
        upInp.multiple = true;
        upInp.accept = ".png,.jpg,.jpeg,.webp,.svg,.woff2,.ttf,.otf";
        upInp.addEventListener("change", () => {
            void handleUploadFiles(upInp.files);
            upInp.value = "";
        });
        uploadLbl.append(upTxt, upInp);
        const refreshBtn = document.createElement("button");
        refreshBtn.type = "button";
        refreshBtn.className = "quiet";
        refreshBtn.append(icon("cycle"));
        refreshBtn.title = t("common.refresh");
        refreshBtn.addEventListener("click", () => void rebuildItems());
        hActions.append(uploadLbl, refreshBtn);
        head.append(hCopy, hActions);
        root.append(head);
        const countFor = (id) => items.filter((item) => {
            if (id === "all")
                return true;
            if (id === "missing")
                return item.missing;
            if (id === "linked")
                return item.source === "linked";
            return item.kind === id;
        }).length;
        const tabs = document.createElement("div");
        tabs.className = "ws-tabs";
        const defs = [
            ["all", t("media.filterAll")],
            ["logo", t("media.filterLogos")],
            ["portrait", t("media.filterPortraits")],
            ["font", t("media.filterFonts")],
            ["linked", t("media.filterLinked")],
            ["missing", t("media.filterMissing")],
        ];
        for (const [id, lbl] of defs) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `ws-tab${filter === id ? " is-active" : ""}`;
            btn.setAttribute("aria-selected", String(filter === id));
            btn.textContent = `${lbl} (${countFor(id)})`;
            btn.addEventListener("click", () => {
                filter = id;
                render();
            });
            tabs.append(btn);
        }
        const searchInp = document.createElement("input");
        searchInp.id = "media-search";
        searchInp.type = "search";
        searchInp.className = "ws-search media-search";
        searchInp.value = searchQuery;
        searchInp.placeholder = t("media.searchPlaceholder");
        searchInp.setAttribute("aria-label", t("media.searchPlaceholder"));
        searchInp.addEventListener("input", () => {
            searchQuery = searchInp.value;
            render();
        });
        const bar = document.createElement("div");
        bar.className = "media-toolbar";
        const en = document.documentElement.lang === "en";
        const tools = document.createElement("div");
        tools.className = "asset-tools";
        const sort = document.createElement("select");
        sort.setAttribute("aria-label", en ? "Sort by" : "مرتب‌سازی");
        sort.append(new Option(en ? "Default" : "پیش‌فرض", "default"), new Option(en ? "Name" : "نام فایل", "name"), new Option(en ? "Largest" : "بیشترین حجم", "size"), new Option(en ? "Most used" : "پراستفاده‌ترین", "usage"));
        sort.value = sortBy;
        sort.onchange = () => { sortBy = sort.value; render(); };
        const mode = document.createElement("button");
        mode.textContent = listView ? (en ? "Grid" : "شبکه") : (en ? "List" : "فهرست");
        mode.onclick = () => { listView = !listView; render(); };
        tools.append(searchInp, sort, mode);
        bar.append(tools, tabs);
        const split = document.createElement("div");
        split.className = "split-layout media-split";
        const browser = document.createElement("section");
        browser.className = "split-pane media-browser-pane";
        browser.append(bar);
        const needle = normalizePersianSearch(searchQuery.trim());
        const visible = items.filter((item) => {
            const catOk = filter === "all"
                ? true
                : filter === "missing"
                    ? item.missing
                    : filter === "linked"
                        ? item.source === "linked"
                        : item.kind === filter;
            if (!catOk)
                return false;
            if (!needle)
                return true;
            return normalizePersianSearch(`${item.name} ${item.usedBy.join(" ")}`).includes(needle);
        });
        if (sortBy === "name")
            visible.sort((a, b) => a.name.localeCompare(b.name, en ? "en" : "fa"));
        if (sortBy === "size")
            visible.sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0));
        if (sortBy === "usage")
            visible.sort((a, b) => b.usedBy.length - a.usedBy.length);
        if (!visible.length) {
            const empty = document.createElement("div");
            empty.className = "ws-empty";
            empty.append(icon("image"));
            const msg = document.createElement("p");
            msg.textContent = t("media.empty");
            const hint = document.createElement("small");
            hint.className = "media-drop-hint";
            hint.textContent = t("media.dropHint");
            empty.append(msg, hint);
            browser.append(empty);
        }
        else {
            const grid = document.createElement("div");
            grid.className = listView ? "media-grid as-list" : "media-grid";
            for (const item of visible) {
                const card = document.createElement("button");
                card.type = "button";
                card.className = `media-tile${selectedId === item.id ? " is-selected" : ""}${item.missing ? " is-missing" : ""}`;
                const thumbBox = document.createElement("div");
                thumbBox.className = "media-thumb";
                if (item.url === "/static/assets/Vazirmatn.woff2") {
                    thumbBox.classList.add("type-specimen");
                    thumbBox.textContent = "رایا   Aa";
                }
                else if (item.kind === "font" || item.kind === "linked") {
                    const fb = document.createElement("span");
                    fb.className = "media-thumb-fallback";
                    fb.append(icon(item.kind === "font" ? "file" : "hardDrive"));
                    thumbBox.append(fb);
                }
                else {
                    const img = document.createElement("img");
                    img.src = item.url;
                    img.alt = "";
                    img.loading = "lazy";
                    img.addEventListener("error", () => {
                        item.missing = true;
                        card.classList.add("is-missing");
                        img.remove();
                        const fb = document.createElement("span");
                        fb.className = "media-thumb-fallback";
                        fb.append(icon("warning"));
                        thumbBox.append(fb);
                    }, { once: true });
                    thumbBox.append(img);
                }
                const meta = document.createElement("div");
                meta.className = "media-meta";
                const caption = document.createElement("span");
                caption.className = "mono";
                caption.dir = "ltr";
                caption.textContent = item.name;
                const foot = document.createElement("div");
                foot.className = "media-meta-foot";
                const badge = document.createElement("span");
                badge.className = `badge${item.missing ? " badge-error" : ""}`;
                badge.textContent = item.missing
                    ? t("media.missing")
                    : item.source === "builtin"
                        ? t("media.builtIn")
                        : item.source === "linked"
                            ? t("media.linked")
                            : t("media.managed");
                const format = document.createElement("span");
                format.className = "asset-format";
                format.dir = "ltr";
                format.textContent = [item.ext.replace(/^\./, "").toUpperCase(), item.sizeBytes ? formatBytes(item.sizeBytes) : ""].filter(Boolean).join(" · ");
                foot.append(badge, format);
                card.title = item.name;
                card.setAttribute("aria-pressed", String(item.id === selectedId));
                meta.append(caption, foot);
                card.append(thumbBox, meta);
                card.addEventListener("click", () => {
                    selectedId = item.id;
                    render();
                });
                card.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    selectedId = item.id;
                    openContext(e.clientX, e.clientY, item);
                });
                grid.append(card);
            }
            browser.append(grid);
        }
        const splitter = document.createElement("div");
        splitter.className = "split-handle";
        splitter.dataset.splitter = "media-inspector";
        attachSplitter({
            handle: splitter,
            min: 240,
            max: 440,
            defaultSize: DEFAULT_SPLITS.mediaInspectorWidth,
            side: "end",
            getSize: () => deps.workspaceState.get().splits.mediaInspectorWidth,
            setSize: (px) => document.documentElement.style.setProperty("--media-inspector-w", `${px}px`),
            onCommit: (px) => deps.workspaceState.updateSplits({ mediaInspectorWidth: px }),
        });
        const insp = document.createElement("aside");
        insp.className = "split-pane media-inspector-body";
        const sel = visible.find((i) => i.id === selectedId) ?? visible[0];
        const section = document.createElement("h2");
        section.textContent = en ? "File details" : "مشخصات فایل";
        insp.append(section);
        if (sel) {
            const tile = browser.querySelectorAll(".media-tile")[visible.indexOf(sel)];
            tile?.classList.add("is-selected");
            tile?.setAttribute("aria-pressed", "true");
        }
        if (!sel) {
            const hint = document.createElement("p");
            hint.className = "ws-empty";
            hint.textContent = t("media.selectPrompt");
            insp.append(hint);
        }
        else {
            const previewBox = document.createElement("div");
            previewBox.className = "media-inspector-preview";
            if (sel.url === "/static/assets/Vazirmatn.woff2") {
                previewBox.classList.add("type-specimen");
                previewBox.textContent = "رایا ۱۲۳\nRaya 123";
            }
            else if (sel.kind === "font" || sel.kind === "linked") {
                previewBox.append(icon(sel.kind === "font" ? "file" : "hardDrive"));
            }
            else if (!sel.missing) {
                const img = document.createElement("img");
                img.src = sel.url;
                img.alt = "";
                previewBox.append(img);
            }
            else {
                previewBox.append(icon("warning"));
            }
            insp.append(previewBox);
            const title = document.createElement("h2");
            title.dir = "ltr";
            title.className = "mono";
            title.textContent = sel.name;
            insp.append(title);
            const kv = document.createElement("div");
            kv.className = "media-detail-list";
            const addKv = (k, v) => {
                const row = document.createElement("div");
                row.className = "media-detail-row";
                const ks = document.createElement("span");
                ks.textContent = k;
                const vs = document.createElement("strong");
                if (typeof v === "string")
                    vs.textContent = v;
                else
                    vs.append(v);
                row.append(ks, vs);
                kv.append(row);
            };
            addKv(t("media.detailPath"), bidiIsolate(sel.sourcePath || sel.url, "ltr"));
            addKv(t("media.detailType"), sel.ext || sel.kind);
            if (sel.sizeBytes !== undefined)
                addKv(t("media.detailSize"), formatBytes(sel.sizeBytes));
            addKv(t("media.detailStatus"), sel.missing ? t("media.missing") : t(sel.source === "builtin" ? "media.builtIn" : sel.source === "linked" ? "media.linked" : "media.managed"));
            addKv(t("media.usedBy"), sel.usedBy.length ? sel.usedBy.join(", ") : t("media.unused"));
            insp.append(kv);
            const acts = document.createElement("div");
            acts.className = "button-set";
            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.textContent = t("media.copyUrl");
            copyBtn.addEventListener("click", async () => {
                const fullUrl = sel.url.startsWith("http") ? sel.url : `${bridge.getServerBaseUrl()}${sel.url}`;
                if (await bridge.copyText(fullUrl))
                    deps.notify(t("common.copied"));
            });
            acts.append(copyBtn);
            if ((sel.kind === "logo" || sel.kind === "image") && !sel.missing && sel.source === "managed" && deps.onAssignLogo) {
                const assignVal = sel.name;
                const pBtn = document.createElement("button");
                pBtn.type = "button";
                pBtn.textContent = t("media.useAsPrimary");
                pBtn.addEventListener("click", () => deps.onAssignLogo?.("primary", assignVal));
                const sBtn = document.createElement("button");
                sBtn.type = "button";
                sBtn.textContent = t("media.useAsSecondary");
                sBtn.addEventListener("click", () => deps.onAssignLogo?.("secondary", assignVal));
                acts.append(pBtn, sBtn);
            }
            if (sel.sourcePath && bridge.isDesktop) {
                const rev = document.createElement("button");
                rev.type = "button";
                rev.textContent = t("common.reveal");
                rev.addEventListener("click", () => void bridge.revealInExplorer(sel.sourcePath));
                acts.append(rev);
            }
            if (sel.source !== "builtin") {
                const del = document.createElement("button");
                del.type = "button";
                del.className = "danger";
                del.textContent = t("common.delete");
                del.addEventListener("click", async () => {
                    const ok = await deps.confirm(t("common.delete"), t("media.deleteConfirm", { name: sel.name }));
                    if (!ok)
                        return;
                    try {
                        if (sel.source === "linked" && sel.refId)
                            await bridge.removeMediaRef(sel.refId);
                        else
                            await deleteAsset(sel.name);
                        selectedId = "";
                        await rebuildItems();
                    }
                    catch (err) {
                        deps.notify(err.message, true);
                    }
                });
                acts.append(del);
            }
            insp.append(acts);
        }
        split.append(browser, splitter, insp);
        root.append(split);
        const currentGrid = browser.querySelector(".media-grid");
        if (currentGrid && !restoreFocus)
            currentGrid.scrollTop = oldScroll;
        if (restoreFocus) {
            searchInp.focus({ preventScroll: true });
            if (selStart !== null && selEnd !== null)
                searchInp.setSelectionRange(selStart, selEnd);
        }
    };
    return {
        refresh: rebuildItems,
        render,
        activate() {
            if (!loadedOnce) {
                loadedOnce = true;
                void rebuildItems();
            }
            render();
        },
    };
}

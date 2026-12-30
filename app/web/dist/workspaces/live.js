import { getKinds } from "../../editors.js";
import { icon } from "../../studio-ui.js";
import { t } from "../i18n.js";
const FILTER_DEFS = [
    { id: "all", label: () => t("live.catAll") },
    { id: "identity", label: () => t("live.catIdentity") },
    { id: "logos", label: () => t("live.catLogos") },
    { id: "timing", label: () => t("live.catTiming") },
    { id: "messages", label: () => t("live.catMessages") },
    { id: "extra", label: () => t("live.catExtra") },
];
const HOTKEY_META = [
    { key: "presenter", kind: "lower", fa: "مجری", en: "Host" },
    { key: "guest", kind: "lower", fa: "مهمان", en: "Guest" },
    { key: "website", kind: "social", fa: "وب‌سایت", en: "Web" },
    { key: "instagram", kind: "social", fa: "اینستاگرام", en: "IG" },
    { key: "sponsor", kind: "sponsor", fa: "حامی", en: "Sponsor" },
    { key: "ticker", kind: "ticker", fa: "اطلاعیه", en: "Ticker" },
    { key: "qr", kind: "qr", fa: "QR", en: "QR" },
];
export function createLiveWorkspace(deps) {
    let activeCat = "all";
    let lastSnapshot = null;
    let lastConfig = null;
    let lastOnline = false;
    const filterBar = document.getElementById("cue-filter-bar");
    const pillsHost = document.getElementById("live-onair-pills");
    const hotkeyHost = document.getElementById("live-hotkey-bar");
    document.getElementById("live-open-content")?.addEventListener("click", deps.onOpenContent);
    document.getElementById("live-open-graphics")?.addEventListener("click", deps.onOpenGraphics);
    const renderFilters = () => {
        if (!filterBar)
            return;
        filterBar.replaceChildren();
        for (const def of FILTER_DEFS) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `cue-filter-pill${activeCat === def.id ? " is-active" : ""}`;
            btn.setAttribute("aria-pressed", String(activeCat === def.id));
            btn.textContent = def.label();
            btn.addEventListener("click", () => {
                activeCat = def.id;
                deps.onFilterCategory(def.id);
                renderFilters();
            });
            filterBar.append(btn);
        }
    };
    const renderQuickBar = () => {
        const en = document.documentElement.lang === "en";
        const activeEntries = Object.values(lastSnapshot?.graphics ?? {});
        const kindLabels = getKinds(lastConfig?.brand?.builtInBrand, en);
        const activeKinds = new Set(activeEntries.map((g) => g.kind));
        if (pillsHost) {
            pillsHost.replaceChildren();
            if (lastOnline && (activeEntries.length > 0 || (lastSnapshot?.live && !activeEntries.some((g) => g.full)))) {
                for (const item of activeEntries) {
                    const chip = document.createElement("button");
                    chip.type = "button";
                    chip.className = "live-pill-chip is-onair";
                    chip.title = t("live.hideLayerHint");
                    const txt = document.createElement("span");
                    txt.textContent = kindLabels[item.kind] || item.kind;
                    chip.append(txt, icon("close"));
                    chip.addEventListener("click", () => deps.onHideKind(item.kind));
                    pillsHost.append(chip);
                }
                if (lastSnapshot?.live && !activeEntries.some((g) => g.full)) {
                    const liveChip = document.createElement("button");
                    liveChip.type = "button";
                    liveChip.className = "live-pill-chip is-onair";
                    liveChip.title = t("live.hideLayerHint");
                    const txt = document.createElement("span");
                    txt.textContent = "LIVE";
                    liveChip.append(txt, icon("close"));
                    liveChip.addEventListener("click", () => deps.onHideKind("live"));
                    pillsHost.append(liveChip);
                }
            }
            else {
                const idle = document.createElement("span");
                idle.className = "live-pill-idle";
                idle.textContent = t("live.noOnAir");
                pillsHost.append(idle);
            }
        }
        if (hotkeyHost) {
            hotkeyHost.replaceChildren();
            const configuredKeys = lastConfig?.keys || {};
            for (const meta of HOTKEY_META) {
                const keyStr = configuredKeys[meta.key];
                if (!keyStr)
                    continue;
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `live-hotkey-btn${activeKinds.has(meta.kind) ? " is-active" : ""}`;
                btn.disabled = !lastOnline;
                const kbd = document.createElement("kbd");
                kbd.textContent = keyStr;
                const lbl = document.createElement("span");
                lbl.textContent = en ? meta.en : meta.fa;
                btn.append(lbl, kbd);
                btn.addEventListener("click", () => deps.onTriggerCueKey(meta.key));
                hotkeyHost.append(btn);
            }
        }
    };
    const relocalize = () => {
        const map = [
            ["live-title", () => t("live.cueDeckTitle")],
            ["live-subtitle", () => t("live.cueDeckSub")],
            ["preview-title", () => t("live.previewTitle")],
            ["guides-label", () => t("live.guides")],
            ["test-exit-label", () => t("live.testExit")],
            ["clear-preview-label", () => t("live.clearPreview")],
            ["activity-onair-label", () => t("live.onAir")],
            ["activity-queued-label", () => t("live.queued")],
            ["live-obs-note", () => t("live.obsNote")],
            ["live-manual-label", () => t("live.manualBadge")],
            ["live-quick-title", () => t("live.quickTitle")],
            ["live-open-content-label", () => t("live.openContent")],
            ["live-open-graphics-label", () => t("live.openGraphics")],
        ];
        for (const [id, fn] of map) {
            const node = document.getElementById(id);
            if (node)
                node.textContent = fn();
        }
        renderFilters();
        renderQuickBar();
    };
    relocalize();
    return {
        relocalize,
        setCategory(cat) {
            activeCat = cat;
            deps.onFilterCategory(cat);
            renderFilters();
        },
        updateStatus(snapshot, config, online) {
            lastSnapshot = snapshot;
            lastConfig = config;
            lastOnline = online;
            renderQuickBar();
        },
    };
}

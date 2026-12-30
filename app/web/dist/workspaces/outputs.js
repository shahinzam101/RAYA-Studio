import { checkHealth } from "../../api.js";
import { postPreviewOptions } from "../../preview-model.js";
import { icon } from "../../studio-ui.js";
import { bidiIsolate, t } from "../i18n.js";
export function createOutputsWorkspace(deps) {
    const { root, bridge, workspaceState } = deps;
    let integrations = [];
    let loadedIntegrations = false;
    let confFrame = null;
    const refresh = () => {
        if (confFrame && !root.hidden)
            deps.paintMonitor(confFrame, workspaceState.get().confidenceSource);
    };
    const ensureIntegrations = async () => {
        if (loadedIntegrations)
            return;
        loadedIntegrations = true;
        integrations = await bridge.listIntegrations();
        if (!root.hidden)
            render();
    };
    const statusText = (st) => {
        switch (st) {
            case "connected":
                return t("outputs.statusConnected");
            case "disconnected":
                return t("outputs.statusDisconnected");
            case "error":
                return t("outputs.statusError");
            default:
                return t("outputs.statusUnavailable");
        }
    };
    const render = () => {
        if (root.hidden)
            return;
        root.replaceChildren();
        const wsState = workspaceState.get();
        const base = bridge.getServerBaseUrl();
        const wsUrl = bridge.getWebSocketUrl("overlay");
        const head = document.createElement("header");
        head.className = "ws-header";
        const hCopy = document.createElement("div");
        const h1 = document.createElement("h1");
        h1.textContent = t("outputs.title");
        const sub = document.createElement("p");
        sub.textContent = t("outputs.subtitle");
        hCopy.append(h1, sub);
        head.append(hCopy);
        root.append(head);
        const grid = document.createElement("div");
        grid.className = "outputs-grid";
        const confPanel = document.createElement("section");
        confPanel.className = "ws-section";
        const confHead = document.createElement("div");
        confHead.className = "ws-section-head";
        const cTitle = document.createElement("h2");
        cTitle.textContent = t("outputs.confidenceTitle");
        const cControls = document.createElement("div");
        cControls.className = "confidence-bar";
        const srcSelect = document.createElement("select");
        srcSelect.className = "ws-compact-select";
        const oPrev = new Option(t("outputs.sourcePreview"), "preview");
        const oLive = new Option(t("outputs.sourceOverlay"), "overlay");
        srcSelect.append(oPrev, oLive);
        srcSelect.value = wsState.confidenceSource;
        srcSelect.addEventListener("change", () => {
            const next = srcSelect.value === "overlay" ? "overlay" : "preview";
            workspaceState.update({ confidenceSource: next });
            render();
        });
        const alphaLbl = document.createElement("label");
        alphaLbl.className = "switch-label";
        const alphaChk = document.createElement("input");
        alphaChk.type = "checkbox";
        alphaChk.checked = wsState.confidenceChecker;
        alphaChk.addEventListener("change", () => {
            workspaceState.update({ confidenceChecker: alphaChk.checked });
            frameWrap.classList.toggle("is-checker", alphaChk.checked);
            if (confFrame) {
                postPreviewOptions(confFrame, {
                    background: alphaChk.checked ? "checker" : "black",
                    guides: false,
                    safeArea: false,
                    pauseAmbient: false,
                });
            }
        });
        const alphaSpan = document.createElement("span");
        alphaSpan.textContent = t("outputs.alphaToggle");
        alphaLbl.append(alphaChk, alphaSpan);
        const popBtn = document.createElement("button");
        popBtn.type = "button";
        popBtn.className = "quiet";
        popBtn.append(icon("external"));
        const popTxt = document.createElement("span");
        popTxt.textContent = t("outputs.popout");
        popBtn.append(popTxt);
        popBtn.addEventListener("click", () => {
            void bridge.openExternalURL(`${base}/${wsState.confidenceSource}`);
        });
        cControls.append(srcSelect, alphaLbl, popBtn);
        confHead.append(cTitle, cControls);
        const frameWrap = document.createElement("div");
        frameWrap.className = `viewfinder confidence-stage${wsState.confidenceChecker ? " is-checker" : ""}`;
        confFrame = document.createElement("iframe");
        confFrame.title = t("outputs.confidenceTitle");
        confFrame.style.background = "transparent";
        const bgParam = wsState.confidenceChecker ? "checker" : "black";
        confFrame.src = `/preview?mode=confidence&bg=${bgParam}&guides=0`;
        confFrame.addEventListener("load", refresh);
        confFrame.addEventListener("load", () => {
            if (confFrame) {
                postPreviewOptions(confFrame, {
                    background: workspaceState.get().confidenceChecker ? "checker" : "black",
                    guides: false,
                    safeArea: false,
                    pauseAmbient: false,
                });
            }
        });
        frameWrap.append(confFrame);
        const obsHint = document.createElement("p");
        obsHint.className = "project-meta";
        obsHint.textContent = t("outputs.obsSpec");
        confPanel.append(confHead, frameWrap, obsHint);
        const sideCol = document.createElement("div");
        sideCol.className = "ws-section";
        const epPanel = document.createElement("section");
        epPanel.className = "settings-group";
        const epHead = document.createElement("div");
        epHead.className = "settings-group-head";
        const epTitle = document.createElement("h2");
        epTitle.textContent = t("outputs.endpoints");
        const healthBtn = document.createElement("button");
        healthBtn.type = "button";
        healthBtn.className = "quiet";
        healthBtn.textContent = t("outputs.checkHealth");
        healthBtn.addEventListener("click", async () => {
            try {
                const res = await checkHealth();
                deps.notify(t("outputs.healthOk", { ms: res.latencyMs }));
            }
            catch {
                deps.notify(t("outputs.healthFail"), true);
            }
        });
        epHead.append(epTitle, healthBtn);
        epPanel.append(epHead);
        const endpoints = [
            { label: t("outputs.endpointOverlay"), url: `${base}/overlay`, openable: true },
            { label: t("outputs.endpointPreview"), url: `${base}/preview`, openable: true },
            { label: t("outputs.endpointDock"), url: `${base}/control`, openable: true },
            { label: t("outputs.endpointWs"), url: wsUrl },
            { label: t("outputs.endpointHealth"), url: `${base}/health`, openable: true },
        ];
        const epList = document.createElement("div");
        epList.className = "ws-table";
        for (const ep of endpoints) {
            const row = document.createElement("div");
            row.className = "output-endpoint-row";
            const copy = document.createElement("div");
            copy.className = "output-endpoint-info";
            const lbl = document.createElement("strong");
            lbl.className = "output-endpoint-title";
            lbl.textContent = ep.label;
            const urlNode = bidiIsolate(ep.url, "ltr");
            urlNode.className = "output-endpoint-url mono";
            copy.append(lbl, urlNode);
            const btns = document.createElement("div");
            btns.className = "output-endpoint-actions";
            const cBtn = document.createElement("button");
            cBtn.type = "button";
            cBtn.className = "quiet";
            cBtn.textContent = t("common.copy");
            cBtn.addEventListener("click", async () => {
                if (await bridge.copyText(ep.url))
                    deps.notify(t("common.copied"));
            });
            btns.append(cBtn);
            if (ep.openable) {
                const oBtn = document.createElement("button");
                oBtn.type = "button";
                oBtn.className = "text-btn";
                oBtn.append(icon("external"));
                oBtn.title = t("common.open");
                oBtn.addEventListener("click", () => void bridge.openExternalURL(ep.url));
                btns.append(oBtn);
            }
            row.append(copy, btns);
            epList.append(row);
        }
        epPanel.append(epList);
        const intPanel = document.createElement("section");
        intPanel.className = "settings-group";
        const intTitle = document.createElement("div");
        intTitle.className = "settings-group-head";
        const intH = document.createElement("h2");
        intH.textContent = t("outputs.integrations");
        intTitle.append(intH);
        intPanel.append(intTitle);
        const intList = document.createElement("div");
        intList.className = "ws-table";
        const listToShow = integrations.length
            ? integrations
            : [
                { id: "obs-ws", name: "OBS WebSocket", kind: "obs", status: "unavailable" },
                { id: "rundown", name: "Rundown Sync", kind: "rundown", status: "unavailable" },
                { id: "teleprompter", name: "Teleprompter", kind: "prompter", status: "unavailable" },
                { id: "remote", name: "Remote Control", kind: "remote", status: "unavailable" },
                { id: "displays", name: "Secondary Displays", kind: "display", status: "unavailable" },
            ];
        for (const item of listToShow) {
            const row = document.createElement("div");
            row.className = "integration-row";
            const copy = document.createElement("div");
            copy.className = "integration-copy";
            const nm = document.createElement("strong");
            nm.textContent = item.name;
            copy.append(nm);
            const badge = document.createElement("span");
            badge.className = `badge${item.status === "connected" ? " badge-live" : item.status === "error" ? " badge-error" : ""}`;
            badge.textContent = statusText(item.status);
            row.append(copy, badge);
            intList.append(row);
        }
        intPanel.append(intList);
        sideCol.append(epPanel, intPanel);
        grid.append(confPanel, sideCol);
        root.append(grid);
    };
    return {
        refresh,
        render,
        activate() {
            void ensureIntegrations();
            render();
        },
        deactivate() {
            if (confFrame) {
                confFrame.src = "about:blank";
                confFrame.remove();
                confFrame = null;
            }
        },
    };
}

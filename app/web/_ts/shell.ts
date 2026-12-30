import type { DesktopBridge } from "./wails-bridge.js";
import type { WorkspaceViewId } from "./types/studio.js";
import { icon } from "../studio-ui.js";
import { formatNumber, getLocale, t, type TranslationKey } from "./i18n.js";

export interface NavItemDef {
  id: WorkspaceViewId;
  labelKey: TranslationKey;
  iconName: string;
  shortcut: string;
  separatorBefore?: boolean;
}

export const NAV_ITEMS: readonly NavItemDef[] = [
  { id: "home", labelKey: "nav.home", iconName: "home", shortcut: "Ctrl+1" },
  { id: "live", labelKey: "nav.live", iconName: "live", shortcut: "Ctrl+2" },
  { id: "graphics", labelKey: "nav.graphics", iconName: "design", shortcut: "Ctrl+3" },
  { id: "projects", labelKey: "nav.projects", iconName: "folder", shortcut: "Ctrl+4" },
  { id: "media", labelKey: "nav.media", iconName: "image", shortcut: "Ctrl+5" },
  { id: "outputs", labelKey: "nav.outputs", iconName: "monitor", shortcut: "Ctrl+6" },
  { id: "settings", labelKey: "nav.settings", iconName: "setup", shortcut: "Ctrl+7", separatorBefore: true },
];

export interface ShellController {
  setActiveView(view: WorkspaceViewId): void;
  setRailCollapsed(collapsed: boolean): void;
  setLiveIndicator(live: boolean): void;
  updateTitlebarStatus(opts: { online: boolean; onAir: boolean; themeIcon: string; themeTitle: string }): void;
  updateStatusbar(opts: {
    host: string;
    online: boolean;
    overlays: number;
    saveState: "saved" | "dirty" | "saving" | "conflict";
    pgmLabel: string;
    version: string;
    missingMediaCount: number;
    driveWarning: boolean;
  }): void;
  updateMaximizeIcon(): Promise<void>;
  relocalize(): void;
}

export function createShell(opts: {
  bridge: DesktopBridge;
  onNavigate(view: WorkspaceViewId): void;
  onOpenPalette(): void;
  onToggleRail(): void;
  onCycleTheme(): void;
  onToggleLocale(): void;
  onOpenProjects(): void;
  onHideAll(): void;
  onQuit(): void;
}): ShellController {
  const { bridge } = opts;
  const appBody = document.getElementById("app-body")!;
  const navRail = document.getElementById("nav-rail")!;
  const navList = document.getElementById("nav-list")!;
  const titlebar = document.getElementById("app-titlebar");
  const railToggle = document.getElementById("rail-toggle") as HTMLButtonElement | null;
  const paletteTrigger = document.getElementById("palette-trigger") as HTMLButtonElement | null;
  const paletteLabel = document.getElementById("palette-trigger-label");
  const titleLiveChip = document.getElementById("title-live-chip");
  const titleLiveLabel = document.getElementById("title-live-label");
  const themeBtn = document.getElementById("app-theme-toggle") as HTMLButtonElement | null;
  const localeBtn = document.getElementById("locale-toggle") as HTMLButtonElement | null;
  const winControls = document.getElementById("window-controls");
  const winMin = document.getElementById("win-min");
  const winMax = document.getElementById("win-max");
  const winClose = document.getElementById("win-close");
  const projectSwitcher = document.getElementById("project-switcher");
  const clearBtn = document.getElementById("clear");
  const brandHome = document.getElementById("brand-home");

  // Statusbar refs
  const sbServerDot = document.getElementById("sb-server-dot");
  const sbHost = document.getElementById("sb-host");
  const sbWs = document.getElementById("sb-ws");
  const sbObs = document.getElementById("sb-obs");
  const sbSave = document.getElementById("sb-save");
  const sbPgm = document.getElementById("sb-pgm");
  const sbAlert = document.getElementById("sb-alert");
  const sbVersion = document.getElementById("sb-version");

  const navButtons = new Map<WorkspaceViewId, HTMLButtonElement>();
  let liveDotEl: HTMLElement | null = null;
  let currentView: WorkspaceViewId = "live";
  let isCollapsed = false;

  // Stamp runtime attribute for @product-designer CSS rules
  document.documentElement.dataset.runtime = bridge.env;

  // Build 7-item functional nav rail
  const buildNav = () => {
    navList.replaceChildren();
    navButtons.clear();
    for (const item of NAV_ITEMS) {
      if (item.separatorBefore) {
        const spacer = document.createElement("div");
        spacer.className = "nav-rail-spacer";
        const sep = document.createElement("div");
        sep.className = "nav-rail-divider";
        sep.setAttribute("role", "separator");
        navList.append(spacer, sep);
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-rail-item";
      btn.dataset.nav = item.id;
      btn.dataset.shortcut = item.shortcut;
      btn.setAttribute("title", `${t(item.labelKey)} (${item.shortcut})`);
      btn.append(icon(item.iconName));
      const label = document.createElement("span");
      label.className = "nav-rail-item-label";
      label.textContent = t(item.labelKey);
      btn.append(label);
      if (item.id === "live") {
        liveDotEl = document.createElement("span");
        liveDotEl.className = "nav-rail-live-dot";
        liveDotEl.hidden = true;
        btn.append(liveDotEl);
      }
      btn.addEventListener("click", () => opts.onNavigate(item.id));
      navList.append(btn);
      navButtons.set(item.id, btn);
      if (item.id === "live") {
        for(const [id,title,glyph] of [["captions-open","زیرنویس","captions"],["podcast-open","پادکست","podcast"],["present-open","ارائه","monitor"],["tablet-open","تله‌پرامپتر","message"]] as const){
          const entry=document.createElement("button");
          entry.className="nav-rail-item";
          entry.id=id;
          entry.title=title;
          const name=document.createElement("span");
          name.className="nav-rail-item-label";
          name.textContent=title;
          entry.append(icon(glyph),name);
          navList.append(entry);
        }
      }
    }
    setActiveView(currentView);
  };

  const setActiveView = (view: WorkspaceViewId) => {
    currentView = view;
    for (const [id, btn] of navButtons) {
      if (id === view) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    }
  };

  const setRailCollapsed = (collapsed: boolean) => {
    isCollapsed = collapsed;
    appBody.classList.toggle("is-rail-collapsed", collapsed);
    navRail.classList.toggle("is-collapsed", collapsed);
    if (railToggle) {
      const label = railToggle.querySelector(".nav-rail-collapse-label");
      if (label) label.textContent = t(collapsed ? "nav.expand" : "nav.collapse");
      railToggle.title = `${t(collapsed ? "nav.expand" : "nav.collapse")} (Ctrl+B)`;
      railToggle.setAttribute("aria-expanded", String(!collapsed));
    }
  };

  const updateMaximizeIcon = async () => {
    if (!winMax || !bridge.isDesktop) return;
    const maximized = await bridge.windowIsMaximized();
    winMax.replaceChildren(icon(maximized ? "restore" : "maximize"));
    winMax.title = t(maximized ? "title.restore" : "title.max");
    winMax.setAttribute("aria-label", winMax.title);
  };

  // Wire desktop window chrome (hidden in Chrome/OBS Dock)
  if (winControls) {
    winControls.hidden = !bridge.isDesktop;
    titlebar?.classList.toggle("has-win-controls", bridge.isDesktop);
    if (bridge.isDesktop) {
      document.body.classList.add("is-desktop-shell");
      winMin?.replaceChildren(icon("minimize"));
      winClose?.replaceChildren(icon("close"));
      winMin?.addEventListener("click", () => void bridge.windowMinimize());
      winMax?.addEventListener("click", () => {
        void bridge.windowToggleMaximize().then(() => updateMaximizeIcon());
      });
      winClose?.addEventListener("click", () => opts.onQuit());
      window.addEventListener("resize", () => void updateMaximizeIcon());
      void updateMaximizeIcon();
    } else {
      // Still keep full-viewport desktop layout in browser/OBS dock for consistency
      document.body.classList.add("is-desktop-shell");
    }
  }
  if (bridge.isObsDock) {
    document.documentElement.classList.add("is-obs-dock");
  }

  // Wire static chrome actions
  brandHome?.addEventListener("click", (e) => {
    e.preventDefault();
    opts.onNavigate("home");
  });
  railToggle?.addEventListener("click", opts.onToggleRail);
  paletteTrigger?.addEventListener("click", opts.onOpenPalette);
  themeBtn?.addEventListener("click", opts.onCycleTheme);
  localeBtn?.addEventListener("click", opts.onToggleLocale);
  projectSwitcher?.addEventListener("click", opts.onOpenProjects);
  clearBtn?.addEventListener("click", opts.onHideAll);

  const relocalize = () => {
    for (const item of NAV_ITEMS) {
      const btn = navButtons.get(item.id);
      if (!btn) continue;
      const label = btn.querySelector(".nav-rail-item-label");
      const text = t(item.labelKey);
      if (label) label.textContent = text;
      btn.title = `${text} (${item.shortcut})`;
    }
    if (paletteLabel) paletteLabel.textContent = t("title.search");
    if (localeBtn) {
      localeBtn.textContent = getLocale() === "fa" ? "EN" : "FA";
      localeBtn.title = t("title.locale");
      localeBtn.setAttribute("aria-label", t("title.locale"));
    }
    if (projectSwitcher) projectSwitcher.title = t("title.projects");
    if (clearBtn) {
      const lbl = clearBtn.querySelector(".btn-label");
      if (lbl) lbl.textContent = t("title.hideAll");
      clearBtn.title = `${t("title.hideAll")} (Ctrl+Shift+Backspace)`;
    }
    if (winMin) winMin.title = t("title.min");
    if (winClose) winClose.title = t("title.close");
    void updateMaximizeIcon();
    setRailCollapsed(isCollapsed);
  };

  buildNav();
  relocalize();

  return {
    setActiveView,
    setRailCollapsed,
    setLiveIndicator(live) {
      if (liveDotEl) liveDotEl.hidden = !live;
    },
    updateTitlebarStatus({ online, onAir, themeIcon, themeTitle }) {
      if (titleLiveChip && titleLiveLabel) {
        titleLiveChip.classList.toggle("is-online", online && !onAir);
        titleLiveChip.classList.toggle("is-on-air", online && onAir);
        titleLiveChip.classList.toggle("is-offline", !online);
        titleLiveLabel.textContent = !online
          ? t("title.statusOffline")
          : onAir
            ? t("title.statusLive")
            : t("title.statusIdle");
      }
      if (themeBtn) {
        const nextSvg = icon(themeIcon);
        const existing = themeBtn.querySelector("svg.ico");
        if (existing) existing.replaceWith(nextSvg);
        else themeBtn.prepend(nextSvg);
        themeBtn.title = themeTitle;
        themeBtn.setAttribute("aria-label", themeTitle);
      }
    },
    updateStatusbar({ host, online, overlays, saveState, pgmLabel, version, missingMediaCount, driveWarning }) {
      if (sbServerDot) sbServerDot.classList.toggle("is-online", online);
      if (sbHost) sbHost.textContent = host;
      if (sbWs) {
        sbWs.textContent = online ? t("status.wsOk") : t("status.wsDown");
        sbWs.classList.toggle("is-online", online);
        sbWs.classList.toggle("is-error", !online);
      }
      if (sbObs) {
        const obsLabel = document.createElement("bdi");
        obsLabel.dir = "ltr";
        obsLabel.textContent = t("status.obsCount", { count: formatNumber(online ? overlays : 0) });
        sbObs.replaceChildren(obsLabel);
        sbObs.classList.toggle("is-online", online && overlays > 0);
      }
      if (sbSave) {
        const saveKey =
          saveState === "saving"
            ? "status.saving"
            : saveState === "dirty"
              ? "status.dirty"
              : saveState === "conflict"
                ? "status.conflict"
                : "status.saved";
        sbSave.textContent = t(saveKey);
        sbSave.classList.toggle("is-warning", saveState === "dirty" || saveState === "conflict");
      }
      if (sbPgm) {
        const keyBdi = document.createElement("bdi");
        keyBdi.dir = "ltr";
        keyBdi.textContent = "PGM:";
        const valBdi = document.createElement("bdi");
        valBdi.dir = "auto";
        valBdi.textContent = pgmLabel || t("status.transparent");
        sbPgm.replaceChildren(keyBdi, " ", valBdi);
      }
      if (sbAlert) {
        const alerts: string[] = [];
        if (driveWarning) alerts.push(t("status.driveWarn"));
        if (missingMediaCount > 0) alerts.push(t("status.missingMedia", { count: formatNumber(missingMediaCount) }));
        sbAlert.hidden = alerts.length === 0;
        sbAlert.textContent = alerts.join(" · ");
      }
      if (sbVersion && version) sbVersion.textContent = version.startsWith("v") ? version : `v${version}`;
    },
    updateMaximizeIcon,
    relocalize,
  };
}

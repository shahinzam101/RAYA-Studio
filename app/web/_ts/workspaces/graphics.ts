import type { PreviewLayerMeta, PreviewOptionsPayload, PreviewStageState, ProjectConfig } from "../types/studio.js";
import { normalizePersianSearch } from "../../form-primitives.js";
import { icon } from "../../studio-ui.js";
import { t } from "../i18n.js";

export interface LegacyLayoutEditor {
  activate(next: boolean): void;
  refresh(): void;
  relocalize(): void;
  selectModule(key: string, itemIndex?: number): void;
  getSelectedModule(): string;
  setHiddenMark(key: "event" | "university", hidden: boolean): void;
  isMarkHidden(key: "event" | "university"): boolean;
  outline(): void;
}

export interface GraphicsWorkspaceDeps {
  layersListEl: HTMLElement;
  designer: LegacyLayoutEditor;
  getDraft(): ProjectConfig | null;
  onBackgroundChange(bg: "simulated" | "checker" | "black"): void;
  onSafeAreaToggle(enabled: boolean): void;
  getInitialBackground(): "simulated" | "checker" | "black";
  getInitialSafeArea(): boolean;
  onApplyPreviewOptions(opts: PreviewOptionsPayload): void;
  onEditContent(sectionId: string): void;
}

export interface GraphicsWorkspaceController {
  updatePaintedLayers(layers: PreviewLayerMeta[], state?: PreviewStageState | null): void;
  refreshLayerCatalog(): void;
  relocalize(): void;
  activate(): void;
}

type GroupId = "logos" | "overlays" | "messages" | "scenes";

interface CatalogItem {
  key: string;
  labelFa: string;
  labelEn: string;
  kind: string;
  group: GroupId;
  sectionId: string;
  iconName: string;
}

const GROUP_ORDER: Array<{ id: GroupId; titleKey: () => string }> = [
  { id: "logos", titleKey: () => t("graphics.grpBrand") },
  { id: "overlays", titleKey: () => t("graphics.grpLower") },
  { id: "messages", titleKey: () => t("graphics.grpMessage") },
  { id: "scenes", titleKey: () => t("graphics.grpTiming") },
];

const CATALOG: readonly CatalogItem[] = [
  { key: "event", labelFa: "لوگوی اصلی", labelEn: "Primary Logo", kind: "event", group: "logos", sectionId: "branding", iconName: "mark" },
  { key: "university", labelFa: "لوگوی دوم", labelEn: "Secondary Logo", kind: "university", group: "logos", sectionId: "branding", iconName: "mark" },
  { key: "host", labelFa: "معرفی مجری", labelEn: "Host Lower Third", kind: "lower", group: "overlays", sectionId: "guests", iconName: "person" },
  { key: "guest", labelFa: "معرفی مهمان", labelEn: "Guest Lower Third", kind: "lower", group: "overlays", sectionId: "guests", iconName: "group" },
  { key: "social", labelFa: "شبکه‌های اجتماعی", labelEn: "Social Links", kind: "social", group: "overlays", sectionId: "social", iconName: "stack" },
  { key: "message-bar", labelFa: "نوار زیرنویس", labelEn: "Subtitle Bar", kind: "message", group: "messages", sectionId: "messageLook", iconName: "message" },
  { key: "message-crawl", labelFa: "متن روان", labelEn: "News Crawl", kind: "message", group: "messages", sectionId: "messageLook", iconName: "message" },
  { key: "message-highlight", labelFa: "اطلاعیهٔ برجسته", labelEn: "Highlight", kind: "message", group: "messages", sectionId: "messageLook", iconName: "message" },
  { key: "message-popup", labelFa: "پیام کوتاه", labelEn: "Popup", kind: "message", group: "messages", sectionId: "messageLook", iconName: "message" },
  { key: "sponsor", labelFa: "لوگوی حامی", labelEn: "Sponsor Logo", kind: "sponsor", group: "scenes", sectionId: "sponsors", iconName: "sponsor" },
  { key: "qr", labelFa: "کد QR", labelEn: "QR Code", kind: "qr", group: "scenes", sectionId: "graphics", iconName: "qr" },
  { key: "segment", labelFa: "عنوان برنامه", labelEn: "Segment Title", kind: "segment", group: "scenes", sectionId: "graphics", iconName: "segment" },
  { key: "ticker", labelFa: "اطلاعیه", labelEn: "Ticker", kind: "ticker", group: "scenes", sectionId: "graphics", iconName: "message" },
  { key: "countdown", labelFa: "شمارش روی تصویر", labelEn: "Overlay Timer", kind: "countdown", group: "scenes", sectionId: "countdown", iconName: "clock" },
  { key: "countdownFull", labelFa: "شمارش تمام‌صفحه", labelEn: "Full Countdown", kind: "countdown", group: "scenes", sectionId: "countdown", iconName: "clock" },
  { key: "screen", labelFa: "صحنه‌های تمام‌صفحه", labelEn: "Fullscreen Slates", kind: "screen", group: "scenes", sectionId: "slates", iconName: "expand" },
];

export function catalogSectionId(moduleKey: string): string {
  return CATALOG.find((c) => c.key === moduleKey)?.sectionId ?? "branding";
}

export function createGraphicsWorkspace(deps: GraphicsWorkspaceDeps): GraphicsWorkspaceController {
  const { layersListEl, designer } = deps;
  const bgSelect = document.getElementById("design-bg-select") as HTMLSelectElement | null;
  const safeCheck = document.getElementById("design-safe-area") as HTMLInputElement | null;

  const search = document.getElementById("layer-search") as HTMLInputElement;
  const anchor = document.getElementById("design-anchor") as HTMLSelectElement;
  const points = document.getElementById("anchor-grid")!;
  const zoom = document.getElementById("canvas-zoom") as HTMLSelectElement;
  const stage = document.getElementById("graphics-canvas-slot")!;
  // The iframe scales its stage after layout. Measure bounds after that resize.
  new ResizeObserver(() => {
    if (stage.clientWidth) requestAnimationFrame(() => designer.outline());
  }).observe(document.getElementById("shared-viewfinder")!);
  const expand = document.getElementById("canvas-expand")!;
  const motion = document.getElementById("motion-tests")!;
  motion.append(document.getElementById("design-replay")!, document.getElementById("design-exit")!);
  zoom.addEventListener("change", () => {
    stage.style.setProperty("--magnification", zoom.value);
    stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
    stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
    designer.outline();
  });
  expand.addEventListener("click", () => {
    const wide = stage.closest(".graphics-split")!.classList.toggle("canvas-only");
    expand.setAttribute("aria-pressed", String(wide));
    updateLabels();
    designer.outline();
  });
  function updateLabels() {
    const en = document.documentElement.lang === "en";
    search.placeholder = en ? "Find a layer" : "جست‌وجوی لایه";
    search.setAttribute("aria-label", search.placeholder);
    zoom.setAttribute("aria-label", en ? "Canvas zoom" : "بزرگ‌نمایی بوم");
    zoom.options[0]!.text = en ? "Fit" : "اندازهٔ بوم";
    const wide = expand.getAttribute("aria-pressed") === "true";
    expand.querySelector("span:last-child")!.textContent = wide
      ? (en ? "Show panels" : "بازگشت پنل‌ها") : (en ? "Canvas only" : "فقط بوم");
    points.setAttribute("aria-label", t("graphics.anchor"));
    points.replaceChildren();
    for (const option of anchor.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.title = option.text;
      button.setAttribute("aria-label", option.text);
      button.dataset.point = option.value;
      button.addEventListener("click", () => {
        anchor.value = option.value;
        anchor.dispatchEvent(new Event("change", { bubbles: true }));
        syncAnchor();
      });
      points.append(button);
    }
    syncAnchor();
  }
  function syncAnchor() {
    for (const button of points.querySelectorAll("button")) {
      button.disabled = anchor.disabled;
      button.setAttribute("aria-pressed", String(button.dataset.point === anchor.value));
    }
  }
  anchor.addEventListener("change", syncAnchor);
  search.addEventListener("input", () => renderLayers());
  let paintedLayers: PreviewLayerMeta[] = [];

  if (bgSelect) {
    bgSelect.value = deps.getInitialBackground();
    bgSelect.addEventListener("change", () => {
      const val = bgSelect.value === "checker" || bgSelect.value === "black" ? bgSelect.value : "simulated";
      deps.onBackgroundChange(val);
    });
  }
  if (safeCheck) {
    safeCheck.checked = deps.getInitialSafeArea();
    safeCheck.addEventListener("change", () => {
      deps.onSafeAreaToggle(safeCheck.checked);
    });
  }

  document.getElementById("design-edit-content")?.addEventListener("click", () => {
    deps.onEditContent(catalogSectionId(designer.getSelectedModule()));
  });

  const labelFor = (item: CatalogItem): string => {
    const draft = deps.getDraft();
    const isI2P = draft?.brand?.builtInBrand === "i2p";
    const en = document.documentElement.lang === "en";
    if (item.key === "event" && isI2P) return en ? "I2P Logo" : "لوگوی I2P";
    if (item.key === "university" && isI2P) return en ? "Urmia Univ. Logo" : "لوگوی دانشگاه ارومیه";
    return en ? item.labelEn : item.labelFa;
  };

  const renderLayers = () => {
    syncAnchor();
    const needle = normalizePersianSearch(search.value.trim());
    const selectedKey = designer.getSelectedModule();
    const paintedMap = new Map<string, PreviewLayerMeta>();
    for (const layer of paintedLayers) {
      if (!paintedMap.has(layer.kind)) paintedMap.set(layer.kind, layer);
    }

    layersListEl.replaceChildren();

    const layerStateLabel = (st: string): string => {
      const en = document.documentElement.lang === "en";
      if (st === "entering") return en ? "entering" : "ورود";
      if (st === "leaving") return en ? "leaving" : "خروج";
      return en ? "active" : "فعال";
    };

    for (const group of GROUP_ORDER) {
      const items = CATALOG.filter((item) => item.group === group.id && normalizePersianSearch(labelFor(item)).includes(needle));
      if (!items.length) continue;

      const groupHead = document.createElement("div");
      groupHead.className = "layers-group-label";
      groupHead.textContent = group.titleKey();
      layersListEl.append(groupHead);

      for (const item of items) {
        const isHidden = (item.key === "event" || item.key === "university") && designer.isMarkHidden(item.key);
        const painted = paintedMap.get(item.kind);
        const isPaintedMatch = Boolean(painted) && (item.kind !== "message" || item.key === "message-bar");

        const row = document.createElement("div");
        row.className = `layer-row${selectedKey === item.key ? " is-selected" : ""}${isPaintedMatch ? " is-active" : ""}${isHidden ? " is-hidden-layer" : ""}`;
        row.tabIndex = 0;
        row.addEventListener("click", () => {
          designer.selectModule(item.key);
          renderLayers();
        });
        row.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            designer.selectModule(item.key);
            renderLayers();
          }
        });

        const ic = document.createElement("span");
        ic.className = "layer-row-icon";
        ic.append(icon(item.iconName));
        const label = document.createElement("span");
        label.className = "layer-row-label";
        label.textContent = labelFor(item);
        const zSpan = document.createElement("span");
        zSpan.className = "layer-row-z";
        zSpan.dir = "ltr";
        zSpan.textContent = isPaintedMatch && painted ? `z${painted.zIndex ?? 0}` : "";
        row.append(ic, label, zSpan);

        if (isPaintedMatch && painted) {
          const st = document.createElement("span");
          st.className = "badge badge-live";
          st.textContent = layerStateLabel(painted.state);
          row.append(st);
        }

        if (item.key === "event" || item.key === "university") {
          const visBtn = document.createElement("button");
          visBtn.type = "button";
          visBtn.className = "layer-row-toggle";
          visBtn.title = isHidden ? t("graphics.showLogo") : t("common.close");
          visBtn.append(icon(isHidden ? "slash" : "eye"));
          visBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            designer.setHiddenMark(item.key as "event" | "university", !isHidden);
            renderLayers();
          });
          row.append(visBtn);
        }

        layersListEl.append(row);
      }
    }
    if (!layersListEl.childElementCount) {
      const empty = document.createElement("p");
      empty.className = "empty-search";
      empty.textContent = document.documentElement.lang === "en" ? "No matching layers" : "لایه‌ای پیدا نشد";
      layersListEl.append(empty);
    }
  };

  const relocalize = () => {
    const labelMap: Array<[string, () => string]> = [
      ["layers-title", () => t("graphics.layersTitle")],
      ["inspector-title", () => t("graphics.inspectorTitle")],
      ["inspector-sub", () => t("graphics.inspectorSub")],
      ["design-edit-content-label", () => t("graphics.editContent")],
      ["design-module-label", () => t("graphics.element")],
      ["design-target-label", () => t("graphics.sceneTarget")],
      ["design-lockup-label", () => t("graphics.dualLockup")],
      ["design-anchor-label", () => t("graphics.anchor")],
      ["design-scale-label", () => t("graphics.scale")],
      ["design-spacing-label", () => t("graphics.logoSpacing")],
      ["design-opacity-label", () => t("graphics.opacity")],
      ["design-snap-label", () => t("graphics.snap")],
      ["design-bg-label", () => t("graphics.bgLabel")],
      ["design-safe-label", () => t("graphics.safeArea")],
    ];
    for (const [id, fn] of labelMap) {
      const el = document.getElementById(id);
      if (el) el.textContent = fn();
    }
    const btnMap: Array<[string, () => string]> = [
      ["design-replay", () => t("graphics.replay")],
      ["design-exit", () => t("graphics.exitTest")],
      ["design-playlist", () => t("graphics.sponsorPlaylist")],
      ["design-reset", () => t("graphics.resetPos")],
      ["design-reset-logos", () => t("graphics.resetLogos")],
    ];
    for (const [id, fn] of btnMap) {
      const el = document.getElementById(id);
      const lbl = el?.querySelector(".btn-label");
      if (lbl) lbl.textContent = fn();
      else if (el) el.textContent = fn();
    }
    if (bgSelect) {
      const optMap: Record<string, string> = {
        simulated: t("graphics.bgSimulated"),
        checker: t("graphics.bgChecker"),
        black: t("graphics.bgBlack"),
      };
      for (const opt of bgSelect.options) {
        if (optMap[opt.value]) opt.textContent = optMap[opt.value]!;
      }
    }
    designer.relocalize();
    updateLabels();
    renderLayers();
  };

  return {
    updatePaintedLayers(layers) {
      paintedLayers = Array.isArray(layers) ? layers : [];
      if (!layersListEl.closest("[hidden]")) renderLayers();
    },
    refreshLayerCatalog: renderLayers,
    relocalize,
    activate() {
      relocalize();
      renderLayers();
      deps.onApplyPreviewOptions({
        background: deps.getInitialBackground(),
        safeArea: deps.getInitialSafeArea(),
        pauseAmbient: false,
      });
    },
  };
}

import {
  anchors, anchorPoint, eventAgnosticLabels, getLogoVariants, logoLockup, moodsByOrder, resolvePlacement,
} from "./studio-ui.js";
import { messageModes } from "./message-desk.js";
import { options, setButtonLabel } from "./form-primitives.js";

const faPercent = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 });

export function layoutEditor(frame, getConfig, preview, changed) {
  const get = (id) => document.getElementById(id);
  const plane = get("design-plane");
  const box = get("design-outline");
  const module = get("design-module");
  const item = get("design-item");
  const anchor = options(get("design-anchor"), Object.entries(anchors));
  const target = get("design-target");
  const lockup = get("design-lockup");
  const variant = get("design-variant");
  const spacing = get("design-spacing");
  const x = get("design-x");
  const y = get("design-y");
  const scale = get("design-scale");
  const scaleValue = get("design-scale-value");
  const opacity = get("design-opacity");
  const visible = get("design-logo-visible");

  let active = false;
  let dragging;
  let playlist;
  let updateFrame;
  let outlineFrame;
  let replaying = false;
  let exiting = false;
  let selected = "";
  let currentBrandMode = "";
  let currentLocale = "";
  const hiddenOnDesign = new Set();

  function isEnglish() {
    return document.documentElement.lang === "en";
  }

  function formatPct(val) {
    const num = Math.round(Number(val || 1) * 100);
    return `${isEnglish() ? num : faPercent.format(num)}%`;
  }

  function getModules(brandMode) {
    const labels = eventAgnosticLabels(brandMode);
    if (isEnglish()) {
      return {
        host: "Host Lower Third",
        guest: "Guest Lower Third",
        social: "Social Links",
        event: brandMode === "i2p" ? "I2P Logo" : "Primary Logo",
        university: brandMode === "i2p" ? "Urmia Univ. Logo" : "Secondary Logo",
        sponsor: "Sponsor Logo",
        qr: "QR Code",
        countdown: "Overlay Countdown",
        countdownFull: "Fullscreen Countdown",
        message: "Message",
        "message-bar": "Subtitle Bar",
        "message-crawl": "News Crawl",
        "message-highlight": "Highlight Callout",
        "message-popup": "Corner Popup",
        segment: "Segment Title",
        ticker: "Ticker",
        screen: "Fullscreen Slates",
      };
    }
    return {
      host: "معرفی مجری",
      guest: "معرفی مهمان",
      social: "شبکه‌های اجتماعی",
      event: labels.event,
      university: labels.university,
      sponsor: "لوگوی حامی",
      qr: "کد QR",
      countdown: "شمارش روی تصویر",
      countdownFull: "شمارش تمام‌صفحه",
      ...Object.fromEntries(Object.entries(messageModes).map(([mode, label]) => ["message-" + mode, label])),
      segment: "عنوان برنامه",
      ticker: "اطلاعیه",
      screen: "صحنه‌های تمام‌صفحه",
    };
  }

  function getTargets(brandMode) {
    const labels = eventAgnosticLabels(brandMode);
    if (isEnglish()) {
      return {
        content: "Title, Subtitle & Timer",
        eventMark: brandMode === "i2p" ? "I2P Logo" : "Primary Logo",
        universityMark: brandMode === "i2p" ? "Urmia Univ. Logo" : "Secondary Logo",
      };
    }
    return {
      content: "عنوان، زیرعنوان و زمان",
      eventMark: labels.eventMark,
      universityMark: labels.universityMark,
    };
  }

  function syncBrandLabels(config) {
    const brandMode = config?.brand?.builtInBrand || "none";
    const loc = isEnglish() ? "en" : "fa";
    if (brandMode === currentBrandMode && loc === currentLocale && module.options.length) return;
    currentBrandMode = brandMode;
    currentLocale = loc;
    const prevModule = module.value || "host";
    const prevTarget = target.value || "content";
    const prevVariant = variant.value || "";
    const prevAnchor = anchor.value || "bottom-right";
    const anchorEntries = isEnglish()
      ? Object.keys(anchors).map((k) => [k, k.replaceAll("-", " ")])
      : Object.entries(anchors);
    options(anchor, anchorEntries);
    if (Array.from(anchor.options).some((opt) => opt.value === prevAnchor)) anchor.value = prevAnchor;
    options(module, Object.entries(getModules(brandMode)));
    if (Array.from(module.options).some((opt) => opt.value === prevModule)) module.value = prevModule;
    options(target, Object.entries(getTargets(brandMode)));
    if (Array.from(target.options).some((opt) => opt.value === prevTarget)) target.value = prevTarget;
    options(variant, [["" , isEnglish() ? "Studio Default" : "پیش‌فرض استودیو"], ...Object.entries(getLogoVariants(brandMode))]);
    if (Array.from(variant.options).some((opt) => opt.value === prevVariant)) variant.value = prevVariant;
    const lockupMap = isEnglish()
      ? [["", "Choose Lockup"], ["balanced", "Balanced Stage"], ["left", "Top-Left Corner"], ["right", "Top-Right Corner"], ["split", "Split Top Corners"]]
      : [["", "انتخاب چیدمان"], ["balanced", "ترکیب اصلی صحنه"], ["left", "گوشهٔ بالا چپ"], ["right", "گوشهٔ بالا راست"], ["split", "دو گوشهٔ بالا (جدا)"]];
    const prevLockup = lockup.value || "";
    options(lockup, lockupMap);
    lockup.value = prevLockup;
    const variantLabel = get("design-variant-label");
    if (variantLabel) variantLabel.textContent = isEnglish()
      ? `Primary Logo Variant`
      : `نسخهٔ ${eventAgnosticLabels(brandMode).event}`;
    const snapLbl = get("design-snap-label");
    if (snapLbl) snapLbl.textContent = isEnglish() ? "Snap to Guides" : "چفت‌شدن به راهنما";
    setButtonLabel(get("design-replay"), isEnglish() ? "Replay Motion" : "آزمون حرکت");
    setButtonLabel(get("design-exit"), isEnglish() ? "Test Exit" : "آزمون خروج");
    setButtonLabel(get("design-reset"), isEnglish() ? "Reset Position" : "جای پیش‌فرض");
    setButtonLabel(get("design-reset-logos"), isEnglish() ? "Reset Dual Logos" : "تراز و شفافیت پیش‌فرض لوگوها");
  }

  function choice() {
    const config = getConfig();
    if (!config) return;
    syncBrandLabels(config);
    const key = module.value;
    const index = Number(item.value || 0);
    const kind = key === "host" || key === "guest" ? "lower" : key === "countdownFull" ? "countdown" : key.startsWith("message-") ? "message" : key;
    const scene = key === "screen" ? config.slates[index] : key === "countdownFull" ? config.countdown : null;
    const part = scene ? target.value : "content";
    const mood = scene?.mood || (key === "screen" ? moodsByOrder[index] ?? "soon" : "countdown");
    return { config, key, index, kind, scene, part, mood };
  }

  function position(spec) {
    return resolvePlacement(spec, spec.config);
  }

  function savePosition(spec, value) {
    const { config, key, scene, part } = spec;
    const isSetupMutation = !!(scene && part !== "content") || key === "screen";
    if (scene && part !== "content") {
      scene.look ??= {};
      scene.look[part] ??= {};
      if (value) scene.look[part].layout = value;
      else delete scene.look[part].layout;
    } else if (key === "screen" && scene) {
      if (value) scene.layout = value;
      else delete scene.layout;
    } else {
      config.layouts ??= {};
      if (value) config.layouts[key] = value;
      else delete config.layouts[key];
    }
    changed(isSetupMutation ? "setup" : "design");
  }

  function syncChoices() {
    const spec = choice();
    if (!spec) return;
    const { key, config } = spec;
    const labels = eventAgnosticLabels(config?.brand?.builtInBrand);
    const indexed = (entries) => entries.map((entry, i) => [i, entry]);
    const picks = key === "guest" ? indexed(config.guests.map((g) => g.name)) :
      key === "screen" ? indexed(config.slates.map((s) => s.heading)) :
      key === "segment" ? indexed(config.segments) :
      key === "sponsor" ? config.sponsors.flatMap((s, i) => s.enabled && s.asset ? [[i, s.name || "حامی"]] : []) :
      key === "ticker" ? indexed(config.ticker.messages) : null;
    const previous = selected === key ? item.value : "";
    selected = key;
    get("design-item-field").hidden = !picks;
    get("design-item-label").textContent = key === "screen"
      ? (isEnglish() ? "Scene" : "صحنه")
      : key === "sponsor"
        ? (isEnglish() ? "Sponsor" : "حامی")
        : (isEnglish() ? "Preview Item" : "نمونهٔ پیش‌نمایش");
    options(item, picks?.length ? picks : [[0, isEnglish() ? "Default Sample" : "نمونهٔ پیش‌فرض"]]);
    if (picks?.some(([i]) => String(i) === previous)) item.value = previous;
    get("design-playlist").hidden = key !== "sponsor" || (picks?.length ?? 0) < 2;
    setButtonLabel(get("design-playlist"), playlist
      ? (isEnglish() ? "Stop Cycling" : "توقف پیش‌نمایش حامیان")
      : (isEnglish() ? "Cycle Sponsors" : "پیش‌نمایش چرخشی حامیان"));
    get("design-layer-field").hidden = key === "screen" || key === "countdownFull";
    get("design-layer-label").textContent = key === "event"
      ? (isEnglish() ? `Preview w/ ${labels.university}` : `پیش‌نمایش هم‌زمان با ${labels.university}`)
      : key === "university"
        ? (isEnglish() ? `Preview w/ ${labels.event}` : `پیش‌نمایش هم‌زمان با ${labels.event}`)
        : (isEnglish() ? "Preview with Logos" : "پیش‌نمایش با لوگوها");
    get("design-target-field").hidden = !choice()?.scene;
    get("design-lockup-field").hidden = !choice()?.scene;
    if (key === "event" || key === "university") get("design-layer").checked = true;
  }

  function syncFields(spec, p) {
    x.value = p.x;
    y.value = p.y;
    anchor.value = p.anchor;
    scale.value = scaleValue.value = p.scale;
    const logoPart = !!spec.scene && spec.part !== "content";
    const standaloneLogo = spec.key === "event" || spec.key === "university";
    const sponsor = spec.key === "sponsor" ? spec.config.sponsors[spec.index] : null;
    get("design-opacity-field").hidden = !(standaloneLogo || logoPart || sponsor);
    get("design-logo-visible-field").hidden = !(logoPart || standaloneLogo);
    get("design-logo-visible-label").textContent = logoPart
      ? (isEnglish() ? "Show Logo in Scene" : "نمایش این لوگو")
      : (isEnglish() ? "Show on Canvas" : "نمایش روی بوم پیش‌نمایش");
    const eventPart = spec.key === "event" || spec.part === "eventMark";
    get("design-variant-field").hidden = !eventPart;
    get("design-spacing-field").hidden = !logoPart;
    get("design-reset-logos").hidden = !(logoPart || standaloneLogo);
    variant.value = (spec.scene ? spec.scene.look?.logoVariant : spec.config.brand.logoVariant) ?? "";
    spacing.value = spec.scene?.look?.logoSpacing ?? 42;
    if (logoPart) {
      opacity.value = spec.scene.look?.[spec.part]?.opacity ?? 1;
      visible.checked = spec.part === "eventMark" ? spec.scene.logo : spec.scene.look?.university !== false;
    } else if (spec.key === "event") {
      opacity.value = spec.config.brand.opacity ?? 1;
      visible.checked = !hiddenOnDesign.has("event");
    } else if (spec.key === "university") {
      opacity.value = spec.config.brand.universityOpacity ?? 1;
      visible.checked = !hiddenOnDesign.has("university");
    } else if (sponsor) opacity.value = sponsor.opacity || 1;
    get("design-opacity-value").textContent = formatPct(opacity.value || 1);
  }

  function outline() {
    const spec = choice();
    if (!active || !spec || dragging || exiting) {
      if (exiting) box.hidden = true;
      return;
    }
    const layer = frame.contentDocument?.querySelector(`[data-graphic="${spec.kind}"]`);
    const part = spec.scene ? layer?.querySelector(`[data-design-target="${spec.part}"]`) : layer;
    if (!part) {
      box.hidden = true;
      return;
    }
    const rect = part.getBoundingClientRect();
    const left = Math.max(0, rect.x);
    const top = Math.max(0, rect.y);
    const right = Math.min(plane.clientWidth, rect.right);
    const bottom = Math.min(plane.clientHeight, rect.bottom);
    box.hidden = right - left < 6 || bottom - top < 6;
    if (box.hidden) return;
    Object.assign(box.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    const brandMode = spec.config?.brand?.builtInBrand;
    get("design-bounds-name").textContent = spec.scene ? getTargets(brandMode)[spec.part] : getModules(brandMode)[spec.key];
  }

  function scheduleOutline() {
    cancelAnimationFrame(outlineFrame);
    outlineFrame = requestAnimationFrame(() => { outlineFrame = requestAnimationFrame(outline); });
  }

  function render(replay = false, exitTest = false) {
    const spec = choice();
    if (!active || !spec) return;
    const p = position(spec);
    replaying = replay;
    exiting = exitTest;
    syncFields(spec, p);
    preview({ ...spec, placement: p, replay, exitTest, layer: get("design-layer").checked, hiddenMarks: [...hiddenOnDesign] });
    scheduleOutline();
  }

  function move(p) {
    const spec = choice();
    if (!spec) return;
    const next = {
      x: Math.min(1920, Math.max(0, Math.round(p.x))),
      y: Math.min(1080, Math.max(0, Math.round(p.y))),
      scale: Math.min(2, Math.max(.4, Math.round(p.scale * 100) / 100)),
      anchor: p.anchor,
    };
    savePosition(spec, next);
    syncFields(spec, next);
    cancelAnimationFrame(updateFrame);
    updateFrame = requestAnimationFrame(() => render());
  }

  function stopPlaylist() {
    clearInterval(playlist);
    playlist = undefined;
    setButtonLabel(get("design-playlist"), isEnglish() ? "Cycle Sponsors" : "پیش‌نمایش چرخشی حامیان");
  }

  module.addEventListener("change", () => { stopPlaylist(); syncChoices(); render(); });
  item.addEventListener("change", () => render());
  target.addEventListener("change", () => render());
  lockup.addEventListener("change", () => {
    const spec = choice();
    if (!spec?.scene || !lockup.value) return;
    for (const [part, placement] of Object.entries(logoLockup(lockup.value, spec.mood, spec.config.brand.safe, spec.scene.look?.logoSpacing))) {
      savePosition({ ...spec, part }, lockup.value === "balanced" ? null : placement);
    }
    lockup.value = "";
    render();
  });
  get("design-layer").addEventListener("change", () => render());
  get("design-replay").addEventListener("click", () => render(true));
  get("design-exit").addEventListener("click", () => {
    render(false, true);
    box.hidden = true;
  });
  get("design-reset").addEventListener("click", () => {
    const spec = choice();
    if (!spec) return;
    savePosition(spec, null);
    render();
  });
  get("design-reset-logos").addEventListener("click", () => {
    const spec = choice();
    if (!spec) return;
    if (spec.scene) {
      spec.scene.logo = true;
      spec.scene.look ??= {};
      spec.scene.look.university = true;
      delete spec.scene.look.eventMark;
      delete spec.scene.look.universityMark;
      delete spec.scene.look.logoSpacing;
      changed("setup");
    } else {
      hiddenOnDesign.delete("event");
      hiddenOnDesign.delete("university");
      if (spec.config.layouts) {
        delete spec.config.layouts.event;
        delete spec.config.layouts.university;
      }
      if (spec.config.styles?.event) spec.config.styles.event.scale = 1;
      if (spec.config.styles?.university) spec.config.styles.university.scale = 1;
      spec.config.brand.opacity = 1;
      spec.config.brand.universityOpacity = 1;
      spec.config.brand.universityScale = 1;
      changed("setup");
    }
    render();
  });
  get("design-playlist").addEventListener("click", () => {
    if (playlist) {
      stopPlaylist();
      return;
    }
    const advance = () => {
      item.selectedIndex = (item.selectedIndex + 1) % item.options.length;
      render(true);
    };
    setButtonLabel(get("design-playlist"), isEnglish() ? "Stop Cycling" : "توقف پیش‌نمایش حامیان");
    render(true);
    playlist = window.setInterval(advance, Math.max(2, getConfig().sponsorInterval) * 1000);
  });
  anchor.addEventListener("change", () => {
    const spec = choice();
    if (spec) move(anchorPoint(anchor.value, spec.config.brand.safe, position(spec).scale));
  });
  for (const [field, key] of [[x, "x"], [y, "y"], [scaleValue, "scale"], [scale, "scale"]]) {
    const apply = (strict) => {
      const spec = choice();
      if (!spec) return;
      if (Number.isFinite(field.valueAsNumber)) move({ ...position(spec), [key]: field.valueAsNumber });
      else if (strict) syncFields(spec, position(spec));
    };
    field.addEventListener("input", () => apply(false));
    if (field.type !== "range") field.addEventListener("change", () => apply(true));
  }
  variant.addEventListener("change", () => {
    const spec = choice();
    if (!spec) return;
    if (spec.scene) {
      spec.scene.look ??= {};
      spec.scene.look.logoVariant = variant.value;
    } else spec.config.brand.logoVariant = variant.value;
    changed("setup");
    render();
  });
  spacing.addEventListener("input", () => {
    const spec = choice();
    if (!spec?.scene || !Number.isFinite(spacing.valueAsNumber)) return;
    const clamped = Math.max(0, Math.min(130, Math.round(spacing.valueAsNumber)));
    spec.scene.look ??= {};
    spec.scene.look.logoSpacing = clamped;
    changed("setup");
    render();
  });
  opacity.addEventListener("input", () => {
    const spec = choice();
    if (!spec) return;
    const value = Number(opacity.value);
    if (spec.scene && spec.part !== "content") {
      spec.scene.look ??= {};
      spec.scene.look[spec.part] ??= {};
      spec.scene.look[spec.part].opacity = value;
    } else if (spec.key === "event") spec.config.brand.opacity = value;
    else if (spec.key === "university") spec.config.brand.universityOpacity = value;
    else if (spec.config.sponsors[spec.index]) spec.config.sponsors[spec.index].opacity = value;
    get("design-opacity-value").textContent = formatPct(value);
    changed("setup");
    render();
  });
  visible.addEventListener("change", () => {
    const spec = choice();
    if (spec?.part === "eventMark") {
      spec.scene.logo = visible.checked;
      changed("setup");
    } else if (spec?.part === "universityMark") {
      spec.scene.look ??= {};
      spec.scene.look.university = visible.checked;
      changed("setup");
    } else if (spec?.key === "event" || spec?.key === "university") {
      if (visible.checked) hiddenOnDesign.delete(spec.key);
      else hiddenOnDesign.add(spec.key);
      render();
      return;
    }
    render();
  });

  const snap = (value, stops) => stops.find((stop) => Math.abs(stop - value) < 24) ?? value;
  box.addEventListener("keydown", (event) => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    const spec = choice();
    if (!active || !spec || !direction || event.target !== box) return;
    event.preventDefault();
    const initial = position(spec);
    const step = event.shiftKey ? 10 : 1;
    move({ ...initial, x: initial.x + direction[0] * step, y: initial.y + direction[1] * step });
  });
  box.addEventListener("pointerdown", (event) => {
    const spec = choice();
    if (!active || !spec || event.button !== 0) return;
    event.preventDefault();
    box.focus({ preventScroll: true });
    box.setPointerCapture(event.pointerId);
    const bounds = box.getBoundingClientRect();
    dragging = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY,
      initial: position(spec), bounds, resizing: event.target.id === "design-resize",
    };
    box.classList.add("dragging");
  });
  box.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== dragging.pointer) return;
    const deltaX = event.clientX - dragging.x;
    const deltaY = event.clientY - dragging.y;
    const initial = dragging.initial;
    if (dragging.resizing) {
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX / dragging.bounds.width : deltaY / dragging.bounds.height;
      const factor = Math.min(2 / initial.scale, Math.max(.4 / initial.scale, 1 + delta));
      const { width, height, left, top } = dragging.bounds;
      const canvas = plane.getBoundingClientRect();
      const hx = initial.anchor.endsWith("left") ? 0 : initial.anchor.endsWith("right") ? 1 : .5;
      const hy = initial.anchor.startsWith("top") ? 0 : initial.anchor.startsWith("bottom") ? 1 : .5;
      Object.assign(box.style, {
        left: `${left - canvas.left + width * (1 - factor) * hx}px`,
        top: `${top - canvas.top + height * (1 - factor) * hy}px`,
        width: `${width * factor}px`,
        height: `${height * factor}px`,
      });
      move({ ...initial, scale: initial.scale * factor });
      return;
    }
    const safe = getConfig().brand.safe;
    const nextX = initial.x + deltaX * 1920 / plane.clientWidth;
    const nextY = initial.y + deltaY * 1080 / plane.clientHeight;
    const snapping = get("design-snap").checked && !event.altKey;
    const left = snapping ? snap(nextX, [safe, 960, 1920 - safe]) : nextX;
    const top = snapping ? snap(nextY, [safe, 540, 1080 - safe]) : nextY;
    box.style.left = `${dragging.bounds.left - plane.getBoundingClientRect().left + (left - initial.x) * plane.clientWidth / 1920}px`;
    box.style.top = `${dragging.bounds.top - plane.getBoundingClientRect().top + (top - initial.y) * plane.clientHeight / 1080}px`;
    move({ ...initial, x: left, y: top });
  });
  box.addEventListener("lostpointercapture", () => {
    dragging = undefined;
    box.classList.remove("dragging");
    scheduleOutline();
  });
  window.addEventListener("resize", scheduleOutline);

  return {
    activate(next) {
      active = next;
      plane.hidden = !next;
      if (!next) {
        box.hidden = true;
        stopPlaylist();
        return;
      }
      syncChoices();
      render();
    },
    refresh() {
      if (!active) return;
      syncChoices();
      render(replaying);
    },
    relocalize() {
      const config = getConfig();
      if (!config) return;
      currentLocale = "";
      syncBrandLabels(config);
      if (active) {
        syncChoices();
        render(replaying);
      }
    },
    selectModule(key, itemIndex) {
      if (!key) return;
      const config = getConfig();
      if (config) syncBrandLabels(config);
      if (Array.from(module.options).some((opt) => opt.value === key)) {
        module.value = key;
        stopPlaylist();
        syncChoices();
        if (itemIndex !== undefined && Array.from(item.options).some((opt) => opt.value === String(itemIndex))) {
          item.value = String(itemIndex);
        }
        if (active) render();
      }
    },
    getSelectedModule() {
      return module.value;
    },
    setHiddenMark(key, hidden) {
      if (key !== "event" && key !== "university") return;
      if (hidden) hiddenOnDesign.add(key);
      else hiddenOnDesign.delete(key);
      if (active) render();
    },
    isMarkHidden(key) {
      return hiddenOnDesign.has(key);
    },
    outline,
  };
}

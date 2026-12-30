import { fitLiveOverlays } from "./overlay-layout.js";
import { fillMessage, crawlMessage, enterMessage, leaveMessage, messageContent } from "./message-graphics.js";
import { silk } from "./silk.js";
import { stageDefault } from "./studio-ui.js";
import { enterLower, leaveLower, playAt, restoreLeaving, retargetExit } from "./lower-motion.js";

export const defaultLogo = "/static/assets/i2p-logo.png";
const promoPortraits = {
  "behrad-ghasemi": "behrad-ghasemi.jpg",
  "sadra-kashef": "sadra-kashef.webp",
  "jafar-zenouzi": "jafar-zenouzi.webp",
};
export function portraitURL(name) {
  return Object.hasOwn(promoPortraits, name) ? "/static/assets/" + promoPortraits[name] : assetURL(name);
}
const universityLogo = "/static/assets/urmia-mark.png";
const wordmark = "/static/assets/i2p-wordmark.png";
const demoFallbackMark = "/static/assets/raya-mark.svg";
export const assetURL = (name) => `/media/${encodeURIComponent(name)}`;

const prewarmedImgs = new Map();
const pendingPrewarm = new Set();
const maxPrewarmedImgs = 16;
let prewarmHandle = 0;

function prewarmURL(url) {
  if (!url || prewarmedImgs.has(url)) return;
  if (prewarmedImgs.size >= maxPrewarmedImgs) {
    const oldest = prewarmedImgs.keys().next().value;
    prewarmedImgs.delete(oldest);
  }
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  prewarmedImgs.set(url, img);
  if (typeof img.decode === "function") {
    img.decode().catch(() => {
      if (prewarmedImgs.get(url) === img) prewarmedImgs.delete(url);
    });
  }
}

function schedulePrewarm(brand, graphics) {
  if (typeof window === "undefined") return;
  if (brand?.logo) pendingPrewarm.add(assetURL(brand.logo));
  if (brand?.universityLogo) pendingPrewarm.add(assetURL(brand.universityLogo));
  if (isI2PBrand(brand)) {
    pendingPrewarm.add(defaultLogo);
    pendingPrewarm.add(wordmark);
    for(let i=0;i<3;i++)pendingPrewarm.add("/static/assets/prize-"+i+".svg");
    pendingPrewarm.add(universityLogo);
    for (const file of Object.values(promoPortraits)) {
      pendingPrewarm.add(`/static/assets/${file}`);
    }
  }
  if (graphics) {
    for (const g of Object.values(graphics)) {
      if (g?.asset && !g.asset.startsWith("#") && !g.asset.startsWith("/api/films/")) pendingPrewarm.add(assetURL(g.asset));
      if (g?.promo?.portrait) pendingPrewarm.add(portraitURL(g.promo.portrait));
    }
  }
  for (const url of [...pendingPrewarm]) {
    if (prewarmedImgs.has(url)) pendingPrewarm.delete(url);
  }
  if (!pendingPrewarm.size || prewarmHandle) return;
  const run = () => {
    prewarmHandle = 0;
    const batch = [...pendingPrewarm];
    pendingPrewarm.clear();
    for (const url of batch) prewarmURL(url);
  };
  if (typeof window.requestIdleCallback === "function") {
    prewarmHandle = window.requestIdleCallback(run, { timeout: 300 });
  } else {
    prewarmHandle = window.setTimeout(run, 80);
  }
}

export const LAYER_Z = Object.freeze({
  sponsor: 2,
  qr: 3,
  social: 4,
  segment: 5,
  countdown: 6,
  ticker: 7,
  lower: 8,
  message: 9,
  screen: 10,
  results: 10,
  countdownFull: 10,
  event: 12,
  university: 12,
  "standalone-live": 13,
});

function layerZ(g) {
  if (g.full) return LAYER_Z.screen;
  return LAYER_Z[g.kind] ?? 1;
}

function resolveLocale(g, brand) {
  if (g?.locale === "en" || g?.locale === "fa") return g.locale;
  if (brand?.locale === "en") return "en";
  return "fa";
}

function isI2PBrand(brand) {
  return brand?.builtInBrand === "i2p";
}

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

function copy(tag, className, text) {
  const element = node(tag, `copy line-clamp ${className}`, text);
  element.dir = "auto";
  return element;
}

function image(className, asset, fallback = "") {
  const img = node("img", className);
  img.alt = "";
  img.draggable = false;
  if (fallback) img.addEventListener("error", () => { img.src = fallback; }, { once: true });
  else img.addEventListener("error", () => { img.hidden = true; }, { once: true });
  img.src = asset ? assetURL(asset) : fallback;
  return img;
}

function universityArt(className, asset, allowI2PFallback = false) {
  if (!asset && !allowI2PFallback) return null;
  const fallback = allowI2PFallback ? universityLogo : "";
  const logo = image(className, asset, fallback);
  if (!asset && allowI2PFallback) logo.classList.add("university-original");
  else if (allowI2PFallback) logo.addEventListener("error", () => logo.classList.add("university-original"), { once: true });
  return logo;
}

const icons = { website: "globe2", instagram: "instagram", telegram: "telegram", linkedin: "linkedin", custom: "link-45deg" };

export function platformIcon(platform) {
  const symbol = node("span", "social-symbol");
  symbol.setAttribute("aria-hidden", "true");
  const asset = Object.hasOwn(icons, platform) ? icons[platform] : icons.custom;
  symbol.style.setProperty("--symbol", `url("/static/assets/social/${asset}.svg")`);
  return symbol;
}

const digitalFa = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
const digitalEn = new Intl.NumberFormat("en-US", { minimumIntegerDigits: 2, useGrouping: false });

function clockLabel(milliseconds, showHours, locale = "fa") {
  const formatter = locale === "en" ? digitalEn : digitalFa;
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const fields = showHours ? [Math.floor(minutes / 60), minutes % 60, seconds % 60] : [minutes, seconds % 60];
  return fields.map((field) => formatter.format(field)).join(":");
}

function updateClock(clock, remaining, animated, fixed, locale = "fa") {
  if (!clock.dataset.hours || remaining >= 3600000) clock.dataset.hours = remaining >= 3600000 ? "yes" : "no";
  let label = clockLabel(remaining, clock.dataset.hours === "yes", locale);
  if (fixed) {
    const slots = Math.max(label.length, Number(clock.dataset.length || 0));
    label = label.padStart(slots, locale === "en" ? "0" : "۰");
  }
  if (clock.getAttribute("aria-label") === label && clock.dataset.locale === locale) return;
  clock.dataset.locale = locale;
  clock.setAttribute("aria-label", label);
  if (!fixed) {
    clock.textContent = label;
    return;
  }
  if (clock.children.length !== label.length) {
    clock.replaceChildren();
    clock.dataset.length = label.length;
    clock.append(...Array.from(label, (char) => node("span", char === ":" ? "clock-separator" : "clock-digit", char)));
    return;
  }
  Array.from(label).forEach((char, index) => {
    const digit = clock.children[index];
    if (digit.textContent === char) return;
    digit.textContent = char;
    if (animated && !reducedMotion.matches) {
      digit.getAnimations().forEach((animation) => animation.cancel());
      digit.animate([{ opacity: .46, transform: "translateY(7px)" }, { opacity: 1, transform: "none" }], {
        duration: 210, easing: "cubic-bezier(.16,1,.3,1)",
      });
    }
  });
}

let fontSeq = 0;
const fontFamilyIds = new Map();
function safeFontFamily(prefix, name) {
  const key = `${prefix}:${name}`;
  if (!fontFamilyIds.has(key)) fontFamilyIds.set(key, `${prefix}-${++fontSeq}`);
  return fontFamilyIds.get(key);
}

const sceneFonts = new Map();
function isSceneFontMounted(name) {
  for (const el of document.querySelectorAll("[data-scene-font]")) {
    if (el.dataset.sceneFont === name) return true;
  }
  return false;
}

function sceneFont(element, name) {
  if (!name) return;
  element.dataset.sceneFont = name;
  if (!sceneFonts.has(name)) {
    if (sceneFonts.size >= 8) {
      for (const candidate of sceneFonts.keys()) {
        if (candidate === name || isSceneFontMounted(candidate)) continue;
        const evicted = sceneFonts.get(candidate);
        sceneFonts.delete(candidate);
        evicted?.then((entry) => { if (entry?.face) document.fonts.delete(entry.face); });
        break;
      }
    }
    const family = safeFontFamily("RAYA-Scene", name);
    const face = new FontFace(family, `url("${assetURL(name)}")`);
    sceneFonts.set(name, face.load().then((font) => {
      document.fonts.add(font);
      return { family: font.family, face };
    }).catch(() => null));
  }
  sceneFonts.get(name).then((entry) => {
    if (element.isConnected && element.dataset.sceneFont === name && entry?.family) {
      element.style.fontFamily = `"${entry.family}", Vazirmatn, Tahoma, sans-serif`;
    }
  });
}

function addTimer(content) {
  const timer = node("div", "timer");
  timer.append(node("bdi", "clock-value"));
  content.append(timer);
  return timer;
}

function promoTimerClearance(g, brand) {
  let minLeft = 140;
  const i2p = isI2PBrand(brand);
  const candidates = [
    ["eventMark", g.logo && !!(brand?.logo || i2p), 118],
    ["universityMark", g.look?.university !== false && !!(brand?.universityLogo || i2p), 88],
  ];
  for (const [key, enabled, baseWidth] of candidates) {
    if (!enabled) continue;
    const raw = g.look?.[key]?.layout;
    if (!raw || raw.y >= 240) continue;
    const scale = raw.scale || 1;
    const w = baseWidth * scale;
    const [, h] = (raw.anchor || "center").split("-");
    const leftEdge = h === "left" ? raw.x : h === "right" ? raw.x - w : raw.x - w / 2;
    const rightEdge = leftEdge + w;
    if (leftEdge < 620) minLeft = Math.max(minLeft, Math.round(rightEdge + 36));
  }
  return Math.min(minLeft, 360);
}

function createPromoTimer(g, brand, locale = resolveLocale(g, brand)) {
  const p = g.promo ?? {};
  const badge = node("div", "promo-timer");
  badge.style.setProperty("--promo-timer-left", `${promoTimerClearance(g, brand)}px`);
  const meta = node("div", "promo-timer-meta");
  const label = locale === "en"
    ? (p.format === "webinar" ? "Webinar starts in" : "Starting in")
    : (p.format === "webinar" ? "تا آغاز وبینار" : "تا آغاز برنامه");
  meta.append(node("span", "promo-timer-dot"), copy("span", "promo-timer-label", label));
  badge.append(meta, node("bdi", "clock-value"));
  return badge;
}

function eventLockup(brand, variant = brand?.logoVariant, locale = resolveLocale(null, brand)) {
  const i2p = isI2PBrand(brand);
  const hasCustom = !!brand?.logo;
  if (!i2p && !hasCustom) return null;
  const logo = node("div", "event-lockup i2p-lockup");
  logo.dataset.variant = variant || "full";
  logo.setAttribute("role", "img");
  logo.setAttribute("aria-label", brand?.orgLabel || (i2p ? "I2P" : (locale === "en" ? "Event logo" : "لوگوی برنامه")));
  if (hasCustom && (variant === "custom" || !i2p)) {
    logo.append(image("i2p-custom", brand.logo, i2p ? defaultLogo : ""));
    return logo;
  }
  if (variant !== "wordmark") logo.append(image("i2p-bird", "", defaultLogo));
  if (variant !== "bird") logo.append(image("i2p-wordmark", "", wordmark));
  return logo;
}

function hexRGB(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  if (!match) return "";
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`;
}

function isDarkHex(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  if (!match) return false;
  const [r, g, b] = [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 140;
}

function hexToHSL(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  if (!match) return null;
  let r = parseInt(match[1], 16) / 255;
  let g = parseInt(match[2], 16) / 255;
  let b = parseInt(match[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hslToHex(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs((hh / 60) % 2 - 1));
  const m = ll - c / 2;
  let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Derive a cheerful, cohesive dual-tone theme for each faculty (dark OR light!)
function deriveResultsPalette(hex, isLight) {
  const hsl = hexToHSL(hex || "#ff7849") || [16, 100, 64];
  const [h, s] = hsl;
  const primary = isLight ? readableOnLightHex(hex || "#ff7849") : hslToHex(h, Math.min(92, Math.max(66, s)), 64);
  const secondary = isLight ? hslToHex(h + 38, 72, 42) : hslToHex(h + 38, Math.min(92, Math.max(68, s)), 68);
  const rgb1 = hexRGB(hex || "#ff7849") || "255, 120, 73";
  const rgb2 = hexRGB(secondary) || "255, 179, 71";
  const bgA = isLight ? hslToHex(h, 52, 98.2) : hslToHex(h, Math.min(44, s * 0.55), 8.2);
  const bgB = isLight ? hslToHex(h + 36, 48, 95.8) : hslToHex(h + 34, Math.min(46, s * 0.58), 11.4);
  return { primary, secondary, rgb1, rgb2, bgA, bgB };
}

function applyResultsPalette(targetEl, accentHex, isLight) {
  const p = deriveResultsPalette(accentHex, isLight);
  targetEl.style.setProperty("--results-accent", p.primary);
  targetEl.style.setProperty("--results-accent-rgb", p.rgb1);
  targetEl.style.setProperty("--results-accent-2", p.secondary);
  targetEl.style.setProperty("--results-accent-2-rgb", p.rgb2);
  targetEl.style.setProperty("--results-bg-a", p.bgA);
  targetEl.style.setProperty("--results-bg-b", p.bgB);
  targetEl.style.setProperty("--results-badge-ink", isLight ? p.primary : "#ffffff");
  targetEl.style.setProperty("--results-winner-bg", isLight ? `rgba(${p.rgb1}, 0.11)` : `rgba(${p.rgb1}, 0.13)`);
  targetEl.style.setProperty("--results-winner-border", isLight ? `rgba(${p.rgb1}, 0.52)` : `rgba(${p.rgb1}, 0.5)`);
  targetEl.style.setProperty("--results-badge-bg", isLight ? `rgba(${p.rgb1}, 0.14)` : `rgba(${p.rgb1}, 0.18)`);
  return p;
}

const FACULTY_PALETTE_WAVE = [
  "#f59e5b", "#3b82f6", "#ff7849", "#10b981", "#06b6d4",
  "#8b5cf6", "#14b8a6", "#f59e0b", "#22c55e", "#ec4899", "#34d399",
];

function resultsTeaserContent(g, brand, locale = resolveLocale(g, brand)) {
  const isEN = locale === "en";
  const i2p = isI2PBrand(brand);
  const shell = node("div", "rt-shell");
  shell.dir = isEN ? "ltr" : "rtl";
  shell.lang = locale;

  const eyebrow = node("div", "rt-eyebrow");
  eyebrow.append(
    node("span", "rt-eyebrow-dot"),
    node("span", "", isEN
      ? (i2p ? "Live Special • Idea-to-Product Festival" : "Live Broadcast Special")
      : (i2p ? "ویژه‌برنامهٔ زنده • جشنوارهٔ ایده تا محصول" : "ویژه‌برنامهٔ زنده • آیین اعلام نتایج")),
  );
  shell.append(eyebrow);
  shell.append(copy("h1", "rt-title", g.heading || (isEN ? "Stage 1 Results Announcement" : "آیین اعلام نتایج مرحلهٔ اول")));
  shell.append(node("div", "rt-rule"));
  if (g.subtitle) shell.append(copy("p", "rt-subtitle", g.subtitle));

  if (g.clock) {
    const clockCard = node("div", "rt-clock-card");
    clockCard.append(node("span", "rt-clock-label", isEN ? "Going live in" : "تا آغاز پخش زنده"));
    addTimer(clockCard);
    const ticks=node("div","air-ticks");
    for(let i=0;i<60;i++) ticks.append(node("i"));
    clockCard.append(ticks);
    shell.append(clockCard);
  }

  // 3-step host-first broadcast rundown so viewers know opening talk happens before results reveal!
  const steps = isEN ? [
    ["01", "Live Opening & Welcome", "Host introduction & studio start", "is-first"],
    ["02", "Judging Highlights", "Overview of Stage 1 evaluation", ""],
    ["03", i2p ? "11 Faculties Reveal" : "Winners Announcement", "Official advancing teams on air", "is-finale"],
  ] : [
    ["۰۱", "شروع پخش و خوش‌آمدگویی", "آغاز زنده با حضور مجری برنامه", "is-first"],
    ["۰۲", "مرور روند داوری", "نگاهی کوتاه به ارزیابی مرحلهٔ اول", ""],
    ["۰۳", i2p ? "اعلام نتایج ۱۱ دانشکده" : "معرفی برگزیدگان", "نمایش رسمی تیم‌های راه‌یافته", "is-finale"],
  ];
  const flow = node("div", "rt-flow");
  steps.forEach(([num, title, sub, cls]) => {
    const card = node("div", `rt-step${cls ? " " + cls : ""}`);
    card.append(node("div", "rt-step-num", num));
    const cp = node("div", "rt-step-copy");
    cp.append(node("div", "rt-step-title", title), node("div", "rt-step-sub", sub));
    card.append(cp);
    flow.append(card);
  });
  shell.append(flow);

  if (i2p) {
    const waveWrap = node("div", "rt-wave-wrap");
    const wave = node("div", "rt-wave");
    FACULTY_PALETTE_WAVE.forEach((hex, idx) => {
      const dot = node("i");
      dot.style.setProperty("--dot-color", hex);
      dot.style.setProperty("--wave-delay", `${idx * 160}ms`);
      wave.append(dot);
    });
    waveWrap.append(wave, node("span", "rt-wave-label", isEN ? "11 Faculties • Urmia University" : "۱۱ دانشکده • دانشگاه ارومیه"));
    shell.append(waveWrap);
  }
  return shell;
}

function readableOnLightHex(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  if (!match) return "";
  let [r, g, b] = [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum <= 122) return `rgb(${r}, ${g}, ${b})`;
  const factor = Math.max(0.32, 112 / lum);
  r = Math.round(r * factor);
  g = Math.round(g * factor);
  b = Math.round(b * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

function workshop(g, brand, locale = resolveLocale(g, brand)) {
  const p = g.promo ?? {};
  const i2p = isI2PBrand(brand);
  const isEN = locale === "en";
  const poster = node("div", "workshop");
  poster.dataset.format = p.format || "workshop";
  poster.dir = isEN ? "ltr" : "rtl";
  const composition = node("div", "workshop-composition");
  const hasSpeaker = p.portrait || p.speaker || p.role;
  if (hasSpeaker) composition.classList.add("with-speaker");
  const details = node("div", "workshop-details");
  const baseType = isEN
    ? (p.format === "webinar" ? "Webinar" : "Workshop")
    : (p.format === "webinar" ? "وبینار" : "کارگاه");
  const orgLabel = (p.orgLabel ?? brand?.orgLabel ?? (i2p ? "جشنوارهٔ ایده تا محصول" : "")).trim();
  details.append(copy("p", "workshop-type", orgLabel ? (isEN ? `${baseType} · ${orgLabel}` : `${baseType} ${orgLabel}`) : baseType));
  if (g.heading) details.append(copy("h1", "workshop-title", g.heading));
  if (g.subtitle) details.append(copy("p", "workshop-subtitle", g.subtitle));
  if (p.highlights?.some(line => line.trim())) {
    const highlights = node("ul", "workshop-highlights");
    p.highlights.filter(line => line.trim()).forEach(line => highlights.append(copy("li", "", line)));
    details.append(highlights);
  }
  if (p.description) details.append(copy("p", "workshop-note", p.description));
  composition.append(details);
  if (hasSpeaker) {
    const speaker = node("div", "workshop-speaker");
    speaker.classList.toggle("has-portrait", !!p.portrait);
    if (p.portrait) {
      const portrait = image("workshop-portrait", "", portraitURL(p.portrait));
      if (p.cutout || p.portrait === "sadra-kashef" || p.portrait === "jafar-zenouzi") speaker.classList.add("portrait-cutout");
      speaker.append(portrait);
    }
    const credit = node("div", "workshop-credit");
    if (p.speaker) credit.append(copy("p", "workshop-name", p.speaker));
    if (p.role) credit.append(copy("p", "workshop-role", p.role));
    if (credit.childElementCount) speaker.append(credit);
    composition.append(speaker);
  }
  poster.append(composition);
  const footer = node("div", "workshop-footer");
  const factLabels = isEN
    ? [["Date", p.date], ["Time", p.time], ["Venue", p.venue], ["Link", p.url, true]]
    : [["تاریخ", p.date], ["ساعت", p.time], ["محل برگزاری", p.venue], ["نشانی", p.url, true]];
  for (const [label, value, url] of factLabels) {
    if (!value) continue;
    const field = node("div", "workshop-fact");
    const text = copy("span", "workshop-fact-value", url ? value.replace(/^https?:\/\//i, "").replace(/^www\./i, "") : value);
    if (url) text.dir = "ltr";
    field.append(node("span", "workshop-fact-label", label), text);
    footer.append(field);
  }
  if (p.qr) {
    const qr = image("workshop-qr", "", "/api/qr?target=" + encodeURIComponent(p.qr));
    qr.alt = isEN ? "QR code" : "کد QR کارگاه";
    footer.append(qr);
  }
  if (footer.childElementCount) poster.append(footer);
  return poster;
}

function resultGridTemplate(columns) {
  return columns.map((col, idx) => {
    const key = (col.key || "").toLowerCase();
    if (key === "rank" || key === "no" || key === "index") return "minmax(74px, 0.42fr)";
    if (key === "score" || key === "points" || key === "grade") return "minmax(100px, 0.56fr)";
    if (key === "status" || key === "state") return "minmax(170px, 0.9fr)";
    if (idx === 1 || key === "team" || key === "idea" || key === "title" || key === "project") return "minmax(220px, 1.8fr)";
    return "minmax(140px, 1.15fr)";
  }).join(" ");
}

function winnerTierClass(row, winnerOrd) {
  if (!row.winner) return "";
  if (winnerOrd === 0) return "tier-1";
  if (winnerOrd === 1) return "tier-2";
  if (winnerOrd === 2) return "tier-3";
  return "tier-winner";
}

// Measure in the fixed HD stage coordinate space, even in a small operator preview.
// ResizeObserver also covers late font loads, clock format changes and page flips.
const fitResults = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    if (!target.isConnected) continue;
    const inset = parseFloat(getComputedStyle(target).getPropertyValue("--safe")) || 64;
    const safe = Math.min(160, Math.max(54, inset));
    const scale = Math.min(1, (1080 - safe * 2) / target.offsetHeight,
      (1920 - safe * 2) / target.offsetWidth);
    target.style.transform = scale < 1 ? `scale(${scale})` : "";
  }
});

function resolveResultsPlan(b) {
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const winners = rows.filter((r) => r.winner);
  const requested = b.layout || "auto";
  let mode = requested;
  if (mode === "auto") {
    if (winners.length >= 1 && winners.length <= 4 && rows.length <= 12) mode = "podium";
    else if (rows.length > 8 || winners.length >= 5) mode = "cards";
    else mode = "table";
  }
  const pageSize = Number(b.pageSize) > 0
    ? Number(b.pageSize)
    : (mode === "cards" ? 9 : mode === "podium" ? 10 : 12);
  // A static board has no paging controls. Keep every entry visible.
  const totalPages = b.autoCycle && rows.length > pageSize ? Math.ceil(rows.length / pageSize) : 1;
  const cycleSeconds = Number(b.cycleSeconds) >= 4 ? Number(b.cycleSeconds) : 8;
  return { mode, pageSize, totalPages, cycleSeconds, autoCycle: Boolean(b.autoCycle) && totalPages > 1 };
}

function buildResultsStageBody(b, cols, rows, pageIdx, totalPages, isEN, cycleMs) {
  const wrap = node("div", "results-stage-body");
  const plan = resolveResultsPlan(b);
  const start = pageIdx * plan.pageSize;
  const pageRows = plan.totalPages > 1 ? rows.slice(start, start + plan.pageSize) : rows;
  wrap.classList.toggle("many-entries", pageRows.length > 8);

  // Map global winner rank order so tiers stay consistent across pages!
  const winnerOrder = new Map();
  let wCount = 0;
  rows.forEach((r) => {
    if (r.winner) winnerOrder.set(r, wCount++);
  });

  const extraFields = (row, startIdx = 2) => {
    const out = [];
    cols.slice(startIdx).forEach((col) => {
      const v = String(row.values?.[col.key] ?? "").trim();
      if (v) out.push(v);
    });
    return out;
  };

  if (!rows.length) {
    const shell = node("div", "results-table-shell");
    shell.append(node("div", "results-empty", isEN ? "No entries added yet." : "هنوز ردیفی برای این جدول ثبت نشده است."));
    wrap.append(shell);
    return wrap;
  }

  const makeBadge = (row) => {
    if (!row.badge) return null;
    const badge = node("span", "results-badge");
    if (row.winner) badge.append(node("span", "results-badge-star", "★"));
    badge.append(node("span", "", row.badge));
    return badge;
  };

  const makeCardsGrid = (items, delayOffset = 0, colsClass = "") => {
    const grid = node("div", `results-cards-grid${colsClass ? " " + colsClass : ""}`);
    items.forEach((row, i) => {
      const wOrd = winnerOrder.get(row) ?? -1;
      const card = node("article", `results-card${row.winner ? " is-winner " + winnerTierClass(row, wOrd) : ""}`);
      card.style.setProperty("--enter-delay", `${Math.min(720, (delayOffset + i) * 55)}ms`);
      card.style.setProperty("--sheen-delay", `${0.8 + i * 0.45}s`);

      const top = node("div", "results-card-top");
      const rankTxt = String(row.values?.[cols[0]?.key] ?? (start + delayOffset + i + 1));
      top.append(node("div", "results-card-rank", rankTxt));
      const badge = makeBadge(row);
      if (badge) top.append(badge);
      card.append(top);

      const teamTitle = String(row.values?.[cols[1]?.key] ?? row.values?.[cols[0]?.key] ?? "");
      card.append(copy("h3", "results-card-team", teamTitle));

      const memberTxt = cols[2] ? String(row.values?.[cols[2].key] ?? "").trim() : "";
      if (memberTxt) card.append(copy("div", "results-card-sub", memberTxt));
      const extras = extraFields(row, 3);
      if (extras.length) card.append(node("div", "results-card-foot", extras.join(" · ")));
      grid.append(card);
    });
    return grid;
  };

  const makeTable = (items, delayOffset = 0) => {
    const shell = node("div", "results-table-shell");
    const colsTpl = resultGridTemplate(cols);
    const split = items.length >= 10 && cols.length <= 4;
    const makeHead = () => {
      const head = node("div", "results-row results-table-head");
      head.style.setProperty("--results-cols", colsTpl);
      cols.forEach((col, i) => {
        head.append(node("div", `results-cell${i === 0 && (col.key || "").toLowerCase() === "rank" ? " results-cell-rank" : ""}`, col.label));
      });
      return head;
    };
    const makeRow = (row, ri) => {
      const wOrd = winnerOrder.get(row) ?? -1;
      const elRow = node("div", `results-row results-row-body${row.winner ? " is-winner " + winnerTierClass(row, wOrd) : ""}`);
      elRow.style.setProperty("--results-cols", colsTpl);
      elRow.style.setProperty("--enter-delay", `${Math.min(620, (delayOffset + ri) * 45)}ms`);
      const vals = row.values ?? {};
      cols.forEach((col, idx) => {
        const rawVal = String(vals[col.key] ?? "");
        const isRank = idx === 0 && ((col.key || "").toLowerCase() === "rank" || (col.key || "").toLowerCase() === "no");
        const isLast = idx === cols.length - 1;
        const cell = node("div", `results-cell${isRank ? " results-cell-rank" : ""}${idx === 1 ? " results-cell-primary" : ""}${isLast && row.badge ? " results-cell-status" : ""}`);
        if (rawVal) {
          const sp = node("span", "", rawVal);
          sp.dir = "auto";
          cell.append(sp);
        }
        if (isLast && row.badge) {
          const bdg = makeBadge(row);
          if (bdg) cell.append(bdg);
        }
        elRow.append(cell);
      });
      return elRow;
    };
    if (split) {
      const grid = node("div", "results-table-wrap is-split");
      const mid = Math.ceil(items.length / 2);
      const colA = node("div", "results-table-col");
      const colB = node("div", "results-table-col");
      colA.append(makeHead(), ...items.slice(0, mid).map((r, i) => makeRow(r, i)));
      colB.append(makeHead(), ...items.slice(mid).map((r, i) => makeRow(r, mid + i)));
      grid.append(colA, colB);
      shell.append(grid);
    } else {
      const grid = node("div", "results-table-wrap");
      grid.append(makeHead(), ...items.map((r, i) => makeRow(r, i)));
      shell.append(grid);
    }
    return shell;
  };

  if (plan.mode === "podium") {
    const winnersOnPage = pageRows.filter((r) => r.winner);
    const othersOnPage = pageRows.filter((r) => !r.winner);
    if (winnersOnPage.length) {
      const pCount = winnersOnPage.length === 5 || winnersOnPage.length === 6 ? 3 : Math.min(4, winnersOnPage.length);
      const podium = node("div", `results-podium-grid count-${pCount}`);
      winnersOnPage.forEach((row, i) => {
        const wOrd = winnerOrder.get(row) ?? i;
        const card = node("article", `results-hero-card ${winnerTierClass(row, wOrd)}`);
        card.style.setProperty("--enter-delay", `${120 + i * 95}ms`);
        card.style.setProperty("--sheen-delay", `${0.9 + i * 0.55}s`);

        const top = node("div", "results-hero-top");
        const rankTxt = String(row.values?.[cols[0]?.key] ?? (wOrd + 1));
        top.append(node("div", "results-medal", rankTxt));
        const bdg = makeBadge(row) ?? (() => {
          const fallback = node("span", "results-badge");
          fallback.append(node("span", "results-badge-star", "★"), node("span", "", isEN ? "Winner" : "برگزیده"));
          return fallback;
        })();
        top.append(bdg);
        card.append(top);

        const teamTitle = String(row.values?.[cols[1]?.key] ?? row.values?.[cols[0]?.key] ?? "");
        card.append(copy("h3", "results-hero-team", teamTitle));
        const memberTxt = cols[2] ? String(row.values?.[cols[2].key] ?? "").trim() : "";
        if (memberTxt) {
          const meta = node("div", "results-hero-meta");
          meta.append(copy("span", "", memberTxt));
          card.append(meta);
        }
        const extras = extraFields(row, 3);
        if (extras.length) card.append(node("div", "results-hero-extra", extras.join(" · ")));
        podium.append(card);
      });
      wrap.append(podium);
    }
    if (othersOnPage.length) {
      if (othersOnPage.length >= 4 && !winnersOnPage.length) {
        wrap.append(makeCardsGrid(othersOnPage, 0, othersOnPage.length === 4 ? "cols-2" : ""));
      } else if (othersOnPage.length <= 5) {
        wrap.append(makeTable(othersOnPage, winnersOnPage.length));
      } else {
        wrap.append(makeCardsGrid(othersOnPage, winnersOnPage.length));
      }
    }
  } else if (plan.mode === "cards") {
    if (pageRows.length === 7) {
      wrap.append(makeCardsGrid(pageRows.slice(0, 3), 0, ""));
      wrap.append(makeCardsGrid(pageRows.slice(3), 3, "cols-4"));
    } else if (pageRows.length === 5) {
      wrap.append(makeCardsGrid(pageRows.slice(0, 2), 0, "cols-2"));
      wrap.append(makeCardsGrid(pageRows.slice(2), 2, ""));
    } else {
      const cls = pageRows.length <= 4 ? "cols-2" : (pageRows.length === 8 || pageRows.length >= 10) ? "cols-4" : "";
      wrap.append(makeCardsGrid(pageRows, 0, cls));
    }
  } else {
    wrap.append(makeTable(pageRows, 0));
  }

  if (totalPages > 1) {
    const pager = node("div", "results-pager");
    const dots = node("div", "results-pager-dots");
    for (let p = 0; p < totalPages; p++) {
      dots.append(node("span", `results-pager-dot${p === pageIdx ? " is-active" : ""}`));
    }
    const label = node("span", "results-pager-label", isEN ? `Page ${pageIdx + 1} / ${totalPages}` : `صفحه ${digitalFa.format(pageIdx + 1).replace(/^۰/, "")} از ${digitalFa.format(totalPages).replace(/^۰/, "")}`);
    pager.append(dots, label);
    if (plan.autoCycle && cycleMs > 0) {
      const bar = node("div", "results-pager-bar");
      const fill = node("div", "results-pager-fill");
      fill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: cycleMs, easing: "linear", fill: "forwards" });
      bar.append(fill);
      pager.append(bar);
    }
    wrap.append(pager);
  }
  return wrap;
}

function resultBoardContent(g, brand, locale = resolveLocale(g, brand), pageIdx = 0) {
  const b = g.board ?? {};
  const isEN = locale === "en";
  const cols = Array.isArray(b.columns) && b.columns.length ? b.columns : [];
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const winnersCount = rows.filter((r) => r.winner).length;
  const plan = resolveResultsPlan(b);
  const count = plan.totalPages > 1 ? Math.min(rows.length, plan.pageSize) : rows.length;
  const density = count <= 4 ? "spacious" : count <= 7 ? "normal" : count <= 12 ? "compact" : "dense";

  const board = node("div", `results-board density-${density} layout-${plan.mode}`);
  board.dir = isEN ? "ltr" : "rtl";
  board.lang = locale;
  const accent = b.accent || g.look?.accentColor || "";
  const theme = g.theme || "light";
  const isLight = g.look?.backgroundColor ? !isDarkHex(g.look.backgroundColor) : (theme !== "dark" && theme !== "atmosphere");
  applyResultsPalette(board, accent || "#ff7849", isLight);

  const header = node("div", "results-header");
  if (b.eyebrow) {
    const pill = node("div", "results-eyebrow");
    pill.append(node("span", "results-eyebrow-dot"), node("span", "", b.eyebrow));
    header.append(pill);
  }
  if (b.name || g.heading) header.append(copy("h1", "results-title", b.name || g.heading));
  header.append(node("div", "results-accent-rule"));

  const subline = node("div", "results-subline");
  if (b.subtitle || g.subtitle) subline.append(copy("p", "results-subtitle", b.subtitle || g.subtitle));
  if (rows.length > 0) {
    const kpis = node("div", "results-kpis");
    const fmt = (n) => isEN ? String(n) : new Intl.NumberFormat("fa-IR").format(n);
    kpis.append(node("span", "results-kpi", isEN ? `${fmt(rows.length)} Teams` : `${fmt(rows.length)} تیم`));
    if (winnersCount > 0) {
      kpis.append(node("span", "results-kpi is-gold", isEN ? `★ ${fmt(winnersCount)} Winners` : `★ ${fmt(winnersCount)} برگزیده`));
    }
    subline.append(kpis);
  }
  if (subline.childElementCount) header.append(subline);
  board.append(header);

  const safePage = Math.max(0, Math.min(plan.totalPages - 1, pageIdx));
  board.dataset.resultsPage = String(safePage);
  board.dataset.resultsPages = String(plan.totalPages);
  board.append(buildResultsStageBody(b, cols, rows, safePage, plan.totalPages, isEN, g.fixedPage ? 0 : plan.cycleSeconds * 1000));
  if (b.footnote) board.append(copy("p", "results-footnote", b.footnote));
  return board;
}

import {facultyBoard, isFaculty} from "./faculty.js";
function fullScreen(g, brand) {
  if (isFaculty(g.board)) {
    const page = facultyBoard(g.board, brand, g.resultGroup);
    if(!g.still && location.pathname!=="/preview")page.classList.add("fa-alive");
    page.classList.add("graphic");
    if (!reducedMotion.matches && !g.still && Date.now() - g.start < 1000) page.classList.add("fa-motion");
    return page;
  }
  const main = node("section", "graphic slate");
  const look = g.look ?? {};
  const i2p = isI2PBrand(brand);
  const locale = resolveLocale(g, brand);
  const isEN = locale === "en";
  main.dir = isEN ? "ltr" : "rtl";
  main.lang = locale;
  const theme = g.theme || "light";
  const darkGround = look.backgroundColor
    ? isDarkHex(look.backgroundColor)
    : (theme === "dark" || theme === "atmosphere" || (theme === "event" && !i2p && isDarkHex(brand?.navy)));
  main.dataset.theme = theme;
  main.dataset.mood = g.mood || "soon";
  main.classList.toggle("timed", !!g.clock);
  main.classList.toggle("dark-ground", darkGround || !!g.asset);
  if (look.backgroundColor) main.style.setProperty("--field", look.backgroundColor);
  if (look.accentColor) main.style.setProperty("--warm", look.accentColor);
  if (look.titleSize) main.style.setProperty("--scene-title", `${look.titleSize}px`);
  const intensity = g.still ? 0 : look.intensity ?? .47;
  main.style.setProperty("--intensity", intensity);
  const scene = node("div", intensity === 0 ? "slate-scene still" : "slate-scene");
  if (g.asset) {
    scene.classList.add("has-art");
    scene.append(image("background", g.asset));
  }
  scene.append(node("div", "aura"), node("div", "scene-sweep"));
  if (!g.asset) silk(scene, main.dataset.mood);
  const defaultParticles = main.dataset.mood === "promo" ? 0 :
    ({ soon: 6, countdown: 5, interval: 6, break: 5, thanks: 5, ending: 4, technical: 3, apology: 4, results: 4, "results-teaser": 0 }[main.dataset.mood] ?? 4);
  const density = look.particles ?? defaultParticles;
  if (!g.asset && main.dataset.mood === "results") {
    const accent = g.board?.accent || look.accentColor || "#ff7849";
    applyResultsPalette(main, accent, !darkGround);
    const bg = node("div", "results-backdrop");
    const ring = node("div", "results-halo-ring");
    ring.append(node("div", "results-orbit-node"));
    bg.append(node("div", "results-beams"), node("div", "results-grid-tex"), ring);
    const bokeh = node("div", "results-bokeh");
    const specs = [
      [8, 5.5, 22, -2, 26], [19, 4, 18, -9, -22], [31, 6, 25, -13, 30],
      [44, 3.5, 19, -5, -18], [57, 5, 26, -15, 24], [69, 4.5, 21, -7, -28],
      [81, 6, 24, -11, 20], [91, 4, 20, -4, -22], [24, 3.5, 27, -17, 16], [76, 5, 23, -10, -24],
    ];
    for (const [left, sz, dur, delay, drift] of specs) {
      const orb = node("i");
      orb.style.left = `${left}%`;
      orb.style.setProperty("--sz", `${sz}px`);
      orb.style.setProperty("--dur", `${dur}s`);
      orb.style.setProperty("--delay", `${delay}s`);
      orb.style.setProperty("--drift", `${drift}px`);
      bokeh.append(orb);
    }
    bg.append(bokeh);
    scene.append(bg);
  } else if (!g.asset && main.dataset.mood === "results-teaser") {
    const bg = node("div", "rt-backdrop");
    bg.append(node("div", "rt-aurora"), node("div", "rt-grid"), node("div", "rt-orbit"));
    const sparks = node("div", "rt-sparks");
    const rtSpecs = [
      [9, 5, 20, -2, 28, "#ff7849"], [20, 4, 24, -10, -20, "#fbbf24"],
      [33, 5.5, 22, -6, 22, "#06b6d4"], [47, 4, 26, -14, -18, "#8b5cf6"],
      [61, 5, 21, -4, 24, "#10b981"], [74, 4.5, 25, -12, -26, "#ec4899"],
      [85, 5, 23, -8, 18, "#3b82f6"], [93, 4, 19, -5, -16, "#22c55e"],
    ];
    for (const [left, sz, dur, delay, drift, color] of rtSpecs) {
      const orb = node("i");
      orb.style.left = `${left}%`;
      orb.style.setProperty("--sz", `${sz}px`);
      orb.style.setProperty("--dur", `${dur}s`);
      orb.style.setProperty("--delay", `${delay}s`);
      orb.style.setProperty("--drift", `${drift}px`);
      orb.style.setProperty("--spark-color", color);
      sparks.append(orb);
    }
    bg.append(sparks);
    scene.append(bg);
  }
  if (!g.asset && density > 0) {
    const drift = node("div", "scene-dust");
    const points = [[19, 40], [79, 55], [86, 32], [26, 73], [72, 81], [14, 67], [68, 34], [91, 62]];
    for (const [i, [x, y]] of points.slice(0, density).entries()) {
      const mote = node("i");
      mote.style.left = `${x}%`;
      mote.style.top = `${y}%`;
      mote.style.setProperty("--period", `${16 + i * 4}s`);
      mote.style.setProperty("--phase", `${-4 - i * 3}s`);
      drift.append(mote);
    }
    scene.append(drift);
  }
  const content = node("div", "content");
  const eyebrows = isEN ? {
    soon: g.clock ? "Countdown to Start" : "Live Broadcast Soon",
    interval: "Live • Preparing Next Segment",
    break: "Short Intermission",
    technical: "Technical Standby",
    ending: "Broadcast Closing",
    thanks: brand?.thanksEyebrow || brand?.orgLabel || "Thank You",
    apology: "Notice • Schedule Update",
    countdown: "Event Countdown",
  } : {
    soon: g.clock ? "شمارش معکوس آغاز" : "آستانهٔ پخش زنده",
    interval: "پخش زنده • در حال آماده‌سازی بخش بعدی",
    break: "وقفهٔ کوتاه برنامه",
    technical: "رسیدگی فنی پخش",
    ending: "اختتامیهٔ پخش زنده",
    thanks: brand?.thanksEyebrow || brand?.orgLabel || (i2p ? "جشنوارهٔ ایده تا محصول" : "سپاسگزاری"),
    apology: "اطلاعیهٔ مهم • تغییر زمان برگزاری",
    countdown: "شمارش معکوس رویداد",
  };
  const eyebrowText = eyebrows[main.dataset.mood];
  if (eyebrowText) {
    const pill = node("div", "scene-eyebrow");
    pill.append(node("span", "scene-dot"), node("span", "", eyebrowText));
    content.append(pill);
  }
  const untimed = g.mood === "soon" && !g.clock && g.heading === "تا آغاز پخش زنده";
  if (g.heading) content.append(copy("h1", "", untimed ? (isEN ? "The broadcast will begin shortly" : "پخش زنده به‌زودی آغاز می‌شود") : g.heading));
  if (g.heading && (g.subtitle || g.clock || main.dataset.mood === "interval" || main.dataset.mood === "thanks" || main.dataset.mood === "apology")) {
    content.append(node("div", "scene-divider"));
  }
  if (g.subtitle) content.append(copy("p", "caption", g.subtitle));
  if (g.clock) addTimer(content);
  const alignment = node("div", "slate-align");
  alignment.dataset.designTarget = "content";
  alignment.append(
    g.mood === "promo"
      ? workshop(g, brand, locale)
      : g.mood === "results" && g.board
        ? resultBoardContent(g, brand, locale, g.fixedPage ? g.fixedPage-1 : 0)
        : g.mood === "results-teaser"
          ? resultsTeaserContent(g, brand, locale)
          : content,
  );
  main.append(scene, alignment);
  if (g.mood === "results" || g.mood === "results-teaser") {
    fitResults.observe(alignment.firstElementChild);
  }
  const addMark = (key, enabled, artwork, opacity) => {
    if (!enabled || !artwork) return;
    const mark = node("div", `scene-mark scene-${key}`);
    mark.dataset.designTarget = key;
    const surface = node("div", "scene-mark-surface");
    surface.style.opacity = opacity;
    surface.dataset.baseOpacity = String(opacity);
    surface.append(artwork);
    mark.append(surface);
    main.append(mark);
  };
  addMark("eventMark", g.logo, eventLockup(brand, look.logoVariant || brand?.logoVariant, locale), look.eventMark?.opacity ?? 1);
  const uniOpacity = look.universityMark?.opacity ?? 1;
  addMark("universityMark", look.university !== false, universityArt("scene-mark-image", brand?.universityLogo, i2p), uniOpacity);
  if (g.mood === "promo" && g.clock) main.append(createPromoTimer(g, brand, locale));
  sceneFont(main, look.font);
  return main;
}

import { eventScene } from "./event-scene.js";
import {festivalScene} from "./festival.js";
function graphicContent(g, brand, live) {
  if(isI2PBrand(brand)&&["festival-intro","festival-break","festival-outro"].includes(g.mood))return festivalScene(g);
  if (g.mood?.startsWith("pro-")||["film","tribute","award-line"].includes(g.mood)) return eventScene(g,brand);
  if (g.full) return fullScreen(g, brand);
  const i2p = isI2PBrand(brand);
  const locale = resolveLocale(g, brand);
  const dir = locale === "en" ? "ltr" : "rtl";
  switch (g.kind) {
    case "lower": {
      const element = node("section", `graphic lower variant-${g.variant || "editorial"}`);
      element.dir = dir;
      element.lang = locale;
      if(g.speaker){
        const p=g.speaker;
        element.className="graphic lower signature sig-"+p.variant;
        element.style.setProperty("--sig",p.accent);
        element.style.setProperty("--sig-font",p.font+"px");
        element.style.width=p.width+"px";
      }
      const shell = node("div", "lower-shell");
      const plate = node("div", "plate");
      const words = node("div", "lower-words");
      if (g.category) words.append(copy("p", "meta lower-category", g.category));
      words.append(copy("h1", "lower-name", g.heading));
      if (g.subtitle) words.append(copy("p", "caption lower-role", g.subtitle));
      if (g.detail) words.append(copy("p", "organization lower-organization", g.detail));
      if (g.asset) plate.append(image("person-logo", g.asset));
      else if(i2p && g.speaker?.variant==="night" && g.speaker.width>=720 && g.speaker.portrait!==false){
        const art=node("div","speaker-medallion");
        const logo=node("img");
        logo.alt="";
        logo.src=defaultLogo;
        art.append(logo);
        plate.append(art);
      }
      plate.append(words);
      shell.append(plate, node("span", "lower-glint"));
      element.append(node("span", "lower-bed"), shell, node("span", "lower-key"));
      return element;
    }
    case "social": {
      const element = node("section", `graphic social${g.links.length > 1 ? " grouped" : ""}`);
      element.dir = dir;
      element.lang = locale;
      element.dataset.edge = socialEdge(g);
      for (const link of g.links) {
        const row = node("div", "social-row");
        row.dataset.platform = link.platform;
        const emblem = node("div", "social-emblem");
        emblem.append(platformIcon(link.platform));
        const address = node("bdi", "", link.value);
        address.dir = "ltr";
        const label = node("span", "social-copy");
        if (link.label) label.append(node("span", "social-name", link.label));
        label.append(address);
        row.append(emblem, label);
        element.append(row);
      }
      return element;
    }
    case "event": {
      const element = node("section", "graphic event-mark");
      const lockup = eventLockup({ ...brand, logo: g.asset || brand?.logo }, undefined, locale);
      if (lockup) {
        lockup.style.opacity = g.opacity > 0 ? g.opacity : brand?.opacity > 0 ? brand.opacity : 1;
        element.append(lockup);
      }
      if (live) element.append(node("span", "live-badge", "LIVE"));
      return element;
    }
    case "university": {
      const element = node("section", "graphic university-mark");
      const art = universityArt("university-mark-image", g.asset || brand?.universityLogo, i2p);
      if (art) {
        const surface = node("div", "university-mark-surface");
        surface.append(art);
        surface.style.opacity = g.opacity > 0 ? g.opacity : brand?.universityOpacity > 0 ? brand.universityOpacity : 1;
        element.append(surface);
      }
      return element;
    }
    case "sponsor": {
      const element = node("section", "graphic sponsor");
      const fallback = g.demo ? (i2p ? defaultLogo : demoFallbackMark) : "";
      const mark = image("sponsor-mark", g.asset, fallback);
      mark.style.opacity = g.opacity || 1;
      element.append(mark);
      return element;
    }
    case "countdown": {
      const element = node("section", "graphic strip compact-clock");
      element.dir = dir;
      element.lang = locale;
      element.dataset.theme = g.theme || "dark";
      element.append(copy("h1", "caption", g.heading), node("bdi", "clock-value"));
      if (g.subtitle) element.append(copy("p", "caption", g.subtitle));
      return element;
    }
    case "message": return messageContent(g, platformIcon, brand);
    case "ticker": {
      const element = node("section", "graphic strip ticker");
      element.dir = dir;
      element.lang = locale;
      const message = copy("p", `ticker-line ${g.scroll ? "moving" : ""}`, g.heading);
      if (g.heading?.includes("@")) {
        message.replaceChildren();
        message.dir=dir;
        fillMessage(message,g.heading,locale==="en");
      }
      if(i2p && !g.scroll && locale!=="en"){
        element.classList.add("festival-news");
        const tag=node("div","news-tag","ایده تا محصول");
        element.append(tag);
      }
      element.append(message);
      return element;
    }
    case "qr": {
      const element = node("section", "graphic qr-panel");
      element.dir = dir;
      element.lang = locale;
      const code = node("div", "qr-code");
      const img = node("img");
      img.alt = "";
      img.src = `/api/qr?target=${encodeURIComponent(g.qr)}`;
      img.addEventListener("error", () => { img.hidden = true; }, { once: true });
      element.style.setProperty("--qr-size", `${g.size}px`);
      code.append(img);
      element.append(code, copy("p", "caption qr-caption", g.heading));
      return element;
    }
    case "segment": {
      const element = node("section", "graphic strip");
      element.dir = dir;
      element.lang = locale;
      element.append(copy("h1", "", g.heading));
      return element;
    }
  }
  return node("section");
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function atTime(element, frames, duration, elapsed, easing = "cubic-bezier(.16,1,.3,1)", delay = 0) {
  if (!element || duration <= 0 || elapsed >= duration) return;
  const animation = element.animate(frames, { duration, fill: "both", easing, delay });
  animation.currentTime = Math.max(0, elapsed);
  return animation;
}

function motionAt(part, frames, duration, elapsed, delay = 0, easing = undefined) {
  return atTime(part, frames, duration, elapsed - delay, easing, Math.max(0, delay - elapsed));
}

function socialEdge(g) {
  const pos = g.layout?.anchor || g.style?.position || "bottom-right";
  if (pos.endsWith("left")) return "left";
  if (pos.endsWith("right")) return "right";
  return "center";
}

function animateResultsStageBody(container, elapsed = 0, baseDelay = 0, baseDur = 460) {
  if (!container) return;
  const reduced = reducedMotion.matches;
  const ease = "cubic-bezier(.19,1,.22,1)";
  if (reduced) {
    motionAt(container, [{ opacity: 0 }, { opacity: 1 }], 180, elapsed, 0, ease);
    return;
  }
  // 1) Hero podium cards — calm lift & medallion spring pop
  container.querySelectorAll(".results-hero-card").forEach((card, i) => {
    const d = baseDelay + i * 74;
    motionAt(card, [
      { opacity: 0, transform: "translateY(18px) scale(.976)" },
      { opacity: 1, transform: "none" },
    ], baseDur + 120, elapsed, d, ease);
    const medal = card.querySelector(".results-medal");
    if (medal) {
      motionAt(medal, [
        { opacity: 0, transform: "scale(.76)" },
        { opacity: 1, transform: "scale(1.06)", offset: 0.7 },
        { opacity: 1, transform: "scale(1)" },
      ], baseDur + 60, elapsed, d + 110, ease);
    }
  });
  // 2) Cards grid — tight micro-stagger + rank pop
  container.querySelectorAll(".results-card").forEach((card, i) => {
    const d = baseDelay + Math.min(360, i * 48);
    motionAt(card, [
      { opacity: 0, transform: "translateY(14px) scale(.982)" },
      { opacity: 1, transform: "none" },
    ], baseDur + 60, elapsed, d, ease);
    const rk = card.querySelector(".results-card-rank");
    if (rk && card.classList.contains("is-winner")) {
      motionAt(rk, [
        { opacity: 0, transform: "scale(.82)" },
        { opacity: 1, transform: "scale(1)" },
      ], baseDur, elapsed, d + 95, ease);
    }
  });
  // 3) Table shell glides in gently (single unified timeline — no double CSS/WAAPI clash!)
  container.querySelectorAll(".results-table-shell").forEach((shell) => {
    const shellDelay = baseDelay + (container.querySelector(".results-hero-card") ? 130 : 0);
    motionAt(shell, [
      { opacity: 0, transform: "translateY(11px) scale(.994)" },
      { opacity: 1, transform: "none" },
    ], baseDur + 60, elapsed, shellDelay, ease);
    shell.querySelectorAll(".results-table-head").forEach((head) => {
      motionAt(head, [
        { opacity: 0, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ], Math.round(baseDur * 0.65), elapsed, shellDelay + 55, ease);
    });
    shell.querySelectorAll(".results-row-body").forEach((row, i) => {
      const rd = shellDelay + 85 + Math.min(340, i * 42);
      motionAt(row, [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ], Math.round(baseDur * 0.86), elapsed, rd, ease);
    });
  });
  // 4) Pager eases in quietly after rows
  container.querySelectorAll(".results-pager").forEach((pager) => {
    motionAt(pager, [
      { opacity: 0, transform: "translateY(5px)" },
      { opacity: 1, transform: "none" },
    ], Math.round(baseDur * 0.72), elapsed, baseDelay + 240, ease);
  });
}

function enter(element, g, elapsed) {
  const look=g.speaker||g.messageLook;
  if(look && ["lower","ticker","message"].includes(g.kind)){
    element.dataset.face=look.face||"vazir";
    const automatic=g.kind==="message"?(g.message?.mode==="highlight"?"rose":"indigo"):g.kind==="ticker"?"ice":g.cue==="guest"?"amber":"jade";
    element.dataset.palette=g.speaker||look.palette==="project"?"":look.palette||automatic;
    const dir=g.style.position?.includes("left")?-1:1;
    const entrances={
     rise:[{opacity:0,transform:"translateY(48px)"},{opacity:1,transform:"translateY(-3px)",offset:.78},{opacity:1,transform:"none"}],
     wipe:[{clipPath:dir===1?"inset(0 0 0 100%)":"inset(0 100% 0 0)"},{clipPath:"inset(0)"}],
     soft:[{opacity:0,transform:"scale(.96)"},{opacity:1,transform:"none"}],
     slide:[{opacity:0,transform:"translateX("+dir*135+"px)"},{opacity:1,transform:"none"}]
    };
    if(Object.hasOwn(entrances,look.motion)&&!reducedMotion.matches&&elapsed<g.style.enter){
      atTime(element,entrances[look.motion],g.style.enter,elapsed);return
    }
  }
  const duration = g.style.enter;
  if (duration <= 0 || elapsed >= duration) return;
  if (reducedMotion.matches) {
    atTime(element, [{ opacity: 0 }, { opacity: 1 }], Math.min(140, duration), elapsed);
    return;
  }
  if (g.kind === "university") {
    atTime(element, [
      { opacity: .78, transform: "translateY(4px)" }, { opacity: 1, transform: "none" },
    ], Math.min(duration, 270), elapsed);
    return;
  }
  if(g.mood==="award-line"){
    atTime(element,[{opacity:0,transform:"translateY(25px)",clipPath:"inset(0 0 0 85% round 28px)"},{opacity:1,transform:"none",clipPath:"inset(0 round 24px)"}],duration,elapsed);
    motionAt(element.querySelector(".award-details"),[{opacity:0,transform:"translateX(48px)"},{opacity:1,transform:"none"}],duration*.8,elapsed,duration*.3);
    return;
  }
  if (g.kind === "message") {
    enterMessage(element, duration, elapsed);
    return;
  }
  if (g.kind === "lower") {
    enterLower(element, g, elapsed);
    return;
  } else if (g.kind === "social") {
    const edge = element.dataset.edge || socialEdge(g);
    const dir = edge === "left" ? -1 : edge === "right" ? 1 : 0;
    const rows = element.querySelectorAll(".social-row");
    rows.forEach((row, i) => {
      const delay = i / rows.length * duration * .24;
      motionAt(row, [
        { transform: dir ? `translateX(${dir * 26}px) scale(.975)` : "translateY(15px) scale(.975)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ], duration * .72, elapsed, delay);
      motionAt(row.querySelector(".social-emblem"), [
        { transform: dir ? `translateX(${dir * 10}px) scale(.86)` : "scale(.86)", opacity: .25 },
        { transform: "none", opacity: 1 },
      ], duration * .62, elapsed, delay + duration * .08);
      motionAt(row.querySelector(".social-copy"), [
        { transform: dir ? `translateX(${dir * 14}px)` : "translateY(8px)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ], duration * .58, elapsed, delay + duration * .14);
    });
    return;
  } else if (g.full) {
    atTime(element, [{ opacity: 0 }, { opacity: 1 }], duration, elapsed, "cubic-bezier(.22,.6,.35,1)");
    if (g.mood === "results") {
      const ease = "cubic-bezier(.19,1,.22,1)";
      const scale = Math.max(0.75, duration / 900);
      motionAt(element.querySelector(".results-eyebrow"), [
        { opacity: 0, transform: "translateY(10px) scale(.96)" },
        { opacity: 1, transform: "none" },
      ], 440 * scale, elapsed, 35 * scale, ease);
      motionAt(element.querySelector(".results-title"), [
        { opacity: 0, transform: "translateY(16px)", clipPath: "inset(0 0 100% 0)" },
        { opacity: 1, transform: "none", clipPath: "inset(-16% -4% -22% -4%)" },
      ], 580 * scale, elapsed, 85 * scale, ease);
      motionAt(element.querySelector(".results-accent-rule"), [
        { opacity: 0, transform: "scaleX(0)" },
        { opacity: 1, transform: "scaleX(1)" },
      ], 500 * scale, elapsed, 150 * scale, ease);
      motionAt(element.querySelector(".results-subline"), [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ], 440 * scale, elapsed, 190 * scale, ease);
      motionAt(element.querySelector(".results-footnote"), [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ], 400 * scale, elapsed, 420 * scale, ease);
      animateResultsStageBody(element.querySelector(".results-stage-body"), elapsed, 220 * scale, 460 * scale);
    } else if (g.mood === "results-teaser") {
      const ease = "cubic-bezier(.19,1,.22,1)";
      const scale = Math.max(0.75, duration / 1050);
      motionAt(element.querySelector(".rt-eyebrow"), [
        { opacity: 0, transform: "translateY(10px) scale(.95)" },
        { opacity: 1, transform: "none" },
      ], 460 * scale, elapsed, 40 * scale, ease);
      motionAt(element.querySelector(".rt-title"), [
        { opacity: 0, transform: "translateY(18px)", clipPath: "inset(0 0 100% 0)" },
        { opacity: 1, transform: "none", clipPath: "inset(-16% -4% -22% -4%)" },
      ], 620 * scale, elapsed, 95 * scale, ease);
      motionAt(element.querySelector(".rt-rule"), [
        { opacity: 0, transform: "scaleX(0)" },
        { opacity: 1, transform: "scaleX(1)" },
      ], 520 * scale, elapsed, 175 * scale, ease);
      motionAt(element.querySelector(".rt-subtitle"), [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ], 460 * scale, elapsed, 215 * scale, ease);
      motionAt(element.querySelector(".rt-clock-card"), [
        { opacity: 0, transform: "translateY(18px) scale(.955)" },
        { opacity: 1, transform: "none" },
      ], 600 * scale, elapsed, 260 * scale, ease);
      element.querySelectorAll(".rt-step").forEach((step, i) => {
        motionAt(step, [
          { opacity: 0, transform: "translateY(14px) scale(.975)" },
          { opacity: 1, transform: "none" },
        ], 500 * scale, elapsed, (360 + i * 75) * scale, ease);
      });
      motionAt(element.querySelector(".rt-wave-wrap"), [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ], 460 * scale, elapsed, 560 * scale, ease);
    } else {
      for (const [part, delay, lift] of [[".scene-eyebrow", .08, 12], ["h1", .14, 17], [".scene-divider", .21, 10], [".timer", .25, 24], [".caption", .36, 13]]) {
        motionAt(element.querySelector(part), [
          { opacity: 0, transform: "translateY(" + lift + "px)" },
          { opacity: 1, transform: "none" },
        ], duration * (1 - delay), elapsed, duration * delay);
      }
      for (const [selector, delay, lift] of [[".promo-timer", .12, 14], [".workshop-type", .16, 10], [".workshop-speaker", .20, 32], [".workshop-subtitle", .29, 15],
        [".workshop-credit", .36, 16], [".workshop-highlights", .43, 13], [".workshop-note", .50, 9], [".workshop-footer", .55, 11]]) {
        motionAt(element.querySelector(selector), [
          { opacity: 0, transform: "translateY(" + lift + "px)" }, { opacity: 1, transform: "none" },
        ], duration * (1 - delay), elapsed, duration * delay);
      }
    }
    element.querySelectorAll(".scene-mark-surface").forEach((mark, i) => motionAt(mark, [
      { transform: "translateY(8px) scale(.98)", opacity: 0 }, { transform: "none", opacity: Number(mark.dataset.baseOpacity ?? mark.style.opacity ?? 1) },
    ], duration * .67, elapsed, i * duration * .11));
    return;
  } else {
    atTime(element, [
      { transform: g.kind === "event" || g.kind === "university" || g.kind === "sponsor" ? "scale(.92)" : "translateY(18px)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ], duration, elapsed);
  }
  element.querySelectorAll(".copy:not(.moving)").forEach((part, index) => motionAt(part, [
    { opacity: 0, transform: "translateY(15px)" }, { opacity: 1, transform: "none" },
  ], duration * .43, elapsed, duration * (.25 + Math.min(index, 4) * .07)));
}

function leave(element, cue, elapsed) {
  const exitMs = cue.style.exit;
  if (exitMs <= 0 || elapsed >= exitMs) return;
  const reduced = reducedMotion.matches;
  if (cue.kind === "message" && !reduced) {
    leaveMessage(element, exitMs, elapsed);
    return;
  }
  if (cue.kind === "lower" && !reduced) {
    leaveLower(element, cue, elapsed);
    return;
  }
  if (reduced) {
    retargetExit(element, { opacity: 0, transform: "none" }, Math.min(140, exitMs), elapsed, { ease: "cubic-bezier(.36,0,.54,1)" });
    return;
  }
  if (cue.full) {
    element.classList.add("exiting");
    // Step 1 (0-44%): typography, pills, dividers, timer, and promo details dissolve upward cleanly without expensive per-element blur passes.
    const copySelectors = cue.mood === "promo"
      ? [".promo-timer", ".workshop-type", ".workshop-title", ".workshop-subtitle", ".workshop-highlights", ".workshop-note", ".workshop-footer"]
      : cue.mood === "results"
        ? [".results-eyebrow", ".results-title", ".results-accent-rule", ".results-subline", ".results-stage-body", ".results-footnote"]
        : cue.mood === "results-teaser"
          ? [".rt-eyebrow", ".rt-title", ".rt-rule", ".rt-subtitle", ".rt-clock-card", ".rt-flow", ".rt-wave-wrap"]
          : [".scene-eyebrow", "h1", ".scene-divider", ".timer", ".caption"];
    const copyParts = copySelectors.flatMap((selector) => [...element.querySelectorAll(selector)]);
    copyParts.forEach((part, i) => {
      const delay = copyParts.length > 1 ? (i / (copyParts.length - 1)) * exitMs * .13 : 0;
      retargetExit(part, { opacity: 0, transform: "translateY(-14px) scale(.985)" }, exitMs * .44, elapsed, {
        delay, ease: "cubic-bezier(.32,0,.18,1)",
      });
    });
    if (cue.mood === "promo") {
      element.querySelectorAll(".workshop-credit").forEach((credit) => {
        retargetExit(credit, { opacity: 0, transform: "translateY(-6px)" }, exitMs * .36, elapsed, {
          ease: "cubic-bezier(.32,0,.22,1)",
        });
      });
      element.querySelectorAll(".workshop-speaker").forEach((card) => {
        retargetExit(card, { opacity: 0, transform: "translateY(-10px) scale(.972)" }, exitMs * .48, elapsed, {
          delay: exitMs * .10, ease: "cubic-bezier(.32,0,.22,1)",
        });
      });
    }
    // Step 2 (16-66%): logos hold slightly longer and glide softly into the camera space.
    element.querySelectorAll(".scene-mark-surface").forEach((mark, i) => {
      retargetExit(mark, { opacity: 0, transform: "translateY(-10px) scale(.96)" }, exitMs * .50, elapsed, {
        delay: exitMs * (.16 + i * .05), ease: "cubic-bezier(.32,0,.24,1)",
      });
    });
    // Step 3 (18-100%): atmospheric surface & silk folds open via feathered radial iris + scale handoff to reveal live camera.
    // Keep parent .slate flat (opacity only) so Chromium does not re-project a scaled masked 1080p subtree.
    const scene = element.querySelector(".slate-scene");
    if (scene) {
      retargetExit(scene, { opacity: 0, transform: "scale(1.045) translateY(-6px)", "--exit-hole": "130%" }, exitMs * .82, elapsed, {
        delay: exitMs * .18, ease: "cubic-bezier(.32,0,.18,1)", extra: { "--exit-hole": "-25%" },
      });
    }
    retargetExit(element, { opacity: 0 }, exitMs * .70, elapsed, {
      delay: exitMs * .30, ease: "cubic-bezier(.35,0,.2,1)",
    });
    return;
  }
  if (cue.kind === "social") {
    const edge = element.dataset.edge || socialEdge(cue);
    const dir = edge === "left" ? -1 : edge === "right" ? 1 : 0;
    const parts = [...element.querySelectorAll(".social-row")].reverse();
    parts.forEach((part, index) => {
      const staggered = parts.length > 1;
      const duration = exitMs * (staggered ? .76 : 1);
      const delay = staggered ? exitMs * .20 * index / (parts.length - 1) : 0;
      const to = { opacity: 0, transform: dir ? `translateX(${dir * 22}px) scale(.98)` : "translateY(10px)" };
      for (const child of part.querySelectorAll(".social-emblem, .social-copy")) {
        if (child.getAnimations().length) retargetExit(child, { opacity: 0, transform: "none" }, duration * .85, elapsed, { delay });
      }
      retargetExit(part, to, duration, elapsed, { delay, ease: "cubic-bezier(.36,0,.54,1)" });
    });
    return;
  }
  for (const child of element.querySelectorAll(".copy:not(.moving)")) {
    if (child.getAnimations().length) retargetExit(child, { opacity: 0, transform: "none" }, exitMs * .8, elapsed);
  }
  const to = {
    opacity: 0,
    transform: cue.kind === "event" || cue.kind === "university" || cue.kind === "sponsor" ? "scale(.94)" : "translateY(9px)",
  };
  retargetExit(element, to, exitMs, elapsed, { ease: "cubic-bezier(.36,0,.54,1)" });
}

function position(target, layout, scale) {
  target.classList.toggle("custom-placement", !!layout);
  target.style.setProperty("--scale", layout?.scale ?? scale);
  if (!layout) return;
  const [vertical, horizontal] = layout.anchor === "center" ? ["middle", "center"] : layout.anchor.split("-");
  target.style.setProperty("--x", `${layout.x}px`);
  target.style.setProperty("--y", `${layout.y}px`);
  target.style.setProperty("--ax", horizontal === "left" ? "0%" : horizontal === "right" ? "-100%" : "-50%");
  target.style.setProperty("--ay", vertical === "top" ? "0%" : vertical === "bottom" ? "-100%" : "-50%");
}

function setLayout(element, graphic, brand) {
  if (!graphic.full) {
    const baseScale = graphic.kind === "university" && graphic.style.scale === 1 && brand?.universityScale > 0
      ? brand.universityScale
      : graphic.style.scale;
    position(element, graphic.layout, baseScale);
    if (graphic.kind === "message") {
      const modeWidths = { bar: graphic.message.lines >= 4 ? 1640 : 1270, crawl: 1470, highlight: graphic.message.lines >= 4 ? 1320 : 1000, popup: 570 };
      element.style.setProperty("--message-width", `${graphic.messageLook.width || modeWidths[graphic.message.mode]}px`);
      element.style.setProperty("--safe", `${(brand?.safe ?? 64) + graphic.messageLook.margin}px`);
    }
    if (graphic.kind === "social" && element.firstElementChild) {
      element.firstElementChild.dataset.edge = socialEdge(graphic);
    }
    return;
  }
  const safe = brand?.safe ?? 64;
  for (const key of ["content", "eventMark", "universityMark"]) {
    const target = element.querySelector(`[data-design-target="${key}"]`);
    if (!target) continue;
    const rawLayout = key === "content" ? graphic.layout : graphic.look?.[key]?.layout;
    let resolved = rawLayout ?? stageDefault(key, graphic.mood, graphic.look?.logoSpacing);
    if (!rawLayout && key === "universityMark" && brand?.universityScale > 0 && brand.universityScale !== 1) {
      resolved = { ...resolved, scale: brand.universityScale };
    }
    position(target, resolved, 1);
    if (key === "content" && !["promo", "results", "results-teaser"].includes(graphic.mood)) {
      const [, h] = resolved.anchor === "center" ? ["middle", "center"] : resolved.anchor.split("-");
      const maxW = h === "left"
        ? Math.max(420, 1920 - safe - resolved.x)
        : h === "right"
          ? Math.max(420, resolved.x - safe)
          : Math.max(420, 2 * Math.min(resolved.x - safe, 1920 - safe - resolved.x));
      target.style.maxWidth = `${Math.min(1440, Math.round(maxW))}px`;
    }
  }
}

function scrollTicker(element, g, elapsed, isPaused, onAnimation) {
  const line = element.querySelector(".moving");
  if (!line) return;
  const rail = line.parentNode.clientWidth;
  const width = line.offsetWidth;
  const rtl = getComputedStyle(line).direction === "rtl";
  const start = rtl ? rail : -width;
  const end = rtl ? -width : rail;
  const duration = (rail + width) / g.speed * 1000;
  const animation = line.animate([{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }], {
    id: "marquee", duration, iterations: Infinity, easing: "linear",
  });
  animation.currentTime = elapsed % duration;
  if (isPaused()) animation.pause();
  onAnimation?.(animation);
}

export function renderer(stage) {
  const layers = new Map();
  const retiring = new Map();
  const marquees = new Set();
  let active;
  let lastPreview;
  let exitSequence = 0;
  let timer;
  let clockTimer;
  let brandKey = "";
  let fontName = "";
  let loadedFont;
  let standaloneLive;
  let previousScene;
  let offset = 0;
  const previewOptions = {
    guides: true,
    background: "simulated",
    safeArea: true,
    crosshair: true,
    pauseAmbient: false,
  };

  function normRect(el, surface, scale) {
    if (!el || !scale) return { x: 0, y: 0, width: 0, height: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.round((r.left - surface.left) / scale),
      y: Math.round((r.top - surface.top) / scale),
      width: Math.round(r.width / scale),
      height: Math.round(r.height / scale),
    };
  }

  function applyPreviewOptions(opts = {}) {
    const isPreview = document.body.classList.contains("preview");
    if (typeof opts.pauseAmbient === "boolean") {
      previewOptions.pauseAmbient = opts.pauseAmbient;
      document.body.classList.toggle("pause-ambient", opts.pauseAmbient);
      syncMarquees();
    }
    if (!isPreview) return;
    if (typeof opts.guides === "boolean") {
      previewOptions.guides = opts.guides;
      stage.classList.toggle("hide-guides", !opts.guides);
    }
    const bg = opts.background;
    if (bg === "simulated" || bg === "checker" || bg === "transparent" || bg === "black") {
      previewOptions.background = bg;
      document.body.dataset.previewBg = bg;
    }
    if (typeof opts.safeArea === "boolean") {
      previewOptions.safeArea = opts.safeArea;
      document.body.classList.toggle("hide-safe-area", !opts.safeArea);
    }
    if (typeof opts.crosshair === "boolean") {
      previewOptions.crosshair = opts.crosshair;
      document.body.classList.toggle("hide-crosshair", !opts.crosshair);
    }
  }

  const isMarqueePaused = () =>
    document.body.classList.contains("inactive-source") ||
    document.body.classList.contains("pause-ambient") ||
    !!active?.design;
  function syncMarquees() {
    const paused = isMarqueePaused();
    for (const animation of marquees) {
      const target = animation.effect?.target;
      if (!target || !target.isConnected) {
        marquees.delete(animation);
        continue;
      }
      if (paused && animation.playState === "running") animation.pause();
      else if (!paused && animation.playState === "paused") animation.play();
    }
  }
  const registerMarquee = (animation) => {
    if (animation) marquees.add(animation);
  };
  const bodyObserver = new MutationObserver(syncMarquees);
  bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

  function fit() {
    if (!active || active.design) return;
    const slate = layers.get("screen")?.content ?? layers.get("countdown")?.content;
    const event = layers.get("event")?.element;
    const university = layers.get("university")?.element;
    const sceneEvent = slate?.querySelector('[data-design-target="eventMark"]');
    const message = layers.get("message")?.element;
    const occupied = [...layers]
      .filter(([kind, layer]) => kind !== "message" && !layer.leaving)
      .map(([, layer]) => layer.element);
    if (standaloneLive) occupied.push(standaloneLive);
    fitLiveOverlays(stage, { event, university, sceneEvent }, message, occupied, active.brand.safe);
  }
  const sizes = new ResizeObserver(fit);
  const resize = () => {
    stage.style.setProperty("--stage-scale", Math.min(innerWidth / 1920, innerHeight / 1080));
    fit();
  };
  window.addEventListener("resize", resize);
  resize();

  function triggerPreviewExit(payload = {}) {
    const source = active && Object.keys(active.graphics ?? {}).length && layers.size > 0
      ? active
      : lastPreview;
    if (!source?.graphics) return;
    const now = Date.now() + offset;
    const respawn = source !== active || layers.size === 0;
    const nextGraphics = {};
    for (const [kind, item] of Object.entries(source.graphics)) {
      if (payload?.kind && kind !== payload.kind) {
        nextGraphics[kind] = item;
        continue;
      }
      const baseStyle = item.style ?? {};
      const exitDuration = payload?.exit ?? (baseStyle.exit > 0 ? baseStyle.exit : item.full ? 900 : 600);
      const enterDuration = baseStyle.enter ?? 700;
      nextGraphics[kind] = {
        ...item,
        id: respawn ? `${item.id}-exit-${++exitSequence}` : item.id,
        start: respawn ? now - enterDuration : item.start,
        end: now,
        style: { ...baseStyle, exit: exitDuration },
      };
    }
    active = { ...source, graphics: nextGraphics, design: false };
    stage.classList.remove("designing");
    render();
  }

  if (typeof window !== "undefined" && location.pathname === "/preview") {
    window.addEventListener("message", (event) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data?.type === "preview-exit" || event.data?.type === "raya-preview-exit" || event.data?.type === "i2p-preview-exit") {
        triggerPreviewExit(event.data);
      }
    });
  }

  function applyBrand(brand) {
    if (!brand) return;
    const locale = resolveLocale(null, brand);
    const nextKey = [brand.navy, brand.orange, brand.white, brand.ink, brand.safe, brand.builtInBrand, locale].join("|");
    if (nextKey !== brandKey) {
      brandKey = nextKey;
      stage.dataset.brand = isI2PBrand(brand) ? "i2p" : "custom";
      stage.dataset.locale = locale;
      stage.dir = locale === "en" ? "ltr" : "rtl";
      stage.lang = locale;
      document.documentElement.lang = locale;
      for (const key of ["navy", "orange", "white", "ink"]) {
        stage.style.setProperty(`--${key}`, brand[key]);
        const rgb = hexRGB(brand[key]);
        if (rgb) stage.style.setProperty(`--${key}-rgb`, rgb);
        else stage.style.removeProperty(`--${key}-rgb`);
      }
      stage.style.setProperty("--safe", `${brand.safe}px`);
    }
    const requested = brand.font || "";
    if (requested === fontName) return;
    fontName = requested;
    if (!requested) {
      if (loadedFont) {
        document.fonts.delete(loadedFont);
        loadedFont = null;
      }
      stage.style.removeProperty("--broadcast-font");
      return;
    }
    // Keep the previous font active until the new FontFace resolves to avoid a FOUT flash.
    const family = safeFontFamily("RAYA", requested);
    const face = new FontFace(family, `url("${assetURL(requested)}")`);
    face.load().then(() => {
      if (fontName !== requested) return;
      const previous = loadedFont;
      loadedFont = face;
      document.fonts.add(face);
      stage.style.setProperty("--broadcast-font", `"${face.family}", Vazirmatn, Tahoma, sans-serif`);
      if (previous && previous !== face) document.fonts.delete(previous);
    }).catch(() => {});
  }

  function tickClocks() {
    window.clearTimeout(clockTimer);
    if (!active) return;
    const now = Date.now() + offset;
    let nextTick = Infinity;
    for (const [, layer] of layers) {
      const g = layer.graphic;
      if (!g.clock) continue;
      const clock = layer.element.querySelector(".clock-value");
      if (!clock) continue;
      const remaining = active.clock?.running ? active.clock.deadline - now : active.clock?.remaining ?? 0;
      updateClock(clock, remaining, !active.design, g.full, resolveLocale(g, active.brand));
      if(g.mood==="results-teaser"){
        const seconds=Math.max(0,Math.ceil(remaining/1000));
        const ticks=layer.element.querySelector(".air-ticks");
        if(ticks && ticks.dataset.seconds!==String(seconds)){
          ticks.dataset.seconds=String(seconds);
          ticks.parentElement.classList.toggle("final-ten",seconds<=10);
          Array.from(ticks.children).forEach((el,i)=>el.classList.toggle("lit",i<((seconds-1)%60+1)));
        }
      }
      const promoBadge = clock.closest(".promo-timer");
      if (promoBadge) promoBadge.classList.toggle("is-zero", remaining <= 0);
      if (active.clock?.running && remaining > 0) nextTick = Math.min(nextTick, now + (remaining % 1000 || 1000));
    }
    if (Number.isFinite(nextTick)) clockTimer = window.setTimeout(tickClocks, Math.max(15, nextTick - now));
  }

  function retireLayer(kind, layer, duration, elapsed, onContentExit) {
    retiring.get(kind)?.remove();
    const tail = layer.element;
    if (duration > elapsed) {
      tail.removeAttribute("data-graphic");
      tail.dataset.layerState = "leaving";
      retiring.set(kind, tail);
      onContentExit();
      const motion = playAt(tail, [{ opacity: 1 }, { opacity: 1 }], duration, elapsed);
      if (motion) {
        motion.onfinish = () => {
          tail.remove();
          if (retiring.get(kind) === tail) retiring.delete(kind);
        };
      } else {
        tail.remove();
        retiring.delete(kind);
      }
    } else {
      tail.remove();
      retiring.delete(kind);
    }
  }

  function render() {
    window.clearTimeout(timer);
    let next = Infinity;
    const now = Date.now() + offset;
    const all = Object.values(active?.graphics ?? {}).filter((g) => !g.end || now < g.end + g.style.exit);
    const full = all
      .filter((g) => g.full)
      .sort((a, b) => (b.start - a.start) || (b.id - a.id) || a.kind.localeCompare(b.kind))[0];
    if (!full || full.end && full.end <= now) {
      previousScene?.remove();
      previousScene = null;
    }
    const markKinds = ["event", "university"];
    const marks = all.filter(g => markKinds.includes(g.kind));
    const visible = full ? [full, ...marks] : all;
    for (const kind of markKinds) stage.classList.toggle(`with-live-${kind}`, marks.some(g => g.kind === kind));
    document.body.classList.toggle("preview-full", !!full);
    for (const [kind, tail] of retiring) {
      if (!visible.some((g) => g.kind === kind)) {
        tail.remove();
        retiring.delete(kind);
      }
    }
    const nextLower = visible.find((g) => g.kind === "lower");
    const nextMessage = visible.find((g) => g.kind === "message");
    for (const [kind, layer] of layers) {
      if (visible.every((g) => g.kind !== kind || g.id !== layer.id) ||
        (kind === "event" && layer.live !== active.live)) {
        if (full && layer.graphic.full && !active.design && !reducedMotion.matches && full.style.enter > now - full.start) {
          previousScene?.remove();
          const tail = previousScene = layer.element;
          tail.removeAttribute("data-graphic");
          const elapsed = Math.max(0, now - full.start);
          const frames = layer.leaving ? [{ opacity: getComputedStyle(tail).opacity }, { opacity: 0 }] : [{ opacity: 1 }, { opacity: 1 }];
          const motion = playAt(tail, frames, full.style.enter, elapsed);
          if (motion) {
            motion.onfinish = () => {
              tail.remove();
              if (previousScene === tail) previousScene = null;
            };
          } else {
            tail.remove();
            if (previousScene === tail) previousScene = null;
          }
        } else if (kind === "message" && nextMessage && !active.design && !reducedMotion.matches) {
          const elapsed = Math.max(0, now - nextMessage.start);
          retireLayer("message", layer, 250, elapsed, () => leaveMessage(layer.content, 250, elapsed));
        } else if (kind === "lower" && nextLower && !active.design && !reducedMotion.matches && nextLower.style.enter >= 400) {
          const duration = Math.min(200, nextLower.style.enter * .31, layer.graphic.style.exit);
          const elapsed = Math.max(0, now - nextLower.start);
          retireLayer("lower", layer, duration, elapsed, () => leaveLower(layer.content, layer.graphic, elapsed, duration));
        } else if (visible.some((g) => g.kind === kind) && !active.design && !reducedMotion.matches && layer.graphic.style.exit > 0 && !layer.leaving) {
          const incoming = visible.find((g) => g.kind === kind);
          const duration = Math.min(220, layer.graphic.style.exit);
          const elapsed = Math.max(0, now - incoming.start);
          retireLayer(kind, layer, duration, elapsed, () => leave(layer.content, { ...layer.graphic, style: { ...layer.graphic.style, exit: duration } }, elapsed));
        } else {
          layer.element.remove();
        }
        const oldFilm=layer.element.querySelector("video");
        if(oldFilm){oldFilm.onloadedmetadata=null;oldFilm.muted=true;oldFilm.pause()}
        sizes.unobserve(layer.element);
        const board = layer.element.querySelector(".results-board, .rt-shell");
        if (board) fitResults.unobserve(board);
        layers.delete(kind);
      }
    }
    const liveOnItsOwn = active?.live && !full && !visible.some((g) => g.kind === "event");
    if (liveOnItsOwn && !standaloneLive) {
      standaloneLive = node("div", "placement top-right standalone-live");
      standaloneLive.dataset.graphic = "standalone-live";
      standaloneLive.dataset.layerId = "standalone-live";
      standaloneLive.dataset.layerKind = "standalone-live";
      standaloneLive.dataset.layerFull = "0";
      standaloneLive.dataset.layerZ = String(LAYER_Z["standalone-live"]);
      standaloneLive.dataset.layerState = "active";
      standaloneLive.append(node("span", "live-badge", "LIVE"));
      stage.append(standaloneLive);
    } else if (!liveOnItsOwn && standaloneLive) {
      standaloneLive.remove();
      standaloneLive = null;
    }
    for (const g of visible) {
      const z = layerZ(g);
      let layer = layers.get(g.kind);
      if (!layer) {
        const element = node("div", g.full ? "full-layer" : `placement ${g.style.position}`);
        const content = graphicContent(g, active.brand, active.live);
        element.dataset.graphic = g.kind;
        element.dataset.layerId = String(g.id);
        element.dataset.layerKind = g.kind;
        element.dataset.layerFull = g.full ? "1" : "0";
        element.dataset.layerZ = String(z);
        const enterMs = g.style?.enter ?? 0;
        const enterElapsed = Math.max(0, now - g.start);
        const entering = !active.design && enterMs > 0 && enterElapsed < enterMs;
        element.dataset.layerState = entering ? "entering" : "active";
        if (markKinds.includes(g.kind)) element.classList.add("live-mark-layer");
        element.style.setProperty("--title-size", `${g.style.fontSize}px`);
        if (g.style.color) element.style.setProperty("--text", g.style.color);
        element.append(content);
        stage.append(element);
        layer = { id: g.id, element, content, graphic: g, live: active.live, leaving: false, z, enterUntil: entering ? g.start + enterMs : 0 };
        layers.set(g.kind, layer);
        sizes.observe(element);
        setLayout(element, g, active.brand);
        content.runFestival?.(enterElapsed,active.design);
        enter(content, g, enterElapsed);
        if (g.full && !active.design && enterElapsed < 500 && !reducedMotion.matches) {
          const veil = node("div","air-veil");veil.dataset.transition=g.transition||"sweep";
          veil.style.setProperty("--air",g.board?.accent || "#60caff");
          element.append(veil);
          veil.onanimationend=()=>veil.remove();
        }
        if (entering) {
          window.setTimeout(() => {
            if (layers.get(g.kind) === layer && !layer.leaving && element.isConnected) {
              element.dataset.layerState = "active";
            }
          }, Math.max(15, enterMs - enterElapsed));
        }
        if (g.kind === "message" && !active.design) {
          crawlMessage(content, { ...g, localStart: g.start - offset }, reducedMotion.matches, {
            isPaused: isMarqueePaused, onAnimation: registerMarquee,
          });
        }
        scrollTicker(content, g, enterElapsed, isMarqueePaused, registerMarquee);
      } else {
        layer.element.dataset.layerId = String(g.id);
        layer.element.dataset.layerFull = g.full ? "1" : "0";
        layer.element.dataset.layerZ = String(z);
        layer.z = z;
        // Recover cleanly if a reused ID (e.g. exit-test or countdown reset) returns from leaving state.
        if (layer.leaving && (!g.end || now < g.end)) {
          layer.leaving = false;
          layer.element.dataset.layerState = "active";
          restoreLeaving(layer.content);
          for (const mark of layer.content.querySelectorAll(".scene-mark-surface")) {
            if (mark.dataset.baseOpacity) mark.style.opacity = mark.dataset.baseOpacity;
          }
          enter(layer.content, g, Math.max(0, now - g.start));
        }
        if (g.kind === "event") {
          const lockup = layer.content.querySelector(".event-lockup, .i2p-lockup");
          if (lockup) lockup.style.opacity = g.opacity > 0 ? g.opacity : active.brand?.opacity > 0 ? active.brand.opacity : 1;
        } else if (g.kind === "university") {
          const surface = layer.content.querySelector(".university-mark-surface");
          if (surface) surface.style.opacity = g.opacity > 0 ? g.opacity : active.brand?.universityOpacity > 0 ? active.brand.universityOpacity : 1;
        }
      }
      setLayout(layer.element, g, active.brand);
      if (g.end) {
        if (now >= g.end && !layer.leaving) {
          layer.leaving = true;
          layer.element.dataset.layerState = "leaving";
          leave(layer.content, g, now - g.end);
        }
        next = Math.min(next, now < g.end ? g.end : g.end + g.style.exit);
      }
      if (g.full && g.clock && !layer.graphic.clock) {
        if (g.mood === "promo") {
          layer.content.classList.add("timed");
          const promoBadge = createPromoTimer(g, active.brand, resolveLocale(g, active.brand));
          layer.content.append(promoBadge);
          if (!reducedMotion.matches) {
            playAt(promoBadge, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 470, 0, { delay: 90 });
          }
        } else {
          const body = layer.content.querySelector(".content");
          const oldHeight = body.offsetHeight;
          layer.content.classList.add("timed");
          const h1 = body.querySelector("h1");
          if (g.heading && h1) h1.textContent = g.heading;
          const clockBox = addTimer(body);
          if (!reducedMotion.matches) {
            const lift = (body.offsetHeight - oldHeight) / 2;
            for (const part of body.querySelectorAll(".copy")) {
              for (const anim of part.getAnimations()) anim.cancel();
              playAt(part, [{ transform: "translateY(" + lift + "px)" }, { transform: "none" }], 540, 0);
            }
            playAt(clockBox, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], 470, 0, { delay: 110 });
          }
        }
      }
      layer.graphic = g;
      if (g.mood === "promo" && g.clock) {
        const promoBadge = layer.element.querySelector(".promo-timer");
        if (promoBadge) promoBadge.style.setProperty("--promo-timer-left", `${promoTimerClearance(g, active.brand)}px`);
      }
      if (g.mood === "results" && g.board && !isFaculty(g.board)) {
        const plan = resolveResultsPlan(g.board);
        const boardEl = layer.content.querySelector(".results-board");
        if (boardEl && plan.autoCycle && !g.fixedPage && !active.design && !isMarqueePaused()) {
          const cycleMs = plan.cycleSeconds * 1000;
          const elapsed = Math.max(0, now - g.start);
          const wantPage = Math.floor(elapsed / cycleMs) % plan.totalPages;
          const curPage = Number(boardEl.dataset.resultsPage || 0);
          if (wantPage !== curPage && boardEl.dataset.resultsFlipping !== "1") {
            const oldBody = boardEl.querySelector(".results-stage-body");
            const locale = resolveLocale(g, active.brand);
            const cols = Array.isArray(g.board.columns) ? g.board.columns : [];
            const rows = Array.isArray(g.board.rows) ? g.board.rows : [];
            const swapIn = () => {
              if (!boardEl.isConnected) return;
              const nextBody = buildResultsStageBody(g.board, cols, rows, wantPage, plan.totalPages, locale === "en", cycleMs);
              const cur = boardEl.querySelector(".results-stage-body");
              if (cur) {
                const lockedH = cur.style.minHeight;
                if (lockedH) nextBody.style.minHeight = lockedH;
                cur.replaceWith(nextBody);
                window.setTimeout(() => { nextBody.style.minHeight = ""; }, 560);
              }
              boardEl.dataset.resultsPage = String(wantPage);
              boardEl.dataset.resultsFlipping = "0";
              animateResultsStageBody(nextBody, 0, 0, 420);
            };
            if (oldBody && !reducedMotion.matches) {
              boardEl.dataset.resultsFlipping = "1";
              oldBody.style.minHeight = `${oldBody.offsetHeight}px`;
              const exitAnim = oldBody.animate(
                [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-9px)" }],
                { duration: 240, easing: "cubic-bezier(.32,0,.24,1)", fill: "forwards" },
              );
              exitAnim.onfinish = swapIn;
              exitAnim.oncancel = swapIn;
            } else {
              swapIn();
            }
          }
          const nextFlip = g.start + (Math.floor(elapsed / cycleMs) + 1) * cycleMs;
          next = Math.min(next, nextFlip);
        }
      }
    }
    const slate = full && layers.get(full.kind)?.content;
    stage.classList.toggle("light-slate", !!slate && !slate.matches('[data-theme="dark"], [data-theme="atmosphere"], .dark-ground'));
    syncMarquees();
    fit();
    tickClocks();
    if (Number.isFinite(next)) timer = window.setTimeout(render, Math.max(15, next - now));
  }

  function getLayers() {
    const surface = stage.getBoundingClientRect();
    const scale = surface.width / 1920 || 1;
    const now = Date.now() + offset;
    const items = [];
    for (const [, layer] of layers) {
      const g = layer.graphic;
      const state = layer.leaving
        ? "leaving"
        : (layer.enterUntil > now ? "entering" : "active");
      const entry = {
        id: g.id,
        kind: g.kind,
        full: !!g.full,
        mood: g.mood || "",
        zIndex: layer.z ?? layerZ(g),
        state,
        visible: true,
        rect: normRect(layer.element, surface, scale),
        anchor: g.layout?.anchor || g.style?.position || (g.full ? "center" : "top-right"),
        scale: g.layout?.scale ?? g.style?.scale ?? 1,
        opacity: g.opacity > 0 ? g.opacity : 1,
        hasClock: !!g.clock,
      };
      if (g.full) {
        const targets = [];
        for (const el of layer.content.querySelectorAll("[data-design-target]")) {
          targets.push({ key: el.dataset.designTarget, rect: normRect(el, surface, scale) });
        }
        if (targets.length) entry.targets = targets;
      }
      items.push(entry);
    }
    if (standaloneLive) {
      items.push({
        id: "standalone-live",
        kind: "standalone-live",
        full: false,
        mood: "",
        zIndex: LAYER_Z["standalone-live"],
        state: "active",
        visible: true,
        rect: normRect(standaloneLive, surface, scale),
        anchor: "top-right",
        scale: 1,
        opacity: 1,
        hasClock: false,
      });
    }
    items.sort((a, b) => a.zIndex - b.zIndex || a.kind.localeCompare(b.kind));
    return items;
  }

  function getState() {
    const scale = Number(stage.style.getPropertyValue("--stage-scale")) || Math.min(innerWidth / 1920, innerHeight / 1080);
    return {
      width: 1920,
      height: 1080,
      scale,
      lightSlate: stage.classList.contains("light-slate"),
      previewFull: document.body.classList.contains("preview-full"),
      design: stage.classList.contains("designing"),
      guides: !stage.classList.contains("hide-guides"),
      live: !!active?.live,
      activeCount: layers.size + (standaloneLive ? 1 : 0),
      locale: stage.dataset.locale || "fa",
      previewOptions: { ...previewOptions },
    };
  }

  const renderFn = (snapshot) => {
    active = snapshot;
    if (snapshot && Object.keys(snapshot.graphics ?? {}).length) lastPreview = snapshot;
    stage.classList.toggle("designing", !!snapshot?.design);
    if (typeof snapshot?.guides === "boolean") {
      previewOptions.guides = snapshot.guides;
      stage.classList.toggle("hide-guides", !snapshot.guides);
    }
    if (snapshot) {
      offset = Number.isFinite(snapshot.now) ? snapshot.now - Date.now() : 0;
      applyBrand(snapshot.brand);
      if (!previewOptions.pauseAmbient) schedulePrewarm(snapshot.brand, snapshot.graphics);
    }
    render();
  };
  renderFn.getLayers = getLayers;
  renderFn.getState = getState;
  renderFn.setPreviewOptions = applyPreviewOptions;
  return renderFn;
}

export const maxCountdownSeconds = 30 * 24 * 60 * 60;

export const appThemes = {
  system: { label: "هماهنگ با سیستم", swatches: ["#F7F8FA", "#111318", "#3978F6"] },
  light: { label: "حالت روشن", swatches: ["#F7F8FA", "#FFFFFF", "#3978F6"] },
  dark: { label: "حالت تیره", swatches: ["#111318", "#181B22", "#3978F6"] },
};

export const broadcastThemes = {
  light: { label: "روشن (عاجی)", labelEn: "Light (Ivory)", swatches: ["#F9F4ED", "#24253B", "#EAB694"] },
  dark: { label: "تیره (سرمه‌ای)", labelEn: "Dark (Navy)", swatches: ["#101927", "#161B26", "#784B5B"] },
  event: { label: "هویت رویداد", labelEn: "Event Identity", swatches: ["#F6EDE3", "#32253A", "#EB9D70"] },
  atmosphere: { label: "فضای شمارش", labelEn: "Stage Atmosphere", swatches: ["#161729", "#373562", "#9C665F"] },
};

// Compatibility alias for broadcast scene/message theme pickers.
export const themes = broadcastThemes;

export const moods = {
  soon: "آغاز پخش",
  interval: "میان‌برنامه",
  technical: "وقفهٔ فنی",
  ending: "پایان",
  thanks: "سپاسگزاری",
  break: "استراحت",
  apology: "پوزش و تغییر زمان",
  "results-teaser": "تیزر اعلام نتایج (شمارش معکوس)",
  promo: "تیزر کارگاه یا رویداد",
};

export const moodsByOrder = ["soon", "interval", "technical", "ending", "thanks", "break", "apology", "results-teaser"];

export const logoVariants = {
  full: "ترکیب نشان و نوشته",
  bird: "فقط نشان",
  wordmark: "فقط نوشته",
  custom: "فایل سفارشی",
};

export function getLogoVariants(builtInBrand = "none", locale = "fa") {
  const en = locale === "en";
  if (builtInBrand === "i2p") {
    return en
      ? {
          full: "Bird Mark + I2P Wordmark",
          bird: "Bird Mark Only",
          wordmark: "I2P Wordmark Only",
          custom: "Custom File",
        }
      : {
          full: "ترکیب پرنده و I2P",
          bird: "فقط پرنده",
          wordmark: "فقط نوشتهٔ I2P",
          custom: "فایل سفارشی",
        };
  }
  return en
    ? {
        full: "Mark + Wordmark",
        bird: "Mark Only",
        wordmark: "Wordmark Only",
        custom: "Custom File",
      }
    : logoVariants;
}

export function eventAgnosticLabels(builtInBrand = "none", locale = "fa") {
  const en = locale === "en";
  if (builtInBrand === "i2p") {
    return en
      ? {
          event: "I2P Logo",
          university: "Urmia Univ. Logo",
          logos: "Both Logos (I2P + Urmia Univ.)",
          eventMark: "I2P Logo",
          universityMark: "Urmia Univ. Logo",
        }
      : {
          event: "لوگوی I2P",
          university: "لوگوی دانشگاه ارومیه",
          logos: "هر دو لوگو با هم (I2P + دانشگاه)",
          eventMark: "لوگوی I2P",
          universityMark: "لوگوی دانشگاه ارومیه",
        };
  }
  return en
    ? {
        event: "Primary Logo",
        university: "Secondary Logo",
        logos: "Both Logos Together",
        eventMark: "Primary Logo",
        universityMark: "Secondary Logo",
      }
    : {
        event: "لوگوی اصلی",
        university: "لوگوی دوم",
        logos: "هر دو لوگو با هم",
        eventMark: "لوگوی اصلی",
        universityMark: "لوگوی دوم",
      };
}

export const variants = { editorial: "تحریریه‌ای", minimal: "مینیمال", event: "هویت رویداد" };

const paths = {
  captions: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM5 12h4m3 0h7M5 16h8m3 0h3",
  podcast: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6",
  live: "M5 9a5 5 0 0 0 0 6m14-6a5 5 0 0 1 0 6M2 6a9 9 0 0 0 0 12M22 6a9 9 0 0 1 0 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  design: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m8-6v6m-3-3h6",
  setup: "M4 7h3m5 0h8M4 17h8m5 0h3m-8-10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  stop: "M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z",
  stack: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5",
  monitor: "M5 4h14a2 2 0 0 1 2 2v10H3V6a2 2 0 0 1 2-2Zm7 12v4m-5 0h10",
  frame: "M4 6h16v12H4zM8 9H7v2m10-2h1v2m0 2v2h-1m-9 0H7v-2",
  close: "m6 6 12 12M18 6 6 18",
  cycle: "M4 9a8 8 0 0 1 13-4l3 3m0-4v4h-4M20 15a8 8 0 0 1-13 4l-3-3m0 4v-4h4",
  play: "m8 5 12 7-12 7V5Z",
  reset: "M4 12a8 8 0 1 1 3 6m-3-2v-4h4",
  check: "m5 12 5 5L20 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  upload: "M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4",
  external: "M14 4h6v6m0-6-9 9m-1-8H5v14h14v-5",
  power: "M12 3v8m5-5a8 8 0 1 1-10 0",
  person: "M3 19h18M4 5h16v11H4zM10 10a2 2 0 1 0 0-.01M8 15a2.5 2.5 0 0 1 4-2m3-4h2m-2 4h2",
  group: "M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm5-5a3 3 0 1 1 2 5M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m2-7a4 4 0 0 1 4 4v3",
  mark: "m3 4 11 7 6-5-4 11-7 3 1-6-7-10Z",
  sponsor: "m12 3 2.5 5.2 5.5.8-4 4 .9 5.7-4.9-2.7-4.9 2.7.9-5.7-4-4 5.5-.8L12 3Z",
  qr: "M4 4h5v5H4zm11 0h5v5h-5zM4 15h5v5H4zm11-2v4h5m-7 3h7v-1m-6-6h5",
  clock: "M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  message: "M4 5h16v11H9l-5 4V5Zm4 4h8m-8 3h5",
  segment: "M4 5h16v14H4zm4 5h8m-8 4h6",
  expand: "M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  slash: "M3 3l18 18m-5-4a10 10 0 0 1-4 1c-6 0-10-6-10-6a18 18 0 0 1 4-4m3-1a9 9 0 0 1 3-1c6 0 10 6 10 6l-2 2",
  sun: "M12 4v2m0 12v2M4 12h2m12 0h2m-2.3-5.7-1.4 1.4M7.7 16.3l-1.4 1.4m0-11.4 1.4 1.4m8.6 8.6 1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
  system: "M4 5h16v11H4zM8 19h8m-4-3v3",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z",
  plus: "M12 5v14m-7-7h14",
  copy: "M8 8h11v11H8zM5 16H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v1",
  archive: "M4 5h16v4H4zm1 4h14v10H5zm5 4h4",
  trash: "M5 7h14m-9 0V5h4v2m-7 0v12h10V7",
  edit: "M4 20h4l10.5-10.5a2 2 0 0 0-4-4L4 16v4Z",
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z",
  image: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4.5 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM4 16.5l4.5-4.5 3.5 3.5 3-3 5 4",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  sidebar: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm5 0v14",
  minimize: "M5 12h14",
  maximize: "M5 5h14v14H5z",
  restore: "M8 5h11v11M5 8h11v11H5z",
  hardDrive: "M3 14h18v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Zm0 0 2.5-8.5A1 1 0 0 1 6.5 5h11a1 1 0 0 1 1 .5L21 14M7 17h.01M11 17h.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-4m0-4h.01",
  warning: "M12 4 3 19h18L12 4Zm0 6v4m0 3h.01",
  link: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18",
  layers: "m12 3 9 4.5-9 4.5-9-4.5L12 3Zm-9 9 9 4.5 9-4.5m-18 4.5 9 4.5 9-4.5",
  file: "M6 3h8l4 4v14H6V3Zm8 0v4h4",
  terminal: "m5 8 4 4-4 4m6 0h8",
};

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS(svg.namespaceURI, "path");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", fill: "none", class: "ico", "aria-hidden": "true" })) {
    svg.setAttribute(key, value);
  }
  for (const [key, value] of Object.entries({ d: paths[name] ?? paths.mark, stroke: "currentColor", "stroke-width": "1.65", "stroke-linecap": "round", "stroke-linejoin": "round" })) {
    path.setAttribute(key, value);
  }
  svg.append(path);
  return svg;
}

export const anchors = {
  "top-left": "بالا چپ", "top-center": "بالا وسط", "top-right": "بالا راست",
  "middle-left": "وسط چپ", center: "مرکز", "middle-right": "وسط راست",
  "bottom-left": "پایین چپ", "bottom-center": "پایین وسط", "bottom-right": "پایین راست",
};

export function anchorPoint(anchor, safe, scale = 1) {
  const [v, h] = anchor === "center" ? ["middle", "center"] : anchor.split("-");
  return {
    anchor, scale,
    x: h === "left" ? safe : h === "right" ? 1920 - safe : 960,
    y: v === "top" ? safe : v === "bottom" ? 1080 - safe : 540,
  };
}

export function stageDefault(target, mood = "soon", spacing = 42) {
  if (mood === "results" || mood === "results-teaser") {
    if (target === "eventMark") return { x: 1856, y: 50, anchor: "top-right", scale: 0.78 };
    if (target === "universityMark") return { x: 64, y: 50, anchor: "top-left", scale: 0.78 };
    return { x: 960, y: 540, anchor: "center", scale: 1 };
  }
  const compositions = {
    soon: [960, 587, 196], countdown: [960, 578, 186], interval: [960, 560, 184],
    technical: [1040, 555, 268], ending: [880, 535, 246], thanks: [960, 555, 264], break: [960, 573, 186], apology: [960, 562, 184], promo: [960, 634, 130],
  };
  const [x, y, markY] = compositions[mood] ?? compositions.soon;
  const gap = Math.max(0, Number(spacing ?? 42));
  const midpoint = mood === "promo" ? 1666 : x;
  if (target === "eventMark") return { x: Math.round(midpoint - 44 - gap / 2), y: markY, anchor: "center", scale: 1 };
  if (target === "universityMark") return { x: Math.round(midpoint + 59 + gap / 2), y: markY, anchor: "center", scale: 1 };
  return { x, y, anchor: "center", scale: 1 };
}

export function logoLockup(preset, mood = "soon", safe = 64, spacing = 42) {
  const eventMark = stageDefault("eventMark", mood, spacing);
  const universityMark = stageDefault("universityMark", mood, spacing);
  const gap = Math.max(0, Number(spacing ?? 42));
  const cornerScale = .88;
  if (preset === "left") {
    const y = Math.round(safe + 62 * cornerScale);
    return {
      eventMark: { ...eventMark, x: Math.round(safe + 59 * cornerScale), y, scale: cornerScale },
      universityMark: { ...universityMark, x: Math.round(safe + (118 + gap + 44) * cornerScale), y, scale: cornerScale },
    };
  }
  if (preset === "right") {
    const y = Math.round(safe + 62 * cornerScale);
    return {
      eventMark: { ...eventMark, x: Math.round(1920 - safe - (88 + gap + 59) * cornerScale), y, scale: cornerScale },
      universityMark: { ...universityMark, x: Math.round(1920 - safe - 44 * cornerScale), y, scale: cornerScale },
    };
  }
  if (preset === "split" || preset === "corners") {
    return {
      eventMark: { x: 1920 - safe, y: safe, anchor: "top-right", scale: cornerScale },
      universityMark: { x: safe, y: safe, anchor: "top-left", scale: cornerScale },
    };
  }
  return { eventMark, universityMark };
}

export function resolvePlacement(spec, config) {
  const { key, kind, scene, part = "content", mood = "soon" } = spec;
  const safe = config?.brand?.safe ?? 64;
  if (scene && part !== "content") {
    const raw = scene.look?.[part]?.layout;
    if (raw) return raw;
    const def = stageDefault(part, mood, scene.look?.logoSpacing);
    if (part === "universityMark" && config?.brand?.universityScale > 0 && config.brand.universityScale !== 1) {
      return { ...def, scale: config.brand.universityScale };
    }
    return def;
  }
  if (kind === "message") {
    const anchor = key === "message-popup" ? "bottom-left" : "bottom-center";
    return config?.layouts?.[key] ?? anchorPoint(anchor, safe + (config?.messageLook?.margin ?? 18), 1);
  }
  if (key === "screen") return scene?.layout ?? config?.layouts?.screen ?? stageDefault("content", mood);
  if (key === "countdownFull") return config?.layouts?.countdownFull ?? stageDefault("content", mood);
  const settings = config?.styles?.[kind] ?? (key === "university" ? { position: "top-left", scale: 1 } : { position: "top-right", scale: 1 });
  const fallbackScale = key === "university" ? (config?.brand?.universityScale ?? settings.scale ?? 1) : (settings.scale ?? 1);
  return config?.layouts?.[key] ?? config?.layouts?.[kind] ?? anchorPoint(settings.position, safe, fallbackScale);
}

const clockFormatter = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });

export function formatClockFa(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds];
  return parts.map((v) => clockFormatter.format(v)).join(":");
}

export function isValidTargetISO(iso, nowMs = Date.now()) {
  if (!iso) return false;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) && parsed > nowMs;
}

export function sceneDeadline(clockConfig, graphic, overrides = {}, nowMs = Date.now()) {
  if (overrides.countdownMode === "target") return Date.parse(overrides.target || "");
  if (overrides.seconds > 0) return nowMs + overrides.seconds * 1000;
  if (graphic?.returnSeconds) return nowMs + graphic.returnSeconds * 1000;
  return clockConfig?.mode === "target" ? Date.parse(clockConfig.target) : nowMs + (clockConfig?.seconds || 300) * 1000;
}

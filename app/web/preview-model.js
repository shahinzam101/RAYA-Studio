import { getKinds } from "./editors.js";
import { messageAnchor, messageSample } from "./message-desk.js";
import { eventAgnosticLabels, moodsByOrder, sceneDeadline } from "./studio-ui.js";

let previewID = 0;

function samplePlaceholders(config) {
  const isI2P = config?.brand?.builtInBrand === "i2p";
  return {
    siteLabel: isI2P ? "وب‌سایت جشنواره" : "وب‌سایت",
    siteUrl: isI2P ? "i2p.urmia.ac.ir" : "example.com",
    qrUrl: isI2P ? "https://i2p.urmia.ac.ir" : "https://example.com",
    messageText: isI2P ? "برای اطلاعات بیشتر به i2p.urmia.ac.ir مراجعه کنید." : "متن نمونهٔ پیام روی تصویر",
    crawlText: isI2P
      ? "برای اطلاعات بیشتر به i2p.urmia.ac.ir مراجعه کنید. · برای اطلاع از برنامه‌ها ما را در اینستاگرام و تلگرام دنبال کنید. · تا دقایقی دیگر بخش بعدی برنامه آغاز می‌شود."
      : "این یک متن نمونه برای زیرنویس روان است. · بخش بعدی برنامه تا دقایقی دیگر آغاز می‌شود.",
    tickerText: isI2P ? "اطلاعیهٔ جشنواره" : "اطلاعیهٔ برنامه",
    segmentText: "عنوان بخش برنامه",
  };
}

export function buildPreviewGraphic(config, kind, { mode = "", index = 0, canvas = false, forceFull, forceClock, message } = {}) {
  const baseStyle = config.styles?.[kind] ?? (kind === "university" ? { position: "top-left", scale: 1, fontSize: 46, hold: 0, enter: 700, exit: 600, color: "" } : {});
  const g = {
    id: ++previewID,
    kind,
    style: { ...baseStyle },
    start: Date.now(),
    end: 0,
    full: false,
    layout: config.layouts?.[kind],
  };
  if(kind==="lower"||kind==="ticker")g.messageLook=config.messageLook;
 const sample = samplePlaceholders(config);

  switch (kind) {
    case "lower": {
      g.cue=mode==="presenter"?"presenter":"guest";
      const guest = (mode === "presenter" ? config.presenter : config.guests[index]) ??
        (canvas ? { name: "نام مهمان", title: "عنوان برنامه" } : undefined);
      if (!guest?.name?.trim()) throw Error("نام را وارد کنید.");
      Object.assign(g, {
        heading: guest.name,
        subtitle: guest.title,
        detail: guest.organization,
        category: guest.category,
        asset: guest.logo,
      });
      g.layout = config.layouts?.[mode === "presenter" ? "host" : "guest"] ?? g.layout;
      g.variant = config.lowerThird;
      break;
    }
    case "social": {
      const links = config.links.filter((link) => link.value.trim() && (mode ? mode === link.platform : config.socialPlatforms.includes(link.platform)));
      if (canvas && !links.length) links.push({ platform: "website", label: sample.siteLabel, value: sample.siteUrl });
      if (!links.length) throw Error("نشانی این شبکه هنوز ثبت نشده است.");
      g.links = !mode && config.socialMode === "sequential" ? [links[index % links.length]] : links;
      break;
    }
    case "event":
      g.asset = config.brand.logo;
      if (!config.brand.animate) g.style.enter = g.style.exit = 0;
      break;
    case "university":
      g.asset = config.brand.universityLogo || "";
      g.opacity = config.brand.universityOpacity ?? 1;
      g.style.scale = Math.min(2, Math.max(0.4, (g.style.scale || 1) * (config.brand.universityScale ?? 1)));
      if (!config.brand.animate) g.style.enter = g.style.exit = 0;
      break;
    case "sponsor":
      g.asset = config.sponsors[index]?.asset;
      g.opacity = config.sponsors[index]?.opacity;
      g.demo = canvas && !g.asset;
      if (!g.asset && !g.demo) throw Error("ابتدا لوگوی فعال حامی را وارد کنید.");
      break;
    case "message": {
      const msgMode = message?.mode || "bar";
      const chosen = message ?? { ...messageSample(), text: sample.messageText };
      if (!chosen.text.trim()) throw Error("متن پیام را وارد کنید.");
      Object.assign(g, {
        message: chosen,
        heading: chosen.text,
        messageLook: config.messageLook,
        layout: config.layouts?.["message-" + msgMode],
      });
      Object.assign(g.style, { position: messageAnchor(msgMode), hold: chosen.hold, fontSize: config.messageLook.font });
      break;
    }
    case "ticker":
      Object.assign(g, { heading: config.ticker.messages[index] || sample.tickerText, scroll: config.ticker.scroll, speed: config.ticker.speed });
      break;
    case "qr":
      if (!config.qr.url && !canvas) throw Error("نشانی QR Code را وارد کنید.");
      Object.assign(g, { heading: config.qr.title || sample.siteLabel, qr: config.qr.url || sample.qrUrl, size: config.qr.size });
      break;
    case "segment":
      g.heading = config.segments[index] || sample.segmentText;
      break;
    case "screen": {
      const slate = config.slates[index];
      if (!slate) throw Error("صفحه را انتخاب کنید.");
      Object.assign(g, {
        full: true,
        heading: slate.heading,
        subtitle: slate.subtitle,
        asset: slate.background,
        logo: slate.logo,
        clock: forceClock ?? slate.countdown,
        theme: slate.theme,
        mood: slate.mood || moodsByOrder[index] || "soon",
        still: slate.still,
        layout: slate.layout ?? g.layout,
        look: slate.look,
        promo: slate.promo,
      });
      g.returnSeconds = slate.returnSeconds;
      break;
    }
    case "countdown": {
      const clock = config.countdown;
      Object.assign(g, {
        full: forceFull ?? clock.fullscreen,
        heading: clock.heading,
        subtitle: clock.subtitle,
        logo: clock.logo,
        clock: true,
        theme: clock.theme,
        mood: "countdown",
        still: clock.still,
        asset: clock.background,
        look: clock.look,
      });
      if (g.full) g.layout = config.layouts?.countdownFull;
      break;
    }
    case "results": {
      const boards = Array.isArray(config.results) ? config.results : [];
      const baseBoard = boards[index] ?? boards[0];
      if (!baseBoard) throw Error("جدول نتایج را انتخاب کنید.");
      const board = mode === "winners"
        ? {
            ...baseBoard,
            subtitle: baseBoard.subtitle ? `تیم‌های برگزیده — ${baseBoard.subtitle}` : "تیم‌های برگزیده",
            rows: (baseBoard.rows || []).filter((r) => r.winner),
          }
        : baseBoard;
      Object.assign(g, {
        full: true,
        heading: board.name,
        subtitle: board.subtitle || "",
        logo: board.logo !== false,
        clock: false,
        theme: board.theme || "dark",
        mood: "results",
        look: { ...(board.look ?? {}), ...(board.accent && !board.look?.accentColor ? { accentColor: board.accent } : {}) },
        board,
      });
      break;
    }
  }
  if (g.look?.enter != null) g.style.enter = g.look.enter;
  if (g.look?.exit != null) g.style.exit = g.look.exit;
  if (g.style.hold > 0 && !canvas) g.end = g.start + g.style.enter + g.style.hold * 1000;
  return g;
}

export function buildLivePreview({
  kind,
  args = {},
  config,
  cue = kind,
  pinned = false,
  liveClock = null,
  integratedScreen = null,
  existingMarks = {},
  serverNowOffset = 0,
}) {
  const labels = eventAgnosticLabels(config?.brand?.builtInBrand);
  const kindLabels = getKinds(config?.brand?.builtInBrand);
  if (kind === "logos") {
    const eventG = buildPreviewGraphic(config, "event", { canvas: pinned });
    const uniG = buildPreviewGraphic(config, "university", { canvas: pinned });
    return {
      cue,
      preview: {
        brand: config.brand,
        graphics: { event: eventG, university: uniG },
        clock: null,
        live: false,
        syncClock: false,
        autoHideClock: false,
        label: labels.logos,
      },
    };
  }

  const canIntegrateScreen = kind === "countdown" && !args?.hasOverride && integratedScreen &&
    (!integratedScreen.end || integratedScreen.end > Date.now() + serverNowOffset) &&
    (integratedScreen.clock || ["soon", "interval", "break", "promo", "results-teaser"].includes(integratedScreen.mood));
  const graphic = canIntegrateScreen
    ? { ...integratedScreen, id: ++previewID, start: Date.now(), clock: true }
    : buildPreviewGraphic(config, kind, { ...args, canvas: pinned });

  const clockConfig = config.countdown;
  let clock = null;
  let syncClock = false;
  if (graphic.clock) {
    if (kind === "countdown" && !args?.hasOverride && liveClock && (liveClock.running || liveClock.remaining > 0)) {
      clock = liveClock.running
        ? { running: true, deadline: liveClock.deadline - serverNowOffset, remaining: liveClock.remaining }
        : { running: false, remaining: liveClock.remaining };
      syncClock = true;
    } else {
      const deadline = sceneDeadline(clockConfig, graphic, args);
      if (!Number.isFinite(deadline) || deadline <= Date.now()) throw Error("زمان مقصد گذشته یا نامعتبر است.");
      clock = { running: true, deadline };
    }
  }

  const autoHideClock = (graphic.kind === "countdown" || graphic.clock) && (args?.autoHide ?? clockConfig.autoHide);
  if (autoHideClock && clock?.running && clock.deadline) graphic.end = clock.deadline;

  const graphics = { [kind]: graphic };
  if (kind === "event" || kind === "university") {
    const other = kind === "event" ? "university" : "event";
    const keepOther = existingMarks[other];
    if (keepOther && (!keepOther.end || keepOther.end > Date.now() + serverNowOffset)) {
      graphics[other] = buildPreviewGraphic(config, other, { canvas: pinned });
    }
  }

  return {
    cue: Object.keys(graphics).length === 2 ? "logos" : cue,
    preview: {
      brand: config.brand,
      graphics,
      clock,
      live: false,
      syncClock,
      autoHideClock,
      label: Object.keys(graphics).length === 2 ? labels.logos : (graphic.heading || kindLabels[kind]),
    },
  };
}

export function buildDesignPreview({ spec, previousPreview = null, liveClock = null, serverNowOffset = 0 }) {
  const { config, key, kind, index, placement, replay, exitTest, layer, hiddenMarks = [] } = spec;
  if(kind==="lower"||kind==="ticker")g.messageLook=config.messageLook;
 const sample = samplePlaceholders(config);
  const kindLabels = getKinds(config?.brand?.builtInBrand);
  const forceFull = key === "countdownFull" ? true : key === "countdown" ? false : undefined;
  const messageMode = kind === "message" ? key.slice("message-".length) : null;
  const message = messageMode ? {
    ...messageSample(messageMode),
    text: messageMode === "crawl" ? sample.crawlText : sample.messageText,
  } : undefined;
  const g = buildPreviewGraphic(config, kind, { mode: key === "host" ? "presenter" : "", index, canvas: true, forceFull, message });
  const previous = previousPreview?.graphics?.[kind];
  const designKey = `${key}-${index}`;
  if (spec.part === "content") g.layout = placement;
  if (!replay && !exitTest && previous && previousPreview?.key === designKey) {
    g.id = previous.id;
    g.start = previous.start;
  } else if (!replay) {
    g.start -= g.style.enter;
  }

  const renderKey = JSON.stringify([
    g.message, g.messageLook, g.promo, g.look?.logoVariant, config.brand.logoVariant, g.heading, g.subtitle,
    g.theme, g.clock, g.mood, g.still, g.look?.particles, g.look?.intensity, g.look?.titleSize,
    g.look?.backgroundColor, g.look?.accentColor, g.look?.font, g.asset, g.opacity, g.logo, g.variant,
    g.look?.university, g.look?.eventMark?.opacity, g.look?.universityMark?.opacity,
    config.brand.opacity, config.brand.logo, config.brand.universityLogo, config.brand.universityOpacity, config.brand.universityScale,
    config.brand.navy, config.brand.orange, config.brand.white, config.brand.ink, config.brand.builtInBrand,
    hiddenMarks.join(","),
  ]);
  if (previous && previousPreview?.renderKey !== renderKey) g.id = ++previewID;
  if (kind === "ticker" && !replay) g.scroll = false;

  const clock = g.clock ? (
    liveClock?.running
      ? { running: !!replay, deadline: liveClock.deadline - serverNowOffset, remaining: Math.max(0, liveClock.deadline - (Date.now() + serverNowOffset)) }
      : { remaining: Math.max(0, sceneDeadline(config.countdown, g) - Date.now()) || 0 }
  ) : null;
  if (clock && replay && !clock.deadline) {
    clock.running = true;
    clock.deadline = Date.now() + clock.remaining;
  }

  const graphics = {};
  if (!hiddenMarks.includes(key)) graphics[kind] = g;
  if (layer && !g.full) {
    if (kind !== "event" && !hiddenMarks.includes("event")) {
      const mark = buildPreviewGraphic(config, "event", { canvas: true });
      mark.id = previousPreview?.graphics?.event?.id ?? mark.id;
      mark.start -= mark.style.enter;
      graphics.event = mark;
    }
    if (kind !== "university" && !hiddenMarks.includes("university")) {
      const uni = buildPreviewGraphic(config, "university", { canvas: true });
      uni.id = previousPreview?.graphics?.university?.id ?? uni.id;
      uni.start -= uni.style.enter;
      graphics.university = uni;
    }
  }

  return {
    label: exitTest ? `${g.heading || kindLabels[kind]} — آزمون خروج` : (g.heading || kindLabels[kind]),
    needsSyncBeforeExit: exitTest && (!previousPreview || previousPreview.key !== designKey || previousPreview.renderKey !== renderKey),
    preview: {
      key: designKey,
      renderKey,
      brand: config.brand,
      graphics,
      clock,
      design: !replay,
    },
  };
}

export function postPreviewSnapshot(frame, brand, selection, guides) {
  frame?.contentWindow?.postMessage({
    type: "raya-preview",
    snapshot: brand ? { brand, ...selection, guides, now: Date.now() } : null,
  }, location.origin);
}

export function postPreviewExit(frame) {
  frame?.contentWindow?.postMessage({ type: "raya-preview-exit" }, location.origin);
}

export function postPreviewOptions(frame, options = {}) {
  frame?.contentWindow?.postMessage({ type: "raya-preview-options", ...options }, location.origin);
}

export function postQueryLayers(frame) {
  frame?.contentWindow?.postMessage({ type: "raya-query-layers" }, location.origin);
}

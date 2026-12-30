import {
  assetField, button, createDurationControl, download, el, field, fields,
  fileChooser, imageTypes, normalizePersianSearch, options, rowList, sliderField,
} from "./form-primitives.js";
import {
  broadcastThemes, eventAgnosticLabels, getLogoVariants, maxCountdownSeconds, moods, variants,
} from "./studio-ui.js";
import { createJalaliPicker } from "./jalali-picker.js";
import { makeResultsEditor } from "./results-editor.js";

export { button, download, el, options };

export const SECTION_DEFS = [
  { id: "guests", labelFa: "مجری و مهمانان", labelEn: "Host & Guests" },
  { id: "social", labelFa: "شبکه‌های اجتماعی", labelEn: "Social Links" },
  { id: "branding", labelFa: "هویت بصری، تم پخش و لوگوها", labelEn: "Branding, Broadcast Theme & Logos" },
  { id: "sponsors", labelFa: "حامیان و برگزارکنندگان", labelEn: "Sponsors & Partners" },
  { id: "countdown", labelFa: "شمارش معکوس", labelEn: "Countdown" },
  { id: "graphics", labelFa: "اطلاعیه، کد QR و بخش‌های برنامه", labelEn: "Ticker, QR Code & Segments" },
  { id: "slates", labelFa: "صفحه‌های تمام‌صفحه", labelEn: "Fullscreen Slates" },
  { id: "results", labelFa: "جدول‌های نتایج", labelEn: "Stage 1 Results (Faculties)" },
  { id: "messageLook", labelFa: "ظاهر زیرنویس و پیام", labelEn: "Message & Lower-3rd Style" },
  { id: "styling", labelFa: "اندازه، جایگاه و زمان‌بندی گرافیک‌ها", labelEn: "Element Placement & Timing" },
  { id: "shortcuts", labelFa: "میان‌برها", labelEn: "Hotkeys" },
];

export const kinds = {
  lower: "معرفی", social: "شبکه‌های اجتماعی", event: "لوگوی اصلی", university: "لوگوی دوم",
  sponsor: "حامیان", countdown: "شمارش معکوس", ticker: "اطلاعیهٔ قبلی", message: "زیرنویس و پیام",
  qr: "کد QR", segment: "عنوان برنامه", screen: "صفحهٔ تمام‌صفحه", results: "اعلام نتایج دانشکده‌ای",
};

export function getKinds(builtInBrand = "none", en = false) {
  const labels = eventAgnosticLabels(builtInBrand, en ? "en" : "fa");
  const base = en
    ? {
        lower: "Lower Third", social: "Social Links", event: "Primary Logo", university: "Secondary Logo",
        sponsor: "Sponsors", countdown: "Countdown", ticker: "Ticker", message: "Message & Subtitle",
        qr: "QR Code", segment: "Program Segment", screen: "Fullscreen Slate", results: "Faculty Results",
      }
    : kinds;
  return { ...base, event: labels.event, university: labels.university };
}

export const platforms = { website: "وب‌سایت", instagram: "اینستاگرام", telegram: "تلگرام", linkedin: "لینکدین", custom: "سفارشی" };
const positions = {
  "top-right": "بالا راست", "top-center": "بالا وسط", "top-left": "بالا چپ",
  "bottom-right": "پایین راست", "bottom-center": "پایین وسط", "bottom-left": "پایین چپ", center: "مرکز",
};
const platformsEn = { website: "Website", instagram: "Instagram", telegram: "Telegram", linkedin: "LinkedIn", custom: "Custom" };
const positionsEn = {
  "top-right": "Top Right", "top-center": "Top Center", "top-left": "Top Left",
  "bottom-right": "Bottom Right", "bottom-center": "Bottom Center", "bottom-left": "Bottom Left", center: "Center",
};
const variantsEn = { glass: "Glass", split: "Split", minimal: "Minimal", solid: "Solid", editorial: "Editorial", pill: "Pill" };
const moodsEn = { soon: "Starting Soon", countdown: "Countdown", promo: "Promo / Teaser", break: "Intermission", tech: "Technical Break", apology: "Apology / Delay", "results-teaser": "Results Teaser (Countdown)", ending: "Ending", thanks: "Thank You" };

export function makeEditors(container, cfg, changed, notify, sample, optionsCfg = {}) {
  const en = document.documentElement.lang === "en";
  const tr = (faText, enText) => (en ? enText : faText);
  const percentFmt = new Intl.NumberFormat(en ? "en-US" : "fa-IR", { maximumFractionDigits: 0 });
  const scaleFmt = new Intl.NumberFormat(en ? "en-US" : "fa-IR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const expanded = new Set(Array.from(container.querySelectorAll("details[open]"), (d) => d.dataset.sectionId || d.dataset.label));
  container.replaceChildren();
  const allowed = Array.isArray(optionsCfg.sections) && optionsCfg.sections.length
    ? new Set(optionsCfg.sections)
    : null;

  const isI2P = cfg?.brand?.builtInBrand === "i2p";
  const brandLabels = eventAgnosticLabels(cfg?.brand?.builtInBrand, en ? "en" : "fa");
  const logoVariantMap = getLogoVariants(cfg?.brand?.builtInBrand, en ? "en" : "fa");
  const kindLabels = getKinds(cfg?.brand?.builtInBrand, en);
  const platformMap = en ? platformsEn : platforms;
  const posMap = en ? positionsEn : positions;
  const variantMap = Object.fromEntries(
    Object.entries(variants).map(([k, faLabel]) => [k, en ? (variantsEn[k] || faLabel) : faLabel]),
  );
  const moodMap = Object.fromEntries(
    Object.entries(moods).map(([k, faLabel]) => [k, en ? (moodsEn[k] || faLabel) : faLabel]),
  );

  const editField = (text, data, key, props = {}) => field(text, data, key, props, changed);
  const number = (label, data, key, min, max, step = 1) => editField(label, data, key, { type: "number", min, max, step });
  const check = (label, data, key) => editField(label, data, key, { type: "checkbox" });
  const latin = (label, data, key) => editField(label, data, key, { dir: "ltr" });
  const asset = (label, item, key, accept = imageTypes, clearLabel = tr("پاک کردن", "Clear"), defaultThumb = "") =>
    assetField(label, item, key, { accept, clearLabel, defaultThumb, notify, changed });

  function section(sectionId, faTitle, enTitle) {
    const def = SECTION_DEFS.find((d) => d.id === sectionId);
    const title = tr(def ? def.labelFa : faTitle, def ? def.labelEn : enTitle);
    const details = el("details");
    details.dataset.sectionId = sectionId;
    details.dataset.label = title;
    details.open = expanded.has(sectionId) || expanded.has(title) || (!!allowed && allowed.size === 1);
    const editor = el("div", "", "editor");
    details.append(el("summary", title), editor);
    if (!allowed || allowed.has(sectionId)) container.append(details);
    return editor;
  }

  const broadcastThemeEntries = Object.entries(broadcastThemes).map(([id, theme]) => [id, en ? (theme.labelEn || theme.label) : theme.label]);

  const guestFields = (guest) => fields(
    editField(tr("نام", "Name"), guest, "name", { dir: "auto" }), editField(tr("سمت", "Role / Title"), guest, "title", { dir: "auto" }),
    editField(tr("سازمان", "Organization"), guest, "organization", { dir: "auto" }), editField(tr("دسته", "Category"), guest, "category", { dir: "auto" }),
    asset(tr("ورود لوگو", "Upload Logo"), guest, "logo"),
  );
  const newGuest = () => ({ name: "", title: "", organization: "", category: "", logo: "" });
  const guests = section("guests", "مجری و مهمانان", "Host & Guests");
  const typography=()=>fields(
    editField(tr("فونت معرفی و زیرنویس","On-air typeface"),cfg.messageLook,"face",{choices:{"":"وزیرمتن","noto":"Noto Sans Arabic","yekan":"B Yekan"}}),
    editField(tr("حرکت ورود","Entrance"),cfg.messageLook,"motion",{choices:{"":tr("استودیویی","Studio"),rise:tr("صعود نرم","Rise"),wipe:tr("پرده‌برداری","Reveal"),slide:tr("ورود از کنار","Slide"),soft:tr("محو سینمایی","Dissolve")}}),
    editField(tr("رنگ معرفی، پیام و اطلاعیه","Live palette"),cfg.messageLook,"palette",{choices:{"":tr("خودکار بر اساس نوع","Auto by type"),project:tr("پوستهٔ پروژه","Project"),indigo:tr("نیلی و یاسی","Iris"),jade:tr("یشمی و نعناعی","Jade"),amber:tr("سرمه‌ای و طلایی","Gold"),rose:tr("آلبالویی و رز","Rose"),ice:tr("آبی قطبی","Ice")}})
  );
  guests.append(el("h3",tr("ظاهر مشترک معرفی و اطلاعیه","Shared on-air design")),typography());
  guests.append(el("h3", tr("مجری", "Host / Presenter")), guestFields(cfg.presenter), button(tr("پیش‌نمایش معرفی با تغییرات فعلی", "Preview Host with Current Edits"), () => sample()));
  const search = el("input");
  Object.assign(search, { type: "search", placeholder: tr("جست‌وجوی مهمان", "Search guests..."), ariaLabel: tr("جست‌وجوی مهمان", "Search guests") });
  const guestActions = el("div", "", "button-set");
  guestActions.append(
    button(tr("خروجی فهرست مهمانان", "Export Guest List"), () => download(cfg.guests, "raya-guests.json")),
    fileChooser(tr("ورود فهرست مهمانان", "Import Guest List"), ".json", async (file) => {
      if (file.size > 1048576) throw Error(tr("حجم فایل فهرست مهمانان زیاد است.", "Guest list file is too large."));
      const list = JSON.parse(await file.text());
      if (!Array.isArray(list) || list.length > 500 || list.some((g) =>
        !g || typeof g.name !== "string" || Object.keys(newGuest()).some((k) => k in g && typeof g[k] !== "string"))) {
        throw Error(tr("ساختار فهرست مهمانان معتبر نیست.", "Invalid guest list JSON structure."));
      }
      cfg.guests.splice(0, cfg.guests.length, ...list.map((g) => Object.assign(newGuest(), g)));
      changed();
      renderGuests();
    }, notify),
  );
  guests.append(el("h3", tr("فهرست مهمانان", "Guest Directory")), search, guestActions);
  const renderGuests = rowList(guests, cfg.guests, guestFields, newGuest, tr("افزودن مهمان", "Add Guest"), (guest) =>
    normalizePersianSearch(`${guest.name} ${guest.title} ${guest.organization}`).includes(normalizePersianSearch(search.value.trim())), changed);
  search.addEventListener("input", renderGuests);

  const social = section("social", "شبکه‌های اجتماعی", "Social Links");
  social.append(fields(
    editField(tr("شیوهٔ نمایش", "Display Mode"), cfg, "socialMode", { choices: { together: tr("هم‌زمان", "Together"), sequential: tr("چرخشی", "Sequential") } }),
    check(tr("تکرار خودکار", "Auto Repeat"), cfg, "socialRepeat"),
    number(tr("فاصلهٔ تکرار (ثانیه)", "Repeat Interval (sec)", "sec"), cfg, "socialInterval", 5, 86400),
  ));
  for (const link of cfg.links) {
    const toggle = { selected: cfg.socialPlatforms.includes(link.platform) };
    const selection = check(tr("در فهرست منتخب", "In Active Rotation"), toggle, "selected");
    selection.addEventListener("input", () => {
      cfg.socialPlatforms = [...new Set(cfg.links.filter((entry) => entry.platform === link.platform ? toggle.selected : cfg.socialPlatforms.includes(entry.platform)).map((item) => item.platform))];
      changed();
    });
    social.append(el("h3", platformMap[link.platform] || link.platform), fields(editField(tr("برچسب", "Label"), link, "label"), latin(tr("آدرس یا شناسه", "URL or Handle"), link, "value"), selection));
  }

  const branding = section("branding", "هویت بصری، تم پخش و لوگوها", "Branding, Broadcast Theme & Logos");
  const brand = cfg.brand;
  const themePicker = el("div", "", "theme-options");
  themePicker.setAttribute("role", "group");
  themePicker.setAttribute("aria-label", tr("تم پیش‌فرض پخش پروژه", "Default project broadcast theme"));
  const themeTiles = [];
  const syncBroadcastThemeTiles = () => {
    const activeTheme = Object.hasOwn(broadcastThemes, cfg.theme) ? cfg.theme : "dark";
    for (const tile of themeTiles) {
      tile.setAttribute("aria-pressed", String(tile.dataset.broadcastTheme === activeTheme));
    }
  };
  for (const [id, theme] of Object.entries(broadcastThemes)) {
    const tile = button("", () => {
      cfg.theme = id;
      syncBroadcastThemeTiles();
      changed();
    }, "theme-option");
    tile.dataset.broadcastTheme = id;
    const swatches = el("span", "", "theme-swatches");
    for (const color of theme.swatches) {
      const swatch = el("i");
      swatch.style.background = color;
      swatches.append(swatch);
    }
    tile.append(swatches, el("span", en ? (theme.labelEn || theme.label) : theme.label));
    themePicker.append(tile);
    themeTiles.push(tile);
  }
  syncBroadcastThemeTiles();

  branding.append(
    el("h3", tr("تم پیش‌فرض پخش (OBS)", "Default Broadcast Theme (OBS)")),
    themePicker,
    el("h3", tr("رنگ‌ها، فونت و چیدمان پایه", "Colors, Font & Base Layout")),
    fields(
      editField(tr("رنگ پایه (تیره)", "Base Color (Dark)"), brand, "navy", { type: "color" }),
      editField(tr("رنگ تأکید", "Accent Color"), brand, "orange", { type: "color" }),
      editField(tr("رنگ متن روشن", "Light Ink"), brand, "white", { type: "color" }),
      editField(tr("رنگ جوهر", "Dark Ink"), brand, "ink", { type: "color" }),
      number(tr("حاشیهٔ امن (پیکسل)", "Safe Margin (px)"), brand, "safe", 0, 200),
      asset(tr("ورود فونت", "Upload Custom Font"), brand, "font", ".woff2,.ttf,.otf"),
      editField(tr("طرح معرفی مجری و مهمان", "Lower-Third Style Variant"), cfg, "lowerThird", { choices: variantMap }),
      editField(tr("برچسب رویداد / سازمان (اختیاری)", "Event / Organization Eyebrow (Optional)"), brand, "orgLabel", { dir: "auto" }),
      editField(tr("تیتر بالای صفحهٔ سپاسگزاری", "Thank-You Slate Eyebrow"), brand, "thanksEyebrow", { dir: "auto" }),
      check(tr("ورود متحرک لوگوها", "Animate Logo Entrance"), brand, "animate"),
    ),
    el("h3", brandLabels.event),
    fields(
      editField(tr(`نسخهٔ پیش‌فرض ${brandLabels.event}`, `Default ${brandLabels.event} Variant`), brand, "logoVariant", { choices: { "": tr("ترکیب اصلی", "Primary Lockup"), ...logoVariantMap } }),
      sliderField(tr(`شفافیت ${brandLabels.event}`, `${brandLabels.event} Opacity`), () => brand.opacity ?? 1, (v) => { brand.opacity = v; }, 0.1, 1, 0.05, (v) => `${percentFmt.format(Math.round(v * 100))}%`, null, changed),
      asset(
        isI2P ? tr("جایگزینی لوگوی I2P", "Replace I2P Logo") : tr("انتخاب فایل لوگوی اصلی", "Choose Primary Logo File"),
        brand,
        "logo",
        imageTypes,
        isI2P ? tr("بازگردانی پیش‌فرض", "Restore Default") : tr("پاک کردن", "Clear"),
        isI2P ? "/static/assets/i2p-logo.png" : "",
      ),
    ),
    el("h3", brandLabels.university),
    fields(
      sliderField(tr(`شفافیت ${brandLabels.university}`, `${brandLabels.university} Opacity`), () => brand.universityOpacity ?? 1, (v) => { brand.universityOpacity = v; }, 0.1, 1, 0.05, (v) => `${percentFmt.format(Math.round(v * 100))}%`, null, changed),
      sliderField(tr(`مقیاس و تعادل بصری ${brandLabels.university}`, `${brandLabels.university} Visual Scale`), () => brand.universityScale ?? 1, (v) => { brand.universityScale = v; }, 0.4, 2, 0.02, (v) => `${scaleFmt.format(v)}×`, 1, changed),
      asset(
        isI2P ? tr("جایگزینی لوگوی دانشگاه ارومیه", "Replace Urmia Univ. Logo") : tr("انتخاب فایل لوگوی دوم", "Choose Secondary Logo File"),
        brand,
        "universityLogo",
        imageTypes,
        isI2P ? tr("بازگردانی پیش‌فرض", "Restore Default") : tr("پاک کردن", "Clear"),
        isI2P ? "/static/assets/urmia-mark.png" : "",
      ),
    ),
  );

  const sponsors = section("sponsors", "حامیان و برگزارکنندگان", "Sponsors & Partners");
  sponsors.append(fields(check(tr("چرخش خودکار", "Auto Rotate"), cfg, "sponsorAuto"), number(tr("فاصلهٔ چرخش (ثانیه)", "Rotation Interval (sec)"), cfg, "sponsorInterval", 1, 86400)));
  rowList(sponsors, cfg.sponsors, (sponsor) => fields(editField(tr("نام حامی", "Sponsor Name"), sponsor, "name"), check(tr("فعال", "Enabled"), sponsor, "enabled"),
    number(tr("شفافیت لوگو (۰ یعنی پیش‌فرض)", "Logo Opacity (0 = default)"), { get opacity() { return sponsor.opacity ?? 0; }, set opacity(v) { sponsor.opacity = v; } }, "opacity", 0, 1, .01), asset(tr("ورود لوگوی حامی", "Upload Sponsor Logo"), sponsor, "asset")),
    () => ({ name: "", asset: "", enabled: true, opacity: 0 }), tr("افزودن حامی", "Add Sponsor"), () => true, changed);

  const sceneThemes = Object.fromEntries(broadcastThemeEntries);
  function sceneFields(scene) {
    const currentLook = scene.look ?? {};
    const ensureLook = () => (scene.look ??= {});
    const themeVal = scene.theme || "light";
    const controls = {
      intensity: currentLook.intensity ?? .47,
      particles: currentLook.particles ?? ({ soon: 5, countdown: 4, thanks: 4 }[scene.mood || ("fullscreen" in scene ? "countdown" : "soon")] || 0),
      titleSize: currentLook.titleSize || 87,
      enter: currentLook.enter ?? 700,
      exit: currentLook.exit ?? 600,
      university: currentLook.university !== false,
    };
    const override = (key, input) => {
      input.addEventListener("input", () => { ensureLook()[key] = controls[key]; changed(); });
      return input;
    };
    const picker = (key, title, fallback) => {
      const local = { value: currentLook[key] || fallback };
      const row = field(title, local, "value", { type: "color" }, () => {
        ensureLook()[key] = local.value;
        changed();
      });
      row.append(button(tr("رنگ تم", "Theme Default"), () => {
        if (scene.look) delete scene.look[key];
        row.querySelector("input").value = fallback;
        changed();
      }, "text-btn"));
      return row;
    };
    const themeProxy = {
      get theme() { return scene.theme || "light"; },
      set theme(v) { scene.theme = v; },
    };
    const fontProxy = {
      get font() { return (scene.look ?? {}).font ?? ""; },
      set font(v) { ensureLook().font = v; },
    };
    const dark = ["dark", "atmosphere"].includes(themeVal);
    return fields(
      editField(tr("تم صحنه", "Scene Theme"), themeProxy, "theme", { choices: sceneThemes }),
      picker("backgroundColor", tr("رنگ زمینه", "Background Color"), dark ? "#101b31" : "#fcf7ef"),
      picker("accentColor", tr("رنگ نور محیط", "Ambient Accent Color"), "#e5a678"),
      override("intensity", number(tr("شدت حرکت محیطی", "Ambient Motion Intensity"), controls, "intensity", 0, 1, .01)),
      override("particles", number(tr("ذره‌ها (۰ یعنی خاموش)", "Particles (0 = off)"), controls, "particles", 0, 8)),
      override("titleSize", number(tr("اندازهٔ عنوان", "Title Size (px)"), controls, "titleSize", 44, 120)),
      override("enter", number(tr("ورود صحنه (میلی‌ثانیه)", "Enter Duration (ms)"), controls, "enter", 0, 3000)),
      override("exit", number(tr("خروج صحنه (میلی‌ثانیه)", "Exit Duration (ms)"), controls, "exit", 0, 3000)),
      check(tr("توقف حرکت محیطی", "Pause Ambient Motion"), scene, "still"),
      check(tr(`نمایش ${brandLabels.event}`, `Show ${brandLabels.event}`), scene, "logo"),
      override("university", check(tr(`نمایش ${brandLabels.university}`, `Show ${brandLabels.university}`), controls, "university")),
      asset(tr("ورود فونت این صحنه", "Scene Custom Font"), fontProxy, "font", ".woff2,.ttf,.otf"),
    );
  }

  const countdown = section("countdown", "شمارش معکوس", "Countdown");
  const clock = cfg.countdown;
  const targetWarning = el("p", tr("هشدار: زمان مقصد انتخاب‌شده گذشته یا نامعتبر است.", "Warning: Selected target date/time is invalid or in the past."), "field-warning");
  const validateTarget = () => {
    const parsed = Date.parse(clock.target || "");
    const showWarning = clock.mode === "target" && (!clock.target || !Number.isFinite(parsed) || parsed <= Date.now());
    targetWarning.hidden = !showWarning;
  };
  const timeField = el("div", "", "field");
  timeField.append(el("span", tr("تاریخ و ساعت شمسی", "Target Date & Time (Jalali)")));
  const targetPicker = createJalaliPicker({
    value: clock.target || "",
    ariaLabel: tr("تاریخ و ساعت شمسی", "Target Date and Time"),
    onChange: (iso) => {
      clock.target = iso;
      validateTarget();
      changed();
    },
  });
  timeField.append(targetPicker.element);
  const modeField = editField(tr("حالت", "Mode"), clock, "mode", { choices: { duration: tr("مدت", "Duration"), target: tr("ساعت مشخص", "Target Time") } });
  modeField.addEventListener("input", validateTarget);
  validateTarget();
  const countdownDuration = createDurationControl({
    title: tr("مدت شمارش (دقیقه و ثانیه)", "Duration (Minutes & Seconds)"),
    getSeconds: () => clock.seconds,
    setSeconds: (v) => { clock.seconds = v; },
    onChange: changed,
  });
  countdown.append(fields(
    editField(tr("تیتر", "Heading"), clock, "heading"), editField(tr("زیرتیتر", "Subtitle"), clock, "subtitle"), modeField,
    countdownDuration.element,
    timeField,
    check(tr("تمام‌صفحه", "Fullscreen"), clock, "fullscreen"), check(tr("مخفی کردن شمارش مستقل در صفر", "Auto-Hide Standalone at Zero"), clock, "autoHide"),
    asset(tr("ورود تصویر پس‌زمینه", "Upload Background Image"), clock, "background"),
  ), targetWarning, sceneFields(clock));

  const graphics = section("graphics", "اطلاعیه، کد QR و بخش‌های برنامه", "Ticker, QR Code & Segments");
  const messages = { value: cfg.ticker.messages.join("\n") };
  const segments = { value: cfg.segments.join("\n") };
  const lines = (title, stateObj, target, key) => {
    const input = editField(title, stateObj, "value", { type: "textarea", dir: "auto" });
    input.addEventListener("input", () => {
      target[key] = stateObj.value.split("\n").map((line) => line.trim()).filter(Boolean);
      changed();
    });
    return input;
  };
  graphics.append(fields(
    lines(tr("اطلاعیه‌ها، هر پیام در یک سطر", "Ticker Messages (one per line)"), messages, cfg.ticker, "messages"),
    check(tr("حرکت نواری", "Scrolling Ticker"), cfg.ticker, "scroll"), number(tr("سرعت (پیکسل بر ثانیه)", "Scroll Speed (px/s)"), cfg.ticker, "speed", 20, 500),
    lines(tr("عنوان بخش‌ها، هر عنوان در یک سطر", "Program Segments (one per line)"), segments, cfg, "segments"),
    latin(tr("نشانی کد QR", "QR Destination URL"), cfg.qr, "url"), editField(tr("عنوان کد QR", "QR Label"), cfg.qr, "title"),
    number(tr("اندازهٔ کد QR (پیکسل)", "QR Size (px)"), cfg.qr, "size", 180, 540),
  ));

  function promoFields(promo) {
    const highlights = { value: promo.highlights?.join("\n") ?? "" };
    const list = editField(tr("نکات تکمیلی (حداکثر ۳ سطر)", "Highlights (max 3 lines)"), highlights, "value", { type: "textarea", dir: "auto" });
    list.addEventListener("input", () => {
      promo.highlights = highlights.value.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 3);
      changed();
    });
    return fields(
      editField(tr("نوع برنامه", "Program Format"), promo, "format", { choices: { "": tr("کارگاه", "Workshop"), workshop: tr("کارگاه تخصصی", "Workshop Series"), webinar: tr("وبینار", "Webinar") } }),
      editField(tr("نام مدرس یا سخنران", "Speaker / Instructor Name"), promo, "speaker"), editField(tr("سمت یا تخصص", "Speaker Role"), promo, "role"),
      editField(tr("برچسب رویداد / سازمان تیزر", "Promo Eyebrow Label"), promo, "orgLabel", { dir: "auto" }),
      asset(tr("ورود عکس مدرس", "Upload Speaker Portrait"), promo, "portrait"),
      check(tr("برش پرتره (حذف کادر)", "Portrait Cutout Mode"), promo, "cutout"),
      editField(tr("تاریخ", "Date"), promo, "date"), editField(tr("ساعت", "Time"), promo, "time"), editField(tr("محل یا پلتفرم", "Venue / Platform"), promo, "venue"),
      latin(tr("نشانی وب (با https://)", "Web URL (with https://)"), promo, "url"), latin(tr("مقصد QR (اختیاری)", "QR URL (Optional)"), promo, "qr"),
      editField(tr("توضیح کوتاه", "Short Description"), promo, "description", { type: "textarea", dir: "auto" }), list,
    );
  }

  const slates = section("slates", "صفحه‌های تمام‌صفحه", "Fullscreen Slates");
  rowList(slates, cfg.slates, (slate, index) => {
    const row = el("div", "", "editor");
    const type = editField(tr("نوع صحنه", "Slate Mood / Type"), slate, "mood", { choices: moodMap });
    const extra = el("div", "", "editor");
    const showFields = () => {
      const dur = createDurationControl({
        title: tr("مدت شمارش (۰ برای تنظیمات بخش شمارش معکوس)", "Duration (0 = use main Countdown settings)"),
        getSeconds: () => slate.returnSeconds ?? 0,
        setSeconds: (v) => { slate.returnSeconds = v; },
        onChange: changed,
        min: 0,
        max: 86400,
        presets: [0, 60, 180, 300, 600, 900],
        zeroLabel: tr("تنظیمات اصلی", "Main Default"),
      });
      const countdownFields = fields(check(tr("نمایش شمارش معکوس", "Show Countdown on Slate"), slate, "countdown"), dur.element);
      if (slate.mood === "promo") {
        const promoTarget = slate.promo ?? (slate.promo = {});
        extra.replaceChildren(promoFields(promoTarget), countdownFields);
      } else {
        extra.replaceChildren(countdownFields);
      }
    };
    type.addEventListener("input", () => { showFields(); changed(); });
    showFields();
    row.append(fields(type, editField(tr("تیتر", "Heading"), slate, "heading"), editField(tr("زیرتیتر", "Subtitle"), slate, "subtitle"),
      asset(tr("ورود پس‌زمینه", "Upload Slate Background"), slate, "background")), extra, sceneFields(slate),
      button(tr("پیش‌نمایش صحنه با تغییرات فعلی", "Preview Slate with Current Edits"), () => sample("screen", { index })));
    return row;
  }, () => ({ heading: "", subtitle: "", background: "", logo: true, countdown: false, returnSeconds: 0, theme: "light", mood: "soon" }), tr("افزودن صفحه", "Add Slate"), () => true, changed);

  const resultsSec = section("results", "جدول‌های نتایج", "Stage 1 Results (Faculties)");
  makeResultsEditor(resultsSec, cfg, changed, notify, sample);

  const messageLook = section("messageLook", "ظاهر زیرنویس و پیام", "Message & Lower-3rd Style");
  messageLook.append(fields(
    number(tr("عرض (۰ برای پیش‌فرض هر حالت)", "Width (0 = auto per mode)"), cfg.messageLook, "width", 0, 1520),
    number(tr("فاصلهٔ داخلی", "Inner Padding (px)"), cfg.messageLook, "padding", 8, 48),
    number(tr("فاصله از حاشیهٔ امن", "Safe Margin Offset (px)"), cfg.messageLook, "margin", 0, 150),
    number(tr("گردی گوشه‌ها", "Corner Radius (px)"), cfg.messageLook, "radius", 0, 40),
    number(tr("اندازهٔ متن", "Font Size (px)"), cfg.messageLook, "font", 26, 62),
    number(tr("شفافیت پس‌زمینه", "Background Opacity"), cfg.messageLook, "opacity", .55, 1, .01),
    editField(tr("رنگ تأکید", "Accent Color"), cfg.messageLook, "accent", { type: "color" }),
    editField(tr("تراز متن", "Text Alignment"), cfg.messageLook, "align", { choices: { right: tr("راست", "Right"), center: tr("وسط", "Center"), left: tr("چپ", "Left") } }),
    editField(tr("خط جداکننده", "Border Style"), cfg.messageLook, "border", { choices: { edge: tr("خط تأکید", "Accent Edge"), outline: tr("خط دور", "Outline"), none: tr("بدون خط", "None") } }),
  ));

  const styling = section("styling", "اندازه، جایگاه و زمان‌بندی گرافیک‌ها", "Element Placement & Timing");
  for (const [kind, label] of Object.entries(kindLabels)) {
    if (kind === "message") continue;
    const style = cfg.styles?.[kind];
    if (!style) continue;
    const colorPicker = { color: style.color || cfg.brand.white };
    const customColor = field(tr("رنگ متن", "Text Color"), colorPicker, "color", { type: "color" }, () => {
      style.color = colorPicker.color;
      changed();
    });
    styling.append(el("h3", label), fields(
      editField(tr("جایگاه", "Position"), style, "position", { choices: posMap }),
      number(tr("مقیاس", "Scale"), style, "scale", .4, 2, .05), number(tr("اندازهٔ قلم", "Font Size"), style, "fontSize", 20, 96),
      number(tr("مدت ماندن (۰ یعنی دستی)", "Hold Seconds (0 = manual)"), style, "hold", 0, 3600),
      number(tr("ورود (میلی‌ثانیه)", "Enter (ms)"), style, "enter", 0, 3000), number(tr("خروج (میلی‌ثانیه)", "Exit (ms)"), style, "exit", 0, 3000),
      customColor, button(tr("رنگ پیش‌فرض", "Theme Default"), () => {
        style.color = "";
        customColor.querySelector("input").value = cfg.brand.white;
        changed();
      }),
    ));
  }

  const shortcuts = section("shortcuts", "میان‌برها", "Hotkeys");
  const keyLabels = {
    presenter: tr("مجری", "Presenter"),
    guest: tr("مهمان", "Guest"),
    website: tr("وب‌سایت", "Website"),
    instagram: tr("اینستاگرام", "Instagram"),
    sponsor: tr("حامی", "Sponsor"),
    ticker: tr("اطلاعیه", "Ticker"),
    qr: tr("کد QR", "QR Code"),
    clear: tr("مخفی کردن همه", "Hide All"),
  };
  shortcuts.append(el("p", tr("میان‌برها وقتی پنل فوکوس دارد کار می‌کنند. کلید رزرو شدهٔ مرورگر را می‌توانید تغییر دهید.", "Hotkeys work outside text inputs while the workspace has focus. Avoid browser-reserved keys.")),
    fields(...Object.entries(keyLabels).map(([key, description]) => latin(description, cfg.keys, key))));
}

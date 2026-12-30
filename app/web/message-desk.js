import { button, el, normalizePersianSearch, options } from "./form-primitives.js";

export const messageModes = { bar: "نوار زیرنویس", crawl: "متن روان", highlight: "اطلاعیهٔ برجسته", popup: "پیام کوتاه" };
const messageThemes = { dark: "تیره", light: "روشن", event: "هویت رویداد" };
const messageIcons = { "": "بدون آیکن", info: "اطلاعیه", website: "وب‌سایت", instagram: "اینستاگرام", telegram: "تلگرام", qr: "QR Code" };

export function messageSample(mode = "bar") {
  return {
    name: "", category: "", text: "", mode, theme: "dark", icon: "info", label: "اطلاعیه",
    lines: 2, hold: mode === "popup" ? 5 : mode === "crawl" ? 30 : 10, speed: 105,
  };
}

export function messageAnchor(mode) {
  return mode === "popup" ? "bottom-left" : "bottom-center";
}

const slideBadgeMap = {
  "slide-1": "اسلاید ۱ · راهنما",
  "slide-2": "اسلاید ۲ (۱-۲)",
  "slide-3": "اسلاید ۳ (۳-۴)",
  "slide-4": "اسلاید ۴ (۵-۶)",
  "slide-5": "اسلاید ۵ (۷-۸)",
  "slide-6": "اسلاید ۶ (۹-۱۱)",
  "slide-7": "اسلاید ۷ (۱۲-۱۴)",
  "slide-8": "اسلاید ۸ (۱۵)",
  "slide-9": "اسلاید ۹ (۱۶-۱۸)",
  "slide-10": "اسلاید ۱۰ (۱۹-۲۰)",
};

const slideTopics = {
  "slide-1": "اسلاید ۱ · معرفی ایده و راهنمای داوری",
  "slide-2": "اسلاید ۲ · مسئله و اهمیت آن (پرسش‌های ۱ و ۲)",
  "slide-3": "اسلاید ۳ · پیشنهاد ما و سازوکار اثرگذاری (پرسش‌های ۳ و ۴)",
  "slide-4": "اسلاید ۴ · وضعیت موجود و بهبود پیشنهادی (پرسش‌های ۵ و ۶)",
  "slide-5": "اسلاید ۵ · نخستین بهره‌مندان و شواهد نیاز (پرسش‌های ۷ و ۸)",
  "slide-6": "اسلاید ۶ · دسترسی، پذیرش و حمایت (پرسش‌های ۹، ۱۰ و ۱۱)",
  "slide-7": "اسلاید ۷ · قدم اول، نیاز اجرا و آزمون کوچک (پرسش‌های ۱۲، ۱۳ و ۱۴)",
  "slide-8": "اسلاید ۸ · مقیاس‌پذیری ایده (پرسش ۱۵)",
  "slide-9": "اسلاید ۹ · مهارت‌ها، کمک مورد نیاز و مسئولیت‌ها (پرسش‌های ۱۶، ۱۷ و ۱۸)",
  "slide-10": "اسلاید ۱۰ · جمع‌بندی (پرسش‌های ۱۹ و ۲۰)",
  general: "پیام‌های عمومی و اطلاع‌رسانی",
  all: "همهٔ زیرنویس‌ها و پیش‌تنظیم‌ها",
};

export function messageDesk(root, hooks) {
  const cleanSample = messageSample();
  const isEn = () => document.documentElement.lang === "en";
  const tr = (faText, enText) => (isEn() ? enText : faText);
  const modeLabels = () => (isEn()
    ? { bar: "Subtitle Bar", crawl: "News Crawl", highlight: "Highlight", popup: "Corner Popup" }
    : messageModes);
  const themeLabels = () => (isEn()
    ? { dark: "Dark", light: "Light", event: "Brand Event" }
    : messageThemes);
  const iconLabels = () => (isEn()
    ? { "": "No Icon", info: "Info", website: "Website", instagram: "Instagram", telegram: "Telegram", qr: "QR Code" }
    : messageIcons);
  const lineLabels = () => (isEn()
    ? { 1: "1 line", 2: "2 lines", 3: "3 lines", 4: "4 lines", 5: "5 lines", 6: "6 lines" }
    : { 1: "یک‌خطی", 2: "دوخطی", 3: "سه‌خطی", 4: "چندخطی (۴ خط)", 5: "چندخطی (۵ خط)", 6: "چندخطی (۶ خط)" });

  const heading = el("summary", tr("زیرنویس و پیام روی تصویر", "Messages & Subtitles"));
  const shell = el("div", "", "message-room");
  root.append(heading, shell);

  const status = el("p", "", "message-desk-status");
  status.setAttribute("aria-live", "polite");
  const text = el("textarea");
  text.id = "message-text";
  Object.assign(text, { rows: 2, maxLength: 600, dir: "auto", placeholder: tr("متن پیام را بنویسید…", "Type message text…") });
  text.ariaLabel = tr("متن پیام", "Message text");
  const field = (label, inputEl) => {
    const wrap = el("label", "", "field");
    const span = el("span", label);
    wrap.append(span, inputEl);
    return wrap;
  };
  const setFieldLabel = (wrap, label) => {
    const span = wrap.querySelector("span");
    if (span) span.textContent = label;
  };
  const input = (id, value, props) => Object.assign(el("input"), { id: "message-" + id, value, ...props });
  const select = (id, entries, value) => {
    const menu = options(el("select"), Object.entries(entries));
    menu.id = "message-" + id;
    menu.value = value;
    return menu;
  };
  const mode = select("mode", modeLabels(), "bar");
  const themes = select("theme", themeLabels(), "dark");
  const icons = select("icon", iconLabels(), "info");
  const lines = select("lines", lineLabels(), "2");
  const hold = input("hold", "10", { type: "number", min: 1, max: 600, step: 1, dir: "ltr" });
  const speed = input("speed", "105", { type: "number", min: 40, max: 300, step: 1, dir: "ltr" });
  const pin = input("pin", "", { type: "checkbox" });
  const label = input("label", cleanSample.label, { maxLength: 24 });
  const name = input("name", "", { maxLength: 70 });
  const category = input("category", "", { maxLength: 40 });
  const preset = el("select");
  preset.id = "message-preset";
  preset.ariaLabel = tr("پیش‌تنظیم پیام", "Message preset");
  const speedField = field(tr("سرعت حرکت (پیکسل/ثانیه)", "Scroll speed (px/s)"), speed);
  const holdField = field(tr("مدت نمایش (ثانیه)", "Duration (s)"), hold);
  const lineField = field(tr("تعداد خط", "Lines"), lines);
  const presetField = field(tr("پیش‌تنظیم", "Preset"), preset);
  const modeField = field(tr("نوع پیام", "Message Type"), mode);
  const pinField = field(tr("سنجاق تا حذف دستی", "Pin until hidden"), pin);
  const themeField = field(tr("تم", "Theme"), themes);
  const iconField = field(tr("آیکن", "Icon"), icons);
  const badgeField = field(tr("برچسب (اختیاری)", "Badge (optional)"), label);
  const nameField = field(tr("نام پیش‌تنظیم", "Preset Name"), name);
  const categoryField = field(tr("دسته", "Category"), category);

  let list = [];
  let server = {};
  let activeConfig = {};
  let sendable = false;
  let canSave = false;
  let selected = -1;
  let shownList = "";
  let activeGroup = "slide-1";
  let searchQuery = "";

  const normalizeDigits = (val) => String(val ?? "")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));

  const slideGroup = (item) => {
    const match = /^اسلاید\s+([۰-۹٠-٩0-9]+)/u.exec(item?.category || item?.name || "");
    return match ? `slide-${Number(normalizeDigits(match[1]))}` : "general";
  };

  const hasSlideDeck = (entries) => entries.some((item) => /^اسلاید\s+[۰-۹٠-٩0-9]+/u.test(item?.category || item?.name || ""));

  const value = () => ({
    name: name.value.trim(), category: category.value.trim(), text: text.value.trim(), mode: mode.value,
    theme: themes.value, lines: mode.value === "crawl" ? 1 : Number(lines.value), icon: icons.value, label: label.value.trim(),
    hold: pin.checked ? 0 : hold.valueAsNumber, speed: speedField.hidden ? 105 : speed.valueAsNumber,
  });
  const valid = () => text.value.trim() && (pin.checked || (hold.value && hold.validity.valid)) &&
    (mode.value !== "crawl" || (speed.value && speed.validity.valid));

  const deck = el("details", "", "slide-cue-deck");
  deck.open = true;
  deck.hidden = true;
  const deckBody = el("div", "", "slide-cue-body");
  const deckToolbar = el("div", "", "slide-cue-toolbar");
  const deckNav = el("div", "", "button-set slide-cue-nav");
  const prevSlide = button("اسلاید قبلی", () => stepGroup(-1));
  const nextSlide = button("اسلاید بعدی", () => stepGroup(1));
  prevSlide.id = "message-slide-prev";
  nextSlide.id = "message-slide-next";
  deckNav.append(prevSlide, nextSlide);
  const deckSearch = el("input");
  deckSearch.id = "message-slide-search";
  Object.assign(deckSearch, { type: "search", placeholder: "جستجوی شماره پرسش (مثلاً ۷) یا متن…", dir: "auto", ariaLabel: "جستجوی پرسش یا زیرنویس" });
  deckToolbar.append(deckNav, deckSearch);
  const deckTabs = el("div", "", "slide-cue-tabs");
  deckTabs.setAttribute("role", "tablist");
  deckTabs.setAttribute("aria-label", "انتخاب اسلاید یا دستهٔ زیرنویس");
  const deckTopic = el("p", "", "slide-cue-topic");
  const deckCards = el("div", "", "slide-cue-cards");
  deckBody.append(deckToolbar, deckTabs, deckTopic, deckCards);
  const deckSummary = el("summary", tr("اسلایدهای کارگاه و پرسش‌های داوری (پخش سریع)", "Workshop Slides & Judging Deck (Quick Cue)"));
  deck.append(deckSummary, deckBody);

  const buttons = el("div", "", "button-set message-desk-actions");
  const take = button(tr("پخش پیام", "Take Message"), () => hooks.send("take", value()), "primary");
  take.id = "message-take";
  const preview = button(tr("پیش‌نمایش", "Preview"), () => hooks.preview(value()));
  preview.id = "message-preview";
  const hide = button(tr("مخفی کردن", "Hide"), () => hooks.send("hide"));
  hide.id = "message-hide";
  const queue = button(tr("افزودن به صف", "Add to Queue"), () => hooks.send("queue", value()));
  const next = button(tr("پخش پیام بعدی", "Play Next"), () => hooks.send("next"));
  next.id = "message-next";
  const clear = button(tr("پاک‌کردن پیام‌ها و صف", "Clear All & Queue"), () => hooks.send("clear"));
  clear.id = "message-clear";
  buttons.append(take, preview, hide, queue, next, clear);
  const listPreview = el("ol", "", "message-queue");
  listPreview.setAttribute("aria-label", tr("صف پیام‌ها", "Message queue"));

  const settings = el("details", "", "message-options");
  const settingsSummary = el("summary", tr("ظاهر و حرکت پیام", "Appearance & Motion"));
  const fields = el("div", "", "fields");
  fields.append(themeField, lineField, iconField, badgeField, speedField);
  settings.append(settingsSummary, fields);

  const presets = el("details", "", "message-options");
  const presetsSummary = el("summary", tr("مدیریت پیش‌تنظیم‌ها", "Manage Presets"));
  const metadata = el("div", "", "fields");
  metadata.append(nameField, categoryField);
  const manage = el("div", "", "button-set");
  const store = button(tr("ذخیرهٔ پیش‌تنظیم", "Save Preset"), () => save(false));
  const duplicate = button(tr("ذخیره به‌عنوان کپی", "Duplicate"), () => save(true));
  const up = button(tr("بالا", "Up"), () => reorder(-1));
  const down = button(tr("پایین", "Down"), () => reorder(1));
  const remove = button(tr("حذف", "Delete"), async () => {
    if (selected < 0) return;
    const previousList = list;
    const previousIndex = selected;
    if (!await hooks.confirm(tr("حذف پیش‌تنظیم", "Delete Preset"), tr(`«${previousList[previousIndex].name}» از فهرست پیام‌ها حذف شود؟`, `Delete “${previousList[previousIndex].name}”?`))) return;
    if (!canSave || list !== previousList) {
      hooks.notify(tr("فهرست پیش‌تنظیم‌ها تغییر کرده است. پیام موردنظر را دوباره انتخاب کنید.", "Preset list changed. Select the message again."), true);
      return;
    }
    const updated = previousList.filter((_, index) => index !== previousIndex);
    await selectAfterSave(-1, updated);
  });
  manage.append(store, duplicate, up, down, remove);
  presets.append(presetsSummary, metadata, manage);

  const quick = el("div", "", "fields message-quick-fields");
  quick.append(presetField, modeField, holdField, pinField);
  shell.append(deck, quick, text, buttons, status, listPreview, settings, presets);

  function setValue(m) {
    text.value = m.text;
    name.value = m.name;
    category.value = m.category;
    mode.value = m.mode;
    themes.value = m.theme;
    icons.value = m.icon;
    lines.value = m.lines;
    pin.checked = m.hold === 0;
    hold.value = m.hold || (m.mode === "popup" ? 5 : 10);
    speed.value = m.speed;
    label.value = m.label;
    update();
  }

  function update() {
    const scroll = mode.value === "crawl";
    speedField.hidden = scroll === false;
    lineField.hidden = scroll;
    hold.disabled = pin.checked;
    const okay = !!valid();
    preview.disabled = !okay;
    take.disabled = !sendable || !okay;
    queue.disabled = take.disabled || (server.messageQueue?.length ?? 0) >= 20;
    hide.disabled = !sendable || (!server.graphics?.message && !server.pendingMessage);
    next.disabled = !sendable || !server.messageQueue?.length || !!server.pendingMessage;
    clear.disabled = hide.disabled && (!sendable || !server.messageQueue?.length);
    store.disabled = !canSave || !okay || !name.value.trim() || (selected < 0 && list.length >= 100);
    duplicate.disabled = !canSave || !okay || !name.value.trim() || list.length >= 100;
    up.disabled = !canSave || selected < 1;
    down.disabled = !canSave || selected < 0 || selected + 1 >= list.length;
    remove.disabled = !canSave || selected < 0;
    const queueFull = (server.messageQueue?.length ?? 0) >= 20;
    for (const card of deckCards.querySelectorAll(".slide-cue-card")) {
      const idx = Number(card.dataset.index);
      const item = list[idx];
      const liveText = server.graphics?.message?.heading;
      card.classList.toggle("is-air", !!liveText && item?.text === liveText);
      const takeBtn = card.querySelector("[data-act='take']");
      const queueBtn = card.querySelector("[data-act='queue']");
      if (takeBtn) takeBtn.disabled = !sendable;
      if (queueBtn) queueBtn.disabled = !sendable || queueFull;
    }
  }

  function orderedGroups() {
    const groups = new Set(list.map(slideGroup));
    const slides = [...groups]
      .filter((key) => key.startsWith("slide-"))
      .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)));
    if (groups.has("general")) slides.push("general");
    if (list.length) slides.push("all");
    return slides;
  }

  function stepGroup(delta) {
    const slides = orderedGroups().filter((key) => key !== "all");
    if (!slides.length) return;
    const current = slides.indexOf(activeGroup);
    const nextIdx = current < 0 ? 0 : (current + delta + slides.length) % slides.length;
    activeGroup = slides[nextIdx];
    renderDeck();
  }

  function loadAndRun(index, action) {
    const item = list[index];
    if (!item) return;
    selected = index;
    preset.value = String(index);
    setValue(item);
    const current = value();
    if (action === "take") hooks.send("take", current);
    else if (action === "preview") hooks.preview(current);
    else if (action === "queue") hooks.send("queue", current);
  }

  function renderDeck() {
    const showDeck = hasSlideDeck(list);
    deck.hidden = !showDeck;
    if (!showDeck) {
      deckTabs.replaceChildren();
      deckCards.replaceChildren();
      update();
      return;
    }
    const groups = orderedGroups();
    if (!groups.includes(activeGroup)) activeGroup = groups[0] ?? "all";
    const slidesOnly = groups.filter((key) => key !== "all");
    prevSlide.disabled = slidesOnly.length <= 1;
    nextSlide.disabled = slidesOnly.length <= 1;

    deckTabs.replaceChildren();
    for (const key of groups) {
      const labelText = key === "all" ? tr("همه", "All") : key === "general" ? tr("عمومی", "General") :
        isEn() ? `Slide ${Number(key.slice(6))}` : (slideBadgeMap[key] ?? `اسلاید ${Number(key.slice(6)).toLocaleString("fa-IR")}`);
      const tab = button(labelText, () => {
        activeGroup = key;
        renderDeck();
      }, "slide-cue-tab");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(!searchQuery.trim() && activeGroup === key));
      deckTabs.append(tab);
    }

    const needle = normalizePersianSearch(searchQuery.trim());
    deckTopic.textContent = needle
      ? tr(`نتایج جستجو برای «${searchQuery.trim()}»`, `Search results for “${searchQuery.trim()}”`)
      : (isEn() && activeGroup.startsWith("slide-") ? `Slide ${Number(activeGroup.slice(6))}` : isEn() && activeGroup === "all" ? "All presets" : isEn() && activeGroup === "general" ? "General announcements" : (slideTopics[activeGroup] ?? ""));
    const entries = list
      .map((item, index) => ({ item, index, group: slideGroup(item) }))
      .filter(({ item, group }) => {
        if (needle) {
          const hay = normalizePersianSearch(`${item.name} ${item.category} ${item.label} ${item.text}`);
          return hay.includes(needle);
        }
        return activeGroup === "all" || group === activeGroup;
      });

    deckCards.replaceChildren();
    if (!entries.length) {
      deckCards.append(el("p", tr("موردی با این فیلتر پیدا نشد.", "No matching items."), "slide-cue-empty"));
      update();
      return;
    }

    for (const { item, index } of entries) {
      const combined = item.name.includes("(با هم)") || item.lines >= 4;
      const card = el("div", "", `slide-cue-card${combined ? " is-combined" : ""}`);
      card.dataset.index = String(index);
      const head = el("div", "", "slide-cue-card-head");
      head.append(el("strong", item.name || item.label));
      const holdBadge = item.hold === 0
        ? tr("سنجاق", "Pinned")
        : (isEn() ? `${item.hold}s` : `${item.hold.toLocaleString("fa-IR")} ثانیه`);
      head.append(el("span", holdBadge, "slide-cue-badge"));
      const body = el("p", item.text, "slide-cue-text");
      body.dir = "auto";
      const actRow = el("div", "", "button-set slide-cue-actions");
      const playBtn = button(tr("پخش", "Take"), () => loadAndRun(index, "take"), "primary");
      playBtn.dataset.act = "take";
      const prevBtn = button(tr("پیش‌نمایش", "Preview"), () => loadAndRun(index, "preview"));
      prevBtn.dataset.act = "preview";
      const qBtn = button(tr("+ صف", "+ Queue"), () => loadAndRun(index, "queue"));
      qBtn.dataset.act = "queue";
      actRow.append(playBtn, prevBtn, qBtn);
      card.append(head, body, actRow);
      deckCards.append(card);
    }
    update();
  }

  function refreshList(entries) {
    list = entries;
    if (selected >= entries.length) selected = -1;
    options(preset, [["-1", tr("پیام تازه", "New message")], ...entries.map((note, i) => [i, note.category ? `${note.category} · ${note.name}` : note.name])]);
    preset.value = String(selected);
    renderDeck();
  }

  async function selectAfterSave(index, entries) {
    const saved = await hooks.save(entries);
    if (saved) {
      selected = index;
      refreshList(entries);
      if (selected >= 0) setValue(entries[selected]);
      update();
    }
  }

  async function save(copy) {
    const message = value();
    const entries = [...list];
    let index = selected;
    if (copy || selected < 0) {
      if (copy) message.name = (message.name.slice(0, 60) + " (کپی)");
      index = entries.push(message) - 1;
    } else entries[index] = message;
    await selectAfterSave(index, entries);
  }

  async function reorder(step) {
    const entries = [...list];
    const dst = selected + step;
    [entries[selected], entries[dst]] = [entries[dst], entries[selected]];
    await selectAfterSave(dst, entries);
  }

  deckSearch.addEventListener("input", () => {
    searchQuery = deckSearch.value;
    renderDeck();
  });
  preset.addEventListener("change", () => {
    selected = Number(preset.value);
    setValue(list[selected] ?? messageSample());
  });
  mode.addEventListener("change", () => { if (!pin.checked) hold.value = messageSample(mode.value).hold; });
  shell.addEventListener("input", update);
  shell.addEventListener("change", update);
  update();

  const setBtnText = (btn, txt) => {
    const lbl = btn.querySelector(".btn-label");
    if (lbl) lbl.textContent = txt;
    else btn.textContent = txt;
  };

  const relocalize = () => {
    heading.textContent = tr("زیرنویس و پیام روی تصویر", "Messages & Subtitles");
    deckSummary.textContent = tr("اسلایدهای کارگاه و پرسش‌های داوری (پخش سریع)", "Workshop Slides & Judging Deck (Quick Cue)");
    settingsSummary.textContent = tr("ظاهر و حرکت پیام", "Appearance & Motion");
    presetsSummary.textContent = tr("مدیریت پیش‌تنظیم‌ها", "Manage Presets");
    text.placeholder = tr("متن پیام را بنویسید…", "Type message text…");
    text.ariaLabel = tr("متن پیام", "Message text");
    deckSearch.placeholder = tr("جستجوی شماره پرسش (مثلاً ۷) یا متن…", "Search question # (e.g. 7) or text…");
    deckSearch.ariaLabel = tr("جستجوی پرسش یا زیرنویس", "Search question or subtitle");
    listPreview.setAttribute("aria-label", tr("صف پیام‌ها", "Message queue"));
    setFieldLabel(presetField, tr("پیش‌تنظیم", "Preset"));
    setFieldLabel(modeField, tr("نوع پیام", "Message Type"));
    setFieldLabel(holdField, tr("مدت نمایش (ثانیه)", "Duration (s)"));
    setFieldLabel(pinField, tr("سنجاق تا حذف دستی", "Pin until hidden"));
    setFieldLabel(speedField, tr("سرعت حرکت (پیکسل/ثانیه)", "Scroll speed (px/s)"));
    setFieldLabel(lineField, tr("تعداد خط", "Lines"));
    setFieldLabel(themeField, tr("تم", "Theme"));
    setFieldLabel(iconField, tr("آیکن", "Icon"));
    setFieldLabel(badgeField, tr("برچسب (اختیاری)", "Badge (optional)"));
    setFieldLabel(nameField, tr("نام پیش‌تنظیم", "Preset Name"));
    setFieldLabel(categoryField, tr("دسته", "Category"));

    const curMode = mode.value;
    const curTheme = themes.value;
    const curIcon = icons.value;
    const curLines = lines.value;
    options(mode, Object.entries(modeLabels()));
    mode.value = curMode;
    options(themes, Object.entries(themeLabels()));
    themes.value = curTheme;
    options(icons, Object.entries(iconLabels()));
    icons.value = curIcon;
    options(lines, Object.entries(lineLabels()));
    lines.value = curLines;

    setBtnText(prevSlide, tr("اسلاید قبلی", "Prev Slide"));
    setBtnText(nextSlide, tr("اسلاید بعدی", "Next Slide"));
    setBtnText(take, tr("پخش پیام", "Take Message"));
    setBtnText(preview, tr("پیش‌نمایش", "Preview"));
    setBtnText(hide, tr("مخفی کردن", "Hide"));
    setBtnText(queue, tr("افزودن به صف", "Add to Queue"));
    setBtnText(next, tr("پخش پیام بعدی", "Play Next"));
    setBtnText(clear, tr("پاک‌کردن پیام‌ها و صف", "Clear All & Queue"));
    setBtnText(store, tr("ذخیرهٔ پیش‌تنظیم", "Save Preset"));
    setBtnText(duplicate, tr("ذخیره به‌عنوان کپی", "Duplicate"));
    setBtnText(up, tr("بالا", "Up"));
    setBtnText(down, tr("پایین", "Down"));
    setBtnText(remove, tr("حذف", "Delete"));
    refreshList(list);
  };

  return {
    relocalize,
    refresh(snapshot, config, online, saving) {
      server = snapshot ?? {};
      activeConfig = config ?? snapshot?.config ?? activeConfig;
      sendable = online;
      canSave = online && !saving;
      const entries = activeConfig?.messages;
      if (Array.isArray(entries) && JSON.stringify(entries) !== shownList) {
        shownList = JSON.stringify(entries);
        refreshList(entries);
      }
      const pending = server.pendingMessage;
      const showing = server.graphics?.message;
      const queued = server.messageQueue ?? [];
      status.textContent = pending
        ? tr("پیام پس از جمع‌شدن صفحهٔ تمام‌صفحه پخش می‌شود.", "Queued until fullscreen slate exits.")
        : showing?.end && showing.end <= (server.now ?? 0)
          ? tr("پیام در حال جمع‌شدن است.", "Message exiting…")
          : showing
            ? tr("پیام روی خروجی است.", "Message is on air.")
            : tr("آمادهٔ پیش‌نمایش یا پخش", "Ready to preview or take");
      const items = queued.map(item => item.name || item.text);
      if (listPreview.dataset.content !== JSON.stringify(items)) {
        listPreview.dataset.content = JSON.stringify(items);
        listPreview.replaceChildren(...items.map(item => el("li", item)));
      }
      listPreview.hidden = !items.length;
      update();
    },
  };
}

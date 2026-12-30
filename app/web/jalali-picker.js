import { icon } from "./studio-ui.js";

const monthNames = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];
const weekShort = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const weekFull = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const faNum = new Intl.NumberFormat("fa-IR", { useGrouping: false });
const faTwo = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });

const div = (a, b) => Math.trunc(a / b);
const mod = (a, b) => a - div(a, b) * b;

function jalCal(jy) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;
  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ++;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

function toJalali(date) {
  return d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
}

function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

function toGregorianDate(jy, jm, jd, hour = 0, minute = 0) {
  const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
  return new Date(gy, gm - 1, gd, hour, minute, 0, 0);
}

const isEn = () => document.documentElement.lang === "en";
const tr = (faText, enText) => (isEn() ? enText : faText);

function formatJalaliDateTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return "";
  const { jy, jm, jd } = toJalali(date);
  const weekday = weekFull[date.getDay()];
  const h = isEn() ? String(date.getHours()).padStart(2, "0") : faTwo.format(date.getHours());
  const m = isEn() ? String(date.getMinutes()).padStart(2, "0") : faTwo.format(date.getMinutes());
  if (isEn()) return `${jd} ${monthNames[jm - 1]} ${jy} · ${h}:${m}`;
  return `${weekday} ${faNum.format(jd)} ${monthNames[jm - 1]} ${faNum.format(jy)} · ${h}:${m}`;
}

function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function createJalaliPicker({ value = "", ariaLabel = "تاریخ و ساعت شمسی", onChange = () => {} } = {}) {
  let currentISO = value || "";
  let popover;
  let viewYear;
  let viewMonth;
  let selYear;
  let selMonth;
  let selDay;
  let selHour;
  let selMinute;

  const root = make("div", "jalali-field");
  const trigger = make("button", "jalali-trigger");
  trigger.type = "button";
  trigger.setAttribute("aria-label", ariaLabel);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  const triggerIcon = make("span", "jalali-trigger-icon");
  triggerIcon.append(icon("clock"));
  const triggerText = make("span", "jalali-trigger-text");
  const triggerCaret = make("span", "jalali-trigger-caret", "▾");
  trigger.append(triggerIcon, triggerText, triggerCaret);
  root.append(trigger);

  function syncFromISO(iso) {
    currentISO = iso || "";
    const parsed = currentISO ? new Date(currentISO) : null;
    const valid = parsed && !Number.isNaN(parsed.valueOf());
    const ref = valid ? parsed : new Date(Date.now() + 3600000);
    const j = toJalali(ref);
    viewYear = j.jy;
    viewMonth = j.jm;
    selYear = j.jy;
    selMonth = j.jm;
    selDay = j.jd;
    selHour = ref.getHours();
    selMinute = valid ? ref.getMinutes() : 0;
    const label = valid ? formatJalaliDateTime(currentISO) : tr("انتخاب تاریخ و ساعت شمسی…", "Choose Jalali date & time…");
    triggerText.textContent = label;
    trigger.classList.toggle("is-empty", !valid);
  }

  function emitSelection() {
    const dt = toGregorianDate(selYear, selMonth, selDay, selHour, selMinute);
    currentISO = dt.toISOString();
    triggerText.textContent = formatJalaliDateTime(currentISO);
    trigger.classList.remove("is-empty");
    onChange(currentISO);
  }

  function close() {
    if (!popover) return;
    popover.remove();
    popover = undefined;
    trigger.setAttribute("aria-expanded", "false");
    window.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("pointerdown", onOutside, true);
    window.removeEventListener("resize", placePopover);
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      trigger.focus();
    }
  }

  function onOutside(event) {
    if (!popover) return;
    if (!trigger.isConnected) {
      close();
      return;
    }
    if (popover.contains(event.target) || trigger.contains(event.target)) return;
    close();
  }

  function placePopover() {
    if (!popover) return;
    if (!trigger.isConnected) {
      close();
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(324, window.innerWidth - 16);
    popover.style.width = `${width}px`;
    const popRect = popover.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const top = spaceBelow >= popRect.height || spaceBelow >= rect.top - 10
      ? Math.min(window.innerHeight - popRect.height - 8, rect.bottom + 6)
      : Math.max(8, rect.top - popRect.height - 6);
    const left = Math.min(window.innerWidth - width - 8, Math.max(8, rect.right - width));
    popover.style.top = `${Math.round(top)}px`;
    popover.style.left = `${Math.round(left)}px`;
  }

  function renderPopover() {
    if (!popover) return;
    popover.replaceChildren();

    const header = make("div", "jalali-head");
    const prevBtn = make("button", "jalali-nav", "›");
    prevBtn.type = "button";
    prevBtn.ariaLabel = "ماه قبل";
    prevBtn.addEventListener("click", () => {
      if (viewMonth === 1) { viewMonth = 12; viewYear--; }
      else viewMonth--;
      renderPopover();
    });

    const nextBtn = make("button", "jalali-nav", "‹");
    nextBtn.type = "button";
    nextBtn.ariaLabel = "ماه بعد";
    nextBtn.addEventListener("click", () => {
      if (viewMonth === 12) { viewMonth = 1; viewYear++; }
      else viewMonth++;
      renderPopover();
    });

    const selects = make("div", "jalali-selects");
    const monthSel = make("select", "jalali-month-select");
    monthSel.ariaLabel = "ماه شمسی";
    monthNames.forEach((name, idx) => {
      monthSel.append(new Option(name, String(idx + 1)));
    });
    monthSel.value = String(viewMonth);
    monthSel.addEventListener("change", () => {
      viewMonth = Number(monthSel.value);
      renderPopover();
    });

    const yearSel = make("select", "jalali-year-select");
    yearSel.ariaLabel = "سال شمسی";
    const todayJ = toJalali(new Date());
    const minY = Math.min(todayJ.jy - 1, viewYear);
    const maxY = Math.max(todayJ.jy + 6, viewYear);
    for (let y = minY; y <= maxY; y++) {
      yearSel.append(new Option(faNum.format(y), String(y)));
    }
    yearSel.value = String(viewYear);
    yearSel.addEventListener("change", () => {
      viewYear = Number(yearSel.value);
      renderPopover();
    });

    selects.append(monthSel, yearSel);
    header.append(prevBtn, selects, nextBtn);

    const weekdays = make("div", "jalali-weekdays");
    for (const dayName of weekShort) weekdays.append(make("span", "", dayName));

    const daysGrid = make("div", "jalali-days");
    const firstG = toGregorianDate(viewYear, viewMonth, 1, 12, 0);
    // Saturday = 0 .. Friday = 6
    const offset = (firstG.getDay() + 1) % 7;
    for (let i = 0; i < offset; i++) daysGrid.append(make("span", "jalali-pad"));

    const len = jalaliMonthLength(viewYear, viewMonth);
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    for (let d = 1; d <= len; d++) {
      const cell = make("button", "jalali-day", faNum.format(d));
      cell.type = "button";
      const cellDate = toGregorianDate(viewYear, viewMonth, d, 12, 0);
      const isToday = viewYear === todayJ.jy && viewMonth === todayJ.jm && d === todayJ.jd;
      const isSelected = !!currentISO && viewYear === selYear && viewMonth === selMonth && d === selDay;
      const isPastDay = cellDate.getTime() < todayMidnight;
      if (isToday) cell.classList.add("is-today");
      if (isSelected) cell.classList.add("is-selected");
      if (isPastDay) cell.classList.add("is-past");
      cell.addEventListener("click", () => {
        selYear = viewYear;
        selMonth = viewMonth;
        selDay = d;
        emitSelection();
        renderPopover();
      });
      daysGrid.append(cell);
    }

    // 24-hour time selector
    const timeBox = make("div", "jalali-time");
    const timeTitle = make("span", "jalali-time-label", tr("ساعت (۲۴ ساعته)", "Time (24h)"));
    const timeControls = make("div", "jalali-time-controls");
    timeControls.dir = "ltr";

    const makeStepper = (val, max, aria, apply) => {
      const wrap = make("div", "jalali-stepper");
      const up = make("button", "jalali-step", "+");
      up.type = "button";
      up.ariaLabel = `+ ${aria}`;
      const num = make("input", "jalali-num");
      Object.assign(num, { type: "number", min: 0, max, step: 1, value: String(val).padStart(2, "0"), ariaLabel: aria });
      const down = make("button", "jalali-step", "−");
      down.type = "button";
      down.ariaLabel = `- ${aria}`;
      up.addEventListener("click", () => { apply((val + 1) % (max + 1)); });
      down.addEventListener("click", () => { apply((val + max) % (max + 1)); });
      num.addEventListener("change", () => {
        const parsed = Number.isFinite(num.valueAsNumber) ? Math.max(0, Math.min(max, Math.round(num.valueAsNumber))) : val;
        apply(parsed);
      });
      wrap.append(up, num, down);
      return wrap;
    };

    const hourStep = makeStepper(selHour, 23, tr("ساعت", "Hour"), (next) => {
      selHour = next;
      emitSelection();
      renderPopover();
    });
    const colon = make("span", "jalali-colon", ":");
    const minStep = makeStepper(selMinute, 59, tr("دقیقه", "Minute"), (next) => {
      selMinute = next;
      emitSelection();
      renderPopover();
    });
    timeControls.append(hourStep, colon, minStep);

    const quickMins = make("div", "jalali-quick-mins");
    for (const m of [0, 15, 30, 45]) {
      const btn = make("button", "jalali-pill", `:${isEn() ? String(m).padStart(2, "0") : faTwo.format(m)}`);
      btn.type = "button";
      if (selMinute === m && currentISO) btn.setAttribute("aria-pressed", "true");
      btn.addEventListener("click", () => {
        selMinute = m;
        emitSelection();
        renderPopover();
      });
      quickMins.append(btn);
    }
    timeBox.append(timeTitle, timeControls, quickMins);

    const footer = make("div", "jalali-foot");
    const jumpOffset = (deltaMs) => {
      const target = new Date(Date.now() + deltaMs);
      target.setSeconds(0, 0);
      const j = toJalali(target);
      viewYear = selYear = j.jy;
      viewMonth = selMonth = j.jm;
      selDay = j.jd;
      selHour = target.getHours();
      selMinute = target.getMinutes();
      emitSelection();
      renderPopover();
    };
    const plus15 = make("button", "jalali-pill", tr("+۱۵ دقیقه", "+15m"));
    plus15.type = "button";
    plus15.addEventListener("click", () => jumpOffset(15 * 60000));
    const plus1h = make("button", "jalali-pill", tr("+۱ ساعت", "+1h"));
    plus1h.type = "button";
    plus1h.addEventListener("click", () => jumpOffset(60 * 60000));
    const todayBtn = make("button", "jalali-pill", tr("امروز", "Today"));
    todayBtn.type = "button";
    todayBtn.addEventListener("click", () => {
      viewYear = selYear = todayJ.jy;
      viewMonth = selMonth = todayJ.jm;
      selDay = todayJ.jd;
      emitSelection();
      renderPopover();
    });
    const doneBtn = make("button", "primary jalali-done", tr("تأیید", "Confirm"));
    doneBtn.type = "button";
    doneBtn.addEventListener("click", () => {
      if (!currentISO) emitSelection();
      close();
    });
    footer.append(plus15, plus1h, todayBtn, doneBtn);

    popover.append(header, weekdays, daysGrid, timeBox, footer);
    placePopover();
  }

  function open() {
    if (popover) { close(); return; }
    popover = make("div", "jalali-popover");
    popover.dir = document.documentElement.dir === "ltr" ? "ltr" : "rtl";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", ariaLabel);
    document.body.append(popover);
    trigger.setAttribute("aria-expanded", "true");
    renderPopover();
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("resize", placePopover);
  }

  trigger.addEventListener("click", open);
  syncFromISO(currentISO);

  return {
    element: root,
    setValue(iso) {
      syncFromISO(iso);
      if (popover) renderPopover();
    },
    getValue: () => currentISO,
    relocalize() {
      syncFromISO(currentISO);
      if (popover) renderPopover();
    },
    close,
  };
}

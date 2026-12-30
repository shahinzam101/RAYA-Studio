import { uploadAsset } from "./api.js";
import { assetURL, portraitURL } from "./graphics.js";
import { maxCountdownSeconds } from "./studio-ui.js";

export const imageTypes = ".png,.jpg,.jpeg,.svg,.webp";
const faInteger = new Intl.NumberFormat("fa-IR", { useGrouping: false });
const isEn = () => document.documentElement.lang === "en";
const tr = (faText, enText) => (isEn() ? enText : faText);

export function el(tag, text = "", className = "") {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

export function button(text, then, className = "") {
  const item = el("button", "", className);
  item.type = "button";
  if (text) item.append(el("span", text, "btn-label"));
  item.addEventListener("click", then);
  return item;
}

export function setButtonLabel(target, text) {
  if (!target) return;
  const label = target.querySelector(".btn-label");
  if (label) {
    label.textContent = text;
    return;
  }
  const textNode = Array.from(target.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
  if (textNode) {
    textNode.textContent = text;
    return;
  }
  target.append(el("span", text, "btn-label"));
}

export function options(select, choices) {
  select.replaceChildren();
  for (const [value, label] of choices) {
    const option = el("option", label);
    option.value = value;
    select.append(option);
  }
  return select;
}

export function download(data, filename) {
  const link = el("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 500);
}

export function normalizePersianSearch(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .toLocaleLowerCase("fa");
}

export function field(text, data, key, props = {}, onChange = () => {}) {
  const { choices, type, ...inputProps } = props;
  const input = choices ? options(el("select"), Object.entries(choices)) : el(type === "textarea" ? "textarea" : "input");
  if (input instanceof HTMLInputElement && type) input.type = type;
  Object.assign(input, inputProps);
  const checkType = type === "checkbox";
  const label = el("label", "", `field${checkType ? " check" : ""}`);
  label.append(el("span", text), input);
  if (checkType) input.checked = !!data[key];
  else input.value = data[key] ?? "";
  input.addEventListener("input", () => {
    if (checkType) data[key] = input.checked;
    else if (type === "number") data[key] = input.valueAsNumber;
    else data[key] = input.value;
    onChange();
  });
  return label;
}

export function fields(...items) {
  const group = el("div", "", "fields");
  group.append(...items);
  return group;
}

export function fileChooser(label, accept, callback, notify = () => {}) {
  const wrap = el("label", label, "file-button");
  const input = el("input");
  Object.assign(input, { type: "file", accept, title: label });
  input.addEventListener("change", async () => {
    if (!input.files[0]) return;
    input.disabled = true;
    try {
      await callback(input.files[0]);
    } catch (error) {
      notify(error.message, true);
    } finally {
      input.disabled = false;
      input.value = "";
    }
  });
  wrap.append(input);
  return wrap;
}

export function assetField(label, item, key, { accept = imageTypes, clearLabel = "", defaultThumb = "", notify = () => {}, changed = () => {} } = {}) {
  const effectiveClear = clearLabel || tr("پاک کردن", "Clear");
  const group = el("div", "", "asset-field");
  const info = el("span");
  const buttons = el("div", "", "item-actions");
  let thumb = null;
  const refresh = () => {
    const hasCustom = !!item[key];
    info.textContent = hasCustom
      ? tr("فایل سفارشی انتخاب شده", "Custom file selected")
      : defaultThumb
        ? tr("پیش‌فرض رویداد فعال است", "Default asset active")
        : tr("فایل انتخاب نشده", "No file selected");
    const shouldShowThumb = (hasCustom || !!defaultThumb) && accept === imageTypes;
    if (shouldShowThumb) {
      if (!thumb) {
        thumb = el("img");
        thumb.alt = "";
        thumb.loading = "lazy";
        thumb.addEventListener("error", () => { if (thumb) thumb.hidden = true; });
        info.after(thumb);
      }
      thumb.hidden = false;
      thumb.src = hasCustom ? (key === "portrait" ? portraitURL(item[key]) : assetURL(item[key])) : defaultThumb;
    } else if (thumb) {
      thumb.remove();
      thumb = null;
    }
  };
  buttons.append(
    fileChooser(label, accept, async (file) => {
      const result = await uploadAsset(file);
      item[key] = result.asset;
      refresh();
      changed();
    }, notify),
    button(effectiveClear, () => {
      item[key] = "";
      refresh();
      changed();
    }),
  );
  group.append(info, buttons);
  refresh();
  return group;
}

export function sliderField(title, getValue, setValue, min, max, step, format, resetValue = null, changed = () => {}) {
  const wrap = el("label", "", "field");
  const pair = el("span", "", "range-pair");
  pair.dir = "ltr";
  const input = el("input");
  Object.assign(input, { type: "range", min, max, step });
  const readout = el("span", "", "range-readout");
  const sync = (value) => {
    input.value = String(value);
    readout.textContent = format(Number(value));
  };
  sync(getValue());
  input.addEventListener("input", () => {
    const value = input.valueAsNumber;
    setValue(value);
    readout.textContent = format(value);
    changed();
  });
  pair.append(input, readout);
  wrap.append(el("span", title), pair);
  if (resetValue != null) {
    const reset = button(tr("بازنشانی پیش‌فرض", "Reset"), () => {
      setValue(resetValue);
      sync(resetValue);
      changed();
    }, "text-btn");
    wrap.append(reset);
  }
  return wrap;
}

export function createDurationControl({
  title = "",
  getSeconds,
  setSeconds,
  onChange = () => {},
  min = 1,
  max = maxCountdownSeconds,
  presets = [60, 180, 300, 600, 900],
  zeroLabel = "",
  compact = false,
} = {}) {
  const root = el("div", "", compact ? "countdown-duration-control" : "duration-editor");
  if (title) root.append(el("span", title, "duration-title"));

  const inputs = el("div", "", compact ? "countdown-duration-inputs" : "duration-inputs");
  const minWrap = el("label", "", compact ? "countdown-mini-field" : "field");
  const minInput = el("input");
  const minText = el("span", tr("دقیقه", "Min"));
  Object.assign(minInput, { type: "number", min: 0, max: Math.floor(max / 60), step: 1, dir: "ltr", ariaLabel: tr("دقیقه", "Minutes") });
  minWrap.append(minText, minInput);

  const secWrap = el("label", "", compact ? "countdown-mini-field" : "field");
  const secInput = el("input");
  const secText = el("span", tr("ثانیه", "Sec"));
  Object.assign(secInput, { type: "number", min: 0, max: 59, step: 1, dir: "ltr", ariaLabel: tr("ثانیه", "Seconds") });
  secWrap.append(secText, secInput);
  inputs.append(minWrap, secWrap);

  const pills = el("div", "", compact ? "countdown-presets" : "preset-pills");
  const pillButtons = [];

  const sync = () => {
    const clamped = Math.max(min, Math.min(max, Math.round(getSeconds() || 0)));
    minInput.value = String(Math.floor(clamped / 60));
    secInput.value = String(clamped % 60);
    for (const { btn, value } of pillButtons) {
      btn.setAttribute("aria-pressed", String(clamped === value));
    }
  };

  const commit = (rawTotal, syncFieldText = true) => {
    const clamped = Math.max(min, Math.min(max, Math.round(rawTotal || 0)));
    setSeconds(clamped);
    if (syncFieldText) {
      sync();
    } else {
      for (const { btn, value } of pillButtons) {
        btn.setAttribute("aria-pressed", String(clamped === value));
      }
    }
    onChange(clamped);
  };

  const buildPills = () => {
    pills.replaceChildren();
    pillButtons.length = 0;
    for (const preset of presets) {
      const mins = Math.round(preset / 60);
      const label = preset === 0 ? zeroLabel : (isEn() ? `${mins}m` : `${faInteger.format(mins)} دقیقه`);
      const btn = button(label, () => commit(preset, true), "preset-pill");
      pillButtons.push({ btn, value: preset });
      pills.append(btn);
    }
  };
  buildPills();

  const readInputs = (syncFieldText) => {
    const m = Number.isFinite(minInput.valueAsNumber) ? Math.max(0, minInput.valueAsNumber) : 0;
    const s = Number.isFinite(secInput.valueAsNumber) ? Math.max(0, Math.min(59, secInput.valueAsNumber)) : 0;
    commit(m * 60 + s, syncFieldText);
  };

  minInput.addEventListener("input", () => readInputs(false));
  secInput.addEventListener("input", () => readInputs(false));
  minInput.addEventListener("change", () => readInputs(true));
  secInput.addEventListener("change", () => readInputs(true));
  sync();

  if (compact) root.append(pills, inputs);
  else root.append(inputs, pills);

  const relocalize = () => {
    minText.textContent = tr("دقیقه", "Min");
    secText.textContent = tr("ثانیه", "Sec");
    minInput.ariaLabel = tr("دقیقه", "Minutes");
    secInput.ariaLabel = tr("ثانیه", "Seconds");
    buildPills();
    sync();
  };

  return { element: root, pills, inputs, sync, relocalize };
}

export function rowList(parent, list, draw, make, addLabel, filter = () => true, changed = () => {}) {
  const rows = el("div", "", "editor");
  const render = () => {
    rows.replaceChildren();
    list.forEach((value, index) => {
      if (!filter(value)) return;
      const row = el("div", "", "item");
      const actions = el("div", "", "item-actions");
      const move = (offset) => {
        const destination = index + offset;
        if (destination < 0 || destination >= list.length) return;
        [list[index], list[destination]] = [list[destination], list[index]];
        changed();
        render();
      };
      const up = button(tr("بالا", "Up"), () => move(-1));
      const down = button(tr("پایین", "Down"), () => move(1));
      up.disabled = index === 0;
      down.disabled = index === list.length - 1;
      actions.append(up, down, button(tr("حذف", "Delete"), () => {
        list.splice(index, 1);
        changed();
        render();
      }));
      row.append(draw(value, index), actions);
      rows.append(row);
    });
  };
  parent.append(rows, button(addLabel, () => {
    list.push(make());
    changed();
    render();
  }));
  render();
  return render;
}

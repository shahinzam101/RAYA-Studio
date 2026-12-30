import type { AppLocale } from "./types/studio.js";
import { fa, type TranslationKey } from "./locales/fa.js";
import { en } from "./locales/en.js";

const STORAGE_KEY = "raya.locale";
const dicts: Record<AppLocale, Record<TranslationKey, string>> = { fa, en };

type LocaleListener = (locale: AppLocale, dir: "rtl" | "ltr") => void;

function readInitialLocale(): AppLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fa") return saved;
  } catch {
    // ignore storage errors
  }
  return "fa";
}

let currentLocale: AppLocale = readInitialLocale();
const listeners = new Set<LocaleListener>();

export function getLocale(): AppLocale {
  return currentLocale;
}

export function getDir(locale: AppLocale = currentLocale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

export function applyLocaleToDocument(locale: AppLocale = currentLocale): void {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = getDir(locale);
  root.dataset.locale = locale;
}

export function setLocale(next: AppLocale): void {
  if (next !== "fa" && next !== "en") return;
  const changed = next !== currentLocale;
  currentLocale = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore storage errors
  }
  applyLocaleToDocument(next);
  if (changed) {
    const dir = getDir(next);
    for (const listener of listeners) {
      try {
        listener(next, dir);
      } catch {
        // isolate subscriber errors
      }
    }
  }
}

export function toggleLocale(): AppLocale {
  const next: AppLocale = currentLocale === "fa" ? "en" : "fa";
  setLocale(next);
  return next;
}

export function subscribeLocale(listener: LocaleListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const template = dicts[currentLocale][key] ?? fa[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) => {
    const val = params[token];
    return val === undefined ? `{${token}}` : String(val);
  });
}

const dateFormatters = new Map<AppLocale, Intl.DateTimeFormat>();
const clockFormatters = new Map<AppLocale, Intl.NumberFormat>();
const defaultNumberFormatters = new Map<AppLocale, Intl.NumberFormat>();

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  const loc = currentLocale === "fa" ? "fa-IR" : "en-US";
  try {
    if (!options) {
      let fmt = defaultNumberFormatters.get(currentLocale);
      if (!fmt) {
        fmt = new Intl.NumberFormat(loc);
        defaultNumberFormatters.set(currentLocale, fmt);
      }
      return fmt.format(value);
    }
    return new Intl.NumberFormat(loc, options).format(value);
  } catch {
    return String(value);
  }
}

export function formatPercent(value01: number): string {
  return `${formatNumber(Math.round(value01 * 100), { maximumFractionDigits: 0 })}%`;
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  let fmt = clockFormatters.get(currentLocale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(currentLocale === "fa" ? "fa-IR" : "en-US", {
      minimumIntegerDigits: 2,
      useGrouping: false,
    });
    clockFormatters.set(currentLocale, fmt);
  }
  const parts = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds];
  return parts.map((v) => fmt!.format(v)).join(":");
}

export function formatDate(iso?: string): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  try {
    let fmt = dateFormatters.get(currentLocale);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat(currentLocale === "fa" ? "fa-IR" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });
      dateFormatters.set(currentLocale, fmt);
    }
    return fmt.format(ms);
  } catch {
    return iso;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return currentLocale === "fa" ? "۰ B" : "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  const num = idx === 0 ? Math.round(val) : Math.round(val * 10) / 10;
  return `${formatNumber(num)} ${units[idx]}`;
}

export function bidiIsolate(text: string, dir: "ltr" | "rtl" | "auto" = "ltr"): HTMLElement {
  const bdi = document.createElement("bdi");
  bdi.dir = dir;
  bdi.textContent = text;
  return bdi;
}

export function createLegacyI18nAdapter() {
  return {
    getLocale,
    getDir,
    formatNumber,
    formatPercent,
    formatClock,
    formatDate,
    t: (key: string, fallback: string, params?: Record<string, string | number>) => {
      const k = key as TranslationKey;
      if (Object.hasOwn(dicts[currentLocale], k)) return t(k, params);
      return fallback;
    },
  };
}

export type { TranslationKey };

applyLocaleToDocument(currentLocale);

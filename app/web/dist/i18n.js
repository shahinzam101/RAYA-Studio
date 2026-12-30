import { fa } from "./locales/fa.js";
import { en } from "./locales/en.js";
const STORAGE_KEY = "raya.locale";
const dicts = { fa, en };
function readInitialLocale() {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === "en" || saved === "fa")
            return saved;
    }
    catch {
    }
    return "fa";
}
let currentLocale = readInitialLocale();
const listeners = new Set();
export function getLocale() {
    return currentLocale;
}
export function getDir(locale = currentLocale) {
    return locale === "en" ? "ltr" : "rtl";
}
export function applyLocaleToDocument(locale = currentLocale) {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = getDir(locale);
    root.dataset.locale = locale;
}
export function setLocale(next) {
    if (next !== "fa" && next !== "en")
        return;
    const changed = next !== currentLocale;
    currentLocale = next;
    try {
        window.localStorage.setItem(STORAGE_KEY, next);
    }
    catch {
    }
    applyLocaleToDocument(next);
    if (changed) {
        const dir = getDir(next);
        for (const listener of listeners) {
            try {
                listener(next, dir);
            }
            catch {
            }
        }
    }
}
export function toggleLocale() {
    const next = currentLocale === "fa" ? "en" : "fa";
    setLocale(next);
    return next;
}
export function subscribeLocale(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
export function t(key, params) {
    const template = dicts[currentLocale][key] ?? fa[key] ?? key;
    if (!params)
        return template;
    return template.replace(/\{(\w+)\}/g, (_, token) => {
        const val = params[token];
        return val === undefined ? `{${token}}` : String(val);
    });
}
const dateFormatters = new Map();
const clockFormatters = new Map();
const defaultNumberFormatters = new Map();
export function formatNumber(value, options) {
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
    }
    catch {
        return String(value);
    }
}
export function formatPercent(value01) {
    return `${formatNumber(Math.round(value01 * 100), { maximumFractionDigits: 0 })}%`;
}
export function formatClock(ms) {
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
    return parts.map((v) => fmt.format(v)).join(":");
}
export function formatDate(iso) {
    if (!iso)
        return "";
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms))
        return "";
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
    }
    catch {
        return iso;
    }
}
export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return currentLocale === "fa" ? "۰ B" : "0 B";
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
export function bidiIsolate(text, dir = "ltr") {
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
        t: (key, fallback, params) => {
            const k = key;
            if (Object.hasOwn(dicts[currentLocale], k))
                return t(k, params);
            return fallback;
        },
    };
}
applyLocaleToDocument(currentLocale);

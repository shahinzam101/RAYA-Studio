import { playAt, retargetExit } from "./lower-motion.js";
import { icon } from "./studio-ui.js";

function part(tag, name, text = "") {
  const item = document.createElement(tag);
  item.className = name;
  item.textContent = text;
  return item;
}

// Isolate URLs, social handles, time and Latin phrases within Persian copy
// (or isolate Arabic/Persian runs when rendering an English LTR message).
export function fillMessage(line, text, isLTR = false) {
  const pattern = isLTR
    ? /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+)*/gu
    : /(?:https?:\/\/|www\.)[^\s،؛؟()]+|@[\w.]+|[A-Za-z0-9][A-Za-z0-9./:_+@-]*(?: [A-Za-z]+)?|[۰-۹٠-٩]+(?:[.:][۰-۹٠-٩]+)+/gu;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const code = isLTR ? match[0] : match[0].replace(/[.,!?:]+$/u, "");
    if (!code) continue;
    line.append(text.slice(cursor, match.index));
    const isolate = part("bdi", "", code);
    isolate.dir = isLTR ? "rtl" : "ltr";
    line.append(isolate);
    cursor = match.index + code.length;
  }
  line.append(text.slice(cursor));
}

export function messageContent(g, platformIcon, brand) {
  const cue = g.message;
  const look = g.messageLook;
  const locale = (g.locale === "en" || g.locale === "fa") ? g.locale : (brand?.locale === "en" ? "en" : "fa");
  const isLTR = locale === "en";
  const root = part("section", "graphic message-overlay");
  root.dir = isLTR ? "ltr" : "rtl";
  root.lang = locale;
  if(brand?.builtInBrand==="i2p" && cue.category==="پخش زندهٔ نتایج")root.classList.add("results-bulletin");
  root.dataset.mode = cue.mode;
  root.dataset.theme = cue.theme;
  root.dataset.border = look.border;
  root.dataset.lines = cue.lines;
  root.style.setProperty("--message-alpha", look.opacity);
  root.style.setProperty("--message-key", look.accent);
  root.style.setProperty("--message-radius", `${look.radius}px`);
  root.style.setProperty("--message-pad", `${look.padding}px`);
  root.style.setProperty("--message-align", look.align);
  root.append(part("div", "message-paper"));
  const body = part("div", "message-body");
  if (cue.label || cue.icon) {
    const identity = part("div", "message-identity");
    if (cue.icon === "qr" || cue.icon === "info") identity.append(icon(cue.icon === "info" ? "message" : "qr"));
    else if (cue.icon) identity.append(platformIcon(cue.icon));
    if (cue.label) identity.append(part("span", "", cue.label));
    body.append(identity);
  }
  const rail = part("div", "message-rail");
  if (cue.mode === "crawl") rail.dir = "ltr";
  const text = part("p", "message-copy");
  text.dir = isLTR ? "ltr" : "rtl";
  fillMessage(text, cue.text.trim().replace(/\r?\n/g, cue.mode === "crawl" || cue.lines === 1 ? " · " : "\n"), isLTR);
  rail.append(text);
  body.append(rail);
  root.append(body);
  return root;
}

export function enterMessage(element, duration, elapsed) {
  const lift = element.dataset.mode === "highlight" ? 22 : 14;
  playAt(element, [
    { opacity: 0, transform: `translateY(${lift}px)`, clipPath: "inset(0% 0% 100% 0%)" },
    { opacity: 1, transform: "none", clipPath: "inset(0% 0% 0% 0%)" },
  ], duration, elapsed);
  playAt(element.querySelector(".message-body"), [
    { transform: "translateY(12px)", opacity: 0 }, { transform: "none", opacity: 1 },
  ], duration * .7, elapsed, { delay: duration * .23 });
}

export function crawlMessage(element, g, reduced, { isPaused = () => false, onAnimation } = {}) {
  if (g.message.mode !== "crawl" || reduced) return;
  document.fonts.ready.then(() => {
    if (!element.isConnected || element.dataset.exiting) return;
    const rail = element.querySelector(".message-rail");
    const text = rail?.firstElementChild;
    if (!rail || !text) return;
    const width = text.scrollWidth;
    const isLTR = element.dir === "ltr" || text.dir === "ltr";
    // Persian RTL reads left-to-right across the rail; English LTR reads right-to-left.
    const start = isLTR ? rail.clientWidth : -width;
    const end = isLTR ? -width : rail.clientWidth;
    if (width <= rail.clientWidth) return;
    const duration = Math.abs(end - start) / g.message.speed * 1000;
    element.classList.add("is-crawling");
    const crawl = text.animate([{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }],
      { id: "marquee", duration, iterations: Infinity, easing: "linear" });
    crawl.currentTime = Math.max(0, Date.now() - g.localStart) % duration;
    if (isPaused()) crawl.pause();
    onAnimation?.(crawl);
  });
}

export function leaveMessage(element, duration, elapsed) {
  element.dataset.exiting = "true";
  const body = element.querySelector(".message-body");
  const style = getComputedStyle(element);
  const rootTo = { opacity: 0, transform: "translateY(7px)" };
  const extra = {};
  if (style.clipPath && style.clipPath !== "none") {
    extra.clipPath = style.clipPath;
    rootTo.clipPath = "inset(0% 0% 0% 0%)";
  }
  retargetExit(element, rootTo, duration, elapsed, { ease: "cubic-bezier(.36,0,.54,1)", extra });
  retargetExit(body, { opacity: 0, transform: "translateY(4px)" }, duration * .78, elapsed);
}

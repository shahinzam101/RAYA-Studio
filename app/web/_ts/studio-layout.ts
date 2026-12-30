import { getLocale } from "./i18n.js";
import type { StudioSnapshot } from "./types/studio.js";
import type { WorkspaceStateStore } from "./workspace-state.js";

export function createStudioLayout(workspace: WorkspaceStateStore, snapshot: () => StudioSnapshot | null, offset: () => number) {
  const slot = document.getElementById("live-monitor-slot")!;
  const live = document.getElementById("view-live")!;
  const mode = document.getElementById("monitor-layout") as HTMLSelectElement;
  const focus = document.getElementById("studio-focus")!;
  const desk = document.getElementById("studio-desk")!;
  let program: HTMLIFrameElement | null = null;
  let compact = false;
  mode.value = workspace.get().monitorLayout;

  function paint(target: HTMLIFrameElement) {
    const state = snapshot();
    // Send only the public playout fields, never project settings or private drafts.
    const output = state && {
      brand: state.brand, graphics: state.graphics, clock: state.clock,
      live: state.live, now: Date.now() + offset(), guides: false,
    };
    target.contentWindow?.postMessage({ type: "raya-preview", snapshot: output }, location.origin);
  }

  function refresh() {
    if (!program) return;
    const state = snapshot();
    const idle = program.parentElement?.querySelector<HTMLElement>(".program-idle");
    if (idle) {
      idle.hidden = !!state && (state.live || Object.keys(state.graphics).length > 0);
      idle.textContent = state
        ? (getLocale() === "fa" ? "خروجی شفاف" : "Transparent output")
        : (getLocale() === "fa" ? "ارتباط قطع است" : "Disconnected");
    }
    paint(program);
  }

  function localize() {
    const fa = getLocale() === "fa";
    const labels = fa ? ["تطبیقی", "تک تصویر", "دو تصویر"] : ["Auto", "Single", "Dual"];
    mode.setAttribute("aria-label", fa ? "چیدمان مانیتور" : "Monitor layout");
    Array.from(mode.options).forEach((option, i) => { option.text = labels[i]!; });
    focus.textContent = fa ? "تمرکز" : "Focus";
    desk.textContent = fa ? "پنل پخش" : "Cue deck";
    if (program) program.title = fa ? "گرافیک روی خروجی رایا" : "RAYA program graphics";
  }

  function resize() {
    const width = slot.clientWidth;
    const narrow = window.innerWidth <= 860;
    if (narrow !== compact) {
      compact = narrow;
      live.classList.remove("desk-hidden");
      desk.setAttribute("aria-expanded", "true");
    }
    const dual = mode.value === "dual" || (mode.value === "auto" && width >= 940);
    const show = dual && !live.hidden && !document.hidden && width > 0;
    if (show === Boolean(program)) return;
    if (!show) {
      program?.parentElement?.remove();
      program = null;
      return;
    }
    const panel = document.createElement("div");
    panel.className = "viewfinder program-monitor";
    const badge = document.createElement("div");
    badge.className = "screen-label is-pgm";
    badge.textContent = "PROGRAM";
    program = document.createElement("iframe");
    program.src = "/preview?mode=confidence&bg=black&guides=0";
    program.addEventListener("load", refresh);
    const idle = document.createElement("span");
    idle.className = "program-idle";
    panel.append(program, badge, idle);
    slot.append(panel);
    localize();
  }

  mode.addEventListener("change", () => {
    const monitorLayout = mode.value === "dual" || mode.value === "single" ? mode.value : "auto";
    workspace.update({ monitorLayout });
    resize();
  });
  focus.addEventListener("click", () => {
    const enabled = document.body.classList.toggle("studio-focus");
    focus.setAttribute("aria-pressed", String(enabled));
  });
  desk.addEventListener("click", () => {
    const hidden = live.classList.toggle("desk-hidden");
    desk.setAttribute("aria-expanded", String(!hidden));
  });
  new ResizeObserver(resize).observe(slot);
  document.addEventListener("visibilitychange", resize);
  localize();
  return { resize, refresh, localize, paint };
}

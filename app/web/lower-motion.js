const openEase = "cubic-bezier(.19,.89,.28,1)";
const closeEase = "cubic-bezier(.37,0,.49,1)";

const treatments = {
  minimal: { travel: 12, body: .14, name: .37, role: .51, accent: .57 },
  editorial: { travel: 19, body: .13, name: .40, role: .54, accent: .59 },
  event: { travel: 25, body: .10, name: .34, role: .49, accent: .52 },
};

export function playAt(part, frames, duration, elapsed, { delay = 0, ease = openEase, id = "" } = {}) {
  const local = elapsed - delay;
  if (!part || duration <= 0 || local >= duration) return;
  const options = { duration, fill: "both", easing: ease, delay: Math.max(0, -local) };
  if (id) options.id = id;
  const motion = part.animate(frames, options);
  motion.currentTime = Math.max(0, local);
  return motion;
}

export function markExitHidden(element) {
  if (!element) return;
  element.dataset.exitHidden = "1";
  element.style.opacity = "0";
}

export function retargetExit(element, finish, duration, elapsed, { delay = 0, ease = closeEase, clipRadius = "", extra = null } = {}) {
  if (!element) return null;
  const sampled = getComputedStyle(element);
  const start = { opacity: Number(sampled.opacity) };
  if ("transform" in finish) {
    start.transform = sampled.transform === "none" ? "translate(0)" : sampled.transform;
  }
  if (clipRadius) {
    start.clipPath = sampled.clipPath === "none" ? `inset(0 round ${clipRadius})` : sampled.clipPath;
  }
  if (extra) {
    for (const [key, fallback] of Object.entries(extra)) {
      if (key.startsWith("--")) {
        const current = sampled.getPropertyValue(key).trim();
        start[key] = current || fallback;
      } else {
        start[key] = fallback;
      }
    }
  }
  for (const animation of element.getAnimations()) {
    if (animation.id !== "marquee") animation.cancel();
  }
  const motion = playAt(element, [start, finish], duration, elapsed, { delay, ease });
  if (!motion) markExitHidden(element);
  return motion;
}

export function restoreLeaving(root) {
  if (!root) return;
  root.classList.remove("exiting");
  delete root.dataset.exiting;
  for (const animation of root.getAnimations({ subtree: true })) {
    if (animation.id !== "marquee") animation.cancel();
  }
  const targets = root.dataset?.exitHidden ? [root, ...root.querySelectorAll("[data-exit-hidden]")] : root.querySelectorAll("[data-exit-hidden]");
  for (const element of targets) {
    element.style.removeProperty("opacity");
    delete element.dataset.exitHidden;
  }
}

function treatment(element, cue) {
  const values = treatments[cue.variant] ?? treatments.editorial;
  const direction = (cue.layout?.anchor || cue.style.position).endsWith("left") ? -1 : 1;
  const radius = getComputedStyle(element).getPropertyValue("--plate-radius").trim();
  const part = (selector) => element.querySelector(selector);
  return {
    ...values, direction, radius, part,
    mask: direction > 0 ? `inset(0 0 0 91% round ${radius})` : `inset(0 91% 0 0 round ${radius})`,
  };
}

export function enterLower(element, cue, elapsed) {
  const ms = cue.style.enter;
  const { direction, travel, radius, part, mask, body, name, role, accent } = treatment(element, cue);
  const x = travel * direction;
  const animate = (selector, frames, start, span) => playAt(part(selector), frames, span * ms, elapsed, { delay: start * ms });
  const drift = (selector, start, span, px) => animate(selector, [
    { opacity: 0, transform: `translate(${x * .26}px,${px}px)` },
    { opacity: 1, transform: "none" },
  ], start, span);

  animate(".lower-bed", [{ opacity: 0, transform: `translateX(${x}px) scaleX(.90)` }, { opacity: 1, transform: "none" }], 0, .69);
  animate(".lower-key", [{ opacity: 0, transform: "scaleX(.14)" }, { opacity: 1, transform: "none" }], .01, .49);
  animate(".lower-shell", [
    { opacity: .20, transform: `translateX(${x * .7}px)`, clipPath: mask },
    { opacity: 1, transform: "none", clipPath: `inset(0 round ${radius})` },
  ], body, .70);
  drift(".lower-category", Math.max(.22, name - .08), .39, 8);
  drift(".lower-name", name, .48, 12);
  drift(".lower-role", role, .45, 10);
  drift(".lower-organization", Math.min(.60, role + .07), .39, 8);
  drift(".person-logo", role, .43, 9);
  animate(".lower-glint", [{ opacity: 0, transform: `translateX(${-x * .5}px)` }, { opacity: 1, transform: "none" }], accent, .35);
}

export function leaveLower(element, cue, elapsed, duration = cue.style.exit) {
  const { part, direction, travel, radius } = treatment(element, cue);
  const shrink = direction > 0 ? `inset(0 0 0 27% round ${radius})` : `inset(0 27% 0 0 round ${radius})`;
  const retract = (selector, at, span, offset, clipPath) => {
    const finish = { opacity: 0, transform: `translate(${direction * offset}px,3px)` };
    if (clipPath) finish.clipPath = clipPath;
    retargetExit(part(selector), finish, duration * span, elapsed, {
      delay: duration * at,
      ease: closeEase,
      clipRadius: clipPath ? radius : "",
    });
  };

  retract(".lower-organization", 0, .33, 5);
  retract(".lower-role", .02, .44, 7);
  retract(".lower-category", .07, .42, 5);
  retract(".lower-name", .11, .46, 9);
  retract(".person-logo", .08, .50, 7);
  retract(".lower-glint", .16, .43, 8);
  retract(".lower-shell", .26, .62, travel * .7, shrink);
  retract(".lower-key", .47, .47, 5);
  retract(".lower-bed", .40, .60, travel);
}

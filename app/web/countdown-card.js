import { button, createDurationControl, el } from "./form-primitives.js";
import { createJalaliPicker } from "./jalali-picker.js";
import { formatClockFa, isValidTargetISO, maxCountdownSeconds } from "./studio-ui.js";

export function createCountdownController({
  confirm,
  notify,
  sendLive,
  sendCommand,
  showPreview,
  onTimerChange = () => {},
} = {}) {
  const liveTimer = {
    mode: "duration",
    seconds: 300,
    target: "",
    breakSeconds: 300,
    autoHide: true,
    edited: false,
  };

  let initialized = false;
  let updateReadoutFn = () => {};
  let syncControlsFn = () => {};
  let relocalizeFn = () => {};
  const isEn = () => document.documentElement.lang === "en";
  const tr = (faText, enText) => (isEn() ? enText : faText);
  const formatClock = (ms) => {
    if (!isEn()) return formatClockFa(ms);
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const parts = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds];
    return parts.map((v) => String(v).padStart(2, "0")).join(":");
  };

  function syncFromConfig(cfg) {
    if (!cfg || (liveTimer.edited && initialized)) return;
    initialized = true;
    const breakSlate = cfg.slates?.find((s) => s.mood === "break");
    liveTimer.seconds = cfg.countdown?.seconds || 300;
    liveTimer.target = cfg.countdown?.target || "";
    liveTimer.mode = cfg.countdown?.mode === "target" ? "target" : "duration";
    liveTimer.breakSeconds = breakSlate?.returnSeconds || cfg.countdown?.seconds || 300;
    liveTimer.autoHide = cfg.countdown?.autoHide !== false;
    syncControlsFn();
    updateReadoutFn();
  }

  function timerOverridePayload() {
    if (liveTimer.mode === "target") {
      return { countdownMode: "target", target: liveTimer.target, autoHide: liveTimer.autoHide };
    }
    const secs = liveTimer.mode === "break" ? liveTimer.breakSeconds : liveTimer.seconds;
    return { countdownMode: "duration", seconds: Math.max(1, Math.round(secs || 300)), autoHide: liveTimer.autoHide };
  }

  function isTargetValid(serverNowOffset = 0) {
    if (liveTimer.mode !== "target") return true;
    return isValidTargetISO(liveTimer.target, Date.now() + serverNowOffset);
  }

  function mount({ row, sendBtn, cfg, getState, getOnline, getServerNowOffset }) {
    row.classList.add("countdown-card");
    const statusBadge = el("span", tr("آماده", "Ready"), "countdown-status");
    const clockReadout = el("bdi", formatClock(liveTimer.seconds * 1000), "countdown-clock");
    clockReadout.dir = "ltr";
    const readoutBox = el("div", "", "countdown-readout");
    readoutBox.append(statusBadge, clockReadout);
    row.querySelector(".action-label").append(readoutBox);

    const modeBar = el("div", "", "countdown-modes");
    const modeDefs = () => [
      ["duration", tr("مدت دستی", "Duration")],
      ["target", tr("ساعت مشخص", "Target Time")],
      ["break", tr("بازگشت استراحت", "Break Return")],
    ];
    const modeButtons = new Map();

    const durationControl = createDurationControl({
      compact: true,
      min: 1,
      max: maxCountdownSeconds,
      getSeconds: () => (liveTimer.mode === "break" ? liveTimer.breakSeconds : liveTimer.seconds),
      setSeconds: (clamped) => {
        if (liveTimer.mode === "break") liveTimer.breakSeconds = clamped;
        else liveTimer.seconds = clamped;
      },
      onChange: () => {
        liveTimer.edited = true;
        updateReadoutFn();
        onTimerChange();
      },
    });

    const targetWrap = el("div", "", "countdown-target-wrap");
    const targetPicker = createJalaliPicker({
      value: liveTimer.target,
      ariaLabel: tr("زمان دقیق شروع", "Exact target time"),
      onChange: (iso) => {
        liveTimer.target = iso;
        liveTimer.edited = true;
        syncControlsFn();
        updateReadoutFn();
        onTimerChange();
      },
    });
    const targetWarn = el("span", tr("هشدار: زمان انتخاب‌شده گذشته یا نامعتبر است.", "Warning: selected time is in the past or invalid."), "countdown-warning");
    targetWrap.append(targetPicker.element, targetWarn);

    syncControlsFn = () => {
      for (const [m, btn] of modeButtons) btn.setAttribute("aria-pressed", String(liveTimer.mode === m));
      const targetMode = liveTimer.mode === "target";
      durationControl.element.hidden = targetMode;
      targetWrap.hidden = !targetMode;
      if (targetPicker.getValue() !== liveTimer.target) targetPicker.setValue(liveTimer.target);
      durationControl.sync();
      targetWarn.hidden = isTargetValid(getServerNowOffset());
    };

    for (const [m, text] of modeDefs()) {
      const btn = button(text, () => {
        liveTimer.mode = m;
        liveTimer.edited = true;
        syncControlsFn();
        updateReadoutFn();
        onTimerChange();
      }, "countdown-mode-btn");
      modeButtons.set(m, btn);
      modeBar.append(btn);
    }

    const transport = el("div", "", "action-extras countdown-transport");
    const applySet = button(tr("اعمال زمان", "Apply"), async () => {
      if (!isTargetValid(getServerNowOffset())) {
        notify(tr("زمان انتخاب‌شده گذشته یا نامعتبر است.", "Selected time has passed or is invalid."), true);
        return;
      }
      const state = getState();
      const alreadyTimed = !!state?.graphics?.countdown || !!state?.graphics?.screen?.clock;
      if (!alreadyTimed && cfg.countdown.fullscreen && !await confirm(tr("پخش تمام‌صفحه", "Fullscreen Playout"), tr("شمارش معکوس تمام‌صفحه روی خروجی زنده فعال شود؟", "Activate fullscreen countdown on live output?"))) {
        return;
      }
      const payload = { mode: "set", ...timerOverridePayload(), confirm: true };
      if (sendCommand("countdown", payload)) liveTimer.edited = false;
    }, "apply-timer");
    const pauseBtn = button(tr("مکث", "Pause"), () => sendCommand("countdown", { mode: "pause" }));
    const resumeBtn = button(tr("ادامه", "Resume"), () => sendCommand("countdown", { mode: "resume" }));
    const resetBtn = button(tr("بازنشانی", "Reset"), () => sendCommand("countdown", { mode: "reset" }));
    transport.append(applySet, pauseBtn, resumeBtn, resetBtn);

    const sceneRow = el("div", "", "countdown-scene-actions");
    const findSlateIndex = (mood) => cfg.slates.findIndex((s) => s.mood === mood);
    const previewSceneBtn = button(tr("پیش‌نمایش آغاز پخش", "Preview Scene"), () => {
      const mood = liveTimer.mode === "break" ? "break" : "soon";
      const idx = findSlateIndex(mood);
      if (idx < 0) return notify(tr("صحنهٔ متناظر در تنظیمات یافت نشد.", "Matching scene not found in settings."), true);
      showPreview("screen", { index: idx, forceClock: true, hasOverride: true, ...timerOverridePayload() }, cfg, "screen");
    });
    const takeSceneBtn = button(tr("آغاز پخش با تایمر", "Take Scene + Timer"), async () => {
      if (!isTargetValid(getServerNowOffset())) return notify(tr("زمان انتخاب‌شده گذشته یا نامعتبر است.", "Selected time has passed or is invalid."), true);
      const mood = liveTimer.mode === "break" ? "break" : "soon";
      const idx = findSlateIndex(mood);
      if (idx < 0) return notify(tr("صحنهٔ متناظر در تنظیمات یافت نشد.", "Matching scene not found in settings."), true);
      const title = mood === "break" ? tr("پخش صحنهٔ استراحت", "Take Break Scene") : tr("آغاز پخش با تایمر", "Start Show w/ Timer");
      if (!await confirm(title, tr("این صحنهٔ تمام‌صفحه همراه با تایمر روی خروجی زنده فعال شود؟", "Activate this fullscreen scene with timer on live output?"))) return;
      if (sendLive("show", { kind: "screen", index: idx, confirm: true, ...timerOverridePayload() })) {
        liveTimer.edited = false;
      }
    }, "quick-slate");
    sceneRow.append(takeSceneBtn, previewSceneBtn);

    const autoHideInput = el("input");
    Object.assign(autoHideInput, { type: "checkbox", checked: liveTimer.autoHide });
    autoHideInput.addEventListener("change", () => {
      liveTimer.autoHide = autoHideInput.checked;
      liveTimer.edited = true;
      onTimerChange();
    });
    const autoHideLabel = el("label", "", "switch-label countdown-autohide");
    const autoHideText = el("span", tr("پس از صفر با ترنزیشن محو شود", "Auto-hide w/ transition at 00:00"));
    autoHideLabel.append(autoHideInput, autoHideText);

    const panelBody = el("div", "", "countdown-body");
    panelBody.append(modeBar, durationControl.element, targetWrap, autoHideLabel, transport, sceneRow);
    row.append(panelBody);

    const setBtnTxt = (btn, text) => {
      const span = btn.querySelector(".btn-label");
      if (span) span.textContent = text;
    };

    relocalizeFn = () => {
      for (const [m, text] of modeDefs()) {
        const b = modeButtons.get(m);
        if (b) setBtnTxt(b, text);
      }
      durationControl.relocalize?.();
      targetPicker.relocalize?.();
      targetWarn.textContent = tr("هشدار: زمان انتخاب‌شده گذشته یا نامعتبر است.", "Warning: selected time is in the past or invalid.");
      setBtnTxt(applySet, tr("اعمال زمان", "Apply"));
      setBtnTxt(pauseBtn, tr("مکث", "Pause"));
      setBtnTxt(resumeBtn, tr("ادامه", "Resume"));
      setBtnTxt(resetBtn, tr("بازنشانی", "Reset"));
      autoHideText.textContent = tr("پس از صفر با ترنزیشن محو شود", "Auto-hide w/ transition at 00:00");
      updateReadoutFn();
    };

    updateReadoutFn = () => {
      const state = getState();
      const offset = getServerNowOffset();
      const isBreak = liveTimer.mode === "break";
      const takeLabel = isBreak ? tr("پخش صحنه استراحت", "Take Break Scene") : tr("پخش صحنه با تایمر", "Take Scene w/ Timer");
      const prevLabel = isBreak ? tr("پیش‌نمایش استراحت", "Preview Break") : tr("پیش‌نمایش صحنه", "Preview Scene");
      setBtnTxt(takeSceneBtn, takeLabel);
      setBtnTxt(previewSceneBtn, prevLabel);

      const clk = state?.clock;
      let status = tr("آماده", "Ready");
      let tone = "idle";
      let ms = isBreak ? liveTimer.breakSeconds * 1000 : liveTimer.mode === "target"
        ? Math.max(0, (Date.parse(liveTimer.target || "") || Date.now()) - (Date.now() + offset))
        : liveTimer.seconds * 1000;
      if (clk) {
        if (clk.running) {
          ms = Math.max(0, clk.deadline - (Date.now() + offset));
          if (ms <= 0) {
            status = tr("در صفر", "At Zero");
            tone = "zero";
          } else {
            status = tr("در حال شمارش", "Running");
            tone = "running";
          }
        } else if (clk.remaining > 0) {
          ms = clk.remaining;
          status = tr("مکث", "Paused");
          tone = "paused";
        } else {
          ms = 0;
          status = tr("در صفر", "At Zero");
          tone = "zero";
        }
      }
      statusBadge.textContent = status;
      statusBadge.dataset.state = tone;
      clockReadout.textContent = formatClock(ms);
      targetWarn.hidden = isTargetValid(offset);
      onTimerChange();
    };

    const refreshAvailability = () => {
      const state = getState();
      const online = getOnline();
      const valid = isTargetValid(getServerNowOffset());
      applySet.disabled = !online || !valid;
      sendBtn.disabled = !online || !valid;
      takeSceneBtn.disabled = !online || !valid;
      previewSceneBtn.disabled = !online || !valid;
      const activeClock = !!state?.clock && ["screen", "countdown"].some((kind) => {
        const g = state.graphics[kind];
        return g?.clock && (!g.end || g.end > state.now);
      });
      pauseBtn.disabled = !online || !activeClock || !state.clock.running;
      resumeBtn.disabled = !online || !activeClock || state.clock.running || state.clock.remaining <= 0;
      resetBtn.disabled = !online || !activeClock;
      updateReadoutFn();
    };

    syncControlsFn();
    updateReadoutFn();

    return { refreshAvailability };
  }

  return {
    get state() {
      return liveTimer;
    },
    syncFromConfig,
    timerOverridePayload,
    isTargetValid,
    markApplied() {
      liveTimer.edited = false;
    },
    updateReadout() {
      updateReadoutFn();
    },
    relocalize() {
      relocalizeFn();
    },
    mount,
  };
}

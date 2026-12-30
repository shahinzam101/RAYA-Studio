import { platforms } from "./editors.js";
import { button, el, options, setButtonLabel } from "./form-primitives.js";
import { platformIcon } from "./graphics.js";
import { eventAgnosticLabels, formatClockFa, icon } from "./studio-ui.js";

const platformChoices = [["", "منتخب"], ...Object.entries(platforms)];
const directPlatforms = ["website", "instagram", "telegram"];
const savedActions = ["presenter", "guest", ...directPlatforms, "logos", "event", "university", "qr", "countdown", "screen", "results"];
const actionIcons = {
  presenter: "person", guest: "group", social: "stack", logos: "stack", event: "mark",
  university: "mark", sponsor: "sponsor", qr: "qr", ticker: "message", countdown: "clock",
  segment: "segment", screen: "expand", results: "layers",
};

export function createLiveDeck({
  root,
  countdown,
  getState,
  getConfig,
  getOnline,
  getServerNowOffset,
  getPreview,
  getPreviewCue,
  getPrepared,
  sendLive,
  sendCommand,
  showPreview,
  onOpenResults,
  confirm,
  notify,
} = {}) {
  const availability = [];
  let syncScreenTimer = () => {};
  const readyTake = document.getElementById("ready-take");
  let activeCategory = "all";
  const isEn = () => document.documentElement.lang === "en";
  const tr = (faText, enText) => (isEn() ? enText : faText);
  const cueGroupFor = (id) => {
    if (["presenter", "guest", "website", "instagram", "telegram", "social"].includes(id)) return "identity";
    if (["logos", "event", "university"].includes(id)) return "logos";
    if (["countdown", "screen", "results"].includes(id)) return "timing";
    return "extra";
  };

  function applyCategoryFilter() {
    const msgDesk = document.getElementById("message-desk");
    if (msgDesk) msgDesk.classList.toggle("is-filtered-out", activeCategory !== "all" && activeCategory !== "messages");
    for (const row of root.querySelectorAll(".action-row")) {
      const grp = row.dataset.cueGroup || "extra";
      row.classList.toggle("is-filtered-out", activeCategory !== "all" && activeCategory !== grp);
    }
    const more = root.querySelector(".cue-more");
    if (more) {
      more.classList.toggle("is-filtered-out", activeCategory !== "all" && activeCategory !== "extra");
      if (activeCategory === "extra") more.open = true;
    }
  }

  function build() {
    const cfg = getConfig();
    if (!cfg) return;
    const brandLabels = eventAgnosticLabels(cfg.brand?.builtInBrand);
    const selections = new Map(Array.from(root.querySelectorAll("select"), (input) => [input.id, input.value]));
    const moreOpen = root.querySelector("details")?.open;
    root.replaceChildren();

    const spotlight = el("div", "", "cue-spotlight");
    const grid = el("div", "", "cue-grid");
    const more = el("details", "", "cue-more");
    const secondary = el("div", "", "cue-grid");
    more.open = !!moreOpen;
    more.append(el("summary", tr("گرافیک‌های بیشتر", "More Graphics")), secondary);
    root.append(spotlight, grid, more);
    availability.length = 0;

    const en = isEn();
    const enChoices = { website: "Website", instagram: "Instagram", telegram: "Telegram", linkedin: "LinkedIn", custom: "Custom" };
    const localPlatformChoices = [["", tr("منتخب", "Featured")], ...Object.entries(platforms).map(([k, v]) => [k, en ? (enChoices[k] || v) : v])];
    const logoText = {
      event: cfg.brand?.builtInBrand === "i2p" ? (en ? "I2P Logo" : brandLabels.event) : (en ? "Primary Logo" : brandLabels.event),
      university: cfg.brand?.builtInBrand === "i2p" ? (en ? "Urmia Univ. Logo" : brandLabels.university) : (en ? "Secondary Logo" : brandLabels.university),
      logos: cfg.brand?.builtInBrand === "i2p" ? (en ? "Dual Logos (I2P + Urmia Univ.)" : brandLabels.logos) : (en ? "Both Logos Together" : brandLabels.logos),
    };

    const indexed = (items) => items.map((item, index) => [index, item]);
    const actions = [
      { id: "presenter", title: tr("نمایش معرفی مجری", "Host Lower Third"), kind: "lower", mode: "presenter" },
      { id: "guest", title: tr("نمایش معرفی مهمان", "Guest Lower Third"), kind: "lower", choices: indexed(cfg.guests.map((g) => g.name || tr("نام خالی", "Unnamed"))) },
      { id: "website", title: tr("نمایش سایت", "Website"), kind: "social", mode: "website" },
      { id: "instagram", title: tr("نمایش اینستاگرام", "Instagram"), kind: "social", mode: "instagram" },
      { id: "telegram", title: tr("نمایش تلگرام", "Telegram"), kind: "social", mode: "telegram" },
      { id: "social", title: tr("شبکه‌های منتخب", "Featured Socials"), kind: "social", choices: localPlatformChoices, chooseMode: true },
      { id: "logos", title: logoText.logos, kind: "logos" },
      { id: "event", title: logoText.event, kind: "event" },
      { id: "university", title: logoText.university, kind: "university" },
      { id: "qr", title: tr("نمایش QR Code", "QR Code"), kind: "qr" },
      { id: "segment", title: tr("عنوان بخش برنامه", "Segment Title"), kind: "segment", choices: indexed(cfg.segments) },
      { id: "countdown", title: tr("نمایش شمارش معکوس", "Countdown Timer"), kind: "countdown", full: cfg.countdown.fullscreen },
      {
        id: "screen",
        title: tr("صفحهٔ تمام‌صفحه", "Fullscreen Slate"),
        kind: "screen",
        full: true,
        choices: indexed(cfg.slates.map((item) => item.mood === "promo" ? ((item.promo?.format === "webinar" ? tr("وبینار · ", "Webinar · ") : tr("تیزر · ", "Promo · ")) + item.heading) : item.mood === "results-teaser" ? (tr("تیزر نتایج · ", "Results Teaser · ") + item.heading) : item.heading)),
      },
      {
        id: "results",
        title: tr("اعلام نتایج دانشکده‌ای", "Faculty Results Board"),
        kind: "results",
        full: true,
        choices: indexed((cfg.results || []).map((b, i) => {
          const rows = b.rows || [];
          const winners = rows.filter((r) => r.winner).length;
          return tr(
            `${i + 1}. ${b.name} (${rows.length} تیم · ★${winners})`,
            `${i + 1}. ${b.name} (${rows.length} · ★${winners})`,
          );
        })),
      },
      { id: "sponsor", title: tr("نمایش حامیان", "Sponsor Logo"), kind: "sponsor", choices: cfg.sponsors.flatMap((s, i) => s.enabled && s.asset ? [[i, s.name || tr("لوگوی حامی", "Sponsor")]] : []) },
      { id: "ticker", title: tr("نمایش اطلاعیه", "Ticker"), kind: "ticker", choices: indexed(cfg.ticker.messages) },
    ];

    for (const item of actions) {
      const featuring = ["presenter", "guest"].includes(item.id);
      const fullRow = ["logos", "countdown", "screen", "results"].includes(item.id);
      const row = el("div", "", `action-row${featuring ? " highlight" : ""}${fullRow ? " full-span" : ""}${item.id === "logos" ? " logos-card" : ""}${item.id === "screen" ? " screen-card" : ""}${item.id === "results" ? " screen-card" : ""}`);
      row.dataset.cueGroup = cueGroupFor(item.id);
      const label = el("div", "", "action-label");
      const mark = el("span", "", "cue-icon");
      if (directPlatforms.includes(item.id)) mark.dataset.platform = item.id;
      mark.append(directPlatforms.includes(item.id) ? platformIcon(item.id) : icon(actionIcons[item.id]));
      const display = item.title.replace(/^نمایش /, "");
      label.append(mark, el("span", display));
      if (cfg.keys[item.id]) label.append(el("kbd", cfg.keys[item.id], "shortcut"));
      row.append(label);

      let select;
      if (item.choices) {
        select = options(el("select"), item.choices.length ? item.choices : [["-1", tr("فهرست خالی", "Empty list")]]);
        select.id = `choice-${item.id}`;
        select.ariaLabel = display;
        select.className = "cue-choice";
        const prev = selections.get(select.id);
        if (item.choices.some(([key]) => String(key) === prev)) select.value = prev;
        row.append(select);
      } else {
        const linkValue = directPlatforms.includes(item.id)
          ? cfg.links.find((link) => link.platform === item.id)?.value?.trim() || ""
          : "";
        const source = item.id === "presenter" ? cfg.presenter.name :
          directPlatforms.includes(item.id) ? linkValue || tr("نشانی ثبت نشده", "Not configured") : "";
        if (source) {
          const summary = el("span", "", "cue-summary");
          if (linkValue) {
            const handle = el("bdi", linkValue);
            handle.dir = "ltr";
            summary.append(handle);
          } else {
            summary.textContent = source;
          }
          row.append(summary);
        }
      }

      let rotate = 0;
      let screenUseLiveTimer = false;
      let resultsWinnersOnly = false;
      const baseArgs = () => ({
        mode: item.id === "results" ? (resultsWinnersOnly ? "winners" : "") : (item.chooseMode ? select.value : item.mode ?? ""),
        index: item.chooseMode ? rotate : select ? Number(select.value) : 0,
      });

      const liveArgs = () => {
        const payload = baseArgs();
        if (item.id === "screen" && screenUseLiveTimer) {
          const slate = cfg.slates[Number(select?.value)];
          if (slate) Object.assign(payload, countdown.timerOverridePayload());
        }
        return payload;
      };

      const previewArgs = () => {
        const payload = baseArgs();
        if (item.id === "screen" && screenUseLiveTimer) {
          const slate = cfg.slates[Number(select?.value)];
          if (slate) Object.assign(payload, { forceClock: true, hasOverride: true, ...countdown.timerOverridePayload() });
        }
        return payload;
      };

      const isTargetReady = () => {
        const needsTarget = item.id === "countdown" || (item.id === "screen" && screenUseLiveTimer);
        if (!needsTarget) return true;
        return countdown.isTargetValid(getServerNowOffset());
      };

      const take = async () => {
        const fullConfirmTitle = tr("پخش تمام‌صفحه", "Fullscreen Playout");
        const fullConfirmBody = tr("این گرافیک تمام خروجی را می‌پوشاند. آن را روی خروجی زنده فعال می‌کنید؟", "This graphic covers the entire frame. Take it live?");
        if (item.id === "countdown") {
          if (!isTargetReady()) return notify(tr("زمان انتخاب‌شده گذشته یا نامعتبر است.", "Selected time has passed or is invalid."), true);
          if (item.full && !await confirm(fullConfirmTitle, fullConfirmBody)) return;
          if (sendLive("show", { kind: "countdown", confirm: !!item.full, ...countdown.timerOverridePayload() })) {
            countdown.markApplied();
          }
          return;
        }
        if (item.id === "screen" && screenUseLiveTimer && !isTargetReady()) {
          return notify(tr("زمان انتخاب‌شده گذشته یا نامعتبر است.", "Selected time has passed or is invalid."), true);
        }
        if (item.full && !await confirm(fullConfirmTitle, fullConfirmBody)) return;
        const id = sendLive("show", { kind: item.kind, ...liveArgs(), confirm: !!item.full });
        if (id && screenUseLiveTimer) countdown.markApplied();
        if (id && item.chooseMode && select.value === "") rotate++;
      };

      const controls = el("div", "", "row-buttons");
      const previewButton = button("", () => {
        if (item.id === "countdown") {
          const state = getState();
          const useOverride = countdown.state.edited || !state?.clock;
          showPreview("countdown", useOverride ? { hasOverride: true, ...countdown.timerOverridePayload() } : {}, cfg, "countdown");
          return;
        }
        showPreview(item.kind, previewArgs(), cfg, item.id);
      });
      previewButton.ariaLabel = `${tr("پیش‌نمایش", "Preview")} ${display}`;
      previewButton.title = tr("پیش‌نمایش", "Preview");
      previewButton.append(icon("eye"));

      const send = button(tr("پخش", "Take"), take, "take");
      send.id = `take-${item.id}`;
      send.ariaLabel = item.title;
      send.prepend(icon("play"));

      const hide = button("", () => sendCommand("hide", { kind: item.kind }), "hide-cue");
      hide.ariaLabel = `${tr("مخفی کردن", "Hide")} ${display}`;
      hide.title = tr("پنهان", "Hide");
      hide.append(icon("slash"));

      controls.append(send, previewButton, hide);
      row.append(controls);

      const hasChoice = () => {
        if (directPlatforms.includes(item.id)) {
          return cfg.links.some((link) => link.platform === item.id && link.value.trim());
        }
        if (item.id === "social") {
          return cfg.links.some((link) => link.value.trim() &&
            (select.value ? link.platform === select.value : cfg.socialPlatforms.includes(link.platform)));
        }
        return !select || select.value !== "-1";
      };

      // Reuse the cue action, including its confirmation and live validation.
      // Draft previews and clocks with mutable overrides need their own controls.
      const matchesSelection = () => {
        const prepared = getPrepared?.();
        if (!prepared || prepared.config !== cfg || prepared.cue !== item.id) return false;
        if (item.id === "countdown" || screenUseLiveTimer || item.chooseMode) return false;
        const args = baseArgs();
        return (prepared.args.index ?? 0) === args.index &&
          (prepared.args.mode ?? "") === args.mode && !prepared.args.hasOverride;
      };
      const refresh = () => {
        const online = getOnline();
        const state = getState();
        const preview = getPreview();
        const previewCue = getPreviewCue();
        previewButton.disabled = !hasChoice();
        send.disabled = !online || !hasChoice();
        if (item.id === "countdown") {
          setButtonLabel(send, state?.graphics.screen?.clock ? tr("شروع دوباره", "Restart") : tr("پخش", "Take"));
        }
        const activeCue = item.kind === "logos"
          ? online && !!state?.graphics?.event && !!state?.graphics?.university
          : online && (state?.graphics[item.kind]?.cue ?? state?.graphics[item.kind]?.kind) === item.id;
        const anyLogoLive = item.kind === "logos" && online && (!!state?.graphics?.event || !!state?.graphics?.university);
        const hiddenByScene = item.kind !== "logos" && activeCue && !state.graphics[item.kind]?.full && !["event", "university"].includes(item.kind)
          && Object.values(state.graphics).some((graphic) => graphic.full);
        const onAir = activeCue && !hiddenByScene;
        row.classList.toggle("is-held", !!hiddenByScene);
        row.title = hiddenByScene ? tr("پس از خروج صفحهٔ تمام‌صفحه دیده می‌شود.", "Reveals when fullscreen slate exits.") : "";
        const pending = (previewCue === item.id || (item.kind === "logos" && preview?.graphics?.event && preview?.graphics?.university)) && !!preview &&
          Object.values(preview.graphics).some((g) => !g.end || Date.now() < g.end + g.style.exit);
        if (readyTake && pending && matchesSelection()) {
          readyTake.hidden = false;
          readyTake.disabled = send.disabled;
          readyTake.title = preview.label;
          setButtonLabel(readyTake, tr("پخش ", "Take ") + display);
          readyTake.onclick = () => {
            if (matchesSelection() && getPreview() === preview) send.click();
          };
        }
        row.classList.toggle("is-air", onAir);
        row.classList.toggle("is-preview", pending);
        hide.disabled = item.kind === "logos" ? !anyLogoLive : !activeCue;
      };
      availability.push(refresh);
      select?.addEventListener("change", () => {
        if (readyTake && getPreviewCue() === item.id) readyTake.hidden = true;
        refresh();
      });

      if (item.id === "sponsor" && item.choices.length > 1) {
        const extras = el("div", "", "action-extras");
        for (const [step, text] of [[-1, tr("حامی قبلی", "Prev Sponsor")], [1, tr("حامی بعدی", "Next Sponsor")]]) {
          const shift = button(text, () => {
            select.selectedIndex = (select.selectedIndex + step + select.options.length) % select.options.length;
            take();
          });
          extras.append(shift);
          availability.push(() => { shift.disabled = !getOnline(); });
        }
        row.append(extras);
      }

      if (item.id === "screen") {
        const timerBar = el("div", "", "action-extras screen-timer-bar");
        const timerBadge = el("span", "", "screen-timer-pill");
        const useCustomInput = el("input");
        Object.assign(useCustomInput, { type: "checkbox", checked: false });
        const useCustomLabel = el("label", "", "switch-label screen-timer-toggle");
        useCustomLabel.append(useCustomInput, el("span", tr("تنظیم با کارت شمارش", "Sync w/ Timer Card")));

        const syncScreenTimerBar = () => {
          const slate = cfg.slates[Number(select?.value)];
          const timedCapable = slate && (slate.countdown || ["soon", "interval", "break", "promo", "results-teaser"].includes(slate.mood));
          timerBar.hidden = !timedCapable;
          if (!timedCapable) return;
          const secs = slate.returnSeconds > 0 ? slate.returnSeconds : cfg.countdown.seconds;
          const fmt = (ms) => isEn()
            ? `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`
            : formatClockFa(ms);
          let text = tr("بدون تایمر", "No Timer");
          let active = "false";
          if (screenUseLiveTimer) {
            const liveTimer = countdown.state;
            if (liveTimer.mode === "target") {
              text = isTargetReady() ? tr("تایمر سفارشی · ساعت مشخص", "Custom Timer · Target Time") : tr("تایمر سفارشی · زمان نامعتبر", "Custom Timer · Invalid Time");
            } else {
              const customSecs = liveTimer.mode === "break" ? liveTimer.breakSeconds : liveTimer.seconds;
              text = `${tr("تایمر سفارشی · ", "Custom Timer · ")}${fmt(customSecs * 1000)}${liveTimer.autoHide ? tr(" · محو خودکار", " · Auto-hide") : ""}`;
            }
            active = "true";
          } else if (slate.countdown) {
            text = `${tr("شمارش ", "Timer ")}${fmt(secs * 1000)}${cfg.countdown.autoHide !== false ? tr(" · محو خودکار", " · Auto-hide") : ""}`;
            active = "true";
          }
          if (timerBadge.textContent !== text) timerBadge.textContent = text;
          if (timerBadge.dataset.active !== active) timerBadge.dataset.active = active;
        };

        syncScreenTimer = syncScreenTimerBar;
        useCustomInput.addEventListener("change", () => {
          screenUseLiveTimer = useCustomInput.checked;
          syncScreenTimerBar();
          if (getPreviewCue() === "screen") showPreview(item.kind, previewArgs(), cfg, item.id);
        });
        select.addEventListener("change", syncScreenTimerBar);
        availability.push(syncScreenTimerBar);
        timerBar.append(timerBadge, useCustomLabel);
        row.append(timerBar);
        syncScreenTimerBar();
      }

      if (item.id === "results") {
        const extras = el("div", "", "action-extras");
        const winOnlyLabel = el("label", "", "switch-label screen-timer-toggle");
        const winOnlyInput = el("input");
        Object.assign(winOnlyInput, { type: "checkbox", checked: false });
        winOnlyInput.addEventListener("change", () => {
          resultsWinnersOnly = winOnlyInput.checked;
          if (getPreviewCue() === "results") showPreview(item.kind, previewArgs(), cfg, item.id);
        });
        winOnlyLabel.append(winOnlyInput, el("span", tr("فقط برنده‌ها", "Winners Only")));
        extras.append(winOnlyLabel);
        if (item.choices.length > 1) {
          for (const [step, text] of [[-1, tr("دانشکده قبلی", "Prev")], [1, tr("دانشکده بعدی", "Next")]]) {
            const shift = button(text, () => {
              select.selectedIndex = (select.selectedIndex + step + select.options.length) % select.options.length;
              refresh();
              showPreview(item.kind, previewArgs(), cfg, item.id);
            }, "quiet");
            extras.append(shift);
          }
        }
        if (onOpenResults) {
          const editBtn = button(tr("ویرایش جدول‌ها", "Edit Tables"), () => onOpenResults(), "quiet");
          editBtn.prepend(icon("edit"));
          extras.append(editBtn);
        }
        row.append(extras);
      }

      if (item.id === "countdown") {
        const mounted = countdown.mount({
          row,
          sendBtn: send,
          cfg,
          getState,
          getOnline,
          getServerNowOffset,
        });
        availability.push(mounted.refreshAvailability);
      }

      if (featuring) spotlight.append(row);
      else if (savedActions.includes(item.id) || item.id === "social" || item.id === "segment") grid.append(row);
      else secondary.append(row);
    }
    applyCategoryFilter();
    refresh();
  }

  function refresh() {
    if (readyTake) readyTake.hidden = true;
    for (const fn of availability) fn();
  }

  return {
    build,
    refresh,
    relocalize() {
      build();
      countdown.relocalize?.();
    },
    setCategory(category = "all") {
      activeCategory = category || "all";
      applyCategoryFilter();
    },
    getCategory: () => activeCategory,
    syncScreenTimer: () => syncScreenTimer(),
  };
}

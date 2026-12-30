import { button, download, el, field, fields, fileChooser, normalizePersianSearch } from "./form-primitives.js";
import { broadcastThemes, icon } from "./studio-ui.js";

const MAX_BOARDS = 50;
const MAX_COLS = 10;
const MAX_ROWS = 100;
const KEY_RE = /^[a-zA-Z0-9_-]{1,32}$/;

function makeSafeId(prefix, existing) {
  let n = 1;
  while (n < 9999) {
    const candidate = `${prefix}-${Date.now().toString(36).slice(-4)}${n}`;
    if (!existing.has(candidate) && KEY_RE.test(candidate)) return candidate;
    n++;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cur.trim());
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  row.push(cur.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function ensureBoards(cfg) {
  if (!Array.isArray(cfg.results)) cfg.results = [];
  for (const board of cfg.results) {
    if (!Array.isArray(board.columns) || !board.columns.length) {
      board.columns = [
        { key: "rank", label: "رتبه" },
        { key: "team", label: "نام تیم / طرح" },
        { key: "members", label: "سرگروه / اعضا" },
        { key: "status", label: "وضعیت" },
      ];
    }
    if (!Array.isArray(board.rows)) board.rows = [];
    if (!board.look || typeof board.look !== "object") board.look = {};
    if (!board.theme) board.theme = "dark";
    if (!board.layout) board.layout = "auto";
    if (!board.cycleSeconds) board.cycleSeconds = 8;
    for (const r of board.rows) {
      if (!r.values || typeof r.values !== "object") r.values = {};
    }
  }
  return cfg.results;
}

function sanitizeBoard(raw, existingIds) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" && KEY_RE.test(raw.id) && !existingIds.has(raw.id)
    ? raw.id
    : makeSafeId("fac", existingIds);
  const name = String(raw.name ?? "").trim().slice(0, 200);
  if (!name) return null;
  const usedCols = new Set();
  const cols = [];
  if (Array.isArray(raw.columns)) {
    for (const c of raw.columns.slice(0, MAX_COLS)) {
      if (!c || typeof c !== "object") continue;
      const label = String(c.label ?? "").trim().slice(0, 120);
      if (!label) continue;
      const key = typeof c.key === "string" && KEY_RE.test(c.key) && !usedCols.has(c.key)
        ? c.key
        : makeSafeId("col", usedCols);
      usedCols.add(key);
      cols.push({ key, label });
    }
  }
  if (!cols.length) {
    cols.push(
      { key: "rank", label: "رتبه" },
      { key: "team", label: "نام تیم / طرح" },
      { key: "members", label: "سرگروه / اعضا" },
      { key: "status", label: "وضعیت" },
    );
  }
  const rows = [];
  if (Array.isArray(raw.rows)) {
    for (const r of raw.rows.slice(0, MAX_ROWS)) {
      if (!r || typeof r !== "object") continue;
      const values = {};
      if (r.values && typeof r.values === "object") {
        for (const col of cols) {
          values[col.key] = String(r.values[col.key] ?? "").slice(0, 300);
        }
      }
      rows.push({
        values,
        badge: String(r.badge ?? "").slice(0, 80),
        winner: Boolean(r.winner),
      });
    }
  }
  const validThemes = new Set(["dark", "light", "event", "atmosphere"]);
  const validLayouts = new Set(["auto", "podium", "cards", "table"]);
  const accent = typeof raw.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accent) ? raw.accent : "";
  const pageSizeNum = Number(raw.pageSize);
  const cycleNum = Number(raw.cycleSeconds);
  return {
    id,
    name,
    eyebrow: String(raw.eyebrow ?? "").slice(0, 200),
    subtitle: String(raw.subtitle ?? "").slice(0, 400),
    footnote: String(raw.footnote ?? "").slice(0, 500),
    theme: validThemes.has(raw.theme) ? raw.theme : "dark",
    accent,
    layout: validLayouts.has(raw.layout) ? raw.layout : "auto",
    pageSize: Number.isFinite(pageSizeNum) && pageSizeNum >= 2 && pageSizeNum <= 24 ? Math.round(pageSizeNum) : 0,
    autoCycle: Boolean(raw.autoCycle),
    cycleSeconds: Number.isFinite(cycleNum) && cycleNum >= 4 && cycleNum <= 60 ? Math.round(cycleNum) : 8,
    logo: raw.logo !== false,
    look: raw.look && typeof raw.look === "object" ? { ...raw.look } : {},
    columns: cols,
    rows,
  };
}

let selectedBoardIndex = 0;

export function makeResultsEditor(container, cfg, changed, notify, sample) {
  const en = document.documentElement.lang === "en";
  const tr = (faText, enText) => (en ? enText : faText);
  const boards = ensureBoards(cfg);
  if (selectedBoardIndex >= boards.length) selectedBoardIndex = Math.max(0, boards.length - 1);

  let pasteOpen = false;
  let colsOpen = false;
  let rowFilter = "all"; // all | winners | others
  let rowSearch = "";
  let pendingDeleteBoard = false;
  let pendingClearRows = false;

  const render = () => {
    const prevSearch = container.querySelector("#results-row-search");
    const restoreSearchFocus = prevSearch && document.activeElement === prevSearch;
    const selStart = prevSearch?.selectionStart ?? null;
    const selEnd = prevSearch?.selectionEnd ?? null;

    container.replaceChildren();
    ensureBoards(cfg);
    if (selectedBoardIndex >= boards.length) selectedBoardIndex = Math.max(0, boards.length - 1);

    const totalTeams = boards.reduce((sum, b) => sum + b.rows.length, 0);
    const totalWinners = boards.reduce((sum, b) => sum + b.rows.filter((r) => r.winner).length, 0);

    // Top bar with summary KPIs + global actions
    const topBar = el("div", "", "results-ed-topbar");
    const summaryGroup = el("div", "", "results-ed-kpis");
    summaryGroup.append(
      el("span", tr(`${boards.length} دانشکده`, `${boards.length} Faculties`), "badge"),
      el("span", tr(`${totalTeams} تیم`, `${totalTeams} Teams`), "badge"),
      el("span", tr(`★ ${totalWinners} برگزیده`, `★ ${totalWinners} Winners`), "badge badge-live"),
    );

    const topActions = el("div", "", "button-set");
    const addBoardBtn = button(tr("افزودن دانشکده / جدول", "Add Faculty / Table"), () => {
      if (boards.length >= MAX_BOARDS) {
        notify?.(tr(`حداکثر ${MAX_BOARDS} جدول مجاز است.`, `Maximum ${MAX_BOARDS} tables allowed.`), true);
        return;
      }
      const existing = new Set(boards.map((b) => b.id));
      boards.push({
        id: makeSafeId("fac", existing),
        name: tr(`دانشکده / بخش جدید ${boards.length + 1}`, `New Faculty ${boards.length + 1}`),
        eyebrow: tr("نتایج مرحلهٔ اول • بخش دانشکده‌ای", "Stage 1 Results • Faculty Round"),
        subtitle: tr("برگزیدگان راه‌یافته به مرحلهٔ نهایی", "Teams advancing to the finals"),
        footnote: "",
        theme: "dark",
        accent: "",
        layout: "auto",
        pageSize: 0,
        autoCycle: false,
        cycleSeconds: 8,
        logo: cfg?.brand?.builtInBrand === "i2p",
        look: { enter: 900, exit: 900 },
        columns: [
          { key: "rank", label: tr("رتبه", "Rank") },
          { key: "team", label: tr("نام تیم / طرح", "Team / Project") },
          { key: "members", label: tr("سرگروه / اعضا", "Members") },
          { key: "status", label: tr("وضعیت", "Status") },
        ],
        rows: [],
      });
      selectedBoardIndex = boards.length - 1;
      pendingDeleteBoard = false;
      pendingClearRows = false;
      rowFilter = "all";
      rowSearch = "";
      changed();
      render();
    }, "primary");
    addBoardBtn.prepend(icon("plus"));

    const expAllBtn = button(tr("خروجی JSON همه", "Export All JSON"), () => {
      download(boards, "raya-faculty-results.json");
    }, "quiet");

    const impAllBtn = fileChooser(tr("ورود JSON", "Import JSON"), ".json", async (file) => {
      if (file.size > 1048576) throw Error(tr("حجم فایل زیاد است.", "File is too large."));
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw Error(tr("ساختار JSON باید آرایه‌ای از جدول‌ها باشد.", "JSON must be an array of tables."));
      const existing = new Set();
      const next = [];
      for (const item of parsed.slice(0, MAX_BOARDS)) {
        const clean = sanitizeBoard(item, existing);
        if (clean) {
          existing.add(clean.id);
          next.push(clean);
        }
      }
      if (!next.length) throw Error(tr("جدول معتبری در فایل پیدا نشد.", "No valid tables found in JSON."));
      boards.splice(0, boards.length, ...next);
      selectedBoardIndex = 0;
      pendingDeleteBoard = false;
      changed();
      render();
      notify?.(tr(`${next.length} جدول وارد شد.`, `Imported ${next.length} table(s).`));
    }, notify);

    topActions.append(addBoardBtn, expAllBtn, impAllBtn);
    topBar.append(summaryGroup, topActions);
    container.append(topBar);

    if (!boards.length) {
      container.append(el("p", tr("هنوز جدولی اضافه نشده است. برای شروع روی «افزودن دانشکده / جدول» بزنید.", "No result tables yet. Click Add Faculty / Table to start."), "ws-empty"));
      return;
    }

    // Faculty selector pills with team & winner counts
    const tabs = el("div", "", "results-ed-tabs");
    tabs.setAttribute("role", "tablist");
    boards.forEach((b, idx) => {
      const wCnt = b.rows.filter((r) => r.winner).length;
      const tab = document.createElement("button");
      tab.type = "button";
      tab.role = "tab";
      tab.className = `results-ed-tab${idx === selectedBoardIndex ? " is-active" : ""}`;
      tab.setAttribute("aria-selected", String(idx === selectedBoardIndex));
      const num = el("span", String(idx + 1), "results-ed-tab-num num");
      const name = el("span", b.name || tr("بدون نام", "Untitled"), "results-ed-tab-name");
      const cnt = el("span", wCnt > 0 ? `${b.rows.length} · ★${wCnt}` : String(b.rows.length), "results-ed-tab-count num");
      tab.append(num, name, cnt);
      tab.addEventListener("click", () => {
        selectedBoardIndex = idx;
        pendingDeleteBoard = false;
        pendingClearRows = false;
        pasteOpen = false;
        rowFilter = "all";
        rowSearch = "";
        render();
      });
      tabs.append(tab);
    });
    container.append(tabs);

    // Active board editor card
    const board = boards[selectedBoardIndex];
    const winnersCount = board.rows.filter((r) => r.winner).length;
    const panel = el("div", "", "results-ed-panel");

    // Board action header
    const panelHead = el("div", "", "results-ed-panel-head");
    const panelTitleWrap = el("div", "", "results-ed-title-wrap");
    const panelTitle = el("h3", board.name || tr("جدول انتخاب‌شده", "Selected Table"));
    const panelSubBadge = el("span", tr(`${board.rows.length} تیم · ★ ${winnersCount} برگزیده`, `${board.rows.length} teams · ★ ${winnersCount} winners`), "results-ed-mini-badge");
    panelTitleWrap.append(panelTitle, panelSubBadge);

    const panelActs = el("div", "", "button-set");
    const previewBtn = button(tr("پیش‌نمایش این دانشکده", "Preview Board"), () => {
      sample?.("results", { index: selectedBoardIndex });
    }, "primary");
    previewBtn.prepend(icon("eye"));

    const previewWinBtn = button(tr("پیش‌نمایش فقط برنده‌ها", "Preview Winners"), () => {
      if (!board.rows.some((r) => r.winner)) {
        notify?.(tr("ابتدا حداقل یک تیم را با ★ برنده کنید.", "Mark at least one team with ★ as winner first."), true);
        return;
      }
      sample?.("results", { index: selectedBoardIndex, mode: "winners" });
    });

    const movePrev = button("←", () => {
      if (selectedBoardIndex <= 0) return;
      [boards[selectedBoardIndex - 1], boards[selectedBoardIndex]] = [boards[selectedBoardIndex], boards[selectedBoardIndex - 1]];
      selectedBoardIndex--;
      changed();
      render();
    }, "quiet icon-mini");
    movePrev.title = tr("جابه‌جایی دانشکده", "Move table earlier");
    movePrev.disabled = selectedBoardIndex === 0;

    const moveNext = button("→", () => {
      if (selectedBoardIndex >= boards.length - 1) return;
      [boards[selectedBoardIndex + 1], boards[selectedBoardIndex]] = [boards[selectedBoardIndex], boards[selectedBoardIndex + 1]];
      selectedBoardIndex++;
      changed();
      render();
    }, "quiet icon-mini");
    moveNext.title = tr("جابه‌جایی دانشکده", "Move table later");
    moveNext.disabled = selectedBoardIndex >= boards.length - 1;

    const dupBtn = button(tr("کپی", "Duplicate"), () => {
      if (boards.length >= MAX_BOARDS) return;
      const existing = new Set(boards.map((b) => b.id));
      const clone = JSON.parse(JSON.stringify(board));
      clone.id = makeSafeId("fac", existing);
      clone.name = `${board.name} (${tr("کپی", "Copy")})`.slice(0, 200);
      boards.splice(selectedBoardIndex + 1, 0, clone);
      selectedBoardIndex++;
      changed();
      render();
    }, "quiet");

    const delBtn = button(
      pendingDeleteBoard ? tr("تأیید حذف", "Confirm Delete") : tr("حذف جدول", "Delete"),
      () => {
        if (!pendingDeleteBoard) {
          pendingDeleteBoard = true;
          render();
          return;
        }
        boards.splice(selectedBoardIndex, 1);
        pendingDeleteBoard = false;
        selectedBoardIndex = Math.max(0, selectedBoardIndex - 1);
        changed();
        render();
      },
      "danger",
    );

    panelActs.append(previewBtn, previewWinBtn, movePrev, moveNext, dupBtn, delBtn);
    panelHead.append(panelTitleWrap, panelActs);
    panel.append(panelHead);

    // Visual Layout Mode & Theme Bar (super intuitive!)
    const styleBar = el("div", "", "results-ed-stylebar");
    const layoutDefs = [
      ["auto", tr("خودکار هوشمند", "Auto Smart")],
      ["podium", tr("پودیوم + لیست", "Podium + List")],
      ["cards", tr("کارت‌های زنده", "Live Cards")],
      ["table", tr("جدول پخش", "Glass Table")],
    ];
    const layoutGroup = el("div", "", "results-ed-segmented");
    layoutGroup.append(el("span", tr("سبک نمایش روی آنتن:", "Display Style:"), "results-ed-lbl"));
    for (const [id, lbl] of layoutDefs) {
      const b = button(lbl, () => {
        board.layout = id;
        changed();
        render();
      }, `results-ed-seg${(board.layout || "auto") === id ? " is-active" : ""}`);
      b.setAttribute("aria-pressed", String((board.layout || "auto") === id));
      layoutGroup.append(b);
    }

    const applyAllBtn = button(tr("اعمال تم و چیدمان به همهٔ دانشکده‌ها", "Apply Style to All Faculties"), () => {
      for (const other of boards) {
        if (other === board) continue;
        other.theme = board.theme;
        other.accent = board.accent;
        other.layout = board.layout;
        other.pageSize = board.pageSize;
        other.autoCycle = board.autoCycle;
        other.cycleSeconds = board.cycleSeconds;
        other.logo = board.logo;
        other.eyebrow = board.eyebrow;
      }
      changed();
      notify?.(tr(`ظاهر و چیدمان به همهٔ ${boards.length} دانشکده اعمال شد.`, `Applied style across all ${boards.length} boards.`));
    }, "quiet");
    styleBar.append(layoutGroup, applyAllBtn);
    panel.append(styleBar);

    // Compact metadata + pagination fields
    const themeChoices = Object.fromEntries(
      Object.entries(broadcastThemes).map(([id, theme]) => [id, en ? (theme.labelEn || theme.label) : theme.label]),
    );
    const nameField = field(tr("نام دانشکده / عنوان جدول", "Faculty / Table Title"), board, "name", { dir: "auto" }, () => {
      panelTitle.textContent = board.name;
      const activeTabName = tabs.children[selectedBoardIndex]?.querySelector(".results-ed-tab-name");
      if (activeTabName) activeTabName.textContent = board.name || tr("بدون نام", "Untitled");
      changed();
    });

    const accentField = el("div", "", "field");
    accentField.append(el("span", tr("رنگ تأکید (اختیاری)", "Accent Color (Optional)")));
    const accentRow = el("div", "", "results-ed-accent-row");
    const accentInp = document.createElement("input");
    accentInp.type = "color";
    accentInp.value = board.accent || "#f0a868";
    accentInp.addEventListener("input", () => {
      board.accent = accentInp.value;
      changed();
    });
    accentRow.append(accentInp, button(tr("رنگ تم", "Default"), () => {
      board.accent = "";
      changed();
    }, "text-btn"));
    accentField.append(accentRow);

    const pageSizeProxy = {
      get size() { return String(board.pageSize || 0); },
      set size(v) { board.pageSize = Number(v) || 0; },
    };
    const pageSizeField = field(tr("تعداد تیم در هر صفحه", "Teams per Page"), pageSizeProxy, "size", {
      choices: {
        "0": tr("خودکار", "Auto"),
        "4": "4", "6": "6", "7": "7", "8": "8", "9": "9", "10": "10", "12": "12", "16": "16",
      },
    }, changed);

    const cycleProxy = {
      get seconds() { return board.cycleSeconds || 8; },
      set seconds(v) { board.cycleSeconds = Math.min(60, Math.max(4, Number(v) || 8)); },
    };

    const metaDetails = document.createElement("details");
    metaDetails.className = "results-ed-meta-details";
    metaDetails.open = true;
    metaDetails.append(el("summary", tr("تنظیمات عنوان، تم، لوگو و صفحه‌بندی خودکار", "Title, Theme, Logos & Auto-Pagination")));
    metaDetails.append(fields(
      nameField,
      field(tr("برچسب بالای عنوان", "Eyebrow Label"), board, "eyebrow", { dir: "auto" }, changed),
      field(tr("زیرعنوان", "Subtitle"), board, "subtitle", { dir: "auto" }, changed),
      field(tr("پاورقی / یادداشت پایین", "Footnote"), board, "footnote", { dir: "auto" }, changed),
      field(tr("تم صحنه", "Scene Theme"), board, "theme", { choices: themeChoices }, changed),
      accentField,
      pageSizeField,
      field(tr("زمان چرخش هر صفحه (ثانیه)", "Page Cycle (sec)"), cycleProxy, "seconds", { type: "number", min: 4, max: 60 }, changed),
      field(tr("چرخش خودکار بین صفحات (برای تیم‌های زیاد)", "Auto-Cycle Pages"), board, "autoCycle", { type: "checkbox" }, changed),
      field(tr("نمایش لوگوهای برنامه", "Show Program Logos"), board, "logo", { type: "checkbox" }, changed),
    ));
    panel.append(metaDetails);

    // Quick-Add Team Bar (Super fast data entry — press Enter!)
    const quickAdd = el("div", "", "results-ed-quickadd");
    const qaHead = el("div", "", "results-ed-subhead");
    qaHead.append(el("h4", tr("افزودن سریع تیم / برنده", "Quick Add Team / Winner")));
    const qaInputs = {};
    const qaRow = el("div", "", "results-ed-qa-row");
    board.columns.forEach((col, ci) => {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.dir = "auto";
      inp.maxLength = 300;
      inp.placeholder = col.label;
      if (ci === 0 && (col.key === "rank" || col.key === "no")) {
        inp.value = String(board.rows.length + 1);
        inp.className = "qa-rank";
      }
      qaInputs[col.key] = inp;
      qaRow.append(inp);
    });
    const qaBadge = document.createElement("input");
    qaBadge.type = "text";
    qaBadge.dir = "auto";
    qaBadge.maxLength = 80;
    qaBadge.placeholder = tr("نشان (اختیاری)", "Badge");
    qaBadge.className = "qa-badge";

    let qaWinner = false;
    const qaStar = button("☆", () => {
      qaWinner = !qaWinner;
      qaStar.textContent = qaWinner ? "★" : "☆";
      qaStar.classList.toggle("is-on", qaWinner);
      qaStar.setAttribute("aria-pressed", String(qaWinner));
    }, "icon-mini results-star-btn");
    qaStar.title = tr("علامت‌گذاری به‌عنوان برنده", "Mark as winner");

    const submitQuickAdd = () => {
      if (board.rows.length >= MAX_ROWS) {
        notify?.(tr(`حداکثر ${MAX_ROWS} تیم مجاز است.`, `Maximum ${MAX_ROWS} rows allowed.`), true);
        return;
      }
      const values = {};
      let hasText = false;
      for (const col of board.columns) {
        const val = qaInputs[col.key].value.trim();
        values[col.key] = val;
        if (val && col.key !== "rank") hasText = true;
      }
      if (!hasText) {
        const focusTarget = qaInputs[board.columns[1]?.key] || qaInputs[board.columns[0]?.key];
        focusTarget?.focus();
        notify?.(tr("حداقل نام تیم یا طرح را وارد کنید.", "Enter at least a team/project name."), true);
        return;
      }
      board.rows.push({ values, badge: qaBadge.value.trim(), winner: qaWinner });
      changed();
      render();
      const nextTeamInp = container.querySelector(".results-ed-qa-row input:nth-child(2)");
      nextTeamInp?.focus();
    };
    const qaBtn = button(tr("افزودن", "Add"), submitQuickAdd, "primary");
    qaBtn.prepend(icon("plus"));
    [...Object.values(qaInputs), qaBadge].forEach((inp) => {
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); submitQuickAdd(); }
      });
    });
    qaRow.append(qaBadge, qaStar, qaBtn);
    quickAdd.append(qaHead, qaRow);
    panel.append(quickAdd);

    // Collapsible columns customization
    const colsDetails = document.createElement("details");
    colsDetails.className = "results-ed-meta-details";
    colsDetails.open = colsOpen;
    colsDetails.addEventListener("toggle", () => { colsOpen = colsDetails.open; });
    colsDetails.append(el("summary", tr(`ساختار ستون‌ها (${board.columns.length} ستون — قابل افزودن و تغییر نام)`, `Columns (${board.columns.length} — Add / Rename / Reorder)`)));
    const colsList = el("div", "", "results-ed-cols");
    board.columns.forEach((col, ci) => {
      const chip = el("div", "", "results-ed-col-chip");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = col.label;
      inp.maxLength = 120;
      inp.dir = "auto";
      inp.addEventListener("input", () => {
        col.label = inp.value;
        const th = tableWrap.querySelector(`th[data-col-idx="${ci}"]`);
        if (th) th.textContent = inp.value || col.key;
        if (qaInputs[col.key]) qaInputs[col.key].placeholder = inp.value || col.key;
        changed();
      });
      const lBtn = button("←", () => {
        if (ci <= 0) return;
        [board.columns[ci - 1], board.columns[ci]] = [board.columns[ci], board.columns[ci - 1]];
        changed();
        render();
      }, "icon-mini");
      lBtn.disabled = ci === 0;
      const rBtn = button("→", () => {
        if (ci >= board.columns.length - 1) return;
        [board.columns[ci + 1], board.columns[ci]] = [board.columns[ci], board.columns[ci + 1]];
        changed();
        render();
      }, "icon-mini");
      rBtn.disabled = ci >= board.columns.length - 1;
      const xBtn = button("×", () => {
        if (board.columns.length <= 1) return;
        const removedKey = col.key;
        board.columns.splice(ci, 1);
        for (const r of board.rows) delete r.values[removedKey];
        changed();
        render();
      }, "icon-mini danger");
      xBtn.disabled = board.columns.length <= 1;
      chip.append(inp, lBtn, rBtn, xBtn);
      colsList.append(chip);
    });
    const addColBtn = button(tr("افزودن ستون", "Add Column"), () => {
      if (board.columns.length >= MAX_COLS) {
        notify?.(tr(`حداکثر ${MAX_COLS} ستون مجاز است.`, `Maximum ${MAX_COLS} columns allowed.`), true);
        return;
      }
      const used = new Set(board.columns.map((c) => c.key));
      const key = makeSafeId("col", used);
      board.columns.push({ key, label: tr("امتیاز", "Score") });
      for (const r of board.rows) r.values[key] = "";
      colsOpen = true;
      changed();
      render();
    }, "quiet");
    addColBtn.prepend(icon("plus"));
    colsDetails.append(colsList, addColBtn);
    panel.append(colsDetails);

    // Rows section toolbar: filter pills + search + bulk winner helpers + Excel/CSV
    const rowsSection = el("div", "", "results-ed-subsec");
    const rowsHead = el("div", "", "results-ed-subhead");
    const filterBar = el("div", "", "results-ed-filterbar");
    const addFilterPill = (id, label) => {
      const b = button(label, () => {
        rowFilter = id;
        render();
      }, `results-ed-seg${rowFilter === id ? " is-active" : ""}`);
      b.setAttribute("aria-pressed", String(rowFilter === id));
      filterBar.append(b);
    };
    addFilterPill("all", tr(`همه (${board.rows.length})`, `All (${board.rows.length})`));
    addFilterPill("winners", tr(`★ برنده‌ها (${winnersCount})`, `★ Winners (${winnersCount})`));
    addFilterPill("others", tr(`سایر (${board.rows.length - winnersCount})`, `Others (${board.rows.length - winnersCount})`));

    const searchInp = document.createElement("input");
    searchInp.id = "results-row-search";
    searchInp.type = "search";
    searchInp.className = "ws-search results-row-search";
    searchInp.value = rowSearch;
    searchInp.placeholder = tr("جست‌وجوی تیم یا دانشجو…", "Search team or member…");
    searchInp.addEventListener("input", () => {
      rowSearch = searchInp.value;
      render();
    });
    filterBar.append(searchInp);

    const rowBtns = el("div", "", "button-set");
    const top3Btn = button(tr("۳ تیم اول برنده", "Top 3 Winners"), () => {
      board.rows.forEach((r, i) => {
        r.winner = i < 3;
        if (i < 3 && !r.badge) {
          r.badge = [tr("برگزیده اول", "1st"), tr("برگزیده دوم", "2nd"), tr("برگزیده سوم", "3rd")][i];
        }
      });
      changed();
      render();
    }, "quiet");
    const allWinBtn = button(tr("همه برنده", "All Winners"), () => {
      board.rows.forEach((r) => { r.winner = true; });
      changed();
      render();
    }, "quiet");
    const noWinBtn = button(tr("لغو برنده‌ها", "Clear Winners"), () => {
      board.rows.forEach((r) => { r.winner = false; });
      changed();
      render();
    }, "quiet");
    const pasteToggleBtn = button(tr("چسباندن از اکسل", "Paste Excel"), () => {
      pasteOpen = !pasteOpen;
      render();
    }, pasteOpen ? "" : "quiet");
    const expCsvBtn = button(tr("CSV خروجی", "Export CSV"), () => {
      const headerLine = [...board.columns.map((c) => csvEscape(c.label)), csvEscape("badge"), csvEscape("winner")].join(",");
      const lines = board.rows.map((r) => [
        ...board.columns.map((c) => csvEscape(r.values[c.key] ?? "")),
        csvEscape(r.badge ?? ""),
        r.winner ? "1" : "0",
      ].join(","));
      const blob = new Blob(["\uFEFF" + [headerLine, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${board.id}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "quiet");
    const impCsvBtn = fileChooser(tr("CSV ورود", "Import CSV"), ".csv,.tsv,.txt", async (file) => {
      const text = (await file.text()).replace(/^\uFEFF/, "");
      const delim = text.includes("\t") ? "\t" : ",";
      const parsed = parseDelimited(text, delim);
      if (!parsed.length) throw Error(tr("فایل خالی است.", "File is empty."));
      const firstLow = parsed[0].map((s) => s.toLowerCase());
      const looksLikeHeader = firstLow.includes("badge") || firstLow.includes("winner") ||
        board.columns.some((c) => parsed[0][0] === c.label || parsed[0][1] === c.label);
      const dataRows = looksLikeHeader ? parsed.slice(1) : parsed;
      const imported = dataRows.slice(0, MAX_ROWS).map((colsArr) => {
        const values = {};
        board.columns.forEach((col, i) => { values[col.key] = String(colsArr[i] ?? "").slice(0, 300); });
        const badge = String(colsArr[board.columns.length] ?? "").slice(0, 80);
        const wRaw = String(colsArr[board.columns.length + 1] ?? "").toLowerCase();
        const winner = wRaw === "1" || wRaw === "true" || wRaw === "yes" || wRaw === "بله";
        return { values, badge, winner };
      });
      board.rows.splice(0, board.rows.length, ...imported);
      changed();
      render();
      notify?.(tr(`${imported.length} ردیف وارد شد.`, `Imported ${imported.length} row(s).`));
    }, notify);

    const clearRowsBtn = button(
      pendingClearRows ? tr("تأیید پاک‌سازی", "Confirm Clear") : tr("پاک‌کردن همه", "Clear All"),
      () => {
        if (!board.rows.length) return;
        if (!pendingClearRows) {
          pendingClearRows = true;
          render();
          return;
        }
        board.rows.splice(0, board.rows.length);
        pendingClearRows = false;
        changed();
        render();
      },
      "danger",
    );
    clearRowsBtn.disabled = board.rows.length === 0;

    rowBtns.append(top3Btn, allWinBtn, noWinBtn, pasteToggleBtn, expCsvBtn, impCsvBtn, clearRowsBtn);
    rowsHead.append(filterBar, rowBtns);
    rowsSection.append(rowsHead);

    // Optional Excel / TSV paste drawer
    if (pasteOpen) {
      const box = el("div", "", "results-ed-paste");
      box.append(el("p", tr(
        `سطرها را مستقیم از Excel یا Google Sheets کپی کنید و اینجا بچسبانید. ترتیب ستون‌ها: ${board.columns.map((c) => c.label).join(" | ")}`,
        `Paste tab- or comma-separated rows matching columns: ${board.columns.map((c) => c.label).join(" | ")}`,
      ), "ws-hint"));
      const ta = el("textarea");
      ta.rows = 4;
      ta.dir = "auto";
      ta.placeholder = board.columns.map((c) => c.label).join("\t");
      const replaceWrap = el("label", "", "switch-label");
      const replaceChk = el("input");
      replaceChk.type = "checkbox";
      replaceChk.checked = true;
      replaceWrap.append(replaceChk, el("span", tr("جایگزینی ردیف‌های فعلی", "Replace existing rows")));
      const applyPaste = button(tr("درج ردیف‌ها", "Apply Pasted Rows"), () => {
        const text = ta.value.replace(/^\uFEFF/, "").trim();
        if (!text) return;
        const delim = text.includes("\t") ? "\t" : ",";
        const parsed = parseDelimited(text, delim);
        const newRows = parsed.slice(0, MAX_ROWS).map((cells) => {
          const values = {};
          board.columns.forEach((col, i) => { values[col.key] = String(cells[i] ?? "").slice(0, 300); });
          return {
            values,
            badge: String(cells[board.columns.length] ?? "").slice(0, 80),
            winner: ["1", "true", "yes", "بله"].includes(String(cells[board.columns.length + 1] ?? "").toLowerCase()),
          };
        });
        if (replaceChk.checked) board.rows.splice(0, board.rows.length, ...newRows);
        else board.rows.splice(board.rows.length, 0, ...newRows.slice(0, Math.max(0, MAX_ROWS - board.rows.length)));
        pasteOpen = false;
        changed();
        render();
        notify?.(tr(`${newRows.length} ردیف درج شد.`, `Added ${newRows.length} row(s).`));
      }, "primary");
      const pActs = el("div", "", "button-set");
      pActs.append(replaceWrap, applyPaste);
      box.append(ta, pActs);
      rowsSection.append(box);
    }

    // Filtered editable rows grid
    const needle = normalizePersianSearch(rowSearch.trim());
    const visibleEntries = board.rows
      .map((row, ri) => ({ row, ri }))
      .filter(({ row }) => {
        if (rowFilter === "winners" && !row.winner) return false;
        if (rowFilter === "others" && row.winner) return false;
        if (!needle) return true;
        const hay = normalizePersianSearch(`${Object.values(row.values || {}).join(" ")} ${row.badge || ""}`);
        return hay.includes(needle);
      });

    const tableWrap = el("div", "", "results-ed-table-wrap");
    if (!visibleEntries.length) {
      tableWrap.append(el("p", tr("ردیفی با این فیلتر پیدا نشد.", "No matching rows."), "ws-empty"));
    } else {
      const table = document.createElement("table");
      table.className = "results-ed-table";
      const thead = document.createElement("thead");
      const htr = document.createElement("tr");
      htr.append(el("th", "★"));
      board.columns.forEach((col, ci) => {
        const th = el("th", col.label);
        th.dataset.colIdx = String(ci);
        htr.append(th);
      });
      htr.append(el("th", tr("نشان", "Badge")), el("th", tr("ابزار", "Actions")));
      thead.append(htr);

      const tbody = document.createElement("tbody");
      visibleEntries.forEach(({ row, ri }) => {
        const trEl = document.createElement("tr");
        if (row.winner) trEl.classList.add("is-winner");

        const starTd = document.createElement("td");
        const starBtn = button(row.winner ? "★" : "☆", () => {
          row.winner = !row.winner;
          changed();
          render();
        }, `icon-mini results-star-btn${row.winner ? " is-on" : ""}`);
        starBtn.title = tr("انتخاب / لغو برنده (چندبرنده‌ای)", "Toggle winner (multi-winner)");
        starBtn.setAttribute("aria-pressed", String(row.winner));
        starTd.append(starBtn);
        trEl.append(starTd);

        for (const col of board.columns) {
          const td = document.createElement("td");
          const inp = document.createElement("input");
          inp.type = "text";
          inp.dir = "auto";
          inp.maxLength = 300;
          inp.value = row.values[col.key] ?? "";
          inp.addEventListener("input", () => {
            row.values[col.key] = inp.value;
            changed();
          });
          td.append(inp);
          trEl.append(td);
        }

        const badgeTd = document.createElement("td");
        const badgeInp = document.createElement("input");
        badgeInp.type = "text";
        badgeInp.dir = "auto";
        badgeInp.maxLength = 80;
        badgeInp.placeholder = tr("مثلاً: برگزیده", "e.g. Winner");
        badgeInp.value = row.badge ?? "";
        badgeInp.addEventListener("input", () => {
          row.badge = badgeInp.value;
          changed();
        });
        badgeTd.append(badgeInp);
        trEl.append(badgeTd);

        const actTd = document.createElement("td");
        actTd.className = "results-ed-row-acts";
        const up = button("↑", () => {
          if (ri <= 0) return;
          [board.rows[ri - 1], board.rows[ri]] = [board.rows[ri], board.rows[ri - 1]];
          changed();
          render();
        }, "icon-mini");
        up.disabled = ri === 0;
        const dn = button("↓", () => {
          if (ri >= board.rows.length - 1) return;
          [board.rows[ri + 1], board.rows[ri]] = [board.rows[ri], board.rows[ri + 1]];
          changed();
          render();
        }, "icon-mini");
        dn.disabled = ri >= board.rows.length - 1;
        const dup = button("+", () => {
          if (board.rows.length >= MAX_ROWS) return;
          board.rows.splice(ri + 1, 0, { values: { ...row.values }, badge: row.badge, winner: row.winner });
          changed();
          render();
        }, "icon-mini");
        dup.title = tr("کپی ردیف", "Duplicate row");
        const del = button("×", () => {
          board.rows.splice(ri, 1);
          changed();
          render();
        }, "icon-mini danger");
        del.title = tr("حذف ردیف", "Delete row");
        actTd.append(up, dn, dup, del);
        trEl.append(actTd);

        tbody.append(trEl);
      });
      table.append(thead, tbody);
      tableWrap.append(table);
    }
    rowsSection.append(tableWrap);
    panel.append(rowsSection);
    container.append(panel);

    if (restoreSearchFocus) {
      const nextSearch = container.querySelector("#results-row-search");
      if (nextSearch) {
        nextSearch.focus({ preventScroll: true });
        if (selStart !== null && selEnd !== null) nextSearch.setSelectionRange(selStart, selEnd);
      }
    }
  };

  render();
}

const panel = document.createElement("dialog");
panel.id = "tablet10";
panel.dir = "rtl";
panel.innerHTML = `
<header><strong>تله‌پرامپتر مجری</strong><span id="tablet-status"></span><button id="tablet-close">بستن</button></header>
<div class="tablet-layout">
  <section>
    <label for="tablet-text">متن مجری</label>
    <textarea id="tablet-text" rows="7" maxlength="12000" placeholder="متن را بنویسید یا اینجا بچسبانید…"></textarea>
    <div><button id="tablet-send" class="primary">ارسال متن</button><button id="tablet-reset">بازگشت به متن اجرا</button></div>
    <small>با اجرای آیتم یا اسلاید بعدی، متن آن جایگزین می‌شود.</small>
    <label for="tablet-message">پیام خصوصی کارگردان</label>
    <div><input id="tablet-message" maxlength="160" placeholder="پیام فوری"><button id="tablet-note">ارسال</button></div>
    <div id="tablet-presets"></div>
    <small id="tablet-result" role="status"></small>
  </section>
  <aside>
    <strong>اتصال تبلت</strong>
    <small>تبلت و رایانه را به یک شبکهٔ خصوصی مطمئن وصل کنید. ارتباط محلی HTTP است. هر کس لینک را داشته باشد متن و پیام‌ها را می‌بیند.</small>
    <select aria-label="شبکهٔ محلی" id="tablet-network" dir="ltr"></select>
    <button id="tablet-pair" class="primary">ساخت کد اتصال</button>
    <div id="tablet-code" hidden>
      <img width="180" height="180" alt="کد اتصال تبلت مجری">
      <small>کد را با دوربین تبلت اسکن کنید.</small>
      <input id="tablet-link" readonly dir="ltr" aria-label="لینک خصوصی تبلت">
      <div><button id="tablet-copy">کپی لینک</button><button id="tablet-stop">قطع اتصال</button></div>
    </div>
    <details><summary>مانیتور همین رایانه</summary><input id="tablet-local" dir="ltr" readonly aria-label="آدرس محلی"></details>
  </aside>
</div>`;
document.body.append(panel);
const get = id => panel.querySelector("#tablet-" + id);
const local = document.querySelector('meta[name="raya-server-url"]')?.content || location.origin;
get("local").value = new URL("/prompt", local).href;
get("local").onclick = get("link").onclick = event => event.target.select();

let project, timer, busy = false, generation = 0;
const drafts = new Map();
const report = message => get("result").textContent = message;
function render(state) {
  const net = get("network");
  const ip = net.value;
  const signature = JSON.stringify(state.networks);
  if (net.dataset.signature !== signature) {
    net.dataset.signature = signature;
    net.replaceChildren(...state.networks.map(n => new Option(n.name + " · " + n.ip, n.ip)));
    if (state.networks.some(n => n.ip === ip)) net.value = ip;
  }
  net.hidden = !!state.link || !net.options.length;
  get("pair").hidden = !!state.link;
  get("pair").disabled = !net.options.length;
  get("pair").textContent = net.options.length ? "ساخت کد اتصال" : "شبکهٔ خصوصی پیدا نشد";
  get("code").hidden = !state.link;
  if (get("link").value !== (state.link || "")) {
    const qr = get("code").querySelector("img");
    get("link").value = state.link || "";
    if (state.link) qr.src = "/api/qr?target=" + encodeURIComponent(state.link);
    else qr.removeAttribute("src");
  }
  get("status").textContent = state.link
    ? state.viewers ? state.viewers + " نمایشگر شبکه متصل" : "منتظر تبلت"
    : "شبکه خاموش";
}

async function request(action, fields = {}, success = "") {
  if (busy || (action && !project)) {
    if (action) report("در انتظار پاسخ رایا…");
    return;
  }
  if (action) busy = true;
  const ticket = ++generation;
  try {
    const options = action ? {
      method:"POST", headers:{"X-RAYA-Control":"1","Content-Type":"application/json"},
      body:JSON.stringify({action, project, ...fields})
    } : {cache:"no-store"};
    const response = await fetch("/api/tablet", options);
    if (!response.ok) throw new Error(await response.text());
    const state = await response.json();
    if (!panel.open || ticket !== generation) return;
    if (project && state.project !== project) { panel.close(); return; }
    if (!project) {
      project = state.project;
      get("text").value = drafts.get(project) ?? state.prompt.notes;
    }
    if (!drafts.has(project) && document.activeElement !== get("text") && get("text").value !== state.prompt.notes) {
      get("text").value = state.prompt.notes;
    }
    render(state);
    if (success) report(success);
  } catch (error) {
    if (ticket === generation) report(error.message || "اتصال به رایا برقرار نشد.");
  } finally {
    if (action) busy = false;
  }
}

function note(message) {
  request("send", {message}, message ? "پیام ثبت شد • " + message : "پیام پاک شد.");
}
for (const label of ["ادامه بده", "۳۰ ثانیه", "جمع‌بندی کن", "آمادهٔ میان‌برنامه", "پاک کردن پیام"]) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = () => note(label === "پاک کردن پیام" ? "" : label);
  get("presets").append(button);
}
get("pair").onclick = () => request("start", {ip:get("network").value});
get("stop").onclick = () => request("stop", {}, "اتصال بسته شد. برای اتصال دوباره کد جدید بسازید.");
get("send").onclick = () => {
  const script = get("text").value.trim();
  if (!script) return report("ابتدا متن مجری را بنویسید.");
  request("send", {script}, "متن مجری ثبت شد.");
};
get("text").oninput = () => { if (project) drafts.set(project, get("text").value); };
get("reset").onclick = () => request("send", {script:""}, "متن اجرای جاری فعال شد.");
get("note").onclick = () => {
  const message = get("message").value.trim();
  if (message) note(message);
};
get("message").onkeydown = event => { if (event.key === "Enter") get("note").click(); };
get("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(get("link").value);
    report("لینک خصوصی کپی شد.");
  } catch {
    get("link").select();
    report("برای کپی Ctrl+C بزنید.");
  }
};
get("close").onclick = () => panel.close();
panel.onclose = () => {
  ++generation;
  clearInterval(timer);
  project = "";
  get("text").value = get("message").value = "";
  get("code").hidden = true;
};
window.openTablet = () => {
  if (panel.open) return;
  report("");
  get("status").textContent = "در حال اتصال";
  panel.showModal();
  request();
  timer = setInterval(() => request(), 2000);
};

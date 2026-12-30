const $ = id => document.getElementById(id);
let due = 0, offset = 0, scale = 1, moving = false, position = 0;

function update({prompt, now}) {
  offset = now - Date.now();
  const script = prompt.notes || prompt.label;
  if (due !== prompt.until || script !== $("script").textContent) {
    position = 0;
    $("script").textContent = script;
    $("script").scrollTop = 0;
  }
  due = prompt.until;
  $("label").textContent = prompt.label || "در انتظار برنامه";
  $("next").textContent = prompt.next ? "بعدی • " + prompt.next : "";
  $("director").textContent = prompt.director;
}

function disconnected(message = "ارتباط قطع شد • تلاش برای اتصال") {
  due = position = 0;
  $("label").textContent = "رایا";
  $("next").textContent = $("script").textContent = "";
  $("director").textContent = message;
}

// A token in the URL fragment stays out of HTTP request paths and referrers.
// Only the read-only tablet listener serves this stream.
async function tablet(token) {
  const controller = new AbortController();
  let deadline;
  function heartbeat() {
    clearTimeout(deadline);
    deadline = setTimeout(() => controller.abort(), 15000);
  }
  try {
    heartbeat();
    const res = await fetch("/feed", {
      headers: {Authorization:"Bearer " + token},
      signal: controller.signal, cache:"no-store"
    });
    if (res.status === 403) return disconnected("لینک منقضی شده است. کد جدید را اسکن کنید.");
    if (!res.ok) throw new Error();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      heartbeat();
      buffer += decoder.decode(value, {stream:true});
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) if (line) update(JSON.parse(line));
    }
  } catch {
    controller.abort();
  } finally {
    clearTimeout(deadline);
  }
  disconnected();
  setTimeout(() => tablet(token), 1700);
}
if (location.hash) {
  tablet(location.hash.slice(1));
} else if (location.hostname === "127.0.0.1" || location.hostname === "localhost" || location.hostname === "[::1]") {
  import("./transport.js").then(({connect}) => connect("prompt", update, online => {
    if (!online) disconnected();
  }));
} else {
  disconnected("کد اتصال را از رایا اسکن کنید.");
}

setInterval(() => {
  const t = Math.max(0, Math.ceil((due-Date.now()-offset)/1000));
  $("time").textContent = due ? [Math.floor(t/60), t%60].map(n => String(n).padStart(2,"0")).join(":") : "";
  $("time").style.color = t <= 10 ? "#ff8394" : "";
  if (moving && (!due || t)) {
    const area = $("script");
    const limit = area.scrollHeight - area.clientHeight;
    const step = due ? Math.max(0, limit-position)/(t*5) : 5*scale;
    position = Math.min(limit, position+step);
    area.scrollTop = position;
  }
}, 200);

function zoom(v) {
  scale = Math.max(.65, Math.min(2.5, scale+v));
  $("script").style.fontSize = scale + "em";
}
$("bigger").onclick = () => zoom(.1);
$("smaller").onclick = () => zoom(-.1);
$("scroll").onclick = () => {
  moving = !moving;
  position = $("script").scrollTop;
  $("scroll").textContent = moving ? "مکث" : "حرکت";
};
$("full").hidden = !document.fullscreenEnabled;
$("full").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

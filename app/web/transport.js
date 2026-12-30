function defaultWSUrl(role) {
  const meta = document.querySelector?.('meta[name="raya-server-url"]');
  const raw = meta?.content?.trim();
  if (raw && /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(raw)) {
    const wsBase = raw.replace(/\/+$/, "").replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    return `${wsBase}/ws?role=${role}`;
  }
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/ws?role=${role}`;
}

export function connect(role, onState, onConnection, onError = () => {}, onAck = () => {}, explicitWsUrl = "") {
  let socket;
  let boot = "";
  let backoff = 250;
  let ready = false;
  const pending = new Map();

  function open() {
    const url = explicitWsUrl || defaultWSUrl(role);
    socket = new WebSocket(url);
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === "state") {
        if (!ready) {
          if (boot && boot !== message.boot && pending.size) {
            pending.clear();
            onError("سرور دوباره راه‌اندازی شد. فرمان‌های تأییدنشده لغو شدند.");
          }
          boot = message.boot || boot;
          ready = true;
          backoff = 250;
          onConnection(true);
          for (const [id,command] of pending) {
            const op=JSON.parse(command);
            if(["present","run","show","ceremony","message","caption"].includes(op.action)){
              pending.delete(id);
              onError("پس از اتصال مجدد وضعیت پخش را بررسی کنید.");
            }else socket.send(command);
          }
        } else if (message.boot) {
          boot = message.boot;
        }
        onState(message);
      }
      if (message.type === "ack") {
        pending.delete(message.id);
        if (!message.ok) onError(message.error);
        onAck(message);
      }
    });
    socket.addEventListener("close", () => {
      ready = false;
      onConnection(false);
      window.setTimeout(open, backoff);
      backoff = Math.min(2500, backoff * 1.65);
    });
  }

  open();
  return {
    send(action, fields = {}) {
      if (!ready || socket.readyState !== WebSocket.OPEN) {
        onError("اتصال پنل برقرار نیست.");
        return false;
      }
      const id = crypto.randomUUID();
      const payload = { ...fields, action, id, ...(boot ? { boot } : {}) };
      const command = JSON.stringify(payload);
      pending.set(id, command);
      socket.send(command);
      return id;
    },
  };
}

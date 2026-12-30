import {presentationOutput} from "./stage.js";
import { renderer } from "./graphics.js";
import {paintCaption} from "./caption-view.js";
import { mix } from "./mix.js";
import { connect } from "./transport.js";

const render = renderer(document.querySelector("#stage"));
let sourceVisible = true;
const syncAmbient = () => document.body.classList.toggle("inactive-source", document.hidden || !sourceVisible);
document.addEventListener("visibilitychange", syncAmbient);
window.addEventListener("obsSourceVisibleChanged", ({ detail }) => {
  sourceVisible = detail?.visible !== false;
  syncAmbient();
});
syncAmbient();
if (location.pathname === "/preview") {
  const params = new URLSearchParams(location.search);
  const initialOptions = {};
  if (params.get("mode") === "confidence") {
    initialOptions.background = "black";
    initialOptions.guides = false;
    initialOptions.safeArea = false;
    initialOptions.crosshair = false;
  }
  const bg = params.get("bg");
  if (bg === "simulated" || bg === "checker" || bg === "transparent" || bg === "black") {
    initialOptions.background = bg;
  }
  if (params.get("guides") === "0") initialOptions.guides = false;
  else if (params.get("guides") === "1") initialOptions.guides = true;
  if (params.get("pause") === "1") initialOptions.pauseAmbient = true;
  if (Object.keys(initialOptions).length) render.setPreviewOptions?.(initialOptions);

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    const type = event.data?.type;
    if (type === "raya-preview" || type === "i2p-preview") {
      render(event.data.snapshot);
      const replyType = type === "raya-preview" ? "raya-preview-painted" : "i2p-preview-painted";
      window.parent.postMessage({
        type: replyType,
        previewId: event.data.previewId,
        layers: render.getLayers?.() ?? [],
        state: render.getState?.() ?? null,
      }, location.origin);
    } else if (type === "raya-query-layers") {
      window.parent.postMessage({
        type: "raya-layers",
        layers: render.getLayers?.() ?? [],
        state: render.getState?.() ?? null,
      }, location.origin);
    } else if (type === "raya-preview-options") {
      render.setPreviewOptions?.(event.data);
      window.parent.postMessage({
        type: "raya-preview-options-applied",
        layers: render.getLayers?.() ?? [],
        state: render.getState?.() ?? null,
      }, location.origin);
    }
  });
} else {
  let disconnect;
  let boot;
  const lcd=location.pathname==="/lcd";
  const dedicated=location.pathname==="/present";
  const role=lcd?"lcd":dedicated?"present":"overlay";
  const show=presentationOutput(role);
  document.body.classList.add("raya-clean");
  if(lcd)document.body.style.background="#060914";
  if(lcd||dedicated){
    document.title=lcd?"RAYA • LCD":"RAYA Present";
    document.ondblclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  }
  connect(role, (snapshot) => {
    if (boot && snapshot.boot !== boot) {
      window.clearTimeout(disconnect);
      render(null);
      window.location.reload();
      return;
    }
    boot = snapshot.boot;
    show(snapshot);
    if(dedicated)return;
    if(lcd) snapshot={...snapshot,graphics:snapshot.lcd?{[snapshot.lcd.kind]:snapshot.lcd}:{},clock:null,live:false};
    if(!lcd){mix(snapshot);paintCaption(snapshot)}
    render(snapshot);
  }, (online) => {
    window.clearTimeout(disconnect);
    if (!online) disconnect = window.setTimeout(() => {mix(null);show(null);render(null);paintCaption(null)}, 2000);
  });
}

export function styleCaption(target, caption) {
  target.dataset.theme = caption.theme;
  target.style.setProperty("--caption-size",String(caption.size));
  target.textContent = caption.text;
}

let layer, last, timer;
export function paintCaption(snapshot) {
  const caption = snapshot?.caption;
  if (!caption || caption.end<=snapshot.now) {
    clearTimeout(timer);
    layer?.remove();
    layer = last = null;
    return;
  }
  if (!layer) {
    layer=document.createElement("div");
    layer.className="speech-output";
    const text=document.createElement("span");
    text.dir="auto";
    text.className="speech-line";
    layer.append(text);
    document.body.append(layer);
  }
  const graphics=snapshot.graphics || {};
  const raised=caption.position==="auto" && (graphics.lower || graphics.ticker);
  const position=caption.position==="top"?"top":raised?"raised":"bottom";
  if(layer.dataset.position!==position)layer.dataset.position=position;
  if(last===caption.end && layer.firstChild.textContent===caption.text)return;
  last=caption.end;
  const line=layer.firstChild;
  styleCaption(line,caption);
  clearTimeout(timer);
  timer=setTimeout(()=>paintCaption(null),caption.end-snapshot.now);
}

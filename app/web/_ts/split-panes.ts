export interface SplitterOptions {
  handle: HTMLElement;
  min: number;
  max: number;
  defaultSize: number;
  /** "start" means dragging toward inline-end increases size; "end" means dragging toward inline-start increases size */
  side: "start" | "end";
  getSize(): number;
  setSize(px: number): void;
  onCommit?(px: number): void;
}

function setIframesPointerEvents(value: string): void {
  for (const frame of document.querySelectorAll<HTMLIFrameElement>("iframe")) {
    frame.style.pointerEvents = value;
  }
}

export function attachSplitter(opts: SplitterOptions): () => void {
  const { handle, min, max, defaultSize, side, getSize, setSize, onCommit } = opts;
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-orientation", "vertical");
  handle.setAttribute("aria-valuemin", String(min));
  handle.setAttribute("aria-valuemax", String(max));
  handle.tabIndex = 0;

  const clamp = (val: number) => Math.max(min, Math.min(max, Math.round(val)));
  const syncAria = (val: number) => handle.setAttribute("aria-valuenow", String(val));
  syncAria(clamp(getSize()));

  let activePointer: number | null = null;
  let startX = 0;
  let startSize = 0;

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    activePointer = event.pointerId;
    startX = event.clientX;
    startSize = clamp(getSize());
    handle.setPointerCapture(event.pointerId);
    handle.dataset.dragging = "true";
    document.body.classList.add("is-resizing-split");
    // WebView2 drag fix: prevent embedded /preview iframe from stealing pointermove
    setIframesPointerEvents("none");
  };

  const onPointerMove = (event: PointerEvent) => {
    if (activePointer === null || event.pointerId !== activePointer) return;
    const isRtl = document.documentElement.dir === "rtl";
    const physicalDelta = event.clientX - startX;
    const inlineDelta = isRtl ? -physicalDelta : physicalDelta;
    const signedDelta = side === "start" ? inlineDelta : -inlineDelta;
    const next = clamp(startSize + signedDelta);
    setSize(next);
    syncAria(next);
  };

  const finishDrag = () => {
    if (activePointer === null) return;
    activePointer = null;
    delete handle.dataset.dragging;
    document.body.classList.remove("is-resizing-split");
    setIframesPointerEvents("");
    onCommit?.(clamp(getSize()));
  };

  const onDoubleClick = () => {
    const next = clamp(defaultSize);
    setSize(next);
    syncAria(next);
    onCommit?.(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const isRtl = document.documentElement.dir === "rtl";
    const step = event.shiftKey ? 40 : 16;
    const physicalDelta = event.key === "ArrowRight" ? step : -step;
    const inlineDelta = isRtl ? -physicalDelta : physicalDelta;
    const signedDelta = side === "start" ? inlineDelta : -inlineDelta;
    const next = clamp(getSize() + signedDelta);
    setSize(next);
    syncAria(next);
    onCommit?.(next);
  };

  handle.addEventListener("pointerdown", onPointerDown);
  handle.addEventListener("pointermove", onPointerMove);
  handle.addEventListener("pointerup", finishDrag);
  handle.addEventListener("pointercancel", finishDrag);
  handle.addEventListener("lostpointercapture", finishDrag);
  handle.addEventListener("dblclick", onDoubleClick);
  handle.addEventListener("keydown", onKeyDown);

  return () => {
    handle.removeEventListener("pointerdown", onPointerDown);
    handle.removeEventListener("pointermove", onPointerMove);
    handle.removeEventListener("pointerup", finishDrag);
    handle.removeEventListener("pointercancel", finishDrag);
    handle.removeEventListener("lostpointercapture", finishDrag);
    handle.removeEventListener("dblclick", onDoubleClick);
    handle.removeEventListener("keydown", onKeyDown);
  };
}

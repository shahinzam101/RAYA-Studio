const stageWidth = 1920;

function measured(element, stage, scale) {
  const rect = element.getBoundingClientRect();
  const x = (rect.left - stage.left) / scale;
  const y = (rect.top - stage.top) / scale;
  return { x, y, width: rect.width / scale, height: rect.height / scale };
}

function clearShift(element) {
  for (const property of ["left", "right", "top", "bottom"]) {
    element.style.removeProperty(property);
  }
}

function shift(element, dx, dy) {
  if (Math.abs(dx) > .5) {
    element.style.left = `${element.offsetLeft + dx}px`;
    element.style.right = "auto";
  }
  if (Math.abs(dy) > .5) {
    element.style.top = `${element.offsetTop + dy}px`;
    element.style.bottom = "auto";
  }
}

function clampToSpace(value, low, high) {
  return Math.min(Math.max(low, high), Math.max(low, value));
}

function visibleBounds(box, margin) {
  return {
    left: margin, right: 1920 - margin - box.width,
    top: margin, bottom: 1080 - margin - box.height,
  };
}

function avoidOccupiedSpace(box, reserved, margin, preferHorizontal = false) {
  const gap = 20;
  const bounds = visibleBounds(box, margin);
  const x = [box.x, bounds.left, bounds.right];
  const y = [box.y, bounds.top, bounds.bottom];
  for (const item of reserved) {
    x.push(item.x - gap - box.width, item.x + item.width + gap);
    y.push(item.y - gap - box.height, item.y + item.height + gap);
  }
  // Prefer a complete fit along the original horizontal alignment. In a
  // crowded frame, use the candidate with the least collision.
  let best;
  for (const candidateX of x) {
    const left = clampToSpace(candidateX, bounds.left, bounds.right);
    for (const candidateY of y) {
      const top = clampToSpace(candidateY, bounds.top, bounds.bottom);
      let overlap = 0;
      for (const item of reserved) {
        const w = Math.min(left + box.width, item.x + item.width + gap / 2) - Math.max(left, item.x - gap / 2);
        const h = Math.min(top + box.height, item.y + item.height + gap / 2) - Math.max(top, item.y - gap / 2);
        if (w > .01 && h > .01) overlap += w * h;
      }
      const dx = Math.abs(left - box.x);
      const dy = Math.abs(top - box.y);
      const distance = preferHorizontal ? dx + dy * 3 : dx * 1.65 + dy;
      if (!best || overlap < best.overlap || (overlap === best.overlap && distance < best.distance)) {
        best = { x: left, y: top, distance, overlap };
      }
    }
  }
  return best;
}

export function fitLiveOverlays(stage, { event, university, sceneEvent }, message, occupied, safe) {
  const marks = [event, university].filter(Boolean);
  if (!marks.length && !message) return;

  // Read the original anchors first. Changes below belong only to the
  // rendered frame, so closing the other overlay restores the saved position.
  marks.forEach(clearShift);
  if (message) clearShift(message);
  const surface = stage.getBoundingClientRect();
  const scale = surface.width / stageWidth;
  if (!scale) return;
  for (const mark of marks) {
    const box = measured(mark, surface, scale);
    const bounds = visibleBounds(box, 24);
    shift(mark,
      clampToSpace(box.x, bounds.left, bounds.right) - box.x,
      clampToSpace(box.y, bounds.top, bounds.bottom) - box.y);
  }
  const eventMark = event ?? sceneEvent;
  if (university && eventMark) {
    const box = measured(university, surface, scale);
    const reserved = measured(eventMark, surface, scale);
    const fit = avoidOccupiedSpace(box, [reserved], 24, true);
    shift(university, fit.x - box.x, fit.y - box.y);
  }
  if (!message) return;
  const box = measured(message, surface, scale);
  const reserved = occupied
    .filter(element => element && element.dataset.layerState !== "leaving" && element.dataset.exitHidden !== "1")
    .map(element => measured(element, surface, scale))
    .filter(item => item.width > 0 && item.height > 0);
  const fit = avoidOccupiedSpace(box, reserved, safe);
  shift(message, fit.x - box.x, fit.y - box.y);
}

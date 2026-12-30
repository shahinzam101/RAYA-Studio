let serial = 0;

// The two contours describe the banks of a single illuminated silk fold.
// Each layer is painted once and moved as a surface by the compositor.
const contours = {
  promo: [
    [-180, 388, 590, 1100, 1440, 870, 2140, 155],
    [-180, 1020, 740, 650, 1240, 1330, 2140, 628],
  ],
  soon: [
    [-180, 236, 430, 1210, 1370, 1200, 2120, 322],
    [-180, 884, 620, 410, 1080, 1540, 2120, 665],
  ],
  countdown: [
    [-180, -80, 120, 1390, 1730, 1390, 2120, -80],
    [-180, 312, 440, 1170, 1460, 1170, 2120, 312],
  ],
  interval: [
    [-180, 460, 440, 110, 1220, 1190, 2120, 620],
    [-180, 740, 660, 1180, 1240, 290, 2120, 860],
    [-180, 260, 520, 610, 1380, 190, 2120, 480],
  ],
  break: [
    [-180, 684, 750, 1470, 1330, 442, 2120, 807],
    [-180, 538, 300, 722, 828, 1360, 2120, 657],
  ],
  technical: [
    [-180, -134, 749, 368, 86, 978, 970, 1270],
    [-180, 43, 230, 76, 158, 1130, 1310, 1260],
  ],
  ending: [
    [-180, 763, 550, 1083, 1530, 950, 2120, -65],
    [-180, 1210, 880, 530, 1500, 1190, 2120, 200],
  ],
  thanks: [
    [-180, 218, 470, 1240, 1470, 1270, 2120, 230],
    [-180, 72, 196, 1180, 1400, 1190, 2120, 655],
  ],
  apology: [
    [-180, 790, 480, 390, 1340, 1140, 2120, 420],
    [-180, 420, 620, 960, 1280, 220, 2120, 760],
  ],
  "results-teaser": [
    [-180, 320, 520, 1180, 1400, 180, 2140, 520],
    [-180, 940, 680, 420, 1340, 1280, 2140, 260],
  ],
};

function svgNode(tag, attrs, parent) {
  const part = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) part.setAttribute(key, value);
  parent.append(part);
  return part;
}

export function silk(scene, mood) {
  const banks = contours[mood] ?? contours.soon;
  banks.forEach((bank, index) => {
    const id = "silk-" + ++serial;
    const svg = svgNode("svg", { viewBox: "-120 -120 2160 1320", class: "silk bank-" + index, "aria-hidden": true }, scene);
    const defs = svgNode("defs", {}, svg);
    const gradient = (name, stops) => {
      const grad = svgNode("linearGradient", { id: id + name, x1: 0, x2: 1, y1: 0, y2: index ? .18 : 0 }, defs);
      for (const [offset, color, alpha] of stops) {
        const stop = svgNode("stop", { offset, "stop-opacity": alpha }, grad);
        stop.style.stopColor = "var(--" + color + ")";
      }
      return "url(#" + id + name + ")";
    };
    const body = gradient("body", [[0,"ribbon",.84],[.16,"wash",.75],[.34,"gleam",.38],
      [.53,"warm",.12],[.72,"warm",.66],[.89,"gleam",.54],[1,"ribbon",.9]]);
    const edge = gradient("edge", [[0,"warm",0],[.14,"gleam",.86],[.41,"ribbon",.1],
      [.58,"gleam",.14],[.83,"gleam",.94],[1,"warm",.1]]);
    const depth = mood === "technical" ? [0,245,-30,230,260,-125,172,0] :
      index ? [0,302,0,-315,0,410,0,-284] : [0,360,0,-174,0,240,0,-270];
    const curve = t => bank.map((n,i) => n + depth[i]*t);
    const path = a => "M" + a.slice(0,2).join(" ") + " C" + a.slice(2).join(" ");
    const b = curve(1);
    svgNode("path", { d: path(bank) + " L" + b.slice(6).join(" ") + " C" +
      [...b.slice(4,6), ...b.slice(2,4), ...b.slice(0,2)].join(" ") + "Z", fill: body }, svg);
    for (const t of [0, .04, .13, .29, .55, 1]) {
      svgNode("path", { d: path(curve(t)), fill: "none", stroke: edge, "stroke-width": t ? 1 : 2,
        opacity: t ? .36 : .96 }, svg);
    }
  });
}

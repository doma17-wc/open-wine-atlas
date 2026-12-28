
// Open Wine Atlas: reading the ground (web only). Four tools on top of the map, loaded the first time one is needed.
//
//   sun      where the sun reaches at a given day and hour, with the shadows the hills really cast, and for one point
//            the hours of direct sun of that day. Computed in the browser from the elevation tiles.
//   rock     the geological map (BRGM 1:50,000 in France, GeoCover in Switzerland, Macrostrat elsewhere) with a key to the
//            colours in view and, on every sheet, the rock read at up to five points inside the outline.
//   section  a cross-section of the ground between two points, with the places the line runs through.
//   flight   a flight over the classified places of a region, one after the other, facing each slope.
//
// Everything shown is measured or read from an open source; nothing is guessed. The hours are sun time: at 12:00 the
// sun stands highest. Texts go through t_() like in the rest of the interface (pipeline/i18n_extract.py reads this file).
(() => {
"use strict";
const O = window.OWA, G = O && O.ground;
if (!G || window.OWA_GROUND) return;
const { esc, t_, fmtN, LOCALE, byId, RANK_LABEL, TOP } = O;
const { mercX, latOfY, demTile, DEM_TILE, DEM_MAX, SECTORS, REDUCED } = G;
const N_ = (x) => x;
const $ = (id) => document.getElementById(id);
const map = O.map, R = Math.PI / 180, CIRC = 40075016.686;
const mercY = (lat) => (1 - Math.asinh(Math.tan(lat * R)) / Math.PI) / 2;
const lonOfX = (x) => x * 360 - 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- the panel at the foot of the map
const css = document.createElement("style");
css.textContent = `
.gr { position: absolute; z-index: 5; left: calc(var(--railR, 372px) + 16px); right: calc(var(--botR, 16px) + 44px); bottom: calc(34px + var(--sab)); max-width: 620px; margin: 0 auto;
  background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); color: var(--parchment); padding: 12px 14px; display: grid; gap: 9px; box-shadow: 0 10px 34px rgba(0,0,0,.35); }
.gr[hidden] { display: none; }
.gr-h { display: flex; align-items: center; gap: 10px; }
.gr-h h3 { margin: 0; font: 600 20px/1.1 var(--f-display); flex: 1; min-width: 0; overflow-wrap: anywhere; }
.gr-h .ey { font: 500 10.5px var(--f-mono); letter-spacing: .1em; color: var(--muted); }
.gr-x, .gr-b { all: unset; cursor: pointer; box-sizing: border-box; min-width: 34px; height: 34px; border-radius: 999px; display: inline-grid; place-items: center; border: 1px solid var(--line); font-size: 12.5px; }
.gr-b { padding: 0 13px; }
.gr-x:hover, .gr-b:hover { border-color: var(--parchment); }
.gr-x:focus-visible, .gr-b:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gr-b.on { background: var(--gold); color: var(--on-gold); border-color: var(--gold); }
.gr-row { display: grid; grid-template-columns: 74px 1fr 92px; align-items: center; gap: 10px; font-size: 12.5px; }
.gr-row output { font: 500 12.5px var(--f-mono); text-align: right; }
.gr input[type=range] { width: 100%; accent-color: var(--gold); margin: 0; height: 24px; }
.gr p { margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--text2); }
.gr p.note { color: var(--muted); font-size: 11.5px; }
.gr svg { display: block; width: 100%; height: auto; }
.gr svg text { font-family: var(--f-mono); font-size: 9.5px; fill: var(--muted); }
.gr svg .pl { fill: var(--parchment); font-family: var(--f-body); font-size: 10px; }
.gr-f { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.gr-f .sp { flex: 1; }
.rk-list { display: grid; gap: 10px; }
.rk-list > div { display: grid; grid-template-columns: 12px 1fr; gap: 9px; font-size: 13.5px; line-height: 1.4; }
.rk-list i { width: 12px; height: 12px; border-radius: 3px; margin-top: 3px; border: 1px solid rgba(0,0,0,.35); }
.rk-list .note { display: block; }
.rk-key { max-height: min(25vh, 210px); overflow: auto; overscroll-behavior: contain; grid-template-columns: 1fr 1fr; column-gap: 18px; align-items: start; }
.rk-key > div { padding: 3px 5px; margin: -3px -5px; border-radius: 6px; }
.rk-key > div.on { background: var(--gold-bg); outline: 1px solid var(--gold); outline-offset: -1px; }
.rk-key i { position: relative; overflow: hidden; width: 16px; height: 16px; background: var(--bg1); }
.rk-key i::before { content: ""; position: absolute; inset: 0; background: var(--c); opacity: var(--op, 1); }
.rk-key > div { grid-template-columns: 16px 1fr; }
.rk-types { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px 12px; font-size: 12.5px; line-height: 1.25; }
.rk-types > div { display: grid; grid-template-columns: 16px 1fr; gap: 8px; align-items: center; padding: 2px 4px; margin: 0 -4px; border-radius: 6px; }
.rk-types i { position: relative; overflow: hidden; width: 16px; height: 16px; border-radius: 3px; border: 1px solid rgba(0,0,0,.35); background: var(--bg1); }
.rk-types i::before { content: ""; position: absolute; inset: 0; background: var(--c); opacity: var(--op, 1); }
.rk-types .off { opacity: .38; } .rk-types .on { opacity: 1; background: var(--gold-bg); outline: 1px solid var(--gold); outline-offset: -1px; }
.gr details { font-size: 11.5px; color: var(--muted); } .gr summary { cursor: pointer; } .gr details p { margin-top: 5px; }
.gr h4 { margin: 2px 0 0; font: 600 13px var(--f-body); }
.gr-key { display: flex; gap: 14px; flex-wrap: wrap; font-size: 11.5px; color: var(--text2); } .gr-key span { display: inline-flex; align-items: center; gap: 6px; } .gr-key i { width: 11px; height: 11px; border-radius: 3px; border: 1px solid var(--line2); }
.gr p:empty { display: none; }
.gr-acts { display: flex; gap: 6px; flex-wrap: wrap; }
@media (max-width: 760px) {
  .gr { left: 10px; right: 10px; bottom: calc(10px + var(--sab)); max-height: 56vh; overflow: auto; }
  body.gr-on .sheet, body.gr-on .rail, body.gr-on .viewbar, body.gr-on .deep-key, body.gr-on .mcrumbs { display: none !important; }
  .gr { background: var(--bg1, #121215); }
  .gr-row { grid-template-columns: 52px 1fr 78px; }
  .rk-key { grid-template-columns: 1fr; max-height: 26vh; } .rk-types { grid-template-columns: 1fr 1fr; max-height: 30vh; overflow: auto; }
  .gr-x { min-width: 40px; height: 40px; } .gr-b { height: 40px; }
}`;
document.head.appendChild(css);
const el = document.createElement("section");
el.className = "gr"; el.id = "ground"; el.hidden = true; el.setAttribute("aria-live", "off");
document.body.appendChild(el);
const X = '<button class="gr-x" data-gr="close" aria-label="' + esc(t_("Close")) + '"><svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" style="width:11px"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.6"/></svg></button>';
let tool = null;
function show(name, html) {
  if (tool && tool !== name) stop();
  tool = name; el.hidden = false; el.innerHTML = html; el.dataset.tool = name;
  document.body.classList.add("gr-on"); marks();
}
function stop() {
  const was = tool;
  tool = null; el.hidden = true; el.innerHTML = ""; document.body.classList.remove("gr-on");
  if (was === "sun") sunOff();
  if (was === "rock") rockOff();
  if (was === "section") sectionOff();
  if (was === "flight") flightOff();
  marks();
}
const marks = () => document.querySelectorAll("[data-ground]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ground === tool)));
document.addEventListener("keydown", (e) => {
  if (!tool || ["dash", "modal"].some((x) => $(x) && !$(x).hidden) || e.target.closest("input[type=text], input[type=search], textarea")) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); stop(); }
  else if (tool === "flight" && e.key === "ArrowRight") { e.preventDefault(); hop(1); }
  else if (tool === "flight" && e.key === "ArrowLeft") { e.preventDefault(); hop(-1); }
}, true);
const topLayer = () => map.getLayer("ov-fill") ? "ov-fill" : undefined;

// ---------- elevation: a patch of tiles read as one grid
async function patch(z, x0, y0, x1, y1) {
  const n = 2 ** z, tx = Math.floor(x0 * n), ty = clamp(Math.floor(y0 * n), 0, n - 1), nx = Math.floor(x1 * n) - tx + 1, ny = clamp(Math.floor(y1 * n), 0, n - 1) - ty + 1;
  const W = nx * DEM_TILE, H = ny * DEM_TILE, e = new Float32Array(W * H).fill(NaN);
  let got = 0, max = -500;
  await Promise.all(Array.from({ length: nx * ny }, async (_, k) => {
    const i = k % nx, j = (k / nx) | 0, d = await demTile(z, ((tx + i) % n + n) % n, ty + j);
    if (!d) return;
    got++;
    for (let r = 0; r < DEM_TILE; r++) e.set(d.subarray(r * DEM_TILE, (r + 1) * DEM_TILE), (j * DEM_TILE + r) * W + i * DEM_TILE);
  }));
  if (!got) throw new Error("no elevation tiles");
  for (let k = 0; k < e.length; k++) if (e[k] > max) max = e[k];
  return { e, W, H, S: n * DEM_TILE, ox: tx * DEM_TILE, oy: ty * DEM_TILE, max };
}
// the finest zoom at which a box needs at most `limit` tiles
function zoomFor(x0, y0, x1, y1, limit, zmax) {
  for (let z = zmax; z > 4; z--) {
    const n = 2 ** z;
    if ((Math.floor(x1 * n) - Math.floor(x0 * n) + 1) * (Math.floor(y1 * n) - Math.floor(y0 * n) + 1) <= limit) return z;
  }
  return 4;
}
const near = (P, x, y) => { const i = (x * P.S - P.ox) | 0, j = (y * P.S - P.oy) | 0; return i < 0 || j < 0 || i >= P.W || j >= P.H ? NaN : P.e[j * P.W + i]; };
function smooth(P, x, y) {
  const fx = x * P.S - P.ox - 0.5, fy = y * P.S - P.oy - 0.5, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i + 1 >= P.W || j + 1 >= P.H) return near(P, x, y);
  const u = fx - i, v = fy - j, k = j * P.W + i, e = P.e;
  return (e[k] * (1 - u) + e[k + 1] * u) * (1 - v) + (e[k + P.W] * (1 - u) + e[k + P.W + 1] * u) * v;
}

// ---------- the sun
// day: day of the year; hour: sun time (12 = the sun at its highest). Altitude and bearing from north, in radians.
function sunAt(lat, day, hour) {
  const dec = 23.44 * R * Math.sin(2 * Math.PI * (284 + day) / 365), h = (hour - 12) * 15 * R, p = lat * R;
  const s = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(h);
  const az = Math.atan2(-Math.cos(dec) * Math.sin(h), Math.cos(p) * Math.sin(dec) - Math.sin(p) * Math.cos(dec) * Math.cos(h));
  return { alt: Math.asin(clamp(s, -1, 1)), az: (az + 2 * Math.PI) % (2 * Math.PI) };
}
// how far ground at distance d sinks below a level line: curvature of the earth less the usual refraction
const DROP = 1 / (2 * 6371000 * 1.16);
const REACH = 25000;     // a hill farther away than this is not looked for
const GRID = 420, GRID_QUICK = 170;
const SUN = { day: 172, hour: 9, box: null, fine: null, far: null, cv: null, seq: 0, play: null, pt: null, hz: null };
const DAY_NAME = (d) => new Date(Date.UTC(2025, 0, d)).toLocaleDateString(LOCALE, { day: "numeric", month: "long", timeZone: "UTC" });
const HM = (h) => { const m = Math.round(h * 60); return String((m / 60) | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };

// the light on every cell of a box: 0 in shade, up to 1 for ground that faces the sun
function light(box, fine, far, sun, N) {
  const [x0, y0, x1, y1] = box, w = N, h = Math.max(1, Math.round(N * (y1 - y0) / (x1 - x0))), out = new Float32Array(w * h);
  if (sun.alt <= 0.002) return { out, w, h };
  const lat = latOfY((y0 + y1) / 2), M = 1 / (CIRC * Math.cos(lat * R));   // one metre in map units
  const sx = Math.sin(sun.az), sy = -Math.cos(sun.az), tan = Math.tan(sun.alt), ca = Math.cos(sun.alt), sa = Math.sin(sun.alt);
  const cell = 1 / (fine.S * M), top = Math.max(fine.max, far.max);
  const air = Math.pow(0.7, Math.pow(1 / Math.max(sa, 0.03), 0.678));
  // the steps along the ray, the same for every cell: short near the ground, longer with the distance
  const D = []; for (let d = cell * 1.5, s = cell * 1.3; d < REACH; d += s, s *= 1.025) D.push(d);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / w * (x1 - x0), y = y0 + (j + 0.5) / h * (y1 - y0), q = 1 / fine.S;
    const z0 = smooth(fine, x, y);
    if (!(z0 > -500)) { out[j * w + i] = -1; continue; }
    const dx = (smooth(fine, x + q, y) - smooth(fine, x - q, y)) / (2 * cell), dy = (smooth(fine, x, y + q) - smooth(fine, x, y - q)) / (2 * cell);
    // the ground's normal is (-dz/dx, -dz/dy, 1), with y to the south
    const inc = (-dx * sx * ca - dy * sy * ca + sa) / Math.sqrt(1 + dx * dx + dy * dy);
    if (!(inc > 0)) continue;
    let lit = true;
    for (let k = 0; k < D.length; k++) {
      const d = D[k], ray = z0 + 1 + d * tan;
      if (ray > top) break;
      const X1 = x + sx * d * M, Y1 = y + sy * d * M;
      let e = near(fine, X1, Y1); if (e !== e) e = near(far, X1, Y1);
      if (e - d * d * DROP > ray) { lit = false; break; }
    }
    if (lit) out[j * w + i] = inc * air / 0.7;
  }
  return { out, w, h };
}
// gold where the ground gets more sun than flat land at that moment, blue where it gets less, dark where it gets none
function paint(L, s) {
  const flat = s.alt > 0.002 ? Math.sin(s.alt) * Math.pow(0.7, Math.pow(1 / Math.max(Math.sin(s.alt), 0.03), 0.678)) / 0.7 : 1, up = s.alt > 0;
  if (!SUN.cv) { SUN.cv = document.createElement("canvas"); }
  const cv = SUN.cv; cv.width = L.w; cv.height = L.h;
  const im = new ImageData(L.w, L.h), p = im.data;
  for (let k = 0, q = 0; k < L.out.length; k++, q += 4) {
    const v = L.out[k];
    if (v < 0) continue;
    if (v > 0) {
      const r = v / flat;
      if (r >= 1) { p[q] = 255; p[q + 1] = 200; p[q + 2] = 92; p[q + 3] = 14 + 165 * Math.min(1, (r - 1) / 0.6); }
      else { p[q] = 24; p[q + 1] = 44; p[q + 2] = 92; p[q + 3] = 14 + 120 * (1 - r); }
    } else { p[q] = 7; p[q + 1] = 13; p[q + 2] = 36; p[q + 3] = up ? 158 : 178; }
  }
  cv.getContext("2d").putImageData(im, 0, 0);
}
function sunLayer(box) {
  const c = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([x, y]) => [lonOfX(x), latOfY(y)]);
  const url = SUN.cv.toDataURL("image/png"), src = map.getSource("gr-sun");
  if (src) src.updateImage({ url, coordinates: c });
  else {
    map.addSource("gr-sun", { type: "image", url, coordinates: c });
    map.addLayer({ id: "gr-sun", type: "raster", source: "gr-sun", paint: { "raster-fade-duration": 0, "raster-resampling": "linear" } }, topLayer());
  }
}
const viewBox = () => {
  const b = map.getBounds(), c = map.getCenter(), M = 1 / (CIRC * Math.cos(c.lat * R)), cx = mercX(c.lng), cy = mercY(c.lat), far = 11000 * M;
  return [Math.max(mercX(b.getWest()), cx - far), Math.max(mercY(b.getNorth()), cy - far), Math.min(mercX(b.getEast()), cx + far), Math.min(mercY(b.getSouth()), cy + far)];
};
const SUN_ZOOM = 10.5;
async function sunView() {
  const say = (t) => { const n = $("grSay"); if (n) n.textContent = t; };
  if (map.getZoom() < SUN_ZOOM) { if (map.getLayer("gr-sun")) map.setLayoutProperty("gr-sun", "visibility", "none"); SUN.fine = null; say(t_("Zoom in to a slope to see the light on it.")); return; }
  const mine = ++SUN.seq, box = viewBox(), pad = 0.12 * (box[2] - box[0]);
  const f = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
  const M = 1 / (CIRC * Math.cos(latOfY((box[1] + box[3]) / 2) * R)), g = [box[0] - REACH * M, box[1] - REACH * M, box[2] + REACH * M, box[3] + REACH * M];
  say(t_("Reading the relief…"));
  try {
    const want = Math.ceil(Math.log2(GRID / ((box[2] - box[0]) * DEM_TILE)));
    const [fine, far] = await Promise.all([patch(zoomFor(...f, 9, clamp(want, 9, DEM_MAX)), ...f), patch(zoomFor(...g, 9, 11), ...g)]);
    if (mine !== SUN.seq || tool !== "sun") return;
    Object.assign(SUN, { box, fine, far });
    if (map.getLayer("gr-sun")) map.setLayoutProperty("gr-sun", "visibility", "visible");
    say("");
    sunDraw();
  } catch (e) { console.warn("sun", e); if (tool === "sun") say(t_("The elevation tiles could not be loaded right now.")); }
}
let sunSoon = 0;
function sunDraw(quick) {
  if (tool !== "sun" || !SUN.fine) return;
  const lat = latOfY((SUN.box[1] + SUN.box[3]) / 2), s = sunAt(lat, SUN.day, SUN.hour);
  paint(light(SUN.box, SUN.fine, SUN.far, s, quick ? GRID_QUICK : GRID), s);
  sunLayer(SUN.box);
  if (map.getLayer("relief") && s.alt > 0) map.setPaintProperty("relief", "hillshade-illumination-direction", Math.round(s.az / R) % 360);
  clearTimeout(sunSoon);
  if (quick) sunSoon = setTimeout(() => sunDraw(), 260);
}
// the height of the horizon all around a point, and what is left of the day
async function horizon(lon, lat) {
  const M = 1 / (CIRC * Math.cos(lat * R)), x = mercX(lon), y = mercY(lat), a = 1800 * M, b = REACH * M;
  const fb = [x - a, y - a, x + a, y + a], gb = [x - b, y - b, x + b, y + b];
  const [fine, far] = await Promise.all([patch(zoomFor(...fb, 4, DEM_MAX), ...fb), patch(zoomFor(...gb, 9, 11), ...gb)]);
  const z0 = smooth(fine, x, y), cell = 1 / (fine.S * M), hz = new Float32Array(120);
  if (!(z0 > -500)) return null;
  for (let k = 0; k < 120; k++) {
    const az = k * 3 * R, sx = Math.sin(az), sy = -Math.cos(az);
    let best = -0.02;
    for (let d = cell * 2, s = cell * 1.4; d < REACH; d += s, s *= 1.02) {
      let e = near(fine, x + sx * d * M, y + sy * d * M); if (e !== e) e = near(far, x + sx * d * M, y + sy * d * M);
      const t = Math.atan((e - d * d * DROP - z0 - 1) / d);
      if (t > best) best = t;
    }
    hz[k] = best;
  }
  return hz;
}
const hzAt = (hz, az) => { const f = az / (3 * R), i = Math.floor(f) % 120, u = f - Math.floor(f); return hz[i] * (1 - u) + hz[(i + 1) % 120] * u; };
function sunDay(hz, lat, day) {
  let first = null, last = null, n = 0, open = 0;
  const STEP = 1 / 12, path = [];
  for (let t = 0; t < 24; t += STEP) {
    const s = sunAt(lat, day, t + STEP / 2);
    if (s.alt <= 0) continue;
    open++;
    const on = s.alt > hzAt(hz, s.az);
    path.push([s.az, s.alt, on]);
    if (on) { n++; if (first == null) first = t; last = t + STEP; }
  }
  return { first, last, hours: n * STEP, open: open * STEP, path };
}
function skySvg(hz, lat, day) {
  const W = 560, H = 118, mid = lat >= 0 ? 180 : 0, X0 = (a) => ((a / R - mid + 540) % 360 - 180), px = (a) => W / 2 + X0(a) / 140 * W / 2;
  const top = 78 * R, py = (v) => H - 16 - clamp(v, 0, top) / top * (H - 26), day0 = sunDay(hz, lat, day);
  let g = "M0 " + (H - 16);
  for (let k = -46; k <= 46; k++) { const a = ((mid + k * 3 + 360) % 360) * R; g += "L" + (W / 2 + k * 3 / 140 * W / 2).toFixed(1) + " " + py(hzAt(hz, a)).toFixed(1); }
  g += "L" + W + " " + (H - 16) + "Z";
  const dots = day0.path.filter((_, i) => i % 3 === 0).map(([a, v, on]) => Math.abs(X0(a)) > 140 ? "" : '<circle cx="' + px(a).toFixed(1) + '" cy="' + py(v).toFixed(1) + '" r="' + (on ? 2.6 : 1.7) + '" style="fill:' + (on ? "var(--gold)" : "var(--dim)") + '"/>').join("");
  const now = sunAt(lat, day, SUN.hour), sunDot = now.alt > 0 && Math.abs(X0(now.az)) <= 140 ? '<circle cx="' + px(now.az).toFixed(1) + '" cy="' + py(now.alt).toFixed(1) + '" r="6" style="fill:var(--gold);stroke:var(--focus);stroke-width:1.5"/>' : "";
  const lab = (lat >= 0 ? [["E", 90], ["S", 180], ["W", 270]] : [["E", 90], ["N", 0], ["W", 270]]).map(([l, a]) => '<text x="' + px(a * R).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">' + l + "</text>").join("");
  return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(t_("The path of the sun and the horizon seen from this point")) + '">' + dots + sunDot + '<path d="' + g + '" style="fill:var(--bg4);stroke:var(--line2)" stroke-width="1"/>' + lab + "</svg>";
}
// the point the hours are given for: the open place if it is small enough to speak of one sun, else the middle of the map
function sunPoint() {
  const c = G.current;
  if (c && c.rec && c.rec[6] && c.d) {
    const b = c.rec[6], km = Math.hypot((b[2] - b[0]) * 111 * Math.cos(b[1] * R), (b[3] - b[1]) * 111);
    if (km < 9) return { lon: c.d.lon ?? (b[0] + b[2]) / 2, lat: c.d.lat ?? (b[1] + b[3]) / 2, name: c.p.name };
  }
  const m = map.getCenter();
  return { lon: m.lng, lat: m.lat, name: "" };
}
async function sunFacts() {
  const p = sunPoint(), key = p.lon.toFixed(4) + "," + p.lat.toFixed(4);
  if (SUN.pt && SUN.pt.key === key) return sunText();
  if (map.getZoom() < SUN_ZOOM && !p.name) { SUN.pt = SUN.hz = null; return sunText(); }
  SUN.pt = { ...p, key }; SUN.hz = null; sunText();
  const hz = await horizon(p.lon, p.lat).catch(() => null);
  if (SUN.pt && SUN.pt.key === key) { SUN.hz = hz; sunText(); }
}
function sunText() {
  const box = $("grSun");
  if (!box) return;
  const p = SUN.pt, hz = SUN.hz;
  if (!p || !hz) { box.innerHTML = ""; return; }
  const d = sunDay(hz, p.lat, SUN.day), where = p.name ? esc(p.name) : t_("The middle of the map");
  const lost = d.open - d.hours;
  box.innerHTML = skySvg(hz, p.lat, SUN.day) + "<p>" + (d.first == null ? t_("{place}: no direct sun on this day.", { place: "<b>" + where + "</b>" })
    : t_("{place}: direct sun from {a} to {b}, {h} hours.", { place: "<b>" + where + "</b>", a: HM(d.first), b: HM(d.last), h: "<b>" + fmtN(d.hours, 1) + "</b>" }) +
      (lost > 0.2 ? " " + t_("The hills take {h} hours.", { h: fmtN(lost, 1) }) : " " + t_("No hill stands in the way."))) + "</p>";
}
function sunOpen() {
  if (tool === "sun") return stop();
  show("sun", '<div class="gr-h"><h3>' + t_("Sun and shadow") + '</h3><button class="gr-b" data-gr="play" aria-pressed="false">' + t_("Play the day") + "</button>" + X + "</div>" +
    '<label class="gr-row"><span>' + t_("Day") + '</span><input type="range" id="grDay" min="1" max="365" step="1" value="' + SUN.day + '"><output id="grDayO"></output></label>' +
    '<label class="gr-row"><span>' + t_("Hour") + '</span><input type="range" id="grHour" min="4" max="21" step="0.25" value="' + SUN.hour + '"><output id="grHourO"></output></label>' +
    '<div id="grSun"></div><p id="grSay" role="status"></p>' +
    '<div class="gr-key"><span><i style="background:#ffc85c"></i>' + t_("more sun than flat ground") + '</span><span><i style="background:#31508f"></i>' + t_("less") + '</span><span><i style="background:#070d24"></i>' + t_("in shade") + "</span></div>" +
    '<p class="note">' + t_("Clear sky, sun time: at 12:00 the sun stands highest. Shadows of hills up to 25 km away, not of trees or houses.") + "</p>");
  const out = () => { $("grDayO").textContent = DAY_NAME(SUN.day); $("grHourO").textContent = HM(SUN.hour); };
  out();
  $("grDay").oninput = (e) => { SUN.day = +e.target.value; out(); sunDraw(true); sunText(); };
  $("grHour").oninput = (e) => { SUN.hour = +e.target.value; pause(); out(); sunDraw(true); sunText(); };
  map.on("moveend", sunMoved);
  // the light shows best on a slope: from far out, go to the place that is open
  sunMoved();
}
const sunMoved = () => { if (tool !== "sun" || map.isMoving()) return; sunView(); sunFacts(); };
function pause() { clearInterval(SUN.play); SUN.play = null; const b = el.querySelector('[data-gr="play"]'); if (b && tool === "sun") { b.textContent = t_("Play the day"); b.setAttribute("aria-pressed", "false"); } }
function play() {
  if (SUN.play) return pause();
  const b = el.querySelector('[data-gr="play"]'); b.textContent = t_("Pause"); b.setAttribute("aria-pressed", "true");
  if (SUN.hour >= 20.5) SUN.hour = 4.5;
  SUN.play = setInterval(() => {
    if (tool !== "sun" || document.hidden) return;
    SUN.hour = SUN.hour + 0.25; if (SUN.hour > 21) { SUN.hour = 21; pause(); }
    $("grHour").value = SUN.hour; $("grHourO").textContent = HM(SUN.hour);
    sunDraw(true); sunText();
  }, 240);
}
function sunOff() {
  clearInterval(SUN.play); SUN.play = null; clearTimeout(sunSoon); SUN.seq++; SUN.fine = SUN.far = SUN.pt = SUN.hz = null;
  map.off("moveend", sunMoved);
  if (map.getLayer("gr-sun")) map.removeLayer("gr-sun");
  if (map.getSource("gr-sun")) map.removeSource("gr-sun");
  if (map.getLayer("relief")) map.setPaintProperty("relief", "hillshade-illumination-direction", 315);
}

// ---------- the rock
const MACRO = '<a href="https://macrostrat.org" target="_blank" rel="noopener">Macrostrat</a> (CC BY 4.0)';
const wms = (host, layer) => host + "?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&STYLES=&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=true&LAYERS=" + layer + "&BBOX={bbox-epsg-3857}";
const ROCK_LAYERS = [
  ["gr-rock", { tiles: ["https://tiles.macrostrat.org/carto/{z}/{x}/{y}.png"], maxzoom: 12, attribution: "Geology: " + MACRO }, 0],
  ["gr-rock-fr", { tiles: [wms("https://geoservices.brgm.fr/geologie", "SCAN_H_GEOL50")], bounds: [-5.2, 41.3, 9.6, 51.1], minzoom: 11, maxzoom: 16, attribution: "Carte géologique 1/50 000 © BRGM (Licence Ouverte 2.0)" }, 11],
  ["gr-rock-ch", { tiles: ["https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.geologie-geocover/default/current/3857/{z}/{x}/{y}.png"], bounds: [5.95, 45.8, 10.5, 47.82], minzoom: 10, maxzoom: 17, attribution: "GeoCover © swisstopo" }, 10],
];
// Two views. "types": our own picture, one colour per rock type in the whole world (web/rocks.js). "maps": the pictures of
// the geological surveys in their own colours, with a key read from what is on the screen.
const VIEW = { now: "types", op: 62, types: new Map(), protocol: false, seq: 0, on: null };
try { if (localStorage.getItem("owa.rocks") === "maps") VIEW.now = "maps"; } catch (e) { /* private window */ }
const KEEP = 120;
function rockOpen() {
  if (tool === "rock") return stop();
  const tab = (v, l) => '<button class="gr-b" data-gr="view" data-v="' + v + '">' + l + "</button>";
  show("rock", '<div class="gr-h"><h3>' + t_("Geological map") + "</h3>" + X + '</div><div class="gr-f" role="group" aria-label="' + esc(t_("Colours")) + '">' + tab("types", t_("Rock types, same colours everywhere")) + tab("maps", t_("Original maps")) + "</div>" +
    '<div id="grRock"><p>' + t_("Click the map to read the rock at that point.") + "</p></div>" + '<div id="grKey" role="region" tabindex="0" aria-label="' + esc(t_("What the colours mean")) + '"></div>' +
    '<label class="gr-row"><span>' + t_("Strength") + '</span><input type="range" id="grOp" min="10" max="100" value="' + VIEW.op + '"><output id="grOpO">' + VIEW.op + " %</output></label>" +
    "<details><summary>" + t_("About these colours") + '</summary><p class="note" id="grAbout"></p><p class="note" id="grRefs"></p></details>');
  el.style.setProperty("--op", VIEW.op / 100);
  $("grOp").oninput = (e) => { VIEW.op = +e.target.value; $("grOpO").textContent = VIEW.op + " %"; el.style.setProperty("--op", VIEW.op / 100); ["gr-types", ...ROCK_LAYERS.map((l) => l[0])].forEach((id) => map.getLayer(id) && map.setPaintProperty(id, "raster-opacity", VIEW.op / 100)); };
  rockView(VIEW.now);
}
function rockView(v) {
  rockOff(); VIEW.now = v;
  try { localStorage.setItem("owa.rocks", v); } catch (e) { /* private window */ }
  el.querySelectorAll('[data-gr="view"]').forEach((b) => { b.classList.toggle("on", b.dataset.v === v); b.setAttribute("aria-pressed", String(b.dataset.v === v)); });
  $("grKey").innerHTML = ""; $("grKey").style.opacity = 1; $("grRefs").innerHTML = "";
  if (v === "types") return typesOn();
  $("grAbout").textContent = t_("Each colour is read where it lies: the name is the rock the map gives at that spot. The same colour can mean another rock elsewhere.") + " " +
    t_("Colours follow the maps they come from, mostly the age of the rock: BRGM 1:50,000 in France from zoom 11, GeoCover in Switzerland from zoom 10, Macrostrat elsewhere.");
  ROCK_LAYERS.forEach(([id, src, minzoom]) => {
    if (!map.getSource(id)) map.addSource(id, { type: "raster", tileSize: 256, ...src });
    if (!map.getLayer(id)) map.addLayer({ id, type: "raster", source: id, minzoom, paint: { "raster-opacity": VIEW.op / 100 } }, topLayer());
  });
  map.on("moveend", keySoon); map.on("mousemove", keyPoint);
  keyDraw();
}
function rockOff() {
  VIEW.seq++; VIEW.on = null;
  map.off("idle", typesKey); map.off("mousemove", typesPoint);
  if (map.getLayer("gr-types")) map.removeLayer("gr-types");
  if (map.getSource("gr-types")) map.removeSource("gr-types");
  map.off("moveend", keySoon); map.off("mousemove", keyPoint); clearTimeout(KEY.soon); KEY.seq++; KEY.pic = null;
  ROCK_LAYERS.forEach(([id]) => { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); });
}

// ---------- one set of colours for the whole world
async function typesOn() {
  const mine = VIEW.seq;
  try { await G.rocks(); } catch (e) { /* said below */ }
  if (mine !== VIEW.seq || tool !== "rock") return;
  const K = window.OWA_ROCKS;
  if (!K) { $("grKey").innerHTML = "<p>" + t_("This tool could not be loaded. Check your connection.") + "</p>"; return; }
  if (!VIEW.protocol) {
    VIEW.protocol = true;
    maplibregl.addProtocol("rock", async (q) => {
      const [z, x, y] = q.url.replace("rock://", "").split("/").map(Number), got = await K.tile(z, x, y, frTypes);
      VIEW.types.delete(z + "/" + x + "/" + y); VIEW.types.set(z + "/" + x + "/" + y, got.types);
      if (VIEW.types.size > KEEP) VIEW.types.delete(VIEW.types.keys().next().value);
      return { data: got.bitmap };
    });
  }
  $("grKey").innerHTML = '<div class="rk-types">' + K.TYPES.map((t, i) => '<div data-type="' + (i + 1) + '"><i style="--c:' + t[1] + '"></i><span>' + esc(t_(t[2])) + "</span></div>").join("") + '</div><p id="grSay" role="status"></p>';
  $("grAbout").textContent = t_("Fifteen rock types with the same colour everywhere in the world. Each area is sorted by the words of its own geological map, so the detail varies: 1:50,000 in the wine areas of France, coarser in many other countries. Types that are not in view are dimmed.");
  $("grRefs").innerHTML = MACRO + "; " + t_("Geological map 1:50,000") + ", BRGM, BD Charm-50 (2019)";
  map.addSource("gr-types", { type: "raster", tiles: ["rock://{z}/{x}/{y}"], tileSize: 512, maxzoom: 15, attribution: "Geology: " + MACRO + "; BRGM (Licence Ouverte 2.0)" });
  map.addLayer({ id: "gr-types", type: "raster", source: "gr-types", paint: { "raster-opacity": VIEW.op / 100, "raster-fade-duration": 0, "raster-resampling": "nearest" } }, topLayer());
  map.on("idle", typesKey); map.on("mousemove", typesPoint);
}
// the type under a point, from the finest tile that is there
function typeAt(lon, lat) {
  const x = mercX(lon), y = mercY(lat);
  for (let z = clamp(Math.ceil(map.getZoom()), 0, 15); z >= 0; z--) {
    const n = 2 ** z, X = (x % 1 + 1) % 1 * n, Y = y * n, t = VIEW.types.get(z + "/" + Math.floor(X) + "/" + Math.floor(Y));
    if (t) return t[Math.floor(Y % 1 * 512) * 512 + Math.floor(X % 1 * 512)];
  }
  return 0;
}
function typesKey() {
  const box = $("grKey"), K = window.OWA_ROCKS; if (tool !== "rock" || !box || !K) return;
  const cv = map.getCanvas(), W = cv.clientWidth, H = cv.clientHeight, n = new Uint32Array(16);
  for (let j = 0; j < 44; j++) for (let i = 0; i < 70; i++) { const p = map.unproject([(i + 0.5) / 70 * W, (j + 0.5) / 44 * H]); if (Math.abs(p.lat) < 85) n[typeAt(p.lng, p.lat)]++; }
  const any = n.slice(1).some(Boolean);
  box.querySelectorAll("[data-type]").forEach((d) => d.classList.toggle("off", any && !n[+d.dataset.type]));
  const say = $("grSay"); if (say) say.textContent = !any && K.state.asked && K.state.failed >= K.state.asked ? t_("The world map of the rocks did not answer. Try again in a moment, or choose the original maps.") : "";
}
function typesPoint(e) {
  const t = typeAt(e.lngLat.lng, e.lngLat.lat); if (t === VIEW.on) return;
  VIEW.on = t;
  const box = $("grKey"); if (!box) return;
  box.querySelectorAll("[data-type]").forEach((d) => d.classList.toggle("on", +d.dataset.type === t));
}

// ---------- the key: what the colours on the screen mean
// None of the three maps publishes a key for its picture. So the picture itself is read: every colour that covers a part of
// the view is taken at spots where it lies, and the rock is asked at exactly those spots.
const KEY = { seq: 0, soon: 0, pic: null };
const KEY_MAX = 14, SRC_ID = [null, null, "fr", "ch"]; // number of a source in the picture: 1 Macrostrat, 2 BRGM, 3 GeoCover
const tileUrl = (t, z, x, y) => {
  const n = 2 ** z, k = CIRC / n, w = x * k - CIRC / 2, top = CIRC / 2 - y * k;
  return t.replace("{z}", z).replace("{x}", ((x % n) + n) % n).replace("{y}", y).replace("{bbox-epsg-3857}", [w, top - k, w + k, top].join(","));
};
async function pixels(bitmapOf, w, h) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const c = cv.getContext("2d", { willReadFrequently: true }); c.imageSmoothingEnabled = false;
  await bitmapOf(c);
  return c.getImageData(0, 0, w, h).data;
}
const bitmap = (blob) => createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
// the pictures of one map over the view, put together; null when none of them could be read
async function picture(src, z, X0, Y0, nx, ny) {
  let got = 0;
  const d = await pixels((c) => Promise.all(Array.from({ length: nx * ny }, async (_, k) => {
    const x = X0 + k % nx, y = Y0 + ((k / nx) | 0), b = src.bounds, n = 2 ** z;
    if (y < 0 || y >= n || (b && (lonOfX((x + 1) / n) < b[0] || lonOfX(x / n) > b[2] || latOfY(y / n) < b[1] || latOfY((y + 1) / n) > b[3]))) return;
    try {
      const r = await fetch(tileUrl(src.tiles[0], z, x, y)); if (!r.ok) return;
      c.drawImage(await bitmap(await r.blob()), (k % nx) * 256, ((k / nx) | 0) * 256, 256, 256); got++;
    } catch (e) { /* one tile less */ }
  })), nx * 256, ny * 256);
  return got ? d : null;
}
async function readPicture() {
  const b = map.getBounds(), c = map.getCenter(), zoom = map.getZoom(), half = Math.min(0.5, 3 / 2 ** zoom); // tilted in 3D the view reaches far: only what is near counts
  const x0 = Math.max(mercX(b.getWest()), mercX(c.lng) - half), x1 = Math.min(mercX(b.getEast()), mercX(c.lng) + half);
  const y0 = Math.max(0, mercY(Math.min(85, b.getNorth())), mercY(c.lat) - half), y1 = Math.min(1, mercY(Math.max(-85, b.getSouth())), mercY(c.lat) + half);
  const z = clamp(Math.floor(zoom), 1, 16), n = 2 ** z, X0 = Math.floor(x0 * n), Y0 = Math.floor(y0 * n), nx = Math.floor(x1 * n - 1e-9) - X0 + 1, ny = Math.floor(y1 * n - 1e-9) - Y0 + 1;
  const W = nx * 256, H = ny * 256, rgb = new Uint32Array(W * H); // source << 24 | colour; 0 = nothing read
  const box = [x0, y0, x1, y1].map((v, i) => clamp(Math.round((v * n - (i % 2 ? Y0 : X0)) * 256), 0, i % 2 ? H : W));
  let open = (box[2] - box[0]) * (box[3] - box[1]);
  const all = open;
  for (let k = 3; k >= 1 && open > all * 0.03; k--) { // the map drawn on top first; the ones below only where it leaves the view open
    const [, src, from] = ROCK_LAYERS[k - 1];
    if (zoom < from || z > (src.maxzoom || 22) && k > 1) continue;
    const zz = Math.min(z, src.maxzoom || 22), f = 2 ** (z - zz); // beyond its last zoom a map is drawn enlarged
    const d = f === 1 ? await picture(src, z, X0, Y0, nx, ny) : await enlarged(src, zz, f, X0, Y0, nx, ny);
    if (!d) continue;
    for (let y = box[1]; y < box[3]; y++) for (let q = y * W + box[0], e = y * W + box[2]; q < e; q++) if (!rgb[q] && d[q * 4 + 3] > 250) {
      rgb[q] = (k << 24 | d[q * 4] << 16 | d[q * 4 + 1] << 8 | d[q * 4 + 2]) >>> 0; open--;
    }
  }
  return { rgb, W, H, box, z, n, X0, Y0 };
}
async function enlarged(src, zz, f, X0, Y0, nx, ny) {
  const U = Math.floor(X0 / f), V = Math.floor(Y0 / f), mx = Math.floor((X0 + nx - 1) / f) - U + 1, my = Math.floor((Y0 + ny - 1) / f) - V + 1;
  const d = await picture(src, zz, U, V, mx, my); if (!d) return null;
  const W = nx * 256, H = ny * 256, out = new Uint8ClampedArray(W * H * 4), a = new Uint32Array(d.buffer), o = new Uint32Array(out.buffer), w = mx * 256;
  for (let y = 0; y < H; y++) { const j = Math.floor((y + Y0 * 256) / f) - V * 256; for (let x = 0; x < W; x++) o[y * W + x] = a[j * w + Math.floor((x + X0 * 256) / f) - U * 256]; }
  return out;
}
// the colours that cover a part of the view, largest first, each with spots well inside it
function coloursOf(P, spots) {
  const { rgb, W, box } = P, n = new Map();
  let flat = 0;
  const x0 = box[0], x1 = box[2] - 1, y1 = box[3] - 1;
  for (let y = box[1]; y < y1; y++) for (let x = x0; x < x1; x++) {
    const q = y * W + x, v = rgb[q];
    if (v && rgb[q + 1] === v && rgb[q + W] === v) { flat++; n.set(v, (n.get(v) || 0) + 1); } // lines, letters and hatching are thinner than that
  }
  const list = [];
  for (const [v, k] of [...n].sort((a, b) => b[1] - a[1])) {
    if (k < flat * 0.004) break;
    if (list.length < KEY_MAX) list.push({ v, n: k, also: [v], at: [] });
  }
  for (const c of list) {
    for (const D of [6, 3, 1]) { // as far from the edges as the patch allows
      const ok = [];
      for (let y = box[1] + D; y < box[3] - D; y += 2) for (let x = box[0] + D; x < box[2] - D; x += 2) {
        const q = y * W + x;
        let all = rgb[q] === c.v;
        for (let d = 1; all && d <= D; d++) all = rgb[q - d] === c.v && rgb[q + d] === c.v && rgb[q - d * W] === c.v && rgb[q + d * W] === c.v;
        if (all) ok.push(q);
      }
      if (D < 6 && Math.max(c.v >> 16 & 255, c.v >> 8 & 255, c.v & 255) < 80) break; // the black lines between two rocks
      if (ok.length) { const m = Math.min(spots(c.v >>> 24), ok.length); c.at = Array.from({ length: m }, (_, i) => ok[Math.floor((i + 0.5) / m * ok.length)]); break; }
    }
  }
  return list.filter((c) => c.at.length);
}
const spotLL = (P, q) => [lonOfX(((q % P.W + 0.5) / 256 + P.X0) / P.n), latOfY((Math.floor(q / P.W) + 0.5) / 256 / P.n + P.Y0 / P.n)];
const near3 = (v, w) => Math.abs((v >> 16 & 255) - (w >> 16 & 255)) + Math.abs((v >> 8 & 255) - (w >> 8 & 255)) + Math.abs((v & 255) - (w & 255));
function keySoon() { clearTimeout(KEY.soon); KEY.seq++; KEY.pic = null; const box = $("grKey"); if (box) box.style.opacity = 0.45; KEY.soon = setTimeout(keyDraw, 500); }
async function keyDraw() {
  const mine = ++KEY.seq, now = () => mine === KEY.seq && tool === "rock" ? $("grKey") : null;
  if (!$("grKey").innerHTML) $("grKey").innerHTML = "<p>" + t_("Reading the colours…") + "</p>";
  try {
    const P = await readPicture(); if (!now()) return;
    const list = coloursOf(P, (k) => k === 2 ? 15 : k === 3 ? 1 : 2);
    const rows = (await Promise.all(list.map(async (c) => {
      const k = c.v >>> 24, by = new Map();
      (await Promise.all(c.at.map((q) => rockAt(...spotLL(P, q), SRC_ID[k] || "world", k === 1 ? P.z > 8 ? 0 : P.z > 5 ? 1 : P.z > 2 ? 2 : 3 : 0).catch(() => null)))).filter(Boolean).forEach((u) => {
        const id = k === 1 ? ageText(u) || u.name : u.name + "|" + u.text; if (!by.has(id)) by.set(id, { u, n: 0 }); by.get(id).n++;
      });
      const us = [...by.values()].sort((a, b) => b.n - a.n), all = us.reduce((s, x) => s + x.n, 0);
      if (us.length > 2 && us[0].n + us[1].n < all * 0.7) return { c, k, us: [] }; // it lies on every kind of rock: a sign or a line, not a rock
      return { c, k, us: us.filter((x, i) => !i || x.n >= all * 0.3).slice(0, 2).map((x) => x.u) };
    }))).filter((r) => r.us.length).filter((r, i, a) => { // two shades of one colour with the same rock are one row
      const id = (x) => x.k + x.us.map((u) => u.name + u.text + (x.k === 1 ? ageText(u) : "")).join("|"), one = a.slice(0, i).find((x) => !x.gone && id(x) === id(r) && near3(x.c.v, r.c.v) < 12);
      if (one) { one.c.also.push(r.c.v); r.gone = true; }
      return !one;
    });
    const box = now(); if (!box) return;
    KEY.pic = { ...P, row: new Map(rows.flatMap((r, i) => r.c.also.map((v) => [v, i]))) };
    KEY.on = null; box.style.opacity = 1;
    const refs = await Promise.all([...new Set(rows.map((r) => r.k))].map((k) => k === 1 ? MACRO : rockRef(SRC_ID[k])));
    if (!now()) return;
    box.innerHTML = rows.length ? '<div class="rk-list rk-key">' + rows.map((r, i) => '<div data-key="' + i + '"><i style="--c:#' + (r.c.v & 0xffffff).toString(16).padStart(6, "0") + '"></i><span>' + r.us.map((u) => keyText(u, r.k)).join("") + "</span></div>").join("") + "</div>" : "<p>" + t_("The colours could not be read here. Click the map to read the rock at a point.") + "</p>";
    $("grRefs").innerHTML = refs.join("; ");
  } catch (e) { console.warn("key", e); const box = now(); if (box) box.style.opacity = 1, box.innerHTML = "<p>" + t_("The colours could not be read here. Click the map to read the rock at a point.") + "</p>"; }
}
// Macrostrat colours by age, so the age leads; the other two draw each formation in its own colour
const cut = (s, n) => s.length > n ? s.slice(0, n - 2).replace(/\s+\S*$/, "") + "…" : s;
function keyText(u, k) {
  const age = ageText(u), lead = k === 1 && age ? age : u.name || t_("Not named"), more = k === 1 && age ? u.name : u.text;
  return "<b>" + esc(lead) + "</b>" + (more && more !== lead ? '<span class="note" title="' + esc(more) + '">' + esc(cut(more, 110)) + "</span>" : "");
}
// the row of the colour under the pointer
function keyPoint(e) {
  const P = KEY.pic; if (!P || tool !== "rock") return;
  const x = Math.floor((mercX(e.lngLat.lng) * P.n - P.X0) * 256), y = Math.floor((mercY(e.lngLat.lat) * P.n - P.Y0) * 256);
  let i = null;
  if (x >= 0 && y >= 0 && x < P.W && y < P.H) for (const [a, b] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const v = P.rgb[(y + b) * P.W + x + a]; if (P.row.has(v)) { i = P.row.get(v); break; } }
  if (i === KEY.on) return;
  KEY.on = i;
  const box = $("grKey"); if (!box) return;
  box.querySelectorAll(".on").forEach((n) => n.classList.remove("on"));
  const row = i == null ? null : box.querySelector('[data-key="' + i + '"]'), list = row && row.parentNode;
  if (row) { row.classList.add("on"); if (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop - list.offsetTop - 20; }
}

// ---------- France at 1:50,000: which formation is mapped at a point (web/data/geol-fr.*, pipeline/fr_geology.py)
const FR = { tiles: new Map(), units: null };
const frUnits = () => FR.units || (FR.units = getJson(G.dataUrl("geol-fr.json")).then((j) => j.units).catch((e) => { FR.units = null; throw e; }));
// the numbers of the formations on a zoom-12 tile, or null where there is none
function frTile(x, y) {
  const key = x + "/" + y;
  if (!G.archive || x < 1988 || x > 2158 || y < 1370 || y > 1532) return Promise.resolve(null);
  if (!FR.tiles.has(key)) FR.tiles.set(key, (async () => {
    const t = await (await G.archive("geol-fr.pmtiles")).getZxy(12, x, y); if (!t) return null;
    const im = await bitmap(new Blob([t.data], { type: "image/png" })), d = await pixels((c) => c.drawImage(im, 0, 0), 256, 256);
    return Uint16Array.from({ length: 65536 }, (_, i) => d[i * 4] << 8 | d[i * 4 + 1]);
  })().catch((e) => { FR.tiles.delete(key); throw e; }));
  return FR.tiles.get(key);
}
async function frTypes(x, y) {
  const t = await frTile(x, y); if (!t) return null;
  const u = await frUnits(), of = FR.types || (FR.types = Uint8Array.from([0, ...u.map((k) => window.OWA_ROCKS.typeFr(k[0], k[1]))]));
  return Uint8Array.from(t, (id) => of[id]);
}
async function frAt(lon, lat) {
  const X = mercX(lon) * 4096, Y = mercY(lat) * 4096, x = Math.floor(X), y = Math.floor(Y);
  const t = await frTile(x, y), id = t ? t[((Y - y) * 256 | 0) * 256 + ((X - x) * 256 | 0)] : 0;
  if (!id) return null;
  const u = (await frUnits())[id - 1]; if (!u) return null;
  const words = rockWords(u[1]);
  return { name: words || u[1], text: words ? u[1] : "", b_age: null, kind: kindOf((K) => K.typeFr(u[0], u[1])), src: "fr" };
}
// the French words for rocks in a description, in the reader's language. Only what the text names, in its order.
const ROCK_WORDS = [
  [/\bcraies?\b/, N_("Chalk")], [/\bcalcaires?\b/, N_("Limestone")], [/\b(marnes?|marno)\b/, N_("Marl")], [/\b(argiles?|argilo)\b/, N_("Clay")], [/\blimons?\b/, N_("Silt")],
  [/\b(sables?|sablo)\b/, N_("Sand")], [/\bgres\b/, N_("Sandstone")], [/\b(graviers?|galets?|cailloutis|graves)\b/, N_("Gravel")], [/\bdolomies?\b/, N_("Dolomite")],
  [/\b(conglomerats?|poudingues?)\b/, N_("Conglomerate")], [/\bbreches?\b/, N_("Breccia")], [/\bmolasses?\b/, N_("Molasse")], [/\bflysch\b/, N_("Flysch")], [/\bloess\b/, N_("Loess")],
  [/\balluvions?\b/, N_("River deposits")], [/\bcolluvions?\b/, N_("Slope wash")], [/\beboulis\b/, N_("Scree")], [/\b(moraines?|morainiques?)\b/, N_("Moraine")],
  [/\b(granites?|leucogranites?|monzogranites?|leucomonzogranites?|microgranites?|granodiorites?)\b/, N_("Granite")], [/\b(gneiss|orthogneiss|paragneiss)\b/, N_("Gneiss")],
  [/\b(schistes?|micaschistes?)\b/, N_("Schist")], [/\bquartzites?\b/, N_("Quartzite")], [/\bbasaltes?\b/, N_("Basalt")], [/\brhyolites?\b/, N_("Rhyolite")], [/\bgypses?\b/, N_("Gypsum")],
  [/\bsilex\b/, N_("Flint")], [/\btourbes?\b/, N_("Peat")], [/\b(lacs?|etangs?|cours d.eau)\b/, N_("Water")],
];
function rockWords(s) {
  const t = String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\b(?:reposant|recouvrant|surmontant|remaniant)\b/)[0];
  const got = ROCK_WORDS.map(([re, w]) => [t.search(re), w]).filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => t_(x[1]));
  return got.map((w, i) => i && /^[A-Z]/.test(w) && !/^de/i.test(LOCALE) ? w[0].toLowerCase() + w.slice(1) : w).join(", ");
}

const ROCKS = new Map(), REFS = new Map(), SCALE = { large: 0, medium: 1, small: 2, tiny: 3 };
const inSwiss = (lon, lat) => lon > 5.95 && lon < 10.5 && lat > 45.8 && lat < 47.82;
const getJson = async (u) => { const c = new AbortController(), k = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error(u + " " + r.status); return await r.json(); } finally { clearTimeout(k); } };
// "limestone [50.0%..95.0%]; sandstone [5.0%..50.0%]" and "Major:{sandstone}, Minor{claystone,limestone}" -> a readable list, the most common rock first
function lithText(s) {
  s = String(s || "").trim();
  const m = s.match(/Major:?\{([^}]*)\}(?:,?\s*Minor:?\{([^}]*)\})?/i);
  if (m) return (m[1] + (m[2] ? "," + m[2] : "")).split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5).join(", ");
  if (/\[[\d.]+%/.test(s)) return s.split(";").map((x) => { const q = x.match(/^(.*?)\s*\[([\d.]+)%?\.\.([\d.]+)%?\]/); return q ? [q[1].trim().toLowerCase(), +q[3]] : [x.trim().toLowerCase(), 0]; }).sort((a, b) => b[1] - a[1]).map((x) => x[0]).filter(Boolean).slice(0, 4).join(", ");
  return s;
}
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
function ageText(u) {
  if (u.b_age == null) return u.age || "";
  const name = u.b_int && u.t_int && u.b_int !== u.t_int ? u.b_int + " – " + u.t_int : u.b_int || "";
  const old = u.b_age < 1 ? t_("younger than {n} years", { n: fmtN(Math.round(u.b_age * 1e5) * 10) })
    : t_("{a} to {b} million years old", { a: fmtN(u.t_age, u.t_age < 10 ? 1 : 0), b: fmtN(u.b_age, u.b_age < 10 ? 1 : 0) });
  return (name ? name + ", " : "") + old;
}
// only: one of the maps ("fr", "ch", "world"); without it the most detailed one that covers the point
// detail: the scale Macrostrat draws at a zoom (0 large from zoom 9, 1 medium, 2 small, 3 tiny up to zoom 2)
async function rockAt(lon, lat, only = "", detail = 0) {
  if (G.rocks) await G.rocks().catch(() => {});
  const key = lon.toFixed(4) + "," + lat.toFixed(4) + only + detail;
  if (!ROCKS.has(key)) ROCKS.set(key, (async () => {
    if (inSwiss(lon, lat) && (!only || only === "ch")) {
      const fr = /^(fr|it|es|pt)/i.test(LOCALE);
      const j = await getJson("https://api3.geo.admin.ch/rest/services/all/MapServer/identify?geometry=" + lon.toFixed(5) + "," + lat.toFixed(5) +
        "&geometryType=esriGeometryPoint&layers=all:ch.swisstopo.geologie-geocover&mapExtent=0,0,0,0&imageDisplay=0,0,0&tolerance=0&sr=4326&returnGeometry=false&lang=" + (fr ? "fr" : "de")).catch(() => null);
      // the layer holds points and lines too: the rock is the entry that names a lithology or a formation
      const a = j && (j.results || []).map((r) => r.attributes || {}).find((x) => x.litho_de || x.litho_fr || x.description_de || x.description_fr);
      const q = (k) => a[k + (fr ? "_fr" : "_de")] || a[k + "_de"] || a[k + "_fr"] || "";
      if (a) return { name: q("description"), text: q("litho"), age: q("chrono"), b_age: null, kind: kindOf((K) => K.typeFr("", [a.litho_fr, a.description_fr].filter(Boolean).join(". "))), src: "ch" };
    }
    if (only === "ch") return null;
    const f = only === "world" ? null : await frAt(lon, lat).catch((e) => { console.warn("geol-fr", e); return null; });
    if (f || only === "fr") return f;
    const j = await getJson("https://macrostrat.org/api/v2/geologic_units/map?lat=" + lat.toFixed(5) + "&lng=" + lon.toFixed(5));
    const list = (j.success && j.success.data) || [];
    const said = list.filter((x) => x.name || x.lith || x.descrip), fit = said.filter((x) => (SCALE[x.scale] ?? 9) >= detail);
    const u = (fit.length ? fit : said).sort((a, b) => (SCALE[a.scale] ?? 9) - (SCALE[b.scale] ?? 9))[0];
    if (!u) return null;
    const lith = lithText(u.lith), name = String(u.name || "").replace(/\s+\d{3,}$/, "").trim();
    return { name: cap(name || lith), text: [name && lith && !name.toLowerCase().includes(lith.toLowerCase()) ? cap(lith) : "", u.descrip].filter(Boolean).join(". ").replace(/[;\s.]+$/, ""),
      b_int: u.b_int_name, t_int: u.t_int_name, b_age: u.b_age, t_age: u.t_age, kind: kindOf((K) => K.typeWorld(u)), src: u.source_id };
  })().catch((e) => { ROCKS.delete(key); throw e; }));
  return ROCKS.get(key);
}
async function rockRef(id) {
  if (id === "ch") return 'GeoCover, <a href="https://www.geologieportal.ch" target="_blank" rel="noopener">swisstopo</a>';
  if (id === "fr") return t_("Geological map 1:50,000") + ', <a href="https://www.brgm.fr" target="_blank" rel="noopener">BRGM</a>, BD Charm-50 (2019)';
  if (!REFS.has(id)) REFS.set(id, getJson("https://macrostrat.org/api/v2/defs/sources?source_id=" + (+id)).then((j) => {
    const s = j.success && j.success.data && j.success.data[0];
    if (!s) return MACRO;
    const t = esc([s.ref_title || s.name, [s.ref_source || s.authors, s.ref_year].filter(Boolean).join(", ")].filter(Boolean).join(". "));
    return (/^https?:\/\//.test(s.url || "") ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + t + "</a>" : t) + ", " + t_("via {name}", { name: MACRO });
  }).catch(() => MACRO));
  return REFS.get(id);
}
// the swatch has the colour of the rock type, the same as on the map
const kindOf = (f) => { const K = window.OWA_ROCKS, k = K ? f(K) : 0; return k && k < K.WATER ? k : 0; };
const kindColour = (u) => u.kind && window.OWA_ROCKS ? window.OWA_ROCKS.TYPES[u.kind - 1][1] : "var(--bg4)";
const rockRow = (u, right) => '<div><i style="background:' + kindColour(u) + '"></i><span><b>' + esc(u.name || t_("Not named")) + "</b>" + (right ? ' <span class="num">' + right + "</span>" : "") +
  (u.text ? '<span class="note">' + esc(u.text.length > 230 ? u.text.slice(0, 228).replace(/\s+\S*$/, "") + "…" : u.text) + "</span>" : "") + (ageText(u) ? '<span class="note">' + esc(ageText(u)) + "</span>" : "") + "</span></div>";
async function rockClick(ll) {
  const box = $("grRock"), mine = (rockClick.n = (rockClick.n || 0) + 1);
  if (!box) return;
  box.innerHTML = "<p>" + t_("Reading the geological map…") + "</p>";
  try {
    const u = await rockAt(ll.lng, ll.lat), ref = u ? await rockRef(u.src) : "";
    if (mine !== rockClick.n || !$("grRock")) return;
    $("grRock").innerHTML = u ? '<div class="rk-list">' + rockRow(u) + '</div><p class="note" style="margin-top:6px">' + ref + "</p>" : "<p>" + t_("No geological unit is mapped at this point.") + "</p>";
  } catch (e) { if (mine === rockClick.n && $("grRock")) $("grRock").innerHTML = "<p>" + t_("The geological map did not answer. Try again in a moment.") + "</p>"; }
}
// up to five points well spread inside the outline
function insidePoints(id, b, c) {
  const polys = G.geometryFor(id).flatMap((g) => g.type === "Polygon" ? [g.coordinates] : g.coordinates);
  const inRing = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
  const inside = (x, y) => polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));
  const pts = [];
  if (polys.length && b) for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const x = b[0] + (i + 0.5) / 9 * (b[2] - b[0]), y = b[1] + (j + 0.5) / 9 * (b[3] - b[1]); if (inside(x, y)) pts.push([x, y]); }
  if (!pts.length) return [c];
  // the first in the middle, each next one as far as possible from those already taken
  const d = (p, q) => Math.hypot((p[0] - q[0]) * Math.cos(c[1] * R), p[1] - q[1]);
  const out = [pts.reduce((m, p) => d(p, c) < d(m, c) ? p : m)];
  while (out.length < 5 && out.length < pts.length) out.push(pts.filter((p) => !out.includes(p)).reduce((m, p) => Math.min(...out.map((q) => d(p, q))) > Math.min(...out.map((q) => d(m, q))) ? p : m));
  return out;
}
async function rockSection(p, d, rec, ok) {
  const box = () => ok() ? $("rock-sec") : null, b = rec && rec[6];
  const lon = d.lon ?? (b ? (b[0] + b[2]) / 2 : null), lat = d.lat ?? (b ? (b[1] + b[3]) / 2 : null);
  const km = b ? Math.hypot((b[2] - b[0]) * 111 * Math.cos((lat || 0) * R), (b[3] - b[1]) * 111) : 0;
  if (lon == null || km > 60) return;   // a whole region has no single rock: the bedrock shares lower down speak for it
  try {
    await G.idle();
    if (!box()) return;
    const pts = d.outline_quality === "point" ? [[lon, lat]] : insidePoints(p.id, b, [lon, lat]);
    const got = (await Promise.all(pts.map(([x, y]) => rockAt(x, y).catch(() => null)))).filter(Boolean);
    if (!got.length || !box()) return;
    const by = new Map();
    got.forEach((u) => { const k = u.src + "|" + u.name; if (!by.has(k)) by.set(k, { u, n: 0 }); by.get(k).n++; });
    const rows = [...by.values()].sort((a, z) => z.n - a.n);
    const refs = [...new Set(await Promise.all([...new Set(rows.map((r) => r.u.src))].map(rockRef)))];
    const el = box();
    if (!el) return;
    el.hidden = false;
    el.innerHTML = "<h3>" + t_("Rock under the place") + '</h3><div class="rk-list">' + rows.map((r) => rockRow(r.u, got.length > 1 ? t_("{n} of {m} points", { n: r.n, m: got.length }) : "")).join("") + "</div>" +
      '<p class="note">' + (got.length > 1 ? t_("Read at {n} points inside the outline, in the words of the map.", { n: got.length }) : t_("Read at the centre of the place, in the words of the map.")) + " " + refs.join("; ") + "</p>" +
      '<div class="gr-acts"><button class="mini-btn" data-ground="rock" aria-pressed="' + (tool === "rock") + '">' + t_("Show the geological map") + "</button></div>";
  } catch (e) { console.warn("rock", e); }
}

// ---------- the cross-section
const SEC = { a: null, b: null, dot: null, rows: null };
const RANK_C = { grand_cru: "var(--gold)", docg: "var(--gold)", doca: "var(--gold)", pago: "var(--gold)", premier_cru: "var(--copper)" };
const line = (cs) => ({ type: "FeatureCollection", features: [...(cs.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: cs } }] : []),
  ...cs.map((c) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: c } }))] });
function secLine() {
  const cs = [SEC.a, SEC.b].filter(Boolean), s = map.getSource("gr-line");
  if (s) return s.setData(line(cs));
  map.addSource("gr-line", { type: "geojson", data: line(cs) });
  map.addSource("gr-dot", { type: "geojson", data: line([]) });
  map.addLayer({ id: "gr-line", type: "line", source: "gr-line", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#fff8ea", "line-width": 2.2, "line-dasharray": [2, 1.4] } });
  map.addLayer({ id: "gr-ends", type: "circle", source: "gr-line", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 5, "circle-color": "#fff8ea", "circle-stroke-color": "#0b0b0d", "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "gr-dot", type: "circle", source: "gr-dot", paint: { "circle-radius": 6, "circle-color": "#e7c06a", "circle-stroke-color": "#0b0b0d", "circle-stroke-width": 1.5 } });
}
function secShell(body) {
  show("section", '<div class="gr-h"><h3>' + t_("Cross-section") + "</h3>" + (SEC.b ? '<button class="gr-b" data-gr="again">' + t_("New line") + "</button>" : "") + X + "</div>" + body);
  map.getCanvas().style.cursor = "crosshair";
}
function sectionOpen(auto) {
  if (tool === "section" && !auto) return stop();
  SEC.a = SEC.b = null;
  const c = auto && G.current;
  if (c && c.rec && c.rec[6]) {
    // through the middle of the place, down its slope: the way the ground faces, measured ahead of time
    const b = c.rec[6], t = c.d.terrain || {}, lat = c.d.lat ?? (b[1] + b[3]) / 2, lon = c.d.lon ?? (b[0] + b[2]) / 2;
    const km = clamp(1.7 * Math.hypot((b[2] - b[0]) * 111 * Math.cos(lat * R), (b[3] - b[1]) * 111), 1.6, 24), az = (t.asp != null ? t.asp : 90) * R;
    const at = (k) => [lon + Math.sin(az) * k / (111.32 * Math.cos(lat * R)), lat + Math.cos(az) * k / 110.57];
    SEC.a = at(-km / 2); SEC.b = at(km / 2);
    secShell("<p>" + t_("Measuring the ground…") + "</p>"); secLine();
    const bb = [[Math.min(SEC.a[0], SEC.b[0]), Math.min(SEC.a[1], SEC.b[1])], [Math.max(SEC.a[0], SEC.b[0]), Math.max(SEC.a[1], SEC.b[1])]];
    if (G.is3d) G.set3d(false);
    map.fitBounds(bb, { padding: G.fitPad(), duration: REDUCED ? 0 : 900 });
    map.once("idle", () => { if (tool === "section" && SEC.b) secMeasure(); });
    return;
  }
  secShell("<p>" + t_("Click where the line starts, then where it ends.") + "</p>"); secLine();
}
function secAgain() {
  SEC.a = SEC.b = SEC.rows = null; secLine();
  if (map.getSource("gr-dot")) map.getSource("gr-dot").setData(line([]));
  secShell("<p>" + t_("Click where the line starts, then where it ends.") + "</p>");
}
function secClick(ll) {
  if (SEC.b) return;
  if (!SEC.a) { SEC.a = [ll.lng, ll.lat]; secLine(); secShell("<p>" + t_("Now click where the line ends.") + "</p>"); return; }
  SEC.b = [ll.lng, ll.lat]; secLine(); secShell("<p>" + t_("Measuring the ground…") + "</p>"); secMeasure();
}
// the outlines overlap: a grand cru also lies in its village and, by law, in the village's premier cru. The section
// names the highest rank first, then the most precise outline.
const LEVEL = { vineyard: 0, subzone: 1, appellation: 2, region: 3 };
function under(q) {
  // places of the same level nest too (Rutherford in Napa Valley): the smaller one names the ground
  const size = (f) => { const r = byId.get(f.properties.id), b = r && r[6]; return b ? Math.min(0.99, (b[2] - b[0]) * (b[3] - b[1]) / 100) : 0.99; };
  const v = (f) => (TOP.includes(f.properties.rank) ? 0 : 10) + (LEVEL[f.properties.level] ?? 5) + size(f);
  return map.queryRenderedFeatures(q, { layers: G.pickLayers() }).filter((f) => f.properties.id).reduce((m, f) => !m || v(f) < v(m) ? f : m, null);
}
async function secMeasure() {
  const [a, b] = [SEC.a, SEC.b], N = 220, xa = mercX(a[0]), ya = mercY(a[1]), xb = mercX(b[0]), yb = mercY(b[1]);
  const lat = (a[1] + b[1]) / 2, len = Math.hypot(xb - xa, yb - ya) * CIRC * Math.cos(lat * R);
  try {
    if (len < 60) { SEC.b = null; secLine(); return secShell("<p>" + t_("The line is too short. Click farther away.") + "</p>"); }
    const bx = [Math.min(xa, xb), Math.min(ya, yb), Math.max(xa, xb), Math.max(ya, yb)];
    const P = await patch(zoomFor(...bx, 9, DEM_MAX), ...bx);
    if (tool !== "section" || SEC.b !== b) return;
    const rows = Array.from({ length: N + 1 }, (_, k) => { const u = k / N, x = xa + (xb - xa) * u, y = ya + (yb - ya) * u, ll = [lonOfX(x), latOfY(y)]; return { d: len * u, e: smooth(P, x, y), ll, f: null }; }).filter((r) => r.e > -500);
    if (rows.length < 20) throw new Error("no elevation");
    // the place under each point, as the map draws it now (the most precise outline wins, as for a click)
    const cv = map.getCanvas();
    rows.forEach((r) => { const q = map.project(r.ll); if (q.x >= 0 && q.y >= 0 && q.x <= cv.clientWidth && q.y <= cv.clientHeight) { const f = under(q); if (f) r.f = f.properties; } });
    SEC.rows = rows; secDraw(rows, len);
  } catch (e) { console.warn("section", e); if (tool === "section") secShell("<p>" + t_("The elevation tiles could not be loaded right now.") + "</p>"); }
}
function secDraw(rows, len) {
  const W = 580, H = 186, L = 36, B = 40, T = 12, lo = Math.min(...rows.map((r) => r.e)), hi = Math.max(...rows.map((r) => r.e)), span = Math.max(20, hi - lo);
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => span / s <= 4) || 1000, y0 = Math.floor(lo / step) * step, y1 = Math.max(y0 + step, Math.ceil(hi / step) * step);
  const px = (d) => L + d / len * (W - L - 6), py = (e) => H - B - (e - y0) / (y1 - y0) * (H - B - T);
  let grid = ""; for (let v = y0; v <= y1; v += step) grid += '<path d="M' + L + " " + py(v).toFixed(1) + "H" + (W - 6) + '" style="stroke:var(--line)"/><text x="' + (L - 5) + '" y="' + (py(v) + 3).toFixed(1) + '" text-anchor="end">' + fmtN(v) + "</text>";
  const pts = rows.map((r) => px(r.d).toFixed(1) + " " + py(r.e).toFixed(1));
  // the stretches of one place, and the ground under each in its colour
  const runs = []; rows.forEach((r, i) => { const id = r.f ? r.f.id : "", z = runs[runs.length - 1]; if (z && z.id === id) z.to = i; else runs.push({ id, f: r.f, from: i, to: i }); });
  let bands = "", labels = "", lastX = -99;
  runs.filter((z) => z.f).forEach((z) => {
    const to = Math.min(rows.length - 1, z.to + 1), c = RANK_C[z.f.rank] || "var(--parchment)", xa = px(rows[z.from].d), xb = px(rows[to].d);
    bands += '<path d="M' + xa.toFixed(1) + " " + (H - B) + "L" + pts.slice(z.from, to + 1).join("L") + "L" + xb.toFixed(1) + " " + (H - B) + 'Z" style="fill:' + c + '" fill-opacity=".34"/><path d="M' + xa.toFixed(1) + " " + (H - B + 3) + "H" + xb.toFixed(1) + '" style="stroke:' + c + '" stroke-width="3"/>';
    const mid = (xa + xb) / 2, name = z.f.name || "", w = name.length * 5.2;
    if (mid - w / 2 > lastX + 6 && xb - xa > 9) { const x = clamp(mid, L + w / 2, W - 6 - w / 2); labels += '<text class="pl" x="' + x.toFixed(1) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + esc(name) + "</text>"; lastX = x + w / 2; }
  });
  const km = len / 1000, ks = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find((s) => km / s <= 6) || 100;
  let ticks = ""; for (let k = 0; k <= km + 1e-6; k += ks) ticks += '<text x="' + px(k * 1000).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + fmtN(k, 2) + (k === 0 ? " km" : "") + "</text>";
  let up = 0, down = 0; for (let i = 1; i < rows.length; i++) { const v = rows[i].e - rows[i - 1].e; if (v > 0) up += v; else down -= v; }
  const f = ((H - B - T) / (y1 - y0)) / ((W - L - 6) / len);
  secShell('<svg id="grSec" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(t_("Height of the ground along the line")) + '">' + grid + '<path d="M' + pts.join("L") + "L" + px(rows[rows.length - 1].d).toFixed(1) + " " + (H - B) + "L" + px(rows[0].d).toFixed(1) + " " + (H - B) + 'Z" style="fill:var(--bg4)" fill-opacity=".8"/>' + bands +
    '<path d="M' + pts.join("L") + '" fill="none" style="stroke:var(--parchment)" stroke-width="1.6" stroke-linejoin="round"/>' + labels + ticks + '<g id="grCur" hidden></g></svg>' +
    '<p id="grAt">' + t_("{km} km, from {a} to {b} m. Heights drawn {f} times larger than lengths.", { km: fmtN(km, 1), a: fmtN(lo), b: fmtN(hi), f: fmtN(f, f < 10 ? 1 : 0) }) + "</p>");
  const svg = $("grSec"), base = $("grAt").innerHTML;
  const move = (e) => {
    const r = svg.getBoundingClientRect(), d = ((e.clientX - r.left) / r.width * W - L) / (W - L - 6) * len, q = rows.reduce((m, x) => Math.abs(x.d - d) < Math.abs(m.d - d) ? x : m), i = rows.indexOf(q);
    const a = rows[Math.max(0, i - 2)], b = rows[Math.min(rows.length - 1, i + 2)], sl = Math.atan(Math.abs(b.e - a.e) / Math.max(1, b.d - a.d)) / R;
    $("grCur").removeAttribute("hidden"); $("grCur").innerHTML = '<path d="M' + px(q.d).toFixed(1) + " " + T + "V" + (H - B) + '" style="stroke:var(--gold)" stroke-dasharray="2 2"/><circle cx="' + px(q.d).toFixed(1) + '" cy="' + py(q.e).toFixed(1) + '" r="4" style="fill:var(--gold)"/>';
    $("grAt").innerHTML = "<b>" + fmtN(q.e) + " m</b> · " + t_("{d}° slope", { d: fmtN(sl, 0) }) + " · " + fmtN(q.d / 1000, 2) + " km" + (q.f ? " · " + esc(q.f.name) + (RANK_LABEL[q.f.rank] ? " (" + esc(RANK_LABEL[q.f.rank]) + ")" : "") : "");
    if (map.getSource("gr-dot")) map.getSource("gr-dot").setData(line([q.ll]));
  };
  svg.onpointermove = move; svg.onpointerdown = move; svg.style.touchAction = "none";
  svg.onpointerleave = () => { if ($("grAt")) { $("grAt").innerHTML = base; $("grCur").innerHTML = ""; } if (map.getSource("gr-dot")) map.getSource("gr-dot").setData(line([])); };
}
function sectionOff() {
  SEC.a = SEC.b = SEC.rows = null; map.getCanvas().style.cursor = "";
  ["gr-dot", "gr-ends", "gr-line"].forEach((l) => map.getLayer(l) && map.removeLayer(l));
  ["gr-dot", "gr-line"].forEach((s) => map.getSource(s) && map.removeSource(s));
}

// ---------- the flight over a region
const FLY = { ids: [], i: 0, play: false, wait: 0, title: "", was3d: false, n: 0 };
const FLY_MAX = 60;
// the classified places of a region, or its largest appellations where nothing is classified, along the longer axis of the region
function flightList(k) {
  const seen = [...G.statsOf(k).seen].map((x) => byId.get(x)).filter((r) => r && r[6] && r[1] !== k && (r[6][0] !== r[6][2] || r[6][1] !== r[6][3]));
  // inside a Deep Region the visitor without an account flies over what is open to everyone
  const open = G.signedIn() ? seen : seen.filter((r) => TOP.includes(r[4]) || !G.deepRegionOf(r[1]));
  const size = (r) => (r[6][2] - r[6][0]) * (r[6][3] - r[6][1]);
  let rs = open.filter((r) => TOP.includes(r[4]));
  const top = rs.length >= 3;
  if (!top) rs = open.filter((r) => r[3] === "appellation" || r[3] === "subzone").sort((a, b) => size(b) - size(a)).slice(0, 25);
  if (rs.length < 3) return { ids: [], top };
  const cx = (r) => (r[6][0] + r[6][2]) / 2, cy = (r) => (r[6][1] + r[6][3]) / 2, ext = (f) => Math.max(...rs.map(f)) - Math.min(...rs.map(f));
  const tall = ext(cy) > ext(cx) * Math.cos(cy(rs[0]) * R);
  rs.sort((a, b) => tall ? cy(b) - cy(a) : cx(a) - cx(b));
  return { ids: rs.slice(0, FLY_MAX).map((r) => r[1]), top };
}
function flightOpen(k) {
  const L = flightList(k);
  if (!L.ids.length) return;
  // built once: the buttons stay in place (and keep the focus) while the texts change from stop to stop
  show("flight", '<div class="gr-h"><h3 id="flyName"></h3><span class="ey" id="flyNo"></span>' + X + '</div><p id="flyFacts"></p><p id="flyNote"></p>' +
    '<div class="gr-f"><button class="gr-b" data-gr="prev" aria-label="' + esc(t_("Previous place")) + '">←</button><button class="gr-b" data-gr="auto"></button><button class="gr-b" data-gr="next" aria-label="' + esc(t_("Next place")) + '">→</button><span class="sp"></span><button class="gr-b" data-gr="open">' + t_("Open this place") + "</button></div>");
  Object.assign(FLY, { ids: L.ids, i: 0, title: O.labelOf(k), play: !REDUCED, was3d: G.is3d, base: O.baseMap, key: k });
  O.setBase("satellite", false);
  if (!G.is3d) G.set3d(true);
  if (!G.mapOnly) { G.setMapOnly(true); FLY.only = true; } else FLY.only = false;
  try { window.va && window.va("event", { name: "flight", data: { region: k } }); } catch (e) {}
  stopAt();
}
async function stopAt() {
  clearTimeout(FLY.wait);
  const mine = ++FLY.n, r = byId.get(FLY.ids[FLY.i]), d = (await O.getDetails(r[2]))[r[1]] || {};
  if (tool !== "flight" || mine !== FLY.n) return;
  const t = d.terrain || {}, facts = [d.outline_area_ha || d.area_ha ? fmtN(d.area_ha ?? d.outline_area_ha, 1) + " ha" : "", t.e ? fmtN(t.e[3]) + "–" + fmtN(t.e[4]) + " m" : "",
    t.s && t.s[0] >= 1 ? t_("{d}° slope", { d: fmtN(t.s[0], 0) }) : "", t.asp != null ? t_("faces {dir}", { dir: SECTORS[Math.round(t.asp / 45) % 8] }) : ""].filter(Boolean).join(" · ");
  const note = d.atlas_note ? t_(d.atlas_note) : "";
  $("flyName").textContent = r[0];
  $("flyNo").textContent = (FLY.i + 1) + " / " + FLY.ids.length;
  $("flyFacts").textContent = [RANK_LABEL[r[4]] || "", r[5], facts].filter(Boolean).join(" · ");
  $("flyNote").textContent = note.length > 260 ? note.slice(0, 258).replace(/\s+\S*$/, "") + "…" : note;
  flyBtn();
  O.markSelected(r[1]);
  const b = r[6], cam = map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 90, bottom: 210, left: 60, right: 60 }, maxZoom: 15 });
  // stand below the slope and look up at it
  const bearing = t.asp != null ? (t.asp + 180) % 360 : map.getBearing();
  const go = { center: [d.lon ?? (b[0] + b[2]) / 2, d.lat ?? (b[1] + b[3]) / 2], zoom: clamp((cam ? cam.zoom : 13) - 0.2, 8, 14.8), bearing, pitch: 60, padding: { top: 0, right: 0, left: 0, bottom: 120 } };
  if (REDUCED) map.jumpTo(go); else map.flyTo({ ...go, duration: 4200, curve: 1.25, essential: true });
  // over real relief a flight lands a little beside its goal, because the ground rises meanwhile: bring the place to the middle
  let tries = 0;
  const land = () => {
    if (tool !== "flight" || mine !== FLY.n) return;
    const q = map.project(go.center), cv = map.getCanvas(), off = Math.hypot(q.x - cv.clientWidth / 2, q.y - (cv.clientHeight - 120) / 2);
    if (off > 50 && tries++ < 3) { map.once("moveend", land); map.panBy([q.x - cv.clientWidth / 2, q.y - (cv.clientHeight - 120) / 2], { duration: REDUCED ? 0 : 700 }); return; }
    O.markSelected(r[1]); next(mine, note);
  };
  map.once("moveend", land);
}
function next(mine, note) {
  if (!FLY.play) return;
  FLY.wait = setTimeout(() => { if (tool === "flight" && mine === FLY.n && FLY.play && !document.hidden) { if (FLY.i + 1 < FLY.ids.length) hop(1); else flyPause(); } }, 3200 + Math.min(260, note.length) * 24);
}
function flyPause() {
  FLY.play = false; clearTimeout(FLY.wait); flyBtn();
}
function flyBtn() {
  const b = el.querySelector('[data-gr="auto"]');
  if (b) { b.textContent = FLY.play ? t_("Pause") : t_("Fly on"); b.classList.toggle("on", FLY.play); b.setAttribute("aria-pressed", String(FLY.play)); }
}
map.on("dragstart", () => { if (tool === "flight" && FLY.play) flyPause(); });
function hop(n) { FLY.i = (FLY.i + n + FLY.ids.length) % FLY.ids.length; stopAt(); }
function flightOff() {
  clearTimeout(FLY.wait); FLY.n++; map.stop(); O.clearSelected();
  map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 });
  if (FLY.only) G.setMapOnly(false); else G.applyLayout();
  if (FLY.base) O.setBase(FLY.base, false);
  if (!FLY.was3d && G.is3d) G.set3d(false);
}

// ---------- buttons
el.addEventListener("click", (e) => {
  const b = e.target.closest("[data-gr]");
  if (!b) return;
  const k = b.dataset.gr;
  if (k === "close") stop();
  else if (k === "view") { if (VIEW.now !== b.dataset.v) rockView(b.dataset.v); }
  else if (k === "play") play();
  else if (k === "again") secAgain();
  else if (k === "prev") hop(-1);
  else if (k === "next") hop(1);
  else if (k === "auto") { if (FLY.play) flyPause(); else { FLY.play = true; hop(1); } }
  else if (k === "open") { const r = byId.get(FLY.ids[FLY.i]); stop(); if (r) O.goTo(r); }
});
function open(name, arg) {
  if (!map.getStyle()) return;
  if (name === "sun") sunOpen();
  else if (name === "rock") rockOpen();
  else if (name === "section") sectionOpen(arg === "here");
  else if (name === "flight") flightOpen(arg);
}
// a click on the map: true when a tool takes it for itself
function click(e) {
  if (tool === "section") { secClick(e.lngLat); return true; }
  if (tool === "rock") rockClick(e.lngLat);
  if (tool === "flight" && FLY.play) flyPause();
  return false;
}
// another place opened while the sun is up: its hours take over
function placeOpened() { if (tool === "sun") sunFacts(); }
window.OWA_GROUND = { open, stop, click, rockSection, placeOpened, flightList, get tool() { return tool; }, _test: { sunAt, light, sunDay, horizon, lithText, patch, SUN, SEC, FLY, KEY, VIEW, frAt, rockWords, coloursOf, typeAt } };
})();

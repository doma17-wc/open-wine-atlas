// Share image of one atlas place: /api/story?id=fr-inao-a166 (or ?q=Corton-Charlemagne)
// Renders a PNG with the place's real outline, open orthophotos where their licence allows reuse,
// and the key facts from the details file. Formats: story (1080x1920, default), post (1080x1350), square (1080x1080).
// Everything is read from web/data inside the function bundle, so it works the same on previews and production.
import fs from "node:fs";
import path from "node:path";
import { PMTiles } from "pmtiles";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { Resvg } from "@resvg/resvg-js";

const ROOT = process.cwd();
const DATA = path.join(ROOT, "web", "data");
const FONTS = path.join(ROOT, "api", "fonts");

const C = { night: "#0b0b0d", land: "#151518", line: "#2a2a31", parchment: "#e6dccb", muted: "#8d877c",
  gold: "#e7c06a", copper: "#cf8f5f", slate: "#9db0c0", vine: "#7f9b6f" };
const TOP = new Set(["grand_cru", "docg", "doca", "pago"]);
const FORMATS = {
  story: { w: 1080, h: 1920, mapH: 1150, fit: [80, 440, 1000, 960], safeTop: 250 },
  post: { w: 1080, h: 1350, mapH: 860, fit: [80, 250, 1000, 700], safeTop: 64 },
  square: { w: 1080, h: 1080, mapH: 1080, fit: [90, 340, 990, 790], safeTop: 64 },
};

// ---------- data, read once per warm function
const cache = new Map();
const once = (k, fn) => (cache.has(k) ? cache.get(k) : (cache.set(k, fn()), cache.get(k)));
const readJSON = (f) => once("json:" + f, () => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")));

class FileSource {
  constructor(file) { this.file = file; this.fd = fs.openSync(file, "r"); }
  getKey() { return this.file; }
  async getBytes(offset, length) {
    const b = Buffer.alloc(length);
    fs.readSync(this.fd, b, 0, length, offset);
    return { data: b.buffer.slice(b.byteOffset, b.byteOffset + length) };
  }
}
const pmtiles = (f) => once("pm:" + f, () => new PMTiles(new FileSource(path.join(DATA, f))));

function findPlace(id, q) {
  const rows = readJSON("search.json");
  if (id) return rows.find((r) => r[1] === id) || null;
  if (!q) return null;
  const k = q.trim().toLowerCase();
  // exact name first, preferring the most specific level, then a prefix match
  const exact = rows.filter((r) => r[0].toLowerCase() === k);
  const order = ["vineyard", "subzone", "appellation", "region", "vineyard_area"];
  exact.sort((a, b) => order.indexOf(a[3]) - order.indexOf(b[3]));
  return exact[0] || rows.find((r) => r[0].toLowerCase().startsWith(k)) || null;
}

// ---------- web mercator
const TILE = 256;
const wx = (lon, z) => ((lon + 180) / 360) * TILE * 2 ** z;
const wy = (lat, z) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z;
};

// ---------- which tiles hold the outline
function vectorSourceFor(rec) {
  const [, , cc, level, , , bbox] = rec;
  const cx = (bbox[0] + bbox[2]) / 2, cy = (bbox[1] + bbox[3]) / 2;
  const files = readJSON("manifest.json").files;
  if (level !== "region") {
    const regional = files.find((f) => f.bounds && f.file.startsWith(cc.toLowerCase() + "-") &&
      cx >= f.bounds[0] && cx <= f.bounds[2] && cy >= f.bounds[1] && cy <= f.bounds[3]);
    if (regional) return regional;
  }
  return files.find((f) => f.file === "overview.pmtiles");
}

async function tilesInView(pm, zv, view, layers) {
  const out = [];
  const s = 2 ** (view.z - zv);
  const t0x = Math.floor(view.ox / s / TILE), t1x = Math.floor((view.ox + view.w) / s / TILE);
  const t0y = Math.floor(view.oy / s / TILE), t1y = Math.floor((view.oy + view.h) / s / TILE);
  const n = 2 ** zv;
  const jobs = [];
  for (let tx = t0x; tx <= t1x; tx++) for (let ty = t0y; ty <= t1y; ty++) {
    if (ty < 0 || ty >= n) continue;
    const x = ((tx % n) + n) % n;
    jobs.push(pm.getZxy(zv, x, ty).then((t) => {
      if (!t) return;
      const vt = new VectorTile(new Pbf(new Uint8Array(t.data)));
      for (const name of layers) {
        const l = vt.layers[name];
        if (!l) continue;
        for (let i = 0; i < l.length; i++) out.push({ tx, ty, layer: name, f: l.feature(i), extent: l.extent });
      }
    }).catch(() => {}));
  }
  await Promise.all(jobs);
  return { feats: out, s };
}

function featurePath(item, zv, view) {
  const { f, tx, ty, extent } = item;
  const s = 2 ** (view.z - zv);
  const rings = f.loadGeometry();
  let d = "";
  for (const ring of rings) {
    if (ring.length < (f.type === 3 ? 3 : 2)) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, r = "";
    ring.forEach((p, i) => {
      const x = (tx + p.x / extent) * TILE * s - view.ox;
      const y = (ty + p.y / extent) * TILE * s - view.oy;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      r += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    });
    // resvg aborts on paths without area, so rings that collapse to a line are dropped
    if (x1 - x0 < 0.2 || y1 - y0 < 0.2) continue;
    d += r + (f.type === 3 ? "Z" : "");
  }
  return d;
}

// ---------- open orthophotos whose licences allow reuse with attribution
const IMAGERY = [
  { cc: "FR", bounds: [-5.3, 41.3, 9.6, 51.1], min: 12, max: 19, attribution: "Orthophotos © IGN France",
    url: (z, x, y) => "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg&TILEMATRIX=" + z + "&TILEROW=" + y + "&TILECOL=" + x },
  { cc: "ES", bounds: [-9.4, 35.9, 4.4, 43.9], min: 12, max: 19, attribution: "PNOA © IGN España (CC BY 4.0)",
    url: (z, x, y) => "https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&VERSION=1.0.0&Layer=OI.OrthoimageCoverage&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix=" + z + "&TileRow=" + y + "&TileCol=" + x },
  { cc: "CH", bounds: [5.95, 45.8, 10.5, 47.82], min: 12, max: 19, attribution: "SWISSIMAGE © swisstopo",
    url: (z, x, y) => "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/" + z + "/" + x + "/" + y + ".jpeg" },
];

async function fetchTile(url, ms = 7000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "OpenWineAtlas/1.0 (+https://openwineatlas.com)" } });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") || "image/jpeg";
    if (!type.startsWith("image/")) return null;
    return "data:" + type + ";base64," + Buffer.from(await r.arrayBuffer()).toString("base64");
  } catch (e) { return null; } finally { clearTimeout(timer); }
}

async function imageryLayer(src, view, mapH) {
  const zi = Math.max(src.min, Math.min(src.max, Math.round(view.z)));
  const s = 2 ** (view.z - zi), size = TILE * s;
  const t0x = Math.floor(view.ox / size), t1x = Math.floor((view.ox + view.w) / size);
  const t0y = Math.floor(view.oy / size), t1y = Math.floor((view.oy + mapH) / size);
  const list = [];
  for (let x = t0x; x <= t1x; x++) for (let y = t0y; y <= t1y; y++) list.push([x, y]);
  if (list.length > 90) return { svg: "", ok: 0 };
  let ok = 0;
  const parts = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      const [x, y] = list[i];
      const uri = await fetchTile(src.url(zi, x, y));
      if (!uri) { parts[i] = ""; continue; }
      ok++;
      // a hair of overlap hides the seams between scaled tiles
      parts[i] = '<image href="' + uri + '" x="' + (x * size - view.ox).toFixed(2) + '" y="' + (y * size - view.oy).toFixed(2) +
        '" width="' + (size + 0.6).toFixed(2) + '" height="' + (size + 0.6).toFixed(2) + '" preserveAspectRatio="none"/>';
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  return { svg: parts.join(""), ok, total: list.length };
}

// ---------- text helpers (Cormorant and Plex have no runtime measuring here, so widths are estimated)
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function wrap(text, maxChars, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (t.length <= maxChars || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    keep[maxLines - 1] = keep[maxLines - 1].replace(/[\s,.;:]*\S*$/, "") + "…";
    return keep;
  }
  return lines;
}
function titleLines(name, width) {
  // Cormorant Garamond medium averages about 0.43 em per character
  for (const size of [112, 96, 84, 72, 62, 54]) {
    const per = Math.floor(width / (size * 0.43));
    const parts = name.length <= per ? [name] : wrap(name.replace(/-/g, "- ").replace(/- (?=\S)/g, "-​"), per, 3).map((l) => l.replace(/​/g, ""));
    if (parts.length <= 2 && !parts.some((l) => l.endsWith("…"))) return { size, lines: parts.map((l) => l.replace(/- $/, "-")) };
  }
  return { size: 54, lines: wrap(name, Math.floor(width / (54 * 0.43)), 2) };
}

const COUNTRY = { FR: "France", IT: "Italy", ES: "Spain", DE: "Germany", CH: "Switzerland", AT: "Austria", PT: "Portugal", US: "United States",
  AU: "Australia", NZ: "New Zealand", ZA: "South Africa", AR: "Argentina", CL: "Chile", GR: "Greece", HU: "Hungary", GB: "United Kingdom" };
const RANK = { grand_cru: "Grand cru", premier_cru: "Premier cru", docg: "DOCG", doca: "DOCa", pago: "Vino de Pago" };
const LEVEL = { region: "Region", appellation: "Appellation", subzone: "Sub-zone", vineyard: "Vineyard", vineyard_area: "Vineyard area" };

const fmt = (n, dp = 0) => Number(n).toLocaleString("en-GB", { maximumFractionDigits: dp, minimumFractionDigits: 0 }).replace(/,/g, " ");
function facts(d) {
  const out = [];
  const area = d.area_ha ?? d.outline_area_ha;
  if (area != null) out.push(["Area", fmt(area, area < 100 ? 1 : 0) + " ha"]);
  // stored terrain (pipeline/terrain_stats.py): mean elevation, and the mean slope where the cells are fine enough
  const t = d.terrain;
  if (t?.e && !d.outline_quality) out.push(["Elevation", fmt(Math.round(t.e[1] / 5) * 5) + " m" + (t.s && t.s[0] >= 3 ? " · slope " + fmt(t.s[0], 0) + "°" : "")]);
  const towns = d.gemarkungen?.length ? d.gemarkungen : d.communes;
  if (towns?.length) out.push([towns.length === 1 ? "Commune" : "Communes", towns.length <= 1 ? towns[0] : String(towns.length)]);
  const mains = [...new Set((d.wines || []).flatMap((w) => w.main || []))].map((g) => g.replace(/\s+(N|B|G|Rs|Rg)$/, ""));
  if (mains.length && mains.length <= 2) out.push([mains.length === 1 ? "Grape" : "Grapes", mains.join(" · ")]);
  else if (d.grapes && !mains.length) { const g = d.grapes.split("/").map((x) => x.replace(/\s+(N|B|G|Rs|Rg)$/, "").trim()); if (g.length <= 2) out.push([g.length === 1 ? "Grape" : "Grapes", g.join(" · ")]); }
  if (d.bedrock?.length) {
    // "Carbonate sedimentary rocks (limestone, marl, dolomite)" reads best as its first examples
    const [rock, pct] = d.bedrock[0];
    const m = rock.match(/\(([^)]+)\)/);
    const label = m ? m[1].split(",").slice(0, 2).map((x) => x.trim()).join(", ") : rock;
    out.push(["Bedrock", label.charAt(0).toUpperCase() + label.slice(1) + (pct && pct < 100 ? " " + pct + "%" : "")]);
  }
  if (d.registered) out.push([d.eu_register ? "EU register since" : "Protected since", String(d.registered).slice(0, 4)]);
  if (d.plots > 1) out.push(["Separate plots", String(d.plots)]);
  if (d.max_yield_hl_ha) out.push(["Max. yield", fmt(d.max_yield_hl_ha, 1) + " hl/ha"]);
  return out;
}

function scaleBar(view, lat, x, y) {
  const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** view.z;
  const nice = [50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000];
  const m = nice.find((v) => v / mpp >= 150) || nice[nice.length - 1];
  const px = m / mpp;
  const label = m >= 1000 ? m / 1000 + " km" : m + " m";
  return '<g font-family="IBM Plex Mono" font-size="22" fill="' + C.parchment + '">' +
    '<rect x="' + x + '" y="' + (y - 6) + '" width="' + px.toFixed(1) + '" height="6" fill="' + C.parchment + '"/>' +
    '<text x="' + (x + px + 16).toFixed(1) + '" y="' + y + '">' + label + "</text></g>";
}

// ---------- the picture
// ---------- a region of the country tree (web/places/<country>/area/<group>): every place inside it, lit together
function findArea(key) {
  const nodes = readJSON("tree.json").nodes;
  const node = nodes[key];
  if (!node || !node[2]) return null;
  const ids = new Set(), seen = new Set();
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    for (const c of (nodes[k] && nodes[k][3]) || []) { if (nodes[c]) walk(c); else ids.add(c); }
  };
  walk(key);
  const bbox = node[2];
  const cc = key.slice(2).split("/")[0];
  // a wide region reads from the world overview, a district from the country's own detailed tiles
  const wide = bbox[2] - bbox[0] > 1.6 || bbox[3] - bbox[1] > 1.2;
  const count = node[4] || ids.size;
  return { rec: [node[0], "area:" + key, cc, wide ? "region" : "appellation", "", "", bbox], ids, count, wide };
}

async function render(rec, d, format, hitIds) {
  const F = FORMATS[format] || FORMATS.story;
  const [name, id, cc, level, rank, parent, bbox] = rec;
  const accent = TOP.has(rank) ? C.gold : rank === "premier_cru" ? C.copper : level === "vineyard" && cc === "DE" ? C.slate : C.parchment;
  const [fx0, fy0, fx1, fy1] = F.fit;
  const fw = fx1 - fx0, fh = fy1 - fy0;

  // zoom that fits the outline into the frame
  const bw = Math.max(1e-6, wx(bbox[2], 0) - wx(bbox[0], 0)), bh = Math.max(1e-6, wy(bbox[1], 0) - wy(bbox[3], 0));
  let z = Math.log2(Math.min(fw / bw, fh / bh));
  z = Math.max(3, Math.min(17.5, z));
  const ccx = wx((bbox[0] + bbox[2]) / 2, z), ccy = (wy(bbox[1], z) + wy(bbox[3], z)) / 2;
  const view = { z, ox: ccx - (fx0 + fw / 2), oy: ccy - (fy0 + fh / 2), w: F.w, h: F.mapH };
  const cLon = (bbox[0] + bbox[2]) / 2, cLat = (bbox[1] + bbox[3]) / 2;

  // basemap: open orthophotos close up, the atlas' dark land otherwise
  let base = "", attribution = [];
  const src = IMAGERY.find((s) => s.cc === cc && cLon >= s.bounds[0] && cLon <= s.bounds[2] && cLat >= s.bounds[1] && cLat <= s.bounds[3]);
  let photo = false;
  if (src && z >= src.min - 0.5) {
    const im = await imageryLayer(src, view, F.mapH);
    if (im.ok >= Math.ceil(im.total * 0.6)) { base = im.svg; photo = true; attribution.push(src.attribution); }
  }
  if (!photo && z >= 9) {
    // close in, the frame sits inside one country: plain land, as the atlas draws it
    base = '<rect width="' + F.w + '" height="' + F.mapH + '" fill="' + C.land + '"/>';
  } else if (!photo) {
    const pm = pmtiles("base.pmtiles");
    const zv = Math.max(0, Math.min(8, Math.floor(z)));
    const { feats } = await tilesInView(pm, zv, view, ["countries", "lakes"]);
    const groups = new Map();
    for (const it of feats) {
      const k = it.tx + "_" + it.ty;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(it);
    }
    base = '<rect width="' + F.w + '" height="' + F.mapH + '" fill="' + C.night + '"/>';
    for (const [k, items] of groups) {
      const [tx, ty] = k.split("_").map(Number);
      const s = 2 ** (z - zv);
      base += '<clipPath id="b' + k + '"><rect x="' + (tx * TILE * s - view.ox).toFixed(1) + '" y="' + (ty * TILE * s - view.oy).toFixed(1) + '" width="' + (TILE * s).toFixed(1) + '" height="' + (TILE * s).toFixed(1) + '"/></clipPath>';
      base += '<g clip-path="url(#b' + k + ')">' + items.map((it) => {
        const dp = featurePath(it, zv, view);
        return dp ? '<path d="' + dp + '" fill="' + (it.layer === "lakes" ? C.night : C.land) + '" fill-rule="evenodd"/>' : "";
      }).join("") + "</g>";
    }
  }

  // outlines: the place in its accent colour, its neighbours as quiet context
  const vs = vectorSourceFor(rec);
  const pm = pmtiles(vs.file);
  const zv = Math.max(vs.minzoom, Math.min(vs.maxzoom, Math.floor(z)));
  const layers = vs.file === "overview.pmtiles" ? ["appellations"] : ["appellations", "crus", "grosslagen"];
  const { feats, s } = await tilesInView(pm, zv, view, layers);
  const byTile = new Map();
  let found = false;
  for (const it of feats) {
    if (it.f.type !== 3) continue;
    const k = it.tx + "_" + it.ty;
    if (!byTile.has(k)) byTile.set(k, { ctx: "", hit: "" });
    const g = byTile.get(k);
    const dpath = featurePath(it, zv, view);
    if (!dpath) continue;
    if (hitIds ? hitIds.has(it.f.properties.id) : it.f.properties.id === id) { g.hit += dpath; found = true; }
    else if (it.layer !== "grosslagen") g.ctx += dpath;
  }
  let outlines = "";
  for (const [k, g] of byTile) {
    const [tx, ty] = k.split("_").map(Number);
    outlines += '<clipPath id="t' + k + '"><rect x="' + (tx * TILE * s - view.ox).toFixed(1) + '" y="' + (ty * TILE * s - view.oy).toFixed(1) + '" width="' + (TILE * s).toFixed(1) + '" height="' + (TILE * s).toFixed(1) + '"/></clipPath>' +
      '<g clip-path="url(#t' + k + ')">' +
      (g.ctx ? '<path d="' + g.ctx + '" fill="none" stroke="' + C.parchment + '" stroke-opacity="' + (photo ? 0.55 : 0.3) + '" stroke-width="1.6"/>' : "") +
      (g.hit ? '<path d="' + g.hit + '" fill="' + accent + '" fill-opacity="' + (photo ? 0.22 : 0.16) + '" fill-rule="' + (hitIds ? "nonzero" : "evenodd") + '"/>' +
        (photo ? '<path d="' + g.hit + '" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="9" stroke-linejoin="round"/>' : "") +
        '<path d="' + g.hit + '" fill="none" stroke="' + accent + '" stroke-width="' + (hitIds ? 2.4 : 4.5) + '" stroke-linejoin="round"/>' : "") + "</g>";
  }
  if (!found) {
    const px = wx(cLon, z) - view.ox, py = wy(cLat, z) - view.oy;
    outlines += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="16" fill="' + accent + '" stroke="#000" stroke-opacity=".5" stroke-width="5"/>';
  }
  attribution.push(hitIds ? "Outlines from official registers" : sourceLabel(id));

  // text
  const ctry = COUNTRY[cc] || cc;
  const kind = d.type || LEVEL[level] || "Place";
  const eyebrow = [ctry, kind, RANK[rank]].filter(Boolean).join("  ·  ").toUpperCase();
  const T = titleLines(name, F.w - 160);
  const top = F.safeTop + 6;
  let head = '<text x="80" y="' + (top + 26) + '" font-family="IBM Plex Mono" font-size="26" letter-spacing="3" fill="' + accent + '">' + esc(eyebrow) + "</text>";
  T.lines.forEach((l, i) => {
    head += '<text x="76" y="' + (top + 40 + T.size * 0.95 * (i + 1)).toFixed(0) + '" font-family="Cormorant Garamond" font-weight="500" font-size="' + T.size + '" fill="' + C.parchment + '">' + esc(l) + "</text>";
  });
  const afterTitle = top + 40 + T.size * 0.95 * T.lines.length;
  if (parent) head += '<text x="80" y="' + (afterTitle + 46).toFixed(0) + '" font-family="IBM Plex Sans" font-size="28" fill="' + C.muted + '">Part of ' + esc(parent) + "</text>";

  const list = (d.__facts || facts(d)).slice(0, format === "square" ? 2 : 4);
  const note = d.atlas_note && format !== "square" ? wrap(d.atlas_note, 52, format === "story" ? 4 : 2) : [];
  let low = "";
  let y = F.mapH + (format === "story" ? 20 : 10);
  if (format === "square") y = F.h - 230;
  note.forEach((l, i) => { low += '<text x="80" y="' + (y + 40 * (i + 1)) + '" font-family="Cormorant Garamond" font-style="italic" font-weight="500" font-size="40" fill="' + C.parchment + '">' + esc(l) + "</text>"; });
  if (note.length) y += 40 * note.length + 46;
  list.forEach(([k, v], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 80 + col * 470, yy = y + row * 112;
    low += '<text x="' + x + '" y="' + (yy + 26) + '" font-family="IBM Plex Mono" font-size="22" letter-spacing="2" fill="' + C.muted + '">' + esc(k.toUpperCase()) + "</text>" +
      '<text x="' + x + '" y="' + (yy + 76) + '" font-family="IBM Plex Mono" font-weight="500" font-size="' + Math.min(38, Math.floor(440 / (0.6 * v.length))) + '" fill="' + C.parchment + '">' + esc(v) + "</text>";
  });
  const footY = format === "story" ? 1650 : F.h - 48;

  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + F.w + '" height="' + F.h + '" viewBox="0 0 ' + F.w + " " + F.h + '">' +
    "<defs>" +
    '<linearGradient id="gt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.night + '" stop-opacity=".92"/><stop offset=".55" stop-color="' + C.night + '" stop-opacity=".55"/><stop offset="1" stop-color="' + C.night + '" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.night + '" stop-opacity="0"/><stop offset="1" stop-color="' + C.night + '" stop-opacity="1"/></linearGradient>' +
    "</defs>" +
    '<rect width="' + F.w + '" height="' + F.h + '" fill="' + C.night + '"/>' +
    // resvg mishandles tile clips nested in a second clip, so the map is masked by painting below it instead
    base + outlines +
    (F.mapH < F.h ? '<rect y="' + F.mapH + '" width="' + F.w + '" height="' + (F.h - F.mapH) + '" fill="' + C.night + '"/>' : "") +
    '<rect width="' + F.w + '" height="' + Math.round(afterTitle + 140) + '" fill="url(#gt)"/>' +
    (format === "square" ? '<rect y="' + (F.h - 380) + '" width="' + F.w + '" height="380" fill="url(#gb)"/>' : '<rect y="' + (F.mapH - 260) + '" width="' + F.w + '" height="261" fill="url(#gb)"/>') +
    scaleBar(view, cLat, 80, (format === "square" ? F.h - 300 : F.mapH - 70)) +
    '<text x="' + (F.w - 80) + '" y="' + (format === "square" ? F.h - 300 : F.mapH - 70) + '" text-anchor="end" font-family="IBM Plex Mono" font-size="17" fill="' + C.parchment + '" fill-opacity=".8">' + esc(attribution.filter(Boolean).join(" · ")) + "</text>" +
    head + low +
    '<text x="80" y="' + footY + '" font-family="Cormorant Garamond" font-weight="500" font-size="36" fill="' + C.parchment + '">Open Wine Atlas</text>' +
    '<text x="' + (F.w - 80) + '" y="' + footY + '" text-anchor="end" font-family="IBM Plex Mono" font-size="24" fill="' + C.muted + '">openwineatlas.com</text>' +
    "</svg>";

  if (process.env.OWA_DEBUG_SVG) fs.writeFileSync(process.env.OWA_DEBUG_SVG, svg);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: F.w },
    font: { loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans",
      fontFiles: fs.readdirSync(FONTS).filter((f) => f.endsWith(".ttf")).map((f) => path.join(FONTS, f)) },
  });
  return { png: resvg.render().asPng(), photo, found };
}

// ---------- format=map: a map with names on it (1600x1200), for the pages that answer "<region> wine map"
// Every group inside the region gets its own colour and name, then the largest appellations, rivers and towns while there is
// room. /maps/<country>/<region>-wine-map.png is the address the pages use (vercel.json).
const MAP = { w: 1600, h: 1200, head: 150, foot: 74 };
const TINTS = ["#e7c06a", "#8fb3c9", "#d98a6a", "#9dbb7d", "#c79ad0", "#e3a3a8", "#7fc0ae", "#d9cf9a", "#a9a6e0", "#e0b089"];
// countries whose far islands or outliers would push the mainland into a corner
const FOCUS = { "g:AR": [-72, -46, -56, -21.8], "g:CL": [-74.5, -41, -67, -18], "g:US": [-125, 24.5, -66.5, 49.5], "g:ES": [-9.6, 35.9, 4.5, 43.9], "g:PT": [-9.9, 36.8, -6, 42.2] };
// names English readers search for (same list as EN_NAME in web/build_pages.py)
const EN = { "Bourgogne": "Burgundy", "Vallée de la Loire": "Loire Valley", "Vallée du Rhône": "Rhône Valley", "Sud-Ouest": "South West France",
  "Corse": "Corsica", "Piemonte": "Piedmont", "Toscana": "Tuscany", "Lombardia": "Lombardy", "Sicilia": "Sicily", "Sardegna": "Sardinia",
  "Catalunya": "Catalonia", "Andalucía": "Andalusia", "Castilla y León": "Castile and León", "País Vasco": "Basque Country",
  "Illes Balears": "Balearic Islands", "Canarias": "Canary Islands", "Niederösterreich": "Lower Austria", "Steiermark": "Styria",
  "Wien": "Vienna", "Kärnten": "Carinthia", "Genève": "Geneva", "Deutschschweiz": "German-speaking Switzerland" };

// every place under a node of the tree: the villages as well as the climats inside them
function placesOf(nodes, key) {
  const out = new Set(), seen = new Set();
  const walk = (k) => { if (seen.has(k)) return; seen.add(k); for (const c of (nodes[k] && nodes[k][3]) || []) { if (!c.startsWith("g:")) out.add(c); if (nodes[c]) walk(c); } };
  walk(key);
  return out;
}

async function renderMap(rec, area, title) {
  const { w: W, h: H, head: HEAD_H, foot: FOOT_H } = MAP;
  const [name, id, cc, , , , bbox0] = rec;
  const nodes = readJSON("tree.json").nodes;
  const details = (() => { try { return readJSON("details-" + cc.toLowerCase() + ".json"); } catch (e) { return {}; } })();
  const rows = once("rowsById", () => new Map(readJSON("search.json").map((r) => [r[1], r])));
  const key = area ? id.slice(5) : null, inside = area ? placesOf(nodes, key) : null;
  const pt = (pid) => { const d = details[pid]; return d && d.lat != null ? [d.lon, d.lat] : null; };
  const haOf = (pid) => { const d = details[pid] || {}; return +(d.area_ha ?? d.outline_area_ha ?? 0) || 0; };

  // the groups of a region, each in its own colour. A bucket such as "Regional appellations" stays in the background.
  const groupOf = new Map(), groups = [], bucket = new Set();
  if (area) {
    const BUCKET = "Regional appellations";
    const kids = (nodes[key][3] || []).filter((c) => nodes[c] && nodes[c][0] !== BUCKET && (c.startsWith("g:") || (nodes[c][3] || []).some((x) => (rows.get(x) || [])[3] !== "vineyard")));
    (nodes[key][3] || []).forEach((c) => { if (nodes[c] && nodes[c][0] === BUCKET) placesOf(nodes, c).forEach((x) => bucket.add(x)); });
    if (kids.length >= 2) kids.forEach((c, i) => {
      const ids = placesOf(nodes, c);
      if (!c.startsWith("g:")) ids.add(c);
      const nm = nodes[c][0] || (rows.get(c) || [c])[0];
      const g = { key: c, name: EN[nm] || nm, tint: TINTS[i % TINTS.length], ids, n: nodes[c][4] || ids.size };
      groups.push(g);
      ids.forEach((p) => { if (!groupOf.has(p)) groupOf.set(p, g); });
    });
  }

  // a wide GI that lies over several groups (Cuyo, Patagonia) would hide them: drawn as background
  const heart = groups.map((g) => { const p = [...g.ids].map(pt).filter(Boolean); return p.length ? [0, 1].map((i) => p.reduce((t, q) => t + q[i], 0) / p.length) : null; }).filter(Boolean);
  const overlay = (pid) => {
    const x = rows.get(pid);
    return !!x && x[3] === "region" && !groups.some((g) => g.key === pid) && heart.filter((h) => h[0] > x[6][0] && h[0] < x[6][2] && h[1] > x[6][1] && h[1] < x[6][3]).length >= 2;
  };

  // frame: a region fills the picture, a single place leaves room for its neighbours
  const bbox = (key && FOCUS[key]) || bbox0;
  const pad = area ? 0.9 : 0.5;
  const fw = (W - 160) * pad, fh = (H - HEAD_H - FOOT_H - 60) * pad;
  const bw = Math.max(1e-6, wx(bbox[2], 0) - wx(bbox[0], 0)), bh = Math.max(1e-6, wy(bbox[1], 0) - wy(bbox[3], 0));
  const z = Math.max(2.4, Math.min(area ? 12 : 14, Math.log2(Math.min(fw / bw, fh / bh))));
  const cx = wx((bbox[0] + bbox[2]) / 2, z), cy = (wy(bbox[1], z) + wy(bbox[3], z)) / 2;
  const view = { z, ox: cx - W / 2, oy: cy - (HEAD_H + (H - HEAD_H - FOOT_H) / 2), w: W, h: H };
  const px = (lon, lat) => [wx(lon, z) - view.ox, wy(lat, z) - view.oy];
  const cLat = (bbox[1] + bbox[3]) / 2;

  const clipTiles = (byTile, s, pre, draw) => {
    let out = "";
    for (const [k, v] of byTile) {
      const [tx, ty] = k.split("_").map(Number), S = TILE * s;
      out += '<clipPath id="' + pre + k + '"><rect x="' + (tx * S - view.ox).toFixed(1) + '" y="' + (ty * S - view.oy).toFixed(1) + '" width="' + (S + 0.5).toFixed(1) + '" height="' + (S + 0.5).toFixed(1) + '"/></clipPath><g clip-path="url(#' + pre + k + ')">' + draw(v) + "</g>";
    }
    return out;
  };
  const byTileOf = (feats) => { const m = new Map(); for (const it of feats) { const k = it.tx + "_" + it.ty; if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return m; };

  // land and sea (the coast file is coarse: close in, the frame is land with the rivers and lakes of the geography layer)
  const bz = Math.max(0, Math.min(8, Math.floor(z)));
  const land = await tilesInView(pmtiles("base.pmtiles"), bz, view, ["countries", "lakes"]);
  let svgMap = '<rect width="' + W + '" height="' + H + '" fill="#101922"/>' + clipTiles(byTileOf(land.feats), land.s, "b", (items) => items.map((it) => {
    const p = featurePath(it, bz, view);
    return p ? '<path d="' + p + '" fill="' + (it.layer === "lakes" ? "#101922" : "#1b1b1f") + '" stroke="' + (it.layer === "lakes" ? "none" : "#3a3a43") + '" stroke-width="1.4" fill-rule="evenodd"/>' : "";
  }).join(""));

  // rivers and towns
  const gz = Math.max(2, Math.min(8, Math.round(z)));
  const geo = await tilesInView(pmtiles("geo.pmtiles"), gz, view, ["rivers", "river_labels", "towns"]);
  const srMax = z < 6 ? 6 : z < 7.5 ? 8 : 99;
  const river = geo.feats.filter((it) => it.layer === "rivers" && it.f.type === 2 && (it.f.properties.sr || 9) <= srMax).map((it) => {
    let d = "";
    const s = geo.s;
    for (const ring of it.f.loadGeometry()) ring.forEach((p, i) => { d += (i ? "L" : "M") + ((it.tx + p.x / it.extent) * TILE * s - view.ox).toFixed(1) + " " + ((it.ty + p.y / it.extent) * TILE * s - view.oy).toFixed(1); });
    return d;
  }).join("");
  if (river) svgMap += '<path d="' + river + '" fill="none" stroke="#3f6078" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';

  // outlines
  // the French files follow the INAO offices and overlap: take the one that holds most of the places, not the first in the list
  let ownTiles = null;
  if (cc === "FR" && !(area && area.wide)) {
    const files = readJSON("manifest.json").files.filter((f) => f.bounds && f.file.startsWith("fr-"));
    const want = area ? inside : new Set([id]);
    let best = 0;
    for (const f of files) {
      if (cx / 2 ** z / TILE * 360 - 180 < f.bounds[0] - 0.1 || cx / 2 ** z / TILE * 360 - 180 > f.bounds[2] + 0.1 || cLat < f.bounds[1] - 0.1 || cLat > f.bounds[3] + 0.1) continue;
      const zz = Math.max(f.minzoom, Math.min(f.maxzoom, Math.floor(z)));
      const got = new Set((await tilesInView(pmtiles(f.file), zz, view, ["appellations"])).feats.map((it) => it.f.properties.id).filter((x) => want.has(x)));
      if (got.size > best) { best = got.size; ownTiles = f; }
    }
  }
  const wide = area ? area.wide : bbox[2] - bbox[0] > 1.6 || bbox[3] - bbox[1] > 1.2;
  const vs = ownTiles || vectorSourceFor([name, id, cc, wide ? "region" : "appellation", "", "", bbox]);
  const zv = Math.max(vs.minzoom, Math.min(vs.maxzoom, Math.floor(z)));
  const { feats, s } = await tilesInView(pmtiles(vs.file), zv, view, vs.file === "overview.pmtiles" ? ["appellations"] : ["appellations", "crus"]);
  const seen = new Set();
  let found = false;
  svgMap += clipTiles(byTileOf(feats.filter((it) => it.f.type === 3)), s, "t", (items) => {
    let ctx = "", back = "", own = "";
    const per = new Map();
    for (const it of items) {
      const p = featurePath(it, zv, view), pid = it.f.properties.id;
      if (!p) continue;
      seen.add(pid);
      if (area ? inside.has(pid) : pid === id) {
        found = true;
        const g = groupOf.get(pid);
        if (!area) own += p;
        else if (g) per.set(g, (per.get(g) || "") + p);
        else if (bucket.has(pid) || overlay(pid)) back += p;   // Cuyo or Patagonia would hide the provinces   // appellations of the whole region lie under the coloured groups
        else own += p;
      } else ctx += p;
    }
    const fill = (d, c, o, sw) => d ? '<path d="' + d + '" fill="' + c + '" fill-opacity="' + o + '" fill-rule="nonzero" stroke="' + c + '" stroke-opacity=".95" stroke-width="' + sw + '" stroke-linejoin="round"/>' : "";
    return (ctx ? '<path d="' + ctx + '" fill="none" stroke="' + C.parchment + '" stroke-opacity="' + (area ? 0.13 : 0.34) + '" stroke-width="1.2"/>' : "") +
      (back ? '<path d="' + back + '" fill="' + C.parchment + '" fill-opacity=".05" stroke="' + C.parchment + '" stroke-opacity=".18" stroke-width="1"/>' : "") +
      [...per].map(([g, d]) => fill(d, g.tint, 0.34, 1.3)).join("") + fill(own, C.gold, area ? 0.26 : 0.3, area ? 1.5 : 3.4);
  });
  if (!found && !area) { const [x, y] = px((bbox[0] + bbox[2]) / 2, cLat); svgMap += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="12" fill="' + C.gold + '"/>'; }

  // names: the first that fits keeps its place, nothing is written over another name
  const boxes = [[0, 0, W, HEAD_H - 10], [0, H - FOOT_H, W, H]];
  let labels = "";
  const HALO = ' stroke="#0b0b0d" stroke-opacity=".85" stroke-linejoin="round" paint-order="stroke"';
  const put = (text, x, y, o) => {
    const size = o.size, tw = text.length * size * o.em, th = size * 1.02;
    const spots = o.dot ? [[10, th * 0.33, "start"], [-10, th * 0.33, "end"], [0, -10, "middle"], [0, th + 4, "middle"]]
      : [...(o.hw != null && o.hw * 2 < tw * (o.strip ? 0.55 : 1) && o.hw < 90 ? [[o.hw + 10, th * 0.33, "start"], [-o.hw - 10, th * 0.33, "end"], [o.hw + 10, -th * 0.7, "start"], [-o.hw - 10, -th * 0.7, "end"], [o.hw + 10, th * 1.35, "start"], [-o.hw - 10, th * 1.35, "end"]] : []),
        [0, th * 0.33, "middle"], [0, -th * 0.6, "middle"], [0, th * 1.3, "middle"], ...(o.strip ? [] : [[tw * 0.62, th * 0.33, "middle"], [-tw * 0.62, th * 0.33, "middle"], [tw * 0.6, -th * 0.8, "middle"], [-tw * 0.6, th * 1.4, "middle"]]),
        ...(o.far ? [[tw * 0.85, th * 0.33, "middle"], [-tw * 0.85, th * 0.33, "middle"], [0, -th * 1.8, "middle"], [0, th * 2.5, "middle"]] : [])];
    for (const [dx, dy, a] of spots) {
      const bx = x + dx, by = y + dy, x0 = a === "start" ? bx : a === "end" ? bx - tw : bx - tw / 2;
      const b = [x0 - 4, by - th * 0.86, x0 + tw + 4, by + th * 0.26];
      if (b[0] < 14 || b[2] > W - 14 || boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
      if (o.others && o.others.some((q) => q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3])) continue;   // a name never stands on another group
      boxes.push(b);
      if (o.dot) { boxes.push([x - 6, y - 6, x + 6, y + 6]); labels += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" fill="' + o.fill + '" stroke="#0b0b0d" stroke-width="2"/>'; }
      labels += '<text x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" text-anchor="' + a + '" font-family="' + o.font + '"' + (o.weight ? ' font-weight="' + o.weight + '"' : "") + (o.italic ? ' font-style="italic"' : "") + ' font-size="' + size + '" fill="' + o.fill + '"' + HALO + ' stroke-width="' + (size > 30 ? 7 : 5) + '">' + esc(text) + "</text>";
      return true;
    }
    return false;
  };
  const inView = (x, y) => x > 20 && x < W - 20 && y > HEAD_H && y < H - FOOT_H;
  const SERIF = { font: "Cormorant Garamond", weight: 500, em: 0.44 }, SANS = { font: "IBM Plex Sans", em: 0.55 };

  let named = 0;
  if (!area) {
    const p = pt(id) || [(bbox[0] + bbox[2]) / 2, cLat], [x, y] = px(...p);
    if (put(name, x, y, { ...SERIF, size: 46, fill: C.gold, far: true })) named++;
  }
  for (const g of groups.slice().sort((a, b) => b.n - a.n)) {
    const pts = [...g.ids].map(pt).filter((p) => p && (() => { const [x, y] = px(...p); return inView(x, y); })());
    if (!pts.length) continue;
    const mean = (i) => pts.reduce((t, p) => t + p[i], 0) / pts.length;
    const m = [mean(0), mean(1)];
    // near the middle of the group, always on one of its own places; a smaller size before a wrong spot
    const spots = pts.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]));
    const tries = [...new Set([0, 1, 2, 3, 5, 8, 12, 18, 26, 40].concat([0.6, 0.75, 0.9].map((q) => Math.floor(q * spots.length))))].filter((i) => i < spots.length).map((i) => spots[i]);
    const big = groups.length > 18 ? 28 : groups.length > 9 ? 34 : g.n <= 4 && groups.length > 5 ? 28 : 42;
    const xy = pts.map((p) => px(...p));
    const others = [...inside].filter((p) => !g.ids.has(p) && !bucket.has(p) && !overlay(p)).map(pt).filter(Boolean).map((p) => px(...p));
    const ok = [big, big * 0.8, big * 0.62, big].some((size, k) => tries.some((at) => {
      const [x, y] = px(...at);
      // a narrow strip of vines keeps its colour visible: its name stands beside it
      const near = xy.filter((p) => Math.abs(p[1] - y) < 45).map((p) => Math.abs(p[0] - x));
      return put(g.name, x, y, { hw: Math.min(200, Math.max(16, ...near)), strip: true, others: k < 3 ? others : null, ...SERIF, size: Math.round(size), fill: g.tint });
    }));
    if (ok) named++;
  }
  // appellations: inside a region the largest first, around a single place whatever lies in the picture
  const RANKED = { grand_cru: 0, docg: 0, doca: 0 };
  const cand = (area ? [...inside] : [...seen]).map((p) => rows.get(p)).filter((r) => r && r[1] !== id && r[2] === cc && r[3] !== "vineyard" && pt(r[1]))
    .filter((r) => { const b = r[6]; const big = (wx(b[2], z) - wx(b[0], z)) > W * 0.85; return !bucket.has(r[1]) && !(area && overlay(r[1])) && !big && !(cc === "DE" && r[3] === "subzone"); })
    .sort((a, b) => (a[3] === "subzone") - (b[3] === "subzone") || (area ? 0 : (RANKED[b[4]] ?? 1) - (RANKED[a[4]] ?? 1)) || haOf(b[1]) - haOf(a[1]));
  const limit = groups.length > 9 ? 0 : groups.length ? 34 : 44;
  const used = new Set(groups.map((g) => g.name.toLowerCase()).concat(String(title || name).toLowerCase(), name.toLowerCase()));
  let n = 0;
  for (const r of cand) {
    if (n >= limit) break;
    const label = r[0].replace(/\s*\(.*\)$/, "");
    if (label.length > 26 || used.has(label.toLowerCase())) continue;
    const [x, y] = px(...pt(r[1]));
    if (!inView(x, y)) continue;
    const g = groupOf.get(r[1]);
    const hw = Math.min(160, (wx(r[6][2], z) - wx(r[6][0], z)) / 2);
    if (put(label, x, y, { hw, ...SANS, size: groups.length ? 19 : 22, fill: g ? g.tint : area ? "#f0d9a4" : C.parchment })) { n++; used.add(label.toLowerCase()); }
  }
  // rivers by name, once each, on the stretch nearest the middle of the picture
  const rv = new Map();
  for (const it of geo.feats) {
    if (it.layer !== "river_labels" || it.f.type !== 2 || (it.f.properties.sr || 9) > Math.min(srMax, 9)) continue;
    for (const ring of it.f.loadGeometry()) for (const p of ring) {
      const x = (it.tx + p.x / it.extent) * TILE * geo.s - view.ox, y = (it.ty + p.y / it.extent) * TILE * geo.s - view.oy;
      if (!inView(x, y)) continue;
      const d = Math.hypot(x - W / 2, y - H / 2), nm = it.f.properties.name;
      if (!rv.has(nm) || d < rv.get(nm)[2]) rv.set(nm, [x, y, d]);
    }
  }
  [...rv].sort((a, b) => a[1][2] - b[1][2]).slice(0, 8).forEach(([nm, [x, y]]) => put(nm, x, y, { ...SERIF, em: 0.42, size: 25, italic: true, fill: "#7fa6c2" }));
  // towns for orientation, the largest first
  const tw = new Map();
  for (const it of geo.feats) {
    if (it.layer !== "towns" || it.f.type !== 1) continue;
    const p = it.f.loadGeometry()[0][0];
    const x = (it.tx + p.x / it.extent) * TILE * geo.s - view.ox, y = (it.ty + p.y / it.extent) * TILE * geo.s - view.oy;
    if (inView(x, y) && !tw.has(it.f.properties.name)) tw.set(it.f.properties.name, [x, y, it.f.properties.pop || 0]);
  }
  let towns = 0;
  for (const [nm, [x, y]] of [...tw].sort((a, b) => b[1][2] - a[1][2])) {
    if (towns >= (z < 6 ? 12 : 16)) break;
    if (put(nm, x, y, { ...SANS, size: 18, em: 0.53, fill: "#a8a299", dot: true })) towns++;
  }

  // the picture travels without the page, so it names the source of its outlines and where the licences are
  const src = area ? [...new Set([...area.ids].map(sourceLabel).filter(Boolean))].map((s, i) => i ? s.replace("Outline ", "") : s.replace("Outline ", "Outlines ")).slice(0, 3).join(", ") : sourceLabel(id);
  const attr = ["Natural Earth", "GeoNames", "openwineatlas.com/licences"].filter(Boolean).join(" · ");
  const heading = title || name;
  const sub = area ? fmt(area.count) + (area.count === 1 ? " wine place · " : " wine places · ") + (COUNTRY[cc] && COUNTRY[cc] !== heading ? COUNTRY[cc] : "official outlines") : [COUNTRY[cc] || "", rec[5]].filter(Boolean).join(" · ");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">' +
    '<defs><linearGradient id="mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0b0d" stop-opacity=".95"/><stop offset=".7" stop-color="#0b0b0d" stop-opacity=".75"/><stop offset="1" stop-color="#0b0b0d" stop-opacity="0"/></linearGradient></defs>' +
    svgMap + labels + '<rect width="' + W + '" height="' + (HEAD_H + 30) + '" fill="url(#mt)"/>' +
    '<text x="48" y="78" font-family="Cormorant Garamond" font-weight="500" font-size="66" fill="' + C.parchment + '">' + esc(heading) + ' <tspan fill="' + C.gold + '">wine map</tspan></text>' +
    '<text x="50" y="118" font-family="IBM Plex Mono" font-size="21" fill="' + C.muted + '">' + esc(sub) + "</text>" +
    '<rect y="' + (H - FOOT_H) + '" width="' + W + '" height="' + FOOT_H + '" fill="#0b0b0d" fill-opacity=".88"/>' +
    '<text x="48" y="' + (H - 26) + '" font-family="Cormorant Garamond" font-weight="500" font-size="32" fill="' + C.parchment + '">Open Wine Atlas</text>' +
    '<text x="276" y="' + (H - 27) + '" font-family="IBM Plex Mono" font-size="20" fill="' + C.muted + '">openwineatlas.com</text>' +
    [src, attr].map((t, i) => '<text x="' + (W - 48) + '" y="' + (H - 45 + i * 23) + '" text-anchor="end" font-family="IBM Plex Mono" font-size="16" fill="' + C.muted + '">' + esc(t) + "</text>").join("") +
    scaleBar(view, cLat, 560, H - 28) + "</svg>";
  if (process.env.OWA_DEBUG_SVG) fs.writeFileSync(process.env.OWA_DEBUG_SVG, svg);
  return { png: toPng(svg, W), named, found };
}

const toPng = (svg, width) => new Resvg(svg, {
  fitTo: { mode: "width", value: width },
  font: { loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans",
    fontFiles: fs.readdirSync(FONTS).filter((f) => f.endsWith(".ttf")).map((f) => path.join(FONTS, f)) },
}).render().asPng();

function sourceLabel(id) {
  const src = id.split("-")[1];
  return { inao: "Outline INAO", champ: "Outline IGN", deep: "Outline ISTAT", canton: "Outline BFS/swisstopo", reg: "Outline BFS/swisstopo", eupdo: "Outline Candiago et al. 2022", ava: "Outline UC Davis AVA", rlp: "Outline LWK Rheinland-Pfalz",
    ch: "Outline BFS/swisstopo", world: id.startsWith("au-") ? "Outline Wine Australia" : "Outline geoBoundaries", osm: "© OpenStreetMap" }[src] || "";
}

export default async function handler(req, res) {
  try {
    const u = new URL(req.url, "http://x");
    // a trailing .png lets tools that sniff the extension accept /story/<id>.png
    // /maps/FR.bourgogne/burgundy-wine-map.png and /maps/<place id>/<name>-wine-map.png (rewrite in vercel.json)
    const mk = u.searchParams.get("map");
    if (mk) u.searchParams.set(/^[A-Z]{2}(\.|$)/.test(mk) ? "area" : "id", /^[A-Z]{2}(\.|$)/.test(mk) ? "g:" + mk.replace(/\./g, "/") : mk);
    const area = u.searchParams.get("area") ? findArea(u.searchParams.get("area")) : null;
    const rec = area ? area.rec : findPlace((u.searchParams.get("id") || "").replace(/\.png$/i, ""), u.searchParams.get("q"));
    if (!rec) { res.statusCode = 404; res.setHeader("Content-Type", "text/plain"); return res.end("Place not found. Use ?id=<atlas id> or ?q=<name>."); }
    if (u.searchParams.get("format") === "map") {
      const { png } = await renderMap(rec, area, (u.searchParams.get("name") || (area && EN[rec[0]]) || "").slice(0, 60));
      res.statusCode = 200;
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
      return res.end(png);
    }
    const format = FORMATS[u.searchParams.get("format")] ? u.searchParams.get("format") : "story";
    const details = area
      ? { type: u.searchParams.get("area").includes("/") ? "Wine region" : "Wine country", __facts: [["Wine places", fmt(area.count)], ["Outlines", "Official registers"]] }
      : (() => { try { return readJSON("details-" + rec[2].toLowerCase() + ".json")[rec[1]] || {}; } catch (e) { return {}; } })();
    if (area && u.searchParams.get("name")) rec[0] = u.searchParams.get("name").slice(0, 60);
    const { png, photo } = await render(rec, details, format, area ? area.ids : null);
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", 'inline; filename="' + rec[1].replace(/[^\w-]+/g, "-") + "-" + format + '.png"');
    // a day at the edge; a failed photo fetch is cached only briefly so the next request tries again
    res.setHeader("Cache-Control", photo || !rec ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" : "public, max-age=300, s-maxage=600");
    res.end(png);
  } catch (e) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain");
    res.end("Could not render this place.");
    console.error(e);
  }
}

// Open Wine Atlas: one set of colours for the rocks of the whole world (loaded by ground.js).
//
// Every geological survey colours its map in its own way, mostly by age. Here each rock is sorted into one of fifteen
// types by the words its own map uses, and a type has the same colour everywhere: limestone in Burgundy looks like
// limestone in Barolo. The picture is drawn here, tile by tile, from two sources: the French 1:50,000 map
// (web/data/geol-fr.*) from zoom 11, and the vector tiles of Macrostrat for the rest.
(() => {
"use strict";
if (window.OWA_ROCKS) return;
const N_ = (x) => x;
// number = place in the list + 1. The colours are fixed: they are the key.
const TYPES = [
  ["limestone", "#4a7fd6", N_("Limestone and dolomite")],
  ["chalk", "#b5dcf5", N_("Chalk")],
  ["marl", "#35a79c", N_("Marl and marly limestone")],
  ["clay", "#8d86b8", N_("Clay and shale")],
  ["sand", "#f4d03f", N_("Sand and sandstone")],
  ["gravel", "#e98b2a", N_("Gravel and conglomerate")],
  ["river", "#efe3bd", N_("River deposits")],
  ["slope", "#b9976a", N_("Slope wash and scree")],
  ["silt", "#c9d17a", N_("Loess and silt")],
  ["glacial", "#9fb7b5", N_("Glacial deposits")],
  ["granite", "#e2566a", N_("Granite and similar rocks")],
  ["meta", "#5c9148", N_("Schist, slate and gneiss")],
  ["volcanic", "#8a3d7c", N_("Volcanic rocks")],
  ["gypsum", "#f3a9cf", N_("Gypsum and salt")],
  ["mixed", "#a8a096", N_("Mixed or unnamed sediments")],
];
const ID = Object.fromEntries(TYPES.map((t, i) => [t[0], i + 1]));
const WATER = 16; // named by the map, but no rock: stays clear
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// the type whose word stands first in a text
function first(text, table) {
  let at = Infinity, got = 0;
  for (const [re, t] of table) { const i = text.search(re); if (i >= 0 && i < at) { at = i; got = ID[t] ?? 0; } }
  return got;
}

// ---------- the words of the French map
const FR_LOOSE = [
  [/\b(colluvi\w*|eboulis|eboulements?|ebouleux|glissements?|solifl\w*|groize|greze\w*|depots de (pente|versants?)|formations? de (pente|versants?)|cones? de dejection|cones? torrentiels?)\b/, "slope"],
  [/\b(alluvi\w*|fluviatiles?|terrasses?|epandages?|lacustres? recents?|lits? (mineurs?|majeurs?)|tourbes?|tourbeux|marais|vases?|palustres?|bri)\b/, "river"],
  [/\b(moraines?|morainiques?|glaciaires?|fluvio-?glaciaires?|glacio-?lacustres?\w*|tills?)\b/, "glacial"], [/\b(loess\w*|limons?|lehms?|limoneu\w*)\b/, "silt"], [/\b(dunes?|dunaires?|eoliens?|sables? des landes|cordons? littora\w*|plages?)\b/, "sand"],
];
const FR_ROCK = [
  [/\b(craies?|crayeu\w*|tuffeaux?)\b/, "chalk"], [/\b(calcaires?|calcarenites?|calcschistes?|dolomies?|dolomitiques?|cargneules?|cornieules?|travertins?|tufs? calcaires?|tufs? carbonat\w*|lumachelles?|oolith\w*|oolit\w*|marbres?|cipolins?|entroques|urgonien|recifa\w*|biocalcar\w*|biomicrit\w*|micrit\w*|faluns?|carbonates?|castine|pierre de|meulieres?)\b/, "limestone"],
  [/\b(marnes?|marneu\w*|marno\w*|marls?)\b/, "marl"], [/\b(argil\w*|pelit\w*|argilites?|shales?|terres noires|kaolins?)\b/, "clay"],
  [/\b(sables?|sableu\w*|sablo\w*|gres|greseu\w*|gresopelit\w*|arkos\w*|psammit\w*|molass\w*|grauwack\w*|flyschs?|turbidit\w*|arenites?|safres?)\b/, "sand"],
  [/\b(graviers?|galets?|graves?|cailloutis|cailloux|conglomera\w*|poudingues?|breches?|brechiques?|nagelfluhs?|blocs)\b/, "gravel"],
  [/\b(\w*granit\w*|\w*granodiorit\w*|tonalit\w*|diorit\w*|gabbros?|syenit\w*|aplit\w*|pegmatit\w*|leucocrates?|monzonit\w*|monzodiorit\w*|peridotit\w*|vaugnerit\w*|trondhjemit\w*|durbachit\w*|quartz|dolerit\w*|lamprophyr\w*|kersantit\w*|microdiorit\w*|rodingit\w*|pyroxenolit\w*|harzburgit\w*|lherzolit\w*)\b/, "granite"],
  [/\b(\w*gneiss\w*|\w*schist\w*|ardoises?|ardoisi\w*|phyllad\w*|phyllit\w*|quartzit\w*|migmatit\w*|anatexit\w*|amphibolit\w*|serpentinit\w*|cornéennes?|corneennes?|metamorph\w*|leptynit\w*|mylonit\w*|eclogit\w*|prasinit\w*|metabasit\w*|metagr\w*|metasediment\w*|metapelit\w*|embrechit\w*|micacites?|granulit\w*|ultramylonit\w*|cataclas\w*|leptyno\w*|ectinites?|diatexit\w*|metatexit\w*|glaucophanit\w*|ophiolit\w*)\b/, "meta"],
  [/\b(basalt\w*|basanit\w*|\w*rhyolit\w*|andesit\w*|dacit\w*|trachy\w*|phonolit\w*|volcan\w*|\w*volcanit\w*|laves?|tufs?|cinerit\w*|ignimbrit\w*|scories?|pyroclast\w*|hawaiit\w*|mugearit\w*|benmoreit\w*|coulees? de lave|pouzzolanes?|nephelinit\w*|tephrit\w*|spilit\w*|keratophyr\w*|porphyres?|melaphyr\w*|latit\w*|peperit\w*|lahars?|ponces?|dykes?|necks?)\b/, "volcanic"],
  [/\b(gypses?|gypseu\w*|gypsifer\w*|anhydrit\w*|evaporit\w*|sel|halite|salifer\w*)\b/, "gypsum"], [/\b(silex|silcret\w*|chailles|radiolarit\w*|jaspes?|gaizes?|spongolit\w*|siliceu\w*|phtanit\w*|lydienn\w*|silicit\w*|silicif\w*)\b/, "mixed"], [/\b(houill\w*|charbon\w*|lignit\w*|bauxit\w*|siderolith\w*|laterit\w*|minerai\w*|altérites?|alterites?|sidérolithique|remblais?|anthropique\w*|haldes?|terrils?|detritiques?|residuel\w*)\b/, "mixed"], [/\bophites?\b/, "volcanic"],
];
const FR_GRAVEL = /\b(graviers?|galets?|graves?|cailloutis|cailloux)\b/, FR_FINE = /\b(argil\w*|limon\w*|vases?|tourb\w*)\b/;
function typeFr(notation, text) {
  const t = plain(text).split(/\b(?:reposant|recouvrant|surmontant|remaniant|issu\w* d)\b/)[0];
  if (/\b(lacs?|etangs?|cours d.eau|eaux?|mers?|hydro\w*)\b/.test(t) && !/\b(calcaire|sable|argile|marne)/.test(t) && (/hydro|eau/i.test(notation) || /^(lacs?|etangs?|eaux?|mers?|plans? d.eau|reseau|cours)/.test(t))) return WATER;
  // a loose cover counts by what it is, when that is said before any rock; a river terrace made of gravel is gravel
  const loose = first(t, FR_LOOSE), rock = first(t, FR_ROCK), a = Math.min(...FR_LOOSE.map(([re]) => { const i = t.search(re); return i < 0 ? 1e9 : i; })), b = Math.min(...FR_ROCK.map(([re]) => { const i = t.search(re); return i < 0 ? 1e9 : i; }));
  const surficial = loose && (a <= b || /^\s*(depots?|formations?|complexes?|cones?|nappes?|hautes?|moyennes?|basses?|tres)\b/.test(t));
  if (surficial) {
    const g = t.search(FR_GRAVEL), f = t.search(FR_FINE);
    return loose === ID.river && g >= 0 && (f < 0 || g < f) ? ID.gravel : loose;
  }
  return rock || loose;
}

// ---------- the words of the maps Macrostrat gathers, in English
const EN_LOOSE = [
  [/\b(colluvi\w*|landslides?|talus|scree|slope (deposits?|wash)|debris flows?|mass[- ]wasting|slide deposits?|solifluction)\b/, "slope"],
  [/\b(alluvi\w*|fluvial|fluviatil\w*|floodplain|flood plain|stream deposits?|terraces?|river deposits?|valley fill|lacustrine deposits?|playa|marsh|estuarine|bay mud|swamp|peat)\b/, "river"],
  [/\b(glaci\w*|till|moraines?|drift|diamict\w*|outwash)\b/, "glacial"], [/\b(loess|silt)\b/, "silt"], [/\b(dunes?|eolian|aeolian|beach)\b/, "sand"],
];
const EN_ROCK = [
  [/\b(chalk)\b/, "chalk"], [/\b(marls?|marlstones?|impure carbonate\w*|mixed carbonate-siliciclastic|calcareous mudstones?|argillaceous limestones?)\b/, "marl"],
  [/\b(limestones?|dolomites?|dolostones?|carbonates?|marble|travertine|tufa|lime mudstone|wackestone|packstone|grainstone|boundstone|micrite|calcarenite|coquina|oolite|reef|coral|calcrete)\b/, "limestone"],
  [/\b(clays?|claystones?|mudstones?|shales?|mudrocks?|mud|argillites?|pelites?|siltstones?)\b/, "clay"],
  [/\b(sands?|sandstones?|arkoses?|gr[ae]ywackes?|wackes?|arenites?|turbidites?|flysch|molasse|greensands?|quartz arenites?|grit)\b/, "sand"],
  [/\b(gravels?|conglomerates?|breccias?|fanglomerates?)\b/, "gravel"], [/\b(silts?|loess)\b/, "silt"],
  [/\b(\w*granit\w*|\w*granodiorit\w*|monzonit\w*|tonalit\w*|\w*diorit\w*|gabbro\w*|syenit\w*|plutonic|pluton\w*|intrusive\w*|batholith|peridotit\w*|pyroxenit\w*|dunit\w*|diabase|dolerite|anorthosit\w*|aplit\w*|pegmatit\w*|ultramafic|trondhjemit\w*|charnockit\w*|norite|igneous)\b/, "granite"],
  [/\b(\w*gneiss\w*|\w*schist\w*|slates?|phyllit\w*|quartzit\w*|migmatit\w*|amphibolit\w*|metamorph\w*|serpentinit\w*|greenstones?|hornfels|mylonit\w*|granulit\w*|eclogit\w*|meta(?:sediment\w*|volcanic\w*|igneous|pelit\w*|basalt\w*|sandstones?|morphic)|m[eé]lange)\b/, "meta"],
  [/\b(basalt\w*|andesit\w*|\w*rhyolit\w*|dacit\w*|volcan\w*|lavas?|tuffs?|tuffaceous|ash|ignimbrit\w*|pyroclast\w*|trachy\w*|phonolit\w*|scoria|pumice|tephra|extrusive|latite|felsite|basanit\w*)\b/, "volcanic"],
  [/\b(gypsum|evaporit\w*|halite|anhydrite|salt)\b/, "gypsum"],
  [/\b(cherts?|flint|diatomite|radiolarite|siliciclastic|sediment\w*|clastic|unconsolidated|biogenic|deposits?|coal|lignite|bauxite|laterite|regolith|soils?|siliceous ooze|iron\w*)\b/, "mixed"],
];
// the rock that makes up most of a unit: "sandstone [50.0%..95.0%]", "Major:{limestone}", else the first one named
function mainLith(s) {
  const t = plain(s);
  if (/\[[\d.]+%/.test(t)) return t.split(";").map((x) => { const q = x.match(/^(.*?)\[([\d.]+)%?\s*\.\.\s*([\d.]+)%?\]/); return q ? [q[1], +q[3]] : [x, 0]; }).sort((a, b) => b[1] - a[1])[0][0];
  const m = t.match(/major:?\s*\{([^}]*)\}/);
  return m ? m[1] : t;
}
function typeWorld(p) {
  const name = plain(p.name), lith = mainLith(p.lith), more = plain(p.descrip).slice(0, 300);
  if (/^(water|lake|ocean|sea|ice|glacier|open water|river)s?$/.test(name.trim()) || /^(water|ice)$/.test(lith.trim())) return 0;
  const loose = first(name, EN_LOOSE) || (/^\W*$/.test(lith) || /\b(gravel|sand|silt|clay|mud|unconsolidated|sediment\w*)\b/.test(lith) ? first(plain(p.strat_name) + " " + lith, EN_LOOSE.slice(0, 3)) : 0);
  if (loose) return loose;
  const a = first(lith, EN_ROCK), b = a && a !== ID.mixed ? a : first(name, EN_ROCK), c = b && b !== ID.mixed ? b : first(more, [...EN_LOOSE, ...EN_ROCK]);
  return (c && c !== ID.mixed ? c : 0) || a || b || c || (name || lith ? ID.mixed : 0);
}

// ---------- vector tiles: only the polygons of the layer "units" and the words needed to sort them
function reader(u8) {
  let p = 0; const dec = new TextDecoder();
  const varint = () => { let r = 0, m = 1, b; do { b = u8[p++]; r += (b & 127) * m; m *= 128; } while (b & 128); return r; };
  const fields = (end, f) => { while (p < end) { const t = varint(), w = t & 7; if (w === 0) f(t >>> 3, varint()); else if (w === 2) { const n = varint(), q = p; f(t >>> 3, null, q, q + n); p = q + n; } else p += w === 5 ? 4 : 8; } };
  return { varint, fields, text: (a, b) => dec.decode(u8.subarray(a, b)), at: (q) => { p = q; }, get pos() { return p; } };
}
const WANT = new Set(["name", "strat_name", "lith", "descrip"]);
function units(buf) {
  const u8 = new Uint8Array(buf), r = reader(u8), out = { extent: 4096, list: [] };
  r.fields(u8.length, (n, _, a, b) => {
    if (n !== 3 || a == null) return;
    let name = ""; const keys = [], vals = [], feats = []; let extent = 4096;
    r.at(a);
    r.fields(b, (k, v, c, d) => { if (k === 1) name = r.text(c, d); else if (k === 2) feats.push([c, d]); else if (k === 3) keys.push(r.text(c, d)); else if (k === 4) vals.push([c, d]); else if (k === 5) extent = v; });
    if (name !== "units") return;
    out.extent = extent;
    const value = (i) => { let s = ""; r.at(vals[i][0]); r.fields(vals[i][1], (k, _v, c, d) => { if (k === 1) s = r.text(c, d); }); return s; };
    const seen = new Map();
    for (const [c, d] of feats) {
      let tags = null, geo = null, type = 0;
      r.at(c); r.fields(d, (k, v, e, f) => { if (k === 2) tags = [e, f]; else if (k === 3) type = v; else if (k === 4) geo = [e, f]; });
      if (type !== 3 || !geo) continue;
      const pick = {};
      if (tags) { r.at(tags[0]); while (r.pos < tags[1]) { const k = r.varint(), v = r.varint(); if (WANT.has(keys[k])) pick[keys[k]] = v; } }
      const id = [pick.name, pick.strat_name, pick.lith, pick.descrip].join();
      if (!seen.has(id)) seen.set(id, typeWorld(Object.fromEntries(Object.entries(pick).map(([k, v]) => [k, value(v)]))));
      out.list.push({ t: seen.get(id), geo });
    }
  });
  out.r = r;
  return out;
}
// draws the polygons of a tile into a canvas; dx, dy, f: which part of the tile, and how much enlarged
function draw(c, U, size, dx, dy, f) {
  const k = size * f / U.extent, r = U.r;
  for (const { t, geo } of U.list) {
    if (!t) continue;
    r.at(geo[0]); c.beginPath();
    let x = 0, y = 0;
    while (r.pos < geo[1]) {
      const h = r.varint(), id = h & 7; let n = Math.floor(h / 8);
      if (id === 7) { c.closePath(); continue; }
      for (; n > 0; n--) { const a = r.varint(), b = r.varint(); x += a % 2 ? -(a + 1) / 2 : a / 2; y += b % 2 ? -(b + 1) / 2 : b / 2; if (id === 1) c.moveTo(x * k - dx, y * k - dy); else c.lineTo(x * k - dx, y * k - dy); }
    }
    c.fillStyle = TYPES[t - 1][1]; c.fill("evenodd");
  }
}

// ---------- one tile of the picture
const SIZE = 512, WORLD_MAX = 12, world = new Map(); // decoded tiles of Macrostrat, the last ones kept
const RGB = TYPES.map((t) => { const v = parseInt(t[1].slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; });
const EXACT = new Map(RGB.map((a, i) => [a[0] << 16 | a[1] << 8 | a[2], i + 1]));
const state = { asked: 0, failed: 0 };
async function worldTile(z, x, y, signal) {
  const key = z + "/" + x + "/" + y;
  if (!world.has(key)) {
    world.set(key, (async () => {
      state.asked++;
      const r = await fetch("https://tiles.macrostrat.org/carto/" + key);
      if (r.status === 204 || r.status === 404) return null;
      if (!r.ok) throw new Error("macrostrat " + r.status);
      const b = await r.arrayBuffer();
      return b.byteLength ? units(b) : null;
    })().catch((e) => { world.delete(key); state.failed++; throw e; }));
    if (world.size > 48) world.delete(world.keys().next().value);
  }
  return world.get(key);
}
// fr(x, y): the numbers of the French formations on a zoom-12 tile (256 x 256) as rock types, or null
async function tile(z, x, y, fr) {
  const cv = new OffscreenCanvas(SIZE, SIZE), c = cv.getContext("2d", { willReadFrequently: true });
  const french = z >= 11 && fr ? await frenchTypes(z, x, y, fr).catch(() => null) : null;
  let holes = french ? french.reduce((n, t) => n + (t ? 0 : 1), 0) : SIZE * SIZE;
  if (holes) {
    // the tile itself; and where a detailed map leaves a gap, the coarser maps of the zooms below it
    let ok = false, err = null;
    for (const up of [Math.min(z, WORLD_MAX), 8, 5, 2].filter((v, i, a) => v <= z && a.indexOf(v) === i)) {
      const f = 2 ** (z - up), X = Math.floor(x / f), Y = Math.floor(y / f);
      try {
        const U = await worldTile(up, X, Y); ok = true;
        if (U) { const one = new OffscreenCanvas(SIZE, SIZE), o = one.getContext("2d"); draw(o, U, SIZE, (x - X * f) * SIZE, (y - Y * f) * SIZE, f); c.globalCompositeOperation = "destination-over"; c.drawImage(one, 0, 0); }
      } catch (e) { err = e; }
      const d = c.getImageData(0, 0, SIZE, SIZE).data; let gap = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 128) gap++;
      if (gap < SIZE * SIZE * 0.004) break;
    }
    if (!ok && holes === SIZE * SIZE) throw err || new Error("no rock tile");
  }
  // every pixel gets exactly one of the fifteen colours. A blend along an edge would look like a third rock, so it
  // takes the type of the clean pixel next to it.
  const im = c.getImageData(0, 0, SIZE, SIZE), d = im.data, t = new Uint8Array(SIZE * SIZE), BLEND = 255;
  for (let i = 0, q = 0; i < t.length; i++, q += 4) {
    if (french && french[i]) t[i] = french[i];
    else if (d[q + 3] === 255) t[i] = EXACT.get(d[q] << 16 | d[q + 1] << 8 | d[q + 2]) || BLEND;
    else if (d[q + 3] > 100) t[i] = BLEND;
  }
  for (let round = 0; round < 6; round++) {
    let left = 0; const was = t.slice();
    for (let i = 0; i < t.length; i++) if (was[i] === BLEND) {
      const x0 = i % SIZE, n = [x0 ? was[i - 1] : 0, x0 < SIZE - 1 ? was[i + 1] : 0, i >= SIZE ? was[i - SIZE] : 0, was[i + SIZE] || 0].find((k) => k && k < WATER);
      if (n) t[i] = n; else left++;
    }
    if (!left) break;
  }
  for (let i = 0, q = 0; i < t.length; i++, q += 4) {
    const k = t[i] >= WATER ? (t[i] = 0) : t[i];
    if (k) { [d[q], d[q + 1], d[q + 2]] = RGB[k - 1]; d[q + 3] = 255; } else d[q + 3] = 0;
  }
  c.putImageData(im, 0, 0);
  return { bitmap: await createImageBitmap(cv), types: t };
}
async function frenchTypes(z, x, y, fr) {
  const out = new Uint8Array(SIZE * SIZE);
  if (z === 11) { // four tiles, pixel for pixel
    let any = false;
    await Promise.all([0, 1, 2, 3].map(async (k) => { const i = k & 1, j = k >> 1, t = await fr(x * 2 + i, y * 2 + j); if (!t) return; any = true; for (let v = 0; v < 256; v++) out.set(t.subarray(v * 256, v * 256 + 256), (v + j * 256) * SIZE + i * 256); }));
    return any ? out : null;
  }
  // enlarged: at each point the type that weighs most among the four nearest pixels, so edges run smoothly instead of in steps
  const f = 2 ** (z - 12), X = Math.floor(x / f), Y = Math.floor(y / f), n = 256, near = new Map();
  await Promise.all([-1, 0, 1].flatMap((j) => [-1, 0, 1].map(async (i) => { near.set(i + "," + j, await fr(X + i, Y + j).catch(() => null)); })));
  const mid = near.get("0,0"); if (!mid) return null;
  const at = (a, b) => { const i = a < 0 ? -1 : a >= n ? 1 : 0, j = b < 0 ? -1 : b >= n ? 1 : 0; if (!i && !j) return mid[b * n + a]; const t = near.get(i + "," + j); return t ? t[(b - j * n) * n + a - i * n] : mid[Math.max(0, Math.min(n - 1, b)) * n + Math.max(0, Math.min(n - 1, a))]; };
  const step = n / f / SIZE, ox = (x / f - X) * n, oy = (y / f - Y) * n;
  for (let v = 0; v < SIZE; v++) {
    const b = oy + (v + 0.5) * step - 0.5, b0 = Math.floor(b), wb = b - b0;
    for (let u = 0; u < SIZE; u++) {
      const a = ox + (u + 0.5) * step - 0.5, a0 = Math.floor(a), wa = a - a0;
      const p = at(a0, b0), q = at(a0 + 1, b0), r = at(a0, b0 + 1), s = at(a0 + 1, b0 + 1);
      if (p === q && p === r && p === s) { out[v * SIZE + u] = p; continue; }
      const wp = (1 - wa) * (1 - wb), wq = wa * (1 - wb), wr = (1 - wa) * wb, ws = wa * wb;
      const P = wp + (q === p ? wq : 0) + (r === p ? wr : 0) + (s === p ? ws : 0), Q = wq + (p === q ? wp : 0) + (r === q ? wr : 0) + (s === q ? ws : 0), S = ws + (p === s ? wp : 0) + (q === s ? wq : 0) + (r === s ? wr : 0), Rr = wr + (p === r ? wp : 0) + (q === r ? wq : 0) + (s === r ? ws : 0);
      const m = Math.max(P, Q, Rr, S); out[v * SIZE + u] = m === P ? p : m === Q ? q : m === Rr ? r : s;
    }
  }
  return out;
}
window.OWA_ROCKS = { TYPES, ID, WATER, SIZE, state, typeFr, typeWorld, tile, units };
})();

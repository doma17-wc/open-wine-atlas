// Open Wine Atlas: import tasting notes from another tool (web only, loaded when someone opens the import).
//
// A member exports their notes from CellarTracker, Vivino or a spreadsheet as a CSV file and picks it here. The file is
// read in the browser and never uploaded: only the notes the member chooses to import are written to their journal,
// which then syncs like any other note. Each note is pinned to the atlas place its appellation, sub-region or region
// names: the climat or cru when the file gives the vineyard, the appellation, else the wine region. A note that names no
// region or country of the atlas is not imported; the member can download those rows again.
// Each wine is also compared with the LWIN database (Liv-ex) the atlas already searches. When producer, appellation and
// cuvée agree, the note keeps the wine's LWIN, so all notes on one wine can be found together. Anything short of that is
// left as the member wrote it: a wrong wine is worse than none.
// Nothing becomes public here: old notes can hold private lines, so the member reads them first and publishes from the
// journal.
(() => {
"use strict";
const O = window.OWA;
if (!O || window.OWA_IMPORT) return;
const { esc, t_, MY } = O;
const $ = (id) => document.getElementById(id);
const norm = O.norm;

// ---------- reading the file
// bytes to text: UTF-8 when the file is valid UTF-8, Windows-1252 otherwise (what Excel and older exports write)
function decode(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { return new TextDecoder("windows-1252").decode(b); }
}
// the separator is the candidate that splits the header line into the most cells
function delimOf(text) {
  const line = text.slice(0, text.search(/\r?\n/) < 0 ? text.length : text.search(/\r?\n/));
  let best = ",", n = 0;
  for (const d of [",", ";", "\t", "|"]) { const c = line.split(d).length; if (c > n) { n = c; best = d; } }
  return best;
}
// RFC 4180: quoted cells may hold the separator, line breaks and doubled quotes
function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  const d = delimOf(text), rows = [];
  let row = [], cell = "", q = false, i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i++; continue; }
      cell += c; i++; continue;
    }
    if (c === '"' && cell === "") { q = true; i++; continue; }
    if (c === d) { row.push(cell); cell = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; i++; continue; }
    cell += c; i++;
  }
  row.push(cell); if (row.length > 1 || row[0] !== "") rows.push(row);
  return rows;
}

// ---------- which column is what
// header names as the tools write them, compared without case, spaces or punctuation
const COLS = {
  id: ["inote", "noteid", "id"],
  wine: ["wine", "winename", "name", "title", "cuvee", "label"],
  producer: ["producer", "winery", "domaine", "estate"],
  vintage: ["vintage", "year"],
  country: ["country"],
  region: ["region"],
  subregion: ["subregion", "subarea", "district"],
  appellation: ["appellation", "denomination", "ava", "do", "origin", "place"],
  date: ["tastingdate", "datetasted", "tasted", "date", "scandate", "reviewdate", "consumed", "drinkdate"],
  note: ["tastingnotes", "tastingnote", "note", "notes", "yourreview", "review", "comments", "comment", "personalnote"],
  vineyard: ["vineyard", "climat", "cru"],
  varietal: ["varietal", "variety", "grape", "grapes", "mastervarietal"],
  flawed: ["defective", "flawed"],
  score: ["rating", "score", "points", "yourrating", "myrating", "myscore"],
  event: ["eventtitle", "event", "occasion"],
  venue: ["eventlocation", "location", "venue", "scanreviewlocation", "tastedat"],
};
const hkey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
function mapHeader(head) {
  const keys = head.map(hkey), m = {};
  for (const [f, names] of Object.entries(COLS)) for (const nme of names) { const i = keys.indexOf(nme); if (i >= 0) { m[f] = i; break; } }
  // Vivino writes both a review and a personal note: keep the second one too
  const extra = keys.indexOf("personalnote"); if (extra >= 0 && extra !== m.note) m.note2 = extra;
  const src = keys.includes("inote") || keys.includes("iwine") || keys.includes("mastervarietal") && keys.includes("cscore") ? "cellartracker" : keys.includes("scandate") || keys.includes("yourrating") ? "vivino" : "file";
  return { m, src };
}
const SRC_NAME = { cellartracker: "CellarTracker", vivino: "Vivino", file: "" };

// ---------- dates and scores
const pad = (n) => String(n).padStart(2, "0");
const validYMD = (y, mo, d) => y > 1900 && y < 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
// day first or month first is decided once for the whole file (see dayFirstOf)
function parseDate(s, dayFirst) {
  s = String(s || "").trim(); if (!s) return "";
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return validYMD(+m[1], +m[2], +m[3]) ? m[1] + "-" + pad(m[2]) + "-" + pad(m[3]) : "";
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) { const a = +m[1], b = +m[2], y = +m[3], d = dayFirst ? a : b, mo = dayFirst ? b : a; return validYMD(y, mo, d) ? y + "-" + pad(mo) + "-" + pad(d) : ""; }
  const t = Date.parse(s);
  if (!isNaN(t)) { const x = new Date(t); return validYMD(x.getFullYear(), x.getMonth() + 1, x.getDate()) ? x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()) : ""; }
  return "";
}
// a file that has 25/3/2024 somewhere is day first, one that has 3/25/2024 is month first; when no row tells, CellarTracker
// writes month first and a file with dots (25.3.2024) is day first
function dayFirstOf(values, src) {
  let dayF = 0, monF = 0, dots = 0;
  for (const v of values) { const m = String(v || "").trim().match(/^(\d{1,2})([-/.])(\d{1,2})[-/.]\d{4}/); if (!m) continue; if (+m[1] > 12) dayF++; if (+m[3] > 12) monF++; if (m[2] === ".") dots++; }
  if (dayF !== monF) return dayF > monF;
  return src === "cellartracker" ? false : dots > 0 || src !== "cellartracker";
}
// the journal keeps a score out of 100. A rating on another scale is not converted: it is written at the top of the note.
function readScore(v) {
  const x = parseFloat(String(v || "").replace(",", ".").replace(/[^0-9.]/g, ""));
  if (!isFinite(x) || x <= 0) return {};
  if (x >= 50 && x <= 100) return { score: String(Math.round(x)) };
  if (x <= 5) return { line: t_("Rating: {n}/5", { n: String(x) }) };
  if (x <= 20) return { line: t_("Rating: {n}/20", { n: String(x) }) };
  return {};
}

// ---------- finding the place
// words tools add to an appellation that the atlas name does not carry
const DROP = /\b(aoc|aop|a o c|doc|docg|dop|do|doca|ava|igt|igp|vdp|pdo|pgi|wo|gi|appellation|controlee|protegee|grand cru|premier cru|1er cru|1er|cru classe|classico superiore|superiore|riserva|villages?)\b/g;
const CC_ALIAS = { usa: "US", "united states": "US", "united states of america": "US", us: "US", uk: "GB", "united kingdom": "GB", england: "GB", "great britain": "GB",
  "czech republic": "CZ", holland: "NL", "south africa": "ZA", "new zealand": "NZ", turkey: "TR", turkiye: "TR", "north macedonia": "MK", macedonia: "MK",
  deutschland: "DE", italia: "IT", espana: "ES", schweiz: "CH", suisse: "CH", svizzera: "CH", osterreich: "AT" };
// region names as tools write them in English, and a few short forms, to the names of the atlas
const REGION_ALIAS = {
  FR: { burgundy: "bourgogne", rhone: "vallee du rhone", "rhone valley": "vallee du rhone", "loire valley": "vallee de la loire", loire: "vallee de la loire", "southwest france": "sud ouest",
    "south west france": "sud ouest", "languedoc roussillon": "languedoc", corsica: "corse", savoie: "savoie and bugey", savoy: "savoie and bugey", "rhone savoie": "savoie and bugey", "clos vougeot": "clos de vougeot",
    "muscadet de sevre et maine": "muscadet sevre et maine", "castillon cotes de bordeaux": "cotes de bordeaux castillon", "blaye cotes de bordeaux": "cotes de bordeaux blaye", "francs cotes de bordeaux": "cotes de bordeaux francs",
    "cotes de bourg": "bourg", "moulis en medoc": "moulis", "bourgogne passetoutgrains": "bourgogne passe tout grains", "bourgogne vezelay": "vezelay", "coteaux varois": "coteaux varois en provence",
    "romanee st vivant": "romanee saint vivant", "coteaux du languedoc": "languedoc", "vin de savoie ayse": "vin de savoie", "cotes du rhone brezeme": "cotes du rhone", "fiefs vendeens brem": "fiefs vendeens", "vouvray petillant": "vouvray" },
  IT: { piedmont: "piemonte", tuscany: "toscana", sicily: "sicilia", sardinia: "sardegna", lombardy: "lombardia", apulia: "puglia", latium: "lazio", abruzzi: "abruzzo", "aosta valley": "valle d aosta",
    "trentino alto adige veneto": "trentino alto adige", friuli: "friuli venezia giulia", "northern piedmont": "alto piemonte", collio: "collio goriziano", "rosso di valtellina": "valtellina rosso", "lacryma christi del vesuvio": "vesuvio", "albana di romagna": "romagna albana",
    "sangiovese di romagna": "romagna", "irpinia campi taurasini": "irpinia", "lacrima di morro d alba": "lacrima di morro", "lambrusco di modena": "modena", "golfo del tigullio portofino": "portofino", "colli tortonesi terre di libarna": "colli tortonesi",
    "prosecco di conegliano valdobbiadene": "conegliano valdobbiadene prosecco", "prosecco di valdobbiadene": "conegliano valdobbiadene prosecco",
    donnas: "valle d aosta", "enfer d arvier": "valle d aosta", "arnad montjovet": "valle d aosta", chambave: "valle d aosta", torrette: "valle d aosta", "blanc de morgex et de la salle": "valle d aosta" },
  ES: { catalonia: "catalunya", andalusia: "andalucia", "balearic islands": "illes balears", "canary islands": "canarias", "basque country": "pais vasco", valencia: "comunitat valenciana" },
  DE: { "mosel saar ruwer": "mosel", palatinate: "pfalz", franconia: "franken" },
  PT: { alentejano: "alentejo" }, US: { carneros: "los carneros" },
  HU: { tokaji: "tokaj", szekszardi: "szekszard" }, HR: { istra: "hrvatska istra", "zapadna istra": "hrvatska istra" },
  GR: { santorini: "Σαντορίνη", naoussa: "Νάουσα", nemea: "Νεμέα" },   // the register writes these in Greek
};
const ART = new Set("le la les l de du des d di del della dei degli delle do da dos das the il lo i gli en aux au a et e y and und vom von".split(" "));
const bare = (k) => k.split(" ").filter((w) => w && !ART.has(w)).join(" ");
// colour and style words that follow an appellation name in a list: "Bourgogne Blanc", "Jurançon Sec"
const STYLE = /\b(blanc|rouge|rose|bianco|rosso|rosato|sec|moelleux|demi sec|brut|cremant|passito|classico|superiore|sur lie|docg?|igt|igp)\b/g;
let ADMIN = false, FOR = null;   // FOR: the member the atlas team is loading notes for
let PLACES = null, CC = null, SITES = null, NODES = null;
function buildIndex() {
  if (PLACES) return;
  PLACES = new Map(); CC = new Map(); SITES = new Map(); NODES = new Map();
  for (const [cc, name] of Object.entries(O.COUNTRY_EN || {})) CC.set(norm(name), cc);
  for (const [k, cc] of Object.entries(CC_ALIAS)) CC.set(k, cc);
  const add = (k, r) => { if (!k) return; const a = PLACES.get(k); if (a) a.push(r); else PLACES.set(k, [r]); };
  for (const r of O.INDEX) {
    const k = norm(r[0]);
    add(k || r[0], r);
    if (r[7]) for (const alt of String(r[7]).split(", ")) add(norm(alt), r);
    // a cru or climat under its appellation: "Volnay premier cru Frémiets" of Volnay is volnay|fremiets
    if (r[5] && (r[3] === "vineyard" || r[3] === "subzone")) {
      const par = norm(r[5]), own = k.startsWith(par + " ") ? k.slice(par.length + 1) : k;
      const site = bare(own.replace(/^(premier|grand) cru /, ""));
      const key = r[2] + "|" + par + "|" + site;
      if (site && !SITES.has(key)) SITES.set(key, r);
    }
  }
  // the wine regions of the explorer, nearest the top first: g:FR/bourgogne before a group of the same name further down
  const nodes = (O.TREE && O.TREE.nodes) || {};
  Object.keys(nodes).filter((k) => k.startsWith("g:")).sort((a, b) => a.length - b.length).forEach((k) => {
    const n = nodes[k]; if (!n[0] || n[0] === "Regional appellations") return;
    const key = k.slice(2, 4) + "|" + norm(n[0]); if (!NODES.has(key)) NODES.set(key, k);
  });
}
const LEVEL_PRI = { appellation: 0, region: 1, subzone: 2, vineyard: 3 };
function pick(list, cc) {
  if (!list) return null;
  const same = cc ? list.filter((r) => r[2] === cc) : list;
  // with a country, only a place of that country; without one, only a name that is not shared across countries
  const pool = cc ? same : new Set(list.map((r) => r[2])).size === 1 ? list : [];
  if (!pool.length) return null;
  return pool.slice().sort((a, b) => (LEVEL_PRI[a[3]] ?? 9) - (LEVEL_PRI[b[3]] ?? 9))[0];
}
const known = (raw) => { const k = norm(raw || ""); return !k || k === "unknown" || k === "n a" || k === "na" ? "" : k; };
const tidy = (s) => s.replace(/\s+/g, " ").trim();
const ccOf = (country) => country ? (CC.get(norm(country)) || (country.length === 2 ? country.toUpperCase() : "")) : "";
// the spellings of one appellation, the closest first
function spellings(raw, cc) {
  const k = known(raw); if (!k) return [];
  const al = REGION_ALIAS[cc] || {}, out = [k, tidy(k.replace(DROP, " "))];
  out.push(tidy(out[1].replace(STYLE, " ")));
  // "Valtellina Superiore - Sassella": the part before the dash
  if (/ [-–] /.test(raw)) out.push(...spellings(raw.split(/ [-–] /)[0], cc));
  return [...new Set(out.flatMap((x) => al[x] ? [al[x], x] : [x]).filter(Boolean))];
}
function findRecord(o, cc) {
  const apps = spellings(o.appellation, cc), v = known(o.vineyard);
  if (v && cc) for (const a of apps) { const r = SITES.get(cc + "|" + a + "|" + bare(v)); if (r) return r; }
  for (const a of apps) { const r = pick(PLACES.get(a), cc); if (r) return r; }
  return null;
}
// the wine region of the explorer when no appellation fits: "Toscana IGT" goes to Toscana. It has no pin on the map.
function findRegion(o, cc) {
  if (!cc) return null;
  for (const raw of [o.appellation, o.subregion, o.region]) for (const k of spellings(raw, cc)) {
    const n = NODES.get(cc + "|" + k); if (n) return n;
    if (raw !== o.appellation) { const r = pick(PLACES.get(k), cc); if (r && r[3] !== "vineyard") return r[1]; }
  }
  return O.TREE && O.TREE.nodes["g:" + cc] ? "g:" + cc : null;
}
const asPlace = (r) => ({ placeId: r[1], place: r[0], country: r[2], lat: (r[6][1] + r[6][3]) / 2, lon: (r[6][0] + r[6][2]) / 2 });
function placeByKey(k) {
  const r = O.recOf(k); if (r) return asPlace(r);
  return k.startsWith("g:") && O.TREE.nodes[k] ? { placeId: k, place: O.labelOf(k), country: k.slice(2, 4), region: true } : null;
}
// most precise first: the cru of the file, the place of the matched wine when it lies inside the appellation, the region
function findPlace(o, wine) {
  buildIndex();
  const cc = ccOf(o.country);
  if (o.country && !cc) return null;   // a country the atlas does not cover
  const r = findRecord(o, cc), wk = wine && wine[2] >= 0 ? O.PROD.places[wine[2]] : "", wr = wk && O.recOf(wk);
  // the database names the cru and the file writes it in the wine's name only
  if (r && wr && wr !== r && (wr[3] === "vineyard" || wr[3] === "subzone") && wr[5] && norm(wr[5]) === norm(r[0])) {
    const own = bare(norm(wr[0]).replace(norm(wr[5]), "").replace(/ (premier|grand) cru /, " ")), name = new Set(toks(o.wine));
    if (own && own.split(" ").every((x) => has(name, x))) return asPlace(wr);
  }
  if (r) return asPlace(r);
  if (wr && !known(o.appellation) && (!cc || wr[2] === cc)) return asPlace(wr);
  const k = findRegion(o, cc);
  return k ? placeByKey(k) : null;
}

// ---------- finding the wine in the LWIN database
const HOUSE = new Set(("domaine domaines chateau chateaux maison fattoria azienda agricola vitivinicola az agr cantina cantine tenuta tenute podere poderi weingut bodega bodegas vina vinedos vignoble vignobles winery wineries " +
  "vineyard vineyards wines wine cellar cellars estate cascina cave caves vigneron vignerons viticoltori societa soc fils figli figlio pere freres fratelli flli veuve company co inc").split(" "));
const CRU = new Set("premier grand cru crus classe 1er 2eme 3eme 4eme 5eme doc docg aoc igt igp ava superiore classico villages village exceptionnel bourgeois".split(" "));
const SAME = { "1er": "premier", st: "saint", ste: "sainte", vv: "vieilles vignes", "1ere": "premier" };
const COLOUR = { r: new Set(["rouge", "rosso", "red", "tinto", "nero"]), w: new Set(["blanc", "bianco", "white", "blanco"]) };
const PLAIN = new Set("riserva reserva reserve rosso rouge red bianco blanc white rosato rose vieilles vignes cuvee vintage brut sec estate".split(" "));
const WHITE = /chardonnay|riesling|sauvignon blanc|chenin|white|blanc|bianco|aligote|viognier|marsanne|roussanne|gruner|garganega|fiano|greco|falanghina|vermentino|arneis|melon|albarino|carricante|verdicchio|trebbiano|timorasso|savagnin|pinot gri|gewurz|muscat|assyrtiko|furmint|friulano|malvasia/;
const RED = /pinot noir|nebbiolo|sangiovese|syrah|grenache|cabernet|merlot|red |gamay|barbera|dolcetto|aglianico|zinfandel|tempranillo|nerello|mourvedre|malbec|montepulciano|corvina|sagrantino|carignan|freisa|lagrein|teroldego|schiava|poulsard|trousseau/;
const toks = (s) => norm(s).split(" ").flatMap((w) => (SAME[w] || w).split(" ")).filter((w) => w && !ART.has(w));
const near = (a, b) => {   // the same word, or one letter apart in a long word (Frémiets, Fremiet)
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
};
const has = (set, w) => { for (const x of set) if (near(x, w)) return true; return false; };
const houseKey = (s) => { const t = toks(s), c = t.filter((w) => !HOUSE.has(w)); return [...new Set(c.length ? c : t)].sort().join(" "); };
let HOUSES = null;
function buildHouses() {
  if (HOUSES || !O.PROD || !O.WINES) return;
  HOUSES = new Map();
  O.PROD.p.forEach((x, i) => { const k = x[1] + "|" + houseKey(x[0]); if (!HOUSES.has(k)) HOUSES.set(k, []); HOUSES.get(k).push(i); });
}
// -> a wine of the database, or null. Every word that names the cuvée has to agree on both sides.
function findWine(o) {
  buildHouses(); if (!HOUSES) return null;
  buildIndex();
  const cc = ccOf(o.country), houses = cc && o.producer ? HOUSES.get(cc + "|" + houseKey(o.producer)) : null;
  if (!houses) return null;
  const pt = toks(o.producer), app = new Set([o.appellation, o.subregion, o.region].flatMap((x) => known(x) ? toks(x) : []).filter((w) => !CRU.has(w)));
  const grape = new Set(toks(o.varietal || ""));
  // "Black Label (Etichetta Nera)": with, without and only the words in brackets
  const raw = String(o.wine || ""), inner = (raw.match(/\(([^)]+)\)/) || [])[1] || "", outer = raw.replace(/\([^)]*\)/g, " ");
  const forms = inner ? [raw, outer, outer.replace(/[^ ]+$/, "") + " " + inner] : [raw];
  if (inner) { const a = outer.split(" ").filter((w) => app.has(norm(w)) || pt.includes(norm(w))).join(" "); forms.push(a + " " + inner); }
  const colour = norm(o.varietal || "") + " ";
  const want = WHITE.test(colour) ? "w" : RED.test(colour) ? "r" : "";
  // the rank can stand in the appellation column only ("Volnay 1er Cru"), so both are read
  const rank = (t) => { const k = " " + norm(t).replace(/\b1er\b/g, "premier") + " "; return { pc: / premier cru /.test(k) && !/classe/.test(k), gc: / grand cru /.test(k) && !/ classe| emilion /.test(k), cl: / classico /.test(k), su: / superiore /.test(k), vi: / villages? /.test(k) }; };
  const TR = rank(raw + " " + (known(o.appellation) ? o.appellation : ""));
  const split = (words, house) => { const own = words.filter((w) => !house.includes(w)); return { app: own.filter((w) => app.has(w)), cuvee: [...new Set(own.filter((w) => !app.has(w) && !CRU.has(w)))] }; };
  const hr = findRecord(o, cc), home = hr ? hr[1] : findRegion(o, cc);
  const hits = [];
  for (const h of houses) for (const i of O.winesOf.get(h) || []) {
    const w = O.WINES[i];
    if (want && (w[3] === "r" || w[3] === "w") && w[3] !== want) continue;
    const LR = rank(w[0]);
    if (LR.pc !== TR.pc || LR.gc !== TR.gc && !/emilion/.test(norm(o.appellation || "")) || LR.cl && !TR.cl || LR.su && !TR.su || LR.vi !== TR.vi) continue;
    if (TR.cl && !LR.cl && /chianti/.test(norm(w[0]))) continue;
    const L = split(toks(w[0]), toks(O.PROD.p[h][0]).concat(pt)), loose = (TR.cl !== LR.cl ? 1 : 0) + (TR.su !== LR.su ? 1 : 0);
    for (const f of forms) {
      const T = split(toks(f), pt);
      const extraT = T.cuvee.filter((x) => !has(L.cuvee, x)), extraL = L.cuvee.filter((x) => !has(T.cuvee, x));
      // the grape may be named on one side only, and so may the colour the grape already tells
      const free = (x) => grape.has(x) || COLOUR[want] && COLOUR[want].has(x);
      if (!extraT.every(free) || !extraL.every(free)) continue;
      // the appellation is named on both sides, or on neither (a Bordeaux château). The database often leaves it out when
      // the cuvée has a name of its own; a bare "Riserva" or "Rosso" is no such name, so then the place has to agree
      const sameApp = T.app.length === 0 ? L.app.length === 0 : T.app.every((x) => L.app.includes(x));
      if (!sameApp) {
        if (L.app.length) continue;
        // a house can give one name to two appellations (Cinque Querce: Taurasi and Irpinia)
        const at = w[2] >= 0 ? O.recOf(O.PROD.places[w[2]]) : null;
        if (hr && at && at !== hr && norm(at[5]) !== norm(hr[0])) continue;
        const named = L.cuvee.some((x) => !grape.has(x) && !PLAIN.has(x));
        if (!named && !(w[2] >= 0 && home && O.PROD.places[w[2]] === home)) continue;
      }
      hits.push([extraT.length + extraL.length + loose + (sameApp ? 0 : 1), i]); break;
    }
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a[0] - b[0]);
  const best = hits.filter((x) => x[0] === hits[0][0]), names = new Set(best.map((x) => norm(O.WINES[x[1]][0])));
  return names.size === 1 ? O.WINES[best[0][1]] : null;   // two different wines fit equally: leave it open
}

// ---------- rows to notes
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
const NOTE_MAX = O.NOTE_MAX || 3000;
const SHORT = { cellartracker: "ct", vivino: "vv", file: "f" };
function build(rows) {
  const { m, src } = mapHeader(rows[0]);
  const body = rows.slice(1);
  const get = (r, f) => (m[f] == null ? "" : String(r[m[f]] ?? "").trim());
  const out = { src, total: body.length, ok: [], noPlace: [], empty: 0, dup: 0, regions: 0, wines: 0, flawed: 0, head: rows[0], hasNote: m.note != null || m.score != null, hasOrigin: m.appellation != null || m.region != null || m.subregion != null };
  if (!out.hasNote || !out.hasOrigin || m.wine == null) return out;
  const dayFirst = dayFirstOf(body.map((r) => get(r, "date")), src);
  const have = new Set(FOR ? [] : MY.journal.map((j) => j.at));   // for a member the database skips what is already there
  const seen = new Set();
  for (const r of body) {
    let note = [get(r, "note"), m.note2 != null ? String(r[m.note2] ?? "").trim() : ""].filter(Boolean).join("\n\n");
    const sc = readScore(get(r, "score"));
    if (!note && !sc.score && !sc.line) { out.empty++; continue; }
    if (sc.line) note = sc.line + (note ? "\n" + note : "");
    const producer = get(r, "producer");
    let wine = get(r, "wine");
    if (producer && !norm(wine).startsWith(norm(producer))) wine = (producer + " " + wine).trim();
    const v = get(r, "vintage"), vintage = /^(19|20)\d{2}$/.test(v) ? v : "";
    const date = parseDate(get(r, "date"), dayFirst);
    const id = get(r, "id");
    const at = "imp:" + SHORT[src] + ":" + (id && /^[\w-]{1,60}$/.test(id) ? id : hash([wine, vintage, date, note.slice(0, 200)].join("|")));
    if (have.has(at) || seen.has(at)) { out.dup++; continue; }
    seen.add(at);
    const o = { country: get(r, "country"), region: get(r, "region"), subregion: get(r, "subregion"), appellation: get(r, "appellation"), vineyard: get(r, "vineyard"), varietal: get(r, "varietal"), producer, wine: get(r, "wine") };
    const w = findWine(o), p = findPlace(o, w);
    if (!p) { out.noPlace.push({ row: r, origin: [o.appellation || o.subregion || o.region, o.country].filter(Boolean).join(", ") || "–" }); continue; }
    const event = get(r, "event").slice(0, 80), venue = get(r, "venue").slice(0, 80);
    const region = p.region; delete p.region;
    const flawed = /^(true|yes|1)$/i.test(get(r, "flawed"));
    out.ok.push({ at, ...p, wine: wine.slice(0, 140), vintage, lwin: w ? w[4] : undefined,
      score: sc.score || "", date, note: note.slice(0, NOTE_MAX), flawed: flawed || undefined, tastedAt: event || venue ? { event: event || undefined, venue: venue || undefined } : undefined, from: src });
    if (region) out.regions++; if (w) out.wines++; if (flawed) out.flawed++;
  }
  return out;
}

// ---------- for the atlas team: load the file a member sent into that member's account. The database checks who is asking
// (admin_import_tastings), only adds notes and drops any public mark. Everyone else never sees the field.
const rpc = (name, args) => window.OWA_ACCOUNT.rpc(name, args);
function teamField() {
  return ADMIN ? '<form id="imp-for" class="imp-for"><label>For a member (atlas team only)<input id="imp-mail" type="email" autocomplete="off" placeholder="Leave empty for your own journal" value="' + esc(FOR ? FOR.email : "") + '"></label>' +
    '<button class="mini-btn">Check account</button><p class="note" id="imp-who">' + (FOR ? whoText() : "") + "</p></form>" : "";
}
const whoText = () => "Notes go to <b>" + esc(FOR.email) + "</b>. " + fmt(FOR.notes) + " notes there now. Passport " + (FOR.passport_public ? "public" : "private") + ".";
async function chooseMember() {
  const mail = $("imp-mail").value.trim().toLowerCase(), out = $("imp-who");
  FOR = null; out.textContent = ""; if (!mail) return true;
  try {
    const m = await rpc("admin_import_member", { p_email: mail });
    if (!m || !m.found) { out.textContent = "No account with this email."; return false; }
    FOR = { email: mail, ...m }; out.innerHTML = whoText(); return true;
  } catch (e) { console.warn(e); out.textContent = "Could not check this account. Try again."; return false; }
}
async function sendToMember(btn) {
  const rows = R.ok, who = FOR, step = 200; let added = 0;
  btn.disabled = true;
  try {
    for (let i = 0; i < rows.length; i += step) {
      added += await rpc("admin_import_tastings", { p_email: who.email, p_rows: rows.slice(i, i + step).map((j) => JSON.parse(JSON.stringify(j))) });
      btn.textContent = fmt(Math.min(i + step, rows.length)) + " of " + fmt(rows.length);
    }
  } catch (e) {
    console.warn(e); btn.disabled = false; btn.textContent = "Try again";
    O.toast(fmt(added) + " notes added, then it stopped. Try again: nothing is added twice."); return;
  }
  R = null; FOR = null; O.closeModal();
  O.toast(fmt(added) + " notes added to " + esc(who.email) + ", all private." + (added < rows.length ? " " + fmt(rows.length - added) + " were already there." : ""));
}

// ---------- the dialog
let R = null;
const fmt = (n) => Number(n).toLocaleString(O.LOCALE);
function intro(msg) {
  return '<span class="ey">' + t_("Tasting journal") + "</span><h3>" + t_("Import your tasting notes") + "</h3>" +
    "<p>" + t_("Bring the notes you wrote elsewhere into your journal. Export them as a CSV file from CellarTracker, Vivino or a spreadsheet and choose the file here.") + "</p>" +
    '<p class="note">' + t_("The file is read on this device and is not uploaded. Only the notes you import are saved to your journal. They stay private until you publish them.") + "</p>" +
    '<p class="note">' + t_("The file needs a column for the wine, one for its appellation or region and one for the note or the score.") + "</p>" +
    teamField() +
    (msg ? '<p class="note" style="color:var(--copper)">' + esc(msg) + "</p>" : "") +
    '<div class="row"><label class="mini-btn" style="cursor:pointer">' + t_("Choose a CSV file") + '<input id="imp-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" hidden></label></div>';
}
function preview() {
  const top = new Map();
  R.noPlace.forEach((x) => top.set(x.origin, (top.get(x.origin) || 0) + 1));
  const miss = [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const name = SRC_NAME[R.src];
  return '<span class="ey">' + t_("Tasting journal") + "</span><h3>" + t_("Import your tasting notes") + "</h3>" +
    "<p>" + (name ? t_("{n} rows read from a {source} export.", { n: fmt(R.total), source: name }) : t_("{n} rows read from the file.", { n: fmt(R.total) })) + "</p>" +
    (FOR ? '<p class="note" id="imp-who">' + whoText() + "</p>" : "") +
    '<ul class="imp-sum">' +
    "<li><b>" + fmt(R.ok.length - R.regions) + "</b> " + t_("notes placed on their appellation or cru") + "</li>" +
    (R.regions ? "<li><b>" + fmt(R.regions) + "</b> " + t_("notes placed on their wine region, without a pin on the map") + "</li>" : "") +
    (R.wines ? "<li><b>" + fmt(R.wines) + "</b> " + t_("wines recognised in the wine list; the others keep the name you wrote") + "</li>" : "") +
    (R.flawed ? "<li><b>" + fmt(R.flawed) + "</b> " + t_("marked as a flawed bottle") + "</li>" : "") +
    (R.noPlace.length ? "<li><b>" + fmt(R.noPlace.length) + "</b> " + t_("notes from an origin the atlas does not know yet") + "</li>" : "") +
    (R.dup ? "<li><b>" + fmt(R.dup) + "</b> " + t_("already in your journal") + "</li>" : "") +
    (R.empty ? "<li><b>" + fmt(R.empty) + "</b> " + t_("rows without a note or a score") + "</li>" : "") + "</ul>" +
    (R.ok.length ? '<div class="imp-list">' + R.ok.slice(0, 6).map((j) => "<div><b>" + esc([j.wine, j.vintage].filter(Boolean).join(" ")) + "</b><span>" + esc(j.place) + " · " + esc(j.country) + (j.date ? " · " + esc(j.date) : "") + "</span></div>").join("") +
      (R.ok.length > 6 ? '<div class="note">' + t_("and {n} more", { n: fmt(R.ok.length - 6) }) + "</div>" : "") + "</div>" : "") +
    (miss.length ? '<p class="note">' + t_("Not placed, most frequent first:") + " " + miss.map(([o, n]) => esc(o) + " (" + n + ")").join(", ") + '. <button class="mini-btn" id="imp-miss">' + t_("Download these rows") + "</button></p>" : "") +
    (R.ok.length ? '<p class="note">' + (FOR ? "Every note arrives private. The member reads them and decides what to publish." : t_("All imported notes stay private. Read through them in your journal, then publish the ones you want, or all of them.")) + "</p>" : "") +
    '<div class="row">' + (R.ok.length ? '<button class="primary" id="imp-go">' + t_("Import {n} notes", { n: fmt(R.ok.length) }) + "</button>" : "") +
    '<button class="mini-btn" id="imp-back">' + t_("Choose another file") + "</button></div>";
}
function show(html) {
  O.openModal('<div class="imp">' + html + "</div>");
  const f = $("imp-file");
  if ($("imp-for")) $("imp-for").onsubmit = (e) => { e.preventDefault(); chooseMember(); };
  if (f) f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    // an address that does not check out stops here: the notes must not end up in the wrong journal
    if ($("imp-mail") && !(await chooseMember())) { f.value = ""; return; }
    if (file.size > 30 * 1024 * 1024) { show(intro(t_("That file is too large. Export only your tasting notes."))); return; }
    let rows;
    try { rows = parseCSV(decode(await file.arrayBuffer())); } catch (e) { show(intro(t_("That file could not be read."))); return; }
    if (rows.length < 2) { show(intro(t_("That file has no rows."))); return; }
    await O.loadWines();   // without the wine list the notes still come in, only not tied to a wine
    R = build(rows);
    if (!R.hasNote || !R.hasOrigin || !R.ok.length && !R.noPlace.length && !R.dup && !R.empty) {
      show(intro(t_("We could not find the columns we need. The file needs the wine, its appellation or region, and a note or a score."))); return; }
    show(preview());
  };
  if ($("imp-back")) $("imp-back").onclick = () => { R = null; show(intro()); };
  if ($("imp-miss")) $("imp-miss").onclick = () => {
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const text = [R.head.map(q).join(",")].concat(R.noPlace.map((x) => x.row.map(q).join(","))).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" })); a.download = "notes-not-placed.csv";
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  if ($("imp-go")) $("imp-go").onclick = () => {
    if (FOR) { sendToMember($("imp-go")); return; }
    const n = R.ok.length;
    for (const j of R.ok) { if (!j.tastedAt) delete j.tastedAt; MY.journal.push(j); }
    R = null;
    O.saveMY("journal"); O.closeModal(); O.renderDash();
    O.toast(t_("{n} notes imported. They are private.", { n: fmt(n) }));
  };
}
window.OWA_IMPORT = { open: () => {
  R = null; FOR = null; show(intro());
  if (!ADMIN && window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn()) rpc("is_admin").then((a) => { if (a === true) { ADMIN = true; if (!R && $("imp-file")) show(intro()); } }, () => {});
}, _test: { parseCSV, mapHeader, parseDate, dayFirstOf, readScore, findPlace, findWine, build } };
})();

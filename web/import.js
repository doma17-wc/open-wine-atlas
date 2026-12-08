// Open Wine Atlas: import tasting notes from another tool (web only, loaded when someone opens the import).
//
// A member exports their notes from CellarTracker, Vivino or a spreadsheet as a CSV file and picks it here. The file is
// read in the browser and never uploaded: only the notes the member chooses to import are written to their journal,
// which then syncs like any other note. Each note is pinned to the atlas place its appellation, sub-region or region
// names. A note whose origin the atlas does not know is not imported; the member can download those rows again.
// Nothing becomes public unless the member ticks the box, and then only on a public Passport, like every other note.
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
  const src = keys.includes("inote") || keys.includes("iwine") ? "cellartracker" : keys.includes("scandate") || keys.includes("yourrating") ? "vivino" : "file";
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
let PLACES = null, CC = null;
function buildIndex() {
  if (PLACES) return;
  PLACES = new Map(); CC = new Map();
  for (const [cc, name] of Object.entries(O.COUNTRY_EN || {})) CC.set(norm(name), cc);
  for (const [k, cc] of Object.entries(CC_ALIAS)) CC.set(k, cc);
  const add = (k, r) => { if (!k) return; const a = PLACES.get(k); if (a) a.push(r); else PLACES.set(k, [r]); };
  for (const r of O.INDEX) {
    add(norm(r[0]), r);
    if (r[7]) for (const alt of String(r[7]).split(", ")) add(norm(alt), r);
  }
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
function findPlace(o) {
  buildIndex();
  const cc = o.country ? (CC.get(norm(o.country)) || (o.country.length === 2 ? o.country.toUpperCase() : "")) : "";
  if (o.country && !cc) return null;   // a country the atlas does not cover
  for (const raw of [o.appellation, o.subregion, o.region]) {
    const k = norm(raw || "");
    if (!k || k === "unknown" || k === "n a" || k === "na") continue;
    const tries = [k, k.replace(DROP, " ").replace(/\s+/g, " ").trim()];
    for (const t of tries) { const r = t && pick(PLACES.get(t), cc); if (r) return r; }
  }
  return null;
}

// ---------- rows to notes
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
const SHORT = { cellartracker: "ct", vivino: "vv", file: "f" };
function build(rows) {
  const { m, src } = mapHeader(rows[0]);
  const body = rows.slice(1);
  const get = (r, f) => (m[f] == null ? "" : String(r[m[f]] ?? "").trim());
  const out = { src, total: body.length, ok: [], noPlace: [], empty: 0, dup: 0, head: rows[0], hasNote: m.note != null || m.score != null, hasOrigin: m.appellation != null || m.region != null || m.subregion != null };
  if (!out.hasNote || !out.hasOrigin || m.wine == null) return out;
  const dayFirst = dayFirstOf(body.map((r) => get(r, "date")), src);
  const have = new Set(MY.journal.map((j) => j.at));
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
    const o = { country: get(r, "country"), region: get(r, "region"), subregion: get(r, "subregion"), appellation: get(r, "appellation") };
    const p = findPlace(o);
    if (!p) { out.noPlace.push({ row: r, origin: [o.appellation || o.subregion || o.region, o.country].filter(Boolean).join(", ") || "–" }); continue; }
    const event = get(r, "event").slice(0, 80), venue = get(r, "venue").slice(0, 80);
    out.ok.push({ at, placeId: p[1], place: p[0], country: p[2], lat: (p[6][1] + p[6][3]) / 2, lon: (p[6][0] + p[6][2]) / 2, wine: wine.slice(0, 140), vintage,
      score: sc.score || "", date, note: note.slice(0, 3000), tastedAt: event || venue ? { event: event || undefined, venue: venue || undefined } : undefined, from: src });
  }
  return out;
}

// ---------- the dialog
let R = null;
const fmt = (n) => Number(n).toLocaleString(O.LOCALE);
const signedIn = () => !!(window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn());
function intro(msg) {
  return '<span class="ey">' + t_("Tasting journal") + "</span><h3>" + t_("Import your tasting notes") + "</h3>" +
    "<p>" + t_("Bring the notes you wrote elsewhere into your journal. Export them as a CSV file from CellarTracker, Vivino or a spreadsheet and choose the file here.") + "</p>" +
    '<p class="note">' + t_("The file is read on this device and is not uploaded. Only the notes you import are saved to your journal. They stay private unless you choose to share them.") + "</p>" +
    '<p class="note">' + t_("The file needs a column for the wine, one for its appellation or region and one for the note or the score.") + "</p>" +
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
    '<ul class="imp-sum">' +
    "<li><b>" + fmt(R.ok.length) + "</b> " + t_("notes placed on the map, ready to import") + "</li>" +
    (R.noPlace.length ? "<li><b>" + fmt(R.noPlace.length) + "</b> " + t_("notes from an origin the atlas does not know yet") + "</li>" : "") +
    (R.dup ? "<li><b>" + fmt(R.dup) + "</b> " + t_("already in your journal") + "</li>" : "") +
    (R.empty ? "<li><b>" + fmt(R.empty) + "</b> " + t_("rows without a note or a score") + "</li>" : "") + "</ul>" +
    (R.ok.length ? '<div class="imp-list">' + R.ok.slice(0, 6).map((j) => "<div><b>" + esc([j.wine, j.vintage].filter(Boolean).join(" ")) + "</b><span>" + esc(j.place) + " · " + esc(j.country) + (j.date ? " · " + esc(j.date) : "") + "</span></div>").join("") +
      (R.ok.length > 6 ? '<div class="note">' + t_("and {n} more", { n: fmt(R.ok.length - 6) }) + "</div>" : "") + "</div>" : "") +
    (miss.length ? '<p class="note">' + t_("Not placed, most frequent first:") + " " + miss.map(([o, n]) => esc(o) + " (" + n + ")").join(", ") + '. <button class="mini-btn" id="imp-miss">' + t_("Download these rows") + "</button></p>" : "") +
    (R.ok.length && signedIn() ? '<label class="acct-agree imp-share"><input id="imp-public" type="checkbox"><span>' +
      t_("Share all imported notes on my Wine Passport. They show under your name on the places they come from. You can make any note private again.") + "</span></label>" : "") +
    '<div class="row">' + (R.ok.length ? '<button class="primary" id="imp-go">' + t_("Import {n} notes", { n: fmt(R.ok.length) }) + "</button>" : "") +
    '<button class="mini-btn" id="imp-back">' + t_("Choose another file") + "</button></div>";
}
function show(html) {
  O.openModal('<div class="imp">' + html + "</div>");
  const f = $("imp-file");
  if (f) f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    if (file.size > 30 * 1024 * 1024) { show(intro(t_("That file is too large. Export only your tasting notes."))); return; }
    let rows;
    try { rows = parseCSV(decode(await file.arrayBuffer())); } catch (e) { show(intro(t_("That file could not be read."))); return; }
    if (rows.length < 2) { show(intro(t_("That file has no rows."))); return; }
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
    const pub = !!($("imp-public") && $("imp-public").checked), n = R.ok.length;
    for (const j of R.ok) { if (pub) j.public = true; if (!j.tastedAt) delete j.tastedAt; MY.journal.push(j); }
    R = null;
    O.saveMY("journal"); O.closeModal(); O.renderDash();
    O.toast(pub ? t_("{n} notes imported and shared on your Passport.", { n: fmt(n) }) : t_("{n} notes imported. They are private.", { n: fmt(n) }));
  };
}
window.OWA_IMPORT = { open: () => { R = null; show(intro()); }, _test: { parseCSV, mapHeader, parseDate, dayFirstOf, readScore, findPlace, build } };
})();

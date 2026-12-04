// Open Wine Atlas: study and quiz (web only).
//
// Paths of lessons (web/data/study.json, written by people, checked against the atlas) and quizzes:
//   lesson quiz    the questions written for a lesson
//   region drill   questions built from the atlas data of a region: where it is, its grape, its rank, its parent,
//                  which lies highest, its state or commune
//   map quiz       only the map questions: name the outlined place, or find a place on the map
//   review         spaced repetition: every question answered becomes a card; a miss comes back tomorrow,
//                  a right answer later and later (Leitner boxes)
// Without an account: the first lesson of each path and FREE_PER_DAY answers a day. With a free account: everything.
// Progress lives in My atlas (MY.study) and syncs with the account like the rest of it.
(() => {
"use strict";
const O = window.OWA;
if (!O || window.OWA_STUDY) return;
const { MY, esc, t_, store } = O;
// Path levels come from web/data/study.json; listed here so pipeline/i18n_extract.py keeps their translations.
const N_ = (x) => x;
const LEVELS = [N_("Intermediate"), N_("Advanced")];
const $ = (id) => document.getElementById(id);
const FREE_PER_DAY = 10;
const BOX_DAYS = [0, 1, 3, 7, 16, 35];
const SESSION = 10;

// ---------- state
function blank() { return { cards: {}, done: {}, stats: { answered: 0, right: 0, days: [] }, today: { d: "", n: 0 }, plan: {} }; }
const planOf = (s) => s && s.plan && typeof s.plan === "object" && !Array.isArray(s.plan) ? s.plan : {};
function loadState() {
  let s = null;
  try { s = JSON.parse(store.get("study") || "null"); } catch (e) {}
  const b = blank();
  if (!s || typeof s !== "object") return b;
  return { cards: s.cards || {}, done: s.done || {}, stats: Object.assign(b.stats, s.stats || {}), today: Object.assign(b.today, s.today || {}), plan: planOf(s) };
}
// MY.study can be replaced by a sync from another device: fill in whatever is missing each time
function norm(s) {
  const b = blank();
  if (!s || typeof s !== "object") return b;
  return { cards: s.cards || {}, done: s.done || {}, stats: Object.assign(b.stats, s.stats || {}), today: Object.assign(b.today, s.today || {}), plan: planOf(s) };
}
MY.study = norm(MY.study && Object.keys(MY.study).length ? MY.study : loadState());
const ST = () => { const s = MY.study; if (!s || !s.cards || !s.done || !s.stats || !s.today || !s.plan) MY.study = norm(s); return MY.study; };
const save = () => O.saveMY("study");
// study tools still being tried out (the study plan, practice tests, levels, progress on the map): the atlas owner only
const preview = () => !!O.preview;
const dayStr = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// full study = signed in with a free account (account.js). owa.auth covers the moment before account.js has loaded the session.
const member = () => {
  if (window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn && window.OWA_ACCOUNT.signedIn()) return true;
  try { if (localStorage.getItem("owa.auth")) return true; } catch (e) {}
  return store.get("member") === "1";
};
function usedToday() { const t = ST().today; return t.d === dayStr() ? t.n : 0; }
const leftToday = () => member() ? Infinity : Math.max(0, FREE_PER_DAY - usedToday());
function countAnswer(key, ok) {
  const s = ST(), today = dayStr();
  if (s.today.d !== today) s.today = { d: today, n: 0 };
  s.today.n++;
  s.stats.answered++; if (ok) s.stats.right++;
  if (s.stats.days[s.stats.days.length - 1] !== today) { s.stats.days.push(today); if (s.stats.days.length > 400) s.stats.days = s.stats.days.slice(-400); }
  const c = s.cards[key] || { b: 0, n: 0, ok: 0 };
  c.n++; if (ok) c.ok++;
  c.b = ok ? Math.min(BOX_DAYS.length - 1, c.b + 1) : 1;
  c.due = ok ? Date.now() + BOX_DAYS[c.b] * 864e5 : Date.now() + 864e5 * (c.n > 1 ? 1 : 0.0001);
  c.last = Date.now();
  s.cards[key] = c;
  save();
}
function streak() {
  const days = new Set(ST().stats.days);
  let n = 0, t = Date.now();
  if (!days.has(dayStr(t))) t -= 864e5;
  while (days.has(dayStr(t))) { n++; t -= 864e5; }
  return n;
}
const dueKeys = () => Object.entries(ST().cards).filter(([, c]) => c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).map(([k]) => k);

// ---------- content
let DATA = null, loading = null;
function loadData() {
  if (DATA) return Promise.resolve(DATA);
  if (!loading) loading = fetch("/data/study.json" + (window.OWA_DATA_V && window.OWA_DATA_V !== "dev" ? "?v=" + window.OWA_DATA_V : "")).then((r) => r.json()).then((d) => {
    DATA = d;
    DATA.byLesson = new Map(); DATA.byPath = new Map();
    d.paths.forEach((p) => { DATA.byPath.set(p.id, p); p.lessons.forEach((l, i) => { l.path = p; l.n = i; DATA.byLesson.set(l.id, l); }); });
    return DATA;
  }).catch((e) => { loading = null; throw e; });
  return loading;
}
const lessonFree = (l) => l.n === 0 || member();

// ---------- places of a scope (tree keys), with their details
// how much two boxes share, as a part of the smaller one
const overlap = (a, b) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1e-12, Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])));
};
const isArea = (r) => r && r[6] && !(r[6][0] === r[6][2] && r[6][1] === r[6][3]);
function placesIn(keys) {
  const out = [], seen = new Set();
  const walk = (k, d) => {
    if (seen.has(k) || d > 8) return; seen.add(k);
    const r = O.byId.get(k); if (r) out.push(r);
    (O.kidsOf(k) || []).forEach((c) => walk(c, d + 1));
  };
  keys.forEach((k) => walk(k, 0));
  return out;
}
const DET = new Map();
async function detailsFor(recs) {
  const ccs = [...new Set(recs.map((r) => r[2]))];
  await Promise.all(ccs.map((cc) => O.getDetails(cc).then((d) => { Object.entries(d || {}).forEach(([k, v]) => DET.set(k, v)); }).catch(() => {})));
}
const det = (id) => DET.get(id) || {};
const nameOf = (k) => { const n = O.tnode(k); return (n && n[0]) || (O.byId.get(k) || [k])[0]; };
// a German single vineyard shares its name with many others: say whose it is ("Sonnenuhr (Wehlen)")
const nm = (r) => r[2] === "DE" && r[3] === "vineyard" && r[7] ? r[0] + " (" + r[7].split(", ")[0] + ")" : r[0];
// communes come from the registers in plain letters (Vosne-Romanee): use the accented village name when the atlas has it
let PLAIN_NAMES = null;
function prettyCommune(c) {
  if (!PLAIN_NAMES) { PLAIN_NAMES = new Map(); O.INDEX.forEach((r) => { if (r[2] !== "FR" || r[4] || /\bcru\b/i.test(r[0])) return; const k = plain(r[0]); if (!PLAIN_NAMES.has(k)) PLAIN_NAMES.set(k, r[0]); }); }
  return PLAIN_NAMES.get(plain(c)) || c.replace(/-(Les|La|Le|Sur|En|Sous|Lès|De|Du|Des)-/g, (m) => m.toLowerCase());
}
const US_STATE = (abbr) => /^[A-Z]{2}$/.test(abbr) ? nameOf("g:US/" + abbr) : abbr;
// where a place lies, for the explanations: its parent in the tree, or for an AVA its states
function lies(r) {
  const d = det(r[1]);
  if (r[2] === "US" && d.states && d.states.length) return t_("{name} lies in {parent}.", { name: r[0], parent: d.states.map(US_STATE).join(", ") });
  const par = parentKey(r[1]);
  return par && !/^g:[A-Z]{2}$/.test(par) ? t_("{name} lies in {parent}.", { name: nm(r), parent: nameOf(par) }) : "";
}
const parentKey = (id) => { const p = O.pathOf(id); return p.length > 1 ? p[p.length - 2] : null; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
// a question with the right answer at a random position among distinct options
function mc(key, q, right, wrong, extra = {}) {
  const others = shuffle([...new Set(wrong.filter((w) => w && w !== right))]).slice(0, 3);
  if (others.length < (extra.min || 3)) return null;
  const options = shuffle([right, ...others]);
  return Object.assign({ key, kind: "mc", q, options, answer: options.indexOf(right) }, extra);
}
// for "is the answer already in the name?": no accents, no case, no hyphens
const plain = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-'’]/g, " ").replace(/\s+(premier|grand) cru\b.*$/, "").trim();
const givesAway = (name, ans) => { const a = plain(ans); return a.length > 2 && plain(name).includes(a); };
const grapeName = (g) => String(g).replace(/\s+(N|B|G|Rs|Rg)$/, "").trim();
function mainGrapes(d) {
  const w = Array.isArray(d.wines) ? d.wines : [];
  const set = [...new Set(w.flatMap((x) => x.main || []).map(grapeName))];
  if (set.length) return set;
  if (d.grapes && !/\//.test(d.grapes)) return [grapeName(d.grapes)];
  return [];
}

// ---------- question builders from the atlas data: (name, rec, pool) -> question or null
const GEN = {
  identify(r, pool) {
    if (!isArea(r)) return null;
    const par = parentKey(r[1]);
    // options whose outline covers much the same ground (Corton and Corton-Charlemagne) would make two answers right
    const apart = (x) => isArea(x) && overlap(x[6], r[6]) < 0.5;
    let sib = par ? (O.kidsOf(par) || []).map((k) => O.byId.get(k)).filter((x) => x && x[1] !== r[1] && apart(x)) : [];
    if (sib.length < 3) sib = pool.filter((x) => x[1] !== r[1] && x[3] === r[3] && apart(x));
    const q = mc("g:identify:" + r[1], t_("Which place is outlined on the map?"), nm(r), sib.map(nm), { map: "identify", place: r[1] });
    if (q) q.explain = lies(r);
    return q;
  },
  find(r) {
    if (!isArea(r)) return null;
    const par = parentKey(r[1]);
    return { key: "g:find:" + r[1], kind: "find", q: t_("Find {name} on the map.", { name: nm(r) }), place: r[1], map: "find", frame: par, explain: lies(r) };
  },
  grape(r, pool) {
    const g = mainGrapes(det(r[1]));
    if (!g.length || g.length > 2) return null;
    const right = g.join(" and ");
    const wrong = pool.map((x) => mainGrapes(det(x[1]))).filter((x) => x.length && x.length <= 2 && !x.some((y) => g.includes(y))).map((x) => x.join(" and "));
    const q = mc("g:grape:" + r[1], t_("What is the main grape of {name}?", { name: r[0] }), right, wrong, { place: r[1] });
    if (q) q.explain = t_("The rules of {name} are built on {grape}.", { name: r[0], grape: right });
    return q;
  },
  rank(r) {
    const cc = r[2];
    if (cc === "FR" && (r[4] === "grand_cru" || r[4] === "premier_cru")) {
      const right = O.RANK_LABEL[r[4]];
      const q = mc("g:rank:" + r[1], t_("How is {name} classified?", { name: r[0] }), right, ["Grand cru", "Premier cru", t_("Village appellation"), t_("Regional appellation")], { place: r[1] });
      if (q) q.explain = t_("{name} is a {rank}.", { name: r[0], rank: right.toLowerCase() });
      return q;
    }
    if (cc === "IT" && r[3] === "appellation") {
      const right = r[4] === "docg" ? "DOCG" : "DOC";
      const q = mc("g:rank:" + r[1], t_("What is the status of {name}?", { name: r[0] }), right, ["DOCG", "DOC", "IGT", "Vino"], { place: r[1] });
      if (q) q.explain = t_("{name} is a {rank}.", { name: r[0], rank: right });
      return q;
    }
    return null;
  },
  parent(r, pool) {
    const par = parentKey(r[1]);
    // grands crus that cross village lines sit under one village in the atlas tree: no question there
    if (!par || /^g:[A-Z]{2}$/.test(par) || (r[2] === "FR" && r[4] === "grand_cru") || (det(r[1]).states || []).length > 1) return null;
    const right = nameOf(par), kind = (O.tnode(par) || [])[1];
    const wrong = [...new Set(pool.map((x) => parentKey(x[1])).filter((k) => k && k !== par && !/^g:[A-Z]{2}$/.test(k) && (O.tnode(k) || [])[1] === kind))].map(nameOf);
    if (givesAway(r[0], right)) return null;
    const q = mc("g:parent:" + r[1], t_("{name} is part of…", { name: nm(r) }), right, wrong.filter((w) => w !== r[0] && !givesAway(r[0], w)), { place: r[1] });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: right });
    return q;
  },
  highest(r, pool) {
    const m = (x) => { const t = det(x[1]).terrain; return t && t.e ? t.e[1] : null; };
    const me = m(r);
    if (me == null) return null;
    const par = parentKey(r[1]), sib = new Set(par ? O.kidsOf(par) || [] : []);
    const cands = shuffle(pool.filter((x) => x[1] !== r[1] && sib.has(x[1]) && m(x) != null && m(x) < me - 40)).slice(0, 3);
    if (cands.length < 3) return null;
    const q = mc("g:highest:" + r[1], t_("Which of these lies highest, on average?"), nm(r), cands.map(nm), { place: r[1] });
    if (q) q.explain = [r, ...cands].map((x) => nm(x) + " " + O.fmtN(m(x)) + " m").join(" · ");
    return q;
  },
  state(r, pool) {
    if (r[2] !== "US") return null;
    const s = US_STATE((det(r[1]).states || [])[0] || "");
    if (!s || (det(r[1]).states || []).length > 1) return null;
    const wrong = [...new Set(pool.map((x) => US_STATE((det(x[1]).states || [])[0] || "")).filter(Boolean))].concat(["California", "Oregon", "Washington", "New York", "Virginia", "Texas"]);
    const q = mc("g:state:" + r[1], t_("In which state is the {name} AVA?", { name: r[0] }), s, wrong, { place: r[1] });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: s });
    return q;
  },
  commune(r, pool) {
    const c = det(r[1]).communes;
    if (r[2] !== "FR" || !c || c.length !== 1 || r[3] === "appellation" && !r[4] || givesAway(r[0], c[0])) return null;
    const right = prettyCommune(c[0]);
    const wrong = [...new Set(pool.map((x) => det(x[1]).communes).filter((x) => x && x.length === 1).map((x) => prettyCommune(x[0])))];
    const q = mc("g:commune:" + r[1], t_("In which commune does {name} lie?", { name: r[0] }), right, wrong, { place: r[1] });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: right });
    return q;
  },
};
const MAP_KINDS = ["identify", "find"], ALL_KINDS = Object.keys(GEN);

// the famous places come up more often than the hundreds of premier cru climats or Einzellagen
const WEIGHT = { grand_cru: 6, docg: 5, doca: 5, pago: 4, premier_cru: 0.6 };
const weightOf = (r) => WEIGHT[r[4]] ?? (r[3] === "vineyard" ? 0.4 : r[3] === "subzone" ? 1.5 : 4);
// the places a path's lessons talk about
function focusOf(path) {
  if (!path) return new Set();
  if (!path._focus) { path._focus = new Set(); path.lessons.forEach((l) => { l.sections.forEach((s) => (s.places || []).forEach((id) => path._focus.add(id))); l.questions.forEach((q) => q.place && path._focus.add(q.place)); }); }
  return path._focus;
}
function buildDrill(recs, kinds, n, focus = new Set()) {
  const pool = recs, cum = []; let tot = 0;
  pool.forEach((r) => { tot += weightOf(r) * (focus.has(r[1]) ? 8 : 1); cum.push(tot); });
  const pickW = () => { const x = Math.random() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; } return pool[lo]; };
  const out = [], tried = new Set();
  for (let guard = 0; out.length < n && guard < n * 40; guard++) {
    const r = pickW(), k = pick1(kinds), id = k + r[1];
    if (tried.has(id)) continue; tried.add(id);
    const q = GEN[k](r, pool);
    if (q && !out.some((x) => x.key === q.key)) out.push(q);
  }
  return out;
}
// a card key back to a question: lesson questions as written, data questions built again with fresh options
async function fromKey(key) {
  const p = key.split(":");
  if (p[0] === "l") {
    await loadData();
    const l = DATA.byLesson.get(p[1]); const q = l && l.questions.find((x) => x.id === p.slice(2).join(":"));
    return q ? lessonQ(l, q) : null;
  }
  if (p[0] === "g" && GEN[p[1]]) {
    const id = p.slice(2).join(":"), r = O.byId.get(id);
    if (!r) return null;
    const par = parentKey(id), recs = placesIn([par && O.tnode(par) ? par : "g:" + r[2]]);
    await detailsFor(recs.concat([r]));
    return GEN[p[1]](r, recs);
  }
  return null;
}
const lessonQ = (l, q) => ({ key: "l:" + l.id + ":" + q.id, kind: "mc", q: q.q, options: q.options, answer: q.answer, explain: q.explain, place: q.place && O.byId.has(q.place) ? q.place : null, from: l.title });

// ---------- the quiz card over the map
let QZ = null;
function card() {
  let el = $("quiz");
  if (!el) { el = document.createElement("section"); el.id = "quiz"; el.className = "quiz"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", t_("Quiz")); document.body.appendChild(el); }
  return el;
}
let ticker = 0;
const clockTxt = (ms) => { const sec = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); };
function tick() {
  if (!QZ || !QZ.test || QZ.ended) { clearInterval(ticker); return; }
  const left = QZ.test.ends - Date.now(), el = $("qz-clock");
  if (el) el.textContent = clockTxt(left);
  if (left <= 0) { clearInterval(ticker); finish(); }
}
async function start(title, qs, back, opts) {
  if (!qs.length) { O.toast(t_("Not enough data here for a quiz yet. Try a larger region.")); return; }
  QZ = { title, qs, i: 0, right: 0, missed: [], back, answered: false };
  clearInterval(ticker);
  if (opts && opts.minutes) { QZ.test = { t0: Date.now(), ends: Date.now() + opts.minutes * 60e3 }; ticker = setInterval(tick, 1000); }
  O.closeDash();
  card().hidden = false;
  window.OWA_QUIZ_CLICK = onMapClick;
  show();
}
function stop(toStudy) {
  clearInterval(ticker);
  O.quizMode(false);
  window.OWA_QUIZ_CLICK = null;
  const el = $("quiz"); if (el) el.hidden = true;
  const back = QZ && QZ.back; QZ = null;
  if (toStudy) { VIEW = back || VIEW; O.openDash("study"); }
}
function frameFor(q) {
  const r = O.byId.get(q.place); if (!r) return null;
  const fk = q.frame || parentKey(q.place);
  const fr = fk && (O.byId.get(fk) || (O.tnode(fk) && { 6: O.tnode(fk)[2] }));
  let b = fr && fr[6];
  // a frame much larger than the place would make it a speck: widen the place instead
  const span = (x) => (x[2] - x[0]) * (x[3] - x[1]);
  if (!b || span(b) > span(r[6]) * 400 || span(b) === 0) { const w = Math.max(r[6][2] - r[6][0], 0.02) * 1.6, h = Math.max(r[6][3] - r[6][1], 0.015) * 1.6;
    b = [r[6][0] - w, r[6][1] - h, r[6][2] + w, r[6][3] + h]; }
  return b;
}
function show() {
  const q = QZ.qs[QZ.i], el = card();
  QZ.answered = false;
  O.quizMode(q.map === "find" ? "find" : true);
  O.clearSelected();
  const head = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><span class="qz-n">' + (QZ.i + 1) + " / " + QZ.qs.length + "</span>" + (QZ.test ? '<span class="qz-n qz-clock" id="qz-clock">' + clockTxt(QZ.test.ends - Date.now()) + "</span>" : "") + '<button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' +
    '<div class="qz-bar"><i style="width:' + (100 * QZ.i / QZ.qs.length).toFixed(1) + '%"></i></div>';
  let body = '<p class="qz-q">' + esc(q.q) + "</p>";
  if (q.kind === "mc") body += '<div class="qz-o">' + q.options.map((o, i) => '<button data-opt="' + i + '">' + esc(o) + "</button>").join("") + "</div>";
  else body += '<p class="qz-hint">' + t_("Tap the place on the map.") + '</p><div class="qz-o"><button data-qz="giveup" class="ghost">' + t_("Show me") + "</button></div>";
  el.innerHTML = head + body + '<div class="qz-f" id="qz-f" hidden></div>';
  // the map: an outlined place for "identify", the area around for "find", the place itself for other questions about a place
  if (q.map) {
    const b = frameFor(q); if (b) O.fitTo(b, "appellation");
    if (q.map === "identify") setTimeout(() => O.markSelected(q.place), 50);
  }
}
function answer(ok, chosen) {
  if (QZ.answered) return;
  QZ.answered = true;
  const q = QZ.qs[QZ.i], el = card();
  countAnswer(q.key, ok);
  if (ok) QZ.right++; else QZ.missed.push(q.key);
  el.querySelectorAll("[data-opt]").forEach((b) => {
    const i = +b.dataset.opt; b.disabled = true;
    if (i === q.answer) b.classList.add("right"); else if (i === chosen) b.classList.add("wrong");
  });
  const gu = el.querySelector('[data-qz="giveup"]'); if (gu) gu.remove();
  O.quizMode(true);
  if (q.place) { O.markSelected(q.place); const r = O.byId.get(q.place); if (r && q.map !== "identify" && isArea(r)) O.fitTo(frameFor(q) || r[6], r[3]); }
  const name = q.place ? (O.byId.get(q.place) || [""])[0] : "";
  const f = $("qz-f");
  f.hidden = false;
  f.className = "qz-f " + (ok ? "ok" : "no");
  const last = QZ.i === QZ.qs.length - 1;
  f.innerHTML = '<b>' + (ok ? t_("Right.") : q.kind === "find" ? t_("Here it is.") : t_("Not quite.")) + "</b> " + (q.explain ? esc(q.explain) : "") +
    '<div class="qz-row"><button class="primary" data-qz="next">' + (last ? t_("See your score") : t_("Next")) + " →</button>" +
    (name ? '<button class="ghost" data-qz="open" data-id="' + esc(q.place) + '">' + t_("Open {name}", { name: esc(name) }) + "</button>" : "") + "</div>" +
    (preview() ? '<button type="button" class="qz-rep" data-qz="report">' + t_("Report an error in this question") + "</button>" : "");
  f.querySelector('[data-qz="next"]').focus();
}
function next() {
  if (QZ.i < QZ.qs.length - 1) {
    if (leftToday() <= 0) return paywall();
    QZ.i++; return show();
  }
  finish();
}
function finish() {
  if (QZ.ended) return;
  QZ.ended = true; clearInterval(ticker);
  O.quizMode(true); O.clearSelected();
  const el = card(), n = QZ.qs.length, pct = Math.round(100 * QZ.right / n);
  // a practice test: questions left unanswered count as missed, and the result is kept with the study plan
  if (QZ.test) {
    const pl = ST().plan;
    pl.tests = (Array.isArray(pl.tests) ? pl.tests : []).concat([{ d: dayStr(), right: QZ.right, n, secs: Math.round((Math.min(Date.now(), QZ.test.ends) - QZ.test.t0) / 1000) }]).slice(-20);
    save();
  }
  el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' +
    '<div class="qz-end"><b>' + QZ.right + " / " + n + "</b><span>" + (pct >= 90 ? t_("Excellent.") : pct >= 70 ? t_("Well done.") : pct >= 50 ? t_("Good start. The misses come back in your review.") : t_("Keep going. The misses come back in your review.")) + "</span></div>" +
    '<div class="qz-row">' + (QZ.missed.length ? '<button class="primary" data-qz="missed">' + t_("Try the {n} misses again", { n: QZ.missed.length }) + "</button>" : "") +
    '<button class="ghost" data-qz="study">' + t_("Back to Study") + "</button></div>";
}
function paywall() {
  O.quizMode(true); O.clearSelected();
  const el = card();
  el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' + paywallHtml();
}
// the wall for visitors without an account: a free account opens the full study
function joinHtml(head, body, src) {
  return '<div class="qz-pay"><b>' + head + "</b><p>" + body + "</p>" +
    '<div class="qz-row"><button type="button" class="primary" data-st-join="' + src + '">' + t_("Create my free account") + " →</button>" +
    '<button type="button" class="ghost" data-st-join="' + src + '">' + t_("I already have an account") + "</button></div>" +
    '<p class="fine">' + t_("No card, no password: we email you a code.") + "</p></div>";
}
function paywallHtml() {
  return joinHtml(t_("That was today's {n} free questions.", { n: FREE_PER_DAY }),
    t_("A free account opens the full study: every lesson, every quiz and the full review, without a daily limit."), "study_limit");
}
async function missedAgain() {
  const keys = QZ.missed.slice(), title = QZ.title, back = QZ.back;
  const qs = (await Promise.all(keys.map(fromKey))).filter(Boolean);
  QZ = null; start(title, qs, back);
}
function onMapClick(e) {
  if (!QZ || QZ.answered) return;
  const q = QZ.qs[QZ.i];
  if (q.kind !== "find") return;
  const ids = O.placesAt(e.point);
  const ok = ids.includes(q.place) || ids.some((id) => O.pathOf(id).includes(q.place));
  if (!ids.length) return O.toast(t_("Tap inside an outline."));
  answer(ok, -1);
}
document.addEventListener("click", (e) => {
  const o = e.target.closest("#quiz [data-opt]");
  if (o && QZ && !QZ.answered) { const i = +o.dataset.opt; return answer(i === QZ.qs[QZ.i].answer, i); }
  const b = e.target.closest("#quiz [data-qz]");
  if (!b || !QZ) return;
  const a = b.dataset.qz;
  if (a === "close") stop(true);
  else if (a === "next") next();
  else if (a === "giveup") answer(false, -1);
  else if (a === "missed") missedAgain();
  else if (a === "study") stop(true);
  else if (a === "open") { const r = O.byId.get(b.dataset.id); stop(false); if (r) O.goTo(r); }
  else if (a === "report") {
    b.outerHTML = '<form class="qz-repf" data-qz-rep><input maxlength="300" aria-label="' + esc(t_("What is wrong with this question?")) + '" placeholder="' + esc(t_("What is wrong with this question?")) + '"><button type="submit">' + t_("Send") + "</button></form>";
    const i = card().querySelector(".qz-repf input"); if (i) i.focus();
  }
});
// a report goes to the atlas team (admin page) with the question and what the member wrote
document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-qz-rep]");
  if (!f || !QZ) return;
  e.preventDefault();
  const q = QZ.qs[QZ.i], why = f.querySelector("input").value.trim(), A = window.OWA_ACCOUNT;
  const say = (txt) => { const p = document.createElement("p"); p.className = "qz-repd"; p.setAttribute("role", "status"); p.textContent = txt; f.replaceWith(p); };
  if (!A || !A.signedIn || !A.signedIn()) return say(t_("Sign in to report a question."));
  f.querySelector("button").disabled = true;
  A.rpc("report_question", { p_key: q.key, p_question: q.q, p_reason: why })
    .then(() => say(t_("Thank you. The atlas team will check this question.")), () => say(t_("The report could not be sent right now.")));
});
document.addEventListener("keydown", (e) => {
  if (!QZ || $("quiz")?.hidden) return;
  if (e.key === "Escape") { stop(true); return; }
  if (e.target.closest("input, textarea")) return;
  const q = QZ.qs[QZ.i];
  if (!QZ.answered && q && q.kind === "mc" && /^[1-4]$/.test(e.key) && +e.key <= q.options.length) { e.preventDefault(); answer(+e.key - 1 === q.answer, +e.key - 1); }
  else if (QZ.answered && e.key === "Enter") { e.preventDefault(); next(); }
});

// ---------- launching
async function begin(title, make, back, opts) {
  if (leftToday() <= 0) { VIEW = Object.assign({}, VIEW, { pay: true }); O.renderDash(); return; }
  O.toast(t_("Preparing your questions…"));
  try { const qs = await make(); start(title, qs.slice(0, member() ? qs.length : Math.min(qs.length, Math.max(leftToday(), 1))), back, opts); }
  catch (e) { console.warn("study", e); O.toast(t_("The questions could not be loaded right now.")); }
}
async function drillQs(path, kinds, n = SESSION) {
  const recs = placesIn(path.scope);
  await detailsFor(recs);
  return buildDrill(recs, kinds, n, focusOf(path));
}
async function reviewQs() {
  const keys = dueKeys().slice(0, 20);
  return (await Promise.all(keys.map((k) => fromKey(k).catch(() => null)))).filter(Boolean);
}

// ---------- preview: the study plan, practice tests, levels and progress on the map
const TEST_N = 20, TEST_MIN = 15;
// the names of the exams are those of their awarding bodies; the atlas is independent of all of them
const EXAMS = [["wset2", "WSET Level 2 Award in Wines"], ["wset3", "WSET Level 3 Award in Wines"], ["wset4", "WSET Level 4 Diploma in Wines"],
  ["cms1", "CMS Level 1: Introductory Sommelier"], ["cms2", "CMS Level 2: Certified Sommelier"], ["cms3", "CMS Level 3: Advanced Sommelier"],
  ["cms4", "CMS Level 4: Master Sommelier Diploma"], ["other", N_("Another exam")], ["none", N_("No exam, I study for myself")]];
const EXAM_GROUPS = [["WSET", ["wset2", "wset3", "wset4"]], ["Court of Master Sommeliers", ["cms1", "cms2", "cms3", "cms4"]], [N_("Other"), ["other", "none"]]];
// The Court of Master Sommeliers runs its exams in two chapters with different formats: Europe (which also runs
// the courses in Asia, Africa and Oceania) and the Americas. Every figure below is from the chapter's own published
// documents, checked on 4 December 2026: the CMS Europe Prospectus 2026/27 and Examination Syllabus 2026/27, and the
// exam pages of mastersommeliers.org. Where a chapter does not publish a figure, none is given.
// test: the practice test for that level, n questions in min minutes; own: the time is ours, not the Court's.
const CMS_SRC = { eu: ["https://courtofmastersommeliers.org/wp-content/uploads/2026/02/Court-of-Master-Sommeliers-Europe-Prospectus-20262027.pdf", "CMS Europe, Prospectus 2026/27"],
  am: { cms1: "https://www.mastersommeliers.org/courses/level-1", cms2: "https://www.mastersommeliers.org/?p=3510",
    cms3: "https://www.mastersommeliers.org/?p=3512", cms4: "https://www.mastersommeliers.org/?p=3514" } };
const CMS = {
  cms1: {
    eu: { rows: [[N_("Entry"), N_("At least 12 months of practical hospitality experience and a good basic knowledge of wine.")],
      [N_("Format"), N_("Three days: two days of course with Master Sommeliers, exams on the third.")],
      [N_("Theory"), N_("65 multiple-choice questions, written.")],
      [N_("Tasting"), N_("Taught on the course with the Deductive Tasting Method. Not examined at this level.")],
      [N_("Service"), N_("A short practical service test.")],
      [N_("To pass"), N_("60% in theory and 60% in service, both in the same sitting.")],
      [N_("Study before"), N_("At least 6 weeks.")]], test: { n: 65, min: 45, own: true } },
    am: { rows: [[N_("Format"), N_("A two-day course with Master Sommeliers, in person or online, then the exam.")],
      [N_("Theory"), N_("70 multiple-choice questions in 45 minutes.")],
      [N_("Tasting"), N_("Taught on the course with the Deductive Tasting Method. Not examined at this level.")],
      [N_("To pass"), N_("At least 60%.")]], test: { n: 70, min: 45 } } },
  cms2: {
    eu: { rows: [[N_("Entry"), N_("The Introductory Sommelier Certificate.")],
      [N_("Format"), N_("One day of exams, no course.")],
      [N_("Theory"), N_("Written: 10 multiple-choice and 30 short-answer questions.")],
      [N_("Tasting"), N_("Two wines tasted blind, written on the tasting grid: grape, origin, quality level, structure and faults.")],
      [N_("Service"), N_("A short practical service test.")],
      [N_("To pass"), N_("60% in each of the three parts, all in the same sitting.")],
      [N_("Study before"), N_("At least 10 weeks after the Introductory.")]], test: { n: 40, min: 30, own: true } },
    am: { rows: [[N_("Entry"), N_("The Introductory Sommelier Course and Examination. About one year of study after it is suggested, and three years in the trade.")],
      [N_("Theory"), N_("45 questions in 38 minutes: multiple choice, short answer, simple math and matching.")],
      [N_("Tasting"), N_("Four wines blind, two white and two red, written on the official grid in 45 minutes.")],
      [N_("Service"), N_("Tableside service in a simulated restaurant: opening still or sparkling wine, spirits and cocktails, food and wine pairing.")],
      [N_("To pass"), N_("60% in each of the three parts, all in the same sitting.")]], test: { n: 45, min: 38 } } },
  cms3: {
    eu: { rows: [[N_("Entry"), N_("The Introductory and Certified Sommelier Certificates.")],
      [N_("Format"), N_("Five days: two and a half days of course, two and a half days of exams.")],
      [N_("Theory"), N_("One hour, written: 24 multiple-choice and 60 short-answer questions.")],
      [N_("Tasting"), N_("Six wines blind in 25 minutes, spoken to the examiners.")],
      [N_("Service"), N_("A 45-minute practical service test.")],
      [N_("To pass"), N_("60% in each of the three parts, all in the same sitting.")],
      [N_("Study before"), N_("At least 12 months after the Certified.")]], test: { n: 84, min: 60 } },
    am: { rows: [[N_("Entry"), N_("The Certified Sommelier Examination, the three-day Advanced Sommelier Course, and three years in restaurant service or sales within the last seven.")],
      [N_("Theory"), N_("Written, first, at a Pearson VUE test centre.")],
      [N_("Tasting"), N_("Spoken to the examiners, in person, together with the service exam.")],
      [N_("Service"), N_("Hospitality and service, and the business of the sommelier.")],
      [N_("To pass"), N_("60% in each of the three parts, all in the same calendar year. Pass the theory, then the tasting and service.")]] } },
  cms4: {
    eu: { rows: [[N_("Entry"), N_("The Advanced Sommelier Certificate. By invitation only.")],
      [N_("Format"), N_("Three days of exams, no course.")],
      [N_("Theory"), N_("Oral, one hour.")],
      [N_("Tasting"), N_("Six wines blind in 25 minutes, spoken: grape, country, region and appellation, vintage.")],
      [N_("Service"), N_("A 45-minute practical service test.")],
      [N_("To pass"), N_("75% in each of the three parts. All three within three years.")],
      [N_("Study before"), N_("At least 24 months after the Advanced.")]] },
    am: { rows: [[N_("Entry"), N_("The Advanced Sommelier Examination, then an application.")],
      [N_("Theory"), N_("Oral. It must be passed first.")],
      [N_("Tasting"), N_("Six wines blind in 25 minutes, spoken: grape, country, district and appellation, vintage.")],
      [N_("Service"), N_("A practical hospitality and service exam, with salesmanship.")],
      [N_("To pass"), N_("After the theory, three consecutive years to pass the tasting and the service.")]] } },
};
const isCms = (e) => /^cms[1-4]$/.test(e || "");
const chapter = (pl) => (pl.chapter === "am" ? "am" : "eu");
// the practice test of the chosen exam: the exam's own size and time where its theory is a written paper
function testCfg() {
  const pl = ST().plan, f = isCms(pl.exam) && CMS[pl.exam][chapter(pl)];
  return f && f.test ? f.test : { n: TEST_N, min: TEST_MIN };
}
function examCard(pl) {
  if (!isCms(pl.exam)) return "";
  const ch = chapter(pl), f = CMS[pl.exam][ch], t = f.test, src = ch === "eu" ? CMS_SRC.eu : [CMS_SRC.am[pl.exam], "CMS Americas, mastersommeliers.org"];
  return '<div class="sd-fmt"><div class="sd-lh"><b>' + t_("The exam") + "</b>" +
    '<label>' + t_("Chapter") + '<select id="sd-chap"><option value="eu"' + (ch === "eu" ? " selected" : "") + ">" + t_("Europe, Asia, Africa and Oceania") + '</option><option value="am"' + (ch === "am" ? " selected" : "") + ">" + t_("Americas") + "</option></select></label></div>" +
    "<dl>" + f.rows.map(([k, v]) => "<dt>" + t_(k) + "</dt><dd>" + t_(v) + "</dd>").join("") + "</dl>" +
    '<p class="note">' + (t ? (t.own ? t_("Your practice test: {n} questions in {m} minutes. The Court does not publish a time limit for this paper, so the time is ours.", { n: t.n, m: t.min })
        : t_("Your practice test: {n} questions in {m} minutes, the size and time of the real paper.", { n: t.n, m: t.min })) +
        (/short-answer|short answer/.test(f.rows.map((r) => r[1]).join(" ")) ? " " + t_("Ours are all multiple choice: the real paper also asks for short written answers.") : "")
      : (/^Oral/.test((f.rows.find((r) => r[0] === "Theory") || [])[1] || "") ? t_("The real theory exam is oral, so your practice test stays at {n} questions in {m} minutes.", { n: TEST_N, m: TEST_MIN })
        : t_("The Court does not publish the size of this paper, so your practice test stays at {n} questions in {m} minutes.", { n: TEST_N, m: TEST_MIN }))) + "</p>" +
    '<p class="note">' + t_("The atlas trains the theory: regions, appellations, grapes and rules. Tasting and service you practise with wine and people.") + " " +
    t_("From {source}, checked on 4 December 2026. Formats change: confirm with the Court before you book.", { source: '<a href="' + src[0] + '" target="_blank" rel="noopener">' + esc(src[1]) + "</a>" }) + "</p></div>";
}
// our own levels, earned by what a member knows: none is a job title or a qualification
const RANKS = [[N_("Newcomer"), 0], [N_("Taster"), 50], [N_("Explorer"), 200], [N_("Scholar"), 600], [N_("Connoisseur"), 1500], [N_("Cartographer"), 4000], [N_("Atlas Master"), 10000]];
// points: a card counts for the square of its box (1 to 25), so knowing a place for weeks weighs far more than
// answering it once; a lesson read 15; the best practice test up to 50; notes and tastings are capped, so a level
// never rewards how much someone tasted
function points() {
  const s = ST(); let p = 0;
  for (const c of Object.values(s.cards)) p += (c.b || 0) * (c.b || 0);
  p += 15 * Object.keys(s.done).length;
  p += Math.max(0, ...(s.plan.tests || []).map((t) => t.n ? Math.round(50 * t.right / t.n) : 0));
  return p + Math.min(30, 3 * (MY.notes || []).length) + Math.min(50, 5 * (MY.journal || []).length);
}
function rank() { const p = points(); let i = 0; RANKS.forEach((r, k) => { if (p >= r[1]) i = k; }); return { p, i, next: RANKS[i + 1] || null }; }
function levelHtml() {
  const L = rank(), base = RANKS[L.i][1], span = L.next ? L.next[1] - base : 1, done = L.next ? L.p - base : 1;
  return '<div class="sd-level"><div class="sd-lh"><b>' + t_("Level {n}: {name}", { n: L.i + 1, name: t_(RANKS[L.i][0]) }) + '</b><span>' + t_("{n} points", { n: O.fmtN(L.p) }) + "</span></div>" +
    '<span class="st-prog"><i style="width:' + Math.min(100, 100 * done / span).toFixed(0) + '%"></i></span>' +
    '<small>' + (L.next ? t_("{n} points to {name}.", { n: O.fmtN(L.next[1] - L.p), name: t_(L.next[0]) }) : t_("Top level reached.")) + "</small>" +
    '<div class="sd-medals">' + RANKS.map((r, k) => '<div class="sd-medal' + (k <= L.i ? " on" : "") + (k === L.i ? " now" : "") + '"><i>' + (k + 1) + "</i><span>" + esc(t_(r[0])) + "</span><small>" + O.fmtN(r[1]) + "</small></div>").join("") + "</div>" +
    '<small>' + t_("Points come from the cards you know, lessons read, practice tests, notes and tastings. Notes and tastings are capped: a level shows what you have learned, not how much you have tasted.") + "</small></div>";
}
// the path a card belongs to: a lesson question by its lesson, a data question by the scope its place lies in
const PATH_OF = new Map();
function pathOfCard(key) {
  if (PATH_OF.has(key)) return PATH_OF.get(key);
  const p = key.split(":"); let pid = null;
  if (p[0] === "l") { const l = DATA.byLesson.get(p[1]); pid = l ? l.path.id : null; }
  else if (p[0] === "g") {
    const id = p.slice(2).join(":"), chain = O.byId.has(id) ? O.pathOf(id) || [] : [];
    const hit = DATA.paths.find((P) => (P.scope || []).some((k) => chain.includes(k)));
    pid = hit ? hit.id : null;
  }
  PATH_OF.set(key, pid);
  return pid;
}
// the path with the lowest average box among those started; with no cards yet, the first path that has a drill
function weakPath() {
  const agg = new Map();
  for (const [key, c] of Object.entries(ST().cards)) { const pid = pathOfCard(key); if (!pid) continue; const a = agg.get(pid) || [0, 0]; a[0] += c.b || 0; a[1]++; agg.set(pid, a); }
  let best = null, bv = Infinity;
  agg.forEach((a, pid) => { const P = DATA.byPath.get(pid), v = a[0] / a[1]; if (P && P.scope && P.scope.length && v < bv) { bv = v; best = P; } });
  if (best) return { path: best, started: true };
  const first = DATA.paths.find((P) => P.scope && P.scope.length);
  return first ? { path: first, started: false } : null;
}
async function testQs(N = TEST_N) {
  await loadData();
  const all = [];
  DATA.paths.forEach((P) => P.lessons.forEach((l) => l.questions.forEach((q) => all.push(lessonQ(l, q)))));
  let qs = shuffle(all).slice(0, Math.round(N * 0.7));
  // the rest from the atlas data of two paths, without the questions answered by a click on the map
  const kinds = ALL_KINDS.filter((k) => k !== "find");
  for (const P of shuffle(DATA.paths.filter((x) => x.scope && x.scope.length)).slice(0, 2)) {
    try { qs = qs.concat(await drillQs(P, kinds, Math.ceil(N * 0.15))); } catch (e) {}
  }
  return shuffle(qs).slice(0, N);
}
// every place with at least one card: 2 when all its cards are in box 3 or higher, 1 otherwise
function progressPlaces() {
  const by = new Map();
  const add = (id, b) => { if (!id || !O.byId.has(id)) return; const a = by.get(id) || []; a.push(b || 0); by.set(id, a); };
  for (const [key, c] of Object.entries(ST().cards)) {
    const p = key.split(":");
    if (p[0] === "g") add(p.slice(2).join(":"), c.b);
    else if (p[0] === "l") { const l = DATA && DATA.byLesson.get(p[1]); const q = l && l.questions.find((x) => x.id === p.slice(2).join(":")); if (q && q.place) add(q.place, c.b); }
  }
  const m = new Map();
  by.forEach((bs, id) => m.set(id, bs.every((b) => b >= 3) ? 2 : 1));
  return m;
}
function hideProgress() { O.studyProgress(null); const el = $("sp-bar"); if (el) el.remove(); }
function showProgress() {
  const m = progressPlaces();
  if (!m.size) { O.toast(t_("Answer a few questions first. Every place you study then shows on the map.")); return; }
  O.studyProgress(m);
  O.closeDash();
  let strong = 0; m.forEach((v) => { if (v === 2) strong++; });
  let el = $("sp-bar");
  if (!el) { el = document.createElement("div"); el.id = "sp-bar"; el.className = "sp-bar"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.innerHTML = "<b>" + t_("Your study progress") + '</b><span class="sp-k s">' + t_("Strong") + " " + strong + '</span><span class="sp-k l">' + t_("Learning") + " " + (m.size - strong) + "</span>" +
    '<button type="button" data-sp="study">' + t_("Back to Study") + '</button><button type="button" data-sp="hide" aria-label="' + esc(t_("Hide study progress")) + '">✕</button>';
  // frame the country with the most places studied: places on several continents would show the whole globe and no colour
  const perCc = new Map();
  m.forEach((v, id) => { const cc = O.byId.get(id)[2]; perCc.set(cc, (perCc.get(cc) || 0) + 1); });
  const top = [...perCc.entries()].sort((x, y) => y[1] - x[1])[0][0];
  const b = [180, 90, -180, -90];
  m.forEach((v, id) => { const rec = O.byId.get(id), r = rec[6]; if (!r || rec[2] !== top) return; b[0] = Math.min(b[0], r[0]); b[1] = Math.min(b[1], r[1]); b[2] = Math.max(b[2], r[2]); b[3] = Math.max(b[3], r[3]); });
  if (b[0] <= b[2]) { const w = Math.max(b[2] - b[0], 0.6) * 0.15, h = Math.max(b[3] - b[1], 0.4) * 0.15; O.fitTo([b[0] - w, b[1] - h, b[2] + w, b[3] + h], "region"); }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("#sp-bar [data-sp]"); if (!b) return;
  hideProgress();
  if (b.dataset.sp === "study") O.openDash("study");
});
window.addEventListener("owa:preview", () => { if (!preview()) { hideProgress(); FB = null; clearInterval(fbTimer); } });
// everyone without access: the dashboard announced, nothing to click into
function soonHtml() {
  return '<section class="sd sd-soon"><div class="sd-lh"><b>' + t_("Study dashboard") + '</b><span class="xsoon">' + t_("Coming soon") + "</span></div>" +
    "<p>" + t_("Your exam and its date, a plan for each day, timed practice tests, levels and your progress coloured on the map.") + "</p>" +
    '<p class="note">' + t_("It is in private preview with a small group of students. It opens to everyone soon.") + "</p></section>";
}
// testers: a line to the atlas team, with the answers they have not read yet
function feedbackRow() {
  const n = O.previewUnread || 0;
  return '<div class="sd-fb"><div><b>' + t_("Feedback") + "</b><small>" + t_("Tell us what works, what is missing and what is wrong. We read every message and answer here.") + "</small></div>" +
    '<button class="mini-btn' + (n ? " on" : "") + '" data-fb="open">' + (n === 1 ? t_("1 new answer") : n ? t_("{n} new answers", { n }) : t_("Write to us")) + "</button></div>";
}
function todayHtml() {
  const s = ST(), pl = s.plan, cfg = testCfg(), due = dueKeys().length, weak = weakPath(), tests = Array.isArray(pl.tests) ? pl.tests : [], last = tests[tests.length - 1];
  const days = /^\d{4}-\d{2}-\d{2}$/.test(pl.date || "") ? Math.round((new Date(pl.date + "T00:00:00") - new Date(dayStr() + "T00:00:00")) / 864e5) : null;
  const step = (n, title, sub, btn) => '<li><span class="sd-n">' + n + '</span><div><b>' + title + "</b><small>" + sub + "</small></div>" + btn + "</li>";
  return '<section class="sd">' + feedbackRow() + '<div class="sd-exam">' +
    '<label>' + t_("I am preparing for") + '<select id="sd-exam"><option value="">' + t_("Choose…") + "</option>" + EXAM_GROUPS.map(([g, ks]) => '<optgroup label="' + esc(t_(g)) + '">' +
      ks.map((v) => '<option value="' + v + '"' + (pl.exam === v ? " selected" : "") + ">" + esc(t_(EXAMS.find((x) => x[0] === v)[1])) + "</option>").join("") + "</optgroup>").join("") + "</select></label>" +
    '<label>' + t_("Exam date") + '<input type="date" id="sd-date" value="' + esc(pl.date || "") + '"></label>' +
    '<div class="sd-count"><b>' + (days == null ? "–" : Math.max(0, days)) + "</b><span>" + (days == null ? t_("add your exam date") : days < 0 ? t_("the exam date has passed") : days === 1 ? t_("day to your exam") : t_("days to your exam")) + "</span></div></div>" +
    examCard(pl) + levelHtml() +
    "<h3>" + t_("Today, about 20 minutes") + '</h3><ol class="sd-steps">' +
    step(1, t_("Review the cards that are due"), due ? t_("{n} cards are waiting.", { n: due }) : t_("Nothing is due. A region drill makes new cards."),
      '<button class="primary" data-st="review"' + (due ? "" : " disabled") + ">" + t_("Start review") + "</button>") +
    (weak ? step(2, t_("Work on your weak spot: {name}", { name: esc(weak.path.title) }), weak.started ? t_("This path has your lowest scores.") : t_("You have not started this path yet."),
      '<button class="mini-btn" data-st-drill="' + esc(weak.path.id) + '">' + t_("Region drill") + "</button>") : "") +
    step(weak ? 3 : 2, t_("Take a practice test"), last ? t_("Last result: {right} of {n} on {date}.", { right: last.right, n: last.n, date: esc(last.d) }) : t_("{n} questions in {m} minutes.", { n: cfg.n, m: cfg.min }),
      '<button class="mini-btn" data-st="test">' + t_("Start the test") + "</button>") +
    '</ol><div class="row"><button class="mini-btn" data-st="progress">' + t_("Show my progress on the map") + "</button></div>" +
    '<p class="note">' + t_("Private preview: you see this because the atlas team invited you. Please do not share screenshots yet.") + "</p></section>";
}

// ---------- the Study tab in My atlas
let VIEW = { path: null, lesson: null, pay: false };
// ---------- feedback: one conversation per tester with the atlas team (study_feedback_* in the database)
let FB = null, fbTimer = 0;
const fbTime = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
async function fbLoad(quiet) {
  const A = window.OWA_ACCOUNT;
  if (!FB) return;
  try { FB.list = await A.rpc("study_feedback_thread"); FB.err = ""; O.setPreviewUnread(0); }
  catch (e) { if (!quiet) FB.err = t_("The conversation could not be loaded right now."); }
  FB.loading = false;
  // redraw, keeping what the tester is typing
  if (FB && !$("dash").hidden && O.tab === "study") { const keep = $("fb-text") ? $("fb-text").value : ""; O.renderDash(); const t = $("fb-text"); if (t && keep) t.value = keep; const l = $("fb-list"); if (l) l.scrollTop = l.scrollHeight; }
}
function fbOpen() {
  FB = { list: [], loading: true, err: "" };
  clearInterval(fbTimer);
  // while the conversation is open, answers from the team arrive without a reload
  fbTimer = setInterval(() => { if (!FB || $("dash").hidden || O.tab !== "study") { clearInterval(fbTimer); return; } fbLoad(true); }, 30000);
  O.renderDash(); fbLoad(false);
}
function fbClose() { FB = null; clearInterval(fbTimer); O.renderDash(); }
function chatView() {
  const list = FB.list || [];
  return '<div class="st-nav"><button class="mini-btn" data-fb="close">← ' + t_("Study") + "</button></div>" +
    '<h3 class="st-title">' + t_("Feedback to the atlas team") + "</h3>" +
    '<p class="lead">' + t_("What works, what is missing, what is wrong or confusing. Write as you would to a friend. Only the atlas team reads this.") + "</p>" +
    '<div class="fb-list" id="fb-list" aria-live="polite">' +
      (FB.loading ? '<p class="note">' + t_("Loading…") + "</p>" :
        list.length ? list.map((m) => '<div class="fb-msg' + (m.team ? " team" : "") + '"><span class="fb-who">' + (m.team ? t_("Atlas team") : t_("You")) + " · " + esc(fbTime(m.at)) + "</span><p>" + esc(m.body) + "</p></div>").join("")
        : '<p class="note">' + t_("No messages yet. The first one is yours.") + "</p>") + "</div>" +
    (FB.err ? '<p class="note" role="alert">' + esc(FB.err) + "</p>" : "") +
    '<form class="fb-form" id="fb-form"><label class="sr" for="fb-text">' + t_("Your message") + '</label><textarea id="fb-text" maxlength="4000" rows="4" placeholder="' + esc(t_("Your message")) + '"></textarea>' +
    '<div class="row"><button class="primary" type="submit">' + t_("Send") + '</button><span class="note" id="fb-say" role="status"></span></div></form>';
}

function render() {
  if (FB && preview()) return chatView();
  if (!DATA) {
    loadData().then(() => O.renderDash()).catch(() => { const b = $("dashBody"); if (b) b.innerHTML = '<p class="lead">' + t_("The lessons could not be loaded right now.") + "</p>"; });
    return '<p class="lead">' + t_("Loading…") + "</p>";
  }
  if (VIEW.lesson && DATA.byLesson.has(VIEW.lesson)) return lessonView(DATA.byLesson.get(VIEW.lesson));
  if (VIEW.path && DATA.byPath.has(VIEW.path)) return pathView(DATA.byPath.get(VIEW.path));
  return hub();
}
function statusLine() {
  const s = ST().stats, acc = s.answered ? Math.round(100 * s.right / s.answered) : null, st = streak();
  return '<div class="st-stats">' +
    '<div class="tile"><b>' + O.fmtN(s.answered) + "</b><span>" + t_("questions answered") + "</span></div>" +
    '<div class="tile"><b>' + (acc == null ? "–" : acc + " %") + "</b><span>" + t_("right") + "</span></div>" +
    '<div class="tile"><b>' + st + "</b><span>" + (st === 1 ? t_("day in a row") : t_("days in a row")) + "</span></div>" +
    '<div class="tile"><b>' + (member() ? "∞" : leftToday()) + "</b><span>" + (member() ? t_("questions today, no limit") : t_("free questions left today")) + "</span></div></div>";
}
function hub() {
  const due = dueKeys().length, cards = Object.keys(ST().cards).length;
  return '<p class="lead">' + t_("Learn the wine regions of the world on the map. Read a lesson, then test yourself: where a place is, its grapes, its rank, its neighbours. What you miss comes back until you know it.") + "</p>" +
    (preview() ? todayHtml() : soonHtml()) + statusLine() + (VIEW.pay ? paywallHtml() : "") +
    (preview() ? "" : '<div class="st-review"><div><b>' + t_("Review") + "</b><span>" + (cards ? t_("{n} cards due today, out of {all}", { n: due, all: cards }) : t_("Every question you answer becomes a card here.")) + "</span></div>" +
    '<button class="primary" data-st="review"' + (due ? "" : " disabled") + ">" + t_("Start review") + "</button></div>") +
    "<h3>" + t_("Study paths") + '</h3><div class="st-paths">' + DATA.paths.map((p) => {
      const done = p.lessons.filter((l) => ST().done[l.id]).length;
      return '<button class="st-path" data-st-path="' + esc(p.id) + '"><b>' + esc(p.title) + "</b><span>" + esc(t_(p.level)) + " · " + t_("{n} lessons", { n: p.lessons.length }) + "</span>" +
        '<span class="st-prog"><i style="width:' + (100 * done / p.lessons.length).toFixed(0) + '%"></i></span><small>' + esc(p.summary) + "</small></button>";
    }).join("") + "</div>" +
    '<p class="note">' + t_("Lessons are written by the atlas editors and checked against the official rules. Drills are built from the atlas data.") + "</p>" +
    '<p class="note">' + t_("The levels are our own. As a guide, Intermediate suits students between WSET Level 2 and 3, Advanced suits Level 3 to Diploma. Open Wine Atlas is independent and is not affiliated with or endorsed by WSET, the Court of Master Sommeliers or the Institute of Masters of Wine.") + "</p>";
}
function pathView(p) {
  const scope = p.scope && p.scope.length;
  return '<div class="st-nav"><button class="mini-btn" data-st="hub">← ' + t_("All paths") + "</button></div>" +
    "<h3 class=\"st-title\">" + esc(p.title) + '</h3><p class="lead">' + esc(p.summary) + "</p>" +
    (scope ? '<div class="st-drills"><button class="primary" data-st-drill="' + esc(p.id) + '">' + t_("Region drill") + '</button><button class="mini-btn" data-st-map="' + esc(p.id) + '">' + t_("Map quiz") + "</button>" +
      '<span class="note">' + t_("Ten questions built from the atlas data of this path.") + "</span></div>" : "") +
    '<ol class="st-lessons">' + p.lessons.map((l) => {
      const lock = !lessonFree(l), done = ST().done[l.id];
      return '<li><button data-st-lesson="' + esc(l.id) + '"' + (done ? ' class="done"' : "") + "><span>" + esc(l.title) + "</span><small>" +
        (done ? "✓ " + t_("done") : t_("{n} min", { n: l.minutes || 5 })) + " · " + t_("{n} questions", { n: l.questions.length }) + (lock ? " · " + t_("free account") : "") + "</small></button></li>";
    }).join("") + "</ol>";
}
function lessonView(l) {
  const p = l.path, lock = !lessonFree(l);
  const chips = (ids) => (ids || []).filter((id) => O.byId.has(id)).map((id) => '<button class="mini-btn" data-go="' + esc(id) + '">' + esc(O.byId.get(id)[0]) + " ↗</button>").join("");
  const sec = (s) => "<h4>" + esc(s.h) + "</h4>" + (s.p || []).map((x) => "<p>" + esc(x) + "</p>").join("") + (s.places && s.places.length ? '<div class="row st-places">' + chips(s.places) + "</div>" : "");
  const i = p.lessons.indexOf(l), nextL = p.lessons[i + 1];
  return '<div class="st-nav"><button class="mini-btn" data-st-path="' + esc(p.id) + '">← ' + esc(p.title) + "</button></div>" +
    '<article class="st-lesson"><div class="eyebrow">' + esc(p.title) + " · " + t_("Lesson {n}", { n: i + 1 }) + "</div><h3 class=\"st-title\">" + esc(l.title) + "</h3>" +
    '<p class="lead">' + esc(l.intro || "") + "</p>" +
    (lock ? (l.sections[0] ? sec(l.sections[0]) : "") + joinHtml(t_("Create a free account to read the rest of this lesson."),
        t_("The first lesson of every path is open to everyone. A free account opens every lesson and the full study, without a daily limit."), "study_lesson")
      : l.sections.map(sec).join("") +
        (l.key && l.key.length ? '<div class="st-key"><b>' + t_("Remember") + "</b><ul>" + l.key.map((k) => "<li>" + esc(k) + "</li>").join("") + "</ul></div>" : "") +
        '<div class="st-drills"><button class="primary" data-st-quiz="' + esc(l.id) + '">' + t_("Quiz on this lesson") + " · " + l.questions.length + "</button>" +
        '<button class="mini-btn" data-st-done="' + esc(l.id) + '">' + (ST().done[l.id] ? "✓ " + t_("Read") : t_("Mark as read")) + "</button>" +
        (nextL ? '<button class="mini-btn" data-st-lesson="' + esc(nextL.id) + '">' + t_("Next lesson") + " →</button>" : "") + "</div>") +
    "</article>";
}
function wire() {
  const body = $("dashBody"); if (!body || body.dataset.stWired) return;
  body.dataset.stWired = "1";
  body.addEventListener("click", (e) => {
    if (!body.querySelector(".st-paths, .st-lessons, .st-lesson, .st-review")) return;
    const b = e.target.closest("[data-st], [data-st-path], [data-st-lesson], [data-st-quiz], [data-st-done], [data-st-drill], [data-st-map]");
    if (!b) return;
    const d = b.dataset;
    if (d.st === "hub") { VIEW = { path: null, lesson: null }; }
    else if (d.st === "review") { const back = Object.assign({}, VIEW); return begin(t_("Review"), reviewQs, back); }
    else if (d.st === "test") { const back = Object.assign({}, VIEW), cfg = testCfg(); return begin(t_("Practice test"), () => testQs(cfg.n), back, { minutes: cfg.min }); }
    else if (d.st === "progress") { return showProgress(); }
    else if (d.stPath) { VIEW = { path: d.stPath, lesson: null }; }
    else if (d.stLesson) { VIEW = { path: DATA.byLesson.get(d.stLesson).path.id, lesson: d.stLesson }; }
    else if (d.stDone) { const s = ST(); if (s.done[d.stDone]) delete s.done[d.stDone]; else s.done[d.stDone] = Date.now(); save(); }
    else if (d.stQuiz) {
      const l = DATA.byLesson.get(d.stQuiz), back = Object.assign({}, VIEW);
      if (!ST().done[l.id]) { ST().done[l.id] = Date.now(); save(); }
      return begin(l.title, async () => shuffle(l.questions.map((q) => lessonQ(l, q))), back);
    }
    else if (d.stDrill || d.stMap) {
      const p = DATA.byPath.get(d.stDrill || d.stMap), back = Object.assign({}, VIEW);
      return begin(p.title + " · " + (d.stMap ? t_("Map quiz") : t_("Region drill")), () => drillQs(p, d.stMap ? MAP_KINDS : ALL_KINDS), back);
    }
    O.renderDash();
    const db = $("dashBody"); if (db) db.scrollTop = 0;
  });
  // feedback chat
  body.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fb]"); if (!b) return;
    if (b.dataset.fb === "open") fbOpen(); else fbClose();
  });
  body.addEventListener("submit", async (e) => {
    if (e.target.id !== "fb-form") return;
    e.preventDefault();
    const t = $("fb-text"), say = $("fb-say"), btn = e.target.querySelector("button"), txt = t.value.trim();
    if (!txt) { t.focus(); return; }
    btn.disabled = true; say.textContent = t_("Sending…");
    try { const m = await window.OWA_ACCOUNT.rpc("study_feedback_send", { p_body: txt, p_context: "study" }); FB.list = (FB.list || []).concat([m]); t.value = ""; O.renderDash(); const l = $("fb-list"); if (l) l.scrollTop = l.scrollHeight; }
    catch (err) { btn.disabled = false; say.textContent = t_("The message could not be sent. Please try again."); }
  });
  // the study plan: the exam and its date are kept with the progress and sync with it
  body.addEventListener("change", (e) => {
    if (e.target.id !== "sd-exam" && e.target.id !== "sd-date" && e.target.id !== "sd-chap") return;
    const pl = ST().plan;
    if (e.target.id === "sd-exam") pl.exam = e.target.value || undefined;
    else if (e.target.id === "sd-chap") pl.chapter = e.target.value === "am" ? "am" : undefined;
    else pl.date = e.target.value || undefined;
    save(); O.renderDash();
  });
}

// ---------- styles
const css = document.createElement("style");
css.textContent = `
.quiz { position: fixed; z-index: 30; right: 16px; top: 16px; width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
  background: var(--panel, #141418); border: 1px solid var(--line, #2a2a31); border-radius: 14px; padding: 14px 16px 16px; box-shadow: 0 10px 40px rgba(0,0,0,.45);
  backdrop-filter: blur(12px); color: var(--parchment, #e6dccb); font: 14px/1.5 var(--f-body, sans-serif); }
@media (max-width: 760px) { .quiz { left: 8px; right: 8px; top: auto; bottom: 8px; width: auto; max-height: 52vh; border-radius: 16px; } }
.qz-h { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--muted, #8d877c); }
.qz-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: .04em; text-transform: uppercase; font-family: var(--f-mono, monospace); }
.qz-n { font-family: var(--f-mono, monospace); }
.qz-x { background: none; border: 0; color: inherit; font-size: 16px; cursor: pointer; padding: 4px 6px; }
.qz-bar { height: 3px; background: var(--line, #2a2a31); border-radius: 2px; margin: 8px 0 12px; overflow: hidden; }
.qz-bar i { display: block; height: 100%; background: var(--gold, #e7c06a); transition: width .3s; }
.qz-q { font: 500 20px/1.3 var(--f-display, serif); margin: 0 0 12px; }
.qz-hint { margin: -4px 0 10px; color: var(--muted, #8d877c); font-size: 13px; }
.qz-o { display: grid; gap: 8px; }
.qz-o button, .qz-row button, .qz-row a, .qz-pay a, .st-drills .primary, .st-review .primary { text-align: left; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line, #2a2a31);
  background: #1b1b20; color: inherit; font: inherit; cursor: pointer; text-decoration: none; }
.qz-o button:hover:not(:disabled) { border-color: #6b5a33; }
.qz-o button.right { border-color: #6f9d5a; background: #1d2a18; }
.qz-o button.wrong { border-color: #b45f4f; background: #2c1a17; }
.qz-o button.ghost, .qz-row .ghost { background: none; color: var(--muted, #8d877c); }
.qz-f { margin-top: 12px; padding: 10px 12px; border-radius: 10px; border-left: 3px solid var(--line, #2a2a31); background: #18181c; font-size: 13.5px; }
.qz-f.ok { border-left-color: #6f9d5a; } .qz-f.no { border-left-color: #b45f4f; }
.qz-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.qz-row .primary, .qz-pay .primary, .st-drills .primary, .st-review .primary { background: var(--gold, #e7c06a); color: #17130b; border-color: transparent; font-weight: 600; }
.st-review .primary:disabled { opacity: .45; cursor: default; }
.qz-end { display: grid; gap: 4px; margin: 14px 0 6px; } .qz-end b { font: 600 40px/1 var(--f-display, serif); color: var(--gold, #e7c06a); }
.qz-pay { margin: 12px 0; padding: 14px; border: 1px solid #5a4a2a; border-radius: 12px; background: #1c1810; display: grid; gap: 6px; }
.qz-pay p { margin: 0; color: #cfc6b6; font-size: 13.5px; } .qz-pay a { justify-self: start; margin-top: 4px; }
.qz-pay .qz-row { margin-top: 4px; } .qz-pay p.fine { font-size: 12px; color: #9a917f; }
.st-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 14px 0; }
.st-review { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px; border: 1px solid var(--line); border-radius: 12px; margin-bottom: 18px; }
.st-review div { display: grid; } .st-review span { color: var(--muted); font-size: 12.5px; }
.st-paths { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
.st-path { text-align: left; display: grid; gap: 4px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: #17171b; color: inherit; font: inherit; cursor: pointer; }
.st-path:hover { border-color: #57534a; } .st-path b { font: 600 20px/1.15 var(--f-display); } .st-path span, .st-path small { color: var(--muted); font-size: 12px; } .st-path small { line-height: 1.4; }
.st-prog { height: 3px; background: var(--line); border-radius: 2px; overflow: hidden; margin: 4px 0; } .st-prog i { display: block; height: 100%; background: var(--gold); }
.st-nav { margin-bottom: 8px; } .st-title { font: 600 28px/1.15 var(--f-display); margin: 6px 0 8px; }
.st-drills { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 14px 0; }
.st-lessons { list-style: none; padding: 0; margin: 10px 0; display: grid; gap: 6px; counter-reset: l; }
.st-lessons button { width: 100%; text-align: left; display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: #17171b; color: inherit; font: inherit; cursor: pointer; }
.st-lessons button span { font-weight: 500; } .st-lessons button small { color: var(--muted); font-size: 12px; } .st-lessons button.done small { color: #8fb47a; }
.st-lesson { max-width: 680px; } .st-lesson h4 { font: 600 15px var(--f-body); margin: 22px 0 6px; } .st-lesson p { color: #d6cdbd; line-height: 1.65; margin: 0 0 10px; }
.st-places { margin: 6px 0 4px; }
.st-key { margin: 22px 0 8px; padding: 12px 14px; border-left: 3px solid var(--gold); background: #1a1712; border-radius: 0 10px 10px 0; }
.st-key ul { margin: 6px 0 0; padding-left: 18px; } .st-key li { margin: 3px 0; color: #d6cdbd; }
.qz-clock { color: var(--gold, #e7c06a); }
.qz-rep { margin-top: 10px; background: none; border: 0; padding: 0; color: var(--muted, #8d877c); font: inherit; font-size: 12.5px; text-decoration: underline; cursor: pointer; }
.qz-repf { display: flex; gap: 6px; margin-top: 10px; } .qz-repf input { flex: 1; min-width: 0; background: #111114; border: 1px solid var(--line, #2a2a31); border-radius: 8px; padding: 7px 9px; color: inherit; font: inherit; font-size: 13px; }
.qz-repf button { border: 1px solid var(--line, #2a2a31); background: #1b1b20; color: inherit; border-radius: 8px; padding: 7px 10px; font: inherit; font-size: 13px; cursor: pointer; }
.qz-repd { margin: 10px 0 0; font-size: 12.5px; color: var(--muted, #8d877c); }
.sd { display: grid; gap: 14px; margin: 4px 0 18px; padding: 16px; border: 1px solid #5a4a2a; border-radius: 12px; background: #15140f; }
.sd h3 { margin: 4px 0 0; }
.sd-exam { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto; gap: 12px; align-items: end; }
.sd-exam label { display: grid; gap: 4px; font-size: 12px; color: var(--muted); min-width: 0; }
.sd-exam select, .sd-exam input { width: 100%; box-sizing: border-box; min-width: 0; background: #1b1b1f; border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; color: var(--parchment); font: 13px var(--f-body); }
.sd-count { display: grid; justify-items: end; } .sd-count b { font: 500 30px/1 var(--f-mono); color: var(--gold); } .sd-count span { font-size: 12px; color: var(--muted); }
.sd-level { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: #17171b; }
.sd-lh { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; flex-wrap: wrap; } .sd-lh b { font: 600 20px/1.15 var(--f-display); } .sd-lh span { font: 12px var(--f-mono); color: var(--muted); }
.sd-level small { color: var(--muted); font-size: 12px; line-height: 1.45; }
.sd-medals { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 10px; margin: 8px 0 4px; }
.sd-medal { display: grid; justify-items: center; gap: 3px; text-align: center; color: var(--muted); font-size: 12px; }
.sd-medal i { font: 500 15px var(--f-mono); font-style: normal; width: 40px; height: 40px; border-radius: 50%; border: 2px solid var(--line); display: grid; place-items: center; margin-bottom: 8px; position: relative; }
.sd-medal i::after { content: ""; position: absolute; bottom: -9px; left: 50%; width: 13px; height: 9px; transform: translateX(-50%); background: var(--line); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 60%, 0 100%); }
.sd-medal.on { color: var(--parchment); } .sd-medal.on i { background: var(--gold); border-color: var(--gold); color: #17130b; } .sd-medal.on i::after { background: var(--copper); }
.sd-medal.now i { box-shadow: 0 0 0 3px #15140f, 0 0 0 4px var(--gold); }
.sd-medal small { font-family: var(--f-mono); font-size: 11px; }
.sd-steps { list-style: none; margin: 0; padding: 0; display: grid; }
.sd-steps li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid var(--line); }
.sd-steps li:first-child { border-top: 0; }
.sd-n { font: 12px var(--f-mono); color: var(--muted); } .sd-steps div { display: grid; gap: 2px; } .sd-steps b { font-weight: 500; } .sd-steps small { color: var(--muted); font-size: 12.5px; }
.sd-steps .primary { background: var(--gold); color: #17130b; border: 1px solid transparent; font: inherit; font-weight: 600; padding: 9px 12px; border-radius: 10px; cursor: pointer; }
.sd-steps .primary:disabled { opacity: .45; cursor: default; }
@media (max-width: 620px) { .sd-exam { grid-template-columns: minmax(0, 1fr); } .sd-count { justify-items: start; } .sd-steps li { grid-template-columns: 26px minmax(0, 1fr); } .sd-steps li > button { grid-column: 2; justify-self: start; } }
.sd-soon p { margin: 0; } .sd-soon .xsoon { font: 500 10.5px var(--f-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 2px 8px; }
.sd-fb { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.sd-fb div { display: grid; gap: 2px; min-width: 0; flex: 1 1 260px; } .sd-fb b { font-weight: 500; } .sd-fb small { color: var(--muted); font-size: 12.5px; }
.sd-fb .mini-btn.on { border-color: var(--gold); color: var(--gold); }
.sd-fmt { display: grid; gap: 8px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: #17171b; }
.sd-fmt label { display: flex; gap: 8px; align-items: center; font-size: 12px; color: var(--muted); }
.sd-fmt select { background: #1b1b1f; border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; color: var(--parchment); font: 12.5px var(--f-body); max-width: 100%; }
.sd-fmt dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 14px; margin: 2px 0; font-size: 13.5px; }
.sd-fmt dt { color: var(--muted); font: 11.5px/1.9 var(--f-mono); letter-spacing: .04em; text-transform: uppercase; }
.sd-fmt dd { margin: 0; line-height: 1.5; }
.sd-fmt .note { margin: 0; } .sd-fmt .note a { color: inherit; }
@media (max-width: 620px) { .sd-fmt dl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .sd-fmt dd { margin-bottom: 6px; } }
.fb-list { display: grid; gap: 10px; max-height: 46vh; overflow: auto; padding: 4px 2px; margin: 10px 0; }
.fb-msg { max-width: 78%; justify-self: end; background: #1f1d17; border: 1px solid #3a3322; border-radius: 12px; padding: 9px 12px; }
.fb-msg.team { justify-self: start; background: #17171b; border-color: var(--line); }
.fb-msg p { margin: 3px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; } .fb-who { font: 11px var(--f-mono); color: var(--muted); }
.fb-msg.team .fb-who { color: var(--gold); }
.fb-form { display: grid; gap: 8px; } .fb-form textarea { width: 100%; box-sizing: border-box; background: #111114; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; color: var(--parchment); font: 14px/1.5 var(--f-body); resize: vertical; }
.fb-form .primary { background: var(--gold); color: #17130b; border: 1px solid transparent; font: inherit; font-weight: 600; padding: 9px 14px; border-radius: 10px; cursor: pointer; } .fb-form .primary:disabled { opacity: .5; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.sp-bar { position: fixed; z-index: 25; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center;
  max-width: calc(100vw - 24px); padding: 9px 12px 9px 16px; background: var(--panel, #141418); border: 1px solid var(--line, #2a2a31); border-radius: 999px; color: var(--parchment, #e6dccb); font: 13px var(--f-body, sans-serif); box-shadow: 0 8px 30px rgba(0,0,0,.45); }
.sp-bar b { font-weight: 500; } .sp-k::before { content: ""; display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; } .sp-k.s::before { background: var(--vine, #7f9b6f); } .sp-k.l::before { background: var(--gold, #e7c06a); }
.sp-bar button { border: 1px solid var(--line, #2a2a31); background: #1b1b20; color: inherit; border-radius: 999px; padding: 5px 11px; font: inherit; font-size: 12.5px; cursor: pointer; }
`;
document.head.appendChild(css);

// open the account tab from a study wall, and remember where the sign-up came from
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-st-join]");
  if (!b) return;
  e.preventDefault();
  try { sessionStorage.setItem("owa.signup_src", b.dataset.stJoin); } catch (e2) {}
  try { window.va && window.va("event", { name: "study_join", data: { from: b.dataset.stJoin } }); } catch (e2) {}
  if (QZ) stop(false);
  O.openDash("account");
});
// signed in or out: drop the wall and show the study as it now is
window.addEventListener("owa:auth", () => {
  VIEW = Object.assign({}, VIEW, { pay: false });
  if (O.tab === "study") O.renderDash();
});
window.OWA_STUDY = { render, wire, loadData, member };
loadData().catch(() => {});
})();

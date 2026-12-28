// Open Wine Atlas: study and quiz (web only).
//
// Paths of lessons (web/data/study.json, written by people, checked against the atlas) and quizzes:
//   lesson quiz    the questions written for a lesson
//   region drill   questions built from the atlas data of a region: where it is, its grape, its rank, its parent,
//                  which lies highest, its state or commune
//   map quiz       only the map questions: name the outlined place, or find a place on the map
//   review         spaced repetition: every question answered becomes a card; a miss comes back tomorrow,
//                  a right answer later and later (Leitner boxes)
// Until Premium opens: without an account the first lesson of each path and FREE_PER_DAY answers a day, with one everything.
// Once it is open (O.plan.open): every lesson and the daily challenge for everyone, FREE_PER_DAY answers a day, and with Premium
// no limit, the study dashboard, the practice tests, the review, and the checklist, own cards and exports of a region.
// What a member saved before is never locked away: it stays in the account, in the backup and, for notes, in the Notebook.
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
function blank() { return { cards: {}, done: {}, stats: { answered: 0, right: 0, days: [] }, today: { d: "", n: 0 }, plan: {}, spaces: {} }; }
const planOf = (s) => s && s.plan && typeof s.plan === "object" && !Array.isArray(s.plan) ? s.plan : {};
function loadState() {
  let s = null;
  try { s = JSON.parse(store.get("study") || "null"); } catch (e) {}
  const b = blank();
  if (!s || typeof s !== "object") return b;
  return { cards: s.cards || {}, done: s.done || {}, stats: Object.assign(b.stats, s.stats || {}), today: Object.assign(b.today, s.today || {}), plan: planOf(s), spaces: s.spaces && typeof s.spaces === "object" ? s.spaces : {} };
}
// MY.study can be replaced by a sync from another device: fill in whatever is missing each time
function norm(s) {
  const b = blank();
  if (!s || typeof s !== "object") return b;
  return { cards: s.cards || {}, done: s.done || {}, stats: Object.assign(b.stats, s.stats || {}), today: Object.assign(b.today, s.today || {}), plan: planOf(s), spaces: s.spaces && typeof s.spaces === "object" ? s.spaces : {} };
}
MY.study = norm(MY.study && Object.keys(MY.study).length ? MY.study : loadState());
const ST = () => { const s = MY.study; if (!s || !s.cards || !s.done || !s.stats || !s.today || !s.plan) MY.study = norm(s); return MY.study; };
const save = () => O.saveMY("study");
// study tools still being tried out (the study plan, practice tests, levels, progress on the map): the atlas owner only
const preview = () => !!O.studyOpen;
const planOpen = () => !!(O.plan && O.plan.open);
const dailyOpen = () => planOpen() || !!O.NATIVE;   // the apps have the daily challenge from the start, with or without Premium
const premium = () => !planOpen() || !!O.studyOpen;   // before the opening nothing asks for Premium
const dayStr = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// full study = signed in with a free account (account.js). owa.auth covers the moment before account.js has loaded the session.
const member = () => {
  if (window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn && window.OWA_ACCOUNT.signedIn()) return true;
  try { if (localStorage.getItem("owa.auth")) return true; } catch (e) {}
  return store.get("member") === "1";
};
function usedToday() { const t = ST().today; return t.d === dayStr() ? t.n : 0; }
const unlimited = () => planOpen() ? premium() : member();
const leftToday = () => unlimited() ? Infinity : Math.max(0, FREE_PER_DAY - usedToday());
function countAnswer(key, ok) {
  if (typeof KNOWN !== "undefined") KNOWN = null;
  const s = ST(), today = dayStr();
  if (s.today.d !== today) s.today = { d: today, n: 0 };
  s.today.n++;
  s.stats.answered++; if (ok) s.stats.right++;
  if (s.stats.days[s.stats.days.length - 1] !== today) { s.stats.days.push(today); if (s.stats.days.length > 400) s.stats.days = s.stats.days.slice(-400); }
  // a question a teacher wrote for a class (classroom.js) is not in the atlas: it counts for the day, not for the review
  if (/^c:/.test(key)) { save(); return; }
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
    if (O.TEMPF) withFahrenheit(d);
    return DATA;
  }).catch((e) => { loading = null; throw e; });
  return loading;
}
// the lesson texts with the Fahrenheit value after each temperature (O.dualTemp). A question on how much cooler it gets
// with height is about a difference, and so are its options and its explanation.
function withFahrenheit(d) {
  const T = O.dualTemp, isDiff = (x) => /per 100 metres|every 100 metres|how much cooler/i.test(x || "");
  d.paths.forEach((p) => p.lessons.forEach((l) => {
    (l.sections || []).forEach((s) => { if (Array.isArray(s.p)) s.p = s.p.map((x) => T(x)); });
    if (Array.isArray(l.key)) l.key = l.key.map((x) => T(x));
    (l.questions || []).forEach((q) => { const D = isDiff(q.q); q.q = T(q.q); q.options = q.options.map((o) => T(o, D)); if (q.explain) q.explain = T(q.explain, D); });
    (l.cards || []).forEach((c) => { const D = isDiff(c.f); c.f = T(c.f); c.b = T(c.b, D); });
  }));
}
const lessonFree = (l) => l.n === 0 || planOpen() || member();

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
  if (r[2] === "US" && d.states && d.states.length) return t_("{name} lies in {parent}.", { name: r[0], parent: (d.within || []).concat(d.states.map(US_STATE)).join(", ") });
  const par = parentKey(r[1]);
  return par && !/^g:[A-Z]{2}$/.test(par) ? t_("{name} lies in {parent}.", { name: nm(r), parent: nameOf(par) }) : "";
}
const parentKey = (id) => { const p = O.pathOf(id); return p.length > 1 ? p[p.length - 2] : null; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
// a question with the right answer at a random position among distinct options
// near: the wrong options come in order, the most plausible first (the nearest places): above the easy level three of
// the first six are used, so that no option can be ruled out at a glance. why: what to say about a wrong option once chosen.
function mc(key, q, right, wrong, extra = {}) {
  const { near, why, ...rest } = extra;
  let uniq = [...new Set(wrong.filter((w) => w && w !== right))];
  if (near && diff() !== "easy") uniq = uniq.slice(0, diff() === "hard" ? 4 : 6);
  const others = shuffle(uniq).slice(0, 3);
  if (others.length < (rest.min || 3)) return null;
  const options = shuffle([right, ...others]);
  const out = Object.assign({ key, kind: "mc", q, options, answer: options.indexOf(right) }, rest);
  if (why) out.optWhy = options.map((o) => (o === right ? null : why(o) || null));
  return out;
}
// the places of a pool, the nearest to a place first
function byNear(r, pool) {
  const c = ctr(r); if (!c) return pool;
  return pool.map((x) => { const cx = x[1] === r[1] ? null : ctr(x); return [cx ? (cx[0] - c[0]) ** 2 * 0.5 + (cx[1] - c[1]) ** 2 : Infinity, x]; }).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
// a rank word already in the name ("Chablis Grand Cru", "Alsace grand cru Rangen") answers a question about the rank
const rankInName = (name) => /\b(grands?|premiers?|1er|1ers)\s+crus?\b|\bDOCG\b|\bDOC\b/i.test(name);
// for "is the answer already in the name?": no accents, no case, no hyphens
const plain = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-'’]/g, " ").replace(/\s+(premier|grand) cru\b.*$/, "").trim();
const givesAway = (name, ans) => { const a = plain(ans); return a.length > 2 && plain(name).includes(a); };
const grapeName = (g) => String(g).replace(/\s+(N|B|G|Rs|Rg)$/, "").trim();
function mainGrapes(d) {
  const w = Array.isArray(d.wines) ? d.wines : [], real = (g) => g && !/^(na|n\/a|-)$/i.test(g); // "na": the register names no grape
  const set = [...new Set(w.flatMap((x) => x.main || []).map(grapeName).filter(real))];
  if (set.length) return set;
  if (d.grapes && !/\//.test(d.grapes) && real(grapeName(d.grapes))) return [grapeName(d.grapes)];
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
    if (q) { q.explain = lies(r); const ids = new Map(sib.map((x) => [nm(x), x[1]])); q.optRec = q.options.map((o) => ids.get(o) || null); }
    return q;
  },
  find(r) {
    if (!isArea(r)) return null;
    const par = parentKey(r[1]), fr = par && (O.byId.get(par) || (O.tnode(par) && { 6: O.tnode(par)[2] }));
    // too small to tap when its surroundings are on the screen: asked by its outline instead
    if (fr && fr[6] && Math.max((r[6][2] - r[6][0]) / ((fr[6][2] - fr[6][0]) || 1), (r[6][3] - r[6][1]) / ((fr[6][3] - fr[6][1]) || 1)) < 0.05) return null;
    return { key: "g:find:" + r[1], kind: "find", q: t_("Find {name} on the map.", { name: nm(r) }), place: r[1], map: "find", frame: par, explain: lies(r) };
  },
  grape(r, pool) {
    const g = mainGrapes(det(r[1]));
    // "Barbera d'Asti", "Bourgogne aligoté": the name of the wine already says the grape
    if (!g.length || g.length > 2 || g.some((x) => givesAway(r[0], x))) return null;
    const right = g.join(" and ");
    const whose = new Map();
    const wrong = byNear(r, pool).map((x) => [x, mainGrapes(det(x[1]))]).filter(([, x]) => x.length && x.length <= 2 && !x.some((y) => g.includes(y))).map(([x, gs]) => { const o = gs.join(" and "); if (!whose.has(o)) whose.set(o, x); return o; });
    const q = mc("g:grape:" + r[1], t_("What is the main grape of {name}?", { name: r[0] }), right, wrong, { place: r[1], near: true,
      why: (o) => !whose.has(o) ? "" : / and /.test(o) ? t_("{grape} are the main grapes of {name}.", { grape: o, name: nm(whose.get(o)) }) : t_("{grape} is the main grape of {name}.", { grape: o, name: nm(whose.get(o)) }) });
    if (q) q.explain = t_("The rules of {name} are built on {grape}.", { name: r[0], grape: right });
    return q;
  },
  rank(r) {
    const cc = r[2];
    if (rankInName(r[0])) return null;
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
    const wrong = [...new Set(byNear(r, pool).map((x) => parentKey(x[1])).filter((k) => k && k !== par && !/^g:[A-Z]{2}$/.test(k) && !groupNode(k) && (O.tnode(k) || [])[1] === kind))].map(nameOf);
    if (givesAway(r[0], right)) return null;
    const q = mc("g:parent:" + r[1], t_("{name} is part of…", { name: nm(r) }), right, wrong.filter((w) => w !== r[0] && !givesAway(r[0], w)), { place: r[1], near: true });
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
    if (givesAway(r[0], s)) return null;
    const wrong = [...new Set(byNear(r, usAvas()).map((x) => US_STATE((det(x[1]).states || [])[0] || "")).filter(Boolean))].concat(["California", "Oregon", "Washington", "New York", "Virginia", "Texas"]);
    const q = mc("g:state:" + r[1], t_("In which state is the {name} AVA?", { name: r[0] }), s, wrong, { place: r[1], near: true });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: s });
    return q;
  },
  commune(r, pool) {
    const c = det(r[1]).communes;
    if (r[2] !== "FR" || !c || c.length !== 1 || r[3] === "appellation" && !r[4] || givesAway(r[0], c[0])) return null;
    const right = prettyCommune(c[0]);
    const wrong = [...new Set(byNear(r, pool).map((x) => det(x[1]).communes).filter((x) => x && x.length === 1).map((x) => prettyCommune(x[0])))];
    const q = mc("g:commune:" + r[1], t_("In which commune does {name} lie?", { name: r[0] }), right, wrong, { place: r[1], near: true });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: right });
    return q;
  },
  // where a place lies among its neighbours: the Court of Master Sommeliers asks north or south, east or west
  north(r, pool) { return compass(r, pool, 1); },
  west(r, pool) { return compass(r, pool, 0); },
  // American viticultural areas: the larger AVA around one, the AVAs inside one, and the county
  within(r) {
    const d = det(r[1]);
    if (r[2] !== "US" || !d.within || !d.within.length) return null;
    const ups = d.within.map(avaByName).filter(Boolean);
    if (!ups.length) return null;
    const up = ups.slice().sort((a, b) => (det(a[1]).area_ha || Infinity) - (det(b[1]).area_ha || Infinity))[0];
    if (givesAway(r[0], up[0])) return null;
    // a larger AVA that holds only a part of the place is neither right nor wrong: never an option
    const mine = new Set(d.within.concat((d.partly_in || []).map((x) => x[0])).map(plain)), st = new Set(d.states || []);
    const wrong = byNear(r, usAvas().filter((x) => x[1] !== r[1] && avaKids(x).length && !mine.has(plain(x[0])) && !(det(x[1]).within || []).some((w) => plain(w) === plain(r[0])) && (det(x[1]).states || []).some((s) => st.has(s)) && !givesAway(r[0], x[0]) && !(isArea(x) && isArea(r) && overlap(x[6], r[6]) > 0.2))).map((x) => x[0]);
    const q = mc("g:within:" + r[1], t_("The {name} AVA lies within which larger AVA?", { name: r[0] }), up[0], wrong, { place: r[1], near: true });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: d.within.join(", ") });
    return q;
  },
  sub(r) {
    if (r[2] !== "US") return null;
    const kids = avaKids(r).filter((x) => !givesAway(x[0], r[0]));
    if (!kids.length) return null;
    const kid = pick1(kids), d = det(r[1]), st = new Set(d.states || []), up = new Set((d.within || []).map(plain));
    const wrong = byNear(kid, usAvas().filter((x) => x[1] !== r[1] && !up.has(plain(x[0])) && !(det(x[1]).partly_in || []).some(([w]) => plain(w) === plain(r[0])) && !(det(x[1]).within || []).some((w) => plain(w) === plain(r[0])) && !avaKids(x).some((k) => avaKids(r).includes(k)) && (det(x[1]).states || []).some((s) => st.has(s)) && !givesAway(x[0], r[0]) && !(isArea(x) && isArea(r) && overlap(x[6], r[6]) > 0.2))).map((x) => x[0]);
    const q = mc("g:sub:" + r[1], t_("Which of these AVAs lies within {name}?", { name: r[0] }), kid[0], wrong, { place: r[1], near: true,
      why: (o) => { const x = avaByName(o); return x ? lies(x) : ""; } });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: kid[0], parent: r[0] });
    return q;
  },
  county(r) {
    const d = det(r[1]);
    if (r[2] !== "US" || !d.counties || d.counties.length !== 1 || (d.states || []).length !== 1) return null;
    const right = d.counties[0];
    if (givesAway(r[0], right)) return null;
    const wrong = [...new Set(byNear(r, usAvas().filter((x) => (det(x[1]).states || [])[0] === d.states[0] && (det(x[1]).states || []).length === 1)).flatMap((x) => det(x[1]).counties || []))].filter((c) => !givesAway(r[0], c));
    const q = mc("g:county:" + r[1], t_("In which county does the {name} AVA lie?", { name: r[0] }), right, wrong, { place: r[1], near: true });
    if (q) q.explain = t_("{name} lies in {parent}.", { name: r[0], parent: t_("{county} County, {state}", { county: right, state: US_STATE(d.states[0]) }) });
    return q;
  },
};
// every AVA of the atlas, by name, and the AVAs that lie inside another (from "within" in the federal register)
let US_AVAS = null, US_BYNAME = null, US_KIDS = null;
function usAvas() {
  if (!US_AVAS) {
    US_AVAS = O.INDEX.filter((r) => r[2] === "US" && det(r[1]).states);
    US_BYNAME = new Map(US_AVAS.map((r) => [plain(r[0]), r]));
    US_KIDS = new Map();
    US_AVAS.forEach((r) => (det(r[1]).within || []).forEach((w) => { const k = plain(w); (US_KIDS.get(k) || US_KIDS.set(k, []).get(k)).push(r); }));
    if (!US_AVAS.length) US_AVAS = null;
  }
  return US_AVAS || [];
}
const avaByName = (n) => { usAvas(); return US_BYNAME ? US_BYNAME.get(plain(n)) || null : null; };
const avaKids = (r) => { usAvas(); return US_KIDS ? US_KIDS.get(plain(r[0])) || [] : []; };
// "which lies furthest north?": the place against three of its neighbours under the same parent, far enough apart
// to leave no doubt. axis 1 = latitude, 0 = longitude.
function compass(r, pool, axis) {
  const me = ctr(r); if (!me) return null;
  const par = parentKey(r[1]); if (topKey(par) || groupNode(par)) return null;
  const sibSet = new Set(O.kidsOf(par) || []);
  // far enough apart for their size: the centres of two large areas side by side say little
  const span = (x) => (isArea(x) ? x[6][axis + 2] - x[6][axis] : 0), gap = (axis ? 0.03 : 0.04) * SEP();
  const far = (x) => Math.abs(ctr(x)[axis] - me[axis]) >= gap + 0.25 * (span(r) + span(x));
  // an area and the smaller areas inside it (a region and its own appellations) are not neighbours
  const apart = (x, y) => !(isArea(x) && isArea(y)) || overlap(x[6], y[6]) < 0.3;
  const sib = pool.filter((x) => x[1] !== r[1] && sibSet.has(x[1]) && x[3] === r[3] && nm(x) !== nm(r) && ctr(x) && apart(x, r) && far(x));
  const lower = sib.filter((x) => ctr(x)[axis] < me[axis]), higher = sib.filter((x) => ctr(x)[axis] > me[axis]);
  const sides = shuffle([[lower, true], [higher, false]]).filter(([a]) => a.length >= 3);
  if (!sides.length) return null;
  const [cands, top] = sides[0];
  // above the easy level the three nearest in that direction, so the answer is not a place far away from the rest
  const three = (diff() === "easy" ? shuffle(cands.slice()) : cands.slice().sort((a, b) => Math.abs(ctr(a)[axis] - me[axis]) - Math.abs(ctr(b)[axis] - me[axis])).slice(0, 5)).filter((x, i, a) => a.findIndex((y) => nm(y) === nm(x)) === i);
  const pick = [];
  shuffle(three).forEach((x) => { if (pick.length < 3 && pick.every((y) => apart(x, y))) pick.push(x); });
  if (pick.length < 3) return null;
  const text = axis ? (top ? t_("Which of these lies furthest north?") : t_("Which of these lies furthest south?")) : (top ? t_("Which of these lies furthest east?") : t_("Which of these lies furthest west?"));
  const q = mc("g:" + (axis ? "north" : "west") + ":" + r[1], text, nm(r), pick.map(nm), { place: r[1] });
  if (q) {
    const all = [r, ...pick].sort((a, b) => axis ? ctr(b)[1] - ctr(a)[1] : ctr(a)[0] - ctr(b)[0]);
    q.explain = t_("In {parent}:", { parent: nameOf(par) }) + " " + (axis ? t_("From north to south") : t_("From west to east")) + ": " + all.map(nm).join(" → ");
  }
  return q;
}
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
  const out = [], tried = new Set(), cards = ST().cards, now = Date.now();
  // a session that does not repeat itself: a place once, the same answer twice at most, no kind of question more than its share
  const perKind = Math.max(2, Math.ceil(n / Math.min(kinds.length, 5)) + 1), count = (f) => out.filter(f).length;
  for (let guard = 0; out.length < n && guard < n * 40; guard++) {
    const r = pickW(), k = pick1(kinds), id = k + r[1];
    if (tried.has(id)) continue;
    // a question already answered right and not yet due waits for its day in the review: the drill covers new ground first
    const c = cards["g:" + k + ":" + r[1]];
    if (c && c.b >= 2 && c.due > now && guard < n * 25 && Math.random() < 0.8) continue;
    const strict = guard < n * 25;
    if (strict && (out.some((x) => x.place === r[1]) || count((x) => x.key.split(":")[1] === k) >= perKind)) continue;
    tried.add(id);
    const q = GEN[k](r, pool);
    if (!q || out.some((x) => x.key === q.key)) continue;
    if (strict && q.options) { const a = plain(q.options[q.answer]); if (count((x) => x.options && plain(x.options[x.answer]) === a) >= 2) { tried.delete(id); continue; } }
    out.push(q);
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
  if (p[0] === "u") {
    await loadData();
    const c = spaceGet(p[1]).cards.find((x) => x.id === p.slice(2).join(":"));
    return c ? userQ(p[1], c) : null;
  }
  if (p[0] === "f") {
    await loadData();
    const l = DATA.byLesson.get(p[1]);
    return l ? flashQ(l, +p[2]) : null;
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
// the options in a new order each time, so that the answer is remembered and not its position
const lessonQ = (l, q) => { const options = shuffle(q.options.slice()); return lessonQOf(l, q, options); };
const lessonQOf = (l, q, options) => ({ key: "l:" + l.id + ":" + q.id, kind: "mc", q: q.q, options, answer: options.indexOf(q.options[q.answer]), explain: q.explain, place: q.place && O.byId.has(q.place) ? q.place : null, from: l.title });

// ---------- the quiz card over the map
let QZ = null;
// the place of a question: the strong quiz outline and pin of the atlas (index), or its plain selection
const mark = (id) => { if (O.quizMark) { const d = det(id); O.quizMark(id, d.lat != null && d.lon != null ? [d.lon, d.lat] : null); } else O.markSelected(id); };
const unmark = () => { if (O.quizMark) O.quizMark(null); if (O.quizPins) O.quizPins(null); O.clearSelected(); };
// questions about a place that is not their answer: the place can be on the map while the question is read
function subjectQ(q) {
  const k = String(q.key || "").split(":");
  return (k[0] === "g" && ["grape", "rank", "parent", "commune", "state", "within", "sub", "county"].includes(k[1])) || k[0] === "t" || k[0] === "h";
}
const pinsOff = () => { if (O.quizPins) O.quizPins(null); };
const ctrOf = (id) => { const d = det(id), r = O.byId.get(id); return d.lat != null && d.lon != null ? [d.lon, d.lat] : r && r[6] ? [(r[6][0] + r[6][2]) / 2, (r[6][1] + r[6][3]) / 2] : null; };
// the options of a question as numbered pins on the map, and the map framed on all of them
function showOptions(q) {
  if (!O.quizPins || !q.optIds) return;
  const pts = q.optIds.map((id, i) => ({ n: i + 1, at: ctrOf(id) })).filter((x) => x.at);
  O.quizPins(pts);
  const bs = q.optIds.map((id) => (O.byId.get(id) || [])[6]).filter(Boolean);
  if (bs.length) {
    const b = [Math.min(...bs.map((x) => x[0])), Math.min(...bs.map((x) => x[1])), Math.max(...bs.map((x) => x[2])), Math.max(...bs.map((x) => x[3]))];
    const w = Math.max(b[2] - b[0], 0.04) * 0.25, h = Math.max(b[3] - b[1], 0.03) * 0.25;
    O.fitTo([b[0] - w, b[1] - h, b[2] + w, b[3] + h], "appellation");
  }
}
// the area a question is about, on a banner over the map: high enough in the tree never to be one of the answers
function areaKeyOf(q) {
  const ids = q.optIds || (q.place ? [q.place] : []);
  if (q.kind === "order" && q.frame) return q.frame;
  if (!ids.length) return null;
  const paths = ids.map((id) => O.pathOf(id) || []);
  let common = paths[0].filter((k) => paths.every((p) => p.includes(k)));
  // the place itself and its parent can be the answer: start two levels up for a single place
  if (ids.length === 1) common = common.slice(0, Math.max(1, common.length - (q.kind === "find" ? 1 : 2)));
  else common = common.filter((k) => !ids.includes(k));
  const opts = new Set((q.options || []).map((o) => plain(o)));
  for (let i = common.length - 1; i >= 0; i--) { const k = common[i], n = nameOf(k); if (n && !opts.has(plain(n)) && !ids.includes(k)) return k; }
  return null;
}
function hud(q) {
  let el = $("qz-hud");
  if (!q) { if (el) el.remove(); return; }
  const k = areaKeyOf(q);
  // a whole country tells nothing: no banner then
  if (!k || /^g:[A-Z]{2}$/.test(k)) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement("div"); el.id = "qz-hud"; el.className = "qz-hud"; document.body.appendChild(el); }
  el.hidden = false;
  el.innerHTML = '<span class="qz-hud-k">' + t_("Area") + "</span><b>" + esc(nameOf(k)) + '</b><button type="button" data-qz-hud="' + esc(k) + '">' + t_("Show it") + "</button>";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-qz-hud]"); if (!b) return;
  const k = b.dataset.qzHud, n = O.tnode(k), r = O.byId.get(k), bb = (n && n[2]) || (r && r[6]);
  if (bb) O.fitTo(bb, "appellation");
});
const BASES = [["dark", N_("Atlas")], ["light", N_("Paper")], ["satellite", N_("Satellite")], ["topo", N_("Topo")]];
function stylesHtml() {
  const cur = O.baseMap;
  return '<div class="qz-styles" role="radiogroup" aria-label="' + esc(t_("Map style")) + '">' + BASES.map(([b, l]) => '<button type="button" role="radio" data-qz-base="' + b + '" aria-checked="' + (cur === b) + '">' + t_(l) + "</button>").join("") + '</div><label class="qz-autol"><input type="checkbox" data-qz-auto' + (autoOn() ? " checked" : "") + ">" + t_("Go to the next question by itself after a right answer") + "</label>";
}
function card() {
  let el = $("quiz");
  if (!el) { el = document.createElement("section"); el.id = "quiz"; el.className = "quiz"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", t_("Quiz")); document.body.appendChild(el); }
  return el;
}
let ticker = 0;
const clockTxt = (ms) => { const sec = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0"); };
function tick() {
  const ends = QZ && !QZ.ended && (QZ.test ? QZ.test.ends : QZ.game && QZ.game.ends);
  if (!ends) { clearInterval(ticker); return; }
  const left = ends - Date.now(), el = $("qz-clock");
  if (el) el.textContent = clockTxt(left);
  if (left <= 0) { clearInterval(ticker); finish(); }
}
async function start(title, qs, back, opts) {
  if (!qs.length) { O.toast(t_("Not enough data here for a quiz yet. Try a larger region.")); return; }
  QZ = { title, qs, i: 0, right: 0, missed: [], back, answered: false };
  clearInterval(ticker);
  // the work of a class: the same questions for everyone, each answer kept in its place, and the result handed back
  if (opts && opts.cls) { QZ.cls = opts.cls; QZ.log = opts.cls.rights; }
  if (opts && opts.daily) QZ.daily = opts.daily;
  if (opts && opts.minutes) { QZ.test = { t0: Date.now(), ends: Date.now() + opts.minutes * 60e3 }; ticker = setInterval(tick, 1000); }
  if (opts && opts.game) {
    QZ.game = Object.assign({ score: 0, streak: 0, best: 0 }, opts.game);
    if (QZ.game.id === "blitz") { QZ.game.ends = Date.now() + 60e3; ticker = setInterval(tick, 250); }
  }
  O.closeDash();
  card().hidden = false;
  window.OWA_QUIZ_CLICK = onMapClick;
  show();
}
function stop(toStudy) {
  clearInterval(ticker); clearTimeout(mapWatch); clearTimeout(autoT);
  if (O.quizMark) O.quizMark(null);
  pinsOff(); hud(null);
  O.quizMode(false);
  window.OWA_QUIZ_CLICK = null;
  const el = $("quiz"); if (el) el.hidden = true;
  const back = QZ && QZ.back, cls = QZ && QZ.cls; QZ = null;
  if (toStudy && cls) return cls.back();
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
// The map moves only when it has to: is this box inside the free part of the map (under the banner, beside or above the
// card) and large enough to read? Then it stays where it is.
function inView(b, min = 0) {
  const m = O.map; if (!m || !b || !m.project) return false;
  const c = m.getContainer().getBoundingClientRect(), k = card().getBoundingClientRect(), h = $("qz-hud"), wide = window.innerWidth > 760;
  const A = m.project([b[0], b[3]]), B = m.project([b[2], b[1]]), top = !wide && h && !h.hidden ? h.getBoundingClientRect().bottom : c.top;
  const x0 = A.x + c.left, x1 = B.x + c.left, y0 = A.y + c.top, y1 = B.y + c.top;
  return x0 >= c.left && y0 >= top && x1 <= (wide ? k.left : c.right) && y1 <= (wide ? c.bottom : k.top) && Math.max(x1 - x0, y1 - y0) >= min;
}
// the next question on a place: no flight when its surroundings are already on the screen at a useful size
function frameMap(q) {
  const r = O.byId.get(q.place), b = r && frameFor(q); if (!b) return;
  if (r[6] && inView(b, Math.min(window.innerWidth, 900) * 0.45) && inView(r[6], isArea(r) ? 16 : 0)) return;
  O.fitTo(b, q.map ? "appellation" : r[3]);
}
// after a right answer the quiz moves on by itself, unless the member turned that off or touches the answer to read it
const AUTO_MS = 2400;
let autoT = 0;
const autoOn = () => ST().plan.auto !== false;
function autoStop() { clearTimeout(autoT); autoT = 0; const b = card().querySelector(".qz-auto"); if (b) b.classList.remove("qz-auto"); }
function autoNext() {
  const me = QZ, i = QZ.i, b = card().querySelector('#qz-f [data-qz="next"]'); if (!b) return;
  b.classList.add("qz-auto");
  autoT = setTimeout(() => { autoT = 0; if (QZ === me && QZ.i === i && QZ.answered && !QZ.ended && !document.hidden) next(); }, AUTO_MS);
}
function show() {
  const q = QZ.qs[QZ.i], el = card();
  clearTimeout(autoT); el.classList.remove("answered"); el.scrollTop = 0;
  QZ.answered = false;
  clearTimeout(mapWatch);
  O.quizMode(q.map === "find" ? "find" : true);
  unmark();
  const G = QZ.game, fast = G && (G.id === "blitz" || G.id === "chain"), ends = QZ.test ? QZ.test.ends : G && G.ends;
  QZ.qStart = Date.now();
  const head = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + "</span>" +
    (G ? '<span class="qz-n qz-score">' + t_("Score {n}", { n: O.fmtN(G.score) }) + "</span>" + (G.streak >= 3 ? '<span class="qz-n qz-streak">×' + G.streak + "</span>" : "") : "") +
    (fast ? "" : '<span class="qz-n">' + (QZ.i + 1) + " / " + QZ.qs.length + "</span>") +
    (ends ? '<span class="qz-n qz-clock" id="qz-clock">' + clockTxt(ends - Date.now()) + "</span>" : "") +
    '<button class="qz-x qz-mapbtn" data-qz="mapstyle" aria-expanded="' + !!QZ.styles + '" aria-label="' + esc(t_("Map style")) + '" title="' + esc(t_("Map style")) + '"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M8 2 1.5 5.5 8 9l6.5-3.5L8 2zM1.5 8.5 8 12l6.5-3.5M1.5 11.5 8 15l6.5-3.5"/></svg></button>' +
    '<button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' + (QZ.styles ? stylesHtml() : "") +
    (fast ? '<div class="qz-bar"></div>' : '<div class="qz-bar"><i style="width:' + (100 * QZ.i / QZ.qs.length).toFixed(1) + '%"></i></div>');
  let body = '<p class="qz-q' + (q.two === "tf" ? " qz-tf" : "") + '">' + esc(q.q) + "</p>";
  const optBtn = (o, i) => '<button data-opt="' + i + '">' + (q.optIds ? '<span class="qz-num">' + (i + 1) + "</span>" : "") + esc(o) + "</button>";
  if (q.kind === "mc") body += '<div class="qz-o' + (q.two ? " two" : "") + '">' + q.options.map(optBtn).join("") + "</div>" +
    (q.two === "tf" ? '<p class="qz-hint">' + t_("Swipe or use the arrow keys: → true, ← false.") + "</p>" : "");
  else if (q.kind === "order") {
    QZ.ord = [];
    body += '<p class="qz-hint">' + t_("Tap the places in order.") + '</p><div class="qz-o qz-ord">' + q.items.map((o, i) => '<button data-ord="' + i + '"><i></i>' + esc(o) + "</button>").join("") + "</div>" +
      '<div class="qz-row"><button class="primary" data-qz="check" disabled>' + t_("Check") + "</button></div>";
  }
  else if (q.kind === "clues") {
    QZ.cl = q.start || 1;
    body += '<ol class="qz-cl" id="qz-cl">' + cluesHtml(q) + "</ol>" + '<div class="qz-row"><button class="ghost" data-qz="clue">' + t_("Another clue") + "</button></div>" +
      '<div class="qz-o">' + q.options.map(optBtn).join("") + "</div>";
  }
  else if (q.kind === "flash") {
    body = '<div class="fc"><p class="fc-f">' + esc(q.q) + "</p>" + (QZ.flip ? '<p class="fc-b">' + esc(q.back) + "</p>" : "") + "</div>" +
      (QZ.flip ? '<div class="qz-row fc-row"><button class="ghost" data-qz="fc-no">' + t_("Again") + ' <kbd>1</kbd></button><button class="primary" data-qz="fc-ok">' + t_("Got it") + " <kbd>2</kbd></button></div>"
        : '<div class="qz-row fc-row"><button class="primary" data-qz="flip">' + t_("Turn the card") + " <kbd>Space</kbd></button></div>");
  }
  else if (q.kind === "type") body += '<form class="qz-type" data-qz-type><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" aria-label="' + esc(t_("Your answer")) + '" placeholder="' + esc(t_("Type your answer")) + '"><button class="primary" type="submit">' + t_("Check") + "</button></form>" +
    '<div class="qz-row"><button data-qz="giveup" class="ghost">' + t_("Show the answer") + "</button></div>";
  else body += '<p class="qz-hint">' + t_("Tap the place on the map.") + '</p><div class="qz-o"><button data-qz="giveup" class="ghost">' + t_("Show me") + "</button></div>";
  el.innerHTML = head + body + '<div class="qz-f" id="qz-f" hidden></div>';
  if (q.kind === "type") { const ti = el.querySelector(".qz-type input"); if (ti) try { ti.focus({ preventScroll: true }); } catch (e) {} }
  if (q.kind === "flash" && QZ.flip && q.place) { const r = O.byId.get(q.place); mark(q.place); if (r && isArea(r)) O.fitTo(frameFor(q) || r[6], r[3]); }
  if (q.kind === "order" && q.frame) { const n = O.tnode(q.frame), b = n && n[2]; if (b) O.fitTo(b, "appellation"); }
  hud(q);
  // the map: an outlined place for "identify", the area around for "find", the place itself for other questions about a place
  if (q.map) {
    frameMap(q);
    if (q.map === "identify") { setTimeout(() => mark(q.place), 50); watchMap(q); }
  }
  // the options of a question on the map, numbered like the buttons
  else if (q.optIds) setTimeout(() => showOptions(q), 30);
  // a question about a place: show the place while the question is read, in its surroundings
  else if (q.place && subjectQ(q)) {
    const r = O.byId.get(q.place);
    frameMap(q);
    if (r) setTimeout(() => mark(q.place), 50);
  }
}
// "which place is outlined": the question is the outline. When the map does not draw it (tiles that do not arrive
// on a slow or broken connection, a page left open across a new release), ask the tiles again once, and then offer
// to try again or to skip the question, so nobody answers a blank map and nobody is scored on it
let mapWatch = 0;
function watchMap(q) {
  clearTimeout(mapWatch);
  if (!O.quizSeen) return;
  const me = QZ, i = QZ.i, t0 = Date.now();
  let asked = false;
  const check = () => {
    if (QZ !== me || QZ.i !== i || QZ.answered || QZ.ended) return;
    if (O.quizSeen(q.place)) { const s = $("qz-slow"); if (s) s.remove(); return; }
    const t = Date.now() - t0;
    if (t > 4500 && !asked && O.refreshTiles) { asked = true; O.refreshTiles(); setTimeout(() => { if (QZ === me && QZ.i === i) mark(q.place); }, 400); }
    if (t > 9000) return slowMap();
    mapWatch = setTimeout(check, 900);
  };
  mapWatch = setTimeout(check, 2500);
}
function slowMap() {
  const el = card(); if (!el || $("qz-slow")) return;
  const box = document.createElement("div"); box.id = "qz-slow"; box.className = "qz-slow";
  box.innerHTML = "<p>" + t_("The map is not showing the outline yet.") + '</p><div class="qz-row"><button class="ghost" data-qz="map-retry">' + t_("Try again") + '</button><button class="ghost" data-qz="skip">' + t_("Skip this question") + "</button></div>";
  const o = el.querySelector(".qz-o"); if (o) o.before(box); else el.appendChild(box);
}
function skipQ() {
  clearTimeout(mapWatch);
  // class work keeps all its questions: a skipped one comes back at the end
  if (QZ.cls) { QZ.qs.push(QZ.qs.splice(QZ.i, 1)[0]); return show(); }
  QZ.qs.splice(QZ.i, 1);
  if (!QZ.qs.length) return stop(true);
  if (QZ.i >= QZ.qs.length) return finish();
  show();
}
function answer(ok, chosen, pts, note) {
  if (QZ.answered) return;
  QZ.answered = true;
  clearTimeout(mapWatch); { const s = $("qz-slow"); if (s) s.remove(); }
  const q = QZ.qs[QZ.i], el = card(), G = QZ.game;
  if (QZ.cls && q.at != null) QZ.log[q.at] = !!ok;
  if (G) { gameCount(ok); G.streak = ok ? G.streak + 1 : 0; G.score += pts != null ? pts : ok ? 1 : 0; if (ok) QZ.right++; save(); }
  else { if (planOpen() && (QZ.daily || QZ.cls)) dailyCount(q.key, ok); // the work of a class and the challenge do not use the daily answers
     else countAnswer(q.key, ok); if (ok) QZ.right++; else QZ.missed.push(q.key); }
  if (q.kind === "clues") { QZ.cl = q.clues.length; const l = $("qz-cl"); if (l) l.innerHTML = cluesHtml(q); const c = el.querySelector('[data-qz="clue"]'); if (c) c.remove(); }
  el.querySelectorAll("[data-opt]").forEach((b) => {
    const i = +b.dataset.opt; b.disabled = true;
    if (i === q.answer) b.classList.add("right"); else if (i === chosen) b.classList.add("wrong");
  });
  const gu = el.querySelector('[data-qz="giveup"]'); if (gu) gu.remove();
  el.querySelectorAll(".qz-type input, .qz-type button").forEach((x) => { x.disabled = true; });
  if (q.kind === "type" && chosen === -1 && !note && !ok) note = t_("The answer: {answer}.", { answer: q.accept[0] });
  // the quick games move on by themselves: a short look at the answer, longer when it was wrong
  if (G && (G.id === "blitz" || G.id === "chain")) {
    const f = $("qz-f"), sc = el.querySelector(".qz-score");
    if (sc) sc.textContent = t_("Score {n}", { n: O.fmtN(G.score) });
    f.hidden = false; f.className = "qz-f " + (ok ? "ok" : "no");
    f.innerHTML = "<b>" + (ok ? t_("Right.") : t_("Not quite.")) + "</b> " + (ok ? "" : esc(q.explain || ""));
    const me = QZ;
    setTimeout(() => { if (QZ !== me || QZ.ended) return; if (G.id === "chain" && !ok) finish(); else next(); }, ok ? 450 : 1700);
    return;
  }
  O.quizMode(true);
  if (q.optIds) pinsOff();
  if (q.place) mark(q.place);
  let look = null; // where the map should go once the answer is written, if the place (and the one chosen) cannot be seen then
  // a wrong answer: say what the chosen option is, so the two can be told apart next time
  let whyNot = "";
  if (!ok && chosen >= 0) {
    const pid = (q.optRec || (q.kind === "clues" ? q.optIds : null) || [])[chosen], pr = pid && pid !== q.place ? O.byId.get(pid) : null;
    if (q.optWhy && q.optWhy[chosen]) whyNot = q.optWhy[chosen];
    else if (pr && q.optRec) {
      const at = ctrOf(pid), a = O.byId.get(q.place);
      if (at && O.quizPins) {
        O.quizPins([{ n: "✕", at }]);
        if (a && a[6] && pr[6]) { const b = [Math.min(a[6][0], pr[6][0]), Math.min(a[6][1], pr[6][1]), Math.max(a[6][2], pr[6][2]), Math.max(a[6][3], pr[6][3])], w = Math.max(b[2] - b[0], 0.04) * 0.2, h = Math.max(b[3] - b[1], 0.03) * 0.2; look = { see: [a[6], [at[0], at[1], at[0], at[1]]], to: [b[0] - w, b[1] - h, b[2] + w, b[3] + h], lv: "appellation" }; }
        whyNot = t_("Your answer, {name}, is marked ✕ on the map.", { name: nm(pr) });
      }
    }
    else if (pr) whyNot = t_("Your answer:") + " " + lies(pr);
  }
  const name = q.place ? (O.byId.get(q.place) || [""])[0] : "";
  const f = $("qz-f");
  f.hidden = false;
  f.className = "qz-f " + (ok ? "ok" : "no");
  const last = QZ.i === QZ.qs.length - 1;
  f.innerHTML = '<b>' + (ok ? t_("Right.") : q.kind === "find" ? t_("Here it is.") : t_("Not quite.")) + "</b> " + (G && pts != null ? '<span class="qz-pts">+' + O.fmtN(pts) + "</span> " : "") + (note ? esc(note) + " " : "") + (q.explain ? esc(q.explain) : "") + (whyNot ? '<p class="qz-why">' + esc(whyNot) + "</p>" : "") +
    '<div class="qz-row"><button class="primary" data-qz="next">' + (last ? t_("See your score") : t_("Next")) + " →</button>" +
    // in a new tab: the quiz stays where it is, and the places opened are there to read afterwards
    (name ? '<a class="ghost" href="' + esc(location.pathname + location.search + "#" + encodeURIComponent(q.place)) + '" target="_blank" rel="noopener">' + t_("Open {name}", { name: esc(name) }) + " ↗</a>" : "") + "</div>" +
    (preview() && !G && !/^c:/.test(q.key) ? '<button type="button" class="qz-rep" data-qz="report">' + t_("Report an error in this question") + "</button>" : "");
  el.classList.add("answered");
  f.querySelector('[data-qz="next"]').focus({ preventScroll: true });
  // one movement at most, and only now that the card has its final height
  if (q.place && !ok) {
    const r = O.byId.get(q.place);
    if (!look && r && isArea(r)) look = { see: [r[6]], to: frameFor(q) || r[6], lv: r[3] };
    if (look && !look.see.every((b, i) => inView(b, i ? 0 : 12))) O.fitTo(look.to, look.lv);
  }
  if (ok && autoOn() && !last) autoNext();
}
function next() {
  clearTimeout(autoT);
  QZ.flip = false;
  if (QZ.i < QZ.qs.length - 1) {
    if (!QZ.game && !QZ.cls && !QZ.daily && leftToday() <= 0) return paywall();
    QZ.i++; return show();
  }
  finish();
}
function cluesHtml(q) { return q.clues.slice(0, QZ.cl).map((c) => "<li>" + esc(c) + "</li>").join(""); }
// the end of a game: the score, the best so far, and another round
function gameEnd() {
  const G = QZ.game, el = card(), pl = ST().plan, def = GAMES.find((g) => g.id === G.id) || {};
  pl.best = pl.best && typeof pl.best === "object" ? pl.best : {};
  const bk = G.id + ":" + (G.diff || "medium"), prev = pl.best[bk] || 0, rec = G.score > prev;
  if (rec) pl.best[bk] = G.score;
  save();
  const unit = G.id === "odd" ? t_("right out of {n}", { n: QZ.qs.length }) : t_(def.unit || "points");
  el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' +
    '<div class="qz-end"><b>' + O.fmtN(G.score) + "</b><span>" + esc(unit) + "</span>" +
    (rec && prev ? '<span class="gm-rec">' + t_("New personal best. The last one was {n}.", { n: O.fmtN(prev) }) + "</span>" : prev ? '<span class="note">' + t_("Your best: {n}", { n: O.fmtN(prev) }) + "</span>" : "") + "</div>" +
    '<div class="qz-row"><button class="primary" data-qz="again">' + t_("Play again") + '</button><button class="ghost" data-qz="study">' + t_("Back to Study") + "</button></div>" +
    (member() ? "" : joinHtml(t_("Keep your scores"), t_("An account keeps your scores on every device and opens every lesson, quiz and flashcard."), "study_game"));
}
function finish() {
  if (QZ.ended) return;
  QZ.ended = true; clearInterval(ticker);
  O.quizMode(true); unmark();
  hud(null);
  if (QZ.game) return gameEnd();
  const el = card(), n = QZ.qs.length, pct = Math.round(100 * QZ.right / n);
  if (QZ.cls) {
    el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' +
      '<div class="qz-end"><b>' + QZ.right + " / " + n + '</b><span id="qz-cls" role="status"></span></div>' +
      '<div class="qz-row"><button class="primary" data-qz="study">' + t_("Back to your class") + "</button>" +
      (QZ.missed.length ? '<button class="ghost" data-qz="missed">' + t_("Try the {n} misses again", { n: QZ.missed.length }) + "</button>" : "") + "</div>";
    if (!QZ.cls.over) { QZ.cls.over = true; Promise.resolve(QZ.cls.done(QZ.log.slice())).then((txt) => { const x = $("qz-cls"); if (x && txt) x.textContent = txt; }, () => {}); }
    return;
  }
  if (QZ.daily) { ST().plan.daily = { d: QZ.daily, right: QZ.right, n }; save(); }
  // a practice test: questions left unanswered count as missed, and the result is kept with the study plan
  if (QZ.test) {
    const pl = ST().plan;
    pl.tests = (Array.isArray(pl.tests) ? pl.tests : []).concat([{ d: dayStr(), right: QZ.right, n, secs: Math.round((Math.min(Date.now(), QZ.test.ends) - QZ.test.t0) / 1000) }]).slice(-20);
    save();
  }
  el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' +
    '<div class="qz-end"><b>' + QZ.right + " / " + n + "</b><span>" + (QZ.daily ? t_("The next five questions come tomorrow.") : pct >= 90 ? t_("Excellent.") : pct >= 70 ? t_("Well done.") : pct >= 50 ? t_("Good start. The misses come back in your review.") : t_("Keep going. The misses come back in your review.")) + "</span></div>" +
    '<div class="qz-row">' + (QZ.missed.length && !QZ.daily ? '<button class="primary" data-qz="missed">' + t_("Try the {n} misses again", { n: QZ.missed.length }) + "</button>" : "") +
    '<button class="ghost" data-qz="study">' + t_("Back to Study") + "</button></div>";
}
function paywall() {
  O.quizMode(true); unmark();
  const el = card();
  el.innerHTML = '<div class="qz-h"><span class="qz-t">' + esc(QZ.title) + '</span><button class="qz-x" data-qz="close" aria-label="' + t_("Close the quiz") + '">✕</button></div>' + paywallHtml();
}
// the same from a button on the Study page or after a game: the page opens with it on top
function wall() {
  VIEW = Object.assign({}, VIEW, { pay: true });
  O.openDash("study");
  const el = document.querySelector("#dash .qz-pay"); if (el) el.scrollIntoView({ block: "center" });
}
// the wall for visitors without an account: a free account opens the full study
function joinHtml(head, body, src) {
  return '<div class="qz-pay"><b>' + head + "</b><p>" + body + "</p>" +
    '<div class="qz-row"><button type="button" class="primary" data-st-join="' + src + '">' + t_("Create my account") + " →</button>" +
    '<button type="button" class="ghost" data-st-join="' + src + '">' + t_("I already have an account") + "</button></div>" +
    '<p class="fine">' + t_("No password: we email you a code.") + "</p></div>";
}
// where Premium is needed: what it opens, and the way to it. In the apps the link opens the offer of the store (openPremium)
function premiumHtml(head, body, src, extra) {
  return '<div class="qz-pay"><b>' + head + "</b><p>" + body + "</p>" +
    '<div class="qz-row">' +  '<a class="primary" href="/premium?from=' + src + '">' + t_("See Premium") + " →</a>" + (extra || "") + "</div></div>";
}
const lockHtml = (body) => premiumHtml(t_("This is part of Premium."), body + " " + t_("Everything you saved here is kept, and you can download it on the Study page."), "study_space");
const nextLesson = () => { const all = DATA.paths.flatMap((p) => p.lessons); return (all.find((l) => !ST().done[l.id]) || all[0]).id; };
function paywallHtml() {
  if (planOpen()) {
    // between 12 and 25 January an account is all it takes
    if (!member() && O.plan.phase === "launch") return joinHtml(t_("That was today's {n} answers.", { n: FREE_PER_DAY }),
      t_("With an account Premium is open to you until {day}, without a daily limit.", { day: O.planDay(O.plan.launch_until) }), "study_limit");
    return premiumHtml(t_("That was today's {n} answers.", { n: FREE_PER_DAY }),
      t_("Your next {n} open tomorrow. The lessons, the map and the daily challenge are still open. With Premium you keep going, and what you missed comes back as cards.", { n: FREE_PER_DAY }),
      "quiz", '<button type="button" class="ghost" ' + (QZ ? 'data-qz="study"' : 'data-st-lesson="' + esc(nextLesson()) + '"') + ">" + t_("Read a lesson") + "</button>");
  }
  return joinHtml(t_("That was today's {n} questions.", { n: FREE_PER_DAY }),
    t_("An account opens the full study: every lesson, every quiz and the full review, without a daily limit."), "study_limit");
}
async function missedAgain() {
  if (!QZ.cls && leftToday() <= 0) return paywall();
  if (QZ.cls) {
    const miss = new Set(QZ.missed), again = QZ.qs.filter((q) => miss.has(q.key)).map(mixed), cls = QZ.cls, t = QZ.title;
    QZ = null; return start(t, again, null, { cls });
  }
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
  if (QZ.game && QZ.game.id === "sprint" && e.lngLat) {
    const r = O.byId.get(q.place), c = ctr(r), secs = (Date.now() - QZ.qStart) / 1000, fb = frameFor(q);
    const d = ok || !c ? 0 : km([e.lngLat.lng, e.lngLat.lat], c), D = Math.max(3, fb ? km([fb[0], fb[1]], [fb[2], fb[3]]) / 2 : 10);
    const pts = ok ? 100 + Math.max(0, Math.round(50 - secs * 5)) : Math.round(80 * Math.max(0, 1 - d / D));
    return answer(ok, -1, pts, ok ? t_("Inside the outline in {s} s.", { s: O.fmtN(secs, 1) }) : t_("{d} km off.", { d: fmtKm(d) }));
  }
  if (!ids.length) return O.toast(t_("Tap inside an outline."));
  answer(ok, -1);
}
document.addEventListener("change", (e) => { const c = e.target.closest && e.target.closest("[data-qz-auto]"); if (c) { ST().plan.auto = c.checked; save(); if (!c.checked) autoStop(); } });
document.addEventListener("pointerdown", (e) => { if (autoT && e.target.closest && e.target.closest("#quiz") && !e.target.closest('[data-qz="next"]')) autoStop(); }, true);
document.addEventListener("click", (e) => {
  const sb = e.target.closest("#quiz [data-qz-base]");
  if (sb && O.setBase) { O.setBase(sb.dataset.qzBase); card().querySelectorAll("[data-qz-base]").forEach((x) => x.setAttribute("aria-checked", String(x === sb))); return; }
  const o = e.target.closest("#quiz [data-opt]");
  if (o && QZ && !QZ.answered) { const i = +o.dataset.opt, q = QZ.qs[QZ.i], ok = i === q.answer; return answer(ok, i, q.kind === "clues" ? (ok ? Math.max(1, q.clues.length + 1 - QZ.cl) : 0) : undefined); }
  const od = e.target.closest("#quiz [data-ord]");
  if (od && QZ && !QZ.answered) {
    const i = +od.dataset.ord, at = QZ.ord.indexOf(i);
    if (at >= 0) QZ.ord.splice(at, 1); else QZ.ord.push(i);
    card().querySelectorAll("[data-ord]").forEach((b) => { const k = QZ.ord.indexOf(+b.dataset.ord); b.querySelector("i").textContent = k >= 0 ? k + 1 : ""; b.classList.toggle("on", k >= 0); });
    const ch = card().querySelector('[data-qz="check"]'); if (ch) ch.disabled = QZ.ord.length !== QZ.qs[QZ.i].items.length;
    return;
  }
  const b = e.target.closest("#quiz [data-qz]");
  if (!b || !QZ) return;
  const a = b.dataset.qz;
  if (a === "close") stop(true);
  else if (a === "next") next();
  else if (a === "giveup") answer(false, -1);
  else if (a === "skip" && !QZ.answered) skipQ();
  else if (a === "map-retry" && !QZ.answered) {
    const q = QZ.qs[QZ.i], s = $("qz-slow"); if (s) s.remove();
    if (O.refreshTiles) O.refreshTiles();
    const bb = frameFor(q); if (bb) O.fitTo(bb, "appellation"); // asked for: always
    setTimeout(() => mark(q.place), 300); watchMap(q);
  }
  else if (a === "missed") missedAgain();
  else if (a === "mapstyle") {
    QZ.styles = !QZ.styles; b.setAttribute("aria-expanded", String(QZ.styles));
    const row = card().querySelector(".qz-styles"), al = card().querySelector(".qz-autol");
    if (row) { row.remove(); if (al) al.remove(); } else card().querySelector(".qz-h").insertAdjacentHTML("afterend", stylesHtml());
  }
  else if (a === "again" && QZ.game) { const G = QZ.game; stop(false); startGame(G.id, G.path); }
  else if (a === "clue") { const q = QZ.qs[QZ.i]; if (QZ.cl < q.clues.length) { QZ.cl++; $("qz-cl").innerHTML = cluesHtml(q); } if (QZ.cl >= q.clues.length) b.disabled = true; }
  else if (a === "check") {
    const q = QZ.qs[QZ.i]; let n = 0;
    card().querySelectorAll("[data-ord]").forEach((x) => { const i = +x.dataset.ord, good = QZ.ord.indexOf(i) === q.order[i]; if (good) n++; x.disabled = true; x.classList.add(good ? "right" : "wrong"); x.querySelector("i").textContent = q.order[i] + 1; });
    b.remove();
    answer(n === q.items.length, -1, n + (n === q.items.length ? 2 : 0));
  }
  else if (a === "flip") { QZ.flip = true; show(); }
  else if (a === "fc-ok" || a === "fc-no") { const q = QZ.qs[QZ.i], ok = a === "fc-ok"; countAnswer(q.key, ok); if (ok) QZ.right++; else QZ.missed.push(q.key); next(); }
  else if (a === "study") stop(true);
  else if (a === "open") { const r = O.byId.get(b.dataset.id); stop(false); if (r) O.goTo(r); }
  else if (a === "report") {
    b.outerHTML = '<form class="qz-repf" data-qz-rep><input maxlength="300" aria-label="' + esc(t_("What is wrong with this question?")) + '" placeholder="' + esc(t_("What is wrong with this question?")) + '"><button type="submit">' + t_("Send") + "</button></form>";
    const i = card().querySelector(".qz-repf input"); if (i) i.focus();
  }
});
// a report goes to the atlas team (admin page) with the question and what the member wrote
// a typed answer: no accents, no case, "County" or "AVA" left out, and a slip of a letter or two forgiven
const typedNorm = (x) => plain(x).replace(/[.,;:!?()"]/g, " ").replace(/\b(the|county|ava|aoc|aop|doc|docg|do)\b/g, " ").replace(/\s+/g, " ").trim();
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
function typedOk(v, right) {
  const one = (a, b) => { a = typedNorm(a); b = typedNorm(b); return !!a && (a === b || lev(a, b) <= (b.length < 5 ? 0 : b.length < 10 ? 1 : 2)); };
  const parts = (x) => String(x).split(/\s+(?:and|&|e|et|y|und)\s+|\s*[,\/+]\s*/i).filter((p) => p.trim());
  const R = parts(right), V = parts(v);
  if (R.length > 1) return one(v, right) || (V.length === R.length && R.every((r) => V.some((x) => one(x, r))));
  return one(v, right);
}
// some of the questions of a drill answered by typing: recall, without options to lean on
function recall(qs) {
  return qs.map((q) => q.kind === "mc" && !q.two && /^g:(grape|parent|state|commune|county|within):/.test(q.key) && Math.random() < 0.4
    ? Object.assign({}, q, { kind: "type", accept: [q.options[q.answer]] }) : q);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rs-ankihelp]"); if (!b) return;
  const n = b.closest(".rs, .dash-body, body").querySelector(".rs-ankihelp"); if (!n) return;
  n.hidden = !n.hidden; b.setAttribute("aria-expanded", String(!n.hidden));
});
document.addEventListener("submit", (e) => {
  const tf = e.target.closest("[data-qz-type]");
  if (tf) {
    e.preventDefault();
    if (!QZ || QZ.answered) return;
    const q = QZ.qs[QZ.i], inp = tf.querySelector("input"), v = inp.value.trim();
    if (!v) return;
    const right = q.accept[0], ok = typedOk(v, right);
    tf.classList.add(ok ? "right" : "wrong");
    return answer(ok, -2, undefined, ok ? (typedNorm(v) === typedNorm(right) ? "" : t_("Spelled: {answer}.", { answer: right })) : t_("The answer: {answer}.", { answer: right }));
  }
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
  if (q && q.kind === "flash") {
    if (!QZ.flip && (e.key === " " || e.key === "Enter")) { e.preventDefault(); QZ.flip = true; show(); }
    else if (QZ.flip && (e.key === "1" || e.key === "2")) { e.preventDefault(); const ok = e.key === "2"; countAnswer(q.key, ok); if (ok) QZ.right++; else QZ.missed.push(q.key); next(); }
    return;
  }
  if (!QZ.answered && q && q.two === "tf" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); const i = e.key === "ArrowRight" ? 0 : 1; answer(i === q.answer, i); return; }
  if (!QZ.answered && q && (q.kind === "mc" || q.kind === "clues") && /^[1-4]$/.test(e.key) && +e.key <= q.options.length) { e.preventDefault(); const i = +e.key - 1, ok = i === q.answer; answer(ok, i, q.kind === "clues" ? (ok ? Math.max(1, q.clues.length + 1 - QZ.cl) : 0) : undefined); }
  else if (QZ.answered && e.key === "Enter") { e.preventDefault(); next(); }
});

// swipe on the card for true or false
let SW = null;
document.addEventListener("pointerdown", (e) => { const q = QZ && QZ.qs[QZ.i]; if (q && q.two === "tf" && !QZ.answered && e.target.closest("#quiz")) SW = { x: e.clientX, y: e.clientY }; });
document.addEventListener("pointerup", (e) => {
  const s = SW; SW = null; const q = QZ && QZ.qs[QZ.i];
  if (!s || !q || q.two !== "tf" || QZ.answered) return;
  const dx = e.clientX - s.x, dy = e.clientY - s.y;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { const i = dx > 0 ? 0 : 1; answer(i === q.answer, i); }
});

// ---------- launching
async function begin(title, make, back, opts) {
  if (leftToday() <= 0) return wall();
  O.toast(t_("Preparing your questions…"));
  try { const qs = await make(); start(title, qs.slice(0, Math.min(qs.length, Math.max(leftToday(), 1))), back, opts); }
  catch (e) { console.warn("study", e); O.toast(t_("The questions could not be loaded right now.")); }
}
async function drillQs(path, kinds, n = SESSION, typed = false) {
  const recs = placesIn(path.scope);
  await detailsFor(recs);
  FOCUS = focusOf(path);
  const qs = buildDrill(levelPool(recs, 30), kinds, n, FOCUS);
  return typed ? recall(qs) : qs;
}
// pid: only the cards of that path (the region chosen next to the games); without it, everything that is due
const dueIn = (pid) => dueKeys().filter((k) => pathOfCard(k) === pid);
async function reviewQs(pid) {
  const keys = (pid ? dueIn(pid) : dueKeys()).slice(0, 20);
  return (await Promise.all(keys.map((k) => fromKey(k).catch(() => null)))).filter(Boolean);
}

// ---------- flashcards: the cards written with each lesson (pipeline/study), in the same review boxes as the questions
const flashQ = (l, i) => { const c = (l.cards || [])[i]; return c ? { key: "f:" + l.id + ":" + i, kind: "flash", q: c.f, back: c.b, place: c.place && O.byId.has(c.place) ? c.place : null, from: l.title } : null; };
// due cards first, then cards never seen; cards already known come back only when nothing else is left
function deckOf(lessons, n = 20) {
  const now = Date.now(), cards = ST().cards, all = [];
  lessons.forEach((l) => (l.cards || []).forEach((c, i) => { const q = flashQ(l, i); if (q) all.push(q); }));
  const due = [], fresh = [], rest = [];
  shuffle(all).forEach((q) => { const c = cards[q.key]; (!c ? fresh : c.due <= now ? due : rest).push(q); });
  const out = due.concat(fresh);
  return (out.length ? out : rest).slice(0, n);
}

// ---------- the daily challenge: five questions, the same for everyone on that day, one from each of five paths. It does not
// use the daily answers. The date picks the questions, so nothing has to be prepared or stored on the server.
const DAILY_N = 5;
function dailyQs(d = dayStr()) {
  let h = 2166136261; for (const c of "owa" + d) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const paths = DATA.paths.slice(), out = [];
  while (out.length < DAILY_N && paths.length) {
    const p = paths.splice(Math.floor(rnd() * paths.length), 1)[0], all = [];
    p.lessons.forEach((l) => l.questions.forEach((q) => all.push([l, q])));
    if (all.length) { const x = all[Math.floor(rnd() * all.length)]; out.push(lessonQ(x[0], x[1])); }
  }
  return out;
}
// an answer of the challenge counts in the stats, the streak and the review, not in the daily answers
function dailyCount(key, ok) { const s = ST(); countAnswer(key, ok); s.today.n = Math.max(0, s.today.n - 1); save(); }
function startDaily() { if (dailyOpen() && !dailyDone()) start(t_("Daily challenge"), dailyQs(), Object.assign({}, VIEW), { daily: dayStr() }); }
const dailyDone = () => { const x = ST().plan.daily; return x && x.d === dayStr() ? x : null; };
function dailyHtml() {
  if (!dailyOpen()) return "";
  const x = dailyDone();
  return '<div class="st-review st-daily"><div><b>' + t_("Daily challenge") + "</b><span>" + (x ? t_("{right} of {n} today. The next five questions come tomorrow.", { right: x.right, n: x.n }) : t_("Five questions, the same for everyone today.")) + "</span></div>" +
    '<button class="primary" data-st="daily"' + (x ? " disabled" : "") + ">" + (x ? t_("Done for today") : t_("Start")) + "</button></div>";
}

// ---------- games: built from the atlas data, so the answers come from the official registers and the measured terrain.
// A game does not make review cards. Once Premium is open its answers count in the daily free answers. Scores are kept with the study plan.
const GAMES = [
  { id: "blitz", title: N_("True or false"), sub: N_("60 seconds. Swipe right for true, left for false."), unit: N_("right answers in 60 seconds") },
  { id: "chain", title: N_("Higher or lower"), sub: N_("One wrong answer ends the run."), unit: N_("in a row") },
  { id: "sprint", title: N_("Find it on the map"), sub: N_("Ten places. Speed and precision score."), unit: N_("points") },
  { id: "order", title: N_("Put them in order"), sub: N_("North to south, low to high, large to small."), unit: N_("points") },
  { id: "odd", title: N_("Odd one out"), sub: N_("Three belong together. One does not."), unit: N_("right") },
  { id: "clues", title: N_("Guess from the clues"), sub: N_("The fewer clues you need, the more points."), unit: N_("points") },
];
const DIR = { N: N_("north"), NE: N_("north-east"), E: N_("east"), SE: N_("south-east"), S: N_("south"), SW: N_("south-west"), W: N_("west"), NW: N_("north-west") };
const elevOf = (r) => { const t = det(r[1]).terrain; return t && t.e && t.e[1] != null ? t.e[1] : null; };
const areaOf = (r) => { const d = det(r[1]); const a = d.area_ha ?? d.outline_area_ha; return a > 0 ? a : null; };
const ctr = (r) => { const d = det(r[1]); return d.lat != null && d.lon != null ? [d.lon, d.lat] : r && r[6] ? [(r[6][0] + r[6][2]) / 2, (r[6][1] + r[6][3]) / 2] : null; };
const latOf = (r) => { const c = ctr(r); return c ? c[1] : null; };
const lonOf = (r) => { const c = ctr(r); return c ? c[0] : null; };
function km(a, b) {
  const R = 6371, rad = Math.PI / 180, dl = (b[1] - a[1]) * rad, dn = (b[0] - a[0]) * rad;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtKm = (d) => d < 10 ? O.fmtN(d, 1) : O.fmtN(d);
const topKey = (k) => !k || /^g:[A-Z]{2}$/.test(k);
// difficulty, one setting for the games and the drills:
// easy = the places the lessons talk about, the grands crus and the DOCG; medium = every appellation and subzone;
// hard = premier cru climats and single vineyards too, closer values to compare, options from the same area.
// Each level falls back to the next when a region has too few places for it.
const DIFFS = [["easy", N_("Easy")], ["medium", N_("Medium")], ["hard", N_("Hard")]];
let DIFF_SET = null; // the level a teacher picked for a piece of class work, while its questions are made
const diff = () => { const d = DIFF_SET || ST().plan.diff; return d === "easy" || d === "hard" ? d : "medium"; };
const SEP = () => ({ easy: 2, medium: 1, hard: 0.6 })[diff()];
let FOCUS = new Set();
function levelPool(recs, min) {
  const d = diff();
  if (d === "hard") return recs;
  const mid = recs.filter((r) => weightOf(r) >= 1.5);
  if (d === "easy") { const e = recs.filter((r) => FOCUS.has(r[1]) || ["grand_cru", "docg", "doca"].includes(r[4])); if (e.length >= min) return e; }
  return mid.length >= min ? mid : recs;
}
// grouping nodes of the tree that are not a place ("Regional appellations")
const groupNode = (k) => /appellations$/i.test(nameOf(k) || "");

// true or false: a question from the data, said as a sentence that is either its answer or one of the wrong options
function rankSay(r, o) {
  const L = O.RANK_LABEL, p = { name: r[0] };
  if (o === L.grand_cru) return t_("{name} is a grand cru.", p);
  if (o === L.premier_cru) return t_("{name} is a premier cru.", p);
  if (o === t_("Village appellation")) return t_("{name} is a village appellation.", p);
  if (o === t_("Regional appellation")) return t_("{name} is a regional appellation.", p);
  if (o === "DOCG") return t_("{name} is a DOCG.", p);
  if (o === "DOC") return t_("{name} is a DOC.", p);
  return null;
}
const SAY = {
  parent: (r, o) => t_("{name} lies in {parent}.", { name: nm(r), parent: o }),
  grape: (r, o) => (/ and /.test(o) ? t_("The main grapes of {name} are {grape}.", { name: r[0], grape: o }) : t_("The main grape of {name} is {grape}.", { name: r[0], grape: o })),
  commune: (r, o) => t_("{name} lies in the commune of {commune}.", { name: r[0], commune: o }),
  state: (r, o) => t_("The {name} AVA lies in {state}.", { name: r[0], state: o }),
  within: (r, o) => t_("The {name} AVA lies within the {parent} AVA.", { name: r[0], parent: o }),
  county: (r, o) => t_("The {name} AVA lies in {county} County.", { name: r[0], county: o }),
  rank: rankSay,
};
function tfQs(recs, n, focus) {
  const kinds = Object.keys(SAY), mcs = buildDrill(recs, kinds, n * 2, focus);
  const out = [];
  mcs.forEach((q) => {
    const k = q.key.split(":")[1], r = O.byId.get(q.place); if (!r) return;
    const right = q.options[q.answer], wrong = q.options.filter((o, i) => i !== q.answer && (k !== "rank" || rankSay(r, o) !== null));
    const truth = Math.random() < 0.5 || !wrong.length, opt = truth ? right : pick1(wrong), s = SAY[k](r, opt);
    if (!s) return;
    out.push({ key: "t:" + q.key, kind: "mc", two: "tf", q: s, options: [t_("True"), t_("False")], answer: truth ? 0 : 1, explain: q.explain || "", place: q.place });
  });
  return out.slice(0, n);
}

// higher or lower: one measure, a chain of places, each compared with the one before
const CHAIN = {
  elev: { val: elevOf, ok: (a, b) => Math.abs(a - b) >= 25 * SEP(),
    q: (A, B, va) => t_("{a} lies at {v} m on average. Does {b} lie higher or lower?", { a: nm(A), b: nm(B), v: O.fmtN(va) }),
    opts: () => [t_("Higher"), t_("Lower")], up: true, fmt: (v) => O.fmtN(v) + " m" },
  area: { val: areaOf, ok: (a, b) => Math.max(a, b) / Math.min(a, b) >= 1 + 0.3 * SEP(),
    q: (A, B, va) => t_("{a} covers {v} ha. Is {b} larger or smaller?", { a: nm(A), b: nm(B), v: O.fmtN(va, va < 100 ? 1 : 0) }),
    opts: () => [t_("Larger"), t_("Smaller")], up: true, fmt: (v) => O.fmtN(v, v < 100 ? 1 : 0) + " ha" },
  lat: { val: latOf, ok: (a, b) => Math.abs(a - b) >= 0.02 * SEP(),
    q: (A, B) => t_("Does {b} lie north or south of {a}?", { a: nm(A), b: nm(B) }),
    opts: () => [t_("North"), t_("South")], up: true, fmt: (v) => O.fmtN(Math.abs(v), 2) + "°" + (v >= 0 ? "N" : "S") },
};
function chainQs(recs) {
  const ms = shuffle(Object.keys(CHAIN));
  for (const m of ms) {
    const M = CHAIN[m], pool = levelPool(recs.filter((r) => isArea(r) && M.val(r) != null), 12);
    if (pool.length < 12) continue;
    const out = [], used = [];
    let A = pick1(pool);
    for (let i = 0; i < 60; i++) {
      const va = M.val(A), cands = pool.filter((B) => B[1] !== A[1] && !used.slice(-8).includes(B[1]) && M.ok(va, M.val(B)) && nm(B) !== nm(A));
      if (!cands.length) break;
      const B = pick1(cands), vb = M.val(B), o = M.opts();
      out.push({ key: "h:" + m + ":" + B[1], kind: "mc", two: "hl", q: M.q(A, B, va), options: o, answer: vb > va ? 0 : 1, place: B[1],
        explain: nm(B) + ": " + M.fmt(vb) + " · " + nm(A) + ": " + M.fmt(va) });
      used.push(A[1]); A = B;
    }
    if (out.length >= 10) return out;
  }
  return [];
}

// put them in order: four places that share a parent, sorted by one measure, far enough apart to leave no doubt
const ORDER = {
  ns: { label: N_("From north to south"), val: latOf, desc: true, ok: (a, b) => Math.abs(a - b) >= 0.012 * SEP(), fmt: null },
  we: { label: N_("From west to east"), val: lonOf, desc: false, ok: (a, b) => Math.abs(a - b) >= 0.015 * SEP(), fmt: null },
  elev: { label: N_("From lowest to highest, by average elevation"), val: elevOf, desc: false, ok: (a, b) => Math.abs(a - b) >= 20 * SEP(), fmt: (v) => O.fmtN(v) + " m" },
  area: { label: N_("From largest to smallest, by area"), val: areaOf, desc: true, ok: (a, b) => Math.max(a, b) / Math.min(a, b) >= 1 + 0.25 * SEP(), fmt: (v) => O.fmtN(v, v < 100 ? 1 : 0) + " ha" },
};
function groupsOf(recs) {
  const by = new Map();
  recs.forEach((r) => { if (!isArea(r)) return; const p = parentKey(r[1]); if (topKey(p)) return; (by.get(p) || by.set(p, []).get(p)).push(r); });
  return by;
}
function orderQs(recs, n = 6) {
  const by = groupsOf(levelPool(recs, 20)), out = [], seen = new Set();
  const groups = shuffle([...by.entries()].filter(([, a]) => a.length >= 4));
  for (let guard = 0; out.length < n && guard < 80; guard++) {
    const g = groups.length ? groups[guard % groups.length] : null; if (!g) break;
    const [pk, items] = g, ck = pick1(Object.keys(ORDER)), C = ORDER[ck];
    const pick = [];
    shuffle(items.filter((r) => C.val(r) != null)).forEach((r) => { if (pick.length < 4 && pick.every((x) => C.ok(C.val(x), C.val(r)) && nm(x) !== nm(r))) pick.push(r); });
    if (pick.length < 4) continue;
    const sig = ck + pick.map((r) => r[1]).sort().join(); if (seen.has(sig)) continue; seen.add(sig);
    const sorted = pick.slice().sort((a, b) => (C.desc ? C.val(b) - C.val(a) : C.val(a) - C.val(b)));
    out.push({ key: "o:" + ck + ":" + pk, kind: "order", q: t_(C.label), items: pick.map(nm), order: pick.map((r) => sorted.indexOf(r)), frame: pk, place: null,
      explain: t_("In {parent}:", { parent: nameOf(pk) }) + " " + sorted.map((r) => nm(r) + (C.fmt ? " " + C.fmt(C.val(r)) : "")).join(" → ") });
  }
  return out;
}

// odd one out: three places of one parent, one of a neighbouring parent of the same kind
function oddQs(recs, n = 10) {
  const by = new Map(), out = [], seen = new Set();
  levelPool(recs, 20).forEach((r) => {
    if (r[2] === "FR" && r[4] === "grand_cru") return; // a grand cru can cross village lines
    if ((det(r[1]).states || []).length > 1) return;
    const p = parentKey(r[1]); if (topKey(p) || groupNode(p)) return;
    (by.get(p) || by.set(p, []).get(p)).push(r);
  });
  const pars = [...by.keys()].filter((p) => by.get(p).length >= 3);
  const kindOfKey = (k) => (O.tnode(k) || [])[1];
  for (let guard = 0; out.length < n && guard < 120; guard++) {
    const P = pick1(pars); if (!P) break;
    const gp = parentKey(P);
    let others = pars.filter((x) => x !== P && parentKey(x) === gp);
    if (!others.length) others = pars.filter((x) => x !== P && kindOfKey(x) === kindOfKey(P));
    if (!others.length) continue;
    const P2 = pick1(others), nP = nameOf(P), nP2 = nameOf(P2);
    const clean = (r) => !givesAway(r[0], nP) && !givesAway(r[0], nP2);
    const ins = shuffle(by.get(P).filter(clean));
    const uniq = []; ins.forEach((r) => { if (uniq.length < 3 && !uniq.some((x) => nm(x) === nm(r))) uniq.push(r); });
    if (uniq.length < 3) continue;
    const odds = by.get(P2).filter((r) => clean(r) && r[3] === uniq[0][3] && !uniq.some((x) => nm(x) === nm(r)));
    if (!odds.length) continue;
    const odd = pick1(odds), sig = P + odd[1]; if (seen.has(sig)) continue; seen.add(sig);
    const recs4 = shuffle(uniq.concat([odd])), options = recs4.map(nm);
    out.push({ key: "x:" + odd[1], kind: "mc", q: t_("Which one does not lie in {parent}?", { parent: nP }), options, optIds: diff() === "hard" ? null : recs4.map((x) => x[1]), answer: options.indexOf(nm(odd)), place: odd[1],
      explain: t_("{name} lies in {parent}.", { name: nm(odd), parent: nP2 }) + " " + t_("The others lie in {parent}.", { parent: nP }) });
  }
  return out;
}

// guess from the clues: the hardest clue first, the giveaway last
function cluesOf(r) {
  const d = det(r[1]), t = d.terrain, out = [];
  if (t && t.e && t.e[1] != null) out.push(t_("Average elevation: {m} m", { m: O.fmtN(t.e[1]) }));
  if (t && t.dom && DIR[t.dom] && t.res && t.res < 12) out.push(t_("Faces mostly {dir}", { dir: t_(DIR[t.dom]) }));
  const a = areaOf(r); if (a) out.push(t_("Area: {n} ha", { n: O.fmtN(a, a < 100 ? 1 : 0) }));
  const g = mainGrapes(d); if (g.length && g.length <= 3) out.push(t_("Main grape: {grape}", { grape: g.join(", ") }));
  if (r[2] === "FR" && (r[4] === "grand_cru" || r[4] === "premier_cru")) out.push(t_("Classified {rank}", { rank: O.RANK_LABEL[r[4]].toLowerCase() }));
  else if (r[2] === "IT" && r[4] === "docg") out.push(t_("Classified {rank}", { rank: "DOCG" }));
  if (d.communes && d.communes.length === 1 && !givesAway(r[0], d.communes[0])) out.push(t_("In the commune of {commune}", { commune: prettyCommune(d.communes[0]) }));
  const par = parentKey(r[1]);
  if (!topKey(par) && !givesAway(r[0], nameOf(par))) out.push(t_("Part of {parent}", { parent: nameOf(par) }));
  return out;
}
function cluesQs(recs, n = 5, focus) {
  const pool = levelPool(recs.filter(isArea), 20), out = [], seen = new Set();
  const order = shuffle(pool.slice()).sort((a, b) => (focus.has(b[1]) ? 1 : 0) - (focus.has(a[1]) ? 1 : 0) || weightOf(b) - weightOf(a) + (Math.random() - 0.5) * 4);
  for (const r of order) {
    if (out.length >= n) break;
    if (seen.has(nm(r))) continue;
    const cl = cluesOf(r); if (cl.length < 4) continue;
    const like = (x) => x[1] !== r[1] && x[3] === r[3] && x[2] === r[2] && nm(x) !== nm(r) && overlap(x[6], r[6]) < 0.5;
    const par = parentKey(r[1]), near = diff() === "hard" ? pool.filter((x) => like(x) && parentKey(x[1]) === par) : [];
    const wrong = (near.length >= 3 ? shuffle(near) : shuffle(pool.filter(like))).slice(0, 3);
    if (wrong.length < 3) continue;
    seen.add(nm(r));
    const recs4 = shuffle([r].concat(wrong)), options = recs4.map(nm);
    out.push({ key: "c:" + r[1], kind: "clues", q: t_("Which place is this?"), clues: cl.slice(0, 6), start: diff() === "easy" ? 2 : 1, options, optIds: recs4.map((x) => x[1]), answer: options.indexOf(nm(r)), place: r[1], explain: lies(r) });
  }
  return out;
}

async function gameQs(id, path) {
  const recs = placesIn(path.scope || []);
  await detailsFor(recs);
  const focus = focusOf(path); FOCUS = focus;
  if (id === "blitz") return tfQs(levelPool(recs, 30), 80, focus);
  if (id === "chain") return chainQs(recs);
  if (id === "sprint") return buildDrill(levelPool(recs.filter(isArea), 12), ["find"], 10, focus);
  if (id === "order") return orderQs(recs, 6);
  if (id === "odd") return oddQs(recs, 10);
  if (id === "clues") return cluesQs(recs, 5, focus);
  return [];
}
const gamePaths = () => DATA.paths.filter((p) => p.scope && p.scope.length);
function gameScope() { const pl = ST().plan, ps = gamePaths(); return ps.find((p) => p.id === pl.gscope) || (weakPath() || {}).path || ps[0]; }
async function startGame(id, pid) {
  await loadData();
  const p = DATA.byPath.get(pid) || gameScope(), def = GAMES.find((g) => g.id === id), back = Object.assign({}, VIEW);
  if (!p || !def) return;
  // a game that has started is always played to the end; its answers count for the day
  if (leftToday() <= 0) return wall();
  O.toast(t_("Preparing your questions…"));
  try {
    const qs = await gameQs(id, p);
    if (qs.length < (id === "order" || id === "clues" ? 3 : 5)) { O.toast(t_("Not enough data here for this game yet. Try another region.")); return; }
    start(t_(def.title) + " · " + p.title + " · " + diffName(), qs, back, { game: { id, path: p.id, diff: diff() } });
    // the games without a map question still show the region they are about
    const n = O.tnode((p.scope || [])[0]); if (n && n[2] && id !== "sprint" && id !== "order") O.fitTo(n[2], "appellation");
  } catch (e) { console.warn("study game", e); O.toast(t_("The questions could not be loaded right now.")); }
}
// a game answer counts in the stats and the streak, not in the review
function gameCount(ok) {
  const s = ST(), today = dayStr();
  if (planOpen()) { if (s.today.d !== today) s.today = { d: today, n: 0 }; s.today.n++; }
  s.stats.answered++; if (ok) s.stats.right++;
  if (s.stats.days[s.stats.days.length - 1] !== today) { s.stats.days.push(today); if (s.stats.days.length > 400) s.stats.days = s.stats.days.slice(-400); }
}
const bestKey = (id) => id + ":" + diff();
const bestOf = (id) => { const b = ST().plan.best; return b && b[bestKey(id)] || 0; };
const diffName = () => t_((DIFFS.find((d) => d[0] === diff()) || DIFFS[1])[1]);
function diffHtml() {
  return '<div class="seg gm-diff" role="radiogroup" aria-label="' + esc(t_("Difficulty")) + '">' + DIFFS.map(([k, l]) => '<button type="button" role="radio" data-gm-diff="' + k + '" aria-checked="' + (diff() === k) + '">' + t_(l) + "</button>").join("") + "</div>";
}
// a second review button for the region chosen next to the games, when some of the due cards belong to it
// ---------- the study set: the regions a member works on now, finer than the paths (Champagne without Alsace and the
// Loire, Oregon and Washington without California, or only Napa Valley). The practice test, the drills and the review
// keep to it. Kept as tree keys or place ids in plan.focus, synced with the account like the rest of the study.
const setKeys = () => { const f = ST().plan.focus; return Array.isArray(f) ? f.filter((k) => O.tnode(k) || O.byId.has(k)) : []; };
let SET_MEMO = null;
function setOf(keys = setKeys()) {
  if (!keys.length) return null;
  const sig = keys.join("|");
  if (SET_MEMO && SET_MEMO.sig === sig) return SET_MEMO;
  const places = new Set(keys.concat(placesIn(keys).map((r) => r[1])));
  SET_MEMO = { sig, keys, places, has: (id) => !!id && (places.has(id) || (O.byId.has(id) ? O.pathOf(id) || [] : []).some((k) => keys.includes(k))) };
  return SET_MEMO;
}
// the places a lesson is about: its sections, its questions and its cards
function lessonPlaces(l) {
  if (!l._places) { l._places = new Set(); l.sections.forEach((s) => (s.places || []).forEach((id) => l._places.add(id))); l.questions.forEach((q) => q.place && l._places.add(q.place)); (l.cards || []).forEach((c) => c.place && l._places.add(c.place)); }
  return l._places;
}
const lessonIn = (l, S) => [...lessonPlaces(l)].some((id) => S.has(id));
function setPath() {
  const S = setOf(); if (!S) return null;
  const lessons = []; DATA.paths.forEach((P) => P.lessons.forEach((l) => { if (lessonIn(l, S)) lessons.push(l); }));
  return { id: "set", title: t_("My study set"), scope: S.keys, lessons };
}
function cardInSet(key, S) {
  const p = key.split(":");
  if (p[0] === "l" || p[0] === "f") { const l = DATA.byLesson.get(p[1]); return !!l && lessonIn(l, S); }
  if (p[0] === "g") return S.has(p.slice(2).join(":"));
  return false;
}
async function setReviewQs() {
  const S = setOf(); if (!S) return [];
  const keys = dueKeys().filter((k) => cardInSet(k, S)).slice(0, 20);
  return (await Promise.all(keys.map((k) => fromKey(k).catch(() => null)))).filter(Boolean);
}
// the box on the study page: what is in the set, and the way to change it
function setHtml() {
  const keys = setKeys();
  return '<div class="ss-box"><div><b>' + t_("My study set") + "</b><span>" + (keys.length ? keys.map((k) => esc(nameOf(k))).join(" · ") : t_("Choose the regions you are studying now. The test, the drills and the review keep to them.")) + "</span></div>" +
    '<button class="mini-btn" data-ss-open="1">' + (keys.length ? t_("Change") : t_("Choose regions")) + "</button></div>";
}
// the picker: every region of the paths, and inside each the areas with at least three places, two levels down
function setRowsHtml() {
  const on = new Set(setKeys()), cnt = (k) => { const n = O.tnode(k); return n ? n[4] || 0 : 0; };
  const row = (k, d) => {
    const n = cnt(k), kids = d < 2 ? (O.kidsOf(k) || []).filter((c) => cnt(c) >= 3).sort((a, b) => cnt(b) - cnt(a)).slice(0, 14) : [];
    return '<label class="ss-row" style="--d:' + d + '"><input type="checkbox" data-ss-key="' + esc(k) + '"' + (on.has(k) ? " checked" : "") + "><span>" + esc(nameOf(k)) + "</span>" + (n ? "<small>" + t_("{n} places", { n: O.fmtN(n) }) + "</small>" : "") + "</label>" + kids.map((c) => row(c, d + 1)).join("");
  };
  return DATA.paths.filter((p) => p.scope && p.scope.length).map((p) => '<div class="ss-group"><h4>' + esc(p.title) + "</h4>" + p.scope.map((k) => row(k, 0)).join("") + "</div>").join("");
}
function setView() {
  const n = setKeys().length;
  return '<div class="st-nav"><button class="mini-btn" data-ss-close="1">← ' + t_("Study") + "</button></div>" +
    '<h3 class="st-title">' + t_("My study set") + "</h3>" +
    '<p class="lead">' + t_("Tick the regions you are studying now. A region includes everything inside it. Add the next one when you get to it.") + "</p>" +
    '<div class="row"><button class="primary" data-ss-close="1">' + t_("Done") + "</button>" + (n ? '<button class="mini-btn" data-ss-clear="1">' + t_("Clear the set") + "</button>" : "") + "</div>" +
    '<div class="ss-list">' + setRowsHtml() + "</div>";
}
document.addEventListener("change", (e) => {
  const c = e.target.closest && e.target.closest("[data-ss-key]"); if (!c) return;
  const pl = ST().plan, k = c.dataset.ssKey, cur = setKeys().filter((x) => x !== k);
  pl.focus = c.checked ? cur.concat([k]) : cur;
  save();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-ss-open], [data-ss-close], [data-ss-clear], [data-ss-drill], [data-ss-map], [data-ss-review]");
  if (!b || !DATA) return;
  const d = b.dataset;
  if (d.ssOpen) { VIEW = Object.assign({}, VIEW, { set: true }); return O.renderDash(); }
  if (d.ssClose) { VIEW = Object.assign({}, VIEW, { set: false }); return O.renderDash(); }
  if (d.ssClear) { ST().plan.focus = []; save(); return O.renderDash(); }
  const P = setPath(); if (!P) return;
  const back = Object.assign({}, VIEW);
  if (d.ssReview) return begin(t_("Review") + ": " + t_("My study set"), setReviewQs, back);
  return begin(t_("My study set") + " · " + (d.ssMap ? t_("Map quiz") : t_("Region drill")), () => drillQs(P, d.ssMap ? MAP_KINDS : ALL_KINDS, SESSION, !d.ssMap && diff() === "hard"), back);
});
function regionReviewBtn() {
  const p = ST().plan.gscope ? gameScope() : null, n = p && DATA ? dueIn(p.id).length : 0;
  return n ? '<button class="mini-btn" data-st="review" data-st-path="' + esc(p.id) + '">' + t_("Only {region}: {n}", { region: esc(p.title), n }) + "</button>" : "";
}
function gamesHtml(p, compact) {
  const ps = gamePaths(), cur = p || gameScope();
  return (compact ? '<div class="gm-head compact">' + diffHtml() + "</div>" : '<div class="gm-head"><h3>' + t_("Games") + '</h3><div class="gm-ctl">' + diffHtml() + '<label>' + t_("Region") + ' <select id="gm-scope">' +
      ps.map((x) => '<option value="' + esc(x.id) + '"' + (cur && x.id === cur.id ? " selected" : "") + ">" + esc(x.title) + "</option>").join("") + "</select></label></div></div>") +
    '<div class="gm-grid' + (compact ? " compact" : "") + '">' + GAMES.map((g) => {
      const b = bestOf(g.id);
      return '<button class="gm" data-gm="' + g.id + '" data-gm-path="' + esc(cur ? cur.id : "") + '"><b>' + t_(g.title) + "</b>" + (compact ? "" : "<small>" + t_(g.sub) + "</small>") +
        (b ? '<span class="gm-best">' + t_("Best: {n}", { n: O.fmtN(b) }) + "</span>" : "") + "</button>";
    }).join("") + "</div>";
}

// ---------- preview: the study plan, practice tests, levels and progress on the map
const TEST_N = 20, TEST_MIN = 15;
// The exams come from web/data/certifications.json, the same file as the public page /certifications
// (web/build_certifications.py): every awarding body, its levels, the exam as the body publishes it, the source and the
// date it was checked. A level can have chapters (the Court of Master Sommeliers: Europe and the Americas).
// test: the practice test for that exam, n questions in min minutes; own: the time is ours; why: what differs from the real paper.
const EXAM_OTHER = [["other", N_("Another exam")], ["none", N_("No exam, I study for myself")]];
let CERTS = null, certsLoading = null;
function certs() {
  if (CERTS || certsLoading) return CERTS;
  certsLoading = fetch("/data/certifications.json").then((r) => r.json()).then((d) => {
    const by = new Map();
    d.bodies.forEach((b) => b.levels.forEach((l) => by.set(l.id, { body: b, level: l })));
    CERTS = { d, by };
    if (O.tab === "study") O.renderDash();
  }).catch(() => { certsLoading = null; });
  return null;
}
const chapter = (pl) => (pl.chapter === "am" ? "am" : "eu");
// the exam as chosen: its level, with the chapter's own rows, test and sources where it has chapters
// a member can prepare for several exams: plan.exams holds them all, plan.act the one shown; plan.exam, .date and
// .chapter mirror the one shown, so the practice test and the exam card read it as before
function examsOf(pl) {
  if (!Array.isArray(pl.exams)) pl.exams = pl.exam || pl.date ? [{ exam: pl.exam, date: pl.date, chapter: pl.chapter }] : [];
  return pl.exams;
}
function syncExam(pl) {
  const ex = examsOf(pl);
  pl.act = ex.length ? Math.min(Math.max(0, pl.act | 0), ex.length - 1) : 0;
  const e = ex[pl.act] || {};
  pl.exam = e.exam || undefined; pl.date = e.date || undefined; pl.chapter = e.chapter || undefined;
}
function examName(id) {
  const c = certs(), e = c && c.by.get(id);
  if (e) { const sh = e.body.short || e.body.name; return e.level.name.indexOf(sh) === 0 ? e.level.name : sh + " · " + e.level.name; }
  const o = EXAM_OTHER.find((x) => x[0] === id);
  return o ? t_(o[1]) : t_("New exam");
}
const daysTo = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? Math.round((new Date(date + "T00:00:00") - new Date(dayStr() + "T00:00:00")) / 864e5) : null;
function examsHtml(pl) {
  const ex = examsOf(pl);
  return '<div class="sd-exams">' + ex.map((e, i) => {
    const d = daysTo(e.date);
    return '<button type="button" class="sd-chip' + (i === pl.act ? " on" : "") + '" data-ex="' + i + '">' + esc(examName(e.exam)) +
      (d == null ? "" : "<small>" + (d < 0 ? t_("done") : d === 1 ? t_("1 day") : t_("{n} days", { n: d })) + "</small>") + "</button>";
  }).join("") + '<button type="button" class="sd-chip add" data-ex-add>+ ' + t_("Add an exam") + "</button>" +
    (ex.length > 1 ? '<button type="button" class="sd-chip del" data-ex-del>' + t_("Remove this exam") + "</button>" : "") + "</div>";
}
function examOf(pl) {
  const c = certs(), e = c && c.by.get(pl.exam);
  if (!e) return null;
  const l = e.level, ch = l.chapters ? (l.chapters[chapter(pl)] || Object.values(l.chapters)[0]) : l;
  return { body: e.body, level: l, rows: ch.rows, test: ch.test, src: ch.src, chapters: !!l.chapters };
}
function examOptions(pl) {
  const c = certs(), opt = (v, l) => '<option value="' + esc(v) + '"' + (pl.exam === v ? " selected" : "") + ">" + esc(l) + "</option>";
  const groups = c ? c.d.bodies.map((b) => '<optgroup label="' + esc(b.name) + '">' + b.levels.map((l) => opt(l.id, l.name)).join("") + "</optgroup>").join("") : "";
  return groups + '<optgroup label="' + esc(t_("Other")) + '">' + EXAM_OTHER.map(([v, l]) => opt(v, t_(l))).join("") + "</optgroup>";
}
// the practice test of the chosen exam: the exam's own size and time where its theory is a written paper we can copy
function testCfg() {
  const f = examOf(ST().plan);
  return f && f.test ? f.test : { n: TEST_N, min: TEST_MIN };
}
function examCard(pl) {
  const f = examOf(pl);
  if (!f) return "";
  const t = f.test, ch = chapter(pl), when = CERTS.d.checked;
  const oral = /^Oral/.test((f.rows.find((r) => r[0] === "Theory") || [])[1] || "");
  return '<div class="sd-fmt"><div class="sd-lh"><b>' + t_("The exam") + "</b>" +
    (f.chapters ? '<label>' + t_("Chapter") + '<select id="sd-chap"><option value="eu"' + (ch === "eu" ? " selected" : "") + ">" + t_("Europe, Asia, Africa and Oceania") +
      '</option><option value="am"' + (ch === "am" ? " selected" : "") + ">" + t_("Americas") + "</option></select></label>" : "") + "</div>" +
    "<dl>" + f.rows.map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") + "</dl>" +
    '<p class="note">' + (t ? t_("Your practice test: {n} questions in {m} minutes.", { n: t.n, m: t.min }) + " " +
        (t.own ? "" : t_("The size and time of the real paper.") + " ") + (t.why ? esc(t.why) : "")
      : oral ? t_("The real theory exam is oral, so your practice test stays at {n} questions in {m} minutes.", { n: TEST_N, m: TEST_MIN })
      : t_("We cannot copy the theory paper of this exam, so your practice test stays at {n} questions in {m} minutes.", { n: TEST_N, m: TEST_MIN })) + "</p>" +
    '<p class="note">' + t_("The atlas trains the theory: regions, appellations, grapes and rules. Tasting and service you practise with wine and people.") + " " +
    t_("From {source}, checked on {date}. Formats change: confirm before you book.", { source: f.src.map(([u, l]) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l) + "</a>").join(", "),
      date: new Date(when + "T12:00:00").toLocaleDateString(O.LOCALE, { day: "numeric", month: "long", year: "numeric" }) }) +
    ' <a href="/certifications#' + esc(f.level.id) + '" target="_blank" rel="noopener">' + t_("Compare all certifications") + " →</a></p></div>";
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
  if (p[0] === "l" || p[0] === "f") { const l = DATA.byLesson.get(p[1]); pid = l ? l.path.id : null; }
  else if (p[0] === "u") pid = DATA.byPath.has(p[1]) ? p[1] : null;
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
// two questions that ask the same thing in other words: the same right answer among the same options
const sigQ = (q) => q.options && q.answer != null && !q.two ? q.options.map(plain).sort().join("|") + "=" + plain(q.options[q.answer]) : q.key;
async function testQs(N = TEST_N) {
  await loadData();
  const cards = ST().cards, now = Date.now(), S = setOf();
  // never seen first, then missed or due, then the ones known; among equals the one answered longest ago
  const rankOf = (q) => { const c = cards[q.key]; return !c ? 0 : c.due <= now || c.b <= 1 ? 1 : 2; };
  // one question from a lesson at a time, the lessons seen least first: test after test goes through the whole programme
  const lessons = [];
  DATA.paths.forEach((P) => P.lessons.forEach((l) => {
    // with a study set: only its lessons, and no question about a place outside it; from the general paths
    // (foundations, winemaking) only the questions about a place of the set
    if (S && !lessonIn(l, S)) return;
    const regional = P.scope && P.scope.length;
    const qs = shuffle(l.questions.filter((q) => !S || (q.place ? S.has(q.place) : regional)).map((q) => lessonQ(l, q))).sort((a, b) => rankOf(a) - rankOf(b) || ((cards[a.key] || {}).last || 0) - ((cards[b.key] || {}).last || 0));
    if (qs.length) lessons.push({ pid: P.id, qs, seen: qs.filter((q) => cards[q.key]).length / qs.length });
  }));
  shuffle(lessons).sort((a, b) => a.seen - b.seen);
  const want = Math.round(N * 0.7), cap = Math.ceil(want / Math.max(1, DATA.paths.length)) + 1;
  const out = [], sigs = new Set(), keys = new Set(), perPath = new Map();
  const take = (q) => { const s = sigQ(q); if (keys.has(q.key) || sigs.has(s)) return false; keys.add(q.key); sigs.add(s); out.push(q); return true; };
  for (let round = 0; out.length < want && round < 8; round++) {
    for (const L of lessons) {
      if (out.length >= want) break;
      if (!round && (perPath.get(L.pid) || 0) >= cap) continue;
      while (L.qs.length) { if (take(L.qs.shift())) { perPath.set(L.pid, (perPath.get(L.pid) || 0) + 1); break; } }
    }
  }
  // the rest from the atlas data of two paths, without the questions answered by a click on the map
  const kinds = ALL_KINDS.filter((k) => k !== "find");
  const extra = Math.ceil(N * 0.15);
  // with a study set the atlas questions come from the set, and they fill the test when the set has few lessons
  if (S) { try { for (const q of await drillQs(setPath(), kinds, N + 6)) { if (out.length >= N) break; take(q); } } catch (e) {} }
  else for (const P of shuffle(DATA.paths.filter((x) => x.scope && x.scope.length)).slice(0, 2)) {
    try { let n = 0; for (const q of await drillQs(P, kinds, extra + 2)) { if (n < extra && take(q)) n++; } } catch (e) {}
  }
  return shuffle(out).slice(0, N);
}
// every place with at least one card: 2 when all its cards are in box 3 or higher, 1 otherwise
function progressPlaces() {
  const by = new Map();
  const add = (id, b) => { if (!id || !O.byId.has(id)) return; const a = by.get(id) || []; a.push(b || 0); by.set(id, a); };
  for (const [key, c] of Object.entries(ST().cards)) {
    const p = key.split(":");
    if (p[0] === "g") add(p.slice(2).join(":"), c.b);
    else if (p[0] === "l") { const l = DATA && DATA.byLesson.get(p[1]); const q = l && l.questions.find((x) => x.id === p.slice(2).join(":")); if (q && q.place) add(q.place, c.b); }
    else if (p[0] === "f") { const l = DATA && DATA.byLesson.get(p[1]); const fc = l && (l.cards || [])[+p[2]]; if (fc && fc.place) add(fc.place, c.b); }
    else if (p[0] === "u") { const uc = spaceGet(p[1]).cards.find((x) => x.id === p.slice(2).join(":")); if (uc && uc.place) add(uc.place, c.b); }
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
  if (planOpen()) return '<section class="sd sd-soon"><div class="sd-lh"><b>' + t_("Study dashboard") + '</b><span class="xsoon on">Premium</span></div>' +
    (!member() && O.plan.phase === "launch"
      ? joinHtml(t_("Open until {day}", { day: O.planDay(O.plan.launch_until) }), t_("Your exam and its date, a plan for each day, timed practice tests, levels and your progress coloured on the map.") + " " + t_("All you need is an account."), "study_dash")
      : premiumHtml(t_("Learn it, remember it, be ready for your exam."), t_("Your exam and its date, a plan for each day, timed practice tests, levels and your progress coloured on the map."), "study")) + "</section>";
  if (O.NATIVE) return "";   // Apple sends back apps that announce what is not there yet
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
  const s = ST(), pl = s.plan; syncExam(pl);
  const cfg = testCfg(), due = dueKeys().length, weak = weakPath(), tests = Array.isArray(pl.tests) ? pl.tests : [], last = tests[tests.length - 1];
  const mine = pl.gscope ? gamePaths().find((p) => p.id === pl.gscope) : null, S = setOf(), sdue = S ? dueKeys().filter((k) => cardInSet(k, S)).length : 0;
  const days = /^\d{4}-\d{2}-\d{2}$/.test(pl.date || "") ? Math.round((new Date(pl.date + "T00:00:00") - new Date(dayStr() + "T00:00:00")) / 864e5) : null;
  const step = (n, title, sub, btn) => '<li><span class="sd-n">' + n + '</span><div><b>' + title + "</b><small>" + sub + "</small></div><span class=\"sd-btns\">" + btn + "</span></li>";
  return '<section class="sd">' + (O.invited ? feedbackRow() : "") + (O.plan && O.plan.why === "launch" ? '<p class="note">' + t_("Premium is open for you until {day}.", { day: O.planDay(O.plan.until) }) + ' <a href="/premium?from=dash">' + t_("See Premium") + "</a></p>" : "") + (examsOf(pl).length ? examsHtml(pl) : "") + '<div class="sd-exam">' +
    '<label>' + t_("I am preparing for") + '<select id="sd-exam"><option value="">' + t_("Choose…") + "</option>" + examOptions(pl) + "</select></label>" +
    '<label>' + t_("Exam date") + '<input type="date" id="sd-date" value="' + esc(pl.date || "") + '"></label>' +
    '<div class="sd-count"><b>' + (days == null ? "–" : Math.max(0, days)) + "</b><span>" + (days == null ? t_("add your exam date") : days < 0 ? t_("the exam date has passed") : days === 1 ? t_("day to your exam") : t_("days to your exam")) + "</span></div></div>" +
    examCard(pl) + levelHtml() + setHtml() +
    "<h3>" + t_("Today, about 20 minutes") + '</h3><ol class="sd-steps">' +
    step(1, t_("Review the cards that are due"), due ? t_("{n} cards are waiting.", { n: due }) : t_("Nothing is due. A region drill makes new cards."),
      '<button class="primary" data-st="review"' + (due ? "" : " disabled") + ">" + t_("Start review") + "</button>" +
      (S ? (sdue ? '<button class="mini-btn" data-ss-review="1">' + t_("Only my study set: {n}", { n: sdue }) + "</button>" : "") : regionReviewBtn())) +
    // the study set first, then the region chosen next to the games, then the weak spot worked out from the scores
    (S ? step(2, t_("Work on your study set"), esc(S.keys.map(nameOf).join(" · ")),
      '<button class="mini-btn" data-ss-drill="1">' + t_("Region drill") + '</button><button class="mini-btn" data-ss-map="1">' + t_("Map quiz") + "</button>")
    : mine ? step(2, t_("Work on your region: {name}", { name: esc(mine.title) }), t_("The region you chose next to the games."),
      '<button class="mini-btn" data-st-drill="' + esc(mine.id) + '">' + t_("Region drill") + "</button>")
    : weak ? step(2, t_("Work on your weak spot: {name}", { name: esc(weak.path.title) }), weak.started ? t_("This path has your lowest scores.") : t_("You have not started this path yet."),
      '<button class="mini-btn" data-st-drill="' + esc(weak.path.id) + '">' + t_("Region drill") + "</button>") : "") +
    step(S || mine || weak ? 3 : 2, t_("Take a practice test"), (S ? t_("Only your study set.") + " " : "") + (last ? t_("Last result: {right} of {n} on {date}.", { right: last.right, n: last.n, date: esc(last.d) }) : t_("{n} questions in {m} minutes.", { n: cfg.n, m: cfg.min })),
      '<button class="mini-btn" data-st="test">' + t_("Start the test") + "</button>") +
    '</ol><div class="row"><button class="mini-btn" data-st="progress">' + t_("Show my progress on the map") + "</button></div>" +
    (planOpen() ? "" : '<p class="note">' + t_("Private preview: you see this because the atlas team invited you. Please do not share screenshots yet.") + "</p>") + "</section>";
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
  if (VIEW.set) return setView();
  const pay = VIEW.pay && leftToday() <= 0 ? paywallHtml() : "";
  if (VIEW.lesson && DATA.byLesson.has(VIEW.lesson)) return pay + lessonView(DATA.byLesson.get(VIEW.lesson));
  if (VIEW.path && DATA.byPath.has(VIEW.path)) return pay + pathView(DATA.byPath.get(VIEW.path));
  return hub();
}
function statusLine() {
  const s = ST().stats, acc = s.answered ? Math.round(100 * s.right / s.answered) : null, st = streak();
  return '<div class="st-stats">' +
    '<div class="tile"><b>' + O.fmtN(s.answered) + "</b><span>" + t_("questions answered") + "</span></div>" +
    '<div class="tile"><b>' + (acc == null ? "–" : acc + " %") + "</b><span>" + t_("right") + "</span></div>" +
    '<div class="tile"><b>' + st + "</b><span>" + (st === 1 ? t_("day in a row") : t_("days in a row")) + "</span></div>" +
    '<div class="tile"><b>' + (unlimited() ? "∞" : leftToday()) + "</b><span>" + (unlimited() ? t_("questions today, no limit") : t_("questions left today")) + "</span></div></div>";
}
// the regions first: each opens its study space. A compact card with how far the member is.
function regionsHtml() {
  return '<div class="st-head2"><h3>' + t_("Your regions") + '</h3><span class="note">' + t_("Open a region for its study space: the checklist of every place, your notes, your own flashcards, your sources and the map.") + "</span></div>" +
    '<div class="st-regions">' + DATA.paths.map((p) => {
      const done = p.lessons.filter((l) => ST().done[l.id]).length;
      const recs = p.scope && p.scope.length ? regionPlaces(p) : [], sp = spaceGet(p.id), kn = recs.filter((r) => statusOf(sp, r[1]) === 2).length;
      const pct = recs.length ? Math.round(100 * kn / recs.length) : Math.round(100 * done / p.lessons.length);
      const extra = sp.cards.length + sp.src.length + regionNotes(p).length;
      return '<button class="st-region" data-st-path="' + esc(p.id) + '"><span class="rs-ring sm" style="--p:' + pct + '"><b>' + pct + "%</b></span><span><b>" + esc(p.title) + "</b><small>" +
        (recs.length ? t_("{k} of {n} places known", { k: kn, n: recs.length }) + " · " : "") + t_("{r} of {n} lessons", { r: done, n: p.lessons.length }) + (extra ? " · " + t_("{n} of your own", { n: extra }) : "") + "</small></span><i>→</i></button>";
    }).join("") + "</div>";
}
function hub() {
  const due = dueKeys().length, cards = Object.keys(ST().cards).length;
  return '<p class="lead">' + t_("Learn the wine regions of the world on the map. Read a lesson, then test yourself: where a place is, its grapes, its rank, its neighbours. What you miss comes back until you know it.") + "</p>" +
    (VIEW.pay && leftToday() <= 0 ? paywallHtml() : "") + dailyHtml() + regionsHtml() + gamesHtml(null, false) + (preview() ? todayHtml() : soonHtml()) + statusLine() +
    (preview() || planOpen() ? "" : '<div class="st-review"><div><b>' + t_("Review") + "</b><span>" + (cards ? t_("{n} cards due today, out of {all}", { n: due, all: cards }) : t_("Every question you answer becomes a card here.")) + "</span></div>" +
    '<button class="primary" data-st="review"' + (due ? "" : " disabled") + ">" + t_("Start review") + "</button></div>") +
    dataHtml() +
    '<p class="note">' + t_("Lessons are written by the atlas editors and checked against the official rules. Drills are built from the atlas data.") + "</p>" +
    '<p class="note">' + t_("The levels are our own. As a guide, Intermediate suits students between WSET Level 2 and 3, Advanced suits Level 3 to Diploma. Open Wine Atlas is independent and is not affiliated with or endorsed by WSET, the Court of Master Sommeliers or the Institute of Masters of Wine.") + "</p>";
}
// ---------- the study space of a region: one place for everything a student needs on a region.
// Learn (lessons, drills, games, flashcards), Places (a checklist of every appellation and cru, favourites from the
// saved places), Notes (the Notebook notes of the region), My cards (the member's own flashcards, in the same
// review), Sources (what the member read). Private to the member; kept in MY.study.spaces and MY.notes, synced
// with the account like the rest of the study.
const RS_TABS = [["learn", N_("Learn")], ["places", N_("Places")], ["notes", N_("Notes")], ["cards", N_("My cards")], ["sources", N_("Sources")]];
const ST_LABEL = [N_("Not started"), N_("Studying"), N_("Known")];
function spaceOf(pid) { const s = ST(); s.spaces = s.spaces && typeof s.spaces === "object" ? s.spaces : {}; return s.spaces[pid] || (s.spaces[pid] = { st: {}, cards: [], src: [] }); }
const spaceGet = (pid) => { const s = ST().spaces; const x = s && s[pid]; return x ? { st: x.st || {}, cards: x.cards || [], src: x.src || [] } : { st: {}, cards: [], src: [] }; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// the places of a region worth a line in the checklist: appellations, subzones and crus (not every single vineyard)
function regionPlaces(p) {
  if (!p._places) p._places = placesIn(p.scope || []).filter((r) => weightOf(r) >= 1.5 && O.byId.has(r[1]));
  return p._places;
}
function inRegion(p, id) { const ch = O.byId.has(id) ? O.pathOf(id) || [] : []; return (p.scope || []).some((k) => ch.includes(k)); }
const regionNotes = (p) => MY.notes.filter((n) => n.folder === p.title || (n.tags || []).includes(p.id) || (n.placeId && inRegion(p, n.placeId)))
  .sort((a, b) => String(b.up || b.at).localeCompare(String(a.up || a.at)));
// what the review boxes say: 2 = known (every card of the place in box 3 or higher), 1 = learning
let KNOWN = null;
function knownMap() { if (!KNOWN) KNOWN = progressPlaces(); return KNOWN; }
// a place's status: what the member set, or else what the review says
const statusOf = (sp, id) => sp.st[id] != null ? sp.st[id] : (knownMap().get(id) || 0);
let RS = { filter: "all", note: null, card: null, del: null, open: {} };

function spaceHead(p) {
  const recs = regionPlaces(p), sp = spaceGet(p.id);
  const known = recs.filter((r) => statusOf(sp, r[1]) === 2).length, studying = recs.filter((r) => statusOf(sp, r[1]) === 1).length;
  const read = p.lessons.filter((l) => ST().done[l.id]).length, tab = VIEW.tab || "learn", scope = p.scope && p.scope.length;
  const pct = recs.length ? Math.round(100 * (known + studying / 2) / recs.length) : 0;
  return '<div class="st-nav"><button class="mini-btn" data-st="hub">← ' + t_("All paths") + "</button></div>" +
    '<div class="rs-head"><div><h3 class="st-title">' + esc(p.title) + "</h3>" +
    '<p class="rs-sum">' + (scope ? t_("{k} of {n} places known", { k: known, n: recs.length }) + " · " + t_("{s} studying", { s: studying }) + " · " : "") +
      t_("{r} of {n} lessons read", { r: read, n: p.lessons.length }) + "</p></div>" +
    (scope ? '<div class="rs-ring" style="--p:' + pct + '"><b>' + pct + "%</b></div>" : "") + "</div>" +
    '<div class="row rs-maps">' + (scope ? '<button class="mini-btn" data-rs-map="' + esc(p.id) + '">' + t_("Open the map of this region") + '</button><button class="mini-btn" data-rs-png="' + esc(p.id) + '">' + t_("Save the map as an image") + "</button>" : "") +
      (!premium() ? "" : '<span class="rs-sep"></span><button class="mini-btn" data-rs-print>' + t_("Print or save as PDF") + '</button><button class="mini-btn" data-rs-md>' + t_("Download as text") + '</button><button class="mini-btn" data-rs-anki>' + t_("Flashcards for Anki") + '</button><button class="q" data-rs-ankihelp aria-expanded="false" aria-label="' + esc(t_("How to add the cards to Anki")) + '">?</button>') + "</div>" +
    '<p class="note rs-ankihelp" hidden>' + t_("In Anki on a computer: File › Import, choose the downloaded file and press Import. Front, back and tags are set by the file. The cards then sync to the Anki app on your phone.") + "</p>" +
    '<nav class="rs-tabs" role="tablist">' + RS_TABS.filter(([k]) => scope || k === "learn" || k === "notes" || k === "cards" || k === "sources").map(([k, l]) => {
      const n = k === "notes" ? regionNotes(p).length : k === "cards" ? sp.cards.length : k === "sources" ? sp.src.length : k === "places" ? recs.length : 0;
      return '<button role="tab" aria-selected="' + (tab === k) + '" data-rs-tab="' + k + '">' + t_(l) + (n ? " <small>" + n + "</small>" : "") + "</button>";
    }).join("") + "</nav>";
}
function pathView(p) {
  const tab = VIEW.tab || "learn";
  const body = !premium() && tab === "places" ? lockHtml(t_("The checklist shows every place of the region, and what you know of it."))
    : !premium() && tab === "cards" ? lockHtml(t_("Write your own flashcards. They come back in your review with the others."))
    : !premium() && tab === "sources" ? lockHtml(t_("Keep what you read for this region, so you find it again before the exam."))
    : tab === "places" ? placesTab(p) : tab === "notes" ? notesTab(p) : tab === "cards" ? cardsTab(p) : tab === "sources" ? sourcesTab(p) : learnTab(p);
  return '<div class="rs">' + spaceHead(p) + '<div class="rs-body">' + body + "</div></div>";
}
function learnTab(p) {
  const scope = p.scope && p.scope.length, fcN = p.lessons.filter(lessonFree).reduce((n, l) => n + (l.cards || []).length, 0);
  return '<p class="lead">' + esc(p.summary) + "</p>" +
    (scope ? '<div class="st-drills"><button class="primary" data-st-drill="' + esc(p.id) + '">' + t_("Region drill") + '</button><button class="mini-btn" data-st-map="' + esc(p.id) + '">' + t_("Map quiz") + "</button>" +
      '<span class="note">' + t_("Ten questions built from the atlas data of this path.") + "</span></div>" : "") +
    (fcN ? '<div class="st-drills"><button class="mini-btn" data-st-fc="' + esc(p.id) + '">' + t_("Flashcards · {n}", { n: fcN }) + "</button></div>" : "") +
    (scope ? gamesHtml(p, true) : "") +
    '<ol class="st-lessons">' + p.lessons.map((l) => {
      const lock = !lessonFree(l), done = ST().done[l.id];
      return '<li><button data-st-lesson="' + esc(l.id) + '"' + (done ? ' class="done"' : "") + "><span>" + esc(l.title) + "</span><small>" +
        (done ? "✓ " + t_("done") : t_("{n} min", { n: l.minutes || 5 })) + " · " + t_("{n} questions", { n: l.questions.length }) + (lock ? " · " + t_("account needed") : "") + "</small></button></li>";
    }).join("") + "</ol>";
}
function placesTab(p) {
  const recs = regionPlaces(p), sp = spaceGet(p.id), f = RS.filter;
  if (!p._det) { p._det = true; detailsFor(recs).catch(() => {}); }
  const keep = (r) => { const s = statusOf(sp, r[1]); return f === "all" || (f === "todo" && s === 0) || (f === "studying" && s === 1) || (f === "known" && s === 2) || (f === "fav" && MY.saved[r[1]]); };
  const groups = new Map();
  recs.forEach((r) => { if (!keep(r)) return; const pk = parentKey(r[1]) || ""; (groups.get(pk) || groups.set(pk, []).get(pk)).push(r); });
  const cnt = (k) => recs.filter((r) => { const s = statusOf(sp, r[1]); return k === "todo" ? s === 0 : k === "studying" ? s === 1 : k === "known" ? s === 2 : !!MY.saved[r[1]]; }).length;
  const noteN = new Map(); MY.notes.forEach((n) => { if (n.placeId) noteN.set(n.placeId, (noteN.get(n.placeId) || 0) + 1); });
  const row = (r) => {
    const s = statusOf(sp, r[1]), auto = sp.st[r[1]] == null && s > 0;
    return '<div class="rs-row"><button class="rs-st s' + s + '" data-rs-st="' + esc(r[1]) + '" title="' + esc(t_(ST_LABEL[s])) + (auto ? " · " + esc(t_("from your review")) : "") + '" aria-label="' + esc(t_(ST_LABEL[s])) + '"><i></i></button>' +
      '<span class="rs-n"><b>' + esc(nm(r)) + "</b><small>" + esc(O.kindOf({ rank: r[4], level: r[3], country: r[2] }) || "") + (noteN.get(r[1]) ? " · " + (noteN.get(r[1]) === 1 ? t_("1 note") : t_("{n} notes", { n: noteN.get(r[1]) })) : "") + "</small></span>" +
      '<button class="rs-fav' + (MY.saved[r[1]] ? " on" : "") + '" data-rs-fav="' + esc(r[1]) + '" aria-label="' + esc(t_("Favourite")) + '" title="' + esc(t_("Favourite")) + '">★</button>' +
      '<button class="mini-btn" data-rs-note="' + esc(r[1]) + '">' + t_("Note") + '</button><button class="mini-btn" data-go="' + esc(r[1]) + '">' + t_("Map") + "</button></div>";
  };
  return '<p class="note">' + t_("Tick off the places as you study them. The circle cycles: not started, studying, known. What you answer right in the review marks a place on its own.") + "</p>" +
    '<div class="seg rs-filter" role="radiogroup">' + [["all", N_("All")], ["todo", N_("To study")], ["studying", N_("Studying")], ["known", N_("Known")], ["fav", N_("Favourites")]].map(([k, l]) =>
      '<button type="button" role="radio" aria-checked="' + (f === k) + '" data-rs-filter="' + k + '">' + t_(l) + (k === "all" ? "" : " <small>" + cnt(k) + "</small>") + "</button>").join("") + "</div>" +
    ([...groups.keys()].length ? [...groups.entries()].map(([pk, rs]) => {
      const open = RS.open[pk] !== false;
      return '<details class="rs-group"' + (open ? " open" : "") + ' data-rs-grp="' + esc(pk) + '"><summary>' + esc(pk ? nameOf(pk) : p.title) + " <small>" + rs.length + "</small></summary>" + rs.map(row).join("") + "</details>";
    }).join("") : '<p class="note">' + t_("Nothing here yet.") + "</p>");
}
function placeSelect(p, id, cur) {
  return '<select id="' + id + '"><option value="">' + t_("No place") + "</option>" + regionPlaces(p).map((r) => '<option value="' + esc(r[1]) + '"' + (r[1] === cur ? " selected" : "") + ">" + esc(nm(r)) + "</option>").join("") + "</select>";
}
const fmtDay = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString(O.LOCALE, { day: "numeric", month: "short", year: "numeric" }); };
function notesTab(p) {
  const list = regionNotes(p), cur = RS.note && RS.note !== "new" ? MY.notes.find((n) => n.id === RS.note) : null;
  const n = cur || { title: "", body: "", placeId: RS.notePlace || "" };
  return '<div class="rs-split"><div class="rs-list">' +
    '<button class="primary" data-rs-newnote>' + t_("New note") + "</button>" +
    (list.length ? list.map((x) => '<button class="rs-item' + (x.id === RS.note ? " on" : "") + '" data-rs-opennote="' + esc(x.id) + '"><b>' + esc(x.title || t_("Untitled")) + "</b><small>" +
      (x.place ? esc(x.place) + " · " : "") + esc(fmtDay(x.up || x.at)) + "</small><span>" + esc((x.body || "").slice(0, 110)) + "</span></button>").join("")
      : '<p class="note">' + t_("Your notes on this region come here: what you read, what to remember, what to taste. Pin a note to a place and it shows in the checklist.") + "</p>") + "</div>" +
    '<form class="rs-form" id="rs-note-form" autocomplete="off">' +
    '<label>' + t_("Title") + '<input id="rs-nt" maxlength="140" value="' + esc(n.title || "") + '" placeholder="' + esc(t_("Côte de Nuits: the grands crus from north to south")) + '"></label>' +
    '<label>' + t_("Place (optional)") + placeSelect(p, "rs-np", n.placeId) + "</label>" +
    '<label>' + t_("Note") + '<textarea id="rs-nb" maxlength="20000" rows="12" placeholder="' + esc(t_("Write as you study. Soils, exposures, rules, producers, what you want to taste.")) + '">' + esc(n.body || "") + "</textarea></label>" +
    '<div class="row"><button class="primary" type="submit">' + t_("Save note") + "</button>" +
    (cur ? '<button class="mini-btn" type="button" data-rs-printnote="' + esc(cur.id) + '">' + t_("Print") + "</button>" : "") +
    (cur ? '<button class="mini-btn warn" type="button" data-rs-delnote="' + esc(cur.id) + '">' + (RS.del === cur.id ? t_("Click again to delete") : t_("Delete")) + "</button>" : "") +
    '<span class="note">' + t_("Also in your Notebook.") + "</span></div></form></div>";
}
function cardsTab(p) {
  const sp = spaceGet(p.id), cur = RS.card ? sp.cards.find((c) => c.id === RS.card) : null, c = cur || { f: "", b: "", place: "" };
  return '<div class="rs-split"><div class="rs-list">' +
    (sp.cards.length ? '<button class="primary" data-rs-study="' + esc(p.id) + '">' + t_("Study my cards · {n}", { n: sp.cards.length }) + "</button>" +
      sp.cards.map((x) => '<button class="rs-item' + (x.id === RS.card ? " on" : "") + '" data-rs-opencard="' + esc(x.id) + '"><b>' + esc(x.f) + "</b><span>" + esc(x.b.slice(0, 110)) + "</span></button>").join("")
      : '<p class="note">' + t_("Write your own flashcards: a question or a name on the front, the answer on the back. They come back in your review with the others.") + "</p>") + "</div>" +
    '<form class="rs-form" id="rs-card-form" autocomplete="off">' +
    '<label>' + t_("Front") + '<input id="rs-cf" maxlength="200" value="' + esc(c.f) + '" placeholder="' + esc(t_("Which grand cru lies above Montrachet?")) + '"></label>' +
    '<label>' + t_("Back") + '<textarea id="rs-cb" maxlength="1000" rows="5" placeholder="' + esc(t_("Chevalier-Montrachet, on the upper slope, with thinner, stonier soil.")) + '">' + esc(c.b) + "</textarea></label>" +
    '<label>' + t_("Place (optional)") + placeSelect(p, "rs-cp", c.place) + "</label>" +
    '<div class="row"><button class="primary" type="submit">' + (cur ? t_("Save card") : t_("Add card")) + "</button>" +
    (cur ? '<button class="mini-btn" type="button" data-rs-newcard>' + t_("New card") + '</button><button class="mini-btn warn" type="button" data-rs-delcard="' + esc(cur.id) + '">' + (RS.del === cur.id ? t_("Click again to delete") : t_("Delete")) + "</button>" : "") + "</div></form></div>";
}
function sourcesTab(p) {
  const sp = spaceGet(p.id);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  return '<p class="note">' + t_("Keep what you read for this region: books, specifications, articles, videos. With the page or the minute, so you find it again before the exam.") + "</p>" +
    '<form class="rs-form rs-src-form" id="rs-src-form" autocomplete="off">' +
    '<label>' + t_("Title") + '<input id="rs-st" maxlength="200" placeholder="' + esc(t_("Cahier des charges, AOC Chablis grand cru")) + '"></label>' +
    '<label>' + t_("Link (optional)") + '<input id="rs-su" maxlength="500" type="url" placeholder="https://"></label>' +
    '<label>' + t_("What it covers (optional)") + '<input id="rs-sn" maxlength="300" placeholder="' + esc(t_("The seven climats, yields, p. 4")) + '"></label>' +
    '<div class="row"><button class="primary" type="submit">' + t_("Add source") + "</button></div></form>" +
    (sp.src.length ? '<ul class="rs-src">' + sp.src.map((s) => "<li><div>" + (s.u ? '<a href="' + esc(s.u) + '" target="_blank" rel="noopener nofollow">' + esc(s.t || s.u) + "</a>" : "<b>" + esc(s.t) + "</b>") +
      "<small>" + (s.u ? esc(host(s.u)) + " · " : "") + esc(fmtDay(s.at)) + "</small>" + (s.n ? "<p>" + esc(s.n) + "</p>" : "") + '</div><button class="mini-btn warn" data-rs-delsrc="' + esc(s.id) + '">' + (RS.del === s.id ? t_("Click again to delete") : t_("Delete")) + "</button></li>").join("") + "</ul>" : "");
}
// own cards as review questions: "u:<path>:<card>"
const userQ = (pid, c) => ({ key: "u:" + pid + ":" + c.id, kind: "flash", q: c.f, back: c.b, place: c.place && O.byId.has(c.place) ? c.place : null, from: t_("My cards") });
function userDeck(pid) {
  const now = Date.now(), cards = ST().cards, all = spaceGet(pid).cards.map((c) => userQ(pid, c));
  const due = [], fresh = [], rest = [];
  shuffle(all).forEach((q) => { const c = cards[q.key]; (!c ? fresh : c.due <= now ? due : rest).push(q); });
  const out = due.concat(fresh); return (out.length ? out : rest).slice(0, 30);
}
// the region map as an image, for a printout or a study sheet
function downloadMap(p) {
  const n = O.tnode((p.scope || [])[0]), b = n && n[2];
  if (!b || !O.mapImage) return;
  O.mapImage(b, "Open Wine Atlas - " + p.title);
}
function wireSpace(body) {
  body.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rs-tab], [data-rs-filter], [data-rs-st], [data-rs-fav], [data-rs-note], [data-rs-newnote], [data-rs-opennote], [data-rs-delnote], [data-rs-study], [data-rs-opencard], [data-rs-newcard], [data-rs-delcard], [data-rs-delsrc], [data-rs-map], [data-rs-png], [data-rs-print], [data-rs-md], [data-rs-anki], [data-rs-printnote], [data-rs-backup]");
    if (!b || !DATA) return;
    const d = b.dataset;
    if (d.rsBackup != null) return backupAll();
    const p = DATA.byPath.get(VIEW.path);
    if (!p) return;
    if (d.rsPrint != null) return printPage(p.title, regionSheet(p));
    if (d.rsMd != null) return dl(fileName(p.title) + ".md", regionMarkdown(p), "text/markdown;charset=utf-8");
    if (d.rsAnki != null) return dl(fileName(p.title) + " flashcards.txt", ankiText(p));
    if (d.rsPrintnote) { const n = MY.notes.find((x) => x.id === d.rsPrintnote); if (n) notePrint(n); return; }
    if (d.rsTab) { VIEW = Object.assign({}, VIEW, { tab: d.rsTab }); RS.del = null; }
    else if (d.rsFilter) RS.filter = d.rsFilter;
    else if (d.rsSt) { const sp = spaceOf(p.id), s = statusOf(sp, d.rsSt); sp.st[d.rsSt] = (s + 1) % 3; save(); }
    else if (d.rsFav) { if (O.toggleSaved) O.toggleSaved(d.rsFav, det(d.rsFav)); }
    else if (d.rsNote) { VIEW = Object.assign({}, VIEW, { tab: "notes" }); RS.note = "new"; RS.notePlace = d.rsNote; }
    else if (d.rsNewnote != null) { RS.note = "new"; RS.notePlace = ""; }
    else if (d.rsOpennote) { RS.note = d.rsOpennote; RS.del = null; }
    else if (d.rsDelnote) { if (RS.del !== d.rsDelnote) RS.del = d.rsDelnote; else { MY.notes = MY.notes.filter((x) => x.id !== d.rsDelnote); O.saveMY("notes"); RS.note = null; RS.del = null; O.toast(t_("Note deleted.")); } }
    else if (d.rsStudy) { const back = Object.assign({}, VIEW); return begin(t_("My cards") + " · " + p.title, async () => userDeck(p.id), back); }
    else if (d.rsOpencard) { RS.card = d.rsOpencard; RS.del = null; }
    else if (d.rsNewcard != null) { RS.card = null; }
    else if (d.rsDelcard) { if (RS.del !== d.rsDelcard) RS.del = d.rsDelcard; else { const sp = spaceOf(p.id); sp.cards = sp.cards.filter((c) => c.id !== d.rsDelcard); delete ST().cards["u:" + p.id + ":" + d.rsDelcard]; save(); RS.card = null; RS.del = null; } }
    else if (d.rsDelsrc) { if (RS.del !== d.rsDelsrc) RS.del = d.rsDelsrc; else { const sp = spaceOf(p.id); sp.src = sp.src.filter((s) => s.id !== d.rsDelsrc); save(); RS.del = null; } }
    else if (d.rsMap) { const n = O.tnode((p.scope || [])[0]); O.closeDash(); if (n && n[2]) O.fitTo(n[2], "appellation"); return; }
    else if (d.rsPng) return downloadMap(p);
    KNOWN = null;
    O.renderDash();
  });
  body.addEventListener("change", (e) => {
    if (e.target.id !== "rs-restore" || !e.target.files || !e.target.files[0]) return;
    const f = e.target.files[0];
    if (f.size > 20 * 1024 * 1024) { O.toast(t_("This file is too large for a backup.")); return; }
    f.text().then(restoreFrom).catch(() => O.toast(t_("This file is not an Open Wine Atlas backup.")));
  });
  // remember which groups of the checklist are folded
  body.addEventListener("toggle", (e) => { const g = e.target.closest && e.target.closest("[data-rs-grp]"); if (g) RS.open[g.dataset.rsGrp] = g.open; }, true);
  body.addEventListener("submit", (e) => {
    const id = e.target.id; if (!/^rs-(note|card|src)-form$/.test(id) || !DATA) return;
    e.preventDefault();
    const p = DATA.byPath.get(VIEW.path); if (!p) return;
    const now = new Date().toISOString(), v = (x) => ($(x) ? $(x).value.trim() : "");
    if (id === "rs-note-form") {
      const title = v("rs-nt"), body = v("rs-nb"), pid = v("rs-np"), r = pid ? O.byId.get(pid) : null, c = pid ? ctrOf(pid) : null;
      if (!title && !body) { O.toast(t_("Write a title or a note first.")); return; }
      const place = r ? { placeId: r[1], place: r[0], country: r[2], lat: c ? c[1] : null, lon: c ? c[0] : null } : { placeId: "", place: "", country: "", lat: null, lon: null };
      const cur = RS.note && RS.note !== "new" ? MY.notes.find((n) => n.id === RS.note) : null;
      if (cur) Object.assign(cur, { title, body, up: now }, place);
      else { const n = { id: "n" + newId(), at: now, up: now, title, body, tags: [p.id], folder: p.title, ...place }; MY.notes.push(n); RS.note = n.id; }
      O.saveMY("notes"); O.toast(t_("Note saved."));
    } else if (id === "rs-card-form") {
      const f = v("rs-cf"), b = v("rs-cb"), place = v("rs-cp");
      if (!f || !b) { O.toast(t_("A card needs a front and a back.")); return; }
      const sp = spaceOf(p.id), cur = RS.card ? sp.cards.find((c) => c.id === RS.card) : null;
      if (cur) Object.assign(cur, { f, b, place: place || undefined });
      else sp.cards.push({ id: newId(), f, b, place: place || undefined, at: now });
      RS.card = null; save(); O.toast(t_("Card saved."));
    } else {
      const t = v("rs-st"), u = v("rs-su"), n = v("rs-sn");
      if (!t && !u) { O.toast(t_("Add a title or a link.")); return; }
      if (u && !/^https?:\/\//i.test(u)) { O.toast(t_("A link starts with https://")); return; }
      spaceOf(p.id).src.unshift({ id: newId(), t, u: u || undefined, n: n || undefined, at: now }); save();
    }
    O.renderDash();
  });
}
// ---------- export and print: a region as a study sheet (print or PDF from the print dialog), the notes as text,
// the own cards for Anki, a single note; and the whole of My atlas as a backup file that can be restored.
function dl(name, text, type) {
  const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
const fileName = (s) => String(s).replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim();
const STMARK = ["☐", "◐", "☑"];
function regionData(p) {
  const sp = spaceGet(p.id), recs = regionPlaces(p), groups = new Map();
  recs.forEach((r) => { const pk = parentKey(r[1]) || ""; (groups.get(pk) || groups.set(pk, []).get(pk)).push(r); });
  return { sp, recs, groups, notes: regionNotes(p) };
}
// a printable page: white, serif, in a new window that opens the print dialog (print or "Save as PDF")
function printPage(title, html) {
  const w = window.open("", "_blank");
  if (!w) { O.toast(t_("Allow pop-ups for openwineatlas.com to print.")); return; }
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + "</title><style>" +
    "body{font:11.5pt/1.55 Georgia,'Times New Roman',serif;color:#1a1a1c;margin:18mm 16mm;max-width:180mm}h1{font-size:22pt;margin:0 0 4px}h2{font-size:14pt;margin:22px 0 8px;border-bottom:1px solid #ccc;padding-bottom:3px}" +
    "h3{font-size:11.5pt;margin:14px 0 4px}.meta{color:#666;font:9.5pt sans-serif;margin:0 0 14px}ul{padding-left:18px;margin:4px 0}li{margin:2px 0}.cols{list-style:none;padding-left:0}.cols{columns:2;column-gap:10mm}.cols li{break-inside:avoid}" +
    ".note{break-inside:avoid;margin:0 0 12px}.note p{white-space:pre-wrap;margin:2px 0}.small{color:#666;font:9pt sans-serif}.card{break-inside:avoid;margin:0 0 8px}.q{font-weight:bold}a{color:#1a1a1c}" +
    "footer{margin-top:24px;color:#888;font:8.5pt sans-serif}@page{margin:14mm}</style></head><body>" + html +
    "<footer>Open Wine Atlas · openwineatlas.com · " + esc(new Date().toLocaleDateString(O.LOCALE, { day: "numeric", month: "long", year: "numeric" })) + "</footer>" +
    "<script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>");
  w.document.close();
}
function regionSheet(p) {
  const d = regionData(p), known = d.recs.filter((r) => statusOf(d.sp, r[1]) === 2).length;
  let h = "<h1>" + esc(p.title) + '</h1><p class="meta">' + esc(t_("{k} of {n} places known", { k: known, n: d.recs.length })) + " · " + esc(t_("Study sheet")) + "</p>";
  if (d.recs.length) {
    h += "<h2>" + esc(t_("Places")) + "</h2>";
    d.groups.forEach((rs, pk) => { h += "<h3>" + esc(pk ? nameOf(pk) : p.title) + '</h3><ul class="cols">' + rs.map((r) => "<li>" + STMARK[statusOf(d.sp, r[1])] + " " + esc(nm(r)) + (MY.saved[r[1]] ? " ★" : "") + ' <span class="small">' + esc(O.kindOf({ rank: r[4], level: r[3], country: r[2] }) || "") + "</span></li>").join("") + "</ul>"; });
  }
  if (d.notes.length) h += "<h2>" + esc(t_("Notes")) + "</h2>" + d.notes.map((n) => '<div class="note"><h3>' + esc(n.title || t_("Untitled")) + "</h3>" + (n.place ? '<div class="small">' + esc(n.place) + "</div>" : "") + "<p>" + esc(n.body || "") + "</p></div>").join("");
  if (d.sp.cards.length) h += "<h2>" + esc(t_("My cards")) + "</h2>" + d.sp.cards.map((c) => '<div class="card"><div class="q">' + esc(c.f) + "</div><div>" + esc(c.b) + "</div></div>").join("");
  if (d.sp.src.length) h += "<h2>" + esc(t_("Sources")) + "</h2><ul>" + d.sp.src.map((s) => "<li>" + (s.u ? '<a href="' + esc(s.u) + '">' + esc(s.t || s.u) + "</a>" : esc(s.t)) + (s.n ? ' <span class="small">' + esc(s.n) + "</span>" : "") + (s.u ? '<div class="small">' + esc(s.u) + "</div>" : "") + "</li>").join("") + "</ul>";
  return h;
}
function regionMarkdown(p) {
  const d = regionData(p);
  let m = "# " + p.title + "\n\n";
  if (d.recs.length) { m += "## " + t_("Places") + "\n\n"; d.groups.forEach((rs, pk) => { m += "### " + (pk ? nameOf(pk) : p.title) + "\n\n" + rs.map((r) => "- [" + (statusOf(d.sp, r[1]) === 2 ? "x" : statusOf(d.sp, r[1]) === 1 ? "~" : " ") + "] " + nm(r) + (MY.saved[r[1]] ? " ★" : "")).join("\n") + "\n\n"; }); }
  if (d.notes.length) m += "## " + t_("Notes") + "\n\n" + d.notes.map((n) => "### " + (n.title || t_("Untitled")) + "\n" + (n.place ? "_" + n.place + "_\n" : "") + "\n" + (n.body || "") + "\n").join("\n") + "\n";
  if (d.sp.cards.length) m += "## " + t_("My cards") + "\n\n" + d.sp.cards.map((c) => "**" + c.f + "**  \n" + c.b).join("\n\n") + "\n\n";
  if (d.sp.src.length) m += "## " + t_("Sources") + "\n\n" + d.sp.src.map((s) => "- " + (s.u ? "[" + (s.t || s.u) + "](" + s.u + ")" : s.t) + (s.n ? " · " + s.n : "")).join("\n") + "\n";
  return m + "\n---\nOpen Wine Atlas · openwineatlas.com\n";
}
// Anki imports a text file with one card per line, front and back separated by a tab
function ankiText(p) {
  const clean = (x) => String(x || "").replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
  const own = spaceGet(p.id).cards.map((c) => clean(c.f) + "\t" + clean(c.b) + "\t" + "openwineatlas " + p.id);
  const atlas = p.lessons.filter(lessonFree).flatMap((l) => (l.cards || []).map((c) => clean(c.f) + "\t" + clean(c.b) + "\t" + "openwineatlas " + p.id + " atlas"));
  return "#separator:tab\n#html:true\n#tags column:3\n" + own.concat(atlas).join("\n") + "\n";
}
function notePrint(n) {
  printPage(n.title || t_("Note"), "<h1>" + esc(n.title || t_("Untitled")) + '</h1><p class="meta">' + (n.place ? esc(n.place) + " · " : "") + esc(fmtDay(n.up || n.at)) + '</p><div class="note"><p>' + esc(n.body || "") + "</p></div>");
}
// the whole of My atlas in one file, and back
function backupAll() {
  const data = { app: "Open Wine Atlas", kind: "backup", version: 1, exported: new Date().toISOString(), saved: MY.saved, journal: MY.journal, notes: MY.notes, compare: MY.compare, study: MY.study, tools: MY.tools };
  dl("Open Wine Atlas backup " + dayStr() + ".json", JSON.stringify(data, null, 1), "application/json");
}
// a restore adds what the file has and keeps what is here: the newer note wins, nothing is deleted
function restoreFrom(text) {
  let d; try { d = JSON.parse(text); } catch (e) { O.toast(t_("This file is not an Open Wine Atlas backup.")); return; }
  if (!d || d.app !== "Open Wine Atlas") { O.toast(t_("This file is not an Open Wine Atlas backup.")); return; }
  let n = 0;
  if (d.saved && typeof d.saved === "object") Object.entries(d.saved).forEach(([k, v]) => { if (!MY.saved[k]) { MY.saved[k] = v; n++; } });
  if (Array.isArray(d.notes)) d.notes.forEach((x) => { const cur = MY.notes.find((y) => y.id === x.id); if (!cur) { MY.notes.push(x); n++; } else if (String(x.up || "") > String(cur.up || "")) { Object.assign(cur, x); n++; } });
  if (Array.isArray(d.journal)) d.journal.forEach((x) => { if (!MY.journal.some((y) => y.at === x.at)) { MY.journal.push(x); n++; } });
  if (d.study && typeof d.study === "object") {
    const s = ST(), o = d.study;
    Object.entries(o.cards || {}).forEach(([k, v]) => { const c = s.cards[k]; if (!c || (v.n || 0) > (c.n || 0)) { s.cards[k] = v; n++; } });
    Object.entries(o.done || {}).forEach(([k, v]) => { if (!s.done[k]) { s.done[k] = v; n++; } });
    Object.entries(o.spaces || {}).forEach(([pid, v]) => {
      const sp = spaceOf(pid);
      Object.entries(v.st || {}).forEach(([k, x]) => { if (sp.st[k] == null) { sp.st[k] = x; n++; } });
      (v.cards || []).forEach((c) => { if (!sp.cards.some((y) => y.id === c.id)) { sp.cards.push(c); n++; } });
      (v.src || []).forEach((c) => { if (!sp.src.some((y) => y.id === c.id)) { sp.src.push(c); n++; } });
    });
    if (o.plan && !Object.keys(s.plan || {}).length) s.plan = o.plan;
  }
  ["saved", "notes", "journal", "study"].forEach((k) => O.saveMY(k));
  KNOWN = null;
  O.toast(n ? t_("Restored: {n} items added from the backup.", { n }) : t_("Everything in the backup is already here."));
  O.renderDash();
}
function dataHtml() {
  return '<div class="st-data"><div><b>' + t_("Your study data") + "</b><small>" + t_("Everything you write and tick here is yours. Download it at any time, or bring it back from a backup.") + "</small></div>" +
    '<div class="row"><button class="mini-btn" data-rs-backup>' + t_("Download everything") + '</button><label class="mini-btn rs-restore">' + t_("Restore from a backup") + '<input type="file" accept=".json,application/json" id="rs-restore" hidden></label></div></div>';
}
function lessonView(l) {
  const p = l.path, lock = !lessonFree(l);
  const chips = (ids) => (ids || []).filter((id) => O.byId.has(id)).map((id) => '<button class="mini-btn" data-go="' + esc(id) + '">' + esc(O.byId.get(id)[0]) + " ↗</button>").join("");
  const sec = (s) => "<h4>" + esc(s.h) + "</h4>" + (s.p || []).map((x) => "<p>" + esc(x) + "</p>").join("") + (s.places && s.places.length ? '<div class="row st-places">' + chips(s.places) + "</div>" : "");
  const i = p.lessons.indexOf(l), nextL = p.lessons[i + 1];
  return '<div class="st-nav"><button class="mini-btn" data-st-path="' + esc(p.id) + '">← ' + esc(p.title) + "</button></div>" +
    '<article class="st-lesson"><div class="eyebrow">' + esc(p.title) + " · " + t_("Lesson {n}", { n: i + 1 }) + "</div><h3 class=\"st-title\">" + esc(l.title) + "</h3>" +
    '<p class="lead">' + esc(l.intro || "") + "</p>" +
    (lock ? (l.sections[0] ? sec(l.sections[0]) : "") + joinHtml(t_("Create an account to read the rest of this lesson."),
        t_("The first lesson of every path is open to everyone. An account opens every lesson and the full study, without a daily limit."), "study_lesson")
      : l.sections.map(sec).join("") +
        (l.key && l.key.length ? '<div class="st-key"><b>' + t_("Remember") + "</b><ul>" + l.key.map((k) => "<li>" + esc(k) + "</li>").join("") + "</ul></div>" : "") +
        '<div class="st-drills"><button class="primary" data-st-quiz="' + esc(l.id) + '">' + t_("Quiz on this lesson") + " · " + l.questions.length + "</button>" +
        ((l.cards || []).length ? '<button class="mini-btn" data-st-fcl="' + esc(l.id) + '">' + t_("Flashcards · {n}", { n: l.cards.length }) + "</button>" : "") +
        '<button class="mini-btn" data-st-done="' + esc(l.id) + '">' + (ST().done[l.id] ? "✓ " + t_("Read") : t_("Mark as read")) + "</button>" +
        (nextL ? '<button class="mini-btn" data-st-lesson="' + esc(nextL.id) + '">' + t_("Next lesson") + " →</button>" : "") + "</div>") +
    "</article>";
}
function wire() {
  const body = $("dashBody"); if (!body || body.dataset.stWired) return;
  body.dataset.stWired = "1";
  wireSpace(body);
  body.addEventListener("click", (e) => {
    if (!body.querySelector(".st-paths, .st-regions, .st-lessons, .st-lesson, .st-review, .gm-grid, .rs, .st-data")) return;
    const b = e.target.closest("[data-st], [data-st-path], [data-st-lesson], [data-st-quiz], [data-st-done], [data-st-drill], [data-st-map], [data-gm], [data-st-fc], [data-st-fcl], [data-gm-diff], [data-ex], [data-ex-add], [data-ex-del]");
    if (!b) return;
    const d = b.dataset;
    if (d.gmDiff) { ST().plan.diff = d.gmDiff; save(); O.renderDash(); return; }
    if (d.ex != null || d.exAdd != null || d.exDel != null) {
      const pl = ST().plan, ex = examsOf(pl);
      if (d.ex != null) pl.act = +d.ex;
      else if (d.exAdd != null) { ex.push({}); pl.act = ex.length - 1; }
      else { ex.splice(pl.act || 0, 1); pl.act = 0; }
      syncExam(pl); save(); O.renderDash(); return;
    }
    if (d.gm) return startGame(d.gm, d.gmPath);
    if (d.st === "review" && d.stPath) { const back = Object.assign({}, VIEW), pid = d.stPath, P = DATA.byPath.get(pid); return begin(t_("Review") + (P ? ": " + P.title : ""), () => reviewQs(pid), back); }
    if (d.stFc || d.stFcl) {
      const back = Object.assign({}, VIEW), P = d.stFc && DATA.byPath.get(d.stFc), L = d.stFcl && DATA.byLesson.get(d.stFcl);
      return begin(t_("Flashcards") + " · " + (P ? P.title : L.title), async () => deckOf(P ? P.lessons.filter(lessonFree) : [L]), back);
    }
    if (d.st === "daily") return startDaily();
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
      return begin(p.title + " · " + (d.stMap ? t_("Map quiz") : t_("Region drill")), () => drillQs(p, d.stMap ? MAP_KINDS : ALL_KINDS, SESSION, !d.stMap && diff() === "hard"), back);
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
    if (e.target.id === "gm-scope") { ST().plan.gscope = e.target.value; save(); O.renderDash(); return; }
    if (e.target.id !== "sd-exam" && e.target.id !== "sd-date" && e.target.id !== "sd-chap") return;
    const pl = ST().plan, ex = examsOf(pl);
    if (!ex.length) { ex.push({}); pl.act = 0; }
    const cur = ex[pl.act] || (ex[pl.act = 0]);
    if (e.target.id === "sd-exam") cur.exam = e.target.value || undefined;
    else if (e.target.id === "sd-chap") cur.chapter = e.target.value === "am" ? "am" : undefined;
    else cur.date = e.target.value || undefined;
    syncExam(pl); save(); O.renderDash();
  });
}

// ---------- styles
const css = document.createElement("style");
css.textContent = `
.quiz { position: fixed; z-index: 30; right: 16px; top: calc(16px + var(--sat, 0px)); width: min(400px, calc(100vw - 32px)); max-height: calc(100vh - 32px - var(--sat, 0px) - var(--sab, 0px)); overflow: auto;
  background: var(--panel, var(--bg1)); border: 1px solid var(--line, #2a2a31); border-radius: 14px; padding: 14px 16px 16px; box-shadow: 0 10px 40px rgba(0,0,0,.45);
  backdrop-filter: blur(12px); color: var(--parchment, #e6dccb); font: 14px/1.5 var(--f-body, sans-serif); }
@media (max-width: 760px) { .quiz { left: 8px; right: 8px; top: auto; bottom: calc(8px + var(--sab, 0px) + var(--kb, 0px)); width: auto; max-height: 52vh; border-radius: 16px; } }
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
  background: var(--bg3); color: inherit; font: inherit; cursor: pointer; text-decoration: none; }
.qz-o button:hover:not(:disabled) { border-color: var(--gold-line); }
.qz-o button.right { border-color: var(--vine); background: color-mix(in srgb, var(--vine) 26%, var(--bg3)); font-weight: 600; }
.qz-o button.wrong { border-color: var(--err); background: color-mix(in srgb, var(--err) 22%, var(--bg3)); }
.qz-o button.right::after { content: " ✓"; color: var(--vine); } .qz-o button.wrong::after { content: " ✕"; color: var(--err); }
.qz-o button.ghost, .qz-row .ghost { background: none; color: var(--muted, #8d877c); }
.qz-f { margin-top: 12px; padding: 10px 12px; border-radius: 10px; border-left: 3px solid var(--line, #2a2a31); background: var(--bg2); font-size: 13.5px; }
.qz-f.ok { border-left-color: #6f9d5a; } .qz-f.no { border-left-color: #b45f4f; }
/* phones: the options that were neither chosen nor right step aside, so the question, the answer and the map stay in sight */
@media (max-width: 760px) { .quiz.answered { max-height: 60vh; } .quiz.answered .qz-o button[data-opt]:not(.right):not(.wrong) { display: none; } .quiz.answered .qz-hint { display: none; }
  .quiz.answered .qz-q { font-size: 17px; margin-bottom: 8px; } .quiz.answered .qz-o button { padding: 7px 12px; } .quiz.answered .qz-o { gap: 6px; }
  .quiz.answered .qz-f { margin-top: 8px; padding: 9px 12px; } .qz-f .qz-row { flex-wrap: nowrap; } .qz-f .qz-row > * { min-height: 44px; display: flex; align-items: center; }
  .qz-f .qz-row .primary { flex: 1 0 auto; justify-content: center; } .qz-f .qz-row a { flex: 0 1 auto; min-width: 0; } }
.qz-auto { position: relative; overflow: hidden; } .qz-auto::after { content: ""; position: absolute; left: 0; bottom: 0; height: 3px; width: 100%; background: currentColor; opacity: .55; transform-origin: left; animation: qz-auto ${AUTO_MS}ms linear both; }
@keyframes qz-auto { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.qz-autol { display: flex; align-items: center; gap: 8px; min-height: 40px; margin: 0 0 8px; font-size: 13px; color: var(--text2); cursor: pointer; } .qz-autol input { width: 18px; height: 18px; accent-color: var(--gold); }
.qz-why { margin: 6px 0 0; color: var(--muted, #8d877c); }
.qz-type { display: flex; gap: 8px; } .qz-type input { flex: 1; min-width: 0; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line, #2a2a31); background: var(--bg3); color: inherit; font: inherit; }
.qz-slow { margin: 10px 0 12px; padding: 10px 12px; border: 1px solid var(--gold-line); border-radius: 10px; font-size: 13px; } .qz-slow p { margin: 0 0 8px; } .qz-slow .qz-row { margin: 0; }
.qz-type input:focus { outline: none; border-color: var(--gold-line); } .qz-type.right input { border-color: var(--vine); } .qz-type.wrong input { border-color: var(--err); }
.qz-type button { padding: 10px 14px; border-radius: 10px; }
.qz-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.qz-pay .qz-row { align-items: center; } .qz-pay .qz-row > * { margin: 0; }
.qz-row .primary, .qz-pay .primary, .st-drills .primary, .st-review .primary { background: var(--gold, #e7c06a); color: var(--on-gold); border-color: transparent; font-weight: 600; }
.st-review .primary:disabled { opacity: .45; cursor: default; }
.qz-end { display: grid; gap: 4px; margin: 14px 0 6px; } .qz-end b { font: 600 40px/1 var(--f-display, serif); color: var(--gold, #e7c06a); }
.qz-pay { margin: 12px 0; padding: 14px; border: 1px solid var(--gold-line); border-radius: 12px; background: var(--gold-bg); display: grid; gap: 6px; }
.qz-pay p { margin: 0; color: var(--text2); font-size: 13.5px; } .qz-pay a { justify-self: start; margin-top: 4px; }
.qz-pay .qz-row { margin-top: 4px; } .qz-pay p.fine { font-size: 12px; color: var(--dim); }
.st-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 14px 0; }
.st-review { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 14px; border: 1px solid var(--line); border-radius: 12px; margin-bottom: 18px; }
.st-review div { display: grid; } .st-review span { color: var(--muted); font-size: 12.5px; }
.st-paths { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
.st-path { text-align: left; display: grid; gap: 4px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg2); color: inherit; font: inherit; cursor: pointer; }
.st-path:hover { border-color: var(--dim); } .st-path b { font: 600 20px/1.15 var(--f-display); } .st-path span, .st-path small { color: var(--muted); font-size: 12px; } .st-path small { line-height: 1.4; }
.st-prog { height: 3px; background: var(--line); border-radius: 2px; overflow: hidden; margin: 4px 0; } .st-prog i { display: block; height: 100%; background: var(--gold); }
.st-nav { margin-bottom: 8px; } .st-title { font: 600 28px/1.15 var(--f-display); margin: 6px 0 8px; }
.st-drills { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 14px 0; }
.st-lessons { list-style: none; padding: 0; margin: 10px 0; display: grid; gap: 6px; counter-reset: l; }
.st-lessons button { width: 100%; text-align: left; display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: inherit; font: inherit; cursor: pointer; }
.st-lessons button span { font-weight: 500; } .st-lessons button small { color: var(--muted); font-size: 12px; } .st-lessons button.done small { color: #8fb47a; }
.st-lesson { max-width: 680px; } .st-lesson h4 { font: 600 15px var(--f-body); margin: 22px 0 6px; } .st-lesson p { color: var(--text2); line-height: 1.65; margin: 0 0 10px; }
.st-places { margin: 6px 0 4px; }
.st-key { margin: 22px 0 8px; padding: 12px 14px; border-left: 3px solid var(--gold); background: var(--gold-bg); border-radius: 0 10px 10px 0; }
.st-key ul { margin: 6px 0 0; padding-left: 18px; } .st-key li { margin: 3px 0; color: var(--text2); }
.qz-clock { color: var(--gold, #e7c06a); }
.qz-score { color: var(--parchment); } .qz-streak { color: var(--gold); font-weight: 600; } .qz-pts { font: 600 13px var(--f-mono); color: var(--gold); }
.qz-q.qz-tf { font-size: 22px; min-height: 3.2em; }
.qz-o.two { grid-template-columns: 1fr 1fr; } .qz-o.two button { text-align: center; font-weight: 600; padding: 14px; }
.qz-ord button { display: flex; align-items: center; gap: 10px; } .qz-ord i { font: 600 12px var(--f-mono); font-style: normal; width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--line); display: grid; place-items: center; flex: none; }
.qz-ord button.on { border-color: var(--gold-line); } .qz-ord button.on i { background: var(--gold); color: var(--on-gold); border-color: var(--gold); }
.qz-cl { margin: 0 0 6px; padding-left: 20px; display: grid; gap: 4px; } .qz-cl li { color: var(--text2); }
.qz-row button:disabled { opacity: .45; cursor: default; }
.fc { padding: 18px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg2); min-height: 120px; display: grid; gap: 12px; align-content: center; }
.fc-f { margin: 0; font: 500 20px/1.3 var(--f-display); } .fc-b { margin: 0; padding-top: 12px; border-top: 1px solid var(--line); color: var(--text2); line-height: 1.55; }
.fc-row kbd { font: 11px var(--f-mono); opacity: .6; margin-left: 4px; }
.gm-rec { color: var(--gold); font-weight: 600; }
.qz-num { display: inline-grid; place-items: center; width: 20px; height: 20px; margin-right: 9px; border-radius: 50%; border: 1.5px solid #3fd8ff; color: var(--parchment); font: 700 11px var(--f-mono); vertical-align: -3px; }
.qz-hud { position: fixed; z-index: 29; left: 50%; bottom: calc(22px + var(--sab, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 10px;
  padding: 8px 8px 8px 16px; border-radius: 999px; background: rgba(4,12,18,.86); border: 1px solid rgba(63,216,255,.55); box-shadow: 0 0 22px rgba(63,216,255,.25), 0 8px 28px rgba(0,0,0,.5);
  color: #eafcff; font: 14px var(--f-body, sans-serif); backdrop-filter: blur(8px); max-width: calc(100vw - 24px); }
.qz-hud-k { font: 600 10.5px var(--f-mono, monospace); letter-spacing: .12em; text-transform: uppercase; color: #3fd8ff; }
.qz-hud b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.qz-hud button { border: 0; border-radius: 999px; background: #3fd8ff; color: #04121a; font: 600 12.5px var(--f-body, sans-serif); padding: 6px 12px; cursor: pointer; white-space: nowrap; }
@media (max-width: 760px) { .qz-hud { bottom: auto; top: calc(12px + var(--sat, 0px)); } }
.rs-head { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
.st-head2 { display: grid; gap: 2px; margin: 6px 0 10px; } .st-head2 h3 { margin: 0; }
.st-regions { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; margin-bottom: 18px; }
.st-region { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center; text-align: left; padding: 10px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg2); color: inherit; font: inherit; cursor: pointer; }
.st-region:hover { border-color: var(--gold-line); } .st-region b { display: block; font: 600 16px/1.2 var(--f-display); } .st-region small { color: var(--muted); font-size: 12px; } .st-region i { color: var(--muted); font-style: normal; }
.rs-ring.sm { width: 42px; height: 42px; } .rs-ring.sm b { width: 33px; height: 33px; font-size: 10.5px; }
.rs-head .st-title { font: 600 28px/1.15 var(--f-display); text-transform: none; letter-spacing: 0; color: var(--parchment); margin: 0 0 4px; }
.rs-sum { margin: 0; color: var(--muted); font-size: 13px; }
.rs-ring { --p: 0; flex: none; width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--gold) calc(var(--p) * 1%), var(--line) 0); }
.rs-ring b { width: 46px; height: 46px; border-radius: 50%; background: var(--bg1); display: grid; place-items: center; font: 600 13px var(--f-mono); }
.rs-maps { margin: 10px 0 4px; gap: 6px; } .rs-sep { width: 1px; align-self: stretch; background: var(--line); margin: 0 4px; }
.st-data { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px; border: 1px solid var(--line); border-radius: 12px; margin: 18px 0; }
.st-data div:first-child { display: grid; gap: 2px; flex: 1 1 280px; } .st-data small { color: var(--muted); font-size: 12.5px; } .rs-restore { cursor: pointer; }
.rs-tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--line); margin: 14px 0 14px; overflow-x: auto; }
.rs-tabs button { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--muted); font: 500 14px var(--f-body); padding: 9px 12px; cursor: pointer; white-space: nowrap; }
.rs-tabs button[aria-selected="true"] { color: var(--parchment); border-bottom-color: var(--gold); } .rs-tabs small { font: 11px var(--f-mono); color: var(--dim); }
.rs-filter { margin: 10px 0 12px; } .rs-filter small { font: 10.5px var(--f-mono); opacity: .7; }
.rs-group { border: 1px solid var(--line); border-radius: 10px; margin-bottom: 8px; background: var(--bg2); }
.rs-group summary { cursor: pointer; padding: 10px 12px; font-weight: 600; } .rs-group summary small { color: var(--muted); font: 11px var(--f-mono); margin-left: 6px; }
.rs-row { display: grid; grid-template-columns: 30px minmax(0, 1fr) auto auto auto; gap: 8px; align-items: center; padding: 7px 12px; border-top: 1px solid var(--line); }
.rs-n { display: grid; min-width: 0; } .rs-n b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rs-n small { color: var(--muted); font-size: 11.5px; }
.rs-st { width: 24px; height: 24px; border-radius: 50%; border: 2px solid var(--line2); background: none; cursor: pointer; padding: 0; display: grid; place-items: center; }
.rs-st i { width: 12px; height: 12px; border-radius: 50%; } .rs-st.s1 { border-color: var(--gold); } .rs-st.s1 i { background: linear-gradient(90deg, var(--gold) 50%, transparent 50%); }
.rs-st.s2 { border-color: var(--vine); background: var(--vine); } .rs-st.s2 i { background: none; } .rs-st.s2::after { content: "✓"; color: var(--bg1); font: 700 13px var(--f-body); position: absolute; }
.rs-st { position: relative; }
.rs-fav { background: none; border: 0; color: var(--line2); font-size: 17px; cursor: pointer; padding: 2px 4px; } .rs-fav.on { color: var(--gold); }
.rs-split { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(0, 1.6fr); gap: 16px; align-items: start; }
.rs-list { display: grid; gap: 6px; max-height: 62vh; overflow: auto; } .rs-list .primary { background: var(--gold); color: var(--on-gold); border: 0; border-radius: 10px; padding: 9px 12px; font: 600 14px var(--f-body); cursor: pointer; }
.rs-item { text-align: left; display: grid; gap: 2px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: inherit; font: inherit; cursor: pointer; }
.rs-item.on { border-color: var(--gold); } .rs-item small { color: var(--muted); font-size: 11.5px; } .rs-item span { color: var(--text2); font-size: 12.5px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.rs-form { display: grid; gap: 10px; } .rs-form label { display: grid; gap: 4px; font-size: 12px; color: var(--muted); }
.rs-form input, .rs-form select, .rs-form textarea { width: 100%; box-sizing: border-box; background: var(--bg3); border: 1px solid var(--line); border-radius: 8px; padding: 9px 11px; color: var(--parchment); font: 14px/1.5 var(--f-body); }
.rs-form textarea { resize: vertical; } .rs-form .primary { background: var(--gold); color: var(--on-gold); border: 0; border-radius: 10px; padding: 9px 14px; font: 600 14px var(--f-body); cursor: pointer; }
.rs-src-form { grid-template-columns: 1fr 1fr; } .rs-src-form label:nth-child(3), .rs-src-form .row { grid-column: 1 / -1; }
.rs-src { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 6px; }
.rs-src li { display: flex; justify-content: space-between; gap: 12px; align-items: start; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); }
.rs-src li div { display: grid; gap: 2px; min-width: 0; } .rs-src a { color: var(--parchment); font-weight: 500; } .rs-src small { color: var(--muted); font-size: 11.5px; } .rs-src p { margin: 2px 0 0; color: var(--text2); font-size: 13px; }
@media (max-width: 760px) { .rs-split { grid-template-columns: minmax(0, 1fr); } .rs-list { max-height: none; } .rs-row { grid-template-columns: 28px minmax(0, 1fr) auto auto; } .rs-row [data-rs-note] { display: none; } .rs-src-form { grid-template-columns: 1fr; } }
.qz-styles { display: flex; gap: 4px; flex-wrap: wrap; margin: 8px 0 0; }
.qz-styles button { flex: 1; border: 1px solid var(--line); background: var(--bg3); color: var(--muted); border-radius: 8px; padding: 5px 8px; font: 12px var(--f-body); cursor: pointer; }
.qz-styles button[aria-checked="true"] { border-color: var(--gold); color: var(--parchment); }
.qz-mapbtn[aria-expanded="true"] { color: var(--gold); }
.gm-ctl { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.gm-head.compact { margin: 0 0 8px; }
.gm-diff { display: inline-flex; } .gm-diff button { padding: 5px 10px; font-size: 12px; }
.sd-exams { display: flex; gap: 6px; flex-wrap: wrap; }
.sd-chip { display: inline-flex; gap: 6px; align-items: baseline; border: 1px solid var(--line); background: var(--bg2); color: var(--parchment); border-radius: 999px; padding: 6px 12px; font: 13px var(--f-body); cursor: pointer; }
.sd-chip small { color: var(--muted); font: 11.5px var(--f-mono); }
.sd-chip.on { border-color: var(--gold); background: var(--gold-bg); } .sd-chip.add, .sd-chip.del { color: var(--muted); border-style: dashed; } .sd-chip.del { border-style: solid; }
.gm-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-top: 18px; } .gm-head h3 { margin: 0; }
.gm-head label { font-size: 12px; color: var(--muted); display: flex; gap: 6px; align-items: center; }
.gm-head select { background: var(--bg3); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; color: var(--parchment); font: 12.5px var(--f-body); max-width: 220px; }
.gm-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 10px 0 18px; }
.gm-grid.compact { margin-top: 0; }
@media (max-width: 760px) { .gm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gm { text-align: left; display: grid; gap: 3px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg2); color: inherit; font: inherit; cursor: pointer; }
.gm:hover { border-color: var(--gold-line); } .gm b { font: 600 16px/1.2 var(--f-display); } .gm small { color: var(--muted); font-size: 12px; line-height: 1.4; }
.gm-best { font: 11px var(--f-mono); color: var(--gold); margin-top: 2px; }
.gm-grid.compact .gm { padding: 10px 12px; } .gm-grid.compact .gm b { font-size: 14px; }
.qz-rep { margin-top: 10px; background: none; border: 0; padding: 0; color: var(--muted, #8d877c); font: inherit; font-size: 12.5px; text-decoration: underline; cursor: pointer; }
.qz-repf { display: flex; gap: 6px; margin-top: 10px; } .qz-repf input { flex: 1; min-width: 0; background: var(--bg1); border: 1px solid var(--line, #2a2a31); border-radius: 8px; padding: 7px 9px; color: inherit; font: inherit; font-size: 13px; }
.qz-repf button { border: 1px solid var(--line, #2a2a31); background: var(--bg3); color: inherit; border-radius: 8px; padding: 7px 10px; font: inherit; font-size: 13px; cursor: pointer; }
.qz-repd { margin: 10px 0 0; font-size: 12.5px; color: var(--muted, #8d877c); }
.sd { display: grid; gap: 14px; margin: 4px 0 18px; padding: 16px; border: 1px solid var(--gold-line); border-radius: 12px; background: var(--bg1); }
.sd h3 { margin: 4px 0 0; }
.sd-exam { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto; gap: 12px; align-items: end; }
.sd-exam label { display: grid; gap: 4px; font-size: 12px; color: var(--muted); min-width: 0; }
.sd-exam select, .sd-exam input { width: 100%; box-sizing: border-box; min-width: 0; background: var(--bg3); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; color: var(--parchment); font: 13px var(--f-body); }
.sd-count { display: grid; justify-items: end; } .sd-count b { font: 500 30px/1 var(--f-mono); color: var(--gold); } .sd-count span { font-size: 12px; color: var(--muted); }
.sd-level { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); }
.sd-lh { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; flex-wrap: wrap; } .sd-lh b { font: 600 20px/1.15 var(--f-display); } .sd-lh span { font: 12px var(--f-mono); color: var(--muted); }
.sd-level small { color: var(--muted); font-size: 12px; line-height: 1.45; }
.sd-medals { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 10px; margin: 8px 0 4px; }
.sd-medal { display: grid; justify-items: center; gap: 3px; text-align: center; color: var(--muted); font-size: 12px; }
.sd-medal i { font: 500 15px var(--f-mono); font-style: normal; width: 40px; height: 40px; border-radius: 50%; border: 2px solid var(--line); display: grid; place-items: center; margin-bottom: 8px; position: relative; }
.sd-medal i::after { content: ""; position: absolute; bottom: -9px; left: 50%; width: 13px; height: 9px; transform: translateX(-50%); background: var(--line); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 60%, 0 100%); }
.sd-medal.on { color: var(--parchment); } .sd-medal.on i { background: var(--gold); border-color: var(--gold); color: var(--on-gold); } .sd-medal.on i::after { background: var(--copper); }
.sd-medal.now i { box-shadow: 0 0 0 3px var(--bg1), 0 0 0 4px var(--gold); }
.sd-medal small { font-family: var(--f-mono); font-size: 11px; }
.sd-btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
.ss-box { display: flex; gap: 12px; align-items: center; justify-content: space-between; margin: 14px 0; padding: 12px 14px; border: 1px solid var(--gold-line); border-radius: 12px; }
.ss-box > div { display: grid; gap: 3px; min-width: 0; } .ss-box span { color: var(--muted, #8d877c); font-size: 13px; }
.ss-list { display: grid; gap: 14px; margin-top: 14px; } .ss-group h4 { margin: 0 0 4px; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted, #8d877c); }
.ss-row { display: flex; gap: 10px; align-items: center; padding: 7px 0 7px calc(var(--d) * 22px); border-top: 1px solid var(--line); cursor: pointer; }
.ss-row small { margin-left: auto; color: var(--muted, #8d877c); } .ss-row input { accent-color: var(--gold, #e7c06a); }
.sd-steps { list-style: none; margin: 0; padding: 0; display: grid; }
.sd-steps li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid var(--line); }
.sd-steps li:first-child { border-top: 0; }
.sd-n { font: 12px var(--f-mono); color: var(--muted); } .sd-steps div { display: grid; gap: 2px; } .sd-steps b { font-weight: 500; } .sd-steps small { color: var(--muted); font-size: 12.5px; }
.sd-steps .primary { background: var(--gold); color: var(--on-gold); border: 1px solid transparent; font: inherit; font-weight: 600; padding: 9px 12px; border-radius: 10px; cursor: pointer; }
.sd-steps .primary:disabled { opacity: .45; cursor: default; }
@media (max-width: 620px) { .sd-exam { grid-template-columns: minmax(0, 1fr); } .sd-count { justify-items: start; } .sd-steps li { grid-template-columns: 26px minmax(0, 1fr); } .sd-steps li > button { grid-column: 2; justify-self: start; } }
.sd-soon p { margin: 0; } .sd-soon .xsoon { font: 500 10.5px var(--f-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 2px 8px; }
.sd-fb { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.sd-fb div { display: grid; gap: 2px; min-width: 0; flex: 1 1 260px; } .sd-fb b { font-weight: 500; } .sd-fb small { color: var(--muted); font-size: 12.5px; }
.sd-fb .mini-btn.on { border-color: var(--gold); color: var(--gold); }
.sd-fmt { display: grid; gap: 8px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); }
.sd-fmt label { display: flex; gap: 8px; align-items: center; font-size: 12px; color: var(--muted); }
.sd-fmt select { background: var(--bg3); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; color: var(--parchment); font: 12.5px var(--f-body); max-width: 100%; }
.sd-fmt dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 14px; margin: 2px 0; font-size: 13.5px; }
.sd-fmt dt { color: var(--muted); font: 11.5px/1.9 var(--f-mono); letter-spacing: .04em; text-transform: uppercase; }
.sd-fmt dd { margin: 0; line-height: 1.5; }
.sd-fmt .note { margin: 0; } .sd-fmt .note a { color: inherit; }
@media (max-width: 620px) { .sd-fmt dl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .sd-fmt dd { margin-bottom: 6px; } }
.fb-list { display: grid; gap: 10px; max-height: 46vh; overflow: auto; padding: 4px 2px; margin: 10px 0; }
.fb-msg { max-width: 78%; justify-self: end; background: var(--gold-bg); border: 1px solid var(--gold-line); border-radius: 12px; padding: 9px 12px; }
.fb-msg.team { justify-self: start; background: var(--bg2); border-color: var(--line); }
.fb-msg p { margin: 3px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; } .fb-who { font: 11px var(--f-mono); color: var(--muted); }
.fb-msg.team .fb-who { color: var(--gold); }
.fb-form { display: grid; gap: 8px; } .fb-form textarea { width: 100%; box-sizing: border-box; background: var(--bg1); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; color: var(--parchment); font: 14px/1.5 var(--f-body); resize: vertical; }
.fb-form .primary { background: var(--gold); color: var(--on-gold); border: 1px solid transparent; font: inherit; font-weight: 600; padding: 9px 14px; border-radius: 10px; cursor: pointer; } .fb-form .primary:disabled { opacity: .5; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.sp-bar { position: fixed; z-index: 25; left: 50%; bottom: calc(18px + var(--sab, 0px)); transform: translateX(-50%); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center;
  max-width: calc(100vw - 24px); padding: 9px 12px 9px 16px; background: var(--panel, var(--bg1)); border: 1px solid var(--line, #2a2a31); border-radius: 999px; color: var(--parchment, #e6dccb); font: 13px var(--f-body, sans-serif); box-shadow: 0 8px 30px rgba(0,0,0,.45); }
.sp-bar b { font-weight: 500; } .sp-k::before { content: ""; display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; } .sp-k.s::before { background: var(--vine, #7f9b6f); } .sp-k.l::before { background: var(--gold, #e7c06a); }
.sp-bar button { border: 1px solid var(--line, #2a2a31); background: var(--bg3); color: inherit; border-radius: 999px; padding: 5px 11px; font: inherit; font-size: 12.5px; cursor: pointer; }
/* fingers (see the end of the styles in index.src.html) */
@media (pointer: coarse) {
  .quiz .qz-x { min-width: 44px; min-height: 44px; margin: -8px -4px -8px 0; padding: 0; display: inline-grid; place-items: center; }
  .qz-o button, .qz-row button, .qz-row a { min-height: 44px; }
  .qz-hud button { padding: 11px 15px; }
}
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
// ---------- for the Classroom (classroom.js)
// the options of a question in a new order
function mixed(q) {
  if (q.kind !== "mc" || q.two) return Object.assign({}, q);
  const right = q.options[q.answer], options = shuffle(q.options.slice());
  return Object.assign({}, q, { options, answer: options.indexOf(right) });
}
// the region a question belongs to, for the teacher's table: Burgundy, Piedmont, the country when it has no regions
function regionOf(id) {
  const p = (id && O.byId.has(id) && O.pathOf(id)) || [];
  return p.length ? nameOf(p[Math.min(1, p.length - 1)]) : "";
}
// a region as the reader's language writes it (nameOf gives the English or local name)
const shownOf = (k) => (/^g:[A-Z]{2}$/.test(k) && !/^en/.test(O.LOCALE) ? O.cname(k.slice(2)) : t_(nameOf(k)));
// what a teacher can choose from: every region of the paths with the larger areas inside it, and the general subjects
async function workScopes() {
  await loadData();
  const cnt = (k) => (O.tnode(k) || [])[4] || 0;
  const list = [];
  DATA.paths.filter((p) => p.scope && p.scope.length).forEach((p) => p.scope.forEach((k) => {
    if (!O.tnode(k)) return;
    list.push({ k, name: shownOf(k), kids: (O.kidsOf(k) || []).filter((c) => cnt(c) >= 3 && O.tnode(c)).sort((a, b) => cnt(b) - cnt(a)).slice(0, 24).map((c) => ({ k: c, name: shownOf(c) })) });
  }));
  return { regions: list, subjects: DATA.paths.filter((p) => !(p.scope && p.scope.length)).map((p) => ({ k: "p:" + p.id, name: p.title })) };
}
// questions for a piece of class work: { scopes: tree keys and "p:" subjects, kinds: map | data | lessons, n, diff, not: keys already used }
async function makeWork({ scopes, kinds, n, diff: level, not }) {
  await loadData();
  const keys = scopes.filter((k) => !/^p:/.test(k)), subj = new Set(scopes.filter((k) => /^p:/.test(k)).map((k) => k.slice(2))), used = new Set(not || []);
  const recs = keys.length ? placesIn(keys) : [], inside = new Set(recs.map((r) => r[1]));
  await detailsFor(recs);
  const plainQ = (q, r) => { const o = { k: q.key, kind: q.kind, q: q.q, r: r || regionOf(q.place) }; ["options", "answer", "explain", "place", "frame", "map"].forEach((f) => { if (q[f] != null && q[f] !== "") o[f] = q[f]; }); return o; };
  const piles = [];
  // the data questions: with the places the lessons talk about first, at the level the teacher picked
  const focus = new Set(); DATA.paths.forEach((p) => focusOf(p).forEach((id) => { if (inside.has(id)) focus.add(id); }));
  const was = FOCUS;
  DIFF_SET = level || "medium"; FOCUS = focus;
  try {
    const pool = recs.length ? levelPool(recs, 12) : [];
    const drill = (ks) => (pool.length ? buildDrill(pool, ks, n + used.size + 4, focus).filter((q) => !used.has(q.key)).map((q) => plainQ(q)) : []);
    if (kinds.includes("map")) piles.push(drill(MAP_KINDS));
    if (kinds.includes("data")) piles.push(drill(ALL_KINDS.filter((k) => !MAP_KINDS.includes(k))));
  } finally { DIFF_SET = null; FOCUS = was; }
  // the written questions: those about a place inside the regions, and all of a general subject
  if (kinds.includes("lessons") || !recs.length) {
    const qs = [];
    DATA.paths.forEach((p) => p.lessons.forEach((l) => l.questions.forEach((q) => {
      if (used.has("l:" + l.id + ":" + q.id)) return;
      if (subj.has(p.id)) qs.push(plainQ(lessonQ(l, q), p.title));
      else if (q.place && inside.has(q.place)) qs.push(plainQ(lessonQ(l, q)));
    })));
    piles.push(shuffle(qs));
  }
  const out = [], seen = new Set();
  for (let any = true; any && out.length < n;) {
    any = false;
    for (const p of piles) {
      while (p.length && out.length < n) { const q = p.shift(); any = true; if (seen.has(q.k) || seen.has(q.q + (q.place || ""))) continue; seen.add(q.k); seen.add(q.q + (q.place || "")); out.push(q); break; }
    }
  }
  return out;
}
// play the work of a class: done(rights) gets one true or false per question, in the order given, and answers with
// the line to show under the score; back() returns to the class. A map question whose place is no longer in the
// atlas is not asked and counts as right.
function playWork(title, questions, { done, back }) {
  const rights = questions.map((q) => q.kind === "find" && !O.byId.has(q.place));
  const qs = questions.map((q, i) => {
    const r = q.place && O.byId.has(q.place) ? q.place : null;
    return mixed({ key: q.k || "c:" + i, kind: q.kind, q: q.q, options: q.options, answer: q.answer, explain: q.explain || (r && q.kind === "find" ? lies(O.byId.get(r)) : ""), place: r, frame: q.frame, map: r ? q.map || (q.kind === "find" ? "find" : undefined) : undefined, at: i });
  }).filter((q, i) => !rights[i]);
  detailsFor(qs.map((q) => O.byId.get(q.place)).filter(Boolean)).catch(() => {}).then(() => start(title, qs, null, { cls: { rights, done, back, over: false } }));
}
// the screen open now, for the back button: "" is the front page, else region, lesson, tab and the settings page
const place = () => { const a = [VIEW.path, VIEW.lesson, VIEW.tab === "learn" ? "" : VIEW.tab, VIEW.set ? 1 : ""].map((x) => encodeURIComponent(x || "")); return a.some(Boolean) ? a.join("|") : ""; };
const goPlace = (s) => { const [path, lesson, tab, set] = String(s || "").split("|").map(decodeURIComponent); VIEW = { path: path || null, lesson: lesson || null, tab: tab || undefined, set: !!set, pay: false }; };
window.OWA_STUDY = { render, wire, place, goPlace, loadData, member, daily: () => loadData().then(startDaily), get quiz() { return QZ; }, workScopes, makeWork, playWork, regionOf,
  // for the tests of the question builders
  _test: { GEN, buildDrill, testQs, drillQs, typedOk, placesIn, detailsFor, tfQs, sigQ, get DATA() { return DATA; } } };
loadData().catch(() => {});
})();

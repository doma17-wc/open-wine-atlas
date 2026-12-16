// Open Wine Atlas: the Classroom (web only, loaded when someone opens it).
//
// A teacher makes classes, students join with a code, the teacher sets work (questions from the atlas, from the lessons
// or written by the teacher) and sees what the class knows. A course is work prepared once and used in several classes,
// each with its own days. Every student of every class answers the same questions; study.js makes them and plays them.
// The data lives in supabase/migrations/20261216132726_classroom.sql, behind functions that check who is asking.
//
// In private preview: the tab shows for the atlas team, for the teachers it invited, and for members who joined a class.
// The example class (DEMO) lives on the device only: the same screens with invented students, to try everything without
// touching a real class. It also stands in while the database does not know the Classroom yet.
(() => {
"use strict";
const O = window.OWA;
if (!O || window.OWA_CLASSROOM) return;
const { esc, t_ } = O;
const $ = (id) => document.getElementById(id);
const A = () => window.OWA_ACCOUNT;
const signedIn = () => !!(A() && A().signedIn && A().signedIn());
const DEMO_ON = "classroom.demo", DEMO_KEY = "owa.classdemo";
const S = { me: null, demo: O.store.get(DEMO_ON) === "1", missing: false, view: "home", id: null, cls: null, err: "", loading: false, draft: null, form: null, side: "" };

// ---------- small helpers
const dayOf = (s) => (s ? new Date(s.length === 10 ? s + "T12:00:00" : s) : null);
const fmtD = (s) => { const d = dayOf(s); return d ? d.toLocaleDateString(O.LOCALE, { weekday: "short", day: "numeric", month: "long" }) : ""; };
const fmtDT = (s) => { const d = dayOf(s); return d ? d.toLocaleDateString(O.LOCALE, { weekday: "long", day: "numeric", month: "long" }) + ", " + d.toLocaleTimeString(O.LOCALE, { hour: "2-digit", minute: "2-digit" }) : ""; };
const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => iso(new Date());
const plusDays = (s, n) => { const d = dayOf(s); d.setDate(d.getDate() + n); return iso(d); };
const localDT = (s) => { if (!s) return ""; const d = new Date(s); return iso(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
function ago(s) {
  if (!s) return "";
  const n = Math.round((dayOf(today()) - dayOf(iso(new Date(s)))) / 864e5);
  return n <= 0 ? t_("today") : n === 1 ? t_("yesterday") : t_("{n} days ago", { n });
}
const nStudents = (n) => (n === 1 ? t_("1 student") : t_("{n} students", { n }));
const nQuestions = (n) => (n === 1 ? t_("1 question") : t_("{n} questions", { n }));
const btn = (cr, label, o = {}) => '<button type="button" class="' + (o.cls || "cr-b") + '" data-cr="' + cr + '"' + (o.id != null ? ' data-id="' + esc(String(o.id)) + '"' : "") + (o.w != null ? ' data-w="' + esc(String(o.w)) + '"' : "") + (o.off ? " disabled" : "") + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : "") + (o.on != null ? ' aria-pressed="' + !!o.on + '"' : "") + ">" + label + "</button>";
const P = "cr-b cr-p", L = "cr-l";
const box = (title, html, side) => '<section class="cr-box"><div class="cr-boxh"><h4>' + title + "</h4>" + (side || "") + "</div>" + html + "</section>";
const classOf = (id) => ((S.me && S.me.classes) || []).find((c) => c.id === id);
const courseOf = (id) => ((S.me && S.me.courses) || []).find((c) => c.id === id);

// the region of an answer, kept by its English or local name, as the reader's language writes it
let CC = null;
const regionName = (r) => {
  if (/^en/.test(O.LOCALE)) return r;
  if (!CC) { CC = new Map(); const A = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]; A.forEach((a) => A.forEach((b) => { const n = O.tnode("g:" + a + b); if (n && n[0]) CC.set(n[0], a + b); })); }
  return CC.has(r) ? O.cname(CC.get(r)) : t_(r);
};
// ---------- the data: the database, or the example class on this device
const api = (name, args = {}) => (S.demo ? Promise.resolve().then(() => DEMO[name](args)) : A().rpc("classroom_" + name, args));
const isMissing = (e) => e && (e.code === "PGRST202" || e.code === "42883" || /could not find the function/i.test(e.message || ""));
function say(e) {
  const m = (e && e.message) || "";
  const M = [[/needs a name/, t_("Please write a name.")], [/no clear answer|no answers|not complete/, t_("Please write the question, at least two different answers, and mark the right one.")], [/map question needs/, t_("Please choose the place on the map.")],
    [/too many tries/, t_("Too many wrong codes. Please try again in an hour.")], [/own class/, t_("This is your own class.")], [/class is full/, t_("This class is full.")], [/between 1 and 60/, t_("A piece of work holds between 1 and 60 questions.")]].find(([r]) => r.test(m));
  return M ? M[1] : t_("That did not work. Check your connection and try again.");
}
async function load(force) {
  if (S.loading || (S.me && !force)) return;
  S.loading = true; S.err = "";
  try {
    if (S.demo) await demoReady();
    S.me = await api("me"); readAt = Date.now();
  } catch (e) {
    if (!S.demo && isMissing(e)) { S.missing = true; S.demo = true; S.loading = false; return load(true); }
    console.warn("classroom", e); S.err = say(e);
  }
  S.loading = false; draw();
}
let readAt = 0; // when the classes were last read: students answer while the teacher has the page open
async function refresh() {
  S.me = await api("me"); readAt = Date.now();
  if (S.view === "class" && S.id && classOf(S.id)) S.cls = await api("class", { p_class: S.id });
}
// run a change, read everything again, draw; the message goes to the toast
async function act(f, done) {
  try { const r = await f(); await refresh(); if (done) O.toast(done); draw(); return r; }
  catch (e) { console.warn("classroom", e); O.toast(say(e)); return null; }
}
const draw = () => { if (O.tab === "classroom") O.renderDash(); };
const top = () => { const b = $("dashBody"); if (b) b.scrollTop = 0; };
async function go(view, id) {
  S.view = view; S.id = id || null; S.form = null; S.side = "";
  if (view === "class") S.cls = null;
  draw(); top();
  if (["home", "class", "student", "course"].includes(view)) { try { await refresh(); } catch (e) { if (view === "class") S.err = say(e); } }
  if (S.view !== view) return;
  if (view === "questions") statsOfMine();
  draw();
}

// ---------- what a class knows, from the answers of its students
function tally(cls) {
  const regions = new Map(), per = new Map(), missed = new Map();
  (cls.members || []).forEach((m) => per.set(m.id, new Map()));
  (cls.results || []).forEach((r) => (r.items || []).forEach((q) => {
    const me = per.get(r.u); if (!me) return;
    if (q.r) {
      regions.set(q.r, (regions.get(q.r) || 0) + 1);
      const x = me.get(q.r) || [0, 0]; x[1]++; if (q.ok) x[0]++; me.set(q.r, x);
    }
    const z = missed.get(q.k || q.q) || { q: q.q, k: q.k, no: 0, n: 0 }; z.n++; if (!q.ok) z.no++; missed.set(q.k || q.q, z);
  }));
  return { regions: [...regions].sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0]), per, missed: [...missed.values()].filter((x) => x.no && x.n >= 2 && x.no / x.n >= 0.3).sort((a, b) => b.no / b.n - a.no / a.n || b.no - a.no) };
}
// "Which place is outlined?" says nothing in a list: the place that is the answer stands behind it
const qText = (k, q) => { const m = /^g:(?:identify|north|west|highest|sub):(.+)$/.exec(k || ""), r = m && O.byId.get(m[1]); return q + (r ? " (" + r[0] + ")" : ""); };
const pct = (x) => Math.round((100 * x[0]) / x[1]);

// ---------- the pages
function nav() {
  const me = S.me || {}, tabs = [];
  if (me.teacher) tabs.push(["home", t_("Classes")], ["courses", t_("Courses")], ["questions", t_("My questions")]);
  if ((me.joined || []).length || me.teacher) tabs.push(["student", me.teacher ? t_("As a student") : t_("My class")]);
  const cur = { class: "home", work: "home", course: "courses", write: "questions" }[S.view] || S.view;
  return tabs.length > 1 ? '<nav class="cr-nav" aria-label="' + esc(t_("Classroom")) + '">' + tabs.map(([k, l]) => '<button type="button" data-cr="go" data-id="' + k + '"' + (k === cur ? ' aria-current="page"' : "") + ">" + l + "</button>").join("") + "</nav>" : "";
}
function demoBar() {
  if (!S.demo) return "";
  return '<div class="cr-demo"><span><b>' + t_("Example class.") + "</b> " + t_("The students are invented. Everything you change stays on this device only.") + "</span>" +
    '<span class="cr-row">' + btn("demo-reset", t_("Start over"), { cls: L }) + (S.missing ? "" : btn("demo-off", t_("Back to my classes"), { cls: L })) + "</span></div>";
}
const head = (title, sub, acts) => '<header class="cr-head"><div><h2>' + title + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + '</div><div class="cr-row">' + (acts || "") + "</div></header>";
const back = (view, label, id) => '<button type="button" class="cr-back" data-cr="go" data-id="' + view + '"' + (id ? ' data-w="' + esc(id) + '"' : "") + ">← " + label + "</button>";

function render() {
  if (!S.demo && !signedIn()) return '<div class="cr">' + guest() + "</div>";
  if (S.err) return '<div class="cr">' + demoBar() + '<p class="lead">' + esc(S.err) + "</p>" + btn("retry", t_("Try again")) + "</div>";
  if (!S.me) { load(); return '<div class="cr"><p class="lead">' + t_("Loading…") + "</p></div>"; }
  if (Date.now() - readAt > 6e4 && !S.form && !S.draft) { readAt = Date.now(); refresh().then(draw, () => {}); }
  const code = pending();
  if (code && !S.demo) return '<div class="cr">' + joinHtml(code) + "</div>";
  if (!S.me.teacher && S.view !== "student") S.view = "student";
  const V = { home, class: classView, work: workView, courses, course: courseView, questions, write, student }[S.view] || home;
  return '<div class="cr">' + demoBar() + nav() + V() + "</div>";
}

// --- all classes
const nextWork = (c) => { const now = today(), dated = c.works.filter((w) => w.due); return dated.find((w) => w.due >= now) || dated[dated.length - 1] || null; };
function todo() {
  const out = [];
  S.me.classes.forEach((c) => {
    const w = nextWork(c), b = btn("class", t_("Open"), { id: c.id });
    if (!c.students) return out.push([t_("Nobody has joined yet. Give your students the code {code}.", { code: c.code }), c.name, b]);
    if (!c.works.some((x) => x.due)) return out.push([t_("No work set yet."), c.name, btn("setwork", t_("Set work"), { id: c.id })]);
    if (w && w.done < c.students) { const n = c.students - w.done; out.push([(n === 1 ? t_("1 student has not done the work for {day}.", { day: fmtD(w.due) }) : t_("{n} students have not done the work for {day}.", { n, day: fmtD(w.due) })), c.name, b]); }
  });
  return out;
}
function home() {
  const cs = S.me.classes, list = todo();
  if (S.form && S.form.kind === "class") return classForm();
  if (!cs.length) return head(t_("My classes"), t_("Make a class, give your students its code, and set the first work."), btn("newclass", t_("New class"), { cls: P })) +
    '<p class="lead">' + t_("You can also look at an example class first.") + " " + btn("demo-on", t_("Open the example"), { cls: L }) + "</p>";
  const n = cs.reduce((a, c) => a + c.students, 0);
  return head(t_("My classes"), (cs.length === 1 ? t_("1 class") : t_("{n} classes", { n: cs.length })) + ", " + nStudents(n) + ".", btn("newclass", t_("New class"), { cls: P })) +
    (list.length ? box(t_("Needs you"), '<ul class="cr-todo">' + list.slice(0, 8).map(([a, b, c]) => "<li><div><b>" + esc(a) + "</b><small>" + esc(b) + "</small></div>" + c + "</li>").join("") + "</ul>") : "") +
    box(t_("All classes"), '<div class="cr-scroll"><table class="cr-t cr-all"><thead><tr>' + [t_("Class"), t_("Students"), t_("Next class"), t_("Next work"), t_("Done")].map((x) => '<th scope="col">' + x + "</th>").join("") + "</tr></thead><tbody>" +
      cs.map((c) => { const w = nextWork(c); return '<tr><th scope="row">' + btn("class", esc(c.name), { id: c.id, cls: "cr-name" }) + "</th><td>" + c.students + "</td><td>" + (c.next_at ? esc(fmtDT(c.next_at)) : "–") + "</td><td>" + (w ? esc(w.title) + "<small>" + esc(fmtD(w.due)) + "</small>" : "–") + "</td><td>" + (w ? t_("{a} of {b}", { a: w.done, b: c.students }) : "–") + "</td></tr>"; }).join("") + "</tbody></table></div>") +
    (S.demo ? "" : '<p class="note">' + btn("demo-on", t_("Open the example class"), { cls: L }) + "</p>");
}
function classForm() {
  const c = S.form.id ? classOf(S.form.id) : {};
  return '<form class="cr-form" data-crf="class"><h2>' + (c.id ? t_("Change the class") : t_("New class")) + "</h2>" +
    "<label>" + t_("Name") + '<input name="name" required maxlength="80" value="' + esc(c.name || "") + '" placeholder="' + esc(t_("Thursday evening class")) + '"></label>' +
    '<div class="cr-two"><label>' + t_("Next class") + '<input name="next" type="datetime-local" value="' + esc(localDT(c.next_at)) + '"></label><label>' + t_("Exam") + '<input name="exam" type="date" value="' + esc(c.exam_on || "") + '"></label></div>' +
    '<div class="cr-row"><button class="' + P + '" type="submit">' + (c.id ? t_("Save") : t_("Make the class")) + "</button>" + btn("cancel", t_("Cancel")) + (c.id ? btn("delclass", t_("Delete this class"), { id: c.id, cls: L + " cr-danger" }) : "") + "</div></form>";
}

// the message a teacher sends to the class. "Your place is paid" only when a school has Premium for this teacher.
const invite = (c) => [t_("Hello everyone,"), t_("our class is now on Open Wine Atlas. Open this link and join with your name:"), location.origin + "/?class=" + c.code,
  (O.plan && O.plan.open && O.plan.why === "class" ? t_("Your place is paid, you only need an account.") : t_("You only need an account.")) + " " + t_("You must be 18 or over.")].join("\n\n");
// --- one class
function classView() {
  const c = classOf(S.id); if (!c) { S.view = "home"; return home(); }
  if (S.form && S.form.kind === "class") return back("class", esc(c.name), c.id) + classForm();
  if (S.form && S.form.kind === "usecourse") return back("class", esc(c.name), c.id) + useCourseForm(c);
  const h = back("home", t_("All classes")) + head(esc(c.name), [nStudents(c.students) + ".", c.next_at ? t_("Next class: {day}.", { day: fmtDT(c.next_at) }) : "", c.exam_on ? t_("Exam: {day}.", { day: fmtD(c.exam_on) }) : ""].filter(Boolean).map(esc).join(" "),
    btn("editclass", t_("Change"), { id: c.id }) + btn("usecourse", t_("Use a course"), { id: c.id }) + btn("setwork", t_("Set work"), { id: c.id, cls: P }));
  const ms = S.cls ? S.cls.members : [];
  const share = box(t_("Join code"), '<p class="cr-code">' + esc(c.code) + '</p><p class="note">' + t_("Students open My atlas, Classroom, and type the code. Or send them the link.") + '</p><div class="cr-row">' + (S.demo ? "" : btn("copymsg", t_("Copy a message for the class"), { id: c.id, cls: ms.length ? "" : P })) + btn("copylink", t_("Copy the link"), { id: c.id }) + (S.demo ? "" : btn("newcode", t_("Make a new code"), { id: c.id, cls: L })) + "</div>");
  if (!S.cls) return h + '<p class="lead">' + t_("Loading…") + "</p>";
  const T = tally(S.cls);
  const cell = (x) => { if (!x) return '<td class="cr-c"><span>–</span></td>'; const p = pct(x); return '<td class="cr-c"><span class="' + (p < 50 ? "lo" : p < 65 ? "mid" : "") + '" title="' + esc(t_("{a} of {b}", { a: x[0], b: x[1] })) + '">' + p + "</span></td>"; };
  const avg = (r) => { const s = [0, 0]; T.per.forEach((m) => { const x = m.get(r); if (x) { s[0] += x[0]; s[1] += x[1]; } }); return s[1] ? pct(s) : "–"; };
  const knows = !ms.length ? "" : box(t_("What the class knows"), (T.regions.length ? "" : '<p class="note">' + t_("This fills in when the first student finishes a piece of work.") + "</p>") +
    '<div class="cr-scroll"><table class="cr-t cr-know"><thead><tr><th scope="col">' + t_("Student") + "</th>" + T.regions.map((r) => '<th scope="col" class="cr-c">' + esc(regionName(r)) + "</th>").join("") + '<th scope="col">' + t_("Last here") + "</th><th></th></tr></thead><tbody>" +
      ms.map((m) => '<tr><th scope="row">' + esc(m.name) + "</th>" + T.regions.map((r) => cell(T.per.get(m.id).get(r))).join("") + "<td>" + esc(ago(m.seen_at)) + "</td><td>" + btn("removestudent", "✕", { id: m.id, cls: "cr-x", aria: t_("Remove {name}", { name: m.name }) }) + "</td></tr>").join("") +
      (T.regions.length ? '</tbody><tfoot><tr><th scope="row">' + t_("Class average") + "</th>" + T.regions.map((r) => '<td class="cr-c">' + avg(r) + "</td>").join("") + "<td></td><td></td></tr></tfoot>" : "</tbody>") + "</table></div>",
    T.regions.length ? '<small>' + t_("Right answers in %. The stronger the colour, the more help is needed.") + "</small>" : "");
  const miss = T.missed.length ? box(t_("Go over again"), '<ul class="cr-miss">' + T.missed.slice(0, 5).map((x) => "<li><span>" + esc(qText(x.k, x.q)) + "</span><b>" + t_("{a} of {b} missed", { a: x.no, b: x.n }) + "</b></li>").join("") + "</ul>" + btn("again", t_("Set these again"), { id: c.id })) : "";
  const works = box(t_("Work"), c.works.length ? c.works.map((w) => workRow(c, w)).join("") : '<p class="note">' + t_("No work set yet.") + "</p>");
  return h + (ms.length ? "" : share) + '<div class="cr-cols"><div>' + (knows || works) + '</div><div>' + miss + (knows ? works : "") + (ms.length ? share : "") + "</div></div>";
}
function workRow(c, w) {
  const open = S.side === w.id, names = open && S.cls ? S.cls.members : [], res = (u) => S.cls.results.find((r) => r.u === u && r.w === w.id);
  return '<div class="cr-w"><button type="button" class="cr-wh" data-cr="side" data-id="' + w.id + '" aria-expanded="' + open + '"><span><b>' + esc(w.title) + "</b><small>" + nQuestions(w.n) + (w.due ? ", " + esc(fmtD(w.due)) : ", " + t_("no day yet")) + "</small></span><span>" + t_("{a} of {b} done", { a: w.done, b: c.students }) + "</span></button>" +
    '<div class="cr-bar"><i style="width:' + (c.students ? (100 * w.done) / c.students : 0).toFixed(0) + '%"></i></div>' +
    (open ? '<div class="cr-wd">' + (names.length ? '<ul class="cr-who">' + names.map((m) => { const r = res(m.id); return "<li><span>" + esc(m.name) + "</span><span>" + (r && r.done_at ? t_("{a} of {b} right", { a: r.best, b: r.total }) + (r.tries > 1 ? ", " + t_("{n} rounds", { n: r.tries }) : "") : r ? t_("Started") : t_("Not opened")) + "</span></li>"; }).join("") + "</ul>" : "") +
      '<label class="cr-in">' + t_("Day") + '<input type="date" data-crd="' + w.id + '" value="' + esc(w.due || "") + '"></label><div class="cr-row">' + btn("editwork", t_("See the questions"), { id: w.id }) + btn("trywork", t_("Try it as a student"), { id: w.id }) + btn("outwork", t_("Take it out of this class"), { id: w.id, cls: L + " cr-danger" }) + "</div></div>" : "") + "</div>";
}
function useCourseForm(c) {
  const ks = S.me.courses.filter((k) => k.works.length), f = S.form, k = ks.find((x) => x.id === f.course) || ks.find((x) => x.id === c.course_id) || ks[0];
  if (!k) return head(t_("Use a course"), t_("You have no course yet. A course is work you prepare once and use in many classes.")) + btn("go", t_("Go to my courses"), { id: "courses", cls: P });
  f.course = k.id;
  const start = f.start || (c.next_at ? iso(new Date(c.next_at)) : today()), every = f.every || 7, have = new Map(c.works.map((w) => [w.id, w.due]));
  const keep = c.course_id === k.id && !f.start && !f.every;
  return '<form class="cr-form" data-crf="usecourse"><h2>' + t_("Use a course in {name}", { name: esc(c.name) }) + "</h2>" +
    '<div class="cr-two"><label>' + t_("Course") + '<select name="course" data-crc="course">' + ks.map((x) => '<option value="' + x.id + '"' + (x === k ? " selected" : "") + ">" + esc(x.name) + "</option>").join("") + "</select></label>" +
    "<label>" + t_("First lesson") + '<input type="date" name="start" data-crc="start" value="' + esc(start) + '"></label><label>' + t_("Then every") + '<select name="every" data-crc="every">' + [[7, t_("week")], [14, t_("two weeks")], [1, t_("day")]].map(([n, l]) => '<option value="' + n + '"' + (+every === n ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label></div>" +
    '<ol class="cr-dates">' + k.works.map((w, i) => "<li><span>" + esc(w.title) + '</span><input type="date" name="d:' + w.id + '" aria-label="' + esc(w.title) + '" value="' + esc(keep ? have.get(w.id) || "" : plusDays(start, i * every)) + '"></li>').join("") + "</ol>" +
    '<p class="note">' + t_("You can change every day by hand. Work without a day stays hidden from the students.") + "</p>" +
    '<div class="cr-row"><button class="' + P + '" type="submit">' + t_("Use this course") + "</button>" + btn("cancel", t_("Cancel")) + "</div></form>";
}

// --- set work: choose, look at the questions, give it to the class
let SCOPES = null;
const LEVELS = [["easy", t_("Easy")], ["medium", t_("Medium")], ["hard", t_("Hard")]];
const KINDS = [["map", t_("Find it on the map")], ["data", t_("Facts about places")], ["lessons", t_("From the lessons")]];
function newDraft(o) {
  S.draft = Object.assign({ id: null, title: "", about: "", course: null, classes: {}, scopes: [], open: "", kinds: ["map", "data"], n: 15, level: "medium", questions: null, busy: false, pickOwn: false }, o);
  S.view = "work"; S.form = null; draw(); top();
  if (!SCOPES) O.loadStudy().then(() => window.OWA_STUDY.workScopes()).then((x) => { SCOPES = x; draw(); }, () => { O.toast(say()); });
}
const scopeName = (k) => { if (!SCOPES) return ""; for (const r of SCOPES.regions) { if (r.k === k) return r.name; const c = r.kids.find((x) => x.k === k); if (c) return c.name; } const s = SCOPES.subjects.find((x) => x.k === k); return s ? s.name : ""; };
const chip = (cr, id, label, on) => '<button type="button" class="cr-chip" data-cr="' + cr + '" data-id="' + esc(String(id)) + '" aria-pressed="' + !!on + '">' + esc(label) + "</button>";
function workView() {
  const d = S.draft; if (!d) { S.view = "home"; return home(); }
  const from = d.course ? back("course", esc((courseOf(d.course) || {}).name || t_("Courses")), d.course) : d.from ? back("class", esc((classOf(d.from) || {}).name || ""), d.from) : back("home", t_("All classes"));
  if (d.questions) return from + reviewView(d);
  if (!SCOPES) return from + '<p class="lead">' + t_("Loading…") + "</p>";
  const reg = SCOPES.regions.find((r) => r.k === d.open);
  return from + head(d.course ? t_("Add a lesson") : t_("Set work"), t_("Choose what to study. The atlas picks the questions, and you can change any of them.")) +
    '<div class="cr-f"><h4>' + t_("Regions") + '</h4><div class="cr-chips">' + SCOPES.regions.map((r) => chip("scope", r.k, r.name, d.scopes.includes(r.k) || r.kids.some((c) => d.scopes.includes(c.k)))).join("") + "</div>" +
      (reg && reg.kids.length ? '<div class="cr-kids"><small>' + t_("All of {region}, or only a part:", { region: esc(reg.name) }) + '</small><div class="cr-chips">' + chip("part", reg.k, t_("All of it"), d.scopes.includes(reg.k)) + reg.kids.map((c) => chip("part", c.k, c.name, d.scopes.includes(c.k))).join("") + "</div></div>" : "") + "</div>" +
    '<div class="cr-f"><h4>' + t_("Subjects") + '</h4><div class="cr-chips">' + SCOPES.subjects.map((r) => chip("subject", r.k, r.name, d.scopes.includes(r.k))).join("") + "</div></div>" +
    '<div class="cr-f"><h4>' + t_("Kind of questions") + '</h4><div class="cr-chips">' + KINDS.map(([k, l]) => chip("kind", k, l, d.kinds.includes(k))).join("") + "</div></div>" +
    '<div class="cr-three"><div class="cr-f"><h4>' + t_("How many") + '</h4><div class="cr-chips">' + [10, 15, 25].map((n) => chip("count", n, String(n), d.n === n)).join("") + '</div></div><div class="cr-f"><h4>' + t_("Level") + '</h4><div class="cr-chips">' + LEVELS.map(([k, l]) => chip("level", k, l, d.level === k)).join("") + "</div></div></div>" +
    '<div class="cr-row">' + btn("make", d.busy ? t_("Picking the questions…") : t_("Pick the questions"), { cls: P, off: d.busy || !d.scopes.length || !d.kinds.length }) + (S.me.questions.length ? btn("onlyown", t_("Only my own questions")) : "") + "</div>";
}
const qLine = (q, i, acts) => '<li><div><b>' + esc(q.q) + "</b><span>" + (q.kind === "find" ? t_("Answer: a tap on the map") : esc(q.options[q.answer]) + '<small> · ' + q.options.filter((_, j) => j !== q.answer).map(esc).join(", ") + "</small>") + "</span>" + (q.own || /^c:/.test(q.k || "") ? '<em>' + t_("Your question") + "</em>" : "") + '</div><div class="cr-row">' + acts(q, i) + "</div></li>";
function reviewView(d) {
  const mine = S.me.questions.filter((q) => !d.questions.some((x) => x.k === "c:" + q.id)), own = d.pickOwn;
  const when = d.course ? "" : '<div class="cr-f"><h4>' + t_("For") + '</h4><ul class="cr-for">' + S.me.classes.map((c) => { const on = Object.prototype.hasOwnProperty.call(d.classes, c.id); return '<li><label><input type="checkbox" data-crk="' + c.id + '"' + (on ? " checked" : "") + "><span>" + esc(c.name) + '</span></label><input type="date" data-crw="' + c.id + '" aria-label="' + esc(t_("Day for {name}", { name: c.name })) + '" value="' + esc(on ? d.classes[c.id] || "" : "") + '"' + (on ? "" : " disabled") + "></li>"; }).join("") + "</ul></div>";
  return head(d.id ? t_("Change the work") : t_("Look at the questions"), nQuestions(d.questions.length) + ". " + t_("Every student gets the same ones.") + (d.id ? " " + t_("Work already done stays as it is.") : "")) +
    '<label class="cr-in cr-wide">' + t_("Name of the work") + '<input maxlength="100" data-crt value="' + esc(d.title) + '"></label>' +
    '<ol class="cr-qs">' + d.questions.map((q, i) => qLine(q, i, () => (d.scopes.length && !/^c:/.test(q.k || "") ? btn("swap", t_("Another one"), { id: i, cls: L }) : "") + btn("drop", "✕", { id: i, cls: "cr-x", aria: t_("Remove this question") }))).join("") + "</ol>" +
    '<div class="cr-row">' + (mine.length ? btn("ownlist", own ? t_("Close my questions") : t_("Add my own questions"), {}) : "") + btn("trydraft", t_("Try it as a student"), { off: !d.questions.length }) + (d.id ? "" : btn("restart", t_("Choose again"), { cls: L })) + "</div>" +
    (own && mine.length ? '<ul class="cr-qs cr-own">' + mine.map((q) => qLine(q, 0, () => btn("addown", t_("Add"), { id: q.id }))).join("") + "</ul>" : "") + when +
    '<div class="cr-row">' + btn("give", d.id ? t_("Save") : d.course ? t_("Add to the course") : t_("Give it to the class"), { cls: P, off: !d.questions.length }) + "</div>";
}

// --- courses
function courses() {
  const ks = S.me.courses;
  return head(t_("My courses"), t_("Prepare a course once and use it in as many classes as you like, each with its own days."), "") +
    '<form class="cr-inline" data-crf="course"><input name="name" maxlength="80" required aria-label="' + esc(t_("Name of the course")) + '" placeholder="' + esc(t_("Classic regions")) + '"><button class="' + P + '" type="submit">' + t_("New course") + "</button></form>" +
    (ks.length ? '<ul class="cr-todo cr-boxed">' + ks.map((k) => "<li><div><b>" + esc(k.name) + "</b><small>" + (k.works.length === 1 ? t_("1 lesson") : t_("{n} lessons", { n: k.works.length })) + ", " + (k.classes.length === 1 ? t_("used in 1 class") : t_("used in {n} classes", { n: k.classes.length })) + "</small></div>" + btn("course", t_("Open"), { id: k.id }) + "</li>").join("") + "</ul>" : "");
}
function courseView() {
  const k = courseOf(S.id); if (!k) { S.view = "courses"; return courses(); }
  const cs = k.classes.map(classOf).filter(Boolean), due = (c, w) => { const x = c.works.find((y) => y.id === w.id); return x ? (x.due ? fmtD(x.due) : t_("no day yet")) : "–"; };
  return back("courses", t_("My courses")) + head(esc(k.name), cs.length ? t_("Used in {names}.", { names: cs.map((c) => esc(c.name)).join(", ") }) : t_("Not used in a class yet. Open a class and press “Use a course”."), btn("renamecourse", t_("Rename"), { id: k.id }) + btn("addlesson", t_("Add a lesson"), { id: k.id, cls: P })) +
    (S.form && S.form.kind === "rename" ? '<form class="cr-inline" data-crf="rename"><input name="name" maxlength="80" required aria-label="' + esc(t_("Name of the course")) + '" value="' + esc(k.name) + '"><button class="' + P + '" type="submit">' + t_("Save") + "</button></form>" : "") +
    (k.works.length ? '<section class="cr-box"><div class="cr-scroll"><table class="cr-t cr-plan"><thead><tr><th></th><th scope="col">' + t_("Lesson") + "</th>" + cs.map((c) => '<th scope="col">' + esc(c.name) + "</th>").join("") + "<th></th></tr></thead><tbody>" +
      k.works.map((w, i) => "<tr><td>" + (i + 1) + '</td><th scope="row">' + btn("editwork", esc(w.title), { id: w.id, cls: "cr-name" }) + "<small>" + nQuestions(w.n) + "</small></th>" + cs.map((c) => "<td>" + esc(due(c, w)) + "</td>").join("") + '<td><div class="cr-row cr-end">' + btn("up", "↑", { id: i, cls: "cr-x", off: !i, aria: t_("Move up") }) + btn("down", "↓", { id: i, cls: "cr-x", off: i === k.works.length - 1, aria: t_("Move down") }) + btn("dellesson", "✕", { id: w.id, cls: "cr-x", aria: t_("Delete this lesson") }) + "</div></td></tr>").join("") +
      "</tbody></table></div></section><p class=\"note\">" + t_("Change a lesson here and it changes in every class. Work that students have already done stays as it is.") + "</p>" : '<p class="lead">' + t_("No lessons yet. Add the first one.") + "</p>") +
    "<p>" + btn("delcourse", t_("Delete this course"), { id: k.id, cls: L + " cr-danger" }) + "</p>";
}

// --- the teacher's own questions
let STATS = new Map();
async function statsOfMine() {
  const m = new Map();
  try {
    for (const c of S.me.classes) {
      const x = await api("class", { p_class: c.id });
      x.results.forEach((r) => (r.items || []).forEach((q) => { if (/^c:/.test(q.k || "")) { const s = m.get(q.k) || [0, 0, new Set()]; s[1]++; if (q.ok) s[0]++; s[2].add(c.id); m.set(q.k, s); } }));
    }
    STATS = m; if (S.view === "questions") draw();
  } catch (e) { /* the list stands without the numbers */ }
}
function questions() {
  const qs = S.me.questions;
  return head(t_("My questions"), t_("Your own questions, for your classes only."), btn("write", t_("Write a question"), { cls: P })) +
    (qs.length ? '<section class="cr-box"><div class="cr-scroll"><table class="cr-t"><thead><tr>' + [t_("Question"), t_("Answer"), t_("Right answers"), ""].map((x) => '<th scope="col">' + x + "</th>").join("") + "</tr></thead><tbody>" +
      qs.map((q) => { const s = STATS.get("c:" + q.id); return '<tr><th scope="row">' + btn("write", esc(q.q), { id: q.id, cls: "cr-name" }) + "</th><td>" + (q.kind === "find" ? t_("On the map") : esc(q.options[q.answer])) + "</td><td>" + (s ? pct(s) + "%<small>" + t_("{n} answers", { n: s[1] }) + "</small>" : "–") + "</td><td>" + btn("delquestion", "✕", { id: q.id, cls: "cr-x", aria: t_("Delete this question") }) + "</td></tr>"; }).join("") + "</tbody></table></div></section>" +
      '<p class="note">' + t_("To use them: set work, then “Add my own questions”. A question with very few right answers may be hard, or not clear.") + "</p>" : '<p class="lead">' + t_("Write your first question. You choose the answers, the place on the map and the explanation.") + "</p>");
}
function write() {
  const f = S.form, mc = f.mode === "mc", rec = f.place ? O.recOf(f.place) : null;
  return back("questions", t_("My questions")) + '<form class="cr-form cr-write" data-crf="question"><h2>' + (f.id ? t_("Change the question") : t_("Write a question")) + "</h2>" +
    '<div class="cr-chips" role="group" aria-label="' + esc(t_("Kind of question")) + '">' + chip("mode", "mc", t_("Choose the answer"), mc) + chip("mode", "find", t_("Find it on the map"), !mc) + "</div>" +
    (mc ? "<label>" + t_("Question") + '<textarea name="q" rows="2" maxlength="400" required>' + esc(f.q) + "</textarea></label>" +
      '<fieldset><legend>' + t_("Answers. Mark the right one.") + "</legend>" + f.options.map((o, i) => '<div class="cr-opt"><input type="radio" name="right" value="' + i + '"' + (f.answer === i ? " checked" : "") + ' aria-label="' + esc(t_("Answer {n} is right", { n: i + 1 })) + '"><input name="o' + i + '" maxlength="200" value="' + esc(o) + '" aria-label="' + esc(t_("Answer {n}", { n: i + 1 })) + '"></div>').join("") + "</fieldset>" : "") +
    '<div class="cr-place"><span>' + (mc ? t_("Place on the map (if there is one)") : t_("The place to find")) + "</span>" + (rec ? '<p class="cr-picked"><b>' + esc(rec[0]) + "</b> <small>" + esc(O.kindOf({ rank: rec[4], level: rec[3], country: rec[2] }) + ", " + O.cname(rec[2])) + "</small> " + btn("unplace", t_("Change"), { cls: L }) + "</p>"
      : '<input type="search" id="cr-psearch" autocomplete="off" aria-label="' + esc(t_("Search a place")) + '" placeholder="' + esc(t_("Type a name: Vosne-Romanée, Barbaresco")) + '"><div id="cr-plist"></div>') + "</div>" +
    "<label>" + t_("Why is it right?") + '<textarea name="explain" rows="2" maxlength="600" placeholder="' + esc(t_("Students read this after they answer.")) + '">' + esc(f.explain) + "</textarea></label>" +
    "<label>" + t_("Where can it be checked?") + '<input name="src" maxlength="300" value="' + esc(f.src) + '" placeholder="' + esc(t_("A book, a law, a website")) + '"></label>' +
    '<p class="note">' + t_("Please use your own words. Do not copy questions from a book or a course.") + "</p>" +
    '<div class="cr-row"><button class="' + P + '" type="submit">' + t_("Save") + "</button>" + (f.id ? "" : '<button class="cr-b" type="submit" value="more">' + t_("Save and write another") + "</button>") + btn("tryquestion", t_("Try it as a student")) + "</div></form>";
}
const blankQ = (q) => ({ kind: "question", id: (q && q.id) || null, mode: (q && q.kind) || "mc", q: (q && q.q) || "", options: [0, 1, 2, 3].map((i) => (q && q.options && q.options[i]) || ""), answer: q && q.answer != null ? q.answer : 0, explain: (q && q.explain) || "", place: (q && q.place) || null, src: (q && q.src) || "" });
// what is in the form now, kept while the page is drawn again
function readQ() {
  const el = document.querySelector('[data-crf="question"]'), f = S.form; if (!el || !f) return;
  ["q", "explain", "src"].forEach((k) => { if (el.elements[k]) f[k] = el.elements[k].value; });
  f.options = f.options.map((o, i) => (el.elements["o" + i] ? el.elements["o" + i].value : o));
  const r = el.querySelector('input[name="right"]:checked'); if (r) f.answer = +r.value;
}
function questionOf(f) {
  const rec = f.place ? O.recOf(f.place) : null, r = f.place ? window.OWA_STUDY.regionOf(f.place) : "";
  const base = { own: true, explain: f.explain.trim(), src: f.src.trim(), place: f.place || "", r };
  if (f.mode === "find") { const p = O.pathOf(f.place || ""); return Object.assign(base, { kind: "find", map: "find", frame: p.length > 1 ? p[p.length - 2] : "", q: rec ? t_("Find {name} on the map.", { name: rec[0] }) : "" }); }
  const right = (f.options[f.answer] || "").trim(), options = f.options.map((x) => x.trim()).filter(Boolean);
  return Object.assign(base, { kind: "mc", q: f.q.trim(), options, answer: right ? options.indexOf(right) : -1 });
}

// --- the student
const CODE = "classroom.code";
function pending(set) {
  try { if (set !== undefined) { if (set) sessionStorage.setItem(CODE, set); else sessionStorage.removeItem(CODE); } return sessionStorage.getItem(CODE) || ""; } catch (e) { return ""; }
}
function guest() {
  return head(t_("Classroom"), t_("Join your class with the code from your teacher.")) + (pending() ? '<p class="cr-code">' + esc(pending()) + "</p>" : "") + '<p class="lead">' + t_("You need an atlas account, so your answers are saved for your class.") + "</p>" + btn("signin", t_("Sign in or create an account"), { cls: P });
}
function joinHtml(code) {
  const l = S.look;
  if (!l || l.code !== code) {
    api("look", { p_code: code }).then((x) => { S.look = Object.assign({ code }, x); draw(); }, (e) => { S.look = { code, err: say(e) }; draw(); });
    return '<p class="lead">' + t_("Looking for your class…") + "</p>";
  }
  if (l.err || !l.found) return head(t_("Classroom"), esc(l.err || t_("There is no class with the code {code}. Please check it with your teacher.", { code }))) + btn("nocode", t_("Type the code again"), { cls: P });
  if (l.mine) return head(esc(l.name), t_("This is your own class.")) + btn("nocode", t_("Go to my classes"), { cls: P });
  if (l.member) return head(esc(l.name), t_("You are already in this class.")) + btn("nocode", t_("Open my class"), { cls: P });
  const p = (A() && A().profile && A().profile()) || {};
  return '<form class="cr-form" data-crf="join"><h2>' + esc(l.name) + "</h2>" + (l.teacher ? '<p class="lead">' + t_("Your teacher: {name}", { name: esc(l.teacher) }) + "</p>" : "") +
    "<label>" + t_("Your name in this class") + '<input name="name" required maxlength="60" value="' + esc(p.display_name || "") + '"></label>' +
    '<p class="note">' + t_("Your teacher sees this name, when you were last here and your answers to the work of this class. Your notes, tastings and everything else in your atlas stay private. You can leave at any time, and your answers are deleted with it.") + ' <a href="/privacy#classroom" target="_blank" rel="noopener">' + t_("Privacy") + "</a></p>" +
    '<div class="cr-row"><button class="' + P + '" type="submit">' + t_("Join the class") + "</button>" + btn("nocode", t_("Cancel")) + "</div></form>";
}
const codeForm = () => '<form class="cr-inline" data-crf="code"><input name="code" required maxlength="24" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="' + esc(t_("Class code")) + '" placeholder="VOUGEOT-K7M2A"><button class="' + P + '" type="submit">' + t_("Join") + "</button></form>";
function student() {
  const js = S.me.joined || [];
  const one = (c) => {
    const now = today(), todoW = c.works.filter((w) => !w.done_at), done = c.works.filter((w) => w.done_at);
    const row = (w) => '<li><div><b>' + esc(w.title) + "</b><small>" + nQuestions(w.n) + ", " + (w.done_at ? t_("{a} of {b} right", { a: w.best, b: w.total }) : (w.due < now ? t_("was due {day}", { day: esc(fmtD(w.due)) }) : w.due === now ? t_("due today") : t_("due {day}", { day: esc(fmtD(w.due)) }))) + "</small></div>" + btn("start", w.done_at ? t_("Again") : t_("Start"), { id: c.id, w: w.id, cls: w.done_at ? "cr-b" : P }) + "</li>";
    return head(esc(c.name), [c.teacher ? t_("With {name}.", { name: c.teacher }) : "", c.next_at ? t_("Next class: {day}.", { day: fmtDT(c.next_at) }) : "", c.exam_on ? t_("Exam: {day}.", { day: fmtD(c.exam_on) }) : ""].filter(Boolean).map(esc).join(" ")) +
      box(t_("Work to do"), todoW.length ? '<ul class="cr-todo">' + todoW.map(row).join("") + "</ul>" : '<p class="note">' + t_("Nothing to do right now.") + "</p>") +
      (done.length ? box(t_("Done"), '<ul class="cr-todo">' + done.map(row).join("") + "</ul>") : "") +
      '<p class="note">' + t_("Your teacher sees your answers to this work. Your notes and tastings stay private.") + " " + (S.demo ? "" : btn("leave", t_("Leave this class"), { id: c.id, cls: L })) + "</p>";
  };
  return js.map(one).join("<hr>") + (S.demo ? "" : (js.length ? "<hr>" : "") + head(js.length ? t_("Join another class") : t_("Join your class"), t_("Type the code from your teacher.")) + codeForm());
}

// ---------- playing: the quiz closes the panel, and comes back to it
async function play(cid, w) {
  O.toast(t_("Preparing your questions…"));
  try {
    const x = await api("start", { p_class: cid, p_work: w });
    await O.loadStudy();
    window.OWA_STUDY.playWork(x.title, x.questions, {
      back: () => { S.view = "student"; O.openDash("classroom"); },
      done: async (rights) => {
        try {
          const r = await api("finish", { p_class: cid, p_work: w, p_stamp: x.stamp, p_rights: rights });
          S.me = await api("me"); draw();
          return r.saved ? t_("Saved for your class.") : t_("Your teacher changed this work while you were answering. Please do it once more.");
        } catch (e) { console.warn("classroom", e); return t_("This round could not be saved. Check your connection and do it once more."); }
      },
    });
  } catch (e) { console.warn("classroom", e); O.toast(say(e)); }
}
// the teacher's own look at a work: nothing is written down
async function rehearse(title, qs) {
  await O.loadStudy();
  window.OWA_STUDY.playWork(title || t_("Work"), qs, { back: () => O.openDash("classroom"), done: async () => t_("A try of your own. Nothing was saved.") });
}

// ---------- what the buttons do
function copy(txt, msg) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => O.toast(msg), () => O.toast(txt)); }
const CONFIRM = new Map();
// a second press within four seconds does it: no browser dialogs
function sure(b, key, f) {
  if (CONFIRM.get(key) > Date.now()) { CONFIRM.delete(key); return f(); }
  CONFIRM.set(key, Date.now() + 4000);
  const t = b.textContent; b.textContent = t_("Press again to confirm"); b.classList.add("cr-sure");
  setTimeout(() => { if (b.isConnected) { b.textContent = t; b.classList.remove("cr-sure"); } }, 4000);
}
const autoTitle = (d) => d.scopes.map(scopeName).filter(Boolean).slice(0, 3).join(", ");
async function makeQs(n, not) { const d = S.draft; await O.loadStudy(); return window.OWA_STUDY.makeWork({ scopes: d.scopes, kinds: d.kinds, n, diff: d.level, not }); }
const ACT = {
  go: (b, id) => (id === "class" || id === "course" ? go(id, b.dataset.w) : go(id)),
  retry: () => { S.err = ""; S.me = null; load(true); },
  signin: () => O.openDash("account"),
  "demo-on": () => { S.demo = true; O.store.set(DEMO_ON, "1"); S.me = null; S.view = "home"; draw(); },
  "demo-off": () => { S.demo = false; O.store.set(DEMO_ON, "0"); S.me = null; S.view = "home"; draw(); },
  "demo-reset": (b) => sure(b, "reset", () => { try { localStorage.removeItem(DEMO_KEY); } catch (e) {} DB = null; S.me = null; S.view = "home"; draw(); }),
  class: (b, id) => go("class", id),
  course: (b, id) => go("course", id),
  newclass: () => { S.form = { kind: "class" }; draw(); top(); },
  editclass: (b, id) => { S.form = { kind: "class", id }; draw(); top(); },
  usecourse: () => { S.form = { kind: "usecourse" }; draw(); top(); },
  cancel: () => { S.form = null; draw(); },
  delclass: (b, id) => sure(b, id, () => { S.form = null; S.view = "home"; act(() => api("delete_class", { p_class: id }), t_("Class deleted.")); }),
  copylink: (b, id) => copy(location.origin + "/?class=" + classOf(id).code, t_("Link copied.")),
  copymsg: (b, id) => copy(invite(classOf(id)), t_("Message copied.")),
  newcode: (b, id) => sure(b, "code" + id, () => act(() => api("new_class_code", { p_class: id }), t_("New code. The old one no longer works."))),
  removestudent: (b, id) => sure(b, id, () => act(() => api("remove", { p_class: S.id, p_user: id }))),
  side: (b, id) => { S.side = S.side === id ? "" : id; draw(); },
  setwork: (b, id) => { const c = classOf(id); newDraft({ from: id, classes: { [id]: c.next_at && new Date(c.next_at) > new Date() ? iso(new Date(c.next_at)) : plusDays(today(), 7) } }); },
  addlesson: (b, id) => newDraft({ course: id }),
  async editwork(b, id) {
    try { const w = await api("work", { p_work: id }); newDraft({ id: w.id, title: w.title, about: w.about || "", course: w.course_id, from: S.view === "class" ? S.id : null, questions: w.questions, classes: Object.fromEntries(w.classes.map((c) => [c.id, c.due || ""])) }); }
    catch (e) { O.toast(say(e)); }
  },
  async trywork(b, id) { try { const w = await api("work", { p_work: id }); rehearse(w.title, w.questions); } catch (e) { O.toast(say(e)); } },
  outwork: (b, id) => sure(b, "out" + id, () => act(() => api("set_date", { p_class: S.id, p_work: id, p_due: null, p_remove: true }), t_("Taken out of this class."))),
  async again() {
    // the questions most students missed, taken from the work they were in
    const keys = new Set(tally(S.cls).missed.slice(0, 10).map((x) => x.k)), qs = [];
    try { for (const w of classOf(S.id).works) { const x = await api("work", { p_work: w.id }); x.questions.forEach((q) => { if (keys.has(q.k) && !qs.some((y) => y.k === q.k)) qs.push(q); }); } } catch (e) { return O.toast(say(e)); }
    if (!qs.length) return O.toast(t_("These questions are no longer in the work of this class."));
    const c = classOf(S.id); newDraft({ from: S.id, title: t_("Go over again"), questions: qs, classes: { [S.id]: c.next_at && new Date(c.next_at) > new Date() ? iso(new Date(c.next_at)) : plusDays(today(), 7) } });
  },
  scope: (b, k) => { const d = S.draft, r = SCOPES.regions.find((x) => x.k === k), any = d.scopes.includes(k) || r.kids.some((c) => d.scopes.includes(c.k));
    if (any && d.open === k) { d.scopes = d.scopes.filter((x) => x !== k && !r.kids.some((c) => c.k === x)); d.open = ""; } else { if (!any) d.scopes.push(k); d.open = k; } draw(); },
  part: (b, k) => { const d = S.draft, r = SCOPES.regions.find((x) => x.k === d.open), kids = r.kids.map((c) => c.k);
    if (k === r.k) d.scopes = d.scopes.filter((x) => !kids.includes(x) && x !== r.k).concat([r.k]);
    else { d.scopes = d.scopes.filter((x) => x !== r.k); d.scopes = d.scopes.includes(k) ? d.scopes.filter((x) => x !== k) : d.scopes.concat([k]); if (!d.scopes.some((x) => kids.includes(x))) d.scopes.push(r.k); } draw(); },
  subject: (b, k) => { const d = S.draft; d.scopes = d.scopes.includes(k) ? d.scopes.filter((x) => x !== k) : d.scopes.concat([k]); if (d.scopes.includes(k) && !d.kinds.includes("lessons")) d.kinds.push("lessons"); draw(); },
  kind: (b, k) => { const d = S.draft; d.kinds = d.kinds.includes(k) ? d.kinds.filter((x) => x !== k) : d.kinds.concat([k]); draw(); },
  count: (b, n) => { S.draft.n = +n; draw(); },
  level: (b, k) => { S.draft.level = k; draw(); },
  async make() {
    const d = S.draft; d.busy = true; draw();
    try {
      const qs = await makeQs(d.n);
      if (!qs.length) { O.toast(t_("Not enough questions here. Add a region, or another kind of question.")); d.busy = false; return draw(); }
      if (qs.length < d.n) O.toast(t_("Only {n} questions fit this choice.", { n: qs.length }));
      d.questions = qs; if (!d.title) d.title = autoTitle(d);
    } catch (e) { console.warn("classroom", e); O.toast(say(e)); }
    d.busy = false; draw(); top();
  },
  onlyown: () => { const d = S.draft; d.scopes = []; d.questions = []; d.pickOwn = true; draw(); top(); },
  restart: () => { S.draft.questions = null; S.draft.pickOwn = false; draw(); },
  async swap(b, i) { const d = S.draft; b.disabled = true; try { const [q] = await makeQs(1, d.questions.map((x) => x.k)); if (q) d.questions[+i] = q; else O.toast(t_("No other question fits this choice.")); } catch (e) { O.toast(say(e)); } draw(); },
  drop: (b, i) => { S.draft.questions.splice(+i, 1); draw(); },
  ownlist: () => { S.draft.pickOwn = !S.draft.pickOwn; draw(); },
  addown: (b, id) => { const { id: x, ...q } = S.me.questions.find((y) => y.id === id); S.draft.questions.push(Object.assign({}, q, { k: "c:" + x })); draw(); },
  trydraft: () => rehearse(S.draft.title, S.draft.questions),
  async give() {
    const d = S.draft, title = d.title.trim() || autoTitle(d);
    if (!title) return O.toast(t_("Please write a name for the work."));
    const cs = d.course ? null : Object.entries(d.classes).map(([id, due]) => ({ id, due }));
    if (cs && (!cs.length || cs.some((c) => !c.due))) return O.toast(t_("Choose a class and a day."));
    const p = { id: d.id, title, about: d.kinds.join(","), course_id: d.course, questions: d.questions };
    if (cs) p.classes = cs;
    const r = await act(() => api("save_work", { p }), d.id ? t_("Saved.") : d.course ? t_("Added to the course.") : t_("Your students can see it now."));
    if (r) { S.draft = null; if (d.course) go("course", d.course); else go("class", d.from && classOf(d.from) ? d.from : cs[0].id); }
  },
  renamecourse: () => { S.form = { kind: "rename" }; draw(); },
  up: (b, i) => move(+i, -1), down: (b, i) => move(+i, 1),
  dellesson: (b, id) => sure(b, id, () => act(() => api("delete_work", { p_work: id }), t_("Lesson deleted in every class."))),
  delcourse: (b, id) => sure(b, id, () => { S.view = "courses"; act(() => api("delete_course", { p_course: id }), t_("Course deleted.")); }),
  write: (b, id) => { S.form = blankQ(id ? S.me.questions.find((q) => q.id === id) : null); S.view = "write"; O.loadStudy(); draw(); top(); },
  mode: (b, k) => { readQ(); S.form.mode = k; draw(); },
  place: (b, id) => { readQ(); S.form.place = id; draw(); },
  unplace: () => { readQ(); S.form.place = null; draw(); const i = $("cr-psearch"); if (i) i.focus(); },
  async tryquestion() { readQ(); await O.loadStudy(); const q = questionOf(S.form); if (q.kind === "mc" ? q.q.length < 3 || q.options.length < 2 || q.answer < 0 : !q.place) return O.toast(say({ message: q.kind === "mc" ? "not complete" : "map question needs" })); rehearse(t_("Your question"), [Object.assign({ k: "c:try" }, q)]); },
  delquestion: (b, id) => sure(b, id, () => act(() => api("delete_question", { p_question: id }), t_("Question deleted. Work that uses it keeps its copy."))),
  start: (b, id) => play(id, b.dataset.w),
  leave: (b, id) => sure(b, "leave" + id, () => act(() => api("leave", { p_class: id }), t_("You left the class. Your answers were deleted."))),
  nocode: () => { pending(""); S.look = null; S.view = S.me && S.me.teacher ? "home" : "student"; draw(); },
};
function move(i, by) {
  const k = courseOf(S.id), o = k.works.map((w) => w.id); [o[i], o[i + by]] = [o[i + by], o[i]];
  act(() => api("save_course", { p: { id: k.id, name: k.name, order: o } }));
}
const FORMS = {
  class(f) {
    const id = S.form.id, next = f.next.value ? new Date(f.next.value).toISOString() : "";
    act(() => api("save_class", { p: { id, name: f.name.value, next_at: next, exam_on: f.exam.value } }), id ? t_("Saved.") : t_("Your class is ready.")).then((r) => { if (r) { S.form = null; go("class", r); } });
  },
  usecourse(f) {
    const dates = {}; [...f.elements].forEach((x) => { if (/^d:/.test(x.name) && x.value) dates[x.name.slice(2)] = x.value; });
    const cid = S.id; act(() => api("use_course", { p_class: cid, p_course: f.course.value, p_dates: dates }), t_("The course is in your class.")).then((r) => { if (r !== null) go("class", cid); });
  },
  course(f) { act(() => api("save_course", { p: { name: f.name.value } })).then((id) => { if (id) go("course", id); }); },
  rename(f) { const k = courseOf(S.id); act(() => api("save_course", { p: { id: k.id, name: f.name.value } }), t_("Saved.")).then((r) => { if (r) { S.form = null; draw(); } }); },
  async question(f, more) {
    readQ(); await O.loadStudy();
    const id = S.form.id, q = questionOf(S.form);
    const r = await act(() => api("save_question", { p: Object.assign({ id }, q) }), t_("Question saved."));
    if (r) { if (more) { S.form = blankQ(); draw(); top(); } else go("questions"); }
  },
  code(f) { S.look = null; pending(f.code.value.trim().toUpperCase()); draw(); },
  join(f) {
    const code = pending();
    act(() => api("join", { p_code: code, p_name: f.name.value })).then((r) => { if (r && r.found) { pending(""); S.look = null; S.view = "student"; if (O.setClassroom) O.setClassroom(true); O.toast(t_("Welcome to your class.")); draw(); } });
  },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest(".cr [data-cr]"); if (!b || b.disabled) return;
  const f = ACT[b.dataset.cr]; if (f) { e.preventDefault(); f(b, b.dataset.id); }
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest && e.target.closest("[data-crf]"); if (!f) return;
  e.preventDefault(); FORMS[f.dataset.crf](f, e.submitter && e.submitter.value === "more");
});
document.addEventListener("change", (e) => {
  const x = e.target; if (!x.closest || !x.closest(".cr")) return; const d = x.dataset;
  if (d.crd) act(() => api("set_date", { p_class: S.id, p_work: d.crd, p_due: x.value || null, p_remove: false }), t_("Saved."));
  else if (d.crk) { const D = S.draft.classes; if (x.checked) { const c = classOf(d.crk); D[d.crk] = c.next_at && new Date(c.next_at) > new Date() ? iso(new Date(c.next_at)) : plusDays(today(), 7); } else delete D[d.crk]; draw(); }
  else if (d.crw) S.draft.classes[d.crw] = x.value;
  else if (d.crc) { S.form[d.crc] = x.value; if (d.crc === "course") { S.form.start = S.form.every = ""; } draw(); }
});
document.addEventListener("input", (e) => {
  const x = e.target; if (!x.closest || !x.closest(".cr")) return;
  if ("crt" in x.dataset) S.draft.title = x.value;
  else if (x.id === "cr-psearch") {
    const hits = O.search(x.value).filter((r) => r && r[1] && O.byId.has(r[1])).slice(0, 7);
    $("cr-plist").innerHTML = hits.map((r) => btn("place", "<b>" + esc(r[0]) + "</b> <small>" + esc(O.kindOf({ rank: r[4], level: r[3], country: r[2] }) + ", " + O.cname(r[2])) + "</small>", { id: r[1], cls: "cr-hit" })).join("");
  }
});
window.addEventListener("owa:auth", () => { if (!S.demo || S.missing) { S.me = null; S.missing = false; S.demo = O.store.get(DEMO_ON) === "1"; S.look = null; S.view = "home"; draw(); } });

// ---------- the example class: the same answers the database gives, from this device
let DB = null;
const uid = () => "x" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const keep = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(DB)); } catch (e) {} };
const now = () => new Date().toISOString();
const NAMES = ["Anna K.", "Ben R.", "Chiara M.", "David O.", "Elif T.", "Fabian S.", "Grace L.", "Hugo P.", "Ines V.", "Jonas W.", "Keiko N.", "Luca F."];
const SKILL = [.82, .66, .88, .45, .74, .62, .8, .68, .78, .54, .87, .7];
async function demoReady() {
  if (DB) return;
  try { DB = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) { DB = null; }
  if (DB && DB.v === 1) return;
  await O.loadStudy();
  const X = window.OWA_STUDY, sc = await X.workScopes(), all = sc.regions.flatMap((r) => [r, ...r.kids]);
  const L = [/^c[oô]te de nuits/i, /^bordeaux/i, /^champagne/i, /^(piemonte|piedmont)/i, "g:ES", /^mosel/i]
    .map((m) => all.find((x) => (typeof m === "string" ? x.k === m : m.test(x.name)))).filter(Boolean).map((x) => [x.name, x.k]);
  const works = [], course = uid(), now0 = new Date();
  for (const [i, [title, k]] of L.entries()) {
    const qs = await X.makeWork({ scopes: [k], kinds: ["map", "data", "lessons"], n: 12, diff: "medium" });
    if (qs.length) works.push({ id: uid(), title, about: "", course_id: course, pos: i, updated_at: now(), questions: qs });
  }
  const until = (wd) => (wd - now0.getDay() + 7) % 7 || 7, thu = until(4), sat = until(6);
  const at = (days, h) => { const d = new Date(now0); d.setDate(d.getDate() + days); d.setHours(h, 30, 0, 0); return d.toISOString(); }, day = (n) => plusDays(today(), n);
  const A1 = { id: uid(), name: t_("Thursday evening class"), code: "VOUGEOT-K7M2A", next_at: at(thu, 18), exam_on: day(86), course_id: course }, B1 = { id: uid(), name: t_("Weekend intensive"), code: "BAROLO-P4T8W", next_at: at(sat, 9), exam_on: null, course_id: course };
  DB = { v: 1, classes: [A1, B1], courses: [{ id: course, name: t_("Classic regions") }], works, dates: [], members: {}, results: [],
    questions: [{ id: uid(), own: true, kind: "mc", q: t_("Which of these Grands Crus lies in Vosne-Romanée?"), options: ["Chambertin", "La Tâche", "Musigny", "Corton"], answer: 1, explain: t_("La Tâche is in Vosne-Romanée. Chambertin is in Gevrey-Chambertin, Musigny in Chambolle-Musigny and Corton in the Côte de Beaune."), src: "INAO", place: "", r: "Bourgogne" }] };
  // a generator with a fixed start, so the example looks the same each time
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  works.forEach((w, i) => { DB.dates.push({ c: A1.id, w: w.id, due: day(thu - 7 * (3 - i)) }, { c: B1.id, w: w.id, due: day(sat + 7 * i) }); });
  [[A1, NAMES], [B1, NAMES.slice(0, 5).map((n) => n.replace(/^(\w+) .*/, "$1") + " M.")]].forEach(([c, names], ci) => {
    DB.members[c.id] = names.map((name, i) => ({ id: uid(), name, joined_at: at(-30, 9), seen_at: at(-[0, 0, 1, 6, 0, 2, 0, 1, 0, 3, 0, 1][i], 8) }));
    works.forEach((w, wi) => {
      if (ci ? wi > 0 : wi > 3) return;
      DB.members[c.id].forEach((m, i) => {
        if ((wi === 3 && !ci && [1, 3, 5, 9, 11].includes(i)) || (ci && i > 2)) return;
        const hard = [0, .04, -.08, .14, 0, 0][wi], items = w.questions.map((q, qi) => ({ k: q.k, q: q.q, r: q.r, ok: rnd() < SKILL[i] - hard - (qi % 5 === 3 ? .28 : 0) + .06 })), n = items.filter((x) => x.ok).length;
        DB.results.push({ c: c.id, u: m.id, w: w.id, opened_at: at(-3, 8), done_at: at(-3, 9), last_at: at(-3, 9), tries: 1, best: n, total: items.length, items });
      });
    });
  });
  DB.members[A1.id].push({ id: "me", name: t_("You"), joined_at: now(), seen_at: now() });
  keep();
}
const bad = (m) => { throw new Error(m); };
const workOf = (id) => DB.works.find((w) => w.id === id) || bad("no such work");
const DEMO = {
  me() {
    const cw = (c) => DB.dates.filter((d) => d.c === c.id).map((d) => ({ d, w: workOf(d.w) })).sort((a, b) => (a.d.due || "9").localeCompare(b.d.due || "9") || a.w.pos - b.w.pos);
    const res = (c, w, u) => DB.results.find((r) => r.c === c && r.w === w && r.u === u);
    return { teacher: true, name: t_("You"),
      classes: DB.classes.map((c) => ({ ...c, students: DB.members[c.id].length, works: cw(c).map(({ d, w }) => ({ id: w.id, title: w.title, due: d.due, n: w.questions.length, done: DB.results.filter((r) => r.c === c.id && r.w === w.id && r.done_at).length })) })),
      courses: DB.courses.map((k) => ({ ...k, classes: DB.classes.filter((c) => c.course_id === k.id).map((c) => c.id), works: DB.works.filter((w) => w.course_id === k.id).sort((a, b) => a.pos - b.pos).map((w) => ({ id: w.id, title: w.title, about: w.about, n: w.questions.length })) })),
      questions: DB.questions.slice(),
      joined: DB.classes.filter((c) => DB.members[c.id].some((m) => m.id === "me")).map((c) => ({ id: c.id, name: c.name, next_at: c.next_at, exam_on: c.exam_on, as: t_("You"), teacher: "", works: cw(c).filter((x) => x.d.due).map(({ d, w }) => { const r = res(c.id, w.id, "me") || {}; return { id: w.id, title: w.title, due: d.due, n: w.questions.length, done_at: r.done_at || null, best: r.best, total: r.total, tries: r.tries || 0 }; }) })) };
  },
  class: ({ p_class: c }) => ({ id: c, members: DB.members[c].slice().sort((a, b) => a.name.localeCompare(b.name)), results: DB.results.filter((r) => r.c === c) }),
  work({ p_work: id }) { const w = workOf(id); return { ...w, questions: w.questions.map((q) => ({ ...q })), classes: DB.dates.filter((d) => d.w === id).map((d) => ({ id: d.c, due: d.due })) }; },
  save_class({ p }) {
    if (!p.name.trim()) bad("needs a name");
    let c = DB.classes.find((x) => x.id === p.id);
    if (!c) { c = { id: uid(), code: "CHABLIS-" + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[01OIL]/g, "X").padEnd(5, "Z"), course_id: null }; DB.classes.push(c); DB.members[c.id] = []; }
    Object.assign(c, { name: p.name.trim(), next_at: p.next_at || null, exam_on: p.exam_on || null }); keep(); return c.id;
  },
  delete_class({ p_class: id }) { DB.classes = DB.classes.filter((c) => c.id !== id); DB.dates = DB.dates.filter((d) => d.c !== id); DB.results = DB.results.filter((r) => r.c !== id); delete DB.members[id]; keep(); },
  new_class_code: () => "", remove({ p_class: c, p_user: u }) { DB.members[c] = DB.members[c].filter((m) => m.id !== u); DB.results = DB.results.filter((r) => r.c !== c || r.u !== u); keep(); }, leave: (a) => DEMO.remove({ p_class: a.p_class, p_user: "me" }),
  save_work({ p }) {
    let w = DB.works.find((x) => x.id === p.id);
    if (!w) {
      w = { id: uid(), course_id: p.course_id || null, pos: DB.works.filter((x) => x.course_id === p.course_id).length + 1 }; DB.works.push(w);
      if (w.course_id) DB.classes.filter((c) => c.course_id === w.course_id).forEach((c) => DB.dates.push({ c: c.id, w: w.id, due: null }));
    }
    Object.assign(w, { title: p.title, about: p.about || "", questions: p.questions, updated_at: now() });
    (p.classes || []).forEach((c) => DEMO.set_date({ p_class: c.id, p_work: w.id, p_due: c.due })); keep(); return w.id;
  },
  set_date({ p_class: c, p_work: w, p_due: due, p_remove: out }) {
    DB.dates = DB.dates.filter((d) => d.c !== c || d.w !== w);
    if (out) DB.results = DB.results.filter((r) => r.c !== c || r.w !== w); else DB.dates.push({ c, w, due: due || null }); keep();
  },
  delete_work({ p_work: id }) { DB.works = DB.works.filter((w) => w.id !== id); DB.dates = DB.dates.filter((d) => d.w !== id); DB.results = DB.results.filter((r) => r.w !== id); keep(); },
  save_course({ p }) {
    if (!p.name.trim()) bad("needs a name");
    let k = DB.courses.find((x) => x.id === p.id); if (!k) { k = { id: uid() }; DB.courses.push(k); }
    k.name = p.name.trim(); (p.order || []).forEach((id, i) => { workOf(id).pos = i + 1; }); keep(); return k.id;
  },
  delete_course({ p_course: id }) { DB.works.filter((w) => w.course_id === id).forEach((w) => DEMO.delete_work({ p_work: w.id })); DB.courses = DB.courses.filter((k) => k.id !== id); DB.classes.forEach((c) => { if (c.course_id === id) c.course_id = null; }); keep(); },
  use_course({ p_class: cid, p_course: id, p_dates: dates }) {
    const c = DB.classes.find((x) => x.id === cid);
    if (c.course_id !== id) DB.dates = DB.dates.filter((d) => d.c !== cid || workOf(d.w).course_id !== c.course_id || !c.course_id || DB.results.some((r) => r.c === cid && r.w === d.w && r.done_at));
    c.course_id = id; DB.works.filter((w) => w.course_id === id).forEach((w) => DEMO.set_date({ p_class: cid, p_work: w.id, p_due: dates[w.id] || null })); keep(); return undefined;
  },
  save_question({ p }) {
    if (p.kind === "mc" ? p.q.length < 3 || p.options.length < 2 || p.answer < 0 || new Set(p.options.map((x) => x.toLowerCase())).size < p.options.length : false) bad("not complete");
    if (p.kind === "find" && !p.place) bad("map question needs");
    const q = { ...p, id: p.id || uid() }; DB.questions = [q].concat(DB.questions.filter((x) => x.id !== q.id)); keep(); return q.id;
  },
  delete_question({ p_question: id }) { DB.questions = DB.questions.filter((q) => q.id !== id); keep(); },
  start({ p_class: c, p_work: w }) { const x = workOf(w); if (!DB.results.some((r) => r.c === c && r.w === w && r.u === "me")) DB.results.push({ c, w, u: "me", opened_at: now(), done_at: null, tries: 0, items: [] }); keep(); return { title: x.title, stamp: x.updated_at, questions: x.questions }; },
  finish({ p_class: c, p_work: w, p_rights: ok }) {
    const x = workOf(w), r = DB.results.find((y) => y.c === c && y.w === w && y.u === "me"), n = ok.filter(Boolean).length;
    Object.assign(r, { done_at: r.done_at || now(), last_at: now(), tries: r.tries + 1, best: Math.max(r.best || 0, n), total: ok.length, items: x.questions.map((q, i) => ({ k: q.k, q: q.q, r: q.r, ok: ok[i] })) }); keep();
    return { saved: true, right: n, total: ok.length, best: r.best, tries: r.tries };
  },
  look: () => ({ found: false }), join: () => ({ found: false }),
};

// ---------- styles
const css = document.createElement("style");
css.textContent = `
.cr { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; font-size: 14.5px; }
.cr h2 { margin: 0; font: 600 34px/1.08 var(--f-display); overflow-wrap: anywhere; } .cr p { margin: 0; } .cr hr { width: 100%; border: 0; border-top: 1px solid var(--line); margin: 8px 0; }
.cr h4 { margin: 0; font: 600 21px/1.15 var(--f-display); } .cr small { color: var(--muted); font-size: 12.5px; }
.cr-nav { display: flex; gap: 4px 22px; flex-wrap: wrap; border-bottom: 1px solid var(--line); }
.cr-nav button { all: unset; cursor: pointer; padding: 10px 0; font-size: 14px; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; }
.cr-nav button:hover { color: var(--parchment); } .cr-nav button[aria-current] { color: var(--gold); border-color: var(--gold); font-weight: 600; } .cr-nav button:focus-visible { outline: 2px solid var(--focus); }
.cr-demo { display: flex; justify-content: space-between; align-items: center; gap: 6px 16px; flex-wrap: wrap; padding: 10px 14px; border: 1px solid var(--gold-line); border-radius: 10px; background: var(--gold-bg); color: var(--text2); font-size: 13.5px; } .cr-demo b { color: var(--parchment); }
.cr-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 14px 20px; flex-wrap: wrap; } .cr-head > div:first-child { display: grid; gap: 6px; min-width: 0; flex: 1 1 320px; } .cr-head p { color: var(--text2); line-height: 1.5; max-width: 68ch; }
.cr-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; } .cr-end { justify-content: flex-end; flex-wrap: nowrap; }
.cr-b { min-height: 40px; padding: 8px 15px; box-sizing: border-box; border-radius: 8px; border: 1px solid var(--line2); background: transparent; color: var(--parchment); font: 500 14px var(--f-body); cursor: pointer; } .cr-b:hover { border-color: var(--parchment); }
.cr-p { background: var(--gold); border-color: var(--gold); color: var(--on-gold); font-weight: 600; } .cr-p:hover { background: var(--gold-hi); border-color: var(--gold-hi); } .cr button:disabled { opacity: .45; cursor: default; }
.cr button:focus-visible, .cr input:focus-visible, .cr select:focus-visible, .cr textarea:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.cr-l, .cr-back { background: none; border: 0; padding: 8px 2px; min-height: 36px; color: var(--text2); font: 13.5px var(--f-body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; } .cr-l:hover { color: var(--parchment); } .cr-back { justify-self: start; text-decoration: none; padding: 0; color: var(--muted); }
.cr-danger { color: var(--err); } .cr-sure { color: var(--err) !important; border-color: var(--err) !important; width: auto !important; }
.cr-x { min-width: 36px; height: 36px; padding: 0 8px; border: 0; border-radius: 8px; background: none; color: var(--muted); font: 14px var(--f-body); cursor: pointer; white-space: nowrap; } .cr-x:hover { color: var(--parchment); background: var(--bg4); }
.cr-box { border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); padding: 18px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; } .cr-boxh { display: flex; justify-content: space-between; align-items: baseline; gap: 4px 16px; flex-wrap: wrap; } .cr-box > .cr-b { justify-self: start; }
.cr-cols { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 18px; align-items: start; } .cr-cols > div { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; } .cr-cols > div:empty { display: none; } .cr-cols > div:first-child:nth-last-child(2):has(+ div:empty) { grid-column: 1 / -1; }
.cr-scroll { overflow-x: auto; } .cr-t { width: 100%; border-collapse: collapse; font-size: 14.5px; } .cr-t th, .cr-t td { text-align: left; padding: 10px 10px 10px 0; border-top: 1px solid var(--line); vertical-align: middle; } .cr-t thead th { border-top: 0; font-size: 12.5px; font-weight: 500; color: var(--muted); padding-top: 0; white-space: nowrap; }
.cr-t tbody th { font-weight: 500; } .cr-t td { color: var(--text2); } .cr-t small { display: block; } .cr-t tfoot th, .cr-t tfoot td { font-weight: 600; color: var(--parchment); }
.cr-name { all: unset; cursor: pointer; font-weight: 500; font-size: 15px; line-height: 1.35; } .cr-name:hover { color: var(--gold); } .cr-name:focus-visible { outline: 2px solid var(--focus); }
.cr-t .cr-c { text-align: center; padding: 4px 3px; } .cr-know tbody th { white-space: nowrap; } .cr-know td:nth-last-child(2), .cr-know thead th:nth-last-child(2) { white-space: nowrap; padding-left: 14px; } .cr-know td:last-child { text-align: right; padding-right: 0; } .cr-t thead .cr-c { padding: 0 3px 10px; } .cr-c span { display: block; min-width: 44px; padding: 7px 0; border-radius: 5px; font-variant-numeric: tabular-nums; } .cr-c .mid { background: rgba(207,143,95,.2); color: var(--parchment); } .cr-c .lo { background: rgba(207,120,60,.46); color: var(--parchment); font-weight: 600; }
.cr-todo, .cr-miss, .cr-who, .cr-for, .cr-dates, .cr-qs { list-style: none; margin: 0; padding: 0; display: grid; } .cr-todo li { display: flex; justify-content: space-between; align-items: center; gap: 10px 20px; flex-wrap: wrap; padding: 12px 0; border-top: 1px solid var(--line); } .cr-todo li:first-child { border-top: 0; padding-top: 0; } .cr-todo li:last-child { padding-bottom: 0; } .cr-todo li > div { display: grid; gap: 2px; flex: 1 1 220px; min-width: 0; } .cr-todo b { font-weight: 500; line-height: 1.4; }
.cr-boxed { border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); padding: 18px; }
.cr-miss li { display: flex; justify-content: space-between; gap: 14px; padding: 8px 0; line-height: 1.4; color: var(--text2); } .cr-miss b { color: var(--copper); font-weight: 500; white-space: nowrap; }
.cr-w { display: grid; gap: 7px; padding-top: 12px; border-top: 1px solid var(--line); } .cr-boxh + .cr-w { border-top: 0; padding-top: 0; } .cr-wh { all: unset; cursor: pointer; display: flex; justify-content: space-between; gap: 12px; } .cr-wh span:first-child { display: grid; gap: 2px; } .cr-wh span:last-child { color: var(--text2); white-space: nowrap; font-size: 13.5px; } .cr-wh b { font-weight: 500; } .cr-wh:hover b { color: var(--gold); } .cr-wh:focus-visible { outline: 2px solid var(--focus); }
.cr-bar { height: 5px; border-radius: 3px; background: var(--bg4); } .cr-bar i { display: block; height: 5px; border-radius: 3px; background: var(--gold); } .cr-wd { display: grid; gap: 10px; padding: 6px 0 4px; } .cr-who { font-size: 13.5px; max-height: 240px; overflow: auto; } .cr-who li { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; } .cr-who span:last-child { color: var(--muted); }
.cr-code { font: 600 25px/1.2 var(--f-mono); letter-spacing: .03em; overflow-wrap: anywhere; }
.cr-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; max-width: 680px; } .cr-form label, .cr-in, .cr-place { display: grid; gap: 6px; font-size: 13.5px; font-weight: 500; color: var(--text2); } .cr-in { justify-self: start; } .cr-wide { justify-self: stretch; max-width: 680px; }
.cr input:not([type=checkbox]):not([type=radio]), .cr select, .cr textarea { box-sizing: border-box; width: 100%; min-height: 42px; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--line2); background: var(--bg3); color: var(--parchment); font: 15px/1.45 var(--f-body); color-scheme: dark; } :root[data-theme="light"] .cr input, :root[data-theme="light"] .cr select { color-scheme: light; } .cr textarea { resize: vertical; } .cr input[type=checkbox], .cr input[type=radio] { width: 20px; height: 20px; margin: 0; accent-color: var(--gold); flex: none; }
.cr-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; } .cr-three { display: flex; gap: 20px 40px; flex-wrap: wrap; } .cr-inline { display: flex; gap: 8px; max-width: 520px; } .cr-inline input { flex: 1; min-width: 0; }
.cr fieldset { margin: 0; padding: 0; border: 0; display: grid; gap: 8px; min-width: 0; } .cr legend { padding: 0; margin-bottom: 8px; font-size: 13.5px; font-weight: 500; color: var(--text2); } .cr-opt { display: flex; align-items: center; gap: 12px; }
.cr-f { display: grid; gap: 10px; } .cr-chips { display: flex; gap: 8px; flex-wrap: wrap; } .cr-chip { min-height: 38px; padding: 7px 14px; border-radius: 8px; border: 1px solid var(--line2); background: var(--bg2); color: var(--text2); font: 500 14px var(--f-body); cursor: pointer; } .cr-chip:hover { border-color: var(--parchment); } .cr-chip[aria-pressed="true"] { border-color: var(--gold); background: var(--gold-bg); color: var(--gold); } .cr-kids { display: grid; gap: 8px; padding: 12px 14px; border-radius: 10px; background: var(--bg2); border: 1px solid var(--line); }
.cr-qs { counter-reset: q; } ol.cr-qs > li { counter-increment: q; } .cr-qs li { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 11px 0; border-top: 1px solid var(--line); } ol.cr-qs li::before { content: counter(q); flex: none; width: 24px; color: var(--muted); font-size: 13px; } .cr-qs li > div:first-of-type { flex: 1; min-width: 0; display: grid; gap: 3px; } .cr-qs b { font-weight: 500; line-height: 1.4; } .cr-qs span { color: var(--text2); font-size: 13.5px; } .cr-qs em { font-style: normal; font-size: 12.5px; color: var(--gold); } .cr-qs .cr-row { flex-wrap: nowrap; } .cr-own { border: 1px solid var(--line); border-radius: 10px; padding: 2px 16px; background: var(--bg2); } .cr-own li:first-child { border-top: 0; }
.cr-for li { display: flex; align-items: center; gap: 12px 20px; flex-wrap: wrap; padding: 6px 0; } .cr-for label { display: flex; align-items: center; gap: 10px; flex: 0 1 260px; min-height: 40px; } .cr-for input[type=date], .cr-dates input { width: 180px !important; } .cr-dates { gap: 8px; } .cr-dates li { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
.cr-picked { font-size: 15px; font-weight: 400; } .cr-picked b { font-weight: 600; } .cr-hit { display: block; width: 100%; text-align: left; padding: 10px 12px; border: 0; border-bottom: 1px solid var(--line); background: var(--bg2); color: var(--parchment); font: 14.5px var(--f-body); cursor: pointer; } .cr-hit:hover { background: var(--bg4); }
@media (max-width: 860px) { .cr-cols { grid-template-columns: minmax(0, 1fr); } }
.cr-plan td { white-space: nowrap; }
@media (max-width: 560px) { .cr-all th:nth-child(2), .cr-all td:nth-child(2), .cr-all th:nth-child(3), .cr-all td:nth-child(3) { display: none; } .cr h2 { font-size: 29px; } .cr-box, .cr-boxed { padding: 15px; } .cr-qs li { flex-wrap: wrap; } .cr-qs li > div:first-of-type { flex: 1 1 70%; } .cr-qs .cr-row { margin-left: 38px; } .cr-dates li { flex-wrap: wrap; } }
@media (pointer: coarse) { .cr-b, .cr-chip, .cr-x, .cr-l { min-height: 44px; } .cr-x { min-width: 44px; } }
`;
document.head.appendChild(css);
window.OWA_CLASSROOM = { render, join: (code) => { pending(String(code || "").toUpperCase().slice(0, 24)); S.look = null; S.demo = false; S.me = null; }, _test: { S, tally, get DB() { return DB; } } };
})();

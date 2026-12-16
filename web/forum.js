// Open Wine Atlas: the forum (web only).
//
// Discussions hang on the places of the atlas: every place has its own, a few rooms hold what belongs to no place
// (study and exams, grapes, vintages, trade), and one feed shows them all. Members ask questions, talk about what
// they tasted and post what they found on the map; they reply (one level of nesting) and upvote.
// Reading is open to every visitor. Writing needs an account with a handle.
//
// Posts by the atlas itself come from four desks and carry an "Atlas team" badge, so nobody takes them for a member.
// Everything goes through database functions (supabase/migrations/…_forum.sql) that apply privacy and moderation.
(() => {
"use strict";
const O = window.OWA;
if (!O || window.OWA_FORUM) return;
const { esc, t_ } = O;
const $ = (id) => document.getElementById(id);
const N_ = (x) => x;

// ---------- the database: as the signed-in member when there is one (votes, own posts), else with the public key
async function cfg() {
  if (!window.OWA_CONFIG) await new Promise((ok) => { const s = document.createElement("script"); s.src = "/config.js"; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  return window.OWA_CONFIG && window.OWA_CONFIG.accountsOpen ? window.OWA_CONFIG : null;
}
const signedIn = () => !!(window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn());
async function rpc(name, args) {
  const A = window.OWA_ACCOUNT;
  if (signedIn() && A.rpc) return A.rpc(name, args);
  const C = await cfg(); if (!C) throw new Error("not_configured");
  const r = await fetch(C.supabaseUrl + "/rest/v1/rpc/" + name, { method: "POST",
    headers: { apikey: C.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify(args || {}) });
  const txt = await r.text();
  if (!r.ok) { let m = name + " " + r.status; try { m = JSON.parse(txt).message || m; } catch (e) {} throw new Error(m); }
  return txt ? JSON.parse(txt) : null;
}
// what the database refused, in plain words
const WHY = {
  sign_in: N_("Sign in to take part."),
  handle_needed: N_("Choose your Passport address first, under My atlas › Account. It is your name in the forum."),
  links_later: N_("New accounts can post links after three days."),
  daily_limit: N_("You reached today's limit. Come back tomorrow."),
  slow_down: N_("One moment. Try again in a few seconds."),
  title_length: N_("The title needs 8 to 140 characters."),
  body_length: N_("The text is too long."),
  own: N_("You cannot vote for your own post."),
  blocked: N_("This account cannot post."),
  words: N_("Some words in your text break the forum rules. Please rewrite it."),
};
const why = (e) => { const m = String((e && e.message) || ""); const k = Object.keys(WHY).find((x) => m.includes(x)); return t_(k ? WHY[k] : N_("That did not work. Please try again.")); };

// ---------- words
const KIND = { question: N_("Question"), tasting: N_("Tasting"), study: N_("Study note") };
const KIND_HINT = { question: N_("Ask other members"), tasting: N_("Talk about a wine you tasted"), study: N_("A study note or something you found on the map") };
const ROOM = { study: N_("Study and exams"), grapes: N_("Grapes"), vintages: N_("Vintages"), trade: N_("Wine trade") };
const DESK = { daily: N_("Atlas Daily"), study: N_("Study Desk"), data: N_("Data Desk"), vintage: N_("Vintage Desk") };
const SORT = { hot: N_("Hot"), new: N_("New"), top: N_("Top") };
const placeName = (id) => { const p = id && O.placeOf(id); return p ? p.name : ""; };
function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  try {
    const f = new Intl.RelativeTimeFormat(O.LOCALE, { numeric: "auto", style: "short" });
    if (s < 60) return t_("just now");
    if (s < 3600) return f.format(-Math.round(s / 60), "minute");
    if (s < 86400) return f.format(-Math.round(s / 3600), "hour");
    if (s < 86400 * 30) return f.format(-Math.round(s / 86400), "day");
    return new Date(iso).toLocaleDateString(O.LOCALE, { day: "numeric", month: "short", year: "numeric" });
  } catch (e) { return new Date(iso).toLocaleDateString(); }
}
// plain text only: escaped, with web addresses made into links that pass no reputation on
const text = (s) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]]/g, (u) => '<a href="' + u + '" target="_blank" rel="nofollow ugc noopener">' + u + "</a>");
function by(a) {
  if (!a) return "";
  if (a.desk) return '<span class="fo-by">' + esc(t_(DESK[a.desk] || a.desk)) + '</span><span class="fo-team" title="' + esc(t_("Written by the Open Wine Atlas team")) + '">' + t_("Atlas team") + "</span>";
  if (a.gone || !a.handle) return '<span class="fo-by gone">' + t_("former member") + "</span>";
  const label = esc(a.name || "@" + a.handle), tag = a.studying ? ' <span class="fo-flair">' + esc(a.studying) + "</span>" : "";
  return (a.passport ? '<button class="fo-by link" data-passport="' + esc(a.handle) + '">' + label + "</button>" : '<span class="fo-by">' + label + "</span>") + tag;
}
const voteBtn = (kind, x) => '<button class="fo-vote' + (x.voted ? " on" : "") + '" data-fo-vote="' + kind + '" data-id="' + esc(x.id) + '"' + (x.mine ? " disabled" : "") +
  ' aria-pressed="' + (x.voted ? "true" : "false") + '" title="' + esc(t_("Upvote")) + '" aria-label="' + esc(t_("Upvote")) + '"><i aria-hidden="true">▲</i><b>' + esc(x.score || 0) + "</b></button>";
const home = (x) => x.place_id && placeName(x.place_id) ? '<button class="pp-origin" data-goto="' + esc(x.place_id) + '">' + esc(placeName(x.place_id)) + "</button>"
  : x.room ? '<button class="fo-room" data-fo-room="' + esc(x.room) + '">' + esc(t_(ROOM[x.room] || x.room)) + "</button>" : "";

// ---------- the feed, in the side panel
const V = { sort: "hot", kind: null, room: null, place: null, thread: null, token: 0 };
function card(x, opts = {}) {
  return '<article class="fo-card" data-fo-open="' + esc(x.id) + '" tabindex="0">' + voteBtn("thread", x) +
    '<div class="fo-main"><div class="fo-top"><span class="fo-kind k-' + esc(x.kind) + '">' + esc(t_(KIND[x.kind] || x.kind)) + "</span>" + (opts.noHome ? "" : home(x)) + "</div>" +
    '<b class="fo-title">' + esc(x.title) + "</b>" +
    (x.body && !opts.compact ? "<p>" + esc(x.body) + (x.more ? "…" : "") + "</p>" : "") +
    '<div class="fo-meta">' + by(x.by) + "<span>" + esc(ago(x.at)) + "</span><span>" + esc(x.replies === 1 ? t_("1 reply") : t_("{n} replies", { n: x.replies || 0 })) + "</span></div></div></article>";
}
const chips = (attr, cur, items) => '<div class="fo-chips">' + items.map(([v, l]) => '<button class="mini-btn" ' + attr + '="' + esc(v) + '" aria-pressed="' + String((cur || "") === v) + '">' + esc(t_(l)) + "</button>").join("") + "</div>";
function setUrl(q) { try { history.replaceState(null, "", q ? "/?" + q : location.pathname + location.hash); } catch (e) {} }

async function openFeed(opts = {}) {
  if ("place" in opts) { V.place = opts.place || null; if (V.place) V.room = null; }
  if ("room" in opts) { V.room = opts.room || null; if (V.room) V.place = null; }
  if ("kind" in opts) V.kind = opts.kind || null;
  if (opts.sort) V.sort = opts.sort;
  V.thread = null;
  const tk = ++V.token, head = $("sh-head"), body = $("sh-body"), pn = placeName(V.place);
  O.closeDash && O.closeDash();
  O.sheetChanged && O.sheetChanged();
  head.innerHTML = '<div class="eyebrow"><span>' + t_("Forum") + "</span>" + (pn || V.room ? "<span>·</span><span>" + esc(pn || t_(ROOM[V.room])) + "</span>" : "") + "</div>" +
    "<h2>" + (pn ? esc(t_("Discussions on {name}", { name: pn })) : V.room ? esc(t_(ROOM[V.room])) : t_("Forum")) + "</h2>" +
    '<div class="crumbs">' + (pn || V.room ? '<button class="inline" data-fo-feed="">' + t_("All discussions") + "</button>"
      : t_("Questions, tastings and study notes from members, on every place of the atlas.")) + "</div>";
  body.innerHTML = '<div class="sec fo-bar"><button class="primary fo-new" data-fo-new="' + esc(V.place || "") + '">' + t_("Start a discussion") + "</button>" +
    chips("data-fo-sort", V.sort, Object.entries(SORT)) +
    chips("data-fo-kind", V.kind, [["", N_("Everything")], ["question", N_("Questions")], ["tasting", N_("Tastings")], ["study", N_("Study notes")]]) +
    (V.place ? "" : chips("data-fo-room", V.room, [["", N_("All rooms")], ...Object.entries(ROOM)])) + "</div>" +
    '<div class="sec" id="fo-list"><p class="pp-empty">' + t_("Loading…") + "</p></div>" +
    '<div id="fo-extra"></div>' +
    '<div class="source">' + t_("Posts are the members' own words and are shown as written. Posts marked Atlas team are written by Open Wine Atlas. Wine is for adults: taste with care.") +
      ' <a href="/terms" target="_blank" rel="noopener">' + t_("Forum rules") + "</a></div>";
  body.scrollTop = 0;
  $("sheet").classList.add("open");
  setUrl("c=" + encodeURIComponent(V.place || V.room || "all"));
  let list = null;
  try { list = await rpc("forum_feed", { p_sort: V.sort, p_place: V.place, p_room: V.room, p_kind: V.kind, p_limit: 40 }); } catch (e) { console.warn(e); }
  if (tk !== V.token || !$("fo-list")) return;
  $("fo-list").innerHTML = !Array.isArray(list) ? '<p class="pp-empty">' + t_("The discussions could not load. Please try again.") + "</p>"
    : list.length ? '<div class="fo-cards">' + list.map((x) => card(x, { noHome: !!V.place })).join("") + "</div>"
    : '<p class="pp-empty">' + (pn ? t_("Nobody has started a discussion on {name} yet. Be the first.", { name: pn }) : t_("No discussions here yet. Be the first.")) + "</p>";
  if (!V.place && !V.room) extras(tk);
}
// under the whole feed: where the talk is, and the latest tasting notes shared on Wine Passports
async function extras(tk) {
  const [places, notes] = await Promise.all([
    V.kind ? null : rpc("forum_active_places", { p_limit: 12 }).catch(() => null),
    !V.kind || V.kind === "tasting" ? rpc("forum_recent_tastings", { p_limit: 6 }).catch(() => null) : null]);
  const box = $("fo-extra"); if (tk !== V.token || !box) return;
  let html = "";
  const act = (places || []).filter((p) => placeName(p.place_id));
  if (act.length) html += '<div class="sec"><h3>' + t_("Active places") + '</h3><div class="chips">' +
    act.map((p) => '<button data-fo-feed="' + esc(p.place_id) + '">' + esc(placeName(p.place_id)) + " <small>" + esc(p.threads) + "</small></button>").join("") + "</div></div>";
  if ((notes || []).length) {
    await (O.loadPassport ? O.loadPassport() : Promise.resolve());
    const P = window.OWA_PASSPORT;
    if (tk !== V.token || !$("fo-extra")) return;
    if (P && P.noteCard) html += '<div class="sec"><h3>' + t_("Latest tasting notes from Wine Passports") + '</h3><div class="pp-notes">' + notes.map((n) => P.noteCard(n, { byline: true })).join("") + '</div><p class="pp-cta"><button class="mini-btn" data-open-notes>' + t_("All tasting notes") + "</button></p></div>";
  }
  box.innerHTML = html;
}

// ---------- one thread
let keepScroll = false; // after a reply or a delete the page stays where the reader was
function comment(c, child) {
  if (c.removed) return '<div class="fo-c' + (child ? " child" : "") + ' gone"><p>' + t_("This reply was removed.") + "</p></div>";
  return '<div class="fo-c' + (child ? " child" : "") + '" data-c="' + esc(c.id) + '"><div class="fo-meta">' + by(c.by) + "<span>" + esc(ago(c.at)) + "</span></div>" +
    "<p>" + text(c.body || "") + "</p>" +
    '<div class="fo-acts">' + voteBtn("comment", c) + '<button class="fo-act" data-fo-replyto="' + esc(c.id) + '">' + t_("Reply") + "</button>" +
    (c.mine ? '<button class="fo-act" data-fo-del="comment" data-id="' + esc(c.id) + '">' + t_("Delete") + "</button>"
      : c.by && c.by.handle ? '<button class="pp-report" data-fo-report="comment" data-id="' + esc(c.id) + '">' + t_("Report") + "</button>" + blockBtn(c.by.handle) : "") + "</div></div>";
}
const replyBox = (parent) => '<form class="fo-reply" data-parent="' + esc(parent || "") + '">' +
  (signedIn() ? '<textarea maxlength="4000" rows="3" required placeholder="' + esc(t_("Write a reply. Wines and places, in your own words.")) + '" aria-label="' + esc(t_("Your reply")) + '"></textarea>' +
      '<div class="fo-reply-row"><span class="fo-msg" role="status"></span><button class="primary" type="submit">' + t_("Reply") + "</button></div>"
    : '<button class="mini-btn" type="button" data-fo-signin>' + t_("Sign in to reply") + "</button>") + "</form>";

async function openThread(id) {
  id = String(id || "").toLowerCase().replace(/[^0-9a-f-]/g, "");
  if (id.length !== 36) return;
  const tk = ++V.token, head = $("sh-head"), body = $("sh-body");
  V.thread = id;
  O.closeDash && O.closeDash();
  O.sheetChanged && O.sheetChanged();
  if (!$("sheet").classList.contains("open") || !body.querySelector(".fo-thread")) {
    head.innerHTML = '<div class="eyebrow"><span>' + t_("Forum") + "</span></div><h2>…</h2>";
    body.innerHTML = '<p class="lede">' + t_("Loading…") + "</p>";
  }
  $("sheet").classList.add("open");
  setUrl("t=" + id);
  let T = null;
  try { T = await rpc("forum_thread", { p_id: id }); } catch (e) { console.warn(e); }
  if (tk !== V.token) return;
  if (!T) {
    head.innerHTML = '<div class="eyebrow"><span>' + t_("Forum") + "</span></div><h2>" + t_("Discussion not found") + "</h2>";
    body.innerHTML = '<p class="lede">' + t_("This discussion was removed or does not exist.") + '</p><p><button class="mini-btn" data-fo-feed="">' + t_("All discussions") + "</button></p>";
    return;
  }
  const cs = T.comments || [], tops = cs.filter((c) => !c.parent), kids = (pid) => cs.filter((c) => c.parent === pid);
  head.innerHTML = '<div class="eyebrow"><span>' + t_("Forum") + "</span><span>·</span><span>" + esc(t_(KIND[T.kind] || T.kind)) + "</span></div>" +
    "<h2>" + esc(T.title) + "</h2>" + '<div class="crumbs fo-meta">' + home(T) + by(T.by) + "<span>" + esc(ago(T.at)) + "</span></div>";
  body.innerHTML = '<div class="fo-thread" data-t="' + esc(T.id) + '">' +
    '<p class="fo-back"><button class="inline" data-fo-feed="' + esc(T.place_id || "") + '"' + (T.room ? ' data-room="' + esc(T.room) + '"' : "") + ">← " +
      (T.place_id && placeName(T.place_id) ? esc(t_("Discussions on {name}", { name: placeName(T.place_id) })) : t_("All discussions")) + "</button></p>" +
    (T.body ? '<p class="fo-body">' + text(T.body) + "</p>" : "") +
    '<div class="fo-acts">' + voteBtn("thread", T) + '<button class="fo-act" data-fo-share="' + esc(T.id) + '">' + t_("Share") + "</button>" +
      (T.mine ? '<button class="fo-act" data-fo-del="thread" data-id="' + esc(T.id) + '">' + t_("Delete") + "</button>"
        : T.by && T.by.handle ? '<button class="pp-report" data-fo-report="thread" data-id="' + esc(T.id) + '">' + t_("Report") + "</button>" + blockBtn(T.by.handle) : "") + "</div>" +
    '<div class="sec"><h3>' + esc(cs.length === 1 ? t_("1 reply") : t_("{n} replies", { n: cs.length })) + "</h3>" +
      (tops.length ? tops.map((c) => comment(c) + kids(c.id).map((k) => comment(k, true)).join("")).join("") : '<p class="pp-empty">' + t_("No replies yet. Add the first.") + "</p>") + "</div>" +
    '<div class="sec">' + replyBox("") + "</div></div>" +
    '<div class="source">' + t_("Posts are the members' own words and are shown as written. Posts marked Atlas team are written by Open Wine Atlas. Wine is for adults: taste with care.") +
      ' <a href="/terms" target="_blank" rel="noopener">' + t_("Forum rules") + "</a></div>";
  if (!keepScroll) body.scrollTop = 0;
  keepScroll = false;
}

// ---------- under a place: its latest discussions
async function placeSection(p, token, isCurrent) {
  let list = [];
  try { list = await rpc("forum_feed", { p_sort: "active", p_place: p.id, p_limit: 4 }); } catch (e) { return; }
  if (!isCurrent(token) || !Array.isArray(list)) return;
  const body = $("sh-body"); if (!body || body.querySelector(".deep-wall") || body.querySelector(".fo-thread")) return;
  const old = body.querySelector("#fo-place"); if (old) old.remove();
  const sec = document.createElement("div");
  sec.className = "sec"; sec.id = "fo-place";
  sec.innerHTML = "<h3>" + t_("Discussions") + "</h3>" +
    (list.length ? '<div class="fo-cards">' + list.slice(0, 3).map((x) => card(x, { noHome: true, compact: true })).join("") + "</div>"
      : '<p class="pp-empty">' + t_("Nobody has started a discussion on {name} yet. Be the first.", { name: p.name }) + "</p>") +
    '<p class="pp-cta fo-cta"><button class="mini-btn" data-fo-new="' + esc(p.id) + '">' + t_("Start a discussion") + "</button>" +
    (list.length ? '<button class="mini-btn" data-fo-feed="' + esc(p.id) + '">' + t_("All discussions here") + "</button>" : "") +
    '<button class="mini-btn" data-fo-feed="">' + t_("Forum") + "</button></p>";
  const src = body.querySelector(".source");
  if (src) body.insertBefore(sec, src); else body.appendChild(sec);
}

// ---------- writing
function needAccount() {
  const A = window.OWA_ACCOUNT, p = A && A.profile && A.profile();
  if (!signedIn()) { O.toast(esc(t_(WHY.sign_in))); O.openDash("account"); return false; }
  if (!p || !p.handle) { O.toast(esc(t_(WHY.handle_needed))); O.openDash("account"); return false; }
  return true;
}
function compose(placeId) {
  if (!needAccount()) return;
  const pn = placeName(placeId);
  let kind = "question", room = V.room || "";
  const box = document.createElement("div");
  box.className = "onb"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  const draw = () => {
    const title = box.querySelector("#fo-title"), body = box.querySelector("#fo-text"), tv = title ? title.value : "", bv = body ? body.value : "";
    box.innerHTML = '<form class="onb-card fo-form"><span class="ey">' + t_("New discussion") + "</span><h3>" + (pn ? esc(t_("On {name}", { name: pn })) : t_("Start a discussion")) + "</h3>" +
      '<p class="onb-q">' + t_("What is it?") + '</p><div class="onb-chips">' + Object.keys(KIND).map((k) => '<button type="button" class="onb-chip' + (k === kind ? " on" : "") + '" data-k="' + k + '">' + esc(t_(KIND[k])) + "</button>").join("") + "</div>" +
      '<p class="onb-lead">' + esc(t_(KIND_HINT[kind])) + ".</p>" +
      (pn ? "" : '<p class="onb-q">' + t_("Where does it belong?") + '</p><div class="onb-chips">' + [["", N_("General")], ...Object.entries(ROOM)].map(([r, l]) => '<button type="button" class="onb-chip' + (r === room ? " on" : "") + '" data-r="' + r + '">' + esc(t_(l)) + "</button>").join("") + "</div>" +
        '<p class="onb-lead">' + t_("To talk about one place, open it on the map and start the discussion there.") + "</p>") +
      '<label class="onb-lab">' + t_("Title") + '<input id="fo-title" maxlength="140" required minlength="8" autocomplete="off"></label>' +
      '<label class="onb-lab">' + t_("Text (optional)") + '<textarea id="fo-text" maxlength="6000" rows="6"></textarea></label>' +
      '<p class="onb-lead fo-rules">' + t_("Write about wines and places, in your own words. No advertising, nothing about private persons. Your name and handle are shown with the post.") + "</p>" +
      '<p class="fo-msg" role="alert"></p>' +
      '<div class="onb-acts"><button type="button" class="onb-skip" data-x="cancel">' + t_("Cancel") + '</button><button type="submit" class="primary">' + t_("Post") + "</button></div></form>";
    box.querySelector("#fo-title").value = tv; box.querySelector("#fo-text").value = bv;
  };
  draw();
  document.body.appendChild(box);
  box.querySelector("#fo-title").focus();
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target.closest('[data-x="cancel"]')) return box.remove();
    const k = e.target.closest("[data-k]"), r = e.target.closest("[data-r]");
    if (k) { kind = k.dataset.k; draw(); } else if (r) { room = r.dataset.r; draw(); }
  });
  box.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = box.querySelector('[type="submit"]'), msg = box.querySelector(".fo-msg");
    btn.disabled = true; msg.textContent = "";
    try {
      const id = await rpc("forum_post", { p_kind: kind, p_title: box.querySelector("#fo-title").value, p_body: box.querySelector("#fo-text").value,
        p_place: pn ? placeId : null, p_room: pn ? null : room || null });
      box.remove(); O.toast(esc(t_("Posted."))); openThread(id);
    } catch (err) { msg.textContent = why(err); btn.disabled = false; }
  });
}
// blocking a member: their posts disappear for you, they are not told (App Store and Google Play ask for it)
const blockBtn = (handle) => signedIn() ? '<button class="pp-report" data-fo-block="' + esc(handle) + '">' + t_("Block") + "</button>" : "";
function block(handle) {
  const box = document.createElement("div");
  box.className = "onb"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = '<div class="onb-card"><span class="ey">' + t_("Block") + "</span><h3>" + esc(t_("Block @{handle}?", { handle })) + "</h3>" +
    '<p class="onb-lead">' + t_("You will no longer see their discussions, replies and shared tastings. They are not told. You can unblock them under My atlas › Account.") + "</p>" +
    '<div class="onb-acts"><button type="button" class="onb-skip" data-bk="cancel">' + t_("Cancel") + '</button><button type="button" class="primary" data-bk="go">' + t_("Block") + "</button></div></div>";
  document.body.appendChild(box);
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-bk]"); if (!b) { if (e.target === box) box.remove(); return; }
    if (b.dataset.bk === "cancel") return box.remove();
    b.disabled = true;
    try {
      await rpc("block_member", { p_handle: handle });
      O.toast(esc(t_("Blocked. You will not see @{handle} in the forum any more.", { handle })));
      box.remove();
      keepScroll = true;
      if (V.thread) openThread(V.thread); else openFeed({});
    } catch (err) { O.toast(esc(why(err))); box.remove(); }
  });
}
function report(kind, id) {
  const box = document.createElement("div");
  box.className = "onb"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = '<div class="onb-card"><span class="ey">' + t_("Report") + "</span><h3>" + (kind === "thread" ? t_("Report this discussion") : t_("Report this reply")) + "</h3>" +
    '<p class="onb-lead">' + t_("Tell us what is wrong. The atlas team reviews every report and removes what breaks the Terms of Use.") + "</p>" +
    '<label class="onb-lab">' + t_("Reason (optional)") + '<textarea id="fo-why" maxlength="500" rows="3"></textarea></label>' +
    '<div class="onb-acts"><button type="button" class="onb-skip" data-rp="cancel">' + t_("Cancel") + '</button><button type="button" class="primary" data-rp="send">' + t_("Send report") + "</button></div></div>";
  document.body.appendChild(box);
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-rp]"); if (!b) { if (e.target === box) box.remove(); return; }
    if (b.dataset.rp === "cancel") return box.remove();
    b.disabled = true;
    try { await rpc("report_content", { p_kind: kind, p_handle: null, p_item: id, p_reason: $("fo-why").value.trim() || null }); O.toast(esc(t_("Thank you. The report is with the atlas team."))); }
    catch (err) { O.toast(esc(t_("Could not send the report. Please try again."))); }
    box.remove();
  });
}

// ---------- clicks
document.addEventListener("click", async (e) => {
  const el = e.target;
  const vote = el.closest("[data-fo-vote]");
  if (vote) {
    e.preventDefault(); e.stopPropagation();
    if (!signedIn()) { O.toast(esc(t_(WHY.sign_in))); O.openDash("account"); return; }
    vote.disabled = true;
    try {
      const r = await rpc("forum_vote", { p_kind: vote.dataset.foVote, p_id: vote.dataset.id });
      document.querySelectorAll('[data-fo-vote][data-id="' + vote.dataset.id + '"]').forEach((b) => { b.classList.toggle("on", !!r.voted); b.setAttribute("aria-pressed", String(!!r.voted)); b.querySelector("b").textContent = r.score; });
    } catch (err) { O.toast(esc(why(err))); }
    vote.disabled = false; return;
  }
  const nw = el.closest("[data-fo-new]"); if (nw) { e.preventDefault(); compose(nw.dataset.foNew || null); return; }
  const fd = el.closest("[data-fo-feed]"); if (fd) { e.preventDefault(); openFeed({ place: fd.dataset.foFeed || null, room: fd.dataset.room || null }); return; }
  const rm = el.closest("[data-fo-room]"); if (rm) { e.preventDefault(); e.stopPropagation(); openFeed({ room: rm.dataset.foRoom || null }); return; }
  const so = el.closest("[data-fo-sort]"); if (so) { e.preventDefault(); openFeed({ sort: so.dataset.foSort }); return; }
  const kd = el.closest("[data-fo-kind]"); if (kd) { e.preventDefault(); openFeed({ kind: kd.dataset.foKind || null }); return; }
  const si = el.closest("[data-fo-signin]"); if (si) { e.preventDefault(); O.openDash("account"); return; }
  const rp = el.closest("[data-fo-report]"); if (rp) { e.preventDefault(); report(rp.dataset.foReport, rp.dataset.id); return; }
  const bk = el.closest("[data-fo-block]"); if (bk) { e.preventDefault(); if (!signedIn()) { O.openDash("account"); return; } block(bk.dataset.foBlock); return; }
  const sh = el.closest("[data-fo-share]");
  if (sh) {
    e.preventDefault();
    const url = (window.OWA_SITE || location.origin) + "/t/" + sh.dataset.foShare;
    if (navigator.share) navigator.share({ url }).catch(() => {}); else navigator.clipboard.writeText(url).then(() => O.toast(esc(t_("Link copied."))));
    return;
  }
  const dl = el.closest("[data-fo-del]");
  if (dl) {
    e.preventDefault();
    if (dl.dataset.sure !== "1") { dl.dataset.sure = "1"; dl.textContent = t_("Delete for good?"); setTimeout(() => { if (dl.isConnected) { dl.dataset.sure = ""; dl.textContent = t_("Delete"); } }, 4000); return; }
    dl.disabled = true;
    try {
      await rpc("forum_delete", { p_kind: dl.dataset.foDel, p_id: dl.dataset.id });
      O.toast(esc(t_("Deleted.")));
      if (dl.dataset.foDel === "thread") openFeed({}); else { keepScroll = true; openThread(V.thread); }
    } catch (err) { O.toast(esc(why(err))); dl.disabled = false; }
    return;
  }
  const rt = el.closest("[data-fo-replyto]");
  if (rt) {
    e.preventDefault();
    const host = rt.closest(".fo-c"), open = host.nextElementSibling && host.nextElementSibling.classList.contains("fo-reply") ? host.nextElementSibling : null;
    document.querySelectorAll(".fo-c + .fo-reply").forEach((f) => f.remove());
    if (open) return;
    host.insertAdjacentHTML("afterend", replyBox(rt.dataset.foReplyto));
    const ta = host.nextElementSibling.querySelector("textarea"); if (ta) ta.focus();
    return;
  }
  // a card opens its thread, unless the click was on a button or a link inside it
  const cd = el.closest("[data-fo-open]");
  if (cd && !el.closest("button, a")) { e.preventDefault(); openThread(cd.dataset.foOpen); }
});
document.addEventListener("keydown", (e) => { const cd = e.key === "Enter" && e.target.matches && e.target.matches("[data-fo-open]") ? e.target : null; if (cd) openThread(cd.dataset.foOpen); });
document.addEventListener("submit", async (e) => {
  const f = e.target.closest && e.target.closest(".fo-reply"); if (!f) return;
  e.preventDefault();
  if (!needAccount()) return;
  const ta = f.querySelector("textarea"), btn = f.querySelector('[type="submit"]'), msg = f.querySelector(".fo-msg");
  if (!ta || !ta.value.trim()) return;
  btn.disabled = true; msg.textContent = "";
  try {
    await rpc("forum_reply", { p_thread: V.thread, p_body: ta.value, p_parent: f.dataset.parent || null });
    keepScroll = true; await openThread(V.thread);
    O.toast(esc(t_("Reply posted.")));
  } catch (err) { msg.textContent = why(err); btn.disabled = false; }
});
// signed in or out while the forum is open: the page shows the right buttons
window.addEventListener("owa:auth", () => {
  if (!$("sheet").classList.contains("open")) return;
  if ($("sh-body").querySelector(".fo-thread") && V.thread) { keepScroll = true; openThread(V.thread); }
  else if ($("fo-list")) openFeed({});
});

window.OWA_FORUM = { openFeed, openThread, placeSection, compose };
})();

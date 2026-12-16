// Open Wine Atlas: the public page of tasting notes (web only).
//
// Every note members published, in one place: the latest first, with a search by wine, place or member, the countries
// the wines come from and, for one wine, all its notes. Reading is open to every visitor. Notes come from one database
// function (public_notes, see supabase/migrations/…_public_notes.sql) that applies privacy and moderation first; the
// cards are the ones of the Passport (passport.js).
(() => {
"use strict";
const O = window.OWA;
if (!O || window.OWA_NOTES) return;
const { esc, t_, cname } = O;
const $ = (id) => document.getElementById(id);
const N_ = (x) => x;
const PAGE = 20;
const fmt = (n) => Number(n || 0).toLocaleString(O.LOCALE);

// as the signed-in member when there is one (members they blocked stay out), else with the public key
async function rpc(name, args) {
  const A = window.OWA_ACCOUNT;
  if (A && A.signedIn() && A.rpc) return A.rpc(name, args);
  return window.OWA_PASSPORT.rpc(name, args);
}

const SORT = { new: N_("Latest"), top: N_("Highest score") };
// what the page shows now; wine: an LWIN number or the name as written, label: how the wine is called in the title
const V = { q: "", wine: null, label: "", country: null, sort: "new", notes: [], total: 0, token: 0 };
const chip = (attr, v, l, on) => '<button class="mini-btn" ' + attr + '="' + esc(v) + '" aria-pressed="' + on + '">' + l + "</button>";
function setUrl() {
  const n = V.wine && /^\d{7}$/.test(V.wine) ? V.wine : "all";
  try { history.replaceState(null, "", "/?n=" + n); } catch (e) {}
}

async function open(opts = {}) {
  Object.assign(V, { q: opts.q || "", wine: opts.wine || null, label: opts.label || "", country: null, sort: "new" });
  O.closeDash && O.closeDash();
  O.sheetChanged && O.sheetChanged();
  const head = $("sh-head"), body = $("sh-body"), tk = ++V.token;
  head.innerHTML = '<div class="eyebrow"><span>' + (V.wine ? t_("Tasting notes") : t_("From our members")) + '</span></div><h2 id="no-title">' + esc(V.wine ? V.label || t_("One wine") : t_("Tasting notes")) + "</h2>" +
    '<div class="crumbs">' + (V.wine ? '<button class="inline" data-no-all>' + t_("All tasting notes") + "</button>" : t_("Wines tasted by members, in their own words.")) + "</div>";
  body.innerHTML = '<div class="sec no-bar">' +
      (V.wine ? "" : '<input id="no-q" type="search" autocomplete="off" maxlength="80" value="' + esc(V.q) + '" placeholder="' + esc(t_("Search a wine, a place or a member")) + '" aria-label="' + esc(t_("Search a wine, a place or a member")) + '">') +
      '<div class="fo-chips" id="no-sort"></div><div class="fo-chips" id="no-cc"></div></div>' +
    '<div class="sec"><h3 id="no-count" aria-live="polite">' + t_("Loading…") + '</h3><div class="pp-notes" id="no-list"></div><p class="pp-cta" id="no-more"></p></div>' +
    '<div class="sec"><button class="mini-btn" data-no-write>' + t_("Write a tasting note") + "</button></div>" +
    '<div class="source">' + t_("Tasting notes are the members' own and are shown as written. Wine is for adults: taste with care.") + "</div>";
  body.scrollTop = 0;
  $("sheet").classList.add("open");
  setUrl();
  const q = $("no-q");
  if (q) { let wait = 0; q.oninput = () => { clearTimeout(wait); wait = setTimeout(() => { if (q.value.trim() === V.q) return; V.q = q.value.trim(); V.country = null; load(); }, 300); }; }
  await O.loadPassport();
  if (tk === V.token) load();
}

// the first page, or the next one
async function load(more) {
  const tk = ++V.token, list = $("no-list"); if (!list) return;
  if (!more) list.setAttribute("aria-busy", "true");
  let r = null;
  try { r = await rpc("public_notes", { p_q: V.q || null, p_wine: V.wine, p_country: V.country, p_sort: V.sort, p_limit: PAGE, p_offset: more ? V.notes.length : 0 }); } catch (e) { console.warn(e); }
  if (tk !== V.token || !$("no-list")) return;
  list.removeAttribute("aria-busy");
  if (!r || !Array.isArray(r.notes)) {
    if (more) { O.toast(t_("The tasting notes could not load. Please try again.")); return; }
    $("no-count").textContent = ""; $("no-more").innerHTML = "";
    list.innerHTML = '<p class="pp-empty">' + t_("The tasting notes could not load. Please try again.") + "</p>"; return;
  }
  V.notes = more ? V.notes.concat(r.notes) : r.notes; V.total = r.total;
  const P = window.OWA_PASSPORT, html = r.notes.map((n) => P.noteCard(n, { byline: true })).join("");
  if (V.wine && !V.label && V.notes[0]) { V.label = V.notes[0].wine || ""; $("no-title").textContent = V.label; }
  if (more) list.insertAdjacentHTML("beforeend", html);
  else list.innerHTML = html || '<p class="pp-empty">' + (V.q ? t_("No tasting note matches your search.") : t_("No tasting notes here yet.")) + "</p>";
  $("no-count").textContent = r.total === 1 ? t_("1 note") : r.members > 1 ? t_("{n} notes from {m} members", { n: fmt(r.total), m: fmt(r.members) }) : t_("{n} notes", { n: fmt(r.total) });
  $("no-more").innerHTML = V.notes.length < r.total && r.notes.length ? '<button class="mini-btn" data-no-more>' + t_("Show more") + "</button>" : "";
  $("no-sort").innerHTML = r.total > 1 ? Object.entries(SORT).map(([k, l]) => chip("data-no-sort", k, t_(l), V.sort === k)).join("") : "";
  const cc = (r.countries || []).slice(0, 12);
  $("no-cc").innerHTML = cc.length > 1 ? chip("data-no-cc", "", t_("All countries"), !V.country) + cc.map(([c, n]) => chip("data-no-cc", c, esc(cname(c)) + " <small>" + fmt(n) + "</small>", V.country === c)).join("") : "";
  P.mapNotes(V.notes);
}

document.addEventListener("click", (e) => {
  const el = e.target; if (!el.closest) return;
  if (el.closest("[data-no-all]")) { e.preventDefault(); open(); return; }
  if (el.closest("[data-no-write]")) { e.preventDefault(); O.openDash("journal"); return; }
  const mo = el.closest("[data-no-more]"); if (mo) { e.preventDefault(); mo.disabled = true; load(true).finally(() => { mo.disabled = false; }); return; }
  const so = el.closest("[data-no-sort]"); if (so) { e.preventDefault(); V.sort = so.dataset.noSort; load(); return; }
  const cc = el.closest("[data-no-cc]"); if (cc) { e.preventDefault(); V.country = cc.dataset.noCc || null; load(); }
});

window.OWA_NOTES = { open };
})();

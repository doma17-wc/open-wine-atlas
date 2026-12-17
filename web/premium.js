// The pages /premium, /classroom and /join. Whether Premium is open, its prices and its dates come from the database
// (premium_status, supabase/migrations/20261216173000_premium.sql): nothing about them is written in these files.
// While it is closed the pages say that it opens soon. The atlas team sees them, with a bar to look at every version.
(() => {
  const C = window.OWA_CONFIG || {}, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const SB_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js";
  const track = (name, data) => { try { window.va && window.va("event", { name, data }); } catch (e) {} };
  const from = (new URLSearchParams(location.search).get("from") || "").slice(0, 30);
  const signedIn = () => { try { return !!localStorage.getItem("owa.auth"); } catch (e) { return false; } };

  async function status() {
    if (signedIn()) {
      await new Promise((ok, no) => { if (window.supabase) return ok(); const s = document.createElement("script"); s.src = SB_JS; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "owa.auth" } });
      await sb.auth.getSession();
      const { data, error } = await sb.rpc("premium_status");
      if (error) throw error;
      return data;
    }
    const r = await fetch(C.supabaseUrl + "/rest/v1/rpc/premium_status", { method: "POST", headers: { apikey: C.supabaseKey, "Content-Type": "application/json" }, body: "{}" });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  const day = (iso, year) => { const d = new Date(new Date(iso).getTime() - 1000); return d.toLocaleDateString("en-GB", Object.assign({ day: "numeric", month: "long", timeZone: "Europe/Zurich" }, year ? { year: "numeric" } : {})); };
  const first = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Zurich" });
  const money = (cur, n) => cur + " " + (Number.isInteger(+n) ? String(+n) : (+n).toFixed(2));

  function paint(p) {
    const o = p.offer || {}, m = (n) => money(o.currency || "CHF", n);
    // the version of the page: the launch price, the Founding price after it, or the normal price
    const v = p.phase === "launch" ? "launch" : p.founding ? "founding" : "regular";
    const values = {
      launch: m(o.launch), renew: m(o.renew), year: m(o.year), month: m(o.month), save: m(Math.round((12 * o.month - o.year) * 100) / 100),
      free: m(0), price: m(v === "regular" ? o.year : o.launch),
      opens: p.opens_at ? String(new Date(p.opens_at).toLocaleDateString("en-GB", { day: "numeric", timeZone: "Europe/Zurich" })) : "",
      last: p.launch_until ? day(p.launch_until) : "", lasty: p.launch_until ? day(p.launch_until, true) : "", after: p.launch_until ? first(p.launch_until) : "",
      founding: p.founding_until ? day(p.founding_until, true) : "", until: p.until ? day(p.until, true) : "",
    };
    $$("[data-v]").forEach((x) => { x.textContent = values[x.dataset.v] || ""; });
    // data-if="launch founding": shown in these versions; data-who="in out paid class team": for these visitors
    const who = [p.signed_in ? "in" : "out", p.why === "paid" || p.why === "class" ? p.why : "nopay"];
    $$("[data-if]").forEach((x) => { x.hidden = !x.dataset.if.split(" ").includes(v); });
    $$("[data-who]").forEach((x) => { x.hidden = !x.dataset.who.split(" ").every((w) => who.includes(w)) || (x.dataset.if ? !x.dataset.if.split(" ").includes(v) : false); });
    $$("[data-subscribe]").forEach((b) => { b.onclick = () => {
      track("premium_subscribe", { plan: v, from });
      // Premium is bought in the apps, through Apple and Google. The addresses of the apps come from the database
      const apps = p.apps || {}, box = $("#getApp"), s = $("#paySay");
      $$("[data-app]").forEach((a) => { const u = apps[a.dataset.app]; a.hidden = !/^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(u || ""); if (!a.hidden) a.href = u; });
      s.hidden = !!(apps.ios || apps.android); s.textContent = "The apps are not in the stores yet.";
      box.hidden = false; box.focus({ preventScroll: true }); box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }; });
    if (p.team) team(p, v);
  }
  // the atlas team: which version to look at, kept in the address
  function team(p, v) {
    if ($(".team")) return;
    const el = document.createElement("div"); el.className = "team"; el.setAttribute("role", "note");
    el.innerHTML = '<div class="wrap"><span>' + (p.hidden ? "Only the atlas team sees this page now." : "Seen as") + "</span>" +
      [["launch", "Launch price"], ["regular", "Normal price"], ["founding", "Founding price"]].map(([k, t]) => '<a href="?as=' + k + '"' + (k === v ? ' aria-current="page"' : "") + ">" + t + "</a>").join("") + "</div>";
    if (document.body.dataset.page === "premium") document.body.appendChild(el);
    else if (p.hidden) { el.querySelector(".wrap").innerHTML = "<span>Only the atlas team sees this page now.</span>"; document.body.appendChild(el); }
  }
  function show(p) {
    if (!p || !p.open) { document.body.dataset.state = "soon"; return; }
    const as = p.team && new URLSearchParams(location.search).get("as");
    if (as) p = Object.assign({}, p, { phase: as === "launch" ? "launch" : "regular", founding: as === "founding", signed_in: as === "founding", why: undefined });
    paint(p);
    document.body.dataset.state = "open";
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    if (!p.hidden) track(document.body.dataset.page + "_view", { from });
  }
  if (document.body.dataset.page !== "join") status().then(show, () => show(null));
  else status().then((p) => { if (p && p.open) $$(".if-premium").forEach((x) => { x.hidden = false; }); }, () => {});

  // ---------- /join: a code becomes the link to the class
  const jf = $("#joinForm");
  if (jf) jf.addEventListener("submit", (e) => {
    e.preventDefault();
    let c = jf.code.value.trim(); const m = /[?&]class=([^&#\s]+)/.exec(c); // a whole link works too
    c = decodeURIComponent(m ? m[1] : c).toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (c.length < 5) { $("#joinSay").textContent = "Please type the whole code, for example VOUGEOT-K7M2A."; jf.code.focus(); return; }
    location.href = "/?class=" + encodeURIComponent(c);
  });

  // ---------- /classroom: the message for the class, and the letter to us
  const cp = $("#copyMsg");
  if (cp) cp.onclick = () => {
    const t = [...cp.parentNode.querySelectorAll("p")].map((x) => x.textContent.trim().replace(/\s+/g, " ")).join("\n\n").replace("openwineatlas.com/?", "https://www.openwineatlas.com/?");
    navigator.clipboard.writeText(t).then(() => { cp.textContent = "Copied"; setTimeout(() => { cp.textContent = "Copy the message"; }, 2500); }, () => {});
  };
  const sf = $("#schoolForm");
  if (sf) sf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const say = $("#schoolSay"), btn = sf.querySelector("button"), val = (k) => sf.elements[k].value.trim();
    const tell = (t, err) => { say.textContent = t; say.classList.toggle("err", !!err); };
    if (!val("name")) { tell("Please write your name.", true); return sf.elements.name.focus(); }
    if (!/^\S+@\S+\.\S{2,}$/.test(val("email"))) { tell("Please check your email address, so we can answer.", true); return sf.elements.email.focus(); }
    btn.disabled = true; tell("Sending…");
    try {
      const r = await fetch(C.supabaseUrl + "/functions/v1/school", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(["name", "email", "school", "students", "message", "website"].map((k) => [k, val(k)]))) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { track("classroom_contact"); sf.reset(); tell("Thank you. We have your message and answer by email."); btn.hidden = true; return; }
      tell(r.status === 429 ? "That was too many messages in a short time. Please write to hello@openwineatlas.com." : "Your message could not be sent. Please try again, or write to hello@openwineatlas.com.", true);
    } catch (x) { tell("Your message could not be sent. Please try again, or write to hello@openwineatlas.com.", true); }
    btn.disabled = false;
  });
})();

// Premium in the iPhone, iPad and Android apps: the offer, buying, restoring and managing. Loaded only in the apps, when
// somebody opens the offer (openPremium in index.src.html). Apple or Google take the payment (mobile/src/app.js); prices
// come from the store in the buyer's currency and are never written here. The web page is /premium.
(() => {
"use strict";
const O = window.OWA, APP = window.OWA_APP || {}, STORE = APP.store, { t_, esc } = O;
const SHOP = APP.platform === "ios" ? "App Store" : "Google Play", NAMES = { app_store: "App Store", play_store: "Google Play" };
let PACKS = null, PICK = null, BUSY = false, SAY = "", open = false;
const account = () => (window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn() ? window.OWA_ACCOUNT : null);
const plan = () => O.plan || {};
const paid = () => ["paid", "class"].includes(plan().why);

const css = document.createElement("style");
css.textContent = `
.prm { display: grid; gap: 14px; }
.prm-ticks { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.prm-ticks li { position: relative; padding-left: 24px; color: var(--text2); }
.prm-ticks li::before { content: ""; position: absolute; left: 3px; top: 6px; width: 10px; height: 5px; border: solid var(--gold); border-width: 0 0 2px 2px; transform: rotate(-45deg); }
.prm fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; } .prm legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
.prm-opt { display: grid; grid-template-columns: auto 1fr auto; gap: 2px 12px; align-items: center; min-height: 44px; padding: 12px 14px; border: 1px solid var(--line2); border-radius: var(--r); cursor: pointer; }
.prm-opt:has(input:checked) { border-color: var(--gold); background: rgba(231,192,106,.08); } .prm-opt:focus-within { outline: 2px solid var(--focus); outline-offset: 2px; }
.prm-opt input { accent-color: var(--gold); width: 18px; height: 18px; margin: 0; } .prm-opt b { font-size: 16px; } .prm-opt .p { font-weight: 600; text-align: right; white-space: nowrap; }
.prm-opt small { grid-column: 2 / -1; color: var(--text2); font-size: 13px; }
.prm .buy { justify-self: stretch; min-height: 48px; background: var(--gold); color: var(--on-gold); border-color: transparent; font: 600 16px var(--f-body); } .prm .buy:disabled { opacity: .55; }
.prm .fine { font-size: 12.5px; color: var(--muted); } .prm-links { display: flex; flex-wrap: wrap; gap: 4px 18px; } .prm-links > * { min-height: 32px; display: inline-flex; align-items: center; }
.prm-say:empty { display: none; }`;
document.head.appendChild(css);

const yearly = (p) => /annual|year|^P1Y|^P12M/i.test([p.id, p.period].join(" "));
const per = (p) => (yearly(p) ? t_("{price} a year", { price: p.price }) : t_("{price} a month", { price: p.price }));
function ticks() {
  return '<ul class="prm-ticks">' + [t_("Quizzes and games without a daily limit"), t_("A study dashboard built around your exam date"), t_("Timed practice tests"),
    t_("Cards that come back when it is time to review"), t_("Levels, and your progress on the map")].map((x) => "<li>" + x + "</li>").join("") + "</ul>";
}
const links = () => '<div class="prm-links fine"><a href="/terms">' + t_("Terms of Use") + '</a><a href="/privacy">' + t_("Privacy policy") + '</a><button type="button" class="link-btn" data-prm="restore">' + t_("Restore purchases") + "</button></div>";
const say = () => '<p class="prm-say" role="status">' + esc(SAY) + "</p>";

function html() {
  const P = plan(), head = '<h2 id="prmTitle">Premium</h2>';
  if (paid()) {
    const shop = NAMES[P.store], day = P.until ? O.planDay(P.until, true) : "", here = shop === SHOP;
    return head + "<p>" + (P.why === "class" ? t_("You have Premium through your class until {day}.", { day }) : P.renews ? t_("You have Premium. It renews on {day}.", { day }) : t_("You have Premium until {day}.", { day })) + "</p>" + ticks() +
      (here ? '<button type="button" class="primary" data-prm="manage">' + t_("Change or cancel the subscription") + "</button>" : shop ? "<p>" + t_("You subscribed in {store}. You can change or cancel it there.", { store: shop }) + "</p>" : "") + say();
  }
  const open_ = P.why === "launch" ? '<p>' + t_("Premium is open for you until {day}.", { day: O.planDay(P.until) }) + " " + t_("Subscribe to keep it after that day.") + "</p>" : "<p>" + t_("Learn it, remember it, be ready for your exam.") + "</p>";
  if (!account()) return head + open_ + ticks() + "<p>" + t_("Sign in first, so Premium also works on your other devices.") + '</p><button type="button" class="primary buy" data-prm="signin">' + t_("Sign in or create an account") + "</button>" + links() + say();
  if (!PACKS) return head + open_ + ticks() + (SAY ? say() + '<button type="button" class="primary" data-prm="again">' + t_("Try again") + "</button>" : '<p role="status">' + t_("Loading…") + "</p>") + links();
  const cur = PACKS.find((p) => p.id === PICK) || PACKS[0];
  return head + open_ + ticks() + "<fieldset><legend>" + t_("Choose how to pay") + "</legend>" + PACKS.map((p) =>
      '<label class="prm-opt"><input type="radio" name="prm" value="' + esc(p.id) + '"' + (p === cur ? " checked" : "") + "><b>" + (yearly(p) ? t_("Yearly") : t_("Monthly")) + '</b><span class="p">' + esc(per(p)) + "</span>" +
      (p.intro ? "<small>" + esc(yearly(p) ? t_("First year {price}", { price: p.intro }) : t_("First month {price}", { price: p.intro })) + "</small>" : "") + "</label>").join("") + "</fieldset>" +
    '<button type="button" class="primary buy" data-prm="buy"' + (BUSY ? " disabled" : "") + ">" + (BUSY ? t_("One moment…") : t_("Subscribe")) + "</button>" + say() +
    '<p class="fine">' + t_("You pay through {store}. The subscription renews by itself at {price} until you cancel. You can cancel at any time in the settings of {store}, at least 24 hours before it renews.", { store: SHOP, price: esc(per(cur)) }) + "</p>" + links();
}
function draw() { if (open && O.modalOpen("prm")) O.openModal('<div class="prm">' + html() + "</div>"); }
async function load() {
  if (!account() || paid()) return;
  PACKS = null; SAY = ""; draw();
  try {
    const l = await STORE.offer(plan().offering);
    if (!l.length) throw new Error("no products");
    PACKS = l.sort((a, b) => yearly(b) - yearly(a));
    if (!PACKS.some((p) => p.id === PICK)) PICK = PACKS[0].id;
  } catch (e) { console.warn("store", e); SAY = t_("The prices could not be loaded. Please check your connection."); }
  draw();
}
// the server asks RevenueCat what this account has, then the page asks the server. The store can need a few seconds.
async function confirm_() {
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 1500 * i));
    try { await account().syncPlan(); } catch (e) { console.warn("sync", e); }
    if (plan().why === "paid") return true;
  }
  return false;
}
async function run(f) { if (BUSY) return; BUSY = true; SAY = ""; draw(); try { await f(); } catch (e) { console.warn("store", e); SAY = t_("That did not work. Please try again. If you already paid, tap Restore purchases."); } BUSY = false; draw(); }
const late = () => { SAY = t_("The payment went through. Premium opens here in a moment; if not, tap Restore purchases."); };
const ACT = {
  buy: () => run(async () => {
    if (!(await STORE.buy(PICK, plan().offering))) return;      // closed without buying
    if (await confirm_()) O.toast(t_("Welcome to Premium.")); else late();
  }),
  restore: () => {
    if (!account()) { SAY = t_("Sign in first, so Premium also works on your other devices."); return draw(); }
    run(async () => {
      const has = await STORE.restore();
      if (!has) SAY = t_("No subscription was found for this {store} account.", { store: SHOP });
      else if (await confirm_()) O.toast(t_("Premium is back.")); else late();
    });
  },
  manage: () => STORE.manage(), again: load,
  signin: () => { open = false; O.closeModal(); O.openDash("account"); },
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-prm]"); if (b && ACT[b.dataset.prm]) ACT[b.dataset.prm](); });
document.addEventListener("change", (e) => { if (e.target.name === "prm") { PICK = e.target.value; draw(); const r = document.querySelector('.prm input[value="' + CSS.escape(PICK) + '"]'); if (r) r.focus(); } });

window.OWA_STORE = { open() { open = true; SAY = ""; O.openModal('<div class="prm">' + html() + "</div>"); if (!PACKS) load(); }, forget() { PACKS = null; } };
window.addEventListener("owa:auth", () => { PACKS = null; });
})();

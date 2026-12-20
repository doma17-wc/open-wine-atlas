// Open Wine Atlas in the App Store and Google Play apps.
//
// This file runs before the atlas page (web/index.html, copied into www/ by scripts/build-www.mjs). The page is the
// same as on the site; what changes in the apps:
//   * data (tiles, place files, map fonts, study data) is read from the site, not shipped in the app
//   * links that leave the map open in the in-app browser, never inside the app's window
//   * sharing uses the phone's share sheet, links shared point to www.openwineatlas.com
//   * notifications (daily challenge, replies) through Apple and Google push
//   * Premium is bought through Apple or Google (premium.js), never through a web payment page: store rules. While
//     "premium" is false in app.config.json the app sells nothing: premium.js stays out and the page shows no Premium
//   * the Android back button closes what is open first
// window.OWA_APP tells the page it runs inside an app (and on which platform).
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Keyboard, KeyboardStyle } from "@capacitor/keyboard";
import { PushNotifications } from "@capacitor/push-notifications";
import { site, premium } from "../app.config.json";

const SITE = site.replace(/\/$/, "");
export const platform = Capacitor.getPlatform(); // ios, android or web (a browser preview of www/)
export const native = Capacitor.isNativePlatform();

window.OWA_SITE = SITE;
window.OWA_DATA_BASE = SITE + "/";

// ---------- data from the site
// the page asks for data/…, /data/…, fonts/…, places/… as if it were on the site
const REMOTE = /^\/?(data|fonts|places|r|records|reels|story|api)\//;
const toSite = (u) => SITE + "/" + u.replace(/^\//, "");
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  if (typeof input === "string" && !/^[a-z][a-z0-9+.-]*:/i.test(input) && REMOTE.test(input)) input = toSite(input);
  else if (input instanceof Request) {
    const u = new URL(input.url);
    if (own(u) && REMOTE.test(u.pathname)) input = new Request(toSite(u.pathname + u.search), input);
  }
  return nativeFetch(input, init);
};

// ---------- links
// every page of the site except the map itself opens in the in-app browser, the terms and the privacy policy too: it has
// a way back, and the text is always the current one.
// On iPhone the page lives at capacitor://localhost. There URL.origin is "null" and the scheme of a URL cannot be
// changed to https, so "is this our own page" is asked with scheme and host, and site addresses are put together anew.
const own = (url) => url.protocol === location.protocol && url.host === location.host;
const onSite = (url) => (own(url) ? SITE + url.pathname.replace(/\.html$/, "").replace(/^\/index$/, "/") + url.search + url.hash : url.href);
function openOutside(href) {
  const url = new URL(href, location.href);
  if (!/^(https?|capacitor):$/.test(url.protocol)) return Promise.resolve();
  return Browser.open({ url: onSite(url), presentationStyle: "popover" });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[href]");
  if (!a || e.defaultPrevented) return;
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
  const url = new URL(href, location.href);
  if (own(url) && (url.pathname === "/" || url.pathname === "/index.html")) return; // the map stays in the app
  e.preventDefault();
  // Premium is bought in the app, through Apple or Google: the same link opens the offer here
  if (own(url) && url.pathname === "/premium") { if (window.OWA && window.OWA.openPremium) window.OWA.openPremium(url.searchParams.get("from")); return; }
  openOutside(url.href);
}, true);
const nativeOpen = window.open.bind(window);
window.open = (u, target, features) => {
  if (u && native) { openOutside(String(u)); return null; }
  return nativeOpen(u, target, features);
};

// ---------- share sheet (Android's web view has no navigator.share)
if (native) {
  navigator.share = async (data) => {
    const url = data && data.url ? String(data.url).replace(location.origin, SITE) : undefined;
    await Share.share({ title: data && data.title, text: data && data.text, url, dialogTitle: data && data.title });
  };
  navigator.canShare = () => true;
}

// ---------- the app's shell
window.OWA_APP = { platform, native, site: SITE, premium };
if (native) {
  // the map somebody chose before Topo left the apps (runs before the page reads it)
  try { if (localStorage.getItem("owa.base") === "topo") localStorage.removeItem("owa.base"); } catch (e) {}
  document.documentElement.classList.add("owa-app", "owa-" + platform);
  // Founding membership is an offer of the website, paid there. Apple and Google do not allow an app to lead to it.
  // Apple also sends back apps that announce what is not there yet: no "Coming soon" in the list of regions.
  const css = document.createElement("style");
  // The clock and the battery stand over the map, which can be light (Paper, Topo) or dark: a strip in the colour of the
  // theme behind them, and their own colour goes with the theme.
  css.textContent = ".owa-app .fm-link, .owa-app .fm-card:not(.prem-card), .owa-app .fm-reserve:not(.prem-line), .owa-app body:not([data-plan='open']) #openStudyDash:not([hidden]):has(#studyDashPill:not([hidden])) { display: none !important; }" +
    ".owa-app body::before { content: ''; position: fixed; z-index: 2; left: 0; right: 0; top: 0; height: var(--sat, 0px); background: color-mix(in srgb, var(--night) 78%, transparent); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); pointer-events: none; }" +
    // Topo comes from OpenTopoMap, a free-time project on a small server without any promise: fine as an extra on the site,
    // not for an app people pay for. Atlas, Paper and Satellite stay.
    ".owa-app [data-base='topo'] { display: none !important; }" +
    // with the keyboard open a phone has little room left: it goes to what is being written
    "@media (max-width: 760px) { .owa-kb .dash-tabs, .owa-kb .dash-sub { display: none !important; } }";
  document.head.appendChild(css);
  // The keyboard makes the page shorter (--kb in the styles) instead of pushing it up or covering it, and the field that
  // is being written in comes into sight in its own panel. The bar above the keyboard has the button that closes it.
  if (platform === "ios") {
    const root = document.documentElement.style;
    const show = () => { const e = document.activeElement; if (e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) e.scrollIntoView({ block: e.offsetHeight > 160 ? "nearest" : "center" }); };
    const keyboard = (h) => {
      root.setProperty("--kb", h + "px");
      if (h) root.setProperty("--safe-area-inset-bottom", "0px"); else root.removeProperty("--safe-area-inset-bottom");
      document.documentElement.classList.toggle("owa-kb", h > 0);
      if (h) requestAnimationFrame(show);
    };
    Keyboard.setAccessoryBarVisible({ isVisible: true }).catch(() => {});
    Keyboard.addListener("keyboardWillShow", (k) => keyboard(k.keyboardHeight));
    Keyboard.addListener("keyboardDidShow", (k) => keyboard(k.keyboardHeight));
    Keyboard.addListener("keyboardWillHide", () => keyboard(0));
    document.addEventListener("focusin", () => { if (parseFloat(root.getPropertyValue("--kb")) > 0) setTimeout(show, 60); });
  }
  const barStyle = () => {
    const light = document.documentElement.dataset.theme === "light";
    StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {});
    if (platform === "ios") Keyboard.setStyle({ style: light ? KeyboardStyle.Light : KeyboardStyle.Dark }).catch(() => {});
  };
  barStyle();
  new MutationObserver(barStyle).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (platform === "android") StatusBar.setBackgroundColor({ color: "#0b0b0d" }).catch(() => {});

  // Android back: the page keeps one step for everything opened (BACK in index.src.html); on the first step close what
  // is still open, then leave the app
  App.addListener("backButton", ({ canGoBack }) => {
    if (history.state && history.state.owa && history.state.i > 0) { history.back(); return; }
    const dialog = document.querySelector(".onb[role=dialog]");
    if (dialog) { dialog.remove(); return; }
    // the page closes My atlas, then the place sheet, on Escape
    const dash = document.getElementById("dash"), sheet = document.getElementById("sheet");
    if ((dash && !dash.hidden) || (sheet && sheet.classList.contains("open"))) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    if (canGoBack) history.back(); else App.minimizeApp();
  });

  // links to the site opened from mail or another app (universal links / app links): show the same thing here
  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      let q = u.search;
      const m = u.pathname.match(/^\/(t|u)\/([^/]+)/);
      if (m) q = "?" + m[1] + "=" + encodeURIComponent(m[2]);
      location.href = "/index.html" + q + u.hash;
    } catch (e) {}
  });
}

// ---------- the signed-in account, once the page has it
export const account = () => window.OWA_ACCOUNT && window.OWA_ACCOUNT.signedIn() && window.OWA_ACCOUNT.userId ? window.OWA_ACCOUNT.userId() : null;
// the page reads config.js on its own time, and this file runs before it: wait for it instead of giving up
const config = () => (window.OWA_CONFIG ? Promise.resolve(window.OWA_CONFIG) : new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = "/config.js"; s.onload = () => (window.OWA_CONFIG ? ok(window.OWA_CONFIG) : no(new Error("config"))); s.onerror = () => no(new Error("config"));
  document.head.appendChild(s);
}));
async function rpc(name, args) {
  if (account() && window.OWA_ACCOUNT.rpc) return window.OWA_ACCOUNT.rpc(name, args);
  const C = await config();
  const r = await nativeFetch(C.supabaseUrl + "/rest/v1/rpc/" + name, { method: "POST",
    headers: { apikey: C.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify(args || {}) });
  if (!r.ok) throw new Error(name + " " + r.status);
  return r.text().then((t) => (t ? JSON.parse(t) : null));
}

// ---------- notifications
let pushToken = null;
const PUSH_KEY = "owa.push"; // what the server was told last: { token, uid, lang, tz, at }
const SESSION_KEY = "owa.auth"; // AUTH_KEY in web/account.js
const stored = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
// Tells the server which phone this is, whose it is, its language and time zone: when one of them changed, otherwise once a day.
async function savePhone() {
  if (!pushToken) return;
  const uid = account();
  if (!uid && stored(SESSION_KEY)) return; // the session is still being restored: "owa:auth" calls again
  const now = { token: pushToken, uid, lang: stored("owa.lang") || "en", tz: null };
  try { now.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) {}
  let was = null;
  try { was = JSON.parse(stored(PUSH_KEY)); } catch (e) {}
  if (was && Date.now() - was.at < 864e5 && Object.keys(now).every((k) => was[k] === now[k])) return;
  // the phone got a new address: the old one goes
  if (was && was.token && was.token !== now.token) await rpc("unregister_push", { p_token: was.token });
  // signed out: register_push() without an account keeps the earlier one, so the phone is taken off it first
  if (!uid && !(was && was.token === now.token && was.uid === null)) await rpc("unregister_push", { p_token: now.token });
  await rpc("register_push", { p_token: now.token, p_platform: platform, p_lang: now.lang, p_tz: now.tz });
  try { localStorage.setItem(PUSH_KEY, JSON.stringify({ ...now, at: Date.now() })); } catch (e) {}
}
// one after the other; what fails (no connection) is tried again at the next start, return or sign-in
let saving = Promise.resolve();
const savePhoneSoon = () => { saving = saving.then(savePhone).catch(() => {}); };
// Apple and Google both ask for this at every start: the address of a phone can change. The answer is "registration".
const refreshPhone = () => PushNotifications.checkPermissions().then((p) => { if (p.receive === "granted") return PushNotifications.register(); }).catch(() => {});
const push = {
  // asked from the page (My atlas › Account), never at the first start: Apple and Google both advise it
  async enable() {
    if (!native) return "unavailable";
    let p = await PushNotifications.checkPermissions();
    if (p.receive === "prompt" || p.receive === "prompt-with-rationale") p = await PushNotifications.requestPermissions();
    if (p.receive !== "granted") return "denied";
    await PushNotifications.register();
    return "granted";
  },
  async status() { return native ? (await PushNotifications.checkPermissions()).receive : "unavailable"; },
};
if (native) {
  PushNotifications.addListener("registration", ({ value }) => { pushToken = value; savePhoneSoon(); });
  PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const link = notification && notification.data && notification.data.link; // e.g. "?t=<id>" or "?daily=1"
    if (link && /^\?[\w=&%-]+$/.test(link)) location.href = "/index.html" + link;
  });
  refreshPhone();
  App.addListener("resume", refreshPhone);
  // signing in moves the phone to the account. Signing out and a new language are seen when the app is left
  window.addEventListener("owa:auth", savePhoneSoon);
  App.addListener("pause", savePhoneSoon);
}
window.OWA_APP.push = push;

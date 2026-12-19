// The app with Premium: everything in app.js, and buying. scripts/build-www.mjs starts here when "premium" is true in
// app.config.json, and with app.js alone when it is false.
import { Browser } from "@capacitor/browser";
import { Purchases } from "@revenuecat/purchases-capacitor";
import CONF from "../app.config.json";
import { platform, native, account } from "./app.js";

// ---------- Premium through Apple and Google (RevenueCat). The page draws the offer; this does the buying.
const rcKey = native ? CONF.revenuecat[platform] : "";
let rcReady = null, rcUser = null;
// gets the shop ready. It returns nothing on purpose: a plugin handed back by an async function is taken for a promise
// that never ends, and everything waiting for it stands still
async function rc() {
  if (!rcKey) throw new Error("store_not_configured");
  if (!rcReady) rcReady = Purchases.configure({ apiKey: rcKey, appUserID: account() || undefined }).then(() => { rcUser = account(); });
  await rcReady;
  const uid = account();
  if (uid && uid !== rcUser) { await Purchases.logIn({ appUserID: uid }); rcUser = uid; } // purchases belong to the atlas account
}
const isPremium = (info) => !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[CONF.revenuecat.entitlement]);
// the launch offering has only the yearly package: the monthly one comes from the normal offering
async function packages(name) {
  await rc(); const o = await Purchases.getOfferings(), cur = (o && o.current && o.current.availablePackages) || [];
  const named = (name && name !== "default" && o && o.all && o.all[name] && o.all[name].availablePackages) || [];
  return named.concat(cur.filter((p) => !named.some((x) => x.identifier === p.identifier)));
}
window.OWA_APP.store = {
  available: !!rcKey,
  // the packages of the offering the server names (premium_status: the launch price or the normal one), with prices in the
  // buyer's currency as the store shows them
  async offer(name) {
    return (await packages(name)).map((p) => ({ id: p.identifier, product: p.product.identifier, price: p.product.priceString,
      title: p.product.title, period: p.product.subscriptionPeriod, intro: p.product.introPrice ? p.product.introPrice.priceString : null }));
  },
  // buying needs an atlas account, so the subscription follows the member to the web and to other phones
  async buy(packageId, name) {
    if (!account()) throw new Error("sign_in");
    await rc();
    const pkg = (await packages(name)).find((p) => p.identifier === packageId);
    if (!pkg) throw new Error("no_package");
    try {
      const r = await Purchases.purchasePackage({ aPackage: pkg });
      return isPremium(r.customerInfo);
    } catch (e) {
      if (e && (e.userCancelled || e.code === "1" || /cancel/i.test(e.message || ""))) return false;
      throw e;
    }
  },
  async restore() { await rc(); const r = await Purchases.restorePurchases(); return isPremium(r.customerInfo); },
  async premium() { if (!rcKey) return false; await rc(); const r = await Purchases.getCustomerInfo(); return isPremium(r.customerInfo); },
  // Apple and Google manage the subscription (cancel, change plan) in their own pages
  manage() {
    return Browser.open({ url: platform === "ios" ? "https://apps.apple.com/account/subscriptions"
      : "https://play.google.com/store/account/subscriptions?package=com.openwineatlas.app" });
  },
};

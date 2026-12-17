// Premium subscriptions of every store (App Store, Google Play, and Stripe if it is ever connected to RevenueCat).
// Deployed with verify_jwt = false.
//
// Nothing that arrives here is believed. A call only says "look again at this account": the function then asks
// RevenueCat what the account has and writes that into public.store_subscriptions, which public.my_entitlement() and
// public.premium_status() read. So there is no shared password to keep, and a forged call changes nothing.
//   POST { event: {...} }   the webhook of RevenueCat (Integrations › Webhooks), for renewals, cancellations, refunds
//   POST { sync: true }     from the app right after a purchase or "Restore purchases", with the member's session
//
// The app logs in to RevenueCat with the Supabase user id as app_user_id, so that id is the account.
// The keys below are the public SDK keys, the same that are in the apps (mobile/app.config.json).
//
// Product ids (the same in App Store Connect, Google Play and RevenueCat):
//   owa_premium_monthly, owa_premium_annual, owa_premium_annual_founding (the launch price)
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RC_KEY = "appl_GjsiLaSKKPLGpyzhqRWrBXyeitD";
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORE: Record<string, string> = { app_store: "app_store", mac_app_store: "app_store", play_store: "play_store", stripe: "stripe", promotional: "promotional" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

type Sub = Record<string, any>;
// one row of store_subscriptions from what RevenueCat says about one product
export function rowOf(uid: string, product: string, s: Sub, now = Date.now()) {
  const store = STORE[s.store];
  if (!store) return null;
  const plan = String(s.product_plan_identifier || ""), name = plan ? product + ":" + plan : product;
  const t = (x: unknown) => (x ? Date.parse(String(x)) : NaN);
  const grace = t(s.grace_period_expires_date), ends = t(s.expires_date);
  const until = !isNaN(grace) && grace > ends ? grace : ends;
  const status = s.refunded_at ? "refunded" : !isNaN(until) && until <= now ? "expired"
    : s.billing_issues_detected_at ? "grace" : s.unsubscribe_detected_at ? "cancelled" : "active";
  return {
    id: (s.is_sandbox ? "sandbox:" : "") + store + ":" + uid + ":" + name,
    user_id: uid, store, product_id: name, entitlement: "premium", status,
    period: /annual|year/i.test(name) ? "annual" : /month/i.test(name) ? "monthly" : null,
    offer: /founding/i.test(name) ? "founding" : s.period_type === "intro" || s.period_type === "trial" ? "intro" : null,
    price: typeof s.price?.amount === "number" ? s.price.amount : null, currency: s.price?.currency || null,
    expires_at: isNaN(until) ? null : new Date(until).toISOString(),
    will_renew: store !== "promotional" && status !== "expired" && status !== "refunded" && !s.unsubscribe_detected_at,
    updated_at: new Date(now).toISOString(),
    last_event: { period_type: s.period_type, purchased: s.purchase_date, first: s.original_purchase_date, sandbox: !!s.is_sandbox },
  };
}

async function refresh(uid: string) {
  const { data: u } = await db.auth.admin.getUserById(uid);
  if (!u?.user) return 0; // only accounts of the atlas are looked up
  const r = await fetch("https://api.revenuecat.com/v1/subscribers/" + uid, { headers: { Authorization: "Bearer " + RC_KEY, Accept: "application/json" } });
  if (!r.ok) throw new Error("revenuecat " + r.status);
  const subs = ((await r.json())?.subscriber?.subscriptions || {}) as Record<string, Sub>;
  const rows = Object.entries(subs).filter(([p]) => /^(owa_premium|rc_promo_premium)/.test(p)).map(([p, s]) => rowOf(uid, p, s)).filter((x) => x) as NonNullable<ReturnType<typeof rowOf>>[];
  if (rows.length) { const { error } = await db.from("store_subscriptions").upsert(rows, { onConflict: "id" }); if (error) throw error; }
  // what RevenueCat no longer lists for this account (moved to another account with "Restore purchases") ends here
  const { data: have, error } = await db.from("store_subscriptions").select("id").eq("user_id", uid).neq("status", "expired");
  if (error) throw error;
  const gone = (have || []).map((x) => x.id).filter((id) => !rows.some((x) => x.id === id));
  if (gone.length) { const { error: e } = await db.from("store_subscriptions").update({ status: "expired", will_renew: false, updated_at: new Date().toISOString() }).in("id", gone); if (e) throw e; }
  return rows.filter((x) => x.status !== "expired" && x.status !== "refunded").length;
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  try {
    if (body?.sync) {
      const { data } = await db.auth.getUser((req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
      if (!data?.user) return json({ error: "sign in" }, 401);
      return json({ ok: true, active: await refresh(data.user.id) });
    }
    const ev = body?.event;
    if (!ev || typeof ev !== "object") return json({ error: "no event" }, 400);
    const ids = [ev.app_user_id, ev.original_app_user_id, ...[ev.aliases, ev.transferred_from, ev.transferred_to].flatMap((x) => (Array.isArray(x) ? x : []))];
    const who = [...new Set(ids.filter((x) => typeof x === "string" && UUID.test(x)).map((x: string) => x.toLowerCase()))].slice(0, 6);
    for (const id of who) await refresh(id);
    return json({ ok: true, accounts: who.length });
  } catch (e) { console.error(e); return json({ error: "try again" }, 500); } // RevenueCat sends it again
});

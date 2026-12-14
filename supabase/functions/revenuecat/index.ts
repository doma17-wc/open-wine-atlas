// RevenueCat webhook: one place for every Premium subscription, whether it was bought in the iOS app (App Store),
// in the Android app (Google Play) or on the web (Stripe, once RevenueCat is connected to it).
// Deployed with verify_jwt = false. RevenueCat sends the header "Authorization: <REVENUECAT_WEBHOOK_AUTH>" (set the
// same value in the RevenueCat dashboard, Integrations › Webhooks) and the function refuses anything else.
//
// The app logs in to RevenueCat with the Supabase user id as app_user_id, so event.app_user_id is the account.
// Each subscription is one row of public.store_subscriptions (id = store + original transaction id);
// public.my_entitlement() reads it for the page.
//
// Product ids (the same in App Store Connect, Google Play and RevenueCat):
//   owa_premium_monthly   7.90 a month
//   owa_premium_annual    69 a year
//   owa_premium_annual_founding   39 a year, introductory offer 19 the first year (Founding period only)
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const AUTH = Deno.env.get("REVENUECAT_WEBHOOK_AUTH") || "";
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORE: Record<string, string> = { APP_STORE: "app_store", MAC_APP_STORE: "app_store", PLAY_STORE: "play_store", STRIPE: "stripe", PROMOTIONAL: "promotional" };

// what the event means for access
function statusOf(ev: Record<string, any>): string | null {
  switch (ev.type) {
    case "INITIAL_PURCHASE": case "RENEWAL": case "UNCANCELLATION": case "PRODUCT_CHANGE": case "NON_RENEWING_PURCHASE": case "TRANSFER":
      return "active";
    case "CANCELLATION": // auto-renew turned off: access stays until expiration, unless it was a refund
      return ev.cancel_reason === "CUSTOMER_SUPPORT" ? "refunded" : "cancelled";
    case "BILLING_ISSUE": return "grace";
    case "SUBSCRIPTION_PAUSED": return "paused";
    case "EXPIRATION": return "expired";
    default: return null; // TEST, SUBSCRIBER_ALIAS and others change nothing
  }
}

function userOf(ev: Record<string, any>): string | null {
  const ids = [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases || []), ...(ev.transferred_to || [])];
  return ids.find((x) => typeof x === "string" && UUID.test(x)) || null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  if (!AUTH || req.headers.get("authorization") !== AUTH) return new Response("unauthorized", { status: 401 });
  let body: any;
  try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
  const ev = body?.event;
  if (!ev || typeof ev !== "object") return new Response("no event", { status: 400 });

  const status = statusOf(ev);
  if (!status) return Response.json({ ok: true, ignored: ev.type });
  // sandbox purchases (App Review, TestFlight, test cards) are stored too but never against production ids by mistake
  const sandbox = ev.environment === "SANDBOX";
  const store = STORE[ev.store] || null;
  if (!store) return Response.json({ ok: true, ignored: "store " + ev.store });

  const product = String(ev.new_product_id || ev.product_id || "");
  const period = /annual|year/i.test(product) ? "annual" : /month/i.test(product) ? "monthly" : null;
  const offer = ev.period_type === "INTRO" || ev.period_type === "TRIAL" ? "intro" : (ev.presented_offering_id === "founding" ? "founding" : null);
  const orig = String(ev.original_transaction_id || ev.transaction_id || ev.id);
  const row = {
    id: (sandbox ? "sandbox:" : "") + store + ":" + orig,
    user_id: userOf(ev),
    store,
    product_id: product,
    entitlement: (ev.entitlement_ids && ev.entitlement_ids[0]) || "premium",
    status,
    period,
    offer,
    price: typeof ev.price === "number" ? ev.price : null,
    currency: ev.currency || null,
    expires_at: ev.expiration_at_ms ? new Date(ev.expiration_at_ms).toISOString() : null,
    will_renew: status === "active" || status === "grace",
    updated_at: new Date().toISOString(),
    last_event: { type: ev.type, id: ev.id, at: ev.event_timestamp_ms, environment: ev.environment, period_type: ev.period_type },
  };
  const { error } = await db.from("store_subscriptions").upsert(row, { onConflict: "id" });
  if (error) { console.error(error); return new Response("db error", { status: 500 }); } // RevenueCat retries
  return Response.json({ ok: true });
});

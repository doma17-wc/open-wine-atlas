// The account for the people who check the apps at Apple and Google. They cannot read our email, so this one account signs
// in with a fixed code of ten digits (web/account.js, REVIEW). The code is chosen on the admin page and stored only as
// the hashed password of that account. Deployed with verify_jwt = false; only an admin of the atlas gets through.
//   POST { code }        makes the account if it is missing and sets its code
//   POST { off: true }   no code works any more, until a new one is set
// The account sees Premium at the normal price and has it only after buying it (public.premium_preview).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const EMAIL = "review@openwineatlas.com";
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "https://www.openwineatlas.com", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const auth = req.headers.get("authorization") || "";
  const key = req.headers.get("apikey") || "";
  if (!auth || !key) return json({ error: "not allowed" }, 403);
  const me = createClient(URL_, key, { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
  const { data: admin } = await me.rpc("is_admin");
  if (admin !== true) return json({ error: "not allowed" }, 403);
  const body = await req.json().catch(() => ({}));
  const code = String(body?.code || "");
  if (!body?.off && !/^\d{10}$/.test(code)) return json({ error: "ten digits" }, 400);
  const password = body?.off ? crypto.randomUUID() + crypto.randomUUID() : code;
  const { data: id, error: e1 } = await db.rpc("review_account");
  if (e1) return json({ error: "could not read" }, 500);
  if (!id && body?.off) return json({ ok: true });
  const { error } = id ? await db.auth.admin.updateUserById(id, { password })
    : await db.auth.admin.createUser({ email: EMAIL, password, email_confirm: true, user_metadata: { signup_source: "app review", newsletter_opt_in: false } });
  if (error) { console.error(error); return json({ error: "could not save" }, 500); }
  const { error: e2 } = await db.from("premium_preview").upsert({ email: EMAIL, note: "App Review at Apple and Google" });
  if (e2) return json({ error: "could not save" }, 500);
  return json({ ok: true });
});

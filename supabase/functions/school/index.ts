// A school writes to the atlas from the Classroom page (web/classroom.html). Deployed with verify_jwt = false.
//   POST { name, email, school, students, message, website }   website is a trap for robots and stays empty
// The message goes into the CRM (school_request_add) and to hello@ through Resend (secret RESEND_API_KEY), with the
// sender as reply address. The address of the sender is stored as a short keyed hash, only to slow down abuse.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://www.openwineatlas.com";
const TO = "hello@openwineatlas.com";
const FROM = "Open Wine Atlas <hello@openwineatlas.com>";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const ORIGINS = [/^https:\/\/(www\.)?openwineatlas\.com$/, /^https:\/\/open-wine-atlas(-[a-z0-9-]+)?\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/];
function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.some((r) => r.test(o)) ? o : SITE,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(req) } });
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/;
// deno-lint-ignore no-control-regex
const line = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "");
// deno-lint-ignore no-control-regex
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").trim().slice(0, n) : "");

async function shortHash(s: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(SERVICE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(s)))].slice(0, 6).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { ok: false, error: "post_only" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { ok: false, error: "bad_json" }, 400); }
  if (line(b.website, 200)) return json(req, { ok: true }); // a robot filled the trap: pretend it worked
  const name = line(b.name, 160), email = line(b.email, 254).toLowerCase(), school = line(b.school, 200);
  const students = line(b.students, 60), message = text(b.message, 4000);
  if (!name) return json(req, { ok: false, error: "name" }, 400);
  if (!EMAIL_RE.test(email)) return json(req, { ok: false, error: "email" }, 400);

  const ip = await shortHash("school:" + ((req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown"));
  const { error } = await db.rpc("school_request_add", { p_name: name, p_email: email, p_school: school, p_students: students, p_message: message, p_ip: ip });
  if (error) {
    if (error.code === "54000") return json(req, { ok: false, error: "rate_limited" }, 429);
    console.error("school_request_add", error);
    return json(req, { ok: false, error: "server" }, 500);
  }
  // it is in the CRM now: a mail that does not go out must not make the school write twice
  if (RESEND) {
    const facts = [`Email: ${email}`, school ? `School: ${school}` : "", students ? `Students: ${students}` : ""].filter(Boolean).join("\n");
    const body = [`${name} wrote from the Classroom page.`, facts, message, "It is in the CRM too: https://www.openwineatlas.com/admin/crm"].filter(Boolean).join("\n\n");
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [TO], reply_to: email, subject: `Classroom request: ${school || name}`, text: body }),
    }).catch((e) => { console.error("resend", e); return null; });
    if (r && !r.ok) console.error("resend", r.status, await r.text().catch(() => ""));
  }
  return json(req, { ok: true });
});

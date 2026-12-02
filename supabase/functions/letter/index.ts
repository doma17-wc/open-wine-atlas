// The Atlas Letter. Deployed with verify_jwt = false: unsubscribe links and the mail clients' one-click
// unsubscribe call it without a key.
//
//   POST { action: "unsubscribe", token }   from /founding?unsubscribe=<token> (tokens that start with l. or p.)
//   POST ?u=<token>                         one-click unsubscribe (List-Unsubscribe-Post)
//   POST { action: "run", id }              works through one sending run, at most CHUNK emails per call
//
// A run is a row in letter_runs, added by hand in SQL: that row is the permission to send, and its id is the
// secret. Mode "test" sends the issue to one address and records nothing. Mode "send" goes to the audience of
// the issue (letter_recipients), records every email in letter_sends and can be called again until nothing is
// left: nobody receives an issue twice. Emails go out through Resend (secret RESEND_API_KEY).
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://www.openwineatlas.com";
const FROM = "Stefano from the Wine Atlas <hello@openwineatlas.com>";
const REPLY_TO = "hello@openwineatlas.com";
const CHUNK = 100;        // Resend takes up to 100 emails in one batch call
const ONE_BY_ONE = 30;    // if the batch call is refused, this many single sends per call

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const SELF = `${URL_}/functions/v1/letter`;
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

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hmac(s: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(SERVICE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(s)));
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- unsubscribe: the token is "<kind>.<row id>.<signature>", nothing is stored for it
const sign = async (kind: string, rid: string) => (await hmac(`letter-unsub:${kind}:${rid}`)).slice(0, 40);
const tokenFor = async (kind: string, rid: string) => `${kind}.${rid}.${await sign(kind, rid)}`;

async function unsubscribe(token: string): Promise<boolean> {
  const m = /^([lp])\.([0-9a-f-]{36})\.([0-9a-f]{40})$/.exec(token || "");
  if (!m || !UUID.test(m[2]) || (await sign(m[1], m[2])) !== m[3]) return false;
  const now = new Date().toISOString();
  if (m[1] === "l") await db.from("founding_waitlist").update({ status: "unsubscribed", unsubscribed_at: now }).eq("id", m[2]).eq("status", "confirmed");
  else await db.from("profiles").update({ newsletter: false, newsletter_at: now }).eq("id", m[2]);
  return true;
}

// ---------- sending
type Rcpt = { kind: string; rid: string; email: string };
type Issue = { id: string; subject: string; html: string; body_text: string };

async function mail(issue: Issue, r: Rcpt, test: boolean) {
  const token = test ? "test" : await tokenFor(r.kind, r.rid);
  const page = `${SITE}/founding?unsubscribe=${token}`;
  const m: Record<string, unknown> = {
    from: FROM, to: [r.email], reply_to: REPLY_TO,
    subject: (test ? "[TEST] " : "") + issue.subject,
    html: issue.html.replaceAll("{{unsub}}", page),
    text: issue.body_text.replaceAll("{{unsub}}", page),
  };
  if (!test) m.headers = { "List-Unsubscribe": `<${SELF}?u=${token}>, <${page}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
  return m;
}
const resend = (path: string, body: unknown) => fetch("https://api.resend.com" + path, {
  method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
});

async function run(id: string) {
  if (!UUID.test(id)) return { ok: false, error: "invalid_run" };
  if (!RESEND) return { ok: false, error: "resend_not_set" };
  const { data: r } = await db.from("letter_runs").update({ status: "running", updated_at: new Date().toISOString() })
    .eq("id", id).in("status", ["queued", "partial"]).select("id,issue,mode,test_to,sent").maybeSingle();
  if (!r) return { ok: false, error: "run_not_open" };
  const done = (fields: Record<string, unknown>) => db.from("letter_runs").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
  const { data: issue } = await db.from("letter_issues").select("id,subject,html,body_text").eq("id", r.issue).maybeSingle();
  if (!issue) { await done({ status: "failed", last_error: "issue_not_found" }); return { ok: false, error: "issue_not_found" }; }
  // the letter itself lives on the site (web/letters), unless the row carries its own copy
  if (!issue.html || !issue.body_text) {
    const [h, t] = await Promise.all([fetch(`${SITE}/letters/${issue.id}`), fetch(`${SITE}/letters/${issue.id}.txt`)]);
    if (!h.ok || !t.ok) { await done({ status: "failed", last_error: `letter_files ${h.status} ${t.status}` }); return { ok: false, error: "letter_files" }; }
    issue.html = await h.text(); issue.body_text = await t.text();
    if (!issue.html.includes("{{unsub}}") || !issue.body_text.includes("{{unsub}}")) { await done({ status: "failed", last_error: "no_unsub_placeholder" }); return { ok: false, error: "no_unsub_placeholder" }; }
  }

  if (r.mode === "test") {
    const res = await resend("/emails", await mail(issue, { kind: "t", rid: "", email: r.test_to }, true));
    const body = await res.text();
    await done(res.ok ? { status: "done", sent: 1, remaining: 0, last_error: null } : { status: "failed", last_error: `${res.status} ${body.slice(0, 300)}` });
    return res.ok ? { ok: true, sent: 1, remaining: 0 } : { ok: false, error: "resend", status: res.status, detail: body.slice(0, 300) };
  }

  const { data: all, error } = await db.rpc("letter_recipients", { p_issue: r.issue });
  if (error) { await done({ status: "failed", last_error: error.message.slice(0, 300) }); return { ok: false, error: "recipients" }; }
  const list = (all || []) as Rcpt[];
  let sent = 0, lastError: string | null = null;
  const record = (rows: { email: string; resend_id: string | null }[]) =>
    db.from("letter_sends").upsert(rows.map((x) => ({ issue: r.issue, ...x })), { onConflict: "issue,email", ignoreDuplicates: true });

  const chunk = list.slice(0, CHUNK);
  if (chunk.length) {
    const res = await resend("/emails/batch", await Promise.all(chunk.map((x) => mail(issue, x, false))));
    if (res.ok) {
      const j = await res.json().catch(() => ({}));
      const ids: { id?: string }[] = j.data || [];
      await record(chunk.map((x, i) => ({ email: x.email, resend_id: ids[i]?.id || null })));
      sent = chunk.length;
    } else if (res.status === 429) {
      lastError = `429 ${(await res.text()).slice(0, 300)}`;
    } else {
      // the batch call was refused as a whole (for example a field it does not take): send a few one by one
      lastError = `batch ${res.status} ${(await res.text()).slice(0, 200)}`;
      for (const x of chunk.slice(0, ONE_BY_ONE)) {
        const one = await resend("/emails", await mail(issue, x, false));
        if (!one.ok) { lastError = `${one.status} ${(await one.text()).slice(0, 300)}`; break; }
        const j = await one.json().catch(() => ({}));
        await record([{ email: x.email, resend_id: j.id || null }]);
        sent++;
        await sleep(600);
      }
    }
  }
  const remaining = list.length - sent;
  await done({ status: remaining === 0 ? "done" : "partial", sent: (r.sent || 0) + sent, remaining, last_error: lastError });
  return { ok: true, sent, remaining, note: lastError };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { ok: false, error: "method" }, 405);
  try {
    const u = new URL(req.url).searchParams.get("u");
    if (u) return json(req, { ok: await unsubscribe(u) });
    const b = await req.json().catch(() => ({}));
    if (b.action === "unsubscribe") {
      const ok = await unsubscribe(String(b.token || ""));
      return ok ? json(req, { ok: true }) : json(req, { ok: false, error: "invalid_token" }, 404);
    }
    if (b.action === "run") return json(req, await run(String(b.id || "")));
    return json(req, { ok: false, error: "unknown_action" }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { ok: false, error: "server" }, 500);
  }
});

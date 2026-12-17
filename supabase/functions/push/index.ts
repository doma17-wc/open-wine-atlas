// Notifications of the iPhone, iPad and Android apps: the daily challenge and answers in the forum, at most one a day for
// each phone, at five in the afternoon where the phone is. Deployed with verify_jwt = false and called every hour by the
// database (cron job "push"). Calling it more often does nothing: push_claim() hands out every phone once a day.
//
// Secrets (Supabase › Edge Functions › Secrets). A platform without its secret is left alone.
//   APNS_KEY, APNS_KEY_ID   the .p8 key for Apple Push Notifications and its id
//   FCM_SERVICE_ACCOUNT     the JSON of a Firebase service account that may send messages
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APNS_KEY = Deno.env.get("APNS_KEY") || "", APNS_KEY_ID = Deno.env.get("APNS_KEY_ID") || "", TEAM = "AZ3TTRD5PW", APP = "com.openwineatlas.app";
const FCM = (() => { try { return JSON.parse(Deno.env.get("FCM_SERVICE_ACCOUNT") || "null"); } catch { return null; } })();

type Text = [daily: string, dailyBody: string, one: string, many: string, replyBody: string];
const TEXT: Record<string, Text> = {
  en: ["Daily challenge", "Five new questions are ready.", "A new answer", "{n} new answers", "Someone wrote in your discussion."],
  it: ["Sfida del giorno", "Cinque nuove domande sono pronte.", "Una nuova risposta", "{n} nuove risposte", "Qualcuno ha scritto nella tua discussione."],
  fr: ["Défi du jour", "Cinq nouvelles questions vous attendent.", "Une nouvelle réponse", "{n} nouvelles réponses", "Quelqu'un a écrit dans votre discussion."],
  de: ["Tagesaufgabe", "Fünf neue Fragen sind bereit.", "Eine neue Antwort", "{n} neue Antworten", "Jemand hat in Ihrer Diskussion geschrieben."],
  es: ["Reto del día", "Cinco preguntas nuevas te esperan.", "Una respuesta nueva", "{n} respuestas nuevas", "Alguien ha escrito en tu conversación."],
  pt: ["Desafio do dia", "Cinco novas perguntas estão prontas.", "Uma nova resposta", "{n} novas respostas", "Alguém escreveu na sua discussão."],
  nl: ["Dagelijkse uitdaging", "Vijf nieuwe vragen staan klaar.", "Een nieuw antwoord", "{n} nieuwe antwoorden", "Iemand schreef in je discussie."],
  ja: ["今日のチャレンジ", "新しい問題が5問あります。", "新しい返信", "新しい返信 {n}件", "あなたのスレッドに返信がありました。"],
  zh: ["每日挑战", "五道新题已准备好。", "新回复", "{n} 条新回复", "有人在你的讨论中发言。"],
  ko: ["오늘의 도전", "새 문제 다섯 개가 준비되었습니다.", "새 답글", "새 답글 {n}개", "회원님의 글에 답글이 달렸습니다."],
};
type Job = { token: string; platform: string; lang: string | null; replies: number; thread: string | null };
export function message(j: Job) {
  const t = TEXT[(j.lang || "en").slice(0, 2)] || TEXT.en;
  return j.replies > 0 ? { title: j.replies === 1 ? t[2] : t[3].replace("{n}", String(j.replies)), body: t[4], link: "?t=" + j.thread }
    : { title: t[0], body: t[1], link: "?daily=1" };
}

const b64 = (x: ArrayBuffer | string) => btoa(typeof x === "string" ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pem = (s: string) => Uint8Array.from(atob(s.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
async function jwt(head: unknown, claims: unknown, key: string, alg: "ES256" | "RS256") {
  const a = alg === "ES256" ? { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const k = await crypto.subtle.importKey("pkcs8", pem(key), a, false, ["sign"]), data = b64(JSON.stringify(head)) + "." + b64(JSON.stringify(claims));
  return data + "." + b64(await crypto.subtle.sign(a, k, new TextEncoder().encode(data)));
}
// true: sent, false: the phone no longer has the app, null: failed
type Send = (j: Job) => Promise<boolean | null>;
async function apple(): Promise<Send> {
  const token = await jwt({ alg: "ES256", kid: APNS_KEY_ID }, { iss: TEAM, iat: Math.floor(Date.now() / 1000) }, APNS_KEY, "ES256");
  return async (j) => {
    const m = message(j);
    const r = await fetch("https://api.push.apple.com/3/device/" + j.token, { method: "POST",
      headers: { authorization: "bearer " + token, "apns-topic": APP, "apns-push-type": "alert", "apns-priority": "5", "apns-expiration": String(Math.floor(Date.now() / 1000) + 6 * 3600) },
      body: JSON.stringify({ aps: { alert: { title: m.title, body: m.body }, sound: "default" }, link: m.link }) });
    const why = r.ok ? "" : await r.text();
    if (!r.ok) console.warn("apns", r.status, why);
    return r.ok ? true : r.status === 410 || /BadDeviceToken|Unregistered/.test(why) ? false : null;
  };
}
async function google(): Promise<Send> {
  const now = Math.floor(Date.now() / 1000);
  const a = await jwt({ alg: "RS256", typ: "JWT" }, { iss: FCM.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }, FCM.private_key, "RS256");
  const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: a }) });
  if (!t.ok) throw new Error("google sign-in " + t.status);
  const { access_token } = await t.json();
  return async (j) => {
    const m = message(j);
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${FCM.project_id}/messages:send`, { method: "POST", headers: { authorization: "Bearer " + access_token, "content-type": "application/json" },
      body: JSON.stringify({ message: { token: j.token, notification: { title: m.title, body: m.body }, data: { link: m.link }, android: { ttl: "21600s" } } }) });
    const why = r.ok ? "" : await r.text();
    if (!r.ok) console.warn("fcm", r.status, why);
    return r.ok ? true : /UNREGISTERED/.test(why) ? false : null;
  };
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  const send: Record<string, Send> = {};
  try { if (APNS_KEY && APNS_KEY_ID) send.ios = await apple(); } catch (e) { console.error("apple", e); }
  try { if (FCM) send.android = await google(); } catch (e) { console.error("google", e); }
  const platforms = Object.keys(send);
  if (!platforms.length) return Response.json({ ok: false, why: "no keys yet" });
  let sent = 0; const gone: string[] = [];
  for (let round = 0; round < 10; round++) {
    const { data, error } = await db.rpc("push_claim", { p_platforms: platforms, p_limit: 200 });
    if (error) { console.error(error); return Response.json({ ok: false }, { status: 500 }); }
    const jobs = (data || []) as Job[];
    for (let i = 0; i < jobs.length; i += 20) {
      const part = jobs.slice(i, i + 20), done = await Promise.all(part.map((j) => send[j.platform](j).catch(() => null)));
      done.forEach((ok, k) => { if (ok) sent++; else if (ok === false) gone.push(part[k].token); });
    }
    if (jobs.length < 200) break;
  }
  if (gone.length) await db.from("push_tokens").delete().in("token", gone);
  return Response.json({ ok: true, sent });
});

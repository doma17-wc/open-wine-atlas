// Sends the signed app bundle to the internal test of Google Play (.github/workflows/android.yml).
//   node play.mjs <file.aab>        PLAY_SERVICE_ACCOUNT_JSON, VERSION_NAME, VERSION_CODE from the environment
// Only the internal test: this file has no way to reach the other tracks. The log of a public repository is public, so
// nothing about the account is written here.
import { createSign } from "node:crypto";
import fs from "node:fs";

const APP = "com.openwineatlas.app", TRACK = "internal";
const API = process.env.PLAY_API || "https://androidpublisher.googleapis.com";
const fail = (m) => { console.log("::error::" + m); process.exit(1); };

let sa;
try { sa = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON || ""); } catch { fail("Secret PLAY_SERVICE_ACCOUNT_JSON is missing or is not the whole JSON file"); }
if (!sa.client_email || !sa.private_key) fail("PLAY_SERVICE_ACCOUNT_JSON is not the key file of a service account");
const aab = fs.readFileSync(process.argv[2]);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000), OAUTH = process.env.PLAY_OAUTH || "https://oauth2.googleapis.com/token";
const head = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: now - 10, exp: now + 1800 });
let sig;
try { sig = createSign("RSA-SHA256").update(head).sign(sa.private_key, "base64url"); } catch { fail("The private key in PLAY_SERVICE_ACCOUNT_JSON can not be read"); }
const t = await fetch(OAUTH, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + sig }) });
const token = (await t.json().catch(() => ({}))).access_token;
if (!token) fail("Google does not accept the key (" + t.status + ")");

async function api(method, path, body, type = "application/json") {
  const r = await fetch(API + path, { method, headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": type } : {}) }, body: body && (type === "application/json" ? JSON.stringify(body) : body) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j, why: r.status + ": " + ((j.error && j.error.message) || "no reason given") };
}
const base = "/androidpublisher/v3/applications/" + APP + "/edits";
const need = (r, what) => { if (!r.ok) fail(what + " (" + r.why + ")"); return r.j; };

// one edit: the bundle, the release, then both go in together. Nothing changes in Play Console before the commit.
async function release(status) {
  const id = need(await api("POST", base, {}), "Play does not open the app for this key").id;
  const up = need(await api("POST", "/upload" + base + "/" + id + "/bundles?uploadType=media", aab, "application/octet-stream"), "The bundle was refused");
  if (String(up.versionCode) !== process.env.VERSION_CODE) fail("Play read version code " + up.versionCode + ", expected " + process.env.VERSION_CODE);
  const r = await api("PUT", base + "/" + id + "/tracks/" + TRACK, { track: TRACK, releases: [{ name: process.env.VERSION_NAME + " (" + up.versionCode + ")", versionCodes: [String(up.versionCode)], status }] });
  if (!r.ok) return r;
  return api("POST", base + "/" + id + ":commit");
}
let status = "completed", r = await release(status);
// an app that was never published takes only drafts from here: the last click stays in Play Console
if (!r.ok && /draft app/i.test(r.why)) { status = "draft"; r = await release(status); }
need(r, "The release was refused");
console.log(status === "draft" ? "::warning::Uploaded as a draft: Play Console > Internal testing > the draft release > Save and publish"
  : "ok  version code " + process.env.VERSION_CODE + " is in the internal test");

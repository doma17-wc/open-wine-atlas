// What App Store Connect has to know before a build can go to TestFlight. Run by .github/workflows/ios.yml.
// Checks the key, registers the app id with what the app uses, and says whether the app record exists.
//   APPLE_API_KEY_ID, APPLE_API_ISSUER_ID, APPLE_API_KEY_P8 (the text of the .p8 file) come from the repository secrets.
//   node apple.mjs <file to write the key to>
//   node apple.mjs testers     gives the newest build to the internal TestFlight groups and says where it stands
import { createPrivateKey, sign } from "node:crypto";
import fs from "node:fs";

const BUNDLE = "com.openwineatlas.app", NAME = "Open Wine Atlas";
const CAPS = ["PUSH_NOTIFICATIONS", "ASSOCIATED_DOMAINS", "IN_APP_PURCHASE"];
const fail = (m) => { console.log("::error::" + m); process.exit(1); };

const { APPLE_API_KEY_ID = "", APPLE_API_ISSUER_ID = "", APPLE_API_KEY_P8 = "" } = process.env;
const kid = APPLE_API_KEY_ID.trim(), iss = APPLE_API_ISSUER_ID.trim();
if (!/^[A-Z0-9]{8,14}$/.test(kid)) fail("APPLE_API_KEY_ID is missing or does not look like a key id (10 capital letters and digits)");
if (!/^[0-9a-f-]{36}$/i.test(iss)) fail("APPLE_API_ISSUER_ID is missing or does not look like an issuer id (36 characters with dashes)");
// the text may have lost its first and last line, or its line breaks, on the way into the secret
const body = APPLE_API_KEY_P8.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
if (!body) fail("APPLE_API_KEY_P8 is missing");
const pem = "-----BEGIN PRIVATE KEY-----\n" + body.match(/.{1,64}/g).join("\n") + "\n-----END PRIVATE KEY-----\n";
let key;
try { key = createPrivateKey(pem); } catch { fail("APPLE_API_KEY_P8 is not a readable key: paste the whole text of the .p8 file"); }
const TESTERS = process.argv[2] === "testers";
if (!TESTERS) fs.writeFileSync(process.argv[2], pem, { mode: 0o600 });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid, typ: "JWT" }) + "." + b64({ iss, iat: now - 10, exp: now + 600, aud: "appstoreconnect-v1" });
  return head + "." + sign("sha256", Buffer.from(head), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
}
async function api(path, data) {
  const r = await fetch("https://api.appstoreconnect.apple.com" + path, {
    method: data ? "POST" : "GET", headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: data && JSON.stringify({ data }) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j.data, why: (j.errors || []).map((e) => e.title + ": " + e.detail).join(" | ") };
}

// The log of a public repository is public: no names and no addresses of testers here
async function testers() {
  const need = (r, what) => { if (!r.ok) fail(what + " (" + r.status + "): " + r.why); return r.data; };
  const app = need(await api("/v1/apps?filter[bundleId]=" + BUNDLE), "The apps could not be read").find((a) => a.attributes.bundleId === BUNDLE);
  if (!app) fail("There is no app record yet");
  let build;
  for (let i = 0; i < 40; i++) {
    build = need(await api("/v1/builds?filter[app]=" + app.id + "&sort=-uploadedDate&limit=1"), "The builds could not be read")[0];
    const s = build ? build.attributes.processingState : "not listed yet";
    console.log("build " + (build ? build.attributes.version : "") + ": " + s + (build ? ", encryption " + build.attributes.usesNonExemptEncryption + ", expired " + build.attributes.expired : ""));
    if (build && s !== "PROCESSING") break;
    await new Promise((ok) => setTimeout(ok, 30000));
  }
  if (!build || build.attributes.processingState !== "VALID") fail("Apple has not finished with the build, or refused it");
  const groups = need(await api("/v1/apps/" + app.id + "/betaGroups?limit=50"), "The groups could not be read").filter((g) => g.attributes.isInternalGroup);
  if (!groups.length) fail("There is no internal group");
  for (const g of groups) {
    const a = g.attributes;
    console.log("group " + a.name + ": all builds " + a.hasAccessToAllBuilds);
    if (!a.hasAccessToAllBuilds) {
      const r = await api("/v1/betaGroups/" + g.id + "/relationships/builds", [{ type: "builds", id: build.id }]);
      console.log(r.ok ? "ok  build added" : "not added (" + r.status + "): " + r.why);
    }
    const t = need(await api("/v1/betaGroups/" + g.id + "/betaTesters?limit=50"), "The testers could not be read");
    console.log("testers: " + t.length + ", " + t.map((x) => x.attributes.state || x.attributes.inviteType).join(", "));
    // somebody added before the first build was ready gets no email by itself
    for (const x of t.filter((x) => x.attributes.state === "NOT_INVITED")) {
      const r = await api("/v1/betaTesterInvitations", { type: "betaTesterInvitations", relationships: { app: { data: { type: "apps", id: app.id } }, betaTester: { data: { type: "betaTesters", id: x.id } } } });
      console.log(r.ok ? "ok  invitation sent" : "not invited (" + r.status + "): " + r.why);
    }
  }
  const d = await api("/v1/builds/" + build.id + "/buildBetaDetail");
  console.log(d.ok ? "state for internal testers: " + d.data.attributes.internalBuildState : "state not readable: " + d.why);
}
if (TESTERS) { await testers(); process.exit(0); }

const ids = await api("/v1/bundleIds?filter[identifier]=" + BUNDLE + "&limit=200");
if (ids.status === 401) fail("Apple does not accept the key: key id, issuer id and .p8 file must belong together");
if (!ids.ok) fail("Apple answered " + ids.status + ": " + ids.why);
console.log("ok  the key works");

// the filter also finds longer ids that start the same
let id = ids.data.find((b) => b.attributes.identifier === BUNDLE);
if (!id) {
  const r = await api("/v1/bundleIds", { type: "bundleIds", attributes: { identifier: BUNDLE, name: NAME, platform: "IOS" } });
  if (!r.ok) fail("The app id could not be registered (" + r.status + "): " + r.why);
  id = r.data; console.log("ok  app id registered: " + BUNDLE);
} else console.log("ok  app id is there: " + BUNDLE);

const have = await api("/v1/bundleIds/" + id.id + "/bundleIdCapabilities");
if (!have.ok) fail("Capabilities could not be read (" + have.status + "): " + have.why);
const on = new Set(have.data.map((c) => c.attributes.capabilityType));
for (const c of CAPS) {
  if (on.has(c)) { console.log("ok  " + c); continue; }
  const r = await api("/v1/bundleIdCapabilities", { type: "bundleIdCapabilities", attributes: { capabilityType: c }, relationships: { bundleId: { data: { type: "bundleIds", id: id.id } } } });
  if (!r.ok) fail(c + " could not be switched on (" + r.status + "): " + r.why);
  console.log("ok  " + c + " switched on");
}

const apps = await api("/v1/apps?filter[bundleId]=" + BUNDLE);
if (!apps.ok) fail("The apps could not be read (" + apps.status + "): " + apps.why);
const app = apps.data.find((a) => a.attributes.bundleId === BUNDLE);
console.log(app ? "ok  app record: " + app.attributes.name : "::warning::There is no app record yet. App Store Connect > Apps > + > New App, then run this again. This run builds and signs, and does not upload.");
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "app=" + (app ? "yes" : "no") + "\n");

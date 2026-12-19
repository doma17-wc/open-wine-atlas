// Builds mobile/www, what the iOS and Android apps carry, from the site page in ../web.
//   node scripts/build-www.mjs
// Run `python3 web/build_web.py` first when web/index.src.html changed (the app takes the built web/index.html).
//
// The app carries the page, its scripts, the interface languages, MapLibre and PMTiles (so the map
// starts without a CDN). Tiles, place files, map fonts and study data stay on the site and are read from there
// (src/app.js), so a data release on the site reaches the apps without a store update.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const MOBILE = path.resolve(here, "..");
const WEB = path.resolve(MOBILE, "../web");
const OUT = path.join(MOBILE, "www");
const nm = (p) => path.join(MOBILE, "node_modules", p);

// With or without Premium ("premium" in app.config.json). Without it nothing of the shop is in the app: no offer, no RevenueCat,
// no purchases in the privacy file. The three places have to agree.
const PREMIUM = JSON.parse(fs.readFileSync(path.join(MOBILE, "app.config.json"), "utf8")).premium === true;
for (const [what, has] of [
  ["capacitor.config.json: includePlugins", (JSON.parse(fs.readFileSync(path.join(MOBILE, "capacitor.config.json"), "utf8")).includePlugins || []).includes("@revenuecat/purchases-capacitor")],
  ["ios/App/App/PrivacyInfo.xcprivacy: PurchaseHistory", fs.readFileSync(path.join(MOBILE, "ios/App/App/PrivacyInfo.xcprivacy"), "utf8").includes("NSPrivacyCollectedDataTypePurchaseHistory")],
]) if (has !== PREMIUM) throw new Error(`"premium" is ${PREMIUM} in app.config.json, but ${what} says ${has}`);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "vendor"), { recursive: true });
const copy = (from, to = from) => fs.cpSync(path.join(WEB, from), path.join(OUT, to), { recursive: true });

// the page's own files
let html = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
// every script the page loads by itself, read from the page: a new one can not be forgotten here
const scripts = [...new Set([...html.matchAll(/jsUrl\("\/([\w-]+\.js)"\)/g)].map((m) => m[1]))];
if (scripts.length < 6) throw new Error("the page's scripts were not found in index.html: " + scripts.join(", "));
for (const f of scripts) if (PREMIUM || f !== "store.js") copy(f);
copy("i18n");
copy("icons");

// MapLibre and PMTiles, the versions the page asks the CDN for
const want = (name) => { const m = html.match(new RegExp("cdn\\.jsdelivr\\.net/npm/" + name + "@([0-9.]+)/")); if (!m) throw new Error(name + " not found in index.html"); return m[1]; };
for (const [name, file] of [["maplibre-gl", "dist/maplibre-gl.js"], ["pmtiles", "dist/pmtiles.js"]]) {
  const have = JSON.parse(fs.readFileSync(nm(name + "/package.json"), "utf8")).version;
  if (have !== want(name)) throw new Error(`${name}: the page uses ${want(name)}, mobile/package.json has ${have}. Set the same version and npm install.`);
  fs.copyFileSync(nm(name + "/" + file), path.join(OUT, "vendor", path.basename(file)));
  html = html.replace(new RegExp('https://cdn\\.jsdelivr\\.net/npm/' + name + '@[0-9.]+/' + file.replace(/\./g, "\\."), "g"), "vendor/" + path.basename(file));
}

// no web analytics in the apps (the App Store privacy answers say the app does not track)
html = html.replace(/<!-- Vercel Web Analytics -->\s*<script>window\.va[^\n]*\n<script defer src="\/_vercel\/insights\/script\.js"><\/script>\n/, "")
  .replace(/<script src="https:\/\/analytics\.ahrefs\.com\/analytics\.js"[^>]*><\/script>\n?/, "")
  .replace(/<link rel="manifest"[^>]*>\n?/, "")
  .replace(/<link rel="canonical"[^>]*>\n?/, "");
if (/_vercel\/insights|analytics\.ahrefs/.test(html)) throw new Error("analytics still in the page: check the HEAD in web/build_web.py");

// only the map zooms, as in any app: two fingers on a panel, or a tap in a text field, must not enlarge the whole page
const view = /<meta name="viewport" content="([^"]*)">/;
if (!view.test(html)) throw new Error("viewport line not found");
html = html.replace(view, '<meta name="viewport" content="$1, maximum-scale=1, user-scalable=no">');

// the app shell runs before everything else on the page
const shell = '<script src="app.js"></script>\n';
html = html.replace(/(<meta charset="utf-8">\n)/, "$1" + shell);
if (!html.includes(shell)) throw new Error("charset line not found");
fs.writeFileSync(path.join(OUT, "index.html"), html);

await build({
  entryPoints: [path.join(MOBILE, PREMIUM ? "src/premium.js" : "src/app.js")],
  bundle: true, format: "iife", target: ["safari15", "chrome100"], minify: true,
  outfile: path.join(OUT, "app.js"), logLevel: "warning",
});

const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log("www ready:", (size(OUT) / 1e6).toFixed(1), "MB,", PREMIUM ? "with Premium" : "without Premium");

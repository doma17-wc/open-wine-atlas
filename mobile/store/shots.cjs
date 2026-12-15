// The pictures for the App Store and Google Play: opens the page of the app (mobile/www), photographs it at the sizes
// of the stores and sets each picture under a short line.
//   node store/shots.cjs [out]          needs `npm run build` first, and playwright
//   ONLY=google-play-phone node store/shots.cjs   one set only (or "banner")
//   LOCAL_WEB=../web node store/shots.cjs   reads the atlas data from a folder instead of the site (tiles of others missing)
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const WWW = path.resolve(__dirname, "../www"), OUT = path.resolve(process.argv[2] || path.join(__dirname, "out"));
const SITE = "https://www.openwineatlas.com", LOCAL = process.env.LOCAL_WEB && path.resolve(process.env.LOCAL_WEB);
const WAIT = LOCAL ? 1 : 2.2; // the real map loads more
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };

// store size, the page behind it in css pixels, and how the picture is set
const SETS = {
  "app-store-iphone-6.9": { w: 1320, h: 2868, view: [440, 956], scale: 3 },
  "app-store-ipad-13": { w: 2064, h: 2752, view: [1032, 1376], scale: 2 },
  "google-play-phone": { w: 1080, h: 1920, view: [412, 780], scale: 2.625 },
  "google-play-tablet": { w: 1600, h: 2560, view: [800, 1280], scale: 2 },
};
const JOURNAL = [
  ["it-deep-barolo-la-morra", "La Morra", "IT", 44.638, 7.934, "Barolo, La Morra", "2019", 93, "Rose, tar and red cherry. Fine, dense tannin, long finish."],
  ["de-rlp-gl-mosel-badstube", "Badstube", "DE", 49.919, 7.077, "Riesling Kabinett, Badstube", "2022", 91, "Slate, white peach, lime. Light body, bright acidity."],
  ["us-ava-napa_valley", "Napa Valley", "US", 38.46, -122.31, "Cabernet Sauvignon, Napa Valley", "2018", 92, "Cassis, cedar, graphite. Full body, ripe tannin."],
];
const dash = (tab) => async (p) => { await p.evaluate((t) => window.OWA.openDash(t), tab); await p.waitForTimeout(2500); };
const SCREENS = [
  { id: "1-map", title: "The wine map of the world", sub: "5,407 places in 46 countries", foot: "For adults, 18+", hash: "" },
  { id: "2-vineyards", title: "Down to the single vineyard", sub: "Crus, climats and appellations from official registers", hash: "#g:FR/bourgogne/cote-de-nuits",
    wide: "#de-rlp-gl-mosel-badstube" }, // a large screen would show the producers of the Côte de Nuits: no names of others in our pictures
  { id: "3-quiz", title: "Learn it on the map", sub: "Quizzes and study games for wine students", hash: "", run: async (p) => {
    // the first question that asks for a part of Corton: a hill everybody who studies wine knows
    for (let i = 0; ; i++) {
      if (i === 90) throw new Error("no question about Corton in 90 tries");
      await dash("study")(p);
      await p.waitForSelector('[data-gm="sprint"]', { state: "attached", timeout: 20000 });
      await p.evaluate(() => document.querySelector('[data-gm="sprint"]').click());
      await p.waitForSelector('[data-qz="close"]', { state: "attached", timeout: 20000 }); await p.waitForTimeout(800);
      const q = await p.evaluate(() => document.body.innerText.match(/Find (.+) on the map/)?.[1] || "");
      if (/^Corton/.test(q)) break;
      await p.evaluate(() => document.querySelector('[data-qz="close"]').click()); await p.waitForTimeout(300);
    }
    await p.waitForTimeout(5000 * WAIT);
  } },
  { id: "4-place", title: "Every place explained", sub: "Outline, grapes, terrain and climate", hash: "#us-ava-napa_valley" },
  { id: "5-study", title: "Study region by region", sub: "Lessons, flashcards and a checklist for each one", hash: "", run: dash("study") },
  { id: "6-journal", notes: true, title: "Your own wine atlas", sub: "Tasting notes, pinned to where the wine comes from", hash: "", run: async (p) => {
    await dash("journal")(p);
    // on a phone the form fills the screen: go down to the notes. A tablet shows both
    if (p.viewportSize().width <= 760) await p.evaluate(() => { const h = [...document.querySelectorAll("#dash *")].find((e) => e.children.length === 0 && /^your journal/i.test(e.textContent)); if (h) h.scrollIntoView({ block: "start" }); });
    await p.waitForTimeout(1200);
  } },
];

const css = `@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=IBM+Plex+Sans:wght@400;500&display=block');
*{box-sizing:border-box;margin:0}body{background:#0b0b0d;color:#e6dccb;font-family:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif;overflow:hidden}
h1{font:600 10px/1.04 "Cormorant Garamond",Georgia,serif;color:#e7c06a;text-wrap:balance}p{color:#cfc6b6;text-wrap:balance}`;
const b64 = (buf) => "data:image/png;base64," + buf.toString("base64");
function card(s, x, img) {
  const u = s.w / 100, ph = s.h / s.w > 1.5;
  return `<style>${css}body{width:${s.w}px;height:${s.h}px;text-align:center;padding:${u * (ph ? 8.5 : 6)}px ${u * 6}px 0;position:relative}
  h1{font-size:${u * (ph ? 10.4 : 7.4)}px}p{font-size:${u * (ph ? 4 : 2.8)}px;line-height:1.35;margin-top:${u * 2}px}
  .f{display:block;width:${u * (ph ? 82 : 78)}px;margin:${u * (ph ? 6 : 4.5)}px auto 0;border-radius:${u * 5}px ${u * 5}px 0 0;border:${u * 0.45}px solid #3a3a43;border-bottom:0}
  .a{position:absolute;left:0;right:0;bottom:0;padding:${u * 9}px 0 ${u * 3}px;margin:0;font-size:${u * (ph ? 3 : 2.1)}px;background:linear-gradient(transparent,#0b0b0d 62%)}</style>
  <h1>${x.title}</h1><p>${x.sub}</p><img class="f" src="${img}">${x.foot ? `<p class="a">${x.foot}</p>` : ""}`;
}
const banner = (img, mark) => `<style>${css}body{width:1024px;height:500px;position:relative}.m{position:absolute;inset:0;width:1024px;height:500px;object-fit:cover}
  .g{position:absolute;inset:0;background:linear-gradient(90deg,#0b0b0d 34%,rgba(11,11,13,.72) 54%,rgba(11,11,13,0) 82%)}.t{position:absolute;left:64px;top:112px;width:470px}
  .t img{width:72px;height:72px;border-radius:16px}h1{font-size:68px;color:#e6dccb;margin-top:18px}p{font-size:24px;line-height:1.35;margin-top:14px;color:#e7c06a}small{display:block;font-size:15px;margin-top:14px;color:#a29b8e}</style>
  <img class="m" src="${img}"><div class="g"></div><div class="t"><img src="${mark}"><h1>Open Wine Atlas</h1><p>The wine map of the world</p><small>For adults, 18+</small></div>`;

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  const srv = http.createServer((q, r) => { const f = path.join(WWW, decodeURIComponent(new URL(q.url, "http://x").pathname));
    if (!f.startsWith(WWW) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1");
  await new Promise((ok) => srv.on("listening", ok));
  const base = `http://127.0.0.1:${srv.address().port}/index.html`;
  // the live map with its relief needs a graphics card: on a Mac Chromium uses it, elsewhere everything is drawn by the processor
  const b = await chromium.launch(process.platform === "darwin"
    ? { channel: "chromium", args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] }
    : { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const plain = await b.newPage();
  plain.setDefaultTimeout(240000);
  console.log("drawn by", await plain.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), x = g && g.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : "no webgl"; }));
  const compose = async (html, w, h, file) => { await plain.setViewportSize({ width: w, height: h }); await plain.setContent(html, { waitUntil: "load" });
    await plain.evaluate(() => document.fonts.ready); await plain.screenshot({ path: file }); };

  async function open(view, scale, mobile, x) {
    const c = await b.newContext({ viewport: { width: view[0], height: view[1] }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, locale: "en-GB" });
    if (LOCAL) await c.route(SITE + "/**", (r) => local(r));
    await c.addInitScript((j) => {
      // what the apps hide (src/app.js), what is not open yet, and three example notes; nothing from a real member
      addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ".fm-link,.fm-card,.fm-reserve,#openStudyDash{display:none!important}"; document.head.appendChild(s); });
      if (!j) return;
      const day = (i) => new Date(Date.UTC(2026, 10, 20 - i * 6)).toISOString();
      const rows = j.map(([placeId, place, country, lat, lon, wine, vintage, score, text], i) => ({ at: day(i), date: day(i).slice(0, 10), placeId, place, country, lat, lon, wine, vintage, score, text, note: text }));
      localStorage.setItem("owa.journal", JSON.stringify(rows));
    }, x.notes ? JOURNAL : null);
    const p = await c.newPage();
    p.setDefaultTimeout(240000);
    p.on("pageerror", (e) => console.log("  page error:", e.message.slice(0, 160)));
    await p.goto(base + (view[0] > 700 && x.wide || x.hash), { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(8000 * WAIT);
    if (x.run) await x.run(p);
    // the map has everything it asked for, or 40 seconds have passed
    await p.waitForFunction(() => !window.OWA || (window.OWA.map.areTilesLoaded() && !window.OWA.map.isMoving()), null, { timeout: 40000, polling: 500 }).catch(() => console.log("  map still loading:", x.id));
    await p.waitForTimeout(1500);
    const shot = await p.screenshot();
    await c.close();
    return shot;
  }
  const only = process.env.ONLY;
  for (const [name, s] of Object.entries(SETS)) {
    if (only && only !== name) continue;
    fs.mkdirSync(path.join(OUT, name), { recursive: true });
    for (const x of SCREENS) {
      await compose(card(s, x, b64(await open(s.view, s.scale, true, x))), s.w, s.h, path.join(OUT, name, x.id + ".png"));
      console.log(name, x.id);
    }
  }
  if (only && only !== "banner") { await b.close(); srv.close(); return; }
  const mark = fs.readFileSync(path.join(__dirname, "../assets/icon-only.png"));
  // the map alone: no buttons on the banner
  const bare = { ...SCREENS[0], run: (p) => p.addStyleTag({ content: ".viewbar,.maplibregl-ctrl-group,.rail{display:none!important}" }) };
  await compose(banner(b64(await open([1280, 625], 2, false, bare)), b64(mark)), 1024, 500, path.join(OUT, "google-play-feature-1024x500.png"));
  await compose(`<style>*{margin:0}img{width:512px;height:512px;display:block}</style><img src="${b64(mark)}">`, 512, 512, path.join(OUT, "google-play-icon-512.png"));
  await b.close(); srv.close();
}
// the site's files from a folder, with byte ranges for the tiles
function local(r) {
  const f = path.join(LOCAL, decodeURIComponent(new URL(r.request().url()).pathname));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404 });
  const size = fs.statSync(f).size, H = { "access-control-allow-origin": "*", "accept-ranges": "bytes", "access-control-expose-headers": "Content-Range,Content-Length,ETag" };
  const m = (r.request().headers().range || "").match(/(\d+)-(\d*)/);
  if (!m) return r.fulfill({ headers: H, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] });
  const a = +m[1], z = Math.min(m[2] ? +m[2] : size - 1, size - 1), buf = Buffer.alloc(z - a + 1), fd = fs.openSync(f, "r");
  fs.readSync(fd, buf, 0, buf.length, a); fs.closeSync(fd);
  return r.fulfill({ status: 206, headers: { ...H, "content-range": `bytes ${a}-${z}/${size}` }, body: buf });
}
main().catch((e) => { console.error(e); process.exit(1); });

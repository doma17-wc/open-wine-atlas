// Only for the pictures in the simulator (.github/workflows/ios.yml, task "screens"), never for a build that goes out:
// adds a script to the page that opens one screen after the other and writes down what is cut off or under the clock.
import fs from "node:fs";
const file = process.argv[2];
const tour = `<script>(() => {
  const open = (t) => () => window.OWA.openDash(t), hash = (h) => () => { const x = document.getElementById("dashClose"); x.click(); location.hash = h; };
  const steps = [["map", () => {}], ["list", () => document.querySelector(".rtabs button").click()], ["today", open("today")], ["journal", open("journal")], ["notebook", open("notebook")],
    ["study", open("study")], ["account", open("account")], ["tools", open("tools")], ["place", hash("#us-ava-napa_valley")]];
  const look = (n) => {
    const W = document.documentElement.clientWidth, cs = getComputedStyle(document.documentElement), p = document.createElement("div");
    p.style.cssText = "position:fixed;height:var(--sat)"; document.body.append(p); const sat = p.offsetHeight; p.remove();
    const bad = [...document.querySelectorAll("button,input,select,textarea,a[href]")].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false;
      const t = document.elementFromPoint(r.left + r.width / 2, Math.max(1, r.top + r.height / 2)); if (!t || !(t === e || e.contains(t))) return false;
      return r.top < sat || r.right > W + 1 || r.left < -1; }).map((e) => (e.id || e.className) + " " + JSON.stringify(e.getBoundingClientRect()));
    const d = document.querySelector("#j-date"), dr = d && d.getBoundingClientRect();
    console.log("TOUR " + n + " width " + W + " page " + document.scrollingElement.scrollWidth + " top " + sat + " scale " + visualViewport.scale + (dr ? " date " + Math.round(dr.left) + ".." + Math.round(dr.right) + " h" + Math.round(dr.height) : "") + " bad " + bad.slice(0, 4).join(" ; "));
  };
  let i = 0; const next = () => { const s = steps[i++]; if (!s) return; try { s[1](); } catch (e) { console.log("TOUR error " + s[0] + " " + e.message); } setTimeout(() => look(s[0]), 4000); setTimeout(next, 12000); };
  setTimeout(next, 9000);
})();</script>`;
const html = fs.readFileSync(file, "utf8");
fs.writeFileSync(file, html.includes("</body>") ? html.replace("</body>", tour + "</body>") : html + tour);

// Only for the pictures in the simulator (.github/workflows/ios.yml, task "screens"), never for a build that goes out:
// adds a script to the page that opens one screen after the other and writes down what is cut off or under the clock.
import fs from "node:fs";
const file = process.argv[2];
const tour = `<script>(() => {
  const open = (t) => () => window.OWA.openDash(t), hash = (h) => () => { const x = document.getElementById("dashClose"); x.click(); location.hash = h; };
  const steps = [["map", () => {}], ["list", () => document.querySelector(".rtabs button").click()], ["forum", () => window.OWA.openCommunity({ place: null, room: null })], ["tasting notes", () => window.OWA.openNotes()], ["study", open("study")], ["today", open("today")], ["journal", open("journal")], ["notebook", open("notebook")],
    ["place", hash("#us-ava-napa_valley")], ["sheet closed", () => document.getElementById("close").click()],
    ["note after the sheet", open("notebook")], ["keyboard", () => { const t = [...document.querySelectorAll("#dashBody textarea")].pop(); t.focus(); }],
    ["pushed", () => { document.scrollingElement.scrollTop = 500; document.body.scrollTop = 500; scrollTo(0, 500); document.getElementById("sheet").scrollIntoView(); }],
    ["keyboard closed", () => document.activeElement.blur()], ["search", () => { document.getElementById("dashClose").click(); const q = document.querySelector(".search input"); q.focus(); q.value = "barolo"; q.dispatchEvent(new Event("input", { bubbles: true })); }], ["account", open("account")], ["code field", () => document.querySelector("#dashBody input").focus()], ["done", () => document.activeElement.blur()]];
  const board = document.createElement("div"); board.style.cssText = "position:fixed;z-index:99;left:0;right:0;top:0;font:10px/1.3 monospace;color:#0f0;background:rgba(0,0,0,.85);padding:2px 6px;pointer-events:none"; document.body.append(board);
  const look = (n) => {
    const W = document.documentElement.clientWidth, cs = getComputedStyle(document.documentElement), p = document.createElement("div");
    p.style.cssText = "position:fixed;height:var(--sat)"; document.body.append(p); const sat = p.offsetHeight; p.remove();
    const bad = [...document.querySelectorAll("button,input,select,textarea,a[href]")].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false;
      const t = document.elementFromPoint(r.left + r.width / 2, Math.max(1, r.top + r.height / 2)); if (!t || !(t === e || e.contains(t))) return false;
      return r.top < sat || r.right > W + 1 || r.left < -1; }).map((e) => (e.id || e.className) + " " + JSON.stringify(e.getBoundingClientRect()));
    const d = document.querySelector("#j-date"), dr = d && d.getBoundingClientRect();
    const sh = document.getElementById("sheet"); board.textContent = n + " | page " + document.scrollingElement.scrollHeight + "/" + innerHeight + " moved " + scrollY + "/" + document.body.scrollTop + "/" + visualViewport.offsetTop + " | sheet " + getComputedStyle(sh).visibility + " | dash top " + Math.round(document.querySelector(".dash-card").getBoundingClientRect().top) + " | kb " + getComputedStyle(document.documentElement).getPropertyValue("--kb") + " field " + (/INPUT|TEXTAREA/.test(document.activeElement.tagName) ? Math.round(document.activeElement.getBoundingClientRect().top) + ".." + Math.round(document.activeElement.getBoundingClientRect().bottom) : "-") + " body " + document.body.offsetHeight + " | focus " + (document.activeElement.id || document.activeElement.tagName) + " | scale " + visualViewport.scale + " | bad " + bad.length;
    console.log("TOUR " + n + " width " + W + " page " + document.scrollingElement.scrollWidth + " top " + sat + " scale " + visualViewport.scale + (dr ? " date " + Math.round(dr.left) + ".." + Math.round(dr.right) + " h" + Math.round(dr.height) : "") + " bad " + bad.slice(0, 4).join(" ; "));
  };
  let i = 0; const next = () => { const s = steps[i++]; if (!s) return; try { s[1](); } catch (e) { console.log("TOUR error " + s[0] + " " + e.message); } setTimeout(() => look(s[0]), 2500); setTimeout(next, 8000); };
  setTimeout(next, 9000);
})();</script>`;
const html = fs.readFileSync(file, "utf8");
fs.writeFileSync(file, html.includes("</body>") ? html.replace("</body>", tour + "</body>") : html + tour);

"""The public page /certifications: every major wine and sommelier qualification, side by side.

Built from web/data/certifications.json, the same file the study dashboard reads (web/study.js), so the page and the
exam list never disagree. Every figure in that file carries its source and the date it was checked. Called by
build_pages.py, which adds the page to the sitemap.
"""
import html
import json
import os
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = "https://www.openwineatlas.com"
PART = {"theory": "Theory", "tasting": "Tasting exam", "service": "Service exam", "research": "Research", "teaching": "Teaching"}


def esc(s):
    return html.escape(str(s), quote=True)


def rows_html(rows):
    return "<dl>" + "".join(f"<dt>{esc(k)}</dt><dd>{esc(v)}</dd>" for k, v in rows) + "</dl>"


def src_html(src):
    return '<p class="src">Source: ' + " · ".join(f'<a href="{esc(u)}" rel="noopener" target="_blank">{esc(t)}</a>' for u, t in src) + "</p>"


def chips(parts):
    if not parts:
        return '<span class="none">Not published</span>'
    return "".join(f'<span class="chip">{esc(PART[p])}</span>' for p in parts)


def build():
    d = json.load(open(os.path.join(HERE, "data", "certifications.json"), encoding="utf-8"))
    checked = date.fromisoformat(d["checked"])
    when = f"{checked.day} {checked.strftime('%B %Y')}"
    n_levels = sum(len(b["levels"]) for b in d["bodies"])

    # ---------- the table: one row per qualification
    trs = []
    for b in d["bodies"]:
        for i, l in enumerate(b["levels"]):
            trs.append(f'<tr><td><a href="#{esc(l["id"])}">{esc(l["name"])}</a></td><td>{esc(b["short"])}</td>'
                       f'<td>{"International" if b["scope"] == "international" else esc(b.get("country", ""))}</td><td class="ch">{chips(l["parts"])}</td></tr>')
    table = ('<div class="tw"><table><thead><tr><th>Qualification</th><th>Body</th><th>Where</th><th>The exam includes</th></tr></thead><tbody>'
             + "".join(trs) + "</tbody></table></div>"
             '<p class="note">Court of Master Sommeliers: the parts shown are those of the Europe chapter. The Americas differ, see below.</p>')

    # ---------- one section per awarding body
    secs, toc = [], []
    for b in d["bodies"]:
        toc.append(f'<a href="#{esc(b["id"])}">{esc(b["short"])}</a>')
        lv = []
        for l in b["levels"]:
            if "chapters" in l:
                inner = "".join(f'<div class="chap"><h4>{"Europe, Asia, Africa and Oceania" if k == "eu" else "Americas"}</h4>{rows_html(c["rows"])}{src_html(c["src"])}</div>'
                                for k, c in l["chapters"].items())
            else:
                inner = rows_html(l["rows"]) + src_html(l["src"])
            lv.append(f'<article class="lvl" id="{esc(l["id"])}"><h3>{esc(l["name"])}</h3>{inner}</article>')
        secs.append(f'<section class="body" id="{esc(b["id"])}"><h2>{esc(b["name"])}<span>{esc(b["short"])}</span></h2>'
                    f'<p class="base">{esc(b["base"])}</p><p class="focus">{esc(b["focus"])}</p>'
                    f'<p class="off"><a href="{esc(b["url"])}" rel="noopener" target="_blank">Official website &rarr;</a></p>' + "".join(lv) + "</section>")

    title = "Wine certifications compared: WSET, CMS, MW, WSG, SWE, ASI and more"
    desc = (f"Every major wine and sommelier qualification side by side: {n_levels} levels from WSET, the Court of Master Sommeliers, "
            "the Institute of Masters of Wine, Wine Scholar Guild, Society of Wine Educators, ASI and national programmes. Exam formats and pass marks from official sources.")
    ld = {"@context": "https://schema.org", "@type": "WebPage", "name": title, "url": SITE + "/certifications", "description": desc,
          "dateModified": d["checked"], "isPartOf": {"@type": "WebSite", "@id": SITE + "/#website", "name": "Open Wine Atlas", "url": SITE + "/"},
          "about": [{"@type": "EducationalOrganization", "name": b["name"], "url": b["url"]} for b in d["bodies"]]}
    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(title)} | Open Wine Atlas</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE}/certifications">
<meta property="og:site_name" content="Open Wine Atlas">
<meta property="og:type" content="article">
<meta property="og:url" content="{SITE}/certifications">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta name="theme-color" content="#0b0b0d">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230b0b0d'/%3E%3Cpath d='M7 22l6-9 4 5 3-4 5 8z' fill='none' stroke='%23e7c06a' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<script>window.va = window.va || function () {{ (window.vaq = window.vaq || []).push(arguments); }};</script>
<script defer src="/_vercel/insights/script.js"></script>
<script src="https://analytics.ahrefs.com/analytics.js" data-key="rXkZp8W4D5j5frpklopUxg" async></script>
<style>
:root {{ --night: #0b0b0d; --panel: #131317; --line: #2a2a31; --parchment: #e6dccb; --muted: #8d877c; --gold: #e7c06a;
  --f-display: "Cormorant Garamond", Georgia, serif; --f-body: "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif; --f-mono: "IBM Plex Mono", ui-monospace, Menlo, monospace; color-scheme: dark; }}
* {{ box-sizing: border-box; }}
html {{ scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }}
body {{ margin: 0; background: var(--night); color: var(--parchment); font: 400 16px/1.6 var(--f-body); -webkit-font-smoothing: antialiased; }}
a {{ color: var(--gold); text-underline-offset: 3px; }}
.wrap {{ max-width: 980px; margin: 0 auto; padding: 0 16px 72px; }}
header {{ display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 20px 0 36px; }}
.wordmark {{ font: 600 24px/1 var(--f-display); color: var(--parchment); text-decoration: none; }}
.back {{ color: var(--muted); font-size: 14px; text-decoration: none; }}
.eyebrow {{ font: 500 12px/1 var(--f-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--gold); margin: 0 0 16px; }}
h1 {{ font: 500 clamp(38px, 6vw, 62px)/1.04 var(--f-display); margin: 0 0 18px; text-wrap: balance; }}
.lede {{ font-size: 18px; color: #cfc6b6; max-width: 40em; margin: 0 0 12px; }}
.upd {{ color: var(--muted); font-size: 13.5px; margin: 0 0 28px; }}
.toc {{ display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 36px; }}
.toc a {{ font: 500 13px var(--f-mono); color: var(--parchment); text-decoration: none; border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px; }}
.toc a:hover {{ border-color: var(--gold); color: var(--gold); }}
h2.t {{ font: 500 30px/1.15 var(--f-display); margin: 0 0 14px; }}
.tw {{ overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; }}
table {{ width: 100%; border-collapse: collapse; font-size: 14px; min-width: 620px; }}
th {{ text-align: left; font: 500 11.5px var(--f-mono); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); padding: 12px 14px; border-bottom: 1px solid var(--line); background: var(--panel); }}
td {{ padding: 10px 14px; border-bottom: 1px solid #1e1e23; vertical-align: top; }}
tr:last-child td {{ border-bottom: 0; }}
td a {{ color: var(--parchment); text-decoration: none; }} td a:hover {{ color: var(--gold); }}
.ch {{ display: flex; flex-wrap: wrap; gap: 5px; }}
.chip {{ font: 500 11.5px var(--f-mono); color: var(--gold); border: 1px solid #4a3f28; border-radius: 999px; padding: 2px 8px; white-space: nowrap; }}
.none {{ color: var(--muted); font-size: 12.5px; }}
.note {{ color: var(--muted); font-size: 13px; margin: 10px 0 0; }}
section.body {{ margin-top: 64px; padding-top: 28px; border-top: 1px solid var(--line); scroll-margin-top: 16px; }}
section.body h2 {{ font: 500 clamp(28px, 4vw, 38px)/1.1 var(--f-display); margin: 0 0 10px; display: flex; gap: 14px; align-items: baseline; flex-wrap: wrap; }}
section.body h2 span {{ font: 500 13px var(--f-mono); color: var(--gold); letter-spacing: .08em; }}
.base {{ color: var(--muted); font-size: 14px; margin: 0 0 6px; }}
.focus {{ color: #cfc6b6; margin: 0 0 6px; max-width: 46em; }}
.off {{ margin: 0 0 20px; font-size: 14px; }}
.lvl {{ background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 18px 20px; margin: 0 0 14px; scroll-margin-top: 16px; }}
.lvl h3 {{ font: 600 17px/1.35 var(--f-body); margin: 0 0 12px; }}
.lvl h4 {{ font: 500 12px var(--f-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--gold); margin: 14px 0 8px; }}
.chap + .chap {{ margin-top: 10px; padding-top: 6px; border-top: 1px solid var(--line); }}
dl {{ display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 7px 16px; margin: 0; font-size: 14.5px; }}
dt {{ font: 500 11.5px/1.9 var(--f-mono); letter-spacing: .05em; text-transform: uppercase; color: var(--muted); }}
dd {{ margin: 0; color: #d9d0c0; }}
.src {{ margin: 12px 0 0; font-size: 12.5px; color: var(--muted); }} .src a {{ color: var(--muted); }}
.cta {{ margin: 64px 0 0; padding: 26px; border: 1px solid #4a3f28; border-radius: 14px; background: linear-gradient(180deg, #17150f, #111114); }}
.cta h2 {{ font: 500 30px/1.15 var(--f-display); margin: 0 0 8px; }} .cta p {{ margin: 0 0 16px; color: #cfc6b6; }}
.btn {{ display: inline-block; background: var(--gold); color: var(--night); font-weight: 600; text-decoration: none; padding: 12px 18px; border-radius: 10px; }}
footer {{ margin-top: 56px; padding-top: 16px; border-top: 1px solid var(--line); font-size: 13px; color: var(--muted); }}
footer p {{ margin: 0 0 10px; }} footer nav {{ display: flex; gap: 16px; flex-wrap: wrap; }} footer a {{ color: var(--muted); }}
@media (max-width: 640px) {{ dl {{ grid-template-columns: minmax(0, 1fr); gap: 2px; }} dd {{ margin-bottom: 8px; }} .lvl {{ padding: 16px; }} }}
</style>
</head>
<body>
<div class="wrap">
  <header><a class="wordmark" href="/">Open Wine Atlas</a><a class="back" href="/">Explore the map &rarr;</a></header>
  <p class="eyebrow">Wine study</p>
  <h1>Wine certifications, side by side</h1>
  <p class="lede">WSET or Court of Master Sommeliers? Wine Scholar Guild or a national sommelier course? Here are the main wine and sommelier qualifications of the world in one place, with their exams as the awarding bodies publish them.</p>
  <p class="lede">No ranking and no "best". Each one is built for a different job. Every figure links to its source.</p>
  <p class="upd">{len(d["bodies"])} awarding bodies, {n_levels} qualifications. Checked on {when}. Formats change: confirm with the awarding body before you book.</p>
  <nav class="toc" aria-label="Awarding bodies">{"".join(toc)}</nav>
  <h2 class="t">At a glance</h2>
  {table}
  {"".join(secs)}
  <div class="cta"><h2>Studying for one of these?</h2><p>The atlas trains the theory on the map: regions, appellations, grapes and rules, with quizzes, flashcards and spaced review. Free.</p>
  <a class="btn" href="/?study=1&amp;from=certifications">Start studying on the map &rarr;</a></div>
  <footer><p>{esc(d["note"])}</p>
  <p>WSET, Court of Master Sommeliers, Master of Wine, Wine Scholar Guild, Society of Wine Educators, ASI and the other names on this page are trademarks of their owners. Open Wine Atlas is independent and is not affiliated with or endorsed by any of them. Found something out of date? Write to <a href="mailto:hello@openwineatlas.com">hello@openwineatlas.com</a>.</p>
  <nav><a href="/">Map</a><a href="/places/">All places</a><a href="/founding">Founding Members</a><a href="/privacy">Privacy</a><a href="/terms">Terms of Use</a><a href="/legal">Legal notice</a></nav></footer>
</div>
</body>
</html>
"""
    open(os.path.join(HERE, "certifications.html"), "w", encoding="utf-8").write(page)
    return "/certifications"


if __name__ == "__main__":
    print(build())

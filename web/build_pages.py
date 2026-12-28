"""Static pages for search engines and sharing: one page per wine place, region and country, plus the sitemap.

  web/places/index.html                         every country
  web/places/<country>/index.html               one country, by region
  web/places/<country>/area/<group>.html        a region of the country tree (Bordeaux, Mosel, Napa...)
  web/places/<country>/<place>.html             one appellation, sub-zone, cru or vineyard site
  web/sitemap.xml, web/robots.txt

Everything comes from web/data (search.json, tree.json, details-*.json, vintages.json), the same files the map
reads, so the pages always match the map. Each page links to the map with the place selected (/#<id>).
Run by build_web.py; can also run alone: python3 web/build_pages.py
"""
import hashlib
import html
import json
import math
import os
import re
import shutil
import unicodedata
from urllib.parse import quote
from collections import Counter
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "places")
SITE = "https://www.openwineatlas.com"

esc = lambda s: html.escape(str(s), quote=True)


def licences_page():
    """/licences: DATA_LICENSE.md as a page, in the look of the legal notice, so the credits can be read without the repository."""
    root = os.path.dirname(HERE)
    md = open(os.path.join(root, "DATA_LICENSE.md"), encoding="utf-8").read().split("\n", 1)[1]
    legal = open(os.path.join(HERE, "legal.html"), encoding="utf-8").read()
    inline = lambda t: re.sub(r"`[^`]*`(, )?", "", re.sub(r"(https?://[^\s),]+)", r'<a href="\1" rel="noopener">\1</a>', esc(t))).replace(" ()", "").strip()
    out = []
    for block in re.split(r"\n\s*\n", md.strip()):
        rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in block.split("\n") if l.startswith("|")]
        if rows:
            for layer, lic, by in rows[2:]:
                out.append(f"<h3>{inline(layer)}</h3><p>{inline(lic)}<br>{inline(by)}</p>")
        else:
            out.append("<p>" + inline(" ".join(block.split()).replace(" (see LICENSE)", "")) + "</p>")
    head = legal[:legal.index("<h1>")].replace("<title>Legal notice", "<title>Data licences").replace("openwineatlas.com/legal", "openwineatlas.com/licences")
    head = re.sub(r'(name="description" content=")[^"]*', r"\1Where the data of Open Wine Atlas comes from, the licence of each layer and the credit it asks for.", head)
    foot = legal[legal.index("<footer>"):].replace(' aria-current="page"', "")
    with open(os.path.join(HERE, "licences.html"), "w", encoding="utf-8") as f:
        f.write(head + "<h1>Data licences</h1>\n" + "\n".join(out) + "\n\n  " + foot)
    return "/licences"


EU_REG = set("AT BE BG CY CZ DE DK ES FR GB GR HR HU IT LU MT NL PT RO SI SK".split())


def clip(s, n=155):
    """A meta description that ends on a whole word, never mid-word."""
    s = " ".join(str(s).split())
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(" ", 1)[0].rstrip(",;:·")
    return cut + "…"


def fit_title(*cands, n=60):
    """The first title that fits the length search results show, else the shortest."""
    for c in cands:
        if len(c) <= n:
            return c
    return min(cands, key=len)


SAME_AS = ["https://www.instagram.com/openwineatlas/", "https://www.pinterest.com/openwineatlas/", "https://www.youtube.com/@Openwineatlas"]


def slugify(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "place"


def norm(s):
    s = "".join(c for c in unicodedata.normalize("NFKD", str(s)) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def fmt_n(v, d=0):
    try:
        n = float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return esc(v)
    return f"{n:,.{d}f}".rstrip("0").rstrip(".") if d else f"{n:,.0f}"


def cap(s):
    s = str(s)
    return s[:1].upper() + s[1:]


def fmt_list(a):
    a = [str(x) for x in a]
    return a[0] if len(a) == 1 else ", ".join(a[:-1]) + " and " + a[-1] if a else ""


def country_names():
    src = open(os.path.join(HERE, "index.src.html"), encoding="utf-8").read()
    m = re.search(r"const COUNTRY_EN = \{(.*?)\};", src, re.S)
    names = dict(re.findall(r'(\w\w): "([^"]+)"', m.group(1)))
    return names


RANK = {"grand_cru": "Grand cru", "premier_cru": "Premier cru", "docg": "DOCG", "doca": "DOCa", "pago": "Vino de Pago"}
LEVEL = {"region": "Wine region", "appellation": "Appellation", "subzone": "Sub-zone", "vineyard": "Vineyard site"}
WHAT = {"region": "a wine region", "appellation": "an appellation", "subzone": "a named sub-zone", "vineyard": "a climat",
        "vineyard_DE": "a registered vineyard site (Einzellage)",
        "grand_cru appellation": "a grand cru appellation", "grand_cru subzone": "a grand cru sub-zone", "grand_cru vineyard": "a grand cru climat",
        "premier_cru appellation": "a premier cru appellation", "premier_cru subzone": "a premier cru sub-zone", "premier_cru vineyard": "a premier cru climat",
        "docg appellation": "a DOCG appellation", "doca appellation": "a DOCa appellation", "pago appellation": "a Vino de Pago appellation",
        "docg subzone": "a DOCG sub-zone", "doca subzone": "a DOCa sub-zone"}


def level_label(r):
    """The word shown next to a place. In the United States every place is an AVA, also one that lies inside another:
    Americans do not call Napa Valley a sub-zone. The map says the same (badge in web/index.src.html)."""
    return "AVA" if r[2] == "US" else LEVEL.get(r[3], "")


def us_in(d, parent):
    """Three AVAs only overlap the AVA they are listed under (Los Carneros and Sonoma Valley): not "within" it."""
    return " partly within " if any(x == parent for x, _ in d.get("partly_in") or []) else " within "


# The name English speakers search for, where it differs from the local name the registers use.
EN_NAME = {"Bourgogne": "Burgundy", "Vallée de la Loire": "Loire Valley", "Vallée du Rhône": "Rhône Valley", "Sud-Ouest": "South West France",
           "Corse": "Corsica", "Piemonte": "Piedmont", "Toscana": "Tuscany", "Lombardia": "Lombardy", "Sicilia": "Sicily", "Sardegna": "Sardinia",
           "Catalunya": "Catalonia", "Andalucía": "Andalusia", "Castilla y León": "Castile and León", "País Vasco": "Basque Country",
           "Illes Balears": "Balearic Islands", "Canarias": "Canary Islands", "Niederösterreich": "Lower Austria", "Steiermark": "Styria",
           "Wien": "Vienna", "Kärnten": "Carinthia", "Genève": "Geneva", "Deutschschweiz": "German-speaking Switzerland"}
COLOUR = {"Red": "#8e3040", "White": "#d9c88a", "Rosé": "#d39aa0", "Rose": "#d39aa0"}
SCORE_BG = {1: "#4a3e2c", 2: "#75603a", 3: "#a2803f", 4: "#cfa04a", 5: "#f2c665"}
SCORE_FG = {1: "#e6dccb", 2: "#f3ead9", 3: "#0b0b0d", 4: "#0b0b0d", 5: "#0b0b0d"}
GRAPE_RE = re.compile(r"^(.*?)\s+(N|B|G|Rs|Rg)$")


# a second name growers and labels use, shown beside the register's name; the same list is in index.src.html (GRAPE_ALSO)
GRAPE_ALSO = {"Prié Rouge": "Premetta"}


def grape_shown(g):
    n = grape_name(g)
    return f"{n} ({GRAPE_ALSO[n]})" if n in GRAPE_ALSO else n


def grape_name(g):
    m = GRAPE_RE.match(str(g).strip())
    return m.group(1) if m else str(g).strip()


CSS = """
:root{--night:#0b0b0d;--panel:#141417;--line:#2a2a31;--parchment:#e6dccb;--muted:#8d877c;--gold:#e7c06a;--copper:#cf8f5f;
--f-display:"Cormorant Garamond","Iowan Old Style","Palatino Linotype",Georgia,serif;--f-body:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif;
--f-mono:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--night);color:var(--parchment);font:16px/1.6 var(--f-body)}
a{color:var(--parchment);text-decoration-color:#57534a;text-underline-offset:3px}a:hover{text-decoration-color:var(--gold)}
.wrap{max-width:860px;margin:0 auto;padding:20px 16px 64px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.top .brand{font:600 22px/1.1 var(--f-display);text-decoration:none;white-space:nowrap}.top nav a{white-space:nowrap}
.top nav{display:flex;gap:14px;font-size:14px}
.crumbs{margin:22px 0 6px;font-size:13px;color:var(--muted)}.crumbs a{color:var(--muted)}
.eyebrow{font:500 12px var(--f-mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
h1{font:600 clamp(34px,6vw,52px)/1.05 var(--f-display);margin:6px 0 12px;text-wrap:balance}
h2{font:600 26px/1.2 var(--f-display);margin:36px 0 10px}
.lead{font-size:18px;max-width:68ch}
.note{color:var(--muted);font-size:14px}
.badge{display:inline-block;padding:2px 9px;border:1px solid var(--line);border-radius:999px;font:500 12px var(--f-mono);margin-right:6px}
.badge.top{border-color:var(--gold);color:var(--gold)}.badge.pc{border-color:var(--copper);color:var(--copper)}
figure.map{margin:22px 0 4px;max-width:440px}figure.map img{display:block;width:100%;height:auto;border-radius:12px;border:1px solid var(--line)}
figure.map.wide{max-width:none}.key li{margin:4px 0}details.q{border-top:1px solid var(--line);padding:10px 0;margin:0}details.q summary{color:var(--parchment)}
ul.plain{padding:0;margin:0;list-style:none}ul.plain li{padding:9px 0;border-top:1px solid var(--line)}ul.plain li .k{color:var(--muted);font-size:13px;margin-left:6px}ul.plain li span.n{display:block;color:#cfc6b6;font-size:15px}
.wq{border:1px solid var(--line);border-radius:12px;background:var(--panel);padding:16px 18px;margin:0 0 14px;min-width:0}.wq legend{float:left;width:100%;font-weight:600;font-size:18px;margin-bottom:10px;padding:0}
.wq legend .eyebrow{display:block;margin-bottom:4px}.wq legend+*{clear:both}.wq button{display:block;width:100%;text-align:left;margin:6px 0;padding:10px 14px;border:1px solid var(--line);border-radius:9px;background:transparent;color:var(--parchment);font:inherit;cursor:pointer}
.wq button:hover,.wq button:focus-visible{border-color:var(--gold)}.wq button.ok{border-color:#8fbf7f;background:#1a2417}.wq button.no{border-color:#c9705f;background:#2a1714}.wq button:disabled{cursor:default;color:var(--parchment)}
.pick,.code{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--parchment);font:16px var(--f-body)}.code{font:13px/1.5 var(--f-mono);resize:vertical}.pick:focus-visible,.code:focus-visible{outline:2px solid var(--gold)}button.cta{border:0;cursor:pointer;font-size:inherit;font-family:inherit}
.score{position:sticky;bottom:12px;display:inline-block;margin:8px 0;padding:10px 18px;border-radius:999px;background:var(--gold);color:var(--night);font-weight:600}
figure.map figcaption{margin-top:6px;font-size:13px;color:var(--muted)}
.cta{display:inline-flex;align-items:center;gap:8px;margin:18px 0 6px;padding:11px 18px;border-radius:999px;background:var(--parchment);color:var(--night);
font-weight:600;text-decoration:none}.cta:hover{background:#fff8ea}
.cta.ghost{background:transparent;color:var(--parchment);border:1px solid var(--line)}.cta.ghost:hover{background:transparent;border-color:var(--parchment)}
.join{border-top:1px solid var(--line);margin-top:36px}.join p{max-width:60ch}
.atlas-note{border-left:2px solid var(--gold);padding:2px 0 2px 14px;margin:18px 0}
dl.facts{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:8px 18px;margin:0}
dl.facts dt{color:var(--muted);font-size:14px}dl.facts dd{margin:0;font-variant-numeric:tabular-nums}
.wine{padding:12px 0;border-top:1px solid var(--line)}.wine:first-of-type{border-top:0}
.wine b{font-weight:600}.chip{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;vertical-align:middle}
.grapes{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.grapes span{padding:1px 8px;border:1px solid var(--line);border-radius:5px;font-size:14px}
ul.cols{columns:2 240px;column-gap:28px;padding:0;margin:0;list-style:none}ul.cols li{break-inside:avoid;padding:3px 0}
ul.cols li .k{color:var(--muted);font-size:13px;margin-left:6px}
.vgrid{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:6px;max-width:520px}
.vgrid div{text-align:center;font:500 12px var(--f-mono);color:var(--muted)}
.vgrid .s{display:block;border-radius:5px;padding:4px 0;font-size:13px;margin-bottom:2px}
details{margin:8px 0}summary{cursor:pointer;color:var(--muted)}
.legal{white-space:pre-wrap;font-size:14px;color:#cfc6b6;max-height:none}
footer{margin-top:56px;padding-top:16px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}footer a{color:var(--muted)}
.reels{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:24px 0}
.reel{display:grid;gap:8px;align-content:start;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--panel);text-decoration:none}
.reel:hover,.reel:focus-visible{border-color:var(--gold)}.reel[hidden]{display:none}
.reel b{font:600 22px/1.12 var(--f-display);text-wrap:balance}.reel .eyebrow{font-size:11px}
.reel ul{margin:0;padding:0;list-style:none;font-size:14px;columns:2 110px;column-gap:14px}.reel li{break-inside:avoid}.reel li .k{color:var(--muted);font:500 12px var(--f-mono)}
.reel .go{color:var(--gold);font-size:14px;font-weight:600}
.reel.vs b::after{content:"";display:block;width:34px;height:2px;margin-top:8px;background:var(--gold)}
@media (max-width:600px){dl.facts{grid-template-columns:1fr;gap:2px}dl.facts dd{margin-bottom:10px}.vgrid{grid-template-columns:repeat(5,minmax(0,1fr))}.top nav{gap:10px;font-size:13px}.top .brand{font-size:20px}}
@media (max-width:420px){.top nav a:last-child{display:none}}
"""



def page(title, desc, path, body, jsonld=None, image=None):
    url = SITE + path
    img = (f'<meta property="og:image" content="{esc(image)}">\n<meta property="og:image:width" content="1080">\n'
           f'<meta property="og:image:height" content="1080">\n<meta name="twitter:card" content="summary_large_image">'
           if image else '<meta name="twitter:card" content="summary">')
    ld = "".join('<script type="application/ld+json">' + json.dumps(j, ensure_ascii=False).replace("</", "<\\/") + "</script>" for j in (jsonld or []))
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#0b0b0d">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Open Wine Atlas">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
{img}
<link rel="icon" href="/places/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/places/style.css">
<script>window.va = window.va || function () {{ (window.vaq = window.vaq || []).push(arguments); }};</script>
<script defer src="/_vercel/insights/script.js"></script>
<script src="https://analytics.ahrefs.com/analytics.js" data-key="rXkZp8W4D5j5frpklopUxg" async></script>
{ld}
</head>
<body>
<div class="wrap">
<header class="top"><a class="brand" href="/">Open Wine Atlas</a><nav><a href="/">Map</a><a href="/places/">All places</a><a href="/learn/">Learn</a><a href="/records/">Records</a></nav></header>
{body}
<footer>Open Wine Atlas is built only from open official registers and open data. Outlines, rules and facts come from the sources
named on each page. <a href="/places/">All wine places</a> · <a href="/">Open the map</a> · <a href="/learn/">Learn</a> · <a href="/wine-quiz">Wine quiz</a> · <a href="/share-a-map">Use our maps</a> · <a href="/records/">Records</a> · <a href="/certifications">Wine certifications</a> · <a href="/about">About</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms of Use</a> · <a href="/legal">Legal notice</a></footer>
</div>
</body>
</html>
"""


def page_core(text):
    """What a reader finds on a page: title, description and the part between header and footer. A new menu or script on every page
    is not a change of the page, so it does not move its date in the sitemap."""
    t = re.search(r"<title>.*?</title>", text, re.S)
    m = re.search(r'<meta name="description"[^>]*>', text)
    b = re.search(r"</header>(.*?)<footer", text, re.S)
    return hashlib.sha1(re.sub(r' <a class="use".*?</a>', "", "".join(x.group(0) for x in (t, m, b) if x)).encode()).hexdigest()


def file_of(path):
    fp = os.path.join(HERE, path.lstrip("/"))
    return os.path.join(fp, "index.html") if path.endswith("/") else fp + ".html"


def dates_before():
    """address -> (date in the last sitemap, hash of the page then), read before anything is written."""
    try:
        sm = open(os.path.join(HERE, "sitemap.xml"), encoding="utf-8").read()
    except FileNotFoundError:
        return {}
    out = {}
    for u, d in re.findall(r"<loc>" + re.escape(SITE) + r"([^<]*)</loc><lastmod>([\d-]+)</lastmod>", sm):
        u = html.unescape(u)
        if u != "/" and os.path.exists(file_of(u)):
            out[u] = (d, page_core(open(file_of(u), encoding="utf-8").read()))
    return out


def main():
    before = dates_before()
    idx = json.load(open(os.path.join(DATA, "search.json"), encoding="utf-8"))
    tree = json.load(open(os.path.join(DATA, "tree.json"), encoding="utf-8"))
    vint = json.load(open(os.path.join(DATA, "vintages.json"), encoding="utf-8"))
    CN = country_names()
    cname = lambda cc: re.sub(r"^the ", "", CN.get(cc, cc))
    cname_run = lambda cc: CN.get(cc, cc)
    details = {}
    for f in os.listdir(DATA):
        m = re.match(r"details-(\w\w)\.json$", f)
        if m:
            details.update(json.load(open(os.path.join(DATA, f), encoding="utf-8")))
    by_id = {r[1]: r for r in idx}
    # editorial introductions for the regions people search most (pipeline/area_intros.json)
    try:
        INTROS = json.load(open(os.path.join(HERE, "..", "pipeline", "area_intros.json"), encoding="utf-8"))
    except FileNotFoundError:
        INTROS = {}

    def intro_html(k):
        return "".join(f"<h2>{esc(h)}</h2><p>{esc(p)}</p>" for h, p in (INTROS.get(k) or {}).get("sections", []))

    map_of = {}  # page address -> address of its map picture, for the image entries of the sitemap

    def map_src(k, label):
        """The map with names on it (api/story.mjs, format=map; the address is rewritten in vercel.json)."""
        return f"/maps/{quote(k[2:].replace('/', '.') if k.startswith('g:') else k)}/{slugify(label)}-wine-map.png"

    def use_link(k, label, path):
        """Under every map: the code to show it on another website (web/build_share.py)."""
        return f' <a class="use" href="/share-a-map#{esc(map_src(k, label))}|{path}|{quote(label)}">Use this map on your website</a>'

    def area_image(k, label):
        """Map picture of a whole region or country, drawn by /api/story from every outline inside it."""
        return f"{SITE}/api/story?area={quote(k, safe='')}&format=square&name={quote(label, safe='')}"
    by_name = {}
    for r in idx:
        k = norm(r[0] + (" " + r[7] if len(r) > 7 and r[7] else ""))
        if k not in by_name or r[3] == "appellation":
            by_name[k] = r
    children_by_name = {}
    for r in idx:
        if r[5]:
            children_by_name.setdefault(norm(r[5]), []).append(r)

    nodes = tree["nodes"]
    parent_of = dict(tree.get("main", {}))  # a grand cru of several communes: the village with the largest part
    for k, v in nodes.items():
        for c in v[3] or []:
            parent_of.setdefault(c, k)
    for root_name, kids in tree["roots"]:
        for c in kids:
            parent_of.setdefault(c, None)

    # ---------- urls: unique per country
    cslug = {cc: slugify(cname(cc)) for cc in {r[2] for r in idx}}
    url_of, used = {}, {}
    for r in sorted(idx, key=lambda r: ({"region": 0, "appellation": 1, "subzone": 2, "vineyard": 3}.get(r[3], 9), r[1])):
        cc = r[2]
        base = slugify(r[0])
        cand = [base] + ([base + "-" + slugify(r[5])] if r[5] else []) + [base + "-" + slugify(r[1])]
        s = next(c for c in cand if c not in used.setdefault(cc, set()))
        used[cc].add(s)
        url_of[r[1]] = f"/places/{cslug[cc]}/{s}"
    for k in nodes:
        if k.startswith("g:") and "/" in k:
            cc, rest = k[2:].split("/", 1)
            url_of[k] = f"/places/{cslug.get(cc, slugify(cc))}/area/{slugify(rest)}"
        elif k.startswith("g:"):
            url_of[k] = f"/places/{cslug.get(k[2:], slugify(k[2:]))}/"

    def node_name(k):
        if k in by_id:
            return by_id[k][0]
        return nodes[k][0] if k in nodes and nodes[k][0] else k

    def trail(k):
        out, seen = [], set()
        p = parent_of.get(k)
        while p and p not in seen:
            seen.add(p)
            out.append(p)
            p = parent_of.get(p)
        return list(reversed(out))

    def link(k, label=None):
        return f'<a href="{url_of[k]}">{esc(label or node_name(k))}</a>' if k in url_of else esc(label or node_name(k))

    def crumbs_html(k):
        t = [p for p in trail(k) if p in url_of]
        return '<div class="crumbs"><a href="/places/">All places</a>' + "".join(" › " + link(p) for p in t) + "</div>"

    def crumbs_ld(k, name, path):
        items = [("All places", "/places/")] + [(node_name(p), url_of[p]) for p in trail(k) if p in url_of] + [(name, path)]
        return {"@context": "https://schema.org", "@type": "BreadcrumbList",
                "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}

    def vintage_regions(r, d, pd):
        office = (d.get("inao_office") or pd.get("inao_office") or "").lower()
        n, par, reg = norm(r[0]), norm(r[5] or ""), (d.get("region") or "").lower()
        out = []
        for v in vint["regions"]:
            m = v.get("match", {})
            ok = (m.get("office") and office and office in m["office"]) or \
                 (m.get("names") and any(n == norm(x) or n.startswith(norm(x) + " ") or par == norm(x) for x in m["names"])) or \
                 (m.get("de_region") and r[2] == "DE" and (reg in m["de_region"] or n in m["de_region"] or par in m["de_region"])) or \
                 (m.get("ava_within") and r[2] == "US" and (r[0] in m["ava_within"] or any(w in m["ava_within"] for w in d.get("within", []))))
            if ok:
                out.append(v)
        return out

    def world_type(r, d):
        if r[1].startswith("it-deep-") and d.get("type"):
            t = d["type"]
            return t if t.isupper() else t.lower()
        return re.sub(r"\s*\(.*\)\s*$", "", d.get("type", "")) if "-world-" in r[1] and d.get("type") else ""

    def summary(r, d, pd):
        name, cc, level, rank, parent = r[0], r[2], r[3], r[4], r[5]
        wt = world_type(r, d)
        lvl = "vineyard_DE" if level == "vineyard" and cc == "DE" else level
        what = ("a " + wt) if wt else WHAT.get(f"{rank} {level}") or WHAT.get(lvl) or "a place"
        us = cc == "US" and not wt
        if us:
            what = "an American Viticultural Area (AVA)"
        area = d.get("area_ha")
        towns = [cap(x) for x in d.get("gemarkungen") or d.get("communes") or []]
        t = f"{name} is {what}{(us_in(d, parent) if us else ' of ') + parent if parent else ''} in {cname_run(cc)}"
        if area and not d.get("vine_fields"):
            t += f", covering {fmt_n(area, 1)} ha"
        if towns:
            t += f" in {fmt_list(towns)}" if len(towns) <= 3 else f" across {len(towns)} communes"
        t += "."
        if d.get("share_of_parent"):
            t += f" That is {d['share_of_parent']}% of the {parent} appellation area."
        if d.get("share_of_grosslage"):
            t += f" It makes up {d['share_of_grosslage']}% of the Großlage {d.get('grosslage')}."
        wines = d.get("wines") or pd.get("wines") or []
        if wines:
            cols = list(dict.fromkeys(w["colour"].lower() for w in wines if w.get("colour")))
            mains = list(dict.fromkeys(grape_name(g) for w in wines for g in w.get("main") or []))
            if cols and mains and len(mains) <= 4:
                t += f" The rules allow {fmt_list(cols)} wine, based on {fmt_list(mains)}."
            elif cols:
                t += f" The rules allow {fmt_list(cols)} wine."
        if d.get("bedrock"):
            t += " Regional bedrock: " + re.sub(r" \(.*\)", "", d["bedrock"][0][0]).lower() + "."
        at = where_sentence(r, d)
        if at:
            t += " " + at
        return t

    SPARK = {"Sparkling Wine", "Quality Sparkling Wine", "Quality Aromatic Sparkling Wine", "Semi-Sparkling Wine"}

    def wine_style(wines, cat):
        """What the place is known for, in the words a searcher uses: fortified, sparkling, or its colours."""
        cats = {w.get("category") for w in wines if w.get("category")}
        cols = list(dict.fromkeys(w["colour"].lower() for w in wines if w.get("colour")))
        if cats and cats <= {"Liqueur Wine"}:
            return "fortified sweet wine (vin doux naturel)" if "vin doux naturel" in (cat or "").lower() else "fortified wine"
        if not cols:
            return ""
        if cats and cats <= SPARK:
            return f"{fmt_list(cols)} {'semi-sparkling' if cats == {'Semi-Sparkling Wine'} else 'sparkling'} wine"
        return f"{fmt_list(cols)} wine" + (" and sparkling wine" if cats & (SPARK - {"Semi-Sparkling Wine"}) else "")

    def first_sentence(t):
        m = re.match(r"(.+?[.!?])(?:\s|$)", " ".join(str(t).split()))
        return m.group(1) if m else " ".join(str(t).split())

    def pid_drawn(pid):
        # outlines that are the vineyard area itself; elsewhere whole communes take in mountains without vines (pipeline/records.py)
        return pid.startswith(("fr-inao-", "de-rlp-", "us-ava-"))

    def meta_desc(r, d, pd, tn):
        """The line under the title in search results. It leads with what the place is known for (the atlas note,
        or the wine style and grapes), then where it is, then what the page holds. The lead on the page keeps the full facts."""
        name, cc, level, rank, parent = r[0], r[2], r[3], r[4], r[5]
        note = first_sentence(d["atlas_note"]) if d.get("atlas_note") else ""
        if 40 <= len(note) <= 135:
            own = norm(note).startswith(norm(name)) or ":" in note[:45]
            t = note if own else f"{tn}: {note}"
            for tail in (" Official map, grape rules, terrain and soil.", " Map, rules and terrain."):
                if len(t) + len(tail) <= 155:
                    return t + tail
            return clip(t)
        wines = d.get("wines") or pd.get("wines") or []
        hint = {"blanc": "White", "bianco": "White", "rouge": "Red", "rosso": "Red", "rose": "Rosé", "rosato": "Rosé"}
        named = {hint[w] for w in norm(name).split() if w in hint}
        if named and any(w.get("colour") in named for w in wines):
            wines = [w for w in wines if w.get("colour") in named]  # "Mâcon Villages (Blanc)" is white, whatever the parent allows
        style = wine_style(wines, d.get("category") or pd.get("category"))
        # a grape counts once per wine, its colours together (Grenache, not Grenache Noir, Gris and Blanc)
        allg = {grape_name(g) for w in wines for g in w.get("main") or []}
        base = lambda g: min((m for m in allg if g == m or g.startswith(m + " ")), key=len)
        cnt = Counter(b for w in wines for b in dict.fromkeys(base(grape_name(g)) for g in w.get("main") or []))
        # name grapes only when that is the whole truth (three or fewer), or when one or two carry most of the wines;
        # a long list cut short would put a minor grape forward (Carmenère for Saint-Julien)
        if len(cnt) <= 3:
            mains, frm = [g for g, _ in cnt.most_common()], "from"
        else:
            lead = [g for g, n in cnt.most_common() if n >= 0.6 * len(wines)]
            mains, frm = (lead if len(lead) <= 2 else []), "mainly from"
        wt = world_type(r, d)
        lvl = "vineyard_DE" if level == "vineyard" and cc == "DE" else level
        if wt and tn.lower().endswith(" " + wt.lower()):
            wt = ""  # "Rivadavia IG: IG of Mendoza" says it twice
        what = re.sub(r"^an? ", "", ("a " + wt) if wt else "American Viticultural Area" if cc == "US" else WHAT.get(f"{rank} {level}") or WHAT.get(lvl) or "a place")
        city = d.get("near_city")
        near = f"near {city[0]}" if city and city[1] < 60 and norm(city[0]) not in norm(name) else ""
        if style:
            t = f"{tn}: {style}" + (f" {frm} {fmt_list(mains)}" if mains else "") + ", " + ", ".join(x for x in (near, parent, cname(cc)) if x) + "."
        else:
            t = f"{tn}: {what}{(us_in(d, parent) if cc == 'US' and not wt else ' of ') + parent if parent else ''} in {cname_run(cc)}{', ' + near if near else ''}."
        tr, area = d.get("terrain") or {}, d.get("area_ha")
        slope = tr.get("s", [0])[0] if isinstance(tr.get("s"), list) else 0
        rules = "grape rules, " if wines else ""
        for tail in ((f" {fmt_n(area)} ha on the official map, with {rules}terrain and soil." if area else ""),
                     f" Official map, {rules}terrain and soil.", " Map and terrain."):
            if tail and len(t) + len(tail) <= 155:
                t += tail
                break
        if slope >= 15 and len(t) + 17 <= 155:
            t += f" Mean slope {round(slope)}°."
        # a line far shorter than the space search results give is filled with facts of this place, then with what the page offers
        more = []
        e = tr.get("e")
        if e and pid_drawn(r[1]) and e[1] > e[0]:
            more.append(f" Elevation {fmt_n(e[0])}–{fmt_n(e[1])} m.")
        if len(d.get("communes") or []) > 1:
            more.append(f" {len(d['communes'])} communes.")
        if (d.get("wineries_count") or 0) > 1:
            more.append(f" {fmt_n(d['wineries_count'])} wineries on the map.")
        more += [" Explore the outline, relief and climate on the interactive map.", " Explore it on the interactive map."]
        for x in more:
            if len(t) < 120 and len(t) + len(x) <= 155:
                t += x
        return clip(t)

    SECT16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]
    SECT8 = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]

    def km_txt(km):
        return fmt_n(round(km, 1) if km < 10 else round(km), 1 if km < 10 else 0)

    def from_town(name, t, direction=True):
        town, km, dr = t[0], t[1], t[2]
        if km < 6 and norm(town) in norm(name):
            return f"around the town of {town}"
        if km < 1.5:
            return f"next to {town}"
        return f"{km_txt(km)} km {SECT8[int(SECT16.index(dr) / 2 + 0.5) % 8]} of {town}"  # half up, as in the map

    def small_place(r):
        b = r[6]
        kx = 111.32 * math.cos(math.radians((b[1] + b[3]) / 2))
        return math.hypot((b[2] - b[0]) * kx, (b[3] - b[1]) * 110.57) < 25

    def where_sentence(r, d):
        if not d.get("near_town") or not small_place(r):
            return ""
        a = from_town(r[0], d["near_town"])
        c = d.get("near_city")
        if c and c[1] < 120:
            return f"It lies {a} and {from_town('', c)}."
        return f"It lies {a}."

    def short_type(r, d):
        if r[4] in RANK:
            return RANK[r[4]]
        t = d.get("type") or ""
        m = re.match(r"^([A-Z][A-Za-z.]*(?:/[A-Z][A-Za-z.]*)?)\b", t)
        return m.group(1) if m and len(m.group(1)) <= 8 else LEVEL.get(r[3], "")

    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.rmtree(os.path.join(HERE, "learn"), ignore_errors=True)
    # one shared stylesheet and icon, cached by the browser across pages
    open(os.path.join(OUT, "style.css"), "w", encoding="utf-8").write(CSS.strip() + "\n")
    open(os.path.join(OUT, "icon.svg"), "w", encoding="utf-8").write(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0b0b0d"/>'
        '<path d="M7 22l6-9 4 5 3-4 5 8z" fill="none" stroke="#e7c06a" stroke-width="2" stroke-linejoin="round"/></svg>\n')
    urls = [("/", "weekly", "1.0"), ("/places/", "weekly", "0.9")]

    def write(path, text):
        fp = os.path.join(HERE, path.lstrip("/"))
        if path.endswith("/"):
            fp = os.path.join(fp, "index.html")
        else:
            fp += ".html"
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        with open(fp, "w", encoding="utf-8") as f:
            f.write(text)

    # ---------- siblings: other places under the same node of the tree
    # A place linked only from its region page is one click from being an orphan: a crawler that reads the sitemap but
    # not that one region page finds no link to it at all. Each place therefore links to a few places of the same region:
    # the nearest ones for the reader, plus the next ones in a fixed ring, which guarantees every place is linked back.
    sibs_of = {}
    for k, v in nodes.items():
        kids = sorted(c for c in (v[3] or []) if c in by_id)
        if len(kids) < 2:
            continue
        for i, c in enumerate(kids):
            ring = [kids[(i + j) % len(kids)] for j in (1, 2, -1) if kids[(i + j) % len(kids)] != c]
            sibs_of.setdefault(c, (k, kids, ring))

    # A place that is the only one under its node (Wien under Austria, Dons in Denmark) has no siblings. It pairs with
    # the three nearest places of the country, or of the whole atlas when the country has no other, and they link back.
    def places_under(k, seen=None):
        seen = seen if seen is not None else set()
        out = []
        for c in (nodes.get(k, [None, None, None, []])[3] or []):
            if c in seen:
                continue
            seen.add(c)
            if c in by_id:
                out.append(c)
            if c in nodes:
                out += places_under(c, seen)
        return out

    def geo_dist(a, b):
        da, db = details.get(a, {}), details.get(b, {})
        if da.get("lat") is None or db.get("lat") is None:
            return 1e9
        return math.hypot(db["lat"] - da["lat"], (db["lon"] - da["lon"]) * math.cos(math.radians(da["lat"])))

    def siblings(pid, skip, n=8):
        if pid not in sibs_of:
            return None, []
        k, kids, ring = sibs_of[pid]
        d0 = details.get(pid, {})
        near = []
        if d0.get("lat") is not None:
            def dist(c):
                d1 = details.get(c, {})
                if d1.get("lat") is None:
                    return 1e9
                return math.hypot(d1["lat"] - d0["lat"], (d1["lon"] - d0["lon"]) * math.cos(math.radians(d0["lat"])))
            near = sorted((c for c in kids if c != pid), key=lambda c: (dist(c), c))
        out = []
        for c in ring + near + [c for c in kids if c != pid]:
            if c not in out and c not in skip:
                out.append(c)
            if len(out) >= n:
                break
        return k, out

    nearby_of = {}
    reached = set()
    for r in idx:
        reached.update(siblings(r[1], ())[1])
    for r in idx:
        pid = r[1]
        if pid in sibs_of and pid in reached:
            continue
        pool = [c for c in places_under("g:" + r[2]) if c != pid]
        if not pool:
            pool = [x[1] for x in idx if x[1] != pid]
        pick = sorted(pool, key=lambda c: (geo_dist(pid, c), c))[:3]
        for c in pick:
            nearby_of.setdefault(pid, []).append(c)
            nearby_of.setdefault(c, []).append(pid)


    # ---------- one page per place
    for r in idx:
        pid, name, cc, level, rank, parent = r[1], r[0], r[2], r[3], r[4], r[5]
        d = details.get(pid, {})
        prec = by_name.get(norm(parent)) if parent else None
        pd = details.get(prec[1], {}) if prec else {}
        path = url_of[pid]
        typ = d.get("type") or LEVEL.get(level, "")
        st = short_type(r, d)
        summ = summary(r, d, pd)
        tn = f"{name}{' ' + st if st and st.lower() not in name.lower() and st not in ('Appellation', 'Sub-zone', 'Vineyard site', 'Wine region', 'Vineyard', 'Wine') else ''}"
        gem = d.get("gemarkungen") or []
        if level == "vineyard" and cc == "DE" and gem and norm(gem[0]) not in norm(name):
            tn = f"{name}, {cap(gem[0])}"  # many German sites share a name: the village tells them apart
        title = fit_title(f"{tn}: wine map, rules and terrain | Open Wine Atlas", f"{tn}: wine map, rules and terrain",
                          f"{tn}: wine map and terrain", f"{tn}: wine map", tn)
        desc = meta_desc(r, d, pd, tn)

        badges = ""
        if rank in RANK:
            badges += f'<span class="badge {"top" if rank in ("grand_cru", "docg", "doca", "pago") else "pc"}">{RANK[rank]}</span>'
        badges += f'<span class="badge">{esc("AVA · nested" if cc == "US" and level == "subzone" else level_label(r) or level)}</span>'

        b = [crumbs_html(pid), f'<div class="eyebrow">{esc(cname(cc))} · {esc(typ)}</div>', f"<h1>{esc(name)}</h1>", f"<div>{badges}</div>",
             f'<p class="lead">{esc(summ)}</p>']
        if d.get("atlas_note"):
            b.append(f'<div class="atlas-note">{esc(d["atlas_note"])}</div>')
        b.append(f'<a class="cta" href="/#{esc(pid)}">Open {esc(name)} on the map →</a>'
                 '<p class="note">The map shows the official outline with relief, 3D terrain, slope and exposure, climate and soil.</p>')
        # A page that answers "<place> map" should show one. First step: appellations and regions only (about 1,700 pages),
        # to measure what the image function costs before the vineyard sites get it too. Same image as og:image.
        has_map = level in ("appellation", "region", "subzone")
        if has_map:
            kind = "AVA" if cc == "US" else (LEVEL.get(level, "place")).lower()
            map_of[path] = map_src(pid, name)
            b.append(f'<figure class="map wide"><a href="/#{esc(pid)}"><img src="{esc(map_of[path])}" width="1600" height="1200" '
                     f'decoding="async" alt="Map of {esc(name)}: the {esc(kind)} in {esc(cname(cc))} with its neighbours, rivers and towns"></a>'
                     f'<figcaption>Map of {esc(name)} and what lies around it. Open it on the atlas for relief, slope and soil.{use_link(pid, name, path)}</figcaption></figure>')

        if pid in INTROS:
            b.append(intro_html(pid))

        facts = []
        add = lambda k, v: v not in (None, "", "na", []) and facts.append((k, v))
        add("Official name", esc(d.get("official_name", "")) if d.get("official_name") and d.get("official_name") != name else "")
        add("Type", esc(typ))
        add(us_in(d, parent).strip().capitalize(), link(prec[1]) if prec else "")
        add("Category", esc(d.get("category", "")))
        # the EU date, not the national one (Margaux: AOC 1954, EU 1973); the map says the same (EU_REG in index.src.html)
        eu_reg = cc in EU_REG and not any("legifrance" in u for _, u in d.get("refs", []))
        add("On the EU register since" if eu_reg else "Protected since", esc(d.get("registered", "")))
        outline_kind = ("outline of the administrative units" if d.get("admin_units") else
                        "registered outline" if d.get("outline_quality") and not ((pid.startswith("ch-reg-") or pid.startswith("fr-champ-") or pid.startswith("it-deep-") or "-eupdo-" in pid) and d.get("communes"))
                        else "outline of listed communes")
        add("Area", (f"{fmt_n(d['area_ha'], 1)} ha" if d.get("area_ha") else
                     (f"{fmt_n(d['outline_area_ha'])} ha {outline_kind}" if d.get("outline_area_ha") else ""))
            + (f' <span class="note">{esc(d["area_note"])}</span>' if d.get("area_note") else ""))
        add("Vineyard area", (f"{fmt_n(d['vine_area_ha'], 2 if d['vine_area_ha'] < 10 else 1)} ha" +
                              (f' <span class="note">{esc(d["vine_area_src"])}</span>' if d.get("vine_area_src") else "") +
                              (f' <span class="note">{esc(d["vine_area_note"])}</span>' if d.get("vine_area_note") else "")) if d.get("vine_area_ha") else "")
        add("Growers", fmt_n(d["growers"]) if d.get("growers") else "")
        add("On the label", esc(d.get("label_rule", "")))
        add("Premier grand cru", esc(d.get("pgc_rule", "")))
        add("Grapes planted", esc(", ".join(f"{g} {fmt_n(pc, 1)}%" for g, pc in d["grape_share"])) +
            (f' <span class="note">{esc(d["grape_share_note"])}</span>' if d.get("grape_share_note") else "") if d.get("grape_share") else "")
        add("Single vineyards on the labels", esc(", ".join(f"{n} ({c})" for n, c in d["label_vineyards"])) +
            ' <span class="note">with the number of producers who name them, from the LWIN list</span>' if d.get("label_vineyards") else "")
        add("Grapes on the labels", esc(", ".join(f"{g} {round(pc)}%" for g, pc in d["label_grapes"])) +
            f' <span class="note">of the {fmt_n(d["label_grapes_n"])} wines in the LWIN list that carry this appellation and name a grape, not the planted area</span>' if d.get("label_grapes") else "")
        add("Premiers crus", esc(", ".join(f"{n} ({fmt_n(ha, 1)} ha)" for n, ha, *_ in d["premiers_crus"])) if d.get("premiers_crus") else "")
        add("Known producers", esc(d.get("producers_note", "")))
        add("Vineyard zone", esc(d.get("zone", "")))
        add("Échelle des crus", f"{d['echelle_pct']} %" + (f' <span class="note">{esc(d["echelle_note"])}</span>' if d.get("echelle_note") else "") if d.get("echelle_pct") else "")
        add("Appellation", esc(d.get("appellation_of", "")))
        for c, r, y in d.get("classifications", []):
            add(esc(c), esc(r) + (f' <span class="note">{esc(str(y))}</span>' if y else ""))
        add("Classified estates", esc(", ".join(f"{n} ({r})" for _, n, r in d["estates"])) if d.get("estates") else "")
        for k, v in d.get("rules", []):
            add(esc(k), esc(v))
        add("Separate plots", fmt_n(d["plots"]) if d.get("plots") and d["plots"] > 1 else "")
        add("Extent N–S × E–W", f"{d['extent_km'][0]} × {d['extent_km'][1]} km" if d.get("extent_km") else "")
        if d.get("lat") is not None:
            add("Centre", f"{abs(d['lat']):.4f}° {'N' if d['lat'] >= 0 else 'S'}, {abs(d['lon']):.4f}° {'E' if d['lon'] >= 0 else 'W'}")
        add("Region", esc(d.get("region", "")) if cc == "DE" else "")
        add("Bereich", esc(d.get("bereich", "")))
        add("Großlage", esc(d.get("grosslage", "")))
        add("State", esc(d.get("state", "")) or (esc(", ".join(d["states"])) if d.get("states") else ""))
        add("Wine region", esc(d.get("wine_region", "")))
        add("Grapes", esc(", ".join(grape_shown(g) for g in re.split(r"\s*[,/]\s*", d["grapes"]))) if d.get("grapes") and d["grapes"] != "na" else "")
        add("Other grapes", esc(", ".join(grape_shown(g) for g in re.split(r"\s*[,/]\s*", d["grapes_other"]))) if d.get("grapes_other") and d["grapes_other"] != "na" else "")
        add("Max yield", f"{esc(d['max_yield_hl_ha'])} hl/ha" if d.get("max_yield_hl_ha") not in (None, "na") else "")
        add("Min planting density", f"{fmt_n(d['min_planting_density'])} vines/ha" if d.get("min_planting_density") not in (None, "na") else "")
        add("Irrigation", esc(d.get("irrigation", "")))
        add("INAO office", esc(d.get("inao_office", "")))
        add("Also known as", esc(d.get("aka", "")))
        add("Also registered as", esc(", ".join(d["also_registered"])) if d.get("also_registered") else "")
        add("Legal basis", esc(d.get("basis", "") or d.get("register_ref", "")))
        add("Federal rule", f'<a href="{esc(d["cfr_url"])}" rel="nofollow noopener">{esc(d.get("cfr", "27 CFR part 9"))}</a>' if d.get("cfr_url") else "")
        add("Petitioner", esc(d.get("petitioner", "")))
        b.append("<h2>Key facts</h2><dl class=\"facts\">" + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in facts) + "</dl>")
        if d.get("outline"):
            b.append(f'<p class="note">Outline: {esc(d["outline"])}</p>')

        wf = []
        if d.get("near_town"):
            wf.append(("Nearest town", esc(from_town(name, d["near_town"]))))
        if d.get("near_city"):
            wf.append(("Nearest city", esc(from_town("", d["near_city"])) + f' <span class="note">{fmt_n(d["near_city"][3])} people</span>'))
        if d.get("sea_km") is not None:
            wf.append(("To the sea", f"{km_txt(d['sea_km'])} km"))
        if d.get("rivers"):
            wf.append(("Rivers nearby", " · ".join(f"{esc(n)} ({km_txt(k)} km)" for n, k in d["rivers"])))
        if d.get("lakes"):
            wf.append(("Lakes nearby", " · ".join(f"{esc(n)} ({km_txt(k)} km)" for n, k in d["lakes"])))
        twins = [t for t in d.get("lat_twins", []) if t in by_id]
        if twins:
            wf.append(("Same latitude", ", ".join(f"{link(t)} ({esc(cname(by_id[t][2]))})" for t in twins)))
        if wf:
            b.append("<h2>Where it is</h2><dl class=\"facts\">" + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in wf) + "</dl>"
                     '<p class="note">Distances from the centre of the place. Towns: GeoNames (CC BY 4.0). Sea, rivers and lakes: Natural Earth.</p>')
        tr = d.get("terrain")
        if tr and tr.get("e"):
            mn, mean, mx, p10, p90 = tr["e"]
            tf = [("Elevation", f"{fmt_n(mn)}–{fmt_n(mx)} m"), ("Mean elevation", f"{fmt_n(mean)} m")]
            if tr.get("s"):
                tf.append(("Mean slope", f"{tr['s'][0]}° ({round(math.tan(math.radians(tr['s'][0])) * 100)} %)"))
                tf.append(("Steepest tenth", f"above {round(tr['s'][1])}°"))
            if tr.get("asp") is not None:
                tf.append(("Faces", SECT8[int(tr["asp"] / 45 + 0.5) % 8]))
            elif tr.get("dom") and tr.get("s"):
                tf.append(("Faces", "several directions, mostly " + SECT8[["N", "NE", "E", "SE", "S", "SW", "W", "NW"].index(tr["dom"])]))
            b.append("<h2>Terrain</h2><dl class=\"facts\">" + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in tf) + "</dl>"
                     f'<p class="note">Measured over the whole outline on {fmt_n(tr["n"])} elevation cells of about {fmt_n(tr["res"])} m '
                     '(Mapterhorn terrain tiles).' + (" The outline is made of whole communes or districts, so it includes land that is not vineyard."
                                                       if "-eupdo-" in pid or "-world-" in pid else "") + "</p>")

        wines = d.get("wines") or []
        if wines:
            rows = []
            for w in wines:
                mains = "".join(f"<span>{esc(grape_shown(g))}</span>" for g in w.get("main") or [])
                nn = " · ".join(x for x in [f"max {fmt_n(w['yield_hl'], 1)} hl/ha" if w.get("yield_hl") not in (None, "na", "") else "",
                                            f"min {fmt_n(w['density'])} vines/ha" if w.get("density") not in (None, "na", "") else ""] if x)
                kind = " · ".join(x for x in [w.get("colour", ""), w.get("category", "") if w.get("category") not in ("Wine", None) else ""] if x)
                rows.append(f'<div class="wine"><b><i class="chip" style="background:{COLOUR.get(w.get("colour"), "#8d877c")}"></i>{esc(w["wine"])}</b>'
                            f' <span class="note">{esc(kind)}</span>' + (f'<div class="grapes">{mains}</div>' if mains else "") +
                            (f'<div class="note">{nn}</div>' if nn else "") + "</div>")
            b.append(f"<h2>Wines and grape rules</h2>" + "".join(rows))

        vr = vintage_regions(r, d, pd)
        if vr:
            yrs = vint["years"][-20:]
            for v in vr:
                cells = "".join(f'<div title="{y}: {v["scores"][str(y)]} of 5"><span class="s" style="background:{SCORE_BG[v["scores"][str(y)]]};color:{SCORE_FG[v["scores"][str(y)]]}">{v["scores"][str(y)]}</span>’{str(y)[2:]}</div>'
                                if v["scores"].get(str(y)) else f'<div title="{y}: no score"><span class="s">–</span>’{str(y)[2:]}</div>' for y in yrs)
                b.append(f'<h2>Vintages: {esc(v["name"])}</h2><div class="vgrid">{cells}</div>')
            b.append(f'<p class="note">{esc(vint.get("note", ""))} Each cell shows the score, from 1 to 5, above the vintage year.</p>')

        if d.get("bedrock"):
            b.append("<h2>Bedrock</h2><ul class=\"cols\">" + "".join(f"<li>{esc(x[0])}<span class=\"k\">{x[1]}%</span></li>" for x in d["bedrock"]) + "</ul>"
                     '<p class="note">Regional bedrock from the GLiM global lithological map (Hartmann and Moosdorf 2012), not a soil survey.</p>')

        towns = d.get("gemarkungen") or d.get("communes") or d.get("counties") or []
        if towns:
            label = "Gemarkungen" if d.get("gemarkungen") else "Counties" if d.get("counties") and not d.get("communes") else "Communes"
            lst = "<ul class=\"cols\">" + "".join(f"<li>{esc(t)}</li>" for t in towns) + "</ul>"
            b.append(f"<h2>{label} · {len(towns)}</h2>" + (lst if len(towns) <= 40 else f"<details><summary>Show all {len(towns)}</summary>{lst}</details>"))

        kids = children_by_name.get(norm(name), [])
        kids = [k for k in kids if k[2] == cc and k[1] != pid]
        tkids = [c for c in (nodes.get(pid, [None, None, None, []])[3] or []) if c in by_id and c not in {k[1] for k in kids}]
        kids += [by_id[c] for c in tkids]
        # the register's own "contains" list names the same places, sometimes one more (Los Carneros lies in Napa Valley
        # and in Sonoma Valley): one list with all of them, not two lists that differ by one name
        listed = {k[1] for k in kids}
        for x in d.get("contains") or []:
            it = by_name.get(norm(x))
            if it and it[2] == cc and it[1] != pid and it[1] not in listed:
                kids.append(it)
                listed.add(it[1])
        if kids:
            kids.sort(key=lambda k: (0 if k[4] in ("grand_cru", "docg", "doca", "pago") else 1 if k[4] == "premier_cru" else 2, k[0]))
            b.append(f"<h2>Inside {esc(name)} · {len(kids)}</h2><ul class=\"cols\">" +
                     "".join(f"<li>{link(k[1])}<span class=\"k\">{esc(RANK.get(k[4]) or level_label(k))}</span></li>" for k in kids) + "</ul>")
        areas = [c for c in (nodes.get(pid, [None, None, None, []])[3] or []) if c not in by_id and c in nodes and c in url_of]
        if areas:  # the Bereiche of a German region and the like: pages of their own, which only their own places linked to
            b.append(f"<h2>Areas of {esc(name)} · {len(areas)}</h2><ul class=\"cols\">" +
                     "".join(f"<li>{link(c)}<span class=\"k\">{nodes[c][4] if len(nodes[c]) > 4 else ''} places</span></li>" for c in areas) + "</ul>")
        for key, label in (("within", "Within"), ("contains", "Contains")):
            if d.get(key):
                items = [by_name.get(norm(x)) for x in d[key]]
                # already on the page: everything it contains is in the list above, the one place it lies within is in the key facts
                if key == "contains" and all(it and it[1] in listed for it in items):
                    continue
                if key == "within" and prec and all(it and it[1] == prec[1] for it in items):
                    continue
                b.append(f"<h2>{label}</h2><ul class=\"cols\">" + "".join(f"<li>{link(it[1]) if it else esc(x)}</li>" for x, it in zip(d[key], items)) + "</ul>")
        if d.get("partly_in"):  # an AVA that only overlaps a larger one (pipeline/us_precise.py)
            b.append("<h2>Partly in</h2><ul class=\"cols\">" + "".join(
                f"<li>{link(by_name[norm(x)][1]) if by_name.get(norm(x)) else esc(x)}<span class=\"k\">{pc}% of this place</span></li>" for x, pc in d["partly_in"]) + "</ul>")
        nb = [n for n in d.get("neighbours", []) if n in by_id]
        if nb:
            b.append("<h2>Neighbours</h2><ul class=\"cols\">" + "".join(f"<li>{link(n)}</li>" for n in nb) + "</ul>")
        near = [c for c in dict.fromkeys(nearby_of.get(pid, [])) if c not in nb]
        if near:
            b.append("<h2>Also nearby</h2><ul class=\"cols\">" +
                     "".join(f"<li>{link(c)}<span class=\"k\">{esc(cname(by_id[c][2]))}</span></li>" for c in near) + "</ul>")
        sk, sib = siblings(pid, set(nb) | set(near) | {k[1] for k in kids})
        if sib:
            up = sk
            while up and node_name(up) == "Regional appellations":  # a bucket of the tree, not a name anyone knows
                up = parent_of.get(up)
            sname = cname(cc) if not up or (up.startswith("g:") and "/" not in up) else EN_NAME.get(node_name(up), node_name(up))
            b.append(f"<h2>More wine places in {link(up, sname) if up else esc(sname)}</h2><ul class=\"cols\">" +
                     "".join(f"<li>{link(c)}<span class=\"k\">{esc(RANK.get(by_id[c][4]) or level_label(by_id[c]))}</span></li>" for c in sib) + "</ul>")

        if d.get("wineries"):
            b.append(f"<h2>Wineries · {d.get('wineries_count', len(d['wineries']))}</h2><ul class=\"cols\">" +
                     "".join(f'<li><a href="{esc(u)}" rel="nofollow noopener ugc">{esc(n)}</a></li>' if u else f"<li>{esc(n)}</li>" for n, u in d["wineries"]) +
                     '</ul><p class="note">From OpenStreetMap. Missing a winery? Add it to OpenStreetMap and it appears here.</p>')

        if d.get("boundary_text"):
            b.append(f'<h2>Legal boundary</h2><details><summary>Read the boundary description</summary><p class="legal">{esc(d["boundary_text"])}</p></details>')

        src = []
        if d.get("eu_register"):
            src.append(f'<a href="{esc(d["eu_register"])}" rel="nofollow noopener">EU register of geographical indications</a>')
        if d.get("gi_url"):
            src.append(f'<a href="{esc(d["gi_url"])}" rel="nofollow noopener">Wine Australia GI register</a>')
        if d.get("outline_source"):
            os_ = d["outline_source"]
            src.append(esc(f'{os_.get("name", "")} ({os_.get("licence", "")})'))
        if pid.startswith("fr-inao"):
            src.append("INAO, Délimitation parcellaire des AOC viticoles (Licence Ouverte 2.0)")
        if pid.startswith("de-rlp"):
            src.append("Landwirtschaftskammer Rheinland-Pfalz, Weinbergslagen (dl-de/by-2-0)")
        if pid.startswith("us-ava") and not d.get("outline_source"):
            src.append("UC Davis Library AVA project (CC0)")
        for t, u in d.get("refs", []):
            src.append(f'<a href="{esc(u)}" rel="nofollow noopener">{esc(t)}</a>')
        if src:
            b.append("<h2>Sources</h2><p class=\"note\">" + " · ".join(src) + "</p>")
        b.append(f'<a class="cta" href="/#{esc(pid)}">Open {esc(name)} on the map →</a>')
        # the way from a search landing to an account: without it a reader of this page never learns the study tools exist
        b.append(f'<div class="join"><h2>Studying {esc(name)}?</h2>'
                 '<p>An atlas account keeps your places and notes on the map and opens the quizzes, flashcards and study paths.</p>'
                 '<a class="cta ghost" href="/founding?from=place">Create an account →</a></div>')

        ld = [{"@context": "https://schema.org", "@type": "Place", "name": name, "description": summ, "url": SITE + path,
               "containedInPlace": {"@type": "Country", "name": cname(cc)}}, crumbs_ld(pid, name, path)]
        if d.get("lat") is not None:
            ld[0]["geo"] = {"@type": "GeoCoordinates", "latitude": d["lat"], "longitude": d["lon"]}
        if has_map:
            ld[0]["image"] = SITE + map_of[path]
        if d.get("official_name") and d["official_name"] != name:
            ld[0]["alternateName"] = d["official_name"]
        if prec and prec[1] in url_of:
            ld[0]["containedInPlace"] = {"@type": "Place", "name": prec[0], "url": SITE + url_of[prec[1]],
                                         "containedInPlace": {"@type": "Country", "name": cname(cc)}}
        write(path, page(title, desc, path, "\n".join(b), ld, image=f"{SITE}/api/story?id={pid}&format=square"))
        urls.append((path, "monthly", "0.6" if level == "vineyard" else "0.7"))

    # ---------- region pages from the country tree
    def descendants(k, seen=None):
        seen = seen if seen is not None else set()
        out = []
        for c in nodes.get(k, [0, 0, 0, []])[3] or []:
            if c in seen:
                continue
            seen.add(c)
            if c in nodes:
                out += descendants(c, seen)
            elif c in by_id:
                out.append(by_id[c])
        return out

    def area_figure(k, label, country):
        # a page that answers "<region> wine map" shows one, with the names a reader looks for
        return (f'<figure class="map wide"><a href="/#{esc(k)}"><img src="{esc(map_src(k, label))}" width="1600" height="1200" decoding="async" '
                f'alt="Wine map of {esc(label)}{", " + esc(country) if country and country != label else ""}: regions and appellations with their names, rivers and towns"></a>'
                f'<figcaption>Wine map of {esc(label)}, drawn from the official registers. Open it on the atlas for relief, slope and soil.{use_link(k, label, url_of[k]) if k in url_of else ""}</figcaption></figure>')

    def region_figure(k):
        """The map of a region, a country or one appellation, for the lessons (web/build_learn.py)."""
        if k in by_id:
            return area_figure(k, by_id[k][0], cname(by_id[k][2]))
        return area_figure(k, cname(k[2:]) if "/" not in k else EN_NAME.get(node_name(k), node_name(k)), cname(k[2:].split("/")[0]))

    def places_in(k):
        """Every place under a node, the villages as well as the climats inside them."""
        return [by_id[c] for c in dict.fromkeys(places_under(k))]

    def at_a_glance(k):
        """Figures the atlas can count itself, the same on every region and country page."""
        rows = places_in(k)
        cc = k[2:].split("/")[0]
        f = []
        n_app = sum(1 for r in rows if r[3] == "appellation" or (cc == "US" and r[3] != "vineyard"))
        n_site = sum(1 for r in rows if r[3] == "vineyard")
        if n_app:
            f.append(("AVAs" if cc == "US" else "Appellations", fmt_n(n_app)))
        if n_site:
            f.append(("Named vineyard sites", fmt_n(n_site)))
        rk = Counter(r[4] for r in rows if r[4] in ("docg", "doca", "pago"))
        for key_, n in rk.most_common():
            f.append((RANK[key_], fmt_n(n)))
        # grapes by the number of appellations whose rules name them as a main grape
        g = Counter()
        n_rules = 0
        for r in rows:
            if r[3] != "appellation":
                continue
            m = {grape_shown(x) for w in details.get(r[1], {}).get("wines") or [] for x in w.get("main") or []}
            n_rules += bool(m)
            g.update(m)
        if n_rules >= 5:
            f.append(("Main grapes in the rules", esc(", ".join(f"{x} ({n})" for x, n in sorted(g.items(), key=lambda x: (-x[1], x[0]))[:6])) + ' <span class="note">number of appellations that name the grape</span>'))
        area = [(r, details.get(r[1], {}).get("area_ha")) for r in rows if r[3] in ("appellation", "subzone")]
        area = [(r, a) for r, a in area if a]
        if len(area) >= 3:
            r, a = max(area, key=lambda x: x[1])
            f.append(("Largest outline", f"{link(r[1])} <span class=\"note\">{fmt_n(a)} ha</span>"))
        drawn = [(r, details.get(r[1], {}).get("terrain") or {}) for r in rows if pid_drawn(r[1])]
        el = [(r, t["e"][1]) for r, t in drawn if t.get("e")]
        if len(el) >= 3:
            hi, lo = max(el, key=lambda x: x[1]), min(el, key=lambda x: x[1])
            f.append(("Highest", f"{link(hi[0][1])} <span class=\"note\">mean elevation {fmt_n(hi[1])} m</span>"))
            f.append(("Lowest", f"{link(lo[0][1])} <span class=\"note\">mean elevation {fmt_n(lo[1])} m</span>"))
        elif len(el) == 1:
            t = details[el[0][0][1]]["terrain"]["e"]
            f.append(("Elevation", f"{fmt_n(t[0])} to {fmt_n(t[2])} m"))
        sl = [(r, t["s"][0]) for r, t in drawn if isinstance(t.get("s"), list)]
        if len(sl) >= 3:
            r, v = max(sl, key=lambda x: x[1])
            f.append(("Steepest", f"{link(r[1])} <span class=\"note\">mean slope {v}°</span>"))
        return '<h2>At a glance</h2><dl class="facts">' + "".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in f) + "</dl>" if f else ""

    def lessons_html(k):
        ls = LEARN.get(k) or []
        return "<h2>Read more</h2><ul class=\"plain\">" + "".join(f'<li><a href="{u}">{esc(t)}</a></li>' for u, t in ls) + "</ul>" if ls else ""

    import build_learn
    import build_share
    learn_urls, LEARN = build_learn.build(page, write, link, by_id, url_of, region_figure, esc, clip, SITE)

    TOP_HEAD = {"grand_cru": "Grand crus", "docg": "DOCG wines", "doca": "DOCa wines", "pago": "Vinos de Pago"}

    def top_ranked(k, label):
        """The highest-ranked places inside a region, linked: the pages people look for after the region itself."""
        rows = [r for r in descendants(k) if r[4] in TOP_HEAD]
        if not rows:
            return ""
        best = {}
        order = {"appellation": 0, "subzone": 1, "region": 2, "vineyard": 3}
        for r in rows:
            nk = norm(r[0])
            if nk not in best or order.get(r[3], 9) < order.get(best[nk][3], 9):
                best[nk] = r
        rows = sorted(best.values(), key=lambda r: norm(r[0]))
        if len(rows) > 80:
            return ""
        heads = Counter(r[4] for r in rows).most_common()
        head = TOP_HEAD[heads[0][0]] if len(heads) == 1 else "Top-ranked places"
        return (f"<h2>{esc(head)} in {esc(label)}</h2><ul class=\"cols\">" +
                "".join(f"<li>{link(r[1])}<span class=\"k\">{esc(RANK.get(r[4], ''))}</span></li>" for r in rows) + "</ul>")

    def list_node_children(k):
        kids = [by_id[c] for c in nodes[k][3] or [] if c in by_id]
        noted = [r for r in kids if details.get(r[1], {}).get("atlas_note")]
        if len(nodes[k][3] or []) <= 14 and len(noted) >= max(1, len(kids) // 2) and len(kids) == len(nodes[k][3] or []):
            # a short list has room to say what each place is
            return "<ul class=\"plain\">" + "".join(
                f"<li>{link(r[1])}<span class=\"k\">{esc(RANK.get(r[4]) or level_label(r))}</span>"
                + (f'<span class="n">{esc(details[r[1]]["atlas_note"])}</span>' if details.get(r[1], {}).get("atlas_note") else "") + "</li>" for r in kids) + "</ul>"
        out = []
        for c in nodes[k][3] or []:
            if c in by_id:
                r = by_id[c]
                out.append(f"<li>{link(c)}<span class=\"k\">{esc(RANK.get(r[4]) or level_label(r))}</span></li>")
            elif c in nodes:
                n = nodes[c][4] if len(nodes[c]) > 4 else ""
                out.append(f"<li>{link(c, EN_NAME.get(node_name(c), node_name(c)))}<span class=\"k\">{n} place{'' if n == 1 else 's'}</span></li>")
        return "<ul class=\"cols\">" + "".join(out) + "</ul>"

    def node_desc(k, head, tail):
        """Search line for a region or country: the names inside it, which is what people look for, then what the map shows."""
        kids = [node_name(c) for c in nodes[k][3] or [] if c in by_id or c in nodes]
        kids = [n for n in kids if n != "Regional appellations"] or kids  # a bucket, not a name anyone searches
        t = head
        if kids:
            shown = []
            for n in kids:
                if len(t) + len(", ".join(shown + [n])) + len(tail) + 14 > 155:
                    break
                shown.append(n)
            if shown:
                t += ": " + ", ".join(shown)
                return clip(f"{t}{' and more' if len(shown) < len(kids) else ''}. {tail}")
        return clip(f"{t}. {tail}")

    for k, v in nodes.items():
        if not (k.startswith("g:") and "/" in k):
            continue
        cc = k[2:].split("/")[0]
        name, path, count = v[0], url_of[k], v[4] if len(v) > 4 else len(v[3] or [])
        en = EN_NAME.get(name, name)  # people search "burgundy wine map", the registers say Bourgogne
        both = f"{en} ({name})" if en != name else name
        if v[1] == "state" and cc == "US":
            lead = (f"{name} has one American Viticultural Area (AVA) in the atlas, with its legal boundary, terrain and climate. "
                    "An AVA that crosses a state line is listed in every state it touches.") if count == 1 else (f"{name} has {count} American Viticultural Areas (AVAs) in the atlas, "
                    "with the legal boundary, terrain and climate of each. An AVA that crosses a state line is listed in every state it touches.")
        elif count == 1:
            lead = f"{both} is a wine region of {cname_run(cc)} with one wine place in the atlas, drawn from the official register."
        else:
            lead = f"{both} is a wine region of {cname_run(cc)} with {count} wine places in the atlas: appellations, sub-zones, crus and vineyard sites from the official registers."
        others = [c for c in nodes[parent_of[k]][3] or [] if c != k and c in nodes and c in url_of] if parent_of.get(k) in nodes else []
        more = (f"<h2>Other wine regions of {link(parent_of[k], EN_NAME.get(node_name(parent_of[k]), cname(cc) if '/' not in parent_of[k] else node_name(parent_of[k])))}</h2><ul class=\"cols\">"
                + "".join(f"<li>{link(c, EN_NAME.get(node_name(c), node_name(c)))}</li>" for c in others) + "</ul>") if others else ""
        img = area_image(k, en)
        body = (crumbs_html(k) + f'<div class="eyebrow">{esc(cname(cc))} · Wine region</div><h1>{esc(en)} wine map</h1><p class="lead">{esc(lead)}</p>'
                + area_figure(k, en, cname(cc)) +
                f'<a class="cta" href="/#{esc(k)}">Explore {esc(en)} on the map →</a>' + intro_html(k) + at_a_glance(k) + top_ranked(k, en)
                + f'<h2>Places in {esc(en)}</h2>' + list_node_children(k) + lessons_html(k) + more)
        map_of[path] = map_src(k, en)
        write(path, page(fit_title(f"{en} wine map: appellations and vineyards | Open Wine Atlas", f"{en} wine map: appellations and vineyards", f"{en} wine map: appellations", f"{en} wine map"), node_desc(k, f"{both} wine map", f"{count} wine places of {cname_run(cc)} with official outlines, grape rules and terrain."), path, body, [crumbs_ld(k, name, path)], image=img))
        urls.append((path, "monthly", "0.8"))

    # ---------- country pages
    countries = []
    for root_name, kids in tree["roots"]:
        for g in kids:
            if g not in nodes:
                continue
            cc = g[2:]
            v = nodes[g]
            path = url_of[g]
            count = v[4] if len(v) > 4 else 0
            lead = (f"Every wine appellation, protected origin and named vineyard of {cname_run(cc)} in the Open Wine Atlas: {count} places "
                    f"from the official registers, with outlines, rules, grapes, terrain and climate on the map.")
            img = area_image(g, cname(cc)) if nodes[g][2] else None
            body = (crumbs_html(g) + f'<div class="eyebrow">{esc(root_name)}</div><h1>Wine map of {esc(cname(cc))}</h1><p class="lead">{esc(lead)}</p>'
                    + (area_figure(g, cname(cc), "") if img else "") +
                    f'<a class="cta" href="/#{esc(g)}">Open {esc(cname(cc))} on the map →</a>' + intro_html(g) + at_a_glance(g)
                    + f'<h2>Regions and places</h2>' + list_node_children(g) + lessons_html(g))
            if img:
                map_of[path] = map_src(g, cname(cc))
            write(path, page(fit_title(f"{cname(cc)} wine map: {count} appellations and wine regions | Open Wine Atlas", f"{cname(cc)} wine map: {count} appellations and wine regions", f"{cname(cc)} wine map: {count} appellations"), node_desc(g, f"{cname(cc)} wine map", f"{count} wine places with official outlines, grapes, terrain and climate."), path, body, [crumbs_ld(g, cname(cc), path)], image=img))
            urls.append((path, "monthly", "0.9"))
            countries.append((root_name, cc, count))

    # ---------- a map for another website
    regions = [(EN_NAME.get(node_name(k), node_name(k)), k) for k, v in nodes.items() if k.startswith("g:") and k.count("/") == 1 and v[2] and k in url_of and (v[4] if len(v) > 4 else 0) >= 8]
    urls += build_share.build(page, write, esc, SITE, [
        ("Countries", sorted((cname(cc), map_src("g:" + cc, cname(cc)), url_of["g:" + cc]) for _, cc, _ in countries if nodes["g:" + cc][2])),
        ("Wine regions", sorted((f"{n}, {cname(k[2:].split('/')[0])}", map_src(k, n), url_of[k]) for n, k in regions))])

    # ---------- all places
    POPULAR = [("g:FR/bourgogne", "Burgundy"), ("g:FR/bordeaux", "Bordeaux"), ("g:FR/champagne", "Champagne"),
               ("g:FR/vallee-du-rhone", "Rhône Valley"), ("g:FR/vallee-de-la-loire", "Loire Valley"), ("g:FR/alsace", "Alsace"),
               ("g:IT/piemonte", "Piedmont"), ("g:IT/toscana", "Tuscany"), ("g:IT/veneto", "Veneto"),
               ("us-ava-napa_valley", "Napa Valley"), ("es-eupdo-PDO-ES-A0117", "Rioja"), ("de-eupdo-PDO-DE-A1270", "Mosel"),
               ("pt-eupdo-PDO-PT-A1539", "Douro"), ("es-eupdo-PDO-ES-A1560", "Priorat"), ("us-ava-willamette_valley", "Willamette Valley"),
               ("au-world-barossa-valley", "Barossa Valley")]

    def popular_maps():
        items = [f"<li>{link(k, label + ' wine map')}</li>" for k, label in POPULAR if k in url_of]
        return "<h2>Popular wine maps</h2><ul class=\"cols\">" + "".join(items) + "</ul>" if items else ""

    groups = {}
    for root_name, cc, count in countries:
        groups.setdefault(root_name, []).append((cc, count))
    body = ('<h1>All wine places</h1><p class="lead">' + f"{len(idx):,}" + " appellations, protected origins, crus and vineyard sites in "
            f"{len(countries)} countries, built from official open registers. Pick a country.</p>"
            '<a class="cta" href="/">Open the map →</a>' + popular_maps() +
            '<h2>Learn</h2><ul class="cols"><li><a href="/learn/">Wine lessons</a></li><li><a href="/wine-quiz">Wine quiz</a></li><li><a href="/certifications">Wine certifications compared</a></li></ul>' +
            "".join(f"<h2>{esc(g)}</h2><ul class=\"cols\">" + "".join(f"<li>{link('g:' + cc, cname(cc))}<span class=\"k\">{c}</span></li>" for cc, c in sorted(v, key=lambda x: cname(x[0])))
                    + "</ul>" for g, v in groups.items()))
    write("/places/", page("All wine places: appellations of the world by country | Open Wine Atlas",
                           f"{len(idx):,} wine appellations, protected origins, crus and vineyard sites in {len(countries)} countries, from official open registers, on one map.",
                           "/places/", body, [{
                               "@context": "https://schema.org", "@type": "Dataset",
                               "name": "Open Wine Atlas: wine appellations, crus and vineyard sites of the world",
                               "description": (f"Official outlines, grape rules, terrain, bedrock, climate and vintages for {len(idx):,} wine appellations, "
                                               f"protected origins, crus and vineyard sites in {len(countries)} countries. Built only from official registers "
                                               "and open data, with the source and its licence named on every place page."),
                               "url": SITE + "/places/",
                               "creator": {"@type": "Organization", "name": "Open Wine Atlas", "url": SITE + "/"},
                               "license": SITE + "/licences",
                               "spatialCoverage": f"Worldwide, {len(countries)} countries",
                               "keywords": ["wine appellations", "AOC", "DOC", "DOCG", "PDO", "AVA", "Einzellage", "vineyards", "terroir", "wine map"],
                               "isBasedOn": ["EU register of geographical indications", "INAO, Délimitation parcellaire des AOC viticoles",
                                             "US TTB American Viticultural Areas (27 CFR part 9)", "OpenStreetMap"]}]))
    counts = (len(idx), len(countries))

    # ---------- records (pipeline/records.py)
    rec_path = os.path.join(DATA, "records.json")
    if os.path.exists(rec_path):
        rec = json.load(open(rec_path, encoding="utf-8"))
        titles = {"highest": "Highest", "lowest": "Lowest", "steepest": "Steepest", "largest": "Largest", "smallest": "Smallest",
                  "wineries": "Most wineries mapped", "inland": "Farthest from the sea", "north": "Farthest north", "south": "Farthest south"}
        hints = {"highest": "mean elevation, outlines drawn on the wine area only", "lowest": "mean elevation, outlines drawn on the wine area only",
                 "steepest": "mean slope, outlines drawn on the wine area only", "largest": "area of the outline", "smallest": "measured area",
                 "wineries": "OpenStreetMap wineries inside the outline", "inland": "from the centre to the nearest sea coast",
                 "north": "latitude of the centre", "south": "latitude of the centre"}

        def rec_val(c, v):
            if c["key"] in ("north", "south"):
                return f"{abs(v):.2f}° {'S' if v < 0 else 'N'}"
            if c["unit"] == "ha":
                return f"{fmt_n(round(v / 100))} km²" if v >= 100000 else f"{fmt_n(v, 2 if v < 10 else 0)} ha"
            if c["unit"] == "°":
                return f"{v}°"
            return f"{fmt_n(v)} {c['unit']}".strip()

        def rec_block(scope, heading):
            sc = rec["scopes"].get(scope, {})
            out = []
            for c in rec["cats"]:
                rows = [x for x in sc.get(c["key"], []) if x[0] in by_id]
                if not rows:
                    continue
                out.append(f'<h3>{titles[c["key"]]}</h3><p class="note">{hints[c["key"]]}</p><ol>' + "".join(
                    f'<li>{link(pid)} <span class="k">{esc(cname(by_id[pid][2])) + " · " if scope == "ALL" else ""}{rec_val(c, v)}</span></li>' for pid, v in rows) + "</ol>")
            return f"<h2>{esc(heading)}</h2>" + "".join(out) if out else ""

        lead = ("The extremes of the wine world: the highest, steepest, largest and smallest appellations and vineyard sites, the ones "
                "farthest from the sea and farthest north and south, measured on the same open data for every place in the atlas.")
        body = ('<h1>Wine records</h1><p class="lead">' + esc(lead) + '</p><a class="cta" href="/">Open the map →</a>' + rec_block("ALL", "The whole world") +
                "".join(rec_block(cc, cname(cc)) for cc in sorted((k for k in rec["scopes"] if k != "ALL"), key=cname)) +
                '<p class="note">Regions are left out, and so are places drawn from the districts that contain them. Outlines made of whole '
                "communes include land that is not vineyard. Elevation and slope records use only outlines drawn on the wine area itself: French parcels, "
                "German vineyard sites, US AVAs and Australian subregions. Terrain: Mapterhorn. Towns: GeoNames. Coast: Natural Earth.</p>")
        write("/records/", page("Wine records: highest, steepest and largest vineyards", clip(lead), "/records/", body))
        urls.append(("/records/", "weekly", "0.9"))

    # ---------- reels (pipeline/reels.py): /reels/ lists them, /r/<slug> is the short link a video points to
    reels_path = os.path.join(DATA, "reels.json")
    if os.path.exists(reels_path):
        reels = json.load(open(reels_path, encoding="utf-8"))["reels"]
        shutil.rmtree(os.path.join(HERE, "r"), ignore_errors=True)
        kind_word = {"set": "Places together", "vs": "Side by side", "place": "One place"}

        def map_link(r, source):
            return f"/?utm_source={source}&utm_medium=social&utm_campaign={r['slug']}#r:{r['slug']}"

        for r in reels:
            to = map_link(r, "reel")
            desc = ", ".join(p["name"] for p in r["places"])[:150]
            write(f"/r/{r['slug']}", f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(r['title'])} | Open Wine Atlas</title>
<meta name="robots" content="noindex">
<meta name="description" content="{esc(desc)}">
<meta property="og:site_name" content="Open Wine Atlas">
<meta property="og:title" content="{esc(r['title'])}">
<meta property="og:description" content="{esc(desc)} · on the open map of the world's wine places">
<meta name="theme-color" content="#0b0b0d">
<meta http-equiv="refresh" content="0;url={esc(to)}">
<script>location.replace({json.dumps(to)});</script>
<style>body{{margin:0;background:#0b0b0d;color:#e6dccb;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}}a{{color:#e7c06a}}</style>
</head>
<body><p>Opening <a href="{esc(to)}">{esc(r['title'])}</a> on the map…</p></body>
</html>
""")

        def card(r):
            places = r["places"]
            def ha(p):
                return f' <span class="k">{fmt_n(p["ha"], 1 if p["ha"] < 100 else 0)} ha</span>' if p.get("ha") is not None else ""
            lst = "".join(f"<li>{esc(p['name'])}{ha(p)}</li>" for p in places) if r["kind"] != "place" else ""
            day = r["at"][:10]
            return (f'<a class="reel {r["kind"]}" href="{esc(map_link(r, "reels-page"))}" data-at="{esc(r["at"])}">'
                    f'<span class="eyebrow">{kind_word[r["kind"]]} · <time datetime="{esc(r["at"])}">{esc(day)}</time></span>'
                    f'<b>{esc(r["title"])}</b>' + (f'<ul>{lst}</ul>' if lst else "") + '<span class="go">Open on the map →</span></a>')

        lead = ("Every place from our videos, one tap from the map. Each outline comes from the official register, "
                "and the map shows it with its terrain, climate and neighbours.")
        body = ('<p class="eyebrow">From the reels</p><h1>Seen it in a video? Find it here.</h1><p class="lead">' + esc(lead) + "</p>" +
                '<div class="reels">' + "".join(card(r) for r in reels) + "</div>" +
                '<p class="note">New videos every day on <a href="https://www.instagram.com/openwineatlas/" rel="noopener">Instagram @openwineatlas</a> and YouTube. '
                'Areas are the delimited areas of the registers, not the vineyard planted.</p>'
                # a reel scheduled for later is already in the build: it shows from its time on
                "<script>(function(){var now=Date.now();document.querySelectorAll('.reel[data-at]').forEach(function(a){"
                "var t=Date.parse(a.dataset.at);if(t>now)a.hidden=true;else{var d=new Date(t);a.querySelector('time').textContent="
                "d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}})})();</script>")
        write("/reels/", page("From the reels: every place from our wine map videos", clip(lead), "/reels/", body,
                               [{"@context": "https://schema.org", "@type": "CollectionPage", "name": "From the reels", "url": SITE + "/reels/",
                                 "isPartOf": {"@id": SITE + "/#website"}}]))
        urls.append(("/reels/", "daily", "0.8"))

    # ---------- id -> page, for the map and the social cards
    json.dump({k: v for k, v in url_of.items() if not k.startswith("g:")}, open(os.path.join(OUT, "ids.json"), "w", encoding="utf-8"),
              separators=(",", ":"), ensure_ascii=False)

    # ---------- wine certifications compared (web/build_certifications.py, from web/data/certifications.json)
    import build_certifications
    urls.append((build_certifications.build(), "monthly", "0.8"))
    urls.append((licences_page(), "monthly", "0.3"))
    urls.append(("/about", "monthly", "0.6"))
    urls += learn_urls

    # ---------- sitemap, robots
    # Countries and regions first: they carry the links to every place, and a crawler with a page budget reads the
    # sitemap from the top. At the end of the file they were the pages most likely to be left out.
    urls.sort(key=lambda x: -float(x[2]))
    # lastmod is the day the text of a page last changed. With today's date on every address in every build, as before,
    # a search engine learns to ignore the dates.
    today = date.today().isoformat()

    def lastmod(u):
        old = before.get(u)
        return old[0] if old and old[1] == page_core(open(file_of(u), encoding="utf-8").read()) else today

    def image(u):
        return f"<image:image><image:loc>{SITE}{esc(map_of[u])}</image:loc></image:image>" if u in map_of else ""

    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    sm += [f"<url><loc>{SITE}{esc(u)}</loc><lastmod>{lastmod(u) if u != '/' else today}</lastmod><changefreq>{f}</changefreq><priority>{p}</priority>{image(u)}</url>" for u, f, p in urls]
    sm.append("</urlset>")
    open(os.path.join(HERE, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm) + "\n")
    open(os.path.join(HERE, "robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: {SITE}/sitemap.xml\n")
    n_places, n_countries = counts
    top = [("france", "France"), ("italy", "Italy"), ("germany", "Germany"), ("spain", "Spain"), ("switzerland", "Switzerland"),
           ("united-states", "United States"), ("australia", "Australia")]
    llms = [
        "# Open Wine Atlas", "",
        f"> An open, interactive map of the world's wine appellations, crus and vineyard sites, built only from official registers "
        f"and open data. {n_places:,} places in {n_countries} countries, each with its official outline, grape rules, terrain, bedrock, "
        "climate and vintages.", "",
        "Open Wine Atlas is a reference for wine students and wine professionals. Every outline and rule comes from a public source, "
        "named with its licence on each place page.", "",
        "## Explore", "",
        f"- [All wine places]({SITE}/places/): every country and wine region in the atlas",
    ] + [f"- [{n}]({SITE}/places/{s}/): wine map of {n}" for s, n in top if os.path.isdir(os.path.join(OUT, s))] + [
        f"- [Wine records]({SITE}/records/): the highest, steepest, largest and northernmost wine places",
        f"- [From the reels]({SITE}/reels/): every place shown in our videos",
        f"- [Wine lessons]({SITE}/learn/): regions, grapes, labels and winemaking explained",
        f"- [Wine quiz]({SITE}/wine-quiz): questions with answers and explanations",
        f"- [Use our maps]({SITE}/share-a-map): a wine map for a website or a course page, with the credit line",
        f"- [Wine certifications compared]({SITE}/certifications): WSET, Court of Master Sommeliers, Master of Wine, Wine Scholar Guild, "
        "Society of Wine Educators, ASI and national sommelier programmes, with exam formats from official sources", "",
        "## What each place page contains", "",
        "- Official name, type (AOC, DOC, DOCG, DO, PDO, AVA, Einzellage, premier cru, grand cru), parent region, date of protection",
        "- Outline area and vineyard area, centre coordinates, distance to nearby towns",
        "- Terrain measured on elevation data: elevation range, mean elevation, mean slope, main exposure",
        "- Grape rules, bedrock, communes, neighbouring places, vintages",
        "- Sources and their licences", "",
        "## Sources", "",
        "- EU register of geographical indications",
        "- INAO, Délimitation parcellaire des AOC viticoles (Licence Ouverte 2.0)",
        "- US TTB American Viticultural Areas (27 CFR part 9), digitised by the UC Davis Library",
        "- swisstopo and BFS GEOSTAT",
        "- OpenStreetMap (ODbL)",
        "- GLiM global lithological map (Hartmann and Moosdorf, 2012)", "",
        "## Contact", "",
        "- hello@openwineatlas.com",
        "- Instagram and Pinterest: @openwineatlas", "",
    ]
    open(os.path.join(HERE, "llms.txt"), "w", encoding="utf-8").write("\n".join(llms))
    print(f"pages: {len(urls)} urls, sitemap.xml, robots.txt, llms.txt")


if __name__ == "__main__":
    main()

"""The list of wineries for the owner's register (web/admin/wineries.html).

Sources, all open:
  Overture Maps places (CDLA Permissive 2.0, Apache 2.0, CC0), category "winery"   raw/overture/*.parquet
  OpenStreetMap wineries (ODbL), as they stand on the atlas map                     web/data/poi.pmtiles
  LWIN by Liv-ex (CC BY 4.0), to recognise producers by name                        web/data/producers.json
The atlas place of a winery is worked out from the outlines on the map (web/data/overview.pmtiles).

Output: web/data/wineries.pmtiles, the dots of the public page: id, name and position of the very likely wineries.
Output: build/wineries.json.gz, everything. It holds emails and phone numbers of small businesses, so it is NOT published and not
committed: the owner loads it on the admin page.

raw/overture is made from the monthly release, s3://overturemaps-us-west-2/release/<date>/theme=places/type=place/, keeping
the rows whose taxonomy names a winery.
"""
import collections, glob, gzip, json, math, os, re, subprocess, sys, tempfile, unicodedata
from urllib.parse import urlsplit

import mapbox_vector_tile
import pyarrow as pa
import pyarrow.parquet as pq
from pmtiles.reader import MmapSource, all_tiles
from shapely import STRtree, make_valid, union_all
from shapely.geometry import Point, shape

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "web", "data")
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "raw", "overture")
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "build", "wineries.json.gz")
TILES = os.path.join(DATA, "wineries.pmtiles")
KM = 15          # an atlas place further away than this is not named

WINE = re.compile(r"\bwin(e|es|ery|eries|egrowers?|emakers?)\b|vineyard|winery|winer[iy]|\bcellars?\b|\bvi[nñ](o|os|a|as|i|ho|hos|edo|edos|hedo|hedos|icola|icolas|iteri|yards?)?\b|viticult|vitivinic|vinicol|vigne|vigno|\bvitic"
                  r"|wein|winzer|kellerei|kelterei|\bcantin[ae]\b|\btenut[ae]\b|\bpodere\b|\bfattoria\b|\bdomaine\b|\bdomaene\b|\bdomane\b|\bchateau\b|\bclos\b|\bcaveau\b|\bquinta\b|\bherdade\b|\badega\b|boraszat|\bpince"
                  r"|vinar|vinohrad|vinarij|vinska|vinarstvo|klet\b|wijn|κτημα|οινοπ|οινο|вин|ღვინ|მარან|ワイナリー|ワイン|葡萄|酒庄|酒莊|와이너리|\bchampagne\b|estates?\b.*\bwine", re.I)
BODEGA = re.compile(r"\bbodegas?\b", re.I)
OTHER = re.compile(r"\b(bar|bistro|restaurant[e]?|ristorante|pizz|cafe|hotel|shop|store|market|liquors?|enoteca|wine ?bar|tours?|festival|association|trail|brewery|brewing|distiller|cider|mead|warehouse|logisti|supermerc|distribu|import|events?|club|museum|school|academy|lounge|grill|deli)", re.I)
GENERIC = {"domaine", "domaines", "chateau", "winery", "wineries", "wine", "wines", "vineyard", "vineyards", "cellar", "cellars", "estate", "estates", "bodega", "bodegas", "vina", "vinas", "vinos", "weingut", "cantina", "cantine",
           "tenuta", "tenute", "azienda", "agricola", "vitivinicola", "vini", "societa", "soc", "agr", "earl", "scea", "sca", "gaec", "sarl", "sas", "srl", "sa", "ss", "llc", "inc", "ltd", "gmbh", "ag", "co", "and", "the", "di", "de", "du",
           "des", "la", "le", "les", "el", "los", "las", "et", "fils", "y", "e", "quinta", "adega", "herdade", "family", "champagne", "maison", "vignoble", "vignobles", "vins", "vin", "weinbau", "winzer", "winzerhof", "tasting", "room"}
MAIL_HOSTS = {"facebook.com", "instagram.com", "linktr.ee", "google.com", "sites.google.com", "business.site", "wixsite.com", "twitter.com", "x.com", "youtube.com", "tripadvisor.com", "vivino.com", "wordpress.com", "blogspot.com", "goo.gl", "bit.ly",
              "lnk.bio", "airbnb.com", "booking.com", "yelp.com", "linkedin.com", "tiktok.com", "wa.me", "whatsapp.com"}


def plain(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(c)).lower()


def key(s):
    w = re.findall(r"\w+", plain(s))
    k = [x for x in w if x not in GENERIC]
    return " ".join(k or w)


def domain(u):
    if not u:
        return ""
    h = (urlsplit(u if "://" in u else "http://" + u).hostname or "").lower()
    h = h[4:] if h.startswith("www.") else h
    return "" if any(h == m or h.endswith("." + m) for m in MAIL_HOSTS) else h


def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.32 * math.cos(math.radians((a[1] + b[1]) / 2)), (a[1] - b[1]) * 110.57)


def clean(s, n):
    s = re.sub(r"[\x00-\x1f\x7f]+", " ", str(s or "")).strip()
    return s[:n] or None


def title(s):
    s = clean(s, 400)
    return (s.strip(" '\"`´“”„«»‘’*.,;:-_").strip() or None) and re.sub(r"\s+", " ", re.sub(r"^[\s'\"`´“”„«»‘’*.,;:_-]+|[\s\"“”„«»*,;:_-]+$", "", s))[:200] if s else None


def tiles(name, layer, z):
    """(properties, geometry in degrees) of a layer at one zoom"""
    with open(os.path.join(DATA, name), "rb") as f:
        for (tz, x, y), d in all_tiles(MmapSource(f)):
            if tz != z:
                continue
            d = gzip.decompress(d) if d[:2] == b"\x1f\x8b" else d
            lay = mapbox_vector_tile.decode(d, default_options={"y_coord_down": True}).get(layer)
            if not lay:
                continue
            e, n = lay["extent"], 2 ** z

            def ll(p):
                return (360 * (x + p[0] / e) / n - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + p[1] / e) / n)))))

            def conv(c):
                return ll(c) if isinstance(c[0], (int, float)) else [conv(q) for q in c]
            for ft in lay["features"]:
                yield ft["properties"], {"type": ft["geometry"]["type"], "coordinates": conv(ft["geometry"]["coordinates"])}


def places():
    idx = {r[1]: r for r in json.load(open(os.path.join(DATA, "search.json"), encoding="utf-8"))}
    parts = collections.defaultdict(list)
    for p, g in tiles("overview.pmtiles", "appellations", 9):
        if p.get("id") in idx:
            g = shape(g)
            parts[p["id"]].append(g if g.is_valid else make_valid(g))
    ids = list(parts)
    geo = [union_all(parts[i]) for i in ids]
    print("places with an outline", len(ids))
    return idx, ids, geo, STRtree(geo)


def main():
    idx, ids, geo, tree = places()

    def place_of(cc, lon, lat):
        """the smallest place around the point, else the nearest one within KM; and the names of all places around it"""
        pt = Point(lon, lat)
        inside, near = [], []
        r = KM / 111.0 / max(0.2, math.cos(math.radians(lat)))
        for i in tree.query(pt.buffer(r, quad_segs=2)):
            if idx[ids[i]][2] != cc:
                continue
            if geo[i].geom_type != "Point" and geo[i].covers(pt):
                inside.append((geo[i].area, ids[i]))
            elif not inside:
                q = geo[i].distance(pt)
                if q <= r:
                    from shapely.ops import nearest_points
                    c = nearest_points(geo[i], pt)[0]
                    d = km((c.x, c.y), (lon, lat))
                    if d <= KM:
                        near.append((round(d, 1), geo[i].area, ids[i]))
        if inside:
            ins = [i for _, i in sorted(inside)]
            return ins[0], idx[ins[0]][0], 0, "; ".join(dict.fromkeys(idx[i][0] for i in ins))[:400]
        if near:
            d, _, i = min(near)
            return i, idx[i][0], max(d, 0.1), None
        return None, None, None, None

    lw = collections.defaultdict(list)
    for n, cc, _, wines in json.load(open(os.path.join(DATA, "producers.json"), encoding="utf-8"))["p"]:
        lw[(cc, key(n))].append((wines, n))

    rows, drop = [], collections.Counter()
    for r in pa.concat_tables([pq.read_table(f) for f in sorted(glob.glob(os.path.join(RAW, "p*.parquet")))], promote_options="default").to_pylist():
        a = (r["addresses"] or [{}])[0] or {}
        cc, name = a.get("country"), title((r["names"] or {}).get("primary"))
        if (r["taxonomy"] or {}).get("primary") != "winery":
            drop["other category"] += 1
            continue
        if not name or not re.fullmatch("[A-Z]{2}", cc or ""):
            drop["no name or country"] += 1
            continue
        if r["operating_status"] and "closed" in r["operating_status"]:
            drop["closed"] += 1
            continue
        w = [x for x in r["websites"] or [] if re.match(r"https?://", x)]
        rows.append(dict(id="w" + r["id"].replace("-", "")[:12], name=name, cc=cc, region=clean(a.get("region"), 120), city=clean(a.get("locality"), 160), address=clean(a.get("freeform"), 300), postcode=clean(a.get("postcode"), 40),
                         lat=round(r["bbox"]["ymin"], 6), lon=round(r["bbox"]["xmin"], 6), web=next((x for x in w if domain(x)), None), email=clean((r["emails"] or [None])[0], 254), phone=clean((r["phones"] or [None])[0], 60),
                         social=(r["socials"] or [None])[0] or next((x for x in w if not domain(x)), None), conf=r["confidence"] or 0, src={"Overture"}))
    n_ov = len(rows)
    seen = set()
    for p, g in tiles("poi.pmtiles", "wineries", 14):
        if p["id"] in seen or g["type"] != "Point":
            continue
        seen.add(p["id"])
        rows.append(dict(id=p["id"].split("-osm-")[-1], name=title(p["name"]), cc=p["country"], region=None, city=None, address=None, postcode=None, lat=round(g["coordinates"][1], 6), lon=round(g["coordinates"][0], 6),
                         web=clean(p.get("web"), 300) if domain(p.get("web")) else None, email=None, phone=None, social=None, conf=1, src={"OpenStreetMap"}))
    print("Overture", n_ov, "OpenStreetMap", len(seen), dict(drop))

    # the same winery twice: the same name close by, or the same website close by. The best filled entry stays.
    rows.sort(key=lambda r: (-("OpenStreetMap" not in r["src"]), -r["conf"], -sum(bool(r[k]) for k in ("web", "email", "phone", "address")), r["id"]))
    by = collections.defaultdict(list)
    kept = []
    for r in rows:
        r["key"], r["dom"] = key(r["name"]), domain(r["web"])
        hit = None
        # a name of two words or more ("Markus Molitor") is the same house up to 15 km away, and up to 60 km with the same website
        for k, far in ((("n", r["cc"], r["key"]), 15 if " " in r["key"] else 4), (("d", r["cc"], r["dom"]), 4)):
            if not k[2]:
                continue
            hit = next((o for o in by[k] if km((o["lon"], o["lat"]), (r["lon"], r["lat"])) <= (60 if r["dom"] and r["dom"] == o["dom"] and r["key"] == o["key"] else far)), None)
            if hit:
                break
        if hit:
            hit["src"] |= r["src"]
            if r["src"] == {"Overture"}:   # OpenStreetMap (ODbL) stays a layer of its own: a match is noted, its content is not mixed in
                for k in ("web", "email", "phone", "address", "postcode", "city", "region", "social"):
                    hit[k] = hit[k] or r[k]
            continue
        kept.append(r)
        by[("n", r["cc"], r["key"])].append(r)
        by[("d", r["cc"], r["dom"])].append(r)
    print("after merging doubles", len(kept))

    out, gone = [], 0
    for r in kept:
        pid, pname, d, around = place_of(r["cc"], r["lon"], r["lat"])
        text = plain(r["name"]) + " " + re.sub(r"[.\-]", " ", r["dom"])
        wine, bodega, other = bool(WINE.search(text)), bool(BODEGA.search(text)), bool(OTHER.search(plain(r["name"])))
        l = max(lw.get((r["cc"], r["key"]), [(0, None)]), key=lambda x: x[0])
        if len(r["key"]) < 4 or (d is None and not wine and not bodega):
            l = (0, None)
        osm = "OpenStreetMap" in r["src"]
        # measured on 28 Dec 2026 against the share also known to OpenStreetMap or LWIN: with a wine word in the name the share is
        # the same from 0.45 to 0.9 (15 to 18%); without one it only gets as good (35%) above 0.9
        near = d is not None
        sure = osm or (bool(l[1]) and not other) or (not other and ((wine and r["conf"] >= (0.45 if near else 0.77)) or (bodega and near and r["conf"] >= 0.6)
                                                                    or (near and r["conf"] >= 0.9)))
        # "bodega" is also a warehouse or a corner shop, and the category is given by people: with nothing that speaks for wine, leave it out
        if not sure and ((not wine and d is None) or r["conf"] < 0.35 or (other and not wine)):
            gone += 1
            continue
        if l[1]:
            r["src"].add("LWIN")
        out.append([r["id"], r["name"], r["cc"], r["region"], r["city"], r["address"], r["postcode"], r["lat"], r["lon"], clean(r["web"], 300), r["email"] if r["email"] and re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]{2,}", r["email"]) else None,
                    r["phone"], clean(r["social"], 300), pid, pname, d, l[1], l[0] or None, ",".join(sorted(r["src"])), "sure" if sure else "check", around])
    out.sort(key=lambda r: (r[2], plain(r[1]), r[0]))
    print("left out: nothing speaks for a winery", gone)
    q = collections.Counter(r[19] for r in out)
    print("wineries", len(out), dict(q), "email", sum(bool(r[10]) for r in out), "website", sum(bool(r[9]) for r in out), "LWIN", sum(bool(r[16]) for r in out), "with a place", sum(bool(r[13]) for r in out))
    print(collections.Counter(r[2] for r in out).most_common(20))
    os.makedirs(os.path.dirname(OUT) or ".", exist_ok=True)
    with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
        json.dump({"format": "owa-wineries-1", "rows": out}, f, ensure_ascii=False, separators=(",", ":"))
    print(OUT, round(os.path.getsize(OUT) / 1e6, 1), "MB")
    # the dots of the public page (/wineries): name and position only, never a contact
    # Two layers, because OpenStreetMap is under ODbL: "wineries" from Overture, "osm" what only OpenStreetMap knows.
    with tempfile.TemporaryDirectory() as tmp:
        lay = []
        for name, own in (("wineries", False), ("osm", True)):
            path = os.path.join(tmp, name + ".geojsonl")
            with open(path, "w", encoding="utf-8") as f:
                for r in out:
                    if r[19] == "sure" and (not r[0].startswith("w") or "Overture" not in r[18]) == own:
                        f.write(json.dumps({"type": "Feature", "properties": {"id": r[0], "name": r[1]}, "geometry": {"type": "Point", "coordinates": [round(r[8], 5), round(r[7], 5)]}}, ensure_ascii=False) + "\n")
            lay += ["-L", name + ":" + path]
        subprocess.run([os.environ.get("TIPPECANOE", "tippecanoe"), "-q", "-f", "-o", TILES, "-Z0", "-z10", "-B6", "-r1.6", "--no-tile-size-limit", "--no-feature-limit", "-n", "Wineries",
                        "-A", "Overture Maps Foundation, OpenStreetMap contributors", *lay], check=True)
    print(TILES, round(os.path.getsize(TILES) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()

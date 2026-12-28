"""Napa and Sonoma in depth, the planted vines of California and the single vineyards named on American labels.

  - web/data/ca-vines.pmtiles   every vineyard field of California (67,879 fields, 2023), zoom 7 to 13
  - vine_area_ha                planted vines of each Californian AVA, measured on those fields
  - label_vineyards             single vineyards named on the labels by two producers or more, from the LWIN list
  - rules                       what the names on a Napa or Sonoma label mean, in plain words
  - tree.json                   the group "Napa and Sonoma" under California, the root of the Deep Region (index.src.html)

Runs on top of the published web/data, after us_precise.py and us_notes.py. Safe to rerun.

Raw: raw/us/ca_dwr_vineyards_2023.geojsonl, one field per line {id, acres}: the features with MAIN_CROP 'V' of
     i15_Crop_Mapping_2023 (California Department of Water Resources and Land IQ, final edition), read from the public
     map service of the state, ArcGIS item d94e891e00364e49a2ed9e9e2e27837d, 2,000 a page.
     It counts every vineyard, so the San Joaquin Valley includes table and raisin grapes.
Needs tippecanoe on PATH.
"""
import collections
import json
import os
import re
import unicodedata

import shapely
from shapely.geometry import shape
from shapely.strtree import STRtree

import register_updates as ru
from build_tiles import tippecanoe
from common import RAW, ROOT
from us_precise import LIST, load_outlines, metric, polygons

FIELDS = os.path.join(RAW, "us", "ca_dwr_vineyards_2023.geojsonl")
DATA = os.path.join(ROOT, "web", "data")
ROOTKEY = "g:US/CA/napa-and-sonoma"
AC = 0.40468564
SRC = "California DWR, 2023"
NOTE = "Measured on the vineyard fields of the state's land use map. Very small vineyards can be missing."
NOTE_CV = "Measured on the vineyard fields of the state's land use map, which also counts table and raisin grapes. Very small vineyards can be missing."
VALLEY = {"Fresno", "Madera", "Merced", "Kern", "Tulare", "Kings", "Stanislaus", "San Joaquin"}
KIDS = ["napa_valley", "northern_sonoma", "sonoma_coast", "sonoma_valley", "petaluma_gap", "rockpile", "pine_mountain_cloverdale_peak", "fountaingrove_district"]
# the wide and best known AVAs stay open to everyone in the Deep Region; the others count as previews
OPEN = {"napa_valley", "northern_sonoma", "sonoma_coast", "sonoma_valley", "russian_river_valley", "alexander_valley", "dry_creek_valley", "los_carneros",
        "oakville", "rutherford", "stags_leap_district", "howell_mountain"}
FED = [["The name of an AVA", "At least 85% of the grapes come from inside it (27 CFR 4.25)."],
       ["A grape name", "At least 75% of the wine is that grape (27 CFR 4.23)."],
       ["A vintage", "At least 95% of the grapes are from that year when the label names an AVA (27 CFR 4.27)."]]
NAPA = ["Napa Valley on the label", "A wine that names a smaller AVA inside Napa County must also say Napa Valley (California Business and Professions Code, section 25240)."]
SONOMA = ["Sonoma County on the label", "A wine that names an AVA lying entirely inside Sonoma County must also say Sonoma County (California Business and Professions Code, section 25242)."]

# ---- single vineyards on the labels
GR = ("Cabernet Sauvignon|Cabernet Franc|Cabernet|Merlot|Pinot Noir|Pinot Gris|Pinot Meunier|Pinot|Chardonnay|Syrah|Zinfandel|Sauvignon Blanc|Riesling|Viognier|"
      "Grenache|Malbec|Petite Sirah|Rose|Rosé|Red Wine|White Wine|Blanc de Blancs|Blanc de Noirs|Brut|Reserve|Old Vines?|Estate|Proprietary|Blend|Chenin Blanc|"
      "Sangiovese|Tempranillo|Barbera|Mourvedre|Carignane|Gewurztraminer|Clone \\d+|Single Vineyard")
STOP = set("""estate|home|the|east|west|north|south|three|old|hillside|hill|mountain|river|creek|family|heritage|historic|single|our|upper|lower|big|selected|sonoma|napa|
napa valley|oakville|rutherford|howell mountain|russian river|dry creek|valley|winery|founders|reserve|two|proprietary|bench|stone|creekside|riverside|original|lot|ridge|rock|
terrace|terraces|block|knoll|estates|mountain estate|organic|dry farmed|coastal|selection|red|white|beckstoffer|yamhill|discovery|chehalem mountain|ribbon ridge|
blue mountain|spring mountain|red mountain|gold coast""".replace("\n", "").split("|"))
SAME = {"heintz": "charlesheintz", "connorlee": "connerlee"}
fold = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower().strip()


def named(wine):
    out = []
    for m in re.finditer(r"([^,()\"]*?)\s+(?:Vineyards?|Vyds?)\b", wine):
        s = m.group(1).strip(" -'")
        s = re.sub(r"^(?:(?:%s)\s+)+" % GR, "", s).strip(" -'")
        s = re.sub(r"\s+(?:%s)$" % GR, "", s).strip()
        if fold(s) in STOP or len(s) < 3 or re.search(r"\d", s) or re.fullmatch(GR, s):
            continue
        out.append(s)
    return out


def label_vineyards():
    w = json.load(open(os.path.join(DATA, "wines.json"), encoding="utf-8"))["w"]
    places = json.load(open(os.path.join(DATA, "producers.json"), encoding="utf-8"))["places"]
    who, spell = collections.defaultdict(set), collections.defaultdict(collections.Counter)
    for r in w:
        if r[2] < 0 or not places[r[2]].startswith("us-ava"):
            continue
        for s in named(r[0]):
            k = re.sub(r"[^a-z0-9]", "", fold(s))
            k = SAME.get(k, k)
            who[(places[r[2]], k)].add(r[1])
            spell[k][s] += 1
    out = collections.defaultdict(list)
    for (p, k), v in who.items():
        if len(v) >= 2:
            out[p].append([spell[k].most_common(1)[0][0], len(v)])
    return {p: sorted(v, key=lambda x: (-x[1], x[0]))[:24] for p, v in out.items()}


def main():
    det, rows, tree, man = ru.load("details-us.json"), ru.load("search.json"), ru.load("tree.json"), ru.load("manifest.json")
    have = {r[1]: r for r in rows}

    # ---- the fields as tiles
    out = os.path.join(DATA, "ca-vines.pmtiles")
    tippecanoe(out, [("vineyards", FIELDS)], 7, 13, ["-X"])

    # ---- planted vines of every Californian AVA
    fields = [json.loads(x) for x in open(FIELDS, encoding="utf-8")]
    geo = load_outlines()
    by_name = {have[k][0]: k for k in det}
    for ft in json.load(open(os.path.join(RAW, "us", "ttb_new_avas.geojson"), encoding="utf-8"))["features"]:
        geo.setdefault(by_name[ft["properties"]["Name"].strip()], polygons(shape(ft["geometry"])))
    for c in json.load(open(LIST, encoding="utf-8"))["excluded"]:
        geo[c["from"]] = polygons(geo[c["from"]].difference(geo[c["id"]]))
    gs = [metric(shape(f["geometry"])) for f in fields]
    gs = [g if g.is_valid else shapely.make_valid(g) for g in gs]
    idx, n = STRtree(gs), 0
    b = [180, 90, -180, -90]
    for f in fields:
        x0, y0, x1, y1 = shape(f["geometry"]).bounds
        b = [min(b[0], x0), min(b[1], y0), max(b[2], x1), max(b[3], y1)]
    for k, g in geo.items():
        d = det[k]
        if d["states"] != ["CA"]:
            continue
        m = metric(g)
        shapely.prepare(m)
        ha, cnt = 0, 0
        for i in idx.query(m, predicate="intersects"):
            part = 1.0 if m.contains(gs[i]) else gs[i].intersection(m).area / gs[i].area
            ha += fields[i]["properties"]["acres"] * AC * part
            cnt += part > 0.5
        for f in ("vine_area_ha", "vine_area_src", "vine_area_note", "vine_fields"):
            d.pop(f, None)
        if ha >= 1 and cnt:
            d["vine_area_ha"] = round(ha, 1) if ha < 100 else round(ha)
            d["vine_area_src"], d["vine_fields"] = SRC, int(cnt)
            d["vine_area_note"] = NOTE_CV if set(d["counties"]) & VALLEY else NOTE
            n += 1
    print(f"  planted vines measured for {n} AVAs; Napa Valley {det['us-ava-napa_valley']['vine_area_ha']:,} ha")

    # ---- single vineyards
    lv = label_vineyards()
    for k, d in det.items():
        d.pop("label_vineyards", None)
        if k in lv:
            d["label_vineyards"] = lv[k]
    print(f"  single vineyards on the labels: {sum(1 for k in det if k in lv)} AVAs, {len({n for k in lv for n, _ in lv[k]})} names")

    # ---- the Deep Region
    nodes = tree["nodes"]
    kids = ["us-ava-" + k for k in KIDS]
    seen, stack = set(), list(kids)
    while stack:
        x = stack.pop()
        if x not in seen:
            seen.add(x)
            stack += [c for c in nodes.get(x, [0, 0, 0, []])[3]]
    box = shapely.union_all([geo[k].envelope for k in seen]).bounds
    # both groups list the same places; the path in the header stays California, North Coast, Napa Valley
    tree.setdefault("main", {})
    for k in kids:
        if "g:US/CA" != k:
            tree["main"][k] = "us-ava-north_coast"
    nodes[ROOTKEY] = ["Napa and Sonoma", "subregion", [round(v, 4) for v in box], kids, len(seen)]
    ca = nodes["g:US/CA"][3]
    if ROOTKEY not in ca:
        ca.insert(0, ROOTKEY)
    for k in seen:
        d = det[k]
        d["deep_open"] = k[7:] in OPEN
        if not d["deep_open"]:
            del d["deep_open"]
        inn = d["counties"] == ["Napa"]
        d["rules"] = ([NAPA] if inn and k != "us-ava-napa_valley" else [SONOMA] if d["counties"] == ["Sonoma"] else []) + FED
    print(f"  Napa and Sonoma: {len(seen)} AVAs")

    more = [f for f in man.get("more", []) if f["file"] != "ca-vines.pmtiles"]
    man["more"] = more + [{"file": "ca-vines.pmtiles", "minzoom": 7, "maxzoom": 13, "bounds": [round(v, 4) for v in b], "label": "California"}]
    with open(os.path.join(DATA, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1)
    ru.save("details-us.json", det)
    ru.save("tree.json", tree)


if __name__ == "__main__":
    main()

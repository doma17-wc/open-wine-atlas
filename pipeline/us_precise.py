"""United States in depth: the AVA outlines at full precision, and what lies inside what.

The overview draws every outline of the world simplified to about 80 m, and until December 2026 the AVAs had nothing
finer: close up the line of Oakville or Stags Leap District ran up to 80 m beside the legal boundary. This script
  1. builds web/data/us-ava.pmtiles, zoom 10 to 12, from the full digitised boundaries (one tile unit is about 2 m or
     less; the boundaries themselves are drawn on USGS 1:24,000 maps). The map uses it from zoom 10.5, see addUsAva().
  2. cuts out what the law cuts out: Santa Cruz Mountains is excluded from San Francisco Bay (27 CFR 9.157) and from
     Central Coast (27 CFR 9.75), but the digitised outlines cover it.
  3. puts the AVAs that only overlap a larger one where they belong. UC Davis lists under "within" every AVA that touches
     the place; pipeline/lists/us_hierarchy.json says which of these are partial. The share is measured on the outlines
     and shown on the sheet ("Partly in": Napa Valley 40%).

Runs on top of the published web/data, like it_deep.py:
  web/data/us-ava.pmtiles, manifest.json ("more": older versions of the apps read only "files"), details-us.json,
  search.json, tree.json, overview.pmtiles, overview-lo.pmtiles

Raw: raw/ava/avas/*.geojson      github.com/UCDavisLibrary/ava, CC0 1.0
     raw/us/ttb_new_avas.geojson TTB AVA layer (AVAs_Production), public domain; optional, the AVAs newer than UC Davis
Needs tippecanoe on PATH.
"""
import glob
import json
import os

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import mapping, shape

import register_updates as ru
from build_index import ORDER
from build_tree import rank_key
from common import BUILD, RAW, ROOT, round_geom
from build_tiles import tippecanoe, write_geojsonl

LIST = os.path.join(ROOT, "pipeline", "lists", "us_hierarchy.json")
WEB = ru.WEB
_T = Transformer.from_crs(4326, 5070, always_xy=True)  # NAD83 / Conus Albers, equal area


def metric(g):
    return shapely.transform(g, lambda a: np.column_stack(_T.transform(a[:, 0], a[:, 1])))


def polygons(g):
    g = shapely.make_valid(g)
    ps = [p for p in getattr(g, "geoms", [g]) if p.geom_type in ("Polygon", "MultiPolygon")]
    return shapely.union_all(ps)


def load_outlines():
    out = {}
    for f in sorted(glob.glob(os.path.join(RAW, "ava", "avas", "*.geojson"))):
        for ft in json.load(open(f, encoding="utf-8"))["features"]:
            p = ft["properties"]
            if p.get("removed") not in (None, "None", "") or p.get("valid_end") not in (None, "None", "") or not ft["geometry"]:
                continue
            out["us-ava-" + p["ava_id"]] = polygons(shape(ft["geometry"]))
    return out


def main():
    spec = json.load(open(LIST, encoding="utf-8"))
    rows, tree, det, man = ru.load("search.json"), ru.load("tree.json"), ru.load("details-us.json"), ru.load("manifest.json")
    have, nodes = {r[1]: r for r in rows}, tree["nodes"]
    geo = load_outlines()
    ttb, newer = os.path.join(RAW, "us", "ttb_new_avas.geojson"), set()
    if os.path.exists(ttb):
        by_name = {have[k][0]: k for k in det}
        for ft in json.load(open(ttb, encoding="utf-8"))["features"]:
            k = by_name[ft["properties"]["Name"].strip()]
            if k not in geo:
                geo[k] = polygons(shape(ft["geometry"]))
                newer.add(k)
    assert set(geo) <= set(det), set(geo) - set(det)
    print(f"  outlines at full precision: {len(geo)} of {len(det)}; not found: {sorted(set(det) - set(geo))}")

    # ---- what the law cuts out
    redrawn = []
    for c in spec["excluded"]:
        g = polygons(geo[c["from"]].difference(geo[c["id"]]))
        before, geo[c["from"]] = metric(geo[c["from"]]).area / 1e4, g
        det[c["from"]]["area_ha"] = round(metric(g).area / 1e4)
        det[c["from"]]["excluded"] = [have[c["id"]][0]]
        redrawn.append(c["from"])
        print(f"  {have[c['from']][0]}: {round(before):,} -> {det[c['from']]['area_ha']:,} ha without {have[c['id']][0]}")

    # ---- inside or only partly inside
    m = {k: metric(g) for k, g in geo.items()}

    def share(a, b):
        return m[a].intersection(m[b]).area / m[a].area
    named = {}
    for k, d in det.items():
        for n in (have[k][0], have[k][7], d["official_name"].replace(" viticultural area", "")):
            if n:
                named[n] = k
    for c in spec["partly"]:
        k, d = c["id"], det[c["id"]]
        part = []
        for p in c["in"]:
            s = share(k, p)
            assert 0.01 < s < 0.95, (k, p, s)
            part.append([have[p][0], max(1, round(s * 100))])
        d["partly_in"] = sorted(part, key=lambda x: -x[1])
        d["within"] = [w for w in d.get("within", []) if named.get(w) not in c["in"] and w in named]
    for c in spec["inside"]:
        s = share(c["id"], c["in"])
        assert s > 0.95, (c, s)
        w = det[c["id"]].setdefault("within", [])
        if have[c["in"]][0] not in w:
            w.insert(0, have[c["in"]][0])
    contains = {}
    for k, d in det.items():
        for w in d.get("within", []):
            if w in named:
                contains.setdefault(named[w], []).append(have[k][0])
    for k, d in det.items():
        if k in contains:
            d["contains"] = sorted(set(contains[k]))
        else:
            d.pop("contains", None)

    # ---- the place in the tree and the parent of the search row
    props = {}
    for c in spec["parent"]:
        pid, ups = c["id"], c["under"]
        for k in list(nodes):
            if pid in nodes[k][3]:
                nodes[k][3].remove(pid)
                if not nodes[k][3] and nodes[k][1] == "place":
                    del nodes[k]
        for p in ups:
            nodes.setdefault(p, [None, "place", None, [], 0])
            kids = nodes[p][3] + [pid]
            nodes[p][3] = sorted((x for x in kids if not x.startswith("g:")), key=lambda x: rank_key(have[x])) + \
                [x for x in kids if x.startswith("g:")]
        have[pid][5] = have[ups[0]][0]
        props[pid] = {"parent": have[ups[0]][0]}

    def under(k, acc):
        for x in nodes.get(k, [0, 0, 0, []])[3]:
            if not x.startswith("g:"):
                if x in acc:
                    continue
                acc.add(x)
            under(x, acc)
        return acc
    for k, n in nodes.items():
        n[4] = len(under(k, set()))

    # ---- tiles
    layers = {"appellations": [], "crus": []}  # nested AVAs in "crus", as the map expects sub-zones (featureRefs)
    for k, g in sorted(geo.items()):
        r = have[k]
        p = {"id": k, "name": r[0], "country": "US", "level": r[3], "rank": "", "parent": r[5], "src": "regup" if k in newer else "ava"}
        layers["appellations" if r[3] == "appellation" else "crus"].append(
            {"type": "Feature", "properties": p, "geometry": mapping(round_geom(g, 6))})
    tmp = os.path.join(BUILD, "tiles")
    os.makedirs(tmp, exist_ok=True)
    for name, feats in layers.items():
        write_geojsonl(os.path.join(tmp, f"us-{name}.geojsonl"), feats)
    out = os.path.join(WEB, "us-ava.pmtiles")
    tippecanoe(out, [(n, os.path.join(tmp, f"us-{n}.geojsonl")) for n in layers], 10, 12,
               ["--no-tiny-polygon-reduction", "--simplification-at-maximum-zoom=1"])
    man["more"] = [f for f in man.get("more", []) if f["file"] != "us-ava.pmtiles"] + [
        {"file": "us-ava.pmtiles", "minzoom": 10, "maxzoom": 12, "label": "United States",
         "bounds": [round(x, 4) for x in shapely.union_all([g.envelope for g in geo.values()]).bounds]}]

    rows.sort(key=lambda r: (ORDER.get(r[3], 4), r[0]))
    ru.save("search.json", rows)
    ru.save("tree.json", tree)
    ru.save("details-us.json", det)
    with open(os.path.join(WEB, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1)

    ov = [os.path.join(WEB, n) for n in ("overview.pmtiles", "overview-lo.pmtiles")]
    for path in ov:
        ru.patch_tiles(path, props, {})
    again = []
    for k in sorted(set(redrawn)):
        r = have[k]
        again.append({"type": "Feature", "geometry": mapping(geo[k].simplify(0.0008, preserve_topology=True)),
                      "properties": {"id": k, "name": r[0], "country": "US", "level": r[3], "rank": "", "parent": r[5], "src": "ava"}})
    ru.merge(again, ov[0], low=False)
    ru.merge(again, ov[1], low=True)


if __name__ == "__main__":
    main()

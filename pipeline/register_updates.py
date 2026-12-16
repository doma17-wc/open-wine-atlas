"""Denominations registered, renamed, upgraded or moved since the base data was compiled.

The EU inventory behind Italy and Spain dates from 2022, the AVA boundaries of UC Davis from November 2024 and the INAO
parcels from August 2026. pipeline/lists/register_updates.json holds what changed after that, each entry with its legal
text. This script writes it into the published web/data, like it_deep.py and champagne.py:

  new      places the base data does not have: outline, sheet, search row, place in the tree
  redraw   places whose area grew or shrank: drawn again from the communes of the present specification
  change   a new name, rank, level or parent, and new facts. Map tiles keep their geometry, only the properties change

Outlines: Italy and Spain by commune, as the specification names them (whole communes, also where it takes only a part
or a single estate; the sheet says so). United States: the boundary the TTB itself publishes for its AVA Map Explorer.

Raw (not committed):
  raw/it/limits_IT_municipalities.geojson      github.com/openpolis/geojson-italy, ISTAT boundaries, CC BY 4.0
  raw/es/geoBoundaries-ESP-ADM3.geojson        geoBoundaries gbOpen ESP ADM3, IGN boundaries, CC BY 4.0
  raw/us/ttb_ava_2026-12.geojson               TTB AVA layer (AVAs_Production), US government work, public domain
  raw/geonames, raw/ne                         see context.py

Run on a clean web/data:  python pipeline/register_updates.py
then  python pipeline/context.py --missing && python pipeline/terrain_stats.py --ids-from pipeline/lists/register_updates.json
      && python pipeline/records.py && python pipeline/study_build.py && python web/build_web.py
"""
import gzip
import json
import math
import os
import shutil
import sys

import mapbox_vector_tile as mvt
import numpy as np
import shapely
from mapbox_vector_tile.Mapbox import vector_tile_pb2 as pb
from pmtiles.reader import MmapSource, Reader, all_tiles
from pmtiles.tile import zxy_to_tileid
from pmtiles.writer import Writer
from shapely.geometry import mapping, shape

import merge_overview as mo
from build_index import ORDER
from build_tree import rank_key
from common import BUILD, RAW, ROOT, norm

WEB = os.path.join(ROOT, "web", "data")
LIST = os.path.join(ROOT, "pipeline", "lists", "register_updates.json")
IT_SRC = {"name": "ISTAT municipal boundaries (via openpolis/geojson-italy)", "licence": "CC BY 4.0", "source": "github.com/openpolis/geojson-italy"}
ES_SRC = {"name": "IGN municipal boundaries (via geoBoundaries ESP ADM3)", "licence": "CC BY 4.0", "source": "www.geoboundaries.org"}
US_SRC = {"name": "TTB, AVA Map Explorer", "licence": "public domain", "source": "www.ttb.gov/ava"}


def load(name):
    return json.load(open(os.path.join(WEB, name), encoding="utf-8"))


def save(name, data):
    with open(os.path.join(WEB, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------- outlines
class Communes:
    def __init__(self, path, field):
        self.geo = {}
        for ft in json.load(open(os.path.join(RAW, path), encoding="utf-8"))["features"]:
            if ft["geometry"]:
                self.geo.setdefault(norm(ft["properties"][field]), []).append(shape(ft["geometry"]))

    def union(self, names):
        out = []
        for n in names:
            g = self.geo.get(norm(n))
            assert g, f"commune not found: {n}"
            assert len(g) == 1, f"more than one commune called {n}"
            out.append(shapely.make_valid(g[0]))
        return shapely.make_valid(shapely.union_all(out)).buffer(0.0003).buffer(-0.0003)


def extent_km(g):
    w, s, e, n = g.bounds
    return [round((n - s) * 110.57, 2), round((e - w) * 111.32 * math.cos(math.radians((s + n) / 2)), 2)]


def bbox(g):
    return [round(x, 4) for x in g.bounds]


# ---------------------------------------------------------------- tiles
def read_tiles(path):
    f = open(path, "rb")
    r = Reader(MmapSource(f))
    return f, r.header(), r.metadata(), {k: v for k, v in all_tiles(r.get_bytes)}


def write_tiles(path, header, meta, tiles):
    tmp = path + ".new"
    with open(tmp, "wb") as out:
        w = Writer(out)
        for k in sorted(tiles, key=lambda k: zxy_to_tileid(*k)):
            w.write_tile(zxy_to_tileid(*k), tiles[k])
        drop = ("root_offset", "root_length", "metadata_offset", "metadata_length", "leaf_directory_offset", "leaf_directory_length",
                "tile_data_offset", "tile_data_length", "addressed_tiles_count", "tile_entries_count", "tile_contents_count", "clustered")
        w.finalize({k: v for k, v in header.items() if k not in drop}, meta)
    shutil.move(tmp, path)


def value_index(layer, val):
    for i, v in enumerate(layer.values):
        if v.HasField("string_value") and v.string_value == val:
            return i
    layer.values.add().string_value = val
    return len(layer.values) - 1


def key_index(layer, key):
    for i, k in enumerate(layer.keys):
        if k == key:
            return i
    layer.keys.append(key)
    return len(layer.keys) - 1


def patch_tiles(path, props, move):
    """Change properties of places inside the tiles; the geometry stays byte for byte. props: {id: {property: text}},
    move: {id: (from layer, to layer)}."""
    f, header, meta, tiles = read_tiles(path)
    ids = {i: i.encode() for i in props}
    changed, seen = 0, set()
    for k, data in list(tiles.items()):
        raw = gzip.decompress(data)
        hit = [i for i, b in ids.items() if b in raw]
        if not hit:
            continue
        t = pb.tile()
        t.ParseFromString(raw)
        by_name = {la.name: la for la in t.layers}
        done = False
        for la in list(t.layers):
            if "id" not in la.keys:
                continue
            ki = list(la.keys).index("id")
            want = {i: None for i in hit}
            vals = {vi: v.string_value for vi, v in enumerate(la.values) if v.string_value in want}
            if not vals:
                continue
            gone = []
            for n, ft in enumerate(la.features):
                tags = dict(zip(ft.tags[::2], ft.tags[1::2]))
                pid = vals.get(tags.get(ki))
                if not pid:
                    continue
                for p, v in props[pid].items():
                    if p == "short" and "short" not in la.keys:
                        continue
                    tags[key_index(la, p)] = value_index(la, v)
                del ft.tags[:]
                for a, b in tags.items():
                    ft.tags.extend((a, b))
                done = True
                seen.add(pid)
                to = move.get(pid)
                if to and la.name == to[0]:
                    gone.append((n, ft, tags))
            for n, ft, tags in gone:
                dst = by_name.get(move[vals[tags[ki]]][1])
                if dst is None:
                    dst = t.layers.add(name=move[vals[tags[ki]]][1], version=la.version, extent=la.extent)
                    by_name[dst.name] = dst
                assert dst.extent == la.extent
                nf = dst.features.add(type=ft.type)
                nf.geometry.extend(ft.geometry)
                for a, b in tags.items():
                    nf.tags.extend((key_index(dst, la.keys[a]), value_index(dst, la.values[b].string_value)))
            for n, _, _ in reversed(gone):
                del la.features[n]
            if not la.features:
                t.layers.remove(la)
        if done:
            tiles[k] = gzip.compress(t.SerializeToString(), compresslevel=9, mtime=0)
            changed += 1
    if changed:
        write_tiles(path, header, meta, tiles)
        print(f"  {os.path.basename(path)}: {changed} tiles, {len(seen)} places changed")
    f.close()
    return seen


def outline_from_tiles(path, pid, layer, zoom):
    """The outline of a place put together again from the tiles of one zoom level (lon/lat)."""
    f, _, _, tiles = read_tiles(path)
    parts = []
    for (z, x, y), data in tiles.items():
        if z != zoom or pid.encode() not in gzip.decompress(data):
            continue
        la = mvt.decode(gzip.decompress(data), default_options={"y_coord_down": True}).get(layer)
        n = 2 ** z

        def back(xy):
            lon = (xy[:, 0] / la["extent"] + x) / n * 360 - 180
            lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (xy[:, 1] / la["extent"] + y) / n))))
            return np.column_stack((lon, lat))
        for ft in la["features"] if la else []:
            if ft["properties"]["id"] == pid:
                parts.append(shapely.make_valid(shapely.transform(shape(ft["geometry"]), back)))
    f.close()
    assert parts, pid
    return shapely.union_all(parts)


def merge(feats, path, low):
    """Add or replace places in an overview archive (merge_overview.py), large ones from the first zoom level on."""
    tmp = os.path.join(BUILD, "register_updates.geojsonl")
    with open(tmp, "w", encoding="utf-8") as f:
        for ft in feats:
            f.write(json.dumps(ft, ensure_ascii=False, separators=(",", ":")) + "\n")
    mo.OV, argv = path, sys.argv
    mo.OUTLINE_MINZOOM = {"region": 0, "appellation": 0 if low else 2, "subzone": 0 if low else 7, "vineyard": 8}
    sys.argv = ["merge_overview.py", tmp]
    mo.main()
    sys.argv = argv


# ---------------------------------------------------------------- main
def main():
    spec = json.load(open(LIST, encoding="utf-8"))
    rows = load("search.json")
    tree = load("tree.json")
    nodes = tree["nodes"]
    have = {r[1]: r for r in rows}
    assert not any(n["id"] in have for n in spec["new"]), "already applied: start from a clean web/data"
    det = {cc: load(f"details-{cc}.json") for cc in ("it", "es", "us", "fr")}
    it, es = Communes("it/limits_IT_municipalities.geojson", "name"), Communes("es/geoBoundaries-ESP-ADM3.geojson", "shapeName")
    ttb = {ft["properties"]["Name"].strip(): shapely.make_valid(shape(ft["geometry"]))
           for ft in json.load(open(os.path.join(RAW, "us", "ttb_ava_2026-12.geojson"), encoding="utf-8"))["features"]}

    def facts(d, g, key):
        c = mo.label_point(g)
        d["lat"], d["lon"], d["extent_km"] = round(c.y, 5), round(c.x, 5), extent_km(g)
        d.setdefault(key, round(mo.area_ha(g))) if key == "area_ha" else d.update({key: round(mo.area_ha(g))})

    feats = []
    for n in spec["new"]:
        d = dict(n["details"])
        if "communes" in n:
            g, d["communes"], d["outline_source"] = it.union(n["communes"]), sorted(n["communes"]), IT_SRC
        elif "municipalities" in n:
            g, d["communes"], d["outline_source"] = es.union(n["municipalities"]), sorted(n["municipalities"]), ES_SRC
        else:
            g, d["outline_source"] = ttb[n["ttb"]], US_SRC
        facts(d, g, "area_ha" if n["country"] == "US" else "outline_area_ha")
        det[n["country"].lower()][n["id"]] = d
        ol = d.get("outline_quality", "")
        p = {"id": n["id"], "name": n["name"], "country": n["country"], "level": n["level"], "rank": n["rank"], "parent": n["parent"],
             "src": "ava" if n["country"] == "US" else "eupdo"}
        feats.append({"type": "Feature", "properties": {**p, **({"ol": ol} if ol else {})}, "geometry": mapping(g)})
        have[n["id"]] = [n["name"], n["id"], n["country"], n["level"], n["rank"], n["parent"], bbox(g), n.get("alt", "")]
        rows.append(have[n["id"]])

    # new names, ranks, levels, parents, facts
    props, move = {}, {}
    for c in spec["change"]:
        r, d = have[c["id"]], det[c["id"][:2]][c["id"]]
        for i, k in ((0, "name"), (3, "level"), (4, "rank"), (5, "parent"), (7, "alt")):
            if k in c:
                r[i] = c[k]
        for k in c.get("drop", []):
            d.pop(k, None)
        d.update(c.get("details", {}))
        if "wines" in c:
            d["wines"] = c["wines"]
        ch = {k: c[k] for k in ("name", "level", "rank", "parent") if k in c}
        if "name" in c:
            ch["short"] = c["name"]
        if ch:
            props[c["id"]] = ch
        if "tile_layer" in c:
            move[c["id"]] = c["tile_layer"]
    for c in spec["redraw"]:
        r, d = have[c["id"]], det[c["id"][:2]][c["id"]]
        g = it.union(c["communes"])
        d["communes"], d["outline_source"] = sorted(c["communes"]), IT_SRC
        for k in ("near_town", "near_city", "sea_km", "rivers", "lakes", "lat_twins", "terrain", "bedrock"):
            d.pop(k, None)  # measured on the old outline
        facts(d, g, "outline_area_ha")
        r[6] = bbox(g)
        feats.append({"type": "Feature", "geometry": mapping(g),
                      "properties": {"id": r[1], "name": r[0], "country": r[2], "level": r[3], "rank": r[4], "parent": r[5], "src": "eupdo", "ol": "approx"}})
    # every Vino de Pago drawn on its municipality says so
    for r in rows:
        if r[2] == "ES" and r[4] == "pago":
            det["es"][r[1]].setdefault("outline", spec["pago_outline"])
            det["es"][r[1]].setdefault("outline_quality", "approx")
            if r[1] not in {n["id"] for n in spec["new"]}:
                props.setdefault(r[1], {})["ol"] = "approx"

    # ---- tree
    def unlink(pid):
        for k in list(nodes):
            if pid in nodes[k][3]:
                nodes[k][3].remove(pid)
                if not nodes[k][3] and nodes[k][1] == "place":
                    del nodes[k]

    def link(pid, parents, after=None):
        for p in parents:
            if p not in nodes:
                assert p in have, p
                nodes[p] = [None, "place", None, [], 0]
            kids = nodes[p][3]
            if after:
                kids.insert(kids.index(after) + 1, pid)
                continue
            kids.append(pid)
            places = sorted((k for k in kids if not k.startswith("g:")), key=lambda k: rank_key(have[k]))
            nodes[p][3] = places + [k for k in kids if k.startswith("g:")]
    for n in spec["new"]:
        link(n["id"], n["under"])
    for c in spec["change"]:
        if "under" in c:
            unlink(c["id"])
            link(c["id"], c["under"], c.get("after"))
    for c in spec["change"]:  # a new rank or name can change the order
        for k, n in nodes.items():
            if c["id"] in n[3] and "under" not in c and not k.startswith("g:FR"):
                places = sorted((x for x in n[3] if not x.startswith("g:")), key=lambda x: rank_key(have[x]))
                n[3] = places + [x for x in n[3] if x.startswith("g:")]
    for old, to in spec["remove_groups"].items():
        assert not nodes[old][3], old
        del nodes[old]
        for n in nodes.values():
            if old in n[3]:
                n[3].remove(old)

    tree["main"].update(spec["main"])  # the state with the largest part, for the path on the sheet

    def under(k, acc):
        for c in nodes.get(k, [0, 0, 0, []])[3]:
            if not c.startswith("g:"):
                if c in acc:
                    continue
                acc.add(c)
            under(c, acc)
        return acc
    for k, n in nodes.items():
        kids = under(k, set())
        n[4] = len(kids)
        if n[2]:  # groups keep the box of what they hold
            for c in n[3]:
                b = (nodes[c][2] if c.startswith("g:") else have[c][6]) if c in have or c in nodes else None
                if b and c in {x["id"] for x in spec["new"] + spec["redraw"]}:
                    n[2] = [min(n[2][0], b[0]), min(n[2][1], b[1]), max(n[2][2], b[2]), max(n[2][3], b[3])]

    rows.sort(key=lambda r: (ORDER.get(r[3], 4), r[0]))
    save("search.json", rows)
    save("tree.json", tree)
    for cc, d in det.items():
        save(f"details-{cc}.json", d)
    print(f"  search.json: {len(rows)} places, {len(spec['new'])} new, {len(spec['change'])} changed")

    # ---- tiles
    os.makedirs(BUILD, exist_ok=True)
    fr = [c for c in spec["change"] if c.get("overview")]
    for c in fr:  # a sub-zone that became an appellation joins the overview
        path = os.path.join(WEB, "fr-montpellier.pmtiles")
        g = outline_from_tiles(path, c["id"], c["tile_layer"][0], 13)
        g = g.buffer(0.003, 1).buffer(-0.003, 1).simplify(0.0008, preserve_topology=True)  # as in fr_overview.py
        r = have[c["id"]]
        feats.append({"type": "Feature", "geometry": mapping(g),
                      "properties": {"id": r[1], "name": r[0], "country": r[2], "level": r[3], "rank": r[4], "parent": r[5], "src": "inao"}})
    for name in sorted(os.listdir(WEB)):
        if name.startswith(("fr-", "overview")) and name.endswith(".pmtiles"):
            patch_tiles(os.path.join(WEB, name), props, move)
    merge(feats, os.path.join(WEB, "overview.pmtiles"), low=False)
    merge(feats, os.path.join(WEB, "overview-lo.pmtiles"), low=True)


if __name__ == "__main__":
    main()

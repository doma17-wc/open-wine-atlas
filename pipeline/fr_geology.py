"""The rock of France at 1:50,000, as a small raster the browser can look things up in.

Source: BRGM, BD Charm-50 (harmonised geological maps at 1:50,000, 2019), Licence Ouverte 2.0. BRGM's own download site
(infoterre.brgm.fr) is closed since 21 October 2026, so the outlines come from an open copy of the same data, converted to
GeoJSON and simplified to about 20 m: https://github.com/zhenprojects/aurima-geologie (every file is checked against its
published SHA-256). Ten departments around Paris and in the north are not in the open data.

The map picture (WMS layer SCAN_H_GEOL50) has no legend and cannot be queried. These tiles answer "which rock is mapped
here": each pixel of a zoom-12 tile (about 26 m) holds the number of a formation, red * 256 + green + 1, 0 = nothing.

  python pipeline/fr_geology.py [folder for the downloads]

Output in web/data/:
  geol-fr.pmtiles   the numbers, PNG, zoom 12, only the tiles near a wine place
  geol-fr.json      {"units": [[notation, description], ...]}, the words of the map
"""
import hashlib
import io
import json
import math
import os
import sys
import urllib.request
from multiprocessing import Pool

import numpy as np
from PIL import Image
from pmtiles.reader import MmapSource, all_tiles
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from rasterio.features import rasterize

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web", "data")
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "build", "geology")
SRC = "https://github.com/zhenprojects/aurima-geologie"
Z, T = 12, 256
N = 2 ** Z


def fetch(url, path, sha=None):
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path + ".part")
        os.replace(path + ".part", path)
    if sha and hashlib.sha256(open(path, "rb").read()).hexdigest() != sha:
        os.remove(path)
        raise SystemExit(f"checksum of {path} does not match")
    return path


def px(lon, lat):
    """Web Mercator pixels of zoom 12."""
    return ((lon + 180) / 360 * N * T, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N * T)


def clean(s):
    s = " ".join(str(s or "").replace("\ufeff", "").split()).strip(" .;")
    return s.replace("( ", "(").replace(" )", ")").replace(" ,", ",")


def wanted():
    """The zoom-12 tiles that hold an outline of a French wine place, and the tiles around them."""
    out = set()
    for f in sorted(os.listdir(WEB)):
        if f.startswith("fr-") and f.endswith(".pmtiles"):
            with open(os.path.join(WEB, f), "rb") as fh:
                for (z, x, y), _ in all_tiles(MmapSource(fh)):
                    if z == Z:
                        out |= {(x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)}
    # places without parcel tiles, such as the villages of Champagne: the box around them, if it is small
    for r in json.load(open(os.path.join(WEB, "search.json"), encoding="utf-8")):
        b = r[6]
        if r[2] == "FR" and b and math.hypot((b[2] - b[0]) * 75, (b[3] - b[1]) * 111) < 45:
            (x0, y0), (x1, y1) = px(b[0], b[3]), px(b[2], b[1])
            out |= {(x, y) for x in range(int(x0 // T), int(x1 // T) + 1) for y in range(int(y0 // T), int(y1 // T) + 1)}
    return out


def department(args):
    code, meta, want = args
    path = fetch(f"{SRC}/releases/download/geologie-1/{meta['fichier']}", os.path.join(RAW, meta["fichier"]), meta["sha256"])
    w, s, e, n = meta["bbox"]
    x0, y0 = (int(v // T) for v in px(w, n))
    x1, y1 = (int(v // T) for v in px(e, s))
    cells = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if (x, y) in want]
    if not cells:
        return code, {}, []
    ids, names, shapes = {}, [], []
    ox, oy = x0 * T, y0 * T  # rows count downwards, like the pixels of the tiles
    for f in json.load(open(path, encoding="utf-8"))["features"]:
        p, g = f["properties"], f["geometry"]
        k = (clean(p.get("NOTATION")), clean(p.get("DESCR")))
        if not g or not k[1]:
            continue
        if k not in ids:
            ids[k] = len(names) + 1
            names.append(k)
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"] if g["type"] == "MultiPolygon" else []
        for poly in polys:
            shapes.append(({"type": "Polygon", "coordinates": [[(a - ox, b - oy) for a, b in (px(*c[:2]) for c in ring)] for ring in poly]}, ids[k]))
    W, H = (x1 - x0 + 1) * T, (y1 - y0 + 1) * T
    grid = rasterize(shapes, out_shape=(H, W), fill=0, dtype="int32")
    for _ in range(2):  # simplifying the outlines left slivers of a few metres between them: the neighbour takes them
        for a, b in ((grid[1:], grid[:-1]), (grid[:-1], grid[1:]), (grid[:, 1:], grid[:, :-1]), (grid[:, :-1], grid[:, 1:])):
            np.copyto(a, b.copy(), where=a == 0)
    out = {}
    for x, y in cells:
        a = grid[(y - y0) * T:(y - y0 + 1) * T, (x - x0) * T:(x - x0 + 1) * T]
        if a.any():
            out[(x, y)] = a.astype("uint16")
    return code, out, names


def png(a):
    """An indexed PNG whose palette holds the numbers: small, and read back exactly by any browser."""
    v, inv = np.unique(a, return_inverse=True)
    inv = inv.reshape(a.shape)
    pal = [(int(k) >> 8, int(k) & 255, 0) for k in v]
    if len(v) > 256:
        im = Image.fromarray(np.dstack([a >> 8, a & 255, np.zeros_like(a)]).astype("uint8"), "RGB")
    else:
        im = Image.fromarray(inv.astype("uint8"), "P")
        im.putpalette([c for q in pal for c in q])
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True, bits=next((k for k in (1, 2, 4, 8) if len(v) <= 2 ** k), 8)) if len(v) <= 256 else im.save(b, "PNG", optimize=True)
    return b.getvalue()


def main():
    os.makedirs(RAW, exist_ok=True)
    index = json.load(open(fetch(SRC.replace("github.com", "raw.githubusercontent.com") + "/main/index.json", os.path.join(RAW, "index.json")), encoding="utf-8"))
    want = wanted()
    print(len(want), "tiles near a wine place")
    units, number, tiles = [], {}, {}
    jobs = [(c, d["formations"], want) for c, d in sorted(index["departements"].items()) if d.get("formations")]
    with Pool(2) as pool:
        for code, cells, names in pool.imap(department, jobs):
            lut = np.zeros(len(names) + 1, "uint16")
            used = set()
            for a in cells.values():
                used |= set(np.unique(a).tolist())
            for i, k in enumerate(names, 1):
                if i in used:
                    if k not in number:
                        units.append(k)
                        number[k] = len(units)
                    lut[i] = number[k]
            for c, a in cells.items():
                a = lut[a]
                tiles[c] = np.where(tiles[c] == 0, a, tiles[c]) if c in tiles else a  # a tile on a department border
            print(code, len(cells), "tiles", len(units), "formations", flush=True)
    assert len(units) < 65535
    out = os.path.join(WEB, "geol-fr.pmtiles")
    with open(out, "wb") as f:
        w = Writer(f)
        for (x, y) in sorted(tiles, key=lambda c: zxy_to_tileid(Z, *c)):
            w.write_tile(zxy_to_tileid(Z, x, y), png(tiles[(x, y)]))
        w.finalize({"tile_type": TileType.PNG, "tile_compression": Compression.NONE, "min_zoom": Z, "max_zoom": Z, "min_lon_e7": -52000000, "min_lat_e7": 413000000,
                    "max_lon_e7": 96000000, "max_lat_e7": 511000000, "center_zoom": Z, "center_lon_e7": 49000000, "center_lat_e7": 472000000},
                   {"attribution": "BRGM, BD Charm-50, 2019 (Licence Ouverte 2.0)"})
    json.dump({"units": units}, open(os.path.join(WEB, "geol-fr.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(tiles), "tiles,", len(units), "formations,", os.path.getsize(out) // 1000, "kB")


if __name__ == "__main__":
    main()

"""United States in depth: a note, its source and the grapes on the labels for every AVA.

Runs on top of the published web/data, after us_precise.py:
  atlas_note        lists/us_notes.json, units expanded (acres to hectares and so on)
  refs              the federal rule the note was written from
  registered        a few dates that are wrong in the UC Davis data
  label_grapes      share of each grape among the wines that name one, from the LWIN list (web/data/wines.json, CC BY 4.0).
                    This is what bottles say, not what is planted, and the sheet says so. Only with MIN_WINES wines or more.
Safe to rerun.
"""
import collections
import json
import os
import re
import unicodedata

from common import ROOT

LIST = os.path.join(ROOT, "pipeline", "lists", "us_notes.json")
DATA = os.path.join(ROOT, "web", "data")
MIN_WINES = 20
GRAPES = {g: [g] for g in """Cabernet Sauvignon|Cabernet Franc|Merlot|Pinot Noir|Chardonnay|Syrah|Zinfandel|Sauvignon Blanc|Riesling|Viognier|Grenache|Malbec|
Gewurztraminer|Chenin Blanc|Sangiovese|Tempranillo|Barbera|Petit Verdot|Semillon|Roussanne|Marsanne|Mourvedre|Albarino|Nebbiolo|Gamay|Carignan|
Cinsault|Vermentino|Norton|Pinot Blanc|Gruner Veltliner|Counoise|Tannat|Carmenere""".replace("\n", "").split("|")}
GRAPES.update({"Pinot Gris": ["Pinot Gris", "Pinot Grigio"], "Petite Sirah": ["Petite Sirah", "Petite Syrah"], "Sauvignon Blanc": ["Sauvignon Blanc", "Fume Blanc"],
               "Grenache": ["Grenache", "Garnacha"], "Riesling": ["Riesling"]})
SHOW = {"Gewurztraminer": "Gewürztraminer", "Semillon": "Sémillon", "Mourvedre": "Mourvèdre", "Albarino": "Albariño", "Gruner Veltliner": "Grüner Veltliner", "Carmenere": "Carménère"}

fold = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def rnd(v):
    """Metric value of a rounded figure: two or three significant digits, never more precise than it reads."""
    if v < 10:
        return f"{v:.1f}".rstrip("0").rstrip(".")
    if v < 100:
        return f"{round(v)}"
    return f"{int(round(v, -1)) if v >= 1000 else round(v):,}"


def expand(m):
    a, b, u = float(m[1]), float(m[2]) if m[2] else None, m[3]
    k, metric, us = {"ac": (0.404686, "ha", "acres"), "ft": (0.3048, "m", "feet"), "in": (25.4, "mm", "in"), "mi": (1.609344, "km", "miles"),
                     "mi2": (2.589988, "km²", "square miles"), "dF": (5 / 9, "°C", "°F")}[u]
    us_txt = lambda s: f"{float(s):,.1f}".rstrip("0").rstrip(".") if "." in s else f"{int(s):,}"
    if u == "mi" and m[1] == "1" and not b:
        us = "mile"
    absolute = u == "dF" and a >= 60  # {95 dF} is a temperature, {10 dF} a difference
    conv = (lambda v: (v - 32) * k) if absolute else (lambda v: v * k)
    r = rnd(conv(a)) + (" to " + rnd(conv(b)) if b else "")
    return f"{r} {metric} ({us_txt(m[1])}{' to ' + us_txt(m[2]) if b else ''} {us})"


def text(s):
    return re.sub(r"\{([\d.]+)(?:-([\d.]+))? (ac|ft|in|mi2|mi|dF)\}", expand, s)


def label_grapes():
    w = json.load(open(os.path.join(DATA, "wines.json"), encoding="utf-8"))["w"]
    places = json.load(open(os.path.join(DATA, "producers.json"), encoding="utf-8"))["places"]
    n, g = collections.Counter(), collections.defaultdict(collections.Counter)
    for r in w:
        if r[2] < 0 or not places[r[2]].startswith("us-ava"):
            continue
        name = fold(r[0])
        hit = [k for k, al in GRAPES.items() if any(re.search(r"\b" + fold(a) + r"\b", name) for a in al)]
        if hit:
            n[places[r[2]]] += 1
            g[places[r[2]]].update(hit)
    return {p: ([[SHOW.get(k, k), round(100 * c / n[p], 1)] for k, c in g[p].most_common(6) if c / n[p] >= 0.02], n[p]) for p in n if n[p] >= MIN_WINES}


def main():
    path = os.path.join(DATA, "details-us.json")
    det = json.load(open(path, encoding="utf-8"))
    src = json.load(open(LIST, encoding="utf-8"))
    grapes = label_grapes()
    for k, v in src["dates"].items():
        det[k]["registered"] = v
    for x in src["notes"]:
        d = det[x["id"]]
        d["atlas_note"] = text(x["note"])
        assert "{" not in d["atlas_note"], x
        u = x.get("url")
        if u:
            title = "Federal Register, rule on this AVA" if "federalregister" in u else "TTB, scan of the federal rule"
            if "NPRM" in u or "propos" in u:
                title = title.replace("rule", "proposed rule")
            num = u.split("/")[-2]  # 2026-16701: the same rule may already be there with the short link
            d["refs"] = [r for r in d.get("refs", []) if r[1] != u]
            if not any(r[1].endswith("/" + num) for r in d["refs"]):
                d["refs"].append([title, u])
    for k, d in det.items():
        d.pop("label_grapes", None)
        d.pop("label_grapes_n", None)
        if k in grapes:
            d["label_grapes"], d["label_grapes_n"] = grapes[k]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(det, f, ensure_ascii=False, separators=(",", ":"))
    print(f"US notes: {len(src['notes'])} of {len(det)} AVAs, grapes on the labels: {sum(1 for k in det if k in grapes)}, dates corrected: {len(src['dates'])}")


if __name__ == "__main__":
    main()

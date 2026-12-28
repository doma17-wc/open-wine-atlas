"""Translations of the AVA notes: lists/us_notes_i18n/<lang>.txt, one 'slug|text' per line, into web/i18n/<lang>.json.

The figures keep the braces of lists/us_notes.json ({900 ft}, {28-30 in}, {2-11 dF}) and are written in metric units only.
Every figure is checked against the English note before anything is written. The key is the English note as shown on the
site, so run this after us_notes.py, and again when an English note changes. Safe to rerun.
"""
import json
import os
import re

import us_notes as un
from i18n_add_dec28 import DUMP, I18N, LANGS

HERE = os.path.dirname(os.path.abspath(__file__))
LISTS = os.path.join(HERE, "lists")
MACRO = re.compile(r"\{([\d.]+)(?:-([\d.]+))? (ac|ft|in|mi2|mi|dF)\}")
# thousands and decimal marks
MARKS = {"fr": ("\u202f", ","), "it": (".", ","), "de": (".", ","), "es": (".", ","), "pt": (".", ","), "nl": (".", ","),
         "ja": (",", "."), "zh": (",", "."), "ko": (",", ".")}

# read by hand: 'since the 1800s' as the 19th century, 'December' as 12月, 'a third' as 3分の1, 'a day' as 1日
READ = {(x, "dry_creek_valley") for x in ("fr", "it", "de", "es", "pt", "nl")} | {
    ("ja", "sonoma_coast"), ("ko", "sonoma_coast"), ("ja", "petaluma_gap"), ("zh", "petaluma_gap"), ("ko", "petaluma_gap"),
    ("ja", "pine_mountain_cloverdale_peak")}


def metric(lang):
    th, dec = MARKS[lang]
    loc = lambda s: s.replace(",", "\0").replace(".", dec).replace("\0", th)

    def f(m):
        a, b, u = float(m[1]), float(m[2]) if m[2] else None, m[3]
        k, unit = {"ac": (0.404686, "ha"), "ft": (0.3048, "m"), "in": (25.4, "mm"), "mi": (1.609344, "km"), "mi2": (2.589988, "km²"), "dF": (5 / 9, "°C")}[u]
        conv = (lambda v: (v - 32) * k) if u == "dF" and a >= 60 else (lambda v: v * k)
        return loc(un.rnd(conv(a))) + ("–" + loc(un.rnd(conv(b))) if b else "") + " " + unit
    return f


def figures(s):
    """The figures outside the braces, as bare digits: years, counts, percentages, degree days."""
    s = re.sub(r"\d+ °F \((\d+ °C)\)", r"\1", MACRO.sub(" ", s))
    s = re.sub(r"(?<=\d)[,.](?=\d{3}\b)", "", s)
    return sorted(re.findall(r"\d+(?:[.,]\d+)?", s))


def main():
    notes = {n["id"][len("us-ava-"):]: n["note"] for n in json.load(open(os.path.join(LISTS, "us_notes.json"), encoding="utf-8"))["notes"]}
    shown = {k: v.get("atlas_note") for k, v in json.load(open(os.path.join(HERE, "..", "web", "data", "details-us.json"), encoding="utf-8")).items()}
    bad, out = [], {}
    for lang in LANGS:
        out[lang] = {}
        for line in open(os.path.join(LISTS, "us_notes_i18n", lang + ".txt"), encoding="utf-8"):
            if not line.strip():
                continue
            slug, t = line.rstrip("\n").split("|", 1)
            en = notes.get(slug)
            if en is None:
                bad.append((lang, slug, "unknown place"))
                continue
            if sorted(m[0] for m in MACRO.finditer(en)) != sorted(m[0] for m in MACRO.finditer(t)):
                bad.append((lang, slug, "figures in braces differ"))
            if figures(en) != figures(t) and (lang, slug) not in READ:
                bad.append((lang, slug, f"figures differ {figures(en)} {figures(t)}"))
            if "{" in MACRO.sub("", t) or "—" in t:
                bad.append((lang, slug, "brace or dash"))
            if shown["us-ava-" + slug] != un.text(en):
                bad.append((lang, slug, "the English note on the site is another one"))
            if slug in out[lang]:
                bad.append((lang, slug, "twice"))
            out[lang][slug] = (un.text(en), MACRO.sub(metric(lang), t))
    sets = {lang: set(v) for lang, v in out.items()}
    for lang in LANGS:
        if sets[lang] != sets["it"]:
            bad.append((lang, "", f"other places than Italian: {sorted(sets[lang] ^ sets['it'])[:5]}"))
    for b in bad:
        print(*b)
    if bad:
        raise SystemExit(f"{len(bad)} to look at, nothing written")
    for lang in LANGS:
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d = json.loads(raw)
        d.update(out[lang].values())
        with open(path, "w", encoding="utf-8") as f:
            f.write(DUMP(d, raw))
    print(len(out["it"]), "notes in", len(LANGS), "languages,", len(notes) - len(out["it"]), "still in English only")


if __name__ == "__main__":
    main()

"""One-off: translations for the texts of 4 December 2026 (Parcels view of the map, the plot under the pointer).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Parcels": ["Parcelles", "Parcelle", "Parzellen", "Parcelas", "Parcelas", "Percelen", "区画", "地块", "필지"],
    "Parcel": ["Parcelle", "Parcella", "Parzelle", "Parcela", "Parcela", "Perceel", "区画", "地块", "필지"],
}

for i, lang in enumerate(LANGS):
    path = os.path.join(I18N, lang + ".json")
    d = json.load(open(path, encoding="utf-8"))
    n = 0
    for k, v in T.items():
        if k not in d:
            d[k] = v[i]; n += 1
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(lang, "added", n)

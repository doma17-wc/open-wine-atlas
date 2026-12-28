"""One-off: translations for the AVA overlaps of 28 December 2026 (us_precise.py).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Partly in": ["En partie dans", "In parte in", "Teilweise in", "En parte en", "Em parte em", "Deels in", "一部が含まれる産地", "部分位于", "일부가 속한 지역"],
    "Share of this place, measured on the outlines.": [
        "Part de ce lieu, mesurée sur les contours.", "Quota di questo luogo, misurata sui contorni.", "Anteil dieses Ortes, an den Umrissen gemessen.",
        "Parte de este lugar, medida sobre los contornos.", "Parte deste lugar, medida nos contornos.", "Aandeel van deze plek, gemeten op de omtrekken.",
        "輪郭から測ったこの場所の割合。", "该地所占比例，按轮廓测得。", "윤곽에서 측정한 이 장소의 비율."],
    "Excluded by law": ["Exclu par la loi", "Escluso per legge", "Gesetzlich ausgenommen", "Excluido por ley", "Excluído por lei", "Bij wet uitgesloten", "法令により除外", "依法排除", "법으로 제외됨"],
}


def main():
    for i, lang in enumerate(LANGS):
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d = json.loads(raw)
        for k, v in T.items():
            d.setdefault(k, v[i])
        with open(path, "w", encoding="utf-8") as f:
            f.write(DUMP(d, raw))
        print(lang, len(d))


def DUMP(d, raw):
    return json.dumps(d, ensure_ascii=False, indent=1 if raw.startswith("{\n \"") else None) + ("\n" if raw.endswith("\n") else "")


if __name__ == "__main__":
    main()

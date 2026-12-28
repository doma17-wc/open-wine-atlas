"""One-off: translations for the grapes on the labels of 28 December 2026 (us_notes.py). Safe to rerun."""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS

T = {
    "Grapes on the labels": ["Cépages sur les étiquettes", "Vitigni in etichetta", "Rebsorten auf den Etiketten", "Uvas en las etiquetas", "Castas nos rótulos", "Druiven op de etiketten",
                             "ラベルに記載されるブドウ品種", "酒标上的葡萄品种", "라벨에 표기된 품종"],
    "Share of the {n} wines in the LWIN list that carry this appellation and name a grape. It is not the planted area.": [
        "Part des {n} vins de la liste LWIN qui portent cette appellation et nomment un cépage. Ce n'est pas la surface plantée.",
        "Quota dei {n} vini della lista LWIN che portano questa denominazione e nominano un vitigno. Non è la superficie piantata.",
        "Anteil an den {n} Weinen der LWIN-Liste, die diese Appellation tragen und eine Rebsorte nennen. Es ist nicht die bepflanzte Fläche.",
        "Parte de los {n} vinos de la lista LWIN que llevan esta denominación y nombran una uva. No es la superficie plantada.",
        "Parte dos {n} vinhos da lista LWIN que têm esta denominação e indicam uma casta. Não é a área plantada.",
        "Aandeel van de {n} wijnen in de LWIN-lijst die deze appellatie dragen en een druif noemen. Het is niet de beplante oppervlakte.",
        "この原産地名を持ち、品種名を記載するLWINリストのワイン{n}本に占める割合。栽培面積ではありません。",
        "在LWIN名录中标注该产区并注明品种的{n}款葡萄酒中的占比，并非种植面积。",
        "이 산지명을 쓰고 품종을 표기한 LWIN 목록의 와인 {n}종 중 비율입니다. 재배 면적이 아닙니다."],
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


if __name__ == "__main__":
    main()

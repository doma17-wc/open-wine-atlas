"""One-off: translations for the Deep Regions of Oregon and Washington, 29 December 2026 (us_deep.py, US_DEEP). Safe to rerun.
Order of each list: fr, it, de, es, pt, nl, ja, zh, ko."""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS

JUICE = [" Les raisins de jus ne sont pas comptés. L'État vérifie chaque zone tous les deux à quatre ans : des vignes arrachées depuis peuvent encore être comptées.",
         " Le uve da succo non sono contate. Lo stato controlla ogni zona ogni due-quattro anni, quindi vigne estirpate nel frattempo possono risultare ancora.",
         " Safttrauben sind nicht mitgezählt. Der Staat prüft jedes Gebiet alle zwei bis vier Jahre, seither gerodete Reben können also noch mitgezählt sein.",
         " La uva para zumo no se cuenta. El estado revisa cada zona cada dos a cuatro años, así que viñas arrancadas desde entonces pueden figurar todavía.",
         " A uva para sumo não é contada. O estado verifica cada zona de dois em dois a quatro em quatro anos, por isso vinhas arrancadas entretanto podem ainda estar contadas.",
         " Sapdruiven zijn niet meegeteld. De staat controleert elk gebied om de twee tot vier jaar, dus sindsdien gerooide wijnstokken kunnen nog meetellen.",
         "ジュース用ブドウは含まない。州は各地域を2～4年ごとに確認するため、その後に抜かれた畑が含まれている場合があります。",
         "不含果汁用葡萄。该州每两到四年核查一次各地区，因此其后拔除的葡萄藤可能仍被计入。",
         " 주스용 포도는 포함하지 않습니다. 주는 각 지역을 2~4년마다 확인하므로 그 뒤에 뽑힌 포도나무가 아직 포함되어 있을 수 있습니다."]
FIELDS = ["Mesuré sur les parcelles de raisin de cuve de la carte d'occupation des sols de l'État.", "Misurato sugli appezzamenti di uva da vino della carta d'uso del suolo dello stato.",
          "Gemessen an den Weintraubenflächen der Landnutzungskarte des Staates.", "Medido sobre las parcelas de uva de vino del mapa de usos del suelo del estado.",
          "Medido nas parcelas de uva para vinho do mapa de uso do solo do estado.", "Gemeten op de percelen met wijndruiven van de landgebruikskaart van de staat.",
          "州の土地利用図のワイン用ブドウ畑区画から測定。", "按该州土地利用图的酿酒葡萄地块测得。", "주 토지 이용 지도의 와인용 포도밭 구획에서 측정."]
PART = ["Seule la partie située dans l'État de Washington est mesurée, sur les parcelles de raisin de cuve de la carte d'occupation des sols de l'État.",
        "È misurata solo la parte nello stato di Washington, sugli appezzamenti di uva da vino della carta d'uso del suolo dello stato.",
        "Nur der Teil in Washington ist gemessen, an den Weintraubenflächen der Landnutzungskarte des Staates.",
        "Solo se mide la parte situada en Washington, sobre las parcelas de uva de vino del mapa de usos del suelo del estado.",
        "Só a parte em Washington é medida, nas parcelas de uva para vinho do mapa de uso do solo do estado.",
        "Alleen het deel in Washington is gemeten, op de percelen met wijndruiven van de landgebruikskaart van de staat.",
        "ワシントン州内の部分のみを、州の土地利用図のワイン用ブドウ畑区画から測定。", "仅测量位于华盛顿州的部分，依据该州土地利用图的酿酒葡萄地块。", "워싱턴주에 있는 부분만 주 토지 이용 지도의 와인용 포도밭 구획에서 측정."]
J = "Juice grapes are not counted. The state checks each area every two to four years, so vines pulled out since then can still be counted."

T = {
    "Willamette and Southern Oregon": ["Willamette et sud de l'Oregon", "Willamette e Oregon meridionale", "Willamette und Südoregon", "Willamette y sur de Oregón", "Willamette e sul do Oregon", "Willamette en Zuid-Oregon", "ウィラメットと南オレゴン", "威拉米特与俄勒冈南部", "윌래밋과 남부 오리건"],
    "Every AVA, the single vineyards on the labels and the mapped vineyards.": [
        "Chaque AVA, les vignobles nommés sur les étiquettes et les vignes cartographiées.", "Ogni AVA, le singole vigne in etichetta e i vigneti mappati.",
        "Jede AVA, die Einzellagen auf den Etiketten und die kartierten Weinberge.", "Cada AVA, los viñedos de las etiquetas y las viñas cartografiadas.",
        "Cada AVA, as vinhas indicadas nos rótulos e as vinhas cartografadas.", "Elke AVA, de wijngaarden op de etiketten en de gekarteerde wijngaarden.",
        "すべてのAVA、ラベルに載る単一畑、地図上のブドウ畑。", "每个AVA、酒标上的单一葡萄园以及地图上的葡萄园。", "모든 AVA, 라벨에 적힌 단일 포도밭, 지도에 표시된 포도밭."],
    "Measured on the wine grape fields of the state's land use map, 2025. AVAs overlap, so the figures do not add up. AVAs shared with a neighbouring state are left out, except Columbia Valley, where only the part in Washington is measured.": [
        "Mesuré sur les parcelles de raisin de cuve de la carte d'occupation des sols de l'État, 2025. Les AVA se recoupent, les chiffres ne s'additionnent donc pas. Les AVA partagées avec un État voisin sont laissées de côté, sauf Columbia Valley, dont seule la partie située dans l'État de Washington est mesurée.",
        "Misurato sugli appezzamenti di uva da vino della carta d'uso del suolo dello stato, 2025. Le AVA si sovrappongono, quindi le cifre non si sommano. Le AVA condivise con uno stato vicino sono escluse, tranne Columbia Valley, di cui è misurata solo la parte nello stato di Washington.",
        "Gemessen an den Weintraubenflächen der Landnutzungskarte des Staates, 2025. AVAs überschneiden sich, die Zahlen lassen sich also nicht addieren. AVAs, die auch in einem Nachbarstaat liegen, fehlen, außer Columbia Valley, wo nur der Teil in Washington gemessen ist.",
        "Medido sobre las parcelas de uva de vino del mapa de usos del suelo del estado, 2025. Las AVA se solapan, así que las cifras no se suman. No se incluyen las AVA compartidas con un estado vecino, salvo Columbia Valley, donde solo se mide la parte situada en Washington.",
        "Medido nas parcelas de uva para vinho do mapa de uso do solo do estado, 2025. As AVA sobrepõem-se, por isso os números não se somam. As AVA partilhadas com um estado vizinho ficam de fora, exceto Columbia Valley, da qual só é medida a parte em Washington.",
        "Gemeten op de percelen met wijndruiven van de landgebruikskaart van de staat, 2025. AVA's overlappen, dus de cijfers tellen niet op. AVA's die ook in een buurstaat liggen zijn weggelaten, behalve Columbia Valley, waarvan alleen het deel in Washington is gemeten.",
        "州の土地利用図（2025年）のワイン用ブドウ畑区画から測定。AVAは重なり合うため、数字は合計できません。隣の州にまたがるAVAは除き、コロンビア・ヴァレーのみワシントン州内の部分を測定しています。",
        "按该州2025年土地利用图的酿酒葡萄地块测得。各AVA相互重叠，数字不能相加。与邻州共有的AVA未列入，仅哥伦比亚谷例外，且只测量其位于华盛顿州的部分。",
        "주 토지 이용 지도(2025)의 와인용 포도밭 구획에서 측정. AVA는 서로 겹치므로 수치를 더할 수 없습니다. 이웃 주와 걸쳐 있는 AVA는 제외했으며, 컬럼비아 밸리만 워싱턴주에 있는 부분을 측정했습니다."],
    "The vineyards on the map come from OpenStreetMap. They cover about 10,200 of the 18,100 hectares planted in Oregon (Oregon Vineyard and Winery Report, 2025), so this region gives no planted area by AVA.": [
        "Les vignes de la carte viennent d'OpenStreetMap. Elles couvrent environ 10 200 des 18 100 hectares plantés en Oregon (Oregon Vineyard and Winery Report, 2025) ; cette région n'indique donc pas de surface plantée par AVA.",
        "I vigneti sulla mappa vengono da OpenStreetMap. Coprono circa 10.200 dei 18.100 ettari vitati dell'Oregon (Oregon Vineyard and Winery Report, 2025), quindi questa regione non riporta la superficie vitata per AVA.",
        "Die Weinberge auf der Karte stammen aus OpenStreetMap. Sie decken etwa 10.200 der 18.100 bepflanzten Hektar in Oregon ab (Oregon Vineyard and Winery Report, 2025). Darum nennt diese Region keine Rebfläche pro AVA.",
        "Las viñas del mapa proceden de OpenStreetMap. Cubren unas 10.200 de las 18.100 hectáreas plantadas en Oregón (Oregon Vineyard and Winery Report, 2025), por eso esta región no indica superficie plantada por AVA.",
        "As vinhas do mapa vêm do OpenStreetMap. Cobrem cerca de 10 200 dos 18 100 hectares plantados no Oregon (Oregon Vineyard and Winery Report, 2025), por isso esta região não indica área plantada por AVA.",
        "De wijngaarden op de kaart komen uit OpenStreetMap. Ze dekken ongeveer 10.200 van de 18.100 aangeplante hectares in Oregon (Oregon Vineyard and Winery Report, 2025), daarom geeft deze regio geen aangeplante oppervlakte per AVA.",
        "地図上のブドウ畑はOpenStreetMapによるものです。オレゴン州の栽培面積18,100ヘクタールのうち約10,200ヘクタール分のため（Oregon Vineyard and Winery Report、2025年）、この地域ではAVA別の栽培面積を示していません。",
        "地图上的葡萄园来自OpenStreetMap，约覆盖俄勒冈州18,100公顷种植面积中的10,200公顷（Oregon Vineyard and Winery Report，2025年），因此本产区不提供各AVA的种植面积。",
        "지도의 포도밭은 OpenStreetMap 자료입니다. 오리건주 재배 면적 18,100헥타르 가운데 약 10,200헥타르만 담고 있어(Oregon Vineyard and Winery Report, 2025) 이 지역에서는 AVA별 재배 면적을 제시하지 않습니다."],
    "{region}: you have explored {n} places. An account opens all {total}, every AVA with its single vineyards, label rules, terrain, soils and producers.": [
        "{region} : vous avez exploré {n} lieux. Un compte ouvre les {total}, chaque AVA avec ses vignobles nommés, les règles d'étiquetage, le relief, les sols et les producteurs.",
        "{region}: hai esplorato {n} luoghi. Un account li apre tutti e {total}, ogni AVA con le singole vigne, le regole di etichetta, il rilievo, i suoli e i produttori.",
        "{region}: Du hast {n} Orte erkundet. Ein Konto öffnet alle {total}, jede AVA mit Einzellagen, Etikettenregeln, Gelände, Böden und Erzeugern.",
        "{region}: has explorado {n} lugares. Una cuenta abre los {total}, cada AVA con sus viñedos, reglas de etiquetado, relieve, suelos y productores.",
        "{region}: explorou {n} lugares. Uma conta abre todos os {total}, cada AVA com vinhas, regras de rotulagem, relevo, solos e produtores.",
        "{region}: je hebt {n} plekken verkend. Een account opent alle {total}, elke AVA met wijngaarden, etiketregels, reliëf, bodems en producenten.",
        "{region}：{n}か所を見ました。アカウントで全{total}か所が開きます。各AVAの単一畑、ラベル規則、地形、土壌、生産者をご覧いただけます。",
        "{region}：您已浏览{n}处。注册账户即可查看全部{total}处，包括每个AVA的单一葡萄园、酒标规则、地形、土壤和生产者。",
        "{region}: {n}곳을 둘러보셨습니다. 계정을 만들면 {total}곳이 모두 열립니다. 각 AVA의 단일 포도밭, 라벨 규정, 지형, 토양, 생산자를 볼 수 있습니다."],
    "Washington on the label": ["Washington sur l'étiquette", "Washington in etichetta", "Washington auf dem Etikett", "Washington en la etiqueta", "Washington no rótulo", "Washington op het etiket", "ラベルのWashington表記", "酒标上的Washington", "라벨의 Washington 표기"],
    "At least 95% of the grapes come from Washington (Revised Code of Washington, 66.28.110).": [
        "Au moins 95 % des raisins viennent de l'État de Washington (Revised Code of Washington, 66.28.110).", "Almeno il 95% delle uve viene dallo stato di Washington (Revised Code of Washington, 66.28.110).",
        "Mindestens 95 % der Trauben stammen aus Washington (Revised Code of Washington, 66.28.110).", "Al menos el 95 % de la uva procede de Washington (Revised Code of Washington, 66.28.110).",
        "Pelo menos 95% das uvas vêm de Washington (Revised Code of Washington, 66.28.110).", "Minstens 95% van de druiven komt uit Washington (Revised Code of Washington, 66.28.110).",
        "ブドウの95％以上がワシントン州産（ワシントン州改正法典66.28.110）。", "至少95%的葡萄来自华盛顿州（华盛顿州修订法典66.28.110）。", "포도의 95% 이상이 워싱턴주산입니다(워싱턴주 개정법 66.28.110)."],
    "Next to the name of an AVA that Washington shares with another state, at least 95% of the grapes come from that AVA or from Washington (Revised Code of Washington, 66.28.110).": [
        "À côté du nom d'une AVA que Washington partage avec un autre État, au moins 95 % des raisins viennent de cette AVA ou de l'État de Washington (Revised Code of Washington, 66.28.110).",
        "Accanto al nome di un'AVA che Washington condivide con un altro stato, almeno il 95% delle uve viene da quell'AVA o dallo stato di Washington (Revised Code of Washington, 66.28.110).",
        "Neben dem Namen einer AVA, die Washington mit einem anderen Staat teilt, stammen mindestens 95 % der Trauben aus dieser AVA oder aus Washington (Revised Code of Washington, 66.28.110).",
        "Junto al nombre de una AVA que Washington comparte con otro estado, al menos el 95 % de la uva procede de esa AVA o de Washington (Revised Code of Washington, 66.28.110).",
        "Junto ao nome de uma AVA que Washington partilha com outro estado, pelo menos 95% das uvas vêm dessa AVA ou de Washington (Revised Code of Washington, 66.28.110).",
        "Naast de naam van een AVA die Washington met een andere staat deelt, komt minstens 95% van de druiven uit die AVA of uit Washington (Revised Code of Washington, 66.28.110).",
        "ワシントン州が他州と共有するAVAの名と併記する場合、ブドウの95％以上がそのAVAまたはワシントン州産（ワシントン州改正法典66.28.110）。",
        "与华盛顿州和他州共有的AVA名称并列时，至少95%的葡萄来自该AVA或华盛顿州（华盛顿州修订法典66.28.110）。",
        "워싱턴주가 다른 주와 공유하는 AVA 이름과 함께 적을 때는 포도의 95% 이상이 그 AVA 또는 워싱턴주산입니다(워싱턴주 개정법 66.28.110)."],
    "In Oregon at least 95% of the grapes come from inside it, and all of them from Oregon (Oregon Administrative Rules, 845-010-0920). Federal law asks for 85%.": [
        "En Oregon, au moins 95 % des raisins viennent de l'AVA, et tous de l'Oregon (Oregon Administrative Rules, 845-010-0920). La loi fédérale demande 85 %.",
        "In Oregon almeno il 95% delle uve viene dall'AVA, e tutte dall'Oregon (Oregon Administrative Rules, 845-010-0920). La legge federale chiede l'85%.",
        "In Oregon stammen mindestens 95 % der Trauben aus der AVA und alle aus Oregon (Oregon Administrative Rules, 845-010-0920). Das Bundesrecht verlangt 85 %.",
        "En Oregón, al menos el 95 % de la uva procede de la AVA, y toda ella de Oregón (Oregon Administrative Rules, 845-010-0920). La ley federal exige el 85 %.",
        "No Oregon, pelo menos 95% das uvas vêm da AVA, e todas do Oregon (Oregon Administrative Rules, 845-010-0920). A lei federal exige 85%.",
        "In Oregon komt minstens 95% van de druiven uit de AVA, en alles uit Oregon (Oregon Administrative Rules, 845-010-0920). De federale wet vraagt 85%.",
        "オレゴン州では95％以上がそのAVA産で、すべてがオレゴン州産のブドウ（オレゴン州行政規則845-010-0920）。連邦法の基準は85％。",
        "在俄勒冈州，至少95%的葡萄来自该AVA，且全部来自俄勒冈州（俄勒冈州行政规则845-010-0920）。联邦法律要求为85%。",
        "오리건주에서는 포도의 95% 이상이 그 AVA에서, 전부가 오리건주에서 나옵니다(오리건주 행정규칙 845-010-0920). 연방법 기준은 85%입니다."],
    "In Oregon at least 90% of the wine is that grape. For 18 grapes, such as Cabernet Sauvignon, Syrah and Tempranillo, 75% is enough (Oregon Administrative Rules, 845-010-0915).": [
        "En Oregon, au moins 90 % du vin vient de ce cépage. Pour 18 cépages, dont Cabernet Sauvignon, Syrah et Tempranillo, 75 % suffisent (Oregon Administrative Rules, 845-010-0915).",
        "In Oregon almeno il 90% del vino è di quel vitigno. Per 18 vitigni, come Cabernet Sauvignon, Syrah e Tempranillo, basta il 75% (Oregon Administrative Rules, 845-010-0915).",
        "In Oregon stammen mindestens 90 % des Weins von dieser Sorte. Für 18 Sorten, etwa Cabernet Sauvignon, Syrah und Tempranillo, genügen 75 % (Oregon Administrative Rules, 845-010-0915).",
        "En Oregón, al menos el 90 % del vino es de esa uva. Para 18 uvas, como Cabernet Sauvignon, Syrah y Tempranillo, basta el 75 % (Oregon Administrative Rules, 845-010-0915).",
        "No Oregon, pelo menos 90% do vinho é dessa casta. Para 18 castas, como Cabernet Sauvignon, Syrah e Tempranillo, bastam 75% (Oregon Administrative Rules, 845-010-0915).",
        "In Oregon is minstens 90% van de wijn van die druif. Voor 18 druiven, zoals Cabernet Sauvignon, Syrah en Tempranillo, is 75% genoeg (Oregon Administrative Rules, 845-010-0915).",
        "オレゴン州ではワインの90％以上がその品種。カベルネ・ソーヴィニヨン、シラー、テンプラニーリョなど18品種は75％でよい（オレゴン州行政規則845-010-0915）。",
        "在俄勒冈州，至少90%的酒液来自该品种。赤霞珠、西拉、丹魄等18个品种只需75%（俄勒冈州行政规则845-010-0915）。",
        "오리건주에서는 와인의 90% 이상이 그 품종입니다. 카베르네 소비뇽, 시라, 템프라니요 등 18개 품종은 75%면 됩니다(오리건주 행정규칙 845-010-0915)."],
    "Measured on the wine grape fields of the state's land use map. " + J: [a + b for a, b in zip(FIELDS, JUICE)],
    "Only the part in Washington is measured, on the wine grape fields of the state's land use map. " + J: [a + b for a, b in zip(PART, JUICE)],
}


def main():
    for i, lang in enumerate(LANGS):
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d = json.loads(raw)
        for k, v in T.items():
            assert len(v) == 9, k
            d[k] = v[i]
        with open(path, "w", encoding="utf-8") as f:
            f.write(DUMP(d, raw))
        print(lang, len(d))


if __name__ == "__main__":
    main()

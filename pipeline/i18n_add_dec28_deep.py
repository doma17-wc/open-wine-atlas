"""One-off: translations for the Napa and Sonoma Deep Region of 28 December 2026 (us_deep.py). Safe to rerun.
Order of each list: fr, it, de, es, pt, nl, ja, zh, ko."""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS

T = {
    "Napa and Sonoma": ["Napa et Sonoma", "Napa e Sonoma", "Napa und Sonoma", "Napa y Sonoma", "Napa e Sonoma", "Napa en Sonoma", "ナパとソノマ", "纳帕与索诺玛", "나파와 소노마"],
    "Napa and Sonoma in depth": ["Napa et Sonoma en profondeur", "Napa e Sonoma in profondità", "Napa und Sonoma im Detail", "Napa y Sonoma a fondo", "Napa e Sonoma em profundidade", "Napa en Sonoma in detail", "ナパとソノマを詳しく", "深入纳帕与索诺玛", "나파와 소노마 심층 보기"],
    "Napa and Sonoma in full depth": ["Napa et Sonoma dans toute leur profondeur", "Napa e Sonoma in tutta la loro profondità", "Napa und Sonoma in voller Tiefe", "Napa y Sonoma con todo detalle", "Napa e Sonoma com todo o detalhe", "Napa en Sonoma tot in detail", "ナパとソノマのすべて", "纳帕与索诺玛完整详解", "나파와 소노마의 모든 것"],
    "Napa and Sonoma · 4 levels": ["Napa et Sonoma · 4 niveaux", "Napa e Sonoma · 4 livelli", "Napa und Sonoma · 4 Stufen", "Napa y Sonoma · 4 niveles", "Napa e Sonoma · 4 níveis", "Napa en Sonoma · 4 niveaus", "ナパとソノマ · 4段階", "纳帕与索诺玛 · 4个层级", "나파와 소노마 · 4단계"],
    "AVA inside an AVA": ["AVA dans une AVA", "AVA dentro un'AVA", "AVA in einer AVA", "AVA dentro de otra AVA", "AVA dentro de uma AVA", "AVA binnen een AVA", "AVA内のAVA", "AVA内的AVA", "AVA 안의 AVA"],
    "Vineyard fields": ["Parcelles de vigne", "Appezzamenti vitati", "Rebflächen", "Parcelas de viña", "Parcelas de vinha", "Wijngaardpercelen", "ブドウ畑の区画", "葡萄园地块", "포도밭 구획"],
    "Umbrella AVA": ["AVA englobante", "AVA ombrello", "Übergeordnete AVA", "AVA paraguas", "AVA abrangente", "Overkoepelende AVA", "広域AVA", "上级大产区AVA", "상위 광역 AVA"],
    "Planted vines by AVA": ["Vignes plantées par AVA", "Vigneti piantati per AVA", "Bepflanzte Rebfläche nach AVA", "Viñedo plantado por AVA", "Vinha plantada por AVA", "Aangeplante wijngaarden per AVA", "AVA別の栽培面積", "各AVA的种植面积", "AVA별 재배 면적"],
    "Every AVA of Napa and Sonoma with its planted hectares, and every vineyard field": [
        "Chaque AVA de Napa et Sonoma avec ses hectares plantés, et chaque parcelle de vigne", "Ogni AVA di Napa e Sonoma con i suoi ettari vitati, e ogni appezzamento",
        "Jede AVA von Napa und Sonoma mit ihren bepflanzten Hektar und jede Rebfläche", "Cada AVA de Napa y Sonoma con sus hectáreas plantadas, y cada parcela de viña",
        "Cada AVA de Napa e Sonoma com os seus hectares plantados, e cada parcela de vinha", "Elke AVA van Napa en Sonoma met haar aangeplante hectares, en elk wijngaardperceel",
        "ナパとソノマの全AVAと栽培面積、そしてすべての畑の区画", "纳帕与索诺玛每个AVA及其种植公顷数，以及每一块葡萄园", "나파와 소노마의 모든 AVA와 재배 면적, 그리고 모든 포도밭 구획"],
    "Every AVA of Napa and Sonoma with its planted hectares, the single vineyards on the labels and every vineyard field.": [
        "Chaque AVA de Napa et Sonoma avec ses hectares plantés, les vignobles nommés sur les étiquettes et chaque parcelle de vigne.", "Ogni AVA di Napa e Sonoma con i suoi ettari vitati, le singole vigne in etichetta e ogni appezzamento.",
        "Jede AVA von Napa und Sonoma mit ihren bepflanzten Hektar, den Einzellagen auf den Etiketten und jeder Rebfläche.", "Cada AVA de Napa y Sonoma con sus hectáreas plantadas, los viñedos nombrados en las etiquetas y cada parcela de viña.",
        "Cada AVA de Napa e Sonoma com os seus hectares plantados, as vinhas nomeadas nos rótulos e cada parcela de vinha.", "Elke AVA van Napa en Sonoma met haar aangeplante hectares, de wijngaarden op de etiketten en elk wijngaardperceel.",
        "ナパとソノマの全AVAと栽培面積、ラベルに記される単一畑、そしてすべての畑の区画。", "纳帕与索诺玛每个AVA及其种植公顷数、酒标上的单一葡萄园，以及每一块葡萄园。", "나파와 소노마의 모든 AVA와 재배 면적, 라벨에 적힌 단일 포도밭, 그리고 모든 포도밭 구획."],
    "Preview: Napa and Sonoma place {n} of {free}. An account opens all {total}.": [
        "Aperçu : lieu {n} sur {free} de Napa et Sonoma. Un compte ouvre les {total}.", "Anteprima: luogo {n} di {free} di Napa e Sonoma. Un account li apre tutti e {total}.",
        "Vorschau: Ort {n} von {free} in Napa und Sonoma. Ein Konto öffnet alle {total}.", "Vista previa: lugar {n} de {free} de Napa y Sonoma. Una cuenta abre los {total}.",
        "Pré-visualização: lugar {n} de {free} de Napa e Sonoma. Uma conta abre todos os {total}.", "Voorbeeld: plek {n} van {free} in Napa en Sonoma. Een account opent alle {total}.",
        "プレビュー：ナパとソノマの場所 {n}/{free}。アカウントで全{total}か所が開きます。", "预览：纳帕与索诺玛第{n}处，共可预览{free}处。注册账户即可查看全部{total}处。", "미리보기: 나파와 소노마 장소 {free}곳 중 {n}번째. 계정을 만들면 {total}곳이 모두 열립니다."],
    "You have explored {n} places of Napa and Sonoma. An account opens all {total}: every AVA with its planted hectares, single vineyards, label rules, terrain, soils and producers.": [
        "Vous avez exploré {n} lieux de Napa et Sonoma. Un compte ouvre les {total} : chaque AVA avec ses hectares plantés, ses vignobles nommés, les règles d'étiquetage, le relief, les sols et les producteurs.",
        "Hai esplorato {n} luoghi di Napa e Sonoma. Un account li apre tutti e {total}: ogni AVA con i suoi ettari vitati, le singole vigne, le regole di etichetta, il rilievo, i suoli e i produttori.",
        "Du hast {n} Orte in Napa und Sonoma erkundet. Ein Konto öffnet alle {total}: jede AVA mit bepflanzten Hektar, Einzellagen, Etikettenregeln, Gelände, Böden und Erzeugern.",
        "Has explorado {n} lugares de Napa y Sonoma. Una cuenta abre los {total}: cada AVA con sus hectáreas plantadas, viñedos, reglas de etiquetado, relieve, suelos y productores.",
        "Explorou {n} lugares de Napa e Sonoma. Uma conta abre todos os {total}: cada AVA com os hectares plantados, vinhas, regras de rotulagem, relevo, solos e produtores.",
        "Je hebt {n} plekken in Napa en Sonoma verkend. Een account opent alle {total}: elke AVA met aangeplante hectares, wijngaarden, etiketregels, reliëf, bodems en producenten.",
        "ナパとソノマの{n}か所を見ました。アカウントで全{total}か所が開きます。各AVAの栽培面積、単一畑、ラベル規則、地形、土壌、生産者をご覧いただけます。",
        "您已浏览纳帕与索诺玛的{n}处。注册账户即可查看全部{total}处：每个AVA的种植面积、单一葡萄园、酒标规则、地形、土壤和生产者。",
        "나파와 소노마의 {n}곳을 둘러보셨습니다. 계정을 만들면 {total}곳이 모두 열립니다. 각 AVA의 재배 면적, 단일 포도밭, 라벨 규정, 지형, 토양, 생산자를 볼 수 있습니다."],
    "Measured on the vineyard fields of the state's land use map, 2023. AVAs overlap, so the figures do not add up.": [
        "Mesuré sur les parcelles de vigne de la carte d'occupation des sols de l'État, 2023. Les AVA se recoupent, les chiffres ne s'additionnent donc pas.", "Misurato sugli appezzamenti vitati della carta d'uso del suolo dello stato, 2023. Le AVA si sovrappongono, quindi le cifre non si sommano.",
        "Gemessen an den Rebflächen der Landnutzungskarte des Staates, 2023. AVAs überschneiden sich, die Zahlen lassen sich also nicht addieren.", "Medido sobre las parcelas de viña del mapa de usos del suelo del estado, 2023. Las AVA se solapan, así que las cifras no se suman.",
        "Medido nas parcelas de vinha do mapa de uso do solo do estado, 2023. As AVA sobrepõem-se, por isso os números não se somam.", "Gemeten op de wijngaardpercelen van de landgebruikskaart van de staat, 2023. AVA's overlappen, dus de cijfers tellen niet op.",
        "州の土地利用図（2023年）のブドウ畑区画から測定。AVAは重なり合うため、数字は合計できません。", "按该州2023年土地利用图的葡萄园地块测得。各AVA相互重叠，数字不能相加。", "주 토지 이용 지도(2023)의 포도밭 구획에서 측정. AVA는 서로 겹치므로 수치를 더할 수 없습니다."],
    "Measured on the vineyard fields of the state's land use map. Very small vineyards can be missing.": [
        "Mesuré sur les parcelles de vigne de la carte d'occupation des sols de l'État. De très petites vignes peuvent manquer.", "Misurato sugli appezzamenti vitati della carta d'uso del suolo dello stato. Possono mancare vigne molto piccole.",
        "Gemessen an den Rebflächen der Landnutzungskarte des Staates. Sehr kleine Weinberge können fehlen.", "Medido sobre las parcelas de viña del mapa de usos del suelo del estado. Pueden faltar viñas muy pequeñas.",
        "Medido nas parcelas de vinha do mapa de uso do solo do estado. Podem faltar vinhas muito pequenas.", "Gemeten op de wijngaardpercelen van de landgebruikskaart van de staat. Zeer kleine wijngaarden kunnen ontbreken.",
        "州の土地利用図のブドウ畑区画から測定。ごく小さな畑は含まれない場合があります。", "按该州土地利用图的葡萄园地块测得。极小的葡萄园可能未收录。", "주 토지 이용 지도의 포도밭 구획에서 측정. 아주 작은 포도밭은 빠질 수 있습니다."],
    "Measured on the vineyard fields of the state's land use map, which also counts table and raisin grapes. Very small vineyards can be missing.": [
        "Mesuré sur les parcelles de vigne de la carte d'occupation des sols de l'État, qui compte aussi le raisin de table et le raisin sec. De très petites vignes peuvent manquer.", "Misurato sugli appezzamenti vitati della carta d'uso del suolo dello stato, che conta anche uva da tavola e uva passa. Possono mancare vigne molto piccole.",
        "Gemessen an den Rebflächen der Landnutzungskarte des Staates, die auch Tafeltrauben und Rosinentrauben zählt. Sehr kleine Weinberge können fehlen.", "Medido sobre las parcelas de viña del mapa de usos del suelo del estado, que también cuenta uva de mesa y uva pasa. Pueden faltar viñas muy pequeñas.",
        "Medido nas parcelas de vinha do mapa de uso do solo do estado, que também conta uva de mesa e uva passa. Podem faltar vinhas muito pequenas.", "Gemeten op de wijngaardpercelen van de landgebruikskaart van de staat, die ook tafel- en rozijndruiven meetelt. Zeer kleine wijngaarden kunnen ontbreken.",
        "州の土地利用図のブドウ畑区画から測定。生食用と干しブドウ用も含みます。ごく小さな畑は含まれない場合があります。", "按该州土地利用图的葡萄园地块测得，其中也包括鲜食葡萄和制干葡萄。极小的葡萄园可能未收录。", "주 토지 이용 지도의 포도밭 구획에서 측정. 식용과 건포도용 포도도 포함됩니다. 아주 작은 포도밭은 빠질 수 있습니다."],
    "Single vineyards on the labels · {n}": ["Vignobles nommés sur les étiquettes · {n}", "Singole vigne in etichetta · {n}", "Einzellagen auf den Etiketten · {n}", "Viñedos en las etiquetas · {n}", "Vinhas nos rótulos · {n}", "Wijngaarden op de etiketten · {n}", "ラベルに記される単一畑 · {n}", "酒标上的单一葡萄园 · {n}", "라벨에 적힌 단일 포도밭 · {n}"],
    "The number of producers who put the vineyard on a label, from the LWIN list. Vineyards named by one producer only are left out.": [
        "Nombre de producteurs qui citent le vignoble sur une étiquette, d'après la liste LWIN. Les vignobles cités par un seul producteur ne figurent pas ici.", "Numero di produttori che mettono la vigna in etichetta, dalla lista LWIN. Le vigne citate da un solo produttore non compaiono.",
        "Zahl der Erzeuger, die die Lage auf einem Etikett nennen, nach der LWIN-Liste. Lagen, die nur ein Erzeuger nennt, fehlen hier.", "Número de productores que ponen el viñedo en una etiqueta, según la lista LWIN. No se incluyen los viñedos nombrados por un solo productor.",
        "Número de produtores que indicam a vinha num rótulo, segundo a lista LWIN. As vinhas indicadas por um só produtor não aparecem.", "Aantal producenten dat de wijngaard op een etiket zet, volgens de LWIN-lijst. Wijngaarden die maar één producent noemt, staan er niet bij.",
        "LWINリストで、その畑名をラベルに記す生産者の数。1社だけが記す畑は省いています。", "LWIN名录中在酒标上标注该葡萄园的生产者数量。仅有一家生产者标注的葡萄园未列出。", "LWIN 목록에서 해당 포도밭을 라벨에 적은 생산자 수. 한 생산자만 적은 포도밭은 제외했습니다."],
    "The name of an AVA": ["Le nom d'une AVA", "Il nome di un'AVA", "Der Name einer AVA", "El nombre de una AVA", "O nome de uma AVA", "De naam van een AVA", "AVA名", "AVA名称", "AVA 이름"],
    "A grape name": ["Un nom de cépage", "Il nome di un vitigno", "Der Name einer Rebsorte", "El nombre de una uva", "O nome de uma casta", "De naam van een druif", "品種名", "葡萄品种名称", "품종 이름"],
    "A vintage": ["Un millésime", "Un'annata", "Ein Jahrgang", "Una añada", "Uma colheita", "Een jaargang", "ヴィンテージ", "年份", "빈티지"],
    "Napa Valley on the label": ["Napa Valley sur l'étiquette", "Napa Valley in etichetta", "Napa Valley auf dem Etikett", "Napa Valley en la etiqueta", "Napa Valley no rótulo", "Napa Valley op het etiket", "ラベルのNapa Valley表記", "酒标上的Napa Valley", "라벨의 Napa Valley 표기"],
    "Sonoma County on the label": ["Sonoma County sur l'étiquette", "Sonoma County in etichetta", "Sonoma County auf dem Etikett", "Sonoma County en la etiqueta", "Sonoma County no rótulo", "Sonoma County op het etiket", "ラベルのSonoma County表記", "酒标上的Sonoma County", "라벨의 Sonoma County 표기"],
    "At least 85% of the grapes come from inside it (27 CFR 4.25).": ["Au moins 85 % des raisins en proviennent (27 CFR 4.25).", "Almeno l'85% delle uve proviene dal suo interno (27 CFR 4.25).", "Mindestens 85 % der Trauben stammen von dort (27 CFR 4.25).", "Al menos el 85 % de la uva procede de ella (27 CFR 4.25).", "Pelo menos 85% das uvas vêm de dentro dela (27 CFR 4.25).", "Minstens 85% van de druiven komt eruit (27 CFR 4.25).", "ブドウの85%以上がその区域内産（27 CFR 4.25）。", "至少85%的葡萄产自该区域（27 CFR 4.25）。", "포도의 85% 이상이 그 안에서 나와야 합니다(27 CFR 4.25)."],
    "At least 75% of the wine is that grape (27 CFR 4.23).": ["Au moins 75 % du vin est issu de ce cépage (27 CFR 4.23).", "Almeno il 75% del vino è di quel vitigno (27 CFR 4.23).", "Mindestens 75 % des Weins sind aus dieser Sorte (27 CFR 4.23).", "Al menos el 75 % del vino es de esa uva (27 CFR 4.23).", "Pelo menos 75% do vinho é dessa casta (27 CFR 4.23).", "Minstens 75% van de wijn is van die druif (27 CFR 4.23).", "ワインの75%以上がその品種（27 CFR 4.23）。", "至少75%的酒液来自该品种（27 CFR 4.23）。", "와인의 75% 이상이 그 품종이어야 합니다(27 CFR 4.23)."],
    "At least 95% of the grapes are from that year when the label names an AVA (27 CFR 4.27).": ["Au moins 95 % des raisins sont de cette année si l'étiquette cite une AVA (27 CFR 4.27).", "Almeno il 95% delle uve è di quell'anno se l'etichetta nomina un'AVA (27 CFR 4.27).", "Mindestens 95 % der Trauben sind aus diesem Jahr, wenn das Etikett eine AVA nennt (27 CFR 4.27).", "Al menos el 95 % de la uva es de ese año si la etiqueta nombra una AVA (27 CFR 4.27).", "Pelo menos 95% das uvas são desse ano quando o rótulo indica uma AVA (27 CFR 4.27).", "Minstens 95% van de druiven is van dat jaar als het etiket een AVA noemt (27 CFR 4.27).", "ラベルにAVA名がある場合、ブドウの95%以上がその年の収穫（27 CFR 4.27）。", "酒标标注AVA时，至少95%的葡萄采自该年份（27 CFR 4.27）。", "라벨에 AVA가 적힌 경우 포도의 95% 이상이 그해 수확분이어야 합니다(27 CFR 4.27)."],
    "A wine that names a smaller AVA inside Napa County must also say Napa Valley (California Business and Professions Code, section 25240).": [
        "Un vin qui cite une AVA plus petite du comté de Napa doit aussi porter la mention Napa Valley (California Business and Professions Code, section 25240).", "Un vino che nomina un'AVA più piccola nella contea di Napa deve riportare anche Napa Valley (California Business and Professions Code, sezione 25240).",
        "Ein Wein, der eine kleinere AVA im Napa County nennt, muss auch Napa Valley angeben (California Business and Professions Code, Abschnitt 25240).", "Un vino que nombra una AVA menor dentro del condado de Napa debe decir también Napa Valley (California Business and Professions Code, sección 25240).",
        "Um vinho que indica uma AVA menor dentro do condado de Napa tem de indicar também Napa Valley (California Business and Professions Code, secção 25240).", "Een wijn die een kleinere AVA binnen Napa County noemt, moet ook Napa Valley vermelden (California Business and Professions Code, sectie 25240).",
        "ナパ郡内のより小さなAVAを記すワインは、Napa Valleyも記さなければならない（カリフォルニア州事業職業法25240条）。", "标注纳帕县内较小AVA的葡萄酒，必须同时标注Napa Valley（加州商业与职业法典第25240条）。", "나파 카운티 안의 더 작은 AVA를 적은 와인은 Napa Valley도 함께 적어야 합니다(캘리포니아 사업 및 직업법 25240조)."],
    "A wine that names an AVA lying entirely inside Sonoma County must also say Sonoma County (California Business and Professions Code, section 25242).": [
        "Un vin qui cite une AVA située entièrement dans le comté de Sonoma doit aussi porter la mention Sonoma County (California Business and Professions Code, section 25242).", "Un vino che nomina un'AVA interamente nella contea di Sonoma deve riportare anche Sonoma County (California Business and Professions Code, sezione 25242).",
        "Ein Wein, der eine ganz im Sonoma County gelegene AVA nennt, muss auch Sonoma County angeben (California Business and Professions Code, Abschnitt 25242).", "Un vino que nombra una AVA situada por completo en el condado de Sonoma debe decir también Sonoma County (California Business and Professions Code, sección 25242).",
        "Um vinho que indica uma AVA inteiramente dentro do condado de Sonoma tem de indicar também Sonoma County (California Business and Professions Code, secção 25242).", "Een wijn die een AVA noemt die geheel binnen Sonoma County ligt, moet ook Sonoma County vermelden (California Business and Professions Code, sectie 25242).",
        "ソノマ郡内に完全に収まるAVAを記すワインは、Sonoma Countyも記さなければならない（カリフォルニア州事業職業法25242条）。", "标注完全位于索诺玛县内的AVA的葡萄酒，必须同时标注Sonoma County（加州商业与职业法典第25242条）。", "소노마 카운티 안에 완전히 들어 있는 AVA를 적은 와인은 Sonoma County도 함께 적어야 합니다(캘리포니아 사업 및 직업법 25242조)."],
    "Rules and names": ["Règles et noms", "Regole e nomi", "Regeln und Namen", "Reglas y nombres", "Regras e nomes", "Regels en namen", "規則と名称", "规则与名称", "규정과 명칭"],
    "Regions in depth": ["Régions en profondeur", "Regioni in profondità", "Regionen im Detail", "Regiones a fondo", "Regiões em profundidade", "Regio's in detail", "産地を詳しく", "深入产区", "산지 심층 보기"],
}


def main():
    for i, lang in enumerate(LANGS):
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d = json.loads(raw)
        for k, v in T.items():
            assert len(v) == 9, k
            d.setdefault(k, v[i])
        with open(path, "w", encoding="utf-8") as f:
            f.write(DUMP(d, raw))
        print(lang, len(d))


if __name__ == "__main__":
    main()

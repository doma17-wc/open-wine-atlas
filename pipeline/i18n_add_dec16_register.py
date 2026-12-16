"""One-off: translations of the fixed sheet texts of 16 December 2026 (pipeline/register_updates.py).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
Order of each list: fr, it, de, es, pt, nl, ja, zh, ko.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "A Vino de Pago is a single estate. The map shows the whole municipality it lies in, not the estate itself.": [
        "Un Vino de Pago est un seul domaine. La carte montre toute la commune où il se trouve, pas le domaine lui-même.",
        "Un Vino de Pago è una sola tenuta. La mappa mostra tutto il comune in cui si trova, non la tenuta stessa.",
        "Ein Vino de Pago ist ein einzelnes Gut. Die Karte zeigt die ganze Gemeinde, in der es liegt, nicht das Gut selbst.",
        "Un Vino de Pago es una sola finca. El mapa muestra todo el municipio en el que está, no la finca.",
        "Um Vino de Pago é uma única propriedade. O mapa mostra todo o município onde fica, não a propriedade em si.",
        "Een Vino de Pago is één landgoed. De kaart toont de hele gemeente waarin het ligt, niet het landgoed zelf.",
        "ビノ・デ・パゴは単一の農園です。地図が示すのは農園そのものではなく、農園がある自治体全体です。",
        "Vino de Pago（酒庄级产区）是单一庄园。地图显示的是其所在的整个市镇，而不是庄园本身。",
        "비노 데 파고는 단일 농장입니다. 지도에는 농장 자체가 아니라 농장이 있는 지방자치단체 전체가 표시됩니다."],
    "The whole municipality is drawn. The estate covers only a small part of it.": [
        "Toute la commune est dessinée. Le domaine n'en couvre qu'une petite partie.",
        "È disegnato tutto il comune. La tenuta ne occupa solo una piccola parte.",
        "Gezeichnet ist die ganze Gemeinde. Das Gut nimmt nur einen kleinen Teil davon ein.",
        "Está dibujado todo el municipio. La finca ocupa solo una pequeña parte.",
        "Está desenhado todo o município. A propriedade ocupa apenas uma pequena parte.",
        "De hele gemeente is getekend. Het landgoed beslaat er maar een klein deel van.",
        "自治体全体を描いています。農園はそのごく一部です。",
        "图中绘出的是整个市镇，庄园只占其中一小部分。",
        "지방자치단체 전체를 그렸습니다. 농장은 그중 작은 일부입니다."],
    "The communes of the specification are drawn whole, but some of them are only partly inside the area.": [
        "Les communes du cahier des charges sont dessinées en entier, mais certaines ne sont qu'en partie dans l'aire.",
        "I comuni del disciplinare sono disegnati per intero, ma alcuni rientrano nella zona solo in parte.",
        "Die Gemeinden der Produktspezifikation sind ganz gezeichnet, einige liegen aber nur zum Teil im Gebiet.",
        "Los municipios del pliego están dibujados enteros, pero algunos solo están en parte dentro de la zona.",
        "Os municípios do caderno de especificações estão desenhados por inteiro, mas alguns só em parte pertencem à área.",
        "De gemeenten uit het productdossier zijn in hun geheel getekend, maar sommige liggen maar deels in het gebied.",
        "生産規定にある自治体を全体で描いていますが、一部だけが区域に入る自治体もあります。",
        "产品规范中的市镇按整体绘出，但其中一些只有部分属于该产区。",
        "생산 규정에 있는 코무네를 전체로 그렸지만, 일부 코무네는 구역에 일부만 포함됩니다."],
    "These are the plots of the former Languedoc Montpeyroux. The new AOC is smaller, about 600 ha in four communes; its own plots will replace them here.": [
        "Ce sont les parcelles de l'ancien Languedoc Montpeyroux. La nouvelle AOC est plus petite, environ 600 ha sur quatre communes ; ses propres parcelles les remplaceront ici.",
        "Queste sono le parcelle dell'ex Languedoc Montpeyroux. La nuova AOC è più piccola, circa 600 ha in quattro comuni; le sue parcelle le sostituiranno qui.",
        "Das sind die Parzellen des früheren Languedoc Montpeyroux. Die neue AOC ist kleiner, rund 600 ha in vier Gemeinden; ihre eigenen Parzellen werden sie hier ersetzen.",
        "Estas son las parcelas del antiguo Languedoc Montpeyroux. La nueva AOC es más pequeña, unas 600 ha en cuatro municipios; sus propias parcelas las sustituirán aquí.",
        "Estas são as parcelas do antigo Languedoc Montpeyroux. A nova AOC é mais pequena, cerca de 600 ha em quatro municípios; as suas próprias parcelas vão substituí-las aqui.",
        "Dit zijn de percelen van het vroegere Languedoc Montpeyroux. De nieuwe AOC is kleiner, ongeveer 600 ha in vier gemeenten; haar eigen percelen komen hier in de plaats.",
        "これは旧ラングドック・モンペイルーの区画です。新しいAOCはより小さく、4つの自治体で約600 haです。今後、その区画に置き換えます。",
        "这些是原朗格多克蒙佩鲁的地块。新的 AOC 更小，分布在四个市镇，约 600 公顷；其自身的地块今后会在此替换。",
        "이것은 이전 랑그도크 몽페루의 필지입니다. 새 AOC는 네 코무네에 걸쳐 약 600 ha로 더 작으며, 앞으로 새 필지로 바뀝니다."],
    "Italy, Spain and the United States: registered or redrawn since the sources above": [
        "Italie, Espagne et États-Unis : enregistrées ou redessinées depuis les sources ci-dessus",
        "Italia, Spagna e Stati Uniti: registrate o ridisegnate dopo le fonti qui sopra",
        "Italien, Spanien und USA: seit den Quellen oben eingetragen oder neu gezeichnet",
        "Italia, España y Estados Unidos: registradas o redibujadas después de las fuentes de arriba",
        "Itália, Espanha e Estados Unidos: registadas ou redesenhadas depois das fontes acima",
        "Italië, Spanje en de Verenigde Staten: geregistreerd of opnieuw getekend na de bronnen hierboven",
        "イタリア、スペイン、米国：上記の出典より後に登録または描き直されたもの",
        "意大利、西班牙和美国：在上述来源之后注册或重新绘制",
        "이탈리아, 스페인, 미국: 위 출처 이후에 등록되거나 다시 그린 것"],
    "Estate": ["Domaine", "Tenuta", "Gut", "Finca", "Propriedade", "Landgoed", "農園", "庄园", "농장"],
}


def main():
    for i, lang in enumerate(LANGS):
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d, n = json.loads(raw), 0
        for k, v in T.items():
            assert len(v) == len(LANGS), k
            if k not in d:
                d[k] = v[i]
                n += 1
        with open(path, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, ensure_ascii=False, indent=1) + ("\n" if raw.endswith("\n") else ""))
        print(lang, n)


if __name__ == "__main__":
    main()

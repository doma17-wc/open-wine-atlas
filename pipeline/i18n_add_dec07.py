"""One-off: translations for the texts of 7 December 2026 (what brings a member to the atlas, the role in wine).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Studying for a wine exam": ["Je prépare un examen du vin", "Studio per un esame sul vino", "Ich lerne für eine Weinprüfung", "Preparo un examen de vino",
                                 "Estudo para um exame de vinho", "Ik studeer voor een wijnexamen", "ワインの試験勉強中", "备考葡萄酒考试", "와인 시험 준비 중"],
    "Working in wine": ["Je travaille dans le vin", "Lavoro nel vino", "Ich arbeite im Wein", "Trabajo en el vino", "Trabalho no vinho",
                        "Ik werk in de wijn", "ワインの仕事をしている", "从事葡萄酒行业", "와인 업계 종사"],
    "Passion for wine": ["Par passion du vin", "Per passione del vino", "Aus Leidenschaft für Wein", "Por pasión por el vino", "Por paixão pelo vinho",
                         "Uit passie voor wijn", "ワインが好きだから", "热爱葡萄酒", "와인을 좋아해서"],
    "Sommelier": ["Sommelier", "Sommelier", "Sommelier", "Sumiller", "Escanção", "Sommelier", "ソムリエ", "侍酒师", "소믈리에"],
    "Buyer or importer": ["Acheteur ou importateur", "Buyer o importatore", "Einkauf oder Import", "Comprador o importador", "Comprador ou importador",
                          "Inkoper of importeur", "バイヤー・インポーター", "采购或进口商", "바이어 또는 수입사"],
    "Wine shop": ["Caviste", "Enoteca", "Weinhandlung", "Tienda de vinos", "Garrafeira", "Wijnwinkel", "ワインショップ", "葡萄酒零售", "와인숍"],
    "Winemaker": ["Vigneron", "Produttore", "Winzer", "Viticultor o enólogo", "Produtor", "Wijnmaker", "ワイン生産者", "酿酒师", "와인 생산자"],
    "Educator": ["Formateur", "Docente", "Dozent", "Formador", "Formador", "Docent", "講師", "讲师", "강사"],
    "Writer or critic": ["Journaliste ou critique", "Giornalista o critico", "Journalist oder Kritiker", "Periodista o crítico", "Jornalista ou crítico",
                         "Journalist of criticus", "ライター・評論家", "撰稿人或酒评人", "기자 또는 평론가"],
    "Choose": ["Choisir", "Scegli", "Auswählen", "Elegir", "Escolher", "Kies", "選択", "请选择", "선택"],
    "Choose all that fit.": ["Choisissez tout ce qui vous correspond.", "Scegli tutte le risposte adatte.", "Wählen Sie alles, was zutrifft.", "Elige todas las que encajen.",
                             "Escolha todas as que se aplicam.", "Kies alles wat past.", "当てはまるものをすべて選んでください。", "可多选。", "해당하는 것을 모두 고르세요."],
    "Your role": ["Votre métier", "Il tuo ruolo", "Ihre Rolle", "Tu función", "A sua função", "Je rol", "職種", "你的职位", "직무"],
    "Which exam or course": ["Quel examen ou quelle formation", "Quale esame o corso", "Welche Prüfung oder welcher Kurs", "Qué examen o curso",
                             "Que exame ou curso", "Welk examen of welke opleiding", "どの試験・コースですか", "哪项考试或课程", "어떤 시험이나 과정인가요"],
    "Choose all that fit. It puts the right tools first in My atlas. Only you see it.": [
        "Choisissez tout ce qui vous correspond. Mon atlas affiche d'abord les bons outils. Vous seul le voyez.",
        "Scegli tutte le risposte adatte. Il mio atlante mette in alto gli strumenti giusti. Lo vedi solo tu.",
        "Wählen Sie alles, was zutrifft. Mein Atlas zeigt dann die passenden Werkzeuge zuerst. Nur Sie sehen das.",
        "Elige todas las que encajen. Mi atlas pone primero las herramientas adecuadas. Solo tú lo ves.",
        "Escolha todas as que se aplicam. O meu atlas mostra primeiro as ferramentas certas. Só você vê.",
        "Kies alles wat past. Mijn atlas zet dan de juiste tools bovenaan. Alleen jij ziet dit.",
        "当てはまるものをすべて選んでください。マイアトラスで合うツールが先に表示されます。あなただけに表示されます。",
        "可多选。我的地图集会把合适的工具排在前面。仅你自己可见。",
        "해당하는 것을 모두 고르세요. 나의 아틀라스에서 맞는 도구가 먼저 표시됩니다. 본인만 볼 수 있습니다."],
    "Other": ["Autre", "Altro", "Andere", "Otro", "Outro", "Anders", "その他", "其他", "기타"],
    "Not now": ["Plus tard", "Non ora", "Nicht jetzt", "Ahora no", "Agora não", "Niet nu", "あとで", "暂不", "나중에"],
}

for i, lang in enumerate(LANGS):
    path = os.path.join(I18N, lang + ".json")
    d = json.load(open(path, encoding="utf-8"))
    n = 0
    for k, v in T.items():
        assert len(v) == len(LANGS), k
        if k not in d:
            d[k] = v[i]; n += 1
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(lang, "added", n)

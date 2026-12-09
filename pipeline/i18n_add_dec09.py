"""One-off: translations for the texts of 9 December 2026 (temperatures in °F, review by region, Anki help).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Temperatures also in °F": ["Températures aussi en °F", "Temperature anche in °F", "Temperaturen auch in °F", "Temperaturas también en °F", "Temperaturas também em °F", "Temperaturen ook in °F", "気温を°Fでも表示", "同时显示华氏温度", "온도를 °F로도 표시"],
    "Only {region}: {n}": ["Seulement {region} : {n}", "Solo {region}: {n}", "Nur {region}: {n}", "Solo {region}: {n}", "Só {region}: {n}", "Alleen {region}: {n}", "{region}のみ：{n}", "仅{region}：{n}", "{region}만: {n}"],
    "Work on your region: {name}": ["Travaillez votre région : {name}", "Lavora sulla tua regione: {name}", "Üben Sie Ihre Region: {name}", "Trabaja tu región: {name}", "Trabalhe a sua região: {name}", "Werk aan je regio: {name}", "選んだ地域に取り組む：{name}", "练习你选择的产区：{name}", "선택한 지역 학습: {name}"],
    "The region you chose next to the games.": ["La région choisie à côté des jeux.", "La regione che hai scelto accanto ai giochi.", "Die Region, die Sie neben den Spielen gewählt haben.", "La región que elegiste junto a los juegos.", "A região que escolheu ao lado dos jogos.", "De regio die je naast de spellen hebt gekozen.", "ゲームの横で選んだ地域です。", "你在游戏旁选择的产区。", "게임 옆에서 선택한 지역입니다."],
    "How to add the cards to Anki": ["Comment ajouter les cartes à Anki", "Come aggiungere le carte ad Anki", "So kommen die Karten in Anki", "Cómo añadir las tarjetas a Anki", "Como adicionar os cartões ao Anki", "Zo zet je de kaarten in Anki", "カードをAnkiに追加する方法", "如何把卡片导入Anki", "카드를 Anki에 추가하는 방법"],
    "In Anki on a computer: File › Import, choose the downloaded file and press Import. Front, back and tags are set by the file. The cards then sync to the Anki app on your phone.": [
        "Dans Anki sur ordinateur : Fichier › Importer, choisissez le fichier téléchargé et cliquez sur Importer. Recto, verso et étiquettes sont définis par le fichier. Les cartes se synchronisent ensuite avec l'application Anki de votre téléphone.",
        "In Anki sul computer: File › Importa, scegli il file scaricato e premi Importa. Fronte, retro e tag sono impostati dal file. Le carte si sincronizzano poi con l'app Anki sul telefono.",
        "In Anki am Computer: Datei › Importieren, die heruntergeladene Datei wählen und Importieren drücken. Vorderseite, Rückseite und Schlagwörter legt die Datei fest. Danach synchronisieren die Karten mit der Anki-App auf Ihrem Telefon.",
        "En Anki en un ordenador: Archivo › Importar, elige el archivo descargado y pulsa Importar. El anverso, el reverso y las etiquetas los define el archivo. Después las tarjetas se sincronizan con la app de Anki en tu teléfono.",
        "No Anki num computador: Ficheiro › Importar, escolha o ficheiro descarregado e prima Importar. Frente, verso e etiquetas são definidos pelo ficheiro. Os cartões sincronizam depois com a app Anki no telemóvel.",
        "In Anki op een computer: Bestand › Importeren, kies het gedownloade bestand en druk op Importeren. Voorkant, achterkant en tags staan in het bestand. Daarna synchroniseren de kaarten met de Anki-app op je telefoon.",
        "パソコンのAnkiで「ファイル › インポート」を開き、ダウンロードしたファイルを選んで「インポート」を押します。表、裏、タグはファイルで設定済みです。その後、カードはスマートフォンのAnkiアプリに同期されます。",
        "在电脑上的Anki中：文件 › 导入，选择下载的文件并点击导入。正面、背面和标签已由文件设定。之后卡片会同步到手机上的Anki应用。",
        "컴퓨터의 Anki에서 파일 › 가져오기를 열고 내려받은 파일을 선택한 뒤 가져오기를 누르세요. 앞면, 뒷면, 태그는 파일에 지정되어 있습니다. 이후 카드는 휴대전화의 Anki 앱과 동기화됩니다."],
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

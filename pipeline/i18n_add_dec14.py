"""One-off: translations for the texts of 14 December 2026 (study set, slow map in the outline question).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "The map is not showing the outline yet.": ["La carte n'affiche pas encore le contour.", "La mappa non mostra ancora il contorno.", "Die Karte zeigt den Umriss noch nicht.", "El mapa aún no muestra el contorno.", "O mapa ainda não mostra o contorno.", "De kaart toont de omtrek nog niet.", "地図にまだ輪郭が表示されていません。", "地图上还没有显示轮廓。", "지도에 아직 윤곽이 표시되지 않습니다."],
    "Try again": ["Réessayer", "Riprova", "Erneut versuchen", "Reintentar", "Tentar de novo", "Opnieuw proberen", "もう一度", "重试", "다시 시도"],
    "Skip this question": ["Passer cette question", "Salta questa domanda", "Frage überspringen", "Saltar esta pregunta", "Saltar esta pergunta", "Deze vraag overslaan", "この問題をスキップ", "跳过此题", "이 문제 건너뛰기"],
    "My study set": ["Ma sélection d'étude", "Il mio set di studio", "Mein Lernset", "Mi selección de estudio", "A minha seleção de estudo", "Mijn studieset", "学習セット", "我的学习范围", "나의 학습 세트"],
    "Choose the regions you are studying now. The test, the drills and the review keep to them.": [
        "Choisissez les régions que vous étudiez en ce moment. Le test, les exercices et la révision s'y limitent.",
        "Scegli le regioni che stai studiando ora. Il test, gli esercizi e il ripasso restano su quelle.",
        "Wählen Sie die Regionen, die Sie gerade lernen. Test, Übungen und Wiederholung bleiben dabei.",
        "Elige las regiones que estudias ahora. El test, los ejercicios y el repaso se limitan a ellas.",
        "Escolha as regiões que está a estudar agora. O teste, os exercícios e a revisão ficam por elas.",
        "Kies de regio's die je nu bestudeert. De test, de oefeningen en de herhaling blijven daarbij.",
        "今学んでいる地域を選んでください。テスト、ドリル、復習はその範囲に絞られます。",
        "选择你正在学习的产区。测试、练习和复习都只限于这些产区。",
        "지금 공부하는 지역을 선택하세요. 테스트, 드릴, 복습이 그 범위로 제한됩니다."],
    "Change": ["Modifier", "Modifica", "Ändern", "Cambiar", "Alterar", "Wijzigen", "変更", "更改", "변경"],
    "Choose regions": ["Choisir les régions", "Scegli le regioni", "Regionen wählen", "Elegir regiones", "Escolher regiões", "Regio's kiezen", "地域を選ぶ", "选择产区", "지역 선택"],
    "Tick the regions you are studying now. A region includes everything inside it. Add the next one when you get to it.": [
        "Cochez les régions que vous étudiez en ce moment. Une région comprend tout ce qu'elle contient. Ajoutez la suivante quand vous y arrivez.",
        "Spunta le regioni che stai studiando ora. Una regione comprende tutto ciò che contiene. Aggiungi la prossima quando ci arrivi.",
        "Haken Sie die Regionen an, die Sie gerade lernen. Eine Region umfasst alles, was in ihr liegt. Fügen Sie die nächste hinzu, wenn Sie so weit sind.",
        "Marca las regiones que estudias ahora. Una región incluye todo lo que hay dentro. Añade la siguiente cuando llegues a ella.",
        "Marque as regiões que está a estudar agora. Uma região inclui tudo o que está dentro dela. Acrescente a seguinte quando lá chegar.",
        "Vink de regio's aan die je nu bestudeert. Een regio omvat alles wat erin ligt. Voeg de volgende toe als je eraan toe bent.",
        "今学んでいる地域にチェックを入れてください。地域にはその中のすべてが含まれます。次の地域は、学び始めるときに追加してください。",
        "勾选你正在学习的产区。一个产区包含其中的全部内容。学到下一个产区时再添加。",
        "지금 공부하는 지역을 체크하세요. 지역에는 그 안의 모든 곳이 포함됩니다. 다음 지역은 공부를 시작할 때 추가하세요."],
    "Clear the set": ["Vider la sélection", "Svuota il set", "Set leeren", "Vaciar la selección", "Limpar a seleção", "Set leegmaken", "セットを空にする", "清空范围", "세트 비우기"],
    "Only my study set: {n}": ["Seulement ma sélection : {n}", "Solo il mio set: {n}", "Nur mein Lernset: {n}", "Solo mi selección: {n}", "Só a minha seleção: {n}", "Alleen mijn studieset: {n}", "学習セットのみ：{n}", "仅我的学习范围：{n}", "나의 학습 세트만: {n}"],
    "Work on your study set": ["Travaillez votre sélection d'étude", "Lavora sul tuo set di studio", "Üben Sie Ihr Lernset", "Trabaja tu selección de estudio", "Trabalhe a sua seleção de estudo", "Werk aan je studieset", "学習セットに取り組む", "练习你的学习范围", "학습 세트 공부하기"],
    "Only your study set.": ["Seulement votre sélection d'étude.", "Solo il tuo set di studio.", "Nur Ihr Lernset.", "Solo tu selección de estudio.", "Só a sua seleção de estudo.", "Alleen je studieset.", "学習セットのみ。", "仅限你的学习范围。", "학습 세트만."],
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

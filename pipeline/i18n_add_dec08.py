"""One-off: translations for the study texts of 8 December 2026 (questions on the American viticultural areas, north or
south and east or west, typed answers, what a wrong option is).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "{grape} is the main grape of {name}.": ["{grape} est le cépage principal de {name}.", "{grape} è il vitigno principale di {name}.", "{grape} ist die Hauptrebsorte von {name}.",
        "{grape} es la variedad principal de {name}.", "{grape} é a casta principal de {name}.", "{grape} is de hoofddruif van {name}.", "{grape}は{name}の主要品種です。", "{grape}是{name}的主要品种。", "{grape}은(는) {name}의 주요 품종입니다."],
    "{grape} are the main grapes of {name}.": ["{grape} sont les cépages principaux de {name}.", "{grape} sono i vitigni principali di {name}.", "{grape} sind die Hauptrebsorten von {name}.",
        "{grape} son las variedades principales de {name}.", "{grape} são as castas principais de {name}.", "{grape} zijn de hoofddruiven van {name}.", "{grape}は{name}の主要品種です。", "{grape}是{name}的主要品种。", "{grape}은(는) {name}의 주요 품종입니다."],
    "The {name} AVA lies within which larger AVA?": ["L'AVA {name} se trouve dans quelle AVA plus vaste ?", "L'AVA {name} si trova dentro quale AVA più grande?", "In welcher größeren AVA liegt die AVA {name}?",
        "¿Dentro de qué AVA mayor se encuentra la AVA {name}?", "A AVA {name} fica dentro de que AVA maior?", "Binnen welke grotere AVA ligt de AVA {name}?", "{name} AVAはどの広域AVAの中にありますか？", "{name} AVA位于哪个更大的AVA之内？", "{name} AVA는 어느 더 큰 AVA 안에 있습니까?"],
    "Which of these AVAs lies within {name}?": ["Laquelle de ces AVA se trouve dans {name} ?", "Quale di queste AVA si trova dentro {name}?", "Welche dieser AVAs liegt innerhalb von {name}?",
        "¿Cuál de estas AVA se encuentra dentro de {name}?", "Qual destas AVA fica dentro de {name}?", "Welke van deze AVA's ligt binnen {name}?", "次のうち{name}の中にあるAVAはどれですか？", "下列哪个AVA位于{name}之内？", "다음 중 {name} 안에 있는 AVA는 어느 것입니까?"],
    "In which county does the {name} AVA lie?": ["Dans quel comté se trouve l'AVA {name} ?", "In quale contea si trova l'AVA {name}?", "In welchem County liegt die AVA {name}?",
        "¿En qué condado se encuentra la AVA {name}?", "Em que condado fica a AVA {name}?", "In welke county ligt de AVA {name}?", "{name} AVAはどの郡にありますか？", "{name} AVA位于哪个县？", "{name} AVA는 어느 카운티에 있습니까?"],
    "{county} County, {state}": ["comté de {county}, {state}", "contea di {county}, {state}", "{county} County, {state}", "condado de {county}, {state}", "condado de {county}, {state}",
        "{county} County, {state}", "{state}州{county}郡", "{state}州{county}县", "{state}주 {county} 카운티"],
    "Which of these lies furthest north?": ["Lequel se trouve le plus au nord ?", "Quale di questi si trova più a nord?", "Welcher dieser Orte liegt am weitesten nördlich?", "¿Cuál de estos se encuentra más al norte?",
        "Qual destes fica mais a norte?", "Welke hiervan ligt het noordelijkst?", "最も北にあるのはどれですか？", "下列哪个位置最靠北？", "다음 중 가장 북쪽에 있는 곳은?"],
    "Which of these lies furthest south?": ["Lequel se trouve le plus au sud ?", "Quale di questi si trova più a sud?", "Welcher dieser Orte liegt am weitesten südlich?", "¿Cuál de estos se encuentra más al sur?",
        "Qual destes fica mais a sul?", "Welke hiervan ligt het zuidelijkst?", "最も南にあるのはどれですか？", "下列哪个位置最靠南？", "다음 중 가장 남쪽에 있는 곳은?"],
    "Which of these lies furthest east?": ["Lequel se trouve le plus à l'est ?", "Quale di questi si trova più a est?", "Welcher dieser Orte liegt am weitesten östlich?", "¿Cuál de estos se encuentra más al este?",
        "Qual destes fica mais a leste?", "Welke hiervan ligt het oostelijkst?", "最も東にあるのはどれですか？", "下列哪个位置最靠东？", "다음 중 가장 동쪽에 있는 곳은?"],
    "Which of these lies furthest west?": ["Lequel se trouve le plus à l'ouest ?", "Quale di questi si trova più a ovest?", "Welcher dieser Orte liegt am weitesten westlich?", "¿Cuál de estos se encuentra más al oeste?",
        "Qual destes fica mais a oeste?", "Welke hiervan ligt het westelijkst?", "最も西にあるのはどれですか？", "下列哪个位置最靠西？", "다음 중 가장 서쪽에 있는 곳은?"],
    "The {name} AVA lies within the {parent} AVA.": ["L'AVA {name} se trouve dans l'AVA {parent}.", "L'AVA {name} si trova dentro l'AVA {parent}.", "Die AVA {name} liegt innerhalb der AVA {parent}.",
        "La AVA {name} se encuentra dentro de la AVA {parent}.", "A AVA {name} fica dentro da AVA {parent}.", "De AVA {name} ligt binnen de AVA {parent}.", "{name} AVAは{parent} AVAの中にあります。", "{name} AVA位于{parent} AVA之内。", "{name} AVA는 {parent} AVA 안에 있습니다."],
    "The {name} AVA lies in {county} County.": ["L'AVA {name} se trouve dans le comté de {county}.", "L'AVA {name} si trova nella contea di {county}.", "Die AVA {name} liegt im {county} County.",
        "La AVA {name} se encuentra en el condado de {county}.", "A AVA {name} fica no condado de {county}.", "De AVA {name} ligt in {county} County.", "{name} AVAは{county}郡にあります。", "{name} AVA位于{county}县。", "{name} AVA는 {county} 카운티에 있습니다."],
    "Your answer": ["Votre réponse", "La tua risposta", "Ihre Antwort", "Tu respuesta", "A sua resposta", "Je antwoord", "あなたの答え", "你的答案", "내 답"],
    "Type your answer": ["Écrivez votre réponse", "Scrivi la tua risposta", "Antwort eingeben", "Escribe tu respuesta", "Escreva a sua resposta", "Typ je antwoord", "答えを入力", "输入你的答案", "답을 입력하세요"],
    "Show the answer": ["Voir la réponse", "Mostra la risposta", "Antwort zeigen", "Ver la respuesta", "Ver a resposta", "Toon het antwoord", "答えを見る", "显示答案", "정답 보기"],
    "The answer: {answer}.": ["La réponse : {answer}.", "La risposta: {answer}.", "Die Antwort: {answer}.", "La respuesta: {answer}.", "A resposta: {answer}.", "Het antwoord: {answer}.", "正解：{answer}。", "答案：{answer}。", "정답: {answer}."],
    "Spelled: {answer}.": ["Orthographe : {answer}.", "Si scrive: {answer}.", "Schreibweise: {answer}.", "Se escribe: {answer}.", "Escreve-se: {answer}.", "Spelling: {answer}.", "つづり：{answer}。", "拼写：{answer}。", "표기: {answer}."],
    "Your answer, {name}, is marked ✕ on the map.": ["Votre réponse, {name}, est marquée ✕ sur la carte.", "La tua risposta, {name}, è segnata con ✕ sulla mappa.", "Ihre Antwort, {name}, ist auf der Karte mit ✕ markiert.",
        "Tu respuesta, {name}, está marcada con ✕ en el mapa.", "A sua resposta, {name}, está marcada com ✕ no mapa.", "Je antwoord, {name}, staat met ✕ op de kaart.", "あなたの答え「{name}」は地図上に✕で示されています。", "你的答案{name}已在地图上用✕标出。", "내 답 {name}은(는) 지도에 ✕로 표시되어 있습니다."],
    "Your answer:": ["Votre réponse :", "La tua risposta:", "Ihre Antwort:", "Tu respuesta:", "A sua resposta:", "Je antwoord:", "あなたの答え：", "你的答案：", "내 답:"],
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

"""One-off: translation of the quiz switch of 16 December 2026 (next question by itself after a right answer).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Go to the next question by itself after a right answer": [
        "Passer seul à la question suivante après une bonne réponse",
        "Passa da solo alla domanda successiva dopo una risposta giusta",
        "Nach einer richtigen Antwort automatisch zur nächsten Frage",
        "Pasar solo a la siguiente pregunta tras una respuesta correcta",
        "Passar sozinho à pergunta seguinte após uma resposta certa",
        "Na een goed antwoord vanzelf naar de volgende vraag",
        "正解したら自動的に次の問題へ進む",
        "答对后自动进入下一题",
        "정답이면 자동으로 다음 문제로 넘어가기"],
}

for i, lang in enumerate(LANGS):
    p = os.path.join(I18N, lang + ".json")
    raw = open(p, encoding="utf-8").read()
    d = json.loads(raw)
    n = 0
    for k, v in T.items():
        if k not in d:
            d[k] = v[i]
            n += 1
    if n:
        pretty = "\n" in raw.strip()
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, ensure_ascii=False, indent=1 if pretty else None, separators=None if pretty else (",", ":")) + ("\n" if raw.endswith("\n") else ""))
    print(lang, n)

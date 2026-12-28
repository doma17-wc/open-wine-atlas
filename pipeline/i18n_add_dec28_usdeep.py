"""One-off: translations for the other American Deep Regions of 28 December 2026 (us_deep.py, US_DEEP). Safe to rerun.
Order of each list: fr, it, de, es, pt, nl, ja, zh, ko."""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS

# the conjunctive labelling rule of California, one sentence per place: {smaller} is 'a smaller AVA inside X' or 'an AVA lying entirely inside X'
IN = ["Un vin qui cite une AVA plus petite située dans {p} doit aussi porter la mention {l} (California Business and Professions Code, section {s}).",
      "Un vino che nomina un'AVA più piccola dentro {p} deve riportare anche {l} (California Business and Professions Code, sezione {s}).",
      "Ein Wein, der eine kleinere AVA innerhalb von {p} nennt, muss auch {l} angeben (California Business and Professions Code, Abschnitt {s}).",
      "Un vino que nombra una AVA menor dentro de {p} debe decir también {l} (California Business and Professions Code, sección {s}).",
      "Um vinho que indica uma AVA menor dentro de {p} tem de indicar também {l} (California Business and Professions Code, secção {s}).",
      "Een wijn die een kleinere AVA binnen {p} noemt, moet ook {l} vermelden (California Business and Professions Code, sectie {s}).",
      "{p}内のより小さなAVAを記すワインは、{l}も記さなければならない（カリフォルニア州事業職業法{s}条）。",
      "标注{p}内较小AVA的葡萄酒，必须同时标注{l}（加州商业与职业法典第{s}条）。",
      "{p} 안의 더 작은 AVA를 적은 와인은 {l}도 함께 적어야 합니다(캘리포니아 사업 및 직업법 {s}조)."]
COUNTY = ["Un vin qui cite une AVA située entièrement dans {c} doit aussi porter la mention {l} (California Business and Professions Code, section {s}).",
          "Un vino che nomina un'AVA interamente nella {c} deve riportare anche {l} (California Business and Professions Code, sezione {s}).",
          "Ein Wein, der eine ganz im {c} gelegene AVA nennt, muss auch {l} angeben (California Business and Professions Code, Abschnitt {s}).",
          "Un vino que nombra una AVA situada por completo en el {c} debe decir también {l} (California Business and Professions Code, sección {s}).",
          "Um vinho que indica uma AVA inteiramente dentro do {c} tem de indicar também {l} (California Business and Professions Code, secção {s}).",
          "Een wijn die een AVA noemt die geheel binnen {c} ligt, moet ook {l} vermelden (California Business and Professions Code, sectie {s}).",
          "{c}内に完全に収まるAVAを記すワインは、{l}も記さなければならない（カリフォルニア州事業職業法{s}条）。",
          "标注完全位于{c}内的AVA的葡萄酒，必须同时标注{l}（加州商业与职业法典第{s}条）。",
          "{c} 안에 완전히 들어 있는 AVA를 적은 와인은 {l}도 함께 적어야 합니다(캘리포니아 사업 및 직업법 {s}조)."]
ONLABEL = ["{l} sur l'étiquette", "{l} in etichetta", "{l} auf dem Etikett", "{l} en la etiqueta", "{l} no rótulo", "{l} op het etiket", "ラベルの{l}表記", "酒标上的{l}", "라벨의 {l} 표기"]
county = lambda n, ja, zh, ko: ["le comté de " + n, "contea di " + n, n + " County", "condado de " + n, "condado de " + n, n + " County", ja, zh, ko]

T = {
    "Central Coast and Santa Cruz": ["Central Coast et Santa Cruz", "Central Coast e Santa Cruz", "Central Coast und Santa Cruz", "Central Coast y Santa Cruz", "Central Coast e Santa Cruz", "Central Coast en Santa Cruz", "セントラル・コーストとサンタクルーズ", "中央海岸与圣克鲁斯", "센트럴 코스트와 산타크루즈"],
    "Mendocino and Lake": ["Mendocino et Lake", "Mendocino e Lake", "Mendocino und Lake", "Mendocino y Lake", "Mendocino e Lake", "Mendocino en Lake", "メンドシーノとレイク", "门多西诺与莱克", "멘도시노와 레이크"],
    "Lodi and the Sierra Foothills": ["Lodi et les Sierra Foothills", "Lodi e le Sierra Foothills", "Lodi und die Sierra Foothills", "Lodi y las Sierra Foothills", "Lodi e as Sierra Foothills", "Lodi en de Sierra Foothills", "ローダイとシエラ・フットヒルズ", "洛迪与谢拉山麓", "로다이와 시에라 풋힐스"],
    "Southern California": ["Californie du Sud", "California del Sud", "Südkalifornien", "Sur de California", "Sul da Califórnia", "Zuid-Californië", "南カリフォルニア", "南加州", "남부 캘리포니아"],
    "{region} in depth": ["{region} en profondeur", "{region} in profondità", "{region} im Detail", "{region} a fondo", "{region} em profundidade", "{region} in detail", "{region}を詳しく", "深入{region}", "{region} 심층 보기"],
    "{region} · 4 levels": ["{region} · 4 niveaux", "{region} · 4 livelli", "{region} · 4 Stufen", "{region} · 4 niveles", "{region} · 4 níveis", "{region} · 4 niveaus", "{region} · 4段階", "{region} · 4个层级", "{region} · 4단계"],
    "{region} in full depth": ["{region} dans toute sa profondeur", "{region} in tutta la profondità", "{region} in voller Tiefe", "{region} con todo detalle", "{region} com todo o detalhe", "{region} tot in detail", "{region}のすべて", "{region}完整详解", "{region}의 모든 것"],
    "Preview: {region}, place {n} of {free}. An account opens all {total}.": [
        "Aperçu : {region}, lieu {n} sur {free}. Un compte ouvre les {total}.", "Anteprima: {region}, luogo {n} di {free}. Un account li apre tutti e {total}.",
        "Vorschau: {region}, Ort {n} von {free}. Ein Konto öffnet alle {total}.", "Vista previa: {region}, lugar {n} de {free}. Una cuenta abre los {total}.",
        "Pré-visualização: {region}, lugar {n} de {free}. Uma conta abre todos os {total}.", "Voorbeeld: {region}, plek {n} van {free}. Een account opent alle {total}.",
        "プレビュー：{region} {n}/{free}。アカウントで全{total}か所が開きます。", "预览：{region}第{n}处，共可预览{free}处。注册账户即可查看全部{total}处。", "미리보기: {region}, {free}곳 중 {n}번째. 계정을 만들면 {total}곳이 모두 열립니다."],
    "{region}: you have explored {n} places. An account opens all {total}, every AVA with its planted hectares, single vineyards, label rules, terrain, soils and producers.": [
        "{region} : vous avez exploré {n} lieux. Un compte ouvre les {total}, chaque AVA avec ses hectares plantés, ses vignobles nommés, les règles d'étiquetage, le relief, les sols et les producteurs.",
        "{region}: hai esplorato {n} luoghi. Un account li apre tutti e {total}, ogni AVA con i suoi ettari vitati, le singole vigne, le regole di etichetta, il rilievo, i suoli e i produttori.",
        "{region}: Du hast {n} Orte erkundet. Ein Konto öffnet alle {total}, jede AVA mit bepflanzten Hektar, Einzellagen, Etikettenregeln, Gelände, Böden und Erzeugern.",
        "{region}: has explorado {n} lugares. Una cuenta abre los {total}, cada AVA con sus hectáreas plantadas, viñedos, reglas de etiquetado, relieve, suelos y productores.",
        "{region}: explorou {n} lugares. Uma conta abre todos os {total}, cada AVA com os hectares plantados, vinhas, regras de rotulagem, relevo, solos e produtores.",
        "{region}: je hebt {n} plekken verkend. Een account opent alle {total}, elke AVA met aangeplante hectares, wijngaarden, etiketregels, reliëf, bodems en producenten.",
        "{region}：{n}か所を見ました。アカウントで全{total}か所が開きます。各AVAの栽培面積、単一畑、ラベル規則、地形、土壌、生産者をご覧いただけます。",
        "{region}：您已浏览{n}处。注册账户即可查看全部{total}处，包括每个AVA的种植面积、单一葡萄园、酒标规则、地形、土壤和生产者。",
        "{region}: {n}곳을 둘러보셨습니다. 계정을 만들면 {total}곳이 모두 열립니다. 각 AVA의 재배 면적, 단일 포도밭, 라벨 규정, 지형, 토양, 생산자를 볼 수 있습니다."],
    "Every AVA with its planted hectares, the single vineyards on the labels and every vineyard field.": [
        "Chaque AVA avec ses hectares plantés, les vignobles nommés sur les étiquettes et chaque parcelle de vigne.", "Ogni AVA con i suoi ettari vitati, le singole vigne in etichetta e ogni appezzamento.",
        "Jede AVA mit ihren bepflanzten Hektar, den Einzellagen auf den Etiketten und jeder Rebfläche.", "Cada AVA con sus hectáreas plantadas, los viñedos nombrados en las etiquetas y cada parcela de viña.",
        "Cada AVA com os seus hectares plantados, as vinhas nomeadas nos rótulos e cada parcela de vinha.", "Elke AVA met haar aangeplante hectares, de wijngaarden op de etiketten en elk wijngaardperceel.",
        "全AVAと栽培面積、ラベルに記される単一畑、そしてすべての畑の区画。", "每个AVA及其种植公顷数、酒标上的单一葡萄园，以及每一块葡萄园。", "모든 AVA와 재배 면적, 라벨에 적힌 단일 포도밭, 그리고 모든 포도밭 구획."],
    "No password: we email you a code. The best known AVAs are open to everyone.": [
        "Pas de mot de passe : nous vous envoyons un code par e-mail. Les AVA les plus connues sont ouvertes à tous.", "Nessuna password: ti mandiamo un codice via email. Le AVA più note sono aperte a tutti.",
        "Kein Passwort: Wir schicken dir einen Code per E-Mail. Die bekanntesten AVAs sind für alle offen.", "Sin contraseña: te enviamos un código por correo. Las AVA más conocidas están abiertas a todos.",
        "Sem palavra-passe: enviamos um código por e-mail. As AVA mais conhecidas estão abertas a todos.", "Geen wachtwoord: we mailen je een code. De bekendste AVA's zijn voor iedereen open.",
        "パスワードは不要です。メールでコードをお送りします。よく知られたAVAはどなたでもご覧いただけます。", "无需密码：我们会把验证码发到您的邮箱。最知名的AVA对所有人开放。", "비밀번호가 필요 없습니다. 이메일로 코드를 보내 드립니다. 가장 잘 알려진 AVA는 누구에게나 열려 있습니다."],
}
for l, s in (("Paso Robles", 25244), ("Lodi", 25245)):
    T[f"A wine that names a smaller AVA inside {l} must also say {l} (California Business and Professions Code, section {s})."] = [x.format(p=l, l=l, s=s) for x in IN]
    T[l + " on the label"] = [x.format(l=l) for x in ONLABEL]
for n, s, *cjk in (("Monterey", 25247, "モントレー郡", "蒙特雷县", "몬터레이 카운티"), ("Mendocino", 25248, "メンドシーノ郡", "门多西诺县", "멘도시노 카운티")):
    l = n + " County"
    T[f"A wine that names an AVA lying entirely inside {l} must also say {l} (California Business and Professions Code, section {s})."] = [
        x.format(c=c, l=l, s=s) for x, c in zip(COUNTY, county(n, *cjk))]
    T[l + " on the label"] = [x.format(l=l) for x in ONLABEL]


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

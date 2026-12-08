"""One-off: the texts of 8 December 2026 that no longer speak of cost (accounts, previews, Founding spots).

Each old English text gets a new key; its translations are carried over without the word for "free". Safe to rerun.
"""
import json
import os
import re

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

# new English text: [old English text, translations]
T = {
    "An account keeps your scores on every device and opens every lesson, quiz and flashcard.": ["A free account keeps your scores on every device and opens every lesson, quiz and flashcard.", [
        "Un compte garde vos scores sur tous vos appareils et ouvre toutes les leçons, tous les quiz et toutes les cartes.", "Un account conserva i tuoi punteggi su ogni dispositivo e apre tutte le lezioni, i quiz e le flashcard.",
        "Ein Konto behält Ihre Ergebnisse auf jedem Gerät und öffnet alle Lektionen, Quiz und Karteikarten.", "Una cuenta guarda tus puntuaciones en todos tus dispositivos y abre todas las lecciones, cuestionarios y tarjetas.",
        "Uma conta guarda as suas pontuações em todos os dispositivos e abre todas as lições, quizzes e cartões.", "Een account bewaart je scores op elk apparaat en opent alle lessen, quizzen en flashcards.",
        "アカウントがあれば、スコアをどの端末でも保存し、すべてのレッスン、クイズ、フラッシュカードが使えます。", "账户可在所有设备上保存你的成绩，并解锁全部课程、测验和卡片。", "계정이 있으면 모든 기기에서 점수가 유지되고 모든 레슨, 퀴즈, 플래시카드가 열립니다."]],
    "An account opens the full study: every lesson, every quiz and the full review, without a daily limit.": ["A free account opens the full study: every lesson, every quiz and the full review, without a daily limit.", [
        "Un compte ouvre l'étude complète : toutes les leçons, tous les quiz et la révision complète, sans limite quotidienne.", "Un account apre lo studio completo: tutte le lezioni, tutti i quiz e il ripasso completo, senza limite giornaliero.",
        "Ein Konto öffnet das ganze Lernen: alle Lektionen, alle Quiz und die ganze Wiederholung, ohne Tageslimit.", "Una cuenta abre el estudio completo: todas las lecciones, todos los cuestionarios y el repaso completo, sin límite diario.",
        "Uma conta abre o estudo completo: todas as lições, todos os quizzes e a revisão completa, sem limite diário.", "Een account opent de volledige studie: alle lessen, alle quizzen en de volledige herhaling, zonder daglimiet.",
        "アカウントですべてのレッスン、クイズ、復習が1日の上限なしで使えます。", "账户可解锁完整学习：全部课程、全部测验和完整复习，没有每日限制。", "계정으로 모든 레슨, 모든 퀴즈, 전체 복습을 하루 제한 없이 이용할 수 있습니다."]],
    "Create an account to read the rest of this lesson.": ["Create a free account to read the rest of this lesson.", [
        "Créez un compte pour lire la suite de cette leçon.", "Crea un account per leggere il resto di questa lezione.", "Erstellen Sie ein Konto, um den Rest dieser Lektion zu lesen.",
        "Crea una cuenta para leer el resto de esta lección.", "Crie uma conta para ler o resto desta lição.", "Maak een account aan om de rest van deze les te lezen.",
        "アカウントを作成すると、このレッスンの続きを読めます。", "创建账户即可阅读本课其余内容。", "계정을 만들면 이 레슨의 나머지를 읽을 수 있습니다."]],
    "Create my account": ["Create my free account", ["Créer mon compte", "Crea il mio account", "Mein Konto erstellen", "Crear mi cuenta", "Criar a minha conta", "Mijn account maken", "アカウントを作成", "创建我的账户", "계정 만들기"]],
    "Founding spots are still open, for the first 1,000.": ["Founding spots are still open: free, for the first 1,000.", [
        "Des places Founding sont encore libres, pour les 1 000 premiers.", "I posti Founding sono ancora aperti, per i primi 1.000.", "Founding-Plätze sind noch frei, für die ersten 1'000.",
        "Aún quedan plazas Founding, para los primeros 1.000.", "Ainda há lugares Founding, para os primeiros 1000.", "Er zijn nog Founding-plekken, voor de eerste 1.000.",
        "Foundingの枠はまだ空いています。先着1,000名です。", "创始席位仍然开放，仅限前 1,000 名。", "Founding 자리가 아직 남아 있습니다. 선착순 1,000명입니다."]],
    "For the first 1,000. Reserve your spot with this account: a numbered Founding badge and first access to every new tool. We email you about them, and you can leave the list at any time.": ["Free for the first 1,000. Reserve your spot with this account: a numbered Founding badge and first access to every new tool. We email you about them, and you can leave the list at any time.", None],
    "For the first 1,000: a numbered Founding badge and first access to every new tool.": ["Free for the first 1,000: a numbered Founding badge and first access to every new tool.", [
        "Pour les 1 000 premiers : un badge Founding numéroté et un accès en avant-première à chaque nouvel outil.", "Per i primi 1.000: un badge Founding numerato e accesso in anteprima a ogni nuovo strumento.",
        "Für die ersten 1'000: ein nummeriertes Founding-Abzeichen und als Erste Zugang zu jedem neuen Werkzeug.", "Para los 1.000 primeros: una insignia Founding numerada y acceso anticipado a cada nueva herramienta.",
        "Para os primeiros 1000: um distintivo Founding numerado e acesso antecipado a cada nova ferramenta.", "Voor de eerste 1.000: een genummerde Founding-badge en als eerste toegang tot elke nieuwe tool.",
        "先着1,000名：番号入りの Founding バッジと、新しいツールすべてへの先行アクセス。", "前 1000 名：带编号的 Founding 徽章，并抢先使用每一项新工具。", "선착순 1,000명: 번호가 새겨진 Founding 배지와 모든 새 도구의 우선 이용."]],
    "It opens Burgundy, Champagne, Bordeaux and Switzerland in full depth.": ["It is free, and it opens Burgundy, Champagne, Bordeaux and Switzerland in full depth.", [
        "Il ouvre la Bourgogne, la Champagne, Bordeaux et la Suisse en profondeur.", "Apre in profondità Borgogna, Champagne, Bordeaux e Svizzera.", "Es öffnet Burgund, die Champagne, Bordeaux und die Schweiz im ganzen Detail.",
        "Abre en profundidad Borgoña, Champagne, Burdeos y Suiza.", "Abre em profundidade a Borgonha, a Champagne, Bordéus e a Suíça.", "Het opent Bourgondië, Champagne, Bordeaux en Zwitserland tot in detail.",
        "ブルゴーニュ、シャンパーニュ、ボルドー、スイスを隅々まで開きます。", "可深入浏览勃艮第、香槟、波尔多和瑞士。", "부르고뉴, 샹파뉴, 보르도, 스위스를 깊이 열어 줍니다."]],
    "That was today's {n} questions.": ["That was today's {n} free questions.", [
        "Ce sont vos {n} questions du jour.", "Erano le {n} domande di oggi.", "Das waren die {n} Fragen von heute.", "Esas eran las {n} preguntas de hoy.", "Eram as {n} perguntas de hoje.",
        "Dat waren de {n} vragen van vandaag.", "今日の問題{n}問が終わりました。", "今天的{n}道题已用完。", "오늘의 문제 {n}개를 모두 풀었습니다."]],
    "The first lesson of every path is open to everyone. An account opens every lesson and the full study, without a daily limit.": ["The first lesson of every path is open to everyone. A free account opens every lesson and the full study, without a daily limit.", None],
    "Unlock {region}": ["Unlock {region} free", ["Débloquer {region}", "Sblocca {region}", "{region} freischalten", "Desbloquea {region}", "Desbloquear {region}", "Ontgrendel {region}", "{region}を開く", "解锁{region}", "{region} 열기"]],
    "Welcome. Tick the box to create your account.": ["Welcome. Tick the box to create your free account.", [
        "Bienvenue. Cochez la case pour créer votre compte.", "Benvenuto. Spunta la casella per creare il tuo account.", "Willkommen. Setzen Sie das Häkchen, um Ihr Konto zu erstellen.",
        "Te damos la bienvenida. Marca la casilla para crear tu cuenta.", "Bem-vindo. Assinale a caixa para criar a sua conta.", "Welkom. Vink het vakje aan om je account te maken.",
        "ようこそ。チェックを入れてアカウントを作成してください。", "欢迎。勾选方框即可创建你的账户。", "환영합니다. 상자를 선택해 계정을 만드세요."]],
    "questions left today": ["free questions left today", ["questions restantes aujourd'hui", "domande rimaste oggi", "Fragen heute übrig", "preguntas que quedan hoy", "perguntas restantes hoje", "vragen over vandaag", "今日の残り問題", "今天剩余题目", "오늘 남은 문제"]],
    "account needed": ["free account", ["compte requis", "serve un account", "Konto nötig", "requiere cuenta", "requer conta", "account nodig", "アカウントが必要", "需要账户", "계정 필요"]],
}
# the regional previews and walls keep their own translations, without the word for "free"
REGIONS = ["Bordeaux", "Burgundy", "Champagne", "Piedmont", "Swiss", "Tuscany", "Tuscan"]
CUT = {
    "fr": [(r"Aperçu gratuit\s*:", "Aperçu :"), (r"\s+gratuitement", ""), (r"\b([Uu]n compte) gratuit\b", r"\1"), (r"Gratuit pour", "Pour")],
    "it": [(r"Anteprima gratuita:", "Anteprima:"), (r"\s+gratis\b", ""), (r"\b([Uu]n account) gratuito\b", r"\1"), (r"Gratis per", "Per")],
    "de": [(r"Kostenlose Vorschau:", "Vorschau:"), (r"\s+kostenlos\b", ""), (r"\b([Ee]in) kostenloses (Konto)\b", r"\1 \2"), (r"Kostenlos für", "Für")],
    "es": [(r"Vista previa gratuita:", "Vista previa:"), (r"\s+gratis\b", ""), (r"\b([Uu]na cuenta) gratuita\b", r"\1"), (r"Gratis para", "Para")],
    "pt": [(r"Pré-visualização gratuita:", "Pré-visualização:"), (r"\s+gratuitamente", ""), (r"\b([Uu]ma conta) gratuita\b", r"\1"), (r"Gratuito para", "Para")],
    "nl": [(r"Gratis voorproefje:", "Voorproefje:"), (r"\s+gratis (verkend)", r" \1"), (r"\b([Ee]en) gratis (account)\b", r"\1 \2"), (r"Gratis voor", "Voor")],
    "ja": [(r"無料プレビュー", "プレビュー"), (r"を無料で", "を"), (r"無料アカウント", "アカウント"), (r"は無料([。：])", r"\1"), (r"無料で", ""), (r"無料の?", "")],
    "zh": [(r"免费预览", "预览"), (r"你已免费浏览", "你已浏览"), (r"免费账户", "账户"), (r"名免费([。：，])", r"名\1"), (r"免费", "")],
    "ko": [(r"무료 미리보기", "미리보기"), (r"\s*무료로\s*", " "), (r"무료 계정", "계정"), (r"명 무료([.:])", r"명\1"), (r"무료\s*", "")],
}
LEFT = re.compile(r"gratuit|gratis|kostenlos|grátis|無料|免费|무료", re.I)


def new_key(old):
    return old.replace("Free preview: ", "Preview: ").replace(" for free. A free account opens", ". An account opens").replace(". A free account opens", ". An account opens")


for i, lang in enumerate(LANGS):
    path = os.path.join(I18N, lang + ".json")
    d = json.load(open(path, encoding="utf-8"))
    n = 0

    def carry(old, new):
        global n
        v = d.get(old)
        if v is None:
            return
        for a, b in CUT[lang]:
            v = re.sub(a, b, v)
        assert not LEFT.search(v), (lang, v)
        d[new] = v
        del d[old]
        n += 1

    for new, (old, tr) in T.items():
        if tr is None:
            carry(old, new)
        else:
            assert len(tr) == len(LANGS), new
            if new not in d:
                d[new] = tr[i]; n += 1
            d.pop(old, None)
    for old in [k for k in d if (k.startswith("Free preview: ") or k.startswith("You have explored {n} ")) and "free" in k.replace("{free}", "")]:
        carry(old, new_key(old))
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(lang, "changed", n)

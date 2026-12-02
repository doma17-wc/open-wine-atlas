"""One-off: translations for the texts of 2 December 2026 (Atlas Letter opt-in, reminders in the map).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "Send me the Atlas Letter: a short email with a region, a question to test yourself and what is new on the map. You can unsubscribe at any time.": [
        "Envoyez-moi l'Atlas Letter : un court e-mail avec une région, une question pour vous tester et les nouveautés de la carte. Désinscription possible à tout moment.",
        "Inviatemi l'Atlas Letter: una breve email con una regione, una domanda per mettersi alla prova e le novità della mappa. Puoi annullare l'iscrizione in qualsiasi momento.",
        "Senden Sie mir den Atlas Letter: eine kurze E-Mail mit einer Region, einer Frage zum Selbsttest und den Neuheiten auf der Karte. Abmeldung jederzeit möglich.",
        "Envíame la Atlas Letter: un correo breve con una región, una pregunta para ponerte a prueba y las novedades del mapa. Puedes darte de baja en cualquier momento.",
        "Enviem-me a Atlas Letter: um e-mail curto com uma região, uma pergunta para se testar e as novidades do mapa. Pode cancelar a subscrição a qualquer momento.",
        "Stuur mij de Atlas Letter: een korte e-mail met een regio, een vraag om jezelf te testen en wat er nieuw is op de kaart. Afmelden kan altijd.",
        "Atlas Letterを受け取る：産地の話、腕試しの質問、地図の新着情報をまとめた短いメールです。いつでも配信停止できます。",
        "向我发送 Atlas Letter：一封简短的邮件，包含一个产区、一道自测题和地图上的新内容。可随时退订。",
        "Atlas Letter 받기: 산지 이야기, 실력 확인 질문, 지도의 새 소식을 담은 짧은 이메일입니다. 언제든지 수신을 거부할 수 있습니다."],
    "Founding spots are still open: free, for the first 1,000.": [
        "Des places Founding sont encore libres : gratuites, pour les 1 000 premiers.",
        "I posti Founding sono ancora aperti: gratis, per i primi 1.000.",
        "Founding-Plätze sind noch frei: kostenlos, für die ersten 1'000.",
        "Aún quedan plazas Founding: gratis, para los primeros 1.000.",
        "Ainda há lugares Founding: grátis, para os primeiros 1000.",
        "Er zijn nog Founding-plekken: gratis, voor de eerste 1.000.",
        "Foundingの枠はまだ空いています。先着1,000名、無料です。",
        "创始席位仍然开放：免费，仅限前 1,000 名。",
        "Founding 자리가 아직 남아 있습니다. 선착순 1,000명, 무료입니다."],
    "Studying for an exam? Add it to your profile. It shapes what we build next.": [
        "Vous préparez un examen ? Ajoutez-le à votre profil. Cela oriente ce que nous construisons ensuite.",
        "Stai preparando un esame? Aggiungilo al profilo. Ci aiuta a decidere cosa costruire dopo.",
        "Bereiten Sie sich auf eine Prüfung vor? Tragen Sie sie im Profil ein. Das bestimmt, was wir als Nächstes bauen.",
        "¿Preparas un examen? Añádelo a tu perfil. Nos ayuda a decidir qué construir después.",
        "Está a preparar um exame? Adicione-o ao perfil. Ajuda-nos a decidir o que construir a seguir.",
        "Studeer je voor een examen? Zet het in je profiel. Het bepaalt wat we hierna bouwen.",
        "試験の勉強中ですか？プロフィールに追加してください。次に作る機能の参考にします。",
        "正在备考吗？请添加到个人资料，这将决定我们接下来开发什么。",
        "시험을 준비 중이신가요? 프로필에 추가해 주세요. 다음에 만들 기능을 정하는 데 도움이 됩니다."],
    "Reserve my spot": ["Réserver ma place", "Prenota il mio posto", "Meinen Platz reservieren", "Reservar mi plaza", "Reservar o meu lugar",
                        "Mijn plek reserveren", "枠を予約する", "预留我的席位", "내 자리 예약"],
    "Add it": ["Ajouter", "Aggiungi", "Eintragen", "Añadir", "Adicionar", "Toevoegen", "追加する", "添加", "추가하기"],
}

for i, lang in enumerate(LANGS):
    path = os.path.join(I18N, lang + ".json")
    d = json.load(open(path, encoding="utf-8"))
    n = 0
    for k, v in T.items():
        if k not in d:
            d[k] = v[i]; n += 1
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(lang, "added", n)

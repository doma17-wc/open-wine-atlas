"""One-off: translations of 17 December 2026 (buying Premium in the apps).

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

I18N = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "i18n")
LANGS = ["fr", "it", "de", "es", "pt", "nl", "ja", "zh", "ko"]

T = {
    "{price} a year": ["{price} par an", "{price} all'anno", "{price} pro Jahr", "{price} al año", "{price} por ano", "{price} per jaar", "年額 {price}", "每年 {price}", "연 {price}"],
    "{price} a month": ["{price} par mois", "{price} al mese", "{price} pro Monat", "{price} al mes", "{price} por mês", "{price} per maand", "月額 {price}", "每月 {price}", "월 {price}"],
    "Quizzes and games without a daily limit": ["Quiz et jeux sans limite par jour", "Quiz e giochi senza limite al giorno", "Quiz und Spiele ohne Tageslimit", "Cuestionarios y juegos sin límite diario", "Questionários e jogos sem limite diário", "Quizzen en spellen zonder daglimiet", "クイズとゲームが1日の制限なし", "测验和游戏没有每日限制", "하루 제한 없는 퀴즈와 게임"],
    "A study dashboard built around your exam date": ["Un tableau de bord organisé autour de la date de votre examen", "Una dashboard di studio costruita sulla data del tuo esame", "Eine Lernübersicht rund um Ihren Prüfungstermin", "Un panel de estudio organizado según la fecha de tu examen", "Um painel de estudo organizado pela data do seu exame", "Een studieoverzicht rond je examendatum", "試験日に合わせた学習ダッシュボード", "围绕考试日期安排的学习面板", "시험 날짜에 맞춘 학습 대시보드"],
    "Timed practice tests": ["Tests d'entraînement chronométrés", "Test di prova a tempo", "Übungstests mit Zeitlimit", "Exámenes de práctica con tiempo", "Testes de treino com tempo", "Oefentoetsen met tijdslimiet", "時間制限つきの模擬テスト", "限时模拟测试", "시간 제한 모의 시험"],
    "Cards that come back when it is time to review": ["Des cartes qui reviennent au moment de réviser", "Schede che tornano quando è ora di ripassare", "Karten, die zur richtigen Zeit zur Wiederholung kommen", "Tarjetas que vuelven cuando toca repasar", "Cartões que voltam na altura de rever", "Kaarten die terugkomen als het tijd is om te herhalen", "復習のタイミングで戻ってくるカード", "到复习时间就会回来的卡片", "복습할 때가 되면 다시 나오는 카드"],
    "Levels, and your progress on the map": ["Des niveaux, et vos progrès sur la carte", "Livelli, e i tuoi progressi sulla mappa", "Stufen und Ihr Fortschritt auf der Karte", "Niveles, y tu progreso en el mapa", "Níveis, e o seu progresso no mapa", "Niveaus, en je voortgang op de kaart", "レベルと、地図上の学習の進み具合", "等级，以及地图上的学习进度", "레벨과 지도에 표시되는 학습 진도"],
    "Privacy policy": ["Politique de confidentialité", "Informativa sulla privacy", "Datenschutzerklärung", "Política de privacidad", "Política de privacidade", "Privacybeleid", "プライバシーポリシー", "隐私政策", "개인정보 처리방침"],
    "Restore purchases": ["Restaurer les achats", "Ripristina acquisti", "Käufe wiederherstellen", "Restaurar compras", "Restaurar compras", "Aankopen herstellen", "購入を復元", "恢复购买", "구매 복원"],
    "Change or cancel the subscription": ["Modifier ou résilier l'abonnement", "Modifica o disdici l'abbonamento", "Abo ändern oder kündigen", "Cambiar o cancelar la suscripción", "Alterar ou cancelar a subscrição", "Abonnement wijzigen of opzeggen", "サブスクリプションの変更・解約", "更改或取消订阅", "구독 변경 또는 해지"],
    "You subscribed in {store}. You can change or cancel it there.": ["Vous vous êtes abonné sur {store}. Vous pouvez modifier ou résilier l'abonnement là-bas.", "Hai fatto l'abbonamento su {store}. Puoi modificarlo o disdirlo lì.", "Sie haben in {store} abonniert. Dort können Sie das Abo ändern oder kündigen.", "Te suscribiste en {store}. Puedes cambiar o cancelar la suscripción allí.", "Subscreveu em {store}. Pode alterar ou cancelar a subscrição lá.", "Je hebt je abonnement via {store}. Daar kun je het wijzigen of opzeggen.", "{store}で登録されています。変更と解約もそちらで行えます。", "你是在 {store} 订阅的，可以在那里更改或取消。", "{store}에서 구독하셨습니다. 변경과 해지도 그곳에서 할 수 있습니다."],
    "Subscribe to keep it after that day.": ["Abonnez-vous pour le garder après cette date.", "Abbonati per tenerlo anche dopo quel giorno.", "Mit einem Abo behalten Sie es auch danach.", "Suscríbete para conservarlo después de ese día.", "Subscreva para o manter depois desse dia.", "Neem een abonnement om het daarna te houden.", "その後も使い続けるには登録してください。", "订阅后，在那天之后仍可继续使用。", "그 이후에도 계속 이용하려면 구독하세요."],
    "Sign in first, so Premium also works on your other devices.": ["Connectez-vous d'abord : Premium fonctionnera aussi sur vos autres appareils.", "Prima accedi, così Premium funziona anche sugli altri tuoi dispositivi.", "Melden Sie sich zuerst an, dann gilt Premium auch auf Ihren anderen Geräten.", "Primero inicia sesión, así Premium funcionará también en tus otros dispositivos.", "Primeiro inicie sessão, para o Premium funcionar também nos seus outros dispositivos.", "Log eerst in, dan werkt Premium ook op je andere apparaten.", "先にサインインすると、ほかの端末でもPremiumを使えます。", "请先登录，这样 Premium 在你的其他设备上也能使用。", "먼저 로그인하면 다른 기기에서도 Premium을 이용할 수 있습니다."],
    "Choose how to pay": ["Choisissez votre formule", "Scegli come pagare", "Wählen Sie die Zahlweise", "Elige cómo pagar", "Escolha como pagar", "Kies hoe je betaalt", "お支払い方法を選択", "选择付费方式", "결제 방식 선택"],
    "Yearly": ["Annuel", "Annuale", "Jährlich", "Anual", "Anual", "Jaarlijks", "年額", "按年", "연간"],
    "Monthly": ["Mensuel", "Mensile", "Monatlich", "Mensual", "Mensal", "Maandelijks", "月額", "按月", "월간"],
    "First year {price}": ["Première année {price}", "Primo anno {price}", "Erstes Jahr {price}", "Primer año {price}", "Primeiro ano {price}", "Eerste jaar {price}", "初年度 {price}", "首年 {price}", "첫해 {price}"],
    "First month {price}": ["Premier mois {price}", "Primo mese {price}", "Erster Monat {price}", "Primer mes {price}", "Primeiro mês {price}", "Eerste maand {price}", "初月 {price}", "首月 {price}", "첫 달 {price}"],
    "One moment…": ["Un instant…", "Un momento…", "Einen Moment…", "Un momento…", "Um momento…", "Een moment…", "少々お待ちください…", "请稍候…", "잠시만요…"],
    "Subscribe": ["S'abonner", "Abbonati", "Abonnieren", "Suscribirse", "Subscrever", "Abonneren", "登録する", "订阅", "구독하기"],
    "You pay through {store}. The subscription renews by itself at {price} until you cancel. You can cancel at any time in the settings of {store}, at least 24 hours before it renews.": [
        "Vous payez via {store}. L'abonnement se renouvelle automatiquement à {price} jusqu'à ce que vous le résiliiez. Vous pouvez le résilier à tout moment dans les réglages de {store}, au moins 24 heures avant le renouvellement.",
        "Paghi tramite {store}. L'abbonamento si rinnova da solo a {price} finché non lo disdici. Puoi disdirlo in qualsiasi momento nelle impostazioni di {store}, almeno 24 ore prima del rinnovo.",
        "Sie bezahlen über {store}. Das Abo verlängert sich automatisch zu {price}, bis Sie kündigen. Sie können jederzeit in den Einstellungen von {store} kündigen, spätestens 24 Stunden vor der Verlängerung.",
        "Pagas a través de {store}. La suscripción se renueva automáticamente por {price} hasta que la canceles. Puedes cancelarla en cualquier momento en los ajustes de {store}, al menos 24 horas antes de la renovación.",
        "Paga através de {store}. A subscrição renova-se automaticamente por {price} até a cancelar. Pode cancelar a qualquer momento nas definições de {store}, pelo menos 24 horas antes da renovação.",
        "Je betaalt via {store}. Het abonnement wordt automatisch verlengd voor {price} tot je opzegt. Je kunt altijd opzeggen in de instellingen van {store}, minstens 24 uur voor de verlenging.",
        "お支払いは{store}を通じて行われます。解約するまで{price}で自動更新されます。{store}の設定からいつでも解約できます。更新の24時間前までに手続きしてください。",
        "你通过 {store} 付款。订阅会以 {price} 自动续订，直到你取消。你可以随时在 {store} 的设置中取消，请至少在续订前 24 小时操作。",
        "결제는 {store}을(를) 통해 이루어집니다. 해지할 때까지 {price}로 자동 갱신됩니다. {store} 설정에서 언제든지 해지할 수 있으며, 갱신 24시간 전까지 해지해야 합니다."],
    "The prices could not be loaded. Please check your connection.": ["Les prix n'ont pas pu être chargés. Vérifiez votre connexion.", "Non è stato possibile caricare i prezzi. Controlla la connessione.", "Die Preise konnten nicht geladen werden. Bitte prüfen Sie Ihre Verbindung.", "No se pudieron cargar los precios. Comprueba tu conexión.", "Não foi possível carregar os preços. Verifique a sua ligação.", "De prijzen konden niet worden geladen. Controleer je verbinding.", "価格を読み込めませんでした。接続を確認してください。", "无法加载价格，请检查网络连接。", "가격을 불러오지 못했습니다. 연결을 확인해 주세요."],
    "That did not work. Please try again. If you already paid, tap Restore purchases.": ["Cela n'a pas fonctionné. Réessayez. Si vous avez déjà payé, touchez Restaurer les achats.", "Non ha funzionato. Riprova. Se hai già pagato, tocca Ripristina acquisti.", "Das hat nicht geklappt. Bitte versuchen Sie es noch einmal. Wenn Sie schon bezahlt haben, tippen Sie auf Käufe wiederherstellen.", "No ha funcionado. Inténtalo de nuevo. Si ya has pagado, toca Restaurar compras.", "Não funcionou. Tente novamente. Se já pagou, toque em Restaurar compras.", "Dat is niet gelukt. Probeer het opnieuw. Heb je al betaald, tik dan op Aankopen herstellen.", "うまくいきませんでした。もう一度お試しください。お支払い済みの場合は「購入を復元」をタップしてください。", "操作未成功，请重试。如果你已付款，请点按“恢复购买”。", "처리되지 않았습니다. 다시 시도해 주세요. 이미 결제하셨다면 구매 복원을 누르세요."],
    "The payment went through. Premium opens here in a moment; if not, tap Restore purchases.": ["Le paiement est passé. Premium s'ouvre ici dans un instant ; sinon, touchez Restaurer les achats.", "Il pagamento è andato a buon fine. Premium si apre qui tra un momento; se non succede, tocca Ripristina acquisti.", "Die Zahlung ist erfolgt. Premium öffnet sich hier gleich; wenn nicht, tippen Sie auf Käufe wiederherstellen.", "El pago se ha realizado. Premium se abrirá aquí en un momento; si no, toca Restaurar compras.", "O pagamento foi efetuado. O Premium abre aqui dentro de momentos; se não abrir, toque em Restaurar compras.", "De betaling is gelukt. Premium opent hier zo; zo niet, tik op Aankopen herstellen.", "お支払いが完了しました。まもなくPremiumが開きます。開かない場合は「購入を復元」をタップしてください。", "付款已完成。Premium 很快会在这里开启；如果没有，请点按“恢复购买”。", "결제가 완료되었습니다. 곧 Premium이 열립니다. 열리지 않으면 구매 복원을 누르세요."],
    "Welcome to Premium.": ["Bienvenue dans Premium.", "Benvenuto in Premium.", "Willkommen bei Premium.", "Te damos la bienvenida a Premium.", "Boas-vindas ao Premium.", "Welkom bij Premium.", "Premiumへようこそ。", "欢迎使用 Premium。", "Premium에 오신 것을 환영합니다."],
    "No subscription was found for this {store} account.": ["Aucun abonnement trouvé pour ce compte {store}.", "Nessun abbonamento trovato per questo account {store}.", "Für dieses {store}-Konto wurde kein Abo gefunden.", "No se encontró ninguna suscripción para esta cuenta de {store}.", "Não foi encontrada nenhuma subscrição para esta conta {store}.", "Er is geen abonnement gevonden voor dit {store}-account.", "この{store}アカウントのサブスクリプションは見つかりませんでした。", "未找到此 {store} 账户的订阅。", "이 {store} 계정의 구독을 찾을 수 없습니다."],
    "Premium is back.": ["Premium est de retour.", "Premium è di nuovo attivo.", "Premium ist wieder da.", "Premium vuelve a estar activo.", "O Premium está de volta.", "Premium is weer actief.", "Premiumが復元されました。", "Premium 已恢复。", "Premium이 복원되었습니다."],
    "This does not stop your Premium subscription: cancel it in the store first.": ["Cela n'arrête pas votre abonnement Premium : résiliez-le d'abord dans la boutique.", "Questo non ferma il tuo abbonamento Premium: disdicilo prima nello store.", "Ihr Premium-Abo endet dadurch nicht: Kündigen Sie es zuerst im Store.", "Esto no detiene tu suscripción Premium: cancélala primero en la tienda.", "Isto não termina a sua subscrição Premium: cancele-a primeiro na loja.", "Je Premium-abonnement stopt hierdoor niet: zeg het eerst op in de store.", "これだけではPremiumの登録は停止されません。先にストアで解約してください。", "这不会停止你的 Premium 订阅，请先在商店中取消。", "이 작업으로 Premium 구독이 중지되지는 않습니다. 먼저 스토어에서 해지하세요."],
    "Manage": ["Gérer", "Gestisci", "Verwalten", "Gestionar", "Gerir", "Beheren", "管理", "管理", "관리"],
}
assert all(len(v) == len(LANGS) for v in T.values())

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

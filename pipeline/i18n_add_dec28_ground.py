"""One-off: translations for reading the ground (web/ground.js) and the label search, 28 December 2026.

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS   # fr it de es pt nl ja zh ko

T = {
 "Read the ground": ["Lire le terrain", "Leggere il terreno", "Das Gelände lesen", "Leer el terreno", "Ler o terreno", "Het terrein lezen", "土地を読む", "解读地形", "땅 읽기"],
 "Sun and shadow": ["Soleil et ombre", "Sole e ombra", "Sonne und Schatten", "Sol y sombra", "Sol e sombra", "Zon en schaduw", "日なたと日陰", "日照与阴影", "햇빛과 그늘"],
 "Cross-section": ["Coupe du terrain", "Sezione del terreno", "Geländeschnitt", "Corte del terreno", "Corte do terreno", "Dwarsdoorsnede", "地形断面", "地形剖面", "지형 단면"],
 "Geological map": ["Carte géologique", "Carta geologica", "Geologische Karte", "Mapa geológico", "Mapa geológico", "Geologische kaart", "地質図", "地质图", "지질도"],
 "Fly over {name} in 3D": ["Survoler {name} en 3D", "Sorvola {name} in 3D", "{name} in 3D überfliegen", "Sobrevolar {name} en 3D", "Sobrevoar {name} em 3D", "Vlieg in 3D over {name}", "{name}を3Dで飛ぶ", "3D 飞越 {name}", "{name} 3D로 비행하기"],
 "Read from the label": ["Lu sur l'étiquette", "Letto dall'etichetta", "Vom Etikett gelesen", "Leído en la etiqueta", "Lido no rótulo", "Van het etiket gelezen", "ラベルから読み取り", "从酒标识别", "라벨에서 읽음"],
 "This tool could not be loaded. Check your connection.": ["Cet outil n'a pas pu être chargé. Vérifiez votre connexion.", "Non è stato possibile caricare questo strumento. Controlla la connessione.", "Dieses Werkzeug konnte nicht geladen werden. Prüfen Sie Ihre Verbindung.", "No se pudo cargar esta herramienta. Comprueba tu conexión.", "Não foi possível carregar esta ferramenta. Verifique a ligação.", "Dit hulpmiddel kon niet worden geladen. Controleer je verbinding.", "このツールを読み込めませんでした。接続を確認してください。", "无法加载此工具，请检查网络连接。", "이 도구를 불러오지 못했습니다. 연결을 확인하세요."],
 "Clear sky, sun time: at 12:00 the sun stands highest. Shadows of hills up to 25 km away, not of trees or houses.": [
  "Ciel clair, heure solaire : à 12:00 le soleil est au plus haut. Ombres des reliefs jusqu'à 25 km, sans les arbres ni les maisons.",
  "Cielo sereno, ora solare: alle 12:00 il sole è nel punto più alto. Ombre dei rilievi fino a 25 km, non di alberi o case.",
  "Klarer Himmel, Sonnenzeit: Um 12:00 steht die Sonne am höchsten. Schatten von Bergen bis 25 km Entfernung, nicht von Bäumen oder Häusern.",
  "Cielo despejado, hora solar: a las 12:00 el sol está en lo más alto. Sombras de relieves hasta 25 km, no de árboles ni casas.",
  "Céu limpo, hora solar: às 12:00 o sol está no ponto mais alto. Sombras de relevos até 25 km, não de árvores ou casas.",
  "Heldere hemel, zonnetijd: om 12:00 staat de zon het hoogst. Schaduw van heuvels tot 25 km ver, niet van bomen of huizen.",
  "快晴、太陽時：12:00に太陽が最も高くなります。25 km先までの山の影を計算し、木や建物は含みません。",
  "晴空、太阳时：12:00 太阳最高。计算 25 km 以内山体的阴影，不含树木和房屋。",
  "맑은 하늘, 태양시: 12:00에 해가 가장 높습니다. 25 km 이내 산의 그림자이며 나무나 집은 포함하지 않습니다."],
 "more sun than flat ground": ["plus de soleil qu'un terrain plat", "più sole di un terreno piano", "mehr Sonne als ebener Boden", "más sol que un terreno llano", "mais sol do que terreno plano", "meer zon dan vlakke grond", "平地より日当たりが強い", "日照多于平地", "평지보다 햇빛이 많음"],
 "less": ["moins", "meno", "weniger", "menos", "menos", "minder", "弱い", "较少", "적음"],
 "in shade": ["à l'ombre", "in ombra", "im Schatten", "en sombra", "à sombra", "in de schaduw", "日陰", "阴影中", "그늘"],
 "Play the day": ["Voir la journée", "Mostra la giornata", "Tag abspielen", "Ver el día", "Ver o dia", "Speel de dag af", "一日を再生", "播放一天", "하루 재생"],
 "Pause": ["Pause", "Pausa", "Pause", "Pausa", "Pausa", "Pauze", "一時停止", "暂停", "일시정지"],
 "Hour": ["Heure", "Ora", "Stunde", "Hora", "Hora", "Uur", "時刻", "时间", "시각"],
 "Day": ["Jour", "Giorno", "Tag", "Día", "Dia", "Dag", "日", "日期", "날짜"],
 "Strength": ["Intensité", "Intensità", "Stärke", "Intensidad", "Intensidade", "Sterkte", "濃さ", "强度", "진하기"],
 "Zoom in to a slope to see the light on it.": ["Zoomez sur un coteau pour y voir la lumière.", "Avvicinati a un versante per vedere la luce.", "Zoomen Sie an einen Hang heran, um das Licht zu sehen.", "Acércate a una ladera para ver la luz.", "Aproxime-se de uma encosta para ver a luz.", "Zoom in op een helling om het licht te zien.", "斜面を拡大すると光が見えます。", "放大到一处山坡即可查看光照。", "경사면을 확대하면 빛이 보입니다."],
 "Reading the relief…": ["Lecture du relief…", "Lettura del rilievo…", "Relief wird gelesen…", "Leyendo el relieve…", "A ler o relevo…", "Reliëf wordt gelezen…", "地形を読み込み中…", "正在读取地形…", "지형을 읽는 중…"],
 "The path of the sun and the horizon seen from this point": ["La course du soleil et l'horizon vus de ce point", "Il percorso del sole e l'orizzonte visti da questo punto", "Der Lauf der Sonne und der Horizont von diesem Punkt aus", "El recorrido del sol y el horizonte vistos desde este punto", "O percurso do sol e o horizonte vistos deste ponto", "De baan van de zon en de horizon vanaf dit punt", "この地点から見た太陽の軌道と地平線", "从此处看到的太阳轨迹和地平线", "이 지점에서 본 태양의 경로와 지평선"],
 "The middle of the map": ["Le centre de la carte", "Il centro della mappa", "Die Mitte der Karte", "El centro del mapa", "O centro do mapa", "Het midden van de kaart", "地図の中心", "地图中心", "지도 중앙"],
 "{place}: direct sun from {a} to {b}, {h} hours.": ["{place} : soleil direct de {a} à {b}, {h} heures.", "{place}: sole diretto dalle {a} alle {b}, {h} ore.", "{place}: direkte Sonne von {a} bis {b}, {h} Stunden.", "{place}: sol directo de {a} a {b}, {h} horas.", "{place}: sol direto das {a} às {b}, {h} horas.", "{place}: directe zon van {a} tot {b}, {h} uur.", "{place}：直射日光 {a}〜{b}、{h}時間。", "{place}：直射阳光 {a} 至 {b}，共 {h} 小时。", "{place}: 직사광 {a}~{b}, {h}시간."],
 "{place}: no direct sun on this day.": ["{place} : pas de soleil direct ce jour-là.", "{place}: nessun sole diretto in questo giorno.", "{place}: an diesem Tag keine direkte Sonne.", "{place}: sin sol directo ese día.", "{place}: sem sol direto neste dia.", "{place}: geen directe zon op deze dag.", "{place}：この日は直射日光がありません。", "{place}：当天没有直射阳光。", "{place}: 이 날은 직사광이 없습니다."],
 "The hills take {h} hours.": ["Le relief en retire {h} heures.", "I rilievi ne tolgono {h} ore.", "Die Berge nehmen {h} Stunden.", "El relieve quita {h} horas.", "O relevo retira {h} horas.", "De heuvels nemen {h} uur weg.", "山が{h}時間分を遮ります。", "山体遮挡 {h} 小时。", "산이 {h}시간을 가립니다."],
 "No hill stands in the way.": ["Aucun relief ne fait obstacle.", "Nessun rilievo fa ostacolo.", "Kein Berg steht im Weg.", "Ningún relieve lo tapa.", "Nenhum relevo o tapa.", "Geen heuvel staat in de weg.", "遮る山はありません。", "没有山体遮挡。", "가리는 산이 없습니다."],
 "Click the map to read the rock at that point.": ["Cliquez sur la carte pour lire la roche à cet endroit.", "Clicca sulla mappa per leggere la roccia in quel punto.", "Klicken Sie auf die Karte, um das Gestein an dieser Stelle zu lesen.", "Haz clic en el mapa para leer la roca en ese punto.", "Clique no mapa para ler a rocha nesse ponto.", "Klik op de kaart om het gesteente op dat punt te lezen.", "地図をクリックすると、その地点の岩石が表示されます。", "点击地图查看该处的岩石。", "지도를 클릭하면 그 지점의 암석을 읽습니다."],
 "Colours follow the maps they come from, mostly the age of the rock: BRGM 1:50,000 in France from zoom 11, GeoCover in Switzerland from zoom 10, Macrostrat elsewhere.": [
  "Les couleurs sont celles des cartes d'origine, le plus souvent l'âge de la roche : BRGM au 1/50 000 en France à partir du zoom 11, GeoCover en Suisse à partir du zoom 10, Macrostrat ailleurs.",
  "I colori sono quelli delle carte d'origine, di solito l'età della roccia: BRGM 1:50.000 in Francia dallo zoom 11, GeoCover in Svizzera dallo zoom 10, Macrostrat altrove.",
  "Die Farben stammen aus den jeweiligen Karten, meist das Alter des Gesteins: BRGM 1:50 000 in Frankreich ab Zoom 11, GeoCover in der Schweiz ab Zoom 10, sonst Macrostrat.",
  "Los colores son los de los mapas de origen, casi siempre la edad de la roca: BRGM 1:50 000 en Francia desde el zoom 11, GeoCover en Suiza desde el zoom 10, Macrostrat en el resto.",
  "As cores são as dos mapas de origem, quase sempre a idade da rocha: BRGM 1:50 000 em França a partir do zoom 11, GeoCover na Suíça a partir do zoom 10, Macrostrat no resto.",
  "De kleuren zijn die van de bronkaarten, meestal de ouderdom van het gesteente: BRGM 1:50.000 in Frankrijk vanaf zoom 11, GeoCover in Zwitserland vanaf zoom 10, elders Macrostrat.",
  "色は元の地質図に従い、多くは岩石の年代を示します。フランスはBRGM 1:50,000（ズーム11以上）、スイスはGeoCover（ズーム10以上）、その他はMacrostrat。",
  "颜色沿用原始地质图，多表示岩石年代：法国为 BRGM 1:50,000（缩放 11 级起），瑞士为 GeoCover（10 级起），其他地区为 Macrostrat。",
  "색은 원본 지질도를 따르며 대체로 암석의 연대를 나타냅니다. 프랑스는 BRGM 1:50,000(줌 11부터), 스위스는 GeoCover(줌 10부터), 그 외는 Macrostrat입니다."],
 "Reading the geological map…": ["Lecture de la carte géologique…", "Lettura della carta geologica…", "Geologische Karte wird gelesen…", "Leyendo el mapa geológico…", "A ler o mapa geológico…", "Geologische kaart wordt gelezen…", "地質図を読み込み中…", "正在读取地质图…", "지질도를 읽는 중…"],
 "No geological unit is mapped at this point.": ["Aucune unité géologique n'est cartographiée à cet endroit.", "In questo punto non è mappata alcuna unità geologica.", "An dieser Stelle ist keine geologische Einheit kartiert.", "No hay ninguna unidad geológica cartografiada en este punto.", "Nenhuma unidade geológica está cartografada neste ponto.", "Op dit punt is geen geologische eenheid in kaart gebracht.", "この地点の地質単元は図示されていません。", "该处没有标绘的地质单元。", "이 지점에는 지질 단위가 표시되어 있지 않습니다."],
 "The geological map did not answer. Try again in a moment.": ["La carte géologique n'a pas répondu. Réessayez dans un instant.", "La carta geologica non ha risposto. Riprova tra un attimo.", "Die geologische Karte hat nicht geantwortet. Versuchen Sie es gleich noch einmal.", "El mapa geológico no respondió. Inténtalo de nuevo en un momento.", "O mapa geológico não respondeu. Tente de novo dentro de momentos.", "De geologische kaart antwoordde niet. Probeer het zo opnieuw.", "地質図が応答しませんでした。少し待ってからもう一度お試しください。", "地质图没有响应，请稍后再试。", "지질도가 응답하지 않았습니다. 잠시 후 다시 시도하세요."],
 "Not named": ["Sans nom", "Senza nome", "Ohne Namen", "Sin nombre", "Sem nome", "Zonder naam", "名称なし", "未命名", "이름 없음"],
 "Rock under the place": ["La roche sous le lieu", "La roccia sotto il luogo", "Das Gestein unter dem Ort", "La roca bajo el lugar", "A rocha sob o lugar", "Het gesteente onder de plek", "この場所の下の岩石", "此地之下的岩石", "이 장소 아래의 암석"],
 "Show the geological map": ["Afficher la carte géologique", "Mostra la carta geologica", "Geologische Karte zeigen", "Mostrar el mapa geológico", "Mostrar o mapa geológico", "Toon de geologische kaart", "地質図を表示", "显示地质图", "지질도 보기"],
 "Read at the centre of the place, in the words of the map.": ["Lu au centre du lieu, dans les termes de la carte.", "Letto al centro del luogo, con le parole della carta.", "In der Mitte des Ortes gelesen, in den Worten der Karte.", "Leído en el centro del lugar, con las palabras del mapa.", "Lido no centro do lugar, nas palavras do mapa.", "Gelezen in het midden van de plek, in de woorden van de kaart.", "場所の中心で読み取り、地質図の表記のまま掲載。", "读取于该地中心，沿用地质图原文。", "장소의 중심에서 읽었으며 지질도의 표현 그대로입니다."],
 "Read at {n} points inside the outline, in the words of the map.": ["Lu en {n} points à l'intérieur du contour, dans les termes de la carte.", "Letto in {n} punti dentro il contorno, con le parole della carta.", "An {n} Punkten innerhalb des Umrisses gelesen, in den Worten der Karte.", "Leído en {n} puntos dentro del contorno, con las palabras del mapa.", "Lido em {n} pontos dentro do contorno, nas palavras do mapa.", "Gelezen op {n} punten binnen de omtrek, in de woorden van de kaart.", "輪郭内の{n}地点で読み取り、地質図の表記のまま掲載。", "读取于轮廓内 {n} 个点，沿用地质图原文。", "윤곽 안 {n}개 지점에서 읽었으며 지질도의 표현 그대로입니다."],
 "{n} of {m} points": ["{n} points sur {m}", "{n} punti su {m}", "{n} von {m} Punkten", "{n} de {m} puntos", "{n} de {m} pontos", "{n} van {m} punten", "{m}地点中{n}", "{m} 点中的 {n} 点", "{m}개 지점 중 {n}"],
 "younger than {n} years": ["moins de {n} ans", "meno di {n} anni", "jünger als {n} Jahre", "menos de {n} años", "menos de {n} anos", "jonger dan {n} jaar", "{n}年前より新しい", "年龄小于 {n} 年", "{n}년 미만"],
 "{a} to {b} million years old": ["{a} à {b} millions d'années", "da {a} a {b} milioni di anni", "{a} bis {b} Millionen Jahre alt", "de {a} a {b} millones de años", "{a} a {b} milhões de anos", "{a} tot {b} miljoen jaar oud", "{a}〜{b}百万年前", "距今 {a} 至 {b} 百万年", "{a}~{b}백만 년 전"],
 "via {name}": ["via {name}", "tramite {name}", "über {name}", "vía {name}", "via {name}", "via {name}", "{name}経由", "经由 {name}", "{name} 제공"],
 "New line": ["Nouvelle ligne", "Nuova linea", "Neue Linie", "Nueva línea", "Nova linha", "Nieuwe lijn", "新しい線", "新线段", "새 선"],
 "Click where the line starts, then where it ends.": ["Cliquez au début de la ligne, puis à la fin.", "Clicca dove inizia la linea, poi dove finisce.", "Klicken Sie auf den Anfang der Linie, dann auf das Ende.", "Haz clic donde empieza la línea y luego donde termina.", "Clique onde a linha começa e depois onde acaba.", "Klik waar de lijn begint en daarna waar die eindigt.", "線の始点、次に終点をクリックしてください。", "先点击起点，再点击终点。", "선의 시작점을 클릭한 뒤 끝점을 클릭하세요."],
 "Now click where the line ends.": ["Cliquez maintenant à la fin de la ligne.", "Ora clicca dove finisce la linea.", "Klicken Sie nun auf das Ende der Linie.", "Ahora haz clic donde termina la línea.", "Clique agora onde a linha acaba.", "Klik nu waar de lijn eindigt.", "次に線の終点をクリックしてください。", "现在点击终点。", "이제 끝점을 클릭하세요."],
 "Measuring the ground…": ["Mesure du terrain…", "Misura del terreno…", "Gelände wird gemessen…", "Midiendo el terreno…", "A medir o terreno…", "Het terrein wordt gemeten…", "地形を計測中…", "正在测量地形…", "지형을 재는 중…"],
 "The line is too short. Click farther away.": ["La ligne est trop courte. Cliquez plus loin.", "La linea è troppo corta. Clicca più lontano.", "Die Linie ist zu kurz. Klicken Sie weiter weg.", "La línea es demasiado corta. Haz clic más lejos.", "A linha é demasiado curta. Clique mais longe.", "De lijn is te kort. Klik verder weg.", "線が短すぎます。もっと離れた場所をクリックしてください。", "线段太短，请点击更远处。", "선이 너무 짧습니다. 더 먼 곳을 클릭하세요."],
 "Height of the ground along the line": ["Altitude du terrain le long de la ligne", "Altitudine del terreno lungo la linea", "Höhe des Geländes entlang der Linie", "Altitud del terreno a lo largo de la línea", "Altitude do terreno ao longo da linha", "Hoogte van het terrein langs de lijn", "線に沿った標高", "沿线地面高程", "선을 따라 본 고도"],
 "{km} km, from {a} to {b} m. Heights drawn {f} times larger than lengths.": ["{km} km, de {a} à {b} m. Hauteurs dessinées {f} fois plus grandes que les longueurs.", "{km} km, da {a} a {b} m. Altezze disegnate {f} volte più grandi delle lunghezze.", "{km} km, von {a} bis {b} m. Höhen {f}-mal größer gezeichnet als Längen.", "{km} km, de {a} a {b} m. Alturas dibujadas {f} veces mayores que las longitudes.", "{km} km, de {a} a {b} m. Alturas desenhadas {f} vezes maiores do que os comprimentos.", "{km} km, van {a} tot {b} m. Hoogtes {f} keer groter getekend dan lengtes.", "{km} km、標高 {a}〜{b} m。高さは長さの{f}倍に強調しています。", "{km} km，海拔 {a} 至 {b} 米。高度放大为长度的 {f} 倍。", "{km} km, {a}~{b} m. 높이는 길이보다 {f}배 크게 그렸습니다."],
 "Previous place": ["Lieu précédent", "Luogo precedente", "Vorheriger Ort", "Lugar anterior", "Lugar anterior", "Vorige plek", "前の場所", "上一处", "이전 장소"],
 "Next place": ["Lieu suivant", "Luogo successivo", "Nächster Ort", "Lugar siguiente", "Lugar seguinte", "Volgende plek", "次の場所", "下一处", "다음 장소"],
 "Fly on": ["Continuer le vol", "Continua il volo", "Weiterfliegen", "Seguir el vuelo", "Continuar o voo", "Verder vliegen", "飛行を続ける", "继续飞行", "계속 비행"],
 "Open this place": ["Ouvrir ce lieu", "Apri questo luogo", "Diesen Ort öffnen", "Abrir este lugar", "Abrir este lugar", "Open deze plek", "この場所を開く", "打开此地", "이 장소 열기"],
}


def main():
    for i, lang in enumerate(LANGS):
        path = os.path.join(I18N, lang + ".json")
        raw = open(path, encoding="utf-8").read()
        d = json.loads(raw)
        for k, v in T.items():
            assert len(v) == len(LANGS), k
            d.setdefault(k, v[i])
        with open(path, "w", encoding="utf-8") as f:
            f.write(DUMP(d, raw))
        print(lang, len(d))


if __name__ == "__main__":
    main()

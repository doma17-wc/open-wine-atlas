"""One-off: translations for the key of the geological map (web/ground.js), 28 December 2026.

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS   # fr it de es pt nl ja zh ko

T = {
 "Colours": ["Couleurs", "Colori", "Farben", "Colores", "Cores", "Kleuren", "色", "颜色", "색"],
 "What the colours mean": ["Ce que signifient les couleurs", "Cosa significano i colori", "Was die Farben bedeuten", "Qué significan los colores", "O que significam as cores", "Wat de kleuren betekenen", "色の意味", "颜色的含义", "색의 의미"],
 "Rock types, same colours everywhere": ["Types de roche, mêmes couleurs partout", "Tipi di roccia, stessi colori ovunque", "Gesteinsarten, überall gleiche Farben", "Tipos de roca, mismos colores en todas partes", "Tipos de rocha, as mesmas cores em todo o lado", "Gesteentetypen, overal dezelfde kleuren", "岩石の種類（世界共通の色）", "岩石类型，全球统一颜色", "암석 유형, 어디서나 같은 색"],
 "Original maps": ["Cartes d'origine", "Carte originali", "Originalkarten", "Mapas originales", "Mapas originais", "Originele kaarten", "元の地質図", "原始地图", "원본 지도"],
 "Fifteen rock types with the same colour everywhere in the world. Each area is sorted by the words of its own geological map, so the detail varies: 1:50,000 in the wine areas of France, coarser in many other countries. Types that are not in view are dimmed.": [
  "Quinze types de roche, avec la même couleur partout dans le monde. Chaque zone est classée d'après les mots de sa propre carte géologique, le détail varie donc : 1/50 000 dans les vignobles de France, moins fin dans beaucoup d'autres pays. Les types absents de la vue sont estompés.",
  "Quindici tipi di roccia, con lo stesso colore in tutto il mondo. Ogni zona è classificata con le parole della propria carta geologica, quindi il dettaglio varia: 1:50.000 nelle zone viticole francesi, meno fine in molti altri paesi. I tipi non visibili sono attenuati.",
  "Fünfzehn Gesteinsarten mit derselben Farbe auf der ganzen Welt. Jedes Gebiet ist nach den Worten seiner eigenen geologischen Karte eingeteilt, die Genauigkeit ist also verschieden: 1:50.000 in den Weingebieten Frankreichs, gröber in vielen anderen Ländern. Arten, die nicht im Bild sind, sind abgeblendet.",
  "Quince tipos de roca con el mismo color en todo el mundo. Cada zona se clasifica con las palabras de su propio mapa geológico, así que el detalle varía: 1:50.000 en las zonas vinícolas de Francia, menos fino en muchos otros países. Los tipos que no están a la vista aparecen atenuados.",
  "Quinze tipos de rocha com a mesma cor em todo o mundo. Cada zona é classificada com as palavras do seu próprio mapa geológico, por isso o detalhe varia: 1:50.000 nas zonas vinícolas de França, menos fino em muitos outros países. Os tipos fora da vista aparecem esbatidos.",
  "Vijftien gesteentetypen met overal ter wereld dezelfde kleur. Elk gebied is ingedeeld met de woorden van zijn eigen geologische kaart, dus het detail verschilt: 1:50.000 in de wijngebieden van Frankrijk, grover in veel andere landen. Typen die niet in beeld zijn, zijn gedimd.",
  "世界中どこでも同じ色で示す15種類の岩石です。各地域はその地質図の記述に基づいて分類しているため、精度は異なります。フランスのワイン産地は5万分の1、他の多くの国ではより粗くなります。表示範囲にない種類は薄く表示されます。",
  "十五种岩石类型，全球使用同一颜色。每个地区按其自身地质图的文字分类，因此精细程度不同：法国葡萄酒产区为 1:50,000，许多其他国家较粗略。当前视图中没有的类型会变暗。",
  "전 세계에서 같은 색으로 나타낸 열다섯 가지 암석 유형입니다. 각 지역은 해당 지질도의 설명에 따라 분류하므로 정밀도가 다릅니다. 프랑스 와인 산지는 1:50,000이고 다른 많은 나라는 더 거칩니다. 화면에 없는 유형은 흐리게 표시됩니다."],
 "The world map of the rocks did not answer. Try again in a moment, or choose the original maps.": [
  "La carte mondiale des roches n'a pas répondu. Réessayez dans un instant ou choisissez les cartes d'origine.", "La carta mondiale delle rocce non ha risposto. Riprova tra un attimo o scegli le carte originali.",
  "Die Weltkarte der Gesteine hat nicht geantwortet. Versuchen Sie es gleich noch einmal oder wählen Sie die Originalkarten.", "El mapa mundial de las rocas no respondió. Inténtalo de nuevo en un momento o elige los mapas originales.",
  "O mapa mundial das rochas não respondeu. Tente de novo daqui a pouco ou escolha os mapas originais.", "De wereldkaart van de gesteenten gaf geen antwoord. Probeer het zo opnieuw of kies de originele kaarten.",
  "世界の岩石図が応答しませんでした。しばらくしてからもう一度試すか、元の地質図を選んでください。", "世界岩石图没有响应。请稍后重试，或选择原始地图。", "세계 암석 지도가 응답하지 않았습니다. 잠시 후 다시 시도하거나 원본 지도를 선택하세요."],
 "Limestone and dolomite": ["Calcaire et dolomie", "Calcare e dolomia", "Kalkstein und Dolomit", "Caliza y dolomía", "Calcário e dolomito", "Kalksteen en dolomiet", "石灰岩・苦灰岩", "石灰岩和白云岩", "석회암과 백운암"],
 "Marl and marly limestone": ["Marne et calcaire marneux", "Marna e calcare marnoso", "Mergel und Mergelkalk", "Marga y caliza margosa", "Marga e calcário margoso", "Mergel en mergelkalk", "泥灰岩・泥質石灰岩", "泥灰岩和泥质石灰岩", "이회암과 이회질 석회암"],
 "Clay and shale": ["Argile et argilite", "Argilla e argillite", "Ton und Tonstein", "Arcilla y lutita", "Argila e argilito", "Klei en kleisteen", "粘土・頁岩", "黏土和页岩", "점토와 셰일"],
 "Sand and sandstone": ["Sable et grès", "Sabbia e arenaria", "Sand und Sandstein", "Arena y arenisca", "Areia e arenito", "Zand en zandsteen", "砂・砂岩", "砂和砂岩", "모래와 사암"],
 "Gravel and conglomerate": ["Graves et conglomérat", "Ghiaia e conglomerato", "Kies und Konglomerat", "Grava y conglomerado", "Cascalho e conglomerado", "Grind en conglomeraat", "礫・礫岩", "砾石和砾岩", "자갈과 역암"],
 "Slope wash and scree": ["Colluvions et éboulis", "Colluvio e detrito", "Hangablagerungen und Schutt", "Coluvión y derrubios", "Colúvio e depósitos de encosta", "Hellingafzetting en puin", "崩積土・崖錐", "坡积物和岩屑", "붕적층과 애추"],
 "Loess and silt": ["Lœss et limon", "Loess e limo", "Löss und Schluff", "Loess y limo", "Loess e silte", "Löss en leem", "黄土・シルト", "黄土和粉砂", "뢰스와 실트"],
 "Glacial deposits": ["Dépôts glaciaires", "Depositi glaciali", "Gletscherablagerungen", "Depósitos glaciares", "Depósitos glaciares", "Gletsjerafzettingen", "氷河堆積物", "冰川沉积物", "빙하 퇴적물"],
 "Granite and similar rocks": ["Granite et roches proches", "Granito e rocce simili", "Granit und ähnliche Gesteine", "Granito y rocas similares", "Granito e rochas semelhantes", "Graniet en verwante gesteenten", "花崗岩など深成岩", "花岗岩及类似岩石", "화강암과 유사 암석"],
 "Schist, slate and gneiss": ["Schiste, ardoise et gneiss", "Scisto, ardesia e gneiss", "Schiefer und Gneis", "Esquisto, pizarra y gneis", "Xisto, ardósia e gnaisse", "Schist, leisteen en gneis", "片岩・粘板岩・片麻岩", "片岩、板岩和片麻岩", "편암, 점판암, 편마암"],
 "Volcanic rocks": ["Roches volcaniques", "Rocce vulcaniche", "Vulkanische Gesteine", "Rocas volcánicas", "Rochas vulcânicas", "Vulkanische gesteenten", "火山岩", "火山岩", "화산암"],
 "Gypsum and salt": ["Gypse et sel", "Gesso e sale", "Gips und Salz", "Yeso y sal", "Gesso e sal", "Gips en zout", "石膏・岩塩", "石膏和盐", "석고와 소금"],
 "Mixed or unnamed sediments": ["Sédiments mixtes ou non précisés", "Sedimenti misti o non precisati", "Gemischte oder nicht benannte Sedimente", "Sedimentos mixtos o sin precisar", "Sedimentos mistos ou não especificados", "Gemengde of niet benoemde sedimenten", "混合・未区分の堆積物", "混合或未注明的沉积物", "혼합 또는 미분류 퇴적물"],
 "Reading the colours…": ["Lecture des couleurs…", "Lettura dei colori…", "Farben werden gelesen…", "Leyendo los colores…", "A ler as cores…", "Kleuren worden gelezen…", "色を読み取り中…", "正在读取颜色…", "색을 읽는 중…"],
 "Each colour is read where it lies: the name is the rock the map gives at that spot. The same colour can mean another rock elsewhere.": [
  "Chaque couleur est lue là où elle se trouve : le nom est la roche que la carte indique à cet endroit. La même couleur peut désigner une autre roche ailleurs.",
  "Ogni colore è letto dove si trova: il nome è la roccia che la carta indica in quel punto. Lo stesso colore può indicare un'altra roccia altrove.",
  "Jede Farbe wird dort gelesen, wo sie liegt: Der Name ist das Gestein, das die Karte an dieser Stelle angibt. Anderswo kann dieselbe Farbe ein anderes Gestein bedeuten.",
  "Cada color se lee donde está: el nombre es la roca que el mapa indica en ese punto. El mismo color puede significar otra roca en otro lugar.",
  "Cada cor é lida onde está: o nome é a rocha que o mapa indica nesse ponto. A mesma cor pode significar outra rocha noutro lugar.",
  "Elke kleur wordt gelezen waar ze ligt: de naam is het gesteente dat de kaart op die plek aangeeft. Elders kan dezelfde kleur een ander gesteente betekenen.",
  "色はその場所で読み取り、名前は地質図がその地点に示す岩石です。同じ色でも別の場所では別の岩石を表すことがあります。",
  "每种颜色都在其所在位置读取：名称是地质图在该点标注的岩石。同一颜色在别处可能表示另一种岩石。",
  "각 색은 그 자리에서 읽으며, 이름은 지질도가 그 지점에 표시한 암석입니다. 같은 색이 다른 곳에서는 다른 암석을 뜻할 수 있습니다."],
 "The colours could not be read here. Click the map to read the rock at a point.": [
  "Les couleurs n'ont pas pu être lues ici. Cliquez sur la carte pour lire la roche en un point.", "Qui non è stato possibile leggere i colori. Clicca sulla mappa per leggere la roccia in un punto.",
  "Die Farben konnten hier nicht gelesen werden. Klicken Sie auf die Karte, um das Gestein an einem Punkt zu lesen.", "Aquí no se pudieron leer los colores. Haz clic en el mapa para leer la roca en un punto.",
  "Não foi possível ler as cores aqui. Clique no mapa para ler a rocha num ponto.", "De kleuren konden hier niet worden gelezen. Klik op de kaart om het gesteente op een punt te lezen.",
  "ここでは色を読み取れませんでした。地図をクリックすると、その地点の岩石を表示します。", "此处无法读取颜色。点击地图可查看该点的岩石。", "여기서는 색을 읽을 수 없습니다. 지도를 클릭하면 그 지점의 암석을 볼 수 있습니다."],
 "About these colours": ["À propos de ces couleurs", "Informazioni su questi colori", "Zu diesen Farben", "Acerca de estos colores", "Sobre estas cores", "Over deze kleuren", "これらの色について", "关于这些颜色", "이 색에 대하여"],
 "Geological map 1:50,000": ["Carte géologique 1/50 000", "Carta geologica 1:50.000", "Geologische Karte 1:50.000", "Mapa geológico 1:50.000", "Mapa geológico 1:50.000", "Geologische kaart 1:50.000", "5万分の1地質図", "1:50,000 地质图", "1:50,000 지질도"],
 "Chalk": ["Craie", "Craie", "Kreide", "Creta", "Cré", "Krijt", "白亜（チョーク）", "白垩", "백악"],
 "Limestone": ["Calcaire", "Calcare", "Kalkstein", "Caliza", "Calcário", "Kalksteen", "石灰岩", "石灰岩", "석회암"],
 "Marl": ["Marne", "Marna", "Mergel", "Marga", "Marga", "Mergel", "泥灰岩", "泥灰岩", "이회암"],
 "Clay": ["Argile", "Argilla", "Ton", "Arcilla", "Argila", "Klei", "粘土", "黏土", "점토"],
 "Silt": ["Limon", "Limo", "Schluff", "Limo", "Silte", "Leem", "シルト", "粉砂", "실트"],
 "Sand": ["Sable", "Sabbia", "Sand", "Arena", "Areia", "Zand", "砂", "砂", "모래"],
 "Sandstone": ["Grès", "Arenaria", "Sandstein", "Arenisca", "Arenito", "Zandsteen", "砂岩", "砂岩", "사암"],
 "Gravel": ["Graviers et galets", "Ghiaia", "Kies", "Grava", "Cascalho", "Grind", "礫", "砾石", "자갈"],
 "Dolomite": ["Dolomie", "Dolomia", "Dolomit", "Dolomía", "Dolomito", "Dolomiet", "苦灰岩", "白云岩", "백운암"],
 "Conglomerate": ["Conglomérat", "Conglomerato", "Konglomerat", "Conglomerado", "Conglomerado", "Conglomeraat", "礫岩", "砾岩", "역암"],
 "Breccia": ["Brèche", "Breccia", "Brekzie", "Brecha", "Brecha", "Breccie", "角礫岩", "角砾岩", "각력암"],
 "Molasse": ["Molasse", "Molassa", "Molasse", "Molasa", "Molasso", "Molasse", "モラッセ", "磨拉石", "몰라세"],
 "Flysch": ["Flysch", "Flysch", "Flysch", "Flysch", "Flysch", "Flysch", "フリッシュ", "复理石", "플리시"],
 "Loess": ["Lœss", "Loess", "Löss", "Loess", "Loess", "Löss", "レス（黄土）", "黄土", "뢰스"],
 "River deposits": ["Alluvions", "Depositi fluviali", "Flussablagerungen", "Depósitos fluviales", "Depósitos fluviais", "Rivierafzettingen", "河川堆積物", "河流沉积物", "하천 퇴적물"],
 "Slope wash": ["Colluvions", "Colluvio", "Hangablagerungen", "Coluvión", "Colúvio", "Hellingafzettingen", "崩積土", "坡积物", "붕적층"],
 "Scree": ["Éboulis", "Detrito di falda", "Hangschutt", "Derrubios", "Cascalheira de encosta", "Puinhelling", "崖錐", "岩屑", "애추"],
 "Moraine": ["Moraine", "Morena", "Moräne", "Morrena", "Moreia", "Morene", "モレーン", "冰碛", "빙퇴석"],
 "Granite": ["Granite", "Granito", "Granit", "Granito", "Granito", "Graniet", "花崗岩", "花岗岩", "화강암"],
 "Gneiss": ["Gneiss", "Gneiss", "Gneis", "Gneis", "Gnaisse", "Gneis", "片麻岩", "片麻岩", "편마암"],
 "Schist": ["Schiste", "Scisto", "Schiefer", "Esquisto", "Xisto", "Schist", "片岩", "片岩", "편암"],
 "Quartzite": ["Quartzite", "Quarzite", "Quarzit", "Cuarcita", "Quartzito", "Kwartsiet", "珪岩", "石英岩", "규암"],
 "Basalt": ["Basalte", "Basalto", "Basalt", "Basalto", "Basalto", "Basalt", "玄武岩", "玄武岩", "현무암"],
 "Rhyolite": ["Rhyolite", "Riolite", "Rhyolith", "Riolita", "Riólito", "Ryoliet", "流紋岩", "流纹岩", "유문암"],
 "Gypsum": ["Gypse", "Gesso", "Gips", "Yeso", "Gesso", "Gips", "石膏", "石膏", "석고"],
 "Flint": ["Silex", "Selce", "Feuerstein", "Sílex", "Sílex", "Vuursteen", "燧石", "燧石", "부싯돌"],
 "Peat": ["Tourbe", "Torba", "Torf", "Turba", "Turfa", "Veen", "泥炭", "泥炭", "이탄"],
 "Water": ["Eau", "Acqua", "Wasser", "Agua", "Água", "Water", "水域", "水域", "물"],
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

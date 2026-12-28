"""One-off: translations for the key of the geological map (web/ground.js), 28 December 2026.

Merges into web/i18n/<lang>.json without touching existing entries. Safe to rerun.
"""
import json
import os

from i18n_add_dec28 import DUMP, I18N, LANGS   # fr it de es pt nl ja zh ko

T = {
 "Colours on the map now": ["Les couleurs à l'écran", "I colori sulla mappa ora", "Farben auf der Karte", "Los colores en el mapa ahora", "As cores no mapa agora", "Kleuren nu op de kaart", "いま地図に見える色", "当前地图上的颜色", "지금 지도에 보이는 색"],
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

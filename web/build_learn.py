"""Public pages for reading: /learn/ (the lessons of the Study section) and /wine-quiz.

The lessons live in web/data/study.json and open inside the map app, where a search engine cannot read them. This writes the
same text as pages of their own. What is public here is exactly what the app shows without an account:
  until ALL_FROM   the first lesson of every path
  from ALL_FROM    every lesson (the plan of 16 December 2026: all lessons open to read when Premium opens)
Build again on or after that day (python3 web/build_web.py) and the other lessons appear on their own.
Called by build_pages.py, which passes its page template and its links.
"""
import json
import os
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
ALL_FROM = date(2027, 1, 12)

# lesson id: (address, title in search results, region of the map shown on the page)
PAGES = {
    "foundations-labels-law": ("how-to-read-a-wine-label", "How to read a wine label: AOC, DOCG, DO and AVA explained", None),
    "foundations-climate": ("wine-climate-and-weather", "Wine climates: cool, moderate, warm and what they do", None),
    "foundations-site": ("vineyard-site-soil-and-slope", "Vineyard site: slope, aspect, altitude and soil", None),
    "foundations-vine-year": ("grape-vine-growing-cycle", "The grape vine through the year, from budbreak to harvest", None),
    "foundations-winemaking": ("how-wine-is-made", "How wine is made: red, white and rosé", None),
    "foundations-special-wines": ("sparkling-sweet-and-fortified-wine-basics", "Sparkling, sweet and fortified wine: the basics", None),
    "bourgogne-overview": ("burgundy-wine-regions", "Burgundy wine regions and appellations explained", "g:FR/bourgogne"),
    "bourgogne-chablis": ("chablis-grand-cru-and-premier-cru", "Chablis explained: grand cru, premier cru and Petit Chablis", "g:FR/bourgogne/chablis-and-grand-auxerrois"),
    "bourgogne-cote-de-nuits": ("cote-de-nuits-villages-and-grands-crus", "Côte de Nuits: villages and grands crus from north to south", "g:FR/bourgogne/cote-de-nuits"),
    "bourgogne-cote-de-beaune": ("cote-de-beaune-villages-and-grands-crus", "Côte de Beaune: Corton, Meursault, Montrachet and more", "g:FR/bourgogne/cote-de-beaune"),
    "bourgogne-chalonnaise-maconnais": ("cote-chalonnaise-and-maconnais", "Côte Chalonnaise and Mâconnais: villages and wines", "g:FR/bourgogne/maconnais"),
    "bordeaux-overview": ("bordeaux-wine-regions", "Bordeaux wine regions: Left Bank, Right Bank and between", "g:FR/bordeaux"),
    "bordeaux-left-bank": ("left-bank-bordeaux", "Left Bank Bordeaux: the Médoc communes and 1855", "g:FR/bordeaux/medoc"),
    "bordeaux-graves-sauternes": ("graves-pessac-leognan-sauternes", "Graves, Pessac-Léognan and Sauternes explained", "g:FR/bordeaux/graves-and-sauternais"),
    "bordeaux-right-bank": ("right-bank-bordeaux", "Right Bank Bordeaux: Saint-Émilion, Pomerol, Fronsac", "g:FR/bordeaux/libournais"),
    "bordeaux-south-west": ("south-west-france-wine", "South West France wine: Cahors, Madiran, Jurançon", "g:FR/sud-ouest"),
    "north-france-champagne-region": ("champagne-region-and-grapes", "Champagne: the region, its villages and its grapes", "g:FR/champagne"),
    "north-france-champagne-method": ("types-of-champagne", "Types of Champagne: brut, blanc de blancs, vintage, rosé", "g:FR/champagne"),
    "north-france-alsace": ("alsace-wine", "Alsace wine: grapes, grands crus and late harvest", "g:FR/alsace"),
    "north-france-loire-west": ("western-loire-wine-muscadet-anjou-saumur", "Western Loire wine: Muscadet, Anjou and Saumur", "g:FR/vallee-de-la-loire"),
    "north-france-loire-centre": ("touraine-sancerre-pouilly-fume", "Touraine, Sancerre and Pouilly-Fumé explained", "g:FR/vallee-de-la-loire"),
    "rhone-south-northern-rhone": ("northern-rhone-wine", "Northern Rhône wine: Côte Rôtie to Cornas", "g:FR/vallee-du-rhone/northern-rhone"),
    "rhone-south-southern-rhone": ("southern-rhone-wine", "Southern Rhône wine: Châteauneuf-du-Pape and the crus", "g:FR/vallee-du-rhone"),
    "rhone-south-provence": ("provence-wine", "Provence wine: rosé, Bandol and the appellations", "g:FR/provence"),
    "rhone-south-languedoc": ("languedoc-wine", "Languedoc wine: appellations, crus and grapes", "g:FR/languedoc"),
    "rhone-south-roussillon-vdn": ("roussillon-and-vin-doux-naturel", "Roussillon and vin doux naturel explained", "g:FR/roussillon"),
    "italy-law-climate": ("doc-vs-docg-italian-wine-law", "DOC, DOCG and IGT: Italian wine law explained", "g:IT"),
    "italy-piemonte": ("piedmont-wine-barolo-barbaresco", "Piedmont wine: Barolo, Barbaresco, Barbera and more", "g:IT/piemonte"),
    "italy-toscana": ("tuscany-wine-chianti-brunello", "Tuscany wine: Chianti Classico, Brunello, Bolgheri", "g:IT/toscana"),
    "italy-veneto": ("veneto-wine-valpolicella-soave-prosecco", "Veneto wine: Valpolicella, Soave and Prosecco", "g:IT/veneto"),
    "italy-north-east": ("alto-adige-trentino-friuli-wine", "Alto Adige, Trentino and Friuli wine explained", "g:IT"),
    "italy-south-islands": ("southern-italy-sicily-sardinia-wine", "Southern Italy, Sicily and Sardinia: the wines", "g:IT"),
    "iberia-spain-law": ("crianza-reserva-gran-reserva", "Crianza, Reserva, Gran Reserva: Spanish wine terms", "g:ES"),
    "iberia-rioja-navarra": ("rioja-and-navarra-wine", "Rioja and Navarra: zones, grapes and styles", "g:ES"),
    "iberia-duero-northwest": ("ribera-del-duero-rias-baixas-wine", "Ribera del Duero, Rueda, Rías Baixas and the north-west", "g:ES"),
    "iberia-catalunya-mediterranean": ("priorat-cava-and-catalan-wine", "Priorat, Cava and the Spanish Mediterranean", "g:ES"),
    "iberia-jerez": ("sherry-types-explained", "Sherry explained: fino, amontillado, oloroso and PX", "g:ES/andalucia"),
    "iberia-portugal": ("portuguese-wine-regions", "Portuguese wine regions: Douro, Port, Vinho Verde, Dão", "g:PT"),
    "germany-austria-law": ("german-wine-labels-explained", "German wine labels explained: Prädikat, VDP, trocken", "g:DE"),
    "germany-austria-mosel": ("mosel-wine", "Mosel wine: slate, Riesling and the great sites", "g:DE"),
    "germany-austria-rhine": ("rheingau-rheinhessen-pfalz-nahe", "The Rhine regions: Rheingau, Rheinhessen, Pfalz, Nahe", "g:DE"),
    "germany-austria-reds-and-beyond": ("spatburgunder-german-pinot-noir", "Spätburgunder and Germany beyond the Rhine", "g:DE"),
    "germany-austria-austria": ("austrian-wine-regions", "Austrian wine regions: Wachau, Kamptal, Burgenland", "g:AT"),
    "usa-law": ("what-is-an-ava-wine", "What is an AVA? American wine labels explained", "g:US"),
    "usa-napa": ("napa-valley-avas", "Napa Valley AVAs explained: mountain and valley floor", "us-ava-napa_valley"),
    "usa-sonoma": ("sonoma-county-avas", "Sonoma County AVAs and the North Coast explained", "g:US/CA"),
    "usa-central-coast": ("california-central-coast-wine", "California's Central Coast: Paso Robles to Santa Barbara", "g:US/CA"),
    "usa-north": ("oregon-washington-new-york-wine", "Oregon, Washington and New York wine explained", "g:US"),
    "southern-australia": ("australian-wine-regions", "Australian wine regions and styles explained", "g:AU"),
    "southern-new-zealand": ("new-zealand-wine-regions", "New Zealand wine regions: Marlborough to Central Otago", "g:NZ"),
    "southern-south-africa": ("south-african-wine-regions", "South African wine regions and Wine of Origin", "g:ZA"),
    "southern-chile": ("chilean-wine-regions", "Chilean wine regions between the Andes and the Pacific", "g:CL"),
    "southern-argentina": ("argentina-wine-regions", "Argentina wine regions: Mendoza, Salta, Patagonia", "g:AR"),
    "vine-wine-vine-year": ("vine-growth-cycle-in-detail", "The vine growth cycle in detail", None),
    "vine-wine-climate-site": ("climate-and-site-in-detail", "Climate and site: how they shape the grape", None),
    "vine-wine-vineyard": ("vineyard-management", "Vineyard management: training, pruning, yields", None),
    "vine-wine-white-rose": ("white-and-rose-winemaking", "White and rosé winemaking step by step", None),
    "vine-wine-red-maturation": ("red-winemaking-and-maturation", "Red winemaking and maturation step by step", None),
    "sparkling-sweet-fortified-traditional": ("traditional-method-sparkling-wine", "Traditional method sparkling wine, step by step", None),
    "sparkling-sweet-fortified-tank": ("tank-method-charmat-sparkling-wine", "Tank method and other sparkling wine methods", None),
    "sparkling-sweet-fortified-sweet": ("how-sweet-wine-is-made", "How sweet wine is made: noble rot, ice wine, passito", None),
    "sparkling-sweet-fortified-port-madeira": ("port-and-madeira", "Port and Madeira explained: styles and ageing", "g:PT"),
    "sparkling-sweet-fortified-sherry-vdn": ("fortified-wine-sherry-and-vin-doux-naturel", "Fortified wine: sherry, vins doux naturels and more", None),
    "central-east-switzerland": ("swiss-wine-regions", "Swiss wine regions: Valais, Vaud, Ticino and more", "g:CH"),
    "central-east-hungary": ("hungarian-wine-tokaj-eger-villany", "Hungarian wine: Tokaj, Eger and Villány", "g:HU"),
    "central-east-greece": ("greek-wine-regions", "Greek wine regions: Santorini, Naoussa, Nemea", "g:GR"),
    "central-east-balkans": ("slovenia-croatia-balkan-wine", "Slovenia, Croatia and the Balkans: the wines", "g:HR"),
    "central-east-caucasus": ("georgian-wine-and-the-caucasus", "Georgian wine and the Caucasus: qvevri and Saperavi", "g:GE"),
}
# one question from the first lesson of each path, which is open to everyone
QUIZ_TITLE = "Wine quiz: 13 questions on regions, grapes and labels"


def plain(intro):
    """The search line of a lesson: its intro, without "This lesson explains" where the rest stands on its own."""
    for start in ("This lesson explains ", "This lesson covers "):
        if intro.startswith(start) and " then " not in intro:
            t = intro[len(start):]
            return t[:1].upper() + t[1:]
    return intro


def build(page, write, link, by_id, url_of, figure, esc, clip, site, today=None):
    """Writes the pages, returns [(path, changefreq, priority)] for the sitemap and the lessons per map region."""
    d = json.load(open(os.path.join(HERE, "data", "study.json"), encoding="utf-8"))
    everything = (today or date.today()) >= ALL_FROM
    lessons = [(p, i, l) for p in d["paths"] for i, l in enumerate(p["lessons"])]
    missing = [l["id"] for _, _, l in lessons if l["id"] not in PAGES]
    assert not missing, f"lessons without an address in build_learn.py: {missing}"
    shown = [(p, i, l) for p, i, l in lessons if everything or i == 0]
    is_open = {l["id"] for _, _, l in shown}
    path_of = lambda lid: "/learn/" + PAGES[lid][0]
    out, by_region = [], {}

    for p, i, l in shown:
        slug, title, region = PAGES[l["id"]]
        path = path_of(l["id"])
        if region:
            by_region.setdefault(region, []).append((path, title))
        b = [f'<div class="crumbs"><a href="/learn/">Learn</a> › {esc(p["title"])}</div>',
             f'<div class="eyebrow">{esc(p["title"])} · Lesson {i + 1} of {len(p["lessons"])} · {l["minutes"]} min</div>',
             f'<h1>{esc(l["title"])}</h1><p class="lead">{esc(l["intro"])}</p>']
        if region:
            b.append(figure(region))
        for s in l["sections"]:
            b.append(f'<h2>{esc(s["h"])}</h2>' + "".join(f"<p>{esc(x)}</p>" for x in s["p"]))
            pl = [x for x in s.get("places") or [] if x in by_id]
            if pl:
                b.append('<p class="note">On the map: ' + " · ".join(link(x) for x in pl) + "</p>")
        if l.get("key"):
            b.append('<h2>Remember</h2><ul class="key">' + "".join(f"<li>{esc(k)}</li>" for k in l["key"]) + "</ul>")
        b.append("<h2>Test yourself</h2>" + "".join(
            f'<details class="q"><summary>{esc(q["q"])}</summary><p><b>{esc(q["options"][q["answer"]])}.</b> {esc(q["explain"])}</p></details>'
            for q in l["questions"][:5]))
        b.append(f'<a class="cta" href="/?study=1&amp;from=learn">Study {esc(p["title"])} on the map →</a>')
        sib = [x for x in p["lessons"] if x is not l and x["id"] in is_open]
        if sib:
            b.append(f'<h2>More lessons: {esc(p["title"])}</h2><ul class="cols">' + "".join(f'<li><a href="{path_of(x["id"])}">{esc(x["title"])}</a></li>' for x in sib) + "</ul>")
        b.append('<p class="note">Written by Open Wine Atlas (CC BY 4.0) and checked against official specifications and standard references in October 2026. '
                 'Rules change. Found something out of date? Write to <a href="mailto:hello@openwineatlas.com">hello@openwineatlas.com</a>.</p>')
        ld = [{"@context": "https://schema.org", "@type": ["Article", "LearningResource"], "headline": title, "description": l["intro"], "url": site + path,
               "inLanguage": "en", "learningResourceType": "Lesson", "timeRequired": f"PT{l['minutes']}M", "license": "https://creativecommons.org/licenses/by/4.0/",
               "author": {"@id": site + "/#org", "@type": "Organization", "name": "Open Wine Atlas", "url": site + "/"},
               "publisher": {"@id": site + "/#org"}, "isPartOf": {"@id": site + "/#website"}},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "Learn", "item": site + "/learn/"},
                  {"@type": "ListItem", "position": 2, "name": l["title"], "item": site + path}]}]
        write(path, page(title if len(title) > 42 else title + " | Open Wine Atlas", clip(plain(l["intro"])), path, "\n".join(b), ld))
        out.append((path, "monthly", "0.8"))

    # ---------- the quiz: one question per path, answers on the page
    qs = []
    for p in d["paths"]:
        l = p["lessons"][0]
        q = next((q for q in l["questions"] if len(q["q"]) < 120), l["questions"][0])
        qs.append((p, l, q))
    rows = "".join(
        f'<fieldset class="wq" data-a="{q["answer"]}"><legend><span class="eyebrow">{n} · {esc(p["title"])}</span>{esc(q["q"])}</legend>'
        + "".join(f'<button type="button">{esc(o)}</button>' for o in q["options"])
        + f'<details><summary>Show the answer</summary><p><b>{esc(q["options"][q["answer"]])}.</b> {esc(q["explain"])} '
          f'<a href="{path_of(l["id"])}">Read the lesson: {esc(l["title"])}</a></p></details></fieldset>' for n, (p, l, q) in enumerate(qs, 1))
    body = (f'<div class="crumbs"><a href="/learn/">Learn</a></div><h1>Wine quiz</h1><p class="lead">{len(qs)} questions on wine regions, grapes, labels and winemaking, '
            "one from each study path of the atlas. Pick an answer and see why it is right.</p>"
            f'<div id="wq">{rows}</div><p class="score" id="wqs" role="status" hidden></p>'
            '<a class="cta" href="/?study=1&amp;from=quiz">More quizzes on the map →</a>'
            '<p class="note">On the map you also find places by their outline, sort them from north to south and guess a region from its clues.</p>'
            "<script>(function(){var f=[].slice.call(document.querySelectorAll('.wq')),done=0,ok=0,s=document.getElementById('wqs');"
            "f.forEach(function(q){var b=[].slice.call(q.querySelectorAll('button')),a=+q.dataset.a;b.forEach(function(x,i){x.onclick=function(){"
            "if(q.classList.contains('done'))return;q.classList.add('done');b[a].classList.add('ok');if(i!==a)x.classList.add('no');else ok++;done++;"
            "b.forEach(function(y){y.disabled=true});q.querySelector('details').open=true;s.hidden=false;"
            "s.textContent=done<f.length?ok+' of '+done+' right so far':'You got '+ok+' of '+f.length+' right.'}})})})();</script>")
    write("/wine-quiz", page(QUIZ_TITLE.replace("13", str(len(qs))), f"A wine quiz with {len(qs)} questions on regions, grapes, labels and winemaking. Every answer comes with a short explanation and a lesson to read.",
                             "/wine-quiz", body, [{"@context": "https://schema.org", "@type": "Quiz", "name": "Wine quiz", "url": site + "/wine-quiz", "inLanguage": "en",
                                                   "about": {"@type": "Thing", "name": "Wine"}, "isPartOf": {"@id": site + "/#website"}, "publisher": {"@id": site + "/#org", "@type": "Organization", "name": "Open Wine Atlas"}}]))
    out.append(("/wine-quiz", "monthly", "0.9"))

    # ---------- the index
    secs = []
    for p in d["paths"]:
        ls = [l for l in p["lessons"] if l["id"] in is_open]
        if ls:
            secs.append(f'<h2>{esc(p["title"])}</h2><p>{esc(p["summary"])}</p><ul class="cols">' + "".join(
                f'<li><a href="{path_of(l["id"])}">{esc(l["title"])}</a><span class="k">{l["minutes"]} min</span></li>' for l in ls) + "</ul>")
    write("/learn/", page("Learn about wine: regions, grapes and labels explained", "Short wine lessons on regions, grapes, labels and winemaking, each tied to places you can open on the map. Checked against official sources.",
                          "/learn/", '<h1>Learn wine where it grows</h1><p class="lead">Short lessons on the wine regions of the world, on grapes, labels and winemaking. Each one links to the places it talks about.</p>'
                          '<p><a class="cta" href="/wine-quiz">Take the wine quiz →</a> <a class="cta ghost" href="/certifications">Compare wine certifications →</a></p>' + "".join(secs)))
    out.append(("/learn/", "weekly", "0.9"))
    print(f"learn: {len(shown)} of {len(lessons)} lessons public{'' if everything else ', the others from ' + ALL_FROM.isoformat()}, wine quiz")
    return out, by_region

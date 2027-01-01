"""Phone-size screenshots of the atlas app for feature carousels.

    python3 shots.py --repo MAIN_CHECKOUT --libs LIBS_DIR --out SHOTS_DIR [--scene NAME ...] [--stub SUPABASE_STUB_JS]

Each scene is written to SHOTS_DIR/<scene>.png at 390x844 CSS pixels, device scale 2 (780x1688).
Scenes: see SCENES below (`--list` prints them). Without --scene all scenes are taken.
The app runs from MAIN_CHECKOUT/web on a local server; no outside network is used.
"""
import argparse
import asyncio
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import owa  # noqa: E402

W, H, SCALE = 390, 844, 2
NOW = int(time.time() * 1000)


def study_state(atlas, path_id="north-france", n_due=6):
    """A study record as the app keeps it after a few days of use: lesson questions answered, some due again today."""
    p = atlas.path(path_id)
    keys = ["l:" + l["id"] + ":" + q["id"] for l in p["lessons"][:2] for q in l["questions"]]
    cards = {}
    for i, k in enumerate(keys):
        due = NOW - 3600_000 if i < n_due else NOW + (i % 5 + 1) * 864e5
        cards[k] = {"b": 1 if i < n_due else 2, "n": 1, "ok": 0 if i < n_due else 1, "due": int(due), "last": NOW - 864e5}
    days = [time.strftime("%Y-%m-%d", time.localtime(time.time() - d * 86400)) for d in (3, 2, 1)]
    return {"cards": cards, "done": {p["lessons"][0]["id"]: NOW - 2 * 864e5},
            "stats": {"answered": len(keys), "right": len(keys) - n_due, "days": days}, "today": {"d": "", "n": 0}}


async def open_dash(pg, tab):
    await pg.evaluate("(t) => window.OWA.openDash(t)", tab)
    await pg.wait_for_timeout(1800)


async def click(pg, sel, wait=1500):
    await pg.locator(sel).first.click()
    await pg.wait_for_timeout(wait)


async def answer_right(pg, atlas):
    """Click the right option of the lesson question on screen (looked up in study.json)."""
    qtext = (await pg.inner_text("#quiz .qz-q")).strip()
    for _, _, q in atlas.questions.values():
        if q["q"] == qtext:
            await pg.locator(f'#quiz [data-opt="{q["answer"]}"]').click()
            await pg.wait_for_timeout(2500)
            return
    raise RuntimeError("question not found in study.json: " + qtext)


async def first_mc_with_place(pg, atlas, title_sel="#quiz .qz-q"):
    """Skip ahead (by answering) until a lesson question tied to a place is on screen."""
    for _ in range(8):
        qtext = (await pg.inner_text(title_sel)).strip()
        hit = next((q for _, _, q in atlas.questions.values() if q["q"] == qtext), None)
        if hit and hit.get("place"):
            return hit
        await answer_right(pg, atlas)
        await pg.locator('#quiz [data-qz="next"]').click()
        await pg.wait_for_timeout(2500)
    return None



async def s_lang_sheet_it(pg, a):
    await _sheet(pg, "it-eupdo-PDO-IT-A1389", 8000)


async def s_lang_sheet_fr(pg, a):
    await _sheet(pg, "fr-inao-a222", 8000)


async def s_lang_sheet_es(pg, a):
    await _sheet(pg, "es-eupdo-PDO-ES-A0117", 8000)


async def s_lang_sheet_ja(pg, a):
    await _sheet(pg, "fr-eupdo-PDO-FR-A1359", 8000)


async def s_lang_sheet_de(pg, a):
    await _sheet(pg, "de-eupdo-PDO-DE-A1270", 8000)


async def s_lang_menu(pg, a):
    await _sheet(pg, "fr-inao-a222", 8000)
    await pg.evaluate("document.querySelector('.sheet')?.classList.remove('open')")
    await pg.wait_for_timeout(600)
    await pg.locator("#miniLang:visible, #langBtn:visible").first.click()
    await pg.wait_for_timeout(1500)


# each scene: (description, storage, async function(pg, atlas))
async def s_study_hub(pg, a):
    await open_dash(pg, "study")


async def s_study_path(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]')


async def s_study_lesson(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]')
    await click(pg, '[data-st-lesson="bourgogne-overview"]')
    await pg.evaluate("document.querySelector('.st-lesson .st-places')?.scrollIntoView({block:'end'})")
    await pg.wait_for_timeout(500)


async def s_lesson_fly(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]')
    await click(pg, '[data-st-lesson="bourgogne-overview"]')
    await click(pg, '.st-lesson [data-go="fr-inao-a182"]', 6000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_quiz_question(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]')
    await click(pg, '[data-st-lesson="bourgogne-overview"]')
    await click(pg, '[data-st-quiz="bourgogne-overview"]', 4000)
    await first_mc_with_place(pg, a)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_quiz_answered(pg, a):
    await s_quiz_question(pg, a)
    await answer_right(pg, a)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_map_quiz(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]')
    await click(pg, '[data-st-map="bourgogne"]', 6000)
    for _ in range(10):  # a "find it on the map" question shows the hint line
        if await pg.locator("#quiz .qz-hint").count():
            break
        await pg.locator("#quiz [data-opt], #quiz [data-qz=giveup]").first.click()
        await pg.wait_for_timeout(1500)
        await pg.locator('#quiz [data-qz="next"]').click()
        await pg.wait_for_timeout(3500)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_study_paths(pg, a):
    await open_dash(pg, "study")
    await pg.evaluate("document.querySelector('.st-paths')?.scrollIntoView({block:'start'})")
    await pg.wait_for_timeout(400)


async def s_review_hub(pg, a):
    await open_dash(pg, "study")
    await pg.evaluate("document.querySelector('.st-review')?.scrollIntoView({block:'start'})")
    await pg.wait_for_timeout(400)


async def s_review_quiz(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st="review"]', 4500)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_place(pg, a):
    await pg.evaluate("location.hash = 'fr-inao-a165'")
    await pg.wait_for_timeout(7000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1000)


async def s_compare(pg, a):
    await pg.evaluate("location.hash = 'vs:fr-inao-a222,fr-inao-a191'")
    await pg.wait_for_timeout(9000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(3000)
    # the drawing needs the outlines loaded; open the pair again now that the tiles are in
    await pg.evaluate("location.hash = 'vs:fr-inao-a222,fr-inao-a191,'")
    await pg.wait_for_timeout(6000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(2000)
    print("set-shapes:", await pg.evaluate("(() => { const e = document.getElementById('set-shapes'); return e ? [e.hidden, e.innerHTML.length] : null })()"))
    await pg.evaluate("document.getElementById('set-shapes')?.scrollIntoView({block:'end'})")
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_notebook(pg, a):
    await open_dash(pg, "notebook")


async def _pair(pg, a, b, end=True):
    """Two places side by side: the pair page with the outlines drawn at the same scale."""
    await pg.evaluate("(h) => { location.hash = h }", f"vs:{a},{b}")
    await pg.wait_for_timeout(9000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(3000)
    await pg.evaluate("(h) => { location.hash = h }", f"vs:{a},{b},")
    await pg.wait_for_timeout(6000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(2000)
    if end:
        await pg.evaluate("document.getElementById('set-shapes')?.scrollIntoView({block:'end'})")
        await pg.wait_for_timeout(1500)


async def s_pair_rc_vougeot(pg, a):
    await _pair(pg, "fr-inao-a222", "fr-inao-a162")


async def s_pair_rc_vougeot_top(pg, a):
    await _pair(pg, "fr-inao-a222", "fr-inao-a162", end=False)


async def s_pair_rc_romanee(pg, a):
    await _pair(pg, "fr-inao-a222", "fr-inao-a190")


async def s_pair_rc_montrachet(pg, a):
    await _pair(pg, "fr-inao-a222", "fr-inao-a207")


async def s_rc_top(pg, a):
    await _sheet(pg, "fr-inao-a222", 8000)


async def s_saved(pg, a):
    for pid in ["fr-inao-a207", "fr-inao-a211", "fr-inao-d443"]:
        await pg.evaluate("(h) => location.hash = h", pid)
        await pg.wait_for_timeout(10000)
        await pg.evaluate(owa.IDLE)
        await pg.wait_for_timeout(2500)
        b = pg.locator('.sheet [data-act="save"]').first
        if await b.get_attribute("aria-pressed") != "true":
            await b.click()
            await pg.wait_for_timeout(2500)
    await open_dash(pg, "saved")


async def s_producer(pg, a):
    await pg.locator("#q").click()
    await pg.locator("#q").type("Comtes Lafon", delay=40)
    await pg.wait_for_timeout(3500)
    await pg.locator("#results [data-producer], #results li").first.click()
    await pg.wait_for_timeout(8000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


def note_seed():
    return [{"id": "n1", "at": "2026-10-20T18:10:00.000Z", "up": "2026-10-20T18:10:00.000Z",
             "title": "Chablis grand crus: soils and exposures",
             "body": "Seven climats on one hillside, right bank of the Serein.\nLes Clos is the largest.\nKimmeridgian marl: Upper Jurassic, small fossil oysters.",
             "tags": ["wset3", "burgundy"], "placeId": "fr-inao-a147", "place": "Chablis Grand Cru", "country": "FR", "lat": 47.822, "lon": 3.803},
            {"id": "n2", "at": "2026-10-19T17:00:00.000Z", "up": "2026-10-19T17:00:00.000Z",
             "title": "Corton: the only red grand cru of the Côte de Beaune", "body": "The other grands crus of the Côte de Beaune are white.",
             "tags": ["wset3", "burgundy"], "placeId": "fr-inao-a165", "place": "Corton", "country": "FR", "lat": 47.073, "lon": 4.863}]


async def _sheet(pg, pid, wait=7000):
    await pg.evaluate("(h) => location.hash = h", pid)
    await pg.wait_for_timeout(wait)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1200)


async def s_deep_grandcru(pg, a):
    await _sheet(pg, "fr-inao-a222")


async def s_deep_preview(pg, a):
    await _sheet(pg, "fr-inao-d455")
    await pg.evaluate("document.querySelector('.deep-note')?.scrollIntoView({block:'end'})")
    await pg.wait_for_timeout(800)


async def s_deep_wall(pg, a):
    await _sheet(pg, "fr-inao-d1267")
    await pg.evaluate("document.querySelector('.deep-wall')?.scrollIntoView({block:'center'})")
    await pg.wait_for_timeout(800)


async def s_deep_map(pg, a):
    await _sheet(pg, "fr-inao-a241", 8000)
    await pg.evaluate("document.querySelector('.sheet')?.classList.remove('open')")
    await pg.wait_for_timeout(800)


async def s_deep_lesson(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]', 1800)
    await click(pg, '[data-st-lesson]', 1800)


async def s_games(pg, a):
    await open_dash(pg, "study")
    await pg.evaluate("document.querySelector('.gm-head')?.scrollIntoView({block:'start'})")
    await pg.wait_for_timeout(600)


async def _game(pg, gid, path="bourgogne", wait=6000):
    await open_dash(pg, "study")
    await pg.evaluate("(p) => { const s = document.getElementById('gm-scope'); if (s) { s.value = p; s.dispatchEvent(new Event('change', {bubbles: true})); } }", path)
    await pg.wait_for_timeout(1500)
    await click(pg, f'[data-gm="{gid}"]', wait)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1500)


async def s_game_odd(pg, a):
    await _game(pg, "odd")


async def s_game_order(pg, a):
    await _game(pg, "order")


async def s_game_chain(pg, a):
    await _game(pg, "chain")


async def s_game_sprint(pg, a):
    await _game(pg, "sprint", wait=8000)


async def s_game_clues(pg, a):
    await _game(pg, "clues")


async def s_game_blitz(pg, a):
    await _game(pg, "blitz")


async def s_space_head(pg, a):
    await open_dash(pg, "study")
    await click(pg, '[data-st-path="bourgogne"]', 2000)


async def s_space_places(pg, a):
    await s_space_head(pg, a)
    await click(pg, '[data-rs-tab="places"]', 2000)
    await pg.evaluate("document.querySelector('.rs-tabs')?.scrollIntoView({block:'start'})")
    await pg.wait_for_timeout(600)


async def s_light_dash(pg, a):
    await open_dash(pg, "study")
    await click(pg, "#dashTheme", 1500)


async def s_light_place(pg, a):
    await s_light_dash(pg, a)
    await _sheet(pg, "fr-inao-a165", 8000)


async def s_certs(pg, a):
    base = pg.url.rsplit("/", 1)[0]
    await pg.goto(base + "/certifications.html", wait_until="domcontentloaded")
    await pg.wait_for_timeout(2500)


async def s_certs_table(pg, a):
    await s_certs(pg, a)
    await pg.evaluate("document.querySelector('table')?.scrollIntoView({block:'start'})")
    await pg.wait_for_timeout(800)


async def herm_sheet(pg, heading=None, expand=True):
    """Hermitage place sheet, expanded, scrolled so the section titled `heading` sits near the top."""
    await pg.evaluate("location.hash = 'fr-inao-a282'")
    await pg.wait_for_timeout(7000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(800)
    if expand:
        btn = pg.locator('button[aria-label="Expand"]:visible').first
        if await btn.count():
            await btn.click()
            await pg.wait_for_timeout(1200)
    if heading:
        await pg.evaluate("""(h) => { const b = document.getElementById('sh-body');
            const e = [...b.querySelectorAll('h3')].find(x => x.innerText.toUpperCase().startsWith(h));
            if (!e) throw new Error('no section ' + h);
            b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 12; }""", heading)
        await pg.wait_for_timeout(1500)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(600)


async def s_herm_top(pg, a):
    await herm_sheet(pg, None, expand=False)


async def s_herm_terrain(pg, a):
    await herm_sheet(pg, "TERRAIN")


async def s_herm_climate(pg, a):
    await herm_sheet(pg, "CLIMATE")


async def s_herm_vintages(pg, a):
    await herm_sheet(pg, "VINTAGES")


async def s_herm_soil(pg, a):
    await herm_sheet(pg, "SOIL")


async def s_herm_wines(pg, a):
    await herm_sheet(pg, "WINES IN")


async def s_herm_producers(pg, a):
    await herm_sheet(pg, "PRODUCERS")


async def s_herm_where(pg, a):
    await herm_sheet(pg, "WHERE IT IS")


async def s_beaujolais_top(pg, a):
    """Beaujolais place sheet, collapsed, with its outline on the map above."""
    await pg.evaluate("location.hash = 'fr-inao-a1032'")
    await pg.wait_for_timeout(7000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(800)


async def _records(pg, scope="ALL", card=None):
    """Records tab (Today > Records), scope ALL or a country code, scrolled so the card titled `card` sits near the top."""
    await open_dash(pg, "records")
    await pg.wait_for_timeout(1500)
    if scope != "ALL":
        await pg.evaluate("""(sc) => { const s = document.getElementById('rec-cc'); s.value = sc; s.dispatchEvent(new Event('change', {bubbles: true})); }""", scope)
        await pg.wait_for_timeout(1800)
    if card:
        await pg.evaluate("""(h) => { const e = [...document.querySelectorAll('.rec-card h3')].find(x => x.innerText.trim().toUpperCase() === h);
            if (!e) throw new Error('no card ' + h); e.closest('.rec-card').scrollIntoView({block: 'start'}); }""", card)
        await pg.wait_for_timeout(900)


async def s_rec_head(pg, a):
    await _records(pg)


async def s_rec_fr_steep(pg, a):
    await _records(pg, "FR", "STEEPEST")


async def s_rec_steep(pg, a):
    await _records(pg, "ALL", "STEEPEST")


async def s_rec_high(pg, a):
    await _records(pg, "ALL", "HIGHEST")


async def s_rec_north(pg, a):
    await _records(pg, "ALL", "FARTHEST NORTH")


async def s_rec_small(pg, a):
    await _records(pg, "ALL", "SMALLEST")


async def s_rec_rangen(pg, a):
    await _sheet(pg, "fr-inao-a1220", 8000)


async def s_rec_rangen_chips(pg, a):
    await _sheet(pg, "fr-inao-a1220", 8000)
    btn = pg.locator('button[aria-label="Expand"]:visible').first
    if await btn.count():
        await btn.click()
        await pg.wait_for_timeout(1200)
    await pg.evaluate("""() => { const e = document.getElementById('rec-sec'); if (!e || e.hidden) throw new Error('no records on sheet');
        const b = document.getElementById('sh-body'); b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 12; }""")
    await pg.wait_for_timeout(1200)


async def s_rec_rangen_map(pg, a):
    await _sheet(pg, "fr-inao-a1220", 8000)
    await pg.evaluate("document.querySelector('.sheet')?.classList.remove('open')")
    await pg.wait_for_timeout(1500)


async def _wines_sheet(pg, pid, heading="WINES IN"):
    """A place sheet, expanded, scrolled to the section titled `heading`."""
    await _sheet(pg, pid, 7000)
    btn = pg.locator('button[aria-label="Expand"]:visible').first
    if await btn.count():
        await btn.click()
        await pg.wait_for_timeout(1200)
    await pg.evaluate("""(h) => { const b = document.getElementById('sh-body');
        const e = [...b.querySelectorAll('h3')].find(x => x.innerText.toUpperCase().startsWith(h));
        if (!e) throw new Error('no section ' + h + ' in ' + [...b.querySelectorAll('h3')].map(x => x.innerText).join(' / '));
        b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 12; }""", heading)
    await pg.wait_for_timeout(1500)


async def s_hengst_top(pg, a):
    await _sheet(pg, "fr-inao-a1202", 8000)


async def s_hengst_wines(pg, a):
    await _wines_sheet(pg, "fr-inao-a1202")


async def s_canelli(pg, a):
    await _sheet(pg, "it-eupdo-PDO-IT-02810", 8000)


# the study set (data-ss-open) sits on the private Study dashboard: never show it before it is public
async def s_ciro(pg, a):
    await _sheet(pg, "it-eupdo-PDO-IT-03209", 8000)


async def s_conneaut(pg, a):
    await _sheet(pg, "us-ava-conneaut_creek", 8000)


async def _sheet_row(pg, pid, text, off=180):
    """A place sheet, expanded, scrolled so the row whose label starts with `text` sits `off` px below the top of the sheet."""
    await _sheet(pg, pid, 8000)
    btn = pg.locator('button[aria-label="Expand"]:visible').first
    if await btn.count():
        await btn.click()
        await pg.wait_for_timeout(1200)
    await pg.evaluate("""([t, off]) => { const b = document.getElementById('sh-body');
        const e = [...b.querySelectorAll('th, td, dt, div, span')].find(x => x.children.length === 0 && x.innerText.trim().startsWith(t));
        if (!e) throw new Error('no row ' + t);
        b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - off; }""", [text, off])
    await pg.wait_for_timeout(1500)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(600)


async def s_margaux_sea(pg, a):
    await _sheet_row(pg, "fr-inao-a52", "To the sea")


async def s_margaux_eu(pg, a):
    await _sheet_row(pg, "fr-inao-a52", "On the EU register since", 30)


async def s_vouvray_eu(pg, a):
    await _sheet_row(pg, "fr-inao-a119", "On the EU register since")


async def s_suggest(pg, a):
    """The Suggest a correction form of a place sheet (Margaux), with the note on how suggestions reach the team."""
    await _sheet(pg, "fr-inao-a52", 8000)
    await pg.evaluate("() => document.getElementById('suggestHere').click()")
    await pg.wait_for_timeout(2000)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(600)


async def s_verzenay_top(pg, a):
    await _sheet(pg, "fr-champ-51613", 8000)


async def s_napa_deep(pg, a):
    await _sheet(pg, "us-ava-oakville", 10000)


async def s_napa_map(pg, a):
    await _sheet(pg, "us-ava-oakville", 10000)
    await pg.evaluate("document.querySelector('.sheet')?.classList.remove('open')")
    await pg.wait_for_timeout(1500)
    await pg.evaluate(owa.IDLE)
    await pg.wait_for_timeout(1000)


async def s_label_search(pg, a):
    await pg.locator("#q").click()
    await pg.locator("#q").type("Vieilles Vignes Clos de Vougeot Grand Cru 2019", delay=30)
    await pg.wait_for_timeout(3500)


SCENES = {
    "margaux-sea": ("Place sheet: Margaux, distance to the sea (open coast, Dec 2026)", None, s_margaux_sea),
    "margaux-eu": ("Place sheet: Margaux, on the EU register since", None, s_margaux_eu),
    "vouvray-eu": ("Place sheet: Vouvray, on the EU register since", None, s_vouvray_eu),
    "suggest": ("Suggest a correction form (Margaux), by email", None, s_suggest),
    "verzenay-top": ("Place sheet: Verzenay grand cru village, top", None, s_verzenay_top),
    "hengst-top": ("Place sheet: Alsace grand cru Hengst", None, s_hengst_top),
    "hengst-wines": ("Place sheet: Hengst, wines in the specification (white and red)", None, s_hengst_wines),
    "canelli": ("Place sheet: Canelli DOCG", None, s_canelli),
    "ciro": ("Place sheet: Cirò Classico DOCG", None, s_ciro),
    "conneaut": ("Place sheet: Conneaut Creek AVA", None, s_conneaut),
    "study-hub": ("Study tab: stats, review, the ten paths", "study", s_study_hub),
    "study-paths": ("The list of study paths", "study", s_study_paths),
    "study-path": ("Burgundy path: drills and lessons", "study", s_study_path),
    "study-lesson": ("A lesson with its place buttons", "study", s_study_lesson),
    "lesson-fly": ("The map after a place button in a lesson", "study", s_lesson_fly),
    "quiz-question": ("A lesson quiz question over the map", "study", s_quiz_question),
    "quiz-answered": ("The same question answered, place outlined", "study", s_quiz_answered),
    "map-quiz": ("Map quiz: find the place on the map", "study", s_map_quiz),
    "review-hub": ("Review box with cards due", "study", s_review_hub),
    "review-quiz": ("A review session", "study", s_review_quiz),
    "place": ("A place sheet (Chablis Grand Cru Les Clos)", None, s_place),
    "compare": ("Romanée-Conti and La Tâche at the same scale", None, s_compare),
    "pair-rc-vougeot": ("Pair page: Romanée-Conti and Clos de Vougeot, shapes at the same scale", None, s_pair_rc_vougeot),
    "pair-rc-vougeot-top": ("Pair page: Romanée-Conti and Clos de Vougeot, the top", None, s_pair_rc_vougeot_top),
    "pair-rc-romanee": ("Pair page: Romanée-Conti and La Romanée, shapes at the same scale", None, s_pair_rc_romanee),
    "pair-rc-montrachet": ("Pair page: Romanée-Conti and Montrachet, shapes at the same scale", None, s_pair_rc_montrachet),
    "rc-top": ("Place sheet: Romanée-Conti, top", None, s_rc_top),
    "notebook": ("Notebook with notes pinned to places", "notes", s_notebook),
    "saved": ("Saved places", None, s_saved),
    "producer": ("A producer and where its wines are made", None, s_producer),
    "deep-grandcru": ("Burgundy Deep: a grand cru sheet, open to all (Romanée-Conti)", None, s_deep_grandcru),
    "deep-preview": ("Burgundy Deep: a free preview sheet (Les Amoureuses, place 1 of 3)", None, s_deep_preview),
    "deep-wall": ("Burgundy Deep: the wall after 3 free places (Cros Parantoux)", "deep3", s_deep_wall),
    "napa-deep": ("Napa and Sonoma Deep Region: Oakville sheet (Dec 2026)", None, s_napa_deep),
    "napa-map": ("Napa and Sonoma Deep Region: Oakville on the map with vineyard fields", None, s_napa_map),
    "label-search": ("Search reads a whole wine label", None, s_label_search),
    "deep-map": ("Burgundy Deep: Vosne-Romanée climats on the map", None, s_deep_map),
    "deep-lesson": ("Burgundy study path: first lesson", None, s_deep_lesson),
    "games": ("Study tab: the six games", "study", s_games),
    "game-odd": ("Game: odd one out (Burgundy)", "study", s_game_odd),
    "game-order": ("Game: put them in order (Burgundy)", "study", s_game_order),
    "game-chain": ("Game: higher or lower (Burgundy)", "study", s_game_chain),
    "game-sprint": ("Game: find it on the map (Burgundy)", "study", s_game_sprint),
    "game-clues": ("Game: guess from the clues (Burgundy)", "study", s_game_clues),
    "game-blitz": ("Game: true or false in 60 seconds (Burgundy)", "study", s_game_blitz),
    "space-head": ("Study space of a region: header and tabs (Burgundy)", "study", s_space_head),
    "space-places": ("Study space: the Places checklist (Burgundy)", "study", s_space_places),
    "light-dash": ("Light theme: the study tab in light", "study", s_light_dash),
    "light-place": ("Light theme: a place sheet (Corton) on the Paper map", "study", s_light_place),
    "certs": ("Wine certifications compared: the public page", None, s_certs),
    "beaujolais-top": ("Place sheet: Beaujolais, collapsed, outline on the map", None, s_beaujolais_top),
    "herm-top": ("Place sheet: Hermitage, top with the atlas note", None, s_herm_top),
    "herm-where": ("Place sheet: Hermitage, where it is", None, s_herm_where),
    "herm-terrain": ("Place sheet: Hermitage, terrain (elevation, slope, aspect)", None, s_herm_terrain),
    "herm-climate": ("Place sheet: Hermitage, climate and vintages", None, s_herm_climate),
    "herm-vintages": ("Place sheet: Hermitage, vintage scores", None, s_herm_vintages),
    "herm-soil": ("Place sheet: Hermitage, soil", None, s_herm_soil),
    "herm-wines": ("Place sheet: Hermitage, wines in the specification", None, s_herm_wines),
    "herm-producers": ("Place sheet: Hermitage, producers", None, s_herm_producers),
    "certs-table": ("Wine certifications compared: the table", None, s_certs_table),
    "rec-head": ("Records: the top of the tab (whole world)", None, s_rec_head),
    "rec-fr-steep": ("Records: France, steepest", None, s_rec_fr_steep),
    "rec-steep": ("Records: whole world, steepest", None, s_rec_steep),
    "rec-high": ("Records: whole world, highest", None, s_rec_high),
    "rec-north": ("Records: whole world, farthest north", None, s_rec_north),
    "rec-small": ("Records: whole world, smallest", None, s_rec_small),
    "rec-rangen": ("Place sheet: Alsace grand cru Rangen", None, s_rec_rangen),
    "rec-rangen-chips": ("Place sheet: Rangen, its records chips", None, s_rec_rangen_chips),
    "rec-rangen-map": ("Map: Rangen above Thann, sheet closed", None, s_rec_rangen_map),
    "lang-it-barolo": ("Interface in Italian: Barolo place sheet", "lang:it", s_lang_sheet_it),
    "lang-fr-rc": ("Interface in French: Romanée-Conti place sheet", "lang:fr", s_lang_sheet_fr),
    "lang-es-rioja": ("Interface in Spanish: Rioja place sheet", "lang:es", s_lang_sheet_es),
    "lang-ja-champagne": ("Interface in Japanese: Champagne place sheet", "lang:ja", s_lang_sheet_ja),
    "lang-de-mosel": ("Interface in German: Mosel place sheet", "lang:de", s_lang_sheet_de),
    "lang-menu": ("The language menu (English interface)", None, s_lang_menu),
}


async def run(a):
    from playwright.async_api import async_playwright
    atlas = owa.Atlas(a.repo)
    try:
        pair = owa.pair_runner(atlas.repo, a.libs)
    except Exception as e:  # no node or npm: the compare scene then lacks the same-scale picture
        print("api/pair not available:", e, file=sys.stderr)
        pair = None
    srv, base = owa.serve(atlas.web, pair)
    os.makedirs(a.out, exist_ok=True)
    names = a.scene or list(SCENES)
    try:
        async with async_playwright() as p:
            br = await owa.launch(p)
            for name in names:
                desc, seed, fn = SCENES[name]
                storage = {}
                if seed == "study":
                    storage["study"] = study_state(atlas)
                if seed == "deep3":
                    storage["deep.bourgogne"] = ["fr-inao-d455", "fr-inao-d597", "fr-inao-d1076"]
                if seed == "notes":
                    storage["notes"] = note_seed()
                if seed and seed.startswith("lang:"):
                    storage["lang"] = seed[5:]
                pg = await owa.atlas_page(br, base, a.libs, W, H, SCALE, mobile=True, storage=storage, supabase_stub=a.stub)
                errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                await pg.goto(f"{base}/index.html", wait_until="domcontentloaded")
                await owa.wait_atlas(pg, 2500)
                await fn(pg, atlas)
                out = os.path.join(a.out, name + ".png")
                await pg.screenshot(path=out)
                print(out, ("errors: " + "; ".join(errs)) if errs else "")
                await pg.close()
            await br.close()
    finally:
        srv.shutdown()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, help="checkout of main (has web/ and api/fonts)")
    ap.add_argument("--libs", required=True, help="folder with maplibre-gl and pmtiles (installed with npm if missing)")
    ap.add_argument("--out", default="shots")
    ap.add_argument("--scene", action="append", choices=list(SCENES))
    ap.add_argument("--stub", default=None, help="optional fake supabase-js for signed-in screens")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list:
        for k, v in SCENES.items():
            print(f"{k:15} {v[0]}")
        return
    asyncio.run(run(a))


if __name__ == "__main__":
    main()

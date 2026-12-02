"""Builds issue 001 of the Atlas Letter (the introduction) in its two versions, as email HTML and plain text.

  001-founding  Founding Members
  001-optin     accounts that ticked the Atlas Letter box and hold no Founding spot

Writes web/letters/<id>.html and <id>.txt: the letter function reads them from the site when it sends. {{unsub}} stays in the output: the letter function fills it in.
"""
import os

HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "web", "letters")
os.makedirs(HERE, exist_ok=True)
SITE = "https://www.openwineatlas.com"
UTM = "utm_source=letter&utm_medium=email&utm_campaign=001"
SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif"
SERIF = "Georgia,'Times New Roman',serif"
INK, MUTED, LINE, PANEL, GOLD, COPPER = "#1a1a1c", "#6b665d", "#e3ded3", "#f7f4ee", "#8a6a12", "#a3562a"

SUBJECT = "Why we built Open Wine Atlas"
PREHEADER = "And one question for you."

def label(t, c): return f'<p style="margin:0 0 10px;font:600 12px {SANS};letter-spacing:1.6px;text-transform:uppercase;color:{c}">{t}</p>'
def p(t, extra=""): return f'<p style="margin:0 0 14px;font:16px/1.6 {SANS};color:{INK};{extra}">{t}</p>'
def h2(t, size=28): return f'<h2 style="margin:0 0 12px;font:400 {size}px/1.15 {SERIF};color:{INK}">{t}</h2>'
def button(t, href): return (f'<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background:{INK}">'
                             f'<a href="{href}" style="display:inline-block;padding:13px 22px;font:600 16px {SANS};color:#ffffff;text-decoration:none">{t} &rarr;</a></td></tr></table>')
def rows(items):
    out = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
    for i, (a, b) in enumerate(items):
        last = f"border-bottom:1px solid {LINE};" if i == len(items) - 1 else ""
        out += (f'<tr><td style="padding:14px 0;border-top:1px solid {LINE};{last}"><p style="margin:0;font:600 16px/1.5 {SANS};color:{INK}">{a}</p>'
                f'<p style="margin:0;font:15px/1.55 {SANS};color:{MUTED}">{b}</p></td></tr>')
    return out + "</table>"
def box(inner, border=LINE, bg=PANEL): return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                                               f'<td style="padding:26px;border:1px solid {border};border-radius:12px;background:{bg}">{inner}</td></tr></table>')
def gap(n=36): return f'<div style="height:{n}px;line-height:{n}px;font-size:1px">&nbsp;</div>'

TODAY = [("Explore 5,407 wine places in 46 countries", "Appellations, crus and single vineyards with their official outlines, rules and sources."),
         ("Read the land", "Relief, altitude, slope and exposure for every place. The part no textbook map can show."),
         ("Study with it", "Quizzes, flashcards and study paths, plus your own notes pinned to the map.")]
OPEN = [("A discussion on every place", "Each region, wine and vineyard on the map has its own thread. Ask, answer, share what you know."),
        ("Study forums", "Find people preparing for the same exam and work through it together."),
        ("Wine Passport", "Your public profile: what you study, the places you have explored, the wines you have tasted and where they come from.")]
STORY = [
    "Anyone who has studied wine knows the feeling. You open the book and the map is ten years old. The appellation you need was redrawn last spring. The rule you are trying to learn sits in a decree, in another language, on a government website nobody told you about.",
    "I have sat many wine exams, and that was the hardest part. Not the tasting. Not the theory. Finding out what is true today.",
    "The information exists. Official registers publish the boundaries. Wine laws set the grapes, the yields and the ageing. Elevation models describe every slope. It is all public. It is just scattered, technical and hard to reach.",
    "So we started putting it in one place. One map, built from official open sources, that anyone can open. Students, sommeliers, people in the trade, and people who simply want to understand what is in their glass and where it comes from.",
    "That is the mission, and it is in the name. Open knowledge about wine. The map is free to explore and it will stay that way."]
BRINGS = "A region of the month and the story behind its borders. The place members saved most that week. Questions to test yourself. What is new on the map. Short, and only when there is something worth your time."
FOUNDING_OFFER = "The first 1,000 members get a numbered Founding badge, for good, and first access to every new tool. It costs nothing. More than 370 spots are already taken."

def build(founding):
    why = ("You receive this because you reserved a Founding spot and asked for emails about new tools."
           if founding else "You receive this because you asked for the Atlas Letter in your atlas account.")
    thanks = "You hold one of the first 1,000 Founding spots. Thank you for being here this early." if founding else "Thank you for being here this early."
    b = []
    b.append(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
             f'<td style="padding-bottom:16px;border-bottom:1px solid {LINE};font:600 12px {SANS};letter-spacing:1.6px;text-transform:uppercase;color:{INK}">Open Wine Atlas</td>'
             f'<td align="right" style="padding-bottom:16px;border-bottom:1px solid {LINE};font:12px {SANS};color:{MUTED}">The Atlas Letter &middot; No. 1</td></tr></table>')
    b.append(gap())
    b.append(label("Welcome", GOLD))
    b.append(f'<h1 style="margin:0 0 14px;font:400 40px/1.1 {SERIF};color:{INK}">Wine knowledge should be <em>easy to find.</em></h1>')
    b.append(p("This is the first Atlas Letter. Before the stories and the maps, a short word on why Open Wine Atlas exists.", "font-size:18px;"))
    b.append(gap(22))
    b += [p(t) for t in STORY]
    b.append(gap(22))
    b.append(label("What you can do today", COPPER) + rows(TODAY) + gap(16) + button("Open the atlas", f"{SITE}/?{UTM}"))
    b.append(gap())
    b.append(label("Now open", GOLD) + h2("The forums are open.") + rows(OPEN)
             + f'<p style="margin:12px 0 0;font:14px/1.55 {SANS};color:{MUTED}">More on the forums and the Passport in the next letter. '
               f'<a href="{SITE}/forum" style="color:{MUTED}">Open the forums</a></p>')
    b.append(gap())
    if not founding:
        b.append(box(label("Founding Members", COPPER) + h2("Your Founding spot is still free to take.") + p(FOUNDING_OFFER)
                     + button("Reserve my Founding spot", f"{SITE}/founding?from=letter&{UTM}"), border=INK, bg="#ffffff"))
        b.append(gap())
    b.append(box(label("One question for you", GOLD) + h2("Are you studying for an exam? Which one?")
                 + p("Just reply to this email. One line is enough. If you are not studying, tell us what brought you here. Every answer is read, and it decides what we build next.", "margin-bottom:0;")))
    b.append(gap())
    b.append(label("Test yourself", COPPER) + h2("Can you solve this week's questions?", 26)
             + p("A few minutes on the regions, straight from the map. No sign-up needed to start.") + button("Try them on the atlas", f"{SITE}/?study=1&{UTM}"))
    b.append(gap())
    b.append(label("What this letter will bring", GOLD) + p(BRINGS) + p(thanks)
             + f'<p style="margin:0;font:400 22px {SERIF};color:{INK}">Stefano</p><p style="margin:0;font:14px {SANS};color:{MUTED}">Open Wine Atlas</p>')
    b.append(gap())
    foot = [
        "Open Wine Atlas is independent. No sponsored places, no paid rankings. Outlines come from official open registers.",
        "For adults of legal age. This letter is about tasting, geography and study.",
        f'{why} <a href="{{{{unsub}}}}" style="color:{MUTED}">Unsubscribe</a> &middot; <a href="{SITE}/privacy" style="color:{MUTED}">Privacy</a>',
        "Stefano from the Wine Atlas &middot; Wolserstrasse 72, 8912 Obfelden, Switzerland"]
    b.append("".join(f'<p style="margin:0 0 10px;font:13px/1.55 {SANS};color:{MUTED}">{t}</p>' for t in foot))
    html = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<meta name="color-scheme" content="light"><meta name="robots" content="noindex"><title>{SUBJECT}</title></head>'
            f'<body style="margin:0;padding:0;background:#ffffff">'
            f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#ffffff">{PREHEADER}</div>'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff"><tr><td align="center">'
            f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tr>'
            f'<td style="padding:36px 24px 44px">{"".join(b)}</td></tr></table></td></tr></table></body></html>')
    lines = ["OPEN WINE ATLAS. The Atlas Letter, No. 1", "", "Wine knowledge should be easy to find.", "",
             "This is the first Atlas Letter. Before the stories and the maps, a short word on why Open Wine Atlas exists.", ""]
    for t in STORY: lines += [t, ""]
    lines += ["WHAT YOU CAN DO TODAY"] + [f"- {a}. {b_}" for a, b_ in TODAY] + [f"Open the atlas: {SITE}/?{UTM}", "",
              "NOW OPEN: THE FORUMS"] + [f"- {a}. {b_}" for a, b_ in OPEN] + [f"More on the forums and the Passport in the next letter. {SITE}/forum", ""]
    if not founding:
        lines += ["YOUR FOUNDING SPOT IS STILL FREE TO TAKE", FOUNDING_OFFER, f"Reserve it: {SITE}/founding?from=letter&{UTM}", ""]
    lines += ["ONE QUESTION FOR YOU", "Are you studying for an exam? Which one? Just reply to this email. One line is enough.", "",
              "CAN YOU SOLVE THIS WEEK'S QUESTIONS?", f"Try them on the atlas: {SITE}/?study=1&{UTM}", "",
              "WHAT THIS LETTER WILL BRING", BRINGS, "", thanks, "", "Stefano", "Open Wine Atlas", "", "--",
              "Open Wine Atlas is independent. No sponsored places, no paid rankings.", "For adults of legal age.",
              why, "Unsubscribe: {{unsub}}", "Stefano from the Wine Atlas, Wolserstrasse 72, 8912 Obfelden, Switzerland"]
    return html, "\n".join(lines)

for name, f in (("001-founding", True), ("001-optin", False)):
    html, text = build(f)
    assert "—" not in html + text
    open(os.path.join(HERE, name + ".html"), "w", encoding="utf-8").write(html)
    open(os.path.join(HERE, name + ".txt"), "w", encoding="utf-8").write(text)
    print(name, len(html), len(text), html.count("{{unsub}}"), text.count("{{unsub}}"))

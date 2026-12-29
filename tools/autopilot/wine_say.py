"""Wine names for the synthetic voice: one fixed pronunciation per name, the same in every video.

say(text, lang) -> (phonemes, unknown)
Names come from pronounce.json. A capitalised or accented word that is neither there nor in its
"english" list is returned in `unknown`: the voice must not be made until it is added.
Check from the shell: python3 wine_say.py en-us "Why is Corton red?"
"""
import json, os, re, sys
_D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pronounce.json"), encoding="utf-8"))
NAMES = {k.casefold(): dict(v, name=k) for k, v in _D["names"].items()}
PHRASES = {k.casefold(): v for k, v in _D["phrases"].items()}
ENGLISH = {w.casefold() for w in _D["english"]}
LINK = {"fr": {"de": "də", "du": "duː", "des": "deɪ", "la": "lɑː", "le": "lə", "les": "leɪ", "lès": "leɪ", "à": "ɑː", "en": "ɑːn", "aux": "oʊ", "sur": "sˈuːɹ", "et": "eɪ", "d": "d", "l": "l"},
        "it": {"di": "di", "del": "dɛl", "della": "dˌɛlə", "dei": "deɪ", "la": "lɑː", "le": "leɪ", "d": "d", "e": "eɪ"},
        "es": {"del": "dɛl", "de": "deɪ", "la": "lɑː"}, "de": {}}
NATIVE = {l: {k.casefold(): v for k, v in m.items()} for l, m in _D.get("native", {}).items()}      # standard IPA, for Stefano's voice
NATIVE_PHRASES = {k.casefold(): v for k, v in _D.get("native_phrases", {}).items()}
NATIVE_LINK = {"fr": {"de": "də", "du": "dy", "des": "de", "la": "la", "le": "lə", "les": "le", "lès": "lɛ", "à": "a", "en": "ɑ̃", "aux": "o", "au": "o", "sur": "syʁ", "et": "e", "d": "d", "l": "l", "grand": "ɡʁɑ̃", "cru": "kʁy", "crus": "kʁy", "premier": "pʁəmje", "premiers": "pʁəmje", "blanc": "blɑ̃", "noir": "nwaʁ"},
               "it": {"di": "di", "del": "del", "della": "della", "dei": "dei", "la": "la", "le": "le", "d": "d", "e": "e"}, "es": {"del": "del", "de": "de", "la": "la"}, "de": {}}
WORD = re.compile(r"[^\W\d_]+")
_tok = None

def _english(t, lang):
    global _tok
    if _tok is None:
        from kokoro_onnx.tokenizer import Tokenizer
        _tok = Tokenizer()
    lead = re.match(r"\s*", t).group(); tail = re.search(r"\s*$", t).group()
    core = t.strip()
    return lead + (_tok.phonemize(core, lang).strip() if core else "") + tail if core else t

def _gb(p):
    return p.replace("oʊ", "əʊ").replace("ɚ", "ə")

def _poss(t, out):
    """Meursault's: a plain s or z sound on the end of the name."""
    if out and re.match(r"'s\b", t):
        return t[2:], out + ("ɪz" if out[-1] in "szʒʃ" else "s" if out[-1] in "ptkf" else "z")
    return t, out

def _entry(w):
    e = NAMES.get(w.casefold())
    if e and w[0].islower() and e["name"][0].isupper() and w.casefold() in ENGLISH: return None
    if e and e.get("capital") and w[0].islower(): return None
    return e

def say(text, lang="en-us", extra=None):
    text = text.replace("’", "'"); extra = extra or {}
    for k, v in extra.items(): NAMES[k.casefold()] = {"ipa": v, "lang": "fr", "name": k}
    spans = []
    for k in sorted(PHRASES, key=len, reverse=True):
        for m in re.finditer(r"(?<!\w)" + re.escape(k) + r"(?!\w)", text, re.I):
            if not any(a < m.end() and m.start() < b for a, b, _ in spans): spans.append((m.start(), m.end(), PHRASES[k]))
    free = lambda m: not any(a < m.end() and m.start() < b for a, b, _ in spans)
    ws = [m for m in WORD.finditer(text) if free(m)]
    hit = [_entry(m.group()) for m in ws]; ipa = [e["ipa"] if e else None for e in hit]
    lg = [e["lang"] if e else None for e in hit]
    joined = lambda i: bool(re.fullmatch(r"[\s'-]+", text[ws[i].end():ws[i + 1].start()]))
    for i in range(len(ws) - 1, -1, -1):          # little words inside a foreign name
        if ipa[i] is None and i + 1 < len(ws) and ipa[i + 1] and lg[i + 1] and joined(i):
            p = LINK[lg[i + 1]].get(ws[i].group().casefold())
            if p: ipa[i], lg[i] = p, lg[i + 1]
    for i, m in enumerate(ws):
        if m.group().casefold() == "saint" and i + 1 < len(ws) and ipa[i + 1] and joined(i) and ipa[i + 1].lstrip("ˈˌ")[0] in "aeiouɑæɛɪɔəʊ":
            ipa[i] = "sˌænt"
    unknown = [m.group() for m, p in zip(ws, ipa)
               if p is None and len(m.group()) > 1 and (m.group()[0].isupper() or re.search(r"[^\x00-\x7f]", m.group()))
               and m.group().casefold() not in ENGLISH]
    spans += [(m.start(), m.end(), p) for m, p in zip(ws, ipa) if p]
    out, at = "", 0
    for a, b, p in sorted(spans):
        gap = text[at:a]
        gap, out = _poss(gap, out)
        if out and gap in ("-", "'"): gap = "" if gap == "'" else " "
        out += _english(gap, lang) if WORD.search(gap) or re.search(r"\d", gap) else gap
        out += _gb(p) if lang == "en-gb" else p
        at = b
    rest, out = _poss(text[at:], out)
    out += _english(rest, lang) if re.search(r"\w", rest) else rest
    return re.sub(r"\s+", " ", re.sub(r"\s+([,.;:!?])", r"\1", out)).strip(), sorted(set(unknown))

if __name__ == "__main__":
    p, u = say(" ".join(sys.argv[2:]), sys.argv[1]); print(p); print("UNKNOWN:", u or "none"); sys.exit(1 if u else 0)

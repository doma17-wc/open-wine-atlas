"""The voice of every video since 29 Dec 2026 (Stefano): his own cloned voice "Stefano", ElevenLabs Eleven v4.
It says the whole script in one go, so the tone is the same in every line. Wine names are given to it as IPA, from "native" in
pronounce.json. The key stays in the edge function "voice" (Supabase), never here.

  1. voice_tts.py DIR/lines.json DIR     lines.json: {"lines": [{"text": ...}]}; "speed", "voice" and "lang" are ignored
     Stops when a name has no native sound in pronounce.json (exit 2). Else prints two SQL statements (also DIR/run.sql, DIR/get.sql).
  2. Run the first with the Supabase connector (execute_sql, project budizvexjzlbzzcmlaey), wait 25 seconds, then run the
     second with _save_result_to_file true. No rows or fewer than asked: wait 15 seconds and run the second again.
  3. voice_tts.py --build DIR [FILE]     (FILE = the saved result, only if it is not found by itself) writes l0.wav, l1.wav ... and DIR/spoken.json, prints every duration and check.
Every take is a little different: a line under LISTEN AGAIN was not heard as written, so run steps 1 to 3 again (at most twice).
Fallback only when step 3 says so: add --enceladus in step 1 (Google Chirp 3 HD, the voice of 28 Dec 2026; names cut in from native/)."""
import sys, os, json, re, uuid, glob, io, base64, difflib, unicodedata, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import wine_say as W
SR, EN = 24000, "en-US-Chirp3-HD-Enceladus"
NAT = {"fr": ("fr-FR", "et puis", "et voilà"), "it": ("it-IT", "e poi", "ed ecco"), "de": ("de-DE", "und dann", "und weiter"), "es": ("es-ES", "y luego", "y ya está")}
STEFANO = "eleven:w5Z792u067sLAiAwBbH8"
FN = "https://budizvexjzlbzzcmlaey.supabase.co/functions/v1/voice"
# Said in English even inside a wine text: a name made only of these keeps the American voice.
KEEP = set("""grand grands cru crus premier premiers champagne bordeaux pinot noir noirs blanc blancs gris chardonnay merlot cabernet
franc sauvignon syrah grenache riesling prosecco rosé brut domaine domaines château châteaux sommelier terroir burgundy open wine atlas west elks""".split())
WD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)?")

def names(text):
    """Foreign names of a line as (start, end, language). Small words (de, la) inside a name belong to it."""
    text = text.replace("’", "'"); ws = list(W.WORD.finditer(text)); lg = [None] * len(ws)
    for k in sorted(W.PHRASES, key=len, reverse=True):
        for m in re.finditer(r"(?<!\w)" + re.escape(k) + r"(?!\w)", text, re.I):
            for i, w in enumerate(ws):
                if m.start() <= w.start() and w.end() <= m.end() and lg[i] is None:
                    e = W.NAMES.get(w.group().casefold())
                    lg[i] = (e and e["lang"]) or ("it" if "brunello" in k else "fr")
    for i, w in enumerate(ws):
        e = W._entry(w.group())
        if e: lg[i] = e["lang"]
    for i, w in enumerate(ws):
        if w.group() in ("Or", "or") and not text[:w.start()].endswith("'"): lg[i] = None                 # the English word
        if re.fullmatch(r"châteaux?|domaines?|sommeliers?|terroirs?", w.group()): lg[i] = None                # common words
    gap = lambda i: text[ws[i].end():ws[i + 1].start()]
    for i in range(len(ws) - 2, -1, -1):
        if lg[i] is None and lg[i + 1] and re.fullmatch(r"[\s'-]+", gap(i)) and ws[i].group().casefold() in W.LINK[lg[i + 1]]: lg[i] = lg[i + 1]
    out, i = [], 0
    while i < len(ws):
        if not lg[i]: i += 1; continue
        j = i
        while j + 1 < len(ws) and lg[j + 1] == lg[i] and re.fullmatch(r"[\s'-]+|,\s", gap(j)): j += 1
        words = [w.group().casefold() for w in ws[i:j + 1]]
        if not all(w in KEEP or w in W.LINK["fr"] for w in words) and not re.match(r"'s\b", text[ws[j].end():]):
            out.append((ws[i].start(), ws[j].end(), lg[i]))
        i = j + 1
    return out

def take(text, end):
    """How the name ends in its sentence: 'end' falls (before . or !), 'mid' goes on."""
    return "end" if re.match(r"\s*[.!:;]|\s*$", text[end:]) else "mid"
def slug(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", s.casefold()).encode("ascii", "ignore").decode()).strip("-")
def cache(lang, name, tk): return f"{HERE}/native/{lang}/{slug(name)}-{tk}.flac"

def plan(src, out):
    cfg = json.load(open(src, encoding="utf-8")); os.makedirs(out, exist_ok=True); lines, missing, want = [], set(), {}
    for L in cfg["lines"]:
        t = L["text"].replace("’", "'").replace("—", ", "); _, u = W.say(t, "en-us"); missing |= set(u)
        ns = [(a, b, l, take(t, b)) for a, b, l in names(t)]; pron = {}
        for a, b, l, tk in ns:
            if not os.path.exists(cache(l, t[a:b], tk)): want.setdefault(l, []) ; (t[a:b], tk) in want[l] or want[l].append((t[a:b], tk))
        for m in re.finditer(r"grands? crus?|premiers? crus?", t, re.I): pron[m.group()] = W.say(m.group(), "en-us")[0]
        for m in W.WORD.finditer(t):         # names that stay in the American voice (Meursault's, Chardonnay)
            if W._entry(m.group()) and not any(a <= m.start() < b for a, b, _, _ in ns) and not any(m.group() in p for p in pron): pron[m.group()] = W.say(m.group(), "en-us")[0]
        lines.append({"text": t, "names": ns, "pron": [{"phrase": p, "ipa": i} for p, i in pron.items()]})
    if missing:
        print("STOP. Not in pronounce.json:", ", ".join(sorted(missing)), "\nAdd each name with its checked IPA and its language under \"names\" (or, if it is an ordinary English word, under \"english\"), then run again.", file=sys.stderr); sys.exit(2)
    rate = max(0.8, min(1.2, float(cfg.get("speed", 0.95)))); runs = [{"id": str(uuid.uuid4()), "voice": EN, "rate": rate, "lines": [{"text": l["text"], **({"pron": l["pron"]} if l["pron"] else {})} for l in lines]}]
    for l, ws in want.items():
        for k in range(0, len(ws), 14):
            part = ws[k:k + 14]; lc, tail, tail2 = NAT[l]      # two takes of every name, the first clean one is kept
            runs.append({"id": str(uuid.uuid4()), "voice": f"{lc}-Chirp3-HD-Enceladus", "rate": 0.95, "keys": [[l, n, tk] for n, tk in part for _ in (0, 1)],
                         "lines": [{"text": f"{n}." if tk == "end" else f"{n}, {t2}."} for n, tk in part for t2 in (tail, tail2)]})
    json.dump({"lines": lines, "runs": runs}, open(f"{out}/plan.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    val = ",\n".join("('%s','%s',%s,$voice$%s$voice$::jsonb)" % (r["id"], r["voice"], r["rate"], json.dumps(r["lines"], ensure_ascii=False)) for r in runs)
    run = f"with r as (insert into public.voice_runs (id, voice, rate, lines) values\n{val}\nreturning id)\nselect net.http_post(url := '{FN}', body := jsonb_build_object('id', id), timeout_milliseconds := 120000) from r;"
    get = "select content from net._http_response where " + " or ".join(f"content like '%\"id\":\"{r['id']}\"%'" for r in runs) + ";"
    open(f"{out}/run.sql", "w").write(run); open(f"{out}/get.sql", "w").write(get)
    print(f"{len(lines)} lines, {sum(len(l['text']) for l in lines)} characters, {len(runs)} runs.\n"
          f"NEXT, with the Supabase connector (execute_sql, project budizvexjzlbzzcmlaey):\n\n--- 1. run\n{run}\n\n--- 2. wait 25 seconds, then run with _save_result_to_file true ({len(runs)} rows expected)\n{get}\n\n--- 3. python3 {os.path.abspath(__file__)} --build {out}")

# ---------- building
def fetch(ids):
    got = {}; home = os.path.expanduser("~")
    places = sys.argv[3:] or glob.glob("/tmp/claude-tool-results/**/*", recursive=True) + glob.glob(home + "/.claude/projects/**/tool-results/*", recursive=True)
    for f in sorted((f for f in places if os.path.isfile(f)), key=os.path.getmtime):
        s = open(f, encoding="utf-8", errors="ignore").read()
        if not any(i in s for i in ids): continue
        s = s.replace("\\", "")
        for m in re.finditer(r'\{"ok":(true|false),"id":"([0-9a-f-]{36})"(.*?)(?=\{"ok":(?:true|false),"id"|$)', s, re.S):
            if m[2] not in ids: continue
            if m[1] == "false": got[m[2]] = m[3][:300]; continue
            got[m[2]] = [base64.b64decode(x) for x in re.findall(r'"audio":"(UklGR[A-Za-z0-9+/=]+)"', m[3])]
    return got
def wav(b):
    import soundfile as sf
    x, sr = sf.read(io.BytesIO(b), dtype="float32"); assert sr == SR; return x
def rms(x, h=120, w=360):
    p = np.pad(x, w // 2) ** 2; c = np.concatenate([[0], np.cumsum(p)]); i = np.arange(0, len(x), h); return np.sqrt(np.maximum(0, (c[i + w] - c[i]) / w))   # 5 ms steps
def trim(x, a=0.02, b=0.06):
    e = np.where(rms(x) > 0.006)[0]; return x[max(0, int(e[0] * 120 - a * SR)): int(e[-1] * 120 + b * SR)] if len(e) else x
def first_part(x):
    """'Name, et puis.' without its tail: all before the widest pause that leaves a tail of the right length."""
    q = rms(x) < 0.006; loudest = np.where(~q)[0]; start, last = loudest[0], loudest[-1]; best = (0, 0); i = start
    while i < last:
        if q[i]:
            j = i
            while j < last and q[j]: j += 1
            if 0.2 <= (last - j) * 0.005 <= 0.95 and j - i > max(11, best[0]): best = (j - i, i)
            i = j
        else: i += 1
    return trim(x[:best[1] * 120 + 1800]) if best[0] else None

_rec = {}
MODELS = {"words": "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8", "times": "sherpa-onnx-zipformer-small-en-2023-06-26"}
def ears(x, kind="words"):
    """English words heard in a line: [word, start of its first sound, start of its last sound]. 'words' hears better, 'times' is more exact."""
    from scipy.signal import resample_poly
    if kind not in _rec:
        import sherpa_onnx
        d = os.environ.get("OWA_ASR", "/home/claude/tts") + "/" + MODELS[kind]
        if not os.path.exists(d + "/tokens.txt"):
            os.makedirs(os.path.dirname(d), exist_ok=True)
            subprocess.run(f"curl -sSL -m 500 https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{MODELS[kind]}.tar.bz2 | tar xj -C {os.path.dirname(d)}", shell=True, check=True)
        f = lambda k: sorted(glob.glob(f"{d}/{k}*.onnx"), key=lambda p: ("int8" not in p) if k != "decoder" else ("int8" in p))[0]
        _rec[kind] = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f("encoder"), decoder=f("decoder"), joiner=f("joiner"), tokens=d + "/tokens.txt", num_threads=2, **({"model_type": "nemo_transducer"} if kind == "words" else {}))
    s = _rec[kind].create_stream(); s.accept_waveform(16000, resample_poly(np.pad(x, (0, SR // 3)), 2, 3).astype("float32")); _rec[kind].decode_stream(s); out = []
    for t, at in zip(s.result.tokens, s.result.timestamps):
        if not re.search(r"[^\W_]", t) and t.strip(" ▁"): continue            # punctuation
        if t.startswith((" ", "▁")) or not out: out.append([t.strip(" ▁").casefold(), at, at])
        else: out[-1][0] += t.casefold(); out[-1][2] = at
    m = []
    for w in out:                     # a lone space token opens the word that follows
        if m and m[-1][0] == "": m[-1][0], m[-1][2] = w[0], w[2]
        else: m.append(w)
    return [w for w in m if w[0]]
ALIKE = {"châteaux": ("shadow", "chateaus", "chateaux", "shatto"), "château": ("shadow", "chateau", "shatto"), "cru": ("crew", "cruise"), "crus": ("crews", "crew")}
like = lambda a, b: difflib.SequenceMatcher(None, a, b).ratio()

def spans(x, line):
    """Where each foreign name sits in the English audio: seconds (start, end), or None when it cannot be told."""
    t, ns = line["text"], line["names"]; heard = ears(x); fine = ears(x, "times"); e = rms(x); dur = len(x) / SR
    toks = [(m.group().casefold(), m.start(), m.end()) for m in WD.finditer(t)]
    script = []                       # words of the line; each name (all its words) is one wildcard
    for k in toks:
        nm = next((q for q, (a, b, _, _) in enumerate(ns) if a <= k[1] < b), None)
        if nm is None: script.append(k[0])
        elif not script or script[-1] != nm: script.append(nm)
    hw = [h[0] for h in heard]; I, J = len(script), len(hw); INF = 1e9
    cost = np.full((I + 1, J + 1), INF); cost[0, 0] = 0; frm = {}
    def put(i, j, c, f):
        if c < cost[i, j]: cost[i, j] = c; frm[i, j] = f
    for i in range(I + 1):
        for j in range(J + 1):
            c = cost[i, j]
            if c >= INF: continue
            if i < I and isinstance(script[i], int):
                for n in range(1, 13):
                    if j + n <= J: put(i + 1, j + n, c + 0.12 * n, (i, j))
                put(i + 1, j, c + 2, (i, j))
            elif i < I:
                same = ALIKE.get(script[i], ())
                put(i + 1, j, c + 0.9, (i, j))
                if j < J: put(i + 1, j + 1, c + (0 if hw[j] in same else 1.6) * (1 - difflib.SequenceMatcher(None, script[i], hw[j]).ratio()), (i, j))
            if j < J: put(i, j + 1, c + 0.7, (i, j))
    at, i, j = {}, I, J                # script item -> heard words [from, to)
    while (i, j) != (0, 0):
        a, b = frm[i, j]
        if a < i: at[a] = (b, j)
        i, j = a, b
    def dip(lo, hi):
        lo, hi = max(0, lo), min(dur, hi); i, j = int(lo / .005), max(int(lo / .005) + 1, int(hi / .005)); seg = e[i:j]
        if not len(seg): return lo
        low = np.where(seg <= max(0.006, seg.min() * 1.15))[0]; return lo + float(np.median(low)) * .005
    res = []
    for q in range(len(ns)):
        k = script.index(q); h0, h1 = at.get(k, (0, 0))
        before = k == 0 or (isinstance(script[k - 1], str) and at.get(k - 1, (0, 0))[1] > at.get(k - 1, (0, 0))[0])
        after = k == I - 1 or (isinstance(script[k + 1], str) and at.get(k + 1, (0, 0))[1] > at.get(k + 1, (0, 0))[0])
        if h1 <= h0 or not before or not after: res.append(None); continue
        def exact(w):                 # the same word in the finer listener
            c = [v for v in fine if abs(v[1] - w[1]) < 0.3 and like(v[0], w[0]) > 0.6]
            return min(c, key=lambda v: abs(v[1] - w[1]))[1] if c else None
        s, f = 0.0, dur
        if h0:
            c = [v[1] for v in fine if heard[h0 - 1][2] < v[1] and abs(v[1] - heard[h0][1]) < 0.2 and like(v[0], heard[h0 - 1][0]) < 0.8]
            on = min(c, key=lambda v: abs(v - heard[h0][1])) if c else heard[h0][1]; s = dip(max(heard[h0 - 1][2] + 0.04, on - 0.13), on + 0.03)
        if h1 < J:
            on = exact(heard[h1]) or heard[h1][1]; f = dip(max(heard[h1 - 1][2] + 0.04, on - 0.11), on + 0.02)
        res.append((s, f) if f - s > 0.15 else None)
    return res

def fade(a, b, n=240):
    n = min(n, len(a), len(b)); w = np.linspace(0, 1, n, dtype="float32"); return np.concatenate([a[:-n], a[-n:] * (1 - w) + b[:n] * w, b[n:]])
loud = lambda v: float(np.sqrt(np.mean(v[np.abs(v) > 0.01] ** 2))) if (np.abs(v) > 0.01).any() else 0.05

def build(out):
    import soundfile as sf
    P = json.load(open(f"{out}/plan.json", encoding="utf-8")); runs = P["runs"]; got = fetch([r["id"] for r in runs]); bad = 0
    for r in runs:
        if not isinstance(got.get(r["id"]), list) or len(got[r["id"]]) != len(r["lines"]):
            print("MISSING", r["voice"], r["id"], got.get(r["id"], "no answer yet: run get.sql again with _save_result_to_file true"), file=sys.stderr); bad = 1
    if bad: sys.exit(3)
    for r in runs[1:]:
        for (l, n, tk), b in zip(r["keys"], got[r["id"]]):
            f = cache(l, n, tk)
            if os.path.exists(f): continue
            x = trim(wav(b)) if tk == "end" else first_part(wav(b))
            if x is None or not 0.2 < len(x) / SR < 0.9 + 0.13 * len(n): continue
            os.makedirs(os.path.dirname(f), exist_ok=True); sf.write(f, x, SR)
    res = []; todo = []
    for i, (line, b) in enumerate(zip(P["lines"], got[runs[0]["id"]])):
        x = trim(wav(b), 0.01, 0.05); state = []
        sp = spans(x, line) if line["names"] else []; base = " ".join(w[0] for w in ears(x)).split()
        def score(y):                 # how many ordinary words of the line are still heard
            h = [w[0] for w in ears(y)]; own = [m.group().casefold() for m in WD.finditer(line["text"]) if not any(a <= m.start() < z for a, z, _, _ in line["names"])]
            def common(p, r):         # longest run of the same words in the same order, small mishearings allowed
                m = np.zeros((len(p) + 1, len(r) + 1), int)
                for u in range(len(p)):
                    for v in range(len(r)): m[u + 1, v + 1] = max(m[u, v + 1], m[u + 1, v], m[u, v] + (like(p[u], r[v]) > 0.7))
                return int(m[-1, -1])
            return common(own, h) - common(own, base)
        for (a, z, l, tk), s in reversed(list(zip(line["names"], sp))):
            n = line["text"][a:z]; f = cache(l, n, tk)
            if s is None or not os.path.exists(f): state.append(f"{n}: NOT PLACED ({'place not found' if s is None else 'no clean clip'})"); todo.append((i, n)); continue
            c0 = trim(sf.read(f, dtype="float32")[0], 0.005, 0.045); best = None
            for ds, df in ((0, 0), (0, -0.04), (0.04, 0), (0.04, -0.04), (0, -0.08), (0.08, 0), (0.06, -0.08)):
                i0 = int(max(0, s[0] + (ds if s[0] > 0 else 0)) * SR); i1 = int((s[1] + (df if s[1] < len(x) / SR - 0.01 else 0)) * SR)
                old = x[i0:i1]; q = np.where(rms(old) > 0.006)[0]
                if not len(q) or i1 - i0 < 0.12 * SR: continue
                lead, tail = q[0] * 120, max(0, (i1 - i0) - q[-1] * 120 - 120)              # keep the pauses around the name
                c = c0 * min(1.8, max(0.55, loud(old) / loud(c0)))
                c = np.concatenate([np.zeros(min(lead, SR // 2), "float32"), c, np.zeros(min(tail, SR // 2), "float32")])
                y = fade(x[:i0 + 240], c) if i0 > 0 else c
                y = y if i1 >= len(x) - 240 else fade(y, x[max(0, i1 - 240):]); v = score(y)
                if best is None or v > best[0]: best = (v, y)
                if v >= 0: break
            if best is None or best[0] < -1: state.append(f"{n}: NOT PLACED (a word next to it gets lost)"); todo.append((i, n)); continue
            x = best[1]; state.append(f"{n}: {l}" + (" (check: one word less heard)" if best[0] < 0 else ""))
        sf.write(f"{out}/l{i}.wav", x, SR); heard = " ".join(w[0] for w in ears(x))
        res.append({"i": i, "dur": round(len(x) / SR, 2), "text": line["text"], "names": state[::-1], "heard": heard})
    json.dump({"voice": "Enceladus", "lines": res}, open(f"{out}/spoken.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for r in res: print(f"l{r['i']}.wav {r['dur']}s | {r['text']}\n     names: {', '.join(r['names']) or '-'}\n     heard: {r['heard']}")
    if todo: print("\nNOT PLACED:", "; ".join(f"line {i} {n}" for i, n in todo), "\nThese names still have the American reading. Change the words around the name (a comma or a full stop after it helps most) and start again from step 1. Never publish a line with a name that is not placed.")

# ---------- Stefano's voice
PLAIN = re.compile(r"^(?:(?:grands?|premiers?) crus?|crus?|pinot noir|blanc de (?:blancs|noirs)|sauvignon blanc|cabernet franc)$", re.I)
def sound(name, lang):
    """Native IPA of one name, and the words that are missing."""
    low = name.casefold(); ph = W.NATIVE_PHRASES; parts, miss, at, toks = [], [], 0, list(W.WORD.finditer(name))
    while at < len(toks):
        s = toks[at].start(); hit = next((k for k in sorted(ph, key=len, reverse=True) if low.startswith(k, s) and not re.match(r"\w", low[s + len(k):])), None)
        if hit:
            e = s + len(hit); parts.append((s, e, ph[hit]))
            while at < len(toks) and toks[at].start() < e: at += 1
            continue
        w = toks[at].group().casefold(); p = W.NATIVE.get(lang, {}).get(w) or W.NATIVE_LINK.get(lang, {}).get(w)
        if not p: miss.append(toks[at].group())
        parts.append((s, toks[at].end(), p or "")); at += 1
    txt = ""
    for i, (s, e, p) in enumerate(parts): txt += ("" if i == 0 or name[parts[i - 1][1]:s] == "'" else " ") + p
    return txt, miss

def spell(t):
    """The line as the voice gets it: names as /IPA/. Returns text, names, missing names."""
    t = t.replace("’", "'").replace("—", ", ").replace("/", " "); _, miss = W.say(t, "en-us"); miss = set(miss); cut = []; ns = []
    for a, b, l, *_ in names(t):                    # "Richebourg, La Tâche" is two names
        for m in re.finditer(r"[^,]+", t[a:b]): q = m.group(); ns.append((a + m.start() + len(q) - len(q.lstrip()), a + m.end(), l))
    for m in W.WORD.finditer(t):                    # Meursault's: the name with an English s
        e = W._entry(m.group())
        if e and re.match(r"'s\b", t[m.end():]) and not any(a <= m.start() < b for a, b, _ in ns): ns.append((m.start(), m.end(), e["lang"]))
    for a, b, l in sorted(ns):
        n = t[a:b]
        if PLAIN.match(n) or n.casefold() in KEEP: continue
        p, u = sound(n, l); miss |= set(u); s = re.match(r"'s\b", t[b:])
        if s: p += "s" if p[-1] in "ptkf" else "z"; b += 2
        cut.append((a, b, p, n))
    out, at = "", 0
    for a, b, p, _ in cut:
        out += f"{t[at:a]}/{p}/"; at = b
    return out + t[at:], [c[3] for c in cut], miss

def plan_stefano(src, out):
    cfg = json.load(open(src, encoding="utf-8")); os.makedirs(out, exist_ok=True); lines, missing = [], set()
    for L in cfg["lines"]:
        said, ns, miss = spell(L["text"]); missing |= miss; lines.append({"text": L["text"], "said": said, "names": ns})
    if missing:
        print("STOP. No native sound in pronounce.json for:", ", ".join(sorted(missing)), "\nLook up how each name is said in its own country and add it under \"native\", in its language, as standard IPA (see its neighbours; a name of several words that needs a liaison goes under \"native_phrases\"). A new name also goes under \"names\" with \"ipa\" and \"lang\". Ordinary English words go under \"english\". Then run again.", file=sys.stderr); sys.exit(2)
    r = {"id": str(uuid.uuid4()), "voice": STEFANO, "rate": 1.0, "lines": [{"text": l["said"]} for l in lines]}
    json.dump({"engine": "stefano", "lines": lines, "runs": [r]}, open(f"{out}/plan.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    run = f"with r as (insert into public.voice_runs (id, voice, rate, lines) values\n('{r['id']}','{r['voice']}',1.0,$voice${json.dumps(r['lines'], ensure_ascii=False)}$voice$::jsonb)\nreturning id)\nselect net.http_post(url := '{FN}', body := jsonb_build_object('id', id), timeout_milliseconds := 120000) from r;"
    get = f"select content from net._http_response where content like '%\"id\":\"{r['id']}\"%';"
    open(f"{out}/run.sql", "w").write(run); open(f"{out}/get.sql", "w").write(get)
    print(f"Voice: Stefano (ElevenLabs). {len(lines)} lines, {sum(len(l['said']) for l in lines)} characters.\n"
          f"NEXT, with the Supabase connector (execute_sql, project budizvexjzlbzzcmlaey):\n\n--- 1. run\n{run}\n\n--- 2. wait 25 seconds, then run with _save_result_to_file true (1 row expected)\n{get}\n\n--- 3. python3 {os.path.abspath(__file__)} --build {out}")

def build_stefano(out, P):
    import soundfile as sf
    r = P["runs"][0]; got = fetch([r["id"]]).get(r["id"])
    if not isinstance(got, list) or len(got) != len(P["lines"]):
        print("MISSING", got or "no answer yet: run get.sql again with _save_result_to_file true", file=sys.stderr)
        if got and re.search("key_not_set|cap_reached|not_allowed", str(got)): print("Stefano's voice is not available now. Do not try it again in this run: start from step 1 with --enceladus at the end, and tell Stefano why.", file=sys.stderr)
        elif got: print("After two tries: start again from step 1 with --enceladus at the end, and tell Stefano that his voice failed and why.", file=sys.stderr)
        sys.exit(3)
    res, again = [], []
    for i, (l, b) in enumerate(zip(P["lines"], got)):
        x = trim(wav(b), 0.01, 0.06); sf.write(f"{out}/l{i}.wav", x, SR); h = [w[0] for w in ears(x)]
        plain = re.sub(r"/[^/]+/", " ", l["said"]); own = [m.group().casefold() for m in WD.finditer(plain)]
        lost = [w for w in own if len(w) > 3 and not any(like(w, y) > 0.6 for y in h)]; d = len(x) / SR; words = len(l["text"].split())
        odd = len(lost) > max(1, len(own) // 5) or not 0.12 * words < d < 0.9 * words + 1.5
        if odd: again.append(i)
        res.append({"i": i, "dur": round(d, 2), "text": l["text"], "said": l["said"], "names": l["names"], "heard": " ".join(h)})
    json.dump({"voice": "Stefano", "lines": res}, open(f"{out}/spoken.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for q in res: print(f"l{q['i']}.wav {q['dur']}s | {q['text']}\n     names: {', '.join(q['names']) or '-'}\n     heard: {q['heard']}")
    if again: print("\nLISTEN AGAIN: line", ", ".join(map(str, again)), "\nNot heard as written, or an odd length. Compare text and heard (names may look strange, that is normal). If ordinary words are wrong, run steps 1 to 3 again.")

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--enceladus"]
    if args[0] == "--build":
        P = json.load(open(f"{args[1]}/plan.json", encoding="utf-8")); build_stefano(args[1], P) if P.get("engine") == "stefano" else build(args[1])
    else: (plan if "--enceladus" in sys.argv else plan_stefano)(args[0], args[1])

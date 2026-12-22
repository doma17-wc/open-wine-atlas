import sys, os, json, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wine_say import say
# usage: voice_tts.py lines.json outdir
# lines.json: {"voice":..,"lang":..,"speed":1.0,"lines":[{"text":..}]}
# Write the names with their normal spelling. Their sound comes from pronounce.json, the same in every video.
# A name that is not in pronounce.json stops the script (exit 2) before any audio is made: add it there first.
# Old "ph" and "fix" overrides are ignored on purpose, so no video gets its own version of a name.
cfg = json.load(open(sys.argv[1], encoding="utf-8")); out = sys.argv[2]
spoken, missing = [], set()
for L in cfg["lines"]:
    if L.get("ph") or L.get("fix"): print("note: ph/fix ignored, pronounce.json is used:", L["text"], file=sys.stderr)
    ph, u = say(L["text"], cfg["lang"]); spoken.append(ph); missing |= set(u)
if missing:
    print("STOP. Not in pronounce.json:", ", ".join(sorted(missing)), "\nAdd each name with its checked IPA under \"names\" (or, if it is an ordinary English word, under \"english\"), then run again.", file=sys.stderr)
    sys.exit(2)
from kokoro_onnx import Kokoro
k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
res = []
for i, (L, ph) in enumerate(zip(cfg["lines"], spoken)):
    a, sr = k.create(ph, voice=cfg["voice"], speed=L.get("speed", cfg.get("speed", 1.0)), lang=cfg["lang"], is_phonemes=True)
    a = np.asarray(a, dtype=np.float32)
    # trim silence
    nz = np.where(np.abs(a) > 0.01)[0]
    if len(nz): a = a[max(0, nz[0] - 200): nz[-1] + 1200]
    sf.write(f"{out}/l{i}.wav", a, sr)
    res.append({"i": i, "dur": round(len(a) / sr, 2), "ph": ph, "text": L["text"]})
json.dump({"voice": cfg["voice"], "lang": cfg["lang"], "lines": res}, open(f"{out}/spoken.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False, indent=0))

#!/usr/bin/env python3
"""One Trial Reel from start to end: python3 trial.py spec.json DIR [--still | --part 1/2]
DIR holds l0.wav, l1.wav ... from voice_tts.py. In the spec every time may be a number or a beat: "b1" = the moment line 1 starts,
"b1+0.3", "e1" = the moment line 1 ends, "end" = the end of the film. --still renders one frame per beat into DIR/still (look first).
Music: "music": ["house"|"lofi"|"pulse", seed]. Writes DIR/<name>.mp4, DIR/<name>-cover.jpg, DIR/wave.png, DIR/sheet.jpg."""
import json, os, re, subprocess, sys, glob
import soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(os.path.dirname(H), "autopilot")
if not os.path.exists(A): A = os.environ["OWA_AUTOPILOT"]
spec, D = sys.argv[1], os.path.abspath(sys.argv[2]); s = json.load(open(spec, encoding="utf-8")); n = len(glob.glob(f"{D}/l[0-9]*.wav")); gap = s.get("gap", .3); t = .15; B, E = [], []
for i in range(n): d = sf.info(f"{D}/l{i}.wav").duration; B.append(round(t, 2)); E.append(round(t+d, 2)); t += d+gap
s["secs"] = round(E[-1]+s.get("tail", .9), 2)
def val(v):
    if isinstance(v, str):
        m = re.fullmatch(r"(b|e|end)(\d*)\s*([+-]\s*[\d.]+)?", v.strip())
        if m: return round((s["secs"] if m[1] == "end" else (B if m[1] == "b" else E)[int(m[2])])+float((m[3] or "0").replace(" ", "")), 2)
    return v
s["cam"] = [[val(k[0])]+k[1:] for k in s["cam"]]
for g in ("hl", "labels", "text", "paths", "glow", "ufo"):
    for x in s.get(g, []):
        for k in ("in", "to", "out"):
            if k in x: x[k] = val(x[k])
for x in s.get("ufo", []):
    x["keys"] = [[val(k[0])]+k[1:] for k in x["keys"]]
    if "beam" in x: x["beam"] = [val(v) for v in x["beam"]]
R = f"{D}/{s['name']}.json"; json.dump(s, open(R, "w"), ensure_ascii=False, indent=1); json.dump(B, open(f"{D}/starts.json", "w")); print("beats", B, "secs", s["secs"])
run = lambda *c: subprocess.run([str(x) for x in c], check=True)
sheet = lambda F, o: run("montage", *F, "-tile", "5x", "-geometry", "360x640+4+4", o)
if "--still" in sys.argv:
    T = sorted({0, *[round((b+e)/2+.4, 2) for b, e in zip(B, E)], round(s["secs"]-.1, 2)}); [os.remove(f) for f in glob.glob(f"{D}/still/*")]
    run(sys.executable, f"{H}/flyover.py", R, f"{D}/still", "--still", ",".join(map(str, T))); sheet(sorted(glob.glob(f"{D}/still/*.jpg")), f"{D}/sheet.jpg"); sys.exit()
N = s["name"]
if "--part" in sys.argv:      # a slow film (camera near the horizon): --part 1/2, then --part 2/2, each in its own command
    k, m = map(int, sys.argv[sys.argv.index("--part")+1].split("/")); run(sys.executable, f"{H}/flyover.py", R, D, "--part", f"{k}/{m}")
    if k < m: sys.exit()
    open(f"{D}/parts.txt", "w").write("".join(f"file '{D}/{N}-silent{i+1}.mp4'\n" for i in range(m))); run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{D}/parts.txt", "-c", "copy", f"{D}/{N}-silent.mp4")
else: run(sys.executable, f"{H}/flyover.py", R, D)
st, seed = s.get("music", ["house", 1])
run(sys.executable, f"{A}/music3.py", st, f"{D}/m.wav", s["secs"], seed)
run("ffmpeg", "-v", "error", "-y", "-i", f"{D}/{N}-silent.mp4", "-i", f"{D}/m.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-shortest", f"{D}/music.mp4")
run(sys.executable, f"{A}/voice_mix.py", f"{D}/music.mp4", D, f"{D}/starts.json", f"{D}/{N}.mp4")
[os.remove(f) for f in glob.glob(f"{D}/f-*.jpg")]; run("ffmpeg", "-v", "error", "-y", "-i", f"{D}/{N}.mp4", "-vf", "fps=1,scale=360:-1", f"{D}/f-%02d.jpg"); sheet(sorted(glob.glob(f"{D}/f-*.jpg")), f"{D}/sheet.jpg")
run("ffprobe", "-v", "error", "-show_entries", "format=duration,size", "-of", "csv=p=0", f"{D}/{N}.mp4")

#!/usr/bin/env python3
"""Inside the Atlas reels: real phone screens of the atlas app, panned, with a caption on top.
usage: inside.py spec.json outdir   -> outdir/<name>-silent.mp4, <name>-cover.jpg, starts.json
Put the voice lines l0.wav, l1.wav ... (voice_tts.py) in outdir first: each scene lasts at least its line plus 0.95 s."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
import soundfile as sf
W, H, FPS, XF = 1080, 1920, 30, 10
NIGHT, PARCH, GOLD, MUTED, LINE = (14, 13, 12), (239, 230, 214), (231, 192, 106), (150, 142, 128), (58, 53, 44)
F = os.environ.get("OWA_FONTS", "/home/claude/main/api/fonts/")
serif = lambda s: ImageFont.truetype(F + "CormorantGaramond-Medium.ttf", s)
mono = lambda s: ImageFont.truetype(F + "IBMPlexMono-Medium.ttf", s)
CX, CY, CW, CH = 70, 440, 940, 1050
SC = CW / 780
spec = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
name = spec["name"]; shots = spec.get("shots", "/home/claude/shots")
mask = Image.new("L", (CW, CH), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, CW - 1, CH - 1), 40, fill=255)

def spaced(d, xy, text, font, fill, sp):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill); x += d.textlength(ch, font=font) + sp
def spaced_w(d, text, font, sp): return sum(d.textlength(ch, font=font) + sp for ch in text) - sp
def wrap(d, text, font, maxw):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur); return lines
def base(kick, caption):
    im = Image.new("RGB", (W, H), NIGHT); d = ImageDraw.Draw(im)
    spaced(d, (CX, 150), kick.upper(), mono(30), GOLD, 5)
    size = 92
    while True:
        f = serif(size); ls = wrap(d, caption, f, CW)
        if len(ls) <= 2 or size <= 64: break
        size -= 4
    if len(ls) > 2: raise SystemExit("caption too long: " + caption)
    y = 212 if len(ls) > 1 else 250
    for l in ls:
        d.text((CX, y), l, font=f, fill=PARCH); y += int(size * 1.04)
    t = "openwineatlas.com"; f2 = mono(30)
    spaced(d, ((W - spaced_w(d, t, f2, 3)) / 2, 1532), t, f2, MUTED, 3)
    return im
def endcard(c):
    im = Image.new("RGB", (W, H), NIGHT); d = ImageDraw.Draw(im)
    k = c.get("kick", "Inside the Atlas").upper(); f = mono(30)
    spaced(d, ((W - spaced_w(d, k, f, 5)) / 2, 560), k, f, GOLD, 5)
    f = serif(128); y = 640
    for l in c["title"].split("|"):
        d.text(((W - d.textlength(l, font=f)) / 2, y), l, font=f, fill=PARCH); y += 132
    f = serif(60); y += 30
    for l in wrap(d, c["sub"], f, 900):
        d.text(((W - d.textlength(l, font=f)) / 2, y), l, font=f, fill=MUTED); y += 70
    y += 50; t = "openwineatlas.com"; f = mono(44); tw = spaced_w(d, t, f, 3)
    d.rounded_rectangle(((W - tw) / 2 - 44, y, (W + tw) / 2 + 44, y + 104), 52, fill=GOLD)
    spaced(d, ((W - tw) / 2, y + 22), t, f, NIGHT, 3)
    t = "LINK IN BIO"; f = mono(28); spaced(d, ((W - spaced_w(d, t, f, 5)) / 2, y + 140), t, f, MUTED, 5)
    return im
ease = lambda x: x * x * (3 - 2 * x)
def enc(path):
    return subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                             "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS), path], stdin=subprocess.PIPE)
files, starts, t0, prev = [], [], 0.0, None
scenes = spec["scenes"] + [{"end": spec["end"]}]
for i, s in enumerate(scenes):
    vd = sf.info(f"{out}/l{i}.wav").duration if os.path.exists(f"{out}/l{i}.wav") else 0
    dur = max(s.get("secs", 3.0), vd + 0.95); n = round(dur * FPS)
    if "end" in s:
        still = endcard(s["end"]); frame = lambda k: still
    else:
        bg = base(spec["kick"], s["caption"])
        src = Image.open(f"{shots}/{s['shot']}.png").convert("RGB"); src = src.resize((CW, round(src.height * SC)), Image.LANCZOS)
        y0, y1 = [min(round(v * SC), src.height - CH) for v in s["y"]]
        ImageDraw.Draw(bg).rounded_rectangle((CX - 3, CY - 3, CX + CW + 2, CY + CH + 2), 43, outline=LINE, width=3)
        def frame(k, bg=bg, src=src, y0=y0, y1=y1, n=n):
            y = round(y0 + (y1 - y0) * ease(min(1, k / max(1, n - 12))))
            im = bg.copy(); im.paste(src.crop((0, y, CW, y + CH)), (CX, CY), mask); return im
    tmp = f"{out}/s{i}.tmp.mp4"; p = enc(tmp)
    for k in range(n):
        im = frame(k)
        if prev is not None and k < XF: im = Image.blend(prev, im, ease((k + 1) / (XF + 1)))
        if i == 0 and k == 0: im.save(f"{out}/{name}-cover.jpg", quality=92)
        p.stdin.write(im.tobytes())
    p.stdin.close()
    if p.wait(): raise SystemExit("ffmpeg failed")
    os.replace(tmp, f"{out}/s{i}.mp4"); files.append(f"s{i}.mp4"); prev = frame(n - 1)
    starts.append(round(t0 + (0.15 if i == 0 else 0.45), 2)); t0 += n / FPS
open(f"{out}/list.txt", "w").write("".join("file '%s'%s" % (f, chr(10)) for f in files))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{out}/list.txt", "-c", "copy", f"{out}/{name}-silent.mp4"], check=True)
json.dump(starts, open(f"{out}/starts.json", "w")); print(json.dumps({"seconds": round(t0, 2), "starts": starts}))

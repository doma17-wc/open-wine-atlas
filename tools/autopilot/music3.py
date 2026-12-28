"""Three newer original scores for reels (28 Dec 2026, chosen by Stefano, house is his favourite; music2.py picks one by itself). All synthesised here, free to publish.
usage: music3.py lofi|house|pulse out.wav seconds [seed]
  lofi   warm lo-fi jazz, electric piano, soft drums, tape wobble, about 80 bpm
  house  organic house, soft kick, shaker, wooden plucks, about 116 bpm
  pulse  documentary suspense, felt piano over a low ticking pulse, about 96 bpm
Every score opens with a short swell and a soft low hit, so the first second already pulls."""
import sys, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 44100
style, out, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3]); seed = int(sys.argv[4]) if len(sys.argv) > 4 else 7
rng = np.random.default_rng(seed); N = int(SR * DUR); T = np.arange(N) / SR
hz = lambda n: 440.0 * 2 ** ((n - 69) / 12)
flt = lambda x, f, k="low", o=2: sosfilt(butter(o, f, k, fs=SR, output="sos"), x, axis=0)
buses = {k: np.zeros((N, 2)) for k in ("keys", "bass", "drum", "pad", "top")}
def add(bus, at, v, pan=0.5):
    i = int(at * SR)
    if i < 0 or i >= N: return
    v = v[:N - i]; buses[bus][i:i + len(v), 0] += v * np.cos(pan * np.pi / 2) * 1.2; buses[bus][i:i + len(v), 1] += v * np.sin(pan * np.pi / 2) * 1.2
sec = lambda d: np.arange(int(d * SR)) / SR
def soft(v, a=0.004, r=0.03):
    n, m = min(len(v), int(a * SR)), min(len(v), int(r * SR)); v = v.copy(); v[:n] *= np.linspace(0, 1, n); v[-m:] *= np.linspace(1, 0, m); return v
def rhodes(n, d, vel):
    s = sec(d); f = hz(n); idx = 1.5 * vel * np.exp(-s / 0.5)
    v = np.sin(2 * np.pi * f * s + idx * np.sin(2 * np.pi * f * s)) + 0.22 * vel * np.sin(2 * np.pi * f * 7 * s) * np.exp(-s / 0.07) + 0.18 * np.sin(4 * np.pi * f * s) * np.exp(-s / 0.7)
    return soft(v * np.exp(-s / 1.7) * vel, 0.004, 0.12)
def felt(n, d, vel):
    s = sec(d); f = hz(n); v = sum(a * np.sin(2 * np.pi * f * h * (1 + 0.0003 * h * h) * s) * np.exp(-s / q) for h, a, q in ((1, 1, 1.3), (2, .42, .8), (3, .16, .45), (4, .07, .3)))
    k = np.zeros(len(s)); m = min(len(s), 900); k[:m] = rng.standard_normal(m) * np.exp(-np.arange(m) / 160) * 0.05
    return soft((v + flt(k, 1800)) * vel, 0.006, 0.1)
def wood(n, vel):
    s = sec(0.9); f = hz(n); return soft((np.sin(2 * np.pi * f * s) * np.exp(-s / 0.24) + 0.35 * np.sin(2 * np.pi * f * 3.93 * s) * np.exp(-s / 0.06) + 0.12 * np.sin(2 * np.pi * f * 9.2 * s) * np.exp(-s / 0.025)) * vel, 0.002)
def low(n, d, vel, bite=0.25):
    s = sec(d); f = hz(n); return soft((np.sin(2 * np.pi * f * s) + bite * np.sin(4 * np.pi * f * s) * np.exp(-s / 0.25) + bite * .4 * np.sin(6 * np.pi * f * s) * np.exp(-s / 0.12)) * np.exp(-s / (d * 1.3)) * vel, 0.008, 0.05)
def kick(vel, top=110, end=46, d=0.32):
    s = sec(d); f = end + (top - end) * np.exp(-s / 0.028); return soft(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-s / 0.12) * vel, 0.002, 0.05)
def noise(d, dec, lo, hi, vel): s = sec(d); return soft(flt(flt(rng.standard_normal(len(s)), lo, "high"), hi) * np.exp(-s / dec) * vel, 0.002, 0.01)
def snare(vel): s = sec(0.22); return noise(0.22, 0.07, 900, 6500, vel) + np.sin(2 * np.pi * 185 * s) * np.exp(-s / 0.05) * vel * 0.5
def pad(notes, at, d, vel, cut=1400):
    s = sec(d + 1.6); e = np.clip(s / 1.0, 0, 1) * np.clip((d + 1.6 - s) / 1.4, 0, 1)
    for ch, det in ((0.15, -0.12), (0.85, 0.12)):
        v = sum(np.sin(2 * np.pi * hz(n) * (1 + det / 100) * s + rng.uniform(0, 6)) + .3 * np.sin(4 * np.pi * hz(n) * (1 + det / 100) * s) for n in notes); add("pad", max(0, at - 0.5), flt(v * e * vel, cut), ch)
def opening():
    s = sec(0.55); sw = flt(rng.standard_normal(len(s)), 500, "high") * (s / 0.55) ** 3 * 0.16; add("top", 0.0, flt(sw, 5000), 0.5)
    s = sec(1.6); add("drum", 0.55, soft(np.sin(2 * np.pi * np.cumsum(38 + 34 * np.exp(-s / 0.05)) / SR) * np.exp(-s / 0.5) * 0.75, 0.003, 0.3))
T0 = 0.55; key = int(rng.integers(-2, 3))
opening()
if style == "lofi":
    bt = 60 / float(rng.choice([78, 80, 83])); bar = 4 * bt; sw = 0.17 * bt
    progs = [[(38, [60, 64, 65, 69]), (43, [59, 64, 65, 69]), (36, [59, 62, 64, 67]), (45, [60, 64, 67, 71])], [(41, [60, 64, 67, 69]), (40, [59, 62, 67, 71]), (38, [60, 65, 69, 72]), (43, [59, 65, 69, 74])]]
    prog = progs[seed % 2]; scale = [72, 74, 76, 79, 81, 84]; k = 2; b = 0
    while T0 + b * bar < DUR:
        t = T0 + b * bar; root, ch = prog[b % 4]
        for at, vel in ((0, .5), (1.5 + .17, .3), (2.5 + .17, .36)):
            for j, n in enumerate(ch): add("keys", t + at * bt + j * 0.012 + rng.normal(0, .005), rhodes(n + key, 1.9, vel * .34), .38 + .08 * j)
        for at, n, vel in ((0, root, .6), (1.5 + .17, root + 7, .36), (2, root, .5), (3.5 + .17, root + 12, .3)): add("bass", t + at * bt, low(n + key - (12 if n > 46 else 0), .55, vel))
        for at, vel in ((0, .75), (2.5 + .17, .55)): add("drum", t + at * bt, kick(vel, 95, 48, .26))
        for at in (1, 3): add("drum", t + at * bt + .012, snare(.2))
        for e in range(8): add("top", t + e * bt / 2 + (sw if e % 2 else 0), noise(.07, .02, 6500, 12000, .05 if e % 2 else .085), .62)
        if b % 2 == 1 or b == 0:
            for at in rng.choice([.5, 1, 1.5, 2, 2.5, 3], 3, replace=False):
                k = int(np.clip(k + rng.choice([-1, 1, -2, 2]), 0, 5)); add("keys", t + at * bt + sw * (at % 1 > 0), rhodes(scale[k] + key, 1.4, .17), .66)
        b += 1
    crack = np.zeros(N); p = rng.integers(0, N, int(DUR * 14)); crack[p] = rng.uniform(-.25, .25, len(p)); buses["top"] += (flt(flt(crack, 1500, "high"), 7000) + flt(rng.standard_normal(N), 3000) * .0025)[:, None]
    gains, wet, tilt = {"keys": 1, "bass": .8, "drum": .75, "pad": 0, "top": .8}, .13, 6500
elif style == "house":
    bt = 60 / float(rng.choice([114, 116, 118])); bar = 4 * bt
    prog = [(33, [57, 60, 64, 67]), (29, [57, 60, 65, 69]), (36, [55, 60, 64, 71]), (31, [55, 59, 62, 69])]; scale = [69, 72, 74, 76, 79, 81, 84]
    riff = [(s * .5 + (0 if rng.random() < .7 else .25), int(rng.integers(0, 7))) for s in range(8) if rng.random() < .8]; b = 0
    while T0 + b * bar < DUR:
        t = T0 + b * bar; root, ch = prog[(b // 2) % 4]
        if b and b % 8 == 0: riff = [(s * .5 + (0 if rng.random() < .7 else .25), int(rng.integers(0, 7))) for s in range(8) if rng.random() < .8]   # a new figure every 8 bars
        if b % 2 == 0: pad([n + key for n in ch], t, 2 * bar, .05, 1100)
        for e in range(4 if b % 16 != 15 else 0): add("drum", t + e * bt, kick(.8 if b >= 1 else .5, 120, 47, .3))
        for e in range(4): add("bass", t + (e + .5) * bt, low(root + key + (12 if e == 3 else 0), .3, .6, .4))
        for e in range(16): add("top", t + e * bt / 4 + (.012 if e % 2 else 0), noise(.05, .018, 5000, 11000, [.05, .03, .1, .035][e % 4]), .4 + .2 * (e % 2))
        for e in (1, 3): add("drum", t + e * bt, noise(.16, .045, 1100, 5200, .2), .5)
        for at, i in riff + ([(3.75, int(rng.integers(2, 7)))] if b % 4 == 3 else []):
            n = min(scale, key=lambda q: abs(q - scale[i]) + (0 if any((q - c) % 12 == 0 for c in ch) else 1.5)); add("keys", t + at * bt, wood(n + key, .3), .3 + .06 * i); add("keys", t + (at + .75) * bt, wood(n + key, .09), .75 - .05 * i)
        b += 1
    duck = 1 - .38 * np.exp(-(((T - T0) % bt)) / .11) * (T > T0); buses["pad"] *= duck[:, None]; buses["bass"] *= duck[:, None]
    gains, wet, tilt = {"keys": .95, "bass": .7, "drum": .85, "pad": 1.0, "top": .85}, .16, 9500
else:
    bt = 60 / float(rng.choice([94, 96, 100])); bar = 4 * bt
    prog = [(38, [62, 65, 69]), (34, [62, 65, 70]), (41, [60, 65, 69]), (36, [60, 64, 67])]; shape = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2]][seed % 2]; b = 0
    while T0 + b * bar < DUR:
        t = T0 + b * bar; root, ch = prog[(b // 2) % 4]; grow = min(1, .55 + b * .06)
        if b % 2 == 0: pad([root + 12 + key] + [n + key for n in ch], t, 2 * bar, .042 * grow + .01, 900); add("drum", t, kick(.55, 70, 36, .9))
        for e in range(8): add("bass", t + e * bt / 2, low(root + key, .26, (.5 if e % 2 == 0 else .32) * grow, .5))
        for e in range(8): add("keys", t + e * bt / 2 + rng.normal(0, .004), felt(ch[shape[e]] + key + (12 if (e == 6 and b % 2) else 0), 1.3, (.34 if e in (0, 3, 6) else .2) * grow), .42 + .08 * shape[e])
        for e in range(16): add("top", t + e * bt / 4, noise(.03, .008, 3500, 9000, .1 if e % 4 == 0 else .04), .7 if e % 2 else .3)
        if b % 4 == 3:
            s = sec(bar); add("top", t, flt(rng.standard_normal(len(s)), 700, "high") * (s / bar) ** 3 * .07, .5)
        b += 1
    gains, wet, tilt = {"keys": 1, "bass": .75, "drum": .8, "pad": 1.0, "top": .7}, .24, 7500
dry = sum(buses[k] * g for k, g in gains.items()); send = buses["keys"] + buses["pad"] * .6 + buses["top"] * .25
L = int(1.8 * SR); s = np.arange(L) / SR
rv = np.stack([fftconvolve(send[:, c], flt(rng.standard_normal(L) * np.exp(-s / .42), 4200))[:N] for c in (0, 1)], 1); rv /= np.abs(rv).max() + 1e-9
mix = dry / np.abs(dry).max() + wet * rv; mix = flt(mix, tilt); mix = flt(mix, 32, "high")
if style == "lofi":                 # tape wobble
    pos = np.arange(N) + SR * (.0011 * np.sin(2 * np.pi * .55 * T) + .00012 * np.sin(2 * np.pi * 6.1 * T)); mix = np.stack([np.interp(pos, np.arange(N), mix[:, c]) for c in (0, 1)], 1)
mix = np.tanh(mix * 1.7); mix *= np.clip((DUR - T) / 1.8, 0, 1)[:, None]; mix = mix / np.abs(mix).max() * .84
wavfile.write(out, SR, (mix * 32767).astype(np.int16)); print("wrote", out, DUR, "s", style, "seed", seed)

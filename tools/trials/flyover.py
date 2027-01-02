#!/usr/bin/env python3
"""3D flight over one vineyard, drawn from the atlas' own outlines and real relief. Made for the Trial Reels (29 Dec 2026).

  flyover.py spec.json OUTDIR [--still t1,t2,...]     --still writes only those frames as jpg (look at them first)
                                                       --part 1/2 writes only that part of the film (name-silent1.mp4), for films that need more than 10 minutes

spec: {"name", "tiles": "fr-dijon", "center": [lon,lat], "km": 6, "exag": 1.8, "style": "ink|dawn|wine|snow|moss|lava|lake|night",
  "cam": [[t, lon, lat, distance_m, bearing, pitch], ...]      pitch 0 = straight down, 60 = tilted
  "tint": [{"rank": "grand_cru", "color": "#..", "a": 0.6}, {"ids": [...], ...}]     flat colours on the ground, first to last
  "hl": [{"id", "color", "lift": 30, "in": 2.0, "out": 9.0}]    vineyards that rise and light up
        "steep": 36 on a vineyard lights only its ground steeper than that many degrees (terrace walls); "clip": [lon0,lat0,lon1,lat1] keeps only the part in that box
  "ufo": [{"keys": [[t, lon, lat, metres above ground], ...], "size": 500, "in", "out", "beam": [t_on, t_off], "color": "#ffe9a0"}]    a flying saucer (size = width in metres)
  "glow": [{"at": [lon,lat], "z": 900, "in", "out", "size": 260, "streak": 0, "color": "#ffd890", "a": 1}]    a light: a low sun ("z" metres above the picture's
        middle height, "at" far away) or its path on water ("streak": 1, the "water" must be blue)
  "labels": [{"id" or "at": [lon,lat], "text", "in", "out", "size", "up", "dx"}]    "dx" with "up": 0 puts the name beside its dot, without a line
  "text": [{"in", "out", "kick", "title", "sub", "pos": "top|bottom"}]      "*word*" in a title is gold
  "water": [{"at": [lon,lat], "tol": 1.0, "color": "#.."}]    a river or lake: the flat ground joined to that point, within tol metres
  "paths": [{"pts": [[lon,lat], ...], "in", "to", "out", "color", "width", "text", "size"}]    a line that grows over the ground from "in" to "to", with a dot (and a name) at its head
  "fog": 9000 for close flights, 30000 and more for a whole region
  "far": 130000      half width in metres of the land around the picture, for a camera 100 km high
  "dem": 14      zoom of the relief; 12 for a picture wider than 35 km (far fewer tiles)
  "scrim": 0.5     darkens the picture softly behind the text at the top and behind the foot line (light styles, bright vineyards)
  "secs": 11, "end": true}      end true: the last text sits on a darker picture
Relief: tiles.mapterhorn.com. Outlines: web/data/<tiles>.pmtiles of the main branch (OWA_MAIN, default /home/claude/main)."""
import json, math, gzip, sys, os, io, subprocess, hashlib, re
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from numba import njit, prange
from scipy import ndimage as ndi
import mapbox_vector_tile as mvt
from pmtiles.reader import Reader, MmapSource
MAIN = os.environ.get("OWA_MAIN", "/home/claude/main"); CACHE = os.environ.get("OWA_TILES", "/tmp/owa-dem"); os.makedirs(CACHE, exist_ok=True)
W, H, FPS = 1080, 1920, 30
STY = {  # shadow, light, haze at the horizon, sky top, vineyard green, sun azimuth and height
 "ink":  dict(lo=(4,11,16),  hi=(66,94,96),   haze=(150,120,92), sky=(12,22,34),  vine=(58,74,50),  sun=(118,24), con=.10),
 "dawn": dict(lo=(38,24,38), hi=(214,170,138),haze=(246,196,150),sky=(96,86,128), vine=(126,132,82),sun=(100,17), con=.10),
 "wine": dict(lo=(18,5,11),  hi=(112,60,66),  haze=(196,120,96), sky=(34,10,22),  vine=(92,58,50),  sun=(120,22), con=.12),
 "moss": dict(lo=(8,20,20),  hi=(138,154,106), haze=(206,176,126),sky=(44,78,92), vine=(104,122,64), sun=(122,24), con=.10),
 "lava": dict(lo=(9,7,10),    hi=(168,138,120), haze=(214,104,58), sky=(34,16,28),  vine=(92,84,60),  sun=(112,22), con=.07),
 "lake": dict(lo=(30,40,38),  hi=(188,184,138),haze=(255,214,158),sky=(92,140,176), vine=(124,140,78),sun=(228,20), con=.05),
 "night":dict(lo=(6,10,26),   hi=(112,132,172),haze=(70,88,134), sky=(8,12,34),   vine=(74,92,112), sun=(236,30), con=.08),
 "snow": dict(lo=(96,112,134),hi=(244,243,238),haze=(236,232,226),sky=(150,176,204),vine=(196,200,176),sun=(130,26), con=.16)}
def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def merc(lon, lat, z): n = 2**z; return (lon+180)/360*n, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def tile(z, x, y):
    u = f"https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"; f = f"{CACHE}/{z}-{x}-{y}.webp"
    if not os.path.exists(f):
        r = subprocess.run(["curl", "-sSf", "-A", "openwineatlas", "--max-time", "40", "--retry", "2", "-o", f+".p", u], capture_output=True)
        if r.returncode: return None
        os.replace(f+".p", f)
    a = np.asarray(Image.open(f).convert("RGB")).astype(np.float32); return a[..., 0]*256+a[..., 1]+a[..., 2]/256-32768
class Geo:
    """Local metres, x east, y north, origin at the centre."""
    def __init__(s, lon, lat): s.lon, s.lat = lon, lat; s.k = 40075016.686*math.cos(math.radians(lat)); s.mx, s.my = merc(lon, lat, 0)
    def xy(s, lon, lat): x, y = merc(lon, lat, 0); return (x-s.mx)*s.k, -(y-s.my)*s.k
def dem(g, half, cell, z):
    n = int(2*half/cell); ax = (np.arange(n)+.5)*cell-half; N = 2**z
    px = (g.mx+ax/g.k)*N; py = (g.my+ax/g.k)*N; x0, x1, y0, y1 = int(px[0]), int(px[-1]), int(py[0]), int(py[-1])
    T = [(x, y) for y in range(y0, y1+1) for x in range(x0, x1+1)]
    with ThreadPoolExecutor(8) as ex: R = list(ex.map(lambda t: tile(z, *t), T))
    S = next(r.shape[0] for r in R if r is not None); M = np.full(((y1-y0+1)*S, (x1-x0+1)*S), np.nan, np.float32)
    for (x, y), r in zip(T, R):
        if r is not None: M[(y-y0)*S:(y-y0+1)*S, (x-x0)*S:(x-x0+1)*S] = r
    if np.isnan(M).any(): M = np.where(np.isnan(M), np.nanmin(M), M)
    yy, xx = np.meshgrid((py-y0)*S-.5, (px-x0)*S-.5, indexing="ij"); return ndi.map_coordinates(M, [yy, xx], order=1, mode="nearest")   # row 0 = north
def outlines(g, name, half):
    r = Reader(MmapSource(open(f"{MAIN}/web/data/{name}.pmtiles", "rb"))); z = r.header()["max_zoom"]; N = 2**z; e = half/g.k; P = {}
    for x in range(int((g.mx-e)*N), int((g.mx+e)*N)+1):
        for y in range(int((g.my-e)*N), int((g.my+e)*N)+1):
            b = r.get(z, x, y)
            if not b: continue
            for lay, l in mvt.decode(gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b, default_options={"y_coord_down": True}).items():
                if lay == "labels": continue
                for f in l["features"]:
                    p, q = f["properties"], f["geometry"]
                    if "Polygon" not in q["type"]: continue
                    o = P.setdefault(p["id"], dict(p, parts=[]))
                    for poly in ([q["coordinates"]] if q["type"] == "Polygon" else q["coordinates"]):
                        o["parts"].append([[(((x+a/l["extent"])/N-g.mx)*g.k, -((y+b_/l["extent"])/N-g.my)*g.k) for a, b_ in ring] for ring in poly])
    return P
def mask(o, half, cell, ss=1):
    """Coverage 0 to 1 on the ground grid. Drawn only inside its own box, twice as fine, seams between map tiles closed."""
    n = int(2*half/cell); A = np.zeros((n, n), np.float32); c = cell/2; pts = [p for poly in o["parts"] for p in poly[0]]
    x0 = max(0, int((min(p[0] for p in pts)+half)/cell)-6); x1 = min(n, int((max(p[0] for p in pts)+half)/cell)+7); y0 = max(0, int((half-max(p[1] for p in pts))/cell)-6); y1 = min(n, int((half-min(p[1] for p in pts))/cell)+7)
    if x1 <= x0 or y1 <= y0: return A
    im = Image.new("L", ((x1-x0)*2, (y1-y0)*2), 0); d = ImageDraw.Draw(im)
    for poly in o["parts"]:
        for i, ring in enumerate(poly): d.polygon([((x+half)/c-.5-2*x0, (half-y)/c-.5-2*y0) for x, y in ring], fill=0 if i else 255)
    a = cv2.morphologyEx(np.asarray(im), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); A[y0:y1, x0:x1] = cv2.resize(a, (x1-x0, y1-y0), interpolation=cv2.INTER_AREA).astype(np.float32)/255; return A
@njit(fastmath=True, cache=True)
def samp(A, x, y):
    n = A.shape[0]; x = min(max(x, 0.), n-1.001); y = min(max(y, 0.), n-1.001); i = int(x); j = int(y); u = x-i; v = y-j
    return (A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v
@njit(fastmath=True, cache=True)
def samp3(A, off, n, x, y, c):
    x = min(max(x, 0.), n-1.001); y = min(max(y, 0.), n-1.001); i = int(x); j = int(y); u = x-i; v = y-j; o = off+j*n+i
    return (A[o,c]*(1-u)+A[o+1,c]*u)*(1-v)+(A[o+n,c]*(1-u)+A[o+n+1,c]*u)*v
@njit(parallel=True, fastmath=True, cache=True)
def draw(out, O, R, f, HN, hn, cn, HF, hf, cf, TX, offs, ns, TF, MK, mb, mc, ma, ml, sun, haze, sky, fogd, top):
    Hh, Ww = out.shape[0], out.shape[1]; K = MK.shape[0]
    far = hf*1.3+2*max(0., math.sqrt(O[0]**2+O[1]**2+O[2]**2)-hf)      # a camera high above a whole region
    for j in prange(Hh):
        for i in range(Ww):
            a = (i+.5-Ww/2)/f; b = (Hh/2-j-.5)/f
            dx = R[0,0]*a+R[1,0]*b+R[2,0]; dy = R[0,1]*a+R[1,1]*b+R[2,1]; dz = R[0,2]*a+R[1,2]*b+R[2,2]; l = math.sqrt(dx*dx+dy*dy+dz*dz); dx/=l; dy/=l; dz/=l
            t = max(5., (O[2]-top)/max(1e-4, -dz)*.98) if dz < 0 else 5.; tp = 0.; hit = False
            for s in range(420):
                x = O[0]+dx*t; y = O[1]+dy*t; z = O[2]+dz*t
                if abs(x) < hn-cn and abs(y) < hn-cn: h = samp(HN, (x+hn)/cn-.5, (hn-y)/cn-.5)
                else: h = samp(HF, (x+hf)/cf-.5, (hf-y)/cf-.5)
                g = z-h
                if g < .02+t*2e-5: hit = True; break
                if t > far or (dz > 0 and g > 1500): break
                tp = t; t += max(g*.42, .35+t*.0006)
            up = max(0., min(1., dz*2.2+.02)); sr = 1-(1-up)**2
            if not hit:
                for c in range(3): out[j,i,c] = haze[c]*(1-sr)+sky[c]*sr
                continue
            lo = tp; hi = t
            for s in range(7):
                m = (lo+hi)/2; x = O[0]+dx*m; y = O[1]+dy*m; z = O[2]+dz*m
                if abs(x) < hn-cn and abs(y) < hn-cn: h = samp(HN, (x+hn)/cn-.5, (hn-y)/cn-.5)
                else: h = samp(HF, (x+hf)/cf-.5, (hf-y)/cf-.5)
                if z < h: hi = m
                else: lo = m
            t = hi; x = O[0]+dx*t; y = O[1]+dy*t
            fg = 1-math.exp(-(t/fogd)**2); e = max(0., (max(abs(x), abs(y))-hn*.8)/(hn*.2)); e = min(1., e)
            col0 = 0.; col1 = 0.; col2 = 0.
            if e < 1:
                foot = t/f/max(.25, -dz)**.5; lv = min(len(ns)-1., max(0., math.log2(max(foot/cn, 1e-6))+.35)); L = int(lv); fr = lv-L; L2 = min(L+1, len(ns)-1)
                u = (x+hn)/cn; v = (hn-y)/cn
                col0 = samp3(TX,offs[L],ns[L],u/2**L-.5,v/2**L-.5,0)*(1-fr)+samp3(TX,offs[L2],ns[L2],u/2**L2-.5,v/2**L2-.5,0)*fr
                col1 = samp3(TX,offs[L],ns[L],u/2**L-.5,v/2**L-.5,1)*(1-fr)+samp3(TX,offs[L2],ns[L2],u/2**L2-.5,v/2**L2-.5,1)*fr
                col2 = samp3(TX,offs[L],ns[L],u/2**L-.5,v/2**L-.5,2)*(1-fr)+samp3(TX,offs[L2],ns[L2],u/2**L2-.5,v/2**L2-.5,2)*fr
                for k in range(K):
                    if ma[k] <= 0: continue
                    mu = u-mb[k,0]; mv = v-mb[k,1]
                    if mu < 1 or mv < 1 or mu > mb[k,2]-2 or mv > mb[k,2]-2: continue
                    m = samp(MK[k], mu-.5, mv-.5)
                    if m < .5 and ml[k] > 1:      # shadow of the raised vineyard
                        sd = 0.
                        for w_ in range(1, 9):
                            r_ = ml[k]*sun[2]*w_/8/cn; su = mu-.5+sun[0]*r_; sv = mv-.5-sun[1]*r_
                            if 0 < su < mb[k,2]-2 and 0 < sv < mb[k,2]-2: sd = max(sd, samp(MK[k], su, sv)*(1-.35*w_/8))
                        sd *= .55*(1-m); col0 *= 1-sd; col1 *= 1-sd; col2 *= 1-sd
                    if m <= .02: continue
                    gx = (samp(HN,u+.5,v-.5)-samp(HN,u-1.5,v-.5))/(2*cn); gy = (samp(HN,u-.5,v+.5)-samp(HN,u-.5,v-1.5))/(2*cn); st = min(1., max(0., (math.sqrt(gx*gx+gy*gy)-.7)/1.4))
                    q = min(1., m*5)*ma[k]; li = (1-.50*st)*(.62+.42*min(1., (col0+col1+col2)/300))
                    col0 = col0*(1-q)+mc[k,0]*li*q; col1 = col1*(1-q)+mc[k,1]*li*q; col2 = col2*(1-q)+mc[k,2]*li*q
            if e > 0:
                u = (x+hf)/cf-.5; v = (hf-y)/cf-.5; nf = HF.shape[0]
                col0 = col0*(1-e)+samp3(TF,0,nf,u,v,0)*e; col1 = col1*(1-e)+samp3(TF,0,nf,u,v,1)*e; col2 = col2*(1-e)+samp3(TF,0,nf,u,v,2)*e
            out[j,i,0] = col0*(1-fg)+haze[0]*fg; out[j,i,1] = col1*(1-fg)+haze[1]*fg; out[j,i,2] = col2*(1-fg)+haze[2]*fg
def shade(Z, cell, st):
    gy, gx = np.gradient(cv2.GaussianBlur(Z.astype(np.float32), (0, 0), .8), cell); az, al = map(math.radians, st["sun"]); L = (math.sin(az)*math.cos(al), math.cos(az)*math.cos(al), math.sin(al))
    n = 1/np.sqrt(gx*gx+gy*gy+1); s = (-gx*L[0]+gy*L[1]+L[2])*n; amb = cv2.GaussianBlur(Z.astype(np.float32), (0, 0), 40/cell)-Z; return np.clip(.10+1.15*s-np.clip(amb, 0, 30)*.012, 0, 1.25)
def ground(Z0, Z, cell, st, P=None, half=0, tint=()):
    s = shade(Z, cell, st)[..., None]; lo, hi = np.array(st["lo"], np.float32), np.array(st["hi"], np.float32); A = np.repeat(hi[None, None], Z.shape[0], 0).repeat(Z.shape[1], 1).astype(np.float32); edge = None
    if P is not None:
        edge = np.zeros(Z.shape, np.float32)
        for t in tint:
            ids = [i for i, o in P.items() if i in t.get("ids", []) or (t.get("rank") and o.get("rank") == t["rank"] and (o["level"] == "vineyard" or o["level"] == "appellation"))]
            for i in ids:
                if i not in P: continue
                m = mask(P[i], half, cell); a = t.get("a", .7); ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
                if not len(ys): continue
                bx = (slice(max(0, ys[0]-9), ys[-1]+10), slice(max(0, xs[0]-9), xs[-1]+10)); m = m[bx]; q = a*m[..., None]; A[bx] = A[bx]*(1-q)+np.array(rgb(t["color"]), np.float32)*q
                if t.get("edge", True): edge[bx] = np.maximum(edge[bx], np.exp(-((cv2.GaussianBlur(m, (0, 0), 1.6/cell)-.5)/.26)**2))
    C = lo*(1-np.clip(s, 0, 1))+A*np.clip(s, 0, 1.25)
    cz = Z0/10.; w = np.hypot(*np.gradient(Z0, cell))*cell/10+1e-4; ln = np.clip(1.1-np.abs((cz-np.round(cz))/w), 0, 1)*np.clip((.35-w)*6, 0, 1); C = C+(np.array(st["haze"], np.float32)-C)*(ln*st["con"])[..., None]
    if edge is not None: C = C+(np.array((255, 240, 214), np.float32)-C)*(edge*.5)[..., None]
    return C.astype(np.float32)
def water(C, Z, g, half, cell, ws, k=1):
    """Paints rivers on the ground: cells level with the seed point and joined to it."""
    for w in ws:
        x, y = g.xy(*w["at"]); i, j = int((x+half)/cell), int((half-y)/cell); n = Z.shape[0]
        if not (3 < i < n-3 and 3 < j < n-3): continue
        z = float(np.median(Z[j-2:j+3, i-2:i+3])); lb, _ = ndi.label(np.abs(Z-z) < w.get("tol", 1.)*k); v = lb[j-2:j+3, i-2:i+3]; v = v[v > 0]
        if not len(v): continue
        m = cv2.GaussianBlur(cv2.morphologyEx((lb == np.bincount(v).argmax()).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)[..., None]*.92
        C = C*(1-m)+np.array(rgb(w.get("color", "#3f7f92")), np.float32)*m
    return C.astype(np.float32)
def ease(x): x = min(1, max(0, x)); return x*x*x*(x*(x*6-15)+10)
def cam_at(K, t, lin):
    K = [list(map(float, k)) for k in K]
    if t <= K[0][0]: return K[0][1:]
    for i in range(len(K)-1):
        a, b = K[i], K[i+1]
        if t <= b[0]:   # Catmull-Rom on time: one continuous flight, no stops
            p, q = K[max(i-1, 0)], K[min(i+2, len(K)-1)]; h = b[0]-a[0]; u = (t-a[0])/h; r = []
            for c in range(1, 6):
                f = math.log if c == 3 else (lambda v: v); g = math.exp if c == 3 else (lambda v: v); m0 = (f(b[c])-f(p[c]))/max(1e-6, b[0]-p[0])*h; m1 = (f(q[c])-f(a[c]))/max(1e-6, q[0]-a[0])*h
                r.append(g((2*u**3-3*u*u+1)*f(a[c])+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*f(b[c])+(u**3-u*u)*m1))
            return r
    return K[-1][1:]
LN = dict(features=["lnum"]) if __import__("PIL.features", fromlist=["x"]).check("raqm") else {}      # figures as tall as capitals
F = lambda n, s: ImageFont.truetype(f"{MAIN}/api/fonts/{n}.ttf", s)
CG, CI, MO, SA = "CormorantGaramond-Medium", "CormorantGaramond-MediumItalic", "IBMPlexMono-Medium", "IBMPlexSans-Regular"
GOLD, IVORY = (240, 205, 128), (250, 244, 232)
def wrap(d, words, font, width):
    L, cur, w = [], [], 0; sp = d.textlength(" ", font=font)
    for t, c in words:
        tw = d.textlength(t, font=font, **LN)
        if cur and w+tw > width: L.append((cur, w-sp)); cur, w = [], 0
        cur.append((t, c)); w += tw+sp
    return L+[(cur, w-sp)]
def text_layer(x, dark):
    """One text block on its own transparent picture, with a soft shadow so it reads on any ground."""
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); top = x.get("pos", "top") == "top"; size = x.get("size", 118); X0, X1 = 84, W-120; blocks = []
    gold = False; words = []
    for w in x["title"].split():
        if w.startswith("*"): gold = True
        words.append((w.replace("*", ""), GOLD if gold else IVORY)); gold = gold and not re.search(r"\*\W*$", w)
    while size > 60:
        ft = F(CG, size); L = wrap(d, words, ft, X1-X0)
        if len(L) <= x.get("lines", 3) and max(w for _, w in L) <= X1-X0: break
        size -= 4
    lh = int(size*.96); fs = F(SA, 42); S = wrap(d, [(w, (232, 226, 214)) for w in x["sub"].split()], fs, X1-X0) if x.get("sub") else []
    hh = (56 if x.get("kick") else 0)+lh*len(L)+(26+56*len(S) if S else 0); y = 250 if top else 1500-hh
    if x.get("pos") == "mid": y = (H-hh)//2-120
    if x.get("kick"): d.text((X0+2, y), x["kick"].upper(), font=F(MO, 29), fill=GOLD+(255,)); y += 56
    for line, _ in L:
        cx = X0
        for t, c in line: d.text((cx, y), t, font=ft, fill=c+(255,), stroke_width=1, stroke_fill=c+(255,), **LN); cx += d.textlength(t+" ", font=ft, **LN)
        y += lh
    y += 26
    for line, _ in S:
        d.text((X0, y), " ".join(t for t, _ in line), font=fs, fill=(236, 230, 218, 255)); y += 56
    a = im.getchannel("A"); sh = a.filter(ImageFilter.GaussianBlur(26)).point(lambda v: min(255, int(v*1.9))); sh2 = a.filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v*.55))
    base = Image.new("RGBA", (W, H), (0, 0, 0, 0)); base.putalpha(Image.fromarray(np.maximum(np.asarray(sh)*.72, np.asarray(sh2)).astype("uint8"))); return np.asarray(Image.alpha_composite(base, im)).astype(np.float32)
def put(fr, L, a):
    if a <= 0: return
    ys = np.where(L[..., 3].any(1))[0]
    if not len(ys): return
    y0, y1 = ys[0], ys[-1]+1; q = L[y0:y1, :, 3:]/255*a; fr[y0:y1] = fr[y0:y1]*(1-q)+L[y0:y1, :, :3]*q
def fade(t, x, d=.28): return ease((t-x["in"])/d+(1 if x["in"] <= 0 else 0))*ease((x.get("out", 1e9)-t)/d)
def main(spec, out, stills=None, part=None):
    s = json.load(open(spec, encoding="utf-8")); os.makedirs(out, exist_ok=True); st = STY[s.get("style", "ink")]; ex = s.get("exag", 1.8); g = Geo(*s["center"]); half = s.get("km", 6)*500; cell = max(.9, half/1600)
    Zn = dem(g, half, cell, s.get("dem", 14)); hf = max(22000, int(s.get("far", half*1.8))); cf = hf/22000*24.; Zf = dem(g, hf, cf, 11 if hf < 60000 else 9); P = outlines(g, s["tiles"], half)
    need = [h["id"] for h in s.get("hl", [])]+[i for t in s.get("tint", []) for i in t.get("ids", [])]+[l["id"] for l in s.get("labels", []) if "id" in l]
    miss = [i for i in need if i not in P]
    if miss: sys.exit(f"not inside the picture or not in {s['tiles']}: {miss}")
    z0 = float(np.median(Zn)); HN0 = (cv2.GaussianBlur((Zn-z0).astype(np.float32), (0, 0), 3/cell)*ex).astype(np.float32); HF = ((Zf-z0)*ex).astype(np.float32)-2
    T = ground(Zn, HN0, cell, st, P, half, s.get("tint", [])); TF = ground(Zf, HF, cf, st)
    if s.get("water"): T = water(T, Zn, g, half, cell, s["water"]); TF = water(TF, Zf, g, hf, cf, s["water"], 2.5)
    TF = TF.reshape(-1, 3)
    mips, offs, ns, o = [], [], [], 0; A = T
    while A.shape[0] >= 32 and len(ns) < 7:
        n = A.shape[0]; mips.append(A.reshape(-1, 3)); offs.append(o); ns.append(n); o += n*n; m = n//2*2; A = (A[:m:2, :m:2]+A[1:m:2, :m:2]+A[:m:2, 1:m:2]+A[1:m:2, 1:m:2])/4
    TX = np.concatenate(mips).astype(np.float32); offs, ns = np.array(offs), np.array(ns)
    HL = s.get("hl", []); boxes, crops = [], []
    for h in HL:
        m = cv2.GaussianBlur(mask(P[h["id"]], half, cell), (0, 0), 1.); m = np.clip((m-.5)*2.2+.5, 0, 1)
        if h.get("steep"): m = m*cv2.GaussianBlur((np.degrees(np.arctan(np.hypot(*np.gradient(Zn.astype(np.float32), cell)))) > h["steep"]).astype(np.float32), (0, 0), .8)
        if h.get("clip"):
            (a0, b0), (a1, b1) = g.xy(*h["clip"][:2]), g.xy(*h["clip"][2:]); k_ = np.zeros_like(m); k_[max(0, int((half-b1)/cell)):int((half-b0)/cell), max(0, int((a0+half)/cell)):int((a1+half)/cell)] = 1; m = m*cv2.GaussianBlur(k_, (0, 0), 8/cell)
        m = m.astype(np.float32)
        ys, xs = np.where(m > .02); pd = int(60/cell); q = max(ys.max()-ys.min(), xs.max()-xs.min())+2*pd; boxes.append((max(0, xs.min()-pd), max(0, ys.min()-pd), q)); crops.append(m)
    q = max([b[2] for b in boxes] or [4]); MK = np.zeros((max(1, len(HL)), q, q), np.float32)
    for k, (b, m) in enumerate(zip(boxes, crops)): c = m[b[1]:b[1]+q, b[0]:b[0]+q]; MK[k, :c.shape[0], :c.shape[1]] = c
    mb = np.array([(b[0], b[1], q) for b in boxes] or [(0, 0, 0)], np.float32); mc = np.array([rgb(h.get("color", "#f0c869")) for h in HL] or [(0, 0, 0)], np.float32)
    az, al = map(math.radians, st["sun"]); sunv = np.array((math.sin(az), math.cos(az), min(2.2, 1/math.tan(al))), np.float32)
    def spot(l):
        if "at" in l: return g.xy(*l["at"])
        m = mask(P[l["id"]], half, cell); d = ndi.distance_transform_edt(m > .5); j, i = np.unravel_index(d.argmax(), d.shape); return (i+.5)*cell-half, half-(j+.5)*cell
    LB = [(l, *spot(l)) for l in s.get("labels", [])]; TXT = [(x, text_layer(x, 0)) for x in s.get("text", [])]
    foot = text_foot(s.get("foot", "openwineatlas.com · official outlines · for adults 18+")); fpx = H/2/math.tan(math.radians(21)); secs = s["secs"]; q_ = float(s.get("res", .667)); w2, h2 = int(W*q_)//2*2, int(H*q_)//2*2; buf = np.zeros((h2, w2, 3), np.float32); hz, sk = np.array(st["haze"], np.float32), np.array(st["sky"], np.float32)
    vg = 1-.34*np.clip(np.hypot((np.arange(w2)-w2/2)/(w2*.75), 0)[None]**2+(np.abs(np.arange(h2)-h2/2)/(h2*.62))[:, None]**4, 0, 1); Y_ = np.arange(h2)/h2*H; vg = vg*(1-s.get("scrim", 0)*np.maximum(1/(1+np.exp((Y_-760)/95)), .45*np.exp(-((Y_-1575)/70)**2)))[:, None]; vg = vg[..., None].astype(np.float32); HN = HN0.copy()
    top = float(max(HN0.max(), HF.max()))+80; PT = []
    for pp in s.get("paths", []):
        q2 = np.array([g.xy(*p) for p in pp["pts"]]); sg = np.r_[0, np.cumsum(np.hypot(*np.diff(q2, axis=0).T))]; k2 = np.linspace(0, sg[-1], 160); PT.append((pp, ndi.gaussian_filter1d(np.interp(k2, sg, q2[:, 0]), 5, mode="nearest"), ndi.gaussian_filter1d(np.interp(k2, sg, q2[:, 1]), 5, mode="nearest")))
    NS = None
    def frame(t):
        nonlocal NS
        lon, lat, dist, brg, pit = cam_at(s["cam"], t, 0); tx, ty = g.xy(lon, lat); ma = np.zeros(len(mb), np.float32); ml = np.zeros(len(mb), np.float32)
        if HL:
            for k, h in enumerate(HL):
                a = ease((t-h.get("in", 0))/h.get("rise", .7)+(1 if h.get("in", 0) <= 0 else 0))*ease((h.get("out", 1e9)-t)/.5); ma[k] = a*h.get("a", .94); ml[k] = a*h.get("lift", 26)
                x0, y0, _ = boxes[k]; HN[y0:y0+q, x0:x0+q] = HN0[y0:y0+q, x0:x0+q]
            for k, h in enumerate(HL):
                x0, y0, _ = boxes[k]; r = HN[y0:y0+q, x0:x0+q]; r += MK[k, :r.shape[0], :r.shape[1]]*ml[k]
        tz = float(samp(HN0, (tx+half)/cell-.5, (half-ty)/cell-.5)); b, p = math.radians(brg), math.radians(pit)
        fw = np.array((math.sin(b)*math.sin(p), math.cos(b)*math.sin(p), -math.cos(p))); rt = np.array((math.cos(b), -math.sin(b), 0)); upv = np.cross(rt, fw)
        sh = s.get("shift", .10); O = np.array((tx, ty, tz))-fw*dist+upv*dist*sh*0
        gz = samp(HF, (O[0]+hf)/cf-.5, (hf-O[1])/cf-.5); O[2] = max(O[2], gz+25); R = np.array((rt, upv, fw))
        draw(buf, O, R, fpx*q_, HN, half, cell, HF, float(hf), cf, TX, offs, ns, TF, MK, mb, mc, ma, ml, sunv, hz, sk, s.get("fog", 9000.), top); fr = cv2.resize(buf*vg, (W, H), interpolation=cv2.INTER_CUBIC)
        W_, H_, ax_, ay_ = W//2, H//2, np.arange(W//2)*2., np.arange(H//2)*2.
        for w_ in s.get("glow", []):
            a = fade(t, w_, .6)*w_.get("a", 1.)
            if a <= 0: continue
            gx_, gy_ = g.xy(*w_["at"]); v = np.array((gx_, gy_, w_.get("z", 0.)*ex))-O; dep = v@fw
            if dep < 10: continue
            u, w = W/2+v@rt/dep*fpx, H/2-v@upv/dep*fpx; sz = w_.get("size", 260)*(1+.03*math.sin(t*2.1)); dx_ = (ax_-u).astype(np.float32); dy_ = (ay_-w).astype(np.float32)
            if w_.get("streak"):      # the sun's path: short flat flashes, only where the picture is water blue
                if NS is None: NS = [(lambda q: (q-q.mean())/q.std())(cv2.GaussianBlur(np.random.default_rng(k_).standard_normal((H_, W_)).astype(np.float32), (0, 0), sigmaX=6.5, sigmaY=.9)) for k_ in range(6)]
                k_ = t*5; i_ = int(k_); k_ -= i_; N_ = NS[i_ % 6]*(1-k_)+NS[(i_+1) % 6]*k_; hz_ = H/2-fpx/math.tan(p); yy = np.maximum(0, ay_-hz_).astype(np.float32); f2 = fr[::2, ::2]
                L = np.exp(-(dx_[None]/(sz*(.45+yy[:, None]/260)))**2)*np.clip(.16+.62*(N_-.1), 0, 1)*np.clip((f2[..., 2]-f2[..., 0]-18)/30, 0, 1)*(yy[:, None] > 0)
            else: r2 = (dx_[None]**2+dy_[:, None]**2)/sz**2; L = np.exp(-r2*2.2)*.55+np.exp(-(r2*26)**2)*.9
            L = cv2.resize(np.clip(L*a, 0, 1).astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; fr = fr+(255-fr)*L*(np.array(rgb(w_.get("color", "#ffd890")), np.float32)/255)
        for w_ in s.get("ufo", []):
            a = fade(t, w_, .5)
            if a > 0: fr = saucer(fr, t, w_, a, O, rt, upv, fw, g, lambda x_, y_: float(samp(HN, (x_+half)/cell-.5, (half-y_)/cell-.5)), fpx, p)
        im = None
        for l, lx, ly in LB:
            a = fade(t, l)
            if a <= 0: continue
            lz = float(samp(HN, (lx+half)/cell-.5, (half-ly)/cell-.5)); v = np.array((lx, ly, lz))-O; dep = v@fw
            if dep < 10: continue
            u, w = W/2+v@rt/dep*fpx, H/2-v@upv/dep*fpx
            if not (40 < u < W-40 and 150 < w < H-150): continue
            if im is None: im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            c = rgb(l["color"]) if l.get("color") else IVORY; ft = F(CI if l.get("it") else CG, l.get("size", 46)); up = l.get("up", 90); A = int(255*a); tw = d.textlength(l["text"], font=ft); lx0 = min(max(u-tw/2+l.get("dx", 0), 50), W-tw-50)
            d.line((u, w, u, w-(0 if l.get("dx") else up)), fill=c+(int(A*.8),), width=2); d.ellipse((u-5, w-5, u+5, w+5), fill=c+(A,)); d.text((lx0, w-up-l.get("size", 46)*(.62 if l.get("dx") else 1.22)), l["text"], font=ft, fill=c+(A,), stroke_width=4, stroke_fill=(8, 8, 12, int(A*.75)))
        if im is not None: L = np.asarray(im).astype(np.float32); put(fr, L, 1)
        for w_, (pp, lx, ly) in enumerate(PT):
            a = fade(t, pp)
            if a <= 0: continue
            u_ = min(1, max(0, (t-pp["in"])/max(.01, pp["to"]-pp["in"]))); u_ = u_*u_*(3-2*u_) if pp.get("ease", True) else u_; m = max(2, int(round(u_*(len(lx)-1)))+1); Q = []
            for x_, y_ in zip(lx[:m], ly[:m]):
                z_ = float(samp(HN, (x_+half)/cell-.5, (half-y_)/cell-.5)) if max(abs(x_), abs(y_)) < half-2*cell else float(samp(HF, (x_+hf)/cf-.5, (hf-y_)/cf-.5))
                v = np.array((x_, y_, z_+pp.get("up", 30)))-O; dep = v@fw
                if dep > 10: Q.append((W/2+v@rt/dep*fpx, H/2-v@upv/dep*fpx))
            if len(Q) < 2: continue
            q8 = np.round(np.array(Q)*16).astype(np.int32); c = rgb(pp.get("color", "#f0cd80")); wd = pp.get("width", 9); hx, hy = Q[-1]; L = np.zeros((H, W, 4), np.float32)
            sh_ = np.zeros((H, W), np.uint8); cv2.polylines(sh_, [q8], False, 255, wd+8, cv2.LINE_AA, 4); cv2.circle(sh_, (int(hx*16), int(hy*16)), (wd+13)*16, 255, -1, cv2.LINE_AA, 4); sh_ = cv2.GaussianBlur(sh_, (0, 0), 5).astype(np.float32)*.7
            li_ = np.zeros((H, W), np.uint8); cv2.polylines(li_, [q8], False, 255, wd, cv2.LINE_AA, 4); cv2.circle(li_, (int(hx*16), int(hy*16)), (wd+7)*16, 255, -1, cv2.LINE_AA, 4); k_ = li_.astype(np.float32)[..., None]/255
            L[..., 3] = np.maximum(sh_, li_); L[..., :3] = np.array((8, 8, 12), np.float32)*(1-k_)+np.array(c, np.float32)*k_
            if pp.get("text"):
                im = Image.fromarray(np.clip(L, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); ft = F(CG, pp.get("size", 46)); tw = d.textlength(pp["text"], font=ft); x0_ = min(max(hx+(36 if pp.get("side", 1) > 0 else -36-tw), 40), W-tw-40)
                d.text((x0_, hy-pp.get("size", 46)*.62), pp["text"], font=ft, fill=c+(255,), stroke_width=4, stroke_fill=(8, 8, 12, 200)); L = np.asarray(im).astype(np.float32)
            put(fr, L, a)
        if s.get("end") and TXT: k = ease((t-TXT[-1][0]["in"])/.4)*.58; fr = fr*(1-k)+np.array((8, 8, 12), np.float32)*k
        for x, L in TXT: put(fr, L, fade(t, x))
        put(fr, foot, .85); return np.clip(fr, 0, 255).astype(np.uint8)
    n = s["name"]
    if stills:
        for t in stills: Image.fromarray(frame(t)).save(f"{out}/{n}-{t:05.2f}.jpg", quality=90)
        return
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{out}/{n}-silent{part[0] if part else ''}.mp4"], stdin=subprocess.PIPE)
    N = round(secs*FPS); t0_ = __import__('time').time()
    for i in (range(N*(part[0]-1)//part[1], N*part[0]//part[1]) if part else range(N)):
        fr = frame(i/FPS); ff.stdin.write(fr.tobytes())
        if i % 60 == 59: print(f"{i+1}/{N} frames, {__import__('time').time()-t0_:.0f} s", flush=True)
        if i == 0: Image.fromarray(fr).save(f"{out}/{n}-cover.jpg", quality=92)
    ff.stdin.close(); ff.wait(); print("done", f"{out}/{n}-silent.mp4", N, "frames")
def saucer(fr, t, w, a, O, rt, upv, fw, g, hgt, fpx, p):
    """A flying saucer with rim lights and, between beam[0] and beam[1], a cone of light down to the ground."""
    def pj(x, y, z): v = np.array((x, y, z))-O; d = max(1., float(v@fw)); return W/2+v@rt/d*fpx, H/2-v@upv/d*fpx, d
    K = w["keys"]; lon, lat, up = cam_at([[k[0], k[1], k[2], max(1, k[3]), 0, 0] for k in K], t, 0)[:3]; x, y = g.xy(lon, lat); z0 = hgt(x, y); up += 12*math.sin(t*2.3); cx, cy, dep = pj(x, y, z0+up); gx, gy, gd = pj(x, y, z0); R_ = w["size"]/2/dep*fpx; sq = max(.16, math.cos(p))*.8
    if not (-R_ < cx < W+R_ and -R_ < cy < H+R_): return fr
    col = np.array(rgb(w.get("color", "#ffe9a0")), np.float32); b = w.get("beam")
    if b:
        k = ease((t-b[0])/.5)*ease((b[1]-t)/.4)*a
        if k > 0:
            m = np.zeros((H//2, W//2), np.float32); Rg = R_*1.25; c8 = lambda *q: np.round(np.array(q)*8).astype(np.int32)
            cv2.fillPoly(m, [c8((cx-R_*.3, cy), (cx+R_*.3, cy), (cx+Rg, gy), (cx-Rg, gy))], 1., cv2.LINE_AA, 4); cv2.ellipse(m, (int(gx/2), int(gy/2)), (max(1, int(Rg/2)), max(1, int(Rg*sq/2))), 0, 0, 180, 1., -1, cv2.LINE_AA)
            yy = np.arange(H//2)*2.; m *= np.clip(1-.62*(yy-cy)/max(1., gy-cy), .25, 1).astype(np.float32)[:, None]*.5
            pool = np.zeros_like(m); cv2.ellipse(pool, (int(gx/2), int(gy/2)), (max(1, int(Rg/2)), max(1, int(Rg*sq/2))), 0, 0, 360, .42, -1, cv2.LINE_AA)
            L = np.clip(cv2.GaussianBlur(m, (0, 0), 5)+cv2.GaussianBlur(pool, (0, 0), 7), 0, .85)*k*(.94+.06*math.sin(t*19)); L = cv2.resize(L, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; fr = fr+(255-fr)*L*(col/255)
    S = 2; n = int(R_*2.6)*S//2*2
    if n < 12: return fr
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = n/2; r = R_*S; E = lambda ox, oy, rx, ry, f: d.ellipse((c+ox-rx, c+oy-ry, c+ox+rx, c+oy+ry), fill=f)
    E(0, r*.10, r, r*sq*.72, (34, 38, 54, 255))
    for q in range(12): u = q/11; E(0, -r*.03*u, r*(1-.16*u), r*sq*(.72-.15*u), tuple(int(v) for v in np.array((92, 100, 124))*(1-u)+np.array((196, 204, 220))*u)+(255,))
    E(0, -r*.05, r*.50, r*sq*.33, (70, 80, 106, 255)); d.pieslice((c-r*.44, c-r*.56, c+r*.44, c+r*.46), 180, 360, fill=(126, 190, 214, 225)); d.chord((c-r*.44, c-r*.05-r*sq*.28, c+r*.44, c-r*.05+r*sq*.28), 0, 180, fill=(104, 166, 192, 225)); d.pieslice((c-r*.34, c-r*.46, c+r*.10, c+r*.10), 185, 285, fill=(226, 244, 250, 120))
    for i in range(14):
        an = i/14*2*math.pi+t*1.3; yy = math.sin(an)
        if yy > -.25: q = r*(.05+.012*math.sin(t*9+i*2)); E(math.cos(an)*r*.93, yy*r*sq*.66+r*.03, q, q, tuple(int(v) for v in col)+(255,))
    im = im.rotate(7*math.sin(t*1.7), resample=Image.BICUBIC).resize((n//S, n//S), Image.LANCZOS); q = np.asarray(im).astype(np.float32); n2 = n//S; x0, y0 = int(cx-n2/2), int(cy-n2/2); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0+n2), min(H, y0+n2)
    if X1 > X0 and Y1 > Y0: q = q[Y0-y0:Y1-y0, X0-x0:X1-x0]; A = q[..., 3:]/255*a; fr[Y0:Y1, X0:X1] = fr[Y0:Y1, X0:X1]*(1-A)+q[..., :3]*A
    return fr
def text_foot(t):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); f = F(MO, 24); w = d.textlength(t, font=f); d.text(((W-w)/2, 1560), t, font=f, fill=(238, 232, 220, 235), stroke_width=3, stroke_fill=(8, 8, 12, 120)); return np.asarray(im).astype(np.float32)
if __name__ == "__main__":
    a = sys.argv; main(a[1], a[2], [float(x) for x in a[a.index("--still")+1].split(",")] if "--still" in a else None, [int(x) for x in a[a.index("--part")+1].split("/")] if "--part" in a else None)

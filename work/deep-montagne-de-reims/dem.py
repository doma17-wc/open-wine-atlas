import json, math, os, subprocess, numpy as np, sys
from PIL import Image
from matplotlib.path import Path
def tile_xy(lon,lat,z):
    n=2**z; x=(lon+180)/360*n; y=(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n; return x,y
def get(z,x,y):
    f=f"tiles/{z}_{x}_{y}.webp"
    if not os.path.exists(f):
        os.makedirs('tiles',exist_ok=True); subprocess.run(['curl','-sS','-o',f,f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'])
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
    return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def mosaic(bbox,z):
    w,s,e,n=bbox; x0,y0=tile_xy(w,n,z); x1,y1=tile_xy(e,s,z)
    xs=range(int(x0),int(x1)+1); ys=range(int(y0),int(y1)+1)
    rows=[np.hstack([get(z,x,y) for x in xs]) for y in ys]
    M=np.vstack(rows); T=M.shape[1]//len(xs)
    # pixel centers lon/lat
    px=(np.arange(M.shape[1])+0.5)/T+xs[0]; py=(np.arange(M.shape[0])+0.5)/T+ys[0]
    lon=px/2**z*360-180; lat=np.degrees(np.arctan(np.sinh(math.pi*(1-2*py/2**z))))
    return M,lon,lat
def polys(geom):
    cs=geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]
    return [Path(np.array(p[0])) for p in cs]
def inside(geoms,LON,LAT):
    pts=np.c_[LON.ravel(),LAT.ravel()]; m=np.zeros(len(pts),bool)
    for g in geoms:
        for P in polys(g): m|=P.contains_points(pts)
    return m.reshape(LON.shape)

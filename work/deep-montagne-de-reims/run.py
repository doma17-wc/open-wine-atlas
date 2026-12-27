import json,numpy as np,math
from dem import *
d=json.load(open('marne.geojson'))
F={f['properties']['code']:f for f in d['features']}
out={}
for code,name in [('51613','Verzenay'),('51338','Mailly-Champagne'),('51079','Bouzy')]:
    g=F[code]['geometry']; cs=np.vstack([np.array(p[0]) for p in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']])])
    bbox=[cs[:,0].min(),cs[:,1].min(),cs[:,0].max(),cs[:,1].max()]
    M,lon,lat=mosaic(bbox,13); LON,LAT=np.meshgrid(lon,lat)
    m=inside([g],LON,LAT)
    # pixel size in m
    dy=abs(lat[1]-lat[0])*111320; dx=abs(lon[1]-lon[0])*111320*math.cos(math.radians(lat.mean()))
    gy,gx=np.gradient(M)  # gy along rows (southward), gx eastward
    dzdx=gx/dx; dzdy=-gy/dy  # dzdy northward
    slope=np.degrees(np.arctan(np.hypot(dzdx,dzdy)))
    asp=(np.degrees(np.arctan2(-dzdx,-dzdy))+360)%360  # direction of downslope facing
    sel=m&(slope>=2)
    a=asp[sel]
    north=((a>=315)|(a<45)).mean()*100; south=((a>=135)&(a<225)).mean()*100
    out[name]=dict(min=float(M[m].min()),max=float(M[m].max()),mean=float(M[m].mean()),n_px=int(m.sum()),slope_px=int(sel.sum()),north_pct=round(north,1),south_pct=round(south,1),
      east_pct=round(((a>=45)&(a<135)).mean()*100,1),west_pct=round(((a>=225)&(a<315)).mean()*100,1))
    print(name,out[name])
json.dump(out,open('dem_out.json','w'),indent=1)

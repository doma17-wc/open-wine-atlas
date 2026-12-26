import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(46,12,22)
GOLD=(234,190,96);RED=(232,112,132)
def ox(s,d):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.8,2.6); a[n]=t[n]
    return a
a0=ox('B/b0.png','B/g0.jpg');a1=ox('B/b1.png','B/g1.jpg')
o=np.asarray(Image.open('B/b1.png').convert('RGB')).astype(int)
m=(o[...,0]-o[...,1]>35)&~((o[...,0]-o[...,2]>25)&(o[...,1]-o[...,2]>15))
comp=a0.copy();comp[m]=a1[m]
Image.fromarray(np.clip(a0,0,255).astype('uint8')).save('B/f0.jpg',quality=94)
Image.fromarray(np.clip(comp,0,255).astype('uint8')).save('B/f1.jpg',quality=94)
geo=json.load(open('B/geo.json'))['b0']
GC='#efc462';PK='#f590a2';INK='#2e0c16'
sh='<div style="position:absolute;left:0;right:0;top:1000px;height:920px;background:linear-gradient(rgba(46,12,22,0),rgb(46,12,22) 22%)"></div>'
def t(k,h,s='',hs=108):
    return sh+f'''<div class="block" data-fit="t" style="top:1170px;height:520px;left:80px;right:90px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#d9b9a8">{k}</div><div class="h" style="font-size:{hs}px;text-align:left;margin-top:8px">{h}</div><div class="sub" style="font-size:48px;margin-top:16px;text-align:left;color:#f1e2d6">{s}</div></div>
<div style="position:absolute;left:80px;top:1112px;width:70px;height:4px;background:{GC}"></div>
<div style="position:absolute;left:80px;top:1730px;font:500 24px 'IBM Plex Mono';color:#bf9c8c">Delimited areas · INAO 2026 · openwineatlas.com</div>'''
brand=f'<div style="position:absolute;right:70px;top:150px;font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:{GC};background:rgba(46,12,22,.85);padding:10px 18px;border-radius:10px">OPEN WINE ATLAS</div>'
P=lambda k:geo[k]
bx=lab(*P('bx'),'Bordeaux','#f1e2d6',INK,34)
def ch(which):
    o=bx
    if 'pl' in which: o+=lab(*P('pl'),'Pessac-Léognan',PK,INK,40)
    if 'gr' in which: o+=lab(*P('gr'),'Graves',GC,INK,42)
    return o
G=lambda x:f'<span style="color:{GC}">{x}</span>'
Pk=lambda x:f'<span style="color:{PK}">{x}</span>'
f0,f1=make.bg('B/f0.jpg'),make.bg('B/f1.jpg')
bodies=[f1+brand+ch(('pl','gr'))+t('Bordeaux, Left Bank',f'All 16 classified {G("Graves")} châteaux are {Pk("here")}. Why?','',104),
 f0+brand+ch(('gr',))+t('Delimited area · 15,696.9 ha',f'{G("Graves")} runs south-east along the Garonne.','Red and dry white.',100),
 f0+brand+ch(('gr',))+t('The Graves classification','1953, revised 1959','One rank: Cru Classé de Graves.',112),
 f1+brand+ch(('pl','gr'))+t('1987',f'The north became {Pk("Pessac-Léognan")}.','4,487.3 ha. All 16 lie inside it.',104),
 make.member_block(620)]
du=[sf.info(f'vb/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-b',bodies,secs,'warm',123))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('vb/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-b-m.mp4','vb','vb/starts.json','/home/claude/out/reel-b.mp4'],check=True)
subprocess.run(['cp','reel-b-c0.jpg','/home/claude/out/reel-b-cover.jpg'])

import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
from scipy import ndimage
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(14,30,24)
GOLD=(232,190,98);RED=(176,44,72)
def green(s,d,edge=None):
    o=np.asarray(Image.open(s).convert('RGB')).astype(float);rr,gg,bb=o[...,0],o[...,1],o[...,2]
    RL=(rr-gg>35)&~((rr-bb>25)&(gg-bb>15))&(o.mean(-1)>150)
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.9,3.0); a[n]=t[n]
    if edge is not None: a[edge]=(14,30,24)
    a[ndimage.binary_dilation(RL)]=(244,234,210)
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
m3=np.asarray(Image.open('a3.png').convert('RGB')).astype(int);M=(m3[...,0]-m3[...,2]>25)&(m3[...,1]-m3[...,2]>15)
M=ndimage.binary_closing(M,iterations=3);E=M^ndimage.binary_erosion(M,iterations=4)
m0=np.asarray(Image.open('a0.png').convert('RGB')).astype(int);G0=(m0[...,0]-m0[...,2]>25)&(m0[...,1]-m0[...,2]>15)
E=E&ndimage.binary_dilation(G0,iterations=2)
green('a0.png','f0.jpg',E);green('a2.png','f2.jpg');green('a3.png','f3.jpg')
CR='#f4ead2'
def t(k,h,s='',hs=112):
    return f'''<div style="position:absolute;left:0;right:0;top:1060px;height:860px;background:linear-gradient(rgba(14,30,24,0),rgba(14,30,24,.96) 26%)"></div>
<div style="position:absolute;left:80px;top:1268px;width:90px;height:6px;background:#e8be62;border-radius:3px"></div>
<div class="block" data-fit="t" style="top:1290px;height:400px;left:80px;right:80px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#e8be62;margin-top:10px">{k}</div><div class="h" style="font-size:{hs}px;text-align:left;margin-top:12px">{h}</div><div class="sub" style="font-size:50px;margin-top:16px;text-align:left;color:#d9e4d6">{s}</div></div>'''
top='<div style="position:absolute;left:0;right:0;top:0;height:300px;background:linear-gradient(rgba(14,30,24,.9),rgba(14,30,24,0))"></div><div style="position:absolute;left:80px;top:150px;font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:#e8be62">OPEN WINE ATLAS</div>'
foot='<div style="position:absolute;left:80px;top:1730px;font:500 24px \'IBM Plex Mono\';color:#9fb3a3">Delimited areas · INAO 2026 · openwineatlas.com</div>'
c=lambda x,y,tx,col,ink='#0e1e18',sz=40: lab(x,y,tx,col,ink,sz)
G=lambda x:f'<span style="color:#e8be62">{x}</span>'
P=lambda x:f'<span style="color:#f08ca0">{x}</span>'
f=[make.bg('f0.jpg'),make.bg('f2.jpg'),make.bg('f3.jpg')]
V0=line(740,470,800,470,'#e8be62')+c(880,470,'Meursault','#e8be62')+line(610,775,700,775,'#e8be62')+c(840,775,'Puligny','#e8be62')+line(330,1040,330,1100,'#e8be62')+c(330,1140,'Chassagne','#e8be62')
V3=line(740,470,800,470,'#e8be62')+c(880,470,'Meursault','#e8be62')
GC=line(493,691,250,640,'#f08ca0')+c(220,600,'Montrachet','#f08ca0')+line(596,729,820,820,'#f08ca0')+c(820,860,'Bâtard-Montrachet','#f08ca0',sz=36)
VC=c(930,330,'Puligny ↑','#e8be62',sz=36)+c(170,1120,'Chassagne ↓','#e8be62',sz=36)
bodies=[f[0]+top+V0+t('Côte de Beaune, Burgundy',f'Three Chardonnay villages. Only {G("one")} has no grand cru.','',106)+foot,
 f[1]+top+VC+t(f'{P("Five grand crus")}','Puligny and Chassagne share them.','All white, all Chardonnay.',104)+foot,
 f[1]+top+VC+GC+t('Grand cru · 8 ha','Montrachet sits in both villages.','So does Bâtard-Montrachet.',104)+foot,
 f[2]+top+V3+t('Meursault',f'{G("No grand cru")} at all.','Its top wines are premier crus, like Perrières and Charmes.',112)+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'alpine',116))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

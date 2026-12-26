import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(22,31,20)
GOLD=(232,194,102);RED=(186,50,78)
def moss(s,d):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.85,3.0); a[n]=t[n]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
for i in range(3): moss(f'A/a{i}.png',f'A/f{i}.jpg')
geo=json.load(open('A/geo.json'))['a0']
GC='#ecc468';PK='#f39cb0';INK='#16201a';WH='#f6f1e4'
sh='<div style="position:absolute;left:0;right:0;top:0;height:860px;background:linear-gradient(rgb(22,31,20) 78%,rgba(22,31,20,0))"></div>'
def t(k,h,s='',hs=116):
    return sh+f'''<div style="position:absolute;left:80px;top:150px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC}">OPEN WINE ATLAS</div>
<div style="position:absolute;left:80px;top:196px;width:90px;height:4px;background:{GC}"></div>
<div class="block" data-fit="t" style="top:235px;height:500px;left:80px;right:90px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#b9c4a6">{k}</div><div class="h" style="font-size:{hs}px;text-align:left;margin-top:8px">{h}</div><div class="sub" style="font-size:50px;margin-top:18px;text-align:left;color:#e4e8d8">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1745px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#a3ad93">Outlines: whole communes · openwineatlas.com</div>'
P=lambda k:geo[k]
def chips(which,hi=None):
    nm={'bl':'Barolo','bb':'Barbaresco','ro':'Roero'};o=''
    for k in which:
        x,y=P(k);o+=lab(x,y,nm[k],PK if k==hi else GC,INK,42)
    return o
TA=f'<div style="position:absolute;left:150px;top:1205px;font:italic 600 44px \'Cormorant Garamond\';color:#9fd0e0;transform:rotate(-8deg)">Tanaro</div>'
W=lambda x:f'<span style="color:{WH};text-decoration:underline;text-decoration-color:{PK};text-underline-offset:12px">{x}</span>'
G=lambda x:f'<span style="color:{GC}">{x}</span>'
Pk=lambda x:f'<span style="color:{PK}">{x}</span>'
f=[make.bg(f'A/f{i}.jpg') for i in range(3)]
bodies=[f[0]+t('Piedmont, Italy',f'Three Nebbiolo names. Only one also makes {Pk("white")}.','',112)+chips(('bl','bb','ro'))+foot,
 f[1]+t('South of the Tanaro',f'{G("Barolo")} and {G("Barbaresco")}','Red only. 100% Nebbiolo.',112)+chips(('bl','bb'))+foot,
 f[2]+t('Across the river',Pk('Roero'),'North of the Tanaro. Sandier soils.',140)+chips(('bl','bb','ro'),'ro')+foot,
 f[2]+t('The one',f'Roero also makes {Pk("white")}.','From Arneis. Its reds are Nebbiolo.',116)+chips(('ro',),'ro')+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'alpine',121))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

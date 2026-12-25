import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(15,26,46)
GOLD=(236,196,104);RED=(170,42,70)
def navy(s,d):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.85,3.0); a[n]=t[n]
    o=np.asarray(Image.open(s).convert('RGB')).astype(int)
    Ln=(o[...,2]>125)&(o[...,0]-o[...,2]>60)&(o[...,0]>235)
    from scipy import ndimage
    Ln=ndimage.binary_dilation(Ln,iterations=2)
    a[Ln]=BG
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
navy('a0.png','f0.jpg');navy('a1.png','f1.jpg')
geo=json.load(open('geo.json'))['a0']
GC='#ecc468';PK='#f39cb0';INK='#0f1a2e'
def t(k,h,s='',hs=110):
    return f'''<div style="position:absolute;left:0;right:0;top:0;height:780px;background:linear-gradient(rgba(15,26,46,.97) 72%,rgba(15,26,46,0))"></div>
<div style="position:absolute;left:0;right:0;top:150px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC}">OPEN WINE ATLAS</div>
<div class="block" data-fit="t" style="top:215px;height:470px;left:70px;right:70px;overflow:hidden;text-align:center"><div class="kick" style="text-align:center;color:#a9b8d6">{k}</div><div class="h" style="font-size:{hs}px;text-align:center;margin-top:10px">{h}</div><div class="sub" style="font-size:48px;margin-top:16px;text-align:center;color:#dfe6f3">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1730px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#8e9cb8">Commune outlines · vines: UMC · openwineatlas.com</div>'
P=lambda k:geo[k]
def chips(col,which=('ma','vz','vy','si'),hi=None):
    nm={'ma':'Mailly','vz':'Verzenay','vy':'Verzy','si':'Sillery'};o=''
    for k in which:
        x,y=P(k);c=PK if k==hi else col
        if k=='si': y+=40
        o+=lab(x,y,nm[k],c,INK,40)
    return o
G=lambda x:f'<span style="color:{GC}">{x}</span>'
Pk=lambda x:f'<span style="color:{PK}">{x}</span>'
f=[make.bg('f0.jpg'),make.bg('f1.jpg')]
bodies=[f[0]+t('Montagne de Reims, Champagne',f'A {G("lighthouse")} in the vines. Why?','',118)+chips(GC)+foot,
 f[0]+t('Four grand cru villages','Side by side. All rated 100%.','Mailly-Champagne, Verzenay, Verzy and Sillery',104)+chips(GC)+foot,
 f[1]+t('Grand cru · 418 ha of vines',Pk('Verzenay'),'Pinot Noir country, with slopes facing north.',130)+chips(GC,('vz',),'vz')+foot,
 f[1]+t('The lighthouse?',f'An {G("advert")} for Champagne.','Built over a century ago, far from any sea.',112)+chips(GC,('vz',),'vz')+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'japan',118))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

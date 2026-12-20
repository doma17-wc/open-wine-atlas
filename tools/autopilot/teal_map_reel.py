"""Worked example (20 Dec 2026): dark teal map reel, text on top left; run in a folder with sa/ (stills.py) and va/ (voice wavs)."""
import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(10,38,42)
def flat2(s,d):
    flat(s,d,(236,196,104),(196,48,80))
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    w=(b-r>18)&~n; l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.9,3.2); a[n]=t[n]
    a[w]=np.array((92,160,178))
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
for i in range(3): flat2(f'sa/a{i}.png',f'sa/f{i}.jpg')
RED='#f08ca0';GO='#ecc468'
def t(k,h,s='',hs=120):
    return f'<div class="block" data-fit="t" style="top:215px;height:640px;left:80px;right:90px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:50px;margin-top:22px;text-align:left">{s}</div></div>'
sh='<div style="position:absolute;left:0;right:0;top:0;height:900px;background:linear-gradient(#0a262a 80%,rgba(10,38,42,0))"></div>'
foot='<div style="position:absolute;left:330px;right:60px;top:1660px;text-align:left;line-height:1.5;font:500 28px \'IBM Plex Mono\';color:#cfdcd8">Delimited areas · INAO 2026<br>openwineatlas.com</div>'
f=[make.bg(f'sa/f{i}.jpg') for i in range(3)]
L0=lab(640,1230,'Côte-Rôtie',RED)+lab(500,1400,'Condrieu',GO)
R=lambda x:f'<span style="color:{RED}">{x}</span>'
G=lambda x:f'<span style="color:{GO}">{x}</span>'
bodies=[f[0]+sh+t('Northern Rhône, France',f'One only {R("red")}. Next door, only {G("white")}. Why?','',132)+L0+foot,
 f[1]+sh+t('Each name has its own rule',f'Côte-Rôtie: only {R("red")}','The grape is Syrah.',124)+lab(700,1420,'Côte-Rôtie',RED)+foot,
 f[2]+sh+t('Just to the south',f'Condrieu: only {G("white")}','100% Viognier.',124)+lab(650,1330,'Condrieu',GO)+foot,
 f[0]+sh+t('One grape crosses over',f'Côte-Rôtie may add up to 20% {G("Viognier")}.','It can lift the perfume.',112)+L0+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'japan',104))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(14,24,46)
def flat2(s,d):
    flat(s,d,(236,196,104),(196,48,80))
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    w=(b-r>18)&~n; l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.9,3.2); a[n]=t[n]
    a[w]=np.array((70,120,170))
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
for i in range(3): flat2(f'sb/b{i}.png',f'sb/f{i}.jpg')
RED='#f08ca0';GO='#ecc468'
def t(k,h,s='',hs=116):
    return f'<div style="position:absolute;left:70px;top:230px;width:8px;height:520px;background:{GO};border-radius:4px"></div><div class="block" data-fit="t" style="top:225px;height:600px;left:110px;right:80px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#c8d2e6">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:50px;margin-top:22px;text-align:left">{s}</div></div>'
sh='<div style="position:absolute;left:0;right:0;top:0;height:880px;background:linear-gradient(#0e182e 82%,rgba(14,24,46,0))"></div><div style="position:absolute;left:0;right:0;top:150px;text-align:center;font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:#ecc468">OPEN WINE ATLAS</div>'
foot='<div style="position:absolute;left:0;right:0;top:1690px;text-align:center;font:500 26px \'IBM Plex Mono\';color:#c8d2e6"><span style="background:#0e182e;padding:8px 22px;border-radius:24px">Delimited areas · INAO 2026 · openwineatlas.com</span></div>'
f=[make.bg(f'sb/f{i}.jpg') for i in range(3)]
R=lambda x:f'<span style="color:{RED}">{x}</span>'
G=lambda x:f'<span style="color:{GO}">{x}</span>'
L0=lab(300,1010,'Pomerol',RED)+lab(640,1360,'Saint-Émilion',GO)
L1=lab(640,1360,'Saint-Émilion',GO)
L2=lab(560,1220,'Pomerol',RED)+lab(860,1600,'Saint-Émilion',GO)
bodies=[f[0]+sh+t('Right bank, Bordeaux',f'Two neighbours. Only {G("one")} has a classification.','',124)+L0+foot,
 f[1]+sh+t('Since 1955',f'{G("Saint-Émilion")} is classified.','Revised about every ten years.',120)+L1+foot,
 f[1]+sh+t('Three ranks','Premier Grand Cru Classé A, then B, then Grand Cru Classé','Only Saint-Émilion Grand Cru wines can be ranked.',88)+L1+foot,
 f[2]+sh+t('Delimited area · 963.9 ha',f'{R("Pomerol")}: never classified.','Red only, led by Merlot.',120)+L2+foot,
 make.member_block(620)]
du=[sf.info(f'vb/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-b',bodies,secs,'japan',114))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('vb/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-b-m.mp4','vb','vb/starts.json','/home/claude/out/reel-b.mp4'],check=True)
subprocess.run(['cp','reel-b-c0.jpg','/home/claude/out/reel-b-cover.jpg'])

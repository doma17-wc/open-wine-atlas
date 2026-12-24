import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(28,20,32)
def tint(s,d):
    flat(s,d,(238,180,66),(226,104,128))
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    w=(b-r>18)&~n; l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.9,3.2); a[n]=t[n]; a[w]=np.array((80,110,160))
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
for n in ('b1','b2','b3'): tint(f'sb/{n}.png',f'sb/{n}.jpg')
AM='#eeb442';RO='#f08ca0'
def pg(img,k,h,s,labs,hs=108):
    return f'''<div style="position:absolute;inset:0;background:#1c1420"></div>
<div style="position:absolute;left:0;right:0;top:150px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{AM}">OPEN WINE ATLAS</div>
<div class="block" data-fit="t" style="top:215px;height:300px;left:70px;right:70px;overflow:hidden;text-align:center"><div class="kick" style="color:#cbbfd2">{k}</div><div class="h" style="font-size:{hs}px">{h}</div></div>
<div style="position:absolute;left:60px;top:540px;width:960px;height:960px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 3px {AM}55"><img style="width:960px;height:960px;display:block" src="{owa.data_uri(img)}"></div>
{labs}
<div class="block" data-fit="t" style="top:1530px;height:150px;left:90px;right:90px;overflow:hidden;text-align:center"><div class="sub" style="font-size:50px;color:#f3e7cf">{s}</div></div>
<div style="position:absolute;left:0;right:0;top:1712px;text-align:center;font:500 24px 'IBM Plex Mono';color:#9c8fa3">Delimited areas · INAO 2026 · openwineatlas.com</div>'''
B=lab(450,770,'Barsac',RO,'#1c1420');S=lab(560,1200,'Sauternes',AM,'#1c1420')
R=lambda x:f'<span style="color:{RO}">{x}</span>';A=lambda x:f'<span style="color:{AM}">{x}</span>'
bodies=[pg('sb/b3.jpg','Bordeaux · sweet white',f'{R("Barsac")} can say {A("Sauternes")}. Why?','',B+S,112),
 pg('sb/b1.jpg','Delimited area · 3,056.7 ha',f'{A("Sauternes")} covers five villages.','Sauternes, Bommes, Fargues, Preignac and Barsac.',S,100),
 pg('sb/b2.jpg','Delimited area · 843.8 ha',f'{R("Barsac")} also has its own appellation.','',B,96),
 pg('sb/b3.jpg','So, on the label','A sweet Barsac may use either name.','But a wine from Bommes can never say Barsac.',B+S,96),
 make.member_block(620)]
du=[sf.info(f'vb/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-b',bodies,secs,'dusk',117))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('vb/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-b-m.mp4','vb','vb/starts.json','/home/claude/out/reel-b.mp4'],check=True)
subprocess.run(['cp','reel-b-c0.jpg','/home/claude/out/reel-b-cover.jpg'])

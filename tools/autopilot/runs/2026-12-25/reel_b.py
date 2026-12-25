import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
geo=json.load(open('geo.json'))['b0']
PAGE='#f2eadb';INK='#26211c';GO='#c98d1e';WR='#8e1f38';BL='#4a78a8'
img=owa.data_uri('b0.png')
def pg(k,h,s,labs,hs=112):
    return f'''<div style="position:absolute;inset:0;background:{PAGE}"></div>
<img style="position:absolute;left:0;top:0;width:1080px;height:1920px" src="{img}">
<div style="position:absolute;left:0;right:0;top:0;height:720px;background:linear-gradient({PAGE} 80%,rgba(242,234,219,0))"></div>
<div style="position:absolute;left:80px;top:150px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{WR}">OPEN WINE ATLAS</div>
<div class="block" data-fit="t" style="top:210px;height:470px;left:80px;right:80px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#7a6a55">{k}</div><div class="h" style="font-size:{hs}px;text-align:left;color:{INK};margin-top:10px">{h}</div><div class="sub" style="font-size:48px;margin-top:16px;text-align:left;color:#4a4036">{s}</div></div>
{labs}
<div style="position:absolute;left:80px;top:1740px;font:500 24px 'IBM Plex Mono';color:#7a6a55">Delimited areas · INAO 2026 · openwineatlas.com</div>'''
V=lab(geo['vo'][0],geo['vo'][1],'Vouvray',GO,'#fff',44);M=lab(geo['mo'][0],geo['mo'][1],'Montlouis',WR,'#fff',44)
RV=f'''<div style="position:absolute;left:150px;top:1300px;font:italic 500 44px 'Cormorant Garamond';color:{BL}">Loire</div><div style="position:absolute;left:150px;top:1452px;font:italic 500 40px 'Cormorant Garamond';color:{BL}">Cher</div>'''
G=lambda x:f'<span style="color:{GO}">{x}</span>';R=lambda x:f'<span style="color:{WR}">{x}</span>';B=lambda x:f'<span style="color:{BL}">{x}</span>'
bodies=[pg('Loire Valley · Touraine','Same grape. Same river. Two names. Why?','',V+M+RV,118),
 pg('The grape',f'Both are Chenin Blanc.','Dry, off-dry, sweet and sparkling.',V+M,112),
 pg('The river',f'The {B("Loire")} runs between them.',f'{G("Vouvray")}, north bank, 3,280.5 ha. {R("Montlouis-sur-Loire")}, south bank, 1,502.9 ha.',V+M+RV,104),
 pg('The answer','So each bank has its own name.','Montlouis soils are often sandier. The wines can be a little lighter.',V+M+RV,104),
 make.member_block(620)]
du=[sf.info(f'vb/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-b',bodies,secs,'south',120))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('vb/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-b-m.mp4','vb','vb/starts.json','/home/claude/out/reel-b.mp4'],check=True)
subprocess.run(['cp','reel-b-c0.jpg','/home/claude/out/reel-b-cover.jpg'])

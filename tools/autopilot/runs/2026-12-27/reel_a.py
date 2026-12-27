import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(20,26,42)
GOLD=(234,196,104);RED=(226,92,96)
def slate(s,d):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.85,3.0); a[n]=t[n]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
for i in range(3): slate(f'A/a{i}.png',f'A/f{i}.jpg')
geo=json.load(open('A1/geo.json'))['a1'];g2=json.load(open('A2/geo.json'))['a2']
GC='#ecc468';CO='#f08a86';INK='#141a2a';WH='#f6f1e4'
sh='<div style="position:absolute;left:0;right:0;bottom:0;height:900px;background:linear-gradient(rgba(20,26,42,0),rgb(20,26,42) 26%)"></div>'
def t(k,h,s='',hs=112):
    return sh+f'''<div style="position:absolute;left:0;right:0;top:120px;text-align:center"><span style="font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{INK};background:{GC};padding:10px 22px;border-radius:30px">OPEN WINE ATLAS</span></div>
<div class="block" data-fit="t" style="top:1170px;height:520px;left:80px;right:80px;overflow:hidden;text-align:center"><div class="kick" style="text-align:center;color:#aeb8d4">{k}</div><div style="width:90px;height:4px;background:{CO};margin:14px auto 18px"></div><div class="h" style="font-size:{hs}px;text-align:center">{h}</div><div class="sub" style="font-size:50px;margin-top:16px;text-align:center;color:#e2e6f0">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1760px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#98a1bb">openwineatlas.com</div>'
nm={'sv':'Savennières','bz':'Bonnezeaux','qc':'Quarts de Chaume'}
def chips(which,hi=None,G=geo,off=None):
    o=''
    for k in which:
        x,y=G[k]; dx,dy=(off or {}).get(k,(0,0))
        o+=lab(x+dx,y+dy,nm[k],CO if k==hi else GC,INK,42)
    return o
OFF={'sv':(40,-110),'qc':(0,-95),'bz':(-60,-95)}
LO='<div style="position:absolute;left:700px;top:215px;font:italic 600 46px \'Cormorant Garamond\';color:#8fc3e6;transform:rotate(-6deg)">Loire</div>'
LY='<div style="position:absolute;left:560px;top:850px;font:italic 600 42px \'Cormorant Garamond\';color:#8fc3e6;transform:rotate(22deg)">Layon</div>'
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
f=[make.bg(f'A/f{i}.jpg') for i in range(3)]
bodies=[f[0]+LO+chips(('sv','bz','qc'),off=OFF)+t('Anjou, Loire Valley',f'Three Chenin names. Only one is a {C("grand cru","#f08a86")}.')+foot,
 f[0]+LO+chips(('sv',),'sv',off=OFF)+t('North bank of the Loire','Savennières','Famous for dry Chenin. 349.9 ha.',130)+foot,
 f[0]+LY+chips(('bz',),'bz',off=OFF)+t('South, in the Layon valley','Bonnezeaux','Sweet Chenin. 154.3 ha.',130)+foot,
 f[2]+chips(('qc',),'qc',G=g2,off={'qc':(0,-130)})+t("The Loire's first grand cru, 2011",C('Quarts de Chaume','#f08a86'),'Sweet Chenin. Just 48.8 ha.',124)+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.6);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'dusk',126))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

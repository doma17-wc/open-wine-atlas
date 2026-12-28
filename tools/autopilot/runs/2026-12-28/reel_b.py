import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(10,40,46)
def teal(s,d):
    flat(s,d,(236,196,104),(240,128,150))
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.55,3.0); a[n]=t[n]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
teal('B0/b0.png','B0/f0.jpg');teal('B1/b1.png','B1/f1.jpg')
geo=json.load(open('B0/geo.json'))['b0']
GO='#ecc468';RO='#f2869a';INK='#0a282e'
sh='<div style="position:absolute;left:0;right:0;bottom:0;height:880px;background:linear-gradient(rgba(10,40,46,0),rgb(10,40,46) 30%)"></div>'
brand='<div style="position:absolute;left:0;right:0;top:60px;text-align:center"><span style="font:500 24px \'IBM Plex Mono\';letter-spacing:.24em;color:#cfe3e0;border:2px solid #cfe3e0;padding:9px 22px;border-radius:30px">OPEN WINE ATLAS</span></div>'
def t(k,h,s='',hs=110):
    return sh+brand+f'''<div class="block" data-fit="t" style="top:1230px;height:500px;left:80px;right:80px;overflow:hidden;text-align:center"><div class="kick" style="text-align:center;color:#9fc9c4">{k}</div><div class="h" style="font-size:{hs}px;text-align:center">{h}</div><div class="sub" style="font-size:48px;margin-top:16px;text-align:center;color:#e4efec">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1770px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#8fb3ae">Delimited areas · INAO 2026 · openwineatlas.com</div>'
def ch(pt,x,y,txt,c,sz=40):
    px,py=geo[pt]; return line(px,py,x,y,c)+lab(x,y,txt,c,INK,sz)
GIR='<div style="position:absolute;left:640px;top:250px;font:italic 600 48px \'Cormorant Garamond\';color:#8fd0e8;transform:rotate(62deg)">Gironde</div>'
SEA='<div style="position:absolute;left:740px;top:110px;font:600 34px \'IBM Plex Sans\';color:#8fd0e8">↑ to the sea</div>'
M=ch('bas',220,300,'Médoc',GO);H=ch('hm',300,690,'Haut-Médoc',RO);B=ch('bdx',800,1080,'Bordeaux','#f6efe4',38)
Q=lambda x,c:f'<span style="color:{c}">{x}</span>'
f0=make.bg('B0/f0.jpg');f1=make.bg('B1/f1.jpg')
six=ch('stest',880,420,'Saint-Estèphe',RO,34)+ch('pau',900,530,'Pauillac',RO,34)+ch('stj',900,640,'Saint-Julien',RO,34)+ch('mar',900,900,'Margaux',RO,34)+ch('lis',250,740,'Listrac',RO,34)+ch('mou',250,850,'Moulis',RO,34)
bodies=[f0+M+H+t('Bordeaux, France',f'{Q("Haut-Médoc",RO)} is the south of the {Q("Médoc",GO)}. Why “Haut”?','',104)+foot,
 f1+ch('bas',220,300,'Médoc',GO)+t('The name for the whole peninsula',Q('Médoc',GO),'North of Bordeaux. Delimited area 28,004.5 ha.',130)+foot,
 f0+GIR+SEA+B+t('The river','The Gironde flows north to the sea.','So upstream is south.',100)+foot,
 f0+H+B+t('Haut means upstream',Q('Haut-Médoc',RO),'The southern part, nearer the city. Not higher ground. 17,514.3 ha.',120)+foot,
 f0+six+t('Inside the Haut-Médoc','Six famous communes.','',110)+foot,
 make.member_block(620)]
du=[sf.info(f'vb/l{i}.wav').duration for i in range(6)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.6);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-b',bodies,secs,'japan',129))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('vb/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-b-m.mp4','vb','vb/starts.json','/home/claude/out/reel-b.mp4'],check=True)
subprocess.run(['cp','reel-b-c0.jpg','/home/claude/out/reel-b-cover.jpg'])

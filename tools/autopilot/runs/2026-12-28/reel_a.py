import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
BG=(46,24,18)
GOLD=(236,196,104);RED=(232,110,88)
def terra(s,d):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.85,3.0); a[n]=t[n]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
terra('A0/a0.png','A0/f0.jpg'); terra('A1/a1.png','A1/f1.jpg')
geo=json.load(open('A0/geo.json'))['a0'];g1=json.load(open('A1/geo.json'))['a1']
GC='#ecc468';CO='#f08a72';INK='#2e1812';WH='#f6efe4'
sh='<div style="position:absolute;left:0;right:0;top:0;height:780px;background:linear-gradient(rgb(46,24,18) 72%,rgba(46,24,18,0))"></div>'
def t(k,h,s='',hs=112):
    return sh+f'''<div style="position:absolute;left:80px;top:110px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC}">OPEN WINE ATLAS</div>
<div class="block" data-fit="t" style="top:170px;height:540px;left:80px;right:90px;overflow:hidden;text-align:left"><div style="width:80px;height:5px;background:{CO};margin:10px 0 22px"></div><div class="kick" style="text-align:left;color:#e3c3b2">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:50px;margin-top:16px;text-align:left;color:#f0e2d6">{s}</div></div>'''
foot='<div style="position:absolute;left:80px;right:0;top:1770px;text-align:left;font:500 24px \'IBM Plex Mono\';color:#c9a898">Delimited areas · INAO 2026 · openwineatlas.com</div>'
nm={'ru':'Rully','me':'Mercurey','gi':'Givry','mo':'Montagny'}
OFF={'ru':(230,-40),'me':(-250,30),'gi':(230,0),'mo':(230,0)}
def chips(which,hi=None,G=geo,off=OFF):
    o=''
    for k in which:
        x,y=G[k]; dx,dy=off.get(k,(0,0))
        o+=line(x,y,x+dx*0.55,y+dy,GC if k!=hi else CO) if dx else ''
        o+=lab(x+dx,y+dy,nm[k],CO if k=='mo' and hi=='mo' else GC,INK,42)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
f0=make.bg('A0/f0.jpg');f1=make.bg('A1/f1.jpg')
bodies=[f0+chips(('ru','me','gi','mo'))+t('Côte Chalonnaise, Burgundy',f'Four Burgundy villages. Only one makes {C("no red","#f08a72")}.','',116)+foot,
 f0+chips(('ru',))+t('In the north','Rully','More white than red. 457.6 ha.',130)+foot,
 f0+chips(('me',))+t('The biggest','Mercurey','Mainly red. 790.5 ha.',130)+foot,
 f0+chips(('gi',))+t('Further south','Givry','Mainly red too. 367.9 ha.',130)+foot,
 f1+chips(('mo',),'mo',G=g1,off={'mo':(0,-150)})+t('The one',C('Montagny','#f08a72'),'White only, from Chardonnay. 428.7 ha.',130)+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(6)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.6);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'south',130))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

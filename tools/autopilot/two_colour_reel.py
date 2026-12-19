import json,sys,os,asyncio,subprocess,math
import numpy as np
from PIL import Image
sys.path.insert(0,'/home/claude/social/tools/autopilot');sys.path.insert(0,'/home/claude/social/tools/study_posts')
import make,owa
make.MEMBER.update({"kick":"Founding Members","title":"Become a Founding Member","line":"A numbered badge and first access to every new tool.","url":"openwineatlas.com/founding"})
def flat(src,dst,gold,red):
    a=np.asarray(Image.open(src).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    lum=a.mean(-1,keepdims=True)
    G=(r-b>25)&(g-b>15);R=(r-g>35)&~G
    for m,c in((G,gold),(R,red)):
        line=m&(lum[...,0]>165)
        a[m]=c; a[line]=np.minimum(255,np.array(c)*1.15)
    Image.fromarray(a.astype('uint8')).save(dst,quality=94)
def lab(x,y,t,c,ink='#0b0b0d',size=44):
    return f'<div style="position:absolute;left:{x}px;top:{y}px;transform:translate(-50%,-50%);background:{c};color:{ink};font:600 {size}px \'IBM Plex Sans\';padding:10px 24px;border-radius:40px;white-space:nowrap">{t}</div>'
def line(x1,y1,x2,y2,c):
    L=math.hypot(x2-x1,y2-y1);an=math.degrees(math.atan2(y2-y1,x2-x1))
    return f'<div style="position:absolute;left:{x1}px;top:{y1}px;width:{L}px;height:3px;background:{c};transform-origin:0 50%;transform:rotate({an}deg)"></div>'
fix={'ʃ':1}
def voice(d,reps):
    L=json.load(open(f'{d}/lines.json'));from kokoro_onnx.tokenizer import Tokenizer;tk=Tokenizer()
    for l in L['lines']:
        p=tk.phonemize(l['text'],L['lang'])
        for a,b in reps: p=p.replace(a,b)
        l['ph']=p
    json.dump(L,open(f'{d}/lines2.json','w'),ensure_ascii=False)
    out=subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_tts.py',f'{d}/lines2.json',d],capture_output=True,text=True,check=True).stdout
    r=json.loads(out[out.index('['):]);print([(x['dur'],x['ph']) for x in r]);return [x['dur'] for x in r]
RED='#e58a9b';GO='#e7c06a'
def A():
    flat('sa/a0.png','sa/f0.jpg',(231,192,106),(190,52,82));flat('sa/a1.png','sa/f1.jpg',(231,192,106),(190,52,82))
    sh='<div class="brand">Open Wine Atlas</div><div class="shade" style="height:1020px"></div>'
    def t(k,h,s='',hs=120): return f'<div class="block" data-fit="t" style="top:1105px;height:520px;left:80px;right:140px;overflow:hidden"><div class="kick">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:50px;margin-top:22px">{s}</div></div>'
    q=lab(568,495,'?','#f6eedd',size=80)
    nb=line(660,495,780,495,RED)+lab(850,495,'Clos de Bèze',RED)
    nc=line(600,850,780,850,GO)+lab(850,850,'Chambertin',GO)
    f0,f1=make.bg('sa/f0.jpg'),make.bg('sa/f1.jpg')
    return [f0+sh+q+t('Gevrey-Chambertin, Burgundy','This grand cru has two legal names.'),
      f1+sh+t('Grand cru · 15.3 ha','Chambertin-Clos de Bèze','Delimited area'),
      f0+sh+nb+t('On the label, either name','Chambertin-Clos de Bèze <span style="color:#e58a9b">or</span> Chambertin','',104),
      f0+sh+nb+nc+t('It only works one way','Chambertin can never be Clos de Bèze.','Chambertin, 12.9 ha, right next door',100),
      make.member_block(620)]
def B():
    for i in (0,1): flat(f'sb/b{i}.png',f'sb/f{i}.jpg',(231,192,106),(222,120,128))
    def pg(i,k,h,s,labs,hs=112):
        return f'''<div style="position:absolute;inset:0;background:#3d0f1c"></div><div style="position:absolute;left:0;top:720px;width:1080px;height:1200px"><img style="width:1080px;height:1200px;display:block" src="{owa.data_uri(f'sb/f{i}.jpg')}"><div style="position:absolute;left:0;right:0;top:0;height:120px;background:linear-gradient(#3d0f1c,rgba(61,15,28,0))"></div></div>
        <div class="block" data-fit="t" style="top:190px;height:560px;left:70px;right:70px;overflow:hidden;text-align:left"><div class="kick">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:48px;text-align:left;margin-top:18px">{s}</div></div>
        {labs}<div style="position:absolute;left:0;right:0;top:1655px;text-align:center;font:500 26px 'IBM Plex Mono';color:#e6dcc6"><span style="background:#17171a;padding:8px 22px;border-radius:24px">Outlines: whole communes · openwineatlas.com</span></div>'''
    o=720
    L0=lab(300,o+560,'Barolo','#0b0b0d','#e7c06a')+lab(890,o+420,'Barbaresco','#0b0b0d','#f2a5ab')
    L1=lab(590,o+480,'Barbaresco','#0b0b0d','#f2a5ab')
    two='''<div style="display:flex;gap:60px;margin-top:6px"><div><div style="font:500 170px 'Cormorant Garamond';color:#e7c06a;line-height:1;font-variant-numeric:lining-nums;margin-bottom:8px">38</div><div style="font:500 40px 'IBM Plex Sans';color:#f6eedd">months, Barolo</div></div><div><div style="font:500 170px 'Cormorant Garamond';color:#f2a5ab;line-height:1;font-variant-numeric:lining-nums;margin-bottom:8px">26</div><div style="font:500 40px 'IBM Plex Sans';color:#f6eedd">months, Barbaresco</div></div></div>'''
    return [pg(0,'Piedmont, Italy','Same grape. One waits a year longer. Why?','',L0,124),
      pg(0,'The grape','Both are 100% Nebbiolo.','Barolo: south-west of Alba. Barbaresco: north-east of Alba.',L0),
      pg(1,'The place','Barbaresco: lower, a little warmer.','Nebbiolo ripens slightly earlier. The wine is often more approachable young.',L1,104),
      pg(0,'The rule: minimum ageing',two,'12 months longer for Barolo.',L0),
      make.member_block(620)]
async def go(name,bodies,secs,preset,seed):
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main');fr=[]
    async with async_playwright() as p:
        br=await owa.launch(p)
        for i,b in enumerate(bodies): fr.append((await make.card(br,at,'/home/claude/libs',1080,1920,b,f'{name}-c{i}.jpg'),secs[i]))
        await br.close()
    print(make.video(fr,f'{name}-m.mp4',preset,seed))
for name,fn,d,reps,preset,seed in [
 ('reel-a',A,'va',[('ɡɹˈand kɹˈuː','ɡɹˈɒn kɹˈuː'),('tʃˈeɪmbətˌɪn','ʃˌɒmbeətˈan'),('klˈəʊz də bˈɛz','klˈəʊ də bˈɛz')],'alpine',100),
 ('reel-b',B,'vb',[('bˈaɹəlˌəʊ','bəɹˈəʊləʊ'),('bɑːbˈeəskəʊ','bˌɑːbəɹˈɛskəʊ'),('nɛbˈaɪəlˌəʊ','nˌɛbiˈəʊləʊ')],'dusk',102)]:
    du=voice(d,reps);secs=[round(x+.15+.35+.35,2) for x in du];secs[0]=max(secs[0],3.4)
    asyncio.run(go(name,fn(),secs,preset,seed))
    st=[];t=0
    for i,s in enumerate(secs): st.append(round(t+(.15 if i==0 else .4),2));t+=s   # card i starts fading in at t, fully in at t+.35
    json.dump(st,open(f'{d}/starts.json','w'));print(secs,st)
    subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py',f'{name}-m.mp4',d,f'{d}/starts.json',f'/home/claude/out/{name}.mp4'],check=True)
    subprocess.run(['cp',f'{name}-c0.jpg',f'/home/claude/out/{name}-cover.jpg'])

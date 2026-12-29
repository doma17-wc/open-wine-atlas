import json,sys,asyncio,subprocess
import numpy as np
from PIL import Image
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
def tint(s,d,BG,GOLD,RED):
    flat(s,d,GOLD,RED)
    a=np.asarray(Image.open(d).convert('RGB')).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    n=(np.abs(r-g)<14)&(np.abs(r-b)<16)
    l=a.mean(-1,keepdims=True)/22.
    t=np.array(BG)*np.clip(l,.85,3.0); a[n]=t[n]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(d,quality=94)
def build(name,bodies,vdir,preset,seed,first=3.6):
    n=len(bodies)
    du=[sf.info(f'{vdir}/l{i}.wav').duration for i in range(n)]
    secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],first);secs[-1]=max(secs[-1],3.3)
    asyncio.run(go(name,bodies,secs,preset,seed))
    st=[];T=0
    for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
    json.dump(st,open(f'{vdir}/starts.json','w'));print('secs',secs,'starts',st,'total',round(T,2))
    subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py',f'{name}-m.mp4',vdir,f'{vdir}/starts.json',f'/home/claude/out/{name}.mp4'],check=True)
    subprocess.run(['cp',f'{name}-c0.jpg',f'/home/claude/out/{name}-cover.jpg'])

import json,sys,asyncio,subprocess
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
import soundfile as sf
GO='#d9a531';RD='#9c1f3c';INK='#17130f'
def card_(k,h,s='',hs=96):
    return f'''<div style="position:absolute;left:56px;right:56px;top:1250px;height:440px;background:rgba(20,19,23,.95);border-radius:36px;box-shadow:0 10px 40px rgba(0,0,0,.25)"></div>
<div class="block" data-fit="t" style="top:1290px;height:370px;left:100px;right:100px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#e7c06a">{k}</div><div class="h" style="font-size:{hs}px;text-align:left;margin-top:14px">{h}</div><div class="sub" style="font-size:46px;margin-top:16px;text-align:left;color:#e6dcc6">{s}</div></div>'''
brand='<div style="position:absolute;left:0;right:0;top:150px;text-align:center"><span style="background:#17130f;color:#e7c06a;font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;padding:10px 24px;border-radius:30px">OPEN WINE ATLAS</span></div>'
foot='<div style="position:absolute;left:0;right:0;top:1712px;text-align:center;font:500 26px \'IBM Plex Mono\';color:#5b5246">Delimited areas · INAO 2026 · openwineatlas.com</div>'
f=[make.bg(f'sa/a{i}.png') for i in range(3)]
c=lambda x,y,t,col,ink='#fbf6ea',sz=40: lab(x,y,t,col,ink,sz)
PF=c(390,560,'Pouilly-Fuissé',GO,INK,44)
LV=line(875,930,905,930,RD)+c(985,930,'Loché',RD)+line(875,1060,890,1060,RD)+c(975,1060,'Vinzelles',RD,sz=36)
LV2=line(845,530,880,530,RD)+c(960,530,'Loché',RD)+line(845,900,860,900,RD)+c(960,900,'Vinzelles',RD,sz=38)
R=lambda x:f'<span style="color:#e58a9b">{x}</span>'
bodies=[f[0]+brand+PF+LV+card_('Mâconnais, Burgundy',f'Three Pouillys. One is {R("22 times")} bigger.','',104)+foot,
 f[1]+brand+PF+card_('Delimited area · 800.7 ha','Pouilly-Fuissé','Four villages below the rocks of Solutré and Vergisson.',110)+foot,
 f[2]+brand+LV2+card_('Just next door',f'Pouilly-Vinzelles {R("72.6 ha")}<br>Pouilly-Loché {R("35.2 ha")}','',84)+foot,
 f[0]+brand+PF+LV+card_('All three: white, from Chardonnay','22 premiers crus in 2020','Pouilly-Fuissé, the first in the Mâconnais.',96)+foot,
 make.member_block(620)]
du=[sf.info(f'va/l{i}.wav').duration for i in range(5)]
secs=[round(x+.85,2) for x in du];secs[0]=max(secs[0],3.4);secs[-1]=max(secs[-1],3.3)
asyncio.run(go('reel-a',bodies,secs,'warm',113))
st=[];T=0
for i,s in enumerate(secs): st.append(round(T+(.15 if i==0 else .4),2));T+=s
json.dump(st,open('va/starts.json','w'));print(secs,st)
subprocess.run([sys.executable,'/home/claude/social/tools/autopilot/voice_mix.py','reel-a-m.mp4','va','va/starts.json','/home/claude/out/reel-a.mp4'],check=True)
subprocess.run(['cp','reel-a-c0.jpg','/home/claude/out/reel-a-cover.jpg'])

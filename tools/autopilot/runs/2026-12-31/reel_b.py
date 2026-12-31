exec(open('common.py').read())
BG=(30,35,42);GAR=(184,62,82);CRM=(240,228,196)
for n in ('b0','b1','b2'): tint(f'B_{n}/{n}.png',f'f_{n}.jpg',BG,GAR,CRM)
GA='#e06a80';CR='#f0e4c4';INK='#1e232a';GL='#e9c06c'
sh='<div style="position:absolute;left:0;right:0;top:1120px;bottom:0;background:linear-gradient(rgba(30,35,42,0),rgb(30,35,42) 16%)"></div><div style="position:absolute;left:0;right:0;top:0;height:220px;background:linear-gradient(rgb(30,35,42) 50%,rgba(30,35,42,0))"></div>'
brand=f'<div style="position:absolute;left:70px;top:140px"><span style="font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:{GL};border:2px solid {GL};border-radius:30px;padding:10px 26px">OPEN WINE ATLAS · BURGUNDY</span></div>'
def t(k,h,s='',hs=108):
    return sh+brand+f'''<div class="block" data-fit="t" style="top:1240px;height:520px;left:70px;right:70px;overflow:hidden;text-align:left"><div style="width:90px;height:6px;background:{GA};margin:6px 0 24px;border-radius:3px"></div><div class="kick" style="color:#d5dbe4;text-align:left">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:52px;margin-top:14px;color:#e8ecf2;text-align:left">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1800px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#9aa6b6">Delimited areas overlap · INAO 2026 · openwineatlas.com</div>'
cc=line(330,640,300,330,CR)+lab(330,300,'Corton-Charlemagne',CR,INK,40)
co=line(640,720,780,990,GA)+lab(790,1010,'Corton',GA,'#fff',42)
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('b0','b1','b2')}
bodies=[F['b0']+t('Burgundy · a legend',f'Did an emperor’s beard make this hill {C("white",CR)}?','',112)+foot,
 F['b0']+cc+co+t('The hill of Corton · Côte de Beaune','One hill. Two grand crus.','',112)+foot,
 F['b1']+co+t('Grand cru · 160.5 ha',C('Corton',GA),'Mostly red. The only red grand cru of the Côte de Beaune.',120)+foot,
 F['b2']+cc+t('Grand cru · 71.9 ha',C('Corton-Charlemagne',CR),'White only. Chardonnay, on the upper slopes.',104)+foot,
 F['b0']+cc+co+t('The legend',f'Red wine stained {C("Charlemagne’s",CR)} white beard.','So, they say, white grapes were planted here.',98)+foot,
 make.member_block(620)]
build('reel-b',bodies,'vb','house',138,first=3.9)

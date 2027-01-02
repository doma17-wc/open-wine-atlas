exec(open('common.py').read())
BG=(25,22,42);GO=(242,216,142);RU=(220,86,112)
for n in ('b0','b1','b2'): tint(f'S_{n}/{n}.png',f'f_{n}.jpg',BG,GO,RU)
GC='#f2d88e';RC='#dc5670';INK='#19162a';CR='#efeaf6'
sh='<div style="position:absolute;left:0;right:0;top:1140px;bottom:0;background:linear-gradient(rgba(25,22,42,0),rgb(25,22,42) 10%)"></div><div style="position:absolute;left:0;right:0;top:0;height:230px;background:linear-gradient(rgb(25,22,42) 55%,rgba(25,22,42,0))"></div>'
brand=f'<div style="position:absolute;left:70px;top:140px"><span style="font:500 25px \'IBM Plex Mono\';letter-spacing:.22em;color:{CR};border:2px solid {GC};border-radius:30px;padding:10px 24px">OPEN WINE ATLAS · LOIRE</span></div>'
def t(k,h,s='',hs=104):
    return sh+brand+f'''<div style="position:absolute;left:70px;top:1250px;width:8px;height:250px;background:{RC};border-radius:4px"></div><div style="position:absolute;left:70px;top:1500px;width:8px;height:250px;background:{GC};border-radius:4px"></div>
<div class="block" data-fit="t" style="top:1240px;height:520px;left:110px;right:70px;overflow:hidden;text-align:left"><div class="kick" style="color:#d8d2e6;text-align:left">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:50px;margin-top:14px;color:{CR};text-align:left">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1800px;text-align:center;font:500 22px \'IBM Plex Mono\';color:#9d96b3">Delimited areas · INAO 2026 · openwineatlas.com</div>'
bo=line(250,430,300,330,RC)+lab(300,300,'Bourgueil',RC,INK,42)
ch=line(660,990,740,1050,GC)+lab(790,1070,'Chinon',GC,INK,42)
def riv(n,x,y,a,size=48): return f'<div style="position:absolute;left:{x}px;top:{y}px;transform:translate(-50%,-50%) rotate({a}deg);font:italic 700 {size}px \'Cormorant Garamond\';color:#9ccaf0;text-shadow:0 0 14px rgba(0,0,0,.95),0 0 4px #000">{n}</div>'
R=riv('Loire',700,415,-29)+riv('Vienne',975,1085,17)
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('b0','b1','b2')}
bodies=[F['b0']+bo+ch+R+t('Touraine, Loire',f'Two Loire reds. Which one also makes {C("white",GC)}?','',104)+foot,
 F['b0']+bo+ch+R+t('Both mainly Cabernet Franc',f'{C("Bourgueil",RC)} north of the Loire. {C("Chinon",GC)} south, on the Vienne.','',84)+foot,
 F['b1']+bo+R+t('3,436 ha',C('Bourgueil',RC),'Red and rosé only.',124)+foot,
 F['b2']+ch+R+t('The answer · 6,781.7 ha',C('Chinon',GC),'Red, rosé and a white from Chenin Blanc.',124)+foot,
 make.member_block(620)]
build('reel-b',bodies,'vb','house',152,first=4.0)

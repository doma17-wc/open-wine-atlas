exec(open('common.py').read())
BG=(17,23,30);CR=(236,226,196);GR=(132,212,98)
for n in ('a0','a1','a2','a3'): tint(f'S_{n}/{n}.png',f'f_{n}.jpg',BG,CR,GR)
CC='#ece2c4';GC='#84d462';INK='#11171e'
sh='<div style="position:absolute;left:0;right:0;top:0;height:660px;background:linear-gradient(rgb(17,23,30) 78%,rgba(17,23,30,0))"></div><div style="position:absolute;left:0;right:0;top:1480px;bottom:0;background:linear-gradient(rgba(17,23,30,0),rgb(17,23,30) 30%)"></div>'
brand=f'<div style="position:absolute;left:0;right:0;top:140px;text-align:center;font:500 25px \'IBM Plex Mono\';letter-spacing:.24em;color:{CC}">OPEN WINE ATLAS <span style="color:{GC}">●</span> CHABLIS</div>'
def t(k,h,s='',hs=92):
    return sh+brand+f'''<div class="block" data-fit="t" style="top:200px;height:400px;left:70px;right:70px;overflow:hidden;text-align:center"><div class="kick" style="color:#cfd8de">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:46px;margin-top:12px;color:#eef2f4">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1790px;text-align:center;font:500 22px \'IBM Plex Mono\';color:#8f9aa3">Delimited areas · INAO 2026 · openwineatlas.com</div>'
G=json.load(open('S_a0/geo.json'))['a0']
CH={'pr':((230,650),'Preuses'),'vd':((490,665),'Vaudésir'),'va':((790,680),'Valmur'),'bo':((170,1030),'Bougros'),'gr':((400,1250),'Grenouilles'),'cl':((700,1330),'Les Clos'),'bl':((930,1240),'Blanchot')}
def chips(ks,green=()):
    o=''
    for k in ks:
        (X,Y),n=CH[k];x,y=G[k];c=GC if k in green else CC
        o+=line(x,y,x+(X-x)*0.8,y+(Y-y)*0.8,c)+lab(X,Y,n,c,INK,34)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('a0','a1','a2','a3')}
ALL=list(CH)
bodies=[F['a0']+chips(ALL)+t('Chablis, Burgundy',f'Seven grands crus. One is named after {C("frogs",GC)}. Which one?','',86)+foot,
 F['a0']+chips(ALL)+t('Chablis Grand Cru · 106.6 ha','Seven climats. One hill.','',96)+foot,
 F['a1']+chips(('cl',))+t('The biggest · 29.3 ha','Les Clos','',120)+foot,
 F['a3']+chips(('gr',),('gr',))+t('The smallest · 9.4 ha',C('Grenouilles',GC),'In French, grenouilles means frogs.',116)+foot,
 F['a2']+chips(('gr',),('gr',))+t('At the foot of the hill','Near the Serein river','The story goes that its frogs gave the name.',96)+foot,
 make.member_block(620)]
build('reel-a',bodies,'va','lofi',149,first=4.2)

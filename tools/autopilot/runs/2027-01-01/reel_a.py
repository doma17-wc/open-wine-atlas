exec(open('common.py').read())
BG=(31,28,26);CU=(218,146,88);ICE=(150,206,236)
for n in ('a0','a1','a2','a3','a4'): tint(f'S_{n}/{n}.png',f'f_{n}.jpg',BG,CU,ICE)
CC='#da9258';IC='#96ceec';INK='#1f1c1a'
sh='<div style="position:absolute;left:0;top:0;height:960px;width:600px;background:linear-gradient(90deg,rgb(31,28,26) 80%,rgba(31,28,26,0))"></div>'
def t(k,h,s='',hs=84):
    return sh+f'''<div style="position:absolute;left:64px;top:150px;font:500 24px 'IBM Plex Mono';letter-spacing:.22em;color:{CC}">OPEN WINE ATLAS<br>NORTHERN RHÔNE</div>
<div style="position:absolute;left:64px;top:250px;width:8px;height:600px;background:{CC};border-radius:4px"></div>
<div class="block" data-fit="t" style="top:240px;height:640px;left:100px;width:440px;overflow:hidden;text-align:left"><div class="kick" style="color:#e9dccf;text-align:left">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:46px;margin-top:16px;color:#f1e7dd;text-align:left">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1862px;text-align:center;font:500 22px \'IBM Plex Mono\';color:#a89a8e">Delimited areas · INAO 2026 · openwineatlas.com</div>'
riv=f'<div style="position:absolute;left:905px;top:820px;transform:translate(-50%,-50%) rotate(80deg);font:italic 600 46px \'Cormorant Garamond\';color:#8fb8dc;text-shadow:0 0 12px rgba(0,0,0,.8)">Rhône</div>'
CH={'cr':((745,300),(930,440),'Côte-Rôtie',CC),'sj':((672,1100),(330,1130),'Saint-Joseph',CC),'he':((800,1440),(330,1330),'Hermitage',CC),'cz':((900,1420),(880,1200),'Crozes-Hermitage',CC),'co':((776,1735),(360,1720),'Cornas',CC)}
def chips(ks,alt=None):
    o=''
    for k in ks:
        (x,y),(X,Y),n,c=CH[k]
        if k==alt: c=IC
        o+=line(x,y,x+(X-x)*0.72,y+(Y-y)*0.72,c)+lab(X,Y,n,c,INK,36)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('a0','a1','a2','a3','a4')}
ALL=('cr','sj','he','cz','co')
bodies=[F['a0']+riv+chips(ALL)+t('Northern Rhône reds',f'Five Syrah names. Only one allows {C("no white grapes",IC)}.','',80)+foot,
 F['a1']+riv+chips(('cr',))+t('1 · Côte-Rôtie · 505.2 ha','Up to 20% Viognier','',88)+foot,
 F['a2']+riv+chips(('he','cz'))+t('2 · Hermitage · Crozes-Hermitage','Up to 15% Marsanne and Roussanne','Hermitage 145.5 ha. Crozes-Hermitage 4,226.4 ha.',80)+foot,
 F['a3']+riv+chips(('sj',))+t('3 · Saint-Joseph · 3,436.9 ha','Up to 10% Marsanne and Roussanne','',84)+foot,
 F['a4']+riv+chips(('co',),'co')+t('The odd one · 541.6 ha',C('Cornas',IC),'Red only. 100% Syrah. No white grapes.',110)+foot,
 make.member_block(620)]
build('reel-a',bodies,'va','house',140,first=4.0)

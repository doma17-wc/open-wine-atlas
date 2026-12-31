exec(open('common.py').read())
BG=(42,15,24);GOLD=(238,192,104);AQ=(132,206,214)
for n,src in (('a0','A/a0.png'),('a1','A_a1/a1.png'),('a2','A_a2/a2.png'),('a3','A_a3/a3.png')): tint(src,f'f_{n}.jpg',BG,GOLD,AQ)
g=json.load(open('A/geo.json'))['a0']
GC='#eec068';AC='#84ced6';INK='#2a0f18'
sh='<div style="position:absolute;left:0;right:0;top:0;height:640px;background:linear-gradient(rgb(42,15,24) 80%,rgba(42,15,24,0))"></div>'
def t(k,h,s='',hs=104):
    return sh+f'''<div style="position:absolute;left:0;right:0;top:120px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.26em;color:{GC}">OPEN WINE ATLAS · BORDEAUX</div>
<div style="position:absolute;left:470px;width:140px;top:168px;height:3px;background:{AC}"></div>
<div class="block" data-fit="t" style="top:200px;height:440px;left:70px;right:70px;overflow:hidden;text-align:center"><div class="kick" style="color:#ecd7cf">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:52px;margin-top:14px;color:#f4e6df">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1790px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#c9a9a6">Delimited areas · INAO 2026 · openwineatlas.com</div>'
def riv(x,y,txt,rot,size=50,c='#8fb8dc'): return f'<div style="position:absolute;left:{x}px;top:{y}px;transform:translate(-50%,-50%) rotate({rot}deg);font:italic 600 {size}px \'Cormorant Garamond\';color:{c};text-shadow:0 0 12px rgba(0,0,0,.8);white-space:nowrap">{txt}</div>'
bx,by=g['bx']
city=f'<div style="position:absolute;left:{bx-9}px;top:{by-9}px;width:18px;height:18px;border-radius:50%;background:#fff"></div>'+lab(bx+150,by-10,'Bordeaux','#f3efe9',INK,36)
gir=riv(640,770,'Gironde',-62)
CH={'pa':((385,692),(800,690),'Pauillac',GC),'ma':((518,1003),(860,1010),'Margaux',GC),'pl':((611,1495),(330,1650),'Pessac-Léognan',AC)}
def chips(ks):
    o=''
    for k in ks:
        (x,y),(X,Y),n,c=CH[k]; o+=line(x,y,x+(X-x)*0.72,y+(Y-y)*0.72,c)+lab(X,Y,n,c,INK,40)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('a0','a1','a2','a3')}
bodies=[F['a0']+gir+city+chips(('pa','ma','pl'))+t('The 1855 first growths',f'Five first growths. Only one is {C("not in the Médoc",AC)}.','',100)+foot,
 F['a1']+gir+city+chips(('pa',))+t('1 / 3 · Pauillac · 1,636.3 ha','Three first growths','Lafite Rothschild · Latour · Mouton Rothschild (since 1973)',104)+foot,
 F['a2']+gir+city+chips(('ma',))+t('2 / 3 · Margaux · 1,873.8 ha','One first growth','Château Margaux',110)+foot,
 F['a3']+gir+city+chips(('pl',))+t('The odd one · in the Graves',C('Château Haut-Brion',AC),'In Pessac, south of Bordeaux. Today: Pessac-Léognan.',104)+foot,
 F['a0']+gir+city+chips(('pa','ma','pl'))+t('The 1855 Classification',f'The only red ranked from {C("outside the Médoc",AC)}.','',100)+foot,
 make.member_block(620)]
build('reel-a',bodies,'va','lofi',137,first=3.9)

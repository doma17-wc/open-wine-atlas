exec(open('common.py').read())
BG=(30,27,24);GOLD=(240,180,86);TEAL=(84,200,192)
for n in ('a0','a_cc','a_br','a_vn','a1'): tint(f'A/{n}/{n}.png',f'A/{n}/f.jpg',BG,GOLD,TEAL)
geo=json.load(open('A/a0/geo.json'))['a0']
AM='#f0b456';TE='#54c8c0';INK='#1e1b18'
sh='<div style="position:absolute;left:0;right:0;top:0;height:860px;background:linear-gradient(rgb(30,27,24) 78%,rgba(30,27,24,0))"></div>'
def t(k,h,s='',hs=112):
    return sh+f'''<div style="position:absolute;left:80px;top:130px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{AM}">OPEN WINE ATLAS · TUSCANY</div>
<div class="block" data-fit="t" style="top:190px;height:600px;left:80px;right:90px;overflow:hidden;text-align:left"><div style="width:90px;height:6px;background:{TE};margin:10px 0 26px;border-radius:3px"></div><div class="kick" style="color:#e8d9c4;text-align:left">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:56px;margin-top:16px;color:#efe4d4;text-align:left">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1780px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#bfae96">Outlines: whole communes · openwineatlas.com</div>'
sea='<div style="position:absolute;left:50px;top:1705px;font:italic 500 40px \'Cormorant Garamond\';color:#7fb6d6">Tyrrhenian Sea</div>'
nm={'cc':'Chianti Classico','br':'Brunello','vn':'Vino Nobile','bo':'Bolgheri'}
POS={'cc':(850,930),'br':(560,1650),'vn':(900,1560),'bo':(270,1170)}
def chips(which,hi=None):
    o=''
    for k in which:
        x,y=geo[k]; X,Y=POS[k]; c=TE if (k=='bo' and hi) else AM
        o+=line(x,y,x+(X-x)*0.8,y+(Y-y)*0.8,c)+lab(X,Y,nm[k],c,INK,40)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'A/{n}/f.jpg') for n in ('a0','a_cc','a_br','a_vn','a1')}
A=('cc','br','vn','bo')
bodies=[F['a0']+sea+chips(A)+t('Central Italy',f'Four Tuscan names. Only one is not {C("Sangiovese",TE)}.','',112)+foot,
 F['a_cc']+sea+chips(('cc',))+t('1 / 4 · Between Florence and Siena','Chianti Classico','At least 80% Sangiovese.',112)+foot,
 F['a_br']+sea+chips(('br',))+t('2 / 4 · Montalcino','Brunello di Montalcino','100% Sangiovese.',104)+foot,
 F['a_vn']+sea+chips(('vn',))+t('3 / 4 · Montepulciano','Vino Nobile di Montepulciano','At least 70% Sangiovese, called Prugnolo Gentile here.',96)+foot,
 F['a1']+sea+chips(A,'bo')+t('The odd one · on the coast',C('Bolgheri',TE),'Reds mostly Cabernet Sauvignon, Merlot and Cabernet Franc.',124)+foot,
 make.member_block(620)]
build('reel-a',bodies,'va','pulse',135,first=3.8)

exec(open('common.py').read())
BG=(14,34,27);GOLD=(236,196,104);COR=(240,128,112)
tint('B0/b0.png','B0/f0.jpg',BG,GOLD,COR)
geo=json.load(open('B0/geo.json'))['b0']
GC='#ecc468';CO='#f2907e';INK='#0e221b'
f0=make.bg('B0/f0.jpg')
sh='<div style="position:absolute;left:0;right:0;top:1000px;bottom:0;background:linear-gradient(rgba(14,34,27,0),rgb(14,34,27) 22%)"></div>'
def t(k,h,s='',hs=112):
    return sh+f'''<div class="block" data-fit="t" style="top:1170px;height:540px;left:80px;right:80px;overflow:hidden;text-align:left"><div class="kick" style="text-align:left;color:#bfe0cf">{k}</div><div class="h" style="font-size:{hs}px;text-align:left">{h}</div><div class="sub" style="font-size:50px;margin-top:16px;text-align:left;color:#e3efe7">{s}</div></div>
<div style="position:absolute;left:80px;top:1770px;font:500 24px 'IBM Plex Mono';letter-spacing:.06em;color:#9fc4b2">Delimited areas · INAO 2026 · openwineatlas.com</div>
<div style="position:absolute;right:80px;top:120px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC};border:2px solid {GC};padding:10px 22px;border-radius:30px">OPEN WINE ATLAS</div>'''
POS={'po':(830,330),'vo':(190,900)}
nm={'po':'Pommard','vo':'Volnay'}
def chips(which):
    o=''
    for k in which:
        x,y=geo[k]; X,Y=POS[k]; c=GC if k=='po' else CO
        o+=line(x,y,x+(X-x)*0.75,y+(Y-y)*0.75,c)+lab(X,Y,nm[k],c,INK,46)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
bodies=[f0+chips(('po','vo'))+t('Côte de Beaune, Burgundy',f'Same grape. Next door. Why is {C("Pommard",GC)} sturdier?','',112),
 f0+chips(('po','vo'))+t('Two villages that touch',f'{C("Pommard",GC)} and {C("Volnay",CO)}','Both red only, from Pinot Noir.',124),
 f0+chips(('po',))+t('Pommard · 336.1 ha',C('More clay','#ecc468'),'Sturdier reds, with more tannin.',140),
 f0+chips(('vo',))+t('Volnay · 241.6 ha',C('More limestone',CO),'Lighter, perfumed reds.',140),
 f0+chips(('po','vo'))+t('The answer','Same grape. Two soils. Two styles.','',120),
 make.member_block(620)]
build('reel-b',bodies,'vb','lofi',133)

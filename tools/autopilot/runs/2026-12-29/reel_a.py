exec(open('common.py').read())
BG=(40,20,42);GOLD=(236,196,104);ROSE=(236,120,160)
tint('A0/a0.png','A0/f0.jpg',BG,GOLD,ROSE);[tint(f'A_{k}/a_{k}.png',f'A_{k}/f.jpg',BG,GOLD,ROSE) for k in ('cn','gi','va')]; tint('A1/a1.png','A1/f1.jpg',BG,GOLD,ROSE)
geo=json.load(open('A0/geo.json'))['a0']
GC='#ecc468';RO='#ee8ab0';INK='#28142a'
sh='<div style="position:absolute;left:0;right:0;top:0;height:820px;background:linear-gradient(rgb(40,20,42) 74%,rgba(40,20,42,0))"></div>'
def t(k,h,s='',hs=112):
    return sh+f'''<div style="position:absolute;left:0;right:0;top:120px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC}">OPEN WINE ATLAS</div>
<div class="block" data-fit="t" style="top:180px;height:560px;left:70px;right:70px;overflow:hidden;text-align:center"><div style="width:60px;height:60px;margin:6px auto 18px;border:3px solid {RO};border-radius:50%"></div><div class="kick" style="color:#e6c9df">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:48px;margin-top:14px;color:#f1e3ec">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1780px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#c9a8bf">Delimited areas · INAO 2026 · openwineatlas.com</div>'
nm={'cn':'Châteauneuf-du-Pape','gi':'Gigondas','va':'Vacqueyras','mu':'Muscat de Beaumes-de-Venise'}
POS={'cn':(300,1590),'gi':(880,905),'va':(330,1150),'mu':(640,1680)}
def chips(which,hi=None):
    o=''
    for k in which:
        x,y=geo[k]; X,Y=POS[k]; c=RO if (k==hi or (k=='mu' and hi=='all')) else GC
        o+=line(x,y,x+(X-x)*0.8,y+(Y-y)*0.8,c)
        o+=lab(X,Y,nm[k],c,INK,40)
    return o
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
f0=make.bg('A0/f0.jpg');F={k:make.bg(f'A_{k}/f.jpg') for k in ('cn','gi','va')};f1=make.bg('A1/f1.jpg')
A=('cn','gi','va','mu')
bodies=[f0+chips(A)+t('Southern Rhône',f'Four Rhône names. Only one is {C("sweet",RO)}.','',118)+foot,
 F['cn']+chips(('cn',))+t('1 / 4 · 3,737.3 ha','Châteauneuf-du-Pape','Red and white. All dry.',112)+foot,
 F['gi']+chips(('gi',))+t('2 / 4 · 1,736 ha','Gigondas','Below the Dentelles de Montmirail. Powerful Grenache-led reds.',124)+foot,
 F['va']+chips(('va',))+t('3 / 4 · 2,073.1 ha','Vacqueyras','Red, rosé and white.',124)+foot,
 f1+chips(A,'mu')+t('The sweet one · 1,263 ha',C('Muscat de Beaumes-de-Venise',RO),'Fortified during fermentation. Muscat à Petits Grains only.',96)+foot,
 make.member_block(620)]
build('reel-a',bodies,'va','house',132)

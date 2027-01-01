exec(open('common.py').read())
BG=(27,31,23);GO=(232,190,100);CO=(240,124,100)
for n in ('b0','b1','b2'): tint(f'S_{n}/{n}.png',f'f_{n}.jpg',BG,GO,CO)
GC='#e8be64';CC='#f07c64';INK='#1b1f17';CR='#efe6cf'
sh='<div style="position:absolute;left:0;right:0;top:1100px;bottom:0;background:linear-gradient(rgba(27,31,23,0),rgb(27,31,23) 14%)"></div><div style="position:absolute;left:0;right:0;top:0;height:200px;background:linear-gradient(rgb(27,31,23) 50%,rgba(27,31,23,0))"></div>'
brand=f'<div style="position:absolute;left:0;right:0;top:130px;text-align:center"><span style="font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:{CR};background:rgba(27,31,23,.85);border-top:3px solid {GC};border-bottom:3px solid {CC};padding:12px 30px">OPEN WINE ATLAS · BORDEAUX</span></div>'
def t(k,h,s='',hs=108):
    return sh+brand+f'''<div class="block" data-fit="t" style="top:1230px;height:540px;left:80px;right:80px;overflow:hidden;text-align:center"><div class="kick" style="color:#dfe3d2">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:52px;margin-top:14px;color:#eef0e4">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1800px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#a3aa94">Delimited areas · INAO 2026 · openwineatlas.com</div>'
po=line(470,830,300,1010,GC)+lab(290,1030,'Pomerol',GC,INK,42)
la=line(640,430,800,300,CC)+lab(800,290,'Lalande-de-Pomerol',CC,INK,42)
def bar(c='#9cc8ea',size=54): return f'<div style="position:absolute;left:560px;top:690px;transform:translate(-50%,-50%) rotate(28deg);font:italic 700 {size}px \'Cormorant Garamond\';color:{c};text-shadow:0 0 14px rgba(0,0,0,.95),0 0 4px #000">Barbanne</div>'
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
F={n:make.bg(f'f_{n}.jpg') for n in ('b0','b1','b2')}
bodies=[F['b0']+po+la+t('Bordeaux · right bank',f'Bigger than {C("Pomerol",GC)}. Still not Pomerol. Why?','',104)+foot,
 F['b0']+po+la+bar()+t('Two neighbours',f'{C("Pomerol",GC)}. Just north: {C("Lalande-de-Pomerol",CC)}.','',96)+foot,
 F['b1']+po+t('963.9 ha',C('Pomerol',GC),'Red only, mostly Merlot. No official classification.',120)+foot,
 F['b2']+la+t('1,386.6 ha',C('Lalande-de-Pomerol',CC),'Two communes: Lalande-de-Pomerol and Néac.',104)+foot,
 F['b0']+po+la+bar('#bfe0ff',66)+t('So why not Pomerol?',f'The {C("Barbanne",'#9cc8ea')} stream is the border.','North of it, the wine is Lalande-de-Pomerol.',100)+foot,
 make.member_block(620)]
build('reel-b',bodies,'vb','pulse',143,first=4.4)

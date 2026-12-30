exec(open('common.py').read())
BG=(16,24,44);GOLD=(238,198,108);RO=(232,120,150)
tint('B/b0/b0.png','B/b0/f.jpg',BG,GOLD,RO)
g=json.load(open('B/b0/geo.json'))['b0']
GC='#eec66c';BL='#8cc4ee';INK='#101a2c'
f0=make.bg('B/b0/f.jpg')
sh='<div style="position:absolute;left:0;right:0;top:1250px;bottom:0;background:linear-gradient(rgba(16,24,44,0),rgb(16,24,44) 22%)"></div><div style="position:absolute;left:0;right:0;top:0;height:330px;background:linear-gradient(rgb(16,24,44) 55%,rgba(16,24,44,0))"></div>'
brand=f'<div style="position:absolute;left:0;right:0;top:150px;text-align:center"><span style="font:500 26px \'IBM Plex Mono\';letter-spacing:.24em;color:{GC};border:2px solid {GC};border-radius:30px;padding:10px 26px">OPEN WINE ATLAS · BORDEAUX</span></div>'
def t(k,h,s='',hs=104):
    return sh+brand+f'''<div class="block" data-fit="t" style="top:1330px;height:440px;left:70px;right:70px;overflow:hidden;text-align:center"><div class="kick" style="color:#c9d6ea">{k}</div><div class="h" style="font-size:{hs}px">{h}</div><div class="sub" style="font-size:52px;margin-top:16px;color:#e6edf7">{s}</div></div>'''
foot='<div style="position:absolute;left:0;right:0;top:1800px;text-align:center;font:500 24px \'IBM Plex Mono\';color:#8fa3c2">Delimited area · INAO 2026 · openwineatlas.com</div>'
def riv(x,y,txt,rot,size=58,c=BL): return f'<div style="position:absolute;left:{x}px;top:{y}px;transform:translate(-50%,-50%) rotate({rot}deg);font:italic 600 {size}px \'Cormorant Garamond\';color:{c};text-shadow:0 0 12px rgba(0,0,0,.8);white-space:nowrap">{txt}</div>'
bx,by=g['bx']
city=f'<div style="position:absolute;left:{bx-9}px;top:{by-9}px;width:18px;height:18px;border-radius:50%;background:#fff"></div>'+lab(bx+20,by-70,'Bordeaux','#f3f0ea',INK,38)
rivers=riv(300,1215,'Garonne',52)+riv(610,700,'Dordogne',-18)+riv(150,470,'Gironde',62,46)
tide=lab(165,1105,'tidal','#8cc4ee',INK,36)+lab(800,760,'tidal','#8cc4ee',INK,36)
e2m=lab(560,1020,'Entre-deux-Mers','#101a2c',GC,42)
C=lambda x,c:f'<span style="color:{c}">{x}</span>'
bodies=[f0+city+e2m+t('Between two seas?',f'Entre-deux-Mers means {C("between two seas",GC)}. Why?','',100),
 f0+city+rivers+e2m+t('65,426.5 ha delimited area','Between two rivers.','The Garonne and the Dordogne.',112),
 f0+city+rivers+tide+e2m+t('The answer',f'Both rivers are tidal here. {C("Those are the two seas.",BL)}','',96),
 f0+city+rivers+e2m+t('The rule','Dry white wine only.','Reds from here are sold as Bordeaux or Bordeaux Supérieur.',112),
 make.member_block(620)]
build('reel-b',bodies,'vb','house',134,first=4.2)

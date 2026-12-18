"""Two-colour map stills: python3 stills.py spec.json OUT. spec: {base, w,h, first, shots:[{name,bbox,pad,maxzoom,gold:[ids],red:[ids]}], nocrus}"""
import sys,json,asyncio,os
sys.path.insert(0,'/home/claude/social/tools/autopilot');sys.path.insert(0,'/home/claude/social/tools/study_posts')
import owa
PAINT="""([dark]) => { const m=window.__map, S=['boolean',['feature-state','selected'],false], R=['boolean',['feature-state','red'],false];
 const N=dark?'#2a2a2e':'#e6dcc6', L=dark?'#6d6a63':'#a89a7c', G=dark?'#e7c06a':'#cf9a2c', GL=dark?'#f4d98e':'#8a5f10', W=dark?'#a8304a':'#8e1f38', WL=dark?'#e58a9b':'#5c0f20';
 m.getStyle().layers.filter(l=>['appellations','crus','grosslagen'].includes(l['source-layer'])).forEach(l=>{try{
  if(l.type==='fill'){m.setPaintProperty(l.id,'fill-color',['case',R,W,S,G,N]);m.setPaintProperty(l.id,'fill-opacity',['case',R,.92,S,.92,dark?.12:.0]);}
  if(l.type==='line'){m.setPaintProperty(l.id,'line-color',['case',R,WL,S,GL,L]);m.setPaintProperty(l.id,'line-opacity',['case',R,1,S,1,.28]);m.setPaintProperty(l.id,'line-width',['case',R,2.5,S,2.5,1]);}
 }catch(e){}})}"""
HIDE="""([nc]) => { const m=window.__map; m.getStyle().layers.forEach(l=>{ if(l.type==='symbol'||['wineries','winery-labels','vine-fill','vine-line','osm-vine-fill','osm-vine-line'].includes(l.id)||(nc&&l['source-layer']==='crus')) m.setLayoutProperty(l.id,'visibility','none')})}"""
MARK="""([g,r]) => { const m=window.__map; (window.__s||[]).forEach(f=>{try{m.setFeatureState(f,{selected:false,red:false})}catch(e){}}); window.OWA.clearSelected&&window.OWA.clearSelected(); window.__s=[];
 const src=Object.entries(m.getStyle().sources).filter(([k,v])=>v.type==='vector'&&!['base','poi','ovlo','geo','osm'].includes(k)).map(([k])=>k);
 [[g,{selected:true}],[r,{red:true}]].forEach(([ids,st])=>ids.forEach(id=>src.forEach(s=>['appellations','crus','grosslagen'].forEach(sl=>{const f={source:s,sourceLayer:sl,id};try{m.setFeatureState(f,st);window.__s.push(f)}catch(e){}}))))}"""
async def main(sp,out):
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main');srv,base=owa.serve(at.web);os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        br=await owa.launch(p);dark=sp.get('base','dark')=='dark'
        pg=await owa.atlas_page(br,base,'/home/claude/libs',sp['w'],sp['h'],storage={'base':sp.get('base','dark')})
        await pg.goto(f"{base}/index.html#{sp['first']}");await owa.wait_atlas(pg,2000)
        await pg.add_style_tag(content=owa.HIDE_UI);await pg.evaluate("()=>window.__map.setPadding({top:0,bottom:0,left:0,right:0})")
        geo={}
        for s in sp['shots']:
            b=s['bbox']
            await pg.evaluate("([b,p,z])=>window.__map.fitBounds([[b[0],b[1]],[b[2],b[3]]],{padding:p,maxZoom:z,duration:0})",[b,s['pad'],s.get('maxzoom',16)])
            nc=s.get('nocrus',sp.get('nocrus',True))
            for _ in range(2):
                await pg.evaluate(HIDE,[nc]);await pg.evaluate(PAINT,[dark]);await pg.evaluate(MARK,[s.get('gold',[]),s.get('red',[])]);await pg.evaluate(owa.IDLE)
            await pg.wait_for_timeout(1000)
            await pg.screenshot(path=f"{out}/{s['name']}.png")
            geo[s['name']]={k:await pg.evaluate("(c)=>{const q=window.__map.project(c);return [q.x,q.y]}",v) for k,v in sp.get('pts',{}).items()}
            print(s['name'],flush=True)
        json.dump(geo,open(f"{out}/geo.json",'w'));await br.close()
    srv.shutdown()
asyncio.run(main(json.load(open(sys.argv[1])),sys.argv[2]))

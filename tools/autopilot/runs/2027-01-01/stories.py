import sys,asyncio
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
async def main():
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main')
    CC='#da9258';IC='#96ceec'
    teaser=f'''<div style="position:absolute;inset:0;background:#1f1c1a"></div><div style="position:absolute;inset:0;opacity:.4">{make.bg('f_a0.jpg')}</div>
<div style="position:absolute;left:0;top:0;bottom:0;width:820px;background:linear-gradient(90deg,rgba(31,28,26,.97) 78%,rgba(31,28,26,0))"></div>
<div style="position:absolute;left:90px;top:330px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{CC}">OPEN WINE ATLAS · 10:05</div>
<div style="position:absolute;left:90px;top:400px;width:8px;height:980px;background:{CC};border-radius:4px"></div>
<div class="block" data-fit="t" style="top:390px;height:1000px;left:130px;width:520px;overflow:hidden;text-align:left"><div class="kick" style="color:#e9dccf;text-align:left">New reel this morning</div><div class="h" style="font-size:96px;text-align:left">Five Syrah names. Only one allows <span style="color:{IC}">no white grapes</span>.</div><div class="sub" style="font-size:50px;text-align:left;margin-top:20px">Which one? Guess, then watch.</div></div>'''
    inside=f'''<div style="position:absolute;inset:0;background:#1b1f17"></div>
<div class="block" data-fit="t" style="top:260px;height:330px;left:90px;right:90px;overflow:hidden"><div class="kick" style="color:#e8be64">Inside the Atlas</div><div class="h" style="font-size:100px">Two crus. Drawn at the same scale.</div></div>
<div style="position:absolute;left:150px;top:620px;width:780px;height:1000px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 4px #e8be64"><img style="width:780px;height:1000px;display:block" src="{owa.data_uri('inside-crop.png')}"></div>
<div class="block" data-fit="t" style="top:1650px;height:110px;left:90px;right:90px;overflow:hidden"><div class="sub" style="font-size:46px">Compare any two places. openwineatlas.com</div></div>'''
    async with async_playwright() as p:
        br=await owa.launch(p)
        await make.card(br,at,'/home/claude/libs',1080,1920,teaser,'/home/claude/out/story-teaser.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,inside,'/home/claude/out/story-inside.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,make.member_block(520),'/home/claude/out/story-member.jpg')
        await br.close()
asyncio.run(main())

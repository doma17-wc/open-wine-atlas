import sys,asyncio
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
async def main():
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main')
    GC='#eec068';AC='#84ced6'
    teaser=f'''<div style="position:absolute;inset:0;background:#2a0f18"></div><div style="position:absolute;inset:0;opacity:.5">{make.bg('f_a0.jpg')}</div>
<div style="position:absolute;left:0;right:0;top:0;height:1150px;background:linear-gradient(rgba(42,15,24,.97) 62%,rgba(42,15,24,0))"></div>
<div style="position:absolute;left:0;right:0;top:300px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{GC}">OPEN WINE ATLAS · 10:05</div>
<div class="block" data-fit="t" style="top:370px;height:640px;left:90px;right:90px;overflow:hidden;text-align:center"><div style="width:120px;height:4px;background:{AC};margin:10px auto 26px"></div><div class="kick" style="color:#ecd7cf">New reel this morning</div><div class="h" style="font-size:112px">Five first growths. Only one is <span style="color:{AC}">not in the Médoc</span>.</div><div class="sub" style="font-size:52px">Which one? Guess, then watch.</div></div>'''
    inside=f'''<div style="position:absolute;inset:0;background:#15181d"></div>
<div class="block" data-fit="t" style="top:260px;height:330px;left:90px;right:90px;overflow:hidden"><div class="kick" style="color:#7fd0e8">Inside the Atlas</div><div class="h" style="font-size:100px">Which place is this? One clue at a time.</div></div>
<div style="position:absolute;left:150px;top:620px;width:780px;height:1000px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 4px #7fd0e8"><img style="width:780px;height:1000px;display:block" src="{owa.data_uri('inside-crop.png')}"></div>
<div class="block" data-fit="t" style="top:1650px;height:110px;left:90px;right:90px;overflow:hidden"><div class="sub" style="font-size:46px">Guess from the clues, a study game. openwineatlas.com</div></div>'''
    async with async_playwright() as p:
        br=await owa.launch(p)
        await make.card(br,at,'/home/claude/libs',1080,1920,teaser,'/home/claude/out/story-teaser.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,inside,'/home/claude/out/story-inside.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,make.member_block(520),'/home/claude/out/story-member.jpg')
        await br.close()
asyncio.run(main())

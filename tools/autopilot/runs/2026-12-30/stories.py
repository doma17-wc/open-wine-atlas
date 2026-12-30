import sys,asyncio
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
async def main():
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main')
    AM='#f0b456';TE='#54c8c0'
    teaser=f'''<div style="position:absolute;inset:0;background:#1e1b18"></div><div style="position:absolute;inset:0;opacity:.55">{make.bg('A/a0/f.jpg')}</div>
<div style="position:absolute;left:0;right:0;top:0;height:1150px;background:linear-gradient(rgba(30,27,24,.97) 62%,rgba(30,27,24,0))"></div>
<div style="position:absolute;left:90px;top:300px;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{AM}">OPEN WINE ATLAS · 10:05</div>
<div class="block" data-fit="t" style="top:370px;height:640px;left:90px;right:90px;overflow:hidden;text-align:left"><div style="width:90px;height:6px;background:{TE};margin:10px 0 26px;border-radius:3px"></div><div class="kick" style="color:#e8d9c4;text-align:left">New reel this morning</div><div class="h" style="font-size:112px;text-align:left">Four Tuscan names. Only one is not <span style="color:{TE}">Sangiovese</span>.</div><div class="sub" style="font-size:52px;text-align:left">Which one? Guess, then watch.</div></div>'''
    inside=f'''<div style="position:absolute;inset:0;background:#141217"></div>
<div class="block" data-fit="t" style="top:260px;height:330px;left:90px;right:90px;overflow:hidden"><div class="kick" style="color:{AM}">Inside the Atlas</div><div class="h" style="font-size:100px">Your study notes, pinned to places.</div></div>
<div style="position:absolute;left:150px;top:620px;width:780px;height:1000px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 4px {AM}"><img style="width:780px;height:1000px;display:block" src="{owa.data_uri('inside-crop.png')}"></div>
<div class="block" data-fit="t" style="top:1650px;height:110px;left:90px;right:90px;overflow:hidden"><div class="sub" style="font-size:46px">The notebook in My atlas. openwineatlas.com</div></div>'''
    async with async_playwright() as p:
        br=await owa.launch(p)
        await make.card(br,at,'/home/claude/libs',1080,1920,teaser,'/home/claude/out/story-teaser.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,inside,'/home/claude/out/story-inside.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,make.member_block(520),'/home/claude/out/story-member.jpg')
        await br.close()
asyncio.run(main())

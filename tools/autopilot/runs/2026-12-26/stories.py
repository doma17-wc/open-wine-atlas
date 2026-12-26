import sys,asyncio
sys.argv=['x']
src=open('/home/claude/social/tools/autopilot/two_colour_reel.py').read().split("for name,fn,d,reps,preset,seed in [")[0]
exec(src)
async def main():
    from playwright.async_api import async_playwright
    at=owa.Atlas('/home/claude/main')
    G='#ecc468';PK='#f39cb0'
    teaser=f'''<div style="position:absolute;inset:0;background:#161f14"></div><div style="position:absolute;inset:0;opacity:.5">{make.bg('A/f0.jpg')}</div>
<div style="position:absolute;left:0;right:0;top:0;height:1100px;background:linear-gradient(rgba(22,31,20,.97) 55%,rgba(22,31,20,0))"></div>
<div style="position:absolute;left:0;right:0;top:300px;text-align:center;font:500 26px 'IBM Plex Mono';letter-spacing:.24em;color:{G}">OPEN WINE ATLAS · 10:05</div>
<div class="block" data-fit="t" style="top:380px;height:560px;left:90px;right:90px;overflow:hidden"><div class="kick" style="color:#b9c4a6">New reel this morning</div><div class="h" style="font-size:112px">Three Nebbiolo names. Only one also makes <span style="color:{PK}">white</span>.</div><div class="sub" style="font-size:52px">Which one? Guess, then watch.</div></div>'''
    inside=f'''<div style="position:absolute;inset:0;background:#141217"></div>
<div class="block" data-fit="t" style="top:270px;height:330px;left:90px;right:90px;overflow:hidden"><div class="kick" style="color:{G}">Inside the Atlas</div><div class="h" style="font-size:100px">Six games. Which one is yours?</div></div>
<div style="position:absolute;left:150px;top:640px;width:780px;height:820px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 4px {G}"><img style="width:780px;height:820px;display:block" src="{owa.data_uri('inside-crop.png')}"></div>
<div class="block" data-fit="t" style="top:1500px;height:150px;left:90px;right:90px;overflow:hidden"><div class="sub" style="font-size:48px">From true or false to guess from the clues.</div><div style="font:500 28px 'IBM Plex Mono';color:#bdb3a2;margin-top:18px;letter-spacing:.12em">openwineatlas.com</div></div>'''
    async with async_playwright() as p:
        br=await owa.launch(p)
        await make.card(br,at,'/home/claude/libs',1080,1920,teaser,'/home/claude/out/story-teaser.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,inside,'/home/claude/out/story-inside.jpg')
        await make.card(br,at,'/home/claude/libs',1080,1920,make.member_block(520),'/home/claude/out/story-member.jpg')
        await br.close()
asyncio.run(main())

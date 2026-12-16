"""Makes the artwork behind the share pictures (public/og-art) from the website's own drawings.
Run again only when the design changes: start the site on port 3400, then python3 scripts/og-art.py"""
import io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / 'public/og-art'
BASE = 'http://localhost:3400'
T = [('#EAF3FF', '#DCEAFF', '#C4DCFF'), ('#F0EFFF', '#E3E1FF', '#D3CEFF'), ('#F8F0FF', '#F0E1FF', '#E6CEFF'), ('#FFF0F6', '#FFE0EE', '#FFCBE0'), ('#FFF4E8', '#FFE8D2', '#FFDAB5'), ('#EBFBF4', '#D8F5EA', '#BEEEDA')]
SCENES = {'agent': ('/services/ai-agents', 0, 6.6), 'auto': ('/services/ai-automation', 1, 5.6), 'app': ('/services/mobile-app-development', 2, 4.6), 'web': ('/services/web-development', 3, 5.2), 'res': ('/services/results-as-a-service', 4, 6.4), 'vid': ('/services/video-animation', 5, 5.0), 'people': ('/about', 1, 2.0)}
BG = lambda t: f'background:radial-gradient(700px 520px at 100% 0,{T[(t+1)%6][2]},transparent 70%),radial-gradient(800px 560px at 0 100%,{T[t][2]},transparent 72%),linear-gradient(140deg,{T[t][0]},#fff 45%,{T[(t+1)%6][1]})'
STYLE = 'position:fixed;inset:0;z-index:9999;width:1200px;height:630px;overflow:hidden;'

with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)

    def shot(name):
        page.wait_for_timeout(350)
        Image.open(io.BytesIO(page.screenshot())).convert('RGB').save(OUT / f'{name}.jpg', quality=90, optimize=True)

    def card(html, tone, name, at=None):
        page.evaluate("""([html, style, at]) => {
          document.querySelectorAll('#og').forEach((e) => e.remove());
          const b = document.createElement('div'); b.id = 'og'; b.className = 'p'; b.style.cssText = style + ';zoom:1;font-size:17px'; b.innerHTML = html; document.body.append(b);
          if (at !== null) for (const a of b.getAnimations({ subtree: true })) { a.pause(); a.currentTime = at * 1000; }
        }""", [html, STYLE + BG(tone), at])
        shot(name)

    for name, (path, tone, at) in SCENES.items():
        page.goto(BASE + path)
        page.wait_for_timeout(500)
        inner = page.evaluate("() => { const h = document.querySelector('.hst'); return h.outerHTML }")
        card(f'<style>#og .hst{{position:absolute;left:640px;top:130px;width:500px;height:370px;box-shadow:0 0 0 12px rgba(255,255,255,.75),0 50px 70px -40px rgba(60,50,150,.75)}}#og .hst .stg{{scale:1.38}}#og .hst.ppl .pp9{{scale:.82}}</style>{inner}', tone, name, at)

    page.goto(BASE + '/services')
    page.wait_for_timeout(400)
    icons = page.evaluate("() => [...document.querySelectorAll('.dd .ic9')].slice(0, 6).map((e) => e.outerHTML)")
    card('<style>#og .grid{position:absolute;left:664px;top:118px;display:grid;grid-template-columns:repeat(3,146px);gap:22px}#og .grid>div{height:180px;border-radius:30px;background:linear-gradient(165deg,#fff,#f3f1ff);box-shadow:inset 0 0 0 1px rgba(110,100,200,.14),0 30px 40px -28px rgba(60,50,150,.6);display:grid;place-items:center}#og .ic9{width:88px!important;height:88px!important;border-radius:26px}#og .ic9 svg{width:46px;height:46px}</style><div class="grid">' + ''.join(f'<div>{i}</div>' for i in icons) + '</div>', 1, 'services')

    win = lambda img, l, t, w: f'<div style="position:absolute;left:{l}px;top:{t}px;width:{w}px;border-radius:18px;overflow:hidden;background:#fff;padding-top:26px;box-shadow:0 0 0 1px rgba(110,100,200,.16),0 44px 60px -34px rgba(60,50,150,.75)"><img src="/img/{img}.webp" style="display:block;width:100%;height:auto"></div>'
    card(win('purple', 720, 78, 460) + win('payyup', 630, 236, 470), 2, 'work')

    page.goto(BASE + '/')
    page.wait_for_timeout(500)
    sc = page.evaluate("() => document.querySelector('.sc').outerHTML")
    card(f'<style>#og .sc{{position:absolute;left:40px;top:124px;width:1800px;height:510px}}#og .cp7{{display:none!important}}#og .orb{{scale:1.5}}</style><div style="position:absolute;inset:0;-webkit-mask:linear-gradient(90deg,transparent 53%,#000 66%)">{sc}</div>', 0, 'home', 4.2)

    for t in range(6):
        lines = ''.join(f'<path d="M-10 {60+i*9}C60 {20+i*14} 90 {170-i*12} 210 {70+i*11}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>' for i in range(8))
        card(f'<div style="position:absolute;left:690px;top:115px;width:430px;height:400px;border-radius:40px;overflow:hidden;background:linear-gradient(140deg,{T[t][2]},{T[(t+1)%6][2]});box-shadow:0 0 0 12px rgba(255,255,255,.75),0 50px 70px -40px rgba(60,50,150,.75)"><svg viewBox="0 0 200 200" preserveAspectRatio="none" style="width:100%;height:100%;display:block">{lines}</svg></div>', t, f'post-{t}')

# Link-preview images (og:image): the game's, public/og.jpg (the Mulassa in the menu's night hero, 16/12/2026), and the mini-games' pages'
# public/og-jocs.jpg (/jocs/), public/og-pop.jpg (/pop/) public/og-lane.jpg (/lane/), public/og-memory.jpg (/memory/) and
# public/og-alchemy.jpg (/alchemy/).
# Shared MULASSA lettering and gold mulassa.cat pill over each page's art. The /jocs/ preview uses the approved J1 Fila
# layout: five text-free game icons in a row on a warm dark background, three over two in the square version.
# The other pages use full-bleed art. A new game's page = one more entry in PAGES.
#   python3 tools/social/og/build.py            HTML in output/og/, rendered by headless Chrome, JPEGs into public/
#   python3 tools/social/og/build.py --html     only the HTML, to look at it in a browser
#   python3 tools/social/og/build.py og-lane og-lane-1x1     only those images, the others' bytes untouched
import pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / 'output' / 'og'
P = '../../public'  # the art and fonts, relative to OUT
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

CSS = f"""@font-face{{font-family:'Baloo 2';src:url({P}/fonts/baloo-2-latin.woff2) format('woff2');font-weight:400 800}}
@font-face{{font-family:'Jersey 10';src:url({P}/fonts/jersey-10-latin.woff2) format('woff2')}}
*{{box-sizing:border-box;margin:0}}html,body{{width:1200px;height:var(--h);overflow:hidden;background:#15112a}}
.sq .logo{{top:56px}}.sq .logo svg{{width:900px}}.sq .word{{font-size:120px;-webkit-text-stroke:22px #2a1a10}}.sq .word.tap{{font-size:96px}}.sq .pill{{bottom:90px;font-size:56px;padding:10px 60px 8px}}
body{{position:relative;font-family:'Baloo 2',system-ui,sans-serif}}
.bg{{position:absolute;inset:0;background-size:cover}}
.shade{{position:absolute;inset:0;background:linear-gradient(#000a,#0000 45%,#0000 62%,#000a)}}
.logo{{position:absolute;top:34px;left:0;right:0;display:flex;flex-direction:column;align-items:center}}
.logo svg{{display:block;width:520px;height:auto;filter:drop-shadow(0 6px 14px #0008)}}
.word{{margin-top:6px;font:800 76px/1 'Baloo 2';letter-spacing:.06em;-webkit-text-stroke:15px #2a1a10;paint-order:stroke fill;filter:drop-shadow(0 6px 14px #0008)}}
.games,.tap{{color:#f5c518}}.pop{{color:#ff7ac6}}.lane{{color:#ff8a3d;-webkit-text-stroke-color:#000}}.memory{{color:#5ee0a8;-webkit-text-stroke-color:#000}}.alchemy{{color:#e58bff;-webkit-text-stroke-color:#000}}
.pill{{position:absolute;left:50%;bottom:46px;translate:-50% 0;padding:8px 44px 6px;border-radius:999px;
  background:linear-gradient(180deg,#ffe066 0%,#f5c518 55%,#dfad13 100%);color:#2a1a10;font:800 40px/1.2 'Baloo 2';
  border:3px solid #2a1a10;box-shadow:0 5px 0 #2a1a10,0 12px 28px #000a}}
.jocs-bg{{position:absolute;inset:0;background:radial-gradient(62% 58% at 50% 54%,#3c2414 0%,#22140c 52%,#120b07 100%)}}
.jocs-stage{{position:absolute;left:50%;top:333.5px;translate:-50% -50%;display:flex;gap:20px;
  align-items:center;justify-content:center;--tile:200px;--radius:44px}}
.sq .jocs-stage{{top:638.5px;flex-wrap:wrap;width:calc(3 * var(--tile) + 56px);gap:28px;--tile:250px;--radius:56px}}
.jocs-tile{{position:relative;overflow:hidden;flex:none;width:var(--tile);height:var(--tile);border-radius:var(--radius);
  background:#1a120d;box-shadow:0 14px 30px #000b,0 3px 0 #0b0705}}
.jocs-tile img{{display:block;width:100%;height:100%;object-fit:cover}}
.jocs-tile::after{{content:'';position:absolute;inset:0;border-radius:inherit;
  box-shadow:inset 0 1.5px 0 #fff3d640,inset 0 0 0 1.5px #fff3d622}}
.jocs-stage ~ .shade{{display:none}}
.jocs-stage ~ .logo svg{{filter:drop-shadow(0 6px 14px #0009)}}"""
# the pages' own lettering (jocs/index.html, pop/index.html)
LOGO = (ROOT / 'src' / 'brand' / 'mulassa.svg').read_text()  # the logo (tools/brand/logo.py)

# J1 Fila source tiles, in menu order.
JOCS_TILES = ''.join(
    f'<div class="jocs-tile"><img src="../../tools/social/og/jocs-icons/{game}-512.png" alt=""></div>'
    for game in ('alchemy', 'tap', 'lane', 'memory', 'pop')
)
JOCS_ART = f'<div class="jocs-bg"></div><div class="jocs-stage">{JOCS_TILES}</div>'

PAGES = {  # name → (art, word)
    # Tap's: the menu's night hero (the Mulassa in the plaça, 16/12/2026), she whole on the right; the lettering and pill
    # in a column on the left, over a dark side
    'og': (f"""<div class="bg" style="background-image:url({P}/jocs/menu/hero/tap.jpg);background-position:54% 50%"></div><style>.shade{{background:linear-gradient(90deg,#000c,#0008 34%,#0000 55%)}}.logo{{right:auto;left:40px;width:520px;top:160px}}.logo svg{{width:470px}}.word{{font-size:60px;-webkit-text-stroke-width:12px;white-space:nowrap}}.pill{{left:300px}}</style>""", 'TAP TAP DANCE'),
    'og-jocs': (JOCS_ART, ''),
    'og-pop': (f"""<div class="bg" style="background-image:url({P}/jocs/menu/hero/pop.jpg);background-position:70% 50%"></div>""", 'POP'),
    # Lane's: the Mulassa side-on in the left lane and the Bou in the right one facing the Gegants, the lit campanar between
    # them with its cross clear of the lettering (tools/social/og/lane-run*.jpg: lane-icon/stage.mjs OG_SHOTS, lane-campanar/all.mjs)
    'og-lane': (f"""<div class="bg" style="background-image:url(../../tools/social/og/lane-run.jpg)"></div>""", 'LANE'),
    # Memory's: a board captured from the game, laid out under the logo (tools/social/og/memory-board*.jpg); no dark foot
    # on its flat board (the shade greyed the cards' names)
    'og-memory': (f"""<div class="bg" style="background-image:url(../../tools/social/og/memory-board.jpg)"></div><style>.shade{{background:linear-gradient(#000a,#0000 45%)}}</style>""", 'MEMORY'),
    # Alchemy's: the Mulassa at her cauldron, full bleed (tools/social/og/alchemy-mulassa.jpg, the menu's hero before it became
    # the cauldron alone); she and the cauldron fill its height, so the lettering and pill take the bare wall on the left
    'og-alchemy': (f"""<div class="bg" style="background-image:url(../../tools/social/og/alchemy-mulassa.jpg);background-position:62% 50%"></div><style>.shade{{background:linear-gradient(90deg,#000a,#0000 45%)}}.logo{{right:auto;width:480px;top:150px}}.logo svg{{width:420px}}.pill{{left:240px}}</style>""", 'ALCHEMY'),
}
# Google's result thumbnail is square, cut from the middle of og:image: each page also names a 1200×1200 one in its JSON-LD
# image
SQUARE = {
    # the hero lower and smaller, the Mulassa under the lettering on the night sky's colour
    'og-1x1': (f"""<div class="bg" style="background:#0c1428 url({P}/jocs/menu/hero/tap.jpg) no-repeat -1074px 100%/auto 860px"></div><div class="bg" style="background:linear-gradient(#0c1428 340px,#0c142800 480px)"></div>""", 'TAP TAP DANCE'),
    'og-jocs-1x1': (JOCS_ART, ''),
    'og-pop-1x1': (f"""<div class="bg" style="background-image:url({P}/jocs/menu/hero/pop.jpg);background-position:48% 50%"></div>""", 'POP'),
    'og-lane-1x1': (f"""<div class="bg" style="background-image:url(../../tools/social/og/lane-run-1x1.jpg)"></div>""", 'LANE'),
    'og-memory-1x1': (f"""<div class="bg" style="background-image:url(../../tools/social/og/memory-board-1x1.jpg)"></div><style>.shade{{background:linear-gradient(#000a,#0000 45%)}}</style>""", 'MEMORY'),
    # the hero lower and smaller, the whole scene under the lettering on the bench's night colour
    'og-alchemy-1x1': (f"""<div class="bg" style="background:#1b1420 url(../../tools/social/og/alchemy-mulassa.jpg) no-repeat -840px 100%/auto 800px"></div><div class="bg" style="background:linear-gradient(#1b1420 400px,#1b142000 520px)"></div><style>.shade{{display:none}}.sq .pill{{bottom:28px}}</style>""", 'ALCHEMY'),
}

# Smaller copies of the square compositions for the in-game Novetats sheet.
NEWS_POSTERS = {
    'news-lane': SQUARE['og-lane-1x1'],
    'news-memory': SQUARE['og-memory-1x1'],
    'news-alchemy': SQUARE['og-alchemy-1x1'],
}

def page(art, word, h, show_pill):
    pill = '<div class="pill">mulassa.cat</div>' if show_pill else ''
    return f"""<!doctype html><html lang="ca" style="--h:{h}px"><meta charset="utf-8"><style>{CSS}</style><body class="{'sq' if h == 1200 else ''}">{art}<div class="shade"></div>
<div class="logo">{LOGO}{f'<div class="word {word.split()[0].lower()}">{word}</div>' if word else ''}</div>{pill}</body></html>"""

OUT.mkdir(parents=True, exist_ok=True)
SIZES = {**{n: (a, w, 630) for n, (a, w) in PAGES.items()}, **{n: (a, w, 1200) for n, (a, w) in (SQUARE | NEWS_POSTERS).items()}}
ONLY = [a for a in sys.argv[1:] if not a.startswith('--')]
SIZES = {n: v for n, v in SIZES.items() if not ONLY or n in ONLY}
for name, (art, word, h) in SIZES.items():
    (OUT / f'{name}.html').write_text(page(art, word, h, show_pill=name not in NEWS_POSTERS))
if '--html' in sys.argv:
    sys.exit(0)
with tempfile.TemporaryDirectory() as profile:
    for name, (_, _, h) in SIZES.items():
        png = OUT / f'{name}.png'
        # headless: never a window over the owner's (AGENTS.md); the fonts load from files, the budget lets them settle
        subprocess.run([CHROME, '--headless=new', '--hide-scrollbars', f'--user-data-dir={profile}', f'--window-size=1200,{h}',
                        '--virtual-time-budget=3000', f'--screenshot={png}', (OUT / f'{name}.html').as_uri()], check=True, capture_output=True)
        if name in NEWS_POSTERS:
            subprocess.run(['sips', '-z', '540', '540', str(png)], check=True, capture_output=True)
        # shortcut: sips is macOS's (the square at 80: the three figures' at 85 went past 300 KB); on another system convert with any tool at JPEG quality 85
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80' if h == 1200 else '85', str(png), '--out', str(ROOT / 'public' / f'{name}.jpg')], check=True, capture_output=True)
        print(f'public/{name}.jpg')

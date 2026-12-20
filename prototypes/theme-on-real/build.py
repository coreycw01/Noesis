"""Builds desk.html, inquiries.html, positions.html: each captured page
(*.base.html, saved from the deployed demo) with theme-layer.html injected.
Run: python3 -I build.py   (from this folder)"""
import base64, pathlib
here = pathlib.Path(__file__).parent
assets = here.parent / 'theme-assets'
import re
def heavier(svg):
    # The hairlines of the letterforms read scrawny at 26px: trace each glyph in its own ink.
    svg = re.sub(r'<path fill="(#[0-9A-Fa-f]{6})" transform=', r'<path fill="\1" stroke="\1" stroke-width="22" stroke-linejoin="round" transform=', svg)
    # Book covers and spine: same treatment, pages left as they are.
    svg = re.sub(r'<path fill="(#[0-9A-Fa-f]{6})" d="M(229|236)', r'<path fill="\1" stroke="\1" stroke-width="16" stroke-linejoin="round" d="M\2', svg)
    return svg.replace('stroke-width="25"', 'stroke-width="40"')
uri = lambda svg: 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()
night_mark = (assets / 'noesis-book-star.svg').read_text()
# On light grounds the dark tile turned into a blob, so Day draws the mark straight on the paper.
day_mark = night_mark.replace('<rect width="64" height="64" rx="14" fill="#261d38"/>', '') \
                     .replace('fill="#d9c1ff"', 'fill="#6a45b0"').replace('fill="#fff3df"', 'fill="#3b2758"')
layer = (here / 'theme-layer.html').read_text() \
    .replace('__MARK_DAY__', uri(day_mark)).replace('__MARK_NIGHT__', uri(night_mark)) \
    .replace('__WORD_DAY__', uri(heavier((assets / 'noesis-wordmark.svg').read_text()))) \
    .replace('__WORD_NIGHT__', uri(heavier((assets / 'noesis-wordmark-night.svg').read_text())))
evolution = (here / 'evolution-layer.html').read_text()
for name in ['desk', 'inquiries', 'positions', 'echoes', 'capsules']:
    base = (here / f'{name}.base.html').read_text()
    i = base.rfind('</body>')
    extra = evolution if name in ('echoes', 'capsules') else ''
    (here / f'{name}.html').write_text(base[:i] + layer + extra + base[i:])
    print('built', name)

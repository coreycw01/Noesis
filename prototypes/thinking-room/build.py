"""Builds index.html: Corey's instruments page (instruments.source.html, unchanged) with the
Thinking Room layered on top. Every instrument keeps its own code. The bridge and the dominoes are
reworked: their scripts go inside the page's own code block (the originals are renamed *Old), and
their styles go with the room layer. Run: python3 -I build.py"""
import pathlib, re
here = pathlib.Path(__file__).parent
src = (here / 'instruments.source.html').read_text()
styles, code = '', ''
for f in ('bridge-layer.html', 'dominoes-layer.html', 'ordertrap-layer.html', 'rulebox-layer.html', 'scope-layer.html', 'noesis-layer.html', 'match-layer.html', 'crucible-layer.html', 'polish-layer.html', 'play-layer.html'):
    t = (here / f).read_text()
    code += '\n'.join(re.findall(r'<script>(.*?)</script>', t, re.S)) + '\n'
    styles += ''.join(re.findall(r'<style[^>]*>.*?</style>', t, re.S))
for fn in ('drawBridge', 'drawTree', 'drawOT', 'otPanel', 'drawRB', 'drawMachine', 'drawChair', 'drawDice', 'throwDice', 'drawSieve', 'drawVeil', 'veilPanel', 'drawShip', 'shPanel', 'drawSort', 'sortPanel', 'dicePanel', 'drawFuse'):
    assert src.count(f'function {fn}(') == 1, fn
    src = src.replace(f'function {fn}(', f'function {fn}Old(')
# Sources added to two instruments' end text.
for old, new in [
    ('In the app, your versions and any case that changed sides go into Concept Test Bench as new cases.', 'This is the oldest exercise in philosophy: in Plato\'s Laches, Socrates asks two generals to define courage, and each definition falls to a counterexample. In the app, your versions and any case that changed sides go into Concept Test Bench as new cases.'),
    ("That's the rule systems thinkers use for causal loops.", "That's the sign rule from system dynamics, the field Jay Forrester started at MIT; John Sterman's Business Dynamics (2000) sets it out."),
]:
    assert src.count(old) == 1, old
    src = src.replace(old, new)
boot = '/* ================= boot ================= */'
assert src.count(boot) == 1
src = src.replace(boot, code + boot)
# The page's search description, updated for the room (the source's still mentions the old scale and valves).
src, n = re.subn(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="The Thinking Room: a walkable illustrated room with a window, a desk, a workbench and a hearth, where each thinking instrument is an object you click to play. Squeeze a definition in a caliper, crack a hidden rule in a box, turn an hourglass for the order trap, focus a telescope on a weekly thought experiment, set belt wheels to see a feedback loop, pour laptops through a sieve, build an analogy bridge and tip dominoes. Line-drawn in ink on warm paper, with a night mode.">', src)
assert n == 1
room = (here / 'room-layer.html').read_text()
i = src.rfind('</body>')
(here / 'index.html').write_text(src[:i] + styles + room + src[i:])
print('built index.html')
# The copy the app serves at /thinking-room/: the same room, plus the bridge
# that lets the app's Day and Night and calm motion reach it.
app = here.parent.parent / 'public' / 'thinking-room'
app.mkdir(parents=True, exist_ok=True)
(app / 'index.html').write_text(src[:i] + styles + room + '<script src="/thinking-room/bridge.js"></script>\n' + src[i:])
print('built public/thinking-room/index.html')

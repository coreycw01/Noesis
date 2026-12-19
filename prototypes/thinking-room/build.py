"""Builds index.html: Corey's instruments page (instruments.source.html, unchanged) with the
Thinking Room layered on top. Every instrument keeps its own code. Run: python3 -I build.py"""
import pathlib
here = pathlib.Path(__file__).parent
src = (here / 'instruments.source.html').read_text()
layer = (here / 'room-layer.html').read_text()
i = src.rfind('</body>')
(here / 'index.html').write_text(src[:i] + layer + src[i:])
print('built index.html')

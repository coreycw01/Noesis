"""Copies the instrument masters to the page the app serves. Run after changing masters.js:
python3 -I prototypes/instruments/copy-to-room.py"""
import pathlib, shutil
here = pathlib.Path(__file__).resolve().parent
shutil.copyfile(here / 'masters.js', here.parent.parent / 'public' / 'thinking-room' / 'masters.js')
print('copied masters.js to public/thinking-room')

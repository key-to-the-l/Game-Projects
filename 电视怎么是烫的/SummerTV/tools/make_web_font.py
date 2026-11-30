"""Subset the licensed Noto Sans CJK SC font for Web UI. Usage: python tools/make_web_font.py source.otf"""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1]
chars=set(chr(i) for i in range(32,127))
for p in [*root.glob('scripts/*.gd'),*root.glob('three/*.gd'),root/'three/Home2000.tscn']:
    chars.update(p.read_text('utf-8-sig'))
font=TTFont(sys.argv[1]);sub=subset.Subsetter();sub.populate(text=''.join(sorted(chars)));sub.subset(font)
for n in font['name'].names:
    if n.nameID in (1,3,4,6,16):n.string='SummerHouseSC'.encode(n.getEncoding())
font.save(root/'three/print/SummerHouseSC.otf')

"""Make the small Devanagari font used on screen. Needs `pip install fonttools brotli`.

Biodata files keep using the complete font; this copy only drops what the site's own
pages never use (narrow widths, very light and very heavy weights).
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
FONTS = Path(__file__).resolve().parents[1] / 'app/static/fonts'
font, options = TTFont(FONTS / 'NotoSansDevanagari.ttf'), subset.Options()
options.layout_features = ['*']
cutter = subset.Subsetter(options)
cutter.populate(unicodes=[*range(0x20, 0x7f), *range(0xa0, 0x100), *range(0x900, 0x980), 0x200c, 0x200d, 0x2010, 0x2013,
                          0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x2032, 0x2033, 0x20b9, 0x25cc])
cutter.subset(font)
font = instantiateVariableFont(font, {'wdth': 100, 'wght': (400, 700)})
font.flavor = 'woff2'
font.save(FONTS / 'NotoSansDevanagari-interface.woff2')

"""Compose full-page backgrounds from the original illustrations in artwork-masters.

Every design gets two sheets: the first page, and a quieter one for later pages.
Coordinates are points on A4 (595 x 842). Text and portraits are never drawn here.
Usage: python scripts/build_page_artwork.py [--only id,id]
"""
import argparse
import base64
import io
import math
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'scripts'))
from dotenv import dotenv_values
from PIL import Image
from playwright.sync_api import sync_playwright

from drawn_artwork import drawings
from painted_artwork import paintings

W, H = 595, 842
MASTERS = ROOT / 'artwork-masters/collection-v1'
PIECES = ROOT / 'artwork-masters/mitra-v1'
OUT = ROOT / 'app/static/artwork/templates'
FONTS = ROOT / 'app/static/fonts'
_cache = {}


def data(image, kind='PNG'):
    buffer = io.BytesIO()
    image.save(buffer, kind)
    return f'data:image/{kind.lower()};base64,' + base64.b64encode(buffer.getvalue()).decode()


def master(name, crop=None):
    """The illustration without its empty margins; `crop` is a fraction box of it."""
    key = name, crop
    if key not in _cache:
        folder = MASTERS if (MASTERS / f'{name}.png').exists() else PIECES
        im = Image.open(folder / f'{name}.png').convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox())
        if crop:
            im = im.crop(tuple(round(v * (im.width if i % 2 == 0 else im.height)) for i, v in enumerate(crop)))
        _cache[key] = data(im), im.width / im.height
    return _cache[key]


def art(name, x, y, w=None, h=None, sx=1, sy=1, rot=0, op=1, css='', crop=None):
    uri, ratio = master(name, crop)
    if w is None:
        w = h * ratio
    if h is None:
        h = w / ratio
    return f'<img src="{uri}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;opacity:{op};transform:rotate({rot}deg) scale({sx},{sy});{css}">'


def box(x, y, w, h, css):
    return f'<i style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{css}"></i>'


def frame(inset, color, line=1, radius=0, style='solid'):
    return box(inset, inset, W - 2 * inset, H - 2 * inset, f'border:{line}px {style} {color};border-radius:{radius}px')


def corners(name, size, inset=16, **kw):
    ratio = master(name)[1]
    h = size / ratio
    return ''.join(art(name, inset if sx > 0 else W - inset - size, inset if sy > 0 else H - inset - h, size, h, sx, sy, **kw)
                   for sx in (1, -1) for sy in (1, -1))


def symbol(text, y, size, color, font='Symbols', x=W / 2, op=1):
    return f'<b style="left:{x - 150}px;top:{y}px;width:300px;font:400 {size}px/1.25 {font};color:{color};opacity:{op}">{text}</b>'


def svg(body, op=1):
    return f'<svg viewBox="0 0 {W} {H}" style="opacity:{op}">{body}</svg>'


def filigree(color, inset=20, size=74, line=1.1):
    """A small lotus-and-scroll corner, drawn once and mirrored."""
    s = size / 100
    path = (f'<g fill="none" stroke="{color}" stroke-width="{line / s:.2f}" stroke-linecap="round">'
            '<path d="M0 100V26Q0 0 26 0H100M8 78V32Q8 8 32 8H78"/>'
            '<path d="M16 16Q46 14 48 40Q46 54 34 50Q26 44 34 38M16 16Q14 46 40 48Q54 46 50 34Q44 26 38 34"/>'
            '<path d="M16 16Q30 24 34 34M16 16Q24 30 34 34M56 14Q66 24 80 14M14 56Q24 66 14 80"/></g>'
            f'<g fill="{color}"><circle cx="16" cy="16" r="3.2"/><circle cx="86" cy="14" r="1.8"/><circle cx="14" cy="86" r="1.8"/></g>')
    out = ''
    for sx, x in ((1, inset), (-1, W - inset)):
        for sy, y in ((1, inset), (-1, H - inset)):
            out += f'<g transform="translate({x} {y}) scale({sx * s} {sy * s})">{path}</g>'
    return svg(out)


def ornate(color, inset=20, size=74, line=1.1):
    """Rules joining the filigree corners into one frame."""
    a, b = inset + size, inset
    rules = ''.join(f'<path d="{d}"/>' for d in (
        f'M{a} {b}H{W - a}', f'M{a} {H - b}H{W - a}', f'M{b} {a}V{H - a}', f'M{W - b} {a}V{H - a}',
        f'M{a - 16} {b + 6}H{W - a + 16}', f'M{a - 16} {H - b - 6}H{W - a + 16}', f'M{b + 6} {a - 16}V{H - a + 16}', f'M{W - b - 6} {a - 16}V{H - a + 16}'))
    return filigree(color, inset, size, line) + svg(f'<g fill="none" stroke="{color}" stroke-width="{line * .8}">{rules}</g>')


def rule(y, color, half=70, cx=W / 2):
    """A short ornamental divider."""
    return svg(f'<g stroke="{color}" fill="{color}" stroke-width="1"><path d="M{cx - half} {y}H{cx - 9}M{cx + 9} {y}H{cx + half}"/>'
               f'<path stroke="none" d="M{cx} {y - 4.5}L{cx + 4.5} {y}L{cx} {y + 4.5}L{cx - 4.5} {y}Z"/>'
               f'<circle stroke="none" cx="{cx - half}" cy="{y}" r="1.7"/><circle stroke="none" cx="{cx + half}" cy="{y}" r="1.7"/></g>')


def band(y, height, color):
    return box(0, y, W, height, f'background:{color}')


def phulkari(y, height, flip=1):
    crop = (.1, 0, .9, 1)
    w = height * master('phulkari-band', crop)[1]
    count = math.ceil(W / w)
    start = (W - count * w) / 2
    return ''.join(art('phulkari-band', start + i * w - .3, y, w + .6, height, 1 if i % 2 == 0 else -1, flip, crop=crop) for i in range(count))


def phulkari_side(x, width):
    """The same woven band turned to run down one edge."""
    crop = (.1, 0, .9, 1)
    length = width * master('phulkari-band', crop)[1]
    return ''.join(art('phulkari-band', x + width / 2 - length / 2, i * length + length / 2 - width / 2, length + .6, width,
                       1 if i % 2 == 0 else -1, 1, 90, crop=crop) for i in range(math.ceil(H / length)))


def patola(x, width):
    h = width / master('patola-band')[1]
    return ''.join(art('patola-band', x, i * h, width, h + .6, 1, 1 if i % 2 == 0 else -1) for i in range(math.ceil(H / h)))


def arch(name, head, split, inset=14):
    """An arch around the whole page: its curved head keeps its shape, the columns stretch."""
    w, bottom = W - 2 * inset, H - inset
    return (art(name, inset, inset, w, head, crop=(0, 0, 1, split))
            + art(name, inset, inset + head - .5, w, bottom - inset - head, crop=(0, split, 1, 1)))


def pattern(body, size, op):
    return svg(f'<defs><pattern id="p" width="{size}" height="{size}" patternUnits="userSpaceOnUse">{body}</pattern></defs>'
               f'<rect width="{W}" height="{H}" fill="url(#p)"/>', op)


def crescent(cx, cy, r, color, star=False):
    out = f'<path fill="{color}" d="M{cx + r * .55} {cy - r * .82}A{r} {r} 0 1 0 {cx + r * .55} {cy + r * .82}A{r * .8} {r * .8} 0 1 1 {cx + r * .55} {cy - r * .82}Z"/>'
    if star:
        out += five_star(cx + r * .62, cy, r * .42, color)
    return svg(out)


def five_star(cx, cy, r, color):
    points = [(cx + math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * .4), cy - math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * .4)) for i in range(10)]
    return '<polygon fill="%s" points="%s"/>' % (color, ' '.join(f'{x:.1f},{y:.1f}' for x, y in points))


def flower(cx, cy, r, color, centre):
    petals = ''.join(f'<ellipse cx="{cx}" cy="{cy - r * .58}" rx="{r * .34}" ry="{r * .5}" fill="{color}" transform="rotate({a} {cx} {cy})"/>' for a in range(0, 360, 72))
    return petals + f'<circle cx="{cx}" cy="{cy}" r="{r * .2}" fill="{centre}"/>'


def gem(cx, cy, r, color):
    return svg(f'<g fill="none" stroke="{color}" stroke-width="1.3" stroke-linejoin="round"><path d="M{cx - r} {cy - r * .3}L{cx - r * .55} {cy - r * .8}H{cx + r * .55}L{cx + r} {cy - r * .3}L{cx} {cy + r}Z"/>'
               f'<path d="M{cx - r} {cy - r * .3}H{cx + r}M{cx - r * .4} {cy - r * .3}L{cx} {cy + r}L{cx + r * .4} {cy - r * .3}L{cx} {cy - r * .8}L{cx - r * .4} {cy - r * .3}"/></g>')


def header_band(height, gradient, line, emblem):
    return (band(0, height, f'linear-gradient(150deg,{gradient})') + band(height, 3, line)
            + box(12, 12, W - 24, height - 24, f'border:.8px solid {line};opacity:.55') + emblem)


GOLD = '#c9a24d'
VIGNETTE = 'radial-gradient(ellipse at center,transparent 55%,{})'


def designs():
    """id -> (paper, first page, later pages)."""
    d = {}
    # First five themes
    d['editorial'] = ('#ffffff', band(0, 8, '#2f4945') + box(0, 834, W, 8, 'background:#2f4945'), band(0, 8, '#2f4945'))
    d['professional'] = ('#fcfdfe', box(0, 0, W, 190, 'background:#eef3f8') + box(0, 190, W, 3, 'background:#344e6a') + band(828, 14, '#344e6a'),
                         band(0, 14, '#344e6a') + band(828, 14, '#344e6a'))
    sun = lambda op: svg(''.join(f'<circle cx="595" cy="0" r="{r}" fill="#d9834f" opacity="{o}"/>' for r, o in ((300, .10), (235, .12), (170, .16)))
                         + ''.join(f'<circle cx="0" cy="842" r="{r}" fill="#d9834f" opacity="{o}"/>' for r, o in ((150, .10), (100, .14))), op)
    d['warm'] = ('#fff8f1', sun(1), sun(.6))
    trad = box(0, 0, W, H, 'background:' + VIGNETTE.format('rgba(118,60,67,.07)')) + ornate('#8a4a50', 20, 58) + frame(13, '#763c43', 1.6)
    d['traditional'] = ('#fffaf3', trad, trad)
    ivory = frame(18, '#b59f70', .9) + frame(23, '#b59f70', .5) + svg(''.join(f'<path d="M{x} {y - 9}L{x + 9} {y}L{x} {y + 9}L{x - 9} {y}Z" fill="#faf6e9" stroke="#b59f70"/>' for x in (20.5, W - 20.5) for y in (20.5, H - 20.5)))
    d['ivory'] = ('#faf6e9', ivory, ivory)

    # Indian collection
    d['craft-editorial-ivory'] = ('#f8f3ea', box(0, 0, 20, H, 'background:#6a2945') + box(24, 0, 1.2, H, 'background:#6a2945'), box(0, 0, 20, H, 'background:#6a2945') + box(24, 0, 1.2, H, 'background:#6a2945'))
    d['craft-modern-mono'] = ('#fafaf7', band(0, 12, '#242629'), band(0, 12, '#242629'))
    d['craft-sage-botanical'] = ('#faf7ee', art('sage-branch', 408, 516, h=330, rot=-8) + art('sage-branch', -62, -92, h=250, rot=142), art('sage-branch', 442, 590, h=250, rot=-8))
    lines = lambda r, w: f'<path d="M{r} {H - r}V{250 + r * .35}A{W / 2 - r} {228} 0 0 1 {W - r} {250 + r * .35}V{H - r}Z" fill="none" stroke="#b5603f" stroke-width="{w}"/>'
    terra = svg(f'<path d="M0 0H{W}V{H}H0Z M18 {H - 18}V256A{W / 2 - 18} 228 0 0 1 {W - 18} 256V{H - 18}Z" fill="#efd2bd" fill-rule="evenodd"/>' + lines(18, 5) + lines(28, 1.2))
    d['craft-terracotta-arch'] = ('#fdf6ee', terra, frame(18, '#b5603f', 4) + frame(27, '#b5603f', 1))
    deco = corners('deco-corner', 170, 16) + svg('<g stroke="#a08550" fill="none"><path d="M186 22H409M186 820H409M22 190V652M573 190V652"/><path d="M297.5 14L306 22L297.5 30L289 22ZM297.5 812L306 820L297.5 828L289 820Z" fill="#fbf8f0"/></g>')
    d['craft-midnight-art-deco'] = ('#fbf8f0', deco, deco)
    d['craft-paper-and-ink'] = ('#f8f1e6', art('ink-leaf', 452, 588, h=236, rot=14) + art('ink-leaf', 420, 690, h=120, rot=-38, op=.55), art('ink-leaf', 482, 660, h=170, rot=14))
    kolam = corners('kolam-corner', 114, 16)
    d['craft-southern-kolam'] = ('#fdf7ec', kolam, kolam)
    saree = ''.join(box(x, 0, 22, H, 'background:#a8322f') + box(x2, 0, 2, H, 'background:#a8322f') for x, x2 in ((0, 26), (573, 567)))
    d['craft-bengal-alpana'] = ('#fdfaf3', saree + art('alpana-ornament', 242.5, 24, 110) + art('alpana-ornament', 330, 600, 330, op=.10), saree + art('alpana-ornament', 330, 600, 330, op=.10))
    d['craft-gujarat-patola'] = ('#fbf5e9', patola(0, 50) + box(54, 0, 1.5, H, 'background:#af823d'), patola(0, 50) + box(54, 0, 1.5, H, 'background:#af823d'))
    pallu = lambda: box(14, 14, W - 28, H - 28, 'border:7px solid #1f5a4c') + frame(25, '#ad8a50', 1.6) + frame(30, '#ad8a50', .6)
    d['craft-paithani-peacock'] = ('#fbf6ea', pallu() + art('paithani-peacock', 425, 455, h=335), pallu() + art('paithani-peacock', 478, 625, h=165))
    rose = frame(16, '#b77774', 5) + frame(25, '#516956', 1.4) + frame(30, '#b77774', .6)
    d['craft-rajasthani-miniature'] = ('#fcf3e5', rose + art('miniature-pavilion', 211.5, 34, 172), rose + art('miniature-pavilion', 257.5, 34, 80))
    blue = ornate('#a58a55', 18, 58)
    d['craft-braj-krishna'] = ('#fbf7ec', blue + art('krishna', 428, 440, h=330) + art('braj-lotus', 356, 690, h=110, op=.9), blue + art('braj-lotus', 472, 640, h=160))
    d['craft-braj-lotus'] = ('#f9f6ec', art('braj-lotus', 372, 508, h=330, rot=8) + art('braj-lotus', -46, 690, h=170, rot=-14, op=.85), art('braj-lotus', 452, 640, h=205, rot=8))
    gold = ornate('#b98b3d', 16, 60) + frame(9, '#b98b3d', 2.2)
    d['craft-ganesha-ivory'] = ('#fdf8ea', gold + art('ganesha', 235.5, 34, 124), gold + art('ganesha', 262.5, 32, 70))
    saffron = band(0, 26, 'linear-gradient(90deg,#d9772b,#eba04a,#d9772b)') + band(30, 2, '#c08a3e') + band(816, 26, 'linear-gradient(90deg,#d9772b,#eba04a,#d9772b)') + band(810, 2, '#c08a3e')
    d['craft-ivory-saffron'] = ('#fdf8ea', saffron + art('ahimsa-geometry', 397, 670, 250, op=.16), saffron)
    leaf = frame(14, '#536448', 6) + frame(24, '#b98b3d', 1.4)
    d['craft-rama-heritage'] = ('#fbf5e6', leaf + art('rama', 416, 420, h=378), leaf)
    parchment = (box(0, 0, W, H, 'background:radial-gradient(ellipse at 30% 20%,#fbf1db,transparent 60%),radial-gradient(ellipse at 75% 80%,#f1dfbb,transparent 60%),' + VIGNETTE.format('rgba(120,80,35,.28)'))
                 + ornate('#7c5528', 26, 64, 1.2))
    d['craft-heritage-parchment'] = ('#f5e8cd', parchment, parchment)
    d['craft-sikh-phulkari'] = ('#fdf7ea', phulkari(0, 62) + phulkari(780, 62, -1), phulkari(0, 62) + phulkari(780, 62, -1))
    d['craft-phulkari-ik-onkar'] = ('#fdf7ea', phulkari(790, 52, -1) + band(0, 10, '#69364e') + band(13, 2, '#ae873d') + symbol('ੴ', 24, 62, '#a8762a', 'Gurmukhi'), phulkari(790, 52, -1) + band(0, 10, '#69364e') + band(13, 2, '#ae873d'))
    d['craft-phulkari-khanda'] = ('#fdf7ea', phulkari_side(0, 48) + phulkari_side(547, 48) + symbol('☬', 16, 70, '#23406b'), phulkari_side(0, 48) + phulkari_side(547, 48))
    d['craft-nikah-nocturne'] = ('#fbf7ea', arch('nikah-arch', 280, .45), frame(16, '#1f4a3a', 6) + frame(26, '#aa8c54', 1.4) + frame(31, '#aa8c54', .6))
    d['craft-christian-cathedral-ivory'] = ('#fcf9ef', arch('cathedral-window', 290, .35), frame(16, '#577064', 5) + frame(25, '#ad9565', 1.4))
    cross = svg('<path d="M297.5 112V160M282 127H313" stroke="#713c4b" stroke-width="5" stroke-linecap="round"/>')
    d['craft-cathedral-cross'] = ('#fcf9ef', frame(14, '#713c4b', 1.2) + arch('cathedral-window', 250, .35, 22) + cross, frame(16, '#713c4b', 4) + frame(24, '#ad9565', 1.2))
    jain = frame(16, '#925037', 1.6, 26) + frame(22, '#c79a4e', .8, 21)
    d['craft-jain-ahimsa'] = ('#fef9ef', jain + art('ahimsa-geometry', 215, 34, 165) + art('alpana-ornament', 337, 590, 300, op=.06, css='filter:hue-rotate(15deg)'), jain + art('ahimsa-geometry', 247.5, 34, 100))
    d['craft-dhamma-lotus'] = ('#fbf7ed', art('dhamma-lotus', 420, 446, h=380) + box(0, 0, 12, H, 'background:#384e70') + box(16, 0, 1.5, H, 'background:#a57b36'), art('dhamma-lotus', 484, 630, h=205) + box(0, 0, 12, H, 'background:#384e70') + box(16, 0, 1.5, H, 'background:#a57b36'))
    lotuses = art('dhamma-lotus', 22, 600, h=215, op=.9, sx=-1) + art('dhamma-lotus', 478, 600, h=215, op=.9)
    d['craft-dhamma-wheel'] = ('#fbf7ed', frame(15, '#a57b36', 1.6) + frame(20, '#a57b36', .6) + symbol('☸', 26, 72, '#a57b36') + symbol('☸', 290, 330, '#a57b36', op=.06) + art('dhamma-lotus', 474, 588, h=226, op=.95), frame(15, '#a57b36', 1.6) + frame(20, '#a57b36', .6) + art('dhamma-lotus', 500, 640, h=170))
    navy = 'linear-gradient(120deg,#173f77,#2a5fa3)'
    d['craft-ambedkarite-blue'] = ('#fbfcfe', band(0, 196, navy) + band(196, 3, GOLD) + box(28, 22, 128, 152, 'background:#f4f1e7;border:2px solid #c9a24d') + art('ambedkar', 34, 28, h=142, css='clip-path:inset(0)') + band(830, 12, '#173f77'), band(0, 12, '#173f77') + band(830, 12, '#173f77'))
    rail = box(0, 0, 34, H, 'background:' + 'linear-gradient(#173f77,#2a5fa3)') + box(38, 0, 2, H, f'background:{GOLD}')
    d['craft-equality-blue'] = ('#f9fbfe', rail + symbol('☸', 560, 300, '#2a5fa3', x=440, op=.07), rail)
    bheem = frame(14, '#1d4a88', 5) + frame(23, GOLD, 1.3)
    d['craft-ambedkarite-jai-bhim'] = ('#fbfcfe', bheem + art('ambedkar', 239, 34, 117), bheem)
    d['craft-equality-jai-bhim'] = ('#f9fbfe', band(0, 62, navy) + band(62, 3, GOLD) + band(828, 14, '#173f77') + symbol('☸', 330, 330, '#2a5fa3', op=.06), band(0, 14, '#173f77') + band(828, 14, '#173f77'))

    # March: VivahBiodata
    om = symbol('ॐ', 12, 42, '#f3d48b', 'Devanagari')
    star = svg(five_star(297.5, 38, 14, '#fff3cf'))
    d['vivah-maroon'] = ('#fffaf4', header_band(236, '#8b1a1a,#3a0808', GOLD, om) + band(830, 12, '#5a1010'), band(0, 12, '#5a1010') + band(830, 12, '#5a1010'))
    d['vivah-ivory'] = ('#f9f1e2', box(0, 0, W, H, 'background:linear-gradient(155deg,#fbf5e8,#efe0c8)') + ornate('#8b1a1a', 22, 58) + frame(12, '#8b1a1a', 2), box(0, 0, W, H, 'background:linear-gradient(155deg,#fbf5e8,#efe0c8)') + frame(12, '#8b1a1a', 2) + frame(18, '#8b1a1a', .7))
    stars = svg(''.join(f'<circle cx="{(i * 137) % 595}" cy="{(i * 89 + (i * i) % 53) % 842}" r="{.5 + (i % 4) * .35}" fill="#f1dfae" opacity="{.25 + (i % 5) * .13:.2f}"/>' for i in range(260) if not (52 < (i * 137) % 595 < 543 and 84 < (i * 89 + (i * i) % 53) % 842 < 800)))
    night = box(0, 0, W, H, 'background:linear-gradient(155deg,#1d1a5e,#060428)') + stars
    d['vivah-midnight'] = ('#0d0b3a', night + frame(18, '#c9b06a', 1) + crescent(297.5, 62, 22, '#f1dfae'), night + frame(18, '#c9b06a', 1))
    lattice = pattern('<path d="M20 0L40 20L20 40L0 20ZM20 9L31 20L20 31L9 20Z" fill="none" stroke="#d8bd74" stroke-width=".8"/>', 40, .10)
    green = box(0, 0, W, H, 'background:linear-gradient(155deg,#0f4a36,#041a12)') + lattice
    d['vivah-emerald'] = ('#0a3828', green + frame(16, '#d8bd74', 1.8, 14) + frame(23, '#d8bd74', .7, 10) + crescent(294, 60, 20, '#e5cd8a', True), green + frame(16, '#d8bd74', 1.8, 14) + frame(23, '#d8bd74', .7, 10))
    d['vivah-champagne'] = ('#fffdf6', header_band(236, '#b8942c,#6d5505', '#e9d48e', star) + band(830, 12, '#8a6d10'), band(0, 12, '#8a6d10') + band(830, 12, '#8a6d10'))
    d['vivah-slate'] = ('#fafcfe', header_band(236, '#2a4058,#0b1624', '#9fb6cf', svg('<path d="M297.5 20L312 36L297.5 52L283 36Z" fill="none" stroke="#cfdcea" stroke-width="1.6"/><path d="M297.5 28L304.500 36L297.5 44L290.500 36Z" fill="#cfdcea"/>')) + band(830, 12, '#162438'), band(0, 12, '#162438') + band(830, 12, '#162438'))
    d['vivah-blush'] = ('#fff9f6', header_band(236, '#d98a78,#9c4a37', '#f6d9c8', svg(flower(297.5, 37, 20, '#ffe9df', '#c8705f'))) + svg(''.join(flower(x, y, r, '#eeb3a4', '#c8705f') for x, y, r in ((548, 792, 34), (500, 812, 22), (40, 806, 22))), .55) + band(836, 6, '#c87060'), svg(''.join(flower(x, y, r, '#eeb3a4', '#c8705f') for x, y, r in ((548, 792, 34), (500, 812, 22), (562, 734, 20))), .55) + band(0, 8, '#c87060') + band(836, 6, '#c87060'))
    black = box(0, 0, W, H, 'background:linear-gradient(155deg,#26201c,#060402)') + frame(18, '#cda75c', 1.2) + frame(24, '#cda75c', .5)
    d['vivah-obsidian'] = ('#151110', black + gem(297.5, 62, 20, '#e2c27e'), black)

    # March: biodata-generator
    d['studio-minimal'] = ('#ffffff', band(0, 120, '#111827') + band(120, 4, '#2563eb'), band(0, 14, '#111827') + band(14, 2, '#2563eb'))
    raj = box(0, 0, W, H, 'background:' + VIGNETTE.format('rgba(122,16,34,.08)')) + frame(10, '#b8923a', 3, 5) + frame(17, '#b8923a', 1, 3, 'dashed')
    motif = lambda y: svg(''.join(f'<path d="M{x} {y - 5}L{x + 5} {y}L{x} {y + 5}L{x - 5} {y}Z" fill="{GOLD}"/>' for x in (120, 140, 455, 475)))
    d['studio-rajwadi'] = ('#fdf6f0', raj + box(24, 24, W - 48, 70, 'background:#7a1022') + motif(59) + box(24, H - 60, W - 48, 36, 'background:#7a1022;border-radius:2px') + symbol('ॐ', H - 60, 27, GOLD, 'Devanagari') + motif(H - 42), raj + box(24, 24, W - 48, 22, 'background:#7a1022'))
    d['studio-flora'] = ('#fdf8f7', box(0, 0, W, 214, 'background:#f8e6e2') + svg('<g fill="#efc9c2"><circle cx="78" cy="58" r="92" opacity=".5"/><circle cx="520" cy="66" r="110" opacity=".4"/><circle cx="40" cy="176" r="50" opacity=".4"/></g>') + art('sage-branch', 8, 2, h=205, rot=24, sx=-1) + art('sage-branch', 455, 2, h=205, rot=-24) + svg('<path d="M0 214H595" stroke="#2f6f6d" stroke-width="1.5" stroke-dasharray="4 3"/>'), box(0, 0, W, 16, 'background:#f8e6e2') + art('sage-branch', 480, 660, h=190, rot=-8))
    d['studio-editorial'] = ('#fafafa', box(0, 0, 214, H, 'background:#111827') + box(218, 44, 2, H - 88, 'background:#daa520') + rule(786, '#daa520', 56, 107), box(0, 0, 26, H, 'background:#111827') + box(30, 44, 2, H - 88, 'background:#daa520'))
    d['studio-classic'] = ('#f4f7fb', band(0, 178, '#003366') + band(172, 1.5, '#c8a951') + band(178, 3, '#c8a951') + band(808, 34, '#003366') + svg(''.join(f'<path d="M{x} 820L{x + 5} 825L{x} 830L{x - 5} 825Z" fill="#c8a951"/>' for x in (277.5, 297.5, 317.5))), band(0, 20, '#003366') + band(20, 2, '#c8a951') + band(822, 20, '#003366'))

    # March: ShaadiBio prototype
    ring = lambda c, op=1: svg(''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{c}" stroke-width="1"/>' for x, y in ((595, 0), (0, 842)) for r in (96, 108, 150)), op)
    mini = box(0, 0, W, H, 'background:linear-gradient(180deg,#fffdf9,#faf3e8)') + ring('#d8bb8c') + frame(20, 'rgba(194,154,98,.5)', 1, 16)
    d['shaadi-minimal-ivory'] = ('#fdf9f1', mini, mini)
    soft = box(0, 0, W, H, 'background:radial-gradient(circle at top left,rgba(236,190,192,.8),transparent 42%),radial-gradient(circle at bottom right,rgba(188,215,197,.95),transparent 46%),linear-gradient(180deg,#fffdf9,#f8f1ea)') + frame(18, 'rgba(180,120,120,.4)', 1, 16)
    d['shaadi-floral-soft'] = ('#fdf6f2', soft + art('dhamma-lotus', 470, 560, h=262, op=.9) + art('dhamma-lotus', 424, 660, h=165, op=.75, rot=-16), soft)
    royal = box(0, 0, W, H, 'background:linear-gradient(180deg,#7a1022,#4d0b18)') + box(0, 0, W, H, 'background:' + VIGNETTE.format('rgba(30,0,6,.45)')) + frame(16, '#cfaf4d', 1.6, 14) + frame(24, '#cfaf4d', .7, 10)
    d['shaadi-royal-maroon'] = ('#6b1020', royal + art('alpana-ornament', 250, 36, 95, css='filter:sepia(1) saturate(1.4) brightness(1.75) hue-rotate(5deg)') + art('alpana-ornament', 330, 590, 340, op=.10, css='filter:sepia(1) brightness(2)'), royal)
    ink = 'filter:grayscale(1) contrast(1.25);mix-blend-mode:multiply'
    d['shaadi-botanical-ink'] = ('#fbf9f4', art('sage-branch', 392, 480, h=360, rot=-6, css=ink) + art('sage-branch', -48, -78, h=230, rot=140, css=ink) + frame(16, '#4a4f4a', .8), art('sage-branch', 446, 600, h=232, rot=-6, css=ink) + frame(16, '#4a4f4a', .8))
    d.update(drawings(art))
    d.update(paintings(art))
    return d


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='')
    only = [i for i in parser.parse_args().only.split(',') if i]
    faces = ''.join(f'@font-face{{font-family:"{family}";src:url(data:font/ttf;base64,{base64.b64encode(next(FONTS.glob(glob)).read_bytes()).decode()})}}'
                    for family, glob in (('Symbols', 'NotoSansSymbols[[]wght].ttf'), ('Gurmukhi', 'NotoSansGurmukhi*.ttf'), ('Devanagari', 'TiroDevanagari*.ttf')))
    executable = dotenv_values(ROOT / '.env').get('CHROMIUM_EXECUTABLE')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=executable)
        page = browser.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2.2, java_script_enabled=False).new_page()
        for name, (paper, first, later) in designs().items():
            if only and name not in only:
                continue
            for suffix, body in (('', first), ('-next', later)):
                page.set_content(f'<style>{faces}*{{box-sizing:border-box}}body{{margin:0;width:{W}px;height:{H}px;position:relative;overflow:hidden;background:{paper}}}'
                                 f'img,i,b{{position:absolute;display:block}}b{{text-align:center}}svg{{position:absolute;inset:0;width:{W}px;height:{H}px}}</style>{body}', wait_until='load')
                page.evaluate('document.fonts.ready')
                image = Image.open(io.BytesIO(page.screenshot())).convert('RGB')
                image.save(OUT / f'{name}{suffix}.jpg', quality=88, optimize=True, progressive=True)
                image.save(OUT / f'{name}{suffix}.webp', quality=86, method=5)
            print(name, flush=True)
        browser.close()


if __name__ == '__main__':
    main()

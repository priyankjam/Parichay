"""Sixteen page backgrounds composed from painted pieces in artwork-masters/mitra-v1.

`paintings(art)` gives id -> (paper, first page, later pages) for build_page_artwork.py.
Coordinates are points on A4 (595 x 842).
"""
from drawn_artwork import H, W, diamond, divider, dot, gradient, outline, path, rect, star, svg


def clip(body, x, y, w, h, rot=0):
    """A window on the page; anything of `body` outside it is hidden."""
    return f'<i style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;overflow:hidden;transform:rotate({rot}deg)">{body}</i>'


def lines(color, soft, inset=16, gap=4, w=1):
    return outline(inset, color, w) + outline(inset + gap, soft, .5)


# Regional art ----------------------------------------------------------------------

def madhubani(first, art):
    """The painted border runs round the page, with a flower square at each corner."""
    edge, thick = 13, 32.4 if first else 20
    period = thick * 1252 / 120
    across, down = W - 2 * (edge + thick), H - 2 * (edge + thick)
    def strip(length, x, y, rot):
        repeats = round(length / period * 2) / 2
        step = length / repeats
        # A whole number of lotus-to-lotus lengths, centred, so both ends finish the same way.
        start = length / 2 - step * (.5 if repeats % 1 else 0) - step * 3
        body = ''.join(art('madhubani', start + i * step, 0, step + .4, thick) for i in range(7))
        return clip(body, x, y, length, thick, rot)
    out = strip(across, edge + thick, edge, 0) + strip(across, edge + thick, H - edge - thick, 180)
    for x, rot in ((edge + thick / 2, -90), (W - edge - thick / 2, 90)):
        out += strip(down, x - down / 2, H / 2 - thick / 2, rot)
    shapes = ''
    for x in (edge + thick / 2, W - edge - thick / 2):
        for y in (edge + thick / 2, H - edge - thick / 2):
            s = thick / 2
            shapes += rect(x - s, y - s, thick, thick, '#efe2cb', 'stroke="#1d1712" stroke-width="1.1"') + rect(x - s + 2.6, y - s + 2.6, thick - 5.2, thick - 5.2, '#a8321f', 'stroke="#1d1712" stroke-width=".7"')
            shapes += path(star(x, y, s * .68, 8, .5), '#f3e6cf', '#1d1712', .6) + path(star(x, y, s * .45, 8, .5, .39), '#d99a25', '#1d1712', .5) + dot(x, y, s * .16, '#2f6b35', 'stroke="#1d1712" stroke-width=".5"')
    return out + svg(shapes)


def pattachitra(first, art):
    if not first:
        return clip(art('pattachitra', -60, 0, 1252 / 144 * 46, 46) + art('pattachitra', -60 + 1252 / 144 * 46, 0, 1252 / 144 * 46, 46, sx=-1), 0, 0, W, 46) + svg(rect(0, H - 14, W, 14, '#a8321f') + path(f'M0 {H - 17}H{W}', stroke='#1d1712', width=1))
    dots = ''.join(dot(6 + i * 11.66, H - 8, 2, '#f1e3c6') + dot(11.83 + i * 11.66, H - 8, .9, '#dba02c') for i in range(51))
    foot = rect(0, H - 17, W, 17, '#a8321f') + path(f'M0 {H - 17}H{W}M0 {H - 20.5}H{W}', stroke='#1d1712', width=.9) + dots
    return art('pattachitra', -3, 0, 601, 69) + svg(foot)


def kalamkari(first, art):
    line = path(f'M{W - 24} 30V{H - 30}', stroke='#2e4a66', width=.9) + path(f'M{W - 28} 30V{H - 30}', stroke='#b0503a', width=.4)
    tree = art('kalamkari-tree', 16, 30, h=782) if first else art('kalamkari-tree', 16, H - 30 - 330, h=330)
    return svg(line) + tree


def pichwai(first, art):
    line = lines('#1f5447', '#c39a44', 14)
    top = path(f'M14 {H - 10}V14H{W - 14}V{H - 10}', stroke='#1f5447', width=1) + path(f'M18 {H - 10}V18H{W - 18}V{H - 10}', stroke='#c39a44', width=.5)
    if not first:
        return svg(line) + art('pond', W / 2 - 105, H - 14 - 46, 210)
    return svg(top) + art('pond', -1, H - 122, 597)


def chikankari(first, art):
    """The cloth hangs from the top edge; mirrored lengths carry it to both sides."""
    w = 476 if first else 300
    h, x = w * 309 / 1252, (W - w) / 2
    lift = 0 if first else -h * .36
    cloth = ''.join(art('chikankari', x + i * (w - .5), lift, w, h, sx=-1 if i else 1) for i in (-1, 0, 1))
    return clip(cloth, 0, 0, W, h + lift) + svg(divider(822, '#a9c0ac', '#5f8a74'))


def tanjore(first, art):
    if first:
        return art('tanjore-arch', -10, 4, 615, 834)
    beam = lambda y, rot: art('tanjore-arch', 12, y, W - 24, 24, rot=rot, crop=(.005, .9385, .995, 1))
    gold = gradient('gold', ((0, '#a97a1f'), (.5, '#ecd08a'), (1, '#a97a1f')))
    return svg(gold + path(f'M24 30V{H - 30}M{W - 24} 30V{H - 30}', stroke='#b98a2e', width=2.2) + path(f'M29 34V{H - 34}M{W - 29} 34V{H - 34}', stroke='#7a1f2b', width=.6)) + beam(12, 180) + beam(H - 36, 0)


# Flowers ---------------------------------------------------------------------------

def chinar(first, art):
    w = 196 if first else 118
    h = w * 435 / 412
    return svg(path(f'M{W - 20} {h + 30}V{H - h * .6 - 34}' if first else f'M{W - 20} {h + 30}V{H - 20}H20', stroke='#c99a5e', width=.8)) + art('chinar', W - 12 - w, 12, w, h, sx=-1) + (art('chinar', W - 12 - w * .6, H - 12 - h * .6, w * .6, h * .6, rot=180) if first else '')


def parijat(first, art):
    w = 190 if first else 116
    h = w * 435 / 404
    gap = h + 22
    out = path(f'M{w + 20} 18H{W - 18}V{H - gap}M{W - w - 20} {H - 18}H18V{gap}', stroke='#a9aed0', width=.8)
    return svg(out) + art('parijat', 10, 10, w, h) + art('parijat', W - 10 - w, H - 10 - h, w, h, rot=180)


def gulab(first, art):
    """A row of slim plants, tall and short by turns, as along the foot of a Mughal page."""
    tall = 88 if first else 52
    out = path(f'M0 {H - 15}H{W}', stroke='#b98a3c', width=1) + path(f'M0 {H - 11.5}H{W}', stroke='#8e2440', width=.5)
    count = 9 if first else 15
    step = W / count
    row = ''
    for i in range(count):
        h = tall * (.76 if (i - count // 2) % 2 == 0 else 1)  # A short plant in the middle leaves room for the page number.
        w = h * 257 / 451
        row += art('rose', step * (i + .5) - w / 2, H - 15 - h, w, h, sx=1 if i < count / 2 else -1)
    return svg(out) + row


def bougainvillea(first, art):
    w = 222 if first else 124
    return art('bougainvillea', W - w + 6, -6, w, w * 474 / 422, sx=-1) + svg(path(f'M30 {H - 20}H{W - 30}', stroke='#d9a3c4', width=.8) + diamond(W / 2, H - 20, 4, '#b5267c'))


def palash(first, art):
    w = 206 if first else 110
    h = w * 439 / 479
    return art('palash', W - w + 4, H - h + 4, w, h, sx=-1) + svg(path(f'M30 20H{W - 30}', stroke='#e0a77f', width=.8) + diamond(W / 2, 20, 4, '#d9531a'))


def champa(first, art):
    w = 176 if first else 108
    h = w * 473 / 415
    rule = path(f'M{w + 22} 18H{W - w - 22}M18 {h + 22}V{H - 18}H{W - 18}V{h + 22}', stroke='#cdb765', width=.8)
    return svg(rule) + art('champa', 8, 8, w, h) + art('champa', W - 8 - w, 8, w, h, sx=-1)


# Faith and blessings ---------------------------------------------------------------

def lakshmi_kamal(first, art):
    out = lines('#8e2450', '#cf9f4c', 15)
    for cx in (15, W - 15):
        for cy in (15, H - 15):
            out += dot(cx, cy, 7.5, '#fff6f3') + path(star(cx, cy, 8, 8, .5), '#d98aa4', '#8e2450', .5) + dot(cx, cy, 2, '#cf9f4c')
    w = 142 if first else 76
    return svg(out) + art('lakshmi', W / 2 - w / 2, 27, w)


def radha_krishna(first, art):
    """The couple stands at the right; the river bank runs on, mirrored, to the left edge."""
    w = 436 if first else 300
    h = w * 700 / 1524
    x = W - w + .5
    bank = art('radha-krishna', x - w * .5 + .6, H - h, w * .5, h, sx=-1, crop=(0, 0, .5, 1))
    if first:
        return bank + art('radha-krishna', x, H - h, w, h) + svg(path(f'M30 20H{W - 30}', stroke='#9fb4cf', width=.8) + diamond(W / 2, 20, 4, '#c39a44'))
    low = ''.join(art('radha-krishna', i * 199, H - 62, 199.4, 62, sx=sx, crop=(0, .62, .5, 1)) for i, sx in enumerate((1, -1, 1)))
    return low + svg(path(f'M30 20H{W - 30}', stroke='#9fb4cf', width=.8) + diamond(W / 2, 20, 4, '#c39a44'))


def parsi_gara(first, art):
    w = 168 if first else 104
    h = w * 522 / 476
    rule = path(f'M{w + 20} 18H{W - w - 20}M18 {h + 22}V{H - 18}H{W - 18}V{h + 22}', stroke='#a58bb5', width=.9) + path(f'M22 {h + 26}V{H - 22}H{W - 22}V{h + 26}', stroke='#9db59b', width=.5)
    return svg(rule) + art('gara', 8, 8, w, h) + art('gara', W - 8 - w, 8, w, h, sx=-1)


def marble(first, art):
    return art('marble', 0, -25, W, 892.5, sx=-1, op=.72 if first else .5) + svg(outline(20, '#b9975a', .7))


PAINTED = {
    'mitra-madhubani': ('#FBF5E6', madhubani), 'mitra-pattachitra': ('#FCF4E1', pattachitra), 'mitra-kalamkari': ('#FAF2E0', kalamkari),
    'mitra-pichwai': ('#F3F6EC', pichwai), 'mitra-chikankari': ('#EEF4EF', chikankari), 'mitra-kashmiri-chinar': ('#FBF6EE', chinar),
    'mitra-tanjore': ('#FDF6E6', tanjore), 'mitra-parijat': ('#F3F4FA', parijat), 'mitra-gulab': ('#FFF8F6', gulab),
    'mitra-bougainvillea': ('#FFF8FB', bougainvillea), 'mitra-palash': ('#FFF8F0', palash), 'mitra-champa': ('#FFFBEB', champa),
    'mitra-lakshmi-kamal': ('#FFF6F3', lakshmi_kamal), 'mitra-radha-krishna': ('#F5F8FB', radha_krishna),
    'mitra-parsi-gara': ('#FAF6FB', parsi_gara), 'mitra-marble': ('#FAFAFA', marble),
}


def paintings(art):
    return {key: (paper, draw(True, art), draw(False, art)) for key, (paper, draw) in PAINTED.items()}

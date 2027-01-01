"""Eighteen page backgrounds: patterns and lines drawn in code, with painted pieces from artwork-masters/mitra-v1.

`drawings(art)` gives id -> (paper, first page, later pages) for build_page_artwork.py.
Coordinates are points on A4 (595 x 842). Each design repeats exactly, because its random numbers are seeded.
"""
import math
import random

W, H = 595, 842
LAMP, SPRAY = 0.3109, 0.9105  # Width of these painted pieces for each unit of height.
TAU = 2 * math.pi


def svg(body):
    return f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg">{body}</svg>'


def g(body, x=0, y=0, s=1, rot=0, attrs=''):
    size = s if isinstance(s, str) else f'{s}'
    return f'<g transform="translate({x:.2f} {y:.2f}) rotate({rot:.2f}) scale({size})" {attrs}>{body}</g>'


def path(d, fill='none', stroke='none', width=1, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def dot(x, y, r, fill, extra=''):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" {extra}/>'


def ring(x, y, r, color, width=1, extra=''):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="none" stroke="{color}" stroke-width="{width}" {extra}/>'


def rect(x, y, w, h, fill, extra=''):
    return f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{fill}" {extra}/>'


def outline(inset, color, width=1, radius=0):
    return rect(inset, inset, W - 2 * inset, H - 2 * inset, 'none', f'stroke="{color}" stroke-width="{width}" rx="{radius}"')


def gradient(name, stops, turn='x1="0" y1="0" x2="1" y2="0"', kind='linear'):
    return f'<defs><{kind}Gradient id="{name}" {turn}>' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + f'</{kind}Gradient></defs>'


def mix(one, two, t):
    parts = [[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (one, two)]
    return '#%02x%02x%02x' % tuple(round(a + (b - a) * max(0, min(1, t))) for a, b in zip(*parts))


def mirror(body):
    return body + g(body, W, 0, '-1 1')


def star(cx, cy, r, points=8, inner=.77, turn=0):
    return 'M' + 'L'.join(f'{cx + math.sin(turn + i * math.pi / points) * r * (1 if i % 2 == 0 else inner):.2f} {cy - math.cos(turn + i * math.pi / points) * r * (1 if i % 2 == 0 else inner):.2f}' for i in range(points * 2)) + 'Z'


def diamond(x, y, r, fill):
    return path(f'M{x} {y - r}L{x + r} {y}L{x} {y + r}L{x - r} {y}Z', fill)


def divider(y, line, gem, half=261):
    return path(f'M{W / 2 - half} {y}H{W / 2 - 11}M{W / 2 + 11} {y}H{W / 2 + half}', stroke=line, width=.9) + diamond(W / 2, y, 5, gem) + diamond(W / 2 - 11, y, 1.8, gem) + diamond(W / 2 + 11, y, 1.8, gem)


# Regional art ----------------------------------------------------------------------

def warli_person(x, y, h, woman=False, left=(-.3, -.62), right=(.3, -.62), step=.16, lean=0):
    """Two triangles, a round head and stick limbs, as the Warli painters draw them."""
    u, c = h, '#fdf4e6'
    line = lambda d: path(d, stroke=c, width=max(.7, h * .034))
    out = path(f'M{-.15 * u} {-.72 * u}H{.15 * u}L0 {-.46 * u}Z', c) + path(f'M0 {-.48 * u}L{.12 * u} {-.25 * u}H{-.12 * u}Z', c)
    out += dot(0, -.84 * u, .075 * u, c) + line(f'M0 {-.76 * u}V{-.72 * u}')
    out += line(f'M{-.07 * u} {-.25 * u}L{-step * u * .7} {-.12 * u}L{-step * u} 0H{-(step + .05) * u}M{.07 * u} {-.25 * u}L{step * u * .9} {-.13 * u}L{step * u * .7} 0H{(step * .7 + .06) * u}')
    out += line(f'M{-.15 * u} {-.72 * u}L{left[0] * u * .75} {(left[1] + .09) * u}L{left[0] * u} {left[1] * u}M{.15 * u} {-.72 * u}L{right[0] * u * .75} {(right[1] + .09) * u}L{right[0] * u} {right[1] * u}')
    if woman:
        out += dot(.1 * u, -.88 * u, .042 * u, c)
    return g(out, x, y, 1, lean)


def warli_hut(x, y, w, h):
    c, out = '#fdf4e6', ''
    out += path(f'M{x - w * .62} {y - h * .55}L{x} {y - h}L{x + w * .62} {y - h * .55}Z', stroke=c, width=1)
    for i in range(1, 12):
        t = i / 12
        out += path(f'M{x} {y - h}L{x - w * .62 + w * 1.24 * t:.1f} {y - h * .55}', stroke=c, width=.55)
    out += path(f'M{x - w / 2} {y - h * .55}V{y}M{x + w / 2} {y - h * .55}V{y}', stroke=c, width=1)
    for i in range(1, 7):
        out += path(f'M{x - w / 2} {y - h * .55 * i / 7}H{x - w * .13}M{x + w * .13} {y - h * .55 * i / 7}H{x + w / 2}', stroke=c, width=.45)
    return out + path(f'M{x - w * .13} {y}V{y - h * .4}H{x + w * .13}V{y}', stroke=c, width=.9)


def warli_palm(x, y, h, lean=4):
    c = '#fdf4e6'
    out = path(f'M{x - 1.5} {y}Q{x + lean} {y - h * .5} {x + lean} {y - h * .8}M{x + 1.5} {y}Q{x + lean + 2} {y - h * .5} {x + lean + 1} {y - h * .8}', stroke=c, width=.8)
    for i in range(1, 9):
        out += path(f'M{x - 1 + lean * i / 9:.1f} {y - h * .09 * i:.1f}h3', stroke=c, width=.5)
    for a in (-168, -140, -110, -78, -45, -14, 12):
        r, n = math.radians(a), h * .3
        tip = x + lean + math.cos(r) * n, y - h * .8 + math.sin(r) * n * .8 + abs(math.cos(r)) * n * .25
        out += path(f'M{x + lean} {y - h * .8}Q{x + lean + math.cos(r) * n * .6:.1f} {y - h * .8 + math.sin(r) * n * .9 - 2:.1f} {tip[0]:.1f} {tip[1]:.1f}', stroke=c, width=.9)
        for t in (.35, .5, .65, .8, .95):
            px, py = x + lean + (tip[0] - x - lean) * t, y - h * .8 + (tip[1] - y + h * .8) * t - 2.4 * (1 - t) * 2
            out += path(f'M{px:.1f} {py:.1f}l{math.cos(r) * 1.5 - 1.2:.1f} 4M{px:.1f} {py:.1f}l{math.cos(r) * 1.5 + 1.2:.1f} 3.6', stroke=c, width=.45)
    return out


def warli_ox(x, y, s):
    c = '#fdf4e6'
    out = path('M-22 -24L0 -20L-20 -8Z', c) + path('M22 -24L0 -20L20 -8Z', c)
    out += path('M-20 -10L-23 0M-15 -11L-14 0M15 -11L13 0M20 -10L23 0M-22 -24Q-28 -18 -27 -8', stroke=c, width=1.3)
    out += path('M21 -24L31 -28L29 -19Z', c) + path('M29 -28Q27 -38 34 -40M31 -28Q34 -35 40 -36', stroke=c, width=1.1) + path('M8 -23Q13 -30 18 -24Z', c)
    return g(out, x, y, s)


def warli(first, art=None):
    height = 92 if first else 58
    top, base = H - height, H - 15
    rnd, out = random.Random(4), ''
    edge = [(x, top + rnd.uniform(-1.6, 1.6)) for x in range(0, 616, 14)]
    out += path('M0 842V' + f'{edge[0][1]:.1f}L' + 'L'.join(f'{a} {b:.1f}' for a, b in edge) + 'L615 842Z', '#9a4526')
    for _ in range(420 if first else 220):  # Mud-wall grain.
        out += dot(rnd.uniform(0, W), rnd.uniform(top + 4, H), rnd.uniform(.3, .9), rnd.choice(('#a9532f', '#8a3b1e')), 'opacity=".7"')
    c = '#fdf4e6'
    out += path(f'M0 {top + 7}H595M0 {H - 11}H595', stroke=c, width=.8) + ''.join(path(f'M{x} {H - 2.5}l5 -6l5 6Z', c) for x in range(2, 595, 11))
    if not first:
        for i in range(23):
            out += warli_person(25 + i * 24.8, base, 27, i % 2 == 1, (-.45, -.55), (.45, -.55), .14)
        return svg(out)
    # Sun, hills and birds fill the sky.
    out += ring(298, top + 24, 6.5, c, 1.1) + ''.join(path(f'M{298 + math.cos(a) * 8.6:.1f} {top + 24 + math.sin(a) * 8.6:.1f}l{math.cos(a) * 4:.1f} {math.sin(a) * 4:.1f}', stroke=c, width=.8) for a in [i * TAU / 16 for i in range(16)])
    for x, y in ((170, 20), (186, 27), (206, 18), (226, 25), (372, 19), (390, 27), (410, 20), (500, 24), (520, 17), (536, 27)):
        out += path(f'M{x - 5} {top + y - 2.5}Q{x - 2} {top + y - 4} {x} {top + y}Q{x + 2} {top + y - 4} {x + 5} {top + y - 2.5}', stroke=c, width=.9)
    out += warli_palm(26, base, 72) + warli_hut(76, base, 50, 54) + warli_palm(122, base, 60, -4)
    out += warli_person(146, base, 34, True, (-.18, -1.02), (.3, -.55)) + path(f'M{134} {base - 35}h11l-2 -7h-7Z', c)
    # The tarpa dancers, hand in hand.
    for i in range(9):
        out += warli_person(184 + i * 19.5, base - (2.5 if i % 2 else 0), 39, i % 2 == 1, (-.25, -.5), (.25, -.5), .17, 3)
    out += warli_person(372, base, 39, False, (.34, -.6), (.36, -.52)) + path(f'M{385} {base - 24}Q{396} {base - 18} {399} {base - 6}', stroke=c, width=2)
    # Bride and groom in the bullock cart.
    wheel = ring(452, base - 13, 12.5, c, 1.2) + ''.join(path(f'M452 {base - 13}l{math.cos(a) * 12:.1f} {math.sin(a) * 12:.1f}', stroke=c, width=.8) for a in [i * TAU / 10 for i in range(10)]) + dot(452, base - 13, 2.4, c)
    out += wheel + path(f'M428 {base - 27}H478L500 {base - 20}H520M428 {base - 27}v-5M478 {base - 27}v-5M428 {base - 31}H478', stroke=c, width=1.2)
    out += g(warli_person(443, base - 30, 31, True, (-.2, -.5), (.24, -.5), .1) + warli_person(464, base - 30, 32, False, (-.24, -.5), (.25, -.55), .1)) + warli_ox(523, base, .78)
    out += warli_palm(572, base, 74, -5)
    return svg(out)


def bandhani(first, art=None):
    """Tie-dye: every mark is a tiny ring of undyed cloth."""
    crimson, height, out = '#a5153a', 86 if first else 34, ''
    count = 17
    w = W / count
    out += gradient('dye', ((0, '#8d0f31'), (.5, '#b01c43'), (1, '#8d0f31')))
    out += path(f'M0 0H595V{height - w / 2}' + ''.join(f'A{w / 2:.2f} {w / 2:.2f} 0 0 1 {W - (i + 1) * w:.2f} {height - w / 2:.2f}' for i in range(count)) + 'Z', 'url(#dye)')
    white, gold = '#fff3e2', '#ffc94d'

    def tie(x, y, color=white, r=1.35):
        return dot(x, y, r, color) + dot(x, y, r * .36, crimson)
    for i in range(count):
        cx = (i + .5) * w
        for a in range(9):
            t = math.pi * (a + .5) / 9
            out += tie(cx + math.cos(t) * (w / 2 - 3.4), height - w / 2 + math.sin(t) * (w / 2 - 3.4), gold if a % 2 else white, 1.15)
        out += ''.join(tie(cx + dx, height - w / 2 + 3 + dy, gold, 1.1) for dx, dy in ((0, 0), (3.6, 3), (-3.6, 3), (0, 6)))
    line = height - w / 2 - 5
    out += ''.join(tie(3 + i * 5.06, line, white, 1.1) for i in range(117))
    if not first:
        return svg(out + ''.join(tie(3 + i * 10.15, 4, gold, 1.1) for i in range(59)))
    medals = [70, 184, 297.5, 411, 525]
    for m in medals:
        cy = 29
        for r, n, color in ((4.5, 6, gold), (10, 12, white), (15.5, 18, gold), (21, 24, white)):
            out += ''.join(tie(m + math.cos(TAU * i / n) * r, cy + math.sin(TAU * i / n) * r, color, 1.2) for i in range(n))
        out += tie(m, cy, white, 1.6)
        out += ''.join(tie(m + math.cos(TAU * i / 8) * 26.5, cy + math.sin(TAU * i / 8) * 26.5, white, 1) for i in range(8) if 2 < cy + math.sin(TAU * i / 8) * 26.5 < line - 3)
    for ix in range(0, 60):
        for iy in range(0, 6):
            x, y = 4 + ix * 10 + (5 if iy % 2 else 0), 5 + iy * 9.6
            if y < line - 5 and all(math.hypot(x - m, y - 29) > 32 for m in medals):
                out += ''.join(tie(x + dx, y + dy, white if (ix + iy) % 3 else gold, .95) for dx, dy in ((0, -2), (2, 0), (0, 2), (-2, 0)))
    return svg(out)


def ajrakh(first, art=None):
    indigo, madder, cream, width = '#1e3a5f', '#9e2f26', '#f7ecd6', 66 if first else 34
    x0 = W - width
    out = rect(x0, 0, width, H, indigo)
    if first:
        size = H / 12
        cx = x0 + width / 2 + 2
        for i in range(12):
            cy = (i + .5) * size
            out += dot(cx, cy, 25, madder) + ring(cx, cy, 25, cream, 1.1) + ring(cx, cy, 21.5, cream, 1.9, 'stroke-dasharray=".1 3.75" stroke-linecap="round"')
            out += path(star(cx, cy, 18, 8, .72), indigo, cream, 1) + path(star(cx, cy, 10.5, 8, .55, math.pi / 8), cream) + dot(cx, cy, 4, madder) + dot(cx, cy, 1.5, cream)
            for side in (-1, 1):
                out += g(''.join(path('M0 0C-3.2 -3 -2.6 -7 0 -9.5C2.6 -7 3.2 -3 0 0Z', cream, extra=f'transform="rotate({a})"') for a in range(0, 360, 90)) + dot(0, 0, 2, madder), cx + side * 24, cy + size / 2, .62, 45)
            out += path(star(cx, cy + size / 2, 7, 4, .42), madder, cream, .9) + dot(cx, cy + size / 2, 1.4, cream)
    else:
        count = 24
        for i in range(count):
            cy = (i + .5) * H / count
            out += path(star(x0 + 19, cy, 10, 8, .6), madder, cream, .9) + dot(x0 + 19, cy, 3, cream)
            out += dot(x0 + 19, cy + H / count / 2, 1.7, cream)
    for dx, w, color in ((0, 3.2, madder), (3.2, .9, cream), (W, 0, cream)):
        out += rect(x0 + dx, 0, w, H, color) if w else ''
    out += path(f'M{x0 + 6.4} 1V{H}', stroke=cream, width=1.7, extra='stroke-dasharray=".1 4.6"') + path(f'M{x0 - 4} 0V{H}', stroke=indigo, width=.9)
    return svg(out)


def kasavu(first, art):
    gold = gradient('zari', ((0, '#b98522'), (.18, '#ecd07e'), (.34, '#c8952f'), (.52, '#f4dd96'), (.7, '#c08c28'), (.86, '#e8c86f'), (1, '#b98522')))
    threads = '<defs><pattern id="t" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><path d="M0 .6H2.4M.6 0V2.4" stroke="#8a5f12" stroke-width=".28" opacity=".55"/></pattern></defs>'
    height = 32 if first else 20

    def band(y, flip):
        out = rect(0, y, W, height, 'url(#zari)') + rect(0, y, W, height, 'url(#t)')
        out += ''.join(diamond(x, y + height / 2, 4.4, '#8f6315') + diamond(x, y + height / 2, 2, '#fbeec2') for x in range(12, 595, 19)) if first else ''
        edge = y + height if flip > 0 else y
        return out + ''.join(rect(0, edge + flip * d - (w if flip < 0 else 0), W, w, 'url(#zari)') for d, w in ((3.5, 2), (8, .9)))
    out = gold + threads + band(0, 1) + band(H - height, -1)
    lamps = art('lamp', 11, H - 166, h=122) + art('lamp', W - 11 - 122 * LAMP, H - 166, h=122) if first else ''
    return svg(out) + lamps


def gamosa(first, art):
    """Red supplementary weave on white cotton, one square per thread crossing."""
    red, cell = '#b3141f', 2.3
    width = 15 if first else 7
    out = ''

    def weave(x0):
        body = ''
        rows = int(H / cell) + 1
        half = width // 2
        for j in range(rows):
            for i in range(width):
                x, y = i - half, (j % 22) - 11
                d = abs(x) + abs(y)
                if first:
                    on = d in (0, 1, 4, 6) or (d == 3 and x * y == 0) or (abs(y) >= 9 and abs(x) in (5, 6, 7) and (abs(y) + abs(x)) % 2 == 0) or (abs(y) == 11 and abs(x) % 2 == 0) or (abs(x) == 7 and abs(y) < 5 and y % 2 == 0)
                else:
                    y = (j % 8) - 4
                    on = abs(x) + abs(y) in (0, 1, 3)
                if on:
                    body += f'M{x0 + i * cell:.1f} {j * cell:.1f}h{cell}v{cell}h-{cell}Z'
        return path(body, red)
    w = width * cell
    for x0 in (7, W - 7 - w):
        out += weave(x0)
    for a, b in ((0, 4), (7 + w + 3, 4.5), (7 + w + 9.5, 1.2)) if first else ((0, 4), (7 + w + 3, 1.6)):
        out += rect(a, 0, b, H, red) + rect(W - a - b, 0, b, H, red)
    return svg(out) + (art('orchid', 462, 650, h=150) if first else '')


# Flowers -----------------------------------------------------------------------------

def toran(name, gem, line, width, y, later):
    """A painted garland across the top; later pages hang a small one in the middle."""
    def draw(first, art):
        w = width if first else later
        return art(name, (W - w) / 2, y if first else 8, w) + svg(divider(822, line, gem))
    return draw


# Faith and blessings -------------------------------------------------------------------

def shiv_shakti(first, art):
    blue, out = '#6d89ac', ''
    out += outline(16, blue, 1.1) + outline(21, '#c9b06f', .6)
    for cx in (16, W - 16):
        for cy in (16, H - 16):
            out += dot(cx, cy, 9, '#f3f5f9') + path(star(cx, cy, 8, 4, .36), blue) + dot(cx, cy, 2, '#f3f5f9')
    if not first:
        return svg(out) + art('trishul', W / 2 - 13, 30, h=50)
    for side in (-1, 1):
        x = W / 2 + side * 52
        out += path(f'M{x} 72H{x + side * 92}', stroke=blue, width=.8) + diamond(x + side * 96, 72, 2.6, '#c9b06f') + diamond(x - side * 4, 72, 2.6, '#c9b06f')
    return svg(out) + art('trishul', W / 2 - 45 * .5126, 27, h=90)


def balaji(first, art):
    gold, out = '#b98325', ''
    out += outline(13, '#9c1f1f', 3) + outline(19.5, gold, 1.5) + outline(24, gold, .5)
    for cx in (19.5, W - 19.5):
        for cy in (19.5, H - 19.5):
            out += rect(cx - 9, cy - 9, 18, 18, '#fffaec', f'stroke="{gold}" stroke-width="1.2"') + path(star(cx, cy, 7, 4, .45), '#9c1f1f') + dot(cx, cy, 1.8, '#f0c75e')
    out += gradient('rim', ((0, '#9a6814'), (.5, '#f0cf7a'), (1, '#9a6814'))) + gradient('tilak', ((0, '#8f0d14'), (.5, '#d8232c'), (1, '#8f0d14')))
    mark = path('M-16 -30C-16 -6 -15 13 0 24C15 13 16 -6 16 -30L8.500 -30C8.500 -8 7.500 4 0 11C-7.500 4 -8.500 -8 -8.500 -30Z', '#ffffff', 'url(#rim)', 1.7) + path('M-2.800 -28Q0 -33 2.800 -28L1.800 3Q0 7 -1.800 3Z', 'url(#tilak)', '#7a0a10', .3)
    if not first:
        return svg(out + g(mark, W / 2, 56, .62))
    out += g(mark, W / 2, 78, 1.12)
    for side in (-1, 1):
        x = W / 2 + side * 120
        out += path(f'M{x} 74H{x + side * 62}', stroke=gold, width=.9) + diamond(x - side * 4, 74, 2.8, '#9c1f1f') + diamond(x + side * 66, 74, 2.8, '#9c1f1f')
    return svg(out) + art('conch', W / 2 - 80, 33, h=82) + art('chakra', W / 2 + 34, 41, h=66)


def noor(first, art=None):
    """One row of eight-pointed stars joined by crosses, all round the page."""
    teal, gold, paper = '#0f5f63', '#bd9a4b', '#f7faf8'
    nx, ny, inset = 21, 30, 12
    sx, sy = (W - 2 * inset) / nx, (H - 2 * inset) / ny
    out = ''
    size = sx if first else sx * .62
    if first:
        for a in (path(f'M{inset} {inset}H{W - inset}V{H - inset}H{inset}ZM{inset + sx} {inset + sy}V{H - inset - sy}H{W - inset - sx}V{inset + sy}Z', teal, extra='fill-rule="evenodd"'),):
            out += a
        cells = [(i, j) for i in range(nx) for j in range(ny) if i in (0, nx - 1) or j in (0, ny - 1)]
        for i, j in cells:
            x, y = inset + (i + .5) * sx, inset + (j + .5) * sy
            out += path(star(x, y, sx * .5, 8, .765), paper, gold, .7) + path(star(x, y, sx * .33, 8, .765, math.pi / 8), teal) + path(star(x, y, sx * .19, 8, .5), gold) + dot(x, y, 1.1, paper)
        for i, j in cells:  # A small gold stud where four stars meet.
            for dx, dy in ((0, 0), (1, 1), (0, 1), (1, 0)):
                out += diamond(inset + (i + dx) * sx, inset + (j + dy) * sy, 2.3, gold)
        out += outline(inset - 2.5, gold, 1.1) + rect(inset + sx + 3, inset + sy + 3, W - 2 * (inset + sx + 3), H - 2 * (inset + sy + 3), 'none', f'stroke="{gold}" stroke-width="1"')
        return svg(out)
    out += outline(14, teal, 3.5) + outline(21, gold, .9)
    for cx in (22, W - 22):
        for cy in (22, H - 22):
            out += path(star(cx, cy, 15, 8, .765), paper, teal, 1.6) + path(star(cx, cy, 10, 8, .765, math.pi / 8), teal) + path(star(cx, cy, 5.5, 8, .5), gold)
    return svg(out)


def mangal_kalash(first, art):
    out = outline(15, '#96370f', 2) + outline(21, '#c98a3a', .8)
    for cx in (21, W - 21):
        for cy in (21, H - 21):
            out += dot(cx, cy, 9.5, '#fff8ee', 'stroke="#96370f" stroke-width="1"') + path(star(cx, cy, 7.5, 8, .55), '#c98a3a') + dot(cx, cy, 2.1, '#96370f')
    if not first:
        return svg(out) + art('kalash', W / 2 - 25 * .88, 30, h=50)
    for side in (-1, 1):
        x = W / 2 + side * 64
        out += path(f'M{x} 76H{x + side * 84}M{x} 79.500H{x + side * 66}', stroke='#c98a3a', width=.8) + diamond(x + side * 88, 76, 2.8, '#96370f')
    return svg(out) + art('kalash', W / 2 - 45 * .88, 28, h=90)


# Modern and simple ------------------------------------------------------------------------

def gold_line(first, art=None):
    gold, out = '#a8842c', ''
    steps = lambda m, s: (f'M{m + 3 * s} {m}H{W - m - 3 * s}V{m + s}H{W - m - 2 * s}V{m + 2 * s}H{W - m - s}V{m + 3 * s}H{W - m}V{H - m - 3 * s}H{W - m - s}V{H - m - 2 * s}H{W - m - 2 * s}V{H - m - s}H{W - m - 3 * s}V{H - m}'
                          f'H{m + 3 * s}V{H - m - s}H{m + 2 * s}V{H - m - 2 * s}H{m + s}V{H - m - 3 * s}H{m}V{m + 3 * s}H{m + s}V{m + 2 * s}H{m + 2 * s}V{m + s}H{m + 3 * s}Z')
    out += path(steps(20, 11), stroke=gold, width=1)
    if first:
        out += path(steps(25.5, 11), stroke=gold, width=.45)
    fan = ''.join(path(f'M0 0L{math.cos(math.radians(a)) * n:.1f} {math.sin(math.radians(a)) * n:.1f}', stroke=gold, width=.7) for a, n in ((0, 20), (22.5, 15), (45, 20), (67.5, 15), (90, 20))) + path('M9 0A9 9 0 0 1 0 9', stroke=gold, width=.7)
    for sx in (1, -1):
        for sy in (1, -1):
            out += g(fan, 20 if sx > 0 else W - 20, 20 if sy > 0 else H - 20, f'{sx} {sy}')
    return svg(out)


def pastel_wash(first, art=None):
    """Loose watercolour: soft shapes with torn, granulated edges."""
    height = 92 if first else 40
    out = ('<defs><filter id="w" x="-10%" y="-60%" width="120%" height="260%"><feTurbulence type="fractalNoise" baseFrequency=".011 .016" numOctaves="4" seed="8" result="n"/>'
           '<feDisplacementMap in="SourceGraphic" in2="n" scale="54" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".7" result="b"/>'
           '<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -1.5 1.45" result="m"/><feComposite in="b" in2="m" operator="in"/></filter></defs>')
    shapes = ((-20, .25, 190, .72, '#f2b9b6', .62), (120, .1, 190, .62, '#f6cfc0', .6), (300, .3, 210, .58, '#cfdcc0', .72), (470, .12, 200, .78, '#a9c3a0', .6), (585, .5, 150, .6, '#c4d6b8', .55), (30, .62, 120, .3, '#eaa5a8', .3), (420, .65, 110, .26, '#8fb08a', .28), (230, .5, 120, .34, '#f4c4ba', .4))
    for x, y, w, h, color, op in shapes:
        out += f'<ellipse cx="{x + 15}" cy="{y * height - 6:.1f}" rx="{w * .62:.1f}" ry="{h * height * .78:.1f}" fill="{color}" opacity="{op}" filter="url(#w)" style="mix-blend-mode:multiply"/>'
    rnd = random.Random(12)
    for _ in range(26 if first else 12):
        out += dot(rnd.uniform(10, W - 10), height * rnd.uniform(.85, 1.16), rnd.uniform(.6, 2.1), rnd.choice(('#eaa5a8', '#a9c3a0', '#d9b45a')), 'opacity=".55"')
    return svg(out + path('M200 822H395', stroke='#a9c3a0', width=1) + dot(297.5, 822, 3, '#eaa5a8') + dot(287, 822, 1.5, '#a9c3a0') + dot(308, 822, 1.5, '#a9c3a0'))


def jamun(first, art):
    gold = '#d9b36a'
    out = '<defs><radialGradient id="plum" cx=".5" cy=".42" r=".85"><stop offset="0" stop-color="#3a183c"/><stop offset=".6" stop-color="#2e1230"/><stop offset="1" stop-color="#1e0a20"/></radialGradient></defs>' + rect(0, 0, W, H, 'url(#plum)')
    size = 150 if first else 104
    gap = size + 14
    out += path(f'M{gap} 20H{W - 20}V{H - gap}M{W - gap} {H - 20}H20V{gap}', stroke=gold, width=.8, extra='opacity=".75"')
    return svg(out) + art('goldspray', 13, 13, size) + art('goldspray', W - 13 - size, H - 13 - size / SPRAY, size, rot=180)


def jharokha(first, art=None):
    line, out = '#a8603c', ''
    stroke = lambda d, w=1: path(d, stroke=line, width=w)
    out += outline(13, line, 1.4) + outline(17.5, line, .5)
    if not first:
        for sx, x in ((1, 17.5), (-1, W - 17.5)):
            out += g(stroke('M0 62Q3 47 15 44Q17 31 29 29Q31 17 44 15Q47 3 62 0', 1.1) + stroke('M0 50Q5 38 12 36Q14 24 23 23Q24 14 36 12Q38 5 50 0', .5), x, 17.5, f'{sx} 1')
        return svg(out)
    # A cusped arch: small lobes set along a pointed curve, drawn three times.
    spring, half, rise, count = 186, 237, 116, 6

    def arch(grow):
        points = []
        for i in range(count + 1):
            t = i / count
            a = t * math.pi / 2
            points.append((-(half + grow) * math.cos(a) ** .82, spring - (rise + grow) * math.sin(a) ** .92 - 20 * t ** 5))
        d = f'M{points[0][0]:.1f} {points[0][1]:.1f}'
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            r = math.dist((x0, y0), (x1, y1)) * .56
            d += f'A{r:.1f} {r:.1f} 0 0 1 {x1:.1f} {y1:.1f}'
        return d
    for grow, w in ((0, 1.5), (7, .6), (12, .6)):
        part = stroke(arch(grow), w)
        out += g(part, W / 2, 0) + g(part, W / 2, 0, '-1 1')
    column = stroke(f'M46 {spring}V772M60 {spring}V772', .9) + stroke(f'M53 {spring + 16}V758', .45)
    for y, w in ((spring, 13), (spring + 6, 10), (spring + 11, 8), (764, 9), (769, 11), (774, 14)):
        column += stroke(f'M{53 - w} {y}H{53 + w}', .9)
    column += ''.join(stroke(f'M46 {y}Q53 {y + 7} 60 {y}', .6) for y in (212, 738)) + stroke('M39 774V800H67V774M39 787H67', .9) + diamond(53, 787, 0, line)
    # Spandrel flower and trailing stem.
    petals = ''.join(path('M0 0C-5 -5 -4.500 -12 0 -16C4.500 -12 5 -5 0 0Z', stroke=line, width=.8, extra=f'transform="rotate({a})"') for a in range(0, 360, 45))
    column += g(petals + ring(0, 0, 3.5, line, .8), 56, 58, 1) + stroke('M76 50C92 38 106 50 122 38C134 30 148 38 160 32M44 78C34 94 46 106 36 122C32 132 38 140 34 148', .7)
    for x, y, a in ((92, 42, 20), (108, 46, 160), (124, 36, 20), (141, 35, 150), (39, 96, 110), (41, 108, -70), (36, 124, 100)):
        column += g(path('M0 0Q5 -6 11 0Q5 6 0 0Z', stroke=line, width=.7), x, y, 1, a)
    out += mirror(column)
    # Balustrade across the sill.
    out += stroke('M67 778H528M67 800H528M67 783H528', .8)
    out += ''.join(stroke(f'M{x} 783Q{x - 4} 789 {x} 791.500Q{x + 4} 794 {x} 800M{x} 783Q{x + 4} 789 {x} 791.500Q{x - 4} 794 {x} 800', .55) for x in range(78, 522, 11))
    return svg(out)


def monogram(first, art):
    """The ring stays empty here; the page sets the person's initial inside it."""
    gap = 66 if first else 0
    top = ''.join(path(f'M34 {y}H{W / 2 - gap}M{W / 2 + gap} {y}H{W - 34}', stroke=c, width=w) for y, c, w in ((24, '#3f6152', .9), (28, '#b98f3c', .45)))
    out = top + path(f'M34 {H - 24}H{W - 34}', stroke='#3f6152', width=.9) + path(f'M34 {H - 28}H{W - 34}', stroke='#b98f3c', width=.45)
    return svg(out) + (art('wreath', W / 2 - 46, 14, 92) if first else '')


def linen(first, art=None):
    olive, width = '#5b6430', 52 if first else 20
    weave = ('<defs><filter id="a" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .012" numOctaves="2" seed="5"/><feColorMatrix type="matrix" values="0 0 0 0 .42 0 0 0 0 .36 0 0 0 0 .24 .9 0 0 0 -.36"/></filter>'
             '<filter id="b" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .9" numOctaves="2" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .42 0 0 0 0 .36 0 0 0 0 .24 .9 0 0 0 -.36"/></filter>'
             '<pattern id="c" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M0 .5H2M.5 0V2" stroke="#7a6a45" stroke-width=".22"/></pattern></defs>')
    cloth = lambda x, w, op: rect(x, 0, w, H, '#000', f'filter="url(#a)" opacity="{op}"') + rect(x, 0, w, H, '#000', f'filter="url(#b)" opacity="{op}"')
    out = weave + cloth(0, W, .13) + rect(0, 0, W, H, 'url(#c)', 'opacity=".2"')
    out += rect(0, 0, width, H, olive) + cloth(0, width, .95) + rect(width, 0, 2.4, H, '#2b2f14', 'opacity=".16"')
    for x, color in ((width - 6, '#e9e3c4'), (width + 9, olive)):
        out += path(f'M{x} 5V{H}', stroke=color, width=1.1, extra='stroke-dasharray="7 4.6"')
    return svg(out)


DESIGNS = {
    'mitra-warli': ('#FBF3EA', warli), 'mitra-bandhani': ('#FFF7F3', bandhani), 'mitra-ajrakh': ('#FAF5EA', ajrakh),
    'mitra-kerala-kasavu': ('#FFFCF3', kasavu), 'mitra-assam-gamosa': ('#FFFDF8', gamosa),
    'mitra-marigold-toran': ('#FFF9EA', toran('marigold', '#c8690f', '#d99a2b', 589, 2, 330)), 'mitra-mogra': ('#EFF4EA', toran('mogra', '#5d8f4c', '#a9bd92', 545, 1, 300)), 'mitra-aam-bahar': ('#FAFAEF', toran('mango', '#4b8d3b', '#a8b877', 593, 0, 320)),
    'mitra-shiv-shakti': ('#F3F5F9', shiv_shakti), 'mitra-tirupati-balaji': ('#FFFAEC', balaji), 'mitra-noor-jali': ('#F7FAF8', noor), 'mitra-mangal-kalash': ('#FFF8EE', mangal_kalash),
    'mitra-gold-line': ('#FFFFFF', gold_line), 'mitra-pastel-wash': ('#FFFDFB', pastel_wash), 'mitra-jamun': ('#2E1230', jamun),
    'mitra-jharokha': ('#FDF7F0', jharokha), 'mitra-monogram': ('#F8F7F2', monogram), 'mitra-linen': ('#F8F6EF', linen),
}


def drawings(art):
    return {key: (paper, draw(True, art), draw(False, art)) for key, (paper, draw) in DESIGNS.items()}

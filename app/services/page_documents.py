"""Every biodata page: full-page artwork, `label : value` rows and a portrait.

The layout follows the owner's Figma pages. Sizes are in points because those
frames are A4 at 595 units wide.
"""
import base64
import io
import re
from copy import deepcopy
from functools import lru_cache
from pathlib import Path

from flask import current_app, render_template, url_for
from PIL import Image

from app.models.designs import FONT_FILES, find_design
from app.services.collection import SCRIPT_FONTS, file_uri

# Reading order of the original pages: birth and community first, then home and work.
PERSONAL = ['birthDate', 'birthTime', 'birthPlace', 'age', 'height', 'religion', 'community', 'caste', 'subCaste',
            'gotra', 'rashi', 'nakshatra', 'manglik', 'motherTongue', 'maritalStatus', 'city', 'nativePlace', 'nationality']
WORDS = {
    'en': dict(personal='Personal Details', family='Family Details', contact='Contact Details', heading='Bio Data',
               education='Education', work='Occupation', career='Education & Career', income='Income', father='Father’s Name', mother='Mother’s Name', fatherWork='Father’s Occupation', motherWork='Mother’s Occupation',
               continued='continued', page='Page', another='Another glimpse', photo='Profile photo', extra='Additional photo',
               manglik='Manglik', about_work='About my work'),
    'hi': dict(personal='व्यक्तिगत विवरण', family='पारिवारिक विवरण', contact='संपर्क विवरण', heading='बायोडाटा',
               education='शिक्षा', work='व्यवसाय', career='शिक्षा और करियर', income='आय', father='पिता का नाम', mother='माता का नाम', fatherWork='पिता का व्यवसाय', motherWork='माता का व्यवसाय',
               continued='जारी', page='पृष्ठ', another='एक और झलक', photo='प्रोफ़ाइल फ़ोटो', extra='अतिरिक्त फ़ोटो',
               manglik='मांगलिक', about_work='काम के बारे में'),
}


@lru_cache(maxsize=32)
def image_uri(filename):
    return 'data:image/jpeg;base64,' + base64.b64encode(Path(filename).read_bytes()).decode('ascii')


def arrange(document, page=None):
    """Regroup visible answers as the Figma pages do. Entered words are never altered."""
    page = page or {}
    words = WORDS[document['language']]
    groups = {s['key']: s['groups'] for s in document['sections']}
    row = lambda key, label, value, prose=False: dict(key=key, label=label, value=value, prose=prose)
    facts = {r['key']: r for key in ('personal', 'culture', 'astrology') for g in groups.get(key, []) for r in g}
    personal = [dict(facts[k], label=words.get(k, facts[k]['label'])) for k in PERSONAL if k in facts]
    # Some designs give study and work a section of their own.
    career = [] if page.get('career') else personal
    for entry in groups.get('education', []):
        career.append(row('education', words['education'], ', '.join(r['value'] for r in entry)))
    for entry in groups.get('career', []):
        job = [r['value'] for r in entry if r['key'] in ('role', 'company', 'location')]
        if job:
            career.append(row('career', words['work'], ', '.join(job)))
        for r in entry:
            if r['key'] == 'income':
                career.append(dict(r, label=words['income']))
            elif r['key'] == 'description':
                career.append(dict(r, label=words['about_work']))
    family = []
    for r in (r for g in groups.get('family', []) for r in g):
        # The form stores "Name · Work"; the Figma page gives each its own line.
        parts = [p.strip() for p in r['value'].split(' · ')]
        if r['key'] in ('father', 'mother') and len(parts) == 2 and all(parts) and '\n' not in r['value']:
            family += [row(r['key'], words[r['key']], parts[0]), row(r['key'] + 'Work', words[r['key'] + 'Work'], parts[1])]
        else:
            family.append(dict(r, prose=len(r['value']) > 160))
    sections = []

    def add(key, title, rows):
        if rows:
            sections.append(dict(key=key, title=title, groups=[rows]))
    add('personal', words['personal'], personal)
    if career is not personal:
        add('career', words['career'], career)
    add('family', words['family'], family)
    for s in document['sections']:
        if s['key'] in ('about', 'partner'):
            rows = [r for g in s['groups'] for r in g]
            # The section title already asks the question for a single long answer.
            add(s['key'], s['title'], [dict(r, bare=i == 0 and r['key'] in ('introduction', 'preferences')) for i, r in enumerate(rows)])
        elif s['key'].startswith('custom-'):
            add(s['key'], s['title'], [dict(r, prose=len(r['value']) > 160) for g in s['groups'] for r in g])
    add('contact', words['contact'], [r for g in groups.get('contact', []) for r in g])
    order = page.get('order', [])
    last = page.get('last', [])
    sections.sort(key=lambda s: order.index(s['key']) if s['key'] in order else len(order) + (1 + last.index(s['key']) if s['key'] in last else 0))
    number = 0
    for section in sections:
        for r in section['groups'][0]:
            r['render_id'] = number
            number += 1
    return sections


# Answers stay at least this large unless the person asks for a single page.
READABLE_POINTS = 11


def split_lanes(sections):
    """Facts on the left; everything else joins whichever side is shorter."""
    lanes, height = ([], []), [0, 0]
    for section in sections:
        rows = section['groups'][0]
        size = 45 + sum(20 + 15 * (len(r['value']) // 24) for r in rows)
        side = {'personal': 0, 'career': 1, 'family': 1}.get(section['key'], int(height[1] < height[0]))
        lanes[side].append(section)
        height[side] += size
    return [lane for lane in lanes if lane]


def subtitle(document):
    """The visible job and city, for headers that introduce the person."""
    values = {(s['key'], r['key']): r['value'] for s in reversed(document['sections']) for g in reversed(s['groups']) for r in g if 'key' in r}
    parts = [values.get(('career', 'role'), ''), values.get(('personal', 'city'), '')]
    return ' · '.join(p for p in parts if p and len(p) < 60)


HONORIFICS = re.compile(r'^(?:(?:dr|mr|mrs|ms|miss|er|adv|ca|shri|smt|kum|kumari|डॉ|श्री|श्रीमती|सुश्री|कुमारी|कु)\.?\s+)+', re.I)


def initial(name):
    """First letter of the name for a monogram. In Hindi the letter keeps its vowel sign: नेहा gives ने."""
    name = HONORIFICS.sub('', name.strip()).strip()
    hindi = re.match('(?:[\u0915-\u0939]\u093c?\u094d)*[\u0904-\u0939\u0958-\u0961]\u093c?[\u093e-\u094c]?[\u0900-\u0903]?', name)
    return hindi.group() if hindi else name[:1].upper()


def name_size(name, page, has_photo):
    """A long name becomes a little smaller before it is allowed to wrap."""
    top, right, _, left = page['safe']
    room = 595 - left - right - (page['photo'][0] + 20 if has_photo and page.get('layout', 'side') in ('side', 'row', 'lead') else 10)
    room = min(room, page.get('nameRoom', room))
    if page.get('layout') == 'panel':
        room = page['photo'][0]
    measure = lambda text: sum(.62 if c.isupper() else .3 if c in ' il' or not c.isalpha() else .52 for c in text) * page['name']
    width, word = measure(name) or 1, max(map(measure, name.split()), default=0) or 1
    # Two lines are fine, but a single long word should not be broken in half.
    return round(page['name'] * max(.45, min(1, room / word, max(.62, room / width))), 1)


def artwork_url(stem):
    """Address of a page's artwork; it changes with the file, so browsers may keep it."""
    name = f'artwork/templates/{stem}.webp'
    return url_for('static', filename=name, v=int((Path(current_app.static_folder) / name).stat().st_mtime))


def framed_photo(uri, width, height):
    """The profile photo cut to its frame, exactly where pages.css would cut it.

    The hosting server's older Chromium saves a photo it has to cut without compression,
    which makes the PDF several times larger and slower to send.
    """
    with Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))) as source:
        scale = min(source.width / width, source.height / height)
        across, down = width * scale, height * scale
        left, top = max(0, source.width - across) / 2, max(0, source.height - down) * .25
        box = left, top, min(source.width, left + across), min(source.height, top + down)
        # Ample for print: 1000 pixels on a side of about 4 cm.
        shrink = min(1, 1000 / max(across, down))
        size = max(1, round(across * shrink)), max(1, round(down * shrink))
        photo = source.convert('RGB').resize(size, Image.Resampling.LANCZOS, box=box)
    out = io.BytesIO()
    photo.save(out, format='JPEG', quality=92, subsampling=0)
    return 'data:image/jpeg;base64,' + base64.b64encode(out.getvalue()).decode('ascii')


def build_page_html(document, *, inline_fonts=True):
    """`inline_fonts` embeds every asset for the isolated PDF browser; previews link to them."""
    doc = deepcopy(document)
    design = deepcopy(find_design(doc['template']))
    if design['id'] == 'figma-ganesha-maroon' and doc.get('print_treatment') == 'light':
        # Ink-saving print: the same devotional page on its ivory artwork.
        design = deepcopy(find_design('figma-ganesha-ivory'))
    page = design['page']
    # A few designs set their text differently for Hindi, whose letters need other fonts and room.
    page.update(page.get(doc['language'], {}))
    design['color'] = page.get('accent', design['color'])
    levels = page.get('levels', False)
    layout = page.get('layout', 'center' if design.get('center') else 'side')
    root = Path(current_app.static_folder)
    words = WORDS[doc['language']]
    sections = arrange(doc, page)
    lanes = split_lanes(sections) if page.get('split') else [sections]
    name = design.get('nameFont', page.get('nameFamily', design['heading']))
    title_font = page.get('titleFamily', design['heading'])
    css = (root / 'css/pages.css').read_text()

    def font(filename):
        if inline_fonts:
            return file_uri(str(root / 'fonts' / filename))
        browser = Path(filename).with_suffix('.woff2').name
        return url_for('static', filename='fonts/' + (browser if (root / 'fonts' / browser).exists() else filename))
    hindi = page.get('hindiFont')
    for family in dict.fromkeys([design['body'], design['heading'], name, title_font, *([hindi] if hindi else [])]):
        for filename, weight, style in FONT_FILES[family]:
            css += f'\n@font-face{{font-family:"{family}";src:url("{font(filename)}");font-weight:{weight};font-style:{style}}}'
    fallback = []
    text = str([doc['name'], sections, words, page.get('greeting')])
    for family, pattern, characters in SCRIPT_FONTS:
        if re.search('[' + characters + ']', text):
            css += f'\n@font-face{{font-family:"{family}";src:url("{font(next((root / "fonts").glob(pattern)).name)}");font-weight:100 900}}'
            fallback.append(f'"{family}"')
    fallback = ','.join(fallback + ['sans-serif'])
    # The display fonts have no Hindi letters, so the name asks for a matching Hindi font before the plain one.
    name_fallback = f'"{hindi}",{fallback}' if hindi else fallback
    pt = lambda value: value if isinstance(value, str) else f'{value}pt'
    if page.get('bareTop') and not doc['photos']:
        page['safe'][0] = page['bareTop']  # Without a photo the name must still start below the artwork.
    if page.get('bareNameRoom') and not doc['photos']:
        page['nameRoom'] = page['bareNameRoom']
    if layout == 'lead' and 'nameRoom' in page:
        page['nameMeasure'] = page['nameRoom']  # A very long name wraps before it reaches the corner flowers.
    top, right, bottom, left = page['safe']
    later = page.get('next', page['safe'])
    size = name_size(doc['name'], page, bool(doc['photos']))
    values = {
        'paper': design['paper'], 'accent': design['color'], 'ink': design['ink'], 'label': page.get('label', design['ink']),
        'rule': page.get('rule', design['color']), 'tint': page.get('tint', 'transparent'),
        'header-ink': page.get('headerInk', design['color']), 'subtitle-ink': page.get('subtitleInk', page.get('headerInk', design['ink'])),
        'header-height': pt(page.get('headerHeight', 0)), 'title-top': pt(page.get('titleTop', top - 34)),
        'title-font': f'"{title_font}",{fallback}', 'title-weight': page.get('titleWeight', page.get('headingWeight', 700)),
        'title-ink': page.get('titleInk', design['color']),
        'photo-line': page.get('photoLine', 'transparent'), 'photo-line-width': pt(page.get('photoLineWidth', 1)),
        'photo-radius': pt(page.get('photoRadius', 0)),
        'photo-ring': f".75pt solid {page['photoLine']}" if page.get('photoRing') else 'none',
        'body-font': f'"{design["body"]}",{fallback}', 'heading-font': f'"{design["heading"]}",{fallback}', 'name-font': f'"{name}",{name_fallback}',
        'name-size': pt(size), 'running-size': pt(min(size, page['name'] * .6)), 'name-weight': page.get('nameWeight', 500),
        'name-style': 'italic' if design.get('italic') else 'normal',
        'heading-size': pt(page['heading']), 'heading-weight': page.get('headingWeight', 700),
        'body-size': pt(page['body']), 'body-weight': page.get('bodyWeight', 500), 'row-gap': pt(page['gap']),
        'label-weight': page.get('labelWeight', page.get('bodyWeight', 500)), 'section-gap': pt(page.get('sectionGap', 15)),
        'label-width': pt(page.get('labelWidth', 80 if page.get('split') else 132)),
        'photo-width': pt(page['photo'][0]), 'photo-height': pt(page['photo'][1]),
        'name-gap': pt(page.get('nameGap', 20)), 'running-gap': pt(page.get('runningGap', 12)),
        'top': pt(top), 'right': pt(right), 'bottom': pt(bottom), 'left': pt(left),
        'next-top': pt(later[0]), 'next-right': pt(later[1]), 'next-bottom': pt(later[2]), 'next-left': pt(later[3]),
        'header-bare': pt(page.get('headerBare', page.get('headerHeight', 0))), 'name-measure': pt(page['nameMeasure']) if 'nameMeasure' in page else 'none',
        'header-gap': pt(page.get('headerGap', 0)), 'title-size': pt(page.get('titleSize', 18)),
        'body-inset': pt(page.get('bodyInset', 0)),
        'measure': pt(page['measure']) if 'measure' in page else 'none',
        'foot-room': pt(page['footRoom']) if 'footRoom' in page else 'none',
        'next-measure': pt(page['nextMeasure']) if 'nextMeasure' in page else ('none' if 'next' in page or 'measure' not in page else pt(page['measure'])),
    }
    if inline_fonts and doc['photos']:
        border = 2 * page.get('photoLineWidth', 1)
        doc['photos'] = [framed_photo(doc['photos'][0], page['photo'][0] - border, page['photo'][1] - border), *doc['photos'][1:]]
        css += '\n.r-portrait img{object-fit:fill}'
    css += '\n.biodata-pages{' + ''.join(f'--{k}:{v};' for k, v in values.items()) + '}'
    folder = root / 'artwork/templates'
    following = f"{design['id']}-next" if (folder / f"{design['id']}-next.webp").exists() else design['id']

    def artwork(stem):
        # JPEG keeps textured artwork small inside the PDF.
        return image_uri(str(folder / f'{stem}.jpg')) if inline_fonts else artwork_url(stem)
    title = page.get('title')
    # These designs take a second page before their gaps or text become cramped, unless one page was asked for.
    roomy = levels and doc.get('text_size') != 'fit'
    readable = page.get('readable', READABLE_POINTS)
    return render_template('page-document.html', doc=doc, floor=round(min(1, readable / float(page['body'])), 3), levels=levels, tight='.85 .7' if roomy else '', design=design, page=page, layout=layout, lanes=lanes, words=words,
                           subtitle=subtitle(doc) if page.get('subtitle') else '',
                           monogram=initial(doc['name']) if page.get('monogram') else '',
                           title=title.get(doc['language']) if isinstance(title, dict) else words['heading'] if title else '',
                           background=artwork(design['id']), following=artwork(following),
                           invocation=design.get('invocation', 'श्री गणेशाय नमः' if design.get('sacred') else ''), css=css)

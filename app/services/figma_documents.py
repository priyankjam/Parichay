"""The supplied Figma pages: full artwork, one `label : value` column and a portrait.

Sizes are in points because the Figma frames are A4 at 595 units wide.
"""
import re
from copy import deepcopy
from pathlib import Path

from flask import current_app, render_template, url_for

from app.models.designs import FONT_FILES, find_design
from app.services.collection import SCRIPT_FONTS, file_uri

# Reading order of the original pages: birth and community first, then home and work.
PERSONAL = ['birthDate', 'birthTime', 'birthPlace', 'age', 'height', 'religion', 'community', 'caste', 'subCaste',
            'gotra', 'rashi', 'nakshatra', 'manglik', 'motherTongue', 'maritalStatus', 'city', 'nativePlace', 'nationality']
WORDS = {
    'en': dict(personal='Personal Details', family='Family Details', contact='Contact Details', heading='Bio Data',
               education='Education', work='Occupation', income='Income', father='Father’s Name', mother='Mother’s Name',
               continued='continued', page='Page', another='Another glimpse', photo='Profile photo', extra='Additional photo',
               manglik='Manglik', about_work='About my work'),
    'hi': dict(personal='व्यक्तिगत विवरण', family='पारिवारिक विवरण', contact='संपर्क विवरण', heading='बायोडाटा',
               education='शिक्षा', work='व्यवसाय', income='आय', father='पिता का नाम', mother='माता का नाम',
               continued='जारी', page='पृष्ठ', another='एक और झलक', photo='प्रोफ़ाइल फ़ोटो', extra='अतिरिक्त फ़ोटो',
               manglik='मांगलिक', about_work='काम के बारे में'),
}


def arrange(document):
    """Regroup visible answers as the Figma pages do. Entered words are never altered."""
    words = WORDS[document['language']]
    groups = {s['key']: s['groups'] for s in document['sections']}
    row = lambda key, label, value, prose=False: dict(key=key, label=label, value=value, prose=prose)
    facts = {r['key']: r for key in ('personal', 'culture', 'astrology') for g in groups.get(key, []) for r in g}
    personal = [dict(facts[k], label=words.get(k, facts[k]['label'])) for k in PERSONAL if k in facts]
    for entry in groups.get('education', []):
        personal.append(row('education', words['education'], ', '.join(r['value'] for r in entry)))
    for entry in groups.get('career', []):
        job = [r['value'] for r in entry if r['key'] in ('role', 'company', 'location')]
        if job:
            personal.append(row('career', words['work'], ', '.join(job)))
        for r in entry:
            if r['key'] == 'income':
                personal.append(dict(r, label=words['income']))
            elif r['key'] == 'description':
                personal.append(dict(r, label=words['about_work']))
    family = []
    for r in (r for g in groups.get('family', []) for r in g):
        # The form stores "Name · Work"; the Figma page gives each its own line.
        parts = [p.strip() for p in r['value'].split(' · ')]
        if r['key'] in ('father', 'mother') and len(parts) == 2 and all(parts) and '\n' not in r['value']:
            family += [row(r['key'], words[r['key']], parts[0]), row(r['key'] + 'Work', words['work'], parts[1])]
        else:
            family.append(dict(r, prose=len(r['value']) > 160))
    sections = []

    def add(key, title, rows):
        if rows:
            sections.append(dict(key=key, title=title, groups=[rows]))
    add('personal', words['personal'], personal)
    add('family', words['family'], family)
    for s in document['sections']:
        if s['key'] in ('about', 'partner'):
            rows = [r for g in s['groups'] for r in g]
            # The section title already asks the question for a single long answer.
            add(s['key'], s['title'], [dict(r, bare=i == 0 and r['key'] in ('introduction', 'preferences')) for i, r in enumerate(rows)])
        elif s['key'].startswith('custom-'):
            add(s['key'], s['title'], [dict(r, prose=len(r['value']) > 160) for g in s['groups'] for r in g])
    add('contact', words['contact'], [r for g in groups.get('contact', []) for r in g])
    number = 0
    for section in sections:
        for r in section['groups'][0]:
            r['render_id'] = number
            number += 1
    return sections


def build_figma_html(document, *, inline_fonts=True):
    """`inline_fonts` embeds every asset for the isolated PDF browser; previews link to them."""
    doc = deepcopy(document)
    design = deepcopy(find_design(doc['template']))
    if design['id'] == 'figma-ganesha-maroon' and doc.get('print_treatment') == 'light':
        # Ink-saving print: the same devotional page on its ivory artwork.
        design = deepcopy(find_design('figma-ganesha-ivory'))
    page = design['page']
    root = Path(current_app.static_folder)
    words = WORDS[doc['language']]
    sections = arrange(doc)
    name = design.get('nameFont', page.get('nameFamily', design['heading']))
    css = (root / 'css/figma-pages.css').read_text()
    families = dict.fromkeys([design['body'], design['heading'], name])

    def font(filename):
        if inline_fonts:
            return file_uri(str(root / 'fonts' / filename))
        browser = Path(filename).with_suffix('.woff2').name
        return url_for('static', filename='fonts/' + (browser if (root / 'fonts' / browser).exists() else filename))
    for family in families:
        for filename, weight, style in FONT_FILES[family]:
            css += f'\n@font-face{{font-family:"{family}";src:url("{font(filename)}");font-weight:{weight};font-style:{style}}}'
    fallback = []
    text = str([doc['name'], sections, words])
    for family, pattern, characters in SCRIPT_FONTS:
        if re.search('[' + characters + ']', text):
            css += f'\n@font-face{{font-family:"{family}";src:url("{font(next((root / "fonts").glob(pattern)).name)}");font-weight:100 900}}'
            fallback.append(f'"{family}"')
    fallback = ','.join(fallback + ['sans-serif'])
    top, right, bottom, left = page['safe']
    values = {
        'paper': design['paper'], 'accent': design['color'], 'ink': design['ink'], 'photo-line': page.get('photoLine', 'transparent'),
        'photo-line-width': f"{page.get('photoLineWidth', 1)}pt", 'photo-radius': f"{page.get('photoRadius', 0)}pt",
        'photo-ring': f".75pt solid {page['photoLine']}" if page.get('photoRing') else 'none',
        'body-font': f'"{design["body"]}",{fallback}', 'heading-font': f'"{design["heading"]}",{fallback}', 'name-font': f'"{name}",{fallback}',
        'name-size': f"{page['name']}pt", 'name-weight': page.get('nameWeight', 500), 'name-style': 'italic' if design.get('italic') else 'normal',
        'heading-size': f"{page['heading']}pt", 'heading-weight': page.get('headingWeight', 700),
        'body-size': f"{page['body']}pt", 'body-weight': page.get('bodyWeight', 500), 'row-gap': f"{page['gap']}pt",
        'photo-width': f"{page['photo'][0]}pt", 'photo-height': f"{page['photo'][1]}pt",
        'name-gap': f"{page.get('nameGap', 20)}pt", 'running-gap': f"{page.get('runningGap', 12)}pt",
        'top': f'{top}pt', 'right': f'{right}pt', 'bottom': f'{bottom}pt', 'left': f'{left}pt',
        'measure': f"{page['measure']}pt" if 'measure' in page else 'none',
    }
    css += '\n.figma-pages{' + ''.join(f'--{k}:{v};' for k, v in values.items()) + '}'
    background = design['background']
    if inline_fonts:
        # JPEG keeps textured artwork small inside the PDF.
        from app.services.repaired_documents import uri
        background = uri(root / 'artwork/templates' / f"{design['id']}.jpg")
    return render_template('figma-document.html', doc=doc, design=design, page=page, sections=sections, words=words,
                           background=background, invocation='श्री गणेशाय नमः' if design.get('sacred') else '', css=css)

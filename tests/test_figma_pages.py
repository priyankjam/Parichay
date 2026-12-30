"""The offered designs follow the owner's Figma pages, with any answers filled in."""
import io
import os
from pathlib import Path
import pytest
from pypdf import PdfReader
from app.models.catalog import AVAILABLE_TEMPLATES, demo_profile
from app.models.profile import Profile
from app.services.figma_documents import arrange
from app.services.repaired_documents import build_repaired_html
from app.services.rendering import build_document_html

IDS = [d['id'] for d in AVAILABLE_TEMPLATES]


def sections(raw):
    return {s['key']: {r['key']: r for r in s['groups'][0]} for s in arrange(Profile.parse(raw).document())}


def test_answers_are_regrouped_like_the_figma_page():
    raw = demo_profile()
    raw['sections']['family'].update(father='Rajesh Mehta · Architect', mother='Neeta · Asha · Teacher')
    result = sections(raw)
    assert result['family']['father']['value'] == 'Rajesh Mehta' and result['family']['fatherWork']['value'] == 'Architect'
    # Anything that is not plainly "name · work" stays exactly as it was typed.
    assert result['family']['mother']['value'] == 'Neeta · Asha · Teacher' and 'motherWork' not in result['family']
    assert {'education', 'career'} <= set(result['personal'])


def test_every_answer_is_kept_and_hidden_ones_stay_out():
    from app.models.catalog import SECTIONS
    raw = demo_profile()
    typed = []
    for s in SECTIONS:
        if s['key'] == 'photos':
            continue
        entry = {}
        for f in s['fields']:
            if f['type'] in ('date', 'email') or f['key'] == 'age':
                continue
            entry[f['key']] = f"VALUE-{s['key']}-{f['key']}"
            typed.append((s['key'], f['key'], entry[f['key']]))
        raw['sections'][s['key']] = [entry] if s.get('repeat') else entry
    raw['hiddenFields'] = ['contact.0.phone']
    shown = str(arrange(Profile.parse(raw).document()))
    for section, key, value in typed:
        if (section, key) == ('personal', 'name'):
            continue
        assert (value in shown) == ((section, key) != ('contact', 'phone')), value


@pytest.mark.parametrize('design', AVAILABLE_TEMPLATES, ids=IDS)
def test_offered_designs_have_artwork_samples_and_a_page(app, design):
    root = Path(app.static_folder)
    for sample in [f'{g}-{l}-{design["id"]}.webp' for g in ('male', 'female') for l in ('en', 'hi')]:
        assert (root / 'artwork/figma-gallery-v1' / sample).is_file()
    raw = demo_profile(); raw['template'] = design['id']
    with app.test_request_context():
        preview = build_repaired_html(Profile.parse(raw).document(), inline_fonts=False)
        assert design['background'] in preview and 'data:font' not in preview
        assert 'data:image/jpeg' in build_document_html(Profile.parse(raw).document())


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1', reason='Real Chromium export')
@pytest.mark.parametrize('language', ['en', 'hi'])
def test_a_usual_biodata_is_one_page_and_a_long_one_continues(client, language):
    from scripts.build_figma_gallery import sample
    raw = sample('female', language); raw['template'] = 'figma-ganesha-maroon'
    result = client.post('/api/export/pdf', json=raw)
    assert result.status_code == 200, result.json
    assert len(PdfReader(io.BytesIO(result.data)).pages) == 1
    raw['sections']['about'] = {'introduction': 'Family, books and long walks. ' * 60 + 'LAST-WORDS'}
    pdf = PdfReader(io.BytesIO(client.post('/api/export/pdf', json=raw).data))
    assert 2 <= len(pdf.pages) <= 3
    assert 'LAST-WORDS' in ''.join(''.join(p.extract_text() for p in pdf.pages).split())


@pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1', reason='Real Chromium')
@pytest.mark.parametrize('step,phone', [('section-1', False), ('section-9', True)])
def test_design_list_opens_filters_and_previews(app, step, phone):
    import threading
    from playwright.sync_api import expect, sync_playwright
    from werkzeug.serving import make_server
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        page = browser.new_page(viewport={'width': 390, 'height': 800} if phone else {'width': 1280, 'height': 800}, is_mobile=phone, has_touch=phone)
        page.set_default_timeout(8000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/create?lang=hi#{step}')
        expect(page.locator('.design-card')).to_have_count(14)
        page.locator('[data-design-filter="ganesha"]').click()
        expect(page.locator('.design-card')).to_have_count(4)
        page.locator('[data-template="figma-ganesha-rose"]').click()
        expect(page.locator('[data-template="figma-ganesha-rose"]')).to_have_attribute('aria-pressed', 'true')
        assert errors == []
        browser.close()
    server.shutdown()

"""The computer form offers the same help as the phone form."""
import json
import os
import threading

import pytest
from werkzeug.serving import make_server

from test_choices import STAND_INS, saved


@pytest.fixture(params=[(1440, 900), (900, 1000)], ids=['computer', 'tablet'])
def computer(app, request):
    if os.getenv('RUN_EXPORT_TESTS') != '1':
        pytest.skip('Set RUN_EXPORT_TESTS=1 for browser tests')
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        width, height = request.param
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.set_default_timeout(6000)
        page.errors = []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.add_init_script(STAND_INS)
        page.address = f'http://127.0.0.1:{server.server_port}/create?lang=hi'
        page.goto(page.address)
        yield page
        browser.close()
    server.shutdown()


def box(page, field):
    return page.locator(f'[id="{field}"]')


def resume(page):
    page.locator('#resume-draft').click()


def go(page, step):
    page.evaluate(f"location.hash='section-{step}'")
    page.wait_for_function(f"document.querySelector('#step-content h1') && location.hash==='#section-{step}'")


def choose(page, field, answer, search=None):
    box(page, field).click()
    if search:
        box(page, field).fill(search)
    page.locator('[data-choice]', has_text=answer).first.click()
    assert page.locator('.choice-list').count() == 0


def test_parent_fills_a_hindi_biodata_mostly_by_choosing(computer):
    page = computer
    page.locator('[data-for-whom="daughter"]').click()
    assert page.locator('[data-gender]').count() == 0  # Already known.
    go(page, 3)
    assert 'बेटी का पूरा नाम' in page.locator('[data-card=personal]').inner_text()
    box(page, 'personal.0.name').fill('priya sharma')
    page.keyboard.press('Tab')
    for part, answer in (('day', '31'), ('month', '02'), ('year', '1998')):
        box(page, f'm-birth-{part}').select_option(answer)
    assert box(page, 'personal.0.name').input_value() == 'Priya Sharma'
    assert page.locator('#m-birth-error').is_visible()  # Told at once: 31 February is not a date.
    box(page, 'm-birth-day').select_option('05')
    assert box(page, 'personal.0.age').input_value().isdigit()
    choose(page, 'personal.0.height', '5 फ़ीट 4 इंच')
    choose(page, 'personal.0.city', 'जयपुर', 'jai')
    box(page, 'personal.0.nativePlace').fill('रामपुरा गाँव')  # Own words are kept.
    choose(page, 'personal.0.maritalStatus', 'अविवाहित')
    choose(page, 'contact.0.relationship', 'पिता')
    box(page, 'contact.0.name').fill('राजेश शर्मा')
    choose(page, 'education.0.degree', 'बी.टेक.', 'btech')
    choose(page, 'education.0.year', '2020')
    choose(page, 'career.0.role', 'शिक्षक', 'adhyapak')
    page.locator('[data-m="use-name"]').click()
    choose(page, 'family.0.father.work', 'सेवानिवृत्त')
    choose(page, 'family.0.mother.work', 'गृहिणी')
    box(page, 'family.0.mother').fill('सुनीता शर्मा')
    for part in ('brothers', 'brothersMarried', 'sisters', 'sisters'):
        page.locator(f'#m-{part}-more').click()
    s = saved(page)['sections']
    assert s['astrology']['birthDate'] == '1998-02-05'
    assert s['personal']['city'] == 'जयपुर, राजस्थान' and s['personal']['nativePlace'] == 'रामपुरा गाँव'
    assert s['education'][0]['degree'] == 'बी.टेक.' and s['education'][0]['year'] == '2020'
    assert s['contact'] == dict(s['contact'], name='राजेश शर्मा', relationship='पिता')
    assert s['family'] == dict(father='राजेश शर्मा · सेवानिवृत्त', mother='सुनीता शर्मा · गृहिणी', siblings='1 भाई (विवाहित), 2 बहनें')
    page.locator('#language').select_option('en')
    page.locator('#language-both').click()
    page.locator('#finish-done').click()
    page.wait_for_function("document.documentElement.lang==='en'")
    s = saved(page)['sections']
    assert s['personal']['city'] == 'Jaipur, Rajasthan' and s['personal']['nativePlace'] == 'रामपुरा गाँव'
    assert s['family']['siblings'] == '1 brother (married), 2 sisters'
    assert page.errors == []


def test_answers_can_be_chosen_with_the_keyboard(computer):
    page = computer
    go(page, 3)
    city = box(page, 'personal.0.city')
    city.focus()
    assert page.locator('.choice-list').count() == 0  # Moving through the form stays quiet.
    page.keyboard.type('jaip')
    page.keyboard.press('ArrowDown')
    assert city.get_attribute('aria-activedescendant') == 'choice-0' and city.get_attribute('aria-expanded') == 'true'
    page.keyboard.press('Enter')
    assert city.input_value() == 'जयपुर, राजस्थान' and page.locator('.choice-list').count() == 0
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Escape')
    assert page.locator('.choice-list').count() == 0 and city.input_value() == 'जयपुर, राजस्थान'
    page.keyboard.press('Enter')
    assert page.evaluate('document.activeElement.id') == 'personal.0.nativePlace'
    # The list must stay inside the part of the form that can be seen.
    for field in ('personal.0.height', 'personal.0.nationality', 'personal.0.city'):
        box(page, field).click()
        fits = page.evaluate("""() => {const r = document.querySelector('.choice-list').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && !!document.elementFromPoint(r.left + 20, r.bottom - 5)?.closest('.choice-list') && r.left >= 0 && r.right <= innerWidth;}""")
        assert fits, field
        page.keyboard.press('Escape')
    assert page.errors == []


def test_saved_answers_are_not_reopened_unasked(computer):
    page = computer
    page.locator('[data-for-whom="son"]').click()
    go(page, 3)
    box(page, 'personal.0.name').fill('आरव मेहता')
    go(page, 4)
    page.wait_for_timeout(200)
    for address in (page.address, page.address + '#section-4'):
        page.goto('about:blank')
        page.goto(address)
        assert page.locator('.m-saved strong').inner_text() == 'आरव मेहता'
        assert 'कंप्यूटर' in page.locator('.step-description').inner_text()
        assert page.locator('[data-for-whom]').count() == 0
    resume(page)
    assert page.url.endswith('section-4')
    page.wait_for_timeout(200)
    page.goto('about:blank')
    page.goto(page.address)
    page.locator('[data-m="start-new"]').click()
    page.locator('[data-m="open-saved"]', has_text='आरव मेहता').wait_for()  # Kept beside the new one.
    page.locator('[data-for-whom="daughter"]').click()
    assert page.locator('html').get_attribute('lang') == 'hi'
    go(page, 3)
    assert box(page, 'personal.0.name').input_value() == ''
    box(page, 'personal.0.name').fill('नेहा')
    assert 'आरव' not in json.dumps(saved(page), ensure_ascii=False)
    assert page.errors == []


def test_older_answers_and_speech(computer):
    page = computer
    page.evaluate("""async () => {
      const draft = structuredClone(JSON.parse(document.querySelector('#app-config').textContent).empty);
      draft.language = 'hi';
      Object.assign(draft.sections.family, {father: 'Retired in 2015\\nLoves gardening', mother: 'Neeta Mehta · Teacher', siblings: 'One younger sister'});
      Object.assign(draft.sections.personal, {height: '173 cm'});
      const db = await new Promise(ok => {const r = indexedDB.open('parichay-local'); r.onsuccess = () => ok(r.result);});
      const store = db.transaction('drafts', 'readwrite').objectStore('drafts'), key = await new Promise(ok => {const r = store.getAllKeys(); r.onsuccess = () => ok(r.result[0] ?? 'current');});
      await new Promise(ok => {const r = store.put({profile: draft, step: 5, visited: [0, 3, 5]}, key); r.onsuccess = ok;});
    }""")
    page.reload()
    resume(page)
    assert page.locator('textarea[id="family.0.father"]').input_value() == 'Retired in 2015\nLoves gardening'
    assert box(page, 'family.0.mother').input_value() == 'Neeta Mehta'
    assert box(page, 'family.0.mother.work').input_value() == 'Teacher'
    assert box(page, 'family.0.siblings').input_value() == 'One younger sister'
    go(page, 3)
    assert box(page, 'personal.0.height').input_value() == '173 cm'
    page.locator('.m-voice', has=box(page, 'personal.0.name')).locator('.m-mic').click()
    assert page.evaluate("hear('अनन्या शर्मा')") == 'hi-IN'
    assert box(page, 'personal.0.name').input_value() == 'अनन्या शर्मा'
    page.locator('.m-voice', has=box(page, 'personal.0.city')).locator('.m-mic').click()
    page.evaluate("hear('जयपुर')")
    page.locator('[data-choice]', has_text='राजस्थान').first.click()
    assert saved(page)['sections']['personal']['city'] == 'जयपुर, राजस्थान'
    assert page.errors == []


def test_details_hidden_earlier_can_be_added_back(computer):
    page = computer
    assert page.locator('[data-edit-fields]').count() == 0
    draft = page.evaluate("structuredClone(JSON.parse(document.querySelector('#app-config').textContent).empty)")
    draft.update(language='hi', hiddenFields=['astrology.0.birthDate', 'family.0.father'], hiddenSections=['culture'])
    draft['sections']['personal']['name'] = 'प्रिया'
    draft['sections']['family']['father'] = 'राजेश शर्मा'
    draft['sections']['astrology']['birthDate'] = '1998-02-05'
    draft['sections']['education'] = [{**draft['sections']['education'][0], 'degree': d} for d in ('बी.ए.', 'एम.ए.')]
    page.locator('#import-file').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(draft).encode()})
    page.locator('#confirm-action').click()
    page.wait_for_timeout(500)
    # Only what is hidden offers a control; ordinary boxes stay plain.
    assert page.locator('.field-toggle:visible').count() == 2
    for field in ('astrology.0.birthDate', 'family.0.father'):
        page.locator(f'[data-field-visibility="{field}"]').click()
    page.locator('[data-hide=culture]').click()
    assert page.locator('.field-toggle:visible').count() == 0
    now = saved(page)
    assert now['hiddenFields'] == [] and now['hiddenSections'] == []
    # A second degree can still be removed; a single one is simply left empty.
    page.locator('[data-remove-entry="education:0"]').click()
    page.locator('#confirm-action').click()
    page.wait_for_timeout(400)
    assert [e['degree'] for e in saved(page)['sections']['education']] == ['एम.ए.']
    assert page.locator('[data-card=education] .entry-actions').count() == 0
    assert page.errors == []

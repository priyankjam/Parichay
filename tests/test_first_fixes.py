"""Small promises made to families: backups, honest wording, Hindi answers and the right relation."""
import os
import re
import threading

import pytest
from werkzeug.serving import make_server

from app.models.catalog import demo_profile
from app.models.profile import Profile
from app.services.page_documents import arrange
from test_choices import saved


@pytest.fixture(params=['phone', 'computer'])
def site(app, request):
    if os.getenv('RUN_EXPORT_TESTS') != '1':
        pytest.skip('Set RUN_EXPORT_TESTS=1 for browser tests')
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        small = request.param == 'phone'
        page = browser.new_page(viewport={'width': 390, 'height': 844} if small else {'width': 1440, 'height': 900},
                                is_mobile=small, has_touch=small)
        page.set_default_timeout(6000)
        page.small, errors = small, []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/create?lang=hi')
        page.wait_for_selector('#step-content h1')
        yield page
        assert errors == []
        browser.close()
    server.shutdown()


def go(page, step):
    page.evaluate(f"location.hash='section-{step}'")
    page.wait_for_function(f"document.querySelector('#step-content h1') && location.hash==='#section-{step}'")
    page.wait_for_timeout(250)


def person(page, who):
    page.locator(f'[data-for="{who}"]' if page.small else f'[data-for-whom="{who}"]').click()


def words(page):
    return page.locator('#step-content').inner_text()


def test_first_screen_says_free_private_and_who_it_is_for(site):
    text = words(site)
    for line in ['आख़िर तक मुफ़्त। न पेमेंट, न OTP, न वॉटरमार्क।', 'हम कोई कॉपी नहीं रखते।', 'मेरे बेटे के लिए', 'मेरी बहन के लिए',
                 'इसी फ़ोन पर' if site.small else 'इसी कंप्यूटर पर']:
        assert line in text


@pytest.mark.parametrize('who,gender,label', [('brother', 'male', 'भाई का पूरा नाम'), ('sister', 'female', 'बहन का पूरा नाम')])
def test_brother_and_sister_have_their_own_words(site, who, gender, label):
    person(site, who)
    record = saved(site)
    assert (record['forWhom'], record['gender']) == ('sibling', gender)
    go(site, 3)
    # The first card lists every relation, so look at the questions after it.
    questions = lambda: words(site) if site.small else ' '.join(site.locator('[data-card]:not([data-card=start])').all_inner_texts())
    assert label in questions() and not re.search('बेटा|बेटे|बेटी', questions())
    go(site, 7)
    assert not re.search('बेटा|बेटे|बेटी', questions())
    ready = site.locator('[data-m="ready"]')
    assert ready.count() == 5 and ('मेरे भाई' if who == 'brother' else 'मेरी बहन') in ready.first.inner_text()


def test_example_is_a_picture_and_leaves_the_draft_alone(site):
    go(site, 3)
    site.locator('[id="personal.0.name"]').fill('प्रिया')
    before = saved(site)
    go(site, 0)
    if site.locator('[data-m="see-example"]').count() == 0:
        pytest.fail('No example button on the first screen')
    site.locator('[data-m="see-example"]').click()
    box = site.locator('#info-dialog')
    assert 'काल्पनिक नमूना' in box.inner_text()
    assert box.locator('img').evaluate('i => i.decode().then(() => i.naturalWidth)') == 800
    site.set_viewport_size({'width': site.viewport_size['width'], 'height': 600})
    site.wait_for_timeout(400)
    title, close, area = box.locator('h2'), site.locator('#example-close'), site.locator('.example-scroll')
    places = lambda: (title.bounding_box(), close.bounding_box())
    start = places()
    area.evaluate('e => e.scrollTo(0, 9999)')
    assert area.evaluate('e => e.scrollTop') > 100 and places() == start  # Only the picture moves.
    assert box.evaluate('e => e.scrollHeight <= e.clientHeight + 1')
    assert start[1]['y'] + start[1]['height'] <= site.viewport_size['height']
    site.locator('#example-close').click()
    site.wait_for_timeout(300)
    assert not box.is_visible() and saved(site) == before


def test_delete_warning_saves_a_named_backup_that_opens_again(site, tmp_path):
    go(site, 3)
    site.locator('[id="personal.0.name"]').fill('रोहित शर्मा')
    saved(site)
    site.evaluate("document.getElementById('clear-button').click()")
    with site.expect_download() as got:
        site.locator('#confirm-backup').click()
    name = got.value.suggested_filename
    assert re.fullmatch(r'रोहित-शर्मा-biodata-backup-\d{4}-\d\d-\d\d\.json', name)
    assert site.locator('#confirm-action').is_visible()  # Deleting is still their choice.
    file = tmp_path / 'backup.json'
    got.value.save_as(file)
    assert 'रोहित शर्मा' in file.read_text()
    site.locator('#confirm-action').click()
    site.wait_for_timeout(700)
    assert 'रोहित' not in site.evaluate("document.querySelector('#step-content').innerText")


def test_hindi_answer_comes_before_english_letters(site):
    go(site, 3)
    city = site.locator('[id="personal.0.city"]')
    if site.small:
        city.click()
        site.locator('#m-pick-query').fill('Sikar')
        options = site.locator('#m-sheet .m-options button, #m-sheet [data-m="choose-own"]')
        assert 'सीकर' in options.first.inner_text() and 'सूची में नहीं है? यही लिखें: “Sikar”' in options.last.inner_text()
        assert site.locator('.is-best').count() == 1
        options.first.click()
    else:
        city.fill('Sikar')
        assert 'सीकर' in site.locator('[data-choice]').first.inner_text()
        site.locator('[id="personal.0.name"]').click()
        assert city.input_value() == 'Sikar'  # Offered, never changed without asking.
        site.locator('.choice-offer').click()
        assert site.locator('.choice-offer').count() == 0
    assert 'सीकर' in saved(site)['sections']['personal']['city']


def test_rashi_hint(site):
    go(site, 6 if site.small else 5)
    if 'चंद्र राशि' not in words(site) and site.small:
        site.evaluate("[...document.querySelectorAll('#step-content details')].forEach(d => d.open = true)")
        for button in site.locator('#step-content button.m-add').all():
            if 'राशि' in button.inner_text():
                button.click()
                break
    assert 'पक्का न हो तो खाली छोड़ दें' in words(site)


def test_download_step_stays_short(site):
    go(site, 3)
    site.locator('[id="personal.0.name"]').fill('प्रिया')
    go(site, 10)
    text = words(site)
    if site.small:
        assert 'कुछ भी प्रकाशित नहीं होता।' in text and 'यह डाउनलोड मुफ़्त है।' not in text
        return
    # The computer keeps this card short: the consent line still names the server.
    card = site.locator('[data-card=download]')
    assert 'सर्वर पर' in card.inner_text() and card.locator('.copy-choice, .free-note, .disclosure').count() == 0
    # Shown with the finished file, on computers only.
    assert 'साझा कंप्यूटर' in site.locator('#export-result .shared-computer').text_content()
    site.evaluate("document.getElementById('delete-after').click()")
    assert site.locator('#confirm-backup').is_visible()


def test_nothing_on_the_computer_form_is_under_14px(site):
    if site.small:
        pytest.skip('Computer text sizes')
    for width in (1440, 900):
        site.set_viewport_size({'width': width, 'height': 900})
        for step in (0, 3, 4, 5, 7, 9, 10):
            go(site, step)
            small = site.evaluate("""() => [...document.querySelectorAll('body *')].filter(e => e.checkVisibility({visibilityProperty:true}) && !e.closest('#preview-page,.template-document,iframe')
              && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14)
              .map(e => (e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize + ' ' + e.textContent.trim().slice(0, 30))""")
            assert small == [], (width, step)
            assert site.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, step)


@pytest.mark.parametrize('language,title,father,mother', [('hi', 'परिचय', 'पिता का व्यवसाय', 'माता का व्यवसाय'),
                                                          ('en', 'Introduction', 'Father’s Occupation', 'Mother’s Occupation')])
def test_finished_page_headings_suit_the_writer(language, title, father, mother):
    raw = demo_profile(language=language)
    for who in ('son', 'daughter', 'sibling', 'other', 'myself'):
        raw['forWhom'] = who
        sections = arrange(Profile.parse(raw).document())
        about = next(s['title'] for s in sections if s['key'] == 'about')
        assert (about == title) == (who != 'myself')
        labels = [r['label'] for s in sections for g in s['groups'] for r in g]
        assert father in labels and mother in labels


def test_hindi_sample_is_hindi_with_height_in_feet():
    raw = demo_profile(language='hi')
    raw['sections']['contact'].pop('email')
    rows = [row for s in raw['sections'].values() for row in (s if isinstance(s, list) else [s])]
    assert not re.search('[A-Za-z]', ' '.join(str(v) for row in rows for v in row.values()))
    assert 'फ़ीट' in raw['sections']['personal']['height'] and 'ft' in demo_profile()['sections']['personal']['height']

"""Suggested designs, ready paragraphs, one-tap WhatsApp, two copies, several biodatas and the easy way."""
import io
import json
import re
import zipfile

import pypdfium2 as pdfium
import pytest

from app.models.catalog import demo_profile
from app.models.profile import Profile
from test_choices import saved
from test_first_fixes import go, person, site, words  # noqa: F401  (site is a fixture)

FAKE_SHARE = """window.sent=[];navigator.canShare=d=>d.files.every(f=>!f.name.endsWith('.json'));
  navigator.share=async d=>{for(const f of d.files||[])sent.push([f.name,f.type,f.size]);};0"""


def fill(page, field, text):
    page.locator(f'[id="{field}"]').fill(text)


def restore(page, profile):
    page.locator('#import-file').set_input_files({'name': 'biodata.txt', 'mimeType': 'text/plain', 'buffer': json.dumps(profile).encode()})
    page.locator('#confirm-action').click()
    page.locator('#confirm-action').wait_for(state='hidden')
    page.wait_for_timeout(400)


def test_text_size_is_remembered_and_checked():
    assert Profile.parse(demo_profile()).document()['text_size'] == 'large'
    assert Profile.parse(dict(demo_profile(), textSize='fit')).document()['text_size'] == 'fit'
    with pytest.raises(ValueError):
        Profile.parse(dict(demo_profile(), textSize='tiny'))


def test_text_is_always_the_larger_size(site):
    """The choice was removed, so a draft saved as "fit" must not stay small with no way back."""
    restore(site, dict(demo_profile(language='hi'), textSize='fit'))
    go(site, 9)
    assert site.locator('[data-text-size], .text-size-note').count() == 0
    assert saved(site)['textSize'] == 'large'


def test_six_designs_first_and_faith_only_when_shown(site):
    shown = lambda: site.locator('.design-card').evaluate_all('all => all.map(e => e.dataset.template)')
    go(site, 3)
    fill(site, 'personal.0.name', 'Harpreet Singh Kaur')
    go(site, 9)
    assert len(shown()) == 6 and not any('sikh' in d or 'phulkari' in d for d in shown())  # A name is no evidence.
    draft = saved(site)
    draft['sections']['culture']['religion'] = 'सिख'
    restore(site, draft)
    go(site, 9)
    assert 'craft-phulkari-ik-onkar' in shown()
    restore(site, dict(draft, hiddenFields=['culture.0.religion']))
    go(site, 9)
    assert not any('phulkari' in d for d in shown())
    site.locator('#all-designs').click()
    assert len(shown()) == 100
    site.locator('[data-template="craft-jain-ahimsa"]').click()
    go(site, 7)
    go(site, 9)
    assert 'craft-jain-ahimsa' in shown()


def test_ready_paragraph_asks_before_replacing_own_words(site):
    person(site, 'daughter')
    go(site, 3)
    fill(site, 'personal.0.name', 'प्रिया शर्मा')
    go(site, 7)
    about = site.locator('[id="about.0.introduction"]')
    site.locator('[data-m="ready"]').first.click()
    assert about.input_value().startswith('प्रिया शर्मा का स्वभाव')
    site.locator('[data-m="ready"]').nth(1).click()
    assert about.input_value().startswith('प्रिया शर्मा को नई')
    about.fill('मेरे अपने शब्द')
    site.locator('[data-m="ready"]').first.click()
    site.locator('#confirm-cancel').click()
    assert about.input_value() == 'मेरे अपने शब्द'
    site.locator('[data-m="ready"]').first.click()
    site.locator('#confirm-action').click()
    site.wait_for_timeout(300)
    assert 'शांत और मिलनसार' in saved(site)['sections']['about']['introduction']


def test_several_biodatas_live_side_by_side(site):
    go(site, 3)
    fill(site, 'personal.0.name', 'First Person')
    saved(site)
    address = site.url.split('#')[0]
    site.goto('about:blank')
    site.goto(address)
    site.locator('[data-m="start-new"]').click()
    site.wait_for_timeout(300)
    go(site, 3)
    assert site.locator('[id="personal.0.name"]').input_value() == ''
    fill(site, 'personal.0.name', 'Second Person')
    assert saved(site)['sections']['personal']['name'] == 'Second Person'
    site.goto('about:blank')
    site.goto(address)
    assert 'Second Person' in site.locator('.m-saved').inner_text()
    site.locator('[data-m="open-saved"]', has_text='First Person').click()
    site.wait_for_timeout(700)
    assert site.locator('[id="personal.0.name"]').input_value() == 'First Person'
    site.goto('about:blank')
    site.goto(address)
    assert 'First Person' in site.locator('.m-saved').inner_text()
    site.locator('[data-m="delete-saved"]').click()
    site.locator('#confirm-action').click()
    site.wait_for_timeout(400)
    assert site.locator('[data-m="open-saved"]').count() == 0
    assert saved(site)['sections']['personal']['name'] == 'First Person'


def test_opening_a_sent_file_keeps_the_present_biodata(site):
    go(site, 3)
    fill(site, 'personal.0.name', 'Already Here')
    saved(site)
    restore(site, dict(demo_profile(), language='en'))
    assert saved(site)['sections']['personal']['name'] == demo_profile()['sections']['personal']['name']
    go(site, 0)
    names = site.evaluate("""() => new Promise(ok => {const r = indexedDB.open('parichay-local'); r.onsuccess = () => {
      const q = r.result.transaction('drafts').objectStore('drafts').getAll(); q.onsuccess = () => ok(q.result.map(d => d.profile.sections.personal.name));};})""")
    assert 'Already Here' in names and len(names) == 2


def test_moving_to_another_phone_warns_and_sends_a_file(site):
    site.evaluate(FAKE_SHARE)
    go(site, 3)
    fill(site, 'personal.0.name', 'Priya')
    site.evaluate("document.getElementById('move-button').click()")
    assert 'छिपाई हुई जानकारी और फ़ोटो भी हैं' in site.locator('#info-dialog').inner_text()
    site.locator('#move-send').click()
    site.wait_for_timeout(300)
    (name, kind, size), = site.evaluate('sent')
    assert name.endswith('.txt') and kind == 'text/plain' and size > 200


def pdf_words(download):
    with pdfium.PdfDocument(download.path()) as pdf:
        return ' '.join(page.get_textpage().get_text_range() for page in pdf)


def test_phone_download_is_the_full_biodata_without_extra_notes(site):
    if not site.small:
        pytest.skip('Computers are covered in test_cards.py')
    raw = demo_profile()
    raw['sections']['contact'] = dict(phone='+91 98765 43210')
    restore(site, raw)
    go(site, 10)
    assert site.locator('.copy-choice, [data-copy], .m-once-note').count() == 0
    with site.expect_download(timeout=30000) as got:
        site.locator('#m-primary-action').click()
    assert '-introduction' not in got.value.suggested_filename and '98765' in pdf_words(got.value)


def test_whatsapp_sends_pages_as_separate_pictures(site):
    if not site.small:
        pytest.skip('Phone only')
    pages = io.BytesIO()
    with zipfile.ZipFile(pages, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('page-1.jpg', b'first' * 200)
        z.writestr('page-2.jpg', b'second' * 100)
    site.route('**/api/export/**', lambda r: r.fulfill(status=200, headers={'Content-Type': 'application/zip'}, body=pages.getvalue()))
    site.evaluate(FAKE_SHARE)
    go(site, 3)
    fill(site, 'personal.0.name', 'Priya')
    go(site, 10)
    with site.expect_download():
        site.locator('[data-m="send-picture"]').click()
    site.locator('#share-file').click()
    site.wait_for_timeout(300)
    assert site.evaluate('sent') == [['Priya-biodata-1.jpg', 'image/jpeg', 1000], ['Priya-biodata-2.jpg', 'image/jpeg', 600]]


def test_easy_way_asks_one_question_at_a_time(site):
    if not site.small:
        assert site.locator('[data-m="easy"]').count() == 0
        return
    onward = site.locator('#m-primary-action')
    person(site, 'son')
    site.locator('[data-m="easy"]').click()
    fill(site, 'personal.0.name', 'आरव मेहता')
    assert '1 / 10' in words(site)
    onward.click()
    assert '2 / 10' in words(site) and site.locator('#m-birth-day').is_visible()
    site.go_back()
    site.wait_for_timeout(300)
    assert site.locator('[id="personal.0.name"]').input_value() == 'आरव मेहता'
    onward.click()
    for number in range(3, 11):
        site.locator('.m-skip').click()
        site.wait_for_timeout(120)
        assert f'{number} / 10' in words(site)
    fill(site, 'contact.0.phone', '9876543210')
    onward.click()
    site.wait_for_function("location.hash === '#section-9'")
    draft = saved(site)['sections']
    assert (draft['personal']['name'], draft['contact']['phone']) == ('आरव मेहता', '9876543210')


def test_preview_is_one_tap_away_on_phones(site):
    if not site.small:
        pytest.skip('Phone only')
    preview = site.locator('#m-preview-action')
    go(site, 3)
    assert not preview.is_visible()
    fill(site, 'personal.0.name', 'Priya')
    go(site, 4)
    assert preview.inner_text() == 'देखें'
    preview.click()
    site.locator('#preview-dialog').wait_for()


def test_computer_form_has_seven_steps_and_old_links_still_open(site):
    if site.small:
        pytest.skip('Computer only')
    for old, now, field in [(1, 9, None), (6, 5, 'culture.0.religion'), (8, 7, 'photo-input')]:
        site.evaluate(f"location.hash='section-{old}'")
        site.wait_for_function(f"location.hash === '#section-{now}'")
        assert field is None or site.locator(f'[id="{field}"]').count() == 1
    assert site.locator('.step-link').count() == 7


@pytest.mark.parametrize('language', ['en', 'hi'])
def test_home_page_shows_every_tradition_equally_and_a_contact(app, language):
    app.config['PRIVACY_CONTACT_EMAIL'] = 'hello@example.com'
    page = app.test_client().get(f'/?lang={language}').get_data(as_text=True)
    section = page.split('id="traditions"')[1].split('</section>')[0]
    assert section.count('<li>') == 8 and section.count('loading="lazy"') == 8
    assert page.count('mailto:hello@example.com') == 2
    # Styles travel inside the page, so nothing delays the first picture.
    assert 'rel="stylesheet"' not in page and '.traditions{' in page and '../fonts/' not in page
    assert 'fetchpriority="high"' in page

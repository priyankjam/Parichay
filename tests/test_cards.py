"""On a computer every topic is a card on one scrolling page. Phones keep one step at a time."""
import pytest

from app.models.catalog import demo_profile
from test_bigger_fixes import fill, pdf_words, restore
from test_choices import saved
from test_first_fixes import go, site  # noqa: F401  (site is a fixture)

ORDER = ['start', 'personal', 'contact', 'education', 'career', 'family', 'culture', 'astrology', 'about', 'partner', 'photos', 'custom', 'design', 'download']


@pytest.fixture(params=[(1440, 900), (900, 1000), (768, 1000)], ids=['wide', 'tablet', 'narrow'])
def page(site, request):
    if site.small:
        pytest.skip('Computer only')
    site.set_viewport_size(dict(zip(('width', 'height'), request.param)))
    site.wide = request.param[0] >= 1280
    site.wait_for_timeout(200)
    return site


def top(page, card):
    return page.locator(f'[data-card={card}]').bounding_box()['y']


def test_phones_still_show_one_step_at_a_time(site):
    if not site.small:
        pytest.skip('Phone only')
    go(site, 3)
    assert site.locator('[data-card]').count() == 0 and site.locator('#m-primary-action').is_visible()


def test_every_topic_is_a_card_and_scrolling_leads(page):
    assert page.locator('[data-card]').evaluate_all('all => all.map(e => e.dataset.card)') == ORDER
    assert page.locator('#next,#back,#skip,#mobile-next').count() == 0
    assert page.locator('#step-content h1').count() == 1
    fill(page, 'personal.0.name', 'प्रिया')
    preview = page.locator('#preview-panel').bounding_box() if page.wide else None
    page.mouse.move(400, 500)
    seen = [page.url.split('-')[-1]]
    for _ in range(60):
        page.mouse.wheel(0, 420)
        page.wait_for_timeout(60)
        here = page.url.split('-')[-1]
        if here != seen[-1]:
            seen.append(here)
        if here == '10':
            break
    assert seen[-6:] == ['3', '4', '5', '7', '9', '10']
    if page.wide:
        assert page.locator('.step-link.active').get_attribute('data-step') == '10'
        assert page.locator('#preview-panel').bounding_box() == preview and page.evaluate('scrollY') == 0
    else:
        assert page.locator('#section-jump').input_value() == '10'
    for _ in range(60):
        page.mouse.wheel(0, -900)
        page.wait_for_timeout(30)
    page.wait_for_function("location.hash === '#section-0'")
    assert page.locator('[id="personal.0.name"]').input_value() == 'प्रिया'


def test_menu_moves_to_a_card_and_back_returns(page):
    if page.wide:
        page.locator('.step-link[data-step="5"]').click()
    else:
        page.locator('#section-jump').select_option('5')
    page.wait_for_timeout(1200)
    limit = page.locator('.app-header').bounding_box()['height'] + (0 if page.wide else page.locator('.mobile-step-navigation').bounding_box()['height'])
    assert limit <= top(page, 'family') < limit + 40
    assert page.evaluate("document.activeElement.closest('[data-card]').dataset.card") == 'family'
    page.go_back()
    page.wait_for_function("location.hash === '#section-0'")
    page.wait_for_timeout(1200)
    assert top(page, 'start') > 0


def test_redrawing_keeps_the_place_and_typed_words(page):
    go(page, 4)
    page.wait_for_timeout(1000)
    page.locator('[id="custom-hobby"]').evaluate("e => e.value = 'पतंग'")
    fill(page, 'education.0.degree', 'B.A.')
    before = top(page, 'education')
    page.evaluate("(() => {const s=document.getElementById('language');s.value='en';s.dispatchEvent(new Event('change',{bubbles:true}));})()")
    page.locator('#language-both').click()
    page.wait_for_timeout(700)
    assert abs(top(page, 'education') - before) < 3
    page.locator('[data-add-entry=education]').click()
    page.wait_for_timeout(200)
    assert page.evaluate('document.activeElement.id') == 'education.1.degree'
    assert abs(top(page, 'education') - before) < 700 and page.url.endswith('section-4')
    assert page.locator('[id="custom-hobby"]').count() == 1
    # Set back to the words first drawn: the box must show what is saved.
    assert page.locator('[id="education.0.degree"]').input_value() == saved(page)['sections']['education'][0]['degree']


def test_contact_name_is_offered_to_the_family_card(page):
    fill(page, 'contact.0.relationship', 'पिता')
    fill(page, 'contact.0.name', 'राजेश शर्मा')
    page.keyboard.press('Tab')
    page.locator('[data-card=family] [data-m="use-name"]').click()
    assert page.locator('[id="family.0.father"]').input_value() == 'राजेश शर्मा'


def test_review_list_and_finished_file_follow_later_changes(page):
    fill(page, 'personal.0.name', 'प्रिया')
    review = page.locator('[data-card=download] .review-list')
    assert 'शिक्षा' not in review.inner_text()
    page.locator('#export-consent').check()
    fill(page, 'education.0.degree', 'बी.ए.')
    review.locator('li', has_text='शिक्षा').wait_for()
    assert page.locator('#export-consent').is_checked() and page.locator('[data-export=pdf]').first.is_enabled()
    with page.expect_download(timeout=30000):
        page.locator('[data-export=pdf]').first.click()
    page.locator('#export-result').wait_for()
    page.locator('#export-dialog').wait_for(state='hidden')
    page.wait_for_timeout(200)
    fill(page, 'personal.0.name', 'नेहा')
    page.locator('#export-result').wait_for(state='hidden')


def test_wrong_answer_anywhere_stops_the_download_and_is_shown(page):
    fill(page, 'personal.0.name', 'प्रिया')
    fill(page, 'contact.0.email', 'not-an-email')
    page.locator('#export-consent').check()
    page.locator('[data-export=pdf]').first.click()
    page.wait_for_timeout(300)
    assert page.evaluate('document.activeElement.id') == 'contact.0.email' and page.locator('[id="contact.0.email-error"]').is_visible()
    assert not page.locator('#export-dialog').is_visible()


def test_download_is_always_the_full_biodata(page):
    raw = demo_profile()
    raw['sections']['contact'] = dict(phone='+91 98765 43210')
    restore(page, raw)
    assert page.locator('[data-copy]').count() == 0
    page.locator('#export-consent').check()
    with page.expect_download(timeout=30000) as got:
        page.locator('[data-export=pdf]').first.click()
    assert '-introduction' not in got.value.suggested_filename and '98765' in pdf_words(got.value)


def test_starting_new_never_carries_the_tick_over(page):
    fill(page, 'personal.0.name', 'प्रिया')
    page.locator('#export-consent').check()
    page.evaluate("document.getElementById('clear-button').click()")
    page.locator('#confirm-action').click()
    page.wait_for_timeout(500)
    assert page.locator('[id="personal.0.name"]').input_value() == '' and not page.locator('#export-consent').is_checked()


def test_photo_problem_is_told_beside_the_photos(page):
    page.locator('#photo-input').set_input_files({'name': 'a.gif', 'mimeType': 'image/gif', 'buffer': b'GIF89a'})
    note = page.locator('#form-error')
    note.wait_for()
    assert page.evaluate("document.querySelector('[data-card=photos]').nextElementSibling.id") == 'form-error'
    assert 0 < note.bounding_box()['y'] < 1000


def test_changing_the_window_size_keeps_the_topic(site):
    if site.small:
        pytest.skip('Computer only')
    go(site, 7)
    site.wait_for_timeout(900)
    for width in (900, 1440):
        site.set_viewport_size({'width': width, 'height': 900})
        site.wait_for_timeout(500)
        assert site.url.endswith('section-7') and 0 < top(site, 'about') < 300


@pytest.mark.parametrize('kind,ending', [('pdf', '.pdf'), ('jpg', '.jpg'), ('png', '.png')])
def test_three_file_choices_each_download(site, kind, ending):
    if site.small:
        pytest.skip('Computer only')
    fill(site, 'personal.0.name', 'Priya')
    choices = site.locator('.format-choices button')
    assert choices.count() == 3 and all(b.is_visible() and b.is_disabled() for b in choices.all())
    site.locator('#export-consent').check()
    with site.expect_download(timeout=30000) as got:
        site.locator(f'.format-choices [data-export={kind}]').click()
    assert got.value.suggested_filename.endswith(ending)


def test_sharing_help_waits_for_the_file(site):
    if site.small:
        pytest.skip('Computer only')
    raw = demo_profile(language='en')
    raw['sections']['about']['introduction'] = 'A long line about family, books and travel. ' * 60
    restore(site, raw)
    card, share, pages = site.locator('[data-card=download]'), 'attach it in WhatsApp', 'extract the ZIP'
    assert share not in card.inner_text() and pages not in card.inner_text()
    site.locator('#export-consent').check()
    for kind, several in (('pdf', False), ('jpg', True)):
        with site.expect_download(timeout=40000):
            site.locator(f'.format-choices [data-export={kind}]').click()
        site.locator('#export-dialog').wait_for(state='hidden')
        assert share in card.inner_text() and (pages in card.inner_text()) == several

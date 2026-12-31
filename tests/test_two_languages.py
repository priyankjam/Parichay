"""Changing language part-way: ask first, change what is certain, list the rest, and keep both versions."""
import pytest

from app.models.catalog import demo_profile
from test_bigger_fixes import fill, pdf_words, restore
from test_choices import saved
from test_first_fixes import go, site  # noqa: F401  (site is a fixture)


def hindi():
    raw = demo_profile(language='hi')
    s = raw['sections']
    s['contact'].update(name='राजेश मेहता', relationship='पिता')
    s['personal']['city'] = 'बेंगलुरु'
    return raw


def pick(page, code):
    """Choose a language the way each form offers it."""
    if page.small:
        page.locator('#m-options').click()
        page.locator('#m-sheet [data-m=language]').click()
        page.locator(f'[data-language-choice={code}]').click()
    else:
        page.locator('#language').select_option(code)
    page.locator('#language-both').wait_for()


def everything(page, code):
    pick(page, code)
    page.locator('#language-both').click()
    page.locator('#finish-done, #toast:not([hidden])').first.wait_for()


def done(page):
    page.locator('#finish-done').click()
    page.locator('#info-dialog').wait_for(state='hidden')
    page.wait_for_timeout(300)


def row(page, name):
    return page.locator('.finish-row').filter(has=page.locator('label', has_text=name)).first


def test_nothing_is_asked_before_anything_is_typed(site):
    site.locator('[data-language="en"]').click()
    site.wait_for_function("document.documentElement.lang==='en'")
    assert site.locator('#info-dialog').is_hidden() and saved(site)['language'] == 'en'


def test_only_the_form_can_change(site):
    restore(site, hindi())
    before = saved(site)
    pick(site, 'en')
    assert 'Your biodata stays in Hindi.' in site.locator('#language-form').inner_text()
    site.locator('#language-form').click()
    site.wait_for_function("document.documentElement.lang==='en' && !document.querySelector('#info-dialog').open")
    now = saved(site)
    assert now['language'] == 'hi' and now['formLanguage'] == 'en' and now['sections'] == before['sections']
    # Lists still write in the biodata's language.
    go(site, 3)
    field = site.locator('[id="personal.0.maritalStatus"]')
    if site.small:
        field.click()
        assert 'अविवाहित' in site.locator('.m-options').inner_text()
        site.locator('#m-sheet [data-m=close-sheet]').click()
        site.wait_for_timeout(200)
    else:
        field.click()
        assert 'अविवाहित' in site.locator('.choice-list').inner_text()
        site.keyboard.press('Escape')
    site.reload()
    site.wait_for_selector('#step-content h1')
    assert site.evaluate('document.documentElement.lang') == 'en' and saved(site)['language'] == 'hi'


def test_closing_the_question_changes_nothing(site):
    restore(site, hindi())
    before = saved(site)
    pick(site, 'en')
    site.locator('#info-dialog .dialog-close').click()
    site.wait_for_timeout(300)
    assert saved(site)['language'] == 'hi' and saved(site)['sections'] == before['sections']
    assert site.locator('#language').input_value() == 'hi'


def test_finish_list_and_both_versions(site):
    restore(site, hindi())
    old = saved(site)['sections']
    everything(site, 'en')
    s = saved(site)['sections']
    # Certain answers changed by themselves, including everyday words that are not the list's own.
    assert s['personal']['city'] == 'Bengaluru' and s['personal']['motherTongue'] == 'Gujarati'
    assert s['education'][0]['degree'] == 'M.Des., Interaction Design'
    assert s['family']['mother'] == 'नीता मेहता · Teacher'
    # Nothing uncertain changed; a suggestion waits for a tap.
    assert s['personal']['name'] == 'आरव मेहता'
    assert row(site, 'Full name').locator('input').input_value() == ''
    row(site, 'Full name').locator('[data-spelling]').click()
    # The father is also the contact, so his name is asked for once and used in both.
    assert site.locator('.finish-old', has_text='राजेश मेहता').count() == 1
    row(site, 'Contact').locator('input').fill('rajesh mehta')
    row(site, 'Your introduction').locator('textarea').fill('A designer who loves the hills.')
    done(site)
    s = saved(site)['sections']
    assert s['personal']['name'] == 'Aarav Mehta' and s['contact']['name'] == 'Rajesh Mehta'
    assert s['family']['father'] == 'Rajesh Mehta · Architect'
    assert s['about']['introduction'] == 'A designer who loves the hills.'
    assert s['partner']['preferences'] == old['partner']['preferences']
    everything(site, 'hi')
    if site.locator('#info-dialog').is_visible():
        done(site)
    back = saved(site)['sections']
    for section in ('contact', 'family', 'about', 'partner', 'career', 'education'):
        assert back[section] == old[section], section
    assert back['personal'] == old['personal']
    everything(site, 'en')
    done(site)
    assert saved(site)['sections']['personal']['name'] == 'Aarav Mehta'


def test_typing_over_in_the_form_is_remembered_too(site):
    raw = hindi()
    raw['sections']['education'] = [dict(raw['sections']['education'][0], institution=n) for n in ('पहला कॉलेज', 'दूसरा कॉलेज')]
    restore(site, raw)
    everything(site, 'en')
    done(site)
    go(site, 4)
    if site.small:
        site.locator('[id="education.0.institution"]').click()
        site.locator('#m-pick-query').fill('First College')
        site.locator('[data-m="choose-own"]').click()
        site.wait_for_function('!document.querySelector("#m-sheet").open')
    else:
        fill(site, 'education.0.institution', 'First College')
    # Removing or moving a row must never join one row's words to another's.
    if not site.small:
        site.locator('[data-move-entry="education:0:1"]').click()
        site.wait_for_timeout(300)
        assert [e['institution'] for e in saved(site)['sections']['education']] == ['दूसरा कॉलेज', 'First College']
    everything(site, 'hi')
    if site.locator('#info-dialog').is_visible():
        done(site)
    assert sorted(e['institution'] for e in saved(site)['sections']['education']) == ['दूसरा कॉलेज', 'पहला कॉलेज']


def test_english_degrees_become_hindi(site):
    restore(site, demo_profile(language='en'))
    everything(site, 'hi')
    done(site)
    assert saved(site)['sections']['education'][0]['degree'] == 'एम.डिज़ाइन, इंटरेक्शन डिज़ाइन'


def test_download_reminds_once(site):
    raw = hindi()
    raw['photos'] = []
    restore(site, raw)
    everything(site, 'en')
    done(site)
    go(site, 10)
    assert 'still in Hindi' in site.locator('.language-status').last.inner_text()

    def ask():
        if site.small:
            site.locator('#m-primary-action').click()
        else:
            site.locator('#export-consent').check()
            site.locator('.format-choices [data-export=pdf]').click()
    ask()
    site.locator('#language-fix').click()
    row(site, 'Full name').locator('[data-spelling]').click()
    done(site)
    ask()
    with site.expect_download(timeout=40000) as got:
        site.locator('#language-anyway').click()
    assert 'Aarav Mehta' in pdf_words(got.value) and got.value.suggested_filename.startswith('Aarav-Mehta')


def test_a_removed_answer_does_not_travel_in_the_saved_file(site):
    if site.small:
        pytest.skip('The same file on both')
    restore(site, hindi())
    everything(site, 'en')
    row(site, 'Full name').locator('[data-spelling]').click()
    done(site)
    go(site, 3)
    fill(site, 'personal.0.name', '')
    with site.expect_download() as got:
        site.evaluate("document.getElementById('backup-button').click()")
    text = open(got.value.path(), encoding='utf-8').read()
    assert 'आरव मेहता' not in text and 'Aarav Mehta' not in text


def test_a_link_in_another_language_never_rewrites_a_biodata(site):
    restore(site, hindi())
    old = saved(site)
    site.goto(site.url.split('/create')[0] + '/create?lang=en')
    site.wait_for_selector('#step-content h1')
    now = saved(site)
    assert site.evaluate('document.documentElement.lang') == 'en'
    assert now['language'] == 'hi' and now['sections'] == old['sections']

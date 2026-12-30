"""The phone form's tap-and-search answers. Logic runs in Node; the form runs in Chromium."""
import json
import os
import shutil
import subprocess
import threading
from pathlib import Path

import pytest
from werkzeug.serving import make_server

from app.models.profile import Profile
from app.models.catalog import SECTIONS, empty_profile

JS = Path(__file__).resolve().parents[1] / 'app/static/js'


@pytest.mark.skipif(not shutil.which('node'), reason='Node is not installed')
def test_answer_lists_search_and_language():
    script = """
    const c=await import(process.argv[1]);await c.loadLists();
    const top=(l,q,lang='hi')=>c.searchOptions(c.optionsFor(l),q)[0]?.[lang];
    const profile={sections:{personal:{city:'जयपुर, राजस्थान',height:'5 फ़ीट 4 इंच',nativePlace:'मेरा गाँव',maritalStatus:'अविवाहित'},
      education:[{degree:'बी.टेक.',institution:'मेरा कॉलेज',year:'2020'}],career:[{role:'शिक्षक'}],contact:{},culture:{},astrology:{},partner:{},about:{interests:'पढ़ना · मेरी रुचि'},
      family:{father:'राजेश शर्मा · सेवानिवृत्त',mother:'गृहिणी',siblings:'1 भाई (विवाहित), 2 बहनें'}}};
    c.translateAnswers(profile,'en');
    const names=[...new Set(Object.values(c.pickers).map(p=>p.list))];
    console.log(JSON.stringify({profile,fields:Object.keys(c.pickers),
      incomplete:names.flatMap(n=>c.optionsFor(n).filter(o=>!o.en||!o.hi).map(o=>n)),
      duplicates:names.filter(n=>['en','hi'].some(l=>new Set(c.optionsFor(n).map(o=>o[l])).size!==c.optionsFor(n).length)),
      empty:names.filter(n=>!c.optionsFor(n).length),
      popularMissing:Object.entries(c.pickers).flatMap(([k,p])=>(p.popular||[]).filter(e=>!c.optionsFor(p.list).some(o=>o.en===e))),
      found:[top('cities','jaypur'),top('cities','जय'),top('cities','banaras'),top('professions','vakeel'),top('professions','इन्जीनियर'),top('degree','btech'),top('colleges','du'),top('tongue','marwadi')],
      legacy:[c.parentParts('Retired in 2015\\nLoves gardening'),c.parseSiblings('One younger sister')],
      ages:[c.ageOn('2000-02-30'),c.ageOn('2000-06-15',new Date(2026,5,14)),c.ageOn('2000-06-15',new Date(2026,5,15))]}));
    """
    done = subprocess.run(['node', '--input-type=module', '-e', script, (JS / 'choices.js').as_uri()],
                          capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    result = json.loads(done.stdout)
    assert not result['incomplete'] and not result['duplicates'] and not result['empty'] and not result['popularMissing']
    known = {f"{s['key']}.{f['key']}" for s in SECTIONS for f in s['fields']}
    assert {'.'.join(k.split('.')[:2]) for k in result['fields']} <= known
    assert result['found'] == ['जयपुर, राजस्थान', 'जयपुर, राजस्थान', 'वाराणसी, उत्तर प्रदेश', 'वकील', 'इंजीनियर',
                               'बी.टेक.', 'दिल्ली विश्वविद्यालय', 'मारवाड़ी']
    assert result['legacy'] == [None, None]
    assert result['ages'] == [None, 25, 26]
    s = result['profile']['sections']
    assert s['personal'] == dict(city='Jaipur, Rajasthan', height='5 ft 4 in', nativePlace='मेरा गाँव', maritalStatus='Never married')
    assert s['education'][0] == dict(degree='B.Tech.', institution='मेरा कॉलेज', year='2020')
    assert s['family'] == dict(father='राजेश शर्मा · Retired', mother='Homemaker', siblings='1 brother (married), 2 sisters')
    assert s['about']['interests'] == 'Reading · मेरी रुचि'


@pytest.mark.parametrize('language,expected', [('en', '5 March 1998'), ('hi', '5 मार्च 1998')])
def test_birth_date_reads_naturally_in_the_biodata(language, expected):
    profile = empty_profile()
    profile['language'] = language
    profile['sections']['astrology']['birthDate'] = '1998-03-05'
    parsed = Profile.parse(profile)
    assert parsed.document()['sections'][0]['groups'][0][0]['value'] == expected
    assert parsed.data['sections']['astrology']['birthDate'] == '1998-03-05'


@pytest.fixture
def phone(app):
    if os.getenv('RUN_EXPORT_TESTS') != '1':
        pytest.skip('Set RUN_EXPORT_TESTS=1 for browser tests')
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        page = browser.new_page(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True)
        page.set_default_timeout(6000)
        page.errors = []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.address = f'http://127.0.0.1:{server.server_port}/create?lang=hi'
        page.goto(page.address)
        yield page
        browser.close()
    server.shutdown()


# Chromium cannot open a phone keyboard or hear speech in a test, so stand in for both.
STAND_INS = """(() => {
  const real = visualViewport, view = new EventTarget(); let keyboard = 0, slid = 0, now;
  Object.defineProperties(view, {height: {get: () => real.height - keyboard}, width: {get: () => real.width},
    offsetTop: {get: () => real.offsetTop + slid}, offsetLeft: {get: () => 0}, scale: {get: () => real.scale}});
  Object.defineProperty(window, 'visualViewport', {get: () => view});
  window.setKeyboard = (height, slide = 0) => {keyboard = height; slid = slide; view.dispatchEvent(new Event('resize'));};
  window.SpeechRecognition = class {start() {now = this;} abort() {window.aborted = true; this.onend();}};
  window.hear = text => {now.onresult({results: [Object.assign([{transcript: text}], {isFinal: true})]}); now.onend(); return now.lang;};
  window.failToHear = error => {now.onerror({error}); now.onend();};
})()"""


def tap(page, field, answer, search=None):
    page.locator(f'[id="{field}"]').click()
    if search:
        page.locator('#m-pick-query').fill(search)
    page.locator('.m-options button', has_text=answer).first.click()
    page.wait_for_function('!document.querySelector("#m-sheet").open')


def saved(page):
    page.wait_for_timeout(300)
    return page.evaluate("""() => new Promise((ok, no) => {const r = indexedDB.open('parichay-local');
      r.onsuccess = () => {const q = r.result.transaction('drafts').objectStore('drafts').getAll(); q.onsuccess = () => ok(q.result[0].profile); q.onerror = no;}; r.onerror = no;})""")


def test_parent_fills_a_hindi_biodata_mostly_by_tapping(phone):
    page, onward = phone, phone.locator('#m-primary-action')
    page.locator('[data-for="daughter"]').click()
    page.locator('[data-language="hi"]').click()
    onward.click()
    assert 'बेटी' in page.locator('h1').first.inner_text()
    page.locator('[id="personal.0.name"]').fill('प्रिया शर्मा')
    page.locator('#m-birth-day').select_option('31')
    page.locator('#m-birth-month').select_option('02')
    page.locator('#m-birth-year').select_option('1998')
    assert page.locator('#m-birth-error').is_visible()
    onward.click()
    assert page.url.endswith('section-3')
    page.locator('#m-birth-day').select_option('05')
    assert page.locator('[id="personal.0.age"]').input_value().isdigit()
    tap(page, 'personal.0.height', '5 फ़ीट 4 इंच')
    tap(page, 'personal.0.city', 'जयपुर', 'jai')
    page.locator('[id="personal.0.nativePlace"]').click()
    page.locator('#m-pick-query').fill('रामपुरा गाँव')
    page.locator('[data-m="choose-own"]').click()
    page.wait_for_function('!document.querySelector("#m-sheet").open')
    tap(page, 'personal.0.maritalStatus', 'अविवाहित')
    tap(page, 'contact.0.relationship', 'पिता')
    page.locator('[id="contact.0.name"]').fill('राजेश शर्मा')
    onward.click()
    tap(page, 'education.0.degree', 'बी.टेक.', 'btech')
    tap(page, 'education.0.institution', 'दिल्ली विश्वविद्यालय', 'du')
    tap(page, 'education.0.year', '2020')
    tap(page, 'career.0.role', 'शिक्षक', 'adhyapak')
    onward.click()
    page.locator('[data-m="use-name"]').click()
    tap(page, 'family.0.father.work', 'सेवानिवृत्त')
    tap(page, 'family.0.mother.work', 'गृहिणी')
    page.locator('[id="family.0.mother"]').fill('सुनीता शर्मा')
    page.locator('#m-brothers-more').click()
    page.locator('#m-brothersMarried-more').click()
    page.locator('#m-sisters-more').click()
    page.locator('#m-sisters-more').click()
    page.wait_for_timeout(150)  # Saving takes milliseconds; a robot can reload faster than that.
    page.reload()
    s = saved(page)['sections']
    assert s['astrology']['birthDate'] == '1998-02-05'
    assert s['personal']['city'] == 'जयपुर, राजस्थान' and s['personal']['nativePlace'] == 'रामपुरा गाँव'
    assert s['personal']['height'] == '5 फ़ीट 4 इंच'
    assert s['contact'] == dict(s['contact'], name='राजेश शर्मा', relationship='पिता')
    assert s['education'][0]['degree'] == 'बी.टेक.' and s['education'][0]['year'] == '2020'
    assert s['family'] == dict(father='राजेश शर्मा · सेवानिवृत्त', mother='सुनीता शर्मा · गृहिणी', siblings='1 भाई (विवाहित), 2 बहनें')
    page.locator('#m-options').click()
    page.locator('[data-m="language"]').click()
    page.locator('[data-language-choice="en"]').click()
    page.wait_for_function('!document.querySelector("#m-sheet").open')
    s = saved(page)['sections']
    assert s['personal']['city'] == 'Jaipur, Rajasthan' and s['personal']['nativePlace'] == 'रामपुरा गाँव'
    assert s['family']['siblings'] == '1 brother (married), 2 sisters'
    assert page.errors == []


def test_older_drafts_keep_their_own_words(phone):
    page = phone
    page.evaluate("""async () => {
      const draft = structuredClone(JSON.parse(document.querySelector('#app-config').textContent).empty);
      Object.assign(draft.sections.family, {father: 'Retired in 2015\\nLoves gardening', mother: 'Neeta Mehta · Teacher', siblings: 'One younger sister'});
      Object.assign(draft.sections.personal, {height: '173 cm', city: 'Bengaluru, India'});
      const db = await new Promise(ok => {const r = indexedDB.open('parichay-local'); r.onsuccess = () => ok(r.result);});
      const store = db.transaction('drafts', 'readwrite').objectStore('drafts'), key = await new Promise(ok => {const r = store.getAllKeys(); r.onsuccess = () => ok(r.result[0] ?? 'current');});
      await new Promise(ok => {const r = store.put({profile: draft, step: 5, visited: [0, 3, 5]}, key); r.onsuccess = ok;});
    }""")
    page.reload()
    page.locator('#m-primary-action').click()  # Continue the saved biodata.
    assert page.locator('textarea[id="family.0.father"]').input_value() == 'Retired in 2015\nLoves gardening'
    assert page.locator('[id="family.0.mother"]').input_value() == 'Neeta Mehta'
    assert page.locator('[id="family.0.mother.work"]').inner_text() == 'Teacher'
    assert page.locator('textarea[id="family.0.siblings"]').input_value() == 'One younger sister'
    assert saved(page)['sections']['personal'] == dict(saved(page)['sections']['personal'], height='173 cm', city='Bengaluru, India')
    assert page.errors == []


def test_opening_the_link_again_asks_before_reusing_saved_answers(phone):
    page, onward, name = phone, phone.locator('#m-primary-action'), phone.locator('[id="personal.0.name"]')
    page.locator('[data-for="daughter"]').click()
    onward.click()
    name.fill('प्रिया शर्मा')
    onward.click()
    page.wait_for_timeout(200)
    for address in (page.address, page.address + '#section-4'):
        page.goto('about:blank')
        page.goto(address)
        assert page.locator('.m-saved strong').inner_text() == 'प्रिया शर्मा'
        assert page.locator('[data-for]').count() == 0
    onward.click()
    assert page.url.endswith('section-4')  # Continues where they stopped.
    page.wait_for_timeout(200)
    page.goto('about:blank')
    page.goto(page.address)
    page.locator('[data-m="start-new"]').click()
    page.locator('#confirm-cancel').click()
    assert saved(page)['sections']['personal']['name'] == 'प्रिया शर्मा'
    page.locator('[data-m="start-new"]').click()
    page.locator('#confirm-action').click()
    page.locator('[data-for="son"]').click()
    assert page.locator('html').get_attribute('lang') == 'hi'
    onward.click()
    assert name.input_value() == ''
    assert 'प्रिया' not in json.dumps(saved(page), ensure_ascii=False)
    assert page.errors == []


def test_saved_drafts_are_kept_unless_a_test_copy_starts_blank(app, client):
    assert app.config['START_BLANK'] is False
    assert '"startBlank": false' in client.get('/create').text


def test_a_test_copy_starts_blank_on_every_visit_and_refresh(app, phone):
    app.config['START_BLANK'] = True
    page, onward, name = phone, phone.locator('#m-primary-action'), phone.locator('[id="personal.0.name"]')
    for address in (page.address, None, page.address + '#section-4'):
        if address:
            page.goto('about:blank')
            page.goto(address)
        else:
            page.reload()
        assert page.locator('[data-for="myself"][aria-pressed="true"]').is_visible()
        assert page.locator('.m-saved').count() == 0
        onward.click()
        assert name.input_value() == ''
        assert page.locator('html').get_attribute('lang') == 'hi'  # Also after a refresh.
        name.fill('प्रिया शर्मा')
        page.wait_for_timeout(200)
    assert page.errors == []


def test_speech_and_names_become_tidy_answers():
    if not shutil.which('node'):
        pytest.skip('Node is not installed')
    script = """
    const {fromSpeech, nameCase} = await import(process.argv[1]);
    console.log(JSON.stringify([fromSpeech('प्रिया शर्मा।', 'text'), fromSpeech('९८७६५ 43210', 'tel'), fromSpeech('+91 98765 43210', 'tel'),
      fromSpeech('27 साल', 'number'), fromSpeech('Priya dot Sharma at gmail dot com', 'email'), fromSpeech('मुझे पढ़ना पसंद है।', 'long'),
      fromSpeech('कुछ नहीं', 'tel'), nameCase('priyank sahgal'), nameCase("anne-marie d'souza"), nameCase('Ronald McDonald'), nameCase('PRIYA'), nameCase('प्रिया शर्मा')]));
    """
    done = subprocess.run(['node', '--input-type=module', '-e', script, (JS / 'voice.js').as_uri()],
                          capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    assert json.loads(done.stdout) == ['प्रिया शर्मा', '9876543210', '+919876543210', '27', 'priya.sharma@gmail.com',
                                       'मुझे पढ़ना पसंद है।', '', 'Priyank Sahgal', "Anne-Marie D'Souza", 'Ronald McDonald', 'PRIYA', 'प्रिया शर्मा']


def test_only_the_editor_may_ask_for_the_microphone(client):
    assert 'microphone=(self)' in client.get('/create').headers['Permissions-Policy']
    for path in ('/', '/privacy', '/missing'):
        assert 'microphone=()' in client.get(path).headers['Permissions-Policy']


def test_next_button_and_answer_stay_visible_above_the_keyboard(phone):
    page, onward = phone, phone.locator('#m-primary-action')
    page.add_init_script(STAND_INS)
    page.goto('about:blank')
    page.goto(page.address)
    onward.click()
    for field in ('personal.0.name', 'personal.0.age', 'contact.0.name', 'contact.0.phone', 'contact.0.email'):
        page.evaluate("""id => {const e = document.getElementById(id); e.scrollIntoView({block: 'end'}); e.focus({preventScroll: true}); setKeyboard(320);}""", field)
        page.wait_for_timeout(450)
        place = page.evaluate("""id => {const box = e => e.getBoundingClientRect(), e = document.getElementById(id);
          return {question: box(e.closest('.m-field')).top, answer: box(e).bottom, button: box(document.querySelector('.m-primary-dock')), seen: visualViewport.height};}""", field)
        assert place['question'] >= 0 and place['answer'] <= place['button']['top'], (field, place)
        assert place['button']['bottom'] == pytest.approx(place['seen'], abs=1), (field, place)
        page.evaluate("document.activeElement.blur(); setKeyboard(0)")
        page.wait_for_timeout(50)
        assert page.evaluate("document.querySelector('.m-primary-dock').getBoundingClientRect().bottom") == pytest.approx(740, abs=1)
    # A browser scroll that finishes late must not leave the box under the button.
    page.evaluate("document.getElementById('contact.0.name').focus(); setKeyboard(320)")
    page.wait_for_timeout(500)
    page.evaluate("scrollBy({top: document.getElementById('contact.0.name').getBoundingClientRect().bottom - document.querySelector('.m-primary-dock').getBoundingClientRect().top - 40, behavior: 'instant'})")
    page.wait_for_timeout(400)
    assert page.evaluate("document.getElementById('contact.0.name').getBoundingClientRect().bottom <= document.querySelector('.m-primary-dock').getBoundingClientRect().top")
    page.evaluate("document.activeElement.blur(); setKeyboard(0)")
    # Android slides the view up by most of the keyboard's height at the end of a page.
    page.evaluate("document.getElementById('contact.0.email').focus(); setKeyboard(320, 260)")
    page.wait_for_timeout(450)
    slid = page.evaluate("document.querySelector('.m-primary-dock').getBoundingClientRect().bottom")
    assert slid == pytest.approx(740 - 320 + 260, abs=1)
    page.evaluate("document.activeElement.blur(); setKeyboard(0)")
    page.locator('[id="contact.0.name"]').fill('rajesh sharma')
    page.evaluate("document.getElementById('contact.0.name').focus(); setKeyboard(320)")
    page.wait_for_timeout(450)
    onward.click()  # Works while the keyboard is open, and keeps what was typed.
    assert page.url.endswith('section-4')
    assert saved(page)['sections']['contact']['name'] == 'Rajesh Sharma'
    assert page.errors == []


def test_answers_can_be_spoken(phone):
    page, onward = phone, phone.locator('#m-primary-action')
    page.add_init_script(STAND_INS)
    page.goto('about:blank')
    page.goto(page.address)
    onward.click()
    mic = lambda field: page.locator(f'.m-voice:has([id="{field}"]) .m-mic')
    assert page.locator('#step-content :is(textarea, input:not([type=time])):visible').count() == page.locator('.m-mic:visible').count()
    mic('personal.0.name').click()
    assert mic('personal.0.name').get_attribute('aria-pressed') == 'true'
    assert 'Google' in page.locator('.m-voice-note').inner_text()
    assert page.evaluate("hear('प्रिया शर्मा।')") == 'hi-IN'
    assert page.locator('[id="personal.0.name"]').input_value() == 'प्रिया शर्मा'
    assert page.locator('.m-voice-note').count() == 0
    mic('contact.0.phone').click()
    page.evaluate("hear('98765 43210')")
    page.locator('[id="personal.0.city"]').click()
    mic('m-pick-query').click()
    page.evaluate("hear('जयपुर')")
    page.locator('.m-options button', has_text='जयपुर').first.click()
    page.wait_for_function('!document.querySelector("#m-sheet").open')
    mic('personal.0.name').click()
    page.evaluate("failToHear('not-allowed')")
    assert 'माइक बंद है' in page.locator('.m-voice-note').inner_text()
    mic('personal.0.age').click()
    onward.click()  # Moving on stops listening.
    assert page.evaluate('window.aborted') is True
    s = saved(page)['sections']
    assert (s['personal']['name'], s['contact']['phone'], s['personal']['city']) == ('प्रिया शर्मा', '9876543210', 'जयपुर, राजस्थान')
    assert page.errors == []


def test_boxes_have_no_microphone_where_speech_is_missing(phone):
    page = phone
    page.add_init_script('delete window.SpeechRecognition; delete window.webkitSpeechRecognition;')
    page.goto('about:blank')
    page.goto(page.address)
    page.locator('#m-primary-action').click()
    assert page.locator('[id="personal.0.name"]').is_visible() and page.locator('.m-mic').count() == 0

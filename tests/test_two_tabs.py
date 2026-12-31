"""Two open tabs share one saved draft and must never replace each other's work unnoticed."""
import os
import threading

import pytest
from werkzeug.serving import make_server

from test_choices import saved


@pytest.fixture(params=['phone', 'computer'])
def tabs(app, request):
    if os.getenv('RUN_EXPORT_TESTS') != '1':
        pytest.skip('Set RUN_EXPORT_TESTS=1 for browser tests')
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        small = request.param == 'phone'
        context = browser.new_context(viewport={'width': 390, 'height': 844} if small else {'width': 1440, 'height': 900},
                                      is_mobile=small, has_touch=small, accept_downloads=True)
        context.set_default_timeout(6000)
        errors = []

        def open_tab():
            page = context.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/create?lang=en')
            page.wait_for_selector('#step-content h1')
            page.wait_for_timeout(300)
            return page
        yield open_tab
        assert errors == []
        browser.close()
    server.shutdown()


def write(page, name, field='personal.0.name'):
    if page.locator(f'[id="{field}"]:visible').count() == 0:
        page.evaluate("location.hash='section-3'")
    page.locator(f'[id="{field}"]:visible').fill(name)
    page.wait_for_timeout(400)


def look_at(page):
    """Playwright keeps every tab visible, so announce the return ourselves."""
    page.bring_to_front()
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_timeout(500)


def name(page):
    return saved(page)['sections']['personal'].get('name')


def two_people(tabs):
    first = tabs()
    write(first, 'First Person')
    second = tabs()
    write(second, 'Second Person')
    assert name(second) == 'Second Person'
    return first, second


def test_older_tab_asks_instead_of_overwriting(tabs):
    first, second = two_people(tabs)
    write(first, '31', 'personal.0.age')
    question = first.locator('#info-dialog')
    assert 'First Person' in question.inner_text() and 'Second Person' in question.inner_text()
    assert name(second) == 'Second Person'
    first.locator('#tabs-other').click()
    first.wait_for_timeout(900)
    assert not question.is_visible()
    assert 'Second Person' in first.locator('body').inner_text()
    assert name(first) == 'Second Person'
    write(first, 'Second Person Edited')
    assert not question.is_visible() and name(first) == 'Second Person Edited'


def test_keeping_this_one_makes_the_other_tab_ask(tabs):
    first, second = two_people(tabs)
    look_at(first)
    with first.expect_download() as copy:
        first.locator('#tabs-copy').click()
    assert copy.value.suggested_filename.endswith('.json')
    first.locator('#tabs-keep').click()
    first.wait_for_timeout(600)
    assert name(first) == 'First Person'
    write(first, 'First Again')
    assert name(first) == 'First Again'
    write(second, 'Second Again')
    assert second.locator('#tabs-keep').is_visible() and name(second) == 'First Again'


def test_closing_the_question_never_overwrites(tabs):
    first, second = two_people(tabs)
    look_at(first)
    first.locator('#info-dialog .dialog-close').click()
    first.wait_for_timeout(700)
    write(first, 'First Typed More')
    assert first.locator('#tabs-keep').is_visible() and name(first) == 'Second Person'


def test_leaving_an_old_tab_does_not_save_it(tabs):
    first, second = two_people(tabs)
    first.evaluate("""Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
      document.dispatchEvent(new Event('visibilitychange'));""")
    first.wait_for_timeout(400)
    assert name(second) == 'Second Person' and not first.locator('#info-dialog').is_visible()


def test_a_deleted_draft_stays_deleted(tabs):
    first, second = two_people(tabs)
    look_at(first)
    first.locator('#tabs-other').click()
    first.wait_for_timeout(900)
    second.evaluate("document.getElementById('clear-button').click()")
    second.locator('#confirm-action').click()
    second.wait_for_timeout(600)
    look_at(first)
    assert 'Second Person' not in first.locator('body').inner_text()


def test_deleting_from_an_old_tab_asks_first(tabs):
    first, second = two_people(tabs)
    first.evaluate("document.getElementById('clear-button').click()")
    first.locator('#confirm-action').click()
    first.wait_for_timeout(700)
    assert first.locator('#tabs-keep').is_visible() and name(first) == 'Second Person'


def test_a_reader_or_an_empty_tab_never_causes_a_question(tabs):
    empty, first = tabs(), tabs()
    write(first, 'First Person')
    look_at(empty)
    assert 'First Person' in empty.locator('body').inner_text()  # Offered, not overwritten.
    third = tabs()
    third.evaluate("location.hash='section-5'")
    third.wait_for_timeout(400)
    write(first, 'First Person Two')
    assert name(first) == 'First Person Two'
    assert not first.locator('#info-dialog').is_visible()

"""Making a file takes a while on a phone: one popup must hold attention until it ends."""
import os
import threading

import pytest
from werkzeug.serving import make_server

pytestmark = pytest.mark.skipif(os.getenv('RUN_EXPORT_TESTS') != '1', reason='Real Chromium')
PDF = dict(status=200, headers={'Content-Type': 'application/pdf'}, body=b'%PDF-1.4 test')


@pytest.fixture(params=['phone', 'desktop'])
def ready(app, request):
    """The review page, one tap away from downloading; `replies` answers each request."""
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    phone = request.param == 'phone'
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        size = {'width': 360, 'height': 740} if phone else {'width': 1280, 'height': 800}
        page = browser.new_page(viewport=size, is_mobile=phone, has_touch=phone, accept_downloads=True)
        page.set_default_timeout(6000)
        page.phone, page.errors, page.waiting = phone, [], []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.route('**/api/export/**', lambda route: page.waiting.append(route))
        page.clock.install()
        page.goto(f'http://127.0.0.1:{server.server_port}/create?lang=hi')
        page.evaluate("location.hash='section-3'")
        page.locator('[id="personal.0.name"]').fill('Priya Sharma')
        page.evaluate("location.hash='section-10'")
        if phone:
            page.locator('#m-primary-action').click()
            page.locator('#m-export-consent').check()
            page.locator('[data-format="pdf"]').first.click()
        else:
            page.locator('#export-consent').check()
            page.locator('[data-export="pdf"]').first.click()
        page.popup = page.locator('#export-dialog')
        page.popup.wait_for()
        yield page
        assert page.errors == []
        browser.close()
    server.shutdown()


def reply(page, **answer):
    for _ in range(60):
        if page.waiting:
            return page.waiting.pop().fulfill(**answer)
        page.wait_for_timeout(50)
    raise AssertionError('No download was requested')


def closed(page):
    page.popup.wait_for(state='hidden')


def test_popup_covers_the_page_until_the_file_is_ready(ready):
    page, popup = ready, ready.popup
    assert 'PDF बन रहा है' in popup.inner_text() and '10 से 20 सेकंड' in popup.inner_text()
    page.mouse.click(5, 5)  # A stray tap outside must not lose the file.
    assert popup.is_visible()
    assert page.evaluate("document.elementFromPoint(5, 5).closest('#export-dialog') !== null || document.elementFromPoint(5, 5) === document.documentElement")
    page.clock.run_for(21000)
    assert 'काम जारी है' in popup.inner_text()
    with page.expect_download() as download:
        reply(page, **PDF)
    assert download.value.suggested_filename == 'parichay-Priya-Sharma-biodata.pdf'
    page.locator('#export-dialog[data-state="done"]').wait_for()
    assert 'फ़ाइल तैयार है' in popup.inner_text()
    page.clock.run_for(1500)
    closed(page)
    assert page.locator('#share-file').is_visible() and page.url.endswith('#section-10')
    if page.phone:
        page.locator('#step-content h1:focus').wait_for()
        assert page.evaluate("history.state.mobileDialog === undefined")


def test_failure_explains_itself_and_can_be_retried(ready):
    page, popup = ready, ready.popup
    reply(page, status=503, json={'error': 'Exports are busy right now.', 'code': 'busy'})
    page.locator('[data-export-action="retry"]').wait_for()
    assert 'अभी कई लोग' in popup.inner_text() and 'busy' not in popup.inner_text()
    page.locator('[data-export-action="retry"]').click()
    page.locator('#export-dialog[data-state="working"]').wait_for()
    for _ in range(60):
        if page.waiting:
            break
        page.wait_for_timeout(50)
    page.waiting.pop().abort()
    page.locator('#export-dialog[data-state="failed"]').wait_for()
    assert 'कनेक्शन जाँचें' in popup.inner_text()
    page.locator('[data-export-action="retry"]').click()
    with page.expect_download():
        reply(page, **PDF)
    page.clock.run_for(1500)
    closed(page)
    assert page.locator('#share-file').is_visible()


def test_cancel_and_back_return_to_review(ready):
    page = ready
    if page.phone:
        page.go_back()
    else:
        page.keyboard.press('Escape')
    closed(page)
    page.locator('#toast', has_text='जानकारी सुरक्षित है').wait_for()
    assert page.url.endswith('#section-10') and not page.locator('#share-file').is_visible()
    # Nothing is stuck: the same button starts a fresh download, which Cancel also ends.
    page.waiting.clear()
    if page.phone:
        page.locator('#m-primary-action').click()
        page.locator('[data-format="pdf"]').first.click()
    else:
        page.locator('[data-export="pdf"]').first.click()
    page.locator('#export-dialog [data-export-action="close"]').click()
    closed(page)
    if page.phone:
        page.wait_for_timeout(200)
        assert page.evaluate("history.state.mobileDialog === undefined")
    assert page.url.endswith('#section-10')

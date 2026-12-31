"""Choosing a design stays quick: small requests, kept artwork, nothing left unpainted."""
import os
import threading

import pytest
from werkzeug.serving import make_server

from app.models.catalog import AVAILABLE_TEMPLATES
from app.services.page_documents import artwork_url

PHOTO = '''() => { const c = document.createElement('canvas'); c.width = 600; c.height = 750;
    const x = c.getContext('2d'); x.fillStyle = '#285078'; x.fillRect(0, 0, 600, 750); return c.toDataURL('image/jpeg', .9); }'''


def test_page_artwork_is_kept_only_at_its_dated_address(app, client):
    with app.test_request_context():
        address = artwork_url(AVAILABLE_TEMPLATES[0]['id'])
    assert 'immutable' in client.get(address).headers['Cache-Control']
    assert client.get(address.split('?')[0]).headers['Cache-Control'] == 'no-cache'
    assert address in client.get('/create').get_data(as_text=True).replace('\\u0026', '&')


@pytest.fixture(params=[(390, 844), (1440, 900)], ids=['phone', 'computer'])
def page(app, request):
    if os.getenv('RUN_EXPORT_TESTS') != '1':
        pytest.skip('Set RUN_EXPORT_TESTS=1 for browser tests')
    from playwright.sync_api import sync_playwright
    server = make_server('127.0.0.1', 0, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=app.config['CHROMIUM_EXECUTABLE'])
        width, height = request.param
        phone = width < 600
        page = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=phone, has_touch=phone).new_page()
        page.set_default_timeout(8000)
        page.phone, page.errors, page.asked = phone, [], []
        page.on('pageerror', lambda e: page.errors.append(str(e)))
        page.on('request', lambda r: page.asked.append(r))
        page.goto(f'http://127.0.0.1:{server.server_port}/create')
        page.locator('[data-for=daughter]' if phone else '[data-for-whom=daughter]').click()
        page.evaluate("location.hash='section-3'")
        page.locator('[id="personal.0.name"]').fill('Test Name')
        yield page
        browser.close()
    server.shutdown()


def designs(page):
    page.locator('.design-card').first.wait_for()
    if page.locator('#all-designs').count():
        page.locator('#all-designs').click()
    page.wait_for_function("document.querySelectorAll('[data-thumbnail]').length > 60")
    page.wait_for_function("![...document.querySelectorAll('[data-thumbnail]')].some(c => c.dataset.state === 'loading')")


def test_only_nearby_designs_download(page):
    page.evaluate("location.hash='section-9'")
    designs(page)
    page.wait_for_load_state('networkidle')
    pictures = {r.url for r in page.asked if 'design-gallery' in r.url}
    assert 0 < len(pictures) < 40 and not page.errors


def test_designs_show_after_going_back(page):
    page.evaluate("location.hash='section-9'")
    designs(page)
    page.locator('#m-primary-action' if page.phone else '.step-link[data-step="10"]').click()
    page.wait_for_function("location.hash === '#section-10'")
    page.go_back()
    page.wait_for_function("location.hash === '#section-9'")
    designs(page)
    assert not page.errors


def test_preview_shows_the_photo_without_sending_it(page):
    page.evaluate("location.hash='section-8'")
    page.locator('#photo-input').set_input_files({'name': 'me.jpg', 'mimeType': 'image/jpeg', 'buffer': __import__('base64').b64decode(page.evaluate(PHOTO).split(',')[1])})
    page.locator('#apply-crop').click()
    page.evaluate("location.hash='section-9'")
    designs(page)
    page.asked.clear()
    page.locator('[data-template]:visible').nth(1).click()
    frame = page.locator('.design-card.selected .thumbnail-live iframe')
    frame.wait_for()
    image = frame.content_frame.locator('.r-portrait img')
    image.wait_for()
    assert image.evaluate('i => i.naturalWidth') > 100
    sent = [r for r in page.asked if r.url.endswith('/api/preview/html')]
    assert sent and all(len(r.post_data) < 9000 for r in sent) and not page.errors

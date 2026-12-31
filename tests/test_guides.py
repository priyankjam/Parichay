import json
import re
from html import unescape
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest

from app.content import GUIDES
from app.models.catalog import AVAILABLE_TEMPLATES

PATHS = [f'/{slug}{query}' for slug in GUIDES for query in ('', '?lang=hi')]
DESIGNS = {d['id'] for d in AVAILABLE_TEMPLATES}
STATIC = Path(__file__).resolve().parents[1] / 'app/static'


def html(client, path):
    result = client.get(path)
    assert result.status_code == 200, path
    return result.get_data(as_text=True)


def one(pattern, text):
    found = re.findall(pattern, text, re.S)
    assert len(found) == 1, (pattern, len(found))
    return unescape(found[0])


@pytest.mark.parametrize('path', ['/', '/?lang=hi', *PATHS])
def test_every_link_and_picture_exists(client, path):
    text = html(client, path)
    for address in map(unescape, re.findall(r'(?:href|src)="(/[^"]*)"', text)):
        parts = urlsplit(address)
        if parts.path.startswith('/static/'):
            assert (STATIC / parts.path.removeprefix('/static/')).is_file(), address
        else:
            assert client.get(address).status_code == 200, address
        design = parse_qs(parts.query).get('design')
        assert design is None or design[0] in DESIGNS, address


def test_titles_descriptions_and_headings_are_all_different(client):
    pages = [html(client, path) for path in ['/', '/?lang=hi', *PATHS]]
    for pattern in (r'<title>(.*?)</title>', r'<meta name="description" content="(.*?)">', r'<h1[^>]*>(.*?)</h1>'):
        found = [one(pattern, page) for page in pages]
        assert len(set(found)) == len(found)
    assert all(len(one(r'<title>(.*?)</title>', page)) <= 70 for page in pages)


@pytest.mark.parametrize('path', PATHS)
def test_page_keeps_one_language_and_has_no_leftover_marks(client, path):
    text = html(client, path)
    hindi = path.endswith('lang=hi')
    assert f'<html lang="{"hi" if hindi else "en"}">' in text
    assert bool(re.search('[\u0900-\u097f]', one(r'<h1[^>]*>(.*?)</h1>', text))) is hindi
    body = re.sub(r'<[^>]+>', ' ', text.split('<main', 1)[1].split('</main>')[0])
    assert not re.search(r'\]\(|^\s*[!|>#]\w', body, re.M)
    for address in re.findall(r'href="(/[a-z][^"]*)"', text.split('<main', 1)[1].split('</main>')[0]):
        if not address.startswith('/static/'):
            assert ('lang=hi' in address) is hindi, address


def test_gallery_shows_every_design(client):
    for path in ('/biodata-designs', '/biodata-designs?lang=hi'):
        assert set(re.findall(r'design=([\w-]+)', html(client, path))) == DESIGNS


@pytest.mark.parametrize('path', ['/', '/?lang=hi', *PATHS])
def test_search_data_is_valid(client, path):
    data = json.loads(one(r'<script type="application/ld\+json">(.*?)</script>', html(client, path)))
    assert data['@context'] == 'https://schema.org'


@pytest.mark.parametrize('path', ['/', '/create', '/privacy', '/marriage-biodata-samples'])
def test_shared_links_have_a_preview(app, client, path):
    app.config['SESSION_COOKIE_SECURE'] = True
    text = html(client, path)
    assert 'property="og:title"' in text
    assert one(r'property="og:image" content="(.*?)"', text) in [f'https://localhost/static/artwork/guides/share-{language}-1.jpg' for language in ('en', 'hi')]


def test_sample_pictures_may_be_listed_but_other_files_may_not(client):
    for path in ('/static/artwork/guides/share-en-1.jpg', '/static/artwork/guides/share-hi-1.jpg', '/static/artwork/design-gallery-v2/male-en-figma-blossom.webp'):
        result = client.get(path)
        assert result.status_code == 200 and 'X-Robots-Tag' not in result.headers
    for path in ('/static/artwork/guides/none.webp', '/static/js/editor.js', '/not-a-guide'):
        assert client.get(path).headers['X-Robots-Tag'] == 'noindex, nofollow'


@pytest.mark.parametrize('path', ['/', '/?lang=hi', '/create', '/privacy', '/privacy?lang=hi', '/missing', *PATHS])
def test_only_the_new_name_is_shown(client, path):
    text = client.get(path).get_data(as_text=True)
    assert 'parichay' not in text.lower()
    assert 'Biodata Mitra' in text
    title = one(r'<title>(.*?)</title>', text)
    assert 'Biodata Mitra' in title or 'बायोडाटा मित्र' in title


def test_drafts_saved_under_the_old_name_still_open():
    assert "indexedDB.open('parichay-local')" in (STATIC / 'js/storage.js').read_text()

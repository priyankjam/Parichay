import re
from xml.etree import ElementTree

import pytest

from app.content import GUIDES

PUBLIC = ['/', *(f'/{slug}' for slug in GUIDES), '/about', '/privacy']


@pytest.mark.parametrize('path', [path + query for path in PUBLIC for query in ('', '?lang=hi')])
def test_public_pages_can_be_listed(client, path):
    result = client.get(path)
    assert result.status_code == 200
    assert 'X-Robots-Tag' not in result.headers


@pytest.mark.parametrize('path', ['/create', '/create?lang=hi', '/health', '/missing', '/api/export/pdf',
                                  '/static/artwork/demo-portrait.jpg'])
def test_everything_else_stays_out_of_search(client, path):
    assert client.get(path).headers['X-Robots-Tag'] == 'noindex, nofollow'


@pytest.mark.parametrize('path', PUBLIC)
def test_one_canonical_address_per_language(app, client, path):
    app.config['SESSION_COOKIE_SECURE'] = True
    english = client.get(path + '?lang=en&utm_source=x').get_data(as_text=True)
    hindi = client.get(path + '?lang=hi').get_data(as_text=True)
    assert f'<link rel="canonical" href="https://localhost{path}">' in english
    assert f'<link rel="canonical" href="https://localhost{path}?lang=hi">' in hindi
    assert 'hreflang="hi"' in english and 'hreflang="en"' in hindi


def test_sitemap_lists_only_the_listable_canonical_pages(app, client):
    app.config['SESSION_COOKIE_SECURE'] = True
    result = client.get('/sitemap.xml')
    assert result.status_code == 200
    assert result.mimetype == 'application/xml'
    locations = [node.text for node in ElementTree.fromstring(result.data).iter(
        '{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
    assert locations == [f'https://localhost{path}{query}' for path in PUBLIC for query in ('', '?lang=hi')]
    for location in locations:
        page = client.get(location.removeprefix('https://localhost'))
        assert 'X-Robots-Tag' not in page.headers
        assert f'<link rel="canonical" href="{location}">' in page.get_data(as_text=True)


def test_robots_file_points_to_the_sitemap_without_blocking_pages(app, client):
    app.config['SESSION_COOKIE_SECURE'] = True
    result = client.get('/robots.txt')
    assert result.mimetype == 'text/plain'
    assert result.get_data(as_text=True) == 'User-agent: *\nDisallow:\n\nSitemap: https://localhost/sitemap.xml\n'


def test_search_engines_can_read_the_site_icon(client):
    icons = re.findall(r'<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"', client.get('/').text)
    assert icons[0] == '/favicon.ico' and len(icons) == 5
    for path in icons:
        result = client.get(path)
        assert result.status_code == 200 and result.content_type.startswith('image/') and 'X-Robots-Tag' not in result.headers, path

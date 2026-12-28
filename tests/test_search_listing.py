import pytest


@pytest.mark.parametrize('path', ['/', '/?lang=hi', '/privacy', '/privacy?lang=hi'])
def test_public_pages_can_be_listed(client, path):
    result = client.get(path)
    assert result.status_code == 200
    assert 'X-Robots-Tag' not in result.headers


@pytest.mark.parametrize('path', ['/create', '/create?lang=hi', '/health', '/missing', '/api/export/pdf',
                                  '/static/artwork/demo-portrait.jpg'])
def test_everything_else_stays_out_of_search(client, path):
    assert client.get(path).headers['X-Robots-Tag'] == 'noindex, nofollow'


@pytest.mark.parametrize('path', ['/', '/privacy'])
def test_one_canonical_address_per_language(app, client, path):
    app.config['SESSION_COOKIE_SECURE'] = True
    english = client.get(path + '?lang=en&utm_source=x').get_data(as_text=True)
    hindi = client.get(path + '?lang=hi').get_data(as_text=True)
    assert f'<link rel="canonical" href="https://localhost{path}">' in english
    assert f'<link rel="canonical" href="https://localhost{path}?lang=hi">' in hindi
    assert 'hreflang="hi"' in english and 'hreflang="en"' in hindi

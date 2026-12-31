import io
import re

import pytest
from PIL import Image


def preview(page):
    return dict(re.findall(r'<meta property="og:([a-z:]+)" content="(.*?)">', page))


@pytest.mark.parametrize('path', ['/', '/create', '/about', '/privacy', '/marriage-biodata-samples'])
def test_each_language_shares_its_own_picture(client, path):
    for query, language in (('', 'en'), ('?lang=hi', 'hi')):
        shared = preview(client.get(path + query).get_data(as_text=True))
        assert shared['image'].endswith(f'/share-{language}-1.jpg')
        picture = client.get(shared['image'].split('localhost', 1)[1])
        assert 'X-Robots-Tag' not in picture.headers and len(picture.data) < 300_000
        assert Image.open(io.BytesIO(picture.data)).size == (1200, 630)


def test_home_page_shares_shorter_words_than_it_gives_search(client):
    page = client.get('/').get_data(as_text=True)
    shared = preview(page)
    assert shared['title'] == 'Biodata Mitra: free marriage biodata maker'
    assert len(shared['description']) < 80
    assert '<title>Free Marriage Biodata Maker in English &amp; Hindi | Biodata Mitra</title>' in page
    assert 'बायोडाटा मित्र' in preview(client.get('/?lang=hi').get_data(as_text=True))['title']
    assert 'About' in preview(client.get('/about').get_data(as_text=True))['title']

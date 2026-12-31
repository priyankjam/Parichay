import json
import re

import pytest


def facts(page):
    return json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))


@pytest.mark.parametrize('query,opening', [('', 'is a free website for making a marriage biodata'), ('?lang=hi', 'मुफ़्त वेबसाइट है')])
def test_about_page_says_what_the_site_is(app, client, query, opening):
    app.config['PRIVACY_CONTACT_EMAIL'] = 'hello@example.com'
    page = client.get('/about' + query).get_data(as_text=True)
    assert opening in page and page.count('<h1') == 1
    assert 'mailto:hello@example.com' in page
    assert facts(page)['mainEntity']['name'] == 'Biodata Mitra'


def test_about_page_says_who_makes_it(client):
    for query, place in (('', 'team of enthusiastic designers in Bengaluru'), ('?lang=hi', 'बेंगलुरु')):
        page = client.get('/about' + query).get_data(as_text=True)
        assert place in page
        assert page.index('id="why"') < page.index('id="maker"')


def test_home_page_names_the_site_and_links_to_about(client):
    for query, sentence, question in (('', 'Biodata Mitra is a free marriage biodata maker.', 'What is Biodata Mitra?'),
                                      ('?lang=hi', 'बायोडाटा मित्र एक मुफ़्त वैवाहिक बायोडाटा मेकर है।', 'बायोडाटा मित्र क्या है?')):
        page = client.get('/' + query).get_data(as_text=True)
        assert sentence in page and question in page
        assert f'href="/about{query}"' in page
    kinds = {item['@type']: item for item in facts(client.get('/').get_data(as_text=True))['@graph']}
    assert kinds['WebSite']['publisher']['@id'] == kinds['Organization']['@id']

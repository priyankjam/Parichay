def test_privacy_page_in_both_languages_and_linked_from_landing(app, client):
    app.config['PRIVACY_CONTACT_EMAIL'] = 'privacy@example.com'
    english = client.get('/privacy').get_data(as_text=True)
    hindi = client.get('/privacy?lang=hi').get_data(as_text=True)
    assert '<html lang="en">' in english and 'Privacy policy' in english
    assert '<html lang="hi">' in hindi and 'निजता नीति' in hindi
    assert 'mailto:privacy@example.com' in english and 'mailto:privacy@example.com' in hindi
    assert 'href="/privacy?lang=en"' in client.get('/').get_data(as_text=True)
    assert 'href="/privacy?lang=hi"' in client.get('/?lang=hi').get_data(as_text=True)


def test_missing_privacy_contact_is_visibly_marked(app, client):
    app.config['PRIVACY_CONTACT_EMAIL'] = ''
    page = client.get('/privacy').get_data(as_text=True)
    assert 'contact email to be added' in page and 'mailto:' not in page


def test_policy_claim_that_only_the_editor_sets_a_cookie(client):
    assert 'Set-Cookie' not in client.get('/privacy').headers
    assert 'Set-Cookie' not in client.get('/').headers
    assert client.get('/create').headers['Set-Cookie'].startswith('session=')

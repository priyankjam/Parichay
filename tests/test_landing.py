import pytest

from app.models.catalog import AVAILABLE_TEMPLATES


@pytest.mark.parametrize('path,title,claim,designs', [
    ('/', '<title>Free Marriage Biodata Maker', 'No watermark', 'Explore all {} designs'),
    ('/?lang=hi', '<title>मुफ़्त वैवाहिक बायोडाटा मेकर', 'वॉटरमार्क नहीं', 'सभी {} डिज़ाइन देखें'),
])
def test_landing_leads_with_free_and_the_real_design_count(client, path, title, claim, designs):
    page = client.get(path).get_data(as_text=True)
    assert title in page
    assert claim in page
    assert designs.format(len(AVAILABLE_TEMPLATES)) in page
    assert page.count('<meta name="google-site-verification"') == 1

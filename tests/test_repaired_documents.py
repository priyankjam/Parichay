import pytest
from app.models.repair import REGISTRY
from app.models.catalog import TEMPLATES,demo_profile
from app.models.profile import Profile
from app.services.rendering import build_document_html


def test_all_saved_template_ids_have_explicit_compositions():
    assert set(REGISTRY)<={t['id'] for t in TEMPLATES}
    assert len(REGISTRY)==49
    assert len({(x['layout'],x['header'],x['style']) for x in REGISTRY.values()})==49


def test_every_design_is_offered_once_and_opens():
    from app.models.catalog import AVAILABLE_TEMPLATES
    offered={d['id'] for d in AVAILABLE_TEMPLATES}
    assert len(offered)==len(AVAILABLE_TEMPLATES)==100
    assert len({d['name'] for d in TEMPLATES})==len({d['hi'] for d in TEMPLATES})==100
    assert [d['number'] for d in TEMPLATES]==list(range(1,101))
    assert demo_profile()['template'] in offered
    for id in {t['id'] for t in TEMPLATES}:
        raw=demo_profile();raw['template']=id
        assert Profile.parse(raw).data['template']==id


def test_print_treatment_requires_deliberate_supported_selection(client,monkeypatch):
    captured=[]
    def capture(doc,kind):
        captured.append(doc)
        return b'%PDF-test','application/pdf','pdf'
    monkeypatch.setattr('app.routes.exports.export_document',capture)
    p=demo_profile();p['template']='figma-ganesha-maroon'
    assert client.post('/api/export/pdf?paper=light',json=p).status_code==200
    assert captured[-1]['print_treatment']=='light'
    assert client.post('/api/export/pdf',json=p).status_code==200
    assert captured[-1]['print_treatment']=='original'
    p['template']='editorial'
    assert client.post('/api/export/pdf?paper=light',json=p).status_code==422


def test_invocation_in_the_artwork_is_also_readable_text(app):
    with app.app_context():
        for id in ['figma-ganesha-ivory','figma-ganesha-rose','figma-ganesha-maroon','figma-ganesha-festive']:
            p=demo_profile();p['template']=id
            html=build_document_html(Profile.parse(p).document())
            # It is drawn in the artwork once, so it must not be printed twice.
            assert html.count('alt="श्री गणेशाय नमः"') == 1 and 'r-devotion' not in html



def test_monogram_shows_the_first_letter_of_the_name():
    from app.services.page_documents import initial
    assert [initial(n) for n in ('Dr. Lakshmi Iyer', 'asha', 'नेहा वर्मा', 'श्रीमती क्षमा', 'आरव', 'अंजलि', 'Mrinal', 'श्रीकांत', '')] == ['L', 'A', 'ने', 'क्ष', 'आ', 'अं', 'M', 'श्री', '']


def test_name_starts_below_the_artwork_when_there_is_no_photo(app):
    from app.services.page_documents import build_page_html
    raw = demo_profile()
    raw.update(template='mitra-jamun', photos=[])
    with app.test_request_context():
        assert '--top:104pt' in build_page_html(Profile.parse(raw).document()).replace(' ', '')


def test_last_sections_keep_clear_of_the_corner_artwork(app):
    from app.services.page_documents import build_page_html
    raw = demo_profile()
    for template, room in (('mitra-palash', '335pt'), ('mitra-gulab', 'none')):
        raw['template'] = template
        with app.test_request_context():
            assert f'--foot-room:{room};' in build_page_html(Profile.parse(raw).document())

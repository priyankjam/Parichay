from functools import lru_cache
from pathlib import Path

from flask import Blueprint, Response, abort, current_app, render_template, jsonify, request, url_for
from markupsafe import Markup
from app.models.catalog import SECTIONS, TEMPLATES, AVAILABLE_TEMPLATES, empty_profile, demo_profile
from app.content import GUIDES, load
from app.content import people
from app.services.page_documents import artwork_url

bp = Blueprint('editor', __name__)

# One design for each tradition on the home page, all shown the same way.
TRADITIONS = [('craft-ambedkarite-blue', 'Ambedkarite', 'अंबेडकरवादी'), ('craft-dhamma-lotus', 'Buddhist', 'बौद्ध'),
              ('craft-cathedral-cross', 'Christian', 'ईसाई'), ('craft-braj-krishna', 'Hindu', 'हिंदू'),
              ('craft-jain-ahimsa', 'Jain', 'जैन'), ('craft-nikah-nocturne', 'Muslim', 'मुस्लिम'),
              ('craft-phulkari-ik-onkar', 'Sikh', 'सिख'), ('craft-southern-kolam', 'Regional art', 'क्षेत्रीय कला')]


@bp.app_template_global()
@lru_cache
def page_styles(*names):
    """Style files placed inside the page itself, so it can be drawn without waiting for each one."""
    folder = Path(current_app.static_folder, 'css')
    css = '\n'.join((folder / f'{name}.css').read_text() for name in names)
    # The site's first name survives only inside font names; it must not appear in the page.
    return Markup(css.replace('../fonts/', '/static/fonts/').replace('Parichay ', 'Mitra '))


@bp.get('/')
def index():
    language = request.args.get('lang', 'en')
    if language not in ('en', 'hi'):
        language = 'en'
    return render_template('landing.html', language=language, guides=menu(language),
                           design_count=len(AVAILABLE_TEMPLATES), traditions=TRADITIONS)


def menu(language):
    return [load(slug, language) for slug in GUIDES]


@bp.get('/<slug>')
def guide(slug):
    if slug not in GUIDES:
        abort(404)
    language = 'hi' if request.args.get('lang') == 'hi' else 'en'
    return render_template('guide.html', language=language, page=load(slug, language), guides=menu(language),
                           designs={d['id']: d for d in AVAILABLE_TEMPLATES}, people=people)


@bp.get('/favicon.ico')
def favicon():
    """Search engines and older browsers look here first."""
    return current_app.send_static_file('brand/favicon.ico')


@bp.app_template_global()
def organization(home):
    """Who runs the site, in the form search engines read."""
    details = {'@type': 'Organization', '@id': home + '#organization', 'name': 'Biodata Mitra',
               'alternateName': 'बायोडाटा मित्र', 'url': home,
               'logo': home + 'static/brand/favicon-192.png',
               'description': 'Biodata Mitra is a free marriage biodata maker in English and Hindi.'}
    if current_app.config['PRIVACY_CONTACT_EMAIL']:
        details['email'] = current_app.config['PRIVACY_CONTACT_EMAIL']
    return details


@bp.get('/about')
def about():
    language = 'hi' if request.args.get('lang') == 'hi' else 'en'
    return render_template('about.html', language=language, design_count=len(AVAILABLE_TEMPLATES),
                           contact_email=current_app.config['PRIVACY_CONTACT_EMAIL'])


@bp.get('/privacy')
def privacy():
    language = 'hi' if request.args.get('lang') == 'hi' else 'en'
    return render_template('privacy.html', language=language,
                           contact_email=current_app.config['PRIVACY_CONTACT_EMAIL'])


@bp.get('/sitemap.xml')
def sitemap():
    scheme = 'https' if current_app.config['SESSION_COOKIE_SECURE'] else 'http'
    places = [('editor.index', {}), *(('editor.guide', {'slug': slug}) for slug in GUIDES), ('editor.about', {}), ('editor.privacy', {})]
    pages = [{language: url_for(endpoint, lang=None if language == 'en' else language,
                                _external=True, _scheme=scheme, **values) for language in ('en', 'hi')}
             for endpoint, values in places]
    return Response(render_template('sitemap.xml', pages=pages), mimetype='application/xml')


@bp.get('/robots.txt')
def robots():
    # Nothing is blocked here: a crawler must be able to open a page to see its noindex header.
    scheme = 'https' if current_app.config['SESSION_COOKIE_SECURE'] else 'http'
    address = url_for('editor.sitemap', _external=True, _scheme=scheme)
    return Response(f'User-agent: *\nDisallow:\n\nSitemap: {address}\n', mimetype='text/plain')


def needs_photo(design):
    """Headers built around a portrait look unfinished without one."""
    return design['page'].get('layout') in ('portrait', 'panel', 'row', 'lead')


def is_tight(design):
    """Designs with little room for answers, kept out of the first suggestions for long biodatas."""
    top, right, bottom, left = design['page']['safe']
    return (842 - top - bottom) * (595 - left - right) < 300000


@bp.get('/create')
def create():
    keys = ('id', 'number', 'name', 'hi', 'group', 'color', 'retired', 'thumbnail',
            'base_template_id', 'variant_sacred_art', 'variant_salutation')
    designs = [{k: d[k] for k in keys if k in d} | {'art': artwork_url(d['id']), 'needsPhoto': needs_photo(d), 'tight': is_tight(d)} for d in TEMPLATES]
    return render_template('editor.html', config_data=dict(startBlank=current_app.config['START_BLANK'], sections=SECTIONS, templates=designs,
                           empty=empty_profile(), demo=demo_profile(), demoHindi=demo_profile(language='hi'), demoPhoto=url_for('static', filename='artwork/demo-portrait.jpg'),
                           demoPhotos={'male': url_for('static', filename='artwork/demo-portrait.jpg'),
                                       'female': url_for('static', filename='artwork/demo-portrait-female.jpg')}))


@bp.get('/health')
def health():
    return jsonify(status='ok')

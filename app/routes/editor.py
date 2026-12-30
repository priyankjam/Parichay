from flask import Blueprint, Response, current_app, render_template, jsonify, request, url_for
from app.models.catalog import SECTIONS, TEMPLATES, AVAILABLE_TEMPLATES, empty_profile, demo_profile

bp = Blueprint('editor', __name__)


@bp.get('/')
def index():
    language = request.args.get('lang', 'en')
    if language not in ('en', 'hi'):
        language = 'en'
    return render_template('landing.html', language=language,
                           design_count=len(AVAILABLE_TEMPLATES))


@bp.get('/privacy')
def privacy():
    language = 'hi' if request.args.get('lang') == 'hi' else 'en'
    return render_template('privacy.html', language=language,
                           contact_email=current_app.config['PRIVACY_CONTACT_EMAIL'])


@bp.get('/sitemap.xml')
def sitemap():
    scheme = 'https' if current_app.config['SESSION_COOKIE_SECURE'] else 'http'
    pages = [{language: url_for(endpoint, lang=None if language == 'en' else language,
                                _external=True, _scheme=scheme) for language in ('en', 'hi')}
             for endpoint in ('editor.index', 'editor.privacy')]
    return Response(render_template('sitemap.xml', pages=pages), mimetype='application/xml')


@bp.get('/robots.txt')
def robots():
    # Nothing is blocked here: a crawler must be able to open a page to see its noindex header.
    scheme = 'https' if current_app.config['SESSION_COOKIE_SECURE'] else 'http'
    address = url_for('editor.sitemap', _external=True, _scheme=scheme)
    return Response(f'User-agent: *\nDisallow:\n\nSitemap: {address}\n', mimetype='text/plain')


@bp.get('/create')
def create():
    keys = ('id', 'number', 'name', 'hi', 'group', 'color', 'retired', 'thumbnail',
            'base_template_id', 'variant_sacred_art', 'variant_salutation')
    designs = [{k: d[k] for k in keys if k in d} for d in TEMPLATES]
    return render_template('editor.html', config_data=dict(startBlank=current_app.config['START_BLANK'], sections=SECTIONS, templates=designs,
                           empty=empty_profile(), demo=demo_profile(), demoPhoto=url_for('static', filename='artwork/demo-portrait.jpg'),
                           demoPhotos={'male': url_for('static', filename='artwork/demo-portrait.jpg'),
                                       'female': url_for('static', filename='artwork/demo-portrait-female.jpg')}))


@bp.get('/health')
def health():
    return jsonify(status='ok')

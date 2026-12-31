"""Sample pictures of the offered designs: gallery cards, thumbnails and home page."""
import argparse
import base64
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotenv import load_dotenv
load_dotenv(ROOT / '.env')
from app import create_app
from app.models.catalog import empty_profile
from app.models.designs import FIGMA_DESIGNS, PAGE_DESIGNS
from app.models.profile import Profile
from app.services.rendering import build_document_html
from playwright.sync_api import sync_playwright
import pypdfium2 as pdfium

HEROES = {'male': ['figma-peach-floral', 'figma-slate-classic', 'figma-ganesha-maroon'], 'female': ['figma-lavender-floral']}


def sample(gender, language):
    """Fictional people, with about as much detail as the original Figma pages."""
    p = empty_profile()
    p.update(gender=gender, language=language)
    male, s = gender == 'male', p['sections']
    pick = lambda en, hi: hi if language == 'hi' else en
    s['personal'] = dict(name=(pick('Aarav Mehta', 'आरव मेहता') if male else pick('Ananya Sharma', 'अनन्या शर्मा')),
                         height=(pick('5 ft 10 in', '5 फ़ीट 10 इंच') if male else pick('5 ft 5 in', '5 फ़ीट 5 इंच')),
                         motherTongue=(pick('Gujarati', 'गुजराती') if male else pick('Hindi', 'हिन्दी')),
                         maritalStatus=pick('Never married', 'अविवाहित'),
                         city=(pick('Bengaluru, India', 'बेंगलुरु, भारत') if male else pick('Pune, India', 'पुणे, भारत')))
    s['astrology'] = dict(birthDate='1997-06-16' if male else '1998-11-04', birthTime='09:20' if male else '06:45',
                          birthPlace=(pick('Ahmedabad, Gujarat', 'अहमदाबाद, गुजरात') if male else pick('Jaipur, Rajasthan', 'जयपुर, राजस्थान')))
    s['education'] = [dict(degree=(pick('M.Des, Interaction Design', 'एम.डेस, इंटरेक्शन डिज़ाइन') if male else pick('M.Arch, Architecture', 'एम.आर्क, वास्तुकला')))]
    s['career'] = [dict(role=(pick('Product Designer', 'प्रोडक्ट डिज़ाइनर') if male else pick('Architect', 'वास्तुकार')),
                        company=pick('Independent studio', 'स्वतंत्र स्टूडियो'))]
    s['family'] = dict(father=(pick('Rajesh Mehta · Architect', 'राजेश मेहता · वास्तुकार') if male else pick('Vikram Sharma · Professor', 'विक्रम शर्मा · प्रोफ़ेसर')),
                       mother=(pick('Neeta Mehta · Teacher', 'नीता मेहता · शिक्षिका') if male else pick('Sunita Sharma · Entrepreneur', 'सुनीता शर्मा · उद्यमी')),
                       siblings=(pick('One younger sister', 'एक छोटी बहन') if male else pick('One elder brother', 'एक बड़े भाई')))
    s['contact'] = dict(email='aarav@example.com' if male else 'ananya@example.com')
    photo = ROOT / 'app/static/artwork' / ('demo-portrait.jpg' if male else 'demo-portrait-female.jpg')
    p['photos'] = ['data:image/jpeg;base64,' + base64.b64encode(photo.read_bytes()).decode()]
    return p


def render(designs):
    out = ROOT / 'app/static/artwork/design-gallery-v2'
    out.mkdir(exist_ok=True)
    app = create_app({'TESTING': True, 'RATELIMIT_ENABLED': False})
    paginator = (ROOT / 'app/static/js/repaired-paginator.js').read_text()
    with app.app_context(), sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=app.config['CHROMIUM_EXECUTABLE'], chromium_sandbox=True)
        context = browser.new_context(java_script_enabled=False)
        context.route('**/*', lambda route: route.abort())
        page = context.new_page()
        page.emulate_media(media='print')
        for design in designs:
            for gender in ('male', 'female'):
                for language in ('en', 'hi'):
                    page.set_content(build_document_html(Profile.parse(dict(sample(gender, language), template=design)).document()), wait_until='load')
                    page.evaluate('document.fonts.ready')
                    result = page.evaluate(paginator)
                    with pdfium.PdfDocument(page.pdf(print_background=True, prefer_css_page_size=True)) as pdf:
                        picture = lambda width: pdf[0].render(scale=width / pdf[0].get_width()).to_pil().convert('RGB')
                        card = picture(360)
                        card.save(out / f'{gender}-{language}-{design}.webp', 'WEBP', quality=87, method=4)
                        if gender == 'male' and language == 'en':
                            card.save(ROOT / 'app/static/artwork/thumbnails' / f'{design}.webp', 'WEBP', quality=87, method=4)
                        if design in HEROES[gender]:
                            picture(800).save(out / f'hero-{gender}-{language}-{design}.webp', 'WEBP', quality=86, method=6)
                        if design == HEROES['male'][0] and gender == 'male':  # The first picture phones wait for.
                            picture(680).save(out / f'hero-{gender}-{language}-{design}-small.webp', 'WEBP', quality=84, method=6)
                    print(design, gender, language, result['pages'], 'page(s)', flush=True)
        browser.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='', help='comma-separated design IDs')
    only = parser.parse_args().only.split(',')
    ids = [d['id'] for d in [*FIGMA_DESIGNS, *PAGE_DESIGNS] if only == [''] or d['id'] in only]
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(render, [ids[i::4] for i in range(4)]))


if __name__ == '__main__':
    main()

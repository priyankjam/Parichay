"""Pictures of the fictional people on the guide pages."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotenv import load_dotenv
load_dotenv(ROOT / '.env')
import pypdfium2 as pdfium
from playwright.sync_api import sync_playwright
from app import create_app
from app.content.people import PICTURES, profile
from app.models.profile import Profile
from app.services.rendering import build_document_html

OUT = ROOT / 'app/static/artwork/guides'


def main():
    OUT.mkdir(exist_ok=True)
    app = create_app({'TESTING': True, 'RATELIMIT_ENABLED': False})
    paginator = (ROOT / 'app/static/js/repaired-paginator.js').read_text()
    with app.app_context(), sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=app.config['CHROMIUM_EXECUTABLE'], chromium_sandbox=True)
        context = browser.new_context(java_script_enabled=False)
        context.route('**/*', lambda route: route.abort())
        page = context.new_page()
        page.emulate_media(media='print')
        for person, designs in PICTURES.items():
            for design in designs:
                for language in ('en', 'hi'):
                    page.set_content(build_document_html(Profile.parse(dict(profile(person, language), template=design)).document()), wait_until='load')
                    page.evaluate('document.fonts.ready')
                    pages = page.evaluate(paginator)['pages']
                    with pdfium.PdfDocument(page.pdf(print_background=True, prefer_css_page_size=True)) as pdf:
                        picture = pdf[0].render(scale=600 / pdf[0].get_width()).to_pil().convert('RGB')
                    picture.save(OUT / f'{person}-{language}-{design}.webp', 'WEBP', quality=84, method=6)
                    print(person, design, language, pages, 'page(s)', flush=True)
        browser.close()


if __name__ == '__main__':
    main()

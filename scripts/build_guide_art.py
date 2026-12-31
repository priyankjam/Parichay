"""Pictures of the fictional people on the guide pages, and the link-preview picture."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from dotenv import load_dotenv
load_dotenv(ROOT / '.env')
import pypdfium2 as pdfium
from PIL import Image, ImageDraw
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
    share_picture()


def share_picture():
    # WhatsApp and Facebook show this 1200 x 630 picture beside a shared link.
    share, gallery = Image.new('RGB', (1200, 630), '#FAF7F2'), ROOT / 'app/static/artwork/design-gallery-v2'
    draw = ImageDraw.Draw(share)
    for x, y, design in ((482, 72, 'female-en-figma-lavender-floral'), (838, 72, 'male-en-figma-peach-floral')):
        card = Image.open(gallery / f'{design}.webp').convert('RGB')
        card = card.resize((336, round(card.height * 336 / card.width)), Image.LANCZOS)
        draw.rectangle((x - 1, y - 1, x + card.width, y + card.height), fill='#C9B4AB')
        share.paste(card, (x, y))
    logo = Image.open(ROOT / 'app/static/brand/logo-full.png').convert('RGBA')
    logo = logo.resize((420, round(logo.height * 420 / logo.width)), Image.LANCZOS)
    share.paste(logo, (30, (630 - logo.height) // 2), logo)
    share.save(OUT / 'share.jpg', quality=85, optimize=True)


if __name__ == '__main__':
    main()

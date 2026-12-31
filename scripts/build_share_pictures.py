"""The 1200 x 630 pictures WhatsApp and other apps show beside a shared link, one per language."""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / 'app/static'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
WORDS = {
    'en': ('Biodata Mitra', 'Make a<br>marriage<br>biodata, <em>free</em>', 'In English or हिन्दी, on your phone'),
    'hi': ('बायोडाटा मित्र', 'शादी का<br>बायोडाटा<br>बनाएँ, <em>मुफ़्त</em>', 'हिन्दी और English में, फ़ोन पर ही'),
}


def data(path, kind):
    return f'data:{kind};base64,' + base64.b64encode((STATIC / path).read_bytes()).decode()


def page_html(language):
    name, headline, line = WORDS[language]
    design = lambda file: data(f'artwork/design-gallery-v2/{file}.webp', 'image/webp')
    font = lambda family, file: f"@font-face{{font-family:{family};src:url({data(f'fonts/{file}.woff2', 'font/woff2')});font-weight:100 900}}"
    return f'''<!doctype html><html lang="{language}"><meta charset="utf-8"><style>
{font('Display', 'DMSerifDisplay')}{font('Text', 'DMSans')}{font('Hindi', 'NotoSansDevanagari')}
*{{margin:0;box-sizing:border-box}}
body{{width:1200px;height:630px;overflow:hidden;background:#4A1F34;position:relative;font-family:Text,Hindi}}
.words{{position:absolute;left:60px;top:0;height:630px;display:flex;flex-direction:column;justify-content:center;color:#FAF7F2}}
.name{{display:flex;align-items:center;gap:14px;margin-bottom:34px;font:400 34px Display}}
.name img{{width:58px;height:58px;border-radius:13px;outline:2px solid #ffffff33}}
h1{{font:400 98px/1.03 Display;font-synthesis:none}}em{{font-style:normal;color:#E3C383}}
p{{font-size:36px;font-weight:500;color:#F1E3DC;margin-top:26px}}
:lang(hi) .name{{font:600 32px Hindi}}:lang(hi) h1{{font:600 88px/1.28 Hindi}}
.page{{position:absolute;border-radius:5px;box-shadow:0 18px 44px #0007}}</style>
<img class="page" src="{design(f'female-{language}-craft-midnight-art-deco')}" style="width:320px;left:640px;top:96px;transform:rotate(-9deg)">
<img class="page" src="{design(f'hero-male-{language}-figma-ganesha-maroon')}" style="width:330px;left:884px;top:84px;transform:rotate(9deg)">
<img class="page" src="{design(f'hero-female-{language}-figma-lavender-floral')}" style="width:400px;left:712px;top:38px">
<div class="words"><div class="name"><img src="{data('favicon.svg', 'image/svg+xml')}">{name}</div><h1>{headline}</h1><p>{line}</p></div>'''


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME)
        page = browser.new_page(viewport={'width': 1200, 'height': 630})
        for language in WORDS:
            page.set_content(page_html(language), wait_until='load')
            page.evaluate('document.fonts.ready.then(() => true)')
            # A new picture needs a new file name: browsers and WhatsApp keep the old one for a long time.
            page.screenshot(path=STATIC / f'artwork/guides/share-{language}-1.jpg', type='jpeg', quality=86)
        browser.close()


if __name__ == '__main__':
    main()

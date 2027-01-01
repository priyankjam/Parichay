"""The restyled designs: semibold labels, regular answers, closing sections in a fixed order."""
import re
from pathlib import Path

import pytest

from app.models.catalog import demo_profile
from app.models.designs import FIGMA_DESIGNS, PAGE_DESIGNS
from app.models.profile import Profile
from app.services.page_documents import build_page_html

RESTYLED = ['figma-peach-floral', 'craft-terracotta-arch', 'craft-paper-and-ink']


def contrast(one, two):
    def light(color):
        parts = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        red, green, blue = (v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4 for v in parts)
        return .2126 * red + .7152 * green + .0722 * blue
    high, low = sorted((light(one), light(two)), reverse=True)
    return (high + .05) / (low + .05)


def html(app, template, language, **extra):
    profile = demo_profile(language=language)
    profile.update(template=template, **extra)
    with app.test_request_context():
        return build_page_html(Profile.parse(profile).document(), inline_fonts=False)


@pytest.mark.parametrize('language', ['en', 'hi'])
@pytest.mark.parametrize('template', RESTYLED)
def test_restyled_designs_separate_labels_from_answers(app, template, language):
    page = html(app, template, language)
    value = lambda name: re.search(rf'--{name}:([^;]+);', page).group(1)
    assert ' text-levels"' in page and 'data-tight="' in page
    assert value('label-weight') == '600' and int(value('body-weight')) < 500
    assert value('label') != value('ink')
    assert ('Tiro Sanskrit' in value('name-font')) == (language == 'hi')
    order = re.findall(r'<section class="r-section" data-section="([^"]+)"', page)
    assert order == ['personal', 'family', 'partner', 'about', 'contact']


def test_one_page_choice_may_still_close_the_gaps(app):
    page = html(app, RESTYLED[0], 'en', textSize='fit')
    assert 'data-tight="' not in page and 'data-floor=' not in page


@pytest.mark.parametrize('language', ['en', 'hi'])
@pytest.mark.parametrize('template', [d['id'] for d in [*FIGMA_DESIGNS, *PAGE_DESIGNS]])
def test_every_design_follows_the_same_text_rules(app, template, language):
    page = html(app, template, language)
    value = lambda name: re.search(rf'--{name}:([^;]+);', page).group(1)
    assert ' text-levels' in page and value('label-weight') == '600' and value('body-weight') == '400'
    assert float(value('body-size')[:-2]) >= 12
    assert contrast(value('label'), value('paper')) >= 9 and contrast(value('accent'), value('paper')) >= 5.5
    order = re.findall(r'<section class="r-section" data-section="([^"]+)"', page)
    assert order[-1] == 'contact'


def test_contact_rows_move_below_their_label_instead_of_breaking():
    root = Path(__file__).resolve().parents[1] / 'app/static'
    assert "classList.add('stacked')" in (root / 'js/repaired-paginator.js').read_text()
    assert '.r-row.stacked{display:block}' in (root / 'css/pages.css').read_text()


def test_sections_always_follow_one_another_down_the_page():
    assert not [d['id'] for d in [*FIGMA_DESIGNS, *PAGE_DESIGNS] if d['page'].get('split')]

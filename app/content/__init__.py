"""Guide pages: plain-text files in guides/, one per page and language.

Each file starts with `title:`, `description:` and `short:` lines, then the page:
  # heading      ## section      - point      1. step      | cells | of | a table |
  > boxed advice   [words](page-name) links to another guide, or to the form with (create)
  !sample person design           a fictional person, as a picture and as text
  !people person:design ...       a row of fictional people
  !designs male|female id id ...  design cards       !gallery  every design       !button
Everything else is a paragraph. The first paragraph introduces the page.
"""
import re
from functools import lru_cache
from pathlib import Path

FOLDER = Path(__file__).parent / 'guides'
# The order used in menus and in the sitemap.
GUIDES = ('biodata-designs', 'marriage-biodata-samples', 'marriage-biodata-format-for-boy',
          'marriage-biodata-format-for-girl', 'marriage-biodata-in-hindi', 'hindu-marriage-biodata',
          'muslim-marriage-biodata', 'sikh-marriage-biodata', 'marriage-biodata-pdf',
          'marriage-biodata-without-photo', 'how-to-make-marriage-biodata',
          'what-to-include-in-marriage-biodata')


def words(text):
    """Split a line into (words, link) pairs; the template escapes both."""
    parts = re.split(r'\[([^]]+)\]\(([a-z-]+)\)', text)
    return [(parts[i], None) if i % 3 == 0 else (parts[i], parts[i + 1])
            for i in range(len(parts)) if i % 3 != 2 and parts[i]]


@lru_cache(maxsize=None)
def load(slug, language):
    head, body = (FOLDER / f'{slug}.{language}.txt').read_text(encoding='utf-8').split('\n\n', 1)
    page = dict(line.split(': ', 1) for line in head.splitlines())
    page.update(slug=slug, blocks=[])
    for line in filter(None, (line.strip() for line in body.splitlines())):
        kind, value = 'p', line
        for mark, name in (('## ', 'h2'), ('# ', 'h1'), ('- ', 'ul'), ('> ', 'note')):
            if line.startswith(mark):
                kind, value = name, line[len(mark):]
                break
        else:
            if step := re.match(r'\d+\. ', line):
                kind, value = 'ol', line[step.end():]
            elif line.startswith('|'):
                kind, value = 'table', [words(cell.strip()) for cell in line.strip('|').split('|')]
            elif line.startswith('!'):
                kind, *value = line[1:].split()
        if kind in ('h2', 'ul', 'ol', 'note', 'p'):
            value = words(value)
        last = page['blocks'][-1] if page['blocks'] else (None, None)
        if kind in ('ul', 'ol', 'table'):
            if last[0] == kind:
                last[1].append(value)
            else:
                page['blocks'].append((kind, [value]))
        elif kind == 'h1':
            page['heading'] = value
        elif kind == 'p' and 'lead' not in page:
            page['lead'] = value
        else:
            page['blocks'].append((kind, value))
    return page

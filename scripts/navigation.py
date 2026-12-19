"""Refresh the static navigation across all languages. Run from repository root."""
from pathlib import Path
import re

# Each localized home page is the source for the flat menu.
def navigation(route):
    prefix = route[:4] if route.startswith(('/en/', '/ja/')) else '/'
    home = Path('site', prefix.strip('/'), 'index.html').read_text()
    nav = re.search(r'      <nav id="navigation".*?</nav>', home, re.S)[0]
    nav = re.sub(' aria-current="(?:page|location)"', '', nav)
    current = prefix + 'posts/' if route in (prefix+'choonsik/',prefix+'now/') else route
    if route.startswith(prefix + 'writing/'):
        current = prefix + 'books/'
    if current != prefix:
        current = prefix + current[len(prefix):].split('/')[0] + '/'
    state = 'page' if current == route else 'location'
    target = f'<a href="{current}"'
    assert nav.count(target) == 1, route
    return nav.replace(target, target + f' aria-current="{state}"')


if __name__ == '__main__':
    for file in Path('site').rglob('index.html'):
        route = '/' + file.relative_to('site').as_posix().removesuffix('index.html')
        before = file.read_text()
        after, count = re.subn(r'      <nav id="navigation".*?</nav>', navigation(route), before, flags=re.S)
        assert count == 1, file
        if before != after:
            file.write_text(after)

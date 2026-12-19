"""Synchronize public metadata without reading private posts or contacting external services."""
import argparse
import html
import re
from xml.etree import ElementTree
from datetime import date
from pathlib import Path
from entities import ROOT, PREFIX, LOCALE, SITE, JSON_LD, extract, graph, identity, serialize, work

site = Path('site')
files = {f.relative_to(site).as_posix().removesuffix('index.html'): f for f in site.rglob('index.html')}
sources = {path: f.read_text() for path, f in files.items()}
labels = {path: extract(r'<p class="path">.*?<strong>(.*?)</strong>', doc) for path,doc in sources.items()}
routes = sorted(path for path in files if not path.startswith(('en/', 'ja/')))
assert set(files) == {p+r for p in PREFIX.values() for r in routes}, 'Missing translation'
works = {}
for path in routes:
    item = work(path, sources[path].split('<main',1)[1].split('</main>')[0])
    if item:
        works[path] = item


def render(lang, route):
    prefix = PREFIX[lang]
    path = prefix+route
    s = sources[path]
    trail = [(prefix, {'ko':'포트폴리오','en':'Portfolio','ja':'ポートフォリオ'}[lang])]
    if route:
        # The bookshop is the parent of the original /writing/ resources and book pages.
        if route.startswith('writing/'):
            trail.append((prefix+'books/', labels[prefix+'books/']))
        else:
            chunks = route.rstrip('/').split('/')
            for i in range(1, len(chunks)):
                part = prefix + '/'.join(chunks[:i]) + '/'
                trail.append((part,labels[part]))
        trail.append((path, labels[path]))
        links = [f'<a href="/{p}">{html.escape(name)}</a>' for p,name in trail[:-1]]
        links.append('<strong>'+html.escape(labels[path])+'</strong>')
        crumb = '<p class="path">'+'<span aria-hidden="true">/</span>'.join(links)+'</p>'
        s = re.sub(r'<p class="path">.*?</p>', lambda _:crumb, s, count=1)
    data = graph(lang,route,s,works,trail)
    ld = '<script type="application/ld+json">'+serialize(data)+'</script>'
    s,n = JSON_LD.subn(lambda _:ld, s)
    assert n == 1, path
    page = data if path else data['@graph'][1]
    for field,value in [('title',page['name']), ('description',page['description']), ('url',ROOT+path),
                        ('locale',LOCALE[lang]), ('image:alt',page['name'])]:
        tag = f'<meta property="og:{field}" content="{html.escape(value, quote=True)}">'
        s,n = re.subn(fr'<meta property="og:{field}" content="[^"]*">', lambda _:tag, s)
        assert n == 1, (path,field)
    s = re.sub(r'<link rel="canonical" href="[^"]+">', f'<link rel="canonical" href="{ROOT+path}">', s)
    for code, pre in {**PREFIX,'x-default':''}.items():
        tag = f'<link rel="alternate" hreflang="{code}" href="{ROOT+pre+route}">'
        s,n = re.subn(fr'<link rel="alternate" hreflang="{code}" href="[^"]+">', lambda _:tag, s)
        assert n == 1, path
    return s


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--check', action='store_true')
    check = args.parse_args().check
    outputs = {files[pre+r]:render(lang,r) for lang,pre in PREFIX.items() for r in routes}
    outputs[site/'profile.json'] = serialize({'@context':'https://schema.org',
        '@graph':[SITE, identity('ko', True), *works.values()]})+'\n'
    # Keep editorial dates. A build or a template update is not a content revision.
    xml = ElementTree.parse(site/'sitemap.xml')
    dates = {}
    for entry in xml.iterfind('.//{*}url'):
        stamp = entry.findtext('{*}lastmod')
        if stamp:
            dates[entry.findtext('{*}loc')] = date.fromisoformat(stamp).isoformat()
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for path in sorted(files):
        url = ROOT+path
        lastmod = f'<lastmod>{dates[url]}</lastmod>' if url in dates else ''
        lines.append(f'  <url><loc>{html.escape(url)}</loc>{lastmod}</url>')
    outputs[site/'sitemap.xml'] = '\n'.join(lines+['</urlset>', ''])
    stale = [p for p,s in outputs.items() if not p.exists() or p.read_text()!=s]
    if check and stale:
        raise SystemExit(f'Run python3 scripts/seo.py to update {stale}')
    for p in stale:
        p.write_text(outputs[p])
    print(f'{len(files)} pages, {len(works)} subjects, {len(stale)} changed')


if __name__ == '__main__':
    main()

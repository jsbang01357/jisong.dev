"""Check the public HTML and headers without running JavaScript."""
import argparse
import concurrent.futures
import html
import json
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree

root = 'https://jisong.dev/'
person = root + '#jisong-bang'
website = root + '#website'


def read(url, live):
    path = url.removeprefix(root)
    if not live:
        return Path('site', path, 'index.html').read_text()
    response = subprocess.check_output(['curl', '-fsS', '--retry', '2', '--max-time', '20',
                                        '-i', url]).decode().replace('\r\n', '\n')
    headers, page = response.split('<!doctype html>', 1)
    assert not re.search(r'(?im)^x-robots-tag:.*\b(noindex|none)\b', headers), url
    assert re.search(r'(?im)^HTTP/\S+ 200', headers), url
    return page


def check(url, live):
    page = read(url, live)
    def value(pattern):
        match = re.search(pattern, page, re.S)
        assert match, (url, pattern)
        return html.unescape(match[1])
    assert len(re.findall(r'<h1\b', page)) == 1, url
    assert not re.search(r'<meta[^>]+(?:robots|googlebot)[^>]+(?:noindex|none)', page, re.I), url
    assert value(r'rel="canonical" href="([^"]+)"') == url
    title = value(r'<title>(.*?)</title>')
    summary = value(r'name="description" content="(.*?)"')
    assert value(r'property="og:title" content="(.*?)"') == title, url
    assert value(r'property="og:description" content="(.*?)"') == summary, url
    lang = value(r'<html lang="(.*?)"')
    suffix = url.removeprefix(root).removeprefix(lang + '/')
    links = dict(re.findall(r'rel="alternate" hreflang="([^"]+)" href="([^"]+)"', page))
    for locale, prefix in [('ko',''), ('en','en/'), ('ja','ja/'), ('x-default','')]:
        assert links.get(locale) == root + prefix + suffix, url
    data = json.loads(re.search(r'application/ld\+json">(.*?)</script>', page, re.S)[1])
    if url == root:
        site, data = data['@graph']
        assert site['@type'] == 'WebSite' and site['@id'] == website
        assert site['publisher']['@id'] == person
        assert '방지송' in value('<h1[^>]*>(.*?)</h1>')
    assert data['name'] == title and data['description'] == summary, url
    assert data['url'] == url and data['inLanguage'] == lang, url
    assert data['isPartOf']['@id'] == website, url
    profile = data['mainEntity'] if data['@type'] == 'ProfilePage' else data['author']
    assert profile['@id'] == person and profile['@type'] == 'Person', url
    assert {profile['name'], profile['alternateName']} == {'방지송', 'Jisong Bang'}, url
    return title, summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    live = parser.parse_args().live
    urls = [node.text for node in ElementTree.parse('site/sitemap.xml').iterfind('.//{*}loc')]
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        rows = list(pool.map(lambda url: check(url, live), urls))
    for column in zip(*rows):
        assert len(set(column)) == len(urls), 'Duplicate title or description'
    print('Live' if live else 'Local', len(rows), 'pages: HTML, index directives, canonical, languages, metadata and entity references OK')

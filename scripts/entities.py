"""Public facts only. Generate the same identifiers for translated descriptions of one work."""
import html
import json
import re
from pathlib import Path

ROOT = 'https://jisong.dev/'
PERSON = ROOT + '#jisong-bang'
WEBSITE = ROOT + '#website'
ORG = 'https://medicalframe.ai/#organization'
PREFIX = {'ko': '', 'en': 'en/', 'ja': 'ja/'}
LOCALE = {'ko': 'ko_KR', 'en': 'en_US', 'ja': 'ja_JP'}
SITE = {'@type': 'WebSite', '@id': WEBSITE, 'url': ROOT, 'name': '방지송 · Jisong Bang',
        'alternateName': ['jisong.dev', '방지송', 'Jisong Bang'], 'inLanguage': list(PREFIX),
        'publisher': {'@id': PERSON}}
COMPANY = {'@type': 'Organization', '@id': ORG, 'name': 'MedicalFrame',
           'url': 'https://medicalframe.ai/', 'founder': {'@id': PERSON}}
TOPICS = {
    'ko': ('창업자 겸 대표', '의료 AI', '약동학 모델링', '임상정보학'),
    'en': ('Founder & CEO', 'Clinical AI', 'Pharmacokinetic modeling', 'Clinical informatics'),
    'ja': ('創業者・CEO', '医療AI', '薬物動態モデリング', '医療情報学'),
}
APP = {'work/cleantext/': ('https://cleantext.jisong.dev/', 'HealthApplication'),
       'work/jisong-dev/': ('https://jisong.dev/', 'WebApplication'),
       'work/bibleframe/': ('https://bibleframe.jisong.dev/', 'ReferenceApplication'),
       'work/clinic/': ('https://games.jisong.dev/million', 'GameApplication')}
FREE_OFFER = {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}
COLLECTIONS = {'posts/', 'work/', 'projects/', 'research/', 'books/', 'sns/'}
JSON_LD = re.compile(r'<script type="application/ld\+json">.*?</script>', re.S)


def text(raw):
    return ' '.join(html.unescape(re.sub('<[^>]*>', '', re.sub(r'<br\s*/?>', ' ', raw, flags=re.I))).split())


def extract(pattern, source):
    m = re.search(pattern, source, re.S)
    if not m:
        raise ValueError(f'Missing {pattern}')
    return text(m[1])


def identity(lang, full=False):
    first, second = ('방지송', 'Jisong Bang') if lang == 'ko' else ('Jisong Bang', '방지송')
    person = {'@type': 'Person', '@id': PERSON, 'name': first, 'alternateName': second, 'url': ROOT}
    if full:
        job, *topics = TOPICS[lang]
        profiles = re.findall(r'rel="me" href="([^"]+)"', Path('site/sns/index.html').read_text())
        assert len(set(profiles)) == 6 and all(p.startswith('https://') for p in profiles)
        person.update(image=ROOT+'jisong-bang.webp', jobTitle=job, worksFor=COMPANY,
                      affiliation={'@type': 'CollegeOrUniversity', 'name': 'Konkuk University'},
                      alumniOf={'@type': 'CollegeOrUniversity', 'name': 'Korea University'},
                      sameAs=profiles, knowsAbout=topics, mainEntityOfPage={'@id': ROOT+'#profile'})
    return person


def work(route, main):
    """Only use information visible on the corresponding public page."""
    base = ROOT + route
    name = extract(r'<h1[^>]*>(.*?)</h1>', main)
    author = {'@id': PERSON}
    if route == 'work/medicalframe/':
        return COMPANY
    if route.startswith('writing/'):
        return {'@type': 'Book', '@id': base+'#book', 'name': name, 'inLanguage': 'ko',
                'url': base, 'author': author, 'image': ROOT + extract(r'<img src="/([^"]+)"', main),
                'sameAs': extract(r'href="(https://[^"/]+/)"', main)}
    if route in APP:
        app_url, app_category = APP[route]
        return {'@type': 'SoftwareApplication', '@id': base+'#app', 'name': name,
                'url': app_url, 'applicationCategory': app_category, 'operatingSystem': 'Web',
                'offers': FREE_OFFER.copy(), 'creator': author, 'mainEntityOfPage': {'@id': base+'#page'}}
    if route == 'research/estroframe/':
        return {'@type': 'CreativeWork', '@id': base+'#abstract',
                'name': extract(r'<p lang="en">(Development of a .*?)</p>', main),
                'genre': 'AsiaPATH 2026 E-Poster abstract', 'creator': author,
                'url': base+'#research-output',
                'about': {'@type': 'SoftwareApplication',
                    '@id': base+'#app', 'name': 'EstroFrame', 'url': 'https://estroframe.jisong.dev/',
                    'applicationCategory': 'HealthApplication', 'operatingSystem': 'Web',
                    'offers': FREE_OFFER.copy()},
                'subjectOf': {'@type': 'ScholarlyArticle', '@id': base+'#manuscript',
                    'name': extract(r'<h3 class="paper-title"[^>]*>(.*?)</h3>', main),
                    'author': author, 'datePublished': '2026-12-27',
                    'identifier': 'https://doi.org/10.5281/zenodo.25673703',
                    'sameAs': 'https://doi.org/10.5281/zenodo.25673703',
                    'url': base+'#manuscript',
                    'encoding': {'@type': 'MediaObject', 'encodingFormat': 'application/pdf',
                                 'contentUrl': base+'estroframe-in-silico-manuscript.pdf'}}}
    return None


def listing(main, url):
    items = []
    for key, body in re.findall(r'<li class="project-card panel" data-project="([^"]+)"[^>]*>(.*?)</li>', main, re.S):
        items.append({'@type': 'ListItem', 'position': len(items)+1,
                      'name': extract(r'<h3>(.*?)</h3>', body), 'url': url+'#project-'+key})
    assert items
    return {'@type': 'ItemList', '@id': url+'#list', 'numberOfItems': len(items), 'itemListElement': items}


def faq(src, url, lang):
    match = re.search(r'<section[^>]*aria-labelledby="about-faq"[^>]*>(.*?)</section>', src, re.S)
    if not match:
        return None
    items = []
    for q, a in re.findall(r'<div>\s*<h3>(.*?)</h3>\s*<p>(.*?)</p>\s*</div>', match[1], re.S):
        items.append({'@type': 'Question', 'name': text(q),
                      'acceptedAnswer': {'@type': 'Answer', 'text': text(a)}})
    if not items:
        return None
    return {'@type': 'FAQPage', '@id': url+'#faq', 'inLanguage': lang, 'mainEntity': items}


def graph(lang, route, src, works, trail):
    url = ROOT+PREFIX[lang]+route
    profile = route in ('', 'card/')
    kind = ('ProfilePage' if profile else 'CollectionPage' if route in COLLECTIONS
            else 'ContactPage' if route == 'contact/' else 'WebPage')
    data = {'@type': kind, '@id': url+('#page' if route else '#profile'), 'url': url, 'inLanguage': lang,
            'name': extract(r'<title>(.*?)</title>', src),
            'description': extract(r'name="description" content="([^"]+)"', src),
            'isPartOf': {'@id': WEBSITE}}
    if profile:
        data['mainEntity'] = identity(lang, not route)
        if route:
            data['mainEntity'].update(image=ROOT+'jisong-bang.webp', jobTitle=TOPICS[lang][0], worksFor=COMPANY)
    else:
        data['author'] = identity(lang)
    if route in works:
        data['mainEntity'] = works[route].copy()
        if lang != 'ko' and route != 'research/estroframe/':
            local = extract(r'<h1[^>]*>(.*?)</h1>', src)
            if local != works[route]['name']:
                data['mainEntity']['alternateName'] = local
    if route == 'projects/':
        data['mainEntity'] = listing(src, url)
    if route in ('work/', 'books/', 'research/'):
        data['mentions'] = [{'@id': w['@id']} for r,w in works.items() if '/'+PREFIX[lang]+r+'"' in src.split('<main')[1]]
    if route == 'work/':
        faq_node = faq(src, url, lang)
        if faq_node:
            data['hasPart'] = faq_node
    if route:
        data['breadcrumb'] = {'@type': 'BreadcrumbList', '@id': url+'#breadcrumb',
            'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': name, 'item': ROOT+path}
                                for i,(path,name) in enumerate(trail,1)]}
    return {'@context': 'https://schema.org', **({'@graph': [SITE, data]} if url == ROOT else data)}


def serialize(data):
    return json.dumps(data, ensure_ascii=False, indent=2).replace('<', r'\u003c')

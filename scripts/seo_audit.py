"""Regression checks for generated metadata and for the public Worker response."""
import argparse
import json
import re
import subprocess
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.etree import ElementTree as ET
from urllib.parse import urljoin
from entities import ROOT, WEBSITE, PERSON, ORG, PREFIX, LOCALE, extract

site = Path("site")


def visit(item):
    if isinstance(item, list):
        for child in item:
            yield from visit(child)
    if isinstance(item, dict):
        yield item
        for child in item.values():
            yield from visit(child)


class Challenged(Exception):
    """Cloudflare answered with a bot challenge, so the page itself was never checked."""


def response(path, base):
    if not base:
        return (site / path / "index.html" if not path or path.endswith("/") else site / path).read_text()
    # Report the status and any Cloudflare challenge instead of a bare curl exit code.
    res = subprocess.run(["curl", "-sS", "--max-time", "25", "--retry", "2",
                          "-w", "\n%{http_code} %header{cf-mitigated}", base+path], capture_output=True)
    source, _, meta = res.stdout.decode(errors="replace").rpartition("\n")
    status, _, mitigated = meta.partition(" ")
    if res.returncode or status != "200":
        if mitigated == "challenge":
            raise Challenged(f"{base+path}: HTTP {status} (cf-mitigated: challenge)")
        detail = f"cf-mitigated: {mitigated}" if mitigated else res.stderr.decode().strip() or ' '.join(source[:300].split())[:160]
        raise SystemExit(f"{base+path}: HTTP {status or '-'} ({detail})")
    return source


def audit(base):
    def get(path):
        return response(path,base)
    config = json.loads(Path('wrangler.jsonc').read_text())
    assert config['main']=='posts/worker.js' and not config.get('vars',{}).get('LOCAL_PREVIEW')
    assert {'name':'JOURNAL','class_name':'Journal'} in config['durable_objects']['bindings']
    assert config['assets']['binding']=='ASSETS'
    assert set(config['assets']['run_worker_first']) >= {
        '/posts/*','/en/posts/*','/ja/posts/*','/admin/*','/rss.xml','/sitemap.xml',
        '/search-ko.json','/search-en.json','/search-ja.json'}
    robots = get("robots.txt")
    assert "Sitemap: "+ROOT+"sitemap.xml" in robots
    if not base:
        assert robots.strip() == 'User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: '+ROOT+'sitemap.xml'
    profile = json.loads(get('profile.json'))
    assert not re.search(r'@gmail|mailto:|/admin/|/posts/media/',json.dumps(profile))
    urls = [n.text for n in ET.fromstring(get('sitemap.xml')).iterfind('.//{*}loc')]
    assert len(urls)==len(set(urls)) and all(u.startswith(ROOT) and u.endswith('/') for u in urls)
    paths = [u[len(ROOT):] for u in urls]
    ko_articles = {p for p in paths if re.fullmatch(r'posts/[1-9]\d*/', p)}
    articles = {p for p in paths if re.fullmatch(r'(?:(?:en|ja)/)?posts/[1-9]\d*/', p)}
    assert not any(p.startswith('admin/') for p in paths)
    if base:
        rss = ET.fromstring(get('rss.xml'))
        assert ko_articles and {ROOT+p for p in ko_articles}=={n.text for n in rss.findall('.//item/link')}
    with ThreadPoolExecutor(4) as pool:
        pages = dict(zip(paths,pool.map(get,paths)))
    defs, refs, tags = {}, set(), Counter()
    reach = {}
    for path, src in pages.items():
        url = ROOT+path
        assert src.count('rel="canonical"')==1 and f'rel="canonical" href="{url}"' in src, path
        assert len(re.findall(r'<h1\b',src))==1 and 'noindex' not in src.split('</head>')[0],path
        assert extract(r'property="og:url" content="([^"]+)"',src)==url
        assert extract(r'<title>(.*?)</title>',src)==extract(r'property="og:title" content="(.*?)"',src),path
        assert extract(r'name="description" content="(.*?)"',src)==extract(r'property="og:description" content="(.*?)"',src)
        lang = extract(r'<html lang="(.*?)"',src)
        assert extract(r'property="og:locale" content="(.*?)"',src)==LOCALE[lang]
        assert 'name="twitter:card"' in src
        docs = [json.loads(raw) for raw in re.findall(r'<script type="application/ld\+json">(.*?)</script>',src,re.S)]
        nodes = list(visit(docs))
        assert any(n.get('@id')==PERSON and n.get('@type')=='Person' for n in nodes),path
        for n in nodes:
            key, kind = n.get('@id'), n.get('@type')
            if key:
                refs.add(key)
                if kind:
                    assert defs.setdefault(key,kind)==kind,(path,key)
            if kind:
                tags[kind]+=1
            if kind=='Organization':
                assert key==ORG and n['founder']['@id']==PERSON
            if kind=='Book':
                assert n['author']['@id']==PERSON and n['inLanguage']=='ko'
            if kind=='BreadcrumbList':
                items=n['itemListElement']
                assert [q['position'] for q in items]==list(range(1,len(items)+1))
                assert all(q['item'] in urls and q['name'] for q in items) and items[-1]['item']==url,path
        alternates=re.findall(r'rel="alternate" hreflang="([^"]+)" href="([^"]+)"',src)
        if path in articles:
            assert (not alternates or all(u in urls for _, u in alternates)) and docs[0]['@type']=='BlogPosting'
            assert docs[0]['inLanguage']==lang and docs[0]['@id']==url+'#article' and docs[0]['author']['@id']==PERSON
        else:
            suffix=path.removeprefix(PREFIX[lang])
            assert len(alternates)==4 and all(u in urls and u==ROOT+PREFIX.get(k,'')+suffix for k,u in alternates)
            if suffix=='projects/':
                assert docs[0]['mainEntity']['numberOfItems']==src.count('data-project=')
        reach[url]={urljoin(url,u).split('#')[0] for u in re.findall(r'<a [^>]*?href="([^"]+)"',src)}
    assert not refs-set(defs), sorted(refs-set(defs))
    assert defs[WEBSITE]=='WebSite' and defs[PERSON]=='Person'
    assert tags['BreadcrumbList']==len(paths)-3
    seen, todo=set(),[ROOT]
    while todo:
        current=todo.pop()
        if current in seen or current not in reach:
            continue
        seen.add(current)
        todo.extend(reach[current]-seen)
    assert not set(urls)-seen,sorted(set(urls)-seen)
    print(len(urls),'reachable pages,',len(articles),'published posts,',tags['BreadcrumbList'],
          'breadcrumbs,',len(defs),'typed identifiers, no unresolved identifiers')


if __name__ == '__main__':
    opts=argparse.ArgumentParser()
    opts.add_argument('--base',default='')
    # Scheduled CI runs from data-centre addresses that Cloudflare may challenge;
    # a challenge means the audit could not run, not that the site is broken.
    opts.add_argument('--warn-on-challenge',action='store_true')
    args=opts.parse_args()
    assert not args.base or args.base==ROOT or re.fullmatch(r'http://127.0.0.1:\d+/',args.base)
    try:
        audit(args.base)
    except Challenged as error:
        if not args.warn_on_challenge:
            raise SystemExit(str(error))
        print(f"::warning title=Cloudflare challenge::{error}. Live audit skipped.")

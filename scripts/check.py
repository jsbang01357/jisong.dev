"""Run with Python 3.10+ at the repository root. No credentials needed."""
import argparse
import json
import concurrent.futures
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin

ROOT = Path("site")


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids, self.links, self.nav = set(), set(), []
        self.in_nav = False
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in self.ids, a["id"]
            self.ids.add(a["id"])
        if tag == "nav":
            self.in_nav = True
        if tag == "a" and self.in_nav:
            self.nav.append(a["href"])
        if tag == "img":
            assert "alt" in a
        for name in ["href", "src"]:
            if name in a:
                self.links.add(a[name])
        if a.get("property") == "og:image":
            self.links.add(a["content"])

    def handle_endtag(self, tag):
        if tag == "nav":
            self.in_nav = False


def validate():
    pages = {"/" + f.relative_to(ROOT).as_posix().removesuffix("index.html"): Page(f)
             for f in ROOT.rglob("index.html")}
    sitemap = {urlsplit(n.text).path for n in ET.parse(ROOT / "sitemap.xml").iterfind(".//{*}loc")}
    assert set(pages) == sitemap
    assert pages["/"].nav == ["/", "/now/", "/work/", "/projects/", "/research/", "/writing/", "/sns/", "/cv/", "/contact/", "/card/"]
    pages["/404.html"] = Page(ROOT / "404.html")
    icons = {s.attrib["id"] for s in ET.parse(ROOT / "icons.svg").iterfind(".//{*}symbol")}
    remote = set()
    for route, page in pages.items():
        if route != "/404.html":
            expected = pages["/"].nav.copy()
            prefix = route[:3] if route.startswith(('/en/', '/ja/')) else ''
            expected = [prefix + url for url in expected]
            for language in ('', '/en', '/ja'):
                counterpart = language + route[len(prefix):]
                assert counterpart in pages and counterpart in page.links, route
            assert page.nav == expected, route
        for link in page.links:
            url = urlsplit(urljoin("https://jisong.dev" + route, link))
            if url.scheme == "mailto":
                continue
            if url.hostname != "jisong.dev":
                assert url.scheme == "https", link
                remote.add(url._replace(fragment="").geturl())
            elif url.path in pages:
                assert not url.fragment or url.fragment in pages[url.path].ids, link
            else:
                assert (ROOT / url.path.lstrip("/")).is_file(), link
                if url.path == "/icons.svg":
                    assert url.fragment in icons, link
    archive = (ROOT / "projects/index.html").read_text()

    def card_ids(document):
        return re.findall(r'<li class="project-card panel" data-project="([^"]+)" id="project-\1">', document)

    cards = card_ids(archive)
    count = len(cards)
    assert count and len(set(cards)) == count
    styles = (ROOT / "projects/gallery.css").read_text()
    symbols = {n.attrib["id"] for n in ET.parse(ROOT / "media/projects.svg").iterfind(".//{*}symbol")}
    for key in cards:
        assert f'[data-project="{key}"]' in styles, key
    assert f">{count}개 프로젝트</p>" in archive
    assert all(f"프로젝트 {count}개" in re.search(key + '" content="([^"]+)"', archive)[1] for key in ("description", "og:description"))
    assert len(set(re.findall('data-project-group="(.*?)"', archive))) == 6
    english = (ROOT / "en/projects/index.html").read_text()
    japanese = (ROOT / "ja/projects/index.html").read_text()
    assert card_ids(english) == card_ids(japanese) == cards
    for document in (archive, english, japanese):
        refs = re.findall(r'/media/projects\.svg#([\w-]+)', document)
        assert set(refs) == symbols
        assert len(refs) + document.count('class="book-art"') + document.count('class="cat-art"') == count
    assert f">{count} projects</p>" in english
    assert f">{count}件のプロジェクト</p>" in japanese
    vcard = (ROOT / "card/jisong-bang.vcf").read_text().splitlines()
    assert "FN:Jisong Bang" in vcard and not any(line.startswith("TEL") for line in vcard)
    for lang in ('ko', 'en', 'ja'):
        home = (ROOT / (lang if lang != 'ko' else '') / 'index.html').read_text()
        projects = (ROOT / (lang if lang != 'ko' else '') / 'projects/index.html').read_text()
        assert projects.count('aria-controls="topic-') == 6
        assert home.count('data-option=') == 3
        arcade = "https://games.jisong.dev/"
        clinic = (ROOT / (lang if lang != 'ko' else '') / 'work/clinic/index.html').read_text()
        assert f'href="{arcade}"' in projects and f'href="{arcade}lunch"' in home, lang
        for key, route in (("game", "million"), ("lunch", "lunch")):
            game_card = projects.split(f'id="project-{key}"', 1)[1].split("</li>", 1)[0]
            link = f'href="{arcade}{route}"'
            assert link in game_card and link in clinic, (lang, route)
        card = (ROOT / (lang if lang != 'ko' else '') / 'card/index.html').read_text()
        for page in (home, card):
            assert 'download="Jisong-Bang.webp"' in page and 'id="grab"' in page
        for key in ['short','long']:
            pattern = f'<p id="{key}">([^<]+)</p>'
            assert re.search(pattern, home)[1] == re.search(pattern, card)[1]
        assert f'/card/{lang}.png' in card and '/card/jisong-bang.vcf' in card
        assert f'/cv/jisong-bang-{lang}.pdf' in card
        stats = re.findall(r'<b>([0-9]+)</b>', projects.split('class="numbers">')[1].split('</div>')[0])
        books = (ROOT / 'writing/index.html').read_text().count('class="book panel"')
        assert list(map(int, stats)) == [count, books, archive.count('class="repo-link"')], stats
        index = json.loads((ROOT / f"search-{lang}.json").read_text())
        routes = {route for route in pages if route != '/404.html' and (route.split('/')[1] if route.startswith(('/en/', '/ja/')) else 'ko') == lang}
        assert {row[0] for row in index if '#' not in row[0]} == routes
        for url, title, section, text in index:
            path, _, fragment = url.partition('#')
            assert title and path in routes and (not fragment or fragment in pages[path].ids), url
        assert {row[0].split('#project-')[1] for row in index if '#project-' in row[0]} == set(cards)
    for path in ["/sns/", "/en/sns/", "/ja/sns/"]:
        posts = {link for link in pages[path].links if link.startswith("https://brunch.co.kr/@jsbang/")}
        assert posts == {f"https://brunch.co.kr/@jsbang/{n}" for n in (1, 18, 55)}
    print(f"{len(sitemap)} pages, {count} projects, {len(remote)} external URLs")
    return sorted(remote)


def probe(url):
    result = subprocess.run(["curl", "-LsS", "--proto", "=https", "--max-redirs", "5",
                             "--max-time", "18", "--retry", "1", "--output", "/dev/null",
                             "--write-out", "%{http_code} %{url_effective}", url],
                            capture_output=True, text=True)
    code, _, dest = result.stdout.partition(" ")
    if urlsplit(url).hostname.endswith(".linkedin.com") and not code.startswith("2"):
        return f"LinkedIn 수동 확인 {code} {url}"
    if "streamlit.app" in url or "login" in dest or "auth" in dest:
        return f"휴면·로그인 여부 확인 {code} {url}"
    if result.returncode or code in {"401", "403", "429", "999"}:
        return f"확인 필요 {code} {url}"
    if code in {"404", "410"}:
        return f"끊김 {code} {url}"
    if not code.startswith("2"):
        return f"확인 필요 {code} {url}"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--external", action="store_true")
    urls = validate()
    if parser.parse_args().external:
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            findings = list(filter(None, pool.map(probe, urls)))
        for line in findings:
            print(line)
        sys.exit(any(line.startswith("끊김") for line in findings))

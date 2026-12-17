"""Read-only integration checks on a seeded loopback preview."""
import json, re, os
from urllib.parse import urlsplit
from http.client import HTTPConnection, HTTPSConnection

from xml.etree import ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
base='http://127.0.0.1:'+str(int(os.getenv('PORT','8791')))
if os.getenv('VERIFY_PRODUCTION')=='1':
    base='https://jisong.dev'
def get(path, expected=200):
    url=urlsplit(base)
    headers={'Cookie':os.environ['ACCESS_COOKIE']} if url.scheme=='https' and path.startswith('/admin/') else {}
    conn=(HTTPSConnection if url.scheme=='https' else HTTPConnection)(url.netloc,timeout=30)
    try:
        conn.request('GET',path,headers=headers)
        res=conn.getresponse()
        data=res.read()
        assert res.status==expected,(path,res.status)
        return data
    finally:
        conn.close()
def missing(path):
    get(path,404)
posts=json.loads(get('/admin/api/backup'))['posts']
now=datetime.now(timezone.utc).isoformat()
live=[p for p in posts if p['published'] and p['published']<=now]
paths={'/posts/%d/'%p['id'] for p in live}
all_media=set(m for p in posts for m in json.loads(p['media']))
media=set(m for p in live for m in json.loads(p['media']))
feed=ET.fromstring(get('/rss.xml'))
assert {n.text.removeprefix('https://jisong.dev') for n in feed.findall('.//item/link')}==paths
sitemap=ET.fromstring(get('/sitemap.xml'))
assert {n.text.removeprefix('https://jisong.dev') for n in sitemap.findall('.//{*}loc') if re.search('^https://jisong\\.dev/posts/[0-9]',n.text)}==paths
norm=lambda p:re.sub(r'^/(?:en|ja)/','/',p)
for lang in ('ko','ja','en'):
    index=json.loads(get('/search-'+lang+'.json'))
    assert {norm(n[0]) for n in index if re.match('/(?:(?:en|ja)/)?posts/[0-9]',n[0])}==paths
    page=get(('/' if lang=='ko' else '/'+lang+'/')+'posts/').decode()
    assert {norm(p) for p in re.findall('href="(/(?:(?:en|ja)/)?posts/\\d+/)"',page)}==paths
def check(p):
    path='/posts/%d/'%p['id']
    if path not in paths:
        return missing(path)
    page=get(path).decode()
    assert p['body'] in re.sub(r'(?<=\") width="[0-9]+" height="[0-9]+"', '', page) and 'rel="canonical" href="https://jisong.dev'+path+'"' in page
    data=json.loads(re.search('type="application/ld\\+json">(.*?)</script>',page,re.S)[1])
    assert data['headline']==p['title']
def check_image(path):
    import hashlib
    if path not in media:
        missing(path)
    data=get(path if path in media else path.replace('/posts/','/admin/'))
    assert hashlib.sha256(data).hexdigest() in path
with ThreadPoolExecutor(4) as pool:
    list(pool.map(check,posts))
    list(pool.map(check_image,all_media))
print('verified',len(live),'public',len(posts)-len(live),'hidden',len(media),'visible images',len(all_media-media),'private images')

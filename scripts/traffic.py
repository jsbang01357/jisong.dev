"""Aggregate HTML responses for the two portfolio hosts only (Python 3.11+)."""
import datetime
import json
import os
import tomllib
import urllib.request
import urllib.error
from pathlib import Path

def query(path, token, body=None):
    req = urllib.request.Request('https://api.cloudflare.com/client/v4/' + path,
        data=json.dumps(body).encode() if body else None,
        headers={'Authorization': 'Bearer '+token, 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req, timeout=25))

def traffic(token):
    zone = query('zones?name=jisong.dev',token)['result'][0]['id']
    start = (datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=23,minutes=59)).strftime('%Y-%m-%dT%H:%M:%SZ')
    gql = '''{ viewer { zones(filter:{zoneTag:"%s"}) {
      httpRequestsAdaptiveGroups(limit:100,filter:{datetime_geq:"%s",
      clientRequestHTTPHost_in:["jisong.dev","www.jisong.dev"],requestSource:"eyeball",edgeResponseContentTypeName:"html"}) {
      dimensions { clientRequestHTTPHost edgeResponseStatus } count }
    } } }''' % (zone,start)
    report = query('graphql',token,{'query':gql})
    if report.get('errors'):
        raise SystemExit(report['errors'][0]['message'])
    rows = report['data']['viewer']['zones'][0]['httpRequestsAdaptiveGroups']
    print('최근 약 24시간 HTML 요청 (봇과 테스트 포함, 순방문자 수와 다름)')
    for host in ('jisong.dev', 'www.jisong.dev'):
        counts = {row['dimensions']['edgeResponseStatus']: row['count']
                  for row in rows if row['dimensions']['clientRequestHTTPHost'] == host}
        print(host, '총', sum(counts.values()), '건', sorted(counts.items()))


if __name__ == '__main__':
    token = os.environ.get('CLOUDFLARE_API_TOKEN')
    if not token:
        config = Path.home() / 'Library/Preferences/.wrangler/config/default.toml'
        if not config.is_file():
            raise SystemExit('Wrangler 로그인 또는 Cloudflare 통계 읽기 토큰이 필요합니다.')
        token = tomllib.loads(config.read_text())['oauth_token']
    try:
        traffic(token)
    except urllib.error.HTTPError as error:
        raise SystemExit(f'Cloudflare 통계 조회 실패 (HTTP {error.code})')

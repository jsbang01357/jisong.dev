#!/bin/sh
# Run from the repo root. Keep analytics outside the public assets.
set -eu
python3 scripts/seo.py --check
python3 scripts/seo_audit.py
python3 scripts/check.py --external
python3 scripts/search_check.py
node --check site/site.js
node --check site/theme.js
npm run build
npm test
node posts/config.cjs --production
"${WRANGLER:-wrangler}" deploy -c wrangler.production.json
for host in jisong.dev www.jisong.dev; do
  for file in site.js theme.js read.js posts.css studio.js; do
    curl --fail --silent --show-error --max-time 20 --retry 2 "https://$host/$file" | cmp - "site/$file"
  done
done
curl -fsSL https://jisong.dev/rss.xml | python3 -c 'import sys,xml.etree.ElementTree as ET; assert ET.parse(sys.stdin).getroot().tag=="rss"'
curl -fsSL https://jisong.dev/posts/ | grep -q 'class="entries"'
python3 scripts/seo_audit.py --base https://jisong.dev/
python3 scripts/traffic.py || echo '배포 후 통계 조회 권한을 확인하세요.' >&2

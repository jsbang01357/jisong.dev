#!/bin/sh
# Run from the repo root. Keep analytics outside the public assets.
set -eu
python3 scripts/check.py --external
python3 scripts/search_check.py
node --check site/site.js
node --check site/theme.js
"${WRANGLER:-wrangler}" deploy
for host in jisong.dev www.jisong.dev; do
  for file in site.js theme.js search-ko.json search-en.json search-ja.json; do
    curl --fail --silent --show-error --max-time 20 --retry 2 "https://$host/$file" | cmp - "site/$file"
  done
done
python3 scripts/traffic.py || echo '배포 후 통계 조회 권한을 확인하세요.' >&2

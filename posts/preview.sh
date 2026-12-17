#!/bin/sh
set -eu
W=${WRANGLER:-wrangler}
export WRANGLER_SEND_METRICS=false
node posts/config.cjs
npm run build
exec "$W" dev -c wrangler.preview.json --local --persist-to .private/preview --ip 127.0.0.1 --port 8792 --no-show-interactive-dev-session

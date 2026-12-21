#!/bin/sh
set -eu
: "${DATABASE_URL:?Use disposable local PostgreSQL only}"
node -e 'if(new URL(process.env.DATABASE_URL).hostname!=="127.0.0.1") process.exit(1)'
npm ci --prefix forge/private --ignore-scripts --no-audit --no-fund
node_modules/.bin/tsc -p forge
node --test --test-concurrency=1 forge/private/*.test.*
sh forge/build.sh
python3 -m http.server 4411 -b 127.0.0.1 -d forge/web/dist > /dev/null 2>&1 &
web=$!
trap 'kill "$web" || true' EXIT
for i in 1 2 3 4 5; do
  curl -fsS http://127.0.0.1:4411/ >/dev/null && break
  sleep 1
done
kill -0 "$web"
node forge/check.cjs http://127.0.0.1:4411/
node forge/lab-check.cjs http://127.0.0.1:4411/

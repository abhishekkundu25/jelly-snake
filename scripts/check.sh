#!/bin/sh
# Builds a copy of its own, so that nobody who saves a file reloads the page in the middle of a check.
set -e
cd "$(dirname "$0")/.."
node_modules/.bin/vite build --outDir .builds/check --emptyOutDir --logLevel warn
node_modules/.bin/vite preview --outDir .builds/check --port 5213 --strictPort >/dev/null &
server=$!
trap 'kill $server' EXIT
sleep 1
for kind in ${KINDS:-chromium webkit}; do node "${1:-scripts/page.mjs}" "$kind"; done

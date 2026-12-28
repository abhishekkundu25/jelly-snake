#!/bin/sh
# Checks what is committed, in a copy of its own: others may be in the middle of a change in this folder.
# AS_IS=1 takes the files as they are instead.
set -e
cd "$(dirname "$0")/.."
rm -rf .builds/tree
mkdir -p .builds/tree
if [ -n "$AS_IS" ]; then cp -R index.html package.json tsconfig.json vite.config.ts src public .builds/tree; else git archive HEAD | tar -x -C .builds/tree; fi
ln -s ../../node_modules .builds/tree/node_modules
cd .builds/tree
node_modules/.bin/vite build --logLevel error
node_modules/.bin/vite preview --port 5213 --strictPort >/dev/null &
server=$!
trap 'kill $server' EXIT
sleep 1
for kind in ${KINDS:-chromium webkit}; do node "../../${1:-scripts/page.mjs}" "$kind"; done

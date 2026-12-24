#!/bin/bash
# Copies the game into the web repository and stamps versions, so a refresh always loads matching files.
set -e; cd "$(dirname "$0")/.."; W=${1:?web folder}; V=$(date +%s | md5sum | head -c8)
cp site/*.js site/*.woff2 site/index.html "$W/"; mkdir -p "$W/sql" "$W/tests"; cp sql/setup.sql "$W/sql/"; cp *.test.js *.ui.js phone.shots.js smoke.js sim.js econ.js bot.js e2e.js fakebase.js load.js fixtures.json package.json "$W/tests/"
sed -i -E "s/(src=\"[a-z]+\.js)\"/\1?v=$V\"/g" "$W/index.html"; touch "$W/.nojekyll"; echo "stamped $V"

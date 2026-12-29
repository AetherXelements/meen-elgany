#!/bin/bash
# كل التجارب مع بعض. O = مكان اللوجات
cd "$(dirname "$0")/.." && node --check src/app.js && node test/cases.js | grep -E 'FAIL|ok ' && node build.js || exit 1
for m in relay peer solo; do timeout 100 node test/codes.js $m >$O/c$m 2>&1 & timeout 100 node test/phone.js $m >$O/h$m 2>&1 & done; timeout 90 node test/editor.js >$O/ed 2>&1 &
for i in 0 1; do timeout 170 node test/e2e.js peer $i/2 >$O/p$i 2>&1 & done; for i in 0 1 2 3; do timeout 170 node test/solo.js $i >$O/o$i 2>&1 & done; wait
for f in hrelay hpeer hsolo crelay cpeer csolo p0 p1 o0 o1 o2 o3 ed; do echo "$f ok:$(grep -c '^ok' $O/$f) $(grep -A4 FAIL $O/$f | head -6 | cut -c1-300)"; done

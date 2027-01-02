#!/bin/bash
# كل الاختبارات، ٤ في نفس الوقت: O=مجلد اللوج NODE_PATH=$(npm root -g) test/all.sh
cd "$(dirname "$0")/.."; mkdir -p "$O"; rm -f "${O:?}"/*.log
run(){ n=$1; shift; timeout 420 "$@" >"$O/$n.log" 2>&1 || echo "exit $?" >>"$O/$n.log"; }; export -f run
printf '%s\n' "cases node test/cases.js" "editor node test/editor.js" "late node test/late.js" "ui node test/ui.js" \
 "e0 node test/e2e.js peer 0/3" "e1 node test/e2e.js peer 1/3" "e2 node test/e2e.js peer 2/3" \
 "s0 node test/solo.js 0" "s1 node test/solo.js 1" "s2 node test/solo.js 2" "s3 node test/solo.js 3" \
 "cr node test/codes.js relay" "cs node test/codes.js solo" "cp node test/codes.js peer" \
 "p6 node test/phone.js peer 6" "p9 node test/phone.js peer 9" "r7 node test/phone.js relay 7" "l8 node test/phone.js solo 8" \
 "sl4 env CASE=sleep node test/phone.js peer 4" "sl7 env CASE=sleep node test/phone.js relay 7" "w8 env CASE=week node test/phone.js peer 8" "w10 env CASE=week node test/phone.js relay 10" \
 "self1 env PO=1 node test/self.js peer clocks 4 win" "self2 env PO=2 node test/self.js relay clocks 6 lose" "self3 env PO=3 node test/self.js peer ring 4 win" "self4 env PO=4 node test/self.js peer cup 7 lose" \
 "self5 env PO=5 node test/self.js peer perfume 4 win" "self6 env PO=6 node test/self.js peer tower 7 lose" "self7 env PO=7 node test/self.js relay circus 10 win" \
 | xargs -P "${J:-4}" -I{} bash -c 'run {}'
for f in "$O"/*.log; do echo "$(basename $f .log): $(grep -c '^ok' $f) ok"; grep -v '^ok' $f | grep -E 'FAIL|exit|HOST|P0' | cut -c1-300; done

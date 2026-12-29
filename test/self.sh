#!/bin/bash
# تجارب وضع "هلعب معاكم". O = مكان اللوجات
cd "$(dirname "$0")/.."; i=0
for a in "peer clocks 4 win" "relay clocks 6 lose" "peer ring 4 win" "peer painting 4 win"; do i=$((i+1)); PO=$i timeout 110 node test/self.js $a >$O/s$i 2>&1 & done; wait
for i in 1 2 3 4; do echo "s$i ok:$(grep -c '^ok' $O/s$i) $(grep FAIL $O/s$i)"; done

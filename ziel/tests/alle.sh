#!/bin/sh
# Alle Tests: die 42 übernommenen Node-Tests (privat/) und die Browser-Tests (browser/). Exit 0 nur, wenn alles grün ist.
# Aufruf: sh tests/alle.sh (aus ziel/) oder sh alle.sh (aus ziel/tests/). LW_KEIN_BAU=1: nicht neu bauen.
T="$(cd "$(dirname "$0")" && pwd)"; cd "$T" || exit 1
rot=0; n=0
echo "== Node-Tests (privat/)"
for f in privat/test-*.js; do
  n=$((n+1))
  if (cd privat && node "$(basename "$f")" >/dev/null 2>&1); then :; else echo "ROT  $f"; rot=$((rot+1)); fi
done
echo "   $n Tests, $rot rot"
echo "== Browser-Tests (browser/)"
[ "$LW_KEIN_BAU" = "1" ] || /usr/bin/python3 -I ../bauen.py >/dev/null || { echo "ROT  bauen.py"; exit 1; }
for f in browser/test-*.js; do
  LW_KEIN_BAU=1 node "$f" || rot=$((rot+1))
done
LW_KEIN_BAU=1 LW_GLAS=voll node browser/test-start.js || rot=$((rot+1))
if [ "$rot" -eq 0 ]; then echo "== alles grün"; exit 0; else echo "== $rot Läufe rot"; exit 1; fi

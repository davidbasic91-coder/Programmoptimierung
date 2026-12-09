#!/bin/sh
# Prüft alle JS-Module auf Syntax, CSS auf Klammern, die Vollständigkeit von REIHENFOLGE.json und den .bloecke-Zähler,
# baut neu/index.html und legt auf Wunsch eine saubere Testkopie ab.
# Aufruf: sh pruefen.sh [Zielordner der Testkopie]   Mit LW_TESTS=1 laufen danach alle Tests (tests/alle.sh).
W="$(cd "$(dirname "$0")" && pwd)"; cd "$W" || exit 1
f=0
# Fehlerausgabe von node --check in eine eigene Datei, die am Ende sicher wegkommt (BUG-33, SEC-14: kein fester Pfad unter /tmp)
LOG="$(mktemp "${TMPDIR:-/tmp}/lw-check.XXXXXX")" || exit 1
trap 'rm -f "$LOG"' EXIT INT TERM
for j in src/js/*.js; do node --check "$j" >/dev/null 2>"$LOG" || { echo "SYNTAX: $j"; head -5 "$LOG"; f=1; }; done
/usr/bin/python3 -I - <<'PY'
import re,glob,sys
bad=0
for p in sorted(glob.glob("src/css/*.css")):
    t=re.sub(r'/\*.*?\*/','',open(p,encoding='utf-8').read(),flags=re.S)
    if t.count("{")!=t.count("}"): print("KLAMMERN:",p,t.count("{"),t.count("}")); bad=1
sys.exit(bad)
PY
[ $? -ne 0 ] && f=1
# TEST-24: Jede Datei in src/js und src/css muss in REIHENFOLGE.json stehen (sonst fehlt sie still im Ergebnis), und jeder Eintrag muss existieren.
/usr/bin/python3 -I - <<'PY'
import json,glob,os,sys
folge=json.load(open("src/REIHENFOLGE.json",encoding="utf-8"))
drin=set(folge); bad=0
for p in sorted(glob.glob("src/js/*.js")+glob.glob("src/css/*.css")):
    r=os.path.relpath(p,"src").replace(os.sep,"/")
    if r not in drin: print("REIHENFOLGE: fehlt:",r); bad=1
for r in folge:
    if not os.path.isfile(os.path.join("src",r)): print("REIHENFOLGE: Datei gibt es nicht:",r); bad=1
if len(folge)!=len(drin): print("REIHENFOLGE: doppelte Einträge"); bad=1
sys.exit(bad)
PY
[ $? -ne 0 ] && f=1
# NX-03: direkte .bloecke-Zugriffe ausserhalb der Zugriffsdatei (06b-story.js) dürfen nie mehr werden. Grundwert: werkzeuge/q01/bloecke-grundwert.txt
# (erste Zeile «SUMME n», danach je Datei «datei n»). Neu schreiben nach einer Umstellung: BLOECKE_GRUNDWERT_SCHREIBEN=1 sh pruefen.sh
/usr/bin/python3 -I - <<'PY'
import re,glob,os,sys
GW="werkzeuge/q01/bloecke-grundwert.txt"
jetzt={}
for p in sorted(glob.glob("src/js/*.js")):
    if os.path.basename(p)=="06b-story.js": continue
    z=[(i+1,l.rstrip()) for i,l in enumerate(open(p,encoding='utf-8')) if re.search(r'\.bloecke\b',l)]
    n=sum(len(re.findall(r'\.bloecke\b',l)) for _,l in z)
    if n: jetzt[os.path.basename(p)]=(n,z)
summe=sum(v[0] for v in jetzt.values())
if os.environ.get("BLOECKE_GRUNDWERT_SCHREIBEN")=="1":
    open(GW,"w",encoding='utf-8').write("SUMME %d\n"%summe+"".join("%s %d\n"%(k,jetzt[k][0]) for k in sorted(jetzt)))
    print("BLOECKE: Grundwert geschrieben:",summe)
try:
    alt=open(GW,encoding='utf-8').read().split("\n")
    base=int(alt[0].split()[1]); je={l.split()[0]:int(l.split()[1]) for l in alt[1:] if l.strip()}
except Exception as e:
    print("BLOECKE: Grundwert fehlt oder ist unlesbar (%s)"%GW); sys.exit(1)
if summe>base:
    print("BLOECKE: direkte .bloecke-Zugriffe gestiegen: %d statt %d. Neue Stellen bitte über LW.rahmenBloecke(rahmen) lesen (Schreiben: Kopie ändern, dann r.bloecke = n)."%(summe,base))
    for k in sorted(jetzt):
        if jetzt[k][0]>je.get(k,0):
            print("  %s: %d statt %d"%(k,jetzt[k][0],je.get(k,0)))
            for i,l in jetzt[k][1][:12]: print("    %s:%d: %s"%(k,i,l.strip()[:110]))
    sys.exit(1)
if summe<base:
    print("BLOECKE: Hinweis: nur noch %d direkte .bloecke-Zugriffe (Grundwert %d). Grundwert senken: BLOECKE_GRUNDWERT_SCHREIBEN=1 sh pruefen.sh"%(summe,base))
else:
    print("BLOECKE: direkte .bloecke-Zugriffe ausserhalb 06b-story.js: %d (Grundwert %d)"%(summe,base))
PY
[ $? -ne 0 ] && f=1
/usr/bin/python3 -I bauen.py || f=1
# BUG-33: Testkopie sauber aus neu/ (index.html mit lib/, schriften/, material/), nicht aus original/
if [ -n "$1" ]; then
  { rm -rf "$1/neu" && mkdir -p "$1" && cp -R neu "$1/neu"; } || { echo "TESTKOPIE: konnte nicht nach $1/neu kopieren"; f=1; }
fi
if [ -d src-original ]; then echo "geänderte Dateien: $(diff -rq src-original src | wc -l | tr -d ' ')"; else echo "geänderte Dateien: kein Vergleich (Ordner src-original fehlt)"; fi
if [ "$LW_TESTS" = "1" ]; then LW_KEIN_BAU=1 sh tests/alle.sh || f=1; fi
exit $f

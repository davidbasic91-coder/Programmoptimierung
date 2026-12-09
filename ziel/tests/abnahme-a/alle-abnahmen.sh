#!/bin/sh
# Fährt alle Abnahme-Skripte pruef-*.js dieses Ordners nacheinander (nie gleichzeitig)
# gegen eine gebaute index.html und gibt eine Übersicht aus. tippen-gross.js ist keine
# Abnahme und läuft nicht mit (es heisst nicht pruef-*.js).
#
# Aufruf:  sh alle-abnahmen.sh <pfad-zu>/neu/index.html [paket ...]
#   ohne Paketliste laufen alle Pakete, sonst nur die genannten (Paketname = pruef-<paket>.js, z. B. u2c).
# Umgebung (alle freiwillig):
#   LW_LOGS     Ordner für die Logdateien, je Paket <paket>.log (Standard: neuer mktemp-Ordner)
#   LW_ZEITGRENZE  Zeitgrenze je Paket in Sekunden (Standard 600), nur wirksam, wenn `timeout` vorhanden ist
#   NODE_PATH   wird nur gesetzt, wenn leer (dann /opt/node-tools/node_modules)
# Exit 0 nur, wenn alle gelaufenen Pakete grün sind; 1 = mindestens eines rot oder abgestürzt; 2 = falscher Aufruf.
#
# Ein Paket gilt als grün, wenn sein Exit-Code 0 ist UND keine Prüfzeile mit «ROT» oder «FEHLER» beginnt.
# Gezählt werden nur Zeilen am Zeilenanfang («ok …», «ROT …», «FEHLER …»); eingerückte Unterzeilen (pruef-f1.js)
# zählen nicht doppelt. «info»-Zeilen werden nicht gezählt.

hier=$(cd "$(dirname "$0")" && pwd) || exit 2

if [ $# -lt 1 ]; then
  echo "Aufruf: sh alle-abnahmen.sh <pfad-zu>/neu/index.html [paket ...]" >&2
  exit 2
fi
ziel=$1
shift
case $ziel in
  http://*|https://*) ;;
  *)
    if [ ! -f "$ziel" ]; then
      echo "Datei nicht gefunden: $ziel" >&2
      exit 2
    fi
    # absoluter Pfad, damit der Ordnerwechsel nichts verändert
    ziel=$(cd "$(dirname "$ziel")" && pwd)/$(basename "$ziel")
    ;;
esac

command -v node >/dev/null 2>&1 || { echo "node nicht gefunden" >&2; exit 2; }

# Die Skripte sollen nicht neu bauen, sondern genau diese Datei prüfen.
LW_KEIN_BAU=1
export LW_KEIN_BAU
if [ -z "${NODE_PATH:-}" ]; then
  NODE_PATH=/opt/node-tools/node_modules
  export NODE_PATH
fi

if [ -z "${LW_LOGS:-}" ]; then
  LW_LOGS=$(mktemp -d "${TMPDIR:-/tmp}/lw-abnahmen.XXXXXX") || exit 2
else
  mkdir -p "$LW_LOGS" || exit 2
fi

grenze=${LW_ZEITGRENZE:-600}
if command -v timeout >/dev/null 2>&1; then
  mit_grenze=1
else
  mit_grenze=0
fi

# Paketliste: Argumente oder alle pruef-*.js (alphabetisch, wie die Shell sie liefert)
if [ $# -gt 0 ]; then
  pakete=$*
else
  pakete=
  for d in "$hier"/pruef-*.js; do
    [ -f "$d" ] || continue
    n=$(basename "$d" .js)
    pakete="$pakete ${n#pruef-}"
  done
fi

# Unbekannte Paketnamen vor dem Start melden, damit nicht erst nach Stunden etwas auffällt
for p in $pakete; do
  if [ ! -f "$hier/pruef-$p.js" ]; then
    echo "Unbekanntes Paket: $p (keine Datei pruef-$p.js in $hier)" >&2
    exit 2
  fi
done

echo "Abnahmen gegen: $ziel"
echo "Logs in:        $LW_LOGS"
if [ "$mit_grenze" = 1 ]; then
  echo "Zeitgrenze:     $grenze s je Paket"
else
  echo "Zeitgrenze:     keine (timeout nicht vorhanden)"
fi
echo
printf '%-8s %-8s %5s %5s %8s %5s\n' PAKET ERGEBNIS GRUEN ROT ZEIT EXIT

n_pakete=0
n_gruen=0
sum_ok=0
sum_rot=0
rote_pakete=
t_gesamt0=$(date +%s)

for p in $pakete; do
  log="$LW_LOGS/$p.log"
  t0=$(date +%s)
  # Absturz oder Hänger eines Skripts bricht den Lauf nicht ab: der Exit-Code wird nur gelesen.
  # Standard-Eingabe aus /dev/null, damit kein Skript auf Eingaben wartet.
  if [ "$mit_grenze" = 1 ]; then
    timeout -k 15 "$grenze" node "$hier/pruef-$p.js" "$ziel" </dev/null >"$log" 2>&1
  else
    node "$hier/pruef-$p.js" "$ziel" </dev/null >"$log" 2>&1
  fi
  code=$?
  t1=$(date +%s)
  dauer=$((t1 - t0))

  n_ok=$(grep -aEc '^ok([[:space:]]|$)' "$log")
  n_rot=$(grep -aEc '^(ROT|FEHLER)([[:space:]]|$)' "$log")

  if [ "$code" -eq 0 ] && [ "$n_rot" -eq 0 ]; then
    erg=gruen
  else
    erg=ROT
  fi
  hinweis=
  case $code in
    124|137) hinweis="  (Zeitgrenze erreicht, Lauf abgebrochen)" ;;
    2) hinweis="  (Prüfung selbst gescheitert)" ;;
    0) [ "$n_rot" -gt 0 ] && hinweis="  (Exit 0, aber ROT-Zeilen im Log)" ;;
    *) [ "$n_rot" -eq 0 ] && hinweis="  (Exit $code ohne ROT-Zeile, vermutlich Absturz, Log lesen)" ;;
  esac
  [ "$code" -eq 0 ] && [ "$n_ok" -eq 0 ] && [ "$n_rot" -eq 0 ] && { erg=ROT; hinweis="  (keine Prüfzeile erkannt)"; }

  printf '%-8s %-8s %5s %5s %7ss %5s%s\n' "$p" "$erg" "$n_ok" "$n_rot" "$dauer" "$code" "$hinweis"

  n_pakete=$((n_pakete + 1))
  sum_ok=$((sum_ok + n_ok))
  sum_rot=$((sum_rot + n_rot))
  if [ "$erg" = gruen ]; then
    n_gruen=$((n_gruen + 1))
  else
    rote_pakete="$rote_pakete $p"
  fi
done

t_gesamt=$(( $(date +%s) - t_gesamt0 ))
echo
if [ "$n_gruen" -eq "$n_pakete" ]; then
  echo "GESAMT: alle $n_pakete Pakete grün | $sum_ok grüne Prüfzeilen, $sum_rot rote | ${t_gesamt}s | Logs: $LW_LOGS"
  exit 0
fi
echo "GESAMT: $n_gruen von $n_pakete Paketen grün, rot:$rote_pakete | $sum_ok grüne Prüfzeilen, $sum_rot rote | ${t_gesamt}s | Logs: $LW_LOGS"
exit 1

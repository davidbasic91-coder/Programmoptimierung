#!/usr/bin/env python3
"""Setzt src/ zu neu/index.html zusammen (Reihenfolge: src/REIHENFOLGE.json). Aufruf: /usr/bin/python3 -I bauen.py"""
import json,pathlib,hashlib,sys,shutil
W=pathlib.Path(__file__).resolve().parent
src=W/"src"; folge=json.loads((src/"REIHENFOLGE.json").read_text(encoding="utf-8"))
teile=[(src/r).read_text(encoding="utf-8") for r in folge]
# TEST-24: Dateien, die nicht in REIHENFOLGE.json stehen, fehlen im Ergebnis. Das wird gemeldet (sh pruefen.sh bricht dann ab).
fehlt=[p.relative_to(src).as_posix() for p in sorted(list((src/"js").glob("*.js"))+list((src/"css").glob("*.css"))) if p.relative_to(src).as_posix() not in set(folge)]
for r in fehlt: print("WARNUNG: nicht in REIHENFOLGE.json, fehlt im Ergebnis:",r,file=sys.stderr)
js="\n".join(t for r,t in zip(folge,teile) if r.startswith("js/"))
if "</script" in js.lower(): sys.exit("FEHLER: '</script' kommt im JavaScript vor.")
html="\n".join(teile).encode("utf-8")
ziel=W/"neu"; ziel.mkdir(exist_ok=True)
(ziel/"index.html").write_bytes(html)
for d in ("lib","schriften"):
    if not (ziel/d).exists(): shutil.copytree(W/"original"/d, ziel/d)
# Runde 2: neue Bibliotheken und Material-Nebendateien mitnehmen
for f in sorted((W/"lib-neu").glob("*")) if (W/"lib-neu").exists() else []:
    if f.is_file() and not f.name.startswith("."): shutil.copy2(f, ziel/"lib"/f.name)
for f in sorted((W/"schriften-neu").rglob("*")) if (W/"schriften-neu").exists() else []:
    if f.is_file() and not f.name.startswith("."):
        z=ziel/"schriften"/f.relative_to(W/"schriften-neu"); z.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(f,z)
if (W/"material").exists():
    if (ziel/"material").exists(): shutil.rmtree(ziel/"material")
    shutil.copytree(W/"material", ziel/"material", ignore=shutil.ignore_patterns(".DS_Store"))
    # Verzeichnis aus den Teilstuecken zusammensetzen
    pak=[]
    for f in sorted((W/"material-bau"/"verzeichnis").glob("*.json")): pak+=json.loads(f.read_text(encoding="utf-8"))
    (ziel/"material"/"verzeichnis.json").write_text(json.dumps({"v":1,"pakete":pak},ensure_ascii=False,separators=(",",":")),encoding="utf-8")
print(len(html),"Bytes",hashlib.sha256(html).hexdigest())

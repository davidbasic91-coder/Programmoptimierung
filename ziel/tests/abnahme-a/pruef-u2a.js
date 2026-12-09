// Abnahmeprüfung von A für Paket U2a (docs/SPEC-runde-2.md, Abschnitt «Paket U2a»: Tabellen mit verbundenen Zellen), Fund UX-09.
// Ergebnis: je Ja/Nein-Kriterium eine Zeile «ok» oder «ROT» mit Messwerten. Exit 0 = alle grün, 1 = mindestens eine Zeile ROT oder FEHLER,
// 2 = Prüfung konnte gar nicht starten (Ziel, Browser).
//
// Aufruf:  LW_KEIN_BAU=1 node tests/abnahme-a/pruef-u2a.js <pfad>/neu/index.html     (Playwright: bei Bedarf NODE_PATH=/opt/node-tools/node_modules)
//   ohne Argument: baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL (http…) wird das Programm unter der Adresse geprüft.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=U2a-3 (nur diese Zeile; mehrere mit Komma).
// Die Datei wird über einen eigenen kleinen HTTP-Server (Node) ausgeliefert, der Ordner neben index.html (lib/, schriften/) mit. Nichts wird installiert.
//
// Probetabelle (wie in der SPEC): 3 Zeilen × 3 Spalten, Zellen mit Text als Marke.
//   Zeile 0:  K (cs 3)  | weg | weg
//   Zeile 1:  A (rs 2)  | B   | C
//   Zeile 2:  weg       | D   | E        (kopfzeilen 0)
// Sie wird im Dokumentmodell mit LW.aendern in ein neues Dokument gesetzt (Block typ «tabelle» mit spalten, zeilen[r][c] = { html, cs, rs } bzw. { weg: true };
// so liest es auch 10-editor.js, gelesen: leseTabelle/zeichneTabelle). Die Schreibmarke kommt durch einen echten Klick in die Zelle; geht der nicht,
// durch LW.editor.setzeAuswahl (Messwert nennt es). Befehle laufen über LW.fuehreAus(<Befehls-ID>), dem Weg von Band, Kontextmenü und ⌘K.
//
// Die Zeilen (in der Reihenfolge der Prüfkriterien der SPEC) und was sie messen. Alle Zeilen gelten UX-09. Jede läuft in eigenem Browser-Kontext.
//  U2a-1  «Spalte rechts einfügen» in Spalte 1 (Schreibmarke in B). Grün = Befehl ist aktiv, Kopfzelle cs 4, jede Zeile 4 Einträge, spalten.length 4,
//         Matrix ohne Fehler (Invariante, Ziel 2), gezeichnete Tabelle = Modell (Zellen mit Zeile/Spalte/colSpan/rowSpan, aus dem DOM errechnet).
//  U2a-2  «Spalte löschen» in Spalte 1. Grün = Kopfzelle cs 2, keine Zeile mit mehr oder weniger Einträgen als spalten (2), Matrix ok, Zeichnung = Modell.
//  U2a-3  «Zeile darunter einfügen» in Zeile 1 (innerhalb der Verbindung von A). Grün = A hat rs 3, die neue Zeile 2 hat in Spalte 0 eine weg-Zelle und in
//         Spalte 1 und 2 normale Zellen (nicht weg, cs 1, rs 1), 4 Zeilen, Matrix ok, Zeichnung = Modell.
//  U2a-4  «Zeile darunter einfügen» in Zeile 2 (ausserhalb der Verbindung). Grün = A behält rs 2, neue letzte Zeile nur normale Zellen, 4 Zeilen, Matrix ok.
//  U2a-5  «Zeile löschen» in Zeile 1. Grün = 2 Zeilen, die Zelle A steht weiter in Zeile 1 Spalte 0 mit rs 1 (nicht weg), Kopfzelle bleibt cs 3, Matrix ok.
//  U2a-6  Auf der Probetabelle: LW.befehlAktiv('tabelle.sortieren-auf'), '…sortieren-ab' und 'tabelle.teilen' liefern je einen Text (nicht true) und der
//         Text enthält «Sortieren geht nur ohne verbundene Zellen». (Der Satz «Zeilen und Spalten kannst du ändern.» aus Ziel 3 steht nur im Messwert.)
//  U2a-7  Je Operation der Fünf (Spalte rechts, Spalte löschen, Zeile unten in Zeile 1, Zeile unten in Zeile 2, Zeile löschen; je frischer Kontext):
//         Die Operation wirkt (Form wie U2a-1 bis 5), genau 1 neuer Schritt in LW.verlaufStand().rueck, Word-Export (LW.docxExport.erzeuge) liefert ein
//         document.xml, das als XML parst, mit einer Tabelle, deren Zeilenzahl und tblGrid zum Modell passen und in dem die Summe der gridSpan je
//         <w:tr> (Zelle ohne gridSpan = 1) der Spaltenzahl entspricht; PDF-Export (LW.pdf.erzeuge) liefert Bytes mit Kopf «%PDF-» ohne Ausnahme;
//         1 × LW.rueckgaengig() stellt die Ausgangstabelle her (Vergleich der normalisierten Tabelle als JSON: Text, cs, rs, weg, spalten, kopfzeilen).
//  U2a-8  Tabelle OHNE verbundene Zellen (3×3, Spalte 1 mit c, a, b): die Befehle zeile-oben, zeile-unten, zeile-loeschen, spalte-links, spalte-rechts,
//         spalte-loeschen, sortieren-auf, sortieren-ab, teilen sind aktiv (true); die Reihenfolge Sortieren aufsteigend, dann Zeile unten (4 Zeilen),
//         Zeile oben (5), Zeile löschen (4), Spalte rechts (4 Spalten), Spalte links (5), Spalte löschen (4) ergibt je die erwartete Form, jede Zeile
//         so lang wie spalten, keine cs/rs > 1, Spalte 1 sortiert a, b, c. Das ist der Teil «verhalten sich wie vorher», soweit er messbar ist.
//
//  U2a-JS Zusatzzeile am Schluss (zählt für den Exit-Code): 0 pageerror über alle Zeilen des Laufs (auch Zusatzzeilen), mit den ersten drei Fehlertexten.
//
// Zusatzzeilen (zählen NICHT für den Exit-Code, kein Ja/Nein-Kriterium der SPEC; nur Messwert):
//  Z-4    Ziel 4 «keine neuen Befehle Zellen verbinden/trennen»: Zahl der Befehle tabelle.* (Stand main, gelesen: 16) und kein Befehl mit verbind/trenn/
//         zusammenf/merge in ID oder Titel unter tabelle.* oder zelle*. Dazu die Zahl der Knöpfe in #lw-band bei Schreibmarke in der Tabelle (zum Vergleich mit main).
//  Z-Rand «Spalte rechts einfügen» in der LETZTEN Spalte (Spalte 2, am rechten Rand der Kopfzelle): Wort-Regel «ausserhalb = normale neue Zelle» wird
//         eng gelesen: Kopfzelle bleibt cs 3, neue Spalte hat in Zeile 0 eine normale Zelle. Das ist eine Deutung der SPEC (nicht ausdrücklich geregelt).
//
// Annahmen zu Namen (Oberfläche, die es heute schon gibt, gelesen in 30-tabellen.js und 10-editor.js auf main):
//  - Befehls-IDs tabelle.spalte-rechts, tabelle.spalte-loeschen, tabelle.zeile-unten, tabelle.zeile-loeschen, tabelle.sortieren-auf, tabelle.sortieren-ab,
//    tabelle.teilen (und tabelle.zeile-oben, tabelle.spalte-links). Das Paket ändert Befehls-IDs nicht (UMBAU-REGELN). Zellmodell { html, cs, rs } und { weg: true }.
//  - Gezeichnete Tabelle: <table class="lw-tabelle" data-block="<Block-ID>"> in #lw-seiten, Zellen td/th mit colSpan/rowSpan.
//  - Es werden KEINE neuen Namen vorausgesetzt: Das Paket bringt laut SPEC keine neuen Bedienelemente und keine neuen Befehle.
//  - Der Satz in U2a-6 wird als Teilzeichenkette «Sortieren geht nur ohne verbundene Zellen» gesucht (Wortlaut des Kriteriums; Punkt am Ende nicht verlangt).
//
// Grenzen (nicht geprüft, bewusst):
//  - Die Schreibmarke steht in den Zellen B und D, nie in der verbundenen Zelle selbst und nie in einer verdeckten Zelle. Befehle bei Schreibmarke in K oder A
//    (Spalte/Zeile löschen genau an der verbundenen Zelle) sind nicht Teil der SPEC-Kriterien und werden nicht gemessen.
//  - U2a-7 prüft die Struktur von Word (gridSpan/Tabelle) und die Gültigkeit des PDF, nicht das Aussehen. vMerge-Fortsetzungszellen werden nicht einzeln gezählt;
//    sie sind in der Summe je Zeile enthalten, wenn der Export sie schreibt (sonst ROT). Ob Word die Datei öffnet, ist nicht geprüft (MANUELL, s. u.).
//    Fällt der PDF-Export aus einem Grund aus, der nicht an der Tabelle liegt (z. B. BUG-16, Schriften), ist U2a-7 ROT; der Messwert nennt dann die Ausnahme.
//  - U2a-8 ersetzt NICHT «die vorhandenen Tests grün»: Dafür von Hand `sh tests/alle.sh` und `LW_TESTS=1 sh pruefen.sh` in ziel/ laufen lassen.
//  - Modell-Unit-Tests (tests/privat/test-tabellen-verbunden.js) und der Browser-Test des Pakets (test-u2a.js) sind Sache des Pakets, nicht dieses Skripts.
//  - Sortieren und Teilen werden nur auf «gesperrt mit Grund» geprüft, nicht ausgeführt (sie wären gesperrt). Kopfzeile wiederholen heisst hier tabelle.teilen.
//  - Tabellen in verketteten Rahmen, auf Folien (Präsentation) und mit Kopfzeile (kopfzeilen > 0) sind nicht gemessen. Auch nicht: Tab-Sprung durch verbundene Zellen,
//    Zellformate (Füllung, Linien) beim Einfügen in eine verbundene Zelle, Import aus Word mit verbundenen Zellen (hier wird die Tabelle direkt im Modell gebaut).
//  - Das Hinweis-Toast beim Sperren (Meldungstext) wird nur in U2a-6 über LW.befehlAktiv gelesen, nicht über die Oberfläche (Tooltip des gesperrten Knopfs).
//  MANUELL (einmal vor der Freigabe, Mac): 1) Eine Word-Datei mit verbundenen Zellen übernehmen, Schreibmarke in eine Zelle, im Reiter «Tabelle» Zeile/Spalte
//    einfügen und löschen: Tabelle sieht richtig aus, keine Lücken, ⌘Z stellt her. 2) Tabelle als Word speichern und in Word öffnen: verbundene Zellen
//    stimmen. 3) Mit Maus- und Tastaturweg (Rechtsklick, ⌘K) dieselben Befehle auslösen. 4) Sortieren aufsteigend bei verbundener Tabelle: verständliche Meldung.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* ---------- Ziel: URL, Datei oder gebautes neu/index.html ---------- */
const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
function dienen(wurzel) {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const datei = path.join(wurzel, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!datei.startsWith(wurzel)) { res.writeHead(403); res.end(); return; }
      fs.readFile(datei, (e, b) => {
        if (e) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' }); res.end(b);
      });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}
async function ziel() {
  const arg = process.argv[2];
  if (arg && /^https?:\/\//.test(arg)) return { url: arg, close() {}, bau: 'URL ' + arg };
  let wurzel, name = 'index.html', bau;
  if (arg) {
    const f = path.resolve(arg);
    if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; }
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* Alle Seitenfehler (pageerror) über den ganzen Lauf, aus allen Browser-Kontexten; Auswertung in der Zeile «U2a-JS» am Schluss. */
const SEITENFEHLER = [];
/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfzeile) ---------- */
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 300); t.jsFehler.push(x); SEITENFEHLER.push(x); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 50 });
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  return t;
}

/* ---------- Hilfen, die in der Seite laufen (window.__P) ---------- */
function seitenHilfen() {
  var P = window.__P = {};
  P.tb = function () { var f = window.__tbId && LW.block(window.__tbId); return f && f.block && f.block.typ === 'tabelle' ? f.block : null; };
  /* Normalisierte Tabelle: Zellen als { w } oder { t, cs, rs } */
  P.norm = function (b) {
    return {
      kopf: b.kopfzeilen || 0, sp: (b.spalten || []).slice(),
      z: (b.zeilen || []).map(function (z) {
        return z.map(function (c) { return !c ? { n: true } : c.weg ? { w: true } : { t: LW.textAus(c.html || '').replace(/\s+/g, ' ').trim(), cs: Math.max(1, c.cs || 1), rs: Math.max(1, c.rs || 1) }; });
      })
    };
  };
  /* Matrix-Probleme (Invariante, Ziel 2): Zeilenlänge, Überlappung, ragende Zellen, verwaiste weg-Zellen */
  P.probleme = function (b) {
    var pr = [], n = (b.spalten || []).length, rz = (b.zeilen || []).length, cover = [], r, c;
    for (r = 0; r < rz; r++) { cover[r] = []; if (b.zeilen[r].length !== n) pr.push('Zeile ' + r + ' hat ' + b.zeilen[r].length + ' statt ' + n + ' Einträge'); }
    for (r = 0; r < rz; r++) for (c = 0; c < b.zeilen[r].length; c++) {
      var z = b.zeilen[r][c];
      if (!z) { pr.push('leerer Eintrag (' + r + ',' + c + ')'); continue; }
      if (z.weg) continue;
      var cs = Math.max(1, z.cs || 1), rs = Math.max(1, z.rs || 1);
      if (c + cs > n || r + rs > rz) pr.push('Zelle (' + r + ',' + c + ') ragt über den Rand (cs ' + cs + ', rs ' + rs + ')');
      for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) {
        if (r + dr >= rz || c + dc >= n) continue;
        if (cover[r + dr][c + dc]) pr.push('Überlappung bei (' + (r + dr) + ',' + (c + dc) + ')');
        cover[r + dr][c + dc] = (dr || dc) ? 'x' : 'o';
      }
    }
    for (r = 0; r < rz; r++) for (c = 0; c < b.zeilen[r].length; c++) {
      var e = b.zeilen[r][c];
      if (e && e.weg && cover[r][c] !== 'x') pr.push('verwaiste weg-Zelle (' + r + ',' + c + ')');
      if (e && !e.weg && cover[r][c] === 'x') pr.push('Zelle (' + r + ',' + c + ') liegt unter einer anderen');
    }
    return pr;
  };
  P.sigM = function (b) {
    var o = [];
    b.zeilen.forEach(function (z, r) { z.forEach(function (c, i) { if (c && !c.weg) o.push(r + ',' + i + ',' + Math.max(1, c.cs || 1) + ',' + Math.max(1, c.rs || 1) + ',' + LW.textAus(c.html || '').replace(/\s+/g, ' ').trim()); }); });
    return o;
  };
  /* Aus der gezeichneten Tabelle (DOM) dieselben Angaben errechnen: Belegungsraster wie ein Browser */
  P.dom = function () {
    var t = document.querySelector('#lw-seiten table.lw-tabelle[data-block="' + window.__tbId + '"]');
    if (!t) return null;
    var belegt = [], o = [], breite = 0;
    Array.prototype.forEach.call(t.rows, function (tr, r) {
      belegt[r] = belegt[r] || []; var c = 0;
      Array.prototype.forEach.call(tr.cells, function (zelle) {
        while (belegt[r][c]) c++;
        var cs = zelle.colSpan || 1, rs = zelle.rowSpan || 1;
        o.push(r + ',' + c + ',' + cs + ',' + rs + ',' + zelle.textContent.replace(/\s+/g, ' ').trim());
        for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) { belegt[r + dr] = belegt[r + dr] || []; belegt[r + dr][c + dc] = true; }
        c += cs; breite = Math.max(breite, c);
      });
    });
    return { sig: o, zeilen: t.rows.length, spalten: breite };
  };
  P.gleich = function () { var b = P.tb(), d = P.dom(); return !!(b && d && P.sigM(b).join('|') === d.sig.join('|') && d.zeilen === b.zeilen.length); };
}

/* Probetabellen (Modell). verbunden: siehe Kopfkommentar. einfach: 3×3 ohne Verbindung, Spalte 1 = c, a, b. */
function modellVerbunden() {
  var z = function (t, cs, rs) { return { html: t, cs: cs || 1, rs: rs || 1 }; };
  return { kopfzeilen: 0, spalten: [1, 1, 1], zeilen: [[z('K', 3, 1), { weg: true }, { weg: true }], [z('A', 1, 2), z('B'), z('C')], [{ weg: true }, z('D'), z('E')]] };
}
function modellEinfach() {
  var z = function (t) { return { html: t, cs: 1, rs: 1 }; };
  return { kopfzeilen: 0, spalten: [1, 1, 1], zeilen: [[z('p'), z('c'), z('q')], [z('r'), z('a'), z('s')], [z('u'), z('b'), z('v')]] };
}

/* Neues Dokument über die Oberfläche, Probetabelle ins Modell, Schreibmarke in Zelle (r,c). */
async function herstelle(t, titel, art, zelle) {
  await H.neuesDokumentUeberOberflaeche(t, titel);
  await t.lw(seitenHilfen);
  const roh = art === 'einfach' ? modellEinfach() : modellVerbunden();
  const eingefuegt = await t.lw(m => {
    var id = LW.neueId('b'); window.__tbId = id;
    try {
      LW.aendern('Probetabelle', function (d) {
        var st = Object.values(d.stories || {})[0];
        if (!st) throw new Error('keine Story');
        st.bloecke = [Object.assign({ id: id, typ: 'tabelle' }, m), LW.neuerBlock('standard', 'Schluss')];
      });
    } catch (e) { return 'LW.aendern: ' + String(e && e.message || e); }
    return null;
  }, roh);
  if (eingefuegt) throw new Error('Lage nicht hergestellt: Probetabelle liess sich nicht ins Modell setzen (' + eingefuegt + ').');
  await t.warte(() => window.__P.tb() && window.__P.dom() && window.__P.gleich(), null, 15000)
    .catch(() => { throw new Error('Lage nicht hergestellt: die Probetabelle erscheint nicht oder anders gezeichnet als im Modell (Modell ' + JSON.stringify(roh.zeilen.length) + ' Zeilen).'); });
  const dom = await t.lw(() => __P.dom());
  if (art !== 'einfach' && !(dom.sig.indexOf('0,0,3,1,K') >= 0 && dom.sig.indexOf('1,0,1,2,A') >= 0)) throw new Error('Lage nicht hergestellt: die Tabelle zeigt K (colSpan 3) und A (rowSpan 2) nicht verbunden. Gezeichnet: ' + dom.sig.join(' ; '));
  return waehle(t, zelle[0], zelle[1]);
}
/* Schreibmarke in die Zelle (r,c) des Modells: echter Klick auf die gezeichnete Zelle; sonst setzeAuswahl. Rückgabe: Weg als Text. */
async function waehle(t, r, c) {
  const markiert = await t.lw(a => {
    var tab = document.querySelector('#lw-seiten table.lw-tabelle[data-block="' + window.__tbId + '"]'); if (!tab) return false;
    var belegt = [], ziel = null;
    Array.prototype.forEach.call(tab.rows, function (tr, zr) {
      belegt[zr] = belegt[zr] || []; var sp = 0;
      Array.prototype.forEach.call(tr.cells, function (zelle) {
        while (belegt[zr][sp]) sp++;
        var cs = zelle.colSpan || 1, rs = zelle.rowSpan || 1;
        if (zr === a.r && sp === a.c) ziel = zelle;
        for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) { belegt[zr + dr] = belegt[zr + dr] || []; belegt[zr + dr][sp + dc] = true; }
        sp += cs;
      });
    });
    document.querySelectorAll('[data-pruef-zelle]').forEach(x => x.removeAttribute('data-pruef-zelle'));
    if (!ziel) return false; ziel.setAttribute('data-pruef-zelle', '1'); return true;
  }, { r, c });
  const stimmt = () => t.lw(a => { var s = LW.editor.auswahl().inTabelle; return !!(s && s.blockId === window.__tbId && s.zeile === a.r && s.spalte === a.c); }, { r, c });
  let weg = 'Klick';
  if (markiert) {
    await t.page.locator('[data-pruef-zelle="1"]').first().click().catch(() => {});
    await t.warte(a => { var s = LW.editor.auswahl().inTabelle; return !!(s && s.zeile === a.r && s.spalte === a.c); }, { r, c }, 2500).catch(() => {});
  }
  if (!(await stimmt())) {
    weg = 'setzeAuswahl';
    await t.lw(a => { var o = { block: window.__tbId, zelle: [a.r, a.c], pos: 0 }; LW.editor.setzeAuswahl({ a: o, b: o }); }, { r, c });
    await t.warte(a => { var s = LW.editor.auswahl().inTabelle; return !!(s && s.zeile === a.r && s.spalte === a.c); }, { r, c }, 4000).catch(() => {});
  }
  if (!(await stimmt())) throw new Error('Lage nicht hergestellt: Schreibmarke lässt sich nicht in die Zelle (' + r + ',' + c + ') der Tabelle setzen.');
  return weg;
}

/* Zustand lesen: normalisiertes Modell, Matrixprobleme, gezeichnet = Modell */
async function zustand(t, warteGezeichnet) {
  let gleich = true;
  if (warteGezeichnet) gleich = await t.warte(() => window.__P.gleich(), null, 6000).then(() => true, () => false);
  return t.lw(() => { var b = __P.tb(); if (!b) return { fehlt: true }; return { n: __P.norm(b), pr: __P.probleme(b), gleich: __P.gleich(), dom: __P.dom() }; })
    .then(s => Object.assign(s, { gleich: s.gleich && gleich }));
}
/* Befehl ausführen, wie das Band es tut. */
async function befehl(t, id) {
  const r = await t.lw(async id => {
    var v0 = LW.verlaufStand().rueck, aktiv = LW.befehlAktiv(id), erg;
    try { erg = await LW.fuehreAus(id); } catch (e) { return { aktiv: aktiv === true ? true : String(aktiv), ausnahme: String(e && e.message || e).slice(0, 120) }; }
    var toasts = Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.trim().slice(0, 160));
    return { aktiv: aktiv === true ? true : String(aktiv), erg: erg === undefined ? null : !!erg, schritte: LW.verlaufStand().rueck - v0, toasts: toasts };
  }, id);
  return r;
}

/* ---------- Die fünf Operationen mit ihrer Erwartung ---------- */
const sp = s => s.n.sp.length;
const normal = c => c && !c.w && c.cs === 1 && c.rs === 1;
const OPS = {
  'spalte-rechts': { befehl: 'tabelle.spalte-rechts', zelle: [1, 1], pruefe: s => {
    const k = s.n.z[0] && s.n.z[0][0], lang = s.n.z.map(z => z.length);
    return { ok: !!k && k.cs === 4 && lang.every(l => l === 4) && sp(s) === 4, text: 'Kopfzelle cs ' + (k && k.cs) + ' (erwartet 4); Zeilenlängen ' + lang.join('/') + ' (erwartet 4/4/4); spalten.length ' + sp(s) + ' (erwartet 4)' };
  } },
  'spalte-loeschen': { befehl: 'tabelle.spalte-loeschen', zelle: [1, 1], pruefe: s => {
    const k = s.n.z[0] && s.n.z[0][0], lang = s.n.z.map(z => z.length);
    return { ok: !!k && k.cs === 2 && lang.every(l => l === sp(s)) && sp(s) === 2, text: 'Kopfzelle cs ' + (k && k.cs) + ' (erwartet 2); Zeilenlängen ' + lang.join('/') + ' bei spalten.length ' + sp(s) + ' (erwartet 2)' };
  } },
  'zeile-unten-1': { befehl: 'tabelle.zeile-unten', zelle: [1, 1], pruefe: s => {
    const z = s.n.z, a = z[1] && z[1][0], neu = z[2] || [];
    return { ok: z.length === 4 && !!a && a.rs === 3 && !!neu[0] && neu[0].w === true && normal(neu[1]) && normal(neu[2]), text: z.length + ' Zeilen (erwartet 4); A rs ' + (a && a.rs) + ' (erwartet 3); neue Zeile 2: ' + neu.map(c => c.w ? 'weg' : c.n ? 'leer' : 'normal' + (normal(c) ? '' : '(cs' + c.cs + ',rs' + c.rs + ')')).join(' / ') + ' (erwartet weg / normal / normal)' };
  } },
  'zeile-unten-2': { befehl: 'tabelle.zeile-unten', zelle: [2, 1], pruefe: s => {
    const z = s.n.z, a = z[1] && z[1][0], neu = z[3] || [];
    return { ok: z.length === 4 && !!a && a.rs === 2 && neu.length === 3 && neu.every(normal), text: z.length + ' Zeilen (erwartet 4); A rs ' + (a && a.rs) + ' (erwartet 2); neue letzte Zeile: ' + (neu.every(normal) && neu.length === 3 ? 'drei normale Zellen' : JSON.stringify(neu)) };
  } },
  'zeile-loeschen': { befehl: 'tabelle.zeile-loeschen', zelle: [1, 1], pruefe: s => {
    const z = s.n.z, a = z[1] && z[1][0], k = z[0] && z[0][0];
    return { ok: z.length === 2 && !!a && !a.w && a.t === 'A' && a.rs === 1 && !!k && k.cs === 3, text: z.length + ' Zeilen (erwartet 2); Zelle (1,0): ' + (a ? (a.w ? 'weg' : '«' + a.t + '» rs ' + a.rs) : '–') + ' (erwartet «A» rs 1); Kopfzelle cs ' + (k && k.cs) + ' (erwartet 3)' };
  } }
};
const mess = s => 'Matrix ' + (s.pr.length ? 'FEHLER «' + s.pr.slice(0, 2).join('; ') + '»' : 'ok') + ', gezeichnet ' + (s.gleich ? '= Modell' : '≠ Modell [DOM: ' + (s.dom ? s.dom.sig.join(' ; ') : 'keine Tabelle') + ']');

async function opLauf(browser, ziel, key, mitExport) {
  const op = OPS[key], t = await oeffne(browser, ziel.url);
  try {
    const weg = await herstelle(t, 'U2a ' + key, 'verbunden', op.zelle);
    await t.lw(() => LW.editor.syncAusDom());
    const vor = await zustand(t, true);
    const bef = await befehl(t, op.befehl);
    const s = await zustand(t, true);
    if (s.fehlt) throw new Error('Lage nicht hergestellt: die Tabelle ist nach dem Befehl nicht mehr im Dokument.');
    const e = op.pruefe(s);
    const ok = e.ok && !s.pr.length && s.gleich;
    let text = 'Befehl ' + (bef.aktiv === true ? 'aktiv' : 'GESPERRT «' + String(bef.aktiv).slice(0, 90) + '»') + '; ' + e.text + '; ' + mess(s);
    if (!mitExport) return { ok: ok && bef.aktiv === true, text: text + ' (Schreibmarke per ' + weg + ')' };
    // Export, Rückgängig (nur U2a-7)
    const ex = await t.lw(async () => {
      var out = { docx: null, pdf: null };
      try {
        var blob = await LW.docxExport.erzeuge(LW.zustand.doc), buf = await blob.arrayBuffer();
        await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(buf);
        var xml = await z.file('word/document.xml').async('string');
        var d = new DOMParser().parseFromString(xml, 'application/xml'), fehler = d.getElementsByTagName('parsererror').length;
        var tbls = d.getElementsByTagName('w:tbl'), res = { xmlOk: fehler === 0, tabellen: tbls.length };
        if (tbls.length) {
          var tb = tbls[0], grid = tb.getElementsByTagName('w:gridCol').length, summen = [];
          Array.prototype.forEach.call(tb.children, function (k) {
            if (k.tagName !== 'w:tr') return;
            var s = 0; Array.prototype.forEach.call(k.children, function (tc) {
              if (tc.tagName !== 'w:tc') return;
              var g = tc.getElementsByTagName('w:gridSpan')[0]; s += g ? parseInt(g.getAttribute('w:val'), 10) || 1 : 1;
            });
            summen.push(s);
          });
          res.grid = grid; res.summen = summen;
        }
        out.docx = res;
      } catch (e) { out.docx = { ausnahme: String(e && e.message || e).slice(0, 140) }; }
      try {
        var pdf = await LW.pdf.erzeuge(LW.zustand.doc), u8 = pdf instanceof Uint8Array ? pdf : new Uint8Array(pdf && pdf.buffer ? pdf.buffer : pdf);
        out.pdf = { kopf: String.fromCharCode.apply(null, u8.subarray(0, 5)), bytes: u8.length };
      } catch (e) { out.pdf = { ausnahme: String(e && e.message || e).slice(0, 140) }; }
      return out;
    });
    const nZeilen = s.n.z.length, nSp = s.n.sp.length, w = ex.docx || {};
    const docxOk = w.xmlOk === true && w.tabellen === 1 && w.grid === nSp && Array.isArray(w.summen) && w.summen.length === nZeilen && w.summen.every(x => x === nSp);
    const pdfOk = !!ex.pdf && ex.pdf.kopf === '%PDF-';
    // Rückgängig: genau ein Schritt, danach Ausgangstabelle
    if (bef.schritte >= 1) await t.lw(() => { LW.rueckgaengig(); });   // ohne Schritt gäbe es nichts rückgängig zu machen (sonst würde die Probetabelle selbst zurückgenommen)
    await t.warte(a => JSON.stringify(__P.norm(__P.tb())) === a, JSON.stringify(vor.n), 4000).catch(() => {});
    const nach = await zustand(t, true);
    const rueck = bef.schritte === 1 && !nach.fehlt && JSON.stringify(nach.n) === JSON.stringify(vor.n) && nach.gleich;
    text += '; Verlauf +' + bef.schritte + ' Schritt(e) (erwartet 1)' +
      '; Word: ' + (w.ausnahme ? 'Ausnahme «' + w.ausnahme + '»' : 'XML ' + (w.xmlOk ? 'ok' : 'UNGÜLTIG') + ', ' + w.tabellen + ' Tabelle(n), tblGrid ' + w.grid + ', gridSpan-Summe je Zeile [' + (w.summen || []).join(',') + '] (erwartet ' + nZeilen + ' Zeilen à ' + nSp + ')') +
      '; PDF: ' + (ex.pdf.ausnahme ? 'Ausnahme «' + ex.pdf.ausnahme + '»' : 'Kopf «' + ex.pdf.kopf + '», ' + ex.pdf.bytes + ' Bytes') +
      '; 1 × Rückgängig ' + (rueck ? 'stellt die Ausgangstabelle her' : 'stellt sie NICHT her');
    return { ok: ok && bef.aktiv === true && bef.schritte === 1 && docxOk && pdfOk && rueck, text, schlecht: !ok };
  } finally { await t.ctx.close(); }
}

/* ================= U2a-1 bis U2a-5 ================= */
const einzel = key => async (browser, z) => opLauf(browser, z, key, false);

/* ================= U2a-6 ================= */
async function u2a_6(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await herstelle(t, 'U2a-6 Sperre', 'verbunden', [1, 1]);
    const r = await t.lw(() => ['tabelle.sortieren-auf', 'tabelle.sortieren-ab', 'tabelle.teilen'].map(id => { var a = LW.befehlAktiv(id); return { id: id, text: a === true ? true : String(a) }; }));
    const satz = 'Sortieren geht nur ohne verbundene Zellen', ziel2 = 'Zeilen und Spalten kannst du ändern';
    const ok = r.every(x => typeof x.text === 'string' && x.text.indexOf(satz) >= 0);
    return { ok, text: r.map(x => x.id.replace('tabelle.', '') + ': ' + (x.text === true ? 'NICHT gesperrt' : (x.text.indexOf(satz) >= 0 ? 'gesperrt, Satz da' : 'gesperrt, aber ohne den Satz') + ' «' + x.text.slice(0, 120) + '»')).join(' | ') + ' | «' + ziel2 + '» in ' + r.filter(x => typeof x.text === 'string' && x.text.indexOf(ziel2) >= 0).length + ' von 3' };
  } finally { await t.ctx.close(); }
}

/* ================= U2a-7 ================= */
async function u2a_7(browser, z) {
  const teile = [];
  let alle = true;
  for (const key of Object.keys(OPS)) {
    let r;
    try { r = await opLauf(browser, z, key, true); }
    catch (e) { r = { ok: false, text: 'Prüfung gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 200) }; if (/^Lage nicht hergestellt/.test(String(e && e.message))) throw e; }
    alle = alle && r.ok;
    teile.push('[' + key + ': ' + (r.ok ? 'ok' : 'ROT') + ' ' + r.text + ']');
  }
  return { ok: alle, text: teile.join(' ') };
}

/* ================= U2a-8 ================= */
async function u2a_8(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await herstelle(t, 'U2a-8 Ohne Verbindung', 'einfach', [0, 1]);
    const ids = ['zeile-oben', 'zeile-unten', 'zeile-loeschen', 'spalte-links', 'spalte-rechts', 'spalte-loeschen', 'sortieren-auf', 'sortieren-ab', 'teilen'];
    const akt = await t.lw(ids => ids.filter(i => LW.befehlAktiv('tabelle.' + i) !== true), ids);
    const abfolge = [['sortieren-auf', 'Sortieren aufsteigend', s => ['a', 'b', 'c'].join() === s.n.z.map(r => r[1].t).join(), 3, 3],
      ['zeile-unten', 'Zeile darunter', null, 4, 3], ['zeile-oben', 'Zeile darüber', null, 5, 3], ['zeile-loeschen', 'Zeile löschen', null, 4, 3],
      ['spalte-rechts', 'Spalte rechts', null, 4, 4], ['spalte-links', 'Spalte links', null, 4, 5], ['spalte-loeschen', 'Spalte löschen', null, 4, 4]];
    const schritte = []; let alleOk = akt.length === 0;
    for (const [id, name, extra, zeilen, spalten] of abfolge) {
      if (id === 'zeile-oben' || id === 'zeile-unten') { /* Schreibmarke bleibt, wo der Befehl sie hinsetzt */ }
      const b = await befehl(t, 'tabelle.' + id);
      const s = await zustand(t, true);
      const form = !s.fehlt && s.n.z.length === zeilen && s.n.sp.length === spalten && s.n.z.every(r => r.length === spalten && r.every(c => !c.w && c.cs === 1 && c.rs === 1)) && !s.pr.length && s.gleich;
      const sortiert = extra ? extra(s) : true;
      const ok = b.aktiv === true && form && sortiert;
      alleOk = alleOk && ok;
      schritte.push(name + (ok ? ' ok' : ' ROT') + ' (' + (s.fehlt ? 'Tabelle weg' : s.n.z.length + '×' + s.n.sp.length) + (b.aktiv === true ? '' : ', gesperrt «' + String(b.aktiv).slice(0, 60) + '»') + (sortiert ? '' : ', Spalte 1 nicht a,b,c') + ')');
    }
    return { ok: alleOk, text: 'Befehle ohne «aktiv»: ' + (akt.length ? akt.join(', ') : 'keine') + '; ' + schritte.join(', ') + '. NICHT gemessen: «vorhandene Tests grün» (von Hand: sh tests/alle.sh)' };
  } finally { await t.ctx.close(); }
}

/* ================= Zusatzzeilen ================= */
async function z_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await herstelle(t, 'Z-4 Befehle', 'verbunden', [1, 1]);
    const r = await t.lw(() => {
      var ids = Object.keys(LW.befehle).filter(i => /^tabelle\./.test(i)), neu = Object.keys(LW.befehle).filter(i => /^(tabelle|zelle|zellen)[.\-]/.test(i) && /verbind|trenn|zusammenf|merge|split/i.test(i + ' ' + (LW.befehle[i].titel || '')));
      return { n: ids.length, neu: neu, band: document.querySelectorAll('#lw-band button').length };
    });
    return { info: true, ok: true, text: 'Befehle tabelle.*: ' + r.n + ' (Stand main: 16); Befehle zum Verbinden/Trennen: ' + (r.neu.length ? r.neu.join(', ') + ' [NEU, widerspricht Ziel 4]' : 'keine') + '; Knöpfe in #lw-band mit Schreibmarke in der Tabelle: ' + r.band + ' (mit main vergleichen)' };
  } finally { await t.ctx.close(); }
}
async function z_rand(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await herstelle(t, 'Z-Rand', 'verbunden', [1, 2]);
    const b = await befehl(t, 'tabelle.spalte-rechts');
    const s = await zustand(t, true), k = s.n.z[0][0], neu = s.n.z[0][3];
    return { info: true, ok: true, text: 'Spalte rechts in der letzten Spalte: Befehl ' + (b.aktiv === true ? 'aktiv' : 'gesperrt') + '; Kopfzelle cs ' + k.cs + ' (enge Lesart: 3), Zeile 0 Spalte 3: ' + (neu ? (neu.w ? 'weg' : 'normal cs ' + neu.cs) : '–') + ' (enge Lesart: normal); ' + s.n.z.length + ' Zeilen, ' + s.n.sp.length + ' Spalten; ' + mess(s) };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['U2a-1', 'UX-09', 'Spalte rechts einfügen in verbundener Tabelle', einzel('spalte-rechts')],
  ['U2a-2', 'UX-09', 'Spalte löschen in verbundener Tabelle', einzel('spalte-loeschen')],
  ['U2a-3', 'UX-09', 'Zeile darunter innerhalb der Verbindung', einzel('zeile-unten-1')],
  ['U2a-4', 'UX-09', 'Zeile darunter ausserhalb der Verbindung', einzel('zeile-unten-2')],
  ['U2a-5', 'UX-09', 'Zeile löschen: verbundene Zelle wandert', einzel('zeile-loeschen')],
  ['U2a-6', 'UX-09', 'Sortieren und Teilen bleiben gesperrt mit Satz', u2a_6],
  ['U2a-7', 'UX-09', 'Word-/PDF-Export und Rückgängig nach 5 Operationen', u2a_7],
  ['U2a-8', 'UX-09', 'Tabellen ohne verbundene Zellen wie vorher', u2a_8]
];
const ZUSATZ = [
  ['Z-4', 'UX-09 (Zusatz)', 'keine Befehle Zellen verbinden/trennen', z_4],
  ['Z-Rand', 'UX-09 (Zusatz)', 'Spalte rechts am Rand der Kopfzelle', z_rand]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  let z, browser, rot = 0, fehler = 0, gelaufen = 0;
  const lauf = async (nr, fund, name, fn, zaehlt) => {
    if (nur.length && nur.indexOf(nr) < 0) return;
    const s = Date.now(); if (zaehlt) gelaufen++;
    try {
      const r = await fn(browser, z);
      if (!r.ok && zaehlt) rot++;
      console.log((r.info ? 'info ' : r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + fund + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    } catch (e) {
      if (zaehlt) rot++;
      console.log('FEHLER ' + nr + ' ' + fund + ' ' + name + ' | ' + String(e && e.message || e).split('\n')[0].slice(0, 300) + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    }
  };
  try {
    z = await ziel();
    console.log('Abnahme U2a gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, fund, name, fn] of KRITERIEN) await lauf(nr, fund, name, fn, true);
    for (const [nr, fund, name, fn] of ZUSATZ) if (!nur.length || nur.indexOf(nr) >= 0) await lauf(nr, fund, name, fn, false);
    /* Zeile «JS» (zählt für den Exit-Code): kein pageerror über den ganzen Lauf, Zusatzzeilen eingeschlossen. Absichtlich provozierte Fehler gibt es in diesem Skript nicht. */
    if (!nur.length || nur.indexOf('U2a-JS') >= 0) await lauf('U2a-JS', 'Massstab 3:', '0 pageerror über den ganzen Lauf', async () => ({ ok: SEITENFEHLER.length === 0,
      text: SEITENFEHLER.length + ' pageerror' + (SEITENFEHLER.length ? ': «' + SEITENFEHLER.slice(0, 3).map(x => x.split('\n')[0]).join('» / «') + '»' : '') }), true);
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung konnte nicht starten: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gelaufen + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gelaufen + ' Prüfzeilen ROT (FEHLER-Zeilen eingerechnet)' : 'PRÜFUNG GESCHEITERT: Start nicht möglich') +
    ' (Zusatzzeilen Z-… zählen nicht) | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

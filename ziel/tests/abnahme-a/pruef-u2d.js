// Abnahmeprüfung von A für Paket U2d (docs/SPEC-runde-2.md, Abschnitt «Paket U2d»: Tabelle aus Excel oder dem Web einfügen, ⌘V ergibt eine echte Tabelle).
// Ergebnis: je Ja/Nein-Kriterium eine Zeile «ok» oder «ROT» mit kurzem Messwert. Exit 0 = alle grün, 1 = mindestens eine Zeile ROT,
// 2 = Prüfung selbst gescheitert (technischer Fehler, Lage nicht herzustellen).
//
// Aufruf:  LW_KEIN_BAU=1 NODE_PATH=/opt/node-tools/node_modules node pruef-u2d.js <Pfad zu neu/index.html>
//   ohne Argument: baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL (http…) wird das Programm unter der Adresse geprüft.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1, LW_NUR=U2d-3 (nur diese Zeile; mehrere mit Komma).
// Die Datei wird über einen eigenen kleinen HTTP-Server (Node) ausgeliefert, der Ordner neben index.html (lib/, schriften/) mit. Nichts wird installiert.
// Das Skript ändert kein Programm und keine Datei im Repo; die Dokumente entstehen nur im Browser (eigener Kontext je Prüfzeile).
//
// WICHTIG ZUR ZWISCHENABLAGE: Echtes Excel liegt nicht vor. Das HTML der Zwischenablage ist NACHGEBAUT (typische Form: <table>, colspan/rowspan, bei
// «Excel-Rahmen» mit <meta>, <style> und <!--StartFragment-->), plus text/plain mit Tabulatoren. Es ist nicht von echtem Excel, Word oder einem Browser
// aufgenommen. Ob echtes Excel-HTML genauso aussieht, ist ungeprüft (die SPEC nennt es selbst Annahme). Eingefügt wird mit einem künstlichen paste-Ereignis
// (ClipboardEvent mit DataTransfer), auf das Element an der Schreibmarke gerichtet, wie in pruef-f2.js (PASTE); es ist nicht der echte ⌘V-Weg des Betriebssystems.
//
// Die Zeilen (Nummern in der Reihenfolge der Ja/Nein-Kriterien der SPEC; Stand der SPEC beim Schreiben: 20 Kriterien) und wie jede hergestellt wird.
// Ausgangslage, wenn nichts anderes steht: neues Dokument über die Oberfläche (Textfluss an), ein leerer Absatz «standard» mit Schreibmarke (echter Klick).
//  U2d-1   Grundfall. GRUND-HTML (2×2, td, Text aus test-f2.js:125) einfügen. Grün = genau 1 Block typ «tabelle», 2 Zeilen, 2 Spalten, Zelltexte
//          Name/Note/Anna/5, kopfzeilen 0.
//  U2d-2   Im DOM (#lw-seiten, ohne Master) genau 1 table.lw-tabelle mit 4 Zellen; kein Absatz im Modell und kein gezeichneter Text enthält U+2003.
//  U2d-3   Der Block gleich hinter der Tabelle ist ein Absatz und der letzte der Liste (Block-Liste der Story bzw. des Rahmens), und die Schreibmarke steht in
//          diesem Absatz (E.auswahl().inTabelle === null, blockIds[0] = dieser Absatz). Gewartet wird bis 3 s auf die Marke.
//  U2d-4   Rückgängig. Vorher JSON aller Blocklisten merken, einfügen: genau 1 neuer Schritt in LW.verlaufStand().rueck; 1 × Strg+Z (echte Taste; Mac-⌘Z
//          ist im Code dasselbe: 16-rahmen.js, mod = Meta oder Strg) = JSON wie vorher; 1 × Strg+⇧+Z = JSON wie nach dem Einfügen und die Tabelle ist wieder da.
//  U2d-5   Kopfzeile. Dieselbe 2×2 mit <th> in der ersten Zeile: kopfzeilen 1, in der gezeichneten Tabelle besteht die erste Zeile nur aus th.
//  U2d-6   Mischinhalt. «<p>Vor</p><table>2×2</table><p>Nach</p>»: Blockfolge ohne leere Absätze = Absatz «Vor», Tabelle, Absatz «Nach».
//  U2d-7   Kleine Tabellen (je frisches Dokument): 1×1, 1×2, 3×1: kein Block «tabelle»; die Texte stehen in Absätzen (1×1 «Hallo», 1×2 «A» U+2003 «B»
//          in einem Absatz, 3×1 drei Absätze). Das ist ein Wächter für «wie heute».
//  U2d-8   In einer Zelle. Bestehende 3×3-Tabelle (per LW.aendern ins Modell gesetzt, wie pruef-u2a.js), Schreibmarke per Klick in Zelle (0,0), 2×2 einfügen:
//          weiter genau 1 Block «tabelle», 3×3, Zelle (0,0) enthält die vier Texte, die anderen 8 Zellen unverändert. Wächter für «wie heute» (Entscheid 1).
//  U2d-9   Verbundene Zellen. Probe der SPEC. Grün = zeilen[0][0].cs 2, zeilen[0][1].weg, zeilen[1][0].rs 2, zeilen[2][0].weg, jede Zeile so lang wie spalten.
//  U2d-10  Ausreisser. colspan=99 in Zeile 0 und rowspan=99 in Zeile 1 einer sonst 3 Spalten breiten Tabelle. Grün = 0 pageerror, keine Tabelle im Modell mit
//          unstimmiger Matrix (Zeilenlänge, ragende oder überlappende Zellen, verwaiste weg), alle Zelltexte stehen im Dokument UND (es entstand eine Tabelle
//          ODER eine Meldung erschien). Lesart: Die SPEC lässt offen, ob die Breite aus der Zahl der Zellen oder aus dem colspan folgt (dann 99 > 12 und
//          Rückfall mit Meldung nach Entscheid 3); beide Wege gelten. Ohne den letzten Teil wäre die Zeile gegen den heutigen Stand grün, ohne etwas Neues zu prüfen.
//  U2d-11  Grenze, je frisches Dokument: (a) 100×12 ergibt 1 Tabelle mit 100 Zeilen und 12 Spalten; (b) 101×2 ergibt keine Tabelle, alle Zelltexte stehen im
//          Dokument, eine Meldung (Toast) enthält «100»; (c) 100×13: keine Tabelle, alle Texte da, eine Meldung enthält «12». Lesart: «nennt die Grenze» heisst,
//          dass die Zahl der überschrittenen Grenze (100 bei Zeilen, 12 bei Spalten) im Meldetext steht; der Wortlaut ist nicht vorgegeben.
//  U2d-12  Säuberung. 3×2-Tabelle mit <b>fett</b>, <span style="color:red">, <script>, <img onerror>, <a href="javascript:…">. Grün = Tabelle da, für jede Zelle
//          LW.saeubern(html) === html, in den Zellen kein «script», «onerror» oder «javascript:», <b>fett</b> bleibt, im Seitenkontext lief kein onerror/javascript.
//  U2d-13  Mehrzeilige Zelle. Zelle mit zwei <p>: Tabelle 2×2 da (keine zusätzliche Zelle), html der Zelle enthält Eins, <br>, Zwei (nicht «EinsZwei»).
//  U2d-14  Excel-Rahmen. Zwei nachgebaute Formen: (A) die Excel-Probe aus pruef-f2.js (meta, style mit mso-Regeln, StartFragment in der Tabelle, 3×2),
//          (B) <html><head><meta><style>…</style></head><body><!--StartFragment--><table>…</table><!--EndFragment--> (2×2). Grün = 2 Tabellen mit den Zellen
//          wie erwartet, in keiner Zelle CSS-Text, «mso-», «StartFragment», «EndFragment» oder «<!--».
//  U2d-15  Rolle und Modus, je frisches Dokument. Echte Zustände im Code (gelesen, 00-kern.js LW.gesperrt, 16-rahmen.js LW.setzeModus, 97-schutz.js):
//          (1) doc.nurLesen (im Programm: Dokument aus neuerer Ausgabe), (2) doc.schutz (LW.schutz.setzen('alles')), (3) LW.zustand.modus = 'lernende' (LW.setzeModus;
//          in der Oberfläche «Lernende», das ist der Lesemodus der SPEC). Mehr gibt es nicht: LW.gesperrt() kennt genau diese drei Gründe. Je Zustand Einfügen der
//          2×2-Tabelle: JSON der Blocklisten gleich, Rückgängig-Zähler gleich, kein pageerror; LW.gesperrt() muss dort einen Grund liefern (sonst Lage nicht
//          hergestellt = Exit 2). Kontrolle im Modus «Bearbeiten»: dieselbe Einfügung ändert das Dokument (sonst wäre die Zeile leer). Wächter.
//  U2d-16  Folie. Neue Präsentation, Schreibmarke im Textrahmen «inhalt», GRUND-HTML einfügen: Tabelle im Modell dieses Rahmens; PowerPoint-Export (export.pptx)
//          kommt ohne Fehler, lässt sich als ZIP lesen, hat mindestens 1 Folie und enthält «Anna» und «Note» im Folientext.
//  U2d-17  Exporte (Dokument, GRUND-HTML eingefügt). Word (export.docx): document.xml parst, 1 w:tbl mit 2 w:tr zu je 2 w:tc; PDF (export.pdf): gültiger Kopf, Text
//          (pdf.js, wie test-export.js) enthält «Anna» und «5» als Wörter.
//  U2d-18  Beschriftung. Gelesen in 38-barrierefrei.js (Z. 180-187): tabelle-leer, tabelle-ohne-kopf (nur ohne kopfzeilen und mehr als 1 Zeile), tabelle-verbunden
//          (cs oder rs > 1 bei nicht verdeckter Zelle). Drei Tabellen in einem Dokument: (a) GRUND (td) = genau «tabelle-ohne-kopf»; (b) mit th = keine Meldung;
//          (c) verbundene Probe (td) = genau «tabelle-ohne-kopf» und «tabelle-verbunden». Dazu: keine Meldung zu diesen Blöcken ausser den drei Arten, nie «tabelle-leer».
//  U2d-19  Grosse Tabelle, Zeit. 100×12 einfügen; gemessen von der Auslösung des paste bis die gezeichnete Tabelle 100 Zeilen und 1200 Zellen hat; Grenze 10 s.
//          Tabelle im Modell 100×12 ohne Matrixfehler wird verlangt.
//  U2d-20  Massstab (Teilmessung). Nur das, was ohne Bauen und ohne Änderung geht: Zahl der direkten «.bloecke»-Zugriffe in src/js neben der geprüften Datei
//          (gleiche Zählweise wie pruefen.sh, ausser 06b-story.js) nicht über dem Grundwert in werkzeuge/q01/bloecke-grundwert.txt. NICHT gemessen:
//          pruefen.sh-Exit, tests/alle.sh, test-f2.js, Seitengrösse +2 % (brauchen Bauen oder den Vergleichsstand). Fehlt src/ neben der Datei: Zeile «info», zählt nicht.
//  Zusatzzeile U2d-JS: 0 pageerror über den ganzen Lauf (alle Kontexte). Sie geht ins Ergebnis ein.
//
// Gegen den heutigen Stand (main, vor dem Paket) sind die neuen Kriterien ROT; Wächter («wie heute») sind grün: U2d-7, U2d-8, U2d-15, U2d-20 und der Teil
// von U2d-4, der nur Rückgängig/Wiederholen des Textes betrifft (die Zeile als Ganzes ist ROT, weil die Tabelle fehlt).
//
// Annahmen zu Namen (an der Oberfläche belegt, gelesen in ziel/src/js und an der laufenden Seite):
//  - Editor: #lw-seiten, Textrahmen .lw-rahmen[contenteditable], Absätze p.lw-b, Tabellen table.lw-tabelle[data-block] mit td/th (10-editor.js zeichneTabelle),
//    Master-Rahmen .lw-master (nicht mitgezählt). Meldungen: #lw-toasts .lw-toast (02-ui.js); zusätzlich wird LW.ui.toast mitgeschrieben.
//  - Modell: Blöcke über doc.stories[…].bloecke und LW.rahmenBloecke(rahmen, doc) (wie LW.dossier.jederBlockAlle); Tabellenblock { typ:'tabelle', kopfzeilen,
//    spalten, zeilen[r][c] = { html, cs, rs } | { weg:true } }.
//  - Schritte: LW.verlaufStand().rueck (wie pruef-u2b.js, pruef-u2a.js). Export wie test-export.js (hilfen.js download, Befehle export.docx/.pdf/.pptx).
//
// Grenzen (nicht geprüft, bewusst):
//  - Echtes Excel, echte Systemzwischenablage, echte Word- oder Web-Tabellen: nicht gesehen (siehe oben). MANUELL einmal vor der Freigabe auf dem Mac:
//    in Excel einen Bereich markieren, ⌘C, im Lernwerkzeug ⌘V; Tabelle statt Textzeilen, ⌘Z holt alles zurück.
//  - Zeitgrenze 10 s (U2d-19) gilt für diese Maschine (headless Chromium); auf dem Mac des Auftraggebers kann sie anders ausfallen. «Ladezeit +20 %» ist nicht gemessen.
//  - Aussehen der Tabelle (Stil, Breite, Seitenumbruch) ist nicht geprüft, nur Modell, Struktur und das Wichtigste im DOM.
//  - Verschachtelte Tabellen, Tabellen in verketteten Rahmen, reiner Text mit Tabulatoren ohne HTML, Bilder in Zellen: nicht Teil der Kriterien, nicht gemessen.
//  - U2d-16 prüft Einfügen in die Folie und dass PowerPoint-Export ohne Fehler läuft und den Text enthält, nicht, dass PowerPoint die Datei öffnet.
//  - U2d-15: Schutz nur in der Art «alles» (nicht «felder»); der Zustand nurLesen wird im Test von Hand gesetzt (doc.nurLesen = true und neu zeichnen), weil sich
//    ein Dokument aus «neuerer Ausgabe» sonst nur durch Laden einer solchen Datei herstellen lässt.
//  - Rückgängig nur mit der Tastatur (Strg+Z, Strg+⇧+Z), nicht über den Knopf im Band.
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
  if (arg && /^https?:\/\//.test(arg)) return { url: arg, wurzel: null, close() {}, bau: 'URL ' + arg };
  let wurzel, name = 'index.html', bau;
  if (arg) {
    const f = path.resolve(arg);
    if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; }
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, wurzel, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfzeile); alle pageerror gehen auch in die Sammlung für U2d-JS ---------- */
const JS_FEHLER = [];
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [] };
  page.on('pageerror', e => { const s = String(e.stack || e.message).slice(0, 400); t.jsFehler.push(s); JS_FEHLER.push(s); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 50 });
  /* Wartet in der Seite, bis fn() ms lang denselben Wert liefert (statt fester Wartezeit); gibt den Wert zurück. */
  t.ruhe = (fn, ms, max) => page.evaluate(({ f, ms, max }) => new Promise(res => {
    const g = new Function('return (' + f + ')()'); let last = g(), seit = performance.now(), start = performance.now();
    (function tick() {
      const v = g(), jetzt = performance.now();
      if (v !== last) { last = v; seit = jetzt; }
      if (jetzt - seit >= ms || jetzt - start >= max) return res(v);
      setTimeout(tick, 50);
    })();
  }), { f: fn.toString(), ms, max: max || 15000 });
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  await t.lw(seitenHilfen);
  return t;
}

/* ---------- Hilfen, die in der Seite laufen (window.__U) ---------- */
function seitenHilfen() {
  var U = window.__U = {};
  /* Blocklisten: je Story und je Rahmen ohne Story (wie LW.dossier.jederBlockAlle, aber nach Listen getrennt) */
  U.listen = function () {
    var d = LW.zustand.doc, out = [];
    Object.keys(d.stories || {}).forEach(function (id) { out.push((d.stories[id].bloecke || []).slice()); });
    (d.seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        if (LW.story && LW.story.ist(d, r)) return;
        var b = LW.rahmenBloecke(r, d); if (b && b.length) out.push(b.slice());
      });
    });
    return out;
  };
  U.alle = function () { return [].concat.apply([], U.listen()); };
  U.tab = function () { return U.alle().filter(function (b) { return b.typ === 'tabelle'; }); };
  U.txt = function (html) { return LW.textAus(html || '').replace(/\s+/g, ' ').trim(); };
  U.norm = function (b) {
    return { id: b.id, k: b.kopfzeilen || 0, sp: (b.spalten || []).length, z: (b.zeilen || []).map(function (z) {
      return z.map(function (c) { return !c ? { n: 1 } : c.weg ? { w: 1 } : { t: U.txt(c.html), cs: Math.max(1, c.cs || 1), rs: Math.max(1, c.rs || 1) }; }); }) };
  };
  U.sig = function () { return JSON.stringify(U.listen()); };
  /* Signatur für «Ruhe»: Blockliste und Rückgängig-Zähler */
  U.stand = function () { return U.sig().length + ':' + LW.verlaufStand().rueck + ':' + document.querySelectorAll('#lw-seiten table.lw-tabelle').length; };
  /* Matrix-Probleme (Invariante): Zeilenlänge, ragende oder überlappende Zellen, verwaiste weg-Zellen */
  U.probleme = function (b) {
    var pr = [], n = (b.spalten || []).length, rz = (b.zeilen || []).length, cover = [], r, c;
    for (r = 0; r < rz; r++) { cover[r] = []; if (b.zeilen[r].length !== n) pr.push('Zeile ' + r + ' hat ' + b.zeilen[r].length + ' statt ' + n); }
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
  /* Gezeichnete Tabellen (ohne Master) */
  U.dom = function () {
    return Array.prototype.filter.call(document.querySelectorAll('#lw-seiten table.lw-tabelle'), function (t) { return !t.closest('.lw-master'); }).map(function (t) {
      return { id: t.getAttribute('data-block'), zeilen: t.rows.length, zellen: t.querySelectorAll('td,th').length,
        ersteNurTh: !!t.rows[0] && t.rows[0].cells.length > 0 && Array.prototype.every.call(t.rows[0].cells, function (c) { return c.tagName === 'TH'; }) };
    });
  };
  /* Alle Wörter des Dokuments (Absätze und Tabellenzellen) */
  U.worte = function () {
    var w = {};
    U.alle().forEach(function (b) {
      var t = '';
      if (b.typ === 'tabelle') (b.zeilen || []).forEach(function (z) { z.forEach(function (c) { if (c && !c.weg) t += ' ' + LW.textAus(c.html || ''); }); });
      else if (b.html != null) t = LW.textAus(b.html);
      t.split(/\s+/).forEach(function (x) { if (x) w[x] = 1; });
    });
    return w;
  };
  /* Meldungen mitschreiben (Toast-Funktion und gezeichnete Toasts) */
  U.toasts = [];
  var alt = LW.ui.toast;
  LW.ui.toast = function (text) { try { U.toasts.push(String(text)); } catch (e) { /* egal */ } return alt.apply(this, arguments); };
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) {
      if (n.nodeType !== 1) return;
      var ts = n.classList && n.classList.contains('lw-toast-text') ? [n] : n.querySelectorAll ? Array.prototype.slice.call(n.querySelectorAll('.lw-toast-text')) : [];
      ts.forEach(function (x) { U.toasts.push(x.textContent); });
    }); });
  }).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Zwischenablage nachbauen ---------- */
const plain = html => html.replace(/<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, '\t').replace(/<[^>]+>/g, '').replace(/\t\n/g, '\n').replace(/\n$/, '');
const zeileHtml = (z, th) => '<tr>' + z.map(c => typeof c === 'string' ? (th ? '<th>' : '<td>') + c + (th ? '</th>' : '</td>') : '<td' + (c.cs ? ' colspan="' + c.cs + '"' : '') + (c.rs ? ' rowspan="' + c.rs + '"' : '') + '>' + c.t + '</td>').join('') + '</tr>';
const tabelleHtml = (zeilen, o) => '<table><tbody>' + zeilen.map((z, i) => zeileHtml(z, o && o.kopf && i === 0)).join('') + '</tbody></table>';
const GRUND = '<table><tbody><tr><td>Name</td><td>Note</td></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>';   // wörtlich aus der SPEC
const GRUND_TH = '<table><tbody><tr><th>Name</th><th>Note</th></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>';
const VERBUNDEN = '<table><tbody><tr><td colspan=2>Titel</td></tr><tr><td rowspan=2>A</td><td>B</td></tr><tr><td>C</td></tr></tbody></table>';   // Probe der SPEC
/* Rechteck mit Marken: r<Zeile>s<Spalte> */
const gitter = (z, s) => Array.from({ length: z }, (_, r) => Array.from({ length: s }, (_, c) => 'r' + r + 's' + c));
/* Excel, nachgebaut: die Probe aus pruef-f2.js (EXCEL_HTML), 3 Zeilen × 2 Spalten, StartFragment in der Tabelle */
const EXCEL_A = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=ProgId content=Excel.Sheet><meta name=Generator content="Microsoft Excel 15">' +
  '<style><!--table{mso-displayed-decimal-separator:"\\,";mso-displayed-thousand-separator:"\\.";}.xl65{padding:0px;mso-ignore:padding;color:black;font-size:11.0pt;font-weight:400;font-family:Calibri,sans-serif;mso-number-format:General;text-align:general;vertical-align:bottom;white-space:nowrap;}--></style></head>' +
  '<body link="#0563C1" vlink="#954F72"><table border=0 cellpadding=0 cellspacing=0 width=128 style=\'border-collapse:collapse;width:96pt\'><!--StartFragment-->' +
  '<col width=64 span=2 style=\'width:48pt\'><tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 width=64 style=\'height:15.0pt;width:48pt\'>Name</td><td class=xl65 width=64 style=\'width:48pt\'>Note</td></tr>' +
  '<tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 style=\'height:15.0pt\'>Anna</td><td class=xl65 align=right style=\'text-align:right\' x:num>5</td></tr>' +
  '<tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 style=\'height:15.0pt\'>Ben</td><td class=xl65 align=right style=\'text-align:right\' x:num>4</td></tr><!--EndFragment--></table></body></html>';
/* Typische Form mit Fragment-Kommentaren ausserhalb der Tabelle (2 × 2) */
const EXCEL_B = '<html><head><meta charset="utf-8"><meta name=Generator content="Microsoft Excel 16"><style>td{mso-number-format:General;color:#FF0000;font-family:Calibri} .xl99{XLCSSMARKE:1}</style></head><body>\r\n<!--StartFragment-->' +
  '<table border=0 cellpadding=0 cellspacing=0><tr><td class=xl99>Kopf1</td><td class=xl99>Kopf2</td></tr><tr><td class=xl99>Wert1</td><td class=xl99>Wert2</td></tr></table><!--EndFragment-->\r\n</body></html>';

/* Künstliches paste-Ereignis an der Schreibmarke (wie PASTE in pruef-f2.js). Ist die Auswahl nicht in einem Absatz, geht es an den letzten Absatz
   eines Textrahmens (wichtig bei gesperrten Dokumenten, wo nichts Auswählbares da ist). */
const PASTE = a => {
  const dt = new DataTransfer();
  if (a.html != null) dt.setData('text/html', a.html);
  if (a.text != null) dt.setData('text/plain', a.text);
  const sel = getSelection(), n = sel.anchorNode;
  let ziel = n && (n.nodeType === 3 ? n.parentElement : n);
  if (!ziel || !ziel.closest || !ziel.closest('#lw-seiten .lw-rahmen')) {
    const ps = document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master) p.lw-b'); ziel = ps[ps.length - 1];
  }
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  ziel.dispatchEvent(ev);
  return { verhindert: ev.defaultPrevented, ziel: ziel.tagName };
};

/* Neues Dokument über die Oberfläche, Schreibmarke in den ersten Absatz (echter Klick). */
async function neuesDok(t, titel) {
  await H.neuesDokumentUeberOberflaeche(t, titel);
  await caret(t);
}
async function caret(t, selektor) {
  await t.page.locator(selektor || '#lw-seiten [contenteditable="true"]').first().click();
  await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } }, null, 8000);
}
/* Einfügen und warten, bis das Dokument ruhig ist; gibt Zustand zurück. Gibt es danach eine Tabelle im Modell, wird auf die gezeichnete Tabelle gewartet. */
async function einfuegen(t, html, text, opt) {
  opt = opt || {};
  const t0 = Date.now();
  const vor = await t.lw(() => ({ rueck: LW.verlaufStand().rueck, sig: __U.sig(), tabs: __U.tab().length }));
  const pa = await t.lw(PASTE, { html, text: text != null ? text : plain(html) });
  const modell = await t.lw(() => __U.tab().length);
  let gezeichnet = null;
  if (modell > vor.tabs) {
    gezeichnet = await t.warte(n => __U.dom().length >= n, modell, opt.ms || 15000).then(() => Date.now() - t0, () => null);
  }
  await t.ruhe(() => __U.stand(), opt.ruhe || 300, 15000);
  const nach = await t.lw(() => ({ rueck: LW.verlaufStand().rueck, tabs: __U.tab().map(__U.norm), tabsRoh: __U.tab().length, dom: __U.dom(), toasts: __U.toasts.slice() }));
  return Object.assign(nach, { vor, pa, schritte: nach.rueck - vor.rueck, ms: gezeichnet, gesamtMs: Date.now() - t0 });
}
const zelltexte = n => [].concat.apply([], n.z.map(z => z.filter(c => !c.w).map(c => c.t)));
const kurz = n => n.z.length + '×' + n.sp + (n.k ? ' (Kopf ' + n.k + ')' : '');

/* ================= U2d-1 ================= */
async function u1(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-1');
    const e = await einfuegen(t, GRUND);
    const n = e.tabs[0];
    const ok = e.tabs.length === 1 && n.z.length === 2 && n.sp === 2 && n.k === 0 && zelltexte(n).join('|') === 'Name|Note|Anna|5';
    return { ok, text: e.tabs.length + ' Tabellenblock/-blöcke' + (n ? '; erste: ' + kurz(n) + ', Zellen «' + zelltexte(n).join('|') + '»' : '; keine Tabelle im Modell (Einfügen ergab Text)') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-2 ================= */
async function u2(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-2');
    const e = await einfuegen(t, GRUND);
    const m = await t.lw(() => ({
      emsModell: __U.alle().filter(b => b.typ === 'absatz' && /\u2003/.test(LW.textAus(b.html || ''))).length,
      emsDom: /\u2003/.test(Array.prototype.map.call(document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master)'), r => r.textContent).join(''))
    }));
    const d = e.dom;
    const ok = d.length === 1 && d[0].zellen === 4 && !m.emsModell && !m.emsDom;
    return { ok, text: 'gezeichnete table.lw-tabelle: ' + d.length + (d[0] ? ' mit ' + d[0].zellen + ' Zellen' : '') + '; Absätze mit U+2003 im Modell: ' + m.emsModell + '; U+2003 im gezeichneten Text: ' + (m.emsDom ? 'ja' : 'nein') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-3 ================= */
async function u3(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-3');
    const e = await einfuegen(t, GRUND);
    if (!e.tabs.length) return { ok: false, text: 'keine Tabelle im Modell, also steht auch kein Absatz dahinter' };
    const lage = await t.lw(() => {
      var tid = __U.tab()[0].id, liste = __U.listen().filter(l => l.some(b => b.id === tid))[0], i = liste.map(b => b.id).indexOf(tid), nach = liste[i + 1];
      return { laenge: liste.length, i, naechster: nach ? nach.typ : null, letzter: liste[liste.length - 1].typ, nachId: nach ? nach.id : null };
    });
    const marke = await t.warte(id => { var a = LW.editor.auswahl(); return a.inTabelle === null && a.blockIds[0] === id; }, lage.nachId, 3000).then(() => true, () => false);
    const a = await t.lw(() => { var s = LW.editor.auswahl(); return { inTabelle: s.inTabelle === null ? null : 'in Tabelle', block: s.blockIds[0] || null }; });
    const ok = lage.naechster === 'absatz' && lage.i === lage.laenge - 2 && marke;
    return { ok, text: 'Liste mit ' + lage.laenge + ' Blöcken, Tabelle an Stelle ' + lage.i + ', Block dahinter: ' + lage.naechster + ', letzter Block: ' + lage.letzter + '; Schreibmarke ' + (marke ? 'im Absatz dahinter, inTabelle null' : 'NICHT im Absatz dahinter (inTabelle ' + a.inTabelle + ', Block ' + a.block + ')') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-4 ================= */
async function u4(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-4');
    await t.lw(() => LW.editor.syncAusDom());
    const vor = await t.lw(() => __U.sig());
    const e = await einfuegen(t, GRUND);
    const nachE = await t.lw(() => __U.sig());
    const stand = () => t.ruhe(() => __U.stand(), 300, 8000);
    await t.page.keyboard.press('Control+z'); await stand();
    const nachZ = await t.lw(() => ({ sig: __U.sig(), tabs: __U.tab().length }));
    await t.page.keyboard.press('Control+Shift+z'); await stand();
    const nachY = await t.lw(() => ({ sig: __U.sig(), tabs: __U.tab().length }));
    const rueck = nachZ.sig === vor, wieder = nachY.sig === nachE && nachY.tabs === 1;
    const ok = e.schritte === 1 && rueck && wieder;
    return { ok, text: 'neue Rückgängig-Schritte ' + e.schritte + ' (verlangt 1); 1 × Strg+Z ' + (rueck ? 'stellt den Ausgangszustand her' : 'stellt ihn NICHT her') + '; 1 × Strg+⇧+Z ' + (wieder ? 'stellt die Tabelle wieder her' : 'stellt die Tabelle NICHT wieder her (Tabellen danach: ' + nachY.tabs + (nachY.sig === nachE ? ', Stand wie nach dem Einfügen' : '') + ')') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-5 ================= */
async function u5(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-5');
    const e = await einfuegen(t, GRUND_TH);
    const n = e.tabs[0], d = e.dom[0];
    const ok = e.tabs.length === 1 && n.k === 1 && !!d && d.ersteNurTh;
    return { ok, text: e.tabs.length + ' Tabelle(n)' + (n ? ', kopfzeilen ' + n.k + ' (verlangt 1)' : '') + (d ? '; gezeichnete erste Zeile ' + (d.ersteNurTh ? 'nur th' : 'NICHT nur th') : '; nichts gezeichnet') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-6 ================= */
async function u6(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-6');
    await einfuegen(t, '<p>Vor</p>' + GRUND + '<p>Nach</p>');
    const folge = await t.lw(() => [].concat.apply([], __U.listen()).map(b => b.typ === 'tabelle' ? 'tabelle' : b.typ + ':' + __U.txt(b.html)).filter(x => x !== 'absatz:'));
    const ok = folge.join(' | ') === 'absatz:Vor | tabelle | absatz:Nach';
    return { ok, text: 'Blockfolge (ohne leere Absätze): ' + folge.join(' | ') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-7 ================= */
async function u7(browser, ziel) {
  let t = null;
  try {
    const faelle = [
      ['1×1', tabelleHtml([['Hallo']]), a => a.some(x => x === 'absatz:Hallo')],
      ['1×2', tabelleHtml([['A', 'B']]), a => a.some(x => x === 'absatz:A\u2003B')],
      ['3×1', tabelleHtml([['X1'], ['X2'], ['X3']]), a => ['X1', 'X2', 'X3'].every(w => a.some(x => x === 'absatz:' + w))]
    ];
    const teile = [], rot = [];
    for (const [name, html, pruef] of faelle) {
      if (t) await t.ctx.close();
      t = await oeffne(browser, ziel.url);   // je Fall eine frische Seite
      await neuesDok(t, 'U2d-7 ' + name);
      const e = await einfuegen(t, html);
      const a = await t.lw(() => __U.alle().map(b => b.typ === 'tabelle' ? 'tabelle' : b.typ + ':' + LW.textAus(b.html || '').trim()).filter(x => x !== 'absatz:'));
      const ok = e.tabsRoh === 0 && pruef(a);
      if (!ok) rot.push(name);
      teile.push(name + ': ' + (e.tabsRoh ? e.tabsRoh + ' Tabelle(n)' : 'keine Tabelle') + ', Absätze «' + a.map(x => x.replace(/^absatz:/, '').replace(/\u2003/g, '␣')).join('» «') + '»');
    }
    return { ok: !rot.length, text: teile.join('; ') + (rot.length ? ' [ROT: ' + rot.join(', ') + ']' : '') + ' (␣ = U+2003)' };
  } finally { if (t) await t.ctx.close(); }
}
/* ================= U2d-8 ================= */
async function u8(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'U2d-8');
    const fehl = await t.lw(() => {
      var id = LW.neueId('b'); window.__tbId = id;
      var z = function (x) { return { html: x, cs: 1, rs: 1 }; };
      try {
        LW.aendern('Probetabelle', function (d) {
          var st = Object.values(d.stories || {})[0]; if (!st) throw new Error('keine Story');
          st.bloecke = [Object.assign({ id: id, typ: 'tabelle', kopfzeilen: 0, spalten: [1, 1, 1] },
            { zeilen: [[z('p'), z('q'), z('r')], [z('s'), z('t'), z('u')], [z('v'), z('w'), z('x')]] }), LW.neuerBlock('standard', 'Schluss')];
        });
      } catch (e) { return String(e && e.message || e); }
      return null;
    });
    if (fehl) throw new Error('Lage nicht hergestellt: Probetabelle liess sich nicht ins Modell setzen (' + fehl + ').');
    await t.warte(() => __U.dom().length === 1 && __U.dom()[0].zellen === 9, null, 15000).catch(() => { throw new Error('Lage nicht hergestellt: Probetabelle erscheint nicht gezeichnet.'); });
    await t.page.locator('#lw-seiten table.lw-tabelle td').first().click();
    await t.warte(() => { var s = LW.editor.auswahl().inTabelle; return !!(s && s.zeile === 0 && s.spalte === 0); }, null, 5000).catch(() => { throw new Error('Lage nicht hergestellt: Schreibmarke nicht in Zelle (0,0).'); });
    const vor = await t.lw(() => __U.tab().map(__U.norm)[0]);
    const e = await einfuegen(t, GRUND);
    const n = e.tabs[0], w = await t.lw(() => __U.worte());
    const alle4 = ['Name', 'Note', 'Anna', '5'].every(x => (n && n.z[0][0].t || '').indexOf(x) >= 0);
    const andere = n && n.z.length === 3 && n.sp === 3 && n.z.every((z, r) => z.every((c, i) => (r === 0 && i === 0) || (c.t === vor.z[r][i].t && !c.w)));
    const ok = e.tabs.length === 1 && !!n && n.z.length === 3 && n.sp === 3 && alle4 && andere;
    return { ok, text: e.tabs.length + ' Tabelle(n)' + (n ? ' ' + kurz(n) + '; Zelle (0,0): «' + n.z[0][0].t + '»; die anderen 8 Zellen ' + (andere ? 'unverändert' : 'VERÄNDERT') : '') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-9 ================= */
async function u9(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-9');
    const e = await einfuegen(t, VERBUNDEN);
    const r = await t.lw(() => { var b = __U.tab()[0]; if (!b) return null; var z = b.zeilen; return { cs00: z[0][0] && z[0][0].cs, w01: !!(z[0][1] && z[0][1].weg), rs10: z[1] && z[1][0] && z[1][0].rs, w20: !!(z[2] && z[2][0] && z[2][0].weg), laengen: z.map(x => x.length), sp: b.spalten.length, pr: __U.probleme(b) }; });
    if (!r) return { ok: false, text: 'keine Tabelle im Modell (verbundene Zellen kommen nicht an)' };
    const ok = r.cs00 === 2 && r.w01 && r.rs10 === 2 && r.w20 && r.laengen.every(l => l === r.sp) && !r.pr.length;
    return { ok, text: 'zeilen[0][0].cs ' + r.cs00 + ' (verlangt 2), [0][1].weg ' + r.w01 + ', [1][0].rs ' + r.rs10 + ' (verlangt 2), [2][0].weg ' + r.w20 + '; Zeilenlängen ' + r.laengen.join('/') + ' bei spalten ' + r.sp + (r.pr.length ? '; Matrixfehler: ' + r.pr.slice(0, 2).join('; ') : '') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-10 ================= */
async function u10(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-10');
    const html = '<table><tbody><tr><td colspan="99">Breit</td></tr><tr><td rowspan="99">Hoch</td><td>Y</td><td>Z</td></tr><tr><td>P</td><td>Q</td></tr></tbody></table>';
    const fehlerVor = JS_FEHLER.length;
    const e = await einfuegen(t, html);
    const r = await t.lw(() => { var w = __U.worte(); return { pr: __U.tab().map(b => __U.probleme(b)), worte: ['Breit', 'Hoch', 'Y', 'Z', 'P', 'Q'].filter(x => !w[x]) }; });
    const fehler = JS_FEHLER.length - fehlerVor;
    const pr = [].concat.apply([], r.pr), meldung = e.toasts.length > 0;
    const ok = fehler === 0 && !pr.length && !r.worte.length && (e.tabsRoh > 0 || meldung);
    return { ok, text: 'pageerror ' + fehler + '; Tabellen im Modell ' + e.tabsRoh + (e.tabs[0] ? ' (' + kurz(e.tabs[0]) + ')' : '') + '; Matrixfehler ' + (pr.length ? pr.slice(0, 2).join('; ') : 'keine') + '; fehlende Zelltexte ' + (r.worte.length ? r.worte.join(',') : 'keine') + '; Meldung ' + (meldung ? '«' + e.toasts[0].slice(0, 70) + '»' : 'keine') + (e.tabsRoh === 0 && !meldung ? ' (weder Tabelle noch Meldung: es passiert nichts Neues)' : '') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-11 ================= */
async function u11(browser, ziel) {
  let t = null;
  try {
    const teile = [], rot = [];
    const faelle = [['100×12', 100, 12, 'tabelle'], ['101×2', 101, 2, '100'], ['100×13', 100, 13, '12']];
    for (const [name, z, s, erwartet] of faelle) {
      if (t) await t.ctx.close();
      t = await oeffne(browser, ziel.url);   // je Fall eine frische Seite
      await neuesDok(t, 'U2d-11 ' + name);
      const g = gitter(z, s), e = await einfuegen(t, tabelleHtml(g), undefined, { ms: 20000, ruhe: 500 });
      const w = await t.lw(() => __U.worte()), fehlt = [].concat.apply([], g).filter(x => !w[x]);
      let ok, txt;
      if (erwartet === 'tabelle') {
        const n = e.tabs[0];
        ok = e.tabs.length === 1 && n.z.length === 100 && n.sp === 12 && !fehlt.length;
        txt = e.tabs.length + ' Tabelle(n)' + (n ? ' ' + kurz(n) : '') + ', ' + (fehlt.length ? fehlt.length + ' Zelltexte fehlen' : 'alle Zelltexte da');
      } else {
        const meld = e.toasts.filter(x => new RegExp('\\b' + erwartet + '\\b').test(x));
        ok = e.tabsRoh === 0 && !fehlt.length && meld.length > 0;
        txt = (e.tabsRoh ? e.tabsRoh + ' Tabelle(n) (verlangt keine)' : 'keine Tabelle') + ', ' + (fehlt.length ? fehlt.length + ' Zelltexte fehlen' : 'alle ' + z * s + ' Zelltexte da') + ', Meldung mit «' + erwartet + '»: ' + (meld.length ? '«' + meld[0].slice(0, 80) + '»' : 'keine' + (e.toasts.length ? ' (andere: «' + e.toasts[0].slice(0, 50) + '»)' : ''));
      }
      if (!ok) rot.push(name);
      teile.push(name + ': ' + txt);
    }
    return { ok: !rot.length, text: teile.join('; ') + (rot.length ? ' [ROT: ' + rot.join(', ') + ']' : '') };
  } finally { if (t) await t.ctx.close(); }
}
/* ================= U2d-12 ================= */
async function u12(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-12');
    await t.lw(() => { window.__x = 0; window.__y = 0; });
    const html = tabelleHtml([['<b>fett</b>', '<span style="color:red">rot</span>'], ['<script>window.__x=1</script>Skript', '<img src=x onerror="window.__x=1">Bild'], ['<a href="javascript:window.__y=1">Link</a>', 'Ende']]);
    const e = await einfuegen(t, html);
    const r = await t.lw(() => {
      var b = __U.tab()[0]; if (!b) return null;
      var zellen = []; b.zeilen.forEach(z => z.forEach(c => { if (c && !c.weg) zellen.push(c.html || ''); }));
      return { zellen, unsauber: zellen.filter(h => LW.saeubern(h) !== h).length, boese: zellen.filter(h => /script|onerror|javascript:/i.test(h)).length,
        fett: /<b>fett<\/b>/.test(zellen[0] || ''), geflogen: window.__x + window.__y };
    });
    if (!r) return { ok: false, text: 'keine Tabelle im Modell (nichts zu säubern, Zellen kommen nicht an)' };
    const ok = r.unsauber === 0 && r.boese === 0 && r.fett && r.geflogen === 0;
    return { ok, text: r.zellen.length + ' Zellen; nicht gesäubert ' + r.unsauber + '; mit script/onerror/javascript: ' + r.boese + '; «<b>fett</b>» ' + (r.fett ? 'bleibt' : 'FEHLT') + '; Code ausgeführt: ' + (r.geflogen ? 'JA' : 'nein') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-13 ================= */
async function u13(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-13');
    const html = '<table><tbody><tr><td><p>Eins</p><p>Zwei</p></td><td>X</td></tr><tr><td>Y</td><td>Z</td></tr></tbody></table>';
    const e = await einfuegen(t, html);
    const r = await t.lw(() => { var b = __U.tab()[0]; return b ? { h: b.zeilen[0][0].html, zellen: b.zeilen.reduce((a, z) => a + z.filter(c => !c.weg).length, 0), zeilen: b.zeilen.length, sp: b.spalten.length } : null; });
    if (!r) return { ok: false, text: 'keine Tabelle im Modell' };
    const ok = r.zellen === 4 && r.zeilen === 2 && r.sp === 2 && /Eins\s*<br\s*\/?>\s*Zwei/.test(r.h) && !/EinsZwei/.test(r.h);   // Korrektur 9.12.2026: vorher wurden die Tags entfernt, «Eins<br>Zwei» galt dann fälschlich als «EinsZwei»
    return { ok, text: r.zeilen + '×' + r.sp + ' mit ' + r.zellen + ' Zellen; html der Zelle (0,0): «' + r.h.slice(0, 60) + '»' };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-14 ================= */
async function u14(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-14');
    await einfuegen(t, EXCEL_A, 'Name\tNote\nAnna\t5\nBen\t4');
    const e = await einfuegen(t, EXCEL_B, 'Kopf1\tKopf2\nWert1\tWert2');
    const r = await t.lw(() => __U.tab().map(b => ({ n: __U.norm(b), roh: JSON.stringify(b.zeilen) })));
    const sauber = r.every(x => !/XLCSSMARKE|mso-|StartFragment|EndFragment|<!--|FF0000|Calibri/.test(x.roh));
    const a = r[0] && zelltexte(r[0].n).join('|'), b = r[1] && zelltexte(r[1].n).join('|');
    const ok = r.length === 2 && a === 'Name|Note|Anna|5|Ben|4' && b === 'Kopf1|Kopf2|Wert1|Wert2' && sauber;
    return { ok, text: r.length + ' Tabelle(n) (verlangt 2); A: «' + (a || '–') + '»; B: «' + (b || '–') + '»; CSS/Kommentar in Zellen: ' + (r.length ? (sauber ? 'keiner' : 'JA') : 'nicht prüfbar') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-15 ================= */
async function u15(browser, ziel) {
  let t = null;
  try {
    const teile = [], rot = [];
    const zustaende = [
      ['Kontrolle Bearbeiten', async () => null, false],
      ['nur lesbar', async t => { await t.lw(() => { LW.zustand.doc.nurLesen = true; LW.editor.zeichne(); }); }, true],
      ['geschützt', async t => { const r = await t.lw(() => LW.schutz.setzen('alles')); if (r !== true) throw new Error('Lage nicht hergestellt: Schutz setzen ergab «' + r + '»'); }, true],
      ['Modus Lernende', async t => { await t.lw(() => LW.setzeModus('lernende')); }, true]
    ];
    for (const [name, setze, gesperrt] of zustaende) {
      if (t) await t.ctx.close();
      t = await oeffne(browser, ziel.url);   // je Zustand eine frische Seite
      await neuesDok(t, 'U2d-15 ' + name);
      await t.lw(() => LW.editor.syncAusDom());
      await setze(t);
      const grund = await t.lw(() => LW.gesperrt());
      if (gesperrt && !grund) throw new Error('Lage nicht hergestellt: LW.gesperrt() ist in «' + name + '» false.');
      await t.ruhe(() => __U.stand(), 300, 6000);
      const vor = await t.lw(() => ({ sig: __U.sig(), rueck: LW.verlaufStand().rueck }));
      const fehlerVor = JS_FEHLER.length;
      await t.lw(PASTE, { html: GRUND, text: plain(GRUND) });
      await t.ruhe(() => __U.stand(), 500, 6000);
      const nach = await t.lw(() => ({ sig: __U.sig(), rueck: LW.verlaufStand().rueck, tabs: __U.tab().length }));
      const geaendert = nach.sig !== vor.sig || nach.rueck !== vor.rueck, fehler = JS_FEHLER.length - fehlerVor;
      if (gesperrt) {
        const ok = !geaendert && fehler === 0;
        if (!ok) rot.push(name);
        teile.push(name + ': ' + (geaendert ? 'Dokument VERÄNDERT (Blöcke ' + (nach.sig !== vor.sig ? 'anders' : 'gleich') + ', Schritte ' + (nach.rueck - vor.rueck) + ')' : 'nichts geändert') + ', pageerror ' + fehler);
      } else {
        const ok = geaendert && fehler === 0;
        if (!ok) rot.push(name);
        teile.push(name + ': ' + (geaendert ? 'ändert das Dokument (' + (nach.tabs ? 'Tabelle' : 'Text') + ')' : 'ändert NICHTS (Probe wirkt nicht)') + ', pageerror ' + fehler);
      }
    }
    return { ok: !rot.length, text: teile.join('; ') + (rot.length ? ' [ROT: ' + rot.join(', ') + ']' : '') };
  } finally { if (t) await t.ctx.close(); }
}
/* ================= U2d-16 ================= */
async function u16(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await t.lw(() => { LW.neu('U2d-16 Folie', 'praesentation'); });
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-rahmen[data-rolle="inhalt"] p'), null, 25000);
    await caret(t, '#lw-seiten .lw-rahmen[data-rolle="inhalt"] p');
    const e = await einfuegen(t, GRUND);
    const im = await t.lw(() => { var r = LW.zustand.doc.seiten[0].rahmen.filter(x => x.rolle === 'inhalt')[0]; return r ? LW.rahmenBloecke(r, LW.zustand.doc).filter(b => b.typ === 'tabelle').length : -1; });
    if (im !== 1) return { ok: false, text: 'Tabellen im Textrahmen «inhalt» der Folie: ' + im + ' (verlangt 1); Tabellen im Dokument: ' + e.tabsRoh + '; PowerPoint-Export wird ohne Tabelle nicht geprüft' };
    const fehlerVor = JS_FEHLER.length;
    const px = await H.download(t, 'export.pptx');
    const s = await t.lw(async b => {
      await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b), c => c.charCodeAt(0)));
      var folien = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)), txt = '';
      for (var n of folien) txt += (await z.file(n).async('string')).replace(/<[^>]+>/g, ' ');
      return { folien: folien.length, text: txt.replace(/\s+/g, ' ') };
    }, px.bytes.toString('base64'));
    const ok = /\.pptx$/.test(px.name) && s.folien >= 1 && /\bAnna\b/.test(s.text) && /\bNote\b/.test(s.text) && JS_FEHLER.length === fehlerVor;
    return { ok, text: 'Tabelle im Rahmen «inhalt» 1; PowerPoint ' + px.bytes.length + ' Bytes, ' + s.folien + ' Folie(n), «Anna» ' + (/\bAnna\b/.test(s.text) ? 'da' : 'FEHLT') + ', «Note» ' + (/\bNote\b/.test(s.text) ? 'da' : 'FEHLT') + ', pageerror ' + (JS_FEHLER.length - fehlerVor) };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-17 ================= */
async function u17(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-17');
    const e = await einfuegen(t, GRUND);
    const fehlerVor = JS_FEHLER.length;
    const dx = await H.download(t, 'export.docx');
    const w = await t.lw(async b => {
      await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b), c => c.charCodeAt(0)));
      var xml = await z.file('word/document.xml').async('string'), d = new DOMParser().parseFromString(xml, 'application/xml');
      var res = { parse: d.getElementsByTagName('parsererror').length === 0, tabellen: d.getElementsByTagName('w:tbl').length, zeilen: [], tex: (xml.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).map(s => s.replace(/<[^>]+>/g, '')).join(' ') };
      var tb = d.getElementsByTagName('w:tbl')[0];
      if (tb) Array.prototype.forEach.call(tb.children, k => { if (k.tagName === 'w:tr') res.zeilen.push(Array.prototype.filter.call(k.children, c => c.tagName === 'w:tc').length); });
      return res;
    }, dx.bytes.toString('base64'));
    const px = await H.download(t, 'export.pdf');
    const p = await t.lw(async b => {
      var u8 = Uint8Array.from(atob(b), c => c.charCodeAt(0));
      var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
      var kopf = String.fromCharCode.apply(null, u8.subarray(0, 5)); var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
      for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
      return { kopf, text: txt.join('\n') };
    }, px.bytes.toString('base64'));
    const worte = p.text.split(/\s+/);
    const wordOk = w.parse && w.tabellen === 1 && w.zeilen.length === 2 && w.zeilen.every(n => n === 2);
    const pdfOk = p.kopf === '%PDF-' && worte.indexOf('Anna') >= 0 && worte.indexOf('5') >= 0;
    const ok = wordOk && pdfOk && JS_FEHLER.length === fehlerVor;
    return { ok, text: 'Tabelle im Modell: ' + e.tabsRoh + '; Word: w:tbl ' + w.tabellen + ', w:tr ' + w.zeilen.length + (w.zeilen.length ? ' mit je ' + w.zeilen.join('/') + ' w:tc' : '') + ' (verlangt 1 / 2 / 2+2); PDF: Kopf «' + p.kopf + '», «Anna» ' + (worte.indexOf('Anna') >= 0 ? 'da' : 'fehlt') + ', «5» ' + (worte.indexOf('5') >= 0 ? 'da' : 'fehlt') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-18 ================= */
async function u18(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    if (!(await t.lw(() => !!(LW.barrierefrei && LW.barrierefrei.pruefe)))) throw new Error('LW.barrierefrei.pruefe gibt es nicht.');
    await neuesDok(t, 'U2d-18');
    await einfuegen(t, GRUND);                // (a) td
    await einfuegen(t, GRUND_TH);             // (b) th
    const e = await einfuegen(t, VERBUNDEN);  // (c) verbunden, td
    const r = await t.lw(() => {
      var tabs = __U.tab(), f = LW.barrierefrei.pruefe(LW.zustand.doc);
      return { n: tabs.length, je: tabs.map(b => f.filter(x => x.blockId === b.id).map(x => x.regel).sort()), alleRegeln: f.filter(x => /^tabelle-/.test(x.regel)).map(x => x.regel) };
    });
    const soll = [['tabelle-ohne-kopf'], [], ['tabelle-ohne-kopf', 'tabelle-verbunden']];
    const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const unbekannt = [].concat.apply([], r.je).filter(x => ['tabelle-leer', 'tabelle-ohne-kopf', 'tabelle-verbunden'].indexOf(x) < 0 || x === 'tabelle-leer');
    const ok = r.n === 3 && soll.every((s, i) => gleich(r.je[i], s)) && !unbekannt.length;
    return { ok, text: r.n + ' Tabellen (verlangt 3); Meldungen je Tabelle: (a) td «' + (r.je[0] || ['–']).join(',') + '» (verlangt tabelle-ohne-kopf), (b) th «' + ((r.je[1] || ['–']).join(',') || 'keine') + '» (verlangt keine), (c) verbunden «' + (r.je[2] || ['–']).join(',') + '» (verlangt tabelle-ohne-kopf,tabelle-verbunden)' + (unbekannt.length ? '; unerwartet: ' + unbekannt.join(',') : '') };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-19 ================= */
async function u19(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-19');
    const g = gitter(100, 12), html = tabelleHtml(g);
    const t0 = Date.now();
    await t.lw(PASTE, { html, text: plain(html) });
    const modell = await t.lw(() => __U.tab().length);
    if (!modell) return { ok: false, text: 'keine Tabelle im Modell nach ' + (Date.now() - t0) + ' ms (Einfügen ergibt Text, nicht 100×12)' };
    const da = await t.warte(() => { var d = __U.dom()[0]; return !!d && d.zeilen === 100 && d.zellen === 1200; }, null, 10000).then(() => Date.now() - t0, () => null);
    const r = await t.lw(() => { var b = __U.tab()[0]; return { z: b.zeilen.length, s: b.spalten.length, pr: __U.probleme(b).length }; });
    const ok = da !== null && da <= 10000 && r.z === 100 && r.s === 12 && r.pr === 0;
    return { ok, text: 'gezeichnet nach ' + (da === null ? 'mehr als 10000' : da) + ' ms (Grenze 10000), Modell ' + r.z + '×' + r.s + ', Matrixfehler ' + r.pr };
  } finally { await t.ctx.close(); }
}
/* ================= U2d-20 ================= */
async function u20(browser, ziel) {
  const src = ziel.wurzel && path.join(ziel.wurzel, '..', 'src', 'js'), gw = ziel.wurzel && path.join(ziel.wurzel, '..', 'werkzeuge', 'q01', 'bloecke-grundwert.txt');
  if (!src || !fs.existsSync(src) || !fs.existsSync(gw)) return { info: true, ok: true, text: 'nicht messbar: src/js und werkzeuge/q01/bloecke-grundwert.txt liegen nicht neben der geprüften Datei' };
  let summe = 0;
  fs.readdirSync(src).filter(f => /\.js$/.test(f) && f !== '06b-story.js').forEach(f => {
    fs.readFileSync(path.join(src, f), 'utf8').split('\n').forEach(l => { const m = l.match(/\.bloecke\b/g); if (m) summe += m.length; });
  });
  const base = parseInt(fs.readFileSync(gw, 'utf8').split('\n')[0].split(/\s+/)[1], 10);
  // Zusätzlich: die Stellen mit «.bloecke» in 10-editor.js selbst (gleiches Zählmuster) dürfen nicht über dem Ausgangswert liegen. Ausgangswert: Umgebungsvariable
  // LW_BASIS_EDITOR_BLOECKE, sonst 7 (gemessen am Stand s1r2/ziel/src/js/10-editor.js, ohne Runde-2-Pakete). Der Quellordner ist derselbe wie oben (src/js neben der geprüften Datei).
  const ed = path.join(src, '10-editor.js'), basisEd = process.env.LW_BASIS_EDITOR_BLOECKE !== undefined && process.env.LW_BASIS_EDITOR_BLOECKE !== '' ? parseInt(process.env.LW_BASIS_EDITOR_BLOECKE, 10) : 7;
  if (!fs.existsSync(ed) || !Number.isFinite(basisEd)) return { ok: false, text: 'Massstab 10-editor.js: Datei ' + ed + ' fehlt oder LW_BASIS_EDITOR_BLOECKE ist keine Zahl; Gesamtsumme ausserhalb 06b-story.js: ' + summe + ' (Grundwert ' + base + ')' };
  let imEditor = 0;
  fs.readFileSync(ed, 'utf8').split('\n').forEach(l => { const m = l.match(/\.bloecke\b/g); if (m) imEditor += m.length; });
  return { ok: summe <= base && imEditor <= basisEd, text: 'direkte .bloecke-Zugriffe ausserhalb 06b-story.js: ' + summe + ' (Grundwert ' + base + '); in 10-editor.js: ' + imEditor + ' (Ausgangswert ' + basisEd + '); nur diese Teilmessung, pruefen.sh/alle.sh/Seitengrösse nicht gemessen' };
}

/* ================= Lauf ================= */
/* U2d-21 (Nachtrag 9.12.2026, Fund von B im Vorab-Gegenlesen): Echtes Excel-HTML trägt «mso-»; damit darf der Word-Modus der Säuberung
   die direkten Stile einer Zelle (Farbe, Schriftgrösse, Schriftart am span) nicht stehen lassen (SPEC Ziel 2: Zellformate aus Excel fallen weg). */
async function u21(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-21');
    const html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><style>td{mso-number-format:General;}</style></head><body><table>' +
      '<tr><td><span style="color:#FF0000;font-size:14pt;font-family:Arial">Rot</span></td><td style="background:#FFFF00;mso-number-format:General">Gelb</td></tr>' +
      '<tr><td><font color="#00FF00" face="Arial">Gruen</font></td><td>Ende</td></tr></table></body></html>';
    await einfuegen(t, html);
    const r = await t.lw(() => {
      var b = __U.tab()[0]; if (!b) return null;
      var zellen = []; b.zeilen.forEach(z => z.forEach(c => { if (c && !c.weg) zellen.push(c.html || ''); }));
      return { zellen, stil: zellen.filter(h => /style=|data-fmt|color|font-family|font-size|<font/i.test(h)) };
    });
    if (!r) return { ok: false, text: 'keine Tabelle im Modell' };
    const texte = r.zellen.map(h => h.replace(/<[^>]+>/g, '')).join('|');
    const ok = r.stil.length === 0 && texte === 'Rot|Gelb|Gruen|Ende';
    return { ok, text: r.zellen.length + ' Zellen, Texte «' + texte + '»; Zellen mit Stil aus Excel: ' + r.stil.length + (r.stil.length ? ' («' + r.stil.join('» / «').slice(0, 220) + '»)' : '') };
  } finally { await t.ctx.close(); }
}
/* U2d-22 (Nachtrag 9.12.2026, Fund von B, #19 7557116181): Die Breite der Tabelle darf nicht nur aus den Spalten kommen, in denen eine Zelle
   beginnt. Zeile 1 colspan=3, Zeile 2 «A» + colspan=2: gültige 2×3-Tabelle, die letzte Spalte beginnt in keiner Zeile neu. */
async function u22(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-22');
    await einfuegen(t, '<table><tr><td colspan="3">Titel</td></tr><tr><td>A</td><td colspan="2">B</td></tr></table>');
    const r = await t.lw(() => {
      var b = __U.tab()[0]; if (!b) return null;
      return { zeilen: b.zeilen.length, breite: b.zeilen.map(z => z.length), cs: b.zeilen.map(z => z.map(c => c && !c.weg ? (c.cs || 1) : 0)) };
    });
    if (!r) return { ok: false, text: 'keine Tabelle im Modell (als Text angekommen)' };
    const ok = r.zeilen === 2 && r.breite.every(n => n === 3) && r.cs[0][0] === 3 && r.cs[1][0] === 1 && r.cs[1][1] === 2;
    return { ok, text: 'Zeilen ' + r.zeilen + ', Breite je Zeile ' + JSON.stringify(r.breite) + ' (erwartet [3,3]), cs je Zelle ' + JSON.stringify(r.cs) + ' (erwartet [[3,0,0],[1,2,0]])' };
  } finally { await t.ctx.close(); }
}
/* U2d-23 (Nachtrag 9.12.2026, Fund von C, #19 7557088748, Fehler aus U2a): Nach dem Tippen auf der Seite (Rücklesen aus dem DOM, leseTabelle)
   bleibt die verdeckte Nachbarzelle einer waagrecht verbundenen Zelle verdeckt ({ weg: true }) und wird nicht zur leeren Zelle. */
async function u23(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await neuesDok(t, 'U2d-23');
    await einfuegen(t, '<table><tr><td colspan="2">Breit</td><td>C</td></tr><tr><td>1</td><td>2</td><td>3</td></tr></table>');
    const bild = () => t.lw(() => { var b = __U.tab()[0]; return b ? b.zeilen.map(z => z.map(c => !c ? 'null' : c.weg ? 'weg' : 'cs' + (c.cs || 1))) : null; });
    const vor = await bild();
    if (!vor) return { ok: false, text: 'keine Tabelle im Modell' };
    await t.page.locator('#lw-seiten table.lw-tabelle td, #lw-seiten table.lw-tabelle th').last().click();
    await t.page.keyboard.type('x');
    await t.lw(() => LW.editor.syncAusDom());
    const nach = await bild();
    const ok = vor[0][0] === 'cs2' && vor[0][1] === 'weg' && JSON.stringify(vor) === JSON.stringify(nach);
    return { ok, text: 'vor dem Tippen ' + JSON.stringify(vor) + '; nach Tippen und Rücklesen ' + JSON.stringify(nach) + ' (erwartet gleich, [0][1] «weg»)' };
  } finally { await t.ctx.close(); }
}
const KRITERIEN = [
  ['U2d-1', 'Grundfall: ein Block «tabelle» 2×2 mit den vier Texten', u1],
  ['U2d-2', 'DOM: eine table.lw-tabelle mit 4 Zellen, kein U+2003', u2],
  ['U2d-3', 'Absatz hinter der Tabelle, Schreibmarke dort', u3],
  ['U2d-4', 'Rückgängig: 1 Schritt, ⌘Z stellt her, ⇧⌘Z bringt die Tabelle', u4],
  ['U2d-5', 'Kopfzeile: th in erster Zeile ergibt kopfzeilen 1', u5],
  ['U2d-6', 'Mischinhalt: Vor, Tabelle, Nach in dieser Reihenfolge', u6],
  ['U2d-7', 'Kleine Tabellen (1×1, 1×2, 3×1) bleiben Text (Wächter)', u7],
  ['U2d-8', 'Schreibmarke in Zelle: Text in die Zelle, keine neue Tabelle (Wächter)', u8],
  ['U2d-9', 'Verbundene Zellen kommen verbunden an', u9],
  ['U2d-10', 'Ausreisser colspan/rowspan 99 ohne Fehler und mit Wirkung', u10],
  ['U2d-11', 'Grenze 100×12: darunter Tabelle, darüber Text mit Meldung', u11],
  ['U2d-12', 'Säuberung der Zellen (script, onerror, javascript:)', u12],
  ['U2d-13', 'Mehrzeilige Zelle wird <br>', u13],
  ['U2d-14', 'Excel-Rahmen (meta, style, StartFragment) nicht in Zellen', u14],
  ['U2d-15', 'Rolle und Modus: nur lesbar, geschützt, Lernende ändern nichts (Wächter)', u15],
  ['U2d-16', 'Folie: Tabelle im Textrahmen, PowerPoint-Export ohne Fehler', u16],
  ['U2d-17', 'Exporte: Word 1 Tabelle 2×2, PDF-Text «Anna» und «5»', u17],
  ['U2d-18', 'Beschriftung: Meldungen von LW.barrierefrei.pruefe wie gelesen', u18],
  ['U2d-19', 'Grosse Tabelle 100×12 in höchstens 10 s', u19],
  ['U2d-20', 'Massstab (Teilmessung): .bloecke-Zähler nicht über Grundwert (Wächter)', u20],
  ['U2d-21', 'Excel-Zellformate (Farbe, Schrift am span, font) fallen weg', u21],
  ['U2d-22', 'Breite aus colspan: letzte Spalte ohne Zellbeginn bleibt', u22],
  ['U2d-23', 'Nach Tippen bleibt die verdeckte Zelle verdeckt (Fehler aus U2a)', u23]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  let z, browser, rot = 0, fehler = 0, gelaufen = 0;
  const lauf = async (nr, name, fn) => {
    if (nur.length && nur.indexOf(nr) < 0) return;
    const s = Date.now();
    try {
      const r = await fn(browser, z);
      if (!r.info) { gelaufen++; if (!r.ok) rot++; }
      console.log((r.info ? 'info ' : r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    } catch (e) {
      gelaufen++; fehler++;
      console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
    }
  };
  try {
    z = await ziel();
    console.log('Abnahme U2d gegen ' + z.bau + ' (Zwischenablage nachgebaut, nicht von echtem Excel)');
    const opt = {}; if (process.env.LW_ZEIGEN === '1') opt.headless = false; if (process.env.LW_CHROMIUM) opt.executablePath = process.env.LW_CHROMIUM;
    browser = await playwright().chromium.launch(opt);
    for (const [nr, name, fn] of KRITERIEN) await lauf(nr, name, fn);
    if (!nur.length || nur.indexOf('U2d-JS') >= 0) {
      gelaufen++;
      const ok = JS_FEHLER.length === 0; if (!ok) rot++;
      console.log((ok ? 'ok   ' : 'ROT  ') + 'U2d-JS: ' + JS_FEHLER.length + ' pageerror über den ganzen Lauf' + (ok ? '' : ' | erster: ' + JS_FEHLER[0].split('\n')[0].slice(0, 200)));
    }
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gelaufen + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gelaufen + ' Prüfzeilen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' Zeile(n) ROT' : '')) +
    ' (20 SPEC-Kriterien U2d-1 bis U2d-20 und die Zusatzzeile U2d-JS) | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

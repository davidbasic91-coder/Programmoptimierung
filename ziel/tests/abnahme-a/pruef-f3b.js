// Abnahmeprüfung von A für Paket F3b (docs/SPEC-runde-2.md, Abschnitt «Paket F3b: Lösungsseiten eines Lernpfad-Dossiers fehlen in der Fassung «Lernende» bei allen Übernahmearten»):
// die Ja/Nein-Prüfkriterien am gebauten Programm. Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten.
// Exit 0 = alle grün, 1 = mindestens ein Kriterium ROT, 2 = Prüfung selbst gescheitert (Probe nicht übernehmbar, Programm nicht ladbar, Fehler im Skript).
//
// Aufruf:  LW_KEIN_BAU=1 NODE_PATH=/opt/node-tools/node_modules node pruef-f3b.js <pfad>/neu/index.html
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL: prüft das Programm unter dieser Adresse.
//   Die Datei wird über einen eigenen kleinen HTTP-Server ausgeliefert (der Ordner daneben mit lib/ und schriften/).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=F3b-5,F3b-6 (nur diese Zeilen; ganze Nummern),
//   LW_BAUSTEINE_OFFEN=1 (Vorstudie «In Bausteine» ist misslungen und im Bericht des Pakets als offen gemeldet: F3b-11 und der Bausteine-Teil von F3b-Z8a zählen dann nicht).
// Nichts wird installiert oder im Repo verändert. Jede Messung läuft in einem eigenen Browser-Kontext (leerer localStorage, leere Bibliothek).
// Es gibt KEINE festen Wartezeiten. Gewartet wird mit waitForFunction und SYNCHRONER Bedingung (ein Versprechen als Bedingung gälte sofort als erfüllt), «Ruhe» (Zahl bleibt
// eine Weile gleich) wird in der Seite mit einem Zeitgeber gemessen. Wo etwas NICHT geschehen darf (kein Hinweis nach «Als HTML speichern»), ist die Wartezeit eine Obergrenze
// einer Bedingung (waitForFunction mit Zeitgrenze, 4 s), nicht ein Schlaf.
//
// Probe-Dossier: entsteht im Skript (kein echtes Dokument, nichts von ausserhalb des Repos gelesen). Aufbau wie ein Lernpfad-Dossier (gelesen in 48-import-html.js, 48-lp-import.js,
// 35-htmldossier.js, 49-lp-frei.js, pruef-u1a.js/pruef-u1c.js): <section class="page"> je Seite, Kopf <div class="band"><span class="tag">…</span></div>, Seitenbeschriftung
// <span class="page-label"> als ERSTES Kind (so zeichnet es 59-lernpfad.js, gelesen).
//   BASIS  2 Seiten: Band «AUFTRAG 1» mit AUFTRAGMARKER; Band «LÖSUNG 1» mit LOESUNGMARKER.
//   OHNE   2 Seiten, keine Lösungsseite: Band «AUFTRAG 1» (AUFTRAGMARKER), Band «AUFTRAG 2» (AUFTRAGZWEIMARKER).
//   VOLL   6 Seiten: 1 Band «AUFTRAG 1», Fliesstext erwähnt «Lösung» (AUFTRAGMARKER) | 2 Band «LÖSUNG 1» (LOESUNGMARKER) | 3 Band «Lösung 1» (BANDZWEIMARKER) |
//          4 Band «LÖSUNG L3» (BANDDREIMARKER) | 5 nur .page-label «Lösung · Anhang», kein Band (ANHANGMARKER) | 6 Band «AUFTRAG 2 · Lösungsweg», «Lösungsweg» auch im
//          Fliesstext (GEGENPROBEMARKER). Lösungsseiten nach der Regel der SPEC (Ziel 1): 4 (Seiten 2 bis 5).
//
// Die Prüfzeilen (Nummern F3b-1 bis F3b-14 = Reihenfolge der Ja/Nein-Prüfkriterien der SPEC; F3b-Z… = zusätzliche Zeilen für Ziele ohne eigenes Kriterium; F3b-JS = Massstab 1):
//  F3b-1   Frei: Nach der Übernahme (LW.lpFrei.uebernimm) hat genau die Lösungsseite fassung === 'lehr', die Auftragsseite keine Fassung. (Marken am Dokumentzustand.)
//  F3b-2   Frei, Vorgabe (ohne Wahl): PDF, Broschüre-PDF, Word, PowerPoint enthalten AUFTRAGMARKER, nicht LOESUNGMARKER; PDF 1 Seite, PowerPoint 1 Folie.
//  F3b-3   Frei, Ansicht «Lernende» (LW.setzeModus): dieselben vier Dateien; die Editor-Ansicht hat 1 Seite im DOM (#lw-seiten .lw-seite) ohne LOESUNGMARKER; die Schau
//          (schau.start, alle Seiten durchgeblättert) hat 1 Seite und zeigt LOESUNGMARKER nicht (auch in der Vorgabe-Ansicht, wie F5).
//  F3b-4   Frei, Gegenprobe: Wahl «Lehrperson» (exportFassung 'lehr'): PDF, Word, PowerPoint enthalten beide Marker; Kontrolle der Probe selbst (sonst Exit 2).
//  F3b-5   Original: «Als HTML speichern» in der Vorgabe: Datei mit AUFTRAGMARKER, ohne LOESUNGMARKER, genau 1 section.page.
//  F3b-6   Original: Klick auf «Als PDF drucken» (print() in allen Rahmen abgefangen, Druckmedium eingestellt): sichtbarer Text mit AUFTRAGMARKER ohne LOESUNGMARKER, 1 sichtbare section.page.
//  F3b-7   Original: Schalter «Mit Lösungsseiten» im Kopf: genau 1 bei der Probe BASIS, 0 bei OHNE; mit Schalter an enthalten HTML-Datei und Druck beide Marker.
//  F3b-8   Original: doc.html in der Ablage nach beiden Ausgaben unverändert (Textvergleich); «Speichern» schreibt LOESUNGMARKER weiterhin mit.
//  F3b-9   Original: Die Ansicht im Rahmen zeigt weiter beide Seiten (2 section.page), vor und nach den Ausgaben.
//  F3b-10  Erkennung (Probe VOLL): «LÖSUNG 1», «Lösung 1», «LÖSUNG L3» gelten als Lösungsseite (Frei: fassung 'lehr'; Original: nicht in der Datei der Vorgabe); die Seite mit
//          «Lösung» nur im Fliesstext (Band «AUFTRAG 1») bleibt (Frei: keine Marke; Original: Seite in der Datei).
//  F3b-11  Bausteine («In Bausteine umwandeln», LW.importHtml.ausText): PDF in der Vorgabe ohne LOESUNGMARKER mit 1 Seite; bei Wahl «Lehrperson» 2 Seiten mit beiden Markern.
//  F3b-12  Wächter «Bearbeitbar übernehmen» (LW.lernpfad.uebernimm): Lösungsseite fehlt im Vorgabe-PDF und in der Ansicht «Lernende», steht bei Wahl «Lehrperson» im PDF.
//          (Entspricht F3-2f in pruef-f3.js, aber mit dem Probe-HTML; F3-2f selbst wird hier nicht ausgeführt.)
//  F3b-13  Wächter, Probe OHNE Lösungsseite: Frei: PDF hat 2 Seiten (= Seiten des Dokuments) mit beiden Markern; Original: die HTML-Datei ist Zeichen für Zeichen doc.html,
//          2 section.page, und es kommt kein Hinweis auf Lösungsseiten; Frei: auch der Bericht der Übernahme hat keine Zeile mit «Lösungsseite»/«Nur Lehrperson» (SPEC: keiner der beiden Sätze).
//  F3b-14  Massstab 1 (0 pageerror) steht als Zeile F3b-JS am Ende. pruefen.sh, tests/alle.sh und die Seitengrösse (+2 %) gehören nicht hierher (siehe Grenzen).
//  F3b-Z4  Ziel 4: Schalter an (exportFassung wird 'lehr' oder 'alle'), Dossier schliessen: Wahl fällt auf 'lern' zurück; beim erneuten Öffnen steht der Schalter auf «aus», und «Als HTML speichern» gibt wieder die Datei ohne LOESUNGMARKER ab (mit AUFTRAGMARKER).
//  F3b-Z8a Ziel 8, Frei (und Bausteine): Der Bericht der Übernahme nennt die weggelassenen/markierten Lösungsseiten mit Zahl (Probe VOLL: 4) und «Nur Lehrperson».
//  F3b-Z8b Ziel 8, Original: Nach «Als HTML speichern» nennt eine Meldung die Zahl der nicht enthaltenen Lösungsseiten («n Lösungsseiten sind nicht in der Datei. Mit
//          Lösungsseiten: Schalter im Kopf.»), geprüft mit BASIS (n = 1) und VOLL (n = 4); die Meldung muss Zahl, «nicht in der Datei» UND den Schalter nennen; Meldung ohne Lösungsseite: keine.
//  F3b-Z3  Erkennung an der Seitenbeschriftung: Die Seite mit nur .page-label «Lösung · Anhang» (ANHANGMARKER, kein Band) gilt als Lösungsseite (Frei: 'lehr'; Original: nicht in der Datei;
//          Frei-PDF in der Vorgabe ohne ANHANGMARKER).
//  F3b-Zg  Gegenprobe (Wächter, heute grün erwartet): Band «AUFTRAG 2 · Lösungsweg» mit «Lösungsweg» im Fliesstext bleibt erhalten (Frei: keine Marke; Original: Seite in der Datei).
//  F3b-K1  Review-Mangel 1: Schalter im Modus «Lernende» (LW.setzeModus('lernende') bei offenem Original-Dossier mit Lösungsseite): Es gibt den Schalter nicht, er ist gesperrt ODER der Klick ändert
//          exportFassung nicht; nach Klick-Versuch und nach Schliessen ist LW.zustand.exportFassung weder 'lehr' noch 'alle'; steht der Schalter sichtbar und nicht gesperrt da, muss aria-pressed zur Wahl passen.
//  F3b-K2  Review-Mangel 2: Druck setzt die Marken selbst: im offenen Original-Dossier (BASIS) alle [data-lw-loesung] im Rahmen löschen, dann «Als PDF drucken» (Fassung Lernende, Schalter aus):
//          der Druck (print-Medium) sieht LOESUNGMARKER nicht, 1 sichtbare section.page, und die Lösungsseite trägt nach dem Druck die Marke wieder.
//  F3b-JS  Zusatz (zählt für den Exit): 0 pageerror über den ganzen Lauf (Schrift-404 als Netzfehler ausgenommen wie in pruef-u1c.js).
//
// Auslegungen (SPEC lässt offen; nach dem Bau anpassen, falls anders):
//  - Gezählt werden nur SICHTBARE Schalter (SPEC Ziel 4: «nur sichtbar»): ein versteckter Schalter zählt wie keiner.
//  - Der Schalter «Mit Lösungsseiten» wird als Bedienelement (button, role=switch/checkbox/button, input) im Rahmen des Originals (.lw-hd, ohne den Inhalts-iframe) gesucht, dessen Text,
//    aria-label, title oder umgebendes label «Mit Lösungsseiten» enthält. «An» = aria-pressed/aria-checked «true» oder checked.
//  - Der Druck wird mit Druckmedium (page.emulateMedia print) ausgelöst, damit auch «Seiten für den Druck ausblenden» (@media print) gemessen wird. Gezählt wird, was im Rahmen,
//    der print() aufruft, sichtbar ist (display/visibility entlang der Vorfahren); ein unsichtbarer Hilfsrahmen mit gefilterter Kopie zählt über seinen Dokumentbaum.
//  - Nach «Als HTML speichern» wird der Hinweis im Toastbereich (#lw-toasts) erwartet; geprüft werden Zahl vor «Lösungsseite» und «nicht in der Datei».
//  - Bericht Frei: die Zeilen von LW.lpFrei.berichtZeilen(bericht); «Nur Lehrperson» und «<n> Lösungsseite» müssen in einer Zeile stehen, Reihenfolge der Wörter frei.
//  - F3b-3: Exporte bei Ansicht «Lernende» gesperrt = nicht gemessen = ROT (nie grün ohne Messung).
//  - F3b-11 verlangt 2 PDF-Seiten bei «Lehrperson», wie die SPEC; fasst die Übernahme beide Abschnitte auf eine Seite zusammen, ist das ROT mit Seitenzahl im Messwert.
//
// Grenzen (nicht geprüft):
//  - pruefen.sh, tests/alle.sh, Seitengrösse +2 % (Massstab 4 bis 6), Dateiname der Lernenden-Datei (SPEC: nicht entschieden), Register/Inhaltsverzeichnis/Fussleiste des Originals (SPEC: offen),
//    Referentenansicht, PDF mit Doppelseiten, Formular-PDF, Handzettel, Mac-Druckdialog, echtes Dossier des Auftraggebers (viele Seiten, Bilder).
//  - Der Druck ist ein abgefangenes window.print(); der echte Druckdialog und die echte Druckvorschau sind manuell zu prüfen (Mac, Safari/Chrome).
//  - F3-2f aus pruef-f3.js wird nicht aufgerufen; F3b-12 deckt dieselbe Aussage mit eigener Probe ab. Die Handzettel sind nicht Teil von F3b.
//  - Ansicht «Lernende» im Original (gefilterte Ansicht) ist laut SPEC «nicht drin» und wird nicht geprüft.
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
    if (!fs.existsSync(f)) throw lage('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; }
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}
function lage(text) { const e = new Error('Lage nicht hergestellt: ' + text); e.lage = true; return e; }

/* ---------- Druck abfangen: läuft in JEDEM Rahmen vor allen Skripten (Kontext-Init) ---------- */
const INIT = '(' + function () {
  window.__messeDruck = function (doc, wie) {
    var w = doc && doc.defaultView, secs = [].slice.call(doc.querySelectorAll('section.page')), vis = 0, txt = [];
    function sichtbar(e) { for (var x = e; x && x.nodeType === 1; x = x.parentElement) { var cs = w.getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; }
    if (w) secs.forEach(function (s) { if (sichtbar(s)) { vis++; txt.push(s.innerText || s.textContent || ''); } });
    return { wie: wie, sections: secs.length, sichtbar: vis, text: txt.join('\n'), ohneFenster: !w };
  };
  try {
    window.print = function () {
      try { var t = window.top; (t.__druecke = t.__druecke || []).push(window.__messeDruck(document, 'init')); } catch (e) { /* Rahmen ohne Zugriff auf top: der direkte Weg unten fängt dann auf */ }
    };
  } catch (e) { /* egal */ }
}.toString() + ')();';

/* ---------- Seite öffnen (eigener Browser-Kontext je Messung) ---------- */
const JS_ALLE = [];
let AKTUELL = 'Start';
let SCHRIFT404 = 0;
const BEKANNT_404 = /\/schriften\/.+\.(woff2|ttf|otf)$/;
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 500); t.jsFehler.push(x); JS_ALLE.push({ ort: AKTUELL, text: x }); });
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 500)); });
  page.on('response', r => { if (r.status() >= 400) { const pf = new URL(r.url()).pathname; if (BEKANNT_404.test(pf)) SCHRIFT404++; } });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && LW.ablage && document.readyState === 'complete', null, 40000); };
  /* Wartet in der Seite, bis fn() ms lang denselben Wert liefert; gibt den Wert zurück. */
  t.ruhe = (fn, ms, max) => page.evaluate(({ f, ms, max }) => new Promise(res => {
    const g = new Function('return (' + f + ')()'); let last = g(), seit = performance.now(), start = performance.now();
    (function tick() {
      const v = g(), jetzt = performance.now();
      if (v !== last) { last = v; seit = jetzt; }
      if (jetzt - seit >= ms || jetzt - start >= max) return res(v);
      setTimeout(tick, 50);
    })();
  }), { f: fn.toString(), ms, max: max || 20000 });
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}
async function mit(browser, name, fn) {
  AKTUELL = name;
  const t = await oeffne(browser, Z.url);
  try { return await fn(t); } finally { await t.ctx.close(); }
}

/* ---------- Probe-Dossiers ---------- */
const M = { A: 'AUFTRAGMARKER', L: 'LOESUNGMARKER', N: 'ANHANGMARKER', G: 'GEGENPROBEMARKER', B2: 'BANDZWEIMARKER', B3: 'BANDDREIMARKER', A2: 'AUFTRAGZWEIMARKER' };
function sec(id, o) {
  return '<section class="page" id="' + id + '">' + (o.label ? '<span class="page-label">' + o.label + '</span>' : '')
    + (o.band ? '<div class="band"><span class="tag">' + o.band + '</span></div>' : '') + '<h1>' + o.h + '</h1><p>' + o.p + '</p><div class="thumbs"><a class="on" href="#' + id + '">Start</a></div><div class="faden2"><a href="#' + id + '">weiter</a></div></section>';
}
function dossier(titel, seiten) {
  return '<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><style>'
    + '.page{width:210mm;height:297mm;position:relative;background:#fff;margin:0}.band{background:#2a6;color:#fff;padding:4mm}'
    + '.page-label{position:absolute;right:8mm;bottom:5mm;font-size:8pt}.thumbs{position:absolute;right:0;top:20mm}.faden2{position:absolute;bottom:5mm;left:10mm}</style></head><body>' + seiten.join('') + '</body></html>';
}
const PROBE = {
  basis: dossier('Probe F3b Basis', [
    sec('s1', { band: 'AUFTRAG 1', h: 'Probe Auftrag', p: 'Auftragstext ' + M.A + '.' }),
    sec('s2', { band: 'LÖSUNG 1', h: 'Probe Lösung', p: 'Lösungstext ' + M.L + '.' })]),
  ohne: dossier('Probe F3b Ohne', [
    sec('s1', { band: 'AUFTRAG 1', h: 'Probe Auftrag', p: 'Auftragstext ' + M.A + '.' }),
    sec('s2', { band: 'AUFTRAG 2', h: 'Zweiter Auftrag', p: 'Zweiter Auftragstext ' + M.A2 + '.' })]),
  voll: dossier('Probe F3b Voll', [
    sec('s1', { band: 'AUFTRAG 1', h: 'Probe Auftrag', p: 'Die Lösung findest du später. ' + M.A + '.' }),
    sec('s2', { band: 'LÖSUNG 1', h: 'Probe Lösung', p: 'Lösungstext ' + M.L + '.' }),
    sec('s3', { band: 'Lösung 1', h: 'Zweite Lösung', p: 'Lösungstext ' + M.B2 + '.' }),
    sec('s4', { band: 'LÖSUNG L3', h: 'Dritte Lösung', p: 'Lösungstext ' + M.B3 + '.' }),
    sec('s5', { label: 'Lösung · Anhang', h: 'Anhang', p: 'Anhangtext ' + M.N + '.' }),
    sec('s6', { band: 'AUFTRAG 2 · Lösungsweg', h: 'Gegenprobe', p: 'Beschreibe deinen Lösungsweg. ' + M.G + '.' })])
};
const LOESUNGSSEITEN_VOLL = 4;

/* ---------- Hilfen ---------- */
const norm = s => String(s || '').replace(/\s+/g, '');
const hat = (text, k) => norm(text).indexOf(M[k]) >= 0;
const kurzM = (marken, keys) => keys.map(k => M[k].replace('MARKER', '') + (marken[k] ? ' da' : ' fehlt')).join(', ');
const LIES_DATEI = async (a) => {
  var u8 = Uint8Array.from(atob(a.b64), c => c.charCodeAt(0));
  if (a.art === 'pdf') {
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return { seiten: doc.numPages, text: txt.join('\n') };
  }
  await LW.ladeSkript('lib/jszip.min.js');
  var z = await JSZip.loadAsync(u8), alle = [], folien = 0, namen = Object.keys(z.files);
  for (var n = 0; n < namen.length; n++) {
    var nm = namen[n];
    if (/^ppt\/slides\/slide\d+\.xml$/.test(nm)) folien++;
    if (!/\.xml$/.test(nm) || z.files[nm].dir) continue;
    alle.push((await z.files[nm].async('string')).replace(/<[^>]+>/g, ' '));
  }
  return { folien: folien, text: alle.join('\n') };
};
/* Einen Export auslösen und die Datei lesen. befehl: z. B. 'export.pdf'. Ergebnis: { keine: Grund } oder { seiten|folien, marken } */
async function exportiere(t, befehl, art) {
  const p = t.page, zeit = 60000;
  await t.warte(() => !(LW.pdf && LW.pdf.laeuft), null, 30000).catch(() => {});
  await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
  const dl = p.waitForEvent('download', { timeout: zeit }).then(d => ({ d }), () => ({ d: null }));
  const fehl = p.waitForSelector('.lw-toast--fehler, [role=alert].lw-toast', { timeout: zeit }).then(() => ({ fehler: true }), () => ({ fehler: false }));
  const lauf = t.lw(b => { if (!LW.befehle || !LW.befehle[b]) return 'fehlt'; return Promise.resolve(LW.fuehreAus(b)).then(v => v === false ? 'gesperrt' : 'ok', () => 'fehler'); }, befehl);
  const nie = new Promise(() => {});
  const erst = await Promise.race([dl.then(x => x.d ? { d: x.d } : nie), fehl.then(x => x.fehler ? { fehler: true } : nie),
    lauf.then(v => v === 'gesperrt' || v === 'fehlt' || v === 'fehler' ? { stopp: v } : nie), new Promise(r => setTimeout(() => r({ zeit: true }), zeit + 2000))]);
  if (!erst.d) return { keine: erst.stopp ? (erst.stopp === 'gesperrt' ? 'Befehl gesperrt' : erst.stopp === 'fehlt' ? 'Befehl ' + befehl + ' fehlt' : 'Befehl wirft einen Fehler') : erst.fehler ? 'Fehlerhinweis' : 'keine Antwort' };
  const bytes = fs.readFileSync(await erst.d.path());
  const r = await t.lw(LIES_DATEI, { b64: bytes.toString('base64'), art });
  const marken = {}; Object.keys(M).forEach(k => { marken[k] = hat(r.text, k); });
  await t.warte(() => !(LW.pdf && LW.pdf.laeuft), null, 30000).catch(() => {});
  return { seiten: r.seiten, folien: r.folien, marken };
}
const WEGE = [['PDF', 'export.pdf', 'pdf'], ['Broschüre', 'export.broschuere', 'pdf'], ['Word', 'export.docx', 'zip'], ['PowerPoint', 'export.pptx', 'zip']];
async function vierWege(t, nurPdfWordPptx) {
  const o = {};
  for (const [name, befehl, art] of WEGE) { if (nurPdfWordPptx && name === 'Broschüre') continue; o[name] = await exportiere(t, befehl, art); }
  return o;
}
function kurzWeg(name, w, keys) {
  if (!w) return name + ': nicht gemessen';
  if (w.keine) return name + ': KEINE DATEI (' + w.keine + ')';
  return name + ' ' + (w.seiten != null ? w.seiten + ' S., ' : '') + (name === 'PowerPoint' && w.folien != null ? w.folien + ' Folie(n), ' : '') + kurzM(w.marken, keys);
}
const wegOk = (w, a, l) => !!w && !w.keine && !!w.marken.A === a && !!w.marken[l || 'L'] === (a ? false : true) || false;
const nurAuftrag = w => !!w && !w.keine && w.marken.A && !w.marken.L;
const beide = w => !!w && !w.keine && w.marken.A && w.marken.L;

/* ---------- Frei gestalten ---------- */
async function freiLage(t, html, name) {
  let r;
  try {
    r = await t.lw(async a => {
      if (!(window.LW && LW.lpFrei && LW.lpFrei.uebernimm)) return { fehlt: 'LW.lpFrei.uebernimm fehlt' };
      var x = await LW.lpFrei.uebernimm(a.html, a.name);
      var z = LW.lpFrei.berichtZeilen ? LW.lpFrei.berichtZeilen(x.bericht).map(q => (q && q.text) || String(q)) : [];
      return { docId: x.docId, zeilen: z };
    }, { html, name });
  } catch (e) { throw lage('Übernahme «Frei gestalten» scheitert: ' + String(e.message).split('\n')[0].slice(0, 200)); }
  if (r.fehlt) throw lage(r.fehlt);
  await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
  return r;
}
const SEITEN_MARKEN = ms => LW.zustand.doc.seiten.map(s => { var j = JSON.stringify(s), o = { fassung: s.fassung || null, marken: [] }; Object.keys(ms).forEach(k => { if (j.indexOf(ms[k]) >= 0) o.marken.push(k); }); return o; });
async function schau(t, opt) {
  await t.lw(o => { LW.fuehreAus('schau.start', o); }, opt);
  await t.warte(() => { var w = document.getElementById('lw-schau'); return !!(w && w.querySelector('.lw-schau-blatt') && LW.schau && LW.schau.zustand()); }, null, 15000);
  const n = await t.lw(() => LW.schau.zustand().anzahl);
  let text = '';
  for (let i = 0; i < n; i++) {
    await t.lw(k => { LW.schau.gehe(k, { ohneUebergang: true }); }, i);
    await t.warte(k => LW.schau.zustand() && LW.schau.zustand().index === k, i, 8000);
    text += ' ' + await t.lw(() => document.getElementById('lw-schau').textContent);
  }
  await t.lw(() => { LW.fuehreAus('schau.ende'); });
  await t.warte(() => !document.getElementById('lw-schau'), null, 10000);
  return { anzahl: n, text };
}
async function editorAnsicht(t) {
  await t.lw(() => { LW.setzeModus('lernende'); });
  await t.warte(() => LW.zustand.modus === 'lernende' && document.querySelector('#lw-seiten .lw-seite'), null, 20000);
  await t.ruhe(() => document.querySelectorAll('#lw-seiten .lw-seite').length + '|' + (document.getElementById('lw-seiten') || { textContent: '' }).textContent.length, 500, 15000);
  return t.lw(a => {
    var gz = LW.editor && LW.editor.gezeigtesDoc ? LW.editor.gezeigtesDoc() : null;
    return { dom: document.querySelectorAll('#lw-seiten .lw-seite').length, domText: (document.getElementById('lw-seiten') || { textContent: '' }).textContent,
      gezeigt: gz ? gz.seiten.length : null, gezeigtJson: gz ? JSON.stringify(gz.seiten) : '' };
  }, null);
}
function freiBasis(browser) {
  return mit(browser, 'Frei BASIS', async t => {
    const l = await freiLage(t, PROBE.basis, 'probe-f3b-basis.html');
    const o = { zeilen: l.zeilen };
    o.seiten = await t.lw(SEITEN_MARKEN, M);
    await t.lw(() => { delete LW.zustand.exportFassung; });
    o.vorgabe = await vierWege(t);
    o.schauVorgabe = await schau(t, { vollbild: false });
    o.lernende = await editorAnsicht(t);
    o.lernendeWege = await vierWege(t);
    o.schauLernende = await schau(t, { vollbild: false });
    await t.lw(() => { LW.setzeModus('bearbeiten'); });
    await t.warte(() => LW.zustand.modus !== 'lernende', null, 10000);
    o.schauKontrolle = await schau(t, { vollbild: false, fassung: 'alle' });
    await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
    o.lehr = await vierWege(t, true);
    return o;
  });
}
function freiVoll(browser) {
  return mit(browser, 'Frei VOLL', async t => {
    const l = await freiLage(t, PROBE.voll, 'probe-f3b-voll.html');
    const o = { zeilen: l.zeilen };
    o.seiten = await t.lw(SEITEN_MARKEN, M);
    await t.lw(() => { delete LW.zustand.exportFassung; });
    o.pdf = await exportiere(t, 'export.pdf', 'pdf');
    return o;
  });
}
function freiOhne(browser) {
  return mit(browser, 'Frei OHNE', async t => {
    const l = await freiLage(t, PROBE.ohne, 'probe-f3b-ohne.html');
    const o = { zeilen: l.zeilen };
    o.seiten = await t.lw(SEITEN_MARKEN, M);
    await t.lw(() => { delete LW.zustand.exportFassung; });
    o.pdf = await exportiere(t, 'export.pdf', 'pdf');
    return o;
  });
}

/* ---------- Original 1:1 ---------- */
const SCHALTER = () => {
  var wurzel = document.querySelector('.lw-hd'), out = [];
  if (!wurzel) return out;
  [].forEach.call(wurzel.querySelectorAll('button,[role=switch],[role=checkbox],[role=button],input'), function (e) {
    if (e.closest('iframe')) return;
    var l = e.closest('label'), t = ((e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '') + ' ' + (e.textContent || '') + ' ' + (l ? l.textContent : '')).replace(/\s+/g, ' ');
    if (/Mit Lösungsseiten/i.test(t) && out.indexOf(e) < 0) out.push(e);
  });
  return out;
};
const SCHALTER_INFO = '(function(){var f=' + SCHALTER.toString() + ';var a=f().filter(function(e){var r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=="hidden"&&c.display!=="none";});return {n:a.length,an:a.length?(a[0].getAttribute("aria-pressed")==="true"||a[0].getAttribute("aria-checked")==="true"||a[0].checked===true):null,tag:a.length?a[0].tagName.toLowerCase():null};})()';
const SCHALTER_KLICK = '(function(){var f=' + SCHALTER.toString() + ';var a=f().filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0;});if(!a.length)return false;a[0].click();return true;})()';
const RAHMEN_BEREIT = () => { var f = document.querySelector('.lw-hd-rahmen'); return !!(f && f.contentDocument && f.contentDocument.querySelectorAll('section.page').length > 0); };
const RAHMEN_SEITEN = () => { var f = document.querySelector('.lw-hd-rahmen'); return f && f.contentDocument ? f.contentDocument.querySelectorAll('section.page').length : -1; };
async function origLage(t, html, name) {
  let id;
  try {
    id = await t.lw(async a => {
      if (!(window.LW && LW.htmlDossier && LW.htmlDossier.ausText)) return null;
      var r = await LW.htmlDossier.ausText(a.html, a.name); return r.doc.id;
    }, { html, name });
  } catch (e) { throw lage('Übernahme «Original 1:1» scheitert: ' + String(e.message).split('\n')[0].slice(0, 200)); }
  if (!id) throw lage('LW.htmlDossier.ausText fehlt');
  await t.warte(RAHMEN_BEREIT, null, 30000);
  return id;
}
const ABLAGE_HTML = id => LW.ablage.laden(id).then(d => d ? d.html : null);
async function htmlSpeichern(t) {
  await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
  const dl = t.page.waitForEvent('download', { timeout: 20000 }).then(d => d, () => null);
  await t.page.locator('.lw-hd-kopf').getByRole('button', { name: /Als HTML speichern/ }).click({ timeout: 10000 });
  const d = await dl;
  if (!d) return { keine: 'kein Download nach «Als HTML speichern»' };
  const text = fs.readFileSync(await d.path(), 'utf8');
  await t.warte(() => /Lösungsseite/.test((document.getElementById('lw-toasts') || { textContent: '' }).textContent), null, 4000).catch(() => {});
  const toast = await t.lw(() => (document.getElementById('lw-toasts') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim());
  const sections = await t.lw(h => new DOMParser().parseFromString(h, 'text/html').querySelectorAll('section.page').length, text);
  const marken = {}; Object.keys(M).forEach(k => { marken[k] = text.indexOf(M[k]) >= 0; });
  return { text, sections, marken, toast, name: d.suggestedFilename() };
}
async function drucken(t) {
  const p = t.page;
  const n0 = await t.lw(() => (window.top.__druecke || []).length);
  await t.lw(() => {   // direkter Weg: der sichtbare Rahmen fängt selbst auf (falls das Kontext-Init in diesem Rahmen nicht läuft)
    var f = document.querySelector('.lw-hd-rahmen');
    if (f && f.contentWindow) f.contentWindow.print = function () { window.top.__druecke = window.top.__druecke || []; window.top.__druecke.push(window.top.__messeDruck(f.contentDocument, 'direkt')); };
  });
  await p.emulateMedia({ media: 'print' });
  let klick = null;
  try {
    klick = await t.lw(() => {
      var b = [].filter.call(document.querySelectorAll('.lw-hd-kopf button'), x => /Als PDF drucken/.test(x.textContent))[0];
      if (!b) return 'Knopf «Als PDF drucken» fehlt'; b.click(); return null;
    });
    if (!klick) await t.warte(n => (window.top.__druecke || []).length > n, n0, 10000).catch(() => {});
  } finally { await p.emulateMedia({ media: null }); }
  const alle = (await t.lw(() => window.top.__druecke || [])).slice(n0);
  if (klick) return { keine: klick };
  if (!alle.length) return { keine: 'kein print()-Aufruf abgefangen' };
  const e = alle[0], marken = {}; Object.keys(M).forEach(k => { marken[k] = hat(e.text, k); });
  return { sichtbar: e.sichtbar, sections: e.sections, wie: e.wie, marken, aufrufe: alle.length };
}
function origBasis(browser) {
  return mit(browser, 'Original BASIS', async t => {
    const id = await origLage(t, PROBE.basis, 'probe-f3b-basis.html');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const o = { };
    o.html0 = await t.lw(ABLAGE_HTML, id);
    o.ansicht0 = await t.lw(RAHMEN_SEITEN);
    o.vorgabe = await htmlSpeichern(t);
    o.druck = await drucken(t);
    o.html1 = await t.lw(ABLAGE_HTML, id);
    o.ansicht1 = await t.lw(RAHMEN_SEITEN);
    // «Speichern»
    await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
    await t.page.locator('.lw-hd-kopf').getByRole('button', { name: /^\s*Speichern\s*$/ }).click({ timeout: 10000 });
    await t.warte(() => /Gespeichert/.test((document.getElementById('lw-toasts') || { textContent: '' }).textContent), null, 20000);
    o.html2 = await t.lw(ABLAGE_HTML, id);
    // Schalter
    o.schalter = await t.page.evaluate(SCHALTER_INFO);
    if (o.schalter.n >= 1) {
      await t.page.evaluate(SCHALTER_KLICK);
      o.nachKlick = await t.lw(() => ({ wahl: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : LW.zustand.exportFassung, auswahl: LW.fassung && LW.fassung.auswahl ? LW.fassung.auswahl() : null }));
      o.schalterAn = (await t.page.evaluate(SCHALTER_INFO)).an;
      o.mitSchalter = await htmlSpeichern(t);
      o.mitSchalterDruck = await drucken(t);
      // Ziel 4: Schliessen, Wahl fällt zurück
      await t.page.locator('.lw-hd-kopf').getByRole('button', { name: /Schliessen/ }).click({ timeout: 10000 });
      await t.warte(() => !document.querySelector('.lw-hd'), null, 20000);
      o.nachSchliessen = await t.lw(() => ({ wahl: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : LW.zustand.exportFassung, auswahl: LW.fassung && LW.fassung.auswahl ? LW.fassung.auswahl() : null }));
      await t.lw(i => { LW.oeffne(i); return null; }, id);
      await t.warte(RAHMEN_BEREIT, null, 30000);
      o.nachOeffnen = await t.page.evaluate(SCHALTER_INFO);
      o.nachOeffnenWahl = await t.lw(() => ({ wahl: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : LW.zustand.exportFassung, auswahl: LW.fassung && LW.fassung.auswahl ? LW.fassung.auswahl() : null }));
      o.nachOeffnenHtml = await htmlSpeichern(t);   // Ziel 4: «Als HTML speichern» gibt nach dem Wiederöffnen wieder die Datei ohne Lösung ab
    }
    return o;
  });
}
function origVoll(browser) {
  return mit(browser, 'Original VOLL', async t => {
    await origLage(t, PROBE.voll, 'probe-f3b-voll.html');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    return { vorgabe: await htmlSpeichern(t) };
  });
}
function origOhne(browser) {
  return mit(browser, 'Original OHNE', async t => {
    const id = await origLage(t, PROBE.ohne, 'probe-f3b-ohne.html');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const o = {};
    o.html0 = await t.lw(ABLAGE_HTML, id);
    o.schalter = await t.page.evaluate(SCHALTER_INFO);
    o.vorgabe = await htmlSpeichern(t);
    return o;
  });
}

/* Review-Mangel 1: Schalter im Modus «Lernende». Der Modus wird mit LW.setzeModus gesetzt (das ist der Weg des Programms: der Umschalter #lw-modus ruft genau diese Funktion). */
const WAHL = () => ({ wahl: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : LW.zustand.exportFassung, auswahl: LW.fassung && LW.fassung.auswahl ? LW.fassung.auswahl() : null });
function origModus(browser) {
  return mit(browser, 'Original BASIS Modus Lernende', async t => {
    await origLage(t, PROBE.basis, 'probe-f3b-basis.html');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const o = {};
    await t.lw(() => { LW.setzeModus('lernende'); });
    await t.warte(() => LW.zustand.modus === 'lernende', null, 10000);
    o.modus = await t.lw(() => LW.zustand.modus);
    o.dossierOffen = await t.lw(() => !!document.querySelector('.lw-hd'));
    o.schalter = await t.page.evaluate(SCHALTER_INFO);
    o.vorhanden = await t.lw('(' + SCHALTER.toString() + ')().length');   // auch unsichtbare Schalter im DOM
    o.gesperrt = await t.lw('(function(){var a=(' + SCHALTER.toString() + ')();return a.length?(a[0].disabled===true||a[0].getAttribute("aria-disabled")==="true"):null;})()');
    // Klick-Versuch: sichtbar → echter Klick (Playwright), sonst nichts zu klicken
    o.geklickt = false;
    if (o.schalter.n >= 1) {
      o.geklickt = await t.page.evaluate(SCHALTER_KLICK);
    }
    o.nachKlick = await t.lw(WAHL);
    o.nachKlickSchalter = await t.page.evaluate(SCHALTER_INFO);
    o.schliessenWeg = 'Knopf';
    try { await t.page.locator('.lw-hd-kopf').getByRole('button', { name: /Schliessen/ }).click({ timeout: 5000 }); }
    catch (e) { o.schliessenWeg = 'LW.htmlDossier.schliessen()'; await t.lw(() => LW.htmlDossier.schliessen(true)); }
    await t.warte(() => !document.querySelector('.lw-hd'), null, 20000);
    o.nachSchliessen = await t.lw(WAHL);
    return o;
  });
}
/* Review-Mangel 2: Marken im Rahmen löschen, dann drucken. */
function origMarken(browser) {
  return mit(browser, 'Original BASIS Marken weg', async t => {
    await origLage(t, PROBE.basis, 'probe-f3b-basis.html');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const zaehle = () => { var f = document.querySelector('.lw-hd-rahmen'), d = f && f.contentDocument; return d ? d.querySelectorAll('[data-lw-loesung]').length : -1; };
    const o = {};
    o.markenVorher = await t.lw(zaehle);
    o.entfernt = await t.lw(() => { var d = document.querySelector('.lw-hd-rahmen').contentDocument, n = d.querySelectorAll('[data-lw-loesung]'); [].forEach.call(n, x => x.removeAttribute('data-lw-loesung')); return n.length; });
    o.markenNachLoeschen = await t.lw(zaehle);
    o.druck = await drucken(t);
    o.markenNachDruck = await t.lw(zaehle);
    return o;
  });
}

/* ---------- Bausteine und Bearbeitbar ---------- */
function bausteine(browser) {
  return mit(browser, 'Bausteine BASIS', async t => {
    let r;
    try {
      r = await t.lw(async a => {
        if (!(window.LW && LW.importHtml && LW.importHtml.ausText)) return { fehlt: 'LW.importHtml.ausText fehlt' };
        var x = await LW.importHtml.ausText(a.html, a.name); return { docId: x.docId, bericht: JSON.stringify(x.bericht) };
      }, { html: PROBE.basis, name: 'probe-f3b-basis.html' });
    } catch (e) { throw lage('Übernahme «In Bausteine umwandeln» scheitert: ' + String(e.message).split('\n')[0].slice(0, 200)); }
    if (r.fehlt) throw lage(r.fehlt);
    await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
    const o = { bericht: r.bericht };
    o.marke = await t.lw(() => {
      var d = LW.zustand.doc, n = { seiten: d.seiten.length, seitenLehr: d.seiten.filter(s => s.fassung === 'lehr').length, bloeckeLehr: 0 };
      LW.dossier.jederBlockAlle(d, b => { if (b.fassung === 'lehr') n.bloeckeLehr++; });
      n.hat = !!(LW.fassung && LW.fassung.hat(d)); return n;
    });
    await t.lw(() => { delete LW.zustand.exportFassung; });
    o.vorgabe = await exportiere(t, 'export.pdf', 'pdf');
    await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
    o.lehr = await exportiere(t, 'export.pdf', 'pdf');
    return o;
  });
}
function bearbeitbar(browser) {
  return mit(browser, 'Bearbeitbar BASIS', async t => {
    let r;
    try {
      r = await t.lw(async a => {
        if (!(window.LW && LW.lernpfad && LW.lernpfad.uebernimm)) return { fehlt: 'LW.lernpfad.uebernimm fehlt' };
        var x = await LW.lernpfad.uebernimm(a.html, a.name); return { docId: x.docId };
      }, { html: PROBE.basis, name: 'probe-f3b-basis.html' });
    } catch (e) { throw lage('Übernahme «Bearbeitbar» scheitert: ' + String(e.message).split('\n')[0].slice(0, 200)); }
    if (r.fehlt) throw lage(r.fehlt);
    await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
    const o = {};
    o.loesung = await t.lw(() => LW.zustand.doc.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length);
    o.seiten = await t.lw(() => LW.zustand.doc.seiten.length);
    await t.lw(() => { delete LW.zustand.exportFassung; });
    o.vorgabe = await exportiere(t, 'export.pdf', 'pdf');
    await t.lw(() => { LW.setzeModus('lernende'); });
    await t.warte(() => LW.zustand.modus === 'lernende', null, 10000);
    o.ansicht = await t.lw(() => { var d = LW.editor.gezeigtesDoc ? LW.editor.gezeigtesDoc() : null; return d ? { seiten: d.seiten.length, loesung: d.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length, marker: JSON.stringify(d.seiten).indexOf('LOESUNGMARKER') >= 0 } : null; });
    await t.lw(() => { LW.setzeModus('bearbeiten'); });
    await t.warte(() => LW.zustand.modus !== 'lernende', null, 10000);
    await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
    o.lehr = await exportiere(t, 'export.pdf', 'pdf');
    return o;
  });
}

/* ---------- Messungen (je einmal) ---------- */
let Z, BROWSER;
const MESS = {};
const messung = (name, fn) => MESS[name] || (MESS[name] = fn(BROWSER));
const M_ = { freiBasis: () => messung('freiBasis', freiBasis), freiVoll: () => messung('freiVoll', freiVoll), freiOhne: () => messung('freiOhne', freiOhne),
  origBasis: () => messung('origBasis', origBasis), origVoll: () => messung('origVoll', origVoll), origOhne: () => messung('origOhne', origOhne),
  origModus: () => messung('origModus', origModus), origMarken: () => messung('origMarken', origMarken),
  bausteine: () => messung('bausteine', bausteine), bearbeitbar: () => messung('bearbeitbar', bearbeitbar) };

/* ================= Prüfzeilen ================= */
const loesSeiten = seiten => seiten.filter(s => s.marken.indexOf('L') >= 0);
async function f3b_1() {
  const o = await M_.freiBasis(), s = o.seiten;
  const L = s.filter(x => x.marken.indexOf('L') >= 0), A = s.filter(x => x.marken.indexOf('A') >= 0);
  if (L.length !== 1 || A.length !== 1) throw lage('Probe BASIS ergibt nicht je eine Auftrags- und Lösungsseite (Auftrag ' + A.length + ', Lösung ' + L.length + ', Seiten ' + s.length + ').');
  const ok = L[0].fassung === 'lehr' && !A[0].fassung;
  return { ok, text: 'Seiten ' + s.length + '; Lösungsseite fassung «' + L[0].fassung + '» (erwartet «lehr»); Auftragsseite fassung «' + A[0].fassung + '» (erwartet keine)' };
}
async function f3b_2() {
  const o = await M_.freiBasis(), v = o.vorgabe;
  const ok = ['PDF', 'Broschüre', 'Word', 'PowerPoint'].every(n => nurAuftrag(v[n])) && v.PDF.seiten === 1 && v.PowerPoint.folien === 1;
  return { ok, text: 'Vorgabe: ' + ['PDF', 'Broschüre', 'Word', 'PowerPoint'].map(n => kurzWeg(n, v[n], ['A', 'L'])).join(' | ') + ' (erwartet: PDF 1 S., PowerPoint 1 Folie, kein LOESUNG)' };
}
async function f3b_3() {
  const o = await M_.freiBasis(), v = o.lernendeWege, e = o.lernende;
  const wege = ['PDF', 'Broschüre', 'Word', 'PowerPoint'].every(n => nurAuftrag(v[n])) && v.PDF.seiten === 1 && v.PowerPoint.folien === 1;
  const domOk = e.dom === 1 && e.domText.indexOf(M.L) < 0 && e.gezeigtJson.indexOf(M.L) < 0;
  const sv = o.schauVorgabe, sl = o.schauLernende, sk = o.schauKontrolle;
  if (sk.anzahl < 2 || !hat(sk.text, 'L')) throw lage('Kontrolle der Schau misslungen: mit Wahl «alles» zeigt die Vorführung ' + sk.anzahl + ' Seite(n) und LOESUNGMARKER ' + hat(sk.text, 'L') + '.');
  const schauOk = sv.anzahl === 1 && !hat(sv.text, 'L') && sl.anzahl === 1 && !hat(sl.text, 'L');
  return { ok: wege && domOk && schauOk, text: 'Ansicht «Lernende»: ' + ['PDF', 'Broschüre', 'Word', 'PowerPoint'].map(n => kurzWeg(n, v[n], ['A', 'L'])).join(' | ') + '; Editor: ' + e.dom + ' Seite(n) im DOM, LOESUNGMARKER im DOM ' + (e.domText.indexOf(M.L) >= 0) + ', gezeigtes Dokument ' + e.gezeigt + ' Seite(n); Schau Vorgabe-Ansicht ' + sv.anzahl + ' Seite(n), LOESUNG ' + hat(sv.text, 'L') + '; Schau Ansicht «Lernende» ' + sl.anzahl + ' Seite(n), LOESUNG ' + hat(sl.text, 'L') };
}
async function f3b_4() {
  const o = await M_.freiBasis(), v = o.lehr;
  const kontrolleFehlt = ['PDF', 'Word', 'PowerPoint'].filter(n => !beide(v[n]));
  const ok = kontrolleFehlt.length === 0;
  return { ok, text: 'Wahl «Lehrperson»: ' + ['PDF', 'Word', 'PowerPoint'].map(n => kurzWeg(n, v[n], ['A', 'L'])).join(' | ') };
}
async function f3b_5() {
  const o = await M_.origBasis(), v = o.vorgabe;
  if (v.keine) return { ok: false, text: v.keine };
  const ok = v.marken.A && !v.marken.L && v.sections === 1;
  return { ok, text: 'Datei «' + v.name + '»: ' + kurzM(v.marken, ['A', 'L']) + ', ' + v.sections + ' section.page (erwartet 1)' };
}
async function f3b_6() {
  const o = await M_.origBasis(), d = o.druck;
  if (d.keine) return { ok: false, text: d.keine };
  const ok = d.marken.A && !d.marken.L && d.sichtbar === 1;
  return { ok, text: 'print()-Aufruf (' + d.wie + ', ' + d.aufrufe + ' Aufruf(e)) sieht ' + kurzM(d.marken, ['A', 'L']) + '; sichtbare section.page ' + d.sichtbar + ' von ' + d.sections + ' (erwartet 1)' };
}
async function f3b_7() {
  const o = await M_.origBasis(), n = await M_.origOhne();
  const mit_ = o.schalter.n, ohne = n.schalter.n;
  let teil = 'Schalter bei BASIS: ' + mit_ + ' (erwartet 1), bei OHNE: ' + ohne + ' (erwartet 0)';
  if (mit_ < 1) return { ok: false, text: teil + '; ohne Schalter nicht prüfbar, ob HTML und Druck mit Schalter beide Seiten abgeben' };
  const h = o.mitSchalter, d = o.mitSchalterDruck;
  const hOk = h && !h.keine && h.marken.A && h.marken.L, dOk = d && !d.keine && d.marken.A && d.marken.L;
  teil += '; Schalter an (' + (o.schalterAn ? 'steht auf an' : 'steht NICHT auf an') + ', Wahl ' + o.nachKlick.wahl + '): HTML ' + (h && !h.keine ? kurzM(h.marken, ['A', 'L']) : 'keine Datei') + ', Druck ' + (d && !d.keine ? kurzM(d.marken, ['A', 'L']) : d ? d.keine : '?');
  return { ok: mit_ === 1 && ohne === 0 && !!o.schalterAn && !!hOk && !!dOk, text: teil };
}
async function f3b_8() {
  const o = await M_.origBasis();
  const gleich = o.html0 != null && o.html0 === o.html1, schreibt = typeof o.html2 === 'string' && o.html2.indexOf(M.L) >= 0 && o.html2.indexOf(M.A) >= 0;
  if (typeof o.html0 === 'string' && o.html0.indexOf(M.L) < 0) throw lage('doc.html der Probe enthält LOESUNGMARKER schon vor den Ausgaben nicht.');
  return { ok: gleich && schreibt, text: 'doc.html nach HTML-Ausgabe und Druck ' + (gleich ? 'unverändert' : 'VERÄNDERT (' + (o.html0 || '').length + ' → ' + (o.html1 || '').length + ' Zeichen)') + '; nach «Speichern» ' + (schreibt ? 'enthält es AUFTRAGMARKER und LOESUNGMARKER' : 'enthält nicht beide Marker') };
}
async function f3b_9() {
  const o = await M_.origBasis();
  return { ok: o.ansicht0 === 2 && o.ansicht1 === 2, text: 'section.page im Rahmen: ' + o.ansicht0 + ' vor, ' + o.ansicht1 + ' nach den Ausgaben (erwartet 2)' };
}
async function f3b_10() {
  const f = await M_.freiVoll(), o = await M_.origVoll();
  const marke = k => f.seiten.filter(s => s.marken.indexOf(k) >= 0);
  const lehr = k => marke(k).length === 1 && marke(k)[0].fassung === 'lehr';
  const frei = lehr('L') && lehr('B2') && lehr('B3'), freiA = marke('A').length === 1 && !marke('A')[0].fassung;
  const v = o.vorgabe;
  if (v.keine) return { ok: false, text: 'Original: ' + v.keine };
  const orig = !v.marken.L && !v.marken.B2 && !v.marken.B3, origA = v.marken.A;
  return { ok: frei && freiA && orig && origA, text: 'Frei: «LÖSUNG 1» ' + (lehr('L') ? 'lehr' : 'keine Marke') + ', «Lösung 1» ' + (lehr('B2') ? 'lehr' : 'keine Marke') + ', «LÖSUNG L3» ' + (lehr('B3') ? 'lehr' : 'keine Marke') + ', Seite mit «Lösung» im Fliesstext ' + (freiA ? 'ohne Marke (richtig)' : 'MARKIERT') +
    '; Original-Datei (Vorgabe): ' + kurzM(v.marken, ['L', 'B2', 'B3', 'A']) };
}
async function f3b_11() {
  const o = await M_.bausteine(), v = o.vorgabe, l = o.lehr;
  const ok = !!v && !v.keine && v.marken.A && !v.marken.L && v.seiten === 1 && !!l && !l.keine && l.seiten === 2 && l.marken.A && l.marken.L;
  return { ok, text: 'Marken im Dokument: ' + o.marke.seitenLehr + ' Seite(n) und ' + o.marke.bloeckeLehr + ' Block/Blöcke «lehr» (von ' + o.marke.seiten + ' Seiten); ' + kurzWeg('PDF Vorgabe', v, ['A', 'L']) + ' (erwartet 1 S., ohne LOESUNG); ' + kurzWeg('PDF «Lehrperson»', l, ['A', 'L']) + ' (erwartet 2 S., beide)' + (process.env.LW_BAUSTEINE_OFFEN === '1' ? ' [Vorstudie offen gemeldet: zählt nicht]' : ''), info: process.env.LW_BAUSTEINE_OFFEN === '1' };
}
async function f3b_12() {
  const o = await M_.bearbeitbar();
  if (o.loesung !== 1) throw lage('«Bearbeitbar übernehmen» erkennt in der Probe BASIS ' + o.loesung + ' Lösungsseiten (erwartet 1).');
  if (!o.lehr || o.lehr.keine || !o.lehr.marken.L || !o.lehr.marken.A) return { ok: false, text: 'Kontrolle: PDF bei Wahl «Lehrperson» ' + (o.lehr && o.lehr.keine ? 'ohne Datei (' + o.lehr.keine + ')' : 'ohne beide Marker') };
  const ok = nurAuftrag(o.vorgabe) && !!o.ansicht && o.ansicht.loesung === 0 && !o.ansicht.marker;
  return { ok, text: kurzWeg('PDF Vorgabe', o.vorgabe, ['A', 'L']) + '; Ansicht «Lernende»: ' + (o.ansicht ? o.ansicht.seiten + ' Seite(n), ' + o.ansicht.loesung + ' Lösungsseite(n)' : 'nicht lesbar') + '; ' + kurzWeg('PDF «Lehrperson»', o.lehr, ['A', 'L']) };
}
async function f3b_13() {
  const f = await M_.freiOhne(), o = await M_.origOhne();
  const p = f.pdf;
  const freiBericht = f.zeilen.filter(z => /Lösungsseite|Nur Lehrperson/.test(z));   // Satz des Berichts der Übernahme (SPEC Ziel 8): darf ohne Lösungsseite nicht erscheinen
  const freiOk = !p.keine && p.seiten === f.seiten.length && p.marken.A && p.marken.A2 && f.seiten.every(s => !s.fassung) && freiBericht.length === 0;
  const v = o.vorgabe;
  if (v.keine) return { ok: false, text: 'Original: ' + v.keine };
  const origOk = v.text === o.html0 && v.sections === 2 && !/Lösungsseite/.test(v.toast);
  return { ok: freiOk && origOk, text: 'Frei: ' + f.seiten.length + ' Seiten im Dokument, ' + (p.keine ? 'PDF: ' + p.keine : 'PDF ' + p.seiten + ' S., ' + kurzM(p.marken, ['A', 'A2'])) + ', Seiten mit Fassung ' + f.seiten.filter(s => s.fassung).length + ', Bericht der Übernahme (' + f.zeilen.length + ' Zeilen) mit Lösungsseiten-Satz ' + (freiBericht.length ? 'JA («' + freiBericht.join(' / ').slice(0, 100) + '»)' : 'nein') + '; Original: Datei ' + (v.text === o.html0 ? 'gleich doc.html' : 'WEICHT von doc.html AB') + ', ' + v.sections + ' section.page, Hinweis auf Lösungsseiten ' + (/Lösungsseite/.test(v.toast) ? 'JA' : 'nein') };
}
async function f3b_Z4() {
  const o = await M_.origBasis();
  if (o.schalter.n < 1) return { ok: false, text: 'Schalter «Mit Lösungsseiten» fehlt (' + o.schalter.n + '), Rückfall beim Schliessen nicht prüfbar' };
  const zu = o.nachSchliessen, auf = o.nachOeffnen;
  const wasAn = o.nachKlick.wahl === 'lehr' || o.nachKlick.wahl === 'alle';
  if (!wasAn) return { ok: false, text: 'Der Schalter setzt die Wahl nicht (nach Klick exportFassung «' + o.nachKlick.wahl + '», auswahl «' + o.nachKlick.auswahl + '»)' };
  const h = o.nachOeffnenHtml, hOk = !!h && !h.keine && h.marken.A && !h.marken.L;
  const ok = zu.wahl !== 'lehr' && zu.wahl !== 'alle' && zu.auswahl === 'lern' && auf.n === 1 && auf.an === false && hOk;
  return { ok, text: 'Schalter an → exportFassung «' + o.nachKlick.wahl + '»; nach Schliessen «' + zu.wahl + '» (auswahl ' + zu.auswahl + '); nach erneutem Öffnen Schalter ' + auf.n + ' Stück, ' + (auf.an ? 'AN' : 'aus') + ', auswahl ' + o.nachOeffnenWahl.auswahl + '; «Als HTML speichern» danach: ' + (h && !h.keine ? kurzM(h.marken, ['A', 'L']) + ' (erwartet Auftrag da, Lösung fehlt)' : 'KEINE DATEI' + (h && h.keine ? ' (' + h.keine + ')' : '')) };
}
async function f3b_Z8a() {
  const f = await M_.freiVoll(), b = await M_.bausteine();
  const zeile = f.zeilen.filter(z => /Lösungsseite/.test(z));
  const nenntZahl = zeile.some(z => new RegExp('\\b' + LOESUNGSSEITEN_VOLL + '\\s+Lösungsseite').test(z) && /Nur Lehrperson/i.test(z));
  const bMarkiert = b.marke.seitenLehr + b.marke.bloeckeLehr > 0, bNennt = /Lösungsseite/.test(b.bericht);
  const bausteineOffen = process.env.LW_BAUSTEINE_OFFEN === '1';
  const ok = nenntZahl && (bausteineOffen || !bMarkiert || bNennt);
  return { ok, text: 'Frei (Probe VOLL, ' + LOESUNGSSEITEN_VOLL + ' Lösungsseiten): ' + (zeile.length ? 'Bericht «' + zeile.join(' / ').slice(0, 140) + '»' : 'keine Berichtszeile mit «Lösungsseite» (' + f.zeilen.length + ' Zeilen)') + '; Bausteine: ' + (bMarkiert ? 'Lösungsseite markiert, Bericht ' + (bNennt ? 'nennt sie' : 'nennt sie NICHT') : 'nichts markiert' + (bausteineOffen ? ' (Vorstudie offen gemeldet)' : '')) };
}
async function f3b_Z8b() {
  const b = await M_.origBasis(), v = await M_.origVoll();
  const meldung = x => { const m = /(\d+)\s+Lösungsseite/.exec(x.toast || ''); return { n: m ? +m[1] : null, nicht: /nicht in der Datei/.test(x.toast || ''), schalter: /Schalter/.test(x.toast || '') }; };
  if (b.vorgabe.keine || v.vorgabe.keine) return { ok: false, text: 'keine Datei: ' + (b.vorgabe.keine || v.vorgabe.keine) };
  const mb = meldung(b.vorgabe), mv = meldung(v.vorgabe);
  const ok = mb.n === 1 && mb.nicht && mb.schalter && mv.n === LOESUNGSSEITEN_VOLL && mv.nicht && mv.schalter;
  return { ok, text: 'BASIS: Meldung ' + (mb.n != null ? mb.n + ' Lösungsseite(n), «nicht in der Datei» ' + mb.nicht + ', Hinweis auf Schalter ' + mb.schalter : 'ohne Lösungsseiten-Satz') + ' (erwartet 1); VOLL: ' + (mv.n != null ? mv.n + ' Lösungsseite(n)' : 'ohne Lösungsseiten-Satz') + ' (erwartet ' + LOESUNGSSEITEN_VOLL + '), «nicht in der Datei» ' + mv.nicht + ', Hinweis auf Schalter ' + mv.schalter + '; Toast BASIS «' + String(b.vorgabe.toast).slice(0, 110) + '»' };
}
async function f3b_Z3() {
  const f = await M_.freiVoll(), o = await M_.origVoll();
  const N = f.seiten.filter(s => s.marken.indexOf('N') >= 0);
  if (N.length !== 1) throw lage('Probe VOLL: Seite mit ANHANGMARKER ' + N.length + '-mal (erwartet 1).');
  const v = o.vorgabe;
  if (v.keine) return { ok: false, text: 'Original: ' + v.keine };
  const ok = N[0].fassung === 'lehr' && !v.marken.N && !f.pdf.keine && !f.pdf.marken.N;
  return { ok, text: 'Frei: Seite mit .page-label «Lösung · Anhang» fassung «' + N[0].fassung + '» (erwartet lehr), PDF Vorgabe ' + (f.pdf.keine ? f.pdf.keine : 'ANHANG ' + (f.pdf.marken.N ? 'da' : 'fehlt') + ', ' + f.pdf.seiten + ' S.') + '; Original-Datei: ANHANG ' + (v.marken.N ? 'da' : 'fehlt') };
}
async function f3b_Zg() {
  const f = await M_.freiVoll(), o = await M_.origVoll();
  const G = f.seiten.filter(s => s.marken.indexOf('G') >= 0), A = f.seiten.filter(s => s.marken.indexOf('A') >= 0);
  if (G.length !== 1 || A.length !== 1) throw lage('Probe VOLL: Gegenprobe-/Auftragsseite nicht je einmal gefunden (' + G.length + '/' + A.length + ').');
  const v = o.vorgabe;
  if (v.keine) return { ok: false, text: 'Original: ' + v.keine };
  const ok = !G[0].fassung && !A[0].fassung && v.marken.G && v.marken.A;
  return { ok, text: 'Frei: Gegenprobe-Seite (Band «AUFTRAG 2 · Lösungsweg») fassung «' + G[0].fassung + '», Fliesstext-Seite fassung «' + A[0].fassung + '» (erwartet keine); Original-Datei (Vorgabe): ' + kurzM(v.marken, ['G', 'A']) };
}

async function f3b_K1() {
  const o = await M_.origModus();
  if (o.modus !== 'lernende' || !o.dossierOffen) throw lage('Modus «Lernende» bei offenem Original-Dossier nicht hergestellt (Modus ' + o.modus + ', Dossier offen ' + o.dossierOffen + ').');
  const sichtbar = o.schalter.n, gesperrt = o.gesperrt === true;
  const nichtLehr = w => w.wahl !== 'lehr' && w.wahl !== 'alle';
  const wahlOk = nichtLehr(o.nachKlick) && nichtLehr(o.nachSchliessen) && o.nachSchliessen.auswahl === 'lern';
  const an = o.nachKlickSchalter.n ? o.nachKlickSchalter.an : null;
  const anzeigeOk = an !== true;   // ein sichtbarer Schalter darf nicht auf «an» stehen, solange die Wahl nicht an ist
  const ok = wahlOk && anzeigeOk;
  return { ok, text: 'Modus «Lernende» (gesetzt mit LW.setzeModus, direkter Weg des Umschalters): Schalter sichtbar ' + sichtbar + ', im DOM ' + o.vorhanden + ', gesperrt ' + (o.gesperrt === null ? 'n/a' : gesperrt) + ', geklickt ' + o.geklickt + '; exportFassung nach Klick-Versuch «' + o.nachKlick.wahl + '» (auswahl ' + o.nachKlick.auswahl + '), Schalter aria-pressed ' + (an === null ? 'n/a' : an) + '; nach Schliessen (' + o.schliessenWeg + ') «' + o.nachSchliessen.wahl + '» (auswahl ' + o.nachSchliessen.auswahl + ') (erwartet: weder lehr noch alle, auswahl lern)' };
}
async function f3b_K2() {
  const o = await M_.origMarken(), d = o.druck;
  if (o.markenVorher < 1) throw lage('Probe BASIS: nach dem Laden trägt keine Seite die Marke data-lw-loesung (' + o.markenVorher + '); Ausgangslage nicht gegeben.');
  if (o.markenNachLoeschen !== 0) throw lage('Marken liessen sich im Rahmen nicht entfernen (' + o.markenNachLoeschen + ' übrig).');
  if (d.keine) return { ok: false, text: d.keine };
  const ok = d.marken.A && !d.marken.L && d.sichtbar === 1 && o.markenNachDruck === 1;
  return { ok, text: 'Marken im Rahmen vorher ' + o.markenVorher + ', entfernt ' + o.entfernt + ', danach ' + o.markenNachLoeschen + '; print() (' + d.wie + ', ' + d.aufrufe + ' Aufruf(e)) sieht ' + kurzM(d.marken, ['A', 'L']) + ', sichtbare section.page ' + d.sichtbar + ' von ' + d.sections + ' (erwartet 1); Marken nach dem Druck ' + o.markenNachDruck + ' (erwartet 1)' };
}

const KRITERIEN = [
  ['F3b-1', 'Frei: nur die Lösungsseite trägt fassung lehr', f3b_1],
  ['F3b-2', 'Frei: PDF, Broschüre, Word, PowerPoint in der Vorgabe ohne Lösung', f3b_2],
  ['F3b-3', 'Frei: Ansicht «Lernende» (Dateien, Editor, Schau) ohne Lösung', f3b_3],
  ['F3b-4', 'Frei Gegenprobe: Wahl «Lehrperson» hat beide Seiten', f3b_4],
  ['F3b-5', 'Original: «Als HTML speichern» ohne Lösungsseite, 1 section.page', f3b_5],
  ['F3b-6', 'Original: Druck sieht die Lösungsseite nicht', f3b_6],
  ['F3b-7', 'Original: Schalter «Mit Lösungsseiten» nur bei Lösungsseiten, mit an alles', f3b_7],
  ['F3b-8', 'Original: doc.html unverändert, «Speichern» behält die Lösung', f3b_8],
  ['F3b-9', 'Original: Ansicht zeigt beide Seiten', f3b_9],
  ['F3b-10', 'Erkennung: LÖSUNG 1, Lösung 1, LÖSUNG L3 ja, Fliesstext nein', f3b_10],
  ['F3b-11', 'Bausteine: PDF Vorgabe 1 Seite ohne Lösung, Lehrperson 2 Seiten', f3b_11],
  ['F3b-12', 'Wächter: Bearbeitbar übernehmen unverändert', f3b_12],
  ['F3b-13', 'Wächter: Probe ohne Lösungsseite unverändert', f3b_13],
  ['F3b-Z4', 'Ziel 4: Schalter fällt beim Schliessen auf aus', f3b_Z4],
  ['F3b-Z8a', 'Ziel 8: Bericht nennt die Lösungsseiten (Frei, Bausteine)', f3b_Z8a],
  ['F3b-Z8b', 'Ziel 8: Meldung nach «Als HTML speichern» nennt sie (Original)', f3b_Z8b],
  ['F3b-Z3', 'Erkennung an .page-label «Lösung · Anhang»', f3b_Z3],
  ['F3b-Zg', 'Gegenprobe: «Lösungsweg» im Band/Fliesstext bleibt', f3b_Zg],
  ['F3b-K1', 'Review 1: Schalter im Modus «Lernende» setzt keine Lehr-Wahl', f3b_K1],
  ['F3b-K2', 'Review 2: Druck setzt die Marken selbst', f3b_K2]
];

(async () => {
  const t0 = Date.now();
  let rot = 0, fehler = 0, gelaufen = 0;
  try {
    Z = await ziel();
    BROWSER = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    console.log('Prüfung F3b (Lösungsseiten in der Fassung «Lernende» bei allen Übernahmearten) gegen ' + Z.bau);
  } catch (e) {
    console.log('FEHLER Prüfung selbst gescheitert (Start): ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
    process.exit(2);
  }
  const nur = process.env.LW_NUR ? process.env.LW_NUR.split(',').map(s => s.trim()) : null;
  const wahl = KRITERIEN.filter(k => !nur || nur.indexOf(k[0]) >= 0);
  for (const [id, titel, fn] of wahl) {
    const s = Date.now(); AKTUELL = id; gelaufen++;
    try {
      const r = await fn();
      if (!r.ok && !r.info) rot++;
      console.log((r.info ? 'info ' : r.ok ? 'ok   ' : 'ROT  ') + id + ' ' + titel + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    } catch (e) {
      const msg = String(e && e.message || e).split('\n')[0].slice(0, 300);
      if (e && (e.lage || e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError)) { fehler++; console.log('FEHLER ' + id + ' ' + titel + ' | Prüfung selbst gescheitert: ' + msg); }
      else { rot++; console.log('ROT  ' + id + ' ' + titel + ' | Messung nicht möglich: ' + msg + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)'); }
    }
  }
  try { await BROWSER.close(); } catch (e) { /* schon zu */ }
  Z.close();
  // Schrift-Netzfehler («A network error occurred.») zählen nicht, solange die Schriften-Anfragen 404 liefern (Umgebung, kein Fehler im Programm; wie in pruef-u1c.js)
  const netz = e => /^A network error occurred\.?\s*$/.test(e.text.split('\n')[0]);
  const jsFehl = SCHRIFT404 > 0 ? JS_ALLE.filter(e => !netz(e)) : JS_ALLE, ausgen = JS_ALLE.length - jsFehl.length;
  const jsOk = jsFehl.length === 0; if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'F3b-JS Massstab 1: 0 pageerror über den ganzen Lauf | ' + jsFehl.length + ' pageerror' + (ausgen ? ' (dazu ' + ausgen + ' Schrift-Netzfehler «A network error occurred.» ausgenommen, ' + SCHRIFT404 + ' Antworten 404 auf /schriften/)' : '') + (jsFehl.length ? ' (erste drei: ' + jsFehl.slice(0, 3).map(x => '[' + x.ort + '] ' + x.text.split('\n')[0].slice(0, 160)).join(' || ') + ')' : ''));
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + (gelaufen + 1) + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + (gelaufen + 1) + ' ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

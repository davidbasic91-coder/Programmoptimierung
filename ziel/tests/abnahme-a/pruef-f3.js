// Abnahmeprüfung für Paket F3 (docs/SPEC.md, Abschnitt «Paket F3»): Serienbrief-PDF, einheitliche Lernenden-Fassung, Lernpfad-PDF.
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle grün, 1 = mindestens eines ROT, 2 = Prüfung selbst gescheitert.
//
// Aufruf (in ziel/):  node tests/abnahme-a/pruef-f3.js [PFAD-ODER-URL zu einer anderen index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen),
//           LW_NUR=F3-1a,F3-2b (nur diese Kriterien; Teile der Nummer genügen, z. B. «F3-2»).
// Voraussetzung: Playwright ist vorhanden (wie bei ziel/tests/browser/*.js). Nichts wird installiert. Auf Zustände wird gewartet, nie mit fester Wartezeit.
//
// Geprüft wird am ERGEBNIS: erzeugte Datei (PDF-Text über pdf.js, Word/PowerPoint über den Text aller XML-Teile im ZIP), PDF-Seitenzahl, Folienzahl,
// Text der Vorführung im DOM. Nicht geprüft wird, WO im Code gefiltert wird (07-dossier.js oder 56-fassung.js ist gleich).
// Es wird NICHT vorausgesetzt, dass LW.fassung.wahl() / exportFassung / LW.lpPdf.einbetten so heissen wie heute; Vorgabe und Wirkung werden gemessen.
//
// Kriterien (Nummern F3-n; die Spalte «SPEC» sagt, woher):
//  F3-1a  SPEC Ja/Nein 1 (SONST-Q01/Q09)   Dokument mit Textfluss, mind. 6 Seiten, Serie mit 2 Zeilen, Knopf «Als ein PDF speichern» im Seriendruck-Dialog.
//         Grün = jede der 2 Kopien steht vollständig im PDF: Alle 16 Absätze beider Kopien (Zeilenwert + Absatzmarke und Schlussmarke), keine leere PDF-Seite,
//         PDF-Seitenzahl >= 2 x Seitenzahl der Vorlage.
//  F3-1b  SPEC Ziel 1 (Q10, kein eigenes Ja/Nein)  Anker-IDs: Vorlage mit Objekt, das an einen Absatz verankert ist (rahmen.anker.block). Grün = in jeder Kopie zeigt
//         der Anker auf einen Absatz DER KOPIE (nicht der Vorlage), und die beiden Kopien zeigen auf verschiedene Absätze.
//  F3-2a  Entscheid Auftraggeber «Standard überall Lernende»  Vorgabewert der Exportfassung ohne jede Wahl: LW.fassung.wahl(), vorgewählter Knopf im Export-Panel,
//         vorgewähltes Radio im Dialog «Vorführen». (Für PDF, Word, PowerPoint, Handzettel misst F3-2b die Wirkung der Vorgabe an den Dateien.)
//  F3-2b  SPEC Ja/Nein 2, erster Teil (SEC-09/68/87, Q29, UX-10)  Präsentation (und Dokument) mit: Absatz «Nur Lehrperson» (Block), «Nur Lehrperson» im Satz, Kasten mit
//         Lösung, Sprechernotiz, Kommentar. Export OHNE jede Wahl der Fassung in PDF, Word, PowerPoint, Handzettel (1 Folie, Notizenseiten).
//         Grün = in keiner Datei steht LEHRBLOCK, LEHRTEXT, LOESUNGSTEXT, NOTIZTEXT, KOMMENTARTEXT; Kontrolle: SICHTBAR1 und KASTENTEXT stehen drin (sonst Exit 2).
//         Handzettel-Notizenseiten dürfen im Standard ganz fehlen (gesperrt) oder ohne Notiz erscheinen.
//  F3-2c  SPEC Ja/Nein 2, F5-Vorführung  Befehl schau.start (wie die Taste F5) ohne Wahl. Grün = der Text der Vorführung enthält keine Lehrperson-Stellen.
//         Kontrolle: mit ausdrücklicher Wahl «alles» (fassung 'alle') sind sie sichtbar (sonst Exit 2). Dazu der Weg über den Dialog «Vorführen …» mit Vorgabe.
//  F3-2d  SPEC Ja/Nein 2, zweiter Teil  Ausdrückliche Wahl «Lehrperson» (exportFassung 'lehr'). Grün = in PDF, Word, PowerPoint, Handzettel stehen LEHRBLOCK, LEHRTEXT und
//         LOESUNGSTEXT; die Notiz steht in PowerPoint und in den Handzettel-Notizenseiten, der Kommentar in Word (die anderen Formate können das nicht tragen).
//  F3-2e  SPEC Ziel 2 (UX-10, SONST-03 #8)  Export-Panel zeigt die Fassungswahl auch dann, wenn nur eines vorhanden ist: nur Kasten-Lösung, nur Notiz, nur Kommentar.
//  F3-2f  Entscheid Auftraggeber (SONST-62)  Lernpfad-Dokument mit Seite der Vorlage «loesung» («Lösung · Anhang»). Grün = im Standard-PDF und in der Ansicht
//         «Lernende» fehlt der Seitentext (LOESUNGSSEITE); Kontrolle: mit ausdrücklicher Wahl «Lehrperson» steht er in der PDF-Datei (sonst Exit 2).
//  F3-3   SPEC Ziel 3 (SONST-Q02, kein eigenes Ja/Nein)  Bericht von Word- und PowerPoint-Export (LW.docxExport.meldungen, LW.pptx.meldungen) bei Wahl «Lehrperson» mit Kasten-Lösung
//         und Fassungsstelle. Grün = ein Satz nennt Lösung/Fassung UND den Wiedereinlesen/Import-Fall («normaler Text»). HEURISTIK (Stichwörter), Wortlaut unsicher.
//  F3-4   SPEC Ja/Nein 3 (SONST-Q12)  Musteransicht öffnen (muster.ansicht), dann PDF und PowerPoint. Grün = so viele PDF-Seiten und Folien wie echte Folien, und
//         LW.fassung.fuerExport(Dokument) enthält keine Seite mit musterSeite, im Standard und bei Wahl «Lehrperson».
//  F3-5   SPEC Ja/Nein 4 (BUG-20/PERF-14)  Lernpfad-Dokument (4 Seiten), PDF-Export, LW.lpPdf.einbetten mitgezählt. Grün = genau 1 Aufruf. Zweiter Lauf mit künstlich
//         scheiternder Rasterung der Unterlage (window.Image meldet onerror): Grün = der Exportbericht (LW.pdf.letzterBericht) ist danach nicht leer
//         (erster Lauf: leer als Kontrolle, sonst Exit 2).
//
// Voraussetzung für die Handzettel-Teile (F3-2b, F3-2d): neben index.html muss schriften/InterVariable.woff2 liegen (ziel/neu/schriften ist in dieser Umgebung leer, die Datei
// liegt nicht im Repo). Fehlt sie, werden die Handzettel-Wege als «NICHT GEMESSEN» gemeldet und das Kriterium bleibt ROT, auch wenn der Rest stimmt (nie grün ohne Messung).
// Grundlinie F3-1a: Schon das PDF der Vorlage selbst verliert heute einzelne Absatzenden (gemessen: nur 10 von 16 Schlussmarken). F3-1a rechnet das den Kopien nicht an
// (verglichen wird mit dem, was die Vorlage im PDF hat); ob das ein eigener Fund ist, ist ungeprüft.
//
// Grenzen, bewusst nicht automatisch geprüft (MANUELL, Schrittfolge):
//  M1  Taste F5 im echten Fenster und Vollbild: Dokument mit «Nur Lehrperson»-Absatz öffnen, F5 drücken, Folie ansehen. Erwartet: Absatz fehlt. (F3-2c nutzt den Befehl.)
//  M2  Referentenansicht (Notizen, Ansicht «referent» in 71-referent.js) ist ein eigener Weg für die Lehrperson und wird hier nicht geprüft; Notizen sind dort gewollt.
//  M3  Bausteine-Fenster (57-bausteine.js, SEC-68): Dokument mit Kasten-Lösung, «Bausteine» öffnen, Vorschau/Einfügen eines eigenen Bausteins mit Lösung.
//      Erwartet im Standard: Lösung nicht sichtbar bzw. nicht eingefügt. Es gibt hier keinen stabilen Zugriff auf die Fensteroberfläche, darum nur manuell.
//  M4  Wiedereinlesen: exportierte Word-/PowerPoint-Datei (Wahl «Lehrperson») in Word/PowerPoint öffnen und im Werkzeug wieder importieren. Erwartet: Lösung/Fassungstext steht
//      als normaler Text da (Aussage des Berichts, F3-3 prüft nur den Berichtstext).
//  M5  HTML-Export («Als HTML speichern», 35-htmldossier.js): betrifft nur importierte HTML-Dossiers (Original), nicht die Fassung; kein Exportweg der Fassungslogik. Nicht geprüft.
//  M6  Projektdatei (projekt.speichern) ist eine Sicherung mit allem und folgt der Fassung nicht (gewollt). Nicht geprüft.
//  M7  Word/PowerPoint/PDF öffnen und mit blossem Auge prüfen (Layout). Hier gelesen wird nur Text.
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

/* ---------- Seite öffnen (eigener Browser-Kontext je Kriterium) ---------- */
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [], fehl404: [] };
  page.on('response', r => { if (r.status() >= 400) t.fehl404.push(r.url()); });
  page.on('pageerror', e => t.jsFehler.push(String(e.stack || e.message).slice(0, 500)));
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 500)); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}

/* ---------- Lagen (laufen in der Seite) ---------- */
const MARKEN = { sichtbar: 'SICHTBAR1', kasten: 'KASTENTEXT', lehrblock: 'LEHRBLOCK', lehrtext: 'LEHRTEXT', loesung: 'LOESUNGSTEXT', notiz: 'NOTIZTEXT', kommentar: 'KOMMENTARTEXT' };
const VERBOTEN_IM_STANDARD = ['lehrblock', 'lehrtext', 'loesung', 'notiz', 'kommentar'];

/* Neues Dokument anlegen und warten, bis es offen ist. art: 'praesentation' | 'dokument' */
async function neu(t, titel, art) {
  await t.lw(a => LW.neu(a.titel, a.art), { titel, art });
  await t.warte(a => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === a, art);
}
/* Inhalt der Fassungs-Lage. was: Teilmenge von { lehrblock, lehrtext, kasten, notiz, kommentar } (Vorgabe: alles) */
const LAGE_INHALT = (arg) => {
  var art = arg.art, w = arg.was;
  var bl = [LW.neuerBlock('standard', 'SICHTBAR1')];
  if (w.lehrblock) { var b = LW.neuerBlock('standard', 'LEHRBLOCK'); b.fassung = 'lehr'; bl.push(b); }
  if (w.lehrtext) bl.push(LW.neuerBlock('standard', 'Vorn <span data-lw-fassung="lehr">LEHRTEXT</span> hinten'));
  if (w.kasten) { var k = LW.kasten.neu(LW.kasten.arten().filter(function (a) { return a.teile && a.teile.loesung; })[0].id); k.text = 'KASTENTEXT'; k.loesung = 'LOESUNGSTEXT'; bl.push(k); }
  if (w.kommentar) bl.push(LW.neuerBlock('standard', 'Mit <span data-lw-kommentar="k_f3">KOMMENTIERT</span> Marke'));
  LW.aendern('Lage Fassung', function (d) {
    if (art === 'praesentation') {
      var s1 = LW.neueSeite(d, 'zwei-inhalte'), s2 = LW.neueSeite(d, 'zwei-inhalte');
      var f1 = s1.rahmen.filter(function (r) { return r.typ === 'text' && r.rolle !== 'titel'; }), f2 = s2.rahmen.filter(function (r) { return r.typ === 'text' && r.rolle !== 'titel'; });
      f1[0].bloecke = bl; f1[1].bloecke = [LW.neuerBlock('standard', 'SICHTBAR2')];
      f2[0].bloecke = [LW.neuerBlock('standard', 'SICHTBAR3')];
      if (w.notiz) s1.notizen = 'NOTIZTEXT';
      d.seiten = [s1, s2];
    } else {
      var st = Object.values(d.stories || {})[0];
      st.bloecke = bl;
      if (w.notiz && d.seiten[0]) d.seiten[0].notizen = 'NOTIZTEXT';
    }
    if (w.kommentar) d.kommentare = [{ id: 'k_f3', autor: 'Pruefung', zeit: new Date().toISOString(), text: 'KOMMENTARTEXT', erledigt: false, antworten: [], anker: { typ: 'text' } }];
  });
};
const ALLES = { lehrblock: true, lehrtext: true, kasten: true, notiz: true, kommentar: true };
async function lage(t, titel, art, was) {
  await neu(t, titel, art);
  await t.lw(LAGE_INHALT, { art, was: was || ALLES });
  await t.warte(a => { var d = LW.zustand.doc; return d && d.seiten.length >= (a === 'praesentation' ? 2 : 1) && document.querySelectorAll('#lw-seiten .lw-rahmen').length > 0; }, art);
  await t.lw(() => LW.jetztSpeichern(true));
}

/* ---------- Dateien lesen (in der Seite) ---------- */
const LIES_DATEI = async (a) => {
  var u8 = Uint8Array.from(atob(a.b64), c => c.charCodeAt(0));
  if (a.art === 'pdf') {
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [], leer = 0;
    for (var i = 1; i <= doc.numPages; i++) {
      var s = (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ');
      txt.push(s); if (!s.trim()) leer++;
    }
    return { seiten: doc.numPages, leer: leer, text: txt.join('\n') };
  }
  await LW.ladeSkript('lib/jszip.min.js');
  var z = await JSZip.loadAsync(u8), alle = [], folien = 0;
  var namen = Object.keys(z.files);
  for (var n = 0; n < namen.length; n++) {
    var nm = namen[n];
    if (/^ppt\/slides\/slide\d+\.xml$/.test(nm)) folien++;
    if (!/\.xml$/.test(nm) || z.files[nm].dir) continue;
    alle.push((await z.files[nm].async('string')).replace(/<[^>]+>/g, ' '));
  }
  return { folien: folien, text: alle.join('\n') };
};
const norm = s => String(s || '').replace(/\s+/g, '');
function marken(text) {
  const n = norm(text), o = {};
  for (const k of Object.keys(MARKEN)) o[k] = n.indexOf(MARKEN[k]) >= 0;
  return o;
}

/* Wartet, bis ein früherer Export fertig ist (Sperren des Kerns frei, kein Fortschrittshinweis). Zustand, nicht Zeit. */
async function ruhe(t) {
  await t.warte(() => !(LW.pdf && LW.pdf.laeuft) && !document.querySelector('.lw-toast [class*=fortschritt], .lw-fortschritt'), null, 30000).catch(() => {});
  await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
}
/* Einen Export auslösen und den Download oder das Ausbleiben abwarten.
   start: Funktion in der Seite (löst aus; kann ein Versprechen liefern, dessen Wert false = «gesperrt» heisst).
   Ergebnis: { datei: bytes|null, gesperrt, fehler, zeit, meldungen } */
async function exportiere(t, start, arg, opt) {
  opt = opt || {};
  const p = t.page, vor404 = t.fehl404.length, vorTE = t.jsFehler.concat(t.konsole).filter(x => /TypeError/.test(x)).length;
  await ruhe(t);
  const dl = p.waitForEvent('download', { timeout: opt.zeit || 40000 }).then(d => ({ d }), () => ({ d: null }));
  const fehl = p.waitForSelector('.lw-toast--fehler, [role=alert].lw-toast', { timeout: opt.zeit || 40000 }).then(() => ({ fehler: true }), () => ({ fehler: false }));
  await t.lw(new Function('a', 'window.__gesperrt = undefined; var r = (' + start.toString() + ')(a); Promise.resolve(r).then(function (v) { window.__gesperrt = v === false ? "ja" : "nein"; }, function () { window.__gesperrt = "fehler"; }); return null;'), arg);
  p.waitForSelector('[role=dialog] .lw-knopf-haupt, [role=dialog] button.haupt', { timeout: 2500 }).then(k => { if (opt.dialogBestaetigen) return k.click(); }, () => {}).catch(() => {});
  const gesperrt = t.warte(() => window.__gesperrt === 'ja', null, opt.zeit || 40000).then(() => ({ gesperrt: true }), () => new Promise(() => {}));
  const erst = await Promise.race([dl.then(x => x.d ? { d: x.d } : new Promise(() => {})), fehl.then(x => x.fehler ? { fehler: true } : new Promise(() => {})), gesperrt, new Promise(r => setTimeout(() => r({ zeit: true }), (opt.zeit || 40000) + 2000))]);
  const aus = { datei: null, gesperrt: !!erst.gesperrt, fehler: !!erst.fehler, zeit: !!erst.zeit, typeErrors: t.jsFehler.concat(t.konsole).filter(x => /TypeError/.test(x)).length - vorTE };
  if (erst.d) {
    aus.datei = fs.readFileSync(await erst.d.path());
    aus.name = erst.d.suggestedFilename();
    aus.meldungen = await t.lw(() => ({ docx: (LW.docxExport && LW.docxExport.meldungen || []).slice(), pptx: (LW.pptx && LW.pptx.meldungen || []).slice(), pdf: (LW.pdf && LW.pdf.letzterBericht || []).slice() }));
  }
  aus.schriftFehlt = t.fehl404.slice(vor404).some(u => /\/schriften\//.test(u));
  await ruhe(t);
  return aus;
}
async function lies(t, aus, art) {
  if (!aus.datei) return null;
  const r = await t.lw(LIES_DATEI, { b64: aus.datei.toString('base64'), art });
  r.marken = marken(r.text);
  return r;
}
const START = {
  pdf: () => LW.fuehreAus('export.pdf'),
  docx: () => LW.fuehreAus('export.docx'),
  pptx: () => LW.fuehreAus('export.pptx'),
  hz1: () => LW.handzettel.speichere('1'),
  hznotiz: () => LW.handzettel.speichere('notizen')
};
const ARTEN = { pdf: 'pdf', docx: 'zip', pptx: 'zip', hz1: 'pdf', hznotiz: 'pdf' };

/* ---------- Messung der Fassungswirkung: gemeinsam für F3-2b, F3-2d, F3-3 (einmal je Lauf) ---------- */
let matrixMerk = null;
function matrix(browser, z) {
  if (!matrixMerk) matrixMerk = messeMatrix(browser, z);
  return matrixMerk;
}
async function messeMatrix(browser, z) {
  const erg = { standard: {}, lehr: {}, einsatz: {} };
  // Präsentation: PDF, Word, PowerPoint, Handzettel 1 Folie, Notizenseiten
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, 'F3 Fassung Praesentation', 'praesentation');
    erg.einsatz.wahlVorgabe = await t.lw(() => ({ exportFassung: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : LW.zustand.exportFassung, wahl: LW.fassung.wahl() }));
    for (const modus of ['standard', 'lehr']) {
      await t.lw(m => { if (m === 'lehr') LW.zustand.exportFassung = 'lehr'; else delete LW.zustand.exportFassung; }, modus);
      for (const was of ['pdf', 'docx', 'pptx', 'hz1', 'hznotiz']) {
        const aus = await exportiere(t, START[was]);
        const r = await lies(t, aus, ARTEN[was]);
        erg[modus]['praes-' + was] = { unmessbar: !aus.datei && aus.schriftFehlt, gesperrt: aus.gesperrt, fehler: aus.fehler, zeit: aus.zeit, typeErrors: aus.typeErrors, marken: r && r.marken, seiten: r && r.seiten, meldungen: aus.meldungen };
      }
    }
  } finally { await t.ctx.close(); }
  // Dokument mit Textfluss: PDF und Word
  const t2 = await oeffne(browser, z.url);
  try {
    await lage(t2, 'F3 Fassung Dokument', 'dokument');
    for (const modus of ['standard', 'lehr']) {
      await t2.lw(m => { if (m === 'lehr') LW.zustand.exportFassung = 'lehr'; else delete LW.zustand.exportFassung; }, modus);
      for (const was of ['pdf', 'docx']) {
        const aus = await exportiere(t2, START[was]);
        const r = await lies(t2, aus, ARTEN[was]);
        erg[modus]['dok-' + was] = { gesperrt: aus.gesperrt, fehler: aus.fehler, zeit: aus.zeit, typeErrors: aus.typeErrors, marken: r && r.marken, seiten: r && r.seiten, meldungen: aus.meldungen };
      }
    }
  } finally { await t2.ctx.close(); }
  // Kontrolle: jede Messung hat eine Datei mit dem sichtbaren Text, ausser gesperrten Notizenseiten im Standard
  for (const modus of ['standard', 'lehr']) for (const k of Object.keys(erg[modus])) {
    const e = erg[modus][k];
    const darfFehlen = modus === 'standard' && /hznotiz$/.test(k) && e.gesperrt && !e.unmessbar;
    if (darfFehlen || e.unmessbar) continue;
    if (!e.marken) throw new Error('Lage nicht hergestellt: ' + modus + '/' + k + ' ergab keine Datei (' + (e.fehler ? 'Fehlerhinweis' : e.zeit ? 'keine Antwort' : e.gesperrt ? 'gesperrt' : '?') + ').');
    if (!e.marken.sichtbar || (!/hznotiz$/.test(k) && !e.marken.kasten)) throw new Error('Lage nicht hergestellt: ' + modus + '/' + k + ' enthält den normalen Text nicht (SICHTBAR1 ' + e.marken.sichtbar + ', KASTENTEXT ' + e.marken.kasten + ').');
  }
  return erg;
}
const WEGE = ['praes-pdf', 'praes-docx', 'praes-pptx', 'praes-hz1', 'praes-hznotiz', 'dok-pdf', 'dok-docx'];
const WEG_NAME = { 'praes-pdf': 'PDF', 'praes-docx': 'Word', 'praes-pptx': 'PowerPoint', 'praes-hz1': 'Handzettel', 'praes-hznotiz': 'Handzettel-Notizen', 'dok-pdf': 'PDF(Dok)', 'dok-docx': 'Word(Dok)' };

/* ================= F3-1a Serienbrief als PDF ================= */
const N_ABS = 16;
async function serieLage(t, mitAnker) {
  await neu(t, 'F3-1 Serienbrief', 'dokument');
  await t.lw(a => LW.aendern('Inhalt', d => {
    var st = Object.values(d.stories || {})[0], lang = ' Satz mit etwas mehr Text, damit der Absatz lang wird und die Seite füllt.'.repeat(25);
    st.bloecke = Array.from({ length: a.n }, (_, i) => LW.neuerBlock('standard', 'ABS' + i + ' «Name» ' + lang + ' ENDE' + i));
  }), { n: N_ABS });
  await t.warte(() => LW.zustand.doc.seiten.length >= 6, null, 40000);
  if (mitAnker) {
    await t.lw(() => LW.aendern('Anker', d => {
      var st = Object.values(d.stories)[0], ziel = st.bloecke[1];
      var s0 = d.seiten[0];
      s0.rahmen.push({ id: LW.neueId('r'), typ: 'text', rolle: 'frei', x: 150, y: 20, b: 40, h: 15, bloecke: [LW.neuerBlock('standard', 'ANKERTEXT')], anker: { block: ziel.id, art: 'eigen', dx: 0, dy: 0 } });
    }));
  }
  await t.lw(() => LW.aendern('Serie', d => { d.serie = { spalten: ['Name'], zeilen: [['Anna'], ['Beat']] }; }));
  await flussRuhig(t);
  await t.lw(() => LW.jetztSpeichern(true));
  return t.lw(() => LW.zustand.doc.seiten.length);
}
/* Der Umbruch läuft asynchron (10d-fluss.js, F.plane). Die Seitenzahl >= 6 ist schon mittendrin erfüllt; ohne dieses Warten exportierte die Kontrolle
   in etwa 1 von 6 Läufen einen Zwischenstand (gemessen 9.12.2026: 18 Läufe ohne, 2 rot; 10 Läufe mit, 0 rot). Zustands-, kein Zeitwarten. */
async function flussRuhig(t) {
  await t.warte(() => !LW.fluss.beschaeftigt(), null, 30000);
  await t.warte(() => new Promise(r => { var n = 0; (function f() { if (LW.fluss.beschaeftigt()) return r(false); if (++n > 10) return r(true); setTimeout(f, 50); })(); }), null, 30000);
}
async function f3_1a(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const seitenJe = await serieLage(t, false);
    if (seitenJe < 6) throw new Error('Lage nicht hergestellt: Vorlage hat ' + seitenJe + ' Seiten (gebraucht: 6).');
    // Grundlinie: die Vorlage selbst als PDF. Was dort schon fehlt, wird den Kopien nicht angelastet (Grundlinie ist die heutige Ausgabe der Vorlage).
    const kt = await exportiere(t, START.pdf, null, { zeit: 60000 }), kl = await lies(t, kt, 'pdf');
    if (!kl) throw new Error('Kontrolle misslungen: schon die Vorlage ergibt kein PDF.');
    const nk = norm(kl.text), grundAbs = [], grundEnde = [];
    for (let i = 0; i < N_ABS; i++) { if (nk.indexOf('ABS' + i + '«Name»') >= 0) grundAbs.push(i); if (new RegExp('ENDE' + i + '(?!\\d)').test(nk)) grundEnde.push(i); }
    if (grundAbs.length < N_ABS - 2) throw new Error('Kontrolle misslungen: schon die Vorlage zeigt nur ' + grundAbs.length + ' von ' + N_ABS + ' Absatzanfängen im PDF.');
    await t.lw(() => LW.fuehreAus('serie.zeigen'));
    await t.page.locator('[data-knopf="als-pdf"]').waitFor({ timeout: 15000 });
    const grundPdf = await t.page.locator('[data-knopf="als-pdf"]').getAttribute('aria-disabled');
    if (grundPdf === 'true') throw new Error('Lage nicht hergestellt: Knopf «Als ein PDF speichern» ist gesperrt.');
    const vorTE = t.jsFehler.concat(t.konsole).filter(x => /TypeError/.test(x)).length;
    const dl = t.page.waitForEvent('download', { timeout: 90000 }).then(d => ({ d }), () => ({ d: null }));
    const fehl = t.page.waitForSelector('.lw-toast--fehler', { timeout: 90000 }).then(() => ({ fehler: true }), () => ({ fehler: false }));
    await t.page.locator('[data-knopf="als-pdf"]').click();
    const erst = await Promise.race([dl.then(x => x.d ? { d: x.d } : new Promise(() => {})), fehl.then(x => x.fehler ? { fehler: true } : new Promise(() => {})), new Promise(r => setTimeout(() => r({ zeit: true }), 92000))]);
    if (!erst.d) return { ok: false, text: erst.fehler ? 'Fehlerhinweis statt PDF' : 'keine Datei (Zeit)' };
    const bytes = fs.readFileSync(await erst.d.path());
    const r = await t.lw(LIES_DATEI, { b64: bytes.toString('base64'), art: 'pdf' });
    const n = norm(r.text), fehlt = [];
    for (const name of ['Anna', 'Beat']) for (const i of grundAbs) if (n.indexOf('ABS' + i + name) < 0) fehlt.push('ABS' + i + ' ' + name);
    const endeAnz = i => (n.match(new RegExp('ENDE' + i + '(?!\\d)', 'g')) || []).length;
    const endeFehlt = []; for (const i of grundEnde) if (endeAnz(i) < 2) endeFehlt.push('ENDE' + i + ' x' + endeAnz(i));
    const te = t.jsFehler.concat(t.konsole).filter(x => /TypeError/.test(x)).length - vorTE;
    const ok = r.leer === 0 && r.seiten >= 2 * kl.seiten && fehlt.length === 0 && endeFehlt.length === 0 && te === 0;
    return { ok, text: 'PDF ' + r.seiten + ' S. (Vorlage im Editor ' + seitenJe + ' S., ihr eigenes PDF ' + kl.seiten + ' S.; erwartet >= ' + 2 * kl.seiten + '), leere Seiten ' + r.leer + '; Absatzanfänge fehlend ' + fehlt.length + ' von ' + 2 * grundAbs.length +
      (fehlt.length ? ' (z. B. ' + fehlt.slice(0, 3).join(', ') + ')' : '') + '; Schlussmarken fehlend ' + endeFehlt.length + ' von ' + grundEnde.length + ' (Grundlinie: Vorlagen-PDF hat selbst nur ' + grundEnde.length + ' von ' + N_ABS + ')' + (endeFehlt.length ? ' (z. B. ' + endeFehlt.slice(0, 3).join(', ') + ')' : '') + (te ? '; TypeError ' + te : '') };
  } finally { await t.ctx.close(); }
}

/* ================= F3-1b Anker-IDs ================= */
async function f3_1b(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await serieLage(t, true);
    const m = await t.lw(() => {
      var d = LW.zustand.doc, urIds = {}, anzUr = 0;
      LW.dossier.jederBlockAlle(d, b => { urIds[b.id] = 1; });
      d.seiten.forEach(s => (s.rahmen || []).forEach(r => { if (r.anker && r.anker.block) anzUr++; }));
      var neu = LW.serie.erzeuge(d, d.serie), alle = {}, proKopie = [];
      LW.dossier.jederBlockAlle(neu, b => { alle[b.id] = 1; });
      var je = d.seiten.length;
      for (var k = 0; k < 2; k++) {
        var ziele = [];
        neu.seiten.slice(k * je, (k + 1) * je).forEach(s => (s.rahmen || []).forEach(r => { if (r.anker && r.anker.block) ziele.push(r.anker.block); }));
        proKopie.push(ziele);
      }
      return { anzUr: anzUr, proKopie: proKopie, nichtDa: proKopie.map(l => l.filter(id => !alle[id]).length), alt: proKopie.map(l => l.filter(id => urIds[id]).length) };
    });
    if (m.anzUr !== 1) throw new Error('Lage nicht hergestellt: Vorlage hat ' + m.anzUr + ' verankerte Objekte (erwartet 1; das Verankern wurde vom Programm geändert?).');
    const [a, b] = m.proKopie;
    const ok = a.length === 1 && b.length === 1 && m.nichtDa[0] === 0 && m.nichtDa[1] === 0 && m.alt[0] === 0 && m.alt[1] === 0 && a[0] !== b[0];
    return { ok, text: 'Anker je Kopie ' + a.length + '/' + b.length + '; zeigt auf unbekannten Absatz ' + m.nichtDa[0] + '/' + m.nichtDa[1] + '; zeigt noch auf Absatz der Vorlage ' + m.alt[0] + '/' + m.alt[1] + '; Kopien verschieden ' + (a[0] && b[0] && a[0] !== b[0] ? 'ja' : 'NEIN') };
  } finally { await t.ctx.close(); }
}

/* ================= F3-2a Vorgabe ================= */
async function f3_2a(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, 'F3-2a Vorgabe', 'praesentation');
    const vorgabe = await t.lw(() => ({ gesetzt: LW.zustand.exportFassung === undefined ? 'nicht gesetzt' : String(LW.zustand.exportFassung), wahl: LW.fassung.wahl() }));
    // Export-Panel (Ansicht «Export»)
    await t.lw(() => LW.zeigeAnsicht('export'));
    await t.warte(() => document.querySelector('#ansicht-export .lw-ex-karte'), null, 15000);
    const panel = await t.lw(() => {
      var g = document.querySelector('#ansicht-export .lw-ex-fassung');
      if (!g) return { da: false };
      var an = Array.prototype.filter.call(g.querySelectorAll('button[aria-pressed="true"]'), b => true).map(b => b.getAttribute('data-fassung'));
      return { da: true, vorgewaehlt: an.join(',') };
    });
    await t.lw(() => LW.zeigeAnsicht('editor'));
    await t.warte(() => LW.zustand.ansicht === 'editor');
    // Dialog «Vorführen …»
    await t.lw(() => { LW.fuehreAus('schau.zeigen'); });
    await t.page.locator('[role=dialog] input[name="lw-schau-fassung"]').first().waitFor({ timeout: 10000 }).catch(() => {});
    const radio = await t.lw(() => { var r = document.querySelector('[role=dialog] input[name="lw-schau-fassung"]:checked'); return r ? r.value : null; });
    await t.page.getByRole('button', { name: 'Abbrechen', exact: true }).click().catch(() => {});
    const ok = vorgabe.wahl === 'lern' && panel.da && panel.vorgewaehlt === 'lern' && radio === 'lern';
    return { ok, text: 'LW.fassung.wahl() «' + vorgabe.wahl + '» (exportFassung ' + vorgabe.gesetzt + '); Export-Panel ' + (panel.da ? 'vorgewählt «' + panel.vorgewaehlt + '»' : 'ohne Fassungswahl') + '; Dialog Vorführen vorgewählt «' + radio + '»' };
  } finally { await t.ctx.close(); }
}

/* ================= F3-2b Standard-Export ================= */
async function f3_2b(browser, z) {
  const m = await matrix(browser, z), s = m.standard, leck = [], ohne = [], unm = [];
  for (const w of WEGE) {
    const e = s[w]; if (!e) continue;
    if (e.unmessbar) { unm.push(WEG_NAME[w]); continue; }
    if (!e.marken) { ohne.push(WEG_NAME[w] + ' (gesperrt)'); continue; }
    const da = VERBOTEN_IM_STANDARD.filter(k => e.marken[k]);
    if (da.length) leck.push(WEG_NAME[w] + ': ' + da.map(k => MARKEN[k]).join('+'));
  }
  const ok = leck.length === 0 && unm.length === 0;
  return { ok, text: (unm.length ? 'NICHT GEMESSEN (Schriftdatei schriften/InterVariable.woff2 fehlt in dieser Umgebung, Handzettel nicht erzeugbar): ' + unm.join(', ') + '. ' : '') + 'Standard (ohne Wahl) ' + (ok ? 'ohne Lehrperson-Inhalt in allen ' + WEGE.length + ' Wegen' : 'LECK in ' + leck.length + ' von ' + WEGE.length + ' Wegen: ' + leck.join(' | ')) + (ohne.length ? '; ohne Datei: ' + ohne.join(', ') : '') };
}

/* ================= F3-2d Wahl «Lehrperson» ================= */
async function f3_2d(browser, z) {
  const m = await matrix(browser, z), l = m.lehr, fehlt = [], unm = [];
  const noetig = { 'praes-pdf': ['lehrblock', 'lehrtext', 'loesung'], 'praes-docx': ['lehrblock', 'lehrtext', 'loesung', 'kommentar'], 'praes-pptx': ['lehrblock', 'lehrtext', 'loesung', 'notiz'], 'praes-hz1': ['lehrblock', 'lehrtext', 'loesung'],
    'praes-hznotiz': ['notiz'], 'dok-pdf': ['lehrblock', 'lehrtext', 'loesung'], 'dok-docx': ['lehrblock', 'lehrtext', 'loesung', 'kommentar'] };
  for (const w of WEGE) {
    const e = l[w]; if (e && e.unmessbar) { unm.push(WEG_NAME[w]); continue; }
    if (!e || !e.marken) { fehlt.push(WEG_NAME[w] + ': keine Datei'); continue; }
    const f = noetig[w].filter(k => !e.marken[k]);
    if (f.length) fehlt.push(WEG_NAME[w] + ' ohne ' + f.map(k => MARKEN[k]).join('+'));
  }
  const ok = fehlt.length === 0 && unm.length === 0;
  return { ok, text: (unm.length ? 'NICHT GEMESSEN (Schriftdatei fehlt, Handzettel nicht erzeugbar): ' + unm.join(', ') + '. ' : '') + 'Wahl «Lehrperson» ' + (fehlt.length === 0 ? 'enthält in allen ' + (WEGE.length - unm.length) + ' gemessenen Wegen alles Erwartete' : 'unvollständig in ' + fehlt.length + ' von ' + WEGE.length + ' Wegen: ' + fehlt.join(' | ')) };
}

/* ================= F3-2c F5-Vorführung ================= */
async function f3_2c(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, 'F3-2c Vorfuehrung', 'praesentation');
    const lesen = () => t.lw(() => { var w = document.getElementById('lw-schau'); return w ? (w.textContent || '') : null; });
    async function zeigen(startFn, arg) {
      await t.lw(new Function('a', '(' + startFn.toString() + ')(a); return null;'), arg);
      await t.warte(() => { var w = document.getElementById('lw-schau'); return w && w.querySelector('.lw-schau-blatt') && w.textContent.indexOf('SICHTBAR1') >= 0; }, null, 15000);
      const text = await lesen();
      await t.lw(() => { LW.fuehreAus('schau.ende'); });
      await t.warte(() => !document.getElementById('lw-schau'));
      return marken(text);
    }
    const kontrolle = await zeigen(a => LW.fuehreAus('schau.start', a), { vollbild: false, fassung: 'alle' });
    if (!kontrolle.lehrblock || !kontrolle.lehrtext) throw new Error('Kontrolle misslungen: auch mit Wahl «alles» zeigt die Vorführung die Lehrperson-Stellen nicht (LEHRBLOCK ' + kontrolle.lehrblock + ', LEHRTEXT ' + kontrolle.lehrtext + '); Prüfung wäre wertlos.');
    const f5 = await zeigen(a => LW.fuehreAus('schau.start', a), { vollbild: false });
    // Weg über den Dialog «Vorführen …» (Vorgabe, ohne ändern)
    await t.lw(() => { LW.ablage.merke && LW.ablage.merke('schau', {}); });
    await t.lw(() => { LW.fuehreAus('schau.zeigen'); });
    await t.page.getByRole('button', { name: 'Vorführen', exact: true }).waitFor({ timeout: 10000 });
    await t.page.locator('[role=dialog] input[type=checkbox]').first().uncheck().catch(() => {});
    await t.page.getByRole('button', { name: 'Vorführen', exact: true }).click();
    await t.warte(() => { var w = document.getElementById('lw-schau'); return w && w.querySelector('.lw-schau-blatt') && w.textContent.indexOf('SICHTBAR1') >= 0; }, null, 15000);
    const dlg = marken(await lesen());
    await t.lw(() => { LW.fuehreAus('schau.ende'); });
    const leckF5 = ['lehrblock', 'lehrtext', 'loesung'].filter(k => f5[k]), leckDlg = ['lehrblock', 'lehrtext', 'loesung'].filter(k => dlg[k]);
    const ok = leckF5.length === 0 && leckDlg.length === 0;
    return { ok, text: 'F5 (schau.start ohne Wahl) zeigt ' + (leckF5.length ? leckF5.map(k => MARKEN[k]).join('+') : 'nichts Lehrpersonenhaftes') + '; Dialog mit Vorgabe zeigt ' + (leckDlg.length ? leckDlg.map(k => MARKEN[k]).join('+') : 'nichts Lehrpersonenhaftes') +
      '; Kontrolle «alles»: LEHRBLOCK ' + kontrolle.lehrblock + ', LEHRTEXT ' + kontrolle.lehrtext + ', LOESUNGSTEXT ' + kontrolle.loesung };
  } finally { await t.ctx.close(); }
}

/* ================= F3-2e Fassungswahl im Panel sichtbar ================= */
async function f3_2e(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const faelle = [['nur Kasten-Lösung', { kasten: true }], ['nur Notiz', { notiz: true }], ['nur Kommentar', { kommentar: true }]], erg = [];
    for (const [name, was] of faelle) {
      await lage(t, 'F3-2e ' + name, 'praesentation', was);
      await t.lw(() => LW.zeigeAnsicht('export'));
      await t.warte(() => document.querySelector('#ansicht-export .lw-ex-karte'), null, 15000);
      const da = await t.lw(() => !!document.querySelector('#ansicht-export .lw-ex-fassung'));
      erg.push({ name, da });
      await t.lw(() => LW.zeigeAnsicht('editor')); await t.warte(() => LW.zustand.ansicht === 'editor');
    }
    // Kontrolle: ohne alles keine Wahl (sonst wäre «immer sichtbar» kein Befund)
    await lage(t, 'F3-2e leer', 'praesentation', {});
    await t.lw(() => LW.zeigeAnsicht('export')); await t.warte(() => document.querySelector('#ansicht-export .lw-ex-karte'), null, 15000);
    const leerDa = await t.lw(() => !!document.querySelector('#ansicht-export .lw-ex-fassung'));
    const ok = erg.every(e => e.da);
    return { ok, text: erg.map(e => e.name + ': ' + (e.da ? 'Wahl sichtbar' : 'KEINE Wahl')).join('; ') + '; ohne alles: ' + (leerDa ? 'Wahl sichtbar (Hinweis, nicht gefordert)' : 'keine Wahl') };
  } finally { await t.ctx.close(); }
}

/* ================= Lernpfad-Dokument (F3-2f, F3-5) ================= */
async function lernpfadAnlegen(t) {
  await t.lw(async () => {
    const mk = (id, vorlage, label, txt, zaehlt) => ({ id, vorlage, zone: 'z1', label, zaehlt, bausteine: [{ id: 'b_' + id, art: 'paragraph', props: { text: { absaetze: [{ laeufe: [{ text: txt }] }] } } }] });
    const studio = { meta: { lang: 'de-CH', titel: 'F3 Lernpfad' }, zonen: [{ id: 'z1', titel: 'Teil 1' }],
      seiten: [mk('p1', 'auftrag', 'Auftrag', 'LPAUFTRAG1', 'auftrag'), mk('p2', 'wissen', 'Wissen', 'LPWISSEN1', 'wissen'), mk('p3', 'auftrag', 'Auftrag', 'LPAUFTRAG2', 'auftrag'), mk('p4', 'loesung', 'Lösung · Anhang', 'LOESUNGSSEITE', 'loesung')] };
    const d = await LW.lernpfad.ausStudio(studio, {}, 'F3 Lernpfad');
    await LW.ablage.speichern(d);
    await LW.oeffne(d.id);
  });
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.lernpfad && document.querySelectorAll('#lw-seiten .lw-seite').length >= 4, null, 30000);
}
async function f3_2f(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lernpfadAnlegen(t);
    const vor = await t.lw(() => LW.zustand.doc.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length);
    if (vor !== 1) throw new Error('Lage nicht hergestellt: ' + vor + ' Lösungsseiten im Lernpfad.');
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const a = await exportiere(t, START.pdf), standard = await lies(t, a, 'pdf');
    await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
    const b = await exportiere(t, START.pdf), lehr = await lies(t, b, 'pdf');
    if (!standard || !lehr) throw new Error('Lage nicht hergestellt: Lernpfad-PDF ' + (!standard ? 'im Standard' : 'bei Wahl «Lehrperson»') + ' ergab keine Datei.');
    if (!/LPAUFTRAG1/.test(norm(lehr.text)) || !/LOESUNGSSEITE/.test(norm(lehr.text))) throw new Error('Kontrolle misslungen: PDF bei Wahl «Lehrperson» enthält Auftrags- oder Lösungsseite nicht (Auftrag ' + /LPAUFTRAG1/.test(norm(lehr.text)) + ', Lösung ' + /LOESUNGSSEITE/.test(norm(lehr.text)) + ').');
    const inStandard = /LOESUNGSSEITE/.test(norm(standard.text)), auftragStandard = /LPAUFTRAG1/.test(norm(standard.text));
    // Ansicht «Lernende»: was der Editor zeigt
    await t.lw(() => { delete LW.zustand.exportFassung; LW.setzeModus('lernende'); });
    const modus = await t.lw(() => { var d = LW.editor.gezeigtesDoc ? LW.editor.gezeigtesDoc() : null; return d ? { seiten: d.seiten.length, loesung: d.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length } : null; });
    await t.lw(() => LW.setzeModus('bearbeiten'));
    const ok = !inStandard && auftragStandard && modus && modus.loesung === 0;
    return { ok, text: 'Standard-PDF ' + standard.seiten + ' S.: Lösungsseite ' + (inStandard ? 'ENTHALTEN' : 'fehlt (richtig)') + ', Auftragsseite ' + (auftragStandard ? 'da' : 'FEHLT') + '; Wahl «Lehrperson»: ' + lehr.seiten + ' S., Lösungsseite da; Ansicht «Lernende»: ' + (modus ? modus.loesung + ' Lösungsseite(n) von ' + modus.seiten : 'nicht lesbar') };
  } finally { await t.ctx.close(); }
}

/* ================= F3-3 Bericht Word/PowerPoint ================= */
async function f3_3(browser, z) {
  const m = await matrix(browser, z);
  const w = m.lehr['praes-docx'].meldungen, p = m.lehr['praes-pptx'].meldungen, ws = m.standard['praes-docx'].meldungen, ps = m.standard['praes-pptx'].meldungen;
  const trifft = (liste) => (liste || []).filter(s => /(Lösung|Fassung|Nur Lehrperson)/i.test(s) && /(Import|Einlesen|einlesen|wieder|zurück|normale[nr]? Text)/i.test(s));
  const tw = trifft(w && w.docx), tp = trifft(p && p.pptx);
  const ok = tw.length > 0 && tp.length > 0;
  const zeig = l => (l && l.length ? l.length + ' Meldung(en)' : 'keine Meldung');
  return { ok, text: 'Word-Bericht (Wahl «Lehrperson») ' + zeig(w && w.docx) + ', davon einschlägig ' + tw.length + '; PowerPoint-Bericht ' + zeig(p && p.pptx) + ', einschlägig ' + tp.length +
    ' (Standard: Word ' + zeig(ws && ws.docx) + ', PowerPoint ' + zeig(ps && ps.pptx) + '); Stichwortprüfung, Wortlaut ungeprüft' + (tw[0] ? '; Word: «' + tw[0].slice(0, 80) + '»' : '') };
}

/* ================= F3-4 musterSeite ================= */
async function f3_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, 'F3-4 Muster', 'praesentation', { kasten: true });
    const echt = await t.lw(() => LW.zustand.doc.seiten.length);
    await t.lw(() => { LW.fuehreAus('muster.ansicht'); });
    await t.warte(() => LW.zustand.doc.seiten.some(s => s.musterSeite), null, 15000);
    const offen = await t.lw(() => LW.zustand.doc.seiten.filter(s => s.musterSeite).length);
    const modell = await t.lw(() => { var d = LW.zustand.doc, o = {}; ['standard', 'lehr', 'lern'].forEach(w => { if (w === 'standard') delete LW.zustand.exportFassung; else LW.zustand.exportFassung = w; var k = LW.fassung.fuerExport(d); o[w] = k.seiten.filter(s => s.musterSeite).length; }); delete LW.zustand.exportFassung; return o; });
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const a = await exportiere(t, START.pdf), pdf = await lies(t, a, 'pdf');
    const b = await exportiere(t, START.pptx), pp = await lies(t, b, 'zip');
    if (!pdf || !pp) throw new Error('Lage nicht hergestellt: ' + (!pdf ? 'PDF' : 'PowerPoint') + ' bei offener Musteransicht ergab keine Datei.');
    const still = !!(await t.lw(() => LW.zustand.doc.seiten.some(s => s.musterSeite)));
    if (!still) throw new Error('Lage nicht hergestellt: Musteransicht war nach dem Export nicht mehr offen.');
    const ok = pdf.seiten === echt && pp.folien === echt && modell.standard === 0 && modell.lehr === 0 && modell.lern === 0;
    return { ok, text: 'echte Folien ' + echt + ', Musterseiten offen ' + offen + '; PDF ' + pdf.seiten + ' S.; PowerPoint ' + pp.folien + ' Folien; fuerExport enthält Musterseiten: Standard ' + modell.standard + ', Lehrperson ' + modell.lehr + ', Lernende ' + modell.lern };
  } finally { await t.ctx.close(); }
}

/* ================= F3-5 Lernpfad-PDF: einbetten einmalig, Rasterfehler im Bericht ================= */
async function f3_5(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lernpfadAnlegen(t);
    await t.lw(() => {
      window.__einb = []; var o = LW.lpPdf.einbetten;
      LW.lpPdf.einbetten = function (pdf, mess) { window.__einb.push(Array.isArray(mess) ? mess.length : -1); return o.apply(this, arguments); };
    });
    await t.lw(() => { delete LW.zustand.exportFassung; });
    const a = await exportiere(t, START.pdf, null, { zeit: 60000 }), lauf1 = await lies(t, a, 'pdf');
    if (!lauf1) throw new Error('Lage nicht hergestellt: Lernpfad-PDF ergab keine Datei (' + (a.fehler ? 'Fehlerhinweis' : 'Zeit') + ').');
    const aufrufe = await t.lw(() => window.__einb.slice());
    const bericht1 = a.meldungen.pdf;
    // zweiter Lauf: Rasterung der Unterlage schlägt fehl (Image meldet onerror)
    await t.lw(() => {
      window.__einb = []; window.__ImageOrig = window.Image;
      window.Image = function () { var o = { set src(v) { setTimeout(function () { if (o.onerror) o.onerror(new Event('error')); }, 0); } }; return o; };
    });
    const b = await exportiere(t, START.pdf, null, { zeit: 60000 });
    await t.lw(() => { window.Image = window.__ImageOrig; });
    const bericht2 = b.datei ? b.meldungen.pdf : null;
    if (bericht1.length) throw new Error('Kontrolle misslungen: schon der Lauf ohne Fehler hat einen Bericht (' + bericht1.join(' | ').slice(0, 120) + ').');
    const einmal = aufrufe.length === 1;
    const meldet = !!bericht2 && bericht2.length > 0;
    const ok = einmal && meldet;
    return { ok, text: 'einbetten aufgerufen ' + aufrufe.length + 'x (Seiten je Aufruf: ' + aufrufe.join(',') + '; erwartet 1 Aufruf); Rasterfehler: ' + (b.datei ? (meldet ? 'Bericht «' + bericht2.join(' | ').slice(0, 100) + '»' : 'Bericht LEER (Fehler still verschluckt)') : 'Export ohne Datei (' + (b.fehler ? 'Fehlerhinweis' : 'Zeit') + ')') };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['F3-1a', 'SONST-Q01/Q09  Serienbrief «Als PDF»: Text auf allen Seiten beider Kopien', f3_1a],
  ['F3-1b', 'SONST-Q10      Serie: Anker-IDs zeigen auf die Kopie', f3_1b],
  ['F3-2a', 'Entscheid      Vorgabe der Exportfassung ist «Lernende»', f3_2a],
  ['F3-2b', 'SEC-09/68/87   Standard-Export ohne Lehrperson-Inhalt (PDF, Word, PPTX, Handzettel)', f3_2b],
  ['F3-2c', 'SEC-41         F5-Vorführung im Standard ohne Lehrperson-Inhalt', f3_2c],
  ['F3-2d', 'SONST-Q29      Wahl «Lehrperson» enthält alles konsistent', f3_2d],
  ['F3-2e', 'UX-10          Fassungswahl im Export-Panel bei Lösung/Notiz/Kommentar', f3_2e],
  ['F3-2f', 'SONST-62       Lernpfad-Lösungsseiten fehlen für Lernende', f3_2f],
  ['F3-3',  'SONST-Q02      Word-/PPTX-Bericht warnt vor Wiedereinlesen (Stichwortprüfung)', f3_3],
  ['F3-4',  'SONST-Q12      Export bei offener Musteransicht ohne musterSeite', f3_4],
  ['F3-5',  'BUG-20/PERF-14 Lernpfad-PDF: einbetten einmalig, Rasterfehler im Bericht', f3_5]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  const liste = KRITERIEN.filter(k => !nur.length || nur.some(n => k[0].indexOf(n) === 0));
  let z, browser, rot = 0, fehler = 0;
  try {
    z = await ziel();
    console.log('Abnahme F3 gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, name, fn] of liste) {
      const s = Date.now();
      try {
        const r = await fn(browser, z);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        fehler++;
        console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 400));
      }
    }
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const n = liste.length, code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + n + ' Kriterien grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + n + ' Kriterien ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

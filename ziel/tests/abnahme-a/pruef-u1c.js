// Abnahmeprüfung von A für Paket U1c (docs/SPEC-runde-2.md, Abschnitt «Paket U1c: Ein Eingang für alle Dateien, Bibliothek und «Neues Dokument»»):
// die neun Ja/Nein-Prüfkriterien am gebauten Programm. Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten.
// Exit 0 = alle grün, 1 = mindestens ein Kriterium ROT, 2 = Prüfung selbst gescheitert (Probedateien nicht herstellbar, Programm nicht ladbar, unerwarteter Fehler im Skript).
//
// Aufruf:  LW_KEIN_BAU=1 node pruef-u1c.js <pfad>/neu/index.html     (Playwright; falls require('playwright') scheitert: NODE_PATH=/opt/node-tools/node_modules)
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL: prüft das Programm unter dieser Adresse.
//   Die Datei wird über einen eigenen kleinen HTTP-Server ausgeliefert (der Ordner daneben mit lib/ und schriften/).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=U1c-3 (nur dieses Kriterium; mehrere mit Komma).
// Nichts wird installiert oder im Repo verändert. Jedes Kriterium läuft (je Teilprobe) in einem eigenen Browser-Kontext (leerer localStorage, leere Bibliothek).
// Auf Zustände wird mit waitForFunction gewartet. Feste Wartezeiten stehen nur bei «es geschieht NICHTS»-Prüfungen (U1c-5, U1c-6: nach der Meldung 800 ms in der Seite, damit
// ein spät angelegtes Dokument nicht übersehen wird) und beim Warten auf den Dateiwähler nach dem Klick (3 s; heute öffnet der Knopf ein Menü und der Wähler kommt nie).
//
// Probedateien (alle entstehen beim Start im Browser, es liegt nichts im Repo): .docx und .pptx mit proben/erzeuge.js (wie test-import.js), PDFs mit pdf-lib (wie pruef-u1b.js),
// eine Projektdatei aus einem neuen Dokument (Titel «Probe Projekt U1c»), das Lernpfad-HTML aus pruef-u1a.js, gewöhnliches HTML ist proben/einfach.html.
//
// Die Prüfzeilen (Reihenfolge der Kriterien in der SPEC; SPEC nummeriert sie nicht, hier U1c-1 bis U1c-9):
//  U1c-1  UX-02b / IDEE-03   Knopf «Datei übernehmen» ohne Menü. Klick auf den Knopf (Kopfzeile der Bibliothek) öffnet direkt einen Dateiwähler. Grün = (a) der Wähler kommt innerhalb
//                            von 3 s, (b) sein accept enthält .docx, .pptx, .html, .pdf, .json, (c) es steht kein Menüeintrag in #lw-menues. Heute ROT: der Klick öffnet ein Menü mit 4 Einträgen.
//  U1c-2  UX-02b / IDEE-03   Über diesen Wähler (Klick auf «Datei übernehmen», Datei an den Wähler): (a) .docx: 1 Dokument mehr, Art «dokument», Text der Probe da; (b) .pptx: 1 Präsentation mehr;
//                            (c) Projektdatei (.lernwerk.json): lädt, 1 Dokument mehr mit dem Titel der Probe; (d) .pdf: die PDF-Werkstatt ist offen und die Datei steht in ihrer Liste.
//                            Grün = alle vier. Gibt es keinen Wähler, sind alle vier ROT («kein Wähler»).
//  U1c-3  UX-02b / IDEE-03   Lernpfad-HTML über den Wähler: während des ganzen Ablaufs nie ein Dialog mit mehr als 3 Modus-Knöpfen («Frei gestalten», «Original 1:1», «In Bausteine umwandeln»,
//                            «Bearbeitbar übernehmen»; heute 5 Knöpfe samt «Abbrechen»), am Ende steht in der Ablage genau ein Dokument im Zustand «Frei gestalten» (herkunft.art === 'lernpfad-frei',
//                            wie in pruef-u1a.js) mit dem Probetext. Gewöhnliches HTML (proben/einfach.html) über den Wähler ergibt dasselbe wie der unveränderte Befehl «import.html»
//                            (Referenz: LW.fuehreAus('import.html') in einem frischen Kontext): gleiche Art, gleicher Titel, gleiche Seitenzahl, Probetext da, kein lernpfad/herkunft.
//  U1c-4  UX-02b / IDEE-03   Drop: dieselbe .docx per simuliertem Drop (DataTransfer mit File, Ereignisse dragenter, dragover, drop auf #ansicht-bibliothek) ergibt dasselbe wie die Dateiwahl
//                            (Referenz: LW.fuehreAus('import.docx') in einem frischen Kontext; verglichen werden Art, Titel, Seitenzahl, Zahl der Rahmen). Während dragover trägt die Seite
//                            (das Ziel, ein Vorfahr oder ein Nachfahr) eine NEUE Klasse mit «ziel», «drop», «zieh» oder «drag»; nach drop ist sie wieder weg.
//  U1c-5  UX-02b / IDEE-03   .txt per Drop (und, wenn der Wähler existiert, über den Wähler): Hinweis (Toast mit «nicht übernehmen»), Zahl der Dokumente gleich, 0 pageerror.
//  U1c-6  UX-02b / IDEE-03   Zwei PDFs zusammen per Drop: beide in der Werkstattliste (zustand().dateien.length 2). Eine .docx und eine .pdf zusammen per Drop: Hinweis (Toast mit «einzeln»),
//                            Zahl der Dokumente gleich, keine Datei in der Werkstattliste.
//  U1c-7  UX-02b / IDEE-03   Kein Funktionsverlust: LW.fuehreAus('import.docx'), ('import.pptx'), ('import.html'), ('projekt.laden') öffnen je einen Dateiwähler (mit passendem accept),
//                            LW.fuehreAus('pdfwerkstatt.zeigen') öffnet die PDF-Werkstatt (.lw-pw). Heute grün.
//  U1c-8  BUG-18             1 Dokument, 1 Präsentation, 1 htmldossier in der Ablage (per Programmaufruf angelegt), Seite neu geladen, «Gruppieren nach: Art»: alle 3 Karten sichtbar;
//                            #bib-f-art hat eine Wahl für htmldossier (value 'htmldossier'); wird das htmldossier in den Papierkorb gelegt (LW.ablage.inPapierkorb), steht im Papierkorb
//                            «Dossier im Original» und nicht «Dokument» (Zeile .lw-bib-korbname).
//  U1c-JS Zusatz (kein SPEC-Kriterium, zählt für den Exit): 0 pageerror über den ganzen Lauf (alle Kontexte, auch Probedateien und Rückfälle). Absichtlich
//         provozierte Fehler gäbe es nur, wenn ein Kriterium einen Fehler auslöst; heute löst keines einen aus (.txt und Mischdrop erwarten einen Hinweis, keinen Fehler).
//  U1c-9  UX-11              Dialog «Neues Dokument»: genau 2 Knöpfe in der Gruppe «Art» («Dokument (A4)», «Präsentation (16:9)»); Anlegen eines Dokuments und einer Präsentation ohne Vorlage
//                            ergibt je ein offenes Dokument der richtigen Art; mit Vorlage (die erste vorhandene Vorlage der Art im Feld «Vorlage») ebenso. Gibt es für eine Art keine Vorlage,
//                            wird das im Messwert genannt und nicht gewertet.
//
// Annahmen (SPEC legt die Oberfläche nicht fest; nach dem Bau anpassen, falls anders):
//  - Knopf: sichtbarer Name «Datei übernehmen» (SPEC wörtlich), erster Treffer von getByRole('button', { name: /Datei übernehmen/ }). Er liegt in der Kopfzeile der Bibliothek (Ansicht beim Start).
//  - «Dateiwähler»: ein echtes file-Eingabefeld, das der Klick öffnet (Playwright-Ereignis «filechooser»). Der accept-Text wird am Eingabefeld gelesen (fc.element()).
//  - Drop-Ziel: das Bibliothek-Fenster = Element #ansicht-bibliothek (gelesen in 16-rahmen.js:452). Das Ereignis steigt auf (bubbles), ein Handler an einem Vorfahr (document, body) genügt.
//    Die Hervorhebung wird nicht an einem festen Klassennamen gemessen (SPEC: «Klasse ist-ziel-Muster»), sondern als NEUE Klasse während dragover (siehe U1c-4).
//  - Hinweise («Das kann das Werkzeug nicht übernehmen …», «Zieh die Dateien einzeln») werden als Toast (#lw-toasts) erwartet; geprüft wird auf die Schlüsselwörter «nicht übernehmen» bzw. «einzeln».
//    Erscheint der Hinweis stattdessen als Dialog, ist das ROT (Annahme: Toast, wie alle Hinweise im Programm).
//  - Der Dialog mit den Modus-Knöpfen des heutigen Lernpfad-Imports ist ein [role=dialog] mit mehr als 3 Knöpfen, dessen Text «Frei gestalten» enthält (gemessen in pruef-u1a.js).
//  - Der Bericht-Dialog nach einem Import (docx/html) zählt nicht als Modus-Dialog (er hat nur «Schliessen»/«Bericht»-Knöpfe und enthält «Frei gestalten» nicht).
//  - Papierkorb-Beschriftung: Zeile `.lw-bib-korbname` (gelesen in 41-bibliothek-plus.js, zeichneKorb).
//  - «Neues Dokument»-Art-Knöpfe: `.lw-segment button` im Dialog (gelesen in 16-rahmen.js, dokument.neu); Anlegen über Feld «Titel» (Platzhalter «z. B. Arbeitsblatt Hygiene») und Knopf «Anlegen».
//
// Grenzen (nicht geprüft):
//  - Hilfetext 16-rahmen.js:635 (SPEC Ziel 9, kein Prüfkriterium); Aussehen der Hervorhebung (Farbe, Umriss); Zahl der Bedienelemente («Menü mit 4 Punkten fällt weg» ist als «kein Menü» in U1c-1 gemessen);
//    die Meldungstexte der Importmodule und die 40-MB-Grenzen (sollen sich nicht ändern; hier nicht mit grossen Dateien gemessen); .ppt und .htm als Endung; .lernwerk.json mit Kennwort;
//    Drop auf ein offenes Dokument oder auf #lw-seiten (gehört F2); Tastaturbedienung; Wortlaut der Hinweise ausser den Schlüsselwörtern.
//  - U1c-4 bildet den Drop mit synthetischen DragEvents nach; der echte Drag aus dem Finder (Mac) ist manuell zu prüfen.
//  - U1c-8 legt die Dokumente per Programmaufruf an (nicht über die Oberfläche) und lädt die Seite neu, damit die Bibliothek sie zeigt.
//  - Echtes Dossier des Auftraggebers (viele Seiten, Bilder) bleibt manuell (wie M1 in pruef-u1a.js).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));
const erzeuge = require(path.join(ZIEL, 'tests', 'proben', 'erzeuge.js'));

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

/* ---------- Seite öffnen (eigener Browser-Kontext je Teilprobe) ---------- */
const JS_ALLE = [];   // Zusatzzeile «U1c-JS»: alle pageerror über alle Kontexte und Kriterien, mit Ort
let AKTUELL = 'Start (Probedateien)';
let SCHRIFT404 = 0;   // Antworten 404 auf /schriften/… (im Testbaum fehlt der Ordner; der Browser meldet dann «A network error occurred.» als pageerror, gemessen auf main)
const BEKANNT_404 = /\/schriften\/.+\.(woff2|ttf|otf)$/;
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [], anfragen: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 500); t.jsFehler.push(x); JS_ALLE.push({ ort: AKTUELL, text: x }); });
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 500)); });
  page.on('response', r => { if (r.status() >= 400) { const pf = new URL(r.url()).pathname; t.anfragen.push(r.status() + ' ' + pf); if (BEKANNT_404.test(pf)) SCHRIFT404++; } });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && LW.ablage && document.readyState === 'complete', null, 40000); };
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}
async function mit(browser, z, fn) {   // frischer Kontext, wird immer geschlossen
  const t = await oeffne(browser, z.url);
  try { return await fn(t); } finally { await t.ctx.close(); }
}

/* ---------- Probedateien ---------- */
const PROBE_TEXT = 'Erster Absatz der Probe';
const LP_HTML = '<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>Probe Lernpfad</title><style>'
  + '.page{width:210mm;height:297mm;position:relative;background:#fff;margin:0}.band{background:#2a6;color:#fff;padding:4mm}'
  + '.thumbs{position:absolute;right:0;top:20mm}.faden2{position:absolute;bottom:5mm;left:10mm}</style></head><body>'
  + '<section class="page" id="s1"><div class="band"><span class="tag">Auftrag 1</span></div><h1>Probe Überschrift</h1><p>' + PROBE_TEXT + '.</p>'
  + '<div class="thumbs"><a class="on" href="#s1">Start</a><a href="#s2">Ende</a></div><div class="faden2"><a href="#s2">weiter</a></div></section>'
  + '<section class="page" id="s2"><h1>Zweite Seite</h1><p>Zweiter Absatz.</p>'
  + '<div class="thumbs"><a href="#s1">Start</a><a class="on" href="#s2">Ende</a></div><div class="faden2"><a href="#s1">zurück</a></div></section></body></html>';
const PROJEKT_TITEL = 'Probe Projekt U1c';
const MARKER = { docx: 'Erster Absatz der Word-Probe.', pptx: 'Probe Folie eins', html: 'Probe Überschrift HTML', lp: PROBE_TEXT };
const P = {};   // Probedateien: { name, mimeType, buffer }
async function probenHerstellen(browser, z) {
  await mit(browser, z, async t => {
    const o = await t.page.evaluate('(' + erzeuge.toString() + ')()');
    const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
    const rest = await t.lw(async a => {
      await LW.pdfwerkstatt.kern.bereit();
      const PL = window.PDFLib, f = n => (async () => {
        const d = await PL.PDFDocument.create(), fo = await d.embedFont(PL.StandardFonts.Helvetica);
        n.forEach(txt => { const p = d.addPage([595, 842]); p.drawText(txt, { x: 72, y: 700, size: 24, font: fo }); });
        const bytes = await d.save(); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s);
      })();
      const doc = LW.neuesDokument(a.titel, 'dokument', { ohneVorlage: true });
      if (LW.story && LW.story.hauptstoryBilden) LW.story.hauptstoryBilden(doc);
      return { pdfA: await f(['Alpha', 'Beta']), pdfB: await f(['Gamma']), projekt: JSON.stringify({ format: 'lernwerkzeug', v: LW.MODELL_V, doc: doc, medien: {} }) };
    }, { titel: PROJEKT_TITEL });
    P.docx = { name: 'probe.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(o.docx, 'base64') };
    P.pptx = { name: 'probe.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: Buffer.from(o.pptx, 'base64') };
    P.pdfA = { name: 'Alpha.pdf', mimeType: 'application/pdf', buffer: Buffer.from(rest.pdfA, 'base64') };
    P.pdfB = { name: 'Gamma.pdf', mimeType: 'application/pdf', buffer: Buffer.from(rest.pdfB, 'base64') };
    P.projekt = { name: 'probe.lernwerk.json', mimeType: 'application/json', buffer: Buffer.from(rest.projekt, 'utf8') };
    P.txt = { name: 'notiz.txt', mimeType: 'text/plain', buffer: Buffer.from('Nur ein Text.', 'utf8') };
    P.lp = { name: 'probe-lernpfad.html', mimeType: 'text/html', buffer: Buffer.from(LP_HTML, 'utf8') };
    P.html = { name: 'einfach.html', mimeType: 'text/html', buffer: fs.readFileSync(path.join(ZIEL, 'tests', 'proben', 'einfach.html')) };
  });
}

/* ---------- Bausteine ---------- */
const ABLAGE = () => LW.ablage.liste().then(l => l.filter(e => !e.korb).map(e => ({ id: e.id, art: e.art, titel: e.titel })));
const liste = t => t.lw(ABLAGE);
// wartet, bis die Ablage mehr als `vor` Dokumente hat; gibt die neuen Einträge zurück ([] = nichts gekommen)
async function wartePlus(t, vor, ms) {
  // eigene Abfrageschleife (waitForFunction mit einem Promise als Ergebnis wartete hier nicht zuverlässig, gemessen)
  const ids = new Set(vor.map(e => e.id)), ende = Date.now() + (ms || 45000);
  while (Date.now() < ende) {
    const jetzt = await liste(t);
    if (jetzt.length > vor.length) return jetzt.filter(e => !ids.has(e.id));
    await t.lw(() => new Promise(r => setTimeout(r, 150)));
  }
  return [];
}
// Zustand eines Dokuments aus der Ablage (läuft in der Seite)
const DOKINFO = async a => {
  const d = await LW.ablage.laden(a.id); if (!d) return null;
  const roh = JSON.stringify(d);
  return { art: d.art, titel: d.titel, seiten: (d.seiten || []).length || d.seitenZahl || 0, rahmen: (d.seiten || []).reduce((s, p) => s + (p.rahmen || []).length, 0),
    marker: a.marker.map(m => (d.art === 'htmldossier' ? String(d.html || '') : roh).indexOf(m) >= 0), lernpfad: !!(d.lernpfad && d.lernpfad.studio), herkunft: d.herkunft ? d.herkunft.art : null };
};
const dokInfo = (t, id, marker) => t.lw(DOKINFO, { id, marker: marker || [] });
const TOASTS = () => Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), e => e.textContent.replace(/\s+/g, ' ').trim());
const toasts = t => t.lw(TOASTS);
// wartet auf einen Toast, dessen Text `re` (Quelltext) erfüllt; gibt den Text oder null zurück
async function warteToast(t, re, ms) {
  const ok = await t.warte(r => Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), e => new RegExp(r, 'i').test(e.textContent)), re, ms || 8000).then(() => true, () => false);
  return ok ? (await toasts(t)).find(x => new RegExp(re, 'i').test(x)) : null;
}
const dateienDerWerkstatt = t => t.lw(() => { const z = LW.pdfwerkstatt && LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return z ? z.dateien.map(d => d.name) : null; });
const kurzListe = l => l.map(e => e.art + ' «' + e.titel + '»').join(', ') || 'leer';

// Klick auf «Datei übernehmen»: Dateiwähler (fc) oder, wenn keiner kommt, Zahl der Menüeinträge
async function waehler(t) {
  const knopf = t.page.getByRole('button', { name: /Datei übernehmen/ }).first();
  if (await knopf.count() === 0) return { fc: null, kein: 'Knopf «Datei übernehmen» nicht gefunden', menue: 0 };
  const p = t.page.waitForEvent('filechooser', { timeout: 3000 }).then(fc => fc, () => null);
  await knopf.click({ timeout: 10000 });
  const fc = await p;
  const menue = await t.lw(() => document.querySelectorAll('#lw-menues .lw-menu [role=menuitem], #lw-menues .lw-menu button, #lw-menues [role=menuitem]').length);
  return { fc, menue, kein: fc ? '' : 'kein Dateiwähler nach dem Klick (Menüeinträge sichtbar: ' + menue + ')' };
}
const acceptVon = fc => fc.element().evaluate(e => e.getAttribute('accept') || '').catch(() => '');
// Befehl ausführen und den Wähler abfangen (für die unveränderten Einzelbefehle)
async function befehlWaehler(t, befehl) {
  const p = t.page.waitForEvent('filechooser', { timeout: 8000 }).then(fc => fc, () => null);
  await t.lw(b => { LW.fuehreAus(b); }, befehl);
  return p;
}
// Drop nachbilden. dateien: Liste von { name, mimeType, buffer }. Gibt die Messung der Hervorhebung zurück.
const DROP = async a => {
  const dt = new DataTransfer();
  a.dateien.forEach(f => { const b = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)); dt.items.add(new File([b], f.name, { type: f.type })); });
  const ziel = document.getElementById('ansicht-bibliothek');
  if (!ziel) return { fehler: '#ansicht-bibliothek fehlt' };
  const kand = () => { const l = []; for (let e = ziel; e; e = e.parentElement) l.push(e); ziel.querySelectorAll('*').forEach((e, i) => { if (i < 600) l.push(e); }); return l; };
  const SNAP = () => kand().map(e => ({ e, k: String(e.getAttribute('class') || '').split(/\s+/).filter(Boolean) }));
  const neueKlassen = (vor, nach) => { const r = []; nach.forEach(n => { const v = vor.find(x => x.e === n.e); n.k.forEach(k => { if ((!v || v.k.indexOf(k) < 0) && /ziel|drop|zieh|drag/i.test(k)) r.push(k); }); }); return r; };
  const feuere = typ => { const ev = new DragEvent(typ, { bubbles: true, cancelable: true, dataTransfer: dt }); ziel.dispatchEvent(ev); return ev.defaultPrevented; };
  const frame = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  const vor = SNAP();
  const r = { types: Array.from(dt.types), verhindert: {} };
  r.verhindert.dragenter = feuere('dragenter'); r.verhindert.dragover = feuere('dragover'); await frame();
  r.waehrend = neueKlassen(vor, SNAP());
  r.verhindert.drop = feuere('drop'); await frame();
  r.nach = neueKlassen(vor, SNAP());
  return r;
};
async function ziehe(t, dateien) {
  return t.lw(DROP, { dateien: dateien.map(f => ({ name: f.name, type: f.mimeType, b64: f.buffer.toString('base64') })) });
}
const CHECK = (ok, text) => ({ ok, text });

/* ================= U1c-1 ================= */
async function u1c_1(browser, z) {
  return mit(browser, z, async t => {
    const w = await waehler(t);
    if (!w.fc) return CHECK(false, w.kein);
    const acc = (await acceptVon(w.fc)).toLowerCase(), toks = acc.split(',').map(s => s.trim());
    const fehlt = ['.docx', '.pptx', '.html', '.pdf', '.json'].filter(e => toks.indexOf(e) < 0);
    return CHECK(fehlt.length === 0 && w.menue === 0, 'Wähler öffnet direkt; accept «' + acc + '»' + (fehlt.length ? ', es fehlt ' + fehlt.join(' ') : '') + '; Menüeinträge: ' + w.menue);
  });
}

/* ================= U1c-2 ================= */
async function u1c_2(browser, z) {
  const teile = [];
  async function probe(name, datei, pruefe) {
    return mit(browser, z, async t => {
      const vor = await liste(t);
      const w = await waehler(t);
      if (!w.fc) return { ok: false, text: name + ': ' + w.kein };
      await w.fc.setFiles(datei);
      return pruefe(t, vor);
    });
  }
  const neu = async (t, vor, art, marker) => {
    const n = await wartePlus(t, vor, 45000);
    if (n.length !== 1) return { ok: false, text: 'Ablage danach: ' + kurzListe(await liste(t)) + ' (erwartet genau 1 neues)' };
    const i = await dokInfo(t, n[0].id, marker ? [marker] : []);
    const ok = i && i.art === art && (!marker || i.marker[0]);
    return { ok, text: '+1 ' + (i ? i.art + ' «' + i.titel + '», ' + i.seiten + ' Seiten' + (marker ? ', Text ' + (i.marker[0] ? 'da' : 'FEHLT') : '') : 'nicht ladbar') };
  };
  teile.push(['.docx', await probe('.docx', P.docx, (t, vor) => neu(t, vor, 'dokument', MARKER.docx))]);
  teile.push(['.pptx', await probe('.pptx', P.pptx, (t, vor) => neu(t, vor, 'praesentation', MARKER.pptx))]);
  teile.push(['Projektdatei', await probe('Projektdatei', P.projekt, async (t, vor) => {
    const n = await wartePlus(t, vor, 45000);
    return n.length === 1 && n[0].titel === PROJEKT_TITEL && n[0].art === 'dokument' ? { ok: true, text: '+1 dokument «' + n[0].titel + '»' } : { ok: false, text: 'Ablage danach: ' + kurzListe(await liste(t)) };
  })]);
  teile.push(['.pdf', await probe('.pdf', P.pdfA, async t => {
    const ok = await t.warte(() => { const w = LW.pdfwerkstatt && LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return !!(w && w.dateien.length >= 1 && document.querySelector('.lw-pw')); }, null, 30000).then(() => true, () => false);
    const d = await dateienDerWerkstatt(t);
    return { ok: ok && !!d && d.some(x => /Alpha\.pdf/.test(x)), text: 'Werkstatt ' + (d ? 'offen, Liste [' + d.join(', ') + ']' : 'nicht offen') };
  })]);
  return CHECK(teile.every(x => x[1].ok), teile.map(x => x[0] + ': ' + (x[1].ok ? 'ok ' : 'ROT ') + x[1].text).join('; '));
}

/* ================= U1c-3 ================= */
const DIALOG_MODI = () => {
  const dlg = [...document.querySelectorAll('[role=dialog]')].filter(d => d.offsetParent !== null && /Frei gestalten/i.test(d.innerText) && d.querySelectorAll('button').length > 3);
  return dlg.length ? Array.prototype.map.call(dlg[0].querySelectorAll('button'), b => b.textContent.trim()) : null;
};
async function u1c_3(browser, z) {
  const teile = []; let ok = true;
  // (a) Lernpfad-HTML
  const a = await mit(browser, z, async t => {
    const vor = await liste(t);
    const w = await waehler(t);
    if (!w.fc) return { ok: false, text: w.kein };
    await w.fc.setFiles(P.lp);
    let dialog = null; const ende = Date.now() + 45000; let frei = null;
    while (Date.now() < ende) {
      const d = await t.lw(DIALOG_MODI); if (d && !dialog) dialog = d;
      frei = await t.lw(async () => { const l = await LW.ablage.liste(); for (const e of l) { if (e.korb) continue; const x = await LW.ablage.laden(e.id); if (x && x.herkunft && x.herkunft.art === 'lernpfad-frei') return e.id; } return null; });
      if (frei || dialog) break;
      await t.lw(() => new Promise(r => setTimeout(r, 100)));
    }
    if (dialog) return { ok: false, text: 'Dialog mit Modus-Knöpfen erschien: [' + dialog.join(' | ') + ']' };
    if (!frei) return { ok: false, text: 'kein Dokument «Frei gestalten» in der Ablage (' + kurzListe(await liste(t)) + ')' };
    const nach = await liste(t), i = await dokInfo(t, frei, [MARKER.lp]);
    return { ok: nach.length === vor.length + 1 && i.art === 'dokument' && !i.lernpfad && i.marker[0], text: 'kein Dialog; Ablage: ' + kurzListe(nach) + '; herkunft ' + i.herkunft + ', Text ' + (i.marker[0] ? 'da' : 'FEHLT') };
  });
  teile.push('Lernpfad-HTML: ' + (a.ok ? 'ok ' : 'ROT ') + a.text); ok = ok && a.ok;
  // (b) gewöhnliches HTML: Wähler gegen unveränderten Befehl
  const messe = async (weg) => mit(browser, z, async t => {
    const vor = await liste(t);
    let fc;
    if (weg === 'waehler') { const w = await waehler(t); if (!w.fc) return { kein: w.kein }; fc = w.fc; }
    else { fc = await befehlWaehler(t, 'import.html'); if (!fc) return { kein: 'Befehl import.html öffnet keinen Wähler' }; }
    await fc.setFiles(P.html);
    const n = await wartePlus(t, vor, 45000);
    if (n.length !== 1) return { kein: 'Ablage danach: ' + kurzListe(await liste(t)) };
    return { info: await dokInfo(t, n[0].id, [MARKER.html]) };
  });
  const ref = await messe('befehl'), neu = await messe('waehler');
  if (neu.kein || ref.kein) { ok = false; teile.push('gewöhnliches HTML: ROT ' + (neu.kein ? 'Wähler: ' + neu.kein : '') + (ref.kein ? ' Referenz: ' + ref.kein : '')); }
  else {
    const g = neu.info.art === ref.info.art && neu.info.titel === ref.info.titel && neu.info.seiten === ref.info.seiten && neu.info.marker[0] && ref.info.marker[0] && !neu.info.lernpfad && !neu.info.herkunft;
    ok = ok && g;
    teile.push('gewöhnliches HTML: ' + (g ? 'ok ' : 'ROT ') + 'Wähler ' + neu.info.art + ' «' + neu.info.titel + '» ' + neu.info.seiten + ' S.; Referenz (import.html) ' + ref.info.art + ' «' + ref.info.titel + '» ' + ref.info.seiten + ' S.');
  }
  return CHECK(ok, teile.join('; '));
}

/* ================= U1c-4 ================= */
async function u1c_4(browser, z) {
  const ref = await mit(browser, z, async t => {
    const vor = await liste(t), fc = await befehlWaehler(t, 'import.docx');
    if (!fc) return { kein: 'Befehl import.docx öffnet keinen Wähler' };
    await fc.setFiles(P.docx);
    const n = await wartePlus(t, vor, 45000);
    return n.length === 1 ? { info: await dokInfo(t, n[0].id, [MARKER.docx]) } : { kein: 'Referenz: kein neues Dokument' };
  });
  const dr = await mit(browser, z, async t => {
    const vor = await liste(t), m = await ziehe(t, [P.docx]);
    if (m.fehler) return { kein: m.fehler };
    const n = await wartePlus(t, vor, 45000);
    return { m, info: n.length === 1 ? await dokInfo(t, n[0].id, [MARKER.docx]) : null, ablage: n.length ? null : kurzListe(await liste(t)), fehler: t.jsFehler.length };
  });
  if (ref.kein) throw new Error('Lage nicht herstellbar: ' + ref.kein);
  if (dr.kein) return CHECK(false, dr.kein);
  const i = dr.info, r = ref.info;
  const gleich = !!i && i.art === r.art && i.titel === r.titel && i.seiten === r.seiten && i.rahmen === r.rahmen && i.marker[0];
  const hoch = dr.m.waehrend.length > 0, weg = dr.m.nach.length === 0;
  return CHECK(gleich && hoch && weg, 'Drop-Ergebnis ' + (i ? i.art + ' «' + i.titel + '» ' + i.seiten + ' S./' + i.rahmen + ' R.' : 'KEIN neues Dokument (Ablage: ' + dr.ablage + ')') + ' gegen Dateiwahl ' + r.art + ' «' + r.titel + '» ' + r.seiten + ' S./' + r.rahmen + ' R.; types [' + dr.m.types.join(',') + ']; '
    + 'neue Klasse während dragover: ' + (hoch ? dr.m.waehrend.join(',') : 'KEINE') + ', nach drop: ' + (weg ? 'weg' : 'noch da (' + dr.m.nach.join(',') + ')') + '; dragover/drop abgefangen (preventDefault): ' + dr.m.verhindert.dragover + '/' + dr.m.verhindert.drop + '; JS-Fehler ' + dr.fehler);
}

/* ================= U1c-5 ================= */
async function u1c_5(browser, z) {
  const teile = []; let ok = true;
  const lauf = async (weg) => mit(browser, z, async t => {
    const vor = await liste(t);
    if (weg === 'drop') await ziehe(t, [P.txt]);
    else { const w = await waehler(t); if (!w.fc) return { ok: false, text: w.kein }; await w.fc.setFiles(P.txt); }
    const toast = await warteToast(t, 'nicht übernehmen', 8000);
    await t.lw(() => new Promise(r => setTimeout(r, 800)));   // Nicht-Ereignis: ein spät angelegtes Dokument nicht übersehen
    const nach = await liste(t);
    return { ok: !!toast && nach.length === vor.length && t.jsFehler.length === 0, text: 'Hinweis ' + (toast ? '«' + toast.slice(0, 90) + '»' : 'FEHLT (Toasts: ' + (await toasts(t)).join(' | ').slice(0, 100) + ')') + '; Dokumente ' + vor.length + ' → ' + nach.length + '; pageerror ' + t.jsFehler.length };
  });
  const d = await lauf('drop'); teile.push('Drop: ' + (d.ok ? 'ok ' : 'ROT ') + d.text); ok = ok && d.ok;
  const w = await lauf('waehler'); teile.push('Wähler: ' + (w.ok ? 'ok ' : 'ROT ') + w.text); ok = ok && w.ok;
  return CHECK(ok, teile.join('; '));
}

/* ================= U1c-6 ================= */
async function u1c_6(browser, z) {
  const a = await mit(browser, z, async t => {
    await ziehe(t, [P.pdfA, P.pdfB]);
    const ok = await t.warte(() => { const w = LW.pdfwerkstatt && LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return !!(w && w.dateien.length >= 2); }, null, 30000).then(() => true, () => false);
    const d = await dateienDerWerkstatt(t);
    return { ok: ok && !!d && d.length === 2 && d.some(x => /Alpha/.test(x)) && d.some(x => /Gamma/.test(x)), text: 'Werkstattliste ' + (d ? '[' + d.join(', ') + ']' : 'Werkstatt nicht offen') };
  });
  const b = await mit(browser, z, async t => {
    const vor = await liste(t);
    await ziehe(t, [P.docx, P.pdfA]);
    const toast = await warteToast(t, 'einzeln', 8000);
    await t.lw(() => new Promise(r => setTimeout(r, 800)));   // Nicht-Ereignis
    const nach = await liste(t), d = await dateienDerWerkstatt(t);
    return { ok: !!toast && nach.length === vor.length && (!d || d.length === 0), text: 'Hinweis ' + (toast ? '«' + toast.slice(0, 80) + '»' : 'FEHLT') + '; Dokumente ' + vor.length + ' → ' + nach.length + '; Werkstattliste ' + (d ? '[' + d.join(', ') + ']' : 'nicht offen') };
  });
  return CHECK(a.ok && b.ok, 'zwei PDFs: ' + (a.ok ? 'ok ' : 'ROT ') + a.text + '; docx+pdf: ' + (b.ok ? 'ok ' : 'ROT ') + b.text);
}

/* ================= U1c-7 ================= */
async function u1c_7(browser, z) {
  return mit(browser, z, async t => {
    const teile = []; let ok = true;
    for (const [befehl, endung] of [['import.docx', '.docx'], ['import.pptx', '.pptx'], ['import.html', '.html'], ['projekt.laden', '.json']]) {
      const vorhanden = await t.lw(b => !!(LW.befehle && LW.befehle[b]), befehl);
      const fc = vorhanden ? await befehlWaehler(t, befehl) : null;
      const acc = fc ? (await acceptVon(fc)).toLowerCase() : '';
      const g = !!fc && acc.indexOf(endung) >= 0; ok = ok && g;
      teile.push(befehl + (g ? ' ok' : ' ROT (' + (vorhanden ? (fc ? 'accept «' + acc + '»' : 'kein Wähler') : 'Befehl fehlt') + ')'));
    }
    const vorhanden = await t.lw(() => !!(LW.befehle && LW.befehle['pdfwerkstatt.zeigen']));
    if (vorhanden) await t.lw(() => { LW.fuehreAus('pdfwerkstatt.zeigen'); });
    const offen = vorhanden && await t.warte(() => { const e = document.querySelector('.lw-pw'); return !!(e && e.offsetParent !== null); }, null, 15000).then(() => true, () => false);
    ok = ok && offen; teile.push('pdfwerkstatt.zeigen ' + (offen ? 'ok' : 'ROT'));
    return CHECK(ok, teile.join(', '));
  });
}

/* ================= U1c-8 ================= */
async function u1c_8(browser, z) {
  return mit(browser, z, async t => {
    const ids = await t.lw(async a => {
      const d = LW.neuesDokument('Probe Dokument', 'dokument', { ohneVorlage: true }); if (LW.story && LW.story.hauptstoryBilden) LW.story.hauptstoryBilden(d);
      const p = LW.neuesDokument('Probe Präsentation', 'praesentation', { ohneVorlage: true });
      await LW.ablage.speichern(d); await LW.ablage.speichern(p);
      const r = await LW.htmlDossier.ausText(a.html, 'probe.html');
      return { dok: d.id, pres: p.id, html: r.doc.id };
    }, { html: LP_HTML });
    await t.page.reload({ waitUntil: 'load' }); await t.bereit();
    await t.lw(() => { LW.zeigeAnsicht('bibliothek'); });
    await t.warte(() => document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen').length >= 2, null, 20000).catch(() => {});
    const gruppe = t.page.locator('#bib-f-gruppe');
    if (await gruppe.count() === 0) throw new Error('Lage nicht herstellbar: Auswahl «Gruppieren nach» (#bib-f-gruppe) fehlt');
    await gruppe.selectOption('art');
    const m = await t.lw(() => ({ karten: document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen').length, titel: Array.prototype.map.call(document.querySelectorAll('#ansicht-bibliothek .lw-karte-titel'), e => e.textContent),
      artOpt: Array.prototype.map.call(document.querySelectorAll('#bib-f-art option'), o => o.value + '=' + o.textContent) }));
    const hatOpt = m.artOpt.some(o => /^htmldossier=/.test(o));
    // Art-Filter aktiv auf htmldossier stellen: die Liste zeigt danach genau das Dossier im Original (Karte mit data-dok = Id des htmldossier)
    let filt = 'Filter nicht prüfbar (keine Wahl htmldossier)', filtOk = false;
    if (hatOpt) {
      await t.page.locator('#bib-f-art').selectOption('htmldossier');
      await t.warte(() => document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen').length <= 1, null, 5000).catch(() => {});
      const f = await t.lw(() => ({ wert: document.getElementById('bib-f-art').value, ids: Array.prototype.map.call(document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen'), e => e.getAttribute('data-dok')),
        titel: Array.prototype.map.call(document.querySelectorAll('#ansicht-bibliothek .lw-karte-titel'), e => e.textContent), meta: Array.prototype.map.call(document.querySelectorAll('#ansicht-bibliothek .lw-karte-meta'), e => e.textContent.slice(0, 40)) }));
      filtOk = f.wert === 'htmldossier' && f.ids.length === 1 && f.ids[0] === ids.html;
      filt = 'Art-Filter «htmldossier» gewählt: ' + f.ids.length + ' Karte(n) [' + f.titel.join(', ') + ' / ' + f.meta.join(', ') + '], ' + (filtOk ? 'genau das Dossier im Original' : 'NICHT genau das Dossier im Original');
      await t.page.locator('#bib-f-art').selectOption('alle');
    }
    // Papierkorb
    await t.lw(id => LW.ablage.inPapierkorb(id), ids.html);
    await t.page.reload({ waitUntil: 'load' }); await t.bereit();
    await t.lw(() => { LW.zeigeAnsicht('bibliothek'); });
    await t.warte(() => !!document.getElementById('bib-korb'), null, 20000);
    await t.page.locator('#bib-korb').click();
    await t.warte(() => document.querySelectorAll('#ansicht-bibliothek .lw-bib-korbname').length >= 1, null, 15000).catch(() => {});
    const korb = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#ansicht-bibliothek .lw-bib-korbname'), e => e.textContent.replace(/\s+/g, ' ').trim()));
    const korbOk = korb.length === 1 && /Dossier im Original/.test(korb[0]) && !/Dokument/.test(korb[0]);
    return CHECK(m.karten === 3 && hatOpt && filtOk && korbOk, filt + '; Gruppe «Art»: ' + m.karten + ' von 3 Karten sichtbar [' + m.titel.join(', ') + ']; Art-Filter [' + m.artOpt.join(', ') + '] ' + (hatOpt ? 'hat htmldossier' : 'OHNE htmldossier') + '; Papierkorb [' + korb.join(' | ') + ']');
  });
}

/* ================= U1c-9 ================= */
async function u1c_9(browser, z) {
  const teile = []; let ok = true;
  const dialogOeffnen = async t => {
    await t.lw(() => { LW.zeigeAnsicht('bibliothek'); });
    await t.page.getByRole('button', { name: 'Neues Dokument' }).first().click();
    await t.page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').waitFor({ state: 'visible', timeout: 10000 });
  };
  const arten = await mit(browser, z, async t => {
    await dialogOeffnen(t);
    return t.lw(() => Array.prototype.map.call(document.querySelectorAll('.lw-dialog .lw-segment button'), b => b.textContent.trim()));
  });
  const g = arten.length === 2 && arten[0] === 'Dokument (A4)' && arten[1] === 'Präsentation (16:9)'; ok = ok && g;
  teile.push('Arten im Dialog: ' + arten.length + ' [' + arten.join(' | ') + '] ' + (g ? 'ok' : 'ROT'));
  for (const [art, knopf] of [['dokument', 'Dokument (A4)'], ['praesentation', 'Präsentation (16:9)']]) {
    for (const mitVorlage of [false, true]) {
      const r = await mit(browser, z, async t => {
        await dialogOeffnen(t);
        await t.page.locator('.lw-dialog .lw-segment button', { hasText: knopf }).click();
        let vorlage = '';
        if (mitVorlage) {
          const werte = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#lw-neu-vorlage option'), o => o.value).filter(Boolean));
          if (!werte.length) return { ok: true, text: art + ' mit Vorlage: für diese Art gibt es keine Vorlage (nicht gewertet)' };
          vorlage = werte[0]; await t.page.locator('#lw-neu-vorlage').selectOption(vorlage);
        }
        const titel = 'Probe ' + art + (mitVorlage ? ' V' : '');
        await t.page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
        await t.page.getByRole('button', { name: 'Anlegen' }).click();
        const da = await t.warte(a => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === a, titel, 30000).then(() => true, () => false);
        const info = da ? await t.lw(() => ({ art: LW.zustand.doc.art, seiten: LW.zustand.doc.seiten.length })) : null;
        return { ok: !!info && info.art === art && info.seiten >= 1, text: art + (mitVorlage ? ' mit Vorlage «' + vorlage + '»' : ' ohne Vorlage') + ': ' + (info ? 'offen als ' + info.art + ', ' + info.seiten + ' Seite(n)' : 'nicht angelegt') };
      });
      ok = ok && r.ok; teile.push((r.ok ? 'ok ' : 'ROT ') + r.text);
    }
  }
  return CHECK(ok, teile.join('; '));
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['U1c-1', 'UX-02b/IDEE-03', 'Knopf «Datei übernehmen» ohne Menü, öffnet den Dateiwähler mit allen Endungen', u1c_1],
  ['U1c-2', 'UX-02b/IDEE-03', 'Über den Wähler: .docx, .pptx, Projektdatei, .pdf', u1c_2],
  ['U1c-3', 'UX-02b/IDEE-03', 'Lernpfad-HTML ohne Dialog in «Frei gestalten»; gewöhnliches HTML wie vorher', u1c_3],
  ['U1c-4', 'UX-02b/IDEE-03', 'Drop auf die Bibliothek wie Dateiwahl, Hervorhebung während dragover', u1c_4],
  ['U1c-5', 'UX-02b/IDEE-03', '.txt: Hinweis, nichts angelegt, 0 pageerror', u1c_5],
  ['U1c-6', 'UX-02b/IDEE-03', 'Zwei PDFs in die Werkstatt; gemischt: Hinweis «einzeln»', u1c_6],
  ['U1c-7', 'UX-02b/IDEE-03', 'Einzelbefehle import.docx/pptx/html, projekt.laden, pdfwerkstatt.zeigen funktionieren weiter', u1c_7],
  ['U1c-8', 'BUG-18', 'Gruppe «Art» zeigt htmldossier, Art-Filter, Papierkorb «Dossier im Original»', u1c_8],
  ['U1c-9', 'UX-11', '«Neues Dokument» nur noch 2 Arten, Anlegen wie vorher', u1c_9]
];
(async () => {
  const t0 = Date.now();
  let z, browser, rot = 0, fehler = 0;
  try {
    z = await ziel();
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    console.log('Prüfung U1c (Ein Eingang für alle Dateien, Bibliothek und «Neues Dokument») gegen ' + z.bau);
    await probenHerstellen(browser, z);
  } catch (e) {
    console.log('FEHLER Prüfung selbst gescheitert (Start, Probedateien): ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
    try { if (browser) await browser.close(); } catch (x) { /* egal */ } try { if (z) z.close(); } catch (x) { /* egal */ }
    process.exit(2);
  }
  const nur = process.env.LW_NUR ? process.env.LW_NUR.split(',').map(s => s.trim()) : null;
  const wahl = KRITERIEN.filter(k => !nur || nur.indexOf(k[0]) >= 0);
  for (const [id, fund, titel, fn] of wahl) {
    const s = Date.now(); AKTUELL = id;
    try {
      const r = await fn(browser, z);
      if (!r.ok) rot++;
      console.log((r.ok ? 'ok   ' : 'ROT  ') + id + ' ' + fund + ' ' + titel + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    } catch (e) {
      fehler++;
      console.log('FEHLER ' + id + ' ' + fund + ' ' + titel + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
    }
  }
  try { await browser.close(); } catch (e) { /* schon zu */ }
  z.close();
  // Schrift-Netzfehler («A network error occurred.») zählen nicht, solange die Schriften-Anfragen 404 liefern (Umgebung, kein Fehler im Programm; wie A16 in pruef-u2b.js)
  const netz = e => /^A network error occurred\.?\s*$/.test(e.text.split('\n')[0]);
  const jsFehl = SCHRIFT404 > 0 ? JS_ALLE.filter(e => !netz(e)) : JS_ALLE, ausgen = JS_ALLE.length - jsFehl.length;
  const jsOk = jsFehl.length === 0; if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U1c-JS Zusatz: 0 pageerror über den ganzen Lauf | ' + jsFehl.length + ' pageerror' + (ausgen ? ' (dazu ' + ausgen + ' Schrift-Netzfehler «A network error occurred.» ausgenommen, ' + SCHRIFT404 + ' Antworten 404 auf /schriften/)' : '') + (jsFehl.length ? ' (erste drei: ' + jsFehl.slice(0, 3).map(x => '[' + x.ort + '] ' + x.text.split('\n')[0].slice(0, 160)).join(' || ') + ')' : '') + '; absichtlich provozierte Fehler: keine');
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + (wahl.length + 1) + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + (wahl.length + 1) + ' ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

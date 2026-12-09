// Abnahmeprüfung von A für Paket A1b (docs/SPEC-runde-2.md, «Paket A1b»: Meldungen, Kontrastprüfung, Wörter, toter Code): die acht Ja/Nein-Prüfkriterien am gebauten Programm.
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle grün, 1 = mindestens eines ROT,
// 2 = Prüfung selbst gescheitert (Lage nicht herstellbar, Kontrolle misslungen).
//
// Aufruf (in ziel/):  node tests/abnahme-a/pruef-a1b.js [PFAD-ODER-URL zu einer anderen index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (der Ordner daneben wird ausgeliefert). Die Quelltext-Kriterien (A1b-6, A1b-8, Teile von A1b-5)
//                   suchen im Checkout dieses Programms (…/ziel/neu/index.html -> zwei Ordner höher, Funktion GREP_ORT), nicht im Repo dieses Skripts.
//   mit URL:        prüft das Programm unter dieser Adresse (die Quelltext-Kriterien greifen dann auf das Repo dieses Skripts zu).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen),
//   LW_BASIS_SCHUTZ_ZEILEN=<Zahl> (Zeilen von 97-schutz.js vor dem Paket, Vorgabe 527, Stand main aad1c69 nach P1; A1b-8).
// ACHTUNG: Der Ausgangswert 527 (A1b-8) gilt für main 6cde001. Nach dem Merge von P1 (ändert 97-schutz.js) ist er NEU ZU BESTIMMEN
//   (Befehl: wc -l ziel/src/js/97-schutz.js auf dem Stand nach P1, vor dem Paket A1b) und per LW_BASIS_SCHUTZ_ZEILEN zu übergeben;
//   sonst misst «kürzer um 50 bis 90» gegen einen falschen Ausgang.
// Voraussetzung: Playwright ist vorhanden (wie bei den anderen Prüfskripten dieses Ordners). Nichts wird installiert. Auf Zustände wird gewartet
// (waitForFunction), nie mit fester Wartezeit; die Zeit der Meldungen (A1b-1, A1b-2) wird mit page.clock vorgestellt.
//
// Die Kriterien (Nummern = Reihenfolge der acht Kästchen in der SPEC) und wie jedes hergestellt wird:
//  A1b-1  «ui.toast('x','ok',{dauer:1500, knoepfe:[…]}): nach 20 s noch da; Klick ruft f auf und entfernt sie.»
//         page.clock.install() VOR dem Laden, dann Meldung mit Knopf «A1B-Aktion», clock.runFor(20000). Grün = Meldung noch da, Klick auf den Knopf ruft f genau
//         einmal auf, danach ist die Meldung weg. Ist sie schon nach 20 s weg, ist der Klickteil nicht prüfbar (ROT, Vermerk).
//  A1b-2  «Meldung ohne Knopf mit dauer:1500 verschwindet weiter nach etwa 1,5 bis 3 s.» Grün = nach 1,0 s noch da, nach 3,0 s (Uhr vorgestellt) weg.
//  A1b-3  «Mit einer Meldung mit Knopf springt wiederholtes F6 irgendwann auf den Knopf in #lw-toasts; Esc schliesst die Meldung und gibt den Fokus zurück.»
//         Editor mit Text, Meldung mit Knopf ohne dauer (bleibt), bis zu 12 × F6. Grün = der Fokus liegt irgendwann in #lw-toasts UND Esc dort entfernt die Meldung
//         UND danach liegt der Fokus nicht auf body und nicht mehr in #lw-toasts. Springt F6 heute nicht dorthin, wird der Esc-Teil trotzdem gemessen
//         (Knopf per focus() gesetzt) und getrennt ausgewiesen.
//         ANNAHME «Fokus zurück»: Die SPEC sagt nicht wohin. Verlangt wird: ein Element ausserhalb der Meldungen, nicht body. (Ob es genau das Element vor F6 ist, steht nur als Messwert.)
//  A1b-4  BUG-13. Probe-Dokument von Hand gebaut (1 Seite, 1 Textrahmen), geprüft über LW.barrierefrei.pruefe(doc) (die Funktion, die der Prüfdialog benutzt).
//         (a) Vorlage «x» mit farbe '@akzent', doc.farben.akzent = '#FFFF99' (hell, Kontrast auf Weiss unter 3): erwartet Befund 'kontrast-text'.
//         (b) abgeleitete Vorlage «y» (basis «z», eigene groesse fehlt; «z» hat groesse 7): erwartet Befund 'schrift-klein'.
//         Kontrollen (sonst Exit 2): dieselben Vorlagen mit festen Werten (farbe '#FFFF99' bzw. eigene groesse 7) liefern die Befunde auch heute; ein Absatz mit
//         dunkler Farbe und Grösse 12 liefert keinen. Damit wird nur die Auflösung (@akzent, Basis) gemessen.
//  A1b-JS Zusatzzeile am Schluss (zählt für den Exit-Code): 0 pageerror über alle Kriterien des Laufs, mit den ersten drei Fehlertexten.
//  A1b-5  SOLL-06 (Teil). Ansicht «Funktionsverzeichnis» (LW.zeige('funktionen')); sichtbarer Text = innerText von #ansicht-funktionen plus die Texte der Auswahlfelder,
//         einmal mit Filter «Alle» und einmal mit Filter «gespielt» (damit Zeilen mit der Marke erscheinen). Grün = kein «noch gespielt», und die CSS-Klasse
//         lw-marke-stand--gespielt kommt im Quelltext (ziel/src) weiter vor. Zusätzlich im Quelltext: «noch gespielt» in 50-funktionen.js und 14-band.js = 0 Treffer
//         (die SPEC nennt 50-funktionen.js:31,117 und die versteckte Marke 14-band.js:341).
//         ANNAHME «Verstoss gegen die Wörterliste»: Geprüft wird nur, was die Wörterliste (ziel/soll/UMBAU-REGELN.md, «Wörterliste») für sichtbare Texte
//         ausdrücklich verbietet UND im Verzeichnis nicht ausdrücklich erlaubt ist: «noch gespielt» und «Menuband». «echt», «Etappe», Funktionsnummern dürfen im
//         Verzeichnis bleiben (Zeile «Innensprache echt …» der Liste).
//  A1b-6  git grep -n "Menuband" ziel/src = 0 Treffer. Zusatz (SPEC Ziel 4): Die im Text von 17-panel.js genannten Reiter «Tabellenlayout» und «Objekt» gibt es
//         (gelesen: name: 'Tabellenlayout' / name: 'Objekt' in 14e-band-kontext.js); fehlt einer, ist das Kriterium ROT («sonst anpassen»).
//  A1b-7  «Ein abgelehntes Promise mit new Error('ROHTEXT') in 06d-migrationen.js (Trockenlauf) erzeugt eine Meldung, die ROHTEXT nicht enthält.»
//         LW.migrationPruefen wird vor dem Aufruf durch eine Funktion ersetzt, die mit new Error('ROHTEXT') ablehnt (so macht es auch der Test in der SPEC: nichts
//         wird gespeichert); dann LW.fuehreAus('ablage.migration-pruefen'). Gewartet wird auf die Fehlermeldung. Grün = es gibt eine Fehlermeldung (Toast mit Art
//         «fehler» oder Dialog), und weder in den Meldungen noch in Dialogen steht «ROHTEXT». Kommt gar keine Fehlermeldung, ist es ROT.
//  A1b-8  BUG-14 (Teil). (a) git grep -n "imKern" ziel/src = 0 Treffer. (b) 97-schutz.js ist um etwa 70 Zeilen kürzer.
//         ANNAHME: Ausgangsstand 527 Zeilen (gelesen am Stand main 6cde001, Datei 97-schutz.js; toter Block 433-505 = 73 Zeilen). Verlangt wird eine Kürzung von 50 bis 90 Zeilen
//         («etwa 70»). (c) Verhalten: Ein mit «alles» geschütztes Dokument lehnt LW.aendern ab (false), zeichnet keine Textrahmen beschreibbar, und LW.rueckgaengig()
//         zeigt den Satz «Das Dokument ist geschützt. Rückgängig geht erst wieder, wenn du den Schutz aufhebst.» (SATZ_RUECK, 97-schutz.js:430).
//
// Grenzen (nicht geprüft, bewusst):
//  - A1b-3: Ob die Tastaturführung in der Praxis angenehm ist (Reihenfolge, sichtbarer Ring), ist nicht geprüft. Es gibt nur die Aussage «F6 erreicht den Knopf».
//  - A1b-1/2: Die Obergrenze von 5 Meldungen (MAX_TOASTS) und das Anhalten der Uhr bei Maus/Fokus sind kein Kriterium der SPEC und nicht geprüft.
//  - A1b-4: Nur die Funktion LW.barrierefrei.pruefe, nicht der Dialog «Barrierefreiheit prüfen» der Oberfläche. Die 12-text.js-Stelle (Hex-only, Zeile 320) ist in der SPEC kein Kriterium.
//  - A1b-5: Die 568 englischen Befehle (SOLL-06 Rest) bleiben und sind nicht geprüft. «noch gespielt» in Kommentaren und CSS-Kommentaren zählt nicht.
//  - A1b-7: nur der Weg über den Befehl «ablage.migration-pruefen»; andere e.message-Stellen im Programm sind nicht Gegenstand.
//  - Esc/F6 sind mit der Tastatur von Chromium gemessen, nicht mit Screenreader oder Safari/WebKit (Mac-App).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');
const ZIEL = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(ZIEL, '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));
let ZIELBAU = null;   // wird in ziel() gesetzt: Datei des geprüften Programms
/* Die Quelltext-Kriterien suchen im Checkout des geprüften Programms (…/ziel/neu/index.html -> zwei Ordner höher), nicht im Repo dieses Skripts. Ohne Datei-Argument: dieses Repo. */
function GREP_ORT() {
  if (ZIELBAU) { const r = path.resolve(path.dirname(ZIELBAU), '..', '..'); if (fs.existsSync(path.join(r, 'ziel', 'src'))) return r; }
  return REPO;
}
function gitGrep(muster, ort, opt) {   // -> Liste der Trefferzeilen («datei:zeile:text»); Exit 1 von git grep = keine Treffer
  try {
    const aus = execFileSync('git', ['grep', '-n'].concat(opt || [], ['-e', muster, '--', ort]), { cwd: GREP_ORT(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return aus.split('\n').filter(Boolean);
  } catch (e) {
    if (e.status === 1) return [];
    throw new Error('git grep scheiterte (Status ' + e.status + ', Ort ' + GREP_ORT() + '): ' + String(e.stderr || e.message).split('\n')[0]);
  }
}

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
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (' + (process.env.LW_KEIN_BAU === '1' ? 'nicht neu gebaut' : 'frisch gebaut') + ')'; }
  ZIELBAU = path.join(wurzel, name);
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* Alle Seitenfehler (pageerror) über den ganzen Lauf, aus allen Browser-Kontexten; Auswertung in der Zeile «A1b-JS» am Schluss. */
const SEITENFEHLER = [];
/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfung) ---------- */
const BEKANNT_404 = /Failed to load resource: the server responded with a status of 404/;   // Schriften, Run-Book «nur zwei 404 für Schriften»
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 400); t.jsFehler.push(x); SEITENFEHLER.push(x); });
  page.on('console', m => { if (m.type() === 'error' && !BEKANNT_404.test(m.text())) t.konsole.push(m.text().slice(0, 400)); });
  if (opt.uhr) await page.clock.install();   // vorgestellte Uhr: Zeit läuft erst mit clock.runFor weiter (ausser sie läuft natürlich mit, das ist hier egal)
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  t.fehler = () => t.jsFehler.concat(t.konsole);
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}
/* Meldungen im Fenster: [{ text, art }] */
const MELDUNGEN = () => Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => ({ text: x.textContent, fehler: /lw-toast--fehler/.test(x.className) || x.getAttribute('role') === 'alert' }));
const MELDUNG_DA = (txt) => Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.indexOf(txt) >= 0);

/* ================= A1b-1 Meldung mit Knopf bleibt trotz dauer ================= */
async function a1b_1(browser, z) {
  const t = await oeffne(browser, z.url, { uhr: true });
  try {
    await t.lw(() => { window.__a1b = { aufrufe: 0 }; LW.ui.toast('A1B-MIT-KNOPF', 'ok', { dauer: 1500, knoepfe: [{ text: 'A1B-Aktion', aktion: function () { window.__a1b.aufrufe++; } }] }); });
    const sofort = await t.lw(MELDUNG_DA, 'A1B-MIT-KNOPF');
    if (!sofort) throw new Error('Lage nicht hergestellt: die Meldung erscheint gar nicht (#lw-toasts leer).');
    await t.page.clock.runFor(20000);
    const da = await t.lw(MELDUNG_DA, 'A1B-MIT-KNOPF');
    if (!da) return { ok: false, text: 'Meldung mit Knopf und dauer 1500 ist nach 20 s (Uhr vorgestellt) weg; Klick auf den Knopf deshalb nicht prüfbar' };
    await t.page.locator('#lw-toasts button', { hasText: 'A1B-Aktion' }).click();
    const nach = await t.lw(() => ({ aufrufe: window.__a1b.aufrufe, da: Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.indexOf('A1B-MIT-KNOPF') >= 0) }));
    const ok = nach.aufrufe === 1 && !nach.da && t.fehler().length === 0;
    return { ok, text: 'nach 20 s noch da: ja; Klick: Aktion aufgerufen ' + nach.aufrufe + ' mal (erwartet 1), Meldung danach ' + (nach.da ? 'NOCH DA' : 'weg') + '; JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-2 Meldung ohne Knopf verschwindet weiter ================= */
async function a1b_2(browser, z) {
  const t = await oeffne(browser, z.url, { uhr: true });
  try {
    await t.lw(() => { LW.ui.toast('A1B-OHNE-KNOPF', 'ok', { dauer: 1500 }); });
    if (!(await t.lw(MELDUNG_DA, 'A1B-OHNE-KNOPF'))) throw new Error('Lage nicht hergestellt: die Meldung erscheint gar nicht.');
    await t.page.clock.runFor(1000);
    const nach1 = await t.lw(MELDUNG_DA, 'A1B-OHNE-KNOPF');
    await t.page.clock.runFor(2000);
    const nach3 = await t.lw(MELDUNG_DA, 'A1B-OHNE-KNOPF');
    const ok = nach1 && !nach3 && t.fehler().length === 0;
    return { ok, text: 'nach 1,0 s ' + (nach1 ? 'noch da (erwartet)' : 'schon weg (zu früh)') + '; nach 3,0 s ' + (nach3 ? 'NOCH DA (verlängert)' : 'weg (erwartet)') + '; JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-3 F6 erreicht die Meldung, Esc schliesst ================= */
async function a1b_3(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'A1b-3 F6');
    await t.page.locator('#lw-seiten [contenteditable="true"]').first().click();
    await t.page.keyboard.insertText('Text für F6.');
    await t.lw(() => { window.__a1b = { vor: null }; LW.ui.toast('A1B-F6-MELDUNG', 'ok', { knoepfe: [{ text: 'A1B-Knopf', aktion: function () { } }] }); });
    if (!(await t.lw(MELDUNG_DA, 'A1B-F6-MELDUNG'))) throw new Error('Lage nicht hergestellt: die Meldung erscheint gar nicht.');
    const IM_TOAST = () => { var a = document.activeElement, l = document.getElementById('lw-toasts'); return !!(a && l && l.contains(a)); };
    let erreicht = 0;
    for (let i = 1; i <= 12 && !erreicht; i++) {
      await t.lw(() => { window.__a1b.vor = document.activeElement; });
      await t.page.keyboard.press('F6');
      if (await t.lw(IM_TOAST)) erreicht = i;
    }
    let weg = 'nicht gemessen', zurueck = null, viaF6 = !!erreicht;
    if (!erreicht) {   // Esc-Teil trotzdem messen: Knopf per focus() setzen
      await t.page.locator('#lw-seiten [contenteditable="true"]').first().click();
      await t.lw(() => { window.__a1b.vor = document.activeElement; });
      await t.lw(() => { var b = document.querySelector('#lw-toasts button'); if (b) b.focus(); });
    }
    if (await t.lw(IM_TOAST)) {
      await t.page.keyboard.press('Escape');
      await t.warte(() => !Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.indexOf('A1B-F6-MELDUNG') >= 0), null, 8000).then(() => { weg = 'ja'; }, () => { weg = 'NEIN'; });
      zurueck = await t.lw(() => { var a = document.activeElement, l = document.getElementById('lw-toasts'); return { ausserhalb: !!a && a !== document.body && !(l && l.contains(a)), gleich: a === window.__a1b.vor, name: a ? (a.tagName + (a.id ? '#' + a.id : '') + (a.className && typeof a.className === 'string' ? '.' + a.className.split(' ')[0] : '')) : '-' }; });
    }
    const ok = viaF6 && weg === 'ja' && !!zurueck && zurueck.ausserhalb && t.fehler().length === 0;
    return { ok, text: 'F6 erreicht den Knopf in #lw-toasts: ' + (viaF6 ? 'ja, nach ' + erreicht + ' × F6' : 'NEIN (12 × F6)') + '; Esc schliesst die Meldung: ' + weg + (viaF6 ? '' : ' (Knopf per focus() gesetzt, Teilmessung)') +
      '; Fokus danach ' + (zurueck ? (zurueck.ausserhalb ? 'ausserhalb der Meldungen auf ' + zurueck.name + (zurueck.gleich ? ' (= Element vor F6)' : ' (nicht das Element vor F6)') : 'NICHT zurückgegeben (' + zurueck.name + ')') : 'nicht gemessen') + '; JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-4 BUG-13 Kontrast und Schriftgrösse über die aufgelösten Vorlagenwerte ================= */
const PROBE_PRUEFEN = function () {
  function vorlage(id, name, mit) { var v = { id: id, name: name, art: 'absatz', schrift: 'Inter', groesse: 12, fett: false, kursiv: false, farbe: '#000000', zeilenhoehe: 1.2, davor: 0, danach: 6, ebene: 0 }; Object.keys(mit || {}).forEach(function (k) { if (mit[k] === undefined) delete v[k]; else v[k] = mit[k]; }); return v; }
  function doc(vorlagen, vorlageId, farben) {
    return { art: 'dokument', titel: 'A1b-4', sprache: 'de-CH', farben: farben || {}, vorlagen: vorlagen,
      seiten: [{ id: 's1', rahmen: [{ id: 'r1', typ: 'text', rolle: 'haupt', bloecke: [{ id: 'b1', typ: 'absatz', vorlage: vorlageId, html: 'Probetext zum Prüfen' }] }] }] };
  }
  function regeln(d) { return LW.barrierefrei.pruefe(d).map(function (x) { return x.regel; }); }
  var aus = {};
  // Kontrollen (feste Werte): müssen auch heute funktionieren
  aus.kHex = regeln(doc({ x: vorlage('x', 'X', { farbe: '#FFFF99' }) }, 'x')).indexOf('kontrast-text') >= 0;
  aus.kKlein = regeln(doc({ y: vorlage('y', 'Y', { groesse: 7 }) }, 'y')).indexOf('schrift-klein') >= 0;
  aus.kLeer = regeln(doc({ n: vorlage('n', 'N', {}) }, 'n')).filter(function (r) { return r === 'kontrast-text' || r === 'schrift-klein'; }).length;
  // Prüfgegenstand (a): @akzent auf hellem Akzent
  var ra = regeln(doc({ x: vorlage('x', 'X', { farbe: '@akzent' }) }, 'x', { akzent: '#FFFF99' }));
  aus.akzent = ra.indexOf('kontrast-text') >= 0;
  // Gegenprobe: @akzent mit dunklem Akzent meldet keinen Kontrast (sonst wäre «meldet» wertlos)
  aus.akzentDunkel = regeln(doc({ x: vorlage('x', 'X', { farbe: '@akzent' }) }, 'x', { akzent: '#222222' })).indexOf('kontrast-text') >= 0;
  // Prüfgegenstand (b): abgeleitete Vorlage, Grösse geerbt (7 pt)
  var rb = regeln(doc({ z: vorlage('z', 'Z', { groesse: 7 }), y: vorlage('y', 'Y', { groesse: undefined, basis: 'z' }) }, 'y'));
  aus.geerbt = rb.indexOf('schrift-klein') >= 0;
  aus.geerbtVorl = (function () { var d = doc({ z: vorlage('z', 'Z', { groesse: 7 }), y: vorlage('y', 'Y', { groesse: undefined, basis: 'z' }) }, 'y'); var w = LW.vorlageWerte(d, 'y'); return w ? w.groesse : null; })();
  return aus;
};
async function a1b_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const m = await t.lw(PROBE_PRUEFEN);
    if (!m.kHex) throw new Error('Kontrolle misslungen: feste Farbe #FFFF99 meldet auch heute keinen «kontrast-text» (Probe-Dokument taugt nicht).');
    if (!m.kKlein) throw new Error('Kontrolle misslungen: feste Grösse 7 pt meldet auch heute keinen «schrift-klein» (Probe-Dokument taugt nicht).');
    if (m.kLeer !== 0) throw new Error('Kontrolle misslungen: ein unauffälliger Absatz (schwarz, 12 pt) meldet ' + m.kLeer + ' Befund(e).');
    if (m.geerbtVorl !== 7) throw new Error('Kontrolle misslungen: LW.vorlageWerte liefert für die abgeleitete Vorlage nicht 7 pt (' + m.geerbtVorl + ').');
    const ok = m.akzent && m.geerbt && !m.akzentDunkel && t.fehler().length === 0;
    return { ok, text: '(a) @akzent auf hellem Akzent meldet «kontrast-text»: ' + (m.akzent ? 'ja' : 'NEIN') + ' (Gegenprobe dunkler Akzent meldet: ' + (m.akzentDunkel ? 'JA, zu viel' : 'nein') + '); (b) abgeleitete Vorlage mit geerbten 7 pt meldet «schrift-klein»: ' + (m.geerbt ? 'ja' : 'NEIN') +
      '; Kontrollen mit festen Werten melden beide (Probe taugt); JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-5 Funktionsverzeichnis ohne «noch gespielt» ================= */
async function a1b_5(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await t.lw(() => { LW.zeigeAnsicht('funktionen'); });
    await t.warte(() => LW.zustand.ansicht === 'funktionen' && document.querySelectorAll('#ansicht-funktionen tbody tr').length > 0, null, 20000)
      .catch(() => { throw new Error('Lage nicht hergestellt: das Funktionsverzeichnis zeigt keine Zeilen.'); });
    const LESEN = () => {
      var s = document.getElementById('ansicht-funktionen');
      var opt = Array.prototype.map.call(s.querySelectorAll('option'), o => o.textContent).join(' | ');
      return { text: s.innerText + '\n' + opt, zeilen: s.querySelectorAll('tbody tr').length, marken: Array.prototype.map.call(s.querySelectorAll('.lw-marke-stand--gespielt'), e => e.textContent) };
    };
    const alle = await t.lw(LESEN);
    await t.page.selectOption('#ansicht-funktionen select[aria-label="Stand"]', 'gespielt');
    await t.warte(() => true);   // Filter greift synchron (change-Ereignis)
    const gesp = await t.lw(LESEN);
    const alt = /noch gespielt/i;
    const verstoesse = [];
    [['Alle', alle], ['gespielt', gesp]].forEach(([n, x]) => { if (alt.test(x.text)) verstoesse.push('«noch gespielt» (Filter ' + n + ')'); if (/Menuband/.test(x.text)) verstoesse.push('«Menuband» (Filter ' + n + ')'); });
    const quelle = gitGrep('noch gespielt', 'ziel/src/js').filter(l => /(^|\/)(50-funktionen|14-band)\.js:/.test(l));
    const klasseQuelle = gitGrep('lw-marke-stand--gespielt', 'ziel/src').length;
    const markenText = gesp.marken.length ? '«' + gesp.marken[0] + '» (' + gesp.marken.length + ' Zeilen mit Marke im Filter «gespielt»)' : 'keine Zeilen mit Marke im Filter «gespielt»';
    const ok = verstoesse.length === 0 && quelle.length === 0 && klasseQuelle > 0 && t.fehler().length === 0;
    return { ok, text: 'sichtbarer Text: ' + (verstoesse.length ? 'VERSTOSS ' + verstoesse.join(', ') : 'kein «noch gespielt», kein «Menuband»') + '; Marke: ' + markenText + '; Quelltext «noch gespielt» in 50-funktionen.js/14-band.js: ' + quelle.length + ' Treffer' +
      (quelle.length ? ' (' + quelle.map(l => l.split(':').slice(0, 2).join(':')).join(', ') + ')' : '') + '; Klasse lw-marke-stand--gespielt im Quelltext: ' + klasseQuelle + ' Stelle(n) (erwartet mindestens 1); JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-6 «Menuband» ================= */
async function a1b_6() {
  const treffer = gitGrep('Menuband', 'ziel/src');
  const kontext = gitGrep("name: 'Tabellenlayout'", 'ziel/src/js').length > 0 && gitGrep("name: 'Objekt'", 'ziel/src/js/14e-band-kontext.js').length > 0;
  return { ok: treffer.length === 0 && kontext, text: 'git grep «Menuband» ziel/src: ' + treffer.length + ' Treffer' + (treffer.length ? ' (' + treffer.map(l => l.split(':').slice(0, 2).join(':')).join(', ') + ')' : '') +
    '; Reiter «Tabellenlayout» und «Objekt» im Band vorhanden (gelesen in 14e-band-kontext.js): ' + (kontext ? 'ja' : 'NEIN') };
}

/* ================= A1b-7 Trockenlauf zeigt keinen Rohtext ================= */
async function a1b_7(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    if (!(await t.lw(() => !!(LW.befehle && LW.befehle['ablage.migration-pruefen']) || typeof LW.migrationPruefen === 'function'))) throw new Error('Lage nicht hergestellt: Befehl/Funktion der Umstellungsprüfung fehlt.');
    await t.lw(() => { LW.migrationPruefen = function () { return Promise.reject(new Error('ROHTEXT')); }; LW.fuehreAus('ablage.migration-pruefen'); });
    // erst kommt der Hinweis «werden geprüft», danach die Fehlermeldung
    await t.warte(() => Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast, .lw-dialog'), x => x.textContent.indexOf('Dokumente werden geprüft') < 0 && (/lw-toast--fehler/.test(x.className + ' ') || x.getAttribute('role') === 'alert')), null, 8000).catch(() => { /* Messwert: keine Fehlermeldung */ });
    const m = await t.lw(() => {
      var tex = Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast, .lw-dialog'), x => x.textContent);
      var fehler = Array.prototype.filter.call(document.querySelectorAll('#lw-toasts .lw-toast--fehler, #lw-toasts [role="alert"]'), x => true).length;
      return { texte: tex, fehler: fehler, roh: tex.some(x => x.indexOf('ROHTEXT') >= 0) };
    });
    const fehlerMeldung = m.texte.filter(x => !/Dokumente werden geprüft/.test(x));
    const ok = m.fehler > 0 && !m.roh && t.jsFehler.length === 0;
    return { ok, text: 'Fehlermeldungen: ' + m.fehler + (m.fehler ? ' (Text: «' + fehlerMeldung.join(' // ').slice(0, 150) + '»)' : ' (KEINE Fehlermeldung erschienen)') + '; enthält «ROHTEXT»: ' + (m.roh ? 'JA' : 'nein') + '; JS-Fehler ' + t.jsFehler.length };
  } finally { await t.ctx.close(); }
}

/* ================= A1b-8 toter Block in 97-schutz.js entfernt, Schutz wirkt weiter ================= */
const AUSGANG_ZEILEN = (() => {   // ANNAHME: Zeilen von 97-schutz.js vor dem Paket (Vorgabe 527, gelesen am Stand main 6cde001); überschreibbar mit LW_BASIS_SCHUTZ_ZEILEN
  const e = process.env.LW_BASIS_SCHUTZ_ZEILEN;
  if (e === undefined || e === '') return 527;
  if (!/^\d+$/.test(e) || Number(e) < 100) { console.log('ABBRUCH: Prüfung selbst gescheitert: LW_BASIS_SCHUTZ_ZEILEN muss eine ganze Zahl ab 100 sein, ist «' + e + '»'); process.exit(2); }
  return Number(e);
})();
const SATZ_RUECK = 'Das Dokument ist geschützt. Rückgängig geht erst wieder, wenn du den Schutz aufhebst.';
async function a1b_8(browser, z) {
  const imKern = gitGrep('imKern', 'ziel/src');
  let zeilen = null;
  try { zeilen = fs.readFileSync(path.join(GREP_ORT(), 'ziel', 'src', 'js', '97-schutz.js'), 'utf8').split('\n').length - 1; } catch (e) { /* bleibt null */ }
  const kuerzer = zeilen == null ? null : AUSGANG_ZEILEN - zeilen;
  const t = await oeffne(browser, z.url);
  let verh;
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'A1b-8 Schutz');
    const s = await t.lw(() => LW.schutz.setzen('alles'));
    if (s !== true) throw new Error('Lage nicht hergestellt: Schutz liess sich nicht setzen («' + s + '»).');
    await t.warte(() => LW.schutz.stand() && !document.querySelector('#lw-seiten [contenteditable="true"]'), null, 8000).catch(() => { /* Messwert unten */ });
    verh = await t.lw(() => {
      var r1 = LW.aendern('Probe', function (d) { d.titel = d.titel + '!'; }, { seiten: [] });
      var davor = document.querySelectorAll('#lw-toasts .lw-toast').length;
      LW.rueckgaengig();
      var texte = Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent);
      return { aendern: r1, schreibbar: document.querySelectorAll('#lw-seiten [contenteditable="true"]').length, texte: texte, davor: davor };
    });
  } finally { await t.ctx.close(); }
  const satz = verh.texte.some(x => x.indexOf(SATZ_RUECK) >= 0);
  const ok = imKern.length === 0 && kuerzer != null && kuerzer >= 50 && kuerzer <= 90 && verh.aendern === false && verh.schreibbar === 0 && satz;
  return { ok, text: 'git grep «imKern» ziel/src: ' + imKern.length + ' Treffer' + (imKern.length ? ' (' + imKern.map(l => l.split(':').slice(0, 2).join(':')).join(', ') + ')' : '') + '; 97-schutz.js ' + zeilen + ' Zeilen (Ausgang ' + AUSGANG_ZEILEN + ', kürzer um ' + kuerzer + ', erwartet 50 bis 90)' +
    '; geschützt: LW.aendern ' + (verh.aendern === false ? 'abgelehnt' : 'NICHT abgelehnt (' + verh.aendern + ')') + ', beschreibbare Rahmen ' + verh.schreibbar + ', Rückgängig-Satz «' + SATZ_RUECK.slice(0, 30) + '…» ' + (satz ? 'erscheint' : 'FEHLT (Meldungen: ' + verh.texte.join(' // ').slice(0, 120) + ')') };
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['A1b-1', 'Meldung mit Knopf und dauer 1500 bleibt (20 s), Klick ruft Aktion auf und entfernt sie', a1b_1],
  ['A1b-2', 'Meldung ohne Knopf mit dauer 1500 verschwindet weiter nach 1,5 bis 3 s', a1b_2],
  ['A1b-3', 'F6 springt auf den Knopf in #lw-toasts, Esc schliesst und gibt den Fokus zurück', a1b_3],
  ['A1b-4', 'BUG-13  @akzent meldet kontrast-text, abgeleitete Vorlage (7 pt) meldet schrift-klein', a1b_4],
  ['A1b-5', 'SOLL-06  Funktionsverzeichnis ohne «noch gespielt», Klasse lw-marke-stand--gespielt bleibt', a1b_5],
  ['A1b-6', 'SOLL-08  git grep "Menuband" ziel/src = 0', a1b_6],
  ['A1b-7', 'SOLL-08  Trockenlauf-Fehler zeigt kein «ROHTEXT»', a1b_7],
  ['A1b-8', 'BUG-14  git grep "imKern" = 0, 97-schutz.js um etwa 70 Zeilen kürzer, Schutz wirkt weiter', a1b_8]
];
(async () => {
  const t0 = Date.now();
  let z, browser, rot = 0, fehler = 0;
  try {
    z = await ziel();
    console.log('Abnahme A1b gegen ' + z.bau + '; Quelltext-Kriterien im Checkout ' + GREP_ORT());
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, name, fn] of KRITERIEN) {
      const s = Date.now();
      try {
        const r = await fn(browser, z);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        fehler++;
        console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
      }
    }
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  /* Zeile «JS»: kein pageerror über den ganzen Lauf (Massstab 3). A1b-7 lässt die Umstellungsprüfung absichtlich mit «ROHTEXT» ablehnen; das ist ein abgelehntes Versprechen,
     das das Programm abfangen muss, kein Seitenfehler: Erscheint dort ein pageerror, ist das ein Fund und wird nicht ausgenommen. */
  const jsOk = SEITENFEHLER.length === 0;
  if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'A1b-JS Massstab 3: 0 pageerror über den ganzen Lauf | ' + SEITENFEHLER.length + ' pageerror' + (SEITENFEHLER.length ? ': «' + SEITENFEHLER.slice(0, 3).map(x => x.split('\n')[0]).join('» / «') + '»' : ''));
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + (KRITERIEN.length + 1) + ' Prüfungen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + (KRITERIEN.length + 1) + ' Prüfungen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

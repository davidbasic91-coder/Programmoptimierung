// Abnahmeprüfung von A für Paket U2b (docs/SPEC-runde-2.md, «Paket U2b: Kästen und Formen direkt auf der Seite schreiben»):
// die zehn Ja/Nein-Prüfkriterien am gebauten Programm. Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert.
// Exit 0 = alle grün, 1 = mindestens eines ROT, 2 = Prüfung selbst gescheitert (Lage nicht herstellbar, Kontrolle misslungen).
// Es wird nichts am Programm geändert; jedes Kriterium läuft in einem frischen Browser-Kontext mit einem neuen Dokument (leere Ablage).
//
// Aufruf (in ziel/tests/abnahme-a):  LW_KEIN_BAU=1 node pruef-u2b.js [PFAD-ODER-URL zu einer index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (ihr Ordner wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen).
// Voraussetzung: Playwright ist vorhanden (wie bei den anderen Abnahmeskripten). Nichts wird installiert. Auf Zustände wird gewartet
// (waitForFunction), nicht mit fester Wartezeit; nur bei «es darf nichts passieren» gilt eine kurze Frist (WARTE_KURZ).
//
// Kennungen: Die SPEC nummeriert die zehn Kriterien nicht. Dieses Skript zählt sie in der Reihenfolge der Aufzählung (U2b-1 … U2b-10).
//   U2b-1   Doppelklick auf den Text eines Kastens (Art «Merken»): kein Dialog; Textfeld contenteditable="true" und fokussiert.
//   U2b-2   «XYZ» tippen, daneben klicken: block.text enthält «XYZ»; genau 1 neuer Rückgängig-Schritt; 1 × Rückgängig entfernt «XYZ».
//   U2b-3   Esc mitten im Schreiben: Modell unverändert, kein neuer Schritt.
//   U2b-4   Eingefügter fetter, farbiger Text bleibt nur <b> (SPEC): <b> bleibt erhalten, kein style, kein <font>, keine anderen Elemente als b/i/u/br.
//   U2b-5   Rechtsklick auf den Kasten → «… bearbeiten …» öffnet den Dialog; Enter auf dem gewählten Kasten ebenso.
//   U2b-6   Lösung «GEHEIM»: Modus «Lernende» zeigt es weder vor noch nach der Inline-Änderung; PDF der Lernendenfassung enthält es nicht;
//           die Lösung ist auf der Seite nie beschreibbar (weder bei offenem Inline-Feld noch nach Doppelklick auf den Lösungsteil).
//   U2b-7   Doppelklick auf eine «Rechteck»-Form: Text direkt schreibbar; «Hallo» + Verlassen setzt rahmen.text === 'Hallo', 1 Schritt.
//   U2b-8   Zwei Teile, beide müssen gelten: (a) Doppelklick auf «Linie mit Pfeil» (pfeil-linie) öffnet den Dialog «Form bearbeiten», kein Inline-Feld;
//           (b) Doppelklick auf einen gefüllten Blockpfeil (pfeil-rechts) macht dessen Text direkt schreibbar (Feld contenteditable="true" mit Fokus), kein Dialog.
//   U2b-9   PDF-Export mit dem inline geänderten Kasten und der inline geänderten Form enthält beide neuen Texte.
//   U2b-10  Zahl der Schaltflächen im Band (#lw-band button) unverändert; git diff an ziel/src/js/10-editor.js leer.
//   Zusatz  (nicht aus der SPEC, zählt mit wie bei pruef-u1a.js «Punkt 4»): keine Seiten- und Konsolenfehler in allen Läufen.
//
// ANNAHMEN (die SPEC legt die künftige Oberfläche nicht fest; geprüft wird nur das Beobachtbare):
//  A1  «Textfeld des Kastens» = das erste Element mit contenteditable="true" INNERHALB des Kasten-Blocks (div[data-block][data-typ=kasten]),
//      das den Ausgangstext des Kastens enthält. Seine Klasse (heute .lw-kasten-text) wird nicht vorausgesetzt. Heute hat der Kasten selbst
//      contenteditable="false" und kein Element darin ist beschreibbar.
//  A2  Fokus = document.activeElement ist das Feld oder liegt darin.
//  A3  Nach dem Doppelklick steht die Schreibmarke im Feld; das Skript setzt sie per Selection-Schnittstelle ans Ende des Feldes (nicht mit Ctrl+Ende: diese Taste fängt der Editor ab und nimmt dem Feld den Fokus, gemessen am Prototyp) und tippt dort (der
//      Doppelklick markiert ein Wort; ohne diesen Schritt hinge das Ergebnis davon ab, ob die Umsetzung die Markierung aufhebt).
//  A4  «Daneben klicken» = Klick in den leeren Absatz hinter dem Kasten bzw. in den ersten Absatz der Seite (Form). Das Verlassen löst die
//      Übernahme aus; der Weg über Tab wird nicht geprüft (nur Klick, wie im Kriterium genannt).
//  A5  «1 × ⌘Z» = ControlOrMeta+Z (Playwright 1.63 kennt diese Taste: ⌘ auf macOS, Ctrl sonst; Fallback nach process.platform, falls die Version sie nicht kennt;
//      der Editor wertet metaKey und ctrlKey gleich, 10-editor.js:958, gelesen).
//  A6  Rückgängig-Schritte werden an LW.verlaufStand().rueck gezählt (Länge der Rückgängig-Liste). «Genau 1 neuer Schritt» heisst: Zählung
//      nach dem Verlassen minus Zählung vor dem Doppelklick = 1.
//  A7  Eingefügter Text (U2b-4): ein synthetisches paste-Ereignis mit text/html «<b style=color:red>…</b><font …>…</font>». Verhindert die
//      Umsetzung es nicht (preventDefault), wird der Browser-Standard mit document.execCommand('insertHTML') nachgebildet. Verlangt wird:
//      Text steht im Feld, nach dem Verlassen kein style-Attribut, kein <font>, keine anderen Elemente als b/i/u/br (im Dokument und im DOM).
//      Die SPEC verlangt «bleibt nur <b>»: das <b> muss im Feld UND im Modell erhalten bleiben (Teil von ok); reiner Text ist ROT.
//  A8  Massgebend ist die Textfläche (Entscheid des Auftraggebers 9.12.2026, SPEC Ziel 4): Linien und Linien mit Pfeilspitze (pfeil-linie) behalten den Dialog
//      «Form bearbeiten»; ein gefüllter Blockpfeil (pfeil-rechts) wird per Doppelklick in die Mitte direkt beschreibbar (beschreibbares Feld in der Form, Fokus,
//      kein Dialog). «Rechteck» = Form «rechteck». Beide Teile müssen gelten; heute (Blockpfeil öffnet den Dialog) ist U2b-8 darum ROT.
//  A9  Der Dialog des Kastens ist .lw-dialog--kasten (heute gelesen, 59-kasten.js:300); ein Dialog zählt als sichtbar, wenn ein
//      [role=dialog] eine Fläche > 0 hat. Der Dialog der Form hat den Titel «Form bearbeiten» (62-formen.js:808).
//  A10 Kontextmenü: der Eintrag heisst heute «Baustein bearbeiten …»; geprüft wird auf einen Menüeintrag mit «bearbeiten» (SPEC: «… bearbeiten …»).
//  A11 Lernendenfassung = LW.setzeModus('lernende') (Modus «Lernende», 16-rahmen.js:216); der PDF-Export folgt dann dem Modus
//      (LW.fassung.wahl() == 'lern', 07-dossier.js:411, gelesen).
//  A12 Zahl der Band-Schaltflächen: Grundwert BAND_GRUNDWERT, gemessen am Stand main 6cde001 (9.12.2026) im frisch angelegten Dokument,
//      zusätzlich muss sie vor und nach einer Inline-Änderung gleich sein. Gehört zum Paket später ein Knopf, ist das ein Fehlschlag (Ziel: 0 neue).
//  A13 «git diff leer»: Arbeitsbaum gegen den Merge-Base mit origin/main (sonst main), im Checkout des geprüften Programms (zwei Ordner über
//      neu/index.html), sonst in diesem Repo. Ist das nicht entscheidbar, endet die Prüfung mit Exit 2. Eine nicht leere Änderung ist ROT; ob sie im PR begründet ist
//      und A1a danach gestellt wurde, entscheidet ein Mensch (nicht automatisierbar).
//  A14 PDF und Form (U2b-9): Der Formtext steht im PDF als Bild (gelesen 40-export-pdf.js «objektAlsBild»; gemessen: pdftotext findet ihn nicht),
//      ein Textauszug «wie test-export.js» geht also nur für den Kasten. Für die Form wird die PDF-Seite mit pdf.js gezeichnet und der Bereich
//      der Form (x, y, b, h des Rahmens) als Fingerabdruck verglichen: Er muss sich nach der Inline-Änderung gegenüber dem Stand davor verändern.
//      Kontrolle (sonst Exit 2): schon ein über das Modell gesetzter Formtext verändert diesen Bereich. Die Buchstaben selbst werden nicht gelesen
//      (keine Texterkennung vorhanden); dass der Text stimmt, belegt U2b-7 über rahmen.text.
//  A15 Lösung (U2b-6): Art «Kernfrage» (kq), weil nur Arten mit teile.loesung = true eine Lösung zeigen (59-kasten-daten.js, «Merken» hat loesung:false,
//      gelesen). Die SPEC nennt für dieses Kriterium keine Art.
//  A16 Seitenfehler «A network error occurred.» (fehlgeschlagene Schrift-Anfrage) zählen nicht, solange die Schriften-Ordner-Anfragen 404 liefern
//      (gemessen im heutigen Testbaum: ziel/neu/schriften fehlt, dann meldet der Browser beim Einfügen einer Form und beim PDF-Export dieses Ereignis).
//
// NICHT AUTOMATISIERT (manuell):
//  M1  Echtes Dossier des Auftraggebers: Kasten mehrzeilig mit Fett und Kursiv inline bearbeiten, speichern, wieder öffnen, nach Word und PowerPoint exportieren.
//  M2  Auswahl und Rückgängig im Zusammenspiel: im Kasten schreiben, dann in den Absatz davor/danach klicken und ⌘Z/⇧⌘Z mehrfach; Schreibmarke und Auswahl bleiben stimmig?
//  M3  Tab als Weg zum Verlassen (SPEC: «Klick daneben, Tab»), Doppelklick auf den Titel eines Kastens, mehrzeiliger Text mit Enter.
//  M4  Autosave: während des Schreibens im Feld darf nichts gespeichert werden, was später nicht in einem Rückgängig-Schritt steht (Beobachtung am Verlauf-Panel).
//  M5  Word- und PowerPoint-Export des inline geänderten Kastens und der Form (SPEC Ziel 5 nennt alle drei Exporte; automatisiert ist nur PDF).
//  M6  Mac (Safari/WebKit der App): contenteditable in einem festen Block verhält sich dort anders als in Chromium; Playwright prüft hier nur Chromium.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');
const ZIEL = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(ZIEL, '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));
let ZIELBAU = null;
const BAND_GRUNDWERT = 52;       // A12: gemessen am heutigen Stand (main 6cde001), Dokument frisch angelegt, Reiter wie nach dem Anlegen
const STABIL = 150;              // Ruhezeit nach dem Doppelklick, damit ein später nachgezogener Fokus (Editor, Auswahl) das Ergebnis nicht verfälscht (ms)
const WARTE_KURZ = 1500;         // Frist für «es darf nichts passieren» und für Zustände, die nur in der Zukunft eintreten (ms)
const T0 = Date.now();
let RUECK = 'ControlOrMeta+z';   // A5; setzt sich in tasteKennt() auf process.platform zurück, wenn die Playwright-Version ControlOrMeta nicht kennt

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}
function GREP_ORT() {
  if (ZIELBAU) { const r = path.resolve(path.dirname(ZIELBAU), '..', '..'); if (fs.existsSync(path.join(r, 'ziel', 'src'))) return r; }
  return REPO;
}

/* ---------- Ziel: URL, Datei oder gebautes neu/index.html (wie pruef-s1.js) ---------- */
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
  ZIELBAU = path.join(wurzel, name);
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* ---------- Seite öffnen: eigener Kontext mit neuem Dokument je Kriterium ---------- */
const BEKANNT_404 = /Failed to load resource: the server responded with a status of 404/;   // Schriften, Run-Book «nur zwei 404 für Schriften»
const sammel = { js: [], konsole: [], anfragen: [] };
async function oeffne(browser, url, titel) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url };
  page.on('pageerror', e => sammel.js.push(String(e.stack || e.message).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') sammel.konsole.push(m.text().slice(0, 250)); });
  page.on('response', r => { if (r.status() >= 400) sammel.anfragen.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => sammel.anfragen.push('FAIL ' + r.url()));
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 50 });
  /* wartet auf eine Bedingung, ohne bei Zeitablauf zu werfen: true = eingetreten */
  t.bis = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || WARTE_KURZ, polling: 30 }).then(() => true, () => false);
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);
  await H.neuesDokumentUeberOberflaeche(t, titel);
  return t;
}

/* ---------- Hilfen in der Seite ---------- */
const AUSGANG = 'Ausgangstext';
/* Fügt einen Kasten ein und setzt Text (und Lösung); gibt die Block-Id zurück. */
async function kastenAnlegen(t, opt) {
  opt = opt || {};
  const id = await t.lw(o => {
    LW.fuehreAus('kasten.einfuegen', o.art || 'merken');
    var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.typ === 'kasten') r = b.id; })));
    if (!r) return null;
    LW.aendern('Probe: Kasten füllen', d => { d.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === r) { b.text = o.text; if (o.loesung) b.loesung = o.loesung; } }))); });
    return r;
  }, { art: opt.art, text: opt.text == null ? AUSGANG : opt.text, loesung: opt.loesung });
  if (!id) throw new Error('Lage nicht hergestellt: kasten.einfuegen legte keinen Kasten an.');
  await t.warte(i => { var e = document.querySelector('#lw-seiten [data-block="' + i + '"] .lw-kasten-text'); return !!e && e.textContent.length > 0; }, id);
  return id;
}
async function formAnlegen(t, form, text) {
  const id = await t.lw(o => {
    var vorher = {}; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(r => { vorher[r.id] = 1; }));
    LW.fuehreAus('form.einfuegen', o.form);
    var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => { if (x.typ === 'form' && !vorher[x.id]) r = x.id; }));
    if (r && o.text != null) LW.aendern('Probe: Form füllen', d => { d.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === r) x.text = o.text; })); });
    return r;
  }, { form, text });
  if (!id) throw new Error('Lage nicht hergestellt: form.einfuegen (' + form + ') legte keine Form an.');
  await t.warte(i => !!document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] .lw-form'), id);
  return id;
}
const kastenModell = (t, id) => t.lw(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = JSON.parse(JSON.stringify(b)); }))); return r; }, id);
const formModell = (t, id) => t.lw(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === i) r = JSON.parse(JSON.stringify(x)); })); return r; }, id);
const schritte = t => t.lw(() => LW.verlaufStand().rueck);
const dialoge = t => t.lw(() => [...document.querySelectorAll('[role=dialog]')].filter(d => { var q = d.getBoundingClientRect(); return q.width > 0 && q.height > 0; }).map(d => (d.innerText || '').replace(/\s+/g, ' ').slice(0, 40)));

/* Zustand des Textfelds im Kasten (A1, A2) */
const KASTEN_FELD = function (id) {
  var b = document.querySelector('#lw-seiten [data-block="' + id + '"]');
  var felder = b ? Array.prototype.slice.call(b.querySelectorAll('[contenteditable="true"]')) : [];
  var f = felder.filter(function (x) { return x.textContent.indexOf('Ausgangstext') >= 0 || x.textContent.indexOf('XYZ') >= 0 || x.className.indexOf('text') >= 0; })[0] || felder[0] || null;
  var a = document.activeElement;
  return { da: !!f, anzahl: felder.length, klasse: f ? f.className : '', text: f ? f.textContent : null, html: f ? f.innerHTML : null,
    fokus: !!(f && a && (a === f || f.contains(a))),
    loesungBeschreibbar: !!(b && (b.querySelector('.lw-kasten-loesung [contenteditable="true"], .lw-kasten-loesung[contenteditable="true"]') || felder.some(function (x) { return x.contains(b.querySelector('.lw-kasten-loesung')) || (b.querySelector('.lw-kasten-loesung') && b.querySelector('.lw-kasten-loesung').contains(x)) || x.textContent.indexOf('GEHEIM') >= 0; }))) };
};
const kastenFeld = (t, id) => t.lw(KASTEN_FELD, id);
/* Mitte eines Elements in Bildschirmkoordinaten */
async function mitte(t, sel) {
  const b = await t.page.locator(sel).first().boundingBox();
  if (!b) throw new Error('Lage nicht hergestellt: Element nicht sichtbar: ' + sel);
  return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
}
/* Doppelklick mit der Maus auf den Text (oder Titel) des Kastens; wartet, bis ein Dialog oder ein fokussiertes Feld da ist (oder die Frist abläuft) */
async function kastenDoppelklick(t, id, teil) {
  const sel = '#lw-seiten [data-block="' + id + '"] ' + (teil === 'titel' ? '.lw-kasten-name' : '.lw-kasten-text');
  const p = await mitte(t, sel);
  await t.page.mouse.dblclick(p.x, p.y);
  await t.bis(new Function('id', 'return (' + KASTEN_FELD.toString() + ')(id).fokus || [...document.querySelectorAll("[role=dialog]")].some(function (d) { return d.getBoundingClientRect().width > 0; });'), id);
  await t.page.waitForTimeout(STABIL);
  return kastenFeld(t, id);
}
/* Schreibmarke ans Ende des Felds und Text tippen */
const ANS_ENDE = function () {   // Schreibmarke ans Ende des fokussierten beschreibbaren Elements (ohne Tastatur: Ctrl+Ende gehört im Editor dem Editor, gemessen am Prototyp)
  var a = document.activeElement, h = a && a.closest ? a.closest('[contenteditable="true"]') : null; if (!h) return false;
  var sel = window.getSelection(); sel.selectAllChildren(h); sel.collapseToEnd(); return true;
};
async function tippeImFeld(t, text) { await t.lw(ANS_ENDE); await t.page.keyboard.type(text); }
/* Klick «daneben»: in den leeren Absatz hinter dem Kasten, sonst in den ersten Absatz der Seite (A4) */
async function klickDaneben(t) {
  const p = await t.lw(() => {
    var kandidaten = [...document.querySelectorAll('#lw-seiten .lw-seite [data-block]')].filter(e => !e.classList.contains('lw-fest') && e.getBoundingClientRect().height > 0);
    var e = kandidaten[kandidaten.length - 1]; if (!e) return null;
    var q = e.getBoundingClientRect(); return { x: Math.round(q.left + 20), y: Math.round(q.top + q.height / 2) };
  });
  if (!p) throw new Error('Lage nicht hergestellt: kein Absatz zum Daneben-Klicken gefunden.');
  await t.page.mouse.click(p.x, p.y);
}
async function schliesseDialoge(t) {
  for (let i = 0; i < 3 && (await dialoge(t)).length; i++) { await t.page.keyboard.press('Escape'); await t.bis(() => ![...document.querySelectorAll('[role=dialog]')].some(d => d.getBoundingClientRect().width > 0), null, 800); }
}
/* Inline-Änderung eines Kastens vollständig durchführen: Doppelklick, tippen, daneben klicken. Rückgabe: Zustände */
async function kastenInline(t, id, text) {
  const vor = await schritte(t);
  const feld = await kastenDoppelklick(t, id);
  const r = { vor, feld, getippt: false };
  if (feld.da && feld.fokus) {
    await tippeImFeld(t, text); r.getippt = true;
    r.loesungWaehrendOffen = (await kastenFeld(t, id)).loesungBeschreibbar;   // U2b-6: bei offenem Inline-Feld
    await klickDaneben(t);
    await t.bis(i => !document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]'), id);
    await t.bis(i => LW.verlaufStand().rueck > i, vor);
  }
  r.nach = await schritte(t);
  return r;
}

/* ---------- PDF-Textauszug (wie test-export.js) ---------- */
async function pdfText(t) {
  const pdf = await H.download(t, 'export.pdf');
  const p = await t.lw(async b => {
    var u8 = Uint8Array.from(atob(b), c => c.charCodeAt(0));
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var kopf = String.fromCharCode.apply(null, u8.subarray(0, 5)); var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return { kopf, text: txt.join('\n') };
  }, pdf.bytes.toString('base64'));
  if (p.kopf !== '%PDF-') throw new Error('Kontrolle misslungen: der Export liefert kein PDF (Kopf «' + p.kopf + '»).');
  return p.text.replace(/\s+/g, ' ');
}

/* ================= U2b-1 ================= */
async function u1(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-1');
  try {
    const id = await kastenAnlegen(t);
    const f = await kastenDoppelklick(t, id);
    const dlg = await dialoge(t);
    const ok = dlg.length === 0 && f.da && f.fokus;
    await schliesseDialoge(t);
    return { ok, text: 'Dialoge sichtbar ' + dlg.length + (dlg.length ? ' («' + dlg[0] + '»)' : '') + '; beschreibbares Feld im Kasten ' + (f.da ? 'ja (Klasse «' + f.klasse + '»)' : 'NEIN') + ', Fokus darin ' + (f.fokus ? 'ja' : 'NEIN') };
  } finally { await t.ctx.close(); }
}
/* Zusatz zu U2b-1: Doppelklick auf den Titel (SPEC Ziel 2: «Titel oder Text»); nur als Messwert */
async function zusatzTitel(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-1 Titel');
  try {
    const id = await kastenAnlegen(t);
    const f = await kastenDoppelklick(t, id, 'titel');
    const dlg = await dialoge(t);
    await schliesseDialoge(t);
    return 'Zusatz Doppelklick auf den Titel: Dialoge ' + dlg.length + ', beschreibbares Feld ' + (f.da ? 'ja' : 'nein') + ', Fokus ' + (f.fokus ? 'ja' : 'nein');
  } finally { await t.ctx.close(); }
}

/* ================= U2b-2 ================= */
async function u2(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-2');
  try {
    const id = await kastenAnlegen(t);
    const r = await kastenInline(t, id, ' XYZ');
    if (!r.getippt) { const nd = (await dialoge(t)).length; await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich: Feld ' + (r.feld.da ? 'da' : 'fehlt') + ', Fokus ' + (r.feld.fokus ? 'ja' : 'nein') + ' (sichtbare Dialoge: ' + nd + '); nichts getippt' }; }
    const m = await kastenModell(t, id);
    const imModell = !!m && /XYZ/.test(m.text || '');
    const neu = r.nach - r.vor;
    await t.page.keyboard.press(RUECK);
    const weg = await t.bis(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = b; }))); return !!r && !/XYZ/.test(r.text || ''); }, id, 3000);
    const m2 = await kastenModell(t, id);
    return { ok: imModell && neu === 1 && weg, text: 'XYZ im Modell ' + (imModell ? 'ja' : 'NEIN') + ' (text «' + String(m && m.text).slice(0, 40) + '»); neue Rückgängig-Schritte ' + neu + ' (verlangt 1); nach 1 × Ctrl+Z ' + (weg ? 'XYZ entfernt (text «' + String(m2 && m2.text).slice(0, 40) + '»)' : 'XYZ NOCH DA') };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-3 ================= */
async function u3(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-3');
  try {
    const id = await kastenAnlegen(t);
    const vor = await schritte(t), m0 = await kastenModell(t, id);
    const feld = await kastenDoppelklick(t, id);
    if (!(feld.da && feld.fokus)) { const nd = (await dialoge(t)).length; await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich (Feld ' + (feld.da ? 'da' : 'fehlt') + ', Fokus ' + (feld.fokus ? 'ja' : 'nein') + ', sichtbare Dialoge ' + nd + '); Esc mitten im Schreiben nicht prüfbar' }; }
    await tippeImFeld(t, ' ABC');
    const mitten = await kastenFeld(t, id);
    await t.page.keyboard.press('Escape');
    await t.bis(i => !document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]'), id);
    const nach = await kastenFeld(t, id), m1 = await kastenModell(t, id), n = await schritte(t);
    const domText = await t.lw(i => (document.querySelector('#lw-seiten [data-block="' + i + '"] .lw-kasten-text') || {}).textContent, id);
    const getippt = /ABC/.test(mitten.text || '');
    const ok = getippt && m1.text === m0.text && n === vor && !/ABC/.test(domText || '') && !nach.da;
    return { ok, text: 'getippter Text im Feld sichtbar ' + (getippt ? 'ja' : 'NEIN') + '; nach Esc: Modelltext ' + (m1.text === m0.text ? 'unverändert' : 'GEÄNDERT «' + m1.text + '»') + ', neue Schritte ' + (n - vor) + ' (verlangt 0), «ABC» im DOM ' + (/ABC/.test(domText || '') ? 'NOCH DA' : 'weg') + ', Feld noch beschreibbar ' + (nach.da ? 'JA' : 'nein') + ', Dialoge ' + (await dialoge(t)).length };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-4 ================= */
async function u4(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-4');
  try {
    const id = await kastenAnlegen(t);
    const feld = await kastenDoppelklick(t, id);
    if (!(feld.da && feld.fokus)) { const nd = (await dialoge(t)).length; await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich (Feld ' + (feld.da ? 'da' : 'fehlt') + ', Fokus ' + (feld.fokus ? 'ja' : 'nein') + ', sichtbare Dialoge ' + nd + '); Einfügen nicht prüfbar' }; }
    await t.lw(ANS_ENDE);
    const verhindert = await t.lw(i => {
      var b = document.querySelector('#lw-seiten [data-block="' + i + '"]'), f = b.querySelector('[contenteditable="true"]');
      var html = '<b style="color:red;font-size:30px">FETT</b> <font color="red" face="Arial">FONT</font>', dt = new DataTransfer();
      dt.setData('text/html', html); dt.setData('text/plain', 'FETT FONT');
      var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      f.dispatchEvent(ev);
      if (!ev.defaultPrevented) document.execCommand('insertHTML', false, html);   // A7: Browser-Standard nachgebildet
      return ev.defaultPrevented;
    }, id);
    await klickDaneben(t);
    await t.bis(i => !document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]'), id);
    const e = await t.lw(i => {
      var el = document.querySelector('#lw-seiten [data-block="' + i + '"] .lw-kasten-text'), html = el ? el.innerHTML : '', r = null;
      LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = b.text || ''; })));
      var tags = {}; var h = document.createElement('div'); h.innerHTML = html + r; [].forEach.call(h.querySelectorAll('*'), n => { tags[n.localName] = 1; });
      return { html, modell: r, tags: Object.keys(tags), style: /style\s*=/i.test(html) || /style\s*=/i.test(r), font: /<font\b/i.test(html) || /<font\b/i.test(r), fett: /<b\b/i.test(html + r), text: /FETT/.test(el ? el.textContent : '') && /FETT/.test(r) };
    }, id);
    const fremd = e.tags.filter(x => !/^(b|i|u|br)$/.test(x));
    const ok = e.text && !e.style && !e.font && fremd.length === 0 && e.fett;   // SPEC: «bleibt nur <b>»: <b> muss erhalten bleiben
    return { ok, text: 'Einfügen-Ereignis ' + (verhindert ? 'von der Umsetzung behandelt' : 'Browser-Standard nachgebildet') + '; Text «FETT» im Feld und Modell ' + (e.text ? 'ja' : 'NEIN') + '; style ' + (e.style ? 'JA' : 'nein') + ', font ' + (e.font ? 'JA' : 'nein') + ', andere Elemente [' + fremd.join(',') + '], <b> bleibt ' + (e.fett ? 'ja' : 'NEIN (reiner Text; SPEC verlangt <b>)') + '; Feld nach dem Verlassen «' + e.html.slice(0, 80) + '»' };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-5 ================= */
async function u5(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-5');
  try {
    const id = await kastenAnlegen(t);
    const kopf = '#lw-seiten [data-block="' + id + '"] .lw-kasten-kopf';
    // Weg 1: Klick wählt den Kasten, Rechtsklick öffnet das Kontextmenü
    const p = await mitte(t, kopf);
    await t.page.mouse.click(p.x, p.y);
    const gewaehlt = await t.bis(i => LW.editor.festGewaehlt() === i, id, 3000);
    await t.page.mouse.click(p.x, p.y, { button: 'right' });
    const eintrag = t.page.locator('[role=menuitem], .lw-menue button, .lw-menue [role=button], #lw-menues button').filter({ hasText: /bearbeiten/i }).filter({ visible: true }).first();
    let menu = '';
    try { await eintrag.waitFor({ state: 'visible', timeout: 4000 }); menu = ((await eintrag.innerText()) || '').replace(/\s+/g, ' ').trim(); } catch (e) { menu = ''; }
    let dialog1 = false;
    if (menu) { await eintrag.click(); dialog1 = await t.bis(() => !!document.querySelector('.lw-dialog--kasten') && document.querySelector('.lw-dialog--kasten').getBoundingClientRect().width > 0, null, 4000); }
    const titel1 = dialog1 ? await t.lw(() => (document.querySelector('.lw-dialog--kasten').innerText || '').replace(/\s+/g, ' ').slice(0, 30)) : '';
    // Dialog schliessen (Abbrechen) und Kasten wieder gewählt abwarten
    if (dialog1) { await t.page.locator('.lw-dialog--kasten').getByRole('button', { name: /Abbrechen/ }).click(); await t.bis(() => !document.querySelector('.lw-dialog--kasten'), null, 3000); }
    // Weg 2: Enter auf dem gewählten Kasten
    const wieder = await t.bis(i => LW.editor.festGewaehlt() === i, id, 3000);
    await t.page.keyboard.press('Enter');
    const dialog2 = await t.bis(() => !!document.querySelector('.lw-dialog--kasten') && document.querySelector('.lw-dialog--kasten').getBoundingClientRect().width > 0, null, 4000);
    await schliesseDialoge(t);
    return { ok: gewaehlt && !!menu && dialog1 && wieder && dialog2, text: 'Kasten gewählt ' + (gewaehlt ? 'ja' : 'NEIN') + '; Menüeintrag «' + (menu || 'FEHLT') + '» öffnet Dialog «' + titel1 + '» ' + (dialog1 ? 'ja' : 'NEIN') + '; Kasten danach wieder gewählt ' + (wieder ? 'ja' : 'NEIN') + ', Enter öffnet den Dialog ' + (dialog2 ? 'ja' : 'NEIN') };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-6 ================= */
const SEITENTEXT = () => (document.getElementById('lw-seiten') || {}).innerText || '';
async function u6(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-6');
  let loesungDbl = false;
  try {
    const id = await kastenAnlegen(t, { art: 'kq', loesung: 'GEHEIM' });
    // Kontrolle: in der Lehrfassung steht die Lösung auf der Seite (sonst wäre die Prüfung wertlos)
    const lehr = await t.lw(SEITENTEXT);
    if (!/GEHEIM/.test(lehr)) throw new Error('Kontrolle misslungen: in der Lehrfassung (Modus Bearbeiten) steht «GEHEIM» nicht auf der Seite.');
    const sicht = async () => { await t.lw(() => LW.setzeModus('lernende')); await t.warte(() => LW.zustand.modus === 'lernende' && document.querySelector('#lw-seiten .lw-seite')); const s = await t.lw(SEITENTEXT); await t.lw(() => LW.setzeModus('bearbeiten')); await t.warte(() => LW.zustand.modus === 'bearbeiten' && document.querySelector('#lw-seiten .lw-seite')); return s; };
    const vorher = await sicht();
    // Doppelklick auf den Lösungsteil (Lehrfassung): die Lösung darf nie auf der Seite beschreibbar werden (SPEC Ziel 3)
    let dblLoesung = 'Lösungsteil nicht sichtbar';
    const lsel = '#lw-seiten [data-block="' + id + '"] .lw-kasten-loesung-text';
    if (await t.page.locator(lsel).first().isVisible().catch(() => false)) {
      const lp = await mitte(t, lsel);
      await t.page.mouse.dblclick(lp.x, lp.y);
      await t.page.waitForTimeout(STABIL + 250);
      const fl = await kastenFeld(t, id);
      dblLoesung = fl.loesungBeschreibbar ? 'BESCHREIBBAR' : 'nicht beschreibbar';
      loesungDbl = fl.loesungBeschreibbar;
      await schliesseDialoge(t);
      await t.page.keyboard.press('Escape');
      await t.bis(i => !document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]'), id, 1500);
    }
    // Inline-Änderung im Modus «Bearbeiten»
    const r = await kastenInline(t, id, ' XYZ');
    const m = await kastenModell(t, id);
    const loesungFeld = !!r.loesungWaehrendOffen || loesungDbl;   // bei offenem Feld oder nach Doppelklick auf den Lösungsteil
    if (!r.getippt || !/XYZ/.test((m && m.text) || '')) { await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich (Feld ' + (r.feld.da ? 'da' : 'fehlt') + ', Fokus ' + (r.feld.fokus ? 'ja' : 'nein') + '); Teil «nach der Inline-Änderung» nicht prüfbar. Vor der Änderung: «GEHEIM» in der Seitenansicht Lernende ' + (/GEHEIM/.test(vorher) ? 'SICHTBAR' : 'nicht sichtbar') }; }
    const nachher = await sicht();
    const behalten = m.loesung === 'GEHEIM';
    // PDF der Lernendenfassung
    await t.lw(() => LW.setzeModus('lernende')); await t.warte(() => LW.zustand.modus === 'lernende');
    const pdf = await pdfText(t);
    await t.lw(() => LW.setzeModus('bearbeiten'));
    if (!/XYZ/.test(pdf)) throw new Error('Kontrolle misslungen: der Textauszug des PDF der Lernendenfassung enthält den Kastentext «XYZ» nicht (' + pdf.slice(0, 120) + ').');
    const ok = !/GEHEIM/.test(vorher) && !/GEHEIM/.test(nachher) && !/GEHEIM/.test(pdf) && behalten && !loesungFeld;
    return { ok, text: 'Seitenansicht Lernende: «GEHEIM» vorher ' + (/GEHEIM/.test(vorher) ? 'SICHTBAR' : 'nein') + ', nachher ' + (/GEHEIM/.test(nachher) ? 'SICHTBAR' : 'nein') + '; PDF Lernende enthält «GEHEIM» ' + (/GEHEIM/.test(pdf) ? 'JA' : 'nein') + ' (Kontrolle: «XYZ» im PDF ja); Lösung im Modell erhalten ' + (behalten ? 'ja' : 'NEIN') + '; Lösung auf der Seite beschreibbar ' + (loesungFeld ? 'JA' : 'nein') + ' (bei offenem Inline-Feld ' + (r.loesungWaehrendOffen ? 'JA' : 'nein') + '; Doppelklick auf den Lösungsteil: ' + dblLoesung + ')' };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-7 ================= */
async function formInline(t, id, text) {
  const vor = await schritte(t);
  const sel = '#lw-seiten .lw-rahmen[data-rahmen="' + id + '"] .lw-form';
  const p = await mitte(t, sel);
  await t.page.mouse.dblclick(p.x, p.y);
  const FELD = i => { var r = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"]'), f = r ? r.querySelector('[contenteditable="true"], textarea, input[type=text]') : null, a = document.activeElement; return { da: !!f, fokus: !!(f && a && (a === f || f.contains(a))) }; };
  await t.bis(new Function('i', 'var F = ' + FELD.toString() + '; return F(i).fokus || [...document.querySelectorAll("[role=dialog]")].some(function (d) { return d.getBoundingClientRect().width > 0; });'), id);
  await t.page.waitForTimeout(STABIL);
  const feld = await t.lw(FELD, id);
  const r = { vor, feld, getippt: false };
  if (feld.da && feld.fokus) {
    await tippeImFeld(t, text); r.getippt = true;
    await klickDaneben(t);
    await t.bis(i => !document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] [contenteditable="true"]'), id);
    await t.bis(i => LW.verlaufStand().rueck > i, vor);
  }
  r.nach = await schritte(t);
  return r;
}
async function u7(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-7');
  try {
    const id = await formAnlegen(t, 'rechteck');
    const r = await formInline(t, id, 'Hallo');
    if (!r.getippt) { const d = await dialoge(t); await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich: Feld in der Form ' + (r.feld.da ? 'da' : 'fehlt') + ', Fokus ' + (r.feld.fokus ? 'ja' : 'nein') + ', Dialoge ' + d.length + (d.length ? ' («' + d[0] + '»)' : '') }; }
    const m = await formModell(t, id), neu = r.nach - r.vor;
    return { ok: !!m && m.text === 'Hallo' && neu === 1, text: 'rahmen.text «' + String(m && m.text) + '» (verlangt «Hallo»); neue Rückgängig-Schritte ' + neu + ' (verlangt 1)' };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-8 ================= */
async function u8(browser, z) {
  // Teil a: Linie mit Pfeilspitze (pfeil-linie, keine Textfläche) behält den Dialog
  const t = await oeffne(browser, z.url, 'U2b-8a');
  let a;
  try {
    const id = await formAnlegen(t, 'pfeil-linie');
    const p = await mitte(t, '#lw-seiten .lw-rahmen[data-rahmen="' + id + '"] .lw-form');
    await t.page.mouse.dblclick(p.x, p.y);
    const da = await t.bis(() => [...document.querySelectorAll('[role=dialog]')].some(d => d.getBoundingClientRect().width > 0 && /Form bearbeiten/.test(d.innerText)), null, 4000);
    const dlg = await dialoge(t);
    const inline = await t.lw(i => !!document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] [contenteditable="true"]'), id);
    await schliesseDialoge(t);
    a = { ok: da && !inline, text: 'a) Linie mit Pfeil: Dialog «Form bearbeiten» ' + (da ? 'offen' : 'NICHT offen') + ' (sichtbare Dialoge: [' + dlg.join(' | ') + ']), beschreibbares Inline-Feld ' + (inline ? 'JA' : 'nein') };
  } finally { await t.ctx.close(); }
  // Teil b: gefüllter Blockpfeil (pfeil-rechts, hat eine Textfläche) wird direkt beschreibbar, ohne Dialog (Entscheid des Auftraggebers 9.12.2026)
  const t2 = await oeffne(browser, z.url, 'U2b-8b');
  try {
    const id = await formAnlegen(t2, 'pfeil-rechts');
    const sel = '#lw-seiten .lw-rahmen[data-rahmen="' + id + '"] .lw-form';
    const p = await mitte(t2, sel);
    await t2.page.mouse.dblclick(p.x, p.y);
    const FELD = i => { var r = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"]'), f = r ? r.querySelector('[contenteditable="true"], textarea, input[type=text]') : null, ak = document.activeElement; return { da: !!f, fokus: !!(f && ak && (ak === f || f.contains(ak))) }; };
    await t2.bis(new Function('i', 'var F = ' + FELD.toString() + '; return F(i).fokus || [...document.querySelectorAll("[role=dialog]")].some(function (d) { return d.getBoundingClientRect().width > 0; });'), id);
    await t2.page.waitForTimeout(STABIL);
    const f = await t2.lw(FELD, id), dlg = await dialoge(t2);
    await schliesseDialoge(t2);
    const b = { ok: f.da && f.fokus && dlg.length === 0, text: 'b) Blockpfeil: beschreibbares Feld ' + (f.da ? 'ja' : 'NEIN') + ', Fokus darin ' + (f.fokus ? 'ja' : 'NEIN') + ', sichtbare Dialoge ' + dlg.length + (dlg.length ? ' («' + dlg[0] + '»)' : '') };
    return { ok: a.ok && b.ok, text: a.text + '; ' + b.text };
  } finally { await t2.ctx.close(); }
}

/* ================= U2b-9 ================= */
/* Der Text einer Form steht im PDF nicht als Text, sondern als Bild (40-export-pdf.js: objektAlsBild, LW.objekte.alsPng, gelesen; gemessen: pdftotext
   findet den Formtext nicht). Ein Textauszug wie bei test-export.js geht darum nur für den Kasten. Für die Form wird die Seite des PDF mit pdf.js gezeichnet
   und der Bereich der Form als Fingerabdruck verglichen (A14). */
async function pdfBereich(t, rahmenId) {
  const pdf = await H.download(t, 'export.pdf');
  const p = await t.lw(async o => {
    var u8 = Uint8Array.from(atob(o.b), c => c.charCodeAt(0));
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var kopf = String.fromCharCode.apply(null, u8.subarray(0, 5)); var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    var seite = await doc.getPage(1), vp0 = seite.getViewport({ scale: 1 }), d = LW.zustand.doc, mm = vp0.width / d.format.b, sc = 3;
    var vp = seite.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await seite.render({ canvasContext: ctx, viewport: vp }).promise;
    var r = null; d.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === o.id) r = x; }));
    var k = mm * sc, x0 = Math.max(0, Math.floor(r.x * k)), y0 = Math.max(0, Math.floor(r.y * k)), w = Math.min(c.width - x0, Math.ceil(r.b * k)), h = Math.min(c.height - y0, Math.ceil(r.h * k));
    var px = ctx.getImageData(x0, y0, w, h).data, hash = 2166136261 >>> 0, hell = 0;
    for (var i2 = 0; i2 < px.length; i2 += 4) { hash = Math.imul(hash ^ px[i2], 16777619) >>> 0; hash = Math.imul(hash ^ px[i2 + 1], 16777619) >>> 0; hash = Math.imul(hash ^ px[i2 + 2], 16777619) >>> 0; if (px[i2] > 200 && px[i2 + 1] > 200 && px[i2 + 2] > 200) hell++; }
    return { kopf, text: txt.join('\n'), hash: hash, hell: hell, flaeche: w * h, hatXY: typeof r.x === 'number' && typeof r.y === 'number' };
  }, { b: pdf.bytes.toString('base64'), id: rahmenId });
  if (p.kopf !== '%PDF-') throw new Error('Kontrolle misslungen: der Export liefert kein PDF (Kopf «' + p.kopf + '»).');
  if (!p.hatXY || p.flaeche < 100) throw new Error('Lage nicht hergestellt: die Form hat keine Seitenlage (x, y) oder der Bereich im PDF ist leer.');
  p.text = p.text.replace(/\s+/g, ' ');
  return p;
}
async function u9(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-9');
  try {
    const kid = await kastenAnlegen(t, { text: 'KONTROLLKASTEN' });
    const fid = await formAnlegen(t, 'rechteck');
    const leer = await pdfBereich(t, fid);
    if (!/KONTROLLKASTEN/.test(leer.text)) throw new Error('Kontrolle misslungen: der Textauszug des PDF enthält den über das Modell gesetzten Kastentext nicht: ' + leer.text.slice(0, 120));
    // Kontrolle: ein über das Modell (Weg des Dialogs) gesetzter Formtext verändert den Bereich der Form im PDF; sonst taugt der Vergleich nicht (Exit 2)
    await t.lw(i => LW.aendern('Probe: Formtext', d => { d.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === i) x.text = 'KONTROLLFORM'; })); }), fid);
    await t.warte(i => { var e = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] .lw-form-text'); return !!e && /KONTROLLFORM/.test(e.textContent); }, fid);
    const kontrolle = await pdfBereich(t, fid);
    if (kontrolle.hash === leer.hash) throw new Error('Kontrolle misslungen: ein über das Modell gesetzter Formtext verändert den Bereich der Form im PDF nicht.');
    const rk = await kastenInline(t, kid, ' KASTENNEU');
    const rf = await formInline(t, fid, ' FORMNEU');
    const mk = await kastenModell(t, kid), mf = await formModell(t, fid);
    const imModell = /KASTENNEU/.test((mk && mk.text) || '') && /FORMNEU/.test((mf && mf.text) || '');
    if (!rk.getippt || !rf.getippt || !imModell) { const nd = (await dialoge(t)).length; await schliesseDialoge(t); return { ok: false, text: 'Inline-Schreiben nicht möglich (Kasten: Feld ' + (rk.feld.da ? 'da' : 'fehlt') + ', Form: Feld ' + (rf.feld.da ? 'da' : 'fehlt') + ', sichtbare Dialoge ' + nd + '); PDF mit beiden neuen Texten nicht prüfbar. Kontrolle über das Modell: Kastentext im PDF ja, Formtext verändert den Bereich im PDF ja' }; }
    const pdf = await pdfBereich(t, fid);
    const k = /KASTENNEU/.test(pdf.text), f = pdf.hash !== kontrolle.hash && pdf.hash !== leer.hash;
    return { ok: k && f, text: 'PDF-Textauszug enthält «KASTENNEU» ' + (k ? 'ja' : 'NEIN') + '; Bereich der Form im PDF gegenüber dem Stand «KONTROLLFORM» ' + (pdf.hash !== kontrolle.hash ? 'verändert (neuer Text gezeichnet)' : 'UNVERÄNDERT') + ' [Formtext steht im PDF als Bild, nicht als Text: Zeichen selbst nicht gelesen]' };
  } finally { await t.ctx.close(); }
}

/* ================= U2b-10 ================= */
function editorDiff() {
  const fehler = [];
  for (const wurzel of [GREP_ORT(), REPO].filter((w, i, l) => l.indexOf(w) === i)) {
    for (const ref of ['origin/main', 'main']) {
      try {
        const mb = execFileSync('git', ['merge-base', ref, 'HEAD'], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
        const aus = execFileSync('git', ['diff', '--stat', mb, '--', 'ziel/src/js/10-editor.js'], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
        return { leer: aus === '', stat: aus.split('\n').pop(), ref, wurzel };
      } catch (e) { fehler.push(path.basename(wurzel) + '/' + ref + ': ' + String(e.message).split('\n')[0].slice(0, 60)); }
    }
  }
  throw new Error('git diff an 10-editor.js nicht entscheidbar (' + fehler.join('; ') + ')');
}
async function u10(browser, z) {
  const t = await oeffne(browser, z.url, 'U2b-10');
  try {
    const frisch = await t.lw(() => document.querySelectorAll('#lw-band button').length);
    const id = await kastenAnlegen(t);
    const p = await mitte(t, '#lw-seiten [data-block="' + id + '"] .lw-kasten-kopf');
    await t.page.mouse.click(p.x, p.y);
    await t.bis(i => LW.editor.festGewaehlt() === i, id, 3000);
    const gewaehlt = await t.lw(() => document.querySelectorAll('#lw-band button').length);
    await kastenInline(t, id, ' Band');
    await schliesseDialoge(t);
    const p2 = await mitte(t, '#lw-seiten [data-block="' + id + '"] .lw-kasten-kopf');
    await t.page.mouse.click(p2.x, p2.y);
    await t.bis(i => LW.editor.festGewaehlt() === i, id, 3000);
    const nachher = await t.lw(() => document.querySelectorAll('#lw-band button').length);
    const d = editorDiff();
    const ok = frisch === BAND_GRUNDWERT && gewaehlt === nachher && d.leer;
    return { ok, text: 'Band-Schaltflächen frisch ' + frisch + ' (Grundwert ' + BAND_GRUNDWERT + '), Kasten gewählt vorher ' + gewaehlt + ' / nachher ' + nachher + '; git diff 10-editor.js in ' + path.basename(d.wurzel) + ' gegen Merge-Base mit ' + d.ref + ': ' + (d.leer ? 'leer' : 'NICHT LEER (' + d.stat + '; Begründung im PR und A1a danach: von Hand prüfen)') };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['U2b-1', 'Doppelklick auf Kasten-Text: kein Dialog, Textfeld beschreibbar und fokussiert', u1],
  ['U2b-2', '«XYZ» tippen, daneben klicken: im Modell, 1 Schritt, Rückgängig entfernt es', u2],
  ['U2b-3', 'Esc mitten im Schreiben: Modell unverändert, kein neuer Schritt', u3],
  ['U2b-4', 'Eingefügter fetter, farbiger Text bleibt nur <b> (kein style, kein font)', u4],
  ['U2b-5', 'Rechtsklick «… bearbeiten …» und Enter auf dem gewählten Kasten öffnen den Dialog', u5],
  ['U2b-6', 'Lösung «GEHEIM» bleibt in Lernenden-Ansicht und -PDF unsichtbar, vor und nach Inline-Änderung', u6],
  ['U2b-7', 'Doppelklick auf Rechteck-Form: «Hallo» direkt schreibbar, 1 Schritt', u7],
  ['U2b-8', 'Linie mit Pfeil öffnet den Dialog «Form bearbeiten»; gefüllter Blockpfeil wird direkt beschreibbar', u8],
  ['U2b-9', 'PDF enthält den inline geänderten Kastentext und Formtext', u9],
  ['U2b-10', 'Band-Schaltflächen unverändert; 10-editor.js ohne Änderung', u10]
];
(async () => {
  let z, browser, rot = 0, fehler = 0;
  const ergebnis = [];
  try {
    z = await ziel();
    console.log('Abnahme U2b gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    try { const kp = await browser.newPage(); await kp.keyboard.press('ControlOrMeta+z'); await kp.close(); }   // A5: kennt Playwright die Taste?
    catch (e) { RUECK = (process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'; }
    for (const [nr, name, fn] of KRITERIEN) {
      const s = Date.now();
      try {
        const r = await fn(browser, z);
        ergebnis.push(r.ok);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        fehler++;
        console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 400));
      }
    }
    try { console.log('     ' + await zusatzTitel(browser, z)); } catch (e) { console.log('     Zusatz Doppelklick auf den Titel: nicht messbar (' + String(e && e.message || e).split('\n')[0].slice(0, 120) + ')'); }
    const neue404 = sammel.anfragen.filter(a => !/\/schriften\/.+\.(woff2|ttf)$/.test(a.replace(/^(FAIL|\d+) /, '')));
    const konsole = sammel.konsole.filter(k => !BEKANNT_404.test(k) || neue404.length);
    const schriften404 = sammel.anfragen.length - neue404.length;
    const jsFehler = sammel.js.filter(e => !(schriften404 > 0 && /^A network error occurred\.?\s*$/.test(e.split('\n')[0])));   // A16
    const zOk = !jsFehler.length && !konsole.length && !neue404.length;
    if (!zOk) rot++;
    console.log((zOk ? 'ok   ' : 'ROT  ') + 'Zusatz Keine Seiten-/Konsolenfehler | ' + (sammel.js.length - jsFehler.length) + ' Schrift-Netzfehler ausgenommen (A16), ' + jsFehler.length + ' Seitenfehler, ' + konsole.length + ' Konsolenfehler, ' + neue404.length + ' unbekannte fehlgeschlagene Anfragen'
      + (jsFehler.length ? ' [' + jsFehler[0].split('\n')[0] + ']' : '') + (konsole.length ? ' [' + konsole[0] + ']' : '') + (neue404.length ? ' [' + neue404[0] + ']' : ''));
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + (KRITERIEN.length + 1) + ' Prüfungen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + (KRITERIEN.length + 1) + ' Prüfungen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

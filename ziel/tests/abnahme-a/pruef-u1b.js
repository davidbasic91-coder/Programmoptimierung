// Abnahmeprüfung von A für Paket U1b (docs/SPEC-runde-2.md, Abschnitt «Paket U1b: PDF-Werkstatt, Brücke ins Dokument»): die sieben Ja/Nein-Prüfkriterien
// am gebauten Programm. Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten. Exit 0 = alle grün, 1 = mindestens eines ROT (auch «Lage nicht hergestellt»).
//
// Aufruf:  LW_KEIN_BAU=1 node pruef-u1b.js <pfad>/neu/index.html     (Playwright; falls require('playwright') scheitert: NODE_PATH=/opt/node-tools/node_modules)
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL: prüft das Programm unter dieser Adresse.
//   Die Datei wird über einen eigenen kleinen HTTP-Server ausgeliefert (der Ordner daneben mit lib/ und schriften/).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=U1b-3 (nur dieses Kriterium; mehrere mit Komma).
//   LW_OHNE_ORDNER=1 sperrt lib/ und schriften/ in ALLEN Kriterien (wie hilfen.js). U1b-5 sperrt lib/ immer selbst.
// Nichts wird installiert oder im Repo verändert. Jedes Kriterium läuft in einem eigenen Browser-Kontext (leerer localStorage, leere Bibliothek).
// Auf Zustände wird mit waitForFunction gewartet. Feste Zeitgeber stehen nur bei Nicht-Ereignissen: U1b-6 (600 ms nach der Meldung, damit ein spät angelegtes
// Dokument nicht übersehen wird) und U1b-5 (500 ms nach dem Klick auf das gesperrte «Seite als Bild»).
//
// Die Prüfzeilen (SPEC-Reihenfolge) und wie jede gemessen wird. Alle Zeilen tragen den Fund UX-02:
//  U1b-1  Ein neuer Knopf       PDF «Probe.pdf» (2 Seiten, Seite 1 «Alpha», Seite 2 «Beta») per LW.pdfwerkstatt.oeffne([File]) geöffnet, Reiter «Eigenschaften», Seite 1 gewählt.
//                               Grün = (a) genau ein Knopf mit dem sichtbaren Namen «In ein Dokument übernehmen …» (auch «...» zugelassen) in .lw-pw, und (b) die Zahl
//                               aller button-Elemente in .lw-pw ist BASIS_KNOEPFE + 1. BASIS_KNOEPFE ist der heute (main, ohne den Knopf) in genau dieser Lage gemessene Wert.
//  U1b-2  Text, beide Seiten    Beide Seiten gewählt («Alle wählen» in der Leiste), Knopf, im Dialog «Text», «Übernehmen». Grün = die Bibliothek (LW.ablage.liste) hat
//                               genau 1 Dokument mehr, sein Text (alle Blöcke, ohne Tags) enthält «Alpha» und «Beta», sein Titel ist «Probe» (Dateiname ohne «.pdf»).
//                               Messwert zusätzlich (nicht Kriterium): ob eine Meldung mit Knopf «Öffnen» erscheint (SPEC Ziel 5), ob die Werkstatt offen bleibt.
//  U1b-3  Seite als Bild        Nur Seite 2 gewählt (Klick auf die Seitenkarte), «Seite als Bild», «Übernehmen». Grün = 1 Dokument mehr; es hat genau 1 Rahmen vom Typ
//                               «bild» (auf den Seiten, Master nicht gezählt; Bildblöcke im Textfluss werden nur als Messwert gemeldet); das Medium ist da (LW.medien.hole
//                               liefert bpx/hpx > 0); die Rahmenbreite b (mm) ist höchstens die Seitenbreite des Dokuments (doc.format.b). Alternativtext «Seite 2 von Probe.pdf» wird als
//                               Messwert genannt, nicht gewertet (steht in Ziel 4, nicht im Kriterium).
//  U1b-4  Offenes Dokument      Neues Dokument über die Oberfläche, ein Absatz «Vorher» (über LW.aendern), gespeichert. Danach Werkstatt öffnen, beide Seiten als Text übernehmen.
//                               Grün = neues Dokument entstanden (+1), JSON des offenen Dokuments (ohne «geaendert») vorher/nachher gleich, Zahl der Rückgängig-Schritte
//                               (LW.verlaufStand().rueck) gleich, Dokument-ID und Ansicht «editor» unverändert.
//  U1b-5  Ohne pdf.js           Wie LW_OHNE_ORDNER=1: lib/ wird mit 404 beantwortet UND der Ersatz wird erzwungen (LW.pdfwerkstatt.renderer.erzwingeErsatz(true)), weil pdf.js
//                               im Bau eingebettet sein kann (BUG-17) und das Sperren allein dann nichts ändert. Lage verlangt Dokumentart «ersatz» (sonst «Lage nicht
//                               hergestellt»). Grün = «Seite als Bild» hat aria-disabled="true" (am Element oder dem nächsten Vorfahren mit diesem Attribut) UND einen Grund
//                               (title, aria-description, aria-describedby-Ziel oder Dialogtext mit «pdf.js»/«Seitenzeichner»/«Seitenbild»); «Text» erzeugt ein Dokument
//                               (+1, enthält «Alpha»); 0 pageerror. Der Grund zählt nur am Eintrag (title, aria-description, aria-describedby), in dessen eigener Zeile oder als eigener
//                               Hinweissatz im Dialog (kein Treffer irgendwo im Dialogtext). Zusätzlich: Ein (erzwungener) Klick auf das gesperrte «Seite als Bild» löst nichts aus
//                               (kein Dokument, Dialog bleibt, Zustand des Eintrags gleich; dafür 500 ms feste Wartezeit in der Seite, Gegenstand ist ein Nicht-Ereignis).
//  U1b-6  Seite ohne Text       PDF «Leer.pdf» mit einer leeren Seite. Knopf, «Text», «Übernehmen». Grün = Meldung (Toast) mit «keinen Text» («Auf dieser Seite gibt es keinen
//                               Text …») UND die Zahl der Dokumente bleibt gleich (nach 600 ms nochmals geprüft).
//  U1b-JS Zusatzzeile am Schluss (zählt für den Exit-Code): 0 pageerror über alle Kriterien des Laufs (gesammelt in SEITENFEHLER, mit den ersten drei Texten).
//  U1b-7  Datei bei offenem Fenster  Werkstatt mit «Probe.pdf» offen, dann LW.pdfwerkstatt.oeffne([File «Zwei.pdf»]). Grün = die Liste (LW.pdfwerkstatt.zustand().dateien) hat
//                               danach 2 statt 1 Einträge und «Zwei.pdf» ist darin.
//
// Annahmen zu Namen (SPEC nennt sie nicht alle; nach dem Bau anpassen, falls anders):
//  - Knopf: sichtbarer Text «In ein Dokument übernehmen …» (SPEC Ziel 1), gesucht per getByRole('button', { name: /In ein Dokument übernehmen/ }) innerhalb .lw-pw.
//  - Dialog: role=dialog, enthält einen Knopf «Übernehmen» (SPEC Ziel 2: rechts «Übernehmen», links «Abbrechen»). Der Dialog wird als dasjenige
//    [role=dialog] gesucht, das einen Knopf «Übernehmen» enthält (nicht das Werkstatt-Fenster).
//  - Wahl «Text» und «Seite als Bild»: als radio, button, option, checkbox oder Beschriftung (label/Text) mit genau diesem sichtbaren Text, Suche im Übernehmen-Dialog;
//    «Text» ist laut SPEC die Vorgabe und wird trotzdem angeklickt. Ob das Steuerelement ein Radio oder ein Knopf ist, ist offen.
//  - Sperre von «Seite als Bild»: aria-disabled="true" (SPEC wörtlich); `disabled` am Element wird zusätzlich als gesperrt gelesen, aber im Messwert vermerkt.
//  - Meldungen: Toast im Element #lw-toasts (heute so gebaut, ui.toast). Text «keinen Text» für die leere Seite; Knopf «Öffnen» im Toast.
//  - Neues Dokument: Rahmen mit typ 'bild' in doc.seiten[].rahmen (SPEC Ziel 4: «freies Bild»); Text als Blöcke (doc.stories bzw. rahmen, LW.dossier.jederBlockAlle), Feld html.
//  - Werkstatt: LW.pdfwerkstatt.oeffne([File]) und LW.pdfwerkstatt.zustand() (Z.dateien, Z.dok, Z.auswahl) gibt es heute (gelesen) und werden als Schnittstelle benutzt.
//
// Grenzen (nicht geprüft) und «manuell»:
//  - Die Probe-PDF entsteht in der Seite mit pdf-lib (PDFDocument, Helvetica, drawText), nicht mit LW.pdf.bytes wie die SPEC es vorsieht; LW.pdf.bytes erzeugt aus einem
//    Dokument eine PDF, die Abweichung ändert nichts am Kriterium (die Werkstatt sieht nur Bytes). Die Datei wird über oeffne([File]) übergeben, nicht über den Dateiwähler.
//  - Nicht geprüft: Aussehen des Dialogs (Wörterliste «Abbrechen»/«Übernehmen», Reihenfolge), Absatzgliederung («Leerzeile = neuer Absatz»), A4-Format, kein erzwungener Seitenumbruch,
//    Bildqualität und Bildinhalt, Text auf mehreren Seiten in genau gewünschter Reihenfolge, Grund-Satz von «Seite als Bild» im Wortlaut, Hinweis «einfacher Auszug» im Reiter «Text»,
//    «Abbrechen» im Dialog, Tastaturbedienung, Fokus, dass die Werkstatt nach «Übernehmen» offen bleibt (nur Messwert in U1b-2), «Öffnen» öffnet wirklich das Dokument (nur Messwert Vorhandensein).
//    MANUELL (Mac, einmal vor der Freigabe): echte PDF mit mehreren Seiten und Text aus Word/Pages übernehmen; «Seite als Bild» bei einer Seite mit Grafik ansehen;
//    prüfen, ob die Seitenbilder scharf genug und das Dokument nicht riesig ist; Knopf bei schmalem Fenster noch erreichbar (Leiste bricht um?).
//  - U1b-1 vergleicht mit einer fest eingetragenen Zahl (BASIS_KNOEPFE); ändert ein anderes Paket die Werkstatt-Leiste, muss sie neu gemessen werden.
//  - U1b-4 prüft das offene Dokument über JSON-Vergleich und Verlaufszähler, nicht den Bildschirminhalt.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* Zahl aller <button> in .lw-pw, gemessen auf main (ohne den neuen Knopf) mit Probe.pdf (2 Seiten), Reiter «Eigenschaften», Seite 1 gewählt. */
const BASIS_KNOEPFE = 19;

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
/* Alle Seitenfehler (pageerror) über den ganzen Lauf, aus allen Browser-Kontexten; Auswertung in der Zeile «U1b-JS» am Schluss. */
const SEITENFEHLER = [];
const BEKANNT_404 = /\/schriften\/.+\.(woff2|ttf|otf)$/;
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [], anfragen: [], gesperrt: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 500); t.jsFehler.push(x); SEITENFEHLER.push(x); });
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 500)); });
  page.on('response', r => { if (r.status() >= 400) t.anfragen.push(r.status() + ' ' + new URL(r.url()).pathname); });
  const sperre = (opt.sperre || []).concat(process.env.LW_OHNE_ORDNER === '1' ? [/\/(lib|schriften)\//] : []);
  if (sperre.length) await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (sperre.some(re => re.test(u.pathname))) { t.gesperrt.push(u.pathname); return route.fulfill({ status: 404, body: '' }); }
    return route.continue();
  });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}

/* ---------- Bausteine ---------- */
const LAGE = 'Lage nicht hergestellt: ';
function lageFehler(s) { return new Error(LAGE + s); }

/* Legt in der Seite window.__pdf(seiten, name) an: erzeugt eine PDF mit pdf-lib (je Eintrag eine A4-Seite, Text oder null = leer) als File. */
async function pdfBaustein(t) {
  await t.lw(() => {
    window.__pdf = async function (seiten, name) {
      await LW.pdfwerkstatt.kern.bereit();
      const P = window.PDFLib, d = await P.PDFDocument.create(), f = await d.embedFont(P.StandardFonts.Helvetica);
      seiten.forEach(txt => { const p = d.addPage([595, 842]); if (txt) p.drawText(txt, { x: 72, y: 700, size: 24, font: f }); });
      const b = await d.save();
      return new File([b], name, { type: 'application/pdf' });
    };
  });
}
/* Werkstatt öffnen mit einer Datei; wartet, bis die Datei aktiv und gerendert ist. Gibt die Dokumentart (pdfjs | ersatz) zurück. */
async function werkstatt(t, seiten, name, opt) {
  opt = opt || {};
  await pdfBaustein(t);
  if (opt.ersatz) await t.lw(() => LW.pdfwerkstatt.renderer.erzwingeErsatz(true));
  await t.lw(async a => { LW.pdfwerkstatt.oeffne([await window.__pdf(a.seiten, a.name)]); }, { seiten, name })
    .catch(e => { throw lageFehler('PDF-Werkstatt liess sich nicht mit einer Datei öffnen: ' + String(e.message).slice(0, 200)); });
  await t.warte(() => { const z = LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return !!(z && z.dateien.length === 1 && z.dok && document.querySelector('.lw-pw .lw-pw-karte')); }, null, 30000)
    .catch(() => { throw lageFehler('Werkstatt zeigt die Probe-PDF nicht (Datei nicht geöffnet oder Seiten nicht gezeichnet).'); });
  const art = await t.lw(() => LW.pdfwerkstatt.zustand().dok.art);
  const n = await t.lw(() => LW.pdfwerkstatt.zustand().dok.seiten);
  if (n !== seiten.length) throw lageFehler('Probe-PDF hat ' + n + ' statt ' + seiten.length + ' Seiten.');
  if (opt.art && art !== opt.art) throw lageFehler('Dokumentart der Werkstatt ist «' + art + '», erwartet «' + opt.art + '».');
  return art;
}
const uebernehmenKnopf = t => t.page.locator('.lw-pw').getByRole('button', { name: /In ein Dokument übernehmen/ });
/* Dialog «Übernehmen»: das [role=dialog] mit einem Knopf «Übernehmen» */
const dialogLoc = t => t.page.locator('[role=dialog]').filter({ has: t.page.getByRole('button', { name: /^Übernehmen$/ }) }).last();
async function dialogOeffnen(t) {
  const k = uebernehmenKnopf(t);
  if (await k.count() === 0) return { fehlt: 'Knopf «In ein Dokument übernehmen …» nicht gefunden (heute nicht vorhanden)' };
  if (await k.count() > 1) return { fehlt: 'Knopf «In ein Dokument übernehmen …» kommt ' + await k.count() + ' mal vor' };
  await k.first().click();
  const d = dialogLoc(t);
  try { await d.waitFor({ state: 'visible', timeout: 8000 }); } catch (e) { return { fehlt: 'Nach Klick auf den Knopf erscheint kein Dialog mit «Übernehmen»' }; }
  return { dialog: d };
}
/* Eintrag «Text» bzw. «Seite als Bild» im Dialog suchen (radio, button, option, checkbox, label/Text) */
async function wahlElement(d, text) {
  const re = new RegExp('^\\s*' + text + '(\\s|$)');
  for (const rolle of ['radio', 'button', 'option', 'checkbox', 'tab', 'menuitemradio']) {
    const l = d.getByRole(rolle, { name: re });
    if (await l.count() >= 1) return l.first();
  }
  const l = d.getByLabel(re); if (await l.count() >= 1) return l.first();
  const x = d.getByText(re); if (await x.count() >= 1) return x.first();
  return null;
}
/* Wahl treffen und «Übernehmen» klicken */
async function uebernehmen(d, wahl) {
  const w = await wahlElement(d, wahl);
  if (!w) return { fehlt: 'Wahl «' + wahl + '» im Dialog nicht gefunden' };
  await w.click();
  await d.getByRole('button', { name: /^Übernehmen$/ }).click();
  return {};
}
const LISTE = () => LW.ablage.liste().then(l => l.map(e => e.id));
async function ids(t) { return t.lw(LISTE); }
async function warteNeues(t, vorher, ms) {
  // Die Bedingung muss synchron sein (ein Promise gilt in waitForFunction sofort als erfüllt): die Abfrage läuft im Hintergrund und setzt window.__n, geprüft wird window.__n.
  await t.lw(() => { window.__n = -1; });
  return t.warte(v => { LW.ablage.liste().then(l => { window.__n = l.length; }); return window.__n > v.length; }, vorher, ms || 15000).then(() => true, () => false);
}
async function neueId(t, vorher) { const nach = await ids(t); const n = nach.filter(i => vorher.indexOf(i) < 0); return { nach, neu: n }; }
/* Das neue Dokument laden und auswerten */
async function dokInfo(t, id) {
  return t.lw(async id => {
    const doc = await LW.ablage.laden(id), text = [], bildBloecke = [], rahmenBilder = [];
    LW.dossier.jederBlockAlle(doc, b => { if (b.typ === 'bild') bildBloecke.push(b); else if (typeof b.html === 'string') text.push(b.html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')); });
    (doc.seiten || []).forEach(s => (s.rahmen || []).forEach(r => { if (r.typ === 'bild') rahmenBilder.push(r); }));
    const r = rahmenBilder[0] || null;
    let medium = null;
    if (r && r.medienId) { try { const m = await LW.medien.hole(r.medienId); medium = { bpx: m.bpx, hpx: m.hpx, typ: m.typ }; } catch (e) { medium = { fehler: String(e.message || e).slice(0, 100) }; } }
    return { titel: doc.titel, art: doc.art, text: text.join('\n'), seiten: (doc.seiten || []).length, rahmenBilder: rahmenBilder.length, bildBloecke: bildBloecke.length,
      rahmenB: r ? r.b : null, rahmenAlt: r ? (r.alt || (r.bloecke && r.bloecke[0] && r.bloecke[0].alt) || '') : null, seitenB: doc.format && doc.format.b, medium };
  }, id);
}
const TOASTS = () => Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), e => ({ text: (e.querySelector('.lw-toast-text') || e).textContent, knoepfe: Array.prototype.map.call(e.querySelectorAll('button'), b => b.textContent.trim()) }));

/* ================= U1b-1 ================= */
async function u1b_1(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf');
    const m = await t.lw(() => ({ alle: document.querySelectorAll('.lw-pw button').length,
      namen: Array.prototype.map.call(document.querySelectorAll('.lw-pw-leiste button'), b => b.textContent.trim()) }));
    const k = await uebernehmenKnopf(t).count();
    const imLeiste = await t.page.locator('.lw-pw-leiste').getByRole('button', { name: /In ein Dokument übernehmen/ }).count();
    const ok = k === 1 && m.alle === BASIS_KNOEPFE + 1;
    return { ok, text: 'Knöpfe mit Namen «In ein Dokument übernehmen …»: ' + k + ' (erwartet 1; davon in der Leiste ' + imLeiste + '); Knöpfe in .lw-pw: ' + m.alle + ' (erwartet Basis ' + BASIS_KNOEPFE + ' + 1 = ' + (BASIS_KNOEPFE + 1) + '); Leiste: ' + m.namen.join(' | ') };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-2 ================= */
async function u1b_2(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf');
    await t.page.locator('.lw-pw-leiste').getByRole('button', { name: 'Alle wählen' }).click();
    await t.warte(() => LW.pdfwerkstatt.zustand().auswahl.length === 2);
    const vorher = await ids(t);
    const d = await dialogOeffnen(t); if (d.fehlt) return { ok: false, text: d.fehlt };
    const u = await uebernehmen(d.dialog, 'Text'); if (u.fehlt) return { ok: false, text: u.fehlt };
    const da = await warteNeues(t, vorher);
    const { nach, neu } = await neueId(t, vorher);
    if (!da || neu.length !== 1) return { ok: false, text: 'Dokumente in der Bibliothek vorher ' + vorher.length + ', nachher ' + nach.length + ' (erwartet +1)' };
    const info = await dokInfo(t, neu[0]);
    const toasts = await t.lw(TOASTS);
    const oeffnen = toasts.some(x => x.knoepfe.some(b => /^Öffnen$/.test(b)));
    const offen = await t.lw(() => !!document.querySelector('.lw-pw'));
    const hatA = /Alpha/.test(info.text), hatB = /Beta/.test(info.text);
    return { ok: hatA && hatB && info.titel === 'Probe', text: 'Dokumente ' + vorher.length + ' -> ' + nach.length + '; Titel «' + info.titel + '» (erwartet «Probe»); Text enthält Alpha ' + hatA + ', Beta ' + hatB +
      '; Text «' + info.text.replace(/\s+/g, ' ').slice(0, 60) + '»; [Messwert] Meldung mit Knopf «Öffnen»: ' + oeffnen + ', Werkstatt noch offen: ' + offen + (t.jsFehler.length ? '; JS-Fehler ' + t.jsFehler.length : '') };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-3 ================= */
async function u1b_3(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    const art = await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf', { art: 'pdfjs' });
    await t.page.locator('.lw-pw .lw-pw-karte[data-n="2"]').click();
    await t.warte(() => { const a = LW.pdfwerkstatt.zustand().auswahl; return a.length === 1 && a[0] === 2; });
    const vorher = await ids(t);
    const d = await dialogOeffnen(t); if (d.fehlt) return { ok: false, text: d.fehlt };
    const u = await uebernehmen(d.dialog, 'Seite als Bild'); if (u.fehlt) return { ok: false, text: u.fehlt };
    const da = await warteNeues(t, vorher, 25000);
    const { nach, neu } = await neueId(t, vorher);
    if (!da || neu.length !== 1) return { ok: false, text: 'Dokumente in der Bibliothek vorher ' + vorher.length + ', nachher ' + nach.length + ' (erwartet +1)' };
    const i = await dokInfo(t, neu[0]);
    const mOk = !!(i.medium && i.medium.bpx > 0 && i.medium.hpx > 0), bOk = i.rahmenB != null && i.rahmenB > 0 && i.seitenB != null && i.rahmenB <= i.seitenB + 0.01;
    return { ok: i.rahmenBilder === 1 && mOk && bOk, text: 'Bild-Rahmen ' + i.rahmenBilder + ' (erwartet 1; Bildblöcke im Fluss: ' + i.bildBloecke + '); Medium ' + JSON.stringify(i.medium) + '; Rahmenbreite ' + i.rahmenB +
      ' mm, Seitenbreite ' + i.seitenB + ' mm; [Messwert] Alternativtext «' + i.rahmenAlt + '»; Werkstatt-Art ' + art };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-4 ================= */
async function u1b_4(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'U1b-4 offenes Dokument');
    await t.lw(() => { LW.aendern('Inhalt', d => { var st = Object.values(d.stories || {})[0]; if (st) st.bloecke = [LW.neuerBlock('standard', 'Vorher bleibt so')]; }); });
    await t.lw(() => LW.jetztSpeichern(true));
    const stand = () => ({ id: LW.zustand.doc.id, ansicht: LW.zustand.ansicht, rueck: LW.verlaufStand().rueck, vor: LW.verlaufStand().vor,
      json: JSON.stringify(Object.assign({}, LW.zustand.doc, { geaendert: 0 })) });
    const v = await t.lw(stand);
    if (!/Vorher bleibt so/.test(v.json)) throw lageFehler('offenes Dokument enthält den Absatz «Vorher bleibt so» nicht.');
    await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf');
    await t.page.locator('.lw-pw-leiste').getByRole('button', { name: 'Alle wählen' }).click();
    await t.warte(() => LW.pdfwerkstatt.zustand().auswahl.length === 2);
    const vorher = await ids(t);
    const d = await dialogOeffnen(t); if (d.fehlt) return { ok: false, text: d.fehlt };
    const u = await uebernehmen(d.dialog, 'Text'); if (u.fehlt) return { ok: false, text: u.fehlt };
    const da = await warteNeues(t, vorher);
    const n = await t.lw(stand);
    const { nach } = await neueId(t, vorher);
    const gleich = n.json === v.json, ok = da && nach.length === vorher.length + 1 && gleich && n.rueck === v.rueck && n.id === v.id && n.ansicht === 'editor' && v.ansicht === 'editor';
    return { ok, text: 'Dokumente ' + vorher.length + ' -> ' + nach.length + ' (erwartet +1); JSON gleich ' + gleich + '; Rückgängig-Schritte ' + v.rueck + ' -> ' + n.rueck + '; Dokument-ID gleich ' + (n.id === v.id) + '; Ansicht ' + n.ansicht };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-5 ================= */
async function u1b_5(browser, ziel) {
  const t = await oeffne(browser, ziel.url, { sperre: [/\/lib\//] });
  try {
    const art = await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf', { ersatz: true, art: 'ersatz' });
    await t.page.locator('.lw-pw .lw-pw-karte[data-n="1"]').click();
    const vorher = await ids(t);
    const d = await dialogOeffnen(t); if (d.fehlt) return { ok: false, text: d.fehlt };
    const w = await wahlElement(d.dialog, 'Seite als Bild');
    if (!w) return { ok: false, text: 'Wahl «Seite als Bild» im Dialog nicht gefunden' };
    const tw = await wahlElement(d.dialog, 'Text');
    if (!tw) return { ok: false, text: 'Wahl «Text» im Dialog nicht gefunden' };
    /* Grund eng gelesen (SPEC Ziel 6: «gesperrt, mit Grund in einem Satz»): Er zählt nur, wenn er am gesperrten Eintrag selbst hängt: (a) als sichtbarer Text der gesperrten
       Karte selbst (ohne den Namen «Seite als Bild»; die Karte ist das Element, das die gesperrte Wahl, aber nicht die Wahl «Text» enthält), (b) per aria-describedby verknüpft,
       (c) in data-grund, title oder aria-description (am Eintrag, an seiner Karte oder am aria-disabled-Element). Der Text einer ANDEREN Karte (insbesondere der Karte «Text»)
       zählt nie; ein Verweis (aria-describedby) auf ein Element in der Karte «Text» zählt ebenfalls nicht. Mindestlänge 10 Zeichen (ein Satz, nicht ein Wort). */
    const g = await w.evaluate((e, tx) => {
      const norm = s => (s || '').replace(/\s+/g, ' ').trim();
      const a = e.closest('[aria-disabled]'), dis = !!e.disabled || e.hasAttribute('disabled');
      // Karten: die Kinder des gemeinsamen Vorfahren, die den gesperrten Eintrag bzw. die Wahl «Text» enthalten
      let lca = e.parentElement; while (lca && !lca.contains(tx)) lca = lca.parentElement;
      let karte = e, andere = tx;
      if (lca) { while (karte.parentElement && karte.parentElement !== lca) karte = karte.parentElement; while (andere.parentElement && andere.parentElement !== lca) andere = andere.parentElement; }
      const ausserhalb = x => !!x && !andere.contains(x) && !x.contains(andere) && !tx.contains(x);
      const quellen = [];
      // (a) sichtbarer Text der Karte selbst, ohne den Namen der Wahl
      const eigen = norm(karte.innerText || karte.textContent).replace(/Seite als Bild/i, '').trim();
      if (eigen.length >= 10 && /pdf\.js|Seitenzeichner|Seitenbild|\b(nicht|ohne|kein|keine|fehlt|gesperrt|nur mit)\b/i.test(eigen)) quellen.push(['Text der Karte', eigen]);
      // (b) aria-describedby (Ziel darf nicht in der anderen Karte stehen)
      const ref = e.getAttribute('aria-describedby') || (a && a.getAttribute('aria-describedby')) || '';
      const refText = norm(ref.split(/\s+/).map(i => document.getElementById(i)).filter(x => x && ausserhalb(x)).map(x => x.textContent).join(' '));
      if (refText.length >= 10) quellen.push(['aria-describedby', refText]);
      // (c) data-grund, title, aria-description am Eintrag, an der Karte, am aria-disabled-Element
      const attr = norm([e, karte, a].filter(Boolean).map(x => [x.getAttribute('data-grund'), x.getAttribute('title'), x.getAttribute('aria-description')].filter(Boolean).join(' ')).join(' '));
      if (attr.length >= 10) quellen.push(['data-grund/title', attr]);
      const grund = quellen.length ? quellen[0][1] : '';
      const stand = () => [e.checked, e.getAttribute('aria-checked'), e.getAttribute('aria-pressed'), e.getAttribute('aria-selected'), e.className].join('|');
      return { ariaDisabled: a ? a.getAttribute('aria-disabled') : null, disabled: dis, grund, quelle: quellen.length ? quellen[0][0] : '', stand: stand() };
    }, await tw.elementHandle());
    const gesperrt = g.ariaDisabled === 'true', hatGrund = g.grund.length >= 10;
    /* Klick auf das gesperrte «Seite als Bild» (erzwungen, sonst verweigert Playwright den Klick auf ein gesperrtes Element) darf nichts auslösen:
       kein neues Dokument, Dialog bleibt stehen, Zustand des Eintrags unverändert. Nicht-Ereignis: 500 ms in der Seite warten. */
    await w.click({ force: true, timeout: 3000 }).catch(() => {});
    await t.lw(() => new Promise(r => setTimeout(r, 500)));
    const nachKlick = await ids(t);
    const dialogNoch = await d.dialog.isVisible().catch(() => false);
    const standNach = dialogNoch ? await w.evaluate(e => [e.checked, e.getAttribute('aria-checked'), e.getAttribute('aria-pressed'), e.getAttribute('aria-selected'), e.className].join('|')).catch(() => '?') : '?';
    const klickNichts = nachKlick.length === vorher.length && dialogNoch && standNach === g.stand;
    if (!dialogNoch) return { ok: false, text: 'Art ' + art + '; Klick auf das gesperrte «Seite als Bild» schloss den Dialog (Dokumente ' + vorher.length + ' -> ' + nachKlick.length + ')' };
    const u = await uebernehmen(d.dialog, 'Text'); if (u.fehlt) return { ok: false, text: u.fehlt };
    const da = await warteNeues(t, vorher);
    const { nach, neu } = await neueId(t, vorher);
    const info = neu.length === 1 ? await dokInfo(t, neu[0]) : null;
    const hatA = !!(info && /Alpha/.test(info.text));
    return { ok: gesperrt && hatGrund && klickNichts && da && nach.length === vorher.length + 1 && hatA && t.jsFehler.length === 0,
      text: 'Art ' + art + '; «Seite als Bild» aria-disabled=' + g.ariaDisabled + (g.disabled ? ' (disabled-Attribut gesetzt)' : '') + ', Grund (' + (g.quelle || 'keiner am gesperrten Eintrag') + ') «' + g.grund.slice(0, 80) + '»; Klick auf den gesperrten Eintrag löst nichts aus: ' + klickNichts +
        ' (Dokumente ' + vorher.length + ' -> ' + nachKlick.length + ', Dialog offen ' + dialogNoch + ', Zustand gleich ' + (standNach === g.stand) + '); «Text»: Dokumente ' + vorher.length + ' -> ' + nach.length +
        ', enthält Alpha ' + hatA + '; pageerror ' + t.jsFehler.length };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-6 ================= */
async function u1b_6(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await werkstatt(t, [null], 'Leer.pdf');
    const vorher = await ids(t);
    const d = await dialogOeffnen(t); if (d.fehlt) return { ok: false, text: d.fehlt };
    const u = await uebernehmen(d.dialog, 'Text'); if (u.fehlt) return { ok: false, text: u.fehlt };
    const gemeldet = await t.warte(() => Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), e => /keinen Text/.test(e.textContent)), null, 8000).then(() => true, () => false);
    await t.lw(() => new Promise(r => setTimeout(r, 600)));   // Nicht-Ereignis: ein spät angelegtes Dokument soll nicht übersehen werden
    const nach = await ids(t);
    const toasts = (await t.lw(TOASTS)).map(x => x.text.trim()).join(' / ');
    return { ok: gemeldet && nach.length === vorher.length, text: 'Meldung mit «keinen Text» ' + gemeldet + '; Dokumente ' + vorher.length + ' -> ' + nach.length + ' (erwartet gleich); Meldungen: «' + toasts.slice(0, 160) + '»' };
  } finally { await t.ctx.close(); }
}

/* ================= U1b-7 ================= */
async function u1b_7(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await werkstatt(t, ['Alpha', 'Beta'], 'Probe.pdf');
    await t.lw(async () => { LW.pdfwerkstatt.oeffne([await window.__pdf(['Gamma'], 'Zwei.pdf')]); });
    const ok2 = await t.warte(() => LW.pdfwerkstatt.zustand().dateien.length >= 2, null, 8000).then(() => true, () => false);
    const m = await t.lw(() => ({ n: LW.pdfwerkstatt.zustand().dateien.length, namen: LW.pdfwerkstatt.zustand().dateien.map(d => d.name), fenster: document.querySelectorAll('.lw-pw').length }));
    return { ok: ok2 && m.n === 2 && m.namen.indexOf('Zwei.pdf') >= 0, text: 'Liste nach dem zweiten oeffne(): ' + m.n + ' Einträge (erwartet 2): ' + m.namen.join(', ') + '; Werkstatt-Fenster ' + m.fenster + (t.jsFehler.length ? '; JS-Fehler ' + t.jsFehler.length : '') };
  } finally { await t.ctx.close(); }
}

/* ---------- Lauf ---------- */
const KRITERIEN = [
  ['U1b-1', 'UX-02', 'Genau ein neuer Knopf «In ein Dokument übernehmen …», Knöpfe +1', u1b_1],
  ['U1b-2', 'UX-02', '«Text», beide Seiten: neues Dokument mit Alpha, Beta, Titel ohne .pdf', u1b_2],
  ['U1b-3', 'UX-02', '«Seite als Bild», Seite 2: 1 Bild-Rahmen, Medium da, Breite passt', u1b_3],
  ['U1b-4', 'UX-02', 'Offenes Dokument bleibt unverändert (JSON, Rückgängig-Schritte)', u1b_4],
  ['U1b-5', 'UX-02', 'Ohne pdf.js: «Seite als Bild» gesperrt mit Grund, «Text» geht, 0 pageerror', u1b_5],
  ['U1b-6', 'UX-02', 'Seite ohne Text: Meldung, kein neues Dokument', u1b_6],
  ['U1b-7', 'UX-02', 'oeffne([datei]) bei offenem Fenster: Liste +1', u1b_7]
];
(async () => {
  let z, browser, rot = 0;
  try {
    z = await ziel();
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
  } catch (e) { console.log('ABBRUCH: Prüfung selbst gescheitert: ' + String(e && e.message || e).slice(0, 300)); process.exit(2); }
  console.log('Prüfung U1b (PDF-Werkstatt, Brücke ins Dokument) gegen ' + z.bau);
  const nur = process.env.LW_NUR ? process.env.LW_NUR.split(',').map(s => s.trim()) : null;
  const liste = KRITERIEN.filter(k => !nur || nur.indexOf(k[0]) >= 0);
  for (const [id, fund, titel, fn] of liste) {
    let r;
    try { r = await fn(browser, z); }
    catch (e) { r = { ok: false, text: String(e && e.message || e).split('\n')[0].slice(0, 300) + (/^Lage nicht hergestellt/.test(String(e && e.message)) ? ' (nicht gemessen)' : ' (Prüfung abgebrochen)') }; }
    if (!r.ok) rot++;
    console.log((r.ok ? 'ok   ' : 'ROT  ') + id + ' ' + fund + ' ' + titel + ' | ' + r.text);
  }
  await browser.close(); z.close();
  /* Zeile «JS»: kein pageerror über den ganzen Lauf (Massstab 3). Fehler, die das Skript absichtlich provoziert, gibt es hier nicht (U1b-5 sperrt lib/ mit 404, das ist kein pageerror). */
  const jsOk = SEITENFEHLER.length === 0;
  if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U1b-JS Massstab 3: 0 pageerror über den ganzen Lauf | ' + SEITENFEHLER.length + ' pageerror' + (SEITENFEHLER.length ? ': «' + SEITENFEHLER.slice(0, 3).map(x => x.split('\n')[0]).join('» / «') + '»' : ''));
  console.log(rot ? 'NICHT BESTANDEN: ' + rot + ' von ' + (liste.length + 1) + ' ROT' : 'BESTANDEN: alle ' + (liste.length + 1) + ' Prüfzeilen grün');
  process.exit(rot ? 1 : 0);
})();

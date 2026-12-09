// Abnahmeprüfung von A für Paket U3b (docs/SPEC-runde-2.md, Abschnitt «Paket U3b: Begriffe und rechte Leiste»):
// die sieben Ja/Nein-Prüfkriterien am gebauten Programm, dazu die Zeile «U3b-5b» (Entscheid des Auftraggebers vom 9.12.2026) und die Zusatzzeile «U3b-JS». Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten.
// Exit 0 = alles ok, 1 = mindestens eine Zeile ROT (auch «Lage nicht hergestellt»), 2 = Prüfung selbst gescheitert (Seite lädt nicht, Browser stürzt ab, Start nicht möglich).
//
// Aufruf:  LW_KEIN_BAU=1 NODE_PATH=/opt/node-tools/node_modules node pruef-u3b.js <Pfad zu index.html>
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit http(s)-Adresse: prüft das Programm unter dieser Adresse.
//   Die Datei wird über einen eigenen kleinen HTTP-Server ausgeliefert (der Ordner daneben mit lib/ und schriften/).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=U3b-3 (nur diese Zeile; mehrere mit Komma).
// Nichts wird installiert oder im Repo verändert. Jedes Kriterium läuft in einem eigenen Browser-Kontext (leerer localStorage, leere Bibliothek).
// Auf Zustände wird mit waitForFunction gewartet; feste Wartezeiten gibt es nicht.
//
// Die Prüfzeilen (SPEC-Reihenfolge) und wie jede gemessen wird (Selektoren am Quelltext und an der laufenden Seite von main belegt, 9.12.2026):
//  U3b-1  SOLL-03  #lw-panel (ziel/src/rest/20-geruest.html:123) hat aria-label genau «Rechte Leiste». Jeder sichtbare Reiter (#lw-panel-reiter > button[role=tab],
//                  Breite > 0) hat einen nicht leeren zugänglichen Namen (aria-label, sonst Text; der Name ist nur visuell versteckt, 34-panel.css:79).
//  U3b-2  SOLL-03  Berechnete Breite von #lw-panel ist beim Start (Bibliothek, vor dem Öffnen eines Dokuments) 190px und im Editor 190px (gemessene Breite 190);
//                  die Zahl der Reiter button[role=tab] ist 7 (Start und Editor). Wächter: gilt heute schon.
//  U3b-3  SOLL-04  Neues Dokument, Schreibmarke im Absatz, Reiter «Eigenschaften»: in #lw-panel-inhalt hat jedes «.lw-segment > button» (Gruppen «Liste» und
//                  «Ausrichtung», 17-panel.js:67/78) berechnet font-size >= 12px, und jedes .lw-segment hat scrollWidth <= clientWidth. Gemessen in zwei Zuständen der
//                  rechten Leiste: (1) Absatz gewählt; (2) dasselbe Dokument mit zweitem Absatz mit Abschnittsmarke, dann zeigt «Eigenschaften» zusätzlich die Gruppe
//                  «Seitenformat» (17-panel.js:177, nur bei mehr als einem änderbaren Abschnitt). Jeder Zustand steht mit Zahl der Segmente und kleinster Schrift im Befund.
//                  Dazu als reine Information (nicht in der Bewertung): die Export-Ansicht mit «Alles/Lehrperson/Lernende» (17-panel.js:524).
//  U3b-4  UX-04    Kasten (Art «Merken») eingefügt und angeklickt, Rechtsklick: das Kontextmenü (59-kasten.js:427-436) enthält genau die Einträge «Kasten bearbeiten …»,
//                  «Kasten kopieren», «Kasten ausschneiden», «Kopierten Kasten einfügen», «Kasten löschen» und keinen Eintrag mit «Baustein». Danach über das Menü
//                  kopieren, einfügen, ausschneiden, löschen: keine der dabei erscheinenden Meldungen (Toasts) enthält «Baustein». Dazu: der Grund, der beim noch leeren
//                  Kasten-Speicher am Eintrag «Kopierten Kasten einfügen» steht, die Befehlstitel der fünf kasten.*-Befehle und der Dialog «… bearbeiten» (Knopf «… löschen»).
//  U3b-5  UX-04    Band, Reiter «Einfügen» (#lw-bo-reiter-einfuegen, 14d-band-zeichner.js:522): der Knopf [data-befehl="autotext.einfuegen"] heisst «Textkürzel»
//                  (Text, aria-label und Tipp ohne «Textbaustein»), behält data-taste «TB»; der Befehl autotext.einfuegen ist weiter registriert.
//  U3b-5b UX-04    (Entscheid 9.12.2026) Neue Präsentation, Band-Reiter «Einfügen»: der Knopf [data-befehl="autotext.einfuegen"] heisst «Textkürzel» (kurz: 14f-band-praesentation.js:513),
//                  data-taste «TB», Befehl bleibt registriert; weder Knopf (Text, aria-label, Tipp) noch die Befehlstitel LW.befehle['autotext.*'] noch die Band-Daten der
//                  autotext.*-Befehle (LW.BAND_TEILE, 14-band.js:209: «Textbaustein einfügen», «Textbausteine verwalten») enthalten «Textbaustein».
//  U3b-6  UX-04    Alle Befehls-IDs aus 59-kasten.js (kasten.einfuegen, kasten.bearbeiten, kasten.kopieren, kasten.ausschneiden, kasten.einfuegen-kopie) und aus
//                  57-bausteine.js (bausteine.zeigen, baustein.speichern) sind in LW.befehle registriert, jede mit Funktion «ausfuehren». Wächter: gilt heute schon.
//  U3b-7  UX-04    Baustein sichern und einfügen über die Oberfläche: Absatz mit Text, Schreibmarke darin, Befehl baustein.speichern (Dialog: Name, «Sichern»), dann Befehl
//                  bausteine.zeigen, im Eintrag «Einfügen»: der Text steht danach zweimal im Dokument. Wächter: gilt heute schon.
//  U3b-JS  (Zusatzzeile, geht ins Ergebnis ein)  0 pageerror über den ganzen Lauf (alle Kontexte).
//
// LESARTEN, wo die SPEC nicht eindeutig ist (nicht geraten, hier festgelegt):
//  - «beim Start» (U3b-2): Die Leiste ist in der Bibliothek ausgeblendet (gemessene Breite 0, berechnete Breite aber 190px). Darum wird die berechnete Breite beim Start
//    UND die gemessene und berechnete Breite im geöffneten Editor geprüft. «Zahl der Reiter» = Schaltflächen mit role=tab in #lw-panel-reiter (heute 7).
//  - «sichtbare Reiter» (U3b-1): Reiter mit gemessener Breite > 0 im Editor. Zugänglicher Name = aria-label, sonst Textinhalt (reicht für die Vorlesehilfe).
//  - «der Container» (U3b-3): jedes .lw-segment in #lw-panel-inhalt. Gemessen in «Absatz gewählt, Reiter Eigenschaften» und «zwei Abschnitte» (Seitenformat); der erste
//    Zustand ist der einzige, in dem Segmente laut Messung auf main im Reiter stehen (gemessen: Hinweise, Formatvorlagen, Auswahl, Verlauf, Claude-Hilfen, Vaults und Kasten gewählt zeigen keine).
//    Heute (main) ist die Gruppe «Liste» schon bei 11,5 px 1 px zu breit (scrollWidth 153, clientWidth 152); auch ohne Schrift-Änderung wäre U3b-3 also ROT.
//  - «sichtbare Texte von 59-kasten.js» (U3b-4): Es werden die in der SPEC genannten Wege (Kontextmenü, Meldungen beim Kopieren, Ausschneiden, Löschen, dazu Einfügen)
//    gemessen und zusätzlich Menü-Grund, Befehlstitel und Dialog (SPEC Ziel 1 nennt «Kontextmenü, Meldungen und Befehlstitel»; Dialogtexte stehen in der Zeilenliste 303-310).
//    Das Wort «Baustein» ist nur in diesen Texten verboten, nicht im ganzen Programm (gespeicherte Vorlagen heissen weiter «Baustein»).
//  - U3b-5: Gemeint ist der Band-Knopf (nicht die Meldungen in 82-autotext.js). Die SPEC verlangt nur die Beschriftung «Textkürzel»; ob der Tipp «Textkürzel (F3)» heisst,
//    ist offen, geprüft wird nur, dass «Textbaustein» nirgends am Knopf mehr steht.
//  - U3b-3, Zustände: Die Export-Auswahl «Alles/Lehrperson/Lernende» (17-panel.js:526) steht im Code nicht in #lw-panel, sondern in der Ansicht «Export» (#ansicht-export,
//    zeichneExportIn) und im Export-Fenster; für sie gilt die Panel-Regel (34-panel.css) nicht. Sie wird darum nur angezeigt, nicht bewertet. Die Zeile «Seitenformat» braucht
//    zwei Abschnitte; der zweite wird über LW.aendern mit block.abschnitt = {} angelegt (gleicher Eingriff wie der Befehl absatz.abschnitt). Gelingt das nicht, ist die Zeile ROT
//    mit «nicht hergestellt» (auf main ohne Bau ist der Zustand 1 ohnehin ROT).
//  - U3b-5b: «Befehlstitel der Befehle autotext.*» = LW.befehle[id].titel (heute «AutoText einfügen/verwalten», 82-autotext.js:122/146, ohne «Textbaustein») plus die Texte kurz/name/tipp
//    der autotext.*-Einträge in LW.BAND_TEILE (die Quelle in 14-band.js:209). Wo diese Einträge sonst sichtbar werden, ist nicht belegt; sie werden vorsorglich geprüft.
//  - U3b-7: «der vorhandene Test» (tests/browser/test-k1.js, TEST-17) wird hier nicht ausgeführt (siehe Grenzen), sondern der Weg Sichern und Einfügen am Programm.
//
// Grenzen (nicht geprüft):
//  - Nicht geprüft: Texte in 59-kasten.js, die nur in Fehlerfällen erscheinen (z. B. «Auf dieser Seite gibt es keinen Textrahmen für den Baustein», «Diese Art von Baustein
//    kennt diese Version nicht»), und der Tastaturweg (Strg+C/X/V auf dem Kasten), der dieselben Meldungen erzeugt.
//  - Nicht geprüft: Texte in 57-bausteine.js und 82-autotext.js (die SPEC nennt sie als betroffene Dateien, aber ohne Prüfkriterium); «gemeint ist die Fachsammlung, steht Vault».
//  - Nicht geprüft (U3b-3): Zustände der rechten Leiste ohne Segmente im Code (Hinweise, Formatvorlagen, Auswahl, Verlauf, Claude-Hilfen, Vaults) werden nicht gemessen; die Segmente
//    des Export-Fensters (Kopfknopf «Exportieren», LW.exportFenster) und anderer Dialoge (16-rahmen.js, 55-verweise.js usw.) sind nicht in der Leiste und nicht geprüft. Ob «Seitenformat»
//    im Zustand 2 auch bei gewähltem Objekt oder auf Präsentationen erscheint, ist nicht geprüft (dort nur bei doc.art === 'dokument').
//  - Nicht geprüft (U3b-5b): das Präsentations-Band wird nur im Reiter «Einfügen» und nur für autotext.*-Knöpfe gelesen; ob es über ein Kontext-Band (14e) anders heisst, ist offen.
//  - Nicht geprüft: dass nach dem Paket alle übrigen Tests grün sind (von Hand: sh tests/alle.sh), dass die Leiste in anderen Fenstergrössen oder bei Seitenwechsel gleich breit ist.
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

/* ---------- Seite öffnen (eigener Browser-Kontext je Kriterium); Seitenfehler über den ganzen Lauf sammeln ---------- */
const JS_FEHLER = [];
async function oeffne(browser, url, kennung) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const t = { page, ctx, url };
  page.on('pageerror', e => JS_FEHLER.push((kennung || '?') + ': ' + String(e.stack || e.message).split('\n')[0].slice(0, 200)));
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  return t;
}
const LAGE = 'Lage nicht hergestellt: ';
function lageFehler(s) { return new Error(LAGE + s); }

/* Neues Dokument im Editor; optional mit Text im ersten Absatz. */
async function editorOeffnen(t, text) {
  await t.lw(() => LW.neu('U3b', 'dokument'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('#lw-seiten .lw-seite p[data-block]'), null, 25000)
    .catch(() => { throw lageFehler('Neues Dokument liess sich nicht im Editor öffnen.'); });
  if (text != null) {
    await t.lw(tx => LW.aendern('Text setzen', function (d) {
      const r = d.seiten[0].rahmen.filter(x => x.story)[0], st = d.stories[r.story];
      st.bloecke[0].html = tx;
    }), text);
    await t.warte(tx => { const p = document.querySelector('#lw-seiten .lw-seite p[data-block]'); return !!p && p.textContent === tx; }, text, 10000)
      .catch(() => { throw lageFehler('Der Text «' + text + '» steht nicht im Editor.'); });
  }
}
async function reiterOeffnen(t, id) {
  await t.page.click('#lw-panel-reiter-' + id).catch(() => { throw lageFehler('Reiter «' + id + '» nicht anklickbar.'); });
  await t.warte(i => { const b = document.getElementById('lw-panel-reiter-' + i); return !!b && b.getAttribute('aria-selected') === 'true'; }, id, 10000)
    .catch(() => { throw lageFehler('Reiter «' + id + '» wurde nicht gewählt.'); });
}

/* ================= U3b-1 ================= */
async function u3b_1(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-1');
  try {
    await editorOeffnen(t, null);
    const m = await t.lw(() => {
      const p = document.getElementById('lw-panel');
      const reiter = Array.prototype.slice.call(document.querySelectorAll('#lw-panel-reiter > button[role="tab"]'))
        .filter(e => e.getBoundingClientRect().width > 0)
        .map(e => ({ id: e.id, name: (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim() }));
      return { da: !!p, label: p ? p.getAttribute('aria-label') : null, reiter };
    });
    if (!m.da) throw lageFehler('#lw-panel fehlt.');
    const ohne = m.reiter.filter(r => !r.name);
    const ok = m.label === 'Rechte Leiste' && m.reiter.length > 0 && ohne.length === 0;
    return { ok, text: '#lw-panel aria-label «' + m.label + '» (erwartet «Rechte Leiste»); ' + m.reiter.length + ' sichtbare Reiter, ohne Namen: ' + ohne.length + ' [' + m.reiter.map(r => r.name).join(', ') + ']' };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-2 ================= */
async function u3b_2(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-2');
  try {
    const lies = () => t.lw(() => {
      const p = document.getElementById('lw-panel');
      return p ? { breite: getComputedStyle(p).width, gemessen: Math.round(p.getBoundingClientRect().width * 10) / 10, reiter: document.querySelectorAll('#lw-panel-reiter > button[role="tab"]').length } : null;
    });
    const start = await lies();
    if (!start) throw lageFehler('#lw-panel fehlt beim Start.');
    await editorOeffnen(t, null);
    await t.warte(() => { const p = document.getElementById('lw-panel'); return p.getBoundingClientRect().width > 0; }, null, 10000)
      .catch(() => { throw lageFehler('Die rechte Leiste wird im Editor nicht sichtbar.'); });
    const ed = await lies();
    const ok = start.breite === '190px' && start.reiter === 7 && ed.breite === '190px' && ed.gemessen === 190 && ed.reiter === 7;
    return { ok, text: 'Start: berechnete Breite ' + start.breite + ', ' + start.reiter + ' Reiter; Editor: berechnet ' + ed.breite + ', gemessen ' + ed.gemessen + ', ' + ed.reiter + ' Reiter (erwartet je 190 px und 7)' };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-3 ================= */
/* Liest alle .lw-segment unter einer Wurzel: Name, scrollWidth/clientWidth, je Knopf Text und berechnete Schriftgrösse. */
const SEGMENTE_LESEN = wurzel => Array.prototype.map.call(document.querySelectorAll(wurzel + ' .lw-segment'), g => ({
  name: g.getAttribute('aria-label') || g.getAttribute('data-feld') || '?', sw: g.scrollWidth, cw: g.clientWidth,
  knoepfe: Array.prototype.map.call(g.querySelectorAll(':scope > button'), b => ({ t: b.textContent.trim(), px: parseFloat(getComputedStyle(b).fontSize) }))
}));
/* Wertet einen Zustand aus: Zahl der Segmente und Knöpfe, kleinste Schriftgrösse, zu kleine Knöpfe, zu breite Segmente. */
function segmentBefund(zustand, m) {
  const klein = [], eng = [];
  m.forEach(g => { g.knoepfe.forEach(b => { if (!(b.px >= 12)) klein.push(g.name + '/' + b.t + ' ' + b.px + 'px'); }); if (g.sw > g.cw) eng.push(g.name + ' scrollWidth ' + g.sw + ' > clientWidth ' + g.cw); });
  const n = m.reduce((s, g) => s + g.knoepfe.length, 0), pxe = [];
  m.forEach(g => g.knoepfe.forEach(b => pxe.push(b.px)));
  const min = pxe.length ? Math.min.apply(null, pxe) : null;
  return { ok: n > 0 && !klein.length && !eng.length, n, klein, eng,
    text: 'Zustand «' + zustand + '»: ' + m.length + ' Segmente, ' + n + ' Knöpfe, kleinste Schrift ' + (min == null ? '-' : min + ' px') + '; unter 12 px: ' + (klein.length ? klein.length + ' (z. B. ' + klein[0] + ')' : 'keiner')
      + '; zu breit: ' + (eng.length ? eng.join('; ') : 'keiner') + ' [Breiten ' + m.map(g => g.name + ' ' + g.sw + '/' + g.cw).join(', ') + ']' };
}
async function u3b_3(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-3');
  try {
    const teile = [];
    let alle = true;
    // Zustand 1: Absatz gewählt, Reiter «Eigenschaften» (Gruppen «Liste» und «Ausrichtung», 17-panel.js:67/78)
    await editorOeffnen(t, 'Hallo Welt');
    await t.page.click('#lw-seiten .lw-seite p[data-block]');
    await reiterOeffnen(t, 'eigenschaften');
    await t.warte(() => document.querySelectorAll('#lw-panel-inhalt .lw-segment > button').length > 0, null, 10000)
      .catch(() => { throw lageFehler('Der Reiter «Eigenschaften» zeigt bei gewähltem Absatz keine Segmente (.lw-segment).'); });
    const b1 = segmentBefund('Eigenschaften, Absatz gewählt', await t.lw(SEGMENTE_LESEN, '#lw-panel-inhalt'));
    teile.push(b1.text); alle = alle && b1.ok;

    // Zustand 2: Eigenschaften mit «Seitenformat» hoch/quer (17-panel.js:177): erscheint nur bei mehr als einem änderbaren Abschnitt.
    // Hergestellt über einen zweiten Absatz mit Abschnittsmarke (block.abschnitt = {}, wie der Befehl absatz.abschnitt, 07b-abschnitte.js:180-188); das erzwingt eine neue Seite.
    let b2;
    try {
      await t.lw(() => LW.aendern('Abschnitt für Prüfung', function (d) {
        const r = d.seiten[0].rahmen.filter(x => x.story)[0], st = d.stories[r.story];
        const nb = LW.neuerBlock('standard', 'Zweiter Abschnitt'); nb.abschnitt = {};
        st.bloecke.push(nb);
      }));
      await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 2, null, 15000);
      await t.page.click('#lw-seiten .lw-seite p[data-block]');
      await reiterOeffnen(t, 'eigenschaften');
      await t.warte(() => !!document.querySelector('#lw-panel-inhalt [data-feld="format-ausrichtung"] > button'), null, 15000);
      b2 = segmentBefund('Eigenschaften, zwei Abschnitte (Seitenformat)', await t.lw(SEGMENTE_LESEN, '#lw-panel-inhalt'));
      const sf = await t.lw(() => { const g = document.querySelector('#lw-panel-inhalt [data-feld="format-ausrichtung"]'); return g ? Array.prototype.map.call(g.querySelectorAll(':scope > button'), x => parseFloat(getComputedStyle(x).fontSize)) : []; });
      b2.text += ' [Seitenformat-Knöpfe ' + sf.join('/') + ' px]';
    } catch (e) {
      b2 = { ok: false, text: 'Zustand «Eigenschaften, zwei Abschnitte (Seitenformat)» nicht hergestellt: ' + String(e && e.message || e).split('\n')[0].slice(0, 160) + ' (nicht gemessen)' };
    }
    teile.push(b2.text); alle = alle && b2.ok;

    // Zustand 3 (nur zur Information, nicht in der Bewertung): Export «Alles/Lehrperson/Lernende» (17-panel.js:524) steht in der Ansicht «Export» (#ansicht-export), nicht in #lw-panel.
    let info;
    try {
      await t.lw(() => LW.aendern('Lehrperson-Block', function (d) {
        const r = d.seiten[0].rahmen.filter(x => x.story)[0], st = d.stories[r.story];
        st.bloecke[0].fassung = 'lehr';
      }));
      await t.lw(() => LW.zeigeAnsicht('export'));
      await t.warte(() => document.querySelectorAll('#ansicht-export .lw-ex-fassung .lw-segment > button').length > 0, null, 15000);
      info = segmentBefund('Export-Ansicht (nur Info, nicht in der Bewertung)', await t.lw(SEGMENTE_LESEN, '#ansicht-export'));
      info.text = info.text.replace(/ \[Breiten.*$/, '');
    } catch (e) {
      info = { text: 'Zustand «Export-Ansicht» (nur Info) nicht hergestellt: ' + String(e && e.message || e).split('\n')[0].slice(0, 120) };
    }
    teile.push(info.text);
    return { ok: alle, text: teile.join(' || ') };
  } finally { await t.ctx.close(); }
}

/* ---------- Kasten-Hilfen für U3b-4 ---------- */
const BAUSTEIN = /baustein/i;
/* Meldungen (Toasts) aufzeichnen: jeder neu eingefügte .lw-toast-text wird mit seinem Text in window.__toasts gesammelt. */
function TOAST_AUFZEICHNEN() {
  window.__toasts = [];
  new MutationObserver(ms => ms.forEach(m => Array.prototype.forEach.call(m.addedNodes, n => {
    if (n.nodeType !== 1) return;
    const l = n.matches('.lw-toast-text') ? [n] : Array.prototype.slice.call(n.querySelectorAll('.lw-toast-text'));
    l.forEach(x => window.__toasts.push(x.textContent.trim()));
  }))).observe(document.body, { childList: true, subtree: true });
}
/* Kasten anklicken (wählt ihn), rechtsklicken, Menü lesen. */
async function kastenMenue(t) {
  await t.page.click('#lw-seiten .lw-kasten');
  await t.warte(() => LW.editor && LW.editor.festGewaehlt && LW.editor.festGewaehlt(), null, 10000).catch(() => { throw lageFehler('Der Kasten liess sich nicht als Ganzes wählen.'); });
  await t.page.click('#lw-seiten .lw-kasten', { button: 'right' });
  await t.warte(() => document.querySelectorAll('.lw-menu .lw-menu-eintrag').length > 0, null, 10000).catch(() => { throw lageFehler('Das Kontextmenü öffnet sich nicht.'); });
  return t.lw(() => Array.prototype.map.call(document.querySelectorAll('.lw-menu .lw-menu-eintrag'), e => {
    const s = e.querySelector('span');
    return { text: (s ? s.textContent : e.textContent).trim(), gesperrt: e.getAttribute('aria-disabled') === 'true', grund: e.getAttribute('title') || '' };
  }));
}
/* Menüeintrag mit diesem Text (Wort «Kasten» oder «Baustein» zugelassen, damit der Lauf auch am alten Stand weiterläuft) anklicken; gibt die neue Meldung zurück. */
async function kastenAktion(t, muster) {
  const vor = await t.lw(() => window.__toasts.length);
  const ok = await t.lw(re => {
    const r = new RegExp(re);
    const e = Array.prototype.filter.call(document.querySelectorAll('.lw-menu .lw-menu-eintrag'), x => { const s = x.querySelector('span'); return r.test((s ? s.textContent : x.textContent).trim()); })[0];
    if (!e) return false; e.click(); return true;
  }, muster);
  if (!ok) throw lageFehler('Kein Menüeintrag zu «' + muster + '».');
  await t.warte(n => window.__toasts.length > n, vor, 8000).catch(() => { throw lageFehler('Nach «' + muster + '» erscheint keine Meldung.'); });
  return t.lw(n => window.__toasts.slice(n).join(' / '), vor);
}

/* ================= U3b-4 ================= */
async function u3b_4(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-4');
  try {
    await editorOeffnen(t, 'Text vor dem Kasten');
    await t.lw(TOAST_AUFZEICHNEN);
    await t.lw(() => LW.fuehreAus('kasten.einfuegen', 'merken'));
    await t.warte(() => document.querySelector('#lw-seiten .lw-kasten'), null, 10000).catch(() => { throw lageFehler('Der Kasten «Merken» erscheint nicht.'); });
    const befunde = [], schlecht = [];
    const pruefe = (was, text) => { befunde.push(was + ': «' + text + '»'); if (BAUSTEIN.test(text)) schlecht.push(was + ' «' + text + '»'); };

    // 1. Kontextmenü
    const menue = await kastenMenue(t);
    const SOLL = ['Kasten bearbeiten …', 'Kasten kopieren', 'Kasten ausschneiden', 'Kopierten Kasten einfügen', 'Kasten löschen'];
    const texte = menue.map(e => e.text);
    const fehlt = SOLL.filter(s => texte.indexOf(s) < 0);
    const alt = texte.filter(x => BAUSTEIN.test(x));
    // 2. Grund am gesperrten Eintrag, solange nichts kopiert ist
    const einfuegenEintrag = menue.filter(e => /^Kopierten (Kasten|Baustein) einfügen$/.test(e.text))[0];
    if (!einfuegenEintrag) throw lageFehler('Eintrag «Kopierten … einfügen» fehlt im Menü.');
    if (einfuegenEintrag.grund) pruefe('Grund «Kopierten … einfügen» (noch nichts kopiert)', einfuegenEintrag.grund);
    // 3. Meldungen: kopieren, einfügen, (Dialog), ausschneiden, löschen
    pruefe('Meldung Kopieren', await kastenAktion(t, '^(Kasten|Baustein) kopieren$'));
    await kastenMenue(t);
    pruefe('Meldung Einfügen', await kastenAktion(t, '^Kopierten (Kasten|Baustein) einfügen$'));
    // 4. Dialog «… bearbeiten»
    await t.page.click('#lw-seiten .lw-kasten');
    await t.warte(() => LW.editor.festGewaehlt(), null, 10000);
    await t.lw(() => LW.fuehreAus('kasten.bearbeiten'));
    await t.warte(() => document.querySelector('.lw-dialog--kasten'), null, 10000).catch(() => { throw lageFehler('Der Dialog zum Bearbeiten des Kastens öffnet sich nicht.'); });
    const dlg = await t.lw(() => document.querySelector('.lw-dialog--kasten').innerText.replace(/\s+/g, ' ').trim());
    const dlgTreffer = (dlg.match(/\S*baustein\S*/gi) || []);
    if (dlgTreffer.length) schlecht.push('Dialog «' + dlgTreffer.join(', ') + '»');
    befunde.push('Dialog: ' + (dlgTreffer.length ? 'enthält «' + dlgTreffer.join(', ') + '»' : 'ohne «Baustein»'));
    await t.page.click('.lw-dialog--kasten button:has-text("Abbrechen")');
    await t.warte(() => !document.querySelector('.lw-dialog--kasten'), null, 10000);
    await kastenMenue(t);
    pruefe('Meldung Ausschneiden', await kastenAktion(t, '^(Kasten|Baustein) ausschneiden$'));
    await t.warte(() => document.querySelectorAll('#lw-seiten .lw-kasten').length === 1, null, 10000).catch(() => { throw lageFehler('Nach dem Ausschneiden bleibt nicht genau ein Kasten.'); });
    await kastenMenue(t);
    pruefe('Meldung Löschen', await kastenAktion(t, '^(Kasten|Baustein) löschen$'));
    // 5. Befehlstitel
    const titel = await t.lw(() => ['kasten.einfuegen', 'kasten.bearbeiten', 'kasten.kopieren', 'kasten.ausschneiden', 'kasten.einfuegen-kopie'].map(i => i + '=' + (LW.befehle[i] ? LW.befehle[i].titel : '(fehlt)')));
    titel.forEach(x => { if (BAUSTEIN.test(x)) schlecht.push('Befehlstitel ' + x); });
    befunde.push('Befehlstitel: ' + titel.join('; '));

    const ok = fehlt.length === 0 && alt.length === 0 && schlecht.length === 0;
    return { ok, text: 'Menü: ' + texte.filter(x => /kasten|baustein/i.test(x)).join(' | ') + ' (fehlt: ' + (fehlt.length ? fehlt.join(', ') : 'nichts') + '; mit «Baustein»: ' + alt.length + '); mit «Baustein» ausserdem: '
      + (schlecht.length ? schlecht.join('; ').slice(0, 330) : 'nichts') + ' [Messung: ' + befunde.join(' ; ').slice(0, 520) + ']' };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-5 ================= */
async function u3b_5(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-5');
  try {
    await editorOeffnen(t, null);
    await t.page.click('#lw-bo-reiter-einfuegen').catch(() => { throw lageFehler('Band-Reiter «Einfügen» nicht anklickbar.'); });
    await t.warte(() => { const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]'); return !!b && b.getBoundingClientRect().width > 0; }, null, 10000)
      .catch(() => { throw lageFehler('Der Band-Knopf zu autotext.einfuegen ist im Reiter «Einfügen» nicht sichtbar.'); });
    const m = await t.lw(() => {
      const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]');
      const ids = ['autotext.einfuegen', 'autotext.zeigen'];
      return { text: b.textContent.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label') || '', tipp: b.getAttribute('data-tipp') || '', taste: b.getAttribute('data-taste') || '',
        reg: ids.map(i => i + (LW.befehle[i] ? '' : ' FEHLT')).filter(x => / FEHLT/.test(x)),
        gruppe: Array.prototype.map.call(document.querySelectorAll('#lw-band [data-befehl="kasten.einfuegen"], #lw-band [data-funktion="W30"]'), e => e.textContent.replace(/\s+/g, ' ').trim()) };
    });
    const alt = [m.text, m.aria, m.tipp].filter(x => /textbaustein/i.test(x));
    const ok = m.text === 'Textkürzel' && alt.length === 0 && m.taste === 'TB' && m.reg.length === 0;
    return { ok, text: 'Knopf autotext.einfuegen: Text «' + m.text + '» (erwartet «Textkürzel»), aria-label «' + m.aria + '», Tipp «' + m.tipp + '», Taste «' + m.taste + '» (erwartet TB); «Textbaustein» noch an: ' + alt.length
      + '; nicht registriert: ' + (m.reg.length ? m.reg.join(', ') : 'nichts') + '; Nachbarn im Band: ' + m.gruppe.join(', ') };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-5b ================= */
async function u3b_5b(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-5b');
  try {
    // Präsentation anlegen wie pruef-a1a.js (A1a-4): LW.neu(…, 'praesentation')
    await t.lw(() => LW.neu('U3b Folien', 'praesentation'));
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'), null, 30000)
      .catch(() => { throw lageFehler('Präsentation lässt sich nicht anlegen.'); });
    await t.page.click('#lw-bo-reiter-einfuegen').catch(() => { throw lageFehler('Band-Reiter «Einfügen» der Präsentation nicht anklickbar.'); });
    await t.warte(() => { const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]'); return !!b && b.getBoundingClientRect().width > 0; }, null, 10000)
      .catch(() => { throw lageFehler('Der Band-Knopf zu autotext.einfuegen ist im Präsentations-Band (Reiter «Einfügen») nicht sichtbar.'); });
    const m = await t.lw(() => {
      const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]');
      const txt = e => e.textContent.replace(/\s+/g, ' ').trim();
      // alle Texte, die zu autotext.* sichtbar sind: Knopf im Band (Text, aria-label, Tipp, title), Befehlstitel in LW.befehle, Band-Daten der Befehlsliste (LW.BAND_TEILE, 14-band.js)
      const titel = Object.keys(LW.befehle).filter(i => /^autotext\./.test(i)).map(i => i + '=' + LW.befehle[i].titel);
      const bandTeile = [];
      (LW.BAND_TEILE || []).forEach(r => (r.teile || []).forEach(x => { if (x && typeof x.b === 'string' && /^autotext\./.test(x.b)) bandTeile.push(x.b + ': ' + ['kurz', 'name', 'tipp'].map(k => x[k]).filter(v => typeof v === 'string').join(' | ')); }));
      const knoepfe = Array.prototype.map.call(document.querySelectorAll('#lw-band [data-befehl^="autotext."]'), e => e.getAttribute('data-befehl') + ': ' + [txt(e), e.getAttribute('aria-label'), e.getAttribute('data-tipp'), e.getAttribute('title')].filter(Boolean).join(' | '));
      return { art: LW.zustand.doc.art, text: txt(b), aria: b.getAttribute('aria-label') || '', tipp: b.getAttribute('data-tipp') || '', taste: b.getAttribute('data-taste') || '',
        reg: ['autotext.einfuegen', 'autotext.zeigen'].filter(i => !LW.befehle[i]), titel, bandTeile, knoepfe };
    });
    const alt = [].concat(m.text, m.aria, m.tipp, m.titel, m.bandTeile, m.knoepfe).filter(x => /textbaustein/i.test(x));
    const ok = m.art === 'praesentation' && m.text === 'Textkürzel' && alt.length === 0 && m.taste === 'TB' && m.reg.length === 0;
    return { ok, text: 'Präsentations-Band: Knopf autotext.einfuegen Text «' + m.text + '» (erwartet «Textkürzel»), aria-label «' + m.aria + '», Tipp «' + m.tipp + '», Taste «' + m.taste + '» (erwartet TB); Befehlstitel ['
      + m.titel.join('; ') + ']; Band-Daten [' + m.bandTeile.join('; ').slice(0, 260) + ']; mit «Textbaustein»: ' + alt.length + (alt.length ? ' (z. B. ' + alt[0].slice(0, 80) + ')' : '')
      + '; nicht registriert: ' + (m.reg.length ? m.reg.join(', ') : 'nichts') };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-6 ================= */
async function u3b_6(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-6');
  try {
    const IDS = ['kasten.einfuegen', 'kasten.bearbeiten', 'kasten.kopieren', 'kasten.ausschneiden', 'kasten.einfuegen-kopie', 'bausteine.zeigen', 'baustein.speichern'];
    const r = await t.lw(ids => ids.map(i => ({ id: i, da: !!(LW.befehle && LW.befehle[i] && typeof LW.befehle[i].ausfuehren === 'function') })), IDS);
    const fehlt = r.filter(x => !x.da).map(x => x.id);
    return { ok: fehlt.length === 0, text: (r.length - fehlt.length) + ' von ' + r.length + ' Befehlen registriert; es fehlt: ' + (fehlt.length ? fehlt.join(', ') : 'nichts') };
  } finally { await t.ctx.close(); }
}

/* ================= U3b-7 ================= */
async function u3b_7(browser, z) {
  const t = await oeffne(browser, z.url, 'U3b-7');
  try {
    const TEXT = 'Probe U3b Baustein';
    await editorOeffnen(t, TEXT);
    await t.page.click('#lw-seiten .lw-seite p[data-block]');
    await t.lw(() => LW.fuehreAus('baustein.speichern'));
    await t.warte(() => document.querySelector('.lw-dialog input.lw-eingabe'), null, 10000).catch(() => { throw lageFehler('Der Dialog zum Sichern des Bausteins öffnet sich nicht.'); });
    const name = 'U3b-Probe';
    await t.page.fill('.lw-dialog input.lw-eingabe', name);
    await t.page.click('.lw-dialog button:has-text("Sichern")');
    // gesichert, sobald die Sammlung den Baustein führt
    // synchrone Bedingung (ein Promise gilt in waitForFunction sofort als erfüllt): Abfrage im Hintergrund, Ergebnis in window.__u3bGesichert
    await t.lw(() => { window.__u3bGesichert = false; });
    const gesichert = await t.warte(n => { LW.bausteine.laden().then(s => { window.__u3bGesichert = s.liste.some(b => b.name === n); }); return window.__u3bGesichert === true; }, name, 15000).then(() => true, () => false);
    if (!gesichert) return { ok: false, text: 'Der Baustein «' + name + '» steht nach «Sichern» nicht in der Sammlung (LW.bausteine.laden)' };
    await t.lw(() => LW.fuehreAus('bausteine.zeigen'));
    await t.warte(n => Array.prototype.some.call(document.querySelectorAll('.lw-bs-eintrag[data-fest="nein"]'), e => e.textContent.indexOf(n) >= 0), name, 10000)
      .catch(() => { throw lageFehler('Der Baustein «' + name + '» erscheint nicht im Dialog «Bausteine».'); });
    await t.lw(n => {
      const e = Array.prototype.filter.call(document.querySelectorAll('.lw-bs-eintrag[data-fest="nein"]'), x => x.textContent.indexOf(n) >= 0)[0];
      e.querySelector('[data-aktion="einfuegen"]').setAttribute('data-u3b-ziel', '1');
    }, name);
    await t.page.click('[data-u3b-ziel]');
    const n2 = await t.warte(tx => {
      const ps = Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-seite p[data-block]'), p => p.textContent === tx);
      return ps.length >= 2;
    }, TEXT, 10000).then(() => true, () => false);
    const anzahl = await t.lw(tx => Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-seite p[data-block]'), p => p.textContent === tx).length, TEXT);
    return { ok: n2 && anzahl === 2, text: 'Baustein «' + name + '» gesichert und eingefügt: Der Text «' + TEXT + '» steht ' + anzahl + '× im Dokument (erwartet 2)' };
  } finally { await t.ctx.close(); }
}

/* ---------- Lauf ---------- */
const KRITERIEN = [
  ['U3b-1', 'SOLL-03', '#lw-panel hat aria-label «Rechte Leiste»; jeder sichtbare Reiter hat einen Namen', u3b_1],
  ['U3b-2', 'SOLL-03', 'Breite von #lw-panel 190 px beim Start, 7 Reiter', u3b_2],
  ['U3b-3', 'SOLL-04', 'Segment-Knöpfe in der Leiste >= 12 px, Segment ohne Überlauf (Absatz und Seitenformat)', u3b_3],
  ['U3b-4', 'UX-04', 'Kasten: Kontextmenü und Meldungen ohne «Baustein»', u3b_4],
  ['U3b-5', 'UX-04', 'Band-Knopf «Textkürzel» statt «Textbaustein», Befehl und Taste TB bleiben', u3b_5],
  ['U3b-5b', 'UX-04', 'Präsentations-Band: Knopf «Textkürzel», Befehlstitel autotext.* ohne «Textbaustein»', u3b_5b],
  ['U3b-6', 'UX-04', 'Befehls-IDs aus 59-kasten.js und 57-bausteine.js weiter registriert', u3b_6],
  ['U3b-7', 'UX-04', 'Baustein lässt sich sichern und einfügen', u3b_7]
];
(async () => {
  const t0 = Date.now();
  let z, browser, rot = 0, absturz = false;
  try {
    z = await ziel();
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    const t = await oeffne(browser, z.url, 'Start');   // lädt die Seite überhaupt?
    await t.ctx.close();
  } catch (e) { console.log('ABBRUCH: Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300)); try { if (browser) await browser.close(); } catch (x) { /* zu */ } try { if (z) z.close(); } catch (x) { /* zu */ } process.exit(2); }
  console.log('Prüfung U3b (Begriffe «Kasten», «Baustein», «Textkürzel» und rechte Leiste) gegen ' + z.bau);
  const nur = process.env.LW_NUR ? process.env.LW_NUR.split(',').map(s => s.trim()) : null;
  const liste = KRITERIEN.filter(k => !nur || nur.indexOf(k[0]) >= 0);
  for (const [id, fund, titel, fn] of liste) {
    const s = Date.now();
    let r;
    try { r = await fn(browser, z); }
    catch (e) {
      const m = String(e && e.message || e).split('\n')[0].slice(0, 300), lage = /^Lage nicht hergestellt/.test(m);
      if (/Target (page, context or browser has been )?closed|Browser has been closed|browser has disconnected/i.test(m)) absturz = true;
      r = { ok: false, text: m + (lage ? ' (nicht gemessen)' : ' (Prüfung abgebrochen)') };
    }
    if (!r.ok) rot++;
    console.log((r.ok ? 'ok   ' : 'ROT  ') + id + ' ' + fund + ' ' + titel + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
  }
  // Zusatzzeile: Seitenfehler über den ganzen Lauf (geht ins Ergebnis ein)
  const jsOk = JS_FEHLER.length === 0;
  if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U3b-JS ' + (jsOk ? '0 pageerror über den ganzen Lauf' : JS_FEHLER.length + ' pageerror über den ganzen Lauf: ' + JS_FEHLER.slice(0, 3).join(' || ')));
  const gesamt = liste.length + 1;
  try { await browser.close(); } catch (e) { /* zu */ } z.close();
  const code = absturz ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gesamt + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gesamt + ' Prüfzeilen ROT' : 'PRÜFUNG GESCHEITERT: Browser abgestürzt')
    + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

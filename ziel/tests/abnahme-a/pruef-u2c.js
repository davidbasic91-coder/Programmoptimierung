// Abnahmeprüfung von A für Paket U2c (docs/SPEC-runde-2.md, Abschnitt «Paket U2c: Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen»):
// die neun Ja/Nein-Prüfkriterien am gebauten Programm. Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten.
// Exit 0 = alle grün, 1 = mindestens eines ROT (auch «Lage nicht hergestellt»), 2 = Prüfung selbst gescheitert (Programm nicht ladbar, Browser startet nicht).
//
// Aufruf:  LW_KEIN_BAU=1 node pruef-u2c.js <pfad>/neu/index.html     (Playwright; falls require('playwright') scheitert: NODE_PATH=/opt/node-tools/node_modules)
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL: prüft das Programm unter dieser Adresse
//   (dann ist Kriterium U2c-9, das den Quelltext liest, nicht prüfbar und zählt ROT).
//   Die Datei wird über einen eigenen kleinen HTTP-Server ausgeliefert (der Ordner daneben mit lib/ und schriften/).
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_KEIN_BAU=1, LW_NUR=U2c-3 (nur dieses Kriterium; mehrere mit Komma),
//   LW_BASIS_LEISTEN=46,124,28 (Höhe von #lw-kopf, #lw-band, #lw-status vor dem Paket; Vorgabe siehe BASIS_LEISTEN).
// Nichts wird installiert oder im Repo verändert. Jedes Kriterium läuft in einem eigenen Browser-Kontext (leerer localStorage, leere Bibliothek).
// Auf Zustände wird mit waitForFunction gewartet. Feste Zeiten gibt es nur in U2c-8: Dort wird die Höhe der Leisten alle 100 ms abgetastet, bis sie dreimal
// hintereinander gleich ist (höchstens 40 Takte); einen Zustand, auf den sich warten liesse, gibt es für «Band hat fertig gezeichnet» nicht.
//
// Die Prüfzeilen (SPEC-Reihenfolge) und wie jede gemessen wird:
//  U2c-1  SOLL-07  Neues Dokument, Reiter «Formatvorlagen» geöffnet. Grün = in #lw-panel-inhalt gibt es eine Überschrift «Zeichenvorlagen» und dahinter (bis zur
//                  nächsten Überschrift) bedienbare Einträge «Betont», «Hervorgehoben» und «Keine».
//  U2c-2  SOLL-07  Absatz «Hallo Welt» (über LW.aendern gesetzt), das Wort «Hallo» markiert (DOM-Range im Editor), echter Mausklick auf den Eintrag «Betont».
//                  Grün = im Editor steht <span data-zv="z-betont">Hallo</span> und der Rückgängig-Zähler (LW.verlaufStand().rueck) ist um genau 1 gestiegen;
//                  danach Wort wieder markiert, Klick auf «Keine»: kein span[data-zv] mehr, Zähler wieder um genau 1 gestiegen.
//  U2c-3  SOLL-07  Absatz «Hallo Welt», nur Schreibmarke (zusammengeklappte Range), Klick auf «Betont». Grün = Dokument-JSON (ohne «geaendert») und Rückgängig-Zähler
//                  unverändert, kein span[data-zv] im Editor, und ein Hinweis erscheint (neues Element .lw-toast in #lw-toasts).
//  U2c-4  UX-06    Dialog «Neues Dokument» (LW.fuehreAus('dokument.neu'), Breite 520). Grün = am Knopf [data-knopf="vorlage-vorschau"] ist scrollWidth <= clientWidth.
//  U2c-5  UX-07    Reiter «Formatvorlagen»: die Liste der Absatzvorlagen hat berechnet max-height «none» und overflow-y nicht «auto»; die Liste im Dialog
//                  «Sichern und Fassungen» (.lw-dialog--fassungen .lw-fv-liste) hat weiter max-height 240px.
//  U2c-6  SOLL-04  Berechnete font-size >= 12px an .lw-bo-zahl-btn, #lw-lineal-v, .lw-ueb-marke, .lw-ani-marke, .lw-aufnahme-marke.
//  U2c-7  SOLL-05  Klickfläche >= 24 x 24 px an den 10 Elementen aus Schritt 5 (.lw-bo-teil-pfeil, .lw-bo-groesse-pfeil, .lw-bo-zahl-btn, .lw-sz-pfeil, .lw-st-regler,
//                  .lw-bereiche-teiler, .lw-fluss-plus, .lw-lpd-griff, .lw-lineal-einzug, .lw-zs-griff).
//  U2c-8  (Ziel 6) Höhe von #lw-kopf, #lw-band, #lw-status gegenüber der Messung vor dem Paket (BASIS_LEISTEN) um höchstens 2 px verändert.
//  U2c-JS Zusatzzeile am Schluss (zählt für den Exit-Code): 0 pageerror über alle Kriterien des Laufs, mit den ersten drei Fehlertexten.
//  U2c-9  SOLL-04  «git grep "font-size:(8|9|10|11)px" ziel/src/css» zeigt keine der Stellen aus Schritt 4 mehr (Prüfung im Quelltext des geprüften Programms).
//
// ANNAHMEN (die SPEC legt die künftige Oberfläche nicht fest; nach dem Bau anpassen, falls anders):
//  - Der Abschnitt hat eine Überschrift (h2, h3, h4, summary, legend oder role=heading) mit dem Text «Zeichenvorlagen» (SPEC: «Abschnitt ‹Zeichenvorlagen›», analog zu
//    den h3 «Listen» und «Objektformate»). Die Einträge sind button, [role=option], [role=button] oder li, beginnen mit dem Namen («Betont», «Hervorgehoben», «Keine»;
//    der Eintrag darf eine Grössenangabe oder Ähnliches dahinter tragen) und stehen im DOM hinter der Überschrift und vor der nächsten Überschrift. Ist der Abschnitt
//    in einem zugeklappten <details>, wird es für den Test geöffnet.
//  - Die Absatzliste im Reiter wird über ihre Einträge (Attribut data-vorlage, heute .lw-fv-eintrag) und deren Elternelement gefunden, nicht über den Klassennamen,
//    weil die SPEC (Schritt 3) der Liste einen neuen Klassennamen gibt, ohne ihn zu nennen.
//  - Die Zeichenvorlagen-Einträge haben (wie die Absatzliste) mousedown.preventDefault, sodass die Markierung beim Klick bleibt. Das Skript klickt echt mit der Maus.
//  - Hinweis ohne Markierung = ein neuer Toast (.lw-toast in #lw-toasts), Wortlaut egal (heute meldet zeichenvorlage.setzen den Grund über ui.toast).
//  - U2c-6/U2c-7: Ein Element, das im Test sichtbar ist (Breite und Höhe > 0, im Fenster), wird am echten Element gemessen («echt»). Sonst (Lineal, Zuschnitt-Griffe, Lernpfad-
//    Griff, Fluss-Plus, Marken auf der Seite, Zahlenknöpfe im zugeklappten Band) wird ein Muster-Element mit denselben Klassen an der passenden Stelle eingefügt
//    («Muster»); gemessen wird also die CSS-Regel, nicht die Lage im Programm. Zusatzklassen: Lineal-Griff mit --erste, Zuschnitt-Griff mit data-griff="nw".
//    Die Klickfläche wird nicht aus width/height gelesen, sondern mit document.elementFromPoint abgetastet (Schritt 0,5 px, waagrecht und senkrecht durch die Mitte):
//    gezählt wird, was das Element selbst oder seine Kinder und Pseudoelemente (::before) trifft. Damit zählt die unsichtbare ::before-Fläche (Muster 13d-ketten.css) mit.
//  - U2c-8: «vorher» ist als feste Messung eingetragen (BASIS_LEISTEN, gemessen am Stand vor dem Paket bei Fenster 1440 x 900, Dokument offen, Reiter «Start» des Bands).
//    Die Zahlen hängen von den Schriften und der Fensterhöhe des Rechners ab; auf dem Mac gegebenenfalls mit LW_BASIS_LEISTEN neu setzen (vor dem Paket messen).
//  - U2c-9: Gelesen wird der Quelltext im Ordner ziel/src/css, der zwei Ordner über der index.html liegt (…/ziel/neu/index.html), sonst dieses Repo. Zusätzlich zur
//    Schreibweise «font-size:Npx» der SPEC wird die Kurzschrift «font: … Npx» geprüft, weil .lw-ueb-marke, .lw-ani-marke und .lw-aufnahme-marke heute so gesetzt sind
//    (der buchstäbliche git-grep der SPEC fände diese drei nicht).
//
// Grenzen (nicht geprüft) und «manuell»:
//  - Nicht geprüft: Aussehen der Zeichenvorlagen in ihrer eigenen Darstellung (SPEC Ziel 1 «in ihrer eigenen Darstellung»), Reihenfolge der Einträge, eigene (nicht
//    eingebaute) Zeichenvorlagen in der Liste, Tastaturbedienung der Einträge, Verhalten mit mehrfacher Markierung oder in Tabellen, Lernpfad-Text (dort sperrt der Befehl).
//  - Nicht geprüft: dass der Klick auf «Keine» bei einem Wort ohne Zeichenvorlage nichts tut; dass PDF/Word/PPT die Zeichenvorlage tragen (Paket ändert die Exporte nicht).
//  - U2c-5: Der Dialog «Sichern und Fassungen» wird nur im Zustand «leere Liste» gemessen (die Regel gilt für die Klasse, nicht für den Inhalt).
//  - U2c-6/U2c-7 mit Muster-Elementen messen die Regel, nicht die Lage. Ob die grössere Klickfläche andere Bedienelemente verdeckt (Überlappung zweier 24-px-Flächen),
//    zeigt nur die echte Messung bei den sichtbaren Elementen.
//  - U2c-8 vergleicht mit einer festen Zahl und hängt vom Rechner ab; Leisten in anderen Reitern des Bands, in schmalen Fenstern (Umbruch) und im Präsentationsmodus
//    sind nicht gemessen. MANUELL (Mac, einmal vor der Freigabe): Band, Kopf und Statusleiste vorher/nachher nebeneinander ansehen; die 24-px-Flächen in Schnellzugriff,
//    Schriftgrössenfeld und Statusleiste mit der Maus treffen; Lineal-Einzüge, Zuschnitt-Griffe und Fluss-Plus an einem Beispieldokument ziehen.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(ZIEL, '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* Höhe von #lw-kopf, #lw-band, #lw-status vor dem Paket (px), gemessen am Stand main im Zustand der Prüfung U2c-8. */
const BASIS_LEISTEN = (process.env.LW_BASIS_LEISTEN || '46,124,28').split(',').map(Number);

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
let QUELLORT = null;   // Wurzel des Checkouts, dessen ziel/src/css gelesen wird (U2c-9); null bei URL
async function ziel() {
  const arg = process.argv[2];
  if (arg && /^https?:\/\//.test(arg)) return { url: arg, close() {}, bau: 'URL ' + arg };
  let wurzel, name = 'index.html', bau;
  if (arg) {
    const f = path.resolve(arg);
    if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
    const r = path.resolve(wurzel, '..', '..');
    if (fs.existsSync(path.join(r, 'ziel', 'src', 'css'))) QUELLORT = r;
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; QUELLORT = REPO; }
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* Alle Seitenfehler (pageerror) über den ganzen Lauf, aus allen Browser-Kontexten; Auswertung in der Zeile «U2c-JS» am Schluss. */
const SEITENFEHLER = [];
/* ---------- Seite öffnen (eigener Browser-Kontext je Kriterium) ---------- */
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 400); t.jsFehler.push(x); SEITENFEHLER.push(x); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  return t;
}
const LAGE = 'Lage nicht hergestellt: ';
function lageFehler(s) { return new Error(LAGE + s); }

/* Neues Dokument (Art «dokument») im Editor; optional ein Absatz mit Text. */
async function editorOeffnen(t, text) {
  await t.lw(() => LW.neu('U2c', 'dokument'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('.lw-seite p[data-block]'), null, 25000)
    .catch(() => { throw lageFehler('Neues Dokument liess sich nicht im Editor öffnen.'); });
  if (text != null) {
    await t.lw(tx => LW.aendern('Text setzen', function (d) {
      const r = d.seiten[0].rahmen.filter(x => x.story)[0], st = d.stories[r.story];
      st.bloecke[0].html = tx;
    }), text);
    await t.warte(tx => { const p = document.querySelector('.lw-seite p[data-block]'); return !!p && p.textContent === tx; }, text, 10000)
      .catch(() => { throw lageFehler('Der Text «' + text + '» steht nicht im Editor.'); });
  }
}
async function reiterOeffnen(t, name) {
  const ok = await t.lw(n => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#lw-panel-reiter button, #lw-panel-reiter [role=tab]'))
      .filter(e => e.getAttribute('aria-label') === n || e.textContent.trim() === n)[0];
    if (!b) return false; b.click(); return true;
  }, name);
  if (!ok) throw lageFehler('Reiter «' + name + '» nicht gefunden.');
  await t.warte(n => { const i = document.getElementById('lw-panel-inhalt'); const h = i && i.querySelector('h2'); return !!h && h.textContent.trim() === n; }, name, 10000)
    .catch(() => { throw lageFehler('Reiter «' + name + '» zeigt seinen Inhalt nicht.'); });
}

/* Im Reiter: den Eintrag einer Zeichenvorlage hinter der Überschrift «Zeichenvorlagen» finden und mit data-u2c-ziel kennzeichnen. Gibt Beschreibung zurück. */
function FINDE_ZV(name) {
  const panel = document.getElementById('lw-panel-inhalt');
  Array.prototype.forEach.call(document.querySelectorAll('[data-u2c-ziel]'), e => e.removeAttribute('data-u2c-ziel'));
  if (!panel) return { fehlt: 'kein #lw-panel-inhalt' };
  const KOPF = 'h1,h2,h3,h4,summary,legend,[role=heading]';
  const koepfe = Array.prototype.slice.call(panel.querySelectorAll(KOPF));
  const kopf = koepfe.filter(e => /^zeichenvorlagen$/i.test(e.textContent.trim()))[0];
  if (!kopf) return { fehlt: 'keine Überschrift «Zeichenvorlagen» im Reiter (Überschriften: ' + koepfe.map(e => e.textContent.trim()).join(' / ') + ')' };
  const det = kopf.closest('details'); if (det && !det.open) det.open = true;
  const alle = Array.prototype.slice.call(panel.querySelectorAll('*'));
  let i = alle.indexOf(kopf) + 1;
  for (; i < alle.length; i++) {
    const e = alle[i];
    if (kopf.contains(e)) continue;
    if (e.matches(KOPF) && !kopf.contains(e)) break;   // nächster Abschnitt
    if (e.matches('button,[role=option],[role=button],li') && e.textContent.trim().toLowerCase().indexOf(name.toLowerCase()) === 0) {
      e.setAttribute('data-u2c-ziel', '1'); e.scrollIntoView({ block: 'center' });
      return { ok: true, text: e.textContent.trim().slice(0, 40) };
    }
  }
  return { fehlt: 'Eintrag «' + name + '» nicht hinter der Überschrift «Zeichenvorlagen»' };
}
const ziel1 = (t, name) => t.lw(FINDE_ZV, name);
/* Eintrag finden und echt anklicken. Das Panel zeichnet sich nach Änderungen der Markierung neu; darum bei abgelöstem Element bis zu 6 Versuche. */
async function klickeZv(t, name) {
  let e = null;
  for (let v = 0; v < 6; v++) {
    e = await ziel1(t, name);
    if (!e.ok) { await t.page.waitForFunction(new Function('n', 'return (' + FINDE_ZV.toString() + ')(n).ok === true'), name, { timeout: 1500, polling: 50 }).catch(() => {}); continue; }
    try { await t.page.click('[data-u2c-ziel]', { timeout: 1500 }); return e; } catch (x) { e = { fehlt: 'Klick auf «' + name + '» gescheitert: ' + String(x.message).split('\n')[0].slice(0, 100) }; }
  }
  return e;
}

/* Markierung im Editor setzen: Text von von bis bis im ersten Textknoten des Absatzes oder der Spanne; zusammengeklappt, wenn von === bis. */
function MARKIERE(a) {
  const p = document.querySelector('.lw-seite p[data-block]');
  const rahmen = p.closest('[contenteditable]'); if (rahmen && rahmen.focus) rahmen.focus();
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n = w.nextNode();
  if (!n) return false;
  const r = document.createRange(); r.setStart(n, a.von); r.setEnd(n, a.bis);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  return true;
}
/* Modell ohne wechselnde Felder, als Text */
const MODELL = () => { const d = JSON.parse(JSON.stringify(LW.zustand.doc)); delete d.geaendert; return JSON.stringify(d); };
const VERLAUF = () => LW.verlaufStand().rueck;
const ZV_SPANS = () => Array.prototype.map.call(document.querySelectorAll('#lw-seiten .lw-seite span[data-zv]'), e => e.getAttribute('data-zv') + ':' + e.textContent);

/* ================= U2c-1 ================= */
async function u2c_1(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, null);
    await reiterOeffnen(t, 'Formatvorlagen');
    const r = {};
    for (const n of ['Betont', 'Hervorgehoben', 'Keine']) r[n] = await ziel1(t, n);
    const fehlt = Object.keys(r).filter(n => !r[n].ok);
    return { ok: fehlt.length === 0, text: fehlt.length ? 'fehlt: ' + fehlt.map(n => '«' + n + '» (' + r[n].fehlt + ')').join('; ').slice(0, 300) : 'Abschnitt «Zeichenvorlagen» mit «Betont», «Hervorgehoben», «Keine»' };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-2 ================= */
async function u2c_2(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, 'Hallo Welt');
    await reiterOeffnen(t, 'Formatvorlagen');
    const vor = await t.lw(VERLAUF);
    if (!await t.lw(MARKIERE, { von: 0, bis: 5 })) throw lageFehler('Wort liess sich nicht markieren.');
    const e1 = await klickeZv(t, 'Betont'); if (!e1.ok) return { ok: false, text: e1.fehlt };
    const spans = await t.lw(ZV_SPANS), n1 = await t.lw(VERLAUF);
    const setzen = spans.length === 1 && spans[0] === 'z-betont:Hallo' && n1 === vor + 1;
    // zweite Hälfte: Wort wieder markieren (die Spanne ist jetzt der erste Textknoten), «Keine»
    await t.lw(MARKIERE, { von: 0, bis: 5 });
    const e2 = await klickeZv(t, 'Keine'); if (!e2.ok) return { ok: false, text: 'Betont: Spans [' + spans.join(',') + '], Schritte ' + vor + ' -> ' + n1 + '; ' + e2.fehlt };
    const spans2 = await t.lw(ZV_SPANS), n2 = await t.lw(VERLAUF);
    const weg = spans2.length === 0 && n2 === n1 + 1;
    return { ok: setzen && weg && t.jsFehler.length === 0,
      text: '«Betont»: ' + (spans.length ? spans.join(',') : 'kein span[data-zv]') + ', Schritte ' + vor + ' -> ' + n1 + ' (erwartet +1); «Keine»: ' + spans2.length + ' span[data-zv], Schritte ' + n1 + ' -> ' + n2 + ' (erwartet +1)' + (t.jsFehler.length ? '; JS-Fehler ' + t.jsFehler.length : '') };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-3 ================= */
async function u2c_3(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, 'Hallo Welt');
    await reiterOeffnen(t, 'Formatvorlagen');
    if (!await t.lw(MARKIERE, { von: 3, bis: 3 })) throw lageFehler('Schreibmarke liess sich nicht setzen.');
    const e = await ziel1(t, 'Betont'); if (!e.ok) return { ok: false, text: e.fehlt };
    const m0 = await t.lw(MODELL), n0 = await t.lw(VERLAUF);
    const toasts0 = await t.lw(() => document.querySelectorAll('#lw-toasts .lw-toast').length);
    const k = await klickeZv(t, 'Betont'); if (!k.ok) return { ok: false, text: k.fehlt };
    const hinweis = await t.warte(n => document.querySelectorAll('#lw-toasts .lw-toast').length > n, toasts0, 5000).then(() => true, () => false);
    const m1 = await t.lw(MODELL), n1 = await t.lw(VERLAUF), spans = await t.lw(ZV_SPANS);
    const text = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.trim()).join(' / ').slice(0, 100));
    return { ok: m0 === m1 && n0 === n1 && spans.length === 0 && hinweis && t.jsFehler.length === 0,
      text: 'Modell ' + (m0 === m1 ? 'unverändert' : 'VERÄNDERT') + ', Schritte ' + n0 + ' -> ' + n1 + ', span[data-zv] ' + spans.length + ', Hinweis ' + (hinweis ? '«' + text + '»' : 'keiner') };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-4 ================= */
async function u2c_4(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await t.lw(() => LW.fuehreAus('dokument.neu'));
    await t.warte(() => document.querySelector('[data-knopf="vorlage-vorschau"]'), null, 10000).catch(() => { throw lageFehler('Dialog «Neues Dokument» zeigt den Knopf «Mit Vorschau wählen …» nicht.'); });
    const m = await t.lw(() => {
      const k = document.querySelector('[data-knopf="vorlage-vorschau"]'), d = k.closest('.lw-dialog');
      return { cw: k.clientWidth, sw: k.scrollWidth, dialog: d ? Math.round(d.getBoundingClientRect().width) : null, text: k.textContent.trim() };
    });
    return { ok: m.sw <= m.cw, text: 'Knopf «' + m.text + '»: clientWidth ' + m.cw + ', scrollWidth ' + m.sw + ' (erwartet scrollWidth <= clientWidth); Dialogbreite ' + m.dialog };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-5 ================= */
async function u2c_5(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, null);
    await reiterOeffnen(t, 'Formatvorlagen');
    const reiter = await t.lw(() => {
      const e = document.querySelector('#lw-panel-inhalt [data-vorlage]'); if (!e) return null;
      const l = e.parentElement, c = getComputedStyle(l);
      return { klasse: l.className, maxH: c.maxHeight, ovY: c.overflowY, eintraege: l.querySelectorAll('[data-vorlage]').length };
    });
    if (!reiter) throw lageFehler('Im Reiter «Formatvorlagen» gibt es keine Einträge mit data-vorlage.');
    await t.lw(() => LW.fuehreAus('fassungen.zeigen'));
    await t.warte(() => document.querySelector('.lw-dialog--fassungen .lw-fv-liste'), null, 10000).catch(() => { throw lageFehler('Dialog «Sichern und Fassungen» zeigt keine Liste .lw-fv-liste.'); });
    const dlg = await t.lw(() => { const c = getComputedStyle(document.querySelector('.lw-dialog--fassungen .lw-fv-liste')); return { maxH: c.maxHeight, ovY: c.overflowY }; });
    const okReiter = reiter.maxH === 'none' && reiter.ovY !== 'auto', okDlg = dlg.maxH === '240px';
    return { ok: okReiter && okDlg,
      text: 'Reiter (Liste «' + reiter.klasse + '», ' + reiter.eintraege + ' Einträge): max-height ' + reiter.maxH + ', overflow-y ' + reiter.ovY + ' (erwartet none, nicht auto); Dialog Fassungen: max-height ' + dlg.maxH + ' (erwartet 240px)' };
  } finally { await t.ctx.close(); }
}

/* ---------- Muster-Elemente und Messung für U2c-6 und U2c-7 (läuft in der Seite) ---------- */
const MUSTER = [
  // [Name, Selektor für das echte Element, Aufbau des Musters]
  ['.lw-bo-teil-pfeil',    '.lw-bo-teil-pfeil',    { tag: 'button', klasse: 'lw-bo-teil-pfeil lw-w', text: '▾' }],
  ['.lw-bo-groesse-pfeil', '.lw-bo-groesse-pfeil', { tag: 'button', klasse: 'lw-bo-groesse-pfeil', text: '▾' }],
  ['.lw-bo-zahl-btn',      '.lw-bo-zahl-btn',      { tag: 'button', klasse: 'lw-bo-zahl-btn', text: '▲' }],
  ['.lw-sz-pfeil',         '.lw-sz-pfeil',         { tag: 'button', klasse: 'lw-sz-pfeil lw-w', text: '▾' }],
  ['.lw-st-regler',        '.lw-st-regler',        { tag: 'input', klasse: 'lw-st-regler', attr: { type: 'range' } }],
  ['.lw-bereiche-teiler',  '.lw-bereiche-teiler',  { tag: 'div', klasse: 'lw-bereiche-teiler', attr: { role: 'separator' } }],
  ['.lw-fluss-plus',       '.lw-fluss-plus',       { tag: 'button', klasse: 'lw-fluss-plus', text: '+' }],
  ['.lw-lpd-griff',        '.lw-lpd-griff',        { tag: 'div', klasse: 'lw-lpd-griff', text: '⠿', attr: { role: 'button' } }],
  ['.lw-lineal-einzug',    '.lw-lineal-einzug',    { tag: 'button', klasse: 'lw-lineal-einzug lw-lineal-einzug--erste' }],
  ['.lw-zs-griff',         '.lw-zs-griff',         { tag: 'button', klasse: 'lw-zs-griff', attr: { 'data-griff': 'nw' } }]
];
const SCHRIFT_MUSTER = [
  ['.lw-bo-zahl-btn',     '.lw-bo-zahl-btn',     { tag: 'button', klasse: 'lw-bo-zahl-btn', text: '▲' }],
  ['#lw-lineal-v',        '#lw-lineal-v',        { tag: 'div', id: 'lw-lineal-v', text: '10', ort: 'body' }],
  ['.lw-ueb-marke',       '.lw-ueb-marke',       { tag: 'div', klasse: 'lw-ueb-marke lw-beigabe', text: 'Üb', ort: 'seite' }],
  ['.lw-ani-marke',       '.lw-ani-marke',       { tag: 'div', klasse: 'lw-ani-marke lw-beigabe', text: 'An', ort: 'seite' }],
  ['.lw-aufnahme-marke',  '.lw-aufnahme-marke',  { tag: 'div', klasse: 'lw-aufnahme-marke lw-beigabe', text: 'Au', ort: 'seite' }]
];
/* Gibt je Eintrag { name, art: 'echt'|'Muster', ...Messwerte } zurück. modus: 'schrift' | 'flaeche'. */
function MESSE(a) {
  const liste = a.liste, modus = a.modus, aus = [], aufraeumen = [];
  function sichtbar(e) {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden';
  }
  function muster(m, i) {
    const e = document.createElement(m.tag);
    if (m.id) e.id = m.id;
    if (m.klasse) e.className = m.klasse;
    if (m.text) e.textContent = m.text;
    Object.keys(m.attr || {}).forEach(k => e.setAttribute(k, m.attr[k]));
    if (m.ort === 'seite') {
      const s = document.querySelector('.lw-seite'); if (!s) return null;
      s.appendChild(e); aufraeumen.push(e); return e;
    }
    if (m.ort === 'body') { document.body.appendChild(e); aufraeumen.push(e); return e; }
    const w = document.createElement('div');
    w.style.cssText = 'position:fixed;left:' + (20 + (i % 8) * 170) + 'px;top:' + (300 + Math.floor(i / 8) * 150) + 'px;width:160px;height:100px;z-index:2147483000;padding:40px;box-sizing:border-box';
    w.appendChild(e); document.body.appendChild(w); aufraeumen.push(w); return e;
  }
  function abtasten(e) {
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const trifft = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
    if (!trifft(cx, cy)) return { verdeckt: true, b: 0, h: 0 };
    const lauf = (dx, dy) => { let n = 0; while (n < 120 && trifft(cx + dx * 0.5 * (n + 1), cy + dy * 0.5 * (n + 1))) n++; return n * 0.5; };
    return { verdeckt: false, b: lauf(-1, 0) + lauf(1, 0) + 0.5, h: lauf(0, -1) + lauf(0, 1) + 0.5 };
  }
  liste.forEach((m, i) => {
    let e = Array.prototype.slice.call(document.querySelectorAll(m[1])).filter(sichtbar)[0], art = 'echt';
    if (!e) { e = muster(m[2], i); art = 'Muster'; }
    if (!e) { aus.push({ name: m[0], art: 'nicht messbar' }); return; }
    if (modus === 'schrift') { aus.push({ name: m[0], art, px: parseFloat(getComputedStyle(e).fontSize) }); return; }
    const f = abtasten(e), c = getComputedStyle(e);
    aus.push({ name: m[0], art, b: f.b, h: f.h, verdeckt: f.verdeckt, box: Math.round(e.getBoundingClientRect().width * 10) / 10 + 'x' + Math.round(e.getBoundingClientRect().height * 10) / 10 });
  });
  aufraeumen.forEach(e => e.remove());
  return aus;
}

/* ================= U2c-6 ================= */
async function u2c_6(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, null);
    const r = await t.lw(MESSE, { liste: SCHRIFT_MUSTER, modus: 'schrift' });
    const zu = r.filter(x => !(x.px >= 12));
    return { ok: zu.length === 0 && t.jsFehler.length === 0, text: r.map(x => x.name + ' ' + (x.px != null ? x.px + 'px' : x.art) + ' (' + x.art + ')').join('; ') + ' (erwartet je >= 12px)' };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-7 ================= */
async function u2c_7(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, null);
    const r = await t.lw(MESSE, { liste: MUSTER, modus: 'flaeche' });
    const zu = r.filter(x => x.verdeckt || x.b == null || x.b < 24 || x.h < 24);
    return { ok: zu.length === 0 && t.jsFehler.length === 0,
      text: r.map(x => x.name + ' ' + (x.b != null ? (x.verdeckt ? 'verdeckt' : x.b + 'x' + x.h) : x.art) + ' (' + x.art + ')').join('; ') + ' (erwartet je >= 24x24; zu klein: ' + zu.length + ')' };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-8 ================= */
async function u2c_8(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await editorOeffnen(t, null);
    await t.warte(() => document.querySelector('#lw-band') && document.querySelector('#lw-band').getBoundingClientRect().height > 0, null, 10000);
    // abwarten, bis die Höhen sich nicht mehr ändern (Band zeichnet sich nach dem Öffnen noch nach)
    const lies = () => t.lw(() => ['lw-kopf', 'lw-band', 'lw-status'].map(i => { const e = document.getElementById(i); return e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null; }));
    let h = await lies(), gleich = 0;
    for (let i = 0; i < 40 && gleich < 3; i++) { await t.page.waitForTimeout(100); const h2 = await lies(); gleich = JSON.stringify(h2) === JSON.stringify(h) ? gleich + 1 : 0; h = h2; }
    if (h.some(x => x == null)) throw lageFehler('#lw-kopf, #lw-band oder #lw-status fehlt.');
    const namen = ['#lw-kopf', '#lw-band', '#lw-status'];
    const abw = h.map((x, i) => Math.round((x - BASIS_LEISTEN[i]) * 10) / 10);
    return { ok: abw.every(d => Math.abs(d) <= 2), text: namen.map((n, i) => n + ' ' + h[i] + ' px (vorher ' + BASIS_LEISTEN[i] + ', Abweichung ' + (abw[i] > 0 ? '+' : '') + abw[i] + ')').join('; ') + ' (erlaubt höchstens 2 px)' };
  } finally { await t.ctx.close(); }
}

/* ================= U2c-9 (Quelltext, kein Browser) ================= */
async function u2c_9() {
  if (!QUELLORT) return { ok: false, text: LAGE + 'kein Quelltext-Ordner zum geprüften Programm gefunden (URL oder index.html ausserhalb von …/ziel/neu); nicht geprüft' + ' (nicht gemessen)' };
  const css = path.join(QUELLORT, 'ziel', 'src', 'css');
  const STELLEN = ['.lw-bo-zahl-btn', '#lw-lineal-v', '.lw-ueb-marke', '.lw-ani-marke', '.lw-aufnahme-marke'];
  // Leerzeichen um den Doppelpunkt erlaubt; «18px» und «0.9px» zählen nicht (Zahl nicht von Ziffer oder Punkt eingeleitet)
  const re1 = /font-size\s*:\s*(?<![\d.])(8|9|10|11)px\b/, re2 = /(?<![-\w])font\s*:[^;}]*?(?<![\d.])(8|9|10|11)px\b/;
  const treffer = [], buchstaeblich = [];
  fs.readdirSync(css).filter(f => /\.css$/.test(f)).sort().forEach(f => {
    // Kommentare durch Leerzeichen ersetzen (Zeilenumbrüche bleiben, damit die Zeilennummern stimmen), dann Regeln «Selektor { Deklarationen }» über beliebig viele Zeilen lesen
    const text = fs.readFileSync(path.join(css, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '));
    const zeile = off => text.slice(0, off).split('\n').length;
    const regel = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = regel.exec(text))) {
      const sel = m[1], deklar = m[2], start = m.index + sel.search(/\S/);
      const hit1 = re1.test(deklar), hit2 = re2.test(deklar);
      if (hit1) buchstaeblich.push(f + ':' + zeile(start));
      if (!hit1 && !hit2) continue;
      // nur Regeln, deren Selektorliste (auch über mehrere Zeilen, durch Komma getrennt) eine der Stellen aus Schritt 4 nennt (ganzer Klassen-/ID-Name)
      STELLEN.forEach(st => {
        const such = new RegExp(st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])');
        if (sel.split(',').some(x => such.test(x)) && treffer.indexOf(f + ':' + zeile(start) + ' ' + st) < 0) treffer.push(f + ':' + zeile(start) + ' ' + st + (hit1 ? '' : ' (Kurzschrift font:)'));
      });
    }
  });
  return { ok: treffer.length === 0, text: (treffer.length ? 'noch klein gesetzt: ' + treffer.join(', ') : 'keine der 5 Stellen aus Schritt 4 mehr unter 12 px')
    + '; zum Vergleich: buchstäblicher Treffer «font-size:(8|9|10|11)px» in ' + buchstaeblich.length + ' Zeilen von ziel/src/css; Quelle ' + css };
}

/* ---------- Lauf ---------- */
const KRITERIEN = [
  ['U2c-1', 'SOLL-07', 'Reiter «Formatvorlagen»: Abschnitt «Zeichenvorlagen» mit Betont, Hervorgehoben, Keine', u2c_1],
  ['U2c-2', 'SOLL-07', '«Betont» setzt span[data-zv="z-betont"], «Keine» entfernt es, je 1 Rückgängig-Schritt', u2c_2],
  ['U2c-3', 'SOLL-07', 'Ohne Markierung: Klick auf «Betont» ändert nichts und zeigt den Hinweis', u2c_3],
  ['U2c-4', 'UX-06', 'Dialog «Neues Dokument»: «Mit Vorschau wählen …» ohne Überlauf (scrollWidth <= clientWidth)', u2c_4],
  ['U2c-5', 'UX-07', 'Formatvorlagen-Liste im Reiter ohne max-height/overflow, Fassungen-Liste weiter 240px', u2c_5],
  ['U2c-6', 'SOLL-04', 'font-size >= 12px an den fünf Stellen aus Schritt 4', u2c_6],
  ['U2c-7', 'SOLL-05', 'Klickfläche >= 24 x 24 px an den zehn Elementen aus Schritt 5', u2c_7],
  ['U2c-8', 'Ziel 6', 'Leisten wachsen nicht (#lw-kopf, #lw-band, #lw-status höchstens +-2 px)', u2c_8],
  ['U2c-9', 'SOLL-04', 'Im Quelltext keine der Stellen aus Schritt 4 mehr unter 12 px (git-grep-Kriterium)', u2c_9]
];
(async () => {
  let z, browser, rot = 0, fehler = 0;
  try {
    z = await ziel();
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
  } catch (e) { console.log('ABBRUCH: Prüfung selbst gescheitert: ' + String(e && e.message || e).slice(0, 300)); process.exit(2); }
  console.log('Prüfung U2c (Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen) gegen ' + z.bau);
  const nur = process.env.LW_NUR ? process.env.LW_NUR.split(',').map(s => s.trim()) : null;
  const liste = KRITERIEN.filter(k => !nur || nur.indexOf(k[0]) >= 0);
  for (const [id, fund, titel, fn] of liste) {
    let r;
    try { r = await fn(browser, z); }
    catch (e) {
      const m = String(e && e.message || e).split('\n')[0].slice(0, 300), lage = /^Lage nicht hergestellt/.test(m);
      if (!lage) fehler++;
      r = { ok: false, text: m + (lage ? ' (nicht gemessen)' : ' (Prüfung abgebrochen)') };
    }
    if (!r.ok) rot++;
    console.log((r.ok ? 'ok   ' : 'ROT  ') + id + ' ' + fund + ' ' + titel + ' | ' + r.text);
  }
  await browser.close(); z.close();
  /* Zeile «JS»: kein pageerror über den ganzen Lauf (Massstab 3). Absichtlich provozierte Fehler gibt es in diesem Skript nicht. */
  const jsOk = SEITENFEHLER.length === 0;
  if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U2c-JS Massstab 3: 0 pageerror über den ganzen Lauf | ' + SEITENFEHLER.length + ' pageerror' + (SEITENFEHLER.length ? ': «' + SEITENFEHLER.slice(0, 3).map(x => x.split('\n')[0]).join('» / «') + '»' : ''));
  console.log(rot ? 'NICHT BESTANDEN: ' + rot + ' von ' + (liste.length + 1) + ' ROT' + (fehler ? ' (davon ' + fehler + ' mit abgebrochener Prüfung)' : '') : 'BESTANDEN: alle ' + (liste.length + 1) + ' Prüfzeilen grün');
  process.exit(rot ? 1 : 0);
})();

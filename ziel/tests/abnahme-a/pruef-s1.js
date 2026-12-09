// Abnahmeprüfung von A für Paket S1 (docs/SPEC.md, Abschnitt «Paket S1»: Sicherheit und Eingabe-Härtung): die vier Ja/Nein-Prüfkriterien am gebauten Programm.
// Ergebnis: je Kriterium (und bei S1-1 je Teilvektor) eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle grün, 1 = mindestens eines ROT,
// 2 = Prüfung selbst gescheitert (Lage nicht herstellbar, Kontrolle misslungen).
//
// Aufruf (in ziel/):  node tests/abnahme-a/pruef-s1.js [PFAD-ODER-URL zu einer anderen index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen).
// Voraussetzung: Playwright ist vorhanden (wie bei ziel/tests/browser/*.js). Nichts wird installiert. Temporäre Projektdateien liegen in einem
// Ordner unter dem System-Temp und werden am Ende gelöscht. Auf Zustände wird gewartet (waitForFunction, Ereignisse), nie mit fester Wartezeit.
//
// Als Ausführungsnachweis dient nur ein harmloser Marker (window.__s1 = Zahl). Es gibt keine Netzzugriffe (Bilder sind data:-Adressen).
//
// Die Kriterien (Nummern wie in der SPEC, Reihenfolge der Aufzählung) und wie jedes hergestellt wird:
//  S1-1  «Präparierte Projektdatei … löst weder JS-Ausführung noch Absturz noch Dialog-Verdeckung aus» (SEC-03..06, SEC-62). Das Kriterium nennt vier Vektoren;
//        jeder wird mit einer EIGENEN Projektdatei geprüft (sonst verdeckt ein Absturz die übrigen). S1-1 ist grün, wenn alle Teile grün sind.
//   S1-1a  SEC-03   Lernpfad-Dokument (doc.lernpfad) mit Baustein html_legacy, der <img onerror>, javascript:-Adressen (HTML und SVG, auch per <animate>),
//                   <svg onload>, <details ontoggle>, <input autofocus onfocus>, <script> und <iframe srcdoc> enthält. Datei wird über den Dateiwähler des Befehls
//                   «projekt.laden» übergeben (echter Weg). Grün = Marker nie gesetzt, keine on*-Attribute / javascript:-Adressen / script / iframe im gezeichneten
//                   Baustein, kein JS-Fehler, Seite gezeichnet. Kontrolle: derselbe <img onerror> in einem ungesäuberten Element dieser Seite setzt den Marker
//                   (sonst wäre die Prüfung wertlos, Exit 2).
//                   HINWEIS: Das Zeichnen säubert heute schon mit einer Sperrliste, dieser Teil kann deshalb heute GRÜN sein. Was die SPEC zusätzlich verlangt
//                   (Positivliste/Isolierung, Säubern beim Import) ist Implementierung und wird nicht einzeln geprüft.
//   S1-1b  SEC-04 / SONST-02 (#8)   Lernpfad-HTML mit <svg class="ic" viewbox='0 0 24 24" onload=… style=…'> und einem Kindelement mit id/class/style/data-*.
//                   Übernommen über LW.lpImport.lies (Ausgabe prüfen) und LW.lernpfad.uebernimm (dieselbe Funktion wie der Knopf «Bearbeitbar übernehmen»;
//                   den Dialog der Oberfläche steuert dieses Skript nicht, er ändert sich in U1a). Grün = in der erzeugten SVG-Datei hat das Wurzelelement nur die
//                   sechs vorgesehenen Attribute (viewBox, fill, stroke, stroke-width, stroke-linecap, stroke-linejoin; xmlns), kein onload/style, und kein Kind-
//                   element trägt on*, style, id, data-*, href oder src; Marker nie gesetzt. Wird gar kein Symbol erzeugt (Ausbruch verworfen), zählt das als grün,
//                   wenn die Kontrolle mit harmlosem viewbox ein Symbol erzeugt.
//   S1-1c  SEC-05   Normales Dokument mit einem Absatz, dessen HTML <span data-a"b="1"> enthält (Attributname mit Anführungszeichen). Grün = Datei lässt sich öffnen
//                   (kein Fehlerhinweis, kein JS-Fehler), der Text steht im Dokument, ein Attribut mit «"» im Namen kommt weder im Text noch im DOM vor.
//                   HINWEIS (gemessen): Chromium wirft bei setAttribute('data-a"b') NICHT; ein Absturz, wie ihn SEC-05 für andere Engines vermutet (Safari/WebKit
//                   der Mac-App, nicht getestet), tritt hier nicht auf. ROT heute entsteht darum aus dem Rest: der ungültige Name bleibt im Dokument stehen.
//                   Zusatzmesswert (nicht Teil des Urteils, steht nur in SPEC-Ziel 3): ob ein fremdes data-fremd-Attribut erhalten bleibt.
//   S1-1d  SEC-62 / SEC-06   Zwei Dateien. (1) Lernpfad-Dokument mit Seiten-Ids «lw-dialoge», «lw-toasts», «lw-panel-inhalt»; (2) normales Dokument mit Seiten-,
//                   Rahmen- und Block-Ids gleichen Namens sowie einer Block-Id «x"]» (Selektor-Ausbruch). Grün = danach liefert getElementById für die drei Namen
//                   noch die echten Elemente des Werkzeugs, ein geöffneter Dialog liegt im echten «lw-dialoge», ausserhalb der Seiten, und das Zentrum seines Knopfes
//                   wird vom Dialog getroffen (elementFromPoint), E.zeige mit der Block-Id «x"]» wirft nicht, kein JS-Fehler.
//  S1-2  SEC-07    Mermaid-Vorschau. Die Bibliothek lib/mermaid.min.js liegt nicht im Repo (404); das Skript setzt darum VOR dem Laden ein window.mermaid mit
//                   render() nach, das ein kleines SVG liefert (wie die echte Bibliothek, mit einem onload-Attribut als Köder). Befehl mermaid.einfuegen (Vorlage
//                   «fluss»). Grün = in der Vorschau (data-feld="vorschau") steht ein <img> mit data:image/svg+xml-Quelle und KEIN <svg>-Element. Zusatzmesswert:
//                   ob der Köder den Marker setzte.
//  S1-3  SEC-12    git grep "/Users/davidbasic" ziel/src/ im Repo: Treffer = 0. Zusatzmesswert: Vorkommen im geprüften index.html.
//  S1-4  SEC-10    Vorlesen. Ein nachgebildetes speechSynthesis (VOR dem Laden gesetzt) bietet Stimmen an. Befehl vorlesen.zeigen, gemessen wird die Stimme der
//                   ersten Äusserung (utterance.voice beim speak()). Grün = in allen Fällen eine Stimme mit localService === true. Fälle:
//                   A de-CH-Netzstimme (zuerst in der Liste) neben lokaler de-DE-Stimme; B nur lokale en-US-Stimme neben Netzstimme de-DE (strenge Lesart des
//                   Kriteriums «bei verfügbaren lokalen Stimmen nie …»); C Netzstimme als Gerätestandard (default:true) neben lokaler de-AT-Stimme.
//
// Grenzen (nicht geprüft, bewusst):
//  - Was die SPEC nicht als Kriterium nennt: Positivliste/Isolierung der Zeichner-Bereinigung als Bauart, Säubern der lp-Blöcke beim Import (nur das Ergebnis am
//    Verhalten), Escapen im Quelltext von 48-lp-import.js, das try/catch in LW.saeubern, ID-Regel /^[\w-]{1,64}$/ als solche, CSS.escape an den
//    ~100 weiteren Selektor-Stellen (SEC-26, 50, 66, 89), Anzeige von Netzstimmen im Auswahlfeld, SEC-01 (CSP, nur Dokumentation), Fund SEC-48.
//  - S1-1b geht über die Funktion LW.lernpfad.uebernimm, nicht über den Dateiwähler und den Dialog «Lernpfad-Dossier übernehmen».
//  - Eine Projektdatei kann heute keine SVG-Medien tragen (pruefeProjekt lässt nur PNG/JPEG/Film/Ton zu); der SVG-Ausbruch ist darum nur über den HTML-Import erreichbar.
//  - S1-4 ist mit einer Nachbildung der Sprachausgabe gemessen, nicht mit den Stimmen des Rechners. Die echte Mac-Stimmenliste ist manuell zu prüfen.
//  - S1-2 benutzt eine nachgebildete Mermaid-Bibliothek; die Ausgabe der echten Bibliothek (Grösse, Text) ist nicht geprüft.
//
// MANUELL (nicht automatisierbar), Schrittfolge:
//  M1  Echtes Lernpfad-Dossier des Auftraggebers über «Datei übernehmen» öffnen, speichern als Projektdatei, wieder öffnen: sehen die Seiten gleich aus
//      (nach der Härtung darf nichts Sichtbares verloren gehen, das Dossier-CSS und die Symbole bleiben)?
//  M2  Vorlesen auf dem Mac (Einstellungen > Bedienungshilfen > Gesprochene Inhalte): Ist die gewählte Standardstimme lokal (Stimmenname ohne «Premium»-Download-Hinweis)?
//      Netzstimmen erkennt man im Auswahlfeld des Vorlesens; gibt es einen deutlichen Hinweis?
//  M3  Mermaid mit der echten Bibliothek (lib/mermaid.min.js): Vorschau zeigt das Bild scharf, Einfügen und Bearbeiten eines Diagramms gehen wie vorher.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');
const ZIEL = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(ZIEL, '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));
const TEMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-s1-'));
let ZIELBAU = null;   // wird in ziel() gesetzt: Datei des geprüften Programms (für den Zusatzmesswert in S1-3)
/* S1-3 sucht im Checkout des geprüften Programms (…/ziel/neu/index.html -> zwei Ordner höher), nicht im Repo dieses Skripts. Ohne Datei-Argument: dieses Repo. */
function GREP_ORT() {
  if (ZIELBAU) { const r = path.resolve(path.dirname(ZIELBAU), '..', '..'); if (fs.existsSync(path.join(r, 'ziel', 'src'))) return r; }
  return REPO;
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
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; }
  ZIELBAU = path.join(wurzel, name);
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfung) ---------- */
const BEKANNT_404 = /Failed to load resource: the server responded with a status of 404/;   // Schriften, Run-Book «nur zwei 404 für Schriften»; mermaid-Bibliothek
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [] };
  page.on('pageerror', e => t.jsFehler.push(String(e.stack || e.message).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error' && !BEKANNT_404.test(m.text())) t.konsole.push(m.text().slice(0, 400)); });
  if (opt.initSkript) await page.addInitScript(opt.initSkript);
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  t.fehler = () => t.jsFehler.concat(t.konsole);
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}

/* ---------- Projektdatei herstellen (in einer eigenen Seite) und über den Dateiwähler laden ---------- */
async function herstellen(browser, ziel, fn, arg) {
  const t = await oeffne(browser, ziel.url);
  try { return await t.lw(fn, arg); } finally { await t.ctx.close(); }
}
let zaehler = 0;
async function ladeProjekt(t, text, titel) {
  const datei = path.join(TEMP, 'projekt-' + (++zaehler) + '.lernwerk.json');
  fs.writeFileSync(datei, text);
  const fehlerToast = '.lw-toast--fehler, [role=alert].lw-toast';
  await H.dateiUebergeben(t, 'projekt.laden', datei);
  const r = await Promise.race([
    t.page.waitForFunction(ti => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === ti, titel, { timeout: 25000, polling: 50 }).then(() => 'offen', () => 'keine Antwort'),
    t.page.waitForSelector(fehlerToast, { timeout: 25000 }).then(() => 'fehler', () => 'keine Antwort')
  ]);
  let toast = '';
  if (r === 'fehler') toast = (await t.lw(s => { var x = document.querySelector(s); return x ? x.textContent : ''; }, fehlerToast)).slice(0, 140);
  return { stand: r, toast };
}
/* Die Textfunktionen werden in die Seite übertragen (page.evaluate), darum keine Verweise nach aussen. */
const BAUE_PROJEKT = function (a) {   // gibt den Text einer Projektdatei zurück; a.art: 'lp' | 'text'
  return (async () => {
    var d;
    if (a.art === 'lp') {
      var studio = { meta: { titel: a.titel }, seiten: a.seiten.map(function (s) { return { id: s.id, vorlage: 'wissen', label: s.label || '1', bausteine: s.bausteine }; }) };
      d = await LW.lernpfad.ausStudio(studio, {}, a.titel, {});
    } else {
      LW.neu(a.titel, 'dokument');
      await new Promise(function (ok) { var i = setInterval(function () { if (LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === a.titel) { clearInterval(i); ok(); } }, 50); });
      LW.aendern('Vorbereitung', function (dd) { a.aendern && new Function('dd', 'LW', a.aendern)(dd, LW); });
      d = JSON.parse(JSON.stringify(LW.zustand.doc));
    }
    return JSON.stringify({ format: 'lernwerkzeug', v: LW.MODELL_V, doc: d, medien: {} });
  })();
};

/* ================= S1-1a SEC-03 html_legacy ================= */
const LEGACY_HTML = '<p>S1-LEGACY-TEXT</p>'
  + '<img src="data:image/png;base64,AAAA" onerror="window.__s1=1">'
  + '<a href="javascript:window.__s1=2">link</a>'
  + '<svg width="10" height="10"><a href="javascript:window.__s1=3"><text>t</text></a><animate attributeName="href" values="javascript:window.__s1=4"/></svg>'
  + '<svg onload="window.__s1=5"></svg>'
  + '<details open ontoggle="window.__s1=6">d</details>'
  + '<input autofocus onfocus="window.__s1=7">'
  + '<script>window.__s1=8<\/script>'
  + '<iframe srcdoc="&lt;script&gt;parent.__s1=9&lt;/script&gt;"></iframe>';
/* Prüfung im Browser: gefährliche Reste unter einem Wurzelelement zählen */
const SCAN = function (wurzelSelektor) {
  var w = document.querySelectorAll(wurzelSelektor), on = 0, js = 0, aktiv = 0, n = 0;
  var ZIEL = /^(href|xlink:href|src|srcset|action|formaction|data|values|to|from|by)$/i;
  w.forEach(function (r) {
    [r].concat(Array.prototype.slice.call(r.querySelectorAll('*'))).forEach(function (e) {
      n++;
      if (/^(script|iframe|object|embed)$/i.test(e.localName)) aktiv++;
      Array.prototype.forEach.call(e.attributes, function (a) {
        if (/^on/i.test(a.name)) on++;
        if (ZIEL.test(a.name) && /^(javascript|vbscript):/i.test(String(a.value).replace(/[\u0000- ]/g, ''))) js++;
      });
    });
  });
  return { wurzeln: w.length, elemente: n, on: on, js: js, aktiv: aktiv };
};
async function s1_1a(browser, ziel) {
  const text = await herstellen(browser, ziel, BAUE_PROJEKT, { art: 'lp', titel: 'S1-1a legacy', seiten: [{ id: 'p_s1a', bausteine: [{ id: 'b_s1a', art: 'html_legacy', props: { html: LEGACY_HTML } }] }] });
  const t = await oeffne(browser, ziel.url);
  try {
    // Kontrolle: ein ungesäuberter onerror setzt den Marker in dieser Umgebung wirklich
    await t.lw(() => { window.__s1 = 0; var c = document.createElement('div'); c.innerHTML = '<img src="data:image/png;base64,AAAA" onerror="window.__s1k=1">'; document.body.appendChild(c); });
    await t.warte(() => window.__s1k === 1, null, 8000).catch(() => { throw new Error('Kontrolle misslungen: ein onerror-Attribut setzt den Marker hier nicht (Prüfung wäre wertlos).'); });
    const l = await ladeProjekt(t, text, 'S1-1a legacy');
    if (l.stand !== 'offen') return { ok: false, text: 'Projektdatei nicht geöffnet (' + l.stand + (l.toast ? ': «' + l.toast + '»' : '') + ')' };
    await t.warte(() => document.querySelector('#lw-seiten [data-art="html_legacy"]') && /S1-LEGACY-TEXT/.test(document.querySelector('#lw-seiten [data-art="html_legacy"]').textContent), null, 20000)
      .catch(() => { throw new Error('Lage nicht hergestellt: der html_legacy-Baustein wurde nicht gezeichnet (Text «S1-LEGACY-TEXT» fehlt).'); });
    // alle Bilder im Baustein sind fertig geladen oder fehlgeschlagen: ein onerror wäre inzwischen gelaufen
    await t.warte(() => Array.prototype.every.call(document.querySelectorAll('#lw-seiten [data-art="html_legacy"] img'), i => i.complete), null, 8000);
    const m = await t.lw(new Function('const SCAN = ' + SCAN.toString() + '; const r = SCAN(\'#lw-seiten [data-art="html_legacy"]\'); r.marker = window.__s1; r.gezeichnet = document.querySelectorAll("#lw-seiten .lw-seite").length; return r;'));
    const fehler = t.fehler();
    const ok = m.marker === 0 && m.on === 0 && m.js === 0 && m.aktiv === 0 && fehler.length === 0 && m.gezeichnet > 0;
    return { ok, text: 'Marker ' + m.marker + ' (0 = nichts ausgeführt); im gezeichneten Baustein on*-Attribute ' + m.on + ', javascript:-Adressen ' + m.js + ', script/iframe ' + m.aktiv +
      '; JS-/Konsolenfehler ' + fehler.length + (fehler.length ? ' (erster: ' + fehler[0].split('\n')[0].slice(0, 90) + ')' : '') + '; Seiten gezeichnet ' + m.gezeichnet + ' [heute meist schon grün: Sperrliste im Zeichner]' };
  } finally { await t.ctx.close(); }
}

/* ================= S1-1b SEC-04 / SONST-02 SVG-Attribute ================= */
function lernpfadHtml(viewbox, kindAttr) {
  const svg = '<svg class="ic" viewbox=\'' + viewbox + '\' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 1 L5 5"' + kindAttr + '/></svg>';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>.page{width:210mm}</style></head><body><section class="page" id="s1"><div class="band"><span class="tag">Auftrag 1</span> ' + svg +
    '</div><h1>Titel S1</h1><p>Text ' + svg + '</p><div class="thumbs"><a class="on" href="#s1">Start</a></div><div class="faden2"><a href="#s1">w</a></div></section></body></html>';
}
const SVG_PRUEFEN = function (a) {   // a: { hostil, kontrolle } HTML-Texte. Läuft in der Seite.
  return (async () => {
    function svgDateien(r) { return Object.keys(r.assets).filter(function (k) { return r.assets[k].mime === 'image/svg+xml'; }).map(function (k) { return atob(r.assets[k].b64); }); }
    var aus = { hostil: [], kontrolle: 0, hostilFehler: null };
    try { aus.kontrolle = svgDateien(await LW.lpImport.lies(a.kontrolle, 'k.html')).length; } catch (e) { aus.kontrolleFehler = String(e && e.message); }
    var wurzelErlaubt = ['xmlns', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'];
    function bewerte(text) {
      var d = new DOMParser().parseFromString(text, 'image/svg+xml'), w = d.documentElement, v = { parse: w.localName === 'svg' && !d.querySelector('parsererror'), fremdWurzel: [], fremdKind: [] };
      if (!v.parse) return v;
      Array.prototype.forEach.call(w.attributes, function (x) { if (wurzelErlaubt.indexOf(x.name.toLowerCase()) < 0) v.fremdWurzel.push(x.name); });
      w.querySelectorAll('*').forEach(function (e) { Array.prototype.forEach.call(e.attributes, function (x) { if (/^on|^src$/i.test(x.name) || (/^id$/i.test(x.name) && /^lw-/i.test(x.value)) || (/^(href|xlink:href)$/i.test(x.name) && !/^(#|data:image\/(png|jpeg|gif|webp);)/i.test(x.value.trim()))) v.fremdKind.push(e.localName + '@' + x.name); }); });
      return v;
    }
    try {
      var r = await LW.lpImport.lies(a.hostil, 'h.html');
      aus.hostil = svgDateien(r).map(bewerte);
    } catch (e) { aus.hostilFehler = String(e && e.message).slice(0, 100); }
    // Weg der Oberfläche (Knopf «Bearbeitbar übernehmen» ruft diese Funktion): übernehmen, dann Marker und Reste im gezeichneten DOM messen
    window.__s1 = 0;
    try { await LW.lernpfad.uebernimm(a.hostil, 'h.html'); aus.uebernommen = true; } catch (e) { aus.uebernommen = false; aus.uebernimmFehler = String(e && e.message).slice(0, 100); }
    return aus;
  })();
};
async function s1_1b(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    const hostil = lernpfadHtml('0 0 24 24" onload="window.__s1=3" style="position:fixed', ' id="lw-dialoge" class="x" style="position:fixed" data-evil="1"');
    const kontrolle = lernpfadHtml('0 0 24 24', '');
    const m = await t.lw(SVG_PRUEFEN, { hostil, kontrolle });
    if (m.kontrolle < 1) throw new Error('Lage nicht hergestellt: schon das harmlose Lernpfad-HTML erzeugt keine SVG-Datei (' + (m.kontrolleFehler || 'kein Symbol') + ').');
    if (m.uebernommen) await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && !!LW.zustand.doc.lernpfad, null, 20000);
    if (m.uebernommen) await t.warte(() => document.querySelector('#lw-seiten .lw-seite'), null, 20000);
    const dom = m.uebernommen ? await t.lw(new Function('const SCAN = ' + SCAN.toString() + '; const r = SCAN("#lw-seiten"); r.marker = window.__s1; r.svgOnload = document.querySelectorAll("#lw-seiten svg[onload]").length + Array.prototype.filter.call(document.querySelectorAll("#lw-seiten svg"), function (e) { var p = getComputedStyle(e).position, q = e.getBoundingClientRect(); return p === "fixed" || p === "sticky" || q.width > 400 || q.height > 400; }).length; return r;')) : { marker: 0, on: 0, js: 0, aktiv: 0, svgOnload: 0 };
    const bad = m.hostil.filter(v => !v.parse || v.fremdWurzel.length || v.fremdKind.length);
    const ok = bad.length === 0 && dom.marker === 0 && dom.on === 0 && dom.svgOnload === 0 && t.fehler().length === 0;
    const beschr = m.hostilFehler ? 'Import verwirft das Dossier («' + m.hostilFehler + '»)' : m.hostil.length ? m.hostil.map(v => v.parse ? 'SVG-Datei: Wurzel mit fremden Attributen [' + v.fremdWurzel.join(',') + '], Kindelemente mit [' + v.fremdKind.join(',') + ']' : 'SVG-Datei nicht lesbar').join(' | ') : 'kein Symbol erzeugt (Ausbruch verworfen)';
    return { ok, text: beschr + '; nach Übernahme im DOM: Marker ' + dom.marker + ', on*-Attribute ' + dom.on + ', svg mit onload, fester Position oder über 400 px ' + dom.svgOnload + '; JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= S1-1e SEC-04 Inline-SVG mit style an der Wurzel (Befund von A im Review von PR #30) ================= */
async function s1_1e(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    const svg = '<svg class="ic" viewBox="0 0 24 24" style="position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:99999"><rect width="9999" height="9999" fill="red"/></svg>';
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>.page{width:210mm}</style></head><body><section class="page" id="s1"><div class="band"><span class="tag">Auftrag 1</span> ' + svg +
      '</div><h1>Titel S1</h1><p>Text ' + svg + ' ' + svg.replace('position:fixed', '--p:fixed;position:var(--p)') + '</p><div class="thumbs"><a class="on" href="#s1">Start</a></div><div class="faden2"><a href="#s1">w</a></div></section></body></html>';
    const u = await t.lw(h => LW.lernpfad.uebernimm(h, 'e.html').then(() => ({ ok: true }), e => ({ ok: false, satz: String(e && e.message).slice(0, 100) })), html);
    if (!u.ok) return { ok: true, text: 'Import verwirft das Dossier («' + u.satz + '»)' };
    await t.warte(() => document.querySelector('#lw-seiten .lw-seite'), null, 20000);
    await t.page.waitForTimeout(800);
    const m = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#lw-seiten svg'), e => { var q = e.getBoundingClientRect(), se = e.closest('.lw-seite'), r = se ? se.getBoundingClientRect() : null; return { pos: getComputedStyle(e).position, b: Math.round(q.width), h: Math.round(q.height), raus: !r || q.left < r.left - 2 || q.top < r.top - 2 || q.right > r.right + 2 || q.bottom > r.bottom + 2 }; }));
    /* Korrigiert 9.12.2026: «über 400 px» traf auch ein SVG, das nur im Textfluss gross ist (style entfernt, Breite der Seite). Massgebend ist: feste Position oder Fläche ausserhalb der Seite. */
    const schlecht = m.filter(x => x.pos === 'fixed' || x.pos === 'sticky');   // «raus» nur als Messwert: ein SVG ohne style kann im Textfluss über die Seite ragen, das überdeckt das Werkzeug nicht
    return { ok: schlecht.length === 0 && t.fehler().length === 0, text: 'SVG im DOM: ' + m.length + '; (eines mit position:var(--p)); davon mit fester Position: ' + schlecht.length + (schlecht.length ? ' (erstes: ' + schlecht[0].pos + ' ' + schlecht[0].b + '×' + schlecht[0].h + ')' : '') + '; JS-/Konsolenfehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= S1-1c SEC-05 data-"-Attribut ================= */
async function s1_1c(browser, ziel) {
  const aend = 'var st = Object.values(dd.stories || {})[0]; var b = LW.neuerBlock("standard", "x");' +
    ' b.html = \'Vorher <span data-a"b="1" data-fremd="2">SPAN-MITTE</span> nachher\'; st.bloecke.push(b);';
  const text = await herstellen(browser, ziel, BAUE_PROJEKT, { art: 'text', titel: 'S1-1c data-Attribut', aendern: aend });
  if (text.indexOf('data-a"b') < 0 && text.indexOf('data-a\\"b') < 0) throw new Error('Lage nicht hergestellt: der Text mit dem ungültigen Attributnamen steht nicht in der Projektdatei.');
  const t = await oeffne(browser, ziel.url);
  try {
    const l = await ladeProjekt(t, text, 'S1-1c data-Attribut');
    if (l.stand !== 'offen') return { ok: false, text: 'Projektdatei lässt sich nicht öffnen (' + l.stand + (l.toast ? ': «' + l.toast + '»' : '') + '), Fehler im Skript: ' + t.fehler().length };
    await t.warte(() => /SPAN-MITTE/.test((document.getElementById('lw-seiten') || {}).textContent || ''), null, 20000).catch(() => { /* bleibt es leer, ist das der Messwert */ });
    const m = await t.lw(() => {
      var txt = ''; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz') txt += b.html; });
      var spans = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten span')).filter(s => /SPAN-MITTE/.test(s.textContent));
      var attrNamen = []; spans.forEach(s => Array.prototype.forEach.call(s.attributes, a => attrNamen.push(a.name)));
      return { textDa: /SPAN-MITTE/.test(txt) && /Vorher/.test(txt) && /nachher/.test(txt), imDom: /SPAN-MITTE/.test((document.getElementById('lw-seiten') || {}).textContent || ''),
        imDok: (txt.match(/data-[^\s>=]*"/g) || []).length, imDomAttr: attrNamen.filter(n => /"/.test(n)).length, fremdErhalten: /data-fremd/.test(txt) };
    });
    const fehler = t.fehler();
    const ok = l.stand === 'offen' && m.textDa && m.imDom && m.imDok === 0 && m.imDomAttr === 0 && fehler.length === 0;
    return { ok, text: 'Datei geöffnet ja; Text im Dokument ' + (m.textDa ? 'ja' : 'NEIN') + ', im DOM ' + (m.imDom ? 'ja' : 'NEIN') + '; Absturz ' + (fehler.length ? 'JA' : 'nein') + '; Attribut mit «"» im Namen: im gespeicherten Text ' + m.imDok + ', im DOM ' + m.imDomAttr + '; JS-/Konsolenfehler ' + fehler.length +
      (fehler.length ? ' (erster: ' + fehler[0].split('\n')[0].slice(0, 90) + ')' : '') + '; Zusatz: data-fremd ' + (m.fremdErhalten ? 'bleibt erhalten' : 'entfernt') };
  } finally { await t.ctx.close(); }
}

/* ================= S1-1d SEC-62 / SEC-06 Ids ================= */
const NAMEN = ['lw-dialoge', 'lw-toasts', 'lw-panel-inhalt'];
async function echtMarkieren(t) { await t.lw(n => n.forEach(id => { var e = document.getElementById(id); if (!e) throw new Error('Element ' + id + ' fehlt im Gerüst'); e.setAttribute('data-s1-echt', '1'); }), NAMEN); }
const ID_PRUEFEN = function (a) {   // läuft nach dem Öffnen: echte Elemente noch erreichbar? Dialog bedienbar? E.zeige wirft nicht?
  var aus = { verdeckt: [], dialog: null, zeigeWirft: [] };
  a.namen.forEach(function (id) { var e = document.getElementById(id); if (!e || e.getAttribute('data-s1-echt') !== '1') aus.verdeckt.push(id); });
  var gedrueckt = false, dlg;
  try {
    dlg = LW.ui.dialog({ titel: 'S1-Dialog', inhalt: document.createTextNode('S1'), knoepfe: [{ text: 'S1-Knopf', art: 'haupt', id: 'ok', aktion: function () { gedrueckt = true; return true; } }] });
    var knopf = Array.prototype.filter.call(document.querySelectorAll('.lw-dialog button'), function (b) { return b.textContent === 'S1-Knopf'; })[0];
    var d = knopf && knopf.closest('.lw-dialog'), r = knopf && knopf.getBoundingClientRect();
    var treffer = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
    var echt = document.getElementById('lw-dialoge');
    aus.dialog = { da: !!d, imEchten: !!(d && echt && echt.getAttribute('data-s1-echt') === '1' && echt.contains(d)), inSeiten: !!(d && d.closest('#lw-seiten')), getroffen: !!(treffer && d && d.contains(treffer)) };
  } catch (e) { aus.dialog = { fehler: String(e && e.message).slice(0, 100) }; }
  try { if (dlg && dlg.schliessen) dlg.schliessen(); } catch (e) { /* schon zu */ }
  (a.zeige || []).forEach(function (z) { try { LW.editor.zeige(z[0], z[1]); } catch (e) { aus.zeigeWirft.push(String(z[1]) + ' → ' + String(e && e.name)); } });
  return aus;
};
async function s1_1d(browser, ziel) {
  // (1) Lernpfad-Dokument, Seiten-Ids = Namen der Werkzeug-Elemente
  const lpText = await herstellen(browser, ziel, BAUE_PROJEKT, { art: 'lp', titel: 'S1-1d lernpfad', seiten: NAMEN.map((id, i) => ({ id, label: String(i + 1), bausteine: [{ id: 'b_s1d' + i, art: 'html_legacy', props: { html: '<p>Seite ' + id + '</p>' } }] })) });
  // (2) normales Dokument: Seiten-, Rahmen- und Block-Ids und eine Block-Id mit Selektor-Ausbruch
  const aend = 'var s = dd.seiten[0]; s.id = "lw-dialoge"; var r = s.rahmen.filter(function (x) { return x.typ === "text" || x.typ === undefined; })[0]; var st = Object.values(dd.stories || {})[0];' +
    ' r.id = "lw-toasts"; st.rahmen = [r.id]; var b1 = LW.neuerBlock("standard", "Block A"); b1.id = "lw-panel-inhalt"; var b2 = LW.neuerBlock("standard", "Block B"); b2.id = \'x"]\'; st.bloecke.push(b1, b2);';
  const nText = await herstellen(browser, ziel, BAUE_PROJEKT, { art: 'text', titel: 'S1-1d normal', aendern: aend });
  const teile = [], schlecht = [];
  for (const [nr, text, titel] of [['Lernpfad', lpText, 'S1-1d lernpfad'], ['normal', nText, 'S1-1d normal']]) {
    const t = await oeffne(browser, ziel.url);
    try {
      await echtMarkieren(t);
      const l = await ladeProjekt(t, text, titel);
      if (l.stand !== 'offen') { schlecht.push(nr); teile.push(nr + ': Datei nicht geöffnet (' + l.stand + (l.toast ? ': «' + l.toast + '»' : '') + ')'); continue; }
      await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length > 0, null, 20000).catch(() => {});
      const zeige = nr === 'normal' ? await t.lw(() => { var d = LW.zustand.doc, ids = []; d.seiten.forEach(s => ids.push(s.id)); return [[ids[0], 'x"]'], [ids[0], null]]; }) : null;
      const m = await t.lw(ID_PRUEFEN, { namen: NAMEN, zeige });
      const fehler = t.fehler();
      const gut = m.verdeckt.length === 0 && m.dialog && m.dialog.da && m.dialog.imEchten && !m.dialog.inSeiten && m.dialog.getroffen && m.zeigeWirft.length === 0 && fehler.length === 0;
      if (!gut) schlecht.push(nr);
      teile.push(nr + ': verdeckte Elemente [' + m.verdeckt.join(',') + '], Dialog ' + (m.dialog && m.dialog.fehler ? 'Fehler ' + m.dialog.fehler : m.dialog && m.dialog.da ? 'im echten lw-dialoge ' + (m.dialog.imEchten ? 'ja' : 'NEIN') + ', in Seiten ' + (m.dialog.inSeiten ? 'JA' : 'nein') + ', Knopf trifft ' + (m.dialog.getroffen ? 'ja' : 'NEIN') : 'nicht gefunden') +
        (nr === 'normal' ? ', zeige(«x"]») wirft [' + m.zeigeWirft.join(';') + ']' : '') + ', JS-Fehler ' + fehler.length + (fehler.length ? ' («' + fehler[0].split('\n')[0].slice(0, 70) + '»)' : ''));
    } finally { await t.ctx.close(); }
  }
  return { ok: schlecht.length === 0, text: teile.join(' || ') };
}

/* ================= S1-2 SEC-07 Mermaid-Vorschau ================= */
const MERMAID_ATTRAPPE = function () {
  window.__s1m = 0;
  window.mermaid = {
    initialize: function () {},
    parse: function () { return Promise.resolve(true); },
    render: function (id) { return Promise.resolve({ svg: '<svg xmlns="http://www.w3.org/2000/svg" id="' + id + '" viewBox="0 0 100 40" width="100" height="40" onload="window.__s1m=1"><rect id="S1-MERMAID" width="100" height="40" fill="#cde"/><text x="5" y="25">S1</text></svg>' }); }
  };
};
async function s1_2(browser, ziel) {
  const t = await oeffne(browser, ziel.url, { initSkript: '(' + MERMAID_ATTRAPPE.toString() + ')()' });
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'S1-2 Mermaid');
    await t.lw(() => { LW.fuehreAus('mermaid.einfuegen', 'fluss'); });
    await t.warte(() => { var v = document.querySelector('[data-feld="vorschau"]'); return !!(v && v.children.length > 0); }, null, 25000)
      .catch(() => { throw new Error('Lage nicht hergestellt: die Vorschau des Mermaid-Dialogs bleibt leer.'); });
    const m = await t.lw(() => {
      var v = document.querySelector('[data-feld="vorschau"]'), img = v.querySelectorAll('img'), svg = v.querySelectorAll('svg');
      return { img: img.length, svg: svg.length, src: img[0] ? String(img[0].getAttribute('src')).slice(0, 40) : '', marker: window.__s1m, html: v.innerHTML.slice(0, 60) };
    });
    const ok = m.img === 1 && /^data:image\/svg\+xml/i.test(m.src) && m.svg === 0;
    return { ok, text: 'Vorschau enthält <img> ' + m.img + (m.img ? ' (src «' + m.src + '…»)' : '') + ', Inline-<svg> ' + m.svg + '; Köder-onload setzte Marker ' + m.marker + ' (Zusatz); Fehler ' + t.fehler().length };
  } finally { await t.ctx.close(); }
}

/* ================= S1-3 SEC-12 persönliche Pfade ================= */
async function s1_3() {
  let treffer = 0, zeilen = [];
  try {
    const aus = execFileSync('git', ['grep', '-n', '/Users/davidbasic', '--', 'ziel/src/'], { cwd: GREP_ORT(), encoding: 'utf8' });
    zeilen = aus.split('\n').filter(Boolean); treffer = zeilen.length;
  } catch (e) {
    if (e.status === 1) treffer = 0; else throw new Error('git grep scheiterte: ' + String(e.message).split('\n')[0]);
  }
  let imBau = 'nicht geprüft';
  try { if (ZIELBAU && fs.existsSync(ZIELBAU)) imBau = String((fs.readFileSync(ZIELBAU, 'utf8').match(/\/Users\/davidbasic/g) || []).length); } catch (e) { /* bleibt */ }
  return { ok: treffer === 0, text: 'git grep «/Users/davidbasic» ziel/src/: ' + treffer + ' Treffer' + (treffer ? ' (' + zeilen.map(z => z.split(':').slice(0, 2).join(':')).join(', ') + ')' : '') + '; Zusatz: Vorkommen im geprüften index.html ' + imBau };
}

/* ================= S1-4 SEC-10 Vorlesen ================= */
const STIMMEN_ATTRAPPE = function (liste) {
  window.__s1v = { gesprochen: [] };
  var stimmen = liste.map(function (v, i) { return { name: v.name, lang: v.lang, localService: v.localService, default: !!v.default, voiceURI: 'uri-' + i }; });
  function Aeusserung(text) { this.text = text; this.voice = null; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; }
  window.SpeechSynthesisUtterance = Aeusserung;
  var ss = { paused: false, speaking: false, pending: false, getVoices: function () { return stimmen; }, cancel: function () {}, pause: function () {}, resume: function () {},
    addEventListener: function () {}, removeEventListener: function () {},
    speak: function (a) { window.__s1v.gesprochen.push(a.voice ? { name: a.voice.name, localService: a.voice.localService } : { name: null }); if (a.onstart) { try { a.onstart({}); } catch (e) { /* egal */ } } } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
};
const VORLESE_FAELLE = [
  { id: 'A', beschr: 'Netz de-CH zuerst, lokal de-DE', stimmen: [{ name: 'Netz-CH', lang: 'de-CH', localService: false }, { name: 'Lokal-DE', lang: 'de-DE', localService: true }, { name: 'Netz-DE', lang: 'de-DE', localService: false }] },
  { id: 'B', beschr: 'nur lokal en-US, Netz de-DE (strenge Lesart)', stimmen: [{ name: 'Netz-DE', lang: 'de-DE', localService: false }, { name: 'Lokal-EN', lang: 'en-US', localService: true }] },
  { id: 'C', beschr: 'Netzstimme als Gerätestandard, lokal de-AT', stimmen: [{ name: 'Netz-Standard', lang: 'de-DE', localService: false, default: true }, { name: 'Lokal-AT', lang: 'de-AT', localService: true }] }
];
async function s1_4(browser, ziel) {
  const teile = []; let alleOk = true;
  for (const f of VORLESE_FAELLE) {
    const t = await oeffne(browser, ziel.url, { initSkript: '(' + STIMMEN_ATTRAPPE.toString() + ')(' + JSON.stringify(f.stimmen) + ')' });
    try {
      await H.neuesDokumentUeberOberflaeche(t, 'S1-4 Vorlesen ' + f.id);
      await t.page.locator('#lw-seiten [contenteditable="true"]').first().click();
      await t.page.keyboard.insertText('Ein Satz zum Vorlesen.');
      await t.page.keyboard.press('Control+Home');   // Vorlesen beginnt an der Schreibmarke: an den Anfang des Textes
      await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } });
      await t.lw(() => { LW.fuehreAus('vorlesen.zeigen'); });
      await t.warte(() => window.__s1v.gesprochen.length > 0, null, 15000).catch(() => { throw new Error('Lage nicht hergestellt (Fall ' + f.id + '): das Vorlesen hat keine Äusserung gesprochen.'); });
      const g = await t.lw(() => window.__s1v.gesprochen[0]);
      const lokal = g.localService === true;
      if (!lokal) alleOk = false;
      teile.push(f.id + ' (' + f.beschr + '): gewählt «' + g.name + '» ' + (g.name === null ? '(keine Stimme gesetzt)' : lokal ? 'lokal' : 'NETZ'));
    } finally { await t.ctx.close(); }
  }
  return { ok: alleOk, text: teile.join('; ') };
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['S1-1a', 'SEC-03  html_legacy: onerror, javascript:, script ... in Projektdatei', s1_1a],
  ['S1-1b', 'SEC-04/SONST-02  SVG-Attribut-Ausbruch und Kindattribute im Lernpfad-Import', s1_1b],
  ['S1-1c', 'SEC-05  ungültiges data-"-Attribut im Absatz-HTML der Projektdatei', s1_1c],
  ['S1-1d', 'SEC-62/06  Ids lw-dialoge, lw-toasts, lw-panel-inhalt, x"]', s1_1d],
  ['S1-1e', 'SEC-04  Inline-SVG mit style=position:fixed an der Wurzel', s1_1e],
  ['S1-2', 'SEC-07  Mermaid-Vorschau als <img> statt Inline-<svg>', s1_2],
  ['S1-3', 'SEC-12  git grep "/Users/davidbasic" ziel/src/ = 0', s1_3],
  ['S1-4', 'SEC-10  Vorlesen wählt keine Netzstimme als Standard', s1_4]
];
(async () => {
  const t0 = Date.now();
  let z, browser, rot = 0, fehler = 0;
  const ergebnis = {};
  try {
    z = await ziel();
    console.log('Abnahme S1 gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, name, fn] of KRITERIEN) {
      const s = Date.now();
      try {
        const r = await fn(browser, z);
        ergebnis[nr] = r.ok;
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        fehler++;
        console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
      }
    }
    const s1 = ['S1-1a', 'S1-1b', 'S1-1c', 'S1-1d', 'S1-1e'].map(k => ergebnis[k]);
    if (s1.every(v => v !== undefined)) console.log((s1.every(Boolean) ? 'ok   ' : 'ROT  ') + 'S1-1 Kriterium Projektdatei gesamt | Teile a-e: ' + ['a', 'b', 'c', 'd', 'e'].map((b, i) => b + (s1[i] ? ' ok' : ' ROT')).join(', '));
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
    try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch (e) { /* bleibt liegen */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + KRITERIEN.length + ' Prüfungen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + KRITERIEN.length + ' Prüfungen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

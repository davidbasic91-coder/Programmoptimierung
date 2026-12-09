// Abnahmeprüfung von A für Paket F2 (docs/SPEC.md, Abschnitt «Paket F2»): die Ja/Nein-Prüfkriterien am gebauten Programm.
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle grün, 1 = mindestens eines ROT, 2 = Prüfung selbst gescheitert.
//
// Aufruf (in ziel/):  node tests/abnahme-a/pruef-f2.js [PFAD-ODER-URL zu einer anderen index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen),
//   LW_OHNE_ORDNER=1 (lib/ und schriften/ in ALLEN Kriterien nicht ausliefern, wie bei ziel/tests/hilfen.js),
//   LW_NUR=F2-4 (nur dieses Kriterium; mehrere mit Komma).
// Voraussetzung: Playwright ist vorhanden. Nichts wird installiert oder verändert, das Programm läuft nur im Browser.
//
// Geprüft wird Verhalten am Dokumentzustand und an der Oberfläche, nicht die Umsetzung. Auf Zustände wird gewartet (waitForFunction), nie mit
// Playwright-waitForTimeout. «Ruhe» (Zahl bleibt eine Weile gleich) wird in der Seite mit einem Zeitgeber gemessen, weil die Statuszeile erst
// 300 ms nach einer Änderung neu gezählt wird.
//
// Die Kriterien (Nummern in der Reihenfolge der SPEC) und wie jedes hergestellt wird:
//  F2-1 BUG-12/NEU-02  Neues Dokument (Textfluss an), ein einziger Absatz mit genau 2400 Wörtern (läuft über mehrere Seiten, also «geteilt»: Fortsetzung
//                      mit Klasse lw-fortsetzung wird verlangt, sonst Exit 2), dazu ein Master-Element (doc.master.elemente) mit 4 Wörtern Text,
//                      das auf jeder Seite gezeichnet wird. Grün = Statuszeile (#lw-status-zaehler) meldet «2400 Wörter».
//  F2-2 SONST-Q05/UX-08 Neues Dokument, Schreibmarke in einen Absatz. (a) künstliches paste-Ereignis (ClipboardEvent mit DataTransfer, darin eine echte
//                      PNG-Datei, ohne HTML/Text), (b) künstliches drop-Ereignis (DragEvent mit DataTransfer, PNG-Datei) auf einen Seitenrahmen.
//                      Grün = beide Male kommt genau ein Bildblock im Dokument dazu UND ein Bild (img, naturalWidth > 0) ist in #lw-seiten sichtbar.
//  F2-3a SONST-Q06     Google-Docs-HTML (äusseres <b style="font-weight:normal" id="docs-internal-guid-…"> mit <p dir=ltr><span style=…>) als
//                      text/html in ein paste-Ereignis. Drei Absätze, in Absatz 3 steht ein einziges Wort bewusst fett (font-weight:700).
//                      Grün = die drei Texte stehen in drei getrennten Absätzen, in Absatz 1 und 2 ist kein Zeichen fett (berechnete Schriftstärke
//                      < 600 am gezeichneten Text), in Absatz 3 sind höchstens die Zeichen des einen fetten Wortes fett.
//  F2-3b SONST-Q17     Excel-HTML (Tabelle 3 Zeilen x 2 Spalten, xl-Klassen, mso-Stile, StartFragment) als text/html in ein paste-Ereignis.
//                      Grün = im gezeichneten Text (innerText) stehen alle 6 Zellen als eigene Wörter (kein «NameNote»).
//  F2-4 BUG-08         Neues Dokument, Reiter «Einfügen», Pfeil von «Ausfüllfelder». Jeder Eintrag des Menüs ausser «Alle Ausfüllfelder …» wird
//                      angeklickt. Grün = die vier Feldarten text, mehrzeilig, ankreuz, auswahl kommen je mindestens einmal als neuer Feldblock
//                      vor UND jeder dieser Einträge fügt tatsächlich ein Feld ein (kein toter Eintrag).
//  F2-5 BUG-16         Neue Präsentation mit 3 Folien. Alle Anfragen nach schriften/ werden mit 404 beantwortet (Ordner fehlt). Dialog «Handzettel»
//                      (Befehl handzettel.zeigen), «Als PDF speichern». Grün = ein Download kommt, PDFLib.PDFDocument.load liest ihn, mindestens
//                      1 Seite, kein Fehlerhinweis.
//  F2-6 BUG-03         Neues Dokument, Befehl mermaid.einfuegen mit Vorlage «fluss». Grün = die Vorschau zeigt ein SVG, «Einfügen» erzeugt einen
//                      Bildblock mit Feld mermaid, und es gab keine Anfrage mit Status 404 (ausser den bekannten Schriften-404, BUG-36).
//
// Zusatzzeilen (zählen NICHT für den Exit-Code, kein Ja/Nein-Kriterium der SPEC, nur Messwert):
//  Z-Q16   Ziel 3 «eingefügte Absätze erben nicht pauschal u1»: leerer Absatz mit Vorlage u1, Google-Docs-HTML einfügen; Absatz 2 und 3 dürfen nicht u1 sein.
//  Z-MM-o  Mermaid ohne lib/ (lib/ wird mit 404 beantwortet): rendert es trotzdem (eingebettet)? Sonst wird nur der Text der Vorschau ausgegeben (Zeile «info»).
//
// Umgebung und Abhängigkeit von lib/ und schriften/:
//  - Das Bauskript kopiert original/lib nach neu/lib; neu/schriften ist leer (nur .gitkeep). Die Schriften sind in neu/index.html eingebettet
//    (LW.holeDatei findet sie dort), ein fetch('schriften/…') findet sie NICHT. Darum ist F2-5 heute vom Ordner abhängig und wird absichtlich
//    mit gesperrtem schriften/ geprüft.
//  - mermaid.min.js liegt weder in original/lib noch in neu/lib (gelesen und mit ls geprüft). F2-6 hängt also davon ab, dass F2 die Datei bereitstellt
//    (eingebettet oder als lib/mermaid.min.js). Gewertet wird die Auslieferung wie gebaut (neu/ mit lib/); Z-MM-o zeigt, was ohne lib/ passiert.
//  - pdf.js (lib/pdfjs-*.min.js, BUG-17) wird hier nicht gebraucht: Das PDF aus F2-5 wird mit dem eingebetteten pdf-lib gelesen.
//
// Grenzen (nicht geprüft, bewusst) und «manuell»:
//  - Paste und Drop sind künstlich ausgelöste Ereignisse, nicht die echte Zwischenablage und kein echtes Ziehen aus dem Finder.
//    MANUELL (einmal vor der Freigabe, Mac): 1) Bildschirmfoto in die Zwischenablage (⌘⌃⇧4), im Editor in einen Absatz klicken, ⌘V → Bild steht im Text.
//    2) Eine PNG-Datei aus dem Finder auf eine Seite ziehen und loslassen → Bild steht im Text. 3) In Google Docs drei Absätze markieren, ⌘C, im
//    Lernwerkzeug ⌘V → keine fetten Absätze. 4) In Excel zwei Spalten markieren, ⌘C, ⌘V → Zellen getrennt.
//  - Das Google-Docs-Muster ist selbst gebaut (typische Form), nicht aus einer echten Zwischenablage; echtes Docs-HTML kann mehr Stile tragen.
//  - F2-1 prüft nur die Statuszeile, nicht den Dialog «Wörter und Zeichen» (zaehlen.zeigen) und nicht die Markierungszählung.
//  - F2-4 prüft die Einträge des Pfeilmenüs im Reiter «Einfügen», nicht den Hauptknopf «Ausfüllfelder» und nicht das Menü im Präsentationsband
//    (14f-band-praesentation.js hat keine Menüfunktion) und nicht den Inhalt des Dialogs, der nach dem Einfügen aufgeht.
//  - F2-5 prüft Gültigkeit und Seitenzahl des PDF, nicht das Aussehen (Schrift, Anordnung). Es prüft nicht, ob LW.pdf.schrift benutzt wird.
//  - F2-6 prüft Vorschau und Einfügen eines Beispiels (Flussdiagramm), nicht alle 17 Vorlagen und nicht die Grössenfrage («Grössenzuwachs akzeptabel»).
//  - Die Ziele 6 (Entscheid Grösse/Hinweis, im PR zu beziffern) und 7 (BUG-17, Hinweis bei fehlendem lib/pdfjs-*) haben kein Ja/Nein-Kriterium und werden
//    nicht gemessen. Manuell für BUG-17: Seite ohne lib/ ausliefern (LW_OHNE_ORDNER nicht nötig, einfach Ordner lib/ umbenennen), PDF-Werkstatt öffnen,
//    PDF laden → ein verständlicher Hinweis statt stillem Rückfall wird erwartet.
//  - Zusatzzeile Z-Q16 deutet die SPEC-Formulierung «erben nicht pauschal u1» eng (Absatz 2 und 3 sind nicht u1); das ist eine Annahme.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* ---------- Ziel: URL, Datei oder gebautes neu/index.html (wie pruef-k1.js) ---------- */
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

/* ---------- Seite öffnen (eigener Browser-Kontext je Kriterium) ----------
   opt.sperre: Liste von Mustern (RegExp) für Anfragen, die mit 404 beantwortet werden (Ordner fehlt). */
const BEKANNT_404 = /\/schriften\/.+\.(woff2|ttf|otf)$/;
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [], anfragen: [], gesperrt: [] };
  page.on('pageerror', e => t.jsFehler.push(String(e.stack || e.message).slice(0, 500)));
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
  /* Anfragen mit Status >= 400 ohne die bekannten Schriften-404 */
  t.fremde404 = () => t.anfragen.filter(a => !BEKANNT_404.test(a.replace(/^\d+ /, '')));
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}

/* ---------- Bausteine, die in der Seite laufen ---------- */
const PNG_DATEI = () => new Promise(ok => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 40; const g = c.getContext('2d');
  g.fillStyle = '#d33'; g.fillRect(0, 0, 64, 40); g.fillStyle = '#fff'; g.fillRect(8, 8, 20, 12);
  c.toBlob(b => ok(new File([b], 'probe.png', { type: 'image/png' })), 'image/png');
});
const ZAEHLE_BILD = () => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') n++; }); return n; };
const SICHTBARE_BILDER = () => Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-seite img'), i => i.complete && i.naturalWidth > 0 && !i.closest('.lw-master')).length;
/* Blöcke aller Stories in Dokumentreihenfolge */
const ALLE_BLOECKE = () => { var s = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => s.push(b)); return s; };

/* Schreibmarke in den ersten Absatz setzen (echter Klick), damit paste/drop dort ankommen */
async function caretSetzen(t, text) {
  const p = t.page.locator('#lw-seiten [contenteditable="true"]').first();
  await p.click();
  if (text) await t.page.keyboard.insertText(text);
  await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } });
}
/* Künstliches paste-Ereignis an der Schreibmarke. html/text optional, datei: Funktion in der Seite, die eine File liefert. */
const PASTE = async a => {
  const dt = new DataTransfer();
  if (a.html != null) dt.setData('text/html', a.html);
  if (a.text != null) dt.setData('text/plain', a.text);
  if (a.datei) dt.items.add(await new Function('return (' + a.datei + ')()')());
  const sel = getSelection(), n = sel.anchorNode, ziel = n && (n.nodeType === 3 ? n.parentElement : n);
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  ziel.dispatchEvent(ev);
  return { verhindert: ev.defaultPrevented, ziel: ziel.tagName };
};

/* ================= F2-1 BUG-12 / NEU-02 ================= */
async function f2_1(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-1 Zählen geteilter Absatz');
    await t.lw(() => {
      LW.aendern('Inhalt', d => {
        var st = Object.values(d.stories || {})[0];
        st.bloecke = [LW.neuerBlock('standard', Array(2400).fill('ab').join(' '))];
        var m = LW.neuerRahmen(10, 5, 80, 10, [LW.neuerBlock('standard', 'Master eins zwei drei')]);
        d.master = { hintergrund: null, elemente: [m] };
      });
    });
    await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 2 && document.querySelector('#lw-seiten .lw-fortsetzung') && document.querySelector('#lw-seiten .lw-master p.lw-b'), null, 30000)
      .catch(() => { throw new Error('Lage nicht hergestellt: keine geteilte Fortsetzung (lw-fortsetzung) oder kein Master-Text gezeichnet.'); });
    const lage = await t.lw(() => ({ seiten: document.querySelectorAll('#lw-seiten .lw-seite').length, fortsetzungen: document.querySelectorAll('#lw-seiten .lw-fortsetzung').length, master: document.querySelectorAll('#lw-seiten .lw-master p.lw-b').length }));
    const status = await t.ruhe(() => { var k = document.querySelector('#lw-status-zaehler button'); return k ? k.textContent : ''; }, 1200);
    const m = /^(\d+) Wörter?$/.exec(status.replace(/\u00a0/g, ' ').trim());
    const n = m ? +m[1] : null;
    return { ok: n === 2400, text: 'Statuszeile «' + status + '» (erwartet «2400 Wörter»); Lage: ' + lage.seiten + ' Seiten, ' + lage.fortsetzungen + ' Fortsetzung(en), ' + lage.master + ' Master-Absatz/-Absätze gezeichnet' };
  } finally { await t.ctx.close(); }
}

/* ================= F2-2 SONST-Q05 / UX-08 ================= */
async function f2_2(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-2 Bild Paste und Drop');
    await caretSetzen(t, 'Text vor dem Bild');
    await t.lw(() => LW.jetztSpeichern(true));
    const b0 = await t.lw(ZAEHLE_BILD), s0 = await t.lw(SICHTBARE_BILDER);
    if (b0 !== 0 || s0 !== 0) throw new Error('Lage nicht hergestellt: schon Bilder da (' + b0 + '/' + s0 + ').');
    // (a) Einfügen
    const pa = await t.lw(PASTE, { datei: PNG_DATEI.toString() });
    await t.warte(n => LW.dossier && (function () { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') c++; }); return c > n; })(), b0, 4000).catch(() => {});
    await t.warte(() => Array.prototype.some.call(document.querySelectorAll('#lw-seiten .lw-seite img'), i => i.complete && i.naturalWidth > 0), null, 3000).catch(() => {});
    const b1 = await t.lw(ZAEHLE_BILD), s1 = await t.lw(SICHTBARE_BILDER);
    // (b) Ziehen und Ablegen auf einen Seitenrahmen (neue Schreibmarke, weiter unten)
    const drop = await t.lw(async a => {
      const dt = new DataTransfer(); dt.items.add(await new Function('return (' + a.datei + ')()')());
      const r = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen]:not(.lw-master)'); const q = r.getBoundingClientRect();
      const o = { dataTransfer: dt, bubbles: true, cancelable: true, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 };
      var ev0 = new DragEvent('dragover', o); r.dispatchEvent(ev0);
      const ev = new DragEvent('drop', o); r.dispatchEvent(ev);
      return { verhindert: ev.defaultPrevented, dragoverAngenommen: ev0.defaultPrevented };
    }, { datei: PNG_DATEI.toString() });
    await t.warte(n => (function () { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') c++; }); return c > n; })(), b1, 4000).catch(() => {});
    await t.warte(n => Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-seite img'), i => i.complete && i.naturalWidth > 0).length > n, s1, 3000).catch(() => {});
    const b2 = await t.lw(ZAEHLE_BILD), s2 = await t.lw(SICHTBARE_BILDER);
    // Kontrolle: Ohne sie wäre «+0» wertlos. Über den bestehenden Weg (LW.medien.fuegeEin, wie «Bild aus Datei einfügen») muss die Messung ein Bild sehen.
    await t.lw(async a => { await LW.medien.fuegeEin(await new Function('return (' + a.datei + ')()')(), 'kontrolle.png'); }, { datei: PNG_DATEI.toString() });
    await t.warte(n => Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-seite img'), i => i.complete && i.naturalWidth > 0).length > n, s2, 8000).catch(() => {});
    const b3 = await t.lw(ZAEHLE_BILD), s3 = await t.lw(SICHTBARE_BILDER);
    if (b3 - b2 !== 1 || s3 - s2 < 1) throw new Error('Messung unbrauchbar: Kontrolle über LW.medien.fuegeEin zeigt Bildblöcke +' + (b3 - b2) + ', sichtbare Bilder +' + (s3 - s2) + '.');
    const okP = b1 - b0 === 1 && s1 - s0 >= 1, okD = b2 - b1 === 1 && s2 - s1 >= 1;
    return { ok: okP && okD, text: 'Einfügen (paste): Bildblöcke +' + (b1 - b0) + ', sichtbare Bilder +' + (s1 - s0) + (okP ? '' : ' [ROT]') + '; Ablegen (drop): Bildblöcke +' + (b2 - b1) + ', sichtbare Bilder +' + (s2 - s1) + (okD ? '' : ' [ROT]') +
      '; Ereignis abgefangen paste ' + pa.verhindert + ', drop ' + drop.verhindert + (t.jsFehler.length ? '; JS-Fehler ' + t.jsFehler.length : '') };
  } finally { await t.ctx.close(); }
}

/* ================= F2-3 SONST-Q06 / Q16 / Q17 ================= */
const DOCS_HTML = '<meta charset=\'utf-8\'><meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-5c1f2a7e-7fff-4b1d-8f3a-1234567890ab">' +
  '<p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">GDOCSEINS Die Kinder lernen die Farben kennen.</span></p>' +
  '<p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">GDOCSZWEI Sie ordnen Bilder nach Grösse.</span></p>' +
  '<p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">GDOCSDREI Wichtig ist das Wort </span><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:700;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">FETT</span><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;"> mitten im Satz.</span></p></b>';
const EXCEL_HTML = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=ProgId content=Excel.Sheet><meta name=Generator content="Microsoft Excel 15">' +
  '<style><!--table{mso-displayed-decimal-separator:"\\,";mso-displayed-thousand-separator:"\\.";}.xl65{padding:0px;mso-ignore:padding;color:black;font-size:11.0pt;font-weight:400;font-family:Calibri,sans-serif;mso-number-format:General;text-align:general;vertical-align:bottom;white-space:nowrap;}--></style></head>' +
  '<body link="#0563C1" vlink="#954F72"><table border=0 cellpadding=0 cellspacing=0 width=128 style=\'border-collapse:collapse;width:96pt\'><!--StartFragment-->' +
  '<col width=64 span=2 style=\'width:48pt\'><tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 width=64 style=\'height:15.0pt;width:48pt\'>Name</td><td class=xl65 width=64 style=\'width:48pt\'>Note</td></tr>' +
  '<tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 style=\'height:15.0pt\'>Anna</td><td class=xl65 align=right style=\'text-align:right\' x:num>5</td></tr>' +
  '<tr height=20 style=\'height:15.0pt\'><td height=20 class=xl65 style=\'height:15.0pt\'>Ben</td><td class=xl65 align=right style=\'text-align:right\' x:num>4</td></tr><!--EndFragment--></table></body></html>';

async function f2_3a(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-3a Google Docs');
    await caretSetzen(t, '');
    const pa = await t.lw(PASTE, { html: DOCS_HTML, text: 'GDOCSEINS Die Kinder lernen die Farben kennen.\nGDOCSZWEI Sie ordnen Bilder nach Grösse.\nGDOCSDREI Wichtig ist das Wort FETT mitten im Satz.' });
    await t.warte(() => /GDOCSDREI/.test(document.getElementById('lw-seiten').textContent), null, 8000).catch(() => {});
    const m = await t.lw(() => {
      var marken = ['GDOCSEINS', 'GDOCSZWEI', 'GDOCSDREI'], aus = { absaetze: [], zahlTexte: 0 };
      var ps = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master) p.lw-b'));
      marken.forEach(function (k) {
        var treffer = ps.filter(function (p) { return p.textContent.indexOf(k) >= 0; });
        var eintrag = { marke: k, anzahl: treffer.length, fett: null, laenge: null, getrennt: null };
        if (treffer.length) {
          var p = treffer[0], fett = 0, gesamt = 0, w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n;
          while ((n = w.nextNode())) { var len = n.nodeValue.length, g = parseInt(getComputedStyle(n.parentElement).fontWeight, 10) || 400; gesamt += len; if (g >= 600) fett += len; }
          eintrag.fett = fett; eintrag.laenge = gesamt;
          eintrag.getrennt = marken.filter(function (k2) { return k2 !== k && p.textContent.indexOf(k2) >= 0; }).length === 0;
        }
        aus.absaetze.push(eintrag); aus.zahlTexte += treffer.length ? 1 : 0;
      });
      return aus;
    });
    const a = m.absaetze;
    if (m.zahlTexte === 0) return { ok: false, text: 'nach dem Einfügen steht keiner der drei Texte im Dokument (Ereignis abgefangen: ' + pa.verhindert + ')' };
    const getrennt = a.every(x => x.anzahl >= 1 && x.getrennt);
    const ok = getrennt && a[0].fett === 0 && a[1].fett === 0 && a[2].fett <= 4;
    return { ok, text: 'drei getrennte Absätze ' + (getrennt ? 'ja' : 'NEIN') + '; fette Zeichen je Absatz: ' + a.map(x => x.fett == null ? '–' : x.fett + ' von ' + x.laenge).join(' | ') + ' (erlaubt 0, 0, höchstens 4)' };
  } finally { await t.ctx.close(); }
}
async function f2_3b(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-3b Excel');
    await caretSetzen(t, '');
    await t.lw(PASTE, { html: EXCEL_HTML, text: 'Name\tNote\nAnna\t5\nBen\t4' });
    await t.warte(() => /Ben/.test(document.getElementById('lw-seiten').textContent), null, 8000).catch(() => {});
    const roh = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master)'), r => r.innerText).join('\n'));
    const woerter = roh.split(/\s+/).filter(Boolean);
    const zellen = ['Name', 'Note', 'Anna', '5', 'Ben', '4'], fehlt = zellen.filter(z => woerter.indexOf(z) < 0);
    const verklebt = woerter.filter(w => /NameNote|AnnaNote|Anna5|Ben4|Note5|Note4/.test(w));
    return { ok: !fehlt.length && !verklebt.length, text: 'Zellen als eigene Wörter: ' + (zellen.length - fehlt.length) + ' von 6' + (fehlt.length ? ' (fehlt: ' + fehlt.join(',') + ')' : '') + (verklebt.length ? '; verklebt: «' + verklebt.join(' ') + '»' : '') + '; gezeichneter Text: «' + roh.replace(/\s+/g, ' ').trim().slice(0, 60) + '»' };
  } finally { await t.ctx.close(); }
}
async function z_q16(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'Z-Q16 u1');
    await t.lw(() => LW.aendern('u1 setzen', d => { var st = Object.values(d.stories || {})[0]; st.bloecke = [LW.neuerBlock('u1', '')]; }));
    await t.warte(() => document.querySelector('#lw-seiten p.lw-b[data-vorlage="u1"]'));
    await t.page.locator('#lw-seiten p.lw-b[data-vorlage="u1"]').first().click();
    await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } });
    await t.lw(PASTE, { html: DOCS_HTML, text: 'GDOCSEINS\nGDOCSZWEI\nGDOCSDREI' });
    await t.warte(() => /GDOCSDREI/.test(document.getElementById('lw-seiten').textContent), null, 8000).catch(() => {});
    await t.lw(() => LW.editor.syncAusDom());
    const v = await t.lw(() => ['GDOCSEINS', 'GDOCSZWEI', 'GDOCSDREI'].map(function (k) { var r = '–'; LW.dossier.jederBlockAlle(LW.zustand.doc, function (b) { if (b.typ === 'absatz' && (b.html || '').indexOf(k) >= 0) r = b.vorlage; }); return r; }));
    return { ok: v[1] !== 'u1' && v[2] !== 'u1' && v.indexOf('–') < 0, text: 'Vorlagen der drei eingefügten Absätze: ' + v.join(', ') + ' (Absatz 2 und 3 dürfen nicht u1 sein)' };
  } finally { await t.ctx.close(); }
}

/* ================= F2-4 BUG-08 ================= */
async function f2_4(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-4 Menue Ausfuellfelder');
    const p = t.page;
    await p.locator('[role=tab]', { hasText: 'Einfügen' }).first().click();
    const pfeil = p.locator('button.lw-bo-teil-pfeil[aria-label^="Ausfüllfelder"]').first();
    await pfeil.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { throw new Error('Lage nicht hergestellt: Pfeilknopf «Ausfüllfelder ▾» im Reiter «Einfügen» nicht gefunden.'); });
    const felder = () => t.lw(() => { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'feld') o.push({ id: b.id, art: b.art }); }); return o; });
    const menueTexte = async () => { await pfeil.click(); await p.waitForSelector('.lw-menu-eintrag', { timeout: 5000 }); return p.$$eval('.lw-menu-eintrag', l => l.map(x => x.textContent.trim())); };
    const texte = await menueTexte();
    await p.keyboard.press('Escape');
    const eintraege = texte.map((x, i) => ({ x, i })).filter(e => !/^Alle Ausfüllfelder/.test(e.x));
    const ergebnis = [];
    for (const e of eintraege) {
      const vor = await felder();
      await pfeil.click(); await p.waitForSelector('.lw-menu-eintrag', { timeout: 5000 });
      await p.locator('.lw-menu-eintrag').nth(e.i).click();
      await t.warte(n => { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'feld') c++; }); return c > n; }, vor.length, 3000).catch(() => {});
      const nach = await felder();
      const neu = nach.filter(f => !vor.some(v => v.id === f.id));
      ergebnis.push({ text: e.x, neu: neu.length, art: neu[0] && neu[0].art });
      await p.keyboard.press('Escape');   // Dialog des neuen Feldes schliessen, falls offen
      await t.warte(() => !document.querySelector('[role=dialog]') && !document.querySelector('.lw-menu-eintrag'), null, 5000).catch(() => {});
    }
    const arten = ['text', 'mehrzeilig', 'ankreuz', 'auswahl'], gedeckt = arten.filter(a => ergebnis.some(r => r.art === a));
    const tot = ergebnis.filter(r => r.neu !== 1);
    return { ok: gedeckt.length === 4 && !tot.length, text: 'Menü: ' + texte.length + ' Einträge [' + texte.join(' | ') + ']; davon Feldeinträge ' + eintraege.length + ', fügen ein: ' +
      (ergebnis.map(r => '«' + r.text + '»→' + (r.neu === 1 ? r.art : 'nichts')).join(', ') || 'keine') + '; Feldarten gedeckt ' + gedeckt.length + ' von 4' + (tot.length ? '; tote Einträge ' + tot.length : '') };
  } finally { await t.ctx.close(); }
}

/* ================= F2-5 BUG-16 ================= */
async function f2_5(browser, ziel) {
  const t = await oeffne(browser, ziel.url, { sperre: [/\/schriften\//] });
  try {
    await t.lw(() => LW.neu('F2-5 Handzettel', 'praesentation'));
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'));
    await t.lw(() => LW.aendern('Folien', d => { for (var i = 0; i < 2; i++) d.seiten.push(LW.neueSeite(d, 'zwei-inhalte')); }));
    const folien = await t.lw(() => LW.zustand.doc.seiten.length);
    if (folien < 3) throw new Error('Lage nicht hergestellt: nur ' + folien + ' Folien.');
    await t.lw(() => LW.jetztSpeichern(true));
    t.jsFehler.length = 0; t.konsole.length = 0;
    await t.lw(() => { window.__hinweise = []; new MutationObserver(() => { document.querySelectorAll('#lw-toasts .lw-toast').forEach(x => { var s = (x.className.match(/lw-toast--(\w+)/) || [])[1] + '|' + x.textContent; if (window.__hinweise.indexOf(s) < 0) window.__hinweise.push(s); }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    const p = t.page;
    await t.lw(() => { LW.fuehreAus('handzettel.zeigen'); });
    const knopf = p.getByRole('button', { name: 'Als PDF speichern', exact: true });
    await knopf.waitFor({ timeout: 10000 }).catch(() => { throw new Error('Lage nicht hergestellt: Dialog «Handzettel» geht nicht auf.'); });
    const dl = p.waitForEvent('download', { timeout: 40000 }).then(d => ({ d }), () => ({ d: null }));
    const fehl = p.waitForSelector('.lw-toast--fehler, [role=alert].lw-toast, .lw-dialog--fehler, [role=alertdialog]', { timeout: 40000 }).then(() => ({ fehler: true }), () => ({ fehler: false }));
    await knopf.click();
    const erst = await Promise.race([dl.then(x => x.d ? { d: x.d } : new Promise(() => {})), fehl.then(x => x.fehler ? { fehler: true } : new Promise(() => {})), new Promise(r => setTimeout(() => r({ zeit: true }), 42000))]);
    const hinweise = await t.lw(() => window.__hinweise.slice());
    const gesperrt = t.gesperrt.filter(u => /schriften/.test(u));
    if (!erst.d) return { ok: false, text: 'kein PDF: ' + (erst.fehler ? 'Fehlerhinweis' : 'keine Antwort') + (hinweise.length ? ' «' + hinweise.filter(h => /^fehler/.test(h))[0].replace(/^\w+\|/, '').slice(0, 120) + '»' : '') + '; gesperrte Anfragen nach schriften/: ' + gesperrt.length + (gesperrt.length ? ' (' + gesperrt[0] + ')' : '') };
    const bytes = fs.readFileSync(await erst.d.path());
    const lies = await t.lw(async b => {
      await LW.ladeSkript('lib/pdf-lib.min.js');
      try { var d = await PDFLib.PDFDocument.load(Uint8Array.from(atob(b), c => c.charCodeAt(0))); return { seiten: d.getPageCount() }; } catch (e) { return { fehler: String(e && e.message || e).slice(0, 100) }; }
    }, bytes.toString('base64'));
    const kopf = bytes.slice(0, 5).toString('latin1');
    const ok = kopf === '%PDF-' && lies.seiten >= 1;
    return { ok, text: 'PDF ' + bytes.length + ' Bytes, Kopf «' + kopf + '», ' + (lies.seiten != null ? lies.seiten + ' Seite(n) lesbar' : 'nicht lesbar: ' + lies.fehler) + '; schriften/ gesperrt (' + gesperrt.length + ' Anfrage(n) mit 404 beantwortet)' };
  } finally { await t.ctx.close(); }
}

/* ================= F2-6 BUG-03 ================= */
async function mermaidLauf(browser, ziel, opt) {
  const t = await oeffne(browser, ziel.url, opt);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'F2-6 Mermaid');
    await t.lw(() => { LW.fuehreAus('mermaid.einfuegen', 'fluss'); });
    await t.warte(() => document.querySelector('.lw-dialog--mermaid'), null, 10000).catch(() => { throw new Error('Lage nicht hergestellt: Dialog «Diagramm aus Text» geht nicht auf.'); });
    // Vorschau abwarten: SVG oder ein Text, der nicht mehr «wird geladen» ist
    const vorschau = await t.warte(() => {
      var v = document.querySelector('.lw-mm-vorschau'), s = document.querySelector('.lw-mm-stand');
      var bild = v && v.querySelector('img');   // seit S1 (SEC-07) zeigt die Vorschau ein <img src="data:image/svg+xml…"> statt Inline-SVG
      if (v && (v.querySelector('svg') || (bild && bild.complete && bild.naturalWidth > 0 && /^data:image\/svg\+xml/.test(bild.src)))) return { svg: true, stand: s ? s.textContent : '' };
      if (s && s.textContent && !/wird geladen|Vorschau wird/.test(s.textContent)) return { svg: false, stand: s.textContent };
      return false;
    }, null, 25000).then(h => h.jsonValue(), () => ({ svg: false, stand: '(keine Antwort der Vorschau)' }));
    let eingefuegt = null;
    if (vorschau.svg && !opt.nurVorschau) {
      const vor = await t.lw(ZAEHLE_BILD);
      await t.page.getByRole('button', { name: 'Einfügen', exact: true }).click();
      await t.warte(n => { var c = 0, mm = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') { c++; if (b.mermaid) mm++; } }); return mm > 0 && c > n; }, vor, 20000).catch(() => {});
      eingefuegt = await t.lw(() => { var c = 0, mm = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') { c++; if (b.mermaid) mm++; } }); return { bilder: c, mermaid: mm }; });
    }
    const fehl404 = t.fremde404(), mm404 = t.anfragen.filter(a => /mermaid/.test(a));
    return { t, vorschau, eingefuegt, fehl404, mm404, gesperrt: t.gesperrt.length };
  } finally { await t.ctx.close(); }
}
async function f2_6(browser, ziel) {
  const r = await mermaidLauf(browser, ziel, {});
  const ok = r.vorschau.svg && r.eingefuegt && r.eingefuegt.mermaid >= 1 && r.fehl404.length === 0;
  return { ok, text: 'Vorschau ' + (r.vorschau.svg ? 'Diagramm gezeichnet (SVG oder Bild)' : 'KEIN Diagramm («' + String(r.vorschau.stand).slice(0, 110) + '»)') + '; Einfügen ' + (r.eingefuegt ? r.eingefuegt.mermaid + ' Mermaid-Bildblock/-blöcke' : 'nicht möglich') +
    '; Anfragen mit Fehlerstatus: ' + (r.fehl404.length ? r.fehl404.join(', ') : 'keine') };
}
async function z_mm_ohne_lib(browser, ziel) {
  const r = await mermaidLauf(browser, ziel, { sperre: [/\/lib\//], nurVorschau: true });
  const hinweis = !r.vorschau.svg && /\S/.test(String(r.vorschau.stand)) && !/keine Antwort/.test(r.vorschau.stand);
  return { info: true, ok: true, text: r.vorschau.svg ? 'ohne lib/ gezeichnet (eingebettet)' : 'ohne lib/ kein Diagramm; Text in der Vorschau: «' + String(r.vorschau.stand).slice(0, 160) + '»' + (hinweis ? '' : ' (kein Hinweis)') + '. Urteil, ob der Hinweis verständlich ist, liegt beim Reviewer' };
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['F2-1', 'BUG-12/NEU-02    geteilter Absatz zählt einfach, Master-Text nicht', f2_1],
  ['F2-2', 'SONST-Q05/UX-08  PNG per Paste und Drop wird sichtbar eingefügt', f2_2],
  ['F2-3a', 'SONST-Q06        Google-Docs-HTML ergibt nicht-fette Absätze', f2_3a],
  ['F2-3b', 'SONST-Q17        Excel-Tabelle klebt nicht zusammen', f2_3b],
  ['F2-4', 'BUG-08           Menü «Ausfüllfelder ▾» zeigt 4 funktionierende Feldarten', f2_4],
  ['F2-5', 'BUG-16           Handzettel-PDF ohne schriften/-Ordner', f2_5],
  ['F2-6', 'BUG-03           Mermaid-Dialog rendert Beispiel ohne 404', f2_6]
];
const ZUSATZ = [
  ['Z-Q16', 'SONST-Q16 (Zusatz) eingefügte Absätze erben nicht u1', z_q16],
  ['Z-MM-o', 'BUG-03 (Zusatz)   Mermaid ohne lib/: Diagramm oder Hinweis', z_mm_ohne_lib]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  let z, browser, rot = 0, fehler = 0, gelaufen = 0;
  const lauf = async (nr, name, fn, zaehlt) => {
    if (nur.length && nur.indexOf(nr) < 0) return;
    const s = Date.now(); if (zaehlt) gelaufen++;
    try {
      const r = await fn(browser, z);
      if (!r.ok && zaehlt) rot++;
      console.log((r.info ? 'info ' : r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
    } catch (e) {
      if (zaehlt) fehler++;
      console.log('FEHLER ' + nr + ' ' + name + ' | Prüfung selbst gescheitert: ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
    }
  };
  try {
    z = await ziel();
    console.log('Abnahme F2 gegen ' + z.bau + (process.env.LW_OHNE_ORDNER === '1' ? ' (lib/ und schriften/ gesperrt)' : ''));
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, name, fn] of KRITERIEN) await lauf(nr, name, fn, true);
    for (const [nr, name, fn] of ZUSATZ) if (!nur.length || nur.indexOf(nr) >= 0) await lauf(nr, name, fn, false);
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gelaufen + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gelaufen + ' Prüfzeilen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) +
    ' (6 SPEC-Kriterien, Kriterium 3 in zwei Teilen; Zusatzzeilen zählen nicht) | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

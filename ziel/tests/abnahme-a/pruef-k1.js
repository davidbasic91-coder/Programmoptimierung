// Abnahmeprüfung von A für Paket K1 (docs/SPEC.md, Abschnitt «Paket K1»): die fünf Ja/Nein-Prüfkriterien am gebauten Programm.
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle fünf grün, 1 = mindestens eines ROT, 2 = Prüfung selbst gescheitert.
//
// Aufruf (in ziel/):  node tests/abnahme-a/pruef-k1.js [PFAD-ODER-URL zu einer anderen index.html]
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (z. B. den Build des Pull Requests; der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen).
// Voraussetzung: Playwright ist vorhanden (wie bei ziel/tests/browser/*.js). Nichts wird installiert oder verändert, das Programm läuft nur im Browser.
//
// Geprüft wird Verhalten über die Oberfläche und die öffentlichen LW.*-Schnittstellen, die es schon vor K1 gab. LW.kopieDokument wird NICHT vorausgesetzt.
// Auf Zustände wird gewartet (waitForFunction, Ereignisse), nie mit fester Wartezeit.
//
// Die Kriterien (Nummern wie in der SPEC) und wie jedes hergestellt wird:
//  K1-1 BUG-01   Neues Dokument mit Textfluss, langer Text, 6 Seiten, ein Hauptstory-Rahmen je Seite. Über LW.aendern ein Objektformat aus dem ersten Hauptrahmen
//                anlegen und auf alle Hauptrahmen anwenden (wie «Neues Format aus Auswahl» und «Format anwenden»). Grün = kein TypeError (pageerror und
//                Konsole), Seitenzahl nach Speichern und Neuladen der Seite und Öffnen aus der Bibliothek gleich wie vorher, Text noch da, Seiten gezeichnet.
//  K1-2 NEU-01   Neue Präsentation, Folie «Zwei Inhalte», in Rahmen 1 ein Kasten mit Lösung, Rahmen 1 und 2 per LW.story.verketten zu einer Kette.
//                Dann «Als PDF» (Befehl export.pdf) in allen drei Fassungen (exportFassung alle, lehr, lern). Grün = jedes Mal eine gültige PDF-Datei mit dem
//                Kastentext, kein Fehlerhinweis, kein TypeError; in der Fassung «lern» steht der Lösungstext nicht in der PDF-Datei.
//  K1-3 BUG-04   Das Konto (claude.use('db')) wird nachgebildet (Seitenspeicher localStorage), dort liegen ein Dokument, die Sammlung «bausteine» und die
//                Werte autotext, eigene-woerter, sonderzeichen, vorlesen. Dann wird die Seite neu geladen, jetzt mit nachgebildeter Datei-Ablage
//                (claude.use('desktop').fs, Recht erteilt): die Übernahme Konto -> Datei läuft von selbst. Grün = in der Datei-Ablage liegen alle fünf
//                Einträge und lassen sich mit LW.ablage.sammlungLaden / LW.ablage.wert unverändert lesen.
//  K1-4 TEST-17  Im Browser-Speicher wird «sm-bausteine» beschädigt (Teil ist kein gültiges JSON, ergibt SyntaxError). Dann «Auswahl als Baustein sichern»
//                über die Oberfläche (Befehl baustein.speichern, Name eingeben, «Sichern»). Grün = die gespeicherten Sammlungs-Einträge sind byte-gleich
//                geblieben UND es erscheint ein Hinweis (kein «gesichert»).
//  K1-5 SONST-Q07 Das Speichern wird angehalten (LW.ablage.speichern wartet), eine Änderung gemacht und LW.jetztSpeichern() gestartet, sodass der Zustand
//                «speichert» gilt. Ein beforeunload-Ereignis wird ausgelöst. Grün = das Ereignis wird abgebrochen (Warnung). Kontrollen: bei ungesicherter
//                Änderung wird es abgebrochen (sonst ist die Prüfung wertlos, Exit 2), nach fertigem Speichern nicht mehr.
//
// Grenzen (nicht geprüft, bewusst):
//  - K1-1 prüft nicht den echten Mausweg «Rahmen wählen, Objektformat anlegen»; es nutzt die Schreibfunktionen LW.formatAusZiel / LW.formatAnwenden in LW.aendern.
//  - K1-3 prüft die Übernahme nur gegen eine Nachbildung von claude.use('db'|'user'|'desktop'), nicht in der installierten Mac-App. Auch alte Dokumente
//    mit Medien, Fassungen usw. werden nicht angelegt (nur Dokument, Sammlung, vier Werte).
//  - K1-4 prüft nur den Weg «Baustein sichern». Die Generationen-Schlüssel von A.sammlungSpeichern (zweiter Teil von BUG-07) sind Implementierung und
//    werden nur indirekt geprüft (Daten bleiben bei Fehler unverändert).
//  - K1-5 prüft den beforeunload-Handler mit einem künstlich ausgelösten Ereignis, nicht das echte Schliessen des Reiters. Die App-Hülle ist nicht Teil davon.
//  - Der Teil «LW.kopieDokument an allen JSON-Kopierstellen» (59-kasten.js:22, 37-serie.js:243, 80-pruefregeln-lp.js:483) hat kein eigenes Ja/Nein-Kriterium
//    in der SPEC und wird hier nicht einzeln geprüft (nur NEU-01 über den PDF-Export).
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
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [], toasts: [] };
  page.on('pageerror', e => t.jsFehler.push(String(e.stack || e.message).slice(0, 500)));
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 500)); });
  if (opt.initSkript) await page.addInitScript(opt.initSkript);
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  t.typeErrors = () => t.jsFehler.concat(t.konsole).filter(x => /TypeError/.test(x));
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}
/* Textstellen aller Blöcke (Stories inklusive) */
const TEXT_ALLER_BLOECKE = () => { var s = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz') s.push(b.html); }); return s.join('\n'); };

/* ================= K1-1 BUG-01 ================= */
async function k1_1(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    const id = await H.neuesDokumentUeberOberflaeche(t, 'K1-1 Objektformat auf Textfluss');
    await t.lw(() => LW.aendern('Inhalt', d => {
      var st = Object.values(d.stories || {})[0], lang = ' Satz mit etwas mehr Text, damit der Absatz lang wird und die Seite füllt.'.repeat(25);
      st.bloecke = [0, 1, 2, 3, 4, 5, 6, 7].map(i => LW.neuerBlock('standard', 'ABSATZ' + i + lang));
    }));
    await t.warte(() => LW.zustand.doc.seiten.length >= 3 && LW.zustand.doc.seiten.every(s => s.rahmen.some(r => r.rolle === 'haupt' && r.story)));
    await t.lw(() => LW.jetztSpeichern(true));
    const vorher = await t.lw(() => LW.zustand.doc.seiten.length);
    t.jsFehler.length = 0; t.konsole.length = 0;
    // Format aus dem ersten Hauptrahmen anlegen und auf alle Hauptrahmen anwenden
    const wurf = await t.lw(() => {
      try {
        LW.aendern('Objektformat anlegen und anwenden', d => {
          var haupt = []; d.seiten.forEach(s => s.rahmen.forEach(r => { if (r.rolle === 'haupt') haupt.push(r); }));
          var fid = LW.formatAusZiel(d, haupt[0], 'objekt', 'K1-Prüfformat', { fuellung: '#ffeecc' });
          haupt.slice(1).forEach(r => LW.formatAnwenden(d, r, 'objekt', fid));
        });
        return null;
      } catch (e) { return String(e && e.message || e); }
    });
    await t.lw(() => LW.jetztSpeichern(true));
    const nachSpeichern = await t.lw(() => ({ seiten: LW.zustand.doc.seiten.length, speicher: LW.zustand.speicher }));
    await t.page.reload({ waitUntil: 'load' }); await t.bereit();
    await t.warte(() => LW.zustand.ansicht === 'bibliothek' || LW.zustand.ansicht === 'editor');
    await t.lw(id => LW.oeffne(id), id);
    await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id, id);
    await t.warte(() => document.querySelectorAll('#lw-seiten .lw-rahmen').length > 0, null, 8000).catch(() => { /* bleibt es leer, ist das der Messwert «gezeichnet 0» */ });
    const danach = await t.lw(new Function('const tx = ' + TEXT_ALLER_BLOECKE.toString() + '; const x = tx(); return { seiten: LW.zustand.doc.seiten.length, text: [0,1,2,3,4,5,6,7].every(i => x.indexOf("ABSATZ" + i) >= 0), format: Object.keys(LW.zustand.doc.objektformate || {}).length, gezeichnet: document.querySelectorAll("#lw-seiten .lw-rahmen").length };'));
    const te = t.typeErrors().length;
    const ok = !wurf && te === 0 && nachSpeichern.speicher === 'gespeichert' && danach.seiten === vorher && danach.text && danach.format >= 1 && danach.gezeichnet > 0;
    return { ok, text: 'TypeError ' + te + (wurf ? ', Ausnahme «' + wurf + '»' : '') + '; Seiten vorher ' + vorher + ', nach Speichern ' + nachSpeichern.seiten + ', nach Neuladen+Öffnen ' + danach.seiten +
      '; gezeichnete Rahmen ' + danach.gezeichnet + '; Text vollständig ' + (danach.text ? 'ja' : 'NEIN') + '; Format erhalten ' + (danach.format >= 1 ? 'ja' : 'NEIN') + '; Speicherzustand ' + nachSpeichern.speicher + (te ? ' (erster: ' + t.typeErrors()[0].split('\n')[0].slice(0, 90) + ')' : '') };
  } finally { await t.ctx.close(); }
}

/* ================= K1-2 NEU-01 ================= */
async function pdfLesen(t, fassung) {
  // Befehl «Als PDF» ausführen, Download ODER Fehlerhinweis abwarten
  const p = t.page;
  await t.lw(w => { LW.zustand.exportFassung = w; }, fassung);
  const vorFehler = t.typeErrors().length;
  const dl = p.waitForEvent('download', { timeout: 30000 }).then(d => ({ d }), () => ({ d: null }));
  const fehl = p.waitForSelector('.lw-toast--fehler, [role=alert].lw-toast', { timeout: 30000 }).then(() => ({ fehler: true }), () => ({ fehler: false }));
  await t.lw(() => { LW.fuehreAus('export.pdf'); });
  // ein Dialog vor dem Export wird mit dem Hauptknopf bestätigt
  p.waitForSelector('[role=dialog] .lw-knopf-haupt, [role=dialog] button.haupt', { timeout: 3000 }).then(k => k.click(), () => {}).catch(() => {});
  const erst = await Promise.race([dl.then(x => x.d ? { d: x.d } : new Promise(() => {})), fehl.then(x => x.fehler ? { fehler: true } : new Promise(() => {})), new Promise(r => setTimeout(() => r({ zeit: true }), 32000))]);
  const aus = { fassung, fehler: !!erst.fehler, zeit: !!erst.zeit, typeErrors: t.typeErrors().length - vorFehler };
  if (erst.d) {
    const bytes = fs.readFileSync(await erst.d.path());
    aus.kopf = bytes.slice(0, 5).toString('latin1'); aus.bytes = bytes.length;
    const lies = await t.lw(async b => {
      var u8 = Uint8Array.from(atob(b), c => c.charCodeAt(0));
      var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
      var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
      for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
      return { seiten: doc.numPages, text: txt.join('\n') };
    }, bytes.toString('base64'));
    aus.seiten = lies.seiten; aus.kasten = /KASTENTEXT/.test(lies.text); aus.loesung = /LOESUNGSTEXT/.test(lies.text);
  }
  // Der Export-Zustand muss frei sein, bevor der nächste folgt (ein Fehler lässt «laeuft» nicht stehen); auf Ruhe warten, nicht auf Zeit
  await t.warte(() => !document.querySelector('.lw-toast--hinweis [class*=fortschritt], .lw-fortschritt'), null, 15000).catch(() => {});
  if (aus.fehler) await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
  return aus;
}
async function k1_2(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await t.lw(() => LW.neu('K1-2 Praesentation mit Kette', 'praesentation'));
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation');
    const aufbau = await t.lw(() => {
      LW.aendern('Folie mit Kasten und Lösung in einer Kette', d => {
        var s = LW.neueSeite(d, 'zwei-inhalte'); d.seiten.push(s);
        var fr = s.rahmen.filter(r => r.typ === 'text' && r.rolle !== 'titel'), a = fr[0], b = fr[1];
        var art = LW.kasten.arten().find(function (a) { return a.teile && a.teile.loesung === true; }) || LW.kasten.arten()[0]; var k = LW.kasten.neu(art.id); k.text = 'KASTENTEXT'; k.loesung = 'LOESUNGSTEXT';
        a.bloecke = [LW.neuerBlock('standard', 'Vorspann'), k, LW.neuerBlock('standard', 'Nachspann')];
        b.bloecke = [LW.neuerBlock('standard', 'Zweiter Rahmen')];
        LW.story.verketten(d, a.id, b.id);
      });
      var d = LW.zustand.doc, s = d.seiten[d.seiten.length - 1], st = Object.values(d.stories || {});
      var kasten = 0; LW.dossier.jederBlockAlle(d, b => { if (b.typ === 'kasten' && b.loesung) kasten++; });
      return { art: d.art, kette: st.some(x => x.rahmen.length === 2), kastenMitLoesung: kasten };
    });
    if (aufbau.art !== 'praesentation' || !aufbau.kette || aufbau.kastenMitLoesung !== 1) throw new Error('Lage nicht hergestellt: ' + JSON.stringify(aufbau));
    await t.lw(() => LW.jetztSpeichern(true));
    t.jsFehler.length = 0; t.konsole.length = 0;
    const erg = [];
    for (const f of ['alle', 'lehr', 'lern']) erg.push(await pdfLesen(t, f));
    const gut = e => !e.fehler && !e.zeit && e.typeErrors === 0 && e.kopf === '%PDF-' && e.seiten >= 1 && e.kasten;
    const lehrHat = erg.find(e => e.fassung === 'lehr').loesung;   // Gegenprobe: ohne Lösung in «lehr» wäre «keine Lösung in lern» leer
    const ok = erg.every(gut) && lehrHat && !erg.find(e => e.fassung === 'lern').loesung;
    return { ok, text: erg.map(e => e.fassung + ': ' + (gut(e) ? 'PDF ' + e.seiten + ' S.' : (e.zeit ? 'keine Antwort' : e.fehler ? 'Fehlerhinweis' : !e.kopf ? 'keine Datei' : 'Inhalt unvollständig')) + (e.typeErrors ? ', TypeError ' + e.typeErrors : '')).join('; ') +
      '; Lösungstext in «lehr» ' + (lehrHat ? 'ja' : 'NEIN (Gegenprobe fehlt)') + '; Lösungstext in «lern» ' + (erg.find(e => e.fassung === 'lern').loesung ? 'JA (Leck)' : 'nein') };
  } finally { await t.ctx.close(); }
}

/* ================= K1-3 BUG-04 ================= */
/* Nachbildung der Laufzeit des Artefakts. Konto-Datenbank und Datei-Ablage liegen im localStorage dieser Seite und überleben das Neuladen. */
const MOCK = function () {
  var P = window.localStorage;
  function db() {
    return { collection: function () { return { doc: function (k) { return {
      get: function () { var v = P.getItem('mockdb:' + k); return Promise.resolve({ exists: v != null, data: function () { return JSON.parse(v); } }); },
      set: function (v) { P.setItem('mockdb:' + k, JSON.stringify(v)); return Promise.resolve(); },
      delete: function () { P.removeItem('mockdb:' + k); return Promise.resolve(); } }; } }; } };
  }
  var fsm = {
    mkdir: function () { return Promise.resolve(); },
    exists: function (p) { return Promise.resolve(P.getItem('mockfs:' + p) != null); },
    readFile: function (p) { var v = P.getItem('mockfs:' + p); if (v == null) { var e = new Error('ENOENT: ' + p); e.code = 'ENOENT'; return Promise.reject(e); } return Promise.resolve(v); },
    writeFile: function (p, t) { P.setItem('mockfs:' + p, String(t)); return Promise.resolve(); },
    rename: function (a, b) { var v = P.getItem('mockfs:' + a); if (v == null) { var e = new Error('ENOENT'); e.code = 'ENOENT'; return Promise.reject(e); } P.setItem('mockfs:' + b, v); P.removeItem('mockfs:' + a); return Promise.resolve(); },
    rm: function (p) { P.removeItem('mockfs:' + p); return Promise.resolve(); },
    readdir: function (d) { var out = []; for (var i = 0; i < P.length; i++) { var k = P.key(i); if (k.indexOf('mockfs:' + d + '/') === 0) out.push({ name: k.slice(('mockfs:' + d + '/').length), isFile: true }); } return Promise.resolve(out); }
  };
  window.claude = { use: function (name) {
    if (name === 'db') return Promise.resolve(db());
    if (name === 'user') return Promise.resolve({ id: function () { return Promise.resolve('u1'); } });
    if (name === 'desktop' && P.getItem('mock-desktop') === '1') return Promise.resolve({ fs: fsm, permissions: { state: function () { return Promise.resolve('granted'); }, request: function () { return Promise.resolve({ 'full-access': 'granted' }); } } });
    return Promise.resolve(null);
  } };
};
const SAMMLUNG = { v: 1, liste: [{ id: 'bs_k1', name: 'K1-Baustein', erstellt: '2026-12-01T10:00:00Z', bloecke: [{ id: 'b_k1', typ: 'absatz', vorlage: 'standard', html: 'Baustein der Probe' }], fussnoten: {}, medien: [] }] };
const WERTE = { 'autotext': { zeichen: { '(c)': '©' } }, 'eigene-woerter': ['Lernwerkzeug', 'Probewort'], 'sonderzeichen': ['€', '§', '¶'], 'vorlesen': { tempo: 1.2, stimme: 'K1' } };
async function k1_3(browser, ziel) {
  const t = await oeffne(browser, ziel.url, { initSkript: '(' + MOCK.toString() + ')()' });
  try {
    // Phase 1: Konto (nachgebildet) füllen
    const art1 = await t.lw(async () => { await LW.ablage.bereit; return LW.ablage.art; });
    if (art1 !== 'konto') throw new Error('Nachbildung des Kontos wird nicht benutzt (Ablage-Art «' + art1 + '»).');
    const id = await H.neuesDokumentUeberOberflaeche(t, 'K1-3 Konto');
    await t.lw(() => LW.jetztSpeichern(true));
    await t.lw(async a => {
      await LW.ablage.sammlungSpeichern('bausteine', a.s);
      for (const k of Object.keys(a.w)) await LW.ablage.wertSetzen(k, a.w[k]);
    }, { s: SAMMLUNG, w: WERTE });
    const imKonto = await t.lw(() => Object.keys(localStorage).filter(k => k.indexOf('mockdb:') === 0).map(k => k.slice(7)).sort());
    for (const n of ['sm-bausteine', 'w-autotext', 'w-eigene-woerter', 'w-sonderzeichen', 'w-vorlesen', 'index', 'd-' + id]) if (imKonto.indexOf(n) < 0) throw new Error('Lage nicht hergestellt, im Konto fehlt «' + n + '»: ' + imKonto.join(','));
    // Phase 2: gleiche Seite mit Datei-Ablage neu starten, die Übernahme läuft beim Start
    await t.lw(() => localStorage.setItem('mock-desktop', '1'));
    await t.page.reload({ waitUntil: 'load' }); await t.bereit();
    const art2 = await t.lw(async () => { await LW.ablage.bereit; return LW.ablage.art; });
    if (art2 !== 'datei') throw new Error('Datei-Ablage nicht aktiv (Ablage-Art «' + art2 + '»); die Übernahme wurde nicht ausgelöst.');
    const lese = await t.lw(async () => {
      const aus = { dateien: Object.keys(localStorage).filter(k => k.indexOf('mockfs:') === 0).map(k => k.replace(/^.*\//, '')).sort() };
      try { aus.sammlung = await LW.ablage.sammlungLaden('bausteine'); } catch (e) { aus.sammlungFehler = String(e && e.message || e); }
      aus.werte = {};
      for (const k of ['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen']) { try { aus.werte[k] = await LW.ablage.wert(k); } catch (e) { aus.werte[k] = '#FEHLER ' + (e && e.message); } }
      return aus;
    });
    const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const fehlt = [];
    if (!gleich(lese.sammlung, SAMMLUNG)) fehlt.push('bausteine');
    Object.keys(WERTE).forEach(k => { if (!gleich(lese.werte[k], WERTE[k])) fehlt.push(k); });
    const docDa = lese.dateien.some(d => d === 'd-' + id.toLowerCase() + '.json' || d.indexOf('d-') === 0);
    if (!docDa) throw new Error('Lage nicht hergestellt: nicht einmal das Dokument wurde übernommen (' + lese.dateien.join(',') + ').');
    return { ok: fehlt.length === 0, text: (5 - fehlt.length) + ' von 5 Einträgen vollständig übernommen (bausteine, autotext, eigene-woerter, sonderzeichen, vorlesen)' + (fehlt.length ? '; fehlt oder abweichend: ' + fehlt.join(', ') : '') + '; Dateien in der Ablage: ' + lese.dateien.length };
  } finally { await t.ctx.close(); }
}

/* ================= K1-4 TEST-17 ================= */
async function k1_4(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'K1-4 Baustein bei defekter Sammlung');
    await t.page.locator('#lw-seiten [contenteditable="true"]').first().click();
    await t.page.keyboard.insertText('Absatz fuer den Baustein');
    await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } });
    await t.lw(() => LW.jetztSpeichern(true));
    // Sammlung «bausteine» beschädigen: Kopf in Ordnung, der Teil ist abgeschnittenes JSON (SyntaxError beim Lesen)
    await t.lw(() => {
      localStorage.setItem('lw1:sm-bausteine', JSON.stringify({ teile: 1, zeit: '2026-12-01T10:00:00Z' }));
      localStorage.setItem('lw1:sm-bausteine-t0', JSON.stringify({ text: '{"v":1,"liste":[{"id":"bs_alt","name":"Alter Baustein","bloecke":[' }));
    });
    const stand = () => t.lw(() => { const o = {}; Object.keys(localStorage).filter(k => k.indexOf('lw1:sm-') === 0).sort().forEach(k => { o[k] = localStorage.getItem(k); }); return o; });
    const vorher = await stand();
    // Beobachter für alle Hinweise (Toasts), die ab jetzt erscheinen
    await t.lw(() => { window.__hinweise = []; new MutationObserver(() => { document.querySelectorAll('#lw-toasts .lw-toast').forEach(x => { var s = (x.className.match(/lw-toast--(\w+)/) || [])[1] + '|' + x.textContent; if (window.__hinweise.indexOf(s) < 0) window.__hinweise.push(s); }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    await t.lw(() => { LW.fuehreAus('baustein.speichern'); });
    const feld = t.page.locator('[role=dialog] input').first();
    await feld.waitFor({ timeout: 10000 });
    await feld.fill('K1 Probebaustein');
    await t.page.getByRole('button', { name: 'Sichern', exact: true }).click();
    // Warten, bis ein Ergebnis da ist: ein Hinweis zum Baustein ODER eine Änderung im Speicher
    await t.warte(() => {   // synchron: ein async-Prädikat liefert ein Promise, das sofort als erfüllt gilt
      const h = window.__hinweise || [];
      return h.some(x => /Baustein/i.test(x)) || Object.keys(localStorage).some(k => k.indexOf('lw1:sm-bausteine') === 0 && localStorage.getItem(k).indexOf('K1 Probebaustein') >= 0);
    }, null, 20000);
    // Folgearbeit (nacheinander-Schlange der Ablage) abwarten: ein Schreibvorgang der Sammlung ist mit dem Hinweis beendet; danach einmal lesen
    await t.lw(() => LW.ablage.sammlungLaden('bausteine').catch(() => null));
    const nachher = await stand();
    const hinweise = await t.lw(() => window.__hinweise.slice());
    const unveraendert = JSON.stringify(vorher) === JSON.stringify(nachher);
    const gesichert = hinweise.some(h => /gesichert/.test(h) && !/nicht/.test(h));
    const meldung = hinweise.filter(h => !/gesichert/.test(h) || /nicht/.test(h)).filter(h => /Baustein/i.test(h));
    const ok = unveraendert && !gesichert && meldung.length > 0;
    const geaendert = Object.keys(Object.assign({}, vorher, nachher)).filter(k => vorher[k] !== nachher[k]);
    return { ok, text: 'beschädigte Sammlung ' + (unveraendert ? 'unverändert' : 'ÜBERSCHRIEBEN (geändert: ' + geaendert.join(',') + ')') + '; Hinweis: ' + (gesichert ? '«gesichert» (Erfolgsmeldung)' : meldung.length ? '«' + meldung[0].replace(/^\w+\|/, '').slice(0, 90) + '»' : 'keiner') };
  } finally { await t.ctx.close(); }
}

/* ================= K1-5 SONST-Q07 ================= */
async function k1_5(browser, ziel) {
  const t = await oeffne(browser, ziel.url);
  try {
    await H.neuesDokumentUeberOberflaeche(t, 'K1-5 beforeunload');
    await t.lw(() => LW.jetztSpeichern(true));
    await t.warte(() => LW.zustand.speicher === 'gespeichert');
    const m = await t.lw(() => {
      var A = LW.ablage, orig = A.speichern;
      A.speichern = function () { var a = arguments, self = this; return new Promise(function (r) { window.__freigabe = r; }).then(function () { return orig.apply(self, a); }); };
      function schliessen() { var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }
      LW.aendern('Titel ändern', d => { d.titel = 'K1-5 geändert'; });
      var offen = schliessen();                    // Kontrolle: ungesicherte Änderung (der Handler startet dabei das Speichern, das am Tor wartet)
      var zustand = LW.zustand.speicher;
      var laeuft = schliessen();                   // Prüfung: Speichern läuft gerade, noch nicht fertig
      return { offen: offen, zustand: zustand, laeuft: laeuft, zustand2: LW.zustand.speicher, tor: typeof window.__freigabe === 'function' };
    });
    await t.lw(() => { window.__freigabe(); });
    await t.warte(() => LW.zustand.speicher === 'gespeichert');
    const fertig = await t.lw(() => { var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    if (!m.offen) throw new Error('Kontrolle misslungen: bei ungesicherter Änderung wird beforeunload nicht abgebrochen (Prüfung wäre wertlos).');
    if (!m.tor || m.zustand2 !== 'speichert') throw new Error('Lage nicht hergestellt: Speicherzustand «' + m.zustand2 + '» statt «speichert», Tor ' + m.tor + '.');
    const ok = m.laeuft === true && fertig === false;
    return { ok, text: 'Warnung bei ungesichertem Stand ' + (m.offen ? 'ja' : 'nein') + ', während «' + m.zustand2 + '» ' + (m.laeuft ? 'ja' : 'NEIN') + ', nach «gespeichert» ' + (fertig ? 'JA (zu viel)' : 'nein (richtig)') };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['K1-1', 'BUG-01  Objektformat auf verketteten Hauptrahmen', k1_1],
  ['K1-2', 'NEU-01  Kasten+Lösung in Kette, PDF in allen Fassungen', k1_2],
  ['K1-3', 'BUG-04  Übernahme Konto -> Datei kopiert alle Sammlungen/Werte', k1_3],
  ['K1-4', 'TEST-17 SyntaxError in sm-bausteine überschreibt nichts', k1_4],
  ['K1-5', 'SONST-Q07 beforeunload warnt während Speichern läuft', k1_5]
];
(async () => {
  const t0 = Date.now();
  let z, browser, rot = 0, fehler = 0;
  try {
    z = await ziel();
    console.log('Abnahme K1 gegen ' + z.bau);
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
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle 5 Kriterien grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von 5 Kriterien ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

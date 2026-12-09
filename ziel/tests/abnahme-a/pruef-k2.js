// Abnahmeprüfung für Paket K2 (docs/SPEC.md, «Paket K2»): drei Ja/Nein-Kriterien, am gebauten Programm gemessen.
// Gedacht für den Reviewer: unabhängig vom Entwickler, prüft Verhalten (Speichern, Laden, Meldungen), nicht den Aufbau des Codes.
//
// Aufruf (in ziel/):   node tests/abnahme-a/pruef-k2.js [PFAD-ODER-URL zu einer index.html]
//   Ohne Argument: ziel/neu/index.html (vorher `/usr/bin/python3 -I bauen.py`, das Skript baut nicht selbst).
//   Mit Pfad: der Ordner der index.html wird auf einem freien Port ausgeliefert (lib/ und schriften/ daneben bleiben erreichbar).
//   Mit URL (http://…): wird unverändert geöffnet.
// Umgebung: LW_CHROMIUM=pfad (eigener Chromium), LW_ZEIGEN=1 (Browser sichtbar), LW_GROSS_MB=45 (Grösse der Testdatei in Kriterium 3).
// Ausgabe: je Kriterium eine Zeile «ok» oder «ROT» mit Messwert. Exit 0 = alle grün, 1 = mindestens eines rot, 2 = technischer Fehler.
// Keine feste Wartezeit als Synchronisation: überall wird auf einen Zustand gewartet (waitForFunction, Download-Ereignis).
//
// Kriterien (Wortlaut aus der SPEC):
//   K2-1  Projektdatei mit Muster-Bild (PNG), Story-Bild und Lernpfad-SVG speichern, Browser-Speicher komplett leeren, Projektdatei neu laden:
//         alle 3 Medien sind wieder da (SONST-Q03, BUG-05). Gemessen so: Datei im Dokument A speichern; in einem NEUEN Browser-Kontext
//         (leerer localStorage, leerer Cache) über «Projektdatei übernehmen» laden; je Medium muss das im geladenen Dokument eingetragene
//         Medium in der Ablage liegen und dieselben Bilddaten haben wie das Original. Die neue ID ist Folge, nicht Messgrösse.
//   K2-2  «Original 1:1» (art 'htmldossier', seiten: []) als Projektdatei speichern und wieder öffnen (TEST-13). Gemessen in zwei Teilen:
//         (a) Speichern über den Befehl «Projektdatei speichern» bei geöffnetem Dossier (das Dossier steht im Rahmen, LW.zustand.doc bleibt leer;
//         der Befehl braucht heute ein offenes Dokument und meldet «Öffne zuerst ein Dokument.»), danach Laden dieser Datei in einem neuen
//         Browser-Kontext; (b) Laden einer von Hand gebauten Projektdatei mit dem htmldossier-Dokument (zeigt, ob das LADEN die Art kann).
//         Grün nur, wenn (a) eine Datei erzeugt UND sie sich öffnen lässt (Text des Originals im Rahmen sichtbar). Entscheidet der Entwickler,
//         das Speichern zu sperren statt zu erlauben (SPEC/Priorisierung Frage 5), bleibt das Kriterium rot: dann von Hand beurteilen.
//         Zusatzhinweis (nicht bewertet): Bleibt ein <script> aus einer fremden Datei nach dem Laden stehen? (SPEC: d.html wird bereinigt)
//   K2-3  Projektdatei > 40 MB: beim Speichern kommt eine für die Nutzerin sichtbare Warnung (Toast, Dialog, Hinweis), statt still eine
//         Datei zu erzeugen, die das Programm selbst nicht mehr lesen darf (Lesegrenze 40 MB; 54 MB verschlüsselt). Gemessen: Testmedium
//         wird zur Laufzeit erzeugt (Standard 45 MB Base64, kein Repo-Inhalt). Rot, wenn nach dem Speichern weder eine Meldung mit
//         Grössenbezug noch eine Datei <= 40 MB entstand. Der Wortlaut der gefundenen Meldung steht in der Ausgabe.
//
// Was NICHT automatisch geprüft wird (manuell, falls nötig):
//   - SVG-Bereinigung beim Laden (SPEC Ziel 2): Datei mit <script> in einem hochgeladenen SVG laden und prüfen, dass es nicht ausgeführt wird.
//   - Verschlüsselte Projektdatei (54-MB-Grenze): Dokument mit ~42 MB Medien über «Mit Kennwort verschlüsseln …» speichern, Warnung beobachten.
//   - SONST-Q21 / IDEE-Q03 (fehlende Medien beim Speichern/Übernehmen zählen und melden): Medium in localStorage löschen
//     (Schlüssel «lw1:m-<id>*»), Projektdatei speichern und prüfen, dass eine Zahl fehlender Bilder gemeldet wird.
//
// Hinweis zu K2-3: localStorage fasst nur ca. 5 MB. Damit ein 45-MB-Medium überhaupt ins Dokument kommt, ersetzt der Test in der Seite
// LW.ablage.mediumSpeichern / mediumLaden / medienVerknuepfen durch einen Arbeitsspeicher-Ersatz (nur in dieser Testseite). Ein Entwickler,
// der die Grösse nicht beim Speichern aus den Mediendaten, sondern aus anderen Quellen der Ablage schätzt, kann damit ein falsches Rot
// bekommen: dann ist das Kriterium von Hand zu prüfen (Schrittfolge: siehe oben).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');

function playwright() {
  try { return require('playwright'); } catch (e) { /* weiter */ }
  return require(path.join(__dirname, '..', 'node_modules', 'playwright'));
}

const ZIEL = path.resolve(__dirname, '..', '..');
const ARG = process.argv[2];
const GROSS_MB = +(process.env.LW_GROSS_MB || 45);
const LIMIT = 40 * 1024 * 1024;
const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

function server(wurzel) {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(wurzel, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!f.startsWith(wurzel)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': TYPEN[path.extname(f)] || 'application/octet-stream' }); res.end(b); });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

/* Läuft in jeder Seite vor dem Programm: sammelt Texte von Meldungen (Toast, Dialog, Hinweis), auch wenn sie nach Sekunden wieder verschwinden. */
function beobachter() {
  window.__meldungen = [];
  const SEL = '[role=status],[role=alert],[role=dialog],.lw-toast,.lw-dialog';
  const merke = el => {
    if (!el || el.nodeType !== 1) return;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (t && window.__meldungen[window.__meldungen.length - 1] !== t) window.__meldungen.push(t);
  };
  new MutationObserver(ms => {
    for (const m of ms) {
      const z = m.target && (m.target.nodeType === 1 ? m.target : m.target.parentElement);
      if (z && z.closest) merke(z.closest(SEL));
      m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches(SEL)) merke(n); else if (n.querySelectorAll) n.querySelectorAll(SEL).forEach(merke); } });
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
}

(async () => {
  const pw = playwright();
  let srv = null, url;
  if (ARG && /^https?:\/\//i.test(ARG)) url = ARG;
  else {
    const datei = path.resolve(ARG || path.join(ZIEL, 'neu', 'index.html'));
    if (!fs.existsSync(datei)) throw new Error('index.html nicht gefunden: ' + datei + ' (zuerst bauen: /usr/bin/python3 -I bauen.py in ziel/)');
    srv = await server(path.dirname(datei));
    url = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(datei);
  }
  const browser = await pw.chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-k2-'));
  const jsFehler = [];
  const ergebnisse = [];
  let nr = 0;

  /* Neuer Kontext = leerer Browser-Speicher und leerer Cache (so, als wäre localStorage komplett geleert und die Seite neu gestartet). */
  async function neueSeite(name) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => jsFehler.push(name + ': ' + String(e.stack || e.message).slice(0, 300)));
    page.on('download', d => { page.__downloads = page.__downloads || []; page.__downloads.push(d); });
    await page.addInitScript(beobachter);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, { timeout: 30000, polling: 50 });
    return { ctx, page };
  }
  const warte = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 50 });

  async function neuesDokument(page, titel) {
    if (await page.evaluate(() => LW.zustand.ansicht !== 'bibliothek')) await page.evaluate(() => LW.zeige && LW.zeige('bibliothek'));
    await page.getByRole('button', { name: 'Neues Dokument' }).first().click();
    await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
    await page.getByRole('button', { name: 'Anlegen' }).click();
    await warte(page, () => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('#lw-seiten [contenteditable="true"]'));
  }

  /* Befehl «projekt.speichern» auslösen und die Datei abwarten. Ein Dialog davor (Warnung/Bestätigung) wird NICHT weggeklickt. */
  async function speichern(page, ms) {
    const vorher = (page.__downloads || []).length;
    await page.evaluate(() => { LW.fuehreAus('projekt.speichern'); });
    const t0 = Date.now(), n0 = await page.evaluate(() => window.__meldungen.length);
    /* Warten auf einen Zustand: Download da, oder kein Fortschritt mehr und eine Meldung/ein Dialog sichtbar. Der Takt ist das Download-Ereignis mit kurzer Frist. */
    while ((page.__downloads || []).length === vorher && Date.now() - t0 < (ms || 60000)) {
      /* ruhig: seit dem Start kam eine neue Meldung, und es läuft kein Fortschritt mehr (z. B. Fehler, Warnung, Dialog) */
      const ruhig = await page.evaluate(n => !!document.querySelector('[role=dialog],[role=alertdialog]') || (window.__meldungen.length > n && !document.querySelector('.lw-toast--laeuft')), n0);   // auch eine Rückfrage (Dialog) beendet das Warten
      if (ruhig) { await page.waitForEvent('download', { timeout: 3000 }).catch(() => {}); break; }
      await page.waitForEvent('download', { timeout: 500 }).catch(() => {});
    }
    const dl = (page.__downloads || [])[vorher];
    if (!dl) return null;
    const pfad = path.join(tmp, 'k2-' + (++nr) + '.lernwerk.json');
    await dl.saveAs(pfad);
    return { pfad, bytes: fs.statSync(pfad).size, name: dl.suggestedFilename() };
  }

  /* Datei über den echten Weg «Projektdatei übernehmen» laden (Dateiwähler). */
  async function laden(page, pfad) {
    const wahl = page.waitForEvent('filechooser', { timeout: 10000 });
    await page.evaluate(() => { LW.fuehreAus('projekt.laden'); });
    await (await wahl).setFiles(pfad);
    /* Zustand: entweder ein Dokument ist geöffnet, oder es erscheint eine Meldung (Fehler) */
    await warte(page, () => (LW.zustand.doc && LW.zustand.ansicht === 'editor') || window.__meldungen.some(m => /übernommen|nicht|zu gross|beschädigt|Fehler|konnte|liess sich/i.test(m)), null, 60000);
    await page.evaluate(() => new Promise(r => setTimeout(r, 0)));
  }
  const meldungen = page => page.evaluate(() => window.__meldungen.slice());

  async function kriterium(id, titel, fn) {
    try {
      const r = await fn();
      ergebnisse.push({ id, titel, ok: !!r.ok, wert: r.wert, extra: r.extra });
    } catch (e) {
      ergebnisse.push({ id, titel, technisch: true, wert: String(e && e.stack || e).slice(0, 500) });
    }
  }

  // ------------------------------------------------------------------ K2-1
  await kriterium('K2-1', 'Medien in Muster, Story und Lernpfad überleben Projektdatei (SONST-Q03, BUG-05)', async () => {
    const A = await neueSeite('K2-1/A');
    await neuesDokument(A.page, 'K2 Medien');
    const orig = await A.page.evaluate(async () => {
      function png(farbe) { const c = document.createElement('canvas'); c.width = 8; c.height = 6; const g = c.getContext('2d'); g.fillStyle = farbe; g.fillRect(0, 0, 8, 6); const u = c.toDataURL('image/png'); return u.slice(u.indexOf(',') + 1); }
      const svg = btoa('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#0a0"/></svg>');
      const id = LW.zustand.doc.id;
      const mA = await LW.medien.speichere({ typ: 'image/png', b64: png('#e00'), bpx: 8, hpx: 6, name: 'muster.png' }, id);
      const mB = await LW.medien.speichere({ typ: 'image/png', b64: png('#00e'), bpx: 8, hpx: 6, name: 'story.png' }, id);
      const mC = await LW.medien.speichere({ typ: 'image/svg+xml', b64: svg, bpx: 0, hpx: 0, name: 'lernpfad.svg' }, id);
      /* Muster-Bild: freies Bild auf einem zusätzlichen Muster */
      LW.aendern('K2 Muster', d => { const mid = LW.muster.neu(d, 'K2-Muster'); d.muster[mid].elemente.push(LW.neuerBildrahmen(mA, 10, 10, 30)); });
      /* Story-Bild: Bildblock im Text des Textflusses (doc.stories) */
      LW.aendern('K2 Story', d => { if (!LW.story.hauptstory(d)) LW.story.hauptstoryBilden(d); });
      LW.aendern('K2 Story-Bild', d => { LW.story.hauptstory(d).bloecke.push(LW.neuerBildblock(mB, 50)); });
      /* Lernpfad-Bild: Eintrag in doc.lernpfad.medien (so legt 59-lernpfad.js Bilder und Symbole ab) */
      LW.aendern('K2 Lernpfad', d => { d.lernpfad = { studio: { meta: { titel: 'K2' } }, css: '', medien: { 'lernpfad.svg': mC.id } }; });
      const d = LW.zustand.doc, st = LW.story.hauptstory(d);
      const imStory = (st.bloecke || []).some(b => b.typ === 'bild' && b.medienId === mB.id);
      const imMuster = Object.keys(d.muster || {}).some(k => d.muster[k].elemente.some(r => r.medienId === mA.id));
      const imLp = d.lernpfad && d.lernpfad.medien['lernpfad.svg'] === mC.id;
      return { ids: { muster: mA.id, story: mB.id, lernpfad: mC.id }, b64: { muster: mA.b64, story: mB.b64, lernpfad: mC.b64 }, aufgebaut: imStory && imMuster && imLp };
    });
    if (!orig.aufgebaut) throw new Error('Testlage nicht hergestellt: ' + JSON.stringify(orig.ids));
    await A.page.evaluate(() => LW.jetztSpeichern(true));
    const datei = await speichern(A.page, 60000);
    if (!datei) return { ok: false, wert: 'Projektdatei wurde nicht erzeugt; Meldungen: ' + JSON.stringify((await meldungen(A.page)).slice(-3)) };
    const inDatei = Object.keys(JSON.parse(fs.readFileSync(datei.pfad, 'utf8')).medien || {});
    await A.ctx.close();

    const B = await neueSeite('K2-1/B');   // neuer Kontext: Browser-Speicher leer
    const leer = await B.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('lw1:m-')).length);
    await laden(B.page, datei.pfad);
    const m = await meldungen(B.page);
    const res = await B.page.evaluate(async (b64) => {
      const d = LW.zustand.doc; if (!d || d.titel !== 'K2 Medien') return { geladen: false };
      const ref = { muster: null, story: null, lernpfad: null };
      Object.keys(d.muster || {}).forEach(k => d.muster[k].elemente.forEach(r => { if (r.medienId) ref.muster = r.medienId; }));
      LW.dossier.jederBlockAlle(d, b => { if (b.typ === 'bild' && b.medienId) ref.story = b.medienId; });
      if (d.lernpfad && d.lernpfad.medien) ref.lernpfad = d.lernpfad.medien['lernpfad.svg'] || null;
      const aus = {};
      for (const k of Object.keys(ref)) {
        if (!ref[k]) { aus[k] = 'kein Eintrag im Dokument'; continue; }
        try {
          const med = await Promise.race([LW.medien.hole(ref[k]), new Promise((_, n) => setTimeout(() => n(new Error('Zeitüberschreitung')), 5000))]);
          aus[k] = med && med.b64 === b64[k] ? 'ok' : 'Bild vorhanden, aber Daten weichen ab';
        } catch (e) { aus[k] = 'fehlt in der Ablage (' + String(e.message || e).slice(0, 60) + ')'; }
      }
      return { geladen: true, ref, aus };
    }, orig.b64);
    await B.ctx.close();
    if (!res.geladen) return { ok: false, wert: 'Datei liess sich nicht laden; Meldung: ' + JSON.stringify(m.slice(-2)) };
    const neueIds = Object.keys(res.ref).every(k => res.ref[k] && res.ref[k] !== orig.ids[k]);
    const ok = Object.values(res.aus).every(v => v === 'ok');
    return { ok, wert: 'Datei ' + (datei.bytes / 1024).toFixed(1) + ' kB mit ' + inDatei.length + ' Medien; nach Laden (leerer Speicher, ' + leer + ' Medien vorher): Muster-PNG ' + res.aus.muster + ', Story-PNG ' + res.aus.story + ', Lernpfad-SVG ' + res.aus.lernpfad + '; neue IDs: ' + (neueIds ? 'ja' : 'nein') };
  });

  // ------------------------------------------------------------------ K2-2
  await kriterium('K2-2', '«Original 1:1» (htmldossier) als Projektdatei speichern und wieder öffnen (TEST-13)', async () => {
    const MARKE = 'K2-Marke-7f3a91';
    const html = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>K2 Original</title><style>body{font-family:sans-serif}</style></head><body>'
      + '<section class="page"><h1>' + MARKE + '</h1><p>Seite eins</p></section><section class="page"><p>Seite zwei</p></section>'
      + '<script>window.__k2skript=1</script></body></html>';
    const A = await neueSeite('K2-2/A');
    const id = await A.page.evaluate(h => LW.htmlDossier.ausText(h, 'k2-original.html').then(r => r.doc.id), html);
    await warte(A.page, () => !!document.querySelector('iframe.lw-hd-rahmen'), null, 30000);   // das Dossier ist im Rahmen offen
    /* 1. der Weg der Nutzerin: Befehl «Projektdatei speichern» bei geöffnetem Dossier */
    const datei = await speichern(A.page, 15000);
    const speichernMeldung = datei ? '' : (await meldungen(A.page)).slice(-1)[0] || 'keine Meldung';
    /* 2. Vergleichsdatei: das gespeicherte Dossier von Hand in das Dateiformat gesteckt (beweist, ob das LADEN die Art kann, auch wenn das Speichern fehlt) */
    const handText = await A.page.evaluate(async i => JSON.stringify({ format: 'lernwerkzeug', v: LW.MODELL_V >= 2 ? 2 : LW.MODELL_V, doc: await LW.ablage.laden(i), medien: {} }), id);
    const handPfad = path.join(tmp, 'k2-hand.lernwerk.json'); fs.writeFileSync(handPfad, handText);
    await A.ctx.close();

    async function oeffneUndMisse(pfad, name) {
      const B = await neueSeite(name);
      await laden(B.page, pfad);   // wartet auf geöffnetes Dokument oder Meldung
      const m = await meldungen(B.page);
      const g = await B.page.evaluate(() => { const d = LW.zustand.doc; const f = document.querySelector('iframe.lw-hd-rahmen'); return { doc: d ? { art: d.art, seiten: (d.seiten || []).length, html: String(d.html || '') } : null, rahmen: !!f }; });
      let sichtbar = false;
      if (g.rahmen) sichtbar = await warte(B.page, mk => { const f = document.querySelector('iframe.lw-hd-rahmen'); try { return !!(f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.textContent.indexOf(mk) >= 0); } catch (e) { return false; } }, MARKE, 15000).then(() => true, () => false);
      /* Das Dossier gilt als offen, wenn es im Rahmen steht (die Ansicht des Originals setzt LW.zustand.doc nicht) oder als htmldossier geöffnet ist */
      const offen = !!(sichtbar || (g.doc && g.doc.art === 'htmldossier'));
      const inhaltOk = !!(sichtbar || (g.doc && g.doc.html.indexOf(MARKE) >= 0));
      await B.ctx.close();
      return { ok: offen && inhaltOk, text: offen ? 'geöffnet, Text im Rahmen sichtbar=' + sichtbar : 'nicht geöffnet, Meldung: ' + JSON.stringify(m.slice(-1)) };
    }
    const mitHand = await oeffneUndMisse(handPfad, 'K2-2/B-hand');
    const mitDatei = datei ? await oeffneUndMisse(datei.pfad, 'K2-2/B') : null;
    /* Zusatzhinweis, nicht bewertet: bleibt ein <script> aus einer fremden Datei stehen? */
    let hinweis = '';
    if (mitHand.ok) {
      const roh = JSON.parse(handText);
      roh.doc.html = String(roh.doc.html || '').replace('</body>', '<script>window.__fremd=1</script><img src="x" onerror="window.__fremd=1"></body>');
      const fremd = path.join(tmp, 'k2-fremd.lernwerk.json'); fs.writeFileSync(fremd, JSON.stringify(roh));
      const C = await neueSeite('K2-2/C');
      await laden(C.page, fremd);
      const h = await C.page.evaluate(i => LW.ablage.liste().then(l => l[0] ? LW.ablage.laden(l[0].id) : null).then(d => d ? String(d.html || '') : null));
      hinweis = h == null ? 'Datei mit fremdem Skript wurde abgelehnt' : (/<script[^>]*>[^<]*__fremd|onerror=/i.test(h) ? 'Skript/onerror aus fremder Datei BLEIBT im Dokument (nicht bewertet)' : 'Skript/onerror aus fremder Datei wird beim Laden entfernt');
      await C.ctx.close();
    }
    const ok = !!(datei && mitDatei && mitDatei.ok);
    return { ok, wert: 'Speichern über Befehl «Projektdatei speichern»: ' + (datei ? 'Datei ' + (datei.bytes / 1024).toFixed(1) + ' kB' : 'KEINE Datei, Meldung «' + speichernMeldung.slice(0, 160) + '»') + '; Laden der eigenen Datei: ' + (mitDatei ? mitDatei.text : 'entfällt') + '; Laden einer von Hand gebauten htmldossier-Projektdatei: ' + mitHand.text + (hinweis ? ' | Hinweis: ' + hinweis : '') };
  });

  // ------------------------------------------------------------------ K2-3
  await kriterium('K2-3', 'Projektdatei über 40 MB: klare Warnung statt unlesbarer Datei (SONST-Q08)', async () => {
    const A = await neueSeite('K2-3/A');
    await neuesDokument(A.page, 'K2 Gross');
    const aufbau = await A.page.evaluate(async (mb) => {
      /* localStorage fasst nur ca. 5 MB: Ablage der Testseite durch Arbeitsspeicher ersetzen (siehe Kopfkommentar) */
      const store = {};
      LW.ablage.mediumSpeichern = (docId, m) => { const id = m.id || LW.neueId('m'); store[id] = { id, typ: m.typ, b64: m.b64, bpx: m.bpx || 0, hpx: m.hpx || 0, name: m.name || '', groesse: Math.floor(m.b64.length * 3 / 4) }; return Promise.resolve(id); };
      LW.ablage.mediumLaden = mid => store[mid] ? Promise.resolve(Object.assign({}, store[mid])) : Promise.reject(new Error('Ein Bild fehlt in der Ablage.'));
      LW.ablage.medienVerknuepfen = () => Promise.resolve();
      const n = Math.floor(mb * 1024 * 1024 / 4) * 4;   // Zeichen Base64, Vielfaches von 4
      const m = await LW.medien.speichere({ typ: 'image/png', b64: 'A'.repeat(n), bpx: 100, hpx: 100, name: 'gross.png' }, LW.zustand.doc.id);
      LW.aendern('K2 Gross', d => { const s = d.seiten[0]; s.rahmen.push(LW.neuerBildrahmen(m, 10, 10, 40)); });
      return { b64: n, id: m.id, drin: LW.medienIds(LW.zustand.doc).indexOf(m.id) >= 0 };
    }, GROSS_MB);
    if (!aufbau.drin) throw new Error('Testlage nicht hergestellt: grosses Medium nicht im Dokument');
    await A.page.evaluate(() => { window.__meldungen.length = 0; });
    const datei = await speichern(A.page, 180000);
    /* Auf Ruhe warten: kein Fortschritt mehr offen */
    await A.page.waitForFunction(() => !document.querySelector('.lw-toast--laeuft') || !!document.querySelector('[role=dialog],[role=alertdialog]'), null, { timeout: 60000, polling: 100 });
    const alle = await meldungen(A.page);
    const sichtbarJetzt = await A.page.evaluate(() => Array.from(document.querySelectorAll('[role=dialog],[role=alert],[role=status],.lw-toast,.lw-hinweis')).map(e => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 600)).filter(Boolean));
    const texte = alle.concat(sichtbarJetzt);
    const WARN = /(\bMB\b|zu gross|zu groß|Grösse|Grenze|Lesegrenze|zu viele? Daten|nicht mehr (ge)?(öffnen|lesen|geöffnet|gelesen)|nicht (ge)?(öffnen|lesen)|unlesbar|lässt sich .* nicht)/i;
    const warnung = texte.filter(t => WARN.test(t) && !/^Die Projektdatei wird gespeichert/.test(t)).filter((t, i, a) => a.indexOf(t) === i);
    let laden = '';
    if (datei && datei.bytes > LIMIT) {
      /* Beleg für die Folge: kann das Programm die eigene Datei wieder lesen? */
      const B = await neueSeite('K2-3/B');
      await B.page.evaluate(() => { window.__meldungen.length = 0; });
      const wahl = B.page.waitForEvent('filechooser', { timeout: 10000 });
      await B.page.evaluate(() => { LW.fuehreAus('projekt.laden'); });
      await (await wahl).setFiles(datei.pfad);
      await B.page.waitForFunction(() => (LW.zustand.doc && LW.zustand.doc.titel === 'K2 Gross') || window.__meldungen.length > 0, null, { timeout: 120000, polling: 100 });
      const mm = await meldungen(B.page);
      const geladen = await B.page.evaluate(() => !!(LW.zustand.doc && LW.zustand.doc.titel === 'K2 Gross'));
      laden = geladen ? ' | Laden der eigenen Datei: geht' : ' | Laden der eigenen Datei: abgelehnt mit «' + (mm[mm.length - 1] || '').slice(0, 200) + '»';
      await B.ctx.close();
    }
    await A.ctx.close();
    const mbDatei = datei ? (datei.bytes / 1048576).toFixed(1).replace('.', ',') + ' MB' : 'keine Datei';
    const ok = warnung.length > 0 || (!!datei && datei.bytes <= LIMIT);
    const wort = warnung.length ? ' | Wortlaut der Meldung: «' + warnung[0].slice(0, 300) + '»' : (texte.length ? ' | letzte Meldungen: ' + JSON.stringify(texte.slice(-2).map(t => t.slice(0, 120))) : ' | keine Meldung');
    return { ok, wert: 'Medium ' + (aufbau.b64 / 1048576).toFixed(0) + ' MB Base64; Ergebnis: ' + mbDatei + ' erzeugt, Warnung ' + (warnung.length ? 'ja' : 'nein') + wort + laden };
  });

  await browser.close(); if (srv) srv.close();
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* egal */ }

  // ------------------------------------------------------------------ Ausgabe
  let rot = 0, technisch = 0;
  console.log('Prüfung Paket K2 gegen ' + url.replace(/127\.0\.0\.1:\d+/, '127.0.0.1:<Port>'));
  for (const r of ergebnisse) {
    if (r.technisch) { technisch++; console.log('FEHLER ' + r.id + ' ' + r.titel + ' — technisch gescheitert: ' + r.wert); continue; }
    if (!r.ok) rot++;
    console.log((r.ok ? 'ok     ' : 'ROT    ') + r.id + ' ' + r.titel + ' — ' + r.wert);
  }
  if (jsFehler.length) console.log('Seitenfehler (pageerror) während der Läufe, nicht bewertet: ' + jsFehler.length + ' — ' + jsFehler.slice(0, 2).join(' | '));
  process.exitCode = technisch ? 2 : rot ? 1 : 0;
})().catch(e => { console.log('FEHLER technisch: ' + String(e && e.stack || e).slice(0, 800)); process.exit(2); });

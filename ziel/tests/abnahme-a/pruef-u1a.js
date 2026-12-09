// Abnahmeprüfung von A für Paket U1a (SPEC.md «Paket U1a»): Lernpfad-HTML startet mit einem Klick in «Frei gestalten».
// Ergebnis ist Ja/Nein: Exit 0 = alles grün, Exit 1 = mindestens ein Punkt ROT, Exit 2 = Prüfung selbst gescheitert.
// Es wird nichts am Programm geändert und nichts gebaut: geprüft wird das vorhandene gebaute Programm (ziel/neu/index.html).
//
// Aufruf:  node ziel/tests/abnahme-a/pruef-u1a.js [PFAD-ODER-URL]
//   ohne Argument: ziel/neu/index.html (vorher bauen: cd ziel && /usr/bin/python3 -I bauen.py)
//   Pfad:  eine andere index.html, z. B. der Build des Pull Requests (ihr Ordner wird auf einem freien Port ausgeliefert)
//   URL:   http://… oder file://… wird unverändert geöffnet
// Umgebung: LW_ZEIGEN=1 Browser sichtbar; LW_CHROMIUM=pfad eigener Chromium (sonst der von Playwright).
// Voraussetzung: Playwright ist vorhanden (require('playwright')), wie bei tippen-gross.js. Nichts wird installiert.
//
// Geprüft wird mit einem kleinen Lernpfad-HTML, das das Skript selbst als Text erzeugt (2 Seiten, Daumenregister und Fussleiste,
// keine fremde Datei). Der Weg ist der echte der Oberfläche: Bibliothek, «Datei übernehmen», Dateiwähler (seit U1c ohne Menü).
//   Punkt 1  Kein Zwischendialog; das Dokument ist im Zustand «Frei gestalten».
//   Punkt 2  Nach der Übernahme gibt es den Knopf «Anders übernehmen …» (Wortlaut tolerant: mit/ohne Auslassungspunkte, Gross-/Kleinschreibung);
//            ein Klick bietet die drei übrigen Modi an (Knöpfe oder Menüeinträge mit «Bearbeitbar», «Original», «Baustein»).
//   Punkt 3  Jeder der drei Modi übernimmt dieselbe Datei im gewählten Modus, nachgewiesen am Dokumentzustand (Tabelle unten), je Modus
//            in einem frischen Browser-Kontext (leere Ablage). Damit gilt auch «kein Funktionsverlust: alle 4 Modi erreichbar» (Frei: Punkt 1).
//   Punkt 4  Keine Seitenfehler (pageerror) und keine Konsolenfehler in allen Läufen (bekannt und ausgenommen: 404 auf /schriften/*.woff2|ttf,
//            ziel/CLAUDE.md Run-Book, «nur zwei 404 für Schriften»).
//
// WORAN DIE VIER MODI AM DOKUMENTZUSTAND ERKANNT WERDEN (gelesen im Quelltext und gemessen am heutigen Build, 9.12.2026, Stand main 3cc41a3;
// gemessen über den heutigen 5-Knöpfe-Dialog «Lernpfad-Dossier übernehmen», je Knopf in einem frischen Kontext, mit dem Probe-HTML dieses Skripts):
//   Frei gestalten          doc.art 'dokument', doc.herkunft.art === 'lernpfad-frei', kein doc.lernpfad;  Probe: 2 Seiten, 9 + 8 Rahmen; Ansicht 'editor'.
//                           Meldung: «Dossier frei übernommen: 2 Seiten, jedes Element ein eigener Rahmen.» (Knopf «Bericht zeigen»)
//   Bearbeitbar übernehmen  doc.art 'dokument', doc.lernpfad.studio vorhanden (Marker von LW.lernpfad.istLernpfadDoc), kein herkunft; 2 Seiten mit je 1 Rahmen;
//                           Ansicht 'editor'. Meldung: «Dossier übernommen: 2 Seiten, bearbeitbar.»
//   Original 1:1            doc.art 'htmldossier' mit doc.html (Rohtext der Seite) und doc.quelle = Dateiname. Es wird KEIN doc in LW.zustand.doc geöffnet:
//                           die Ansicht bleibt heute 'bibliothek', LW.zustand.doc bleibt null; der Nachweis ist der Ablage-Eintrag (LW.ablage.liste():
//                           art 'htmldossier', seiten 2). Meldung: «Dossier im Original übernommen: probe.html».
//   In Bausteine umwandeln  doc.art 'dokument', weder lernpfad noch herkunft; 2 Seiten mit je 1 Rahmen, doc.stories und doc.fluss vorhanden; Ansicht 'editor'.
//                           Meldung: «HTML-Datei übernommen: probe.html» (und Bericht-Dialog «HTML-Datei übernommen»).
// Dieses Skript liest dazu den Zustand der Ablage (LW.ablage.liste + LW.ablage.laden), nicht nur LW.zustand.doc, damit «Original 1:1» (öffnet kein Dokument)
// und eine mögliche Umsetzung ohne Dokumentwechsel gleich behandelt werden. Zusätzlich muss der Text der Probe («Erster Absatz der Probe») im Dokument stehen.
//
// HEUTIGER BUILD (Vergleich, gemessen): Beim Übernehmen erscheint der Dialog «Lernpfad-Dossier übernehmen» mit den Knöpfen Abbrechen, In Bausteine
// umwandeln, Original 1:1, Bearbeitbar übernehmen, Frei gestalten. Punkt 1 und 2 sind deshalb heute ROT. Damit Punkt 3 auch heute etwas misst, wählt das
// Skript, wenn es den Dialog antrifft, jeden Modus über den Dialog und zeigt die Erkennung als «Vergleich Dialog-Weg» an. Das ersetzt den Weg über
// «Anders übernehmen …» NICHT: Punkt 3 bleibt ROT, solange dieser Weg fehlt.
//
// NICHT AUTOMATISIERT (manuell, mit dem echten Dossier des Auftraggebers; das liegt nicht im Repo und wird hier nicht benutzt):
//   M1  Ein echtes Lernpfad-Dossier (mehrere Seiten, Bilder) über «Datei übernehmen» → Datei wählen: öffnet es ohne Dialog, wirkt die Seite wie «Frei gestalten»?
//   M2  Toast: bleibt «Anders übernehmen …» lange genug stehen, um ihn zu lesen und zu bedienen (Maus darüber, Tastatur: Tab, Enter, Escape)? Wirkt er zugänglich
//       (sichtbarer Fokus, Screenreader-Name)? Dieses Skript prüft nur Vorhandensein und Wirkung, nicht die Dauer.
//   M3  Nach «Anders übernehmen …»: ist klar, was mit dem zuerst übernommenen freien Dokument geschieht (bleibt es in der Bibliothek, wird es ersetzt)? Das Skript
//       akzeptiert beides und meldet nur, welche Modi in der Ablage stehen (Messwert in Punkt 3).
//   M4  Schliessen mit Escape, Abbrechen und Zurück in den Menüs von «Anders übernehmen …»: bleibt nichts halb übernommen zurück?
//   M5  Grosses Dossier (z. B. 160 Seiten): Dauer bis «Frei gestalten» geöffnet ist; das Skript misst nur ein Probe-HTML mit 2 Seiten.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');

const ZIEL = path.resolve(__dirname, '..', '..');
const arg = process.argv[2];
const T0 = Date.now();
const PROBE_TEXT = 'Erster Absatz der Probe';
const DATEI = 'probe-lernpfad.html';
const HTML = '<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>Probe Lernpfad</title><style>'
  + '.page{width:210mm;height:297mm;position:relative;background:#fff;margin:0}.band{background:#2a6;color:#fff;padding:4mm}'
  + '.thumbs{position:absolute;right:0;top:20mm}.faden2{position:absolute;bottom:5mm;left:10mm}</style></head><body>'
  + '<section class="page" id="s1"><div class="band"><span class="tag">Auftrag 1</span></div><h1>Probe Überschrift</h1><p>' + PROBE_TEXT + '.</p>'
  + '<div class="thumbs"><a class="on" href="#s1">Start</a><a href="#s2">Ende</a></div><div class="faden2"><a href="#s2">weiter</a></div></section>'
  + '<section class="page" id="s2"><h1>Zweite Seite</h1><p>Zweiter Absatz.</p>'
  + '<div class="thumbs"><a href="#s1">Start</a><a class="on" href="#s2">Ende</a></div><div class="faden2"><a href="#s1">zurück</a></div></section></body></html>';

const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
function dienen(ordner) {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ordner, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!f.startsWith(ordner)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': TYPEN[path.extname(f)] || 'application/octet-stream' }); res.end(b); });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

// Zustand aller Dokumente in der Ablage, je Modus erkannt (läuft in der Seite).
const ZUSTAND = async (probe) => {
  const o = { ansicht: LW.zustand.ansicht, offen: LW.zustand.doc ? LW.zustand.doc.id : null, eintraege: [] };
  const liste = await LW.ablage.liste();
  for (const e of liste) {
    let d = null; try { d = await LW.ablage.laden(e.id); } catch (x) { d = null; }
    if (!d) { o.eintraege.push({ id: e.id, art: e.art, modus: '?' }); continue; }
    const roh = JSON.stringify(d);
    let modus = '?';
    if (d.art === 'htmldossier') modus = 'original';
    else if (d.lernpfad && d.lernpfad.studio) modus = 'bearbeitbar';
    else if (d.herkunft && d.herkunft.art === 'lernpfad-frei') modus = 'frei';
    else if (d.art === 'dokument') modus = 'bausteine';
    const text = d.art === 'htmldossier' ? String(d.html || '').indexOf(probe) >= 0 : roh.indexOf(probe) >= 0;
    o.eintraege.push({ id: e.id, art: d.art, modus, text, seiten: (d.seiten || []).length || d.seitenZahl || 0, rahmen: d.art === 'htmldossier' ? 0 : (d.seiten || []).reduce((s, p) => s + (p.rahmen || []).length, 0) });
  }
  return o;
};
const hat = (z, modus) => z.eintraege.some(e => e.modus === modus && e.text);
const kurz = z => z.eintraege.map(e => e.modus + (e.seiten ? ' ' + e.seiten + 'S' : '') + (e.rahmen ? '/' + e.rahmen + 'R' : '')).join(' + ') || 'leer';

const MODI = [
  { id: 'bearbeitbar', re: /bearbeitbar/i, name: 'Bearbeitbar übernehmen' },
  { id: 'original', re: /original/i, name: 'Original 1:1' },
  { id: 'bausteine', re: /baustein/i, name: 'In Bausteine umwandeln' }];
const ANDERS = /anders\s+übernehmen/i;
const AUSWAHL = 'button, [role=menuitem], [role=option], [role=radio], [role=menuitemradio], a';

async function main() {
  let url, srv = null;
  if (arg && /^(https?|file):/i.test(arg)) url = arg;
  else {
    const datei = path.resolve(arg || path.join(ZIEL, 'neu', 'index.html'));
    if (!fs.existsSync(datei)) throw new Error('Datei nicht gefunden: ' + datei + ' (zuerst bauen: cd ziel && /usr/bin/python3 -I bauen.py)');
    srv = await dienen(path.dirname(datei));
    url = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(datei);
  }
  const browser = await chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
  const fehler = { js: [], konsole: [], anfragen: [] };
  const warteMs = 45000;

  // Frischer Kontext, Programm geladen, HTML über den echten Weg übergeben. Gibt { ctx, page } zurück.
  async function starte() {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => fehler.js.push(String(e.stack || e.message).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') fehler.konsole.push(m.text().slice(0, 250)); });
    page.on('response', r => { if (r.status() >= 400) fehler.anfragen.push(r.status() + ' ' + r.url()); });
    page.on('requestfailed', r => fehler.anfragen.push('FAIL ' + r.url()));
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.LW && LW.zustand && LW.zustand.ansicht && LW.ablage && document.readyState === 'complete', null, { timeout: 30000, polling: 50 });
    return { ctx, page };
  }
  async function uebergib(page) {
    // Seit U1c öffnet «Datei übernehmen» direkt den Dateiwähler (das Menü mit vier Einträgen ist entfallen, SPEC Runde 2, U1c).
    const wahl = page.waitForEvent('filechooser', { timeout: 10000 });
    await page.getByRole('button', { name: /Datei übernehmen/ }).first().click({ timeout: 10000 });
    const fc = await wahl;
    await fc.setFiles({ name: DATEI, mimeType: 'text/html', buffer: Buffer.from(HTML, 'utf8') });
  }
  // Wartet, bis ein Dialog mit Modus-Knöpfen sichtbar ist (-> 'dialog') oder ein Dokument in «Frei gestalten» in der Ablage steht (-> 'frei').
  async function wasKommt(page) {
    // Abfrage in der Seite wiederholt (Playwright wertet ein async-Prädikat in waitForFunction nicht aus, daher eigene Schleife, ohne feste Wartezeit).
    const f = async (probe) => {
      const dlg = [...document.querySelectorAll('[role=dialog]')].find(d => d.offsetParent !== null && /Frei gestalten|Original|Baustein|Bearbeitbar/i.test(d.innerText) && d.querySelectorAll('button').length >= 2);
      if (dlg) return 'dialog';
      const liste = await LW.ablage.liste();
      for (const e of liste) { const d = await LW.ablage.laden(e.id); if (d && d.herkunft && d.herkunft.art === 'lernpfad-frei') return 'frei'; }
      return '';
    };
    const ende = Date.now() + warteMs;
    while (Date.now() < ende) { const r = await page.evaluate(f, PROBE_TEXT); if (r) return r; await page.evaluate(() => new Promise(ok => setTimeout(ok, 100))); }
    throw new Error('Weder Dialog noch Dokument «Frei gestalten» nach ' + warteMs / 1000 + ' s');
  }
  const sichtbar = (page, re) => page.locator(AUSWAHL).filter({ hasText: re }).filter({ visible: true });
  async function texte(loc) { return (await loc.allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean); }
  async function anders(page) {
    const k = sichtbar(page, ANDERS).first();
    try { await k.waitFor({ state: 'visible', timeout: 8000 }); return k; } catch (e) { return null; }
  }
  async function warteModus(page, modus) {
    const ende = Date.now() + warteMs;
    while (Date.now() < ende) {
      const z = await page.evaluate('(' + ZUSTAND.toString() + ')(' + JSON.stringify(PROBE_TEXT) + ')');
      if (z.eintraege.some(e => e.modus === modus && e.text)) return true;
      await page.evaluate(() => new Promise(ok => setTimeout(ok, 100)));
    }
    return false;
  }

  const erg = []; // { punkt, ok, text }
  const vergleich = [];

  // ---------- Punkt 1 und 2 ----------
  let p1 = { ok: false, text: '' }, p2 = { ok: false, text: '' };
  {
    const { ctx, page } = await starte();
    await uebergib(page);
    const was = await wasKommt(page);
    if (was === 'dialog') {
      const dlg = page.locator('[role=dialog]').filter({ visible: true }).first();
      const titel = (await dlg.locator('h1,h2,h3,[class*=titel]').first().innerText().catch(() => '')).trim();
      const knoepfe = await texte(dlg.locator('button'));
      p1.text = 'Zwischendialog «' + titel + '» mit Knöpfen [' + knoepfe.join(' | ') + ']';
      // Es gibt noch kein Dokument in «Frei gestalten»; Punkt 2 mangels Übernahme nicht prüfbar.
      const k = await sichtbar(page, ANDERS).count();
      p2.text = 'Knopf «Anders übernehmen …» sichtbar: ' + k + ' (der Dialog steht noch; ohne Übernahme gibt es keine Meldung)';
    } else {
      const z = await page.evaluate('(' + ZUSTAND.toString() + ')(' + JSON.stringify(PROBE_TEXT) + ')');
      const frei = z.eintraege.filter(e => e.modus === 'frei' && e.text);
      const dlgNachher = await page.locator('[role=dialog]').filter({ visible: true }).count();
      p1.ok = frei.length === 1 && z.eintraege.length === 1 && dlgNachher === 0;
      p1.text = 'kein Dialog, Ablage: ' + kurz(z) + ', offen: ' + (z.offen ? 'ja' : 'nein') + ', Ansicht ' + z.ansicht + (dlgNachher ? ', offener Dialog nach Übernahme: ' + dlgNachher : '');
      const k = await anders(page);
      if (!k) {
        const toast = await page.locator('#lw-toasts').innerText().catch(() => '');
        p2.text = 'Knopf «Anders übernehmen …» nicht gefunden; Meldung: «' + toast.replace(/\s+/g, ' ').slice(0, 120) + '»';
      } else {
        await k.click();
        const gefunden = {};
        for (const m of MODI) gefunden[m.id] = await texte(sichtbar(page, m.re).filter({ hasNotText: ANDERS }));
        const alle = MODI.every(m => gefunden[m.id].length >= 1);
        p2.ok = alle;
        p2.text = 'Knopf da; angeboten: ' + MODI.map(m => m.id + '=' + (gefunden[m.id][0] ? '«' + gefunden[m.id][0] + '»' : 'FEHLT')).join(', ');
      }
    }
    await ctx.close();
  }
  erg.push({ punkt: '1  Lernpfad-HTML öffnet ohne Zwischendialog in «Frei gestalten»', ...p1 });
  erg.push({ punkt: '2  «Anders übernehmen …» da und bietet die drei übrigen Modi', ...p2 });

  // ---------- Punkt 3 ----------
  const teil = [];
  for (const m of MODI) {
    const { ctx, page } = await starte();
    let aussage = m.id + ': ';
    try {
      await uebergib(page);
      const was = await wasKommt(page);
      if (was === 'dialog') {
        // Heutiger Weg: Vergleich über den Dialog
        const dlg = page.locator('[role=dialog]').filter({ visible: true }).first();
        await dlg.getByRole('button', { name: m.re }).first().click({ timeout: 10000 });
        const ok = await warteModus(page, m.id);
        const z = await page.evaluate('(' + ZUSTAND.toString() + ')(' + JSON.stringify(PROBE_TEXT) + ')');
        vergleich.push('Vergleich Dialog-Weg «' + m.name + '»: ' + (ok ? 'erkannt als ' + m.id : 'NICHT als ' + m.id + ' erkannt') + ' (Ablage: ' + kurz(z) + ', Ansicht ' + z.ansicht + ')');
        aussage += 'Weg über «Anders übernehmen …» fehlt (Dialog-Weg statt dessen)';
        teil.push({ ok: false, text: aussage });
      } else {
        const k = await anders(page);
        if (!k) { teil.push({ ok: false, text: aussage + 'Knopf «Anders übernehmen …» fehlt' }); }
        else {
          await k.click();
          const opt = sichtbar(page, m.re).filter({ hasNotText: ANDERS }).first();
          await opt.waitFor({ state: 'visible', timeout: 8000 });
          await opt.click();
          const ok = await warteModus(page, m.id);
          const z = await page.evaluate('(' + ZUSTAND.toString() + ')(' + JSON.stringify(PROBE_TEXT) + ')');
          const e = z.eintraege.find(x => x.modus === m.id && x.text);
          // Eine Ausfallmeldung (Toast «fehler») gilt als Fehlschlag.
          const fehlerToast = await page.locator('#lw-toasts .lw-toast--fehler').count();
          teil.push({ ok: ok && !fehlerToast, text: aussage + (ok ? 'ok (Ablage: ' + kurz(z) + (e && e.seiten ? ', Seiten ' + e.seiten : '') + ')' : 'Zustand nicht erreicht (Ablage: ' + kurz(z) + ')') + (fehlerToast ? ', Fehlermeldung sichtbar' : '') });
        }
      }
    } catch (e) {
      teil.push({ ok: false, text: aussage + 'Abbruch: ' + String(e.message).split('\n')[0].slice(0, 160) });
    }
    await ctx.close();
  }
  erg.push({ punkt: '3  Jeder der drei Modi übernimmt dieselbe Datei im gewählten Modus (am Dokumentzustand)', ok: teil.every(t => t.ok), text: teil.map(t => t.text).join('; ') });

  // ---------- Punkt 4 ----------
  const neue404 = fehler.anfragen.filter(a => !/\/schriften\/.+\.(woff2|ttf)$/.test(a.replace(/^(FAIL|\d+) /, '')));
  const konsole = fehler.konsole.filter(k => !/Failed to load resource: the server responded with a status of 404/.test(k) || neue404.length);
  erg.push({ punkt: '4  Keine Seiten-/Konsolenfehler', ok: !fehler.js.length && !konsole.length && !neue404.length,
    text: fehler.js.length + ' Seitenfehler, ' + konsole.length + ' Konsolenfehler, ' + neue404.length + ' unbekannte fehlgeschlagene Anfragen'
      + (fehler.js.length ? ' [' + fehler.js[0].split('\n')[0] + ']' : '') + (konsole.length ? ' [' + konsole[0] + ']' : '') + (neue404.length ? ' [' + neue404[0] + ']' : '') });

  await browser.close(); if (srv) srv.close();
  console.log('Abnahme U1a gegen ' + url.replace(/^http:\/\/127\.0\.0\.1:\d+/, 'http://127.0.0.1:<Port>'));
  erg.forEach(r => console.log((r.ok ? 'ok   ' : 'ROT  ') + 'Punkt ' + r.punkt + ' — ' + r.text));
  vergleich.forEach(v => console.log('     ' + v));
  console.log('Laufzeit ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s; Ergebnis: ' + (erg.every(r => r.ok) ? 'ALLES GRÜN' : erg.filter(r => !r.ok).length + ' Punkt(e) ROT'));
  return erg.every(r => r.ok) ? 0 : 1;
}
main().then(c => process.exit(c), e => { console.log('FEHLER (technisch, Exit 2): ' + String(e && e.stack || e).slice(0, 800)); process.exit(2); });

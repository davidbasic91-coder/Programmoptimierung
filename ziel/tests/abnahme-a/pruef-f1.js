// Abnahmeprüfung von A für Paket F1 (SPEC.md «Paket F1», drei Ja/Nein-Prüfkriterien): Bildwerkzeuge bei Bildern mit Zusatzfeldern.
// Ergebnis ist Ja/Nein: Exit 0 = alles grün, Exit 1 = mindestens ein Punkt ROT, Exit 2 = Prüfung selbst gescheitert
// (z. B. eine Lage liess sich nicht herstellen, Programm startet nicht).
// Es wird nichts am Programm geändert und nichts gebaut: geprüft wird das vorhandene gebaute Programm (ziel/neu/index.html).
//
// Aufruf:  node ziel/tests/abnahme-a/pruef-f1.js [PFAD-ODER-URL]
//   ohne Argument: ziel/neu/index.html (vorher bauen: cd ziel && /usr/bin/python3 -I bauen.py)
//   Pfad:  eine andere index.html, z. B. der Build des Pull Requests (ihr Ordner wird auf einem freien Port ausgeliefert)
//   URL:   http://… oder file://… wird unverändert geöffnet
// Umgebung: LW_ZEIGEN=1 Browser sichtbar; LW_CHROMIUM=pfad eigener Chromium (sonst der von Playwright).
// Voraussetzung: Playwright ist vorhanden (require('playwright')). Nichts wird installiert.
//
// Geprüft wird VERHALTEN, nicht Umsetzung: Es wird nicht vorausgesetzt, dass es LW.felder gibt oder wie «fremd» entschieden wird.
// Jede Variante läuft in einem frischen Dokument (Weg: Bibliothek, «Neues Dokument», «Anlegen»). Ein 60×40-Bild (PNG) wird in die Ablage gelegt.
//
// PUNKT 1  Freies Bild (eigener Rahmen auf der Seite), je Variante einzeln: «Textumfluss» (Befehl umfluss.rechteck), «Rahmenstil»
//          (Kontur und Füllung am Rahmen, rahmen.stil wie 13c-rahmenstil.js sie schreibt), «Spiegelung» (Befehl ausrichten.spiegeln-h),
//          «Musterseite A» (Kopie eines Musterbildes auf der Seite: M.ueberschreibeAuf, trägt vonMuster/eigen) und «Musterseite B»
//          (das Bild liegt im Muster selbst und wird in der Musteransicht bearbeitet). Dazu zwei Zugaben: «alle drei Merkmale zusammen»
//          und «Kontrolle ohne Merkmal» (ein schlichtes freies Bild; muss auch heute grün sein, sonst misst der Test falsch).
//          Je Variante wird erst nachgewiesen, dass die Lage da ist (das Merkmal steht im Dokument), dann gemessen:
//            Rechtsklick   Echter Rechtsklick auf das Bild öffnet ein Menü mit «Zuschneiden …», «Nach links/rechts drehen», «Bild ersetzen …»
//                          (alle vorhanden und nicht gesperrt); ein Klick auf «Nach rechts drehen» dreht das Medium (60×40 wird 40×60).
//            Doppelklick   Echter Doppelklick öffnet den Dialog «Bilder» mit den Knöpfen Ersetzen, Zuschneiden (Maus und Prozent),
//                          Drehen links/rechts, alle nicht gesperrt (kein aria-disabled, kein Hinweis «Zusatzdaten»).
//            Drehen        Befehl bild.drehen (links): neues Medium mit vertauschten Pixelmassen.
//            Zuschneiden   Befehl bild.zuschneiden-prozent: Dialog erscheint, 10 % links und oben weg, Medium ist danach 90 % × 90 % gross;
//                          Befehl bild.zuschneiden: der Zuschneide-Modus (.lw-zuschnitt) erscheint.
//            Ersetzen      Befehl bild.ersetzen: Dateiwähler erscheint; mit einem 30×50-Bild ist danach das Medium getauscht.
//          Die Befehle werden mit der Rahmen-Kennung aufgerufen (wie das Menü es tut), gemessen wird am Dokumentzustand (Medium in der Ablage).
// PUNKT 2  Bildblock im Text mit Feld «umbruch», zwei Schreibweisen einzeln: umbruch: true (wie in SPEC.md) und umbruch: { seiteVorher: true }
//          (so setzt das Programm es selbst, 10-editor.js und test-kombi.js SONST-Q04). Gemessen wird: Rechtsklick (nach Anklicken des Bildes),
//          Dialog «Bilder» (Befehl bild.werkzeug, der Weg des Werkzeug-Knopfes), Drehen, Zuschneiden (Prozent und Maus), Ersetzen. Kontrolle:
//          ein schlichter Bildblock ohne Feld. Bildblöcke haben keinen Doppelklick-Weg (kein Handler in 60-bilder.js): dort nicht gemessen.
// PUNKT 3  Geschützte Grafiken: Bildblock mit Feld diagramm, formel, schaubild oder mermaid (so legen 84-diagramme, 85-formeln, 65-schaubild,
//          84b-mermaid sie an) und freie Bildrahmen mit diesen Feldern sowie mit «symbol» (64-symbole.js). Verlangt: Im Rechtsklick-Menü steht
//          kein Zuschneiden, Drehen, Bild ersetzen; die Befehle bild.zuschneiden-prozent, bild.zuschneiden, bild.drehen, bild.ersetzen ändern
//          nichts (kein Zuschneide-Dialog, kein Zuschneide-Modus, Medium unverändert, kein Dateiwähler); beim freien Bild bietet der Doppelklick
//          keinen freigegebenen Bildzuschnitt an. Heute grün (gemessen), muss nach F1 grün bleiben.
//
// Warten: Es gibt kein waitForTimeout. Gewartet wird auf Zustände (Auswahl in der Seite mit Frist). Eine Frist ist nur die Obergrenze;
// bei «gesperrt» meldet das Programm sofort einen Hinweis («Zusatzdaten») und die Messung bricht dort ab.
//
// NICHT AUTOMATISIERT (manuell, Schrittfolge):
//   M1  Muster in der echten Oberfläche anlegen: «Musteransicht» öffnen, Bild einfügen (Bilder > Frei), schliessen; auf einer Seite das
//       Musterbild per Rechtsklick «Überschreiben» wählen, dann Zuschneiden / Drehen / Ersetzen / Doppelklick von Hand (Punkt 1, Musterseite A).
//   M2  Word-Import (.docx mit Bild nach Seitenumbruch) über «Datei übernehmen»: das Bild anklicken, Rechtsklick, Bildwerkzeuge von Hand
//       (Punkt 2 mit dem echten Import statt des gesetzten Feldes). Keine .docx im Repo, hier nicht erzeugt.
//   M3  Zuschneiden mit der Maus: Griffe ziehen und mit Enter übernehmen (das Skript prüft nur, dass der Modus aufgeht).
//   M4  Diagramm, Formel, Schaubild, Mermaid mit dem echten Dialog einfügen (Chart.js/MathJax werden bei Bedarf geladen); dann Rechtsklick und
//       Doppelklick: es darf nur das Werkzeug der Grafik erscheinen (hier sind die Felder gesetzt, nicht die Dialoge durchlaufen).
//   M5  Rückgängig (⌘Z) nach Zuschneiden/Drehen/Ersetzen: ist das alte Bild wieder da? Nicht gemessen.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');

const ZIEL = path.resolve(__dirname, '..', '..');
const arg = process.argv[2];
const T0 = Date.now();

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

/* ---------- Funktionen, die in der Seite laufen ---------- */
// Legt ein PNG der Grösse w×h in die Ablage. -> { id, bpx, hpx }
const P_MEDIUM = async ({ w, h }) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w / 3, h / 3);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const m = await LW.medien.speichere(await LW.medien.ausBlob(blob, 'f1-probe.png'), LW.zustand.doc.id);
  return { id: m.id, bpx: m.bpx, hpx: m.hpx };
};
// Zustand eines Bildes (frei: Rahmen, block: Bildblock): Kennung und Pixelmasse des Mediums, Merkmale
const P_ZUSTAND = async ({ art, id }) => {
  let o;
  if (art === 'frei') { const f = LW.objekte.finde(id); if (!f) return null; o = f.rahmen; }
  else { const f = LW.block(id); if (!f) return null; o = f.block; }
  const med = o.medienId ? await LW.medien.hole(o.medienId) : null;
  return { mid: o.medienId, bpx: med && med.bpx, hpx: med && med.hpx };
};
// Wartet auf eine Bedingung (Funktion als Text), bricht bei einem Sperr-Hinweis des Programms sofort ab.
const P_BIS = async ({ src, arg: a, ms }) => {
  const f = new Function('a', 'return (' + src + ')(a)');
  const t0 = Date.now();
  for (;;) {
    const r = await f(a);
    if (r) return { ok: true };
    const toast = [...document.querySelectorAll('#lw-toasts .lw-toast')].map(e => e.textContent.trim()).find(x => /Zusatzdaten|Wähle zuerst/.test(x));
    if (toast) return { ok: false, grund: toast.slice(0, 90) };
    if (Date.now() - t0 > ms) return { ok: false, grund: 'keine Wirkung innerhalb ' + ms + ' ms' };
    await new Promise(r2 => setTimeout(r2, 40));
  }
};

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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const seitenfehler = [];
  page.on('pageerror', e => seitenfehler.push(String(e.message).split('\n')[0].slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.LW && LW.zustand && LW.zustand.ansicht && LW.ablage && document.readyState === 'complete', null, { timeout: 30000, polling: 50 });
  const technisch = [];   // Lagen, die sich nicht herstellen liessen (Exit 2)

  const ev = (fn, a) => page.evaluate(fn, a);
  const bis = (src, a, ms) => page.evaluate(P_BIS, { src: String(src), arg: a, ms: ms || 3000 });
  const toastsLeeren = () => ev(() => { document.querySelectorAll('#lw-toasts .lw-toast').forEach(e => e.remove()); });
  const toastText = () => ev(() => [...document.querySelectorAll('#lw-toasts .lw-toast')].map(e => e.textContent.trim()).join(' | ').slice(0, 120));
  async function neuesDokument(titel) {
    if (await ev(() => LW.zustand.ansicht !== 'bibliothek')) { await ev(() => LW.zeigeAnsicht('bibliothek')); await page.waitForFunction(() => LW.zustand.ansicht === 'bibliothek', null, { timeout: 8000, polling: 50 }); }
    await page.getByRole('button', { name: 'Neues Dokument' }).first().click({ timeout: 8000 }).catch(async e => { throw new Error('Neues Dokument nicht klickbar; Ansicht ' + (await ev(() => LW.zustand.ansicht)) + ', Dialog: ' + (await ev(() => (document.querySelector('[role=dialog]') || {}).textContent || '-')).slice(0, 80) + ', Menü: ' + (await ev(() => !!document.querySelector('#lw-menues .lw-menu')))); });
    await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
    await page.getByRole('button', { name: 'Anlegen' }).click();
    await page.waitForFunction(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('#lw-seiten [contenteditable="true"]'), null, { timeout: 20000, polling: 50 });
  }
  async function dialogZu() {
    for (let i = 0; i < 4; i++) {
      if (!(await ev(() => !!document.querySelector('#lw-dialoge .lw-schleier, [role=dialog]')))) break;
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#lw-dialoge .lw-schleier, [role=dialog]'), null, { timeout: 1500, polling: 30 }).catch(() => {});
    }
  }
  async function menuZu() { if (await ev(() => !!document.querySelector('#lw-menues .lw-menu'))) await page.keyboard.press('Escape'); }
  async function mitte(sel) {
    const el = page.locator(sel).first();
    await el.scrollIntoViewIfNeeded();
    const bx = await el.boundingBox();
    if (!bx) throw new Error('Kein Kasten für ' + sel);
    return { x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 };
  }
  const selFrei = id => '#lw-seiten .lw-rahmen[data-rahmen="' + id + '"]';
  const selBlock = id => '#lw-seiten [data-block="' + id + '"]';

  // Menüeinträge nach einem Rechtsklick: [{ text, gesperrt }]
  async function rechtsklick(art, id) {
    await toastsLeeren();
    const sel = art === 'frei' ? selFrei(id) : selBlock(id);
    if (art === 'block') { const c0 = await mitte(sel); await page.mouse.click(c0.x, c0.y); }   // Block: erst anwählen
    const c = await mitte(sel);
    await page.mouse.click(c.x, c.y, { button: 'right' });
    try { await page.waitForSelector('#lw-menues .lw-menu', { timeout: 3000 }); } catch (e) { return null; }
    return ev(() => [...document.querySelectorAll('#lw-menues .lw-menu [role=menuitem]')].map(e => ({ text: e.textContent.trim(), gesperrt: e.disabled || e.getAttribute('aria-disabled') === 'true' })));
  }
  async function menuKlick(re) {
    await ev(src => { const re2 = new RegExp(src); const e = [...document.querySelectorAll('#lw-menues .lw-menu [role=menuitem]')].find(x => re2.test(x.textContent.trim())); if (e) e.click(); }, re.source);
  }
  const hatEintrag = (menu, re) => !!menu && menu.some(m => re.test(m.text) && !m.gesperrt);
  const MENUE = [['Bild ersetzen', /^Bild ersetzen/], ['Zuschneiden', /^Zuschneiden/], ['Drehen links', /^Nach links drehen/], ['Drehen rechts', /^Nach rechts drehen/]];

  // Dialog «Bilder»: Knöpfe und Sperren. -> { offen, knoepfe: { ersetzen: frei|gesperrt|fehlt, … }, zusatz }
  async function bilderDialogLesen() {
    return ev(() => {
      const dlg = [...document.querySelectorAll('[role=dialog]')].find(d => d.querySelector('[data-aktion=zuschneiden]'));
      if (!dlg) return { offen: false };
      const k = {};
      ['ersetzen', 'zuschneiden', 'prozent', 'links', 'rechts'].forEach(n => { const b = dlg.querySelector('[data-aktion=' + n + ']'); k[n] = !b ? 'fehlt' : b.getAttribute('aria-disabled') === 'true' || b.disabled ? 'gesperrt' : 'frei'; });
      return { offen: true, knoepfe: k, zusatz: /Zusatzdaten/.test(dlg.textContent) };
    });
  }
  const dialogOk = d => d && d.offen && !d.zusatz && Object.values(d.knoepfe).every(v => v === 'frei');

  // Drehen / Zuschneiden / Ersetzen am Dokumentzustand
  async function wartePixel(art, id, vor, w, h, ms) {
    return page.evaluate(P_BIS, {
      src: '(async function (a) { var f = a.art === "frei" ? LW.objekte.finde(a.id) : LW.block(a.id); if (!f) return false; var o = f.rahmen && a.art === "frei" ? f.rahmen : f.block; if (!o || o.medienId === a.vorId) return false; var m = await LW.medien.hole(o.medienId); return !!m && m.bpx === a.w && m.hpx === a.h; })',
      arg: { art, id, vorId: vor.mid, w, h }, ms: ms || 3000
    });
  }
  async function drehen(art, id, richtung, via) {
    const vor = await ev(P_ZUSTAND, { art, id });
    if (!vor || !vor.bpx) return { ok: false, text: 'Medium nicht lesbar' };
    await toastsLeeren();
    if (via === 'menue') await menuKlick(richtung === 'rechts' ? /^Nach rechts drehen/ : /^Nach links drehen/);
    else await ev(a => LW.fuehreAus('bild.drehen', a.art === 'frei' ? { rahmenId: a.id, richtung: a.r } : { blockId: a.id, richtung: a.r }), { art, id, r: richtung });
    const w = await wartePixel(art, id, vor, vor.hpx, vor.bpx);
    return w.ok ? { ok: true, text: vor.bpx + '×' + vor.hpx + ' → ' + vor.hpx + '×' + vor.bpx } : { ok: false, text: w.grund + (via === 'menue' ? ' (Menüeintrag)' : '') };
  }
  async function zuschneiden(art, id) {
    const vor = await ev(P_ZUSTAND, { art, id });
    if (!vor || !vor.bpx) return { ok: false, text: 'Medium nicht lesbar' };
    const arg = art === 'frei' ? { rahmenId: id } : { blockId: id };
    await toastsLeeren();
    await ev(a => LW.fuehreAus('bild.zuschneiden-prozent', a), arg);
    const d = await bis(() => { const i = document.querySelector('[role=dialog] input[data-feld=l]'); return !!i; }, null, 3000);
    let prozent;
    if (!d.ok) prozent = { ok: false, text: 'Prozent-Dialog: ' + d.grund };
    else {
      await page.locator('[role=dialog] input[data-feld=l]').fill('10');
      await page.locator('[role=dialog] input[data-feld=o]').fill('10');
      await page.locator('[role=dialog]').getByRole('button', { name: 'Zuschneiden', exact: true }).click();
      const w = await wartePixel(art, id, vor, Math.round(vor.bpx * 0.9), Math.round(vor.hpx * 0.9));
      prozent = w.ok ? { ok: true, text: 'Prozent: ' + vor.bpx + '×' + vor.hpx + ' → ' + Math.round(vor.bpx * 0.9) + '×' + Math.round(vor.hpx * 0.9) } : { ok: false, text: 'Prozent: ' + w.grund };
    }
    await dialogZu();
    await toastsLeeren();
    await ev(a => LW.fuehreAus('bild.zuschneiden', a), arg);
    const m = await bis(() => !!document.querySelector('.lw-zuschnitt'), null, 3000);
    const maus = m.ok ? { ok: true, text: 'Maus-Modus geht auf' } : { ok: false, text: 'Maus-Modus: ' + m.grund };
    if (m.ok) await page.keyboard.press('Escape');
    await ev(() => { document.querySelectorAll('.lw-zuschnitt, .lw-zuschnitt-leiste').forEach(e => e.remove()); });
    return { ok: prozent.ok && maus.ok, text: prozent.text + '; ' + maus.text };
  }
  const PNG30x50 = async () => ev(async () => {
    const cv = document.createElement('canvas'); cv.width = 30; cv.height = 50; const g = cv.getContext('2d'); g.fillStyle = '#36c'; g.fillRect(0, 0, 30, 50);
    return cv.toDataURL('image/png').split(',')[1];
  });
  async function ersetzen(art, id) {
    const vor = await ev(P_ZUSTAND, { art, id });
    if (!vor || !vor.bpx) return { ok: false, text: 'Medium nicht lesbar' };
    await toastsLeeren();
    const wahl = page.waitForEvent('filechooser', { timeout: 3000 }).then(fc => fc, () => null);
    await ev(a => LW.fuehreAus('bild.ersetzen', a.art === 'frei' ? { rahmenId: a.id } : { blockId: a.id }), { art, id });
    const fc = await wahl;
    if (!fc) return { ok: false, text: 'kein Dateiwähler' + (await toastText() ? ' (Meldung: ' + (await toastText()) + ')' : '') };
    await fc.setFiles({ name: 'f1-neu.png', mimeType: 'image/png', buffer: Buffer.from(await PNG30x50(), 'base64') });
    const w = await wartePixel(art, id, vor, 30, 50);
    return w.ok ? { ok: true, text: vor.bpx + '×' + vor.hpx + ' → 30×50' } : { ok: false, text: w.grund };
  }
  async function doppelklick(id) {
    await toastsLeeren();
    const c = await mitte(selFrei(id));
    await page.mouse.dblclick(c.x, c.y);
    const d = await bis(() => !!document.querySelector('[role=dialog] [data-aktion=zuschneiden]'), null, 2500);
    const lesen = await bilderDialogLesen();
    await dialogZu();
    return { d, lesen };
  }

  /* ---------- Lagen herstellen ---------- */
  // Legt ein freies Bild (Rahmen) an; merkmale: Liste aus 'umfluss' | 'stil' | 'spiegel'; extra: Felder, die am Rahmen gesetzt werden
  async function freiAnlegen(merkmale, extra) {
    return ev(async a => {
      const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40;
      const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 60, 40); g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 14);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      const m = await LW.medien.speichere(await LW.medien.ausBlob(blob, 'f1-probe.png'), LW.zustand.doc.id);
      const O = LW.objekte;
      const id = O.einfuegen(LW.neuerBildrahmen(m, 30, 60, 60), { titel: 'F1 Probe' });
      if (!id) return { fehler: 'Bild liess sich nicht einfügen' };
      if (a.extra) O.aendere('F1 Zusatzfelder', liste => { liste.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(a.extra)))); }, [id]);
      if (a.merkmale.indexOf('umfluss') >= 0) { O.waehle([id]); LW.fuehreAus('umfluss.rechteck'); }
      if (a.merkmale.indexOf('stil') >= 0) O.aendere('F1 Rahmenstil', liste => { liste.forEach(r => { r.stil = { kontur: { farbe: '#CC3300', breite: 1.5, art: 'voll' }, fuellung: '#FFF2CC' }; }); }, [id]);
      if (a.merkmale.indexOf('spiegel') >= 0) { O.waehle([id]); LW.fuehreAus('ausrichten.spiegeln-h'); }
      O.waehle([id]);
      const f = O.finde(id), r = f && f.rahmen;
      return { id, lage: r ? { umfluss: r.umfluss || null, stil: !!r.stil, spiegelH: !!r.spiegelH, vonMuster: r.vonMuster || null } : null };
    }, { merkmale, extra: extra || null });
  }
  // Musterseite A: Musterbild in doc.master, auf der Seite überschrieben (Kopie mit vonMuster)
  async function musterA() {
    return ev(async () => {
      const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40; const g = cv.getContext('2d'); g.fillStyle = '#3a6'; g.fillRect(0, 0, 60, 40); g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 14);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      const m = await LW.medien.speichere(await LW.medien.ausBlob(blob, 'f1-muster.png'), LW.zustand.doc.id);
      LW.aendern('F1 Muster', d => { d.master = { hintergrund: null, elemente: [{ id: 'f1mu', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 30, y: 60, b: 60, h: 40, medienId: m.id }] }; });
      const sid = LW.zustand.doc.seiten[0].id;
      LW.muster.ueberschreibeAuf(sid, 'f1mu');
      const k = LW.zustand.doc.seiten[0].rahmen.filter(r => r.vonMuster)[0];
      if (!k) return { fehler: 'Musterbild liess sich auf der Seite nicht überschreiben' };
      LW.objekte.waehle([k.id]);
      return { id: k.id, lage: { vonMuster: k.vonMuster, eigen: Array.isArray(k.eigen) } };
    });
  }
  // Musterseite B: das Bild im Muster, Musteransicht offen
  async function musterB() {
    const r = await ev(async () => {
      const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40; const g = cv.getContext('2d'); g.fillStyle = '#3a6'; g.fillRect(0, 0, 60, 40); g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 14);
      const blob = await new Promise(r2 => cv.toBlob(r2, 'image/png'));
      const m = await LW.medien.speichere(await LW.medien.ausBlob(blob, 'f1-muster.png'), LW.zustand.doc.id);
      LW.aendern('F1 Muster', d => { d.master = { hintergrund: null, elemente: [{ id: 'f1mu', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 30, y: 60, b: 60, h: 40, medienId: m.id }] }; });
      LW.fuehreAus('muster.ansicht');
      return true;
    });
    if (!r) return { fehler: 'Musteransicht öffnete nicht' };
    try { await page.waitForFunction(() => LW.zustand.doc.seiten.some(s => s.musterSeite) && document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="f1mu"]'), null, { timeout: 8000, polling: 50 }); }
    catch (e) { return { fehler: 'Musteransicht zeigt das Musterbild nicht' }; }
    await ev(() => LW.objekte.waehle(['f1mu']));
    const lage = await ev(() => { const f = LW.objekte.finde('f1mu'); const s = f && f.seite; return { musterSeite: !!(s && s.musterSeite), vonMuster: f && f.rahmen.vonMuster || null }; });
    return { id: 'f1mu', lage };
  }
  // Bildblock im Text; felder: Zusatzfelder des Blocks. Gibt die Block-Kennung zurück.
  async function blockAnlegen(felder) {
    const r = await ev(async f => {
      const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40; const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 60, 40); g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 14);
      const blob = await new Promise(r2 => cv.toBlob(r2, 'image/png'));
      const m = await LW.medien.speichere(await LW.medien.ausBlob(blob, 'f1-probe.png'), LW.zustand.doc.id);
      const bl = LW.neuerBildblock(m, 60);
      Object.keys(f).forEach(k => { bl[k] = JSON.parse(JSON.stringify(f[k])); });
      let ok = false;
      LW.aendern('F1 Bildblock', d => {
        const rahmen = d.seiten[0].rahmen.filter(r2 => r2.typ === 'text' && r2.rolle === 'haupt')[0] || d.seiten[0].rahmen.filter(r2 => r2.typ === 'text' && Array.isArray(r2.bloecke))[0];
        if (!rahmen) return;
        const nb = rahmen.bloecke.slice(); nb.push(bl); nb.push(LW.neuerBlock('standard'));
        rahmen.bloecke = nb; ok = true;   // Story-sicher, wie 83-grafik.js
      });
      return ok ? { id: bl.id } : { fehler: 'Kein Textrahmen für den Bildblock' };
    }, felder);
    if (r.fehler) return r;
    try { await page.waitForFunction(id => !!document.querySelector('#lw-seiten [data-block="' + id + '"] img, #lw-seiten [data-block="' + id + '"]'), r.id, { timeout: 8000, polling: 50 }); }
    catch (e) { return { fehler: 'Bildblock erscheint nicht in der Seite' }; }
    const da = await ev(id => { const f = LW.block(id); return !!f && f.block.typ === 'bild'; }, r.id);
    if (!da) return { fehler: 'LW.block findet den Bildblock nicht' };
    return r;
  }
  const lageText = l => l ? Object.keys(l).filter(k => l[k]).join('+') || 'ohne' : '?';

  /* ---------- Messung einer Variante ---------- */
  // art 'frei' | 'block'; opt.doppelklick: Doppelklick messen; opt.dialogBefehl: «Bilder»-Dialog über Befehl (Block)
  async function messeWerkzeuge(art, id, opt) {
    const e = {};
    // Doppelklick (frei) bzw. Werkzeug-Dialog über Befehl (Block)
    if (art === 'frei') {
      log('doppelklick'); const { d, lesen } = await doppelklick(id);
      e.doppelklick = dialogOk(lesen) ? { ok: true, text: 'Dialog «Bilder», alle 5 Werkzeuge frei' }
        : { ok: false, text: !lesen.offen ? 'öffnet keinen Bildwerkzeug-Dialog (' + d.grund + ')' : 'Dialog da, gesperrt/fehlt: ' + Object.entries(lesen.knoepfe).filter(kv => kv[1] !== 'frei').map(kv => kv[0] + '=' + kv[1]).join(',') + (lesen.zusatz ? ', Hinweis «Zusatzdaten»' : '') };
    } else {
      await toastsLeeren();
      await ev(i => LW.fuehreAus('bild.werkzeug', { blockId: i }), id);
      const d = await bis(() => !!document.querySelector('[role=dialog] [data-aktion=zuschneiden]'), null, 2500);
      const lesen = await bilderDialogLesen();
      e.dialog = dialogOk(lesen) ? { ok: true, text: 'Dialog «Bilder», alle 5 Werkzeuge frei' }
        : { ok: false, text: !lesen.offen ? 'Dialog «Bilder» öffnet nicht (' + d.grund + ')' : 'Dialog da, gesperrt/fehlt: ' + Object.entries(lesen.knoepfe).filter(kv => kv[1] !== 'frei').map(kv => kv[0] + '=' + kv[1]).join(',') + (lesen.zusatz ? ', Hinweis «Zusatzdaten»' : '') };
      await dialogZu();
    }
    // Rechtsklick
    log('rechtsklick'); const menu = await rechtsklick(art, id);
    if (!menu) e.rechtsklick = { ok: false, text: 'kein Menü' };
    else {
      const fehlt = MENUE.filter(m => !hatEintrag(menu, m[1])).map(m => m[0]);
      if (fehlt.length) { e.rechtsklick = { ok: false, text: 'Menü ohne: ' + fehlt.join(', ') }; await menuZu(); }
      else {
        const dr = await drehen(art, id, 'rechts', 'menue');
        e.rechtsklick = dr.ok ? { ok: true, text: 'Menü vollständig, «Nach rechts drehen» wirkt (' + dr.text + ')' } : { ok: false, text: 'Menü vollständig, aber ' + dr.text };
        await menuZu();
      }
    }
    await dialogZu();
    log('drehen'); e.drehen = await drehen(art, id, 'links', 'befehl');
    log('zuschneiden'); e.zuschneiden = await zuschneiden(art, id);
    log('ersetzen'); e.ersetzen = await ersetzen(art, id);
    return e;
  }

  /* ---------- Messung einer geschützten Grafik ---------- */
  async function messeGeschuetzt(art, id) {
    const probleme = [];
    const vor = await ev(P_ZUSTAND, { art, id });
    // Rechtsklick-Menü
    const menu = await rechtsklick(art, id);
    const bad = menu ? MENUE.filter(m => hatEintrag(menu, m[1])).map(m => m[0]) : [];
    if (bad.length) probleme.push('Menü bietet ' + bad.join(', '));
    await menuZu();
    if (art === 'frei') {   // Doppelklick: kein freigegebener Bildzuschnitt
      const { lesen } = await doppelklick(id);
      if (lesen.offen && (lesen.knoepfe.zuschneiden === 'frei' || lesen.knoepfe.prozent === 'frei')) probleme.push('Doppelklick bietet Zuschneiden');
    }
    const arg = art === 'frei' ? { rahmenId: id } : { blockId: id };
    // Zuschneiden (Prozent): kein Dialog
    await toastsLeeren();
    await ev(a => LW.fuehreAus('bild.zuschneiden-prozent', a), arg);
    const d = await bis(() => !!document.querySelector('[role=dialog] input[data-feld=l]'), null, 1500);
    if (d.ok) probleme.push('Zuschneide-Dialog öffnet');
    await dialogZu();
    // Zuschneiden (Maus)
    await toastsLeeren();
    await ev(a => LW.fuehreAus('bild.zuschneiden', a), arg);
    const m = await bis(() => !!document.querySelector('.lw-zuschnitt'), null, 1500);
    if (m.ok) { probleme.push('Zuschneide-Modus geht auf'); await page.keyboard.press('Escape'); }
    await ev(() => { document.querySelectorAll('.lw-zuschnitt, .lw-zuschnitt-leiste').forEach(e => e.remove()); });
    // Drehen
    await toastsLeeren();
    await ev(a => { LW.fuehreAus('bild.drehen', Object.assign({ richtung: 'rechts' }, a)); }, arg);
    const dr = await bis(async a => { const f = a.art === 'frei' ? LW.objekte.finde(a.id) : LW.block(a.id); const o = f && (a.art === 'frei' ? f.rahmen : f.block); return !!o && o.medienId !== a.vorId; }, { art, id, vorId: vor.mid }, 1500);
    if (dr.ok) probleme.push('Drehen ändert das Medium');
    // Ersetzen
    await toastsLeeren();
    let fcGesehen = null;
    const hoerer = fc => { fcGesehen = fc; };
    page.once('filechooser', hoerer);
    await ev(a => LW.fuehreAus('bild.ersetzen', a), arg);
    const fcw = await bis(() => !!document.querySelector('input[data-lw-bildwahl]'), null, 1500);
    if (fcGesehen || fcw.ok) { probleme.push('Dateiwähler für Ersetzen öffnet'); if (fcGesehen) await fcGesehen.setFiles([]).catch(() => {}); }
    page.off('filechooser', hoerer);
    await ev(() => { document.querySelectorAll('input[data-lw-bildwahl]').forEach(e => e.remove()); });
    const nach = await ev(P_ZUSTAND, { art, id });
    if (nach && vor && nach.mid !== vor.mid && !probleme.some(p => /Drehen|Ersetzen/.test(p))) probleme.push('Medium hat sich geändert');
    return { ok: probleme.length === 0, text: probleme.length ? probleme.join('; ') : 'geschützt: kein Menüeintrag, kein Dialog, Medium unverändert' };
  }

  const log = m => { if (process.env.LW_LOG) console.error(((Date.now() - T0) / 1000).toFixed(1) + ' ' + m); };
  const erg = [];   // { punkt, ok, text, zeilen: [{ ok, text }] }
  const WERKZEUGE = [['rechtsklick', 'Rechtsklick'], ['doppelklick', 'Doppelklick'], ['dialog', 'Werkzeug-Dialog'], ['drehen', 'Drehen'], ['zuschneiden', 'Zuschneiden'], ['ersetzen', 'Ersetzen']];
  function varianteZeile(name, lage, e) {
    const teile = WERKZEUGE.filter(w => e[w[0]]).map(w => w[1] + ' ' + (e[w[0]].ok ? 'ok' : 'ROT') + ' [' + e[w[0]].text + ']');
    return { ok: WERKZEUGE.filter(w => e[w[0]]).every(w => e[w[0]].ok), text: name + ' (Lage: ' + lageText(lage) + '): ' + teile.join('; ') };
  }

  // ---------- Punkt 1 ----------
  const v1 = [
    { name: 'Textumfluss', her: () => freiAnlegen(['umfluss']) },
    { name: 'Rahmenstil', her: () => freiAnlegen(['stil']) },
    { name: 'Spiegelung', her: () => freiAnlegen(['spiegel']) },
    { name: 'Musterseite A (Kopie auf der Seite)', her: () => musterA() },
    { name: 'Musterseite B (Bild in der Musteransicht)', her: () => musterB() },
    { name: 'Zugabe: alle drei Merkmale zusammen', her: () => freiAnlegen(['umfluss', 'stil', 'spiegel']) },
    { name: 'Kontrolle: schlichtes freies Bild ohne Merkmal', her: () => freiAnlegen([]) }];
  const z1 = [];
  for (const v of v1) {
    try {
      log('Punkt 1 ' + v.name); await neuesDokument('F1 ' + v.name.slice(0, 20));
      const h = await v.her();
      if (h.fehler) { technisch.push('Punkt 1, ' + v.name + ': ' + h.fehler); z1.push({ ok: false, name: v.name, text: v.name + ': Lage nicht herstellbar: ' + h.fehler, kontrolle: /Kontrolle|Zugabe/.test(v.name) }); continue; }
      // Lage prüfen: das Merkmal muss im Dokument stehen
      const l = h.lage || {};
      const soll = /Textumfluss/.test(v.name) ? l.umfluss : /Rahmenstil/.test(v.name) ? l.stil : /Spiegelung/.test(v.name) ? l.spiegelH : /Musterseite A/.test(v.name) ? l.vonMuster : /Musterseite B/.test(v.name) ? l.musterSeite : /alle drei/.test(v.name) ? (l.umfluss && l.stil && l.spiegelH) : true;
      if (!soll) { technisch.push('Punkt 1, ' + v.name + ': Lage nicht erreicht (' + JSON.stringify(l) + ')'); z1.push({ ok: false, name: v.name, text: v.name + ': Lage nicht erreicht ' + JSON.stringify(l), kontrolle: /Kontrolle|Zugabe/.test(v.name) }); continue; }
      const e = await messeWerkzeuge('frei', h.id, {});
      const z = varianteZeile(v.name, l, e); z.name = v.name; z.kontrolle = /Kontrolle|Zugabe/.test(v.name);
      z1.push(z);
      if (/Musterseite B/.test(v.name)) await ev(() => { try { LW.fuehreAus('muster.ansicht'); } catch (x) { } });
    } catch (x) {
      technisch.push('Punkt 1, ' + v.name + ': ' + String(x.message).split('\n')[0].slice(0, 160));
      z1.push({ ok: false, name: v.name, text: v.name + ': Abbruch der Messung: ' + String(x.message).split('\n')[0].slice(0, 160), kontrolle: /Kontrolle|Zugabe/.test(v.name) });
    }
  }
  const z1k = z1.filter(z => !/Zugabe/.test(z.name));   // «alle drei» ist eine Zugabe und zählt nicht (die Kontrolle schon: sie muss grün sein, sonst misst der Test falsch)
  erg.push({ punkt: '1  Freies Bild mit Textumfluss, Rahmenstil, Spiegelung, auf Musterseite: Zuschneiden, Drehen, Ersetzen, Rechtsklick, Doppelklick',
    ok: z1k.every(z => z.ok), text: z1k.filter(z => z.ok).length + ' von ' + z1k.length + ' Varianten grün (' + z1k.map(z => z.name.replace(/ \(.*$/, '').replace(/^Kontrolle.*/, 'Kontrolle') + '=' + (z.ok ? 'ok' : 'ROT')).join(', ') + ')', zeilen: z1 });

  // ---------- Punkt 2 ----------
  const v2 = [
    { name: 'umbruch: true', felder: { umbruch: true } },
    { name: 'umbruch: { seiteVorher: true }', felder: { umbruch: { seiteVorher: true } } },
    { name: 'Kontrolle: schlichter Bildblock ohne Feld', felder: {} }];
  const z2 = [];
  for (const v of v2) {
    try {
      await neuesDokument('F1 Block ' + v.name.slice(0, 12));
      const h = await blockAnlegen(v.felder);
      if (h.fehler) { technisch.push('Punkt 2, ' + v.name + ': ' + h.fehler); z2.push({ ok: false, name: v.name, text: v.name + ': Lage nicht herstellbar: ' + h.fehler, kontrolle: /Kontrolle/.test(v.name) }); continue; }
      const e = await messeWerkzeuge('block', h.id, {});
      const z = varianteZeile(v.name, v.felder, e); z.name = v.name; z.kontrolle = /Kontrolle/.test(v.name);
      z2.push(z);
    } catch (x) {
      technisch.push('Punkt 2, ' + v.name + ': ' + String(x.message).split('\n')[0].slice(0, 160));
      z2.push({ ok: false, name: v.name, text: v.name + ': Abbruch der Messung: ' + String(x.message).split('\n')[0].slice(0, 160), kontrolle: /Kontrolle/.test(v.name) });
    }
  }
  erg.push({ punkt: '2  Bildblock mit «umbruch»: alle Bildwerkzeuge funktionieren',
    ok: z2.every(z => z.ok), text: z2.filter(z => z.ok).length + ' von ' + z2.length + ' Varianten grün (' + z2.map(z => z.name.replace(/^Kontrolle.*/, 'Kontrolle') + '=' + (z.ok ? 'ok' : 'ROT')).join(', ') + ')', zeilen: z2 });

  // ---------- Punkt 3 ----------
  const GRAFIK = ['diagramm', 'formel', 'schaubild', 'mermaid'];
  const v3 = [];
  GRAFIK.forEach(k => v3.push({ name: 'Bildblock mit «' + k + '»', art: 'block', felder: { [k]: { f1: 'probe' } } }));
  GRAFIK.forEach(k => v3.push({ name: 'freies Bild mit «' + k + '»', art: 'frei', felder: { [k]: { f1: 'probe' } } }));
  v3.push({ name: 'freies Bild mit «symbol»', art: 'frei', felder: { symbol: { name: 'stern', farbe: '#000000' } } });
  const z3 = [];
  for (const v of v3) {
    try {
      await neuesDokument('F1 Grafik');
      let id;
      if (v.art === 'block') { const h = await blockAnlegen(v.felder); if (h.fehler) throw new Error(h.fehler); id = h.id; }
      else { const h = await freiAnlegen([], v.felder); if (h.fehler) throw new Error(h.fehler); id = h.id; }
      const r = await messeGeschuetzt(v.art, id);
      z3.push({ ok: r.ok, name: v.name, text: v.name + ': ' + r.text });
    } catch (x) {
      technisch.push('Punkt 3, ' + v.name + ': ' + String(x.message).split('\n')[0].slice(0, 160));
      z3.push({ ok: false, name: v.name, text: v.name + ': Abbruch der Messung: ' + String(x.message).split('\n')[0].slice(0, 160) });
    }
  }
  erg.push({ punkt: '3  Diagramm, Formel, Schaubild, Mermaid (und Symbol) bleiben geschützt: kein Bildzuschnitt angeboten',
    ok: z3.every(z => z.ok), text: z3.filter(z => z.ok).length + ' von ' + z3.length + ' Fällen geschützt', zeilen: z3 });

  await browser.close(); if (srv) srv.close();
  console.log('Abnahme F1 gegen ' + url.replace(/^http:\/\/127\.0\.0\.1:\d+/, 'http://127.0.0.1:<Port>'));
  erg.forEach(r => {
    console.log((r.ok ? 'ok   ' : 'ROT  ') + 'Punkt ' + r.punkt + ' — ' + r.text);
    r.zeilen.forEach(z => console.log('       ' + (z.ok ? 'ok   ' : 'ROT  ') + z.text));
  });
  if (seitenfehler.length) console.log('Hinweis: ' + seitenfehler.length + ' Seitenfehler (pageerror), erster: ' + seitenfehler[0]);
  if (technisch.length) { console.log('TECHNISCH (Exit 2): ' + technisch.length + ' Lage(n) nicht herstellbar oder Messung abgebrochen:'); technisch.forEach(t => console.log('       ' + t)); }
  console.log('Laufzeit ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s; Ergebnis: ' + (erg.every(r => r.ok) ? 'ALLES GRÜN' : erg.filter(r => !r.ok).length + ' Punkt(e) ROT'));
  if (technisch.length) return 2;
  return erg.every(r => r.ok) ? 0 : 1;
}
main().then(c => process.exit(c), e => { console.log('FEHLER (technisch, Exit 2): ' + String(e && e.stack || e).slice(0, 800)); process.exit(2); });

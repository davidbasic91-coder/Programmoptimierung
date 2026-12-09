/* hilfen.js: Gemeinsames Gerüst der Browser-Tests (Etappe 4, Paket T1).
   Baut die Seite, startet einen kleinen Server (Node, ohne Python), öffnet Chromium über Playwright,
   sammelt JS-Fehler und Konsolenfehler, zählt Prüfungen und beendet mit Exit-Code 0 (alles grün) oder 1.

   Umgebung:
     LW_KEIN_BAU=1      nicht neu bauen (neu/index.html muss es geben)
     LW_GLAS=voll       Seite mit ?glas=voll öffnen (volle Bewegung statt Ruhemodus, TEST-05)
     LW_OHNE_ORDNER=1   lib/ und schriften/ neben index.html nicht ausliefern (Auslieferung ohne Nebenordner)
     LW_ZEIGEN=1        Browser sichtbar starten
     LW_CHROMIUM=pfad   eigener Chromium (sonst der von Playwright)

   «bekannt»: Eine Prüfung, die heute wegen eines gemeldeten Funds scheitert. Sie lässt den Lauf nicht rot werden,
   steht aber in der Ausgabe. Wird sie grün, meldet der Lauf das, damit der Vermerk entfernt wird. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');

const ZIEL = path.resolve(__dirname, '..');
const NEU = path.join(ZIEL, 'neu');

/* Playwright: zuerst aus ziel/tests/node_modules (Mac, nach `npm install` in ziel/tests), sonst global. */
function playwright() {
  try { return require(path.join(__dirname, 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

let gebaut = false;
function baue() {
  if (gebaut || process.env.LW_KEIN_BAU === '1') { gebaut = true; return; }
  execFileSync('python3', ['-I', path.join(ZIEL, 'bauen.py')], { cwd: ZIEL, stdio: ['ignore', 'ignore', 'inherit'] });
  gebaut = true;
}

const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
/* Statischer Server auf einem freien Port, nur für neu/. */
function server(opt) {
  opt = opt || {};
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      if (opt.ohneOrdner && /^\/(lib|schriften)\//.test(p)) { res.writeHead(404); res.end(); return; }
      const datei = path.join(NEU, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!datei.startsWith(NEU)) { res.writeHead(403); res.end(); return; }
      fs.readFile(datei, (e, b) => {
        if (e) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' }); res.end(b);
      });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

/* Bekannte Konsolenmeldungen: Schriften, die der Browser trotz Einbettung als Datei anfragt (Baseline Abschnitt 4, BUG-36). */
const BEKANNT_404 = /\/schriften\/.+\.(woff2|ttf)$/;

/* Ein Testlauf: t = await lauf('Name'); … t.pruefe(…); await t.ende(); */
async function lauf(name, opt) {
  opt = opt || {};
  baue();
  const ohneOrdner = opt.ohneOrdner != null ? opt.ohneOrdner : process.env.LW_OHNE_ORDNER === '1';
  const srv = await server({ ohneOrdner });
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html' + ((opt.glas || process.env.LW_GLAS) === 'voll' ? '?glas=voll' : '');
  const pw = playwright();
  const browser = await pw.chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const t = { name, page, ctx, browser, url, ok: 0, rot: [], bekanntListe: [], bekanntGruen: [], jsFehler: [], konsole: [], anfragen: [], erwartet: [] };
  /* Konsolenfehler, die ein Test absichtlich auslöst (z. B. voller Speicher): Muster angeben. */
  t.erwarteKonsole = re => t.erwartet.push(re);
  page.on('pageerror', e => t.jsFehler.push(String(e.stack || e.message).slice(0, 600)));
  page.on('console', m => { if (m.type() === 'error') t.konsole.push(m.text().slice(0, 300)); });
  page.on('response', r => { if (r.status() >= 400) t.anfragen.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => t.anfragen.push('FAIL ' + r.url()));

  /* Prüfung: bed true = grün. info: Text oder Wert, der bei Rot mit ausgegeben wird. */
  t.pruefe = function (was, bed, info) {
    if (bed) { t.ok++; return true; }
    t.rot.push(was + (info !== undefined ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); return false;
  };
  /* Heute rot wegen eines gemeldeten Funds (id). Macht den Lauf nicht rot. */
  t.bekannt = function (id, was, bed, info) {
    if (bed) { t.bekanntGruen.push(id + ': ' + was); t.ok++; return true; }
    t.bekanntListe.push(id + ': ' + was + (info !== undefined ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); return false;
  };
  /* Code in der Seite ausführen (Funktion oder Text eines async-Funktionskörpers). */
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  /* Warten, bis eine Bedingung in der Seite wahr ist (statt fester Wartezeit, TEST-22). */
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 20000, polling: 50 });
  /* Warten, bis das Modell gespeichert ist. */
  t.gespeichert = (ms) => t.warte(() => LW.zustand.speicher === 'gespeichert', null, ms || 20000);

  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);

  /* Ende: offene Fehler prüfen, Bericht ausgeben, Browser schliessen. Rückgabe: Exit-Code. */
  t.ende = async function () {
    const neue404 = t.anfragen.filter(a => !BEKANNT_404.test(a.replace(/^(FAIL|\d+) /, '')));
    const neueKonsole = t.konsole.filter(k => !t.erwartet.some(re => re.test(k))).filter(k => !/Failed to load resource: the server responded with a status of 404/.test(k) || neue404.length);
    t.pruefe('keine JS-Fehler (pageerror)', t.jsFehler.length === 0, t.jsFehler);
    t.pruefe('keine unbekannten fehlgeschlagenen Anfragen', neue404.length === 0, neue404);
    t.pruefe('keine unbekannten Konsolenfehler', neueKonsole.length === 0, neueKonsole);
    await browser.close(); srv.close();
    const zeilen = [];
    t.rot.forEach(r => zeilen.push('  ROT     ' + r));
    t.bekanntListe.forEach(r => zeilen.push('  bekannt ' + r));
    t.bekanntGruen.forEach(r => zeilen.push('  HINWEIS bekannter Fund jetzt grün, Vermerk prüfen: ' + r));
    console.log((t.rot.length ? 'ROT  ' : 'ok   ') + t.name + ': ' + t.ok + ' grün' + (t.rot.length ? ', ' + t.rot.length + ' rot' : '') + (t.bekanntListe.length ? ', ' + t.bekanntListe.length + ' bekannt' : ''));
    if (zeilen.length) console.log(zeilen.join('\n'));
    return t.rot.length ? 1 : 0;
  };
  return t;
}

/* Ein Testskript ausführen: fuehreAus(async t => { … }, opt). Fängt Ausnahmen ab, setzt den Exit-Code. */
function fuehreAus(fn, name, opt) {
  (async () => {
    let t;
    try {
      t = await lauf(name, opt);
      await fn(t);
      process.exitCode = await t.ende();
    } catch (e) {
      console.log('ROT  ' + name + ': Abbruch — ' + String(e && e.stack || e).slice(0, 800));
      if (t) { try { await t.browser.close(); } catch (x) { /* schon zu */ } }
      process.exitCode = 1;
    }
    process.exit(process.exitCode);
  })();
}

/* Neues leeres Dokument über die Oberfläche anlegen (Dialog «Neues Dokument»). */
async function neuesDokumentUeberOberflaeche(t, titel) {
  const p = t.page;
  if (await t.lw(() => LW.zustand.ansicht !== 'bibliothek')) await t.lw(() => LW.zeige && LW.zeige('bibliothek'));
  await p.getByRole('button', { name: 'Neues Dokument' }).first().click();
  await p.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
  await p.getByRole('button', { name: 'Anlegen' }).click();
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('#lw-seiten [contenteditable="true"]'));
  return t.lw(() => LW.zustand.doc.id);
}

/* Datei herunterladen lassen: befehl ausführen, Download abwarten, Bytes zurückgeben. Ein Dialog davor wird mit dem Hauptknopf bestätigt. */
async function download(t, befehl, opt) {
  opt = opt || {};
  const p = t.page;
  const dl = p.waitForEvent('download', { timeout: opt.ms || 60000 });
  await t.lw(b => { LW.fuehreAus(b); }, befehl);
  const d = await Promise.race([dl, p.waitForSelector('[role=dialog] .lw-knopf-haupt, [role=dialog] button.haupt', { timeout: 3000 }).then(() => null).catch(() => null)]);
  let fertig = d;
  if (!fertig) {
    const knopf = await p.$('[role=dialog] .lw-knopf-haupt, [role=dialog] button.haupt');
    if (knopf) await knopf.click();
    fertig = await dl;
  }
  const pfad = await fertig.path();
  return { name: fertig.suggestedFilename(), bytes: fs.readFileSync(pfad) };
}

/* Datei über den Dateiwähler eines Befehls übergeben (echter Weg der Oberfläche). */
async function dateiUebergeben(t, befehl, dateipfad) {
  const wahl = t.page.waitForEvent('filechooser', { timeout: 10000 });
  await t.lw(b => { LW.fuehreAus(b); }, befehl);
  const fc = await wahl;
  await fc.setFiles(dateipfad);
}

function tempOrdner() { return fs.mkdtempSync(path.join(os.tmpdir(), 'lw-test-')); }

module.exports = { lauf, fuehreAus, baue, server, neuesDokumentUeberOberflaeche, download, dateiUebergeben, tempOrdner, ZIEL, NEU };

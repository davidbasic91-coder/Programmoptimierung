/* Massstab Kriterien 5 und 6 (docs/SPEC.md Abschnitt 2): Grösse von neu/index.html und Ladezeit `load` (Median aus 5 Läufen, je frischer Kontext).
   Aufruf in ziel/: node tests/messen.js [läufe]   (baut nicht; neu/index.html muss stehen, vorher: python3 -I bauen.py)
   Ladezeit nur auf derselben Maschine in derselben Sitzung vergleichen (Schwankung zwischen Reihen ca. 15 %): vorher und nachher abwechselnd messen. */
const path = require('path'), fs = require('fs'), crypto = require('crypto');
process.env.LW_KEIN_BAU = '1';
const h = require(path.join(__dirname, 'hilfen.js'));
(async () => {
  const datei = path.join(h.NEU, 'index.html');
  const buf = fs.readFileSync(datei);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const srv = await h.server({});
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const pw = (() => { try { return require(path.join(__dirname, 'node_modules', 'playwright')); } catch (e) { return require('playwright'); } })();
  const chromium = pw.chromium;
  const browser = await chromium.launch();
  const n = +(process.argv[2] || 5), werte = [];
  for (let i = 0; i < n + 1; i++) {   // erster Lauf wärmt auf und zählt nicht
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    const ms = await page.evaluate(() => { const e = performance.getEntriesByType('navigation')[0]; return e.loadEventStart; });
    if (i > 0) werte.push(ms);
    await ctx.close();
  }
  await browser.close(); srv.close();
  werte.sort((a, b) => a - b);
  console.log(JSON.stringify({ bytes: buf.length, sha: sha.slice(0, 8), laeufe: werte.map(w => Math.round(w)), median: Math.round(werte[Math.floor(werte.length / 2)]) }));
})().catch(e => { console.error(e); process.exit(1); });

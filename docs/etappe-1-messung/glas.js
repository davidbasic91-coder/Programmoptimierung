// Vergleich Ruhemodus (navigator.webdriver, Klasse lw-ruhig) gegen volle Bewegung (?glas=voll).
// Aufruf: node glas.js [Läufe]   Server: http://localhost:8765/index.html
const { chromium } = require('playwright');
const BASIS = 'http://localhost:8765/index.html', laeufe = +(process.argv[2] || 5);
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
async function lauf(browser, url, drossel) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(String(e.message).slice(0, 120)));
  await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  if (drossel > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: drossel }); }
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { load: Math.round(n.loadEventEnd), ruhig: document.documentElement.classList.contains('lw-ruhig') || !!document.querySelector('.lw-ruhig'), ltStart: window.__lt.reduce((a, b) => a + b, 0) }; });
  // Bilder je Sekunde in der Bibliothek, 2 s lang, ohne Eingabe
  r.fpsBib = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(Math.round(n / 2)); })(); }));
  await page.getByRole('button', { name: 'Neues Dokument' }).first().click(); await page.waitForTimeout(400);
  await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill('Messdokument'); 
  let t = Date.now(); await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.waitForFunction(() => LW.zustand.ansicht === 'editor' && document.querySelector('[contenteditable="true"]')); r.editorOffen = Date.now() - t; await page.waitForTimeout(800);
  await page.locator('[contenteditable="true"]').first().click();
  const satz = 'Die Lernenden beschreiben die Hygieneregeln im Alltag der Institution und begründen sie. ';
  for (let i = 0; i < 120; i++) { await page.keyboard.insertText(satz.repeat(2)); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(2500);
  r.seiten = await page.evaluate(() => LW.zustand.doc.seiten.length);
  await page.evaluate(() => { window.__lt.length = 0; });
  t = Date.now(); await page.keyboard.type(satz, { delay: 30 }); r.tippJeZeichen = +((Date.now() - t - 90 * 30) / 90).toFixed(1);
  await page.waitForTimeout(600); r.ltTippen = await page.evaluate(() => window.__lt.reduce((a, b) => a + b, 0));
  r.fpsEditor = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(Math.round(n / 2)); })(); }));
  r.fehler = fehler.length; await ctx.close(); return r;
}
(async () => {
  const browser = await chromium.launch(); const out = {};
  for (const drossel of [1, 4]) for (let i = 0; i < laeufe; i++) for (const [name, url] of [['ruhig', BASIS], ['voll', BASIS + '?glas=voll']]) {
    const k = name + '_x' + drossel; (out[k] = out[k] || []).push(await lauf(browser, url, drossel));
  }
  const kurz = {}; for (const k in out) { kurz[k] = {}; for (const f of ['load', 'ltStart', 'fpsBib', 'editorOffen', 'tippJeZeichen', 'ltTippen', 'fpsEditor']) kurz[k][f] = { median: med(out[k].map(x => x[f])), alle: out[k].map(x => x[f]) }; kurz[k].ruhig = out[k][0].ruhig; kurz[k].seiten = out[k][0].seiten; kurz[k].fehler = out[k].reduce((a, x) => a + x.fehler, 0); }
  console.log(JSON.stringify(kurz, null, 1)); await browser.close();
})();

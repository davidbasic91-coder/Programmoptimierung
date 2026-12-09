// A/B zur Glas-Bewegung (Vorschlag Prüfer #16): voll | voll+lw-still (Animation aus) | voll+deckend (keine Backdrop-Filter) | ruhig.
// Dazu: Ladezeit der Rechtschreibung und Tippen mit menschlichem Abstand (200 ms). Aufruf: node glas-ab.js   Server: localhost:8765
const { chromium } = require('playwright');
const BASIS = 'http://localhost:8765/index.html';
const fps = page => page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(Math.round(n / 2)); })(); }));
async function lauf(browser, name) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage(); const r = { name };
  await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  await page.goto(name === 'ruhig' ? BASIS : BASIS + '?glas=voll', { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const stell = async () => { if (name === 'voll+still') await page.evaluate(() => document.body.classList.add('lw-still')); if (name === 'voll+deckend') await page.evaluate(() => LW.glas.setzeDeckend(true)); await page.waitForTimeout(300); };
  await stell(); r.fpsBib = await fps(page);
  await page.getByRole('button', { name: 'Neues Dokument' }).first().click(); await page.waitForTimeout(400);
  await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill('Messdokument'); await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.waitForFunction(() => LW.zustand.ansicht === 'editor' && document.querySelector('[contenteditable="true"]')); await page.waitForTimeout(4000);
  r.rechtschreibungLadezeit = await page.evaluate(() => LW.sprache && LW.sprache.ladezeitRechtschreibung ? Math.round(LW.sprache.ladezeitRechtschreibung) : null);
  r.ltNachOeffnen = await page.evaluate(() => { const a = window.__lt.slice(); window.__lt.length = 0; return a; });
  await page.locator('[contenteditable="true"]').first().click();
  const satz = 'Die Lernenden beschreiben die Hygieneregeln im Alltag der Institution und begründen sie. ';
  for (let i = 0; i < 120; i++) { await page.keyboard.insertText(satz.repeat(2)); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(4000); r.seiten = await page.evaluate(() => LW.zustand.doc.seiten.length);
  await stell(); await page.evaluate(() => { window.__lt.length = 0; }); r.fpsEditor = await fps(page);
  if (name !== 'voll+still') {   // Tasten heben lw-still auf, darum dort nicht
    for (const d of [0, 200]) {
      await page.evaluate(() => { window.__lt.length = 0; window.__ev = []; try { if (!window.__po) { window.__po = new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.name === 'keydown' || e.name === 'input') window.__ev.push(Math.round(e.duration)); })); window.__po.observe({ type: 'event', durationThreshold: 16, buffered: false }); } } catch (e) {} });
      const t = Date.now(); await page.keyboard.type(satz.slice(0, 40), { delay: d }); r['tipp_d' + d + '_jeZeichen'] = +((Date.now() - t - 40 * d) / 40).toFixed(1);
      await page.waitForTimeout(700);
      const x = await page.evaluate(() => ({ lt: window.__lt.slice(), ev: window.__ev.slice() }));
      r['tipp_d' + d + '_longtasks'] = x.lt.length + ' (Summe ' + x.lt.reduce((a, b) => a + b, 0) + ' ms)'; r['tipp_d' + d + '_eventMax'] = x.ev.length ? Math.max(...x.ev) : 0; r['tipp_d' + d + '_eventUeber16'] = x.ev.length;
    }
  }
  await ctx.close(); return r;
}
(async () => { const browser = await chromium.launch(); const out = [];
  for (let i = 0; i < 2; i++) for (const n of ['ruhig', 'voll', 'voll+still', 'voll+deckend']) out.push(await lauf(browser, n));
  console.log(JSON.stringify(out, null, 1)); await browser.close(); })();

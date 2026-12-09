// Browser-Rauchtest und Mess-Lauf. Aufruf: node rauch.js <URL> [Läufe]
const { chromium } = require('playwright');
const url = process.argv[2], laeufe = +(process.argv[3] || 5);
(async () => {
  const browser = await chromium.launch();
  const erg = [];
  for (let i = 0; i < laeufe; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const fehler = [], warn = [], fehlReq = [], reqs = [];
    page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 200)); if (m.type() === 'warning') warn.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => fehler.push('PAGEERROR ' + String(e.message).slice(0, 200)));
    page.on('requestfailed', r => fehlReq.push(r.url().replace(url, '') + ' ' + (r.failure() || {}).errorText));
    page.on('response', r => { reqs.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+\//, '')); });
    await page.addInitScript(() => {
      window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
    });
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    const tLoad = Date.now() - t0;
    await page.waitForFunction(() => window.LW && document.body && document.body.children.length > 3, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      const paint = {}; performance.getEntriesByType('paint').forEach(p => paint[p.name] = Math.round(p.startTime));
      return {
        antwortEnde: Math.round(n.responseEnd), domInteractive: Math.round(n.domInteractive), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd),
        paint, longtasks: window.__lt, dom: document.querySelectorAll('*').length,
        heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
        lw: !!window.LW, version: window.LW && window.LW.version, ansicht: window.LW && window.LW.zustand && window.LW.zustand.ansicht,
        lwKeys: window.LW ? Object.keys(window.LW).length : 0, title: document.title,
        sichtbarerText: document.body.innerText.slice(0, 300).replace(/\s+/g, ' ')
      };
    });
    erg.push({ lauf: i + 1, tLoadWand: tLoad, ...m, fehler, warn: warn.length, fehlReq, reqs });
    if (i === 0) await page.screenshot({ path: 'start.png' });
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(erg, null, 1));
})();

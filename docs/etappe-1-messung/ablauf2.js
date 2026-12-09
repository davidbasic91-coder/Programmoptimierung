const { chromium } = require('playwright');
const art = process.argv[2] || 'Dokument (A4)';
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const fehler = []; page.on('pageerror', e => fehler.push('PE ' + String(e.message).slice(0, 200))); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
    window.__ev = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__ev.push([e.name, Math.round(e.duration)]))).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch (e) {} });
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Neues Dokument' }).first().click(); await page.waitForTimeout(500);
  await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill('Messdokument');
  if (art !== 'Dokument (A4)') await page.getByText(art, { exact: true }).click();
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.waitForFunction(() => LW.zustand.ansicht !== 'bibliothek' && document.querySelector('[contenteditable="true"]'), null, { timeout: 20000 }).catch(e => console.log('WARTEN FEHLGESCHLAGEN'));
  const tAnlegen = Date.now() - t0; await page.waitForTimeout(1500);
  const lage = await page.evaluate(() => ({ ansicht: LW.zustand.ansicht, modus: LW.zustand.modus, dom: document.querySelectorAll('*').length, knoepfe: document.querySelectorAll('button').length, sichtbareKnoepfe: Array.from(document.querySelectorAll('button')).filter(b => b.offsetParent !== null).length, editierbar: document.querySelectorAll('[contenteditable="true"]').length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, seiten: LW.zustand.doc && LW.zustand.doc.seiten ? LW.zustand.doc.seiten.length : null, docKeys: LW.zustand.doc ? Object.keys(LW.zustand.doc) : null }));
  await page.screenshot({ path: 'editor-' + art.slice(0, 4) + '.png' });
  // Tippen
  const ed = page.locator('[contenteditable="true"]').first(); await ed.click(); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__lt.length = 0; window.__ev.length = 0; });
  const satz = 'Die Lernenden beschreiben die Hygieneregeln im Alltag der Institution und begründen sie. ';
  const t1 = Date.now(); await page.keyboard.type(satz.repeat(3), { delay: 0 }); const tTipp1 = Date.now() - t1;
  await page.waitForTimeout(800);
  const m1 = await page.evaluate(() => { const ev = window.__ev.filter(e => e[0] === 'keydown' || e[0] === 'keypress' || e[0] === 'input' || e[0] === 'beforeinput').map(e => e[1]); ev.sort((a, b) => a - b); return { lt: window.__lt.map(x => x[1]), evN: ev.length, evMax: ev[ev.length - 1], evMedian: ev[Math.floor(ev.length / 2)] }; });
  // viel Text: 40 Absätze
  await page.evaluate(() => { window.__lt.length = 0; });
  const t2 = Date.now(); for (let i = 0; i < 40; i++) { await page.keyboard.type(satz.repeat(2), { delay: 0 }); await page.keyboard.press('Enter'); } const tTipp2 = Date.now() - t2;
  await page.waitForTimeout(1500);
  const m2 = await page.evaluate(() => ({ lt: window.__lt.map(x => x[1]), seiten: LW.zustand.doc && LW.zustand.doc.seiten ? LW.zustand.doc.seiten.length : null, dom: document.querySelectorAll('*').length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }));
  await page.evaluate(() => { window.__lt.length = 0; });
  const t3 = Date.now(); await page.keyboard.type(satz, { delay: 0 }); const tTipp3 = Date.now() - t3; await page.waitForTimeout(800);
  const m3 = await page.evaluate(() => ({ lt: window.__lt.map(x => x[1]) }));
  await page.screenshot({ path: 'editor-voll-' + art.slice(0, 4) + '.png' });
  const sum = a => a.reduce((x, y) => x + y, 0);
  console.log(JSON.stringify({ art, tAnlegen, lage, tipp270Zeichen_ms: tTipp1, proZeichen1: +(tTipp1 / 270).toFixed(1), lt1: { n: m1.lt.length, summe: sum(m1.lt), max: Math.max(0, ...m1.lt) }, ev1: m1, tipp40Absaetze_ms: tTipp2, proZeichen2: +(tTipp2 / (40 * 181)).toFixed(1), lt2: { n: m2.lt.length, summe: sum(m2.lt), max: Math.max(0, ...m2.lt) }, nach: { seiten: m2.seiten, dom: m2.dom, heap: m2.heap }, tipp90ZeichenAmEnde_ms: tTipp3, proZeichen3: +(tTipp3 / 90).toFixed(1), lt3: { n: m3.lt.length, summe: sum(m3.lt), max: Math.max(0, ...m3.lt) }, fehler: [...new Set(fehler)] }, null, 1));
  await browser.close();
})();

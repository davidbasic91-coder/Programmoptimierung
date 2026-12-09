const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push('PE ' + String(e.message).slice(0, 200))); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 200)); });
  const out = {};
  // a) gedrosselt laden (4x CPU)
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (let i = 0; i < 3; i++) { await page.goto('http://localhost:8765/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1500);
    (out.gedrosselt4x = out.gedrosselt4x || []).push(await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const p = performance.getEntriesByType('paint'); return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: p.length ? Math.round(p[p.length - 1].startTime) : null }; })); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  out.befehle = await page.evaluate(() => Object.keys(LW.befehle).filter(k => /^(datei|export|ansicht|bibliothek|app)\b|pdf|word|pptx|zurueck/i.test(k)));
  // b) Dokument anlegen, füllen
  await page.getByRole('button', { name: 'Neues Dokument' }).first().click(); await page.waitForTimeout(400);
  await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill('Messdokument'); await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.waitForFunction(() => LW.zustand.ansicht === 'editor' && document.querySelector('[contenteditable="true"]')); await page.waitForTimeout(800);
  await page.locator('[contenteditable="true"]').first().click();
  const satz = 'Die Lernenden beschreiben die Hygieneregeln im Alltag der Institution und begründen sie. ';
  for (let i = 0; i < 120; i++) { await page.keyboard.insertText(satz.repeat(2)); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(2500);
  out.grossesDok = await page.evaluate(() => ({ seiten: LW.zustand.doc.seiten.length, dom: document.querySelectorAll('*').length, heap: Math.round(performance.memory.usedJSHeapSize / 1048576), json: JSON.stringify(LW.zustand.doc).length }));
  // Tippen am Ende des grossen Dokuments
  await page.addScriptTag({ content: "window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push(Math.round(e.duration)))).observe({type:'longtask'});" });
  let t = Date.now(); await page.keyboard.type(satz, { delay: 30 }); out.tipp90_gross_ms_abz_delay = Date.now() - t - 90 * 30; await page.waitForTimeout(600);
  out.lt_tippen_gross = await page.evaluate(() => { const a = window.__lt.slice(); window.__lt.length = 0; return a; });
  // Tippen am Anfang (Umbruch über alle Seiten)
  await page.keyboard.press('Control+Home'); await page.waitForTimeout(500);
  t = Date.now(); await page.keyboard.type(satz, { delay: 30 }); out.tipp90_anfang_ms_abz_delay = Date.now() - t - 90 * 30; await page.waitForTimeout(800);
  out.lt_tippen_anfang = await page.evaluate(() => { const a = window.__lt.slice(); window.__lt.length = 0; return a; });
  // Rückgängig
  t = Date.now(); await page.keyboard.press('Control+z'); await page.waitForTimeout(50); out.rueckgaengig_ms = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))).then(() => Date.now() - t);
  out.lt_rueck = await page.evaluate(() => { const a = window.__lt.slice(); window.__lt.length = 0; return a; });
  await page.screenshot({ path: 'gross.png' });
  // c) neu laden mit gespeichertem Dokument, dann aus Bibliothek öffnen
  await page.waitForTimeout(2000);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
  out.nachReload = await page.evaluate(() => ({ ansicht: LW.zustand.ansicht, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) }));
  await page.screenshot({ path: 'bib.png' });
  out.fehler = [...new Set(fehler)];
  console.log(JSON.stringify(out, null, 1)); await browser.close();
})();

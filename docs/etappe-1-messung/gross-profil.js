const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const datei = process.argv[2]; const text = fs.readFileSync(datei, 'utf8');
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:8765/index.html'); await page.waitForFunction(() => window.LW && LW.zustand); await page.waitForTimeout(2500);
  const info = await page.evaluate(async ({ text }) => { await LW.importHtml.ausText(text, 'x.html', {}); await new Promise(r => setTimeout(r, 4000)); const d = LW.zustand.doc;
    return { seiten: d.seiten.length, stories: d.stories ? Object.keys(d.stories).length : 'keine', rahmen: d.seiten.reduce((a, s) => a + (s.rahmen || []).length, 0), kette: d.seiten.filter(s => (s.rahmen || []).some(r => r.story || r.kette || r.naechster)).length }; }, { text });
  await page.waitForTimeout(6000);
  const c = await page.context().newCDPSession(page); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 });
  await page.locator('[contenteditable="true"]').first().click(); await page.keyboard.press('End'); await page.waitForTimeout(3000);
  await c.send('Profiler.start'); const t = Date.now(); await page.keyboard.type(process.argv[3] || 'zehn Zeichen', { delay: 100 }); await page.waitForTimeout(3000); const { profile } = await c.send('Profiler.stop');
  const dt = profile.timeDeltas, self = {}, byId = {}; profile.nodes.forEach(n => byId[n.id] = n);
  profile.samples.forEach((id, i) => { const n = byId[id]; const k = (n.callFrame.functionName || '(anonym)') + ' :' + (n.callFrame.lineNumber + 1); self[k] = (self[k] || 0) + dt[i] / 1000; });
  // Gesamtzeit je Funktion (inklusive Kinder)
  const eltern = {}; profile.nodes.forEach(n => (n.children || []).forEach(k => eltern[k] = n.id)); const tot = {};
  profile.samples.forEach((id, i) => { const seen = new Set(); let x = id; while (x) { const n = byId[x]; const k = (n.callFrame.functionName || '(anonym)') + ' :' + (n.callFrame.lineNumber + 1); if (!seen.has(k)) { seen.add(k); tot[k] = (tot[k] || 0) + dt[i] / 1000; } x = eltern[x]; } });
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 22).map(e => Math.round(e[1]) + ' ms  ' + e[0]);
  console.log(JSON.stringify(info), 'Dauer', Date.now() - t, 'Zeichen', (process.argv[3]||'zehn Zeichen').length); console.log('SELBST:\n' + top(self).join('\n')); console.log('GESAMT:\n' + top(tot).join('\n')); await b.close();
})();

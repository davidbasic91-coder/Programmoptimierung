const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push('PE ' + String(e.message).slice(0, 200))); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 200)); });
  const out = {};
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Neues Dokument' }).first().click(); await page.waitForTimeout(400);
  await page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill('Messdokument'); await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.waitForFunction(() => LW.zustand.ansicht === 'editor' && document.querySelector('[contenteditable="true"]')); await page.waitForTimeout(800);
  await page.locator('[contenteditable="true"]').first().click();
  const satz = 'Die Lernenden beschreiben die Hygieneregeln im Alltag der Institution und begründen sie. ';
  for (let i = 0; i < 120; i++) { await page.keyboard.insertText(satz.repeat(2)); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(2500);
  for (const id of ['export.pdf', 'export.docx', 'export.pptx']) {
    const t = Date.now(); let r;
    try {
      const dl = page.waitForEvent('download', { timeout: 30000 });
      await page.evaluate(id => { LW.fuehreAus(id); }, id);
      // Dialoge: ersten Hauptknopf suchen, falls einer erscheint
      await page.waitForTimeout(700);
      const dlg = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? d.innerText.replace(/\s+/g, ' ').slice(0, 300) : null; });
      if (dlg) { out[id + '_dialog'] = dlg; await page.screenshot({ path: id + '.png' }); }
      const d = await dl; const p = await d.path(); r = { ms: Date.now() - t, datei: d.suggestedFilename(), bytes: require('fs').statSync(p).size };
    } catch (e) { r = { fehler: String(e.message).slice(0, 120), ms: Date.now() - t }; }
    out[id] = r; await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  }
  out.fehler = [...new Set(fehler)]; console.log(JSON.stringify(out, null, 1)); await browser.close();
})();

// Misst Oeffnen/Import und Tippen an grossen Dokumenten. Aufruf: node gross.js <art> <datei>   art = projekt | html
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [art, datei] = process.argv.slice(2); const text = fs.readFileSync(datei, 'utf8');
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const fehler = []; page.on('pageerror', e => fehler.push(String(e).slice(0, 160)));
  await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  await page.goto('http://localhost:8765/index.html'); await page.waitForFunction(() => window.LW && LW.zustand); await page.waitForTimeout(2500);
  const r = { datei: datei.split('/').pop(), bytes: text.length, art };
  await page.evaluate(() => { window.__lt.length = 0; });
  const o = await page.evaluate(async ({ art, text, name }) => {
    const aus = {}; const t0 = performance.now();
    if (art === 'projekt') { const doc = LW.projektPruefen(text); await LW.projektMedienAblegen(doc); await LW.ablage.speichern(doc); await LW.oeffne(doc.id); LW.setzeModus && LW.setzeModus('bearbeiten'); }
    else {
      aus.istLernpfad = !!(LW.lpImport && LW.lpImport.istLernpfad(text));
      if (aus.istLernpfad) { const t = performance.now(); try { const e = LW.lpImport.liesSync(text, name); aus.liesSync_ms = Math.round(performance.now() - t); aus.lpSeiten = e.doc && e.doc.seiten && e.doc.seiten.length; } catch (x) { aus.liesSync_fehler = String(x).slice(0, 160); aus.liesSync_ms = Math.round(performance.now() - t); } }
      const t = performance.now(); const e2 = await LW.importHtml.ausText(text, name, {}); aus.ausText_ms = Math.round(performance.now() - t); aus.bericht = JSON.stringify(e2 && e2.bericht || '').slice(0, 200);
    }
    aus.bisOffen_ms = Math.round(performance.now() - t0);
    await new Promise(r => setTimeout(r, 300)); const t1 = performance.now();
    await new Promise(r => { if (LW.editor && LW.editor.ueberlaufFertig) LW.editor.ueberlaufFertig(r); else r(); });
    aus.bisRuhe_ms = Math.round(performance.now() - t0); const d = LW.zustand.doc;
    aus.ansicht = LW.zustand.ansicht; aus.seiten = d && d.seiten && d.seiten.length; aus.art = d && d.art; aus.domKnoten = document.querySelectorAll('*').length; aus.modellBytes = d ? JSON.stringify(d).length : 0;
    return aus;
  }, { art, text, name: datei.split('/').pop() }).catch(e => ({ fehler: String(e).slice(0, 300) }));
  Object.assign(r, o); await page.waitForTimeout(3000);
  r.oeffnen_longtasks = await page.evaluate(() => { const l = window.__lt.slice(); window.__lt.length = 0; return l.length + ' (Summe ' + l.reduce((a, b) => a + b, 0) + ' ms, max ' + (l.length ? Math.max(...l) : 0) + ')'; });
  // Tippen
  const ed = page.locator('[contenteditable="true"]').first();
  if (await ed.count()) {
    try { await ed.click({ timeout: 5000 }); await page.keyboard.press('End');
      for (const d of [200, 30]) { await page.evaluate(() => { window.__lt.length = 0; }); const t = Date.now(); await page.keyboard.type('Dies ist ein Messsatz mit vierzig Zeich. ', { delay: d }); r['tipp_d' + d + '_jeZeichen_ms'] = +((Date.now() - t - 41 * d) / 41).toFixed(1); await page.waitForTimeout(2500);
        r['tipp_d' + d + '_longtasks'] = await page.evaluate(() => { const l = window.__lt.slice(); return l.length + ' (Summe ' + l.reduce((a, b) => a + b, 0) + ' ms, max ' + (l.length ? Math.max(...l) : 0) + ')'; }); }
      // Rueckgaengig und Speichern
      r.rueck_ms = await page.evaluate(async () => { const t = performance.now(); try { LW.befehl('rueckgaengig'); } catch (e) { return 'Fehler ' + e; } await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - t); });
      r.speichern_ms = await page.evaluate(async () => { const t = performance.now(); try { await LW.ablage.speichern(LW.zustand.doc); } catch (e) { return 'Fehler ' + e; } return Math.round(performance.now() - t); });
    } catch (e) { r.tippFehler = String(e).slice(0, 200); }
  } else r.tippFehler = 'kein contenteditable gefunden';
  r.pageerrors = fehler.length + (fehler[0] ? ': ' + fehler[0] : '');
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();

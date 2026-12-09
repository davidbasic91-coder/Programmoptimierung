const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext()).newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(String(e.message).slice(0, 160))); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text().slice(0, 160)); });
  const reqs = []; page.on('response', r => reqs.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+\//, '')));
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const start = await page.evaluate(() => {
    const f = document.createElement('iframe'); document.body.appendChild(f); const std = new Set(Object.getOwnPropertyNames(f.contentWindow)); f.remove();
    window.__std = std; window.__vor = new Set(Object.getOwnPropertyNames(window));
    return { eigeneGlobale: Object.getOwnPropertyNames(window).filter(k => !std.has(k)).sort(),
      eingebettet: Array.from(document.querySelectorAll('script[type="text/plain"][data-url]')).map(s => s.getAttribute('data-url') + ' (' + s.getAttribute('data-enc') + ', ' + s.textContent.length + ' Zeichen)'),
      befehle: Object.keys(window.LW.befehle).length, lwKeys: Object.keys(window.LW).sort() };
  });
  console.log(JSON.stringify(start, null, 1));
  const libs = ['lib/jszip.min.js', 'lib/pdf-lib.min.js', 'lib/fontkit.umd.min.js', 'lib/pptxgen.bundle.js', 'lib/docx.iife.js', 'lib/mammoth.browser.min.js', 'lib/pptxtojson.umd.js', 'lib/chart.umd.min.js', 'lib/mathjax-tex-svg.js', 'lib/mathjax-zusatz.js', 'lib/mermaid.min.js'];
  for (const u of libs) {
    const r = await page.evaluate(async (u) => {
      const vor = new Set(Object.getOwnPropertyNames(window)); const t = performance.now(); let ok = true, err = null;
      try { await window.LW.ladeSkript(u); } catch (e) { ok = false; err = String(e.message); }
      await new Promise(r => setTimeout(r, 300));
      const neu = Object.getOwnPropertyNames(window).filter(k => !vor.has(k));
      return { u, ok, err, ms: Math.round(performance.now() - t - 300), neu, typen: neu.map(k => k + ':' + typeof window[k]) };
    }, u);
    console.log(JSON.stringify(r));
  }
  const pj = await page.evaluate(async () => { try { const m = await import('./lib/pdfjs-pdf.min.js'); return { ok: true, exporte: Object.keys(m).slice(0, 40), version: m.version, global: typeof window.pdfjsLib }; } catch (e) { return { ok: false, err: String(e.message) }; } });
  console.log('pdfjs', JSON.stringify(pj));
  console.log('fehler', JSON.stringify(fehler)); console.log('reqs', JSON.stringify(reqs));
  await browser.close();
})();

// Abnahmeprüfung von A für PERF-20 und PERF-21: Tippen in einem langen Textfluss.
// Ergebnis ist Ja/Nein: Exit 0 = bestanden, Exit 1 = nicht bestanden, Exit 2 = Prüfung selbst gescheitert.
//
// Aufruf:  node tippen-gross.js [URL]            URL-Vorgabe: http://localhost:8765/index.html
// Umgebung:
//   LW_SCHWELLE_MS  Grenze in ms je Zeichen (Vorgabe 50, wie docs/SPEC.md Abschnitt 2)
//   LW_ABSAETZE     Zahl der Absätze im erzeugten HTML (Vorgabe 1667, wie die Messung in docs/etappe-2-funde-a.md 2.1)
//   LW_HTML         Pfad zu einer eigenen HTML-Datei statt des erzeugten Dokuments (z. B. ein echtes Dossier, liegt nicht im Repo)
//   LW_ABSTAND_MS   Abstand zwischen den Tastendrücken (Vorgabe 200)
// Voraussetzung: gebautes Programm läuft unter der URL (Run-Book in ziel/CLAUDE.md), Playwright ist vorhanden.
const { chromium } = require('playwright'); const fs = require('fs');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const schwelle = +(process.env.LW_SCHWELLE_MS || 50), n = +(process.env.LW_ABSAETZE || 1667), abstand = +(process.env.LW_ABSTAND_MS || 200);
const SATZ = 'Dies ist ein Messsatz mit vierzig Zeich. ';   // 41 Zeichen, zwei Durchgänge = 82 Zeichen, der Umbruch wechselt dabei mehrmals
function erzeuge(n) {
  // Aufbau wie die Probe, an der A die Langsamkeit gemessen hat: kurze Absätze mit Auszeichnung im Text (<b>).
  // Gemessen am 9.12.2026 (je ein Lauf): mit <b> 196 bis 322 ms je Zeichen, derselbe Text ohne <b> 3 bis 5 ms. Ohne Auszeichnung prüft das Dokument also nichts.
  let h = '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Messdokument</title></head><body>';
  for (let i = 0; i < n; i++) h += '<div class="z"><p>Absatz ' + i + ' &amp; <b>fett ' + i + '</b></p></div>\n';
  return h + '</body></html>';
}
(async () => {
  const eigen = process.env.LW_HTML; const text = eigen ? fs.readFileSync(eigen, 'utf8') : erzeuge(n);
  const b = await chromium.launch(); const r = { dokument: eigen ? 'eigene Datei' : 'erzeugt, ' + n + ' Absätze', bytes: text.length, schwelle_ms: schwelle, abstand_ms: abstand };
  try {
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } }); const fehler = []; page.on('pageerror', e => fehler.push(String(e).slice(0, 160)));
    await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
    await page.goto(url); await page.waitForFunction(() => window.LW && LW.zustand && LW.importHtml, null, { timeout: 30000 }); await page.waitForTimeout(2500);
    Object.assign(r, await page.evaluate(async (text) => {
      const t0 = performance.now(); await LW.importHtml.ausText(text, 'messdokument.html', {});
      await new Promise(f => setTimeout(f, 300)); await new Promise(f => { if (LW.editor && LW.editor.ueberlaufFertig) LW.editor.ueberlaufFertig(f); else f(); });
      const d = LW.zustand.doc; return { import_ms: Math.round(performance.now() - t0), seiten: d && d.seiten && d.seiten.length, ansicht: LW.zustand.ansicht };
    }, text));
    await page.waitForTimeout(3000);
    const ed = page.locator('[contenteditable="true"]').first(); if (!(await ed.count())) throw new Error('kein Textfeld gefunden (ein Dialog offen? Ansicht: ' + r.ansicht + ')');
    await ed.click({ timeout: 5000 }); await page.keyboard.press('End'); await page.evaluate(() => { window.__lt.length = 0; });
    const t = Date.now(); await page.keyboard.type(SATZ + SATZ, { delay: abstand }); const z = 2 * SATZ.length;
    r.jeZeichen_ms = +((Date.now() - t - z * abstand) / z).toFixed(1); await page.waitForTimeout(2500);
    r.textfeld = await page.evaluate(() => { const a = document.activeElement; const s = window.getSelection(); const n = s && s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); const b = n && n.closest('[data-block]'); return { ce: a && a.className, blockText: b && b.textContent.slice(0, 40), rahmen: document.querySelectorAll('.lw-rahmen').length }; });
    const lt = await page.evaluate(() => window.__lt.slice()); r.langeAufgaben = lt.length; r.laengste_ms = lt.length ? Math.max(...lt) : 0;
    r.seitenfehler = fehler.length; if (fehler[0]) r.ersterFehler = fehler[0];
    r.bestanden = r.jeZeichen_ms <= schwelle && fehler.length === 0;
    console.log(JSON.stringify(r, null, 1)); console.log(r.bestanden ? 'BESTANDEN' : 'NICHT BESTANDEN'); await b.close(); process.exit(r.bestanden ? 0 : 1);
  } catch (e) { r.pruefFehler = String(e).slice(0, 300); console.log(JSON.stringify(r, null, 1)); console.log('PRÜFUNG GESCHEITERT'); await b.close(); process.exit(2); }
})();

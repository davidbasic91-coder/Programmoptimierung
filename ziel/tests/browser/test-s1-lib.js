/* test-s1-lib.js (Paket S1, SEC-07 mit der echten Bibliothek): Auslieferung MIT Nebenordner lib/ (Mermaid 11.17.2 seit F2).
   Die Vorschau im Dialog ist ein <img src="data:image/svg+xml…">, kein lebendiges SVG; das SVG darin ist bereinigt (LW.svgBereinige).
   Alle Vorlagen zeichnen weiter; ein Diagrammtext mit HTML-Nutzlast führt keinen Code aus. Aufruf (in ziel/tests): node browser/test-s1-lib.js */
'use strict';
const H = require('../hilfen');

H.fuehreAus(async t => {
  const p = t.page;
  await H.neuesDokumentUeberOberflaeche(t, 'S1-Mermaid-echt');
  const vorschau = () => t.lw(() => {
    const v = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau'), i = v && v.querySelector('img');
    const svg = i ? decodeURIComponent(i.src.replace(/^data:image\/svg\+xml;charset=utf-8,/, '')) : '';
    const d = new DOMParser().parseFromString(svg || '<x/>', 'image/svg+xml'), alle = [...d.querySelectorAll('*')];
    return { img: v ? v.querySelectorAll('img').length : -1, svgImDom: v ? v.querySelectorAll('svg').length : -1, nat: i ? i.naturalWidth : 0, datenUrl: !!i && /^data:image\/svg\+xml;/.test(i.src),
      knoten: alle.length, text: d.querySelectorAll('text').length, ereignis: alle.filter(e => [...e.attributes].some(a => /^on/i.test(a.name))).length,
      fremd: alle.filter(e => /^(script|foreignObject|a|iframe)$/i.test(e.localName)).length, stand: document.querySelector('.lw-dialog--mermaid .lw-mm-stand').textContent };
  });
  const fertig = () => t.warte(() => { const s = document.querySelector('.lw-dialog--mermaid .lw-mm-stand'), i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img');
    return !!s && !/wird (geladen|gezeichnet)/.test(s.textContent) && (s.textContent !== '' || (i && i.complete && i.naturalWidth > 0)); }, null, 60000);

  /* ---------- alle Vorlagen ---------- */
  const VORLAGEN = ['fluss', 'entscheidung', 'mindmap', 'zeitstrahl', 'sequenz', 'zustaende', 'gantt', 'baum', 'kreis', 'quadranten', 'reise', 'venn'];
  const ergebnis = {};
  for (const id of VORLAGEN) {
    await t.lw(id => LW.fuehreAus('mermaid.einfuegen', id), id);
    await t.warte(() => document.querySelector('.lw-dialog--mermaid'));
    await fertig();
    ergebnis[id] = await vorschau();
    await p.keyboard.press('Escape');
    await t.warte(() => !document.querySelector('.lw-dialog--mermaid'));
  }
  const schlecht = Object.keys(ergebnis).filter(k => { const e = ergebnis[k]; return !(e.img === 1 && e.svgImDom === 0 && e.nat > 0 && e.datenUrl && e.text >= 1 && e.ereignis === 0 && e.fremd === 0 && e.stand === ''); });
  t.pruefe('SEC-07 (echte Bibliothek): alle ' + VORLAGEN.length + ' Vorlagen zeigen die Vorschau als <img> mit data:-SVG, kein Inline-<svg>, Text vorhanden, ohne Ereignisse', schlecht.length === 0, schlecht.map(k => [k, ergebnis[k]]));

  /* ---------- HTML im Diagrammtext ---------- */
  await t.lw(() => LW.fuehreAus('mermaid.einfuegen', 'fluss'));
  await t.warte(() => document.querySelector('.lw-dialog--mermaid textarea.lw-mm-text'));
  await fertig();
  await p.locator('.lw-dialog--mermaid textarea.lw-mm-text').fill('flowchart LR\n  A["<img src=x onerror=window.__lwBoom=1>Start"] --> B["<b onmouseover=window.__lwBoom=1>Ziel</b>"]\n  click A call alert(1)');
  await t.warte(() => { const i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img'), s = document.querySelector('.lw-dialog--mermaid .lw-mm-stand');
    return (!!i && i.complete && i.naturalWidth > 0 && decodeURIComponent(i.src).includes('Start')) || (!!s && s.textContent !== '' && !/wird (geladen|gezeichnet)/.test(s.textContent)); }, null, 60000);
  const boese = await vorschau();
  await t.lw(() => { const i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img'); if (i) { i.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); i.click(); } });
  t.pruefe('SEC-07 (echte Bibliothek): HTML im Diagrammtext führt keinen Code aus, die Vorschau bleibt ein Bild ohne Ereignisse', (await t.lw(() => window.__lwBoom)) === undefined && boese.svgImDom === 0 && boese.ereignis === 0 && boese.fremd === 0, boese);

  /* ---------- Einfügen geht weiter (PNG-Weg unverändert) ---------- */
  await p.locator('.lw-dialog--mermaid textarea.lw-mm-text').fill('flowchart LR\n  A[Start] --> B[Ziel]');
  await t.warte(() => { const i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img'); return !!i && i.complete && i.naturalWidth > 0 && decodeURIComponent(i.src).includes('Ziel') && !decodeURIComponent(i.src).includes('onerror'); }, null, 60000);
  await p.locator('.lw-dialog--mermaid').getByRole('button', { name: 'Einfügen', exact: true }).click();
  await t.warte(() => { let c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.mermaid) c++; }); return c > 0 && !document.querySelector('.lw-dialog--mermaid'); }, null, 60000);
  const sichtbar = await t.warte(() => [...document.querySelectorAll('#lw-seiten img')].some(i => i.complete && i.naturalWidth > 50), null, 20000).then(() => true, () => false);
  t.pruefe('Mermaid: Einfügen setzt das Diagramm weiter als Bild ins Dokument', sichtbar);
}, 'S1 Mermaid-Vorschau mit lib/ (SEC-07)', { ohneOrdner: false });

/* test-f2-lib.js (Paket F2): Auslieferung MIT Nebenordner lib/ (so, wie bauen.py neu/ anlegt).
   BUG-03: Mermaid 11.17.2 liegt als lib-neu/mermaid.min.js bei und wird nach neu/lib/ kopiert. Der Dialog zeichnet ein Beispiel-Diagramm ohne 404
   und fügt es ein. BUG-17: PDF-Werkstatt mit pdf.js aus lib/ (Seitenbilder, kein Hinweis).
   Aufruf (in ziel/tests): node browser/test-f2-lib.js */
'use strict';
const H = require('../hilfen');

H.fuehreAus(async t => {
  const p = t.page;
  await H.neuesDokumentUeberOberflaeche(t, 'F2-Mermaid');

  /* ---------- Mermaid (BUG-03) ---------- */
  await t.lw(() => { LW.fuehreAus('mermaid.einfuegen', 'fluss'); });
  await t.warte(() => document.querySelector('.lw-dialog--mermaid'));
  await t.warte(() => { var s = document.querySelector('.lw-dialog--mermaid .lw-mm-stand'); return !!s && !/wird (geladen|gezeichnet)/.test(s.textContent); }, null, 60000);
  /* Seit S1 (SEC-07) zeigt die Vorschau das Diagramm als <img src="data:image/svg+xml…">: Die Knoten werden im SVG des Bildes gezählt. */
  await t.warte(() => { var i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img'); return !!i && i.complete && i.naturalWidth > 0; }, null, 30000);
  const mm = await t.lw(() => {
    var i = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau img'), svg = i ? decodeURIComponent(i.src.replace(/^data:image\/svg\+xml;charset=utf-8,/, '')) : '';
    var d = new DOMParser().parseFromString(svg, 'image/svg+xml');
    return { img: document.querySelectorAll('.lw-dialog--mermaid .lw-mm-vorschau img').length, knoten: d.querySelectorAll('.node').length, stand: document.querySelector('.lw-dialog--mermaid .lw-mm-stand').textContent, version: window.mermaid && window.mermaid.version ? 'da' : '' };
  });
  const mm404 = t.anfragen.filter(a => /mermaid/.test(a));
  t.pruefe('Mermaid: der Dialog rendert ein Beispiel-Diagramm (Flussdiagramm mit Knoten, als Bild) ohne 404 (BUG-03)', mm.img === 1 && mm.knoten >= 2 && mm.stand === '' && mm404.length === 0, { mm, mm404 });
  const n0 = await t.lw(() => { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.mermaid) c++; }); return c; });
  await p.locator('.lw-dialog--mermaid').getByRole('button', { name: 'Einfügen', exact: true }).click();
  await t.warte(n => { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.mermaid) c++; }); return c > n && !document.querySelector('.lw-dialog--mermaid'); }, n0, 60000);
  const block = await t.lw(() => { var o = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.mermaid) o = { typ: b.typ, art: b.mermaid.art, medium: !!b.medienId, alt: b.alt || '' }; }); return o; });
  t.pruefe('Mermaid: «Einfügen» setzt das Diagramm als Bild mit Mermaid-Text und Alternativtext ins Dokument', block && block.typ === 'bild' && block.art === 'fluss' && block.medium && block.alt.length > 0, block);
  const sichtbar = await t.warte(() => [...document.querySelectorAll('#lw-seiten img')].some(i => i.complete && i.naturalWidth > 50), null, 20000).then(() => true, () => false);
  t.pruefe('Mermaid: das eingefügte Diagramm ist im Editor sichtbar', sichtbar);

  /* ---------- PDF-Werkstatt mit lib/ (BUG-17, gleich bleiben) ---------- */
  const b = await t.lw(async () => {
    await LW.ladeSkript('lib/pdf-lib.min.js');
    const d = await PDFLib.PDFDocument.create(), f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
    d.addPage([300, 400]).drawText('Probe', { x: 30, y: 350, size: 16, font: f });
    return Array.from(await d.save());
  });
  await t.lw(b => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], 'probe.pdf', { type: 'application/pdf' })]); }, b);
  await t.warte(() => { var z = LW.pdfwerkstatt.zustand(); return z && z.dok; }, null, 30000);
  const pw = await t.lw(() => ({ art: LW.pdfwerkstatt.zustand().dok.art, grund: LW.pdfwerkstatt.renderer.grund }));
  t.pruefe('PDF-Werkstatt mit lib/: pdf.js läuft (art «pdfjs»), kein Hinweis', pw.art === 'pdfjs' && pw.grund === null, pw);
  const bild = await t.warte(() => document.querySelectorAll('.lw-dialog--pw canvas.lw-pw-leinwand').length >= 1, null, 30000).then(() => true, () => false);
  t.pruefe('PDF-Werkstatt mit lib/: Seitenbild wird gezeichnet', bild);
}, 'F2 mit Nebenordner lib/ (Mermaid, PDF-Werkstatt)', { ohneOrdner: false });

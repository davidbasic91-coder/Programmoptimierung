/* test-f2-pdfwerkstatt.js (Paket F2, BUG-17): PDF-Werkstatt ohne Nebenordner.
   1. pdf.js fehlt (lib/ wird nicht ausgeliefert, pdf.js ist nicht eingebettet): verständlicher Hinweis statt stillem Rückfall, Ersatz arbeitet.
   2. pdf.js liegt im Eingebetteten (script[data-url], wie es bauen-einbetten.py schreiben würde): Seitenbilder ohne Anfrage an lib/ (LW.holeDatei).
   Aufruf (in ziel/tests): node browser/test-f2-pdfwerkstatt.js */
'use strict';
const fs = require('fs'), path = require('path');
const H = require('../hilfen');

/* In der Seite: kleine PDF mit zwei Seiten Text (pdf-lib ist eingebettet). Rückgabe: Bytes als Array. */
const probePdf = async () => {
  await LW.ladeSkript('lib/pdf-lib.min.js');
  const d = await PDFLib.PDFDocument.create(), f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
  ['Seite eins Probe', 'Seite zwei Probe'].forEach(t => d.addPage([300, 400]).drawText(t, { x: 30, y: 350, size: 16, font: f }));
  return Array.from(await d.save());
};

H.fuehreAus(async t => {
  const p = t.page;
  const oeffne = async () => {
    const b = await t.lw(probePdf);
    await t.lw(b => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], 'probe.pdf', { type: 'application/pdf' })]); }, b);
    await t.warte(() => { var z = LW.pdfwerkstatt.zustand(); return z && z.dok && document.querySelectorAll('.lw-dialog--pw .lw-pw-karte').length === 2; }, null, 30000);
  };
  const schliesse = async () => {
    await p.locator('.lw-dialog--pw').getByRole('button', { name: 'Schliessen', exact: true }).last().click();
    await t.warte(() => !document.querySelector('.lw-dialog--pw'), null, 10000);
  };

  /* ---------- 1. pdf.js fehlt ---------- */
  await oeffne();
  const ohne = await t.lw(() => { var z = LW.pdfwerkstatt.zustand(); return { art: z.dok.art, grund: z.dok.grund || '', rGrund: LW.pdfwerkstatt.renderer.grund || '', toast: document.body.innerText.includes('Der Seitenzeichner pdf.js') }; });
  t.pruefe('PDF-Werkstatt ohne pdf.js: Ersatz arbeitet (art «ersatz», 2 Seiten)', ohne.art === 'ersatz', ohne);
  t.pruefe('PDF-Werkstatt ohne pdf.js: verständlicher Hinweis nennt die fehlende Datei lib/pdfjs-pdf.min.js und was trotzdem geht (BUG-17)', /lib\/pdfjs-pdf\.min\.js/.test(ohne.grund) && /nicht dabei/.test(ohne.grund) && /gehen trotzdem/.test(ohne.grund) && ohne.grund === ohne.rGrund, ohne);
  t.pruefe('PDF-Werkstatt ohne pdf.js: der Hinweis erscheint sichtbar (Meldung)', ohne.toast, ohne);
  const text = await t.lw(() => LW.pdfwerkstatt.zustand().dok.text(1));
  t.pruefe('PDF-Werkstatt ohne pdf.js: Text der Seite lesbar (Ersatz)', /Seite eins Probe/.test(text), text);
  await schliesse();
  await oeffne();
  const zweimal = await t.lw(() => (document.body.innerText.match(/Der Seitenzeichner pdf\.js/g) || []).length);
  t.pruefe('PDF-Werkstatt ohne pdf.js: der Hinweis kommt je Sitzung nur einmal', zweimal <= 1, zweimal);
  await schliesse();
  /* Die 404 für lib/pdfjs-pdf.min.js ist hier gewollt (Auslieferung ohne Nebenordner). */
  const pdfjs404 = t.anfragen.filter(a => /pdfjs-pdf\.min\.js/.test(a));
  t.pruefe('PDF-Werkstatt ohne pdf.js: lib/pdfjs-pdf.min.js wurde genau einmal angefragt', pdfjs404.filter(a => /^404/.test(a)).length === 1, pdfjs404);
  t.anfragen = t.anfragen.filter(a => !/pdfjs-pdf\.min\.js/.test(a));

  /* ---------- 2. pdf.js eingebettet ---------- */
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);
  const lib = f => fs.readFileSync(path.join(H.NEU, 'lib', f), 'utf8');
  await t.lw(([a, b]) => {
    [['lib/pdfjs-pdf.min.js', a], ['lib/pdfjs-worker.min.js', b]].forEach(([u, txt]) => {
      var s = document.createElement('script'); s.type = 'text/plain'; s.setAttribute('data-url', u); s.setAttribute('data-enc', 'text'); s.textContent = txt; document.body.appendChild(s);
    });
  }, [lib('pdfjs-pdf.min.js'), lib('pdfjs-worker.min.js')]);
  const vorAnfragen = t.anfragen.length;
  await oeffne();
  const mit = await t.lw(() => { var z = LW.pdfwerkstatt.zustand(); return { art: z.dok.art, grund: LW.pdfwerkstatt.renderer.grund }; });
  t.pruefe('PDF-Werkstatt mit eingebettetem pdf.js: Seitenzeichner läuft (art «pdfjs»), kein Hinweis', mit.art === 'pdfjs' && mit.grund === null, mit);
  const bild = await t.warte(() => document.querySelectorAll('.lw-dialog--pw canvas.lw-pw-leinwand').length >= 1, null, 30000).then(() => true, () => false);
  t.pruefe('PDF-Werkstatt mit eingebettetem pdf.js: Seitenbild (Canvas) wird gezeichnet', bild);
  const treffer = await t.lw(() => LW.pdfwerkstatt.zustand().dok.suche('zwei'));
  t.pruefe('PDF-Werkstatt mit eingebettetem pdf.js: Textsuche findet «zwei» auf Seite 2', Array.isArray(treffer) && treffer.length === 1 && treffer[0].seite === 2, treffer);
  const neu = t.anfragen.slice(vorAnfragen).filter(a => /pdfjs/.test(a));
  t.pruefe('PDF-Werkstatt mit eingebettetem pdf.js: keine Anfrage an lib/pdfjs-*', neu.length === 0, neu);
  await schliesse();
}, 'F2 PDF-Werkstatt ohne Nebenordner (BUG-17)', { ohneOrdner: true });

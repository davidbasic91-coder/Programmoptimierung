/* test-export.js (T1, TEST-10): Export als PDF, Word und PowerPoint über die Befehle der Oberfläche, mit Prüfung des Inhalts
   (nicht nur der Dateigrösse): PDF mit pdf.js gelesen, Word und PowerPoint mit JSZip geöffnet.
   Aufruf (in ziel/tests): node browser/test-export.js */
'use strict';
const H = require('../hilfen');
H.fuehreAus(async t => {
  await H.neuesDokumentUeberOberflaeche(t, 'Exporttest');
  await t.lw(() => LW.aendern('Inhalt', d => {
    var r = null; LW.dossier.jederBlockAlle(d, () => {}); // Stories sicher gebaut
    var st = d.stories && Object.values(d.stories)[0];
    var bl = [LW.neuerBlock('u1', 'Export Überschrift')];
    for (var i = 1; i <= 40; i++) bl.push(LW.neuerBlock('standard', 'Absatz ' + i + ': Die Lernenden beschreiben die Regeln im Alltag und begründen sie mit eigenen Worten.'));
    bl.push(LW.neuerBlock('standard', 'Schlussabsatz Export'));
    if (st) st.bloecke = bl; else d.seiten[0].rahmen.find(x => x.typ === 'text').bloecke = bl;
  }));
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 2 && document.body.innerText.includes('Schlussabsatz Export'));
  /* Der Textfluss legt nach dem ersten Zeichnen noch Seiten an: warten, bis die Seitenzahl 1 s lang gleich bleibt (sonst flaky: pdf 3, editor 2). */
  await t.warte(() => {
    const n = LW.zustand.doc.seiten.length;
    if (window.__seitenN !== n) { window.__seitenN = n; window.__seitenSeit = Date.now(); }
    return Date.now() - window.__seitenSeit >= 1000;
  });
  const seiten = await t.lw(() => LW.zustand.doc.seiten.length);
  t.pruefe('Dokument hat mehrere Seiten', seiten >= 2, seiten);
  const b64 = b => b.toString('base64');

  const pdf = await H.download(t, 'export.pdf');
  const p = await t.lw(async b => {
    var u8 = Uint8Array.from(atob(b), c => c.charCodeAt(0));
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var kopf = String.fromCharCode.apply(null, u8.subarray(0, 5)); var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return { kopf, seiten: doc.numPages, text: txt.join('\n') };
  }, b64(pdf.bytes));
  t.pruefe('PDF: Dateiname endet auf .pdf', /\.pdf$/.test(pdf.name), pdf.name);
  t.pruefe('PDF: gültiger Kopf', p.kopf === '%PDF-', p.kopf);
  t.pruefe('PDF: gleich viele Seiten wie der Editor', p.seiten === seiten, { pdf: p.seiten, editor: seiten });
  t.pruefe('PDF: Überschrift, Absatz und Schluss als Text lesbar', ['Export Überschrift', 'Absatz 20', 'Schlussabsatz Export'].every(s => p.text.replace(/\s+/g, ' ').includes(s)), p.text.slice(0, 200));

  const docx = await H.download(t, 'export.docx');
  const w = await t.lw(async b => {
    await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b), c => c.charCodeAt(0)));
    var x = await z.file('word/document.xml').async('string');
    var txt = (x.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).map(s => s.replace(/<[^>]+>/g, '')).join('');
    return { text: txt, absaetze: (x.match(/<w:p[ >]/g) || []).length, styles: !!z.file('word/styles.xml') };
  }, b64(docx.bytes));
  t.pruefe('Word: Dateiname endet auf .docx', /\.docx$/.test(docx.name), docx.name);
  t.pruefe('Word: Text vollständig', ['Export Überschrift', 'Absatz 40', 'Schlussabsatz Export'].every(s => w.text.includes(s)), w.text.slice(0, 200));
  t.pruefe('Word: mindestens 42 Absätze, Formatvorlagen dabei', w.absaetze >= 42 && w.styles, w);

  const pptx = await H.download(t, 'export.pptx');
  const s = await t.lw(async b => {
    await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b), c => c.charCodeAt(0)));
    var folien = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)), txt = '';
    for (var n of folien) txt += (await z.file(n).async('string')).replace(/<[^>]+>/g, ' ');
    return { folien: folien.length, text: txt.replace(/\s+/g, ' ') };
  }, b64(pptx.bytes));
  t.pruefe('PowerPoint: Dateiname endet auf .pptx', /\.pptx$/.test(pptx.name), pptx.name);
  t.pruefe('PowerPoint: mindestens eine Folie je Seite', s.folien >= seiten, { folien: s.folien, seiten });
  t.pruefe('PowerPoint: Text enthalten', ['Export Überschrift', 'Schlussabsatz Export'].every(x => s.text.includes(x)), s.text.slice(0, 200));
}, 'Export PDF, Word, PowerPoint');

/* test-import.js (T1, TEST-09): Import über den echten Dateiwähler: Word, PowerPoint, HTML, dazu eine kaputte Datei.
   Die Word- und PowerPoint-Proben entstehen im Browser (proben/erzeuge.js), die HTML-Probe liegt als Text bei.
   Aufruf (in ziel/tests): node browser/test-import.js */
'use strict';
const H = require('../hilfen'), fs = require('fs'), path = require('path');
const erzeuge = require('../proben/erzeuge');
const text = () => { var s = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz') s.push(LW.textAus ? LW.textAus(b.html) : b.html); if (b.typ === 'tabelle') b.zeilen.forEach(z => z.forEach(c => { if (c && !c.weg) s.push(LW.textAus ? LW.textAus(c.html) : c.html); })); }); return s.join('\n'); };
async function neuesDok(t, vorher) {
  await t.warte(v => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id !== v, vorher, 60000);
  await t.page.keyboard.press('Escape');   // Bericht schliessen, falls offen
  return t.lw(() => ({ id: LW.zustand.doc.id, art: LW.zustand.doc.art, seiten: LW.zustand.doc.seiten.length, titel: LW.zustand.doc.titel }));
}
H.fuehreAus(async t => {
  const ordner = H.tempOrdner();
  const pr = await t.page.evaluate('(' + erzeuge.toString() + ')()');
  const docx = path.join(ordner, 'probe.docx'), pptx = path.join(ordner, 'probe.pptx'), kaputt = path.join(ordner, 'kaputt.docx');
  fs.writeFileSync(docx, Buffer.from(pr.docx, 'base64')); fs.writeFileSync(pptx, Buffer.from(pr.pptx, 'base64'));
  fs.writeFileSync(kaputt, Buffer.from('PK\u0003\u0004 das ist keine Word-Datei'));
  const aktuell = () => t.lw(() => LW.zustand.doc ? LW.zustand.doc.id : null);

  // Word
  let v = await aktuell();
  await H.dateiUebergeben(t, 'import.docx', docx);
  let d = await neuesDok(t, v);
  let tx = await t.lw(text);
  t.pruefe('Word: neues Dokument offen', d.art === 'dokument', d);
  t.pruefe('Word: Überschrift, Absätze und Tabelle übernommen', ['Probe Überschrift Word', 'Erster Absatz der Word-Probe.', 'Fetter Satz.', 'Anna', 'Letzter Absatz.'].every(s => tx.includes(s)), tx);
  t.pruefe('Word: Überschrift bekommt eine Überschriften-Vorlage', await t.lw(() => { var v = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz' && /Probe Überschrift/.test(b.html)) v = b.vorlage; }); return /^u\d|ueber/.test(v || ''); }));
  t.pruefe('Word: Tabelle ist eine Tabelle', await t.lw(() => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'tabelle') n++; }); return n === 1; }));

  // PowerPoint
  v = await aktuell();
  await H.dateiUebergeben(t, 'import.pptx', pptx);
  d = await neuesDok(t, v);
  tx = await t.lw(() => { var s = []; LW.zustand.doc.seiten.forEach(se => se.rahmen.forEach(r => (LW.rahmenBloecke ? LW.rahmenBloecke(r, LW.zustand.doc) : r.bloecke || []).forEach(b => { if (b.html) s.push(LW.textAus(b.html)); }))); return s.join('\n'); });
  t.pruefe('PowerPoint: Präsentation mit 2 Folien', d.art === 'praesentation' && d.seiten === 2, d);
  t.pruefe('PowerPoint: Texte beider Folien da', ['Probe Folie eins', 'Text auf Folie eins', 'Probe Folie zwei'].every(s => tx.includes(s)), tx);

  // HTML
  v = await aktuell();
  await H.dateiUebergeben(t, 'import.html', path.join(__dirname, '..', 'proben', 'einfach.html'));
  d = await neuesDok(t, v);
  tx = await t.lw(text);
  t.pruefe('HTML: Überschrift, Absatz, Liste, Tabelle übernommen', ['Probe Überschrift HTML', 'Erster Absatz der HTML-Probe', 'Punkt zwei', 'Anna'].every(s => tx.includes(s)), tx);

  // Kaputte Datei: klare Meldung, kein neues Dokument
  t.erwarteKonsole(/LW Word-Import/);
  const anzahl = await t.lw(async () => (await LW.ablage.liste()).length);
  v = await aktuell();
  await H.dateiUebergeben(t, 'import.docx', kaputt);
  try { await t.warte(() => /nichts verändert/.test(document.body.innerText), null, 20000); } catch (e) { console.log(await t.lw(() => [...document.querySelectorAll("[aria-live], [role=status], [role=alert], [role=dialog]")].map(x => x.innerText.slice(0, 300)))); }
  t.pruefe('Kaputte Datei: kein neues Dokument', (await t.lw(async () => (await LW.ablage.liste()).length)) === anzahl && (await aktuell()) === v);
  t.pruefe('Kaputte Datei: Meldung «es wurde nichts verändert»', /nichts verändert/.test(await t.page.locator('body').innerText()));
  fs.rmSync(ordner, { recursive: true, force: true });
}, 'Import Word, PowerPoint, HTML');

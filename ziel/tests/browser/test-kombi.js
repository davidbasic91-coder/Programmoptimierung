/* test-kombi.js (T1, IDEE-Q09): Kombinations-Rauchtest, Grundgerüst. Ein Fluss-Dokument mit mehreren Seiten, Musterbild,
   Bildblock nach Umbruch, wird durch Serie, Export-Fassung, Projektdatei und Modell 2 geschickt. Danach Invarianten:
   Block-Kennungen eindeutig, jede Story hat Rahmen, Medienverweise zeigen auf abgelegte Medien.
   Heute bekannte Fehler stehen als «bekannt» mit ihrer Fund-Kennung (docs/etappe-2-querschnitt-c.md). Die Pakete K1, K2, F1, F3 machen sie grün.
   Aufruf (in ziel/tests): node browser/test-kombi.js */
'use strict';
const H = require('../hilfen');
/* In der Seite: Invarianten eines Dokuments. */
function invarianten(doc) {
  var ids = {}, doppelt = [], ohneRahmen = [];
  LW.dossier.jederBlockAlle(doc, b => { if (ids[b.id]) doppelt.push(b.id); ids[b.id] = 1; });
  Object.values(doc.stories || {}).forEach(s => { if (!s.rahmen || !s.rahmen.length) ohneRahmen.push(s.id); });
  return { doppelt, ohneRahmen, haupt: Object.values(doc.stories || {}).filter(s => s.art === 'haupt').length };
}
H.fuehreAus(async t => {
  await H.neuesDokumentUeberOberflaeche(t, 'Kombi');
  const inv = invarianten.toString();
  // Fluss-Dokument mit 8 langen Absätzen (mehrere Seiten)
  await t.lw(() => LW.aendern('Inhalt', d => {
    var st = Object.values(d.stories)[0], lang = ' Satz mit etwas mehr Text, damit der Absatz lang wird und die Seite füllt.'.repeat(25);
    st.bloecke = [0, 1, 2, 3, 4, 5, 6, 7].map(i => LW.neuerBlock('standard', 'ABS' + i + lang));
  }));
  await t.warte(() => LW.zustand.doc.seiten.length >= 3);
  const r0 = await t.lw(new Function('return (' + inv + ')(LW.zustand.doc)'));
  t.pruefe('Ausgang: Block-Kennungen eindeutig, eine Hauptstory', r0.doppelt.length === 0 && r0.haupt === 1, r0);

  // Serie: zwei Zeilen
  const se = await t.lw(new Function(`return (async () => {
    var inv = ${inv};
    var neu = LW.serie.erzeuge(LW.zustand.doc, { spalten: ['Name'], zeilen: [['Anna'], ['Beat']] });
    var i = inv(neu), seitenJe = LW.zustand.doc.seiten.length;
    var bytes = await LW.pdf.bytes(LW.fassung.fuerExport(neu), { art: 'pdf' });
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var pdf = await m.getDocument({ data: new Uint8Array(bytes).slice(0), isEvalSupported: false }).promise, leer = 0;
    for (var p = 1; p <= pdf.numPages; p++) { var tx = (await (await pdf.getPage(p)).getTextContent()).items.map(x => x.str).join(''); if (!tx.trim()) leer++; }
    var textSeitenEditor = LW.zustand.doc.seiten.length;
    return { inv: i, seiten: neu.seiten.length, seitenJe, pdfSeiten: pdf.numPages, leer };
  })()`));
  t.pruefe('Serie: Block-Kennungen eindeutig, jede Story hat Rahmen', se.inv.doppelt.length === 0 && se.inv.ohneRahmen.length === 0, se.inv);
  t.pruefe('Serie: Seitenzahl = Zeilen × Seiten', se.seiten === 2 * se.seitenJe, se);
  t.bekannt('SONST-Q09', 'Serie: nur eine Hauptstory im Ergebnis', se.inv.haupt === 1, se.inv.haupt);
  t.bekannt('SONST-Q01', 'Serie «Als PDF»: höchstens die letzte Seite je Kopie leer', se.leer <= 2, se);

  // Bildblock nach Umbruch und Musterbild
  const bi = await t.lw(() => ({ umbruch: LW.bilder.fremd({ id: 'b1', typ: 'bild', medienId: 'm1', umbruch: { seiteVorher: true } }, true),
    muster: LW.bilder.fremd({ id: 'r1', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 0, y: 0, b: 1, h: 1, medienId: 'm', vonMuster: 'x' }, false) }));
  t.bekannt('SONST-Q04', 'Bildblock mit Umbruch gilt nicht als fremd', bi.umbruch === null, bi.umbruch);
  t.bekannt('SONST-Q04', 'Bildrahmen aus Muster gilt nicht als fremd', bi.muster === null, bi.muster);

  // Projektdatei-Rundreise mit Musterbild
  const pj = await t.lw(async () => {
    var cv = document.createElement('canvas'); cv.width = 8; cv.height = 8; var gb = await new Promise(r => cv.toBlob(r, 'image/png'));
    var mm = await LW.medien.speichere(await LW.medien.ausBlob(gb, 'p.png'), LW.zustand.doc.id), mid = mm.id || mm;
    LW.aendern('Muster', d => { d.muster = { mx: { id: 'mx', name: 'M', basis: 'standard', hintergrund: null, elemente: [{ id: 'rm1', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 10, y: 10, b: 20, h: 20, medienId: mid }] } }; });
    var medien = await LW.medien.alleVon(LW.zustand.doc);
    var d3 = LW.projektPruefen(JSON.stringify({ format: 'lernwerkzeug', v: LW.zustand.doc.v || 2, doc: LW.zustand.doc, medien }));
    await LW.projektMedienAblegen(d3);
    var neuId = d3.muster.mx.elemente[0].medienId;
    return { mitgenommen: !!medien[mid], verweisNeu: neuId !== mid };
  });
  t.pruefe('Projektdatei: Musterbild kommt in die Datei', pj.mitgenommen, pj);
  t.bekannt('SONST-Q03', 'Projektdatei: Musterbild zeigt nach dem Übernehmen auf die neue Kennung', pj.verweisNeu, pj);

  // Modell 2 und Export-Fassung: laufen ohne Fehler, Invarianten halten
  const v2 = await t.lw(new Function(`var inv = ${inv}; var d = LW.alsV2 ? LW.alsV2(LW.zustand.doc) : null; var f = LW.fassung.fuerExport(LW.zustand.doc);
    return { v2: d ? { v: d.v, stories: Object.keys(d.stories || {}).length } : null, fassung: inv(f) };`));
  t.pruefe('Modell 2: ohne Stories', !v2.v2 || v2.v2.stories === 0, v2);
  t.pruefe('Export-Fassung: Block-Kennungen eindeutig', v2.fassung.doppelt.length === 0, v2.fassung);
}, 'Kombinations-Rauchtest (Grundgerüst)');

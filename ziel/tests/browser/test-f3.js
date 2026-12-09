/* test-f3.js (Paket F3: Serienbrief-PDF, konsistente Lernenden-Fassung, Lernpfad-PDF). Ein Abschnitt je Ja/Nein-Kriterium der SPEC (Abschnitt 3, Paket F3).
   SONST-Q01/Q09/Q10  Serienbrief «Als PDF» auf einem Fluss-Dokument mit 2 Zeilen: Text auf allen Seiten beider Kopien, eine Hauptstory, Anker umgehängt
   SEC-09/41/68/87, SONST-Q29, UX-10, SONST-62  Standard «Lernende» in PDF, Word, PowerPoint, Handzettel, F5, Bausteine, Lernpfad-Lösungsseiten;
                      «Lehrperson» und «Alles» enthalten alles konsistent (auch Kasten-Lösungen)
   SONST-Q12          Export bei offener Musteransicht enthält keine Musterseite
   SONST-Q02          Word-/PowerPoint-Bericht warnt vor dem Wiedereinlesen von Lösungen und Fassungen
   BUG-20/PERF-14     Lernpfad-PDF ruft LW.lpPdf.einbetten einmal auf und meldet Rasterfehler im Bericht
   Aufruf (in ziel/tests): node browser/test-f3.js */
'use strict';
const H = require('../hilfen');

const LANG = ' Satz mit etwas mehr Text, damit der Absatz lang wird und die Seite füllt.'.repeat(25);

/* Text je Seite eines PDF (pdf.js). Läuft in der Seite. */
async function pdfSeiten(bytes) {
  var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href);
  m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
  var pdf = await m.getDocument({ data: new Uint8Array(bytes).slice(0), isEvalSupported: false }).promise, seiten = [];
  for (var p = 1; p <= pdf.numPages; p++) seiten.push((await (await pdf.getPage(p)).getTextContent()).items.map(x => x.str).join(' '));
  return seiten;
}
/* Text aller XML-Dateien eines Zip (Word, PowerPoint), nach Namen gefiltert. Läuft in der Seite. */
async function zipText(bytes, muster) {
  await LW.ladeSkript('lib/jszip.min.js');
  var z = await JSZip.loadAsync(new Uint8Array(bytes)), re = new RegExp(muster), out = {};
  for (var n of Object.keys(z.files)) if (re.test(n)) out[n] = (await z.file(n).async('string')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return out;
}
const b64 = b => b.toString('base64');
const ausB64 = 'b => Uint8Array.from(atob(b), c => c.charCodeAt(0))';

H.fuehreAus(async t => {
  const p = t.page;
  /* Neues Dokument über die Oberfläche; vorher offene Fenster schliessen und zur Bibliothek */
  async function neuesDok(titel) {
    for (let i = 0; i < 5 && await t.lw(() => !!document.querySelector('[role=dialog]')); i++) await p.keyboard.press('Escape');
    await t.warte(() => !document.querySelector('[role=dialog]'));
    await t.lw(() => LW.zeigeAnsicht('bibliothek'));
    await t.warte(() => LW.zustand.ansicht === 'bibliothek');
    return H.neuesDokumentUeberOberflaeche(t, titel);
  }
  const pdfSeitenText = pdfSeiten.toString(), zipTextText = zipText.toString();
  /* PDF-Bytes (Node-Buffer) in der Seite lesen: Text je Seite */
  const leseePdf = buf => t.lw(([b, fn, ab]) => new Function('return (' + fn + ')')()(new Function('return (' + ab + ')')()(b)), [b64(buf), pdfSeitenText, ausB64]);
  const leseZip = (buf, muster) => t.lw(([b, fn, ab, mu]) => new Function('return (' + fn + ')')()(new Function('return (' + ab + ')')()(b), mu), [b64(buf), zipTextText, ausB64, muster]);

  /* ================= SONST-Q01, SONST-Q09, SONST-Q10: Serienbrief auf Fluss-Dokument ================= */
  await H.neuesDokumentUeberOberflaeche(t, 'F3 Serie');
  await t.lw(LANG => LW.aendern('Inhalt', d => {
    var st = Object.values(d.stories)[0];
    st.bloecke = [0, 1, 2, 3, 4, 5, 6, 7].map(i => LW.neuerBlock('standard', 'ABS' + i + ' «Name»' + LANG));
    d.serie = { spalten: ['Name'], zeilen: [['Anna'], ['Beat']] };
  }), LANG);
  await t.warte(() => LW.zustand.doc.seiten.length >= 5);
  await t.warte(() => { var st = LW.story.hauptstory(LW.zustand.doc), s = st && LW.fluss.stand[st.id]; return !!(s && !s.vorlaeufig && s.start); });
  /* Verankertes Objekt an Absatz ABS1 (13i-anker.js): ein freier Textrahmen auf Seite 1 */
  await t.lw(() => LW.aendern('Anker', d => {
    var st = Object.values(d.stories)[0], ziel = st.bloecke[1].id;
    d.seiten[0].rahmen.push({ id: LW.neueId('r'), typ: 'text', rolle: 'frei', platzhalter: null, x: 20, y: 20, b: 30, h: 10, bloecke: [LW.neuerBlock('standard', 'ANKEROBJEKT')], anker: { block: ziel, art: 'eigen', dx: 0, dy: 0 } });
  }));
  await t.gespeichert();
  const seitenJe = await t.lw(() => LW.zustand.doc.seiten.length);
  const editorPdf = await t.lw(async ([fn]) => {
    var lies = new Function('return (' + fn + ')')();
    return lies(await LW.pdf.bytes(LW.fassung.fuerExport(LW.zustand.doc), { art: 'pdf' }));
  }, [pdfSeitenText]);
  const editorLeer = editorPdf.filter(s => !s.trim()).length;
  const se = await t.lw(() => {
    var neu = LW.serie.erzeuge(LW.zustand.doc, LW.zustand.doc.serie), ids = {}, anker = [];
    LW.dossier.jederBlockAlle(neu, b => { ids[b.id] = 1; });
    neu.seiten.forEach(s => (s.rahmen || []).forEach(r => { if (r.anker) anker.push(r.anker.block); }));
    return { seiten: neu.seiten.length, haupt: LW.story.alle(neu).filter(st => st.art === 'haupt').length, stories: LW.story.alle(neu).length,
      anker: anker.length, ankerDa: anker.filter(a => ids[a]).length, ankerVerschieden: new Set(anker).size };
  });
  t.pruefe('Serie: Seitenzahl = 2 × Seiten der Vorlage', se.seiten === 2 * seitenJe, { se, seitenJe });
  t.bekannt('SONST-Q09', 'Serie: genau eine Hauptstory im Ergebnis', se.haupt === 1, se);
  t.pruefe('Serie: je Kopie ein verankertes Objekt', se.anker === 2, se);
  t.bekannt('SONST-Q10', 'Serie: Anker zeigen auf Absätze der eigenen Kopie (neue Kennungen, je Kopie eine)', se.ankerDa === 2 && se.ankerVerschieden === 2, se);
  /* Derselbe Weg wie in der Oberfläche: Seriendruck-Fenster, Knopf «Als ein PDF speichern» */
  await t.lw(() => { LW.fuehreAus('serie.zeigen'); });
  await t.warte(() => document.querySelector('[data-knopf="als-pdf"]') && document.querySelector('[data-knopf="als-pdf"]').getAttribute('aria-disabled') !== 'true');
  const dlSerie = p.waitForEvent('download', { timeout: 120000 });
  await p.click('[data-knopf="als-pdf"]');
  const serieDl = await dlSerie;
  const serieSeiten = await leseePdf(require('fs').readFileSync(await serieDl.path()));
  const kopie1 = serieSeiten.slice(0, seitenJe), kopie2 = serieSeiten.slice(seitenJe);
  const leer1 = kopie1.filter(s => !s.trim()).length, leer2 = kopie2.filter(s => !s.trim()).length;
  const sq01 = { pdfSeiten: serieSeiten.length, seitenJe, editorLeer, leer1, leer2, anna: kopie1.join(' ').includes('Anna'), beat: kopie2.join(' ').includes('Beat'),
    letzterAbsatz1: kopie1.join(' ').includes('ABS7'), letzterAbsatz2: kopie2.join(' ').includes('ABS7') };
  t.pruefe('Serie «Als PDF»: 2 × Seiten der Vorlage im PDF', serieSeiten.length === 2 * seitenJe, sq01);
  t.bekannt('SONST-Q01', 'Serie «Als PDF»: Text auf allen Seiten beider Kopien (so viele leere Seiten wie im PDF des Editors)', leer1 === editorLeer && leer2 === editorLeer, sq01);
  t.bekannt('SONST-Q01', 'Serie «Als PDF»: letzter Absatz in beiden Kopien, Namen ersetzt', sq01.letzterAbsatz1 && sq01.letzterAbsatz2 && sq01.anna && sq01.beat, sq01);
  await t.lw(() => { var k = document.querySelector('.lw-dialog--serie'); var x = k && Array.from(k.querySelectorAll('button')).find(b => b.textContent.trim() === 'Schliessen'); if (x) x.click(); });

  /* ================= Standard «Lernende» (SEC-09, SONST-Q29, SEC-41, SEC-87, UX-10) ================= */
  await neuesDok('F3 Fassung');
  await t.lw(() => LW.aendern('Inhalt', d => {
    var st = Object.values(d.stories || {})[0], k = LW.kasten.neu('hinweis');
    k.text = 'KASTENTEXT'; k.loesung = 'KASTENLOESUNG';
    var lehr = LW.neuerBlock('standard', 'LEHRABSATZ nur fuer die Lehrperson'); lehr.fassung = 'lehr';
    var bl = [LW.neuerBlock('standard', 'OFFENTEXT steht <span data-lw-fassung="lehr">LEHRSPAN</span> hier und <span data-lw-kommentar="k1">KOMMENTIERT</span>.'), lehr, k, LW.neuerBlock('standard', 'SCHLUSSTEXT')];
    if (st) st.bloecke = bl; else d.seiten[0].rahmen.find(x => x.typ === 'text').bloecke = bl;
    d.seiten[0].notizen = 'NOTIZTEXT fuer die Lehrperson';
    d.kommentare = [{ id: 'k1', autor: 'L', zeit: Date.now(), text: 'KOMMENTARTEXT', erledigt: false, antworten: [], anker: { typ: 'text', seitenId: d.seiten[0].id } }];
  }));
  await t.warte(() => document.body.innerText.includes('SCHLUSSTEXT'));
  await t.lw(() => { delete LW.zustand.exportFassung; });
  const vorgabe = await t.lw(() => LW.fassung.wahl());
  t.bekannt('SEC-09', 'Vorgabe der Export-Fassung ist «Lernende»', vorgabe === 'lern', vorgabe);

  const GEHEIM = ['LEHRABSATZ', 'LEHRSPAN', 'KASTENLOESUNG', 'NOTIZTEXT', 'KOMMENTARTEXT'];
  const geheimIn = txt => GEHEIM.filter(g => txt.includes(g));
  /* Alle drei Dateiexporte in einer Fassung (undefined = Vorgabe) */
  async function exporte(fassung) {
    await t.lw(w => { if (w) LW.zustand.exportFassung = w; else delete LW.zustand.exportFassung; }, fassung || null);
    const pdf = (await leseePdf((await H.download(t, 'export.pdf')).bytes)).join(' ');
    const wDl = await H.download(t, 'export.docx');
    const word = Object.values(await leseZip(wDl.bytes, '^word/.*\\.xml$')).join(' ');
    const wMeld = await t.lw(() => (LW.docxExport.meldungen || []).join(' '));
    const pDl = await H.download(t, 'export.pptx');
    const ppt = Object.values(await leseZip(pDl.bytes, '^ppt/(slides|notesSlides)/.*\\.xml$')).join(' ');
    const pMeld = await t.lw(() => (LW.pptx.meldungen || []).join(' '));
    return { pdf, word, ppt, wMeld, pMeld, namen: [wDl.name, pDl.name] };
  }
  const ex0 = await exporte(null);
  t.pruefe('Vorgabe: offener Text in PDF, Word, PowerPoint', ex0.pdf.includes('OFFENTEXT') && ex0.word.includes('OFFENTEXT') && ex0.ppt.includes('OFFENTEXT') && ex0.pdf.includes('KASTENTEXT'), { pdf: ex0.pdf.slice(0, 200) });
  t.bekannt('SEC-09', 'Vorgabe: PDF ohne «Nur Lehrperson», Lösung, Notiz, Kommentar', geheimIn(ex0.pdf).length === 0, geheimIn(ex0.pdf));
  t.bekannt('SEC-09', 'Vorgabe: Word ohne «Nur Lehrperson», Lösung, Notiz, Kommentar', geheimIn(ex0.word).length === 0, geheimIn(ex0.word));
  t.bekannt('SEC-09', 'Vorgabe: PowerPoint (Folien und Notizen) ohne «Nur Lehrperson», Lösung, Notiz, Kommentar', geheimIn(ex0.ppt).length === 0, geheimIn(ex0.ppt));
  const exL = await exporte('lehr');
  t.pruefe('«Lehrperson»: PDF mit «Nur Lehrperson» und Kasten-Lösung', exL.pdf.includes('LEHRABSATZ') && exL.pdf.includes('LEHRSPAN') && exL.pdf.includes('KASTENLOESUNG'), geheimIn(exL.pdf));
  t.pruefe('«Lehrperson»: Word mit «Nur Lehrperson», Lösung und Kommentar', ['LEHRABSATZ', 'KASTENLOESUNG', 'KOMMENTARTEXT'].every(g => exL.word.includes(g)), geheimIn(exL.word));
  t.pruefe('«Lehrperson»: PowerPoint mit «Nur Lehrperson», Lösung und Notiz', ['LEHRABSATZ', 'KASTENLOESUNG', 'NOTIZTEXT'].every(g => exL.ppt.includes(g)), geheimIn(exL.ppt));
  t.bekannt('SONST-Q02', 'Word-Bericht warnt: Lösungen und Fassungen werden beim Wiedereinlesen zu gewöhnlichem Text', /wieder ein/i.test(exL.wMeld) && /Lösung/.test(exL.wMeld), exL.wMeld.slice(0, 300));
  t.bekannt('SONST-Q02', 'PowerPoint-Bericht warnt: Lösungen und Fassungen werden beim Wiedereinlesen zu gewöhnlichem Text', /wieder ein/i.test(exL.pMeld) && /Lösung/.test(exL.pMeld), exL.pMeld.slice(0, 300));
  const exA = await exporte('alle');
  t.pruefe('«Alles»: PDF mit «Nur Lehrperson»', exA.pdf.includes('LEHRABSATZ'), geheimIn(exA.pdf));
  t.bekannt('SONST-Q29', '«Alles»: PDF enthält auch die Kasten-Lösung', exA.pdf.includes('KASTENLOESUNG'), geheimIn(exA.pdf));
  t.bekannt('SONST-Q29', '«Alles»: Word und PowerPoint enthalten auch die Kasten-Lösung', exA.word.includes('KASTENLOESUNG') && exA.ppt.includes('KASTENLOESUNG'), { word: geheimIn(exA.word), ppt: geheimIn(exA.ppt) });
  await t.lw(() => { delete LW.zustand.exportFassung; });

  /* Handzettel (SEC-87): Welches Dokument bekommt der Handzettel in der Vorgabe? Das PDF selbst entsteht im Test nicht, weil die Schriftdateien
     neben index.html fehlen (BUG-36/BUG-16, Paket F2). Darum wird LW.handzettel.erzeuge vertreten und das übergebene Dokument geprüft. */
  async function handzettel(art) {
    const dl = p.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    const r = await t.lw(async a => {
      var echt = LW.handzettel.erzeuge, bekam = null;
      LW.handzettel.erzeuge = function (doc) { bekam = JSON.stringify(doc); return Promise.resolve({ bytes: new Uint8Array([37, 80, 68, 70]), hinweise: [] }); };
      try { var ok = await LW.handzettel.speichere(a); } finally { LW.handzettel.erzeuge = echt; }
      return { ok: ok, doc: bekam || '' };
    }, art);
    if (r.ok) await dl;
    return r;
  }
  const hz = await handzettel('4');
  t.pruefe('Handzettel (Vorgabe): bekommt das Dokument mit offenem Text', hz.ok && hz.doc.includes('OFFENTEXT'), hz.doc.slice(0, 120));
  t.bekannt('SEC-87', 'Handzettel (Vorgabe): ohne «Nur Lehrperson», Kasten-Lösung, Notizen, Kommentare', geheimIn(hz.doc).length === 0, geheimIn(hz.doc));
  const hzN = await handzettel('notizen');
  t.bekannt('SEC-87', 'Handzettel (Vorgabe): keine Notizenseiten mit Notizen', !hzN.ok || !hzN.doc.includes('NOTIZTEXT'), { ok: hzN.ok });
  await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
  const hzL = await handzettel('notizen');
  t.pruefe('Handzettel «Lehrperson»: Notizenseiten mit Notizen und Lösung', hzL.ok && hzL.doc.includes('NOTIZTEXT') && hzL.doc.includes('KASTENLOESUNG'), { ok: hzL.ok, g: geheimIn(hzL.doc) });
  await t.lw(() => { delete LW.zustand.exportFassung; });

  /* F5-Vorführung (SEC-41) */
  async function schau(arg) {
    await t.lw(a => { if (a) LW.schau.start(a); else LW.fuehreAus('schau.start'); }, arg || null);
    await t.warte(() => document.getElementById('lw-schau') && LW.schau.doc());
    const r = await t.lw(() => {
      var d = LW.schau.doc(), j = JSON.stringify(d), seiten = d.seiten.length;
      var text = document.getElementById('lw-schau').innerText;
      LW.schau.ende();
      return { j, text, seiten };
    });
    await t.warte(() => !document.getElementById('lw-schau'));
    return r;
  }
  const f5 = await schau(null);
  t.pruefe('F5: Vorführung zeigt den offenen Text', f5.text.includes('OFFENTEXT'), f5.text.slice(0, 120));
  t.bekannt('SEC-41', 'F5: ohne «Nur Lehrperson», Kasten-Lösung, Notizen, Kommentare (Bild und Modell der Vorführung)', geheimIn(f5.text).length === 0 && geheimIn(f5.j).length === 0, { bild: geheimIn(f5.text), modell: geheimIn(f5.j) });
  const f5a = await schau({ ab: 'anfang', fassung: 'alle' });
  t.pruefe('Vorführen mit bewusster Wahl «Alles»: «Nur Lehrperson» sichtbar', f5a.text.includes('LEHRABSATZ'), f5a.text.slice(0, 160));

  /* Export-Panel: Fassungswahl, Vorgabe gedrückt (SEC-09, UX-10) */
  await t.lw(() => LW.zeigeAnsicht('export'));
  await t.warte(() => LW.zustand.ansicht === 'export' && document.querySelector('#ansicht-export .lw-ex-karte'));
  const panel = await t.lw(() => { var f = document.querySelector('#ansicht-export .lw-ex-fassung'); var g = f && f.querySelector('[aria-pressed="true"]'); return { da: !!f, gedrueckt: g ? g.getAttribute('data-fassung') : null }; });
  t.pruefe('Export-Panel: Fassungswahl sichtbar', panel.da, panel);
  t.bekannt('SEC-09', 'Export-Panel: «Lernende» ist vorgewählt', panel.gedrueckt === 'lern', panel);
  await t.lw(() => LW.zeigeAnsicht('editor'));
  await t.warte(() => LW.zustand.ansicht === 'editor');

  /* UX-10: Übersicht «Lehr- und Lernendenfassung» listet die Kasten-Lösung */
  await t.lw(() => { LW.fuehreAus('fassung.zeigen'); });
  await t.warte(() => document.querySelector('.lw-fa-liste'));
  const fa = await t.lw(() => { var l = document.querySelector('.lw-fa-liste'), t = l.innerText; var d = l.closest('[role=dialog]'); var x = d && Array.from(d.querySelectorAll('button')).find(b => /Schliessen/.test(b.textContent)); if (x) x.click(); else if (d) d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return t; });
  t.bekannt('UX-10', 'Übersicht der Fassungen nennt die Kasten-Lösung', /KASTENLOESUNG|Lösung/.test(fa), fa.slice(0, 200));
  await t.warte(() => !document.querySelector('.lw-fa-liste'));

  /* UX-10: Fassungswahl auch bei einem Dokument nur mit Kommentar */
  await neuesDok('F3 Nur Kommentar');
  await t.lw(() => LW.aendern('Kommentar', d => {
    var st = Object.values(d.stories || {})[0], bl = [LW.neuerBlock('standard', 'Text <span data-lw-kommentar="k9">markiert</span> fertig.')];
    if (st) st.bloecke = bl; else d.seiten[0].rahmen.find(x => x.typ === 'text').bloecke = bl;
    d.kommentare = [{ id: 'k9', autor: 'L', zeit: Date.now(), text: 'NURKOMMENTAR', erledigt: false, antworten: [], anker: { typ: 'text', seitenId: d.seiten[0].id } }];
  }));
  await t.lw(() => LW.zeigeAnsicht('export'));
  await t.warte(() => LW.zustand.ansicht === 'export' && document.querySelector('#ansicht-export .lw-ex-karte'));
  const nurK = await t.lw(() => !!document.querySelector('#ansicht-export .lw-ex-fassung'));
  t.bekannt('UX-10', 'Export-Panel: Fassungswahl auch, wenn nur ein Kommentar da ist', nurK, nurK);
  await t.lw(() => LW.zeigeAnsicht('editor'));
  await t.warte(() => LW.zustand.ansicht === 'editor');

  /* SEC-68: Bausteine-Fenster im Modus «Lernende» zeigt keinen Text von «Nur Lehrperson»-Bausteinen */
  await t.lw(() => LW.setzeModus('lernende'));
  await t.lw(() => { LW.fuehreAus('bausteine.zeigen'); });
  await t.warte(() => document.querySelector('[data-baustein="mg-loesung"]'));
  const bs = await t.lw(() => {
    var e = document.querySelector('[data-baustein="mg-loesung"]'), text = e.querySelector('.lw-text-leise').textContent;
    var d = e.closest('[role=dialog]'), x = d && Array.from(d.querySelectorAll('button')).find(b => b.textContent.trim() === 'Schliessen'); if (x) x.click();
    return text;
  });
  t.bekannt('SEC-68', 'Bausteine im Modus «Lernende»: kein Vorschautext aus «Nur Lehrperson»', !bs.includes('Lösung: …'), bs);
  await t.warte(() => !document.querySelector('[data-baustein="mg-loesung"]'));
  await t.lw(() => LW.setzeModus('bearbeiten'));

  /* ================= SONST-Q12: Export während offener Musteransicht ================= */
  const echteSeiten = await t.lw(() => LW.zustand.doc.seiten.length);
  await t.lw(() => { LW.fuehreAus('muster.ansicht'); });
  await t.warte(() => LW.zustand.doc.seiten.some(s => s.musterSeite));
  const q12 = await t.lw(async ([fn]) => {
    var k = LW.fassung.fuerExport(LW.zustand.doc), lies = new Function('return (' + fn + ')')();
    var pdf = await lies(await LW.pdf.bytes(k, { art: 'pdf' }));
    return { muster: k.seiten.filter(s => s.musterSeite).length, pdfSeiten: pdf.length };
  }, [pdfSeitenText]);
  t.bekannt('SONST-Q12', 'Musteransicht offen: Export-Fassung ohne Musterseiten', q12.muster === 0, q12);
  t.bekannt('SONST-Q12', 'Musteransicht offen: PDF hat nur die echten Seiten', q12.pdfSeiten === echteSeiten, { q12, echteSeiten });
  await t.lw(() => { LW.fuehreAus('muster.ansicht'); });
  await t.warte(() => !LW.zustand.doc.seiten.some(s => s.musterSeite));

  /* ================= SONST-62 und BUG-20: Lernpfad-Dossier ================= */
  await t.lw(async () => {
    var d = await LW.lernpfad.ausStudio({ meta: { titel: 'F3 Lernpfad' }, zonen: [], seiten: [] }, {}, 'F3 Lernpfad');
    d.seiten = [LW.lpEinfuegen.neueSeite('auftrag', d), LW.lpEinfuegen.neueSeite('loesung', d), LW.lpEinfuegen.neueSeite('wissen', d)];
    d.seiten[1].rahmen[0].bloecke.forEach(b => { if (b.art === 'paragraph') b.props.text = { absaetze: [{ laeufe: [{ text: 'LPLOESUNGSTEXT' }] }] }; });
    await LW.ablage.speichern(d); await LW.oeffne(d.id);
  });
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.lernpfad && document.querySelectorAll('#lw-seiten .lw-seite').length >= 3);
  const lp = await t.lw(async ([fn]) => {
    var lies = new Function('return (' + fn + ')')(), d = LW.zustand.doc, o = {};
    delete LW.zustand.exportFassung;
    var k = LW.fassung.fuerExport(d);
    o.vorgabeSeiten = k.seiten.length; o.vorgabeLoesung = k.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length;
    o.vorgabePdf = (await lies(await LW.pdf.bytes(k, { art: 'pdf' }))).join(' ');
    LW.zustand.exportFassung = 'lehr';
    var kl = LW.fassung.fuerExport(d);
    o.lehrLoesung = kl.seiten.filter(s => s.lp && s.lp.vorlage === 'loesung').length;
    /* BUG-20: einbetten zählen */
    var ein = LW.lpPdf.einbetten, n = 0;
    LW.lpPdf.einbetten = function () { n++; return ein.apply(this, arguments); };
    try { o.lehrPdf = (await lies(await LW.pdf.bytes(kl, { art: 'pdf' }))).join(' '); } finally { LW.lpPdf.einbetten = ein; }
    o.einbetten = n; o.seiten = kl.seiten.length;
    /* Rasterfehler: jedes Bild der Unterlage scheitert */
    var Bild = window.Image;
    window.Image = function () { var i = new Bild(); Object.defineProperty(i, 'src', { set: function () { setTimeout(() => i.onerror && i.onerror(new Event('error')), 0); } }); return i; };
    try { await LW.pdf.bytes(kl, { art: 'pdf' }); o.bericht = (LW.pdf.letzterBericht || []).join(' '); } finally { window.Image = Bild; }
    delete LW.zustand.exportFassung;
    return o;
  }, [pdfSeitenText]);
  t.pruefe('Lernpfad: drei Seiten, eine davon «Lösung · Anhang»', lp.seiten === 3 && lp.lehrLoesung === 1, lp);
  t.bekannt('SONST-62', 'Lernpfad (Vorgabe «Lernende»): Lösungsseite fehlt in der Export-Fassung', lp.vorgabeLoesung === 0 && lp.vorgabeSeiten === 2, { s: lp.vorgabeSeiten, l: lp.vorgabeLoesung });
  t.bekannt('SONST-62', 'Lernpfad (Vorgabe «Lernende»): Lösungstext nicht im PDF', !lp.vorgabePdf.includes('LPLOESUNGSTEXT'), lp.vorgabePdf.slice(0, 200));
  t.pruefe('Lernpfad («Lehrperson»): Lösungstext im PDF', lp.lehrPdf.includes('LPLOESUNGSTEXT'), lp.lehrPdf.slice(0, 200));
  t.bekannt('BUG-20', 'Lernpfad-PDF: LW.lpPdf.einbetten einmal für alle Seiten', lp.einbetten === 1, lp.einbetten);
  t.bekannt('BUG-20', 'Lernpfad-PDF: Rasterfehler stehen im Bericht', /Lernpfad|Hintergr|Unterlage/.test(lp.bericht), lp.bericht.slice(0, 300));
  const f5lp = await schau(null);
  t.bekannt('SONST-62', 'Lernpfad F5 (Vorgabe): ohne Lösungsseite', f5lp.seiten === 2 && !f5lp.j.includes('LPLOESUNGSTEXT'), { seiten: f5lp.seiten });
  await t.lw(() => LW.setzeModus('lernende'));
  await t.warte(() => document.body.getAttribute('data-modus') === 'lernende');
  const lernSicht = await t.lw(() => LW.editor.gezeigtesDoc().seiten.length);
  t.bekannt('SONST-62', 'Lernpfad im Modus «Lernende»: Lösungsseite ausgeblendet', lernSicht === 2, lernSicht);
  await t.lw(() => LW.setzeModus('bearbeiten'));
}, 'Paket F3: Serienbrief-PDF, Fassung «Lernende», Lernpfad-PDF');

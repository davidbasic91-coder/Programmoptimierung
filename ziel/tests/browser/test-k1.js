/* test-k1.js (Paket K1, Abstürze und Datenverlust im Kern): ein Test je Ja/Nein-Kriterium der SPEC (docs/SPEC.md, Abschnitt 3, Paket K1).
   BUG-01   Objektformat auf einen verketteten Hauptrahmen: kein TypeError, Seiten bleiben nach Speichern und Neuöffnen
   NEU-01   Export (PDF) mit Kasten und Lösung in einer Kette, alle Fassungen: kein Absturz, keine Lösung in «alle»/«Lernende»
   IDEE-Q07 LW.kopieDokument: tiefe Kopie, die verkettete Rahmen mit ihren Blöcken behält
   BUG-04   Datei-Ablage: die einmalige Übernahme kopiert Bausteine, Autotext, eigene Wörter, Sonderzeichen, Vorlesen (Nachbau von claude.use)
   TEST-17 / BUG-07  Bausteine: unlesbare Sammlung wird nie überschrieben; Speichern schreibt mit Generationen-Schlüsseln
   BUG-06   «Hauptrahmen verbinden»: die Probe nimmt nur sich selbst zurück, nie eine Eingabe der Person
   SONST-Q07  beforeunload meldet den ungesicherten Stand, solange gespeichert wird
   Aufruf (in ziel/tests): node browser/test-k1.js */
'use strict';
const H = require('../hilfen');

const LANG = ' Satz mit etwas mehr Text, damit der Absatz lang wird und die Seite füllt.'.repeat(25);

/* Text aller Seiten eines PDF (pdf.js, wie in test-kombi.js). Läuft in der Seite. */
async function pdfText(bytes) {
  var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href);
  m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
  var pdf = await m.getDocument({ data: new Uint8Array(bytes).slice(0), isEvalSupported: false }).promise, tx = '';
  for (var p = 1; p <= pdf.numPages; p++) tx += (await (await pdf.getPage(p)).getTextContent()).items.map(x => x.str).join(' ') + '\n';
  return { seiten: pdf.numPages, text: tx };
}

/* Nachbau von claude.use('db' | 'user' | 'desktop') für die Datei-Ablage (BUG-04). Läuft vor jedem Seitenstart. Konto-Datenbank in localStorage
   ('mock-db'), damit sie das Neuladen überlebt; der «Mac-Ordner» liegt im Speicher (window.__fs). Die Rechte-Abfrage meldet «granted». */
const NACHBAU = `(() => {
  const DB = JSON.parse(localStorage.getItem('mock-db') || '{}');
  const sichern = () => localStorage.setItem('mock-db', JSON.stringify(DB));
  const db = { collection: () => ({ doc: k => ({
    get: async () => ({ exists: k in DB, data: () => DB[k] }),
    set: async v => { DB[k] = JSON.parse(JSON.stringify(v)); sichern(); },
    delete: async () => { delete DB[k]; sichern(); } }) }) };
  const FS = window.__fs = {};
  const fehlt = () => Object.assign(new Error('ENOENT: no such file'), { code: 'ENOENT' });
  const fs = {
    mkdir: async () => {},
    exists: async p => p in FS,
    readFile: async p => { if (!(p in FS)) throw fehlt(); return FS[p]; },
    writeFile: async (p, t) => { FS[p] = String(t); },
    rename: async (a, b) => { if (!(a in FS)) throw fehlt(); FS[b] = FS[a]; delete FS[a]; },
    rm: async p => { delete FS[p]; },
    readdir: async d => Object.keys(FS).filter(p => p.startsWith(d + '/')).map(p => ({ name: p.slice(d.length + 1), isFile: true }))
  };
  const desktop = { fs, permissions: { state: async () => 'granted', request: async () => ({ 'full-access': 'granted' }) } };
  window.claude = { use: async n => n === 'db' ? db : n === 'user' ? { id: () => 'nutzer1' } : (n === 'desktop' && localStorage.getItem('mock-desktop') === '1') ? desktop : null };
})();`;

H.fuehreAus(async t => {
  const p = t.page;

  /* ================= BUG-01: Objektformat auf verketteten Hauptrahmen ================= */
  await H.neuesDokumentUeberOberflaeche(t, 'K1 Kette');
  await t.lw(LANG => LW.aendern('Inhalt', d => {
    var st = Object.values(d.stories)[0];
    st.bloecke = [0, 1, 2, 3, 4, 5, 6, 7].map(i => LW.neuerBlock('standard', 'ABS' + i + LANG));
  }), LANG);
  await t.warte(() => LW.zustand.doc.seiten.length >= 3);
  const b1 = await t.lw(() => {
    var d = LW.zustand.doc, vor = d.seiten.length, h = d.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0];
    var o = { verkettet: !!h.story, vor, formatOk: false, rendert: true, renderFehler: null };
    var ok = LW.aendern('Objektformat anwenden', dd => { LW.formatAusZiel(dd, dd.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0], 'objekt', 'Rot', { fuellung: '#ff0000' }); });
    o.formatOk = ok !== false && !!LW.zustand.doc.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0].objektformat;
    /* Direkt zeichnen: das tut der Editor nach jeder Änderung (13i-objektformate.js reicht dafür Kopien der Rahmen weiter) */
    try { LW.zustand.doc.seiten.forEach(s => LW.editor.rendereSeite(s, { doc: LW.zustand.doc })); } catch (e) { o.rendert = false; o.renderFehler = String(e.message); }
    o.nach = LW.zustand.doc.seiten.length;
    return o;
  });
  t.pruefe('BUG-01: Hauptrahmen ist verkettet und das Format wurde angewendet', b1.verkettet && b1.formatOk, b1);
  t.pruefe('BUG-01: Objektformat auf verketteten Hauptrahmen: Seiten zeichnen ohne TypeError', b1.rendert, b1.renderFehler);
  t.pruefe('BUG-01: Seitenzahl bleibt', b1.nach === b1.vor, b1);
  t.pruefe('BUG-01: Text der Kette sichtbar', await t.lw(() => LW.rahmenBloecke(LW.zustand.doc.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0]).length > 0));
  await t.gespeichert();
  const seitenVorNeuladen = await t.lw(() => LW.zustand.doc.seiten.length);
  const docId = await t.lw(() => LW.zustand.doc.id);
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht === 'bibliothek');
  await t.lw(id => LW.oeffne(id), docId);
  await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id, docId);
  const b1n = await t.lw(() => {
    var d = LW.zustand.doc, h = d.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0], n = 0;
    LW.dossier.jederBlockAlle(d, b => { if (b.typ === 'absatz') n++; });
    return { seiten: d.seiten.length, story: Object.keys(d.stories || {}).length, format: !!h.objektformat, absaetze: n };
  });
  t.pruefe('BUG-01: nach Speichern und Neuöffnen sind alle Seiten, die Kette und das Format da', b1n.seiten === seitenVorNeuladen && b1n.story === 1 && b1n.format && b1n.absaetze === 8, b1n);

  /* ================= NEU-01 und IDEE-Q07: Kette mit Kasten und Lösung ================= */
  await t.lw(LANG => LW.aendern('Kasten mit Lösung', d => {
    var st = Object.values(d.stories)[0], k = LW.kasten.neu('hinweis');
    k.text = 'Merke dir das'; k.loesung = 'GEHEIMELOESUNG';
    st.bloecke = [LW.neuerBlock('standard', 'A0' + LANG), k].concat([1, 2, 3, 4, 5].map(i => LW.neuerBlock('standard', 'A' + i + LANG)));
  }), LANG);
  await t.warte(() => LW.zustand.doc.seiten.length >= 3);
  /* P1: warten, bis der Textfluss fertig ist (Seitenzahl 800 ms unverändert, nichts mehr geplant). Vorher stand hier nur «>= 3 Seiten»:
     Die Seiten aus dem Teil BUG-01 waren dann oft noch da (gemessen vor P1: 1 von 3 Läufen rot, Editor 6 Seiten, PDF 4). */
  await t.warte(() => { const n = LW.zustand.doc.seiten.length; if (window.__k1n !== n) { window.__k1n = n; window.__k1t = performance.now(); return false; } return !LW.fluss.beschaeftigt() && performance.now() - window.__k1t > 800; }, null, 60000);
  const editorSeiten = await t.lw(() => LW.zustand.doc.seiten.length);
  const fassungen = {};
  for (const w of ['alle', 'lehr', 'lern']) {
    fassungen[w] = await t.lw(async ([w, fn]) => {
      var o = {}, pdfText = new Function('return (' + fn + ')')();
      LW.zustand.exportFassung = w;
      try {
        var k = LW.fassung.fuerExport(LW.zustand.doc);
        o.kopie = k !== LW.zustand.doc;
        var inStories = JSON.stringify(Object.values(k.stories || {}).map(s => s.bloecke)).indexOf('GEHEIME') >= 0, inRahmen = false;
        LW.dossier.jederBlock(k, b => { if (JSON.stringify(b).indexOf('GEHEIME') >= 0) inRahmen = true; });
        o.loesungImModell = inStories || inRahmen;
        try { k.seiten.forEach(s => LW.editor.rendereSeite(s, { doc: k })); o.rendert = true; } catch (e) { o.rendert = false; o.renderFehler = String(e.message); }
        var pdf = await pdfText(await LW.pdf.bytes(k, { art: 'pdf' }));
        o.seiten = pdf.seiten; o.loesungImPdf = pdf.text.indexOf('GEHEIME') >= 0; o.kasten = pdf.text.indexOf('Merke dir das') >= 0;
      } catch (e) { o.fehler = String(e.stack || e).slice(0, 300); }
      delete LW.zustand.exportFassung;   // zurück zur Vorgabe «Lernende» (F3, SEC-09)
      return o;
    }, [w, pdfText.toString()]);
  }
  for (const w of ['alle', 'lehr', 'lern']) {
    const o = fassungen[w];
    t.pruefe('NEU-01 (' + w + '): Export-Fassung und PDF ohne Ausnahme', !o.fehler, o);
    t.pruefe('NEU-01 (' + w + '): Kasten im PDF', o.kasten, o);
  }
  t.pruefe('NEU-01: Fassung «alle»: Seiten zeichnen ohne TypeError', fassungen.alle.rendert, fassungen.alle.renderFehler);
  t.pruefe('NEU-01 (alle): PDF hat so viele Seiten wie der Editor', fassungen.alle.seiten === editorSeiten, { pdf: fassungen.alle.seiten, editor: editorSeiten });
  // F3 (SONST-Q29, Entscheid Auftraggeber): «Alles» wird bewusst gewählt und enthält dann auch die Kasten-Lösung
  t.pruefe('NEU-01: Fassung «alle»: Lösung im Modell der Kopie (SONST-Q29)', fassungen.alle.loesungImModell, fassungen.alle);
  t.pruefe('NEU-01 (alle): Lösung im PDF (SONST-Q29)', fassungen.alle.loesungImPdf, fassungen.alle);
  t.pruefe('NEU-01 (lern): keine Lösung im Modell und im PDF', !fassungen.lern.loesungImModell && !fassungen.lern.loesungImPdf, fassungen.lern);
  t.pruefe('NEU-01 (lern): PDF hat so viele Seiten wie der Editor', fassungen.lern.seiten === editorSeiten, { pdf: fassungen.lern.seiten, editor: editorSeiten });
  t.pruefe('NEU-01 (lehr): Lösung bleibt in der Lehrfassung', fassungen.lehr.loesungImPdf, fassungen.lehr);
  t.pruefe('NEU-01 (lehr): PDF hat so viele Seiten wie der Editor', fassungen.lehr.seiten === editorSeiten, { pdf: fassungen.lehr.seiten, editor: editorSeiten });
  // Derselbe Weg wie in der Oberfläche: Befehl «export.pdf» mit Fassung «alle»
  await t.lw(() => { LW.zustand.exportFassung = 'alle'; });
  const dl = await H.download(t, 'export.pdf');
  const dlp = await t.lw(async ([b, fn]) => new Function('return (' + fn + ')')()(Uint8Array.from(atob(b), c => c.charCodeAt(0))), [dl.bytes.toString('base64'), pdfText.toString()]);
  t.pruefe('NEU-01: Befehl «Als PDF» mit Fassung «alle»: so viele Seiten wie der Editor', dlp.seiten === editorSeiten, { pdf: dlp.seiten, editor: editorSeiten });
  // F3 (SEC-09): ohne Wahl gilt «Lernende»; die Datei enthält dann keine Lösung
  await t.lw(() => { delete LW.zustand.exportFassung; });
  const dlV = await H.download(t, 'export.pdf');
  const dlpV = await t.lw(async ([b, fn]) => new Function('return (' + fn + ')')()(Uint8Array.from(atob(b), c => c.charCodeAt(0))), [dlV.bytes.toString('base64'), pdfText.toString()]);
  t.pruefe('NEU-01: Befehl «Als PDF» mit Vorgabe-Fassung: keine Lösung in der Datei', dlpV.text.indexOf('GEHEIME') < 0, dlpV.text.slice(0, 120));

  const q7 = await t.lw(() => {
    var o = { da: typeof LW.kopieDokument === 'function' };
    if (!o.da) return o;
    var d = LW.zustand.doc, k = LW.kopieDokument(d);
    o.verschieden = k !== d && k.seiten !== d.seiten && k.stories !== d.stories;
    o.gleichSeiten = k.seiten.length === d.seiten.length;
    var h = d.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0], hk = k.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0];
    o.kettenBloecke = hk.bloecke ? hk.bloecke.length : -1; o.original = LW.rahmenBloecke(h, d).length;
    var st = Object.values(k.stories)[0]; st.bloecke[0].html = 'GEAENDERT';
    o.unabhaengig = JSON.stringify(d).indexOf('GEAENDERT') < 0;
    var einfach = { id: 'x', seiten: [{ id: 's', rahmen: [{ id: 'r', typ: 'text', bloecke: [{ id: 'b', typ: 'absatz', html: 'a' }] }] }] };
    o.einfach = JSON.stringify(LW.kopieDokument(einfach)) === JSON.stringify(einfach);
    return o;
  });
  t.pruefe('IDEE-Q07: LW.kopieDokument gibt es', q7.da, q7);
  if (q7.da) {
    t.pruefe('IDEE-Q07: Kopie ist tief und unabhängig vom Original', q7.verschieden && q7.gleichSeiten && q7.unabhaengig, q7);
    t.pruefe('IDEE-Q07: verkettete Rahmen tragen in der Kopie ihre Blöcke', q7.kettenBloecke === q7.original && q7.kettenBloecke > 0, q7);
    t.pruefe('IDEE-Q07: Dokument ohne Ketten wird unverändert kopiert', q7.einfach, q7);
  }
  // Die übrigen Stellen mit eigener JSON-Kopie (06b, 59, 37, 80) stehen im Quelltext auf LW.kopieDokument (Prüfung durch Lesen, siehe Bericht).

  /* ================= SONST-Q07: beforeunload während des Speicherns ================= */
  const q07 = await t.lw(async () => {
    var o = {}, frei, vorher = LW.ablage.speichern;
    LW.ablage.speichern = function () { return new Promise(function (ok) { frei = ok; }); };   // Speichern hängt, bis wir es freigeben
    try {
      LW.aendern('Kleine Änderung', d => { LW.dossier.jederBlockAlle(d, b => { if (b.typ === 'absatz' && !o.getan) { b.html = 'Q07 ' + b.html; o.getan = true; } }); });
      var pr = LW.jetztSpeichern(true);                       // ungespeichert = false, speichertGerade gesetzt
      o.zustand = LW.zustand.speicher;
      var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e);
      o.gewarnt = e.defaultPrevented;
      frei(); await pr;
      var e2 = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e2);
      o.nachher = LW.zustand.speicher; o.gewarntNachher = e2.defaultPrevented;
    } finally { LW.ablage.speichern = vorher; }
    return o;
  });
  t.pruefe('SONST-Q07: Speichern läuft (Zustand «speichert»)', q07.zustand === 'speichert', q07);
  t.pruefe('SONST-Q07: beforeunload warnt, solange gespeichert wird', q07.gewarnt, q07);
  t.pruefe('SONST-Q07: nach dem Speichern keine Warnung mehr', q07.nachher === 'gespeichert' && !q07.gewarntNachher, q07);

  /* ================= BUG-06: «Hauptrahmen verbinden», Probe ================= */
  const v2Id = await t.lw(async () => {
    var d2 = LW.alsV2(LW.zustand.doc); d2.id = LW.neueId('d'); d2.titel = 'K1 ohne Fluss';
    await LW.ablage.speichern(d2, { erzwingen: true });
    return d2.id;
  });
  await t.lw(id => LW.oeffne(id), v2Id);
  await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id, v2Id);
  const probeVor = await t.lw(() => ({ stories: !!LW.zustand.doc.stories, seiten: LW.zustand.doc.seiten.length, verlauf: LW.verlaufListe().schritte.length }));
  t.pruefe('BUG-06: Ausgang ohne Textfluss', !probeVor.stories, probeVor);
  // Lauf 1: ungestört
  await t.lw(() => { LW.fuehreAus('fluss.verbinden'); });
  await p.waitForSelector('[role=dialog]', { timeout: 40000 });
  const ruhig = await t.lw(() => ({ stories: !!LW.zustand.doc.stories, seiten: LW.zustand.doc.seiten.length, verlauf: LW.verlaufListe().schritte.map(s => s.titel + ':' + s.art) }));
  t.pruefe('BUG-06: ungestörte Probe lässt das Dokument unverändert', !ruhig.stories && ruhig.seiten === probeVor.seiten, ruhig);
  t.pruefe('BUG-06: ungestörte Probe lässt keinen Schritt im Verlauf zurück', ruhig.verlauf.length === probeVor.verlauf, ruhig);
  await p.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('[role=dialog]'));
  // Lauf 2: Eingabe während der Probe
  await t.lw(() => { LW.fuehreAus('fluss.verbinden'); });
  await t.warte(() => LW.verlaufListe().schritte.some(s => s.titel === 'Hauptrahmen verbinden (Probe)'));
  await t.lw(() => { LW.aendern('Tippen während der Probe', d => { var h = d.seiten[0].rahmen.filter(r => r.rolle === 'haupt')[0]; var b = LW.rahmenBloecke(h, d)[0]; b.html = 'TIPPMARKE ' + b.html; }); });
  await p.waitForSelector('[role=dialog], .lw-toast', { timeout: 40000 });
  await t.warte(() => !document.body.innerText.includes('Die Vorschau wird berechnet'), null, 40000).catch(() => {});
  const gestoert = await t.lw(() => ({ marke: JSON.stringify(LW.zustand.doc).indexOf('TIPPMARKE') >= 0 || document.body.innerText.includes('TIPPMARKE'), verlauf: LW.verlaufListe().schritte.map(s => s.titel + ':' + s.art) }));
  t.pruefe('BUG-06: Eingabe während der Probe geht nicht verloren (Probe nimmt nur sich selbst zurück)', gestoert.marke, gestoert);
  await p.keyboard.press('Escape');

  /* ================= TEST-17 / BUG-07: Sammlung «bausteine» ================= */
  await t.lw(() => LW.zeigeAnsicht('bibliothek'));
  const kaputt = await t.lw(() => {
    localStorage.setItem('lw1:sm-bausteine', JSON.stringify({ teile: 1, zeit: 'x' }));
    localStorage.setItem('lw1:sm-bausteine-t0', JSON.stringify({ i: 0, text: '{"v":1,"liste":[{"id":"bs1","name":"Alt' }));   // abgeschnitten: SyntaxError beim Lesen
    return { kopf: localStorage.getItem('lw1:sm-bausteine'), teil: localStorage.getItem('lw1:sm-bausteine-t0') };
  });
  const geladen = await t.lw(async () => { var s = await LW.bausteine.laden(); return { fehler: s.fehler, n: s.liste.length }; });
  t.pruefe('TEST-17: Unlesbare Sammlung wird als Fehler gemeldet (nicht wie leer)', !!geladen.fehler, geladen);
  await H.neuesDokumentUeberOberflaeche(t, 'K1 Bausteine');
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.insertText('Text für den Baustein');
  await t.warte(() => LW.zustand.doc && JSON.stringify(LW.zustand.doc).indexOf('Text für den Baustein') >= 0);
  t.erwarteKonsole(/Baustein/);   // der Fehler beim Sichern wird (richtig) in die Konsole geschrieben
  await t.lw(() => { LW.fuehreAus('baustein.speichern'); });
  await p.getByRole('dialog').getByRole('textbox').fill('Mein Baustein');
  await p.getByRole('dialog').getByRole('button', { name: 'Sichern' }).click();
  await t.warte(() => !document.querySelector('[role=dialog]') && (document.body.innerText.includes('gesichert') || document.body.innerText.includes('nicht sichern') || document.body.innerText.includes('lassen sich gerade nicht lesen') || document.body.innerText.includes('nicht gelesen')), null, 15000).catch(() => {});
  const nachher = await t.lw(() => ({ kopf: localStorage.getItem('lw1:sm-bausteine'), teil: localStorage.getItem('lw1:sm-bausteine-t0'), text: document.body.innerText }));
  t.pruefe('TEST-17: Beschädigte Sammlung bleibt beim Sichern unverändert', nachher.kopf === kaputt.kopf && nachher.teil === kaputt.teil, { kopf: nachher.kopf, teil: (nachher.teil || '').slice(0, 80) });
  t.pruefe('TEST-17: Beim Sichern erscheint ein Hinweis, nicht «gesichert»', !/Baustein «Mein Baustein» gesichert/.test(nachher.text), nachher.text.slice(0, 200));

  // BUG-07: ein Schreiben, das mittendrin scheitert, darf die alte Sammlung nicht zerstören
  const bug7 = await t.lw(async () => {
    ['lw1:sm-bausteine', 'lw1:sm-bausteine-t0'].forEach(k => localStorage.removeItem(k));
    Object.keys(localStorage).filter(k => k.startsWith('lw1:sm-')).forEach(k => localStorage.removeItem(k));
    var gross = c => ({ v: 1, liste: [{ id: 'bs1', name: 'X', pad: c.repeat(400000) }] });
    var o = {};
    await LW.ablage.sammlungSpeichern('bausteine', gross('a'));
    o.schluesselNach1 = Object.keys(localStorage).filter(k => k.startsWith('lw1:sm-')).sort();
    var orig = Storage.prototype.setItem, n = 0;
    Storage.prototype.setItem = function (k, v) { if (/^lw1:sm-bausteine.*-t1$/.test(k) && ++n === 1) throw new Error('Gerät voll (Nachbau)'); return orig.call(this, k, v); };
    try { await LW.ablage.sammlungSpeichern('bausteine', gross('b')); o.zweitesScheiterte = false; } catch (e) { o.zweitesScheiterte = true; }
    finally { Storage.prototype.setItem = orig; }
    try { var s = await LW.ablage.sammlungLaden('bausteine'); o.erste = s.liste[0].pad.charAt(0); o.laenge = s.liste[0].pad.length; o.gemischt = /a/.test(s.liste[0].pad) && /b/.test(s.liste[0].pad); }
    catch (e) { o.ladeFehler = String(e.message).slice(0, 100); }
    await LW.ablage.sammlungSpeichern('bausteine', gross('c'));   // ein weiteres, gelungenes Speichern räumt auf
    var s3 = await LW.ablage.sammlungLaden('bausteine');
    o.dritte = s3.liste[0].pad.charAt(0);
    o.schluesselEnde = Object.keys(localStorage).filter(k => k.startsWith('lw1:sm-')).sort();
    Object.keys(localStorage).filter(k => k.startsWith('lw1:sm-')).forEach(k => localStorage.removeItem(k));
    return o;
  });
  t.pruefe('BUG-07: zweites Schreiben ist gescheitert (Nachbau)', bug7.zweitesScheiterte, bug7);
  t.pruefe('BUG-07: Gescheitertes Schreiben lässt die alte Sammlung vollständig lesbar', bug7.erste === 'a' && !bug7.gemischt && !bug7.ladeFehler, bug7);
  t.pruefe('BUG-07: Teile der Sammlung tragen eine Generation im Schlüssel (sm-<name>-g<n>-t<i>)', bug7.schluesselNach1.some(k => /^lw1:sm-bausteine-g\d+-t0$/.test(k)), bug7.schluesselNach1);
  t.pruefe('BUG-07: danach gelingendes Speichern liefert den neuen Stand', bug7.dritte === 'c', bug7);
  t.pruefe('BUG-07: Nach dem Aufräumen liegt nur ein Satz Teile da (keine Reste)', bug7.schluesselEnde.filter(k => /-t\d+$/.test(k)).length === 3, bug7.schluesselEnde);

  /* ================= BUG-04: Datei-Ablage übernimmt alle Sammlungen und Werte ================= */
  await p.addInitScript(NACHBAU);
  await t.lw(() => { localStorage.removeItem('mock-desktop'); localStorage.removeItem('mock-db'); });
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht === 'bibliothek');
  await t.lw(() => LW.ablage.bereit);
  const samen = { bausteine: { v: 1, liste: [{ id: 'bs1', name: 'Eins', bloecke: [] }] }, autotext: { a: 'b' }, 'eigene-woerter': ['Lernwerkzeug'], sonderzeichen: ['€'], vorlesen: { tempo: 1.2 } };
  const stufe1 = await t.lw(async samen => {
    await LW.ablage.sammlungSpeichern('bausteine', samen.bausteine);
    for (const k of ['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen']) await LW.ablage.wertSetzen(k, samen[k]);
    localStorage.setItem('mock-desktop', '1');
    return LW.ablage.art;
  }, samen);
  t.pruefe('BUG-04: Ausgang: Ablage ist das Konto (Nachbau)', stufe1 === 'konto', stufe1);
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.ablage && (LW.ablage.art === 'datei' || LW.ablage.uebernahmeFehler), null, 30000);
  const ue = await t.lw(async samen => {
    var o = { art: LW.ablage.art, uebernahme: LW.ablage.uebernahme && { schon: LW.ablage.uebernahme.schon, anzahl: LW.ablage.uebernahme.anzahl }, fehler: LW.ablage.uebernahmeFehler && String(LW.ablage.uebernahmeFehler.message) };
    o.dateien = Object.keys(window.__fs).map(k => k.replace(/^.*\//, '')).sort();
    try { o.bausteine = JSON.stringify(await LW.ablage.sammlungLaden('bausteine')) === JSON.stringify(samen.bausteine); } catch (e) { o.bausteine = false; }
    for (const k of ['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen']) { try { o[k] = JSON.stringify(await LW.ablage.wert(k)) === JSON.stringify(samen[k]); } catch (e) { o[k] = false; } }
    return o;
  }, samen);
  t.pruefe('BUG-04: Datei-Ablage ist aktiv, Übernahme lief ohne Fehler', ue.art === 'datei' && !ue.fehler && ue.uebernahme && !ue.uebernahme.schon, ue);
  t.pruefe('BUG-04: Übernahme kopiert die Sammlung «bausteine»', ue.bausteine, ue);
  for (const k of ['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen']) t.pruefe('BUG-04: Übernahme kopiert den Wert «' + k + '»', ue[k], ue.dateien);
}, 'K1: Abstürze und Datenverlust im Kern');

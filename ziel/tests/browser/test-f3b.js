/* test-f3b.js (Paket F3b, SPEC-runde-2 Abschnitt 3): Lösungsseiten eines Lernpfad-Dossiers fehlen in der Fassung «Lernende» bei allen Übernahmearten.
   Probe-Dossiers entstehen im Test (kein echtes Dossier): section.page mit Band (div.band > span.tag) und/oder erster Seitenbeschriftung (.page-label).
     BASIS  Band «AUFTRAG 1» (AUFTRAGMARKER) | Band «LÖSUNG 1» (LOESUNGMARKER)
     OHNE   Band «AUFTRAG 1» (AUFTRAGMARKER) | Band «AUFTRAG 2» (ZWEITMARKER)
     VOLL   «AUFTRAG 1» mit «Lösung» im Fliesstext | «LÖSUNG 1» | «Lösung 1» | «LÖSUNG L3» | nur .page-label «Lösung · Anhang» | «AUFTRAG 2 · Lösungsweg»
   Wege: «Frei gestalten» (LW.lpFrei.uebernimm), «Original 1:1» (LW.htmlDossier.ausText), «In Bausteine umwandeln» (LW.importHtml.ausText),
   Wächter «Bearbeitbar übernehmen» (LW.lernpfad.uebernimm). Druck: window.print in allen Rahmen abgefangen (Kontext-Init und direkt im Rahmen).
   Aufruf (in ziel/tests): node browser/test-f3b.js */
'use strict';
const H = require('../hilfen'), fs = require('fs');

const M = { A: 'AUFTRAGMARKER', L: 'LOESUNGMARKER', Z: 'ZWEITMARKER', B2: 'BANDZWEIMARKER', B3: 'BANDDREIMARKER', N: 'ANHANGMARKER', G: 'GEGENPROBEMARKER' };
function sec(id, o) {
  return '<section class="page" id="' + id + '">' + (o.label ? '<span class="page-label">' + o.label + '</span>' : '')
    + (o.band ? '<div class="band"><span class="tag">' + o.band + '</span></div>' : '') + '<h1>' + o.h + '</h1><p>' + o.p + '</p>'
    + '<div class="thumbs"><a href="#' + id + '">Start</a></div><div class="faden2"><a href="#' + id + '">weiter</a></div></section>';
}
function dossier(titel, seiten) {
  return '<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><title>' + titel + '</title><style>.page{width:210mm;height:297mm;position:relative;background:#fff;margin:0}'
    + '.band{background:#2a6;color:#fff;padding:4mm}.page-label{position:absolute;right:8mm;bottom:5mm;font-size:8pt}.thumbs{position:absolute;right:0;top:20mm}.faden2{position:absolute;bottom:5mm;left:10mm}</style></head><body>'
    + seiten.join('') + '</body></html>';
}
const PROBE = {
  basis: dossier('F3b Basis', [sec('s1', { band: 'AUFTRAG 1', h: 'Auftrag', p: 'Auftragstext ' + M.A + '.' }), sec('s2', { band: 'LÖSUNG 1', h: 'Lösung', p: 'Lösungstext ' + M.L + '.' })]),
  ohne: dossier('F3b Ohne', [sec('s1', { band: 'AUFTRAG 1', h: 'Auftrag', p: 'Auftragstext ' + M.A + '.' }), sec('s2', { band: 'AUFTRAG 2', h: 'Zweiter Auftrag', p: 'Text ' + M.Z + '.' })]),
  voll: dossier('F3b Voll', [
    sec('s1', { band: 'AUFTRAG 1', h: 'Auftrag', p: 'Die Lösung findest du später. ' + M.A + '.' }),
    sec('s2', { band: 'LÖSUNG 1', h: 'Lösung', p: 'Lösungstext ' + M.L + '.' }),
    sec('s3', { band: 'Lösung 1', h: 'Zweite Lösung', p: 'Lösungstext ' + M.B2 + '.' }),
    sec('s4', { band: 'LÖSUNG L3', h: 'Dritte Lösung', p: 'Lösungstext ' + M.B3 + '.' }),
    sec('s5', { label: 'Lösung · Anhang', h: 'Anhang', p: 'Anhangtext ' + M.N + '.' }),
    sec('s6', { band: 'AUFTRAG 2 · Lösungsweg', h: 'Gegenprobe', p: 'Beschreibe deinen Lösungsweg. ' + M.G + '.' })])
};
const hat = (text, k) => String(text || '').replace(/\s+/g, '').indexOf(M[k]) >= 0;

/* In der Seite: Datei lesen (PDF: Seiten und Text; Zip: Folien und Text aller XML-Teile) */
const LIES = async a => {
  var u8 = Uint8Array.from(atob(a.b64), c => c.charCodeAt(0));
  if (a.art === 'pdf') {
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return { seiten: doc.numPages, text: txt.join('\n') };
  }
  await LW.ladeSkript('lib/jszip.min.js');
  var z = await JSZip.loadAsync(u8), alle = [], folien = 0;
  for (var nm of Object.keys(z.files)) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(nm)) folien++;
    if (/\.xml$/.test(nm) && !z.files[nm].dir) alle.push((await z.files[nm].async('string')).replace(/<[^>]+>/g, ' '));
  }
  return { folien: folien, text: alle.join('\n') };
};

/* Druck abfangen: in jedem Rahmen vor allen Skripten; gemessen wird, was im druckenden Rahmen sichtbar ist (Druckmedium eingestellt) */
const INIT = '(' + function () {
  window.__messeDruck = function (doc) {
    var w = doc.defaultView, secs = [].slice.call(doc.querySelectorAll('section.page')), vis = 0, txt = [];
    function sichtbar(e) { for (var x = e; x && x.nodeType === 1; x = x.parentElement) { var cs = w.getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; }
    secs.forEach(function (s) { if (sichtbar(s)) { vis++; txt.push(s.textContent || ''); } });
    return { sections: secs.length, sichtbar: vis, text: txt.join('\n') };
  };
  try { window.print = function () { try { var t = window.top; (t.__druecke = t.__druecke || []).push(window.__messeDruck(document)); } catch (e) { /* ohne Zugriff */ } }; } catch (e) { /* egal */ }
}.toString() + ')();';

H.fuehreAus(async t => {
  const p = t.page;
  await t.ctx.addInitScript(INIT);
  await t.lw(INIT);
  const leer = async () => {
    for (let i = 0; i < 5 && await t.lw(() => !!document.querySelector('[role=dialog]')); i++) await p.keyboard.press('Escape');
    await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
  };
  async function exportiere(befehl, art) {
    await leer();
    const d = await H.download(t, befehl);
    const r = await t.lw(LIES, { b64: d.bytes.toString('base64'), art });
    await t.warte(() => !(LW.pdf && LW.pdf.laeuft), null, 30000).catch(() => {});
    return r;
  }
  const nurA = r => !!r && hat(r.text, 'A') && !hat(r.text, 'L');
  const beide = r => !!r && hat(r.text, 'A') && hat(r.text, 'L');
  const kurz = r => r ? (r.seiten != null ? r.seiten + ' S. ' : '') + (r.folien != null ? r.folien + ' Folien ' : '') + Object.keys(M).filter(k => hat(r.text, k)).join(',') : null;
  const seitenMarken = () => t.lw(ms => LW.zustand.doc.seiten.map(s => { var j = JSON.stringify(s); return { fassung: s.fassung || null, marken: Object.keys(ms).filter(k => j.indexOf(ms[k]) >= 0) }; }), M);
  const fassungVon = (seiten, k) => seiten.filter(s => s.marken.includes(k)).map(s => s.fassung);
  async function frei(html, name) {
    await leer();
    const r = await t.lw(async a => { var x = await LW.lpFrei.uebernimm(a.html, a.name); return { docId: x.docId, zeilen: LW.lpFrei.berichtZeilen(x.bericht).map(z => z.text) }; }, { html, name });
    await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
    await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
    return r;
  }

  /* ================= Erkennung (Ziel 1): eine Regel für Knoten ================= */
  const erk = await t.lw(html => {
    if (!(LW.fassung && LW.fassung.istLoesungsKnoten)) return null;
    var d = new DOMParser().parseFromString(html, 'text/html');
    return [].map.call(d.querySelectorAll('section.page'), s => LW.fassung.istLoesungsKnoten(s));
  }, PROBE.voll);
  t.pruefe('Erkennung: LÖSUNG 1, Lösung 1, LÖSUNG L3 und .page-label «Lösung · Anhang» ja; «Lösung» im Fliesstext und «AUFTRAG 2 · Lösungsweg» nein',
    JSON.stringify(erk) === JSON.stringify([false, true, true, true, true, false]), erk);

  /* ================= Frei gestalten, Probe BASIS ================= */
  let r = await frei(PROBE.basis, 'f3b-basis.html');
  let s = await seitenMarken();
  t.pruefe('Frei: genau die Lösungsseite hat fassung «lehr», die Auftragsseite keine', s.length === 2 && fassungVon(s, 'L')[0] === 'lehr' && fassungVon(s, 'A')[0] === null, s);
  t.pruefe('Frei: Bericht nennt 1 Lösungsseite als «Nur Lehrperson»', r.zeilen.some(z => /\b1 Lösungsseite\b/.test(z) && /Nur Lehrperson/.test(z)), r.zeilen);
  const fv = { pdf: await exportiere('export.pdf', 'pdf'), bro: await exportiere('export.broschuere', 'pdf'), docx: await exportiere('export.docx', 'zip'), pptx: await exportiere('export.pptx', 'zip') };
  t.pruefe('Frei, Vorgabe: PDF (1 Seite), Broschüre, Word, PowerPoint (1 Folie) ohne LOESUNGMARKER, mit AUFTRAGMARKER',
    nurA(fv.pdf) && fv.pdf.seiten === 1 && nurA(fv.bro) && nurA(fv.docx) && nurA(fv.pptx) && fv.pptx.folien === 1, Object.keys(fv).map(k => k + ' ' + kurz(fv[k])));
  await t.lw(() => { LW.setzeModus('lernende'); });
  await t.warte(() => LW.zustand.modus === 'lernende' && document.querySelector('#lw-seiten .lw-seite'), null, 20000);
  await t.warte(() => { var g = LW.editor.gezeigtesDoc && LW.editor.gezeigtesDoc(); return !!g && document.querySelectorAll('#lw-seiten .lw-seite').length === g.seiten.length; }, null, 20000);
  const ansicht = await t.lw(() => ({ dom: document.querySelectorAll('#lw-seiten .lw-seite').length, text: document.getElementById('lw-seiten').textContent }));
  t.pruefe('Frei, Ansicht «Lernende»: 1 Seite im DOM, ohne LOESUNGMARKER', ansicht.dom === 1 && !hat(ansicht.text, 'L'), { dom: ansicht.dom, L: hat(ansicht.text, 'L') });
  const fl = await exportiere('export.pdf', 'pdf');
  t.pruefe('Frei, Ansicht «Lernende»: PDF 1 Seite ohne LOESUNGMARKER', nurA(fl) && fl.seiten === 1, kurz(fl));
  await t.lw(() => { LW.setzeModus('bearbeiten'); });
  await t.warte(() => LW.zustand.modus === 'bearbeiten', null, 10000);
  await t.lw(() => { LW.fuehreAus('schau.start', { vollbild: false }); });
  await t.warte(() => !!(document.getElementById('lw-schau') && LW.schau && LW.schau.zustand()), null, 15000);
  const schau = await t.lw(() => LW.schau.zustand().anzahl);
  await t.lw(() => { LW.fuehreAus('schau.ende'); });
  await t.warte(() => !document.getElementById('lw-schau'), null, 10000);
  t.pruefe('Frei: die Schau (Vorgabe) hat 1 Seite', schau === 1, schau);
  await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
  const fh = { pdf: await exportiere('export.pdf', 'pdf'), docx: await exportiere('export.docx', 'zip'), pptx: await exportiere('export.pptx', 'zip') };
  t.pruefe('Frei, Gegenprobe «Lehrperson»: PDF (2 Seiten), Word, PowerPoint mit beiden Markern', beide(fh.pdf) && fh.pdf.seiten === 2 && beide(fh.docx) && beide(fh.pptx), Object.keys(fh).map(k => k + ' ' + kurz(fh[k])));
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; });

  /* ================= Frei gestalten, Probe VOLL (Erkennung) und OHNE (Wächter) ================= */
  r = await frei(PROBE.voll, 'f3b-voll.html');
  s = await seitenMarken();
  t.pruefe('Frei VOLL: LÖSUNG 1, Lösung 1, LÖSUNG L3, «Lösung · Anhang» tragen «lehr»; Fliesstext-Seite und «Lösungsweg» keine',
    ['L', 'B2', 'B3', 'N'].every(k => fassungVon(s, k)[0] === 'lehr') && ['A', 'G'].every(k => fassungVon(s, k)[0] === null), s);
  t.pruefe('Frei VOLL: Bericht nennt 4 Lösungsseiten als «Nur Lehrperson»', r.zeilen.some(z => /\b4 Lösungsseiten\b/.test(z) && /Nur Lehrperson/.test(z)), r.zeilen);
  const fvo = await exportiere('export.pdf', 'pdf');
  t.pruefe('Frei VOLL, Vorgabe: PDF 2 Seiten mit AUFTRAG und GEGENPROBE, ohne die vier Lösungsseiten',
    fvo.seiten === 2 && hat(fvo.text, 'A') && hat(fvo.text, 'G') && !['L', 'B2', 'B3', 'N'].some(k => hat(fvo.text, k)), kurz(fvo));
  r = await frei(PROBE.ohne, 'f3b-ohne.html');
  s = await seitenMarken();
  const fo = await exportiere('export.pdf', 'pdf');
  t.pruefe('Frei OHNE: keine Fassungsmarke, kein Satz zu Lösungsseiten im Bericht, PDF 2 Seiten mit beiden Markern',
    s.every(x => !x.fassung) && !r.zeilen.some(z => /Lösungsseite|Nur Lehrperson/.test(z)) && fo.seiten === 2 && hat(fo.text, 'A') && hat(fo.text, 'Z'), { s, fo: kurz(fo) });

  /* ================= Original 1:1 ================= */
  const SCHALTER = () => [...document.querySelectorAll('.lw-hd-kopf button')].filter(b => /Mit Lösungsseiten/.test(b.textContent));
  const schalter = () => t.lw('(' + SCHALTER.toString() + ')().map(b => b.getAttribute("aria-pressed"))');
  async function original(html, name) {
    await leer();
    const id = await t.lw(async a => (await LW.htmlDossier.ausText(a.html, a.name)).doc.id, { html, name });
    await t.warte(() => { var f = document.querySelector('.lw-hd-rahmen'); return !!(f && f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentDocument.querySelector('section.page')); }, null, 30000);
    await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
    return id;
  }
  const ablageHtml = id => t.lw(i => LW.ablage.laden(i).then(d => d.html), id);
  const rahmenSeiten = () => t.lw(() => document.querySelector('.lw-hd-rahmen').contentDocument.querySelectorAll('section.page').length);
  async function alsHtml() {
    await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
    const dl = p.waitForEvent('download', { timeout: 20000 });
    await p.locator('.lw-hd-kopf').getByRole('button', { name: /Als HTML speichern/ }).click();
    const text = fs.readFileSync(await (await dl).path(), 'utf8');
    await t.warte(() => /gespeichert/.test(document.getElementById('lw-toasts').textContent), null, 10000);
    const toast = await t.lw(() => document.getElementById('lw-toasts').textContent.replace(/\s+/g, ' '));
    const sections = await t.lw(h => new DOMParser().parseFromString(h, 'text/html').querySelectorAll('section.page').length, text);
    return { text, toast, sections };
  }
  async function drucke() {
    await t.lw(() => { window.__druecke = []; var f = document.querySelector('.lw-hd-rahmen'); f.contentWindow.print = function () { window.__druecke.push(window.__messeDruck(f.contentDocument)); }; });
    await p.emulateMedia({ media: 'print' });
    try {
      await p.locator('.lw-hd-kopf').getByRole('button', { name: /Als PDF drucken/ }).click();
      await t.warte(() => (window.__druecke || []).length > 0, null, 10000);
      return await t.lw(() => window.__druecke[0]);
    } finally { await p.emulateMedia({ media: null }); }
  }

  let id = await original(PROBE.basis, 'f3b-basis.html');
  const html0 = await ablageHtml(id);
  t.pruefe('Original BASIS: Ansicht im Rahmen zeigt 2 Seiten', await rahmenSeiten() === 2);
  let sc = await schalter();
  t.pruefe('Original BASIS: genau 1 Schalter «Mit Lösungsseiten», steht auf aus', sc.length === 1 && sc[0] === 'false', sc);
  let h = await alsHtml();
  t.pruefe('Original BASIS, Vorgabe: «Als HTML speichern» ohne LOESUNGMARKER, mit AUFTRAGMARKER, 1 section.page', h.sections === 1 && hat(h.text, 'A') && !hat(h.text, 'L'), { sections: h.sections, L: hat(h.text, 'L') });
  t.pruefe('Original BASIS: Meldung «1 Lösungsseite ist nicht in der Datei» mit Hinweis auf den Schalter', /\b1 Lösungsseite ist nicht in der Datei/.test(h.toast) && /Schalter im Kopf/.test(h.toast), h.toast);
  let d = await drucke();
  t.pruefe('Original BASIS, Vorgabe: Druck zeigt 1 Seite ohne LOESUNGMARKER', d.sichtbar === 1 && hat(d.text, 'A') && !hat(d.text, 'L'), { sichtbar: d.sichtbar, L: hat(d.text, 'L') });
  t.pruefe('Original BASIS: doc.html nach beiden Ausgaben unverändert, Rahmen zeigt weiter 2 Seiten', (await ablageHtml(id)) === html0 && await rahmenSeiten() === 2);
  await p.locator('.lw-hd-kopf').getByRole('button', { name: /^\s*Speichern\s*$/ }).click();
  await t.warte(() => /Gespeichert/.test(document.getElementById('lw-toasts').textContent), null, 20000);
  t.pruefe('Original BASIS: «Speichern» schreibt LOESUNGMARKER weiterhin mit', hat(await ablageHtml(id), 'L'));
  if (sc.length === 1) {
    await t.lw('(' + SCHALTER.toString() + ')()[0].click()');
    sc = await schalter();
    const wahl = await t.lw(() => LW.zustand.exportFassung);
    h = await alsHtml(); d = await drucke();
    t.pruefe('Original BASIS, Schalter an: Wahl «lehr», HTML-Datei und Druck mit beiden Markern',
      sc[0] === 'true' && wahl === 'lehr' && beide(h) && h.sections === 2 && !/Lösungsseite/.test(h.toast) && beide(d) && d.sichtbar === 2, { sc, wahl, h: h.sections, d: d.sichtbar });
    await p.locator('.lw-hd-kopf').getByRole('button', { name: /Schliessen/ }).click();
    await t.warte(() => !document.querySelector('.lw-hd'), null, 20000);
    const nachZu = await t.lw(() => ({ w: LW.zustand.exportFassung, a: LW.fassung.auswahl() }));
    await t.lw(i => { LW.oeffne(i); }, id);
    await t.warte(() => { var f = document.querySelector('.lw-hd-rahmen'); return !!(f && f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentDocument.querySelector('section.page')); }, null, 30000);
    sc = await schalter(); h = await alsHtml();
    t.pruefe('Original BASIS, Rückfall: nach Schliessen Wahl nicht «lehr», nach Öffnen Schalter aus, HTML wieder ohne LOESUNGMARKER',
      nachZu.w !== 'lehr' && nachZu.a === 'lern' && sc.length === 1 && sc[0] === 'false' && nurA(h), { nachZu, sc, L: hat(h.text, 'L') });
  }
  /* Korrektur 1 (Review A, PR #42): Im Modus «Lernende» schreibt der Schalter nichts; Schliessen setzt nach LW.zustand.exportFassung zurück */
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; LW.setzeModus('lernende'); });
  await t.lw('(' + SCHALTER.toString() + ')()[0].click()');
  const imLern = await t.lw(() => LW.zustand.exportFassung);
  sc = await schalter();
  t.pruefe('Original, Modus «Lernende»: Klick auf «Mit Lösungsseiten» setzt nicht still «Lehrperson», Schalter bleibt aus', imLern !== 'lehr' && imLern !== 'alle' && sc[0] === 'false', { imLern, sc });
  await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });   // z. B. vorher im Export-Panel gewählt
  await t.lw(() => LW.htmlDossier.schliessen(true));
  await t.lw(() => { LW.setzeModus('bearbeiten'); });
  const nachLern = await t.lw(() => ({ w: LW.zustand.exportFassung, a: LW.fassung.auswahl() }));
  t.pruefe('Original, Modus «Lernende»: Schliessen setzt eine Wahl «lehr» zurück (nach Verlassen des Modus gilt «Lernende»)', nachLern.w === 'lern' && nachLern.a === 'lern', nachLern);
  /* Korrektur 2 (Review A): Der Druck setzt die Marken selbst (z. B. nach «Text ändern» oder vor dem load des Rahmens) */
  id = await original(PROBE.basis, 'f3b-basis.html');
  await t.lw(() => { var fd = document.querySelector('.lw-hd-rahmen').contentDocument; fd.querySelectorAll('[data-lw-loesung]').forEach(x => x.removeAttribute('data-lw-loesung'));
    var st = fd.getElementById('lw-druck-loesung'); if (st) st.remove(); fd.documentElement.removeAttribute('data-lw-ohne-loesung'); });
  d = await drucke();
  t.pruefe('Original, Druck ohne Marken im Rahmen (wie vor dem load oder nach Änderungen): Druck zeigt trotzdem 1 Seite ohne LOESUNGMARKER', d.sichtbar === 1 && !hat(d.text, 'L'), { sichtbar: d.sichtbar, L: hat(d.text, 'L') });
  await t.lw(() => LW.htmlDossier.schliessen(true));

  id = await original(PROBE.ohne, 'f3b-ohne.html');
  const htmlOhne = await ablageHtml(id);
  sc = await schalter();
  h = await alsHtml(); d = await drucke();
  t.pruefe('Original OHNE: kein Schalter, HTML-Datei Zeichen für Zeichen doc.html (2 section.page), kein Satz zu Lösungsseiten, Druck 2 Seiten',
    sc.length === 0 && h.text === htmlOhne && h.sections === 2 && !/Lösungsseite/.test(h.toast) && d.sichtbar === 2, { sc, gleich: h.text === htmlOhne, toast: h.toast, d: d.sichtbar });
  await t.lw(() => LW.htmlDossier.schliessen(true));

  await original(PROBE.voll, 'f3b-voll.html');
  h = await alsHtml();
  t.pruefe('Original VOLL, Vorgabe: Datei mit AUFTRAG und GEGENPROBE, ohne die vier Lösungsseiten; Meldung nennt 4',
    h.sections === 2 && hat(h.text, 'A') && hat(h.text, 'G') && !['L', 'B2', 'B3', 'N'].some(k => hat(h.text, k)) && /\b4 Lösungsseiten sind nicht in der Datei/.test(h.toast), { sections: h.sections, toast: h.toast });
  await t.lw(() => LW.htmlDossier.schliessen(true));

  /* ================= In Bausteine umwandeln (Vorstudie, Ziel 6) ================= */
  await leer();
  r = await t.lw(async a => { var x = await LW.importHtml.ausText(a.html, a.name); return { docId: x.docId, bericht: JSON.stringify(x.bericht) }; }, { html: PROBE.basis, name: 'f3b-basis.html' });
  await t.warte(i => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === i && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
  const bm = await t.lw(() => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.fassung === 'lehr') n++; }); return n; });
  t.pruefe('Bausteine: Blöcke der Lösungsseite tragen «lehr», Bericht nennt 1 Lösungsseite', bm > 0 && /1 Lösungsseite/.test(r.bericht), { bm });
  const bv = await exportiere('export.pdf', 'pdf');
  t.pruefe('Bausteine, Vorgabe: PDF 1 Seite ohne LOESUNGMARKER (keine leere Folgeseite)', nurA(bv) && bv.seiten === 1, kurz(bv));
  await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
  const bl = await exportiere('export.pdf', 'pdf');
  t.pruefe('Bausteine, «Lehrperson»: PDF 2 Seiten mit beiden Markern', beide(bl) && bl.seiten === 2, kurz(bl));
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
  /* Textfluss: Läuft der Auftrag auf die (frühere) Lösungsseite über, bleibt dieser Text in der Fassung «Lernende» (nur die leer gewordene Seite fällt weg) */
  await t.lw(() => LW.aendern('Überlauf', d => { var st = Object.values(d.stories)[0], neu = [];
    for (var i = 0; i < 40; i++) neu.push(LW.neuerBlock('standard', 'UEBERLAUF' + i + ' Text Text Text Text Text Text Text Text Text Text Text Text Text Text Text Text.'));
    st.bloecke = st.bloecke.slice(0, 3).concat(neu, st.bloecke.slice(3)); }));
  await t.warte(() => LW.zustand.doc.seiten.length >= 3, null, 20000);
  const ueb = await t.lw(() => { var c = LW.fassung.fuerExport(LW.zustand.doc), n = {}; LW.dossier.jederBlock(c, b => { var m = /UEBERLAUF(\d+)/.exec(b.html || ''); if (m) n[m[1]] = 1; });
    return { seiten: LW.zustand.doc.seiten.length, kopie: c.seiten.length, ueberlauf: Object.keys(n).length, loesung: JSON.stringify(c).indexOf('LOESUNGMARKER') >= 0 }; });
  t.pruefe('Bausteine mit Textfluss: Überlauf des Auftrags bleibt in der Fassung «Lernende» vollständig (40 Absätze), Lösung fehlt, eine Seite weniger',
    ueb.ueberlauf === 40 && !ueb.loesung && ueb.kopie === ueb.seiten - 1, ueb);

  /* ================= Wächter: Bearbeitbar übernehmen ================= */
  await leer();
  r = await t.lw(async a => ({ docId: (await LW.lernpfad.uebernimm(a.html, a.name)).docId }), { html: PROBE.basis, name: 'f3b-basis.html' });
  await t.warte(i => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === i && document.querySelectorAll('#lw-seiten .lw-seite').length > 0, r.docId, 60000);
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
  const wv = await exportiere('export.pdf', 'pdf');
  await t.lw(() => { LW.zustand.exportFassung = 'lehr'; });
  const wl = await exportiere('export.pdf', 'pdf');
  t.pruefe('Wächter Bearbeitbar: Vorgabe-PDF ohne Lösung, «Lehrperson» mit beiden Markern', nurA(wv) && beide(wl), [kurz(wv), kurz(wl)]);
  await t.lw(() => { LW.zustand.exportFassung = 'lern'; });
}, 'test-f3b');

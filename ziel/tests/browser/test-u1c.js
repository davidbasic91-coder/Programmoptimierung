/* test-u1c.js (Paket U1c, UX-02 Teil b, IDEE-03, BUG-18, UX-11): Ein Eingang für alle Dateien, Bibliothek und «Neues Dokument».
   - «Datei übernehmen» in der Kopfzeile der Bibliothek ist ein Knopf ohne Menü und öffnet direkt einen Dateiwähler für alle Arten (LW.importDatei).
   - Dateien auf die Bibliothek ziehen führt zu LW.importDatei; während des Ziehens ist das Ziel hervorgehoben.
   - Mehrere Dateien: nur mehrere PDFs zusammen (PDF-Werkstatt); gemischt: Hinweis «Zieh die Dateien einzeln».
   - Die Einzelbefehle (import.docx, import.pptx, import.html, projekt.laden, pdfwerkstatt.zeigen) bleiben.
   - BUG-18: «Gruppieren nach: Art», Art-Filter und Papierkorb kennen das Dossier im Original (htmldossier).
   - UX-11: «Neues Dokument» hat nur noch die Arten «Dokument (A4)» und «Präsentation (16:9)».
   Proben: Word und PowerPoint aus proben/erzeuge.js (wie test-import.js), proben/einfach.html, proben/lernpfad-klein.html,
   PDFs aus pdf-lib mit Standardschrift (wie pruef-u1b.js), eine Projektdatei aus einem neuen Dokument, eine .txt.
   Die Charakterisierung (Commit 6e61829) hatte 24 Prüfungen als t.bekannt; seit der Umsetzung sind alle t.pruefe.
   Aufruf (in ziel/tests): node browser/test-u1c.js */
'use strict';
const H = require('../hilfen'), fs = require('fs'), path = require('path');
const erzeuge = require('../proben/erzeuge');

const LERNPFAD = path.join(__dirname, '..', 'proben', 'lernpfad-klein.html');
const EINFACH = path.join(__dirname, '..', 'proben', 'einfach.html');
const PROJEKT_TITEL = 'Probe Projekt U1c';

/* ---------- Hilfen ---------- */
/* Einträge der Bibliothek (ohne Papierkorb) */
const liste = t => t.lw(async () => (await LW.ablage.liste()).filter(e => !e.korb).map(e => ({ id: e.id, art: e.art, titel: e.titel })));
/* Warten, bis die Bibliothek mehr als n Einträge hat. t.warte wartet nicht auf ein Promise; darum fragt die Bedingung die Ablage an
   und prüft das zuletzt gelesene Ergebnis. Rückgabe: true, wenn es so weit ist, sonst false (nach ms). */
const wartePlus = (t, n, ms) => t.warte(n => { LW.ablage.liste().then(l => { window.__u1cAnzahl = l.filter(e => !e.korb).length; }); return window.__u1cAnzahl > n; }, n, ms || 30000).then(() => true, () => false);
/* die neuen Einträge gegenüber «vor» */
const neue = async (t, vor) => { const ids = vor.map(e => e.id); return (await liste(t)).filter(e => !ids.includes(e.id)); };
/* Angaben eines gespeicherten Dokuments */
const info = (t, id, marker) => t.lw(async a => {
  const d = await LW.ablage.laden(a.id); if (!d) return null;
  const roh = JSON.stringify(d);
  return { art: d.art, titel: d.titel, seiten: (d.seiten || []).length, rahmen: (d.seiten || []).reduce((s, p) => s + (p.rahmen || []).length, 0),
    text: a.marker ? roh.indexOf(a.marker) >= 0 : null, lernpfad: !!d.lernpfad, herkunft: d.herkunft ? d.herkunft.art : null };
}, { id, marker });
const toastDa = (t, re, ms) => t.warte(q => [...document.querySelectorAll('#lw-toasts .lw-toast')].some(x => new RegExp(q, 'i').test(x.textContent)), re.source, ms || 10000).then(() => true, () => false);
const toastText = (t, re) => t.lw(q => ([...document.querySelectorAll('#lw-toasts .lw-toast')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).find(x => new RegExp(q, 'i').test(x)) || null), re.source);
const werkstatt = t => t.lw(() => { const z = LW.pdfwerkstatt && LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return z ? z.dateien.map(d => d.name) : null; });
async function werkstattZu(t) {
  if (!(await t.lw(() => !!document.querySelector('.lw-dialog--pw')))) return;
  await t.page.locator('.lw-dialog--pw').getByRole('button', { name: 'Schliessen', exact: true }).last().click();
  await t.warte(() => !document.querySelector('.lw-dialog--pw') && !(LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand()), null, 10000);
}
/* Zurück in die Bibliothek: offene Dialoge (Berichte) und Menüs zu, Meldungen weg, Ansicht Bibliothek mit Knopf «Datei übernehmen» */
async function zurBibliothek(t) {
  await werkstattZu(t);
  for (let i = 0; i < 5 && await t.lw(() => !!document.querySelector('[role=dialog]')); i++) {
    await t.page.keyboard.press('Escape');
    await t.warte(() => !document.querySelector('[role=dialog]') || document.querySelectorAll('[role=dialog]').length < 2, null, 5000).catch(() => {});
  }
  await t.warte(() => !document.querySelector('[role=dialog]'), null, 10000);
  await t.lw(() => { if (LW.ui.menuZu) LW.ui.menuZu(true); document.querySelectorAll('#lw-toasts .lw-toast').forEach(x => x.remove()); LW.zeigeAnsicht('bibliothek'); });
  await t.warte(() => LW.zustand.ansicht === 'bibliothek' && document.getElementById('lw-uebernehmen') && document.querySelector('#ansicht-bibliothek .lw-bib-kopf'), null, 15000);
}
/* Klick auf «Datei übernehmen»: Dateiwähler oder null (dann Zahl der Menüeinträge) */
async function waehler(t) {
  const p = t.page.waitForEvent('filechooser', { timeout: 3000 }).then(fc => fc, () => null);
  await t.page.locator('#lw-uebernehmen').click();
  const fc = await p;
  const menue = await t.lw(() => document.querySelectorAll('#lw-menues [role=menuitem], #lw-menues .lw-menu button').length);
  await t.lw(() => { if (LW.ui.menuZu) LW.ui.menuZu(true); });
  return { fc, menue, accept: fc ? await fc.element().evaluate(e => e.getAttribute('accept') || '') : '' };
}
/* Befehl ausführen und den Wähler abfangen */
async function befehlWaehler(t, befehl) {
  const p = t.page.waitForEvent('filechooser', { timeout: 8000 }).then(fc => fc, () => null);
  await t.lw(b => { LW.fuehreAus(b); }, befehl);
  const fc = await p;
  return fc ? { fc, accept: await fc.element().evaluate(e => e.getAttribute('accept') || '') } : null;
}
/* Drop auf #ansicht-bibliothek nachbilden (dragenter, dragover, drop). dateien: [{ name, mimeType, buffer }]. Rückgabe: Klassen während und nach dem Ziehen. */
const DROP = async a => {
  const dt = new DataTransfer();
  a.dateien.forEach(f => { const b = Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)); dt.items.add(new File([b], f.name, { type: f.type })); });
  const ziel = document.getElementById('ansicht-bibliothek');
  const feuere = typ => { const ev = new DragEvent(typ, { bubbles: true, cancelable: true, dataTransfer: dt }); ziel.dispatchEvent(ev); return ev.defaultPrevented; };
  const r = { verhindert: {} };
  r.verhindert.dragenter = feuere('dragenter'); r.verhindert.dragover = feuere('dragover');
  r.waehrend = ziel.classList.contains('ist-ziel');
  r.verhindert.drop = feuere('drop');
  r.nach = ziel.classList.contains('ist-ziel');
  return r;
};
const ziehe = (t, dateien) => t.lw(DROP, { dateien: dateien.map(f => ({ name: f.name, type: f.mimeType, b64: f.buffer.toString('base64') })) });

H.fuehreAus(async t => {
  /* ---------- Proben ---------- */
  const pr = await t.page.evaluate('(' + erzeuge.toString() + ')()');
  const pdf = await t.lw(async () => {   // PDFs mit pdf-lib und Standardschrift (wie pruef-u1b.js), ohne Schriften aus schriften/
    await LW.pdfwerkstatt.kern.bereit();
    const PL = window.PDFLib;
    const mach = async texte => {
      const d = await PL.PDFDocument.create(), fo = await d.embedFont(PL.StandardFonts.Helvetica);
      texte.forEach(x => { d.addPage([595, 842]).drawText(x, { x: 72, y: 700, size: 24, font: fo }); });
      const b = await d.save(); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s);
    };
    return { a: await mach(['Alpha', 'Beta']), b: await mach(['Gamma']) };
  });
  const projekt = await t.lw(titel => {
    const doc = LW.neuesDokument(titel, 'dokument', { ohneVorlage: true });
    if (LW.story && LW.story.hauptstoryBilden) LW.story.hauptstoryBilden(doc);
    return JSON.stringify({ format: 'lernwerkzeug', v: LW.MODELL_V, doc: doc, medien: {} });
  }, PROJEKT_TITEL);
  const P = {
    docx: { name: 'probe.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(pr.docx, 'base64') },
    pptx: { name: 'probe.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: Buffer.from(pr.pptx, 'base64') },
    pdfA: { name: 'Alpha.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf.a, 'base64') },
    pdfB: { name: 'Gamma.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf.b, 'base64') },
    projekt: { name: 'probe.lernwerk.json', mimeType: 'application/json', buffer: Buffer.from(projekt, 'utf8') },
    txt: { name: 'notiz.txt', mimeType: 'text/plain', buffer: Buffer.from('Nur ein Text.', 'utf8') },
    lp: { name: 'lernpfad-klein.html', mimeType: 'text/html', buffer: fs.readFileSync(LERNPFAD) },
    html: { name: 'einfach.html', mimeType: 'text/html', buffer: fs.readFileSync(EINFACH) }
  };
  await zurBibliothek(t);

  /* ---------- 1: «Datei übernehmen» ohne Menü, Wähler mit allen Endungen ---------- */
  let w = await waehler(t);
  const toks = w.accept.toLowerCase().split(',').map(s => s.trim());
  t.pruefe('UX-02b: Klick auf «Datei übernehmen» öffnet direkt einen Dateiwähler, kein Menü', !!w.fc && w.menue === 0, { waehler: !!w.fc, menue: w.menue });
  t.pruefe('UX-02b: Wähler: accept enthält .docx .pptx .html .pdf .json', ['.docx', '.pptx', '.html', '.pdf', '.json'].every(e => toks.includes(e)), w.accept);

  /* ---------- 2: über den Wähler: .docx, .pptx, Projektdatei, .pdf ---------- */
  async function ueberWaehler(datei) {
    await zurBibliothek(t);
    const vor = await liste(t);
    const x = await waehler(t);
    if (!x.fc) return { vor, ok: false };
    await x.fc.setFiles(datei);
    return { vor, ok: true };
  }
  let r = await ueberWaehler(P.docx), n, i;
  n = r.ok && await wartePlus(t, r.vor.length) ? await neue(t, r.vor) : [];
  i = n.length === 1 ? await info(t, n[0].id, 'Erster Absatz der Word-Probe.') : null;
  t.pruefe('UX-02b: Wähler .docx: 1 Dokument mehr, Art Dokument, Text da', !!i && i.art === 'dokument' && i.text, i);
  const docxWahl = i;
  if (r.ok) await t.warte(() => document.querySelector('.lw-wi-bericht'), null, 30000).catch(() => {});   // Bericht abwarten, dann schliesst zurBibliothek ihn
  r = await ueberWaehler(P.pptx);
  n = r.ok && await wartePlus(t, r.vor.length) ? await neue(t, r.vor) : [];
  i = n.length === 1 ? await info(t, n[0].id, 'Probe Folie eins') : null;
  t.pruefe('UX-02b: Wähler .pptx: 1 Präsentation mehr', !!i && i.art === 'praesentation' && i.text, i);
  if (r.ok) await toastDa(t, /PowerPoint-Datei übernommen/, 30000);
  r = await ueberWaehler(P.projekt);
  n = r.ok && await wartePlus(t, r.vor.length) ? await neue(t, r.vor) : [];
  t.pruefe('UX-02b: Wähler Projektdatei: lädt als neues Dokument mit dem Titel der Probe', n.length === 1 && n[0].titel === PROJEKT_TITEL && n[0].art === 'dokument', n);
  if (r.ok) await toastDa(t, /Projektdatei übernommen/, 30000);
  r = await ueberWaehler(P.pdfA);
  const pdfOffen = r.ok && await t.warte(() => { const z = LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return !!(z && z.dateien.length >= 1 && document.querySelector('.lw-pw')); }, null, 30000).then(() => true, () => false);
  const wl = await werkstatt(t);
  t.pruefe('UX-02b: Wähler .pdf: PDF-Werkstatt offen, die Datei in der Liste', pdfOffen && !!wl && wl.includes('Alpha.pdf'), wl);
  t.pruefe('Wähler .pdf: kein Dokument angelegt', (await liste(t)).length === r.vor.length);

  /* ---------- 3: Lernpfad-HTML ohne 5-Knöpfe-Dialog, gewöhnliches HTML wie vor dem Paket ---------- */
  await zurBibliothek(t);
  await t.lw(() => { window.__u1cDlg = []; if (!window.__u1cObs) { window.__u1cObs = new MutationObserver(() => { document.querySelectorAll('[role=dialog]').forEach(d => { if (/Frei gestalten/.test(d.innerText) && d.querySelectorAll('button').length > 3) window.__u1cDlg.push(d.querySelectorAll('button').length); }); }); window.__u1cObs.observe(document.body, { childList: true, subtree: true }); } });
  r = await ueberWaehler(P.lp);
  const frei = r.ok && await toastDa(t, /frei übernommen/, 60000);
  n = await neue(t, r.vor);
  i = n.length === 1 ? await info(t, n[0].id, 'Lernpfad') : null;
  const dlg = await t.lw(() => window.__u1cDlg.length);
  t.pruefe('UX-02b: Wähler Lernpfad-HTML: kein Dialog mit Modus-Knöpfen, 1 Dokument «Frei gestalten» (herkunft lernpfad-frei)', frei && dlg === 0 && !!i && i.herkunft === 'lernpfad-frei' && !i.lernpfad, { frei, dlg, i });
  // gewöhnliches HTML: Referenz über den unveränderten Befehl import.html, dann über den Wähler
  await zurBibliothek(t);
  let vor = await liste(t);
  const ref = await befehlWaehler(t, 'import.html');
  await ref.fc.setFiles(P.html);
  n = await wartePlus(t, vor.length) ? await neue(t, vor) : [];
  const refInfo = n.length === 1 ? await info(t, n[0].id, 'Probe Überschrift HTML') : null;
  await t.warte(() => document.querySelector('.lw-hi-bericht'), null, 30000).catch(() => {});
  r = await ueberWaehler(P.html);
  n = r.ok && await wartePlus(t, r.vor.length) ? await neue(t, r.vor) : [];
  i = n.length === 1 ? await info(t, n[0].id, 'Probe Überschrift HTML') : null;
  t.pruefe('Referenz import.html: gewöhnliches HTML ergibt ein Dokument mit dem Text', !!refInfo && refInfo.art === 'dokument' && refInfo.text, refInfo);
  t.pruefe('UX-02b: Wähler gewöhnliches HTML: gleiche Art, gleicher Titel, gleiche Seitenzahl wie import.html, kein Lernpfad', !!i && !!refInfo && i.art === refInfo.art && i.titel === refInfo.titel && i.seiten === refInfo.seiten && i.text && !i.lernpfad && !i.herkunft, { i, refInfo });
  if (r.ok) await t.warte(() => document.querySelector('.lw-hi-bericht'), null, 30000).catch(() => {});

  /* ---------- 4: dieselbe .docx per Drop ---------- */
  await zurBibliothek(t);
  vor = await liste(t);
  let m = await ziehe(t, [P.docx]);
  n = await wartePlus(t, vor.length, 20000) ? await neue(t, vor) : [];
  i = n.length === 1 ? await info(t, n[0].id, 'Erster Absatz der Word-Probe.') : null;
  t.pruefe('UX-02b: Drop .docx: dasselbe Ergebnis wie die Dateiwahl (Art, Titel, Seiten, Rahmen, Text)', !!i && !!docxWahl && i.art === docxWahl.art && i.titel === docxWahl.titel && i.seiten === docxWahl.seiten && i.rahmen === docxWahl.rahmen && i.text, { i, docxWahl });
  t.pruefe('UX-02b: Drop: während dragover ist die Bibliothek hervorgehoben (ist-ziel), nach drop nicht mehr', m.waehrend && !m.nach, m);
  t.pruefe('UX-02b: Drop: dragover und drop werden abgefangen (preventDefault, sonst öffnet der Browser die Datei)', m.verhindert.dragover && m.verhindert.drop, m.verhindert);
  if (n.length) await t.warte(() => document.querySelector('.lw-wi-bericht'), null, 30000).catch(() => {});
  // Ziehen ohne Dateien (z. B. Text): keine Hervorhebung, nichts abgefangen
  await zurBibliothek(t);
  const ohne = await t.lw(() => {
    const dt = new DataTransfer(); dt.setData('text/plain', 'nur Text');
    const z = document.getElementById('ansicht-bibliothek'), ev = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt });
    z.dispatchEvent(ev); const r = { hoch: z.classList.contains('ist-ziel'), verhindert: ev.defaultPrevented }; z.classList.remove('ist-ziel'); return r;
  });
  t.pruefe('Ziehen ohne Dateien: keine Hervorhebung, nicht abgefangen', !ohne.hoch && !ohne.verhindert, ohne);

  /* ---------- 5: .txt ergibt einen Hinweis, nichts angelegt ---------- */
  await zurBibliothek(t);
  vor = await liste(t);
  await ziehe(t, [P.txt]);
  let da = await toastDa(t, /nicht übernehmen/, 5000);
  t.pruefe('UX-02b: Drop .txt: Hinweis «Das kann das Werkzeug nicht übernehmen …»', da, await toastText(t, /übernehmen/));
  t.pruefe('Drop .txt: Zahl der Dokumente gleich', (await liste(t)).length === vor.length);
  w = await waehler(t);
  if (w.fc) await w.fc.setFiles(P.txt);
  da = !!w.fc && await toastDa(t, /nicht übernehmen/, 5000);
  t.pruefe('UX-02b: Wähler .txt: Hinweis, Zahl der Dokumente gleich', da && (await liste(t)).length === vor.length);
  const satz = await toastText(t, /nicht übernehmen/);
  t.pruefe('UX-02b: Hinweis nennt die möglichen Arten (Word, PowerPoint, HTML, PDF, Projektdateien)', !!satz && /Word, PowerPoint, HTML, PDF und Projektdateien/.test(satz), satz);

  /* ---------- 6: mehrere Dateien ---------- */
  await zurBibliothek(t);
  await ziehe(t, [P.pdfA, P.pdfB]);
  const zwei = await t.warte(() => { const z = LW.pdfwerkstatt.zustand && LW.pdfwerkstatt.zustand(); return !!(z && z.dateien.length >= 2); }, null, 20000).then(() => true, () => false);
  let wl2 = await werkstatt(t);
  t.pruefe('UX-02b: Drop zwei PDFs: beide in der Werkstattliste', zwei && !!wl2 && wl2.length === 2 && wl2.includes('Alpha.pdf') && wl2.includes('Gamma.pdf'), wl2);
  // bei offener Werkstatt (über der Bibliothek) kommt eine weitere PDF dazu (W.oeffne aus U1b)
  if (zwei) {
    await t.lw(b => LW.importDatei && LW.importDatei(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'Delta.pdf', { type: 'application/pdf' })), P.pdfB.buffer.toString('base64'));
    const drei = await t.warte(() => LW.pdfwerkstatt.zustand().dateien.length === 3, null, 20000).then(() => true, () => false);
    t.pruefe('LW.importDatei mit offener Werkstatt: die PDF kommt dazu (3 in der Liste)', drei, await werkstatt(t));
  }
  await zurBibliothek(t);
  vor = await liste(t);
  await ziehe(t, [P.docx, P.pdfA]);
  da = await toastDa(t, /einzeln/, 5000);
  t.pruefe('UX-02b: Drop .docx und .pdf zusammen: Hinweis «Zieh die Dateien einzeln»', da, await toastText(t, /einzeln/));
  t.pruefe('Drop gemischt: nichts angelegt, Werkstatt nicht offen', (await liste(t)).length === vor.length && (await werkstatt(t)) === null, await werkstatt(t));

  /* ---------- 7: Einzelbefehle bleiben (0 Funktionsverlust) ---------- */
  await zurBibliothek(t);
  for (const [befehl, endung] of [['import.docx', '.docx'], ['import.pptx', '.pptx'], ['import.html', '.html'], ['projekt.laden', '.json']]) {
    const b = await befehlWaehler(t, befehl);
    t.pruefe('Befehl ' + befehl + ' öffnet seinen Wähler (accept mit ' + endung + ')', !!b && b.accept.includes(endung), b && b.accept);
  }
  await t.lw(() => { LW.fuehreAus('pdfwerkstatt.zeigen'); });
  t.pruefe('Befehl pdfwerkstatt.zeigen öffnet die PDF-Werkstatt', await t.warte(() => { const e = document.querySelector('.lw-pw'); return !!(e && e.offsetParent !== null); }, null, 15000).then(() => true, () => false));
  await zurBibliothek(t);
  t.pruefe('Knopf «PDF-Werkstatt» bleibt in der Kopfzeile der Bibliothek', await t.lw(() => !!document.getElementById('lw-pdfwerkstatt-kopf')));
  t.pruefe('UX-02b: LW.importDatei gibt es', await t.lw(() => typeof LW.importDatei === 'function'));
  t.pruefe('UX-02b: Die vier Importmodule haben nimmDatei', await t.lw(() => [LW.wordImport, LW.pptxImport, LW.importHtml].every(x => x && typeof x.nimmDatei === 'function') && typeof LW.projektNimmDatei === 'function'));

  /* ---------- 8: BUG-18, Dossier im Original in Gruppen, Filter und Papierkorb ---------- */
  const dossierId = await t.lw(async html => { const r = await LW.htmlDossier.ausText(html, 'probe-dossier.html'); await LW.htmlDossier.schliessen(true); return r.doc.id; }, fs.readFileSync(LERNPFAD, 'utf8'));
  await zurBibliothek(t);
  await t.page.locator('#bib-f-gruppe').selectOption('art');
  const gr = await t.lw(async () => ({ karten: document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen').length, eintraege: (await LW.ablage.liste()).filter(e => !e.korb).length,
    zaehler: document.querySelector('#ansicht-bibliothek .lw-bib-kopf .lw-zaehlmarke').textContent,
    gruppen: [...document.querySelectorAll('#ansicht-bibliothek .lw-bib-gruppenkopf')].map(h => h.textContent.trim()) }));
  const sichtbar = await t.lw(id => !!document.querySelector('#ansicht-bibliothek .lw-karte-offen[data-dok="' + id + '"]'), dossierId);
  t.pruefe('BUG-18: Gruppieren nach Art: alle Karten sichtbar (so viele wie der Zähler), auch das Dossier im Original', gr.karten === gr.eintraege && String(gr.eintraege) === gr.zaehler && sichtbar, gr);
  t.pruefe('BUG-18: Gruppe «Dossiers im Original» erscheint', gr.gruppen.some(g => /^Dossiers im Original/.test(g)), gr.gruppen);
  const opts = await t.lw(() => [...document.querySelectorAll('#bib-f-art option')].map(o => o.value));
  t.pruefe('BUG-18: Art-Filter hat eine Wahl für htmldossier', opts.includes('htmldossier'), opts);
  if (opts.includes('htmldossier')) {
    await t.page.locator('#bib-f-art').selectOption('htmldossier');
    const f = await t.lw(() => [...document.querySelectorAll('#ansicht-bibliothek .lw-karte-offen')].map(k => k.getAttribute('data-dok')));
    t.pruefe('Art-Filter «htmldossier» zeigt genau das Dossier im Original', f.length === 1 && f[0] === dossierId, f);
    await t.page.locator('#bib-f-art').selectOption('alle');
  }
  await t.page.locator('#bib-f-gruppe').selectOption('nichts');
  await t.lw(id => LW.ablage.inPapierkorb(id), dossierId);
  await t.lw(() => { LW.fuehreAus('bibliothek.papierkorb'); });
  await t.warte(() => document.querySelector('#ansicht-bibliothek .lw-bib-korbname'), null, 15000);
  const korb = await t.lw(id => { const z = document.querySelector('#ansicht-bibliothek .lw-bib-korbzeile[data-dok="' + id + '"] .lw-bib-korbname'); return z ? z.textContent : null; }, dossierId);
  t.pruefe('BUG-18: Papierkorb: «Dossier im Original», nicht «Dokument»', !!korb && /Dossier im Original/.test(korb) && !/Dokument/.test(korb), korb);
  await t.lw(() => { LW.fuehreAus('bibliothek.filter-zuruecksetzen'); });
  await t.warte(() => !document.querySelector('#ansicht-bibliothek .lw-bib-korb'), null, 10000);

  /* ---------- 9: UX-11, «Neues Dokument» nur mit 2 Arten; Anlegen wie vorher ---------- */
  async function neuDialog() {
    await zurBibliothek(t);
    await t.page.getByRole('button', { name: 'Neues Dokument' }).first().click();
    await t.page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').waitFor({ state: 'visible', timeout: 10000 });
  }
  await neuDialog();
  const arten = await t.lw(() => [...document.querySelectorAll('.lw-dialog .lw-segment button')].map(b => b.textContent.trim()));
  t.pruefe('UX-11: «Neues Dokument»: genau 2 Arten «Dokument (A4)» und «Präsentation (16:9)»', JSON.stringify(arten) === JSON.stringify(['Dokument (A4)', 'Präsentation (16:9)']), arten);
  await t.page.keyboard.press('Escape');
  for (const [art, knopf] of [['dokument', 'Dokument (A4)'], ['praesentation', 'Präsentation (16:9)']]) {
    for (const mitVorlage of [false, true]) {
      await neuDialog();
      await t.page.locator('.lw-dialog .lw-segment button', { hasText: knopf }).click();
      let vorlage = '';
      if (mitVorlage) {
        const werte = await t.lw(() => [...document.querySelectorAll('#lw-neu-vorlage option')].map(o => o.value).filter(Boolean));
        if (!werte.length) { t.pruefe(art + ' mit Vorlage: es gibt eine Vorlage für diese Art', false); await t.page.keyboard.press('Escape'); continue; }
        vorlage = werte[0]; await t.page.locator('#lw-neu-vorlage').selectOption(vorlage);
      }
      const titel = 'U1c ' + art + (mitVorlage ? ' mit Vorlage' : '');
      t.pruefe('Neues Dokument ' + art + ': Titel und Vorlage sichtbar, Knopf heisst «Anlegen»', await t.lw(() => !document.getElementById('lw-neu-titel').closest('[hidden]') && !document.getElementById('lw-neu-vorlage').closest('[hidden]') && !!document.querySelector('.lw-dialog [data-knopf="anlegen"]') && document.querySelector('.lw-dialog [data-knopf="anlegen"]').textContent.trim() === 'Anlegen'));
      await t.page.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
      await t.page.getByRole('button', { name: 'Anlegen' }).click();
      const ok = await t.warte(a => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === a, titel, 30000).then(() => true, () => false);
      const d = ok ? await t.lw(() => ({ art: LW.zustand.doc.art, seiten: LW.zustand.doc.seiten.length })) : null;
      t.pruefe('Neues Dokument ' + art + (mitVorlage ? ' mit Vorlage «' + vorlage + '»' : ' ohne Vorlage') + ': offen in der richtigen Art', !!d && d.art === art && d.seiten >= 1, d);
    }
  }

  /* ---------- Hilfetext «Wo wird gespeichert?» (Schritt 9): nennt keinen Ort, den es nicht sichtbar gibt ---------- */
  const hilfe = await t.lw(() => LW.ablage.art === 'browser');   // der Satz steht nur bei der Ablage im Browser (so im Test)
  await zurBibliothek(t);
  await t.page.locator('#lw-kopf-hilfe').click();
  const hilfeOffen = await t.warte(() => [...document.querySelectorAll('#lw-menues .lw-menu-eintrag')].some(b => b.textContent.trim() === 'Wo wird gespeichert?'), null, 5000).then(() => true, () => false);
  if (hilfe && hilfeOffen) {
    await t.page.locator('#lw-menues .lw-menu-eintrag', { hasText: 'Wo wird gespeichert?' }).click();
    await t.warte(() => [...document.querySelectorAll('[role=dialog]')].some(d => /Wo wird gespeichert/.test(d.innerText)), null, 10000);
    const txt = await t.lw(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.innerText).join(' '));
    t.pruefe('SOLL-08: Hilfe «Wo wird gespeichert?» nennt nicht den verborgenen Reiter «Export», sondern «Exportieren» und «Projektdatei speichern»', !/Reiter «Export»/.test(txt) && /«Exportieren»/.test(txt) && /«Projektdatei speichern»/.test(txt), txt.slice(0, 400));
    await t.page.keyboard.press('Escape');
  } else t.pruefe('Hilfemenü mit «Wo wird gespeichert?» erreichbar (Ablage im Browser)', false, { hilfe, hilfeOffen });

  /* Umgebung: Im Testbaum fehlen die Schriftdateien (neu/schriften/ ist leer, BUG-36). Die Vorlage «Basix Pro» braucht TeX Gyre Adventor als .otf;
     hilfen.js kennt nur .woff2/.ttf als bekannte 404. Nur wenn diese .otf-Anfragen mit 404 scheitern, zählen sie und der zugehörige
     Netzfehler des Browsers («A network error occurred.», FontFace) nicht als Fehler des Programms (wie pruef-u2b.js A16 und pruef-u1c.js von A). */
  const otf = a => /\/schriften\/.+\.otf$/.test(a.replace(/^(FAIL|\d+) /, ''));
  if (t.anfragen.some(a => /^404 /.test(a) && otf(a))) {
    t.anfragen = t.anfragen.filter(a => !otf(a));
    t.jsFehler = t.jsFehler.filter(e => !/^A network error occurred\.?\s*$/.test(e.split('\n')[0]));
  }
}, 'U1c Ein Eingang für alle Dateien, Bibliothek, Neues Dokument');

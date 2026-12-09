/* test-u1a.js (Paket U1a, UX-01 vorgezogen, Issue #16): Lernpfad-HTML übernehmen.
   Mit «Frei gestalten» (LW.lpFrei) startet die Übernahme ohne Dialog; die drei anderen Wege bleiben hinter
   «Anders übernehmen …» in der Meldung erreichbar. Ohne LW.lpFrei bleibt der bisherige Dialog mit allen Wegen.
   Probe: proben/lernpfad-klein.html (2 Seiten; erkannt als Lernpfad durch section.page, dazu div.thumbs und div.faden2 auf derselben Seite).
   Aufruf (in ziel/tests): node browser/test-u1a.js */
'use strict';
const H = require('../hilfen'), path = require('path');
const PROBE = path.join(__dirname, '..', 'proben', 'lernpfad-klein.html');
const knopfTexte = t => t.lw(() => [...document.querySelectorAll('[role=dialog] button')].map(b => b.innerText.trim()).filter(Boolean));
const anzahl = t => t.lw(async () => (await LW.ablage.liste()).length);

/* Datei über den Dateiwähler übergeben; wartet auf den Dialog oder auf die Meldung «frei übernommen». Rückgabe: 'dialog' | 'meldung' */
async function importiere(t) {
  if (await t.lw(() => !!document.querySelector('[role=dialog]'))) await t.page.keyboard.press('Escape');   // Bericht der letzten Übernahme schliessen
  await t.warte(() => !document.querySelector('[role=dialog]'), null, 10000);   // ein eben geschlossener Dialog blendet noch aus
  await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); window.__dlg = 0;
    if (!window.__obs) { window.__obs = new MutationObserver(() => { if (document.querySelector('[role=dialog]')) window.__dlg++; }); window.__obs.observe(document.body, { childList: true, subtree: true }); } });
  await H.dateiUebergeben(t, 'import.html', PROBE);
  await t.warte(() => document.querySelector('[role=dialog]') || [...document.querySelectorAll('.lw-toast')].some(x => /frei übernommen/.test(x.innerText)), null, 30000);
  return (await t.lw(() => !!document.querySelector('[role=dialog]'))) ? 'dialog' : 'meldung';
}
const dialogWeg = t => t.warte(() => !document.querySelector('[role=dialog]'), null, 10000);

H.fuehreAus(async t => {
  const ALLE = ['Abbrechen', 'In Bausteine umwandeln', 'Original 1:1', 'Bearbeitbar übernehmen'];

  // 1) Ohne LW.lpFrei bleibt der bisherige Dialog (Abbrechen, 3 Wege)
  await t.lw(() => { window.__lpFrei = LW.lpFrei; LW.lpFrei = undefined; });
  let n0 = await anzahl(t);
  t.pruefe('Probe wird als Lernpfad-Dossier erkannt', await t.lw(s => LW.htmlDossier.istLernpfad(s) && LW.lpImport.istLernpfad(s), require('fs').readFileSync(PROBE, 'utf8')));
  let w = await importiere(t);
  t.pruefe('Ohne LW.lpFrei: Dialog erscheint', w === 'dialog', w);
  t.pruefe('Ohne LW.lpFrei: Knöpfe Abbrechen + 3 Wege, kein «Frei gestalten»', JSON.stringify(await knopfTexte(t)) === JSON.stringify(ALLE), await knopfTexte(t));
  await t.page.getByRole('button', { name: 'Abbrechen' }).click();
  await dialogWeg(t);
  t.pruefe('Ohne LW.lpFrei: Abbrechen legt nichts an', (await anzahl(t)) === n0);
  w = await importiere(t);
  await t.page.getByRole('button', { name: 'Bearbeitbar übernehmen' }).click();
  await t.warte(async n => (await LW.ablage.liste()).length === n + 1 && LW.zustand.doc && LW.zustand.doc.lernpfad, n0, 30000);
  t.pruefe('Ohne LW.lpFrei: «Bearbeitbar übernehmen» funktioniert weiter', await t.lw(() => !!LW.zustand.doc.lernpfad));
  await t.lw(() => { LW.lpFrei = window.__lpFrei; });

  // 2) Mit LW.lpFrei: ein Klick, kein Dialog, direkt «Frei gestalten»
  await t.lw(() => { window.__toastOpt = []; const orig = LW.ui.toast; LW.ui.toast = function (text, art, opt) { window.__toastOpt.push({ text: String(text), opt: Object.assign({}, opt, { knoepfe: undefined }) }); return orig.apply(this, arguments); }; });
  n0 = await anzahl(t);
  w = await importiere(t);
  t.pruefe('Mit LW.lpFrei: kein Zwischendialog, Dossier wird direkt frei übernommen', w === 'meldung', w);
  if (w === 'dialog') { await t.page.getByRole('button', { name: 'Frei gestalten' }).click(); await t.warte(() => [...document.querySelectorAll('.lw-toast')].some(x => /frei übernommen/.test(x.innerText)), null, 30000); }
  t.pruefe('Mit LW.lpFrei: während der Übernahme erschien nie ein Dialog', (await t.lw(() => window.__dlg)) === 0);
  const frei = await t.lw(() => ({ id: LW.zustand.doc.id, rahmen: LW.zustand.doc.seiten.map(s => s.rahmen.length), lp: !!LW.zustand.doc.lernpfad }));
  t.pruefe('Frei übernommen: ein Dokument mehr, jedes Element ein Rahmen (mehr als ein Rahmen je Seite, kein Lernpfad-Dokument)', (await anzahl(t)) === n0 + 1 && frei.rahmen.length === 2 && frei.rahmen.every(r => r > 1) && !frei.lp, frei);
  const knoepfe = await t.lw(() => [...document.querySelectorAll('#lw-toasts .lw-toast button')].map(b => b.innerText.trim()).filter(Boolean));
  t.pruefe('Meldung nach der Übernahme hat den Knopf «Anders übernehmen …»', knoepfe.includes('Anders übernehmen …'), knoepfe);
  t.pruefe('Meldung hat weiterhin «Bericht zeigen»', knoepfe.includes('Bericht zeigen'), knoepfe);
  // Entscheid Auftraggeber (PR #22): Die Meldung bleibt stehen, bis man sie schliesst. Geprüft ohne feste Wartezeit: Die Meldung wurde ohne Dauer und mit
  // «bleibt» aufgerufen (Aufzeichnung von LW.ui.toast), und sie hat den Knopf «Meldung schliessen» (02-ui.js).
  const opt = await t.lw(() => (window.__toastOpt || []).filter(x => /frei übernommen/.test(x.text)).map(x => x.opt)[0] || null);
  t.pruefe('Meldung bleibt stehen, bis man sie schliesst (keine Dauer, bleibt: true)', !!opt && opt.bleibt === true && !opt.dauer, opt);
  t.pruefe('Meldung hat den Knopf «Meldung schliessen»', await t.lw(() => [...document.querySelectorAll('#lw-toasts .lw-toast')].some(x => /frei übernommen/.test(x.innerText) && x.querySelector('[aria-label="Meldung schliessen"]'))));

  // 3) «Anders übernehmen …»: Abbrechen, dann jeder der drei Wege; das Frei-Dokument bleibt bestehen
  if (knoepfe.includes('Anders übernehmen …')) {
    await t.page.getByRole('button', { name: 'Anders übernehmen …' }).click();
    await t.warte(() => document.querySelector('[role=dialog]'), null, 10000);
    t.pruefe('Anders: Knöpfe Abbrechen + 3 Wege, kein «Frei gestalten»', JSON.stringify(await knopfTexte(t)) === JSON.stringify(ALLE), await knopfTexte(t));
    t.pruefe('Anders: Dialog sagt, dass das frei übernommene Dokument bleibt', await t.lw(() => /bleibt bestehen/.test(document.querySelector('[role=dialog]').innerText)));
    await t.page.getByRole('button', { name: 'Abbrechen' }).click();
    await dialogWeg(t);
    t.pruefe('Anders: Abbrechen legt nichts an, Frei-Dokument bleibt', (await anzahl(t)) === n0 + 1 && await t.lw(async id => (await LW.ablage.liste()).some(d => d.id === id), frei.id));
  }
  for (const weg of ['bausteine', 'original', 'bearbeitbar']) {
    const knopf = { bausteine: 'In Bausteine umwandeln', original: 'Original 1:1', bearbeitbar: 'Bearbeitbar übernehmen' }[weg];
    const vorher = await anzahl(t);
    await importiere(t);
    const freiId = await t.lw(() => LW.zustand.doc.id);
    const da = (await t.lw(() => [...document.querySelectorAll('#lw-toasts .lw-toast button')].map(b => b.innerText.trim()))).includes('Anders übernehmen …');
    if (!t.pruefe('Anders (' + weg + '): Knopf «Anders übernehmen …» da', da)) continue;
    await t.page.getByRole('button', { name: 'Anders übernehmen …' }).click();
    await t.warte(() => document.querySelector('[role=dialog]'), null, 10000);
    await t.page.getByRole('button', { name: knopf }).click();
    await t.warte(async n => (await LW.ablage.liste()).length === n + 2, vorher, 30000);   // Frei-Dokument + neues
    await t.warte(() => !document.querySelector('.lw-fortschritt, [role=progressbar]'), null, 30000).catch(() => {});
    const r = await t.lw(async fid => {
      const l = await LW.ablage.liste(), d = LW.zustand.doc;
      return { freiDa: l.some(x => x.id === fid), neu: d && d.id !== fid, art: d && d.art, lp: !!(d && d.lernpfad), rahmen: d && d.seiten ? d.seiten.map(s => s.rahmen.length) : null, arten: l.map(x => x.art) };
    }, freiId);
    t.pruefe('Anders (' + weg + '): Frei-Dokument bleibt bestehen, neues kommt dazu', r.freiDa, r);
    if (weg === 'bearbeitbar') t.pruefe('Anders (bearbeitbar): Lernpfad-Dokument offen', r.neu && r.lp, r);
    if (weg === 'bausteine') t.pruefe('Anders (bausteine): normales Dokument mit je einem Rahmen je Seite', r.neu && !r.lp && r.rahmen.length === 2 && r.rahmen.every(x => x === 1), r);
    if (weg === 'original') t.pruefe('Anders (original): Dossier im Original in der Ablage', r.arten.includes('htmldossier'), r);
  }
}, 'U1a Lernpfad-HTML: 1-Klick «Frei gestalten»');

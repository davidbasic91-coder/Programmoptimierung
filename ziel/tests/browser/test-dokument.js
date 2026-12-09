/* test-dokument.js (T1, TEST-04/TEST-07): Dokument über die Oberfläche anlegen, tippen, Rückgängig und Wiederholen mit der Tastatur.
   Aufruf (in ziel/tests): node browser/test-dokument.js */
'use strict';
const H = require('../hilfen');
const text = () => { var s = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz') s.push(LW.textAus ? LW.textAus(b.html) : b.html); }); return s.join('\n'); };
H.fuehreAus(async t => {
  const p = t.page;
  await H.neuesDokumentUeberOberflaeche(t, 'Testdokument');
  t.pruefe('Editor offen mit Titel', await t.lw(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc.titel === 'Testdokument'));
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.insertText('Erster Absatz');
  await p.keyboard.press('Enter');
  await p.keyboard.insertText('Zweiter Absatz');
  await t.warte(f => new Function('return (' + f + ')()')().includes('Zweiter Absatz'), text.toString());
  t.pruefe('Getippter Text ist im Modell', (await t.lw(text)).includes('Erster Absatz\nZweiter Absatz'), await t.lw(text));
  await p.keyboard.press('ControlOrMeta+z');
  await t.warte(f => !new Function('return (' + f + ')()')().includes('Zweiter Absatz'), text.toString());
  t.pruefe('⌘Z nimmt das Tippen zurück', !(await t.lw(text)).includes('Zweiter Absatz'), await t.lw(text));
  await p.keyboard.press('ControlOrMeta+Shift+z');
  await t.warte(f => new Function('return (' + f + ')()')().includes('Zweiter Absatz'), text.toString());
  t.pruefe('⇧⌘Z stellt es wieder her', (await t.lw(text)).includes('Zweiter Absatz'));
  const dom = await p.locator('#lw-seiten').innerText();
  t.pruefe('Seite zeigt den Text', dom.includes('Zweiter Absatz'), dom.slice(0, 200));
  // Verlauf über die Befehle (Band)
  const v = await t.lw(() => { LW.fuehreAus('bearbeiten.rueckgaengig'); return LW.verlaufListe ? LW.verlaufListe() : null; });
  t.pruefe('Befehl «Rückgängig» läuft, Verlauf hat Schritte', v && v.schritte && v.schritte.length >= 1, v && { n: v.schritte.length, stand: v.stand });
}, 'Dokument: Tippen, Rückgängig, Wiederholen');

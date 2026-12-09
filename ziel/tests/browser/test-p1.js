/* test-p1.js (Charakterisierungstest für Paket P1, docs/SPEC.md Abschnitt 3): hält das HEUTIGE Verhalten fest, soweit es sich ohne Zeitmessung prüfen lässt.
   Nicht hier: die Messung «ms je Zeichen» im 50-Seiten-Fluss. Die macht ziel/tests/abnahme-a/tippen-gross.js (A, absichtlich rot bis P1) und wird nicht doppelt gebaut.
   Gemessen wird gezählt, nicht gestoppt, damit die Prüfungen auf jeder Maschine gleich ausfallen:
     - PERF-21: wie oft E.auswahl() je Tastendruck und je Auswahlwechsel läuft (Wrapper um LW.editor.auswahl)
     - BUG-15 / PERF-07: wie viele LW.an-Hörer nach 10× Stilsuche öffnen/schliessen auf «doc-geaendert» antworten (Wrapper um LW.an, der Aufrufe zählt;
       so ist die Messung unabhängig davon, ob P1 Hörer über eine Abmeldefunktion entfernt)
     - BUG-25: ob der Fokus auf einem Knopf der Statusleiste bei Auswahlwechsel und Dokumentänderung erhalten bleibt
   Ist ein Fund heute da, steht die Prüfung als t.bekannt('<FUND-ID>', …); das Paket P1 macht daraus t.pruefe.
   Aufruf (in ziel/tests): node browser/test-p1.js */
'use strict';
const H = require('../hilfen');

H.fuehreAus(async t => {
  const p = t.page;
  await H.neuesDokumentUeberOberflaeche(t, 'P1-Charakterisierung');
  /* Ein Dokument mit 30 Absätzen (mit Auszeichnung), Band sichtbar (Reiter «Start» ist beim Öffnen aktiv). */
  await t.lw(() => LW.aendern('Inhalt', d => { Object.values(d.stories)[0].bloecke = Array.from({ length: 30 }, (_, i) => LW.neuerBlock('standard', 'Absatz ' + i + ' mit <b>fett</b> Text &amp; mehr')); }));
  await t.warte(() => document.body.innerText.includes('Absatz 29'));
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  t.pruefe('Ausgang: Band ist sichtbar (Befehle, die E.auswahl() abfragen, sind gezeichnet)', await t.lw(() => !!document.querySelector('#lw-band button')));

  /* ---------- PERF-21: E.auswahl je Tastendruck ---------- */
  await t.lw(() => { window.__n = 0; window.__t = performance.now(); const o = LW.editor.auswahl; LW.editor.auswahl = function () { window.__n++; window.__t = performance.now(); return o.apply(this, arguments); }; });
  /* Ruhe = 500 ms seit dem letzten Aufruf (Zustand in der Seite statt fester Wartezeit). */
  const ruhe = () => t.warte(() => performance.now() - window.__t > 500);
  const zaehlen = async (aktion) => { await t.lw(() => { window.__n = 0; window.__t = performance.now(); }); await aktion(); await ruhe(); return t.lw(() => window.__n); };
  await p.locator('#lw-seiten [contenteditable="true"] p').nth(5).click();
  await ruhe();
  const je = [];
  for (let i = 0; i < 3; i++) je.push(await zaehlen(() => p.keyboard.press('x')));
  const pfeil = await zaehlen(() => p.keyboard.press('ArrowDown'));
  const mitte = je.slice().sort((a, b) => a - b)[1];
  t.pruefe('E.auswahl-Zähler: ein Tastendruck ruft E.auswahl() mindestens einmal auf (Wrapper greift)', mitte >= 1, je);
  t.bekannt('PERF-21', 'E.auswahl: höchstens 1 Berechnung je Tastendruck mit aktivem Band (Median aus 3 Tasten; heute > 30)', mitte <= 1, { jeTaste: je, jePfeilTaste: pfeil, absaetze: 30 });
  t.bekannt('PERF-21', 'E.auswahl: höchstens 1 Berechnung je Auswahlwechsel (Pfeiltaste)', pfeil <= 1, { jePfeilTaste: pfeil });

  /* Ergebnis von E.auswahl bleibt gleich (gleich bleiben): Schreibmarke im 6. Absatz = ein Block; Markierung über zwei Absätze = zwei Blöcke. */
  await p.locator('#lw-seiten [contenteditable="true"] p').nth(5).click();
  const a1 = await t.lw(() => { const a = LW.editor.auswahl(); return { n: a.blockIds.length, text: a.text, erster: a.blockIds[0] === document.querySelectorAll('#lw-seiten [data-block]')[5].getAttribute('data-block') }; });
  t.pruefe('E.auswahl: Schreibmarke in Absatz 6 → genau dieser Block, kein Text markiert', a1.n === 1 && a1.erster && a1.text === '', a1);
  const a2 = await t.lw(() => { const ps = document.querySelectorAll('#lw-seiten [data-block]'), r = document.createRange(); r.setStart(ps[3].firstChild, 2); r.setEnd(ps[4].firstChild, 4); const s = getSelection(); s.removeAllRanges(); s.addRange(r); const a = LW.editor.auswahl(); return { n: a.blockIds.length, text: a.text }; });
  t.pruefe('E.auswahl: Markierung über zwei Absätze → genau zwei Blöcke und der markierte Text', a2.n === 2 && a2.text.length > 3, a2);

  /* ---------- BUG-15 / PERF-07: Hörer-Leck der Stilsuche ---------- */
  await t.lw(() => { window.__c = 0; const o = LW.an; LW.an = function (n, f) { return o(n, function () { if (n === 'doc-geaendert') window.__c++; return f.apply(this, arguments); }); }; });
  const hoerer = [];
  for (let i = 1; i <= 10; i++) {
    await t.lw(() => LW.fuehreAus('stilsuche.zeigen'));
    await t.warte(() => document.querySelector('[role=dialog] [data-stil=liste]'));
    await p.keyboard.press('Escape');
    await t.warte(() => !document.querySelector('[role=dialog]'));
    /* Hörer zählen: «doc-geaendert» melden und mitzählen, wie viele der nach dem Wrapper angemeldeten Hörer antworten */
    hoerer.push(await t.lw(() => { window.__c = 0; LW.melde('doc-geaendert', { seitenIds: [], kopf: false, titel: 'Zähltest', ohneRendern: true, seitenGeaendert: [], storiesGeaendert: [] }); return window.__c; }));
  }
  t.pruefe('Stilsuche: lässt sich 10× öffnen und schliessen', hoerer.length === 10);
  t.bekannt('BUG-15', 'Stilsuche 10× öffnen/schliessen: Zahl der «doc-geaendert»-Hörer bleibt konstant (heute +1 je Öffnen)', hoerer[9] === hoerer[0], hoerer);

  /* ---------- BUG-25: Fokus auf Statusleisten-Knopf ---------- */
  const knoepfe = await t.lw(() => document.querySelectorAll('#lw-status-ansicht button').length);
  t.pruefe('Statusleiste: die Ansichtsknöpfe sind da', knoepfe >= 2, knoepfe);
  const fokus = async (ausloeser) => {
    await t.lw(() => { const b = document.querySelector('#lw-status-ansicht button'); b.focus(); window.__b = b; });
    const davor = await t.lw(() => document.activeElement === window.__b);
    await t.lw(ausloeser);
    const danach = await t.lw(() => ({ gleich: document.activeElement === window.__b, verbunden: window.__b.isConnected, aktiv: document.activeElement.tagName }));
    return { davor, danach };
  };
  const f1 = await fokus(() => LW.melde('auswahl'));
  t.pruefe('Fokus-Probe: der Statusleisten-Knopf lässt sich fokussieren', f1.davor === true, f1);
  t.bekannt('BUG-25', 'Statusleiste: Fokus auf einem Ansichtsknopf bleibt bei einem Auswahlwechsel erhalten', f1.danach.gleich && f1.danach.verbunden, f1.danach);
  const f2 = await fokus(() => LW.aendern('Tippen', d => { Object.values(d.stories)[0].bloecke[0].html = 'Geändert'; }));
  t.bekannt('BUG-25', 'Statusleiste: Fokus auf einem Ansichtsknopf bleibt bei einer Dokumentänderung (Tippen) erhalten', f2.danach.gleich && f2.danach.verbunden, f2.danach);
  t.pruefe('Statusleiste: nach dem Neuaufbau gibt es weiterhin genau so viele Ansichtsknöpfe', (await t.lw(() => document.querySelectorAll('#lw-status-ansicht button').length)) === knoepfe);
}, 'P1 Charakterisierung (Zähler, Hörer, Fokus)');

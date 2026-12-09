/* test-p1.js (Paket P1, docs/SPEC.md Abschnitt 3): erst Charakterisierungstest, seit P1 Pakettest. Prüft ohne Zeitmessung, was sich zählen lässt.
   Nicht hier: die Messung «ms je Zeichen» im 50-Seiten-Fluss. Die macht ziel/tests/abnahme-a/tippen-gross.js (A, absichtlich rot bis P1) und wird nicht doppelt gebaut.
   Gemessen wird gezählt, nicht gestoppt, damit die Prüfungen auf jeder Maschine gleich ausfallen:
     - PERF-21: wie oft E.auswahl() je Tastendruck und je Auswahlwechsel wirklich rechnet (LW.editor.auswahlBerechnungen; seit P1 merkt sich
       E.auswahl das Ergebnis, die Aufrufe der Bandbefehle zählt der Wrapper um LW.editor.auswahl weiter, sie kosten aber nichts mehr)
     - BUG-15 / PERF-07: wie viele LW.an-Hörer nach 10× Stilsuche öffnen/schliessen auf «doc-geaendert» antworten (Wrapper um LW.an, der Aufrufe zählt;
       so ist die Messung unabhängig davon, ob P1 Hörer über eine Abmeldefunktion entfernt)
     - BUG-25: ob der Fokus auf einem Knopf der Statusleiste bei Auswahlwechsel und Dokumentänderung erhalten bleibt
   P1 hat die fünf t.bekannt (PERF-21, BUG-15, BUG-25) zu t.pruefe gemacht und Prüfungen für die übrigen Ziele und für die Korrektheit
   von Auswahl, Textfluss, Rückgängig und Nummerierung ergänzt (zweiter Teil unten).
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
  /* Ruhe = 500 ms seit dem letzten Aufruf (Zustand in der Seite statt fester Wartezeit). Gezählt werden die echten Berechnungen; die Aufrufe stehen in der Info. */
  const ruhe = () => t.warte(() => performance.now() - window.__t > 500);
  const aufrufe = [];
  const zaehlen = async (aktion) => {
    await t.lw(() => { window.__n = 0; window.__t = performance.now(); window.__b0 = LW.editor.auswahlBerechnungen; });
    await aktion(); await ruhe();
    const r = await t.lw(() => ({ n: window.__n, b: LW.editor.auswahlBerechnungen - window.__b0 }));
    aufrufe.push(r.n); return r.b;
  };
  await p.locator('#lw-seiten [contenteditable="true"] p').nth(5).click();
  await ruhe();
  const je = [];
  for (let i = 0; i < 3; i++) je.push(await zaehlen(() => p.keyboard.press('x')));
  const pfeil = await zaehlen(() => p.keyboard.press('ArrowDown'));
  const mitte = je.slice().sort((a, b) => a - b)[1];
  t.pruefe('E.auswahl-Zähler: ein Tastendruck ruft E.auswahl() mindestens einmal auf (Wrapper greift)', aufrufe[1] >= 1, aufrufe);
  t.pruefe('E.auswahl: höchstens 1 Berechnung je Tastendruck mit aktivem Band (Median aus 3 Tasten; vor P1 > 30)', mitte <= 1 && mitte >= 1, { jeTaste: je, jePfeilTaste: pfeil, aufrufe: aufrufe, absaetze: 30 });
  t.pruefe('E.auswahl: höchstens 1 Berechnung je Auswahlwechsel (Pfeiltaste)', pfeil <= 1, { jePfeilTaste: pfeil });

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
  t.pruefe('Stilsuche 10× öffnen/schliessen: Zahl der «doc-geaendert»-Hörer bleibt konstant (vor P1 +1 je Öffnen)', hoerer[9] === hoerer[0], hoerer);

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
  t.pruefe('Statusleiste: Fokus auf einem Ansichtsknopf bleibt bei einem Auswahlwechsel erhalten', f1.danach.gleich && f1.danach.verbunden, f1.danach);
  const f2 = await fokus(() => LW.aendern('Tippen', d => { Object.values(d.stories)[0].bloecke[0].html = 'Geändert'; }));
  t.pruefe('Statusleiste: Fokus auf einem Ansichtsknopf bleibt bei einer Dokumentänderung (Tippen) erhalten', f2.danach.gleich && f2.danach.verbunden, f2.danach);
  t.pruefe('Statusleiste: nach dem Neuaufbau gibt es weiterhin genau so viele Ansichtsknöpfe', (await t.lw(() => document.querySelectorAll('#lw-status-ansicht button').length)) === knoepfe);

  /* ================= Zweiter Teil (seit P1): Ziele 1 bis 6 und Korrektheit ================= */
  const satzVon = (i) => 'Absatz ' + i + ' mit <b>fett</b> Text &amp; mehr';

  /* ---------- PERF-21: Merker der Auswahl liefert dasselbe wie eine frische Berechnung ---------- */
  const vergleich = await t.lw(() => {
    const E = LW.editor, ps = document.querySelectorAll('#lw-seiten [data-block]'), sel = getSelection(), aus = [];
    const frisch = () => { E.auswahlMerken = false; try { return E.auswahl(); } finally { E.auswahlMerken = true; } };
    const kurz = (a) => JSON.stringify({ s: a.seitenId, r: a.rahmenId, b: a.blockIds, t: a.text, tab: !!a.inTabelle });
    const faelle = [
      () => { const r = document.createRange(); r.setStart(ps[2].firstChild, 1); r.collapse(true); return r; },
      () => { const r = document.createRange(); r.setStart(ps[1].firstChild, 0); r.setEnd(ps[7].lastChild, 1); return r; },
      () => { const r = document.createRange(); r.selectNodeContents(ps[4]); return r; },
      () => { const r = document.createRange(); r.setStart(ps[3], 0); r.setEnd(ps[5], 0); return r; },   // Ende genau am Anfang eines Blocks (Dreifachklick)
      () => { const r = document.createRange(); const rEl = ps[0].parentNode; r.setStart(rEl, 2); r.setEnd(rEl, 6); return r; },   // Grenzpunkte im Rahmen selbst
      () => { const r = document.createRange(); const rEl = ps[0].parentNode; r.setStart(rEl, 3); r.collapse(true); return r; }
    ];
    faelle.forEach((f, i) => {
      sel.removeAllRanges(); sel.addRange(f());
      const a1 = E.auswahl(), a2 = E.auswahl(), f1 = frisch();
      aus.push({ i, gleich: kurz(a1) === kurz(f1) && kurz(a2) === kurz(f1), echteRange: a2.range === sel.getRangeAt(0), b: a1.blockIds.length, frisch: kurz(f1) });
    });
    /* Ein Aufrufer, der blockIds verändert, verdirbt den Merker nicht */
    const a = E.auswahl(); a.blockIds.push('fremd'); const b = E.auswahl();
    aus.push({ i: 'kopie', gleich: b.blockIds.indexOf('fremd') < 0, echteRange: true });
    return aus;
  });
  t.pruefe('E.auswahl mit Merker = frische Berechnung (Schreibmarke, Markierung, ganzer Absatz, Ende am Blockanfang, Grenzpunkte im Rahmen)', vergleich.every(v => v.gleich), vergleich);
  t.pruefe('E.auswahl gibt wie bisher die echte Range der Auswahl zurück', vergleich.every(v => v.echteRange), vergleich.map(v => v.echteRange));
  t.pruefe('E.auswahl: Fälle liefern die erwartete Zahl Blöcke (1, 7, 1, 2, 4, 0)', vergleich.slice(0, 6).map(v => v.b).join(',') === '1,7,1,2,4,0', vergleich.map(v => v.b));
  /* Nach einer Änderung am Dokument, die neu zeichnet (Absatz eingefügt), stimmt das Ergebnis wieder */
  const nachAenderung = await t.lw(() => {
    const E = LW.editor, ps = document.querySelectorAll('#lw-seiten [data-block]'), sel = getSelection(), r = document.createRange();
    r.setStart(ps[1].firstChild, 0); r.setEnd(ps[3].firstChild, 2); sel.removeAllRanges(); sel.addRange(r);
    const vor = E.auswahl().blockIds.length;
    LW.aendern('Einfügen', d => { Object.values(d.stories)[0].bloecke.splice(2, 0, LW.neuerBlock('standard', 'Neu dazwischen')); });
    const a = E.auswahl(); E.auswahlMerken = false; const f = E.auswahl(); E.auswahlMerken = true;
    return { vor, nach: a.blockIds.length, gleich: JSON.stringify(a.blockIds) === JSON.stringify(f.blockIds) };
  });
  t.pruefe('E.auswahl nach dem Neuzeichnen einer Seite: Merker verworfen, Ergebnis wie frisch gerechnet', nachAenderung.gleich, nachAenderung);

  /* ---------- PERF-21: Band frischt beim schnellen Tippen gebündelt auf ---------- */
  await p.locator('#lw-seiten [contenteditable="true"] p').nth(8).click();
  await t.warte(() => LW.bandO && LW.bandO.laeufe >= 0);
  await ruhe();
  const l0 = await t.lw(() => LW.bandO.laeufe);
  await p.keyboard.type('schnell getippt', { delay: 40 });
  const lTippen = (await t.lw(() => LW.bandO.laeufe)) - l0;
  await t.warte(() => LW.bandO.laeufe > 0 && performance.now() - window.__t > 400);
  t.pruefe('Band: 15 Zeichen im 40-ms-Takt lösen höchstens 3 Auffrischungen aus (vorher eine je Zeichen und Anlass)', lTippen <= 3, { waehrendTippen: lTippen });
  await t.warte((l) => LW.bandO.laeufe > l, l0 + lTippen);
  t.pruefe('Band: nach der Tipp-Pause ist das Band aufgefrischt', true);

  /* ---------- Rückgängig und Wiederholen bleiben gleich (Tippen im Fluss) ---------- */
  const textVor = await t.lw(() => Object.values(LW.zustand.doc.stories)[0].bloecke.map(b => b.html).join('|'));
  await t.lw(() => LW.editor.syncAusDom());
  await t.warte(() => LW.verlaufStand && LW.verlaufStand().rueck > 0);
  const getippt = await t.lw(() => Object.values(LW.zustand.doc.stories)[0].bloecke.some(b => /schnell getippt/.test(b.html)));
  t.pruefe('Tippen: der Text steht im Modell', getippt);
  await t.lw(() => LW.fuehreAus('bearbeiten.rueckgaengig'));
  await t.warte(() => !Object.values(LW.zustand.doc.stories)[0].bloecke.some(b => /schnell getippt/.test(b.html)));
  await t.lw(() => LW.fuehreAus('bearbeiten.wiederholen'));
  await t.warte(() => Object.values(LW.zustand.doc.stories)[0].bloecke.some(b => /schnell getippt/.test(b.html)));
  t.pruefe('Rückgängig nimmt das Getippte weg, Wiederholen bringt es zurück', true, textVor.length);

  /* ---------- PERF-20: Textfluss schubweise gemessen = Block für Block gemessen ---------- */
  const lang = (n) => Array.from({ length: n }, (_, i) => 'Wort' + (i % 7) + (i % 5 ? '' : ' <b>fett</b> &amp;')).join(' ');
  await t.lw((daten) => LW.aendern('Fluss-Inhalt', d => {
    Object.values(d.stories)[0].bloecke = daten.map((x, i) => x.u ? LW.neuerBlock('ueberschrift2', 'Titel ' + i) : LW.neuerBlock('standard', x.t));
  }), Array.from({ length: 90 }, (_, i) => i % 11 === 3 ? { u: 1 } : { t: i % 9 === 0 ? lang(260) : i % 4 === 0 ? lang(70) : satzVon(i) }));
  await t.warte(() => LW.zustand.doc.seiten.length >= 4 && !LW.fluss.beschaeftigt(), null, 60000);
  await t.warte(() => { const n = LW.zustand.doc.seiten.length; if (window.__sn !== n) { window.__sn = n; window.__st = performance.now(); return false; } return !LW.fluss.beschaeftigt() && performance.now() - window.__st > 800; }, null, 60000);
  const fluss = await t.lw(() => {
    const id = Object.keys(LW.fluss.stand)[0], stand = () => { const s = LW.fluss.stand[id]; return JSON.stringify([s.anzahl, s.uebersatz, s.teile, s.extra]); };
    const neu = stand(); LW.fluss.schub = 1; LW.fluss.verteile(id, { voll: true }); const einzeln = stand(); LW.fluss.schub = 8; LW.fluss.verteile(id, { voll: true }); const wieder = stand();
    const s = LW.fluss.stand[id];
    return { gleich: neu === einzeln && einzeln === wieder, rahmen: Object.keys(s.anzahl).length, geteilt: Object.values(s.teile || {}).filter(x => x.schnitt || x.vorlauf).length, seiten: LW.zustand.doc.seiten.length };
  });
  t.pruefe('Textfluss: Verteilung schubweise gemessen (LW.fluss.schub = 8) gleich wie Block für Block (schub = 1)', fluss.gleich, fluss);
  t.pruefe('Textfluss-Probe: mehrere Seiten und mindestens ein geteilter Absatz', fluss.seiten >= 4 && fluss.geteilt >= 1, fluss);

  /* ---------- PERF-03: Mauslicht ohne Vererbung ---------- */
  await p.mouse.move(300, 120); await p.mouse.move(320, 140);
  await t.warte(() => { const g = document.querySelector('.lw-glas'); return g && g.style.getPropertyValue('--lx') !== ''; });
  const licht = await t.lw(() => {
    const g = Array.from(document.querySelectorAll('.lw-glas')).find(x => x.style.getPropertyValue('--lx') && x.querySelector('*'));
    const kind = g.querySelector('*'), wert = getComputedStyle(g).getPropertyValue('--lx').trim();
    return { platte: wert, after: getComputedStyle(g, '::after').getPropertyValue('--lx').trim(), kind: getComputedStyle(kind).getPropertyValue('--lx').trim(), reg: CSS.registerProperty ? 'ja' : 'nein' };
  });
  t.pruefe('Mauslicht: --lx ist registriert und vererbt sich nicht an den Inhalt der Platte', licht.kind === '-400px' && licht.platte !== '-400px', licht);
  t.pruefe('Mauslicht: die Kante (::after) bekommt den Wert ihrer Platte', licht.after === licht.platte, licht);

  /* ---------- PERF-07: LW.an gibt eine Abmeldefunktion zurück ---------- */
  const an = await t.lw(() => {
    let n = 0; const vor = LW.hoererZahl('p1-probe');
    const ab = LW.an('p1-probe', () => n++); LW.melde('p1-probe'); const mit = LW.hoererZahl('p1-probe');
    ab(); ab(); LW.melde('p1-probe');
    return { typ: typeof ab, n, vor, mit, nach: LW.hoererZahl('p1-probe') };
  });
  t.pruefe('LW.an gibt eine Abmeldefunktion zurück; danach antwortet der Hörer nicht mehr (zweimal abmelden schadet nicht)', an.typ === 'function' && an.n === 1 && an.mit === an.vor + 1 && an.nach === an.vor, an);
  const zahlVor = await t.lw(() => LW.hoererZahl('doc-geaendert'));
  for (let i = 0; i < 3; i++) {
    await t.lw(() => LW.fuehreAus('stilsuche.zeigen'));
    await t.warte(() => document.querySelector('[role=dialog] [data-stil=liste]'));
    await p.keyboard.press('Escape');
    await t.warte(() => !document.querySelector('[role=dialog]'));
  }
  t.pruefe('Stilsuche 3× öffnen und schliessen: LW.hoererZahl(«doc-geaendert») unverändert', (await t.lw(() => LW.hoererZahl('doc-geaendert'))) === zahlVor, zahlVor);

  /* ---------- PERF-07: LW.seite über Merkzettel, auch nach Einfügen, Verschieben, Löschen und Rückgängig ---------- */
  const seiten = await t.lw(() => {
    const ok = () => LW.zustand.doc.seiten.every((s, i) => LW.seite(s.id) === s && LW.seitenNr(s.id) === i) && LW.seite('gibt-es-nicht') === null && LW.seitenNr('gibt-es-nicht') === -1;
    const r = [ok()];
    LW.aendern('Seite dazu', d => { d.seiten.splice(1, 0, LW.neueSeite(d, 'text')); }); r.push(ok());
    LW.aendern('Seiten tauschen', d => { const x = d.seiten[1]; d.seiten[1] = d.seiten[2]; d.seiten[2] = x; }); r.push(ok());
    LW.aendern('Seite weg', d => { d.seiten.splice(2, 1); }); r.push(ok());
    LW.rueckgaengig(); r.push(ok()); LW.rueckgaengig(); r.push(ok()); LW.rueckgaengig(); r.push(ok());
    return r;
  });
  t.pruefe('LW.seite / LW.seitenNr stimmen nach Einfügen, Tauschen, Löschen und dreimal Rückgängig', seiten.every(Boolean), seiten);

  /* ---------- BUG-22/PERF-19: Hilfslinien einmal je Änderung zeichnen ---------- */
  const hl = await t.lw(async () => {
    let n = 0; const o = LW.hilfslinien.zeichne; LW.hilfslinien.zeichne = function () { n++; return o.apply(this, arguments); };
    LW.aendern('Probe', d => { Object.values(d.stories)[0].bloecke[0].html = 'Hilfslinien-Probe'; });
    await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    LW.hilfslinien.zeichne = o; return n;
  });
  t.pruefe('Hilfslinien: eine Dokumentänderung zeichnet sie genau einmal (vor P1 zweimal)', hl === 1, hl);

  /* ---------- PERF-07: ein gemeinsamer Beobachter auf #lw-seiten; die Zeichen an der Seite erscheinen weiter ---------- */
  t.pruefe('MutationObserver auf #lw-seiten: 72-uebergaenge, 73-animationen, 77-aufnahme teilen einen Beobachter', (await t.lw(() => LW.seitenBeobachter.hoerer)) === 3);
  await t.lw(() => LW.aendern('Übergang', d => { d.seiten[0].uebergang = { art: LW.uebergaenge && LW.uebergaenge.ARTEN ? LW.uebergaenge.ARTEN[0] : 'blende' }; }));
  await t.warte(() => document.querySelector('#lw-seiten .lw-seite .lw-ueb-marke'));
  await t.lw(() => LW.editor.zeichne());
  await t.warte(() => document.querySelector('#lw-seiten .lw-seite .lw-ueb-marke'));
  t.pruefe('Übergangszeichen erscheint nach Änderung und nach dem Neuzeichnen aller Seiten', true);

  /* ---------- PERF-11: Nummerierung «Neu beginnen» und Enter ---------- */
  const nrVor = await t.lw(() => {
    let id = null;
    LW.aendern('Nummerierung', d => {
      id = LW.nummerierungAnlegen(d, 'Probe', 'nummer');
      const bl = Object.values(d.stories)[0].bloecke;
      for (let i = 1; i <= 4; i++) { bl[i].typ = 'absatz'; LW.nummerierungAnwenden(d, bl[i], id); }
      LW.nummerierungNeuBeginnen(bl[3], true);
    });
    const bl = Object.values(LW.zustand.doc.stories)[0].bloecke;
    return { id, neu: bl[3].id, nr: Array.from(document.querySelectorAll('#lw-seiten p[data-def]')).map(p => p.getAttribute('data-nr')) };
  });
  t.pruefe('Nummerierung: vier Absätze, der dritte beginnt neu (1. 2. 1. 2.)', nrVor.nr.join(' ') === '1. 2. 1. 2.', nrVor);
  await t.lw((bid) => { const p = document.querySelector('#lw-seiten [data-block="' + bid + '"]'), r = document.createRange(); r.selectNodeContents(p); r.collapse(false); p.closest('.lw-rahmen').focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, nrVor.neu);
  await p.keyboard.press('Enter');
  await p.keyboard.type('abgespalten');
  await t.lw(() => LW.editor.syncAusDom());
  await t.warte(() => Object.values(LW.zustand.doc.stories)[0].bloecke.some(b => b.html === 'abgespalten'));
  const nrNach = await t.lw((bid) => {
    const bl = Object.values(LW.zustand.doc.stories)[0].bloecke, i = bl.findIndex(b => b.id === bid), n = bl[i + 1];
    return { alt: !!(bl[i].liste && bl[i].liste.neu), neuerText: n.html, neuerNeu: !!(n.liste && n.liste.neu), def: !!(n.liste && n.liste.def) };
  }, nrVor.neu);
  t.pruefe('Nummerierung: Enter in einem Absatz mit «Neu beginnen» – der abgespaltene Absatz beginnt nicht neu, der alte schon', nrNach.alt && !nrNach.neuerNeu && nrNach.def && nrNach.neuerText === 'abgespalten', nrNach);

  /* ---------- BUG-25/PERF-05: Pfad und Statusleiste bleiben stehen ---------- */
  const stehen = await t.lw(() => {
    const titel = document.getElementById('lw-pfad-titel'), knopf = document.querySelector('#lw-status-ansicht button');
    LW.aendern('Tippen', d => { Object.values(d.stories)[0].bloecke[0].html = 'Noch einmal geändert'; });
    LW.melde('auswahl');
    const bleibt = document.getElementById('lw-pfad-titel') === titel && document.querySelector('#lw-status-ansicht button') === knopf;
    LW.aendern('Umbenennen', d => { d.titel = 'P1-Neuer-Titel'; });
    const neu = document.getElementById('lw-pfad-titel');
    return { bleibt, neuGezeichnet: neu !== titel && neu.textContent.includes('P1-Neuer-Titel'), dokTitel: document.title };
  });
  t.pruefe('Pfad und Ansichtsknöpfe werden bei Inhaltsänderung und Auswahlwechsel nicht neu gebaut', stehen.bleibt, stehen);
  t.pruefe('Pfad: neuer Titel wird gezeichnet (auch im Fenstertitel)', stehen.neuGezeichnet && stehen.dokTitel.includes('P1-Neuer-Titel'), stehen);
}, 'P1 Performance (Zähler, Hörer, Fokus, Fluss, Korrektheit)');

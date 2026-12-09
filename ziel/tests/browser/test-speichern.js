/* test-speichern.js (T1, TEST-06): Speichern und Laden. Tippen, automatisch speichern, Seite neu laden, Dokument aus der Bibliothek öffnen.
   Dazu: voller Browser-Speicher meldet den Fehler und lässt den alten Stand heil (Messung t19, Querschnitt #18).
   Aufruf (in ziel/tests): node browser/test-speichern.js */
'use strict';
const H = require('../hilfen');
const text = () => { var s = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'absatz') s.push(LW.textAus ? LW.textAus(b.html) : b.html); }); return s.join('\n'); };
H.fuehreAus(async t => {
  const p = t.page;
  const id = await H.neuesDokumentUeberOberflaeche(t, 'Speichertest');
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.insertText('Bleibt nach dem Neuladen');
  await t.warte(() => LW.zustand.speicher === 'offen' || LW.zustand.speicher === 'speichert' || LW.zustand.speicher === 'gespeichert');
  await t.gespeichert();
  t.pruefe('Statuszustand «gespeichert» nach dem Tippen', true);
  t.pruefe('Im Browser-Speicher liegt das Dokument', await t.lw(id => Object.keys(localStorage).some(k => k.startsWith('lw1:') && k.indexOf(id) >= 0), id));

  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht === 'bibliothek');
  const inListe = await t.lw(async id => (await LW.ablage.liste()).some(e => e.id === id), id);
  t.pruefe('Nach dem Neuladen steht es in der Bibliothek', inListe);
  t.pruefe('Bibliothek zeigt den Titel', (await p.locator('body').innerText()).includes('Speichertest'));
  await t.lw(id => LW.oeffne(id), id);
  await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id, id);
  t.pruefe('Getippter Text ist wieder da', (await t.lw(text)).includes('Bleibt nach dem Neuladen'), await t.lw(text));

  // Voller Speicher: Fehler wird gemeldet, alter Stand bleibt
  t.erwarteKonsole(/Browser-Speicher ist voll/);
  const r = await t.lw(async id => {
    var n = 0, keys = [];
    for (var g = 1 << 20; g >= 1; g = Math.floor(g / 2)) { try { while (true) { var k = 'lw-test-fueller' + (n++); localStorage.setItem(k, 'y'.repeat(g)); keys.push(k); } } catch (e) { /* nächste Grösse */ } }
    LW.aendern('Viel Text', d => { var b = null; LW.dossier.jederBlockAlle(d, x => { if (!b && x.typ === 'absatz') b = x; }); b.html = 'NEUERTEXT '.repeat(4000); });
    var ergebnis; try { ergebnis = await LW.jetztSpeichern(true); } catch (e) { ergebnis = 'wurf'; }
    var zustand = LW.zustand.speicher;
    var alt = Object.keys(localStorage).filter(k => k.startsWith('lw1:') && k.indexOf(id) >= 0).some(k => (localStorage.getItem(k) || '').indexOf('Bleibt nach dem Neuladen') >= 0);
    var neuDrin = Object.keys(localStorage).filter(k => k.startsWith('lw1:') && k.indexOf(id) >= 0).some(k => (localStorage.getItem(k) || '').indexOf('NEUERTEXT') >= 0);
    keys.forEach(k => localStorage.removeItem(k));
    return { ergebnis: String(ergebnis), zustand, alt, neuDrin };
  }, id);
  t.pruefe('Speicher voll: Zustand «fehler»', r.zustand === 'fehler', r);
  t.pruefe('Speicher voll: alter Stand bleibt lesbar', r.alt, r);
  t.pruefe('Speicher voll: kein halber neuer Stand', !r.neuDrin, r);
  const meldung = await p.locator('body').innerText();
  t.pruefe('Speicher voll: Meldung mit «Erneut versuchen»', /Erneut versuchen/.test(meldung));
  // Danach geht Speichern wieder
  await t.lw(() => LW.jetztSpeichern(true));
  let wieder = true; try { await t.gespeichert(10000); } catch (e) { wieder = false; }
  t.pruefe('Nach dem Freigeben speichert es wieder', wieder, await t.lw(() => LW.zustand.speicher));
}, 'Speichern und Laden');

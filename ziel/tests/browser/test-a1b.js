/* test-a1b.js (Paket A1b, docs/SPEC-runde-2.md Abschnitt 3): Meldungen, Kontrastprüfung, Wörter, toter Code.
   Je Ja/Nein-Kriterium der SPEC eine Prüfung (Nummern wie in der SPEC, 1 bis 8):
     1  Meldung mit Knopf und dauer 1500 bleibt (20 s, Uhr vorgestellt); Klick ruft die Aktion auf und entfernt sie (SONST-Q32)
     2  Meldung ohne Knopf mit dauer 1500 geht weiter nach 1,5 bis 3 s
     3  F6 erreicht den Knopf in #lw-toasts; Esc schliesst die Meldung und gibt den Fokus zurück
     4  BUG-13: '@akzent' auf hellem Akzent meldet kontrast-text; abgeleitete Vorlage mit geerbten 7 pt meldet schrift-klein
     5  Funktionsverzeichnis ohne «noch gespielt»; Klasse lw-marke-stand--gespielt bleibt (SOLL-06, Teil)
     6  git grep «Menuband» ziel/src = 0; die genannten Reiter «Tabellenlayout» und «Objekt» gibt es (SOLL-08, Teil)
     7  abgelehnte Umstellungsprüfung mit new Error('ROHTEXT') zeigt «ROHTEXT» nicht (SOLL-08, Teil)
     8  git grep «imKern» ziel/src = 0; 97-schutz.js um etwa 70 Zeilen kürzer; der Schutz wirkt gleich (BUG-14, Teil)
   Die Uhr-Prüfungen (1, 2) laufen in einem eigenen Browser-Kontext mit page.clock, damit die übrigen Prüfungen echte Zeit haben.
   Charakterisierung (Stand main aad1c69): Was heute rot ist, steht als t.bekannt mit der Fund-Kennung.
   Aufruf (in ziel/tests): node browser/test-a1b.js */
'use strict';
const path = require('path'), fs = require('fs');
const { execFileSync } = require('child_process');
const H = require('../hilfen');
const REPO = path.resolve(H.ZIEL, '..');

function gitGrep(muster, ort) {
  try { return execFileSync('git', ['grep', '-n', '-e', muster, '--', ort], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean); }
  catch (e) { if (e.status === 1) return []; throw e; }
}
const ZEILEN_VORHER = 527;   // 97-schutz.js auf main aad1c69 (wc -l), vor dem Paket
const MELDUNG_DA = txt => Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.indexOf(txt) >= 0 && !x.classList.contains('lw-toast--geht'));

H.fuehreAus(async t => {
  const p = t.page;

  /* ---------- 1 und 2: Meldungen mit vorgestellter Uhr (eigener Kontext) ---------- */
  const ctx = await t.browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const q = await ctx.newPage();
    q.on('pageerror', e => t.jsFehler.push('Uhr-Kontext: ' + String(e.stack || e.message).slice(0, 600)));
    await q.clock.install();
    await q.goto(t.url, { waitUntil: 'load' });
    await q.waitForFunction(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, { timeout: 30000, polling: 50 });
    await q.evaluate(() => { window.__a1b = 0; LW.ui.toast('A1B-MIT-KNOPF', 'ok', { dauer: 1500, knoepfe: [{ text: 'A1B-Aktion', aktion: function () { window.__a1b++; } }] }); });
    await q.evaluate(() => { LW.ui.toast('A1B-OHNE-KNOPF', 'ok', { dauer: 1500 }); });
    t.pruefe('Ausgang: beide Meldungen erscheinen', await q.evaluate(MELDUNG_DA, 'A1B-MIT-KNOPF') && await q.evaluate(MELDUNG_DA, 'A1B-OHNE-KNOPF'));
    await q.clock.runFor(1000);
    t.pruefe('2: Meldung ohne Knopf (dauer 1500) ist nach 1,0 s noch da', await q.evaluate(MELDUNG_DA, 'A1B-OHNE-KNOPF'));
    await q.clock.runFor(2000);
    t.pruefe('2: Meldung ohne Knopf (dauer 1500) ist nach 3,0 s weg (nicht verlängert)', !(await q.evaluate(MELDUNG_DA, 'A1B-OHNE-KNOPF')));
    await q.clock.runFor(17000);
    const da20 = await q.evaluate(MELDUNG_DA, 'A1B-MIT-KNOPF');
    t.bekannt('SONST-Q32', '1: Meldung mit Knopf und dauer 1500 ist nach 20 s noch da (SONST-Q32)', da20);
    if (da20) {
      await q.locator('#lw-toasts button', { hasText: 'A1B-Aktion' }).click();
      const n = await q.evaluate(() => ({ auf: window.__a1b, da: Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.indexOf('A1B-MIT-KNOPF') >= 0) }));
      t.pruefe('1: Klick auf den Knopf ruft die Aktion genau einmal auf und entfernt die Meldung', n.auf === 1 && !n.da, n);
    }
    /* MAX_TOASTS bleibt 5: sieben Meldungen mit Knopf, höchstens fünf stehen */
    const zahl = await q.evaluate(() => { for (let i = 0; i < 7; i++) LW.ui.toast('A1B-VIELE-' + i, 'ok', { dauer: 1500, knoepfe: [{ text: 'K', aktion: function () {} }] }); return document.querySelectorAll('#lw-toasts .lw-toast:not(.lw-toast--geht)').length; });
    t.pruefe('1: Obergrenze von 5 Meldungen bleibt', zahl === 5, zahl);
  } finally { await ctx.close(); }

  /* ---------- 4: BUG-13 Kontrast und Schriftgrösse über aufgelöste Vorlagenwerte ---------- */
  const m = await t.lw(() => {
    function vorlage(id, mit) { const v = { id: id, name: id.toUpperCase(), art: 'absatz', schrift: 'Inter', groesse: 12, fett: false, kursiv: false, farbe: '#000000', zeilenhoehe: 1.2, davor: 0, danach: 6, ebene: 0 }; Object.keys(mit || {}).forEach(k => { if (mit[k] === undefined) delete v[k]; else v[k] = mit[k]; }); return v; }
    function doc(vorlagen, vid, farben) { return { art: 'dokument', titel: 'A1b', sprache: 'de-CH', farben: farben || {}, vorlagen: vorlagen, seiten: [{ id: 's1', rahmen: [{ id: 'r1', typ: 'text', rolle: 'haupt', bloecke: [{ id: 'b1', typ: 'absatz', vorlage: vid, html: 'Probetext' }] }] }] }; }
    const regeln = d => LW.barrierefrei.pruefe(d).map(x => x.regel);
    return {
      kHex: regeln(doc({ x: vorlage('x', { farbe: '#FFFF99' }) }, 'x')).includes('kontrast-text'),
      kHex3: regeln(doc({ x: vorlage('x', { farbe: '#FF9' }) }, 'x')).includes('kontrast-text'),
      kKlein: regeln(doc({ y: vorlage('y', { groesse: 7 }) }, 'y')).includes('schrift-klein'),
      kLeer: regeln(doc({ n: vorlage('n') }, 'n')).filter(r => r === 'kontrast-text' || r === 'schrift-klein').length,
      akzent: regeln(doc({ x: vorlage('x', { farbe: '@akzent' }) }, 'x', { akzent: '#FFFF99' })).includes('kontrast-text'),
      akzentDunkel: regeln(doc({ x: vorlage('x', { farbe: '@akzent' }) }, 'x', { akzent: '#222222' })).includes('kontrast-text'),
      geerbt: regeln(doc({ z: vorlage('z', { groesse: 7 }), y: vorlage('y', { groesse: undefined, basis: 'z' }) }, 'y')).includes('schrift-klein'),
      geerbtFarbe: regeln(doc({ z: vorlage('z', { farbe: '#FFFF99' }), y: vorlage('y', { farbe: undefined, basis: 'z' }) }, 'y')).includes('kontrast-text'),
      marker: regeln((() => { const d = doc({ x: vorlage('x', { farbe: '@akzent' }) }, 'x', { akzent: '#FFFF66' }); d.seiten[0].rahmen[0].bloecke[0].html = 'a <mark data-farbe="gelb">b</mark>'; return d; })()).includes('kontrast-marker')
    };
  });
  t.pruefe('4: Kontrollen (feste Farbe #FFFF99 und #FF9, feste 7 pt melden; unauffälliger Absatz meldet nichts)', m.kHex && m.kHex3 && m.kKlein && m.kLeer === 0, m);
  t.bekannt('BUG-13', '4: BUG-13 Vorlage mit farbe «@akzent» auf hellem Akzent meldet kontrast-text', m.akzent, m);
  t.pruefe('4: BUG-13 Gegenprobe: «@akzent» auf dunklem Akzent meldet keinen Kontrast', !m.akzentDunkel, m);
  t.bekannt('BUG-13', '4: BUG-13 abgeleitete Vorlage (basis, geerbte 7 pt) meldet schrift-klein', m.geerbt, m);
  t.bekannt('BUG-13', '4: BUG-13 abgeleitete Vorlage mit geerbter heller Farbe meldet kontrast-text', m.geerbtFarbe, m);
  t.bekannt('BUG-13', '4: BUG-13 Textmarker-Kontrast rechnet mit der aufgelösten Farbe («@akzent» gelb auf gelbem Marker)', m.marker, m);

  /* ---------- 5: Funktionsverzeichnis ---------- */
  await t.lw(() => { LW.zeigeAnsicht('funktionen'); });
  await t.warte(() => LW.zustand.ansicht === 'funktionen' && document.querySelectorAll('#ansicht-funktionen tbody tr').length > 0);
  const LESEN = () => { const s = document.getElementById('ansicht-funktionen'); return { text: s.innerText + '\n' + Array.prototype.map.call(s.querySelectorAll('option'), o => o.textContent).join(' | '), marken: s.querySelectorAll('.lw-marke-stand--gespielt').length }; };
  const alle = await t.lw(LESEN);
  await p.selectOption('#ansicht-funktionen select[aria-label="Stand"]', 'gespielt');
  const gesp = await t.lw(LESEN);
  t.bekannt('SOLL-06', '5: sichtbarer Text des Funktionsverzeichnisses (Filter «Alle» und «gespielt») ohne «noch gespielt»', !/noch gespielt/i.test(alle.text + gesp.text));
  t.pruefe('5: sichtbarer Text ohne «Menuband»', !/Menuband/.test(alle.text + gesp.text));
  t.pruefe('5: Klasse lw-marke-stand--gespielt bleibt (Zeilen mit Marke im Filter «gespielt», Quelltext)', gesp.marken > 0 && gitGrep('lw-marke-stand--gespielt', 'ziel/src').length > 0, gesp.marken);
  t.bekannt('SOLL-06', '5: «noch gespielt» kommt in 50-funktionen.js und 14-band.js nicht mehr vor', gitGrep('noch gespielt', 'ziel/src/js/50-funktionen.js').length + gitGrep('noch gespielt', 'ziel/src/js/14-band.js').length === 0);
  const bandMarke = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('#lw-band .lw-marke-stand'), x => x.textContent).filter(x => /gespielt/.test(x)).length);
  t.pruefe('5: versteckte Marke im Band ohne «gespielt» im Text', bandMarke === 0, bandMarke);
  await t.lw(() => { LW.zeigeAnsicht('bibliothek'); });

  /* ---------- 6: «Menuband» ---------- */
  const mb = gitGrep('Menuband', 'ziel/src');
  t.bekannt('SOLL-08', '6: git grep «Menuband» ziel/src liefert 0 Treffer', mb.length === 0, mb);
  t.pruefe('6: Reiter «Tabellenlayout» und «Objekt» gibt es (Text in 17-panel.js stimmt)', gitGrep("name: 'Tabellenlayout'", 'ziel/src/js').length > 0 && gitGrep("name: 'Objekt'", 'ziel/src/js').length > 0);

  /* ---------- 7: Trockenlauf ohne Rohtext ---------- */
  t.erwarteKonsole(/ROHTEXT/);
  await t.lw(() => { LW.__mp = LW.migrationPruefen; LW.migrationPruefen = function () { return Promise.reject(new Error('ROHTEXT')); }; LW.fuehreAus('ablage.migration-pruefen'); });
  await t.warte(() => !!document.querySelector('#lw-toasts .lw-toast--fehler'), null, 8000).catch(() => {});
  const roh = await t.lw(() => { LW.migrationPruefen = LW.__mp; const tx = Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast, .lw-dialog'), x => x.textContent); return { fehler: document.querySelectorAll('#lw-toasts .lw-toast--fehler').length, roh: tx.some(x => x.includes('ROHTEXT')), tx }; });
  t.bekannt('SOLL-08', '7: abgelehnte Umstellungsprüfung zeigt eine Fehlermeldung ohne «ROHTEXT»', roh.fehler > 0 && !roh.roh, roh);
  await t.lw(() => { Array.prototype.forEach.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.lwWeg ? x.lwWeg(true) : x.remove()); });

  /* ---------- 3: F6 erreicht die Meldung, Esc schliesst ---------- */
  await H.neuesDokumentUeberOberflaeche(t, 'A1b F6');
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.insertText('Text für F6.');
  await t.lw(() => { LW.ui.toast('A1B-F6', 'ok', { knoepfe: [{ text: 'A1B-Knopf', aktion: function () {} }] }); });
  const IM_TOAST = () => { const a = document.activeElement, l = document.getElementById('lw-toasts'); return !!(a && l && l.contains(a)); };
  let erreicht = 0;
  for (let i = 1; i <= 12 && !erreicht; i++) { await p.keyboard.press('F6'); if (await t.lw(IM_TOAST)) erreicht = i; }
  t.bekannt('SONST-Q32', '3: wiederholtes F6 erreicht den Knopf in #lw-toasts', erreicht > 0, erreicht);
  t.bekannt('SONST-Q32', '3: F6 nennt #lw-toasts als Bereich', await t.lw(() => LW.bereichssprung.bereiche().includes('lw-toasts')));
  if (erreicht) {
    await t.lw(() => { window.__vor = null; });
    await p.keyboard.press('Escape');
    const nach = await t.lw(() => { const a = document.activeElement, l = document.getElementById('lw-toasts'); return { weg: !Array.prototype.some.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent.includes('A1B-F6') && !x.classList.contains('lw-toast--geht')), ausserhalb: !!a && a !== document.body && !(l && l.contains(a)), name: a ? a.tagName + '#' + a.id : '-' }; });
    t.pruefe('3: Esc schliesst die Meldung', nach.weg, nach);
    t.pruefe('3: Fokus geht danach zurück (nicht body, nicht in den Meldungen)', nach.ausserhalb, nach);
  }
  /* F6 ohne Meldung: Bereich wird übersprungen, der Ring bleibt bei den übrigen Bereichen */
  const ohne = [];
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  for (let i = 0; i < 8; i++) { await p.keyboard.press('F6'); ohne.push(await t.lw(IM_TOAST)); }
  t.pruefe('3: ohne Meldung springt F6 nie in #lw-toasts', ohne.every(x => !x), ohne);

  /* ---------- 8: toter Block in 97-schutz.js, Schutz wirkt gleich ---------- */
  const ik = gitGrep('imKern', 'ziel/src');
  t.bekannt('BUG-14', '8: git grep «imKern» ziel/src liefert 0 Treffer', ik.length === 0, ik);
  const zeilen = fs.readFileSync(path.join(H.ZIEL, 'src', 'js', '97-schutz.js'), 'utf8').split('\n').length - 1;
  t.bekannt('BUG-14', '8: 97-schutz.js ist um etwa 70 Zeilen kürzer (50 bis 90)', ZEILEN_VORHER - zeilen >= 50 && ZEILEN_VORHER - zeilen <= 90, zeilen);
  await t.lw(() => LW.aendern('Inhalt', d => { d.titel = 'A1b Schutz'; }));
  t.pruefe('8: Schutz «alles» lässt sich setzen', await t.lw(() => LW.schutz.setzen('alles')) === true);
  await t.warte(() => LW.schutz.stand() && !document.querySelector('#lw-seiten [contenteditable="true"]'), null, 8000).catch(() => {});
  const v = await t.lw(() => {
    const r1 = LW.aendern('Probe', d => { d.titel += '!'; }, { seiten: [] });
    LW.rueckgaengig();
    const tx = Array.prototype.map.call(document.querySelectorAll('#lw-toasts .lw-toast'), x => x.textContent);
    return { aendern: r1, schreibbar: document.querySelectorAll('#lw-seiten [contenteditable="true"]').length, satz: tx.some(x => x.includes('Das Dokument ist geschützt. Rückgängig geht erst wieder, wenn du den Schutz aufhebst.')), titel: LW.zustand.doc.titel, schutz: !!LW.zustand.doc.schutz };
  });
  t.pruefe('8: geschützt: LW.aendern abgelehnt, keine beschreibbaren Rahmen', v.aendern === false && v.schreibbar === 0, v);
  t.pruefe('8: geschützt: Rückgängig zeigt den Satz und lässt den Schutz stehen', v.satz && v.schutz && v.titel === 'A1b Schutz', v);
  const bef = await t.lw(() => ({ fett: LW.befehlAktiv('text.fett'), zeigen: LW.befehlAktiv('schutz.zeigen') }));
  t.pruefe('8: geschützt: Bearbeitungsbefehle gesperrt (mit Grund), «Schutz» bleibt erreichbar', bef.fett !== true && bef.zeigen === true, bef);
}, 'A1b Meldungen, Kontrastprüfung, Wörter, toter Code');

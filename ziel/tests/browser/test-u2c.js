/* test-u2c.js (Runde 2, Paket U2c): Zeichenvorlagen im Reiter «Formatvorlagen», Überlauf im Dialog «Neues Dokument»,
   Klassen-Kollision der Formatvorlagen-Liste, Mindestschrift 12 px und Klickflächen 24 x 24 px, Leisten wachsen nicht.
   Funde: SOLL-07, UX-06, UX-07 (Teil 1), SOLL-04, SOLL-05 (docs/SPEC-runde-2.md, Paket U2c).
   Elemente, die im Test nicht sichtbar sind (Lineal, Zuschnitt-Griffe, Fluss-Plus, Marken auf der Seite …), werden als Muster mit denselben
   Klassen eingefügt: gemessen wird dann die CSS-Regel, nicht die Lage im Programm.
   Ein Schalter je Ja/Nein-Kriterium der SPEC (9 Kriterien), dazu Zusatzprüfungen (eigene Zeichenvorlage, Darstellung, Reihenfolge).
   Aufruf (in ziel/tests): node browser/test-u2c.js */
'use strict';
const H = require('../hilfen'), path = require('path');
const { execFileSync } = require('child_process');

/* Höhe von #lw-kopf, #lw-band, #lw-status vor dem Paket (gemessen auf main aad1c69, 1440 x 900, Dokument offen, Reiter «Start»). */
const BASIS_LEISTEN = [46, 124, 28];

const SPANS = () => [...document.querySelectorAll('.lw-seite span[data-zv]')].map(e => e.getAttribute('data-zv') + ':' + e.textContent);
const RUECK = () => LW.verlaufStand().rueck;
const MODELL = () => { const d = JSON.parse(JSON.stringify(LW.zustand.doc)); delete d.geaendert; return JSON.stringify(d); };
function MARKIERE(a) {
  const p = document.querySelector('.lw-seite p[data-block]');
  const r0 = p.closest('[contenteditable]'); if (r0) r0.focus();
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n = w.nextNode();
  const r = document.createRange(); r.setStart(n, a.von); r.setEnd(n, a.bis);
  getSelection().removeAllRanges(); getSelection().addRange(r);
  return true;
}
/* Einträge im Abschnitt «Zeichenvorlagen» (h3 im Reiter), Namen der ersten Spanne */
const ZV_EINTRAEGE = () => {
  const h = [...document.querySelectorAll('#lw-panel-inhalt h3')].find(e => e.textContent.trim() === 'Zeichenvorlagen');
  if (!h) return null;
  return [...h.parentElement.querySelectorAll('button[data-zv-eintrag]')].map(b => b.textContent.trim());
};
async function klickeZv(t, name) {
  for (let v = 0; v < 6; v++) {
    try { await t.page.click('#lw-panel-inhalt button[data-zv-eintrag="' + name + '"]', { timeout: 1500 }); return true; } catch (e) { /* Panel neu gezeichnet: noch einmal */ }
  }
  return false;
}

/* Klickfläche mit elementFromPoint abtasten (zählt ::before/::after mit), echte Elemente zuerst, sonst Muster. */
function MESSE(a) {
  const aus = [], weg = [];
  const sichtbar = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; };
  a.liste.forEach((m, i) => {
    let e = [...document.querySelectorAll(m.sel)].filter(sichtbar)[0], art = 'echt';
    if (!e) {
      art = 'Muster';
      e = document.createElement(m.tag); if (m.id) e.id = m.id; if (m.klasse) e.className = m.klasse; if (m.text) e.textContent = m.text;
      Object.keys(m.attr || {}).forEach(k => e.setAttribute(k, m.attr[k]));
      if (m.ort === 'seite') { document.querySelector('.lw-seite').appendChild(e); weg.push(e); }
      else if (m.ort === 'body') { document.body.appendChild(e); weg.push(e); }
      else {
        const w = document.createElement('div');
        w.style.cssText = 'position:fixed;left:' + (20 + (i % 8) * 170) + 'px;top:' + (300 + Math.floor(i / 8) * 150) + 'px;width:160px;height:100px;z-index:2147483000;padding:40px;box-sizing:border-box';
        w.appendChild(e); document.body.appendChild(w); weg.push(w);
      }
    }
    if (a.modus === 'schrift') { aus.push({ name: m.sel, art, px: parseFloat(getComputedStyle(e).fontSize) }); return; }
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const trifft = (x, y) => { const z = document.elementFromPoint(x, y); return !!z && (z === e || e.contains(z)); };
    if (!trifft(cx, cy)) { aus.push({ name: m.sel, art, b: 0, h: 0, verdeckt: true }); return; }
    const lauf = (dx, dy) => { let n = 0; while (n < 120 && trifft(cx + dx * 0.5 * (n + 1), cy + dy * 0.5 * (n + 1))) n++; return n * 0.5; };
    aus.push({ name: m.sel, art, b: lauf(-1, 0) + lauf(1, 0) + 0.5, h: lauf(0, -1) + lauf(0, 1) + 0.5 });
  });
  weg.forEach(e => e.remove());
  return aus;
}
const FLAECHEN = [
  { sel: '.lw-bo-teil-pfeil', tag: 'button', klasse: 'lw-bo-teil-pfeil lw-w', text: '▾' },
  { sel: '.lw-bo-groesse-pfeil', tag: 'button', klasse: 'lw-bo-groesse-pfeil', text: '▾' },
  { sel: '.lw-bo-zahl-btn', tag: 'button', klasse: 'lw-bo-zahl-btn', text: '▲' },
  { sel: '.lw-sz-pfeil', tag: 'button', klasse: 'lw-sz-pfeil lw-w', text: '▾' },
  { sel: '.lw-st-regler', tag: 'input', klasse: 'lw-st-regler', attr: { type: 'range' } },
  { sel: '.lw-bereiche-teiler', tag: 'div', klasse: 'lw-bereiche-teiler', attr: { role: 'separator' } },
  { sel: '.lw-fluss-plus', tag: 'button', klasse: 'lw-fluss-plus', text: '+' },
  { sel: '.lw-lpd-griff', tag: 'div', klasse: 'lw-lpd-griff', text: '⠿', attr: { role: 'button' } },
  { sel: '.lw-lineal-einzug', tag: 'button', klasse: 'lw-lineal-einzug lw-lineal-einzug--erste' },
  { sel: '.lw-zs-griff', tag: 'button', klasse: 'lw-zs-griff', attr: { 'data-griff': 'nw' } }
];
const SCHRIFTEN = [
  { sel: '.lw-bo-zahl-btn', tag: 'button', klasse: 'lw-bo-zahl-btn', text: '▲' },
  { sel: '#lw-lineal-v', tag: 'div', id: 'lw-lineal-v', text: '10', ort: 'body' },
  { sel: '.lw-ueb-marke', tag: 'div', klasse: 'lw-ueb-marke lw-beigabe', text: 'Üb', ort: 'seite' },
  { sel: '.lw-ani-marke', tag: 'div', klasse: 'lw-ani-marke lw-beigabe', text: 'An', ort: 'seite' },
  { sel: '.lw-aufnahme-marke', tag: 'div', klasse: 'lw-aufnahme-marke lw-beigabe', text: 'Au', ort: 'seite' }
];

H.fuehreAus(async t => {
  // Dialog «Neues Dokument» (UX-06)
  await t.lw(() => LW.fuehreAus('dokument.neu'));
  await t.warte(() => document.querySelector('[data-knopf="vorlage-vorschau"]'));
  const kn = await t.lw(() => { const k = document.querySelector('[data-knopf="vorlage-vorschau"]'), s = document.getElementById('lw-neu-vorlage');
    return { cw: k.clientWidth, sw: k.scrollWidth, dialog: Math.round(k.closest('.lw-dialog').getBoundingClientRect().width), sel: s ? Math.round(s.getBoundingClientRect().width) : null }; });
  t.pruefe('UX-06: Neues Dokument (Breite 520): «Mit Vorschau wählen …» ohne Überlauf (scrollWidth <= clientWidth)', kn.sw <= kn.cw && kn.dialog === 520, kn);
  t.pruefe('Neues Dokument: das Auswahlfeld «Vorlage» bleibt mindestens 120 px breit', kn.sel >= 120, kn);
  await t.page.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('[role=dialog]'));

  // Dokument mit «Hallo Welt»
  await t.lw(() => LW.neu('U2c', 'dokument'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && document.querySelector('.lw-seite p[data-block]'));
  await t.lw(() => LW.aendern('Text setzen', d => { const r = d.seiten[0].rahmen.filter(x => x.story)[0]; d.stories[r.story].bloecke[0].html = 'Hallo Welt'; }));
  await t.warte(() => { const p = document.querySelector('.lw-seite p[data-block]'); return p && p.textContent === 'Hallo Welt'; });

  // Leisten (Ziel 6): vor allem anderen messen, Reiter «Start» ist offen
  await t.warte(() => document.fonts.status === 'loaded' && document.getElementById('lw-band').getBoundingClientRect().height > 0);
  const leisten = await t.lw(() => ['lw-kopf', 'lw-band', 'lw-status'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().height * 10) / 10));
  t.pruefe('Leisten wachsen nicht: #lw-kopf, #lw-band, #lw-status höchstens ±2 px gegenüber vorher ' + BASIS_LEISTEN.join('/'), leisten.every((h, i) => Math.abs(h - BASIS_LEISTEN[i]) <= 2), leisten);

  // Reiter «Formatvorlagen»
  await t.lw(() => LW.fuehreAus('formatvorlagen.bereich'));
  await t.warte(() => { const h = document.querySelector('#lw-panel-inhalt h2'); return h && h.textContent.trim() === 'Formatvorlagen'; });

  // UX-07 Teil 1: Liste im Reiter ohne Höhenbegrenzung
  const liste = await t.lw(() => { const e = document.querySelector('#lw-panel-inhalt [data-vorlage]'), l = e.parentElement, c = getComputedStyle(l); return { klasse: l.className, maxH: c.maxHeight, ovY: c.overflowY }; });
  t.pruefe('UX-07: Formatvorlagen-Liste im Reiter: max-height none, overflow-y nicht auto', liste.maxH === 'none' && liste.ovY !== 'auto', liste);

  // SOLL-07: Abschnitt «Zeichenvorlagen»
  const eintraege = await t.lw(ZV_EINTRAEGE);
  const da = !!eintraege && ['Betont', 'Hervorgehoben', 'Keine'].every(n => eintraege.some(x => x.indexOf(n) === 0));
  t.pruefe('SOLL-07: Reiter «Formatvorlagen»: Abschnitt «Zeichenvorlagen» mit «Betont», «Hervorgehoben», «Keine»', da, eintraege);
  if (da) {
    const stil = await t.lw(() => { const s = n => { const b = document.querySelector('#lw-panel-inhalt button[data-zv-eintrag="' + n + '"] .lw-fv-probe'); const c = getComputedStyle(b); return c.fontWeight + '/' + c.fontStyle; }; return { betont: s('z-betont'), hervor: s('z-hervorgehoben') }; });
    t.pruefe('Zeichenvorlagen in eigener Darstellung: «Betont» fett, «Hervorgehoben» kursiv', stil.betont === '700/normal' && /italic/.test(stil.hervor), stil);
    const reihenfolge = await t.lw(() => { const h = [...document.querySelectorAll('#lw-panel-inhalt h3')].map(e => e.textContent.trim()); return h; });
    t.pruefe('Abschnitt «Zeichenvorlagen» steht unter der Absatzliste und vor «Listen»', reihenfolge.indexOf('Zeichenvorlagen') >= 0 && reihenfolge.indexOf('Zeichenvorlagen') < reihenfolge.indexOf('Listen'), reihenfolge);

    // ohne Markierung: Hinweis, nichts verändert
    await t.lw(MARKIERE, { von: 3, bis: 3 });
    const m0 = await t.lw(MODELL), n0 = await t.lw(RUECK), toasts0 = await t.lw(() => document.querySelectorAll('#lw-toasts .lw-toast').length);
    t.pruefe('Klick auf «Betont» ohne Markierung ausgelöst', await klickeZv(t, 'z-betont'));
    await t.warte(n => document.querySelectorAll('#lw-toasts .lw-toast').length > n, toasts0, 5000);
    const hinweis = await t.lw(() => [...document.querySelectorAll('#lw-toasts .lw-toast')].map(x => x.textContent.trim()).join(' / '));
    t.pruefe('Ohne Markierung: Modell und Rückgängig unverändert, kein span[data-zv], Hinweis «Markiere zuerst Text.»',
      (await t.lw(MODELL)) === m0 && (await t.lw(RUECK)) === n0 && (await t.lw(SPANS)).length === 0 && /Markiere zuerst Text/.test(hinweis), hinweis);

    // Wort markieren, «Betont», dann «Keine»
    const vor = await t.lw(RUECK);
    await t.lw(MARKIERE, { von: 0, bis: 5 });
    t.pruefe('Klick auf «Betont» mit Markierung ausgelöst', await klickeZv(t, 'z-betont'));
    await t.warte(() => document.querySelector('.lw-seite span[data-zv]'), null, 5000);
    const s1 = await t.lw(SPANS), n1 = await t.lw(RUECK);
    t.pruefe('«Betont»: <span data-zv="z-betont">Hallo</span>, genau 1 Rückgängig-Schritt', s1.length === 1 && s1[0] === 'z-betont:Hallo' && n1 === vor + 1, { s1, vor, n1 });
    t.pruefe('Der Editor zeigt «Hallo» fett (Zeichenvorlage wirkt)', await t.lw(() => getComputedStyle(document.querySelector('.lw-seite span[data-zv]')).fontWeight === '700'));
    await t.lw(MARKIERE, { von: 0, bis: 5 });
    t.pruefe('Klick auf «Keine» ausgelöst', await klickeZv(t, 'keine'));
    await t.warte(() => !document.querySelector('.lw-seite span[data-zv]'), null, 5000);
    const s2 = await t.lw(SPANS), n2 = await t.lw(RUECK);
    t.pruefe('«Keine»: kein span[data-zv] mehr, genau 1 Rückgängig-Schritt, Text unverändert', s2.length === 0 && n2 === n1 + 1 && (await t.lw(() => document.querySelector('.lw-seite p[data-block]').textContent)) === 'Hallo Welt', { s2, n1, n2 });
    // eigene Zeichenvorlage erscheint ebenfalls
    await t.lw(() => LW.aendern('Eigene Zeichenvorlage', d => { d.vorlagen['z-test'] = { id: 'z-test', name: 'Fachwort', art: 'zeichen', farbe: '#1f6f43' }; }));
    await t.warte(() => !!document.querySelector('#lw-panel-inhalt button[data-zv-eintrag="z-test"]'), null, 5000).catch(() => {});
    t.pruefe('Eigene Zeichenvorlage «Fachwort» steht in der Liste', await t.lw(() => !!document.querySelector('#lw-panel-inhalt button[data-zv-eintrag="z-test"]')));
  }

  // Dialog «Sichern und Fassungen»: die Liste dort bleibt bei 240 px
  await t.lw(() => LW.fuehreAus('fassungen.zeigen'));
  await t.warte(() => document.querySelector('.lw-dialog--fassungen .lw-fv-liste'));
  const dlg = await t.lw(() => getComputedStyle(document.querySelector('.lw-dialog--fassungen .lw-fv-liste')).maxHeight);
  t.pruefe('Dialog «Sichern und Fassungen»: .lw-fv-liste weiter max-height 240px', dlg === '240px', dlg);
  await t.page.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('[role=dialog]'));

  // SOLL-04: Schrift
  const sch = await t.lw(MESSE, { liste: SCHRIFTEN, modus: 'schrift' });
  t.pruefe('SOLL-04: Schrift >= 12 px an .lw-bo-zahl-btn, #lw-lineal-v, .lw-ueb-marke, .lw-ani-marke, .lw-aufnahme-marke', sch.every(x => x.px >= 12), sch);
  const css = path.join(H.ZIEL, 'src', 'css');
  let grep = '';
  try { grep = execFileSync('git', ['grep', '-n', 'font-size:\\(8\\|9\\|10\\|11\\)px', '--', '.'], { cwd: css, encoding: 'utf8' }); } catch (e) { grep = ''; }
  const fs = require('fs');
  const kurz = ['96-bewegung.css', '99-aufnahme.css'].map(f => fs.readFileSync(path.join(css, f), 'utf8').split('\n').map((z, i) => f + ':' + (i + 1) + ':' + z)).flat()
    .filter(z => /(ueb|ani|aufnahme)-marke/.test(z) && /font:[^;}]*\b(8|9|10|11)px/.test(z));
  const stellen = grep.split('\n').filter(z => /lw-bo-zahl-btn|#lw-lineal-v/.test(z)).concat(kurz);
  t.pruefe('SOLL-04: git grep «font-size:(8|9|10|11)px» (und Kurzschrift «font:») trifft keine der Stellen aus Schritt 4', stellen.length === 0, stellen.map(z => z.slice(0, 60)));

  // SOLL-05: Klickflächen
  const fl = await t.lw(MESSE, { liste: FLAECHEN, modus: 'flaeche' });
  const zuKlein = fl.filter(x => x.verdeckt || x.b < 24 || x.h < 24);
  t.pruefe('SOLL-05: Klickfläche >= 24 x 24 px an den 10 Elementen aus Schritt 5', zuKlein.length === 0, fl.map(x => x.name + ' ' + x.b + 'x' + x.h + ' (' + x.art + ')'));

  // Lineal: Die drei Einzugsmarken stehen übereinander; jede sichtbare Marke bleibt trotz der unsichtbaren 24-px-Flächen der Nachbarn selbst greifbar
  await t.lw(() => LW.fuehreAus('lineal.zeigen', true));
  await t.lw(MARKIERE, { von: 1, bis: 1 });
  await t.warte(() => document.querySelectorAll('.lw-lineal-einzug').length >= 3, null, 10000);
  const marken = await t.lw(() => [...document.querySelectorAll('.lw-lineal-einzug')].map(e => {
    const r = e.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, 8) / 2);
    return { art: e.getAttribute('data-lineal'), selbst: z === e };
  }));
  t.pruefe('Lineal: jede Einzugsmarke ist an ihrer sichtbaren Stelle selbst greifbar (nicht von der Fläche der Nachbarmarke verdeckt)', marken.length >= 3 && marken.every(m => m.selbst), marken);
}, 'U2c Zeichenvorlagen, Überlauf, Kollisionen, Mindestgrössen');

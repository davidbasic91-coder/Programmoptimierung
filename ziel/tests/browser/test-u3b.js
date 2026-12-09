/* test-u3b.js (Paket U3b, UX-04, SOLL-03, SOLL-04 Teil): Begriffe und rechte Leiste (docs/SPEC-runde-2.md, Paket U3b).
   Je Ja/Nein-Kriterium der SPEC eine Prüfung:
   K1  #lw-panel hat aria-label «Rechte Leiste»; jeder sichtbare Reiter hat einen nicht leeren zugänglichen Namen
   K2  berechnete Breite von #lw-panel beim Start 190 px (auch im Editor); 7 Reiter
   K3  #lw-panel-inhalt .lw-segment > button: font-size >= 12px; jedes Segment scrollWidth <= clientWidth (Absatz gewählt, Reiter «Eigenschaften»)
   K4  Kasten: Rechtsklick zeigt «Kasten bearbeiten …», «Kasten kopieren», «Kasten ausschneiden», «Kopierten Kasten einfügen», «Kasten löschen»;
       Meldungen beim Kopieren, Einfügen, Ausschneiden, Löschen, Befehlstitel und Dialog ohne «Baustein». Rechtsklick öffnet das Menü, nicht das direkte Schreiben (U2b).
   K5  Band-Kürzel «Textkürzel» statt «Textbaustein» (Dokument und Präsentation, Entscheid Issue #19); Befehl autotext.einfuegen und Taste TB bleiben;
       Band-Daten (LW.BAND_TEILE, 14-band.js) ohne «Textbaustein»
   K6  Befehls-IDs aus 59-kasten.js und 57-bausteine.js weiter registriert
   K7  Ein Baustein (Sammlung «bausteine») lässt sich über die Oberfläche sichern und einfügen
   Dazu (Wortregel, ohne eigenes SPEC-Kriterium): Blocktyp «kasten» heisst «Kasten»; Textkürzel-Verwaltung (82-autotext.js) ohne «Baustein».
   Aufruf (in ziel/tests): node browser/test-u3b.js */
'use strict';
const H = require('../hilfen');

const BAUSTEIN = /baustein/i;
const dialoge = t => t.lw(() => [...document.querySelectorAll('[role=dialog]')].filter(d => d.getBoundingClientRect().width > 0).length);
async function schliesseDialoge(t) {
  for (let i = 0; i < 3 && (await dialoge(t)); i++) {
    await t.page.keyboard.press('Escape');
    await t.warte(() => ![...document.querySelectorAll('[role=dialog]')].some(d => d.getBoundingClientRect().width > 0), null, 3000).catch(() => {});
  }
}
/* Meldungen (Toasts) mitschreiben */
function TOASTS() {
  window.__toasts = [];
  new MutationObserver(ms => ms.forEach(m => Array.prototype.forEach.call(m.addedNodes, n => {
    if (n.nodeType !== 1) return;
    const l = n.matches('.lw-toast-text') ? [n] : Array.prototype.slice.call(n.querySelectorAll('.lw-toast-text'));
    l.forEach(x => window.__toasts.push(x.textContent.trim()));
  }))).observe(document.body, { childList: true, subtree: true });
}
const MENUE = () => Array.prototype.map.call(document.querySelectorAll('.lw-menu .lw-menu-eintrag'), e => {
  const s = e.querySelector('span');
  return { text: (s ? s.textContent : e.textContent).trim(), grund: e.getAttribute('title') || '' };
});
async function kastenMenue(t) {
  const p = t.page;
  await p.keyboard.press('Escape').catch(() => {});
  await p.click('#lw-seiten .lw-kasten .lw-kasten-kopf');
  await t.warte(() => LW.editor.festGewaehlt(), null, 8000);
  await p.click('#lw-seiten .lw-kasten .lw-kasten-kopf', { button: 'right' });
  await t.warte(() => document.querySelectorAll('.lw-menu .lw-menu-eintrag').length > 0, null, 8000);
  return t.lw(MENUE);
}
/* Menüeintrag (Muster, «Kasten» oder «Baustein») anklicken; gibt die neuen Meldungen zurück */
async function kastenAktion(t, muster) {
  const vor = await t.lw(() => window.__toasts.length);
  const ok = await t.lw(re => {
    const r = new RegExp(re);
    const e = Array.prototype.filter.call(document.querySelectorAll('.lw-menu .lw-menu-eintrag'), x => { const s = x.querySelector('span'); return r.test((s ? s.textContent : x.textContent).trim()); })[0];
    if (!e) return false; e.click(); return true;
  }, muster);
  if (!ok) return '(kein Menüeintrag ' + muster + ')';
  await t.warte(n => window.__toasts.length > n, vor, 8000).catch(() => {});
  return t.lw(n => window.__toasts.slice(n).join(' / '), vor);
}
const SEGMENTE = () => Array.prototype.map.call(document.querySelectorAll('#lw-panel-inhalt .lw-segment'), g => ({
  name: g.getAttribute('aria-label') || '?', sw: g.scrollWidth, cw: g.clientWidth,
  px: Array.prototype.map.call(g.querySelectorAll(':scope > button'), b => parseFloat(getComputedStyle(b).fontSize))
}));
const BANDKNOPF = () => {
  const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]');
  return b ? { text: b.textContent.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label') || '', tipp: b.getAttribute('data-tipp') || '', taste: b.getAttribute('data-taste') || '' } : null;
};

H.fuehreAus(async t => {
  const p = t.page;

  /* ================= K2 beim Start (Bibliothek) ================= */
  const start = await t.lw(() => { const e = document.getElementById('lw-panel'); return { breite: getComputedStyle(e).width, reiter: document.querySelectorAll('#lw-panel-reiter > button[role="tab"]').length }; });
  t.pruefe('K2 Start: berechnete Breite von #lw-panel 190px, 7 Reiter', start.breite === '190px' && start.reiter === 7, start);

  /* ================= K6 Befehls-IDs ================= */
  const fehlt = await t.lw(() => ['kasten.einfuegen', 'kasten.bearbeiten', 'kasten.kopieren', 'kasten.ausschneiden', 'kasten.einfuegen-kopie', 'bausteine.zeigen', 'baustein.speichern', 'autotext.einfuegen', 'autotext.zeigen']
    .filter(i => !(LW.befehle[i] && typeof LW.befehle[i].ausfuehren === 'function')));
  t.pruefe('K6 Befehls-IDs kasten.*, bausteine.zeigen, baustein.speichern, autotext.* registriert', fehlt.length === 0, fehlt);

  /* ================= Editor öffnen ================= */
  await H.neuesDokumentUeberOberflaeche(t, 'U3b Begriffe');
  await t.lw(TOASTS);
  await t.warte(() => document.getElementById('lw-panel').getBoundingClientRect().width > 0, null, 10000);

  /* ================= K1 ================= */
  const k1 = await t.lw(() => {
    const e = document.getElementById('lw-panel');
    const r = [...document.querySelectorAll('#lw-panel-reiter > button[role="tab"]')].filter(x => x.getBoundingClientRect().width > 0)
      .map(x => (x.getAttribute('aria-label') || x.textContent || '').replace(/\s+/g, ' ').trim());
    return { label: e.getAttribute('aria-label'), reiter: r };
  });
  t.bekannt('SOLL-03', 'K1 #lw-panel hat aria-label «Rechte Leiste»', k1.label === 'Rechte Leiste', k1.label);
  t.pruefe('K1 jeder sichtbare Reiter hat einen zugänglichen Namen', k1.reiter.length > 0 && k1.reiter.every(Boolean), k1.reiter);

  /* ================= K2 im Editor ================= */
  const ed = await t.lw(() => { const e = document.getElementById('lw-panel'); return { breite: getComputedStyle(e).width, gemessen: Math.round(e.getBoundingClientRect().width), reiter: document.querySelectorAll('#lw-panel-reiter > button[role="tab"]').length }; });
  t.pruefe('K2 Editor: Breite 190 px (berechnet und gemessen), 7 Reiter', ed.breite === '190px' && ed.gemessen === 190 && ed.reiter === 7, ed);

  /* ================= K3 Segmente im Reiter «Eigenschaften» ================= */
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.insertText('Hallo Welt');
  await p.click('#lw-panel-reiter-eigenschaften');
  await t.warte(() => document.querySelectorAll('#lw-panel-inhalt .lw-segment > button').length > 0, null, 10000);
  const seg = await t.lw(SEGMENTE);
  const alle = [].concat.apply([], seg.map(g => g.px));
  t.bekannt('SOLL-04', 'K3 Segment-Knöpfe in der Leiste font-size >= 12px', alle.length > 0 && alle.every(x => x >= 12), seg);
  t.bekannt('SOLL-04', 'K3 kein Segment läuft über (scrollWidth <= clientWidth)', seg.length > 0 && seg.every(g => g.sw <= g.cw), seg);

  /* ================= K5 Band-Kürzel (Dokument) ================= */
  await p.click('#lw-bo-reiter-einfuegen');
  await t.warte(() => { const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]'); return !!b && b.getBoundingClientRect().width > 0; }, null, 10000);
  let bk = await t.lw(BANDKNOPF);
  t.bekannt('UX-04', 'K5 Dokument-Band: Knopf «Textkürzel», ohne «Textbaustein» in Text, aria-label, Tipp', bk.text === 'Textkürzel' && ![bk.text, bk.aria, bk.tipp].some(x => /textbaustein/i.test(x)), bk);
  t.pruefe('K5 Dokument-Band: Taste TB bleibt', bk.taste === 'TB', bk);
  const teile = await t.lw(() => { const l = []; (LW.BAND_TEILE || []).forEach(r => (r.teile || []).forEach(x => { if (x && typeof x.b === 'string' && /^autotext\./.test(x.b)) l.push([x.kurz, x.name, x.tipp].filter(v => typeof v === 'string').join(' | ')); })); return l; });
  t.bekannt('UX-04', 'K5 Band-Daten der autotext-Befehle (14-band.js) ohne «Textbaustein»', teile.length === 2 && !teile.some(x => /textbaustein/i.test(x)), teile);
  t.bekannt('UX-04', 'K5 Band-Daten: «Textkürzel einfügen», «Textkürzel verwalten»', teile.join(' / ') === 'Textkürzel einfügen / Textkürzel verwalten', teile);

  /* ================= K4 Kasten ================= */
  await t.lw(() => LW.fuehreAus('kasten.einfuegen', 'merken'));
  await t.warte(() => !!document.querySelector('#lw-seiten .lw-kasten .lw-kasten-kopf'), null, 10000);
  let menue = await kastenMenue(t);
  const texte = menue.map(e => e.text);
  const SOLL = ['Kasten bearbeiten …', 'Kasten kopieren', 'Kasten ausschneiden', 'Kopierten Kasten einfügen', 'Kasten löschen'];
  t.bekannt('UX-04', 'K4 Rechtsklick zeigt die fünf Einträge mit «Kasten»', SOLL.every(s => texte.indexOf(s) >= 0) && !texte.some(x => BAUSTEIN.test(x)), texte);
  const offen = await t.lw(() => !!document.querySelector('#lw-seiten .lw-kasten [contenteditable="true"]'));
  t.pruefe('K4 Rechtsklick öffnet das Menü, nicht das direkte Schreiben (U2b)', !offen);
  const grund = (menue.filter(e => /^Kopierten/.test(e.text))[0] || {}).grund || '';
  t.bekannt('UX-04', 'K4 Grund am gesperrten Eintrag «Kopierten … einfügen» ohne «Baustein»', !BAUSTEIN.test(grund), grund);
  const mKopie = await kastenAktion(t, '^(Kasten|Baustein) kopieren$');
  t.bekannt('UX-04', 'K4 Meldung beim Kopieren ohne «Baustein»', mKopie && !BAUSTEIN.test(mKopie), mKopie);
  await kastenMenue(t);
  const mEin = await kastenAktion(t, '^Kopierten (Kasten|Baustein) einfügen$');
  t.bekannt('UX-04', 'K4 Meldung beim Einfügen ohne «Baustein»', mEin && !BAUSTEIN.test(mEin), mEin);
  await kastenMenue(t);
  await t.lw(() => { const e = [...document.querySelectorAll('.lw-menu .lw-menu-eintrag')].filter(x => /bearbeiten/.test(x.textContent))[0]; if (e) e.click(); });
  await t.warte(() => !!document.querySelector('.lw-dialog--kasten'), null, 8000);
  const dlg = await t.lw(() => document.querySelector('.lw-dialog--kasten').innerText.replace(/\s+/g, ' '));
  t.bekannt('UX-04', 'K4 Dialog «… bearbeiten» ohne «Baustein» (Knopf «Kasten löschen»)', !BAUSTEIN.test(dlg) && /Kasten löschen/.test(dlg), dlg.slice(0, 200));
  await schliesseDialoge(t);
  await kastenMenue(t);
  const mAus = await kastenAktion(t, '^(Kasten|Baustein) ausschneiden$');
  t.bekannt('UX-04', 'K4 Meldung beim Ausschneiden ohne «Baustein»', mAus && !BAUSTEIN.test(mAus), mAus);
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-kasten').length === 1, null, 8000);
  await kastenMenue(t);
  const mWeg = await kastenAktion(t, '^(Kasten|Baustein) löschen$');
  t.bekannt('UX-04', 'K4 Meldung beim Löschen ohne «Baustein»', mWeg && !BAUSTEIN.test(mWeg), mWeg);
  const titel = await t.lw(() => ['kasten.einfuegen', 'kasten.bearbeiten', 'kasten.kopieren', 'kasten.ausschneiden', 'kasten.einfuegen-kopie'].map(i => LW.befehle[i].titel));
  t.bekannt('UX-04', 'K4 Befehlstitel der kasten-Befehle ohne «Baustein»', !titel.some(x => BAUSTEIN.test(x)), titel);
  const schritt = await t.lw(() => LW.verlaufStand().letzter);
  t.bekannt('UX-04', 'K4 Rückgängig-Schritt heisst «Kasten löschen»', schritt === 'Kasten löschen', schritt);
  const typname = await t.lw(() => LW.blocktypen.kasten.name);
  t.bekannt('UX-04', 'Wortregel: Blocktyp «kasten» heisst «Kasten»', typname === 'Kasten', typname);

  /* ================= Wortregel: Textkürzel-Verwaltung (82-autotext.js) ================= */
  await t.lw(() => LW.fuehreAus('autotext.zeigen'));
  await t.warte(() => !!document.querySelector('[data-autotext="speichern"]'), null, 8000);
  await t.warte(() => !!document.querySelector('[data-autotext="liste"]') && document.querySelector('[data-autotext="liste"]').textContent.length > 0, null, 8000);
  const at = await t.lw(() => {
    const d = document.querySelector('[data-autotext="speichern"]').closest('[role=dialog]');
    const lab = [...d.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' | ');
    return d.innerText.replace(/\s+/g, ' ') + ' || ' + lab;
  });
  t.bekannt('UX-04', 'Wortregel: Verwaltung der Textkürzel ohne «Baustein»', !BAUSTEIN.test(at), (at.match(/\S*baustein\S*/gi) || []).join(', '));
  await p.fill('[data-autotext="kuerzel"]', 'mfg');
  await p.fill('[data-autotext="name"]', 'Gruss');
  await p.fill('[data-autotext="text"]', 'Mit freundlichen Grüssen');
  const vorT = await t.lw(() => window.__toasts.length);
  await p.click('[data-autotext="speichern"]');
  await t.warte(n => window.__toasts.length > n, vorT, 8000).catch(() => {});
  const mGesp = await t.lw(n => window.__toasts.slice(n).join(' / '), vorT);
  t.bekannt('UX-04', 'Wortregel: Meldung «Textkürzel … gespeichert»', /^Textkürzel «Gruss» gespeichert/.test(mGesp), mGesp);
  await schliesseDialoge(t);

  /* ================= K7 Baustein sichern und einfügen ================= */
  const TEXT = 'Probe U3b Baustein';
  await t.lw(tx => LW.aendern('Text setzen', function (d) { const r = d.seiten[0].rahmen.filter(x => x.story)[0]; d.stories[r.story].bloecke = [LW.neuerBlock('standard', tx)]; }), TEXT);
  await t.warte(tx => [...document.querySelectorAll('#lw-seiten p[data-block]')].some(x => x.textContent === tx), TEXT, 8000);
  await p.click('#lw-seiten p[data-block]');
  await t.lw(() => LW.fuehreAus('baustein.speichern'));
  await t.warte(() => !!document.querySelector('.lw-dialog input.lw-eingabe'), null, 8000);
  await p.fill('.lw-dialog input.lw-eingabe', 'U3b-Probe');
  await p.click('.lw-dialog button:has-text("Sichern")');
  await t.lw(() => { window.__u3b = false; });
  const gesichert = await t.warte(() => { LW.bausteine.laden().then(s => { window.__u3b = s.liste.some(b => b.name === 'U3b-Probe'); }); return window.__u3b === true; }, null, 15000).then(() => true, () => false);
  t.pruefe('K7 Baustein «U3b-Probe» ist gesichert', gesichert);
  await t.lw(() => LW.fuehreAus('bausteine.zeigen'));
  await t.warte(() => [...document.querySelectorAll('.lw-bs-eintrag[data-fest="nein"]')].some(e => e.textContent.indexOf('U3b-Probe') >= 0), null, 10000);
  await t.lw(() => { const e = [...document.querySelectorAll('.lw-bs-eintrag[data-fest="nein"]')].filter(x => x.textContent.indexOf('U3b-Probe') >= 0)[0]; e.querySelector('[data-aktion="einfuegen"]').setAttribute('data-u3b', '1'); });
  await p.click('[data-u3b]');
  const zwei = await t.warte(tx => [...document.querySelectorAll('#lw-seiten p[data-block]')].filter(x => x.textContent === tx).length >= 2, TEXT, 10000).then(() => true, () => false);
  t.pruefe('K7 Baustein eingefügt: Text steht zweimal im Dokument', zwei);
  await schliesseDialoge(t);

  /* ================= K5 Präsentation ================= */
  await t.lw(() => LW.neu('U3b Folien', 'praesentation'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'), null, 30000);
  await p.click('#lw-bo-reiter-einfuegen');
  await t.warte(() => { const b = document.querySelector('#lw-band [data-befehl="autotext.einfuegen"]'); return !!b && b.getBoundingClientRect().width > 0; }, null, 10000);
  bk = await t.lw(BANDKNOPF);
  t.bekannt('UX-04', 'K5 Präsentations-Band: Knopf «Textkürzel», ohne «Textbaustein»', bk.text === 'Textkürzel' && ![bk.text, bk.aria, bk.tipp].some(x => /textbaustein/i.test(x)), bk);
  t.pruefe('K5 Präsentations-Band: Taste TB bleibt', bk.taste === 'TB', bk);
}, 'test-u3b');

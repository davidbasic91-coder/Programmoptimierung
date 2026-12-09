/* test-start.js (T1, TEST-03): Start der Seite mit Pass/Fail, im Ruhemodus und mit voller Bewegung (TEST-05).
   Aufruf (in ziel/tests): node browser/test-start.js */
'use strict';
const H = require('../hilfen');
const glas = process.env.LW_GLAS === 'voll' ? 'voll' : null;
H.fuehreAus(async t => {
  const st = await t.lw(() => ({ version: LW.version, ansicht: LW.zustand.ansicht, befehle: Object.keys(LW.befehle || {}).length,
    ruhig: document.documentElement.classList.contains('lw-ruhig') || document.body.classList.contains('lw-ruhig'),
    neu: !!Array.from(document.querySelectorAll('button')).find(b => /Neues Dokument/.test(b.textContent)) }));
  t.pruefe('LW geladen, Version gesetzt', typeof st.version === 'string' && st.version.length > 0, st);
  t.pruefe('Startansicht ist die Bibliothek', st.ansicht === 'bibliothek', st.ansicht);
  t.pruefe('Befehle angemeldet (mindestens 300)', st.befehle >= 300, st.befehle);
  t.pruefe('Knopf «Neues Dokument» da', st.neu);
  if (glas === 'voll') t.pruefe('?glas=voll schaltet den Ruhemodus ab', !st.ruhig, st);
  else t.pruefe('Testbrowser läuft im Ruhemodus (TEST-05: Messungen gelten dafür)', st.ruhig, st);
}, 'Start' + (glas ? ' (glas=voll)' : ''), { glas });

/* test-u1b.js (Paket U1b, UX-02 erster Teil): PDF-Werkstatt, Brücke ins Dokument.
   Probe: eine 2-Seiten-PDF, die der Test selbst mit LW.pdf.bytes erzeugt (Seite 1 «Alpha», Seite 2 «Beta»), dazu eine PDF mit einer leeren Seite.
   Teil 1 mit pdf.js (lib/ wird ausgeliefert), Teil 2 ohne pdf.js (lib/ und schriften/ fehlen, wie LW_OHNE_ORDNER=1).
   Aufruf (in ziel/tests): node browser/test-u1b.js */
'use strict';
const H = require('../hilfen');

const KNOPF = 'In ein Dokument übernehmen …';
const DATEI = 'U1b Probe.pdf';

/* In der Seite: PDF aus einem Dokument mit je einem Absatz je Seite ('' = leere Seite). Rückgabe: Bytes als Array. */
const probePdf = async texte => {
  const d = LW.neuesDokument('Probe', 'dokument');
  while (d.seiten.length < texte.length) d.seiten.push(LW.neueSeite(d, 'text'));
  texte.forEach((x, i) => { d.seiten[i].rahmen[0].bloecke = [LW.neuerBlock('standard', x)]; });
  return Array.from(await LW.pdf.bytes(d, { art: 'pdf' }));
};
const anzahl = t => t.lw(async () => (await LW.ablage.liste()).length);
const knoepfe = t => t.lw(() => [...document.querySelectorAll('.lw-pw button')].map(b => (b.getAttribute('aria-label') || b.innerText || '').trim()));

async function oeffneWerkstatt(t, bytes, name, seiten) {
  await t.lw(([b, n]) => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], n, { type: 'application/pdf' })]); }, [bytes, name]);
  await t.warte(n => { var z = LW.pdfwerkstatt.zustand(); return z && z.dok && document.querySelectorAll('.lw-dialog--pw .lw-pw-karte').length === n; }, seiten, 30000);
}
async function schliesseWerkstatt(t) {
  await t.page.locator('.lw-dialog--pw').getByRole('button', { name: 'Schliessen', exact: true }).last().click();
  await t.warte(() => !document.querySelector('.lw-dialog--pw'), null, 10000);
}

async function teilMitPdfjs(t) {
  const p = t.page;
  const probe = await t.lw(probePdf, ['Alpha', 'Beta']);

  /* Ein Dokument offen: es darf sich nicht ändern */
  const offenId = await H.neuesDokumentUeberOberflaeche(t, 'Offenes Dokument U1b');
  await p.keyboard.type('Bleibt gleich');
  await t.gespeichert();
  const vorher = await t.lw(() => ({ json: JSON.stringify(LW.zustand.doc), schritte: LW.verlaufStand().rueck }));

  await oeffneWerkstatt(t, probe, DATEI, 2);
  const zust = await t.lw(() => ({ art: LW.pdfwerkstatt.zustand().dok.art, dateien: LW.pdfwerkstatt.zustand().dateien.length }));
  t.pruefe('Werkstatt mit pdf.js: Seitenzeichner läuft, 1 Datei in der Liste', zust.art === 'pdfjs' && zust.dateien === 1, zust);
  const k = await knoepfe(t);
  t.pruefe('Werkstatt heute: Knöpfe in .lw-pw gezählt (Stand vor U1b: 19)', k.length === 19, { zahl: k.length, k });
  t.bekannt('UX-02', 'genau ein Knopf «' + KNOPF + '»', k.filter(x => x === KNOPF).length === 1, k.length);

  /* Umweg heute: Text der Seite im Reiter «Text» (43-pdfwerkstatt.js reiterText) */
  await p.locator('#pw-tab-text').click();
  await t.warte(() => /Alpha/.test((document.querySelector('.lw-pw-text') || {}).textContent || ''), null, 10000);
  t.pruefe('Reiter «Text» zeigt den Text der Seite 1 («Alpha»)', true);

  /* «Text» mit beiden Seiten */
  const n0 = await anzahl(t);
  const daText = k.includes(KNOPF);
  t.bekannt('UX-02', '«Text» mit beiden Seiten legt ein Dokument mit «Alpha», «Beta» und dem Titel «U1b Probe» an', daText, { daText, n0 });
  t.bekannt('UX-02', '«Seite als Bild» mit Seite 2 legt ein Dokument mit 1 Bildrahmen an', daText);

  /* Offenes Dokument unverändert (heute trivial, weil es keinen Weg gibt) */
  const nachher = await t.lw(() => ({ json: JSON.stringify(LW.zustand.doc), schritte: LW.verlaufStand().rueck, id: LW.zustand.doc.id }));
  t.pruefe('Offenes Dokument bleibt offen und unverändert', nachher.id === offenId && nachher.json === vorher.json && nachher.schritte === vorher.schritte, { vorher: vorher.schritte, nachher: nachher.schritte });
  t.bekannt('UX-02', 'Offenes Dokument unverändert, nachdem ein Dokument aus der PDF entstand', daText && nachher.json === vorher.json);

  /* LW.pdfwerkstatt.oeffne bei offenem Fenster */
  await t.lw(b => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], 'Zweite.pdf', { type: 'application/pdf' })]); }, probe);
  const lang = await t.warte(() => LW.pdfwerkstatt.zustand().dateien.length === 2, null, 3000).then(() => 2, async () => t.lw(() => LW.pdfwerkstatt.zustand().dateien.length));
  t.bekannt('UX-02', 'Bei offener Werkstatt fügt LW.pdfwerkstatt.oeffne([datei]) die Datei der Liste hinzu', lang === 2, lang);
  t.pruefe('Heute: nur 1 Fenster, auch nach dem zweiten Aufruf', await t.lw(() => document.querySelectorAll('.lw-dialog--pw').length === 1));
  await schliesseWerkstatt(t);

  /* Seite ohne Text */
  const leer = await t.lw(probePdf, ['']);
  await oeffneWerkstatt(t, leer, 'Leer.pdf', 1);
  await p.locator('#pw-tab-text').click();
  await t.warte(() => /keinen Text/.test((document.querySelector('.lw-pw-text') || {}).textContent || ''), null, 10000);
  t.pruefe('Leere Seite: Reiter «Text» sagt «Auf dieser Seite gibt es keinen Text …»', true);
  t.bekannt('UX-02', 'Leere Seite: «Text» meldet «Auf dieser Seite gibt es keinen Text …» und legt nichts an', (await knoepfe(t)).includes(KNOPF));
  t.pruefe('Keine neuen Dokumente durch die Werkstatt', (await anzahl(t)) === n0);
  await schliesseWerkstatt(t);
}

async function teilOhnePdfjs(t) {
  const probe = await t.lw(probePdf, ['Alpha', 'Beta']);
  await oeffneWerkstatt(t, probe, DATEI, 2);
  const art = await t.lw(() => LW.pdfwerkstatt.zustand().dok.art);
  t.pruefe('Ohne pdf.js: Ersatz arbeitet (art «ersatz»)', art === 'ersatz', art);
  t.erwarteKonsole(/status of 404/);
  t.anfragen = t.anfragen.filter(a => !/\/lib\/pdfjs/.test(a));
  const k = await knoepfe(t);
  t.bekannt('UX-02', 'Ohne pdf.js: Knopf «' + KNOPF + '» da, «Seite als Bild» gesperrt mit Grund, «Text» legt ein Dokument an', k.includes(KNOPF));
  await schliesseWerkstatt(t);
  t.anfragen = t.anfragen.filter(a => !/\/lib\//.test(a));
}

(async () => {
  let rot = 0;
  for (const [name, opt, fn] of [['U1b PDF-Werkstatt ins Dokument (mit pdf.js)', { ohneOrdner: false }, teilMitPdfjs], ['U1b PDF-Werkstatt ins Dokument (ohne pdf.js)', { ohneOrdner: true }, teilOhnePdfjs]]) {
    let t;
    try {
      t = await H.lauf(name, opt);
      await fn(t);
      rot += await t.ende();
    } catch (e) {
      console.log('ROT  ' + name + ': Abbruch — ' + String(e && e.stack || e).slice(0, 800));
      if (t) { try { await t.browser.close(); } catch (x) { /* schon zu */ } }
      rot++;
    }
  }
  process.exit(rot ? 1 : 0);
})();

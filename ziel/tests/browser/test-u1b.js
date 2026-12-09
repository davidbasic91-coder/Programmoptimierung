/* test-u1b.js (Paket U1b, UX-02 erster Teil): PDF-Werkstatt, Brücke ins Dokument.
   Ein Knopf «In ein Dokument übernehmen …» mit kleinem Dialog («Text» oder «Seite als Bild»); Ziel ist immer ein neues Dokument.
   Probe: eine 2-Seiten-PDF, die der Test selbst mit LW.pdf.bytes erzeugt (Seite 1 «Alpha», Seite 2 «Beta»), dazu eine PDF mit einer leeren Seite.
   Teil 1 mit pdf.js (lib/ wird ausgeliefert), Teil 2 ohne pdf.js (lib/ und schriften/ fehlen, wie LW_OHNE_ORDNER=1).
   Aufruf (in ziel/tests): node browser/test-u1b.js */
'use strict';
const H = require('../hilfen');

const KNOPF = 'In ein Dokument übernehmen …';
const DATEI = 'U1b Probe.pdf';
const KNOEPFE_VORHER = 19;   // Knöpfe in .lw-pw mit 1 Datei, Reiter «Eigenschaften», vor U1b (gemessen mit der Charakterisierung, Commit 4f96eaf)

/* In der Seite: PDF aus einem Dokument mit je einem Absatz je Seite ('' = leere Seite). Rückgabe: Bytes als Array. */
const probePdf = async texte => {
  const d = LW.neuesDokument('Probe', 'dokument');
  while (d.seiten.length < texte.length) d.seiten.push(LW.neueSeite(d, 'text'));
  texte.forEach((x, i) => { d.seiten[i].rahmen[0].bloecke = [LW.neuerBlock('standard', x)]; });
  return Array.from(await LW.pdf.bytes(d, { art: 'pdf' }));
};
const anzahl = t => t.lw(async () => (await LW.ablage.liste()).length);
const knoepfe = t => t.lw(() => [...document.querySelectorAll('.lw-pw button')].map(b => (b.getAttribute('aria-label') || b.innerText || '').trim()));
/* Das neueste Dokument der Bibliothek, das nicht in «alt» (Liste von IDs) steht, mit Text, Bildrahmen und Medien */
const neuesDok = (t, alt) => t.lw(async alt => {
  const e = (await LW.ablage.liste()).filter(x => !alt.includes(x.id))[0]; if (!e) return null;
  const d = await LW.ablage.laden(e.id);
  const bloecke = d.stories ? Object.values(d.stories).flatMap(s => s.bloecke || []) : d.seiten.flatMap(s => s.rahmen.flatMap(r => r.bloecke || []));
  const bilder = d.seiten.flatMap(s => s.rahmen.filter(r => r.typ === 'bild'));
  const medien = [];
  for (const r of bilder) { try { const m = await LW.medien.hole(r.medienId); medien.push(!!(m && m.bpx > 0 && m.dataUrl)); } catch (x) { medien.push(false); } }
  return { id: d.id, titel: d.titel, art: d.art, seiten: d.seiten.length, format: d.format, absaetze: bloecke.filter(b => b.typ === 'absatz').map(b => b.html),
    bilder: bilder.map(r => ({ x: r.x, y: r.y, b: r.b, h: r.h, alt: r.alt })), medien };
}, alt);
/* Warten, bis die Bibliothek n Dokumente hat. t.warte wartet nicht auf ein Promise (ein zurückgegebenes Promise gilt sofort als erfüllt),
   darum fragt die Bedingung die Ablage an und prüft das zuletzt gelesene Ergebnis. */
const warteAnzahl = (t, n, ms) => t.warte(n => { LW.ablage.liste().then(l => { window.__u1bAnzahl = l.length; }); return window.__u1bAnzahl === n; }, n, ms || 30000);
const ids = t => t.lw(async () => (await LW.ablage.liste()).map(x => x.id));
const toastDa = (t, re) => t.warte(q => [...document.querySelectorAll('.lw-toast')].some(x => new RegExp(q).test(x.innerText)), re.source, 30000);

async function oeffneWerkstatt(t, bytes, name, seiten) {
  await t.lw(([b, n]) => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], n, { type: 'application/pdf' })]); }, [bytes, name]);
  await t.warte(n => { var z = LW.pdfwerkstatt.zustand(); return z && z.dok && document.querySelectorAll('.lw-dialog--pw .lw-pw-karte').length === n; }, seiten, 30000);
}
async function schliesseWerkstatt(t) {
  await t.page.locator('.lw-dialog--pw').getByRole('button', { name: 'Schliessen', exact: true }).last().click();
  await t.warte(() => !document.querySelector('.lw-dialog--pw'), null, 10000);
}
/* Dialog «In ein Dokument übernehmen» öffnen; Rückgabe: Zustand des Dialogs */
async function oeffneDialog(t) {
  await t.page.locator('.lw-pw-leiste').getByRole('button', { name: KNOPF }).click();
  await t.warte(() => document.querySelector('.lw-dialog--pw-ins'), null, 10000);
  return t.lw(() => {
    const d = document.querySelector('.lw-dialog--pw-ins'), karte = w => d.querySelector('[data-wahl="' + w + '"]');
    return { titel: d.querySelector('h2').textContent, fuss: [...d.querySelectorAll('.lw-dialog-fuss button')].map(b => b.textContent.trim()),
      haupt: (d.querySelector('.lw-dialog-fuss .lw-knopf--haupt') || {}).textContent, text: d.innerText,
      textGewaehlt: karte('text').getAttribute('aria-pressed'), bildGesperrt: karte('bild').getAttribute('aria-disabled'), bildGrund: karte('bild').getAttribute('data-grund') || '',
      bildSichtbar: karte('bild').innerText };
  });
}
async function uebernehme(t, wahl) {
  if (wahl === 'bild') await t.page.locator('.lw-dialog--pw-ins [data-wahl="bild"]').click();
  await t.page.locator('.lw-dialog--pw-ins').getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await t.warte(() => !document.querySelector('.lw-dialog--pw-ins'), null, 10000);
}

async function teilMitPdfjs(t) {
  const p = t.page;
  const probe = await t.lw(probePdf, ['Alpha', 'Beta']);

  /* Ein Dokument offen: es darf sich durch die Übernahme nicht ändern */
  const offenId = await H.neuesDokumentUeberOberflaeche(t, 'Offenes Dokument U1b');
  await p.keyboard.type('Bleibt gleich');
  await t.gespeichert();
  const vorher = await t.lw(() => ({ json: JSON.stringify(LW.zustand.doc), schritte: LW.verlaufStand().rueck }));

  await oeffneWerkstatt(t, probe, DATEI, 2);
  const zust = await t.lw(() => ({ art: LW.pdfwerkstatt.zustand().dok.art, dateien: LW.pdfwerkstatt.zustand().dateien.length }));
  t.pruefe('Werkstatt mit pdf.js: Seitenzeichner läuft, 1 Datei in der Liste', zust.art === 'pdfjs' && zust.dateien === 1, zust);

  /* Kriterium 1: genau ein neuer Knopf, Zahl der Knöpfe +1 */
  const k = await knoepfe(t);
  t.pruefe('Genau ein Knopf «' + KNOPF + '»', k.filter(x => x === KNOPF).length === 1, k);
  t.pruefe('Zahl der Knöpfe in .lw-pw steigt um 1 (' + KNOEPFE_VORHER + ' → ' + (KNOEPFE_VORHER + 1) + ')', k.length === KNOEPFE_VORHER + 1, { zahl: k.length, k });
  t.pruefe('Der Knopf steht in der Leiste, «Zusammenfügen …» bleibt der 8. Knopf (zusammenMenue)', await t.lw(k => { const l = document.querySelector('.lw-pw-leiste'); return !!l && [...l.querySelectorAll('button')].some(b => b.innerText.trim() === k) && l.querySelector('button:nth-child(8)').innerText.trim() === 'Zusammenfügen …'; }, KNOPF));

  /* Der Umweg von heute bleibt: Text der Seite im Reiter «Text» */
  await p.locator('#pw-tab-text').click();
  const reiter = await t.warte(() => /Alpha/.test((document.querySelector('.lw-pw-text') || {}).textContent || ''), null, 10000).then(() => true, () => false);
  t.pruefe('Reiter «Text» zeigt weiter den Text der Seite 1 («Alpha»)', reiter);

  /* Dialog: Wörterliste, Vorgabe «Text» */
  await p.getByRole('button', { name: 'Alle wählen' }).click();
  let dlg = await oeffneDialog(t);
  t.pruefe('Dialog: «Abbrechen» links, «Übernehmen» rechts als Hauptknopf', JSON.stringify(dlg.fuss) === JSON.stringify(['Abbrechen', 'Übernehmen']) && dlg.haupt.trim() === 'Übernehmen', dlg);
  t.pruefe('Dialog: «Text» ist vorgewählt, «Seite als Bild» ist mit pdf.js frei', dlg.textGewaehlt === 'true' && dlg.bildGesperrt !== 'true', dlg);
  t.pruefe('Dialog nennt die gewählten Seiten und sagt, dass ein neues Dokument entsteht', /Seiten 1 und 2/.test(dlg.text) && /neues Dokument/.test(dlg.text), dlg.text);
  const n0 = await anzahl(t);
  await t.page.locator('.lw-dialog--pw-ins').getByRole('button', { name: 'Abbrechen', exact: true }).click();
  await t.warte(() => !document.querySelector('.lw-dialog--pw-ins'), null, 10000);
  t.pruefe('Abbrechen legt nichts an', (await anzahl(t)) === n0);

  /* Kriterium 2: «Text» mit beiden Seiten */
  let alt = await ids(t);
  await oeffneDialog(t);
  await uebernehme(t, 'text');
  await warteAnzahl(t, n0 + 1);
  await toastDa(t, /liegt als neues Dokument/);
  const dt = await neuesDok(t, alt);
  t.pruefe('«Text»: Bibliothek hat 1 Dokument mehr', (await anzahl(t)) === n0 + 1);
  t.pruefe('«Text»: Text enthält «Alpha» und «Beta» (je Seite ein Absatz)', !!dt && dt.absaetze.join(' ').includes('Alpha') && dt.absaetze.join(' ').includes('Beta') && dt.absaetze.length === 2, dt);
  t.pruefe('«Text»: Titel ist der Dateiname ohne «.pdf»', !!dt && dt.titel === 'U1b Probe', dt && dt.titel);
  t.pruefe('«Text»: neues A4-Dokument (Art «dokument»)', !!dt && dt.art === 'dokument' && dt.format.b === 210 && dt.format.h === 297, dt && dt.format);
  t.pruefe('Werkstatt bleibt offen, die Meldung hat einen Knopf «Öffnen»', await t.lw(() => !!document.querySelector('.lw-dialog--pw') && [...document.querySelectorAll('.lw-toast')].some(x => /liegt als neues Dokument/.test(x.innerText) && [...x.querySelectorAll('button')].some(b => b.innerText.trim() === 'Öffnen'))));

  /* Hinweis von A (#19): wirft die Meldung nach dem Speichern, darf das gespeicherte Dokument nicht gelöscht werden und kein «liess sich nicht anlegen» kommen */
  const n2 = await anzahl(t), alt2 = await ids(t);
  t.erwarteKonsole(/U1B-TOAST/);
  await t.lw(() => { const alt = LW.ui.toast; window.__u1bToast = alt; LW.ui.toast = function (txt) { if (/liegt als neues Dokument/.test(txt)) { LW.ui.toast = alt; throw new Error('U1B-TOAST'); } return alt.apply(this, arguments); }; });
  await oeffneDialog(t);
  await uebernehme(t, 'text');
  await warteAnzahl(t, n2 + 1);
  await t.warte(() => LW.ui.toast === window.__u1bToast, null, 30000);
  t.pruefe('Wirft die Meldung nach dem Speichern: das Dokument bleibt in der Bibliothek', (await anzahl(t)) === n2 + 1);
  t.pruefe('Wirft die Meldung nach dem Speichern: kein «liess sich nicht anlegen»', await t.lw(() => ![...document.querySelectorAll('.lw-toast')].some(x => /liess sich nicht anlegen/.test(x.innerText))));
  /* aufräumen: das Zusatz-Dokument wieder weg, damit die folgenden Zählungen stimmen */
  await t.lw(async alt => { for (const e of (await LW.ablage.liste()).filter(x => !alt.includes(x.id))) await LW.ablage.loeschen(e.id); }, alt2);
  await warteAnzahl(t, n2);

  /* Kriterium 3: «Seite als Bild» mit Seite 2 */
  alt = await ids(t);
  await p.locator('.lw-dialog--pw .lw-pw-karte[data-n="2"]').click();
  dlg = await oeffneDialog(t);
  t.pruefe('Dialog nach Wahl von Seite 2 nennt «Seite 2»', /wird Seite 2 übernommen/.test(dlg.text), dlg.text);
  await uebernehme(t, 'bild');
  await warteAnzahl(t, n0 + 2, 60000);
  const db = await neuesDok(t, alt);
  t.pruefe('«Seite als Bild»: neues Dokument mit genau 1 Rahmen vom Typ «bild»', !!db && db.bilder.length === 1 && db.seiten === 1, db);
  t.pruefe('«Seite als Bild»: das Medium ist vorhanden (LW.medien)', !!db && db.medien.length === 1 && db.medien[0] === true, db && db.medien);
  t.pruefe('«Seite als Bild»: Bildbreite höchstens die Seitenbreite, Bild ganz auf der Seite', !!db && db.bilder.length === 1 && db.bilder[0].b <= db.format.b && db.bilder[0].x >= 0 && db.bilder[0].x + db.bilder[0].b <= db.format.b && db.bilder[0].y + db.bilder[0].h <= db.format.h, db && { b: db.bilder, f: db.format });
  t.pruefe('«Seite als Bild»: Alternativtext «Seite 2 von U1b Probe.pdf»', !!db && db.bilder.length === 1 && db.bilder[0].alt === 'Seite 2 von ' + DATEI, db && db.bilder);

  /* Kriterium 4: das offene Dokument ist unverändert */
  const nachher = await t.lw(() => ({ json: JSON.stringify(LW.zustand.doc), schritte: LW.verlaufStand().rueck, id: LW.zustand.doc.id }));
  t.pruefe('Offenes Dokument: Inhalt (JSON) unverändert, gleich viele Rückgängig-Schritte, weiter offen', nachher.id === offenId && nachher.json === vorher.json && nachher.schritte === vorher.schritte, { vorher: vorher.schritte, nachher: nachher.schritte, id: nachher.id === offenId });

  /* Kriterium 7: LW.pdfwerkstatt.oeffne([datei]) bei offenem Fenster */
  await t.lw(b => { LW.pdfwerkstatt.oeffne([new File([new Uint8Array(b)], 'Zweite.pdf', { type: 'application/pdf' })]); }, probe);
  const lang = await t.warte(() => LW.pdfwerkstatt.zustand().dateien.length === 2, null, 15000).then(() => 2, async () => t.lw(() => LW.pdfwerkstatt.zustand().dateien.length));
  t.pruefe('Bei offener Werkstatt fügt LW.pdfwerkstatt.oeffne([datei]) die Datei der Liste hinzu (Länge +1)', lang === 2, lang);
  t.pruefe('Dabei bleibt es bei einem Fenster', await t.lw(() => document.querySelectorAll('.lw-dialog--pw').length === 1));

  /* «Öffnen» in der Meldung öffnet das neue Dokument (die Werkstatt geht dabei zu) */
  await p.locator('.lw-toast', { hasText: '(Seite 2 als Bild)' }).getByRole('button', { name: 'Öffnen', exact: true }).click();
  const offen = await t.warte(id => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.id === id && !document.querySelector('.lw-dialog--pw'), db && db.id, 30000).then(() => true, () => false);
  t.pruefe('«Öffnen» öffnet das neue Dokument im Editor', offen);
  const bildDa = await t.warte(() => [...document.querySelectorAll('#lw-seiten img.lw-objekt-bild')].some(i => i.complete && i.naturalWidth > 0), null, 20000).then(() => true, () => false);
  t.pruefe('Im geöffneten Dokument ist das Seitenbild zu sehen', bildDa);

  /* Kriterium 8: Seite ohne Text */
  const leer = await t.lw(probePdf, ['']);
  await oeffneWerkstatt(t, leer, 'Leer.pdf', 1);
  const n1 = await anzahl(t);
  await oeffneDialog(t);
  await uebernehme(t, 'text');
  const meldung = await toastDa(t, /Auf dieser Seite gibt es keinen Text/).then(() => true, () => false);
  t.pruefe('Leere Seite: Meldung «Auf dieser Seite gibt es keinen Text …»', meldung);
  await t.warte(() => !document.querySelector('.lw-fortschritt'), null, 10000).catch(() => {});
  t.pruefe('Leere Seite: die Zahl der Dokumente bleibt gleich', (await anzahl(t)) === n1);
  await schliesseWerkstatt(t);
}

async function teilOhnePdfjs(t) {
  const p = t.page;
  /* Ohne Datei ist der Knopf gesperrt */
  await t.lw(() => { LW.pdfwerkstatt.oeffne(); });
  await t.warte(() => document.querySelector('.lw-dialog--pw .lw-pw-leiste'), null, 10000);
  t.pruefe('Ohne Datei: Knopf «' + KNOPF + '» ist gesperrt', await t.lw(k => [...document.querySelectorAll('.lw-pw-leiste button')].some(b => b.innerText.trim() === k && b.getAttribute('aria-disabled') === 'true'), KNOPF));

  /* Datei kommt bei offenem Fenster dazu (Kriterium 7, hier ohne pdf.js) */
  const probe = await t.lw(probePdf, ['Alpha', 'Beta']);
  await oeffneWerkstatt(t, probe, DATEI, 2);
  const art = await t.lw(() => ({ art: LW.pdfwerkstatt.zustand().dok.art, n: LW.pdfwerkstatt.zustand().dateien.length }));
  t.pruefe('Ohne pdf.js: Ersatz arbeitet (art «ersatz»), Datei kam ins offene Fenster', art.art === 'ersatz' && art.n === 1, art);
  t.erwarteKonsole(/status of 404/);   // lib/pdfjs-pdf.min.js fehlt hier absichtlich

  /* Kriterium 5 */
  await p.getByRole('button', { name: 'Alle wählen' }).click();
  const dlg = await oeffneDialog(t);
  t.pruefe('Ohne pdf.js: «Seite als Bild» hat aria-disabled="true" und einen Grund in einem Satz', dlg.bildGesperrt === 'true' && /pdf\.js/.test(dlg.bildGrund) && dlg.bildSichtbar.includes(dlg.bildGrund.split('.')[0]), dlg);
  t.pruefe('Ohne pdf.js: «Text» ist vorgewählt und nennt den einfachen Auszug', dlg.textGewaehlt === 'true' && /einfacher Auszug/.test(dlg.text), dlg.text);
  await p.locator('.lw-dialog--pw-ins [data-wahl="bild"]').click({ force: true });
  t.pruefe('Ohne pdf.js: Klick auf «Seite als Bild» ändert die Wahl nicht', await t.lw(() => document.querySelector('.lw-dialog--pw-ins [data-wahl="text"]').getAttribute('aria-pressed') === 'true' && document.querySelector('.lw-dialog--pw-ins [data-wahl="bild"]').getAttribute('aria-pressed') === 'false'));
  const alt = await ids(t), n0 = alt.length;
  await uebernehme(t, 'text');
  await warteAnzahl(t, n0 + 1);
  const dt = await neuesDok(t, alt);
  t.pruefe('Ohne pdf.js: «Text» erzeugt ein Dokument mit «Alpha» und «Beta»', !!dt && dt.absaetze.join(' ').includes('Alpha') && dt.absaetze.join(' ').includes('Beta') && dt.titel === 'U1b Probe', dt);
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

/* test-f2.js (Charakterisierungstest für Paket F2, docs/SPEC.md Abschnitt 3): hält das HEUTIGE Verhalten der Editor-Kernfunktionen fest.
   Für jedes Ja/Nein-Kriterium von F2 gibt es eine Prüfung. Ist der Fehler heute da, steht sie als t.bekannt('<FUND-ID>', …): grün im Lauf, sichtbar in
   der Ausgabe. Das Paket F2 macht daraus t.pruefe. Verhalten, das gleich bleiben muss, ist t.pruefe.
   Läuft ohne Nebenordner (lib/ und schriften/ werden nicht ausgeliefert), damit Handzettel (BUG-16) und Mermaid (BUG-03) wie im Artefakt geprüft werden.
   Heute fehlt lib/mermaid.min.js ganz: Die Anfrage und die Konsolenmeldung dazu sind als BUG-03 angemeldet (unten), nicht versteckt.
   Aufruf (in ziel/tests): node browser/test-f2.js */
'use strict';
const H = require('../hilfen');

/* In der Seite: alle Blöcke des Dokuments als [typ, vorlage, Text/Art]. */
function bloeckeListe() { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => o.push([b.typ, b.vorlage, b.typ === 'feld' ? b.art : LW.textAus(b.html || '')])); return o; }

H.fuehreAus(async t => {
  const p = t.page;
  /* Wartet höchstens ms auf eine Bedingung; false statt Ausnahme (für Prüfungen, deren heutiges Ergebnis «passiert nie» ist). */
  const versuche = async (fn, arg, ms) => { try { await t.warte(fn, arg, ms || 2500); return true; } catch (e) { return false; } };
  const schliesseDialoge = async () => {
    for (let i = 0; i < 10; i++) {
      const n = await t.lw(() => document.querySelectorAll('[role=dialog]').length);
      if (!n) return;
      await p.keyboard.press('Escape');
      await t.warte(n0 => document.querySelectorAll('[role=dialog]').length < n0, n, 5000);
    }
  };
  /* Haupt-Story des Dokuments neu belegen (Texte als Absätze der Vorlage standard, [vorlage, text] für andere). */
  const setzeBloecke = (liste) => t.lw(l => LW.aendern('Inhalt', d => {
    Object.values(d.stories)[0].bloecke = l.map(x => Array.isArray(x) ? LW.neuerBlock(x[0], x[1]) : LW.neuerBlock('standard', x));
  }), liste);
  const klickeInText = async () => { await p.locator('#lw-seiten [contenteditable="true"]').first().click(); };
  const einfuegen = (htmlText) => t.lw(h => { var dt = new DataTransfer(); dt.setData('text/html', h); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, htmlText);
  const bilderSichtbar = () => t.lw(() => document.querySelectorAll('#lw-seiten img, #lw-seiten [data-typ="bild"]').length);
  const pngDatei = 'async () => { var cv = document.createElement("canvas"); cv.width = 8; cv.height = 8; var g = cv.getContext("2d"); g.fillStyle = "#c00"; g.fillRect(0, 0, 8, 8); var bl = await new Promise(r => cv.toBlob(r, "image/png")); return new File([bl], "probe.png", { type: "image/png" }); }';

  await H.neuesDokumentUeberOberflaeche(t, 'F2-Charakterisierung');

  /* ---------- 1. Wörter zählen (BUG-12 / NEU-02) ---------- */
  /* Zahl aus dem Dialog «Wörter und Zeichen zählen» (Zeile «Wörter», Spalte «Dokument») und aus der Statuszeile. */
  const zaehle = async () => {
    await t.lw(() => LW.fuehreAus('zaehlen.zeigen'));
    await t.warte(() => [...document.querySelectorAll('[role=dialog] th')].some(x => x.textContent === 'Wörter'));
    const dlg = await t.lw(() => { const th = [...document.querySelectorAll('[role=dialog] th')].find(x => x.textContent === 'Wörter'); return +th.nextElementSibling.textContent.replace(/\D/g, ''); });
    await schliesseDialoge();
    await t.warte(n => { const k = document.querySelector('#lw-status-zaehler button'); return !!k && +k.textContent.replace(/\D/g, '') === n; }, dlg, 20000);
    const status = await t.lw(() => document.querySelector('#lw-status-zaehler button').textContent);
    return { dialog: dlg, status };
  };
  const master = (text) => t.lw(x => LW.aendern('Master', d => { d.master = { elemente: [LW.neuerRahmen(10, 2, 100, 8, [LW.neuerBlock('standard', x)])] }; }), text);
  await master('Kopf Master Text');
  await setzeBloecke(['Eins zwei drei']);
  await t.warte(() => document.querySelector('#lw-seiten .lw-master p.lw-b') && document.body.innerText.includes('Eins zwei drei'));
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  const eine = await zaehle();
  t.pruefe('Zählen: Statuszeile und Dialog nennen dieselbe Zahl (eine Seite)', eine.dialog === +eine.status.replace(/\D/g, ''), eine);
  t.bekannt('BUG-12', 'Zählen: Text im Folien-/Seitenmaster zählt nicht mit (3 Wörter im Dokument, 3 im Master → 3)', eine.dialog === 3, eine);

  const w = []; for (let i = 0; i < 2400; i++) w.push('wort' + i);
  await setzeBloecke([w.join(' ')]);
  await t.warte(() => LW.zustand.doc.seiten.length >= 3 && document.querySelector('#lw-seiten .lw-fortsetzung'), null, 60000);
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-fortsetzung').length === LW.zustand.doc.seiten.length - 1, null, 30000);
  const geteilt = await t.lw(() => ({ seiten: LW.zustand.doc.seiten.length, fortsetzungen: document.querySelectorAll('#lw-seiten .lw-fortsetzung').length, masterAbsaetze: document.querySelectorAll('#lw-seiten .lw-master p.lw-b').length }));
  t.pruefe('Zählen (Ausgang): ein Absatz mit 2400 Wörtern ist über mehrere Seiten geteilt, Master steht auf den Seiten', geteilt.seiten >= 3 && geteilt.fortsetzungen === geteilt.seiten - 1 && geteilt.masterAbsaetze >= geteilt.seiten, geteilt);
  const lang = await zaehle();
  t.pruefe('Zählen: Statuszeile und Dialog nennen dieselbe Zahl (geteilter Absatz)', lang.dialog === +lang.status.replace(/\D/g, ''), lang);
  t.bekannt('BUG-12', 'Zählen: geteilter Absatz mit 2400 Wörtern + Master-Text → Statuszeile meldet exakt 2400 Wörter', lang.dialog === 2400, { dialog: lang.dialog, status: lang.status, seiten: geteilt.seiten });
  await t.lw(() => LW.aendern('Master', d => { delete d.master; }));

  /* ---------- 2. Bild per ⌘V und per Drag-and-Drop (SONST-Q05, UX-08) ---------- */
  await setzeBloecke(['Text für die Bildprobe']);
  await t.warte(() => document.body.innerText.includes('Text für die Bildprobe'));
  await klickeInText();
  const vor = await bilderSichtbar();
  await t.lw(new Function('return (' + pngDatei + ')().then(f => { var dt = new DataTransfer(); dt.items.add(f); document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); })'));
  const nachPaste = await versuche(n => document.querySelectorAll('#lw-seiten img, #lw-seiten [data-typ="bild"]').length > n, vor);
  t.bekannt('SONST-Q05', 'Bild-Paste: PNG per ⌘V (clipboardData-Datei) wird sichtbar eingefügt', nachPaste, { bilderVor: vor, bilderNach: await bilderSichtbar() });
  const drop = await t.lw(new Function('return (' + pngDatei + ')().then(f => { var dt = new DataTransfer(); dt.items.add(f); var z = document.querySelector("#lw-seiten .lw-rahmen"), r = z.getBoundingClientRect(); var ev = new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20 }); z.dispatchEvent(ev); return ev.defaultPrevented; })'));
  t.pruefe('Bild-Drop: der Browser öffnet die Datei nicht selbst (drop wird abgefangen)', drop === true, drop);
  const nachDrop = await versuche(n => document.querySelectorAll('#lw-seiten img, #lw-seiten [data-typ="bild"]').length > n, vor);
  t.bekannt('UX-08', 'Bild-Drop: PNG per Drag-and-Drop auf #lw-seiten wird sichtbar eingefügt', nachDrop, { bilderVor: vor, bilderNach: await bilderSichtbar() });
  /* Textpaste muss unverändert gehen (gleich bleiben). */
  await setzeBloecke(['Anfang ']);
  await klickeInText();
  await p.keyboard.press('End');
  await einfuegen('<p>Einfach eingefügt</p>');
  t.pruefe('Einfügen: einfacher HTML-Absatz landet im Text', (await t.lw(new Function('return (' + bloeckeListe.toString() + ')()'))).some(b => /Einfach eingefügt/.test(b[2])));

  /* ---------- 3. Google-Docs- und Excel-Einfügen (SONST-Q06, Q16, Q17) ---------- */
  const liste = () => t.lw(new Function('return (' + bloeckeListe.toString() + ')()'));
  const textFlaechen = async (vorlage, html, start) => {
    await setzeBloecke([[vorlage, start || '']]);
    await t.warte(() => document.querySelector('#lw-seiten [contenteditable="true"]'));
    await klickeInText();
    await einfuegen(html);
    return t.lw(() => { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => o.push({ typ: b.typ, vorlage: b.vorlage, html: b.html || '', text: LW.textAus(b.html || '') })); return o; });
  };
  const docs = await textFlaechen('standard', '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b3c"><p dir="ltr" style="margin:0"><span style="font-weight:400">Erster Absatz Docs</span></p><p dir="ltr" style="margin:0"><span style="font-weight:400">Zweiter Absatz Docs</span></p></b>');
  const alleText = b => b.map(x => x.text).join('|');
  t.pruefe('Google-Docs-Paste: beide Absätze kommen als Text an', /Erster Absatz Docs/.test(alleText(docs)) && /Zweiter Absatz Docs/.test(alleText(docs)), docs);
  t.bekannt('SONST-Q06', 'Google-Docs-Paste: Absätze sind normal, nicht fett (kein <b>/<strong> aus der Hülle)', !docs.some(b => /<(b|strong)[ >]/i.test(b.html)), docs.map(b => b.html));
  const tief = await textFlaechen('standard', '<span><p>Tief eins</p><p>Tief zwei</p></span>');
  t.bekannt('SONST-Q06', 'Einfügen: Absätze in tieferer Ebene (Block-Tags in einem Inline-Tag) werden getrennte Absätze', tief.filter(b => /Tief (eins|zwei)/.test(b.text)).length === 2, tief.map(b => b.text));
  const erbe = await textFlaechen('u1', '<p>Erste Zeile</p><p>Zweite Zeile</p>', 'Titel');
  t.bekannt('SONST-Q16', 'Einfügen mehrerer Absätze in eine Überschrift (u1): die nachfolgenden eingefügten Absätze erben u1 nicht pauschal (Deutung der SPEC, siehe Bericht)', !erbe.some(b => /Zweite Zeile/.test(b.text) && b.vorlage === 'u1'), erbe.map(b => b.vorlage + ':' + b.text));
  const xl = await textFlaechen('standard', '<table><tbody><tr><td>Name</td><td>Note</td></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>');
  const xlText = alleText(xl);
  t.pruefe('Excel-Paste: alle Zellinhalte kommen an', ['Name', 'Note', 'Anna', '5'].every(s => xlText.includes(s)), xl.map(b => b.text));
  t.bekannt('SONST-Q17', 'Excel-/Web-Tabelle: Zellen kleben nicht zusammen («NameNote», «Anna5»)', !/NameNote|Anna5/.test(xlText), xl.map(b => b.text));

  /* ---------- 4. Band-Menü «Ausfüllfelder ▾» (BUG-08) ---------- */
  await setzeBloecke(['Text für die Felder']);
  await t.warte(() => document.body.innerText.includes('Text für die Felder'));
  await p.getByRole('tab', { name: 'Einfügen' }).first().click();
  await p.locator('button[aria-label="Ausfüllfelder (Optionen)"]').click();
  await t.warte(() => document.querySelector('[role=menu]'));
  const menue = await t.lw(() => [...document.querySelectorAll('[role=menu] [role=menuitem], [role=menu] button')].map(b => b.textContent.trim()));
  const einfuegeEintraege = menue.filter(x => /einfügen$/.test(x));
  t.pruefe('Ausfüllfelder-Menü: Eintrag «Alle Ausfüllfelder …» ist da', menue.some(x => /^Alle Ausfüllfelder/.test(x)), menue);
  t.bekannt('BUG-08', 'Ausfüllfelder-Menü: zeigt alle 4 Feldarten (Text, mehrzeilig, Ankreuz, Auswahl) zum Einfügen', einfuegeEintraege.length === 4, menue);
  t.pruefe('Ausfüllfelder-Menü: die vorhandene Auswahl-Zeile trägt einen Eintrag «… einfügen»', einfuegeEintraege.length >= 1, menue);
  const felder0 = (await liste()).filter(b => b[0] === 'feld').length;
  await p.locator('[role=menu]').getByText(einfuegeEintraege[0]).click();
  await t.warte(n => { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'feld') c++; }); return c > n; }, felder0, 10000);
  t.pruefe('Ausfüllfelder-Menü: Klick auf den vorhandenen Eintrag fügt ein Feld ein', (await liste()).filter(b => b[0] === 'feld').length === felder0 + 1);
  await schliesseDialoge();
  /* Die 4 echten Befehle aus 36-felder.js funktionieren (gleich bleiben): je Feldart genau ein neues Feld. */
  const arten = await t.lw(() => ['text', 'mehrzeilig', 'ankreuz', 'auswahl'].map(a => ({ a, da: !!LW.befehle['felder.einfuegen.' + a] })));
  t.pruefe('Felder: die 4 Befehle felder.einfuegen.{text,mehrzeilig,ankreuz,auswahl} sind registriert', arten.every(x => x.da), arten);
  for (const a of ['text', 'mehrzeilig', 'ankreuz', 'auswahl']) {
    const n0 = (await liste()).filter(b => b[0] === 'feld' && b[2] === a).length;
    await t.lw(x => LW.fuehreAus('felder.einfuegen.' + x), a);
    await t.warte(([x, n]) => { var c = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'feld' && b.art === x) c++; }); return c > n; }, [a, n0], 10000);
    await schliesseDialoge();
    t.pruefe('Felder: Befehl felder.einfuegen.' + a + ' fügt ein Feld dieser Art ein', (await liste()).filter(b => b[0] === 'feld' && b[2] === a).length === n0 + 1);
  }

  /* ---------- 5. Mermaid-Dialog (BUG-03) ---------- */
  await t.lw(() => { LW.fuehreAus('mermaid.einfuegen', 'fluss'); });
  await t.warte(() => document.querySelector('.lw-dialog--mermaid'));
  t.pruefe('Mermaid: der Dialog «Diagramm aus Text einfügen» öffnet mit den Vorlagen', await t.lw(() => document.querySelectorAll('.lw-dialog--mermaid .lw-mm-vorlage').length >= 10), await t.lw(() => document.querySelectorAll('.lw-dialog--mermaid .lw-mm-vorlage').length));
  await t.warte(() => { var s = document.querySelector('.lw-dialog--mermaid .lw-mm-stand'); return !!s && !/wird (geladen|gezeichnet)/.test(s.textContent); }, null, 30000);
  const mm = await t.lw(() => ({ vorschau: document.querySelectorAll('.lw-dialog--mermaid .lw-mm-vorschau svg, .lw-dialog--mermaid .lw-mm-vorschau img').length, stand: (document.querySelector('.lw-dialog--mermaid .lw-mm-stand') || {}).textContent }));
  const mm404 = t.anfragen.filter(a => /mermaid\.min\.js/.test(a));
  t.bekannt('BUG-03', 'Mermaid: der Dialog rendert ein Beispiel-Diagramm (Vorschau mit Grafik) ohne 404 für lib/mermaid.min.js', mm.vorschau >= 1 && mm404.length === 0, { vorschauGrafiken: mm.vorschau, stand: mm.stand, anfragen: mm404 });
  /* Die 404 zu mermaid.min.js ist oben als BUG-03 angemeldet. Hier aus der Liste nehmen, damit sie den Lauf nicht zusätzlich rot macht. */
  t.anfragen = t.anfragen.filter(a => !/mermaid\.min\.js/.test(a));
  t.erwarteKonsole(/Bibliothek für Diagramme aus Text liess sich nicht laden/);
  await schliesseDialoge();

  /* ---------- 6. Handzettel ohne schriften/-Ordner (BUG-16) ---------- */
  await t.lw(() => LW.neu('F2-Handzettel', 'praesentation'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'), null, 30000);
  await t.lw(() => LW.fuehreAus('handzettel.zeigen'));
  await t.warte(() => document.querySelector('[role=dialog] .lw-hz-wahl'));
  t.pruefe('Handzettel: der Dialog öffnet mit mindestens 3 Anordnungen', (await t.lw(() => document.querySelectorAll('[role=dialog] .lw-hz-wahl').length)) >= 3);
  t.erwarteKonsole(/LW Handzettel|Handzettel liess sich nicht erstellen/);
  const dl = p.waitForEvent('download', { timeout: 40000 }).catch(() => null);
  await p.getByRole('button', { name: 'Als PDF speichern' }).click();
  const datei = await Promise.race([dl, t.warte(() => /Handzettel liess sich nicht erstellen/.test(document.body.innerText), null, 40000).then(() => null)]);
  let pdf = null;
  if (datei) {
    const bytes = require('fs').readFileSync(await datei.path());
    const seiten = await t.lw(async b => { await LW.ladeSkript('lib/pdf-lib.min.js'); return (await PDFLib.PDFDocument.load(Uint8Array.from(atob(b), c => c.charCodeAt(0)))).getPageCount(); }, bytes.toString('base64'));
    pdf = { name: datei.suggestedFilename(), kopf: bytes.subarray(0, 5).toString(), seiten };
  }
  const meldung = await t.lw(() => (document.body.innerText.match(/Der Handzettel liess sich nicht erstellen[^\n]*/) || [''])[0]);
  t.bekannt('BUG-16', 'Handzettel-Export ohne schriften/-Ordner erzeugt ein gültiges PDF (Kopf %PDF-, mindestens 1 Seite)', !!pdf && pdf.kopf === '%PDF-' && pdf.seiten >= 1, pdf || meldung || 'weder Datei noch Meldung');
}, 'F2 Charakterisierung (Editor-Kernfunktionen)', { ohneOrdner: true });

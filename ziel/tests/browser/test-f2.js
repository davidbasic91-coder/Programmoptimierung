/* test-f2.js (Paket F2, docs/SPEC.md Abschnitt 3): Editor-Kernfunktionen. Entstanden als Charakterisierungstest (t.bekannt), seit F2 feste Prüfungen.
   Für jedes Ja/Nein-Kriterium von F2 gibt es eine Prüfung. Verhalten, das gleich bleiben muss, ist ebenfalls t.pruefe.
   Läuft ohne Nebenordner (lib/ und schriften/ werden nicht ausgeliefert), damit Handzettel (BUG-16) wie im Artefakt geprüft wird.
   Mermaid ist nicht eingebettet (lib-neu/mermaid.min.js liegt neben der Seite): Hier wird der Fall «Bibliothek fehlt» geprüft (klarer Hinweis, BUG-03).
   Das Zeichnen mit der echten Bibliothek prüft test-f2-lib.js (mit Nebenordnern). Ebenso PDF-Werkstatt ohne pdf.js und mit eingebettetem pdf.js (BUG-17).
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
  t.pruefe('Zählen: Text im Folien-/Seitenmaster zählt nicht mit (3 Wörter im Dokument, 3 im Master → 3) (BUG-12)', eine.dialog === 3, eine);

  const w = []; for (let i = 0; i < 2400; i++) w.push('wort' + i);
  await setzeBloecke([w.join(' ')]);
  await t.warte(() => LW.zustand.doc.seiten.length >= 3 && document.querySelector('#lw-seiten .lw-fortsetzung'), null, 60000);
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-fortsetzung').length === LW.zustand.doc.seiten.length - 1, null, 30000);
  const geteilt = await t.lw(() => ({ seiten: LW.zustand.doc.seiten.length, fortsetzungen: document.querySelectorAll('#lw-seiten .lw-fortsetzung').length, masterAbsaetze: document.querySelectorAll('#lw-seiten .lw-master p.lw-b').length }));
  t.pruefe('Zählen (Ausgang): ein Absatz mit 2400 Wörtern ist über mehrere Seiten geteilt, Master steht auf den Seiten', geteilt.seiten >= 3 && geteilt.fortsetzungen === geteilt.seiten - 1 && geteilt.masterAbsaetze >= geteilt.seiten, geteilt);
  const lang = await zaehle();
  t.pruefe('Zählen: Statuszeile und Dialog nennen dieselbe Zahl (geteilter Absatz)', lang.dialog === +lang.status.replace(/\D/g, ''), lang);
  t.pruefe('Zählen: geteilter Absatz mit 2400 Wörtern + Master-Text → Statuszeile meldet exakt 2400 Wörter (BUG-12/NEU-02)', lang.dialog === 2400 && /^2400 Wörter$/.test(lang.status), { dialog: lang.dialog, status: lang.status, seiten: geteilt.seiten });
  await t.lw(() => LW.aendern('Master', d => { delete d.master; }));

  /* ---------- 2. Bild per ⌘V und per Drag-and-Drop (SONST-Q05, UX-08) ---------- */
  await setzeBloecke(['Text für die Bildprobe']);
  await t.warte(() => document.body.innerText.includes('Text für die Bildprobe'));
  await klickeInText();
  const vor = await bilderSichtbar();
  await t.lw(new Function('return (' + pngDatei + ')().then(f => { var dt = new DataTransfer(); dt.items.add(f); document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); })'));
  const nachPaste = await versuche(n => document.querySelectorAll('#lw-seiten img, #lw-seiten [data-typ="bild"]').length > n, vor);
  t.pruefe('Bild-Paste: PNG per ⌘V (clipboardData-Datei) wird sichtbar eingefügt (SONST-Q05)', nachPaste, { bilderVor: vor, bilderNach: await bilderSichtbar() });
  const drop = await t.lw(new Function('return (' + pngDatei + ')().then(f => { var dt = new DataTransfer(); dt.items.add(f); var z = document.querySelector("#lw-seiten .lw-rahmen"), r = z.getBoundingClientRect(); var ev = new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20 }); z.dispatchEvent(ev); return ev.defaultPrevented; })'));
  t.pruefe('Bild-Drop: der Browser öffnet die Datei nicht selbst (drop wird abgefangen)', drop === true, drop);
  const nachDrop = await versuche(n => document.querySelectorAll('#lw-seiten img, #lw-seiten [data-typ="bild"]').length > n, vor);
  const nachDropZahl = await bilderSichtbar();
  t.pruefe('Bild-Drop: PNG per Drag-and-Drop auf #lw-seiten wird sichtbar eingefügt (UX-08)', nachDrop && nachDropZahl >= vor + 2, { bilderVor: vor, bilderNach: await bilderSichtbar() });
  /* Bild als Block im Modell, mit Medium in der Ablage (nicht nur ein <img> im DOM) */
  const bildBloecke = await t.lw(() => { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'bild') o.push(b.medienId); }); return o; });
  t.pruefe('Bild-Paste/-Drop: zwei Bildblöcke mit Medium im Dokument', bildBloecke.length === 2 && bildBloecke.every(Boolean), bildBloecke);
  const bildImg = await t.warte(() => [...document.querySelectorAll('#lw-seiten img')].filter(i => i.complete && i.naturalWidth === 8).length >= 2, null, 10000).then(() => true, () => false);
  t.pruefe('Bild-Paste/-Drop: die Bilder sind geladen und sichtbar (8×8 Bildpunkte)', bildImg);
  /* Word legt zum Text ein Vorschaubild in die Zwischenablage: dann zählt der Text, nicht das Bild (gleich bleiben). */
  await setzeBloecke(['Word-Probe ']);
  await klickeInText();
  await p.keyboard.press('End');
  const bilderVorWord = await bilderSichtbar();
  await t.lw(new Function('return (' + pngDatei + ')().then(f => { var dt = new DataTransfer(); dt.setData("text/html", "<p class=MsoNormal>Text aus Word</p>"); dt.setData("text/plain", "Text aus Word"); dt.items.add(f); document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); })'));
  await t.warte(() => document.body.innerText.includes('Text aus Word'), null, 5000).catch(() => null);
  t.pruefe('Einfügen aus Word (Text + Vorschaubild): der Text kommt an, kein Bild', (await t.lw(() => document.body.innerText.includes('Text aus Word'))) && (await bilderSichtbar()) === bilderVorWord);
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
  t.pruefe('Google-Docs-Paste: Absätze sind normal, nicht fett (kein <b>/<strong> aus der Hülle) (SONST-Q06)', !docs.some(b => /<(b|strong)[ >]/i.test(b.html)), docs.map(b => b.html));
  t.pruefe('Google-Docs-Paste: zwei getrennte Absätze, beide «standard» (SONST-Q06)', docs.filter(b => /Absatz Docs/.test(b.text)).length === 2 && docs.every(b => b.vorlage === 'standard'), docs.map(b => b.vorlage + ':' + b.text));
  const docsFett = await textFlaechen('standard', '<b style="font-weight:normal;" id="docs-internal-guid-9z"><p dir="ltr"><span style="font-weight:700">Fett bleibt</span><span style="font-weight:400"> normal</span></p></b>');
  t.pruefe('Google-Docs-Paste: echte Fettschrift innen (font-weight:700) bleibt fett', docsFett.some(b => /<b>Fett bleibt<\/b> normal/.test(b.html)), docsFett.map(b => b.html));
  const tief = await textFlaechen('standard', '<span><p>Tief eins</p><p>Tief zwei</p></span>');
  t.pruefe('Einfügen: Absätze in tieferer Ebene (Block-Tags in einem Inline-Tag) werden getrennte Absätze', tief.filter(b => /Tief (eins|zwei)/.test(b.text)).length === 2, tief.map(b => b.text));
  const erbe = await textFlaechen('u1', '<p>Erste Zeile</p><p>Zweite Zeile</p>', 'Titel');
  /* Entscheid des Auftraggebers (SONST-Q16): nur der erste eingefügte Absatz übernimmt die Überschrift, die übrigen kommen als normale Absätze. */
  t.pruefe('Einfügen mehrerer Absätze in eine Überschrift (u1): erster Absatz u1, die übrigen «standard» (SONST-Q16)', erbe.length === 2 && erbe[0].vorlage === 'u1' && /Erste Zeile/.test(erbe[0].text) && erbe[1].vorlage === 'standard' && erbe[1].text === 'Zweite Zeile', erbe.map(b => b.vorlage + ':' + b.text));
  const liErbe = await textFlaechen('zitat', '<p>Zitat eins</p><p>Zitat zwei</p>', '');
  t.pruefe('Einfügen mehrerer Absätze in eine Vorlage ohne Folgevorlage (zitat): alle bleiben zitat (gleich wie bisher)', liErbe.filter(b => /Zitat/.test(b.text)).every(b => b.vorlage === 'zitat'), liErbe.map(b => b.vorlage + ':' + b.text));
  const xl = await textFlaechen('standard', '<table><tbody><tr><td>Name</td><td>Note</td></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>');
  /* U2d (Runde 2): Eine Tabelle ab 2 × 2 wird beim Einfügen eine echte Tabelle (vorher: je Zeile ein Absatz mit Geviert-Abstand). */
  const xlTab = await t.lw(() => { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.typ === 'tabelle') o.push(b.zeilen.map(z => z.map(c => c.weg ? null : LW.textAus(c.html || '')))); }); return o; });
  const xlText = alleText(xl) + '|' + [].concat.apply([], [].concat.apply([], xlTab)).filter(x => x !== null).join('|');   // Absätze und Zellen, je durch «|» getrennt
  t.pruefe('Excel-Paste: alle Zellinhalte kommen an', ['Name', 'Note', 'Anna', '5'].every(s => xlText.includes(s)), { xl: xl.map(b => b.text), xlTab });
  t.pruefe('Excel-/Web-Tabelle: Zellen kleben nicht zusammen («NameNote», «Anna5»), jede Zelle für sich (SONST-Q17)', !/NameNote|Anna5/.test(xlText) && /(^|\|)Name\|Note\|Anna\|5$/.test(xlText), { xl: xl.map(b => b.text), xlTab });
  t.pruefe('Excel-/Web-Tabelle: eine echte Tabelle 2 × 2, kein Absatz mit Geviert-Abstand (U2d)', JSON.stringify(xlTab) === '[[["Name","Note"],["Anna","5"]]]' && !xl.some(b => /\u2003/.test(b.text)), { xl: xl.map(b => b.text), xlTab });

  /* ---------- 4. Band-Menü «Ausfüllfelder ▾» (BUG-08) ---------- */
  await setzeBloecke(['Text für die Felder']);
  await t.warte(() => document.body.innerText.includes('Text für die Felder'));
  await p.getByRole('tab', { name: 'Einfügen' }).first().click();
  await p.locator('button[aria-label="Ausfüllfelder (Optionen)"]').click();
  await t.warte(() => document.querySelector('[role=menu]'));
  const menue = await t.lw(() => [...document.querySelectorAll('[role=menu] [role=menuitem], [role=menu] button')].map(b => b.textContent.trim()));
  const einfuegeEintraege = menue.filter(x => /einfügen$/.test(x));
  t.pruefe('Ausfüllfelder-Menü: Eintrag «Alle Ausfüllfelder …» ist da', menue.some(x => /^Alle Ausfüllfelder/.test(x)), menue);
  const erwartet = await t.lw(() => ['text', 'mehrzeilig', 'ankreuz', 'auswahl'].map(a => LW.befehle['felder.einfuegen.' + a].titel));
  t.pruefe('Ausfüllfelder-Menü: zeigt alle 4 Feldarten (Text, mehrzeilig, Ankreuz, Auswahl) zum Einfügen (BUG-08)', einfuegeEintraege.length === 4 && erwartet.every(x => einfuegeEintraege.includes(x)), { menue, erwartet });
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
  /* Ohne lib/-Ordner fehlt die Bibliothek (sie ist nicht eingebettet): klarer Hinweis statt leerer Vorschau oder «keine Verbindung zum Internet» (BUG-03). */
  t.pruefe('Mermaid ohne lib/: der Dialog nennt die fehlende Datei lib/mermaid.min.js verständlich (BUG-03)', mm.vorschau === 0 && /lib\/mermaid\.min\.js/.test(mm.stand) && /nicht dabei/.test(mm.stand) && !/Verbindung|Internet/.test(mm.stand), mm);
  await p.locator('.lw-dialog--mermaid textarea.lw-mm-text').press('End');
  await p.locator('.lw-dialog--mermaid textarea.lw-mm-text').type(' x');
  await t.warte(() => /lib\/mermaid\.min\.js/.test(document.querySelector('.lw-dialog--mermaid .lw-mm-stand').textContent), null, 10000);
  const bloeckeVorMm = (await liste()).length;
  await p.locator('.lw-dialog--mermaid').getByRole('button', { name: 'Einfügen', exact: true }).click();
  const mmFehler = await t.warte(() => { var f = document.querySelector('.lw-dialog--mermaid .lw-fehlertext'); return f && !f.hidden && f.textContent; }, null, 10000).then(h => h.jsonValue(), () => '');
  t.pruefe('Mermaid ohne lib/: «Einfügen» meldet denselben Hinweis, nichts wird eingefügt', /lib\/mermaid\.min\.js/.test(mmFehler) && !/Verbindung/.test(mmFehler) && (await liste()).length === bloeckeVorMm, mmFehler);
  t.pruefe('Mermaid ohne lib/: die fehlende Datei wird nur einmal angefragt (nicht bei jedem Tastendruck)', t.anfragen.filter(a => /^404 .*mermaid\.min\.js/.test(a)).length === 1, mm404);
  /* Diese 404 ist hier gewollt (Auslieferung ohne Nebenordner) und geprüft. */
  t.anfragen = t.anfragen.filter(a => !/mermaid\.min\.js/.test(a));
  /* Der Text wurde geändert: Schliessen fragt «Eingaben verwerfen?» */
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Verwerfen', exact: true }).click();
  await t.warte(() => !document.querySelector('.lw-dialog--mermaid'), null, 5000);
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
  t.pruefe('Handzettel-Export ohne schriften/-Ordner erzeugt ein gültiges PDF (Kopf %PDF-, mindestens 1 Seite) (BUG-16)', !!pdf && pdf.kopf === '%PDF-' && pdf.seiten >= 1, pdf || meldung || 'weder Datei noch Meldung');
  /* Notizenseiten: der Notiztext steht in Inter, eingebettet aus derselben Quelle wie der PDF-Export (LW.pdf.schrift, BUG-16). */
  const notiz = await t.lw(async () => {
    var d = LW.kopieDokument ? LW.kopieDokument(LW.zustand.doc) : JSON.parse(JSON.stringify(LW.zustand.doc));
    d.seiten[0].notizen = 'Notiz für die Probe: Grüsse aus Zürich';
    var r = await LW.handzettel.erzeuge(d, { art: 'notizen' });
    var pdf = await PDFLib.PDFDocument.load(r.bytes), schriften = [];
    pdf.context.enumerateIndirectObjects().forEach(([, o]) => { if (o instanceof PDFLib.PDFDict && String(o.get(PDFLib.PDFName.of('Type'))) === '/FontDescriptor') schriften.push({ name: String(o.get(PDFLib.PDFName.of('FontName'))), datei: !!o.get(PDFLib.PDFName.of('FontFile2')) }); });
    return { seiten: pdf.getPageCount(), schriften };
  });
  t.pruefe('Handzettel Notizenseiten ohne schriften/: Inter ist als Schrift eingebettet (FontFile2), normal und fett', notiz.seiten >= 1 && notiz.schriften.filter(f => /Inter/.test(f.name) && f.datei).length >= 2, notiz);
}, 'F2 Editor-Kernfunktionen', { ohneOrdner: true });

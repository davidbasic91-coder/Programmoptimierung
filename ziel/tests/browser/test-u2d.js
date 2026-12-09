/* test-u2d.js (Runde 2, Paket U2d, Fund SONST-Q17): Tabelle aus Excel oder dem Web einfügen, ⌘V ergibt eine echte Tabelle.
   Eingefügt wird wie in test-f2.js mit einem künstlichen paste-Ereignis (ClipboardEvent mit DataTransfer) an der Schreibmarke.
   Das HTML der Zwischenablage ist nachgebaut (keine echte Excel-Zwischenablage, siehe SPEC «Nicht geprüft»).
   Je Ja/Nein-Kriterium der SPEC (Abschnitt «Paket U2d») gibt es eine Prüfung. Ausgangslage: ein leerer Absatz «standard» mit Schreibmarke.
   Entstanden als Charakterisierungstest (t.bekannt, SONST-Q17), seit U2d feste Prüfungen.
   Aufruf (in ziel/tests): node browser/test-u2d.js */
'use strict';
const H = require('../hilfen');

/* Hilfen in der Seite (window.__u2d) */
const SEITE = function () {
  var U = window.__u2d = {};
  U.alle = function () { var o = []; LW.dossier.jederBlockAlle(LW.zustand.doc, function (b) { o.push(b); }); return o; };
  U.tab = function () { return U.alle().filter(function (b) { return b.typ === 'tabelle'; }); };
  U.txt = function (h) { return LW.textAus(h || '').replace(/\s+/g, ' ').trim(); };
  U.texte = function (b) { var o = []; b.zeilen.forEach(function (z) { z.forEach(function (c) { if (c && !c.weg) o.push(U.txt(c.html)); }); }); return o; };
  U.sig = function () { return JSON.stringify(U.alle()); };
  /* Matrix-Invariante: Zeilenlänge, ragende oder überlappende Zellen, verwaiste weg-Zellen */
  U.probleme = function (b) {
    var pr = [], n = b.spalten.length, R = b.zeilen.length, cover = [], r, c;
    for (r = 0; r < R; r++) { cover[r] = []; if (b.zeilen[r].length !== n) pr.push('Zeile ' + r + ' Länge ' + b.zeilen[r].length); }
    for (r = 0; r < R; r++) for (c = 0; c < b.zeilen[r].length; c++) {
      var z = b.zeilen[r][c];
      if (!z) { pr.push('leer ' + r + ',' + c); continue; }
      if (z.weg) continue;
      var cs = Math.max(1, z.cs || 1), rs = Math.max(1, z.rs || 1);
      if (c + cs > n || r + rs > R) pr.push('ragt ' + r + ',' + c);
      for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) {
        if (r + dr >= R || c + dc >= n) continue;
        if (cover[r + dr][c + dc]) pr.push('überlappt ' + (r + dr) + ',' + (c + dc));
        cover[r + dr][c + dc] = (dr || dc) ? 'x' : 'o';
      }
    }
    for (r = 0; r < R; r++) for (c = 0; c < b.zeilen[r].length; c++) {
      var e = b.zeilen[r][c];
      if (e && e.weg && cover[r][c] !== 'x') pr.push('verwaist ' + r + ',' + c);
    }
    if (b.spalten.some(function (s) { return s !== 1; })) pr.push('spalten nicht gleich breit');
    return pr;
  };
  U.dom = function () {
    return Array.prototype.filter.call(document.querySelectorAll('#lw-seiten table.lw-tabelle'), function (t) { return !t.closest('.lw-master'); }).map(function (t) {
      return { zeilen: t.rows.length, zellen: t.querySelectorAll('td,th').length, ersteNurTh: !!t.rows[0] && Array.prototype.every.call(t.rows[0].cells, function (c) { return c.tagName === 'TH'; }) };
    });
  };
  U.toasts = [];
  var alt = LW.ui.toast;
  LW.ui.toast = function (text) { U.toasts.push(String(text)); return alt.apply(this, arguments); };
  /* Inhalt der Haupt-Story neu belegen */
  U.setze = function (bl) { LW.aendern('Inhalt', function (d) { Object.values(d.stories)[0].bloecke = bl; }); };
  /* Künstliches paste-Ereignis an der Schreibmarke (Ersatz: letzter Absatz eines Textrahmens) */
  U.paste = function (html, text) {
    var dt = new DataTransfer();
    if (html != null) dt.setData('text/html', html);
    dt.setData('text/plain', text != null ? text : html.replace(/<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, '\t').replace(/<[^>]+>/g, ''));
    var n = getSelection().anchorNode, ziel = n && (n.nodeType === 3 ? n.parentElement : n);
    if (!ziel || !ziel.closest || !ziel.closest('#lw-seiten .lw-rahmen')) { var ps = document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master) p.lw-b'); ziel = ps[ps.length - 1]; }
    ziel.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  };
};

const tabelleHtml = (zeilen, kopf) => '<table><tbody>' + zeilen.map((z, i) => '<tr>' + z.map(c => (kopf && !i ? '<th>' + c + '</th>' : '<td>' + c + '</td>')).join('') + '</tr>').join('') + '</tbody></table>';
const gitter = (z, s) => Array.from({ length: z }, (_, r) => Array.from({ length: s }, (_, c) => 'r' + r + 's' + c));
const GRUND = '<table><tbody><tr><td>Name</td><td>Note</td></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>';
const GRUND_TH = '<table><tbody><tr><th>Name</th><th>Note</th></tr><tr><td>Anna</td><td>5</td></tr></tbody></table>';
const VERBUNDEN = '<table><tbody><tr><td colspan=2>Titel</td></tr><tr><td rowspan=2>A</td><td>B</td></tr><tr><td>C</td></tr></tbody></table>';
const EXCEL = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=ProgId content=Excel.Sheet>' +
  '<style><!--table{mso-displayed-decimal-separator:"\\,";} .xl65{color:#FF0000;font-family:Calibri,sans-serif;mso-number-format:General;}--></style></head><body>\r\n<!--StartFragment-->' +
  '<table border=0 cellpadding=0 cellspacing=0 style=\'border-collapse:collapse\'><col width=64 span=2><tr height=20><td class=xl65 style=\'height:15.0pt\'>Kopf1</td><td class=xl65>Kopf2</td></tr>' +
  '<tr><td class=xl65>Wert1</td><td class=xl65 align=right style=\'text-align:right\' x:num>2</td></tr></table><!--EndFragment-->\r\n</body></html>';

H.fuehreAus(async t => {
  const p = t.page;
  await H.neuesDokumentUeberOberflaeche(t, 'U2d');
  await t.lw(SEITE);

  /* Frische Ausgangslage: ein leerer Absatz «standard», Schreibmarke darin (echter Klick). */
  const frisch = async () => {
    await t.lw(() => { __u2d.setze([LW.neuerBlock('standard', '')]); __u2d.toasts.length = 0; });
    await t.warte(() => __u2d.tab().length === 0 && __u2d.dom().length === 0 && document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master) p.lw-b').length === 1);
    await p.locator('#lw-seiten .lw-rahmen:not(.lw-master) p.lw-b').first().click();
    await t.warte(() => { var a = LW.editor.auswahl(); return a.blockIds.length === 1 && !a.inTabelle; });
  };
  /* Einfügen; danach warten, bis die gezeichneten Tabellen dem Modell entsprechen. */
  const einfuegen = async (html, text) => {
    const vor = await t.lw(() => LW.verlaufStand().rueck);
    await t.lw(a => __u2d.paste(a.html, a.text), { html, text });
    await t.warte(() => __u2d.dom().length === __u2d.tab().length, null, 15000);
    return t.lw(v => ({ schritte: LW.verlaufStand().rueck - v, tabs: __u2d.tab().map(b => JSON.parse(JSON.stringify(b))), dom: __u2d.dom(), toasts: __u2d.toasts.slice() }), vor);
  };
  const texte = b => [].concat.apply([], b.zeilen.map(z => z.filter(c => !c.weg).map(c => LW_TXT(c.html))));
  const LW_TXT = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const absaetze = () => t.lw(() => __u2d.alle().map(b => b.typ === 'tabelle' ? 'tabelle' : b.typ + ':' + LW.textAus(b.html || '').trim()).filter(x => x !== 'absatz:'));

  /* ---------- 1. Grundfall, DOM, Lage der Schreibmarke ---------- */
  await frisch();
  let e = await einfuegen(GRUND);
  let b = e.tabs[0];
  t.pruefe('Grundfall: genau ein Block «tabelle» 2×2, Zellen Name/Note/Anna/5, kopfzeilen 0', e.tabs.length === 1 && b.zeilen.length === 2 && b.spalten.length === 2 && texte(b).join('|') === 'Name|Note|Anna|5' && b.kopfzeilen === 0, e.tabs);
  const inv = b ? await t.lw(x => ({ pr: __u2d.probleme(x), unsauber: [].concat.apply([], x.zeilen).filter(c => !c.weg && LW.saeubern(c.html) !== c.html).length }), b) : null;
  t.pruefe('Invarianten: Zeilen so lang wie spalten, spalten gleich breit, keine verwaiste weg-Zelle, Zellen gesäubert', !!inv && !inv.pr.length && !inv.unsauber, inv);
  const ems = await t.lw(() => __u2d.alle().filter(x => x.typ === 'absatz' && / /.test(LW.textAus(x.html || ''))).length);
  t.pruefe('DOM: genau eine table.lw-tabelle mit 4 Zellen, kein Absatz mit U+2003', e.dom.length === 1 && e.dom[0].zellen === 4 && ems === 0, { dom: e.dom, ems });
  const lage = await t.lw(() => {
    var l = __u2d.alle(), i = l.findIndex(x => x.typ === 'tabelle'), a = LW.editor.auswahl();
    return { i, n: l.length, letzter: l[l.length - 1].typ, inTabelle: a.inTabelle, marke: a.blockIds[0], letzteId: l[l.length - 1].id };
  });
  t.pruefe('Hinter der Tabelle steht ein Absatz (letzter Block), die Schreibmarke steht dort (inTabelle null)', lage.i >= 0 && lage.i === lage.n - 2 && lage.letzter === 'absatz' && lage.inTabelle === null && lage.marke === lage.letzteId, lage);

  /* ---------- 2. Rückgängig und Wiederholen ---------- */
  await frisch();
  await t.lw(() => LW.editor.syncAusDom());
  const vorSig = await t.lw(() => __u2d.sig());
  e = await einfuegen(GRUND);
  const nachSig = await t.lw(() => __u2d.sig());
  await p.keyboard.press('Control+z');
  await t.warte(s => __u2d.sig() === s && __u2d.dom().length === 0, vorSig, 8000).catch(() => null);
  const zurueck = await t.lw(s => __u2d.sig() === s, vorSig);
  await p.keyboard.press('Control+Shift+z');
  await t.warte(s => __u2d.sig() === s && __u2d.dom().length === 1, nachSig, 8000).catch(() => null);
  const wieder = await t.lw(s => __u2d.sig() === s && __u2d.tab().length === 1, nachSig);
  t.pruefe('Rückgängig: genau 1 neuer Schritt, 1 × ⌘Z = Ausgangszustand, 1 × ⇧⌘Z = Tabelle wieder da', e.schritte === 1 && e.tabs.length === 1 && zurueck && wieder, { schritte: e.schritte, zurueck, wieder });

  /* ---------- 3. Kopfzeile ---------- */
  await frisch();
  e = await einfuegen(GRUND_TH);
  t.pruefe('Kopfzeile: th in der ersten Zeile ergibt kopfzeilen 1, gezeichnet als th', e.tabs.length === 1 && e.tabs[0].kopfzeilen === 1 && e.dom[0].ersteNurTh, { tabs: e.tabs.length, dom: e.dom });

  /* ---------- 4. Mischinhalt ---------- */
  await frisch();
  await einfuegen('<p>Vor</p>' + GRUND + '<p>Nach</p>');
  let folge = await absaetze();
  t.pruefe('Mischinhalt: Blockfolge «Vor» (Absatz), Tabelle, «Nach» (Absatz)', folge.join(' | ') === 'absatz:Vor | tabelle | absatz:Nach', folge);

  /* ---------- 5. Kleine Tabellen bleiben Text (wie vor dem Paket) ---------- */
  for (const [name, html, soll] of [['1×1', tabelleHtml([['Hallo']]), ['absatz:Hallo']], ['1×2', tabelleHtml([['A', 'B']]), ['absatz:A B']], ['3×1', tabelleHtml([['X1'], ['X2'], ['X3']]), ['absatz:X1', 'absatz:X2', 'absatz:X3']]]) {
    await frisch();
    await einfuegen(html);
    folge = await absaetze();
    t.pruefe('Kleine Tabelle ' + name + ' bleibt Text wie vor dem Paket', JSON.stringify(folge) === JSON.stringify(soll), folge);
  }

  /* ---------- 6. Schreibmarke in einer Tabellenzelle (Entscheid 1) ---------- */
  await t.lw(() => {
    var z = x => ({ html: x, cs: 1, rs: 1 });
    __u2d.setze([{ id: 'u2d-tab', typ: 'tabelle', kopfzeilen: 0, spalten: [1, 1, 1], zeilen: [[z('p'), z('q'), z('r')], [z('s'), z('t'), z('u')], [z('v'), z('w'), z('x')]] }, LW.neuerBlock('standard', 'Schluss')]);
  });
  await t.warte(() => __u2d.dom().length === 1 && __u2d.dom()[0].zellen === 9);
  await p.locator('#lw-seiten table.lw-tabelle td').first().click();
  await t.warte(() => { var s = LW.editor.auswahl().inTabelle; return !!(s && s.zeile === 0 && s.spalte === 0); });
  e = await einfuegen(GRUND);
  b = e.tabs[0];
  t.pruefe('In einer Zelle: weiter genau eine Tabelle 3×3, Zelle (0,0) enthält die vier Texte, die übrigen 8 Zellen unverändert',
    e.tabs.length === 1 && b.zeilen.length === 3 && b.spalten.length === 3 && ['Name', 'Note', 'Anna', '5'].every(x => LW_TXT(b.zeilen[0][0].html).indexOf(x) >= 0) &&
    texte(b).slice(1).join('') === 'qrstuvwx', e.tabs);

  /* ---------- 7. Verbundene Zellen (Entscheid 2) und Ausreisser ---------- */
  await frisch();
  e = await einfuegen(VERBUNDEN);
  b = e.tabs[0];
  const pr9 = b ? await t.lw(x => __u2d.probleme(x), b) : ['keine Tabelle'];
  t.pruefe('Verbundene Zellen: [0][0].cs 2, [0][1].weg, [1][0].rs 2, [2][0].weg, Matrix stimmig',
    !!b && b.zeilen[0][0].cs === 2 && b.zeilen[0][1].weg === true && b.zeilen[1][0].rs === 2 && b.zeilen[2][0].weg === true && !pr9.length, { b, pr9 });
  /* Tippen in der eingefügten Tabelle liest sie aus dem DOM (leseTabelle): die Verbindung bleibt */
  await p.locator('#lw-seiten table.lw-tabelle td').nth(2).click();
  await p.keyboard.type('x');
  await t.lw(() => LW.editor.syncAusDom());
  const getippt = await t.lw(() => { var x = __u2d.tab()[0]; return { b: x, pr: __u2d.probleme(x) }; });
  t.pruefe('Verbundene Zellen: nach Tippen in der Tabelle bleibt [0][1] verdeckt, Matrix stimmig', getippt.b.zeilen[0][1].weg === true && !getippt.pr.length && /x/.test(JSON.stringify(getippt.b.zeilen)), getippt);
  await frisch();
  e = await einfuegen('<table><tbody><tr><td colspan="99">Breit</td></tr><tr><td rowspan="99">Hoch</td><td>Y</td><td>Z</td></tr><tr><td>P</td><td>Q</td></tr></tbody></table>');
  b = e.tabs[0];
  const pr10 = b ? await t.lw(x => __u2d.probleme(x), b) : ['keine Tabelle'];
  t.pruefe('Ausreisser colspan/rowspan 99: Tabelle 3×3, keine Zeile länger als spalten, cs/rs auf die Tabelle begrenzt', !!b && b.zeilen.length === 3 && b.spalten.length === 3 && b.zeilen[0][0].cs === 3 && b.zeilen[1][0].rs === 2 && !pr10.length, { b, pr10 });

  /* ---------- 8. Grenze 100 Zeilen × 12 Spalten (Entscheid 3) und Zeit ---------- */
  await frisch();
  const t0 = Date.now();
  e = await einfuegen(tabelleHtml(gitter(100, 12)));
  const ms = Date.now() - t0;
  b = e.tabs[0];
  t.pruefe('Grenze: 100×12 ergibt eine Tabelle 100×12', !!b && b.zeilen.length === 100 && b.spalten.length === 12 && e.dom[0].zellen === 1200, e.tabs.map(x => x.zeilen.length + '×' + x.spalten.length));
  t.pruefe('Grosse Tabelle 100×12 ist in höchstens 10 s gezeichnet', !!b && ms <= 10000, ms);
  for (const [name, z, s, zahl] of [['101×2', 101, 2, '100'], ['100×13', 100, 13, '12']]) {
    await frisch();
    const g = gitter(z, s);
    e = await einfuegen(tabelleHtml(g));
    const fehlt = await t.lw(w => { var txt = __u2d.alle().map(x => LW.textAus(x.html || '')).join(' '); return w.filter(x => txt.indexOf(x) < 0).length; }, [].concat.apply([], g));
    const meldung = e.toasts.filter(x => new RegExp('\\b' + zahl + '\\b').test(x));
    t.pruefe('Grenze: ' + name + ' ergibt keine Tabelle, alle Texte sind im Dokument', e.tabs.length === 0 && fehlt === 0, { tabs: e.tabs.length, fehlt });
    t.pruefe('Grenze: ' + name + ' zeigt eine Meldung mit der Grenze ' + zahl, meldung.length > 0, e.toasts);
  }

  /* ---------- 9. Säuberung, mehrzeilige Zelle, Excel-Rahmen ---------- */
  await frisch();
  await t.lw(() => { window.__x = 0; });
  e = await einfuegen(tabelleHtml([['<b>fett</b>', '<span style="color:red">rot</span>'], ['<script>window.__x=1</script>Skript', '<img src=x onerror="window.__x=1">Bild'], ['<a href="javascript:window.__x=1">Link</a>', 'Ende']]));
  b = e.tabs[0];
  const s12 = b ? await t.lw(x => { var h = []; x.zeilen.forEach(z => z.forEach(c => { if (!c.weg) h.push(c.html); })); return { unsauber: h.filter(v => LW.saeubern(v) !== v).length, boese: h.filter(v => /script|onerror|javascript:/i.test(v)).length, fett: /<b>fett<\/b>/.test(h[0]), lief: window.__x }; }, b) : null;
  t.pruefe('Säuberung: jede Zelle ist gesäubert, kein script/onerror/javascript:, <b>fett</b> bleibt', !!s12 && !s12.unsauber && !s12.boese && s12.fett && !s12.lief, s12);
  await frisch();
  e = await einfuegen('<table><tbody><tr><td><p>Eins</p><p>Zwei</p></td><td>X</td></tr><tr><td>Y</td><td>Z</td></tr></tbody></table>');
  b = e.tabs[0];
  t.pruefe('Mehrzeilige Zelle: zwei <p> ergeben «Eins<br>Zwei» in einer Zelle, Tabelle 2×2', !!b && b.zeilen.length === 2 && b.spalten.length === 2 && /Eins\s*<br>\s*Zwei/.test(b.zeilen[0][0].html), b && b.zeilen[0][0]);
  await frisch();
  e = await einfuegen(EXCEL.replace('>Wert1<', '><span style="color:#FF0000;font-size:14pt;font-family:Arial">Wert1</span><'), 'Kopf1\tKopf2\nWert1\t2');
  b = e.tabs[0];
  t.pruefe('Excel-Zellformat: direkter Span-Stil (Farbe, Grösse, Schrift) einer Excel-Zelle wird nicht übernommen (Ziel 2)',
    !!b && texte(b).join('|') === 'Kopf1|Kopf2|Wert1|2' && !/style|data-fmt|FF0000|Arial|14pt/i.test(JSON.stringify(b.zeilen)), b && b.zeilen);
  await frisch();
  e = await einfuegen('<table><tr><td colspan=3>Titel</td></tr><tr><td>a</td><td colspan=2>bc</td></tr></table>');
  b = e.tabs[0];
  t.pruefe('Rechts verbundene Spalten: Zeile 0 colspan 3, Zeile 1 td + colspan 2 ergibt 3 Spalten, nichts abgeschnitten',
    !!b && b.spalten.length === 3 && b.zeilen[0][0].cs === 3 && b.zeilen[1][1].cs === 2 && b.zeilen[1][2].weg === true, b);
  await frisch();
  e = await einfuegen(EXCEL, 'Kopf1\tKopf2\nWert1\t2');
  b = e.tabs[0];
  t.pruefe('Excel-Rahmen (meta, style, StartFragment): Tabelle 2×2 mit den Texten, kein CSS und kein Kommentar in den Zellen',
    !!b && texte(b).join('|') === 'Kopf1|Kopf2|Wert1|2' && !/mso-|Fragment|<!--|FF0000|Calibri|xl65/.test(JSON.stringify(b.zeilen)), b && b.zeilen);

  await frisch();
  e = await einfuegen('<table><tr><td>Aussen</td><td><table><tr><td>i1</td><td>i2</td></tr><tr><td>i3</td><td>i4</td></tr></table></td></tr><tr><td>u1</td><td>u2</td></tr></table>');
  t.pruefe('Verschachtelt: nur die äussere Tabelle wird Tabelle (2×2), das Innere ist Text in der Zelle', e.tabs.length === 1 && e.tabs[0].zeilen.length === 2 && e.tabs[0].spalten.length === 2 && /i1/.test(e.tabs[0].zeilen[0][1].html) && /i4/.test(e.tabs[0].zeilen[0][1].html), e.tabs);

  /* ---------- 10. Exporte ---------- */
  await frisch();
  await einfuegen(GRUND);
  const dx = await H.download(t, 'export.docx');
  const w = await t.lw(async b64 => {
    await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    var d = new DOMParser().parseFromString(await z.file('word/document.xml').async('string'), 'application/xml'), tb = d.getElementsByTagName('w:tbl');
    var zeilen = tb[0] ? Array.prototype.filter.call(tb[0].children, k => k.tagName === 'w:tr').map(tr => Array.prototype.filter.call(tr.children, c => c.tagName === 'w:tc').length) : [];
    return { tabellen: tb.length, zeilen };
  }, dx.bytes.toString('base64'));
  t.pruefe('Word-Export: ein w:tbl mit 2 w:tr zu je 2 Zellen', w.tabellen === 1 && JSON.stringify(w.zeilen) === '[2,2]', w);
  const px = await H.download(t, 'export.pdf');
  const pdf = await t.lw(async b64 => {
    var u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return { kopf: String.fromCharCode.apply(null, u8.subarray(0, 5)), text: txt.join(' ') };
  }, px.bytes.toString('base64'));
  const pw = pdf.text.split(/\s+/);
  t.pruefe('PDF-Export: gültige Datei, Text enthält «Anna» und «5»', pdf.kopf === '%PDF-' && pw.indexOf('Anna') >= 0 && pw.indexOf('5') >= 0, pdf.text.slice(0, 200));

  /* ---------- 11. Beschriftung (38-barrierefrei.js) ---------- */
  await frisch();
  await einfuegen(GRUND);
  await einfuegen(GRUND_TH);
  await einfuegen(VERBUNDEN);
  const bf = await t.lw(() => { var f = LW.barrierefrei.pruefe(LW.zustand.doc); return __u2d.tab().map(x => f.filter(m => m.blockId === x.id).map(m => m.regel).sort().join(',')); });
  t.pruefe('Beschriftung: td-Tabelle «tabelle-ohne-kopf», th-Tabelle keine Meldung, verbundene «tabelle-ohne-kopf,tabelle-verbunden»', JSON.stringify(bf) === JSON.stringify(['tabelle-ohne-kopf', '', 'tabelle-ohne-kopf,tabelle-verbunden']), bf);

  /* ---------- 12. Rolle und Modus: nichts ändert sich ---------- */
  for (const [name, setze, zurueckSetzen] of [
    ['nur lesbar', () => { LW.zustand.doc.nurLesen = true; LW.editor.zeichne(); }, () => { delete LW.zustand.doc.nurLesen; LW.editor.zeichne(); }],
    ['geschützt', () => LW.schutz.setzen('alles'), () => LW.schutz.aufheben('')],
    ['Modus Lernende', () => LW.setzeModus('lernende'), () => LW.setzeModus('bearbeiten')]
  ]) {
    await frisch();
    await t.lw(() => LW.editor.syncAusDom());
    await t.lw(setze);
    const grund = await t.lw(() => LW.gesperrt());
    const vor = await t.lw(() => ({ sig: __u2d.sig(), rueck: LW.verlaufStand().rueck }));
    const fehler = t.jsFehler.length;
    await t.lw(h => __u2d.paste(h), GRUND);
    await t.warte(() => __u2d.dom().length === __u2d.tab().length);
    const nach = await t.lw(() => ({ sig: __u2d.sig(), rueck: LW.verlaufStand().rueck }));
    t.pruefe('Rolle und Modus: «' + name + '» (gesperrt) – Einfügen ändert nichts, kein neuer Schritt, kein Fehler', !!grund && nach.sig === vor.sig && nach.rueck === vor.rueck && t.jsFehler.length === fehler, { grund, gleich: nach.sig === vor.sig, rueck: [vor.rueck, nach.rueck] });
    await t.lw(zurueckSetzen);
    await t.warte(() => !LW.gesperrt());
  }

  /* ---------- 13. Folie: Tabelle im Textrahmen, PowerPoint-Export ---------- */
  await t.lw(() => { LW.neu('U2d Folie', 'praesentation'); });
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-rahmen[data-rolle="inhalt"] p'), null, 25000);
  await t.lw(SEITE);
  await p.locator('#lw-seiten .lw-rahmen[data-rolle="inhalt"] p').first().click();
  await t.warte(() => LW.editor.auswahl().blockIds.length > 0);
  await einfuegen(GRUND);
  const imRahmen = await t.lw(() => { var r = LW.zustand.doc.seiten[0].rahmen.filter(x => x.rolle === 'inhalt')[0]; return LW.rahmenBloecke(r, LW.zustand.doc).filter(x => x.typ === 'tabelle').length; });
  const pp = await H.download(t, 'export.pptx');
  const folien = await t.lw(async b64 => {
    await LW.ladeSkript('lib/jszip.min.js'); var z = await JSZip.loadAsync(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), txt = '';
    for (var n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) txt += (await z.file(n).async('string')).replace(/<[^>]+>/g, ' ');
    return txt;
  }, pp.bytes.toString('base64'));
  t.pruefe('Folie: Tabelle im Textrahmen «inhalt», PowerPoint-Export enthält «Anna» und «Note»', imRahmen === 1 && /\bAnna\b/.test(folien) && /\bNote\b/.test(folien), { imRahmen });
}, 'test-u2d (Tabelle aus Excel oder dem Web einfügen)');

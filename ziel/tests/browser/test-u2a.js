/* test-u2a.js (Runde 2, Paket U2a, Fund UX-09): Tabellen mit verbundenen Zellen.
   Probetabelle wie in der SPEC: 3 Zeilen × 3 Spalten, Zeile 0 eine Zelle mit cs 3 (Kopfzeile), Zelle (1,0) mit rs 2.
   Geprüft je Operation über die Befehle (LW.fuehreAus, Schreibmarke in einer Zelle): Modell (cs/rs, Gitter rechteckig, keine verwaiste
   «weg»-Zelle), Anzeige im Editor, ein Rückgängig-Schritt (JSON-Vergleich) und Wiederholen, Word-Export (Summe gridSpan je Zeile),
   PDF- und PowerPoint-Export ohne Fehler. Dazu: Sortieren und Teilen bleiben gesperrt, Tabellen ohne verbundene Zellen wie vorher,
   Speichern und neu Laden.
   Aufruf (in ziel/tests): node browser/test-u2a.js */
'use strict';
const H = require('../hilfen');

/* Hilfen in der Seite (einmal je Lauf eingerichtet) */
const SEITE = function () {
  var U = window.__u2a = {};
  U.probe = function () {
    function z(t, cs, rs) { return { html: t, cs: cs || 1, rs: rs || 1 }; }
    var W = { weg: true };
    return { typ: 'tabelle', kopfzeilen: 1, spalten: [1, 1, 1], zeilen: [
      [z('Kopf', 3), W, W],
      [z('A', 1, 2), z('B1'), z('C1')],
      [W, z('B2'), z('C2')]
    ] };
  };
  U.einfach = function () {
    var zeilen = [];
    for (var r = 0; r < 3; r++) { var zz = []; for (var c = 0; c < 3; c++) zz.push({ html: 'z' + r + 's' + c, cs: 1, rs: 1 }); zeilen.push(zz); }
    return { typ: 'tabelle', kopfzeilen: 1, spalten: [1, 1, 1], zeilen: zeilen };
  };
  /* Setzt die Tabelle (neu, mit fester Id) als einzigen Inhalt in den Textfluss der ersten Seite. */
  U.setze = function (tb) {
    tb.id = 'u2a-tab';
    LW.aendern('Probetabelle', function (d) {
      var bl = [LW.neuerBlock('standard', 'Vor der Tabelle'), tb, LW.neuerBlock('standard', 'Nach der Tabelle')];
      var st = d.stories && Object.values(d.stories)[0];
      if (st) st.bloecke = bl; else d.seiten[0].rahmen.find(function (x) { return x.typ === 'text'; }).bloecke = bl;
    });
  };
  U.block = function () { var f = LW.block('u2a-tab'); return f ? JSON.parse(JSON.stringify(f.block)) : null; };
  /* Schreibmarke in Zeile r, Zelle k der gezeichneten Zeile (DOM-Index wie td.cellIndex). */
  U.marke = function (r, k) {
    var o = { block: 'u2a-tab', zelle: [r, k], pos: 0 };
    LW.editor.setzeAuswahl({ a: o, b: o });
    var a = LW.editor.auswahl();
    return !!(a.inTabelle && a.inTabelle.zeile === r && a.inTabelle.spalte === k);
  };
  /* Gitterprüfung: Zeilenlänge = Spaltenzahl, jede «weg»-Zelle von genau einer verbundenen Zelle bedeckt, keine Überlappung, nichts ragt hinaus. */
  U.gitter = function (b) {
    var n = b.spalten.length, R = b.zeilen.length, fehler = [], dicht = [];
    b.zeilen.forEach(function (z, r) { if (z.length !== n) fehler.push('Zeile ' + r + ' hat ' + z.length + ' statt ' + n); dicht.push([]); });
    b.zeilen.forEach(function (z, r) {
      z.forEach(function (c, s) {
        if (!c) { fehler.push('leer ' + r + ',' + s); return; }
        if (c.weg) return;
        var cs = c.cs || 1, rs = c.rs || 1;
        if (r + rs > R || s + cs > n) fehler.push('ragt hinaus ' + r + ',' + s);
        for (var i = r; i < Math.min(R, r + rs); i++) for (var j = s; j < Math.min(n, s + cs); j++) {
          if (dicht[i][j]) fehler.push('doppelt ' + i + ',' + j); dicht[i][j] = true;
          if ((i !== r || j !== s) && !(b.zeilen[i][j] && b.zeilen[i][j].weg)) fehler.push('nicht weg ' + i + ',' + j);
        }
      });
    });
    b.zeilen.forEach(function (z, r) { z.forEach(function (c, s) { if (c && c.weg && !dicht[r][s]) fehler.push('verwaist ' + r + ',' + s); }); });
    return fehler;
  };
  /* Anzeige: Breite jeder gezeichneten Zeile (mit rowspan von oben) = Spaltenzahl. */
  U.anzeige = function () {
    var t = document.querySelector('#lw-seiten table[data-block="u2a-tab"]'); if (!t) return ['keine Tabelle'];
    var belegt = [], breiten = [];
    Array.prototype.forEach.call(t.rows, function (tr, r) {
      belegt[r] = belegt[r] || []; var c = 0;
      Array.prototype.forEach.call(tr.cells, function (td) {
        while (belegt[r][c]) c++;
        for (var i = 0; i < td.rowSpan; i++) for (var j = 0; j < td.colSpan; j++) { belegt[r + i] = belegt[r + i] || []; belegt[r + i][c + j] = true; }
        c += td.colSpan;
      });
      breiten.push(belegt[r].filter(Boolean).length);
    });
    return breiten;
  };
  U.b64zuU8 = function (b) { return Uint8Array.from(atob(b), function (c) { return c.charCodeAt(0); }); };
  /* Word: Summe der gridSpan je Zeile und Zahl der gridCol in der (einzigen) Tabelle */
  U.word = async function () {
    var doc = LW.fassung.fuerExport(LW.story.kopie(LW.zustand.doc));
    var blob = await LW.docxExport.erzeuge(doc);
    await LW.ladeSkript('lib/jszip.min.js');
    var zip = await JSZip.loadAsync(await blob.arrayBuffer());
    var x = await zip.file('word/document.xml').async('string');
    var xml = new DOMParser().parseFromString(x, 'application/xml');
    if (xml.getElementsByTagName('parsererror').length) return { gueltig: false };
    var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    var tbl = xml.getElementsByTagNameNS(W, 'tbl')[0]; if (!tbl) return { gueltig: true, tabelle: false };
    var spalten = tbl.getElementsByTagNameNS(W, 'gridCol').length, summen = [];
    Array.prototype.forEach.call(tbl.getElementsByTagNameNS(W, 'tr'), function (tr) {
      var s = 0;
      Array.prototype.forEach.call(tr.childNodes, function (tc) {
        if (tc.localName !== 'tc') return;
        var g = tc.getElementsByTagNameNS(W, 'gridSpan')[0];
        s += g ? parseInt(g.getAttributeNS(W, 'val') || g.getAttribute('w:val'), 10) : 1;
      });
      summen.push(s);
    });
    return { gueltig: true, tabelle: true, spalten: spalten, summen: summen, text: x.indexOf('Kopf') >= 0 };
  };
  U.pdf = async function () {
    var doc = LW.fassung.fuerExport(LW.story.kopie(LW.zustand.doc));
    var u8 = await LW.pdf.erzeuge(doc);
    u8 = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8 && u8.buffer ? u8.buffer : u8);
    return String.fromCharCode.apply(null, u8.subarray(0, 5));
  };
  /* PowerPoint: je Tabellenzeile so viele a:tc wie a:gridCol */
  U.pptx = async function () {
    var doc = LW.fassung.fuerExport(LW.story.kopie(LW.zustand.doc));
    var daten = await LW.pptx.erzeuge(doc);
    await LW.ladeSkript('lib/jszip.min.js');
    var zip = await JSZip.loadAsync(daten);
    var namen = Object.keys(zip.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); }), erg = null;
    for (var i = 0; i < namen.length && !erg; i++) {
      var x = await zip.file(namen[i]).async('string');
      var tm = x.match(/<a:tbl>[\s\S]*?<\/a:tbl>/); if (!tm) continue;
      var t = tm[0], sp = (t.match(/<a:gridCol\b/g) || []).length;
      erg = { spalten: sp, zellen: (t.match(/<a:tr\b[\s\S]*?<\/a:tr>/g) || []).map(function (tr) { return (tr.match(/<a:tc\b/g) || []).length; }) };
    }
    return erg || { spalten: 0, zellen: [] };
  };
};

/* Eine Operation auf der Probetabelle: Ausgangslage setzen, Marke setzen, Befehl, Prüfwerte zurück. */
async function operation(t, befehl, r, k, tabelle) {
  await t.lw(tb => window.__u2a.setze(tb === 'einfach' ? window.__u2a.einfach() : window.__u2a.probe()), tabelle || 'probe');
  await t.warte(() => document.querySelector('#lw-seiten table[data-block="u2a-tab"]'));
  return t.lw(async a => {
    var U = window.__u2a, vorher = U.block(), stand0 = LW.verlaufStand().rueck;
    var marke = U.marke(a.r, a.k);
    var aktiv = LW.befehlAktiv(a.befehl);
    var ok = LW.fuehreAus(a.befehl);
    var nachher = U.block(), stand1 = LW.verlaufStand().rueck;
    var erg = { marke: marke, aktiv: aktiv, ok: ok, vorher: vorher, nachher: nachher, schritte: stand1 - stand0, gitter: U.gitter(nachher), anzeige: U.anzeige() };
    var a2 = LW.editor.auswahl();
    erg.markeDanach = a2.inTabelle ? [a2.inTabelle.zeile, a2.inTabelle.spalte] : null;
    return erg;
  }, { befehl, r, k });
}
/* Exporte, Rückgängig und Wiederholen nach einer Operation */
async function rundum(t, e) {
  const ex = await t.lw(async () => {
    var U = window.__u2a, o = {};
    try { o.word = await U.word(); } catch (x) { o.wordFehler = String(x && x.message || x); }
    try { o.pdf = await U.pdf(); } catch (x) { o.pdfFehler = String(x && x.message || x); }
    try { o.pptx = await U.pptx(); } catch (x) { o.pptxFehler = String(x && x.message || x); }
    LW.rueckgaengig(); o.zurueck = U.block();
    LW.wiederholen(); o.wieder = U.block();
    return o;
  });
  return ex;
}
function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function spaltenVon(b) { return b.zeilen.map(z => z.length); }

H.fuehreAus(async t => {
  await H.neuesDokumentUeberOberflaeche(t, 'Tabellen U2a');
  await t.lw(SEITE);

  /* ---------- 1. Tabellen ohne verbundene Zellen: Verhalten wie vorher ---------- */
  const einfach = [
    ['tabelle.zeile-oben', 1, 1, b => b.zeilen.length === 4 && b.zeilen[1].every(c => c.html === '') && b.zeilen[2][0].html === 'z1s0'],
    ['tabelle.zeile-unten', 1, 1, b => b.zeilen.length === 4 && b.zeilen[2].every(c => c.html === '') && b.zeilen[3][0].html === 'z2s0'],
    ['tabelle.zeile-loeschen', 1, 1, b => b.zeilen.length === 2 && b.zeilen[1][0].html === 'z2s0'],
    ['tabelle.spalte-links', 1, 1, b => b.spalten.length === 4 && b.zeilen.every(z => z.length === 4 && z[1].html === '')],
    ['tabelle.spalte-rechts', 1, 1, b => b.spalten.length === 4 && b.zeilen.every(z => z.length === 4 && z[2].html === '')],
    ['tabelle.spalte-loeschen', 1, 1, b => b.spalten.length === 2 && b.zeilen.every(z => z.length === 2 && /s2$/.test(z[1].html))]
  ];
  for (const [befehl, r, k, erwart] of einfach) {
    const e = await operation(t, befehl, r, k, 'einfach');
    t.pruefe('ohne Verbindung, ' + befehl + ': Ergebnis wie bisher', e.marke && e.ok && erwart(e.nachher) && e.gitter.length === 0, { ok: e.ok, z: spaltenVon(e.nachher), g: e.gitter });
    t.pruefe('ohne Verbindung, ' + befehl + ': ein Rückgängig-Schritt', e.schritte === 1, e.schritte);
  }
  {
    const e = await operation(t, 'tabelle.sortieren-ab', 1, 0, 'einfach');
    t.pruefe('ohne Verbindung: Sortieren geht', e.ok && e.nachher.zeilen[1][0].html === 'z2s0', e.nachher.zeilen.map(z => z[0].html));
  }

  /* ---------- 2. Probetabelle: Ausgangslage und Sperren ---------- */
  await t.lw(() => window.__u2a.setze(window.__u2a.probe()));
  await t.warte(() => document.querySelector('#lw-seiten table[data-block="u2a-tab"]'));
  const lage = await t.lw(() => {
    var U = window.__u2a; U.marke(1, 1);
    var o = {};
    ['tabelle.sortieren-auf', 'tabelle.sortieren-ab', 'tabelle.teilen', 'tabelle.zeile-oben', 'tabelle.zeile-unten', 'tabelle.zeile-loeschen',
      'tabelle.spalte-links', 'tabelle.spalte-rechts', 'tabelle.spalte-loeschen'].forEach(function (id) { o[id] = LW.befehlAktiv(id); });
    return { aktiv: o, gitter: U.gitter(U.block()), anzeige: U.anzeige() };
  });
  t.pruefe('Probetabelle: Gitter in Ordnung, Anzeige 3 × 3', lage.gitter.length === 0 && gleich(lage.anzeige, [3, 3, 3]), lage);
  const SATZ = 'Sortieren geht nur ohne verbundene Zellen';
  t.pruefe('Sortieren auf mit verbundenen Zellen gesperrt (Text)', typeof lage.aktiv['tabelle.sortieren-auf'] === 'string', lage.aktiv['tabelle.sortieren-auf']);
  t.pruefe('Sortieren ab mit verbundenen Zellen gesperrt (Text)', typeof lage.aktiv['tabelle.sortieren-ab'] === 'string', lage.aktiv['tabelle.sortieren-ab']);
  t.pruefe('Teilen mit verbundenen Zellen gesperrt (Text)', typeof lage.aktiv['tabelle.teilen'] === 'string', lage.aktiv['tabelle.teilen']);
  t.pruefe('Sperrtext Sortieren sagt «' + SATZ + '»', String(lage.aktiv['tabelle.sortieren-auf']).indexOf(SATZ) >= 0, lage.aktiv['tabelle.sortieren-auf']);
  t.pruefe('Sperrtext Teilen sagt «' + SATZ + '»', String(lage.aktiv['tabelle.teilen']).indexOf(SATZ) >= 0, lage.aktiv['tabelle.teilen']);
  t.pruefe('Sperrtext nennt, was geht («Zeilen und Spalten kannst du ändern»)', /Zeilen und Spalten kannst du ändern/.test(String(lage.aktiv['tabelle.sortieren-auf'])), lage.aktiv['tabelle.sortieren-auf']);
  for (const id of ['tabelle.zeile-oben', 'tabelle.zeile-unten', 'tabelle.zeile-loeschen', 'tabelle.spalte-links', 'tabelle.spalte-rechts', 'tabelle.spalte-loeschen']) {
    t.pruefe(id + ' ist bei verbundenen Zellen frei', lage.aktiv[id] === true, lage.aktiv[id]);
  }

  {
    const x = await t.lw(async () => {
      var U = window.__u2a, o = {};
      try { o.word = await U.word(); } catch (e) { o.wordFehler = String(e && e.message || e); }
      try { o.pdf = await U.pdf(); } catch (e) { o.pdfFehler = String(e && e.message || e); }
      try { o.pptx = await U.pptx(); } catch (e) { o.pptxFehler = String(e && e.message || e); }
      return o;
    });
    const w = x.word || {}, p = x.pptx || {};
    t.pruefe('Probetabelle: Word gültig, Summe gridSpan je Zeile = 3', w.gueltig && w.tabelle && w.spalten === 3 && gleich(w.summen, [3, 3, 3]) && w.text, x.word || x.wordFehler);
    t.pruefe('Probetabelle: PDF ohne Fehler', x.pdf === '%PDF-', x.pdf || x.pdfFehler);
    t.pruefe('Probetabelle: PowerPoint je Zeile 3 Zellen', p.spalten === 3 && gleich(p.zellen, [3, 3, 3]), x.pptx || x.pptxFehler);
  }

  /* ---------- 3. Die fünf Operationen der SPEC auf der Probetabelle ---------- */
  const ops = [
    { name: 'Spalte rechts einfügen in Spalte 1', befehl: 'tabelle.spalte-rechts', r: 1, k: 1,
      soll: b => b.zeilen[0][0].cs === 4 && b.spalten.length === 4 && b.zeilen.every(z => z.length === 4) },
    { name: 'Spalte löschen in Spalte 1', befehl: 'tabelle.spalte-loeschen', r: 1, k: 1,
      soll: b => b.zeilen[0][0].cs === 2 && b.spalten.length === 2 && b.zeilen.every(z => z.length === b.spalten.length) },
    { name: 'Zeile darunter einfügen in Zeile 1', befehl: 'tabelle.zeile-unten', r: 1, k: 1,
      soll: b => b.zeilen.length === 4 && b.zeilen[1][0].rs === 3 && b.zeilen[2][0].weg === true && !b.zeilen[2][1].weg && !b.zeilen[2][2].weg && b.zeilen[2][1].html === '' },
    { name: 'Zeile darunter einfügen in Zeile 2 (ausserhalb)', befehl: 'tabelle.zeile-unten', r: 2, k: 0,
      soll: b => b.zeilen.length === 4 && b.zeilen[1][0].rs === 2 && b.zeilen[3].every(c => !c.weg && c.html === '') },
    { name: 'Zeile löschen in Zeile 1', befehl: 'tabelle.zeile-loeschen', r: 1, k: 1,
      soll: b => b.zeilen.length === 2 && b.zeilen[1][0].rs === 1 && b.zeilen[1][0].html === 'A' && b.zeilen[1][1].html === 'B2' }
  ];
  for (const op of ops) {
    const e = await operation(t, op.befehl, op.r, op.k);
    const ziel = e.ok && e.nachher && op.soll(e.nachher);
    t.pruefe(op.name + ': Modell wie in der SPEC', ziel, { ok: e.ok, aktiv: e.aktiv, zeilen: e.nachher && e.nachher.zeilen });
    t.pruefe(op.name + ': Schreibmarke stand in der Zelle', e.marke);
    t.pruefe(op.name + ': Gitter rechteckig, keine verwaiste weg-Zelle', e.gitter.length === 0, e.gitter);
    t.pruefe(op.name + ': Anzeige hat in jeder Zeile alle Spalten', e.anzeige.length === e.nachher.zeilen.length && e.anzeige.every(n => n === e.nachher.spalten.length), e.anzeige);
    t.pruefe(op.name + ': genau ein Rückgängig-Schritt', e.schritte === 1, e.schritte);
    t.pruefe(op.name + ': Schreibmarke danach in der Tabelle', !!e.markeDanach, e.markeDanach);
    const x = await rundum(t, e);
    const w = x.word || {};
    t.pruefe(op.name + ': Word gültig, Summe gridSpan je Zeile = Spaltenzahl', w.gueltig && w.tabelle && w.spalten === e.nachher.spalten.length && w.summen.length === e.nachher.zeilen.length && w.summen.every(s => s === w.spalten), x.word || x.wordFehler);
    t.pruefe(op.name + ': PDF ohne Fehler', x.pdf === '%PDF-', x.pdf || x.pdfFehler);
    const p = x.pptx || {};
    t.pruefe(op.name + ': PowerPoint ohne Fehler, jede Zeile mit allen Spalten', p.spalten === e.nachher.spalten.length && p.zellen.length === e.nachher.zeilen.length && p.zellen.every(n => n === p.spalten), x.pptx || x.pptxFehler);
    t.pruefe(op.name + ': 1 × Rückgängig stellt die Ausgangstabelle her', gleich(x.zurueck, e.vorher), { zurueck: x.zurueck && x.zurueck.zeilen });
    t.pruefe(op.name + ': Wiederholen stellt das Ergebnis her', gleich(x.wieder, e.nachher), { wieder: x.wieder && x.wieder.zeilen });
  }

  /* ---------- 4. Weitere Fälle: Spalte über die Zeile mit verdeckter Zelle, Zeile darüber, Spalte links ---------- */
  const mehr = [
    { name: 'Spalte rechts einfügen aus Zeile 2 (Zelle 0 = Spalte 1)', befehl: 'tabelle.spalte-rechts', r: 2, k: 0,
      soll: b => b.zeilen[0][0].cs === 4 && b.zeilen[1][2].html === '' && b.zeilen[2][2].html === '' && b.zeilen[2][1].html === 'B2' },
    { name: 'Spalte links einfügen in Spalte 0 (ausserhalb der Kopfzelle)', befehl: 'tabelle.spalte-links', r: 1, k: 0,
      soll: b => b.zeilen[0][0].html === '' && b.zeilen[0][1].cs === 3 && b.zeilen[1][1].rs === 2 && b.zeilen[2][1].weg === true },
    { name: 'Zeile darüber einfügen in Zeile 2 (innerhalb von A)', befehl: 'tabelle.zeile-oben', r: 2, k: 0,
      soll: b => b.zeilen.length === 4 && b.zeilen[1][0].rs === 3 && b.zeilen[2][0].weg === true && b.zeilen[3][1].html === 'B2' },
    { name: 'Spalte löschen in Spalte 0 (A fällt weg, Kopf schrumpft)', befehl: 'tabelle.spalte-loeschen', r: 1, k: 0,
      soll: b => b.spalten.length === 2 && b.zeilen[0][0].cs === 2 && b.zeilen[0][0].html === 'Kopf' && b.zeilen[1][0].html === 'B1' && b.zeilen[2][0].html === 'B2' },
    { name: 'Zeile löschen in Zeile 2 (A schrumpft)', befehl: 'tabelle.zeile-loeschen', r: 2, k: 0,
      soll: b => b.zeilen.length === 2 && b.zeilen[1][0].rs === 1 && b.zeilen[1][0].html === 'A' && b.zeilen[1][1].html === 'B1' },
    { name: 'Zeile löschen in der Kopfzeile (Kopf fällt weg)', befehl: 'tabelle.zeile-loeschen', r: 0, k: 0,
      soll: b => b.zeilen.length === 2 && b.kopfzeilen === 0 && b.zeilen[0][0].rs === 2 && b.zeilen[0][0].html === 'A' }
  ];
  for (const op of mehr) {
    const e = await operation(t, op.befehl, op.r, op.k);
    const ziel = e.ok && e.nachher && op.soll(e.nachher);
    t.pruefe(op.name + ': Ergebnis', ziel, { ok: e.ok, aktiv: e.aktiv, zeilen: e.nachher && e.nachher.zeilen });
    t.pruefe(op.name + ': Gitter in Ordnung', e.gitter.length === 0, e.gitter);
    t.pruefe(op.name + ': Anzeige vollständig', e.anzeige.every(n => n === e.nachher.spalten.length), e.anzeige);
    t.pruefe(op.name + ': ein Rückgängig-Schritt', e.schritte === 1, e.schritte);
  }

  /* ---------- 4b. Echter Weg: Klick in die Zelle «B2» (Zeile 2, erste sichtbare Zelle), Rechtsklickmenü «Spalte rechts einfügen» ---------- */
  {
    await t.lw(() => window.__u2a.setze(window.__u2a.probe()));
    await t.warte(() => document.querySelector('#lw-seiten table[data-block="u2a-tab"]'));
    const zelle = t.page.locator('#lw-seiten table[data-block="u2a-tab"] tr').nth(2).locator('td').first();
    t.pruefe('Klickweg: Zeile 2 zeigt zuerst «B2»', (await zelle.innerText()).trim() === 'B2', await zelle.innerText());
    await zelle.click();
    await t.warte(() => { var a = LW.editor.auswahl(); return a.inTabelle && a.inTabelle.zeile === 2; });
    await zelle.click({ button: 'right' });
    const eintrag = t.page.getByRole('menuitem', { name: 'Spalte rechts einfügen' });
    await eintrag.waitFor({ timeout: 10000 });
    t.pruefe('Klickweg: Menüeintrag ist nicht gesperrt', !(await eintrag.isDisabled()) && (await eintrag.getAttribute('aria-disabled')) !== 'true');
    await eintrag.click();
    await t.warte(() => { var b = LW.block('u2a-tab').block; return b.spalten.length === 4; });
    const b = await t.lw(() => { var U = window.__u2a, b = U.block(); return { b: b, g: U.gitter(b), anzeige: U.anzeige() }; });
    t.pruefe('Klickweg: neue Spalte rechts von «B2» (Spalte 2), Kopf cs 4', b.b.zeilen[0][0].cs === 4 && b.b.zeilen[2][1].html === 'B2' && b.b.zeilen[2][2].html === '' && b.b.zeilen[2][3].html === 'C2', b.b.zeilen);
    t.pruefe('Klickweg: Gitter und Anzeige in Ordnung', b.g.length === 0 && b.anzeige.every(n => n === 4), b);
    /* Tab in der letzten Zelle hängt eine Zeile an (ausserhalb jeder Verbindung) */
    const letzte = t.page.locator('#lw-seiten table[data-block="u2a-tab"] td').last();
    await letzte.click();
    await t.page.keyboard.press('Tab');
    await t.warte(() => LW.block('u2a-tab').block.zeilen.length === 4);
    const c = await t.lw(() => { var U = window.__u2a, b = U.block(); return { b: b, g: U.gitter(b) }; });
    t.pruefe('Tab in der letzten Zelle: neue Zeile, A behält rs 2, Gitter in Ordnung', c.b.zeilen[1][0].rs === 2 && c.b.zeilen[3].every(x => !x.weg) && c.g.length === 0, c);
  }

  /* ---------- 5. Speichern und neu Laden mit verbundenen Zellen ---------- */
  {
    const e = await operation(t, 'tabelle.spalte-rechts', 1, 1);
    const id = await t.lw(() => LW.zustand.doc.id);
    await t.gespeichert();
    await t.page.reload({ waitUntil: 'load' });
    await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);
    await t.lw(i => LW.oeffne(i), id);
    await t.warte(() => LW.zustand.doc && LW.block('u2a-tab'));
    const geladen = await t.lw(() => JSON.parse(JSON.stringify(LW.block('u2a-tab').block)));
    t.pruefe('Speichern: Tabelle nach dem Neuladen gleich', gleich(geladen, e.nachher), { geladen: geladen.zeilen, vorher: e.nachher.zeilen });
  }
}, 'Tabellen mit verbundenen Zellen (U2a)');

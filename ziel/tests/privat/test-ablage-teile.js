/* Test für src/js/04-ablage.js (Vorschlag A7): Teile an Blockgrenzen der Story, Auto-Fassungen nach Grösse begrenzt, sichtbare Meldung.
   Aufruf: node material-bau/werkzeug/test-ablage-teile.js   Kein Browser: localStorage ist hier ein Speicher im Arbeitsspeicher (mit Grenze). */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
var P = path.resolve(__dirname, '..', '..');
var n = 0;
function ok(b, was) { n++; if (!b) { console.log('FEHLER: ' + was); process.exitCode = 1; throw new Error(was); } }
function gleich(a, b, was) { n++; try { assert.deepStrictEqual(a, b); } catch (e) { console.log('FEHLER: ' + was + ' (erwartet ' + JSON.stringify(b) + ', gemessen ' + JSON.stringify(a) + ')'); process.exitCode = 1; throw e; } }

/* --- Umgebung: Speicher mit Grenze, Ersatz für LW --- */
var speicher = {}, grenze = Infinity, meldungen = [];
function belegt() { return Object.keys(speicher).reduce(function (s, k) { return s + speicher[k].length; }, 0); }
var localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(speicher, k) ? speicher[k] : null; },
  setItem: function (k, v) { var alt = speicher[k] ? speicher[k].length : 0; if (belegt() - alt + v.length > grenze) throw new Error('voll'); speicher[k] = String(v); },
  removeItem: function (k) { delete speicher[k]; }
};
var idZ = 0;
var LW = {
  ablage: {}, zustand: { doc: null }, MODELL_V: 2,
  faehigkeit: function () { return Promise.resolve(null); },
  melde: function () {}, migriere: function (d) { return d; }, migrationNoetig: function () { return false; },
  neueId: function (p) { return p + (++idZ).toString(36) + Math.random().toString(36).slice(2, 5); },
  jetzt: function () { return new Date(Date.UTC(2026, 0, 1) + (++idZ) * 1000).toISOString(); },
  ui: { toast: function (t, art) { meldungen.push({ text: t, art: art }); }, fehler: function (was, e) { meldungen.push({ text: was, art: 'fehler', e: e }); } }
};
var win = { LW: LW }; win.window = win;
var kontext = { window: win, console: { warn: function () {}, error: function () {}, log: console.log }, Promise: Promise, setTimeout: setTimeout, clearTimeout: clearTimeout, Blob: Blob, localStorage: localStorage };
vm.createContext(kontext);
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/04-ablage.js'), 'utf8'), kontext, { filename: '04-ablage.js' });
var A = LW.ablage;

/* --- Testdokumente --- */
var seed = 12345;
function zufall() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function wort() { var s = ''; for (var i = 0, l = 3 + Math.floor(zufall() * 8); i < l; i++) s += String.fromCharCode(97 + Math.floor(zufall() * 26)); return s; }
function absatz(w) { var t = []; for (var i = 0; i < w; i++) t.push(wort()); return t.join(' '); }
function dokument(id, seiten, bloeckeJeSeite) {
  var doc = { v: 2, id: id, titel: 'Test ' + id, art: 'dokument', geaendert: '2026-01-01T00:00:00.000Z', seiten: [], stories: {} }, st = { id: 's1', rahmen: [], bloecke: [] };
  for (var i = 0; i < seiten; i++) {
    doc.seiten.push({ id: 'p' + i, objekte: [{ id: 'o' + i, typ: 'text', x: i, y: 2, text: absatz(60) }] });
    for (var b = 0; b < bloeckeJeSeite; b++) st.bloecke.push({ typ: 'absatz', text: absatz(80 + Math.floor(zufall() * 120)) });
  }
  doc.stories.s1 = st; doc.seitenZahl = seiten;
  return doc;
}
function klon(x) { return JSON.parse(JSON.stringify(x)); }
function leeren() { Object.keys(speicher).forEach(function (k) { delete speicher[k]; }); grenze = Infinity; meldungen.length = 0; }
function teilKeys(id) { return Object.keys(speicher).filter(function (k) { return k.indexOf('lw1:d-' + id + '-g') === 0; }); }

async function main() {
  await A.bereit;
  ok(A.art === 'browser', 'Unterlage ist der Browser-Speicher (Attrappe)');

  /* 1. Zerlegung: Stücke ergeben genau JSON.stringify(doc), auch bei Sonderfällen */
  var D = dokument('d_t1', 150, 6);
  var u = A._einheiten(D);
  ok(u && u.join('') === JSON.stringify(D), 'Stücke zusammen = JSON.stringify (150 Seiten)');
  ok(u.length > 150 + 800, 'die Story ist in Blöcke geteilt (Stücke: ' + u.length + ')');
  var D2 = klon(D); D2.stories.s1.bloecke[3] = undefined; D2.stories.s1.bloecke[4] = { a: undefined, b: 'x"y\n' }; D2.stories.s2 = { id: 's2', bloecke: 'kein Feld' }; D2.stories.s3 = { bloecke: [1] }; D2.stories.s4 = { x: 1, bloecke: [], y: 2 };
  var u2 = A._einheiten(D2); ok(u2 && u2.join('') === JSON.stringify(D2), 'Sonderfälle (undefined, leere Story, Nicht-Feld) bleiben gleich');
  var D3 = { v: 2, id: 'd_t3', seiten: [{ a: 1 }], stories: { s: { bloecke: [{ t: 'a' }, { t: 'b' }, { t: 'c' }] } }, geaendert: 'x' };
  var u3 = A._einheiten(D3); ok(u3 && u3.join('') === JSON.stringify(D3), 'eine Seite, eine Story mit Blöcken');
  var D4 = { v: 2, id: 'd_t4', seiten: [{}, {}], stories: { s: { id: 's', bloecke: [{ t: 1 }, { t: 2 }], rahmen: ['r1'] } }, geaendert: 'x' };
  ok(A._einheiten(D4).join('') === JSON.stringify(D4), 'Story mit Schlüsseln vor und nach den Blöcken');

  /* 2. Speichern und Laden: gleiches Dokument, JSON gleich */
  leeren();
  await A.speichern(D);
  var kopf = JSON.parse(speicher['lw1:d-d_t1']);
  ok(Array.isArray(kopf.tg) && kopf.tg.length === kopf.teile, 'Kopf hat tg mit einem Eintrag je Teil (Teile: ' + kopf.teile + ')');
  var maxLen = 0; teilKeys('d_t1').forEach(function (k) { maxLen = Math.max(maxLen, JSON.parse(speicher[k]).text.length); });
  ok(maxLen <= 150000 && Object.keys(speicher).every(function (k) { return speicher[k].length < 190000 + 100; }), 'kein Teil über der Grenze (längster: ' + maxLen + ')');
  var geladen = await A.laden('d_t1');
  ok(JSON.stringify(geladen) === JSON.stringify(D), 'Laden ergibt dasselbe Dokument (JSON gleich)');

  /* 3. Ein Zeichen am Anfang der Story: höchstens 2 Teile neu (vorher: 6 von 8) */
  var D5 = klon(geladen); D5.stories.s1.bloecke[0].text = 'X' + D5.stories.s1.bloecke[0].text; D5.geaendert = '2026-01-02T00:00:00.000Z';
  await A.speichern(D5);
  var s1 = A.stat.letzte;
  console.log('Teile ' + s1.teile + ', neu geschrieben beim Tippen am Anfang: ' + s1.geschrieben);
  ok(s1.geschrieben <= 2, 'Tippen am Anfang schreibt höchstens 2 Teile (gemessen: ' + s1.geschrieben + ' von ' + s1.teile + ')');
  var D6 = klon(D5); var bl = D6.stories.s1.bloecke; bl[Math.floor(bl.length / 2)].text += ' mitte'; bl[bl.length - 1].text += ' ende'; D6.geaendert = '2026-01-03T00:00:00.000Z';
  await A.speichern(D6);
  ok(A.stat.letzte.geschrieben <= 3, 'Änderung in der Mitte und am Ende: höchstens 3 Teile (gemessen: ' + A.stat.letzte.geschrieben + ')');
  var D7 = klon(D6); D7.seiten[75].objekte[0].text += '!'; D7.geaendert = '2026-01-04T00:00:00.000Z';
  await A.speichern(D7);
  ok(A.stat.letzte.geschrieben <= 2, 'Änderung auf einer Seite: höchstens 2 Teile (gemessen: ' + A.stat.letzte.geschrieben + ')');
  ok(JSON.stringify(await A.laden('d_t1')) === JSON.stringify(D7), 'nach mehreren Speicherungen: Laden = gespeichertes Dokument');
  var k7 = JSON.parse(speicher['lw1:d-d_t1']), erw = []; for (var i = 0; i < k7.teile; i++) erw.push('lw1:d-d_t1-g' + k7.tg[i] + '-t' + i);
  gleich(teilKeys('d_t1').sort(), erw.sort(), 'keine überzähligen Teile');

  /* 4. Alte Köpfe (ohne tg, Teile nach Zeichen unter 'gen') werden gelesen */
  leeren();
  var alt = dokument('d_alt', 30, 4), text = JSON.stringify(alt), stuecke = [];
  for (var p = 0; p < text.length; p += 40000) stuecke.push(text.slice(p, p + 40000));
  stuecke.forEach(function (t, i) { speicher['lw1:d-d_alt-gaaa1-t' + i] = JSON.stringify({ i: i, text: t }); });
  speicher['lw1:d-d_alt'] = JSON.stringify({ v: 2, gen: 'aaa1', teile: stuecke.length, titel: alt.titel, art: alt.art, geaendert: alt.geaendert, seiten: 30 });
  var gAlt = await A.laden('d_alt');
  ok(JSON.stringify(gAlt) === text, 'alter Kopf ohne tg wird gelesen, JSON gleich (' + stuecke.length + ' Teile)');
  gAlt.titel = 'neu'; await A.speichern(gAlt);
  ok(JSON.stringify(await A.laden('d_alt')) === JSON.stringify(gAlt), 'altes Dokument lässt sich neu speichern und wieder laden');
  ok(teilKeys('d_alt').every(function (k) { return k.indexOf('-gaaa1-') < 0; }), 'alte Teile nach dem Umstellen entfernt');
  leeren();
  var D8 = dokument('d_x6', 20, 3), t8 = JSON.stringify(D8), s = 0, m = [];
  [Math.floor(t8.length / 3), Math.floor(t8.length * 2 / 3), t8.length].forEach(function (e, i) { speicher['lw1:d-d_x6-g' + (i ? 'bbb' : 'aaa') + '-t' + i] = JSON.stringify({ i: i, text: t8.slice(s, e) }); m.push(i ? 'bbb' : 'aaa'); s = e; });
  speicher['lw1:d-d_x6'] = JSON.stringify({ v: 2, gen: 'bbb', tg: m, teile: 3, titel: D8.titel, art: D8.art, geaendert: D8.geaendert, seiten: 20 });
  ok(JSON.stringify(await A.laden('d_x6')) === t8, 'Kopf mit tg (Teile verschiedener Generationen) wird gelesen');

  /* 5. Fehler beim Schreiben eines Teils: nichts Halbes bleibt */
  leeren();
  var D9 = dokument('d_f', 40, 4); await A.speichern(D9);
  var vor = Object.keys(speicher).sort().join('|'), D10 = klon(D9); D10.stories.s1.bloecke[0].text += 'Z';
  grenze = belegt() + 5;
  var gescheitert = false; try { await A.speichern(D10); } catch (e) { gescheitert = true; }
  grenze = Infinity;
  ok(gescheitert, 'Speichern scheitert bei vollem Speicher');
  ok(Object.keys(speicher).sort().join('|') === vor, 'nach dem Fehler bleiben keine halben Teile');
  ok(JSON.stringify(await A.laden('d_f')) === JSON.stringify(D9), 'altes Dokument bleibt ganz');

  /* 6. Auto-Fassungen nach Grösse begrenzt (60 Seiten, viele Fassungen) */
  leeren();
  var F = dokument('d_fa', 60, 5), gr = JSON.stringify(F).length;
  await A.speichern(F);
  var benannt = await A.fassungSpeichern('d_fa', 'Meine Fassung', false, F);
  for (var j = 0; j < 12; j++) { F.stories.s1.bloecke[0].text += ' ' + j; await A.fassungSpeichern('d_fa', '', true, F); }
  var fl = await A.fassungen('d_fa'), autos = fl.filter(function (f) { return f.auto; });
  var summe = autos.reduce(function (z, f) { return z + f.zeichen; }, 0);
  console.log('Dokument ' + gr + ' Zeichen; automatische Fassungen: ' + autos.length + ', Summe ' + summe + ' (Grenze ' + 3 * gr + ')');
  ok(summe <= 3 * JSON.stringify(F).length, 'Summe der automatischen Fassungen höchstens 3-mal das Dokument');
  ok(autos.length >= 1 && autos.length <= 3, 'es bleiben 1 bis 3 automatische Fassungen (gemessen: ' + autos.length + ')');
  ok(fl.some(function (f) { return f.fid === benannt && !f.auto; }), 'benannte Fassung bleibt');
  var neueste = autos.slice().sort(function (a, b) { return a.zeit < b.zeit ? 1 : -1; })[0];
  ok(JSON.stringify(await A.fassungLaden('d_fa', neueste.fid)) === JSON.stringify(F), 'neueste automatische Fassung ist ladbar');
  var teileZahl = Object.keys(speicher).filter(function (k) { return k.indexOf('lw1:f-d_fa-') === 0; }).length;
  gleich(teileZahl, fl.reduce(function (z, f) { return z + f.teile; }, 0), 'keine Fassungsteile von gelöschten Fassungen übrig');
  var fl2 = JSON.parse(speicher['lw1:fl-d_fa']); fl2.fassungen.forEach(function (f) { delete f.zeichen; }); speicher['lw1:fl-d_fa'] = JSON.stringify(fl2);
  await A.fassungSpeichern('d_fa', '', true, F);
  var autos2 = (await A.fassungen('d_fa')).filter(function (f) { return f.auto; });
  ok(autos2.length <= 3, 'Einträge ohne Grösse werden geschätzt, die Begrenzung gilt (' + autos2.length + ')');
  /* Obergrenze nach Anzahl bleibt für kleine Dokumente */
  leeren();
  var K = { v: 2, id: 'd_k', titel: 'k', art: 'dokument', geaendert: 'x', seiten: [{}] };
  await A.speichern(K);
  for (var q = 0; q < 25; q++) await A.fassungSpeichern('d_k', '', true, K);
  ok((await A.fassungen('d_k')).filter(function (f) { return f.auto; }).length === 20, 'höchstens 20 automatische Fassungen bleiben (Anzahl)');
  /* Platz schaffen: ein Speicher voller alter Fassungen erholt sich */
  leeren();
  var V = dokument('d_v', 40, 4), grV = JSON.stringify(V).length;
  await A.speichern(V);
  var flv = [];
  for (var r = 0; r < 8; r++) { speicher['lw1:f-d_v-fz' + r + '-t0'] = JSON.stringify({ i: 0, text: JSON.stringify(V) }); flv.push({ fid: 'fz' + r, zeit: '2026-01-0' + (r + 1) + 'T00:00:00.000Z', name: '', auto: true, teile: 1, seiten: 40 }); }
  speicher['lw1:fl-d_v'] = JSON.stringify({ fassungen: flv });
  grenze = belegt() + Math.floor(grV * 0.5);
  var geklappt = true; try { await A.fassungSpeichern('d_v', '', true, V); } catch (e) { geklappt = false; }
  grenze = Infinity;
  ok(geklappt, 'Speicher voller alter Fassungen: die neue Auto-Fassung gelingt, weil alte zuerst weichen');
  ok((await A.fassungen('d_v')).filter(function (f) { return f.auto; }).length <= 3, 'danach höchstens 3 automatische');

  /* 7. Sichtbare Meldung, einmal je Sitzung */
  leeren();
  var M = dokument('d_m', 20, 3); await A.speichern(M);
  grenze = belegt() + 10;
  var f1 = false, f2 = false;
  try { await A.fassungSpeichern('d_m', '', true, M); } catch (e) { f1 = true; }
  try { await A.fassungSpeichern('d_m', '', true, M); } catch (e) { f2 = true; }
  grenze = Infinity;
  ok(f1 && f2, 'die Auto-Fassung scheitert weiterhin mit Fehler für den Aufrufer');
  var fm = meldungen.filter(function (x) { return x.art === 'fehler'; });
  ok(fm.length === 1, 'genau eine Meldung bei zwei gescheiterten Auto-Fassungen (gemessen: ' + fm.length + ')');
  ok(/automatische Fassung/.test(fm[0].text) && /Dokument/.test(fm[0].text), 'Meldung nennt die automatische Fassung: «' + fm[0].text + '»');
  ok(Object.keys(speicher).filter(function (k) { return k.indexOf('lw1:f-d_m-') === 0; }).length === 0, 'gescheiterte Fassung hinterlässt keine Teile');
  meldungen.length = 0; grenze = belegt() + 10;
  try { await A.fassungSpeichern('d_m', 'Ich', false, M); } catch (e) { /* erwartet */ }
  grenze = Infinity;
  ok(meldungen.length === 0, 'benannte Fassung: keine zusätzliche Meldung aus der Ablage');

  console.log(n + ' Prüfungen bestanden');
}
main().catch(function (e) { console.log(e && e.stack || e); process.exitCode = 1; });

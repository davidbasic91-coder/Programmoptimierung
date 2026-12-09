/* test-tabellen-verbunden.js (Runde 2, Paket U2a, UX-09): reine Gitterfunktionen aus src/js/30-tabellen.js (LW.tabellen.gitter), ohne Browser.
   Prüft: die Kriterien der SPEC auf der Probetabelle (Kopfzelle cs 3, Zelle (1,0) rs 2), Tabellen ohne verbundene Zellen genau wie bisher
   (Vergleich mit dem alten splice-Weg), Umrechnung Anzeige-Index <-> Modellspalte und eine Zufallsprüfung: Nach jeder Operation hat jede
   Zeile gleich viele Einträge, jede «weg»-Zelle gehört zu genau einer verbundenen Zelle, kein Inhalt geht verloren ausser in der gelöschten
   Zeile oder Spalte. Befehle, Schreibmarke, Rückgängig und Exporte prüft tests/browser/test-u2a.js.
   Aufruf (in ziel/tests/privat): node test-tabellen-verbunden.js */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed, info) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name + (info !== undefined ? ' — ' + JSON.stringify(info) : '')); } }
function klon(x) { return JSON.parse(JSON.stringify(x)); }

/* 30-tabellen.js mit einem kleinen Ersatz für LW laden (nur, was das Modul beim Laden aufruft) */
var leer = function () {};
var LW = { editor: { rendereSeite: leer, kontext: leer, taste: leer }, ui: { el: leer }, befehl: leer, an: leer, funktionEcht: leer };
var k = { console: console, JSON: JSON, Math: Math, Object: Object, Array: Array, String: String, Number: Number, isFinite: isFinite, parseInt: parseInt };
k.window = k; k.LW = LW; vm.createContext(k);
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '30-tabellen.js'), 'utf8'), k, { filename: '30-tabellen.js' });
var G = LW.tabellen && LW.tabellen.gitter;
pruefe('LW.tabellen.gitter vorhanden', !!G);
if (!G) { console.log('ok ' + ok + ', Fehler ' + fehler); process.exit(1); }

function z(t, cs, rs) { return { html: t, cs: cs || 1, rs: rs || 1 }; }
function W() { return { weg: true }; }
function probe() { return { typ: 'tabelle', kopfzeilen: 1, spalten: [1, 1, 1], zeilen: [[z('Kopf', 3), W(), W()], [z('A', 1, 2), z('B1'), z('C1')], [W(), z('B2'), z('C2')]] }; }

/* Gitterprüfung wie im Browser-Test */
function gitter(b) {
  var n = b.zeilen[0] ? b.zeilen[0].length : 0, R = b.zeilen.length, f = [], dicht = b.zeilen.map(function () { return []; });
  b.zeilen.forEach(function (zz, r) { if (zz.length !== n) f.push('Länge ' + r); });
  b.zeilen.forEach(function (zz, r) {
    zz.forEach(function (c, s) {
      if (!c) { f.push('leer ' + r + ',' + s); return; }
      if (c.weg) return;
      var cs = c.cs || 1, rs = c.rs || 1;
      if (r + rs > R || s + cs > n) f.push('ragt hinaus ' + r + ',' + s);
      for (var i = r; i < Math.min(R, r + rs); i++) for (var j = s; j < Math.min(n, s + cs); j++) {
        if (dicht[i][j]) f.push('doppelt ' + i + ',' + j); dicht[i][j] = true;
        if ((i !== r || j !== s) && !(b.zeilen[i][j] && b.zeilen[i][j].weg)) f.push('nicht weg ' + i + ',' + j);
      }
    });
  });
  b.zeilen.forEach(function (zz, r) { zz.forEach(function (c, s) { if (c && c.weg && !dicht[r][s]) f.push('verwaist ' + r + ',' + s); }); });
  return f;
}
function texte(b) { var t = []; b.zeilen.forEach(function (zz) { zz.forEach(function (c) { if (c && !c.weg && c.html) t.push(c.html); }); }); return t.sort(); }

/* ---------- 1. Kriterien der SPEC ---------- */
var b = probe(); G.spalteEin(b, 2);   // «Spalte rechts einfügen» in Spalte 1
pruefe('Spalte rechts: Kopf cs 4', b.zeilen[0][0].cs === 4, b.zeilen[0]);
pruefe('Spalte rechts: jede Zeile 4 Einträge', b.zeilen.every(function (x) { return x.length === 4; }));
pruefe('Spalte rechts: Gitter', gitter(b).length === 0, gitter(b));
b = probe(); G.spalteWeg(b, 1);
pruefe('Spalte löschen: Kopf cs 2', b.zeilen[0][0].cs === 2);
pruefe('Spalte löschen: jede Zeile 2 Einträge, Gitter', b.zeilen.every(function (x) { return x.length === 2; }) && gitter(b).length === 0, b.zeilen);
b = probe(); G.zeileEin(b, 2);   // «Zeile darunter» in Zeile 1
pruefe('Zeile darunter in Zeile 1: A rs 3', b.zeilen[1][0].rs === 3);
pruefe('Zeile darunter in Zeile 1: neue Zeile weg + normale Zellen', b.zeilen[2][0].weg === true && !b.zeilen[2][1].weg && !b.zeilen[2][2].weg && b.zeilen[2][1].html === '');
b = probe(); G.zeileEin(b, 3);   // «Zeile darunter» in Zeile 2
pruefe('Zeile darunter in Zeile 2: A behält rs 2', b.zeilen[1][0].rs === 2 && b.zeilen.length === 4 && gitter(b).length === 0);
b = probe(); G.zeileWeg(b, 1);
pruefe('Zeile löschen in Zeile 1: A rs 1, steht in Zeile 1, 2 Zeilen', b.zeilen.length === 2 && b.zeilen[1][0].html === 'A' && b.zeilen[1][0].rs === 1 && gitter(b).length === 0, b.zeilen);
b = probe(); G.zeileWeg(b, 0);
pruefe('Zeile löschen in Zeile 0: Kopf weg, A bleibt rs 2', b.zeilen.length === 2 && b.zeilen[0][0].html === 'A' && b.zeilen[0][0].rs === 2 && gitter(b).length === 0);
b = probe(); G.spalteWeg(b, 0);
pruefe('Spalte 0 löschen: A fällt weg, Kopf wandert, cs 2', b.zeilen[0][0].html === 'Kopf' && b.zeilen[0][0].cs === 2 && texte(b).indexOf('A') < 0 && gitter(b).length === 0);

/* ---------- 2. Umrechnung Anzeige <-> Modell ---------- */
b = probe();
pruefe('modellSpalte: Zeile 2, sichtbare Zelle 0 = Spalte 1', G.modellSpalte(b, 2, 0) === 1);
pruefe('modellSpalte: Zeile 1, sichtbare Zelle 2 = Spalte 2', G.modellSpalte(b, 1, 2) === 2);
pruefe('anzeigeOrt: (2,0) ist A in Zeile 1, Zelle 0', JSON.stringify(G.anzeigeOrt(b, 2, 0)) === '{"zeile":1,"spalte":0}');
pruefe('anzeigeOrt: (0,2) ist der Kopf', JSON.stringify(G.anzeigeOrt(b, 0, 2)) === '{"zeile":0,"spalte":0}');
pruefe('anzeigeOrt: (2,2) ist Zelle 1 in Zeile 2', JSON.stringify(G.anzeigeOrt(b, 2, 2)) === '{"zeile":2,"spalte":1}');

/* ---------- 3. Ohne verbundene Zellen: genau wie der bisherige splice-Weg ---------- */
function einfach(R, C) { var zz = []; for (var r = 0; r < R; r++) { var x = []; for (var c = 0; c < C; c++) x.push({ html: r + '/' + c, cs: 1, rs: 1, extra: r * C + c }); zz.push(x); } return { spalten: zz[0].map(function () { return 1; }), zeilen: zz }; }
function neueZ() { return { html: '', cs: 1, rs: 1 }; }
for (var R = 1; R <= 4; R++) for (var C = 1; C <= 4; C++) {
  for (var i = 0; i <= R; i++) {
    var a = einfach(R, C), alt = einfach(R, C); G.zeileEin(a, i);
    var nz = []; for (var q = 0; q < C; q++) nz.push(neueZ()); alt.zeilen.splice(i, 0, nz);
    pruefe('einfach ' + R + 'x' + C + ' Zeile ein ' + i, JSON.stringify(a.zeilen) === JSON.stringify(alt.zeilen));
  }
  for (var j = 0; j <= C; j++) {
    var a2 = einfach(R, C), alt2 = einfach(R, C); G.spalteEin(a2, j);
    alt2.zeilen.forEach(function (x) { x.splice(j, 0, neueZ()); });
    pruefe('einfach ' + R + 'x' + C + ' Spalte ein ' + j, JSON.stringify(a2.zeilen) === JSON.stringify(alt2.zeilen));
  }
  for (var i2 = 0; i2 < R && R > 1; i2++) {
    var a3 = einfach(R, C), alt3 = einfach(R, C); G.zeileWeg(a3, i2); alt3.zeilen.splice(i2, 1);
    pruefe('einfach ' + R + 'x' + C + ' Zeile weg ' + i2, JSON.stringify(a3.zeilen) === JSON.stringify(alt3.zeilen));
  }
  for (var j2 = 0; j2 < C && C > 1; j2++) {
    var a4 = einfach(R, C), alt4 = einfach(R, C); G.spalteWeg(a4, j2); alt4.zeilen.forEach(function (x) { x.splice(j2, 1); });
    pruefe('einfach ' + R + 'x' + C + ' Spalte weg ' + j2, JSON.stringify(a4.zeilen) === JSON.stringify(alt4.zeilen));
  }
}

/* ---------- 4. Zufallsprüfung mit verbundenen Zellen ---------- */
var saat = 12345;
function zufall(n) { saat = (saat * 1103515245 + 12345) % 2147483648; return Math.floor(saat / 2147483648 * n); }
function zufallsTabelle() {
  var R = 1 + zufall(5), C = 1 + zufall(5), g = [], r, c, nr = 0;
  for (r = 0; r < R; r++) { g.push([]); for (c = 0; c < C; c++) g[r].push(null); }
  for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
    if (g[r][c]) continue;
    var cs = 1 + (zufall(3) ? 0 : zufall(C - c)), rs = 1 + (zufall(3) ? 0 : zufall(R - r)), i, j;
    for (j = 1; j < cs; j++) if (g[r][c + j]) { cs = j; break; }
    for (i = 1; i < rs; i++) { var frei = true; for (j = 0; j < cs; j++) if (g[r + i][c + j]) frei = false; if (!frei) { rs = i; break; } }
    g[r][c] = { html: 'x' + (nr++), cs: cs, rs: rs };
    for (i = 0; i < rs; i++) for (j = 0; j < cs; j++) if (i || j) g[r + i][c + j] = { weg: true };
  }
  return { spalten: g[0].map(function () { return 1; }), zeilen: g };
}
var faelle = 0;
for (var n = 0; n < 400; n++) {
  var t0 = zufallsTabelle();
  pruefe('Zufall ' + n + ': Ausgangslage gültig', gitter(t0).length === 0, t0.zeilen);
  var R0 = t0.zeilen.length, C0 = t0.zeilen[0].length, vorher = texte(t0);
  [['zeileEin', R0 + 1], ['spalteEin', C0 + 1], ['zeileWeg', R0], ['spalteWeg', C0]].forEach(function (op) {
    for (var x = 0; x < op[1]; x++) {
      if ((op[0] === 'zeileWeg' && R0 < 2) || (op[0] === 'spalteWeg' && C0 < 2)) continue;
      var tb = klon(t0); G[op[0]](tb, x); faelle++;
      var f = gitter(tb);
      var RR = tb.zeilen.length, CC = tb.zeilen[0].length;
      var groesse = op[0] === 'zeileEin' ? RR === R0 + 1 && CC === C0 : op[0] === 'spalteEin' ? CC === C0 + 1 && RR === R0 : op[0] === 'zeileWeg' ? RR === R0 - 1 && CC === C0 : CC === C0 - 1 && RR === R0;
      pruefe('Zufall ' + n + ' ' + op[0] + ' ' + x + ': Gitter', f.length === 0 && groesse, { f: f, vor: t0.zeilen, nach: tb.zeilen });
      var nachher = texte(tb);
      if (/Ein$/.test(op[0])) pruefe('Zufall ' + n + ' ' + op[0] + ' ' + x + ': aller Inhalt bleibt', JSON.stringify(nachher) === JSON.stringify(vorher));
      else {
        /* Verloren geht nur, was ganz in der gelöschten Zeile oder Spalte lag (Zelle 1 hoch bzw. 1 breit an dieser Stelle) */
        var soll = [];
        t0.zeilen.forEach(function (zz, r) { zz.forEach(function (c, s) {
          if (!c || c.weg) return;
          var weg = op[0] === 'zeileWeg' ? (r === x && (c.rs || 1) === 1) : (s === x && (c.cs || 1) === 1);
          if (!weg) soll.push(c.html);
        }); });
        pruefe('Zufall ' + n + ' ' + op[0] + ' ' + x + ': nur Inhalt der gelöschten Stelle fehlt', JSON.stringify(nachher) === JSON.stringify(soll.sort()), { nachher: nachher, soll: soll });
      }
    }
  });
}
pruefe('Zufallsprüfung hat Fälle', faelle > 1000, faelle);

console.log((fehler ? 'ROT' : 'ok') + ' test-tabellen-verbunden: ' + ok + ' grün, ' + fehler + ' Fehler (' + faelle + ' Zufallsfälle)');
process.exit(fehler ? 1 : 0);

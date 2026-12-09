/* Test der reinen Hilfsfunktionen von 49-lp-frei.js (Runde 6, Übernahme «Frei gestalten»).
   Aufruf: node test-lpfrei.js
   Geprüft: mm-Umrechnung, Farben (rgb/rgba/hex), Verläufe (Farbwahl, harte Streifen), Radien (auch gedreht), Formatvorlagen (Bildung, Namen, Ids),
   Feldnamen und Feldarten, SVG-Farbe, Hash, Inhaltstext von ::before/::after, Bericht. Der DOM-Teil läuft nur im Browser und wird hier nicht geprüft. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var P = path.resolve(__dirname, '..', '..');
var datei = path.join(P, 'src/js/49-lp-frei.js');

var LW = { an: function () {} };
var ctx = vm.createContext({ window: { LW: LW }, Math: Math, JSON: JSON, console: console, String: String, parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN });
vm.runInContext(fs.readFileSync(datei, 'utf8'), ctx, { filename: datei });
var T = LW.lpFrei._t;

var ok = 0, schlecht = 0;
function gleich(a, b, was) {
  var x = JSON.stringify(a), y = JSON.stringify(b);
  if (x === y) { ok++; return; }
  schlecht++; console.log('FEHLER ' + was + '\n  ist:   ' + x + '\n  soll:  ' + y);
}
function wahr(c, was) { if (c) ok++; else { schlecht++; console.log('FEHLER ' + was); } }

/* ---- mm ---- */
gleich(T.mm(96), 25.4, 'mm: 96 px = 25,4 mm');
gleich(T.mm(793.7), 210.0, 'mm: A4-Breite in px ergibt 210 mm');
gleich(T.mm(100, 210 / 800), 26.25, 'mm mit Seitenfaktor');
gleich(T.pt(14.6667), 11, 'pt: 11 pt = 14,667 px');
gleich(T.pt(10), 7.5, 'pt: 10 px = 7,5 pt');

/* ---- Farben ---- */
gleich(T.parseFarbe('rgb(57, 24, 9)'), { hex: '#391809', a: 1 }, 'rgb() -> #RRGGBB');
gleich(T.parseFarbe('rgba(255, 255, 255, 0.14)'), { hex: '#FFFFFF', a: 0.14 }, 'rgba() mit Alpha');
gleich(T.parseFarbe('rgba(0, 0, 0, 0)'), { hex: '#000000', a: 0 }, 'rgba() ganz durchsichtig');
gleich(T.parseFarbe('rgb(0 128 255 / 50%)'), { hex: '#0080FF', a: 0.5 }, 'rgb() in Leerzeichen-Schreibweise');
gleich(T.parseFarbe('transparent'), { hex: '#000000', a: 0 }, 'transparent');
gleich(T.parseFarbe('#abc'), { hex: '#AABBCC', a: 1 }, '#abc');
gleich(T.parseFarbe('#8b4303'), { hex: '#8B4303', a: 1 }, '#8b4303');
gleich(T.parseFarbe('color(srgb 1 0 0)'), { hex: '#FF0000', a: 1 }, 'color(srgb)');
gleich(T.parseFarbe('quatsch'), null, 'unbekannte Farbe');
gleich(T.hexAusRgb(300, -5, 7.6), '#FF0008', 'hexAusRgb klemmt und rundet');

/* ---- Verläufe ---- */
var v = T.verlauf('linear-gradient(100deg, rgb(57, 24, 9), rgb(90, 61, 41))');
gleich([v.art, v.farben.length, v.gewaehlt.hex], ['linear', 2, '#391809'], 'Verlauf: bei 2 Farben die erste');
v = T.verlauf('linear-gradient(90deg, rgb(1, 1, 1), rgb(2, 2, 2), rgb(3, 3, 3))');
gleich(v.gewaehlt.hex, '#020202', 'Verlauf: bei 3 Farben die mittlere');
v = T.verlauf('linear-gradient(rgba(255, 252, 248, 0) 0%, rgba(255, 252, 248, 0.96) 38%)');
gleich([v.gewaehlt.hex, v.gewaehlt.a], ['#FFFCF8', 0.96], 'Verlauf: durchsichtige erste Farbe wird übersprungen');
gleich(T.verlauf('repeating-linear-gradient(rgb(255, 255, 255), rgb(255, 255, 255) 28px, rgb(232, 222, 214) 28px)').art, 'repeating', 'Verlauf: Linienpapier ist repeating');
gleich(T.verlauf('none'), null, 'Verlauf: none');
var streifen = T.harteStreifen('linear-gradient(90deg, rgb(185, 146, 104) 0%, rgb(185, 146, 104) 35%, rgba(255, 255, 255, 0.14) 35%, rgba(255, 255, 255, 0.14) 100%)', 400);
gleich(streifen.map(function (s) { return [s.von, s.bis, s.farbe.hex]; }), [[0, 0.35, '#B99268'], [0.35, 1, '#FFFFFF']], 'harte Streifen (Fortschrittsbalken)');
streifen = T.harteStreifen('linear-gradient(90deg, rgb(185, 146, 104) 0px, rgb(185, 146, 104) 140px, rgba(255, 255, 255, 0.14) 140px, rgba(255, 255, 255, 0.14) 400px)', 400);
gleich(streifen[0].bis, 0.35, 'harte Streifen mit px-Stellen');
gleich(T.harteStreifen('linear-gradient(90deg, rgb(0, 0, 0) 0%, rgb(255, 255, 255) 100%)', 400), null, 'weicher Verlauf ist kein Streifen');
gleich(T.harteStreifen('linear-gradient(180deg, rgb(0, 0, 0) 0%, rgb(0, 0, 0) 50%, rgb(255, 255, 255) 50%)', 400), null, 'senkrechter Verlauf wird nicht zerlegt');

/* ---- Rand und Radius ---- */
gleich(T.strichart('dashed'), 'gestrichelt', 'Strichart dashed');
gleich(T.strichart('dotted'), 'gepunktet', 'Strichart dotted');
gleich(T.strichart('solid'), 'voll', 'Strichart solid');
gleich(T.strichart('none'), null, 'Strichart none');
gleich(T.eckePx('8px', 100, 50), 8, 'Ecke 8px');
gleich(T.eckePx('50%', 27, 27), 13.5, 'Ecke 50 % beim Kreis');
gleich(T.eckePx('50%', 200, 20), 10, 'Ecke 50 % beim Balken wird auf die halbe Höhe begrenzt');
gleich(T.eckePx('40px', 100, 20), 10, 'Ecke grösser als halbe Höhe wird begrenzt');
gleich(T.radiusMm([8, 8, 8, 8], 25.4 / 96), 2.12, 'Radius gleich: eine Zahl in mm');
gleich(T.radiusMm([0, 9.6, 9.6, 0], 25.4 / 96), [0, 2.54, 2.54, 0], 'Radius einseitig: vier Werte in mm');
gleich(T.radiusMm([0, 0, 0, 0], 1), null, 'Radius 0: keiner');
/* Daumenreiter: Ecken rechts rund (oR, uR), senkrechter Text mit rotate(180), Rahmen um -90 gedreht */
var lokal = [0, 8, 8, 0];
var sichtbar = T.radienDrehen(lokal, 180), rahmen = T.radienDrehen(sichtbar, 90);
gleich(sichtbar, [8, 0, 0, 8], 'Radien: um 180 Grad gedreht sind die Ecken links rund');
gleich(rahmen, [8, 8, 0, 0], 'Radien: Rahmen mit -90 Grad hat die runden Ecken oben, nach der Drehung also links');
gleich(T.radienDrehen([1, 2, 3, 4], 90), [4, 1, 2, 3], 'Radien: 90 Grad im Uhrzeigersinn');
gleich(T.radienDrehen([1, 2, 3, 4], -90), [2, 3, 4, 1], 'Radien: -90 Grad');
gleich(T.normGrad(270), -90, 'Winkel 270 -> -90');
gleich(T.normGrad(-180), 180, 'Winkel -180 -> 180');
gleich(T.normGrad(450), 90, 'Winkel 450 -> 90');

gleich(T.schatten('rgba(44, 38, 30, 0.15) 0px 4px 18px 0px'), { farbe: '#2C261E', a: 0.15, x: 0, y: 4, blur: 18, spread: 0 }, 'Schatten lesen');
gleich(T.schatten('none'), null, 'kein Schatten'); gleich(T.schatten('rgb(0, 0, 0) 0px 0px 0px 1.5px inset'), null, 'Innenschatten wird ignoriert');
gleich(T.schatten('rgba(0, 0, 0, 0.2) 1px 2px 3px 4px, rgb(1, 1, 1) 9px 9px 9px').spread, 4, 'nur der erste Schatten zählt');

/* ---- Schrift ---- */
gleich(T.ausrichtung('center'), 'mitte', 'text-align center'); gleich(T.ausrichtung('right'), 'rechts', 'text-align right');
gleich(T.ausrichtung('justify'), 'block', 'text-align justify'); gleich(T.ausrichtung('start'), null, 'text-align start');
gleich(T.zeilenhoehe(20.8, 14.667), 1.42, 'Zeilenhöhe als Faktor'); gleich(T.zeilenhoehe(NaN, 14), 1.2, 'Zeilenhöhe normal');
gleich(T.zeilenhoehe(40, 14), 2.5, 'Zeilenhöhe nach oben begrenzt'); gleich(T.zeilenhoehe(10, 14), 1, 'Zeilenhöhe nach unten begrenzt');
gleich(T.laufweitePt(1.6), 1.2, 'Laufweite px -> pt'); gleich(T.laufweitePt(NaN), 0, 'Laufweite normal');
gleich(T.gewicht('800'), 800, 'Gewicht 800'); gleich(T.gewicht('bold'), 700, 'Gewicht bold');
gleich(T.familie('"Century Gothic", Questrial, sans-serif'), 'Century Gothic', 'Schriftfamilie');

/* ---- Formatvorlagen ---- */
function st(g, extra) {
  var o = { schrift: 'Century Gothic', groesse: g, fett: false, kursiv: false, farbe: '#2C261E', zeilenhoehe: 1.42, laufweite: 0, versal: false };
  Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
var sm = T.neuerSammler(), blk = [];
function reg(stil, label, anz) { for (var i = 0; i < anz; i++) { var b = { id: 'b' + blk.length, vorlage: '' }; blk.push(b); sm.reg(b, stil, label); } }
reg(st(11), 'tag:p', 10);
reg(st(24, { fett: true, zeilenhoehe: 1.15, farbe: '#391809' }), 'tag:h1', 4);
reg(st(24, { fett: true, zeilenhoehe: 1.15, farbe: '#391809' }), 'tag:span', 1);   // gleiche Kombination: eine Vorlage
reg(st(9, { laufweite: 1.2, versal: true, fett: true }), 'cls:over', 3);
reg(st(9), 'tag:td', 2);
reg(st(11, { farbe: '#8B4303' }), 'tag:p', 1);       // gleicher Name wie «Fliesstext»: braucht Zusatz
reg(st(18), 'tag:div', 1);                           // nur allgemeine Etikette: Ersatzname nach Grösse
var fert = sm.fertig();
gleich(fert.anzahl, 6, 'Vorlagen: 6 verschiedene Kombinationen');
gleich(fert.wiederkehrend, 3, 'Vorlagen: 3 mit mindestens 3 Verwendungen');
gleich(fert.selten, 3, 'Vorlagen: 3 seltene');
var namen = Object.keys(fert.vorlagen).map(function (k) { return fert.vorlagen[k].name; });
gleich(namen.length, new Set(namen).size, 'Vorlagen: Namen eindeutig');
wahr(Object.keys(fert.vorlagen).every(function (k) { return /^lp-[a-z0-9-]+$/.test(k) && fert.vorlagen[k].id === k; }), 'Vorlagen: Ids beginnen mit lp- und sind ASCII');
wahr(namen.indexOf('Fliesstext') >= 0 && namen.indexOf('Seitentitel') >= 0 && namen.indexOf('Vorzeile') >= 0 && namen.indexOf('Tabellentext') >= 0, 'Vorlagen: sprechende Namen aus Tag und Klasse');
wahr(namen.indexOf('Fliesstext 11 pt') >= 0, 'Vorlagen: gleicher Name bekommt die Grösse als Zusatz (' + namen.join(' | ') + ')');
wahr(namen.indexOf('Titel') >= 0, 'Vorlagen: Ersatzname nach Grösse (18 pt = Titel)');
gleich(blk[0].vorlage, blk[9].vorlage, 'Vorlagen: gleiche Absätze haben dieselbe Vorlage');
wahr(blk[0].vorlage !== blk[10].vorlage, 'Vorlagen: andere Absätze eine andere');
gleich(blk[10].vorlage, blk[14].vorlage, 'Vorlagen: Kombination aus h1 und span ist dieselbe Vorlage');
var vz = fert.vorlagen[blk[14 + 1].vorlage];
gleich([vz.versal, vz.laufweite, vz.groesse], ['gross', 1.2, 9], 'Vorlage mit Grossschrift und Laufweite');
gleich([fert.vorlagen[blk[10].vorlage].ebene, fert.vorlagen[blk[0].vorlage].ebene], [1, 0], 'Überschriften-Ebene: h1 = 1, Fliesstext = 0');
gleich(fert.vorlagen[blk[0].vorlage].davor + fert.vorlagen[blk[0].vorlage].danach, 0, 'Vorlage ohne Abstand davor und danach');

/* ---- Feldnamen ---- */
var belegt = {};
gleich(T.seitenKey('t1e', 0, belegt), 't1e', 'Seitenkennung');
gleich(T.seitenKey('t1e', 1, belegt), 't1e_2', 'doppelte Seitenkennung wird eindeutig');
gleich(T.seitenKey('', 4, belegt), 's5', 'Seite ohne id');
gleich(T.seitenKey('T-1 Ä', 5, belegt), 't_1', 'Seitenkennung nur a-z, 0-9, _');
var fn = {};
gleich([T.feldName('t1e', 'tf', fn), T.feldName('t1e', 'tf', fn), T.feldName('t1e', 'cb', fn), T.feldName('t1f', 'tf', fn)], ['t1e_tf1', 't1e_tf2', 't1e_cb1', 't1f_tf1'], 'Feldnamen fortlaufend je Seite und Kürzel');
gleich(T.feldArt('textarea', null, 40), 'mehrzeilig', 'textarea hoch = mehrzeilig');
gleich(T.feldArt('textarea', null, 8.5), 'text', 'textarea niedrig = einzeilig');
gleich(T.feldArt('textarea', null, 12), 'text', 'textarea unter 14 mm = einzeilig');
gleich(T.feldArt('input', 'checkbox', 6), 'ankreuz', 'checkbox = ankreuz');
gleich(T.feldArt('input', 'radio', 6), 'auswahl', 'radio = auswahl');
gleich(T.feldArt('input', 'file', 6), null, 'file ist kein Feld');
gleich([T.feldZeilen(3), T.feldZeilen(21), T.feldZeilen(46), T.feldZeilen(200)], [2, 3, 6, 12], 'Zeilenzahl aus der Höhe (2 bis 12)');

/* ---- SVG, Hash, Text ---- */
gleich(T.svgMitFarbe('<svg stroke="currentColor" fill="none"><path stroke="currentcolor"/></svg>', '#8B4303'), '<svg stroke="#8B4303" fill="none"><path stroke="#8B4303"/></svg>', 'currentColor wird ersetzt');
wahr(T.hash('abc') === T.hash('abc') && T.hash('abc') !== T.hash('abd') && T.hash('x').length > 3, 'Hash stabil und unterscheidend');
gleich(T.esc('a<b>&"c'), 'a&lt;b&gt;&amp;"c', 'HTML-Zeichen maskieren');
gleich(T.inhaltText('"➜"').text, '➜', 'content mit Zeichen');
gleich(T.inhaltText('"\\2022 a"').text, '•a', 'content mit CSS-Escape (das Leerzeichen nach dem Code gehört dazu)');
gleich(T.inhaltText('counter(s)', function (n) { return n === 's' ? 3 : '?'; }).text, '3', 'content mit counter()');
gleich(T.inhaltText('attr(data-x)', null, function (a) { return a === 'data-x' ? 'W' : ''; }).text, 'W', 'content mit attr()');
gleich(T.inhaltText('""'), { text: '', ok: true, leer: false }, 'content leer (Fläche)');
gleich(T.inhaltText('none').leer, true, 'content none');
gleich(T.inhaltText('url("x.png")').ok, false, 'content mit Bild nicht ok');

/* ---- Bericht ---- */
var b = T.neuerBericht();
b.seiten = 115; b.rahmen = { gesamt: 20000, text: 18000, bild: 1500, form: 500 }; b.flaechen = 3000; b.felder = { mehrzeilig: 200, text: 55, ankreuz: 64, auswahl: 137, gruppen: 41 };
b.formatvorlagen = { anzahl: 40, wiederkehrend: 30, selten: 10 }; b.schrift.century = true;
T.zaehle(b.uebersprungen, 'Schatten (box-shadow)', '<div.opener>'); T.zaehle(b.uebersprungen, 'Schatten (box-shadow)', '<div.x>');
T.zaehle(b.vereinfacht, 'Verlauf (linear) als Einzelfarbe', '<div.band>');
var z = T.berichtZeilen(b), txt = T.textBericht(b);
wahr(z.length >= 10 && z.every(function (x) { return x.art === 'ok' || x.art === 'hinweis'; }), 'Bericht: Zeilen mit art ok/hinweis');
wahr(/115 Seiten/.test(txt) && /Schatten \(box-shadow\) \(2x, z\. B\. <div\.opener>\)/.test(txt), 'Bericht nennt Seiten und übersprungene Gründe mit Anzahl (' + txt.split('\n').filter(function (l) { return /Schatten/.test(l); }) + ')');
wahr(/^⚠ Vereinfacht: Verlauf/m.test(txt), 'Bericht: Vereinfachtes mit Warnzeichen');
b.schrift.century = false;
wahr(/Century Gothic des Werkzeugs liess sich nicht laden/.test(T.textBericht(b)), 'Bericht: warnt, wenn die Schrift fehlt');

console.log((schlecht ? 'FEHLER: ' + schlecht + ' von ' + (ok + schlecht) : 'Alles in Ordnung (' + ok + ' Prüfungen bestanden)'));
process.exit(schlecht ? 1 : 0);

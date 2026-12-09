/* test-einfuegen-teilen.js: A13 – riesige Absätze beim Einfügen an Satzgrenzen teilen (E._teileLangenAbsatz in 10-editor.js), reine Rechnung ohne Browser.
   Holt den Abschnitt zwischen den Marken «TEIL-ANFANG» und «TEIL-ENDE» aus dem Quelltext.
   Aufruf: node material-bau/werkzeug/test-einfuegen-teilen.js */
'use strict';
var fs = require('fs'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var src = fs.readFileSync(path.join(P, 'src', 'js', '10-editor.js'), 'utf8');
function hole(marke) {
  var a = src.indexOf('/* ' + marke + '-ANFANG'), b = src.indexOf('/* ' + marke + '-ENDE');
  if (a < 0 || b < 0) return null;
  var E = {}; new Function('E', src.slice(a, b))(E); return E;
}
var E = hole('TEIL') || {};
var T = E._teileLangenAbsatz;
pruefe('E._teileLangenAbsatz vorhanden', typeof T === 'function');
if (typeof T === 'function') {
  var text = function (h) { return h.replace(/<[^>]*>/g, ''); };
  var ausgeglichen = function (s) { var st = [], re = /<(\/?)([a-z0-9]+)[^>]*>/gi, m; while ((m = re.exec(s))) { if (/^(br|img|hr)$/i.test(m[2])) continue; if (m[1]) { if (st.pop() !== m[2].toLowerCase()) return false; } else st.push(m[2].toLowerCase()); } return st.length === 0; };
  gleich('kurzer Absatz bleibt', T('Hallo Welt. Zweiter Satz.'), ['Hallo Welt. Zweiter Satz.']);
  var mitte = new Array(2001).join('Abcdefg. ');   // 18 000 Zeichen: unter der Grenze
  gleich('18 000 Zeichen bleiben ganz', T(mitte).length, 1);
  /* reiner Text, Sätze */
  var satz = 'Das ist ein Satz mit Inhalt. ', gross = new Array(Math.ceil(400000 / satz.length) + 1).join(satz).replace(/\s+$/, '');
  var t0 = Date.now(), teile = T(gross), dauer = Date.now() - t0;
  pruefe('400 000 Zeichen: schnell (' + dauer + ' ms)', dauer < 1000);
  pruefe('alle Stücke höchstens 5 000 Zeichen', teile.every(function (s) { return s.length <= 5000; }));
  pruefe('Stücke nicht winzig (> 2 500, ausser letztes)', teile.slice(0, -1).every(function (s) { return s.length > 2500; }));
  gleich('Text bleibt vollständig', teile.join(''), gross);
  pruefe('Teilung an Satzenden', teile.slice(0, -1).every(function (s) { return /\. $/.test(s); }));
  /* Ausrufe- und Fragezeichen */
  var gemischt = new Array(1500).join('Was ist das? Ein Test! Und weiter. ');
  var g = T(gemischt);
  pruefe('? ! . als Grenze', g.length > 1 && g.slice(0, -1).every(function (s) { return /[.!?] $/.test(s); }) && g.join('') === gemischt);
  /* keine Satzzeichen: Leerzeichen */
  var woerter = new Array(8001).join('wort ');   // 40 000
  var w = T(woerter);
  pruefe('ohne Satzzeichen: an Leerzeichen, vollständig, <= 5000', w.length > 1 && w.every(function (s) { return s.length <= 5000; }) && w.join('') === woerter && w.slice(0, -1).every(function (s) { return / $/.test(s); }));
  /* ein einziges riesiges Wort: harter Schnitt, nichts geht verloren */
  var wurm = new Array(30001).join('x');
  var wu = T(wurm);
  pruefe('ein Wort ohne Lücke: hart geteilt, vollständig, <= 5000', wu.length >= 6 && wu.join('') === wurm && wu.every(function (s) { return s.length <= 5000; }));
  /* HTML: Format bleibt, Tags je Stück ausgeglichen */
  var fett = '<b>' + new Array(1200).join('Fetter Satz hier. ') + '</b> und <i>kursiv <span style="color:red">und rot ' + new Array(600).join('Noch ein Satz. ') + '</span></i> Schluss.';
  var h = T(fett);
  pruefe('HTML: mehrere Stücke', h.length > 2);
  pruefe('HTML: jedes Stück ausgeglichen', h.every(ausgeglichen));
  pruefe('HTML: Text vollständig', text(h.join('')) === text(fett));
  pruefe('HTML: Stücke höchstens 5 000 Textzeichen', h.every(function (s) { return text(s).length <= 5000; }));
  pruefe('HTML: Fett setzt sich im zweiten Stück fort', /^<b>/.test(h[1]));
  pruefe('HTML: Stil bleibt erhalten', h.some(function (s) { return /^<i><span style="color:red">/.test(s); }));
  /* br bleibt, Entities heil */
  var br = new Array(900).join('Zeile eins.<br>Zeile &amp; zwei. ');
  var b = T(br);
  pruefe('br und Entity: ausgeglichen, vollständig', b.length > 1 && b.every(ausgeglichen) && text(b.join('')) === text(br) && b.every(function (s) { return !/&[a-z]*$/.test(s) && !/^[a-z]*;/.test(s); }));
  var ent = new Array(30001).join('&amp;');   // Entities ohne Lücke: nie mitten in «&amp;» schneiden
  var en = T(ent);
  pruefe('Entities ohne Lücke: nie mitten geschnitten', en.length > 1 && en.join('') === ent && en.every(function (s) { return /^(&amp;)+$/.test(s); }));
  /* Grenze: knapp über 20 000 wird geteilt */
  gleich('über 20 000 Zeichen werden geteilt', T(new Array(2223).join('abcdefgh. ')).length > 1, true);
}
/* A17: Titel der Tipp-Schritte «Tippen: ‹erste Wörter›» (E._tippTitel) */
var E2 = hole('TITEL') || {}, TT = E2._tippTitel;
pruefe('E._tippTitel vorhanden', typeof TT === 'function');
if (typeof TT === 'function') {
  gleich('leer: nur «Tippen»', [TT(''), TT('   '), TT(null), TT(undefined)], ['Tippen', 'Tippen', 'Tippen', 'Tippen']);
  gleich('ein Wort', TT('Hallo'), 'Tippen: ‹Hallo›');
  gleich('drei Wörter, nichts übrig', TT('Das ist gut'), 'Tippen: ‹Das ist gut›');
  gleich('mehr als drei Wörter: gekürzt mit …', TT('Das ist ein langer Satz'), 'Tippen: ‹Das ist ein…›');
  gleich('Leerraum und Umbrüche werden zusammengefasst', TT('  Das \n ist\u00a0gut  '), 'Tippen: ‹Das ist gut›');
  gleich('zu lang: höchstens 24 Zeichen mit …', TT('Donaudampfschifffahrtsgesellschaft Kapitän'), 'Tippen: ‹Donaudampfschifffahrtsg…›');
  pruefe('immer höchstens 24 Zeichen in ‹…›', ['Ein sehr langes Wort hier', 'Abcdefghijklmnopqrstuvwxyz', 'aa bb cc dd', 'Internationalisierung Kaffee Tee'].every(function (t) { return TT(t).replace(/^Tippen: ‹|›$/g, '').length <= 24; }));
  gleich('spitze Klammer und &-Zeichen bleiben Text', TT('a < b & c'), 'Tippen: ‹a < b…›');
}
console.log((ok + fehler) + ' Prüfungen, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);

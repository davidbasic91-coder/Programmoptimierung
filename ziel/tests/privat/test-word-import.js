/* test-word-import.js: Test X-01c, Word-Import: Zuordnung der Word-Stile, nur benutzte Stile plus basedOn-Kette werden Vorlagen, Umbruchregeln der Vorlage,
   Folgevorlage, Seitenschätzung, Nummerierungen (numbering.xml: Formate, Definitionen, Neu beginnen). Aufruf: node material-bau/werkzeug/test-word-import.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Lädt src/js/00-kern.js, 06-modell.js, 06b-story.js, 06c-kaskade.js, 10d-fluss.js (LW.umbruch) und 44-import-word.js ohne Browser.
   NICHT geprüft (braucht DOM und mammoth, gemessen im Browser): styles.xml und document.xml lesen, Marker, Abschnitte, Textfelder, Bericht. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout, clearTimeout: clearTimeout };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js', '10d-fluss.js'].forEach(function (f) {
  var p = path.join(P, 'src', 'js', f);
  if (fs.existsSync(p)) try { vm.runInContext(fs.readFileSync(p, 'utf8'), kontext, { filename: f }); } catch (e) { console.log('Laden ' + f + ': ' + e.message); }
});
var LW = kontext.LW;
LW.ui = LW.ui || {}; LW.ui.el = function () { return {}; }; LW.befehl = LW.befehl || function () {}; LW.funktionEcht = LW.funktionEcht || function () {}; LW.ladeSkript = LW.ladeSkript || function () { return Promise.resolve(); };
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '44-import-word.js'), 'utf8'), kontext, { filename: '44-import-word.js' });
var W = LW.wordImport, T = W._t;
pruefe('Rückweg LW.wordImport.alt vorhanden, Vorgabe false', W.alt === false);
pruefe('Prüffunktionen vorhanden', !!T && typeof T.stileZuordnen === 'function');

/* ---------- Stiltabelle von Hand (so, wie stileLesen sie aus styles.xml baut) ---------- */
var n = 0;
function stil(id, name, typ, extra) { var s = { idx: n++, id: id, name: name, typ: typ || 'paragraph', basedOn: null, next: null, standard: false, p: {}, r: {}, ziel: null, eingebaut: false }; Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; }); return s; }
var liste = [
  stil('Normal', 'Normal', 'paragraph', { standard: true }),
  stil('Heading1', 'heading 1'), stil('Heading2', 'Heading 2'), stil('Titel', 'Titel'), stil('Heading5', 'heading 5'),
  stil('Merksatz', 'Merksatz', 'paragraph', { basedOn: 'Normal', next: 'Normal', r: { fett: true, farbe: '#C62828' }, p: { kn: true } }),
  stil('MerksatzKlein', 'Merksatz klein', 'paragraph', { basedOn: 'Merksatz', next: 'Merksatz', r: { groesse: 9 } }),
  stil('Kapitel', 'Kapitel', 'paragraph', { basedOn: 'Heading1', next: 'Normal', p: { pb: true, ebene: 1, davor: 24 } }),
  stil('Ungenutzt', 'Ungenutzt', 'paragraph', { basedOn: 'Normal', r: { groesse: 14 } }),
  stil('Ungenutzt2', 'Ungenutzt 2', 'paragraph', { basedOn: 'Ungenutzt' }),
  stil('Listenabsatz', 'List Paragraph'), stil('Verz1', 'toc 1'), stil('Beschr', 'Caption'),
  stil('Hinweis', 'Hinweis'), stil('Merksatz2', 'Merksatz!', 'paragraph', { basedOn: 'Normal' }),
  stil('Markiert', 'Markiert', 'character', { r: { kursiv: true, farbe: '#1565C0' } }),
  stil('Markiert2', 'Markiert stark', 'character', { basedOn: 'Markiert', r: { fett: true } }),
  stil('Hyperlink', 'Hyperlink', 'character'), stil('Betont', 'Betont', 'character'), stil('UngenutztZ', 'Ungenutzt Zeichen', 'character', { r: { fett: true } })
];
var stile = { liste: liste, nachId: {} }; liste.forEach(function (s) { stile.nachId[s.id] = s; });
T.stileZuordnen(stile);
function ziel(id) { return stile.nachId[id].ziel; }
gleich('Normal -> standard', ziel('Normal'), 'standard');
gleich('heading 1 -> u1', ziel('Heading1'), 'u1');
gleich('Heading 2 -> u2', ziel('Heading2'), 'u2');
gleich('Titel -> titel', ziel('Titel'), 'titel');
gleich('heading 5 -> u3 (wie bisher h5)', ziel('Heading5'), 'u3');
pruefe('Überschrift/Titel/Normal sind «eingebaut» (kein Marker, keine neue Vorlage)', ['Normal', 'Heading1', 'Titel', 'Heading5'].every(function (k) { return stile.nachId[k].eingebaut; }));
gleich('List Paragraph -> standard (Liste gibt das Werkzeug vor)', ziel('Listenabsatz'), 'standard');
gleich('toc 1 -> standard (mammoth-Klasse)', ziel('Verz1'), 'standard');
gleich('Caption -> standard (mammoth-Klasse)', ziel('Beschr'), 'standard');
gleich('Name «Hinweis» -> vorhandene Vorlage hinweis', ziel('Hinweis'), 'hinweis');
pruefe('hinweis ist keine neue Vorlage', stile.nachId.Hinweis.vorhanden === true && !stile.nachId.Hinweis.eigen);
gleich('eigener Stil «Merksatz» -> Id merksatz', ziel('Merksatz'), 'merksatz');
gleich('«Merksatz klein» -> merksatz-klein', ziel('MerksatzKlein'), 'merksatz-klein');
gleich('«Merksatz!» -> merksatz-2 (Id schon vergeben)', ziel('Merksatz2') === 'merksatz-2' || ziel('Merksatz2') === 'merksatz-1' ? 'ok' : ziel('Merksatz2'), 'ok');
gleich('Zeichenstil «Markiert» -> z-markiert', ziel('Markiert'), 'z-markiert');
gleich('«Betont» -> eingebaute Zeichenvorlage z-betont', ziel('Betont'), 'z-betont');
pruefe('Hyperlink bekommt keine Vorlage', ziel('Hyperlink') === null && stile.nachId.Hyperlink.eingebaut);
gleich('slug: Umlaute und Sonderzeichen', T.slug('Überschrift Größe/Ä'), 'ueberschrift-groesse-ae');
gleich('slug: leer', T.slug('***'), 's');

/* ---------- Vorlagen bauen: nur benutzte plus basedOn-Kette ---------- */
var d = LW.neuesDokument('T', 'dokument');
var vorher = Object.keys(d.vorlagen).length;
var neu = T.vorlagenBauen(d, stile, { merksatz: 1, 'merksatz-klein': 1, kapitel: 1, standard: 1, u1: 1 }, { 'z-markiert-stark': 1 });
gleich('neue Absatzvorlagen (Namen)', neu.absatz.slice().sort(), ['Kapitel', 'Merksatz', 'Merksatz klein']);
gleich('neue Zeichenvorlagen: benutzte plus Basis', neu.zeichen.slice().sort(), ['Markiert', 'Markiert stark']);
pruefe('unbenutzte Stile sind NICHT in doc.vorlagen', !d.vorlagen.ungenutzt && !d.vorlagen['ungenutzt-2'] && !d.vorlagen['ungenutzt-zeichen']);
gleich('Zahl der Vorlagen: Standard + 3 Absatz + 2 Zeichen', Object.keys(d.vorlagen).length, vorher + 5);
gleich('merksatz: basis standard, fett, Farbe', [d.vorlagen.merksatz.basis, d.vorlagen.merksatz.fett, d.vorlagen.merksatz.farbe, d.vorlagen.merksatz.fest], ['standard', true, '#C62828', false]);
gleich('merksatz-klein: basis merksatz, Grösse 9', [d.vorlagen['merksatz-klein'].basis, d.vorlagen['merksatz-klein'].groesse], ['merksatz', 9]);
gleich('Kaskade: merksatz-klein ist fett (geerbt) und 9 pt', [LW.vorlageWerte(d, 'merksatz-klein').fett, LW.vorlageWerte(d, 'merksatz-klein').groesse], [true, 9]);
gleich('Folge: merksatz -> standard, merksatz-klein -> merksatz', [d.vorlagen.merksatz.folge, d.vorlagen['merksatz-klein'].folge], ['standard', 'merksatz']);
gleich('Umbruchregel keepNext an merksatz', d.vorlagen.merksatz.umbruch, { keepNext: true });
pruefe('merksatz-klein erbt keepNext (LW.umbruch)', LW.umbruch(d, { vorlage: 'merksatz-klein' }).keepNext === true);
gleich('kapitel: basis u1 (eingebaut), Umbruchregeln von u1 geerbt und Seitenumbruch davor', [d.vorlagen.kapitel.basis, d.vorlagen.kapitel.umbruch], ['u1', { keepNext: true, keepLines: true, seiteVorher: true }]);
gleich('kapitel: Ebene 1, davor 24', [d.vorlagen.kapitel.ebene, d.vorlagen.kapitel.davor], [1, 24]);
gleich('z-markiert-stark: basis z-markiert, fett; Art zeichen', [d.vorlagen['z-markiert-stark'].basis, d.vorlagen['z-markiert-stark'].fett, d.vorlagen['z-markiert-stark'].art], ['z-markiert', true, 'zeichen']);
gleich('z-markiert: kursiv, Farbe', [d.vorlagen['z-markiert'].kursiv, d.vorlagen['z-markiert'].farbe], [true, '#1565C0']);
pruefe('alle neuen Basen gleicher Art (Kaskade erlaubt sie)', LW.vorlageBasisMoeglich(d, 'merksatz-klein', 'merksatz') && LW.vorlageBasisMoeglich(d, 'z-markiert-stark', 'z-markiert'));
var zweit = T.vorlagenBauen(LW.neuesDokument('T2', 'dokument'), stile, {}, {});
gleich('nichts benutzt: nichts neu', zweit, { absatz: [], zeichen: [] });

/* ---------- Seitenschätzung (für Dokumente über 45 Seiten) ---------- */
LW.textAus = function (h) { return String(h).replace(/<[^>]*>/g, ''); };   // im Browser rechnet LW.textAus mit dem DOM
var haupt = { b: 165, h: 257 }, bl = [];
for (var i = 0; i < 200; i++) bl.push({ typ: 'absatz', html: new Array(3000).join('x') });
var s = T.seitenSchaetzung(haupt, bl);
pruefe('Schätzung für 200 Absätze à 3000 Zeichen ist plausibel (50 bis 200 Seiten): ' + s, s > 50 && s < 200);
pruefe('kurzer Text: unter 45 Seiten', T.seitenSchaetzung(haupt, [{ typ: 'absatz', html: 'a' }]) < 45);

/* ---------- Teil 2 (M2-E, EX-NF01): Nummerierungen aus numbering.xml (Struktur von Hand, wie nummerierungLesen sie baut) ---------- */
function lv(fmt, text, extra) { var o = { fmt: fmt, text: text, start: 1, left: null, hanging: null, firstLine: null, pStyle: null }; Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; }); return o; }
gleich('Format decimal %1. -> 1.', [T.formatAus('decimal', '%1.').format, T.formatAus('decimal', '%1.').genau], ['1.', true]);
gleich('Format lowerLetter %2) -> a)', T.formatAus('lowerLetter', '%2)').format, 'a)');
gleich('Format upperRoman %1. -> I.', T.formatAus('upperRoman', '%1.').format, 'I.');
gleich('Format lowerRoman %1) -> i. (ungefähr)', [T.formatAus('lowerRoman', '%1)').format, T.formatAus('lowerRoman', '%1)').genau], ['i.', false]);
gleich('Format (%1) -> 1) ungefähr', [T.formatAus('decimal', '(%1)').format, T.formatAus('decimal', '(%1)').genau], ['1)', false]);
gleich('Format decimalZero -> 1. ungefähr', [T.formatAus('decimalZero', '%1.').format, T.formatAus('decimalZero', '%1.').genau], ['1.', false]);
gleich('Format %1.%2 mehrstufig ungefähr', T.formatAus('decimal', '%1.%2.').genau, false);
gleich('Ebene: Einzug aus left/hanging (680/510 Twips)', (function () { var e = T.ebeneAus(lv('upperRoman', '%1.', { left: 680, hanging: 510 }), 0); return [e.einzug, e.haengend, e.format]; })(), [3, 9, 'I.']);
gleich('Ebene: Punkt, Symbolzeichen -> •', T.ebeneAus(lv('bullet', '', { left: 720, hanging: 360 }), 0).zeichen, '•');
gleich('Ebene: Anfangszahl 5', T.ebeneAus(lv('decimal', '%1.', { start: 5 }), 0).start, 5);
var wordPunkt = { id: '1', name: null, lvl: { 0: lv('bullet', '●', { left: 720, hanging: 360 }), 1: lv('bullet', '○', { left: 1440, hanging: 360 }) } };
pruefe('Words Standardaufzählung: keine Definition', T.istStandardListe(wordPunkt, { 0: 1, 1: 1 }));
var werkListe = { id: '3', lvl: { 0: lv('decimal', '%1.', { left: 567, hanging: 360 }), 1: lv('lowerLetter', '%2)', { left: 1134, hanging: 360 }) } };
pruefe('Liste ohne Definition aus dem Werkzeug: keine Definition', T.istStandardListe(werkListe, { 0: 1, 1: 1 }));
pruefe('Nummernliste mit Römisch: Definition', !T.istStandardListe({ id: '4', lvl: { 0: lv('upperRoman', '%1.', { left: 567, hanging: 360 }) } }, { 0: 1 }));
pruefe('Punkt mit eigenem Zeichen (Pfeil): Definition', !T.istStandardListe({ id: '5', lvl: { 0: lv('bullet', '→', { left: 720, hanging: 360 }) } }, { 0: 1 }));
var nb = { abs: { 1: wordPunkt,
  2: { id: '2', name: 'Gliederung', lvl: { 0: lv('upperRoman', '%1.', { left: 680, hanging: 510 }), 1: lv('lowerLetter', '%2)', { left: 680, hanging: 340 }), 2: lv('bullet', '•', { left: 1020, hanging: 340 }) } } },
  nums: { 1: { abs: '1', ueber: {} }, 2: { abs: '2', ueber: { 0: 1, 1: 1, 2: 1 } }, 3: { abs: '2', ueber: { 0: 1, 1: 1, 2: 1 } }, 4: { abs: '2', ueber: {} } }, link: {} };
function ref(n, i) { return { numId: String(n), ilvl: i, kette: [] }; }
var pl = T.listenPlanen(nb, [ref(2, 0), ref(2, 0), ref(2, 1), ref(3, 1), ref(3, 2), ref(3, 0), null, ref(1, 0), ref(4, 0)]);
gleich('eine Definition, Standardaufzählung zählt nicht', [pl.defReihe.length, pl.standard], [1, 1]);
gleich('Name aus abstractNum', pl.defs[pl.defReihe[0]].name, 'Gliederung');
gleich('Ebene je Absatz', pl.je.map(function (x) { return x ? x.ebene : null; }), [0, 0, 1, 1, 2, 0, null, null, 0]);
gleich('Neu beginnen: neue Instanz mit startOverride beim ersten Gebrauch der Ebene (nur wo weitergezählt würde)', pl.je.map(function (x) { return x ? !!x.neu : null; }), [false, false, false, true, false, true, null, null, false]);
gleich('neue numId ohne startOverride zählt in Word weiter (kein Neubeginn)', pl.je[8].neu, false);
gleich('Art je Ebene', [pl.je[0].art, pl.je[4].art], ['nummer', 'punkt']);
gleich('mindestens vier Ebenen in der Definition', pl.defs[pl.defReihe[0]].ebenen.length, 4);
var nb2 = { abs: { 7: { id: '7', name: null, lvl: { 0: lv('decimal', '%1.', { left: 720, hanging: 360 }) } }, 8: { id: '8', name: null, lvl: { 0: lv('decimal', '%1.', { left: 720, hanging: 360 }) } } },
  nums: { 1: { abs: '7', ueber: {} }, 2: { abs: '8', ueber: { 0: 4 } } }, link: {} };
var p2 = T.listenPlanen(nb2, [ref(1, 0), ref(2, 0)]);
gleich('gleiche abstractNums werden eine Definition, Name «Liste 1»', [p2.defReihe.length, p2.defs[p2.defReihe[0]].name], [1, 'Liste 1']);
gleich('startOverride 4 ≠ Anfangszahl: gezählt, Neubeginn gesetzt', [p2.startAbw, p2.je[1].neu], [1, true]);
gleich('ohne numbering.xml: nichts', T.listenPlanen(null, [ref(1, 0)]).je, [null]);
gleich('numId ohne num-Eintrag: keine Liste', T.listenPlanen(nb2, [ref(9, 0)]).je, [null]);
var nb3 = { abs: { 2: nb.abs[2] }, nums: { 2: { abs: '2', ueber: {} } }, link: { 2: { Gliederung1: 1 } } };
gleich('Ebene über pStyle der Ebene (ilvl fehlt)', T.listenPlanen(nb3, [{ numId: '2', ilvl: null, kette: ['Gliederung1'] }]).je[0].ebene, 1);

console.log((fehler ? 'FEHLER: ' + fehler + ' von ' : '') + (ok + fehler) + ' Prüfungen' + (fehler ? '' : ' bestanden'));
process.exit(fehler ? 1 : 0);

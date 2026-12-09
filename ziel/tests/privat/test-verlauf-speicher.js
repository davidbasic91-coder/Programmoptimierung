/* test-verlauf-speicher.js (A2): Rückgängig speichert bei Stories nur die geänderten Blöcke.
   Aufruf: node material-bau/werkzeug/test-verlauf-speicher.js   Lädt 00-kern.js, 06-modell.js, 06b-story.js ohne Browser (Attrappen wie test-verlauf.js).
   Misst mit LW.verlaufZeichen() die Zeichen im Verlauf nach 200 Tipp-Schritten in einer Story mit 1200 Blöcken (150 Seiten × 8)
   und prüft, dass Rückgängig und Wiederholen genau die Stände zurückbringen (auch mit Einfügen, Löschen, Verschieben, Zusammenfassen). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
/* Uhr-Attrappe: Date.now() und new Date() lesen «uhr», damit Pausen beim Tippen ohne Warten entstehen */
var uhr = 1700000000000;
function FD(x) { return arguments.length ? new Date(x) : new Date(uhr); }
FD.now = function () { return uhr; }; FD.prototype = Date.prototype; FD.UTC = Date.UTC; FD.parse = Date.parse;
var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: FD, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW; LW.ui.toast = function () {}; LW.textAus = function (h) { return String(h || '').replace(/<[^>]*>/g, ''); };
LW.editor.syncAusDom = null; LW.zustand.modus = 'bearbeiten';
function abs(id, t) { return { id: id, typ: 'absatz', vorlage: 'standard', html: t }; }
function text(n) { var s = ''; while (s.length < n) s += 'Ein Satz mit etwas Text für die Messung. '; return s.slice(0, n); }

/* Dokument: 150 Seiten mit je einem Rahmen der Story st_1 und 8 Blöcken je Seite (1200 Blöcke) */
function neuDok(seiten, jeSeite) {
  var d = { v: 3, id: 'd1', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {}, seiten: [],
    stories: { st_1: { id: 'st_1', rahmen: [], bloecke: [] } } };
  for (var i = 0; i < seiten; i++) {
    d.seiten.push({ id: 's' + i, notizen: '', rahmen: [{ id: 'r' + i, typ: 'text', x: 0, y: 0, b: 160, h: 250, story: 'st_1' }] });
    d.stories.st_1.rahmen.push('r' + i);
    for (var j = 0; j < jeSeite; j++) d.stories.st_1.bloecke.push(abs('b' + (i * jeSeite + j), text(200)));
  }
  LW.story.ansichtAnbringen(d);
  return d;
}
function bl(d) { return d.stories.st_1.bloecke; }
/* Vergleichsform: ohne Zeitstempel, Schlüssel sortiert (nach einem Fehler setzt der Kern den Dokumentkopf neu, die Reihenfolge der Schlüssel ist dann eine andere) */
function json() {
  return JSON.stringify(LW.zustand.doc, function (k, v) {
    if (k === 'geaendert') return undefined;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    var o = {}; Object.keys(v).sort().forEach(function (x) { o[x] = v[x]; }); return o;
  });
}

/* ---- 1. Messung: 200 Tipp-Schritte mit Pausen, je ein Block geändert ---- */
var doc = neuDok(150, 8);
LW.zustand.doc = doc; LW.verlaufLeeren();
var ausgang = json();
var ausgangStories = JSON.stringify(doc.stories);   // ungeordnet: auch die Reihenfolge der Schlüssel soll bleiben
for (var i = 0; i < 200; i++) {
  uhr += 5000;   // Pause länger als TIPP_DAUER: jeder Schritt bleibt einzeln
  LW.aendern('Tippen', function (d) { var b = bl(d)[(i * 6) % 1200]; b.html += ' x' + i; }, { tippen: true });
}
var ende = json();
var zeichen = LW.verlaufZeichen();
console.log('Zeichen im Verlauf nach 200 Schritten (150 Seiten × 8 Blöcke): ' + zeichen);
pruefe('200 Schritte im Verlauf', LW.verlaufStand().rueck === 200);
pruefe('Verlauf klein (< 5 Mio. Zeichen), war: ' + zeichen, zeichen < 5000000);
for (i = 0; i < 200; i++) LW.rueckgaengig();
pruefe('200× Rückgängig = Ausgangsstory', json() === ausgang);
pruefe('Story nach Rückgängig mit Schlüsseln in gleicher Reihenfolge', JSON.stringify(doc.stories) === ausgangStories);
for (i = 0; i < 200; i++) LW.wiederholen();
pruefe('200× Wiederholen = Endstand', json() === ende);
pruefe('Liste: Titel und Zeit bleiben', LW.verlaufListe().schritte.length === 200 && LW.verlaufListe().schritte[0].titel === 'Tippen' && typeof LW.verlaufListe().schritte[0].zeit === 'number');
pruefe('Springen zu Stand 50', LW.verlaufSpringe(50) && LW.verlaufStand().rueck === 50);
pruefe('Springen zum Ende', LW.verlaufSpringe(200) && json() === ende);

/* ---- 2. Gemischt: Einfügen, Löschen, Verschieben, Kopf der Story, Seite und Story, Zusammenfassen beim Tippen ---- */
doc = neuDok(20, 8);
LW.zustand.doc = doc; LW.verlaufLeeren();
var staende = [json()];   // staende[n] = Dokument bei Verlaufsstand n
function tu(titel, fn, opt) {
  LW.aendern(titel, fn, opt);
  staende[LW.verlaufStand().rueck] = json(); staende.length = LW.verlaufStand().rueck + 1;
}
var z = 0;
function tippe(idx, mitPause) { uhr += mitPause ? 5000 : 200; z++; tu('Tippen', function (d) { bl(d)[idx].html += ' t' + z; }, { tippen: true }); }
tippe(3, true); tippe(3); tippe(3); tippe(3);   // zusammengefasst
pruefe('Tippen zusammengefasst (1 Schritt)', LW.verlaufStand().rueck === 1);
tu('Einfügen', function (d) { bl(d).splice(10, 0, abs('neu1', 'Neu')); });
tippe(10, true); tippe(10);                       // im neuen Block weiter tippen
tu('Löschen', function (d) { bl(d).splice(20, 2); });
tu('Verschieben', function (d) { var b = bl(d).splice(5, 1)[0]; bl(d).splice(30, 0, b); });
tu('Kopf der Story', function (d) { d.stories.st_1.stil = 'eng'; });
tu('Seite und Story', function (d) { d.seiten[2].notizen = 'Notiz'; bl(d)[0].html = 'Anfang'; });
tippe(7, true); tippe(7);
uhr += 200; z++;
/* Zusammenfassen, wenn der neuere Schritt einen anderen Block ändert, als der ältere: «vorher» des neuen Blocks kommt aus dem neueren */
tu('Tippen', function (d) { bl(d)[8].html += ' quer'; }, { tippen: true });
tu('Anhängen', function (d) { bl(d)[9].html = 'angehängt'; }, { anhaengen: true });
tu('Einfügen und tippen', function (d) { bl(d).splice(0, 0, abs('neu2', '')); bl(d)[1].html = 'zwei'; });
var n = LW.verlaufStand().rueck;
pruefe('gemischt: Schritte gezählt', n >= 8 && staende.length === n + 1);
var allesGleich = true;
for (i = n - 1; i >= 0; i--) { LW.rueckgaengig(); if (json() !== staende[i]) { allesGleich = false; console.log('  Rückgängig falsch bei Stand ' + i); } }
pruefe('gemischt: jeder Rückgängig-Schritt = gespeicherter Stand', allesGleich);
allesGleich = true;
for (i = 1; i <= n; i++) { LW.wiederholen(); if (json() !== staende[i]) { allesGleich = false; console.log('  Wiederholen falsch bei Stand ' + i); } }
pruefe('gemischt: jeder Wiederholen-Schritt = gespeicherter Stand', allesGleich);

/* ---- 3. Story neu und gelöscht (ganze Story), mit Anhängen gemischt ---- */
doc = neuDok(2, 3);
LW.zustand.doc = doc; LW.verlaufLeeren();
var s0 = json();
LW.aendern('Story neu', function (d) { d.stories.st_2 = { id: 'st_2', rahmen: [], bloecke: [abs('q1', 'q')] }; });
var s1a = json();
LW.aendern('Folge', function (d) { d.stories.st_2.bloecke[0].html = 'q neu'; }, { anhaengen: true });
var s1 = json();
pruefe('Anhängen an «Story neu»: ein Schritt', LW.verlaufStand().rueck === 1 && s1a !== s1);
LW.aendern('Block', function (d) { d.stories.st_2.bloecke.push(abs('q2', 'zwei')); });
var s2 = json();
LW.aendern('Story weg', function (d) { delete d.stories.st_2; }, { anhaengen: true });
var s3 = json();
LW.rueckgaengig(); pruefe('Rückgängig: Block und Löschen zusammen zurück', json() === s1);
LW.rueckgaengig(); pruefe('Rückgängig: neue Story wieder weg', json() === s0);
LW.wiederholen(); pruefe('Wiederholen: Story mit geändertem Block', json() === s1);
LW.wiederholen(); pruefe('Wiederholen: Story wieder gelöscht', json() === s3 && !doc.stories.st_2 && s2 !== s3);

/* ---- 3b. Schreibmarke nach Rückgängig/Wiederholen (markeAusUnterschied braucht die ganze Story vorher und nachher) ---- */
doc = neuDok(4, 3);
LW.zustand.doc = doc; LW.verlaufLeeren();
var marke = null;
LW.an('doc-geaendert', function (e) { if (e.verlauf) marke = e.marke; });
bl(doc)[4].html = 'abcdef';
uhr += 5000;
LW.aendern('Tippen', function (d) { bl(d)[4].html = 'abcXYdef'; }, { tippen: true });
LW.rueckgaengig();
pruefe('Marke nach Rückgängig im geänderten Block an der Stelle', marke && marke.a.block === 'b4' && marke.a.pos === 3);
LW.wiederholen();
pruefe('Marke nach Wiederholen hinter dem Eingefügten', marke && marke.a.block === 'b4' && marke.a.pos === 5);

/* ---- 3c. Ein Block ohne Id: die Story gilt als Ganzes (wie früher) ---- */
doc = neuDok(2, 2);
LW.zustand.doc = doc; LW.verlaufLeeren();
var o0 = json();
LW.aendern('ohne Id', function (d) { bl(d).push({ typ: 'absatz', html: 'ohne' }); });
var o1 = json();
LW.aendern('wieder', function (d) { bl(d)[0].html = 'neu'; });
LW.rueckgaengig(); LW.rueckgaengig();
pruefe('Block ohne Id: Rückgängig', json() === o0);
LW.wiederholen(); pruefe('Block ohne Id: Wiederholen', json() === o1);

/* ---- 4. Fehler in fn: alles zurück; Transaktion = ein Schritt ---- */
doc = neuDok(3, 4);
LW.zustand.doc = doc; LW.verlaufLeeren();
var f0 = json();
var erg = LW.aendern('Fehler', function (d) { bl(d)[1].html = 'kaputt'; bl(d).splice(0, 1); d.stories.st_1.x = 1; throw new Error('absichtlich'); });
pruefe('Fehler: false, Story wie vorher, kein Schritt', erg === false && json() === f0 && LW.verlaufStand().rueck === 0);
LW.transaktion('Beides', function () {
  LW.aendern('a', function (d) { bl(d)[2].html = 'A'; });
  LW.aendern('b', function (d) { bl(d).push(abs('t1', 'B')); });
});
var t1 = json();
pruefe('Transaktion: ein Schritt', LW.verlaufStand().rueck === 1 && LW.verlaufStand().letzter === 'Beides');
LW.rueckgaengig(); pruefe('Transaktion: Rückgängig', json() === f0);
LW.wiederholen(); pruefe('Transaktion: Wiederholen', json() === t1);

console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
process.exit(fehler ? 1 : 0);

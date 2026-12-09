/* test-kontext-claude.js: Test «Kontext für Claude» (A11): Kontexttext bauen, Antwort lesen, «alt passt» prüfen, Änderungen anwenden.
   Aufruf: node material-bau/werkzeug/test-kontext-claude.js
   Lädt src/js/00-kern.js, 06-modell.js, 06b-story.js und 90-hilfe-adapter.js ohne Browser (Attrappen). Dialoge, Zwischenablage und Tastatur sind hier NICHT geprüft (nur im Browser). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var toasts = [];
var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, Promise: Promise,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout, LW_OHNE_CLAUDE: true };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '90-hilfe-adapter.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW, K = LW.hilfe && LW.hilfe.kontext;
pruefe('H.kontext ist da', !!K);
if (!K) { console.log(ok + ' Prüfungen bestanden, ' + fehler + ' fehlgeschlagen.'); process.exit(1); }
LW.ui.toast = function (t) { toasts.push(t); };
LW.textAus = function (h) { return String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''); };
LW.editor.syncAusDom = null;
/* Ersetzer-Attrappe: nur für Text ohne Auszeichnung (die echte Funktion braucht den Browser) */
K.ersetzer = function (html, s, e, neu) { return html.slice(0, s) + neu + html.slice(e); };

function abs(id, t, vorlage) { return { id: id, typ: 'absatz', vorlage: vorlage || 'standard', html: t }; }
function neuDok() {
  return { v: 2, id: 'd1', titel: 'Mein Dossier', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: LW.standardVorlagen(),
    stories: { st_1: { id: 'st_1', art: 'text', rahmen: ['ra', 'rb'], bloecke: [abs('b_t1', 'Einleitung', 'u1'), abs('b_a1', 'Das ist der erste Absatz. Er ist kurz.'), abs('b_a2', 'Zweiter Absatz mit Wort und Wort.'), abs('b_u2', 'Unterkapitel', 'u2')] } },
    seiten: [
      { id: 's1', notizen: '', rahmen: [{ id: 'ra', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 },
        { id: 'rx', typ: 'text', x: 0, y: 60, b: 50, h: 50, bloecke: [abs('b_x1', 'Allein im Rahmen'), { id: 'b_tab', typ: 'tabelle', vorlage: 'standard', zeilen: [[{ html: 'Zelle A' }, { html: 'Zelle B' }]] }, abs('b_leer', '')] }] },
      { id: 's2', notizen: '', rahmen: [{ id: 'rb', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 }] }
    ] };
}
function frisch() { var d = LW.migriere(neuDok()); LW.zustand.doc = d; LW.zustand.modus = 'bearbeiten'; LW.verlaufLeeren(); return d; }
function text(d, id) { return LW.textAus(K.suche(d, id).block.html); }

/* --- Kontext bauen --- */
var d = frisch();
var t = K.baue(d, {});
pruefe('Kontext: Titel', t.indexOf('Mein Dossier') >= 0);
pruefe('Kontext: Art', /Art: Dokument/.test(t));
pruefe('Kontext: Absatz mit Block-Id', t.indexOf('[b_a1] Das ist der erste Absatz. Er ist kurz.') >= 0);
pruefe('Kontext: Absatz im Rahmen ohne Kette', t.indexOf('[b_x1] Allein im Rahmen') >= 0);
pruefe('Kontext: Block-Id nur einmal als Absatzzeile (nicht doppelt über Kettenrahmen)', t.split('\n[b_a1] ').length === 2);
pruefe('Kontext: Gliederung aus Überschriften', /GLIEDERUNG[\s\S]*Einleitung[\s\S]*Unterkapitel/.test(t) && /\n- \[b_t1\] Einleitung/.test(t) && /\n {2}- \[b_u2\] Unterkapitel/.test(t));
pruefe('Kontext: Namen der Formatvorlagen', /Überschrift 1/.test(t) && /Standard/.test(t));
pruefe('Kontext: leerer Absatz fehlt', t.indexOf('b_leer') < 0);
pruefe('Kontext: Tabelle nur als Hinweis, nicht änderbar', /\[b_tab\] \(Tabelle/.test(t));
pruefe('Kontext: Anleitung zur Antwort (JSON-Liste)', t.indexOf('[{"block":"b_xxx","alt":"…","neu":"…"}]') >= 0);
pruefe('Kontext: ohne Auswahl kein Ausschnitt', t.indexOf('AUSWAHL') < 0);
var ta = K.baue(d, { auswahl: { text: 'erste Absatz', blockIds: ['b_a1'] } });
pruefe('Kontext: gewählter Ausschnitt mit Block-Id', /AUSWAHL[\s\S]*erste Absatz[\s\S]*b_a1/.test(ta));
pruefe('Kontext: Zeilenumbruch im Absatz als \\n', K.baue((function () { var e = frisch(); K.suche(e, 'b_a2').block.html = 'Eins<br>Zwei'; return e; })(), {}).indexOf('[b_a2] Eins\\nZwei') >= 0);
var pr = frisch(); pr.art = 'praesentation';
pruefe('Kontext: Art Präsentation', /Art: Präsentation/.test(K.baue(pr, {})));

/* --- Antwort lesen --- */
var a1 = K.lies('[{"block":"b_a1","alt":"erste","neu":"zweite"}]');
gleich('lies: reine Liste', a1 && a1.aenderungen, [{ block: 'b_a1', alt: 'erste', neu: 'zweite' }]);
gleich('lies: in Code-Block mit Text drumherum', (K.lies('Gern:\n```json\n[{"block":"b_a1","alt":"x","neu":"y"}]\n```\nFertig.') || {}).aenderungen, [{ block: 'b_a1', alt: 'x', neu: 'y' }]);
gleich('lies: Objekt mit Liste darin', (K.lies('{"aenderungen":[{"block":"b_a1","alt":"x","neu":"y"}]}') || {}).aenderungen.length, 1);
var a3 = K.lies('[{"block":"b_a1","alt":"x","neu":"Strasse ß"},{"block":"","alt":"x","neu":"y"},{"alt":"x","neu":"y"},{"block":"b_a2","alt":5,"neu":"y"},{"block":"b_a2","alt":"a","neu":"b"}]');
gleich('lies: unbrauchbare Einträge gezählt', [a3.aenderungen.length, a3.verworfen], [2, 3]);
gleich('lies: ß wird ss', a3.aenderungen[0].neu, 'Strasse ss');
pruefe('lies: Unsinn gibt null', K.lies('Das kann ich leider nicht.') === null && K.lies('') === null && K.lies('{"a":1}') === null);
gleich('lies: leere Liste', K.lies('[]'), { aenderungen: [], verworfen: 0 });

/* --- «alt passt» prüfen --- */
d = frisch();
gleich('pruefe: passt', K.pruefe(d, { block: 'b_a1', alt: 'erste', neu: 'zweite' }), '');
pruefe('pruefe: ganzer Absatz als alt passt', K.pruefe(d, { block: 'b_a1', alt: 'Das ist der erste Absatz. Er ist kurz.', neu: 'Kurz.' }) === '');
pruefe('pruefe: Block gibt es nicht', /b_nix/.test(K.pruefe(d, { block: 'b_nix', alt: 'a', neu: 'b' })));
pruefe('pruefe: Tabelle', /Tabelle/.test(K.pruefe(d, { block: 'b_tab', alt: 'Zelle A', neu: 'b' })));
pruefe('pruefe: alt nicht im Text', /geändert|passt nicht/.test(K.pruefe(d, { block: 'b_a1', alt: 'gibt es nicht', neu: 'b' })));
pruefe('pruefe: alt kommt mehrmals vor', /mehrmals/.test(K.pruefe(d, { block: 'b_a2', alt: 'Wort', neu: 'b' })));
pruefe('pruefe: alt leer', K.pruefe(d, { block: 'b_a1', alt: '', neu: 'b' }) !== '');
pruefe('pruefe: neu gleich alt', /keinen Unterschied/.test(K.pruefe(d, { block: 'b_a1', alt: 'erste', neu: 'erste' })));
pruefe('pruefe: geschütztes Leerzeichen in der Antwort stört nicht', K.pruefe((function () { var e = frisch(); K.suche(e, 'b_a1').block.html = 'Das ist der Text'; return e; })(), { block: 'b_a1', alt: 'ist der', neu: 'war der' }) === '');
pruefe('pruefe ist genau: Gross und klein', K.pruefe(d, { block: 'b_a1', alt: 'Erste', neu: 'x' }) !== '');

/* --- Anwenden, je Änderung ein Rückgängig-Schritt (Story-Block und Einzelrahmen) --- */
d = frisch();
var r1 = K.uebernehmen({ block: 'b_a1', alt: 'erste', neu: 'zweite' });
pruefe('uebernehmen: Story-Block ok', r1.ok === true && text(d, 'b_a1') === 'Das ist der zweite Absatz. Er ist kurz.');
pruefe('uebernehmen: steht in der Story', d.stories.st_1.bloecke[1].html === 'Das ist der zweite Absatz. Er ist kurz.');
var r2 = K.uebernehmen({ block: 'b_x1', alt: 'Allein', neu: 'Einzeln' });
pruefe('uebernehmen: Block im einzelnen Rahmen ok', r2.ok === true && text(d, 'b_x1') === 'Einzeln im Rahmen');
gleich('zwei Änderungen = zwei Rückgängig-Schritte', LW.verlaufStand().rueck, 2);
LW.rueckgaengig();
pruefe('Rückgängig nimmt nur die letzte zurück', text(d, 'b_x1') === 'Allein im Rahmen' && text(d, 'b_a1').indexOf('zweite') > 0);
LW.rueckgaengig();
pruefe('Zweites Rückgängig nimmt die erste zurück', text(d, 'b_a1') === 'Das ist der erste Absatz. Er ist kurz.');
gleich('Schrittname nennt Claude', (function () { K.uebernehmen({ block: 'b_a1', alt: 'kurz', neu: 'knapp' }); return LW.verlaufStand().letzter; })().indexOf('Claude') === 0, true);

/* --- Nichts ändern, wenn alt nicht passt, und Sperrgründe --- */
d = frisch();
var vorher = JSON.stringify(d), n0 = LW.verlaufStand().rueck;
var rb = K.uebernehmen({ block: 'b_a1', alt: 'Zeichen, die nicht da sind', neu: 'x' });
pruefe('alt passt nicht: ok falsch, Klartext-Meldung, nichts geändert', rb.ok === false && rb.meldung.length > 10 && JSON.stringify(d) === vorher && LW.verlaufStand().rueck === n0);
LW.zustand.modus = 'lernende';
var rl = K.uebernehmen({ block: 'b_a1', alt: 'erste', neu: 'x' });
pruefe('Modus Lernende gesperrt', rl.ok === false && /Bearbeiten/.test(rl.meldung) && JSON.stringify(d) === vorher);
LW.zustand.modus = 'bearbeiten';
d.schutz = { art: 'alles' };
var rs = K.uebernehmen({ block: 'b_a1', alt: 'erste', neu: 'x' });
pruefe('Geschütztes Dokument gesperrt', rs.ok === false && /geschützt/.test(rs.meldung));
delete d.schutz; d.nurLesen = true;
pruefe('Nur lesen gesperrt', K.uebernehmen({ block: 'b_a1', alt: 'erste', neu: 'x' }).ok === false);
delete d.nurLesen;
LW.zustand.doc = null;
var rk = K.uebernehmen({ block: 'b_a1', alt: 'erste', neu: 'x' });
pruefe('Ohne Dokument gesperrt', rk.ok === false && /Dokument/.test(rk.meldung));
gleich('sperre ohne Dokument', typeof K.sperre(), 'string');
d = frisch();
gleich('sperre: frei', K.sperre(), '');

console.log(ok + ' Prüfungen bestanden, ' + fehler + ' fehlgeschlagen.');
process.exit(fehler ? 1 : 0);

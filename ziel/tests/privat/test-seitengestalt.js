/* test-seitengestalt.js: Runde 7, M2-C (NO-05) – Seitenfarbe und Wasserzeichen: Lesen (nur Dokumente), Anzeige an der Seite (Farbe nur ohne eigenen
   Hintergrund, Wasserzeichen als erstes Kind, ersetzt beim Neuzeichnen), Befehle setzen/entfernen über LW.aendern.
   Aufruf: node material-bau/werkzeug/test-seitengestalt.js. Das Aussehen im Browser und die Exporte sind hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

/* kleines Ersatz-DOM: genug für ui.el, style, querySelector(':scope > .x'), insertBefore, remove */
function Knoten(tag) { this.tagName = tag; this.kinder = []; this.attr = {}; this.style = { setProperty: function (k, v) { this[k] = v; } }; this.className = ''; this.textContent = ''; this.parentNode = null; }
Knoten.prototype.setAttribute = function (k, v) { this.attr[k] = String(v); if (k === 'class') this.className = String(v); };
Knoten.prototype.getAttribute = function (k) { return k in this.attr ? this.attr[k] : null; };
Knoten.prototype.appendChild = function (k) { if (typeof k === 'string') k = { text: k }; k.parentNode = this; this.kinder.push(k); return k; };
Knoten.prototype.insertBefore = function (k, vor) { k.parentNode = this; var i = this.kinder.indexOf(vor); if (i < 0) this.kinder.push(k); else this.kinder.splice(i, 0, k); return k; };
Knoten.prototype.remove = function () { if (this.parentNode) { var l = this.parentNode.kinder; l.splice(l.indexOf(this), 1); this.parentNode = null; } };
Knoten.prototype.addEventListener = function () {};
Knoten.prototype.querySelector = function (sel) { var m = /^:scope > \.([\w-]+)$/.exec(sel); if (!m) return null; for (var i = 0; i < this.kinder.length; i++) if ((' ' + (this.kinder[i].className || '') + ' ').indexOf(' ' + m[1] + ' ') >= 0) return this.kinder[i]; return null; };
Object.defineProperty(Knoten.prototype, 'firstChild', { get: function () { return this.kinder[0] || null; } });
var documentErsatz = { createElement: function (t) { return new Knoten(t); }, createTextNode: function (t) { return { text: t }; }, head: { appendChild: function () {} }, addEventListener: function () {}, getElementById: function () { return null; }, body: new Knoten('body') };
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, document: documentErsatz, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
// Ersatz für UI und Editor, damit 21b ohne die ganze Oberfläche lädt
LW.ui = LW.ui || {};
LW.ui.el = function (tag, attrs, kinder) { var e = new Knoten(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') { e.className = attrs[k]; e.attr['class'] = attrs[k]; } else if (k !== 'style') e.setAttribute(k, attrs[k]); }); (kinder || []).forEach(function (k) { if (k) e.appendChild(k); }); return e; };
LW.ui.toast = function () {};
var befehle = {}; LW.befehl = function (id, def) { befehle[id] = def; };
var gezeichnet = 0; LW.editor = { rendereSeite: function () { gezeichnet++; var s = new Knoten('div'); s.className = 'lw-seite'; s.appendChild(new Knoten('div')); return s; } };
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '21b-seitengestalt.js'), 'utf8'), kontext, { filename: '21b-seitengestalt.js' });
var SG = LW.seitengestalt;

function neuDok(art) { var d = { v: 2, id: 'd', titel: 'T', art: art || 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: LW.standardVorlagen(), seiten: [{ id: 's1', notizen: '', rahmen: [] }] }; return d; }

// 1. Ohne Felder
var d = neuDok();
pruefe('ohne Feld keine Farbe', SG.farbe(d) === null);
pruefe('ohne Feld kein Wasserzeichen', SG.wasserzeichen(d) === null);
var s0 = LW.editor.rendereSeite({ id: 's1' }, { doc: d });
pruefe('ohne Felder: kein Hintergrund gesetzt', !s0.style.backgroundColor);
pruefe('ohne Felder: kein Wasserzeichen-Element', !s0.querySelector(':scope > .lw-wasserzeichen'));

// 2. Mit Feldern
d.seitenfarbe = '#FFF8E1'; d.wasserzeichen = { text: 'ENTWURF' };
pruefe('Farbe gelesen', SG.farbe(d) === '#FFF8E1');
gleich('Wasserzeichen mit Vorgaben', SG.wasserzeichen(d), { text: 'ENTWURF', farbe: '#9E9E9E', groesse: 72, winkel: -45, deckkraft: 0.15 });
var s1 = LW.editor.rendereSeite({ id: 's1' }, { doc: d });
pruefe('Seite bekommt Seitenfarbe', s1.style.backgroundColor === '#FFF8E1' && s1.getAttribute('data-seitenfarbe') === '1');
var wz = s1.querySelector(':scope > .lw-wasserzeichen');
pruefe('Wasserzeichen ist erstes Kind', wz && s1.firstChild === wz);
pruefe('Wasserzeichen aria-hidden', wz && wz.getAttribute('aria-hidden') === 'true');
pruefe('Wasserzeichen-Text', wz && wz.kinder[0].textContent === 'ENTWURF');
pruefe('Wasserzeichen-Variablen', wz && wz.style['--lw-wz-winkel'] === '-45deg' && wz.style['--lw-wz-groesse'] === '72pt' && wz.style['--lw-wz-deckkraft'] === '0.15');
SG.schmuecke(s1, d);
pruefe('Neuzeichnen ersetzt, kein zweites Wasserzeichen', s1.kinder.filter(function (k) { return k.className === 'lw-wasserzeichen'; }).length === 1);

// 3. Eigener Hintergrund (Muster/Layout) geht vor
var s2 = new Knoten('div'); s2.style.backgroundColor = '#FFF3C4'; SG.schmuecke(s2, d);
pruefe('eigener Hintergrund bleibt', s2.style.backgroundColor === '#FFF3C4' && s2.getAttribute('data-seitenfarbe') === null);

// 4. Nur Dokumente
var p = neuDok('praesentation'); p.seitenfarbe = '#FFF8E1'; p.wasserzeichen = { text: 'X' };
pruefe('Präsentation: keine Farbe', SG.farbe(p) === null && SG.wasserzeichen(p) === null);
var s3 = LW.editor.rendereSeite({ id: 's1' }, { doc: p });
pruefe('Präsentation: Seite unverändert', !s3.style.backgroundColor && !s3.querySelector(':scope > .lw-wasserzeichen'));

// 5. Befehle und Setzen über LW.aendern
pruefe('Befehle registriert', !!befehle['seite.farbe'] && !!befehle['seite.wasserzeichen']);
LW.zustand.doc = neuDok(); LW.zustand.modus = 'bearbeiten';
pruefe('Befehl aktiv im Dokument', befehle['seite.farbe'].aktiv() === true);
SG.setzeFarbe('#E3F2FD');
pruefe('Farbe gesetzt', LW.zustand.doc.seitenfarbe === '#E3F2FD');
SG.setzeWasserzeichen({ text: 'KOPIE', winkel: 0, groesse: 999 });
gleich('Wasserzeichen gesetzt und bereinigt', LW.zustand.doc.wasserzeichen, { text: 'KOPIE', farbe: '#9E9E9E', groesse: 400, winkel: 0, deckkraft: 0.15 });
LW.rueckgaengig();
pruefe('⌘Z nimmt Wasserzeichen zurück', !LW.zustand.doc.wasserzeichen && LW.zustand.doc.seitenfarbe === '#E3F2FD');
SG.setzeFarbe(null);
pruefe('Farbe entfernt', !('seitenfarbe' in LW.zustand.doc));
LW.zustand.doc = neuDok('praesentation');
pruefe('Befehl in Präsentation gesperrt mit Grund', typeof befehle['seite.farbe'].aktiv() === 'string');

console.log(fehler ? 'FEHLER: ' + fehler + ' von ' + (ok + fehler) : 'test-seitengestalt: alle ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);

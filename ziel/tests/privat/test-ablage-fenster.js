/* Test für src/js/04-ablage.js (Vorschlag A8): 'storage'-Ereignis aus anderem Fenster meldet 'ablage-fremd'; «Meinen Stand behalten» sichert vorher den fremden Stand.
   Aufruf: node material-bau/werkzeug/test-ablage-fenster.js   Kein Browser: localStorage ist hier ein Speicher im Arbeitsspeicher (mit Grenze). */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
var P = path.resolve(__dirname, '..', '..');
var n = 0;
function ok(b, was) { n++; if (!b) { console.log('FEHLER: ' + was); process.exitCode = 1; throw new Error(was); } }
function gleich(a, b, was) { n++; try { assert.deepStrictEqual(a, b); } catch (e) { console.log('FEHLER: ' + was + ' (erwartet ' + JSON.stringify(b) + ', gemessen ' + JSON.stringify(a) + ')'); process.exitCode = 1; throw e; } }

/* --- Umgebung: Speicher mit Grenze, Ersatz für LW --- */
var ereignisse = [], hoerer = [];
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
  melde: function (n, d) { ereignisse.push({ name: n, daten: d }); }, migriere: function (d) { return d; }, migrationNoetig: function () { return false; },
  neueId: function (p) { return p + (++idZ).toString(36) + Math.random().toString(36).slice(2, 5); },
  jetzt: function () { return new Date(Date.UTC(2026, 0, 1) + (++idZ) * 1000).toISOString(); },
  ui: { toast: function (t, art) { meldungen.push({ text: t, art: art }); }, fehler: function (was, e) { meldungen.push({ text: was, art: 'fehler', e: e }); } }
};
var win = { LW: LW, addEventListener: function (t, f) { hoerer.push({ t: t, f: f }); } }; win.window = win;
var kontext = { window: win, console: { warn: function () {}, error: function () {}, log: console.log }, Promise: Promise, setTimeout: setTimeout, clearTimeout: clearTimeout, Blob: Blob, localStorage: localStorage };
vm.createContext(kontext);
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/04-ablage.js'), 'utf8'), kontext, { filename: '04-ablage.js' });
var A = LW.ablage;


function klon(x) { return JSON.parse(JSON.stringify(x)); }
function kopf(id) { return JSON.parse(speicher['lw1:d-' + id]); }
/* so tut ein anderes Fenster: schreibt selbst in die gemeinsame Ablage; hier kommt nur das storage-Ereignis an */
function fremd(id, gen) { var k = 'lw1:d-' + id; hoerer.filter(function (h) { return h.t === 'storage'; }).forEach(function (h) { h.f({ key: k, newValue: speicher[k], storageArea: localStorage }); }); }
async function main() {
  await A.bereit;
  ok(A.art === 'browser', 'Unterlage ist der Browser-Speicher (Attrappe)');
  ok(hoerer.filter(function (h) { return h.t === 'storage'; }).length === 1, 'genau ein storage-Hörer bei Browser-Ablage');

  var D = { v: 2, id: 'd_w', titel: 'Fenster', art: 'dokument', geaendert: '2026-01-01T00:00:00.000Z', seiten: [{ id: 'p', objekte: [] }], seitenZahl: 1 };
  await A.speichern(D);
  LW.zustand.doc = D;
  var eigen = kopf('d_w').gen;
  /* eigenes Speichern meldet nicht (auch wenn ein Ereignis mit der eigenen gen käme) */
  ereignisse.length = 0; fremd('d_w'); await A.speichern(D); fremd('d_w');
  gleich(ereignisse.length, 0, 'eigenes Speichern meldet nichts');

  /* anderes Fenster speichert: zweites Programm im selben Speicher */
  var A2 = ladeNochmal();
  await A2.bereit; var D2 = await A2.laden('d_w'); D2.titel = 'Fremder Stand'; D2.seiten[0].objekte.push({ id: 'x' }); D2.geaendert = '2026-01-02T00:00:00.000Z';
  await A2.speichern(D2);
  var fremdGen = kopf('d_w').gen;
  ok(fremdGen !== eigen, 'fremde Generation ist neu');
  fremd('d_w'); fremd('d_w');
  gleich(ereignisse.length, 1, 'Ereignis meldet genau einmal je fremder gen');
  gleich(JSON.parse(JSON.stringify(ereignisse[0])), { name: 'ablage-fremd', daten: { id: 'd_w', gen: fremdGen } }, 'Name und Daten der Meldung');
  /* anderes Dokument oder fremder Schlüssel: nichts */
  ereignisse.length = 0;
  hoerer.forEach(function (h) { h.f({ key: 'lw1:d-andere', newValue: JSON.stringify({ gen: 'zzz' }) }); h.f({ key: 'lw1:fl-d_w', newValue: '{}' }); h.f({ key: 'lw1:d-d_w', newValue: null }); });
  gleich(ereignisse.length, 0, 'andere Dokumente, andere Schlüssel, Löschung melden nichts');

  /* Konflikt ohne erzwingen bleibt ein Konflikt */
  var D3 = klon(D); D3.titel = 'Mein Stand';
  var konflikt = false; try { await A.speichern(D3); } catch (e) { konflikt = !!e.konflikt; }
  ok(konflikt, 'Speichern ohne erzwingen: Konflikt');
  gleich((await A.fassungen('d_w')).length, 0, 'ohne erzwingen keine Fassung');

  /* erzwingen: vorher Fassung des fremden Standes */
  await A.speichern(D3, { erzwingen: true });
  var fl = await A.fassungen('d_w');
  gleich(fl.length, 1, 'erzwingen legt genau eine Fassung an');
  ok(/^Stand aus anderem Fenster, \d\d:\d\d$/.test(fl[0].name) && !fl[0].auto, 'Name «Stand aus anderem Fenster, Uhrzeit», benannt (nicht automatisch): ' + fl[0].name);
  var fs = await A.fassungLaden('d_w', fl[0].fid);
  ok(fs.titel === 'Fremder Stand' && fs.seiten[0].objekte.length === 1, 'Inhalt der Fassung ist der fremde Stand');
  ok((await A.laden('d_w')).titel === 'Mein Stand', 'danach liegt mein Stand in der Ablage');
  /* erzwingen ohne fremden Stand: keine Fassung */
  var D4 = klon(D3); D4.titel = 'Nochmal'; await A.speichern(D4, { erzwingen: true });
  gleich((await A.fassungen('d_w')).length, 1, 'erzwingen ohne fremden Stand legt keine Fassung an');
  /* öffentliche Funktion */
  ok(typeof A.fremdenStandSichern === 'function', 'A.fremdenStandSichern ist eine Funktion');
  var fid = await A.fremdenStandSichern('d_w');
  ok(fid && (await A.fassungen('d_w')).length === 2, 'A.fremdenStandSichern legt eine Fassung an');
  console.log(n + ' Prüfungen bestanden');
}
function ladeNochmal() {
  var w2 = { addEventListener: function () {} }; w2.window = w2;
  var L2 = Object.create(LW); L2.ablage = {}; L2.zustand = { doc: null }; w2.LW = L2;
  var k2 = { window: w2, console: kontext.console, Promise: Promise, setTimeout: setTimeout, clearTimeout: clearTimeout, Blob: Blob, localStorage: localStorage };
  vm.createContext(k2); vm.runInContext(fs.readFileSync(path.join(P, 'src/js/04-ablage.js'), 'utf8'), k2, { filename: '04-ablage.js' });
  return L2.ablage;
}
main().catch(function (e) { console.log(e && e.stack || e); process.exitCode = 1; });

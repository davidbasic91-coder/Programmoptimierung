/* test-objektformate.js: Runde 7, M2-B Teil 2 (NF-03) – Objekt-, Tabellen- und Zellenformate (reine Auflösung in src/js/06c-kaskade.js, Felder in 06-modell.js).
   Prüft: Felder je Art, Auflösung über «basis» (Zyklus, andere Art, fehlende Basis), eigene Werte vor dem Format, Format ändern -> wirksame Werte ändern sich,
   ohne Format unverändert (derselbe Rahmen, kein Eintrag im Modell), Anwenden / Lösen / Abweichungen löschen / Neues Format aus Ziel, Formen, Bilder,
   Tabellen und Zellen (zellFormat), Zählung, Bereinigung beim Laden.
   Aufruf: node material-bau/werkzeug/test-objektformate.js   (ohne Browser; Anzeige, Dialog und Bedienung sind hier NICHT geprüft) */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function sortiert(x) { if (Array.isArray(x)) return x.map(sortiert); if (x && typeof x === 'object') { var o = {}; Object.keys(x).sort().forEach(function (k) { o[k] = sortiert(x[k]); }); return o; } return x; }
function gleich(name, a, b) { var x = JSON.stringify(sortiert(a)), y = JSON.stringify(sortiert(b)); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
function laden(dateien) {
  var k = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
    document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
  k.window = k; vm.createContext(k);
  dateien.forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), k, { filename: f }); });
  return k.LW;
}
var LW = laden(['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js']);
function klon(x) { return JSON.parse(JSON.stringify(x)); }
function neuDok() { var d = LW.neuesDokument('T', 'dokument'); d.objektformate = {}; return d; }
function fmt(d, id, art, werte, basis, name) { d.objektformate[id] = { id: id, name: name || id, art: art, basis: basis || null, werte: werte }; return d.objektformate[id]; }

/* ---------- 1. Felder je Art ---------- */
var fo = LW.objektformatFelder('objekt').map(function (f) { return f.id; }), ft = LW.objektformatFelder('tabelle').map(function (f) { return f.id; }), fz = LW.objektformatFelder('zelle').map(function (f) { return f.id; });
gleich('Felder Objekt', fo, ['fuellung', 'konturFarbe', 'konturBreite', 'konturArt', 'radius', 'deckkraft', 'innen', 'vertikal', 'einpassen']);
gleich('Felder Tabelle', ft, ['stil', 'kopf', 'kopfText', 'band', 'fuellung', 'linie', 'linienbreite', 'nurWaagrecht', 'ausrichtung', 'senkrecht', 'innenV', 'innenH']);
gleich('Felder Zelle', fz, ['fuellung', 'farbe', 'fett', 'ausrichtung', 'senkrecht', 'linie', 'linienbreite', 'innenV', 'innenH']);
gleich('unbekannte Art: keine Felder', LW.objektformatFelder('x'), []);
var f0 = LW.objektformatFelder('objekt'); f0[0].id = 'kaputt';
gleich('Felder sind Kopien', LW.objektformatFelder('objekt')[0].id, 'fuellung');

/* ---------- 2. Auflösung über die Basis ---------- */
var d = neuDok();
fmt(d, 'wurzel', 'objekt', { fuellung: '#FFEEAA', konturFarbe: '#112233', konturBreite: 2, radius: 4 });
fmt(d, 'kind', 'objekt', { konturFarbe: '#FF0000', deckkraft: 0.5 }, 'wurzel');
fmt(d, 'enkel', 'objekt', { radius: 0 }, 'kind');
gleich('Kette', LW.objektformatKette(d, 'enkel'), ['enkel', 'kind', 'wurzel']);
gleich('Werte: Wurzel zuerst, Kind überschreibt', LW.objektformatWerte(d, 'kind'), { fuellung: '#FFEEAA', konturFarbe: '#FF0000', konturBreite: 2, radius: 4, deckkraft: 0.5 });
gleich('Werte: Enkel überschreibt mit 0', LW.objektformatWerte(d, 'enkel').radius, 0);
gleich('Format ohne Basis', LW.objektformatWerte(d, 'wurzel'), { fuellung: '#FFEEAA', konturFarbe: '#112233', konturBreite: 2, radius: 4 });
pruefe('unbekanntes Format: null', LW.objektformatWerte(d, 'gibtesnicht') === null);
pruefe('Format ohne Dokumentfeld: null', LW.objektformatWerte(LW.neuesDokument('T', 'dokument'), 'wurzel') === null);
/* Zyklus: a -> b -> a */
var dz = neuDok(); fmt(dz, 'a', 'objekt', { radius: 1 }, 'b'); fmt(dz, 'b', 'objekt', { radius: 2, deckkraft: 0.4 }, 'a');
gleich('Zyklus: Kette endet', LW.objektformatKette(dz, 'a'), ['a', 'b']);
gleich('Zyklus: Werte (a überschreibt b)', LW.objektformatWerte(dz, 'a'), { radius: 1, deckkraft: 0.4 });
/* Selbstbezug wird schon beim Lesen entfernt */
var ds = neuDok(); fmt(ds, 's', 'objekt', { radius: 3 }, 's');
pruefe('Selbstbezug: basis null', LW.objektformat(ds, 's').basis === null);
/* andere Art oder fehlende Basis: Kette endet */
var da = neuDok(); fmt(da, 'o', 'objekt', { radius: 3 }, 't'); fmt(da, 't', 'tabelle', { linie: '#000000' }); fmt(da, 'm', 'objekt', { radius: 3 }, 'weg');
gleich('Basis anderer Art wird ignoriert', LW.objektformatWerte(da, 'o'), { radius: 3 });
gleich('fehlende Basis wird ignoriert', LW.objektformatWerte(da, 'm'), { radius: 3 });
/* Werte werden je Art geprüft: fremde Felder und falsche Werte fallen weg, Zahlen werden geklemmt */
var dw = neuDok(); fmt(dw, 'x', 'objekt', { fuellung: 'rot', konturBreite: 99, radius: 'abc', vertikal: 'schief', deckkraft: 0.3, linie: '#000000', konturArt: 'gepunktet', einpassen: 'fuellen' });
gleich('Werte bereinigt', LW.objektformatWerte(dw, 'x'), { konturBreite: 30, deckkraft: 0.3, konturArt: 'gepunktet', einpassen: 'fuellen' });
/* Basis möglich? */
pruefe('Basis möglich: Kind von Wurzel', LW.objektformatBasisMoeglich(d, 'wurzel', null) && LW.objektformatBasisMoeglich(d, 'kind', 'wurzel'));
pruefe('Basis: nicht sich selbst', !LW.objektformatBasisMoeglich(d, 'kind', 'kind'));
pruefe('Basis: kein Zyklus (Wurzel auf Enkel)', !LW.objektformatBasisMoeglich(d, 'wurzel', 'enkel'));
pruefe('Basis: nicht andere Art', !LW.objektformatBasisMoeglich(da, 'o', 't'));
pruefe('Basis: nicht unbekannt', !LW.objektformatBasisMoeglich(d, 'kind', 'nix'));

/* ---------- 3. Objekt: eigene Werte vor dem Format, Anzeige ---------- */
var o1 = neuDok();
fmt(o1, 'rot', 'objekt', { fuellung: '#FF0000', konturFarbe: '#000000', konturBreite: 2, radius: 5, deckkraft: 0.8, innen: 3, vertikal: 'mitte' });
var r = { id: 'r1', typ: 'text', x: 10, y: 10, b: 50, h: 30, bloecke: [], objektformat: 'rot' };
var e = LW.rahmenMitFormat(o1, r);
gleich('Anzeige: Stil aus dem Format', e.stil, { fuellung: '#FF0000', kontur: { farbe: '#000000', breite: 2, art: 'voll' }, radius: 5, deckkraft: 0.8, innen: 3, vertikal: 'mitte' });
pruefe('Anzeige: Kopie trägt kein Format mehr, Original unberührt', e.objektformat === undefined && r.objektformat === 'rot' && r.stil === undefined);
r.stil = { fuellung: '#00FF00', kontur: { farbe: '#0000FF' } };
e = LW.rahmenMitFormat(o1, r);
gleich('eigene Füllung gewinnt', e.stil.fuellung, '#00FF00');
gleich('eigene Konturfarbe gewinnt, Breite aus dem Format', [e.stil.kontur.farbe, e.stil.kontur.breite], ['#0000FF', 2]);
gleich('übrige Werte aus dem Format', [e.stil.radius, e.stil.deckkraft, e.stil.innen], [5, 0.8, 3]);
gleich('Original-Stil bleibt unverändert', r.stil, { fuellung: '#00FF00', kontur: { farbe: '#0000FF' } });
r.stil.fuellung = '';   // ausdrücklich «keine» ist ein eigener Wert
gleich('eigene leere Füllung gewinnt (keine)', LW.rahmenMitFormat(o1, r).stil.fuellung, '');
/* Format ändern -> wirksam ändert sich */
r = { id: 'r1', typ: 'text', x: 1, y: 1, b: 5, h: 5, bloecke: [], objektformat: 'rot' };
o1.objektformate.rot.werte.fuellung = '#123456';
gleich('Format ändern: Anzeige folgt', LW.rahmenMitFormat(o1, r).stil.fuellung, '#123456');
gleich('wirksam(): Feld', LW.wirksam(o1, r, 'fuellung'), '#123456');
var r2 = { id: 'r2', typ: 'bild', x: 1, y: 1, b: 5, h: 5, bloecke: [], objektformat: 'rot' };
gleich('zweites Objekt folgt ebenfalls', LW.rahmenMitFormat(o1, r2).stil.fuellung, '#123456');
pruefe('Bild: Innenabstand und senkrecht gelten nur für Text', LW.rahmenMitFormat(o1, r2).stil.innen === undefined && LW.rahmenMitFormat(o1, r2).stil.vertikal === undefined);
/* Bild: einpassen */
fmt(o1, 'bildf', 'objekt', { einpassen: 'fuellen' });
gleich('Bild: einpassen aus dem Format', LW.rahmenMitFormat(o1, { id: 'b', typ: 'bild', objektformat: 'bildf' }).einpassen, 'fuellen');
gleich('Bild: eigenes einpassen gewinnt', LW.rahmenMitFormat(o1, { id: 'b', typ: 'bild', einpassen: 'einpassen', objektformat: 'bildf' }).einpassen, 'einpassen');
pruefe('Text: einpassen wird nicht gesetzt', LW.rahmenMitFormat(o1, { id: 'b', typ: 'text', objektformat: 'bildf' }).einpassen === undefined);
/* Form: eigene Felder fuellung/linie/linienbreite */
fmt(o1, 'formf', 'objekt', { fuellung: '#ABCDEF', konturFarbe: '#222222', konturBreite: 3, deckkraft: 0.5, radius: 9 });
var fe = LW.rahmenMitFormat(o1, { id: 'f', typ: 'form', form: 'ellipse', objektformat: 'formf' });
gleich('Form: Füllung, Linie, Linienbreite am Rahmen', [fe.fuellung, fe.linie, fe.linienbreite], ['#ABCDEF', '#222222', 3]);
gleich('Form: Deckkraft im Stil, Radius nicht', fe.stil, { deckkraft: 0.5 });
fe = LW.rahmenMitFormat(o1, { id: 'f', typ: 'form', form: 'ellipse', fuellung: '#000000', objektformat: 'formf' });
gleich('Form: eigene Füllung gewinnt, Linie aus dem Format', [fe.fuellung, fe.linie], ['#000000', '#222222']);
/* Konturfarbe ohne Breite: 1 pt; keine Kontur */
fmt(o1, 'nurfarbe', 'objekt', { konturFarbe: '#FF00FF' });
gleich('Konturfarbe ohne Breite: 1 pt', LW.rahmenMitFormat(o1, { id: 'k', typ: 'text', objektformat: 'nurfarbe' }).stil.kontur, { farbe: '#FF00FF', breite: 1, art: 'voll' });
fmt(o1, 'keinekontur', 'objekt', { konturFarbe: '', konturBreite: 0 });
pruefe('Kontur «keine» im Format: kein Kontur-Eintrag', LW.rahmenMitFormat(o1, { id: 'k', typ: 'text', objektformat: 'keinekontur' }).stil === undefined);
/* Format gibt es nicht (mehr): Rahmen wie ohne Format */
var ohne = { id: 'x', typ: 'text', objektformat: 'weg', stil: { radius: 2 } };
gleich('unbekanntes Format: eigener Stil bleibt', LW.rahmenMitFormat(o1, ohne).stil, { radius: 2 });
/* ohne Format: unverändert, derselbe Rahmen */
var plain = { id: 'p', typ: 'text', x: 1, y: 2, b: 3, h: 4, bloecke: [], stil: { fuellung: '#FFFFFF' } }, vorher = JSON.stringify(plain);
pruefe('ohne Format: derselbe Rahmen (keine Kopie)', LW.rahmenMitFormat(o1, plain) === plain);
pruefe('ohne Format: nichts ins Modell geschrieben', JSON.stringify(plain) === vorher);
gleich('ohne Format: wirksam = eigene', LW.wirksamWerte(o1, plain).werte, { fuellung: '#FFFFFF' });
pruefe('ohne Format: keine Abweichung', LW.formatAbweichung(o1, plain) === false);

/* ---------- 4. Anwenden, Abweichung, Lösen ---------- */
var o2 = neuDok(); fmt(o2, 'f', 'objekt', { fuellung: '#FF0000', radius: 5, deckkraft: 0.5 });
var a = { id: 'a', typ: 'text', bloecke: [], stil: { fuellung: '#00FF00', innen: 2, kontur: { farbe: '#000000', breite: 1, art: 'voll' } } };
pruefe('anwenden: falsche Art abgelehnt', LW.formatAnwenden(o2, a, 'tabelle', 'f') === false && a.objektformat === undefined);
pruefe('anwenden: unbekanntes Format abgelehnt', LW.formatAnwenden(o2, a, 'objekt', 'nix') === false);
pruefe('anwenden: ok', LW.formatAnwenden(o2, a, 'objekt', 'f') === true && a.objektformat === 'f');
gleich('anwenden: eigene Werte der Format-Felder gelöscht, übrige bleiben', a.stil, { innen: 2, kontur: { farbe: '#000000', breite: 1, art: 'voll' } });
gleich('anwenden: wirksam', LW.wirksamWerte(o2, a).werte, { fuellung: '#FF0000', radius: 5, deckkraft: 0.5, innen: 2, konturFarbe: '#000000', konturBreite: 1, konturArt: 'voll' });
a.stil.fuellung = '#0000FF'; a.stil.radius = 8;
pruefe('Abweichung erkannt', LW.formatAbweichung(o2, a) === true);
var vorLoesch = LW.rahmenMitFormat(o2, a);
pruefe('Abweichungen löschen: etwas getan', LW.formatAbweichungenLoeschen(o2, a, 'objekt') === true);
gleich('Abweichungen gelöscht: Füllung und Radius wieder aus dem Format', [LW.wirksam(o2, a, 'fuellung'), LW.wirksam(o2, a, 'radius')], ['#FF0000', 5]);
pruefe('Abweichungen gelöscht: Format bleibt am Objekt, keine Abweichung mehr', a.objektformat === 'f' && LW.formatAbweichung(o2, a) === false);
pruefe('nochmals: nichts zu tun', LW.formatAbweichungenLoeschen(o2, a, 'objekt') === false);
pruefe('Abweichungen löschen ohne Format: false', LW.formatAbweichungenLoeschen(o2, { id: 'z', typ: 'text' }, 'objekt') === false);
/* Lösen: Aussehen bleibt */
var vor = LW.rahmenMitFormat(o2, a);
LW.formatLoesen(o2, a, 'objekt');
pruefe('lösen: Verweis entfernt', a.objektformat === undefined);
gleich('lösen: Aussehen unverändert', a.stil, vor.stil);
gleich('lösen: wirksame Werte unverändert', LW.wirksamWerte(o2, a).werte, LW.wirksamWerte(o2, vor).werte);
o2.objektformate.f.werte.fuellung = '#111111';
gleich('nach dem Lösen folgt das Objekt dem Format nicht mehr', LW.wirksam(o2, a, 'fuellung'), '#FF0000');
/* Form lösen */
var fo2 = neuDok(); fmt(fo2, 'ff', 'objekt', { fuellung: '#ABCDEF', konturFarbe: '#222222', konturBreite: 3 });
var fm = { id: 'f', typ: 'form', form: 'raute', objektformat: 'ff' }, fmVor = LW.rahmenMitFormat(fo2, fm);
LW.formatLoesen(fo2, fm, 'objekt');
gleich('Form lösen: Werte am Rahmen', [fm.fuellung, fm.linie, fm.linienbreite, fm.objektformat], ['#ABCDEF', '#222222', 3, undefined]);
/* Neues Format aus dem Objekt */
var o3 = neuDok(), n = { id: 'n', typ: 'bild', bloecke: [], stil: { fuellung: '#FFFFFF', radius: 4 }, einpassen: 'fuellen' };
var wVor = LW.wirksamWerte(o3, n).werte;
var nid = LW.formatAusZiel(o3, n, 'objekt', 'Mein Bild');
pruefe('neu: Format angelegt und gesetzt', !!o3.objektformate[nid] && n.objektformat === nid && o3.objektformate[nid].art === 'objekt' && o3.objektformate[nid].name === 'Mein Bild');
gleich('neu: Werte des Formats = bisherige wirksame Werte', LW.objektformatWerte(o3, nid), wVor);
gleich('neu: eigene Werte wandern ins Format (Objekt hat keine mehr)', [n.stil, n.einpassen], [undefined, undefined]);
gleich('neu: wirksame Werte am Objekt unverändert', LW.wirksamWerte(o3, n).werte, wVor);
var nid2 = LW.formatAusZiel(o3, null, 'objekt', '');
gleich('neu: Name ergänzt', o3.objektformate[nid2].name, 'Objektformat 2');
pruefe('neu: ids verschieden', nid !== nid2 && /^[\w-]+$/.test(nid));
/* Format ändern per objektformatSetzen */
LW.objektformatSetzen(o3, nid, { name: 'Anders', basis: nid2, werte: { radius: 9, bogus: 1 } });
gleich('setzen: Name, Basis, bereinigte Werte', [o3.objektformate[nid].name, o3.objektformate[nid].basis, o3.objektformate[nid].werte], ['Anders', nid2, { radius: 9 }]);
LW.objektformatSetzen(o3, nid2, { name: 'Wurzel', basis: nid, werte: {} });
pruefe('setzen: Zyklus wird nicht übernommen', o3.objektformate[nid2].basis === null);
pruefe('setzen: unbekanntes Format: null', LW.objektformatSetzen(o3, 'nix', { name: 'x', werte: {} }) === null);

/* ---------- 5. Tabellen und Zellen ---------- */
var t1 = neuDok();
fmt(t1, 'tf', 'tabelle', { stil: 'gl', kopf: '#223344', kopfText: '#FFFFFF', band: '#EEEEEE', linie: '#999999', linienbreite: 1, nurWaagrecht: true, ausrichtung: 'rechts', innenV: 2, innenH: 3 });
fmt(t1, 'zf', 'zelle', { fuellung: '#FFFF00', fett: true, ausrichtung: 'mitte' });
function tabelle(extra) {
  var b = { id: 'b1', typ: 'tabelle', kopfzeilen: 1, spalten: [1, 1], zeilen: [
    [{ html: 'K1', cs: 1, rs: 1 }, { html: 'K2', cs: 1, rs: 1 }],
    [{ html: 'a', cs: 1, rs: 1 }, { html: 'b', cs: 1, rs: 1 }],
    [{ html: 'c', cs: 1, rs: 1 }, { html: 'd', cs: 1, rs: 1 }],
    [{ html: 'e', cs: 1, rs: 1 }, { html: 'f', cs: 1, rs: 1 }]] };
  if (extra) Object.keys(extra).forEach(function (k) { b[k] = extra[k]; });
  return b;
}
var tb = tabelle({ format: 'tf' });
gleich('Tabelle: wirksame Werte aus dem Format', LW.wirksamWerte(t1, tb).werte.stil, 'gl');
gleich('Tabelle erkannt (art)', LW.wirksamWerte(t1, tb).art, 'tabelle');
gleich('Tabelle: zellFormat Kopf', [LW.zellFormat(t1, tb, 0, 0).kopf, LW.zellFormat(t1, tb, 0, 0).kopfFuellung, LW.zellFormat(t1, tb, 0, 0).kopfText], [true, '#223344', '#FFFFFF']);
gleich('Tabelle: zellFormat Datenzeile 1 (kein Streifen), 2 (Streifen)', [LW.zellFormat(t1, tb, 1, 0).bandHier, LW.zellFormat(t1, tb, 2, 0).bandHier, LW.zellFormat(t1, tb, 3, 0).bandHier], [undefined, '#EEEEEE', undefined]);
gleich('Tabelle: Ausrichtung und Linie kommen aus der Tabelle', [LW.zellFormat(t1, tb, 1, 1).ausrichtung, LW.zellFormat(t1, tb, 1, 1).quelle.ausrichtung, LW.zellFormat(t1, tb, 1, 1).linie, LW.zellFormat(t1, tb, 1, 1).nurWaagrecht, LW.zellFormat(t1, tb, 1, 1).innenH], ['rechts', 'tabelle', '#999999', true, 3]);
/* eigener Tabellenstil und eigene Werte gehen vor */
tb.stil = 'fill'; tb.abw = { linie: '#000000', kopf: '#FF0000' };
gleich('Tabelle: eigener Stil und eigene Werte vor dem Format', [LW.wirksam(t1, tb, 'stil'), LW.wirksam(t1, tb, 'linie'), LW.wirksam(t1, tb, 'kopf'), LW.wirksam(t1, tb, 'band')], ['fill', '#000000', '#FF0000', '#EEEEEE']);
pruefe('Tabelle: Abweichung erkannt', LW.formatAbweichung(t1, tb) === true);
LW.formatAbweichungenLoeschen(t1, tb, 'tabelle');
gleich('Tabelle: Abweichungen gelöscht (auch eigener Stil)', [tb.stil, tb.abw, LW.wirksam(t1, tb, 'stil'), LW.wirksam(t1, tb, 'linie')], [undefined, undefined, 'gl', '#999999']);
/* Zelle: eigene Werte, Zelle vor Tabelle */
var zb = tabelle({ format: 'tf' }); zb.zeilen[1][0].format = 'zf';
var zz = LW.zellFormat(t1, zb, 1, 0);
gleich('Zelle: Format geht vor der Tabelle', [zz.fuellung, zz.quelle.fuellung, zz.fett, zz.ausrichtung, zz.quelle.ausrichtung], ['#FFFF00', 'zelle', true, 'mitte', 'zelle']);
gleich('Nachbarzelle: nur Tabellenwerte', [LW.zellFormat(t1, zb, 1, 1).fuellung, LW.zellFormat(t1, zb, 1, 1).fett, LW.zellFormat(t1, zb, 1, 1).ausrichtung], [undefined, undefined, 'rechts']);
zb.zeilen[1][0].abw = { fuellung: '#00FF00' };
gleich('Zelle: eigener Wert vor Zellenformat', LW.zellFormat(t1, zb, 1, 0).fuellung, '#00FF00');
pruefe('Zelle: Abweichung erkannt, Löschen stellt das Format her', LW.formatAbweichung(t1, zb.zeilen[1][0], 'zelle') === true && LW.formatAbweichungenLoeschen(t1, zb.zeilen[1][0], 'zelle') && LW.zellFormat(t1, zb, 1, 0).fuellung === '#FFFF00' && zb.zeilen[1][0].abw === undefined);
/* Zellenformat ändern -> Anzeige folgt */
t1.objektformate.zf.werte.fuellung = '#00FFFF';
gleich('Zellenformat ändern: folgt', LW.zellFormat(t1, zb, 1, 0).fuellung, '#00FFFF');
/* Lösen */
var vorZ = LW.zellFormat(t1, zb, 1, 0);
LW.formatLoesen(t1, zb.zeilen[1][0], 'zelle');
pruefe('Zelle lösen: Format weg, Aussehen gleich', zb.zeilen[1][0].format === undefined && JSON.stringify(LW.zellFormat(t1, zb, 1, 0)) === JSON.stringify(vorZ));
var vorT = JSON.stringify([LW.zellFormat(t1, zb, 0, 0), LW.zellFormat(t1, zb, 2, 1)]);
LW.formatLoesen(t1, zb, 'tabelle');
pruefe('Tabelle lösen: Format weg, Aussehen gleich (Stil wandert nach block.stil, Rest nach abw)', zb.format === undefined && zb.stil === 'gl' && zb.abw && zb.abw.kopf === '#223344' && JSON.stringify([LW.zellFormat(t1, zb, 0, 0), LW.zellFormat(t1, zb, 2, 1)]) === vorT);
/* Tabelle ohne Format: wie bisher */
var tp = tabelle({ stil: 'up' }), tpVor = JSON.stringify(tp);
gleich('Tabelle ohne Format: zellFormat nur Stil und Kopf-Kennzeichen', LW.zellFormat(t1, tp, 1, 0), { kopf: false, quelle: {}, stil: 'up' });
pruefe('Tabelle ohne Format: Modell unverändert', JSON.stringify(tp) === tpVor);
gleich('Tabelle ohne Stil: zellFormat ist leer bis auf kopf', LW.zellFormat(t1, tabelle(), 0, 0), { kopf: true, quelle: {} });
/* neues Tabellenformat aus der Tabelle */
var t2 = neuDok(), tn = tabelle({ stil: 'ampel', abw: { linie: '#123456' } });
var tid = LW.formatAusZiel(t2, tn, 'tabelle', 'Meine Tabelle');
gleich('Tabelle neu: Werte im Format, am Block keine eigenen', [LW.objektformatWerte(t2, tid), tn.stil, tn.abw, tn.format === tid], [{ stil: 'ampel', linie: '#123456' }, undefined, undefined, true]);
/* Zählung und Seiten */
var d5 = neuDok(); fmt(d5, 'x', 'objekt', { radius: 1 }); fmt(d5, 'tf', 'tabelle', { linie: '#000000' }); fmt(d5, 'zf', 'zelle', { fett: true });
d5.seiten[0].rahmen.push({ id: 'rr', typ: 'text', objektformat: 'x', bloecke: [Object.assign(tabelle({ format: 'tf' }), { id: 'bt' })] });
d5.seiten[0].rahmen[0].bloecke; d5.seiten[0].rahmen[d5.seiten[0].rahmen.length - 1].bloecke[0].zeilen[0][1].format = 'zf';
gleich('benutzt: Objekt, Tabelle, Zelle', [LW.objektformatBenutzt(d5, 'x'), LW.objektformatBenutzt(d5, 'tf'), LW.objektformatBenutzt(d5, 'zf'), LW.objektformatBenutzt(d5, 'nix')], [1, 1, 1, 0]);
gleich('Seiten, auf denen es benutzt wird', LW.objektformatSeiten(d5, 'zf'), [d5.seiten[0].id]);
gleich('Liste einer Art, nach Name', LW.objektformatListe(d5, 'objekt').map(function (f) { return f.id; }), ['x']);
gleich('Liste ohne Art: alle', LW.objektformatListe(d5).length, 3);

/* ---------- 6. Laden: Bereinigung, Gold ---------- */
var dm = LW.neuesDokument('T', 'dokument'); dm.objektformate = { ok: { id: 'ok', name: 'Gut', art: 'objekt', basis: null, werte: { radius: 2 } }, 'k aputt': { name: 'x' } };
if (LW.modellFelderBereinigen) { LW.modellFelderBereinigen(dm); gleich('Bereinigung behält gültige Formate', Object.keys(dm.objektformate), ['ok']); }
var gold = LW.neuesDokument('T', 'dokument'), gj = JSON.stringify(gold);
LW.wirksamWerte(gold, gold.seiten[0].rahmen[0] || { typ: 'text' }); LW.rahmenMitFormat(gold, gold.seiten[0].rahmen[0] || { typ: 'text' }); LW.objektformatListe(gold);
pruefe('Lesen verändert das Dokument nicht, kein Feld «objektformate» ohne Format', JSON.stringify(gold) === gj && !('objektformate' in gold));

/* ---------- 7. Anzeige (mit Attrappen für Editor und DOM): 30-tabellen.js (dekoriere, zellStil) und 13i-objektformate.js (E.rendereSeite) ---------- */
(function () {
  var k = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, RegExp: RegExp,
    document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} }, createDocumentFragment: function () { return { appendChild: function () {} }; } }, navigator: {}, setTimeout: setTimeout, Promise: Promise };
  k.window = k; vm.createContext(k);
  ['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), k, { filename: f }); });
  var L = k.LW, gesehen = [];
  function leerFn() { return function () {}; }
  var E = new Proxy({}, { get: function (o, n) { return n in o ? o[n] : leerFn(); }, set: function (o, n, v) { o[n] = v; return true; } });
  E.rendereSeite = function (seite, opt) { gesehen.push(seite); return fakeSeite(seite); };
  E.stilAnwenden = function (r, rahmen) { E.letzter = rahmen; };
  E.stilCss = function (rahmen) { E.letzterCss = rahmen; return {}; };
  L.editor = E; L.ui = new Proxy({ el: function () { return { appendChild: function () {}, setAttribute: function () {} }; } }, { get: function (o, n) { return n in o ? o[n] : leerFn(); } });
  L.befehl = leerFn(); L.funktionEcht = leerFn(); L.an = leerFn(); L.objekte = { gewaehlteRahmen: function () { return []; }, finde: function () { return null; } };
  function fakeZelle() { var a = {}; return { style: {}, getAttribute: function (n) { return n in a ? a[n] : null; }, setAttribute: function (n, v) { a[n] = String(v); }, hasAttribute: function (n) { return n in a; }, insertBefore: function () {}, firstChild: null }; }
  function fakeSeite(seite) {
    var tabellen = {};
    (seite.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (b.typ !== 'tabelle') return;
      var attr = {}, rows = b.zeilen.map(function (z) { return { cells: z.filter(function (c) { return c && !c.weg; }).map(fakeZelle) }; });
      tabellen[b.id] = { rows: rows, getAttribute: function (n) { return attr[n]; }, setAttribute: function (n, v) { attr[n] = String(v); }, removeAttribute: function (n) { delete attr[n]; }, attr: attr };
    }); });
    return { querySelectorAll: function () { return []; }, querySelector: function (s) { var m = /data-block="([^"]+)"/.exec(s); return m ? tabellen[m[1]] || null : null; }, tabellen: tabellen };
  }
  ['13i-objektformate.js', '30-tabellen.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), k, { filename: f }); });
  var doc = L.neuesDokument('T', 'dokument');
  doc.objektformate = {}; L.zustand.doc = doc;
  fmt(doc, 'of', 'objekt', { fuellung: '#FF0000', radius: 3 });
  fmt(doc, 'tf', 'tabelle', { kopf: '#223344', kopfText: '#FFFFFF', band: '#EEEEEE', linie: '#999999', linienbreite: 1, ausrichtung: 'rechts', innenV: 2, fuellung: '#F0F0F0' });
  fmt(doc, 'zf', 'zelle', { fuellung: '#FFFF00', fett: true, ausrichtung: 'mitte' });
  var bt = tabelle({ id: 'bt', format: 'tf' }); bt.zeilen[1][0].format = 'zf';
  var seite = { id: 's1', rahmen: [{ id: 'rf', typ: 'text', objektformat: 'of', x: 0, y: 0, b: 10, h: 10, bloecke: [bt] }, { id: 'rp', typ: 'text', x: 0, y: 0, b: 10, h: 10, bloecke: [] }] };
  /* Rahmen: E.rendereSeite reicht eine Kopie mit den Werten des Formats weiter, das Modell bleibt */
  var vorS = JSON.stringify(seite), s = L.editor.rendereSeite(seite, { doc: doc });
  var kopieSeite = gesehen[gesehen.length - 1];
  pruefe('Anzeige: Kopie der Seite mit Format-Werten im Rahmen', kopieSeite !== seite && kopieSeite.rahmen[0].stil && kopieSeite.rahmen[0].stil.fuellung === '#FF0000' && kopieSeite.rahmen[0].objektformat === undefined);
  pruefe('Anzeige: Rahmen ohne Format bleibt derselbe', kopieSeite.rahmen[1] === seite.rahmen[1]);
  pruefe('Anzeige: Modell unverändert', JSON.stringify(seite) === vorS);
  var s2 = { id: 's2', rahmen: [seite.rahmen[1]] }; L.editor.rendereSeite(s2, { doc: doc });
  pruefe('Anzeige: Seite ohne Format wird nicht kopiert', gesehen[gesehen.length - 1] === s2);
  L.editor.stilAnwenden({}, seite.rahmen[0], doc, true);
  pruefe('Anzeige: stilAnwenden (Vorschau) löst das Format auf', L.editor.letzter.stil.fuellung === '#FF0000');
  /* Tabelle */
  var t = s.tabellen.bt, z = function (r, c) { return t.rows[r].cells[c].style; };
  gleich('Tabelle: Kopfzelle', [z(0, 0).background, z(0, 0).color], ['#223344', '#FFFFFF']);
  gleich('Tabelle: Linie, Breite, Ausrichtung, Innenabstand an jeder Zelle', [z(2, 1).borderColor, z(2, 1).borderWidth, z(2, 1).textAlign, z(2, 1).paddingTop], ['#999999', '1pt', 'right', '2mm']);
  gleich('Tabelle: Datenzeile 1 = Füllung der Tabelle; Zeile 2 = Streifen', [z(1, 1).background, z(2, 1).background, z(3, 1).background], ['#F0F0F0', '#EEEEEE', '#F0F0F0']);
  gleich('Zelle mit Zellenformat: Füllung, fett, Mitte', [z(1, 0).background, z(1, 0).fontWeight, z(1, 0).textAlign], ['#FFFF00', '700', 'center']);
  /* zellStil für Exporte */
  var zs = L.tabellen.zellStil(bt, 1, 0, doc);
  gleich('zellStil: Füllung (Hex ohne #), fett, center', [zs.fuellung, zs.fett, zs.ausrichtung], ['FFFF00', true, 'center']);
  gleich('zellStil: zf hängt dran', zs.zf.kopfFuellung, '#223344');
  var plain = tabelle({ id: 'bp', stil: 'gl' }), zp = L.tabellen.zellStil(plain, 1, 0, doc);
  pruefe('zellStil ohne Format: wie bisher (kein zf)', zp.zf === undefined && zp.fett === true && zp.stil === 'gl');
  pruefe('stilVon mit Format: Stil des Formats', (function () { doc.objektformate.tf.werte.stil = 'up'; var r = L.tabellen.stilVon(bt, doc); delete doc.objektformate.tf.werte.stil; return r === 'up' && L.tabellen.stilVon(bt, doc) === 'standard'; })());
  var sp = L.editor.rendereSeite({ id: 's3', rahmen: [{ id: 'rq', typ: 'text', bloecke: [plain] }] }, { doc: doc });
  pruefe('Tabelle ohne Format: keine Inline-Stile', Object.keys(sp.tabellen.bp.rows[1].cells[0].style).length === 0 && sp.tabellen.bp.attr['data-stil'] === 'gl');
})();

console.log((fehler ? 'FEHLER: ' + fehler + ' von ' + (ok + fehler) : ok + ' Prüfungen bestanden') + (fehler ? '' : ', 0 Fehler'));
process.exit(fehler ? 1 : 0);

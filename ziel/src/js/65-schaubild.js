/* == 65-schaubild.js: Schaubilder (W32/P9, in der Art von SmartArt). Besitzer: Paket C ==
   Ein Schaubild ist im Werkzeug bearbeitbar, im Export ein gewöhnliches Bild: Bildblock (typ 'bild', medienId = fertiges PNG) mit Zusatzfeld
   `schaubild` = { v:1, art, zeilen:[…], farbweise:'gefuellt'|'hell', richtung:'unten'|'neben' (nur Liste), farbstand:'#…#…#…', altAuto }.
   Gezeichnet wird auf eine Leinwand (10 Bildpunkte je mm, bei sehr grossen Bildern mindestens 8). Schrift Inter (liegt bei der Seite).
   Farben aus dem Dokument (LW.farbe: @akzent, @flaeche, @text); die Schriftfarbe wird nach Kontrast gewählt (weiss oder dunkel).
   Höchstens 12 Elemente. Arten: Liste, Ablauf, Kreislauf, Pyramide, Aufbau, Gegenüberstellung, Zeitstrahl;
   seit Runde 2 auch Matrix (2 × 2), Trichter, Stufen, Venn (2 oder 3 Kreise), Mittelpunkt mit Strahlen (gleiches Datenfeld, nur neue Werte für `art`).
   Material-Fenster: Reiter «Schaubilder» (LW.material.anbieter), angemeldet beim Ereignis 'start'.
   LW.grafik (83-grafik.js) wird erst nach diesem Modul geladen; darum läuft das Anmelden beim Ereignis 'start'. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el;
  var G = null;
  var MAX = 12, MIN_B = 40, MAX_B = 300, LH = 1.25;
  var ARTEN = [
    { id: 'liste', name: 'Liste', wort: 'Liste', tipp: 'Eine Zeile ist ein Kasten. Unter «Anordnung» wählst du untereinander oder nebeneinander.', beispiel: 'Erster Punkt\nZweiter Punkt\nDritter Punkt',
      icon: '<rect x="6" y="3" width="28" height="6" rx="1.5"/><rect x="6" y="11" width="28" height="6" rx="1.5"/><rect x="6" y="19" width="28" height="6" rx="1.5"/>' },
    { id: 'ablauf', name: 'Ablauf', wort: 'Ablauf', tipp: 'Eine Zeile ist ein Schritt. Pfeile verbinden die Schritte; bei vielen Schritten bricht der Ablauf in Zeilen um.', beispiel: 'Planen\nDurchführen\nAuswerten\nVerbessern',
      icon: '<rect x="2" y="9" width="9" height="10" rx="1.5"/><rect x="15.500" y="9" width="9" height="10" rx="1.5"/><rect x="29" y="9" width="9" height="10" rx="1.5"/><path d="M11.500 14h4M25 14h4"/>' },
    { id: 'kreislauf', name: 'Kreislauf', wort: 'Kreislauf', tipp: 'Eine Zeile ist eine Station. Nach der letzten geht es wieder zur ersten.', beispiel: 'Planen\nUmsetzen\nPrüfen\nAnpassen',
      icon: '<rect x="15" y="1.500" width="10" height="6" rx="1.500"/><rect x="26" y="11" width="10" height="6" rx="1.500"/><rect x="15" y="20.500" width="10" height="6" rx="1.500"/><rect x="4" y="11" width="10" height="6" rx="1.500"/>' },
    { id: 'pyramide', name: 'Pyramide', wort: 'Pyramide', tipp: 'Die erste Zeile ist die Spitze oben, die letzte die Basis unten.', beispiel: 'Spitze\nMitte\nBasis',
      icon: '<path d="M20 3l5 7h-10z"/><path d="M14 12h12l5 7H9z"/><path d="M8 21h24l4 6H4z"/>' },
    { id: 'aufbau', name: 'Aufbau', wort: 'Aufbau', tipp: 'Zwei Leerzeichen am Zeilenanfang (oder ein Tabulator) rücken eine Ebene ein. Es gibt bis zu drei Ebenen.', beispiel: 'Leitung\n  Gruppe A\n    Kind 1\n    Kind 2\n  Gruppe B',
      icon: '<rect x="14" y="2" width="12" height="6" rx="1.500"/><rect x="3" y="19" width="12" height="6" rx="1.500"/><rect x="25" y="19" width="12" height="6" rx="1.500"/><path d="M20 8v5M9 19v-6h22v6"/>' },
    { id: 'gegenueberstellung', name: 'Gegenüberstellung', wort: 'Gegenüberstellung', tipp: 'Zwei Titel ohne Einrückung, darunter die Punkte, mit zwei Leerzeichen eingerückt.', beispiel: 'Vorteile\n  schnell\n  günstig\nNachteile\n  laut\n  teuer',
      icon: '<rect x="3" y="3" width="15" height="5" rx="1"/><rect x="22" y="3" width="15" height="5" rx="1"/><rect x="3" y="10" width="15" height="15" rx="1"/><rect x="22" y="10" width="15" height="15" rx="1"/>' },
    { id: 'zeitstrahl', name: 'Zeitstrahl', wort: 'Zeitstrahl', tipp: 'Trenne Zeit und Text mit «|», zum Beispiel «1990 | Gründung». Ohne «|» steht nur der Text.', beispiel: '1990 | Gründung\n2005 | Umzug\n2020 | Neubau',
      icon: '<path d="M2 14h36"/><circle cx="9" cy="14" r="1.800"/><circle cx="20" cy="14" r="1.800"/><circle cx="31" cy="14" r="1.800"/><rect x="4" y="3" width="10" height="6" rx="1"/><rect x="15" y="19" width="10" height="6" rx="1"/><rect x="26" y="3" width="10" height="6" rx="1"/>' },
    { id: 'matrix', name: 'Matrix 2 × 2', wort: 'Matrix', woerter: 'matrix vier felder quadranten raster', tipp: 'Vier Titel ohne Einrückung, einer je Feld: oben links, oben rechts, unten links, unten rechts. Punkte darunter rückst du mit zwei Leerzeichen ein.',
      beispiel: 'Wichtig und dringend\n  Sofort tun\nWichtig, nicht dringend\n  Einplanen\nDringend, nicht wichtig\n  Abgeben\nWeder noch\n  Weglassen',
      icon: '<rect x="5" y="2" width="14" height="11" rx="1"/><rect x="21" y="2" width="14" height="11" rx="1"/><rect x="5" y="15" width="14" height="11" rx="1"/><rect x="21" y="15" width="14" height="11" rx="1"/>' },
    { id: 'trichter', name: 'Trichter', wort: 'Trichter', woerter: 'trichter filter auswahl eingrenzen', tipp: 'Die erste Zeile ist oben, wo der Trichter breit ist; die letzte unten, wo er schmal ist.', beispiel: 'Alle Ideen\nGute Ideen\nUmsetzbar\nGewählt',
      icon: '<path d="M4 3h32l-4 6H8z"/><path d="M9.5 11h21l-4 7h-13z"/><path d="M14.5 20h11l-3 6h-5z"/>' },
    { id: 'stufen', name: 'Stufen', wort: 'Stufen', woerter: 'stufen treppe entwicklung aufbau schritte', tipp: 'Die erste Zeile ist die unterste Stufe links, die letzte die oberste rechts.', beispiel: 'Kennenlernen\nÜben\nSicher können\nAnderen zeigen',
      icon: '<rect x="2" y="19" width="8" height="7" rx="1"/><rect x="11" y="14" width="8" height="12" rx="1"/><rect x="20" y="9" width="8" height="17" rx="1"/><rect x="29" y="3" width="8" height="23" rx="1"/>' },
    { id: 'venn', name: 'Venn (Mengen)', wort: 'Venn-Diagramm', woerter: 'venn mengen schnittmenge gemeinsam kreise überschneidung', tipp: 'Zwei oder drei Zeilen ohne Einrückung sind die Kreise. Eine Zeile mit zwei Leerzeichen davor steht in der Mitte, wo sich alle Kreise überschneiden.',
      beispiel: 'Kita\nSchule\n  Betreuung am Mittag',
      icon: '<circle cx="15" cy="14" r="10"/><circle cx="25" cy="14" r="10"/>' },
    { id: 'strahlen', name: 'Mittelpunkt mit Strahlen', wort: 'Mittelpunkt mit Strahlen', woerter: 'mittelpunkt strahlen stern zentrum umfeld netz', tipp: 'Die erste Zeile steht in der Mitte, jede weitere Zeile ist ein Strahl rundherum.',
      beispiel: 'Kind\nFamilie\nKita\nFreunde\nSchule\nVerein',
      icon: '<rect x="14" y="10.5" width="12" height="7" rx="1.5"/><rect x="15" y="1" width="10" height="5" rx="1"/><rect x="15" y="22" width="10" height="5" rx="1"/><rect x="1" y="11.5" width="9" height="5" rx="1"/><rect x="30" y="11.5" width="9" height="5" rx="1"/><path d="M20 6v4.5M20 17.5V22M10 14h4M26 14h4"/>' }
  ];
  function artDef(id) { for (var i = 0; i < ARTEN.length; i++) if (ARTEN[i].id === id) return ARTEN[i]; return ARTEN[0]; }

  /* ---------- Daten ---------- */
  /* Text aus dem Feld -> Zeilen (Tabulator = zwei Leerzeichen, leere Zeilen weg, am Ende bereinigt) */
  function zeilenAus(text) {
    return String(text == null ? '' : text).split(/\r?\n/).map(function (z) { return z.replace(/\t/g, '  ').replace(/\s+$/, '').slice(0, 120); }).filter(function (z) { return z.trim() !== ''; });
  }
  function ebeneVon(z) { return Math.floor(/^ */.exec(z)[0].length / 2); }
  function ordne(d) {
    d = d && typeof d === 'object' ? d : {};
    var z = (Array.isArray(d.zeilen) ? d.zeilen : zeilenAus(d.text)).map(function (x) { return String(x == null ? '' : x).replace(/\t/g, '  ').replace(/\s+$/, '').slice(0, 120); }).filter(function (x) { return x.trim() !== ''; }).slice(0, MAX);
    return { v: 1, art: artDef(d.art).id, zeilen: z, farbweise: d.farbweise === 'hell' ? 'hell' : 'gefuellt', richtung: d.richtung === 'neben' ? 'neben' : 'unten',
      farbstand: typeof d.farbstand === 'string' ? d.farbstand : '', altAuto: typeof d.altAuto === 'string' ? d.altAuto : null };
  }
  /* Baum aus eingerückten Zeilen */
  function parseBaum(zeilen) {
    var knoten = [], stack = [], fehler = '';
    zeilen.forEach(function (z, i) {
      var e = ebeneVon(z);
      if (i === 0 && e > 0) fehler = 'Die erste Zeile darf nicht eingerückt sein.';
      var vorher = knoten.length ? knoten[knoten.length - 1].ebene : -1;
      if (e > vorher + 1) e = vorher + 1;
      if (e > 2) { if (!fehler) fehler = 'Ein Aufbau hat höchstens drei Ebenen. Zeile ' + (i + 1) + ' ist zu tief eingerückt.'; e = 2; }
      var k = { text: z.trim(), ebene: e, kinder: [], nr: i };
      while (stack.length > e) stack.pop();
      k.eltern = stack.length ? stack[stack.length - 1] : null;
      if (k.eltern) k.eltern.kinder.push(k);
      stack.push(k); knoten.push(k);
    });
    return { knoten: knoten, wurzeln: knoten.filter(function (k) { return !k.eltern; }), fehler: fehler };
  }
  /* Gruppen aus Titeln (ohne Einrückung) und Punkten (eingerückt): { spalten: [{ titel, punkte:[] }], fehler } */
  function parseGruppen(zeilen, ersteFehlt) {
    var sp = [], fehler = '';
    zeilen.forEach(function (z) {
      if (ebeneVon(z) === 0) sp.push({ titel: z.trim(), punkte: [] });
      else if (sp.length) sp[sp.length - 1].punkte.push(z.trim());
      else if (!fehler) fehler = ersteFehlt;
    });
    return { spalten: sp, fehler: fehler };
  }
  /* Gegenüberstellung: { spalten: [{ titel, punkte:[] }], fehler } */
  function parseGegen(zeilen) {
    var g = parseGruppen(zeilen, 'Die erste Zeile ist der Titel der linken Spalte und darf nicht eingerückt sein.'), sp = g.spalten, fehler = g.fehler;
    if (!fehler && sp.length !== 2) fehler = 'Eine Gegenüberstellung braucht genau zwei Titel ohne Einrückung (zum Beispiel «Vorteile» und «Nachteile»). Du hast ' + sp.length + '. Die Punkte darunter rückst du mit zwei Leerzeichen ein.';
    return { spalten: sp, fehler: fehler };
  }
  function parseMatrix(zeilen) {
    var g = parseGruppen(zeilen, 'Die erste Zeile ist der Titel des Felds oben links und darf nicht eingerückt sein.');
    if (!g.fehler && g.spalten.length !== 4) g.fehler = 'Eine Matrix braucht genau vier Titel ohne Einrückung, einen je Feld. Du hast ' + g.spalten.length + '. Die Punkte darunter rückst du mit zwei Leerzeichen ein.';
    return g;
  }
  /* Venn: { kreise:[…], mitte:'', fehler } */
  function parseVenn(zeilen) {
    var kreise = [], mitte = [], fehler = '';
    zeilen.forEach(function (z, i) {
      if (ebeneVon(z) === 0) kreise.push(z.trim());
      else if (!kreise.length && !fehler) fehler = 'Die erste Zeile ist ein Kreis und darf nicht eingerückt sein.';
      else mitte.push(z.trim());
    });
    if (!fehler && (kreise.length < 2 || kreise.length > 3)) fehler = 'Ein Venn-Diagramm hat zwei oder drei Kreise: Zeilen ohne Einrückung. Du hast ' + kreise.length + '.';
    if (!fehler && mitte.length > 1) fehler = 'In der Mitte hat nur eine eingerückte Zeile Platz. Du hast ' + mitte.length + '.';
    return { kreise: kreise, mitte: mitte[0] || '', fehler: fehler };
  }
  function parseZeit(zeilen) {
    return zeilen.map(function (z) { var i = z.indexOf('|'); return i < 0 ? { zeit: '', text: z.trim() } : { zeit: z.slice(0, i).trim(), text: z.slice(i + 1).trim() }; });
  }
  /* '' oder ein Satz, was fehlt oder zu viel ist */
  function mangel(d) {
    var n = d.zeilen.length;
    if (!n) return 'Schreibe mindestens eine Zeile.';
    if (n > MAX) return 'Ein Schaubild fasst höchstens ' + MAX + ' Elemente. Du hast ' + n + ' Zeilen geschrieben.';
    if (d.art === 'ablauf' && n < 2) return 'Ein Ablauf braucht mindestens zwei Schritte.';
    if (d.art === 'kreislauf' && n < 3) return 'Ein Kreislauf braucht mindestens drei Stationen.';
    if (d.art === 'pyramide' && n < 2) return 'Eine Pyramide braucht mindestens zwei Stufen.';
    if (d.art === 'zeitstrahl' && n < 2) return 'Ein Zeitstrahl braucht mindestens zwei Ereignisse.';
    if (d.art === 'aufbau') return parseBaum(d.zeilen).fehler;
    if (d.art === 'gegenueberstellung') return parseGegen(d.zeilen).fehler;
    if (d.art === 'matrix') return parseMatrix(d.zeilen).fehler;
    if (d.art === 'venn') return parseVenn(d.zeilen).fehler;
    if (d.art === 'trichter' && n < 2) return 'Ein Trichter braucht mindestens zwei Stufen.';
    if (d.art === 'stufen' && n < 2) return 'Stufen brauchen mindestens zwei Zeilen.';
    if (d.art === 'strahlen' && n < 3) return 'Schreib in die erste Zeile den Mittelpunkt und darunter mindestens zwei Strahlen.';
    return '';
  }

  /* ---------- Alternativtext ---------- */
  function kuerze(t) {
    if (t.length <= 245) return t;
    return t.slice(0, 240).replace(/[,;:.]?\s*\S*$/, '') + ' …';
  }
  function altText(d) {
    var z = d.zeilen.map(function (x) { return x.trim(); }), n = z.length, t;
    if (!n) return 'Schaubild ohne Inhalt.';
    if (d.art === 'liste') t = 'Liste mit ' + n + (n === 1 ? ' Eintrag: ' : ' Einträgen: ') + z.join(', ') + '.';
    else if (d.art === 'ablauf') t = 'Ablauf mit ' + n + ' Schritten: ' + z.join(', dann ') + '.';
    else if (d.art === 'kreislauf') t = 'Kreislauf mit ' + n + ' Stationen: ' + z.join(', dann ') + ', danach wieder von vorn.';
    else if (d.art === 'pyramide') t = 'Pyramide mit ' + n + ' Stufen, von oben nach unten: ' + z.join(', ') + '.';
    else if (d.art === 'aufbau') {
      var b = parseBaum(d.zeilen), tiefe = 0, teile = [];
      b.knoten.forEach(function (k) { tiefe = Math.max(tiefe, k.ebene + 1); if (k.kinder.length) teile.push(k.text + ' umfasst ' + k.kinder.map(function (c) { return c.text; }).join(', ') + '.'); });
      t = 'Aufbau mit ' + n + (n === 1 ? ' Element' : ' Elementen') + ' auf ' + tiefe + (tiefe === 1 ? ' Ebene' : ' Ebenen') + '. ' + (teile.length ? teile.join(' ') : b.knoten.map(function (k) { return k.text; }).join(', ') + '.');
    } else if (d.art === 'gegenueberstellung') {
      var g = parseGegen(d.zeilen).spalten;
      t = g.length === 2 ? 'Gegenüberstellung von ' + g[0].titel + ' und ' + g[1].titel + '. ' + g.map(function (s) { return s.titel + (s.punkte.length ? ': ' + s.punkte.join(', ') : ''); }).join('. ') + '.' : 'Gegenüberstellung.';
    } else if (d.art === 'matrix') {
      var mx = parseMatrix(d.zeilen).spalten, orte = ['Oben links', 'Oben rechts', 'Unten links', 'Unten rechts'];
      t = 'Matrix mit vier Feldern. ' + mx.map(function (s, i) { return (orte[i] || 'Feld') + ': ' + s.titel + (s.punkte.length ? ' (' + s.punkte.join(', ') + ')' : '') + '.'; }).join(' ');
    } else if (d.art === 'trichter') t = 'Trichter mit ' + n + ' Stufen, von oben (breit) nach unten (schmal): ' + z.join(', ') + '.';
    else if (d.art === 'stufen') t = 'Stufen mit ' + n + ' Schritten, von unten nach oben: ' + z.join(', dann ') + '.';
    else if (d.art === 'venn') {
      var vn = parseVenn(d.zeilen);
      t = 'Venn-Diagramm mit ' + vn.kreise.length + ' Kreisen: ' + vn.kreise.join(', ') + '.' + (vn.mitte ? ' Gemeinsam in der Mitte: ' + vn.mitte + '.' : '');
    } else if (d.art === 'strahlen') t = 'Mittelpunkt «' + z[0] + '» mit ' + (n - 1) + ' Strahlen: ' + z.slice(1).join(', ') + '.';
    else t = 'Zeitstrahl mit ' + n + ' Ereignissen: ' + parseZeit(d.zeilen).map(function (e) { return (e.zeit ? e.zeit + ' ' : '') + e.text; }).join(', ') + '.';
    return kuerze(t);
  }

  /* ---------- Farben ---------- */
  function lum(hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function kontrast(a, b) { var la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  /* Schriftfarbe auf einer Fläche: die bevorzugte, wenn sie genug Kontrast hat (4,5), sonst weiss oder fast schwarz, je nachdem was besser lesbar ist */
  function textAuf(fl, bevorzugt) {
    if (bevorzugt && kontrast(bevorzugt, fl) >= 4.5) return bevorzugt;
    return kontrast('#FFFFFF', fl) >= kontrast('#1A1A1A', fl) ? '#FFFFFF' : '#1A1A1A';
  }
  /* mischeHex(a, b, t): t = 0 gibt a, t = 1 gibt b (für durchsichtige Flächen auf Weiss) */
  function mischeHex(a, b, t) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(function (s) { var u = x >> s & 255, v = y >> s & 255, w = Math.round(u + (v - u) * t); return (w < 16 ? '0' : '') + w.toString(16); }).join('').toUpperCase();
  }
  function farben(doc, farbweise) {
    var akz = LW.farbe(doc, '@akzent', '#9A4A22'), fl = LW.farbe(doc, '@flaeche', '#F3E9E1'), tx = LW.farbe(doc, '@text', '#2C100E');
    var f = { akzent: akz, flaeche: fl, text: tx, linie: akz, stand: akz + fl + tx, hell: farbweise === 'hell' };
    if (farbweise === 'hell') { f.fill = fl; f.stroke = akz; f.tcol = textAuf(fl, tx); f.titelFill = fl; f.titelStroke = akz; f.titelText = f.tcol; f.koerperFill = '#FFFFFF'; f.koerperText = textAuf('#FFFFFF', tx); }
    else { f.fill = akz; f.stroke = null; f.tcol = textAuf(akz); f.titelFill = akz; f.titelStroke = null; f.titelText = f.tcol; f.koerperFill = fl; f.koerperText = textAuf(fl, tx); }
    return f;
  }

  /* ---------- Text messen und umbrechen (Mass in mm; gemessen wird bei 10-facher Grösse, damit die Schrift nicht gerundet wird) ---------- */
  var mess = document.createElement('canvas').getContext('2d'), MS = 10;
  function fontStr(px, fett) { return (fett ? '600 ' : '500 ') + px + 'px Inter, system-ui, sans-serif'; }
  function breite(t, size, fett) { mess.font = fontStr(size * MS, fett); return mess.measureText(t).width / MS; }
  function umbruch(s, size, fett, maxW, hart) {
    var worte = String(s).split(/\s+/).filter(Boolean), out = [], z = '';
    worte.forEach(function (w) {
      var t = z ? z + ' ' + w : w;
      if (breite(t, size, fett) <= maxW) { z = t; return; }
      if (z) { out.push(z); z = ''; }
      if (hart && breite(w, size, fett) > maxW) {
        var teil = '';
        Array.from(w).forEach(function (c) { if (teil && breite(teil + c, size, fett) > maxW) { out.push(teil); teil = c; } else teil += c; });
        z = teil;
      } else z = w;
    });
    if (z) out.push(z);
    return out.length ? out : [''];
  }
  function zuBreit(lines, size, fett, maxW) { return lines.some(function (l) { return breite(l, size, fett) > maxW + 0.01; }); }
  /* Gemeinsame Schriftgrösse für mehrere Texte: so gross wie möglich (höchstens size0), bis alle in Breite maxW und Höhe maxH (null = beliebig) passen.
     -> { size, lines: [[…]], hoch (mm der längsten), ok, getrennt, zuviel } */
  function passe(texte, maxW, maxH, size0, min, fett) {
    var size = size0, l, hoch;
    for (;;) {
      l = texte.map(function (t) { return umbruch(t, size, fett, maxW, false); });
      var breitOk = l.every(function (x) { return !zuBreit(x, size, fett, maxW); });
      hoch = Math.max.apply(null, l.map(function (x) { return x.length; }).concat([1])) * size * LH;
      if (breitOk && (maxH == null || hoch <= maxH + 1e-6)) return { size: size, lines: l, hoch: hoch, ok: true, getrennt: false, zuviel: false };
      if (size <= min + 1e-6) {
        var rein = texte.map(function (t) { return umbruch(t, min, fett, maxW, false); }), brauchtHart = rein.some(function (x) { return zuBreit(x, min, fett, maxW); });
        l = texte.map(function (t) { return umbruch(t, min, fett, maxW, true); });
        hoch = Math.max.apply(null, l.map(function (x) { return x.length; }).concat([1])) * min * LH;
        var zu = maxH != null && hoch > maxH + 1e-6;
        return { size: min, lines: l, hoch: hoch, ok: !brauchtHart && !zu, getrennt: brauchtHart, zuviel: zu };
      }
      size = Math.max(min, size - 0.2);
    }
  }
  function hinweisAus(fits, hinw) {
    fits.forEach(function (f) {
      if (f.getrennt && hinw.indexOf('Ein langes Wort passt nicht in den Kasten und wird getrennt. Kürze es, oder mach das Schaubild breiter.') < 0) hinw.push('Ein langes Wort passt nicht in den Kasten und wird getrennt. Kürze es, oder mach das Schaubild breiter.');
      if (f.zuviel && hinw.indexOf('Der Text passt nicht ganz in die Kästen. Kürze ihn, oder mach das Schaubild grösser.') < 0) hinw.push('Der Text passt nicht ganz in die Kästen. Kürze ihn, oder mach das Schaubild grösser.');
    });
  }

  /* ---------- Planen: jede Art liefert { shapes, H, hinw } für die Breite B (mm) ---------- */
  function kasten(x, y, w, h, fit, k, st, opt) {
    opt = opt || {};
    return { t: 'box', x: x, y: y, w: w, h: h, r: opt.r == null ? 2 : opt.r, fill: opt.fill === undefined ? st.fill : opt.fill, stroke: opt.stroke === undefined ? st.stroke : opt.stroke, sw: 0.5,
      lines: opt.lines || fit.lines[k].map(function (s) { return { s: s, fett: !!opt.fett }; }), size: fit.size, tcol: opt.tcol || st.tcol, align: opt.align || 'c', pad: opt.pad };
  }
  function planRaster(z, st, B, c, cols, gapX, gapY, pfeile) {
    var n = z.length, hinw = [];
    while (cols > 1 && (B - (cols - 1) * gapX) / cols < 22) cols--;
    var w = (B - (cols - 1) * gapX) / cols;
    var fit = passe(z, w - 2 * c.pad, Math.max(w * 1.0, 14), c.base, c.min, false); hinweisAus([fit], hinw);
    var rows = Math.ceil(n / cols), shapes = [], y = 0, zeilen = [];
    for (var r = 0; r < rows; r++) {
      var von = r * cols, bis = Math.min(n, von + cols), hMax = fit.size * LH * 2 + 2 * c.pad;
      for (var i = von; i < bis; i++) hMax = Math.max(hMax, fit.lines[i].length * fit.size * LH + 2 * c.pad);
      zeilen.push({ y: y, h: hMax, von: von, bis: bis });
      for (var j = von; j < bis; j++) shapes.push(kasten((j - von) * (w + gapX), y, w, hMax, fit, j, st));
      y += hMax + gapY;
    }
    if (pfeile) {
      zeilen.forEach(function (rz, r) {
        for (var i = rz.von; i < rz.bis - 1; i++) { var x0 = (i - rz.von) * (w + gapX) + w, ym = rz.y + rz.h / 2; shapes.push({ t: 'pfeil', pts: [[x0 + 1.2, ym], [x0 + gapX - 1.2, ym]], col: st.linie, lw: 0.7 }); }
        if (r < zeilen.length - 1) {
          var nx = zeilen[r + 1], cxL = (rz.bis - 1 - rz.von) * (w + gapX) + w / 2, cxF = w / 2, yu = rz.y + rz.h, ym2 = yu + gapY / 2;
          shapes.push({ t: 'pfeil', pts: [[cxL, yu + 0.8], [cxL, ym2], [cxF, ym2], [cxF, nx.y - 1]], col: st.linie, lw: 0.7 });
        }
      });
    }
    return { shapes: shapes, H: y - gapY, hinw: hinw };
  }
  function planListe(d, st, B, c) {
    var z = d.zeilen.map(function (s) { return s.trim(); });
    if (d.richtung === 'neben') return planRaster(z, st, B, c, Math.min(z.length, B >= 200 ? 5 : 4), 3, 3, false);
    var hinw = [], fit = passe(z, B - 2 * c.pad - 2, null, c.base, c.min, false); hinweisAus([fit], hinw);
    var shapes = [], y = 0, gap = 2.5;
    z.forEach(function (_, i) {
      var h = Math.max(fit.size * LH * 2 + 2 * c.pad - 2, fit.lines[i].length * fit.size * LH + 2 * c.pad);
      shapes.push(kasten(0, y, B, h, fit, i, st, { align: 'l', pad: c.pad + 1 }));
      y += h + gap;
    });
    return { shapes: shapes, H: y - gap, hinw: hinw };
  }
  function planAblauf(d, st, B, c) {
    var z = d.zeilen.map(function (s) { return s.trim(); }), n = z.length;
    var cols = n <= 4 ? n : B >= 200 && n <= 5 ? n : n <= 6 ? 3 : n === 9 ? 3 : 4;
    return planRaster(z, st, B, c, cols, 9, 10, true);
  }
  function planKreislauf(d, st, B, c) {
    var z = d.zeilen.map(function (s) { return s.trim(); }), n = z.length, hinw = [];
    var H = B * 0.75, nw = B * 0.34 * Math.min(1, Math.sqrt(4 / n)), nh, rx, ry, pos, versuche = 0;
    function lege() {
      nh = Math.max(nw * 0.5, c.base * 2.6); rx = (B - nw) / 2; ry = (H - nh) / 2;
      pos = z.map(function (_, i) { var th = -Math.PI / 2 + 2 * Math.PI * i / n; return { th: th, x: B / 2 + rx * Math.cos(th), y: H / 2 + ry * Math.sin(th) }; });
    }
    function ueberlappt() {
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (Math.abs(pos[i].x - pos[j].x) < nw + 1.5 && Math.abs(pos[i].y - pos[j].y) < nh + 1.5) return true;
      return false;
    }
    lege();
    while (ueberlappt() && versuche++ < 40) { nw *= 0.94; lege(); }
    var ok = !ueberlappt();
    if (!ok) hinw.push('Die Stationen liegen zu dicht. Nimm weniger Stationen, oder mach das Schaubild breiter.');
    var fit = passe(z, nw - 2 * 1.5, nh - 2, c.base, c.min, false); hinweisAus([fit], hinw);
    var shapes = [];
    function drin(p, k) { return Math.abs(p[0] - pos[k].x) < nw / 2 + 1.6 && Math.abs(p[1] - pos[k].y) < nh / 2 + 1.6; }
    for (var i = 0; i < n; i++) {
      var k = (i + 1) % n, a0 = pos[i].th, a1 = pos[k].th; if (a1 <= a0) a1 += 2 * Math.PI;
      var pts = [], laeuft = false;
      for (var s = 0; s <= 60; s++) {
        var th = a0 + (a1 - a0) * s / 60, p = [B / 2 + rx * Math.cos(th), H / 2 + ry * Math.sin(th)];
        if (!drin(p, i) && !drin(p, k)) pts.push(p);
      }
      if (pts.length >= 3) shapes.push({ t: 'pfeil', pts: pts, col: st.linie, lw: 0.7 });
    }
    for (var m = 0; m < n; m++) shapes.push(kasten(pos[m].x - nw / 2, pos[m].y - nh / 2, nw, nh, fit, m, st, { r: 2.5, pad: 1.5 }));
    return { shapes: shapes, H: H, hinw: hinw };
  }
  /* umgekehrt = Trichter: oben breit, unten schmal */
  function planPyramide(d, st, B, c, umgekehrt) {
    var z = d.zeilen.map(function (s) { return s.trim(); }), n = z.length, hinw = [], gap = 1.2;
    var lh = Math.min(26, Math.max(11, B * 0.8 / n)), H = n * lh + (n - 1) * gap, w0 = B * (umgekehrt ? 0.26 : 0.16);
    function wAt(y) { var f = Math.max(0, Math.min(1, y / H)); return umgekehrt ? B - (B - w0) * f : w0 + (B - w0) * f; }
    var gem = z.map(function (t, i) { var y0 = i * (lh + gap); return passe([t], Math.max(6, Math.min(wAt(y0 + lh * 0.3), wAt(y0 + lh * 0.7)) - 2 * 1.8), lh - 1.6, c.base, c.min, false); });
    hinweisAus(gem, hinw);
    var shapes = [];
    z.forEach(function (_, i) {
      var y0 = i * (lh + gap), y1 = y0 + lh, a = wAt(y0), b = wAt(y1);
      shapes.push({ t: 'poly', pts: [[(B - a) / 2, y0], [(B + a) / 2, y0], [(B + b) / 2, y1], [(B - b) / 2, y1]], fill: st.fill, stroke: st.stroke, sw: 0.5 });
      shapes.push({ t: 'text', x: B / 2, y: y0 + lh / 2, lines: gem[i].lines[0].map(function (s) { return { s: s }; }), size: gem[i].size, col: st.tcol, align: 'c' });
    });
    return { shapes: shapes, H: H, hinw: hinw };
  }
  function planAufbau(d, st, B, c) {
    var b = parseBaum(d.zeilen), hinw = [], K = b.knoten, shapes = [];
    var blaetter = K.filter(function (k) { return !k.kinder.length; }).length, slot = B / Math.max(1, blaetter);
    var wBox = Math.min(slot - 2, 60);
    if (wBox < 14) hinw.push('Zu viele Elemente liegen nebeneinander. Verteile sie auf mehr Ebenen, oder mach das Schaubild breiter.');
    wBox = Math.max(wBox, 8);
    var x = 0;
    (function ort(k) {
      if (!k.kinder.length) { k.cx = (x + 0.5) * slot; x++; }
      else { k.kinder.forEach(ort); k.cx = (k.kinder[0].cx + k.kinder[k.kinder.length - 1].cx) / 2; }
    })({ kinder: b.wurzeln });
    var tiefe = 0; K.forEach(function (k) { tiefe = Math.max(tiefe, k.ebene + 1); });
    var hMax = c.praes ? 24 : 18, fit = passe(K.map(function (k) { return k.text; }), wBox - 2 * 1.5, hMax - 2, c.base, c.min, false); hinweisAus([fit], hinw);
    var hRow = Math.max(fit.size * LH * 2 + 2 * 2, fit.hoch + 2 * 2), gapV = 9;
    K.forEach(function (k) { k.y = k.ebene * (hRow + gapV); });
    K.forEach(function (k) {
      if (!k.kinder.length) return;
      var yu = k.y + hRow, ym = yu + gapV / 2, x0 = k.kinder[0].cx, x1 = k.kinder[k.kinder.length - 1].cx;
      shapes.push({ t: 'linie', pts: [[k.cx, yu], [k.cx, ym]], col: st.linie, lw: 0.6 });
      if (x1 > x0) shapes.push({ t: 'linie', pts: [[x0, ym], [x1, ym]], col: st.linie, lw: 0.6 });
      k.kinder.forEach(function (ch) { shapes.push({ t: 'linie', pts: [[ch.cx, ym], [ch.cx, ch.y]], col: st.linie, lw: 0.6 }); });
    });
    K.forEach(function (k, i) { shapes.push(kasten(k.cx - wBox / 2, k.y, wBox, hRow, fit, i, st, { pad: 1.5 })); });
    return { shapes: shapes, H: tiefe * hRow + (tiefe - 1) * gapV, hinw: hinw };
  }
  function planGegen(d, st, B, c) {
    var g = parseGegen(d.zeilen).spalten, hinw = [], gap = 6, w = (B - gap) / 2, shapes = [];
    var tSize = c.base * 1.15;
    var tfit = passe(g.map(function (s) { return s.titel; }), w - 2 * c.pad, null, tSize, c.min, true); hinweisAus([tfit], hinw);
    var hT = Math.max(tfit.size * LH * 1.6 + 2 * c.pad - 2, tfit.hoch + 2 * c.pad - 2);
    var alle = []; g.forEach(function (s) { s.punkte.forEach(function (p) { alle.push(p); }); });
    var bw = breite('• ', c.base, false), textW = w - 2 * c.pad - bw;
    var pfit = alle.length ? passe(alle, textW, null, c.base, c.min, false) : { size: c.base, lines: [], hoch: 0, ok: true }; hinweisAus([pfit], hinw);
    var hK = 0, spaltenH = g.map(function (s, si) {
      var off = 0; for (var q = 0; q < si; q++) off += g[q].punkte.length;
      var h = 2 * c.pad; s.punkte.forEach(function (_, pi) { h += pfit.lines[off + pi].length * pfit.size * LH + (pi ? 1.2 : 0); });
      return h;
    });
    hK = Math.max.apply(null, spaltenH.concat([pfit.size * LH * 2 + 2 * c.pad]));
    var off2 = 0;
    g.forEach(function (s, si) {
      var x = si * (w + gap);
      shapes.push({ t: 'box', x: x, y: 0, w: w, h: hT, r: 2, fill: st.titelFill, stroke: st.titelStroke, sw: 0.5, lines: tfit.lines[si].map(function (t) { return { s: t, fett: true }; }), size: tfit.size, tcol: st.titelText, align: 'c' });
      shapes.push({ t: 'box', x: x, y: hT + 1.5, w: w, h: hK, r: 2, fill: st.koerperFill, stroke: st.stroke || st.akzent, sw: 0.5, lines: [], size: pfit.size, tcol: st.koerperText, align: 'l' });
      var y = hT + 1.5 + c.pad;
      s.punkte.forEach(function (_, pi) {
        var zl = pfit.lines[off2 + pi];
        shapes.push({ t: 'text', x: x + c.pad, y: y, top: true, lines: [{ s: '•' }], size: pfit.size, col: st.linie, align: 'l' });
        shapes.push({ t: 'text', x: x + c.pad + bw, y: y, top: true, lines: zl.map(function (t) { return { s: t }; }), size: pfit.size, col: st.koerperText, align: 'l' });
        y += zl.length * pfit.size * LH + 1.2;
      });
      off2 += s.punkte.length;
    });
    return { shapes: shapes, H: hT + 1.5 + hK, hinw: hinw };
  }
  /* Formen um dy nach unten schieben */
  function verschiebe(shapes, dy) {
    shapes.forEach(function (f) { if (f.pts) f.pts = f.pts.map(function (p) { return [p[0], p[1] + dy]; }); if (typeof f.y === 'number') f.y += dy; });
    return shapes;
  }
  /* Matrix 2 × 2: zwei Gegenüberstellungen übereinander */
  function planMatrix(d, st, B, c) {
    var g = parseMatrix(d.zeilen).spalten, gap = 6;
    function zeilenVon(a, b) { return [a.titel].concat(a.punkte.map(function (p) { return '  ' + p; }), [b.titel], b.punkte.map(function (p) { return '  ' + p; })); }
    var oben = planGegen({ zeilen: zeilenVon(g[0], g[1]) }, st, B, c), unten = planGegen({ zeilen: zeilenVon(g[2], g[3]) }, st, B, c);
    var hinw = oben.hinw.slice(); unten.hinw.forEach(function (h) { if (hinw.indexOf(h) < 0) hinw.push(h); });
    return { shapes: oben.shapes.concat(verschiebe(unten.shapes, oben.H + gap)), H: oben.H + gap + unten.H, hinw: hinw };
  }
  /* Stufen: gleich breite Kästen, jeder höher als der vorige; Text oben in der Stufe */
  function planStufen(d, st, B, c) {
    var z = d.zeilen.map(function (s) { return s.trim(); }), n = z.length, hinw = [], gap = 1.5, w = (B - (n - 1) * gap) / n;
    if (w < 14) hinw.push('Zu viele Stufen für diese Breite. Nimm weniger Stufen, oder mach das Schaubild breiter.');
    var fit = passe(z, Math.max(6, w - 2 * 1.8), null, c.base, c.min, false); hinweisAus([fit], hinw);
    var tH = Math.max(fit.size * LH * 2, fit.hoch) + 2 * c.pad, step = Math.max(tH * 0.55, 5), H = tH + (n - 1) * step, shapes = [];
    z.forEach(function (_, i) {
      var h = tH + i * step, x = i * (w + gap), y = H - h;
      shapes.push({ t: 'box', x: x, y: y, w: w, h: h, r: 2, fill: st.fill, stroke: st.stroke, sw: 0.5, lines: [], size: fit.size, tcol: st.tcol, align: 'c' });
      shapes.push({ t: 'text', x: x + w / 2, y: y + c.pad, top: true, lines: fit.lines[i].map(function (s) { return { s: s }; }), size: fit.size, col: st.tcol, align: 'c' });
    });
    return { shapes: shapes, H: H, hinw: hinw };
  }
  /* Venn: zwei Kreise nebeneinander oder drei im Dreieck, halb durchsichtig; Namen im eigenen Teil, Mitte in der Schnittmenge */
  function planVenn(d, st, B, c) {
    var v = parseVenn(d.zeilen), k = v.kreise.length, hinw = [], shapes = [], R, pos, H, dist;
    var alpha = st.hell ? 0.75 : 0.35, fl = st.hell ? st.flaeche : st.akzent;
    var einfach = mischeHex('#FFFFFF', fl, alpha), doppelt = mischeHex(einfach, fl, alpha);
    if (k === 2) {
      R = Math.min(B / 3.1, 60); dist = 1.1 * R;
      var x0 = (B - 2 * R - dist) / 2 + R;
      pos = [[x0, R], [x0 + dist, R]]; H = 2 * R;
    } else {
      R = Math.min(B / 3.1, 50); dist = 1.1 * R;
      pos = [[B / 2 - dist / 2, R], [B / 2 + dist / 2, R], [B / 2, R + dist * 0.866]]; H = 2 * R + dist * 0.866;
    }
    var mx = 0, my = 0; pos.forEach(function (p) { mx += p[0] / k; my += p[1] / k; });
    pos.forEach(function (p) { shapes.push({ t: 'kreis', x: p[0], y: p[1], r: R, fill: fl, alpha: alpha, stroke: st.akzent, sw: 0.6 }); });
    var lw = R * (k === 2 ? 0.8 : 0.75), fit = passe(v.kreise, lw, R * 0.8, c.base * 1.1, c.min, true); hinweisAus([fit], hinw);
    pos.forEach(function (p, i) {
      var dx = p[0] - mx, dy = p[1] - my, l = Math.sqrt(dx * dx + dy * dy) || 1, s = R * (k === 2 ? 0.48 : 0.5);
      shapes.push({ t: 'text', x: p[0] + dx / l * s, y: p[1] + dy / l * s, lines: fit.lines[i].map(function (x) { return { s: x, fett: true }; }), size: fit.size, col: textAuf(einfach, st.text), align: 'c' });
    });
    if (v.mitte) {
      var mw = R * (k === 2 ? 0.75 : 0.5), mf = passe([v.mitte], mw, R * (k === 2 ? 1.2 : 0.6), c.base, c.min, false); hinweisAus([mf], hinw);
      shapes.push({ t: 'text', x: mx, y: my, lines: mf.lines[0].map(function (x) { return { s: x }; }), size: mf.size, col: textAuf(k === 3 ? mischeHex(doppelt, fl, alpha) : doppelt, st.text), align: 'c' });
    }
    return { shapes: shapes, H: H, hinw: hinw };
  }
  /* Mittelpunkt mit Strahlen: erste Zeile in der Mitte, die anderen rundherum (wie im Kreislauf verteilt) */
  function planStrahlen(d, st, B, c) {
    var z = d.zeilen.map(function (s) { return s.trim(); }), aussen = z.slice(1), n = aussen.length, hinw = [], shapes = [];
    var H = B * 0.7, nw = B * 0.26 * Math.min(1, Math.sqrt(5 / n)), nh, rx, ry, pos, versuche = 0;
    function lege() {
      nh = Math.max(nw * 0.45, c.base * 2.6); rx = (B - nw) / 2; ry = (H - nh) / 2;
      pos = aussen.map(function (_, i) { var th = -Math.PI / 2 + 2 * Math.PI * i / n; return { x: B / 2 + rx * Math.cos(th), y: H / 2 + ry * Math.sin(th) }; });
    }
    function ueberlappt() {
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (Math.abs(pos[i].x - pos[j].x) < nw + 1.5 && Math.abs(pos[i].y - pos[j].y) < nh + 1.5) return true;
      return false;
    }
    lege();
    while (ueberlappt() && versuche++ < 40) { nw *= 0.94; lege(); }
    if (ueberlappt()) hinw.push('Die Strahlen liegen zu dicht. Nimm weniger Strahlen, oder mach das Schaubild breiter.');
    var cw = Math.min(B * 0.3, nw * 1.35), ch = nh * 1.25, k2 = 0;
    function trifft() { return pos.some(function (p) { return Math.abs(p.x - B / 2) < (cw + nw) / 2 + 2 && Math.abs(p.y - H / 2) < (ch + nh) / 2 + 2; }); }
    while (trifft() && k2++ < 40) { cw *= 0.94; ch = Math.max(nh, ch * 0.97); }
    var fit = passe(aussen, nw - 2 * 1.5, nh - 2, c.base, c.min, false), mfit = passe([z[0]], cw - 2 * 1.5, ch - 2, c.base * 1.15, c.min, true); hinweisAus([fit, mfit], hinw);
    pos.forEach(function (p) { shapes.push({ t: 'linie', pts: [[B / 2, H / 2], [p.x, p.y]], col: st.linie, lw: 0.7 }); });
    shapes.push(kasten(B / 2 - cw / 2, H / 2 - ch / 2, cw, ch, mfit, 0, st, { r: 3, pad: 1.5, fett: true }));
    pos.forEach(function (p, i) { shapes.push(kasten(p.x - nw / 2, p.y - nh / 2, nw, nh, fit, i, st, { r: 2.5, pad: 1.5 })); });
    return { shapes: shapes, H: H, hinw: hinw };
  }
  function planZeit(d, st, B, c) {
    var e = parseZeit(d.zeilen), n = e.length, hinw = [], shapes = [];
    var wb = Math.min(55, (2 * B / (n - 1) - 3) / (1 + 2 / (n - 1)));
    if (wb < 16) hinw.push('Zu viele Ereignisse für diese Breite. Mach das Schaubild breiter, oder nimm weniger Ereignisse.');
    wb = Math.max(wb, 8);
    var m = wb / 2, abst = (B - wb) / (n - 1), fett = true;
    /* Zeit (fett) und Text getrennt umbrechen, aber mit einer gemeinsamen Schriftgrösse */
    var hMax = c.praes ? 34 : 26, size = c.base, res;
    for (;;) {
      res = e.map(function (x) { return { zl: x.zeit ? umbruch(x.zeit, size, true, wb - 2 * 1.5, false) : [], tl: x.text ? umbruch(x.text, size, false, wb - 2 * 1.5, false) : [] }; });
      var breitOk = res.every(function (r, i) { return !zuBreit(r.zl, size, true, wb - 3) && !zuBreit(r.tl, size, false, wb - 3); });
      var hoch = Math.max.apply(null, res.map(function (r) { return (r.zl.length + r.tl.length) * size * LH; }));
      if (breitOk && hoch + 3 <= hMax) break;
      if (size <= c.min + 1e-6) {
        res = e.map(function (x) { return { zl: x.zeit ? umbruch(x.zeit, size, true, wb - 3, true) : [], tl: x.text ? umbruch(x.text, size, false, wb - 3, true) : [] }; });
        hoch = Math.max.apply(null, res.map(function (r) { return (r.zl.length + r.tl.length) * size * LH; }));
        if (hoch + 3 > hMax) hinw.push('Der Text passt nicht ganz in die Kästen. Kürze ihn, oder mach das Schaubild grösser.');
        else hinw.push('Ein langes Wort passt nicht in den Kasten und wird getrennt. Kürze es, oder mach das Schaubild breiter.');
        break;
      }
      size = Math.max(c.min, size - 0.2);
    }
    var hb = Math.max(size * LH * 2 + 3, Math.max.apply(null, res.map(function (r) { return (r.zl.length + r.tl.length) * size * LH + 3; }))), gapC = 6;
    var lineY = hb + gapC;
    shapes.push({ t: 'pfeil', pts: [[0, lineY], [B - 0.3, lineY]], col: st.linie, lw: 0.8 });
    e.forEach(function (x, i) {
      var cx = m + i * abst, oben = i % 2 === 0, y0 = oben ? 0 : lineY + gapC;
      shapes.push({ t: 'linie', pts: oben ? [[cx, hb], [cx, lineY]] : [[cx, lineY], [cx, lineY + gapC]], col: st.linie, lw: 0.5 });
      shapes.push({ t: 'box', x: cx - wb / 2, y: y0, w: wb, h: hb, r: 2, fill: st.fill, stroke: st.stroke, sw: 0.5,
        lines: res[i].zl.map(function (s) { return { s: s, fett: true }; }).concat(res[i].tl.map(function (s) { return { s: s }; })), size: size, tcol: st.tcol, align: 'c' });
    });
    e.forEach(function (x, i) { shapes.push({ t: 'kreis', x: m + i * abst, y: lineY, r: 2.1, fill: st.linie, stroke: '#FFFFFF', sw: 0.6 }); });
    return { shapes: shapes, H: lineY + gapC + hb, hinw: hinw };
  }
  /* -> { shapes, H, hinw, ok, boxen } */
  function plane(d, doc, B) {
    var praes = doc && doc.art === 'praesentation';
    var c = { praes: praes, base: praes ? 5.6 : 4.2, min: praes ? 3.4 : 2.8, pad: praes ? 3 : 2.5 };
    var st = farben(doc, d.farbweise), p;
    switch (d.art) {
      case 'ablauf': p = planAblauf(d, st, B, c); break;
      case 'kreislauf': p = planKreislauf(d, st, B, c); break;
      case 'pyramide': p = planPyramide(d, st, B, c); break;
      case 'aufbau': p = planAufbau(d, st, B, c); break;
      case 'gegenueberstellung': p = planGegen(d, st, B, c); break;
      case 'zeitstrahl': p = planZeit(d, st, B, c); break;
      case 'matrix': p = planMatrix(d, st, B, c); break;
      case 'trichter': p = planPyramide(d, st, B, c, true); break;
      case 'stufen': p = planStufen(d, st, B, c); break;
      case 'venn': p = planVenn(d, st, B, c); break;
      case 'strahlen': p = planStrahlen(d, st, B, c); break;
      default: p = planListe(d, st, B, c);
    }
    p.B = B; p.ok = !p.hinw.length; p.farbstand = st.stand;
    return p;
  }

  /* ---------- Zeichnen ---------- */
  function rrPfad(g, S, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo((x + r) * S, y * S);
    g.arcTo((x + w) * S, y * S, (x + w) * S, (y + h) * S, r * S); g.arcTo((x + w) * S, (y + h) * S, x * S, (y + h) * S, r * S);
    g.arcTo(x * S, (y + h) * S, x * S, y * S, r * S); g.arcTo(x * S, y * S, (x + w) * S, y * S, r * S); g.closePath();
  }
  function polyPfad(g, S, pts) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0] * S, p[1] * S); else g.moveTo(p[0] * S, p[1] * S); }); }
  function schreibe(g, S, lines, x, y, size, col, align, top) {
    g.font = fontStr(size * S, false); g.fillStyle = col; g.textAlign = align === 'l' ? 'left' : 'center'; g.textBaseline = 'middle';
    var h = lines.length * size * LH, y0 = top ? y : y - h / 2;
    lines.forEach(function (l, i) { g.font = fontStr(size * S, !!l.fett); g.fillText(l.s, x * S, (y0 + (i + 0.5) * size * LH) * S); });
  }
  function maleForm(g, S, f) {
    if (f.t === 'box') {
      rrPfad(g, S, f.x, f.y, f.w, f.h, f.r);
      if (f.fill) { g.fillStyle = f.fill; g.fill(); }
      if (f.stroke) { g.strokeStyle = f.stroke; g.lineWidth = f.sw * S; g.stroke(); }
      if (f.lines.length) { var pad = f.pad == null ? 2.5 : f.pad; schreibe(g, S, f.lines, f.align === 'l' ? f.x + pad : f.x + f.w / 2, f.y + f.h / 2, f.size, f.tcol, f.align); }
    } else if (f.t === 'poly') {
      polyPfad(g, S, f.pts); g.closePath();
      if (f.fill) { g.fillStyle = f.fill; g.fill(); }
      if (f.stroke) { g.strokeStyle = f.stroke; g.lineWidth = f.sw * S; g.lineJoin = 'round'; g.stroke(); }
    } else if (f.t === 'text') schreibe(g, S, f.lines, f.x, f.y, f.size, f.col, f.align, f.top);
    else if (f.t === 'kreis') {
      g.beginPath(); g.arc(f.x * S, f.y * S, f.r * S, 0, 2 * Math.PI);
      if (f.fill) { g.save(); if (f.alpha != null) g.globalAlpha = f.alpha; g.fillStyle = f.fill; g.fill(); g.restore(); }
      if (f.stroke) { g.strokeStyle = f.stroke; g.lineWidth = f.sw * S; g.stroke(); }
    } else if (f.t === 'linie' || f.t === 'pfeil') {
      var pts = f.pts.slice(), kopf = f.t === 'pfeil', hl = Math.max(2.4, f.lw * 4), tip = pts[pts.length - 1], u = null;
      if (kopf && pts.length >= 2) {
        var vor = pts[pts.length - 2], dx = tip[0] - vor[0], dy = tip[1] - vor[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
        u = [dx / len, dy / len];
        pts[pts.length - 1] = [tip[0] - u[0] * hl * 0.7, tip[1] - u[1] * hl * 0.7];
      }
      polyPfad(g, S, pts); g.strokeStyle = f.col; g.lineWidth = f.lw * S; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
      if (u) {
        var nx = -u[1], ny = u[0], hw = hl * 0.45;
        g.beginPath(); g.moveTo(tip[0] * S, tip[1] * S); g.lineTo((tip[0] - u[0] * hl + nx * hw) * S, (tip[1] - u[1] * hl + ny * hw) * S); g.lineTo((tip[0] - u[0] * hl - nx * hw) * S, (tip[1] - u[1] * hl - ny * hw) * S);
        g.closePath(); g.fillStyle = f.col; g.fill();
      }
    }
  }
  function ladeSchrift() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([document.fonts.load('500 16px Inter'), document.fonts.load('600 16px Inter')]).catch(function () {});
  }
  /* Zeichnet das Schaubild d für die Breite B (mm) mit ppm Bildpunkten je mm. -> Promise<{ canvas, B, H, plan }> */
  function zeichne(d, doc, B, ppm) {
    return ladeSchrift().then(function () {
      var p = plane(d, doc, B), S = ppm || Math.min(10, 2400 / Math.max(B, p.H));
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(B * S)); c.height = Math.max(1, Math.round(p.H * S));
      var g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      p.shapes.forEach(function (f) { maleForm(g, S, f); });
      return { canvas: c, B: B, H: p.H, plan: p, ppm: S };
    });
  }
  /* Fertiges PNG -> Promise<{ blob, B, H, plan }> */
  function png(d, doc, B) {
    return zeichne(d, doc || LW.zustand.doc, B).then(function (r) { return G.blobAusCanvas(r.canvas).then(function (blob) { r.blob = blob; return r; }); });
  }

  /* ---------- Dialog ---------- */
  function mini(a) {
    var s = el('span', { class: 'lw-sb-icon', 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 40 28" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + a.icon + '</svg>';   // feste Zeichenfolge aus diesem Modul
    return s;
  }
  function zeile(text, feld, klasse) { return el('label', { class: 'lw-sb-zeile' + (klasse ? ' ' + klasse : '') }, [el('span', { text: text }), feld]); }
  function dialog(blockId, start) {
    if (!G.bearbeitenOk('Ein Schaubild')) return false;
    var doc = LW.zustand.doc, ort = G.merkeOrt(), vorhanden = blockId ? G.finde(blockId) : null;
    if (blockId && (!vorhanden || !vorhanden.block.schaubild)) { ui.toast('Dieses Schaubild gibt es nicht mehr.', 'hinweis'); return false; }
    var neu = !vorhanden, istFolie = doc.art === 'praesentation';
    var d = vorhanden ? ordne(vorhanden.block.schaubild) : ordne(start && typeof start === 'object' ? start : { art: 'ablauf', zeilen: zeilenAus(ARTEN[1].beispiel) });
    var textStart = vorhanden || (start && start.zeilen) ? d.zeilen.join('\n') : artDef(d.art).beispiel;
    var rahmen = vorhanden ? vorhanden.rahmen : G.zielRahmen(ort);
    var breiteStart = vorhanden ? +vorhanden.block.b || 140 : G.passeBreite(rahmen, istFolie ? 200 : 150, 0.6);
    var altVonHand = vorhanden && !G.altIstAuto(vorhanden.block, vorhanden.block.schaubild) ? vorhanden.block.alt : null;
    var altFolgt = !altVonHand, zu = false, timer = null, laeuft = false, gestempelt = 0;

    var fText = el('textarea', { class: 'lw-eingabe lw-sb-text', rows: '9', 'aria-label': 'Text des Schaubilds, eine Zeile je Element', 'data-feld': 'text', spellcheck: 'true' });
    fText.value = textStart;
    var fBreite = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: String(MIN_B), max: String(Math.min(MAX_B, Math.floor(rahmen ? rahmen.b : MAX_B))), step: '5', value: String(Math.round(breiteStart)), 'aria-label': 'Breite in Millimetern', 'data-feld': 'breite' });
    var fFarbe = el('select', { class: 'lw-auswahl', 'aria-label': 'Farbweise', 'data-feld': 'farbweise' }, [el('option', { value: 'gefuellt', text: 'Akzentfarbe gefüllt' }), el('option', { value: 'hell', text: 'Hell mit Linie' })]);
    fFarbe.value = d.farbweise;
    var fRicht = el('select', { class: 'lw-auswahl', 'aria-label': 'Anordnung der Liste', 'data-feld': 'richtung' }, [el('option', { value: 'unten', text: 'Untereinander' }), el('option', { value: 'neben', text: 'Nebeneinander' })]);
    fRicht.value = d.richtung;
    var fAlt = el('textarea', { class: 'lw-eingabe', rows: '2', maxlength: '400', 'aria-label': 'Alternativtext', 'data-feld': 'alt' });
    if (altVonHand) fAlt.value = altVonHand;
    fAlt.addEventListener('input', function () { altFolgt = !fAlt.value.trim(); });
    var tipp = el('p', { class: 'lw-text-leise lw-sb-tipp', 'data-feld': 'tipp' });
    var zaehler = el('p', { class: 'lw-text-leise lw-sb-zaehler', 'aria-live': 'polite', 'data-feld': 'zaehler' });
    var vorschauRahmen = el('div', { class: 'lw-sb-vorschau lw-hell', 'data-feld': 'vorschau' });
    var meldung = el('p', { class: 'lw-text-leise lw-sb-meldung', 'aria-live': 'polite', 'data-feld': 'meldung' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var artKnoepfe = [];
    var galerie = el('div', { class: 'lw-sb-galerie', role: 'group', 'aria-label': 'Art des Schaubilds', 'data-feld': 'art' }, ARTEN.map(function (a) {
      var b = el('button', { type: 'button', class: 'lw-sb-art lw-w lw-wahlkarte', 'aria-label': a.name, 'aria-pressed': a.id === d.art ? 'true' : 'false', tabindex: a.id === d.art ? '0' : '-1', data: { art: a.id } }, [mini(a), el('span', { text: a.name })]);
      b.addEventListener('click', function () { setzeArt(a.id); });
      artKnoepfe.push(b); return b;
    }));
    galerie.addEventListener('keydown', function (e) {
      var i = artKnoepfe.indexOf(document.activeElement); if (i < 0) return;
      var z = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: artKnoepfe.length - 1 }[e.key];
      if (z == null) return; e.preventDefault(); z = Math.max(0, Math.min(artKnoepfe.length - 1, z));
      artKnoepfe[z].focus(); setzeArt(artKnoepfe[z].getAttribute('data-art'));
    });
    var einruecken = ui.knopf('Einrücken', 'klein', function () { ruecke(1); });
    var ausruecken = ui.knopf('Ausrücken', 'klein', function () { ruecke(-1); });
    einruecken.setAttribute('data-knopf', 'einruecken'); ausruecken.setAttribute('data-knopf', 'ausruecken');
    var rueckBox = el('div', { class: 'lw-sb-knoepfe' }, [einruecken, ausruecken]);
    var richtBox = zeile('Anordnung', fRicht, 'lw-sb-zeile--schmal');

    function ruecke(delta) {
      var a = fText.selectionStart, b = fText.selectionEnd, t = fText.value, s0 = t.lastIndexOf('\n', a - 1) + 1, e0 = t.indexOf('\n', Math.max(a, b - (b > a && t.charAt(b - 1) === '\n' ? 1 : 0)));
      if (e0 < 0) e0 = t.length;
      var teil = t.slice(s0, e0).split('\n').map(function (l) { return !l.trim() ? l : delta > 0 ? '  ' + l : l.replace(/^( {1,2}|\t)/, ''); }).join('\n');
      fText.value = t.slice(0, s0) + teil + t.slice(e0); fText.setSelectionRange(s0, s0 + teil.length); fText.focus(); plane();
    }
    function setzeArt(id) {
      if (d.art === id) return;
      var alt = artDef(d.art);
      if (!fText.value.trim() || fText.value.trim() === alt.beispiel.trim()) fText.value = artDef(id).beispiel;
      d.art = id;
      artKnoepfe.forEach(function (b) { var an = b.getAttribute('data-art') === id; b.setAttribute('aria-pressed', an ? 'true' : 'false'); b.setAttribute('tabindex', an ? '0' : '-1'); });
      zeigeVorschau();
    }
    function lies() {
      d.zeilen = zeilenAus(fText.value); d.farbweise = fFarbe.value; d.richtung = fRicht.value;
    }
    function sauber() { return ordne(d); }
    function zeigeVorschau() {
      timer = null; if (zu) return;
      lies();
      var a = artDef(d.art);
      tipp.textContent = a.tipp;
      richtBox.hidden = d.art !== 'liste'; rueckBox.hidden = !(d.art === 'aufbau' || d.art === 'gegenueberstellung' || d.art === 'matrix' || d.art === 'venn');
      zaehler.textContent = d.zeilen.length + ' von ' + MAX + ' Elementen';
      var s = ordne({ art: d.art, zeilen: d.zeilen, farbweise: d.farbweise, richtung: d.richtung }), m = mangel({ art: d.art, zeilen: d.zeilen });
      if (altFolgt && !m) fAlt.placeholder = altText(s);
      var mein = ++gestempelt;
      if (m) { vorschauRahmen.textContent = ''; meldung.textContent = m; return; }
      zeichne(s, doc, Math.max(MIN_B, parseFloat(fBreite.value) || breiteStart), 5).then(function (r) {
        if (zu || mein !== gestempelt) return;
        r.canvas.className = 'lw-sb-leinwand'; r.canvas.setAttribute('role', 'img'); r.canvas.setAttribute('aria-label', 'Vorschau des Schaubilds');
        vorschauRahmen.textContent = ''; vorschauRahmen.appendChild(r.canvas);
        meldung.textContent = r.plan.hinw.join(' ');
      }, function (e) { meldung.textContent = LW.fehlerText ? LW.fehlerText(e, 'Die Vorschau lässt sich nicht zeigen') : 'Die Vorschau lässt sich nicht zeigen.'; });
    }
    function plane() { clearTimeout(timer); timer = setTimeout(zeigeVorschau, 150); }
    fText.addEventListener('input', plane);
    [fFarbe, fRicht].forEach(function (f) { f.addEventListener('change', zeigeVorschau); });
    fBreite.addEventListener('input', plane);

    var inhalt = el('div', { class: 'lw-schaubild' }, [
      el('div', { class: 'lw-sb-links' }, [
        el('h3', { text: 'Art' }), galerie, tipp,
        el('h3', { text: 'Text' }), fText, el('div', { class: 'lw-sb-fuss' }, [zaehler, rueckBox]),
        el('div', { class: 'lw-sb-paar' }, [zeile('Breite auf der Seite in mm', fBreite, 'lw-sb-zeile--schmal'), zeile('Farbweise', fFarbe), richtBox]),
        zeile('Alternativtext für Vorleseprogramme (leer lassen: wird aus dem Inhalt gebildet)', fAlt),
        fehler
      ]),
      el('div', { class: 'lw-sb-rechts' }, [el('h3', { text: 'Vorschau' }), vorschauRahmen, meldung])
    ]);
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; return false; }
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Schaubild löschen', art: 'ghost', id: 'loeschen', aktion: function () { G.loeschen('Schaubild löschen', blockId); return true; } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      if (laeuft) return false;
      lies();
      var m = mangel({ art: d.art, zeilen: d.zeilen });
      if (m) return meldeFehler(m);
      var s = sauber(), breite = parseFloat(String(fBreite.value).replace(',', '.'));
      if (!(breite >= MIN_B)) return meldeFehler('Die Breite muss mindestens ' + MIN_B + ' mm sein.');
      var alt = altText(s), hand = altFolgt ? null : fAlt.value;
      laeuft = true;
      return png(s, doc, breite).then(function (r) {
        var b2 = G.passeBreite(rahmen, breite, r.H / r.B);
        return b2 < breite - 0.05 ? png(s, doc, b2) : r;   // Folie: zu hoch, also schmaler und neu gezeichnet
      }).then(function (r) {
        s.farbstand = r.plan.farbstand;
        function setze(block, rh, mm) {
          block.b = G.passeBreite(rahmen || rh, r.B, r.H / r.B); block.v = mm.hpx / mm.bpx;
          var daten = ordne(s); daten.farbstand = s.farbstand;
          G.setzeAlt(block, daten, alt, hand);
          block.schaubild = daten;
        }
        return neu ? G.einfuegen('Schaubild einfügen', r.blob, 'schaubild.png', ort, setze) : G.ersetzen('Schaubild ändern', blockId, r.blob, 'schaubild.png', setze);
      }).then(function (id) {
        laeuft = false;
        var f = G.finde(id); if (f) E.zeige(f.seite.id, id);
        ui.toast(neu ? 'Schaubild eingefügt. Doppelklick darauf: Schaubild ändern.' : 'Schaubild geändert.', 'ok');
        return true;
      }, function (e) { laeuft = false; meldeFehler(LW.fehlerText ? LW.fehlerText(e, 'Das Schaubild liess sich nicht ' + (neu ? 'einfügen' : 'ändern')) : 'Das Schaubild liess sich nicht speichern.'); return false; });
    } });
    var dlg = ui.dialog({ eingabe: true, titel: neu ? 'Schaubild einfügen' : 'Schaubild bearbeiten', breite: 1000, klasse: 'lw-dialog--schaubild', inhalt: inhalt, knoepfe: knoepfe,
      beimSchliessen: function () { zu = true; clearTimeout(timer); } });
    fText.focus();   // der Text ist das Erste, was man ändert (ui.dialog lässt einen Fokus im Dialog stehen)
    zeigeVorschau();
    return dlg;
  }

  /* ---------- Farben nach einem Designwechsel nachführen ---------- */
  var nachLauf = null;
  function nachfuehren(still) {
    var doc = LW.zustand.doc;
    if (!doc || LW.zustand.modus !== 'bearbeiten' || doc.nurLesen) { if (!still) ui.toast(G.aktiv(), 'hinweis'); return Promise.resolve(0); }
    var farbstand = function (fw) { return farben(doc, fw).stand; };
    var offen = G.alle('schaubild', doc).filter(function (x) { return x.block.schaubild.farbstand !== farbstand(x.block.schaubild.farbweise === 'hell' ? 'hell' : 'gefuellt'); });
    if (!offen.length) { if (!still) ui.toast('Alle Schaubilder haben schon die Farben des Designs.', 'ok'); return Promise.resolve(0); }
    var neuBlock = {};
    return Promise.all(offen.map(function (x) {
      var s = ordne(x.block.schaubild);
      return png(s, doc, +x.block.b || 140).then(function (r) { return LW.medien.ausBlob(r.blob, 'schaubild.png'); }).then(function (m) { return LW.medien.speichere(m); }).then(function (m) { neuBlock[x.block.id] = { id: m.id, v: m.hpx / m.bpx, stand: farbstand(s.farbweise) }; });
    })).then(function () {
      var n = 0;
      var ok = LW.aendern('Schaubildfarben ans Design anpassen', function (d) {
        G.alle('schaubild', d).forEach(function (x) {
          var nb = neuBlock[x.block.id]; if (!nb) return;
          x.block.medienId = nb.id; x.block.v = nb.v; x.block.schaubild.farbstand = nb.stand; n++;
        });
      }, still ? { anhaengen: true } : undefined);
      if (ok) ui.toast(n + (n === 1 ? ' Schaubild wurde' : ' Schaubilder wurden') + ' an die Designfarben angepasst.' + '', 'ok');
      return ok ? n : 0;
    }, function (e) { (ui.fehler ? ui.fehler('Die Schaubilder liessen sich nicht neu zeichnen', e) : ui.toast('Die Schaubilder liessen sich nicht neu zeichnen.', 'fehler')); return 0; });
  }

  /* ---------- Befehle ---------- */
  function init() {
    G = LW.grafik;
    if (!G) { console.error('65-schaubild: 83-grafik.js fehlt.'); return; }
    G.art('schaubild', { name: 'Schaubild', befehl: 'schaubild.bearbeiten' });
    LW.befehl('schaubild.einfuegen', { titel: 'Schaubild einfügen', funktion: 'W32', aktiv: G.aktiv, ausfuehren: function (arg) {
      // arg: Block-Id (bearbeiten), Objekt { art, zeilen? } (immer neu, auch wenn ein Schaubild gewählt ist) oder nichts
      var id = typeof arg === 'string' ? arg : arg && typeof arg === 'object' ? null : E.festGewaehlt(), f = id ? G.finde(id) : null;
      if (f && f.block.schaubild) return dialog(id);
      return dialog(null, arg && typeof arg === 'object' ? arg : null);
    } });
    LW.befehl('schaubild.bearbeiten', { titel: 'Schaubild bearbeiten', versteckt: true, aktiv: G.aktiv, ausfuehren: function (arg) {
      var id = typeof arg === 'string' ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
      if (!f || !f.block.schaubild) { ui.toast('Wähle zuerst ein Schaubild: Klicke darauf.', 'hinweis'); return false; }
      return dialog(id);
    } });
    LW.befehl('schaubild.farbenNachfuehren', { titel: 'Schaubildfarben ans Design anpassen', aktiv: G.aktiv, ausfuehren: function () { nachLauf = nachfuehren(false); return true; } });
    LW.an('design-geaendert', function () { setTimeout(function () { nachLauf = nachfuehren(true); }, 0); });   // erst nach dem LW.aendern des Designs (eigener Schritt)
    LW.funktionEcht('W32', 'schaubild.einfuegen');
    LW.funktionEcht('P9', 'schaubild.einfuegen');
    /* Material-Fenster: Reiter «Schaubilder» (Vertrag in MATERIAL-REGELN.md). Vorschau = kleine Zeichnung je Art, nichts wird geladen. */
    if (LW.material && LW.material.anbieter) LW.material.anbieter('schaubilder', {
      name: 'Schaubilder', symbol: 'organigramm',
      liste: function () { return ARTEN.map(function (a) { return { id: a.id, name: a.name, gruppe: 'Schaubilder', woerter: (a.wort + ' ' + (a.woerter || '') + ' schaubild smartart').toLowerCase() }; }); },
      vorschau: function (id, px) {
        var a = artDef(id), huelle = document.createElement('div'), n = Math.max(8, Math.round(+px || 48));
        huelle.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + a.icon + '</svg>';   // feste Zeichenfolge aus diesem Modul
        var s = huelle.firstChild; s.setAttribute('width', String(n)); s.setAttribute('height', String(Math.round(n * 0.7))); s.setAttribute('role', 'img'); s.setAttribute('aria-label', a.name);
        return s;
      },
      einfuegen: function (id) { return !!LW.fuehreAus('schaubild.einfuegen', { art: artDef(id).id }); },
      haeufig: ['ablauf', 'liste', 'kreislauf', 'aufbau', 'gegenueberstellung', 'zeitstrahl', 'pyramide', 'matrix', 'venn', 'strahlen']
    });
  }
  LW.an('start', init);

  LW.schaubild = {
    ARTEN: ARTEN, MAX: MAX, ordne: ordne, mangel: mangel, altText: altText, zeilenAus: zeilenAus, plane: plane, zeichne: zeichne, png: png, dialog: dialog,
    alle: function (doc) { return G ? G.alle('schaubild', doc) : []; }, nachfuehren: function (still) { return nachfuehren(!!still); },
    textAuf: textAuf, kontrast: kontrast, fertig: function () { return nachLauf || Promise.resolve(0); }
  };
})();

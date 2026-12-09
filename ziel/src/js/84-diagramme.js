/* == 84-diagramme.js: Diagramme aus Zahlen (W33, P10). Besitzer: Paket «Diagramme und Formeln» ==
   Bibliothek: Chart.js 4.6.2 (MIT), liegt bei der Seite (lib/chart.umd.min.js) und wird erst beim ersten Diagramm geladen.
   Im Dokument: Bildblock mit Feld `diagramm` = { v:1, art, titel, kategorien:[…], reihen:[{ name, werte:[Zahl|null], farbe? }], legende, werte, achseX, achseY, altAuto }.
   Runde 2: weitere Arten (gestapelt, Fläche, Säulen und Linie, Polarfläche, Netz, Punkte, Blasen) und Farbe je Reihe.
   Das Datenmodell bleibt: Punkte lesen die erste Spalte (kategorien) als Zahl nach rechts, Blasen lesen die ersten drei Zahlenspalten
   als nach rechts, nach oben und Grösse. Neu ist nur das freiwillige Feld `farbe` je Reihe ('@akzent' … oder fehlt = automatisch).
   Alte Dokumente (ohne farbe, mit den fünf alten Arten) laufen unverändert.
   Nicht drin (bewusst): zweite Achse, echte (in Word/PowerPoint bearbeitbare) Diagramme im Export. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, G = LW.grafik;
  /* icon: kleine Zeichnung (viewBox 0 0 40 28, Strich in currentColor) für die Auswahl im Material-Fenster */
  var ARTEN = [
    { id: 'saeulen', name: 'Säulen', wort: 'Säulendiagramm', woerter: 'säulen balken vergleich',
      icon: '<path d="M4 25h32"/><rect x="8" y="13" width="5" height="12"/><rect x="17.5" y="6" width="5" height="19"/><rect x="27" y="10" width="5" height="15"/>' },
    { id: 'stapelsaeulen', name: 'Säulen gestapelt', wort: 'Gestapeltes Säulendiagramm', woerter: 'gestapelt stapel säulen anteile summe',
      icon: '<path d="M4 25h32"/><rect x="8" y="11" width="5" height="14"/><rect x="8" y="18" width="5" height="7" fill="currentColor"/><rect x="17.5" y="5" width="5" height="20"/><rect x="17.5" y="15" width="5" height="10" fill="currentColor"/><rect x="27" y="9" width="5" height="16"/><rect x="27" y="19" width="5" height="6" fill="currentColor"/>' },
    { id: 'balken', name: 'Balken (liegend)', wort: 'Balkendiagramm', woerter: 'balken liegend rangliste',
      icon: '<path d="M5 2v24"/><rect x="5" y="5" width="21" height="4"/><rect x="5" y="12" width="29" height="4"/><rect x="5" y="19" width="14" height="4"/>' },
    { id: 'stapelbalken', name: 'Balken gestapelt', wort: 'Gestapeltes Balkendiagramm', woerter: 'gestapelt stapel balken liegend anteile',
      icon: '<path d="M5 2v24"/><rect x="5" y="5" width="23" height="4"/><rect x="5" y="5" width="11" height="4" fill="currentColor"/><rect x="5" y="12" width="30" height="4"/><rect x="5" y="12" width="17" height="4" fill="currentColor"/><rect x="5" y="19" width="16" height="4"/><rect x="5" y="19" width="6" height="4" fill="currentColor"/>' },
    { id: 'linien', name: 'Linien', wort: 'Liniendiagramm', woerter: 'linie verlauf zeit entwicklung kurve',
      icon: '<path d="M4 25h32M4 3v22"/><path d="M7 20l7-7 7 4 6-9 7 3"/>' },
    { id: 'flaeche', name: 'Fläche', wort: 'Flächendiagramm', woerter: 'fläche verlauf menge zeit',
      icon: '<path d="M4 25h32"/><path d="M5 25v-6l8-7 7 4 7-8 8 4v13z" fill="currentColor" fill-opacity=".35"/>' },
    { id: 'kombi', name: 'Säulen und Linie', wort: 'Diagramm mit Säulen und Linie', woerter: 'kombiniert säulen linie mischung',
      icon: '<path d="M4 25h32"/><rect x="7" y="14" width="5" height="11"/><rect x="17.5" y="9" width="5" height="16"/><rect x="28" y="16" width="5" height="9"/><path d="M9.5 9l10.5-5 10.5 6" stroke-width="2"/>' },
    { id: 'kreis', name: 'Kreis', wort: 'Kreisdiagramm', woerter: 'kreis torte anteile prozent',
      icon: '<circle cx="20" cy="14" r="11"/><path d="M20 14V3M20 14l9.5 5.5"/><path d="M20 14V3a11 11 0 0 1 9.5 5.5z" fill="currentColor"/>' },
    { id: 'ring', name: 'Ring', wort: 'Ringdiagramm', woerter: 'ring donut anteile prozent',
      icon: '<circle cx="20" cy="14" r="11"/><circle cx="20" cy="14" r="5.5"/><path d="M20 3v5.5M29.5 19.5l-4.8-2.7M10.5 19.5l4.8-2.7"/>' },
    { id: 'polar', name: 'Polarfläche', wort: 'Polarflächendiagramm', woerter: 'polar fläche kreis anteile',
      icon: '<path d="M20 14L20 3A11 11 0 0 1 29.53 8.5Z" fill="currentColor" fill-opacity=".5"/><path d="M20 14L26.06 10.5A7 7 0 0 1 23.5 20.06Z"/><path d="M20 14L24.5 21.79A9 9 0 0 1 12.21 18.5Z"/><path d="M20 14L11.34 19A10 10 0 0 1 20 4Z"/>' },
    { id: 'netz', name: 'Netz', wort: 'Netzdiagramm', woerter: 'netz radar spinne profil kompetenzen',
      icon: '<path d="M20 2l11.4 8.3-4.4 13.4H13l-4.4-13.4z"/><path d="M20 14V2M20 14l11.4-3.7M20 14l7 9.7M20 14l-7 9.7M20 14L8.6 10.3" stroke-width="1"/><path d="M20 6l8 5.4-4 8.1-9.3 1.8-2.3-9.8z" fill="currentColor" fill-opacity=".35"/>' },
    { id: 'punkte', name: 'Punkte (Streuung)', wort: 'Punktdiagramm', woerter: 'punkte streuung streudiagramm x y zusammenhang',
      icon: '<path d="M4 25h32M4 3v22"/><g fill="currentColor" stroke="none"><circle cx="10" cy="19" r="1.7"/><circle cx="15" cy="15" r="1.7"/><circle cx="19" cy="18" r="1.7"/><circle cx="24" cy="10" r="1.7"/><circle cx="30" cy="7" r="1.7"/><circle cx="27" cy="13" r="1.7"/></g>' },
    { id: 'blasen', name: 'Blasen', wort: 'Blasendiagramm', woerter: 'blasen grösse x y drei werte',
      icon: '<path d="M4 25h32M4 3v22"/><circle cx="12" cy="17" r="3.5" fill="currentColor" fill-opacity=".3"/><circle cx="22" cy="10" r="5.5" fill="currentColor" fill-opacity=".3"/><circle cx="31" cy="18" r="2.5" fill="currentColor" fill-opacity=".3"/>' }
  ];
  /* Farbe je Reihe: Rolle aus dem Design des Dokuments (wird beim Zeichnen mit LW.farbe aufgelöst) oder leer = automatisch */
  var FARBWAHL = [['', 'Farbe: automatisch'], ['@akzent', 'Akzent'], ['@flaeche', 'Fläche'], ['@linie', 'Linie'], ['@text', 'Text'], ['@ueberschrift', 'Überschrift']];
  function farbeOk(f) { return typeof f === 'string' && (/^#[0-9a-fA-F]{6}$/.test(f) || /^@(akzent|flaeche|linie|text|ueberschrift)$/.test(f)); }
  var MAX_ZEILEN = 20, MAX_REIHEN = 6, V = 0.6;   // V = Höhe / Breite des Bildes
  /* Farben: gut unterscheidbar, auch bei Rot-Grün-Schwäche (Reihenfolge nach Okabe und Ito, dazu das Kupferbraun des Werkzeugs).
     Später kann ein Farbdesign sie mit LW.diagramme.setzeFarben([...]) ersetzen. */
  var FARBEN = ['#0072B2', '#E69F00', '#009E73', '#8F3E2E', '#CC79A7', '#56B4E9', '#4C3826', '#F0E442'];
  var TEXT = '#2C100E', LINIE = '#D9CDBD';

  /* rund: eine Zahlenspalte, eine Farbe je Stück (Kreis, Ring, Polarfläche) */
  function rund(art) { return art === 'kreis' || art === 'ring' || art === 'polar'; }
  function gestapelt(art) { return art === 'stapelsaeulen' || art === 'stapelbalken'; }
  function liegendArt(art) { return art === 'balken' || art === 'stapelbalken'; }
  function xyArt(art) { return art === 'punkte' || art === 'blasen'; }
  function ohneAchsen(art) { return rund(art) || art === 'netz'; }
  function artDef(id) { for (var i = 0; i < ARTEN.length; i++) if (ARTEN[i].id === id) return ARTEN[i]; return ARTEN[0]; }

  /* Zahl aus Text: «12,5», «1'234.50», «1 234», «45 %». Leer -> null, unlesbar -> NaN */
  function zahl(t) {
    if (typeof t === 'number') return isFinite(t) ? t : NaN;
    var s = String(t == null ? '' : t).replace(/[\s  '’%]/g, '').replace(/−/g, '-');
    if (!s) return null;
    var p = s.lastIndexOf('.'), k = s.lastIndexOf(',');
    if (p >= 0 && k >= 0) s = p > k ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    else if (k >= 0) s = s.replace(',', '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
  }
  function zahlText(n) {
    if (n == null || !isFinite(n)) return '';
    return (Math.round(n * 1000) / 1000).toLocaleString('de-CH', { maximumFractionDigits: 3 });
  }

  /* Bringt Diagrammdaten in feste Form (auch für Daten aus einer Datei: nie ungeprüft übernehmen) */
  function ordne(d) {
    d = d && typeof d === 'object' ? d : {};
    var kat = (Array.isArray(d.kategorien) ? d.kategorien : []).slice(0, MAX_ZEILEN).map(function (k) { return String(k == null ? '' : k).slice(0, 80); });
    var reihen = (Array.isArray(d.reihen) ? d.reihen : []).slice(0, MAX_REIHEN).map(function (r) {
      r = r && typeof r === 'object' ? r : {};
      var w = (Array.isArray(r.werte) ? r.werte : []).slice(0, kat.length).map(function (x) { return typeof x === 'number' && isFinite(x) ? x : null; });
      while (w.length < kat.length) w.push(null);
      var aus = { name: String(r.name == null ? '' : r.name).slice(0, 80), werte: w };
      if (farbeOk(r.farbe)) aus.farbe = r.farbe;   // nur wenn gewählt: alte Daten behalten ihre Form
      return aus;
    });
    if (!reihen.length) reihen.push({ name: '', werte: kat.map(function () { return null; }) });
    return {
      v: 1, art: artDef(d.art).id, titel: String(d.titel == null ? '' : d.titel).slice(0, 160), kategorien: kat, reihen: reihen,
      legende: d.legende !== false, werte: !!d.werte, achseX: String(d.achseX == null ? '' : d.achseX).slice(0, 80), achseY: String(d.achseY == null ? '' : d.achseY).slice(0, 80),
      altAuto: typeof d.altAuto === 'string' ? d.altAuto : null
    };
  }
  /* Prüft, ob sich etwas zeichnen lässt. -> '' oder ein Satz, was fehlt */
  function mangel(d) {
    if (!d.kategorien.length) return 'Trage mindestens eine Zeile mit einer Zahl ein.';
    var hatZahl = false, i, j;
    for (i = 0; i < d.reihen.length; i++) for (j = 0; j < d.kategorien.length; j++) if (d.reihen[i].werte[j] != null) hatZahl = true;
    if (!hatZahl) return 'Trage mindestens eine Zahl ein.';
    if (rund(d.art)) {
      var w = d.reihen[0].werte, summe = 0;
      for (j = 0; j < w.length; j++) { if (w[j] != null && w[j] < 0) return 'Ein ' + artDef(d.art).wort + ' kann keine negativen Zahlen zeigen. Nimm Säulen oder Balken.'; summe += w[j] || 0; }
      if (!(summe > 0)) return 'Für ein ' + artDef(d.art).wort + ' braucht es in der ersten Zahlenspalte mindestens eine Zahl über null.';
    }
    if (d.art === 'netz' && d.kategorien.length < 3) return 'Ein Netzdiagramm braucht mindestens drei Zeilen: Jede Zeile ist eine Ecke des Netzes.';
    if (d.art === 'kombi' && d.reihen.length < 2) return 'Für Säulen und Linie braucht es mindestens zwei Zahlenspalten. Die letzte wird zur Linie, die anderen zu Säulen.';
    if (d.art === 'punkte') {
      for (j = 0; j < d.kategorien.length; j++) {
        var belegt = d.reihen.some(function (r) { return r.werte[j] != null; }), x = zahl(d.kategorien[j]);
        if (belegt && (x === null || isNaN(x))) return 'Für ein Punktdiagramm steht links in jeder Zeile eine Zahl: der Wert nach rechts. In Zeile ' + (j + 1) + ' steht keine Zahl.';
      }
    }
    if (d.art === 'blasen') {
      if (d.reihen.length < 3) return 'Ein Blasendiagramm braucht drei Zahlenspalten: nach rechts, nach oben und die Grösse der Blase.';
      var ganz = 0;
      for (j = 0; j < d.kategorien.length; j++) {
        var s = d.reihen[2].werte[j];
        if (s != null && s < 0) return 'Die Grösse einer Blase kann nicht negativ sein. Prüfe die dritte Zahlenspalte in Zeile ' + (j + 1) + '.';
        if (d.reihen[0].werte[j] != null && d.reihen[1].werte[j] != null && s != null) ganz++;
      }
      if (!ganz) return 'Für eine Blase braucht eine Zeile alle drei Zahlen: nach rechts, nach oben und die Grösse.';
    }
    return '';
  }
  /* Punkte aus den Daten: Blasen { x, y, s, name }; Punkte je Reihe [{ x, y }] */
  function blasenAus(d) {
    var out = [];
    if (d.reihen.length < 3) return out;
    d.kategorien.forEach(function (k, i) {
      var x = d.reihen[0].werte[i], y = d.reihen[1].werte[i], s = d.reihen[2].werte[i];
      if (x != null && y != null && s != null) out.push({ x: x, y: y, s: s, name: k || 'Blase ' + (out.length + 1) });
    });
    return out;
  }
  function punkteAus(d, reihe) {
    var out = [];
    d.kategorien.forEach(function (k, i) { var x = zahl(k), y = reihe.werte[i]; if (y != null && x !== null && !isNaN(x)) out.push({ x: x, y: y }); });
    return out;
  }
  /* Alternativtext aus den Daten (kurz: unter 250 Zeichen, sonst mahnt die Barrierefreiheits-Prüfung) */
  function altText(d) {
    var a = artDef(d.art), kopf = a.wort + (d.titel ? ' «' + d.titel + '»' : '') + '. ';
    var reihen = rund(d.art) ? d.reihen.slice(0, 1) : d.reihen, teile = [], text, n = 0;
    if (d.art === 'blasen') {
      var bl = blasenAus(d);
      bl.forEach(function (b) { teile.push(b.name + ': nach rechts ' + zahlText(b.x) + ', nach oben ' + zahlText(b.y) + ', Grösse ' + zahlText(b.s) + '.'); });
      text = kopf + teile.join(' ');
      if (text.length > 240) text = kopf + bl.length + (bl.length === 1 ? ' Blase' : ' Blasen') + '. Die Zahlen stehen im Text daneben.';
      return text.slice(0, 249);
    }
    reihen.forEach(function (r, ri) {
      var w = [];
      if (d.art === 'punkte') punkteAus(d, r).forEach(function (p) { w.push(zahlText(p.x) + ' / ' + zahlText(p.y)); });
      else d.kategorien.forEach(function (k, i) { if (r.werte[i] != null) w.push((k || 'Zeile ' + (i + 1)) + ' ' + zahlText(r.werte[i])); });
      var linie = d.art === 'kombi' && ri === reihen.length - 1 && reihen.length > 1 ? ' (Linie)' : '';
      if (w.length) teile.push((reihen.length > 1 || r.name ? (r.name || 'Reihe') + linie + ': ' : '') + w.join(', ') + '.');
    });
    text = kopf + (d.art === 'punkte' ? 'Punkte als Wert nach rechts / nach oben. ' : '') + teile.join(' ');
    if (text.length > 240) {
      reihen.forEach(function (r) { r.werte.forEach(function (x) { if (x != null) n++; }); });
      text = kopf + n + ' Werte in ' + d.kategorien.length + (d.kategorien.length === 1 ? ' Gruppe' : ' Gruppen') + (reihen.length > 1 ? ' und ' + reihen.length + ' Reihen' : '') + '. Die Zahlen stehen im Text daneben.';
    }
    return text.slice(0, 249);
  }

  /* ---------- Zeichnen mit Chart.js ---------- */
  function lade() {
    if (window.Chart && typeof window.Chart === 'function') return Promise.resolve(window.Chart);
    return LW.ladeSkript('lib/chart.umd.min.js').then(function () {
      if (typeof window.Chart !== 'function') throw new Error('Die Diagramm-Bibliothek ist geladen, aber unbrauchbar.');
      return window.Chart;
    });
  }
  function hell(hex) { var n = parseInt(String(hex).slice(1, 7), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150; }
  /* Farbe einer Reihe: gewählte Designfarbe (aufgelöst im offenen Dokument) oder die automatische Farbe an Stelle i */
  function farbeVon(reihe, i) {
    var f = reihe && reihe.farbe ? LW.farbe(LW.zustand && LW.zustand.doc, reihe.farbe, null) : null;
    return f || FARBEN[i % FARBEN.length];
  }
  var TYP = { linien: 'line', flaeche: 'line', kreis: 'pie', ring: 'doughnut', polar: 'polarArea', netz: 'radar', punkte: 'scatter', blasen: 'bubble' };
  /* Zeichnet d auf eine Leinwand der Breite px und gibt die Chart-Instanz zurück (Aufrufer ruft danach .destroy()). */
  function zeichne(Chart, canvas, d, px) {
    var hoch = Math.round(px * V), fs = Math.max(10, Math.round(px / 46)), r = rund(d.art), liegend = liegendArt(d.art), stapel = gestapelt(d.art);
    canvas.width = px; canvas.height = hoch;
    var reihen = r ? d.reihen.slice(0, 1) : d.art === 'blasen' ? [] : d.reihen;
    var schrift = { family: 'Inter, system-ui, sans-serif', size: fs };
    var datasets = reihen.map(function (reihe, i) {
      var farbe = farbeVon(reihe, i);
      var ds = { label: reihe.name || (reihen.length > 1 ? 'Reihe ' + (i + 1) : ''), data: reihe.werte.slice() };
      if (r) {
        ds.backgroundColor = d.kategorien.map(function (_, k) { return FARBEN[k % FARBEN.length]; }); ds.borderColor = '#FFFFFF'; ds.borderWidth = Math.max(1, px / 400);
      } else if (d.art === 'linien' || d.art === 'flaeche' || (d.art === 'kombi' && i === reihen.length - 1)) {
        ds.borderColor = farbe; ds.backgroundColor = d.art === 'flaeche' ? farbe + '59' : farbe; ds.borderWidth = Math.max(2, px / 320);
        ds.pointRadius = d.art === 'flaeche' ? Math.max(2, px / 400) : Math.max(3, px / 230); ds.pointBackgroundColor = farbe; ds.tension = 0; ds.spanGaps = true;
        ds.fill = d.art === 'flaeche' ? 'origin' : false;
        if (d.art === 'kombi') { ds.type = 'line'; ds.order = 0; }
      } else if (d.art === 'netz') {
        ds.borderColor = farbe; ds.backgroundColor = farbe + '33'; ds.borderWidth = Math.max(2, px / 400); ds.pointRadius = Math.max(2.5, px / 300); ds.pointBackgroundColor = farbe; ds.fill = true;
      } else if (d.art === 'punkte') {
        ds.data = punkteAus(d, reihe); ds.backgroundColor = farbe; ds.borderColor = farbe; ds.pointRadius = Math.max(3.5, px / 180); ds.showLine = false;
      } else {
        ds.backgroundColor = farbe; ds.borderWidth = stapel ? Math.max(1, px / 800) : 0; ds.borderColor = '#FFFFFF'; ds.maxBarThickness = px / 6;
        if (d.art === 'kombi') ds.order = 1;
      }
      return ds;
    });
    var blasen = d.art === 'blasen' ? blasenAus(d) : null;
    if (blasen) {
      var groesste = Math.max.apply(null, blasen.map(function (b) { return b.s; }).concat([0])), rMax = px / 16;
      datasets = [{ label: '', lwNamen: blasen.map(function (b) { return b.name; }), lwGroesse: blasen.map(function (b) { return b.s; }),
        data: blasen.map(function (b) { return { x: b.x, y: b.y, r: groesste > 0 ? Math.max(3, Math.sqrt(b.s / groesste) * rMax) : 3 }; }),   // Fläche wächst mit der Zahl
        backgroundColor: blasen.map(function (_, k) { return FARBEN[k % FARBEN.length] + 'B3'; }), borderColor: blasen.map(function (_, k) { return FARBEN[k % FARBEN.length]; }), borderWidth: Math.max(1, px / 600) }];
    }
    var zeigeLegende = d.legende && !blasen && (r || reihen.length > 1 || !!(reihen[0] && reihen[0].name));
    var weiss = { id: 'lwWeiss', beforeDraw: function (c) { var g = c.ctx; g.save(); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.restore(); } };
    var werte = { id: 'lwWerte', afterDatasetsDraw: function (c) {
      var g = c.ctx;
      if (blasen) {   // Namen stehen immer neben der Blase, die Grösse nur mit «Zahlen ins Diagramm schreiben»
        g.save(); g.font = '500 ' + Math.round(fs * 0.9) + 'px Inter, system-ui, sans-serif'; g.fillStyle = TEXT; g.textBaseline = 'middle'; g.textAlign = 'left';
        var ds0 = c.data.datasets[0], meta0 = c.getDatasetMeta(0);
        meta0.data.forEach(function (e, k) {
          var t = ds0.lwNamen[k] + (d.werte ? ' (' + zahlText(ds0.lwGroesse[k]) + ')' : '');
          g.fillText(t, e.x + (e.options && e.options.radius ? e.options.radius : ds0.data[k].r) + fs * 0.35, e.y);
        });
        g.restore(); return;
      }
      if (!d.werte) return;
      g.save(); g.font = '500 ' + Math.round(fs * 0.9) + 'px Inter, system-ui, sans-serif';
      c.data.datasets.forEach(function (ds, di) {
        var meta = c.getDatasetMeta(di); if (meta.hidden) return;
        var typ = meta.type;
        meta.data.forEach(function (e, k) {
          var roh = ds.data[k]; if (roh == null) return;
          var w = typeof roh === 'object' ? roh.y : roh; if (w == null) return;
          var t = zahlText(w);
          if (r) {
            if (e.endAngle - e.startAngle < 0.2) return;   // zu schmales Stück: keine Zahl
            if (d.art === 'polar' && e.outerRadius < fs * 1.6) return;
            var m = (e.startAngle + e.endAngle) / 2, rad = (e.innerRadius + e.outerRadius) / 2 + (d.art === 'kreis' ? e.outerRadius * 0.12 : 0);
            g.fillStyle = hell(ds.backgroundColor[k]) ? TEXT : '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(t, e.x + Math.cos(m) * rad, e.y + Math.sin(m) * rad);
          } else if (typ === 'bar' && stapel) {   // gestapelt: Zahl mitten ins Stück, wenn es Platz hat
            var lang = Math.abs(liegend ? e.x - e.base : e.y - e.base);
            if (lang < fs * (liegend ? 2.2 : 1.2)) return;
            g.fillStyle = hell(ds.backgroundColor) ? TEXT : '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
            if (liegend) g.fillText(t, (e.x + e.base) / 2, e.y); else g.fillText(t, e.x, (e.y + e.base) / 2);
          } else if (typ === 'bar' && liegend) {
            g.fillStyle = TEXT; g.textBaseline = 'middle'; g.textAlign = w < 0 ? 'right' : 'left';
            g.fillText(t, e.x + (w < 0 ? -1 : 1) * fs * 0.3, e.y);
          } else {
            g.fillStyle = TEXT; g.textAlign = 'center'; g.textBaseline = w < 0 ? 'top' : 'bottom';
            g.fillText(t, e.x, e.y + (w < 0 ? 1 : -1) * fs * (typ === 'bar' ? 0.2 : 0.55));
          }
        });
      });
      g.restore();
    } };
    function achse(titel, mitGitter) {
      return { title: { display: !!titel, text: titel, font: schrift, color: TEXT }, ticks: { font: schrift, color: TEXT }, grid: { display: mitGitter, color: LINIE, lineWidth: Math.max(1, px / 800) }, border: { color: TEXT }, beginAtZero: true };
    }
    function rundSkala(mitBeschriftung) {
      return { beginAtZero: true, angleLines: { color: LINIE }, grid: { color: LINIE, lineWidth: Math.max(1, px / 800) },
        pointLabels: { display: mitBeschriftung, font: schrift, color: TEXT }, ticks: { font: { family: schrift.family, size: Math.round(fs * 0.8) }, color: TEXT, backdropColor: 'rgba(255,255,255,0.85)', maxTicksLimit: 6 } };
    }
    var cfg = {
      type: TYP[d.art] || 'bar',
      data: { labels: d.kategorien.map(function (k, i) { return k || 'Zeile ' + (i + 1); }), datasets: datasets },
      options: {
        responsive: false, animation: false, devicePixelRatio: 1, locale: 'de-CH', events: [],
        indexAxis: liegend ? 'y' : 'x',
        layout: { padding: { top: fs * (d.werte ? 1.4 : 0.6), right: fs * (blasen ? 4 : d.werte && liegend ? 3 : 1), bottom: fs * 0.5, left: fs * 0.5 } },
        plugins: {
          legend: { display: zeigeLegende, position: r ? 'right' : 'bottom', labels: { font: schrift, color: TEXT, boxWidth: fs * 1.2, boxHeight: fs * 0.9, padding: fs * 0.7 } },
          title: { display: !!d.titel, text: d.titel, color: TEXT, font: { family: schrift.family, size: Math.round(fs * 1.25), weight: '600' }, padding: { bottom: fs * 0.8 } },
          tooltip: { enabled: false }
        }
      },
      plugins: [weiss, werte]
    };
    if (d.art === 'netz') cfg.options.scales = { r: rundSkala(true) };
    else if (d.art === 'polar') cfg.options.scales = { r: rundSkala(false) };
    else if (xyArt(d.art)) {
      cfg.options.scales = { x: achse(d.achseX, true), y: achse(d.achseY, true) };
      cfg.options.scales.x.type = 'linear'; cfg.options.scales.y.type = 'linear'; cfg.options.scales.x.beginAtZero = false;
      if (!blasen) cfg.options.scales.y.beginAtZero = false;   // Punkte: Achsen umfassen nur den Bereich der Werte
      if (blasen) { cfg.options.scales.x.grace = '10%'; cfg.options.scales.y.grace = '12%'; }
    } else if (!r) {
      cfg.options.scales = { x: achse(liegend ? d.achseY : d.achseX, liegend), y: achse(liegend ? d.achseX : d.achseY, !liegend) };
      if (stapel) { cfg.options.scales.x.stacked = true; cfg.options.scales.y.stacked = true; }
    }
    if (d.art === 'linien') cfg.options.scales.x.offset = true;   // Punkte nicht auf den Rand setzen (sonst stossen Zahl und Achse zusammen)
    return new Chart(canvas, cfg);
  }
  /* Fertiges PNG (1600 px breit) -> Promise<Blob> */
  function png(d) {
    return lade().then(function (Chart) {
      var c = document.createElement('canvas');
      var schriftDa = document.fonts && document.fonts.load ? document.fonts.load('16px Inter').catch(function () {}) : Promise.resolve();
      return Promise.resolve(schriftDa).then(function () {
        var ch = zeichne(Chart, c, d, 1600);
        return G.blobAusCanvas(c).then(function (b) { ch.destroy(); return b; }, function (e) { ch.destroy(); throw e; });
      });
    });
  }

  /* ---------- Daten aus einer Tabelle im Text ---------- */
  function ausTabelle(blockId) {
    var f = blockId ? LW.block(blockId) : null, t = f && f.block;
    if (!t || t.typ !== 'tabelle' || !Array.isArray(t.zeilen) || !t.zeilen.length) return null;
    var gitter = t.zeilen.map(function (z) { return z.map(function (c) { return c && !c.weg ? LW.textAus(c.html || '').replace(/\s+/g, ' ').trim() : ''; }); });
    return ausGitter(gitter, (t.kopfzeilen || 0) > 0 ? true : null);
  }
  /* Gitter aus Texten -> { kopf, kategorien, reihen }. Erste Spalte = Bezeichnungen. kopfSicher: true = erste Zeile sind Titel, false = sind Daten, null = selbst erkennen. */
  function ausGitter(gitter, kopfSicher) {
    gitter = gitter.filter(function (z) { return z.some(function (c) { return String(c).trim(); }); });
    if (!gitter.length) return null;
    var breite = Math.max.apply(null, gitter.map(function (z) { return z.length; }));
    if (breite < 2) { gitter = gitter.map(function (z) { return ['', z[0]]; }); breite = 2; }
    var erste = gitter[0], kopf = kopfSicher === true;
    if (kopfSicher == null) {
      var zahlen = erste.slice(1).map(zahl);
      kopf = zahlen.every(function (n) { return n === null || isNaN(n); });                       // Wörter in der ersten Zeile: Namen der Reihen
      // Jahreszahlen als Spaltentitel («Monat | 2025 | 2026»): links oben steht ein Wort, rechts nur ganze Zahlen von 1900 bis 2100
      if (!kopf && gitter.length > 1 && String(erste[0]).trim() && isNaN(zahl(erste[0])) && zahlen.every(function (n) { return n !== null && n >= 1900 && n <= 2100 && n % 1 === 0; })) kopf = true;
    }
    if (kopf && gitter.length < 2) kopf = false;
    var zeilen = (kopf ? gitter.slice(1) : gitter).slice(0, MAX_ZEILEN), nReihen = Math.min(MAX_REIHEN, breite - 1), reihen = [];
    for (var j = 0; j < nReihen; j++) {
      reihen.push({ name: kopf ? String(erste[j + 1] || '') : '', werte: zeilen.map(function (z) { var n = zahl(z[j + 1]); return n === null || isNaN(n) ? null : n; }) });
    }
    return { kopf: !!kopf, kategorien: zeilen.map(function (z) { return String(z[0] || ''); }), reihen: reihen, gekuerzt: (kopf ? gitter.length - 1 : gitter.length) > MAX_ZEILEN || breite - 1 > MAX_REIHEN };
  }

  /* ---------- Dialog ---------- */
  function beispiel(art) {
    return ordne({ art: art || 'saeulen', titel: '', kategorien: ['', '', ''], reihen: [{ name: '', werte: [null, null, null] }] });
  }
  /* Blasen brauchen drei Zahlenspalten: fehlende leer dazu */
  function mindestensSpalten(d) {
    var n = d.art === 'blasen' ? 3 : d.art === 'kombi' ? 2 : 1;
    while (d.reihen.length < n && d.reihen.length < MAX_REIHEN) d.reihen.push({ name: '', werte: d.kategorien.map(function () { return null; }) });
  }
  /* Was in der Spalte links und in den Zahlenspalten steht, je nach Art */
  function spaltenText(art) {
    if (art === 'punkte') return { links: 'Wert nach rechts', reihe: 'Name der Gruppe', hilfe: 'Links steht der Wert nach rechts (eine Zahl), in jeder Zahlenspalte der Wert nach oben. Jede Zahlenspalte ist eine Gruppe von Punkten mit eigener Farbe.' };
    if (art === 'blasen') return { links: 'Name der Blase', reihe: ['Nach rechts', 'Nach oben', 'Grösse'], hilfe: 'Links steht der Name der Blase. Erste Zahlenspalte: Wert nach rechts, zweite: Wert nach oben, dritte: Grösse der Blase.' };
    if (art === 'kombi') return { links: 'Bezeichnung', reihe: 'Name der Reihe', hilfe: 'Links steht, was gezählt wird. Die letzte Zahlenspalte wird als Linie gezeichnet, alle anderen als Säulen.' };
    if (art === 'netz') return { links: 'Ecke des Netzes', reihe: 'Name der Reihe', hilfe: 'Jede Zeile ist eine Ecke des Netzes (mindestens drei). Jede Zahlenspalte wird eine Fläche.' };
    if (gestapelt(art)) return { links: 'Bezeichnung', reihe: 'Name der Reihe', hilfe: 'Links steht, was gezählt wird. Die Zahlen einer Zeile werden aufeinander gestapelt, eine Farbe je Zahlenspalte.' };
    return { links: 'Bezeichnung', reihe: 'Name der Reihe', hilfe: 'Links steht, was gezählt wird, rechts die Zahl. Aus Excel kopierte Zellen kannst du hier einfügen.' };
  }
  function dialog(blockId, start) {
    if (!G.bearbeitenOk('Ein Diagramm')) return false;
    var ort = G.merkeOrt(), vorhanden = blockId ? G.finde(blockId) : null;
    if (blockId && (!vorhanden || !vorhanden.block.diagramm)) { ui.toast('Dieses Diagramm gibt es nicht mehr.', 'hinweis'); return false; }
    var neu = !vorhanden, hinweisStart = '';
    var d;
    if (vorhanden) d = ordne(vorhanden.block.diagramm);
    else if (start && Array.isArray(start.kategorien)) d = ordne(start);
    else {   // ohne Daten (auch { art } aus dem Material-Fenster): Zahlen aus der Tabelle an der Schreibmarke oder leere Zeilen
      var startArt = start && typeof start.art === 'string' ? artDef(start.art).id : 'saeulen';
      var t = ort.inTabelle ? ausTabelle(ort.inTabelle.blockId) : null;
      d = t ? ordne({ art: startArt, kategorien: t.kategorien, reihen: t.reihen }) : beispiel(startArt);
      if (t) hinweisStart = 'Die Zahlen stammen aus der Tabelle, in der die Schreibmarke steht.' + (t.gekuerzt ? ' Übernommen sind höchstens ' + MAX_ZEILEN + ' Zeilen und ' + MAX_REIHEN + ' Zahlenspalten.' : '');
    }
    var rahmen = vorhanden ? vorhanden.rahmen : G.zielRahmen(ort);
    var breiteStart = vorhanden ? +vorhanden.block.b || 120 : G.passeBreite(rahmen, 140, V);
    var altVonHand = vorhanden && !G.altIstAuto(vorhanden.block, vorhanden.block.diagramm) ? vorhanden.block.alt : null;
    mindestensSpalten(d);

    var fArt = el('select', { class: 'lw-auswahl', 'aria-label': 'Art des Diagramms', 'data-feld': 'art' }, ARTEN.map(function (a) { return el('option', { value: a.id, text: a.name }); }));
    fArt.value = d.art;
    var fTitel = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '160', value: d.titel, 'aria-label': 'Titel des Diagramms', 'data-feld': 'titel' });
    var fLegende = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'legende' }); fLegende.checked = d.legende;
    var fWerte = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'werte' }); fWerte.checked = d.werte;
    var fAchseX = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '80', value: d.achseX, 'aria-label': 'Beschriftung unten', 'data-feld': 'achse-x' });
    var fAchseY = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '80', value: d.achseY, 'aria-label': 'Beschriftung links', 'data-feld': 'achse-y' });
    var fBreite = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '30', max: String(Math.floor(rahmen ? rahmen.b : 300)), step: '5', value: String(Math.round(breiteStart)), 'aria-label': 'Breite in Millimetern', 'data-feld': 'breite' });
    var fAlt = el('textarea', { class: 'lw-eingabe', rows: '2', maxlength: '400', 'aria-label': 'Alternativtext', 'data-feld': 'alt' });
    var altFolgt = !altVonHand;
    fAlt.addEventListener('input', function () { altFolgt = !fAlt.value.trim(); });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var gitter = el('table', { class: 'lw-dg-gitter', 'data-feld': 'daten' });
    var leinwand = el('canvas', { class: 'lw-dg-vorschau', role: 'img', 'aria-label': 'Vorschau des Diagramms' });
    var vorschauText = el('p', { class: 'lw-text-leise lw-dg-vorschau-text', 'aria-live': 'polite' });
    var spaltenHilfe = el('p', { class: 'lw-text-leise', 'data-feld': 'spalten-hilfe', 'aria-live': 'polite' });
    var achsenBox = el('div', { class: 'lw-gf-paar' }, [G.zeile('Beschriftung unten', fAchseX), G.zeile('Beschriftung links', fAchseY)]);
    var chart = null, zu = false, timer = null, ungueltig = 0;

    /* Gitter: Zustand steht in den Eingabefeldern; lies() macht daraus d */
    function zelle(wert, art, r, c) {
      var i = el('input', { class: 'lw-eingabe lw-dg-zelle', type: 'text', value: wert, 'data-z': String(r), 'data-s': String(c), inputmode: art === 'zahl' ? 'decimal' : null,
        'aria-label': art === 'reihe' ? 'Name der Zahlenreihe ' + c : art === 'kat' ? 'Bezeichnung Zeile ' + r : 'Zahl Zeile ' + r + ', Reihe ' + c });
      i.addEventListener('input', plane);
      return i;
    }
    /* Farbe je Reihe: Auswahl unter dem Namen (bei Kreis, Ring, Polarfläche und Blasen bekommt jedes Stück eine eigene Farbe, darum dort verborgen) */
    function farbFeld(r, j) {
      var f = el('select', { class: 'lw-auswahl lw-dg-farbe', 'aria-label': 'Farbe der Zahlenreihe ' + (j + 1), 'data-farbe': String(j + 1) },
        FARBWAHL.map(function (x) { return el('option', { value: x[0], text: x[1] }); }));
      f.value = r.farbe && farbeOk(r.farbe) && r.farbe.charAt(0) === '@' ? r.farbe : '';
      f.addEventListener('change', zeigeVorschau);
      return f;
    }
    function baueGitter() {
      gitter.textContent = '';
      var st = spaltenText(d.art), ohneFarbe = rund(d.art) || d.art === 'blasen';
      spaltenHilfe.textContent = st.hilfe;
      var kopf = el('tr', {}, [el('th', { text: st.links, scope: 'col' })].concat(d.reihen.map(function (r, j) {
        var f = farbFeld(r, j);
        if (ohneFarbe) f.style.display = 'none';
        return el('th', { scope: 'col' }, el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--a1)' } }, [zelle(r.name, 'reihe', 0, j + 1), f]));
      })));
      gitter.appendChild(el('thead', {}, kopf));
      gitter.appendChild(el('tbody', {}, d.kategorien.map(function (k, i) {
        return el('tr', {}, [el('td', {}, zelle(k, 'kat', i + 1, 0))].concat(d.reihen.map(function (r, j) { return el('td', {}, zelle(r.rohtext && r.rohtext[i] != null ? r.rohtext[i] : zahlText(r.werte[i]), 'zahl', i + 1, j + 1)); })));
      })));
      kopf.querySelectorAll('input').forEach(function (i, j) { i.placeholder = Array.isArray(st.reihe) ? (st.reihe[j] || 'Wird nicht gezeichnet') : st.reihe; });
      gitter.querySelectorAll('input[data-s="0"]').forEach(function (i) { if (d.art === 'punkte') i.setAttribute('inputmode', 'decimal'); });
    }
    function lies() {
      ungueltig = 0;
      var kat = [], reihen = d.reihen.map(function () { return { name: '', werte: [], rohtext: [] }; });
      gitter.querySelectorAll('select[data-farbe]').forEach(function (f) { var c = +f.getAttribute('data-farbe'); if (reihen[c - 1] && f.value) reihen[c - 1].farbe = f.value; });
      gitter.querySelectorAll('input').forEach(function (i) {
        var r = +i.getAttribute('data-z'), c = +i.getAttribute('data-s');
        i.removeAttribute('aria-invalid');
        if (r === 0) reihen[c - 1].name = i.value.trim();
        else if (c === 0) kat[r - 1] = i.value.trim();
        else {
          var n = zahl(i.value);
          if (n !== null && isNaN(n)) { ungueltig++; i.setAttribute('aria-invalid', 'true'); n = null; }
          reihen[c - 1].werte[r - 1] = n; reihen[c - 1].rohtext[r - 1] = i.value;
        }
      });
      d.kategorien = kat; d.reihen = reihen;
      d.art = fArt.value; d.titel = fTitel.value.trim(); d.legende = fLegende.checked; d.werte = fWerte.checked;
      d.achseX = fAchseX.value.trim(); d.achseY = fAchseY.value.trim();
    }
    /* Für Zeichnen und Speichern: leere Zeilen am Ende weg, feste Form */
    function sauber() {
      var s = ordne(d), n = s.kategorien.length;
      while (n > 0 && !s.kategorien[n - 1] && s.reihen.every(function (r) { return r.werte[n - 1] == null; })) n--;
      s.kategorien = s.kategorien.slice(0, n); s.reihen.forEach(function (r) { r.werte = r.werte.slice(0, n); });
      var m = s.reihen.length;
      while (m > 1 && !s.reihen[m - 1].name && s.reihen[m - 1].werte.every(function (x) { return x == null; })) m--;
      s.reihen = s.reihen.slice(0, m);
      return s;
    }
    function zeigeVorschau() {
      timer = null; if (zu) return;
      lies();
      achsenBox.hidden = ohneAchsen(d.art);
      var s = sauber(), m = ungueltig ? 'In ' + (ungueltig === 1 ? 'einem Feld' : ungueltig + ' Feldern') + ' steht keine Zahl. Erlaubt sind Ziffern, Komma oder Punkt, zum Beispiel 12,5.' : mangel(s);
      if (altFolgt) fAlt.placeholder = altText(s);
      if (chart) { chart.destroy(); chart = null; }
      if (m) { leinwand.hidden = true; vorschauText.textContent = m; return; }
      vorschauText.textContent = rund(s.art) && s.reihen.length > 1 ? 'Ein ' + artDef(s.art).wort + ' zeigt nur die erste Zahlenspalte.' : s.art === 'blasen' && s.reihen.length > 3 ? 'Ein Blasendiagramm nutzt nur die ersten drei Zahlenspalten.' : '';
      leinwand.hidden = false;
      lade().then(function (Chart) { if (zu) return; if (chart) chart.destroy(); chart = zeichne(Chart, leinwand, s, 800); leinwand.style.width = '100%'; leinwand.style.height = 'auto'; }, function (e) { vorschauText.textContent = (LW.fehlerText ? LW.fehlerText(e, 'Die Vorschau geht nicht') : 'Die Vorschau geht nicht. Versuche es noch einmal.'); });
    }
    function plane() { clearTimeout(timer); timer = setTimeout(zeigeVorschau, 200); }
    function aendereGitter(fn) { lies(); fn(); baueGitter(); zeigeVorschau(); }
    /* Einfügen aus Excel oder einer anderen Tabelle (Tabulatoren und Zeilen) */
    gitter.addEventListener('paste', function (e) {
      var roh = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
      if (!roh || (roh.indexOf('\t') < 0 && roh.replace(/\s+$/, '').indexOf('\n') < 0)) return;   // einzelner Wert: normales Einfügen
      e.preventDefault();
      var zellen = roh.replace(/\r/g, '').split('\n').map(function (z) { return z.split('\t'); });
      var t = ausGitter(zellen, null);
      if (!t) return;
      function nimm(x) { aendereGitter(function () { d.kategorien = x.kategorien; d.reihen = x.reihen; }); }
      nimm(t);
      var text = 'Eingefügt: ' + t.kategorien.length + ' Zeilen, ' + t.reihen.length + (t.reihen.length === 1 ? ' Zahlenspalte.' : ' Zahlenspalten.') + (t.gekuerzt ? ' Mehr hat nicht Platz.' : '');
      // Erste Zeile besteht aus Zahlen: Das Werkzeug kann nicht wissen, ob es Titel sind. Die Nutzerin entscheidet mit einem Knopf.
      if (!t.kopf && t.kategorien.length > 1) ui.toast(text, 'ok', { knoepfe: [{ text: 'Erste Zeile sind Titel', aktion: function () { if (!zu) nimm(ausGitter(zellen, true)); } }] });
      else ui.toast(text, 'ok');
    });
    [fLegende, fWerte].forEach(function (f) { f.addEventListener('change', zeigeVorschau); });
    fArt.addEventListener('change', function () { aendereGitter(function () { mindestensSpalten(d); }); });   // Spaltennamen und Hilfe passen zur Art
    [fTitel, fAchseX, fAchseY].forEach(function (f) { f.addEventListener('input', plane); });

    var gitterKnoepfe = el('div', { class: 'lw-gf-knoepfe' }, [
      ui.knopf('Zeile dazu', 'klein', function () { aendereGitter(function () { if (d.kategorien.length >= MAX_ZEILEN) { ui.toast('Mehr als ' + MAX_ZEILEN + ' Zeilen haben in einem Diagramm nicht Platz.', 'hinweis'); return; } d.kategorien.push(''); d.reihen.forEach(function (r) { r.werte.push(null); if (r.rohtext) r.rohtext.push(''); }); }); }, 'plus'),
      ui.knopf('Letzte Zeile weg', 'klein', function () { aendereGitter(function () { if (d.kategorien.length <= 1) return; d.kategorien.pop(); d.reihen.forEach(function (r) { r.werte.pop(); if (r.rohtext) r.rohtext.pop(); }); }); }),
      ui.knopf('Zahlenspalte dazu', 'klein', function () { aendereGitter(function () { if (d.reihen.length >= MAX_REIHEN) { ui.toast('Mehr als ' + MAX_REIHEN + ' Zahlenspalten haben in einem Diagramm nicht Platz.', 'hinweis'); return; } d.reihen.push({ name: '', werte: d.kategorien.map(function () { return null; }) }); }); }, 'plus'),
      ui.knopf('Letzte Spalte weg', 'klein', function () { aendereGitter(function () { if (d.reihen.length > 1) d.reihen.pop(); }); })
    ]);
    gitterKnoepfe.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('data-knopf', ['zeile-dazu', 'zeile-weg', 'spalte-dazu', 'spalte-weg'][i]); });
    if (altVonHand) fAlt.value = altVonHand;

    var inhalt = el('div', { class: 'lw-gf lw-dg' }, [
      el('div', { class: 'lw-gf-links lw-feldgruppe' }, [
        el('div', { class: 'lw-gf-paar' }, [G.zeile('Art', fArt), G.zeile('Titel (freiwillig)', fTitel)]),
        el('h3', { text: 'Zahlen' }),
        hinweisStart ? el('p', { class: 'lw-text-leise', text: hinweisStart }) : null,
        spaltenHilfe,
        el('div', { class: 'lw-dg-gitter-rahmen' }, gitter), gitterKnoepfe,
        el('label', { class: 'lw-schalter-zeile' }, [fWerte, 'Zahlen ins Diagramm schreiben']),
        el('label', { class: 'lw-schalter-zeile' }, [fLegende, 'Legende zeigen']),
        achsenBox,
        G.zeile('Breite auf der Seite in mm', fBreite, 'lw-gf-zeile--schmal'),
        G.zeile('Alternativtext für Vorleseprogramme (leer lassen: wird aus den Zahlen gebildet)', fAlt),
        fehler
      ]),
      el('div', { class: 'lw-gf-rechts' }, [el('h3', { text: 'Vorschau' }), el('div', { class: 'lw-dg-vorschau-rahmen lw-hell' }, [leinwand, vorschauText])])
    ]);
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; return false; }
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Diagramm löschen', art: 'ghost', id: 'loeschen', aktion: function () { G.loeschen('Diagramm löschen', blockId); return true; } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    var laeuft = false;
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      if (laeuft) return false;
      lies();
      if (ungueltig) return meldeFehler('In ' + (ungueltig === 1 ? 'einem Feld' : ungueltig + ' Feldern') + ' steht keine Zahl. Die Felder sind markiert.');
      var s = sauber(), m = mangel(s);
      if (m) return meldeFehler(m);
      var breite = parseFloat(fBreite.value);
      if (!(breite >= 30)) return meldeFehler('Die Breite muss mindestens 30 mm sein.');
      var alt = altText(s), hand = altFolgt ? null : fAlt.value;
      function setze(block, r) {
        block.b = G.passeBreite(r, breite, V); block.v = V;
        var daten = ordne(s);
        G.setzeAlt(block, daten, alt, hand);
        block.diagramm = daten;
      }
      laeuft = true;
      return png(s).then(function (blob) {
        return neu ? G.einfuegen('Diagramm einfügen', blob, 'diagramm.png', ort, setze) : G.ersetzen('Diagramm ändern', blockId, blob, 'diagramm.png', setze);
      }).then(function (id) {
        laeuft = false;
        var f = G.finde(id);
        if (f) E.zeige(f.seite.id, id);
        ui.toast(neu ? 'Diagramm eingefügt. Doppelklick darauf: Zahlen ändern.' : 'Diagramm geändert.', 'ok');
        return true;
      }, function (e) { laeuft = false; meldeFehler(LW.fehlerText ? LW.fehlerText(e, 'Das Diagramm liess sich nicht ' + (neu ? 'einfügen' : 'ändern')) : 'Das Diagramm liess sich nicht ' + (neu ? 'einfügen' : 'ändern') + '. Versuche es noch einmal.'); return false; });
    } });
    baueGitter();
    var dlg = ui.dialog({ titel: neu ? 'Diagramm einfügen' : 'Diagramm bearbeiten', breite: 920, klasse: 'lw-dialog--diagramm', eingabe: true, inhalt: inhalt, knoepfe: knoepfe, ohneEnter: true,
      beimSchliessen: function () { zu = true; clearTimeout(timer); if (chart) { chart.destroy(); chart = null; } } });
    zeigeVorschau();
    return dlg;
  }

  /* ---------- Befehle ---------- */
  G.art('diagramm', { name: 'Diagramm', befehl: 'diagramm.bearbeiten' });
  LW.befehl('diagramm.einfuegen', { titel: 'Diagramm aus Zahlen einfügen', funktion: 'W33', aktiv: G.aktiv, ausfuehren: function (arg) {
    // arg: Block-Id (bearbeiten), Objekt { art, kategorien?, … } (immer neu, auch wenn ein Diagramm gewählt ist) oder nichts
    var id = typeof arg === 'string' ? arg : arg && typeof arg === 'object' ? null : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (f && f.block.diagramm) return dialog(id);                  // ein Diagramm ist gewählt: dieses bearbeiten
    return dialog(null, arg && typeof arg === 'object' ? arg : null);
  } });
  LW.befehl('diagramm.bearbeiten', { titel: 'Diagramm bearbeiten', versteckt: true, aktiv: G.aktiv, ausfuehren: function (arg) {
    var id = typeof arg === 'string' ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (!f || !f.block.diagramm) { ui.toast('Wähle zuerst ein Diagramm: Klicke darauf.', 'hinweis'); return false; }
    return dialog(id);
  } });

  /* ---------- Material-Fenster: Reiter «Diagramme» (Vertrag LW.material.anbieter in MATERIAL-REGELN.md) ----------
     Einträge «Aus Zahlen» (Chart.js-Arten, hier) und «Aus Text» (Mermaid-Vorlagen, aus 84b-mermaid.js, wenn geladen).
     Die Vorschau ist eine kleine, von Hand gezeichnete SVG je Art: Keine Bibliothek wird dafür geladen. */
  function miniSvg(innen, px, titel) {
    var huelle = document.createElement('div');
    huelle.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + innen + '</svg>';   // feste Zeichenfolge aus diesem Modul
    var s = huelle.firstChild, n = Math.max(8, Math.round(+px || 48));
    s.setAttribute('width', String(n)); s.setAttribute('height', String(Math.round(n * 0.7)));
    if (titel) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', titel); } else s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function mm() { return LW.mermaid && LW.mermaid.material ? LW.mermaid.material : null; }
  var MATERIAL = {
    name: 'Diagramme', symbol: 'diagramm-balken',
    liste: function () {
      var l = ARTEN.map(function (a) { return { id: a.id, name: a.name, gruppe: 'Aus Zahlen', woerter: (a.wort + ' ' + (a.woerter || '') + ' diagramm zahlen chart').toLowerCase() }; });
      return mm() ? l.concat(mm().liste()) : l;
    },
    vorschau: function (id, px) {
      if (mm() && mm().hat(id)) return mm().vorschau(id, px);
      var a = artDef(id); return miniSvg(a.icon, px, a.name);
    },
    einfuegen: function (id) {
      if (mm() && mm().hat(id)) return mm().einfuegen(id);
      return !!LW.fuehreAus('diagramm.einfuegen', { art: artDef(id).id });
    },
    haeufig: ['saeulen', 'balken', 'linien', 'kreis', 'stapelsaeulen', 'mermaid-fluss', 'mermaid-entscheidung', 'mermaid-mindmap', 'mermaid-zeitstrahl', 'mermaid-gantt']
  };
  LW.an('start', function () { if (LW.material && LW.material.anbieter) LW.material.anbieter('diagramme', MATERIAL); });

  LW.diagramme = {
    ARTEN: ARTEN, miniSvg: miniSvg, material: MATERIAL, zahl: zahl, ordne: ordne, mangel: mangel, altText: altText, ausGitter: ausGitter, png: png, dialog: dialog,
    alle: function (doc) { return G.alle('diagramm', doc); },
    farben: function () { return FARBEN.slice(); },
    setzeFarben: function (liste) { if (Array.isArray(liste) && liste.length && liste.every(function (f) { return /^#[0-9a-fA-F]{6}$/.test(f); })) FARBEN = liste.slice(); }
  };
  LW.funktionEcht('W33', 'diagramm.einfuegen');
})();

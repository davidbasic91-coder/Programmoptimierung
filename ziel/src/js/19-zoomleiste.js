/* == 19-zoomleiste.js: untere Leiste der Dokumentfläche (Sandglas-Pille #lw-zoomleiste aus dem Gerüst).
   «Seite x / y» in #lw-zoom-seite, verkleinern / Zoomwert / vergrössern in #lw-zoom, Einpassen und Stimmung in #lw-zoom-extra.
   Der Zoom selbst steht in 10-editor.js (zoomGleiten, zoomEinpassen, setzeZoom). Besitzer: Paket Fläche == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, E = LW.editor;
  var t = null;            // die Teile der Leiste, einmal gebaut
  var letzterFokus = null; // Knopf der Leiste, der zuletzt den Fokus hatte

  function rundKnopf(symbol, name, aktion, id) {
    return el('button', { type: 'button', class: 'lw-zl-knopf lw-w', id: id || null, 'aria-label': name, data: { tipp: name, 'tipp-lage': 'oben' }, on: { click: aktion } }, ui.sym(symbol));
  }
  function schritt(richtung) {
    /* in Zehnerschritten auf runde Werte, vom Ziel aus: Zwei schnelle Klicks sind zwei Schritte, auch wenn der Zoom noch gleitet */
    var von = E.zoomZiel ? E.zoomZiel() : LW.zustand.zoom, z = Math.round((von + richtung * 0.1) * 10) / 10;
    E.zoomGleiten(z);
  }
  function baue() {
    t = {
      nr: el('b', { text: '1' }),
      wort: document.createTextNode('Seite '),
      von: document.createTextNode(' / 1'),
      minus: rundKnopf('zoom-minus', 'Verkleinern', function () { schritt(-1); }),
      wert: el('button', { type: 'button', class: 'lw-zl-wert lw-w', id: 'lw-zoom-wert', data: { tipp: 'Auf 100 % setzen', 'tipp-lage': 'oben' }, on: { click: function () { E.zoomGleiten(1); } } }),
      plus: rundKnopf('zoom-plus', 'Vergrössern', function () { schritt(1); }),
      passen: rundKnopf('einpassen', 'Einpassen', function () { E.zoomEinpassen(); }, 'lw-zoom-einpassen'),
      stimmung: rundKnopf('stimmung', 'Stimmung', function () { if (LW.glas) LW.glas.naechsteStimmung(); }, 'lw-zoom-stimmung')
    };
    t.passen.setAttribute('aria-label', 'Einpassen: ganzes Blatt zeigen');
    var leiste = document.getElementById('lw-zoomleiste');
    if (leiste) leiste.addEventListener('focusin', function (e) { letzterFokus = e.target; });
  }
  /* Setzt die Teile an ihren Platz. Füllt jemand anderes #lw-zoom neu, kommen unsere Knöpfe zurück (samt Fokus). */
  function setzeEin() {
    if (!t) baue();
    var s = document.getElementById('lw-zoom-seite'), z = document.getElementById('lw-zoom'), x = document.getElementById('lw-zoom-extra');
    if (s && t.nr.parentNode !== s) { s.textContent = ''; s.appendChild(t.wort); s.appendChild(t.nr); s.appendChild(t.von); }
    if (z && (z.children.length !== 3 || z.children[0] !== t.minus || z.children[1] !== t.wert || z.children[2] !== t.plus)) {
      var hatte = letzterFokus && (letzterFokus === t.minus || letzterFokus === t.wert || letzterFokus === t.plus) && (!document.activeElement || document.activeElement === document.body);
      z.textContent = ''; z.appendChild(t.minus); z.appendChild(t.wert); z.appendChild(t.plus);
      if (hatte) letzterFokus.focus({ preventScroll: true });
    }
    if (x && (x.children.length !== 2 || x.children[0] !== t.passen)) { x.textContent = ''; x.appendChild(t.passen); x.appendChild(t.stimmung); }
  }
  function zeichneSeite() {
    if (!t) return;
    var doc = LW.zustand.doc;
    var z = LW.seitenZaehlung(doc, LW.zustand.seitenId), n = z.muster ? z.mn : z.n, nr = z.muster ? z.mnr : z.nr;
    t.wort.nodeValue = (z.muster ? 'Muster' : doc && doc.art === 'praesentation' ? 'Folie' : 'Seite') + ' ';
    t.nr.textContent = String(n ? (nr || 1) : 0);
    t.von.nodeValue = ' / ' + n;
  }
  function zeichneZoom() {
    setzeEin();
    var p = Math.round((LW.zustand.zoom || 1) * 100), gr = E.ZOOM || { min: 0.4, max: 2 };
    var text = p + ' %';
    if (t.wert.textContent !== text) t.wert.textContent = text;
    t.wert.setAttribute('aria-label', 'Zoom ' + p + ' %. Auf 100 % setzen');
    var ziel = E.zoomZiel ? E.zoomZiel() : LW.zustand.zoom;
    schalte(t.minus, ziel <= gr.min + 0.001);
    schalte(t.plus, ziel >= gr.max - 0.001);
  }
  function schalte(knopf, aus) { if (aus) knopf.setAttribute('aria-disabled', 'true'); else knopf.removeAttribute('aria-disabled'); }
  function zeichneStimmung() {
    if (!t) return;
    var name = LW.glas ? LW.glas.stimmung() : 'Abend';
    t.stimmung.setAttribute('aria-label', 'Hintergrundstimmung wechseln, jetzt ' + name);
    t.stimmung.setAttribute('data-tipp', 'Stimmung: ' + name);
  }
  function alles() { zeichneZoom(); zeichneSeite(); zeichneStimmung(); }


  /* ---------- Schmales Fenster (wie Word und PowerPoint): Seitenbereiche klappen von selbst zu ----------
     Unter 900 px klappt der rechte Bereich zu, unter 800 px auch die Seitenleiste. Die Lasche am Rand öffnet sie wieder.
     Nur was wir selbst zugeklappt haben, kommt beim grossen Fenster zurück; was die Person selbst zugeklappt hat, bleibt zu.
     Der Zustand, den LW.glas für den nächsten Start merkt, bleibt der gewählte (kein Datenverlust, nur Ansicht). */
  var SCHMAL = { rechts: 900, seiten: 800 };
  var selbst = {};     // Name -> true, solange wir den Bereich zugeklappt halten
  var warSchmal = {};  // Name -> Fenster war beim letzten Prüfen unter der Grenze
  function gemerktFix() {
    /* 03-glas.js merkt «fix» nach jedem Zu- und Aufklappen; unser automatisches Zuklappen soll das gewählte Fixieren nicht überschreiben:
       beim Verlassen der Seite steht für selbst zugeklappte Bereiche wieder «fixiert» im Speicher. */
    try {
      var k = 'lw1-ui:bereiche', st = JSON.parse(localStorage.getItem(k) || 'null'), geaendert = false;
      Object.keys(selbst).forEach(function (name) { if (selbst[name] && st && st[name] && st[name].fix !== true) { st[name].fix = true; geaendert = true; } });
      if (geaendert) localStorage.setItem(k, JSON.stringify(st));
    } catch (e) { /* ohne Speicher: gilt nur bis zum Neuladen */ }
  }
  window.addEventListener('pagehide', gemerktFix);
  function pruefeBreite() {
    var G = LW.glas, w = window.innerWidth;
    if (!G || !G.bereiche) return;
    Object.keys(SCHMAL).forEach(function (name) {
      var b = G.bereiche[name]; if (!b) return;
      var schmal = w < SCHMAL[name];
      if (schmal === !!warSchmal[name]) return;
      warSchmal[name] = schmal;
      if (schmal) {
        if (b.istFix()) { selbst[name] = true; b.klappeZu(); }
      } else if (selbst[name]) {
        selbst[name] = false;
        if (!b.istFix()) b.fixiere(true);
      }
    });
  }
  LW.an('start', function () { setTimeout(pruefeBreite, 50); });
  window.addEventListener('resize', pruefeBreite);

  LW.an('start', alles);
  LW.an('zoom', zeichneZoom);
  LW.an('ansicht', alles);
  LW.an('auswahl', zeichneSeite);
  LW.an('doc-geladen', alles);
  LW.an('doc-geaendert', zeichneSeite);
  LW.an('stimmung', zeichneStimmung);
})();

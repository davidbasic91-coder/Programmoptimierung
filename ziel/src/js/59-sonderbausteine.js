/* == 59-sonderbausteine.js: Sonderdarstellung für die Kasten-Arten Zeitkopf (meta), Band, Lernzielleiste (lzbar), Weiter-Leiste (thfoot) ==
   Besitzer: Paket «sonderbausteine» (Vorbau). Die Arten selbst stehen in 59-kasten-daten.js (Feld `sonder`), der Block und seine Exporte bleiben
   der Kasten (59-kasten.js). Dieses Modul ergänzt nur das DOM des Editors (und damit des PDF, das das DOM misst): Symbole, «LZ n», «K n», «S. n».
   Inhalt (teile(), Word, PowerPoint) bleibt unverändert: dort erscheinen die Bausteine als Kasten mit Feldzeilen.
   Ladereihenfolge egal: das Modul braucht beim Laden nur window.LW; 59-kasten.js schlägt LW.kastenSonder erst beim Zeichnen nach.
   Vorbild: Basic Skills Studio web/zeichnen/bausteine/{meta,band,lzbar,thfoot}.js (Aufbau und Regeln, Code neu geschrieben, siehe LIZENZEN-sonderbausteine.md). */
(function () {
  'use strict';
  var LW = window.LW;
  var S = LW.kastenSonder = LW.kastenSonder || {};

  /* ---------- Symbole (Strichsymbole im Stil des Sprites, 16 x 16) ---------- */
  var SYMBOLE = {
    einzel: '<circle cx="8" cy="5.2" r="2.4"/><path d="M3.8 13.6c.4-2.9 2.2-4.4 4.2-4.4s3.8 1.5 4.2 4.4"/>',
    tandem: '<circle cx="5.2" cy="5.4" r="2"/><circle cx="10.8" cy="5.4" r="2"/><path d="M1.6 13c.3-2.4 1.7-3.7 3.6-3.7s3.3 1.3 3.6 3.7M7.2 13c.3-2.4 1.7-3.7 3.6-3.7s3.3 1.3 3.6 3.7"/>',
    gruppe: '<circle cx="8" cy="4.8" r="2"/><circle cx="3.6" cy="7.4" r="1.6"/><circle cx="12.4" cy="7.4" r="1.6"/><path d="M4.6 13.4c.3-2.4 1.6-3.7 3.4-3.7s3.1 1.3 3.4 3.7M.9 13c.2-1.7 1.1-2.6 2.7-2.6M15.1 13c-.2-1.7-1.1-2.6-2.7-2.6"/>',
    plenum: '<circle cx="3.5" cy="4" r="1"/><circle cx="8" cy="4" r="1"/><circle cx="12.5" cy="4" r="1"/><circle cx="3.5" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="12.5" cy="8" r="1"/><path d="M2 12.5h12"/>',
    werkzeug: '<path d="M10.5 2.4a3 3 0 00-2.6 4.3L2.8 11.8a1.2 1.2 0 001.7 1.7l5.1-5.1a3 3 0 004.2-2.6l-1.9 1.9-1.9-.4-.4-1.9 1.9-1.9a3 3 0 00-1-.1z"/>'
  };
  function sprite() {
    var defs = document.querySelector('body > svg defs');
    if (!defs) return;
    Object.keys(SYMBOLE).forEach(function (n) {
      if (document.getElementById('s-' + n)) return;
      var sy = document.createElementNS('http://www.w3.org/2000/svg', 'symbol');
      sy.setAttribute('id', 's-' + n); sy.setAttribute('viewBox', '0 0 16 16'); sy.innerHTML = SYMBOLE[n];
      defs.appendChild(sy);
    });
  }
  sprite();

  /* ---------- Regeln (wie im Studio, meta.js) ---------- */
  /* Das Symbol der Sozialform folgt dem Text: das Muster, das am weitesten vorne steht; nichts bekannt: Gruppe. Es wird nicht gespeichert. */
  var SOZIAL = [['einzel', /einzel|\bea\b/], ['tandem', /tandem|partner|\bpa\b/], ['gruppe', /grupp|\bga\b/], ['plenum', /plenum/]];
  S.sozialformSymbol = function (klartext) {
    var t = String(klartext || '').toLowerCase(), best = null;
    SOZIAL.forEach(function (m) { var r = m[1].exec(t); if (r && (best === null || r.index < best.index)) best = { name: m[0], index: r.index }; });
    return best ? best.name : 'gruppe';
  };
  /* K-Stufe: «2», «K2» oder «k 2»; gültig 1 bis 5 (FaBe), sonst null */
  S.kStufe = function (text) { var m = /^\s*k?\s*([1-5])\s*$/i.exec(String(text || '')); return m ? +m[1] : null; };

  /* ---------- DOM ---------- */
  function ein(e) { return String(e || '').toLowerCase().replace(/[^a-zäöü-]/g, ''); }
  function nurText(html) { var t = document.createElement('template'); t.innerHTML = String(html || ''); return (t.content.textContent || '').replace(/\s+/g, ' ').trim(); }
  function felder(d, p) {   // [{ li, feld (klein), text }]
    var li = d.querySelectorAll('.lw-kasten-liste > .lw-kasten-eintrag');
    return p.eintraege.map(function (e, i) { var x = li[i]; if (x) x.setAttribute('data-feld', ein(e.titel)); return { li: x, feld: ein(e.titel), text: nurText(e.text) }; }).filter(function (f) { return f.li; });
  }
  function symbol(name) { var s = LW.ui.sym(name); s.setAttribute('class', 'lw-sym lw-sb-sym'); return s; }
  function vorn(li, name) { li.insertBefore(symbol(name), li.firstChild); }
  function textEl(li) { return li.querySelector('.lw-kasten-eintrag-text'); }
  function vor(li, wort) { var t = textEl(li); if (t) t.insertBefore(document.createTextNode(wort), t.firstChild); }

  S.zeitkopf = function (d, p) {
    felder(d, p).forEach(function (f) {
      if (f.feld === 'zeit') vorn(f.li, 'uhr');
      else if (f.feld === 'sozialform') vorn(f.li, S.sozialformSymbol(f.text));
      else if (f.feld === 'hilfsmittel') vorn(f.li, 'werkzeug');
    });
  };
  S.band = function (d, p) {
    felder(d, p).forEach(function (f) { if (f.feld === 'seite' && /^\d+$/.test(f.text)) vor(f.li, 'S. '); });
  };
  S.lzbar = function (d, p) {
    felder(d, p).forEach(function (f) {
      var t = textEl(f.li);
      if (f.feld === 'nummer' && /^\d+$/.test(f.text)) vor(f.li, 'LZ ');
      else if (f.feld === 'k-stufe' && f.text && t) {
        var k = S.kStufe(f.text), b = document.createElement('span');
        b.className = 'lw-sb-k';
        if (k) b.textContent = 'K' + k; else { b.textContent = f.text; b.setAttribute('data-fehler', 'true'); b.setAttribute('title', 'Die K-Stufe geht von K1 bis K5.'); }
        t.textContent = ''; t.appendChild(b);
      }
    });
  };
  S.weiterleiste = function (d, p) {
    felder(d, p).forEach(function (f) {
      if (f.feld === 'mehrdazu') vorn(f.li, 'seite');
      else if (f.feld === 'weiter') f.li.appendChild(symbol('pfeil-rechts'));
    });
  };
  S.zeitkopf.art = 'meta'; S.band.art = 'band'; S.lzbar.art = 'lzbar'; S.weiterleiste.art = 'thfoot';
})();

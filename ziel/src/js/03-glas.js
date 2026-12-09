/* == 03-glas.js: Verhalten des Glas-Designs (docs/GLAS.md). Besitzer: Leitung ==
   LW.glas.ruhig()                        true bei «Bewegung reduzieren» (oder wenn ein Testprogramm den Browser steuert)
   LW.glas.deckend()                      true bei «Transparenz reduzieren»
   LW.glas.symbol(name, pfade, kasten?)   legt ein Symbol «s-NAME» in den Symbolvorrat (kasten 16 oder 24; Strichstärke wird angeglichen)
   LW.glas.pflege(wurzel?)                sucht neue Gleitgruppen und neue Platten mit Lichtbrechung (läuft auch von selbst)
   LW.glas.gleiter(gruppe)                EINE Sandmarkierung, die zum aktiven Eintrag gleitet
   LW.glas.brechung(platte)               Lichtbrechung am Rand (Chrome und Edge); sonst bleibt die Unschärfe aus dem CSS
   LW.glas.stimmung(), .stimmungen, .naechsteStimmung()    Abend, Kamin, Nebel
   LW.glas.vorn(schluessel, an)           Interface weicht zurück, solange mindestens ein Schlüssel an ist
   LW.glas.seitenbereich(def)             fixieren, zuklappen, am Rand öffnen, Breite; gibt die Steuerung zurück
   LW.glas.bereiche                       { links, seiten, rechts }: die drei Steuerungen, ab dem Ereignis «start»
   LW.glas.setzeRuhig(an), .setzeDeckend(an)   Schalter «Ruhiger Modus» und «Deckende Flächen» (C12), gemerkt unter lw1-ui:anzeige
   LW.glas.ruhigGewaehlt(), .deckendGewaehlt() was die Person im Hilfe-Menü gewählt hat
   Gemerkt (localStorage, Vorsilbe wie LW.ablage.merke): lw1-ui:anzeige = { ruhig, deckend }, lw1-ui:bereiche = { links, seiten, rechts: { fix, b }, band: { zu } }
   Ereignisse: 'stimmung' (Name), 'seitenbereich' ({ name, fix, offen, breite }) */
(function () {
  'use strict';
  var LW = window.LW, G = LW.glas = {};
  var NS = 'http://www.w3.org/2000/svg';
  var doc = document, wurzel = doc.documentElement;

  /* ---------- Ruhe ---------- */
  /* Ein Testprogramm (navigator.webdriver) wartet vor jedem Klick, bis nichts mehr federt. Mit Bewegung würde der Gesamttest
     ein Vielfaches dauern. Darum stehen dort Hintergrund und Übergänge still, genau wie bei «Bewegung reduzieren».
     Die Bewegung selbst prüfen eigene Tests mit der Adresse ?glas=voll. */
  var voll = /[?&]glas=voll\b/.test(location.search);
  if (navigator.webdriver && !voll) wurzel.classList.add('lw-ruhig');
  var mqRuhe = window.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
  var mqDeck = window.matchMedia ? matchMedia('(prefers-reduced-transparency:reduce)') : { matches: false };
  G.ruhig = function () { return mqRuhe.matches || wurzel.classList.contains('lw-ruhig'); };
  G.deckend = function () { return mqDeck.matches || wurzel.classList.contains('lw-deckend'); };

  /* ---------- Gemerkte Einstellungen (robust, wenn der Speicher fehlt oder gesperrt ist) ---------- */
  function gemerkt(k) { try { var t = localStorage.getItem('lw1-ui:' + k); return t == null ? null : JSON.parse(t); } catch (e) { return null; } }
  function merke(k, v) { try { localStorage.setItem('lw1-ui:' + k, JSON.stringify(v)); } catch (e) { /* ohne Speicher: gilt nur bis zum Neuladen */ } }

  /* ---------- C12: «Ruhiger Modus» (html.lw-ruhig) und «Deckende Flächen» (html.lw-deckend), sofort beim Laden angewendet ---------- */
  var testRuhig = wurzel.classList.contains('lw-ruhig');   // vom Testprogramm gesetzt: bleibt, auch wenn der Schalter aus ist
  var anzeige = (function () { var a = gemerkt('anzeige'); return { ruhig: !!(a && a.ruhig === true), deckend: !!(a && a.deckend === true) }; })();
  function wendeAnzeigeAn() {
    wurzel.classList.toggle('lw-ruhig', anzeige.ruhig || testRuhig);
    wurzel.classList.toggle('lw-deckend', anzeige.deckend);
  }
  wendeAnzeigeAn();
  G.ruhigGewaehlt = function () { return anzeige.ruhig; };
  G.deckendGewaehlt = function () { return anzeige.deckend; };
  G.setzeRuhig = function (an) { anzeige.ruhig = !!an; merke('anzeige', anzeige); wendeAnzeigeAn(); LW.melde('anzeige', anzeige); };
  G.setzeDeckend = function (an) {
    anzeige.deckend = !!an; merke('anzeige', anzeige); wendeAnzeigeAn();
    brechungNeu();   // deckend: Lichtbrechung weg; wieder durchsichtig: Brechung neu aufbauen
    LW.melde('anzeige', anzeige);
  };

  /* ---------- Symbole ---------- */
  G.symbol = function (name, pfade, kasten) {
    var id = 's-' + name; if (doc.getElementById(id)) return id;
    var defs = doc.querySelector('svg defs'); if (!defs) return id;
    var s = doc.createElementNS(NS, 'symbol'); s.setAttribute('id', id);
    kasten = kasten || 16; s.setAttribute('viewBox', '0 0 ' + kasten + ' ' + kasten);
    /* .lw-sym zeichnet mit Strich 1.5 im 16er-Kasten. Im 24er-Kasten braucht es 2.25, damit alle Symbole gleich kräftig sind. */
    var g = doc.createElementNS(NS, 'g'); if (kasten !== 16) g.setAttribute('stroke-width', String(1.5 * kasten / 16));
    g.innerHTML = pfade; s.appendChild(g); defs.appendChild(s);
    return id;
  };

  /* ---------- Raum und Stimmung ---------- */
  G.stimmungen = ['Warmgrau', 'Abend', 'Kamin', 'Nebel'];   // B15: «Warmgrau» (Muster 11c, Entscheid David) ist die Vorgabe; die alten bleiben wählbar
  G.stimmung = function () { return doc.body.getAttribute('data-stimmung') || 'Warmgrau'; };
  if (doc.body && !doc.body.getAttribute('data-stimmung')) doc.body.setAttribute('data-stimmung', 'Warmgrau');
  G.setzeStimmung = function (name) {
    if (G.stimmungen.indexOf(name) < 0) return false;
    doc.body.setAttribute('data-stimmung', name); LW.melde('stimmung', name); return true;
  };
  G.naechsteStimmung = function () {
    var n = G.stimmungen[(G.stimmungen.indexOf(G.stimmung()) + 1) % G.stimmungen.length];
    G.setzeStimmung(n); return n;
  };

  /* ---------- Licht: Schein auf dem Element, Aufleuchten der Glaskante ---------- */
  G.W = '.lw-w,.lw-licht,.lw-knopf,.lw-symbolknopf,.lw-band-knopf,.lw-sl-eintrag,.lw-karte-offen,#lw-schiene button,.lw-segment button,[role="tab"],#lw-pfad button,.lw-menu-eintrag,.lw-bf-eintrag';
  var letzte = null;
  var ziel = { x: -400, y: -400 }, licht = { x: -400, y: -400 }, lichtLauf = 0;
  function leuchte() {
    var traege = G.ruhig() ? 1 : .12;
    licht.x += (ziel.x - licht.x) * traege; licht.y += (ziel.y - licht.y) * traege;
    var platten = doc.querySelectorAll('.lw-glas'), masse = [], i;
    for (i = 0; i < platten.length; i++) masse.push(platten[i].getBoundingClientRect());
    for (i = 0; i < platten.length; i++) {
      var m = masse[i], p = platten[i];
      if (!m.width) continue;
      /* D10: Das Licht reicht 190 px weit. Platten, die weiter weg liegen, bekommen einmal den letzten Wert (dort ist das Licht schon
         unsichtbar) und danach keine neuen: das spart die Neuberechnung ihres ganzen Inhalts. */
      var dx = Math.max(m.left - licht.x, 0, licht.x - m.right), dy = Math.max(m.top - licht.y, 0, licht.y - m.bottom);
      var fern = dx > 220 || dy > 220;
      if (fern && p.__lwFern) continue;
      p.__lwFern = fern;
      p.style.setProperty('--lx', (licht.x - m.left) + 'px');
      p.style.setProperty('--ly', (licht.y - m.top) + 'px');
    }
    lichtLauf = Math.hypot(ziel.x - licht.x, ziel.y - licht.y) > .6 ? requestAnimationFrame(leuchte) : 0;
  }
  addEventListener('pointermove', function (e) {
    ziel.x = e.clientX; ziel.y = e.clientY; if (!lichtLauf) lichtLauf = requestAnimationFrame(leuchte);
    var t = e.target && e.target.closest ? e.target.closest(G.W) : null; if (!t) return;
    var neu = !letzte; letzte = { ziel: t, x: e.clientX, y: e.clientY };
    if (neu) requestAnimationFrame(function () {
      var r = letzte.ziel.getBoundingClientRect();
      if (r.width && r.height) {
        letzte.ziel.style.setProperty('--x', ((letzte.x - r.left) / r.width * 100) + '%');
        letzte.ziel.style.setProperty('--y', ((letzte.y - r.top) / r.height * 100) + '%');
      }
      letzte = null;
    });
  }, { passive: true });

  /* ---------- C8: Esc blendet Namensschilder aus (html.lw-tipp-aus), bis die Maus ein anderes Element berührt oder der Fokus weiterzieht ---------- */
  var tippAusSeit = 0;
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { wurzel.classList.add('lw-tipp-aus'); tippAusSeit = Date.now(); } }, true);
  function tippWieder() { if (wurzel.classList.contains('lw-tipp-aus') && Date.now() - tippAusSeit > 300) wurzel.classList.remove('lw-tipp-aus'); }
  addEventListener('pointerover', tippWieder, { passive: true });
  addEventListener('focusin', tippWieder);

  /* ---------- D10: Der Raum hält nach 60 s ohne Eingabe an (body.lw-still) und läuft bei der nächsten Eingabe weiter ---------- */
  var RUHE_MS = 60000, letzteEingabe = Date.now();
  function eingabe() { letzteEingabe = Date.now(); if (doc.body && doc.body.classList.contains('lw-still')) doc.body.classList.remove('lw-still'); }
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { addEventListener(n, eingabe, { passive: true, capture: true }); });
  setInterval(function () { if (doc.body && Date.now() - letzteEingabe > RUHE_MS && !doc.body.classList.contains('lw-still')) doc.body.classList.add('lw-still'); }, 5000);

  /* ---------- Gleitende Markierung ---------- */
  var AKTIV = ':scope > [aria-selected="true"], :scope > [aria-pressed="true"], :scope > [aria-checked="true"]';
  var gleitGruppen = new WeakMap();
  G.gleiter = function (g) {
    if (!g || gleitGruppen.has(g)) return;
    var m = doc.createElement('i'); m.className = 'lw-gleiter'; m.setAttribute('aria-hidden', 'true'); m.hidden = true;
    var uhr = 0, erst = true;
    g.classList.add('lw-gleitet');
    function stelle() {
      if (m.parentNode !== g) { g.insertBefore(m, g.firstChild); void m.offsetWidth; }   // nach neuem Zeichnen: dieselbe Fläche, alter Ort
      var a = g.querySelector(AKTIV);
      Array.prototype.forEach.call(g.children, function (k) { if (k !== a) k.classList.remove('lw-angekommen'); });
      if (!a || !a.offsetWidth) { m.hidden = true; erst = true; return; }
      var neuDa = m.hidden; m.hidden = false;
      var t = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
      var gleich = m.style.transform === t && m.style.width === a.offsetWidth + 'px';
      if (neuDa || erst || G.ruhig()) { m.classList.add('lw-gleiter--ohne'); }
      m.style.width = a.offsetWidth + 'px'; m.style.height = a.offsetHeight + 'px'; m.style.transform = t;
      if (m.classList.contains('lw-gleiter--ohne')) { void m.offsetWidth; m.classList.remove('lw-gleiter--ohne'); }
      clearTimeout(uhr);
      if (gleich || neuDa || erst || G.ruhig()) a.classList.add('lw-angekommen');
      else uhr = setTimeout(function () { var b = g.querySelector(AKTIV); if (b) b.classList.add('lw-angekommen'); }, 300);
      erst = false;
    }
    var geplant = false;
    function plane() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; stelle(); }); }
    new MutationObserver(function (liste) {
      for (var i = 0; i < liste.length; i++) { var x = liste[i]; if (x.target === m || (x.type === 'attributes' && x.attributeName === 'class')) continue; plane(); return; }   // gebündelt im nächsten Bild: mehrere Änderungen = ein Messen statt vieler erzwungener Layouts
    }).observe(g, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-pressed', 'aria-checked', 'hidden'] });
    if (window.ResizeObserver) new ResizeObserver(plane).observe(g);
    gleitGruppen.set(g, stelle);
    plane();
  };
  G.gleiterNeu = function (g) { var f = gleitGruppen.get(g); if (f) f(); };

  /* ---------- Lichtbrechung am Rand (Chrome und Edge) ----------
     Für jede Platte entsteht eine Verschiebungskarte: Mitte neutral, im höchstens 30 px breiten Randstreifen wird der
     Hintergrund wie durch eine gewölbte Schliffkante nach innen gezogen. Technik: SVG-Verschiebungskarte im backdrop-filter. */
  G.kannBrechen = function () { return !!window.chrome && !G.deckend(); };
  var ablage = null, linsen = new WeakMap(), linseNr = 0;
  function verschiebung(w, h, r, streifen) {
    var k = .5, cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    var c = doc.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d'), bild = g.createImageData(cw, ch), d = bild.data;
    for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) {
      var px = (x + .5) / k - w / 2, py = (y + .5) / k - h / 2;
      var qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), ab, nx = 0, ny = 0;
      if (qx > 0 && qy > 0) { var l = Math.hypot(qx, qy); ab = r - l; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { ab = r - qx; nx = 1; } else { ab = r - qy; ny = 1; }
      var t = Math.min(1, Math.max(0, 1 - ab / streifen)), st = t * t, i = (y * cw + x) * 4;
      d[i] = 128 - Math.sign(px) * nx * st * 127; d[i + 1] = 128 - Math.sign(py) * ny * st * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    g.putImageData(bild, 0, 0); return c.toDataURL();
  }
  G.brechung = function (el) {
    if (!el || linsen.has(el) || !G.kannBrechen()) return;
    if (!ablage) {
      ablage = doc.createElementNS(NS, 'svg'); ablage.setAttribute('width', '0'); ablage.setAttribute('height', '0'); ablage.setAttribute('aria-hidden', 'true');
      ablage.id = 'lw-linsen'; ablage.style.position = 'absolute'; doc.body.appendChild(ablage);
    }
    var n = ++linseNr, f = doc.createElementNS(NS, 'filter'), karte = doc.createElementNS(NS, 'feImage'), biege = doc.createElementNS(NS, 'feDisplacementMap');
    f.id = 'lw-linse' + n; f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
    karte.setAttribute('result', 'karte'); karte.setAttribute('preserveAspectRatio', 'none');
    biege.setAttribute('in', 'SourceGraphic'); biege.setAttribute('in2', 'karte'); biege.setAttribute('xChannelSelector', 'R'); biege.setAttribute('yChannelSelector', 'G');
    f.appendChild(karte); f.appendChild(biege); ablage.appendChild(f);
    var alt = null, warte = 0;
    function baue() {
      if (!el.isConnected) { f.remove(); linsen.delete(el); return; }
      if (G.deckend()) { el.style.backdropFilter = ''; el.style.webkitBackdropFilter = ''; return; }
      var w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
      var r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      /* Der Filterbereich folgt immer der Grösse (sonst würde das Glas am Rand abgeschnitten). Die teure Karte (D10) entsteht nur neu,
         wenn Breite oder Höhe um mehr als 16 px abweichen oder die Rundung sich ändert; dazwischen wird sie gestreckt. */
      [f, karte].forEach(function (e) { e.setAttribute('x', 0); e.setAttribute('y', 0); e.setAttribute('width', w); e.setAttribute('height', h); });
      var rr = Math.round(r);
      if (!alt || Math.abs(alt.w - w) > 16 || Math.abs(alt.h - h) > 16 || alt.r !== rr) {
        alt = { w: w, h: h, r: rr };
        var streifen = Math.min(30, h * .42, w * .42);
        karte.setAttribute('href', verschiebung(w, h, r, streifen));
        biege.setAttribute('scale', Math.round(streifen * 1.7));
      }
      /* mit Brechung: Unschärfe 9 px, untere Leiste 8 px, aufgeklappte Bereiche und Schwebendes 26 px; data-brechung="ZAHL" setzt einen eigenen Wert */
      var eigen = parseFloat(el.getAttribute('data-brechung'));
      var unschaerfe = el.classList.contains('lw-frei') || el.classList.contains('lw-glas--vorn') || el.classList.contains('lw-glas--fenster') ? 26 : eigen > 0 ? eigen : 9;
      el.style.backdropFilter = 'url(#lw-linse' + n + ') blur(' + unschaerfe + 'px) saturate(180%) brightness(.78)';
    }
    function spaeter() { clearTimeout(warte); warte = setTimeout(baue, 90); }
    if (window.ResizeObserver) new ResizeObserver(spaeter).observe(el);
    new MutationObserver(spaeter).observe(el, { attributes: true, attributeFilter: ['class'] });
    linsen.set(el, baue);
    baue();
  };

  /* ---------- Pflege: neue Gleitgruppen und neue Platten finden ---------- */
  var GLEIT = '.lw-segment,.lw-gleitet,#lw-band-reiter,#lw-panel-reiter,#lw-sl-reiter';
  G.pflege = function (w) {
    w = w || doc;
    Array.prototype.forEach.call(w.querySelectorAll(GLEIT), G.gleiter);
    if (w.matches && w.matches(GLEIT)) G.gleiter(w);
    if (G.kannBrechen()) {
      Array.prototype.forEach.call(w.querySelectorAll('.lw-glas[data-brechung]'), G.brechung);
      if (w.matches && w.matches('.lw-glas[data-brechung]')) G.brechung(w);
    }
  };
  var pflegeGeplant = false;
  function planePflege() { if (pflegeGeplant) return; pflegeGeplant = true; setTimeout(function () { pflegeGeplant = false; G.pflege(); }, 60); }

  /* ---------- Vordergrund ---------- */
  var vornSchluessel = {};
  G.vorn = function (schluessel, an) {
    if (an) vornSchluessel[schluessel] = true; else delete vornSchluessel[schluessel];
    doc.body.classList.toggle('lw-vorn', Object.keys(vornSchluessel).length > 0);
  };

  /* ---------- Seitenbereiche: fixieren, zuklappen, am Rand öffnen, Breite ----------
     def: { name, el, zone, richtung (1 = links, -1 = rechts), min, max, breitAb? }
     el enthält [data-aktion="fix"], [data-aktion="zu"] und .lw-griff; zone enthält einen <button>. */
  G.bereiche = {};
  var still = false;   // beim Wiederherstellen des gemerkten Zustands: ohne Bewegung
  G.seitenbereich = function (def) {
    var el = def.el, zone = def.zone, richtung = def.richtung, min = def.min, max = def.max;
    var fix = true, uhr = null, zieht = false, sperrBis = 0, faehrt = false;
    var fixKnopf = el.querySelector('[data-aktion="fix"]'), zuKnopf = el.querySelector('[data-aktion="zu"]'), griff = el.querySelector('.lw-griff');
    var rand = richtung === 1 ? 'marginRight' : 'marginLeft';
    function breit() { return el.getBoundingClientRect().width; }
    function offen() { return el.classList.contains('lw-offen'); }
    function melde() { LW.melde('seitenbereich', { name: def.name, fix: fix, offen: fix || offen(), breite: Math.round(breit()) }); }
    function zeichne() {
      el.classList.toggle('lw-frei', !fix);
      zone.classList.toggle('lw-an', !fix && !offen() && el.getClientRects().length > 0);
      fixKnopf.setAttribute('aria-pressed', fix ? 'true' : 'false');
      fixKnopf.setAttribute('data-tipp', fix ? 'Fixierung lösen' : 'Fixieren');
      zonenLage(); melde();
    }
    function oeffne() { if (fix || performance.now() < sperrBis) return; clearTimeout(uhr); el.classList.add('lw-offen'); zeichne(); }
    function schliesse(warten) {
      clearTimeout(uhr);
      uhr = setTimeout(function () {
        if (!fix && !zieht && !el.querySelector(':focus-visible') && !(def.offenHalten && def.offenHalten())) { el.classList.remove('lw-offen'); zeichne(); }
      }, warten == null ? 450 : warten);
    }
    /* Verlässt die Maus die Randzone, ohne die Platte zu betreten, schliesst der Bereich wieder (die Platte hebt die Uhr auf). */
    zone.addEventListener('pointerenter', function () { oeffne(); if (offen()) schliesse(1200); });
    zone.querySelector('button').addEventListener('click', function () { sperrBis = 0; oeffne(); fixKnopf.focus(); });
    el.addEventListener('pointerenter', function () { clearTimeout(uhr); });
    el.addEventListener('pointerleave', function () { if (!fix) schliesse(); });
    el.addEventListener('focusout', function (e) { if (!fix && !el.contains(e.relatedTarget) && !el.matches(':hover')) schliesse(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !fix && offen() && !e.defaultPrevented) { e.preventDefault(); if (doc.activeElement && el.contains(doc.activeElement)) doc.activeElement.blur(); schliesse(0); zone.querySelector('button').focus(); }
    });
    /* Der Nachbar gleitet mit: über den Aussenabstand rutscht der Platz weich auf und zu */
    function fahre(von, nach) {
      if (G.ruhig() || still || !el.animate) return Promise.resolve();
      el.classList.add('lw-faehrt');
      var a = el.animate([von, nach], { duration: 650, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' });
      return Promise.race([a.finished, new Promise(function (f) { setTimeout(f, 900); })]).then(function () { a.cancel(); el.classList.remove('lw-faehrt'); }, function () { el.classList.remove('lw-faehrt'); });
    }
    function px(n) { return n + 'px'; }
    function fixiere(an) {
      if (faehrt || an === fix) return Promise.resolve();
      faehrt = true; var weg = px(-(breit() + 8)), v = {}, n = {};
      if (!an) { v[rand] = '0px'; n[rand] = weg; return fahre(v, n).then(function () { fix = false; el.classList.add('lw-offen'); zeichne(); faehrt = false; }); }
      fix = true; el.classList.remove('lw-offen'); zeichne(); v[rand] = weg; n[rand] = '0px';
      return fahre(v, n).then(function () { faehrt = false; });
    }
    /* C4: Stand der Fokus im Bereich, geht er nach dem Zuklappen an die Lasche (bzw. den Griff «Seiten»), nicht ins Leere */
    function fokusAnZone(hatte) { if (!hatte) return; var zb = zone.querySelector('button'); if (zb && zone.classList.contains('lw-an')) zb.focus(); }
    function klappeZu() {
      if (faehrt) return Promise.resolve();
      faehrt = true; sperrBis = performance.now() + 1400; clearTimeout(uhr);
      var hatteFokus = !!(doc.activeElement && el.contains(doc.activeElement));
      if (hatteFokus) doc.activeElement.blur();
      if (!fix) { el.classList.remove('lw-offen'); zeichne(); faehrt = false; fokusAnZone(hatteFokus); return Promise.resolve(); }
      var w = breit() + 8, v = { transform: 'none', opacity: 1 }, n = { transform: 'translateX(' + (-richtung * w) + 'px)', opacity: 0 };
      v[rand] = '0px'; n[rand] = px(-w);
      return fahre(v, n).then(function () {
        el.classList.add('lw-zieht'); fix = false; el.classList.remove('lw-offen'); zeichne();
        void el.offsetWidth; el.classList.remove('lw-zieht'); faehrt = false;
        fokusAnZone(hatteFokus);
      });
    }
    fixKnopf.addEventListener('click', function () { fixiere(!fix); });
    zuKnopf.addEventListener('click', function () { klappeZu(); });
    function setze(b) {
      b = Math.round(Math.min(max, Math.max(min, b)));
      el.style.setProperty('--b', b + 'px');
      if (def.breitAb) el.classList.toggle('lw-sb--breit', b >= def.breitAb);
      griff.setAttribute('aria-valuenow', String(b));
      return b;
    }
    griff.setAttribute('aria-valuemin', String(min)); griff.setAttribute('aria-valuemax', String(max));
    griff.addEventListener('pointerdown', function (e) {
      e.preventDefault(); zieht = true; el.classList.add('lw-zieht'); griff.setPointerCapture(e.pointerId);
      var x0 = e.clientX, b0 = breit();
      function bewege(m) { setze(b0 + (m.clientX - x0) * richtung); }
      function ende() { zieht = false; el.classList.remove('lw-zieht'); griff.removeEventListener('pointermove', bewege); melde(); if (!fix && !el.matches(':hover')) schliesse(); }
      griff.addEventListener('pointermove', bewege);
      griff.addEventListener('pointerup', ende, { once: true });
      griff.addEventListener('pointercancel', ende, { once: true });
    });
    griff.addEventListener('keydown', function (e) {
      var s = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : e.key === 'Home' ? -9999 : e.key === 'End' ? 9999 : 0;
      if (!s) return;
      e.preventDefault(); setze(breit() + s * richtung); melde();
    });
    setze(parseInt(el.style.getPropertyValue('--b'), 10) || min);
    new MutationObserver(zeichne).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    zeichne();
    var api = {
      name: def.name, el: el, zone: zone,
      istFix: function () { return fix; }, istOffen: function () { return fix || offen(); },
      fixiere: fixiere, klappeZu: klappeZu, oeffne: function () { sperrBis = 0; oeffne(); }, schliesse: schliesse,
      breite: function (b) { return b == null ? Math.round(breit()) : setze(b); }, zeichne: zeichne
    };
    G.bereiche[def.name] = api;
    return api;
  };
  /* Die rechte Randzone beginnt auf der Höhe des Editor-Körpers (unter dem Menüband). */
  function zonenLage() {
    var k = doc.querySelector('.lw-ed-koerper'), z = doc.getElementById('lw-zone-rechts');
    if (k && z) { var r = k.getBoundingClientRect(); if (r.height) z.style.top = r.top + 'px'; }
  }
  G.zonenLage = zonenLage;
  addEventListener('resize', zonenLage);

  /* ---------- Start ---------- */
  LW.an('start', function () {
    if (!doc.body.getAttribute('data-stimmung')) doc.body.setAttribute('data-stimmung', 'Abend');
    function bereich(name, id, zoneId, richtung, min, max, breitAb) {
      var el = doc.getElementById(id), zone = doc.getElementById(zoneId);
      if (el && zone && el.querySelector('.lw-griff')) G.seitenbereich({ name: name, el: el, zone: zone, richtung: richtung, min: min, max: max, breitAb: breitAb });
    }
    bereich('links', 'lw-leiste', 'lw-zone-links', 1, 76, 230, 140);
    bereich('seiten', 'lw-seitenleiste', 'lw-zone-seiten', 1, 190, 360);
    bereich('rechts', 'lw-panel', 'lw-zone-rechts', -1, 190, 420);   // M19: schmaler (vorher mindestens 230)
    stelleBereicheWieder();
    G.pflege();
    /* Mutationen ausschliesslich innerhalb der Dossierseiten (#lw-seiten) brauchen keine Pflege: Gleitgruppen und Glasplatten gibt es dort nicht. */
    new MutationObserver(function (liste) {
      for (var i = 0; i < liste.length; i++) {
        var t = liste[i].target;
        if (t.nodeType === 1 && t.closest && t.closest('#lw-seiten')) continue;   // auch der Behälter selbst (Seiten kommen und gehen)
        planePflege(); return;
      }
    }).observe(doc.body, { childList: true, subtree: true });
    var band = doc.getElementById('lw-band'); if (band) band.addEventListener('transitionend', zonenLage);
  });
  /* ---------- A13: Zustand der Bereiche merken (fixiert oder zugeklappt, Breite) und der Band-Klappe ----------
     Ein zugeklappter Bereich kommt als zugeklappt zurück (Lasche am Rand), nicht als schwebend offen. */
  var merkeBereiche = false;
  function bereichsStand() {
    var s = {};
    Object.keys(G.bereiche).forEach(function (k) {
      var b = G.bereiche[k], breite = parseInt(b.el.style.getPropertyValue('--b'), 10);   // --b, nicht die gemessene Breite: ein versteckter Bereich misst 0
      s[k] = { fix: b.istFix(), b: breite > 0 ? breite : null };
    });
    var band = doc.getElementById('lw-band');
    if (band) s.band = { zu: band.classList.contains('lw-band--zu') };
    return s;
  }
  var merkUhr = 0;
  function planeMerken() { if (!merkeBereiche) return; clearTimeout(merkUhr); merkUhr = setTimeout(function () { merke('bereiche', bereichsStand()); }, 200); }
  function stelleBereicheWieder() {
    var s = gemerkt('bereiche');
    if (s && typeof s === 'object') {
      still = true;
      Object.keys(G.bereiche).forEach(function (k) {
        var b = G.bereiche[k], z = s[k];
        if (!z || typeof z !== 'object') return;
        /* M19: Die frühere Mindestbreite rechts (230, im Gerüst 240) gilt nicht als gewählte Breite: die Leiste startet schmal. */
        if (typeof z.b === 'number' && z.b > 0 && !(k === 'rechts' && (z.b === 230 || z.b === 240))) b.breite(z.b);
        if (z.fix === false && b.istFix()) b.klappeZu();
      });
      still = false;
      /* die Band-Klappe gehört 14-band.js; LW.bandKlappe gibt es, sobald das Modul geladen ist */
      if (s.band && s.band.zu === true) setTimeout(function () { if (typeof LW.bandKlappe === 'function') LW.bandKlappe(true); }, 0);
    }
    setTimeout(function () {
      merkeBereiche = true;
      var band = doc.getElementById('lw-band');
      if (band) new MutationObserver(planeMerken).observe(band, { attributes: true, attributeFilter: ['class'] });
    }, 0);
  }
  LW.an('seitenbereich', planeMerken);

  ['ansicht', 'modus', 'doc-geladen'].forEach(function (n) {
    LW.an(n, function () { requestAnimationFrame(function () { zonenLage(); Object.keys(G.bereiche).forEach(function (k) { G.bereiche[k].zeichne(); }); G.pflege(); }); });
  });
  function brechungNeu() { doc.querySelectorAll('.lw-glas[data-brechung]').forEach(function (p) { var f = linsen.get(p); if (f) f(); else G.brechung(p); }); }
  if (mqDeck.addEventListener) mqDeck.addEventListener('change', brechungNeu);
})();

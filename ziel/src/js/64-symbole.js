/* == 64-symbole.js: Symbole und Bausteine (P13). Besitzer: Paket C ==
   Ein Symbol ist im Werkzeug bearbeitbar, im Export ein gewöhnliches Bild:
   - im Textfluss ein Bildblock (typ 'bild') mit Zusatzfeld `symbol` = { v:1, name, farbe:'#RRGGBB', rolle:'@akzent'|null },
   - frei auf der Seite oder Folie ein Rahmen typ 'bild' mit demselben Zusatzfeld.
   Das PNG (mindestens 512 Bildpunkte Kante, transparent) wird auf einer Leinwand aus dem Vorrat (LW.vorrat.symbolSvg) gezeichnet.
   Eine Rollenfarbe ('@akzent') wird beim Einfügen in die echte Farbe aufgelöst; die Rolle bleibt gemerkt (`rolle`),
   damit `symbol.farbenNachfuehren` die Symbole nach einem Designwechsel neu zeichnen kann.
   LW.grafik (83-grafik.js) wird erst nach diesem Modul geladen; darum läuft alles Anmelden beim Ereignis 'start'. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el;
  var G = null;
  var NEUTRAL = [['Schwarz', '#000000'], ['Anthrazit', '#2B2F36'], ['Grau', '#6B7280'], ['Hellgrau', '#A8AEB7'], ['Weiss', '#FFFFFF']];
  var STANDARD_MM = 20, MIN_MM = 5, MAX_MM = 150;

  /* ---------- Vorrat und Suche ---------- */
  function liste() { return (LW.vorrat && LW.vorrat.symbole) || []; }
  function symbolDaten(name) { return LW.vorrat && LW.vorrat.symbol ? LW.vorrat.symbol(name) : null; }
  function deName(s) { return s && s.woerter && s.woerter[0] ? s.woerter[0] : (s ? s.name : ''); }
  /* klein, ohne Akzente, Umlaute vereinfacht (ä=a, ö=o, ü=u, ae=a …), damit «Tür», «Tuer» und «tur» zusammenfinden */
  function falte(t) {
    return String(t == null ? '' : t).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  }
  function suche(text, kategorie) {
    var teile = falte(text).split(/\s+/).filter(Boolean), out = [];
    liste().forEach(function (s, i) {
      if (kategorie && s.kategorie !== kategorie) return;
      var woerter = (s.woerter || []).map(falte), nameId = falte(String(s.name).replace(/-/g, ' '));
      var heu = woerter.join(' ') + ' ' + nameId, punkte = 9, ok = true;
      teile.forEach(function (t) {
        if (heu.indexOf(t) < 0) { ok = false; return; }
        var p = woerter[0] === t ? 0 : woerter[0].indexOf(t) === 0 ? 1 : woerter.some(function (w) { return w === t; }) ? 2 : woerter.some(function (w) { return w.indexOf(t) === 0; }) ? 3 : woerter.some(function (w) { return w.indexOf(t) >= 0; }) ? 4 : nameId.indexOf(t) === 0 ? 5 : 6;
        punkte = Math.min(punkte, p);
      });
      if (ok) out.push({ s: s, p: teile.length ? punkte : 0, i: i });
    });
    out.sort(function (a, b) { return a.p - b.p || a.i - b.i; });
    return out.map(function (x) { return x.s; });
  }
  function kategorien() {
    var k = [];
    liste().forEach(function (s) { if (k.indexOf(s.kategorie) < 0) k.push(s.kategorie); });
    return k.sort(function (a, b) { return a.localeCompare(b, 'de'); });
  }

  /* ---------- Bild zeichnen ---------- */
  function pixel(mm) { return Math.max(512, Math.min(1024, Math.ceil((+mm || STANDARD_MM) * 8))); }
  /* -> Promise<Blob> (PNG, transparent, quadratisch) */
  function png(name, hex, mm) {
    var px = pixel(mm), svg = LW.vorrat.symbolSvg(name, hex, 2);
    if (!svg) return Promise.reject(new Error('Dieses Symbol gibt es nicht.'));
    svg = svg.replace('width="24" height="24"', 'width="' + px + '" height="' + px + '"');
    return new Promise(function (ja, nein) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = px; c.height = px;
          c.getContext('2d').drawImage(img, 0, 0, px, px);
          G.blobAusCanvas(c).then(ja, nein);
        } catch (e) { nein(e); }
      };
      img.onerror = function () { nein(new Error('Das Symbol liess sich nicht zeichnen.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function ordne(d, doc) {
    d = d && typeof d === 'object' ? d : {};
    var rolle = typeof d.rolle === 'string' && /^@[a-z]+$/.test(d.rolle) ? d.rolle : null;
    var farbe = LW.farbe(doc, d.farbe, null) || (rolle ? LW.farbe(doc, rolle, null) : null) || '#2C100E';
    return { v: 1, name: String(d.name || ''), farbe: farbe, rolle: rolle };
  }

  /* ---------- Symbole im Dokument finden ---------- */
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  /* Alle Symbole: { obj (Block oder Rahmen), rahmen, seite, frei } */
  function alle(doc) {
    var out = [];
    ((doc || LW.zustand.doc || {}).seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        if (r.typ === 'bild' && r.symbol && typeof r.symbol === 'object') out.push({ obj: r, rahmen: r, seite: s, frei: true });
        else if (textRahmen(r)) r.bloecke.forEach(function (b) { if (b && b.typ === 'bild' && b.symbol && typeof b.symbol === 'object') out.push({ obj: b, rahmen: r, seite: s, frei: false }); });
      });
    });
    (((doc || LW.zustand.doc || {}).master || {}).elemente || []).forEach(function (r) {   // Symbole im Folienmaster folgen dem Design auch
      if (r && r.typ === 'bild' && r.symbol && typeof r.symbol === 'object') out.push({ obj: r, rahmen: r, seite: null, frei: true, master: true });
    });
    return out;
  }
  function finde(id, doc) {
    var t = null;
    alle(doc).forEach(function (x) { if (x.obj.id === id) t = x; });
    return t;
  }
  /* ---------- Einfügen und Ändern ---------- */
  function schreibe(obj, daten, medium, alterName) {
    var s = symbolDaten(daten.name), de = deName(s);
    if (!obj.alt || obj.alt === alterName) obj.alt = de;
    obj.dekorativ = false;
    obj.medienId = medium.id; obj.symbol = daten;
  }
  function fuegeBlockEin(daten, mm, ort) {
    var hex = daten.farbe;
    return png(daten.name, hex, mm).then(function (blob) {
      return G.einfuegen('Symbol einfügen', blob, 'symbol.png', ort, function (block, rahmen, m) {
        block.b = G.passeBreite(rahmen, mm, 1); block.v = 1;
        schreibe(block, daten, m, '');
      });
    });
  }
  function fuegeFreiEin(daten, mm, ort) {
    return png(daten.name, daten.farbe, mm).then(function (blob) { return LW.medien.ausBlob(blob, 'symbol.png'); })
      .then(function (m) { return LW.medien.speichere(m); }).then(function (m) {
        var doc = LW.zustand.doc, b = Math.min(mm, doc.format.b - 4, doc.format.h - 4);
        var r = LW.neuerBildrahmen(m, undefined, undefined, b);
        r.h = b;
        schreibe(r, daten, m, '');
        var id = LW.objekte.einfuegen(r, { titel: 'Symbol einfügen', seitenId: ort.seitenId });
        if (!id) throw new Error('Das Einfügen ging nicht.');
        return id;
      });
  }
  /* Ändert ein vorhandenes Symbol (Name und Farbe); Lage und Breite bleiben. -> Promise<id> */
  function aendereSymbol(id, daten) {
    var vorher = finde(id);
    if (!vorher) return Promise.reject(new Error('Dieses Symbol gibt es nicht mehr.'));
    var mm = +vorher.obj.b || STANDARD_MM, alterName = deName(symbolDaten(vorher.obj.symbol.name));
    return png(daten.name, daten.farbe, mm).then(function (blob) { return LW.medien.ausBlob(blob, 'symbol.png'); })
      .then(function (m) { return LW.medien.speichere(m); }).then(function (m) {
        var ok = LW.aendern('Symbol ändern', function (doc) {
          var f = finde(id, doc);
          if (!f) throw new Error('Dieses Symbol gibt es nicht mehr.');
          schreibe(f.obj, daten, m, alterName);
        }, { seiten: [vorher.seite.id] });
        if (!ok) throw new Error('Das Ändern ging nicht.');
        return id;
      });
  }
  function loesche(id) {
    if (!G.bearbeitenOk('Ein Symbol')) return false;
    var f = finde(id); if (!f) return false;
    var erg = LW.aendern('Symbol löschen', function (doc) {
      var x = finde(id, doc); if (!x) return;
      if (x.frei) x.seite.rahmen = x.seite.rahmen.filter(function (r) { return r.id !== id; });
      else {
        var nb = x.rahmen.bloecke.filter(function (b) { return b.id !== id; });
        if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(x.rahmen)));
        x.rahmen.bloecke = nb;   // Story-sicher
      }
    }, { seiten: [f.seite.id] });
    if (erg) (ui.geloescht ? ui.geloescht('Symbol gelöscht.') : ui.toast('Symbol gelöscht.', 'ok'));
    return erg;
  }

  /* ---------- Dialog ---------- */
  function symbolSvgEl(name, gross) {
    var svg = LW.vorrat.symbolSvg(name, '#000000', 2);
    var w = el('span', { class: 'lw-sy-bild', 'aria-hidden': 'true' });
    if (svg) w.innerHTML = svg.replace('stroke="#000000"', 'stroke="currentColor"').replace('width="24" height="24"', 'width="100%" height="100%"');   // Vorrat der Seite selbst, keine fremde Eingabe
    return w;
  }
  function dialog(id, start) {
    if (!G.bearbeitenOk('Ein Symbol')) return false;
    var doc = LW.zustand.doc, ort = G.merkeOrt(), vorhanden = id ? finde(id) : null;
    if (id && !vorhanden) { ui.toast('Dieses Symbol gibt es nicht mehr.', 'hinweis'); return false; }
    var neu = !vorhanden, istFolie = doc.art === 'praesentation';
    start = start && typeof start === 'object' ? start : {};
    var zustand = {
      name: vorhanden ? vorhanden.obj.symbol.name : (symbolDaten(start.name) ? start.name : ''),
      farbe: vorhanden ? (vorhanden.obj.symbol.rolle || vorhanden.obj.symbol.farbe) : (start.farbe || '@akzent'),
      such: '', kat: ''
    };
    var gezeigt = [], zu = false, laeuft = false;

    var fSuche = el('input', { class: 'lw-eingabe', type: 'search', 'aria-label': 'Symbol suchen', placeholder: 'Suchen, zum Beispiel «Haus» oder «Uhr»', 'data-feld': 'suche', autocomplete: 'off' });
    var fKat = el('select', { class: 'lw-auswahl', 'aria-label': 'Kategorie', 'data-feld': 'kategorie' }, [el('option', { value: '', text: 'Alle Kategorien' })].concat(kategorien().map(function (k) { return el('option', { value: k, text: k }); })));
    var anzahl = el('p', { class: 'lw-text-leise lw-sy-anzahl', 'aria-live': 'polite', 'data-feld': 'anzahl' });
    var galerie = el('div', { class: 'lw-sy-galerie', role: 'group', 'aria-label': 'Symbole', 'data-feld': 'galerie' });
    var vorschau = el('div', { class: 'lw-sy-vorschau lw-hell', 'data-feld': 'vorschau' });
    var vorschauName = el('p', { class: 'lw-sy-vorschau-name', 'data-feld': 'gewaehlt' });
    var farbGruppe = el('div', { class: 'lw-sy-farben', role: 'group', 'aria-label': 'Farbe', 'data-feld': 'farben' });
    var fMm = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: String(MIN_MM), max: String(MAX_MM), step: '1', value: String(start.mm || (istFolie ? 30 : STANDARD_MM)), 'aria-label': 'Grösse in Millimetern', 'data-feld': 'groesse' });
    var fFrei = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'frei' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });

    function hexVon(wert) { return LW.farbe(doc, wert, '#2C100E'); }
    function farbeKnoepfe() {
      farbGruppe.textContent = '';
      var rollen = LW.FARBROLLEN.map(function (r) { return { text: r[1], wert: '@' + r[0], tip: 'Folgt dem Design' }; });
      var fest = NEUTRAL.map(function (n) { return { text: n[0], wert: n[1], tip: n[1] }; });
      rollen.concat(fest).forEach(function (f) {
        var an = zustand.farbe === f.wert;
        var b = el('button', { type: 'button', class: 'lw-sy-farbe', 'aria-label': f.text + (f.wert.charAt(0) === '@' ? ' (Farbe des Designs)' : ''), 'aria-pressed': an ? 'true' : 'false', title: f.text, data: { farbe: f.wert } },
          [el('span', { class: 'lw-sy-farbe-fleck', style: { background: hexVon(f.wert) }, 'aria-hidden': 'true' })]);
        b.addEventListener('click', function () { zustand.farbe = f.wert; farbeKnoepfe(); zeichneVorschau(); });
        farbGruppe.appendChild(b);
      });
    }
    function zeichneVorschau() {
      vorschau.textContent = '';
      var s = symbolDaten(zustand.name);
      if (!s) { vorschauName.textContent = 'Noch kein Symbol gewählt.'; return; }
      var b = symbolSvgEl(zustand.name); b.style.color = hexVon(zustand.farbe);
      vorschau.appendChild(b);
      vorschauName.textContent = deName(s);
    }
    function zeichneGalerie() {
      gezeigt = suche(zustand.such, zustand.kat);
      galerie.textContent = '';
      anzahl.textContent = gezeigt.length ? gezeigt.length + (gezeigt.length === 1 ? ' Symbol' : ' Symbole') : 'Kein Symbol gefunden. Versuche ein anderes Wort oder eine andere Kategorie.';
      var gew = gezeigt.some(function (s) { return s.name === zustand.name; });
      if (!gew && gezeigt.length && (neu || !symbolDaten(zustand.name))) zustand.name = gezeigt[0].name;   // das erste Ergebnis ist gewählt: Enter fügt es ein
      else if (!gew && !gezeigt.length && neu) zustand.name = '';
      gezeigt.forEach(function (s) {
        var an = s.name === zustand.name;
        var b = el('button', { type: 'button', class: 'lw-sy-knopf lw-w lw-wahlkarte', 'aria-label': deName(s), 'aria-pressed': an ? 'true' : 'false', title: deName(s), tabindex: an ? '0' : '-1', data: { symbol: s.name } }, [symbolSvgEl(s.name)]);
        b.addEventListener('click', function () { waehle(s.name); });
        b.addEventListener('dblclick', function () { waehle(s.name); var ok = dlg.fuss.querySelector('[data-knopf=ok]'); if (ok) ok.click(); });
        galerie.appendChild(b);
      });
      if (gezeigt.length && !galerie.querySelector('[tabindex="0"]')) galerie.firstChild.setAttribute('tabindex', '0');
      zeichneVorschau();
    }
    function waehle(name) {
      zustand.name = name;
      Array.prototype.forEach.call(galerie.children, function (b) { var an = b.getAttribute('data-symbol') === name; b.setAttribute('aria-pressed', an ? 'true' : 'false'); b.setAttribute('tabindex', an ? '0' : '-1'); });
      zeichneVorschau();
    }
    galerie.addEventListener('keydown', function (e) {
      var knoepfe = Array.prototype.slice.call(galerie.children), i = knoepfe.indexOf(document.activeElement);
      if (i < 0) return;
      var spalten = 0; knoepfe.forEach(function (b) { if (b.offsetTop === knoepfe[0].offsetTop) spalten++; });
      var z = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + spalten, ArrowUp: i - spalten, Home: 0, End: knoepfe.length - 1 }[e.key];
      if (z == null) return;
      e.preventDefault();
      z = Math.max(0, Math.min(knoepfe.length - 1, z));
      knoepfe.forEach(function (b, k) { b.setAttribute('tabindex', k === z ? '0' : '-1'); });
      knoepfe[z].focus(); waehle(knoepfe[z].getAttribute('data-symbol'));
    });
    var timer = null;
    fSuche.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { zustand.such = fSuche.value; zeichneGalerie(); }, 80); });
    fKat.addEventListener('change', function () { zustand.kat = fKat.value; zeichneGalerie(); });

    var optionen = [];
    if (neu) {
      optionen.push(el('label', { class: 'lw-sy-zeile lw-sy-zeile--schmal' }, [el('span', { text: 'Grösse in mm' }), fMm]));
      if (!istFolie) optionen.push(el('label', { class: 'lw-schalter-zeile' }, [fFrei, 'Frei auf der Seite platzieren (statt in den Text)']));
    } else {
      optionen.push(el('p', { class: 'lw-text-leise', text: 'Lage und Breite bleiben, wie sie sind.' }));
    }
    var inhalt = el('div', { class: 'lw-sy' }, [
      el('div', { class: 'lw-sy-links' }, [
        el('div', { class: 'lw-sy-suchzeile' }, [fSuche, fKat]), anzahl, galerie
      ]),
      el('div', { class: 'lw-sy-rechts' }, [
        el('h3', { text: 'Gewählt' }), vorschau, vorschauName,
        el('h3', { text: 'Farbe' }), farbGruppe,
        el('p', { class: 'lw-text-leise', text: 'Die ersten sechs Farben gehören zum Design und ändern sich mit ihm.' })
      ].concat(optionen).concat([fehler]))
    ]);
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; return false; }
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Symbol löschen', art: 'ghost', id: 'loeschen', aktion: function () { loesche(id); return true; } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      if (laeuft) return false;
      if (!symbolDaten(zustand.name)) return meldeFehler('Wähle zuerst ein Symbol.');
      var mm = parseFloat(String(fMm.value).replace(',', '.'));
      if (neu && !(mm >= MIN_MM && mm <= MAX_MM)) return meldeFehler('Die Grösse muss zwischen ' + MIN_MM + ' und ' + MAX_MM + ' mm liegen.');
      var daten = { v: 1, name: zustand.name, farbe: hexVon(zustand.farbe), rolle: zustand.farbe.charAt(0) === '@' ? zustand.farbe : null };
      laeuft = true;
      var p = neu ? ((istFolie || fFrei.checked) ? fuegeFreiEin(daten, mm, ort) : fuegeBlockEin(daten, mm, ort)) : aendereSymbol(id, daten);
      return p.then(function (neuId) {
        laeuft = false;
        var f = finde(neuId);
        if (f && !f.frei) E.zeige(f.seite.id, neuId);
        ui.toast(neu ? 'Symbol eingefügt. Doppelklick darauf: Symbol ändern.' : 'Symbol geändert.', 'ok');
        return true;
      }, function (e) { laeuft = false; meldeFehler(LW.fehlerText ? LW.fehlerText(e, 'Das Symbol liess sich nicht ' + (neu ? 'einfügen' : 'ändern')) : 'Das Symbol liess sich nicht speichern.'); return false; });
    } });
    var dlg = ui.dialog({ eingabe: true, titel: neu ? 'Symbol einfügen' : 'Symbol ändern', breite: 880, klasse: 'lw-dialog--symbole', inhalt: inhalt, knoepfe: knoepfe, beimSchliessen: function () { zu = true; clearTimeout(timer); } });
    farbeKnoepfe(); zeichneGalerie();
    return dlg;
  }

  /* ---------- Farben nach einem Designwechsel nachführen ---------- */
  var nachLauf = null;
  /* Zeichnet alle Symbole mit Rollenfarbe neu, deren Farbe nicht mehr zum Design passt: ein Schritt. still: keine Meldung, wenn nichts zu tun ist. -> Promise<Anzahl> */
  function nachfuehren(still) {
    var doc = LW.zustand.doc;
    if (!doc || LW.zustand.modus !== 'bearbeiten' || doc.nurLesen) { if (!still) ui.toast(G.aktiv(), 'hinweis'); return Promise.resolve(0); }
    var offen = alle(doc).filter(function (x) { var s = x.obj.symbol; return s.rolle && LW.farbe(doc, s.rolle, null) && LW.farbe(doc, s.rolle, null) !== String(s.farbe).toUpperCase(); });
    if (!offen.length) { if (!still) ui.toast('Alle Symbole haben schon die Farben des Designs.', 'ok'); return Promise.resolve(0); }
    var karte = {}, wartend = [];
    offen.forEach(function (x) {
      var hex = LW.farbe(doc, x.obj.symbol.rolle, '#2C100E'), key = x.obj.symbol.name + '|' + hex + '|' + pixel(x.obj.b);
      if (karte[key]) return;
      karte[key] = {};
      wartend.push(png(x.obj.symbol.name, hex, x.obj.b).then(function (b) { return LW.medien.ausBlob(b, 'symbol.png'); }).then(function (m) { return LW.medien.speichere(m); }).then(function (m) { karte[key].id = m.id; }));
    });
    return Promise.all(wartend).then(function () {
      var n = 0;
      var ok = LW.aendern('Symbolfarben ans Design anpassen', function (d) {
        alle(d).forEach(function (x) {
          var s = x.obj.symbol, hex = s.rolle ? LW.farbe(d, s.rolle, null) : null;
          if (!hex || hex === String(s.farbe).toUpperCase()) return;
          var key = s.name + '|' + hex + '|' + pixel(x.obj.b), m = karte[key];
          if (!m || !m.id) return;
          s.farbe = hex; x.obj.medienId = m.id; n++;
        });
      }, still ? { anhaengen: true } : undefined);
      if (ok && !still) ui.toast(n + (n === 1 ? ' Symbol' : ' Symbole') + ' an das Design angepasst.', 'ok');
      else if (ok) ui.toast(n + (n === 1 ? ' Symbol wurde' : ' Symbole wurden') + ' an die neuen Designfarben angepasst.', 'ok');
      return ok ? n : 0;
    }, function (e) { (ui.fehler ? ui.fehler('Die Symbole liessen sich nicht neu einfärben', e) : ui.toast('Die Symbole liessen sich nicht neu einfärben.', 'fehler')); return 0; });
  }

  /* ---------- Anschluss ---------- */
  function ziel(arg) {
    if (typeof arg === 'string') return arg;
    if (arg && typeof arg === 'object' && (arg.blockId || arg.rahmenId)) return arg.blockId || arg.rahmenId;
    var b = E.festGewaehlt(); if (b && finde(b)) return b;
    var o = LW.objekte.gewaehlt(); if (o.length === 1 && finde(o[0])) return o[0];
    return null;
  }
  function menuOrt() {
    var b = document.querySelector('#lw-band [data-funktion="P13"]');
    if (b) { var r = b.getBoundingClientRect(); return [r.left, r.bottom + 4]; }
    return [Math.round(window.innerWidth / 3), 120];
  }
  function init() {
    G = LW.grafik;
    if (!G || !LW.vorrat || !LW.vorrat.symbole) { console.error('64-symbole: 83-grafik.js oder 58-vorrat.js fehlt.'); return; }
    LW.befehl('symbol.einfuegen', { titel: 'Symbol einfügen', aktiv: G.aktiv, ausfuehren: function (arg) { return dialog(null, arg); } });
    LW.befehl('symbol.aendern', { titel: 'Symbol ändern', versteckt: true, aktiv: G.aktiv, ausfuehren: function (arg) {
      var id = ziel(arg);
      if (!id) { ui.toast('Wähle zuerst ein Symbol: Klicke darauf.', 'hinweis'); return false; }
      return dialog(id);
    } });
    LW.befehl('symbol.farbenNachfuehren', { titel: 'Symbolfarben ans Design anpassen', aktiv: G.aktiv, ausfuehren: function () { nachLauf = nachfuehren(false); return true; } });
    LW.befehl('symbole.zeigen', { titel: 'Symbole und Bausteine', funktion: 'P13', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () {
      function eintrag(text, id) {
        var a = LW.befehlAktiv(id);
        return { text: text, aktion: function () { LW.fuehreAus(id); }, gesperrt: a === true ? null : (typeof a === 'string' ? a : 'Geht gerade nicht.') };
      }
      var m = [eintrag('Symbol einfügen …', 'symbol.einfuegen')];
      if (LW.befehle['bausteine.zeigen']) m.push(eintrag('Baustein einfügen …', 'bausteine.zeigen'));
      if (LW.befehle['baustein.speichern']) m.push(eintrag('Auswahl als Baustein speichern …', 'baustein.speichern'));
      var o = menuOrt(); ui.menu(o[0], o[1], m);
      return true;
    } });

    /* Doppelklick auf ein Symbol im Text: vor dem Editor abfangen (sonst käme der Alternativtext-Dialog für gewöhnliche Bilder) */
    document.addEventListener('dblclick', function (e) {
      var fest = e.target && e.target.closest ? e.target.closest('#lw-seiten .lw-fest[data-typ="bild"]') : null;
      if (!fest || !LW.zustand.doc) return;
      var bid = fest.getAttribute('data-block'), f = finde(bid);
      if (!f || f.frei) return;
      e.stopPropagation(); e.preventDefault();
      if (LW.zustand.modus !== 'bearbeiten') return;
      LW.fuehreAus('symbol.aendern', bid);
    }, true);
    /* Doppelklick oder Enter auf ein freies Symbol */
    LW.an('objekt-doppelklick', function (d) {
      if (!d || d.typ !== 'bild' || LW.zustand.modus !== 'bearbeiten') return;
      var f = finde(d.rahmenId);
      if (f && f.frei) LW.fuehreAus('symbol.aendern', d.rahmenId);
    });
    E.kontext(function () {
      var id = E.festGewaehlt();
      if (!id || !LW.zustand.doc || LW.zustand.modus !== 'bearbeiten') return [];
      var f = finde(id); if (!f || f.frei) return [];
      return ['trenner', { text: 'Symbol ändern …', aktion: function () { LW.fuehreAus('symbol.aendern', id); } }, { text: 'Symbol löschen', aktion: function () { loesche(id); } }];
    });
    LW.objekte.kontext(function (liste) {
      if (liste.length !== 1 || !liste[0].symbol || LW.zustand.modus !== 'bearbeiten') return [];
      var id = liste[0].id;
      return [{ text: 'Symbol ändern …', aktion: function () { LW.fuehreAus('symbol.aendern', id); } }];
    });
    /* Designwechsel (meldet Paket «Master und Designs» mit LW.melde('design-geaendert')): erst nach dessen LW.aendern, in einem eigenen Schritt.
       Rückgängig nimmt darum zuerst die Symbolfarben zurück, ein zweites Rückgängig den Designwechsel. */
    LW.an('design-geaendert', function () { setTimeout(function () { nachLauf = nachfuehren(true); }, 0); });
    LW.funktionEcht('P13', 'symbole.zeigen');
  }
  LW.an('start', init);

  LW.symbole = {
    suche: suche, kategorien: kategorien, png: png, alle: function (doc) { return alle(doc).map(function (x) { return x.obj; }); }, dialog: dialog, deName: deName, falte: falte,
    nachfuehren: function (still) { return nachfuehren(!!still); }, NEUTRAL: NEUTRAL, ordne: ordne,
    fertig: function () { return nachLauf || Promise.resolve(0); }
  };
})();

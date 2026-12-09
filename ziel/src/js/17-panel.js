/* == 17-panel.js: Panel rechts (Eigenschaften, Hinweise), Export-Ansicht, Rechtsklick-Menü, Schwebeleiste. Besitzer: Paket Panel == */
(function () {
  'use strict';
  /* A9: Name des Papierformats aus der Grösse (hoch oder quer); unbekannt: kein Name */
  function papierName(f) { var k = Math.round(Math.min(f.b, f.h)) + 'x' + Math.round(Math.max(f.b, f.h)); return ({ '210x297': ' A4', '297x420': ' A3', '420x594': ' A2', '148x210': ' A5' })[k] || ''; }
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var reiter = 'eigenschaften', randWahl = null;   // randWahl: gewählter Abschnitt bei den Seitenrändern (K-13c)

  /* ---------- Panel ---------- */
  /* Eine Meldung = eine Kachel: Symbol, Art («Sperre:» / «Hinweis:»), Text, «Zeigen» (und, wenn es eine gibt, die Abhilfe). */
  function hinweisZeile(h) {
    var sperre = h.art === 'sperre';
    return el('div', { class: 'lw-hinweis lw-hinweis--' + (sperre ? 'sperre' : 'hinweis') + ' lw-kachel', data: { hinweis: h.id } }, [
      ui.sym(sperre ? 'sperre' : 'warnung'),
      el('span', { class: 'lw-hinweis-text' }, [el('span', { class: 'lw-hinweis-art', text: sperre ? 'Sperre: ' : 'Hinweis: ' }), h.text]),
      h.seitenId ? el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--leise lw-hinweis-knopf', text: 'Zeigen', on: { click: function () {
        if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
        E.zeige(h.seitenId, h.blockId);
      } } }) : null,
      h.aktion ? el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--leise lw-hinweis-knopf', text: h.aktion.text, data: { aktion: h.aktion.befehl }, on: { click: function () {
        if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
        LW.fuehreAus(h.aktion.befehl, h.aktion.arg);
      } } }) : null
    ]);
  }
  LW.hinweisZeile = hinweisZeile;
  function zahlFeld(label, wert, beiAenderung, attrs) {
    var i = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', value: wert, min: 0, max: 100, step: 1 });
    Object.keys(attrs || {}).forEach(function (k) { i.setAttribute(k, attrs[k]); });
    i.addEventListener('change', function () { var z = parseFloat(i.value); if (!isNaN(z)) beiAenderung(z); });
    return el('label', { class: 'lw-feld' }, [el('span', { text: label }), i]);
  }
  /* Kachel mit Titel; «paar» = Beschriftung links, Feld rechts (für kurze Beschriftungen) */
  function kachel(titel, kinder) { return el('div', { class: 'lw-kachel lw-feldgruppe' }, [el('h2', { text: titel })].concat(kinder)); }
  if (LW.glas && LW.glas.symbol) LW.glas.symbol('regler', '<path d="M2.5 4.5h5.5M12 4.5h1.5M2.5 11.5h1.5M8 11.5h5.5"/><circle cx="10" cy="4.5" r="1.8"/><circle cx="6" cy="11.5" r="1.8"/>');
  function paar(label, feld, tag) { return el(tag || 'label', { class: 'lw-feld lw-paar' }, [el('span', { text: label }), feld]); }
  /* Runde 7 (NF-03): Tabellenformat und Zellenformat der Tabelle unter der Schreibmarke (13i-objektformate.js) */
  function tabellenFormate(a, f) {
    var aus = [];
    if (!LW.objektformate || !LW.objektformate.panelTeil) return aus;
    try {
      var tf = LW.objektformate.panelTeil('tabelle', f.block.id); if (tf) aus.push(tf);
      if (a.inTabelle) { var zf = LW.objektformate.panelTeil('zelle', { blockId: a.inTabelle.blockId, zeile: a.inTabelle.zeile, spalte: a.inTabelle.spalte }); if (zf) aus.push(zf); }
    } catch (err) { console.error(err); }
    return aus;
  }
  /* «Seite 3» bzw. in der Musteransicht «Muster «Name»» (wie in der Seitenliste, 11-seiten.js) */
  function seitenName(s, wort) {
    if (s && s.musterSeite) return 'Muster «' + (LW.muster && LW.muster.name ? LW.muster.name(LW.zustand.doc, s.musterSeite) : s.musterSeite) + '»';
    return wort + ' ' + (LW.seitenNr(s.id) + 1);
  }
  function zeichneEigenschaften(ziel) {
    var doc = LW.zustand.doc; if (!doc) return;
    var praes = doc.art === 'praesentation', wort = praes ? 'Folie' : 'Seite', s = LW.seite(LW.zustand.seitenId);
    /* zuerst: was gewählt ist */
    if (s) {
      var wahl = LW.seitenWahl ? LW.seitenWahl() : [], lay0 = LW.LAYOUTS && LW.LAYOUTS[s.layout];
      var zeile1 = wahl.length > 1 && wahl.indexOf(s.id) >= 0 ? wahl.length + (praes ? ' Folien gewählt' : ' Seiten gewählt') : seitenName(s, wort) + (lay0 && lay0.name ? ' · ' + lay0.name : '');
      ziel.appendChild(el('div', { class: 'lw-kachel lw-panel-wahl', id: 'lw-panel-wahl' }, [ui.sym(praes ? 'folie' : 'seite'),
        el('div', {}, [el('b', { text: zeile1 }), el('span', { text: (praes ? 'Präsentation' : 'Dokument') + ' «' + doc.titel + '»' })])]));
    }
    var a = E.auswahl(), f = a.rahmenId && a.blockIds[0] ? LW.block(a.blockIds[0]) : null;
    if (f && f.block.typ === 'absatz') {
      var sel = el('select', { class: 'lw-auswahl', id: 'lw-panel-vorlage' }, LW.vorlagenListe().map(function (v) {
        var o = el('option', { value: v.id, text: v.name }); if (v.id === f.block.vorlage) o.selected = true; return o; }));
      sel.addEventListener('change', function () { LW.fuehreAus('vorlage.setzen', sel.value); });
      var seg = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Liste' });
      [['', 'Keine'], ['punkt', 'Punkte'], ['nummer', 'Nummern']].forEach(function (x) {
        var an = (f.block.liste ? f.block.liste.art : '') === x[0];
        var b = el('button', { type: 'button', text: x[1], 'aria-pressed': an ? 'true' : 'false' });
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () {
          if (an) return;
          if (x[0]) LW.fuehreAus('liste.' + x[0]); else LW.fuehreAus('liste.' + f.block.liste.art);
        });
        seg.appendChild(b);
      });
      var aus = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Ausrichtung' });
      [['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']].forEach(function (x) {
        var b = el('button', { type: 'button', text: x[1], 'aria-pressed': (f.block.ausrichtung || 'links') === x[0] ? 'true' : 'false' });
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () { LW.fuehreAus('text.aus-' + x[0]); });
        aus.appendChild(b);
      });
      ziel.appendChild(kachel('Absatz', [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Formatvorlage' }), sel]),
        el('div', { class: 'lw-feld' }, [el('span', { text: 'Liste' }), seg]),
        el('div', { class: 'lw-feld' }, [el('span', { text: 'Ausrichtung' }), aus])]));
    } else if (f && f.block.typ === 'tabelle') {
      ziel.appendChild(kachel('Tabelle', [
        el('p', { class: 'lw-text-leise', text: f.block.zeilen.length + ' Zeilen, ' + f.block.spalten.length + ' Spalten. Die Werkzeuge dazu findest du im Menuband im Reiter «Tabellenlayout» oder mit Rechtsklick.' })].concat(
        tabellenFormate(a, f))));
    }
    var gew = LW.objekte ? LW.objekte.gewaehlteRahmen() : [];
    if (gew.length) {
      var o1 = gew[0], odef = LW.rahmentypen[o1.typ], oname = o1.typ === 'text' ? 'Textrahmen' : (odef && odef.name) || 'Objekt';
      var teile = [
        el('p', { class: 'lw-text-leise', id: 'lw-panel-objekt-lage', text: gew.length > 1 ? 'Ausrichten und Verteilen findest du im Menuband im Reiter «Objekt» oder mit Rechtsklick.' :
          'Von links ' + o1.x + ' mm, von oben ' + o1.y + ' mm, ' + o1.b + ' × ' + o1.h + ' mm' + (+o1.drehung ? ', gedreht um ' + o1.drehung + '°' : '') })];
      if (gew.length === 1 && o1.typ !== 'text') {
        var alt = el('input', { class: 'lw-eingabe', type: 'text', value: o1.alt || '', id: 'lw-panel-objekt-alt', maxlength: '300' });
        alt.addEventListener('change', function () { LW.objekte.aendere('Alternativtext ändern', function (l) { l.forEach(function (r) { r.alt = alt.value.trim(); }); }, [o1.id]); });
        teile.push(el('label', { class: 'lw-feld' }, [el('span', { text: 'Alternativtext (für Vorleseprogramme)' }), alt]));
      }
      teile.push(el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost', id: 'lw-panel-objekt-knopf', text: 'Lage und Grösse …', on: { click: function () { LW.fuehreAus('objekt.lage'); } } }));
      /* Runde 7 (NF-03): welches Objektformat hat das Objekt? (13i-objektformate.js) */
      if (gew.length === 1 && LW.objektformate && LW.objektformate.panelTeil) {
        try { var of1 = LW.objektformate.panelTeil('objekt', o1); if (of1) teile.push(of1); } catch (err2) { console.error(err2); }
      }
      /* Runde 6: Füllung, Kontur, Radius, Deckkraft direkt im Panel (13c-rahmenstil.js), für Text- und Bildrahmen */
      if (gew.length === 1 && (o1.typ === 'text' || o1.typ === 'bild') && LW.rahmenStil && LW.rahmenStil.panelTeil) {
        try { var st = LW.rahmenStil.panelTeil(o1); if (st) teile.push(st); } catch (err) { console.error(err); }
      }
      ziel.appendChild(kachel(gew.length > 1 ? gew.length + ' Objekte gewählt' : oname, teile));
    }
    if (s && praes) {
      var lay = el('select', { class: 'lw-auswahl', id: 'lw-panel-layout' }, LW.layoutListe(doc).map(function (k) {
        var o = el('option', { value: k.id, text: k.name }); if (k.id === s.layout) o.selected = true; return o; }));
      lay.addEventListener('change', function () { var w = LW.seitenWahl ? LW.seitenWahl() : []; LW.folienLayout(w.length > 1 && w.indexOf(s.id) >= 0 ? w : s.id, lay.value); });
      ziel.appendChild(kachel(seitenName(s, wort), [paar('Layout', lay)]));
    }
    var titel = el('input', { class: 'lw-eingabe', type: 'text', value: doc.titel, id: 'lw-panel-titel' });
    titel.addEventListener('change', function () { if (titel.value.trim()) LW.aendern('Titel ändern', function (d) { d.titel = titel.value.trim(); }, { seiten: [] }); });
    var gruppe = [paar('Titel', titel),
      paar(praes ? 'Folien' : 'Seiten', el('span', { id: 'lw-panel-seitenzahl', text: String(LW.seitenZaehlung(doc).n) }), 'div'),
      el('p', { class: 'lw-text-leise', text: (praes ? 'Präsentation' + (Math.abs(doc.format.b / doc.format.h - 16 / 9) < 0.01 ? ' 16:9' : Math.abs(doc.format.b / doc.format.h - 4 / 3) < 0.01 ? ' 4:3' : '') : 'Dokument' + papierName(doc.format)) + ', ' + Math.round(doc.format.b) + ' × ' + Math.round(doc.format.h) + ' mm' })];
    if (doc.art === 'dokument') {
      /* K-13c: Ränder je Abschnitt (Auswahl nur, wenn der Text mehr als einen änderbaren Abschnitt hat; gleich gelöst wie in 51-kopffuss.js) */
      var abl = LW.abschnitte ? LW.abschnitte(doc) : [], wahlNr = [];
      abl.forEach(function (a) { if (a.nr === 0 || (a.imText && a.angaben && typeof a.angaben === 'object')) wahlNr.push(a.nr); });
      var mehr = wahlNr.length > 1, cur = 0;
      if (mehr) {
        var sIx = doc.seiten.map(function (q) { return q.id; }).indexOf(LW.zustand.seitenId);
        abl.forEach(function (a) { if (sIx >= a.vonSeite && sIx <= a.bisSeite && wahlNr.indexOf(a.nr) >= 0) cur = a.nr; });
        if (randWahl && randWahl.doc === doc.id && randWahl.seite === LW.zustand.seitenId && wahlNr.indexOf(randWahl.nr) >= 0) cur = randWahl.nr;
      }
      var eff = mehr ? LW.abschnittRaender(doc, cur, abl) : doc.raender, erbt = mehr && cur > 0 && !LW.abschnittHatRaender(doc, cur);
      var reihe = el('div', { class: 'lw-feld-reihe' });
      [['o', 'Oben'], ['u', 'Unten'], ['l', 'Links'], ['r', 'Rechts']].forEach(function (x) {
        var feld = zahlFeld(x[1] + ' (mm)', eff[x[0]], function (z) {
          z = Math.max(5, Math.min(80, z));
          LW.aendern('Seitenränder ändern', function (d) {
            var an = mehr && cur > 0 ? LW.abschnittAngaben(d, cur) : null;
            if (an) { var r = LW.abschnittRaender(d, cur); r[x[0]] = z; an.raender = r; }
            else d.raender[x[0]] = z;
            LW.raenderAnwenden(d);
          });
        }, { min: 5, max: 80, 'data-rand': x[0] });
        if (erbt) feld.querySelector('input').disabled = true;
        reihe.appendChild(feld);
      });
      var randKinder = [el('span', { text: 'Seitenränder' })];
      if (mehr) {
        var ab = el('select', { class: 'lw-auswahl', 'aria-label': 'Abschnitt', 'data-feld': 'rand-abschnitt' }, wahlNr.map(function (nr) {
          var op = el('option', { value: String(nr), text: 'Abschnitt ' + (nr + 1) }); if (nr === cur) op.selected = true; return op; }));
        ab.addEventListener('change', function () { randWahl = { doc: doc.id, seite: LW.zustand.seitenId, nr: +ab.value }; ab.blur(); planePanel(); });
        randKinder.push(ab);
        if (cur > 0) {
          var vk = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'rand-verknuepft' }); vk.checked = erbt;
          vk.addEventListener('change', function () {
            LW.aendern(vk.checked ? 'Seitenränder wie vorheriger Abschnitt' : 'Eigene Seitenränder im Abschnitt', function (d) {
              var an = LW.abschnittAngaben(d, cur); if (!an) return;
              if (vk.checked) delete an.raender; else an.raender = LW.abschnittRaender(d, cur);
              LW.raenderAnwenden(d);
            });
            vk.blur(); planePanel();   // Fokus lösen, sonst zeichnet das Panel nicht neu (siehe imFeld): Felder neu freigeben oder sperren
          });
          randKinder.push(el('label', { class: 'lw-schalter-zeile' }, [vk, 'Wie vorheriger Abschnitt']));
        }
      }
      randKinder.push(reihe);
      gruppe.push(el('div', { class: 'lw-feld' }, randKinder));
      /* K-13d: Seitenformat hoch/quer je Abschnitt (nur bei mehreren Abschnitten; Abschnitt 1 zeigt das Dokumentformat) */
      if (mehr) {
        var wirkAus = LW.abschnittAusrichtung(doc, cur, abl), erbtAus = cur > 0 && !LW.abschnittHatAusrichtung(doc, cur);
        var fKinder = [el('span', { text: 'Seitenformat' })];
        var segF = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Seitenformat', 'data-feld': 'format-ausrichtung' });
        [['hoch', 'Hoch'], ['quer', 'Quer']].forEach(function (x) {
          var kb = el('button', { type: 'button', text: x[1], 'data-ausrichtung': x[0], 'aria-pressed': wirkAus === x[0] ? 'true' : 'false' });
          if (cur === 0 || erbtAus) kb.disabled = true;
          kb.addEventListener('click', function () {
            if (x[0] === wirkAus) return;
            /* B13: Steht die Auswahl auf dem Abschnitt der aktuellen Seite, gilt derselbe Befehl wie im Band (Layout > Ausrichtung). Nur wenn oben ein anderer Abschnitt gewählt ist, bleibt der eigene Weg (der Befehl kann nur die aktuelle Seite). */
            var seiteAbschnitt = (LW.abschnittJeSeite(doc) || [])[LW.seitenNr(LW.zustand.seitenId)];
            if (seiteAbschnitt === cur) { LW.fuehreAus('seite.quer', x[0]); kb.blur(); planePanel(); return; }
            LW.aendern('Seitenformat ' + (x[0] === 'quer' ? 'quer' : 'hoch'), function (d) {
              var an = LW.abschnittAngaben(d, cur); if (!an) return;
              an.ausrichtung = x[0];
              LW.raenderAnwenden(d);
            });
            kb.blur(); planePanel();
          });
          segF.appendChild(kb);
        });
        fKinder.push(segF);
        if (cur > 0) {
          var vf = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'format-verknuepft' }); vf.checked = erbtAus;
          vf.addEventListener('change', function () {
            LW.aendern(vf.checked ? 'Seitenformat wie vorheriger Abschnitt' : 'Eigenes Seitenformat im Abschnitt', function (d) {
              var an = LW.abschnittAngaben(d, cur); if (!an) return;
              if (vf.checked) delete an.ausrichtung; else an.ausrichtung = LW.abschnittAusrichtung(d, cur);
              LW.raenderAnwenden(d);
            });
            vf.blur(); planePanel();
          });
          fKinder.push(el('label', { class: 'lw-schalter-zeile' }, [vf, 'Wie vorheriger Abschnitt']));
        }
        gruppe.push(el('div', { class: 'lw-feld' }, fKinder));
      }
    }
    ziel.appendChild(kachel('Dokument', gruppe));
  }
  /* Layout einer Folie wechseln: Inhalt bleibt, Rahmen werden neu gesetzt */
  /* seitenId: eine ID oder eine Liste (mehrere gewählte Folien, ein Schritt) */
  LW.folienLayout = function (seitenId, layoutId) {
    if (!LW.LAYOUTS[layoutId]) return false;
    var ids = Array.isArray(seitenId) ? seitenId.slice() : [seitenId];
    return LW.aendern(ids.length > 1 ? 'Layout für ' + ids.length + ' Folien ändern' : 'Layout ändern', function (doc) {
      ids.forEach(function (id) { var s = LW.seite(id); if (s) LW.layoutAnwenden(doc, s, layoutId); });
    }, { seiten: ids });
  };
  /* B5: Ehrlicher Leertext. Geprüft wird nur, was eine Prüfquelle meldet (LW.hinweise.melde in 10-editor, 36-felder, 37-serie,
     38-barrierefrei, 51-kopffuss, 52-fussnoten, 53-verzeichnis, 55-verweise, 80-pruefregeln). Gezeigt werden die Punkte, deren Modul da ist. */
  function geprueftePunkte() {
    var d = LW.zustand.doc, dok = !d || d.art === 'dokument';
    return [
      ['Platz auf den Seiten (überlaufender Text)', true],
      ['Ausfüllfelder', !!LW.befehle['felder.zeigen']],
      ['Barrierefreiheit', !!LW.echt.W35],
      ['Seriendruck', !!LW.befehle['serie.zeigen']],
      ['Inhaltsverzeichnis', dok && !!LW.befehle['verzeichnis.zeigen']],
      ['Kopf- und Fusszeile', dok && !!LW.befehle['kopffuss.zeigen']],
      ['Fussnoten', dok && !!LW.echt.W25],
      ['Verweise und Links', !!LW.befehle['verweise.zeigen']],
      ['Prüfregeln', !!LW.befehle['pruefregeln.zeigen']]
    ].filter(function (x) { return x[1]; }).map(function (x) { return x[0]; });
  }
  function keineHinweise(klasse) {
    return el('div', { class: (klasse || 'lw-kachel') + ' lw-keine-hinweise' }, [
      el('p', { text: 'Bei den geprüften Punkten gibt es keine Hinweise.' }),
      el('p', { class: 'lw-text-leise', text: 'Geprüft werden:' }),
      el('ul', { class: 'lw-geprueft' }, geprueftePunkte().map(function (t) { return el('li', { text: t }); }))]);
  }
  var gezeichnet = null;   // Reiter, der zuletzt gezeichnet wurde: nur ein neuer Reiterinhalt schwebt herein
  var letzteSig = null;    // Fingerabdruck des gezeigten Blatts (F2)
  function blattSig(b) {
    var w = [];
    Array.prototype.forEach.call(b.querySelectorAll('input, select, textarea'), function (f) { w.push(f.type === 'checkbox' || f.type === 'radio' ? String(f.checked) : String(f.value)); });
    return b.outerHTML + '\u0001' + w.join('\u0002');
  }
  function zeichneInhalt(id, blatt, ohneKopf) {
    var def = LW.bereiche && LW.bereiche.finde ? LW.bereiche.finde(id) : null;
    if (!ohneKopf) {
      blatt.appendChild(el('h2', { class: 'lw-panel-kopfzeile', text: def ? def.name : id }));
    }
    if (id === 'eigenschaften') zeichneEigenschaften(blatt);
    else if (id === 'claude') { if (LW.hilfePanel) LW.hilfePanel(blatt); else blatt.appendChild(el('p', { class: 'lw-kachel', text: 'Die Claude-Hilfen sind hier nicht eingebaut.' })); }
    else if (id === 'vaults') { if (LW.vaultPanel) LW.vaultPanel(blatt); else blatt.appendChild(el('p', { class: 'lw-kachel', text: 'Die Vault-Suche ist hier nicht eingebaut.' })); }
    else if (id === 'hinweise') {
      var hw = LW.hinweise.alle();
      if (!hw.length) blatt.appendChild(keineHinweise());
      else hw.forEach(function (h) { blatt.appendChild(hinweisZeile(h)); });
    } else if (def && typeof def.zeichne === 'function') {
      def.zeichne(blatt);
    }
  }
  function zeichnePanel() {
    var kopf = document.getElementById('lw-panel-reiter'), ziel = document.getElementById('lw-panel-inhalt');
    if (!kopf || !ziel) return;
    var hinweise = LW.hinweise.alle();
    var kopfFokus = kopf.contains(document.activeElement); // Fokus auf einem Reiter wandert mit dem Wechsel
    /* O-07: Reiter aus LW.bereiche (Border-Modell); ohne Register Rückfall auf die vier Standard-Reiter. */
    var REITER_P = LW.bereiche && LW.bereiche.liste
      ? LW.bereiche.liste('rechts').map(function (d) { return [d.id, d.name, d.symbol, d]; })
      : [['eigenschaften', 'Eigenschaften', 'regler', null], ['hinweise', 'Hinweise', 'warnung', null], ['claude', 'Claude-Hilfen', 'funken', null], ['vaults', 'Vaults', 'bibliothek', null]];
    if (!REITER_P.some(function (x) { return x[0] === reiter; })) reiter = REITER_P[0] ? REITER_P[0][0] : 'eigenschaften';
    var idsSig = REITER_P.map(function (x) { return x[0]; }).join('|');
    if (kopf.getAttribute('data-ids') !== idsSig || kopf.querySelectorAll('button[role="tab"][data-panel]').length !== REITER_P.length) {
      kopf.setAttribute('data-ids', idsSig);
      Array.prototype.slice.call(kopf.querySelectorAll('button')).forEach(function (b) { b.remove(); });
      kopf.setAttribute('aria-label', REITER_P.map(function (x) { return x[1]; }).join(', '));
      REITER_P.forEach(function (x) {
        var b = el('button', { type: 'button', role: 'tab', id: 'lw-panel-reiter-' + x[0], 'aria-label': x[1], 'aria-selected': 'false', 'aria-controls': 'lw-panel-inhalt', 'data-tipp': x[1], data: { panel: x[0] } },
          [ui.sym(x[2]), el('span', { class: 'lw-panel-reiter-name', text: x[1] })]);
        b.addEventListener('click', function () {
          reiter = x[0];
          zeichnePanel();
          LW.melde('panel-reiter', { id: reiter });
        });
        b.addEventListener('dblclick', function (e) {
          if (!LW.bereiche || !LW.bereiche.stapele) return;
          e.preventDefault();
          if (x[0] === reiter) LW.bereiche.stapele(null);
          else LW.bereiche.stapele(x[0]);
        });
        b.addEventListener('contextmenu', function (e) {
          if (!LW.bereiche || !LW.bereiche.stapele) return;
          e.preventDefault();
          var istUnten = LW.bereiche.gestapelt && LW.bereiche.gestapelt() === x[0];
          ui.menu(e.clientX, e.clientY, [
            { text: 'Oben anzeigen', aktion: function () { reiter = x[0]; zeichnePanel(); LW.melde('panel-reiter', { id: reiter }); } },
            { text: istUnten ? 'Unten schliessen' : 'Unten andocken', gesperrt: x[0] === reiter ? 'Ist oben schon offen.' : null, aktion: function () { LW.bereiche.stapele(istUnten ? null : x[0]); } },
            'trenner',
            { text: 'Bereich zuklappen', aktion: function () { LW.bereiche.zuklappen(); } }
          ]);
        });
        b.addEventListener('keydown', function (e) {
          if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(e.key) < 0) return;
          e.preventDefault();
          var ids = REITER_P.map(function (y) { return y[0]; }), i0 = ids.indexOf(x[0]), n0 = ids.length;
          reiter = e.key === 'Home' ? ids[0] : e.key === 'End' ? ids[n0 - 1] : ids[(i0 + (e.key === 'ArrowRight' ? 1 : n0 - 1)) % n0];
          zeichnePanel();
          LW.melde('panel-reiter', { id: reiter });
        });
        kopf.appendChild(b);
      });
    }
    var gestapelt = LW.bereiche && LW.bereiche.gestapelt ? LW.bereiche.gestapelt() : null;
    REITER_P.forEach(function (x) {
      var b = kopf.querySelector('[data-panel="' + x[0] + '"]'), an = reiter === x[0];
      if (!b) return;
      if (b.getAttribute('aria-selected') !== (an ? 'true' : 'false')) b.setAttribute('aria-selected', an ? 'true' : 'false');
      b.classList.toggle('ist-gestapelt', gestapelt === x[0]);
      b.tabIndex = an ? 0 : -1;
      if (x[0] !== 'hinweise') return;
      var z = b.querySelector('.lw-panel-zaehler');
      if (!hinweise.length) { if (z) z.remove(); }
      else if (!z) b.appendChild(el('span', { class: 'lw-zaehlmarke lw-panel-zaehler', text: String(hinweise.length) }));
      else if (z.textContent !== String(hinweise.length)) z.textContent = String(hinweise.length);
    });
    ziel.setAttribute('aria-labelledby', 'lw-panel-reiter-' + reiter);
    if (kopfFokus) { var kf = kopf.querySelector('[aria-selected="true"]'); if (kf && kf !== document.activeElement) kf.focus(); }
    /* Nicht unter den Fingern neu zeichnen. Vorher galt das nur für Felder mit id: Die Randfelder (ohne id) wurden nach jedem
       Schritt neu gebaut, der Fokus fiel heraus und der Pfeil im Zahlenfeld ging nur einen Schritt (Befund David, 28.11.2026).
       Jetzt: Solange irgendein Feld des Blatts den Fokus hat, bleibt das Blatt stehen; beim Verlassen wird nachgezeichnet. */
    var imFeld = document.activeElement && ziel.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (imFeld && gezeichnet === reiter) {
      if (!ziel.lwNachzeichnen) { ziel.lwNachzeichnen = true; ziel.addEventListener('focusout', function () { setTimeout(function () { if (!ziel.contains(document.activeElement)) planePanel(); }, 0); }); }
      return;
    }
    var rolle = ziel.scrollTop;
    var blatt = el('div', { class: 'lw-panel-blatt' + (gezeichnet !== reiter ? ' lw-herein' : ''), data: { blatt: reiter } });
    var aktDef = LW.bereiche && LW.bereiche.finde ? LW.bereiche.finde(reiter) : null;
    zeichneInhalt(reiter, blatt, false);
    /* F2 (28.11.2026): Beim Tippen meldet jede Taste eine Doc-Änderung, das Blatt wurde jedes Mal ersetzt. Das Ersetzen (Stil, Layout,
       Gleiter der Knopfgruppen) kostete gemessen ~60 ms je Taste. Sieht das neue Blatt genau gleich aus wie das gezeigte (gleiches HTML,
       gleiche Feldwerte), bleibt das gezeigte stehen. */
    var nutztSig = reiter === 'eigenschaften' || reiter === 'hinweise' || !!(aktDef && aktDef.sig);
    var sig = nutztSig ? blattSig(blatt) : null;
    var alt0 = ziel.firstElementChild;
    if (sig && gezeichnet === reiter && sig === letzteSig && alt0 && alt0.getAttribute('data-blatt') === reiter && ziel.children.length === 1) { panelAlt = false; return; }
    letzteSig = sig;
    ziel.textContent = '';
    ziel.appendChild(blatt);
    if (gezeichnet === reiter) ziel.scrollTop = rolle;
    gezeichnet = reiter;
    panelAlt = false;
  }
  var panelTimer = null, panelAlt = false;   // panelAlt: das Panel war verborgen und ist veraltet; wird beim Zeigen nachgeholt
  /* Sichtbar = der rechte Bereich ist fixiert oder offen und nicht ausgeblendet. Ohne Steuerung der Leitung: im Zweifel sichtbar (zeichnen). */
  function panelSichtbar() {
    var p = document.getElementById('lw-panel'), b = LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts;
    if (!p || !b) return true;
    return !p.hidden && b.istOffen();
  }
  function zeichnePanelPlan() {
    panelTimer = null;
    if (!panelSichtbar()) { panelAlt = true; return; }   // verborgen: nichts zeichnen, beim Zeigen nachholen
    zeichnePanel();
  }
  function planePanel() { clearTimeout(panelTimer); panelTimer = setTimeout(zeichnePanelPlan, 90); }
  /* Doc-Änderung: Der Reiter «Eigenschaften» zeigt nur die aktuelle Seite und die Auswahl darauf. Betrifft die Änderung nur andere Seiten
     (seitenIds bekannt, Kopf unverändert), bleibt er gleich. Alle anderen Reiter und jeder unklare Fall: neu zeichnen (konservativ). */
  function panelBetroffen(d) {
    if (reiter !== 'eigenschaften' || !d || !d.seitenIds || d.kopf || !LW.zustand.seitenId) return true;
    var a = E.auswahl(), ids = d.seitenIds, id = LW.zustand.seitenId, wahl = LW.seitenWahl ? LW.seitenWahl() : [];
    for (var i = 0; i < ids.length; i++) if (ids[i] === id || ids[i] === a.seitenId || wahl.indexOf(ids[i]) >= 0) return true;
    return false;
  }
  /* Fixieren und Zuklappen des rechten Bereichs regelt die Leitung (LW.glas.bereiche.rechts). Wer das Panel ausdrücklich
     verlangt (Befehl, Klick auf den Überlaufstreifen), bekommt es auch dann zu sehen, wenn es zugeklappt ist. */
  function oeffnePanel() {
    var b = LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts;
    if (!b || b.istOffen()) return;
    b.oeffne();
    if (!b.istOffen()) return;
    var t = document.querySelector('#lw-panel-reiter [aria-selected="true"]');   // Fokus hinein: so bleibt der Bereich offen und Esc schliesst ihn
    if (t) { try { t.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
  }
  function gueltigerReiter(name) {
    if (LW.bereiche && LW.bereiche.finde) return LW.bereiche.finde(name) ? name : 'eigenschaften';
    return name === 'hinweise' || name === 'claude' || name === 'vaults' ? name : 'eigenschaften';
  }
  LW.zeigePanel = function (name) {
    reiter = gueltigerReiter(name);
    zeichnePanel();
    oeffnePanel();
    LW.melde('panel-reiter', { id: reiter });
  };
  LW.panelAktuell = function () { return reiter; };
  LW.panelSetzeReiter = function (name, still) {
    reiter = gueltigerReiter(name);
    if (!still) { zeichnePanel(); LW.melde('panel-reiter', { id: reiter }); }
  };
  LW.panelZeichneIn = zeichneInhalt;
  LW.panelSofort = function () { clearTimeout(panelTimer); panelTimer = null; if (panelSichtbar()) zeichnePanel(); };
  LW.panelNeu = function () { planePanel(); };

  /* ---------- «Export»: Ansicht (linke Leiste) und Vordergrundfenster (Kopfknopf) ----------
     Beide zeigen denselben echten Inhalt: zeichneExportIn(ziel) zeichnet ihn in ein beliebiges Ziel. */
  var fenster = null;   // offenes Vordergrundfenster (Rückgabe von ui.dialog) oder null
  function exportKarte(titel, text, knopfText, befehlId, haupt) {
    var a = LW.befehle[befehlId] ? LW.befehlAktiv(befehlId) : 'Das ist noch nicht verfügbar.';
    var k = ui.knopf(knopfText, haupt ? 'haupt' : 'ghost', function () { LW.fuehreAus(befehlId); });
    k.setAttribute('data-export', befehlId);
    if (a !== true) { k.setAttribute('aria-disabled', 'true'); k.title = typeof a === 'string' ? a : ''; }
    /* A18/K1: Was bei diesem Ziel verloren geht, steht klein unter der Karte (LW.exportVerlust von 40-export-pdf.js; ohne sie oder ohne Sätze nichts).
       Die Gruppe «Geht verloren» oben bleibt für LW.exportVerluste (andere Module); die Sätze von exportVerlust stehen dort nicht noch einmal. */
    var ZIEL = { 'export.pdf': 'pdf', 'export.broschuere': 'broschuere', 'export.pdf-doppelseiten': 'doppelseiten', 'export.docx': 'docx', 'export.pptx': 'pptx' };
    var saetze = [];
    if (ZIEL[befehlId] && typeof LW.exportVerlust === 'function') {
      try { var vr = LW.exportVerlust(LW.zustand.doc, ZIEL[befehlId]); saetze = Array.isArray(vr) ? vr.filter(function (t) { return typeof t === 'string' && t; }) : []; }
      catch (e) { console.error('LW Export: Verlust', e); }
    }
    var verlust = saetze.map(function (t) {
      return el('div', { class: 'lw-ex-verlust', data: { verlust: ZIEL[befehlId] }, style: { display: 'flex', gap: '6px', alignItems: 'flex-start', marginTop: '6px', fontSize: '.85em', color: 'var(--text)' } },
        [el('span', { style: { flex: 'none', display: 'inline-flex', width: '16px', height: '16px' }, 'aria-hidden': 'true' }, [ui.sym('warnung')]), el('span', { text: t })]);
    });
    return el('div', { class: 'lw-ex-zeile' }, [el('div', {}, [el('strong', { text: titel }), el('p', { class: 'lw-text-leise', text: text })].concat(verlust)), k]);
  }
  /* opt: { ohneTitel (das Fenster hat seinen Titel im Kopf), herein (Inhalt schwebt herein), fokusErsatz (Element, das den Fokus bekommt, wenn das alte weg ist) } */
  /* K1/B5: Die Export-Prüfung zeigt ihre Befunde in Gruppen. Die Gruppen «Prüfregeln» und «Barrierefreiheit» werden beim Öffnen frisch geprüft
     (nicht nur, was das Panel schon meldet). «Geht verloren» füllen andere Module über diese Schnittstelle: LW.exportVerluste.push(function (doc) { return [Text oder
     { id, text, seitenId?, blockId?, aktion? }, …]; }). Gibt es keine Funktion oder keinen Fund, bleibt die Gruppe weg. */
  LW.exportVerluste = LW.exportVerluste || [];
  var EX_MAX_PRUEFREGELN = 8;
  function verluste(doc) {
    var fns = LW.exportVerluste.slice(), out = [];
    /* LW.pdf.verlustBeimEinbetten braucht (Quelle, PDFLib), nicht (doc): hier aufgerufen warf es (zusammen mit A4) bei jedem Zeichnen des Exports einen Fehler. */
    fns.forEach(function (fn, i) {
      var r;
      try { r = typeof fn === 'function' ? fn(doc) : null; } catch (e) { console.error('LW Export: Verluste', e); return; }
      (Array.isArray(r) ? r : []).forEach(function (x, j) {
        if (typeof x === 'string') x = { text: x };
        if (x && typeof x.text === 'string' && x.text) out.push(Object.assign({ id: 'verlust-' + i + '-' + j, art: 'hinweis' }, x));
      });
    });
    return out;
  }
  function pruefGruppen(doc) {
    var g = [], pr = [], bf = [], vl = [];
    try { if (LW.regeln && LW.regeln.hinweise && LW.befehle['pruefregeln.zeigen']) pr = LW.regeln.hinweise(doc); } catch (e) { console.error('LW Export: Prüfregeln', e); }
    try { if (LW.barrierefrei && LW.barrierefrei.hinweise) bf = LW.barrierefrei.hinweise(doc); } catch (e) { console.error('LW Export: Barrierefreiheit', e); }
    vl = verluste(doc);
    if (pr.length) g.push({ name: 'Prüfregeln', liste: pr, max: EX_MAX_PRUEFREGELN });
    if (bf.length) g.push({ name: 'Barrierefreiheit', liste: bf });
    if (vl.length) g.push({ name: 'Geht verloren', liste: vl });
    return g;
  }
  function zeichneExportIn(ziel, opt) {
    opt = opt || {};
    var akt = document.activeElement, hatteFokus = !!(akt && akt !== document.body && ziel.contains(akt)), merk = null;
    if (hatteFokus) {
      ['data-export', 'data-fassung', 'data-aktion'].forEach(function (n) { if (!merk && akt.getAttribute(n)) merk = '[' + n + '="' + akt.getAttribute(n) + '"]'; });
      var hz = akt.closest('[data-hinweis]');
      if (hz) merk = '[data-hinweis="' + hz.getAttribute('data-hinweis') + '"] ' + (merk || 'button');
    }
    var rolle = ziel.scrollTop;
    ziel.textContent = '';
    var doc = LW.zustand.doc; if (!doc) return;
    var hinweise = LW.hinweise.alle(), sperren = hinweise.filter(function (h) { return h.art === 'sperre'; });
    var gruppen = pruefGruppen(doc);
    /* Was die Gruppen frisch prüfen, kommt nicht noch einmal aus der laufenden Liste */
    var uebrige = hinweise.filter(function (h) { return h.art !== 'sperre' && !(/^(bf|pr)-/.test(h.id) && gruppen.length); });
    var anzahl = sperren.length + uebrige.length + gruppen.reduce(function (n, x) { return n + x.liste.length; }, 0);
    var haupt = el('div', { class: 'lw-ex-haupt' }, [opt.ohneTitel ? el('h3', { class: 'lw-ex-titel', text: 'Vor dem Export prüfen' }) : el('h1', { text: 'Export' })]);
    if (!anzahl) haupt.appendChild(el('div', { class: 'lw-ex-ok lw-kachel' }, [ui.sym('haken'), keineHinweise('lw-ex-ok-text')]));
    else {
      /* B5: Meldungen der Art «Sperre» stehen zuerst und deutlich unter «Vor dem Export beheben». Der Export bleibt trotzdem möglich. */
      haupt.appendChild(el('p', { text: anzahl + (anzahl === 1 ? ' Hinweis' : ' Hinweise') + '. Der Export geht trotzdem. Sieh dir die Hinweise vorher an.' }));
      if (sperren.length) {
        var sl = el('div', { class: 'lw-ex-sperren lw-ex-beheben', role: 'group', 'aria-labelledby': opt.ohneTitel ? null : 'lw-ex-beheben-titel' }, [
          el('h2', { class: 'lw-ex-beheben-titel', id: opt.ohneTitel ? null : 'lw-ex-beheben-titel' }, [ui.sym('sperre'), el('span', { text: 'Vor dem Export beheben' + (sperren.length > 1 ? ' (' + sperren.length + ')' : '') })])]);
        sperren.forEach(function (h) { sl.appendChild(hinweisZeile(h)); });
        haupt.appendChild(sl);
      }
      gruppen.forEach(function (g) {
        var sicht = g.max ? g.liste.slice(0, g.max) : g.liste;
        var gl = el('div', { class: 'lw-ex-sperren', role: 'group', data: { gruppe: g.name } }, [el('h2', { class: 'lw-ex-titel', text: g.name + ' (' + g.liste.length + ')' })]);
        sicht.forEach(function (h) { gl.appendChild(hinweisZeile(h)); });
        if (sicht.length < g.liste.length) {
          gl.appendChild(el('div', { class: 'lw-ex-mehr' }, [
            el('p', { class: 'lw-text-leise', text: 'Weitere ' + (g.liste.length - sicht.length) + ' Befunde.' }),
            ui.knopf('Prüfregeln anzeigen', 'ghost', function () { LW.fuehreAus('pruefregeln.zeigen'); })]));
        }
        haupt.appendChild(gl);
      });
      if (uebrige.length) {
        var liste = el('div', { class: 'lw-ex-sperren' });
        if (sperren.length || gruppen.length) liste.appendChild(el('h2', { class: 'lw-ex-titel', text: 'Weitere Hinweise' }));
        uebrige.forEach(function (h) { liste.appendChild(hinweisZeile(h)); });
        haupt.appendChild(liste);
      }
    }
    var praes = doc.art === 'praesentation';
    var karte = el('aside', { class: 'lw-ex-karte lw-kachel' }, [el('h2', { text: 'Was entsteht' }),
      /* A12: dieselben Befehle wie die Knöpfe im Band-Reiter «Export» (14-band.js), also dieselben Dialoge und Meldungen */
      exportKarte('PDF', praes ? 'Eine Folie je Seite, zum Zeigen oder Drucken.' : 'A4, so wie du es hier siehst.', 'Als PDF speichern', 'export.pdf', true),
      praes ? null : exportKarte('Broschüre', 'A5-Heft auf A4 quer, zum doppelseitigen Drucken und Falten.', 'Als Broschüre speichern', 'export.broschuere'),
      LW.befehle['export.pdf-doppelseiten'] && LW.befehlAktiv('export.pdf-doppelseiten') === true ? exportKarte('Doppelseiten', 'Je zwei Seiten nebeneinander auf einem Blatt, wie aufgeschlagen.', 'Als Doppelseiten speichern', 'export.pdf-doppelseiten') : null,
      LW.befehle['export.pdf-formular'] && LW.befehlAktiv('export.pdf-formular') === true ? exportKarte('Ausfüllbares PDF', 'Für Lernende: Die Ausfüllfelder lassen sich am Gerät ausfüllen.', 'Ausfüllbares PDF speichern', 'export.pdf-formular') : null,
      praes && LW.befehle['handzettel.zeigen'] ? exportKarte('Handzettel', 'Mehrere Folien je A4-Seite, als PDF zum Austeilen.', 'Handzettel speichern …', 'handzettel.zeigen') : null,
      LW.befehle['export.docx'] ? exportKarte('Word', 'Als .docx, in Word bearbeitbar.', 'Als Word-Datei speichern', 'export.docx') : null,
      exportKarte('PowerPoint', praes ? 'Folien als .pptx, in PowerPoint bearbeitbar.' : 'Jede Seite als hohe Folie in einer .pptx.', 'Als PowerPoint speichern', 'export.pptx'),
      exportKarte('Projektdatei', 'Sicherung zum Aufbewahren und Wiedereinlesen.', 'Projektdatei speichern', 'projekt.speichern'),
      LW.befehle['app.drucken'] && LW.befehlAktiv('app.drucken') === true
        ? exportKarte('Drucken', 'Öffnet den Druckdialog deines Mac.', 'Drucken', 'app.drucken')
        : el('p', { class: 'lw-text-leise', text: 'Direktes Drucken geht im Browser nicht. Speichere das PDF und drucke es von dort. In der installierten App gibt es hier den Knopf «Drucken».' })]);
    /* Lehr- und Lernendenfassung: Wahl gilt für alle Exporte auf dieser Seite. Vorgabe «Lernende» (F3). Sichtbar, sobald das Dokument etwas hat,
       das nur die Lehrperson bekommt: Fassungsmarken, Kasten-Lösungen, Notizen, Kommentare, Lernpfad-Lösungsseiten (LW.fassung.hat, UX-10). */
    if (LW.fassung.hat(doc)) {
      var wahl = LW.fassung.auswahl();
      var schonDa = document.getElementById('lw-ex-fassung');   // Ansicht und Fenster können gleichzeitig offen sein: die ID gibt es nur einmal
      var fw = el('div', { class: 'lw-ex-fassung', id: schonDa && !ziel.contains(schonDa) ? null : 'lw-ex-fassung', role: 'group', 'aria-label': 'Fassung für den Export' }, [
        el('h3', { text: 'Welche Fassung?' }),
        el('div', { class: 'lw-segment' }, [['lern', 'Lernende'], ['lehr', 'Lehrperson'], ['alle', 'Alles']].map(function (x) {
          return el('button', { type: 'button', 'aria-pressed': wahl === x[0] ? 'true' : 'false', data: { fassung: x[0] }, text: x[1], on: { click: function () { LW.zustand.exportFassung = x[0]; zeichneExport(); } } });
        })),
        el('p', { class: 'lw-text-leise', text: wahl === 'lern' ? 'Vorgabe. Die Dateien enthalten nichts, was «Nur Lehrperson» ist, auch keine Notizen, Kommentare und Lösungen der Bausteine. Lösungen im Satz werden zu Linien.' : wahl === 'lehr' ? 'Für dich als Lehrperson: mit Lösungen der Bausteine, Notizen und Kommentaren, ohne was «Nur Lernende» ist. Gib diese Dateien nicht an Lernende weiter.' : 'Für dich als Lehrperson: beide Fassungen zusammen, so wie im Modus «Bearbeiten», mit Lösungen der Bausteine, Notizen und Kommentaren. Gib diese Dateien nicht an Lernende weiter.' })]);
      karte.insertBefore(fw, karte.children[1] || null);
    }
    ziel.appendChild(el('div', { class: 'lw-ex' + (opt.herein ? ' lw-herein' : '') }, [haupt, karte]));
    ziel.scrollTop = rolle;
    if (hatteFokus) {
      var n = (merk && ziel.querySelector(merk)) || opt.fokusErsatz;
      if (n && n.focus) { try { n.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    }
  }
  /* zeichnet überall neu, wo der Inhalt gerade zu sehen ist */
  var exportTimer = null;
  function exportSichtbar() { return !!fenster || LW.zustand.ansicht === 'export'; }
  /* gebündelt: mehrere Ereignisse kurz nacheinander ergeben einen Lauf; verborgen wird nichts gezeichnet (die Ansicht zeichnet beim Zeigen selbst, s. 'ansicht') */
  function planeExport() {
    if (!exportSichtbar() || exportTimer) return;
    exportTimer = setTimeout(function () { exportTimer = null; zeichneExport(); }, 90);
  }
  function zeichneExport(herein) {
    var ansicht = document.getElementById('ansicht-export');
    if (ansicht && LW.zustand.ansicht === 'export') zeichneExportIn(ansicht, { herein: herein === true });
    if (fenster) zeichneExportIn(fenster.inhalt.querySelector('.lw-ex-fenster') || fenster.inhalt, { ohneTitel: true, fokusErsatz: fenster.el.querySelector('.lw-dialog-kopf button') });
  }
  /* Kopfknopf «Exportieren»: dieselbe Ansicht als Vordergrundfenster aus Glas. Das Interface dahinter weicht zurück.
     Schliessen per Knopf oder Esc; der Fokus bleibt im Fenster und geht danach zurück an den Auslöser. Glas, Herein- und
     Hinausschweben und den Fokus besorgt ui.dialog (Paket Bauteile). */
  LW.exportFenster = function () {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument oder lege ein neues an.', 'hinweis'); return null; }
    if (fenster) { var kn = fenster.el.querySelector('button'); if (kn && !fenster.el.contains(document.activeElement)) kn.focus(); return fenster; }
    var G = LW.glas;
    var inhalt = el('div', { class: 'lw-ex-fenster' });
    zeichneExportIn(inhalt, { ohneTitel: true });   // vor ui.dialog: der erste Knopf des Inhalts bekommt den Fokus
    var api = ui.dialog({ titel: 'Export', breite: 920, klasse: 'lw-glas lw-glas--fenster lw-dialog--export', inhalt: inhalt, ohneEnter: true,
      beimSchliessen: function () { fenster = null; if (G && G.vorn) G.vorn('export', false); } });
    fenster = api;
    if (G && G.vorn) G.vorn('export', true);
    /* «Zeigen» und die Abhilfe eines Hinweises führen ins Dokument: zuerst das Fenster schliessen (Fangphase), dann läuft der Knopf. */
    api.inhalt.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.lw-hinweis button')) api.schliessen(); }, true);
    return api;
  };
  LW.exportFensterOffen = function () { return !!fenster; };

  /* ---------- Rechtsklick-Menü im Text ---------- */
  function textMenu(e) {
    var rEl = e.target.closest && e.target.closest('.lw-rahmen');
    if (!rEl || !rEl.isContentEditable) return;
    e.preventDefault();
    var a = E.auswahl(), mit = a.text ? null : 'Markiere zuerst Text.';
    var vorl = LW.vorlagenListe().slice(0, 7).map(function (v) { return { text: 'Formatvorlage: ' + v.name, aktion: function () { LW.fuehreAus('vorlage.setzen', v.id); } }; });
    var eintraege = [
      { text: 'Ausschneiden', kuerzel: '⌘X', gesperrt: mit, aktion: function () { E.domBefehl('Ausschneiden', function () { document.execCommand('cut'); }); } },
      { text: 'Kopieren', kuerzel: '⌘C', gesperrt: mit, aktion: function () { document.execCommand('copy'); } },
      /* A6: «Einfügen» stand hier immer gesperrt (der Browser gibt die Zwischenablage nur über ⌘V her) und ist darum weg. */
      'trenner',
      { text: 'Fett', kuerzel: '⌘B', aktion: function () { LW.fuehreAus('text.fett'); } },
      { text: 'Textmarker', gesperrt: mit, aktion: function () { LW.fuehreAus('text.marker'); } },
      { text: 'Textmarker entfernen', gesperrt: mit, aktion: function () { LW.fuehreAus('text.marker', 'keine'); } },
      'trenner',
      { text: 'Aufzählung', aktion: function () { LW.fuehreAus('liste.punkt'); } },
      { text: 'Nummerierung', aktion: function () { LW.fuehreAus('liste.nummer'); } }
    ];
    var extra = E.kontextEintraege(a);
    if (extra.length) eintraege = eintraege.concat(['trenner'], extra);
    eintraege = eintraege.concat(['trenner'], vorl);
    ui.menu(e.clientX, e.clientY, eintraege);
  }

  /* ---------- Schwebeleiste an der Markierung ---------- */
  var schwebe = null;
  function schwebeWeg() { if (schwebe) { schwebe.remove(); schwebe = null; } }
  function zeigeSchwebe() {
    var fl = document.getElementById('lw-arbeitsflaeche'), a = E.auswahl();
    if (!fl || !a.rahmenId || !a.text.trim() || LW.zustand.modus !== 'bearbeiten' || ui.dialogOffen()) { schwebeWeg(); return; }
    var r = a.range.getBoundingClientRect(), f = fl.getBoundingClientRect();
    if (!r.width && !r.height) { schwebeWeg(); return; }
    if (!schwebe) {
      schwebe = el('div', { class: 'lw-schwebe', role: 'toolbar', 'aria-label': 'Werkzeuge für die Markierung' });
      [['fett', 'Fett', 'text.fett'], ['kursiv', 'Kursiv', 'text.kursiv'], ['unterstrichen', 'Unterstrichen', 'text.unterstrichen'], null, ['marker', 'Textmarker', 'text.marker'], ['pinsel', 'Format übertragen', 'format.uebertragen']].forEach(function (x) {
        if (!x) { schwebe.appendChild(el('span', { class: 'lw-schwebe-trenner' })); return; }
        var b = ui.symbolknopf(x[0], x[1], function () { LW.fuehreAus(x[2]); });
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        schwebe.appendChild(b);
      });
      fl.appendChild(schwebe);
    }
    var x = r.left - f.left + fl.scrollLeft + r.width / 2 - schwebe.offsetWidth / 2, y = r.top - f.top + fl.scrollTop - schwebe.offsetHeight - 8;
    if (y < fl.scrollTop + 4) y = r.bottom - f.top + fl.scrollTop + 8;
    schwebe.style.left = Math.max(8, x) + 'px'; schwebe.style.top = y + 'px';
  }
  var schwebeTimer = null;

  LW.an('start', function () {
    var b = document.getElementById('lw-seiten');
    if (b) b.addEventListener('contextmenu', textMenu);
    var fl = document.getElementById('lw-arbeitsflaeche');
    if (fl) fl.addEventListener('scroll', function () { if (schwebe) { clearTimeout(schwebeTimer); schwebeTimer = setTimeout(zeigeSchwebe, 120); } });
    zeichnePanel();
  });
  LW.an('auswahl', function () { planePanel(); clearTimeout(schwebeTimer); schwebeTimer = setTimeout(zeigeSchwebe, 150); });
  LW.an('objekt-auswahl', planePanel);
  LW.an('bereiche-neu', zeichnePanel);
  LW.an('bereiche-stapel', zeichnePanel);
  LW.an('tippt', schwebeWeg);
  ['doc-geladen', 'hinweise', 'modus'].forEach(function (e) { LW.an(e, function () { planePanel(); planeExport(); }); });
  LW.an('doc-geaendert', function (d) { if (panelBetroffen(d)) planePanel(); planeExport(); });
  /* Panel war verborgen und ist veraltet: beim Zeigen (Bereich fixiert oder geöffnet) nachholen */
  LW.an('seitenbereich', function (i) { if (i && i.name === 'rechts' && panelAlt && panelSichtbar()) planePanel(); });
  LW.an('seiten-wahl', planePanel);
  LW.an('ansicht', function (a) { schwebeWeg(); if (fenster) fenster.schliessen(); if (a === 'export') { clearTimeout(exportTimer); exportTimer = null; zeichneExport(true); } });
  LW.an('befehl-neu', planeExport);
  LW.an('zeige-hinweise', function () { reiter = 'hinweise'; zeichnePanel(); oeffnePanel(); });
})();

/* Geschütztes Dokument (doc.schutz): Das Panel «Eigenschaften» ist nur zum Ansehen. Die Felder nehmen nichts an, statt Eingaben erst anzunehmen und dann abzulehnen. */
(function () {
  'use strict';
  var LW = window.LW;
  var letztZu = null;
  function stelle(e) {
    var p = document.getElementById('lw-panel-inhalt'), d = LW.zustand.doc; if (!p) return;
    var zu = !!(d && d.schutz);
    if (e && e.seitenIds !== undefined && !e.kopf && zu === letztZu) return;   // gewöhnliche Seitenänderung: Schutzstand unverändert
    letztZu = zu;
    p.inert = zu;
    if (zu) { p.setAttribute('data-gesperrt', 'schutz'); p.title = LW.gesperrt() || ''; } else { p.removeAttribute('data-gesperrt'); p.removeAttribute('title'); }
  }
  ['start', 'doc-geladen', 'doc-geaendert', 'schutz', 'modus'].forEach(function (e) { LW.an(e, stelle); });
})();

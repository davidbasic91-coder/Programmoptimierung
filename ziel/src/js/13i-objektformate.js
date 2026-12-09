/* == 13i-objektformate.js: Objekt-, Tabellen- und Zellenformate (NF-03, Runde 7, M2-B Teil 2). Besitzer: Paket M2-B ==
   Modell: doc.objektformate[id] = { id, name, art: 'objekt'|'tabelle'|'zelle', basis, werte } (06-modell.js). Anwendung: rahmen.objektformat (Objekt: Text-, Bild-, Formrahmen),
   block.format (Tabelle), zelle.format (Zelle). Eigene Werte gehen vor dem Format (Abweichung). Die Auflösung ist rein und steht in 06c-kaskade.js (LW.wirksamWerte,
   LW.rahmenMitFormat, LW.zellFormat); getestet in material-bau/werkzeug/test-objektformate.js.
   Anzeige: E.rendereSeite zeichnet Rahmen mit Format über eine Kopie der Seite, in der die Werte des Formats im Rahmen stehen (das Modell bleibt unberührt);
   E.stilAnwenden / E.stilCss lösen das Format ebenfalls auf (Live-Vorschau in «Rahmen gestalten»). Tabellen und Zellen zeichnet 30-tabellen.js (dekoriere).
   Befehle (alle über LW.aendern, ein Schritt, Rückgängig): objektformat.neu, .anwenden, .bearbeiten, .loesen, .abweichungenLoeschen.
   Ziel: die gewählten Objekte; sonst die Tabelle unter der Schreibmarke; arg.art 'tabelle' | 'zelle' | 'objekt' wählt ausdrücklich.
     objektformat.neu            arg (freiwillig): { art, name } – legt aus dem Ziel ein Format an und wendet es an; ohne name fragt ein Dialog
     objektformat.anwenden       arg (freiwillig): Id oder { id, art }; ohne Id fragt ein Dialog
     objektformat.bearbeiten     arg (freiwillig): Id oder { id, art }; Dialog (Name, Basis, Werte)
     objektformat.loesen         Format vom Ziel entfernen; das Aussehen bleibt
     objektformat.abweichungenLoeschen   eigene Werte entfernen, die das Format setzt; das Format bleibt
   LW.objektformate.abschnitte(doc, gesperrt) -> Bausteine für den Bereich Formatvorlagen (17c); .panelTeil(art, ...) -> kurze Anzeige im Panel (17-panel.js). ES5. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el, O = LW.objekte;
  LW.felder.registriereRahmen(['objektformat']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var X = LW.objektformate = {};
  var TITEL = { objekt: 'Objektformat', tabelle: 'Tabellenformat', zelle: 'Zellenformat' };

  /* ---------- Anzeige: Rahmen mit Format zeichnen ---------- */
  (function anzeige() {
    var seiteVor = E.rendereSeite, anwendenVor = E.stilAnwenden, cssVor = E.stilCss;
    if (typeof seiteVor === 'function') E.rendereSeite = function (seite, opt) {
      var doc = (opt && opt.doc) || LW.zustand.doc;
      if (doc && doc.objektformate && seite && Array.isArray(seite.rahmen) && seite.rahmen.some(function (r) { return r && r.objektformat; })) {
        var c = Object.assign({}, seite);
        c.rahmen = seite.rahmen.map(function (r) { return r && r.objektformat ? LW.rahmenMitFormat(doc, r) : r; });
        seite = c;
      }
      return seiteVor.call(this, seite, opt);
    };
    if (typeof anwendenVor === 'function') E.stilAnwenden = function (r, rahmen, doc, voll) {
      return anwendenVor.call(this, r, LW.rahmenMitFormat(doc || LW.zustand.doc, rahmen), doc, voll);
    };
    if (typeof cssVor === 'function') E.stilCss = function (rahmen, doc) {
      return cssVor.call(this, LW.rahmenMitFormat(doc || LW.zustand.doc, rahmen), doc);
    };
  })();

  /* ---------- Ziele ---------- */
  function objektBrauchbar(r) { return !!r && (r.typ === 'text' || r.typ === 'bild' || r.typ === 'form'); }
  function gewaehlteObjekte() { return O && O.gewaehlteRahmen ? O.gewaehlteRahmen().filter(objektBrauchbar) : []; }
  function tabellenPos() {
    var p = LW.tabellen && LW.tabellen.position ? LW.tabellen.position() : null;
    return p && LW.block(p.blockId) ? p : null;
  }
  function artVon(arg) {
    var a = arg && typeof arg === 'object' ? arg.art : null;
    if (a === 'objekt' || a === 'tabelle' || a === 'zelle') return a;
    if (gewaehlteObjekte().length) return 'objekt';
    return tabellenPos() ? 'tabelle' : null;
  }
  function bereitGrund() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    return LW.gesperrt() || true;
  }
  /* Stand der Auswahl festhalten (ändert sich nicht, wenn ein Dialog die Auswahl wegnimmt): { art, ids } | { art, blockId, zeile, spalte } oder ein Satz */
  function ziel(art) {
    var g = bereitGrund(); if (g !== true) return g;
    if (art === 'objekt') {
      var l = gewaehlteObjekte();
      return l.length ? { art: art, ids: l.map(function (r) { return r.id; }) } : 'Wähle zuerst ein Objekt: einen Text-, Bild- oder Formrahmen.';
    }
    var p = tabellenPos();
    if (!p) return 'Setze die Schreibmarke zuerst in eine Tabelle.';
    return { art: art || 'tabelle', blockId: p.blockId, zeile: p.zeile, spalte: p.spalte };
  }
  /* Modellobjekte des Ziels im Dokument; [{ z: Rahmen|Block|Zelle, seite: Seitenkennung }] */
  function aufloesen(st, doc) {
    if (st.art === 'objekt') return st.ids.map(function (id) { var f = O.finde(id, doc); return f && objektBrauchbar(f.rahmen) ? { z: f.rahmen, seite: f.seite.id } : null; }).filter(Boolean);
    var b = LW.block(st.blockId); if (!b || b.block.typ !== 'tabelle') return [];
    if (st.art === 'tabelle') return [{ z: b.block, seite: b.seite.id }];
    var z = b.block.zeilen[st.zeile] && b.block.zeilen[st.zeile][st.spalte];
    return z && !z.weg ? [{ z: z, seite: b.seite.id }] : [];
  }
  function seitenVon(l) { var s = []; l.forEach(function (x) { if (s.indexOf(x.seite) < 0) s.push(x.seite); }); return s; }
  function nach(r) { if (LW.panelSofort) LW.panelSofort(); if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten(); return r; }
  function idArg(arg) { return typeof arg === 'string' ? arg : (arg && typeof arg === 'object' && typeof arg.id === 'string' ? arg.id : null); }
  function formatIdVon(l, art) { var ids = l.map(function (x) { return LW.formatId(x.z, art) || null; }); return ids.every(function (i) { return i === ids[0]; }) ? ids[0] : undefined; }

  /* Ein Ziel ohne bestimmte Art: Objekt, sonst Tabelle. Rückgabe { art, st, l } oder ein Satz. */
  function lies(arg) {
    var art = artVon(arg);
    if (!art) { var g = bereitGrund(); return g !== true ? g : 'Wähle zuerst ein Objekt (Text-, Bild- oder Formrahmen) oder setze die Schreibmarke in eine Tabelle.'; }
    var st = ziel(art); if (typeof st === 'string') return st;
    var l = aufloesen(st, LW.zustand.doc);
    return l.length ? { art: art, st: st, l: l } : 'Hier gibt es nichts zu formatieren.';
  }
  function kannAnwenden() { return !!lies(null).art; }

  /* ---------- Befehle ---------- */
  LW.befehl('objektformat.neu', {
    titel: 'Neues Format aus Auswahl',   // ENTWURF
    aktiv: function () { var t = lies(null); return typeof t === 'string' ? t : true; },
    ausfuehren: function (arg) {
      var t = lies(arg); if (typeof t === 'string') { ui.toast(t, 'hinweis'); return false; }
      var art = t.art, st = t.st, doc0 = LW.zustand.doc;
      function anlegen(name) {
        var neu = null, l = aufloesen(st, LW.zustand.doc);
        if (!l.length) return false;
        var ok = LW.aendern(TITEL[art] + ' anlegen', function (doc) {
          var ll = aufloesen(st, doc);
          neu = LW.formatAusZiel(doc, ll[0].z, art, name);
        }, { seiten: seitenVon(l) });
        if (ok === false || !neu) return false;
        var f = LW.objektformat(LW.zustand.doc, neu);
        if (f && !Object.keys(f.werte).length) { ui.toast('«' + f.name + '» ist angelegt, hat aber noch keine Werte. Lege sie jetzt fest.', 'hinweis'); bearbeiten(neu); }
        else if (f) ui.toast('«' + f.name + '» angelegt und angewendet.', 'ok');
        return nach(true);
      }
      if (arg && typeof arg === 'object' && typeof arg.name === 'string') return anlegen(arg.name);
      var vorschlag = (art === 'objekt' ? 'Objektformat ' : art === 'tabelle' ? 'Tabellenformat ' : 'Zellenformat ') + (LW.objektformatListe(doc0, art).length + 1);
      return ui.eingabe('Neues ' + TITEL[art].toLowerCase(), 'Name des Formats', vorschlag, 'Anlegen').then(function (name) { return name ? anlegen(name) : false; });
    }
  });

  function waehle(doc, art, titel, jaText, vorwahl) {   // Dialog: ein Format der Art wählen -> Promise<id|null>
    return new Promise(function (fertig) {
      var sel = el('select', { class: 'lw-auswahl', 'aria-label': TITEL[art], data: { feld: 'of-wahl' } }, LW.objektformatListe(doc, art).map(function (f) { return el('option', { value: f.id, text: f.name }); })), gewaehlt = false;
      if (vorwahl) sel.value = vorwahl;
      ui.dialog({
        titel: titel, breite: 440, inhalt: el('label', { class: 'lw-feld' }, [el('span', { text: TITEL[art] }), sel]),
        knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: jaText, art: 'haupt', id: 'of-wahl-ok', aktion: function () { gewaehlt = true; fertig(sel.value); return true; } }],
        beimSchliessen: function () { if (!gewaehlt) fertig(null); }
      });
    });
  }
  function anwendenAuf(t, id) {
    var f = LW.objektformat(LW.zustand.doc, id);
    if (!f || f.art !== t.art) { ui.toast('Dieses Format gibt es nicht mehr oder es passt nicht zum Ziel.', 'hinweis'); return false; }
    var l = aufloesen(t.st, LW.zustand.doc);
    if (!l.length) return false;
    var ok = LW.aendern(TITEL[t.art] + ' anwenden', function (doc) { aufloesen(t.st, doc).forEach(function (x) { LW.formatAnwenden(doc, x.z, t.art, id); }); }, { seiten: seitenVon(l) });
    return nach(ok !== false);
  }
  LW.befehl('objektformat.anwenden', {
    titel: 'Format anwenden',   // ENTWURF
    aktiv: function () {
      var t = lies(null); if (typeof t === 'string') return t;
      return LW.objektformatListe(LW.zustand.doc, t.art).length ? true : 'Es gibt noch kein ' + TITEL[t.art].toLowerCase() + '. Lege zuerst eines an: «Neues Format aus Auswahl».';
    },
    ausfuehren: function (arg) {
      var t = lies(arg); if (typeof t === 'string') { ui.toast(t, 'hinweis'); return false; }
      var id = idArg(arg);
      if (id) return anwendenAuf(t, id);
      if (!LW.objektformatListe(LW.zustand.doc, t.art).length) { ui.toast('Es gibt noch kein ' + TITEL[t.art].toLowerCase() + '. Lege zuerst eines an: «Neues Format aus Auswahl».', 'hinweis'); return false; }
      return waehle(LW.zustand.doc, t.art, TITEL[t.art] + ' anwenden', 'Anwenden', formatIdVon(t.l, t.art)).then(function (w) { return w ? anwendenAuf(t, w) : false; });
    }
  });

  LW.befehl('objektformat.loesen', {
    titel: 'Format lösen',   // ENTWURF
    aktiv: function () {
      var t = lies(null); if (typeof t === 'string') return t;
      return t.l.some(function (x) { return !!LW.formatId(x.z, t.art); }) ? true : 'Hier ist kein Format angewendet.';
    },
    ausfuehren: function (arg) {
      var t = lies(arg); if (typeof t === 'string') { ui.toast(t, 'hinweis'); return false; }
      if (!t.l.some(function (x) { return !!LW.formatId(x.z, t.art); })) { ui.toast('Hier ist kein Format angewendet.', 'hinweis'); return false; }
      var ok = LW.aendern(TITEL[t.art] + ' lösen', function (doc) {
        aufloesen(t.st, doc).forEach(function (x) { if (LW.formatId(x.z, t.art)) LW.formatLoesen(doc, x.z, t.art); });
      }, { seiten: seitenVon(t.l) });
      return nach(ok !== false);
    }
  });

  function hatAbweichung(doc, t) { return t.l.some(function (x) { return LW.formatId(x.z, t.art) && LW.formatAbweichung(doc, x.z, t.art); }); }
  LW.befehl('objektformat.abweichungenLoeschen', {
    titel: 'Abweichungen löschen',   // ENTWURF
    aktiv: function () {
      var t = lies(null); if (typeof t === 'string') return t;
      return hatAbweichung(LW.zustand.doc, t) ? true : 'Hier weicht nichts vom Format ab.';
    },
    ausfuehren: function (arg) {
      var t = lies(arg); if (typeof t === 'string') { ui.toast(t, 'hinweis'); return false; }
      if (!hatAbweichung(LW.zustand.doc, t)) { ui.toast('Hier weicht nichts vom Format ab.', 'hinweis'); return false; }
      var ok = LW.aendern('Abweichungen vom Format löschen', function (doc) {
        aufloesen(t.st, doc).forEach(function (x) { if (LW.formatId(x.z, t.art)) LW.formatAbweichungenLoeschen(doc, x.z, t.art); });
      }, { seiten: seitenVon(t.l) });
      return nach(ok !== false);
    }
  });

  /* ---------- Dialog «Format bearbeiten» ---------- */
  function farbEingabe(d, start) {
    var c = el('input', { type: 'color', class: 'lw-rs-eigen', 'aria-label': d.titel, value: /^#[0-9a-fA-F]{6}$/.test(start || '') ? start.toLowerCase() : '#000000' });
    var kein = d.keine ? el('input', { type: 'checkbox', class: 'lw-schalter', 'aria-label': d.titel + ': keine' }) : null;
    if (kein) kein.checked = start === '';
    var block = el('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, [c].concat(kein ? [el('label', { class: 'lw-schalter-zeile' }, [kein, 'keine'])] : []));
    return { el: block, hole: function () { return kein && kein.checked ? '' : c.value.toUpperCase(); }, auf: [c, kein] };
  }
  function zahlEingabe(d, start) {
    var f = d.prozent ? 100 : 1, i = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: String(d.min * f), max: String(d.max * f), step: String(d.schritt * f), 'aria-label': d.titel });
    i.value = start == null ? '' : String(Math.round(start * f * 1000) / 1000);
    return { el: i, hole: function () { var v = parseFloat(String(i.value).replace(',', '.')); return isFinite(v) ? Math.max(d.min, Math.min(d.max, v / f)) : null; }, auf: [i] };
  }
  function wahlEingabe(d, start) {
    var s = el('select', { class: 'lw-auswahl', 'aria-label': d.titel }, d.optionen.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    if (start != null) s.value = String(start);
    return { el: s, hole: function () { return s.value; }, auf: [s] };
  }
  function boolEingabe(d, start) {
    var s = el('select', { class: 'lw-auswahl', 'aria-label': d.titel }, [el('option', { value: 'ja', text: 'Ja' }), el('option', { value: 'nein', text: 'Nein' })]);
    s.value = start === false ? 'nein' : 'ja';
    return { el: s, hole: function () { return s.value === 'ja'; }, auf: [s] };
  }
  function bearbeiten(id) {
    var doc = LW.zustand.doc, f = LW.objektformat(doc, id);
    if (!f) { ui.toast('Dieses Format gibt es nicht mehr.', 'hinweis'); return false; }
    var art = f.art, name = el('input', { class: 'lw-eingabe', type: 'text', value: f.name, 'aria-label': 'Name des Formats', data: { feld: 'of-name' }, maxlength: '80' });
    var basis = el('select', { class: 'lw-auswahl', 'aria-label': 'Basiert auf', data: { feld: 'of-basis' } }, [el('option', { value: '', text: 'Keine Basis' })].concat(
      LW.objektformatListe(doc, art).filter(function (g) { return LW.objektformatBasisMoeglich(doc, id, g.id); }).map(function (g) { return el('option', { value: g.id, text: g.name }); })));
    basis.value = f.basis && LW.objektformatBasisMoeglich(doc, id, f.basis) ? f.basis : '';
    var zeilen = LW.objektformatFelder(art).map(function (d) {
      var start = f.werte[d.id], hat = start !== undefined;
      var ein = d.typ === 'farbe' ? farbEingabe(d, start) : d.typ === 'zahl' ? zahlEingabe(d, start) : d.typ === 'bool' ? boolEingabe(d, start) : wahlEingabe(d, start);
      var an = el('input', { type: 'checkbox', class: 'lw-schalter', 'aria-label': d.titel + ' festlegen', data: { feld: 'of-an-' + d.id } });
      an.checked = hat;
      ein.auf.forEach(function (x) { if (x) { x.addEventListener('input', function () { an.checked = true; }); x.addEventListener('change', function () { an.checked = true; }); } });
      return { d: d, an: an, ein: ein, el: el('div', { class: 'lw-of-zeile', data: { feld: d.id }, style: { display: 'grid', gridTemplateColumns: '1.6em 1fr auto', gap: '8px', alignItems: 'center', marginBottom: '6px' } }, [an, el('span', { text: d.titel }), ein.el]) };
    });
    var inhalt = [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Name' }), name]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Basiert auf' }), basis]),
      el('p', { class: 'lw-text-leise', text: 'Nur angehakte Werte gehören zum Format. Was nicht angehakt ist, bleibt am Objekt, wie es ist (oder kommt von der Basis).' }),
      el('div', { class: 'lw-of-felder' }, zeilen.map(function (z) { return z.el; })),
      el('p', { class: 'lw-text-leise', text: 'Alle, die dieses Format tragen, folgen der Änderung. Eigene Werte am Objekt, an der Tabelle oder an der Zelle gehen vor.' })
    ];
    ui.dialog({
      titel: TITEL[art] + ' bearbeiten', breite: 560, klasse: 'lw-of-dialog', inhalt: inhalt,
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Übernehmen', art: 'haupt', id: 'of-uebernehmen', aktion: function () {
        var w = {};
        zeilen.forEach(function (z) { if (!z.an.checked) return; var v = z.ein.hole(); if (v !== null && v !== undefined) w[z.d.id] = v; });
        var n = name.value.trim() || f.name;
        var ok = LW.aendern(TITEL[art] + ' ändern', function (dok) { LW.objektformatSetzen(dok, id, { name: n, basis: basis.value || null, werte: w }); }, { seiten: [] });
        nach(ok);
        return ok !== false;
      } }]
    });
    return true;
  }
  X.bearbeiten = bearbeiten;
  LW.befehl('objektformat.bearbeiten', {
    titel: 'Format bearbeiten …',   // ENTWURF
    aktiv: function () {
      var g = bereitGrund(); if (g !== true) return g;
      var d = LW.zustand.doc;
      return LW.objektformatListe(d).length ? true : 'Es gibt noch kein Format. Lege zuerst eines an: «Neues Format aus Auswahl».';
    },
    ausfuehren: function (arg) {
      var g = bereitGrund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      var id = idArg(arg), doc = LW.zustand.doc;
      if (id) return bearbeiten(id);
      var t = lies(arg), art = typeof t === 'string' ? (arg && arg.art) || null : t.art;
      if (!art) { var alle = LW.objektformatListe(doc); if (!alle.length) { ui.toast('Es gibt noch kein Format.', 'hinweis'); return false; } art = alle[0].art; }
      if (typeof t !== 'string') { var vor = formatIdVon(t.l, t.art); if (vor && LW.objektformat(doc, vor)) return bearbeiten(vor); }
      if (!LW.objektformatListe(doc, art).length) { ui.toast('Es gibt noch kein ' + TITEL[art].toLowerCase() + '.', 'hinweis'); return false; }
      return waehle(doc, art, TITEL[art] + ' bearbeiten', 'Weiter').then(function (w) { return w ? bearbeiten(w) : false; });
    }
  });

  /* ---------- Bereich Formatvorlagen: «Objektformate», «Tabellenformate», «Zellenformate» ---------- */
  function basisText(doc, f) { var b = f.basis ? LW.objektformat(doc, f.basis) : null; return b ? ' · Basiert auf ' + b.name : ''; }
  function kachel(doc, art, gesperrt) {
    var titel = art === 'objekt' ? 'Objektformate' : art === 'tabelle' ? 'Tabellenformate' : 'Zellenformate';
    var k = el('div', { class: 'lw-kachel lw-feldgruppe lw-fv-listen', data: { abschnitt: art + 'formate' } }, [el('h3', { text: titel })]);
    var t = lies({ art: art }), tOk = typeof t !== 'string', aktuell = tOk ? formatIdVon(t.l, art) : null;
    function knopf(text, befehl, arg, grund, titelText) {
      var b = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-fv-knopf', text: text, title: grund || titelText || null, on: {
        mousedown: function (e) { e.preventDefault(); },
        click: function () { if (b.getAttribute('aria-disabled') === 'true') { ui.toast(grund || gesperrt || 'Das geht gerade nicht.', 'hinweis'); return; } LW.fuehreAus(befehl, arg); nach(); }
      } });
      if (grund || gesperrt) b.setAttribute('aria-disabled', 'true');
      return b;
    }
    var alle = LW.objektformatListe(doc, art);
    var hinweis = art === 'objekt' ? 'Noch kein Objektformat. Wähle ein Objekt und lege sein Aussehen als Format an: Alle Objekte mit dem Format folgen jeder Änderung.'
      : art === 'tabelle' ? 'Noch kein Tabellenformat. Setze die Schreibmarke in eine Tabelle und lege sie als Format an.' : 'Noch kein Zellenformat. Setze die Schreibmarke in eine Zelle und lege sie als Format an.';
    if (!alle.length) k.appendChild(el('p', { class: 'lw-text-leise', text: hinweis }));
    alle.forEach(function (f) {
      var n = LW.objektformatBenutzt(doc, f.id);
      var anw = tOk ? null : t, ist = aktuell === f.id;
      k.appendChild(el('div', { class: 'lw-fv-eintrag lw-hell lw-of-eintrag' + (ist ? ' ist-aktiv' : ''), data: { format: f.id }, style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } }, [
        el('span', { class: 'lw-fv-probe', text: f.name, style: { flex: '1 1 8em' } }),
        el('span', { class: 'lw-fv-groesse', text: Object.keys(f.werte).length + ' Werte · ' + n + ' Anw.' + basisText(doc, f) }),
        knopf('Anwenden', 'objektformat.anwenden', { id: f.id, art: art }, anw, f.name + ' anwenden'),
        knopf('Bearbeiten', 'objektformat.bearbeiten', { id: f.id, art: art }, null, f.name + ' bearbeiten')
      ]));
    });
    var gl = tOk && t.l.some(function (x) { return !!LW.formatId(x.z, art); }), ab = tOk && hatAbweichung(doc, t);
    k.appendChild(el('div', { class: 'lw-fv-aktionen' }, [
      knopf('Neues Format aus Auswahl', 'objektformat.neu', { art: art }, tOk ? null : t, 'Legt das Aussehen der Auswahl als Format an und wendet es an'),
      knopf('Format lösen', 'objektformat.loesen', { art: art }, !tOk ? t : (gl ? null : 'Hier ist kein Format angewendet.'), 'Das Aussehen bleibt, die Verbindung zum Format geht'),
      knopf('Abweichungen löschen', 'objektformat.abweichungenLoeschen', { art: art }, !tOk ? t : (ab ? null : 'Hier weicht nichts vom Format ab.'), 'Eigene Werte entfernen, die das Format setzt')
    ]));
    return k;
  }
  X.abschnitte = function (doc, gesperrt) {
    var f = document.createDocumentFragment();
    ['objekt', 'tabelle', 'zelle'].forEach(function (a) { f.appendChild(kachel(doc, a, gesperrt)); });
    return f;
  };

  /* ---------- Panel: welches Format hat das Gewählte? ----------
     panelTeil('objekt', rahmen) | panelTeil('tabelle', blockId) | panelTeil('zelle', { blockId, zeile, spalte }) -> DOM-Zeile oder null */
  X.panelTeil = function (art, ref) {
    var doc = LW.zustand.doc; if (!doc) return null;
    var z = null, st = null;
    if (art === 'objekt') { if (!objektBrauchbar(ref)) return null; z = ref; st = { art: 'objekt', ids: [ref.id] }; }
    else {
      var b = LW.block(art === 'tabelle' ? ref : ref.blockId); if (!b || b.block.typ !== 'tabelle') return null;
      if (art === 'tabelle') { z = b.block; st = { art: 'tabelle', blockId: b.block.id }; }
      else { z = b.block.zeilen[ref.zeile] && b.block.zeilen[ref.zeile][ref.spalte]; if (!z || z.weg) return null; st = { art: 'zelle', blockId: ref.blockId, zeile: ref.zeile, spalte: ref.spalte }; }
    }
    var id = LW.formatId(z, art), f = id ? LW.objektformat(doc, id) : null, ab = f ? LW.formatAbweichung(doc, z, art) : false;
    var sel = el('select', { class: 'lw-auswahl', 'aria-label': TITEL[art], data: { feld: 'of-panel-' + art } },
      [el('option', { value: '', text: 'Kein Format' })].concat(LW.objektformatListe(doc, art).map(function (g) { return el('option', { value: g.id, text: g.name }); })));
    sel.value = f ? f.id : '';
    var gesperrt = LW.gesperrt();
    if (gesperrt) sel.disabled = true;
    sel.addEventListener('change', function () {
      var t = { art: art, st: st, l: aufloesen(st, LW.zustand.doc) };
      if (!t.l.length) return;
      if (!sel.value) { if (LW.formatId(t.l[0].z, art)) LW.fuehreAus('objektformat.loesen', { art: art }); return; }
      anwendenAuf(t, sel.value);
    });
    var teile = [el('label', { class: 'lw-feld' }, [el('span', { text: TITEL[art] + (ab ? ' (mit Abweichung)' : '') }), sel])];
    if (ab && !gesperrt) teile.push(el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost', text: 'Abweichungen löschen', on: { click: function () { LW.fuehreAus('objektformat.abweichungenLoeschen', { art: art }); } } }));
    return el('div', { class: 'lw-of-panel', data: { art: art } }, teile);
  };
  X.kannAnwenden = kannAnwenden;
})();

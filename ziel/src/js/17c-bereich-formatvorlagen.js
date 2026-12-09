/* == 17c-bereich-formatvorlagen.js: Formatvorlagen-Bereich rechts (aus O-04, registriert in O-07 LW.bereiche).
   Zeigt aktuelle Formatvorlage, Verwalten-Knopf, Formatierung löschen, Filter (Empfohlen / Alle) und die Liste aller
   Formatvorlagen in ihrer eigenen Darstellung. Klick weist per vorlage.setzen zu (ohne Auswahlverlust).
   K-05d: Weicht der Absatz von seiner Formatvorlage ab, steht «+» hinter dem Namen («Standard+»), dazu «Abweichungen löschen» und «Neu definieren».
   U2c (SOLL-07): Unter der Absatzliste der Abschnitt «Zeichenvorlagen» (zeichenvorlage.setzen auf die Markierung).
   Führungslinien für Formatvorlagen warten noch. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el;
  var filterArt = 'empfohlen';   // 'empfohlen' | 'alle'

  function vorlageFarbe(doc, v) {
    if (!v || !v.farbe) return '#2C100E';
    return LW.farbe ? LW.farbe(doc, v.farbe, '#2C100E') : v.farbe;
  }

  /* Prüft, ob mehrere Absätze mit unterschiedlichen Formatvorlagen markiert sind. */
  function aktuelleLage() {
    var doc = LW.zustand.doc;
    if (!doc) return { status: 'kein-doc', id: null, vorlage: null };
    var a = E && E.auswahl ? E.auswahl() : null;
    if (!a || !a.blockIds || !a.blockIds.length) return { status: 'kein-text', id: null, vorlage: null };
    var ids = {}, absaetze = 0, abweichung = false;
    a.blockIds.forEach(function (bid) {
      var f = LW.block ? LW.block(bid) : null;
      if (f && f.block && f.block.typ === 'absatz') {
        absaetze += 1;
        if (LW.abweichung && LW.abweichung(f.block)) abweichung = true;
        ids[f.block.vorlage || 'standard'] = 1;
      }
    });
    if (!absaetze) return { status: 'kein-text', id: null, vorlage: null };
    var k = Object.keys(ids);
    if (k.length > 1) return { status: 'gemischt', id: null, vorlage: null, abweichung: abweichung };
    var id = k[0];
    return { status: 'eindeutig', id: id, vorlage: (doc.vorlagen && doc.vorlagen[id]) || null, abweichung: abweichung };
  }

  function benutzteVorlagen(doc) {
    var da = {};
    if (!doc || !Array.isArray(doc.seiten)) return da;
    doc.seiten.forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) { if (b && b.vorlage) da[b.vorlage] = 1; });
      });
    });
    return da;
  }

  function gefilterteListe(doc) {
    var alle = LW.vorlagenListe ? LW.vorlagenListe() : [];
    if (filterArt === 'alle' || !doc) return alle;
    var genutzt = benutzteVorlagen(doc);
    var praes = doc.art === 'praesentation';
    return alle.filter(function (v) {
      if (genutzt[v.id]) return true;
      if (!praes && (v.id === 'folientitel' || v.id === 'folientext')) return false;
      return true;
    });
  }

  /* Wunsch Mitarbeiter 1: abgeleitete Vorlagen (Feld basis, NX-02) tragen Grösse/Schrift oft nicht selbst: aufgelöste Werte zeigen */
  function werte(doc, v) { return (v && LW.vorlageWerte && LW.vorlageWerte(doc || LW.zustand.doc, v.id)) || v || {}; }
  function basisText(doc, v) { var b = v && v.basis, vs = (doc || LW.zustand.doc || {}).vorlagen || {}; return b && vs[b] ? ' · Basiert auf ' + (vs[b].name || b) : ''; }
  function zeigeVorschauStil(doc, v) {
    v = werte(doc, v);
    var px = Math.min(18, Math.max(12, Math.round((+v.groesse || 12) * 1.1)));
    return {
      fontFamily: v.schrift || 'Inter',
      fontWeight: v.fett ? '700' : '400',
      fontStyle: v.kursiv ? 'italic' : 'normal',
      color: vorlageFarbe(doc, v),
      fontSize: px + 'px'
    };
  }

  /* U2c (SOLL-07): Abschnitt «Zeichenvorlagen» (eingebaute «Betont», «Hervorgehoben» und eigene), dazu «Keine».
     Klick ruft zeichenvorlage.setzen auf die Markierung; ohne Markierung meldet LW.fuehreAus den Grund und ändert nichts. */
  function zeichenAbschnitt(doc, gesperrt) {
    var zl = LW.zeichenvorlagen ? LW.zeichenvorlagen(doc) : {}, ganz = { vorlagen: zl };
    var k = el('div', { class: 'lw-kachel lw-feldgruppe lw-fv-listen lw-fv-zeichen', data: { abschnitt: 'zeichenvorlagen' } }, [el('h3', { text: 'Zeichenvorlagen' })]);
    var liste = el('div', { class: 'lw-fv-vorlagenliste', role: 'group', 'aria-label': 'Zeichenvorlagen auf den markierten Text anwenden' });
    function eintrag(id, name, stil) {
      var b = el('button', {
        type: 'button', class: 'lw-fv-eintrag lw-hell', data: { 'zv-eintrag': id },
        'aria-disabled': gesperrt ? 'true' : null,
        title: id === 'keine' ? 'Zeichenvorlage vom markierten Text entfernen' : 'Markierten Text als «' + name + '» auszeichnen'
      }, [el('span', { class: 'lw-fv-probe', style: stil, text: name })]);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        LW.fuehreAus('zeichenvorlage.setzen', id);
        if (LW.panelSofort) LW.panelSofort();
      });
      return b;
    }
    Object.keys(zl).forEach(function (id) {
      var v = (LW.vorlageWerte && LW.vorlageWerte(ganz, id)) || zl[id] || {}, stil = { fontSize: '13px' };
      if (v.schrift) stil.fontFamily = LW.schriftCss ? LW.schriftCss(v.schrift) : v.schrift;
      if (typeof v.fett === 'boolean') stil.fontWeight = v.fett ? '700' : '400';
      if (typeof v.kursiv === 'boolean') stil.fontStyle = v.kursiv ? 'italic' : 'normal';
      if (v.farbe) stil.color = /^#[0-9a-fA-F]{3,8}$/.test(v.farbe) ? v.farbe : vorlageFarbe(doc, v);
      liste.appendChild(eintrag(id, zl[id].name || id, stil));
    });
    liste.appendChild(eintrag('keine', 'Keine', { fontSize: '13px', color: 'var(--text-2)' }));
    k.appendChild(liste);
    return k;
  }

  function zeichne(ziel) {
    var doc = LW.zustand.doc;
    if (!doc) {
      ziel.appendChild(el('p', { class: 'lw-kachel lw-text-leise', text: 'Öffne zuerst ein Dokument.' }));
      return;
    }
    var lage = aktuelleLage();
    var gesperrt = !!LW.gesperrt();

    /* 1. Aktuelle Formatvorlage */
    var aktKachel = el('div', { class: 'lw-kachel lw-feldgruppe lw-fv-aktuell' }, [
      el('h3', { text: 'Aktuelle Formatvorlage' })
    ]);
    if (lage.status === 'eindeutig' && lage.vorlage) {
      aktKachel.appendChild(el('div', { class: 'lw-fv-vorschau lw-hell' }, [
        el('span', { class: 'lw-fv-vorschau-name', style: zeigeVorschauStil(doc, lage.vorlage), text: lage.vorlage.name + (lage.abweichung ? '+' : '') }),
        el('span', { class: 'lw-fv-vorschau-meta', text: (werte(doc, lage.vorlage).schrift || 'Inter') + ' · ' + werte(doc, lage.vorlage).groesse + ' pt' + basisText(doc, lage.vorlage) })
      ]));
    } else if (lage.status === 'gemischt') {
      aktKachel.appendChild(el('p', { class: 'lw-text-leise', text: 'Mehrere Formatvorlagen sind gewählt.' }));
    } else {
      aktKachel.appendChild(el('p', { class: 'lw-text-leise', text: 'Setze die Schreibmarke in einen Absatz.' }));
    }
    var aktionZeile = el('div', { class: 'lw-fv-aktionen' });
    var knVerwalten = el('button', {
      type: 'button',
      class: 'lw-knopf lw-knopf--ghost lw-fv-knopf',
      text: 'Formatvorlagen verwalten …',
      on: { click: function () { LW.fuehreAus('vorlagen.verwalten'); } }
    });
    if (LW.befehlAktiv && LW.befehlAktiv('vorlagen.verwalten') !== true) {
      knVerwalten.setAttribute('aria-disabled', 'true');
    }
    var wegAktiv = LW.befehlAktiv ? LW.befehlAktiv('text.format-weg') : true;
    var knWeg = el('button', {
      type: 'button',
      class: 'lw-knopf lw-knopf--ghost lw-fv-knopf',
      text: 'Formatierung löschen',
      on: {
        mousedown: function (e) { e.preventDefault(); },
        click: function () { LW.fuehreAus('text.format-weg'); }
      }
    });
    if (wegAktiv !== true) {
      knWeg.setAttribute('aria-disabled', 'true');
      knWeg.title = typeof wegAktiv === 'string' ? wegAktiv : 'Setze zuerst die Schreibmarke in einen Text.';
    }
    aktionZeile.appendChild(knVerwalten);
    aktionZeile.appendChild(knWeg);
    if (lage.abweichung && !gesperrt) {   /* K-05d: nur, wenn es etwas zu löschen oder zu übernehmen gibt */
      [['Abweichungen löschen', 'vorlage.abweichungen-loeschen'], ['Neu definieren', 'vorlage.neu-definieren']].forEach(function (x) {
        aktionZeile.appendChild(el('button', {
          type: 'button', class: 'lw-knopf lw-knopf--ghost lw-fv-knopf', text: x[0],
          on: { mousedown: function (e) { e.preventDefault(); }, click: function () { LW.fuehreAus(x[1]); if (LW.panelSofort) LW.panelSofort(); if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten(); } }
        }));
      });
    }
    aktKachel.appendChild(aktionZeile);
    ziel.appendChild(aktKachel);

    /* 2. Filter Empfohlen / Alle */
    var filterWahl = el('select', { class: 'lw-auswahl lw-fv-filter', 'aria-label': 'Angezeigte Formatvorlagen' }, [
      el('option', { value: 'empfohlen', text: 'Liste: Empfohlen' }),
      el('option', { value: 'alle', text: 'Liste: Alle' })
    ]);
    filterWahl.value = filterArt;
    filterWahl.addEventListener('change', function () {
      filterArt = filterWahl.value;
      if (LW.panelNeu) LW.panelNeu();
      if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten();
    });
    ziel.appendChild(el('div', { class: 'lw-fv-filter-zeile' }, [filterWahl]));

    /* 3. Liste aller Formatvorlagen in ihrer eigenen Darstellung */
    var vorlagen = gefilterteListe(doc);
    var listeEl = el('div', { class: 'lw-fv-vorlagenliste', role: 'listbox', 'aria-label': 'Formatvorlagen anwenden' });   /* U2c (UX-07): eigener Klassenname; .lw-fv-liste (72-suchen.css, max-height 240px) gehört zum Dialog «Sichern und Fassungen» */
    var kannSetzen = !gesperrt && lage.status !== 'kein-text';
    vorlagen.forEach(function (v) {
      var gew = lage.status === 'eindeutig' && lage.id === v.id;
      var k = el('button', {
        type: 'button',
        role: 'option',
        class: 'lw-fv-eintrag lw-hell' + (gew ? ' ist-aktiv' : ''),
        'aria-selected': gew ? 'true' : 'false',
        'aria-disabled': kannSetzen ? null : 'true',
        title: kannSetzen ? v.name + ' (' + (werte(doc, v).schrift || 'Inter') + ', ' + werte(doc, v).groesse + ' pt' + basisText(doc, v) + ') zuweisen' : 'Setze zuerst die Schreibmarke in einen Absatz.',
        data: { vorlage: v.id }
      }, [
        el('span', { class: 'lw-fv-probe', style: zeigeVorschauStil(doc, v), text: v.name }),
        el('span', { class: 'lw-fv-groesse', text: werte(doc, v).groesse + ' pt' })
      ]);
      k.addEventListener('mousedown', function (e) { e.preventDefault(); });
      k.addEventListener('click', function () {
        if (!kannSetzen) {
          ui.toast(gesperrt ? (typeof LW.gesperrt() === 'string' ? LW.gesperrt() : 'Das geht gerade nicht.') : 'Setze zuerst die Schreibmarke in einen Absatz.', 'hinweis');
          return;
        }
        LW.fuehreAus('vorlage.setzen', v.id);
        if (LW.panelSofort) LW.panelSofort();
        if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten();
      });
      listeEl.appendChild(k);
    });
    listeEl.addEventListener('keydown', function (e) {
      var alle = Array.prototype.slice.call(listeEl.querySelectorAll('.lw-fv-eintrag'));
      var i = alle.indexOf(document.activeElement);
      if (i < 0) return;
      var zielIdx = e.key === 'ArrowDown' ? Math.min(alle.length - 1, i + 1)
        : e.key === 'ArrowUp' ? Math.max(0, i - 1)
        : e.key === 'Home' ? 0
        : e.key === 'End' ? alle.length - 1 : -1;
      if (zielIdx < 0) return;
      e.preventDefault();
      alle[zielIdx].focus();
    });
    ziel.appendChild(listeEl);
    ziel.appendChild(zeichenAbschnitt(doc, gesperrt));   /* U2c (SOLL-07): Zeichenvorlagen unter der Absatzliste */
    if (LW.nummerierungAbschnitt) ziel.appendChild(LW.nummerierungAbschnitt(doc, !!gesperrt));   /* Runde 7, M2-B (NF-01): Abschnitt «Listen» (12c-nummerierung.js) */
    if (LW.objektformate && LW.objektformate.abschnitte) { try { ziel.appendChild(LW.objektformate.abschnitte(doc, !!gesperrt)); } catch (err) { console.error('LW Objektformate', err); } }   /* Runde 7, M2-B (NF-03): «Objektformate», «Tabellenformate», «Zellenformate» (13i-objektformate.js) */
  }

  /* Bereich in O-07 registrieren */
  if (LW.bereiche && LW.bereiche.registriere) {
    LW.bereiche.registriere({
      id: 'formatvorlagen',
      name: 'Formatvorlagen',
      symbol: 'vorlagen',
      prio: 25,
      sig: true,
      zeichne: zeichne
    });
  }

  /* Befehl zum Öffnen des Formatvorlagen-Bereichs (für Menüband O-04 und Befehlsfeld) */
  LW.befehl('formatvorlagen.bereich', {
    titel: 'Bereich Formatvorlagen',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    gedrueckt: function () {
      var b = LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts;
      var offen = !b || b.istOffen();
      var akt = LW.bereiche && (LW.bereiche.aktuell() === 'formatvorlagen' || LW.bereiche.gestapelt() === 'formatvorlagen');
      return !!(offen && akt);
    },
    ausfuehren: function () {
      if (LW.bereiche) LW.bereiche.zeige('formatvorlagen');
      else if (LW.zeigePanel) LW.zeigePanel('formatvorlagen');
      return true;
    }
  });
})();

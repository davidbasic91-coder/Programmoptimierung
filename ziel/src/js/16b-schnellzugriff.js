/* == 16b-schnellzugriff.js: Schnellzugriffsleiste in der Kopfleiste links (O-03, E14). ==
   Eingefuegt per JS in .lw-kopf-links direkt vor #lw-pfad — 16-rahmen.js und 20-geruest.html bleiben unberuehrt!
   - Standardbefehle: Speichern (dokument.speichern), Rueckgaengig (mit Verlauf-Menuepfeil ▾), Wiederholen, Drucken.
   - Die zwei Verlaufsknoepfe aus #lw-band-verlauf ([data-verlauf="rueck"/"vor"]) werden per appendChild verschoben,
     sodass 14-band.js sie weiterhin findet und aktuell haelt.
   - Knopf «▾» oeffnet das Anpassen-Menue (Befehle ein-/ausblenden, gemerkt in LW.ablage unter 'schnell').
   Schnittstelle: LW.schnellzugriff = { liste(), setze(ids), neuZeichnen() }. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;

  var STANDARD = ['dokument.speichern', 'bearbeiten.rueckgaengig', 'bearbeiten.wiederholen', 'app.drucken'];
  var ZUSATZ_WAHL = [
    { id: 'dokument.speichern', titel: 'Speichern', sym: 'sichern' },
    { id: 'bearbeiten.rueckgaengig', titel: 'Rückgängig', sym: 'rueckgaengig' },
    { id: 'bearbeiten.wiederholen', titel: 'Wiederholen', sym: 'wiederholen' },
    { id: 'app.drucken', titel: 'Drucken', sym: 'drucker' },
    { id: 'export.pdf', titel: 'Als PDF speichern', sym: 'pdf' },
    { id: 'fassungen.zeigen', titel: 'Sichern und Fassungen', sym: 'verlauf' },
    { id: 'projekt.speichern', titel: 'Projektdatei speichern', sym: 'download' },
    { id: 'seite.neu', titel: 'Neue Seite / Folie', sym: 'plus' },
    { id: 'suchen.oeffnen', titel: 'Suchen und Ersetzen', sym: 'suche' }
  ];

  var SYM_KARTE = {};
  ZUSATZ_WAHL.forEach(function (z) { SYM_KARTE[z.id] = z.sym; });

  var liste = null;
  var kapsel = null;
  var rueckBtn = null;
  var vorBtn = null;
  var knoepfe = []; // [{ id, btn }]

  /* Neuer Befehl dokument.speichern (Kuerzel ⌘S liegt schon in 16-rahmen.js, darum ohne Kuerzel) */
  if (!LW.befehle['dokument.speichern']) {
    LW.befehl('dokument.speichern', {
      titel: 'Speichern',
      aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
      ausfuehren: function () {
        if (!LW.jetztSpeichern) return false;
        LW.jetztSpeichern(true).then(function (ok) {
          if (ok) ui.toast('Gespeichert.', 'ok');
        });
        return true;
      }
    });
  }

  function ladeListe() {
    var g = LW.ablage.gemerkt('schnell', null);
    if (Array.isArray(g) && g.length) return g.slice();
    return STANDARD.slice();
  }

  function speichereListe(ids) {
    liste = ids.slice();
    LW.ablage.merke('schnell', liste);
  }

  function grundFuer(id) {
    if (id === 'app.drucken') {
      if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
      if (!LW.befehle['app.drucken'] || LW.befehlAktiv('app.drucken') !== true) {
        return 'Direktes Drucken geht im Browser nicht. Speichere das PDF und drucke es von dort.';
      }
      return null;
    }
    var def = LW.befehle[id];
    if (!def) return 'Dieser Befehl ist gerade nicht geladen.';
    var a = LW.befehlAktiv(id);
    if (a === true) return null;
    return typeof a === 'string' && a ? a : 'Das geht gerade nicht.';
  }

  function titelVon(id) {
    for (var i = 0; i < ZUSATZ_WAHL.length; i++) if (ZUSATZ_WAHL[i].id === id) return ZUSATZ_WAHL[i].titel;
    return (LW.befehle[id] && LW.befehle[id].titel) || id;
  }

  function rueckMenu(anker) {
    var st = LW.verlaufStand ? LW.verlaufStand() : { rueck: 0, vor: 0, letzter: '' };
    var eintraege = [];
    if (st.rueck) {
      eintraege.push({
        text: 'Rückgängig' + (st.letzter ? ': ' + st.letzter : ''),
        kuerzel: '⌘Z',
        aktion: function () { LW.rueckgaengig(); }
      });
      eintraege.push({ text: st.rueck + (st.rueck === 1 ? ' Schritt verfügbar' : ' Schritte verfügbar'), gesperrt: 'Verlauf im aktuellen Dokument' });
    } else {
      eintraege.push({ text: 'Nichts rückgängig zu machen', gesperrt: 'Keine offenen Schritte' });
    }
    eintraege.push('trenner', {
      text: 'Sichern und Fassungen …',
      gesperrt: LW.zustand.doc ? null : 'Öffne zuerst ein Dokument.',
      aktion: function () { LW.fuehreAus('fassungen.zeigen'); }
    });
    var r = anker.getBoundingClientRect();
    ui.menu(r.left, r.bottom + 6, eintraege);
  }

  function anpassenMenu(anker) {
    var r = anker.getBoundingClientRect();
    var eintraege = ZUSATZ_WAHL.map(function (z) {
      var drin = liste.indexOf(z.id) >= 0;
      return {
        text: z.titel,
        gewaehlt: drin,
        aktion: function () {
          var neu = liste.slice();
          var idx = neu.indexOf(z.id);
          if (idx >= 0) {
            if (neu.length <= 1) { ui.toast('Mindestens ein Befehl bleibt in der Schnellzugriffsleiste.', 'hinweis'); return; }
            neu.splice(idx, 1);
          } else {
            neu.push(z.id);
          }
          speichereListe(neu);
          zeichne();
        }
      };
    });
    eintraege.push('trenner',
      { text: 'Auf Standard zurücksetzen', aktion: function () { speichereListe(STANDARD); zeichne(); } }
    );
    if (LW.bandHilfen && LW.bandHilfen.wahlMenu) {
      LW.bandHilfen.wahlMenu(anker, eintraege, 'Schnellzugriffsleiste anpassen');
    } else {
      ui.menu(r.left, r.bottom + 6, eintraege);
    }
  }

  function baueNormalKnopf(id) {
    var titel = titelVon(id), sym = SYM_KARTE[id] || 'marke';
    var b = el('button', {
      type: 'button',
      class: 'lw-sz-knopf lw-w',
      'aria-label': titel,
      'data-tipp': titel,
      'data-sz': id
    }, [ui.sym(sym)]);
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      var g = grundFuer(id);
      if (g) { ui.toast(g, 'hinweis'); return; }
      LW.fuehreAus(id);
      aktualisiere();
    });
    knoepfe.push({ id: id, btn: b });
    return b;
  }

  function zeichne() {
    if (!kapsel) return;
    kapsel.textContent = '';
    knoepfe = [];

    /* Falls die Verlaufsknoepfe noch nicht gesichert wurden, aus #lw-band-verlauf uebernehmen */
    if (!rueckBtn) rueckBtn = document.querySelector('[data-verlauf="rueck"]');
    if (!vorBtn) vorBtn = document.querySelector('[data-verlauf="vor"]');

    liste.forEach(function (id) {
      if (id === 'bearbeiten.rueckgaengig' && rueckBtn) {
        rueckBtn.classList.add('lw-sz-knopf');
        var pfeil = el('button', {
          type: 'button', class: 'lw-sz-pfeil lw-w',
          'aria-label': 'Rückgängig-Verlauf öffnen', 'aria-haspopup': 'menu',
          'data-tipp': 'Letzte Aktion anzeigen'
        }, [el('span', { 'aria-hidden': 'true', text: '▾' })]);
        pfeil.addEventListener('mousedown', function (e) { e.preventDefault(); });
        pfeil.addEventListener('click', function () { rueckMenu(pfeil); });
        kapsel.appendChild(el('span', { class: 'lw-sz-rueck-kombi', 'data-sz': id }, [rueckBtn, pfeil]));
        return;
      }
      if (id === 'bearbeiten.wiederholen' && vorBtn) {
        vorBtn.classList.add('lw-sz-knopf');
        vorBtn.setAttribute('data-sz', id);
        kapsel.appendChild(vorBtn);
        return;
      }
      kapsel.appendChild(baueNormalKnopf(id));
    });

    /* Anpassen-Knopf ▾ ganz rechts in der Schnellzugriffsleiste */
    var anz = el('button', {
      type: 'button', class: 'lw-sz-knopf lw-sz-anpassen lw-w',
      'aria-label': 'Schnellzugriffsleiste anpassen', 'aria-haspopup': 'menu',
      'data-tipp': 'Schnellzugriffsleiste anpassen'
    }, [el('span', { 'aria-hidden': 'true', text: '▾' })]);
    anz.addEventListener('mousedown', function (e) { e.preventDefault(); });
    anz.addEventListener('click', function () { anpassenMenu(anz); });
    kapsel.appendChild(anz);

    aktualisiere();
  }

  function aktualisiere() {
    if (!kapsel) return;
    kapsel.hidden = LW.zustand.ansicht === 'bibliothek';
    knoepfe.forEach(function (x) {
      var g = grundFuer(x.id);
      if (g) x.btn.setAttribute('aria-disabled', 'true');
      else x.btn.removeAttribute('aria-disabled');
      var t = titelVon(x.id);
      x.btn.setAttribute('data-tipp', g ? t + ' · ' + g : t);
    });
    if (rueckBtn) {
      var v = LW.verlaufStand ? LW.verlaufStand() : { rueck: 0, vor: 0, letzter: '' };
      if (v.rueck) rueckBtn.removeAttribute('aria-disabled');
      else rueckBtn.setAttribute('aria-disabled', 'true');
    }
    if (vorBtn) {
      var v2 = LW.verlaufStand ? LW.verlaufStand() : { rueck: 0, vor: 0 };
      if (v2.vor) vorBtn.removeAttribute('aria-disabled');
      else vorBtn.setAttribute('aria-disabled', 'true');
    }
  }

  LW.schnellzugriff = {
    liste: function () { return (liste || ladeListe()).slice(); },
    setze: function (ids) {
      if (!Array.isArray(ids) || !ids.length) return;
      speichereListe(ids);
      zeichne();
    },
    neuZeichnen: zeichne
  };

  LW.an('start', function () {
    var links = document.querySelector('.lw-kopf-links');
    var pfad = document.getElementById('lw-pfad');
    if (!links || !pfad) return;
    liste = ladeListe();
    kapsel = el('div', { id: 'lw-schnell', class: 'lw-sz', role: 'toolbar', 'aria-label': 'Schnellzugriff' });
    links.insertBefore(kapsel, pfad);
    zeichne();
  });

  ['doc-geladen', 'doc-geaendert', 'ansicht', 'modus', 'auswahl', 'befehl-neu'].forEach(function (ev) {
    LW.an(ev, aktualisiere);
  });
})();

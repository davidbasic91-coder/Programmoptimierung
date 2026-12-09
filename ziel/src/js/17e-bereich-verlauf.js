/* == 17e-bereich-verlauf.js: NK-03 Bereich «Verlauf» (registriert in O-07 LW.bereiche, wie 17d).
   Liste der Schritte wie der Verlauf in Photoshop/Affinity: oben «Ursprung», darunter jeder Schritt (ältester zuerst).
   Der aktuelle Stand ist hervorgehoben, rückgängig gemachte Schritte («vor») sind blass. Klick springt (LW.verlaufSpringe).
   Tastatur: Einträge sind Knöpfe, Pfeil hoch/runter, Pos1/Ende wechseln, Enter/Leertaste springt. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var fokusNr = null;   // Nummer des Eintrags, der nach dem Neuzeichnen den Fokus bekommen soll

  function zeitText(ms) {
    if (!ms) return '';
    try { return LW.uhr(new Date(ms).toISOString()); } catch (e) { return ''; }
  }

  function zeichne(ziel) {
    var doc = LW.zustand.doc;
    if (!doc) {
      ziel.appendChild(el('p', { class: 'lw-kachel lw-text-leise', text: 'Öffne zuerst ein Dokument.' }));
      return;
    }
    var v = LW.verlaufListe();
    var eintraege = [{ nr: 0, titel: 'Ursprung', zeit: null, art: 'rueck' }].concat(v.schritte);
    var knoepfe = [];
    var liste = el('ul', { class: 'lw-verlauf-liste', 'aria-label': 'Verlauf der Änderungen' });
    eintraege.forEach(function (e) {
      var aktuell = e.nr === v.stand;
      var blass = e.art === 'vor';
      var zeit = zeitText(e.zeit);
      var knopf = el('button', {
        type: 'button',
        class: 'lw-verlauf-wahl',
        'aria-current': aktuell ? 'step' : null,
        'aria-label': e.titel + (aktuell ? ', aktueller Stand' : blass ? ', rückgängig gemacht' : '') + (zeit ? ', ' + zeit : ''),
        data: { nr: String(e.nr) },
        on: {
          click: function () {
            fokusNr = e.nr;
            LW.verlaufSpringe(e.nr);
            if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten();
          },
          keydown: function (ev) {
            var i = knoepfe.indexOf(knopf), j = i;
            if (ev.key === 'ArrowDown') j = Math.min(knoepfe.length - 1, i + 1);
            else if (ev.key === 'ArrowUp') j = Math.max(0, i - 1);
            else if (ev.key === 'Home') j = 0;
            else if (ev.key === 'End') j = knoepfe.length - 1;
            else return;
            ev.preventDefault();
            knoepfe[j].focus();
          }
        }
      }, [
        el('span', { class: 'lw-verlauf-name', text: e.titel }),
        el('span', { class: 'lw-verlauf-zeit', text: zeit })
      ]);
      knoepfe.push(knopf);
      liste.appendChild(el('li', { class: 'lw-verlauf-zeile' + (aktuell ? ' ist-aktiv' : '') + (blass ? ' ist-vor' : '') }, [knopf]));
    });
    ziel.appendChild(el('div', { class: 'lw-verlauf-kopf' }, [
      el('span', { class: 'lw-text-leise', text: v.schritte.length ? (v.stand + ' von ' + v.schritte.length + ' Schritten') : 'Noch keine Änderungen.' })
    ]));
    ziel.appendChild(liste);
    if (fokusNr != null) {
      var f = knoepfe[fokusNr];
      fokusNr = null;
      if (f) setTimeout(function () { try { f.focus(); } catch (e) { /* egal */ } }, 0);
    }
  }

  /* Bereich neu zeichnen, wenn sich der Verlauf ändert (nur wenn er sichtbar ist; das Panel prüft das selbst) */
  LW.an('verlauf', function () {
    if (LW.panelNeu) LW.panelNeu();
    if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten();
  });

  if (LW.bereiche && LW.bereiche.registriere) {
    LW.bereiche.registriere({
      id: 'verlauf',
      name: 'Verlauf',
      symbol: 'verlauf',
      prio: 35,
      sig: true,
      zeichne: zeichne
    });
  }

  /* Befehl «Verlauf» (Befehlsfeld; Band-Eintrag macht die Leitung) */
  LW.befehl('verlauf.zeigen', {
    titel: 'Verlauf',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    gedrueckt: function () {
      var b = LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts;
      var offen = !b || b.istOffen();
      var akt = LW.bereiche && (LW.bereiche.aktuell() === 'verlauf' || LW.bereiche.gestapelt() === 'verlauf');
      return !!(offen && akt);
    },
    ausfuehren: function () {
      if (LW.bereiche) LW.bereiche.zeige('verlauf');
      else if (LW.zeigePanel) LW.zeigePanel('verlauf');
      return true;
    }
  });
})();

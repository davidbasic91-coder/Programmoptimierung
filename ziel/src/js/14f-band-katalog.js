/* == 14f-band-katalog.js: Vorschau-Kataloge im Office-Menueband (O-04). ==
   Registriert die Sonderart 'katalog' bei LW.bandO.teilTyp:
   1. { katalog: 'formatvorlagen' } im Reiter «Start»:
      - Zeigt echte Vorschaukacheln (Welt «Papier» .lw-hell) mit «AaBbCc» in Schriftart, Groesse (11..20 px),
        Fett, Kursiv, Farbe der jeweiligen Formatvorlage und Namen darunter.
      - Gewaehlte Formatvorlage mit Sandrahmen; bei gemischter Auswahl mehrerer Absaetze keine gewaehlt.
      - Ohne Textauswahl grau mit Grund im Tipp.
      - Pfeiltasten links/rechts wandern durch die Kacheln, Enter wendet an.
      - Aufklappknopf ⌄ oeffnet eine Galerie mit allen Formatvorlagen im Raster plus «Formatvorlagen verwalten …».
      (Hinweis: Der Formatvorlagen-Bereich rechts gehoert zu Projekt 2.)
   2. { katalog: 'designs' } im Reiter «Entwurf»:
      - Zeigt Design-Vorschaukacheln (Farbschema-Miniatur aus LW.vorrat.designs) mit Aufklappgalerie ⌄. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  if (!LW.bandO || !LW.bandO.teilTyp) return;

  var offeneGalerie = null;
  function schliesseGalerie() {
    if (!offeneGalerie) return;
    if (offeneGalerie.el && offeneGalerie.el.parentNode) offeneGalerie.el.remove();
    if (offeneGalerie.knopf) offeneGalerie.knopf.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', offeneGalerie.ausserhalb, true);
    document.removeEventListener('keydown', offeneGalerie.esc, true);
    offeneGalerie = null;
  }

  function oeffneGalerie(anker, titel, kacheln, fussKnopf) {
    if (offeneGalerie && offeneGalerie.knopf === anker) { schliesseGalerie(); return; }
    schliesseGalerie();
    var r = anker.getBoundingClientRect();
    var raster = el('div', { class: 'lw-katalog-galerie-raster', role: 'listbox', 'aria-label': titel }, kacheln);
    var kopf = el('div', { class: 'lw-katalog-galerie-kopf', text: titel });
    var kinder = [kopf, raster];
    if (fussKnopf) kinder.push(el('div', { class: 'lw-katalog-galerie-fuss' }, [fussKnopf]));
    var pop = el('div', { class: 'lw-katalog-galerie lw-glas lw-glas--vorn', role: 'dialog', 'aria-label': titel }, kinder);
    var maxW = Math.min(520, window.innerWidth - 16);
    pop.style.width = maxW + 'px';
    pop.style.left = Math.max(8, Math.min(window.innerWidth - maxW - 8, r.right - maxW)) + 'px';
    pop.style.top = (r.bottom + 6) + 'px';
    (document.getElementById('lw-menues') || document.body).appendChild(pop);
    anker.setAttribute('aria-expanded', 'true');
    var ausserhalb = function (e) { if (!pop.contains(e.target) && !anker.contains(e.target)) schliesseGalerie(); };
    var esc = function (e) { if (e.key === 'Escape') { e.preventDefault(); schliesseGalerie(); anker.focus(); } };
    document.addEventListener('mousedown', ausserhalb, true);
    document.addEventListener('keydown', esc, true);
    offeneGalerie = { el: pop, knopf: anker, ausserhalb: ausserhalb, esc: esc };
  }

  /* Gemischte Formatvorlage pruefen: mehrere Absaetze mit verschiedenen Vorlagen -> null */
  function aktuelleVorlageEindeutig() {
    var a = LW.editor && LW.editor.auswahl ? LW.editor.auswahl() : null;
    if (!a || !a.blockIds || !a.blockIds.length) return LW.aktuelleVorlage ? LW.aktuelleVorlage() : null;
    var erste = null;
    for (var i = 0; i < a.blockIds.length; i++) {
      var f = LW.block(a.blockIds[i]);
      if (!f || f.block.typ !== 'absatz') continue;
      if (erste === null) erste = f.block.vorlage;
      else if (f.block.vorlage !== erste) return null;
    }
    return erste;
  }

  function baueVorlageKachel(v, gewaehlt, beiWahl) {
    var gr = Math.min(20, Math.max(11, parseFloat(v.groesse) || 12));
    var stil = {
      fontFamily: LW.schriftCss ? LW.schriftCss(v.schrift || 'Inter') : (v.schrift || 'Inter'),
      fontWeight: v.fett ? '700' : '400',
      fontStyle: v.kursiv ? 'italic' : 'normal',
      color: /^#[0-9a-fA-F]{3,8}$/.test(v.farbe || '') ? v.farbe : '#2C100E',
      fontSize: gr + 'px',
      textDecoration: v.unterstrichen ? 'underline' : 'none',
      textTransform: v.versal === 'gross' ? 'uppercase' : 'none'
    };
    var k = el('button', {
      type: 'button', role: 'option',
      class: 'lw-katalog-kachel lw-hell',
      'aria-selected': gewaehlt ? 'true' : 'false',
      'data-vorlage': v.id,
      'data-tipp': v.name + ' (' + (v.schrift || 'Inter') + ', ' + String(v.groesse || 11).replace('.', ',') + ' Pt.)'
    }, [
      el('span', { class: 'lw-katalog-vorschau', style: stil, text: 'AaBbCc' }),
      el('span', { class: 'lw-katalog-name', text: v.name })
    ]);
    k.addEventListener('mousedown', function (e) { e.preventDefault(); });
    k.addEventListener('click', function () {
      beiWahl(v.id);
    });
    return k;
  }

  function baueFormatvorlagenKatalog(t) {
    var liste = el('div', { class: 'lw-katalog-liste', role: 'listbox', 'aria-label': 'Formatvorlagen' });
    var auf = el('button', {
      type: 'button', class: 'lw-katalog-auf lw-w',
      'aria-label': 'Alle Formatvorlagen anzeigen', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
      'data-tipp': 'Alle Formatvorlagen anzeigen'
    }, [el('span', { 'aria-hidden': 'true', text: '⌄' })]);
    if (t.taste) auf.setAttribute('data-taste', t.taste);

    var rahmen = el('div', { class: 'lw-katalog lw-katalog--vorlagen', 'data-katalog': 'formatvorlagen' }, [liste, auf]);

    function anwenden(id) {
      schliesseGalerie();
      var H = LW.bandHilfen || {};
      if (H.mitFokus) H.mitFokus(function () { return LW.fuehreAus('vorlage.setzen', id); });
      else LW.fuehreAus('vorlage.setzen', id);
    }

    function zeichne() {
      var vorlagen = LW.vorlagenListe ? LW.vorlagenListe() : [];
      var akt = aktuelleVorlageEindeutig();
      var grund = LW.befehlAktiv ? LW.befehlAktiv('vorlage.setzen') : true;
      var gesperrt = grund !== true;

      rahmen.classList.toggle('lw-katalog--aus', gesperrt);
      if (gesperrt) rahmen.setAttribute('data-tipp', typeof grund === 'string' ? grund : 'Setze zuerst die Schreibmarke in einen Text.');
      else rahmen.removeAttribute('data-tipp');

      var sig = vorlagen.map(function (v) { return v.id + ':' + v.name + ':' + v.schrift + ':' + v.groesse + ':' + v.farbe + ':' + (v.fett ? 1 : 0) + ':' + (v.kursiv ? 1 : 0); }).join('|');
      if (liste.getAttribute('data-sig') !== sig) {
        liste.textContent = '';
        liste.setAttribute('data-sig', sig);
        vorlagen.forEach(function (v) {
          var k = baueVorlageKachel(v, !gesperrt && v.id === akt, anwenden);
          if (gesperrt) k.setAttribute('aria-disabled', 'true');
          liste.appendChild(k);
        });
        if (LW.bandO.ueberlauf && LW.bandO.ueberlauf.pruefe) requestAnimationFrame(function () { LW.bandO.ueberlauf.pruefe(); });
      } else {
        Array.prototype.forEach.call(liste.querySelectorAll('.lw-katalog-kachel'), function (k) {
          k.setAttribute('aria-selected', !gesperrt && k.getAttribute('data-vorlage') === akt ? 'true' : 'false');
          if (gesperrt) k.setAttribute('aria-disabled', 'true'); else k.removeAttribute('aria-disabled');
        });
      }
    }

    /* Tastaturnavigation mit Pfeiltasten innerhalb des Katalogs */
    liste.addEventListener('keydown', function (e) {
      var kacheln = Array.prototype.slice.call(liste.querySelectorAll('.lw-katalog-kachel:not([hidden])'));
      var idx = kacheln.indexOf(document.activeElement);
      if (idx < 0 || !kacheln.length) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault(); kacheln[(idx + 1) % kacheln.length].focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault(); kacheln[(idx - 1 + kacheln.length) % kacheln.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault(); kacheln[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault(); kacheln[kacheln.length - 1].focus();
      }
    });

    auf.addEventListener('mousedown', function (e) { e.preventDefault(); });
    auf.addEventListener('click', function () {
      var vorlagen = LW.vorlagenListe ? LW.vorlagenListe() : [];
      var akt = aktuelleVorlageEindeutig();
      var kacheln = vorlagen.map(function (v) { return baueVorlageKachel(v, v.id === akt, anwenden); });
      var verw = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-knopf--klein', text: 'Formatvorlagen verwalten …' });
      verw.addEventListener('click', function () { schliesseGalerie(); LW.fuehreAus('vorlagen.verwalten'); });
      oeffneGalerie(auf, 'Formatvorlagen', kacheln, verw);
    });

    LW.bandO.aktualisiererHinzu(zeichne);
    zeichne();
    return rahmen;
  }

  /* ---------- Design-Katalog fuer Reiter «Entwurf» ---------- */
  function baueDesignKachel(d, gewaehlt, beiWahl) {
    var f = d.farben || {};
    var k = el('button', {
      type: 'button', role: 'option',
      class: 'lw-katalog-kachel lw-katalog-kachel--design lw-hell',
      'aria-selected': gewaehlt ? 'true' : 'false',
      'data-design': d.name,
      'data-tipp': 'Design «' + d.name + '» anwenden'
    }, [
      el('span', { class: 'lw-katalog-design-blatt', style: { backgroundColor: f.hintergrund || '#FFFFFF', borderColor: f.linie || '#8C6542' } }, [
        el('span', { class: 'lw-katalog-design-titel', style: { color: f.ueberschrift || '#2C100E' }, text: 'Titel' }),
        el('span', { class: 'lw-katalog-design-balken', style: { backgroundColor: f.akzent || '#8F3E2E' } }),
        el('span', { class: 'lw-katalog-design-text', style: { color: f.text || '#2C100E' }, text: 'AaBb' })
      ]),
      el('span', { class: 'lw-katalog-name', text: d.name })
    ]);
    k.addEventListener('mousedown', function (e) { e.preventDefault(); });
    k.addEventListener('click', function () { beiWahl(d.name); });
    return k;
  }

  function baueDesignKatalog(t) {
    var liste = el('div', { class: 'lw-katalog-liste', role: 'listbox', 'aria-label': 'Dokumentdesigns' });
    var auf = el('button', {
      type: 'button', class: 'lw-katalog-auf lw-w',
      'aria-label': 'Alle Designs anzeigen', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
      'data-tipp': 'Alle Designs anzeigen'
    }, [el('span', { 'aria-hidden': 'true', text: '⌄' })]);
    if (t.taste) auf.setAttribute('data-taste', t.taste);

    var rahmen = el('div', { class: 'lw-katalog lw-katalog--designs', 'data-katalog': 'designs' }, [liste, auf]);

    function anwenden(name) {
      schliesseGalerie();
      LW.fuehreAus('design.anwenden', name);
    }

    function zeichne() {
      var designs = (LW.vorrat && LW.vorrat.designs) ? LW.vorrat.designs : [];
      var akt = LW.zustand.doc ? (LW.zustand.doc.design || '') : '';
      var grund = LW.befehlAktiv ? LW.befehlAktiv('design.anwenden') : true;
      var gesperrt = grund !== true;
      rahmen.classList.toggle('lw-katalog--aus', gesperrt);
      var sig = designs.map(function (d) { return d.name; }).join('|');
      if (liste.getAttribute('data-sig') !== sig) {
        liste.textContent = '';
        liste.setAttribute('data-sig', sig);
        designs.forEach(function (d) {
          var k = baueDesignKachel(d, !gesperrt && d.name === akt, anwenden);
          if (gesperrt) k.setAttribute('aria-disabled', 'true');
          liste.appendChild(k);
        });
        if (LW.bandO.ueberlauf && LW.bandO.ueberlauf.pruefe) requestAnimationFrame(function () { LW.bandO.ueberlauf.pruefe(); });
      } else {
        Array.prototype.forEach.call(liste.querySelectorAll('.lw-katalog-kachel'), function (k) {
          k.setAttribute('aria-selected', !gesperrt && k.getAttribute('data-design') === akt ? 'true' : 'false');
          if (gesperrt) k.setAttribute('aria-disabled', 'true'); else k.removeAttribute('aria-disabled');
        });
      }
    }

    auf.addEventListener('mousedown', function (e) { e.preventDefault(); });
    auf.addEventListener('click', function () {
      var designs = (LW.vorrat && LW.vorrat.designs) ? LW.vorrat.designs : [];
      var akt = LW.zustand.doc ? (LW.zustand.doc.design || '') : '';
      var kacheln = designs.map(function (d) { return baueDesignKachel(d, d.name === akt, anwenden); });
      var mehr = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-knopf--klein', text: 'Alle Designs & eigene Farben …' });
      mehr.addEventListener('click', function () { schliesseGalerie(); LW.fuehreAus('design.zeigen'); });
      oeffneGalerie(auf, 'Designs', kacheln, mehr);
    });

    LW.bandO.aktualisiererHinzu(zeichne);
    zeichne();
    return rahmen;
  }

  LW.bandO.teilTyp('katalog', function (t) {
    if (t.katalog === 'designs') return baueDesignKatalog(t);
    return baueFormatvorlagenKatalog(t);
  });
})();

/* == 14g-band-ueberlauf.js: Band-Ueberlauf mit Prioritaet bei schmalem Fenster (O-11). ==
   Eigener Algorithmus nach dem Prinzip der abgestuften Einklappung (Word.ribbonb / Fluent Priority Overflow):
   1. Kataloge (Formatvorlagen / Designs) reduzieren zuerst schrittweise ihre sichtbare Kachelzahl (7 -> 5 -> 4 -> 3 -> 2 -> 1 -> 0, Aufklappknopf ⌄ bleibt).
   2. Gruppen werden nach Prioritaet (data-prio absteigend, hohe Zahl zuerst) eingeklappt:
      - Stufe 0: voll (g mit Wort, k mit Wort, s rund)
      - Stufe 1: kompakt (Worte ausgeblendet, nur Symbole, Name im Tipp)
      - Stufe 2: Menueknopf (Symbol + Gruppenname + ▾; Klick oeffnet ein Schwebefenster mit den echten Steuerelementen der Gruppe in Stufe 0)
      Gruppen mit data-fest="1" (Zwischenablage, Schrift) werden nie Menueknopf.
   3. Reiterzeile (#lw-band-o-reiter): bei Platzmangel kompaktere Polsterung, danach wandern ueberzaehlige inaktive Reiter in einen «⋯»-Knopf.
      Aktiver Reiter und Kontextreiter bleiben immer sichtbar.
   Schnittstelle: LW.bandO.ueberlauf = { pruefe(), pruefeReiter(), stufe(id) }. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  if (!LW.bandO) return;

  var geplant = false;
  var offenesPop = null;
  var stufen = {};
  var beobachter = null;

  function schliessePop() {
    if (!offenesPop) return;
    if (offenesPop.gruppe && offenesPop.anker && offenesPop.kinder) {
      /* Echte Elemente zurueck in ihre Gruppe setzen (Ereignisse & Zustaende bleiben erhalten) */
      offenesPop.kinder.forEach(function (k) { offenesPop.gruppe.appendChild(k); });
      offenesPop.gruppe.classList.remove('lw-bo-gruppe--pop-offen');
    }
    if (offenesPop.pop && offenesPop.pop.parentNode) offenesPop.pop.remove();
    if (offenesPop.knopf) offenesPop.knopf.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', offenesPop.ausserhalb, true);
    document.removeEventListener('keydown', offenesPop.esc, true);
    offenesPop = null;
  }

  function oeffneGruppenPop(gruppe, menueKnopf) {
    if (offenesPop && offenesPop.gruppe === gruppe) { schliessePop(); return; }
    schliessePop();
    var r = menueKnopf.getBoundingClientRect();
    var kinder = Array.prototype.slice.call(gruppe.children).filter(function (k) { return !k.classList.contains('lw-bo-ueber-btn'); });
    var titel = gruppe.getAttribute('data-name') || gruppe.getAttribute('aria-label') || '';
    var inhalt = el('div', { class: 'lw-bo-pop-inhalt' });
    kinder.forEach(function (k) { inhalt.appendChild(k); });
    /* Eventuell ausgeblendete Katalogkacheln im Popup sichtbar machen */
    Array.prototype.forEach.call(inhalt.querySelectorAll('.lw-katalog-kachel[data-ueber-weg]'), function (c) {
      c.hidden = false;
    });
    var pop = el('div', { class: 'lw-bo-gruppe-pop lw-glas lw-glas--vorn', role: 'dialog', 'aria-label': titel }, [
      el('div', { class: 'lw-bo-pop-kopf', text: titel }),
      inhalt
    ]);
    var ziel = document.getElementById('lw-menues') || document.body;
    ziel.appendChild(pop);
    gruppe.classList.add('lw-bo-gruppe--pop-offen');
    menueKnopf.setAttribute('aria-expanded', 'true');

    var pr = pop.getBoundingClientRect();
    var links = Math.max(8, Math.min(window.innerWidth - pr.width - 8, r.left));
    pop.style.left = links + 'px';
    pop.style.top = (r.bottom + 6) + 'px';

    var ausserhalb = function (e) {
      if (pop.contains(e.target) || menueKnopf.contains(e.target)) return;
      /* Klick in ein geoeffnetes Untermenue innerhalb #lw-menues nicht sofort abbrechen */
      var menues = document.getElementById('lw-menues');
      if (menues && menues.contains(e.target)) return;
      schliessePop();
    };
    var esc = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); schliessePop(); menueKnopf.focus(); }
    };
    document.addEventListener('mousedown', ausserhalb, true);
    document.addEventListener('keydown', esc, true);
    offenesPop = { gruppe: gruppe, knopf: menueKnopf, pop: pop, kinder: kinder, anker: gruppe, ausserhalb: ausserhalb, esc: esc };
  }

  function sichereUeberKnopf(gruppe) {
    var btn = gruppe.querySelector(':scope > .lw-bo-ueber-btn');
    if (btn) return btn;
    var name = gruppe.getAttribute('data-name') || gruppe.getAttribute('aria-label') || 'Gruppe';
    var sym = gruppe.getAttribute('data-sym') || 'funktionen';
    btn = el('button', {
      type: 'button',
      class: 'lw-bo-knopf lw-bo-knopf--g lw-bo-ueber-btn lw-w',
      'aria-label': name + ' öffnen',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      'data-tipp': name
    }, [
      ui.sym(sym),
      el('span', { class: 'lw-bo-wort-mit-pfeil' }, [
        el('span', { class: 'lw-bo-wort', text: name }),
        el('span', { class: 'lw-bo-pfeil', 'aria-hidden': 'true', text: '▾' })
      ])
    ]);
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () { oeffneGruppenPop(gruppe, btn); });
    gruppe.insertBefore(btn, gruppe.firstChild);
    return btn;
  }

  function setzeStufe(gruppe, s) {
    var id = gruppe.getAttribute('data-gruppe') || '';
    stufen[id] = s;
    gruppe.classList.toggle('lw-bo-gruppe--kompakt', s === 1);
    gruppe.classList.toggle('lw-bo-gruppe--menu', s === 2);
    if (s === 2) sichereUeberKnopf(gruppe);
  }

  function setzeKatalogLimit(kat, maxAnz) {
    var kacheln = kat.querySelectorAll('.lw-katalog-kachel');
    Array.prototype.forEach.call(kacheln, function (k, idx) {
      var weg = idx >= maxAnz;
      k.hidden = weg;
      if (weg) k.setAttribute('data-ueber-weg', '1');
      else k.removeAttribute('data-ueber-weg');
    });
    kat.classList.toggle('lw-katalog--nur-auf', maxAnz === 0);
  }

  function pruefeInhalt() {
    var ziel = document.getElementById('lw-band-o-inhalt');
    if (!ziel || !LW.bandO.istOffice() || !ziel.clientWidth) return;
    schliessePop();
    stufen = {};
    var altMehr = ziel.querySelector(':scope > .lw-bo-mehr-btn');
    if (altMehr) altMehr.remove();
    Array.prototype.forEach.call(ziel.querySelectorAll(':scope > [data-mehr-weg]'), function (e) {
      e.hidden = false; e.removeAttribute('data-mehr-weg');
    });

    var gruppen = Array.prototype.slice.call(ziel.querySelectorAll(':scope > .lw-bo-gruppe'));
    var kataloge = Array.prototype.slice.call(ziel.querySelectorAll('.lw-katalog'));

    /* Zuruecksetzen auf Stufe 0 und max. 7 Kacheln (wie Word Foto W1) */
    gruppen.forEach(function (g) { setzeStufe(g, 0); });
    kataloge.forEach(function (k) {
      var maxStart = k.getAttribute('data-katalog') === 'designs' ? 8 : 7;
      setzeKatalogLimit(k, maxStart);
    });

    function passt() {
      return ziel.scrollWidth <= ziel.clientWidth + 1;
    }

    if (passt()) return;

    /* Schritt 1: Kataloge schrittweise schrumpfen (7 -> 5 -> 4 -> 3 -> 2 -> 1 -> 0) */
    var schritte = [5, 4, 3, 2, 1, 0];
    for (var sIdx = 0; sIdx < schritte.length && !passt(); sIdx++) {
      kataloge.forEach(function (k) { setzeKatalogLimit(k, schritte[sIdx]); });
    }
    if (passt()) return;

    /* Schritt 2: Gruppen nach Prioritaet absteigend erst auf Stufe 1 (kompakt) */
    var sortiert = gruppen.slice().sort(function (a, b) {
      return (+b.getAttribute('data-prio') || 5) - (+a.getAttribute('data-prio') || 5);
    });
    for (var i = 0; i < sortiert.length && !passt(); i++) {
      setzeStufe(sortiert[i], 1);
    }
    if (passt()) return;

    /* Schritt 3: Nicht-feste Gruppen nach Prioritaet absteigend auf Stufe 2 (Menueknopf) */
    for (var j = 0; j < sortiert.length && !passt(); j++) {
      if (sortiert[j].getAttribute('data-fest') === '1') continue;
      setzeStufe(sortiert[j], 2);
    }
    if (passt()) return;

    /* Notfall bei sehr schmalem Fenster: auch feste Gruppen ausser der ersten einklappen */
    for (var k = 0; k < sortiert.length && !passt(); k++) {
      if (k === sortiert.length - 1) continue;
      setzeStufe(sortiert[k], 2);
    }
    if (passt()) return;

    /* Schritt 4 (wie Word): passt es auch eingeklappt nicht, wandern die Gruppen von rechts
       in den Sammelknopf «Mehr»; die erste Gruppe bleibt immer im Band. */
    var inDom = gruppen.slice();
    var weg = [];
    var mehrBtn = el('button', {
      type: 'button',
      class: 'lw-bo-knopf lw-bo-knopf--g lw-bo-mehr-btn lw-w',
      'aria-label': 'Weitere Gruppen', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      'data-tipp': 'Weitere Gruppen', 'data-tipp-lage': 'links'
    }, [
      ui.sym('mehr'),
      el('span', { class: 'lw-bo-wort-mit-pfeil' }, [
        el('span', { class: 'lw-bo-wort', text: 'Mehr' }),
        el('span', { class: 'lw-bo-pfeil', 'aria-hidden': 'true', text: '▾' })
      ])
    ]);
    mehrBtn.style.marginLeft = 'auto';
    mehrBtn.style.flex = 'none';
    ziel.appendChild(mehrBtn);
    /* Hier zaehlt nur, was sichtbar ueber den rechten Rand ragt: die langen Namensschilder (::after)
       vergroessern scrollWidth, ohne dass etwas abgeschnitten waere. */
    function sichtbarPasst() {
      var zr = ziel.getBoundingClientRect();
      var rand = zr.right - (parseFloat(getComputedStyle(ziel).paddingRight) || 0) + 1;
      var kinder = Array.prototype.slice.call(ziel.children).filter(function (c) { return !c.hidden; });
      return kinder.every(function (c) { return c.getBoundingClientRect().right <= rand; });
    }
    while (!sichtbarPasst() && inDom.length > 1) {
      var g = inDom.pop();
      var vor = g.previousElementSibling;
      if (vor && vor.classList.contains('lw-bo-trenner')) { vor.hidden = true; vor.setAttribute('data-mehr-weg', '1'); }
      g.hidden = true; g.setAttribute('data-mehr-weg', '1');
      weg.unshift(g);
    }
    /* Bleibt nur die erste Gruppe und passt auch sie nicht, wird sie selbst zum Menüknopf. */
    if (!sichtbarPasst() && inDom.length === 1) setzeStufe(inDom[0], 2);
    mehrBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    mehrBtn.addEventListener('click', function () {
      var r = mehrBtn.getBoundingClientRect();
      var eintraege = weg.map(function (g) {
        return {
          text: g.getAttribute('data-name') || g.getAttribute('aria-label') || 'Gruppe',
          aktion: function () { oeffneGruppenPop(g, mehrBtn); }
        };
      });
      if (LW.bandHilfen && LW.bandHilfen.menuAn) LW.bandHilfen.menuAn(mehrBtn, r.left, r.bottom + 6, eintraege);
      else ui.menu(r.left, r.bottom + 6, eintraege);
    });
  }

  /* ---------- Reiterzeile: bei Platzmangel kompakte Polsterung, dann «⋯»-Menue ---------- */
  function pruefeReiter() {
    var reiter = document.getElementById('lw-band-o-reiter');
    if (!reiter || !LW.bandO.istOffice() || !reiter.clientWidth) return;

    var altMehr = reiter.querySelector(':scope > .lw-bo-reiter-mehr');
    if (altMehr) altMehr.remove();
    reiter.classList.remove('lw-bo-reiter--eng');
    var tabs = Array.prototype.slice.call(reiter.querySelectorAll(':scope > [role="tab"]'));
    tabs.forEach(function (t) { t.hidden = false; });

    function passtR() { return reiter.scrollWidth <= reiter.clientWidth + 1; }
    if (passtR()) return;

    reiter.classList.add('lw-bo-reiter--eng');
    if (passtR()) return;

    /* Inaktive Nicht-Kontext-Reiter von rechts nach links in «⋯» auslagern */
    var versteckt = [];
    var mehrBtn = el('button', {
      type: 'button', class: 'lw-bo-tab lw-bo-reiter-mehr lw-w',
      'aria-label': 'Weitere Reiter', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      'data-tipp': 'Weitere Reiter'
    }, [ui.sym('mehr')]);
    reiter.appendChild(mehrBtn);

    var kandidaten = tabs.filter(function (t) {
      return t.getAttribute('aria-selected') !== 'true' && !t.classList.contains('lw-bo-tab--kontext');
    }).reverse();

    for (var i = 0; i < kandidaten.length && !passtR(); i++) {
      kandidaten[i].hidden = true;
      versteckt.unshift(kandidaten[i]);
    }
    if (!versteckt.length) { mehrBtn.remove(); return; }

    mehrBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    mehrBtn.addEventListener('click', function () {
      var r = mehrBtn.getBoundingClientRect();
      var eintraege = versteckt.map(function (t) {
        var id = t.getAttribute('data-reiter');
        return { text: t.textContent, aktion: function () { LW.bandO.reiter(id, false); } };
      });
      if (LW.bandHilfen && LW.bandHilfen.menuAn) LW.bandHilfen.menuAn(mehrBtn, r.left, r.bottom + 6, eintraege);
      else ui.menu(r.left, r.bottom + 6, eintraege);
    });
  }

  function pruefeAlle() {
    pruefeReiter();
    pruefeInhalt();
  }
  function plane() {
    if (geplant) return;
    geplant = true;
    requestAnimationFrame(function () {
      geplant = false;
      pruefeAlle();
    });
  }

  LW.bandO.ueberlauf = {
    pruefe: pruefeInhalt,
    pruefeReiter: pruefeReiter,
    pruefeAlle: pruefeAlle,
    stufe: function (id) { return stufen[id] || 0; }
  };

  LW.an('start', function () {
    var band = document.getElementById('lw-band');
    if (band && window.ResizeObserver && !beobachter) {
      beobachter = new ResizeObserver(plane);
      beobachter.observe(band);
    }
    window.addEventListener('resize', plane);
    plane();
  });
  LW.an('ansicht', plane);
  LW.an('modus', plane);
})();

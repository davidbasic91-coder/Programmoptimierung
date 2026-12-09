/* == 17b-bereiche.js: O-07 Andockbare, einklappbare Bereiche rechts (Border-Modell).
   Register LW.bereiche, senkrechter Symbolstreifen im zugeklappten Zustand (neben #lw-zone-rechts),
   optionales Stapeln eines zweiten Bereichs unten (Teiler ziehbar), Zustand unter LW.ablage «bereiche2». == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var REG = {}, ORDNUNG = [], lauf = 0;
  var gestapeltId = null, teilerAnteil = 0.5;   // Anteil des oberen Bereichs beim Stapeln (0.25..0.75)
  var streifenEl = null, teilerEl = null, untenEl = null, untenKopfEl = null, untenInhaltEl = null;
  var merkeAktiv = false, merkUhr = 0, untenSig = null, untenGezeichnet = null, untenTimer = 0;

  /* ---------- Register ---------- */
  function sortiert(liste) {
    return liste.slice().sort(function (a, b) {
      var pa = typeof a.prio === 'number' ? a.prio : 50;
      var pb = typeof b.prio === 'number' ? b.prio : 50;
      return pa !== pb ? pa - pb : a._nr - b._nr;
    });
  }
  function finde(id) { return id && REG[id] ? REG[id] : null; }
  function liste(ort) {
    ort = ort || 'rechts';
    var out = [];
    ORDNUNG.forEach(function (id) {
      var d = REG[id];
      if (!d || (d.ort || 'rechts') !== ort) return;
      if (d.sichtbarWenn && !d.sichtbarWenn()) return;
      out.push(d);
    });
    return sortiert(out);
  }
  function registriere(def) {
    if (!def || !def.id) return false;
    var vorhanden = !!REG[def.id];
    var nr = vorhanden ? REG[def.id]._nr : ++lauf;
    if (!vorhanden) ORDNUNG.push(def.id);
    REG[def.id] = {
      id: def.id,
      name: def.name || def.id,
      symbol: def.symbol || 'regler',
      zeichne: typeof def.zeichne === 'function' ? def.zeichne : null,
      ort: def.ort || 'rechts',
      prio: typeof def.prio === 'number' ? def.prio : 50,
      sichtbarWenn: typeof def.sichtbarWenn === 'function' ? def.sichtbarWenn : null,
      sig: !!def.sig,
      _nr: nr
    };
    zeichneStreifen();
    LW.melde('bereiche-neu', { id: def.id });
    return true;
  }

  /* Die vier bisherigen Standard-Bereiche (Inhalt zeichnet weiterhin 17-panel.js) */
  [
    { id: 'eigenschaften', name: 'Eigenschaften', symbol: 'regler', prio: 10 },
    { id: 'hinweise', name: 'Hinweise', symbol: 'warnung', prio: 20 },
    { id: 'claude', name: 'Claude-Hilfen', symbol: 'funken', prio: 40 },
    { id: 'vaults', name: 'Vaults', symbol: 'bibliothek', prio: 50 }
  ].forEach(registriere);

  /* ---------- Zustand merken (bereiche2, Version 1) ---------- */
  function rechtsSteuerung() { return LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts; }
  function aktuellerStand() {
    var b = rechtsSteuerung();
    var breite = b ? parseInt(b.el.style.getPropertyValue('--b'), 10) : null;
    return {
      version: 1,
      rechts: {
        sichtbar: liste('rechts').map(function (d) { return d.id; }),
        gewaehlt: LW.panelAktuell ? LW.panelAktuell() : 'eigenschaften',
        gestapelt: gestapeltId,
        teilerAnteil: Math.round(teilerAnteil * 100) / 100,
        breite: breite > 0 ? breite : null,
        fix: b ? b.istFix() : true
      }
    };
  }
  function planeMerken() {
    if (!merkeAktiv || !LW.ablage) return;
    clearTimeout(merkUhr);
    merkUhr = setTimeout(function () { LW.ablage.merke('bereiche2', aktuellerStand()); }, 180);
  }
  function stelleWieder() {
    var s = LW.ablage ? LW.ablage.gemerkt('bereiche2', null) : null;
    if (s && s.version === 1 && s.rechts) {
      var r = s.rechts;
      var b = rechtsSteuerung();
      if (b && typeof r.breite === 'number' && r.breite >= 190 && r.breite <= 420 && !(r.breite === 230 || r.breite === 240)) {
        b.breite(r.breite);
      }
      if (typeof r.teilerAnteil === 'number' && r.teilerAnteil >= 0.25 && r.teilerAnteil <= 0.75) {
        teilerAnteil = r.teilerAnteil;
      }
      if (r.gewaehlt && finde(r.gewaehlt) && LW.panelSetzeReiter) {
        LW.panelSetzeReiter(r.gewaehlt, true);
      }
      if (r.gestapelt && finde(r.gestapelt) && r.gestapelt !== (LW.panelAktuell ? LW.panelAktuell() : '')) {
        stapele(r.gestapelt, true);
      }
    }
    merkeAktiv = true;
  }

  /* ---------- Senkrechter Symbolstreifen am rechten Rand (Border-Modell) ---------- */
  /* Liegt als Geschwisterelement direkt nach #lw-zone-rechts, damit 03-glas.js (pointerenter auf #lw-zone-rechts)
     den Streifen beim Darüberfahren nicht sofort ausblendet, bevor ein Symbol geklickt wird. */
  function folgeZone() {
    var zone = document.getElementById('lw-zone-rechts');
    if (!zone || !streifenEl) return;
    if (zone.style.top) streifenEl.style.top = zone.style.top;
  }
  function zeichneStreifen() {
    var zone = document.getElementById('lw-zone-rechts');
    if (!zone || !zone.parentNode) return;
    if (!streifenEl) {
      streifenEl = el('div', {
        id: 'lw-border-rechts',
        class: 'lw-border-streifen lw-glas lw-glas--aussen',
        role: 'toolbar',
        'aria-orientation': 'vertical',
        'aria-label': 'Bereiche rechts'
      });
      zone.classList.add('lw-zone--border');
      zone.parentNode.insertBefore(streifenEl, zone.nextSibling);
      folgeZone();
      new MutationObserver(folgeZone).observe(zone, { attributes: true, attributeFilter: ['style', 'class'] });
      var lasche = zone.querySelector('button');
      if (lasche) {
        lasche.addEventListener('focus', function () {
          var k = streifenEl.querySelector('.lw-border-knopf.ist-aktiv') || streifenEl.querySelector('.lw-border-knopf');
          if (k && getComputedStyle(streifenEl).display !== 'none') k.focus();
        });
      }
    }
    var alle = liste('rechts');
    var akt = LW.panelAktuell ? LW.panelAktuell() : 'eigenschaften';
    var hinweise = LW.hinweise && LW.hinweise.alle ? LW.hinweise.alle().length : 0;
    streifenEl.textContent = '';
    alle.forEach(function (d) {
      var an = d.id === akt || d.id === gestapeltId;
      var kinder = [ui.sym(d.symbol)];
      if (d.id === 'hinweise' && hinweise > 0) {
        kinder.push(el('span', { class: 'lw-border-zaehler', text: String(hinweise) }));
      }
      var b = el('button', {
        type: 'button',
        class: 'lw-border-knopf lw-w' + (an ? ' ist-aktiv' : ''),
        'aria-label': d.name + ' öffnen',
        'data-tipp': d.name,
        'data-tipp-lage': 'links',
        data: { bereich: d.id }
      }, kinder);
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        zeige(d.id);
      });
      streifenEl.appendChild(b);
    });
  }

  /* ---------- Stapeln: zweiter Bereich unten im rechten Panel ---------- */
  function stelleTeilung() {
    var panel = document.getElementById('lw-panel');
    var oben = document.getElementById('lw-panel-inhalt');
    if (!panel || !oben) return;
    if (!gestapeltId || !untenEl) {
      panel.classList.remove('lw-panel--gestapelt');
      oben.style.flex = '';
      if (untenEl) untenEl.style.flex = '';
      return;
    }
    panel.classList.add('lw-panel--gestapelt');
    var o = Math.round(teilerAnteil * 100);
    oben.style.flex = o + ' 1 0';
    untenEl.style.flex = (100 - o) + ' 1 0';
  }
  function baueStapel() {
    var panel = document.getElementById('lw-panel');
    var griff = panel ? panel.querySelector(':scope > .lw-griff') : null;
    if (!panel || teilerEl) return;
    teilerEl = el('div', {
      class: 'lw-bereiche-teiler',
      role: 'separator',
      'aria-orientation': 'horizontal',
      'aria-label': 'Höhe zwischen oberem und unterem Bereich anpassen',
      tabindex: '0',
      hidden: ''
    });
    untenKopfEl = el('div', { class: 'lw-bereiche-unten-kopf' });
    untenInhaltEl = el('div', { class: 'lw-sb-rolle lw-bereiche-unten-inhalt' });
    untenEl = el('section', { class: 'lw-bereiche-unten', 'aria-label': 'Zweiter Bereich', hidden: '' }, [untenKopfEl, untenInhaltEl]);
    panel.insertBefore(teilerEl, griff);
    panel.insertBefore(untenEl, griff);

    teilerEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || !gestapeltId) return;
      e.preventDefault();
      var oben = document.getElementById('lw-panel-inhalt');
      if (!oben || !untenEl) return;
      var hOben = oben.getBoundingClientRect().height, hUnten = untenEl.getBoundingClientRect().height;
      var gesamt = hOben + hUnten; if (gesamt < 80) return;
      var y0 = e.clientY;
      try { teilerEl.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
      panel.classList.add('lw-zieht');
      function bewege(m) {
        teilerAnteil = Math.min(0.75, Math.max(0.25, (hOben + (m.clientY - y0)) / gesamt));
        stelleTeilung();
      }
      function ende() {
        panel.classList.remove('lw-zieht');
        teilerEl.removeEventListener('pointermove', bewege);
        planeMerken();
      }
      teilerEl.addEventListener('pointermove', bewege);
      teilerEl.addEventListener('pointerup', ende, { once: true });
      teilerEl.addEventListener('pointercancel', ende, { once: true });
    });
    teilerEl.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowDown' ? 0.05 : e.key === 'ArrowUp' ? -0.05 : 0;
      if (!d) return;
      e.preventDefault();
      teilerAnteil = Math.min(0.75, Math.max(0.25, teilerAnteil + d));
      stelleTeilung();
      planeMerken();
    });
  }
  function blattSig(b) {
    var w = [];
    Array.prototype.forEach.call(b.querySelectorAll('input, select, textarea'), function (f) {
      w.push(f.type === 'checkbox' || f.type === 'radio' ? String(f.checked) : String(f.value));
    });
    return b.outerHTML + '\u0001' + w.join('\u0002');
  }
  function zeichneUnten() {
    if (!untenEl || !untenInhaltEl || !untenKopfEl) return;
    if (!gestapeltId || !finde(gestapeltId)) {
      teilerEl.hidden = true;
      untenEl.hidden = true;
      untenInhaltEl.textContent = '';
      untenSig = null; untenGezeichnet = null;
      stelleTeilung();
      return;
    }
    var def = finde(gestapeltId);
    teilerEl.hidden = false;
    untenEl.hidden = false;
    stelleTeilung();
    untenEl.setAttribute('aria-label', def.name);
    if (untenKopfEl.getAttribute('data-bereich') !== def.id) {
      untenKopfEl.setAttribute('data-bereich', def.id);
      untenKopfEl.textContent = '';
      var zuKnopf = el('button', {
        type: 'button',
        class: 'lw-sb-knopf lw-w',
        'aria-label': def.name + ' unten schliessen',
        'data-tipp': 'Schliessen',
        'data-tipp-lage': 'links',
        on: { click: function () { stapele(null); } }
      }, [ui.sym('schliessen')]);
      untenKopfEl.appendChild(el('span', { class: 'lw-bereiche-unten-titel' }, [ui.sym(def.symbol), el('span', { text: def.name })]));
      untenKopfEl.appendChild(zuKnopf);
    }
    var imFeld = document.activeElement && untenInhaltEl.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (imFeld && untenGezeichnet === def.id) return;
    var rolle = untenInhaltEl.scrollTop;
    var blatt = el('div', { class: 'lw-panel-blatt', data: { blatt: def.id } });
    if (LW.panelZeichneIn) LW.panelZeichneIn(def.id, blatt, true);
    var nutztSig = def.id === 'eigenschaften' || def.id === 'hinweise' || def.sig;
    var sig = nutztSig ? blattSig(blatt) : null;
    if (sig && untenGezeichnet === def.id && sig === untenSig && untenInhaltEl.children.length === 1) return;
    untenSig = sig;
    untenInhaltEl.textContent = '';
    untenInhaltEl.appendChild(blatt);
    if (untenGezeichnet === def.id) untenInhaltEl.scrollTop = rolle;
    untenGezeichnet = def.id;
  }
  function stapele(id, still) {
    if (!teilerEl) baueStapel();
    if (!id || id === gestapeltId) {
      gestapeltId = null;
    } else if (finde(id)) {
      if (LW.panelAktuell && LW.panelAktuell() === id) {
        ui.toast('Dieser Bereich ist oben schon offen.', 'hinweis');
        return false;
      }
      gestapeltId = id;
    }
    untenSig = null; untenGezeichnet = null;
    zeichneUnten();
    zeichneStreifen();
    if (!still) planeMerken();
    LW.melde('bereiche-stapel', { id: gestapeltId });
    return true;
  }

  /* ---------- Öffentliche Steuerung ---------- */
  function zeige(id) {
    if (!finde(id)) return false;
    if (gestapeltId === id) stapele(null);
    if (LW.zeigePanel) LW.zeigePanel(id);
    zeichneStreifen();
    planeMerken();
    return true;
  }
  function zuklappen() {
    var b = rechtsSteuerung();
    if (b) return b.klappeZu();
    return false;
  }
  function fixieren(an) {
    var b = rechtsSteuerung();
    if (!b) return false;
    return b.fixiere(an == null ? !b.istFix() : !!an);
  }

  LW.bereiche = {
    registriere: registriere,
    finde: finde,
    liste: liste,
    zeige: zeige,
    aktuell: function () { return LW.panelAktuell ? LW.panelAktuell() : 'eigenschaften'; },
    stapele: stapele,
    gestapelt: function () { return gestapeltId; },
    zuklappen: zuklappen,
    fixieren: fixieren,
    zeichneUnten: zeichneUnten,
    zeichneStreifen: zeichneStreifen,
    stand: aktuellerStand
  };

  /* ---------- Start und Ereignisse ---------- */
  LW.an('start', function () {
    baueStapel();
    stelleWieder();
    zeichneStreifen();
    zeichneUnten();
  });
  LW.an('panel-reiter', function (d) {
    if (d && d.id && gestapeltId === d.id) stapele(null, true);
    zeichneStreifen();
    planeMerken();
  });
  LW.an('seitenbereich', function (i) {
    if (i && i.name === 'rechts') {
      zeichneStreifen();
      planeMerken();
    }
  });
  ['hinweise', 'auswahl', 'objekt-auswahl', 'doc-geladen', 'doc-geaendert', 'seiten-wahl', 'modus'].forEach(function (n) {
    LW.an(n, function () {
      if (n === 'hinweise' || n === 'doc-geladen') zeichneStreifen();
      if (gestapeltId) {
        clearTimeout(untenTimer);
        untenTimer = setTimeout(zeichneUnten, 90);
      }
    });
  });
})();

/* == 19c-bereichssprung.js: Bereichssprung mit F6 wie in Word (B4, Barrierefreiheit). ==
   F6 springt vorwärts, Umschalt+F6 rückwärts durch die sichtbaren Bereiche:
   Kopfleiste (#lw-kopf) → Menüband (#lw-band) → Seitenleiste (#lw-seitenleiste) → Blatt (#lw-seiten) → Kommentare (#lw-kommentare, nur offen)
   → Bereich rechts (#lw-panel) → Statusleiste (#lw-status) → Meldungen (#lw-toasts, nur wenn eine Meldung mit Knopf da ist) → wieder Kopfleiste.
   - Meldungen (A1b, SONST-Q32): Esc in der Meldung schliesst sie, der Fokus geht dorthin zurück, wo er vorher war (02-ui.js).
   - Zugeklappte oder versteckte Bereiche (ohne Fläche im Fenster, hidden, inert) und Bereiche ohne Tab-Stopp werden übersprungen.
   - Im Bereich bekommt das erste Tab-Ziel den Fokus (Seitenleiste: die aktuelle Seite, Bereich rechts: der offene Reiter); im Blatt der Text mit der letzten Schreibmarke (sonst der erste Textrahmen).
   - Ein kurzer, feiner Ring zeigt den erreichten Bereich an.
   - In Dialogen und offenen Menüs tut F6 nichts.
   Bewusst kein LW.befehl mit Kürzel: sonst erschiene F6 von selbst in der Liste «Tastenkürzel» (16-rahmen.js). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, E = LW.editor;

  var BEREICHE = [
    { id: 'lw-kopf' },
    { id: 'lw-band' },
    { id: 'lw-seitenleiste', zuerst: '[aria-current="true"]' },   // die aktuelle Seite
    { id: 'lw-seiten', blatt: true, inneres: 'lw-buehne' },
    { id: 'lw-kommentare' },
    { id: 'lw-panel', zuerst: '[role="tab"][aria-selected="true"]' },   // der offene Reiter
    { id: 'lw-status' },
    { id: 'lw-toasts' }   // Meldungen mit Knopf; ohne Knopf hat der Bereich kein Tab-Ziel und wird übersprungen
  ];
  var TABBAR = 'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';

  /* letzte Schreibmarke im Text, unabhängig von der Band-Merkung in 10-editor.js */
  var marke = null;
  document.addEventListener('selectionchange', function () {   // nur solange der Text den Fokus hat; sonst verschiebt z. B. ein Neuzeichnen die Auswahl
    var a = document.activeElement;
    if (!a || !a.isContentEditable) return;
    var m = E && E.merkeAuswahl ? E.merkeAuswahl() : null;
    if (m) marke = m;
  });
  document.addEventListener('focusout', function (e) {   // beim Verlassen des Texts gilt, was jetzt markiert ist (selectionchange kommt manchmal erst danach)
    if (!e.target || !e.target.isContentEditable) return;
    var m = E && E.merkeAuswahl ? E.merkeAuswahl() : null;
    if (m) marke = m;
  }, true);
  LW.an('doc-geladen', function () { marke = null; });

  function sichtbar(elm) {
    if (!elm || elm.hidden || elm.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    var r = elm.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight) return false;
    var s = getComputedStyle(elm);
    return s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity) > 0.05;
  }
  function tabZiel(elm) {
    if (elm.disabled || elm.getAttribute('tabindex') === '-1') return false;
    if (elm.getAttribute('contenteditable') === 'true' && elm.parentElement && elm.parentElement.isContentEditable) return false;
    return sichtbar(elm);
  }
  function erstesZiel(b) {
    var feld = document.getElementById(b.id);
    if (!feld || !sichtbar(feld)) return null;
    if (b.blatt) {
      var text = feld.querySelector('.lw-rahmen[contenteditable="true"]');
      if (text && sichtbar(text)) return text;
    }
    if (b.zuerst) {
      var vorzug = feld.querySelector(b.zuerst);
      if (vorzug && tabZiel(vorzug)) return vorzug;
    }
    var liste = feld.querySelectorAll(TABBAR);
    for (var i = 0; i < liste.length; i++) if (tabZiel(liste[i])) return liste[i];
    return null;
  }
  function bereichVon(elm) {
    if (!elm || elm === document.body) return -1;
    for (var i = 0; i < BEREICHE.length; i++) {
      var f = document.getElementById(BEREICHE[i].id);
      if (f && f.contains(elm)) return i;
    }
    for (var j = 0; j < BEREICHE.length; j++) {   // z. B. Werkzeugleiste im Blattbereich: zählt zum Blatt
      var g = BEREICHE[j].inneres && document.getElementById(BEREICHE[j].inneres);
      if (g && g.contains(elm)) return j;
    }
    return -1;
  }

  var ringEl = null, ringUhr = null;
  function zeigeRing(feld) {
    if (!ringEl) {
      var st = document.createElement('style');
      st.textContent = '.lw-f6-ring{position:fixed;z-index:9000;pointer-events:none;border-radius:10px;' +
        'box-shadow:0 0 0 2px var(--fokus-rahmen,#E6D3B5);opacity:0;transition:opacity .25s ease}' +
        '.lw-f6-ring.ist-an{opacity:.9}' +
        '@media (prefers-reduced-motion:reduce){.lw-f6-ring{transition:none}}';
      document.head.appendChild(st);
      ringEl = document.createElement('div'); ringEl.className = 'lw-f6-ring'; ringEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(ringEl);
    }
    var r = feld.getBoundingClientRect(), l = Math.max(2, r.left), t = Math.max(2, r.top);
    var re = Math.min(window.innerWidth - 2, r.right), u = Math.min(window.innerHeight - 2, r.bottom);
    ringEl.style.left = l + 'px'; ringEl.style.top = t + 'px'; ringEl.style.width = Math.max(0, re - l) + 'px'; ringEl.style.height = Math.max(0, u - t) + 'px';
    ringEl.classList.add('ist-an');
    clearTimeout(ringUhr);
    ringUhr = setTimeout(function () { ringEl.classList.remove('ist-an'); }, 1200);
  }

  function springe(rueck) {
    var start = bereichVon(document.activeElement), n = BEREICHE.length;
    if (start < 0) start = rueck ? 0 : n - 1;   // Fokus nirgends: F6 beginnt bei der Kopfleiste, Umschalt+F6 bei der Statusleiste
    for (var s = 1; s <= n; s++) {
      var i = (start + (rueck ? -s : s) + n * 2) % n, b = BEREICHE[i], ziel = erstesZiel(b);
      if (!ziel) continue;
      if (b.blatt && E && E.setzeAuswahl && marke && E.setzeAuswahl(marke)) { /* Schreibmarke steht wieder */ }
      else {
        ziel.focus({ preventScroll: !b.blatt });
        if (b.blatt && ziel.isContentEditable) {
          var rg = document.createRange(); rg.selectNodeContents(ziel); rg.collapse(true);
          var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
        }
      }
      zeigeRing(document.getElementById(b.id));
      return true;
    }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'F6' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (ui.dialogOffen && ui.dialogOffen()) return;
    if (document.querySelector('#lw-menues .lw-menu') || (e.target && e.target.closest && e.target.closest('.lw-menu, [role="dialog"]'))) return;
    if (springe(e.shiftKey)) e.preventDefault();
  });

  LW.bereichssprung = { springe: springe, bereiche: function () { return BEREICHE.map(function (b) { return b.id; }); } };
})();

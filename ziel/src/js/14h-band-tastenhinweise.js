/* == 14h-band-tastenhinweise.js: Alt-Tastenhinweise ueber Reitern und Knoepfen (NO-03). ==
   Konzept Office Keytips / Fluent Keytip:
   - Alt allein druecken und loslassen (ohne weitere Taste) ODER Alt+Shift+K / Befehl «band.tastenhinweise»
     blendet die Tastenhinweise ueber den Reitern ein.
   - Buchstabe eines Reiters tippen -> wechselt zu diesem Reiter und zeigt die Tastenhinweise seiner Knoepfe.
   - Buchstabe(n) eines Knopfs tippen -> loest den Knopf aus (oder fokussiert das Feld) und schliesst die Hinweise.
   - Esc, Alt erneut oder Mausklick schliesst die Hinweise sofort.
   Mac-Hinweis: Alt+Buchstabe erzeugt auf dem Mac Sonderzeichen; darum wird Alt LOSGELASSEN (ohne Kombination),
   oder der Befehl aus der Befehlssuche gestartet, sodass danach normale Buchstaben ohne Alt getippt werden. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  if (!LW.bandO) return;

  var modus = null;      // null | 'reiter' | 'inhalt'
  var eingabe = '';
  var schicht = null;
  var eintraege = [];    // [{ taste, el, badge, aktion }]
  var altAllein = false;

  function schliessen() {
    modus = null;
    eingabe = '';
    eintraege = [];
    if (schicht && schicht.parentNode) schicht.remove();
    schicht = null;
  }

  function zeige(ebene) {
    if (!LW.bandO.istOffice()) return;
    if (LW.zustand.ansicht !== 'editor' || LW.zustand.modus !== 'bearbeiten') return;
    if (ui.dialogOffen && ui.dialogOffen()) return;
    schliessen();
    modus = ebene;
    eingabe = '';
    schicht = el('div', { class: 'lw-keytip-schicht', 'aria-hidden': 'true' });

    var ziele = [];
    if (ebene === 'reiter') {
      var tabs = document.querySelectorAll('#lw-band-o-reiter [role="tab"][data-taste]:not([hidden])');
      Array.prototype.forEach.call(tabs, function (btn) {
        var t = (btn.getAttribute('data-taste') || '').toUpperCase();
        if (!t) return;
        ziele.push({
          taste: t, el: btn,
          aktion: function () {
            var id = btn.getAttribute('data-reiter');
            LW.bandO.reiter(id, false);
            if (LW.bandKlappe) LW.bandKlappe(false);
            setTimeout(function () { zeige('inhalt'); }, 30);
          }
        });
      });
    } else {
      var knoten = document.querySelectorAll('#lw-band-o-inhalt [data-taste]');
      Array.prototype.forEach.call(knoten, function (btn) {
        if (btn.hidden || btn.offsetParent === null) return;
        var t = (btn.getAttribute('data-taste') || '').toUpperCase();
        if (!t) return;
        ziele.push({
          taste: t, el: btn,
          aktion: function () {
            schliessen();
            if (btn.tagName === 'INPUT' || btn.tagName === 'SELECT') {
              btn.focus();
              if (btn.select) btn.select();
            } else {
              btn.click();
            }
          }
        });
      });
    }

    if (!ziele.length) { schliessen(); return; }

    ziele.forEach(function (z) {
      var r = z.el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      var badge = el('span', { class: 'lw-keytip-badge', text: z.taste });
      badge.style.left = Math.round(r.left + r.width / 2) + 'px';
      badge.style.top = Math.round(ebene === 'reiter' ? r.bottom - 4 : r.bottom - 10) + 'px';
      schicht.appendChild(badge);
      eintraege.push({ taste: z.taste, el: z.el, badge: badge, aktion: z.aktion });
    });

    document.body.appendChild(schicht);
  }

  function filtere() {
    var treffer = [];
    eintraege.forEach(function (e) {
      var passt = e.taste.indexOf(eingabe) === 0;
      e.badge.hidden = !passt;
      if (passt) treffer.push(e);
    });
    if (treffer.length === 1 && treffer[0].taste === eingabe) {
      var fn = treffer[0].aktion;
      fn();
      return;
    }
    if (!treffer.length) schliessen();
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Alt' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      altAllein = true;
      return;
    }
    altAllein = false;

    if (!modus) return;

    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (modus === 'inhalt' && eingabe) { eingabe = ''; filtere(); }
      else if (modus === 'inhalt') zeige('reiter');
      else schliessen();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault(); e.stopPropagation();
      if (eingabe.length > 1) { eingabe = eingabe.slice(0, -1); filtere(); }
      else if (eingabe.length === 1) { eingabe = ''; filtere(); }
      else if (modus === 'inhalt') zeige('reiter');
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) { schliessen(); return; }
    if (e.key && e.key.length === 1 && /[A-Za-z0-9ÄÖÜäöü]/.test(e.key)) {
      e.preventDefault(); e.stopPropagation();
      eingabe += e.key.toUpperCase();
      filtere();
    } else if (e.key !== 'Shift') {
      schliessen();
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    if (e.key === 'Alt' && altAllein) {
      altAllein = false;
      if (!LW.bandO.istOffice()) return;
      if (modus) schliessen();
      else zeige('reiter');
    }
  }, true);

  document.addEventListener('mousedown', function () { if (modus) schliessen(); }, true);
  window.addEventListener('blur', schliessen);
  window.addEventListener('resize', schliessen);

  LW.befehl('band.tastenhinweise', {
    titel: 'Tastenhinweise im Menüband anzeigen (Alt)', auchGeschuetzt: true,
    aktiv: function () { return LW.bandO.istOffice() && LW.zustand.ansicht === 'editor' ? true : 'Nur im Editor mit Word-Menüband verfügbar.'; },
    ausfuehren: function () { zeige('reiter'); return true; }
  });

  LW.bandO.tastenhinweise = { zeige: zeige, schliessen: schliessen, aktiv: function () { return modus; } };
})();

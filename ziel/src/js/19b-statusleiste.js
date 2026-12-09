/* == 19b-statusleiste.js: Statusleiste wie Word mit Seitenzahl, Sprache, Barrierefreiheit, Ansichtsknoepfen und Zoomregler (O-10). ==
   Eingefuegt per JS in #lw-status (.lw-status-rechts / .lw-status-mitte) — 16-rahmen.js, 19-zoomleiste.js und 20-geruest.html bleiben unberuehrt!
   - Setzt Klasse lw-status-neu am <body>, wodurch #lw-zoomleiste (schwebende Pille) sauber ausgeblendet wird.
   - 19-zoomleiste.js laeuft harmlos weiter (Rueckweg: Klasse entfernen).
   - Links bleibt #lw-status-speicher + #lw-status-auswahl («Seite x von y · Formatvorlage»).
   - Mitte bleibt #lw-status-zaehler (Wortzahl live) plus Sprache (de-CH) und Barrierefreiheit.
   - Rechts vor #lw-status-ort: Ansichtsknoepfe, Zoomregler − [range 40..200] + Prozent (Klick = 100 %), Einpassen, Stimmung. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, E = LW.editor;

  var boxMitte = null;
  var boxRechts = null;
  var regler = null;
  var wertBtn = null;
  var minusBtn = null;
  var plusBtn = null;
  var stimmungBtn = null;
  var ansichtBox = null;
  var spracheBtn = null;
  var zugangBtn = null;

  function schritt(richtung) {
    var von = E.zoomZiel ? E.zoomZiel() : (LW.zustand.zoom || 1);
    var z = Math.round((von + richtung * 0.1) * 10) / 10;
    if (E && E.zoomGleiten) E.zoomGleiten(z);
  }

  /* P1 (BUG-25/PERF-05): Die Ansichtsknöpfe entstehen nur einmal je Satz (Präsentation oder Dokument). Bei jedem Anlass (Tippen,
     Auswahlwechsel …) werden nur ihre Merkmale nachgeführt; so bleibt ein Knopf mit dem Fokus derselbe Knopf und behält den Fokus. */
  var ansichtSatz = null;
  function ansichtListe(pres, lern) {
    return pres ? [
      { sym: 'folie', titel: 'Normalansicht', aktiv: !lern, gedrueckt: !lern, aktion: function () { if (LW.setzeModus) LW.setzeModus('bearbeiten'); } },
      { sym: 'sortieren', titel: 'Foliensortierung', befehl: 'seiten.sortieren' },
      { sym: 'abspielen', titel: 'Bildschirmpräsentation starten', befehl: 'schau.start' }
    ] : [
      { sym: 'seite', titel: 'Seitenansicht (Bearbeiten)', aktiv: true, gedrueckt: !lern, aktion: function () { if (LW.setzeModus) LW.setzeModus('bearbeiten'); } },
      { sym: 'sortieren', titel: 'Seiten sortieren', befehl: 'seiten.sortieren' },
      { sym: 'gliederung', titel: 'Navigationsbereich', befehl: 'navigation.zeigen' }
    ];
  }
  function setzeMerkmal(e, n, w) { if (w == null) { if (e.hasAttribute(n)) e.removeAttribute(n); } else if (e.getAttribute(n) !== w) e.setAttribute(n, w); }

  function baueAnsichtKnoepfe() {
    if (!ansichtBox) return;
    var doc = LW.zustand.doc;
    var pres = !!(doc && doc.art === 'praesentation');
    var lern = LW.zustand.modus === 'lernende';
    var liste = ansichtListe(pres, lern), satz = pres ? 'praesentation' : 'dokument';

    if (ansichtSatz !== satz || ansichtBox.children.length !== liste.length) {
      ansichtBox.textContent = '';
      ansichtSatz = satz;
      liste.forEach(function (a) {
        var b = el('button', {
          type: 'button',
          class: 'lw-st-btn lw-st-ansicht-btn lw-w',
          'aria-label': a.titel,
          'data-tipp': a.titel,
          'data-tipp-lage': 'oben'
        }, [ui.sym(a.sym)]);
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () {
          if (a.befehl) LW.fuehreAus(a.befehl);
          else if (a.aktion) a.aktion();
          aktualisiere();
        });
        ansichtBox.appendChild(b);
      });
    }

    liste.forEach(function (a, i) {
      var b = ansichtBox.children[i], gedrueckt = null, tipp = a.titel, gesperrt = false;
      if (a.gedrueckt != null) gedrueckt = a.gedrueckt ? 'true' : 'false';
      else if (a.befehl && LW.befehle[a.befehl] && LW.befehle[a.befehl].gedrueckt) gedrueckt = LW.befehle[a.befehl].gedrueckt() ? 'true' : 'false';
      if (a.befehl && LW.befehlAktiv) {
        var r = LW.befehlAktiv(a.befehl);
        if (r !== true) { gesperrt = true; if (typeof r === 'string') tipp = a.titel + ' · ' + r; }
      }
      setzeMerkmal(b, 'aria-label', a.titel);
      setzeMerkmal(b, 'data-tipp', tipp);
      setzeMerkmal(b, 'aria-pressed', gedrueckt);
      setzeMerkmal(b, 'aria-disabled', gesperrt ? 'true' : null);
    });
  }

  function baue() {
    var status = document.getElementById('lw-status');
    if (!status) return;
    var mitte = status.querySelector('.lw-status-mitte');
    var rechts = status.querySelector('.lw-status-rechts');
    if (!rechts) return;

    /* Sprache + Barrierefreiheit neben dem Wortzaehler in der Mitte */
    if (mitte && !boxMitte) {
      spracheBtn = el('button', {
        type: 'button', class: 'lw-status-knopf lw-st-meta',
        'aria-label': 'Prüfsprache einstellen', 'data-tipp': 'Prüfsprache wählen', 'data-tipp-lage': 'oben',
        text: 'Deutsch (CH)'
      });
      spracheBtn.addEventListener('click', function () { LW.fuehreAus('sprache.pruefsprache'); });

      zugangBtn = el('button', {
        type: 'button', class: 'lw-status-knopf lw-st-meta lw-st-zugang',
        'aria-label': 'Barrierefreiheit prüfen', 'data-tipp': 'Barrierefreiheit prüfen', 'data-tipp-lage': 'oben'
      }, [ui.sym('zugang'), el('span', { text: 'Barrierefreiheit' })]);
      zugangBtn.addEventListener('click', function () { LW.fuehreAus('barrierefrei.pruefen'); });

      boxMitte = el('span', { id: 'lw-status-pruef', class: 'lw-st-pruef' }, [spracheBtn, zugangBtn]);
      mitte.appendChild(boxMitte);
    }

    /* Rechts: Ansichtsknoepfe | Zoomregler | Einpassen | Stimmung */
    if (!boxRechts) {
      var gr = (E && E.ZOOM) ? E.ZOOM : { min: 0.4, max: 2 };
      ansichtBox = el('div', { id: 'lw-status-ansicht', class: 'lw-st-ansicht', role: 'group', 'aria-label': 'Ansichten' });

      minusBtn = el('button', {
        type: 'button', class: 'lw-st-btn lw-w', 'aria-label': 'Verkleinern',
        'data-tipp': 'Verkleinern', 'data-tipp-lage': 'oben'
      }, [ui.sym('minus')]);
      minusBtn.addEventListener('click', function () { schritt(-1); });

      regler = document.createElement('input');
      regler.type = 'range';
      regler.className = 'lw-st-regler';
      regler.min = String(Math.round(gr.min * 100));
      regler.max = String(Math.round(gr.max * 100));
      regler.step = '5';
      regler.value = '100';
      regler.setAttribute('aria-label', 'Zoom in Prozent');
      regler.addEventListener('input', function () {
        if (E && E.zoomGleiten) E.zoomGleiten(Number(regler.value) / 100);
        aktualisiereZoom();
      });

      plusBtn = el('button', {
        type: 'button', class: 'lw-st-btn lw-w', 'aria-label': 'Vergrössern',
        'data-tipp': 'Vergrössern', 'data-tipp-lage': 'oben'
      }, [ui.sym('plus')]);
      plusBtn.addEventListener('click', function () { schritt(1); });

      /* Zoomwert als Zahlenfeld (B7): Zahl tippen + Enter oder Feld verlassen setzt den Zoom (40 bis 200 %); das «%» daneben setzt weiter auf 100 %. */
      wertBtn = el('input', {
        type: 'number', class: 'lw-eingabe lw-eingabe--zahl', id: 'lw-status-zoom-wert', inputmode: 'numeric',
        min: String(Math.round(gr.min * 100)), max: String(Math.round(gr.max * 100)), step: '1', value: '100',
        'aria-label': 'Zoom in Prozent', style: 'width:60px;min-height:24px;height:24px;padding:0 6px;font-size:inherit'
      });
      var zoomUebernehmen = function () {
        var v = parseFloat(String(wertBtn.value).replace(',', '.'));
        if (!isFinite(v)) { aktualisiereZoom(); return; }
        v = Math.max(gr.min * 100, Math.min(gr.max * 100, Math.round(v)));
        wertBtn.value = String(Math.round(v));
        if (E && E.zoomGleiten) E.zoomGleiten(v / 100);
        aktualisiereZoom();
      };
      wertBtn.addEventListener('change', zoomUebernehmen);
      wertBtn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); zoomUebernehmen(); } });
      var hundertBtn = el('button', {
        type: 'button', class: 'lw-st-prozent lw-w', 'aria-label': 'Zoom auf 100 % setzen',
        'data-tipp': 'Auf 100 % setzen', 'data-tipp-lage': 'oben', text: '%'
      });
      hundertBtn.addEventListener('click', function () { if (E && E.zoomGleiten) E.zoomGleiten(1); });

      var einpassenBtn = el('button', {
        type: 'button', class: 'lw-st-btn lw-w', 'aria-label': 'Seite einpassen',
        'data-tipp': 'Seite einpassen', 'data-tipp-lage': 'oben'
      }, [ui.sym('einpassen')]);
      einpassenBtn.addEventListener('click', function () { if (E && E.zoomEinpassen) E.zoomEinpassen(); });

      stimmungBtn = el('button', {
        type: 'button', class: 'lw-st-btn lw-w', 'aria-label': 'Hintergrundstimmung wechseln',
        'data-tipp': 'Stimmung wechseln', 'data-tipp-lage': 'oben'
      }, [ui.sym('stimmung')]);
      stimmungBtn.addEventListener('click', function () { if (LW.glas) LW.glas.naechsteStimmung(); });

      var zoomGruppe = el('div', { id: 'lw-status-zoom', class: 'lw-st-zoom', role: 'group', 'aria-label': 'Zoom' }, [
        minusBtn, regler, plusBtn, wertBtn, hundertBtn, einpassenBtn, stimmungBtn
      ]);

      boxRechts = el('div', { class: 'lw-st-rechts-neu' }, [
        ansichtBox,
        el('i', { class: 'lw-strich lw-st-trenner', 'aria-hidden': 'true' }),
        zoomGruppe
      ]);

      var ort = document.getElementById('lw-status-ort');
      if (ort && ort.parentNode === rechts) rechts.insertBefore(boxRechts, ort);
      else rechts.appendChild(boxRechts);
    }

    document.body.classList.add('lw-status-neu');
    aktualisiere();
  }

  function aktualisiereZoom() {
    if (!regler || !wertBtn) return;
    var gr = (E && E.ZOOM) ? E.ZOOM : { min: 0.4, max: 2 };
    var ziel = E && E.zoomZiel ? E.zoomZiel() : (LW.zustand.zoom || 1);
    var p = Math.round(ziel * 100);
    if (Number(regler.value) !== p && document.activeElement !== regler) regler.value = String(p);
    if (document.activeElement !== wertBtn && wertBtn.value !== String(p)) wertBtn.value = String(p);
    if (minusBtn) {
      if (ziel <= gr.min + 0.001) minusBtn.setAttribute('aria-disabled', 'true');
      else minusBtn.removeAttribute('aria-disabled');
    }
    if (plusBtn) {
      if (ziel >= gr.max - 0.001) plusBtn.setAttribute('aria-disabled', 'true');
      else plusBtn.removeAttribute('aria-disabled');
    }
  }

  function aktualisiereStimmung() {
    if (!stimmungBtn || !LW.glas) return;
    var name = LW.glas.stimmung ? LW.glas.stimmung() : 'Abend';
    stimmungBtn.setAttribute('aria-label', 'Hintergrundstimmung wechseln, jetzt ' + name);
    stimmungBtn.setAttribute('data-tipp', 'Stimmung: ' + name);
  }

  function aktualisiere() {
    var imEditor = !!(LW.zustand.doc && LW.zustand.ansicht === 'editor');
    if (boxMitte) boxMitte.hidden = !imEditor;
    if (boxRechts) boxRechts.hidden = !imEditor;
    if (!imEditor) return;
    baueAnsichtKnoepfe();
    aktualisiereZoom();
    aktualisiereStimmung();
  }

  LW.an('start', baue);
  LW.an('zoom', aktualisiereZoom);
  LW.an('stimmung', aktualisiereStimmung);
  ['ansicht', 'modus', 'doc-geladen', 'doc-geaendert', 'auswahl'].forEach(function (ev) {
    LW.an(ev, aktualisiere);
  });
})();

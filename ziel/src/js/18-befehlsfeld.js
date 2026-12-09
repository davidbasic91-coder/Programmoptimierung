/* == 18-befehlsfeld.js: Befehle und Suche (⌘K). Findet Befehle, die 60 Funktionen und Seiten. Besitzer: Paket Bauteile ==
   Glas-Design: ein Vordergrundfenster aus Glas (ui.fensterAuf/-Zu), das Interface dahinter weicht zurück. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;
  var offen = null;

  /* Alle Teile eines Reiters (neues Format mit gruppen/stapel/zeilen oder flaches teile-Array) durchlaufen */
  function durchlaufeTeile(r, fn) {
    function geh(t) {
      if (!t || typeof t !== 'object') return;
      if (t.f || t.b || t.haken) fn(t);
      if (t.stapel) t.stapel.forEach(geh);
      if (t.zeilen) t.zeilen.forEach(function (z) { (z || []).forEach(geh); });
    }
    if (Array.isArray(r.gruppen)) {
      r.gruppen.forEach(function (g) { (g.teile || []).forEach(geh); });
    } else if (Array.isArray(r.teile)) {
      r.teile.forEach(geh);
    }
  }

  function bandReiterFuerSuche() {
    var B = LW.BAND;
    if (!B) return [];
    if (Array.isArray(B)) return B;
    var pres = !!(LW.zustand.doc && LW.zustand.doc.art === 'praesentation');
    var haupt = pres ? (B.praesentation || []) : (B.dokument || []);
    var neben = pres ? (B.dokument || []) : (B.praesentation || []);
    return haupt.concat(neben, B.kontext || [], B.verborgen || []);
  }

  /* Zusätzliche Suchwörter für einzelne Befehle (zum Titel und zur Befehls-ID) */
  var SUCHWOERTER = {
    'dokument.neu': 'neues dokument vorlage plakat poster a3 a2 lernkontrolle prüfung pruefung test arbeitsblatt',
    'kette.verknuepfen': 'verketten verkettung textfluss textrahmen',
    'kette.trennen': 'verketten verkettung textfluss textrahmen',
    'kette.zeigen': 'verketten verkettung textfluss textrahmen',
    'absatz.seitenumbruch': 'seitenumbruch textfluss umbruch',
    'absatz.abschnitt': 'abschnittsumbruch abschnitt umbruch textfluss layout',
    'fluss.einschalten': 'textfluss einschalten ein seiten verketten',
    'fluss.ausschalten': 'textfluss ausschalten aus seiten trennen',
    'fluss.verbinden': 'textstrom verbinden seiten hauptrahmen fluss textfluss vorschau layout',
    'nummerierung.neu': 'zahlenformat neues nummerierung liste definition word',
    'nummerierung.anwenden': 'nummerierung liste anwenden zahlenformat',
    'nummerierung.neuBeginnen': 'neu beginnen nummerierungswert festlegen bei 1 anfangen liste',
    'nummerierung.bearbeiten': 'nummerierung liste bearbeiten zahlenformat definition',
    'objekt.anker-inline': 'verankern anker mit text in zeile inline zeichen objekt bild form',
    'objekt.anker-ueber': 'verankern anker über dem text vor dem text objekt bild form',
    'objekt.anker-eigen': 'verankern anker eigene position absatz objekt bild form',
    'objekt.anker-loesen': 'anker lösen loesen verankerung aufheben objekt',
    'objektformat.neu': 'objektformat tabellenformat zellenformat neu aus auswahl anlegen format',
    'objektformat.anwenden': 'objektformat tabellenformat zellenformat anwenden format',
    'objektformat.bearbeiten': 'objektformat tabellenformat zellenformat bearbeiten format ändern',
    'objektformat.loesen': 'objektformat tabellenformat zellenformat lösen loesen format entfernen',
    'objektformat.abweichungenLoeschen': 'objektformat tabellenformat zellenformat abweichungen löschen zurücksetzen format',
    'zeichenvorlage.setzen': 'zeichenvorlage zeichenformat betont hervorgehoben text formatvorlage',
    'absatz.zusammenhalten': 'zusammenhalten textfluss umbruch',
    'objekt.einrasten': 'intelligente führungslinien führungslinien einrasten objektkanten',
    'raster.zeigen': 'raster anzeigen gitter',
    'grundlinie.zeigen': 'grundlinienraster grundlinien grundlinie raster zeilenraster',
    'grundlinie.einstellen': 'grundlinienraster grundlinien abstand baseline grid',
    'raster.ausrichten': 'am raster ausrichten einrasten gitter',
    'seite.farbe': 'seitenfarbe hintergrund hintergrundfarbe seitenhintergrund papierfarbe entwurf',
    'seite.doppelseiten': 'doppelseiten druckbogen buch aufgeschlagen linke rechte seite bundsteg ränder spiegeln layout seite einrichten ansicht',
    'export.pdf-doppelseiten': 'doppelseiten pdf druckbogen speichern exportieren export ansicht',
    'seite.wasserzeichen': 'wasserzeichen entwurf vertraulich kopie muster stempel hintergrund seitenhintergrund',
    'rahmen.autofit-aus': 'autoanpassen automatisch anpassen textanpassung textfeld form kein feste grösse',
    'rahmen.autofit-text': 'autoanpassen automatisch anpassen textanpassung überlauf verkleinern schrift schrumpfen textfeld form',
    'rahmen.autofit-form': 'autoanpassen automatisch anpassen textanpassung form wächst grösse höhe textfeld an text anpassen',
    'form.einfuegen': 'form formen grundform ellipse kreis oval rechteck viereck dreieck linie pfeil stern herz wolke sprechblase',
    'verlauf.zeigen': 'verlauf schritte historie rückgängig änderungen protokoll'
  };

  function eintraege() {
    var out = [], gesehenF = {}, reiterVonBefehl = {};
    function merkeFunktion(t, r, verborgen) {
      if (!t.f || gesehenF[t.f]) return;
      gesehenF[t.f] = true;
      var f = LW.funktion(t.f); if (!f) return;
      var echt = !!LW.echt[t.f];
      var namen = [f.name].concat(LW.FUNKTIONEN.filter(function (x) { return x.mergedInto === t.f; }).map(function (x) { return x.name; })).join(' ');
      var reiterText = verborgen ? '' : 'Reiter ' + r.name;
      out.push({ gruppe: 'Funktionen', titel: f.name, such: (LW.nummern(t.f) + ' ' + namen + ' ' + (t.kurz || '') + ' ' + (verborgen ? '' : r.name)).toLowerCase(), rechts: echt ? '' : 'noch nicht verfügbar', stand: echt ? 'echt' : 'gespielt',
        unter: reiterText, aktion: function () { LW.funktionAusfuehren(t.f); } });
    }
    bandReiterFuerSuche().forEach(function (r) {
      var verb = !!r.verborgen;
      durchlaufeTeile(r, function (t) {
        if (t.f) merkeFunktion(t, r, verb || !!t.verborgen);
        var bid = t.b || t.haken;
        if (bid && !verb && !reiterVonBefehl[bid]) reiterVonBefehl[bid] = r.name;
      });
    });
    /* Auch per M21 aus «Einfügen» ausgeblendete Funktionen (Werkzeugleiste) bleiben über ⌘K auffindbar */
    (LW.BAND_TEILE || []).forEach(function (r) {
      durchlaufeTeile(r, function (t) {
        if (t.f && !gesehenF[t.f]) merkeFunktion(t, r, true);
      });
    });
    Object.keys(LW.befehle).forEach(function (id) {
      var b = LW.befehle[id];
      if (id === 'befehlsfeld' || b.versteckt || b.funktion && LW.echt[b.funktion] === id) return;
      var rName = reiterVonBefehl[id] || '';
      out.push({ gruppe: 'Befehle', titel: b.titel, such: (b.titel + ' ' + id + ' ' + rName + ' ' + (SUCHWOERTER[id] || '')).toLowerCase(), kuerzel: b.kuerzel,
        unter: rName ? 'Reiter ' + rName : '', aktion: function () { LW.fuehreAus(id); }, gesperrt: LW.befehlAktiv(id) });
    });
    [['bibliothek', 'Bibliothek'], ['editor', 'Editor'], ['funktionen', 'Funktionsverzeichnis'], ['export', 'Export']].forEach(function (a) {
      out.push({ gruppe: 'Gehe zu', titel: a[1], such: ('gehe zu ' + a[1]).toLowerCase(), aktion: function () { LW.zeigeAnsicht(a[0]); } });
    });
    /* Jede Form einzeln auffindbar («Ellipse», «Kreis», «Oval»); gezeigt erst, wenn man etwas tippt (sonst wäre die Liste voller Formen) */
    if (LW.formen && LW.formen.eintraege && LW.befehle['form.einfuegen']) {
      var formSperre = LW.befehlAktiv('form.einfuegen');
      LW.formen.eintraege().forEach(function (f) {
        out.push({ gruppe: 'Formen', titel: f.name + ' einfügen', such: (f.name + ' ' + f.gruppe + ' ' + f.woerter + ' ' + f.id.replace(/-/g, ' ') + ' form').toLowerCase(), nurMitSuche: true,
          aktion: function () { LW.fuehreAus('form.einfuegen', f.form); }, gesperrt: formSperre });
      });
    }
    var d = LW.zustand.doc;
    if (d) d.seiten.forEach(function (s, i) {
      var text = '';
      s.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (!text && b.typ === 'absatz') text = LW.textAus(b.html).trim(); }); });
      var wort = d.art === 'praesentation' ? 'Folie' : 'Seite';
      out.push({ gruppe: wort + 'n', titel: wort + ' ' + (i + 1) + (text ? ': ' + text.slice(0, 50) : ''), such: (wort + ' ' + (i + 1) + ' ' + text).toLowerCase(),
        aktion: function () { LW.zeigeAnsicht('editor'); LW.editor.zeige(s.id); } });
    });
    return out;
  }
  function oeffne() {
    if (offen) { offen.schliessen(); return; }
    LW.editor.syncAusDom();
    var gemerkt = LW.editor.merkeAuswahl();
    var vorher = document.activeElement;
    function zurueck() { // Fokus dorthin, wo er vorher war: zum Knopf oder Reiter, sonst in den Text
      if (vorher && vorher !== document.body && document.body.contains(vorher) && !vorher.closest('.lw-rahmen') && vorher.focus) vorher.focus();
      else LW.editor.setzeAuswahl(gemerkt);
    }
    var alle = eintraege(), sichtbar = [], gewaehlt = 0;
    /* C3: Combobox mit Liste; die gewählte Option nennt aria-activedescendant, die Trefferzahl ein verstecktes Statusfeld */
    var eingabe = el('input', { type: 'text', placeholder: 'Befehl, Funktion oder Seite suchen', 'aria-label': 'Befehle und Suche', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'lw-bf-liste', 'aria-autocomplete': 'list' });
    var liste = el('div', { class: 'lw-bf-liste', id: 'lw-bf-liste', role: 'listbox', 'aria-label': 'Treffer' });
    var stand = el('div', { class: 'lw-nur-leser', role: 'status' });
    var feld = el('div', { class: 'lw-befehlsfeld', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Befehle und Suche' }, [eingabe, liste, stand]);
    var schleier = el('div', { class: 'lw-schleier lw-schleier--oben' }, feld);
    function zeichne() {
      var q = eingabe.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      sichtbar = alle.filter(function (e) { return q.every(function (w) { return e.such.indexOf(w) >= 0; }); });
      if (!q.length) sichtbar = sichtbar.filter(function (e) { return !e.nurMitSuche && (e.gruppe !== 'Befehle' || !e.gesperrt || e.gesperrt === true); });
      sichtbar = sichtbar.slice(0, 60);
      gewaehlt = Math.min(gewaehlt, Math.max(0, sichtbar.length - 1));
      liste.textContent = '';
      if (!sichtbar.length) {
        liste.appendChild(el('div', { class: 'lw-bf-leer', role: 'presentation', text: 'Nichts gefunden. Versuch ein anderes Wort.' }));
        eingabe.removeAttribute('aria-activedescendant');
        sage('Nichts gefunden.');
        return;
      }
      var gruppe = null;
      sichtbar.forEach(function (e, i) {
        if (e.gruppe !== gruppe) { gruppe = e.gruppe; liste.appendChild(el('div', { class: 'lw-bf-gruppe', role: 'presentation', text: gruppe })); }
        var rechts = el('span', { class: 'lw-bf-rechts' });
        if (e.kuerzel) rechts.appendChild(el('kbd', { text: e.kuerzel }));
        var z = el('div', { class: 'lw-bf-eintrag', role: 'option', id: 'lw-bf-o' + i, 'aria-selected': i === gewaehlt ? 'true' : 'false', data: { i: String(i) } },
          [el('span', { class: 'lw-bf-titel' }, [e.titel, e.unter ? el('small', { class: 'lw-text-leise', text: '  ' + e.unter }) : null]), rechts]);
        if (e.gesperrt && e.gesperrt !== true) {
          z.setAttribute('aria-disabled', 'true'); z.title = String(e.gesperrt); z.setAttribute('aria-description', String(e.gesperrt));
          var tz = z.querySelector('.lw-bf-titel');
          if (tz) {   // B2: Grund sichtbar unter dem Titel (Stil inline: 20-teile.css gehört nicht zu diesem Auftrag)
            var gz = el('small', { class: 'lw-bf-grund', text: 'Geht hier nicht: ' + String(e.gesperrt) });
            if (!document.getElementById('lw-bf-grund-stil')) {
              var st = document.createElement('style'); st.id = 'lw-bf-grund-stil';
              st.textContent = '.lw-bf-grund{display:block;font-size:12px;font-weight:500;line-height:1.3;white-space:normal;color:var(--text)}' +
                '.lw-bf-eintrag[aria-selected="true"] .lw-bf-grund{color:var(--auf-sand)}' +
                '.lw-bf-eintrag[aria-disabled="true"] .lw-bf-titel{white-space:normal}';
              document.head.appendChild(st);
            }
            tz.appendChild(gz);
          }
        }
        z.addEventListener('mousemove', function () { if (gewaehlt !== i) { gewaehlt = i; markiere(); } });
        z.addEventListener('click', function () { waehle(i); });
        liste.appendChild(z);
      });
      eingabe.setAttribute('aria-activedescendant', 'lw-bf-o' + gewaehlt);
      sage(sichtbar.length === 1 ? 'Ein Treffer.' : sichtbar.length + ' Treffer.');
    }
    var sageUhr = 0;
    function sage(text) { clearTimeout(sageUhr); sageUhr = setTimeout(function () { stand.textContent = text; }, 350); }   // erst nach einer Tipppause ansagen
    function markiere() {
      Array.prototype.forEach.call(liste.querySelectorAll('.lw-bf-eintrag'), function (z) {
        var an = z.getAttribute('data-i') === String(gewaehlt);
        z.setAttribute('aria-selected', an ? 'true' : 'false');
        if (an && z.scrollIntoView) z.scrollIntoView({ block: 'nearest' });
      });
      if (sichtbar.length) eingabe.setAttribute('aria-activedescendant', 'lw-bf-o' + gewaehlt);
    }
    function waehle(i) {
      var e = sichtbar[i]; if (!e) return;
      api.schliessen();
      LW.editor.setzeAuswahl(gemerkt);
      e.aktion();
    }
    var api = { schliessen: function () { if (offen !== api) return; offen = null; ui.fensterZu(schleier, feld, 'befehlsfeld'); } };
    eingabe.addEventListener('input', function () { gewaehlt = 0; zeichne(); });
    feld.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); gewaehlt = Math.min(sichtbar.length - 1, gewaehlt + 1); markiere(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); gewaehlt = Math.max(0, gewaehlt - 1); markiere(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); waehle(gewaehlt); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); api.schliessen(); zurueck(); }
      else if (ev.key === 'Tab') { ev.preventDefault(); eingabe.focus(); } // Fokus bleibt im Feld
    });
    schleier.addEventListener('mousedown', function (ev) { if (ev.target === schleier) api.schliessen(); });
    document.getElementById('lw-dialoge').appendChild(schleier);
    offen = api;
    ui.fensterAuf(schleier, feld, 'befehlsfeld');
    zeichne();
    eingabe.focus();
  }
  LW.befehl('befehlsfeld', { titel: 'Befehle und Suche', kuerzel: '⌘K', ausfuehren: oeffne });
})();

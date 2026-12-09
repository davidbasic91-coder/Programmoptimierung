/* == 14-band.js: Funktionsdaten, Befehlsdaten fuer LW.bandO_T, Kontext-Symbole, Band-Klappe, Verlaufsknoepfe und LW.bandHilfen. ==
   NO-01: Der alte Band-Zeichner und die alte Reiterleiste wurden entfernt; gezeichnet wird ausschliesslich
   ueber 14c-band-daten.js .. 14h-band-tastenhinweise.js. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;

  /* ---------- Daten der 68 Funktionen ---------- */
  function lies(id) { var t = document.getElementById(id); try { return t ? JSON.parse(t.textContent) : []; } catch (e) { return []; } }
  LW.FUNKTIONEN = lies('lw-daten-funktionen');
  LW.DC_BEFEHLE = lies('lw-daten-dc-befehle');
  LW.funktion = function (nr) { return LW.FUNKTIONEN.filter(function (f) { return f.id === nr; })[0] || null; };
  LW.ETAPPEN = { 1: 'Kern', 2: 'Austausch', 3: 'Dossier', 4: 'Gestalten und Einfügen', 5: 'Vorführen', 6: 'Sprache und Überarbeiten' };
  var etappeVon = {};
  [[1, 'W7 W11 W15 W17 W18 W19 W20 W21 W38 P6 P27'], [2, 'W29 W31 W35 W36 W37 P26'], [3, 'W22 W23 W24 W25 W26 W27 W28 W30'],
   [4, 'W32 W33 W34 P1 P2 P3 P4 P5 P7 P8 P12 P13 P15'], [5, 'P14 P17 P18 P19 P20 P21 P22 P23 P24'], [6, 'W1 W2 W3 W4 W5 W6 W8 W9 W10 W12 W13 W14 W16']]
    .forEach(function (x) { x[1].split(' ').forEach(function (nr) { etappeVon[nr] = x[0]; }); });
  LW.etappe = function (nr) { var f = LW.funktion(nr); if (f && f.mergedInto) nr = f.mergedInto; return etappeVon[nr] || null; };
  var einschr = {
    W1: 'nur Deutsch (Schweiz)', W2: 'nur Deutsch (Schweiz); einzelne Absätze lassen sich von der Prüfung ausnehmen', W5: 'im PDF nur mit Trennmustern', W9: 'nur Vorlesen, mit der Stimme des Geräts; Diktieren ist auf Wunsch nicht gebaut',
    W16: 'der Schutz im Werkzeug schützt vor Versehen; wirklich verschlüsselt ist nur die Projektdatei mit Kennwort; in Word nur schwach', W29: 'Felder im PDF ja, in Word einfacher', W32: 'im Export als Formen', W33: 'in Word als Bild',
    W34: 'im Export als Bild', W35: 'die Prüfung geht, ein barrierefreies PDF ist schwierig', W36: 'nicht jede Formatierung', W37: 'nicht jede Formatierung', P26: 'nicht jede Formatierung',
    W38: 'direktes Drucken ist im Browser gesperrt, der Weg geht über das PDF', P2: 'Import unvollständig', P3: 'Import unvollständig', P4: 'Import unvollständig',
    P14: 'bis 20 MB je Datei', P18: 'das zweite Fenster öffnest du selbst', P20: 'in PowerPoint noch nicht am Gerät geprüft', P21: 'in PowerPoint gehen nur Eingänge, Verschwinden und Ausblenden, der Rest wird Einblenden', P23: 'neben dem Chat ist das Mikrofon gesperrt, im eigenen Browser-Tab und in der App geht es'
  };
  var zusatz = { W3: 1, W6: 1, W10: 1 };
  LW.weggelassen = { W13: 'Änderungen nachverfolgen ist auf Wunsch nicht gebaut. Zum Nachsehen, was sich geändert hat, gibt es «Vergleichen».' };
  LW.einstufung = function (nr) {
    if (zusatz[nr]) return 'Nur mit Zusatzdienst möglich («Frage an Claude»; der Text geht dabei an Claude).';
    if (einschr[nr]) return 'Mit Einschränkung möglich: ' + einschr[nr] + '.';
    return 'Im Werkzeug möglich.';
  };
  LW.nummern = function (nr) {
    var zus = LW.FUNKTIONEN.filter(function (f) { return f.mergedInto === nr; }).map(function (f) { return f.id; });
    return [nr].concat(zus).join(' / ');
  };
  var STAND = { j: 'ja', t: 'teilweise', n: 'nicht gefunden', u: 'unklar' };
  LW.standChip = function (wert) { return el('span', { class: 'lw-chip lw-chip--' + (STAND[wert] ? wert : 'u'), text: STAND[wert] || 'unklar' }); };

  /* ---------- Auskunft für «noch nicht verfügbar» ---------- */
  LW.auskunft = function (nr) {
    var f = LW.funktion(nr); if (!f) return;
    var echt = !!LW.echt[nr], et = LW.etappe(nr);
    var zeilen = [nr].concat(LW.FUNKTIONEN.filter(function (x) { return x.mergedInto === nr; }).map(function (x) { return x.id; })).map(function (id) {
      var x = LW.funktion(id);
      return el('tr', {}, [el('td', { class: 'lw-spalte-id', text: id }), el('td', { text: x.name }),
        el('td', {}, LW.standChip(x.designcraft)), el('td', {}, LW.standChip(x.wordcraft)), el('td', {}, LW.standChip(x.deckcraft))]);
    });
    var inhalt = el('div', {}, [
      el('p', {}, [el('span', { class: 'lw-marke-stand lw-marke-stand--' + (echt ? 'echt' : 'gespielt'), text: echt ? 'verfügbar' : 'noch nicht verfügbar' }),
        ' ', echt ? 'Diese Funktion arbeitet mit deinem Inhalt.' : (LW.weggelassen[nr] || 'Diese Funktion ist hier noch nicht verfügbar. Der Knopf zeigt darum nur diese Auskunft.')]),
      el('p', { text: LW.weggelassen[nr] && !echt ? 'Nicht geplant.' : (et ? 'Geplant im Bereich «' + LW.ETAPPEN[et] + '». ' : '') + LW.einstufung(nr) }),
      el('h3', { text: 'Vergleich der drei Programme' }),
      el('table', { class: 'lw-tabelle-ui' }, [
        el('thead', {}, el('tr', {}, ['Nr.', 'Funktion', 'DesignCraft', 'WordCraft', 'DeckCraft'].map(function (t) { return el('th', { text: t }); }))),
        el('tbody', {}, zeilen)]),
      el('p', { class: 'lw-text-leise', text: 'Stand der Programme: aus Befehlsliste und Code-Lesen, nicht getestet.' })
    ]);
    ui.dialog({ titel: LW.nummern(nr) + ' · ' + f.name, breite: 640, inhalt: inhalt,
      knoepfe: [{ text: 'Alle Funktionen ansehen', art: 'ghost', aktion: function () { LW.zeigeAnsicht('funktionen'); } }, { text: 'Schliessen', art: 'haupt' }] });
  };
  LW.funktionAusfuehren = function (nr) {
    if (LW.echt[nr]) return LW.fuehreAus(LW.echt[nr]);
    LW.auskunft(nr); return false;
  };

  /* ---------- Helfer für Menüs, Fokus, Tipps und Zustände (LW.bandHilfen) ---------- */
  function F(nr, kurz, sym, menu, mehr) { return zu({ f: nr, kurz: kurz, sym: sym, menu: menu }, mehr); }
  function B(befehl, kurz, sym, mehr) { return zu({ b: befehl, kurz: kurz, sym: sym }, mehr); }
  function M(reiter, kurz, sym, wort) { return { b: 'material.zeigen', kurz: kurz, sym: sym, material: reiter, name: kurz + ' (Material)', tipp: kurz, wort: !!wort }; }
  function zu(t, mehr) { if (mehr) Object.keys(mehr).forEach(function (k) { t[k] = mehr[k]; }); return t; }
  function zielName() { var id = LW.zielVorlage ? LW.zielVorlage() : null, d = LW.zustand.doc; return id && d && d.vorlagen[id] ? d.vorlagen[id].name : null; }
  function zielWert(feld) {
    var d = LW.zustand.doc; if (!d) return null;
    var dw = LW.direkt ? LW.direkt.wert(feld) : null; if (dw != null) return dw;
    var id = LW.zielVorlage ? LW.zielVorlage() : null, v = (id && d.vorlagen[id]) || d.vorlagen.standard;
    return v ? v[feld] : null;
  }
  function komma(z) { return String(z).replace('.', ','); }
  function befehlFuer(feld) { return LW.direkt ? LW.direkt.befehl(feld) : 'vorlage.' + feld; }
  function zielText(feld) { return LW.direkt ? LW.direkt.ziel(feld) : null; }

  function mitFokus(fn) {
    var vor = document.activeElement, band = document.getElementById('lw-band');
    var merk = vor && band && band.contains(vor) && vor.matches(':focus-visible') ? vor : null;
    if (LW.editor && LW.editor.stelleAuswahlWieder) LW.editor.stelleAuswahlWieder();   // M-06: Feld im Band hat die Markierung aus dem Text genommen
    var erg = fn();
    if (merk) {
      var zurueck = function () {
        var a = document.activeElement;
        if (a === merk || !document.body.contains(merk) || merk.hidden) return;
        if (!a || a === document.body || (a.classList && a.classList.contains('lw-rahmen'))) merk.focus({ preventScroll: true });
      };
      zurueck(); requestAnimationFrame(zurueck); setTimeout(zurueck, 120);
    }
    return erg;
  }
  function menuAn(anker, x, y, eintraege) {
    eintraege = eintraege.map(function (e) {
      if (!e || e === 'trenner' || !e.aktion) return e;
      var k = {}; Object.keys(e).forEach(function (n) { k[n] = e[n]; });
      k.aktion = function () { return mitFokus(e.aktion); };
      return k;
    });
    var m = ui.menu(x, y, eintraege);
    if (!m || !m.parentNode) return m;
    var lage = m.parentNode;
    anker.setAttribute('aria-expanded', 'true'); anker.lwMenu = m;
    var mo = new MutationObserver(function () {
      if (lage.contains(m)) return;
      mo.disconnect();
      if (anker.lwMenu === m) { anker.lwMenu = null; anker.setAttribute('aria-expanded', 'false'); }
    });
    mo.observe(lage, { childList: true });
    return m;
  }
  function wahlMenu(anker, eintraege, kopf) {
    var r = anker.getBoundingClientRect();
    var m = menuAn(anker, r.left, r.bottom + 6, eintraege);
    if (!m) return null;
    m.classList.add('lw-band-menu');
    var knoepfe = m.querySelectorAll('.lw-menu-eintrag'), i = 0;
    eintraege.forEach(function (e) {
      if (!e || e === 'trenner') return;
      var b = knoepfe[i]; i += 1; if (!b) return;
      if (e.gewaehlt != null) { b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', e.gewaehlt ? 'true' : 'false'); }
      if (e.farbe) b.insertBefore(el('i', { class: 'lw-band-farbfeld', 'aria-hidden': 'true', style: { backgroundColor: e.farbe } }), b.firstChild);
    });
    if (kopf) m.insertBefore(el('div', { class: 'lw-band-menu-kopf', text: kopf }), m.firstChild);
    return m;
  }
  function trifftAlle(feld) { var dz = zielText(feld || 'farbe'); if (dz) return 'Gilt für den ' + (dz === 'dieser Absatz' ? 'Absatz' : 'markierten Text'); var n = zielName(); return n ? 'Ändert alle Absätze mit der Formatvorlage «' + n + '»' : null; }
  var ZEILEN = [1, 1.15, 1.25, 1.4, 1.5, 2];
  function menuZeilen(anker) {
    var akt = +zielWert('zeilenhoehe') || 0, werte = ZEILEN.slice();
    if (akt && werte.indexOf(akt) < 0) { werte.push(akt); werte.sort(function (a, b) { return a - b; }); }
    var direkt = !!zielText('zeilenhoehe'), n = zielName();
    var eintraege = werte.map(function (w) {
      return { text: komma(w === Math.round(w) ? w.toFixed(1) : w), gewaehlt: w === akt, aktion: function () { LW.fuehreAus(direkt ? 'text.zeilenabstand' : 'vorlage.zeilenhoehe', w); } };
    });
    if (direkt) {
      if (LW.direkt.wert('zeilenhoehe')) eintraege.push('trenner', { text: 'Zurück auf die Formatvorlage', aktion: function () { LW.fuehreAus('text.zeilenabstand', 'auto'); } });
      if (n) eintraege.push('trenner', { text: 'Für alle Absätze mit «' + n + '» …', aktion: function () {
        wahlMenu(anker, werte.map(function (w) { return { text: komma(w === Math.round(w) ? w.toFixed(1) : w), aktion: function () { LW.fuehreAus('vorlage.zeilenhoehe', w); } }; }), 'Ändert alle Absätze mit der Formatvorlage «' + n + '»'); } });
    }
    wahlMenu(anker, eintraege, direkt ? 'Gilt für den Absatz' : trifftAlle('zeilenhoehe'));
  }
  var farbWahl = null;
  function menuFarbe(anker) {
    var d = LW.zustand.doc, akt = String(zielWert('farbe') || '').toUpperCase(), nachFarbe = {}, folge = [];
    (LW.FARBROLLEN || []).forEach(function (x) {
      var hex = LW.farbe(d, '@' + x[0], null); if (!hex) return;
      if (!nachFarbe[hex]) { nachFarbe[hex] = []; folge.push(hex); }
      nachFarbe[hex].push(x[1]);
    });
    var eintraege = folge.map(function (hex) {
      return { text: nachFarbe[hex].join(' / '), farbe: hex, gewaehlt: hex === akt, aktion: function () { LW.fuehreAus(befehlFuer('farbe'), hex); } };
    });
    if (akt && folge.indexOf(akt) < 0) eintraege.unshift({ text: 'Jetzige Farbe', farbe: akt, gewaehlt: true, aktion: function () {} });
    eintraege.push('trenner');
    eintraege.push({ text: 'Andere Farbe …', aktion: function () {
      if (!farbWahl) {
        farbWahl = el('input', { type: 'color', class: 'lw-nur-leser', tabindex: '-1', 'aria-label': 'Andere Schriftfarbe wählen' });
        farbWahl.addEventListener('change', function () { LW.fuehreAus(befehlFuer('farbe'), farbWahl.value); });
        document.getElementById('lw-band').appendChild(farbWahl);
      }
      farbWahl.value = /^#[0-9A-F]{6}$/.test(akt) ? akt : '#2C100E';
      try { if (farbWahl.showPicker) farbWahl.showPicker(); else farbWahl.click(); } catch (e) { farbWahl.click(); }
    } });
    if (zielText('farbe') && LW.direkt.wert('farbe')) eintraege.push({ text: 'Automatisch (Farbe der Formatvorlage)', aktion: function () { LW.fuehreAus('text.farbe', 'auto'); } });
    wahlMenu(anker, eintraege, trifftAlle('farbe'));
  }
  function menuAusrichtung(anker) {
    var akt = LW.aktuelleAusrichtung ? LW.aktuelleAusrichtung() : null;
    wahlMenu(anker, [['links', 'Linksbündig'], ['mitte', 'Zentriert'], ['rechts', 'Rechtsbündig'], ['block', 'Blocksatz']].map(function (x) {
      return { text: x[1], gewaehlt: x[0] === akt, aktion: function () { LW.fuehreAus('text.aus-' + x[0]); } };
    }));
  }

  /* ---------- Vollstaendige Befehlsdaten (Symbole, Menues, Tipps) fuer LW.bandO_T und LW.bandAbdeckung() ---------- */
  var TEILE_QUELLE = [
    { id: 'start', name: 'Start', teile: [
      B('bearbeiten.einfuegen', 'Einfügen', 'klemmbrett', { name: 'Einfügen aus der Zwischenablage' }), B('bearbeiten.ausschneiden', 'Ausschneiden', 'schere'), B('bearbeiten.kopieren', 'Kopieren', 'kopie'),
      F('W18', 'Format übertragen', 'pinsel'),
      B('text.fett', 'Fett', 'fett'), B('text.kursiv', 'Kursiv', 'kursiv'), B('text.unterstrichen', 'Unterstrichen', 'unterstrichen'),
      B('vorlage.farbe', 'Schriftfarbe', null, { farbe: true, oeffne: menuFarbe, vorlage: true }),
      F('W21', 'Textmarker', 'marker', function () {
        return LW.MARKERFARBEN.map(function (fb) { return { text: LW.MARKERNAMEN[fb], aktion: function () { LW.fuehreAus('text.marker', fb); } }; })
          .concat(['trenner', { text: 'Marker entfernen', aktion: function () { LW.fuehreAus('text.marker', 'keine'); } }]); }, { tipp: 'Hervorheben (Textmarker)' }),
      B('text.format-weg', 'Formatierung löschen', 'format-weg', { tipp: 'Direkte Formatierung entfernen (Schrift, Grösse, Farbe, Zeilenabstand)' }),
      B('liste.punkt', 'Aufzählung', 'liste-punkt'), B('liste.nummer', 'Nummerierung', 'liste-nummer'),
      F('W19', 'Listen', 'einzug', function () { return [
        { text: 'Aufzählung', aktion: function () { LW.fuehreAus('liste.punkt'); } }, { text: 'Nummerierung', aktion: function () { LW.fuehreAus('liste.nummer'); } }, 'trenner',
        { text: 'Einrücken', kuerzel: 'Tab', aktion: function () { LW.fuehreAus('liste.einruecken'); } }, { text: 'Ausrücken', kuerzel: '⇧Tab', aktion: function () { LW.fuehreAus('liste.ausruecken'); } }]; },
        { tipp: 'Listen: einrücken und ausrücken' }),
      B('text.ausrichtung', 'Ausrichtung', 'aus-links', { oeffne: menuAusrichtung, ausrichtung: true }),
      B('vorlage.zeilenhoehe', 'Zeilenabstand', 'zeilenabstand', { oeffne: menuZeilen, vorlage: true }),
      B('tabelle.werkzeug', 'Tabelle', 'tabelle'),
      B('ansicht.absatzmarken', 'Absatzmarken', 'absatzmarke', { tipp: 'Absatzmarken ein- oder ausblenden (⌘8)' }),
      F('W17', 'Formatvorlagen', 'vorlagen'),
      F('W11', 'Suchen und Ersetzen', 'suche') ] },
    { id: 'einfuegen', name: 'Einfügen', teile: [
      B('seite.neu', 'Neue Seite', 'plus', { name: 'Neue Seite einfügen', seitenWort: true }),
      F('W20', 'Tabelle', 'tabelle'), B('tabelle.stil', 'Tabellenstil', 'tabelle-stil'),
      F('P12', 'Bilder', 'bild', null, { material: 'fotos', verborgen: true }), F('P7', 'Formen', 'formen', null, { material: 'formen', verborgen: true }),
      F('W32', 'SmartArt', 'organigramm', null, { material: 'schaubilder', verborgen: true }), F('W33', 'Diagramme', 'diagramm-balken', null, { material: 'diagramme', verborgen: true }),
      F('W34', 'Formeln', 'formel'), F('P13', 'Symbole', 'stern', null, { material: 'icons', verborgen: true }),
      F('W30', 'Bausteine', 'bausteine'), B('kasten.einfuegen', 'Baustein (Kasten)', 'kasten'), B('sonderzeichen.zeigen', 'Sonderzeichen', 'omega'),
      B('autotext.einfuegen', 'Textbaustein einfügen', 'textbaustein'), B('autotext.zeigen', 'Textbausteine verwalten', 'ordner'), B('vault.suche', 'Im Vault suchen', 'suche'),
      F('P14', 'Video und Audio', 'video'), F('P15', 'Links', 'verbindung'), F('W27', 'Bildbeschriftung', 'beschriftung') ] },
    { id: 'material', name: 'Material', verborgen: true, teile: [
      M('fotos', 'Fotos', 'bild', true), M('illustrationen', 'Illustrationen', 'pinsel'), M('icons', 'Icons', 'stern', true), M('piktogramme', 'Piktogramme', 'sprechblase', true),
      M('emojis', 'Emojis', 'mat-smiley'), M('figuren', 'Figuren', 'mat-figur'),
      M('formen', 'Formen', 'formen', true), M('schaubilder', 'Schaubilder', 'organigramm'), M('diagramme', 'Diagramme', 'diagramm-balken'),
      M('muster', 'Muster', 'raster'), M('farben', 'Farben', 'palette', true), M('web', 'Im Web suchen', 'globus', true) ] },
    { id: 'gestaltung', name: 'Gestaltung', teile: [
      B('vorlagenpaket.zeigen', 'Vorlagen und Designsysteme', 'bibliothek'),
      F('P1', 'Folienformat', 'folie', null, { nur: 'praesentation' }), F('P2', 'Folienmaster', 'master', null, { nur: 'praesentation' }), F('P3', 'Folienlayouts', 'raster', null, { nur: 'praesentation' }),
      F('P4', 'Designs', 'palette'), F('P5', 'Foliennummern', 'folie-nummer', null, { nur: 'praesentation' }), F('P8', 'Ausrichten', 'ausrichten'),
      B('seite.quer', 'Quer / Hoch', 'seite-quer', { nur: 'dokument' }), B('seitenvorlage.zeigen', 'Aus Vorlage', 'seite-plus', { nur: 'dokument' }), F('W22', 'Kopf- und Fusszeile', 'kopffuss', null, { nur: 'dokument' }), F('W5', 'Silbentrennung', 'trennung'),
      F('P20', 'Übergänge', 'uebergang', null, { nur: 'praesentation' }), F('P21', 'Animationen', 'animation', null, { nur: 'praesentation' }) ] },
    { id: 'verweise', name: 'Verweise', teile: [
      F('W23', 'Inhaltsverzeichnis', 'gliederung', null, { nur: 'dokument' }), F('W24', 'Navigation', 'kompass'),
      F('W25', 'Fussnoten', 'fussnote', null, { nur: 'dokument' }), F('W26', 'Verweise und Links', 'lesezeichen') ] },
    { id: 'felder', name: 'Felder', teile: [
      F('W29', 'Ausfüllfelder', 'feld'), F('W31', 'Seriendruck', 'brief'), F('W28', 'Lehr- und Lernendenfassung', 'abschluss') ] },
    { id: 'pruefen', name: 'Prüfen', teile: [
      F('W7', 'Wörter zählen', 'zaehler'), F('W1', 'Rechtschreibung', 'abc-haken'), B('sprache.wellen', 'Wellenlinien', 'welle'), F('W2', 'Prüfsprache', 'globus'), F('W3', 'Grammatik', 'stift-linie'), F('W4', 'Autokorrektur', 'haken-doppelt'), F('W6', 'Thesaurus', 'buch-offen'),
      B('stilsuche.zeigen', 'Stilsuche', 'auge'), B('pruefregeln.zeigen', 'Prüfregeln', 'klemmbrett-haken'), B('pruefregeln.zeit', 'Zeitbilanz', 'sanduhr'), B('pruefregeln.lernziele', 'Lernziele prüfen', 'ziel'), F('W8', 'Lesbarkeit', 'buch'),
      F('W9', 'Vorlesen', 'lautsprecher'), F('W10', 'Übersetzen', 'pfeil-austausch'), F('W12', 'Kommentare', 'sprechblase'), F('W14', 'Vergleichen', 'vergleich'),
      F('W16', 'Schutz', 'schloss'), F('W35', 'Barrierefreiheit', 'zugang') ] },
    { id: 'ansicht', name: 'Ansicht', teile: [
      F('P6', 'Seiten sortieren', 'sortieren'), B('lineal.zeigen', 'Lineal', 'lineal'), B('pdfwerkstatt.zeigen', 'PDF-Werkstatt', 'pdf'),
      F('P17', 'Präsentation', 'abspielen', null, { nur: 'praesentation' }), F('P18', 'Referentenansicht', 'referent', null, { nur: 'praesentation' }), F('P19', 'Notizen (Folie oder Seite)', 'notizbuch'),
      F('P22', 'Zeichnen', 'stift'), F('P23', 'Aufzeichnen', 'mikrofon') ] },
    { id: 'export', name: 'Export', verborgen: true, teile: [
      F('W38', 'PDF', 'pdf', function () {
        function e(text, id) { var a = LW.befehlAktiv(id); return { text: text, aktion: function () { LW.fuehreAus(id); }, gesperrt: a === true ? null : (typeof a === 'string' ? a : 'Das geht gerade nicht.') }; }
        var d = LW.zustand.doc, m = [e('Als PDF speichern', 'export.pdf')];
        if (!d || d.art === 'dokument') m.push(e('Als Broschüre speichern', 'export.broschuere'));
        if (LW.befehle['export.pdf-doppelseiten'] && d && d.bogen) m.push(e('Als Doppelseiten speichern (PDF)', 'export.pdf-doppelseiten'));
        if (LW.befehle['export.pdf-formular']) m.push(e('Ausfüllbares PDF für Lernende speichern', 'export.pdf-formular'));
        m.push('trenner');
        m.push(LW.befehle['app.drucken'] && LW.befehlAktiv('app.drucken') === true ? e('Drucken', 'app.drucken')
          : { text: 'Drucken', aktion: function () {}, gesperrt: 'Direktes Drucken geht im Browser nicht. Speichere das PDF und drucke es von dort.' });
        return m; }, { name: 'Als PDF speichern', tipp: 'Als PDF oder Broschüre speichern' }),
      F('W37', 'Word', 'seite-runter', null, { name: 'Als Word-Datei speichern', tipp: 'Als Word-Datei speichern' }),
      F('P27', 'PowerPoint', 'folie-runter', null, { name: 'Als PowerPoint speichern', tipp: 'Als PowerPoint speichern' }),
      F('P24', 'Handzettel', 'drucker', null, { name: 'Handzettel als PDF speichern', tipp: 'Handzettel als PDF speichern', nur: 'praesentation' }),
      B('projekt.speichern', 'Projektdatei speichern', 'download'),
      F('W36', 'Word-Datei übernehmen', 'seite-hoch'), F('P26', 'PowerPoint übernehmen', 'folie-hoch'),
      B('import.html', 'HTML-Dossier übernehmen', 'globus'), B('projekt.laden', 'Projektdatei übernehmen', 'ordner'),
      F('W15', 'Sichern und Fassungen', 'sichern') ] }
  ];
  LW.BAND_TEILE = TEILE_QUELLE;

  /* ---------- Kontext-Menues und Kontext-Symbole (genutzt von 14e-band-kontext.js) ---------- */
  function wahlEintrag(befehl, arg, text, gewaehlt) {
    var a = LW.befehlAktiv(befehl);
    return { text: text, gewaehlt: gewaehlt, gesperrt: a === true ? null : (typeof a === 'string' && a ? a : 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(befehl, arg); } };
  }
  function menuFassung(anker) {
    var rs = LW.objekte ? LW.objekte.gewaehlteRahmen() : [];
    var staende = rs.map(function (r) { return r.fassung === 'lehr' || r.fassung === 'lern' ? r.fassung : 'alle'; });
    var stand = staende.length && staende.every(function (x) { return x === staende[0]; }) ? staende[0] : null;
    wahlMenu(anker, [['lehr', 'Nur für die Lehrperson'], ['lern', 'Nur für Lernende'], ['alle', 'Für beide Fassungen']].map(function (x) {
      return wahlEintrag('objekt.fassung-' + x[0], undefined, x[1], x[0] === stand);
    }), stand ? null : 'Die gewählten Objekte haben verschiedene Fassungen');
  }
  function tabelleHier() {
    var a = LW.editor && LW.editor.auswahl();
    var ks = LW.bandKontext && LW.bandKontext.stand ? LW.bandKontext.stand() : null;
    var id = a && a.inTabelle ? a.inTabelle.blockId : (ks && ks.blockId);
    var f = id ? LW.block(id) : null;
    return f && f.block.typ === 'tabelle' ? { block: f.block, zeile: a && a.inTabelle ? a.inTabelle.zeile : null } : null;
  }
  function kopfzeileAn() { var t = tabelleHier(); return !!t && t.block.kopfzeilen > 0; }
  function menuTabellenstil(anker) {
    var t = tabelleHier(); if (!t || !LW.tabellen) return;
    var jetzt = LW.tabellen.stilVon(t.block);
    wahlMenu(anker, LW.tabellen.stile.map(function (x) { return wahlEintrag('tabelle.stil', x.id, x.name, x.id === jetzt); }));
  }
  function menuAmpel(anker) {
    var t = tabelleHier(); if (!t || !LW.tabellen) return;
    var z = t.zeile != null && t.block.zeilen[t.zeile] ? t.block.zeilen[t.zeile][0] : null, jetzt = z ? z.ampel || 'keine' : null, farben = LW.tabellen.ampel;
    wahlMenu(anker, ['gr', 'ge', 'or', 'ro'].map(function (c) { return wahlEintrag('tabelle.ampel', c, farben[c].form + ' ' + farben[c].text, c === jetzt); })
      .concat(['trenner', wahlEintrag('tabelle.ampel', 'keine', 'Ohne Ampel', jetzt === 'keine')]));
  }
  function auswahlGesperrt() { return !!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return !!r.gesperrt; }); }
  function sperrGrund(t) {
    return t.sperrbar && auswahlGesperrt() ? 'Gesperrt, kann nicht ' + t.sperrbar + ' werden. Entsperren: Knopf «Entsperren», Rechtsklick oder ⌥⌘L.' : null;
  }
  function rahmenDabei() { return !!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return r.typ === 'text' || r.typ === 'bild'; }); }
  function formGewaehlt() { return !!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return r.typ === 'form'; }); }

  var KASTEN = '<rect x="3" y="4" width="18" height="16" rx="1.5"/>';
  var KSYMBOLE = {
    'ganz-vorn': '<rect x="8" y="8" width="12" height="12" rx="1.5" fill="currentColor"/><path d="M4 15V5a1 1 0 0 1 1-1h10"/>',
    'ganz-hinten': '<path d="M3 3h12v5H8v7H3z" fill="currentColor"/><rect x="8" y="8" width="13" height="13" rx="1.5"/>',
    'ebene-vor': '<rect x="3" y="9" width="12" height="12" rx="1.5"/><path d="M19 15V4"/><path d="m16 7 3-3 3 3"/>',
    'ebene-zurueck': '<rect x="3" y="3" width="12" height="12" rx="1.5"/><path d="M19 9v11"/><path d="m16 17 3 3 3-3"/>',
    'gruppieren': '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><rect x="7" y="7" width="6" height="6"/><rect x="11" y="11" width="6" height="6"/>',
    'gruppe-auf': '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M15 9h4V5"/><path d="M9 15H5v4"/>',
    'schloss-offen': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/>',
    'lage': '<path d="M12 3v18"/><path d="M3 12h18"/><path d="m9 6 3-3 3 3"/><path d="m9 18 3 3 3-3"/><path d="m6 9-3 3 3 3"/><path d="m18 9 3 3-3 3"/>',
    'dreh-rechts': '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    'dreh-links': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    'dreh-null': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><ellipse cx="12" cy="12" rx="2.5" ry="3.5"/>',
    'rahmen': '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>',
    'pipette': '<path d="m14 6 4 4"/><path d="M17 3a2.8 2.8 0 0 1 4 4l-3 3-4-4z"/><path d="m15 9-9 9-3 3 3-3v-3l9-9"/>',
    'papierkorb': '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 14h10l1-14"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    'ersetzen': '<path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 3v5h-5"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 21v-5h5"/>',
    'zuschneiden': '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/>',
    'prozent': '<path d="M5 1.5V17a2 2 0 0 0 2 2h15.5"/><path d="M1.5 5H17a2 2 0 0 1 2 2v15.5"/><path d="m15 9-6 6"/><circle cx="9.5" cy="9.5" r="1.4"/><circle cx="14.5" cy="14.5" r="1.4"/>',
    'verhaeltnis': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12V9h3"/><path d="M17 12v3h-3"/>',
    'alttext': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10"/><path d="M7 12h10"/><path d="M7 16h6"/>',
    'loesen': '<path d="M3 5h18"/><path d="M3 20h18"/><rect x="5" y="9" width="8" height="7" rx="1"/><path d="m15 14 5-5"/><path d="M16 9h4v4"/>',
    'in-text': '<path d="M3 5h18"/><path d="M3 20h18"/><rect x="3" y="9" width="8" height="7" rx="1"/><path d="M14 10h7"/><path d="M14 15h7"/>',
    'zeile-oben': '<rect x="3" y="13" width="18" height="8" rx="1.5"/><path d="M12 13v8"/><path d="M12 3v6"/><path d="M9 6h6"/>',
    'zeile-unten': '<rect x="3" y="3" width="18" height="8" rx="1.5"/><path d="M12 3v8"/><path d="M12 15v6"/><path d="M9 18h6"/>',
    'spalte-links': '<rect x="13" y="3" width="8" height="18" rx="1.5"/><path d="M13 12h8"/><path d="M6 9v6"/><path d="M3 12h6"/>',
    'spalte-rechts': '<rect x="3" y="3" width="8" height="18" rx="1.5"/><path d="M3 12h8"/><path d="M18 9v6"/><path d="M15 12h6"/>',
    'zeile-weg': '<rect x="3" y="3" width="18" height="7" rx="1.5"/><path d="m9 14 6 6"/><path d="m15 14-6 6"/>',
    'spalte-weg': '<rect x="3" y="3" width="7" height="18" rx="1.5"/><path d="m14 9 6 6"/><path d="m20 9-6 6"/>',
    'kopfzeile': KASTEN + '<path d="M3 9h18V5.5A1.5 1.5 0 0 0 19.5 4h-15A1.5 1.5 0 0 0 3 5.5z" fill="currentColor"/><path d="M12 9v11"/>',
    'teilen': '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/><path d="M4 6h16"/><path d="M4 17h16"/><path d="M2 12h3"/><path d="M10.5 12h3"/><path d="M19 12h3"/>',
    'breiten': KASTEN + '<path d="M9 4v16"/><path d="M15 4v16"/>',
    'sort-auf': '<path d="M6 20V4"/><path d="m3 7 3-3 3 3"/><path d="M12 7h3"/><path d="M12 12h6"/><path d="M12 17h9"/>',
    'sort-ab': '<path d="M6 4v16"/><path d="m3 17 3 3 3-3"/><path d="M12 7h9"/><path d="M12 12h6"/><path d="M12 17h3"/>',
    'rahmen-verkettet': '<rect x="3" y="3" width="9" height="8" rx="1.5"/><rect x="12" y="13" width="9" height="8" rx="1.5"/><path d="M12 7h4v6"/><path d="m14 11 2 2 2-2"/>',
    'rahmen-getrennt': '<rect x="3" y="3" width="9" height="8" rx="1.5"/><rect x="12" y="13" width="9" height="8" rx="1.5"/><path d="M12 7h4v2"/><path d="M16 12v1"/><path d="m14 11 2 2 2-2"/><path d="m5 19 6-6"/>',
    'seitenumbruch': '<path d="M6 10V4a1 1 0 0 1 1-1h7l4 4v3"/><path d="M3 12h3"/><path d="M10 12h4"/><path d="M18 12h3"/><path d="M6 14v6a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-6"/>',
    'absaetze-halten': '<path d="M3 8h11"/><path d="M3 16h11"/><path d="M17 5c2 0 3 1 3 3v2c0 1 .5 2 1.5 2-1 0-1.5 1-1.5 2v2c0 2-1 3-3 3"/>',
    'ampel': '<rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="7" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="17" r="1.8"/>'
  };
  if (LW.glas && LW.glas.symbol) Object.keys(KSYMBOLE).forEach(function (n) { LW.glas.symbol('k-' + n, KSYMBOLE[n], 24); });

  /* ---------- Weitere Helfer fuer 14d (marke, befehlVon, aktivVon, grundVon, tippVon, materialSchwebe) ---------- */
  function marke(nr) {
    var echt = !!LW.echt[nr];
    return el('span', { class: 'lw-marke-stand lw-marke-stand--' + (echt ? 'echt' : 'gespielt'), hidden: true, text: echt ? 'echt' : 'noch nicht verfügbar', data: { stand: echt ? 'echt' : 'gespielt' } });
  }
  function befehlVon(t) { return t.f ? LW.echt[t.f] : t.b; }
  function aktivVon(id) { return LW.befehlAktiv(id); }
  function grundVon(t) {
    var id = befehlVon(t);
    if (!id || !LW.befehle[id]) return null;
    var a = aktivVon(id);
    return a === true ? sperrGrund(t) : (typeof a === 'string' && a ? a : 'Das geht gerade nicht.');
  }
  function seitenWort() { var d = LW.zustand.doc; return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function kurzVon(t) { return t.seitenWort ? t.kurz.replace('Seite', seitenWort()) : t.kurz; }
  function nameVon(t) { return t.seitenWort ? (t.name || t.kurz).replace('Seite', seitenWort()) : (t.name || t.kurz); }
  function tippVon(t, grund) {
    var def = LW.befehle[befehlVon(t)], name = t.tipp || (t.seitenWort ? nameVon(t) : t.kurz);
    var dz = t.b === 'vorlage.farbe' ? zielText('farbe') : t.b === 'vorlage.zeilenhoehe' ? zielText('zeilenhoehe') : null;
    if (dz) name += ' · ' + dz;
    else if (t.vorlage && zielName()) name += ' · Formatvorlage «' + zielName() + '»';
    else if (def && def.kuerzel && !t.menu && !t.oeffne) name += ' (' + def.kuerzel + ')';
    return grund ? name + ' · ' + grund : name;
  }

  var schwebeUhr = null;
  function ohneHover() { return !!(window.matchMedia && window.matchMedia('(hover: none)').matches); }
  function schwebeGeht(b, t) {
    return !!(LW.material && LW.material.schwebe) && !b.hidden && !(t.f && grundVon(t)) && !(ui.dialogOffen && ui.dialogOffen()) && !document.querySelector('#lw-menues > .lw-menu');
  }
  function materialSchwebe(b, t) {
    b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('mouseenter', function () {
      clearTimeout(schwebeUhr);
      if (ohneHover()) return;
      if (LW.material && LW.material.vorbereiten && schwebeGeht(b, t)) LW.material.vorbereiten(t.material);
      schwebeUhr = setTimeout(function () { if (b.matches(':hover') && schwebeGeht(b, t)) LW.material.schwebe(b, t.material); }, 200);
    });
    b.addEventListener('mouseleave', function () { clearTimeout(schwebeUhr); if (LW.material && LW.material.schwebeWeg) LW.material.schwebeWeg(b); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' || e.altKey || e.metaKey || e.ctrlKey || !schwebeGeht(b, t)) return;
      e.preventDefault(); LW.material.schwebe(b, t.material, { tastatur: true });
    });
  }

  /* ---------- Drehregler Schriftgrösse (E12 zweite Darstellung im Popover) ---------- */
  var DREH = { MIN: 6, MAX: 72, START: -135, BOGEN: 270 }, drehEl = null, drehGezeigt = null;
  function punktAuf(w) { var r = (w - 90) * Math.PI / 180; return [38 + 31 * Math.cos(r), 38 + 31 * Math.sin(r)]; }
  function drehZeige(v) {
    if (!drehEl) return;
    drehGezeigt = v;
    var imBogen = Math.min(DREH.MAX, Math.max(DREH.MIN, v));
    var w = DREH.START + DREH.BOGEN * (imBogen - DREH.MIN) / (DREH.MAX - DREH.MIN);
    var p0 = punktAuf(DREH.START), p = punktAuf(w);
    var bogen = drehEl.querySelector('.lw-dreh-bogen');
    bogen.setAttribute('d', 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A31 31 0 ' + (w - DREH.START > 180 ? 1 : 0) + ' 1 ' + p[0].toFixed(2) + ' ' + p[1].toFixed(2));
    ['.lw-dreh-knauf', '.lw-dreh-punkt'].forEach(function (k) { var c = drehEl.querySelector(k); c.setAttribute('cx', p[0].toFixed(2)); c.setAttribute('cy', p[1].toFixed(2)); });
    drehEl.querySelector('b').textContent = komma(v);
    drehEl.setAttribute('aria-valuenow', String(imBogen));
    var n = zielName(), dz = zielText('groesse');
    drehEl.setAttribute('aria-valuetext', komma(v) + ' Punkt' + (dz ? ', ' + dz : n ? ', Formatvorlage «' + n + '»' : ''));
  }
  function drehSetze(v, zusammen) {
    v = Math.round(Math.min(DREH.MAX, Math.max(DREH.MIN, v)));
    if (v === zielWert('groesse')) { drehZeige(v); return; }
    if (mitFokus(function () { return LW.fuehreAus(befehlFuer('groesse'), { wert: v, zusammen: !!zusammen }); }) === false) { drehZeige(+zielWert('groesse') || 11); return; }
    drehZeige(v);
  }
  function drehSchritt(d) {
    var jetzt = +zielWert('groesse') || drehGezeigt || 11;
    drehSetze(d > 0 ? Math.floor(jetzt) + 1 : Math.ceil(jetzt) - 1);
  }
  function drehregler() {
    var NS = 'http://www.w3.org/2000/svg';
    function s(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
    var svg = s('svg', { viewBox: '0 0 76 76', 'aria-hidden': 'true' });
    svg.appendChild(s('circle', { class: 'lw-dreh-bahn', cx: 38, cy: 38, r: 31 }));
    svg.appendChild(s('path', { class: 'lw-dreh-bogen' }));
    svg.appendChild(s('circle', { class: 'lw-dreh-knauf', r: 7 }));
    svg.appendChild(s('circle', { class: 'lw-dreh-punkt', r: 3.5 }));
    drehEl = el('div', { class: 'lw-dreh', id: 'lw-band-dreh', role: 'slider', tabindex: '0', 'aria-label': 'Schriftgrösse der Formatvorlage',
      'aria-valuemin': String(DREH.MIN), 'aria-valuemax': String(DREH.MAX), 'aria-valuenow': '11', 'data-tipp': 'Schriftgrösse' }, [svg, el('b', { text: '11' })]);
    function ausMaus(e) {
      var r = drehEl.getBoundingClientRect();
      var w = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI;
      if (Math.abs(w) > 158) return;
      w = Math.min(135, Math.max(-135, w));
      drehSetze(DREH.MIN + (w - DREH.START) / DREH.BOGEN * (DREH.MAX - DREH.MIN), gezogen);
      gezogen = true;
    }
    var zieht = false, gezogen = false;
    drehEl.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      try { drehEl.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
      zieht = true; gezogen = false; drehEl.focus({ preventScroll: true }); ausMaus(e);
    });
    drehEl.addEventListener('pointermove', function (e) { if (zieht) ausMaus(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { drehEl.addEventListener(n, function () { zieht = false; }); });
    drehEl.addEventListener('wheel', function (e) { e.preventDefault(); if (e.deltaY) drehSchritt(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    drehEl.addEventListener('keydown', function (e) {
      var d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); drehSchritt(d); return; }
      if (e.key === 'Home') { e.preventDefault(); drehSetze(DREH.MIN); }
      if (e.key === 'End') { e.preventDefault(); drehSetze(DREH.MAX); }
      if (e.key === 'PageUp') { e.preventDefault(); drehSetze((+zielWert('groesse') || 11) + 4); }
      if (e.key === 'PageDown') { e.preventDefault(); drehSetze((+zielWert('groesse') || 11) - 4); }
    });
    function rund(zeichen, name, d) {
      var b = el('button', { type: 'button', class: 'lw-band-rund lw-band-rund--klein lw-w', 'aria-label': name, 'data-tipp': name, text: zeichen });
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { drehSchritt(d); });
      return b;
    }
    return el('div', { class: 'lw-band-regler', role: 'group', 'aria-label': 'Schriftgrösse der Formatvorlage' }, [rund('−', 'Schrift kleiner', -1), drehEl, rund('+', 'Schrift grösser', 1)]);
  }
  function fuelleDreh() {
    if (!drehEl || !document.body.contains(drehEl)) return;
    var n = zielName(), dz = zielText('groesse'), g = +zielWert('groesse') || 11, geht = (!!n || !!dz) && aktivVon(befehlFuer('groesse')) === true;
    drehZeige(g);
    drehEl.setAttribute('data-tipp', dz ? 'Schriftgrösse · ' + dz : n ? 'Schriftgrösse · Formatvorlage «' + n + '»' : 'Schriftgrösse der Formatvorlage');
    drehEl.setAttribute('aria-label', dz ? 'Schriftgrösse des markierten Textes' : n ? 'Schriftgrösse der Formatvorlage «' + n + '»' : 'Schriftgrösse der Formatvorlage');
    var regler = drehEl.parentNode;
    Array.prototype.forEach.call(regler.children, function (k) { if (geht) k.removeAttribute('aria-disabled'); else k.setAttribute('aria-disabled', 'true'); });
  }

  /* ---------- Werkzeugzeile ein- und ausklappen ---------- */
  function setzeKlappe(zu) {
    var band = document.getElementById('lw-band'), k = document.getElementById('lw-band-klappe');
    if (!band || !k) return;
    if (band.classList.contains('lw-band--zu') === !!zu) return;
    band.classList.toggle('lw-band--zu', !!zu);
    k.setAttribute('aria-expanded', zu ? 'false' : 'true');
    k.setAttribute('data-tipp', zu ? 'Werkzeugzeile ausklappen' : 'Werkzeugzeile einklappen');
    k.setAttribute('aria-label', zu ? 'Werkzeugzeile ausklappen' : 'Werkzeugzeile einklappen');
    if (!zu && LW.bandO && LW.bandO.ueberlauf && LW.bandO.ueberlauf.pruefeAlle) {
      requestAnimationFrame(function () { LW.bandO.ueberlauf.pruefeAlle(); });
    }
    requestAnimationFrame(function () { if (LW.glas && LW.glas.zonenLage) LW.glas.zonenLage(); });
  }
  LW.bandKlappe = function (zu) { var band = document.getElementById('lw-band'); if (zu == null) zu = band && !band.classList.contains('lw-band--zu'); setzeKlappe(zu); };

  /* ---------- Verlaufsknoepfe fuer 16b-schnellzugriff.js ---------- */
  LW.befehl('bearbeiten.rueckgaengig', { titel: 'Rückgängig', kuerzel: '⌘Z', ausfuehren: function () { return LW.rueckgaengig(); } });
  LW.befehl('bearbeiten.wiederholen', { titel: 'Wiederholen', kuerzel: '⇧⌘Z', ausfuehren: function () { return LW.wiederholen(); } });

  function aktualisiereVerlauf() {
    var v = LW.verlaufStand(), ru = document.querySelector('[data-verlauf="rueck"]'), wi = document.querySelector('[data-verlauf="vor"]');
    if (ru) {
      if (v.rueck) ru.removeAttribute('aria-disabled'); else ru.setAttribute('aria-disabled', 'true');
      ru.setAttribute('data-tipp', 'Rückgängig' + (v.letzter ? ': ' + v.letzter : '') + ' (⌘Z)');
    }
    if (wi) {
      if (v.vor) wi.removeAttribute('aria-disabled'); else wi.setAttribute('aria-disabled', 'true');
    }
  }

  LW.an('start', function () {
    var v = document.getElementById('lw-band-verlauf');
    if (v) {
      [['rueckgaengig', 'Rückgängig', 'rueck', '⌘Z', function () { LW.rueckgaengig(); }], ['wiederholen', 'Wiederholen', 'vor', '⇧⌘Z', function () { LW.wiederholen(); }]].forEach(function (x) {
        var b = el('button', { type: 'button', class: 'lw-band-rund lw-w', 'aria-label': x[1], 'data-tipp': x[1] + ' (' + x[3] + ')', 'data-verlauf': x[2], on: { click: x[4] } }, ui.sym(x[0]));
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        v.appendChild(b);
      });
    }
    var k = document.getElementById('lw-band-klappe');
    if (k) k.addEventListener('click', function () { LW.bandKlappe(); });
    aktualisiereVerlauf();
  });
  ['auswahl', 'doc-geaendert', 'doc-geladen', 'modus', 'ansicht'].forEach(function (e) { LW.an(e, aktualisiereVerlauf); });

  LW.bandHilfen = {
    mitFokus: mitFokus, menuAn: menuAn, wahlMenu: wahlMenu, grundVon: grundVon,
    tippVon: tippVon, befehlVon: befehlVon, marke: marke, nameVon: nameVon,
    kurzVon: kurzVon, aktivVon: aktivVon, zielName: zielName, zielWert: zielWert,
    befehlFuer: befehlFuer, zielText: zielText, menuFarbe: menuFarbe, menuZeilen: menuZeilen,
    menuAusrichtung: menuAusrichtung, menuFassung: menuFassung, menuTabellenstil: menuTabellenstil,
    menuAmpel: menuAmpel, kopfzeileAn: kopfzeileAn, sperrGrund: sperrGrund,
    rahmenDabei: rahmenDabei, formGewaehlt: formGewaehlt, tabelleHier: tabelleHier,
    drehregler: drehregler, fuelleDreh: fuelleDreh, materialSchwebe: materialSchwebe
  };
})();

/* == 14c-band-daten.js: Datenformat und Reiter-Zuordnung fuer das Office-Menueband (O-01, O-02). ==
   ================================================================================================
   DATENFORMAT FUER REITER (auch fuer Projekt 2 / Praesentationsreiter):
   ------------------------------------------------------------------------------------------------
   LW.BAND_O = {
     dokument:      [ Reiter, ... ],   // Normale Dokumente und Lernpfad-Dossiers (E18)
     praesentation: [ Reiter, ... ],   // Praesentationen (Projekt 2 kann dieses Array erweitern)
     kontext:       [ Reiter, ... ]    // Kontextreiter (befuellt von 14e-band-kontext.js)
   };

   Reiter:
     {
       id:      String,                // Eindeutige Reiter-ID, z. B. 'start', 'einfuegen', 'k-objekt'
       name:    String,                // Sichtbare Beschriftung (Deutsch, Schweizer ss)
       taste:   String?,               // Keytip-Buchstabe fuer NO-03 (z. B. 'R', 'N', 'G')
       kontext: Boolean?,              // true bei Kontextreitern
       wennDa:  function(stand)?,      // Nur bei kontext: true; gibt true zurueck wenn sichtbar
       gruppen: [ Gruppe, ... ]        // Gruppen, getrennt durch senkrechte Trennlinien
     }

   Gruppe (erzeugt via LW.bandO_G(id, teile, opt)):
     {
       id:    String,                  // Gruppen-ID
       name:  String?,                 // Name fuer Barrierefreiheit und Ueberlauf-Menueknopf
       sym:   String?,                 // Symbol fuer Ueberlauf-Menueknopf (O-11)
       prio:  Number,                  // Ueberlauf-Prioritaet (hohe Zahl klappt ZUERST ein; 1..10)
       fest:  Boolean,                 // true = klappt nie zum Menueknopf ein (z. B. Zwischenablage)
       titel: Boolean?,                // true = Gruppenname sichtbar ueber Feldern (nur Word-Layout)
       teile: [ Element, ... ]
     }

   Element (in gruppe.teile):
     1) Knopf (erzeugt via LW.bandO_T(spec) -> erbt automatisch Felder aus altem LW.BAND!):
        {
          b:         String?,          // Befehls-ID (LW.befehle)
          f:         String?,          // Funktions-ID (LW.FUNKTIONEN, z. B. 'W17')
          arg:       Any?,             // Optionales Befehlsargument
          gr:        'g'|'k'|'s',      // Knopfgrösse: g=gross (Karte), k=klein mit Wort, s=nur Symbol (rund)
          kurz:      String?,          // Beschriftung (erbt aus LW.BAND)
          name:      String?,          // Laengerer Name fuer aria-label (erbt aus LW.BAND)
          tipp:      String?,          // Namensschild-Text
          sym:       String?,          // Symbolname aus 05-symbole.js / 20-geruest.html / k-*
          glyph:     String?,          // Typografisches Zeichen statt SVG (z. B. 'A▲', 'Aa', 'x²')
          glyphKl:   String?,          // Optionale CSS-Klasse fuer das Glyph (z. B. 'streich', 'block')
          spiegel:   Boolean?,         // true = Symbol waagrecht gespiegelt (z. B. einzug -> ausruecken)
          geteilt:   Boolean?,         // true = geteilter Knopf (Hauptklick + Pfeil ▾ fuer Menue)
          pfeil:     Boolean?,         // true = einfacher Menueknopf mit Pfeil ▾
          menu:      function()?,      // Liefert Menue-Eintraege fuer ui.menu
          oeffne:    function(anker)?, // Eigenes Aufklappmenue
          gedrueckt: function()?,      // Schalter-Zustand (aria-pressed)
          farbe:     Boolean?,         // Schriftfarbe mit Farbbalken
          seitenWort:Boolean?,         // Ersetzt 'Seite' durch 'Folie' bei Praesentationen
          nur:       String?,          // Nur fuer 'dokument' oder 'praesentation'
          wenn:      function()?,      // Bedingte Sichtbarkeit (Kontextreiter)
          sperrbar:  String?,          // Sperrhinweis bei gesperrten Objekten
          taste:     String?           // Keytip-Taste innerhalb des Reiters (NO-03)
        }
     2) Stapel (senkrecht gestapelte Knöpfe, 2 oder 3 Zeilen):
        { stapel: [ Element, ... ] }
     3) Zeilen (2 waagrechte Reihen uebereinander, z. B. Schrift / Absatz):
        { zeilen: [ [ Element, ... ], [ Element, ... ] ] }
     4) Beschrifteter Zahlenblock (wie Word Layout: Einzug / Abstand):
        { titel: 'Einzug', zahlen: [ { zahl: 'einzug-links', label: 'Links:', einheit: 'cm', ... }, ... ] }
     5) Sonderarten (registriert ueber LW.bandO.teilTyp(typ, fn)):
        - { feld: 'schrift' | 'groesse' }         // Auswahlfeld Schriftart / Word-Groessenfeld + Drehregler
        - { katalog: 'formatvorlagen' | 'designs' } // Vorschau-Katalog mit Aufklappgalerie (O-04)
        - { haken: 'befehls.id', kurz: 'Label', taste: 'L' } // Kontrollkaestchen (role="checkbox")
        - { zahl: 'id', label: '...', einheit: 'cm', min, max, schritt, lese, schreibe }
        - { trenner: true }                       // Feiner Trennstrich innerhalb einer Zeile

   Hilfen:
     LW.bandO_T(spec)      -> loest spec gegen LW.BAND auf (erbt sym, menu, oeffne, tipp, kurz, name)
     LW.bandO_G(id, teile, opt) -> erzeugt eine Gruppe
     LW.bandAbdeckung()    -> gibt Array aller fehlenden alten IDs aus LW.BAND zurueck (Soll: [])
   ================================================================================================ */
(function () {
  'use strict';
  var LW = window.LW;
  var ALT = LW.BAND_TEILE || (Array.isArray(LW.BAND) ? LW.BAND : []);

  /* Alten Teil in LW.BAND suchen (per Funktion f oder Befehl b + arg) */
  function findeAlt(t) {
    var hit = null;
    ALT.forEach(function (r) {
      (r.teile || []).forEach(function (x) {
        if (!x || typeof x !== 'object' || hit) return;
        if (t.f && x.f === t.f) { hit = x; return; }
        if (t.b && x.b === t.b) {
          var a1 = x.arg == null ? null : JSON.stringify(x.arg);
          var a2 = t.arg == null ? null : JSON.stringify(t.arg);
          if (a1 === a2) hit = x;
        }
      });
    });
    return hit;
  }

  function T(spec) {
    var a = findeAlt(spec) || {}, n = {};
    Object.keys(a).forEach(function (k) {
      if (k !== 'verborgen' && k !== 'wort' && k !== 'text' && k !== 'rang') n[k] = a[k];
    });
    Object.keys(spec).forEach(function (k) { n[k] = spec[k]; });
    return n;
  }

  function G(id, teile, opt) {
    opt = opt || {};
    return {
      id: id,
      name: opt.name || id,
      sym: opt.sym || 'funktionen',
      prio: opt.prio != null ? opt.prio : 5,
      fest: !!opt.fest,
      teile: teile || []
    };
  }

  LW.bandO_T = T;
  LW.bandO_G = G;

  /* ---------- Menue-Erzeuger fuer geteilte/erweiterte Word-Knoepfe ---------- */
  function menuEinfuegen() {
    var e = [{ text: 'Einfügen (Standard)', kuerzel: '⌘V', aktion: function () { LW.fuehreAus('bearbeiten.einfuegen'); } }];
    if (LW.befehle['objekt.einfuegen']) {
      e.push('trenner', { text: 'Objekt einfügen', aktion: function () { LW.fuehreAus('objekt.einfuegen'); } });
    }
    if (LW.befehle['objekt.einfuegen-original']) {
      e.push({ text: 'An Originalposition einfügen', kuerzel: '⇧⌥⌘V', aktion: function () { LW.fuehreAus('objekt.einfuegen-original'); } });
    }
    return e;
  }

  function menuGrossKlein() {
    return [
      { text: 'Satzanfang gross', aktion: function () { LW.fuehreAus('text.grossklein', 'satz'); } },
      { text: 'kleinbuchstaben', aktion: function () { LW.fuehreAus('text.grossklein', 'klein'); } },
      { text: 'GROSSBUCHSTABEN', aktion: function () { LW.fuehreAus('text.grossklein', 'gross'); } },
      { text: 'Jedes Wort Gross', aktion: function () { LW.fuehreAus('text.grossklein', 'wort'); } },
      'trenner',
      { text: 'gROSS-/kLEINSCHREIBUNG umkehren', aktion: function () { LW.fuehreAus('text.grossklein', 'wechsel'); } }
    ];
  }

  function menuFelder() {
    var arten = [
      ['linie', 'Schreiblinie'],
      ['kasten', 'Textfeld (mehrzeilig)'],
      ['check', 'Kontrollkästchen'],
      ['radio', 'Auswahlkreis (eine Option)'],
      ['auswahl', 'Auswahlliste'],
      ['zahl', 'Zahlenfeld'],
      ['datum', 'Datumsfeld']
    ];
    var e = arten.filter(function (a) { return !!LW.befehle['felder.einfuegen.' + a[0]]; }).map(function (a) {
      return { text: a[1] + ' einfügen', aktion: function () { LW.fuehreAus('felder.einfuegen.' + a[0]); } };
    });
    if (e.length) e.push('trenner');
    e.push({ text: 'Alle Ausfüllfelder …', aktion: function () { LW.fuehreAus('felder.zeigen'); } });
    return e;
  }

  function menuVerzeichnis() {
    var e = [{ text: 'Inhaltsverzeichnis öffnen …', aktion: function () { LW.fuehreAus('verzeichnis.zeigen'); } }];
    if (LW.befehle['verzeichnis.einfuegen']) {
      e.push('trenner',
        { text: 'Inhaltsverzeichnis einfügen', aktion: function () { LW.fuehreAus('verzeichnis.einfuegen', 'inhalt'); } },
        { text: 'Abbildungsverzeichnis einfügen', aktion: function () { LW.fuehreAus('verzeichnis.einfuegen', 'abbildungen'); } }
      );
    }
    return e;
  }

  /* Menü am Nummerierungsknopf (wie Word: Nummerierung ▾): die vier Listenbefehle, Titel aus LW.befehle; nicht anwendbar = gesperrt mit Grund */
  function befehlsEintrag(id, arg) {
    var b = LW.befehle[id]; if (!b) return null;
    var g = LW.befehlAktiv ? LW.befehlAktiv(id) : true;
    return { text: b.titel, gesperrt: g === true ? false : (g || true), aktion: function () { LW.fuehreAus(id, arg); } };
  }
  function menuNummerierung() {
    return [befehlsEintrag('liste.nummer'), 'trenner', befehlsEintrag('nummerierung.neu'), befehlsEintrag('nummerierung.anwenden'),
      befehlsEintrag('nummerierung.neuBeginnen'), befehlsEintrag('nummerierung.bearbeiten')].filter(Boolean);
  }
  function menuZeichenvorlagen() {
    var e = (LW.zeichenvorlagenListe ? LW.zeichenvorlagenListe() : []).map(function (v) { return { text: v.name, aktion: function () { LW.fuehreAus('zeichenvorlage.setzen', v.id); } }; });
    var g = LW.befehlAktiv('zeichenvorlage.setzen');
    if (g !== true) e.forEach(function (x) { x.gesperrt = g || true; });
    e.push('trenner', { text: 'Zeichenvorlage entfernen', gesperrt: g === true ? false : (g || true), aktion: function () { LW.fuehreAus('zeichenvorlage.setzen', 'keine'); } });
    return e;
  }

  /* Verankern (wie Word: Textumbruch/Position): die vier Ankerbefehle, Titel aus LW.befehle */
  function menuVerankern() {
    return [befehlsEintrag('objekt.anker-inline'), befehlsEintrag('objekt.anker-ueber'), befehlsEintrag('objekt.anker-eigen'), 'trenner', befehlsEintrag('objekt.anker-loesen')].filter(Boolean);
  }
  /* Objekt-, Tabellen- und Zellenformat: gleiche fuenf Befehle, Art als Argument. Gesperrt wird hier nicht (aktiv() kennt die Art nicht); der Befehl nennt den Grund selbst. */
  function menuFormat(art) {
    function e(id, text) { return LW.befehle[id] ? { text: text || LW.befehle[id].titel, aktion: function () { LW.fuehreAus(id, { art: art }); } } : null; }
    return [e('objektformat.neu'), e('objektformat.anwenden'), e('objektformat.bearbeiten'), 'trenner', e('objektformat.loesen'), e('objektformat.abweichungenLoeschen')].filter(Boolean);
  }
  function menuObjektformat() { return menuFormat('objekt'); }
  function menuTabellenformat() { return menuFormat('tabelle'); }
  function menuZellenformat() { return menuFormat('zelle'); }

  function menuLinks() {
    var e = [];
    if (LW.befehle['link.einfuegen']) e.push({ text: 'Link einfügen …', aktion: function () { LW.fuehreAus('link.einfuegen'); } });
    if (LW.befehle['sprungknopf.einfuegen']) e.push({ text: 'Sprungknopf einfügen …', aktion: function () { LW.fuehreAus('sprungknopf.einfuegen'); } });
    if (e.length) e.push('trenner');
    e.push({ text: 'Links und Sprünge verwalten …', aktion: function () { LW.fuehreAus('spruenge.zeigen'); } });
    return e;
  }

  function menuEbeneVorn() {
    return [
      { text: 'Eine Ebene nach vorn', aktion: function () { LW.fuehreAus('objekt.vor'); } },
      { text: 'Ganz nach vorn', aktion: function () { LW.fuehreAus('objekt.vorn'); } }
    ];
  }

  function menuEbeneHinten() {
    return [
      { text: 'Eine Ebene nach hinten', aktion: function () { LW.fuehreAus('objekt.zurueck'); } },
      { text: 'Ganz nach hinten', aktion: function () { LW.fuehreAus('objekt.hinten'); } }
    ];
  }

  function menuDrehen() {
    return [
      { text: 'Um 90° nach rechts drehen', aktion: function () { LW.fuehreAus('ausrichten.drehen90'); } },
      { text: 'Drehung zurücksetzen (0°)', aktion: function () { LW.fuehreAus('ausrichten.drehung-null'); } }
    ];
  }

  /* ---------- Abschnittsumbruch und Textfluss (Layout): Schalterzustand ---------- */
  function abschnittAn() {
    var f = LW.zustand.doc && LW.block && LW.editor && LW.editor.auswahl && LW.editor.auswahl() && LW.editor.auswahl().blockIds && LW.editor.auswahl().blockIds[0] ? LW.block(LW.editor.auswahl().blockIds[0]) : null;
    return !!(f && f.block && f.block.abschnitt);
  }
  function flussAn() { return !!(LW.zustand.doc && LW.zustand.doc.fluss === 'an'); }

  /* ---------- Umbruchregeln (Layout): Schalterzustand des ersten gewählten Absatzes ---------- */
  function umbruchAn(feld) {
    var E = LW.editor, a = E && E.auswahl ? E.auswahl() : null, f = a && a.blockIds && a.blockIds.length ? LW.block(a.blockIds[0]) : null;
    return !!(f && f.block && f.block.typ === 'absatz' && LW.umbruch && LW.umbruch(LW.zustand.doc, f.block)[feld]);
  }

  /* ---------- Einzug / Abstand Zahlenfeld-Hilfen (Layout-Reiter) ---------- */
  function leseVorlageFeld(feld, faktor) {
    var d = LW.zustand.doc, id = LW.zielVorlage && LW.zielVorlage();
    var v = d && ((id && d.vorlagen[id]) || d.vorlagen.standard);
    if (!v) return 0;
    return Math.round(((+v[feld] || 0) * faktor) * 100) / 100;
  }
  function schreibeEinzug(feld, wertCm, zusammen) {
    var mm = Math.round(wertCm * 10 * 2) / 2;
    if (LW.befehle['vorlage.einzug']) {
      return LW.fuehreAus('vorlage.einzug', { feld: feld, wert: mm, zusammen: !!zusammen });
    }
    var d = LW.zustand.doc, id = LW.zielVorlage && LW.zielVorlage();
    if (!d || !id || !d.vorlagen[id]) return false;
    return LW.aendern('Einzug der Formatvorlage «' + d.vorlagen[id].name + '»', function (doc) {
      doc.vorlagen[id][feld] = mm;
    }, { seiten: [] });
  }
  function schreibeAbstand(feld, wertPt, zusammen) {
    return LW.fuehreAus('vorlage.abstand', { feld: feld, wert: wertPt, zusammen: !!zusammen });
  }
  function vorlageTipp(basis) {
    var d = LW.zustand.doc, id = LW.zielVorlage && LW.zielVorlage();
    var v = d && id && d.vorlagen[id];
    return v ? basis + ' · Formatvorlage «' + v.name + '»' : basis;
  }

  /* ---------- Dokument-Reiter nach Word (7 Reiter, ohne Sendungen/Zeichnen per E13, ohne Material in Einfügen per E11) ---------- */
  var DOKUMENT = [
    {
      id: 'start', name: 'Start', taste: 'R', gruppen: [
        G('zwischenablage', [
          T({ b: 'bearbeiten.einfuegen', gr: 'g', kurz: 'Einfügen', geteilt: true, menu: menuEinfuegen, taste: 'V' }),
          {
            stapel: [
              T({ b: 'bearbeiten.ausschneiden', gr: 's', taste: 'X' }),
              T({ b: 'bearbeiten.kopieren', gr: 's', taste: 'C' }),
              T({ f: 'W18', gr: 's', taste: 'F' })
            ]
          }
        ], { name: 'Zwischenablage', sym: 'klemmbrett', prio: 1, fest: true }),

        G('schrift', [
          {
            zeilen: [
              [
                { feld: 'schrift', taste: 'SA' },
                { feld: 'groesse', taste: 'SG' },
                T({ b: 'text.groesse-plus', gr: 's', kurz: 'Schriftgrad vergrössern', glyph: 'A▲', glyphKl: 'groesser', taste: 'GR' }),
                T({ b: 'text.groesse-minus', gr: 's', kurz: 'Schriftgrad verkleinern', glyph: 'A▼', glyphKl: 'kleiner', taste: 'KL' }),
                { trenner: true },
                T({ b: 'text.grossklein', gr: 's', kurz: 'Gross-/Kleinschreibung', glyph: 'Aa', pfeil: true, menu: menuGrossKlein, taste: 'GK' }),
                T({ b: 'text.format-weg', gr: 's', taste: 'E' })
              ],
              [
                T({ b: 'text.fett', gr: 's', taste: '1' }),
                T({ b: 'text.kursiv', gr: 's', taste: '2' }),
                T({ b: 'text.unterstrichen', gr: 's', taste: '3' }),
                T({ b: 'text.durchgestrichen', gr: 's', kurz: 'Durchgestrichen', glyph: 'ab', glyphKl: 'streich', taste: '4' }),
                T({ b: 'text.tief', gr: 's', kurz: 'Tiefgestellt', glyph: 'x₂', glyphKl: 'tief', taste: '5' }),
                T({ b: 'text.hoch', gr: 's', kurz: 'Hochgestellt', glyph: 'x²', glyphKl: 'hoch', taste: '6' }),
                { trenner: true },
                T({ f: 'W21', gr: 's', pfeil: true, taste: 'I' }),
                T({ b: 'vorlage.farbe', gr: 's', farbe: true, pfeil: true, taste: 'FC' })
              ]
            ]
          }
        ], { name: 'Schriftart', sym: 'fett', prio: 2, fest: true }),

        G('absatz', [
          {
            zeilen: [
              [
                T({ b: 'liste.punkt', gr: 's', taste: 'U' }),
                T({ b: 'liste.nummer', gr: 's', geteilt: true, menu: menuNummerierung, tipp: 'Nummerierung (Pfeil: Zahlenformat, Neu beginnen, Liste bearbeiten)', taste: 'N' }),
                T({ f: 'W19', gr: 's', kurz: 'Listen', pfeil: true, taste: 'M' }),
                { trenner: true },
                T({ b: 'liste.ausruecken', gr: 's', kurz: 'Einzug verkleinern', sym: 'einzug', spiegel: true, taste: 'AO' }),
                T({ b: 'liste.einruecken', gr: 's', kurz: 'Einzug vergrössern', sym: 'einzug', taste: 'AI' }),
                { trenner: true },
                T({ b: 'ansicht.absatzmarken', gr: 's', taste: '8' })
              ],
              [
                T({ b: 'text.aus-links', gr: 's', kurz: 'Linksbündig', sym: 'aus-links', taste: 'AL' }),
                T({ b: 'text.aus-mitte', gr: 's', kurz: 'Zentriert', sym: 'aus-mitte', taste: 'AC' }),
                T({ b: 'text.aus-rechts', gr: 's', kurz: 'Rechtsbündig', sym: 'aus-rechts', taste: 'AR' }),
                T({ b: 'text.aus-block', gr: 's', kurz: 'Blocksatz', glyph: '', glyphKl: 'block', taste: 'AJ' }),
                { trenner: true },
                T({ b: 'vorlage.zeilenhoehe', gr: 's', pfeil: true, taste: 'K' })
              ]
            ]
          }
        ], { name: 'Absatz', sym: 'aus-links', prio: 4 }),

        G('formatvorlagen', [
          { katalog: 'formatvorlagen', taste: 'L' },
          T({ f: 'W17', gr: 'g', kurz: 'Formatvorlagen', tipp: 'Formatvorlagen verwalten', taste: 'FV' }),
          T({ b: 'zeichenvorlage.setzen', gr: 'g', kurz: 'Zeichen', name: 'Zeichenvorlage', tipp: 'Zeichenvorlage auf den markierten Text anwenden', sym: 'beschriftung', pfeil: true, menu: menuZeichenvorlagen, taste: 'ZV' })
        ], { name: 'Formatvorlagen', sym: 'vorlagen', prio: 6 }),

        G('bearbeiten', [
          T({ f: 'W11', gr: 'g', kurz: 'Suchen', tipp: 'Suchen und Ersetzen (⌘F)', taste: 'ZN' })
        ], { name: 'Bearbeiten', sym: 'suche', prio: 8 })
      ]
    },

    {
      id: 'einfuegen', name: 'Einfügen', taste: 'N', gruppen: [
        G('seiten', [
          T({ b: 'seitenvorlage.zeigen', gr: 'g', kurz: 'Aus Vorlage', tipp: 'Seite aus Vorlage einfügen', taste: 'V' }),
          T({ b: 'seite.neu', gr: 'g', kurz: 'Neue Seite', seitenWort: true, taste: 'NP' })
        ], { name: 'Seiten', sym: 'seite-plus', prio: 3 }),

        G('tabelle', [
          T({ f: 'W20', gr: 'g', kurz: 'Tabelle', taste: 'T' })
        ], { name: 'Tabelle', sym: 'tabelle', prio: 2 }),

        /* E11: Bilder, Formen, Piktogramme, SmartArt und Diagramm bleiben links in der Werkzeugleiste (M21). */

        G('medien', [
          T({ f: 'P14', gr: 'g', kurz: 'Medien', tipp: 'Video und Audio einfügen', taste: 'M' })
        ], { name: 'Medien', sym: 'video', prio: 7 }),

        G('verknuepfungen', [
          T({ f: 'P15', gr: 'g', kurz: 'Links', geteilt: true, menu: menuLinks, taste: 'I' }),
          {
            stapel: [
              T({ b: 'link.einfuegen', gr: 'k', kurz: 'Link einfügen', sym: 'verbindung', taste: 'LI' }),
              T({ b: 'verweis.einfuegen', gr: 'k', kurz: 'Querverweis', sym: 'lesezeichen', taste: 'QV' }),
              T({ f: 'W26', gr: 'k', kurz: 'Alle Verweise', sym: 'lesezeichen', taste: 'AV' })
            ]
          }
        ], { name: 'Verknüpfungen', sym: 'verbindung', prio: 6 }),

        G('kommentar', [
          T({ b: 'kommentar.neu', gr: 'g', kurz: 'Kommentar', sym: 'sprechblase', taste: 'L' })
        ], { name: 'Kommentare', sym: 'sprechblase', prio: 8 }),

        G('kopffuss', [
          T({ f: 'W22', gr: 'g', kurz: 'Kopf- und Fusszeile', taste: 'H' })
        ], { name: 'Kopf- und Fusszeile', sym: 'kopffuss', prio: 5 }),

        G('text', [
          T({ b: 'textrahmen.neu', gr: 'g', kurz: 'Textfeld', sym: 'k-rahmen', taste: 'X' }),
          T({ f: 'W30', gr: 'g', kurz: 'Bausteine', taste: 'B' }),
          {
            stapel: [
              T({ b: 'kasten.einfuegen', gr: 'k', kurz: 'Kasten', taste: 'K' }),
              T({ b: 'autotext.einfuegen', gr: 'k', kurz: 'Textbaustein', taste: 'TB' }),
              T({ b: 'autotext.zeigen', gr: 'k', kurz: 'Verwalten', taste: 'TV' })
            ]
          }
        ], { name: 'Text', sym: 'bausteine', prio: 4 }),

        /* E13: Ausfüllfelder in «Einfügen», Seriendruck (statt eigenem Reiter «Sendungen») hier daneben */
        G('felder', [
          T({ f: 'W29', gr: 'g', kurz: 'Ausfüllfelder', geteilt: true, menu: menuFelder, taste: 'F' }),
          T({ f: 'W31', gr: 'g', kurz: 'Seriendruck', taste: 'SD' })
        ], { name: 'Felder', sym: 'feld', prio: 6 }),

        G('bibliothek', [
          T({ b: 'vault.suche', gr: 'g', kurz: 'Vault', tipp: 'Im Vault suchen', taste: 'VS' })
        ], { name: 'Bibliothek', sym: 'suche', prio: 9 }),

        G('symbole', [
          T({ f: 'W34', gr: 'g', kurz: 'Formel', taste: 'E' }),
          T({ b: 'sonderzeichen.zeigen', gr: 'g', kurz: 'Sonderzeichen', taste: 'U' })
        ], { name: 'Symbole', sym: 'omega', prio: 7 })
      ]
    },

    {
      id: 'entwurf', name: 'Entwurf', taste: 'G', gruppen: [
        G('designs', [
          T({ b: 'vorlagenpaket.zeigen', gr: 'g', kurz: 'Vorlagen', tipp: 'Vorlagen und Designsysteme', taste: 'TH' }),
          { katalog: 'designs', taste: 'DS' }
        ], { name: 'Designs', sym: 'bibliothek', prio: 2, fest: true }),

        G('farben', [
          T({ f: 'P4', gr: 'g', kurz: 'Farben und Design', tipp: 'Designfarben anpassen', taste: 'TC' }),
          T({ f: 'W17', gr: 'g', kurz: 'Formatvorlagen', tipp: 'Formatvorlagen und Schriften verwalten', taste: 'TF' })
        ], { name: 'Farben und Schriften', sym: 'palette', prio: 5 }),

        /* L1 (Word: Entwurf > Seitenhintergrund): beide Befehle öffnen einen Dialog, daher einfache Knöpfe */
        G('seitenhintergrund', [
          T({ b: 'seite.farbe', gr: 'g', kurz: 'Seitenfarbe', sym: 'palette', tipp: 'Hintergrundfarbe aller Seiten wählen', taste: 'SF' }),
          T({ b: 'seite.wasserzeichen', gr: 'g', kurz: 'Wasserzeichen', sym: 'welle', tipp: 'Wasserzeichen hinter den Seitentext legen', taste: 'WZ' })
        ], { name: 'Seitenhintergrund', sym: 'palette', prio: 6 })
      ]
    },

    {
      id: 'layout', name: 'Layout', taste: 'P', gruppen: [
        G('seite', [
          T({ b: 'seite.quer', gr: 'g', kurz: 'Ausrichtung', tipp: 'Querformat und Hochformat umschalten', taste: 'O' }),
          /* Runde 15 (Druckbogen): Doppelseiten ein/aus mit Dialog «Ränder spiegeln»; der Knopf zeigt den Zustand (gedrueckt im Befehl) */
          T({ b: 'seite.doppelseiten', gr: 'g', kurz: 'Doppelseiten', sym: 'buch-offen', tipp: 'Doppelseiten (Druckbogen) ein- oder ausschalten; Dialog mit Rändern spiegeln', taste: 'DS' }),
          {
            stapel: [
              T({ f: 'W5', gr: 'k', kurz: 'Silbentrennung', taste: 'BE' })
            ]
          }
        ], { name: 'Seite einrichten', sym: 'seite-quer', prio: 2, fest: true }),

        G('absatz-layout', [
          {
            titel: 'Einzug',
            zahlen: [
              {
                zahl: 'einzug-links', label: 'Links:', einheit: 'cm', min: 0, max: 10, schritt: 0.1, taste: 'IL',
                lese: function () { return leseVorlageFeld('einzugLinks', 0.1); },
                schreibe: function (w, z) { return schreibeEinzug('einzugLinks', w, z); },
                tipp: function () { return vorlageTipp('Einzug links'); }
              },
              {
                zahl: 'einzug-rechts', label: 'Rechts:', einheit: 'cm', min: 0, max: 18, schritt: 0.1, taste: 'IR',
                lese: function () { return leseVorlageFeld('einzugRechts', 0.1); },
                schreibe: function (w, z) { return schreibeEinzug('einzugRechts', w, z); },
                tipp: function () { return vorlageTipp('Einzug rechts'); }
              }
            ]
          },
          {
            titel: 'Abstand',
            zahlen: [
              {
                zahl: 'abstand-davor', label: 'Davor:', einheit: 'Pt.', min: 0, max: 72, schritt: 1, taste: 'SB',
                lese: function () { return leseVorlageFeld('davor', 1); },
                schreibe: function (w, z) { return schreibeAbstand('davor', w, z); },
                tipp: function () { return vorlageTipp('Abstand davor'); }
              },
              {
                zahl: 'abstand-danach', label: 'Danach:', einheit: 'Pt.', min: 0, max: 72, schritt: 1, taste: 'SA',
                lese: function () { return leseVorlageFeld('danach', 1); },
                schreibe: function (w, z) { return schreibeAbstand('danach', w, z); },
                tipp: function () { return vorlageTipp('Abstand danach'); }
              }
            ]
          }
        ], { name: 'Absatz', sym: 'einzug', prio: 4 }),

        G('umbruch', [
          T({ b: 'absatz.seitenumbruch', gr: 'g', kurz: 'Seitenumbruch davor', sym: 'k-seitenumbruch', gedrueckt: function () { return umbruchAn('seiteVorher'); }, taste: 'SU' }),
          T({ b: 'absatz.abschnitt', gr: 'g', kurz: 'Abschnitt davor', tipp: 'Abschnittsumbruch davor (neuer Abschnitt im Textfluss)', sym: 'trennung', gedrueckt: function () { return abschnittAn(); }, taste: 'SN' }),
          T({ b: 'absatz.zusammenhalten', gr: 'g', kurz: 'Nicht vom nächsten Absatz trennen', sym: 'k-absaetze-halten', gedrueckt: function () { return umbruchAn('keepNext'); }, taste: 'ZH' })
        ], { name: 'Umbrüche', sym: 'k-seitenumbruch', prio: 5 }),

        G('textfluss', [
          T({ b: 'fluss.einschalten', gr: 'g', kurz: 'Textfluss ein', tipp: 'Textfluss einschalten: Text läuft über die Seiten weiter', sym: 'k-rahmen-verkettet', gedrueckt: function () { return flussAn(); }, taste: 'FE' }),
          T({ b: 'fluss.ausschalten', gr: 'g', kurz: 'Textfluss aus', tipp: 'Textfluss ausschalten: jede Seite behält ihren Text', sym: 'k-rahmen-getrennt', gedrueckt: function () { return !flussAn(); }, taste: 'FA' }),
          T({ b: 'fluss.verbinden', gr: 'g', kurz: 'Seiten verbinden', tipp: 'Seiten zu einem Textstrom verbinden (mit Vorschau)', sym: 'verbindung', taste: 'FS' })
        ], { name: 'Textfluss', sym: 'k-rahmen-verkettet', prio: 6 }),

        G('anordnen', [
          T({ b: 'objekt.vorn', gr: 'g', kurz: 'Ganz nach vorn', sym: 'k-ebene-vor', geteilt: true, menu: menuEbeneVorn, taste: 'AF' }),
          T({ b: 'objekt.hinten', gr: 'g', kurz: 'Ganz nach hinten', sym: 'k-ebene-zurueck', geteilt: true, menu: menuEbeneHinten, taste: 'AE' }),
          T({ f: 'P8', gr: 'g', kurz: 'Ausrichten', taste: 'AA' }),
          {
            stapel: [
              T({ b: 'objekt.gruppieren', gr: 'k', kurz: 'Gruppieren', sym: 'k-gruppieren', taste: 'AG' }),
              T({ b: 'objekt.gruppe-aufheben', gr: 'k', kurz: 'Aufheben', sym: 'k-gruppe-auf', taste: 'AU' })
            ]
          },
          T({ b: 'ausrichten.drehen90', gr: 'g', kurz: 'Drehen', sym: 'k-dreh-rechts', geteilt: true, menu: menuDrehen, taste: 'AY' }),
          T({ b: 'objekt.anker-inline', gr: 'g', kurz: 'Verankern', tipp: 'Objekt am Text verankern (Pfeil: Mit Text in Zeile, Über dem Text, An Absatz verankert, Anker lösen)', sym: 'lesezeichen', geteilt: true, menu: menuVerankern, taste: 'AV' })
        ], { name: 'Anordnen', sym: 'ausrichten', prio: 6 }),

        G('objektformate', [
          T({ b: 'objektformat.neu', arg: { art: 'objekt' }, gr: 'g', kurz: 'Objektformat', tipp: 'Objektformat: neu aus Auswahl, anwenden, bearbeiten, lösen', sym: 'vorlagen', geteilt: true, menu: menuObjektformat, taste: 'OF' }),
          T({ b: 'objektformat.neu', arg: { art: 'tabelle' }, gr: 'g', kurz: 'Tabellenformat', name: 'Tabellenformat', tipp: 'Tabellenformat: neu aus der Tabelle, anwenden, bearbeiten, lösen', sym: 'tabelle-stil', geteilt: true, menu: menuTabellenformat, taste: 'TF' }),
          T({ b: 'objektformat.neu', arg: { art: 'zelle' }, gr: 'g', kurz: 'Zellenformat', name: 'Zellenformat', tipp: 'Zellenformat: neu aus der Zelle, anwenden, bearbeiten, lösen', sym: 'raster', geteilt: true, menu: menuZellenformat, taste: 'ZF' })
        ], { name: 'Objektformate', sym: 'vorlagen', prio: 7 })
      ]
    },

    {
      id: 'referenzen', name: 'Referenzen', taste: 'S', gruppen: [
        G('inhaltsverzeichnis', [
          T({ f: 'W23', gr: 'g', kurz: 'Inhaltsverzeichnis', geteilt: true, menu: menuVerzeichnis, taste: 'T' })
        ], { name: 'Inhaltsverzeichnis', sym: 'gliederung', prio: 2, fest: true }),

        G('fussnoten', [
          T({ f: 'W25', gr: 'g', kurz: 'Fussnote einfügen', taste: 'AB' }),
          {
            stapel: [
              T({ b: 'fussnote.einfuegen', gr: 'k', kurz: 'Fussnote setzen', sym: 'fussnote', taste: 'FS' }),
              T({ b: 'fussnoten.zeigen', gr: 'k', kurz: 'Fussnoten anzeigen', sym: 'gliederung', taste: 'FL' })
            ]
          }
        ], { name: 'Fussnoten', sym: 'fussnote', prio: 3 }),

        G('beschriftungen', [
          T({ f: 'W27', gr: 'g', kurz: 'Beschriftung', tipp: 'Bildbeschriftung einfügen', taste: 'P' }),
          {
            stapel: [
              T({ b: 'verweis.einfuegen', gr: 'k', kurz: 'Querverweis', sym: 'lesezeichen', taste: 'RF' }),
              T({ f: 'W26', gr: 'k', kurz: 'Verweise und Links', sym: 'verbindung', taste: 'VL' })
            ]
          }
        ], { name: 'Beschriftungen', sym: 'beschriftung', prio: 5 }),

        G('index', [
          T({ b: 'stichwort.setzen', gr: 'g', kurz: 'Eintrag markieren', sym: 'lesezeichen', taste: 'M' }),
          T({ b: 'stichworte.zeigen', gr: 'g', kurz: 'Stichworte', sym: 'gliederung', taste: 'I' })
        ], { name: 'Index', sym: 'lesezeichen', prio: 7 })
      ]
    },

    {
      id: 'ueberpruefen', name: 'Überprüfen', taste: 'Ü', gruppen: [
        G('dokumentpruefung', [
          T({ f: 'W1', gr: 'g', kurz: 'Rechtschreibung', taste: 'S' }),
          {
            stapel: [
              T({ f: 'W3', gr: 's', taste: 'G' }),
              T({ f: 'W6', gr: 's', taste: 'E' }),
              T({ f: 'W7', gr: 's', taste: 'W' })
            ]
          },
          {
            stapel: [
              T({ f: 'W8', gr: 'k', kurz: 'Lesbarkeit', taste: 'LB' }),
              T({ b: 'stilsuche.zeigen', gr: 'k', kurz: 'Stilsuche', taste: 'SS' })
            ]
          }
        ], { name: 'Dokumentprüfung', sym: 'abc-haken', prio: 2, fest: true }),

        G('sprache-vorlesen', [
          T({ f: 'W9', gr: 'g', kurz: 'Laut vorlesen', taste: 'V' }),
          T({ f: 'W35', gr: 'g', kurz: 'Barrierefreiheit', taste: 'A' })
        ], { name: 'Vorlesen und Zugang', sym: 'zugang', prio: 5 }),

        G('sprache', [
          T({ f: 'W10', gr: 'g', kurz: 'Übersetzen', taste: 'L' }),
          T({ f: 'W2', gr: 'g', kurz: 'Sprache', taste: 'U' }),
          {
            stapel: [
              T({ f: 'W4', gr: 'k', kurz: 'Autokorrektur', taste: 'AK' }),
              { haken: 'sprache.wellen', kurz: 'Wellenlinien', taste: 'WL' }
            ]
          }
        ], { name: 'Sprache', sym: 'globus', prio: 4 }),

        G('kommentare', [
          T({ f: 'W12', gr: 'g', kurz: 'Kommentare', taste: 'C' }),
          {
            stapel: [
              T({ b: 'kommentar.neu', gr: 'k', kurz: 'Neuer Kommentar', sym: 'sprechblase', taste: 'CN' }),
              T({ b: 'kommentar.vorheriger', gr: 'k', kurz: 'Zurück', sym: 'pfeil-links', taste: 'CV' }),
              T({ b: 'kommentar.naechster', gr: 'k', kurz: 'Weiter', sym: 'pfeil-rechts', taste: 'CW' })
            ]
          },
          {
            stapel: [
              T({ b: 'kommentar.zeigen', gr: 'k', kurz: 'Anzeigen', sym: 'auge', taste: 'CA' })
            ]
          }
        ], { name: 'Kommentare', sym: 'sprechblase', prio: 6 }),

        G('lernwerkzeug-pruefen', [
          T({ b: 'pruefregeln.zeigen', gr: 'g', kurz: 'Prüfregeln', taste: 'PR' }),
          {
            stapel: [
              T({ b: 'pruefregeln.zeit', gr: 'k', kurz: 'Zeitbilanz', taste: 'ZB' }),
              T({ b: 'pruefregeln.lernziele', gr: 'k', kurz: 'Lernziele', taste: 'LZ' })
            ]
          }
        ], { name: 'Prüfregeln', sym: 'klemmbrett-haken', prio: 7 }),

        /* E17: «Änderungen nachverfolgen» bleibt weg */

        G('vergleichen', [
          T({ f: 'W14', gr: 'g', kurz: 'Vergleichen', taste: 'M' })
        ], { name: 'Vergleichen', sym: 'vergleich', prio: 8 }),

        /* E13: Lehr- und Lernendenfassung in «Überprüfen» neben Schutz */
        G('schuetzen', [
          T({ f: 'W16', gr: 'g', kurz: 'Schutz', taste: 'PE' }),
          T({ f: 'W28', gr: 'g', kurz: 'Fassungen', tipp: 'Lehr- und Lernendenfassung', taste: 'LL' })
        ], { name: 'Schützen und Fassungen', sym: 'schloss', prio: 5 })
      ]
    },

    {
      id: 'ansicht', name: 'Ansicht', taste: 'W', gruppen: [
        G('ansichten', [
          T({ f: 'P6', gr: 'g', kurz: 'Seiten sortieren', taste: 'SO' }),
          T({ b: 'muster.ansicht', gr: 'g', kurz: 'Musteransicht', sym: 'master', taste: 'MA' }),
          T({ b: 'seite.doppelseiten', gr: 'g', kurz: 'Doppelseiten', sym: 'buch-offen', tipp: 'Doppelseiten (Druckbogen) ein- oder ausschalten', taste: 'DS' }),
          T({ b: 'export.pdf-doppelseiten', gr: 'g', kurz: 'Doppelseiten-PDF', sym: 'pdf', tipp: 'Als Doppelseiten speichern (PDF); nur mit eingeschalteten Doppelseiten', taste: 'DP' }),
          T({ b: 'pdfwerkstatt.zeigen', gr: 'g', kurz: 'PDF-Werkstatt', taste: 'PW' })
        ], { name: 'Ansichten', sym: 'sortieren', prio: 3 }),

        G('anzeigen', [
          {
            stapel: [
              { haken: 'lineal.zeigen', kurz: 'Lineal', taste: 'R' },
              { haken: 'navigation.zeigen', f: 'W24', kurz: 'Navigationsbereich', taste: 'K' },
              { haken: 'objekt.einrasten', kurz: 'Intelligente Führungslinien', taste: 'G', gedrueckt: function () { return !!(LW.objekte && LW.objekte.einrasten && LW.objekte.einrasten()); } }
            ]
          },
          { stapel: [
            { haken: 'hilfslinien.zeigen', kurz: 'Hilfslinien', taste: 'H' },
            { haken: 'hilfslinien.sperren', kurz: 'Hilfslinien sperren', taste: 'HS' }
          ] },
          { stapel: [
            { haken: 'raster.zeigen', kurz: 'Raster anzeigen', taste: 'RA' },
            { haken: 'raster.ausrichten', kurz: 'Am Raster ausrichten', taste: 'RZ' },
            { haken: 'grundlinie.zeigen', kurz: 'Grundlinienraster', taste: 'GZ' }
          ] },
          T({ f: 'P19', gr: 'g', kurz: 'Notizen', taste: 'NO' })
        ], { name: 'Anzeigen', sym: 'lineal', prio: 2, fest: true }),

        /* L1: Verlauf ist ein Seitenbereich (Ansicht), keine Prüffunktion */
        G('bereiche-ansicht', [
          T({ b: 'verlauf.zeigen', gr: 'g', kurz: 'Verlauf', sym: 'verlauf', tipp: 'Schritte-Verlauf öffnen', taste: 'VZ' })
        ], { name: 'Bereiche', sym: 'verlauf', prio: 6 }),

        G('zoom', [
          T({ b: 'zoom.100', gr: 'g', kurz: 'Zoom 100 %', sym: 'suche', taste: 'J' }),
          T({ b: 'zoom.einpassen', gr: 'g', kurz: 'Einpassen', sym: 'einpassen', taste: 'I' })
        ], { name: 'Zoom', sym: 'zoom-plus', prio: 5 }),

        /* E13: Kein eigener Reiter «Zeichnen» — Zeichnen und Aufzeichnen bleiben hier in Ansicht */
        G('werkzeuge-ansicht', [
          T({ f: 'P22', gr: 'g', kurz: 'Zeichnen', taste: 'Z' }),
          T({ f: 'P23', gr: 'g', kurz: 'Aufzeichnen', taste: 'AZ' })
        ], { name: 'Zeichnen und Aufzeichnen', sym: 'stift', prio: 7 })
      ]
    }
  ];

  /* ---------- Praesentations-Reiter (Grundgeruest fuer Projekt 2 im selben Datenformat) ----------
     Projekt 2 ersetzt/erweitert LW.BAND_O.praesentation in einer Folgerunde.
     Alle heutigen P-Funktionen stehen bereits hier, damit Praesentationen im Office-Band funktionieren
     und LW.bandAbdeckung() alle Befehle abdeckt. */
  var PRAESENTATION = [
    {
      id: 'start', name: 'Start', taste: 'R', gruppen: [
        DOKUMENT[0].gruppen[0],
        G('folien', [
          T({ b: 'seite.neu', gr: 'g', kurz: 'Neue Folie', seitenWort: true, taste: 'I' }),
          {
            stapel: [
              T({ f: 'P3', gr: 'k', kurz: 'Layout', taste: 'L' }),
              T({ b: 'folien.layout-zuruecksetzen', gr: 'k', kurz: 'Zurücksetzen', sym: 'rueckgaengig', taste: 'Z' })
            ]
          }
        ], { name: 'Folien', sym: 'folie', prio: 2, fest: true }),
        DOKUMENT[0].gruppen[1],
        DOKUMENT[0].gruppen[2],
        G('anordnen-start', [
          T({ f: 'P8', gr: 'g', kurz: 'Anordnen', taste: 'G' }),
          T({ f: 'W11', gr: 'g', kurz: 'Suchen', taste: 'ZN' })
        ], { name: 'Anordnen und Suchen', sym: 'ausrichten', prio: 7 })
      ]
    },
    {
      id: 'einfuegen', name: 'Einfügen', taste: 'N', gruppen: DOKUMENT[1].gruppen.concat([
        G('foliennummer', [
          T({ f: 'P5', gr: 'g', kurz: 'Foliennummer', taste: 'FN' })
        ], { name: 'Foliennummer', sym: 'folie-nummer', prio: 8 })
      ])
    },
    {
      id: 'entwurf', name: 'Entwurf', taste: 'G', gruppen: DOKUMENT[2].gruppen.concat([
        G('anpassen', [
          T({ f: 'P1', gr: 'g', kurz: 'Foliengrösse', taste: 'FG' })
        ], { name: 'Anpassen', sym: 'folie', prio: 4 })
      ])
    },
    {
      id: 'uebergaenge', name: 'Übergänge', taste: 'K', gruppen: [
        G('uebergang', [
          T({ f: 'P20', gr: 'g', kurz: 'Übergänge', taste: 'U' })
        ], { name: 'Übergang', sym: 'uebergang', prio: 2, fest: true })
      ]
    },
    {
      id: 'animationen', name: 'Animationen', taste: 'A', gruppen: [
        G('animation', [
          T({ f: 'P21', gr: 'g', kurz: 'Animationen', taste: 'A' })
        ], { name: 'Animation', sym: 'animation', prio: 2, fest: true })
      ]
    },
    {
      id: 'schau', name: 'Bildschirmpräsentation', taste: 'S', gruppen: [
        G('starten', [
          T({ b: 'schau.start', gr: 'g', kurz: 'Vom Anfang', sym: 'abspielen', taste: 'B' }),
          T({ b: 'schau.start-aktuell', gr: 'g', kurz: 'Ab dieser Folie', sym: 'abspielen', taste: 'C' }),
          T({ f: 'P17', gr: 'g', kurz: 'Vorführen …', taste: 'V' }),
          T({ f: 'P18', gr: 'g', kurz: 'Referent', taste: 'R' })
        ], { name: 'Starten', sym: 'abspielen', prio: 2, fest: true })
      ]
    },
    DOKUMENT[5],
    {
      id: 'ansicht', name: 'Ansicht', taste: 'W', gruppen: [
        G('ansichten-pr', [
          T({ f: 'P6', gr: 'g', kurz: 'Foliensortierung', taste: 'SO' }),
          T({ f: 'P2', gr: 'g', kurz: 'Folienmaster', taste: 'FM' }),
          T({ b: 'pdfwerkstatt.zeigen', gr: 'g', kurz: 'PDF-Werkstatt', taste: 'PW' })
        ], { name: 'Ansichten', sym: 'master', prio: 2 }),
        DOKUMENT[6].gruppen[1],
        DOKUMENT[6].gruppen[2],
        DOKUMENT[6].gruppen[3]
      ]
    }
  ];

  LW.BAND_O = {
    dokument: DOKUMENT,
    praesentation: PRAESENTATION,
    kontext: [],
    verborgen: ALT.filter(function (r) { return !!r.verborgen; })
  };
  /* NO-01: LW.BAND zeigt direkt auf die neue Struktur (18-befehlsfeld.js liest sie). */
  LW.BAND = LW.BAND_O;

  /* ---------- Abdeckungspruefung LW.bandAbdeckung() (O-01) ----------
     Sammelt alle Funktions-IDs (f) und Befehls-IDs (b) in LW.BAND_O (dokument, praesentation, kontext)
     und vergleicht gegen das gesamte alte LW.BAND.
     Rueckgabe: Array der fehlenden IDs (Soll: [] = 0 fehlende). */
  var AUSNAHMEN = {
    /* M21 / E11: Material und Einfuege-Grafiken bleiben in der Werkzeugleiste links */
    'material.zeigen': 'Werkzeugleiste links (M21 / E11)',
    'P12': 'Werkzeugleiste links (M21 / E11)',
    'P7': 'Werkzeugleiste links (M21 / E11)',
    'W32': 'Werkzeugleiste links (M21 / E11)',
    'W33': 'Werkzeugleiste links (M21 / E11)',
    'P13': 'Werkzeugleiste links (M21 / E11)',
    /* M21: Export und Import liegen in Ansicht Export / Bibliothek / Kopfleiste / Schnellzugriff */
    'W38': 'Kopfleiste Exportieren / Ansicht Export (M21)',
    'W37': 'Ansicht Export (M21)',
    'P27': 'Ansicht Export (M21)',
    'P24': 'Ansicht Export (M21)',
    'projekt.speichern': 'Ansicht Export & Schnellzugriff (M21)',
    'W36': 'Bibliothek Datei uebernehmen (M21)',
    'P26': 'Bibliothek Datei uebernehmen (M21)',
    'import.html': 'Bibliothek Datei uebernehmen (M21)',
    'projekt.laden': 'Bibliothek Datei uebernehmen (M21)',
    'W15': 'Dokumentmenue in Kopfleiste & Schnellzugriff (M21)',
    /* Ersetzt durch 4 direkte Ausrichtungsknoepfe (text.aus-links/-mitte/-rechts/-block) */
    'text.ausrichtung': 'Direkte Ausrichtungsknoepfe in Start / Absatz',
    /* tabelle.werkzeug ist W20 in Einfuegen / Tabelle (in Start war es ein Duplikat) */
    'tabelle.werkzeug': 'W20 in Einfuegen / Tabelle'
  };

  function sammleTeil(el, da) {
    if (!el || typeof el !== 'object') return;
    if (el.f) da[el.f] = true;
    if (el.b) da[el.b] = true;
    if (el.haken) da[el.haken] = true;
    if (el.f && LW.echt && LW.echt[el.f]) da[LW.echt[el.f]] = true;
    if (el.stapel) el.stapel.forEach(function (k) { sammleTeil(k, da); });
    if (el.zeilen) el.zeilen.forEach(function (z) { (z || []).forEach(function (k) { sammleTeil(k, da); }); });
    if (el.zahlen) el.zahlen.forEach(function (z) { if (z && z.b) da[z.b] = true; });
  }

  LW.bandAbdeckung = function () {
    var da = {};
    ['dokument', 'praesentation', 'kontext'].forEach(function (k) {
      (LW.BAND_O[k] || []).forEach(function (r) {
        (r.gruppen || []).forEach(function (g) {
          (g.teile || []).forEach(function (t) { sammleTeil(t, da); });
        });
      });
    });
    var fehlt = [];
    var gesehen = {};
    ALT.forEach(function (r) {
      (r.teile || []).forEach(function (t) {
        if (!t || typeof t !== 'object') return;
        var id = t.f || t.b;
        if (!id || gesehen[id]) return;
        gesehen[id] = true;
        if (da[id] || AUSNAHMEN[id]) return;
        /* Pruefen, ob eine Funktion ueber ihren echten Befehl abgedeckt ist */
        if (t.f && LW.echt && LW.echt[t.f] && da[LW.echt[t.f]]) return;
        fehlt.push(id);
      });
    });
    return fehlt;
  };
  LW.bandAbdeckungAusnahmen = AUSNAHMEN;
})();

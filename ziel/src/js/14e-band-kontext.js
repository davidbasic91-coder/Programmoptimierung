/* == 14e-band-kontext.js: Kontextreiter fuer das Office-Menueband (O-02, E16, E18, NO-02). ==
   Kontextreiter:
   - Objekt (k-objekt): Textrahmen, Form, Mehrfachauswahl
   - Bild (k-bild): freies Bild oder Bild im Text
   - Tabellenentwurf (k-tabellenentwurf) + Tabellenlayout (k-tabellenlayout) (E16: zwei Reiter wie Word/PowerPoint)
   - Lernpfad (k-lernpfad) (NO-02, E18: bei Lernpfad-Dossiers zusaetzlich zu den 7 Dokumentreitern)
   Verhalten (wie Word / 14-band.js):
   - Erscheinen wechselt NIE den aktiven Reiter.
   - Faellt der aktive Kontextreiter weg, springt das Band zum zuletzt gewaehlten normalen Reiter zurueck.
   - Liegt der Fokus im Band, Menue oder Dialog, bleibt der Tabellen-/Bild-Kontext erhalten. */
(function () {
  'use strict';
  var LW = window.LW, H = LW.bandHilfen || {};
  var T = LW.bandO_T, G = LW.bandO_G;
  if (!T || !G || !LW.BAND_O) return;

  var stand = { ids: [], art: null, blockId: null };

  /* K-07b: Symbol «Textumbruch» (Quadrat im Text); gleiche Machart wie KSYMBOLE in 14-band.js */
  if (LW.glas && LW.glas.symbol) LW.glas.symbol('k-textumbruch', '<rect x="8" y="8" width="8" height="8" rx="1"/><path d="M3 4.5h18"/><path d="M3 8.5h3"/><path d="M18 8.5h3"/><path d="M3 12h3"/><path d="M18 12h3"/><path d="M3 15.5h3"/><path d="M18 15.5h3"/><path d="M3 19.5h18"/>', 24);
  function menuUmbruch(anker) { if (LW.umfluss && H.wahlMenu) H.wahlMenu(anker, LW.umfluss.eintraege(true)); }

  function istLernpfad() {
    var d = LW.zustand.doc;
    return !!(d && (d.lernpfad || d.art === 'lernpfad'));
  }
  function bildFrei() { return stand.art === 'frei'; }
  function bildImText() { return stand.art === 'block'; }
  function formGewaehlt() { return H.formGewaehlt ? H.formGewaehlt() : (!!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return r.typ === 'form'; })); }
  function rahmenDabei() { return H.rahmenDabei ? H.rahmenDabei() : (!!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return r.typ === 'text' || r.typ === 'bild'; })); }
  function textrahmenDabei() { return !!LW.objekte && LW.objekte.gewaehlteRahmen().some(function (r) { return r.typ === 'text'; }); }
  function kopfzeileAn() {
    if (H.kopfzeileAn) return H.kopfzeileAn();
    var a = LW.editor && LW.editor.auswahl(), id = a && a.inTabelle ? a.inTabelle.blockId : stand.blockId;
    var f = id ? LW.block(id) : null;
    return !!(f && f.block.typ === 'tabelle' && f.block.kopfzeilen > 0);
  }
  function hat(id) { return stand.ids.indexOf(id) >= 0; }

  /* ---------- Kontext-Erkennung (reines Lesen, fasst Fokus/Auswahl nicht an) ---------- */
  function lies() {
    var z = LW.zustand;
    var basis = istLernpfad() ? ['k-lernpfad'] : [];
    if (z.ansicht && z.ansicht !== 'editor') return null;
    if (!z.doc || z.doc.nurLesen || (LW.gesperrt && LW.gesperrt())) {
      return { ids: basis, art: null, blockId: null };
    }
    var O = LW.objekte, E = LW.editor, B_ = LW.bilder;
    var rs = O ? O.gewaehlteRahmen() : [];
    if (rs.length) {
      if (rs.length === 1 && rs[0].typ === 'bild' && B_ && !B_.fremd(rs[0], false)) {
        return { ids: basis.concat(['k-bild']), art: 'frei', blockId: null };
      }
      return { ids: basis.concat(['k-objekt']), art: null, blockId: null };
    }
    if (!E) return { ids: basis, art: null, blockId: null };
    var fest = E.festGewaehlt ? E.festGewaehlt() : null, f = fest ? LW.block(fest) : null;
    if (f && f.block.typ === 'bild' && B_ && !B_.fremd(f.block, true)) {
      return { ids: basis.concat(['k-bild']), art: 'block', blockId: fest };
    }
    if (hat('k-bild') && B_ && B_.haelt && B_.haelt()) return null;
    var a = E.auswahl();
    if (a && a.inTabelle) {
      return { ids: basis.concat(['k-tabellenentwurf', 'k-tabellenlayout']), art: null, blockId: a.inTabelle.blockId };
    }
    var fok = document.activeElement;
    if ((!a || !a.rahmenId) && stand.blockId && LW.block(stand.blockId) && fok && fok.closest && fok.closest('#lw-band, #lw-menues, [role="dialog"]')) {
      return null;
    }
    return { ids: basis, art: null, blockId: null };
  }

  /* ---------- Kontextreiter-Definitionen ---------- */
  var KONTEXT = [
    /* 1. Objekt (Textrahmen, Form, Mehrfachauswahl) */
    {
      id: 'k-objekt', name: 'Objekt', kontext: true, taste: 'JO',
      wennDa: function (s) { return s.ids.indexOf('k-objekt') >= 0; },
      gruppen: [
        G('k-obj-form', [
          T({ b: 'form.eigenschaften', gr: 'g', kurz: 'Form bearbeiten', sym: 'formen', tipp: 'Form bearbeiten (Text, Farben, Linie)', wenn: formGewaehlt, taste: 'FB' }),
          T({ b: 'rahmen.gestalten', gr: 'g', kurz: 'Rahmen', sym: 'k-rahmen', tipp: 'Rahmen gestalten', wenn: rahmenDabei, taste: 'RG' }),
          {
            stapel: [
              T({ b: 'rahmen.stil-kopieren', gr: 'k', kurz: 'Stil kopieren', sym: 'k-pipette', wenn: rahmenDabei, taste: 'SK' }),
              T({ b: 'rahmen.stil-einfuegen', gr: 'k', kurz: 'Stil einfügen', sym: 'pinsel', wenn: rahmenDabei, taste: 'SE' }),
              T({ b: 'rahmen.stil-entfernen', gr: 'k', kurz: 'Stil entfernen', sym: 'format-weg', wenn: rahmenDabei, taste: 'SR' })
            ]
          }
        ], { name: 'Gestaltung', sym: 'k-rahmen', prio: 3 }),

        G('k-obj-verknuepfen', [
          T({ b: 'kette.verknuepfen', gr: 'g', kurz: 'Verknüpfung erstellen', sym: 'k-rahmen-verkettet', wenn: textrahmenDabei, taste: 'KV' }),
          {
            stapel: [
              T({ b: 'kette.trennen', gr: 'k', kurz: 'Verknüpfung aufheben', sym: 'k-rahmen-getrennt', wenn: textrahmenDabei, taste: 'KA' }),
              T({ b: 'kette.zeigen', gr: 'k', kurz: 'Verkettungen zeigen', sym: 'auge', wenn: textrahmenDabei, taste: 'KZ' })
            ]
          }
        ], { name: 'Verknüpfen', sym: 'k-rahmen-verkettet', prio: 3 }),

        G('k-obj-anordnen', [
          T({ b: 'ausrichten.zeigen', gr: 'g', kurz: 'Ausrichten', sym: 'ausrichten', tipp: 'Ausrichten, verteilen, anordnen', taste: 'AU' }),
          {
            stapel: [
              T({ b: 'objekt.vorn', gr: 'k', kurz: 'Ganz nach vorn', sym: 'k-ganz-vorn', taste: 'VV' }),
              T({ b: 'objekt.vor', gr: 'k', kurz: 'Eine Ebene nach vorn', sym: 'k-ebene-vor', taste: 'EV' })
            ]
          },
          {
            stapel: [
              T({ b: 'objekt.zurueck', gr: 'k', kurz: 'Eine Ebene nach hinten', sym: 'k-ebene-zurueck', taste: 'EZ' }),
              T({ b: 'objekt.hinten', gr: 'k', kurz: 'Ganz nach hinten', sym: 'k-ganz-hinten', taste: 'HH' })
            ]
          }
        ], { name: 'Anordnen', sym: 'ausrichten', prio: 2, fest: true }),

        G('k-obj-umbruch', [
          T({ b: 'umfluss.zeigen', gr: 'g', kurz: 'Textumbruch', sym: 'k-textumbruch', pfeil: true, oeffne: menuUmbruch, tipp: 'Textumbruch: Quadrat, passend, oben und unten, kein Umfluss, Abstand', taste: 'TU' })
        ], { name: 'Textumbruch', sym: 'k-textumbruch', prio: 3 }),

        G('k-obj-autofit', [
          T({ b: 'rahmen.autofit-text', gr: 'g', kurz: 'Textanpassung', sym: 'k-rahmen', pfeil: true, tipp: 'Textanpassung: nicht anpassen, Text bei Überlauf verkleinern, Form an Text anpassen',
            oeffne: function (anker) { var A = LW.autofit; if (A && A.menuEintraege && H.wahlMenu) H.wahlMenu(anker, A.menuEintraege()); },
            wenn: function () { return !!(LW.autofit && LW.autofit.imBand && LW.autofit.imBand()); }, taste: 'TA' })
        ], { name: 'Textanpassung', sym: 'k-rahmen', prio: 4 }),

        G('k-obj-gruppe', [
          {
            stapel: [
              T({ b: 'objekt.gruppieren', gr: 'k', kurz: 'Gruppieren', sym: 'k-gruppieren', taste: 'GR' }),
              T({ b: 'objekt.gruppe-aufheben', gr: 'k', kurz: 'Aufheben', sym: 'k-gruppe-auf', taste: 'GA' })
            ]
          },
          {
            stapel: [
              T({ b: 'objekt.sperren', gr: 'k', kurz: 'Sperren', sym: 'schloss', taste: 'SP' }),
              T({ b: 'objekt.entsperren', gr: 'k', kurz: 'Entsperren', sym: 'k-schloss-offen', taste: 'EN' })
            ]
          }
        ], { name: 'Gruppe und Sperre', sym: 'k-gruppieren', prio: 4 }),

        G('k-obj-lage', [
          T({ b: 'objekt.lage', gr: 'g', kurz: 'Lage und Grösse', sym: 'k-lage', sperrbar: 'geändert', taste: 'LG' }),
          {
            stapel: [
              T({ b: 'ausrichten.drehen90', gr: 'k', kurz: 'Um 90° drehen', sym: 'k-dreh-rechts', sperrbar: 'gedreht', taste: 'D9' }),
              T({ b: 'ausrichten.drehung-null', gr: 'k', kurz: 'Drehung 0°', sym: 'k-dreh-null', sperrbar: 'gedreht', taste: 'D0' })
            ]
          }
        ], { name: 'Lage und Drehung', sym: 'k-lage', prio: 5 }),

        G('k-obj-weiter', [
          T({ b: 'objekt.link', gr: 'g', kurz: 'Link / Sprung', sym: 'verbindung', taste: 'LK' }),
          T({ b: 'objekt.fassung-alle', gr: 'g', kurz: 'Fassung', sym: 'abschluss', pfeil: true, oeffne: H.menuFassung, tipp: 'Fassung: Lehrperson, Lernende oder beide', taste: 'FA' }),
          {
            stapel: [
              T({ b: 'objekt.duplizieren', gr: 'k', kurz: 'Duplizieren', sym: 'kopie', taste: 'DU' }),
              T({ b: 'objekt.loeschen', gr: 'k', kurz: 'Löschen', sym: 'k-papierkorb', sperrbar: 'gelöscht', taste: 'LO' })
            ]
          }
        ], { name: 'Weiteres', sym: 'kopie', prio: 6 })
      ]
    },

    /* 2. Bild */
    {
      id: 'k-bild', name: 'Bild', kontext: true, taste: 'JP',
      wennDa: function (s) { return s.ids.indexOf('k-bild') >= 0; },
      gruppen: [
        G('k-bild-kern', [
          T({ b: 'bild.ersetzen', gr: 'g', kurz: 'Ersetzen', sym: 'k-ersetzen', tipp: 'Bild ersetzen', taste: 'ER' }),
          T({ b: 'bild.zuschneiden', gr: 'g', kurz: 'Zuschneiden', sym: 'k-zuschneiden', tipp: 'Zuschneiden mit der Maus', taste: 'ZU' }),
          {
            stapel: [
              T({ b: 'bild.zuschneiden-prozent', gr: 'k', kurz: 'Prozentwerte', sym: 'k-prozent', tipp: 'Zuschneiden mit Prozentwerten', taste: 'ZP' }),
              T({ b: 'bild.drehen', gr: 'k', kurz: 'Links drehen', sym: 'k-dreh-links', arg: { richtung: 'links' }, taste: 'DL' }),
              T({ b: 'bild.drehen', gr: 'k', kurz: 'Rechts drehen', sym: 'k-dreh-rechts', arg: { richtung: 'rechts' }, taste: 'DR' })
            ]
          },
          T({ b: 'bild.verhaeltnis', gr: 'g', kurz: 'Originalmass', sym: 'k-verhaeltnis', tipp: 'Originalverhältnis wiederherstellen', wenn: bildFrei, taste: 'OV' })
        ], { name: 'Bild', sym: 'bild', prio: 2, fest: true }),

        G('k-bild-beschreiben', [
          T({ b: 'bild.alttext', gr: 'g', kurz: 'Alternativtext', sym: 'k-alttext', taste: 'AT' }),
          T({ b: 'bild.beschriftung', gr: 'g', kurz: 'Beschriftung', sym: 'beschriftung', wenn: bildImText, taste: 'BE' })
        ], { name: 'Beschreiben', sym: 'k-alttext', prio: 4 }),

        G('k-bild-platz', [
          T({ b: 'bild.loesen', gr: 'g', kurz: 'Vom Text lösen', sym: 'k-loesen', tipp: 'Bild vom Text lösen (frei platzieren)', wenn: bildImText, taste: 'LO' }),
          T({ b: 'bild.einsetzen', gr: 'g', kurz: 'In den Text', sym: 'k-in-text', tipp: 'Bild in den Text setzen', wenn: bildFrei, taste: 'IT' })
        ], { name: 'Platzierung', sym: 'k-loesen', prio: 3 }),

        G('k-bild-umbruch', [
          T({ b: 'umfluss.zeigen', gr: 'g', kurz: 'Textumbruch', sym: 'k-textumbruch', pfeil: true, oeffne: menuUmbruch, wenn: bildFrei, tipp: 'Textumbruch: Mit Text in Zeile, Quadrat, passend, oben und unten, kein Umfluss, Abstand', taste: 'TU' })
        ], { name: 'Textumbruch', sym: 'k-textumbruch', prio: 3 }),

        G('k-bild-anordnen', [
          {
            stapel: [
              T({ b: 'objekt.vorn', gr: 'k', kurz: 'Ganz nach vorn', sym: 'k-ganz-vorn', wenn: bildFrei, taste: 'VV' }),
              T({ b: 'objekt.hinten', gr: 'k', kurz: 'Ganz nach hinten', sym: 'k-ganz-hinten', wenn: bildFrei, taste: 'HH' }),
              T({ b: 'ausrichten.zeigen', gr: 'k', kurz: 'Ausrichten', sym: 'ausrichten', wenn: bildFrei, taste: 'AU' })
            ]
          },
          {
            stapel: [
              T({ b: 'objekt.lage', gr: 'k', kurz: 'Lage und Grösse', sym: 'k-lage', wenn: bildFrei, taste: 'LG' }),
              T({ b: 'rahmen.gestalten', gr: 'k', kurz: 'Rahmen', sym: 'k-rahmen', wenn: bildFrei, taste: 'RG' }),
              T({ b: 'objekt.link', gr: 'k', kurz: 'Link', sym: 'verbindung', wenn: bildFrei, taste: 'LK' })
            ]
          },
          {
            stapel: [
              T({ b: 'objekt.duplizieren', gr: 'k', kurz: 'Duplizieren', sym: 'kopie', wenn: bildFrei, taste: 'DU' }),
              T({ b: 'objekt.loeschen', gr: 'k', kurz: 'Bild löschen', sym: 'k-papierkorb', wenn: bildFrei, taste: 'BL' })
            ]
          },
          T({ b: 'bild.werkzeug', gr: 'g', kurz: 'Bildwerkzeuge', sym: 'bild', tipp: 'Bilder: einfügen, ersetzen, zuschneiden, drehen', taste: 'BW' })
        ], { name: 'Anordnen', sym: 'ausrichten', prio: 6 })
      ]
    },

    /* 3. Tabellenentwurf (E16) */
    {
      id: 'k-tabellenentwurf', name: 'Tabellenentwurf', kontext: true, taste: 'JT',
      wennDa: function (s) { return s.ids.indexOf('k-tabellenentwurf') >= 0; },
      gruppen: [
        G('k-tab-opt', [
          {
            stapel: [
              { haken: 'tabelle.kopfzeile', kurz: 'Überschriftenzeile', gedrueckt: kopfzeileAn, taste: 'KZ' }
            ]
          }
        ], { name: 'Tabellenformatoptionen', sym: 'k-kopfzeile', prio: 2, fest: true }),

        G('k-tab-stil', [
          T({ b: 'tabelle.stil', gr: 'g', kurz: 'Tabellenstil', sym: 'tabelle-stil', pfeil: true, oeffne: H.menuTabellenstil, taste: 'TS' }),
          T({ b: 'tabelle.ampel', gr: 'g', kurz: 'Ampel', sym: 'k-ampel', pfeil: true, oeffne: H.menuAmpel, tipp: 'Ampel der Zeile', taste: 'AM' })
        ], { name: 'Tabellenformatvorlagen', sym: 'tabelle-stil', prio: 3 })
      ]
    },

    /* 4. Tabellenlayout (E16) */
    {
      id: 'k-tabellenlayout', name: 'Tabellenlayout', kontext: true, taste: 'JL',
      wennDa: function (s) { return s.ids.indexOf('k-tabellenlayout') >= 0; },
      gruppen: [
        G('k-tab-einfuegen', [
          {
            stapel: [
              T({ b: 'tabelle.zeile-oben', gr: 'k', kurz: 'Darüber einfügen', sym: 'k-zeile-oben', taste: 'ZO' }),
              T({ b: 'tabelle.zeile-unten', gr: 'k', kurz: 'Darunter einfügen', sym: 'k-zeile-unten', taste: 'ZU' })
            ]
          },
          {
            stapel: [
              T({ b: 'tabelle.spalte-links', gr: 'k', kurz: 'Links einfügen', sym: 'k-spalte-links', taste: 'SL' }),
              T({ b: 'tabelle.spalte-rechts', gr: 'k', kurz: 'Rechts einfügen', sym: 'k-spalte-rechts', taste: 'SR' })
            ]
          }
        ], { name: 'Zeilen und Spalten', sym: 'k-zeile-unten', prio: 2, fest: true }),

        G('k-tab-loeschen', [
          {
            stapel: [
              T({ b: 'tabelle.zeile-loeschen', gr: 'k', kurz: 'Zeile löschen', sym: 'k-zeile-weg', taste: 'ZL' }),
              T({ b: 'tabelle.spalte-loeschen', gr: 'k', kurz: 'Spalte löschen', sym: 'k-spalte-weg', taste: 'SW' }),
              T({ b: 'tabelle.loeschen', gr: 'k', kurz: 'Tabelle löschen', sym: 'k-papierkorb', taste: 'TL' })
            ]
          }
        ], { name: 'Löschen', sym: 'k-papierkorb', prio: 3 }),

        G('k-tab-groesse', [
          T({ b: 'tabelle.breiten', gr: 'g', kurz: 'Spalten gleich', sym: 'k-breiten', tipp: 'Spaltenbreiten gleichmässig verteilen', taste: 'SB' }),
          T({ b: 'tabelle.teilen', gr: 'g', kurz: 'Tabelle teilen', sym: 'k-teilen', tipp: 'Zu lange Tabelle auf neue Seite teilen (Kopfzeile wird wiederholt)', taste: 'TT' })
        ], { name: 'Zellgrösse', sym: 'k-breiten', prio: 4 }),

        G('k-tab-daten', [
          {
            stapel: [
              T({ b: 'tabelle.sortieren-auf', gr: 'k', kurz: 'Aufsteigend', sym: 'k-sort-auf', taste: 'SA' }),
              T({ b: 'tabelle.sortieren-ab', gr: 'k', kurz: 'Absteigend', sym: 'k-sort-ab', taste: 'SD' })
            ]
          }
        ], { name: 'Daten', sym: 'k-sort-auf', prio: 5 })
      ]
    },

    /* 5. Lernpfad (NO-02, E18) */
    {
      id: 'k-lernpfad', name: 'Lernpfad', kontext: true, taste: 'LP',
      wennDa: function (s) { return s.ids.indexOf('k-lernpfad') >= 0; },
      gruppen: [
        G('k-lp-baustein', [
          T({ b: 'lp.baustein.einfuegen', gr: 'g', kurz: 'Baustein einfügen', sym: 'bausteine', taste: 'BE' }),
          {
            stapel: [
              T({ b: 'lp.baustein.duplizieren', gr: 'k', kurz: 'Duplizieren', sym: 'kopie', taste: 'BD' }),
              T({ b: 'lp.baustein.hoch', gr: 'k', kurz: 'Nach oben', sym: 'hoch', taste: 'BH' }),
              T({ b: 'lp.baustein.runter', gr: 'k', kurz: 'Nach unten', sym: 'runter', taste: 'BR' })
            ]
          },
          T({ b: 'lp.baustein.loeschen', gr: 'g', kurz: 'Löschen', sym: 'k-papierkorb', taste: 'BL' })
        ], { name: 'Baustein', sym: 'bausteine', prio: 2, fest: true }),

        G('k-lp-seite', [
          T({ b: 'lp.seite.neu', gr: 'g', kurz: 'Neue Seite', sym: 'seite-plus', tipp: 'Neue Lernpfad-Seite aus Vorlage', taste: 'SN' }),
          {
            stapel: [
              T({ b: 'lp.seite.eigenschaften', gr: 'k', kurz: 'Eigenschaften', sym: 'regler', tipp: 'Seite im Lernpfad: Zone und Beschriftung', taste: 'SE' }),
              T({ b: 'lp.zonen', gr: 'k', kurz: 'Teile und Zonen', sym: 'gliederung', tipp: 'Teile und Zonen bearbeiten', taste: 'SZ' })
            ]
          }
        ], { name: 'Seite', sym: 'seite-plus', prio: 3 })
      ]
    }
  ];

  LW.BAND_O.kontext = KONTEXT;

  /* ---------- Pruefung & Uebergang ---------- */
  function pruefe() {
    var s = lies();
    if (!s) return false;
    var gleich = s.ids.join(',') === stand.ids.join(',') && s.art === stand.art;
    var altIds = stand.ids.slice();
    var akt = LW.bandO && LW.bandO.aktiv ? LW.bandO.aktiv() : 'start';
    var fok = document.activeElement;
    var inhalt = document.getElementById('lw-band-o-inhalt');
    var wegTab = !gleich && altIds.indexOf(akt) >= 0 && s.ids.indexOf(akt) < 0 ? document.getElementById('lw-bo-reiter-' + akt) : null;
    var hatteFokus = !!fok && ((wegTab && fok === wegTab) || (altIds.indexOf(akt) >= 0 && s.ids.indexOf(akt) < 0 && inhalt && inhalt.contains(fok)));

    stand = s;
    if (gleich) return false;

    var faellt = altIds.indexOf(akt) >= 0 && s.ids.indexOf(akt) < 0;
    if (faellt && LW.bandO) {
      LW.bandO.setzeAktivOhneFokus(LW.bandO.zurueck ? LW.bandO.zurueck() : 'start');
    }
    if (LW.bandO && LW.bandO.istOffice && LW.bandO.istOffice()) {
      LW.bandO.neuZeichnen(true);
      if (hatteFokus) {
        var neuerTab = document.getElementById('lw-bo-reiter-' + LW.bandO.aktiv());
        if (neuerTab) neuerTab.focus({ preventScroll: true });
      }
    }
    LW.melde('kontext', { ids: s.ids.slice(), id: s.ids[s.ids.length - 1] || null, art: s.art });
    return true;
  }

  LW.bandKontext = {
    lies: lies,
    stand: function () { return stand; },
    pruefe: pruefe
  };
})();

/* == 14f-band-praesentation.js: Praesentationsreiter wie PowerPoint fuer das Office-Menueband (Craft-Projekt 2, Folgerunde).
   Baut auf dem Datenformat von 14c-band-daten.js auf (LW.BAND_O.praesentation, LW.bandO_T, LW.bandO_G).
   Acht Reiter nach Davids 7 PowerPoint-Bildschirmfotos und Entscheiden E11, E12, E13, E15, E16, E17:
   Start, Einfügen, Entwurf, Übergänge, Animationen, Bildschirmpräsentation, Überprüfen, Ansicht.
   Folienmaster-Ansicht gehört dem Kern (K-09c) und wird hier nicht nachgebaut (Knopf «Folienmaster» ruft P2 auf). == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui;
  if (!LW || !LW.BAND_O || !LW.bandO_T || !LW.bandO_G) return;
  var T = LW.bandO_T, G = LW.bandO_G, DOK = LW.BAND_O.dokument || [];

  /* ---------- Hilfen fuer aktive Folie und Bearbeitbarkeit ---------- */
  function aktuelleFolie() {
    var d = LW.zustand.doc;
    if (!d || !Array.isArray(d.seiten) || !d.seiten.length) return null;
    return (LW.seite && LW.seite(LW.zustand.seitenId)) || d.seiten[0];
  }
  function gewaehlteFolienIds() {
    var d = LW.zustand.doc, s = aktuelleFolie();
    if (!d || !s) return [];
    var w = (LW.seitenWahl ? LW.seitenWahl() : []).filter(function (id) {
      return d.seiten.some(function (x) { return x.id === id; });
    });
    return (w.length > 1 && w.indexOf(s.id) >= 0) ? w : [s.id];
  }
  function bearbeitbarGrund() {
    if (!LW.zustand.doc) return 'Öffne zuerst eine Präsentation.';
    if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.gesperrt && LW.gesperrt()) return typeof LW.gesperrt() === 'string' ? LW.gesperrt() : 'Das Dokument ist geschützt.';
    return true;
  }
  function objektGrund() {
    var g = bearbeitbarGrund();
    if (g !== true) return g;
    var gew = LW.objekte && LW.objekte.gewaehlteRahmen ? LW.objekte.gewaehlteRahmen() : [];
    return gew.length ? true : 'Wähle zuerst ein Objekt auf der Folie.';
  }

  /* ---------- Uebergangs-Daten & Befehle (kompatibel mit 72-uebergaenge.js) ---------- */
  var UEB_ARTEN = [
    ['keiner', 'Ohne'],
    ['ueberblenden', 'Überblenden'],
    ['schieben', 'Schieben'],
    ['wischen', 'Wischen'],
    ['aufdecken', 'Aufdecken'],
    ['teilen', 'Teilen'],
    ['zoomen', 'Zoomen'],
    ['schwarzblende', 'Schwarzblende']
  ];
  var UEB_RICHTUNG_SEITE = [['rechts', 'Von rechts'], ['links', 'Von links'], ['oben', 'Von oben'], ['unten', 'Von unten']];
  var UEB_RICHTUNG_TEILEN = [['waagrecht', 'Waagrecht'], ['senkrecht', 'Senkrecht']];
  var UEB_DAUERN = [0.3, 0.6, 1.0, 1.5, 2.0, 3.0];

  function normUebergang(u) {
    if (LW.uebergaenge && LW.uebergaenge.normiere) return LW.uebergaenge.normiere(u);
    return u && u.art ? u : null;
  }
  function aktuellerUebergang() {
    var s = aktuelleFolie();
    return s ? normUebergang(s.uebergang) : null;
  }
  function aktuelleUebergangArt() {
    var u = aktuellerUebergang();
    return (u && u.art) || 'keiner';
  }
  function richtungenFuer(art) {
    if (art === 'teilen') return UEB_RICHTUNG_TEILEN;
    if (art === 'schieben' || art === 'wischen' || art === 'aufdecken') return UEB_RICHTUNG_SEITE;
    return null;
  }
  function schreibeUebergang(titel, aenderer, alleFolien) {
    var g = bearbeitbarGrund();
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var d = LW.zustand.doc, ids = alleFolien ? d.seiten.map(function (s) { return s.id; }) : gewaehlteFolienIds();
    if (!ids.length) return false;
    return LW.aendern(titel, function (doc) {
      doc.seiten.forEach(function (s) {
        if (ids.indexOf(s.id) < 0) return;
        var basis = normUebergang(s.uebergang) || { dauer: 0.6, richtung: 'rechts', auto: null };
        var neu = aenderer(basis, s);
        neu = normUebergang(neu);
        if (neu) s.uebergang = JSON.parse(JSON.stringify(neu));
        else delete s.uebergang;
      });
    }, { seiten: ids });
  }

  UEB_ARTEN.forEach(function (x) {
    LW.befehl('uebergang.art.' + x[0], {
      titel: 'Übergang: ' + x[1],
      versteckt: true,
      aktiv: bearbeitbarGrund,
      gedrueckt: function () { return aktuelleUebergangArt() === x[0]; },
      ausfuehren: function () {
        return schreibeUebergang('Übergang «' + x[1] + '»', function (b) {
          var n = { dauer: b.dauer || 0.6, richtung: b.richtung || 'rechts', auto: b.auto || null };
          if (x[0] !== 'keiner') {
            n.art = x[0];
            var r = richtungenFuer(x[0]);
            if (r && !r.some(function (o) { return o[0] === n.richtung; })) n.richtung = r[0][0];
          }
          return n;
        }, false);
      }
    });
  });

  LW.befehl('uebergang.richtung', {
    titel: 'Effektoptionen (Übergang)',
    versteckt: true,
    aktiv: function () {
      var g = bearbeitbarGrund();
      if (g !== true) return g;
      return richtungenFuer(aktuelleUebergangArt()) ? true : 'Dieser Übergang hat keine Richtungsoptionen.';
    },
    ausfuehren: function (richtung) {
      if (!richtung) return LW.fuehreAus('uebergang.zeigen');
      return schreibeUebergang('Übergangsrichtung', function (b) {
        b.richtung = richtung;
        return b;
      }, false);
    }
  });

  LW.befehl('uebergang.dauer', {
    titel: 'Übergangsdauer',
    versteckt: true,
    aktiv: function () {
      var g = bearbeitbarGrund();
      if (g !== true) return g;
      return aktuelleUebergangArt() !== 'keiner' ? true : 'Wähle zuerst einen Übergang.';
    },
    ausfuehren: function (sek) {
      if (typeof sek !== 'number' || !isFinite(sek)) return LW.fuehreAus('uebergang.zeigen');
      return schreibeUebergang('Übergangsdauer', function (b) {
        b.dauer = Math.max(0.2, Math.min(5, sek));
        return b;
      }, false);
    }
  });

  LW.befehl('uebergang.auto-an', {
    titel: 'Automatisch weiter nach Zeit',
    versteckt: true,
    aktiv: bearbeitbarGrund,
    gedrueckt: function () {
      var u = aktuellerUebergang();
      return !!(u && u.auto);
    },
    ausfuehren: function (sek) {
      var u = aktuellerUebergang();
      var warAn = !!(u && u.auto);
      var zielWert = typeof sek === 'number' && isFinite(sek) ? Math.max(0.5, Math.min(3600, sek)) : (warAn ? null : 5);
      return schreibeUebergang(zielWert ? 'Automatisch weiter' : 'Automatisch weiter aus', function (b) {
        b.auto = zielWert;
        return b;
      }, false);
    }
  });

  LW.befehl('uebergang.alle', {
    titel: 'Übergang auf alle Folien anwenden',
    versteckt: true,
    aktiv: function () {
      var g = bearbeitbarGrund();
      if (g !== true) return g;
      var d = LW.zustand.doc;
      return d && d.seiten.length > 1 ? true : 'Es gibt nur eine Folie.';
    },
    ausfuehren: function () {
      var u = aktuellerUebergang();
      var ok = schreibeUebergang('Übergang auf alle Folien anwenden', function () {
        return u ? JSON.parse(JSON.stringify(u)) : null;
      }, true);
      if (ok) ui.toast('Übergang auf alle Folien übernommen.', 'ok');
      return ok;
    }
  });

  LW.befehl('uebergang.vorschau', {
    titel: 'Übergang-Vorschau abspielen',
    versteckt: true,
    aktiv: function () {
      var g = bearbeitbarGrund();
      if (g !== true) return g;
      return aktuelleUebergangArt() !== 'keiner' ? true : 'Wähle zuerst einen Übergang.';
    },
    ausfuehren: function () {
      var s = aktuelleFolie(), u = aktuellerUebergang();
      if (!s || !u || !u.art) { ui.toast('Wähle zuerst einen Übergang.', 'hinweis'); return false; }
      if (LW.uebergaenge && LW.uebergaenge.reduziert && LW.uebergaenge.reduziert()) {
        ui.toast('Bewegung ist auf deinem Gerät reduziert.', 'hinweis');
        return true;
      }
      var sEl = LW.editor && LW.editor.seiteEl ? LW.editor.seiteEl(s.id) : null;
      if (!sEl || !LW.uebergaenge || !LW.uebergaenge.spiele) return LW.fuehreAus('uebergang.zeigen');
      var klon = document.createElement('div');
      klon.style.cssText = 'position:absolute;inset:0;background:var(--grund,#FFFFFF);opacity:0.92;pointer-events:none;z-index:1;';
      sEl.appendChild(klon);
      LW.uebergaenge.spiele(klon, sEl, sEl, u).then(function () { if (klon.parentNode) klon.remove(); });
      return true;
    }
  });

  /* ---------- Animations-Schnellbefehle (kompatibel mit 73-animationen.js) ---------- */
  var ANIM_SCHNELL = [
    ['erscheinen', 'Erscheinen', 'eingang'],
    ['einblenden', 'Einblenden', 'eingang'],
    ['einfliegen', 'Einfliegen', 'eingang'],
    ['zoomen', 'Zoomen', 'eingang'],
    ['pulsieren', 'Pulsieren', 'betonung'],
    ['vergroessern', 'Vergrössern', 'betonung'],
    ['ausblenden', 'Ausblenden', 'ausgang'],
    ['hinausfliegen', 'Hinausfliegen', 'ausgang']
  ];
  function animationenFuerWahl() {
    var s = aktuelleFolie(), gew = LW.objekte && LW.objekte.gewaehlt ? LW.objekte.gewaehlt() : [];
    if (!s || !gew.length || !Array.isArray(s.animationen)) return [];
    return s.animationen.filter(function (a) { return gew.indexOf(a.ziel) >= 0; });
  }

  ANIM_SCHNELL.forEach(function (x) {
    LW.befehl('animation.effekt.' + x[0], {
      titel: 'Animation: ' + x[1],
      versteckt: true,
      aktiv: objektGrund,
      gedrueckt: function () {
        return animationenFuerWahl().some(function (a) { return a.effekt === x[0]; });
      },
      ausfuehren: function () {
        var g = objektGrund();
        if (g !== true) { ui.toast(g, 'hinweis'); return false; }
        var s = aktuelleFolie(), gew = LW.objekte.gewaehlt();
        if (!s || !gew.length) return false;
        var sid = s.id;
        var ok = LW.aendern('Animation «' + x[1] + '»', function (doc) {
          var seite = LW.seite(sid);
          if (!seite) return;
          seite.animationen = Array.isArray(seite.animationen) ? seite.animationen : [];
          gew.forEach(function (rid) {
            seite.animationen.push({
              id: LW.neueId('a'),
              ziel: rid,
              absatz: null,
              gruppe: x[2],
              effekt: x[0],
              start: 'klick',
              dauer: 0.5,
              verzoegerung: 0,
              richtung: 'unten'
            });
          });
        }, { seiten: [sid] });
        if (ok) ui.toast('Animation «' + x[1] + '» hinzugefügt.', 'ok');
        return ok;
      }
    });
  });

  LW.befehl('animation.start-wahl', {
    titel: 'Startzeitpunkt der Animation',
    versteckt: true,
    aktiv: function () {
      var g = objektGrund();
      if (g !== true) return g;
      return animationenFuerWahl().length ? true : 'Das gewählte Objekt hat noch keine Animation.';
    },
    ausfuehren: function (startArt) {
      if (['klick', 'mit', 'nach'].indexOf(startArt) < 0) return LW.fuehreAus('animation.zeigen');
      var s = aktuelleFolie(), gew = LW.objekte.gewaehlt();
      if (!s || !gew.length) return false;
      var sid = s.id;
      return LW.aendern('Start der Animation ändern', function () {
        var seite = LW.seite(sid);
        if (!seite || !Array.isArray(seite.animationen)) return;
        for (var i = seite.animationen.length - 1; i >= 0; i--) {
          if (gew.indexOf(seite.animationen[i].ziel) >= 0) {
            seite.animationen[i].start = startArt;
            break;
          }
        }
      }, { seiten: [sid] });
    }
  });

  LW.befehl('animation.entfernen', {
    titel: 'Animationen des Objekts entfernen',
    versteckt: true,
    aktiv: function () {
      var g = objektGrund();
      if (g !== true) return g;
      return animationenFuerWahl().length ? true : 'Das gewählte Objekt hat noch keine Animation.';
    },
    ausfuehren: function () {
      var s = aktuelleFolie(), gew = LW.objekte.gewaehlt();
      if (!s || !gew.length) return false;
      var sid = s.id;
      var ok = LW.aendern('Animationen entfernen', function () {
        var seite = LW.seite(sid);
        if (!seite || !Array.isArray(seite.animationen)) return;
        seite.animationen = seite.animationen.filter(function (a) { return gew.indexOf(a.ziel) < 0; });
      }, { seiten: [sid] });
      if (ok) ui.toast('Animationen des Objekts entfernt.', 'ok');
      return ok;
    }
  });

  LW.befehl('animation.vorschau', {
    titel: 'Animationsvorschau auf dieser Folie',
    versteckt: true,
    aktiv: function () {
      var g = bearbeitbarGrund();
      if (g !== true) return g;
      var s = aktuelleFolie();
      return s && Array.isArray(s.animationen) && s.animationen.length ? true : 'Auf dieser Folie gibt es noch keine Animationen.';
    },
    ausfuehren: function () {
      var s = aktuelleFolie(), doc = LW.zustand.doc;
      if (!s || !Array.isArray(s.animationen) || !s.animationen.length) {
        ui.toast('Auf dieser Folie gibt es noch keine Animationen.', 'hinweis');
        return false;
      }
      var sEl = LW.editor && LW.editor.seiteEl ? LW.editor.seiteEl(s.id) : null;
      if (!sEl || !LW.animationen || !LW.animationen.baueAblauf) return LW.fuehreAus('animation.zeigen');
      var ab = LW.animationen.baueAblauf(s, sEl, doc);
      if (!ab || !ab.schritte) return false;
      var k = 1;
      function naechster() {
        if (k > ab.schritte) {
          setTimeout(function () { ab.ende(); ab.zeige(ab.schritte, true); }, 350);
          return;
        }
        var d = Math.max(0.35, ab.schrittDauer(k));
        ab.zeige(k, false);
        k += 1;
        setTimeout(naechster, Math.round(d * 1000) + 250);
      }
      naechster();
      return true;
    }
  });

  /* ---------- Menues fuer PowerPoint-Knoepfe ---------- */
  function menuNeueFolie() {
    var d = LW.zustand.doc;
    var layouts = (d && LW.layoutListe) ? LW.layoutListe(d) : [];
    var e = layouts.map(function (l) {
      return { text: 'Neue Folie: ' + l.name, aktion: function () { LW.fuehreAus('seite.neu', l.id); } };
    });
    if (e.length) e.push('trenner');
    e.push({ text: 'Aktuelle Folie duplizieren', aktion: function () { LW.fuehreAus('seite.duplizieren'); } });
    return e;
  }
  function menuLayout() {
    var d = LW.zustand.doc, s = aktuelleFolie();
    var layouts = (d && LW.layoutListe) ? LW.layoutListe(d) : [];
    var e = layouts.map(function (l) {
      return {
        text: l.name,
        gewaehlt: !!(s && s.layout === l.id),
        aktion: function () {
          if (LW.folienLayout) LW.folienLayout(gewaehlteFolienIds(), l.id);
        }
      };
    });
    if (e.length) e.push('trenner');
    e.push({ text: 'Layout-Übersicht mit Vorschau …', aktion: function () { LW.fuehreAus('folien.layout'); } });
    return e;
  }
  function menuAnordnen() {
    return [
      { text: 'Eine Ebene nach vorn', aktion: function () { LW.fuehreAus('objekt.vor'); } },
      { text: 'Ganz nach vorn', aktion: function () { LW.fuehreAus('objekt.vorn'); } },
      { text: 'Eine Ebene nach hinten', aktion: function () { LW.fuehreAus('objekt.zurueck'); } },
      { text: 'Ganz nach hinten', aktion: function () { LW.fuehreAus('objekt.hinten'); } },
      'trenner',
      { text: 'Gruppieren', aktion: function () { LW.fuehreAus('objekt.gruppieren'); } },
      { text: 'Gruppierung aufheben', aktion: function () { LW.fuehreAus('objekt.gruppe-aufheben'); } },
      'trenner',
      { text: 'Um 90° drehen', aktion: function () { LW.fuehreAus('ausrichten.drehen90'); } },
      { text: 'Ausrichten und verteilen …', aktion: function () { LW.fuehreAus('ausrichten.zeigen'); } },
      'trenner',
      { text: 'Auswahlbereich öffnen', aktion: function () { LW.fuehreAus('auswahlbereich.zeigen'); } }
    ];
  }
  function menuLinks() {
    var e = [];
    if (LW.befehle['link.einfuegen']) e.push({ text: 'Link einfügen …', aktion: function () { LW.fuehreAus('link.einfuegen'); } });
    if (LW.befehle['sprungknopf.einfuegen']) e.push({ text: 'Sprungknopf einfügen …', aktion: function () { LW.fuehreAus('sprungknopf.einfuegen'); } });
    if (e.length) e.push('trenner');
    e.push({ text: 'Links und Sprünge verwalten …', aktion: function () { LW.fuehreAus('spruenge.zeigen'); } });
    return e;
  }
  function menuFolienformat() {
    var d = LW.zustand.doc;
    var ist169 = d && d.format && Math.abs(d.format.b / d.format.h - 16 / 9) < 0.02;
    var ist43 = d && d.format && Math.abs(d.format.b / d.format.h - 4 / 3) < 0.02;
    var e = [];
    if (LW.folien && LW.folien.formatAendern) {
      e.push(
        { text: 'Breitbild (16:9)', gewaehlt: !!ist169, aktion: function () { LW.folien.formatAendern(338.67, 190.5); } },
        { text: 'Standard (4:3)', gewaehlt: !!ist43, aktion: function () { LW.folien.formatAendern(254, 190.5); } },
        'trenner'
      );
    }
    e.push({ text: 'Foliengrösse einrichten …', aktion: function () { LW.fuehreAus('folien.format'); } });
    return e;
  }
  function menuUebergangRichtung() {
    var art = aktuelleUebergangArt(), u = aktuellerUebergang(), r = richtungenFuer(art);
    if (!r) return [{ text: 'Keine Richtungsoptionen für diesen Übergang', gesperrt: 'Wähle Schieben, Wischen, Aufdecken oder Teilen.' }];
    return r.map(function (o) {
      return { text: o[1], gewaehlt: !!(u && u.richtung === o[0]), aktion: function () { LW.fuehreAus('uebergang.richtung', o[0]); } };
    });
  }
  function menuUebergangDauer() {
    var u = aktuellerUebergang(), akt = u ? u.dauer : 0.6;
    var e = UEB_DAUERN.map(function (s) {
      return { text: String(s.toFixed(1)).replace('.', ',') + ' s', gewaehlt: Math.abs(akt - s) < 0.05, aktion: function () { LW.fuehreAus('uebergang.dauer', s); } };
    });
    e.push('trenner', { text: 'Eigene Dauer im Dialog …', aktion: function () { LW.fuehreAus('uebergang.zeigen'); } });
    return e;
  }
  function menuUebergangAuto() {
    var u = aktuellerUebergang(), akt = u && u.auto ? u.auto : null;
    var werte = [3, 5, 10, 15, 30];
    var e = werte.map(function (s) {
      return { text: 'Nach ' + s + ' Sekunden', gewaehlt: akt === s, aktion: function () { LW.fuehreAus('uebergang.auto-an', s); } };
    });
    if (akt) e.push('trenner', { text: 'Automatik ausschalten', aktion: function () { LW.fuehreAus('uebergang.auto-an'); } });
    e.push('trenner', { text: 'Eigene Zeit im Dialog …', aktion: function () { LW.fuehreAus('uebergang.zeigen'); } });
    return e;
  }
  function menuAnimationStart() {
    var l = animationenFuerWahl(), akt = l.length ? l[l.length - 1].start : 'klick';
    return [
      { text: 'Bei Klick', gewaehlt: akt === 'klick', aktion: function () { LW.fuehreAus('animation.start-wahl', 'klick'); } },
      { text: 'Mit vorherigem', gewaehlt: akt === 'mit', aktion: function () { LW.fuehreAus('animation.start-wahl', 'mit'); } },
      { text: 'Nach vorherigem', gewaehlt: akt === 'nach', aktion: function () { LW.fuehreAus('animation.start-wahl', 'nach'); } }
    ];
  }
  function menuAufzeichnen() {
    return [
      { text: 'Sprachaufnahme je Folie …', aktion: function () { LW.fuehreAus('aufnahme.zeigen'); } },
      { text: 'Video der Vorführung aufnehmen …', aktion: function () { LW.fuehreAus('aufnahme.video'); } }
    ];
  }

  /* ---------- Die acht PowerPoint-Reiter ---------- */
  var PRAESENTATION = [
    /* 1. Start (Vorbild Powerpoint.49) */
    {
      id: 'start', name: 'Start', taste: 'R', gruppen: [
        DOK[0].gruppen[0],   // Zwischenablage (Einfügen g▾ + Ausschneiden/Kopieren/Format übertragen)
        G('folien', [
          T({ b: 'seite.neu', gr: 'g', kurz: 'Neue Folie', sym: 'seite-plus', seitenWort: true, geteilt: true, menu: menuNeueFolie, taste: 'I' }),
          {
            stapel: [
              T({ f: 'P3', gr: 'k', kurz: 'Layout', pfeil: true, menu: menuLayout, taste: 'L' }),
              T({ b: 'folien.layout-zuruecksetzen', gr: 'k', kurz: 'Zurücksetzen', sym: 'rueckgaengig', taste: 'Z' }),
              T({ b: 'seite.duplizieren', gr: 'k', kurz: 'Duplizieren', sym: 'kopie', taste: 'D' })
            ]
          }
        ], { name: 'Folien', sym: 'folie', prio: 2, fest: true }),
        DOK[0].gruppen[1],   // Schriftart (E12: Wortfeld + A▲/A▼ + Drehregler)
        DOK[0].gruppen[2],   // Absatz (Aufzählung, Nummern, Einzug, 4 Ausrichtungen, Zeilenabstand)
        /* E11: Bilder und Formen bleiben links in der Werkzeugleiste; Textfeld, Anordnen, Stil & Auswahlbereich stehen hier */
        G('zeichnen-anordnen', [
          T({ b: 'textrahmen.neu', gr: 'g', kurz: 'Textfeld', sym: 'k-rahmen', taste: 'TX' }),
          T({ f: 'P8', gr: 'g', kurz: 'Anordnen', pfeil: true, menu: menuAnordnen, taste: 'G' }),
          {
            stapel: [
              T({ b: 'rahmen.gestalten', gr: 'k', kurz: 'Rahmenstil', sym: 'palette', taste: 'RS' }),
              T({ b: 'auswahlbereich.zeigen', gr: 'k', kurz: 'Auswahlbereich', sym: 'master', taste: 'AB' })
            ]
          }
        ], { name: 'Zeichnen und Anordnen', sym: 'ausrichten', prio: 5 }),
        G('bearbeiten-pr', [
          T({ f: 'W11', gr: 'g', kurz: 'Suchen', tipp: 'Suchen und Ersetzen (⌘F)', taste: 'ZN' })
        ], { name: 'Bearbeiten', sym: 'suche', prio: 8 })
      ]
    },

    /* 2. Einfügen (Vorbild Powerpoint.54, E11 ohne Bild/Form/Pikto/SmartArt/Diagramm, E13 Ausfüllfelder hier) */
    {
      id: 'einfuegen', name: 'Einfügen', taste: 'N', gruppen: [
        G('folien-einfuegen', [
          T({ b: 'seite.neu', gr: 'g', kurz: 'Neue Folie', sym: 'seite-plus', seitenWort: true, geteilt: true, menu: menuNeueFolie, taste: 'NF' })
        ], { name: 'Folien', sym: 'folie', prio: 2, fest: true }),
        G('tabelle-pr', [
          T({ f: 'W20', gr: 'g', kurz: 'Tabelle', taste: 'T' })
        ], { name: 'Tabelle', sym: 'tabelle', prio: 2 }),
        G('verknuepfungen-pr', [
          T({ f: 'P15', gr: 'g', kurz: 'Links', pfeil: true, menu: menuLinks, taste: 'I' }),
          {
            stapel: [
              T({ b: 'link.einfuegen', gr: 'k', kurz: 'Link', sym: 'verbindung', taste: 'LI' }),
              T({ b: 'sprungknopf.einfuegen', gr: 'k', kurz: 'Sprungknopf', sym: 'pfeil-rechts', taste: 'SK' })
            ]
          }
        ], { name: 'Verknüpfungen', sym: 'verbindung', prio: 6 }),
        G('kommentar-pr', [
          T({ b: 'kommentar.neu', gr: 'g', kurz: 'Kommentar', sym: 'sprechblase', taste: 'L' })
        ], { name: 'Kommentare', sym: 'sprechblase', prio: 7 }),
        G('text-pr', [
          T({ b: 'textrahmen.neu', gr: 'g', kurz: 'Textfeld', sym: 'k-rahmen', taste: 'X' }),
          T({ f: 'P5', gr: 'g', kurz: 'Foliennummer', taste: 'FN' }),
          T({ f: 'W30', gr: 'g', kurz: 'Bausteine', taste: 'B' }),
          {
            stapel: [
              T({ b: 'kasten.einfuegen', gr: 'k', kurz: 'Kasten', taste: 'K' }),
              T({ b: 'autotext.einfuegen', gr: 'k', kurz: 'Textbaustein', taste: 'TB' }),
              T({ b: 'autotext.zeigen', gr: 'k', kurz: 'Verwalten', taste: 'TV' })
            ]
          }
        ], { name: 'Text', sym: 'bausteine', prio: 3 }),
        G('felder-pr', [
          T({ f: 'W29', gr: 'g', kurz: 'Ausfüllfelder', taste: 'F' })
        ], { name: 'Felder', sym: 'feld', prio: 8 }),
        G('symbole-pr', [
          T({ f: 'W34', gr: 'g', kurz: 'Formel', taste: 'E' }),
          T({ b: 'sonderzeichen.zeigen', gr: 'g', kurz: 'Zeichen', name: 'Sonderzeichen', tipp: 'Sonderzeichen einfügen', taste: 'U' })
        ], { name: 'Symbole', sym: 'omega', prio: 6 }),
        G('medien-pr', [
          T({ f: 'P14', gr: 'g', kurz: 'Video & Audio', sym: 'video', taste: 'M' }),
          T({ f: 'P23', gr: 'g', kurz: 'Audio aufnehmen', name: 'Audioaufnahme', sym: 'mikrofon', taste: 'AA' })
        ], { name: 'Medien', sym: 'video', prio: 4 }),
        G('bibliothek-pr', [
          T({ b: 'vault.suche', gr: 'g', kurz: 'Vault', tipp: 'Im Vault suchen', taste: 'VS' })
        ], { name: 'Bibliothek', sym: 'suche', prio: 9 })
      ]
    },

    /* 3. Entwurf (Vorbild Powerpoint.03) */
    {
      id: 'entwurf', name: 'Entwurf', taste: 'G', gruppen: [
        G('designs-pr', [
          { katalog: 'designs', taste: 'DS' },
          T({ b: 'vorlagenpaket.zeigen', gr: 'g', kurz: 'Vorlagen', tipp: 'Vorlagen und Designsysteme', taste: 'TH' })
        ], { name: 'Designs', sym: 'bibliothek', prio: 2, fest: true }),
        G('varianten-pr', [
          T({ f: 'P4', gr: 'g', kurz: 'Farben & Design', tipp: 'Designfarben und Hintergrund anpassen', taste: 'TC' }),
          T({ f: 'W17', gr: 'g', kurz: 'Schriftarten', tipp: 'Formatvorlagen und Schriften verwalten', taste: 'TF' }),
          T({ b: 'formatvorlagen.bereich', gr: 'g', kurz: 'Stilbereich', name: 'Formatvorlagen', sym: 'vorlagen', tipp: 'Bereich Formatvorlagen rechts öffnen', taste: 'FV' })
        ], { name: 'Varianten', sym: 'palette', prio: 4 }),
        G('anpassen-pr', [
          T({ f: 'P3', gr: 'g', kurz: 'Layout', pfeil: true, menu: menuLayout, taste: 'LA' }),
          T({ f: 'P1', gr: 'g', kurz: 'Folien-grösse', name: 'Foliengrösse', pfeil: true, menu: menuFolienformat, taste: 'FG' })
        ], { name: 'Anpassen', sym: 'folie', prio: 3 })
      ]
    },

    /* 4. Übergänge (Vorbild Powerpoint.07) */
    {
      id: 'uebergaenge', name: 'Übergänge', taste: 'K', gruppen: [
        G('ueb-vorschau', [
          T({ b: 'uebergang.vorschau', gr: 'g', kurz: 'Vorschau', sym: 'abspielen', taste: 'P' })
        ], { name: 'Vorschau', sym: 'abspielen', prio: 2, fest: true }),
        G('ueb-effekte', [
          {
            zeilen: [
              [
                T({ b: 'uebergang.art.keiner', gr: 'k', kurz: 'Ohne', sym: 'schliessen', taste: 'O' }),
                T({ b: 'uebergang.art.ueberblenden', gr: 'k', kurz: 'Überblenden', sym: 'uebergang', taste: 'U' }),
                T({ b: 'uebergang.art.schieben', gr: 'k', kurz: 'Schieben', sym: 'pfeil-rechts', taste: 'S' }),
                T({ b: 'uebergang.art.wischen', gr: 'k', kurz: 'Wischen', sym: 'pfeil-austausch', taste: 'W' })
              ],
              [
                T({ b: 'uebergang.art.aufdecken', gr: 'k', kurz: 'Aufdecken', sym: 'folie', taste: 'A' }),
                T({ b: 'uebergang.art.teilen', gr: 'k', kurz: 'Teilen', sym: 'k-teilen', taste: 'T' }),
                T({ b: 'uebergang.art.zoomen', gr: 'k', kurz: 'Zoomen', sym: 'zoom-plus', taste: 'Z' }),
                T({ b: 'uebergang.art.schwarzblende', gr: 'k', kurz: 'Schwarzblende', sym: 'stimmung', taste: 'B' })
              ]
            ]
          },
          T({ b: 'uebergang.richtung', gr: 'g', kurz: 'Effekt-Optionen', name: 'Effektoptionen', sym: 'ausrichten', pfeil: true, menu: menuUebergangRichtung, taste: 'E' }),
          T({ f: 'P20', gr: 'g', kurz: 'Alle Optionen', tipp: 'Übergang-Dialog öffnen', taste: 'AO' })
        ], { name: 'Übergang zu dieser Folie', sym: 'uebergang', prio: 3, fest: true }),
        G('ueb-dauer', [
          {
            stapel: [
              T({ b: 'uebergang.dauer', gr: 'k', kurz: 'Dauer', sym: 'uhr', pfeil: true, menu: menuUebergangDauer, taste: 'D' }),
              { haken: 'uebergang.auto-an', kurz: 'Automatisch weiter', taste: 'N' },
              T({ b: 'uebergang.auto-an', gr: 'k', kurz: 'Zeit wählen', sym: 'sanduhr', pfeil: true, menu: menuUebergangAuto, taste: 'AZ' })
            ]
          },
          T({ b: 'uebergang.alle', gr: 'g', kurz: 'Auf alle anwenden', sym: 'kopie', taste: 'L' })
        ], { name: 'Anzeigedauer', sym: 'uhr', prio: 5 })
      ]
    },

    /* 5. Animationen (Vorbild PowerPoint Animationen + 73-animationen.js) */
    {
      id: 'animationen', name: 'Animationen', taste: 'A', gruppen: [
        G('anim-vorschau', [
          T({ b: 'animation.vorschau', gr: 'g', kurz: 'Vorschau', sym: 'abspielen', taste: 'P' })
        ], { name: 'Vorschau', sym: 'abspielen', prio: 2, fest: true }),
        G('anim-effekte', [
          {
            zeilen: [
              [
                T({ b: 'animation.effekt.erscheinen', gr: 'k', kurz: 'Erscheinen', sym: 'animation', taste: 'E1' }),
                T({ b: 'animation.effekt.einblenden', gr: 'k', kurz: 'Einblenden', sym: 'funken', taste: 'E2' }),
                T({ b: 'animation.effekt.einfliegen', gr: 'k', kurz: 'Einfliegen', sym: 'pfeil-rechts', taste: 'E3' }),
                T({ b: 'animation.effekt.zoomen', gr: 'k', kurz: 'Zoomen', sym: 'zoom-plus', taste: 'E4' })
              ],
              [
                T({ b: 'animation.effekt.pulsieren', gr: 'k', kurz: 'Pulsieren', sym: 'stern', taste: 'B1' }),
                T({ b: 'animation.effekt.vergroessern', gr: 'k', kurz: 'Vergrössern', sym: 'einpassen', taste: 'B2' }),
                T({ b: 'animation.effekt.ausblenden', gr: 'k', kurz: 'Ausblenden', sym: 'auge', taste: 'A1' }),
                T({ b: 'animation.effekt.hinausfliegen', gr: 'k', kurz: 'Hinausfliegen', sym: 'pfeil-links', taste: 'A2' })
              ]
            ]
          },
          T({ f: 'P21', gr: 'g', kurz: 'Alle Effekte', tipp: 'Alle 12 Animationen und Reihenfolge', taste: 'AE' })
        ], { name: 'Animation', sym: 'animation', prio: 3, fest: true }),
        G('anim-erweitert', [
          T({ b: 'animation.zeigen', gr: 'g', kurz: 'Ablauf zeigen', name: 'Animationsbereich', sym: 'gliederung', tipp: 'Ablauf und Reihenfolge aller Animationen', taste: 'AB' }),
          {
            stapel: [
              T({ b: 'animation.start-wahl', gr: 'k', kurz: 'Start', sym: 'uhr', pfeil: true, menu: menuAnimationStart, taste: 'ST' }),
              T({ b: 'animation.entfernen', gr: 'k', kurz: 'Entfernen', sym: 'papierkorb', taste: 'EN' })
            ]
          }
        ], { name: 'Erweiterte Animation', sym: 'gliederung', prio: 5 })
      ]
    },

    /* 6. Bildschirmpräsentation (Vorbild Powerpoint.14, E13 inkl. Aufzeichnen und Stift-Vorführung) */
    {
      id: 'schau', name: 'Bildschirmpräsentation', taste: 'S', gruppen: [
        G('schau-starten', [
          T({ b: 'schau.start', gr: 'g', kurz: 'Vom Anfang', sym: 'abspielen', tipp: 'Vom Anfang wiedergeben (F5)', taste: 'B' }),
          T({ b: 'schau.start-aktuell', gr: 'g', kurz: 'Ab dieser Folie', sym: 'abspielen', tipp: 'Ab der aktuellen Folie wiedergeben (⇧F5)', taste: 'C' }),
          T({ f: 'P18', gr: 'g', kurz: 'Referenten-Ansicht', name: 'Referentenansicht', sym: 'referent', taste: 'R' })
        ], { name: 'Starten', sym: 'abspielen', prio: 2, fest: true }),
        G('schau-einrichten', [
          T({ f: 'P17', gr: 'g', kurz: 'Einrichten …', tipp: 'Bildschirmpräsentation einrichten', taste: 'E' }),
          T({ f: 'P22', gr: 'g', kurz: 'Mit Stift vorführen', sym: 'stift', taste: 'ST' })
        ], { name: 'Einrichten', sym: 'regler', prio: 4 }),
        G('schau-aufzeichnen', [
          T({ f: 'P23', gr: 'g', kurz: 'Aufzeichnen', sym: 'mikrofon', geteilt: true, menu: menuAufzeichnen, taste: 'A' }),
          T({ b: 'aufnahme.video', gr: 'g', kurz: 'Video aufnehmen', sym: 'video', taste: 'V' })
        ], { name: 'Aufzeichnen', sym: 'mikrofon', prio: 5 }),
        G('schau-handzettel', [
          T({ f: 'P24', gr: 'g', kurz: 'Handzettel', sym: 'pdf', taste: 'H' })
        ], { name: 'Handzettel', sym: 'pdf', prio: 7 })
      ]
    },

    /* 7. Überprüfen (Vorbild Powerpoint.20 + E13/E17) */
    DOK[5],

    /* 8. Ansicht (Vorbild Powerpoint.25; Folienmaster-Ansicht selbst gehört Kern K-09c) */
    {
      id: 'ansicht', name: 'Ansicht', taste: 'W', gruppen: [
        G('ansichten-pr', [
          T({ f: 'P6', gr: 'g', kurz: 'Folien sortieren', name: 'Foliensortierung', sym: 'sortieren', taste: 'SO' }),
          T({ f: 'P19', gr: 'g', kurz: 'Notizen', sym: 'notizbuch', taste: 'NO' }),
          T({ b: 'pdfwerkstatt.zeigen', gr: 'g', kurz: 'PDF-Werkstatt', sym: 'pdf', taste: 'PW' })
        ], { name: 'Präsentationsansichten', sym: 'sortieren', prio: 3 }),
        G('master-pr', [
          T({ f: 'P2', gr: 'g', kurz: 'Folienmaster', sym: 'master', taste: 'FM' }),
          T({ f: 'P24', gr: 'g', kurz: 'Handzettel', sym: 'pdf', taste: 'HZ' })
        ], { name: 'Masteransichten', sym: 'master', prio: 4 }),
        G('anzeigen-pr', [
          {
            stapel: [
              { haken: 'lineal.zeigen', kurz: 'Lineal', taste: 'R' },
              { haken: 'navigation.zeigen', f: 'W24', kurz: 'Gliederung', taste: 'K' },
              { haken: 'objekt.einrasten', kurz: 'Intelligente Führungslinien', taste: 'G', gedrueckt: function () { return !!(LW.objekte && LW.objekte.einrasten && LW.objekte.einrasten()); } }
            ]
          },
          T({ b: 'auswahlbereich.zeigen', gr: 'g', kurz: 'Auswahl', name: 'Auswahlbereich', sym: 'master', tipp: 'Auswahlbereich rechts öffnen', taste: 'AB' })
        ], { name: 'Anzeigen', sym: 'lineal', prio: 2, fest: true }),
        G('zoom-pr', [
          T({ b: 'zoom.100', gr: 'g', kurz: 'Zoom 100 %', sym: 'suche', taste: 'J' }),
          T({ b: 'zoom.einpassen', gr: 'g', kurz: 'An Fenster anpassen', sym: 'einpassen', taste: 'I' })
        ], { name: 'Zoom', sym: 'zoom-plus', prio: 5 }),
        /* E13: Kein eigener Reiter «Zeichnen» / «Aufzeichnen» */
        G('werkzeuge-ansicht-pr', [
          T({ f: 'P22', gr: 'g', kurz: 'Zeichnen', sym: 'stift', taste: 'Z' }),
          T({ f: 'P23', gr: 'g', kurz: 'Aufzeichnen', sym: 'mikrofon', taste: 'AZ' })
        ], { name: 'Zeichnen und Aufzeichnen', sym: 'stift', prio: 7 })
      ]
    }
  ];

  LW.BAND_O.praesentation = PRAESENTATION;
})();

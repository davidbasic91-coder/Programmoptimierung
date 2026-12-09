/* == 14i-band-befehle.js: Fehlende Zeichen-, Absatz- und Bandbefehle (NO-04, E12, O-02). ==
   Ergänzt ohne Eingriff in 12-text.js / 06-modell.js / 10-editor.js:
   - text.aus-block (Blocksatz; 06-modell.js & 10-editor.js unterstützen data-aus="block" bereits)
   - text.durchgestrichen (<s>), text.tief (<sub>), text.hoch (<sup>) (00-kern.js LW.saeubern erlaubt S, SUB, SUP bereits)
   - text.grossklein (Satzanfang gross / kleinbuchstaben / GROSSBUCHSTABEN / Jedes Wort Gross)
   - text.groesse-plus / text.groesse-minus (Schriftgrösse schrittweise grösser/kleiner, Word-Staffel)
   - vorlage.abstand (Abstand davor/danach in pt an der Formatvorlage)
   - zoom.100 / zoom.einpassen (Ansicht / Zoom)
   Hinweis: Absatzschattierung, Absatzrahmen und Absatz-Sortieren direkt am einzelnen Absatz warten auf Kern (K-05). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui;

  function imText() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.gesperrt && LW.gesperrt()) return LW.gesperrt();
    return E.auswahl().rahmenId ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  function mitMarkierung() {
    var g = imText(); if (g !== true) return g;
    return E.auswahl().text ? true : 'Markiere zuerst Text.';
  }
  function zielAktiv() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.gesperrt && LW.gesperrt()) return LW.gesperrt();
    var dz = LW.direkt && LW.direkt.ziel('groesse');
    var zv = LW.zielVorlage && LW.zielVorlage();
    return (dz || zv) ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  function vorlageAktiv() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.gesperrt && LW.gesperrt()) return LW.gesperrt();
    return (LW.zielVorlage && LW.zielVorlage()) ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }

  /* ---------- NO-04: Blocksatz (text.aus-block) ---------- */
  LW.befehl('text.aus-block', {
    titel: 'Blocksatz', aktiv: imText,
    gedrueckt: function () {
      var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]);
      return !!f && LW.blockAusrichtung && LW.blockAusrichtung(f.block) === 'block';
    },
    ausfuehren: function () {
      return LW.aendereBloecke('Blocksatz', function (b) { b.ausrichtung = 'block'; });
    }
  });

  /* ---------- NO-04: Durchgestrichen, Tiefgestellt, Hochgestellt ---------- */
  function tagAktiv(tag) {
    var a = E.auswahl(); if (!a.rahmenId || !a.range) return false;
    var k = a.range.startContainer;
    if (k && k.nodeType === 3) k = k.parentNode;
    return !!(k && k.closest && k.closest(tag.toLowerCase()));
  }
  function schalteTag(id, titel, tag, gegentag, kommando) {
    LW.befehl(id, {
      titel: titel, aktiv: imText,
      gedrueckt: function () {
        try {
          if (E.auswahl().rahmenId) {
            if (kommando && document.queryCommandState(kommando)) return true;
            return tagAktiv(tag);
          }
        } catch (e) { /* egal */ }
        return false;
      },
      ausfuehren: function () {
        var a = E.auswahl();
        if (!a.text) {
          if (kommando) {
            try { document.execCommand(kommando); LW.melde('auswahl'); return true; } catch (e) { /* weiter */ }
          }
          ui.toast('Markiere zuerst den Text, den du formatieren willst.', 'hinweis');
          return false;
        }
        return E.domBefehl(titel, function (ausw) {
          var aktiv = tagAktiv(tag);
          var entferne = [tag];
          if (gegentag) entferne.push(gegentag);
          if (tag === 'S') entferne.push('STRIKE', 'DEL');
          LW.textFormatiere(ausw.range, {
            entferne: entferne,
            huellen: aktiv ? [] : [[tag.toLowerCase()]]
          });
        });
      }
    });
  }
  schalteTag('text.durchgestrichen', 'Durchgestrichen', 'S', null, 'strikeThrough');
  schalteTag('text.tief', 'Tiefgestellt', 'SUB', 'SUP', 'subscript');
  schalteTag('text.hoch', 'Hochgestellt', 'SUP', 'SUB', 'superscript');

  /* ---------- NO-04: Gross-/Kleinschreibung (text.grossklein) ---------- */
  function wandleText(text, art) {
    if (art === 'klein') return text.toLocaleLowerCase('de-CH');
    if (art === 'gross') return text.toLocaleUpperCase('de-CH');
    if (art === 'wort') {
      return text.toLocaleLowerCase('de-CH').replace(/(^|[\s([{"«„\-–—\/])([\p{L}])/gu, function (m, vor, b) {
        return vor + b.toLocaleUpperCase('de-CH');
      });
    }
    if (art === 'wechsel') {
      return Array.from(text).map(function (c) {
        var u = c.toLocaleUpperCase('de-CH'), l = c.toLocaleLowerCase('de-CH');
        return c === u ? l : u;
      }).join('');
    }
    /* Standard: Satzanfang gross */
    var klein = text.toLocaleLowerCase('de-CH');
    return klein.replace(/(^|[.!?…]\s+)([\p{L}])/gu, function (m, vor, b) {
      return vor + b.toLocaleUpperCase('de-CH');
    });
  }
  LW.befehl('text.grossklein', {
    titel: 'Gross-/Kleinschreibung ändern', aktiv: mitMarkierung,
    ausfuehren: function (art) {
      var modus = art || 'satz';
      var namen = { satz: 'Satzanfang gross', klein: 'kleinbuchstaben', gross: 'GROSSBUCHSTABEN', wort: 'Jedes Wort Gross', wechsel: 'Gross-/Kleinschreibung umkehren' };
      return E.domBefehl(namen[modus] || 'Gross-/Kleinschreibung', function (a) {
        var knoten = LW.textKnoten(a.range);
        if (!knoten.length) return;
        knoten.forEach(function (k) { k.nodeValue = wandleText(k.nodeValue, modus); });
        var r = document.createRange();
        r.setStart(knoten[0], 0);
        r.setEnd(knoten[knoten.length - 1], knoten[knoten.length - 1].nodeValue.length);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      });
    }
  });

  /* ---------- E12: Schriftgrösse schrittweise vergrössern / verkleinern (Word-Staffel) ---------- */
  var STAFFEL = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
  LW.SCHRIFTGROESSEN = STAFFEL.slice();
  function aktuelleGroesse() {
    if (LW.direkt) {
      var dw = LW.direkt.wert('groesse');
      if (dw != null) return +dw;
    }
    var d = LW.zustand.doc, id = LW.zielVorlage && LW.zielVorlage();
    var v = d && ((id && d.vorlagen[id]) || d.vorlagen.standard);
    return v && +v.groesse ? +v.groesse : 11;
  }
  function naechsteGroesse(jetzt, richtung) {
    var i;
    if (richtung > 0) {
      for (i = 0; i < STAFFEL.length; i++) if (STAFFEL[i] > jetzt + 0.01) return STAFFEL[i];
      return Math.min(96, Math.round(jetzt) + 2);
    }
    for (i = STAFFEL.length - 1; i >= 0; i--) if (STAFFEL[i] < jetzt - 0.01) return STAFFEL[i];
    return Math.max(6, Math.round(jetzt) - 1);
  }
  function aendereGroesse(richtung) {
    var neu = naechsteGroesse(aktuelleGroesse(), richtung);
    var bef = LW.direkt ? LW.direkt.befehl('groesse') : 'vorlage.groesse';
    return LW.fuehreAus(bef, { wert: neu, zusammen: false });
  }
  LW.befehl('text.groesse-plus', {
    titel: 'Schriftgrad vergrössern', aktiv: zielAktiv,
    ausfuehren: function () { return aendereGroesse(1); }
  });
  LW.befehl('text.groesse-minus', {
    titel: 'Schriftgrad verkleinern', aktiv: zielAktiv,
    ausfuehren: function () { return aendereGroesse(-1); }
  });

  /* ---------- Layout-Zahlenfelder: Abstand davor/danach an der Formatvorlage ---------- */
  var letzteAbst = null;
  LW.befehl('vorlage.abstand', {
    titel: 'Absatzabstand der Formatvorlage', versteckt: true, aktiv: vorlageAktiv,
    ausfuehren: function (arg) {
      if (!arg || (arg.feld !== 'davor' && arg.feld !== 'danach')) return false;
      var d = LW.zustand.doc, id = LW.zielVorlage && LW.zielVorlage();
      if (!d || !id || !d.vorlagen[id]) return false;
      var w = parseFloat(String(arg.wert).replace(',', '.'));
      if (isNaN(w)) return false;
      w = Math.max(0, Math.min(72, Math.round(w * 2) / 2));
      var v = d.vorlagen[id];
      if (+v[arg.feld] === w) return true;
      var titel = (arg.feld === 'davor' ? 'Abstand davor' : 'Abstand danach') + ' der Formatvorlage «' + v.name + '»';
      var st = LW.verlaufStand(), jetzt = Date.now();
      var anh = !!(letzteAbst && letzteAbst.key === arg.feld + '|' + id + '|' + d.id &&
        (arg.zusammen || jetzt - letzteAbst.zeit < 1500) &&
        st.rueck === letzteAbst.rueck && st.vor === 0 && st.letzter === titel);
      var ok = LW.aendern(titel, function (doc) { doc.vorlagen[id][arg.feld] = w; }, { seiten: [], anhaengen: anh });
      if (ok) letzteAbst = { key: arg.feld + '|' + id + '|' + d.id, zeit: jetzt, rueck: LW.verlaufStand().rueck };
      return ok;
    }
  });

  /* ---------- Ansicht / Zoom ---------- */
  LW.befehl('zoom.100', {
    titel: 'Zoom auf 100 %', auchGeschuetzt: true,
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () { if (E && E.zoomGleiten) E.zoomGleiten(1); return true; }
  });
  LW.befehl('zoom.einpassen', {
    titel: 'Seite einpassen', auchGeschuetzt: true,
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () { if (E && E.zoomEinpassen) E.zoomEinpassen(); return true; }
  });
})();

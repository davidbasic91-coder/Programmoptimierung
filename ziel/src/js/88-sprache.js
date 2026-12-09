/* == 88-sprache.js: Sprachmodul. Silbentrennung (Muster de-ch-1901), Lesbarkeit (Zählwerte, zwei belegte Formeln), Autokorrektur. ==
   Läuft ohne Netz und ohne Claude: Muster und Liste sind eingebettet (78, 79). Rechtschreibprüfung ist hier noch NICHT enthalten (offen, siehe BERICHT.md). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, SP = LW.sprache = LW.sprache || {};
  var WEICH = '­';

  /* ---------- Silbentrennung ---------- */
  var trenner = null;
  function holeTrenner() {
    if (!trenner) {
      var erzeuge = SP.lib.lade('hyphen/hyphen.js'), muster = SP.lib.lade('hyphen/patterns/de-ch-1901.js');
      trenner = erzeuge(muster, { html: false, minWordLength: 2, hyphenChar: WEICH });
    }
    return trenner;
  }
  /* trenne('Mutter') -> ['Mut','ter']. Nur für ein einzelnes Wort; Nicht-Buchstaben bleiben stehen. */
  SP.trenne = function (wort) {
    var w = String(wort || '');
    if (!w) return [];
    return holeTrenner()(w).split(WEICH);
  };

  /* ---------- Lesbarkeit ---------- */
  var WORT = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
  function zaehleText(text) {
    var saetze = 0;
    String(text).split(/\n+/).forEach(function (absatz) {
      absatz.split(/[.!?…]+(?:\s+|$)/u).forEach(function (s) { if (/[\p{L}\p{N}]/u.test(s)) saetze += 1; });
    });
    var woerter = String(text).match(WORT) || [];
    var silbenSumme = 0, ms = 0, iw = 0, es = 0, buchWoerter = 0;
    woerter.forEach(function (w) {
      var rein = w.replace(/[^\p{L}]/gu, '');
      var n = rein ? SP.trenne(w.replace(/[^\p{L}]/gu, '')).length : 1;
      silbenSumme += n;
      if (n >= 3) ms += 1;
      if (n === 1) es += 1;
      if (rein.length > 6) iw += 1;
      buchWoerter += 1;
    });
    var W = woerter.length, r = { saetze: saetze, woerter: W, silben: silbenSumme };
    if (W && saetze) {
      r.satzlaenge = W / saetze;                 // Wörter je Satz
      r.silbenProWort = silbenSumme / W;
      r.anteilMS = 100 * ms / W;                 // Wörter mit 3 oder mehr Silben, in %
      r.anteilIW = 100 * iw / W;                 // Wörter mit mehr als 6 Buchstaben, in %
      r.anteilES = 100 * es / W;                 // einsilbige Wörter, in %
      // Flesch nach Amstad: 180 - ASL - 58,5 * ASW. Quelle der Konstanten: codeclimate.com/github/heiglandreas/TextStatistics/src/Calculator/FleschReadingEaseCalculatorGerman.php/source
      r.flesch = 180 - r.satzlaenge - 58.5 * r.silbenProWort;
      // Wiener Sachtextformel 1. Quelle: oscarstories.com/calculator/wiener-sachtextformel
      r.wstf1 = 0.1935 * r.anteilMS + 0.1672 * r.satzlaenge + 0.1297 * r.anteilIW - 0.0327 * r.anteilES - 0.875;
    }
    return r;
  }
  SP.lesbarkeit = zaehleText;

  function dokumentText(doc) {
    var teile = [];
    doc.seiten.forEach(function (s) {
      s.rahmen.forEach(function (r) {
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b) {
          if (b.typ === 'absatz') teile.push(LW.textAus(b.html));
          else if (b.typ === 'tabelle') (b.zeilen || []).forEach(function (z) { z.forEach(function (c) { if (c && !c.weg) teile.push(LW.textAus(c.html)); }); });
          else if (b.typ === 'lp' && LW.lpExport) LW.lpExport.htmlStellen(b).forEach(function (st) { teile.push(LW.textAus(st.html)); });
        });
      });
    });
    return teile.join('\n');
  }
  function zahl(x, st) { return (Math.round(x * Math.pow(10, st)) / Math.pow(10, st)).toLocaleString('de-CH', { minimumFractionDigits: st, maximumFractionDigits: st }); }

  LW.befehl('sprache.lesbarkeit', {
    titel: 'Lesbarkeit anzeigen', funktion: 'W8',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      E.syncAusDom();
      var mark = (E.auswahl().text || '').trim();
      var text = mark || dokumentText(LW.zustand.doc), r = zaehleText(text);
      if (!r.woerter) { ui.toast('Kein Text zum Auswerten.', 'hinweis'); return false; }
      var zeilen = [
        ['Sätze', String(r.saetze)], ['Wörter', String(r.woerter)],
        ['Mittlere Satzlänge', zahl(r.satzlaenge, 1) + ' Wörter'],
        ['Mittlere Silbenzahl je Wort', zahl(r.silbenProWort, 2)]
      ];
      if (r.flesch !== undefined) {
        zeilen.push(['Flesch (deutsch, nach Amstad)', zahl(r.flesch, 0) + ' (höher = leichter)']);
        zeilen.push(['Wiener Sachtextformel 1', zahl(r.wstf1, 1) + ' (4 = leicht, 15 = schwer)']);
      }
      var tab = el('table', { class: 'lw-tabelle-ui' }, [el('tbody', {}, zeilen.map(function (z) {
        return el('tr', {}, [el('th', { scope: 'row', text: z[0] }), el('td', { class: 'lw-spalte-zahl', text: z[1] })]);
      }))]);
      ui.dialog({ titel: 'Lesbarkeit' + (mark ? ' (Markierung)' : ' (ganzes Dokument)'), breite: 560,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [tab,
          el('p', { class: 'lw-text-leise', text: 'Silben sind aus den Trennstellen der Schweizer Trennmuster berechnet (Trennstellen plus eins). Das ist eine Näherung: Kurze Wörter wie «Oma» zählen als eine Silbe. Abkürzungen mit Punkt («z. B.») zählen als Satzende.' }),
          el('p', { class: 'lw-text-leise', text: 'Die beiden Formeln sind Richtwerte für Sachtexte, keine Noten.' })]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
  LW.funktionEcht('W8', 'sprache.lesbarkeit');

  /* ---------- Trennstellen eines Wortes anzeigen ---------- */
  function wortBeiMarke(a) {
    var t = (a.text || '').trim();
    if (t) return t;
    var r = a.range;
    if (r && r.collapsed && r.startContainer.nodeType === 3) {
      var v = r.startContainer.nodeValue, i = r.startOffset, s = i, e = i;
      while (s > 0 && /[\p{L}]/u.test(v[s - 1])) s--;
      while (e < v.length && /[\p{L}]/u.test(v[e])) e++;
      return v.slice(s, e);
    }
    return '';
  }
  function zeigeTrennung(wort) {
    var w = wort.trim();
    if (!/^[\p{L}][\p{L}\-]*$/u.test(w)) { ui.toast('Markiere ein einzelnes Wort.', 'hinweis'); return false; }
    var teile = SP.trenne(w);
    ui.dialog({ titel: 'Trennstellen', breite: 480,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { text: teile.join(' · ') + (teile.length === 1 ? '  (keine Trennstelle)' : '') , 'data-sprache': 'trennung', style: 'font-size:1.4em' }),
        el('p', { class: 'lw-text-leise', text: 'Trennmuster: Deutsch (Schweiz), alte Rechtschreibung «de-ch-1901». Zusammengesetzte Wörter trennt das Muster nach Silben und Wortfugen, nicht immer ganz genau; im Zweifel gilt der Duden.' })]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }
  LW.befehl('sprache.trennen', {
    titel: 'Trennstellen des Wortes zeigen',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var w = wortBeiMarke(E.auswahl());
      if (w) return zeigeTrennung(w);
      ui.eingabe('Trennstellen', 'Wort', '').then(function (x) { if (x) zeigeTrennung(x); });
      return true;
    }
  });

  /* ---------- Automatische Silbentrennung je Dokument (doc.silbentrennung === true; fehlt = aus) ----------
     Nichts kommt ins Modell oder in den Blocktext: Der Browser trennt selbst (CSS hyphens:auto, Sprache de-CH der Seite).
     body[data-silbentrennung="an"] schaltet es für jede gezeichnete Seite ein: Editor, Vorführung, Druck, Vorschau (79-wellen.css). */
  function zeigeSilbentrennung() {
    var d = LW.zustand.doc, an = !!(d && d.silbentrennung === true);
    if (an) document.body.setAttribute('data-silbentrennung', 'an'); else document.body.removeAttribute('data-silbentrennung');
  }
  SP.silbentrennungAn = function () { var d = LW.zustand.doc; return !!(d && d.silbentrennung === true); };
  LW.befehl('sprache.silbentrennung', {
    titel: 'Automatische Silbentrennung', funktion: 'W5',
    aktiv: function () { return LW.gesperrt() || true; },
    gedrueckt: SP.silbentrennungAn,
    ausfuehren: function () {
      var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
      E.syncAusDom();
      var an = !SP.silbentrennungAn();
      var ok = LW.aendern(an ? 'Silbentrennung einschalten' : 'Silbentrennung ausschalten', function (doc) {
        if (an) doc.silbentrennung = true; else delete doc.silbentrennung;
      }, { seiten: [] });
      if (ok) ui.toast(an ? 'Silbentrennung ist ein: Lange Wörter werden am Zeilenende getrennt.' : 'Silbentrennung ist aus.', 'ok');
      return ok;
    }
  });
  ['doc-geladen', 'doc-geaendert', 'ansicht'].forEach(function (n) { LW.an(n, zeigeSilbentrennung); });
  LW.funktionEcht('W5', 'sprache.silbentrennung');

  /* ---------- Autokorrektur ---------- */
  var KEY = 'lw-autokorrektur-aus';
  SP.autokorrekturAn = true;
  try { SP.autokorrekturAn = localStorage.getItem(KEY) !== '1'; } catch (e) { /* egal */ }
  var LISTE = SP.autokorrektur || [];
  function gross1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /* Gibt den korrigierten Wortteil zurück (oder dasselbe). tokenStartImAbsatz > 0, wenn davor Text steht. */
  SP.korrigiere = function (token, davorText) {
    // Geschont: Adressen (://, @, www.), was wie eine Domain oder ein Dateiname aussieht (Punkt mitten im Wort), Schalter wie --help
    if (/:\/\/|@/.test(token) || /^[("«„“”]*www\./i.test(token) || /[\p{L}\p{N}]\.[\p{L}\p{N}]/u.test(token) || /--\p{L}/u.test(token)) return token;
    var t = token;
    // Anführungszeichen "Wort" -> «Wort»
    var q = /^["„“”]([^"„“”]+)["“”]([.,;:!?)]*)$/.exec(t);
    if (q) t = '«' + q[1] + '»' + q[2];
    else {
      // Über mehrere Wörter: "Guten Tag". Öffnend am Wortanfang; schliessend am Wortende, wenn davor im Absatz ein « noch offen ist.
      var o = /^([(\[]*)["„“”](?=[\p{L}\p{N}])/u.exec(t);
      if (o) t = o[1] + '«' + t.slice(o[0].length);
      var c = /(?<=[\p{L}.!?…])["“”]([.,;:!?)\]]*)$/u.exec(t);
      if (c) {
        var bisher = String(davorText || '') + t.slice(0, c.index);
        if (bisher.lastIndexOf('«') > bisher.lastIndexOf('»')) t = t.slice(0, c.index) + '»' + c[1];
      }
    }
    // Ganze Wörter und Zeichen
    var m = /^([(«"]*)(.*?)([.,;:!?)»"]*)$/u.exec(t), lead = m[1], body = m[2], trail = m[3];
    if (body === '' && trail) { body = trail; trail = ''; }
    for (var i = 0; i < LISTE.length; i++) {
      var e = LISTE[i];
      if (!e.ganzes_wort) continue;
      if (e.nicht_am_anfang && !(davorText || '').trim().length) continue;
      if (body === e.von) { t = lead + e.nach + trail; break; }
      if (/^[a-zäöü]/.test(e.von) || /^[A-ZÄÖÜ]/.test(e.von)) {
        if (/^[a-zäöü]/.test(e.von) && body === gross1(e.von)) { t = lead + gross1(e.nach) + trail; break; }
      }
    }
    // Teile innerhalb des Wortes
    LISTE.forEach(function (e) { if (!e.ganzes_wort && t.indexOf(e.von) >= 0) t = t.split(e.von).join(e.nach); });
    return t;
  }
  E.taste(function (ev, a) {
    if (ev.key !== ' ' || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return false;
    if (!SP.autokorrekturAn || LW.zustand.modus !== 'bearbeiten' || (LW.zustand.doc && LW.zustand.doc.nurLesen)) return false;
    var r = a.range;
    if (!r || !r.collapsed || (a.text || '').length || r.startContainer.nodeType !== 3) return false;
    var knoten = r.startContainer, off = r.startOffset;
    var block = knoten.parentNode.closest('p.lw-b, td, th');
    if (!block) return false;
    var vor = knoten.nodeValue.slice(0, off), mt = /\S+$/.exec(vor);
    if (!mt) return false;
    var token = mt[0], tStart = off - token.length;
    var bis = document.createRange(); bis.selectNodeContents(block); bis.setEnd(knoten, tStart);
    var neu = SP.korrigiere(token, bis.toString());
    if (neu === token) return false;
    ev.preventDefault();
    E.domBefehl('Autokorrektur', function () {
      var s = window.getSelection(), rr = s.rangeCount ? s.getRangeAt(0) : null;
      if (!rr || rr.startContainer !== knoten || rr.startOffset !== off) return;
      var v = knoten.nodeValue;
      var rest = v.slice(off), blank = rest.length ? ' ' : '\u00A0';   // am Ende ein geschütztes Leerzeichen, sonst löscht der Browser das unsichtbare Leerzeichen beim nächsten Buchstaben
      knoten.nodeValue = v.slice(0, tStart) + neu + blank + rest;
      var k = document.createRange(); k.setStart(knoten, tStart + neu.length + 1); k.collapse(true);
      s.removeAllRanges(); s.addRange(k);
    });
    return true;
  });

  LW.befehl('sprache.autokorrektur', {
    titel: 'Autokorrektur', funktion: 'W4',
    aktiv: function () { return true; },
    ausfuehren: function () {
      var c = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-sprache': 'autokorrektur-schalter' });
      c.checked = SP.autokorrekturAn;
      c.addEventListener('change', function () {
        SP.autokorrekturAn = c.checked;
        try { localStorage.setItem(KEY, c.checked ? '0' : '1'); } catch (e) { /* egal */ }
      });
      var liste = el('tbody', {}, LISTE.map(function (e) {
        return el('tr', {}, [el('td', { text: e.von }), el('td', { text: e.nach }), el('td', { class: 'lw-text-leise', text: e.grund })]);
      }));
      ui.dialog({ titel: 'Autokorrektur', breite: 640,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('label', { class: 'lw-schalter-zeile' }, [c, 'Beim Leerzeichen automatisch korrigieren']),
          el('p', { class: 'lw-text-leise', text: 'Wirkt nur im Absatz oder in einer Tabellenzelle, nie bei markiertem Text. Mit Rückgängig holst du das alte Wort zurück. «Gerade» Anführungszeichen "so" werden zu «so». Ein «ß» wird zu «ss».' }),
          el('table', { class: 'lw-tabelle-ui' }, [el('thead', {}, el('tr', {}, [el('th', { text: 'Von' }), el('th', { text: 'Nach' }), el('th', { text: 'Grund' })])), liste])]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
  LW.funktionEcht('W4', 'sprache.autokorrektur');
})();

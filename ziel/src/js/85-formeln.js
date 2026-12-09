/* == 85-formeln.js: Formeln (W34, P16). Besitzer: Paket «Diagramme und Formeln» ==
   Bibliothek: MathJax 4.1.3 (Apache-2.0), liegt bei der Seite (lib/mathjax-tex-svg.js, lib/mathjax-zusatz.js) und wird erst bei der ersten Formel geladen.
   Eingabe in LaTeX-Schreibweise, mit Knöpfen für die häufigsten Bausteine. Im Dokument: Bildblock mit Feld `formel` = { v:1, latex, pt, altAuto }.
   Nichts kommt aus dem Netz: Was MathJax nachladen will, läuft über den Haken `loader.require` unten; nicht Eingebautes wird abgelehnt und gemeldet.
   Nicht drin (bewusst): Formel mitten in der Zeile, echte (in Word bearbeitbare) Formel im Export, Formel-Nummern. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, G = LW.grafik;
  var GROESSEN = [9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48];
  var RAND = 0.12;   // weisser Rand um die Formel, in Geviert (em)
  /* Was in lib/mathjax-zusatz.js steckt (Namen wie in MathJax) */
  var ZUSATZ_SCHRIFT = ['latin', 'latin-b', 'latin-i', 'double-struck', 'calligraphic', 'script', 'fraktur', 'sans-serif', 'monospace', 'symbols', 'arrows', 'shapes', 'math', 'accents', 'marrows', 'mshapes', 'variants'];
  var ZUSATZ_TEX = ['enclose', 'cancel', 'color', 'boldsymbol', 'gensymb', 'units', 'textcomp', 'bbox', 'upgreek', 'mhchem'];
  var BAUSTEINE = [
    { t: 'Bruch', s: '\\frac{a}{b}' }, { t: 'Hochzahl', s: 'x^{2}' }, { t: 'Index', s: 'x_{1}' }, { t: 'Wurzel', s: '\\sqrt{x}' }, { t: '3. Wurzel', s: '\\sqrt[3]{x}' },
    { t: '·', s: ' \\cdot ', n: 'Mal-Punkt' }, { t: '×', s: ' \\times ', n: 'Mal-Kreuz' }, { t: '÷', s: ' \\div ', n: 'Geteilt' }, { t: '±', s: ' \\pm ', n: 'Plus-Minus' },
    { t: '≠', s: ' \\neq ', n: 'ungleich' }, { t: '≤', s: ' \\leq ', n: 'kleiner oder gleich' }, { t: '≥', s: ' \\geq ', n: 'grösser oder gleich' }, { t: '≈', s: ' \\approx ', n: 'ungefähr' },
    { t: 'π', s: '\\pi ', n: 'Pi' }, { t: '%', s: '\\,\\%', n: 'Prozent' }, { t: '°', s: '^{\\circ}', n: 'Grad' }, { t: '→', s: ' \\rightarrow ', n: 'Pfeil' },
    { t: 'Klammern', s: '\\left( x \\right)' }, { t: 'Summe', s: '\\sum_{i=1}^{n} x_i' }, { t: 'Durchschnitt', s: '\\overline{x}' }, { t: 'Wort', s: '\\text{Wort}' }, { t: 'Abstand', s: '\\quad ' }
  ];
  var FEHLER = [
    [/^Missing close brace/, 'Es fehlt eine schliessende Klammer }.'],
    [/^Extra close brace/, 'Es gibt eine schliessende Klammer } zu viel.'],
    [/^Missing open brace for (.*)/, 'Nach $1 fehlt eine öffnende Klammer {.'],
    [/^Missing argument for (.*)/, 'Nach $1 fehlt etwas: Der Befehl braucht eine Angabe in Klammern { }.'],
    [/^Undefined control sequence (.*)/, 'Den Befehl $1 gibt es nicht. Prüfe die Schreibweise.'],
    [/^Double exponent/, 'Zwei Hochzahlen direkt hintereinander: Setze Klammern, zum Beispiel x^{2^{3}}.'],
    [/^Double subscripts/, 'Zwei Indizes direkt hintereinander: Setze Klammern.'],
    [/^Extra \\left or missing \\right/, 'Zu \\left fehlt das passende \\right.'],
    [/^Missing \\left or extra \\right/, 'Zu \\right fehlt das passende \\left.'],
    [/^Misplaced &/, 'Das Zeichen & ist hier nicht erlaubt (nur in Tabellen und Matrizen).'],
    [/^Unknown environment '(.*)'/, 'Die Umgebung «$1» gibt es nicht.'],
    [/^Extension "(.*)" failed to load/, 'Der Zusatz «$1» ist nicht eingebaut.'],
    [/^Can't load/, 'Dafür fehlt ein Zusatz, der nicht eingebaut ist.']
  ];
  function uebersetze(t) {
    t = String(t || '');
    for (var i = 0; i < FEHLER.length; i++) if (FEHLER[i][0].test(t)) return t.replace(FEHLER[i][0], FEHLER[i][1]);
    return 'Die Formel hat einen Fehler (Meldung des Formelsatzes: ' + t + ').';
  }

  /* ---------- MathJax laden (einmal) ---------- */
  var bereit = null;
  function nachladen(url) {
    var m = /\/svg\/dynamic\/([\w-]+)\.js$/.exec(url), x = /\/extensions\/([\w-]+)\.js$/.exec(url);
    if ((m && ZUSATZ_SCHRIFT.indexOf(m[1]) >= 0) || (x && ZUSATZ_TEX.indexOf(x[1]) >= 0)) return LW.ladeSkript('lib/mathjax-zusatz.js');
    return Promise.reject(new Error('nicht eingebaut: ' + (m ? 'Schrift ' + m[1] : x ? 'Zusatz ' + x[1] : url)));
  }
  function lade() {
    if (bereit) return bereit;
    if (window.MathJax && window.MathJax.tex2svgPromise) return (bereit = Promise.resolve(window.MathJax));
    window.MathJax = {
      startup: { typeset: false },
      options: { enableMenu: false, enableSpeech: false, enableBraille: false, enableEnrichment: false, enableComplexity: false, enableExplorer: false,
        menuOptions: { settings: { speech: false, braille: false, enrich: false, collapsible: false, assistiveMml: false } } },
      svg: { fontCache: 'none' },
      tex: { packages: { '[-]': ['noundefined'] } },
      loader: { require: nachladen }
    };
    bereit = LW.ladeSkript('lib/mathjax-tex-svg.js').then(function () {
      var MJ = window.MathJax;
      if (!MJ || !MJ.startup || !MJ.startup.promise) throw new Error('Der Formelsatz ist geladen, aber unbrauchbar.');
      return MJ.startup.promise.then(function () {
        if (typeof MJ.tex2svgPromise !== 'function') throw new Error('Der Formelsatz ist geladen, aber unbrauchbar.');
        return MJ;
      });
    });
    bereit.catch(function () { bereit = null; });
    return bereit;
  }

  /* LaTeX -> { svg (Element), bEm, hEm }. Fehler als Error mit deutschem Satz. */
  function setze(latex) {
    latex = String(latex || '').trim();
    if (!latex) return Promise.reject(new Error('Schreibe zuerst eine Formel.'));
    if (latex.length > 2000) return Promise.reject(new Error('Die Formel ist zu lang (über 2000 Zeichen).'));
    return lade().then(function (MJ) {
      if (MJ.texReset) MJ.texReset();
      return MJ.tex2svgPromise(latex, { display: true }).then(function (knoten) {
        var svg = knoten.querySelector('svg'), fehler = knoten.querySelector('[data-mjx-error]');
        if (fehler) throw new Error(uebersetze(fehler.getAttribute('data-mjx-error')));
        if (!svg) throw new Error('Die Formel liess sich nicht setzen.');
        var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(parseFloat);
        if (vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) throw new Error('Die Formel ist leer.');
        return { svg: svg, bEm: vb[2] / 1000, hEm: vb[3] / 1000 };
      }, function (e) {
        var t = String(e && e.message ? e.message : e), d = /dynamic file '([^']+)'/.exec(t);
        throw new Error(d ? 'Ein Zeichen der Formel ist in der eingebauten Formelschrift nicht enthalten (Bereich «' + d[1] + '»). Lateinische und griechische Buchstaben, Ziffern und die üblichen Rechenzeichen gehen.' : uebersetze(t));
      });
    });
  }
  /* Gesetzte Formel -> PNG in Schriftgrösse pt. -> Promise<{ blob, bMm, v }> */
  function png(satz, pt) {
    var pxEm = pt / 72 * 600;                                  // 600 Bildpunkte je Zoll
    var bEm = satz.bEm + 2 * RAND, hEm = satz.hEm + 2 * RAND;
    var f = Math.min(1, 2400 / (Math.max(bEm, hEm) * pxEm));
    pxEm *= f;
    var kopie = satz.svg.cloneNode(true);
    kopie.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    kopie.setAttribute('width', (satz.bEm * pxEm).toFixed(2)); kopie.setAttribute('height', (satz.hEm * pxEm).toFixed(2));
    kopie.removeAttribute('style'); kopie.setAttribute('color', '#000000');
    var xml = new XMLSerializer().serializeToString(kopie).replace(/currentColor/g, '#000000');
    return new Promise(function (ok, nein) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bEm * pxEm)); c.height = Math.max(1, Math.round(hEm * pxEm));
        var g = c.getContext('2d');
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, RAND * pxEm, RAND * pxEm, satz.bEm * pxEm, satz.hEm * pxEm);
        G.blobAusCanvas(c).then(function (blob) { ok({ blob: blob, bMm: bEm * pt * 25.4 / 72, v: hEm / bEm }); }, nein);
      };
      img.onerror = function () { nein(new Error('Die Formel liess sich nicht in ein Bild umrechnen.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    });
  }
  function altText(latex) { return ('Formel: ' + String(latex).replace(/\s+/g, ' ').trim()).slice(0, 249); }
  function ordne(f) {
    f = f && typeof f === 'object' ? f : {};
    var pt = +f.pt; if (!(pt >= 6 && pt <= 96)) pt = 12;
    return { v: 1, latex: String(f.latex == null ? '' : f.latex).slice(0, 2000), pt: pt, altAuto: typeof f.altAuto === 'string' ? f.altAuto : null };
  }
  function grundGroesse(doc) {
    var praes = doc && doc.art === 'praesentation', v = doc && doc.vorlagen ? doc.vorlagen[praes ? 'folientext' : 'standard'] : null;
    var g = Math.round(+(v && v.groesse) || (praes ? 24 : 11));
    return g >= 6 && g <= 96 ? g : (praes ? 24 : 11);
  }

  /* ---------- Dialog ---------- */
  function dialog(blockId, startLatex) {
    if (!G.bearbeitenOk('Eine Formel')) return false;
    var ort = G.merkeOrt(), vorhanden = blockId ? G.finde(blockId) : null;
    if (blockId && (!vorhanden || !vorhanden.block.formel)) { ui.toast('Diese Formel gibt es nicht mehr.', 'hinweis'); return false; }
    var neu = !vorhanden, alt0 = vorhanden ? ordne(vorhanden.block.formel) : null;
    var pt0 = alt0 ? alt0.pt : grundGroesse(LW.zustand.doc);
    var altVonHand = vorhanden && !G.altIstAuto(vorhanden.block, vorhanden.block.formel) ? vorhanden.block.alt : null;
    var fLatex = el('textarea', { class: 'lw-eingabe lw-fm-latex', rows: '4', maxlength: '2000', spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'Formel in LaTeX-Schreibweise', 'data-feld': 'latex' });
    fLatex.value = alt0 ? alt0.latex : (typeof startLatex === 'string' ? startLatex : '');
    var groessen = GROESSEN.indexOf(pt0) >= 0 ? GROESSEN : GROESSEN.concat([pt0]).sort(function (a, b) { return a - b; });
    var fPt = el('select', { class: 'lw-auswahl', 'aria-label': 'Schriftgrösse', 'data-feld': 'pt' }, groessen.map(function (g) { return el('option', { value: String(g), text: g + ' pt' }); }));
    fPt.value = String(pt0);
    var fAlt = el('textarea', { class: 'lw-eingabe', rows: '2', maxlength: '400', 'aria-label': 'Alternativtext', 'data-feld': 'alt' });
    if (altVonHand) fAlt.value = altVonHand;
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var buehne = el('div', { class: 'lw-fm-vorschau lw-hell', role: 'img', 'aria-label': 'Vorschau der Formel' });
    var stand = el('p', { class: 'lw-text-leise lw-fm-stand', 'aria-live': 'polite', text: 'Der Formelsatz wird geladen …' });
    var timer = null, zu = false, lauf = 0;
    function baustein(b) {
      var k = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-fm-baustein', text: b.t, title: (b.n || b.t) + ': ' + b.s.trim(), 'aria-label': (b.n || b.t) + ' einsetzen', 'data-baustein': b.s.trim() });
      k.addEventListener('click', function () {
        var a = fLatex.selectionStart, e = fLatex.selectionEnd, w = fLatex.value;
        if (a == null) { a = e = w.length; }
        fLatex.value = w.slice(0, a) + b.s + w.slice(e);
        fLatex.focus(); fLatex.selectionStart = fLatex.selectionEnd = a + b.s.length;
        plane();
      });
      return k;
    }
    function zeigeVorschau() {
      timer = null; if (zu) return;
      var meiner = ++lauf, text = fLatex.value;
      fAlt.placeholder = text.trim() ? altText(text) : '';
      if (!text.trim()) { buehne.textContent = ''; stand.textContent = 'Schreibe die Formel oben ins Feld oder setze Bausteine ein. Beispiel: a^2 + b^2 = c^2'; return; }
      setze(text).then(function (s) {
        if (zu || meiner !== lauf) return;
        buehne.textContent = ''; buehne.appendChild(s.svg.cloneNode(true)); stand.textContent = '';
      }, function (e) {
        if (zu || meiner !== lauf) return;
        buehne.textContent = ''; stand.textContent = e && e.message ? e.message : String(e);
      });
    }
    function plane() { clearTimeout(timer); timer = setTimeout(zeigeVorschau, 250); fehler.hidden = true; }
    fLatex.addEventListener('input', plane);
    var inhalt = el('div', { class: 'lw-gf lw-fm lw-feldgruppe' }, [
      G.zeile('Formel (LaTeX-Schreibweise)', fLatex),
      el('div', { class: 'lw-fm-bausteine', role: 'group', 'aria-label': 'Bausteine einsetzen' }, BAUSTEINE.map(baustein)),
      el('p', { class: 'lw-text-leise', text: 'Ein Klick setzt den Baustein an der Schreibmarke ein. Ersetze danach die Platzhalter a, b und x durch deine Zahlen. Geschweifte Klammern { } halten zusammen, was zusammengehört.' }),
      el('h3', { text: 'Vorschau' }), buehne, stand,
      G.zeile('Schriftgrösse', fPt, 'lw-gf-zeile--schmal'),
      G.zeile('Alternativtext für Vorleseprogramme (leer lassen: «Formel:» und die Schreibweise oben)', fAlt),
      fehler
    ]);
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; return false; }
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Formel löschen', art: 'ghost', id: 'loeschen', aktion: function () { G.loeschen('Formel löschen', blockId); return true; } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    var laeuft = false;
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      if (laeuft) return false;
      var latex = fLatex.value.trim(), pt = parseFloat(fPt.value) || pt0, hand = fAlt.value.trim() ? fAlt.value : null, verkleinert = false;
      if (!latex) return meldeFehler('Schreibe zuerst eine Formel.');
      laeuft = true;
      return setze(latex).then(null, function (e) { var x = new Error(e && e.message ? e.message : String(e)); x.lw = true; throw x; }).then(function (s) { return png(s, pt); }).then(function (bild) {
        function trage(block, r) {
          var b = G.passeBreite(r, bild.bMm, bild.v);
          verkleinert = b < bild.bMm - 0.5;
          block.b = b; block.v = bild.v;
          var daten = ordne({ latex: latex, pt: pt });
          G.setzeAlt(block, daten, altText(latex), hand);
          block.formel = daten;
        }
        return neu ? G.einfuegen('Formel einfügen', bild.blob, 'formel.png', ort, trage) : G.ersetzen('Formel ändern', blockId, bild.blob, 'formel.png', trage);
      }).then(function (id) {
        laeuft = false;
        var f = G.finde(id);
        if (f) E.zeige(f.seite.id, id);
        ui.toast(verkleinert ? 'Die Formel ist breiter als der Platz und wurde verkleinert.' : neu ? 'Formel eingefügt. Doppelklick darauf: ändern.' : 'Formel geändert.', verkleinert ? 'hinweis' : 'ok');
        return true;
      }, function (e) { laeuft = false; meldeFehler(e && e.lw ? e.message : LW.fehlerText ? LW.fehlerText(e, 'Die Formel liess sich nicht ' + (neu ? 'einfügen' : 'ändern')) : 'Die Formel liess sich nicht ' + (neu ? 'einfügen' : 'ändern') + '. Versuche es noch einmal.'); return false; });
    } });
    var dlg = ui.dialog({ titel: neu ? 'Formel einfügen' : 'Formel bearbeiten', breite: 640, klasse: 'lw-dialog--formel', eingabe: true, inhalt: inhalt, knoepfe: knoepfe, ohneEnter: true,
      beimSchliessen: function () { zu = true; clearTimeout(timer); } });
    lade().then(function () { if (!zu) zeigeVorschau(); }, function (e) { if (!zu) stand.textContent = LW.fehlerText ? LW.fehlerText(e, 'Der Formelsatz liess sich nicht laden') : 'Der Formelsatz liess sich nicht laden. Prüfe die Verbindung und versuche es noch einmal.'; });
    return dlg;
  }

  /* ---------- Befehle ---------- */
  G.art('formel', { name: 'Formel', befehl: 'formel.bearbeiten' });
  LW.befehl('formel.einfuegen', { titel: 'Formel einfügen', funktion: 'W34', aktiv: G.aktiv, ausfuehren: function (arg) {
    var id = typeof arg === 'string' && G.finde(arg) ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (f && f.block.formel) return dialog(id);                     // eine Formel ist gewählt: diese bearbeiten
    return dialog(null, arg && typeof arg === 'object' ? arg.latex : null);
  } });
  LW.befehl('formel.bearbeiten', { titel: 'Formel bearbeiten', versteckt: true, aktiv: G.aktiv, ausfuehren: function (arg) {
    var id = typeof arg === 'string' ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (!f || !f.block.formel) { ui.toast('Wähle zuerst eine Formel: Klicke darauf.', 'hinweis'); return false; }
    return dialog(id);
  } });

  LW.formeln = {
    BAUSTEINE: BAUSTEINE, lade: lade, setze: setze, png: png, altText: altText, ordne: ordne, dialog: dialog, uebersetze: uebersetze,
    alle: function (doc) { return G.alle('formel', doc); }
  };
  LW.funktionEcht('W34', 'formel.einfuegen');
})();

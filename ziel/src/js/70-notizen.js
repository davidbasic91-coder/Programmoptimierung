/* == 70-notizen.js: Notizen unter der Folie oder Seite (P19) und Lösungen der Seite. Besitzer: Paket A, erweitert von Paket N ==
   Notizen sind reiner Text mit Absätzen (\n) in seite.notizen (AUFBAU §17). Das Feld hängt unter #lw-arbeitsflaeche und folgt der gewählten Folie.
   Schreiben geht über LW.aendern, ein Rückgängig-Schritt je Schreibpause (nicht je Taste). Im Modus «Lernende» ist das Feld weg, bei nurLesen nicht beschreibbar.
   Befehl: notizen.zeigen (ein-/ausblenden, Zustand bleibt gemerkt). Gibt LW.notizen.text(seite) für andere Module (Referentenansicht, Handzettel).
   Paket N: Notizen gibt es bei Präsentationen (Folie) und bei A4-Dokumenten (Seite). Gewählt ist die Seite aus LW.zustand.seitenId. Notizen und Lösungen sind
   nur für die Lehrperson: LW.fassung.filtere('lern') entfernt seite.notizen und block.loesung, im Modus «Lernende» gibt es beides nicht (Anzeige und Funktion).
   LW.notizen.loesungen(seite) -> [{ blockId, titel, text, html }] = die Lösungen der Kästen (block.loesung) in Seitenreihenfolge (Rahmen nach y, x, Blöcke der Reihe nach),
   unter dem Notizenfeld als Liste lesbar und Quelle der Referentenansicht («Lösung zeigen»). Studio-Vorbild (nur gelesen, kein Code übernommen):
   web/ui/notizen.js (Streifen unter der Bühne), web/referent/loesung_panel.js (Lösungen der Seite, einzeln am Beamer zeigen). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;
  var N = LW.notizen = {};
  var PAUSE = 700;                      // Schreibpause in ms, nach der ein Rückgängig-Schritt entsteht
  var an = !!(LW.ablage.gemerkt('notizen', {}) || {}).an;
  var wurzel = null, feld = null, titel = null, hinweis = null, lbox = null, timer = null, seitenIdFeld = null, eigeneAenderung = false;

  N.text = function (seite) { return seite && seite.notizen != null ? String(seite.notizen) : ''; };
  N.absaetze = function (seite) { return N.text(seite).split(/\r?\n/).map(function (z) { return z.replace(/\s+$/, ''); }); };
  N.sichtbar = function () { return !!wurzel && !wurzel.hidden; };

  function doc() { return LW.zustand.doc; }
  function aktuelleSeite() { var d = doc(); if (!d) return null; var s = LW.seite(LW.zustand.seitenId); return s || d.seiten[0] || null; }
  function schreibbar() { return !!doc() && !LW.gesperrt(); }
  function moeglich() { var d = doc(); return !!d && (d.art === 'praesentation' || d.art === 'dokument') && LW.zustand.ansicht === 'editor' && LW.zustand.modus === 'bearbeiten'; }
  function wort(d) { return d && d.art === 'dokument' ? 'Seite' : 'Folie'; }
  var PLATZ_FOLIE = 'Notizen für diese Folie. In der Vorführung siehst nur du sie. In der PowerPoint-Datei stehen sie drin, ausser in der Fassung für Lernende.';
  var PLATZ_SEITE = 'Notizen für diese Seite. Nur für dich: Sie stehen nur in der Projektdatei und in der PowerPoint-Datei, nie in einer Fassung für Lernende.';

  /* Lösungen der Kästen einer Seite, in Seitenreihenfolge. Modus «Lernende»: nie. */
  function ohneTags(h) { return String(LW.textAus ? LW.textAus(h || '') : (h || '')).replace(/\s+/g, ' ').trim(); }
  N.loesungen = function (seite, opt) {
    var aus = [], modus = opt && opt.modus ? opt.modus : LW.zustand.modus;
    if (!seite || modus === 'lernende' || !LW.kasten || !LW.kasten.teile) return aus;
    var rahmen = (seite.rahmen || []).map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) {
      var ay = +a.r.y || 0, by = +b.r.y || 0, ax = +a.r.x || 0, bx = +b.r.x || 0;
      return ay - by || ax - bx || a.i - b.i;
    });
    rahmen.forEach(function (e) {
      (Array.isArray(e.r.bloecke) ? e.r.bloecke : []).forEach(function (b) {
        if (!b || b.typ !== 'kasten' || typeof b.loesung !== 'string') return;
        var p; try { p = LW.kasten.teile(b, { fassung: 'lehr' }); } catch (err) { return; }
        if (!p || !p.loesung) return;
        aus.push({ blockId: b.id, titel: p.titel, text: ohneTags(p.loesung), html: p.loesung });
      });
    });
    return aus;
  };

  function baue() {
    if (wurzel) return true;
    var mitte = document.querySelector('.lw-ed-mitte');
    if (!mitte) return false;
    feld = el('textarea', { class: 'lw-eingabe lw-notizen-feld', id: 'lw-notizen-feld', rows: '4', spellcheck: 'true', lang: 'de-CH',
      placeholder: PLATZ_FOLIE });
    titel = el('label', { class: 'lw-notizen-titel', for: 'lw-notizen-feld', text: 'Notizen' });
    hinweis = el('span', { class: 'lw-text-leise lw-notizen-hinweis' });
    lbox = el('div', { class: 'lw-notizen-loesungen', role: 'group', 'aria-label': 'Lösungen auf dieser Seite', hidden: 'hidden' });
    wurzel = el('section', { id: 'lw-notizen', class: 'lw-notizen', 'aria-label': 'Notizen zur gewählten Folie', hidden: 'hidden' },
      [el('div', { class: 'lw-notizen-kopf' }, [titel, hinweis]), feld, lbox]);
    mitte.appendChild(wurzel);
    /* Glas: Die untere Leiste (Seite und Zoom) schwebt in .lw-ed-mitte. Die Höhe der Notizen steht als --lw-notizen-h dort, damit die Leiste über der Dokumentfläche bleibt (95-notizen.css). */
    if (window.ResizeObserver) new ResizeObserver(function () { mitte.style.setProperty('--lw-notizen-h', (wurzel.hidden ? 0 : wurzel.offsetHeight) + 'px'); }).observe(wurzel);
    feld.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(schreibe, PAUSE); });
    return true;
  }

  /* Schreibt das Feld ins Modell: ein Schritt je Schreibpause. */
  var schreibt = false;
  function schreibe() {
    clearTimeout(timer); timer = null;
    if (schreibt || !feld || !seitenIdFeld || !schreibbar()) return;
    var s = LW.seite(seitenIdFeld);
    if (!s) return;
    var neu = feld.value.replace(/\r\n?/g, '\n');
    if (neu === N.text(s)) return;
    eigeneAenderung = true; schreibt = true;
    try { LW.aendern('Notizen schreiben', function (d) { var z = d.seiten.filter(function (x) { return x.id === seitenIdFeld; })[0]; if (z) z.notizen = neu; }, { seiten: [seitenIdFeld] }); }
    finally { eigeneAenderung = false; schreibt = false; }
  }
  N.speichereJetzt = schreibe;
  /* Jedes Lesen des Modells (Rückgängig, Speichern, Export, andere Änderung) ruft syncAusDom. Darum steht dort das noch nicht geschriebene Notizenfeld zuerst im Modell.
     (Ein Schreiben beim Verlassen des Feldes ginge nicht: die Seitenleiste würde zwischen Klick und Loslassen neu gezeichnet, der Klick ginge verloren.) */
  var syncAlt = LW.editor.syncAusDom;
  LW.editor.syncAusDom = function () { if (timer) schreibe(); return syncAlt.apply(this, arguments); };

  /* Feld nach Modell neu füllen (andere Folie, Rückgängig, Neuladen) */
  function fuelle() {
    if (!wurzel) return;
    var d = doc(), s = aktuelleSeite(), zeigen = an && moeglich() && !!s;
    wurzel.hidden = !zeigen;
    if (!zeigen) { if (timer) schreibe(); seitenIdFeld = null; return; }
    var wechsel = seitenIdFeld !== s.id;
    if (wechsel && timer) schreibe();      // erst das Getippte der alten Folie sichern
    seitenIdFeld = s.id;
    var text = N.text(s);
    if (feld.value !== text && (wechsel || (!eigeneAenderung && !timer))) feld.value = text;   // Rückgängig, Wiederholen, andere Folie: das Modell gilt
    var nr = d.seiten.indexOf(s) + 1, w = wort(d);
    titel.textContent = 'Notizen zu ' + w + ' ' + nr;
    wurzel.setAttribute('aria-label', 'Notizen zur gewählten ' + w);
    feld.setAttribute('placeholder', d.art === 'dokument' ? PLATZ_SEITE : PLATZ_FOLIE);
    feld.setAttribute('aria-label', 'Notizen zu ' + w + ' ' + nr + ' von ' + d.seiten.length);
    zeichneLoesungen(s, w);
    feld.readOnly = !schreibbar();
    hinweis.textContent = feld.readOnly ? 'Dieses Dokument wird nur gelesen.' : '';
  }
  N.aktualisiere = fuelle;

  /* Lösungsliste unter dem Feld (nur lesen). Nur neu gezeichnet, wenn sich die Lösungen geändert haben. */
  var listeStand = '';
  function zeichneLoesungen(s, w) {
    var l = N.loesungen(s), stand = s.id + '|' + w + '|' + JSON.stringify(l.map(function (x) { return [x.blockId, x.titel, x.text]; }));
    if (stand === listeStand) return;
    listeStand = stand;
    lbox.textContent = '';
    lbox.hidden = !l.length;
    if (!l.length) return;
    lbox.appendChild(el('h3', { class: 'lw-notizen-lt', text: 'Lösungen auf dieser ' + w }));
    var ol = el('ol', { class: 'lw-notizen-lliste' });
    l.forEach(function (x) {
      ol.appendChild(el('li', {}, [el('strong', { class: 'lw-notizen-lname', text: x.titel + ': ' }), el('span', { class: 'lw-notizen-ltext', text: x.text })]));
    });
    lbox.appendChild(ol);
  }

  function setze(wert) {
    an = !!wert;
    LW.ablage.merke('notizen', { an: an });
    baue(); fuelle();
    if (LW.melde) LW.melde('befehl-neu');
  }

  LW.an('auswahl', function () { fuelle(); });
  LW.an('doc-geaendert', function () { fuelle(); });
  LW.an('doc-geladen', function () { clearTimeout(timer); timer = null; seitenIdFeld = null; baue(); fuelle(); });
  LW.an('modus', function () { fuelle(); });
  LW.an('ansicht', function () { schreibe(); baue(); fuelle(); });
  LW.an('schau-start', function () { schreibe(); });

  LW.befehl('notizen.zeigen', {
    titel: 'Notizen unter der Folie oder Seite', funktion: 'P19',
    aktiv: function () {
      var d = doc();
      if (!d) return 'Öffne zuerst ein Dokument.';
      if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
      if (d.art !== 'praesentation' && d.art !== 'dokument') return 'Notizen gibt es nur für Präsentationen und Dokumente.';
      if (LW.zustand.modus !== 'bearbeiten') return 'Im Modus «Lernende» gibt es keine Notizen.';
      return true;
    },
    gedrueckt: function () { return an && moeglich(); },
    ausfuehren: function () {
      if (!moeglich()) return false;
      setze(!an);
      if (an && feld && !feld.readOnly) feld.focus();
      return true;
    }
  });
  LW.funktionEcht('P19', 'notizen.zeigen');   // belegt durch tests/test_notizen.py
})();

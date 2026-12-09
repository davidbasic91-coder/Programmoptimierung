/* == 67b-musteransicht.js: Musteransicht wie PowerPoint «Folienmaster» (K-09c, Entscheid E6). Besitzer: Kern ==
   Die Ansicht ist reine Daten: Beim Öffnen hängt ein Schritt «Musteransicht öffnen» je Muster eine Seite mit seinen Objekten ans Ende von doc.seiten
   (seite.musterSeite = Muster-Id; die Objekte sind Kopien mit denselben Ids). Der Editor zeichnet dann nur diese Seiten (E.zeichne umhüllt), und
   Auswahl, Ziehen, Text, Rückgängig laufen mit dem gewöhnlichen Handwerkszeug. «Musteransicht schliessen» schreibt die Objekte zurück ins Muster,
   führt die überschriebenen Kopien nach und nimmt die Seiten weg (ein Schritt). Wird mittendrin gespeichert, steht die Ansicht beim Öffnen wieder da
   und nichts geht verloren: Die Muster behalten bis zum Schliessen ihren alten Stand. Die Musterleiste (Muster wählen, anlegen, umbenennen, Basis,
   Hintergrund, auf Seiten anwenden, löschen, schliessen) steht über der Arbeitsfläche. == */
(function () {
  'use strict';
  var LW = window.LW, M = LW.muster, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  if (!M || !E) return;
  var STANDARD = 'standard';
  var NEUTRAL = [['#FFFFFF', 'Weiss'], ['#F2F2F2', 'Hellgrau'], ['#D0D0D0', 'Grau'], ['#4A4A4A', 'Dunkelgrau'], ['#1A1A1A', 'Fast schwarz']];

  function klon(x) { return JSON.parse(JSON.stringify(x)); }
  function doc() { return LW.zustand.doc; }
  function offen(d) { d = d || doc(); return !!(d && d.seiten.some(function (s) { return s.musterSeite; })); }
  function musterSeiten(d) { return d.seiten.filter(function (s) { return s.musterSeite; }); }
  function seiteVon(d, id) { return musterSeiten(d).filter(function (s) { return s.musterSeite === id; })[0] || null; }
  function holeOderLege(d, id) {
    if (id === STANDARD) { if (!d.master || typeof d.master !== 'object') d.master = { hintergrund: null, elemente: [] }; if (!Array.isArray(d.master.elemente)) d.master.elemente = []; return d.master; }
    return d.muster && d.muster[id] ? d.muster[id] : null;
  }
  function neueMusterseite(id, m) { return { id: LW.neueId('ms'), notizen: '', rahmen: klon(m && Array.isArray(m.elemente) ? m.elemente : []), musterSeite: id }; }
  function grund() {
    var d = doc();
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.ansicht && LW.zustand.ansicht !== 'editor') return 'Die Musteransicht gibt es im Editor.';
    return LW.gesperrt() || true;
  }

  /* ---------- Öffnen und Schliessen ---------- */
  var vorherSeite = null;
  function oeffnen() {
    var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var d = doc(); if (offen(d)) return true;
    if (E.syncAusDom) E.syncAusDom();
    vorherSeite = LW.zustand.seitenId;
    var ok = LW.aendern('Musteransicht öffnen', function (dd) { M.ids(dd).forEach(function (k) { dd.seiten.push(neueMusterseite(k, M.hole(dd, k))); }); });
    if (ok) { var s = seiteVon(doc(), STANDARD); if (s) LW.zustand.seitenId = s.id; schau(); }
    return ok;
  }
  function schliessen() {
    var d = doc(); if (!d || !offen(d)) return true;
    if (E.syncAusDom) E.syncAusDom();
    var ok = LW.aendern('Musteransicht schliessen', function (dd) {
      musterSeiten(dd).forEach(function (s) {
        var m = holeOderLege(dd, s.musterSeite); if (!m) return;
        m.elemente = klon(s.rahmen).map(function (r) { if (r.rolle === 'haupt' || r.rolle === 'titel') r.rolle = 'frei'; delete r.vonMuster; delete r.eigen; return r; });
      });
      dd.seiten = dd.seiten.filter(function (s) { return !s.musterSeite; });
      M.nachfuehren(dd);
    });
    if (ok) {
      var nach = doc();
      LW.zustand.seitenId = LW.seite(vorherSeite) ? vorherSeite : (nach.seiten[0] && nach.seiten[0].id);
      if (LW.objekte && LW.objekte.abwaehlen) LW.objekte.abwaehlen();
    }
    return ok;
  }
  function umschalten() { return offen() ? schliessen() : oeffnen(); }

  /* ---------- Zeichnen: nur die Musterseiten ---------- */
  var zeichneAlt = E.zeichne;
  E.zeichne = function () {
    var d = doc(), an = !!d && offen(d), b = document.body;
    if (b) b.classList.toggle('lw-musteransicht', an);
    if (!an) { var r0 = zeichneAlt.apply(this, arguments); leiste(); return r0; }
    var alle = d.seiten, ergebnis;
    d.seiten = alle.filter(function (s) { return s.musterSeite; });
    try { ergebnis = zeichneAlt.apply(this, arguments); } finally { d.seiten = alle; }
    beschrifte(d);
    leiste();
    return ergebnis;
  };
  function beschrifte(d) {
    musterSeiten(d).forEach(function (s) {
      var sEl = E.seiteEl(s.id); if (!sEl) return;
      var k = s.musterSeite, basis = M.basisVon(d, k);
      sEl.setAttribute('data-muster-name', 'Muster «' + M.name(d, k) + '»' + (k !== STANDARD ? ', beruht auf ' + (basis ? '«' + M.name(d, basis) + '»' : 'nichts') : ''));
    });
  }
  function schau() { var b = document.getElementById('lw-seiten'); if (b && b.firstElementChild && b.firstElementChild.scrollIntoView) b.firstElementChild.scrollIntoView({ block: 'start' }); }

  /* ---------- Musterleiste ---------- */
  var bar = null;
  function aktuell(d) {
    var O = LW.objekte, sid = (O && O.seitenId && O.seitenId()) || LW.zustand.seitenId, s = LW.seite(sid);
    return s && s.musterSeite ? s.musterSeite : (musterSeiten(d)[0] || {}).musterSeite || STANDARD;
  }
  function springe(k) {
    var s = seiteVon(doc(), k); if (!s) return;
    LW.zustand.seitenId = s.id;
    var sEl = E.seiteEl(s.id); if (sEl && sEl.scrollIntoView) sEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
    leiste();
  }
  function lege() {
    if (bar) return bar;
    var flaeche = document.getElementById('lw-arbeitsflaeche'); if (!flaeche || !flaeche.parentNode) return null;
    bar = el('div', { id: 'lw-musterleiste', class: 'lw-musterleiste', role: 'toolbar', 'aria-label': 'Musteransicht', hidden: true });
    flaeche.parentNode.insertBefore(bar, flaeche);
    flaeche.addEventListener('mousedown', function () { setTimeout(leiste, 0); });
    flaeche.addEventListener('focusin', function () { setTimeout(leiste, 0); });
    return bar;
  }
  function seitenListe(text, anzahl) {
    var ids = {}, ok = true;
    String(text).split(/[,;]/).forEach(function (t) {
      t = t.trim(); if (!t) return;
      var m = /^(\d+)\s*(?:-|–|bis)\s*(\d+)$/.exec(t), a, b;
      if (m) { a = +m[1]; b = +m[2]; } else if (/^\d+$/.test(t)) { a = b = +t; } else { ok = false; return; }
      if (a > b || a < 1 || b > anzahl) { ok = false; return; }
      for (var i = a; i <= b; i++) ids[i] = 1;
    });
    return ok ? Object.keys(ids).map(Number) : null;
  }
  function seitenDialog(d, k) {
    var echt = d.seiten.filter(function (s) { return !s.musterSeite; }), n = echt.length, wort = d.art === 'praesentation' ? 'Folien' : 'Seiten';
    var feld = el('input', { class: 'lw-eingabe', type: 'text', value: '1–' + n, 'aria-label': wort + ' (zum Beispiel 2–4, 7)' });
    ui.dialog({
      titel: 'Muster «' + M.name(d, k) + '» anwenden', breite: 440,
      inhalt: el('label', { class: 'lw-feld' }, [el('span', { text: wort + ' (zum Beispiel 2–4, 7)' }), feld]),
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Anwenden', art: 'haupt', aktion: function () {
        var nr = seitenListe(feld.value, n);
        if (!nr || !nr.length) { ui.toast('Gib ' + wort + ' so an: 2–4, 7. Es gibt 1 bis ' + n + '.', 'hinweis'); feld.focus(); return false; }
        var ids = nr.map(function (i) { return echt[i - 1].id; });
        LW.aendern('Muster anwenden', function (dd) { M.zuweisen(dd, k, ids); });
      } }]
    });
  }
  function hintergrundWahl(d, k, m) {
    var sel = el('select', { 'aria-label': 'Hintergrund des Musters', 'data-mu': 'hg' }), wert = m.hintergrund == null ? '' : m.hintergrund;
    function opt(v, t) { var o = el('option', { value: v, text: t }); if (String(wert).toUpperCase() === String(v).toUpperCase()) o.selected = true; sel.appendChild(o); }
    opt('', k === STANDARD ? 'Wie im Design' : 'Wie die Basis');
    (LW.FARBROLLEN || []).forEach(function (p) { opt('@' + p[0], p[1]); });
    NEUTRAL.forEach(function (p) { opt(p[0], p[1]); });
    sel.addEventListener('change', function () { LW.aendern('Musterhintergrund', function (dd) { holeOderLege(dd, k).hintergrund = sel.value === '' ? null : sel.value; }); });
    return sel;
  }
  function leiste() {
    var b = lege(); if (!b) return;
    var d = doc();
    if (!d || !offen(d)) { b.hidden = true; b.textContent = ''; return; }
    b.hidden = false; b.textContent = '';
    var k = aktuell(d), m = holeOderLege(d, k) || { hintergrund: null }, std = k === STANDARD;
    var wort = d.art === 'praesentation' ? 'Folien' : 'Seiten';
    b.appendChild(el('strong', { class: 'lw-musterleiste-titel', text: 'Musteransicht' }));
    var reihe = el('div', { class: 'lw-musterleiste-reihe', role: 'group', 'aria-label': 'Muster' });
    musterSeiten(d).forEach(function (s) {
      var id = s.musterSeite, kn = el('button', { type: 'button', class: 'lw-musterleiste-chip', 'aria-pressed': id === k ? 'true' : 'false', 'data-mu': 'chip-' + id, text: M.name(d, id) });
      kn.addEventListener('click', function () { springe(id); });
      reihe.appendChild(kn);
    });
    b.appendChild(reihe);
    var neu = ui.knopf('Neues Muster', 'klein', function () {
      var nid = null;
      LW.aendern('Neues Muster', function (dd) { nid = M.neu(dd, 'Muster ' + (Object.keys(dd.muster || {}).length + 1)); dd.seiten.push(neueMusterseite(nid, dd.muster[nid])); });
      if (nid) setTimeout(function () { springe(nid); }, 0);
    });
    neu.setAttribute('data-mu', 'neu'); b.appendChild(neu);
    if (!std) {
      var umb = ui.knopf('Umbenennen', 'klein', function () {
        ui.eingabe('Muster umbenennen', 'Name', M.name(d, k), 'Umbenennen').then(function (n) { if (n) LW.aendern('Muster umbenennen', function (dd) { M.umbenennen(dd, k, n); }); });
      });
      umb.setAttribute('data-mu', 'umbenennen'); b.appendChild(umb);
      var basis = el('select', { 'aria-label': 'Beruht auf', 'data-mu': 'basis' }), bk = M.basisVon(d, k);
      function bopt(v, t) { var o = el('option', { value: v, text: t }); if ((bk || '') === v) o.selected = true; basis.appendChild(o); }
      bopt('', 'Ohne Basis');
      M.ids(d).forEach(function (x) { if (x !== k && M.kette(d, x).indexOf(k) < 0) bopt(x, M.name(d, x)); });
      basis.addEventListener('change', function () { LW.aendern('Basis des Musters', function (dd) { M.basisSetzen(dd, k, basis.value === '' ? null : basis.value); }); });
      b.appendChild(el('label', { class: 'lw-musterleiste-feld' }, ['Beruht auf: ', basis]));
    }
    b.appendChild(el('label', { class: 'lw-musterleiste-feld' }, ['Hintergrund: ', hintergrundWahl(d, k, m)]));
    var an = ui.knopf('Auf ' + wort + ' anwenden …', 'klein', function () { seitenDialog(d, k); }); an.setAttribute('data-mu', 'anwenden'); b.appendChild(an);
    if (!std) {
      var weg = ui.knopf('Muster löschen', 'klein', function () {
        var nutzer = d.seiten.filter(function (s) { return !s.musterSeite && s.muster === k; }).length;
        ui.frage('Muster «' + M.name(d, k) + '» löschen?', nutzer ? nutzer + ' ' + (nutzer === 1 ? 'Seite nutzt' : 'Seiten nutzen') + ' es und fallen auf die Basis zurück. Überschriebene Objekte bleiben als gewöhnliche Objekte stehen.' : 'Kein Muster ausser diesem wird verändert.', 'Löschen', 'sperre').then(function (ja) {
          if (!ja) return;
          LW.aendern('Muster löschen', function (dd) {
            dd.seiten = dd.seiten.filter(function (s) { return s.musterSeite !== k; });
            M.loeschen(dd, k);
          });
        });
      });
      weg.setAttribute('data-mu', 'loeschen'); b.appendChild(weg);
    }
    if (LW.befehle['master.dialog'] && d.art === 'praesentation') {
      var dl = ui.knopf('Platzhalter und Foliennummern …', 'klein', function () { LW.fuehreAus('master.dialog'); }); dl.setAttribute('data-mu', 'dialog'); b.appendChild(dl);
    }
    var zu = ui.knopf('Musteransicht schliessen', 'haupt', schliessen); zu.setAttribute('data-mu', 'zu'); zu.classList.add('lw-musterleiste-zu'); b.appendChild(zu);
  }
  LW.an('doc-geaendert', function () { leiste(); });
  LW.an('doc-geladen', function () { vorherSeite = null; var d = doc(); if (d && offen(d)) { var s = musterSeiten(d)[0]; if (s) LW.zustand.seitenId = s.id; } leiste(); });
  LW.an('ansicht', function () { leiste(); });

  /* ---------- Befehle ---------- */
  LW.befehl('muster.ansicht', { titel: 'Musteransicht', aktiv: grund, ausfuehren: umschalten });
  LW.befehl('master.zeigen', { titel: 'Folienmaster', funktion: 'P2', aktiv: grund, ausfuehren: umschalten });
  LW.befehl('muster.anwenden', { titel: 'Muster anwenden', aktiv: grund, ausfuehren: function () {
    var d = doc(); if (!d) return false;
    if (!offen(d)) { ui.toast('Öffne zuerst die Musteransicht und wähle das Muster.', 'hinweis'); return false; }
    seitenDialog(d, aktuell(d)); return true;
  } });
  LW.musteransicht = { oeffnen: oeffnen, schliessen: schliessen, umschalten: umschalten, offen: function () { return offen(); } };
  LW.funktionEcht('P2', 'master.zeigen');
})();

/* == 13g-hilfslinien.js: Hilfslinien und Raster (K-10a, K-10c). ==
   Daten: seite.hilfslinien = [ { id, achse: 'x' | 'y', pos } ] (pos in mm von links bzw. von oben; 'x' = senkrechte Linie, 'y' = waagrechte Linie).
   doc.raster = { abstand } in mm; es wird erst geschrieben, wenn jemand den Abstand ändert (Vorgabe 10 mm). Ohne diese Felder ist das Dokument unverändert
   und bleibt v2: ältere Programme ignorieren die Felder, die Linien erscheinen dort nur nicht (LW.braucheV3 bleibt darum unberührt).
   Ein/Aus, Sperren, «Raster anzeigen» und «Am Raster ausrichten» sind Ansicht, nicht Inhalt: sie stehen in der Ablage des Geräts (LW.ablage), nicht im Dokument.
   Anzeige: nur Bildschirm im Modus «Bearbeiten». Die Linien und das Raster sind Beigaben (lw-beigabe) und stehen nur im Editor-DOM; die Exporte lesen das Modell
   beziehungsweise rendern die Seiten frisch (E.rendereSeite), @media print blendet sie aus.
   Einrasten: LW.objekte.rastQuellen (13-objekte.js) ruft H.ziele(seite): Hilfslinien (wenn sichtbar) und Rasterlinien (wenn «Am Raster ausrichten» an ist, unabhängig von «Raster anzeigen»). Alt hebt das Einrasten auf wie bisher.
   Ziehen: aus dem Lineal (79-lineal.js ruft H.zieheNeu), bestehende Linie anfassen und verschieben; zurück ins Lineal oder von der Seite ziehen = löschen.
   Hilfslinien gehören keiner Ebene (K-08a bewusst nicht angebunden).
   Schnittstelle: LW.hilfslinien = { liste, ziele, neu, setze, loesche, alleLoeschen, zeigen, setzeZeigen, gesperrt, setzeGesperrt, rasterAn, setzeRaster, rasterFang, setzeRasterFang, rasterAbstand,
   setzeRasterAbstand, zieheNeu, seiteUnter, zeichne }. Grundlinienraster (K-10d): grundlinieAn, setzeGrundlinie, grundAbstand, setzeGrundAbstand; Befehle grundlinie.zeigen, grundlinie.einstellen. Befehle: hilfslinie.neu, hilfslinien.zeigen, hilfslinien.sperren, hilfslinien.loeschen, raster.zeigen, raster.ausrichten, raster.einstellen. == */
(function () {
  'use strict';
  var LW = window.LW, H = LW.hilfslinien = {};
  var RASTER_VORGABE = 10, RASTER_MIN = 2, RASTER_MAX = 100;
  var zugAktiv = null;

  function ablageLesen(k, v) { return LW.ablage && LW.ablage.gemerkt ? LW.ablage.gemerkt(k, v) : v; }
  function ablageSchreiben(k, v) { if (LW.ablage && LW.ablage.merke) LW.ablage.merke(k, v); }
  function el(tag, attr) { var e = document.createElement(tag); Object.keys(attr || {}).forEach(function (k) { if (k === 'text') e.textContent = attr[k]; else e.setAttribute(k, attr[k]); }); return e; }
  function rund(z, s) { return Math.round(z / s) * s; }
  function mmText(z) { return (Math.round(z * 10) / 10).toFixed(1).replace('.', ','); }
  function seiteMit(doc, id) { var s = null; ((doc && doc.seiten) || []).forEach(function (x) { if (x.id === id) s = x; }); return s; }

  /* ---------- Zustand der Ansicht ---------- */
  H.zeigen = function () { return ablageLesen('hilfslinien-zeigen', true) !== false; };
  H.gesperrt = function () { return ablageLesen('hilfslinien-gesperrt', false) === true; };
  H.rasterAn = function () { return ablageLesen('raster-an', false) === true; };
  H.setzeZeigen = function (b) { ablageSchreiben('hilfslinien-zeigen', !!b); H.zeichne(); LW.melde('hilfslinien'); return !!b; };
  H.setzeGesperrt = function (b) { ablageSchreiben('hilfslinien-gesperrt', !!b); H.zeichne(); LW.melde('hilfslinien'); return !!b; };
  H.setzeRaster = function (b) { ablageSchreiben('raster-an', !!b); H.zeichne(); LW.melde('hilfslinien'); return !!b; };
  /* «Am Raster ausrichten» (wie PowerPoint, getrennt von «Raster anzeigen»): nur dann rasten Objekte an den Rasterlinien ein, sichtbar oder nicht. */
  H.rasterFang = function () { return ablageLesen('raster-ausrichten', false) === true; };
  H.setzeRasterFang = function (b) { ablageSchreiben('raster-ausrichten', !!b); LW.melde('hilfslinien'); return !!b; };
  H.rasterAbstand = function (doc) {
    var a = doc && doc.raster ? +doc.raster.abstand : NaN;
    return a >= RASTER_MIN && a <= RASTER_MAX ? a : RASTER_VORGABE;
  };

  /* K-10d Grundlinienraster: Anzeige ein/aus (Gerät, nicht Dokument); Abstand in pt als doc.grundlinie = { abstand } (nur geschrieben, wenn er von 12 abweicht).
     Gezeichnet als waagrechte Linien, die an der Oberkante des Haupttextrahmens der Seite beginnen (sonst am Seitenrand oben); Zeilen von Vorlagen mit
     anGrundlinie (06-modell.js) beginnen darauf. Näherung: Linie = Oberkante der Zeile, nicht die echte Grundlinie der Schrift. */
  H.grundlinieAn = function () { return ablageLesen('grundlinie-zeigen', false) === true; };
  H.setzeGrundlinie = function (b) { ablageSchreiben('grundlinie-zeigen', !!b); H.zeichne(); LW.melde('hilfslinien'); return !!b; };
  H.grundAbstand = function (doc) { return LW.grundlinieAbstand ? LW.grundlinieAbstand(doc || LW.zustand.doc) : 12; };
  H.setzeGrundAbstand = function (pt) {
    var G = LW.GRUNDLINIE || { vorgabe: 12, min: 4, max: 48 }, a = Math.round(+pt * 10) / 10, doc = LW.zustand.doc;
    if (!doc || !(a >= G.min && a <= G.max)) return false;
    if (a === H.grundAbstand(doc)) return true;
    return LW.aendern('Grundlinienraster ändern', function (d) {
      if (a === G.vorgabe) delete d.grundlinie; else d.grundlinie = { abstand: a };
    }, { seiten: [] });
  };
  function grundStart(s) {
    var y = 0;
    ((s && s.rahmen) || []).forEach(function (r) { if (r.rolle === 'haupt' && typeof r.y === 'number') y = r.y; });
    return y;
  }

  /* ---------- Lesen ---------- */
  H.liste = function (seite) { return seite && Array.isArray(seite.hilfslinien) ? seite.hilfslinien.slice() : []; };
  /* Ziele für das Einrasten (13-objekte.js): Hilfslinien dieser Seite und, wenn «Am Raster ausrichten» an ist, die Rasterlinien. -> { x: [mm], y: [mm] } */
  H.ziele = function (seite, doc) {
    var z = { x: [], y: [] };
    doc = doc || LW.zustand.doc;
    if (!seite || !doc) return z;
    if (H.zeigen()) H.liste(seite).forEach(function (l) { if (l.achse === 'x') z.x.push(+l.pos); else if (l.achse === 'y') z.y.push(+l.pos); });
    if (H.rasterFang() && doc.format) {
      var a = H.rasterAbstand(doc), i;
      for (i = 0; i * a <= doc.format.b + 1e-6; i++) z.x.push(Math.round(i * a * 1000) / 1000);
      for (i = 0; i * a <= doc.format.h + 1e-6; i++) z.y.push(Math.round(i * a * 1000) / 1000);
    }
    return z;
  };

  /* ---------- Schreiben (je Aufruf ein Rückgängig-Schritt) ---------- */
  function grund() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (d.art === 'htmldossier') return 'Hilfslinien gibt es nur in Dokumenten und Präsentationen.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.zustand.ansicht !== 'editor') return 'Hilfslinien gibt es nur im Editor.';
    return (LW.gesperrt && LW.gesperrt()) || true;
  }
  function pruefePos(doc, achse, pos) {
    pos = +pos;
    if (!isFinite(pos)) return null;
    pos = Math.round(pos * 10) / 10;
    var max = achse === 'x' ? doc.format.b : doc.format.h;
    return pos >= 0 && pos <= max ? pos : null;
  }
  function aendere(titel, seitenId, fn) {
    return LW.aendern(titel, function (doc) {
      var s = seiteMit(doc, seitenId); if (!s) return;
      fn(s);
      if (Array.isArray(s.hilfslinien) && !s.hilfslinien.length) delete s.hilfslinien;
    }, { seiten: [seitenId], ohneRendern: true });
  }
  H.neu = function (seitenId, achse, pos) {
    var doc = LW.zustand.doc;
    if (!doc || (achse !== 'x' && achse !== 'y') || !seiteMit(doc, seitenId)) return false;
    var p = pruefePos(doc, achse, pos); if (p === null) return false;
    var id = LW.neueId('hl');
    return aendere('Hilfslinie anlegen', seitenId, function (s) { (s.hilfslinien = s.hilfslinien || []).push({ id: id, achse: achse, pos: p }); }) ? id : false;
  };
  H.setze = function (seitenId, id, pos) {
    var doc = LW.zustand.doc, s = doc && seiteMit(doc, seitenId), l = null;
    if (!s) return false;
    H.liste(s).forEach(function (x) { if (x.id === id) l = x; });
    if (!l) return false;
    var p = pruefePos(doc, l.achse, pos); if (p === null || p === +l.pos) return false;
    return aendere('Hilfslinie verschieben', seitenId, function (t) { (t.hilfslinien || []).forEach(function (x) { if (x.id === id) x.pos = p; }); });
  };
  H.loesche = function (seitenId, id) {
    var doc = LW.zustand.doc, s = doc && seiteMit(doc, seitenId);
    if (!s || !H.liste(s).some(function (x) { return x.id === id; })) return false;
    return aendere('Hilfslinie löschen', seitenId, function (t) { t.hilfslinien = (t.hilfslinien || []).filter(function (x) { return x.id !== id; }); });
  };
  H.alleLoeschen = function (seitenId) {
    var doc = LW.zustand.doc, s = doc && seiteMit(doc, seitenId);
    if (!s || !H.liste(s).length) return false;
    return aendere('Alle Hilfslinien der Seite löschen', seitenId, function (t) { delete t.hilfslinien; });
  };
  H.setzeRasterAbstand = function (mm) {
    var a = Math.round(+mm * 10) / 10;
    if (!(a >= RASTER_MIN && a <= RASTER_MAX)) return false;
    if (a === H.rasterAbstand(LW.zustand.doc) && !LW.zustand.doc.raster) return true;
    return LW.aendern('Rasterabstand ändern', function (doc) {
      if (a === RASTER_VORGABE) delete doc.raster; else doc.raster = { abstand: a };
    }, { seiten: [], kopf: false, ohneRendern: true });
  };

  /* ---------- Anzeige ---------- */
  function ansichtAktiv() { return !!LW.zustand.doc && LW.zustand.doc.art !== 'htmldossier' && LW.zustand.ansicht === 'editor' && LW.zustand.modus === 'bearbeiten'; }
  H.seiteUnter = function (x, y) {
    var b = document.getElementById('lw-seiten'), treffer = null;
    if (!b) return null;
    Array.prototype.forEach.call(b.querySelectorAll(':scope > .lw-seite'), function (s) {
      var r = s.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) treffer = { el: s, id: s.getAttribute('data-seite'), rect: r };
    });
    return treffer;
  };
  function linienEl(l, gesperrt) {
    var e = el('div', { class: 'lw-hl lw-beigabe', 'data-achse': l.achse, 'data-hl': l.id, 'data-pos': String(l.pos), 'aria-hidden': 'true', contenteditable: 'false',
      title: (l.achse === 'x' ? 'Senkrechte Hilfslinie, ' : 'Waagrechte Hilfslinie, ') + mmText(+l.pos) + ' mm' + (gesperrt ? ' (gesperrt)' : ' · ziehen zum Verschieben, ins Lineal ziehen zum Löschen') });
    if (gesperrt) e.setAttribute('data-gesperrt', '');
    e.style[l.achse === 'x' ? 'left' : 'top'] = l.pos + 'mm';
    return e;
  }
  H.zeichne = function () {
    var b = document.getElementById('lw-seiten'); if (!b) return;
    var doc = LW.zustand.doc, an = ansichtAktiv(), zeig = an && H.zeigen(), raster = an && H.rasterAn(), gesp = H.gesperrt(), grund = an && H.grundlinieAn();
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite'), function (sEl) {
      Array.prototype.forEach.call(sEl.querySelectorAll(':scope > .lw-hl:not(.lw-hl--zug), :scope > .lw-raster, :scope > .lw-grundraster'), function (x) { x.remove(); });
      if (!an) return;
      var s = seiteMit(doc, sEl.getAttribute('data-seite')); if (!s) return;
      if (raster) {
        var r = el('div', { class: 'lw-raster lw-beigabe', 'aria-hidden': 'true', contenteditable: 'false' });
        r.style.setProperty('--lw-raster', H.rasterAbstand(doc) + 'mm');
        sEl.appendChild(r);
      }
      if (grund) {
        var gr = el('div', { class: 'lw-grundraster lw-beigabe', 'aria-hidden': 'true', contenteditable: 'false' });
        gr.style.setProperty('--lw-grund', H.grundAbstand(doc) + 'pt');
        gr.style.setProperty('--lw-grund-start', grundStart(s) + 'mm');
        sEl.appendChild(gr);
      }
      if (zeig) H.liste(s).forEach(function (l) { sEl.appendChild(linienEl(l, gesp)); });
    });
  };
  var geplant = false;
  function plane() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; H.zeichne(); }); }
  /* P1 (BUG-22/PERF-19): nur noch einmal je Bild zeichnen (vorher sofort und im nächsten Bild noch einmal, bei jedem Tastendruck über alle Seiten).
     Im nächsten Bild sind auch die Seiten fertig, die der Editor oder der Textfluss nach dem Ereignis neu zeichnen; vor dem Malen ist alles da. */
  ['doc-geladen', 'doc-geaendert', 'modus', 'ansicht', 'zoom'].forEach(function (n) { LW.an(n, plane); });

  /* ---------- Ziehen: neue Linie aus dem Lineal oder bestehende Linie anfassen ---------- */
  var tippEl = null;
  function weg(sel) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (x) { x.remove(); }); }
  function ueberLineal(x, y) {
    return ['lw-lineal', 'lw-lineal-v'].some(function (id) {
      var e = document.getElementById(id); if (!e || e.hidden) return false;
      var r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
  }
  function beendeZug() {
    if (!zugAktiv) return;
    document.removeEventListener('mousemove', zugAktiv.bewege, true);
    document.removeEventListener('mouseup', zugAktiv.los, true);
    document.removeEventListener('keydown', zugAktiv.taste, true);
    weg('.lw-hl--zug, .lw-hl-tipp');
    Array.prototype.forEach.call(document.querySelectorAll('.lw-hl--zieht'), function (x) { x.classList.remove('lw-hl--zieht'); });
    document.documentElement.classList.remove('lw-hl-zieht');
    tippEl = null; zugAktiv = null;
  }
  /* achse: 'x' (senkrechte Linie, kommt aus dem senkrechten Lineal) oder 'y' (waagrechte Linie, kommt aus dem waagrechten Lineal).
     vorhanden: { seite, id } beim Anfassen einer bestehenden Linie. */
  H.zieheNeu = function (e, achse, vorhanden) {
    if (e.button || zugAktiv) return false;
    if (grund() !== true || (vorhanden && H.gesperrt())) return false;
    e.preventDefault(); e.stopPropagation();
    var doc = LW.zustand.doc, x0 = e.clientX, y0 = e.clientY;
    var z = { bewegt: false, seite: null, pos: null, weg: false };
    var eigen = vorhanden ? H.seiteUnter(x0, y0) : null;
    var eigenEl = vorhanden ? document.querySelector('#lw-seiten .lw-seite[data-seite="' + vorhanden.seite + '"]') : null;
    var gezogenEl = vorhanden ? document.querySelector('#lw-seiten .lw-seite[data-seite="' + vorhanden.seite + '"] > .lw-hl[data-hl="' + vorhanden.id + '"]') : null;
    if (eigen && !eigenEl) eigenEl = eigen.el;
    tippEl = el('div', { class: 'lw-hl-tipp', 'aria-hidden': 'true' });
    document.body.appendChild(tippEl);
    document.documentElement.classList.add('lw-hl-zieht');
    document.documentElement.setAttribute('data-hl-achse', achse);

    function messe(ev) {
      var s = H.seiteUnter(ev.clientX, ev.clientY), r;
      if (vorhanden) {   // eine bestehende Linie bleibt auf ihrer Seite
        r = eigenEl ? eigenEl.getBoundingClientRect() : null;
        s = eigenEl ? { el: eigenEl, id: vorhanden.seite, rect: r } : null;
      }
      var imLineal = ueberLineal(ev.clientX, ev.clientY);
      if (!s) { z.seite = null; z.pos = null; z.weg = !!vorhanden; return; }
      var gr = achse === 'x' ? doc.format.b : doc.format.h;
      var px = (achse === 'x' ? s.rect.width : s.rect.height) / gr;
      var p = ((achse === 'x' ? ev.clientX - s.rect.left : ev.clientY - s.rect.top) / px);
      p = rund(p, ev.altKey ? 0.1 : 0.5);
      z.seite = s; z.pos = p;
      z.weg = !!vorhanden && (imLineal || p < 0 || p > gr);
      if (!vorhanden && (imLineal || p < 0 || p > gr)) { z.seite = null; z.pos = null; }
    }
    function zeigeVorschau(ev) {
      weg('.lw-hl--zug');
      if (gezogenEl) gezogenEl.classList.add('lw-hl--zieht');
      if (z.seite && z.pos != null) {
        var v = el('div', { class: 'lw-hl lw-hl--zug lw-beigabe' + (z.weg ? ' lw-hl--weg' : ''), 'data-achse': achse, 'aria-hidden': 'true' });
        v.style[achse === 'x' ? 'left' : 'top'] = z.pos + 'mm';
        z.seite.el.appendChild(v);
      }
      var t = z.weg ? 'Loslassen löscht die Hilfslinie' : (z.pos != null ? (achse === 'x' ? 'Von links ' : 'Von oben ') + mmText(z.pos) + ' mm' : (vorhanden ? 'Loslassen löscht die Hilfslinie' : 'Auf die Seite ziehen'));
      tippEl.textContent = t + (ev.altKey ? '' : ' · Alt: genauer');
      tippEl.style.left = Math.min(window.innerWidth - 220, ev.clientX + 14) + 'px';
      tippEl.style.top = (ev.clientY + 16) + 'px';
    }
    z.bewege = function (ev) {
      if (!z.bewegt && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 3) return;
      z.bewegt = true; ev.preventDefault();
      messe(ev); zeigeVorschau(ev);
    };
    z.los = function (ev) {
      var tat = z.bewegt;
      if (tat) messe(ev);
      var s = z.seite, p = z.pos, wegDamit = z.weg;
      beendeZug();
      if (!tat) return;
      if (vorhanden) {
        if (wegDamit || p == null) LW.fuehreAus('hilfslinie.loeschen', { seite: vorhanden.seite, id: vorhanden.id });
        else LW.fuehreAus('hilfslinie.setze', { seite: vorhanden.seite, id: vorhanden.id, pos: p });
      } else if (s && p != null) LW.fuehreAus('hilfslinie.neu', { seite: s.id, achse: achse, pos: p });
      H.zeichne();
    };
    z.taste = function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); beendeZug(); H.zeichne(); } };
    zugAktiv = z;
    document.addEventListener('mousemove', z.bewege, true);
    document.addEventListener('mouseup', z.los, true);
    document.addEventListener('keydown', z.taste, true);
    return true;
  };
  /* Anfassen einer bestehenden Linie (vor dem Objekt-Handler von 13-objekte.js, der am Seitenbehälter in der Fangphase hört) */
  document.addEventListener('mousedown', function (e) {
    var t = e.target; if (!t || !t.closest || e.button) return;
    var l = t.closest('.lw-hl:not(.lw-hl--zug)'); if (!l || l.hasAttribute('data-gesperrt')) return;
    var sEl = l.closest('.lw-seite'); if (!sEl) return;
    H.zieheNeu(e, l.getAttribute('data-achse'), { seite: sEl.getAttribute('data-seite'), id: l.getAttribute('data-hl') });
  }, true);

  /* ---------- Einhängen in 13-objekte.js (Haken rastQuellen) ---------- */
  var O = LW.objekte;
  if (O && O.rastQuellen) O.rastQuellen.push(function (seite, doc) { return H.ziele(seite, doc); });

  /* ---------- Befehle ---------- */
  LW.befehl('hilfslinie.neu', { titel: 'Hilfslinie hinzufügen', aktiv: grund, ausfuehren: function (arg) {
    var doc = LW.zustand.doc;
    if (arg && typeof arg === 'object' && arg.achse) return !!H.neu(arg.seite || LW.zustand.seitenId, arg.achse, arg.pos);
    var ui = LW.ui, sid = LW.zustand.seitenId, felder = {};
    if (!doc || !sid) return false;
    function feld(k, name) {
      var i = el('input', { class: 'lw-eingabe', type: 'number', step: '0.5', min: '0', placeholder: 'leer lassen = keine' });
      felder[k] = i;
      var lab = el('label', { class: 'lw-feld' }); lab.appendChild(el('span', { text: name })); lab.appendChild(i); return lab;
    }
    var inhalt = el('div', { class: 'lw-feldgruppe' });
    inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Mass in Millimetern, gemessen von der linken oberen Ecke der ' + (doc.art === 'praesentation' ? 'Folie' : 'Seite') + '. Du kannst auch aus dem Lineal ziehen.' }));
    var reihe = el('div', { class: 'lw-feld-reihe' });
    reihe.appendChild(feld('x', 'Senkrechte Linie, von links (mm)')); reihe.appendChild(feld('y', 'Waagrechte Linie, von oben (mm)'));
    inhalt.appendChild(reihe);
    ui.dialog({ titel: 'Hilfslinie hinzufügen', breite: 460, inhalt: inhalt, eingabe: true, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Hinzufügen', art: 'haupt', aktion: function () {
        var n = 0;
        ['x', 'y'].forEach(function (a) {
          var w = String(felder[a].value || '').replace(',', '.').trim();
          if (w !== '' && H.neu(sid, a, parseFloat(w))) n++;
        });
        if (!n) { ui.toast('Gib ein Mass innerhalb der Seite ein.', 'hinweis'); return false; }
        if (!H.zeigen()) H.setzeZeigen(true);
        return true;
      } }
    ] });
    return true;
  } });
  LW.befehl('hilfslinie.setze', { titel: 'Hilfslinie verschieben', versteckt: true, aktiv: grund, ausfuehren: function (a) { return !!(a && H.setze(a.seite, a.id, a.pos)); } });
  LW.befehl('hilfslinie.loeschen', { titel: 'Hilfslinie löschen', versteckt: true, aktiv: grund, ausfuehren: function (a) { return !!(a && H.loesche(a.seite, a.id)); } });
  LW.befehl('hilfslinien.zeigen', { titel: 'Hilfslinien ein- oder ausblenden', auchGeschuetzt: true,
    gedrueckt: function () { return H.zeigen(); },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Hilfslinien gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var an = H.setzeZeigen(!H.zeigen());
      LW.ui.toast(an ? 'Hilfslinien eingeblendet. Ziehe sie aus dem Lineal auf die Seite; Objekte rasten daran ein.' : 'Hilfslinien ausgeblendet. Sie rasten jetzt auch nichts ein.', 'ok'); return true;
    } });
  LW.befehl('hilfslinien.sperren', { titel: 'Hilfslinien sperren oder entsperren', auchGeschuetzt: true,
    gedrueckt: function () { return H.gesperrt(); },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Hilfslinien gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var an = H.setzeGesperrt(!H.gesperrt());
      LW.ui.toast(an ? 'Hilfslinien gesperrt: Sie lassen sich nicht mehr anfassen, rasten aber weiter ein.' : 'Hilfslinien entsperrt.', 'ok'); return true;
    } });
  LW.befehl('hilfslinien.loeschen', { titel: 'Alle Hilfslinien der Seite löschen', aktiv: function () {
      var g = grund(); if (g !== true) return g;
      var s = LW.seite(LW.zustand.seitenId);
      return s && H.liste(s).length ? true : 'Diese Seite hat keine Hilfslinien.';
    }, ausfuehren: function () { return H.alleLoeschen(LW.zustand.seitenId); } });
  LW.befehl('raster.zeigen', { titel: 'Raster anzeigen oder ausblenden', auchGeschuetzt: true,
    gedrueckt: function () { return H.rasterAn(); },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Das Raster gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var an = H.setzeRaster(!H.rasterAn());
      LW.ui.toast(an ? 'Raster eingeblendet (' + mmText(H.rasterAbstand(LW.zustand.doc)).replace(',0', '') + ' mm). Eingerastet wird nur mit «Am Raster ausrichten».' : 'Raster ausgeblendet.', 'ok'); return true;
    } });
  LW.befehl('raster.ausrichten', { titel: 'Am Raster ausrichten', auchGeschuetzt: true,
    gedrueckt: function () { return H.rasterFang(); },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Das Raster gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var an = H.setzeRasterFang(!H.rasterFang());
      LW.ui.toast(an ? 'Am Raster ausrichten ist an: Objekte rasten beim Ziehen an den Rasterlinien ein (' + mmText(H.rasterAbstand(LW.zustand.doc)).replace(',0', '') + ' mm), auch wenn das Raster nicht angezeigt wird. Mit gedrückter Alt-Taste ziehst du frei.' : 'Am Raster ausrichten ist aus.', 'ok'); return true;
    } });
  LW.befehl('grundlinie.zeigen', { titel: 'Grundlinienraster anzeigen oder ausblenden', auchGeschuetzt: true,
    gedrueckt: function () { return H.grundlinieAn(); },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Das Grundlinienraster gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var an = H.setzeGrundlinie(!H.grundlinieAn());
      LW.ui.toast(an ? 'Grundlinienraster eingeblendet (' + mmText(H.grundAbstand(LW.zustand.doc)).replace(',0', '') + ' pt). Absätze richten sich daran aus, wenn ihre Formatvorlage «An Grundlinienraster ausrichten» hat.' : 'Grundlinienraster ausgeblendet.', 'ok'); return true;
    } });
  LW.befehl('grundlinie.einstellen', { titel: 'Abstand des Grundlinienrasters einstellen', aktiv: grund, ausfuehren: function (arg) {
    var doc = LW.zustand.doc, G = LW.GRUNDLINIE;
    if (arg && typeof arg === 'object' && arg.abstand != null) { var ok = H.setzeGrundAbstand(arg.abstand); if (ok && !H.grundlinieAn()) H.setzeGrundlinie(true); return !!ok; }
    var ui = LW.ui, i = el('input', { class: 'lw-eingabe', type: 'number', step: '0.5', min: String(G.min), max: String(G.max), value: String(H.grundAbstand(doc)) });
    var lab = el('label', { class: 'lw-feld' }); lab.appendChild(el('span', { text: 'Abstand der Grundlinien (pt)' })); lab.appendChild(i);
    var inhalt = el('div', { class: 'lw-feldgruppe' }); inhalt.appendChild(lab);
    inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Gilt im ganzen Dokument. Welche Absätze sich daran ausrichten, legst du in der Formatvorlage fest («An Grundlinienraster ausrichten»).' }));
    ui.dialog({ titel: 'Grundlinienraster einstellen', breite: 440, inhalt: inhalt, eingabe: true, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () {
        var w = parseFloat(String(i.value).replace(',', '.'));
        if (!H.setzeGrundAbstand(w)) { ui.toast('Der Abstand liegt zwischen ' + G.min + ' und ' + G.max + ' pt.', 'hinweis'); return false; }
        H.setzeGrundlinie(true); return true;
      } }
    ] });
    return true;
  } });
  LW.befehl('raster.einstellen', { titel: 'Rasterabstand einstellen', aktiv: grund, ausfuehren: function (arg) {
    var doc = LW.zustand.doc;
    if (arg && typeof arg === 'object' && arg.abstand != null) { var ok = H.setzeRasterAbstand(arg.abstand); if (ok && !H.rasterAn()) H.setzeRaster(true); return !!ok; }
    var ui = LW.ui, i = el('input', { class: 'lw-eingabe', type: 'number', step: '1', min: String(RASTER_MIN), max: String(RASTER_MAX), value: String(H.rasterAbstand(doc)) });
    var lab = el('label', { class: 'lw-feld' }); lab.appendChild(el('span', { text: 'Abstand der Rasterlinien (mm)' })); lab.appendChild(i);
    var inhalt = el('div', { class: 'lw-feldgruppe' }); inhalt.appendChild(lab);
    ui.dialog({ titel: 'Raster einstellen', breite: 420, inhalt: inhalt, eingabe: true, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () {
        var w = parseFloat(String(i.value).replace(',', '.'));
        if (!H.setzeRasterAbstand(w)) { ui.toast('Der Abstand liegt zwischen ' + RASTER_MIN + ' und ' + RASTER_MAX + ' mm.', 'hinweis'); return false; }
        H.setzeRaster(true); return true;
      } }
    ] });
    return true;
  } });
})();

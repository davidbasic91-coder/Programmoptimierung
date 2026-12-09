/* == 67-master.js: Folienmaster (P2): Hintergrund, feste Elemente, Platzhalter der Layouts, Folie ohne Master. Besitzer: Paket E ==
   Modell (Kern, AUFBAU 16): doc.master = { hintergrund, elemente: [rahmen] }, seite.ohneMaster, doc.layouts[layoutId][platzhalter] = { x, y, b, h }.
   Der Kern zeichnet die Masterelemente hinter dem Inhalt jeder Folie (nicht wählbar, nicht beschreibbar). Hier steht nur der Dialog und die Handlungen.
   Vereinfachte Form (von David genehmigt): kein eigener Master je Layout, keine eigene Master-Ansicht. Elemente ändert man, indem man sie auf die Folie zurückholt. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte;
  var NEUTRAL = [['#FFFFFF', 'Weiss'], ['#F2F2F2', 'Hellgrau'], ['#D0D0D0', 'Grau'], ['#4A4A4A', 'Dunkelgrau'], ['#1A1A1A', 'Fast schwarz']];

  /* ---------- Hilfen ---------- */
  function luminanz(hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function kontrast(a, b) { var x = luminanz(a), y = luminanz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function grund() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst eine Präsentation.';
    var g = O.grund(); return g === true ? true : g;
  }
  function meldeGrund() { var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; } return true; }
  function zahlText(z) { return String(Math.round(z * 10) / 10).replace('.', ','); }
  function artName(r) { var t = LW.rahmentypen && LW.rahmentypen[r.typ]; return r.typ === 'text' ? 'Textrahmen' : (t && t.name) || 'Objekt'; }
  function kurzText(r) {
    var t = '';
    if (r.typ === 'text') t = (r.bloecke || []).map(function (b) { return b && b.typ === 'absatz' ? LW.textAus(b.html || '') : ''; }).join(' ');
    else { var def = LW.rahmentypen && LW.rahmentypen[r.typ]; try { t = (def && def.text ? def.text(r) : '') || ''; } catch (e) { t = ''; } if (!t) t = r.alt || ''; }
    t = String(t).replace(/\s+/g, ' ').trim();
    return t.length > 48 ? t.slice(0, 47) + '…' : t;
  }
  function lageText(r) { return zahlText(r.x) + ' / ' + zahlText(r.y) + ' mm, ' + zahlText(r.b) + ' × ' + zahlText(r.h) + ' mm'; }
  /* «Diese Folie»: die Folie mit der Auswahl, sonst die Folie, in der die Schreibmarke steht */
  function folieId() { return O.seitenId() || LW.zustand.seitenId; }
  function seite() { return LW.seite(folieId()); }
  function layoutName(id) { var l = LW.LAYOUTS[id]; return l ? l.name : id; }
  /* Platzhalter-Rahmen der aktuellen Folie, die zum Layout der Folie gehören */
  function platzhalterDerFolie(doc, s) {
    var lay = s && LW.layout(doc, s.layout); if (!lay) return [];
    var namen = lay.rahmen.map(function (r) { return r.platzhalter; }).filter(Boolean);
    return (s.rahmen || []).filter(function (r) { return r.platzhalter && namen.indexOf(r.platzhalter) >= 0; });
  }
  function folienMit(doc, layoutId) { return doc.seiten.filter(function (s) { return s.layout === layoutId; }); }
  /* Pfeiltasten springen zwischen den Knöpfen einer Gruppe */
  function pfeile(gruppe) {
    gruppe.addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      var l = Array.prototype.slice.call(gruppe.querySelectorAll('button')), i = l.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); e.stopPropagation(); l[(i + k + l.length) % l.length].focus();
    });
  }

  /* ---------- Handlungen (je eine ein Schritt) ---------- */
  function masterSicher(doc) {
    if (!doc.master || typeof doc.master !== 'object') doc.master = { hintergrund: null, elemente: [] };
    if (!Array.isArray(doc.master.elemente)) doc.master.elemente = [];
    if (doc.master.hintergrund === undefined) doc.master.hintergrund = null;
    return doc.master;
  }
  function setzeHintergrund(wert) {
    if (!meldeGrund()) return false;
    return LW.aendern('Folienhintergrund', function (doc) { masterSicher(doc).hintergrund = wert; });
  }
  function inMasterLegen() {
    if (!meldeGrund()) return false;
    var ids = O.gewaehlt(), sid = O.seitenId();
    if (!ids.length || !sid) { ui.toast('Wähle zuerst auf der Folie ein oder mehrere Objekte: anklicken, mit Umschalt mehrere. Einen Textrahmen wählst du mit Esc.', 'hinweis'); return false; }
    var rahmen = O.gewaehlteRahmen().filter(function (r) { return !r.platzhalter; });
    if (!rahmen.length) { ui.toast('Platzhalter für Titel und Inhalt bleiben auf der Folie. Lege freie Textrahmen, Formen oder Bilder in den Master.', 'hinweis'); return false; }
    var uebersprungen = ids.length - rahmen.length, move = rahmen.map(function (r) { return r.id; }), n = move.length;
    var ok = LW.aendern(n === 1 ? 'Objekt in den Master legen' : n + ' Objekte in den Master legen', function (doc) {
      var m = masterSicher(doc), s = LW.seite(sid);
      s.rahmen = s.rahmen.filter(function (r) { if (move.indexOf(r.id) >= 0) { m.elemente.push(r); return false; } return true; });
    }, { seiten: [sid] });
    if (!ok) return false;
    O.abwaehlen();
    var s0 = LW.seite(sid), t = (n === 1 ? 'Das Objekt steht' : n + ' Objekte stehen') + ' jetzt auf allen Folien.';
    if (s0 && s0.ohneMaster) t += ' Diese Folie blendet den Master aus: Schalte das unten bei «Diese Folie» ein, um es hier zu sehen.';
    if (uebersprungen) t += ' ' + uebersprungen + ' Platzhalter blieb' + (uebersprungen === 1 ? '' : 'en') + ' auf der Folie.';
    ui.toast(t, 'ok');
    return true;
  }
  function entferneElement(id) {
    if (!meldeGrund()) return false;
    var ok = LW.aendern('Masterelement entfernen', function (doc) { var m = masterSicher(doc); m.elemente = m.elemente.filter(function (r) { return r.id !== id; }); });
    if (ok) (ui.geloescht ? ui.geloescht('Element entfernt.') : ui.toast('Element entfernt.', 'ok'));
    return ok;
  }
  function holeZurueck(id) {
    if (!meldeGrund()) return false;
    var sid = folieId(); if (!LW.seite(sid)) return false;
    var ok = LW.aendern('Masterelement auf die Folie zurückholen', function (doc) {
      var m = masterSicher(doc), r = null;
      m.elemente = m.elemente.filter(function (x) { if (x.id === id) { r = x; return false; } return true; });
      if (!r) throw new Error('Dieses Element gibt es nicht mehr.');
      LW.seite(sid).rahmen.push(r);
    }, { seiten: [sid] });
    return ok;
  }
  function uebernehmePlatzhalter() {
    if (!meldeGrund()) return false;
    var doc0 = LW.zustand.doc, s0 = seite(); if (!s0) return false;
    var lid = s0.layout, liste = platzhalterDerFolie(doc0, s0);
    if (!LW.LAYOUTS[lid] || !liste.length) { ui.toast('Diese Folie hat keine Platzhalter, die du übernehmen könntest.', 'hinweis'); return false; }
    var sid = s0.id, alle = folienMit(doc0, lid).map(function (s) { return s.id; });
    var ok = LW.aendern('Platzhalter für Layout «' + layoutName(lid) + '» übernehmen', function (doc) {
      var s = LW.seite(sid), eig = (doc.layouts = doc.layouts || {});
      eig[lid] = eig[lid] || {};
      platzhalterDerFolie(doc, s).forEach(function (r) { eig[lid][r.platzhalter] = { x: LW.rund(r.x), y: LW.rund(r.y), b: LW.rund(r.b), h: LW.rund(r.h) }; });
      folienMit(doc, lid).forEach(function (f) { LW.layoutAnwenden(doc, f, lid); });
    }, { seiten: alle });
    if (ok) ui.toast('Die Platzhalter gelten jetzt auf ' + alle.length + (alle.length === 1 ? ' Folie' : ' Folien') + ' mit dem Layout «' + layoutName(lid) + '» und auf allen neuen.', 'ok');
    return ok;
  }
  function setzeLayoutZurueck(lid) {
    if (!meldeGrund()) return false;
    var doc0 = LW.zustand.doc;
    if (!doc0.layouts || !doc0.layouts[lid]) return false;
    var alle = folienMit(doc0, lid).map(function (s) { return s.id; });
    var ok = LW.aendern('Layout «' + layoutName(lid) + '» zurücksetzen', function (doc) {
      delete doc.layouts[lid];
      if (!Object.keys(doc.layouts).length) delete doc.layouts;
      folienMit(doc, lid).forEach(function (f) { LW.layoutAnwenden(doc, f, lid); });
    }, { seiten: alle });
    if (ok) ui.toast('Das Layout «' + layoutName(lid) + '» ist wieder wie vorgegeben.', 'ok');
    return ok;
  }
  function setzeOhneMaster(an) {
    if (!meldeGrund()) return false;
    var sid = folieId(); if (!LW.seite(sid)) return false;
    return LW.aendern(an ? 'Masterelemente auf dieser Folie ausblenden' : 'Masterelemente auf dieser Folie zeigen', function () {
      var s = LW.seite(sid); if (an) s.ohneMaster = true; else delete s.ohneMaster;
    }, { seiten: [sid] });
  }

  /* ---------- Dialog ---------- */
  var dlg = null;
  function zeigen() {
    if (!meldeGrund()) return false;
    if (dlg && dlg.el && dlg.el.parentNode) return true;
    var inhalt = el('div', { class: 'lw-ma' });
    dlg = ui.dialog({ titel: LW.zustand.doc.art === 'praesentation' ? 'Folienmaster' : 'Musterseiten', breite: 640, klasse: 'lw-dialog--master', inhalt: inhalt, beimSchliessen: function () { dlg = null; }, knoepfe: [{ text: 'Schliessen', art: 'ghost', id: 'fertig' }] });
    function neuZeichnen(fokus) {
      var behalten = fokus || (document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-ma'));
      inhalt.textContent = '';
      bau(inhalt, neuZeichnen);
      if (behalten) {
        var z = inhalt.querySelector('[data-ma="' + behalten + '"]');
        if (z) z.focus();
      }
    }
    neuZeichnen();
    return true;
  }

  function musterAbschnitt(doc, s, nach) {
    var Mu = LW.muster, praes = doc.art === 'praesentation', seiteWort = praes ? 'Folie' : 'Seite', nr = LW.seitenNr(s.id) + 1, kinder = [];
    var wahl = el('select', { class: 'lw-ma-wahl', 'data-ma': 'muster-wahl', 'aria-label': 'Muster für ' + seiteWort + ' ' + nr });
    Mu.ids(doc).forEach(function (k) { var o = el('option', { value: k, text: Mu.name(doc, k) }); if ((s.muster || 'standard') === k) o.selected = true; wahl.appendChild(o); });
    wahl.addEventListener('change', function () { nach(LW.aendern('Muster wechseln', function (d) { Mu.zuweisen(d, wahl.value, [s.id]); }, { seiten: [s.id] }), 'muster-wahl'); });
    kinder.push(el('p', { class: 'lw-text-leise', text: 'Jedes Muster kann auf einem anderen beruhen. Neue Muster legst du in der Musteransicht an.' }));
    kinder.push(el('label', { class: 'lw-schalter-zeile' }, ['Muster für ' + seiteWort + ' ' + nr + ': ', wahl]));
    var alle = ui.knopf('Dieses Muster auf alle ' + (praes ? 'Folien' : 'Seiten') + ' anwenden', 'ghost', function () {
      var ids = doc.seiten.map(function (x) { return x.id; });
      nach(LW.aendern('Muster auf alle anwenden', function (d) { Mu.zuweisen(d, wahl.value, ids); }, { seiten: ids }), 'muster-alle');
    });
    alle.setAttribute('data-ma', 'muster-alle'); kinder.push(alle);
    /* Musterobjekte dieser Seite */
    var obj = Mu.musterElemente(doc, s), kop = (s.rahmen || []).filter(function (r) { return r.vonMuster; });
    if (obj.length || kop.length) kinder.push(el('p', { class: 'lw-text-leise', text: 'Ein Musterobjekt lässt sich nicht anklicken. Willst du es auf dieser ' + seiteWort + ' ändern, überschreibe es hier oder mit Umschalt+⌘-Klick auf das Objekt. Was du änderst, löst sich vom Muster; alles andere folgt ihm weiter.' }));
    obj.forEach(function (r, i) {
      var zeile = el('li', { class: 'lw-ma-element' }), txt = kurzText(r);
      zeile.appendChild(el('div', { class: 'lw-ma-element-text' }, [el('strong', { text: artName(r) + (txt ? ': «' + txt + '»' : '') }), el('span', { class: 'lw-text-leise', text: 'Aus dem Muster «' + Mu.name(doc, (Mu.finde(doc, r.id) || {}).muster) + '»' })]));
      var b = ui.knopf('Überschreiben', 'klein', function () {
        if (nach(Mu.ueberschreibeAuf(s.id, r.id), 'ue-' + i)) { var d = dlg; if (d) d.schliessen(); }
      });
      b.setAttribute('data-ma', 'ue-' + i); b.setAttribute('aria-label', 'Musterobjekt ' + (i + 1) + ' (' + artName(r) + ') auf dieser ' + seiteWort + ' überschreiben');
      zeile.appendChild(el('div', { class: 'lw-ma-element-knoepfe' }, [b])); kinder.push(el('ul', { class: 'lw-ma-liste' }, [zeile]));
    });
    kop.forEach(function (r, i) {
      var zeile = el('li', { class: 'lw-ma-element' }), txt = kurzText(r), st = r.geloest ? 'gelöst, folgt dem Muster nicht mehr' : ((r.eigen || []).length ? 'weicht ab: ' + r.eigen.join(', ') : 'folgt dem Muster');
      zeile.appendChild(el('div', { class: 'lw-ma-element-text' }, [el('strong', { text: 'Überschrieben: ' + artName(r) + (txt ? ': «' + txt + '»' : '') }), el('span', { class: 'lw-text-leise', text: st })]));
      var lo = ui.knopf('Lösen', 'klein', function () { nach(Mu.loseAuf(s.id, r.id), 'lo-' + i); });
      var zu = ui.knopf('Zurücksetzen', 'klein', function () { nach(Mu.setzeAuf(s.id, r.id), 'zu-' + i); });
      lo.setAttribute('data-ma', 'lo-' + i); zu.setAttribute('data-ma', 'zu-' + i);
      if (r.geloest) lo.setAttribute('aria-disabled', 'true');
      zeile.appendChild(el('div', { class: 'lw-ma-element-knoepfe' }, [lo, zu])); kinder.push(el('ul', { class: 'lw-ma-liste' }, [zeile]));
    });
    return abschnitt('Muster dieser ' + seiteWort, kinder, 'lw-ma-h-mu');
  }
  function abschnitt(titel, kinder, id) {
    return el('section', { class: 'lw-ma-abschnitt', 'aria-labelledby': id }, [el('h3', { text: titel, id: id })].concat(kinder));
  }
  function bau(host, neu) {
    var doc = LW.zustand.doc, m = doc.master || { hintergrund: null, elemente: [] }, s = seite();
    function nach(ok, fokus) { neu(fokus); return ok; }

    /* a) Hintergrund */
    var bg = m.hintergrund == null ? null : m.hintergrund, gruppe = el('div', { class: 'lw-ma-farben', role: 'group', 'aria-label': 'Hintergrundfarbe für alle Folien' });
    function farbknopf(wert, name, farbe, extra) {
      var an = (bg == null ? wert == null : String(bg).toUpperCase() === String(wert).toUpperCase());
      var b = el('button', { type: 'button', class: 'lw-ma-farbe lw-w lw-wahlkarte', 'aria-pressed': an ? 'true' : 'false', 'aria-label': 'Hintergrund: ' + name + (farbe ? ' (' + farbe + ')' : '') + (an ? ', gewählt' : ''),
        title: name, data: { ma: 'bg-' + (wert == null ? 'design' : String(wert).replace('#', '').replace('@', 'r-')) } }, [
        el('span', { class: 'lw-ma-farbe-feld' + (extra ? ' ' + extra : ''), style: farbe ? { backgroundColor: farbe } : {}, 'aria-hidden': 'true' }),
        el('span', { class: 'lw-ma-farbe-name', text: name })]);
      b.addEventListener('click', function () { nach(setzeHintergrund(wert), b.getAttribute('data-ma')); });
      gruppe.appendChild(b);
    }
    farbknopf(null, 'Wie im Design', LW.farbe(doc, '@hintergrund', '#FFFFFF'), 'lw-ma-farbe-feld--design');
    LW.FARBROLLEN.forEach(function (p) { farbknopf('@' + p[0], p[1], LW.farbe(doc, '@' + p[0], '#FFFFFF')); });
    NEUTRAL.forEach(function (p) { farbknopf(p[0], p[1], p[0]); });
    pfeile(gruppe);
    var aktuellBg = LW.hintergrund(doc), textFarbe = LW.farbe(doc, '@text', '#2C100E'), kv = kontrast(aktuellBg, textFarbe);
    var bgHinweis = el('p', { class: 'lw-text-leise', role: 'status' }, kv < 4.5
      ? 'Achtung: Der Text hat auf diesem Hintergrund nur ' + zahlText(kv) + ':1 Kontrast (gut lesbar sind mindestens 4,5:1). Wähle einen anderen Hintergrund, oder ändere die Textfarbe unter «Designs».'
      : 'Der Text hat auf diesem Hintergrund ' + zahlText(kv) + ':1 Kontrast. Das ist gut lesbar.');
    host.appendChild(abschnitt('Hintergrund', [el('p', { class: 'lw-text-leise', text: 'Eine Farbe für alle Folien. «Wie im Design» nimmt die Hintergrundfarbe des gewählten Designs.' }), gruppe, bgHinweis], 'lw-ma-h-bg'));

    /* b) Feste Elemente */
    var wahlN = O.gewaehlteRahmen().length;
    var liste = el('ul', { class: 'lw-ma-liste' });
    (m.elemente || []).forEach(function (r, i) {
      var zeile = el('li', { class: 'lw-ma-element', data: { master: r.id } });
      var txt = kurzText(r);
      zeile.appendChild(el('div', { class: 'lw-ma-element-text' }, [
        el('strong', { text: artName(r) + (txt ? ': «' + txt + '»' : '') }),
        el('span', { class: 'lw-text-leise', text: 'Lage: ' + lageText(r) })]));
      var zurueck = ui.knopf('Auf diese Folie zurückholen', 'klein', function () {
        if (holeZurueck(r.id)) { var d = dlg; if (d) d.schliessen(); O.waehle([r.id]); ui.toast('Das Element steht jetzt nur noch auf dieser Folie und ist gewählt. Ändere es dort, dann lege es wieder in den Master.', 'ok'); }
      });
      zurueck.setAttribute('data-ma', 'zurueck-' + i); zurueck.setAttribute('aria-label', 'Element ' + (i + 1) + ' (' + artName(r) + ') auf diese Folie zurückholen');
      var weg = ui.knopf('Entfernen', 'klein', function () { nach(entferneElement(r.id), 'weg-' + Math.min(i, Math.max(0, m.elemente.length - 2))); });
      weg.setAttribute('data-ma', 'weg-' + i); weg.setAttribute('aria-label', 'Element ' + (i + 1) + ' (' + artName(r) + ') aus dem Master entfernen');
      zeile.appendChild(el('div', { class: 'lw-ma-element-knoepfe' }, [zurueck, weg]));
      liste.appendChild(zeile);
    });
    var leer = !(m.elemente || []).length;
    var legen = ui.knopf('Gewählte Objekte in den Master legen', null, function () {
      if (!wahlN) { ui.toast('Wähle zuerst auf der Folie ein oder mehrere Objekte: anklicken, mit Umschalt mehrere. Einen Textrahmen wählst du mit Esc.', 'hinweis'); return; }
      nach(inMasterLegen(), 'legen');
    });
    legen.setAttribute('data-ma', 'legen');
    if (!wahlN) legen.setAttribute('aria-disabled', 'true');
    host.appendChild(abschnitt('Feste Elemente', [
      el('p', { class: 'lw-text-leise', text: 'Feste Elemente stehen auf jeder Folie hinter dem Inhalt, zum Beispiel ein Schulname, ein Logo oder ein Farbbalken. Gestalte sie zuerst auf einer Folie, wähle sie, und lege sie hier in den Master. Zum Ändern holst du sie auf eine Folie zurück.' }),
      el('p', { role: 'status', text: wahlN ? 'Auf dieser Folie gewählt: ' + wahlN + (wahlN === 1 ? ' Objekt.' : ' Objekte.') : 'Auf dieser Folie ist nichts gewählt.' }),
      legen,
      leer ? el('p', { class: 'lw-text-leise', text: 'Der Master hat noch keine festen Elemente.' }) : liste,
      (m.elemente || []).length ? el('p', { class: 'lw-text-leise', text: (m.elemente.length) + (m.elemente.length === 1 ? ' festes Element' : ' feste Elemente') + ' im Master.' }) : null
    ], 'lw-ma-h-el'));

    /* c) Platzhalter */
    var lid = s && s.layout, pl = platzhalterDerFolie(doc, s), angepasst = Object.keys(doc.layouts || {}).filter(function (k) { return LW.LAYOUTS[k] && Object.keys(doc.layouts[k] || {}).length; });
    var plInhalt = [];
    if (lid && pl.length) {
      var n = folienMit(doc, lid).length;
      var ueb = ui.knopf('Platzhalter dieser Folie für alle Folien mit Layout «' + layoutName(lid) + '» übernehmen', null, function () { nach(uebernehmePlatzhalter(), 'uebernehmen'); });
      ueb.setAttribute('data-ma', 'uebernehmen');
      plInhalt.push(el('p', { class: 'lw-text-leise', text: 'Verschiebe oder verändere auf dieser Folie die Platzhalter für Titel und Inhalt. Hier übernimmst du ihre Lage für alle ' + n + (n === 1 ? ' Folie' : ' Folien') + ' mit dem Layout «' + layoutName(lid) + '» und für alle neuen. Fehlende Platzhalter kommen leer dazu, der Inhalt bleibt.' }), ueb);
    } else {
      plInhalt.push(el('p', { class: 'lw-text-leise', text: 'Diese Folie hat keine Platzhalter (Layout «' + (lid ? layoutName(lid) : 'ohne') + '»). Wähle eine Folie mit Titel- oder Inhaltsplatzhalter.' }));
    }
    angepasst.forEach(function (k) {
      var z = ui.knopf('Layout «' + layoutName(k) + '» zurücksetzen', 'ghost', function () { nach(setzeLayoutZurueck(k), 'zurueck-layout-' + k); });
      z.setAttribute('data-ma', 'zurueck-layout-' + k); plInhalt.push(z);
    });
    if (!angepasst.length) plInhalt.push(el('p', { class: 'lw-text-leise', text: 'Alle Layouts haben ihre vorgegebene Lage.' }));
    host.appendChild(abschnitt('Platzhalter', [el('div', { class: 'lw-ma-reihe' }, plInhalt)], 'lw-ma-h-pl'));

    /* e) Muster dieser Seite (K-09a, K-09b): Muster wählen, Musterobjekte überschreiben, lösen, zurücksetzen */
    if (LW.muster && s) host.appendChild(musterAbschnitt(doc, s, nach));

    /* d) Diese Folie */
    var aus = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-ma': 'ohne' }); aus.checked = !!(s && s.ohneMaster);
    aus.addEventListener('change', function () { nach(setzeOhneMaster(aus.checked), 'ohne'); });
    var nr = s ? LW.seitenNr(s.id) + 1 : 0;
    var bl = [el('label', { class: 'lw-schalter-zeile' }, [aus, 'Masterelemente auf dieser Folie ausblenden'])];
    bl.push(el('p', { class: 'lw-text-leise', text: 'Gilt nur für Folie ' + nr + '. Der Hintergrund bleibt.' }));
    if (LW.befehle['folien.nummern']) {
      var fn = ui.knopf('Foliennummern …', 'ghost', function () { var d = dlg; if (d) d.schliessen(); LW.fuehreAus('folien.nummern'); });
      fn.setAttribute('data-ma', 'nummern'); bl.push(fn);
    }
    host.appendChild(abschnitt('Diese Folie', bl, 'lw-ma-h-fo'));
  }

  LW.befehl('master.dialog', { titel: 'Hintergrund und Platzhalter des Musters', aktiv: grund, ausfuehren: zeigen });
  /* Schnittstelle für Tests und andere Pakete */
  LW.master = { zeigen: zeigen, inMasterLegen: inMasterLegen, entferne: entferneElement, holeZurueck: holeZurueck, setzeHintergrund: setzeHintergrund, uebernehmePlatzhalter: uebernehmePlatzhalter, setzeLayoutZurueck: setzeLayoutZurueck, setzeOhneMaster: setzeOhneMaster };
  /* Der Knopf «Folienmaster» (P2) öffnet die Musteransicht (67b-musteransicht.js, Entscheid E6); dieser Dialog bleibt für Hintergrund, Platzhalter und Musterwahl. */
})();

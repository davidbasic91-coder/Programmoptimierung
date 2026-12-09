/* == 13i-anker.js: Verankerte Objekte (NF-02 = NK-01, Runde 7, Paket M1-3) ==
   Modell (06-modell.js, M2-A): rahmen.anker = { block, art: 'inline' | 'ueber' | 'eigen', dx, dy } (dx/dy in mm nur bei 'eigen'); Lesen: LW.anker(rahmen).
   Ein freies Objekt (Form, Bild, Textrahmen) mit Anker hängt an einem Absatz (Block-Id; auch in einer Story) und folgt ihm:
   - 'inline': das Objekt steht am Anfang der ersten Zeile des Absatzes, wie ein Zeichen; seine Höhe macht die Zeile höher (Word «Mit Text in Zeile»).
   - 'ueber':  das Objekt hat eine eigene Zeile über dem Absatz; der Absatz rückt nach unten (Word «Oben und unten»).
   - 'eigen':  das Objekt liegt frei auf der Seite des Absatzes, mit Versatz dx/dy zur linken oberen Ecke des Absatzes (Word «Mit Text verschieben»).
   Wie es gezeichnet wird:
   - Platz im Text: 10-editor.js (zeichneBlock) ruft LW.verankerung.blockAnwenden(p, block, kontext). Bei 'ueber' und 'inline' bekommt der Absatz padding-top
     (und bei 'inline' text-indent) als Platz für das Objekt. Das steht nur im Element, nie im Modell; 10d-fluss.js misst mit denselben Blöcken
     (zeichneBlock), der Fluss rechnet den Platz also von selbst ein.
   - Lage des Objekts: Nach jeder Änderung (Fluss fertig, Text gelesen, Dokument geändert) misst dieses Modul die Absätze im DOM und schreibt Seite, x und y
     des Objekts ins Modell (rahmen.x/y bleiben die Wahrheit für Anzeige und alle Exporte; verankerte Objekte sind für sie gewöhnliche Rahmen mit Lage).
     Wechselt der Absatz die Seite, wechselt der Rahmen in seite.rahmen der neuen Seite.
   - Rückgängig: Diese Nachführung hängt sich an den letzten Schritt (LW.aendern anhaengen, wie «Seiten nachgeführt» in 10d-fluss.js): Text und Objekt kommen mit
     einem ⌘Z zurück. Nach Rückgängig stimmt das Modell schon, es gibt nichts nachzuführen (kein neuer Schritt, Wiederholen bleibt).
     Auf einem frisch geladenen Dokument ohne Verlauf wird ein eigener Schritt «Verankerung nachgeführt» gemacht (nur wenn die Lage abweicht).
   - Ziehen (Erkennung am Modell, ohne Haken in 13-objekte.js): Hat sich ein verankertes Objekt gegenüber dem zuletzt bekannten Stand bewegt, war es der Benutzer.
     'eigen': dx/dy werden neu gerechnet, der Anker bleibt. 'inline'/'ueber': der Anker wandert zum Absatz am Ort des Objekts (wie Word: der Anker folgt
     dem nächsten Absatz, höchstens V.NAH mm weit); liegt kein Absatz in der Nähe, wird der Anker gelöst. Das hängt sich ebenfalls an den Schritt «Verschieben».
     Ändert sich nur die Grösse, bleibt der Anker (das Objekt rastet an seinem Platz ein).
   - Verschwindet der Absatz (gelöscht, zusammengeführt), wird der Anker gelöst; das Objekt bleibt, wo es ist (Word würde es mitlöschen: hier geht nie etwas verloren).
   Befehle: objekt.anker-inline, objekt.anker-ueber, objekt.anker-eigen, objekt.anker-loesen (Wortlaut ENTWURF).
   Gesperrt mit Grund: Präsentationen, Lernpfad-Dossiers, gruppierte und gesperrte Objekte, Objekte ohne Text auf der Seite. == */
(function () {
  'use strict';
  var LW = window.LW, V = LW.verankerung = {};
  LW.felder.registriereRahmen(['anker']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var LUECKE = 2;          // mm Abstand unter einem Objekt «über dem Text»
  var NAH = 25;            // mm: Weiter als das weg von jedem Absatz löst Ziehen den Anker
  var PX_MM = 25.4 / 96;   // mm je CSS-Pixel
  var ARTEN = ['inline', 'ueber', 'eigen'];
  V.LUECKE = LUECKE; V.NAH = NAH; V.ARTEN = ARTEN;
  V.TITEL = { inline: 'Mit Text in Zeile', ueber: 'Über dem Text', eigen: 'An Absatz verankert', loesen: 'Anker lösen' };   // ENTWURF
  function rund(z) { return Math.round(z * 10) / 10; }
  function zahl(w, vorgabe) { w = +w; return isFinite(w) ? w : vorgabe; }

  /* ---------- Reine Logik (ohne DOM, getestet in material-bau/werkzeug/test-anker.js) ---------- */

  /* Alle verankerten Objekte: { liste: [{ r, seite, a }], proBlock: { blockId: [eintrag nach Rahmen-Id] }, n } */
  V.index = function (doc) {
    var liste = [], bloecke = {};
    ((doc && doc.seiten) || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        if (!r || !r.anker) return;
        var a = LW.anker(r); if (!a) return;
        var e = { r: r, seite: s, a: a };
        liste.push(e); (bloecke[a.block] = bloecke[a.block] || []).push(e);
      });
    });
    Object.keys(bloecke).forEach(function (k) { bloecke[k].sort(function (x, y) { return x.r.id < y.r.id ? -1 : x.r.id > y.r.id ? 1 : 0; }); });
    return { liste: liste, proBlock: bloecke, n: liste.length };
  };
  /* Platz, den die Objekte eines Absatzes im Text brauchen: { ueber: mm, inlineB: mm, inlineH: mm } oder null */
  V.platz = function (eintraege) {
    var R = { ueber: 0, inlineB: 0, inlineH: 0 };
    (eintraege || []).forEach(function (e) {
      if (e.a.art === 'ueber') R.ueber += zahl(e.r.h, 0) + LUECKE;
      else if (e.a.art === 'inline') { R.inlineB += zahl(e.r.b, 0); R.inlineH = Math.max(R.inlineH, zahl(e.r.h, 0)); }
    });
    return R.ueber > 0 || R.inlineB > 0 ? R : null;
  };
  /* Sind die Absätze im Dokument da? ids: { id: true } -> { id: true } der vorhandenen (Stories und Rahmen ohne Story) */
  V.vorhandeneBloecke = function (doc, ids) {
    var da = {};
    function sicht(b) { if (b && ids[b.id] && (b.typ === 'absatz' || !b.typ)) da[b.id] = true; }
    Object.keys((doc && doc.stories) || {}).forEach(function (k) { LW.story.bloeckeVon(doc, k).forEach(sicht); });
    ((doc && doc.seiten) || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        var eigene = Object.getOwnPropertyDescriptor(r, 'bloecke');
        if (r.story || (eigene && eigene.get)) return;   // Story: schon über stories
        LW.rahmenBloecke(r, doc).forEach(sicht);
      });
    });
    return da;
  };
  /* Gemessener Absatz m = { x, y (linke obere Ecke), ix, iy (Inhaltsbereich), zeile (Höhe der ersten Zeile) } in mm auf der Seite.
     o = Objekt { b, h }; vor = bisher gebrauchter Platz durch frühere Objekte desselben Absatzes { ueber, inlineB }; R = V.platz des Absatzes.
     seite = { b, h } -> Ziel { x, y } in mm (0,1 genau) */
  V.ziel = function (a, m, o, vor, R, seite) {
    var x, y;
    R = R || { ueber: 0, inlineB: 0, inlineH: 0 }; vor = vor || { ueber: 0, inlineB: 0 };
    if (a.art === 'ueber') { x = m.ix; y = m.iy + vor.ueber; }
    else if (a.art === 'inline') {
      x = m.ix + vor.inlineB;
      y = m.iy + R.ueber + Math.max(R.inlineH, m.zeile) - o.h;   // Unterkante des Objekts = Unterkante der ersten Zeile
    } else {
      x = m.x + zahl(a.dx, 0); y = m.y + zahl(a.dy, 0);
      if (seite) {   // auf der Seite halten
        x = Math.max(0, Math.min(x, seite.b - o.b)); y = Math.max(0, Math.min(y, seite.h - o.h));
        if (o.b > seite.b) x = 0; if (o.h > seite.h) y = 0;
      }
    }
    return { x: rund(x), y: rund(y) };
  };
  /* Welcher Absatz ist der nächste? kand = [{ id, x, y, b, h }] (mm auf der Seite), o = { x, y, b, h } des Objekts, weit = grösste Entfernung in mm
     (Vorgabe NAH; Infinity = immer der nächste). Ergibt die Id oder null. */
  V.waehleBlock = function (kand, art, o, weit) {
    var cx = o.x + o.b / 2, cy = o.y + o.h / 2, best = null, bd = Infinity;
    if (weit == null) weit = NAH;
    (kand || []).forEach(function (k) {
      if (cx < k.x - weit || cx > k.x + k.b + weit) return;
      var d;
      if (art === 'ueber') d = Math.abs(k.y - (o.y + o.h + LUECKE));
      else {
        var py = art === 'eigen' ? o.y : cy;   // eigen: Oberkante des Objekts; inline: Mitte
        d = py >= k.y && py <= k.y + k.h ? 0 : Math.min(Math.abs(py - k.y), Math.abs(py - (k.y + k.h)));
      }
      if (d < bd - 1e-9) { bd = d; best = k.id; }
    });
    return best !== null && bd <= weit ? best : null;
  };
  /* Darf dieses Objekt verankert werden? true oder der Grund als Satz */
  V.grundObjekt = function (doc, r) {
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art === 'praesentation') return 'In Präsentationen bleiben Objekte fest auf der Folie. Verankern gibt es nur in Dokumenten.';
    if (doc.lernpfad) return 'Im Lernpfad-Dossier bleiben die Seiten fest. Verankern gibt es dort nicht.';
    if (!r) return 'Wähle zuerst ein Objekt.';
    if (r.rolle && r.rolle !== 'frei') return 'Dieses Objekt gehört zur Seitenvorlage und lässt sich nicht verankern.';
    if (r.vonMuster) return 'Objekte der Musterseite lassen sich nicht verankern.';
    if (r.story) return 'Ein verketteter Textrahmen lässt sich nicht verankern.';
    if (r.gruppe) return 'Gruppierte Objekte lassen sich nicht verankern. Hebe zuerst die Gruppierung auf (⇧⌘G).';
    if (r.gesperrt) return 'Gesperrt: Entsperre das Objekt zuerst (⌥⌘L).';
    return true;
  };
  /* Hat die Seite Text, an den sich ein Objekt hängen lässt (Absatz in einem anderen, nicht verankerten Rahmen)? */
  V.seiteHatText = function (seite, r) {
    return (seite.rahmen || []).some(function (x) {
      return x !== r && !x.anker && x.typ === 'text' && !x.vonMuster && LW.rahmenBloecke(x).some(function (b) { return b && (b.typ === 'absatz' || !b.typ); });
    });
  };
  /* Anker setzen oder lösen (nur in LW.aendern aufrufen). Ohne Anker bleibt das Objekt, wo es ist. */
  V.setze = function (r, block, art, dx, dy) {
    var a = { block: block, art: ARTEN.indexOf(art) >= 0 ? art : 'eigen' };
    if (a.art === 'eigen') { a.dx = rund(zahl(dx, 0)); a.dy = rund(zahl(dy, 0)); }
    r.anker = a; return a;
  };
  V.loese = function (r) { var da = !!r.anker; delete r.anker; return da; };
  /* Nach dem Kopieren einer Seite: Anker der Kopie auf die kopierten Absätze (karte: { alteId: neueId }); wer keinen Partner hat, verliert den Anker */
  V.kopieNachfuehren = function (seite, karte) {
    karte = karte || {};
    (seite.rahmen || []).forEach(function (r) {
      if (!r.anker) return;
      if (r.anker.block && karte[r.anker.block]) r.anker.block = karte[r.anker.block]; else delete r.anker;
    });
  };

  /* ---------- Platz im Text (Aufruf aus 10-editor.js zeichneBlock) ---------- */
  function anwenden(p, R) {
    var pad = [];
    if (R.ueber > 0) pad.push(rund(R.ueber) + 'mm');
    if (R.inlineB > 0) { p.style.textIndent = rund(R.inlineB) + 'mm'; pad.push('max(0mm, ' + rund(R.inlineH) + 'mm - 1lh)'); }
    else p.style.textIndent = '';
    p.style.paddingTop = pad.length === 1 ? pad[0] : 'calc(' + pad.join(' + ') + ')';
    p.setAttribute('data-anker', rund(R.ueber) + '|' + rund(R.inlineB) + '|' + rund(R.inlineH));
  }
  function entferne(p) { p.style.paddingTop = ''; p.style.textIndent = ''; p.removeAttribute('data-anker'); }
  /* kontext = das Zeichenkontext-Objekt des Aufrufers: der Index wird je Zeichenlauf einmal gebaut */
  V.blockAnwenden = function (p, block, kontext) {
    var doc = (kontext && kontext.doc) || LW.zustand.doc;
    if (!doc || !block || !block.id) return;
    var ix = kontext && kontext.ankerIndex;
    if (!ix || ix.doc !== doc) {
      ix = V.index(doc); ix.doc = doc;
      if (kontext) { try { kontext.ankerIndex = ix; } catch (e) { /* eingefroren */ } }
    }
    if (!ix.n) return;
    var R = V.platz(ix.proBlock[block.id]);
    if (R) anwenden(p, R);
  };

  /* ---------- Messen im DOM ---------- */
  var E = LW.editor, O = LW.objekte;
  function sEl(id) { return E && E.seiteEl ? E.seiteEl(id) : null; }
  function blockEl(id) { return document.querySelector('#lw-seiten .lw-seite p.lw-b[data-block="' + id + '"]:not(.lw-fortsetzung)'); }
  function sichtbar(p) { return !!p && !p.classList.contains('lw-uebersatz') && p.offsetHeight > 0; }
  /* Absatz p -> { seite, x, y, b, h, ix, iy, zeile } in mm, linke obere Ecke der Seite = 0 */
  function messe(p) {
    var s = p.closest('.lw-seite'), sr = s.getBoundingClientRect(), pr = p.getBoundingClientRect();
    var sc = s.offsetWidth ? sr.width / s.offsetWidth : 1, cs = getComputedStyle(p);
    function mm(px) { return px / sc * PX_MM; }
    var rand = parseFloat(cs.borderTopWidth) || 0, links = (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0);
    var lh = parseFloat(cs.lineHeight); if (!isFinite(lh)) lh = (parseFloat(cs.fontSize) || 12) * 1.25;
    var x = mm(pr.left - sr.left), y = mm(pr.top - sr.top);
    return { seite: s.getAttribute('data-seite'), x: x, y: y, b: mm(pr.width), h: mm(pr.height), ix: x + links * PX_MM, iy: y + rand * PX_MM, zeile: lh * PX_MM,
      sb: s.offsetWidth * PX_MM, sh: s.offsetHeight * PX_MM };
  }
  /* Ferne Seiten (content-visibility:auto) für die Messung kurz sichtbar stellen, wie 10d-fluss.js */
  function mitMessung(elemente, fn) {
    var gesetzt = [];
    elemente.forEach(function (e) { var s = e && e.closest ? e.closest('.lw-seite') : null; if (s && s.classList.contains('lw-fern') && gesetzt.indexOf(s) < 0) { s.classList.add('lw-misst'); gesetzt.push(s); } });
    try { return fn(); } finally { gesetzt.forEach(function (s) { s.classList.remove('lw-misst'); }); }
  }
  /* Absätze der Seite als Ziele für V.waehleBlock (nicht in verankerten Rahmen und nicht im Objekt selbst) */
  function kandidaten(seiteId, r) {
    var s = sEl(seiteId), doc = LW.zustand.doc, seite = LW.seite(seiteId), out = [], ps = [];
    if (!s || !seite) return out;
    var anker = {}; (seite.rahmen || []).forEach(function (x) { if (x.anker || x === r) anker[x.id] = true; });
    Array.prototype.forEach.call(s.querySelectorAll('.lw-rahmen[data-rahmen] > p.lw-b[data-block]'), function (p) {
      var rid = p.parentNode.getAttribute('data-rahmen');
      if (anker[rid] || p.classList.contains('lw-fortsetzung') || p.closest('.lw-master') || !sichtbar(p)) return;
      ps.push(p);
    });
    mitMessung(ps, function () { ps.forEach(function (p) { var m = messe(p); out.push({ id: p.getAttribute('data-block'), x: m.x, y: m.y, b: m.b, h: m.h, m: m }); }); });
    return out;
  }
  function seiteMass(m) { return { b: m.sb, h: m.sh }; }

  /* ---------- Nachführen: Lage der Objekte aus den Absätzen ---------- */
  var merk = {};          // rahmenId -> { s, x, y, b, h }: Stand, den dieses Modul zuletzt gesetzt oder gesehen hat
  var laeuft = false, serie = 0;
  function istBearbeiten(doc) { return !!doc && LW.zustand.modus === 'bearbeiten' && !LW.gesperrt() && LW.zustand.ansicht === 'editor' && E.gezeigtesDoc() === doc; }
  function aufrichten(doc, ix) {   // Platz-Angaben der Absätze im DOM prüfen: alte oder fremde (Enter-Kopie) entfernen, fehlende setzen
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-seite p.lw-b[data-block]'), function (p) {
      var R = V.platz(ix.proBlock[p.getAttribute('data-block')]), ist = p.getAttribute('data-anker');
      if (!R) { if (ist !== null) entferne(p); return; }
      if (ist !== rund(R.ueber) + '|' + rund(R.inlineB) + '|' + rund(R.inlineH) && !p.classList.contains('lw-fortsetzung')) anwenden(p, R);
    });
  }
  /* live = nur Darstellung (während des Tippens), nichts ins Modell. Ergibt die Zahl der Änderungen. */
  V.lauf = function (opt) {
    opt = opt || {};
    var doc = LW.zustand && LW.zustand.doc;
    if (laeuft || !doc || typeof document === 'undefined' || !E || !E.seiteEl) return 0;
    if (!istBearbeiten(doc)) return 0;
    var ix = V.index(doc);
    if (!ix.n) { merk = {}; if (document.querySelector('#lw-seiten p[data-anker]')) aufrichten(doc, ix); return 0; }   // ohne Anker kostet das nichts
    laeuft = true;
    try { return lauf(doc, ix, opt); } finally { laeuft = false; }
  };
  function rahmenAufSeite(doc, id) { return O && O.finde ? O.finde(id, doc) : null; }
  function lauf(doc, ix, opt) {
    if (!opt.live) geisterWeg();   // Anzeigekopien aus einem Zwischenstand gelten nur bis zum nächsten Lauf
    aufrichten(doc, ix);
    var ids = {}; ix.liste.forEach(function (e) { ids[e.a.block] = true; });
    var da = V.vorhandeneBloecke(doc, ids), ps = {}, plan = [], alle = [];
    ix.liste.forEach(function (e) { if (da[e.a.block]) { var p = blockEl(e.a.block); if (sichtbar(p)) { ps[e.a.block] = p; alle.push(p); } } });
    mitMessung(alle, function () {
      Object.keys(ix.proBlock).forEach(function (bid) {
        var liste = ix.proBlock[bid], R = V.platz(liste), vor = { ueber: 0, inlineB: 0 }, m = null;
        liste.forEach(function (e) {
          var r = e.r, a = e.a, ist = { s: e.seite.id, x: +r.x, y: +r.y, b: +r.b, h: +r.h }, k = merk[r.id], eintrag = { r: r, e: e, a: a, aNeu: undefined };
          if (!da[bid]) {   // der Absatz ist weg: Anker lösen, das Objekt bleibt
            if (!opt.live) { eintrag.aNeu = null; eintrag.grund = 'weg'; plan.push(eintrag); }
            return;
          }
          var p = ps[bid]; if (!p) return;   // nicht gezeichnet oder im Übersatz: nichts tun
          m = m || messe(p);
          var gleichSeite = m.seite === ist.s, benutzer = false, gross = false;
          if (k && !opt.live && !opt.verlauf) {
            var bewegt = k.s !== ist.s || Math.abs(k.x - ist.x) > 0.05 || Math.abs(k.y - ist.y) > 0.05;
            gross = Math.abs(k.b - ist.b) > 0.05 || Math.abs(k.h - ist.h) > 0.05;
            benutzer = bewegt;
          } else if (!k && !opt.live && a.art === 'eigen' && gleichSeite) {   // unbekanntes Objekt (Kopie, neu eingefügt): seine Lage gilt
            var dx = ist.x - m.x, dy = ist.y - m.y;
            if (Math.abs(dx - zahl(a.dx, 0)) > 0.2 || Math.abs(dy - zahl(a.dy, 0)) > 0.2) { eintrag.aNeu = { block: bid, art: 'eigen', dx: rund(dx), dy: rund(dy) }; plan.push(eintrag); return; }
            merk[r.id] = ist; return;
          }
          if (benutzer && (a.art === 'eigen' || !gross) && !opt.live) {
            if (a.art === 'eigen') {
              if (gleichSeite) {
                var ndx = ist.x - m.x, ndy = ist.y - m.y;
                eintrag.aNeu = { block: bid, art: 'eigen', dx: rund(ndx), dy: rund(ndy) }; plan.push(eintrag);
              }
              return;
            }
            // inline und ueber: der Anker folgt dem Absatz am neuen Ort
            var kand = kandidaten(ist.s, r), neu = V.waehleBlock(kand, a.art, { x: ist.x, y: ist.y, b: ist.b, h: ist.h });
            if (neu === null) { eintrag.aNeu = null; eintrag.grund = 'frei'; plan.push(eintrag); return; }
            if (neu !== bid) { eintrag.aNeu = { block: neu, art: a.art }; eintrag.neuBlock = true; plan.push(eintrag); return; }
          }
          var z = V.ziel(a, m, { b: ist.b, h: ist.h }, vor, R, seiteMass(m));
          if (a.art === 'ueber') vor.ueber += ist.h + LUECKE; else if (a.art === 'inline') vor.inlineB += ist.b;
          if (opt.live) {   // nur zeigen
            var rEl = gleichSeite ? sEl(m.seite).querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]') : null;
            if (rEl) { rEl.style.left = z.x + 'mm'; rEl.style.top = z.y + 'mm'; }
            return;
          }
          if (!gleichSeite || Math.abs(z.x - ist.x) > 0.05 || Math.abs(z.y - ist.y) > 0.05) { eintrag.ziel = { s: m.seite, x: z.x, y: z.y }; plan.push(eintrag); }
          else merk[r.id] = ist;
        });
      });
    });
    if (opt.live) return 0;
    if (!plan.length) { ix.liste.forEach(function (e) { if (!merk[e.r.id]) merk[e.r.id] = { s: e.seite.id, x: +e.r.x, y: +e.r.y, b: +e.r.b, h: +e.r.h }; }); return 0; }
    return schreibe(doc, plan, opt);
  }
  /* Nach Rückgängig/Wiederholen darf nichts an den Verlauf angehängt werden (sonst ginge «Wiederholen» verloren). Ein Zwischenstand kann dann
     ein Objekt noch an der alten Lage haben, während sein Absatz schon weiter steht. Die Lage ist aus dem Absatz abgeleitet (wie in Word):
     hier nur die Darstellung richtigstellen (auch auf die andere Seite), das Modell folgt bei der nächsten Änderung. */
  function geisterWeg() {
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-anker-geist'), function (g) { g.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten [data-anker-versteckt]'), function (el) { el.style.visibility = ''; el.removeAttribute('data-anker-versteckt'); });
  }
  function nurZeigen(plan) {
    plan.forEach(function (p) {
      if (!p.ziel) return;
      var ziel = sEl(p.ziel.s), el = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + p.r.id + '"]');
      if (!ziel || !el) return;
      if (el.parentNode === ziel) { el.style.left = p.ziel.x + 'mm'; el.style.top = p.ziel.y + 'mm'; return; }
      /* andere Seite: das echte Element bleibt, wo das Modell es hat (andere Teile finden es dort), und wird unsichtbar;
         auf der richtigen Seite steht nur eine Anzeigekopie (ohne data-rahmen, nicht anklickbar, nicht vorgelesen) */
      var g = el.cloneNode(true);
      g.removeAttribute('data-rahmen'); g.removeAttribute('id'); g.removeAttribute('tabindex'); g.removeAttribute('contenteditable');
      Array.prototype.forEach.call(g.querySelectorAll('[data-rahmen],[id],[contenteditable],[tabindex]'), function (k) { k.removeAttribute('data-rahmen'); k.removeAttribute('id'); k.removeAttribute('contenteditable'); k.removeAttribute('tabindex'); });
      g.classList.add('lw-anker-geist'); g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none';
      g.style.left = p.ziel.x + 'mm'; g.style.top = p.ziel.y + 'mm';
      ziel.appendChild(g);
      el.style.visibility = 'hidden'; el.setAttribute('data-anker-versteckt', '1');
    });
  }
  function schreibe(doc, plan, opt) {
    var sids = [], wechsel = false, aenderungAnker = false, gruende = {};
    plan.forEach(function (p) {
      [p.e.seite.id, p.ziel && p.ziel.s].forEach(function (s) { if (s && sids.indexOf(s) < 0) sids.push(s); });
      if (p.ziel && p.ziel.s !== p.e.seite.id) wechsel = true;
      if (p.aNeu !== undefined) { aenderungAnker = true; if (p.grund) gruende[p.grund] = (gruende[p.grund] || 0) + 1; }
    });
    function tu(d) {
      plan.forEach(function (p) {
        var f = rahmenAufSeite(d, p.r.id); if (!f) return;
        var r = f.rahmen;
        if (p.aNeu === null) delete r.anker; else if (p.aNeu) r.anker = p.aNeu;
        if (p.ziel) {
          r.x = p.ziel.x; r.y = p.ziel.y;
          if (p.ziel.s !== f.seite.id) {   // Seite wechseln: Rahmen in die Liste der neuen Seite umhängen
            var neu = null; d.seiten.forEach(function (s) { if (s.id === p.ziel.s) neu = s; });
            if (neu) { f.seite.rahmen.splice(f.index, 1); neu.rahmen.push(r); }
          }
        }
      });
    }
    var o = { seiten: sids, anhaengen: true, flussAnhang: true, auchGesperrt: true, ausSync: true };
    if (!wechsel && !aenderungAnker) o.ohneRendern = true;   // nur die Lage: Darstellung direkt setzen, nichts neu zeichnen
    var ok = LW.aendern('Verankerung nachgeführt', tu, o);
    if (ok === false && LW.verlaufStand().vor === 0) { delete o.anhaengen; ok = LW.aendern('Verankerung nachgeführt', tu, o); }
    if (ok === false) { if (LW.verlaufStand().vor > 0) nurZeigen(plan); return 0; }
    // Stand merken, Darstellung angleichen
    var gewaehlt = O && O.gewaehlt ? O.gewaehlt() : [], griffe = false;
    plan.forEach(function (p) {
      var f = rahmenAufSeite(doc, p.r.id); if (!f) { delete merk[p.r.id]; return; }
      var r = f.rahmen;
      if (!r.anker) delete merk[r.id]; else merk[r.id] = { s: f.seite.id, x: +r.x, y: +r.y, b: +r.b, h: +r.h };
      if (o.ohneRendern) { var el = sEl(f.seite.id) && sEl(f.seite.id).querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]'); if (el) { el.style.left = r.x + 'mm'; el.style.top = r.y + 'mm'; } }
      if (gewaehlt.indexOf(r.id) >= 0) griffe = true;
    });
    if (gruende.weg) LW.ui.toast(gruende.weg === 1 ? 'Der Absatz, an dem ein Objekt hing, ist weg. Der Anker ist gelöst, das Objekt bleibt stehen.' : 'Die Absätze von ' + gruende.weg + ' Objekten sind weg. Die Anker sind gelöst, die Objekte bleiben stehen.', 'hinweis');
    if (gruende.frei) LW.ui.toast('Anker gelöst: Das Objekt liegt nicht mehr bei einem Absatz.', 'hinweis');
    if (griffe && O.waehle) O.waehle(gewaehlt, { fokus: false });
    zeichneZeichen();
    return plan.length;
  }

  /* ---------- Wann nachgeführt wird ---------- */
  var timer = null, rafLive = 0;
  var warteN = 0;
  function plane(opt, ms) {
    if (opt && opt.verlauf) {   // Rückgängig/Wiederholen stellt einen stimmigen Stand her: Er gilt als bekannt (kein «Ziehen» erkennen, nichts nachführen)
      merk = {};
      var doc = LW.zustand.doc, ix = doc ? V.index(doc) : null;
      if (ix) ix.liste.forEach(function (e) { merk[e.r.id] = { s: e.seite.id, x: +e.r.x, y: +e.r.y, b: +e.r.b, h: +e.r.h }; });
    }
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      // Der Fluss misst noch: die Absätze stehen noch nicht an ihrem Platz. Kurz warten (höchstens etwa 4 s), «fluss-fertig» meldet sich ohnehin.
      if (LW.fluss && LW.fluss.beschaeftigt && LW.fluss.beschaeftigt() && warteN < 60) { warteN++; plane(null, 70); return; }
      warteN = 0;
      if (serie > 6) { if (serie === 7) { serie++; console.warn('LW Anker: Nachführen kommt nicht zur Ruhe, Lauf ausgesetzt.'); } return; }
      try { V.lauf({}); } catch (e) { laeuft = false; console.error('LW Anker', e); }
      zeichneZeichen();
    }, ms || 0);
  }
  V.jetzt = function () { if (timer) { clearTimeout(timer); timer = null; } serie = 0; warteN = 0; var n = V.lauf({}); zeichneZeichen(); return n; };
  V.vergiss = function () { merk = {}; };
  LW.an('fluss-fertig', function () { plane(); });
  LW.an('text-gelesen', function () { serie = 0; plane(); });
  LW.an('doc-geaendert', function (d) {   // Schutz vor Endlosschleifen: nur Läufe zählen, die durch das eigene Nachführen ausgelöst wurden
    if (d && d.titel === 'Verankerung nachgeführt') serie++; else serie = 0;
    plane(d && d.verlauf ? { verlauf: true } : null);
  });
  LW.an('doc-geladen', function () { merk = {}; serie = 0; plane(); });
  LW.an('modus', function () { plane(); });
  LW.an('ansicht', function (a) { if (a === 'editor') plane(); });
  LW.an('tippt', function () {   // beim Tippen folgt die Darstellung sofort, das Modell beim Lesen des Textes
    if (rafLive || !LW.zustand.doc) return;
    rafLive = requestAnimationFrame(function () { rafLive = 0; try { V.lauf({ live: true }); } catch (e) { laeuft = false; console.error('LW Anker', e); } });
  });

  /* ---------- Ankerzeichen am Rand des Absatzes (nur bei gewähltem Objekt) ---------- */
  function zeichneZeichen() {
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-anker-zeichen'), function (z) { z.remove(); });
    var doc = LW.zustand.doc;
    if (!doc || !O || !O.gewaehlteRahmen || LW.zustand.ansicht !== 'editor' || E.gezeigtesDoc() !== doc) return;
    var liste = O.gewaehlteRahmen().filter(function (r) { return !!LW.anker(r); });
    liste.forEach(function (r) {
      var a = LW.anker(r), p = blockEl(a.block); if (!sichtbar(p)) return;
      var m = mitMessung([p], function () { return messe(p); }), s = sEl(m.seite);
      var z = document.createElement('div');
      z.className = 'lw-anker-zeichen lw-beigabe'; z.setAttribute('contenteditable', 'false'); z.setAttribute('role', 'img');
      z.setAttribute('aria-label', 'Anker: ' + V.TITEL[a.art]); z.title = 'Verankert am Absatz: ' + V.TITEL[a.art];
      z.style.left = Math.max(0.5, m.x - 6) + 'mm'; z.style.top = m.y + 'mm';
      z.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.5"/><path d="M12 7.5V21M7 11h10M4 15c0 4 3.6 6 8 6s8-2 8-6"/></svg>';
      s.appendChild(z);
    });
  }
  LW.an('objekt-auswahl', zeichneZeichen);
  LW.an('zoom', zeichneZeichen);

  /* ---------- Befehle ---------- */
  function gewaehlte() { return O && O.gewaehlteRahmen ? O.gewaehlteRahmen() : []; }
  function grundBefehl(art) {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    var g = LW.gesperrt(); if (g) return g;
    var liste = gewaehlte();
    if (!liste.length) return 'Wähle zuerst ein Objekt (Form, Bild oder Textrahmen).';
    if (art === 'loesen') return liste.some(function (r) { return !!LW.anker(r); }) ? true : 'Das Objekt ist an keinen Absatz verankert.';
    for (var i = 0; i < liste.length; i++) {
      var h = V.grundObjekt(doc, liste[i]); if (h !== true) return h;
      var f = O.finde(liste[i].id);
      if (f && !V.seiteHatText(f.seite, liste[i])) return 'Auf dieser Seite steht kein Text, an den sich das Objekt hängen lässt.';
    }
    return true;
  }
  function ausfuehren(art) {
    var g = grundBefehl(art); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, liste = gewaehlte();
    if (art === 'loesen') {
      var ok0 = O.aendere(V.TITEL.loesen, function (rs) { rs.forEach(function (r) { V.loese(r); }); });
      if (ok0 !== false) liste.forEach(function (r) { delete merk[r.id]; });
      zeichneZeichen();
      return ok0 !== false;
    }
    LW.editor.syncAusDom();
    /* Entscheid: Es gilt der nächste Absatz am Objekt, nicht die Schreibmarke. Wer ein Objekt wählt (Klick) oder das Befehlsfeld öffnet,
       lässt die Schreibmarke zurück, der Fokus springt danach in den zuletzt benutzten Textrahmen: Sie zeigte oft auf einen weit entfernten Absatz
       (gemessen im Browser: letzter Absatz der Seite statt Absatz 3). Danach lässt sich der Anker durch Ziehen auf einen anderen Absatz versetzen. */
    var ziele = {}, fehlt = 0;
    liste.forEach(function (r) {
      var f = O.finde(r.id); if (!f) return;
      var kand = kandidaten(f.seite.id, r), o = { x: +r.x, y: +r.y, b: +r.b, h: +r.h }, wahl = null;
      wahl = V.waehleBlock(kand, art === 'ueber' ? 'eigen' : art, o, Infinity);   // Befehl: der Absatz am Objekt (nicht der, über dem es nach dem Verankern stünde)
      if (!wahl) { fehlt++; return; }
      var k = kand.filter(function (x) { return x.id === wahl; })[0];
      ziele[r.id] = { block: wahl, dx: o.x - k.m.x, dy: o.y - k.m.y };
    });
    if (!Object.keys(ziele).length) { LW.ui.toast('Auf dieser Seite hat das Objekt keinen Absatz in der Nähe.', 'hinweis'); return false; }
    var ok = O.aendere(V.TITEL[art], function (rs) {
      rs.forEach(function (r) { var z = ziele[r.id]; if (z) V.setze(r, z.block, art, z.dx, z.dy); });
    });
    if (ok === false) return false;
    Object.keys(ziele).forEach(function (id) { delete merk[id]; });
    if (fehlt) LW.ui.toast(fehlt + ' Objekt' + (fehlt === 1 ? ' hat' : 'e haben') + ' keinen Absatz gefunden und bleibt' + (fehlt === 1 ? '' : 'en') + ' frei.', 'hinweis');
    V.jetzt();
    return true;
  }
  ARTEN.concat(['loesen']).forEach(function (art) {
    LW.befehl('objekt.anker-' + art, { titel: V.TITEL[art], aktiv: function () { return grundBefehl(art); }, ausfuehren: function () { return ausfuehren(art); } });
  });
  if (O && O.kontext) O.kontext(function (liste) {
    var doc = LW.zustand.doc;
    if (!doc || !liste.length || doc.art === 'praesentation' || doc.lernpfad) return [];
    function e(art, text) {
      var a = LW.befehlAktiv('objekt.anker-' + art), ist = art !== 'loesen' && liste.every(function (r) { var k = LW.anker(r); return k && k.art === art; });
      return { text: (ist ? '✓ ' : '') + text, gesperrt: a === true ? false : (a || 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus('objekt.anker-' + art); } };
    }
    var out = [e('inline', V.TITEL.inline), e('ueber', V.TITEL.ueber), e('eigen', V.TITEL.eigen)];
    if (liste.some(function (r) { return !!LW.anker(r); })) out.push(e('loesen', V.TITEL.loesen));
    out.push('trenner');
    return out;
  });
})();

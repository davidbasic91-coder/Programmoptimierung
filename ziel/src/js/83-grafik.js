/* == 83-grafik.js: gemeinsamer Unterbau für Diagramme (W33/P10) und Formeln (W34/P16). Besitzer: Paket «Diagramme und Formeln» ==
   Idee: Ein Diagramm oder eine Formel ist im Dokument ein gewöhnlicher Bildblock (typ 'bild', medienId = fertiges PNG) mit einem
   zusätzlichen Feld `diagramm` oder `formel`, in dem die Daten stehen (Zahlen bzw. LaTeX-Text). Der Kern trägt unbekannte Felder
   unverändert weiter (AUFBAU 3). Dadurch gehen PDF, PowerPoint und Word ohne Änderung an den Exportmodulen: Sie sehen ein Bild.
   Zum Bearbeiten wird aus den Daten neu gezeichnet. Am Kern (0*, 1*, 99) ist nichts geändert. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui;
  var G = LW.grafik = {};
  var ARTEN = {};   // feld -> { name, befehl }

  /* Ein Modul meldet seine Art an: feld = 'diagramm' | 'formel', befehl = Befehl zum Bearbeiten (bekommt die blockId) */
  G.art = function (feld, def) { ARTEN[feld] = def; };
  G.artVon = function (block) {
    if (!block || block.typ !== 'bild') return null;
    for (var k in ARTEN) if (block[k] && typeof block[k] === 'object') return k;
    return null;
  };

  G.bearbeitenOk = function (was) {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (LW.zustand.modus !== 'bearbeiten') { ui.toast((was || 'Das') + ' lässt sich nur im Modus «Bearbeiten» ändern.', 'hinweis'); return false; }
    if (LW.zustand.doc.nurLesen) { ui.toast('Dieses Dokument ist nur zum Lesen offen.', 'hinweis'); return false; }
    return true;
  };
  G.aktiv = function () {
    return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus !== 'bearbeiten' ? 'Nur im Modus «Bearbeiten» möglich.' : LW.zustand.doc.nurLesen ? 'Dieses Dokument ist nur zum Lesen offen.' : true;
  };

  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  /* Merkt sich vor dem Öffnen eines Dialogs, wo die Schreibmarke steht (der Dialog nimmt den Fokus weg). */
  G.merkeOrt = function () {
    if (E.syncAusDom) E.syncAusDom();
    var a = E.auswahl();
    return { seitenId: a.seitenId || LW.zustand.seitenId, rahmenId: a.rahmenId || null, nachBlock: a.blockIds && a.blockIds.length ? a.blockIds[a.blockIds.length - 1] : null, inTabelle: a.inTabelle || null };
  };
  /* Der Textrahmen, in den eingefügt wird (für die Breite schon vor dem Einfügen gebraucht). */
  G.zielRahmen = function (ort, doc) {
    doc = doc || LW.zustand.doc;
    var seite = null, rahmen = null;
    doc.seiten.forEach(function (s) { if (s.id === ort.seitenId) seite = s; });
    if (!seite) seite = doc.seiten[0];
    if (!seite) return null;
    seite.rahmen.forEach(function (r) { if (textRahmen(r) && r.id === ort.rahmenId && r.rolle !== 'titel') rahmen = r; });
    ['haupt', 'inhalt'].forEach(function (rolle) { if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === rolle) rahmen = r; }); });
    if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle !== 'titel') rahmen = r; });
    if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r)) rahmen = r; });
    return rahmen;
  };
  G.finde = function (blockId, doc) {
    doc = doc || LW.zustand.doc;
    var out = null;
    ((doc && doc.seiten) || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (!textRahmen(r)) return;
      r.bloecke.forEach(function (b, i) { if (b && b.id === blockId) out = { block: b, rahmen: r, seite: s, index: i }; });
    }); });
    return out;
  };
  /* Alle Blöcke einer Art in Lesereihenfolge */
  G.alle = function (feld, doc) {
    var out = [];
    ((doc || LW.zustand.doc || {}).seiten || []).forEach(function (s, si) { (s.rahmen || []).forEach(function (r) {
      if (!textRahmen(r)) return;
      r.bloecke.forEach(function (b) { if (b && b.typ === 'bild' && b[feld] && typeof b[feld] === 'object') out.push({ block: b, seite: s, nr: si + 1, rahmen: r }); });
    }); });
    return out;
  };

  G.blobAusCanvas = function (canvas) {
    return new Promise(function (ok, nein) {
      canvas.toBlob(function (b) { if (b) ok(b); else nein(new Error('Das Bild liess sich nicht erzeugen.')); }, 'image/png');
    });
  };
  /* Grösste Breite (mm), die im Rahmen Platz hat; auf Folien zählt auch die Höhe. v = Höhe / Breite */
  G.passeBreite = function (rahmen, wunschMm, v) {
    var b = Math.max(5, +wunschMm || 0);
    if (rahmen) {
      b = Math.min(b, rahmen.b);
      var doc = LW.zustand.doc;
      if (doc && doc.art === 'praesentation' && v > 0) b = Math.min(b, rahmen.h * 0.85 / v);
    }
    return Math.round(b * 10) / 10;
  };

  /* Neuer Block: PNG ablegen, dann EIN Rückgängig-Schritt. setze(block, rahmen) trägt die Daten ein. -> Promise<blockId> */
  G.einfuegen = function (titel, blob, dateiname, ort, setze) {
    if (!G.bearbeitenOk()) return Promise.reject(new Error('Im Moment lässt sich nichts ändern.'));
    return LW.medien.ausBlob(blob, dateiname).then(function (m) { return LW.medien.speichere(m); }).then(function (m) {
      var neuId = null;
      var ok = LW.aendern(titel, function (doc) {
        var rahmen = G.zielRahmen(ort, doc);
        if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Textrahmen dafür.');
        var pos = rahmen.bloecke.length;
        if (ort.nachBlock) rahmen.bloecke.forEach(function (b, i) { if (b.id === ort.nachBlock) pos = i + 1; });
        var block = LW.neuerBildblock(m, 60);
        setze(block, rahmen, m);
        var nb = rahmen.bloecke.slice(); nb.splice(pos, 0, block);
        var danach = nb[pos + 1];
        if (!danach || !LW.istTextblock(danach)) nb.splice(pos + 1, 0, LW.neuerBlock(LW.rahmenVorlage(rahmen)));   // Platz zum Weiterschreiben
        rahmen.bloecke = nb;   // Story-sicher
        neuId = block.id;
      });
      if (!ok || !neuId) throw new Error('Das Einfügen ging nicht.');
      return neuId;
    });
  };
  /* Bestehenden Block ändern: neues PNG ablegen, dann EIN Rückgängig-Schritt (das alte Bild bleibt in der Ablage, darum geht Rückgängig). */
  G.ersetzen = function (titel, blockId, blob, dateiname, setze) {
    if (!G.bearbeitenOk()) return Promise.reject(new Error('Im Moment lässt sich nichts ändern.'));
    return LW.medien.ausBlob(blob, dateiname).then(function (m) { return LW.medien.speichere(m); }).then(function (m) {
      var ok = LW.aendern(titel, function (doc) {
        var f = G.finde(blockId, doc);
        if (!f) throw new Error('Diesen Inhalt gibt es nicht mehr.');
        f.block.medienId = m.id;
        setze(f.block, f.rahmen, m);
      });
      if (!ok) throw new Error('Das Ändern ging nicht.');
      return blockId;
    });
  };
  G.loeschen = function (titel, blockId) {
    if (!G.bearbeitenOk()) return false;
    var ok = LW.aendern(titel, function (doc) {
      var f = G.finde(blockId, doc); if (!f) return;
      var nb = f.rahmen.bloecke.filter(function (b) { return b.id !== blockId; });
      if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(f.rahmen)));
      f.rahmen.bloecke = nb;   // Story-sicher
    });
    if (ok && ui.geloescht) ui.geloescht(String(titel || '').replace(/ löschen$/, ' gelöscht') + '.');
    return ok;
  };
  /* Alternativtext: Der selbst erzeugte Text wird nur gesetzt, solange niemand von Hand einen anderen geschrieben hat. */
  G.setzeAlt = function (block, daten, autoText, vonHand) {
    if (vonHand != null && String(vonHand).trim() && String(vonHand).trim() !== autoText) { block.alt = String(vonHand).replace(/\s+/g, ' ').trim(); daten.altAuto = null; }
    else { block.alt = autoText; daten.altAuto = autoText; }
    block.dekorativ = false;
  };
  G.altIstAuto = function (block, daten) { return !block.alt || (daten && daten.altAuto === block.alt); };

  /* ---------- Doppelklick und Rechtsklick ----------
     Der Doppelklick wird VOR dem Editor abgefangen (Capture), damit bei einem Diagramm oder einer Formel der eigene Dialog aufgeht
     und nicht zusätzlich der Alternativtext-Dialog für gewöhnliche Bilder. */
  document.addEventListener('dblclick', function (e) {
    var fest = e.target && e.target.closest ? e.target.closest('#lw-seiten .lw-fest[data-typ="bild"]') : null;
    if (!fest || !LW.zustand.doc) return;
    var f = G.finde(fest.getAttribute('data-block')), feld = f ? G.artVon(f.block) : null;
    if (!feld) return;
    e.stopPropagation(); e.preventDefault();
    if (LW.zustand.modus !== 'bearbeiten') return;
    LW.fuehreAus(ARTEN[feld].befehl, f.block.id);
  }, true);
  E.kontext(function () {
    var id = E.festGewaehlt();
    if (!id || !LW.zustand.doc || LW.zustand.modus !== 'bearbeiten') return [];
    var f = G.finde(id), feld = f ? G.artVon(f.block) : null;
    if (!feld) return [];
    var def = ARTEN[feld];
    return [
      'trenner',
      { text: def.name + ' bearbeiten …', aktion: function () { LW.fuehreAus(def.befehl, id); } },
      { text: def.name + ' löschen', aktion: function () { G.loeschen(def.name + ' löschen', id); } }
    ];
  });

  /* Kleine Bausteine für die Dialoge */
  G.zeile = function (text, feld, klasse) { return ui.el('label', { class: 'lw-gf-zeile' + (klasse ? ' ' + klasse : '') }, [ui.el('span', { text: text }), feld]); };
  G.zahl = function (wert, stellen) { var f = Math.pow(10, stellen == null ? 1 : stellen); return Math.round(wert * f) / f; };
})();

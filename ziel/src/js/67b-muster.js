/* == 67b-muster.js: Mehrere Muster mit Basis, Überschreiben, Lösen, Zurücksetzen (K-09a, K-09b). Besitzer: Kern ==
   Modell (alles ausser doc.master ist neu und optional; ohne diese Felder ändert sich nichts):
     doc.master                = das Muster «standard» (wie bisher: { hintergrund, elemente: [rahmen] })
     doc.muster[id]            = { id, name, basis, hintergrund, elemente } weitere Muster; basis: 'standard' (Vorgabe), id eines anderen Musters oder null (ohne Basis)
     seite.muster              = id des Musters der Seite (fehlt: Standard); seite.ohneMaster blendet wie bisher alle Musterobjekte aus
     rahmen.vonMuster          = id des Musterobjekts, das dieser Rahmen auf der Seite überschreibt (das Musterobjekt entfällt dann auf dieser Seite)
     rahmen.eigen              = Namen der Felder, die auf dieser Seite vom Musterobjekt abweichen; alle anderen folgen dem Musterobjekt
     rahmen.geloest            = true: Der Rahmen folgt dem Musterobjekt nicht mehr (das Musterobjekt bleibt auf dieser Seite trotzdem ausgeblendet)
     seite.musterSeite         = id eines Musters: Seite der Musteransicht (67b-musteransicht.js), nur solange die Ansicht offen ist
   Das Zeichnen übernimmt der Editor (10-editor.js liest doc.master); hier wird LW.editor.rendereSeite umhüllt: für die Dauer des Zeichnens trägt
   doc.master die Musterobjekte der Seite (Kette Basis zuerst), danach steht doc.master wieder wie vorher.
   Schnittstelle: LW.muster.{kette, musterVon, musterElemente, hintergrundWert, hole, ids, name, neu, loeschen, umbenennen, basisSetzen, zuweisen,
   ueberschreiben, loesen, zuruecksetzen, nachfuehren, verfolge, kopien}; LW.musterVon, LW.musterElemente (Kurzformen). == */
(function () {
  'use strict';
  var LW = window.LW, M = LW.muster = {};
  LW.felder.registriereRahmen(['vonMuster', 'eigen', 'geloest']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var STANDARD = 'standard';

  function klon(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function liste(m) { return m && Array.isArray(m.elemente) ? m.elemente : []; }
  function eigenschaft(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* ---------- Lesen ---------- */
  /* Das Muster mit dieser Id (nur lesen; fehlt doc.master, ein leeres Stand-in, das nirgends hängt) */
  M.hole = function (doc, id) {
    if (!doc) return null;
    if (!id || id === STANDARD) return doc.master && typeof doc.master === 'object' ? doc.master : { hintergrund: null, elemente: [] };
    return doc.muster && doc.muster[id] ? doc.muster[id] : null;
  };
  M.ids = function (doc) { return [STANDARD].concat(doc && doc.muster ? Object.keys(doc.muster) : []); };
  M.name = function (doc, id) { return !id || id === STANDARD ? 'Standard' : (doc && doc.muster && doc.muster[id] ? (doc.muster[id].name || id) : id); };
  /* Basis eines Musters: id, oder null (keine). Vorgabe für jedes weitere Muster: das Standardmuster. */
  M.basisVon = function (doc, id) {
    if (!id || id === STANDARD) return null;
    var m = doc && doc.muster && doc.muster[id]; if (!m) return null;
    return m.basis === undefined ? STANDARD : m.basis;
  };
  /* Kette der Muster-Ids, Basis zuerst, das eigene Muster zuletzt. Zyklusschutz: Eine Id kommt höchstens einmal vor, eine fehlende Basis endet die Kette. */
  M.kette = function (doc, id) {
    var out = [], gesehen = {}, k = id || STANDARD;
    while (k && !gesehen[k]) {
      if (k !== STANDARD && !(doc && doc.muster && doc.muster[k])) break;
      gesehen[k] = 1; out.unshift(k);
      k = M.basisVon(doc, k);
    }
    if (!out.length) out = [STANDARD];
    return out;
  };
  /* Kette einer Seite. Seiten der Musteransicht: das Muster, das sie zeigen. */
  M.musterVon = function (doc, seite) {
    if (!seite) return [STANDARD];
    return M.kette(doc, seite.musterSeite || seite.muster);
  };
  /* Musterobjekte, die auf dieser Seite hinter dem Inhalt stehen: Basis zuerst; überschriebene entfallen. Die Seite der Musteransicht zeigt das eigene Muster
     nicht (das sind dort ihre Rahmen), nur die Basis. */
  M.musterElemente = function (doc, seite) {
    if (!doc || !seite || seite.ohneMaster) return [];
    var kette = M.musterVon(doc, seite);
    if (seite.musterSeite) kette = kette.slice(0, -1);
    var weg = {}, out = [];
    (seite.rahmen || []).forEach(function (r) { if (r && r.vonMuster) weg[r.vonMuster] = 1; });
    kette.forEach(function (k) { liste(M.hole(doc, k)).forEach(function (r) { if (r && !weg[r.id]) out.push(r); }); });
    return out;
  };
  /* Hintergrundwert (Rolle oder Farbe) aus der Kette: das nächste Muster von hinten, das einen hat; sonst null */
  M.hintergrundWert = function (doc, seite) {
    var kette = M.musterVon(doc, seite);
    for (var i = kette.length - 1; i >= 0; i--) { var h = M.hole(doc, kette[i]).hintergrund; if (h != null) return h; }
    return null;
  };
  /* Das Musterobjekt mit dieser Id und sein Muster: { rahmen, muster } oder null */
  M.finde = function (doc, elementId) {
    var ids = M.ids(doc);
    for (var i = 0; i < ids.length; i++) {
      var l = liste(M.hole(doc, ids[i]));
      for (var j = 0; j < l.length; j++) if (l[j] && l[j].id === elementId) return { rahmen: l[j], muster: ids[i] };
    }
    return null;
  };
  /* Seiten und Rahmen mit vonMuster: [{ seite, rahmen }] */
  M.kopien = function (doc, seitenIds) {
    var out = [];
    ((doc && doc.seiten) || []).forEach(function (s) {
      if (seitenIds && seitenIds.indexOf(s.id) < 0) return;
      (s.rahmen || []).forEach(function (r) { if (r && r.vonMuster) out.push({ seite: s, rahmen: r }); });
    });
    return out;
  };

  /* ---------- Hilfen für Kopien ---------- */
  var FREMD = { id: 1, vonMuster: 1, eigen: 1, geloest: 1, gruppe: 1, platzhalter: 1 };
  function ohneId(k, w) { return k === 'id' ? undefined : w; }
  function gleich(a, b) { return JSON.stringify(a === undefined ? null : a, ohneId) === JSON.stringify(b === undefined ? null : b, ohneId); }
  function felder(orig, kopie) {
    var m = {}, out = [];
    Object.keys(orig).concat(Object.keys(kopie)).forEach(function (k) { if (!FREMD[k] && !m[k]) { m[k] = 1; out.push(k); } });
    return out;
  }
  function neueBlockIds(bloecke, doc) {
    if (!Array.isArray(bloecke)) return;
    if (LW.dossier && LW.dossier.neueIds) { LW.dossier.neueIds(bloecke, doc); return; }
    bloecke.forEach(function (b) { if (b) b.id = LW.neueId('b'); });
  }
  function istText(r) { return r && Array.isArray(r.bloecke); }
  function setzeFeld(doc, kopie, orig, f) {
    if (orig[f] === undefined) { delete kopie[f]; return; }
    kopie[f] = klon(orig[f]);
    if (f === 'bloecke') neueBlockIds(kopie.bloecke, doc);
  }

  /* ---------- Handlungen (nur innerhalb von LW.aendern) ---------- */
  M.neuId = function () { return LW.neueId('mu'); };
  /* Neues Muster; basis: 'standard' (Vorgabe), eine Id oder null. Rückgabe: die Id. */
  M.neu = function (doc, name, basis) {
    if (!doc.muster || typeof doc.muster !== 'object') doc.muster = {};
    var id = M.neuId();
    doc.muster[id] = { id: id, name: String(name || 'Muster').slice(0, 60), basis: basis === undefined ? STANDARD : basis, hintergrund: null, elemente: [] };
    return id;
  };
  M.umbenennen = function (doc, id, name) {
    if (!doc.muster || !doc.muster[id]) throw new Error('Dieses Muster gibt es nicht.');
    name = String(name || '').trim().slice(0, 60);
    if (!name) throw new Error('Der Name darf nicht leer sein.');
    doc.muster[id].name = name;
  };
  /* Löscht ein Muster. Seiten, die es nutzen, fallen auf das Muster seiner Basis zurück; Muster, die darauf beruhen, erben dessen Basis.
     Kopien von Musterobjekten, die es nicht mehr gibt, werden gewöhnliche Rahmen (nachfuehren). */
  M.loeschen = function (doc, id) {
    if (!id || id === STANDARD || !doc.muster || !doc.muster[id]) throw new Error('Dieses Muster lässt sich nicht löschen.');
    var basis = M.basisVon(doc, id);
    Object.keys(doc.muster).forEach(function (k) { if (k !== id && M.basisVon(doc, k) === id) doc.muster[k].basis = basis; });
    (doc.seiten || []).forEach(function (s) {
      if (s.muster === id) { if (basis && basis !== STANDARD) s.muster = basis; else delete s.muster; }
    });
    delete doc.muster[id];
    if (!Object.keys(doc.muster).length) delete doc.muster;
    M.nachfuehren(doc);
  };
  /* Basis ändern; null = ohne Basis. Ein Zyklus ist nicht erlaubt. */
  M.basisSetzen = function (doc, id, basis) {
    if (!doc.muster || !doc.muster[id]) throw new Error('Dieses Muster gibt es nicht.');
    if (basis === '' || basis === 'ohne') basis = null;
    if (basis && basis !== STANDARD && !doc.muster[basis]) throw new Error('Das Basismuster gibt es nicht.');
    if (basis && M.kette(doc, basis).indexOf(id) >= 0) throw new Error('Ein Muster kann nicht auf sich selbst beruhen.');
    doc.muster[id].basis = basis;
    M.nachfuehren(doc);
  };
  /* Muster auf Seiten anlegen: seiten = Liste von Seiten-Ids; id 'standard' = Muster der Seite entfernen */
  M.zuweisen = function (doc, id, seitenIds) {
    if (id && id !== STANDARD && !(doc.muster && doc.muster[id])) throw new Error('Dieses Muster gibt es nicht.');
    doc.seiten.forEach(function (s) {
      if (seitenIds.indexOf(s.id) < 0 || s.musterSeite) return;
      if (!id || id === STANDARD) delete s.muster; else s.muster = id;
    });
    M.nachfuehren(doc);
  };
  /* Ein Musterobjekt auf der Seite überschreiben: Der Rahmen kommt als Kopie auf die Seite (hinter den Inhalt), das Musterobjekt entfällt dort. Rückgabe: die Kopie. */
  M.ueberschreiben = function (doc, seite, elementId) {
    var o = M.musterElemente(doc, seite).filter(function (r) { return r.id === elementId; })[0];
    if (!o) throw new Error('Dieses Musterobjekt steht auf dieser Seite nicht (mehr).');
    var k = klon(o); k.id = LW.neueId('r'); k.vonMuster = o.id; k.eigen = [];
    if (k.rolle === 'haupt' || k.rolle === 'titel') k.rolle = 'frei';
    delete k.gruppe; delete k.platzhalter;
    if (istText(k)) neueBlockIds(k.bloecke, doc);
    seite.rahmen.unshift(k);
    return k;
  };
  function kopieFinden(seite, rahmenId) {
    var r = (seite.rahmen || []).filter(function (x) { return x.id === rahmenId; })[0];
    if (!r || !r.vonMuster) throw new Error('Dieses Objekt stammt nicht aus einem Muster.');
    return r;
  }
  /* Lösen: Der Rahmen folgt dem Musterobjekt nicht mehr, bleibt aber so, wie er ist */
  M.loesen = function (doc, seite, rahmenId) {
    var r = kopieFinden(seite, rahmenId); r.geloest = true; return r;
  };
  /* Zurücksetzen: alle Felder wieder wie das Musterobjekt, wieder verbunden. Gibt es das Musterobjekt nicht mehr, wird der Rahmen gewöhnlich. */
  M.zuruecksetzen = function (doc, seite, rahmenId) {
    var r = kopieFinden(seite, rahmenId), o = M.finde(doc, r.vonMuster);
    if (!o) { delete r.vonMuster; delete r.eigen; delete r.geloest; return r; }
    felder(o.rahmen, r).forEach(function (f) { setzeFeld(doc, r, o.rahmen, f); });
    r.eigen = []; delete r.geloest;
    return r;
  };

  /* ---------- Nachführen ---------- */
  /* Wurde ein Musterobjekt geändert: In jeder Kopie folgen die Felder ausserhalb von «eigen» nach. Fehlt das Musterobjekt, wird die Kopie gewöhnlich.
     trocken: nichts ändern, nur die Seiten-Ids liefern, die sich änderten. Rückgabe: Seiten-Ids. */
  M.nachfuehren = function (doc, opt) {
    var trocken = !!(opt && opt.trocken), geaendert = [];
    M.kopien(doc, opt && opt.seitenIds).forEach(function (p) {
      var r = p.rahmen, o = M.finde(doc, r.vonMuster), hit = false;
      if (!o) { hit = true; if (!trocken) { delete r.vonMuster; delete r.eigen; delete r.geloest; } }
      else if (!r.geloest) {
        var eigen = Array.isArray(r.eigen) ? r.eigen : [];
        felder(o.rahmen, r).forEach(function (f) {
          if (eigen.indexOf(f) >= 0 || gleich(r[f], o.rahmen[f])) return;
          hit = true; if (!trocken) setzeFeld(doc, r, o.rahmen, f);
        });
      }
      if (hit && geaendert.indexOf(p.seite.id) < 0) geaendert.push(p.seite.id);
    });
    return geaendert;
  };
  /* Hat jemand eine Kopie auf der Seite geändert: Felder, die vom Musterobjekt abweichen und nicht in «eigen» stehen, kommen dazu (sie lösen sich).
     Das Nachführen hält alle anderen Felder gleich, darum ist jede Abweichung eine Änderung an der Kopie. */
  M.verfolge = function (doc, seitenIds, opt) {
    var trocken = !!(opt && opt.trocken), geaendert = [];
    M.kopien(doc, seitenIds).forEach(function (p) {
      var r = p.rahmen, o = M.finde(doc, r.vonMuster); if (!o || r.geloest) return;
      var eigen = Array.isArray(r.eigen) ? r.eigen : [], neu = [];
      felder(o.rahmen, r).forEach(function (f) { if (eigen.indexOf(f) < 0 && !gleich(r[f], o.rahmen[f])) neu.push(f); });
      if (!Array.isArray(r.eigen) || neu.length) {
        if (!trocken) r.eigen = eigen.concat(neu);
        if (geaendert.indexOf(p.seite.id) < 0) geaendert.push(p.seite.id);
      }
    });
    return geaendert;
  };

  /* ---------- Handlungen mit Rückgängig (je ein Schritt) ---------- */
  M.ueberschreibeAuf = function (seitenId, elementId) {
    var r = null;
    var ok = LW.aendern('Musterobjekt überschreiben', function (doc) { r = M.ueberschreiben(doc, LW.seite(seitenId), elementId); }, { seiten: [seitenId] });
    if (ok && r && LW.objekte && LW.objekte.waehle) LW.objekte.waehle([r.id]);
    return ok;
  };
  M.loseAuf = function (seitenId, rahmenId) { return LW.aendern('Vom Muster lösen', function (doc) { M.loesen(doc, LW.seite(seitenId), rahmenId); }, { seiten: [seitenId] }); };
  M.setzeAuf = function (seitenId, rahmenId) { return LW.aendern('Auf Muster zurücksetzen', function (doc) { M.zuruecksetzen(doc, LW.seite(seitenId), rahmenId); }, { seiten: [seitenId] }); };
  function gewaehlteKopien() {
    var O = LW.objekte, sid = O && O.seitenId ? O.seitenId() : null;
    return { sid: sid, rahmen: sid ? O.gewaehlteRahmen().filter(function (r) { return r.vonMuster; }) : [] };
  }
  function ueberDieWahl(titel, tun) {
    var g = gewaehlteKopien();
    if (!g.rahmen.length) { LW.ui.toast('Wähle zuerst ein überschriebenes Musterobjekt auf der Seite. Ein Musterobjekt überschreibst du mit Umschalt+⌘-Klick.', 'hinweis'); return false; }
    return LW.aendern(titel, function (doc) { g.rahmen.forEach(function (r) { tun(doc, LW.seite(g.sid), r.id); }); }, { seiten: [g.sid] });
  }
  function seiteJetzt() { var O = LW.objekte; return LW.seite((O && O.seitenId && O.seitenId()) || LW.zustand.seitenId); }
  if (LW.befehl) {
    LW.befehl('muster.ueberschreiben', { titel: 'Musterobjekt überschreiben', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () {
      var s = seiteJetzt(), l = s ? M.musterElemente(LW.zustand.doc, s) : [];
      if (s && l.length === 1) return M.ueberschreibeAuf(s.id, l[0].id);
      if (LW.befehle['master.dialog']) return LW.fuehreAus('master.dialog');
      return false;
    } });
    LW.befehl('muster.loesen', { titel: 'Vom Muster lösen', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () { return ueberDieWahl('Vom Muster lösen', M.loesen); } });
    LW.befehl('muster.zuruecksetzen', { titel: 'Auf Muster zurücksetzen', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () { return ueberDieWahl('Auf Muster zurücksetzen', M.zuruecksetzen); } });
  }
  /* Umschalt+⌘-Klick (oder Strg) auf ein Musterobjekt überschreibt es, wie in InDesign. Musterobjekte sind nicht anklickbar (pointer-events), darum wird die Stelle in mm gerechnet. */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('mousedown', function (e) {
      if (!(e.shiftKey && (e.metaKey || e.ctrlKey)) || e.button !== 0) return;
      var doc = LW.zustand && LW.zustand.doc, sEl = e.target && e.target.closest ? e.target.closest('#lw-seiten .lw-seite[data-seite]') : null;
      if (!doc || !sEl || LW.zustand.modus !== 'bearbeiten') return;
      var s = LW.seite(sEl.getAttribute('data-seite')); if (!s || s.musterSeite) return;
      var rc = sEl.getBoundingClientRect(), f = rc.width / doc.format.b, x = (e.clientX - rc.left) / f, y = (e.clientY - rc.top) / f, treffer = null;
      M.musterElemente(doc, s).forEach(function (r) { if (x >= r.x && x <= r.x + r.b && y >= r.y && y <= r.y + r.h) treffer = r; });
      if (!treffer) return;
      e.preventDefault(); e.stopPropagation();
      M.ueberschreibeAuf(s.id, treffer.id);
    }, true);
  }

  LW.musterVon = M.musterVon;
  LW.musterElemente = M.musterElemente;

  /* ---------- Einhängen in Zeichnen und Hintergrund ---------- */
  var innen = false;
  function nachfuehrenNachAenderung(d) {
    var doc = LW.zustand && LW.zustand.doc;
    if (innen || !doc || !d || d.verlauf || !LW.aendern) return;
    if (!M.kopien(doc).length) return;
    var kopf = !!d.kopf || !Array.isArray(d.seitenIds);
    var tun = kopf ? M.nachfuehren(doc, { trocken: true }) : M.verfolge(doc, d.seitenIds, { trocken: true });
    if (!tun.length) return;
    innen = true;
    try {
      LW.aendern(kopf ? 'Musterobjekte nachführen' : 'Musterobjekt überschrieben', function (dd) {
        if (kopf) M.nachfuehren(dd); else M.verfolge(dd, d.seitenIds);
      }, { anhaengen: true, seiten: tun });
    } finally { innen = false; }
  }
  if (LW.an) LW.an('doc-geaendert', nachfuehrenNachAenderung);

  /* Hintergrund: Layout vor Muster (Kette) vor Folienstil vor Design vor Weiss (06-modell.js). Ohne Muster der Seite genau wie bisher. */
  var hintergrundAlt = LW.hintergrund;
  if (hintergrundAlt) {
    LW.hintergrund = function (doc, seite) {
      if (doc && seite && (seite.muster || seite.musterSeite)) {
        var l = LW.layoutStil ? LW.layoutStil(doc, seite.layout) : null, h = l ? LW.farbe(doc, l.hintergrund, null) : null;
        if (h) return h;
        var w = M.hintergrundWert(doc, seite);
        if (w != null) { var f = LW.farbe(doc, w, null); if (f) return f; }
      }
      return hintergrundAlt.apply(this, arguments);
    };
  }
  /* Medien und Format: die Muster zählen mit */
  var medienAlt = LW.medienIds;
  if (medienAlt) {
    LW.medienIds = function (doc) {
      var ids = medienAlt.apply(this, arguments), m = {};
      ids.forEach(function (i) { m[i] = 1; });
      Object.keys((doc && doc.muster) || {}).forEach(function (k) {
        liste(doc.muster[k]).forEach(function (r) {
          if (r.medienId) m[r.medienId] = 1;
          if (r.posterId) m[r.posterId] = 1;
          (r.bloecke || []).forEach(function (b) { if (b && b.medienId) m[b.medienId] = 1; });
        });
      });
      return Object.keys(m);
    };
  }
  var formatAlt = LW.formatSetzen;
  if (formatAlt) {
    LW.formatSetzen = function (doc, b, h) {
      var fx = +b / doc.format.b, fy = +h / doc.format.h;
      formatAlt.apply(this, arguments);
      Object.keys(doc.muster || {}).forEach(function (k) {
        liste(doc.muster[k]).forEach(function (r) {
          r.x = LW.rund(r.x * fx); r.y = LW.rund(r.y * fy); r.b = LW.rund(r.b * fx); r.h = LW.rund(r.h * fy);
        });
      });
    };
  }
  var E = LW.editor;
  if (E && E.rendereSeite) {
    var zeichneAlt = E.rendereSeite;
    E.rendereSeite = function (seite, opt) {
      var doc = (opt && opt.doc) || LW.zustand.doc;
      var braucht = doc && seite && (seite.musterSeite || seite.muster || (seite.rahmen || []).some(function (r) { return r && r.vonMuster; }));
      if (!braucht || Object.isFrozen(doc)) return zeichneAlt.apply(this, arguments);
      var hatte = eigenschaft(doc, 'master'), alt = doc.master;
      doc.master = { hintergrund: alt && alt.hintergrund != null ? alt.hintergrund : null, elemente: M.musterElemente(doc, seite) };
      try { return zeichneAlt.apply(this, arguments); }
      finally { if (hatte) doc.master = alt; else delete doc.master; }
    };
  }
})();

/* == 13f-ebenen.js: Ebenen (K-08a, K-08b). Eine Ebene ist eine Schicht über alle Seiten des Dokuments (InDesign, PowerPoint-Auswahlbereich).
   Daten: doc.ebenen = [ { id, name, sichtbar, gesperrt, druck } ] (hinten zuerst), rahmen.ebene = Id, rahmen.verborgen = true (einzelnes Objekt ausgeblendet).
   Ohne doc.ebenen gilt eine gedachte Ebene «Ebene 1»: Es wird nichts ins Dokument geschrieben, das Dokument bleibt v2 und sieht aus wie bisher.
   Erst «Ebene hinzufügen» legt doc.ebenen an; dann (und bei verborgenen Objekten) verlangt LW.braucheV3 (06b-story.js) die Modellversion 3.
   Zeichenfolge: erst nach Ebene (hinten zuerst), innerhalb der Ebene nach Stapelfolge in seite.rahmen. Fehlt rahmen.ebene (oder ist sie unbekannt), gilt die
   Standardebene: die Ebene «e_1», sonst die unterste. So bleibt die Zuordnung auch nach dem Umordnen der Ebenen stabil.
   Ausgeblendet = unsichtbar und nicht anklickbar (der Rahmen bleibt im DOM, damit der Textfluss weiter misst). Gesperrte Ebene = nicht anklickbar, nicht
   verschiebbar (L.gesperrt aus 13-objekte.js wird hier zur Laufzeit erweitert, die Datei selbst bleibt unberührt).
   K-08b: LW.ebenen.ausgabe(doc[, rahmen]) für die Exporte (sichtbar und druckbar); der Einbau in die Exporte gehört zu X-01/X-02.
   Druckbar aus: Ebene bleibt im Editor sichtbar, fehlt in @media print und im PDF (40-export-pdf.js misst über rendereSeite in .lw-pdf-mess; CSS 13f-ebenen.css). == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.ebenen = {};
  LW.felder.registriereRahmen(['ebene', 'verborgen']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var aktivId = null;   // Ziel für neue Objekte (nur im Speicher)

  function hat(doc) { return !!(doc && Array.isArray(doc.ebenen) && doc.ebenen.length); }
  function neueEbene(id, name) { return { id: id, name: name, sichtbar: true, gesperrt: false, druck: true }; }
  function kopieOhneDoc(o) { var k = {}; Object.keys(o).forEach(function (n) { k[n] = o[n]; }); return k; }

  /* ---------- Lesen ---------- */
  E.hat = hat;
  E.liste = function (doc) { return hat(doc) ? doc.ebenen : [{ id: 'e_1', name: 'Ebene 1', sichtbar: true, gesperrt: false, druck: true, implizit: true }]; };
  E.standardIndex = function (doc) {
    if (!hat(doc)) return 0;
    for (var i = 0; i < doc.ebenen.length; i++) if (doc.ebenen[i].id === 'e_1') return i;
    return 0;
  };
  E.index = function (doc, r) {
    if (!hat(doc)) return 0;
    if (r && r.ebene) for (var i = 0; i < doc.ebenen.length; i++) if (doc.ebenen[i].id === r.ebene) return i;
    return E.standardIndex(doc);
  };
  E.von = function (doc, r) { return E.liste(doc)[E.index(doc, r)]; };
  /* Rahmen einer Seite in Zeichenfolge (Kopie; ohne Ebenen ist es seite.rahmen selbst) */
  E.zeichenfolge = function (doc, seite) {
    var a = (seite && seite.rahmen) || [];
    if (!hat(doc) || a.length < 2) return a;
    var eimer = doc.ebenen.map(function () { return []; });
    a.forEach(function (r) { eimer[E.index(doc, r)].push(r); });
    return [].concat.apply([], eimer);
  };
  E.sichtbar = function (doc, r) { return !(r && r.verborgen) && E.von(doc, r).sichtbar !== false; };
  E.gesperrt = function (doc, r) { return hat(doc) && E.von(doc, r).gesperrt === true; };
  E.braucheV3 = function (doc) {
    if (hat(doc)) return true;
    return !!(doc && (doc.seiten || []).some(function (s) { return (s.rahmen || []).some(function (r) { return r && r.verborgen; }); }));
  };
  /* K-08b: ohne Rahmen: Kopie des Dokuments, in der nur sichtbare und druckbare Rahmen in Zeichenfolge stehen (ohne Ebenen und ohne verborgene Objekte
     das Dokument selbst); mit Rahmen: true/false für diesen Rahmen. Texte verketteter Stories bleiben in doc.stories (der Fluss ist Sache der Exporte). */
  E.ausgabe = function (doc, r) {
    if (r) return !r.verborgen && E.von(doc, r).sichtbar !== false && E.von(doc, r).druck !== false;
    if (!E.braucheV3(doc)) return doc;
    var k = kopieOhneDoc(doc);
    k.seiten = (doc.seiten || []).map(function (s) {
      var c = kopieOhneDoc(s);
      c.rahmen = E.zeichenfolge(doc, s).filter(function (x) { return E.ausgabe(doc, x); });
      return c;
    });
    return k;
  };
  E.aktiv = function (doc) {
    var l = E.liste(doc);
    for (var i = 0; i < l.length; i++) if (l[i].id === aktivId) return l[i].id;
    return l[E.standardIndex(doc)].id;
  };
  E.setzeAktiv = function (id) { aktivId = id; LW.melde('ebenen-aktiv', { id: id }); };

  /* ---------- Anzeige: wird von 10-editor.js (rendereSeite) für jeden Rahmen der Seite aufgerufen ---------- */
  E.markiere = function (m, r, doc) {
    var ebenen = hat(doc);
    if (!ebenen && !r.verborgen) return;
    var eb = E.von(doc, r);
    if (ebenen) m.setAttribute('data-ebene', eb.id);
    if (r.verborgen || eb.sichtbar === false) {
      m.style.visibility = 'hidden'; m.style.pointerEvents = 'none';
      m.setAttribute('data-ebene-aus', '1'); m.setAttribute('aria-hidden', 'true');
    } else if (ebenen && eb.gesperrt === true) {
      m.style.pointerEvents = 'none'; m.setAttribute('data-ebene-zu', '1');
    }
    if (ebenen && eb.druck === false) m.setAttribute('data-ebene-druck', 'aus');
  };

  /* ---------- Ändern (alles über LW.aendern: ein Schritt, ⌘Z) ---------- */
  function aend(titel, fn, opt) { return LW.aendern(titel, fn, opt || { seiten: [] }); }
  function alleRahmen(doc, fn) { (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { fn(r, s); }); }); }
  function finde(doc, id) {
    var l = doc.ebenen || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return i;
    return -1;
  }
  E.neu = function () {
    var doc = LW.zustand.doc; if (!doc) return false;
    var neuId = LW.neueId('e'), obenDrauf = hat(doc) ? finde(doc, E.aktiv(doc)) + 1 : 1;
    var ok = aend('Ebene hinzufügen', function (d) {
      if (!hat(d)) d.ebenen = [neueEbene('e_1', 'Ebene 1')];
      var n = 0; d.ebenen.forEach(function (e) { var m = /^Ebene (\d+)$/.exec(e.name || ''); if (m) n = Math.max(n, +m[1]); });
      d.ebenen.splice(Math.min(obenDrauf, d.ebenen.length), 0, neueEbene(neuId, 'Ebene ' + (Math.max(n, d.ebenen.length) + 1)));
    });
    if (ok) E.setzeAktiv(neuId);
    return ok;
  };
  E.umbenennen = function (id, name) {
    name = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    var doc = LW.zustand.doc;
    if (!hat(doc) || !name || finde(doc, id) < 0 || doc.ebenen[finde(doc, id)].name === name) return false;
    return aend('Ebene umbenennen', function (d) { d.ebenen[finde(d, id)].name = name; });
  };
  E.setze = function (id, feld, wert, titel) {
    var doc = LW.zustand.doc;
    if (!hat(doc) || finde(doc, id) < 0 || (doc.ebenen[finde(doc, id)][feld] === true) === !!wert && doc.ebenen[finde(doc, id)][feld] !== undefined) return false;
    return aend(titel, function (d) { d.ebenen[finde(d, id)][feld] = !!wert; });
  };
  E.setzeSichtbar = function (id, wert) { return E.setze(id, 'sichtbar', wert, wert ? 'Ebene einblenden' : 'Ebene ausblenden'); };
  E.setzeGesperrt = function (id, wert) { return E.setze(id, 'gesperrt', wert, wert ? 'Ebene sperren' : 'Ebene entsperren'); };
  E.setzeDruck = function (id, wert) { return E.setze(id, 'druck', wert, wert ? 'Ebene druckbar' : 'Ebene nicht druckbar'); };
  E.verschiebe = function (id, richtung) {   // richtung +1 = nach vorn (weiter oben), -1 = nach hinten
    var doc = LW.zustand.doc, i = hat(doc) ? finde(doc, id) : -1, j = i + richtung;
    if (i < 0 || j < 0 || j >= doc.ebenen.length) return false;
    return aend(richtung > 0 ? 'Ebene nach vorn' : 'Ebene nach hinten', function (d) {
      var e = d.ebenen.splice(i, 1)[0]; d.ebenen.splice(j, 0, e);
    });
  };
  /* Ebene löschen (David, 28.11.): Die Objekte der Ebene (auch die ohne Eintrag) werden MITGELÖSCHT, in einem Schritt (⌘Z holt Ebene und Objekte zurück).
     Ausnahme: Textfluss-Rahmen (Rolle «haupt», Rahmen einer verketteten Story) dürfen nicht gelöscht werden; sie wandern auf die Ebene darunter
     (die unterste: darüber). Bleibt eine einzige, unveränderte Ebene übrig, entfällt doc.ebenen ganz: das Dokument ist wieder v2. */
  function geschuetzt(doc, r) { return !!(r && (r.rolle === 'haupt' || (LW.story && LW.story.ist(doc, r)))); }
  function zielEbene(doc, i) { return doc.ebenen[i > 0 ? i - 1 : 1]; }
  /* Was löschen würde: { name, weg: Anzahl, bleiben: Anzahl der geschützten Rahmen, ziel: Name der Zielebene } oder null */
  E.loeschVorschau = function (id) {
    var doc = LW.zustand.doc, i = hat(doc) ? finde(doc, id) : -1;
    if (i < 0 || doc.ebenen.length < 2) return null;
    var weg = 0, bleiben = 0;
    alleRahmen(doc, function (r) { if (E.von(doc, r).id === id) { if (geschuetzt(doc, r)) bleiben++; else weg++; } });
    return { name: doc.ebenen[i].name, weg: weg, bleiben: bleiben, ziel: zielEbene(doc, i).name };
  };
  E.loesche = function (id) {
    var doc = LW.zustand.doc, i = hat(doc) ? finde(doc, id) : -1;
    if (i < 0) return false;
    if (doc.ebenen.length < 2) return false;
    var O = LW.objekte, gew = O && O.gewaehlt ? O.gewaehlt() : [], geloescht = [];
    var ok = aend('Ebene löschen', function (d) {
      var ziel = zielEbene(d, i).id;
      (d.seiten || []).forEach(function (s) {
        var vorher = (s.rahmen || []).length;
        s.rahmen = (s.rahmen || []).filter(function (r) {
          if (E.von(d, r).id !== id) return true;
          if (geschuetzt(d, r)) { r.ebene = ziel; return true; }
          geloescht.push(r.id); return false;
        });
        if (s.rahmen.length !== vorher && O && O.logik && O.logik.bereinige) O.logik.bereinige(s);
      });
      if (geloescht.length && LW.dossier && LW.dossier.raeumeFussnoten) LW.dossier.raeumeFussnoten(d);
      d.ebenen.splice(i, 1);
      var rest = d.ebenen[0];
      if (d.ebenen.length === 1 && rest.sichtbar !== false && !rest.gesperrt && rest.druck !== false) {
        delete d.ebenen; alleRahmen(d, function (r) { delete r.ebene; });
      } else { var std = d.ebenen[E.standardIndex(d)].id; alleRahmen(d, function (r) { if (r.ebene === std) delete r.ebene; }); }
    }, {});   // alle Seiten in den Schritt (die aend()-Vorgabe {seiten: []} nähme keine Seite ins Rückgängig auf)
    if (ok && O && O.waehle && gew.some(function (x) { return geloescht.indexOf(x) >= 0; })) O.waehle([]);
    return ok;
  };
  /* Mit Rückfrage (vorhandener Dialog LW.ui.frage, wie beim Löschen von Seiten im Textfluss). Gibt true zurück, wenn gefragt wird. */
  E.loescheMitFrage = function (id) {
    var v = E.loeschVorschau(id), doc = LW.zustand.doc, ui = LW.ui;
    if (!v) return false;
    var text = 'Die Ebene «' + v.name + '» wird gelöscht, mit ' + (v.weg === 1 ? 'ihrem 1 Objekt' : v.weg === 0 ? 'keinem Objekt' : 'ihren ' + v.weg + ' Objekten') + '.';
    if (v.bleiben) text += ' ' + (v.bleiben === 1 ? 'Ein Rahmen des Textflusses (Haupttext oder verkettet) bleibt erhalten und wandert' : v.bleiben + ' Rahmen des Textflusses (Haupttext oder verkettet) bleiben erhalten und wandern') + ' auf die Ebene «' + v.ziel + '».';
    text += ' Mit ⌘Z holst du alles zurück.';
    ui.frage('Ebene löschen?', text, 'Löschen', 'sperre').then(function (ja) {
      if (!ja || LW.zustand.doc !== doc) return;
      if (E.loesche(id) && ui.geloescht) ui.geloescht('Ebene «' + v.name + '» gelöscht.');
    });
    return true;
  };
  /* Rahmen (mit allen Gruppenmitgliedern) auf eine Ebene legen; Standardebene = Feld entfernen. Aufruf innerhalb von LW.aendern. */
  E.legeAuf = function (doc, rahmenListe, id) {
    if (!hat(doc) || finde(doc, id) < 0) return 0;
    var std = doc.ebenen[E.standardIndex(doc)].id, n = 0, gesetzt = {};
    var L = LW.objekte && LW.objekte.logik;
    rahmenListe.forEach(function (r) {
      var f = LW.objekte && LW.objekte.finde ? LW.objekte.finde(r.id, doc) : null, mitglieder = [r];
      if (f && r.gruppe && L && L.mitGruppen) mitglieder = L.mitGruppen(f.seite, [r.id]).map(function (x) { var g = LW.objekte.finde(x, doc); return g && g.rahmen; }).filter(Boolean);
      mitglieder.forEach(function (m) {
        if (gesetzt[m.id]) return; gesetzt[m.id] = 1;
        if (id === std) delete m.ebene; else m.ebene = id; n++;
      });
    });
    return n;
  };
  E.auswahlHierher = function (id) {
    var O = LW.objekte, doc = LW.zustand.doc;
    var sel = O && O.gewaehlt ? O.gewaehlt() : [];
    if (!hat(doc) || !sel.length || finde(doc, id) < 0) return false;
    var seiten = [];
    sel.forEach(function (rid) { var f = O.finde(rid); if (f && seiten.indexOf(f.seite.id) < 0) seiten.push(f.seite.id); });
    return aend('Auswahl auf Ebene legen', function (d) {
      E.legeAuf(d, sel.map(function (rid) { var f = O.finde(rid, d); return f && f.rahmen; }).filter(Boolean), id);
    }, { seiten: seiten });
  };

  /* ---------- Einhängen in 13-objekte.js (zur Laufzeit; die Datei selbst bleibt unberührt) ---------- */
  var O = LW.objekte;
  if (O && O.logik && O.logik.gesperrt) {
    var gesperrtAlt = O.logik.gesperrt;   // «gesperrt» gilt auch für Objekte auf einer gesperrten Ebene: nicht verschiebbar, nicht änderbar
    O.logik.gesperrt = function (r) {
      if (gesperrtAlt(r)) return true;
      var d = LW.zustand && LW.zustand.doc;
      return !!(r && d && hat(d) && E.gesperrt(d, r));
    };
  }
  if (O && O.einfuegen) {
    var einfuegenAlt = O.einfuegen;   // neue Objekte kommen auf die aktive Ebene (die Standardebene lässt das Feld weg)
    O.einfuegen = function (rahmen, opt) {
      var d = LW.zustand && LW.zustand.doc;
      if (rahmen && d && hat(d) && !rahmen.ebene) {
        var a = E.aktiv(d);
        if (a !== d.ebenen[E.standardIndex(d)].id) rahmen.ebene = a;
      }
      return einfuegenAlt.apply(this, arguments);
    };
  }
  LW.an('doc-geladen', function () { aktivId = null; });

  /* ---------- Befehle ---------- */
  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    return (LW.gesperrt && LW.gesperrt()) || true;
  }
  function idAus(arg) { return arg && arg.id ? arg.id : (typeof arg === 'string' ? arg : E.aktiv(LW.zustand.doc)); }
  LW.befehl('ebene.neu', { titel: 'Ebene hinzufügen', aktiv: grund, ausfuehren: function () { return E.neu(); } });
  LW.befehl('ebene.umbenennen', { titel: 'Ebene umbenennen', aktiv: grund, ausfuehren: function (a) { return a && a.name ? E.umbenennen(idAus(a), a.name) : false; } });
  LW.befehl('ebene.loeschen', { titel: 'Ebene löschen', aktiv: function () {
      var g = grund(); if (g !== true) return g;
      return E.liste(LW.zustand.doc).length > 1 ? true : 'Mindestens eine Ebene bleibt.';
    }, ausfuehren: function (a) { return E.loescheMitFrage(idAus(a)); } });
  LW.befehl('ebene.hoch', { titel: 'Ebene nach vorn', aktiv: grund, ausfuehren: function (a) { return E.verschiebe(idAus(a), 1); } });
  LW.befehl('ebene.runter', { titel: 'Ebene nach hinten', aktiv: grund, ausfuehren: function (a) { return E.verschiebe(idAus(a), -1); } });
  LW.befehl('ebene.sichtbar', { titel: 'Ebene ein- oder ausblenden', aktiv: grund, ausfuehren: function (a) {
    var id = idAus(a), e = E.liste(LW.zustand.doc)[finde(LW.zustand.doc, id)];
    return E.setzeSichtbar(id, a && a.wert != null ? !!a.wert : !(e && e.sichtbar !== false));
  } });
  LW.befehl('ebene.sperren', { titel: 'Ebene sperren oder entsperren', aktiv: grund, ausfuehren: function (a) {
    var id = idAus(a), e = E.liste(LW.zustand.doc)[finde(LW.zustand.doc, id)];
    return E.setzeGesperrt(id, a && a.wert != null ? !!a.wert : !(e && e.gesperrt));
  } });
  LW.befehl('ebene.druck', { titel: 'Ebene druckbar oder nicht druckbar', aktiv: grund, ausfuehren: function (a) {
    var id = idAus(a), e = E.liste(LW.zustand.doc)[finde(LW.zustand.doc, id)];
    return E.setzeDruck(id, a && a.wert != null ? !!a.wert : !(e && e.druck !== false));
  } });
  LW.befehl('ebene.auswahl-hierher', { titel: 'Auswahl auf diese Ebene legen', aktiv: function () {
      var g = grund(); if (g !== true) return g;
      if (!hat(LW.zustand.doc)) return 'Lege zuerst eine zweite Ebene an.';
      return (LW.objekte && LW.objekte.gewaehlt && LW.objekte.gewaehlt().length) ? true : 'Wähle zuerst ein Objekt.';
    }, ausfuehren: function (a) { return E.auswahlHierher(idAus(a)); } });
})();

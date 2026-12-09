/* == 69-seitenvorlagen.js: Seitenvorlagen (16), Querformat (Seite drehen), Schrift Century Gothic. Besitzer: Paket V ==
   Herkunft: Basic Skills Studio, web/ui/seiteneinrichtung.js (Ausrichtung hoch/quer), web/zeichnen/seite.js und web/ui/seitenliste.js
   (die 16 Seitenvorlagen und ihre Namen), web/daten/formatvorlagen.json (Schriftname Century Gothic); Davids eigener Code, angepasst:
   kein ES-Modul, kein Studio-Datenmodell. Der Aufbau jeder Vorlage ist eigene Arbeit (Daten in 69-seitenvorlagen-daten.js).
   Befehle:
     seitenvorlage.zeigen   Dialog mit der Liste der 16 Vorlagen: «Neue Seite» (nach der aktuellen) oder «Seite zurücksetzen» (ersetzt den Inhalt
                            der aktuellen Seite; die Notizen der Lehrperson bleiben). Je ein Rückgängig-Schritt.
     seite.quer             Dokument zwischen Hochformat und Querformat drehen (Argument 'quer' oder 'hoch' setzt gezielt). Ein Rückgängig-Schritt.
   Querformat gilt für das ganze Dokument (doc.format { b, h } tauscht), nicht je Seite: Editor, Vorschau und alle Exporte lesen nur doc.format.
   Rahmen: Der Haupttext-Rahmen folgt den Rändern (LW.raenderAnwenden). Alle anderen Rahmen behalten ihre Grösse, ihre Lage wird im Verhältnis der
   Seite umgerechnet und danach in den Satzspiegel geschoben (lag der Rahmen vorher im Satzspiegel) oder in die Seite; ist er grösser als die Fläche, wird er gekürzt.
   Schrift: Century Gothic als Name einer Formatvorlage (doc.vorlagen[id].schrift). Im Artefakt zeichnet 69-seitenvorlagen.css dafür die mitgelieferte freie
   Schrift Inter (kein local()), das PDF nimmt immer Inter, im Word-Export steht nur der Name «Century Gothic». Es wird nichts eingebettet.
   Nur im Modus «Bearbeiten», nicht bei geschütztem Dokument (LW.gesperrt()), nur für Dokumente (nicht Präsentationen). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var SV = LW.seitenvorlagen = {};

  function daten() { return (LW.seitenvorlagenDaten && LW.seitenvorlagenDaten.vorlagen) || []; }
  SV.liste = function () { return daten().map(function (v) { return { id: v.id, name: v.name, beschreibung: v.beschreibung }; }); };
  SV.vorlage = function (id) { var l = daten(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };

  function grundDokument() {
    var g = LW.gesperrt(); if (g) return g;
    if (LW.zustand.doc.art !== 'dokument') return 'Das gibt es nur bei Dokumenten. Folien haben Layouts und sind schon quer.';
    return true;
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function rund(z) { return Math.round(z * 100) / 100; }
  function klemme(z, a, b) { return Math.max(a, Math.min(z, Math.max(a, b))); }

  /* ---------- Seite aus einer Vorlage bauen (nur innerhalb von LW.aendern aufrufen) ---------- */
  function baueBlock(t, doc) {
    var b;
    if (t.typ === 'kasten') {
      if (LW.kasten && LW.kasten.art(t.art)) {
        b = LW.kasten.neu(t.art);
        b.text = esc(t.text);
        if (t.titel) b.titel = esc(t.titel);
        if (Array.isArray(b.eintraege) && t.eintraege) b.eintraege = t.eintraege.map(function (x) { return { titel: esc(x.titel), text: esc(x.text) }; });
        return b;
      }
      return LW.neuerBlock('hinweis', esc(t.text || t.art));   // ohne den Baustein Kasten
    }
    if (t.typ === 'tabelle') {
      b = { id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: t.kopf ? 1 : 0, spalten: t.spalten.slice(), zeilen: t.zeilen.map(function (z) {
        return z.map(function (c) { return { html: esc(c), cs: 1, rs: 1 }; }); }) };
      return b;
    }
    if (t.typ === 'feld') { b = LW.neuesFeld(t.art, t.beschriftung, doc); if (t.zeilen && b.art === 'mehrzeilig') b.zeilen = t.zeilen; return b; }
    if (t.typ === 'verzeichnis') return LW.dossier.neuesVerzeichnis(t.art);
    b = LW.neuerBlock(t.vorlage || 'standard', esc(t.html));
    if (t.liste) b.liste = { art: t.liste === 'nummer' ? 'nummer' : 'punkt', ebene: 0 };
    return b;
  }
  /* Neue Seite im Format des Dokuments mit dem Aufbau der Vorlage; die Feldnamen sind im Dokument eindeutig (einmalig pro Aufruf). */
  SV.baue = function (doc, id) {
    var v = SV.vorlage(id); if (!v) throw new Error('Diese Seitenvorlage gibt es nicht.');
    var s = LW.neueSeite(doc, 'text'), haupt = s.rahmen[0], extra = [], rest = [];
    haupt.bloecke = [];
    if (v.fassung) s.fassung = v.fassung;   // z. B. die Vorlage «Lösung»: nur für die Lehrperson
    // Felder der neuen Seite zählen für die eindeutigen Feldnamen mit
    var hilf = { seiten: doc.seiten.concat([s]) }; Object.keys(doc).forEach(function (k) { if (!(k in hilf)) hilf[k] = doc[k]; });
    v.aufbau.forEach(function (t) {
      if (t.typ === 'rahmen') {
        var h = t.hoehe, a = doc.raender;
        var r = LW.neuerRahmen(a.l, rund(doc.format.h - a.u - h), rund(doc.format.b - a.l - a.r), h, t.bloecke.map(function (x) { return baueBlock(x, hilf); }));
        extra.push(r); rest.push(h); return;
      }
      haupt.bloecke.push(baueBlock(t, hilf));
    });
    var last = haupt.bloecke[haupt.bloecke.length - 1];
    if (!last || last.typ !== 'absatz') haupt.bloecke.push(LW.neuerBlock('standard'));
    rest.forEach(function (h) { haupt.h = rund(Math.max(20, haupt.h - h - 4)); });
    extra.forEach(function (r) { s.rahmen.push(r); });
    return s;
  };

  /* Neue Seite nach der aktuellen (modus 'neu') oder aktuelle Seite zurücksetzen (modus 'zuruecksetzen'). Gibt die Seiten-Id zurück oder null. */
  SV.anwenden = function (id, modus) {
    var g = grundDokument(); if (g !== true) { ui.toast(g, 'hinweis'); return null; }
    if (!SV.vorlage(id)) { ui.toast('Diese Seitenvorlage gibt es nicht.', 'fehler'); return null; }
    var name = SV.vorlage(id).name, zielId = null, aktuell = LW.zustand.seitenId;
    var ok = LW.aendern(modus === 'zuruecksetzen' ? 'Seite zurücksetzen: ' + name : 'Neue Seite: ' + name, function (doc) {
      var i = LW.seitenNr(aktuell), neu = SV.baue(doc, id);
      if (modus === 'zuruecksetzen') {
        if (i < 0) throw new Error('Die Seite gibt es nicht mehr.');
        var alt = doc.seiten[i];
        neu.id = alt.id; neu.notizen = alt.notizen || ''; if (alt.fassung && !neu.fassung) neu.fassung = alt.fassung;   // die Notizen gehören der Lehrperson und bleiben
        doc.seiten[i] = neu;
        if (LW.dossier && LW.dossier.raeumeFussnoten) LW.dossier.raeumeFussnoten(doc);
      } else {
        doc.seiten.splice(i < 0 ? doc.seiten.length : i + 1, 0, neu);
      }
      zielId = neu.id;
    });
    if (!ok || !zielId) return null;
    E.zeige(zielId);
    return zielId;
  };

  /* ---------- Dialog ---------- */
  LW.befehl('seitenvorlage.zeigen', { titel: 'Seitenvorlage wählen', kuerzel: null,
    aktiv: function () { if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.'; return grundDokument(); },
    ausfuehren: function () {
      var gewaehlt = daten()[0].id, name = 'lw-sv-' + LW.neueId('g');
      var box = el('div', { class: 'lw-sv-liste', role: 'radiogroup', 'aria-label': 'Seitenvorlagen' });
      daten().forEach(function (v, i) {
        var r = el('input', { type: 'radio', name: name, value: v.id, id: name + '-' + v.id, data: { vorlage: v.id } });
        if (i === 0) r.checked = true;
        r.addEventListener('change', function () { gewaehlt = v.id; });
        box.appendChild(el('label', { class: 'lw-sv-eintrag', for: name + '-' + v.id }, [r,
          el('span', { class: 'lw-sv-name', text: v.name }), el('span', { class: 'lw-sv-text lw-text-leise', text: v.beschreibung })]));
      });
      var seiteNr = LW.seitenNr(LW.zustand.seitenId) + 1;
      var dlg = ui.dialog({ titel: 'Seitenvorlage', breite: 560, klasse: 'lw-dialog--vorlagen',
        inhalt: el('div', {}, [el('p', { text: 'Wähle eine Vorlage. Sie legt eine neue Seite nach Seite ' + seiteNr + ' an, oder sie ersetzt den Inhalt von Seite ' + seiteNr + '. Beides kannst du rückgängig machen.' }), box]),
        knoepfe: [{ text: 'Abbrechen', art: 'ghost' },
          { text: 'Seite ' + seiteNr + ' zurücksetzen', art: 'ghost', id: 'zuruecksetzen', aktion: function () { SV.anwenden(gewaehlt, 'zuruecksetzen'); } },
          { text: 'Neue Seite', art: 'haupt', id: 'neu', aktion: function () { SV.anwenden(gewaehlt, 'neu'); } }] });
      var erste = dlg && dlg.el && dlg.el.querySelector('input[type=radio]'); if (erste) erste.focus();
      return true;
    } });

  /* ---------- Querformat ---------- */
  /* Dokument drehen (nur innerhalb von LW.aendern). Rahmen siehe Kopfkommentar. */
  SV.drehe = function (doc) {
    var b0 = doc.format.b, h0 = doc.format.h, b1 = h0, h1 = b0, fx = b1 / b0, fy = h1 / h0, ra = doc.raender;
    var alt = { x0: ra.l, y0: ra.o, x1: b0 - ra.r, y1: h0 - ra.u }, neu = { x0: ra.l, y0: ra.o, x1: b1 - ra.r, y1: h1 - ra.u }, seite = { x0: 0, y0: 0, x1: b1, y1: h1 };
    function um(r) {
      if (!r || r.x == null) return;
      var innen = r.x >= alt.x0 - 0.01 && r.y >= alt.y0 - 0.01 && r.x + r.b <= alt.x1 + 0.01 && r.y + r.h <= alt.y1 + 0.01;
      var A = innen ? neu : seite;
      var nurBild = r.typ === 'bild' || (Array.isArray(r.bloecke) && r.bloecke.length && r.bloecke.every(function (x) { return x && x.typ === 'bild'; }));
      if (nurBild) { var f = Math.min(1, (A.x1 - A.x0) / r.b, (A.y1 - A.y0) / r.h); r.b = rund(r.b * f); r.h = rund(r.h * f); }   // Bilder nur im gleichen Verhältnis verkleinern
      else { r.b = rund(Math.min(r.b, A.x1 - A.x0)); r.h = rund(Math.min(r.h, A.y1 - A.y0)); }
      r.x = rund(klemme(r.x * fx, A.x0, A.x1 - r.b)); r.y = rund(klemme(r.y * fy, A.y0, A.y1 - r.h));
    }
    doc.seiten.forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (r.rolle !== 'haupt') um(r); }); });
    if (doc.master) (doc.master.elemente || []).forEach(um);
    doc.format.b = rund(b1); doc.format.h = rund(h1);
    LW.raenderAnwenden(doc);
  };
  /* Abschnitt der aktuellen Seite, wenn das Dokument mehrere Abschnitte hat (sonst -1: das ganze Dokument). */
  function abschnittNr(doc) {
    if (!doc || !LW.abschnitte || LW.abschnitte(doc).length < 2) return -1;
    var si = LW.seitenNr(LW.zustand.seitenId);
    return si < 0 ? -1 : (LW.abschnittJeSeite(doc)[si] || 0);
  }
  SV.istQuer = function (doc) {
    doc = doc || LW.zustand.doc; if (!doc) return false;
    var nr = abschnittNr(doc);
    return nr >= 0 ? LW.abschnittAusrichtung(doc, nr) === 'quer' : doc.format.b > doc.format.h;
  };
  LW.befehl('seite.quer', { titel: 'Seite drehen (Querformat und Hochformat)', gedrueckt: function () { return SV.istQuer(); },
    aktiv: function () { if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.'; return grundDokument(); },
    ausfuehren: function (ziel) {
      var quer = SV.istQuer(), nr = abschnittNr(LW.zustand.doc), mehr = nr >= 0;
      if (ziel === 'quer' || ziel === 'hoch') {
        if ((ziel === 'quer') === quer) { ui.toast((mehr ? 'Dieser Abschnitt' : 'Das Dokument') + ' steht schon im ' + (quer ? 'Querformat' : 'Hochformat') + '.', 'hinweis'); return false; }
      }
      var neu = quer ? 'hoch' : 'quer';
      /* Mehrere Abschnitte: nur der Abschnitt der aktuellen Seite (wie das Panel «Seitenformat», K-13d) */
      if (mehr) {
        var ok2 = LW.aendern(quer ? 'Hochformat (Abschnitt)' : 'Querformat (Abschnitt)', function (doc) {
          if (nr > 0) {
            var an = LW.abschnittAngaben(doc, nr);
            if (an) { an.ausrichtung = neu; LW.raenderAnwenden(doc); return; }
          } else {
            var a1 = LW.abschnittAngaben(doc, 1);   // Abschnitt 1 zeigt das Dokumentformat: Abschnitt 2 behält sein bisheriges Format, dann das Dokument drehen
            if (a1) { if (!LW.abschnittHatAusrichtung(doc, 1)) a1.ausrichtung = LW.abschnittAusrichtung(doc, 1); SV.drehe(doc); return; }
          }
          SV.drehe(doc);   // Abschnitt ohne Marke im Text (Seriendruck): das ganze Dokument wie bisher
        });
        if (ok2) {
          if (E.einpassen) E.einpassen();
          ui.toast('Dieser Abschnitt steht jetzt im ' + (neu === 'quer' ? 'Querformat' : 'Hochformat') + '. Mit ⌘Z holst du es zurück.', 'ok');
        }
        return ok2;
      }
      var ok = LW.aendern(quer ? 'Hochformat' : 'Querformat', function (doc) { SV.drehe(doc); });
      if (ok) {
        var d = LW.zustand.doc;
        if (E.einpassen) E.einpassen();
        ui.toast('Das Dokument steht jetzt im ' + (d.format.b > d.format.h ? 'Querformat' : 'Hochformat') + '. Rahmen und Bilder werden dem neuen Format angepasst, dabei können sie kleiner werden. Mit ⌘Z holst du alles zurück.', 'ok');
      }
      return ok;
    } });
})();

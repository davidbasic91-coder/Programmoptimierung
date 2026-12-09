/* == 06d-migrationen.js: Erhalt bestehender Dokumente (Bauplan X-06a). Besitzer: Mitarbeiter, Spur «Erhalt» ==
   Migrationstabelle: Jeder Kernschritt, der das Datenmodell ändert, hebt LW.MODELL_V (06-modell.js) und trägt hier seine Umstellung ein:
     LW.migriereSchritt(3, function (doc) { … })      Umstellung von Modell 2 auf 3 (läuft im Speicher beim Öffnen, nie auf der Platte)
   LW.migriere (06-modell.js) macht wie bisher die Stufen 1 und 2. Dieses Modul hängt sich dahinter: von doc.v + 1 bis LW.MODELL_V jede
   eingetragene Stufe, danach doc.v = Stufe und ein Eintrag in doc.migration ({ von, nach, zeit }). Fehlt für eine Stufe die Funktion, wird
   nur die Nummer gehoben (Stufe ohne Strukturänderung). Zweimal migrieren ändert nichts (doc.v ist dann schon aktuell).
   Ein Dokument mit doc.v > LW.MODELL_V bleibt nurLesen (wie bisher).
   Sicherung vor dem ersten Speichern nach einer Umstellung: 04-ablage.js (A.laden merkt den Rohtext, A.speichern schreibt ihn als Fassung
   { sicherung: true, v }); LW.migrationNoetig(v) sagt, ob für ein Dokument der Version v eine Stufe aus dieser Tabelle läuft.
   Prüfen ohne zu speichern: LW.migrationInvarianten(vorher, nachher) (I1–I5, I7, I8, I9, I11; I6 braucht die Darstellung, I10 prüft
   LW.migrationPruefen selbst) und der Befehl «ablage.migration-pruefen» (Trockenlauf über alle Dokumente der Ablage, auch Papierkorb). == */
(function () {
  'use strict';
  var LW = window.LW;
  LW.MIGRATIONEN = LW.MIGRATIONEN || {};
  LW.migriereSchritt = function (nach, fn) {
    if (!(nach >= 3) || typeof fn !== 'function') throw new Error('Migration: Stufe ab 3 und Funktion nötig.');
    LW.MIGRATIONEN[nach] = fn;
  };
  /* Läuft für ein Dokument der Version v (vor der Migration) mindestens eine Stufe aus der Tabelle? Stufen 1 und 2 zählen nicht (nur Vorgaben). */
  /* Nur Stufen MIT eingetragener Funktion zählen: Ohne Funktion bleibt das Dokument auf seiner Version (sonst würde jedes alte Dokument
     beim Öffnen zu v3, sobald MODELL_V steigt; v3 nur bei Bedarf, K-01d: 04-ablage.js setzt doc.v beim Speichern). */
  function stufen(v) { var l = []; for (var n = Math.max(+v || 1, 2) + 1; n <= LW.MODELL_V; n++) if (LW.MIGRATIONEN[n]) l.push(n); return l; }
  LW.migrationNoetig = function (v) { return stufen(v).length > 0; };
  function weiter(doc) {
    if (!doc || doc.nurLesen) return doc;
    stufen(doc.v).forEach(function (v) {
      var von = Math.max(+doc.v || 2, 2);
      LW.MIGRATIONEN[v](doc);
      doc.migration = (Array.isArray(doc.migration) ? doc.migration : []).concat({ von: von, nach: v, zeit: LW.jetzt ? LW.jetzt() : new Date().toISOString() });
      doc.v = v;
    });
    return doc;
  }
  /* Anschluss an LW.migriere ohne Eingriff in 06-modell.js: Stufen 1 und 2 wie bisher, danach die Tabelle. */
  var kern = LW.migriere;
  if (typeof kern === 'function' && !kern.__mitTabelle) {
    LW.migriere = function (doc) { return weiter(kern.call(this, doc)); };
    LW.migriere.__mitTabelle = true;
  }

  /* ---------- Invarianten (Bauplan X-06b; hier für den Trockenlauf und die goldenen Dokumente) ---------- */
  function klon(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function sortiert(w) {
    if (Array.isArray(w)) return w.map(sortiert);
    if (w && typeof w === 'object') { var o = {}; Object.keys(w).sort().forEach(function (k) { o[k] = sortiert(w[k]); }); return o; }
    return w;
  }
  function gleich(a, b) { return JSON.stringify(sortiert(a)) === JSON.stringify(sortiert(b)); }
  /* Blöcke eines Rahmens. Verketteter Rahmen (K-01, rahmen.story): die ganze Story zählt beim ersten Rahmen der Kette, die übrigen
     tragen keine (so zählt jeder Block genau einmal, ob das Dokument roh aus JSON kommt oder mit Ansicht geöffnet ist). */
  function bloeckeVon(doc, r) {
    var st = r.story && doc.stories ? doc.stories[r.story] : null;
    if (st) return Array.isArray(st.rahmen) && st.rahmen[0] === r.id && Array.isArray(st.bloecke) ? st.bloecke : [];
    return Array.isArray(r.bloecke) ? r.bloecke : [];
  }
  function nurText(html) {
    var h = String(html == null ? '' : html);
    if (LW.saeubern) { try { h = LW.saeubern(h); } catch (e) { /* roh vergleichen */ } }
    return h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* I11: alle übrigen Felder je Rahmen und Block (z. B. rahmen.anker, rahmen.objektformat, block.liste.def, block.format aus Runde 7);
     ohne die Felder, die I1 bis I4 schon prüfen, und ohne die Story-Zuordnung (darf sich bei einer Umstellung ändern) */
  var NICHT_I11_R = { id: 1, bloecke: 1, story: 1, x: 1, y: 1, b: 1, h: 1, drehung: 1, rolle: 1, platzhalter: 1, link: 1 }, NICHT_I11_B = { id: 1, typ: 1, html: 1 };
  function uebrige(o, ohne) { var f = {}; Object.keys(o || {}).sort().forEach(function (k) { if (!ohne[k]) f[k] = o[k]; }); return f; }
  function bild(doc) {
    var ids = { seiten: [], rahmen: [], bloecke: [] }, typen = {}, texte = {}, geo = {}, felder = {};
    (doc.seiten || []).forEach(function (s) {
      ids.seiten.push(s.id);
      (s.rahmen || []).forEach(function (r) {
        ids.rahmen.push(r.id);
        geo[r.id] = { x: r.x, y: r.y, b: r.b, h: r.h, drehung: r.drehung || 0, rolle: r.rolle || null, platzhalter: r.platzhalter || null, link: r.link || null };
        felder['r ' + r.id] = uebrige(r, NICHT_I11_R);
        bloeckeVon(doc, r).forEach(function (b) {
          if (!b) return;
          ids.bloecke.push(b.id);
          typen[b.typ] = (typen[b.typ] || 0) + 1;
          felder['b ' + b.id] = uebrige(b, NICHT_I11_B);
          if (b.typ === 'absatz') texte[b.id] = nurText(b.html);
        });
      });
    });
    ['seiten', 'rahmen', 'bloecke'].forEach(function (k) { ids[k].sort(); });
    return { ids: ids, typen: typen, texte: texte, geo: geo, felder: felder };
  }
  function ersteAbweichung(a, b, pfad) {
    if (gleich(a, b)) return null;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      var ks = Object.keys(a).concat(Object.keys(b)).filter(function (k, i, l) { return l.indexOf(k) === i; }).sort();
      for (var i = 0; i < ks.length; i++) { var x = ersteAbweichung(a[ks[i]], b[ks[i]], pfad + '/' + ks[i]); if (x) return x; }
    }
    return pfad || '/';
  }
  var OHNE_I5 = { seiten: 1, stories: 1, v: 1, migration: 1 };
  /* vorher, nachher: Dokumente (vorher: der Rohtext geparst, NICHT migriert). Rückgabe [{ regel, ok, abweichung }]. */
  LW.migrationInvarianten = function (vorher, nachher) {
    var A = bild(vorher), B = bild(nachher), out = [];
    function regel(name, a, b, pfad) { var ab = ersteAbweichung(a, b, pfad); out.push({ regel: name, ok: !ab, abweichung: ab }); }
    regel('I1 Ids gleich', A.ids, B.ids, '');
    regel('I2 Blöcke je Typ gleich', A.typen, B.typen, '');
    regel('I3 Text je Absatz gleich', A.texte, B.texte, '');
    regel('I4 Rahmengeometrie gleich', A.geo, B.geo, '');
    var fa = {}, fb = {};   // I5: jedes Feld, das vorher da war, ist nachher gleich (die Migration darf Felder ergänzen, nicht ändern)
    Object.keys(vorher).forEach(function (k) { if (!OHNE_I5[k]) { fa[k] = vorher[k]; fb[k] = nachher[k]; } });
    regel('I5 übrige Felder gleich', fa, fb, '');
    var f11a = {}, f11b = {};   // I11 nur für Rahmen und Blöcke, die es vorher und nachher gibt (fehlende meldet I1)
    Object.keys(A.felder).forEach(function (k) {   // wie I5: Felder, die vorher da waren, bleiben gleich; ergänzen darf die Migration
      if (!(k in B.felder)) return;
      f11a[k] = A.felder[k]; f11b[k] = {}; Object.keys(A.felder[k]).forEach(function (f) { f11b[k][f] = B.felder[k][f]; });
    });
    regel('I11 Felder je Rahmen und Block gleich', f11a, f11b, '');
    if (LW.medienIds) regel('I7 Medien gleich', LW.medienIds(vorher).slice().sort(), LW.medienIds(nachher).slice().sort(), '');
    if (LW.lernpfad && LW.lernpfad.istLernpfadDoc && LW.lernpfad.istLernpfadDoc(vorher)) {
      var sa = null, sb = null, f = null;
      try { sa = LW.lernpfad.zuStudio(vorher); sb = LW.lernpfad.zuStudio(nachher); } catch (e) { f = e.message; }
      out.push(f ? { regel: 'I8 Lernpfad gleich', ok: false, abweichung: f } : { regel: 'I8 Lernpfad gleich', ok: gleich(sa, sb), abweichung: ersteAbweichung(sa, sb, '') });
    }
    var zweimal = LW.migriere(klon(nachher));
    regel('I9 zweimal migrieren = einmal', nachher, zweimal, '');
    return out;
  };

  /* ---------- Trockenlauf über die Ablage: lädt jedes Dokument, migriert im Speicher, prüft, speichert NICHTS ---------- */
  LW.migrationPruefen = function () {
    var A = LW.ablage, zeilen = [], vorStat = A.stat ? A.stat.geschrieben : null;
    // I10: ein Dokument aus einer neueren Fassung bleibt nur lesbar
    var neuer = LW.migriere({ v: LW.MODELL_V + 1, seiten: [] });
    var i10 = !!neuer.nurLesen;
    return A.liste({ alle: true }).then(function (liste) {
      var p = Promise.resolve();
      liste.forEach(function (e) {
        p = p.then(function () { return A.rohLaden(e.id); }).then(function (roh) {
          var vorher = JSON.parse(roh.text), nachher = LW.migriere(JSON.parse(roh.text));
          var inv = LW.migrationInvarianten(vorher, nachher), schlecht = inv.filter(function (x) { return !x.ok; });
          zeilen.push({ id: e.id, titel: e.titel || '(ohne Titel)', art: e.art || (e.lernpfad ? 'lernpfad' : ''), korb: !!e.korb, vVorher: vorher.v || 1, vNachher: nachher.v,
            ok: !schlecht.length && !nachher.nurLesen, nurLesen: !!nachher.nurLesen, abweichung: schlecht.length ? schlecht[0].regel + ' bei ' + schlecht[0].abweichung : null });
        }, function (err) {
          zeilen.push({ id: e.id, titel: e.titel || '(ohne Titel)', art: e.art || '', korb: !!e.korb, ok: false, abweichung: 'nicht lesbar: ' + (err && err.message) });
        });
      });
      return p;
    }).then(function () {
      /* NX-04: Speicherbedarf mitmessen (nur lesen); scheitert die Messung, fehlt nur diese Zeile */
      return (A.speicherbedarf ? A.speicherbedarf().catch(function () { return null; }) : Promise.resolve(null)).then(function (bedarf) {
        return { zeilen: zeilen, i10: i10, geschrieben: A.stat ? A.stat.geschrieben - vorStat : null, modell: LW.MODELL_V, bedarf: bedarf };
      });
    });
  };
  function mb(z) { return (Math.round((z || 0) / 104857.6) / 10).toString().replace('.', ',') + ' MB'; }
  if (LW.befehl) LW.befehl('ablage.migration-pruefen', {   // ohne LW.befehl (Node-Tests in werkzeuge/gold) nur die Funktionen
    titel: 'Umstellung der Dokumente prüfen (nichts wird gespeichert)', versteckt: false,
    ausfuehren: function () {
      LW.ui.toast('Die Dokumente werden geprüft …', 'hinweis');
      return LW.migrationPruefen().then(function (r) {
        var gut = r.zeilen.filter(function (z) { return z.ok; }).length;
        var zeilen = [{ art: r.i10 ? 'ok' : 'fehler', text: 'Modell ' + r.modell + '. Dokumente aus einer neueren Fassung werden nur gelesen: ' + (r.i10 ? 'ja' : 'NEIN') }]
          .concat(r.bedarf ? [{ art: 'hinweis', text: 'Speicherbedarf: Dokumente ' + mb(r.bedarf.dokumente) + ', Fassungen ' + mb(r.bedarf.fassungen) + ' (davon Sicherungen ' + mb(r.bedarf.sicherungen) + '), Bilder ' + mb(r.bedarf.medienDb) + (r.bedarf.medienDatei ? ', Videos in der Datei-Ablage ' + mb(r.bedarf.medienDatei) : '') + '.' }] : [])
          .concat([{ art: gut === r.zeilen.length ? 'ok' : 'fehler', text: gut + ' von ' + r.zeilen.length + ' Dokumenten in Ordnung. Gespeichert wurde nichts (' + (r.geschrieben || 0) + ' Schreibvorgänge).' }])
          .concat(r.zeilen.map(function (z) {
            return { art: z.ok ? 'ok' : 'fehler', text: z.titel + (z.korb ? ' (Papierkorb)' : '') + ': Modell ' + (z.vVorher || '?') + ' → ' + (z.vNachher || '?') + (z.ok ? '' : ', ' + (z.nurLesen ? 'nur lesbar' : z.abweichung)) };
          }));
        LW.ui.bericht('Umstellung der Dokumente prüfen', zeilen);
        return r;
      }, function (e) { LW.ui.fehler('Die Prüfung ging nicht', e); return false; });   // A1b (SOLL-08): einfacher Satz über LW.fehlerText, nie e.message
    } });
})();

/* == 30-tabellen.js: Tabellen (W20/P11): einfügen, Tab-Sprung, Zeilen/Spalten, Kopfzeile, Sortieren, Teilen mit wiederholter Kopfzeile. Besitzer: Paket Tabellen == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var GRUND_TAB = 'Setze die Schreibmarke zuerst in eine Tabelle.';
  var GRUND_VERB = 'Diese Tabelle hat verbundene Zellen. Zeilen und Spalten kannst du ändern. Sortieren geht nur ohne verbundene Zellen, ebenso das Teilen mit wiederholter Kopfzeile.';
  var MAX_ZEILEN = 100, MAX_SPALTEN = 12;
  var merk = null;   // zuletzt bekannte Stelle in einer Tabelle (falls ein Menü oder Dialog die Auswahl wegnimmt)

  /* ---------- Hilfen ---------- */
  function bereit() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (d.nurLesen) return 'Dieses Dokument ist nur zum Lesen.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    return true;
  }
  function imText() {
    var g = bereit(); if (g !== true) return g;
    return E.auswahl().rahmenId ? true : 'Setze die Schreibmarke zuerst in einen Text.';
  }
  function gueltig(p) {
    var f = p && LW.block(p.blockId);
    return !!(f && f.block.typ === 'tabelle' && f.block.zeilen && f.block.zeilen[p.zeile] && p.spalte < f.block.zeilen[p.zeile].length);
  }
  function position() {
    var a = E.auswahl();
    if (a.inTabelle) {
      var p = { blockId: a.inTabelle.blockId, zeile: a.inTabelle.zeile, spalte: a.inTabelle.spalte };
      if (gueltig(p)) { merk = p; return p; }
    }
    if (a.rahmenId) return null;                 // Schreibmarke steht woanders im Text
    return merk && gueltig(merk) ? merk : null;  // Auswahl weg (Menü, Dialog): letzte Stelle
  }
  function imTabelle() {
    var g = bereit(); if (g !== true) return g;
    return position() ? true : GRUND_TAB;
  }
  function hatVerbundene(b) {
    return (b.zeilen || []).some(function (z) { return z.some(function (c) { return !c || c.weg || c.cs > 1 || c.rs > 1; }); });
  }
  function ohneVerbundene() {
    var g = imTabelle(); if (g !== true) return g;
    var f = LW.block(position().blockId);
    return hatVerbundene(f.block) ? GRUND_VERB : true;
  }
  function neueZelle() { return { html: '', cs: 1, rs: 1 }; }
  function neueZeile(n) { var z = []; for (var i = 0; i < n; i++) z.push(neueZelle()); return z; }
  function spaltenZahl(b) { return b.zeilen.length ? b.zeilen[0].length : b.spalten.length; }

  /* ---------- Gitter mit verbundenen Zellen (U2a, UX-09) ----------
     Reine Funktionen ohne Oberfläche (Node-Test: tests/privat/test-tabellen-verbunden.js). Modell: b.zeilen[r][c] ist eine Zelle
     { html, cs, rs } oder { weg: true } (von einer verbundenen Zelle links oder oben bedeckt). Jede Operation zerlegt die Tabelle in ihre
     sichtbaren Zellen (Anker mit r, c, cs, rs), verschiebt oder dehnt sie wie Word und baut das Gitter neu: jede Zeile hat gleich viele
     Einträge, jede «weg»-Zelle gehört zu genau einer verbundenen Zelle, leere Stellen werden normale neue Zellen. Ohne verbundene
     Zellen ist das Ergebnis genau das bisherige (cs und rs werden nur geschrieben, wenn sie sich ändern). */
  function anker(b) {
    var l = [];
    b.zeilen.forEach(function (z, r) { z.forEach(function (x, c) { if (x && !x.weg) l.push({ r: r, c: c, cs: Math.max(1, x.cs || 1), rs: Math.max(1, x.rs || 1), z: x }); }); });
    return l;
  }
  function baueGitter(b, liste, R, C) {
    var g = [], r, c;
    for (r = 0; r < R; r++) { g.push([]); for (c = 0; c < C; c++) g[r].push(null); }
    liste.forEach(function (a) {
      if (a.r < 0 || a.r >= R || a.c < 0 || a.c >= C || g[a.r][a.c]) return;   // ausserhalb oder schon bedeckt (kaputte Vorlage): fällt weg
      var cs = Math.min(a.cs, C - a.c), rs = Math.min(a.rs, R - a.r), i, j;
      for (i = 0; i < rs; i++) for (j = 0; j < cs; j++) if (g[a.r + i][a.c + j]) { if (i === 0) cs = j; else rs = i; }   // nie über fremde Zellen
      if ((a.z.cs || 1) !== cs) a.z.cs = cs;
      if ((a.z.rs || 1) !== rs) a.z.rs = rs;
      g[a.r][a.c] = a.z;
      for (i = 0; i < rs; i++) for (j = 0; j < cs; j++) if (i || j) g[a.r + i][a.c + j] = { weg: true };
    });
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) if (!g[r][c]) g[r][c] = neueZelle();
    b.zeilen = g;
  }
  /* i: Index der neuen Zeile (0..Zeilenzahl). Liegt sie innerhalb einer verbundenen Zelle, wird diese um 1 höher. */
  function gitterZeileEin(b, i) {
    var l = anker(b);
    l.forEach(function (a) { if (a.r >= i) a.r++; else if (a.r + a.rs > i) a.rs++; });
    baueGitter(b, l, b.zeilen.length + 1, spaltenZahl(b));
  }
  /* Zeile i löschen: Verbundene Zellen schrumpfen um 1. Beginnt eine in Zeile i und reicht weiter, wandert sie in die nächste Zeile. */
  function gitterZeileWeg(b, i) {
    var l = anker(b).filter(function (a) { return !(a.r === i && a.rs === 1); });
    l.forEach(function (a) { if (a.r > i) a.r--; else if (a.r + a.rs > i) a.rs--; });
    baueGitter(b, l, b.zeilen.length - 1, spaltenZahl(b));
  }
  function gitterSpalteEin(b, j) {
    var l = anker(b);
    l.forEach(function (a) { if (a.c >= j) a.c++; else if (a.c + a.cs > j) a.cs++; });
    baueGitter(b, l, b.zeilen.length, spaltenZahl(b) + 1);
  }
  function gitterSpalteWeg(b, j) {
    var l = anker(b).filter(function (a) { return !(a.c === j && a.cs === 1); });
    l.forEach(function (a) { if (a.c > j) a.c--; else if (a.c + a.cs > j) a.cs--; });
    baueGitter(b, l, b.zeilen.length, spaltenZahl(b) - 1);
  }
  /* Schreibmarke: Die Anzeige zählt nur sichtbare Zellen (td.cellIndex). k-te sichtbare Zelle der Zeile r -> Spalte im Modell. */
  function modellSpalte(b, r, k) {
    var z = b.zeilen[r] || [], n = -1;
    for (var c = 0; c < z.length; c++) if (z[c] && !z[c].weg && ++n === k) return c;
    return Math.min(k, Math.max(0, z.length - 1));
  }
  /* Umgekehrt: Stelle (r, c) im Modell -> { zeile, spalte } der gezeichneten Zelle, die sie zeigt (bei «weg» die verbundene Zelle). */
  function anzeigeOrt(b, r, c) {
    var l = anker(b), a = null;
    for (var i = 0; i < l.length && !a; i++) if (l[i].r <= r && r < l[i].r + l[i].rs && l[i].c <= c && c < l[i].c + l[i].cs) a = l[i];
    if (!a) return { zeile: r, spalte: c };
    var k = 0;
    for (var x = 0; x < a.c; x++) if (b.zeilen[a.r][x] && !b.zeilen[a.r][x].weg) k++;
    return { zeile: a.r, spalte: k };
  }
  /* Die Zelle unter der Schreibmarke im Modell: { r, c, cs, rs } */
  function zelleBei(b, p) {
    var c = modellSpalte(b, p.zeile, p.spalte), x = b.zeilen[p.zeile][c] || {};
    return { r: p.zeile, c: c, cs: Math.max(1, x.cs || 1), rs: Math.max(1, x.rs || 1) };
  }
  function setzeInZelle(blockId, r, c) {
    var o = { block: blockId, zelle: [r, c], pos: 0 };
    E.setzeAuswahl({ a: o, b: o });
  }
  function setzeInAbsatz(blockId) {
    var o = { block: blockId, zelle: null, pos: 0 };
    E.setzeAuswahl({ a: o, b: o });
  }

  /* Ein Befehl an einer Tabelle: vorher() liefert null oder einen Satz (Ablehnung); tun() ändert das Modell direkt. */
  function lauf(titel, pos, vorher, tun) {
    E.syncAusDom();
    var f = LW.block(pos.blockId);
    if (!f || f.block.typ !== 'tabelle') { ui.toast(GRUND_TAB, 'hinweis'); return false; }
    var msg = vorher ? vorher(f.block, pos) : null;
    if (msg) { ui.toast(msg, 'hinweis'); return false; }
    var ziel = null;
    var ok = LW.aendern(titel, function () { var g = LW.block(pos.blockId); ziel = tun(g.block, g, pos); }, { seiten: [f.seite.id] });
    if (ok && ziel) {
      if (ziel.absatz) setzeInAbsatz(ziel.absatz);
      else setzeInZelle(pos.blockId, ziel.zeile, ziel.spalte);
    }
    return ok;
  }
  /* Nach dem Löschen: Meldung mit «Rückgängig», sonst gewöhnliche Meldung. */
  function meldeGeloescht(text) { if (ui.geloescht) ui.geloescht(text); else ui.toast(text, 'ok'); }
  function nichtMitVerbundenen(b) { return hatVerbundene(b) ? GRUND_VERB : null; }

  /* ---------- Einfügen ---------- */
  function einfuegenTun(ziel, opt) {
    var z = parseInt(opt.zeilen, 10), s = parseInt(opt.spalten, 10);
    if (!(z >= 1 && z <= MAX_ZEILEN) || !(s >= 1 && s <= MAX_SPALTEN)) {
      ui.toast('Eine Tabelle hat 1 bis ' + MAX_ZEILEN + ' Zeilen und 1 bis ' + MAX_SPALTEN + ' Spalten.', 'fehler'); return false;
    }
    var kopf = opt.kopf === undefined ? true : !!opt.kopf, neuId = LW.neueId('b');
    var ok = LW.aendern('Tabelle einfügen', function () {
      var seite = LW.seite(ziel.seitenId);
      var r = seite && seite.rahmen.filter(function (x) { return x.id === ziel.rahmenId; })[0];
      if (!r || r.typ !== 'text') throw new Error('Hier lässt sich keine Tabelle einfügen.');
      var i = r.bloecke.map(function (b) { return b.id; }).indexOf(ziel.blockId);
      if (i < 0) i = r.bloecke.length - 1;
      var tb = { id: neuId, typ: 'tabelle', kopfzeilen: kopf ? 1 : 0, spalten: [], zeilen: [] };
      for (var c = 0; c < s; c++) tb.spalten.push(1);
      for (var k = 0; k < z; k++) tb.zeilen.push(neueZeile(s));
      var nb = r.bloecke.slice(); nb.splice(i + 1, 0, tb);
      if (i + 1 === nb.length - 1) nb.push(LW.neuerBlock(LW.rahmenVorlage(r)));   // Platz zum Weiterschreiben nach der Tabelle
      r.bloecke = nb;   // Story-sicher
    }, { seiten: [ziel.seitenId] });
    if (ok) { setzeInZelle(neuId, 0, 0); LW.zustand.seitenId = ziel.seitenId; }
    return ok;
  }
  function einfuegenDialog(ziel) {
    var zf = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: 1, max: MAX_ZEILEN, value: '3', id: LW.neueId('tz') });
    var sf = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: 1, max: MAX_SPALTEN, value: '3', id: LW.neueId('ts') });
    var kf = el('input', { class: 'lw-schalter', type: 'checkbox' }); kf.checked = true;
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true });
    var inhalt = el('div', {}, [
      el('div', { class: 'lw-feld-reihe' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Zeilen' }), zf]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Spalten' }), sf])
      ]),
      el('label', { class: 'lw-schalter-zeile' }, [kf, 'Erste Zeile ist Kopfzeile']),
      fehler
    ]);
    ui.dialog({
      titel: 'Tabelle einfügen', breite: 420, inhalt: inhalt, eingabe: true,
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost' },
        { text: 'Einfügen', art: 'haupt', id: 'tabelle-einfuegen', aktion: function () {
          var z = parseInt(zf.value, 10), s = parseInt(sf.value, 10), ok = true;
          zf.removeAttribute('aria-invalid'); sf.removeAttribute('aria-invalid');
          if (!(z >= 1 && z <= MAX_ZEILEN)) { zf.setAttribute('aria-invalid', 'true'); ok = false; }
          if (!(s >= 1 && s <= MAX_SPALTEN)) { sf.setAttribute('aria-invalid', 'true'); ok = false; }
          if (!ok) {
            fehler.hidden = false;
            fehler.textContent = 'Eine Tabelle hat 1 bis ' + MAX_ZEILEN + ' Zeilen und 1 bis ' + MAX_SPALTEN + ' Spalten.';
            (zf.getAttribute('aria-invalid') ? zf : sf).focus();
            return false;
          }
          return einfuegenTun(ziel, { zeilen: z, spalten: s, kopf: kf.checked }) !== false;
        } }
      ]
    });
  }
  LW.befehl('tabelle.einfuegen', {
    titel: 'Tabelle einfügen', aktiv: imText,
    ausfuehren: function (arg) {
      E.syncAusDom();
      var a = E.auswahl();
      if (!a.rahmenId || !a.blockIds.length) { ui.toast('Setze die Schreibmarke zuerst in einen Text.', 'hinweis'); return false; }
      var ziel = { seitenId: a.seitenId, rahmenId: a.rahmenId, blockId: a.blockIds[a.blockIds.length - 1] };
      if (arg && typeof arg === 'object' && arg.zeilen != null) return einfuegenTun(ziel, arg);
      einfuegenDialog(ziel);
      return true;
    }
  });

  /* ---------- Zeilen und Spalten ---------- */
  function zeileBefehl(id, titel, unten) {
    LW.befehl(id, {
      titel: titel, aktiv: imTabelle,
      ausfuehren: function () {
        var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
        return lauf(titel, pos, function (b, p) {
          if (!unten && p.zeile < (b.kopfzeilen || 0)) return 'Über der Kopfzeile kann keine Zeile stehen. Füge sie darunter ein.';
          return null;
        }, function (b, g, p) {
          var z = zelleBei(b, p), i = unten ? z.r + z.rs : z.r;   // darunter: unter der ganzen (auch verbundenen) Zelle
          gitterZeileEin(b, i);
          return anzeigeOrt(b, i, z.c);
        });
      }
    });
  }
  zeileBefehl('tabelle.zeile-oben', 'Zeile darüber einfügen', false);
  zeileBefehl('tabelle.zeile-unten', 'Zeile darunter einfügen', true);

  LW.befehl('tabelle.zeile-loeschen', {
    titel: 'Zeile löschen', aktiv: imTabelle,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      var okZ = lauf('Zeile löschen', pos, function (b) {
        return b.zeilen.length < 2 ? 'Das ist die letzte Zeile. Lösche stattdessen die ganze Tabelle.' : null;
      }, function (b, g, p) {
        var c = zelleBei(b, p).c;
        gitterZeileWeg(b, p.zeile);
        if (p.zeile < (b.kopfzeilen || 0)) b.kopfzeilen = Math.max(0, b.kopfzeilen - 1);
        if (b.kopfzeilen > b.zeilen.length) b.kopfzeilen = b.zeilen.length;
        return anzeigeOrt(b, Math.min(p.zeile, b.zeilen.length - 1), c);
      });
      if (okZ) meldeGeloescht('Zeile gelöscht.');
      return okZ;
    }
  });
  LW.befehl('tabelle.spalte-loeschen', {
    titel: 'Spalte löschen', aktiv: imTabelle,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      var okS = lauf('Spalte löschen', pos, function (b) {
        return spaltenZahl(b) < 2 ? 'Das ist die letzte Spalte. Lösche stattdessen die ganze Tabelle.' : null;
      }, function (b, g, p) {
        var c = zelleBei(b, p).c;   // in einer verbundenen Zelle: ihre erste Spalte
        gitterSpalteWeg(b, c);
        b.spalten.splice(c, 1);
        return anzeigeOrt(b, p.zeile, Math.min(c, spaltenZahl(b) - 1));
      });
      if (okS) meldeGeloescht('Spalte gelöscht.');
      return okS;
    }
  });
  LW.befehl('tabelle.kopfzeile', {
    titel: 'Kopfzeile ein/aus', aktiv: imTabelle,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      var an = LW.block(pos.blockId).block.kopfzeilen > 0;
      return lauf(an ? 'Kopfzeile ausschalten' : 'Kopfzeile einschalten', pos, null, function (b, g, p) {
        b.kopfzeilen = an ? 0 : 1;
        return { zeile: p.zeile, spalte: p.spalte };
      });
    }
  });
  LW.befehl('tabelle.breiten', {
    titel: 'Spaltenbreiten gleichmässig', aktiv: imTabelle,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      return lauf('Spaltenbreiten gleichmässig', pos, function (b) {
        return b.spalten.every(function (x) { return x === b.spalten[0]; }) ? 'Alle Spalten sind schon gleich breit.' : null;
      }, function (b, g, p) {
        b.spalten = b.spalten.map(function () { return 1; });
        return { zeile: p.zeile, spalte: p.spalte };
      });
    }
  });
  LW.befehl('tabelle.loeschen', {
    titel: 'Tabelle löschen', aktiv: imTabelle,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      var okT = lauf('Tabelle löschen', pos, null, function (b, g) {
        var r = g.rahmen, i = g.index;
        var nb = r.bloecke.slice(); nb.splice(i, 1);
        if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(r)));
        r.bloecke = nb;   // Story-sicher
        var nah = nb[Math.max(0, i - 1)];
        return { absatz: nah.id };
      });
      if (okT) meldeGeloescht('Tabelle gelöscht.');
      return okT;
    }
  });

  /* ---------- Sortieren ---------- */
  function zahlAus(t) {
    var s = String(t).replace(/[\s '’]/g, '').replace(/^−/, '-').replace(/%$/, '');
    if (!/^[-+]?[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
    var k = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (k >= 0 && p >= 0) { var dez = k > p ? ',' : '.', tau = dez === ',' ? '.' : ','; s = s.split(tau).join('').replace(dez, '.'); }
    else if (k >= 0) { s = s.split(',').length > 2 ? s.split(',').join('') : s.replace(',', '.'); }
    else if (p >= 0 && s.split('.').length > 2) s = s.split('.').join('');
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function sortierBefehl(id, titel, richtung) {
    LW.befehl(id, {
      titel: titel, aktiv: ohneVerbundene,
      ausfuehren: function () {
        var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
        var geaendert = true;
        var ok = lauf(titel, pos, function (b) {
          if (nichtMitVerbundenen(b)) return GRUND_VERB;
          return b.zeilen.length - (b.kopfzeilen || 0) < 2 ? 'Es gibt weniger als zwei Zeilen zum Sortieren.' : null;
        }, function (b, g, p) {
          var kopf = b.kopfzeilen || 0;
          var posten = b.zeilen.slice(kopf).map(function (z, i) {
            var t = LW.textAus(z[p.spalte] ? z[p.spalte].html : '').replace(/ /g, ' ').trim();
            var n = t === '' ? null : zahlAus(t);
            return { z: z, i: i, t: t, n: n, gr: t === '' ? 2 : n !== null ? 0 : 1 };
          });
          posten.sort(function (a, c) {
            if (a.gr === 2 || c.gr === 2) return a.gr === c.gr ? a.i - c.i : (a.gr === 2 ? 1 : -1);   // leere Zellen immer ans Ende
            var d = a.gr !== c.gr ? a.gr - c.gr : a.gr === 0 ? a.n - c.n : a.t.localeCompare(c.t, 'de-CH', { numeric: true });
            return d ? d * richtung : a.i - c.i;
          });
          var vorher = b.zeilen.slice(kopf);
          var neu = posten.map(function (x) { return x.z; });
          geaendert = neu.some(function (z, i) { return z !== vorher[i]; });
          b.zeilen = b.zeilen.slice(0, kopf).concat(neu);
          return { zeile: p.zeile, spalte: p.spalte };
        });
        if (!ok && !geaendert) ui.toast('Die Tabelle ist schon so sortiert.', 'hinweis');
        return ok;
      }
    });
  }
  sortierBefehl('tabelle.sortieren-auf', 'Sortieren aufsteigend', 1);
  sortierBefehl('tabelle.sortieren-ab', 'Sortieren absteigend', -1);

  /* Spalten einfügen */
  function spalteEinfuegenBefehl(id, titel, rechts) {
    LW.befehl(id, {
      titel: titel, aktiv: imTabelle,
      ausfuehren: function () {
        var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
        return lauf(titel, pos, null, function (b, g, p) {
          var z = zelleBei(b, p), i = rechts ? z.c + z.cs : z.c;   // rechts: neben der ganzen (auch verbundenen) Zelle
          var summe = b.spalten.reduce(function (x, y) { return x + y; }, 0);
          var mittel = b.spalten.length && summe > 0 ? summe / b.spalten.length : 1;
          gitterSpalteEin(b, i);
          b.spalten.splice(i, 0, mittel);
          return anzeigeOrt(b, p.zeile, i);
        });
      }
    });
  }
  spalteEinfuegenBefehl('tabelle.spalte-links', 'Spalte links einfügen', false);
  spalteEinfuegenBefehl('tabelle.spalte-rechts', 'Spalte rechts einfügen', true);

  /* ---------- Teilen mit wiederholter Kopfzeile ---------- */
  LW.befehl('tabelle.teilen', {
    titel: 'Kopfzeile wiederholen (Tabelle auf neue Seite teilen)', aktiv: ohneVerbundene,
    ausfuehren: function () {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      E.syncAusDom();
      var doc = LW.zustand.doc, f = LW.block(pos.blockId);
      if (!f) return false;
      if (doc.art !== 'dokument') { ui.toast('Auf Folien wird nicht geteilt. Verkleinere die Tabelle oder lege sie auf eine eigene Folie.', 'hinweis'); return false; }
      if (hatVerbundene(f.block)) { ui.toast(GRUND_VERB, 'hinweis'); return false; }
      if (LW.story && LW.story.ist(doc, f.rahmen)) { ui.toast('Diese Tabelle steht in verketteten Textrahmen. Dort lässt sie sich noch nicht auf eine neue Seite teilen.', 'hinweis'); return false; }
      var sEl = E.seiteEl(f.seite.id);
      var rEl = sEl && sEl.querySelector('.lw-rahmen[data-rahmen="' + f.rahmen.id + '"]');
      var tEl = rEl && rEl.querySelector('table[data-block="' + f.block.id + '"]');
      if (!tEl) { ui.toast('Die Tabelle ist gerade nicht sichtbar. Zeige zuerst die Seite.', 'hinweis'); return false; }
      var grenze = rEl.getBoundingClientRect().bottom + 1, kopf = f.block.kopfzeilen || 0, ab = -1;
      for (var i = 0; i < tEl.rows.length; i++) {
        if (tEl.rows[i].getBoundingClientRect().bottom > grenze) { ab = i; break; }
      }
      if (ab < 0) { ui.toast('Die Tabelle passt auf die Seite. Es gibt nichts zu teilen.', 'hinweis'); return false; }
      if (ab <= kopf) { ui.toast('Schon die erste Zeile nach der Kopfzeile hat auf dieser Seite keinen Platz. Schiebe zuerst die Tabelle auf eine neue Seite.', 'hinweis'); return false; }
      var neuId = null, anzahl = 0;
      var ok = LW.aendern('Tabelle teilen, Kopfzeile wiederholen', function (d) {
        var g = LW.block(pos.blockId), b = g.block, r = g.rahmen, s = g.seite;
        var neu = LW.neueSeite(d, s.layout);
        var ziel = neu.rahmen.filter(function (x) { return x.rolle === r.rolle; })[0] || neu.rahmen[0];
        var nb = JSON.parse(JSON.stringify(b));                 // unbekannte Felder mitnehmen
        nb.id = LW.neueId('b');
        nb.fortsetzungVon = b.fortsetzungVon || b.id;
        nb.kopfVon = b.kopfVon || b.id;                          // Woher der wiederholte Kopf stammt: Er wird dem Original nachgeführt (siehe unten)
        var kopfKopie = JSON.parse(JSON.stringify(b.zeilen.slice(0, kopf)));
        var rest = b.zeilen.splice(ab);                          // Zeilenobjekte wandern unverändert
        nb.zeilen = kopfKopie.concat(rest);
        anzahl = rest.length;
        var rb = r.bloecke.slice(), dahinter = rb.splice(g.index + 1); r.bloecke = rb;   // Blöcke nach der Tabelle wandern mit
        ziel.bloecke = [nb].concat(dahinter);
        d.seiten.splice(LW.seitenNr(s.id) + 1, 0, neu);
        neuId = neu.id;
      });
      if (ok && neuId) {
        E.zeige(neuId);
        ui.toast('Tabelle geteilt: ' + anzahl + (anzahl === 1 ? ' Zeile steht' : ' Zeilen stehen') + ' mit wiederholter Kopfzeile auf der neuen Seite. Passt dort noch nicht alles, wende den Befehl dort nochmals an.', 'ok');
      }
      return ok;
    }
  });

  /* ---------- Wiederholte Kopfzeile nachführen ----------
     Eine Fortsetzungstabelle trägt `kopfVon` (Id der ersten Tabelle). Ihr Kopf ist eine abgeleitete Kopie: Nach jeder Änderung
     wird er dem Original angeglichen. Das geschieht bewusst OHNE eigenen Rückgängig-Schritt und ausserhalb von LW.aendern:
     Der Kopf der Fortsetzung ist kein eigener Inhalt, sondern folgt dem Original. Macht die Nutzerin etwas rückgängig, wird der
     Kopf aus dem dann gültigen Original neu abgeleitet (auch bei Wiederholen); ein Rückgängig-Schritt setzt so beide zurück
     und es entsteht nie ein halber Schritt. Das Original bleibt unberührt; ist es gelöscht, bleibt die Kopie stehen.
     Ausnahmen (nichts wird angetastet): Die Fortsetzung hat ihre Kopfzeile selbst ausgeschaltet, oder die Spaltenzahl des
     Originalkopfs passt nicht mehr zur Fortsetzung (das Gitter muss rechteckig bleiben). */
  function kopfNachfuehren(b, quelle) {
    var kq = quelle.kopfzeilen || 0, kc = b.kopfzeilen || 0;
    if (!b.zeilen || !quelle.zeilen) return false;
    if (kc === 0 && !b.kopfLeer) return false;   // die Nutzerin hat die Kopfzeile der Fortsetzung selbst ausgeschaltet
    if (kq === 0) {                              // Original ohne Kopf: die Kopie fällt weg; kopfLeer merkt, dass das Original schuld ist
      if (kc === 0) return false;
      b.zeilen = b.zeilen.slice(kc); b.kopfzeilen = 0; b.kopfLeer = true; return true;
    }
    var neu = JSON.parse(JSON.stringify(quelle.zeilen.slice(0, kq)));
    var breite = (b.zeilen[kc] || b.zeilen[0] || []).length;
    if (neu.some(function (z) { return z.length !== breite; })) return false;
    var alt = JSON.stringify(b.zeilen.slice(0, kc));
    if (kq === kc && alt === JSON.stringify(neu)) return false;
    b.zeilen = neu.concat(b.zeilen.slice(kc));
    b.kopfzeilen = kq; delete b.kopfLeer;
    return true;
  }
  var kopfLaeuft = false, letzteQuelle = {}, letzterHinweis = 0;
  LW.an('doc-geaendert', function (d) {
    var doc = LW.zustand.doc;
    if (kopfLaeuft || !doc || doc.nurLesen || (d && d.kopfNachgefuehrt)) return;
    var geaendert = [];
    doc.seiten.forEach(function (seite) {
      var hit = false;
      (seite.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          if (!b || b.typ !== 'tabelle' || !b.kopfVon || b.kopfVon === b.id) return;
          var q = LW.block(b.kopfVon);
          if (!q || !q.block || q.block.typ !== 'tabelle') return;
          var stand = JSON.stringify([q.block.kopfzeilen || 0, (q.block.zeilen || []).slice(0, q.block.kopfzeilen || 0)]);
          var eigeneAenderung = letzteQuelle[b.id] === stand;   // Original unverändert, Kopf der Fortsetzung aber anders: jemand hat dort getippt
          letzteQuelle[b.id] = stand;
          if (kopfNachfuehren(b, q.block)) {
            hit = true;
            if (eigeneAenderung && Date.now() - letzterHinweis > 4000) {
              letzterHinweis = Date.now();
              LW.ui.toast('Der Kopf dieser Tabelle folgt der ersten Tabelle und wurde dort wieder übernommen. Ändere den Kopf in der ersten Tabelle.', 'hinweis');
            }
          }
        });
      });
      if (hit) geaendert.push(seite.id);
    });
    if (!geaendert.length) return;
    kopfLaeuft = true;
    try { LW.melde('doc-geaendert', { seitenIds: geaendert, kopf: false, titel: 'Kopfzeile nachgeführt', kopfNachgefuehrt: true }); }
    finally { kopfLaeuft = false; }
  });


  /* ---------- Tabellenstile (Paket T) ----------
     Herkunft: Basic Skills Studio, web/ui/objekte.js (TABELLEN_STILE, Namen), web/zeichnen/bausteine/table.js (Stil-Codes, Ampel-Zeilenfarben gr/ge/or/ro).
     Davids eigener Code, angepasst: nur Codes und Namen übernommen; das Aussehen ist hier neu aus den Namen und der Studio-Beschreibung gebaut
     (die Studio-Stylesheets liegen nicht in der Lesekopie). Modell: block.stil ('gl' | 'up' | 'fill' | 'ampel'; Standard = Schlüssel fehlt),
     bei 'ampel' optional zeilen[r][0].ampel ('gr' | 'ge' | 'or' | 'ro'). Alle drei Exporte und die Anzeige lesen LW.tabellen.zellStil(). */
  var STILE = [
    { id: 'standard', name: 'Standardtabelle' }, { id: 'gl', name: 'Begriffsspalte' }, { id: 'up', name: 'Nummer und Ergebnis' },
    { id: 'fill', name: 'Ausfülltabelle' }, { id: 'ampel', name: 'Ampeltabelle' }
  ];
  var AMPEL = {
    gr: { form: '●', text: 'Erreicht', farbe: '--mk-gruen', ers: 'A9E5A0' },
    ge: { form: '▲', text: 'Fast erreicht', farbe: '--mk-gelb', ers: 'FFE066' },
    or: { form: '◆', text: 'Noch offen', farbe: '--mk-orange', ers: 'FFC078' },
    ro: { form: '■', text: 'Nicht erreicht', farbe: '--mk-rosa', ers: 'F8B3D1' }
  };
  var AMPEL_REIHE = ['gr', 'ge', 'or', 'ro'];
  var FILL_MIN_MM = 10;
  /* Runde 7 (NF-03): Hat die Tabelle ein Tabellenformat (block.format) oder eigene Werte (block.abw), gilt der wirksame Stil: eigener Stil, sonst der des Formats. */
  function stilVon(b, doc) {
    var s = b && b.stil;
    if (b && (b.format || b.abw) && LW.wirksamWerte) { var w = LW.wirksamWerte(doc || LW.zustand.doc, b, 'tabelle').werte; if (w.stil !== undefined) s = w.stil; }
    return s === 'gl' || s === 'up' || s === 'fill' || s === 'ampel' ? s : 'standard';
  }
  /* Farbe einer CSS-Variablen als Hex ohne #, sonst der Ersatzwert (Test ohne Seite) */
  function varHex(name, ers) {
    var v = '';
    try { v = (LW.papierWert ? LW.papierWert(name) : '').replace(/^#/, ''); } catch (e) { v = ''; }   // Wert des Blatts, nicht der Glas-Oberfläche
    if (/^[0-9a-fA-F]{3}$/.test(v)) v = v.charAt(0) + v.charAt(0) + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2);
    return /^[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : ers;
  }
  /* Reine Funktion: wie sieht Zelle (r, c) aus? { stil, fett, ausrichtung: 'center'|null, fuellung: hex|null, minHoeheMm, gestrichelt, ampel: {code, form, text, fuellung}|null } */
  function zellStilBasis(b, r, c, doc) {
    var st = stilVon(b, doc), kopf = b.kopfzeilen || 0, istKopf = r < kopf, n = b.zeilen && b.zeilen[0] ? b.zeilen[0].length : 0;
    var o = { stil: st, fett: false, ausrichtung: null, fuellung: null, minHoeheMm: 0, gestrichelt: false, ampel: null };
    if (st === 'standard') return o;
    var erh = varHex('--flaeche-erhoeht', 'EBE1D4');
    if (st === 'gl' && !istKopf && c === 0) { o.fett = true; o.fuellung = erh; }
    if (st === 'up' && n >= 2 && (c === 0 || c === n - 1)) {
      o.ausrichtung = 'center';
      if (!istKopf) o.fett = true;
      if (!istKopf && c === 0) o.fuellung = erh;
    }
    if (st === 'fill' && !istKopf) { o.minHoeheMm = FILL_MIN_MM; if (c === 0) o.fuellung = erh; else o.gestrichelt = true; }
    if (st === 'ampel' && !istKopf && c === 0) {
      var z = b.zeilen && b.zeilen[r] && b.zeilen[r][0], a = z && AMPEL[z.ampel];
      if (a) { o.ampel = { code: z.ampel, form: a.form, text: a.text, fuellung: varHex(a.farbe, a.ers) }; o.fuellung = o.ampel.fuellung; }
    }
    return o;
  }
  function hexOhne(doc, w) { var h = w ? LW.farbe(doc, w, null) : null; return h ? h.replace(/^#/, '').toUpperCase() : null; }
  /* Wie zellStilBasis, dazu die Werte aus Tabellen- und Zellenformat (Runde 7, NF-03): fuellung (Hex ohne #), fett, ausrichtung 'center', stil;
     alles Weitere steht in o.zf (LW.zellFormat: kopfFuellung, kopfText, bandHier, farbe, senkrecht, linie, linienbreite, nurWaagrecht, innenV, innenH …).
     Ohne Format und ohne eigene Werte ist das Ergebnis genau das bisherige (o.zf fehlt). Exporte lesen diese Funktion. */
  function zellStil(b, r, c, doc) {
    doc = doc || LW.zustand.doc;
    var o = zellStilBasis(b, r, c, doc);
    var z = b && b.zeilen && b.zeilen[r] && b.zeilen[r][c];
    if (!LW.zellFormat || !(b && (b.format || b.abw)) && !(z && (z.format || z.abw))) return o;
    var zf = LW.zellFormat(doc, b, r, c);
    if (zf.fuellung !== undefined && !o.ampel) o.fuellung = hexOhne(doc, zf.fuellung);
    if (zf.quelle.fett === 'zelle') o.fett = zf.fett === true;
    if (zf.ausrichtung === 'mitte') o.ausrichtung = 'center';
    o.zf = zf;
    return o;
  }
  var AUSR = { links: 'left', mitte: 'center', rechts: 'right' }, SENKR = { oben: 'top', mitte: 'middle', unten: 'bottom' };
  /* Runde 7 (NF-03): Werte aus Tabellen- und Zellenformat als Inline-Stil an die gezeichnete Zelle (nur Anzeige; das Modell bleibt unberührt).
     Reihenfolge: Kopf, Streifen, Füllung der Tabelle, dann Werte der Zelle. Die Flächen der Tabellenstile (Begriffsspalte, Ampel …) bleiben, wenn nur die Tabelle etwas setzt. */
  function formatAnZelle(td, doc, b, ri, ci) {
    var zf = LW.zellFormat(doc, b, ri, ci), s = td.style, q = zf.quelle, zs = td.getAttribute('data-zs') || '';
    var preset = /(^|\s)flaeche(\s|$)/.test(zs) || td.hasAttribute('data-ampel');
    function farbe(w) { return w ? LW.farbe(doc, w, null) : null; }
    if (zf.kopf && zf.kopfFuellung) s.background = farbe(zf.kopfFuellung) || '';
    if (zf.kopf && zf.kopfText) s.color = farbe(zf.kopfText) || '';
    if (zf.bandHier && !preset) s.background = farbe(zf.bandHier) || '';
    if ('fuellung' in zf && q.fuellung === 'tabelle' && !zf.kopf && !preset && !zf.bandHier) s.background = farbe(zf.fuellung) || 'transparent';
    if ('fuellung' in zf && q.fuellung === 'zelle') s.background = farbe(zf.fuellung) || 'transparent';
    if (zf.farbe) s.color = farbe(zf.farbe) || '';
    if (q.fett === 'zelle') s.fontWeight = zf.fett ? '700' : '400';
    if (zf.ausrichtung && (q.ausrichtung === 'zelle' || !/(^|\s)mitte(\s|$)/.test(zs))) s.textAlign = AUSR[zf.ausrichtung] || '';
    if (zf.senkrecht) s.verticalAlign = SENKR[zf.senkrecht] || '';
    if (zf.linie) { var lc = farbe(zf.linie); if (lc) s.borderColor = lc; }
    if (zf.linienbreite != null) { if (zf.linienbreite > 0) s.borderWidth = zf.linienbreite + 'pt'; else s.borderStyle = 'none'; }
    if (zf.nurWaagrecht === true) { s.borderLeftStyle = 'none'; s.borderRightStyle = 'none'; }
    if (zf.innenV != null) { s.paddingTop = zf.innenV + 'mm'; s.paddingBottom = zf.innenV + 'mm'; }
    if (zf.innenH != null) { s.paddingLeft = zf.innenH + 'mm'; s.paddingRight = zf.innenH + 'mm'; }
  }
  function hatFormate(b) {
    return !!(b.format || b.abw || (b.zeilen || []).some(function (z) { return (z || []).some(function (c) { return c && (c.format || c.abw); }); }));
  }
  /* Anzeige: Stil und Zellenmerkmale als Attribute an die gezeichnete Seite (Editor, PDF, Vorschau, Folien). Das Modell wird nie berührt. */
  function dekoriere(sEl, seite, bearbeitbar, doc) {
    if (!sEl || !seite || !sEl.querySelectorAll) return;
    (seite.rahmen || []).forEach(function (r) {
      (r.bloecke || []).forEach(function (b) {
        if (!b || b.typ !== 'tabelle' || !b.zeilen) return;
        var t = sEl.querySelector('table[data-block="' + b.id + '"]'); if (!t) return;
        var st = stilVon(b, doc), mitFormat = !!LW.zellFormat && hatFormate(b);   // Runde 7 (NF-03)
        if (st === 'standard') { t.removeAttribute('data-stil'); if (!mitFormat) return; } else t.setAttribute('data-stil', st);
        Array.prototype.forEach.call(t.rows, function (tr, ri) {
          var zeile = b.zeilen[ri]; if (!zeile) return;
          var cs = [], ci;
          for (ci = 0; ci < zeile.length; ci++) if (zeile[ci] && !zeile[ci].weg) cs.push(ci);
          Array.prototype.forEach.call(tr.cells, function (td, k) {
            var o = zellStilBasis(b, ri, cs[k] === undefined ? k : cs[k], doc), m = [];
            if (o.fett) m.push('fett');
            if (o.ausrichtung) m.push('mitte');
            if (o.fuellung && !o.ampel) m.push('flaeche');
            if (o.minHoeheMm) m.push('hoch');
            if (o.gestrichelt) m.push('gestrichelt');
            if (m.length) td.setAttribute('data-zs', m.join(' '));
            if (mitFormat) formatAnZelle(td, doc, b, ri, cs[k] === undefined ? k : cs[k]);
            if (o.ampel) {
              td.setAttribute('data-ampel', o.ampel.code); td.setAttribute('data-ampel-text', o.ampel.form + ' ' + o.ampel.text);
              if (!bearbeitbar) { var sp = document.createElement('span'); sp.className = 'lw-ampel-marke'; sp.textContent = o.ampel.form + ' ' + o.ampel.text + ' '; td.insertBefore(sp, td.firstChild); }
            }
          });
        });
      });
    });
  }
  var rendereVor = E.rendereSeite;
  E.rendereSeite = function (seite, opt) {
    var s = rendereVor.apply(this, arguments);
    try { dekoriere(s, seite, !!(opt && opt.bearbeitbar), (opt && opt.doc) || LW.zustand.doc); } catch (e) { console.error('LW Tabellenstil', e); }
    return s;
  };
  function setzeStil(pos, id) {
    if (!STILE.some(function (x) { return x.id === id; })) { ui.toast('Diesen Tabellenstil gibt es nicht.', 'hinweis'); return false; }
    var f = LW.block(pos.blockId);
    if (f && stilVon(f.block) === id) return true;
    var ok = lauf('Tabellenstil', pos, null, function (b) {
      if (id === 'standard' && !b.format) delete b.stil; else b.stil = id;   // mit Tabellenformat steht «Standard» ausdrücklich da, sonst käme der Stil des Formats zurück
      return { zeile: pos.zeile, spalte: pos.spalte };
    });
    return ok;
  }
  function zelleRechteck(pos) {
    var f = LW.block(pos.blockId), sEl = f && E.seiteEl(f.seite.id);
    var tEl = sEl && sEl.querySelector('table[data-block="' + pos.blockId + '"]');
    var z = tEl && tEl.rows[pos.zeile] && tEl.rows[pos.zeile].cells[0];
    return (z || tEl || document.body).getBoundingClientRect();
  }
  LW.befehl('tabelle.stil', {
    titel: 'Tabellenstil', aktiv: imTabelle,
    ausfuehren: function (arg) {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      if (typeof arg === 'string') return setzeStil(pos, arg);
      var f = LW.block(pos.blockId), jetzt = stilVon(f.block), r = zelleRechteck(pos);
      ui.menu(r.left, r.bottom + 4, STILE.map(function (x) {
        return { text: x.name + (x.id === jetzt ? ' (gewählt)' : ''), aktion: function () { setzeStil(pos, x.id); } };
      }));
      return true;
    }
  });
  function ampelGrund() {
    var g = imTabelle(); if (g !== true) return g;
    var p = position(), f = LW.block(p.blockId);
    if (stilVon(f.block) !== 'ampel') return 'Wähle zuerst den Tabellenstil «Ampeltabelle».';
    if (p.zeile < (f.block.kopfzeilen || 0)) return 'Setze die Schreibmarke in eine Zeile unter der Kopfzeile.';
    var z = f.block.zeilen[p.zeile][0];
    return z && !z.weg ? true : 'Diese Zeile hat keine eigene erste Zelle.';
  }
  function setzeAmpel(pos, code) {
    if (code !== 'keine' && !AMPEL[code]) { ui.toast('Diese Ampelfarbe gibt es nicht.', 'hinweis'); return false; }
    return lauf('Ampel setzen', pos, function (b) {
      if (stilVon(b) !== 'ampel') return 'Wähle zuerst den Tabellenstil «Ampeltabelle».';
      var z = b.zeilen[pos.zeile] && b.zeilen[pos.zeile][0];
      if (pos.zeile < (b.kopfzeilen || 0) || !z || z.weg) return 'Hier lässt sich keine Ampel setzen.';
      return null;
    }, function (b) {
      var z = b.zeilen[pos.zeile][0];
      if (code === 'keine') delete z.ampel; else z.ampel = code;
      return { zeile: pos.zeile, spalte: pos.spalte };
    });
  }
  LW.befehl('tabelle.ampel', {
    titel: 'Ampel der Zeile', aktiv: ampelGrund,
    ausfuehren: function (arg) {
      var pos = position(); if (!pos) { ui.toast(GRUND_TAB, 'hinweis'); return false; }
      if (typeof arg === 'string') return setzeAmpel(pos, arg);
      var r = zelleRechteck(pos);
      ui.menu(r.left, r.bottom + 4, AMPEL_REIHE.map(function (c) {
        return { text: AMPEL[c].form + ' ' + AMPEL[c].text, aktion: function () { setzeAmpel(pos, c); } };
      }).concat(['trenner', { text: 'Ohne Ampel', aktion: function () { setzeAmpel(pos, 'keine'); } }]));
      return true;
    }
  });

  /* ---------- Werkzeug (Band W20) und Menü ---------- */
  var MENUE = [
    ['tabelle.zeile-oben', 'Zeile darüber einfügen'], ['tabelle.zeile-unten', 'Zeile darunter einfügen'],
    ['tabelle.spalte-links', 'Spalte links einfügen'], ['tabelle.spalte-rechts', 'Spalte rechts einfügen'], 'trenner',
    ['tabelle.zeile-loeschen', 'Zeile löschen'], ['tabelle.spalte-loeschen', 'Spalte löschen'], 'trenner',
    ['tabelle.kopfzeile', null], ['tabelle.teilen', 'Kopfzeile wiederholen (Tabelle teilen)'], 'trenner',
    ['tabelle.sortieren-auf', 'Sortieren aufsteigend'], ['tabelle.sortieren-ab', 'Sortieren absteigend'],
    ['tabelle.breiten', 'Spaltenbreiten gleichmässig'], ['tabelle.stil', 'Tabellenstil …'], ['tabelle.ampel', 'Ampel der Zeile …'], 'trenner',
    ['tabelle.loeschen', 'Tabelle löschen']
  ];
  function menuEintraege() {
    var p = position(), f = p && LW.block(p.blockId), kopfAn = !!(f && f.block.kopfzeilen > 0);
    return MENUE.map(function (m) {
      if (m === 'trenner') return m;
      var a = LW.befehlAktiv(m[0]), id = m[0];
      var text = m[1] || (kopfAn ? 'Kopfzeile ausschalten' : 'Kopfzeile einschalten');
      return { text: text, gesperrt: a === true ? undefined : (typeof a === 'string' ? a : 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(id); } };
    });
  }
  LW.befehl('tabelle.werkzeug', {
    titel: 'Tabelle', funktion: 'W20',
    aktiv: bereit,
    ausfuehren: function () {
      var pos = position();
      if (!pos) return LW.fuehreAus('tabelle.einfuegen');
      var f = LW.block(pos.blockId), zelle = null, sEl = E.seiteEl(f.seite.id);
      var tEl = sEl && sEl.querySelector('table[data-block="' + f.block.id + '"]');
      if (tEl && tEl.rows[pos.zeile] && tEl.rows[pos.zeile].cells[pos.spalte]) zelle = tEl.rows[pos.zeile].cells[pos.spalte];
      var r = (zelle || tEl || document.body).getBoundingClientRect();
      ui.menu(r.left, r.bottom + 4, menuEintraege());
      return true;
    }
  });
  E.kontext(function (a) {
    if (!a.inTabelle || LW.zustand.modus !== 'bearbeiten') return [];
    return menuEintraege();
  });

  /* ---------- Tasten in Zellen ---------- */
  function wahlIn(zelle, ganz) {
    var r = document.createRange(); r.selectNodeContents(zelle);
    if (!ganz) r.collapse(true);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    if (zelle.scrollIntoView) zelle.scrollIntoView({ block: 'nearest' });
    LW.melde('auswahl');
  }
  function textZwischen(zelle, vonAnfang, knoten, versatz) {
    var r = document.createRange();
    if (vonAnfang) { r.selectNodeContents(zelle); r.setEnd(knoten, versatz); }
    else { r.selectNodeContents(zelle); r.setStart(knoten, versatz); }
    return r.toString();
  }
  function zelleVon(knoten) {
    var k = knoten && knoten.nodeType === 3 ? knoten.parentNode : knoten;
    return k && k.closest ? k.closest('td,th') : null;
  }
  E.taste(function (e, a) {
    if (!a.inTabelle || !a.range) return false;
    var mod = e.metaKey || e.ctrlKey, zelle = a.inTabelle.zelle, rg = a.range;
    var tEl = zelle.closest('table');
    // Auswahl über mehrere Zellen: nichts davon darf die Tabelle zerstören
    var ueber = !rg.collapsed && (zelleVon(rg.startContainer) !== zelleVon(rg.endContainer));
    if (ueber) {
      var zerstoert = e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter' || (mod && /^[xX]$/.test(e.key)) || (e.key.length === 1 && !mod);
      if (zerstoert) { e.preventDefault(); ui.toast('Die Markierung geht über mehrere Zellen. Markiere nur Text in einer Zelle, um ihn zu ändern.', 'hinweis'); return true; }
      return false;
    }
    if (e.key === 'Tab' && !mod && !e.altKey) {
      e.preventDefault();
      var zellen = Array.prototype.slice.call(tEl.querySelectorAll('th,td')), i = zellen.indexOf(zelle);
      if (e.shiftKey) { if (i > 0) wahlIn(zellen[i - 1], true); return true; }
      if (i < zellen.length - 1) { wahlIn(zellen[i + 1], true); return true; }
      if (bereit() !== true) return true;
      // letzte Zelle: neue Zeile am Ende
      var blockId = a.inTabelle.blockId;
      E.syncAusDom();
      var f = LW.block(blockId);
      if (!f) return true;
      var ok = LW.aendern('Zeile anhängen', function () {
        var g = LW.block(blockId); g.block.zeilen.push(neueZeile(spaltenZahl(g.block)));
      }, { seiten: [f.seite.id] });
      if (ok) setzeInZelle(blockId, LW.block(blockId).block.zeilen.length - 1, 0);
      return true;
    }
    if (e.key === 'Enter' && !mod && !e.altKey) {
      e.preventDefault();
      document.execCommand('insertLineBreak');
      return true;
    }
    if ((e.key === 'Backspace' || e.key === 'Delete') && rg.collapsed && !mod) {
      var weg = e.key === 'Backspace'
        ? textZwischen(zelle, true, rg.startContainer, rg.startOffset) === ''
        : textZwischen(zelle, false, rg.startContainer, rg.startOffset) === '';
      if (weg) { e.preventDefault(); return true; }   // am Zellenrand: nichts tun, sonst verschmilzt der Browser Zellen
    }
    return false;
  });

  /* ---------- Merken, wo die Schreibmarke zuletzt in der Tabelle war ---------- */
  LW.an('auswahl', function () {
    var a = E.auswahl();
    if (a.inTabelle) merk = { blockId: a.inTabelle.blockId, zeile: a.inTabelle.zeile, spalte: a.inTabelle.spalte };
    else if (a.rahmenId) merk = null;
  });
  LW.an('doc-geladen', function () { merk = null; });

  /* position(): { blockId, zeile, spalte } der Schreibmarke in einer Tabelle oder null (für 13i-objektformate.js) */
  LW.tabellen = { maxZeilen: MAX_ZEILEN, maxSpalten: MAX_SPALTEN, zahlAus: zahlAus, stile: STILE, ampel: AMPEL, stilVon: stilVon, zellStil: zellStil, varHex: varHex, position: position,
    gitter: { zeileEin: gitterZeileEin, zeileWeg: gitterZeileWeg, spalteEin: gitterSpalteEin, spalteWeg: gitterSpalteWeg, modellSpalte: modellSpalte, anzeigeOrt: anzeigeOrt } };   // U2a: für den Node-Test
  LW.funktionEcht('W20', 'tabelle.werkzeug');
})();

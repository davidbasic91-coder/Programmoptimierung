/* == 76-handzettel.js: Handzettel als PDF (P24). Besitzer: Paket A ==
   Dialog mit 1, 2, 3 (mit Linien für Notizen), 4, 6, 9 Folien je A4-Seite und «Notizenseiten» (Folie oben, Notizen darunter).
   Die Folien kommen aus LW.pdf.bytes(doc, { art: 'pdf' }) (40-export-pdf.js, wie bei der Broschüre) und werden mit pdf-lib verkleinert eingesetzt.
   Kopfzeile: Titel und Seitenzahl, feiner Rahmen um jede Folie. Notiztext in eingebetteter Schrift Inter; lange Notizen laufen auf Folgeseiten weiter.
   Nicht gebaut: Handzettel als Word-Datei (nicht vereinbart), Wahl der Ränder, eigene Kopfzeile, Notizen bei Dokumenten (nur Präsentationen). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;
  var H = LW.handzettel = {};
  var A4 = [595.28, 841.89], RAND = 36, KOPF = 26, LUECKE = 14;

  /* ---------- Schrift Inter als TrueType ---------- */
  /* BUG-16: dieselbe Schrift wie der PDF-Export (LW.pdf.schrift, 40-export-pdf.js). Sie kommt über LW.holeDatei aus dem Eingebetteten und läuft so
     auch ohne Ordner «schriften» neben dem Werkzeug. Früher stand hier ein Nachbau der WOFF2-Umwandlung mit fetch('schriften/…'). */
  function fehlerDe(text) { var e = new Error(text); e.de = true; return e; }
  function schriftTtf(fett) {
    return LW.pdf.schrift(false, fett).catch(function (e) { throw (e && e.de ? e : fehlerDe('Die Schrift für den Handzettel konnte nicht geladen werden.')); });
  }
  function ladeBibliotheken() {
    if (window.PDFLib && window.fontkit) return Promise.resolve();
    return Promise.all([LW.ladeSkript('lib/pdf-lib.min.js'), LW.ladeSkript('lib/fontkit.umd.min.js')]).then(function () {
      if (!window.PDFLib || !window.fontkit) throw new Error('leer');
    }).catch(function () { throw fehlerDe('Die Bibliothek für PDF-Dateien (pdf-lib) konnte nicht geladen werden. Lade die Seite neu und versuche es noch einmal.'); });
  }

  /* ---------- Anordnungen ---------- */
  /* Notizenseiten gibt es nicht im Modus «Lernende» und nicht, wenn beim Export die Fassung «Lernende» gewählt ist. */
  function ohneNotizen() { return LW.zustand.modus === 'lernende' || (LW.fassung && LW.fassung.wahl && LW.fassung.wahl() === 'lern' && LW.fassung.hat(LW.zustand.doc)); }
  var ANORDNUNGEN = [
    { id: '1', name: '1 Folie', n: 1, sp: 1, ze: 1 },
    { id: '2', name: '2 Folien', n: 2, sp: 1, ze: 2 },
    { id: '3', name: '3 Folien mit Linien', n: 3, sp: 1, ze: 3, linien: true },
    { id: '4', name: '4 Folien', n: 4, sp: 2, ze: 2 },
    { id: '6', name: '6 Folien', n: 6, sp: 2, ze: 3 },
    { id: '9', name: '9 Folien', n: 9, sp: 3, ze: 3 },
    { id: 'notizen', name: 'Notizenseiten', n: 1, notizen: true }
  ];
  H.ANORDNUNGEN = ANORDNUNGEN;
  function anordnung(id) { for (var i = 0; i < ANORDNUNGEN.length; i++) if (ANORDNUNGEN[i].id === String(id)) return ANORDNUNGEN[i]; return null; }

  /* ---------- Text umbrechen ---------- */
  function bereinige(text, hat) {
    var fehlend = {}, aus = '';
    Array.from(String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ')).forEach(function (c) {
      var cp = c.codePointAt(0);
      if (c === '\n') { aus += c; return; }
      if (cp < 32 || cp === 127 || (cp >= 0x200B && cp <= 0x200F) || cp === 0xFEFF) return;
      if (!hat(cp)) { fehlend[c] = 1; aus += '?'; return; }
      aus += c;
    });
    return { text: aus, fehlend: Object.keys(fehlend) };
  }
  /* Bricht Absätze (Zeilenumbruch \n) auf die Breite um. Leere Zeilen bleiben als Absatzabstand. */
  function umbrechen(text, font, gr, breite) {
    var zeilen = [];
    text.split('\n').forEach(function (absatz) {
      if (!absatz.trim()) { zeilen.push(''); return; }
      var akt = '';
      absatz.split(/ +/).forEach(function (wort) {
        if (!wort) return;
        var probe = akt ? akt + ' ' + wort : wort;
        if (font.widthOfTextAtSize(probe, gr) <= breite) { akt = probe; return; }
        if (akt) { zeilen.push(akt); akt = ''; }
        while (font.widthOfTextAtSize(wort, gr) > breite) {      // ein einzelnes, zu langes Wort an der Breite trennen
          var k = wort.length;
          while (k > 1 && font.widthOfTextAtSize(wort.slice(0, k), gr) > breite) k--;
          zeilen.push(wort.slice(0, k)); wort = wort.slice(k);
        }
        akt = wort;
      });
      if (akt) zeilen.push(akt);
    });
    return zeilen;
  }

  /* ---------- Erzeugen ---------- */
  /* opt.art: Anordnungs-ID. Gibt { bytes, seiten, hinweise } zurück. */
  H.erzeuge = function (doc, opt) {
    opt = opt || {};
    var an = anordnung(opt.art || '4');
    if (!an) return Promise.reject(fehlerDe('Diese Anordnung gibt es nicht.'));
    if (!doc || !doc.seiten || !doc.seiten.length) return Promise.reject(fehlerDe('Es gibt keine Folien für den Handzettel.'));
    var L, quelle, pdf, fonts = {}, hinweise = [], hat;
    return LW.pdf.bytes(doc, { art: 'pdf' }).then(function (bytes) {
      hinweise = (LW.pdf.letzterBericht || []).slice();
      return ladeBibliotheken().then(function () { return Promise.all([schriftTtf(false), schriftTtf(true)]); }).then(function (x) {
        L = window.PDFLib;
        fonts.t = x[0]; fonts.f = x[1];
        return Promise.all([L.PDFDocument.load(bytes), L.PDFDocument.create()]);
      });
    }).then(function (zwei) {
      quelle = zwei[0]; pdf = zwei[1];
      pdf.registerFontkit(window.fontkit);
      var fk = window.fontkit.create(fonts.t.sfnt);
      hat = function (cp) { try { return fk.hasGlyphForCodePoint(cp); } catch (e) { return true; } };
      return Promise.all([pdf.embedFont(fonts.t.sfnt, { subset: true }), pdf.embedFont(fonts.f.sfnt, { subset: true })]);
    }).then(function (f) {
      var font = f[0], fett = f[1], seitenQ = quelle.getPages();
      seitenQ.forEach(function (p) { if (!p.node.Contents()) p.pushOperators(L.pushGraphicsState(), L.popGraphicsState()); });
      return pdf.embedPages(seitenQ).then(function (eingebettet) {
        var n = Math.min(seitenQ.length, doc.seiten.length);
        var titel = bereinige(doc.titel || 'Ohne Titel', hat), fehlend = titel.fehlend.slice();
        var plan = [], i, breite = A4[0] - 2 * RAND;
        var grau = L.rgb(0.55, 0.5, 0.45), dunkel = L.rgb(0.17, 0.06, 0.05);
        if (an.notizen) {
          var sw = Math.min(breite, 440), sk = sw / seitenQ[0].getWidth(), sh = seitenQ[0].getHeight() * sk;
          var ersterRest = A4[1] - RAND - KOPF - sh - 22 - RAND, folgeRest = A4[1] - RAND - KOPF - 22 - RAND, zh = 14;
          for (i = 0; i < n; i++) {
            var b = bereinige(doc.seiten[i].notizen, hat); b.fehlend.forEach(function (c) { if (fehlend.indexOf(c) < 0) fehlend.push(c); });
            var zeilen = umbrechen(b.text, font, 10.5, breite);
            while (zeilen.length && zeilen[zeilen.length - 1] === '') zeilen.pop();
            var passt = Math.max(1, Math.floor(ersterRest / zh)), erste = zeilen.slice(0, passt), rest = zeilen.slice(passt);
            plan.push({ art: 'notiz', folie: i, zeilen: erste, fortsetzung: false });
            var folgePro = Math.max(1, Math.floor(folgeRest / zh));
            while (rest.length) { plan.push({ art: 'notiz', folie: i, zeilen: rest.slice(0, folgePro), fortsetzung: true }); rest = rest.slice(folgePro); }
          }
        } else {
          for (i = 0; i < n; i += an.n) plan.push({ art: 'raster', ab: i });
        }
        var summe = plan.length;
        function kopf(page, nr) {
          var rechts = 'Seite ' + nr + ' von ' + summe, rb = font.widthOfTextAtSize(rechts, 9);
          var t = titel.text, tg = 11;
          while (t.length > 1 && fett.widthOfTextAtSize(t, tg) > breite - rb - 16) t = t.slice(0, -2);
          if (t !== titel.text) t += '…';
          if (t !== titel.text && !hat(0x2026)) t = t.replace(/…$/, '...');
          page.drawText(t, { x: RAND, y: A4[1] - RAND - 10, size: tg, font: fett, color: dunkel });
          page.drawText(rechts, { x: A4[0] - RAND - rb, y: A4[1] - RAND - 9, size: 9, font: font, color: grau });
          page.drawLine({ start: { x: RAND, y: A4[1] - RAND - 16 }, end: { x: A4[0] - RAND, y: A4[1] - RAND - 16 }, thickness: 0.5, color: grau });
        }
        function folie(page, idx, x, yOben, w) {
          var q = seitenQ[idx], sk = w / q.getWidth(), h = q.getHeight() * sk;
          page.drawPage(eingebettet[idx], { x: x, y: yOben - h, xScale: sk, yScale: sk });
          page.drawRectangle({ x: x, y: yOben - h, width: w, height: h, borderColor: grau, borderWidth: 0.5 });
          return h;
        }
        plan.forEach(function (p, k) {
          var page = pdf.addPage(A4), nr = k + 1;
          kopf(page, nr);
          var oben = A4[1] - RAND - KOPF;
          if (p.art === 'raster') {
            var spW = an.linien ? 270 : (breite - (an.sp - 1) * LUECKE) / an.sp;
            var zeH = (oben - RAND - (an.ze - 1) * LUECKE) / an.ze;
            for (var j = 0; j < an.n; j++) {
              var idx = p.ab + j; if (idx >= n) break;
              var sp = j % an.sp, ze = Math.floor(j / an.sp);
              var x = RAND + sp * (spW + LUECKE), y = oben - ze * (zeH + LUECKE);
              var w = spW, q = seitenQ[idx];
              if (q.getHeight() * (w / q.getWidth()) > zeH) w = zeH * q.getWidth() / q.getHeight();   // sehr hohe Seiten: nach der Zellenhöhe richten
              var h = folie(page, idx, x, y, w);
              if (an.linien) {
                var lx = x + spW + 22, lb = A4[0] - RAND - lx, linien = 6, abst = h / linien;
                for (var m = 1; m <= linien; m++) page.drawLine({ start: { x: lx, y: y - m * abst + 4 }, end: { x: lx + lb, y: y - m * abst + 4 }, thickness: 0.5, color: grau });
              }
            }
          } else {
            var sw2 = Math.min(breite, 440);
            var yText = oben;
            if (!p.fortsetzung) {
              var hh = folie(page, p.folie, RAND, oben - 2, sw2);
              page.drawText('Folie ' + (p.folie + 1), { x: RAND, y: oben - 2 - hh - 14, size: 9, font: fett, color: grau });
              yText = oben - 2 - hh - 22 - 10;
            } else {
              page.drawText('Folie ' + (p.folie + 1) + ' (Fortsetzung der Notizen)', { x: RAND, y: oben - 10, size: 9, font: fett, color: grau });
              yText = oben - 22 - 10;
            }
            if (!p.fortsetzung && !p.zeilen.length) page.drawText('Keine Notizen zu dieser Folie.', { x: RAND, y: yText, size: 10.5, font: font, color: grau });
            p.zeilen.forEach(function (z, zi) { if (z) page.drawText(z, { x: RAND, y: yText - zi * 14, size: 10.5, font: font, color: dunkel }); });
          }
        });
        if (fehlend.length) hinweise.push('Diese Zeichen hat die Schrift Inter nicht; im Handzettel steht dafür ein Fragezeichen: ' + fehlend.join(' '));
        pdf.setTitle((doc.titel || 'Ohne Titel') + ' (Handzettel)', { showInWindowTitleBar: true });
        pdf.setCreator('Lernwerkzeug'); pdf.setProducer('Lernwerkzeug (pdf-lib)'); pdf.setLanguage(String(doc.sprache || 'de-CH'));
        pdf.setCreationDate(new Date()); pdf.setModificationDate(new Date());
        return pdf.save().then(function (b) { return { bytes: b instanceof Uint8Array ? b : new Uint8Array(b), seiten: summe, hinweise: hinweise }; });
      });
    });
  };

  /* ---------- Dialog ---------- */
  function mini(a) {
    var NS = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 36 50'); s.setAttribute('class', 'lw-hz-bild'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    function r(x, y, w, h, voll) { var e = document.createElementNS(NS, 'rect'); e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('width', w); e.setAttribute('height', h); e.setAttribute('fill', voll ? 'currentColor' : 'none'); e.setAttribute('stroke', 'currentColor'); e.setAttribute('stroke-width', '1'); e.setAttribute('opacity', voll ? '.25' : '.8'); s.appendChild(e); }
    function l(x1, y1, x2) { var e = document.createElementNS(NS, 'line'); e.setAttribute('x1', x1); e.setAttribute('y1', y1); e.setAttribute('x2', x2); e.setAttribute('y2', y1); e.setAttribute('stroke', 'currentColor'); e.setAttribute('stroke-width', '.8'); e.setAttribute('opacity', '.6'); s.appendChild(e); }
    r(1, 1, 34, 48, false);
    if (a.notizen) { r(5, 5, 26, 15, true); for (var i = 0; i < 4; i++) l(5, 27 + i * 5, 31); return s; }
    var sp = a.sp, ze = a.ze, bw = a.linien ? 16 : (30 - (sp - 1) * 2) / sp, bh = (42 - (ze - 1) * 2) / ze, hh = Math.min(bh, bw * 9 / 16);
    for (var z = 0; z < ze; z++) for (var c = 0; c < sp; c++) { r(3 + c * (bw + 2), 5 + z * (bh + 2), bw, hh, true); if (a.linien) for (var k = 1; k <= 3; k++) l(22, 5 + z * (bh + 2) + k * hh / 3.2, 33); }
    return s;
  }
  var laeuft = false;
  function dateiname(doc, a) {
    var t = String(doc.titel || 'Ohne Titel').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Ohne Titel';
    return t + ' (Handzettel ' + (a.notizen ? 'Notizenseiten' : a.n + ' je Seite') + ').pdf';
  }
  H.speichere = function (artId) {
    var a = anordnung(artId), d = LW.zustand.doc;
    if (!a || !d) return Promise.resolve(false);
    if (a.notizen && ohneNotizen()) { ui.toast('Für Lernende gibt es keine Notizenseiten.', 'hinweis'); return Promise.resolve(false); }
    if (laeuft) { ui.toast('Der Handzettel wird schon erstellt. Einen Moment bitte.', 'hinweis'); return Promise.resolve(false); }
    laeuft = true;
    LW.editor.syncAusDom();
    var doc = LW.fassung ? LW.fassung.fuerExport(d) : d;
    var fp = ui.fortschritt ? ui.fortschritt('Der Handzettel wird erstellt …') : null;
    if (!fp) ui.toast('Der Handzettel wird erstellt …', 'hinweis');
    return H.erzeuge(doc, { art: a.id }).then(function (r) {
      return LW.herunterladen(dateiname(doc, a), r.bytes).then(function (ok) {
        if (fp) fp.weg();
        if (ok !== false && r.hinweise.length) ui.toast('Nicht ganz übernommen: ' + r.hinweise.join(' '), 'hinweis', { dauer: 15000 });
        return ok !== false;
      });
    }).catch(function (e) {
      console.error('LW Handzettel', e);
      if (fp) { fp.weg(); }
      if (ui.fehler) ui.fehler('Der Handzettel liess sich nicht erstellen', e); else ui.toast('Der Handzettel liess sich nicht erstellen. Versuche es noch einmal.', 'fehler');
      return false;
    }).then(function (x) { laeuft = false; return x; });
  };

  function dialog() {
    var d = LW.zustand.doc, merk = (LW.ablage.gemerkt('handzettel', {}) || {}), wahl = anordnung(merk.art) ? merk.art : '4';
    var gruppe = el('div', { class: 'lw-hz-raster', role: 'radiogroup', 'aria-label': 'Anordnung auf der Seite' }), knoepfe = [];
    function setze(id, fokus) {
      wahl = id;
      knoepfe.forEach(function (k) { var an = k.getAttribute('data-art') === id; k.setAttribute('aria-checked', an ? 'true' : 'false'); k.tabIndex = an ? 0 : -1; if (an && fokus) k.focus(); });
      beschr.textContent = anordnung(id).notizen ? 'Jede Folie oben auf einer Seite, deine Notizen als Text darunter. Lange Notizen laufen auf einer Folgeseite weiter.'
        : anordnung(id).linien ? 'Drei Folien links, rechts Linien zum Mitschreiben.' : 'Folien in Reihenfolge, mit feinem Rahmen und Kopfzeile.';
    }
    var beschr = el('p', { class: 'lw-text-leise' }), dlg = null;
    var liste = ANORDNUNGEN.filter(function (a) { return !(a.notizen && ohneNotizen()); });   // Lernende sehen keine Notizen
    if (!liste.some(function (a) { return a.id === wahl; })) wahl = '4';
    liste.forEach(function (a, i) {
      var k = el('button', { type: 'button', class: 'lw-hz-wahl lw-wahlkarte lw-w', role: 'radio', 'aria-label': a.name, data: { art: a.id }, on: {
        click: function () { setze(a.id); },
        keydown: function (e) {
          var dl = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); setze(a.id); var hk = dlg && dlg.fuss.querySelector('.lw-knopf--haupt'); if (hk) hk.click(); return; }
          if (dl) { e.preventDefault(); e.stopPropagation(); setze(liste[(i + dl + liste.length) % liste.length].id, true); }
        } } }, [mini(a), el('span', { class: 'lw-hz-name', text: a.name })]);
      knoepfe.push(k); gruppe.appendChild(k);
    });
    var inhalt = el('div', { class: 'lw-handzettel' }, [
      el('p', { class: 'lw-text-leise', text: 'Ein PDF zum Ausdrucken. Wähle, wie viele Folien auf eine Seite kommen.' }),
      gruppe, beschr,
      el('p', { class: 'lw-text-leise', text: 'Notizenseiten enthalten deine Notizen. Gib sie nur weiter, wenn sie für Lernende gedacht sind.' })
    ]);
    setze(wahl);
    dlg = ui.dialog({ titel: 'Handzettel', inhalt: inhalt, breite: 520, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Als PDF speichern', art: 'haupt', aktion: function () { LW.ablage.merke('handzettel', { art: wahl }); H.speichere(wahl); return true; } }
    ] });
    setTimeout(function () { var k = knoepfe.filter(function (x) { return x.tabIndex === 0; })[0]; if (k) k.focus(); }, 0);
    return true;
  }

  LW.befehl('handzettel.zeigen', {
    titel: 'Handzettel (PDF) …', funktion: 'P24',
    aktiv: function () {
      var d = LW.zustand.doc;
      if (!d) return 'Öffne zuerst ein Dokument.';
      if (d.art !== 'praesentation') return 'Handzettel gibt es nur für Präsentationen.';
      return d.seiten.length ? true : 'Es gibt keine Folien für den Handzettel.';
    },
    ausfuehren: function () { return LW.befehlAktiv('handzettel.zeigen') === true ? dialog() : false; }
  });
  LW.funktionEcht('P24', 'handzettel.zeigen');   // belegt durch tests/test_handzettel.py
})();

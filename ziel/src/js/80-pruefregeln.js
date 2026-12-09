/* == 80-pruefregeln.js: Prüfregeln auf freiem Text, Zeitbilanz, Lernziele-Abdeckung (Paket R, Stufe 1 der Studio-Funktionen) ==
   Herkunft: Basic Skills Studio, web/regeln/regelmotor.js, Davids eigener Code, angepasst: kein import/export, keine Studio-Eingabeform (inhalt.json),
   sondern freie Blöcke des Lernwerkzeugs. Übernommen sind die Regeln und Prüffunktionen der Klasse (a) (Operatoren, «beurteilen/bewerten»,
   zweiter Operator, Satzlänge, 5-Minuten-Raster, Schritte je Auftrag, Quellenformat, Glossar). Die Texte der Befunde sind in einfacher Sprache
   ohne Kürzel (B5): «Seite n, «Überschrift»» nennt die Stelle, dann sagt der Satz, was nicht stimmt und was du tun kannst. Schwellen und Listen stehen in 80-pruefregeln-daten.js (regeln.json des Studios).
   Aus web/regeln/befunde.js ist nur die Idee übernommen, Befunde als Hinweise zu zeigen (kein Code). Siehe docs/lizenz-paket-r.md.

   So liest die Prüfung freien Text (keine Struktur wird erfunden):
     Schritt   = Absatz mit Nummernliste, oder ein Eintrag eines Kastens «Schritte». Eine Reihe aufeinanderfolgender nummerierter Absätze ist ein Auftrag.
     Auftrag   = Überschrift (Formatvorlage mit Ebene > 0); «Seite n, «Überschrift»» nennt die Stelle.
     Zeit      = Absatz direkt unter der Überschrift, der genau «<n> Min.» heisst (wie im Studio: nur diese Form).
     Quelle    = Absatz «Quelle: …» (oder «Quellen: …»). Fehlt er, gibt es keinen Befund (es gibt kein Pflichtfeld).
     Glossar   = Überschrift «Glossar», danach eine Tabelle mit zwei Spalten (Zeilen nach den Kopfzeilen sind die Einträge).
     Kasten    = Baustein «Kasten» der Art «Schritte» (steps): jeder nicht leere Eintrag ist ein Schritt, der Kasten ist ein Auftrag für sich (Schritte-Regeln:
                 schritte-anzahl, Operatoren, beurteilen/bewerten, Satzlänge). Befund liegt auf dem Kasten-Block. Geprüft werden nur die Einträge, nie die
                 Lösung der Lehrperson (block.loesung), auch nicht in Lehrfassung. Die anderen Arten (Kernfrage, Quelle, Merken …) prüft keine Regel: Ihre
                 Bedeutung im Studio (Ankerfrage, Quelle im Format A-GB…) lässt sich aus der Art nicht belastbar lesen.
   Stufe 4 (27.11.2026): Teile, Phasen, «nutzt», Fälle, Lernziel je Auftrag und Minuten je Teil kommen aus den Bausteinen «Teil», «Ankerfall» und dem
   Auftragskopf (siehe struktur() unten). Ohne diese Bausteine melden die Regeln dazu nichts (keine Scheinbefunde).

   Modell-Nachträge (optionale Schlüssel am Dokumentkopf, nie leer gespeichert):
     doc.sollMinuten  ganze Zahl 1 bis 3000 (Sollzeit der Zeitbilanz)
     doc.lernziele    Liste von { id, text, k? } (k = 'K1' bis 'K5', Stufe 4; id = Nummer oder '' ohne Nummer; höchstens 100 Einträge, Text höchstens 300 Zeichen)
   Gemerkt über LW.ablage.merke: 'pruefregeln-aus' (Liste der ausgeschalteten Regeln, gilt für die Person, nicht fürs Dokument), 'pruefregeln-laufend' (Hinweise im Panel, Standard aus).
   Befehle: pruefregeln.zeigen, pruefregeln.zeit, pruefregeln.lernziele.
   Schnittstelle: LW.regeln.pruefe(doc, { aus: [ids] }) -> [{ regel, stufe: 'rot', text, blockId, seitenId }], .einstufung(), .zeitbilanz(doc),
   .lernzieleLesen(text), .abdeckungText(text, lernziele), .abdeckung(doc, lernziele?), .laeufe (Zähler für Tests). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, D = LW.dossier, DATEN = LW.pruefregelnDaten;
  var R = LW.regeln = { laeufe: 0 };
  var PAUSE = 1200, MAX_HINWEISE = 60;

  /* ---------- Einstufung der 28 Regeln des Studios ---------- */
  var LAEUFT = ['zeit-raster', 'schritte-anzahl', 'kein-beurteilen-bewerten', 'operator-erstes-wort', 'operator-zweiter', 'operator-zweiter-satz',
    'satz-max-woerter', 'quelle-format', 'glossar-anzahl', 'glossar-definition', 'sozialform', 'fertig-anzahl',
    /* Stufe 4: laufen auf den Bausteinen «Teil», «Ankerfall», Auftragskopf (Phase, Lernziel, Nutzt), «Fertig, wenn», «Schneller fertig», «Hilfe» */
    'faelle-struktur', 'phasen-abfolge', 'nutzt-ausgefuellt', 'sicherung-zitiert-frage', 'ankerfrage-in-sicherung', 'verweise-nur-zurueck',
    'zeitbudget-teil-lernzeit', 'auftragsdichte', 'k-reihenfolge', 'k-lernziel-teil', 'k-sicherung-teil', 'lernziel-abgedeckt'];
  /* Seit Stufe 4 wartet keine Regel mehr auf fehlende Struktur. */
  var WARTET = {};
  var NICHT = {
    'schneller-sicherung-optional': 'Die Regel erzeugt im Studio selbst keinen Befund.',
    'fassungen-kind-mmb': 'Die Fassungen «Kind» und «MmB» des Studios gibt es im Lernwerkzeug so nicht.',
    'faelle-erst-ab-version': 'Gilt im Studio nur bis Regelversion 2. Das Lernwerkzeug prüft nach der neuesten Version 4, dort gelten Fälle.',
    'zeitbudget-teil': 'Gilt im Studio nur bis Regelversion 3. In Version 4 ersetzt sie die Regel «Lernzeit minus Reserve».'
  };
  function regelDaten(id) { var r = DATEN.regeln, i; for (i = 0; i < r.length; i++) if (r[i].id === id) return r[i]; return null; }
  function S(id) { var r = regelDaten(id); return r ? r.schwellen : {}; }
  R.einstufung = function () {
    return { laeuft: LAEUFT.slice(), wartet: Object.keys(WARTET), nichtAnwendbar: Object.keys(NICHT), gruende: Object.assign({}, WARTET, NICHT) };
  };

  /* ---------- Hilfen aus dem Studio (regelmotor.js), unverändert ---------- */
  var OPERATOREN = {}, KEIN = {};
  DATEN.listen.operatoren.werte.forEach(function (w) { OPERATOREN[w] = true; });
  S('kein-beurteilen-bewerten').woerter.forEach(function (w) { KEIN[w] = true; });
  var K6_AB = regelDaten('kein-beurteilen-bewerten').ab_version;
  var UND_SIE = /(?<![\p{L}\p{N}_])und ([\p{L}\p{N}_]+) Sie(?![\p{L}\p{N}_])/gu;
  var K6_SIE = /(?<![\p{L}\p{N}_])([\p{L}\p{N}_]+)[,:;»“”"')]*\s+[Ss]ie(?![\p{L}\p{N}_])/gu;
  var WORT_SIE = /(?<![\p{L}\p{N}_])([\p{L}\p{N}_]+)[,:;»“”"')]*\s+Sie(?![\p{L}\p{N}_])/gu;
  var ZITAT = /«[^»]*»|„[^“”]*[“”]|"[^"]*"/gu;
  function kurz(s, n) { return Array.from(s).slice(0, n).join(''); }
  function saetze(text) { return text.split(/(?<=[.!?»])\s+/u).filter(function (s) { return s.trim() !== ''; }); }
  function woerter(s) { return (s.match(/[\p{L}\p{N}_\-]+/gu) || []).length; }
  function zitateLeer(t) { return t.replace(ZITAT, function (x) { return ' '.repeat(x.length); }); }
  function o2Treffer(schritt, undStellen) {
    var t = zitateLeer(schritt), anfang = t.length - t.trimStart().length, treffer = [];
    var enden = Array.from(t.matchAll(/(?<=[.!?»])\s+/gu)).map(function (x) { return x.index; }).concat([t.length]);
    Array.from(t.matchAll(WORT_SIE)).forEach(function (m) {
      var wort = m[1], w = wort.toLowerCase();
      if (m.index === anfang || undStellen.has(m.index) || !OPERATOREN[w] || KEIN[w]) return;
      if ((w === 'stellen' || w === 'setzen') && /^\s+sich(?![\p{L}\p{N}_])/u.test(t.slice(m.index + m[0].length))) return;
      var ende = enden.find(function (e) { return e >= m.index + m[0].length; });
      if (t.slice(0, ende).trimEnd().endsWith('?')) return;
      treffer.push(wort);
    });
    return treffer;
  }
  function k6Treffer(text, ohneAnfang) {
    var anfang = text.length - text.trimStart().length;
    return Array.from(text.matchAll(K6_SIE)).filter(function (m) { return KEIN[m[1].toLowerCase()] && !(ohneAnfang && m.index === anfang); }).map(function (m) { return m[1]; });
  }

  /* ---------- Freien Text lesen ---------- */
  function ueberschriftEbene(doc, b) { var v = doc.vorlagen && doc.vorlagen[b.vorlage]; return v && +v.ebene > 0 ? +v.ebene : 0; }
  function lies(doc) {
    var items = [], runs = [], zeiten = [], glossare = [], fertige = {}, kopfIdAkt = null, kopfSeite = null;
    (doc.seiten || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        var titel = null, vorher = null, lauf = null;
        (r.bloecke || []).forEach(function (b) {
          if (b.typ === 'tabelle') {
            lauf = null;
            if (vorher && vorher.ebene > 0 && vorher.text.toLowerCase() === 'glossar' && (b.spalten || []).length === 2) {
              var rows = (b.zeilen || []).slice(+b.kopfzeilen || 0).map(function (z) {
                return [0, 1].map(function (i) { var c = z && z[i]; return c && !c.weg ? D.textOhne(c.html || '') : ''; });
              });
              glossare.push({ blockId: b.id, seitenId: s.id, nr: si + 1, rows: rows });
            }
            vorher = null; return;
          }
          if (b.typ === 'kasten' && (b.art === 'meta' || b.art === 'end')) {
            lauf = null;
            var kopfId = vorher && vorher.ebene > 0 ? vorher.blockId : (kopfIdAkt && kopfSeite === s.id ? kopfIdAkt : b.id), mk = { blockId: b.id, seitenId: s.id, nr: si + 1, titel: titel, pos: items.length };
            var eint = (Array.isArray(b.eintraege) ? b.eintraege : []).map(function (e) { return { titel: D.textOhne(String((e && e.titel) || '')).toLowerCase(), text: D.textOhne(String((e && e.text) || '')) }; });
            if (b.art === 'end') {
              var fg = fertige[kopfId] || (fertige[kopfId] = { it: mk, n: 0 });
              eint.forEach(function (e) { if (e.text) fg.n++; });
            } else eint.forEach(function (e) {
              var zm2 = e.titel === 'zeit' && /^(\d+)\s*(?:Min\.?|Minuten)$/i.exec(e.text);
              if (zm2) { var m = parseInt(zm2[1], 10); items.push(Object.assign({ zeit: m, text: '', kopfId: kopfId }, mk)); zeiten.push({ minuten: m, titel: titel || '', seitenId: s.id, blockId: b.id, nr: si + 1, kopfId: kopfId }); }
              if (e.titel === 'sozialform' && e.text) items.push(Object.assign({ sozial: e.text.split(/\s*(?:[,;\/]|\bund\b)\s*/i).filter(Boolean), text: '' }, mk));
            });
            return;
          }
          if (b.typ === 'kasten' && b.art === 'steps') {
            lauf = null; vorher = null;
            var kl = [];
            (Array.isArray(b.eintraege) ? b.eintraege : []).forEach(function (e) {
              var et = D.textOhne((e && e.text) || '');
              if (!et) return;
              var ki = { block: b, blockId: b.id, seitenId: s.id, nr: si + 1, text: et, ebene: 0, nummer: true, titel: titel, pos: items.length, schritt: kl.length + 1, lauf: kl };
              kl.push(ki); items.push(ki);
            });
            if (kl.length) runs.push(kl);
            return;
          }
          if (b.typ !== 'absatz' && b.typ) { lauf = null; vorher = null; return; }
          var eb = ueberschriftEbene(doc, b), text = D.textOhne(b.html || '');
          var it = { block: b, blockId: b.id, seitenId: s.id, nr: si + 1, text: text, ebene: eb, nummer: !!(b.liste && b.liste.art === 'nummer'), titel: titel, pos: items.length };
          if (eb > 0 && text) { titel = text; it.titel = text; kopfIdAkt = b.id; kopfSeite = s.id; }
          var zm = !eb && vorher && vorher.ebene > 0 && /^(\d+) Min\.$/.exec(text);
          if (zm) { it.zeit = parseInt(zm[1], 10); it.kopfId = vorher.blockId; zeiten.push({ minuten: it.zeit, titel: vorher.text, seitenId: s.id, blockId: b.id, nr: si + 1, kopfId: vorher.blockId }); }
          var qm = !eb && /^Quellen?:\s*(.*)$/i.exec(text);
          if (qm) it.quelle = qm[1].trim();
          if (it.nummer) { if (!lauf) { lauf = []; runs.push(lauf); } lauf.push(it); it.schritt = lauf.length; it.lauf = lauf; } else lauf = null;
          items.push(it); vorher = it;
        });
      });
    });
    var gz = {};   // der Befund zur Zeit eines Auftrags kommt nur einmal
    items = items.filter(function (it) { if (it.zeit === undefined || !it.kopfId) return true; if (gz[it.kopfId]) return false; gz[it.kopfId] = 1; return true; });
    var gesehen = {};   // je Auftrag zählt die Zeit nur einmal (Absatz «n Min.» oder Auftragskopf)
    zeiten = zeiten.filter(function (z) { if (z.kopfId && gesehen[z.kopfId]) return false; if (z.kopfId) gesehen[z.kopfId] = 1; return true; });
    return { items: items, runs: runs, zeiten: zeiten, glossare: glossare, fertige: fertige };
  }
  function wo(it) { return 'Seite ' + it.nr + (it.titel ? ', «' + kurz(it.titel, 40) + '»' : ''); }
  /* Beispiele für erlaubte erste Wörter eines Schritts (stehen alle in der Liste «operatoren») */
  var BEISPIELE = '«nennen», «beschreiben» oder «erklären»', ERSATZ_K6 = '«begründen» oder «vergleichen»';

  /* ---------- Stufe 4: Struktur aus den Bausteinen lesen (Teil, Ankerfall, Auftragskopf, Fertig/Schneller/Hilfe) ----------
     Vorbild: Studio regeln/abbildung.js (bildeEingabe) und die Eingabeform von regelmotor.js; nichts wird geraten.
     Teil      = Baustein «Teil»; alles danach bis zum nächsten Teil gehört dazu. Ohne Baustein «Teil» ist das Dokument ein Teil 1 (ohne Minuten, ohne Lernziele).
                 Felder (Überschrift des Eintrags, Gross/Klein egal): Minuten, Lernziele (z. B. «1, 2»), Lerncheck (Min.), Fall (Nummer), Organisation, Pause (Min.).
     Auftrag   = Abschnitt (ab einer Überschrift bis zur nächsten) mit einem Auftragskopf. Felder: Zeit, Sozialform, Hilfsmittel, Phase, Lernziel, Nutzt.
                 Nummeriert je Teil wie im Studio (Einstieg und Sicherung zählen mit).
     Schritte  = nummerierte Absätze und Einträge eines Kastens «Schritte» im Abschnitt; Fertig = Einträge «Fertig, wenn»; Schneller/Hilfe = Text der Bausteine.
     Ankerfall = Baustein «Ankerfall»: Text = Fall, Einträge = Fragen. Mehrere Ankerfälle = Fälle (Fall 1, 2 … in Dokumentreihenfolge), dann nennt jeder Teil seinen Fall.
     Lernziel  = Nummer aus doc.lernziele (zuerst die eigene Nummer, sonst die Position 1, 2 …); K-Stufe = doc.lernziele[i].k ('K1' … 'K5'). */
  var PHASEN = { einstieg: 'Einstieg', erarbeitung: 'Erarbeitung', sicherung: 'Sicherung', ergebnissicherung: 'Sicherung' };
  function felder(b) {
    var o = {};
    (Array.isArray(b.eintraege) ? b.eintraege : []).forEach(function (e) {
      var k = D.textOhne(String((e && e.titel) || '')).trim().toLowerCase();
      if (k && !(k in o)) o[k] = D.textOhne(String((e && e.text) || '')).trim();
    });
    return o;
  }
  function minuten(s) { var m = /^(\d+)\s*(?:Min\.?|Minuten)?$/i.exec(String(s || '').trim()); return m ? parseInt(m[1], 10) : null; }
  function zielIndex(doc, s) {
    var lz = Array.isArray(doc.lernziele) ? doc.lernziele : [], t = String(s || '').trim().replace(/^(?:lernziel|lz)\s*/i, '').replace(/\.$/, '');
    if (!t) return null;
    for (var i = 0; i < lz.length; i++) if (lz[i] && lz[i].id && String(lz[i].id).toLowerCase() === t.toLowerCase()) return i;
    if (/^\d+$/.test(t) && +t >= 1 && +t <= lz.length) return +t - 1;
    return null;
  }
  function zielListe(doc, s) {
    var out = [];
    String(s || '').split(/\s*(?:[,;]|\bund\b)\s*/i).forEach(function (x) { var i = zielIndex(doc, x); if (i !== null && out.indexOf(i) < 0) out.push(i); });
    return out;
  }
  function lernzielK(doc, i) {
    var lz = Array.isArray(doc.lernziele) ? doc.lernziele : [];
    if (i === null || i === undefined || !lz[i]) return null;
    var m = /^K([1-5])$/.exec(String(lz[i].k || ''));
    return m ? +m[1] : null;
  }
  function struktur(doc) {
    if (doc && doc.lernpfad && LW.pruefregelnLp) return LW.pruefregelnLp.struktur(doc);   // Lernpfad-Dokument: Studio-Arten (80-pruefregeln-lp.js)
    var teile = [], faelle = [], abschnitte = [], akt = null, sek = null, ord = 0;
    function teil() { if (!akt) { akt = { nr: teile.length + 1, implizit: true, auftraege: [], ziele: [], minuten: null }; teile.push(akt); } return akt; }
    function neuerAbschnitt(titel, s, si, blockId) { sek = { titel: titel, seitenId: s.id, nr: si + 1, blockId: blockId, schritte: [], fertig: [], schneller: null, hilfe: null, meta: null }; abschnitte.push(sek); return sek; }
    (doc.seiten || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          if (!b) return;
          ord++;
          if (b.typ === 'kasten' && b.art === 'teil') {
            var f = felder(b);
            akt = { nr: teles(), implizit: false, blockId: b.id, seitenId: s.id, titel: D.textOhne(b.text || '').trim(), auftraege: [], pos: ord,
              minuten: minuten(f.minuten), lerncheck: minuten(f.lerncheck), organisation: minuten(f.organisation), pause: minuten(f.pause),
              ziele: zielListe(doc, f.lernziele), fallRoh: f.fall || '' };
            teile.push(akt); sek = null; return;
          }
          if (b.typ === 'kasten' && b.art === 'ankerfall') {
            var fr = (Array.isArray(b.eintraege) ? b.eintraege : []).map(function (e) { return D.textOhne(String((e && e.text) || '')).trim(); }).filter(Boolean);
            faelle.push({ nr: faelle.length + 1, blockId: b.id, seitenId: s.id, pos: ord, titel: D.textOhne(String(b.titel || '')).trim(), text: D.textOhne(b.text || '').trim(), fragen: fr });
            return;
          }
          if ((b.typ === 'absatz' || !b.typ) && ueberschriftEbene(doc, b) > 0 && D.textOhne(b.html || '').trim()) { neuerAbschnitt(D.textOhne(b.html || '').trim(), s, si, b.id); return; }
          if (!sek) neuerAbschnitt(null, s, si, b.id);
          if (b.typ === 'kasten' && b.art === 'meta') {
            if (sek.meta) neuerAbschnitt(sek.titel, s, si, b.id);
            var m = felder(b), ph = (m.phase || '').trim(), t = teil();
            sek.meta = m; sek.metaId = b.id; sek.seitenId = s.id; sek.nr = si + 1; sek.pos = ord;
            sek.phase = PHASEN[ph.toLowerCase()] || ph;
            sek.zielRoh = m.lernziel || ''; sek.ziel = zielIndex(doc, m.lernziel);
            sek.zeit = minuten(m.zeit);
            sek.sozialform = m.sozialform ? m.sozialform.split(/\s*(?:[,;\/]|\bund\b)\s*/i).filter(Boolean) : [];
            sek.hatNutzt = 'nutzt' in m; sek.nutzt = m.nutzt || ''; sek.hilfsmittel = m.hilfsmittel || '';
            sek.teil = t; sek.i = t.auftraege.length + 1; t.auftraege.push(sek);
            return;
          }
          if (b.typ === 'kasten' && b.art === 'lzbar') { var lzf = felder(b); if (lzf.nummer && !sek.lzNummer) sek.lzNummer = lzf.nummer.trim(); return; }   // Lernzielleiste: Nummer gilt als Lernziel des Auftrags, wenn der Auftragskopf keins nennt
          if (b.typ === 'kasten' && b.art === 'steps') { (b.eintraege || []).forEach(function (e) { var x = D.textOhne((e && e.text) || '').trim(); if (x) sek.schritte.push(x); }); return; }
          if (b.typ === 'kasten' && b.art === 'end') { (b.eintraege || []).forEach(function (e) { var x = D.textOhne((e && e.text) || '').trim(); if (x) sek.fertig.push(x); }); return; }
          if (b.typ === 'kasten' && (b.art === 'schneller' || b.art === 'hilfe')) {
            var tx = D.textOhne(b.text || '').trim();
            sek[b.art] = (sek[b.art] ? sek[b.art] + ' ' : '') + tx; sek[b.art + 'Id'] = b.id; return;
          }
          if ((b.typ === 'absatz' || !b.typ) && b.liste && b.liste.art === 'nummer') { var nx = D.textOhne(b.html || '').trim(); if (nx) sek.schritte.push(nx); }
        });
      });
    });
    abschnitte.forEach(function (a) { if (a.meta && !String(a.zielRoh || '').trim() && a.lzNummer) { a.zielRoh = a.lzNummer; a.ziel = zielIndex(doc, a.lzNummer); a.zielAusLeiste = true; } });
    function teles() { return teile.length + 1; }
    return { teile: teile, faelle: faelle, abschnitte: abschnitte };
  }
  R.struktur = struktur;

  /* Regex der Regel N (verweise-nur-zurueck), Zeichen für Zeichen aus dem Studio (regelmotor.js) */
  var BUCHSTABE = '[\\p{L}\\p{Nl}\\p{No}]';
  var VERWEIS_KOPF = '(?:Teil ([0-9]+),?\\s+)?Auftr(?:ag|äge|ägen)\\s+';
  var VERWEIS_TRENNER = '(?:\\s*(?:,|und|bis|sowie|–|—|-)\\s*[0-9]+(?![0-9])%s)*';
  var MENGE = '(?!\\s+(?!(?:und|bis|sowie)(?![\\p{L}\\p{N}_]))' + BUCHSTABE + ')(?!\\s*[%(])(?![-–—](?:[0-9]|' + BUCHSTABE + '))(?!\\s*[-–—]\\s*[0-9]+\\s+(?!(?:und|bis|sowie)(?![\\p{L}\\p{N}_]))' + BUCHSTABE + ')';
  var VERWEIS = new RegExp(VERWEIS_KOPF + '([0-9]+' + VERWEIS_TRENNER.replace('%s', MENGE) + ')', 'gu');
  var VERWEIS_ALLE = new RegExp(VERWEIS_KOPF + '([0-9]+' + VERWEIS_TRENNER.replace('%s', '') + ')', 'gu');
  var VERWEIS_ZAHLEN = /(\s*(?:,|und|bis|sowie|–|—|-)\s*)?([0-9]+)/gu;
  function zahl(s) { var t = s.replace(/^0+/u, '') || '0'; return [t, t.length <= 15 ? Number(t) : null]; }
  var KTAB = DATEN.listen.k_tabelle.werte;
  function kStufe(schritt) {
    var t = schritt.trim();
    if (t === '') return 0;
    var ende = t.search(/\s/u), wort = (ende < 0 ? t : t.slice(0, ende)).toLowerCase();
    var kand = KTAB.filter(function (e) { return e[0] === wort; });
    if (!kand.length) return 0;
    var rest = (ende < 0 ? '' : t.slice(ende)).replace(/«[^»]*»|„[^“”]*[“”]|"[^"]*"/gu, ' '), satz = rest.split(/[.!?;]/u)[0].trim(), i;
    for (i = 0; i < kand.length; i++) if (kand[i][2] && new RegExp('(?:^|\\s)' + kand[i][2] + '(?=\\s*(?:[,:]|$)|\\s+(?:und|oder|sowie)\\s)', 'u').test(satz)) return kand[i][1];
    for (i = 0; i < kand.length; i++) if (!kand[i][2]) return kand[i][1];
    return 0;
  }
  R.kStufe = kStufe;
  function phrasenListe(xs) { return '[' + xs.map(function (x) { return (x.includes("'") && !x.includes('"')) ? '"' + x + '"' : "'" + x.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }).join(', ') + ']'; }

  /* Regeln der Stufe 4. Läuft eine Regel ohne die nötigen Angaben, meldet sie nichts (keine Scheinbefunde). */
  function pruefeStruktur(doc, an, out, hinweise) {
    var St = struktur(doc), teile = St.teile, faelle = St.faelle, k6 = an('kein-beurteilen-bewerten');
    var alleA = [];
    teile.forEach(function (t) { alleA = alleA.concat(t.auftraege); });
    var mitPhase = alleA.some(function (a) { return a.phase; });
    function ortA(a) { return { blockId: a.metaId, seitenId: a.seitenId, _p: 1e6 + a.pos }; }
    function ortT(t) { if (!t.implizit) return { blockId: t.blockId, seitenId: t.seitenId, _p: 1e6 + t.pos }; var a = t.auftraege[0]; return a ? ortA(a) : null; }
    function m(regel, ort, text) { if (ort) out.push({ regel: regel, stufe: 'rot', text: text, blockId: ort.blockId, seitenId: ort.seitenId, _p: ort._p }); }
    function woA(a) { return (teile.length > 1 ? 'Teil ' + a.teil.nr + ', ' : '') + 'Auftrag ' + a.i + (a.titel ? ' «' + kurz(a.titel, 40) + '»' : ''); }
    function woT(t) { return teile.length > 1 || !t.implizit ? 'Teil ' + t.nr : 'Das Dokument'; }

    /* Schneller fertig, Hilfe, Fertig: Satzlänge und «beurteilen/bewerten» wie im Studio (gilt für jeden Abschnitt) */
    St.abschnitte.forEach(function (a) {
      var w = 'Seite ' + a.nr + (a.titel ? ', «' + kurz(a.titel, 40) + '»' : '');
      if (k6 && typeof a.schneller === 'string') k6Treffer(a.schneller, false).forEach(function (x) { m('kein-beurteilen-bewerten', { blockId: a.schnellerId, seitenId: a.seitenId, _p: 1e6 }, w + ', Schneller fertig: «' + x + '» ist kein erlaubtes Verb. Schreibe zum Beispiel ' + ERSATZ_K6 + '.'); });
      if (an('satz-max-woerter')) {
        var max = S('satz-max-woerter').max_woerter;
        [['schneller', a.schneller, a.schnellerId], ['hilfe', a.hilfe, a.hilfeId]].forEach(function (x) {
          if (typeof x[1] !== 'string') return;
          saetze(x[1]).forEach(function (sz) { if (woerter(sz) > max) m('satz-max-woerter', { blockId: x[2], seitenId: a.seitenId, _p: 1e6 }, w + ': Dieser Satz hat ' + woerter(sz) + ' Wörter: «' + kurz(sz, 50) + '…». Kürze ihn auf höchstens ' + max + ' Wörter.'); });
        });
      }
    });

    /* FALL: Fälle des Ankerfalls (angepasst: die Form der Fälle sichert der Baustein, geprüft wird Inhalt und Zuordnung) */
    var modus = faelle.length >= 2 || teile.some(function (t) { return !t.implizit && t.fallRoh; });
    var teilFall = new Map();
    if (modus && an('faelle-struktur')) {
      faelle.forEach(function (f) {
        if (!f.text || !f.fragen.length) m('faelle-struktur', { blockId: f.blockId, seitenId: f.seitenId, _p: 1e6 + f.pos }, 'Fall ' + f.nr + (f.titel ? ' «' + f.titel + '»' : '') + ': Der Falltext oder die Fragen fehlen.');
      });
    }
    if (modus) {
      teile.forEach(function (t) {
        var roh = (t.fallRoh || '').trim().replace(/^fall\s*/i, ''), o = ortT(t);
        if (!faelle.length) { if (an('faelle-struktur')) m('faelle-struktur', o, woT(t) + ': Der Teil nennt einen Fall, aber es gibt keinen Baustein «Ankerfall».'); return; }
        if (!roh) { if (an('faelle-struktur')) m('faelle-struktur', o, woT(t) + ': Es gibt ' + faelle.length + ' Ankerfälle, aber es steht nirgends, zu welchem Fall der Teil gehört.' + (t.implizit ? ' Setze dafür den Baustein «Teil».' : '')); return; }
        if (!/^\d+$/.test(roh) || +roh < 1 || +roh > faelle.length) { if (an('faelle-struktur')) m('faelle-struktur', o, woT(t) + ': Diesen Fall gibt es nicht. Erlaubt sind die Fälle 1 bis ' + faelle.length + '.'); return; }
        teilFall.set(t, +roh - 1);
      });
      if (an('faelle-struktur') && teilFall.size === teile.length) {
        var benutztF = new Set(teilFall.values());
        faelle.forEach(function (f, k) { if (!benutztF.has(k)) m('faelle-struktur', { blockId: f.blockId, seitenId: f.seitenId, _p: 1e6 + f.pos }, 'Fall ' + f.nr + (f.titel ? ' «' + f.titel + '»' : '') + ': Kein Teil gehört zu diesem Fall.'); });
      }
    }
    function fragenVon(t) { if (modus) return teilFall.has(t) ? faelle[teilFall.get(t)].fragen : []; return faelle.length === 1 ? faelle[0].fragen : []; }

    var benutzt = new Set(), mitZiel = alleA.some(function (a) { return a.ziel !== null; });
    var anzahl = new Map(teile.map(function (t) { return [t.nr, t.auftraege.length]; }));
    var TL = S('zeitbudget-teil-lernzeit');
    teile.forEach(function (t) {
      var n = t.nr, A = t.auftraege, fragenHier = fragenVon(t);
      if (!A.length) return;
      var phasen = A.map(function (a) { return a.phase || ''; });
      if (an('phasen-abfolge') && phasen.some(Boolean)) {
        var ok = phasen.length >= S('phasen-abfolge').min_auftraege && phasen[0] === 'Einstieg' && phasen[phasen.length - 1] === 'Sicherung' &&
          phasen.slice(1, -1).every(function (p) { return p === 'Erarbeitung'; });
        if (!ok) m('phasen-abfolge', ortT(t), woT(t) + ': Die Phasen stehen nicht in der richtigen Reihenfolge (jetzt: ' + phasen.map(function (p) { return p || 'ohne Phase'; }).join(', ') + '). Zuerst Einstieg, dann Erarbeitung, zuletzt Sicherung, mindestens ' + S('phasen-abfolge').min_auftraege + ' Aufträge.');
      }
      var summe = t.lerncheck || 0, wechsel = 0, letzte = null;
      A.forEach(function (a) {
        var i = a.i, w = woA(a), o = ortA(a);
        if (a.ziel !== null) benutzt.add(a.ziel);
        summe += a.zeit || 0;
        a.sozialform.forEach(function (s) { if (letzte && s.toLowerCase() !== letzte) wechsel += 1; letzte = s.toLowerCase(); });
        if (an('nutzt-ausgefuellt') && a.hatNutzt && i >= S('nutzt-ausgefuellt').ab_auftrag && !a.nutzt) m('nutzt-ausgefuellt', o, w + ': Das Feld «Nutzt» ist leer. Schreibe hinein, was der Auftrag aus früheren Aufträgen braucht.');
        if (an('sicherung-zitiert-frage') && a.phase === 'Sicherung' && fragenHier.length && !fragenHier.some(function (f) { return a.schritte.join(' ').includes(f); })) {
          m('sicherung-zitiert-frage', o, w + (modus ? ': Die Sicherung nennt keine Frage von Fall ' + (teilFall.get(t) + 1) + '.' : ': Die Sicherung nennt keine Frage des Ankerfalls.') + ' Schreibe eine der Fragen wörtlich hinein.');
        }
        if (an('verweise-nur-zurueck')) ['nutzt', 'hilfsmittel'].forEach(function (feld) {
          var text = a[feld] || '', gemeldet = new Set(), strikt = new Map();
          Array.from(text.matchAll(VERWEIS)).forEach(function (mm) {
            strikt.set(mm.index, mm[2].match(/[0-9]+/gu).length);
            var tz = mm[1] === undefined ? [String(n), n] : zahl(mm[1]), teilS = tz[0], teilZ = tz[1], fn = feld === 'nutzt' ? 'Nutzt' : 'Hilfsmittel';
            mm[2].match(/[0-9]+/gu).forEach(function (x) {
              var nz = zahl(x), nummerS = nz[0], nummer = nz[1], schl, satz;
              if (teilZ === null || !anzahl.has(teilZ)) { schl = teilS + ':'; satz = w + ': Im Feld «' + fn + '» steht ein Verweis auf Teil ' + teilS + '. Diesen Teil gibt es nicht.'; }
              else if (teilZ > n) { schl = teilS + ':'; satz = w + ': Im Feld «' + fn + '» steht ein Verweis auf Teil ' + teilS + '. Er kommt erst nach Teil ' + n + '. Verweise nur auf frühere Teile.'; }
              else if (nummer === null || !(nummer >= 1 && nummer <= anzahl.get(teilZ))) { schl = teilS + ':' + nummerS; satz = w + ': Im Feld «' + fn + '» steht ein Verweis auf Auftrag ' + nummerS + '. Diesen Auftrag gibt es in Teil ' + teilS + ' nicht.'; }
              else if (teilZ === n && nummer >= i) { schl = teilS + ':' + nummerS; satz = w + ': Im Feld «' + fn + '» steht ein Verweis auf Auftrag ' + nummerS + '. Er steht in Teil ' + teilS + ' nicht vor diesem Auftrag. Verweise nur auf frühere Aufträge.'; }
              else return;
              if (gemeldet.has(schl)) return;
              gemeldet.add(schl); m('verweise-nur-zurueck', o, satz);
            });
          });
          Array.from(text.matchAll(VERWEIS_ALLE)).forEach(function (mm) {
            var tz = mm[1] === undefined ? [String(n), n] : zahl(mm[1]), teilS = tz[0], teilZ = tz[1], fn = feld === 'nutzt' ? 'Nutzt' : 'Hilfsmittel';
            Array.from(mm[2].matchAll(VERWEIS_ZAHLEN)).slice(strikt.get(mm.index) || 0).forEach(function (z) {
              var nz = zahl(z[2]), nummer = nz[1];
              var gross = teilZ !== null && anzahl.has(teilZ) && (nummer === null || nummer > anzahl.get(teilZ)) && ['und', 'bis', 'sowie'].indexOf((z[1] || '').trim()) >= 0;
              if ((teilZ !== null && anzahl.has(teilZ) && nummer !== null && nummer >= 1 && nummer <= anzahl.get(teilZ)) || gross) {
                var h = w + ': Im Feld «' + fn + '» steht ' + nz[0] + ' hinter einem Verweis auf Teil ' + teilS + '. Das Werkzeug liest die Zahl als Menge und prüft sie nicht als Auftrag.';
                if (hinweise && !hinweise.some(function (x) { return x.text === h; })) hinweise.push({ regel: 'verweise-nur-zurueck', stufe: 'hinweis', text: h, blockId: o.blockId, seitenId: o.seitenId });
              }
            });
          });
        });
      });
      summe += TL.minuten_je_wechsel * wechsel;
      if (an('zeitbudget-teil-lernzeit') && t.minuten !== null) {
        var org = t.organisation !== null && t.organisation !== undefined ? t.organisation : TL.organisation_vorgabe;
        var pause = t.pause !== null && t.pause !== undefined ? t.pause : TL.pause_vorgabe;
        var lernzeit = t.minuten - org - pause, grenze = lernzeit - Math.floor((lernzeit + TL.reserve_rundung) / TL.reserve_teiler);
        if (summe > grenze) m('zeitbudget-teil-lernzeit', ortT(t), woT(t) + ': ' + summe + ' Minuten sind verplant, möglich sind höchstens ' + grenze.toFixed(0) + ' Minuten.');
      }
      t.verplant = summe; t.wechsel = wechsel;
      if (an('auftragsdichte') && t.minuten !== null) {
        var E = S('auftragsdichte'), gE = Math.floor(E.auftraege * t.minuten / E.je_minuten);
        if (A.length > gE) m('auftragsdichte', ortT(t), woT(t) + ': ' + A.length + ' Aufträge sind zu viele. Bei ' + t.minuten + ' Minuten sind höchstens ' + gE + ' Aufträge möglich.');
      }
      var ks = A.map(function (a) { return lernzielK(doc, a.ziel); });
      if (an('k-reihenfolge')) A.forEach(function (a, idx) {
        var i = idx + 1;
        if (i > 1 && ks[i - 1] !== null && ks[i - 2] !== null && ks[i - 1] < ks[i - 2] && a.phase !== 'Sicherung') m('k-reihenfolge', ortA(a), woA(a) + ': Die Stufe fällt von K' + ks[i - 2] + ' auf K' + ks[i - 1] + '. Sie soll nicht sinken, ausser vor der Sicherung.');
      });
      var sich = A.filter(function (a) { return a.phase === 'Sicherung'; });
      t.ziele.forEach(function (zi) {
        var k = lernzielK(doc, zi);
        if (k === null) return;
        if (an('k-lernziel-teil') && !A.filter(function (a) { return a.ziel === zi; }).some(function (a) { return a.schritte.some(function (s) { return kStufe(s) >= k; }); }))
          m('k-lernziel-teil', ortT(t), woT(t) + ': Zu Lernziel ' + (zi + 1) + ' (K' + k + ') gibt es keinen Auftrag mit einem Verb dieser Stufe oder höher.');
        if (an('k-sicherung-teil') && sich.length && !sich.some(function (a) { return a.schritte.some(function (s) { return kStufe(s) >= k; }); }))
          m('k-sicherung-teil', ortT(t), woT(t) + ': Die Sicherung nimmt Lernziel ' + (zi + 1) + ' (K' + k + ') nicht auf. Nimm ein Verb dieser Stufe oder höher.');
      });
    });
    if (an('ankerfrage-in-sicherung') && mitPhase) {
      if (modus) teile.forEach(function (t) {
        if (!teilFall.has(t)) return;
        var f = faelle[teilFall.get(t)], st = t.auftraege.filter(function (a) { return a.phase === 'Sicherung'; }).map(function (a) { return a.schritte.join(' '); }).join(' ');
        f.fragen.forEach(function (q) { if (!st.includes(q)) m('ankerfrage-in-sicherung', ortT(t), woT(t) + ': Die Frage «' + kurz(q, 40) + '…» steht nicht in der Sicherung des Teils.'); });
      });
      else if (faelle.length === 1) {
        var sAll = alleA.filter(function (a) { return a.phase === 'Sicherung'; }).map(function (a) { return a.schritte.join(' '); }).join(' ');
        faelle[0].fragen.forEach(function (q) { if (!sAll.includes(q)) m('ankerfrage-in-sicherung', { blockId: faelle[0].blockId, seitenId: faelle[0].seitenId, _p: 1e6 + faelle[0].pos }, 'Die Frage «' + kurz(q, 40) + '…» des Ankerfalls steht in keiner Sicherung.'); });
      }
    }
    if (an('lernziel-abgedeckt') && mitZiel) {
      var lz = Array.isArray(doc.lernziele) ? doc.lernziele : [], ort0 = ortA(alleA.filter(function (a) { return a.ziel !== null; })[0]);
      for (var k = 0; k < lz.length; k++) if (!benutzt.has(k)) m('lernziel-abgedeckt', ort0, 'Lernziel ' + (k + 1) + ' kommt in keinem Auftrag vor.');
    }
    return St;
  }

  /* ---------- Regeln prüfen (reine Funktion) ---------- */
  R.pruefe = function (doc, opt) {
    var aus = (opt && opt.aus) || [], out = [];
    if (!doc || !DATEN) return out;
    if (doc.lernpfad && LW.pruefregelnLp) return LW.pruefregelnLp.pruefe(doc, opt);   // Lernpfad-Dokument: Motor und Abbildung des Studios
    function an(id) { return aus.indexOf(id) < 0 && LAEUFT.indexOf(id) >= 0; }
    var L = lies(doc);
    function melde(regel, it, text, pos) { out.push({ regel: regel, stufe: 'rot', text: text, blockId: it.blockId, seitenId: it.seitenId, _p: pos === undefined ? it.pos : pos }); }
    var k6 = an('kein-beurteilen-bewerten');
    L.items.forEach(function (it) {
      var w = wo(it);
      if (it.zeit !== undefined && an('zeit-raster')) {
        var schritt = S('zeit-raster').schritt_minuten;
        if (it.zeit % schritt) melde('zeit-raster', it, w + ': Die Zeit ' + it.zeit + ' Min. passt nicht ins Raster von ' + schritt + ' Minuten. Nimm zum Beispiel ' + Math.max(schritt, Math.round(it.zeit / schritt) * schritt) + ' Min.');
      }
      if (it.nummer) {
        var j = it.schritt, s = it.text;
        if (it.schritt === 1 && an('schritte-anzahl') && it.lauf.length > S('schritte-anzahl').max) melde('schritte-anzahl', it, w + ': ' + it.lauf.length + ' Schritte sind zu viele. Ein Auftrag hat höchstens ' + S('schritte-anzahl').max + ' Schritte.');
        var erstesWort = s.split(/\s+/u).filter(Boolean)[0] || '';
        if (k6 && KEIN[erstesWort.toLowerCase()]) melde('kein-beurteilen-bewerten', it, w + ', Schritt ' + j + ': «' + erstesWort + '» ist kein erlaubtes Verb. Schreibe zum Beispiel ' + ERSATZ_K6 + '.');
        else if (an('operator-erstes-wort') && !OPERATOREN[erstesWort.toLowerCase()]) melde('operator-erstes-wort', it, w + ', Schritt ' + j + ': Der Schritt beginnt mit «' + erstesWort + '». Beginne mit einem Verb aus der Liste in der Grundform, zum Beispiel ' + BEISPIELE + '.');
        var nachUnd = Array.from(s.matchAll(UND_SIE)).map(function (x) { return [x[1], x.index + 4]; });
        var zweit = nachUnd.map(function (x) { return x[0]; }).filter(function (v) { return OPERATOREN[v.toLowerCase()] && !(k6 && KEIN[v.toLowerCase()]); });
        if (an('operator-zweiter') && zweit.length) melde('operator-zweiter', it, w + ', Schritt ' + j + ': Ein zweites Verb, «' + zweit[0] + '», steht im selben Schritt. Mache einen eigenen Schritt daraus.');
        if (k6) k6Treffer(s, true).forEach(function (x) { melde('kein-beurteilen-bewerten', it, w + ', Schritt ' + j + ': «' + x + '» ist kein erlaubtes Verb. Schreibe zum Beispiel ' + ERSATZ_K6 + '.'); });
        if (an('operator-zweiter-satz')) {
          var stellen = new Set(nachUnd.map(function (x) { return x[1]; }));
          o2Treffer(s, stellen).forEach(function (x) { melde('operator-zweiter-satz', it, w + ', Schritt ' + j + ': Ein zweites Verb, «' + x + '», steht in einem neuen Satz. Mache einen eigenen Schritt daraus.'); });
        }
      }
      if (!it.ebene && it.text && an('satz-max-woerter')) {
        var max = S('satz-max-woerter').max_woerter;
        saetze(it.text).forEach(function (sz) { if (woerter(sz) > max) melde('satz-max-woerter', it, w + ': Dieser Satz hat ' + woerter(sz) + ' Wörter: «' + kurz(sz, 50) + '…». Kürze ihn auf höchstens ' + max + ' Wörter.'); });
      }
      if (it.quelle !== undefined && an('quelle-format')) {
        var Q = S('quelle-format'), muster = new RegExp(Q.muster, 'u');
        var qok = it.quelle !== '' && it.quelle.split(Q.trenner).every(function (p) { return muster.test(p); });
        if (!qok) melde('quelle-format', it, w + (it.quelle === '' ? ': Die Quelle fehlt.' : ': Die Quelle «' + it.quelle + '» hat nicht die richtige Form.') + ' Erlaubt ist «neu» oder zum Beispiel «A-GB123-45».');
      }
    });
    L.items.forEach(function (it) {
      if (!it.sozial || !an('sozialform')) return;
      var erl = S('sozialform').erlaubt, klein = erl.map(function (e) { return e.toLowerCase(); });
      it.sozial.forEach(function (x) { var k = x.toLowerCase().replace(/arbeit$/, ''); if (klein.indexOf(k) < 0) melde('sozialform', it, wo(it) + ': Die Sozialform «' + x + '» gibt es nicht. Erlaubt sind ' + erl.join(', ') + '.'); });
    });
    if (an('fertig-anzahl')) Object.keys(L.fertige).forEach(function (k) {
      var f = L.fertige[k], F = S('fertig-anzahl');
      if (!(f.n >= F.min && f.n <= F.max)) melde('fertig-anzahl', f.it, wo(f.it) + ': ' + f.n + ' Punkte bei «Fertig, wenn». Es sollen mindestens ' + F.min + ' und höchstens ' + F.max + ' sein.');
    });
    L.glossare.forEach(function (g) {
      var it = { blockId: g.blockId, seitenId: g.seitenId, pos: 1e9 };
      if (an('glossar-anzahl')) {
        var min = S('glossar-anzahl').min;
        if (g.rows.length < min) melde('glossar-anzahl', it, 'Glossar: Es hat ' + g.rows.length + ' Einträge. Es braucht mindestens ' + min + '.');
      }
      if (an('glossar-definition')) g.rows.forEach(function (r, idx) {
        if (r[1].trim() === '') melde('glossar-definition', it, 'Glossar, Eintrag ' + (idx + 1) + ' «' + r[0] + '»: Die Erklärung fehlt.');
      });
    });
    var hinweise = (opt && opt.hinweise) || null;
    pruefeStruktur(doc, an, out, hinweise);
    out.forEach(function (b, i) { b._i = i; });
    out.sort(function (a, b) { return a._p - b._p || a._i - b._i; });
    out.forEach(function (b) { delete b._p; delete b._i; });
    return out;
  };

  /* ---------- Zeitbilanz ---------- */
  R.zeitbilanz = function (doc) {
    if (doc && doc.lernpfad && LW.pruefregelnLp) return LW.pruefregelnLp.zeitbilanz(doc);
    var z = lies(doc).zeiten, summe = 0, seiten = [], proNr = {};
    z.forEach(function (a) {
      summe += a.minuten;
      if (!proNr[a.nr]) { proNr[a.nr] = { seitenId: a.seitenId, nr: a.nr, minuten: 0 }; seiten.push(proNr[a.nr]); }
      proNr[a.nr].minuten += a.minuten;
    });
    var soll = Number.isInteger(doc.sollMinuten) && doc.sollMinuten > 0 ? doc.sollMinuten : null;
    return { summeMin: summe, sollMin: soll, differenz: soll === null ? null : soll - summe, proSeite: seiten, auftraege: z };
  };

  /* ---------- Lernziele-Abdeckung ---------- */
  var FUELL = { 'können': 1, 'kannst': 1, 'werden': 1, 'wurde': 1, 'welche': 1, 'welcher': 1, 'welchen': 1, 'dieser': 1, 'diese': 1, 'dieses': 1, 'diesen': 1,
    'jeweils': 1, 'sowie': 1, 'anhand': 1, 'dabei': 1, 'damit': 1, 'dazu': 1, 'durch': 1, 'eigene': 1, 'eigenen': 1, 'einem': 1, 'einen': 1, 'einer': 1, 'eines': 1,
    'zwischen': 1, 'mehrere': 1, 'verschiedene': 1, 'verschiedenen': 1 };
  R.lernzieleLesen = function (text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (zeile) {
      var t = zeile.trim();
      if (!t || out.length >= 100) return;
      var m = /^([A-Za-z]{0,3}\d+(?:\.\d+)*[a-z]?)\.?\s+(\S.*)$/.exec(t);
      /* Ein «K1» bis «K5» direkt nach der Nummer (oder «(K3)» am Ende) ist die K-Stufe (Stufe 4, für die K-Regeln). */
      if (m && /^K[1-5]$/i.test(m[1])) m = null;
      var z = m ? { id: m[1], text: m[2] } : { id: '', text: t }, km = /^K([1-5])\b[:\s]*(.*)$/i.exec(z.text) || /^(?:)(.*?)\s*\(K([1-5])\)$/i.exec(z.text);
      if (km) { var kz = /^K/i.test(km[0]) && /^K[1-5]/i.test(z.text) ? km[1] : km[2], rest = /^K[1-5]/i.test(z.text) ? km[2] : km[1]; if (rest.trim()) { z.k = 'K' + kz; z.text = rest.trim(); } }
      z.text = z.text.slice(0, 300);
      out.push(z);
    });
    return out;
  };
  function maske(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function stichwoerter(text) {
    var seen = {}, out = [];
    (text.match(/\p{L}+/gu) || []).forEach(function (w) {
      var k = w.toLowerCase();
      if (w.length >= 6 && !OPERATOREN[k] && !FUELL[k] && !seen[k]) { seen[k] = 1; out.push(w); }
    });
    return out;
  }
  /* Abgedeckt: die Nummer steht im Text (eine nackte Ziffer nur mit «Lernziel», «LZ» oder «Ziel» davor)
     oder mindestens die Hälfte (aufgerundet) der Stichwörter. Stichwort = Wort ab 6 Buchstaben, ohne Operatoren und Füllwörter; verglichen wird der Wortanfang. */
  R.abdeckungText = function (text, lernziele) {
    var low = String(text || '').toLowerCase(), liste = [], n = 0;
    (lernziele || []).forEach(function (z) {
      var durch = null, gefunden = [], sw = stichwoerter(z.text || '');
      if (z.id) {
        var id = maske(String(z.id).toLowerCase()), vor = /^\d+$/.test(z.id) ? '(?<![\\p{L}])(?:lernziel|lz|ziel)\\s*' : '(?<![\\p{L}\\p{N}.])';
        if (new RegExp(vor + id + '(?![\\p{L}\\p{N}]|\\.\\d)', 'u').test(low)) durch = 'nummer';
      }
      if (!durch && sw.length) {
        sw.forEach(function (w) {
          var stamm = maske(w.toLowerCase().slice(0, Math.max(5, w.length - 2)));
          if (new RegExp('(?<![\\p{L}])' + stamm, 'u').test(low)) gefunden.push(w);
        });
        if (gefunden.length >= Math.ceil(sw.length / 2)) durch = 'stichwort';
      }
      if (durch) n++;
      liste.push({ id: z.id || '', text: z.text, abgedeckt: !!durch, durch: durch, stichwoerter: sw, gefunden: gefunden });
    });
    return { gesamt: liste.length, abgedeckt: n, liste: liste };
  };
  function docText(doc) {
    var t = [];
    D.jederBlock(doc, function (b) { D.htmlStellen(b).forEach(function (h) { t.push(D.textOhne(h.html)); }); });
    return t.join('\n');
  }
  R.abdeckung = function (doc, lernziele) { return R.abdeckungText(docText(doc), lernziele || doc.lernziele || []); };

  /* ---------- Hinweise im Panel (nach einer Pause, nie bei jedem Tastendruck) ---------- */
  function aus() { var a = LW.ablage.gemerkt('pruefregeln-aus', []); return Array.isArray(a) ? a : []; }
  /* Standard: Die Regeln laufen nur im Dialog. Die Hinweise im Panel kommen erst, wenn die Person sie dort einschaltet (sonst gäbe es bei normalem Text Hinweise, die keine Fehler sind). */
  function laufend() { return LW.ablage.gemerkt('pruefregeln-laufend', false) === true; }
  var timer = null, letzte = '';
  /* Befunde als Hinweise fürs Panel (höchstens MAX_HINWEISE, der Rest als eine Zeile) */
  function alsHinweise(b) {
    var liste = [], zaehl = {};
    b.slice(0, MAX_HINWEISE).forEach(function (x) {
      var k = x.regel + '-' + x.blockId; zaehl[k] = (zaehl[k] || 0) + 1;
      liste.push({ id: 'pr-' + k + '-' + zaehl[k], art: 'hinweis', text: x.text, seitenId: x.seitenId, blockId: x.blockId });
    });
    if (b.length > MAX_HINWEISE) liste.push({ id: 'pr-weitere', art: 'hinweis', text: 'Weitere ' + (b.length - MAX_HINWEISE) + ' Befunde der Prüfregeln stehen im Dialog «Prüfregeln anzeigen».', seitenId: b[MAX_HINWEISE].seitenId, blockId: b[MAX_HINWEISE].blockId });
    return liste;
  }
  /* B5/K1: Die Export-Prüfung ruft die Regeln beim Öffnen auf: in Lernpfad-Dossiers immer, sonst wenn «beim Schreiben zeigen» eingeschaltet ist. Abgeschaltete Regeln bleiben aus. */
  R.hinweise = function (doc) {
    if (!doc || !(doc.lernpfad || laufend())) return [];   // gewöhnlicher Text: nur, wenn die Person «beim Schreiben zeigen» eingeschaltet hat (Merkmal 'pruefregeln-laufend')
    if (LW.editor.syncAusDom) LW.editor.syncAusDom();
    return alsHinweise(R.pruefe(doc, { aus: aus() }));
  };
  function aktualisiere() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc && LW.zustand.modus === 'bearbeiten' && laufend()) {
      if (LW.editor.syncAusDom) LW.editor.syncAusDom();
      R.laeufe++;
      var b;
      try { b = R.pruefe(doc, { aus: aus() }); } catch (e) { console.error('LW Prüfregeln', e); return; }
      liste = alsHinweise(b);
    }
    var neu = JSON.stringify(liste);
    if (neu !== letzte) { letzte = neu; LW.hinweise.melde('pruefregeln', liste); }
  }
  function plane(ms) { clearTimeout(timer); timer = setTimeout(aktualisiere, ms); }
  R.neuPruefen = function () { plane(0); };
  LW.an('doc-geaendert', function () { plane(PAUSE); });
  LW.an('tippt', function () { plane(PAUSE); });
  LW.an('doc-geladen', function () { letzte = ''; plane(150); });
  LW.an('modus', function () { plane(150); });
  LW.an('ansicht', function () { plane(150); });

  /* ---------- Gemeinsames für Dialoge ---------- */
  function wort(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function grundLesen() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    return true;
  }
  function gehzu(seitenId, blockId, dlg) {
    dlg.schliessen();
    if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
    LW.editor.zeige(seitenId, blockId);
  }
  function fehlerBox() { return el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true }); }
  function zeigeFehler(box, t, feld) { box.textContent = t; box.hidden = false; if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); } return false; }

  /* ---------- Dialog: Prüfregeln anzeigen ---------- */
  function regelnDialog() {
    if (grundLesen() !== true) { ui.toast(grundLesen(), 'hinweis'); return false; }
    var dlg = null, inhalt = el('div', { class: 'lw-pr' });
    function baue(fokus) {
      var doc = LW.zustand.doc;
      if (LW.editor.syncAusDom) LW.editor.syncAusDom();
      var abgeschaltet = aus(), alle = R.pruefe(doc, { aus: abgeschaltet });
      var scroll = dlg ? dlg.inhalt.scrollTop : 0;
      inhalt.textContent = '';
      inhalt.appendChild(el('p', { class: 'lw-pr-summe', role: 'status', text: alle.length ? wort(alle.length, 'Befund', 'Befunde') + '.' : 'Keine Befunde.' }));
      inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Es laufen ' + LAEUFT.length + ' von ' + DATEN.regeln.length + ' Regeln, ' +
        Object.keys(NICHT).length + ' passen hier nicht. Regeln zu Teilen, Phasen, Lernzielen und Ankerfall melden nur etwas, wenn die Bausteine «Teil», «Ankerfall» und der Auftragskopf mit Phase, Lernziel oder «Nutzt» gesetzt sind.' }));
      inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'So liest das Werkzeug deinen Text: Ein Schritt ist ein nummerierter Absatz. Ein Auftrag ist eine Überschrift. Die Zeit steht allein in der Zeile unter der Überschrift («15 Min.») oder im Auftragskopf. ' +
        'Ein Kasten «Schritte» ist ein Auftrag für sich, jeder Eintrag ein Schritt (die Lösung wird nicht geprüft). ' +
        'Die Quelle steht in einer Zeile «Quelle: …». Das Glossar ist eine Tabelle mit zwei Spalten unter der Überschrift «Glossar».' }));
      inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Mit Struktur: Ein Baustein «Teil» beginnt einen Teil (Minuten, Lernziele wie «1, 2», Lerncheck in Minuten, Fall). Ein Auftrag mit Auftragskopf reicht bis zur nächsten Überschrift; ' +
        'Phase ist Einstieg, Erarbeitung oder Sicherung, Lernziel ist die Nummer aus «Lernziele prüfen» (dort mit K-Stufe, z. B. «1.2 K3 Ich kann …»). Die Aufträge zählen je Teil. ' +
        'Der Baustein «Ankerfall» hält den Fall und seine Fragen; jede Frage gehört wörtlich in eine Sicherung. Bei mehreren Ankerfällen nennt jeder Teil seinen Fall (1, 2 …).' }));
      var dauer = el('input', { type: 'checkbox', class: 'lw-schalter', data: { laufend: '1' } });
      dauer.checked = laufend();
      dauer.addEventListener('change', function () { LW.ablage.merke('pruefregeln-laufend', dauer.checked); R.neuPruefen(); baue(); });
      inhalt.appendChild(el('label', { class: 'lw-schalter-zeile' }, [dauer, el('span', { text: 'Befunde beim Schreiben im Hinweise-Panel zeigen (aus: Die Regeln prüfen nur hier im Dialog)' })]));
      var liste = el('ul', { class: 'lw-pr-regeln' });
      LAEUFT.forEach(function (id) {
        var r = regelDaten(id), an = abgeschaltet.indexOf(id) < 0, mine = alle.filter(function (b) { return b.regel === id; });
        var cb = el('input', { type: 'checkbox', class: 'lw-schalter', data: { regel: id } });
        cb.checked = an;
        cb.addEventListener('change', function () {
          var a = aus().filter(function (x) { return x !== id; });
          if (!cb.checked) a.push(id);
          LW.ablage.merke('pruefregeln-aus', a);
          R.neuPruefen();
          baue(id);
        });
        var kopf = el('label', { class: 'lw-schalter-zeile' }, [cb, el('span', { text: r.text }),
          el('span', { class: 'lw-zaehlmarke', data: { stand: an ? (mine.length ? 'befund' : 'ok') : 'aus' }, text: an ? (mine.length ? String(mine.length) : 'in Ordnung') : 'aus' })]);
        var li = el('li', { class: 'lw-pr-regel', data: { regel: id } }, [kopf]);
        if (an && mine.length) {
          var ul = el('ul', { class: 'lw-pr-befunde' });
          mine.forEach(function (b) {
            ul.appendChild(el('li', { class: 'lw-hinweis lw-hinweis--hinweis' }, [ui.sym('warnung'), el('span', { class: 'lw-hinweis-text', text: b.text }),
              el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--ghost', text: 'Zeigen', 'aria-label': 'Zeigen: ' + b.text, on: { click: function () { gehzu(b.seitenId, b.blockId, dlg); } } })]));
          });
          li.appendChild(ul);
        }
        liste.appendChild(li);
      });
      inhalt.appendChild(liste);
      if (Object.keys(WARTET).length) {
      var w = el('details', { class: 'lw-pr-warten' }, [el('summary', { text: 'Warten auf fehlende Struktur (' + Object.keys(WARTET).length + ')' })]);
      var wl = el('ul', {});
      Object.keys(WARTET).forEach(function (id) { wl.appendChild(el('li', {}, [regelDaten(id).text, el('span', { class: 'lw-text-leise', text: ' Braucht: ' + WARTET[id] + '.' })])); });
      w.appendChild(wl); inhalt.appendChild(w);
      }
      var n = el('details', { class: 'lw-pr-warten' }, [el('summary', { text: 'Passen hier nicht (' + Object.keys(NICHT).length + ')' })]);
      var nl = el('ul', {});
      Object.keys(NICHT).forEach(function (id) { nl.appendChild(el('li', {}, [regelDaten(id).text, el('span', { class: 'lw-text-leise', text: ' ' + NICHT[id] })])); });
      n.appendChild(nl); inhalt.appendChild(n);
      if (dlg) dlg.inhalt.scrollTop = scroll;
      if (fokus) { var f = inhalt.querySelector('input[data-regel="' + fokus + '"]'); if (f) f.focus(); }
    }
    baue();
    dlg = ui.dialog({ titel: 'Prüfregeln', inhalt: inhalt, breite: 680, klasse: 'lw-pr-dialog', knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }

  /* ---------- Dialog: Zeitbilanz ---------- */
  function zeitDialog() {
    if (grundLesen() !== true) { ui.toast(grundLesen(), 'hinweis'); return false; }
    var dlg = null, inhalt = el('div', { class: 'lw-pr' }), box = fehlerBox();
    var feld = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'text', inputmode: 'numeric', maxlength: '4', id: 'lw-pr-soll', data: { feld: 'soll' } });
    function bericht() {
      var doc = LW.zustand.doc, z = R.zeitbilanz(doc), t = [];
      t.push(el('p', { class: 'lw-pr-summe', role: 'status', text: z.auftraege.length ? z.summeMin + ' Min. verplant in ' + wort(z.auftraege.length, 'Auftrag', 'Aufträgen') + '.' : 'Im Dokument steht keine Zeitangabe.' }));
      if (z.sollMin !== null) {
        var d = z.differenz;
        t.push(el('p', { text: 'Sollzeit ' + z.sollMin + ' Min.: ' + (d === 0 ? 'genau passend.' : d > 0 ? d + ' Min. frei.' : (-d) + ' Min. zu viel.') }));
      }
      if (!z.auftraege.length) t.push(el('p', { class: 'lw-text-leise', text: 'So schreibst du eine Zeitangabe: Setze unter die Überschrift des Auftrags eine eigene Zeile, nur «15 Min.».' }));
      else {
        var ul = el('ul', { class: 'lw-pr-zeiten' });
        z.auftraege.forEach(function (a) { ul.appendChild(el('li', { text: 'Seite ' + a.nr + ': ' + a.titel + ', ' + a.minuten + ' Min.' })); });
        t.push(ul);
        t.push(el('p', { class: 'lw-text-leise', text: 'Je Seite: ' + z.proSeite.map(function (p) { return 'Seite ' + p.nr + ' ' + p.minuten + ' Min.'; }).join(', ') + '.' }));
      }
      return t;
    }
    function baue() {
      var doc = LW.zustand.doc;
      inhalt.textContent = '';
      bericht().forEach(function (n) { inhalt.appendChild(n); });
      if (!feld.value && Number.isInteger(doc.sollMinuten) && !feld.getAttribute('data-geaendert')) feld.value = String(doc.sollMinuten);
      var g = LW.gesperrt();
      inhalt.appendChild(el('label', { class: 'lw-feld', for: 'lw-pr-soll' }, [el('span', { text: 'Sollzeit in Minuten (leer lassen: keine)' }), feld]));
      if (g) inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Übernehmen geht nicht: ' + g }));
      inhalt.appendChild(box);
    }
    feld.addEventListener('input', function () { feld.setAttribute('data-geaendert', '1'); feld.removeAttribute('aria-invalid'); box.hidden = true; });
    baue();
    dlg = ui.dialog({ titel: 'Zeitbilanz', inhalt: inhalt, breite: 520, klasse: 'lw-pr-dialog', knoepfe: [
      { text: 'Schliessen', art: 'ghost' },
      { text: 'Sollzeit übernehmen', art: 'haupt', id: 'soll-speichern', aktion: function () {
        var g = LW.gesperrt();
        if (g) return zeigeFehler(box, g, null);
        var t = feld.value.trim(), doc = LW.zustand.doc;
        if (t === '') {
          if (doc.sollMinuten === undefined) return false;
          LW.aendern('Sollzeit entfernen', function (d) { delete d.sollMinuten; }, { seiten: [] });
        } else {
          if (!/^\d{1,4}$/.test(t) || +t < 1 || +t > 3000) return zeigeFehler(box, 'Gib die Sollzeit als ganze Zahl von 1 bis 3000 ein, zum Beispiel 90.', feld);
          var n = parseInt(t, 10);
          if (doc.sollMinuten !== n) LW.aendern('Sollzeit festlegen', function (d) { d.sollMinuten = n; }, { seiten: [] });
        }
        feld.removeAttribute('data-geaendert'); feld.removeAttribute('aria-invalid');
        var fokus = document.activeElement === feld;
        baue(); if (fokus) feld.focus();
        return false;
      } }] });
    return true;
  }

  /* ---------- Dialog: Lernziele-Abdeckung ---------- */
  function lernzieleDialog() {
    if (grundLesen() !== true) { ui.toast(grundLesen(), 'hinweis'); return false; }
    var doc = LW.zustand.doc, dlg = null, text = docText(doc), box = fehlerBox();
    var ta = el('textarea', { class: 'lw-eingabe', rows: '8', id: 'lw-pr-lernziele', data: { feld: 'lernziele' }, 'aria-describedby': 'lw-pr-lernziele-hilfe' });
    ta.value = (doc.lernziele || []).map(function (z) { return (z.id ? z.id + ' ' : '') + (z.k ? z.k + ' ' : '') + z.text; }).join('\n');
    var ergebnis = el('div', { class: 'lw-pr-ergebnis', 'aria-live': 'polite' });
    function zeige() {
      var a = R.abdeckungText(text, R.lernzieleLesen(ta.value));
      ergebnis.textContent = '';
      if (!a.gesamt) { ergebnis.appendChild(ui.leer ? ui.leer({ klein: true, titel: 'Noch keine Lernziele', text: 'Schreibe oben eine Zeile je Lernziel.' }) : el('p', { class: 'lw-text-leise', text: 'Noch keine Lernziele eingegeben.' })); return; }
      ergebnis.appendChild(el('p', { class: 'lw-pr-summe', text: a.abgedeckt + ' von ' + a.gesamt + ' abgedeckt.' }));
      var offen = a.liste.filter(function (x) { return !x.abgedeckt; }), da = a.liste.filter(function (x) { return x.abgedeckt; });
      if (offen.length) {
        ergebnis.appendChild(el('h3', { text: 'Nicht abgedeckt (' + offen.length + ')' }));
        ergebnis.appendChild(el('ul', {}, offen.map(function (x) { return el('li', { text: (x.id ? x.id + ' ' : '') + x.text }); })));
      }
      if (da.length) {
        ergebnis.appendChild(el('h3', { text: 'Abgedeckt (' + da.length + ')' }));
        ergebnis.appendChild(el('ul', {}, da.map(function (x) {
          return el('li', {}, [(x.id ? x.id + ' ' : '') + x.text, el('span', { class: 'lw-text-leise', text: x.durch === 'nummer' ? ' (Nummer steht im Text)' : ' (Stichwörter im Text: ' + x.gefunden.join(', ') + ')' })]);
        })));
      }
    }
    ta.addEventListener('input', function () { box.hidden = true; zeige(); });
    var g0 = LW.gesperrt();
    var inhalt = el('div', { class: 'lw-pr' }, [
      el('label', { class: 'lw-feld', for: 'lw-pr-lernziele' }, [el('span', { text: 'Lernziele: eine Zeile je Lernziel, auf Wunsch mit Nummer und K-Stufe davor, zum Beispiel «1.2 K3 Ich kann …»' }), ta]),
      el('p', { class: 'lw-text-leise', id: 'lw-pr-lernziele-hilfe', text: 'Ein Lernziel gilt als abgedeckt, wenn seine Nummer im Text steht oder mindestens die Hälfte seiner Stichwörter. Das ist ein Hinweis und kein Beweis: ' +
        'Das Werkzeug sieht nicht, ob das Ziel wirklich geübt wird. Steht das Lernziel selbst im Dokument, zählt auch das als Fund. Höchstens 100 Lernziele.' }),
      g0 ? el('p', { class: 'lw-text-leise', text: 'Übernehmen geht nicht: ' + g0 }) : null, box, ergebnis]);
    zeige();
    dlg = ui.dialog({ titel: 'Lernziele-Abdeckung', inhalt: inhalt, breite: 600, klasse: 'lw-pr-dialog', knoepfe: [
      { text: 'Schliessen', art: 'ghost' },
      { text: 'Lernziele übernehmen', art: 'haupt', id: 'lernziele-speichern', aktion: function () {
        var g = LW.gesperrt();
        if (g) return zeigeFehler(box, g, null);
        var liste = R.lernzieleLesen(ta.value);
        LW.aendern(liste.length ? 'Lernziele festlegen' : 'Lernziele entfernen', function (d) { if (liste.length) d.lernziele = liste; else delete d.lernziele; }, { seiten: [] });
        return false;
      } }] });
    return true;
  }

  /* ---------- Befehle ---------- */
  LW.befehl('pruefregeln.zeigen', { titel: 'Prüfregeln anzeigen', auchGeschuetzt: true, aktiv: grundLesen, ausfuehren: regelnDialog });
  LW.befehl('pruefregeln.zeit', { titel: 'Zeitbilanz anzeigen und Sollzeit festlegen', auchGeschuetzt: true, aktiv: grundLesen, ausfuehren: zeitDialog });
  LW.befehl('pruefregeln.lernziele', { titel: 'Lernziele-Abdeckung prüfen', auchGeschuetzt: true, aktiv: grundLesen, ausfuehren: lernzieleDialog });
})();

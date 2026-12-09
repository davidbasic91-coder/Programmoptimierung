/* == 07-dossier.js: Grundlagen für das Dossier (Etappe 3). Besitzer: Leitung.
   Rechnet alles aus, was sich aus dem Dokument ergibt (Überschriften, Fussnoten, Abbildungen, Stichworte, Verweistexte,
   Kopf- und Fusszeile), filtert die Lehr- und Lernendenfassung und schmückt eine gezeichnete Seite damit.
   Hier steht KEINE Oberfläche: Dialoge und Befehle liegen in den Modulen 51 bis 57. Vertrag: docs/AUFBAU.md Abschnitt 14. == */
(function () {
  'use strict';
  var LW = window.LW, D = LW.dossier = {}, F = LW.fassung = {};

  /* ---------- Durchlaufen ---------- */
  D.jederBlock = function (doc, fn) {   // fn(block, { seite, si, rahmen })
    (doc.seiten || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        LW.rahmenBloecke(r, doc).forEach(function (b) { fn(b, { seite: s, si: si, rahmen: r }); });
      });
    });
  };
  /* X-06c: Jeder Block genau einmal, auch bei Ketten: der Text jeder Story (auch einer ohne Rahmen) und die eigenen Blöcke der einzelnen Rahmen.
     fn(block, ort): ort ist { story } oder { seite, si, rahmen }. Für ein offenes oder geladenes Dokument gedacht (Rahmen einer Story zählen nicht ein
     zweites Mal); NICHT für LW.story.kopie, dort tragen die Rahmen die Blöcke zusätzlich zur Story (dafür jederBlock). */
  D.jederBlockAlle = function (doc, fn) {
    Object.keys(doc.stories || {}).forEach(function (id) { var st = doc.stories[id]; (st.bloecke || []).forEach(function (b) { fn(b, { story: st }); }); });
    (doc.seiten || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        if (LW.story && LW.story.ist(doc, r)) return;
        LW.rahmenBloecke(r, doc).forEach(function (b) { fn(b, { seite: s, si: si, rahmen: r }); });
      });
    });
  };
  /* X-06c: Stories einer Kopie (LW.story.kopie oder JSON-Kopie mit echten rahmen.bloecke) aus den Rahmen neu zusammensetzen, damit Rahmen und Stories
     nicht widersprechen, nachdem ein Schreiber an den Rahmen gearbeitet hat (Filter, Vergleich). Die Story bekommt dieselben Blockobjekte wie die Rahmen
     (spätere Änderungen an Blöcken wirken auf beide). Rahmen, die es nicht mehr gibt, fallen aus der Kette; eine Story ohne Rahmen fällt weg.
     mitAnsicht: die Rahmen tragen danach wieder die Ansicht (nicht aufzählbar), wie bei einem geladenen Dokument; so wird die Kopie als Dokument gespeichert. */
  D.storiesAusRahmen = function (k, mitAnsicht) {
    if (!k || !k.stories) return k;
    var wo = {};
    (k.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { wo[r.id] = r; }); });
    Object.keys(k.stories).forEach(function (id) {
      var st = k.stories[id], da = (st.rahmen || []).filter(function (rid) { return wo[rid] && wo[rid].story === id; }), bl = [];
      if (!da.length) { delete k.stories[id]; return; }
      da.forEach(function (rid) { bl = bl.concat(wo[rid].bloecke || []); });
      st.rahmen = da; st.bloecke = bl;
    });
    Object.keys(wo).forEach(function (rid) { if (wo[rid].story && !k.stories[wo[rid].story]) delete wo[rid].story; });
    if (!Object.keys(k.stories).length) delete k.stories;
    else if (mitAnsicht && LW.story) {
      Object.keys(wo).forEach(function (rid) { if (wo[rid].story) delete wo[rid].bloecke; });
      LW.story.ansichtAnbringen(k);
    }
    return k;
  };
  /* Alle Stellen mit Inline-HTML eines Blocks: [{ html, setze(neu) }] (Absatz: 1, Tabelle: je Zelle, sonst keine) */
  D.htmlStellen = function (b) {
    if (!b) return [];
    if (b.typ === 'absatz' || !b.typ) return [{ html: b.html || '', setze: function (h) { b.html = h; } }];
    if (b.typ === 'tabelle') {
      var out = [];
      (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { if (c && !c.weg) out.push({ html: c.html || '', setze: function (h) { c.html = h; } }); }); });
      return out;
    }
    if (b.typ === 'kasten') {   /* Baustein «Kasten»: Text, Einträge und Lösung (Beschriftungen sind reiner Text) */
      var ks = [];
      if (typeof b.text === 'string' && b.text) ks.push({ html: b.text, setze: function (h) { b.text = h; } });
      (Array.isArray(b.eintraege) ? b.eintraege : []).forEach(function (e) { if (e && typeof e.text === 'string' && e.text) ks.push({ html: e.text, setze: function (h) { e.text = h; } }); });
      if (typeof b.loesung === 'string' && b.loesung) ks.push({ html: b.loesung, setze: function (h) { b.loesung = h; } });
      return ks;
    }
    if (b.typ === 'lp' && LW.lpExport) return LW.lpExport.htmlStellen(b);   /* Lernpfad-Baustein (Paket E) */
    return [];
  };
  function tpl(html) { var t = document.createElement('template'); t.innerHTML = LW.saeubern(html); return t.content; }
  function hatMarke(html) { return html && html.indexOf('data-lw-') >= 0; }
  /* Reiner Text ohne Fussnotenziffern */
  D.textOhne = function (html) {
    if (!hatMarke(html)) return LW.textAus(html || '').replace(/\s+/g, ' ').trim();
    var f = tpl(html);
    Array.prototype.forEach.call(f.querySelectorAll('span[data-lw-fn]'), function (s) { s.remove(); });
    return (f.textContent || '').replace(/\s+/g, ' ').trim();
  };

  /* ---------- Verzeichnis des Dokuments (alles in einem Durchgang) ---------- */
  var merk = { doc: null, index: null };
  D.vergiss = function () { merk.doc = null; merk.index = null; };
  /* index = { seiteVon: {blockId: n}, ueberschriften: [], fussnoten: [], abbildungen: [], stichworte: [], ziel: {blockId: {...}}, kapitel: [text je Seite] }
     frisch = true: nicht aus dem Zwischenspeicher (nötig, wenn das Dokument im selben Schritt geändert wurde). */
  D.index = function (doc, frisch) {
    if (!doc) return null;
    if (!frisch && merk.doc === doc && merk.index) return merk.index;
    /* Abschnitte: seite.abschnitt === true beginnt einen neuen Abschnitt (setzt der Seriendruck je Kopie). Je Abschnitt zählen Seiten,
       Fussnoten und Abbildungen neu, und Verzeichnisse zeigen nur den eigenen Abschnitt. Ohne Marke ist das ganze Dokument ein Abschnitt.
       ix.nr[si] = Seitenzahl im Abschnitt, ix.anzahl[si] = Seiten des Abschnitts, ix.ab[si] = Nummer des Abschnitts, ix.abVon[blockId]. */
    var ix = { seiteVon: {}, ueberschriften: [], fussnoten: [], abbildungen: [], stichworte: [], ziel: {}, kapitel: [], nr: [], anzahl: [], ab: [], abVon: {}, bezuege: {} };
    var noten = doc.fussnoten || {}, stich = {}, kap = '', ab = 0, start = 0, fnNr = 0, abbNr = 0;
    var abJe = LW.abschnittJeSeite ? LW.abschnittJeSeite(doc) : null;   // K-13a: Seite (seite.abschnitt) oder Marke im Text (block.abschnitt)
    (doc.seiten || []).forEach(function (s, si) {
      if (si > 0 && (abJe ? abJe[si] !== abJe[si - 1] : s.abschnitt === true)) { ab++; start = si; fnNr = 0; abbNr = 0; kap = ''; }
      var snr = si - start + 1;
      ix.nr.push(snr); ix.ab.push(ab);
      (s.rahmen || []).forEach(function (r) {
        LW.rahmenBloecke(r, doc).forEach(function (b) {
          ix.seiteVon[b.id] = snr; ix.abVon[b.id] = ab;
          if (b.typ === 'verzeichnis') ix.bezuege[b.id] = 1;   // Verzeichnis zeigt nur den eigenen Abschnitt (abVon)
          if (b.typ === 'absatz' || !b.typ) {
            var v = (doc.vorlagen || {})[b.vorlage], eb = v ? (+v.ebene || 0) : 0;
            if (eb > 0) {
              var t = D.textOhne(b.html);
              if (t) {
                var u = { blockId: b.id, seitenId: s.id, seite: snr, si: si, ab: ab, ebene: eb, text: t, art: 'ueberschrift' };
                ix.ueberschriften.push(u); ix.ziel[b.id] = u;
                if (eb === 1) kap = t;
              }
            }
          } else if (b.typ === 'bild' && typeof b.beschriftung === 'string' && b.beschriftung.trim()) {
            var a = { blockId: b.id, seitenId: s.id, seite: snr, si: si, ab: ab, nr: ++abbNr, text: b.beschriftung.trim(), art: 'abbildung' };
            ix.abbildungen.push(a); ix.ziel[b.id] = a;
          }
          D.htmlStellen(b).forEach(function (st) {
            if (!hatMarke(st.html)) return;
            var f = tpl(st.html);
            Array.prototype.forEach.call(f.querySelectorAll('span[data-lw-ref]'), function (sp) { var z = sp.getAttribute('data-lw-ref'); if (z) ix.bezuege[z] = 1; });
            Array.prototype.forEach.call(f.querySelectorAll('span[data-lw-fn], span[data-lw-ix]'), function (sp) {
              if (sp.hasAttribute('data-lw-fn')) {
                var id = sp.getAttribute('data-lw-fn');
                ix.fussnoten.push({ id: id, nr: ++fnNr, seitenId: s.id, seite: snr, si: si, ab: ab, blockId: b.id, html: noten[id] ? (noten[id].html || '') : '' });
              } else {
                var begriff = (sp.getAttribute('data-lw-ix') || sp.textContent || '').replace(/\s+/g, ' ').trim();
                if (!begriff) return;
                var sk = ab + '|' + begriff, e = stich[sk] || (stich[sk] = { begriff: begriff, ab: ab, seiten: [], ziele: [] });
                if (e.seiten.indexOf(snr) < 0) e.seiten.push(snr);
                e.ziele.push({ seite: snr, si: si, blockId: b.id });
              }
            });
          });
        });
      });
      ix.kapitel.push(kap);
    });
    for (var q = ix.ab.length - 1, ende = ix.ab.length; q >= 0; q--) { ix.anzahl[q] = ende - (q - ix.nr[q] + 1); if (ix.nr[q] === 1) ende = q; }
    ix.stichworte = Object.keys(stich).map(function (k) { return stich[k]; }).sort(function (a, b) { return a.ab - b.ab || a.begriff.localeCompare(b.begriff, 'de-CH', { sensitivity: 'base' }); });
    merk.doc = doc; merk.index = ix;
    return ix;
  };
  /* Stand für «müssen andere Seiten neu geschmückt werden?»: alles aus dem Index, was auf anderen Seiten erscheint (Überschriften, Kapitel,
     Fussnoten, Abbildungen, Stichwörter, Seitenzahlen, Abschnitte), aber die Seite gewöhnlicher Absätze nur für Verweisziele und Verzeichnisse.
     Sonst ergäbe jeder neue Absatz (Enter) einen anderen Stand und damit die volle Runde über alle Seiten. Plus Seitenfolge und Datum. null bei Fehler. */
  D.stand = function (doc) {
    try {
      var ix = D.index(doc), bez = {};
      Object.keys(ix.bezuege).sort().forEach(function (id) { bez[id] = [ix.seiteVon[id] || 0, ix.abVon[id] || 0]; });
      return JSON.stringify([ix.ueberschriften, ix.fussnoten, ix.abbildungen, ix.stichworte, ix.kapitel, ix.nr, ix.anzahl, ix.ab, bez,
        doc.seiten.map(function (s) { return s.id; }), kopfFussStand(doc), new Date().toDateString()]);
    } catch (e) { return null; }
  };
  D.ueberschriften = function (doc) { return D.index(doc).ueberschriften; };
  D.fussnoten = function (doc) { return D.index(doc).fussnoten; };
  D.abbildungen = function (doc) { return D.index(doc).abbildungen; };
  D.stichworte = function (doc) { return D.index(doc).stichworte; };
  /* Mögliche Ziele für Verweise und Sprünge: Überschriften und beschriftete Abbildungen, in der Reihenfolge des Dokuments */
  D.ziele = function (doc) {
    var ix = D.index(doc);
    return ix.ueberschriften.concat(ix.abbildungen).sort(function (a, b) { return a.ab - b.ab || a.seite - b.seite; });
  };
  D.FORMEN = ['seite', 'text', 'beides'];
  /* Text eines Querverweises. form: 'seite' → «Seite 3», 'text' → Überschrift oder «Abbildung 2», 'beides' → «Titel (Seite 3)». Ziel weg → null */
  D.verweisText = function (doc, zielId, form) {
    var ix = D.index(doc), z = ix.ziel[zielId], seite = ix.seiteVon[zielId];
    if (!seite) return null;
    var name = z ? (z.art === 'abbildung' ? 'Abbildung ' + z.nr : z.text) : '';
    if (form === 'text' && name) return name;
    if (form === 'beides' && name) return name + ' (Seite ' + seite + ')';
    return 'Seite ' + seite;
  };
  D.FEHLT = 'Verweis fehlt';

  /* ---------- Kopf- und Fusszeile ----------
     doc.kopfzeile / doc.fusszeile = { links: '', mitte: '', rechts: '', ersteAnders: false } (nur art 'dokument').
     Platzhalter im Text: {seite} {seiten} {titel} {kapitel} {datum}. ersteAnders: auf der ersten Seite steht nichts, ausser es gibt erste: { links, mitte, rechts }.
     K-13b, je Abschnitt: wie doc.kopfzeile, plus optional  erste: { links, mitte, rechts } (nur mit ersteAnders),  geradeAnders: true  und
     gerade: { links, mitte, rechts } (Zeile der geraden Seiten, gezählt je Abschnitt; fehlt sie, steht dort nichts).
     Der Abschnitt 1 liest doc.kopfzeile / doc.fusszeile; ab Abschnitt 2 liest er block.abschnitt.kopf / .fuss (07b-abschnitte.js).
     Fehlt dort das Feld, erbt der Abschnitt vom vorigen (ganz, samt erste/gerade); ein Objekt mit leeren Texten heisst «hier keine Zeile». */
  D.PLATZHALTER = [['{seite}', 'Seitenzahl'], ['{seiten}', 'Anzahl Seiten'], ['{titel}', 'Titel des Dokuments'], ['{kapitel}', 'Aktuelle Überschrift 1'], ['{datum}', 'Datum von heute']];
  function datumHeute() { var d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }
  function textLeer(z) { return !z || !(String(z.links || '').trim() || String(z.mitte || '').trim() || String(z.rechts || '').trim()); }
  D.zeileLeer = function (z) { return !z || (textLeer(z) && !(z.ersteAnders && !textLeer(z.erste)) && !(z.geradeAnders && !textLeer(z.gerade))); };
  /* Die Zeile (roh, mit Platzhaltern), die auf der Seite mit der Nummer nr (im Abschnitt, ab 1) steht, oder null */
  D.zeileFuerSeite = function (z, nr) {
    if (!z) return null;
    var r = z.ersteAnders && nr === 1 ? z.erste : z.geradeAnders && nr % 2 === 0 ? z.gerade : z;
    return textLeer(r) ? null : r;
  };
  /* Die Zeile, die im Abschnitt ab (ab 0) gilt: eigene, sonst die des nächsten vorigen Abschnitts mit eigener, sonst doc.kopfzeile / doc.fusszeile.
     «Erste Seite anders» wird nicht vererbt (wie Word): Ein erbender Abschnitt übernimmt die Inhalte (links/mitte/rechts, gerade Seiten), aber nicht ersteAnders/erste
     des vorigen; sein eigenes «erste Seite anders» steht in den Angaben als kopfErste / fussErste { ersteAnders, erste }.
     teil: 'kopf' | 'fuss'. liste = LW.abschnitte(doc) (nur nötig für ab > 0). */
  function ohneErste(z) {
    var o = { links: String((z && z.links) || ''), mitte: String((z && z.mitte) || ''), rechts: String((z && z.rechts) || '') };
    if (z && z.geradeAnders) { o.geradeAnders = true; o.gerade = z.gerade; }
    return o;
  }
  D.abschnittZeile = function (doc, liste, ab, teil) {
    ab = ab || 0;
    var wurzel = teil === 'kopf' ? doc.kopfzeile : doc.fusszeile, erbt = wurzel;
    for (var k = Math.min(ab, (liste ? liste.length : 0) - 1); k > 0; k--) {
      var a = liste[k] && liste[k].angaben;
      if (a && a[teil] && typeof a[teil] === 'object') { if (k === ab) return a[teil]; erbt = a[teil]; break; }
    }
    if (ab === 0) return wurzel;
    var o = ohneErste(erbt), eig = liste && liste[ab] && liste[ab].angaben && liste[ab].angaben[teil + 'Erste'];
    if (eig && typeof eig === 'object' && eig.ersteAnders) { o.ersteAnders = true; if (eig.erste) o.erste = eig.erste; }
    return erbt || o.ersteAnders ? o : erbt;
  };
  /* Ränder der Seite si: die ihres Abschnitts (K-13c), sonst doc.raender. Kopf und Fuss stehen an diesen Rändern. */
  /* Seitenformat {b, h} der Seite si: das ihres Abschnitts (K-13d), sonst doc.format */
  D.seitenFormat = function (doc, si) {
    var ix = D.index(doc), ab = ix.ab[si] || 0;
    if (ab > 0 && LW.abschnittFormat) return LW.abschnittFormat(doc, ab, ix.abschnitte || (ix.abschnitte = LW.abschnitte(doc)));
    return LW.abschnittFormat && ab === 0 && doc.art === 'dokument' ? LW.abschnittFormat(doc, 0) : doc.format;
  };
  D.seitenRaender = function (doc, si) {
    var ix = D.index(doc), ab = ix.ab[si] || 0;
    if (ab > 0 && LW.abschnittRaender) return LW.abschnittRaender(doc, ab, ix.abschnitte || (ix.abschnitte = LW.abschnitte(doc)));
    return doc.raender;
  };
  function ersetze(doc, t, si, ix) {
    return String(t || '').replace(/\{seite\}/g, String(ix.nr[si] || si + 1)).replace(/\{seiten\}/g, String(ix.anzahl[si] || doc.seiten.length))
      .replace(/\{titel\}/g, doc.titel || '').replace(/\{kapitel\}/g, ix.kapitel[si] || '').replace(/\{datum\}/g, datumHeute());
  }
  function zeileAuf(doc, z, si, ix) {
    var r = D.zeileFuerSeite(z, ix.nr[si] || si + 1);
    if (!r) return null;
    function auf(t) { return ersetze(doc, t, si, ix); }
    return { links: auf(r.links), mitte: auf(r.mitte), rechts: auf(r.rechts) };
  }
  /* Runde 3 (doc.stil.kopfFuss.seitenzahl): Teile eines Felds mit der Seitenzahl als eigener Span (Kasten). [{ text, nr: true|false }] oder null */
  D.kopfFussTeile = function (doc, roh, si) {
    if (!roh || String(roh).indexOf('{seite}') < 0) return null;
    var ix = D.index(doc), out = [];
    String(roh).split('{seite}').forEach(function (t, i) {
      if (i > 0) out.push({ text: String(ix.nr[si] || si + 1), nr: true });
      if (t) out.push({ text: ersetze(doc, t, si, ix), nr: false });
    });
    return out;
  };
  /* Werte für die Seite si: { kopf, fuss } (Platzhalter ersetzt, null = keine Zeile) und rohKopf / rohFuss (die gewählte Zeile mit Platzhaltern).
     Nimmt die Zeile des Abschnitts der Seite (mit Vererbung), die erste Seite des Abschnitts und gerade Seiten, falls gesetzt. */
  D.kopfFuss = function (doc, si) {
    if (!doc || doc.art !== 'dokument') return { kopf: null, fuss: null };
    var ix = D.index(doc), ab = ix.ab[si] || 0, liste = null;
    if (ab > 0 && LW.abschnitte) liste = ix.abschnitte || (ix.abschnitte = LW.abschnitte(doc));
    var zk = D.abschnittZeile(doc, liste, ab, 'kopf'), zf = D.abschnittZeile(doc, liste, ab, 'fuss'), nr = ix.nr[si] || si + 1;
    return { kopf: zeileAuf(doc, zk, si, ix), fuss: zeileAuf(doc, zf, si, ix), rohKopf: D.zeileFuerSeite(zk, nr), rohFuss: D.zeileFuerSeite(zf, nr) };
  };
  /* Stand der Zeilen aller Abschnitte (für D.stand: eine Änderung der Angaben eines Abschnitts muss alle Seiten neu schmücken) */
  function kopfFussStand(doc) {
    var l = LW.abschnitte && doc.art === 'dokument' && doc.seiten && doc.seiten.length ? LW.abschnitte(doc) : [];
    return [doc.kopfzeile || null, doc.fusszeile || null, l.map(function (a) { return a.angaben ? [a.angaben.kopf || null, a.angaben.fuss || null, a.angaben.kopfErste || null, a.angaben.fussErste || null, a.angaben.raender || null, a.angaben.ausrichtung || null] : null; }), doc.raender || null];
  }

  /* ---------- Verzeichnis-Block ----------
     { id, typ: 'verzeichnis', art: 'inhalt' | 'stichwort' | 'abbildungen', titel: '', ebenen: 1..3 }
     D.verzeichnis(doc, block) -> [{ text, ebene, seiten: [n], blockId }] */
  D.VERZEICHNISSE = { inhalt: 'Inhaltsverzeichnis', stichwort: 'Stichwortverzeichnis', abbildungen: 'Abbildungsverzeichnis' };
  D.verzeichnis = function (doc, block) {
    var ix = D.index(doc), art = block && block.art, abN = (block && ix.abVon[block.id]) || 0;
    function hier(x) { return (x.ab || 0) === abN; }
    if (art === 'stichwort') return ix.stichworte.filter(hier).map(function (s) { return { text: s.begriff, ebene: 1, seiten: s.seiten.slice(), blockId: s.ziele[0].blockId }; });
    if (art === 'abbildungen') return ix.abbildungen.filter(hier).map(function (a) { return { text: 'Abbildung ' + a.nr + ': ' + a.text, ebene: 1, seiten: [a.seite], blockId: a.blockId }; });
    var max = Math.max(1, Math.min(3, +(block && block.ebenen) || 3));
    return ix.ueberschriften.filter(function (u) { return u.ebene <= max && hier(u); }).map(function (u) { return { text: u.text, ebene: u.ebene, seiten: [u.seite], blockId: u.blockId }; });
  };
  D.neuesVerzeichnis = function (art, titel, ebenen) {
    art = D.VERZEICHNISSE[art] ? art : 'inhalt';
    return { id: LW.neueId('b'), typ: 'verzeichnis', art: art, titel: titel == null ? D.VERZEICHNISSE[art] : String(titel), ebenen: Math.max(1, Math.min(3, +ebenen || 3)) };
  };
  function fuelleVerzeichnis(huelle, block, doc) {
    huelle.textContent = '';
    huelle.setAttribute('data-art', block.art || 'inhalt');
    if (block.titel) { var t = document.createElement('div'); t.className = 'lw-vz-titel'; t.textContent = block.titel; huelle.appendChild(t); }
    var liste = D.verzeichnis(doc, block);
    if (!liste.length) {
      var leer = document.createElement('div'); leer.className = 'lw-vz-leer';
      leer.textContent = block.art === 'stichwort' ? 'Noch keine Stichworte markiert.' : block.art === 'abbildungen' ? 'Noch keine beschrifteten Abbildungen.' : 'Noch keine Überschriften im Dokument.';
      huelle.appendChild(leer); return;
    }
    liste.forEach(function (e) {
      var z = document.createElement('div'); z.className = 'lw-vz-eintrag'; z.setAttribute('data-ebene', String(e.ebene)); z.setAttribute('data-ziel', e.blockId);
      var a = document.createElement('span'); a.className = 'lw-vz-text'; a.textContent = e.text;
      var p = document.createElement('span'); p.className = 'lw-vz-punkte'; p.setAttribute('aria-hidden', 'true');
      var n = document.createElement('span'); n.className = 'lw-vz-seite'; n.textContent = e.seiten.join(', ');
      z.appendChild(a); z.appendChild(p); z.appendChild(n); huelle.appendChild(z);
    });
  }
  LW.blocktyp('verzeichnis', {
    name: 'Verzeichnis',
    zeichne: function (block, k) { var h = document.createElement('div'); h.className = 'lw-verzeichnis'; fuelleVerzeichnis(h, block, (k && k.doc) || LW.zustand.doc); return h; },
    text: function (block) { return block.titel || ''; }
  });

  /* ---------- Abgeleitete Texte in eine Kopie schreiben (für Exporte, die vom Modell ausgehen: Word, PowerPoint) ----------
     Ziffer in span[data-lw-fn], Text in span[data-lw-ref]. Das Original bleibt unverändert. */
  D.aufloesen = function (doc) {
    var k = LW.story.kopie(doc), ix = D.index(k, true), fi = 0;   // Story-sicher (06b-story.js)
    D.jederBlock(k, function (b) {
      D.htmlStellen(b).forEach(function (st) {
        if (!hatMarke(st.html)) return;
        var huelle = document.createElement('div'); huelle.appendChild(tpl(st.html));
        Array.prototype.forEach.call(huelle.querySelectorAll('span[data-lw-fn], span[data-lw-ref]'), function (sp) {
          if (sp.hasAttribute('data-lw-fn')) { var f = ix.fussnoten[fi++]; sp.textContent = f ? String(f.nr) : ''; }
          else sp.textContent = D.verweisText(k, sp.getAttribute('data-lw-ref'), sp.getAttribute('data-lw-form')) || D.FEHLT;
        });
        st.setze(huelle.innerHTML);
      });
    });
    D.vergiss();
    return k;
  };

  /* ---------- Neue Kennungen für kopierte Blöcke ----------
     bloecke: schon kopierte (JSON-Kopie) Blöcke, werden verändert. Verweise und Sprünge auf Blöcke der Kopie zeigen danach auf die Kopie.
     Fussnoten bekommen eine eigene Kennung und einen eigenen Text in zielDoc.fussnoten (quellNoten: Texte der Herkunft, Vorgabe zielDoc.fussnoten).
     Nur innerhalb von LW.aendern oder an einem Dokument aufrufen, das noch nicht offen ist. */
  D.neueIds = function (bloecke, zielDoc, quellNoten) {
    var karte = {}, noten = quellNoten || (zielDoc && zielDoc.fussnoten) || {};
    bloecke.forEach(function (b) { var neu = LW.neueId('b'); karte[b.id] = neu; b.id = neu; });
    bloecke.forEach(function (b) {
      D.htmlStellen(b).forEach(function (st) {
        if (!hatMarke(st.html) && st.html.indexOf('href="#') < 0) return;
        var huelle = document.createElement('div'); huelle.appendChild(tpl(st.html));
        Array.prototype.forEach.call(huelle.querySelectorAll('span[data-lw-fn]'), function (sp) {
          var alt = sp.getAttribute('data-lw-fn'), neu = LW.neueId('f');
          sp.setAttribute('data-lw-fn', neu);
          if (zielDoc) { if (!zielDoc.fussnoten) zielDoc.fussnoten = {}; zielDoc.fussnoten[neu] = { html: noten[alt] ? (noten[alt].html || '') : '' }; }
        });
        Array.prototype.forEach.call(huelle.querySelectorAll('span[data-lw-ref]'), function (sp) { var z = sp.getAttribute('data-lw-ref'); if (karte[z]) sp.setAttribute('data-lw-ref', karte[z]); });
        Array.prototype.forEach.call(huelle.querySelectorAll('a[href^="#"]'), function (a) { var z = a.getAttribute('href').slice(1); if (karte[z]) a.setAttribute('href', '#' + karte[z]); });
        st.setze(huelle.innerHTML);
      });
    });
    return karte;
  };
  /* Fussnotentexte ohne Ziffer im Text entfernen. Nur innerhalb von LW.aendern aufrufen. */
  D.raeumeFussnoten = function (doc) {
    if (!doc.fussnoten) return 0;
    var da = {}, weg = 0;
    D.index(doc, true).fussnoten.forEach(function (f) { da[f.id] = 1; });
    Object.keys(doc.fussnoten).forEach(function (id) { if (!da[id]) { delete doc.fussnoten[id]; weg++; } });
    D.vergiss();
    return weg;
  };

  /* ---------- Lehr- und Lernendenfassung ----------
     Merkmal «fassung»: 'lehr' (nur Lehrperson) | 'lern' (nur Lernende) | fehlt (beide). An Seite, Block und im Text als span[data-lw-fassung].
     filtere(doc, 'lehr' | 'lern') -> Kopie, in der das Fremde fehlt. Im Text wird «nur Lehrperson» in der Lernendenfassung zu einer Linie
     gleicher Länge (span[data-lw-luecke]); «nur Lernende» fällt in der Lehrfassung weg. Kennungen bleiben gleich. */
  F.NAMEN = { lehr: 'Nur Lehrperson', lern: 'Nur Lernende' };
  /* SONST-62 (Entscheid des Auftraggebers): Lernpfad-Seiten mit der Seitenvorlage «Lösung · Anhang» gehören nur zur Lehrperson, wie seite.fassung = 'lehr'. */
  F.loesungsSeite = function (s) { return !!(s && s.lp && s.lp.vorlage === 'loesung'); };
  /* F3b (Entscheid des Auftraggebers 9.12.2026, Antwort «2.»): Ist ein Seitenknoten eines Lernpfad-Dossiers (section.page) eine Lösungsseite?
     Nur zwei Merkmale, sonst nichts: ein direktes Kind div.band mit einem Kind .tag, dessen Text (Grossschreibung, Leerraum vereinheitlicht) mit «LÖSUNG»
     beginnt (wie leiteSeitenartAb, 48-lp-import.js), oder ein erstes Kind .page-label mit dem Text «Lösung · Anhang» (48-lp-import.js bildeSeiten).
     Für DOMParser-Dokumente und gerenderte Rahmen gleich (nur Knoten und Text, keine Lage). */
  function knotenText(e) { return String(e.textContent || '').split(/\s+/).filter(Boolean).join(' '); }
  F.istLoesungsKnoten = function (el) {
    if (!el || !el.children) return false;
    var erstes = el.firstElementChild;
    if (erstes && erstes.classList.contains('page-label') && knotenText(erstes) === 'Lösung · Anhang') return true;
    return Array.prototype.some.call(el.children, function (k) {
      if (k.tagName !== 'DIV' || !k.classList.contains('band')) return false;
      return Array.prototype.some.call(k.children, function (tag) { return tag.classList.contains('tag') && knotenText(tag).toUpperCase().indexOf('LÖSUNG') === 0; });
    });
  };
  /* F3b: Dossier-HTML (Original 1:1) für die Ausgabe. welche 'lern': ohne die Lösungsseiten (section.page nach F.istLoesungsKnoten).
     Rückgabe { html, weg }. Ohne Lösungsseite oder bei anderer Wahl: genau der übergebene Text (weg 0), damit sich ohne Lösungsseite nichts ändert. */
  var LOESUNG_GROB = /L(?:Ö|ö|&Ouml;|&ouml;|&#0*214;|&#0*246;|&#x0*d6;|&#x0*f6;)sung/i;
  F.htmlFiltere = function (htmlText, welche) {
    var text = String(htmlText == null ? '' : htmlText);
    if (welche !== 'lern' || !LOESUNG_GROB.test(text)) return { html: text, weg: 0 };
    var d = new DOMParser().parseFromString(text, 'text/html');
    var weg = Array.prototype.filter.call(d.querySelectorAll('section.page'), F.istLoesungsKnoten);
    if (!weg.length) return { html: text, weg: 0 };
    weg.forEach(function (s) { s.parentNode.removeChild(s); });
    var doctype = /^\s*<!doctype[^>]*>\s*/i.exec(text);
    return { html: (doctype ? doctype[0] : '') + d.documentElement.outerHTML, weg: weg.length };
  };
  /* Hat das Dokument etwas, das nur eine Fassung bekommt? Fassungsmarken, Notizen, Kommentare (F3, UX-10), Lernpfad-Lösungsseiten (SONST-62);
     Kasten-Lösungen ergänzt 59-kasten.js. */
  F.hat = function (doc) {
    var ja = Array.isArray(doc.kommentare) && doc.kommentare.length > 0;
    (doc.seiten || []).forEach(function (s) { if (s.fassung || F.loesungsSeite(s) || (typeof s.notizen === 'string' && s.notizen.trim())) ja = true; (s.rahmen || []).forEach(function (r) { if (r.fassung) ja = true; }); });
    ((doc.master && doc.master.elemente) || []).forEach(function (r) { if (r && r.fassung) ja = true; });
    if (!ja) D.jederBlock(doc, function (b) { if (b.fassung) ja = true; else D.htmlStellen(b).forEach(function (st) { if (st.html.indexOf('data-lw-fassung') >= 0) ja = true; }); });
    return ja;
  };
  F.filtere = function (doc, welche) {
    var k = LW.story.kopie(doc);   // Story-sicher (06b-story.js)
    if (welche !== 'lehr' && welche !== 'lern') return k;
    var weg = welche === 'lern' ? 'lehr' : 'lern';
    var seiten = k.seiten.filter(function (s) { return s.fassung !== weg && !(weg === 'lehr' && F.loesungsSeite(s)); });
    if (!seiten.length) { var leerS = LW.neueSeite(k, null); seiten = [leerS]; }
    k.seiten = seiten;
    if (k.master && Array.isArray(k.master.elemente)) k.master.elemente = k.master.elemente.filter(function (r) { return r && r.fassung !== weg; });   // Masterelemente (Etappe 4)
    var leerGefiltert = [];   // F3b: Seiten im Textfluss, deren Kettenrahmen nur Gefiltertes zeigten
    k.seiten.forEach(function (s) {
      s.rahmen = (s.rahmen || []).filter(function (r) { return r.fassung !== weg; });   // ganze Rahmen und Objekte (Etappe 4)
      var nurGeleerteKette = s.rahmen.length > 0;
      (s.rahmen || []).forEach(function (r) {
        if (!Array.isArray(r.bloecke)) { nurGeleerteKette = false; return; }
        var alle = LW.rahmenBloecke(r, k);
        var bl = alle.filter(function (b) { return b.fassung !== weg; });   // Kopie ändern, dann r.bloecke = bl (NX-03)
        if (!(r.story && alle.length && !bl.length)) nurGeleerteKette = false;
        bl.forEach(function (b) {
          D.htmlStellen(b).forEach(function (st) {
            if (st.html.indexOf('data-lw-fassung') < 0) return;
            var huelle = document.createElement('div'); huelle.appendChild(tpl(st.html));
            Array.prototype.forEach.call(huelle.querySelectorAll('span[data-lw-fassung="' + weg + '"]'), function (sp) {
              if (weg === 'lern') { sp.remove(); return; }
              var n = Math.max(8, Math.round((sp.textContent || '').length * 1.3));
              var l = document.createElement('span'); l.setAttribute('data-lw-luecke', String(n));
              l.textContent = new Array(n + 1).join('_');
              sp.replaceWith(l);
            });
            st.setze(huelle.innerHTML);
          });
        });
        if (!bl.length && r.rolle !== 'frei') bl.push(LW.neuerBlock(LW.rahmenVorlage ? LW.rahmenVorlage(r) : 'standard'));
        r.bloecke = bl;
      });
      s.rahmen = (s.rahmen || []).filter(function (r) { return !(r.rolle === 'frei' && (!r.typ || r.typ === 'text') && Array.isArray(r.bloecke) && !LW.rahmenBloecke(r, k).length); });
      if (nurGeleerteKette) leerGefiltert.push(s);
    });
    /* F3b (Ziel 6): Im Textfluss bliebe eine Seite, deren Kettenrahmen nur Gefiltertes trug (z. B. eine Lösungsseite aus «In Bausteine umwandeln»
       mit Blockmarke), als leere Seite stehen. Sie fällt weg. Eine Seite mit anderem Inhalt (weitere Rahmen, übriger Text) bleibt. */
    if (leerGefiltert.length && leerGefiltert.length < k.seiten.length) k.seiten = k.seiten.filter(function (s) { return leerGefiltert.indexOf(s) < 0; });
    D.storiesAusRahmen(k);   // X-06c: Stories der Kopie folgen den gefilterten Rahmen (sonst widersprechen sie ihnen und führten Lösungen weiter)
    if (welche === 'lern') k.seiten.forEach(function (s) { delete s.notizen; });
    if (welche === 'lern' && Array.isArray(k.kommentare)) {   // Kommentare sind nur für die Lehrperson (Etappe 6): Liste weg, Marken im Text auflösen
      delete k.kommentare;
      D.jederBlock(k, function (b) { D.htmlStellen(b).forEach(function (st) {
        if (st.html.indexOf('data-lw-kommentar') < 0) return;
        var h = document.createElement('div'); h.appendChild(tpl(st.html));
        Array.prototype.forEach.call(h.querySelectorAll('span[data-lw-kommentar]'), function (sp) { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); });
        st.setze(h.innerHTML);
      }); });
    }   // Sprechernotizen sind nur für die Lehrperson (Etappe 5)
    k.fassungSicht = welche;
    return k;
  };
  /* Für alle Exporte: das Dokument in der gewählten Fassung (F3, Entscheid des Auftraggebers: Vorgabe überall «Lernende»).
     LW.zustand.exportFassung = 'lern' (Vorgabe, auch wenn nichts gesetzt ist) | 'lehr' | 'alle'.
     F.auswahl(): was gewählt ist. Im Modus «Lernende» gilt immer «Lernende», was auch gewählt ist: Aus dieser Sicht geht nichts Vertrauliches in eine Datei.
     F.wahl():    für wen die Datei ist, 'lern' oder 'lehr'. «Alles» ist eine Datei für die Lehrperson: mit Kasten-Lösungen, Notizen und Kommentaren,
                  nur ohne den Filter der «Nur Lernende»-Stellen (SONST-Q29). Wer Lösungen weglässt (59-kasten.js, 40/42/45-Exporte), fragt nur F.wahl() !== 'lehr'. */
  F.auswahl = function () { if (LW.zustand.modus === 'lernende') return 'lern'; var w = LW.zustand.exportFassung; return w === 'lehr' || w === 'alle' ? w : 'lern'; };
  F.wahl = function () { return F.auswahl() === 'lern' ? 'lern' : 'lehr'; };
  /* SONST-Q12 (IDEE-Q10): Seiten der offenen Musteransicht (seite.musterSeite, 67b-musteransicht.js) gehören in keine Datei */
  F.ohneMusterSeiten = function (doc) {
    var s = (doc && doc.seiten) || [];
    if (!s.some(function (x) { return x && x.musterSeite; }) || !s.some(function (x) { return x && !x.musterSeite; })) return doc;
    var k = LW.kopieDokument(doc);
    k.seiten = k.seiten.filter(function (x) { return !x.musterSeite; });
    return k;
  };
  F.fuerExport = function (doc) {
    doc = F.ohneMusterSeiten(doc);
    var w = F.auswahl();
    if (w === 'alle') return doc;
    if (F.hat(doc)) return F.filtere(doc, w);
    return doc;
  };
  /* Zusatz im Dateinamen: welche Fassung in der Datei steht (nur bei Dokumenten, in denen sich die Fassungen unterscheiden) */
  F.zusatzName = function (doc) { var w = F.auswahl(); return !F.hat(doc) && LW.zustand.modus !== 'lernende' ? '' : (w === 'alle' ? 'Lehrperson, alles' : w === 'lehr' ? 'Lehrperson' : 'Lernende'); };
  /* SONST-Q02 (IDEE-Q15): Hinweis für den Bericht von Word und PowerPoint, wenn die Datei Kasten-Lösungen oder Fassungsmarken trägt */
  F.rundreiseHinweis = function (doc) {
    var loes = 0, marken = 0;
    (doc.seiten || []).forEach(function (s) { if (s.fassung || F.loesungsSeite(s)) marken++; (s.rahmen || []).forEach(function (r) { if (r.fassung) marken++; }); });
    D.jederBlock(doc, function (b) {
      if (b.typ === 'kasten' && typeof b.loesung === 'string' && b.loesung.trim()) loes++;
      if (b.fassung) marken++; else D.htmlStellen(b).forEach(function (st) { if (st.html.indexOf('data-lw-fassung') >= 0) marken++; });
    });
    if (!loes && !marken) return '';
    return 'Die Datei enthält ' + (loes ? (loes === 1 ? 'eine Lösung eines Bausteins' : loes + ' Lösungen von Bausteinen') : '') + (loes && marken ? ' und ' : '') +
      (marken ? 'Stellen mit Fassung («Nur Lehrperson» oder «Nur Lernende»)' : '') +
      '. Word und PowerPoint kennen das nicht. Liest du diese Datei wieder ein, wird alles davon zu gewöhnlichem Text: Eine Lösung stünde dann auch in der Fassung «Lernende». Bearbeite darum das Dokument im Lernwerkzeug weiter, nicht die exportierte Datei.';
  };

  /* ---------- Eine gezeichnete Seite schmücken ----------
     Kopf- und Fusszeile, Fussnotenbereich (verkleinert den Satzspiegel), Ziffern, Verweistexte, Verzeichnisse, Abbildungsnummern.
     Darf beliebig oft laufen; ändert nur, was nicht stimmt (die Schreibmarke bleibt, wo sie ist). */
  function messOrt() {
    var m = document.getElementById('lw-mess');
    if (!m) { m = document.createElement('div'); m.id = 'lw-mess'; m.setAttribute('aria-hidden', 'true'); m.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none'; document.body.appendChild(m); }
    return m;
  }
  function setzeText(e, t) { if (e.textContent !== t) e.textContent = t; }
  function zeileEl(klasse, z, doc, obenMm, roh, si, r, pf) {
    r = r || doc.raender; pf = pf || doc.format;   // pf: Seitenformat der Seite (K-13d)
    var e = document.createElement('div');
    e.className = 'lw-zusatz ' + klasse; e.setAttribute('contenteditable', 'false');
    e.style.left = r.l + 'mm'; e.style.width = (pf.b - r.l - r.r) + 'mm'; e.style.top = obenMm + 'mm';
    var kfStil = LW.stil && LW.stil(doc, 'kopfFuss'), kasten = !!(kfStil && kfStil.seitenzahl && typeof kfStil.seitenzahl === 'object');
    ['links', 'mitte', 'rechts'].forEach(function (k) {
      var s = document.createElement('span'); s.className = 'lw-kf-' + k;
      var teile = kasten && roh ? D.kopfFussTeile(doc, roh[k], si) : null;
      if (teile) teile.forEach(function (t) {   // Seitenzahl im Kasten (Runde 3); der Text bleibt derselbe
        if (!t.nr) { s.appendChild(document.createTextNode(t.text)); return; }
        var n = document.createElement('span'); n.className = 'lw-kf-nr'; n.textContent = t.text; s.appendChild(n);
      });
      else s.textContent = z[k];
      e.appendChild(s);
    });
    return e;
  }
  D.KF_HOEHE = 5;   // mm, eine Zeile 9 pt
  D.kopfOben = function (doc, r) { r = r || doc.raender; return Math.max(3, r.o - D.KF_HOEHE - 4); };
  D.fussOben = function (doc, r, pf) { r = r || doc.raender; pf = pf || doc.format; return Math.min(pf.h - D.KF_HOEHE - 3, pf.h - r.u + 4); };   // pf: Seitenformat (K-13d), sonst doc.format
  D.schmuecke = function (sEl, seite, opt) {
    opt = opt || {};
    var doc = opt.doc || LW.zustand.doc; if (!doc || !sEl) return;
    var ix = D.index(doc), si = doc.seiten.indexOf(seite);
    if (si < 0) for (var q = 0; q < doc.seiten.length; q++) if (doc.seiten[q].id === seite.id) { si = q; seite = doc.seiten[q]; break; }
    if (si < 0) return;
    Array.prototype.forEach.call(sEl.querySelectorAll(':scope > .lw-zusatz'), function (z) { z.remove(); });
    // Kopf- und Fusszeile
    var kf = D.kopfFuss(doc, si), rd = D.seitenRaender(doc, si), pf = D.seitenFormat(doc, si);
    if (LW.bogenRaender) rd = LW.bogenRaender(doc, si, rd);   // NF-04: auf linken Seiten innen/aussen gespiegelt (nur Anzeige; Exporte lesen D.seitenRaender)
    /* K-13d: Seitenformat je Abschnitt. Nur wenn ein Abschnitt eine Ausrichtung angibt, wird die Grösse des Seitenelements gesetzt (sonst bleibt es, wie es der Editor gezeichnet hat). */
    if (doc.art === 'dokument' && (pf.b !== doc.format.b || pf.h !== doc.format.h || sEl.getAttribute('data-sformat'))) {
      sEl.style.width = pf.b + 'mm'; sEl.style.height = pf.h + 'mm';
      if (pf.b !== doc.format.b || pf.h !== doc.format.h) sEl.setAttribute('data-sformat', pf.b + 'x' + pf.h); else sEl.removeAttribute('data-sformat');
    }
    if (kf.kopf) sEl.appendChild(zeileEl('lw-kopfzeile', kf.kopf, doc, D.kopfOben(doc, rd), kf.rohKopf, si, rd, pf));
    if (kf.fuss) sEl.appendChild(zeileEl('lw-fusszeile', kf.fuss, doc, D.fussOben(doc, rd, pf), kf.rohFuss, si, rd, pf));
    // Ziffern der Fussnoten
    var noten = ix.fussnoten.filter(function (f) { return f.seitenId === seite.id; });
    var spans = sEl.querySelectorAll('.lw-rahmen span[data-lw-fn]');
    if (spans.length === noten.length) Array.prototype.forEach.call(spans, function (sp, i) {
      setzeText(sp, String(noten[i].nr));
      if (sp.getAttribute('contenteditable') !== 'false') sp.setAttribute('contenteditable', 'false');
    });
    // Verweise
    Array.prototype.forEach.call(sEl.querySelectorAll('.lw-rahmen span[data-lw-ref]'), function (sp) {
      var t = D.verweisText(doc, sp.getAttribute('data-lw-ref'), sp.getAttribute('data-lw-form'));
      setzeText(sp, t || D.FEHLT);
      if (t) sp.removeAttribute('data-fehlt'); else sp.setAttribute('data-fehlt', 'true');
      if (sp.getAttribute('contenteditable') !== 'false') sp.setAttribute('contenteditable', 'false');
    });
    // Verzeichnisse und Abbildungsnummern
    var feste = {};
    (seite.rahmen || []).forEach(function (r) { LW.rahmenBloecke(r, doc).forEach(function (b) { if (b.typ === 'verzeichnis' || b.typ === 'bild') feste[b.id] = b; }); });
    Array.prototype.forEach.call(sEl.querySelectorAll('.lw-fest[data-typ="verzeichnis"]'), function (v) {
      var b = feste[v.getAttribute('data-block')]; if (!b) return;
      var probe = document.createElement('div'); fuelleVerzeichnis(probe, b, doc);
      if (probe.innerHTML !== v.innerHTML) { v.innerHTML = probe.innerHTML; v.setAttribute('data-art', b.art || 'inhalt'); }
    });
    Array.prototype.forEach.call(sEl.querySelectorAll('figure.lw-bild[data-block] .lw-abb-nr'), function (n) {
      var z = ix.ziel[n.closest('figure').getAttribute('data-block')];
      setzeText(n, z && z.art === 'abbildung' ? 'Abbildung ' + z.nr + ':' : 'Abbildung:');
    });
    // Fussnotenbereich: unten im Satzspiegel, der Text darüber bekommt entsprechend weniger Platz
    var haupt = null;
    (seite.rahmen || []).forEach(function (r) { if (r.rolle === 'haupt' && !haupt) haupt = r; });
    var hEl = haupt ? sEl.querySelector('.lw-rahmen[data-rahmen="' + haupt.id + '"]') : null;
    if (hEl) {
      var soll = haupt.h + 'mm';
      if (!noten.length) { if (hEl.style.height !== soll) hEl.style.height = soll; }
      else {
        var fb = document.createElement('div');
        fb.className = 'lw-zusatz lw-fussnoten'; fb.setAttribute('contenteditable', 'false');
        fb.style.left = haupt.x + 'mm'; fb.style.width = haupt.b + 'mm'; fb.style.bottom = (pf.h - haupt.y - haupt.h) + 'mm';
        noten.forEach(function (f) {
          var p = document.createElement('div'); p.className = 'lw-fn-eintrag'; p.setAttribute('data-fn', f.id);
          var z = document.createElement('sup'); z.className = 'lw-fn-nr'; z.textContent = String(f.nr);
          var t = document.createElement('span'); t.className = 'lw-fn-text'; t.innerHTML = LW.saeubern(f.html) || '';
          if (!t.textContent.trim()) { t.textContent = 'Fussnote ohne Text'; t.setAttribute('data-leer', 'true'); }
          p.appendChild(z); p.appendChild(document.createTextNode(' ')); p.appendChild(t); fb.appendChild(p);
        });
        sEl.appendChild(fb);
        var los = !sEl.isConnected, ort = null;
        if (los) { ort = messOrt(); ort.appendChild(sEl); }
        var hoeheMm = sEl.offsetHeight ? fb.offsetHeight / sEl.offsetHeight * pf.h : 0;
        if (los) ort.removeChild(sEl);
        var rest = Math.max(10, haupt.h - hoeheMm - 2);
        var neuH = rest.toFixed(2) + 'mm';
        if (hEl.style.height !== neuH) hEl.style.height = neuH;
        sEl.setAttribute('data-fn-hoehe', hoeheMm.toFixed(1));
      }
    }
  };

  LW.an('doc-geaendert', D.vergiss);
  LW.an('doc-geladen', D.vergiss);
})();

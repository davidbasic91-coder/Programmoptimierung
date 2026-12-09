/* == 37-serie.js: Seriendruck (W31): Vorlage (offenes Dokument) + Liste -> je Zeile eine Kopie mit ersetzten Platzhaltern. Besitzer: Paket «Ausfüllfelder und Seriendruck» ==
   Platzhalter im Text: «Spaltenname» (mit den Anführungszeichen « »). Nur Namen, die als Spalte in der Liste vorkommen, gelten (Gross-/Kleinschreibung und
   Leerzeichen am Rand egal). Die Liste liegt im Dokument: doc.serie = { spalten: [...], zeilen: [[...], ...] }.
   Schnittstelle: LW.serie.erzeuge(doc, serie) -> neues Dokument-Objekt (noch nicht gespeichert); LW.serie.liste(text) -> { spalten, zeilen } (wirft bei Fehlern). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var MAX_ZEILEN = 60, MAX_SEITEN = 400, MAX_LISTE_ZEILEN = 500, MAX_SPALTEN = 40, MAX_DATEI = 2 * 1024 * 1024;
  var RE = /«([^«»\n]{1,80})»/g;

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function wert(v) { return String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim(); }
  function sieht_aus_wie_platzhalter(name) { var t = String(name).trim(); return !!t && t.length <= 40 && !/[.!?:;,]/.test(t); }

  /* ================= Liste lesen ================= */
  function trennzeichen(text) {
    var inQ = false, tab = 0, semi = 0, komma = 0, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (c === '"') inQ = !inQ;
      else if (c === '\n' && !inQ) break;
      else if (!inQ) { if (c === '\t') tab++; else if (c === ';') semi++; else if (c === ',') komma++; }
    }
    if (tab) return '\t';
    if (semi && semi >= komma) return ';';
    if (komma) return ',';
    return '\t';
  }
  function liste(text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) throw new Error('Die Liste ist leer. Füge Zeilen ein oder wähle eine Datei.');
    var sep = trennzeichen(text), zeilen = [], zeile = [], feld = '', inQ = false, mitQ = false, i, c;
    function feldEnde() { zeile.push(feld.trim()); feld = ''; mitQ = false; }
    function zeileEnde() { feldEnde(); if (zeile.some(function (x) { return x !== ''; })) zeilen.push(zeile); zeile = []; }
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else inQ = false; }
        else feld += c;
      } else if (c === '"' && feld === '' && !mitQ) { inQ = true; mitQ = true; }
      else if (c === sep) feldEnde();
      else if (c === '\n') zeileEnde();
      else feld += c;
    }
    if (inQ) throw new Error('In der Liste fehlt ein schliessendes Anführungszeichen (").');
    if (feld !== '' || zeile.length) zeileEnde();
    if (zeilen.length < 2) throw new Error('Die Liste braucht oben eine Zeile mit den Spaltennamen und darunter mindestens eine Zeile mit Werten.');
    var spalten = zeilen[0].slice();
    while (spalten.length && spalten[spalten.length - 1] === '') spalten.pop();   // leere Spalten am Rand (Tabulatoren am Zeilenende)
    if (!spalten.length) throw new Error('Die erste Zeile enthält keine Spaltennamen.');
    if (spalten.length > MAX_SPALTEN) throw new Error('Die Liste hat mehr als ' + MAX_SPALTEN + ' Spalten.');
    var gesehen = {};
    spalten.forEach(function (n, j) {
      if (!n) throw new Error('Spalte ' + (j + 1) + ' hat in der ersten Zeile keinen Namen.');
      if (/[«»\n]/.test(n)) throw new Error('Der Spaltenname «' + n + '» enthält ein unerlaubtes Zeichen (« oder »).');
      if (n.length > 60) throw new Error('Der Spaltenname «' + n.slice(0, 20) + '…» ist länger als 60 Zeichen.');
      var k = norm(n);
      if (gesehen[k]) throw new Error('Der Spaltenname «' + n + '» kommt zweimal vor (Gross- und Kleinschreibung zählen nicht).');
      gesehen[k] = 1;
    });
    var daten = zeilen.slice(1);
    if (daten.length > MAX_LISTE_ZEILEN) throw new Error('Die Liste hat mehr als ' + MAX_LISTE_ZEILEN + ' Zeilen.');
    var out = daten.map(function (z, r) {
      var extra = z.slice(spalten.length).some(function (x) { return x !== ''; });
      if (extra) throw new Error('Zeile ' + (r + 1) + ' hat mehr Werte als Spalten. Prüfe, ob ein Wert ein Trennzeichen enthält (dann in Anführungszeichen setzen).');
      var o = z.slice(0, spalten.length);
      while (o.length < spalten.length) o.push('');
      o.forEach(function (x) { if (x.length > 500) throw new Error('Ein Wert in Zeile ' + (r + 1) + ' ist länger als 500 Zeichen.'); });
      return o;
    });
    return { spalten: spalten, zeilen: out };
  }
  function dekodiere(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }   // ältere Excel-Dateien (ANSI)
  }

  /* ================= Platzhalter ersetzen ================= */
  function abbildung(spalten, zeile) {
    var m = {};
    spalten.forEach(function (n, j) { m[norm(n)] = wert(zeile ? zeile[j] : ''); });
    return m;
  }
  function hat(m, k) { return Object.prototype.hasOwnProperty.call(m, k); }
  /* Text (rein) */
  function ersetzeText(text, m, info) {
    return String(text == null ? '' : text).replace(RE, function (alles, name) {
      var k = norm(name);
      if (hat(m, k)) { if (info) info.gefunden[k] = (info.gefunden[k] || 0) + 1; return m[k]; }
      if (info && sieht_aus_wie_platzhalter(name)) info.unbekannt.push({ name: name.trim(), seitenId: info.seitenId, blockId: info.blockId });
      return alles;
    });
  }
  /* Inline-HTML: der Platzhalter darf über mehrere Textknoten gehen (z. B. «<b>Vor</b>name»). Die Formatierung des ersten Zeichens («) bleibt. */
  function ersetzeHtml(html, m, info) {
    html = String(html == null ? '' : html);
    if (html.indexOf('«') < 0) return html;
    var t = document.createElement('template');
    t.innerHTML = html;
    var root = t.content, seg = [], text = '';
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { seg.push({ k: n, von: text.length, len: n.nodeValue.length }); text += n.nodeValue; }
      else if (n.nodeName === 'BR') text += '\n';
    }
    var reps = [], mm;
    RE.lastIndex = 0;
    while ((mm = RE.exec(text))) {
      var k = norm(mm[1]);
      if (hat(m, k)) { reps.push({ start: mm.index, end: mm.index + mm[0].length, wert: m[k] }); if (info) info.gefunden[k] = (info.gefunden[k] || 0) + 1; }
      else if (info && sieht_aus_wie_platzhalter(mm[1])) info.unbekannt.push({ name: mm[1].trim(), seitenId: info.seitenId, blockId: info.blockId });
    }
    if (!reps.length) return html;
    function segVon(pos) { for (var i = 0; i < seg.length; i++) if (pos >= seg[i].von && pos < seg[i].von + seg[i].len) return i; return -1; }
    for (var r = reps.length - 1; r >= 0; r--) {
      var rp = reps[r], i0 = segVon(rp.start), i1 = segVon(rp.end - 1);
      if (i0 < 0 || i1 < 0) continue;
      var off0 = rp.start - seg[i0].von, off1 = rp.end - seg[i1].von;
      if (i0 === i1) { var c = seg[i0].k.nodeValue; seg[i0].k.nodeValue = c.slice(0, off0) + rp.wert + c.slice(off1); }
      else {
        seg[i0].k.nodeValue = seg[i0].k.nodeValue.slice(0, off0) + rp.wert;
        for (var q = i0 + 1; q < i1; q++) seg[q].k.nodeValue = '';
        seg[i1].k.nodeValue = seg[i1].k.nodeValue.slice(off1);
      }
    }
    // leer gewordene Formatierungs-Elemente entfernen
    var leer = root.querySelectorAll('b,i,u,s,sub,sup,mark,span,a'), z;
    for (z = leer.length - 1; z >= 0; z--) if (!leer[z].firstChild) leer[z].remove();
    var d = document.createElement('div');
    d.appendChild(root);
    return d.innerHTML;
  }
  /* durchläuft alle Texte einer Seite; schreiben=true ersetzt am Objekt */
  function durchlaufe(seite, m, info, schreiben) {
    (seite.rahmen || []).forEach(function (r) {
      if (r && r.typ && r.typ !== 'text') {   // Objekte (Etappe 4): Text einer Form und Alternativtext
        if (info) { info.seitenId = seite.id; info.blockId = null; }
        ['text', 'alt'].forEach(function (k) { if (typeof r[k] === 'string' && r[k]) { var nt = ersetzeText(r[k], m, info); if (schreiben) r[k] = nt; } });
        return;
      }
      if (!r || r.typ !== 'text' || !Array.isArray(r.bloecke)) return;
      r.bloecke.forEach(function (b) {
        if (!b) return;
        if (info) { info.seitenId = seite.id; info.blockId = b.id; }
        var neu;
        if (b.typ === 'absatz') { neu = ersetzeHtml(b.html, m, info); if (schreiben) b.html = neu; }
        else if (b.typ === 'tabelle') {
          (b.zeilen || []).forEach(function (zl) { (zl || []).forEach(function (zelle) {
            if (!zelle || zelle.weg || zelle.html == null) return;
            neu = ersetzeHtml(zelle.html, m, info); if (schreiben) zelle.html = neu;
          }); });
        }
        else if (b.typ === 'feld') { neu = ersetzeText(b.beschriftung, m, info); if (schreiben) b.beschriftung = neu; }
        else if (b.typ === 'bild') {
          if (b.alt) { neu = ersetzeText(b.alt, m, info); if (schreiben) b.alt = neu; }
          if (typeof b.beschriftung === 'string' && b.beschriftung) { neu = ersetzeText(b.beschriftung, m, info); if (schreiben) b.beschriftung = neu; }
        }
      });
    });
  }
  function analyse(doc, serie) {
    var info = { gefunden: {}, unbekannt: [], seitenId: null, blockId: null };
    var m = abbildung(serie.spalten, null);
    (doc.seiten || []).forEach(function (s) { durchlaufe(s, m, info, false); });
    return info;
  }

  /* ================= Kopien erzeugen ================= */
  function pruefeSerie(serie) {
    if (!serie || !Array.isArray(serie.spalten) || !serie.spalten.length || !Array.isArray(serie.zeilen) || !serie.zeilen.length) throw new Error('Es gibt noch keine Liste. Füge zuerst eine Liste ein.');
  }
  function grenze(doc, serie) {
    var n = serie.zeilen.length, s = doc.seiten.length;
    if (n > MAX_ZEILEN) return 'Pro Lauf sind höchstens ' + MAX_ZEILEN + ' Zeilen möglich. Deine Liste hat ' + n + ' Zeilen. Teile sie in mehrere Listen auf.';
    if (n * s > MAX_SEITEN) return 'Pro Lauf sind höchstens ' + MAX_SEITEN + ' Seiten möglich. ' + n + ' Zeilen mal ' + s + ' Seite' + (s === 1 ? '' : 'n') + ' ergäben ' + (n * s) + ' Seiten. Teile die Liste in kleinere Teile auf.';
    return '';
  }
  /* sammel: alle Blöcke der Kopie; ihre neuen Kennungen vergibt LW.dossier.neueIds für die ganze Zeile auf einmal (Verweise und Fussnoten bleiben richtig).
     ctx (X-06c, eine je Serienzeile): { doc, rk: alte -> neue Rahmenkennung, st: alte -> neue Story-Kennung, ketten: neue Rahmen verketteter Texte, vorschau }.
     Ein verketteter Rahmen (rahmen.bloecke ist bei ihm nicht aufzählbar, also nicht in der JSON-Kopie) trägt in der Kopie seinen sichtbaren Anteil als
     echtes Feld; storiesBilden setzt daraus die Stories der Kopie zusammen. */
  function kopiere(seite, m, nr, belegt, sammel, ctx) {
    var s = JSON.parse(JSON.stringify(seite));
    s.id = LW.neueId('s'); s._von = seite.id;
    var rk = {};
    (s.rahmen || []).forEach(function (r, ri) {
      var alt = (seite.rahmen || [])[ri], rn = LW.neueId('r');
      if (ctx && ctx.doc && LW.story && alt && LW.story.ist(ctx.doc, alt)) {
        r.bloecke = JSON.parse(JSON.stringify(LW.story.anteil(ctx.doc, alt)));
        if (ctx.vorschau) delete r.story;   // Vorschau: ein Rahmen mit eigenem Text, ohne Kette
        else { r.story = ctx.st[alt.story] || (ctx.st[alt.story] = LW.neueId('st')); ctx.ketten.push(r); }
      } else if (r.story) { delete r.story; if (!Array.isArray(r.bloecke)) r.bloecke = []; }   // Kette, die es nicht mehr gibt: einzelner Rahmen
      rk[r.id] = rn; if (ctx) ctx.rk[r.id] = rn; r.id = rn;
      (r.bloecke || []).forEach(function (b) {
        if (!b) return;
        sammel.push(b);
        if (b.typ === 'feld') {
          var basis = String(b.name || 'feld') + '_' + nr, name = basis, k = 2;
          while (belegt[name]) { name = basis + '_' + k; k++; }
          belegt[name] = 1; b.name = name;
        }
      });
    });
    durchlaufe(s, m, null, true);
    if (s.animationen) s._rk = rk;   // Animationen hängt linksNachfuehren um, sobald die neuen Blockkennungen da sind
    return s;
  }
  /* X-06c: Je Serienzeile bekommt jede Kette eine eigene Story mit neuen Kennungen (Story, Rahmenliste auf die neuen Rahmen). Der Text ist die Folge der
     Anteile der kopierten Rahmen (die Blöcke sind schon ersetzt und tragen die neuen Kennungen); danach tragen die Rahmen nur noch die Ansicht. */
  /* SONST-Q09: Nur die erste Kopie behält die Hauptstory (Textfluss mit neuen Seiten, «Textfluss ausschalten»); die Hauptstory jeder weiteren Kopie wird eine
     gewöhnliche Kette ihrer Rahmen (art 'text'), sonst gäbe es mehrere Hauptstories und die Befehle träfen nur die erste.
     SONST-Q01: Die neue Story wird nie im Editor gemessen (das Seriendokument ist nicht offen). Darum übernimmt sie die Verteilung der Vorlage: Jeder Rahmen
     zeigt so viele Blöcke, wie sein Vorbild beim letzten Messen zeigte (LW.story.anteil in kopiere). Ohne das stünde der ganze Text im ersten Rahmen. */
  function storiesBilden(neu, doc, ctx) {
    var wo = {};
    ctx.ketten.forEach(function (r) { wo[r.id] = r; });
    Object.keys(ctx.st).forEach(function (alt) {
      var st = doc.stories[alt], nid = ctx.st[alt];
      var rahmen = (st.rahmen || []).map(function (rid) { return ctx.rk[rid]; }).filter(function (rid) { return rid && wo[rid]; });
      var ns = {}; Object.keys(st).forEach(function (k) { if (k !== 'id' && k !== 'rahmen' && k !== 'bloecke') ns[k] = JSON.parse(JSON.stringify(st[k])); });
      ns.id = nid; ns.rahmen = rahmen; ns.bloecke = [];
      if (ns.art === 'haupt' && neu.stories && Object.keys(neu.stories).some(function (k) { return neu.stories[k].art === 'haupt'; })) ns.art = 'text';
      var anzahl = {};
      rahmen.forEach(function (rid) { var bl = wo[rid].bloecke || []; anzahl[rid] = bl.length; ns.bloecke = ns.bloecke.concat(bl); });
      if (LW.fluss && LW.fluss.setze && rahmen.length) LW.fluss.setze(nid, anzahl, LW.fluss.uebersatz ? LW.fluss.uebersatz(alt) : 0);
      if (!neu.stories) neu.stories = {};
      neu.stories[nid] = ns;
    });
    ctx.ketten.forEach(function (r) { delete r.bloecke; });   // ansichtAnbringen (am Ende von erzeuge) setzt die Ansicht
  }
  /* Sprünge und Anker an Objekten zeigen in der Kopie auf die Kopie ('@seitenId', '#blockId', rahmen.anker.block). seiten: die Seiten EINER Kopie, karte: alte -> neue Blockkennungen */
  function linksNachfuehren(seiten, karte) {
    var sk = {}; seiten.forEach(function (s) { if (s._von) sk[s._von] = s.id; });
    seiten.forEach(function (s) {
      delete s._von;
      if (s._rk) { LW.animationenNachfuehren(s, s._rk, karte); delete s._rk; }
      (s.rahmen || []).forEach(function (r) {
        if (r.anker && typeof r.anker === 'object' && karte && karte[r.anker.block]) r.anker.block = karte[r.anker.block];   // SONST-Q10: Verankerung (13i-anker.js) an den Absatz der Kopie
        var l = typeof r.link === 'string' ? r.link : '';
        if (l.charAt(0) === '@' && sk[l.slice(1)]) r.link = '@' + sk[l.slice(1)];
        else if (l.charAt(0) === '#' && karte && karte[l.slice(1)]) r.link = '#' + karte[l.slice(1)];
      });
    });
  }
  function erzeuge(doc, serie) {
    if (!doc || !Array.isArray(doc.seiten)) throw new Error('Es ist kein Dokument offen.');
    if (doc === LW.zustand.doc && E.syncAusDom) E.syncAusDom();
    serie = serie || doc.serie;
    pruefeSerie(serie);
    var g = grenze(doc, serie); if (g) throw new Error(g);
    var neu = LW.kopieDokument(doc);   // K1 (IDEE-Q07)
    delete neu.nurLesen; delete neu.stories;   // X-06c: die Stories der Vorlage gehören zu ihren Rahmen; jede Kopie bekommt eigene (storiesBilden)
    neu.id = LW.neueId('d');
    neu.titel = (doc.titel || 'Ohne Titel') + ' (Serie)';
    neu.serie = { spalten: [], zeilen: [] };
    neu.erstellt = LW.jetzt(); neu.geaendert = neu.erstellt;
    neu.seiten = [];
    neu.fussnoten = {};
    var belegt = {};
    serie.zeilen.forEach(function (z, i) {
      var m = abbildung(serie.spalten, z);
      var sammel = [], erste = neu.seiten.length, vorher = Object.keys(neu.fussnoten).length, ctx = { doc: doc, rk: {}, st: {}, ketten: [] };
      doc.seiten.forEach(function (s) { neu.seiten.push(kopiere(s, m, i + 1, belegt, sammel, ctx)); });
      linksNachfuehren(neu.seiten.slice(erste), LW.dossier.neueIds(sammel, neu, doc.fussnoten || {}));
      storiesBilden(neu, doc, ctx);
      // jede Kopie ist ein eigener Abschnitt: Seitenzahlen, Fussnoten, Abbildungen und Verzeichnisse zählen je Kopie (07-dossier.js)
      if (neu.seiten[erste]) neu.seiten[erste].abschnitt = true;
      Object.keys(neu.fussnoten).slice(vorher).forEach(function (id) { neu.fussnoten[id].html = ersetzeHtml(neu.fussnoten[id].html || '', m, null); });
    });
    if (LW.story) LW.story.ansichtAnbringen(neu);   // X-06c: verkettete Rahmen zeigen ihren Anteil der neuen Story
    /* Kommentare gehören nicht ins Seriendokument: Liste weg, Marken im Text auflösen */
    delete neu.kommentare;
    LW.dossier.jederBlock(neu, function (b) { LW.dossier.htmlStellen(b).forEach(function (st) {
      if (!st.html || st.html.indexOf('data-lw-kommentar') < 0) return;
      st.setze(LW.kommentare && LW.kommentare.ohneMarken ? LW.kommentare.ohneMarken(st.html) : st.html.replace(/<span data-lw-kommentar="[^"]*">([\s\S]*?)<\/span>/g, '$1'));
    }); });
    return neu;
  }
  function kopienEinerZeile(doc, serie, i) {
    var m = abbildung(serie.spalten, serie.zeilen[i]), belegt = {}, sammel = [], ctx = { doc: doc, rk: {}, st: {}, ketten: [], vorschau: true };
    var seiten = doc.seiten.map(function (s) { return kopiere(s, m, i + 1, belegt, sammel, ctx); });
    linksNachfuehren(seiten, LW.dossier.neueIds(sammel, null));
    return seiten;
  }

  /* ================= Hinweise ================= */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, l = [];
    if (doc && doc.serie && Array.isArray(doc.serie.spalten) && doc.serie.spalten.length) {
      var a = analyse(doc, doc.serie), gesehen = {};
      var kf = [doc.kopfzeile, doc.fusszeile].map(function (z) { return z ? [z.links, z.mitte, z.rechts].join(' ') : ''; }).join(' ');
      if (doc.serie.spalten.some(function (sp) { return kf.indexOf('«' + sp + '»') >= 0; })) l.push({ id: 'serie-kopffuss', art: 'hinweis', text: 'In der Kopf- oder Fusszeile steht ein Platzhalter der Seriendruck-Liste. Dort wird er nicht ersetzt, weil die Kopf- und Fusszeile für alle Kopien gleich ist.' });
      a.unbekannt.forEach(function (u, i) {
        l.push({ id: 'serie-' + i + '-' + u.blockId, art: 'hinweis', text: 'Der Platzhalter «' + u.name + '» passt zu keiner Spalte der Seriendruck-Liste. Er bleibt als normaler Text stehen.', seitenId: u.seitenId, blockId: u.blockId });
      });
    }
    LW.hinweise.melde('serie', l);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 250); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);

  /* ================= Dialog ================= */
  function setzeListe(l) {
    return LW.aendern('Liste für Seriendruck', function (d) { d.serie = { spalten: l.spalten, zeilen: l.zeilen }; });
  }
  function entferneListe() {
    return LW.aendern('Liste für Seriendruck entfernen', function (d) { delete d.serie; });
  }
  function hatListe(doc) { return !!(doc && doc.serie && Array.isArray(doc.serie.spalten) && doc.serie.spalten.length && Array.isArray(doc.serie.zeilen) && doc.serie.zeilen.length); }

  function zeigen() {
    var doc = LW.zustand.doc;
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    E.syncAusDom();
    var merk = E.merkeAuswahl();
    var dlg = null, zeilenNr = 0, fehlerText = '', wurzel = el('div', { class: 'lw-feldgruppe lw-se' });
    var seitenWort = doc.art === 'praesentation' ? 'Folie' : 'Seite';

    function schliesseUnd(fn) { if (dlg) dlg.schliessen(); setTimeout(fn, 0); }
    function uebernimm(text) {
      try { var l = liste(text); fehlerText = ''; setzeListe(l); zeilenNr = 0; return true; }
      catch (e) { fehlerText = e.message; return false; }
    }

    /* ---- Schritt 1 ---- */
    function schritt1() {
      var d = LW.zustand.doc, tx = el('textarea', { class: 'lw-eingabe lw-se-liste', rows: '5', 'aria-label': 'Liste einfügen', 'data-feld': 'liste',
        placeholder: 'Vorname\tNachname\nAnna\tBeispiel\nBen\tMuster' });
      var datei = el('input', { type: 'file', accept: '.csv,.txt,.tsv,text/csv,text/plain,text/tab-separated-values', hidden: '', 'aria-label': 'Listendatei wählen', 'data-feld': 'datei' });
      datei.addEventListener('change', function () {
        var f = datei.files && datei.files[0]; if (!f) return;
        if (/\.(xlsx|xls|ods|numbers)$/i.test(f.name)) { fehlerText = 'Excel-Dateien kann das Werkzeug nicht lesen. Kopiere die Zellen in Excel und füge sie hier ein, oder speichere die Tabelle als CSV.'; zeichne(); return; }
        if (f.size > MAX_DATEI) { fehlerText = 'Die Datei ist zu gross (höchstens 2 MB).'; zeichne(); return; }
        f.arrayBuffer().then(function (buf) { uebernimm(dekodiere(new Uint8Array(buf))); zeichne(); },
          function () { fehlerText = 'Die Datei liess sich nicht lesen.'; zeichne(); });
      });
      var teile = [
        el('h3', { text: '1. Liste' }),
        el('p', { text: 'Füge hier eine Liste ein, zum Beispiel deine Klassenliste: in Excel die Zellen kopieren und hier einfügen. Du kannst auch eine Datei (.csv oder .txt) wählen. Die erste Zeile enthält die Spaltennamen, zum Beispiel Vorname und Nachname.' }),
        tx,
        el('div', { class: 'lw-se-knoepfe' }, [
          ui.knopf('Liste übernehmen', 'haupt', function () { var v = tx.value; if (uebernimm(v)) zeichne(); else zeichne(v); }),
          ui.knopf('Datei wählen …', 'ghost', function () { datei.click(); }),
          hatListe(d) ? ui.knopf('Liste entfernen', 'ghost', function () { entferneListe(); fehlerText = ''; zeichne(); }) : null,
          datei
        ]),
        fehlerText ? el('p', { class: 'lw-fehlertext', role: 'alert', text: fehlerText }) : null,
        el('p', { class: 'lw-text-leise', text: 'Die Liste liegt mit dem Dokument in deinem Claude-Konto. Trage keine heiklen Angaben ein.' })
      ];
      if (hatListe(d)) {
        var s = d.serie, zeigeN = Math.min(s.zeilen.length, 8);
        teile.push(el('p', { class: 'lw-se-stand', 'data-serie-stand': '', text: 'Aktuelle Liste: ' + s.zeilen.length + (s.zeilen.length === 1 ? ' Zeile, ' : ' Zeilen, ') + s.spalten.length + (s.spalten.length === 1 ? ' Spalte' : ' Spalten') }));
        teile.push(el('div', { class: 'lw-se-tabellenrahmen' }, el('table', { class: 'lw-tabelle-ui lw-se-tabelle' }, [
          el('thead', {}, el('tr', {}, s.spalten.map(function (n) { return el('th', { text: n }); }))),
          el('tbody', {}, s.zeilen.slice(0, zeigeN).map(function (z) { return el('tr', {}, z.map(function (x) { return el('td', { text: x }); })); }))
        ])));
        if (s.zeilen.length > zeigeN) teile.push(el('p', { class: 'lw-text-leise', text: '… und ' + (s.zeilen.length - zeigeN) + ' weitere Zeilen.' }));
      }
      return el('section', { class: 'lw-feldgruppe lw-se-schritt', data: { schritt: '1' } }, teile);
    }

    /* ---- Schritt 2 ---- */
    function schritt2() {
      var d = LW.zustand.doc, teile = [el('h3', { text: '2. Platzhalter' })];
      teile.push(el('p', { text: 'Schreibe in deinen Text den Spaltennamen in Anführungszeichen, zum Beispiel «Vorname». In jeder Kopie steht dann der Wert aus der Liste. Der Name muss genau zu einer Spalte passen (Gross- und Kleinschreibung spielt keine Rolle).' }));
      if (!hatListe(d)) { teile.push(el('p', { class: 'lw-text-leise', text: 'Füge zuerst eine Liste ein.' })); return el('section', { class: 'lw-feldgruppe lw-se-schritt', data: { schritt: '2' } }, teile); }
      var a = analyse(d, d.serie), nichtVerwendet = [];
      var zeilen = d.serie.spalten.map(function (n) {
        var k = norm(n), anz = a.gefunden[k] || 0;
        if (!anz) nichtVerwendet.push(n);
        return el('tr', { data: { spalte: n } }, [
          el('td', { text: '«' + n + '»' }),
          el('td', { class: 'lw-text-leise', text: anz ? anz + (anz === 1 ? ' Mal im Dokument' : ' Mal im Dokument') : 'nicht verwendet' }),
          el('td', {}, ui.knopf('Platzhalter an der Schreibmarke einfügen', 'klein', function () { platzhalterEinfuegen(n); }))
        ]);
      });
      teile.push(el('table', { class: 'lw-tabelle-ui lw-se-platzhalter' }, el('tbody', {}, zeilen)));
      var gefunden = Object.keys(a.gefunden).length;
      teile.push(el('p', { class: 'lw-se-bilanz', text: gefunden ? 'Im Dokument gefunden: ' + gefunden + (gefunden === 1 ? ' Platzhalter.' : ' verschiedene Platzhalter.') : 'Im Dokument steht noch kein Platzhalter.' }));
      if (nichtVerwendet.length && gefunden) teile.push(el('p', { class: 'lw-text-leise', 'data-nicht-verwendet': '', text: 'Nicht verwendete Spalten: ' + nichtVerwendet.join(', ') + '.' }));
      if (a.unbekannt.length) {
        teile.push(el('div', { class: 'lw-hinweis lw-hinweis--hinweis lw-se-unbekannt' }, [
          el('div', { class: 'lw-hinweis-text' }, [el('span', { class: 'lw-hinweis-art', text: 'Hinweis: ' }),
            'Diese Stellen sehen wie Platzhalter aus, passen aber zu keiner Spalte. Sie bleiben normaler Text. Prüfe die Schreibweise.'])
        ]));
        teile.push(el('ul', { class: 'lw-se-unbekannt-liste' }, a.unbekannt.map(function (u) {
          return el('li', {}, ['«' + u.name + '» auf ' + seitenWort + ' ' + (LW.seitenNr(u.seitenId) + 1) + ' ',
            ui.knopf('Zeigen', 'klein', function () { schliesseUnd(function () { E.zeige(u.seitenId, u.blockId); }); })]);
        })));
      }
      return el('section', { class: 'lw-feldgruppe lw-se-schritt', data: { schritt: '2' } }, teile);
    }
    function platzhalterEinfuegen(name) {
      if (LW.zustand.modus !== 'bearbeiten') { ui.toast('Das geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
      if (!merk || !E.setzeAuswahl(merk)) { ui.toast('Setze zuerst die Schreibmarke an die Stelle im Text, wo der Platzhalter stehen soll, und öffne den Seriendruck dann neu.', 'hinweis'); return; }
      var ok = E.domBefehl('Platzhalter einfügen', function () { document.execCommand('insertText', false, '«' + name + '»'); });
      if (ok) { merk = E.merkeAuswahl() || merk; setTimeout(function () { zeichne(); }, 60); }
    }

    /* ---- Schritt 3 ---- */
    function schritt3() {
      var d = LW.zustand.doc, teile = [el('h3', { text: '3. Vorschau und Ausgabe' })];
      if (!hatListe(d)) { teile.push(el('p', { class: 'lw-text-leise', text: 'Sobald eine Liste da ist, siehst du hier die Vorschau.' })); return el('section', { class: 'lw-feldgruppe lw-se-schritt', data: { schritt: '3' } }, teile); }
      var s = d.serie;
      if (zeilenNr >= s.zeilen.length) zeilenNr = 0;
      var wahl = el('select', { class: 'lw-auswahl', 'aria-label': 'Zeile für die Vorschau', 'data-feld': 'zeile' }, s.zeilen.map(function (z, i) {
        return el('option', { value: String(i), text: 'Zeile ' + (i + 1) + ': ' + (z.slice(0, 2).filter(Boolean).join(' ') || '(leer)') });
      }));
      wahl.value = String(zeilenNr);
      wahl.addEventListener('change', function () { zeilenNr = +wahl.value; zeichne(); });
      var kopien = kopienEinerZeile(d, s, zeilenNr), massstab = 0.2;
      var mini = el('div', { class: 'lw-se-vorschau' }, kopien.slice(0, 6).map(function (seite) {
        var sEl = E.rendereSeite(seite, { doc: d });
        sEl.style.transformOrigin = '0 0'; sEl.style.transform = 'scale(' + massstab + ')'; sEl.style.margin = '0';
        return el('div', { class: 'lw-se-mini', style: { width: (d.format.b * LW.MM * massstab) + 'px', height: (d.format.h * LW.MM * massstab) + 'px', overflow: 'hidden', position: 'relative', flex: 'none' } }, sEl);
      }));
      var gesamt = s.zeilen.length * d.seiten.length, grund = grenze(d, s);
      teile.push(el('div', { class: 'lw-se-zeile' }, [el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Vorschau für' }), wahl])]));
      teile.push(mini);
      if (kopien.length > 6) teile.push(el('p', { class: 'lw-text-leise', text: 'Gezeigt sind die ersten 6 von ' + kopien.length + ' ' + seitenWort + 'n dieser Zeile.' }));
      teile.push(el('p', { class: 'lw-se-summe', 'data-summe': '', text: s.zeilen.length + (s.zeilen.length === 1 ? ' Zeile' : ' Zeilen') + ' mal ' + d.seiten.length + ' ' + (d.seiten.length === 1 ? seitenWort : seitenWort + 'n') + ' ergibt ' + gesamt + ' ' + (gesamt === 1 ? seitenWort : seitenWort + 'n') + '.' }));
      if (grund) teile.push(el('p', { class: 'lw-fehlertext', role: 'alert', text: grund }));
      var pdfDa = !!(LW.pdf && typeof LW.pdf.bytes === 'function');
      var grundPdf = grund || (pdfDa ? '' : 'Das Speichern als PDF ist noch nicht verfügbar. Lege die Kopien als neues Dokument an und speichere es von dort als PDF.');
      var bDok = ui.knopf('Als neues Dokument anlegen', grund ? 'sperre' : 'haupt', function () { if (grund) { ui.toast(grund, 'hinweis'); return; } alsDokument(bDok); });
      bDok.setAttribute('data-knopf', 'als-dokument');
      var bPdf = ui.knopf('Als ein PDF speichern', grundPdf ? 'sperre' : 'ghost', function () { if (grundPdf) { ui.toast(grundPdf, 'hinweis'); return; } alsPdf(bPdf); });
      bPdf.setAttribute('data-knopf', 'als-pdf');
      if (grund) { bDok.setAttribute('aria-disabled', 'true'); bDok.title = grund; }
      if (grundPdf) { bPdf.setAttribute('aria-disabled', 'true'); bPdf.title = grundPdf; }
      teile.push(el('div', { class: 'lw-se-knoepfe' }, [bDok, bPdf]));
      if (!pdfDa && !grund) teile.push(el('p', { class: 'lw-text-leise', text: grundPdf }));
      teile.push(el('p', { class: 'lw-text-leise', text: 'Das neue Dokument bekommt den Titel «' + (d.titel || 'Ohne Titel') + ' (Serie)». Dort gehen alle Exporte (Word, PowerPoint, PDF). Deine Vorlage bleibt unverändert.' }));
      return el('section', { class: 'lw-feldgruppe lw-se-schritt', data: { schritt: '3' } }, teile);
    }

    /* Fehlermeldung ohne Rohtext (ui.fehler kommt aus dem Kern; sonst gewöhnliche Meldung). */
    function fehl(was, e) { if (ui.fehler) return ui.fehler(was, e); ui.toast(was + '.', 'fehler'); }
    function alsDokument(knopf) {
      var d = LW.zustand.doc, neu;
      try { neu = erzeuge(d, d.serie); } catch (e) { fehl('Der Seriendruck liess sich nicht ausführen', e); return; }
      knopf.setAttribute('aria-disabled', 'true');
      LW.ablage.medienVerknuepfen(neu.id, LW.medienIds(neu))
        .then(function () { return LW.ablage.speichern(neu); })
        .then(function () { return LW.oeffne(neu.id); })
        .then(function (o) {
          if (o) { if (dlg) dlg.schliessen(); ui.toast('Neues Dokument «' + neu.titel + '» mit ' + neu.seiten.length + ' Seiten angelegt.', 'ok'); }
          else knopf.removeAttribute('aria-disabled');
        })
        .catch(function (e) { knopf.removeAttribute('aria-disabled'); fehl('Das neue Dokument liess sich nicht speichern', e); });
    }
    function alsPdf(knopf) {
      var d = LW.zustand.doc, neu;
      try { neu = erzeuge(d, d.serie); } catch (e) { fehl('Der Seriendruck liess sich nicht ausführen', e); return; }
      var zusatz = LW.fassung.zusatzName(neu);
      neu = LW.fassung.fuerExport(neu);   // jede Datei beginnt mit der gewählten Fassung (AUFBAU 14)
      function erstelle() {
        knopf.setAttribute('aria-disabled', 'true');
        var fs = ui.fortschritt ? ui.fortschritt('Das PDF wird erstellt …') : null;
        if (!fs) ui.toast('Das PDF wird erstellt …', 'hinweis');
        return Promise.resolve(LW.pdf.bytes(neu, { art: 'pdf' }))
          .then(function (bytes) { return LW.herunterladen(neu.titel + (zusatz ? ' (' + zusatz + ')' : '') + '.pdf', bytes); })
          .then(function (ok) { knopf.removeAttribute('aria-disabled'); if (fs) { if (ok === false) fs.weg(); else fs.fertig('Das PDF ist gespeichert.', 'ok'); } })
          .catch(function (e) { knopf.removeAttribute('aria-disabled'); if (fs) fs.fehler('Das PDF liess sich nicht erstellen', e); else fehl('Das PDF liess sich nicht erstellen', e); });
      }
      if (LW.einmal) LW.einmal('serie-pdf', 'Das Erstellen des PDF', erstelle); else erstelle();
    }

    function zeichne(listenText) {
      wurzel.textContent = '';
      wurzel.appendChild(schritt1());
      wurzel.appendChild(schritt2());
      wurzel.appendChild(schritt3());
      if (listenText) { var t = wurzel.querySelector('textarea[data-feld="liste"]'); if (t) t.value = listenText; }
    }
    zeichne();
    dlg = ui.dialog({ titel: 'Seriendruck', breite: 820, klasse: 'lw-dialog--serie', inhalt: wurzel, knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }

  LW.befehl('serie.zeigen', { titel: 'Seriendruck', funktion: 'W31', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: zeigen });
  LW.serie = { erzeuge: erzeuge, liste: liste, analyse: analyse, ersetzeHtml: function (html, m) { return ersetzeHtml(html, m, null); }, MAX_ZEILEN: MAX_ZEILEN, MAX_SEITEN: MAX_SEITEN };
  LW.funktionEcht('W31', 'serie.zeigen');
})();

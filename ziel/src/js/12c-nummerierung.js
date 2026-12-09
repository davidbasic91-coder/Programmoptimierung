/* == 12c-nummerierung.js: Nummerierung als Definition mit Ebenen und Instanz (Runde 7, M2-B, NF-01; wie Word abstractNum/num und InDesign «Liste»).
   Modell (06-modell.js, M2-A): doc.nummerierungen = { <id>: { id, name, ebenen: [ { art, format, zeichen, start, einzug, haengend } ] } };
   Instanz am Absatz: block.liste.def = <id> (zusätzlich zu art und ebene), block.liste.neu = true = «Neu beginnen». Ohne def gilt die bisherige Liste.
   Zählung: je Definition über das ganze Dokument (Seiten, Rahmen, Absätze in Lesereihenfolge, wie LW.ueberschriftNummern), je Ebene;
   eine höhere Ebene setzt die tieferen zurück, «Neu beginnen» setzt ab seiner Ebene zurück. Das Zeichen kommt aus der Definition:
   ändert sich die Definition, folgen alle Instanzen (Bildschirm: data-nr und CSS, Export: LW.listenZeichen).
   Anzeige angehängt an: LW.listenZeichen (06-modell.js ruft LW.nummerierungZeichen), LW.vorlagenCss (ruft LW.nummerierungCss),
   E.rendereSeite / E.zeichneBlock / E.syncAusDom (setzen data-def, data-nr, data-liste nach dem Zeichnen). Wortlaute ENTWURF. == */
(function () {
  'use strict';
  var LW = window.LW;
  var FORMATE = ['1.', '1)', 'a)', 'a.', 'A.', 'i.', 'I.'];
  LW.NUMMER_FORMATE = FORMATE;

  /* ---------- Formate ---------- */
  function buchstaben(n, gross) {
    var s = '';
    while (n > 0) { n -= 1; s = String.fromCharCode((gross ? 65 : 97) + (n % 26)) + s; n = Math.floor(n / 26); }
    return s;
  }
  var ROEM = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  function roemisch(n, gross) {
    var s = '';
    ROEM.forEach(function (p) { while (n >= p[0]) { s += p[1]; n -= p[0]; } });
    return gross ? s : s.toLowerCase();
  }
  /* n: ganze Zahl; Buchstaben und römische Zahlen gibt es erst ab 1 (davor die Zahl selbst), römisch bis 3999 */
  LW.nummerierungFormat = function (n, format) {
    n = Math.round(+n) || 0;
    var f = FORMATE.indexOf(format) >= 0 ? format : '1.', ende = f.charAt(f.length - 1), k = f.charAt(0), z;
    if (k === '1' || n < 1) z = String(n);
    else if (k === 'a') z = buchstaben(n, false);
    else if (k === 'A') z = buchstaben(n, true);
    else if (n > 3999) z = String(n);
    else z = roemisch(n, k === 'I');
    return z + ende;
  };

  /* ---------- Zählung über das Dokument ---------- */
  /* Ergebnis: { ids: { blockId: { zeichen, def, ebene, art, neu } }, objs: [liste-Objekt], zeichen: [Text] }.
     Nur Absätze mit liste.def, deren Definition es gibt; alle anderen Listen zählt die bisherige Regel. */
  function zaehlung(doc) {
    var aus = { ids: {}, objs: [], zeichen: [] };
    if (!doc || !doc.nummerierungen || typeof doc.nummerierungen !== 'object') return aus;
    var defs = {}, zaehler = {};
    function def(id) { if (!(id in defs)) defs[id] = LW.nummerierung(doc, id); return defs[id]; }
    (doc.seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        LW.rahmenBloecke(r, doc).forEach(function (b) {
          if (!b || b.typ !== 'absatz' || !b.liste || !b.liste.def) return;
          var d = def(b.liste.def);
          if (!d) return;
          var e = Math.max(0, Math.min(d.ebenen.length - 1, parseInt(b.liste.ebene, 10) || 0)), z = zaehler[d.id] || (zaehler[d.id] = []), i, text;
          if (b.liste.neu === true) for (i = e; i < 9; i++) z[i] = undefined;
          var lv = d.ebenen[e];
          if (lv.art === 'nummer') { z[e] = z[e] === undefined ? lv.start : z[e] + 1; text = LW.nummerierungFormat(z[e], lv.format); }
          else text = lv.zeichen;
          for (i = e + 1; i < 9; i++) z[i] = undefined;
          aus.ids[b.id] = { zeichen: text, def: d.id, ebene: e, art: lv.art, neu: b.liste.neu === true };
          aus.objs.push(b.liste); aus.zeichen.push(text);
        });
      });
    });
    return aus;
  }
  LW.nummerierungZaehlung = zaehlung;   // frisch gerechnet, ohne Zwischenspeicher: { ids, objs, zeichen }

  /* Zwischenspeicher: gilt für dasselbe Dokumentobjekt bis zum nächsten Ereignis oder Zeitschlag (sonst rechnete jeder Absatz das ganze Dokument) */
  var speicher = null;
  function leeren() { speicher = null; }
  LW.nummerierungLeeren = leeren;
  function hole(doc) {
    if (speicher && speicher.doc === doc) return speicher.z;
    speicher = { doc: doc, z: zaehlung(doc) };
    if (typeof setTimeout === 'function') setTimeout(leeren, 0);
    return speicher.z;
  }
  ['doc-geaendert', 'doc-geladen', 'text-gelesen'].forEach(function (n) { if (LW.anZuerst) LW.anZuerst(n, leeren); });

  /* Haken für LW.listenZeichen: eintraege[i] = { liste, id? }. Gefunden wird über die Block-Id (wenn der Eintrag sie trägt) oder über das
     Listenobjekt des Blocks; sonst null (= bisherige Regel). */
  LW.nummerierungZeichen = function (eintraege, index, doc) {
    var e = eintraege[index];
    if (!e || !e.liste || !e.liste.def) return null;
    var d = doc !== undefined ? doc : (LW.zustand && LW.zustand.doc);
    if (!d || !d.nummerierungen) return null;
    var z = hole(d);
    if (e.id && z.ids[e.id]) return z.ids[e.id].zeichen;
    var k = z.objs.indexOf(e.liste);
    return k >= 0 ? z.zeichen[k] : null;
  };

  /* ---------- CSS: Einzug und hängender Einzug je Ebene ---------- */
  function mm(x) { return (Math.round(x * 100) / 100) + 'mm'; }
  LW.nummerierungCss = function (doc, W) {
    var n = doc && doc.nummerierungen;
    if (!n || typeof n !== 'object') return '';
    var css = '';
    Object.keys(n).forEach(function (id) {
      var d = LW.nummerierung(doc, id);
      if (!d) return;
      var grund = W + ' p.lw-b[data-liste][data-def="' + d.id + '"]';
      for (var i = 0; i < Math.max(4, d.ebenen.length); i++) {   // der Editor kennt die Ebenen 0 bis 3; weiter hinaus gilt die letzte Ebene der Definition
        var lv = d.ebenen[Math.min(i, d.ebenen.length - 1)], sel = grund + '[data-ebene="' + i + '"]';
        css += sel + '{padding-left:' + mm(lv.einzug + lv.haengend) + '}\n';
        css += sel + '::before{left:' + mm(lv.einzug) + ';width:' + mm(lv.haengend) + '}\n';
        css += sel + ' > .lw-pdf-nr{left:' + mm(lv.einzug) + ' !important;width:' + mm(lv.haengend) + ' !important}\n';   // PDF: echtes Element statt ::before (40-export-pdf.js)
      }
    });
    return css;
  };

  /* ---------- Anzeige im DOM ---------- */
  var neuBekannt = {};   // Block-Ids, die beim letzten Zeichnen «Neu beginnen» trugen (erkennt den Absatz, den Enter abspaltet)
  function markiere(p, info) {
    if (p.getAttribute('data-def') !== info.def) p.setAttribute('data-def', info.def);
    var art = info.art === 'punkt' ? 'punkt' : 'nummer';
    if (p.getAttribute('data-liste') !== art) p.setAttribute('data-liste', art);
    if (p.getAttribute('data-nr') !== info.zeichen) p.setAttribute('data-nr', info.zeichen);
    if (info.neu) { if (!p.hasAttribute('data-neu')) p.setAttribute('data-neu', '1'); } else if (p.hasAttribute('data-neu')) p.removeAttribute('data-neu');
  }
  /* wurzel: Seite, Rahmen oder Block; setzt data-def, data-liste, data-nr, data-neu an den Absätzen mit Definition und nimmt data-def weg, wo sie fehlt */
  LW.nummerierungDom = function (wurzel, doc) {
    doc = doc || (LW.zustand && LW.zustand.doc);
    if (!wurzel || !doc) return;
    var ps = wurzel.matches && wurzel.matches('p.lw-b') ? [wurzel] : Array.prototype.slice.call(wurzel.querySelectorAll('p.lw-b[data-liste], p.lw-b[data-def]'));
    if (!ps.length) return;
    var z = doc.nummerierungen ? hole(doc) : null;
    ps.forEach(function (p) {
      var info = z && z.ids[p.getAttribute('data-block')];
      if (info) markiere(p, info);
      else if (p.hasAttribute('data-def')) { p.removeAttribute('data-def'); p.removeAttribute('data-neu'); }
    });
  };
  function alleSeiten() { var b = typeof document !== 'undefined' ? document.getElementById('lw-seiten') : null; return b ? b : null; }

  /* Enter spaltet einen Absatz ab: Der Editor kopiert das Modell des ersten Teils (10-editor.js leseRahmen), also auch «Neu beginnen».
     Der neue Absatz darf nicht ebenfalls neu beginnen: Marke dort entfernen, als Folgeänderung desselben Schritts. (Wunsch an Mitarbeiter 1: in leseRahmen für Abgespaltene liste.neu löschen.) */
  function abgespalteneNeuMarken() {
    var wurzel = alleSeiten(), doc = LW.zustand && LW.zustand.doc;
    if (!wurzel || !doc || !doc.nummerierungen) return;
    merkeNeuJetzt();
    var weg = [], seiten = [];
    Array.prototype.forEach.call(wurzel.querySelectorAll('p.lw-b[data-neu]'), function (p) {
      var id = p.getAttribute('data-block'), f = id && LW.block(id);
      if (!f || !f.block.liste || f.block.liste.neu !== true || neuBekannt[id]) return;
      weg.push(id); if (seiten.indexOf(f.seite.id) < 0) seiten.push(f.seite.id);
    });
    if (!weg.length) return;
    LW.aendern('Neu beginnen', function () {
      weg.forEach(function (id) { var f = LW.block(id); if (f && f.block.liste) delete f.block.liste.neu; });
    }, { seiten: seiten, anhaengen: true, ausSync: true, ohneRendern: true, auchGesperrt: true });
  }
  /* P1 (PERF-11): Bisher lief merkeNeu für jede gezeichnete Seite über alle Seiten (Neuzeichnen aller Seiten: Seiten²). Jetzt merkt sich
     das Zeichnen einer Seite nur, dass neu gezählt werden muss; gezählt wird einmal am Ende des Ablaufs (Mikroaufgabe) oder sofort, bevor
     neuBekannt gelesen wird. Das Dokument ist dabei dasselbe wie beim Zeichnen (dazwischen liest niemand das DOM ins Modell).
     Ohne Nummerierungen im Dokument (d.nummerierungen) wird neuBekannt nie gebraucht: dann nichts tun. */
  var neuPlan = null;
  function planeMerkeNeu(doc) {
    var schon = !!neuPlan;
    neuPlan = doc;
    if (!schon) Promise.resolve().then(merkeNeuJetzt);
  }
  function merkeNeuJetzt() {
    if (!neuPlan) return;
    try { merkeNeu(neuPlan); } catch (e) { console.error('LW Nummerierung', e); }
  }
  function merkeNeu(doc) {
    neuPlan = null;
    neuBekannt = {};
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { LW.rahmenBloecke(r, doc).forEach(function (b) { if (b && b.liste && b.liste.neu === true) neuBekannt[b.id] = 1; }); }); });
  }

  function umhuellen() {
    var E = LW.editor;
    if (!E || typeof document === 'undefined') return;
    var seiteVor = E.rendereSeite;
    if (typeof seiteVor === 'function') E.rendereSeite = function (seite, opt) {
      var s = seiteVor.apply(this, arguments);
      try { var d = (opt && opt.doc) || LW.zustand.doc; if (d && d.nummerierungen) { LW.nummerierungDom(s, d); planeMerkeNeu(d); } } catch (e) { console.error('LW Nummerierung', e); }
      return s;
    };
    var blockVor = E.zeichneBlock;
    if (typeof blockVor === 'function') E.zeichneBlock = function (b, eintraege, i, kontext) {
      var p = blockVor.apply(this, arguments);
      try { if (p && b && b.liste && b.liste.def) LW.nummerierungDom(p, (kontext && kontext.doc) || LW.zustand.doc); } catch (e) { console.error('LW Nummerierung', e); }
      return p;
    };
    var syncVor = E.syncAusDom;
    if (typeof syncVor === 'function') E.syncAusDom = function () {
      var r = syncVor.apply(this, arguments);
      if (r === false) return r;   // nichts gelesen: nichts neu zu zählen
      try {
        var doc = LW.zustand.doc, w = alleSeiten();
        if (doc && doc.nummerierungen && w) { leeren(); abgespalteneNeuMarken(); leeren(); LW.nummerierungDom(w, doc); merkeNeu(doc); }
      } catch (e) { console.error('LW Nummerierung', e); }
      return r;
    };
  }
  umhuellen();

  /* ---------- Modell: anlegen, anwenden, Neubeginn (reine Funktionen auf dem Dokument; die Befehle rufen sie in LW.aendern) ---------- */
  var KLASSISCH = ['1.', 'a)', 'i.', '1)'];   // die vier Ebenen der bisherigen Nummerierung
  function nummerId(doc) {
    var id;
    do { id = LW.neueId('nr'); } while (doc.nummerierungen && doc.nummerierungen[id]);
    return id;
  }
  /* Neue Definition mit vier Ebenen im Aussehen der bisherigen Liste (art: 'nummer' | 'punkt'); Rückgabe: id */
  LW.nummerierungAnlegen = function (doc, name, art) {
    if (!doc.nummerierungen || typeof doc.nummerierungen !== 'object') doc.nummerierungen = {};
    var id = nummerId(doc), pk = LW.listenPunkte(doc), eb = [];
    for (var i = 0; i < 4; i++) {
      eb.push(art === 'punkt'
        ? { art: 'punkt', zeichen: pk[i % pk.length], start: 1, einzug: 6 * i, haengend: 6 }
        : { art: 'nummer', format: KLASSISCH[i], start: 1, einzug: 6 * i, haengend: 6 });
    }
    var n = String(name || '').trim() || ('Liste ' + (Object.keys(doc.nummerierungen).length + 1));
    doc.nummerierungen[id] = LW.normNummerierung({ id: id, name: n, ebenen: eb }, id);
    return id;
  };
  /* Definition ersetzen (Dialog «Bearbeiten»); Rückgabe: bereinigte Definition oder null */
  LW.nummerierungSetzen = function (doc, id, def) {
    if (!doc.nummerierungen || !doc.nummerierungen[id]) return null;
    var n = LW.normNummerierung(def, id);
    if (!n) return null;
    doc.nummerierungen[id] = n;
    return n;
  };
  /* Absatz bekommt die Definition: Ebene bleibt (höchstens 0 bis 3, wie im Editor), art folgt der Ebene der Definition */
  LW.nummerierungAnwenden = function (doc, block, id) {
    var d = LW.nummerierung(doc, id);
    if (!d || !block || block.typ !== 'absatz') return false;
    var l = {}; if (block.liste) Object.keys(block.liste).forEach(function (k) { l[k] = block.liste[k]; });
    l.ebene = Math.max(0, Math.min(3, parseInt(l.ebene, 10) || 0));
    l.def = id;
    l.art = d.ebenen[Math.min(l.ebene, d.ebenen.length - 1)].art === 'punkt' ? 'punkt' : 'nummer';
    block.liste = l;
    return true;
  };
  /* An: Nummerierung beginnt an diesem Absatz neu; aus: setzt sie fort. Nur Absätze mit Definition. */
  LW.nummerierungNeuBeginnen = function (block, an) {
    if (!block || block.typ !== 'absatz' || !block.liste || !block.liste.def) return false;
    if (an) block.liste.neu = true; else delete block.liste.neu;
    return true;
  };
  /* Wie viele Absätze tragen die Definition? (für die Anzeige im Bereich) */
  LW.nummerierungBenutzt = function (doc, id) {
    var n = 0;
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { LW.rahmenBloecke(r, doc).forEach(function (b) { if (b && b.liste && b.liste.def === id) n += 1; }); }); });
    return n;
  };
  LW.nummerierungListe = function (doc) {
    var o = (doc && doc.nummerierungen) || {};
    return Object.keys(o).map(function (id) { return LW.nummerierung(doc, id); }).filter(Boolean);
  };

  /* ---------- Befehle (Band macht die Leitung L1): nummerierung.neu, .anwenden, .neuBeginnen, .bearbeiten ---------- */
  var E = LW.editor;
  function imText() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.lernpfad && LW.lernpfad.imText && LW.lernpfad.imText()) return LW.LP_GRUND || 'Im Lernpfad-Dossier gilt das nicht.';
    return E && E.auswahl && E.auswahl().rahmenId ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  function gewaehlte() {   // Absätze der Auswahl: [{ block, rahmen, seite }]
    var a = E.auswahl(), aus = [];
    a.blockIds.forEach(function (id) { var f = LW.block(id); if (f && f.block.typ === 'absatz') aus.push(f); });
    return aus;
  }
  function ersteDefinition() {
    var f = gewaehlte()[0];
    return f && f.block.liste && f.block.liste.def ? f.block.liste.def : null;
  }
  function aendereAuswahl(titel, fn) {
    E.syncAusDom();
    var a = E.auswahl();
    if (!a.blockIds.length) { LW.ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
    return LW.aendern(titel, function (doc) { fn(doc, gewaehlte()); }, { seiten: [a.seitenId] });
  }
  function nach(r) { if (LW.panelSofort) LW.panelSofort(); if (LW.bereiche && LW.bereiche.zeichneUnten) LW.bereiche.zeichneUnten(); return r; }

  /* Die ganze zusammenhängende Liste um den ersten gewählten Absatz (Absätze mit liste ohne def, unmittelbar hintereinander im Rahmen) */
  function lauf(f) {
    var bl = LW.rahmenBloecke(f.rahmen), i = f.index, von = i, bis = i;
    function frei(b) { return b && b.typ === 'absatz' && b.liste && !b.liste.def; }
    while (von > 0 && frei(bl[von - 1])) von -= 1;
    while (bis < bl.length - 1 && frei(bl[bis + 1])) bis += 1;
    return bl.slice(von, bis + 1).filter(frei);
  }
  LW.befehl('nummerierung.neu', {
    titel: 'Neue Liste aus dieser Liste',
    aktiv: function () {
      var g = imText(); if (g !== true) return g;
      var f = gewaehlte()[0];
      if (!f || !f.block.liste) return 'Die Schreibmarke steht nicht in einer Liste.';
      return f.block.liste.def ? 'Diese Liste hat schon eine Definition. Ändere sie mit «Liste bearbeiten».' : true;
    },
    /* arg (freiwillig): { name } legt ohne Rückfrage an */
    ausfuehren: function (arg) {
      var f = gewaehlte()[0], art = f && f.block.liste && f.block.liste.art === 'punkt' ? 'punkt' : 'nummer';
      function anlegen(name) {
        return nach(aendereAuswahl('Liste als Definition anlegen', function (doc, bloecke) {
          var id = LW.nummerierungAnlegen(doc, name, art);
          lauf(bloecke[0]).forEach(function (blk) { LW.nummerierungAnwenden(doc, blk, id); });
        }));
      }
      if (arg && typeof arg === 'object' && typeof arg.name === 'string') return anlegen(arg.name);
      var vorschlag = 'Liste ' + (LW.nummerierungListe(LW.zustand.doc).length + 1);
      return LW.ui.eingabe('Neue Liste', 'Name der Liste', vorschlag, 'Anlegen').then(function (name) { return name ? anlegen(name) : false; });
    }
  });

  function waehleDefinition(doc, titel, jaText) {   // Dialog: eine Definition auswählen -> Promise<id|null>
    return new Promise(function (ok) {
      var el = LW.ui.el, sel = el('select', { class: 'lw-auswahl', 'aria-label': 'Liste' }, LW.nummerierungListe(doc).map(function (d) { return el('option', { value: d.id, text: d.name }); })), gewaehlt = false;
      LW.ui.dialog({
        titel: titel, breite: 440, inhalt: el('label', { class: 'lw-feld' }, [el('span', { text: 'Liste' }), sel]),
        knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: jaText, art: 'haupt', aktion: function () { gewaehlt = true; ok(sel.value); } }],
        beimSchliessen: function () { if (!gewaehlt) ok(null); }
      });
    });
  }
  LW.befehl('nummerierung.anwenden', {
    titel: 'Liste anwenden',
    aktiv: function () {
      var g = imText(); if (g !== true) return g;
      return LW.nummerierungListe(LW.zustand.doc).length ? true : 'Es gibt noch keine Liste. Lege zuerst eine an: Schreibmarke in eine Liste, «Neue Liste aus dieser Liste».';
    },
    /* arg (freiwillig): Id der Definition; ohne arg fragt ein Dialog */
    ausfuehren: function (arg) {
      function setze(id) {
        if (!LW.nummerierung(LW.zustand.doc, id)) { LW.ui.toast('Diese Liste gibt es nicht mehr.', 'hinweis'); return false; }
        return nach(aendereAuswahl('Liste anwenden', function (doc, bloecke) { bloecke.forEach(function (x) { LW.nummerierungAnwenden(doc, x.block, id); }); }));
      }
      if (typeof arg === 'string') return setze(arg);
      return waehleDefinition(LW.zustand.doc, 'Liste anwenden', 'Anwenden').then(function (id) { return id ? setze(id) : false; });
    }
  });

  LW.befehl('nummerierung.neuBeginnen', {
    titel: 'Nummerierung neu beginnen',
    aktiv: function () {
      var g = imText(); if (g !== true) return g;
      return ersteDefinition() ? true : 'Der Absatz gehört zu keiner Liste mit Definition. Wende zuerst eine Liste an.';
    },
    gedrueckt: function () { var f = gewaehlte()[0]; return !!(f && f.block.liste && f.block.liste.neu === true); },
    ausfuehren: function () {
      var f = gewaehlte()[0], an = !(f && f.block.liste && f.block.liste.neu === true);
      return nach(aendereAuswahl(an ? 'Nummerierung neu beginnen' : 'Nummerierung fortsetzen', function (doc, bloecke) { LW.nummerierungNeuBeginnen(bloecke[0].block, an); }));
    }
  });

  /* Dialog «Liste bearbeiten»: Name und je Ebene Art, Format, Zeichen, Start, Einzug, hängender Einzug */
  function bearbeitenDialog(id) {
    var doc = LW.zustand.doc, el = LW.ui.el, d = LW.nummerierung(doc, id);
    if (!d) { LW.ui.toast('Diese Liste gibt es nicht mehr.', 'hinweis'); return false; }
    var arbeit = JSON.parse(JSON.stringify(d)), zeilen = el('div', { class: 'lw-nr-ebenen' });
    var name = el('input', { class: 'lw-eingabe', type: 'text', value: arbeit.name, 'aria-label': 'Name der Liste', data: { feld: 'nr-name' } });
    name.addEventListener('input', function () { arbeit.name = name.value; });
    function zahl(wert, min, max, schritt, feld, i, bez) {
      var f = el('input', { class: 'lw-eingabe', type: 'number', value: String(wert), min: String(min), max: String(max), step: String(schritt), 'aria-label': bez + ' Ebene ' + (i + 1), data: { feld: 'nr-' + feld + '-' + i } });
      f.addEventListener('change', function () { var v = parseFloat(f.value); arbeit.ebenen[i][feld] = isFinite(v) ? Math.max(min, Math.min(max, v)) : wert; f.value = String(arbeit.ebenen[i][feld]); });
      return f;
    }
    function zeichne() {
      zeilen.textContent = '';
      arbeit.ebenen.forEach(function (lv, i) {
        var art = el('select', { class: 'lw-auswahl', 'aria-label': 'Art Ebene ' + (i + 1), data: { feld: 'nr-art-' + i } }, [el('option', { value: 'nummer', text: 'Nummer' }), el('option', { value: 'punkt', text: 'Punkt' })]);
        art.value = lv.art;
        art.addEventListener('change', function () { lv.art = art.value; if (lv.art === 'nummer' && !lv.format) lv.format = '1.'; if (lv.art === 'punkt' && !lv.zeichen) lv.zeichen = '•'; zeichne(); });
        var mitte;
        if (lv.art === 'nummer') {
          mitte = el('select', { class: 'lw-auswahl', 'aria-label': 'Format Ebene ' + (i + 1), data: { feld: 'nr-format-' + i } }, FORMATE.map(function (f) { return el('option', { value: f, text: f === '1.' ? '1.  2.  3.' : f === '1)' ? '1)  2)  3)' : f === 'a)' ? 'a)  b)  c)' : f === 'a.' ? 'a.  b.  c.' : f === 'A.' ? 'A.  B.  C.' : f === 'i.' ? 'i.  ii.  iii.' : 'I.  II.  III.' }); }));
          mitte.value = lv.format || '1.';
          mitte.addEventListener('change', function () { lv.format = mitte.value; });
        } else {
          mitte = el('input', { class: 'lw-eingabe', type: 'text', value: lv.zeichen || '•', maxlength: '3', 'aria-label': 'Zeichen Ebene ' + (i + 1), data: { feld: 'nr-zeichen-' + i } });
          mitte.addEventListener('input', function () { if (mitte.value) lv.zeichen = mitte.value.slice(0, 3); });
        }
        zeilen.appendChild(el('div', { class: 'lw-nr-ebene', data: { ebene: i }, style: { display: 'grid', gridTemplateColumns: '2.4em 1fr 1.3fr 4.5em 4.5em 4.5em', gap: '6px', alignItems: 'center', marginBottom: '6px' } }, [
          el('span', { text: String(i + 1) }), art, mitte,
          lv.art === 'nummer' ? zahl(lv.start, 0, 9999, 1, 'start', i, 'Start') : el('span'),
          zahl(lv.einzug, 0, 100, 0.5, 'einzug', i, 'Einzug'), zahl(lv.haengend, 0, 50, 0.5, 'haengend', i, 'Hängend')
        ]));
      });
    }
    zeichne();
    var kopf = el('div', { class: 'lw-nr-kopf', style: { display: 'grid', gridTemplateColumns: '2.4em 1fr 1.3fr 4.5em 4.5em 4.5em', gap: '6px', fontSize: '12px', opacity: '.75', marginBottom: '4px' } },
      ['Ebene', 'Art', 'Format / Zeichen', 'Start', 'Einzug mm', 'Hängend mm'].map(function (t) { return el('span', { text: t }); }));
    var mehr = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost', text: 'Ebene hinzufügen', on: { click: function () {
      if (arbeit.ebenen.length >= 9) { LW.ui.toast('Mehr als 9 Ebenen gibt es nicht.', 'hinweis'); return; }
      var l = arbeit.ebenen[arbeit.ebenen.length - 1], n = JSON.parse(JSON.stringify(l)); n.einzug = Math.min(100, l.einzug + l.haengend); arbeit.ebenen.push(n); zeichne();
    } } });
    var weniger = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost', text: 'Letzte Ebene entfernen', on: { click: function () {
      if (arbeit.ebenen.length <= 1) { LW.ui.toast('Eine Ebene bleibt.', 'hinweis'); return; }
      arbeit.ebenen.pop(); zeichne();
    } } });
    LW.ui.dialog({
      titel: 'Liste bearbeiten', breite: 640, klasse: 'lw-nr-dialog',
      inhalt: [el('label', { class: 'lw-feld' }, [el('span', { text: 'Name' }), name]), kopf, zeilen, el('div', { class: 'lw-fv-aktionen' }, [mehr, weniger]),
        el('p', { class: 'lw-text-leise', text: 'Alle Absätze mit dieser Liste folgen der Änderung.' })],
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Übernehmen', art: 'haupt', id: 'nr-uebernehmen', aktion: function () {
        var ok = LW.aendern('Liste ändern', function (dok) { LW.nummerierungSetzen(dok, id, arbeit); }, { seiten: [] });
        nach(ok);
        return ok !== false;
      } }]
    });
    return true;
  }
  LW.nummerierungBearbeiten = bearbeitenDialog;
  LW.befehl('nummerierung.bearbeiten', {
    titel: 'Liste bearbeiten',
    aktiv: function () {
      if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
      if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
      return LW.nummerierungListe(LW.zustand.doc).length ? true : 'Es gibt noch keine Liste.';
    },
    /* arg (freiwillig): Id der Definition; sonst die des Absatzes, sonst die einzige oder eine Auswahl */
    ausfuehren: function (arg) {
      var doc = LW.zustand.doc, id = typeof arg === 'string' ? arg : (E && E.auswahl && E.auswahl().rahmenId ? ersteDefinition() : null), alle = LW.nummerierungListe(doc);
      if (!id && alle.length === 1) id = alle[0].id;
      if (id) return bearbeitenDialog(id);
      return waehleDefinition(doc, 'Liste bearbeiten', 'Weiter').then(function (w) { return w ? bearbeitenDialog(w) : false; });
    }
  });

  /* ---------- Abschnitt «Listen» im Bereich Formatvorlagen (17c ruft LW.nummerierungAbschnitt) ---------- */
  LW.nummerierungAbschnitt = function (doc, gesperrt) {
    var el = LW.ui.el, k = el('div', { class: 'lw-kachel lw-feldgruppe lw-fv-listen', data: { abschnitt: 'listen' } }, [el('h3', { text: 'Listen' })]);
    var alle = LW.nummerierungListe(doc), f = null;
    try { f = E && E.auswahl && E.auswahl().rahmenId ? gewaehlte()[0] : null; } catch (e) { f = null; }
    var aktuell = f && f.block.liste ? f.block.liste.def : null;
    function knopf(text, befehl, arg, titel) {
      var a = LW.befehlAktiv(befehl), b = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-fv-knopf', text: text, title: typeof a === 'string' ? a : (titel || null), on: {
        mousedown: function (e) { e.preventDefault(); },
        click: function () { LW.fuehreAus(befehl, arg); nach(); }
      } });
      if (a !== true || gesperrt) b.setAttribute('aria-disabled', 'true');
      return b;
    }
    if (!alle.length) k.appendChild(el('p', { class: 'lw-text-leise', text: 'Noch keine Liste. Setze die Schreibmarke in eine Liste und lege sie als Definition an: Alle Absätze mit ihr folgen jeder Änderung.' }));
    alle.forEach(function (d) {
      var n = LW.nummerierungBenutzt(doc, d.id);
      k.appendChild(el('div', { class: 'lw-fv-eintrag lw-hell lw-nr-eintrag' + (aktuell === d.id ? ' ist-aktiv' : ''), data: { liste: d.id }, style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } }, [
        el('span', { class: 'lw-fv-probe', text: d.name, style: { flex: '1 1 8em' } }),
        el('span', { class: 'lw-fv-groesse', text: d.ebenen.length + (d.ebenen.length === 1 ? ' Ebene' : ' Ebenen') + ' · ' + n + ' Abs.' }),
        knopf('Anwenden', 'nummerierung.anwenden', d.id, d.name + ' auf die gewählten Absätze anwenden'),
        knopf('Bearbeiten', 'nummerierung.bearbeiten', d.id, d.name + ' bearbeiten')
      ]));
    });
    k.appendChild(el('div', { class: 'lw-fv-aktionen' }, [
      knopf('Neue Liste aus dieser Liste', 'nummerierung.neu', undefined, 'Legt die Liste unter der Schreibmarke als Definition an'),
      knopf('Neu beginnen', 'nummerierung.neuBeginnen', undefined, 'Die Nummerierung beginnt an diesem Absatz wieder bei 1')
    ]));
    return k;
  };
})();

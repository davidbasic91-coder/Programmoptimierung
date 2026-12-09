/* == 38-barrierefrei.js: Alternativtext für Bilder und Prüfung auf Barrierefreiheit (W35). Besitzer: Paket Barrierefreiheit == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var B = LW.barrierefrei = {};
  var MAX_ALT = 250;
  /* Markerfarben wie in src/css/00-werte.css (--mk-…) */
  var MARKER = { gelb: '#FFE066', gruen: '#A9E5A0', blau: '#A6D3F7', rosa: '#F8B3D1', orange: '#FFC078' };
  var MARKER_NAME = { gelb: 'gelb', gruen: 'grün', blau: 'blau', rosa: 'rosa', orange: 'orange' };

  /* ---------- Hilfen (ohne DOM) ---------- */
  function textVon(html) {
    return String(html == null ? '' : html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  }
  function blocksVon(rahmen) { return rahmen && Array.isArray(rahmen.bloecke) ? rahmen.bloecke : []; }
  function istAbsatz(b) { return b && (b.typ === 'absatz' || !b.typ); }
  function istTabelle(b) { return b && b.typ === 'tabelle'; }
  function zelleHtml(z) { return z && !z.weg ? String(z.html || '') : ''; }
  /* alle HTML-Stücke eines Textblocks (Absatz oder Zellen) */
  function htmlStuecke(b) {
    if (istAbsatz(b)) return [String(b.html || '')];
    if (istTabelle(b)) {
      var out = [];
      (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { out.push(zelleHtml(c)); }); });
      return out;
    }
    return [];
  }
  function seitenName(doc, i) { return (doc.art === 'praesentation' ? 'Folie ' : 'Seite ') + (i + 1); }
  function ebeneVon(doc, b) {
    if (!istAbsatz(b)) return 0;
    var v = doc.vorlagen && doc.vorlagen[b.vorlage];
    return v && +v.ebene > 0 ? +v.ebene : 0;
  }

  /* Kontrast nach WCAG 2.x: Verhältnis der relativen Helligkeiten, 1 bis 21 */
  function rgb(hex) {
    var s = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    if (!/^[0-9a-f]{6}$/i.test(s)) return null;
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }
  function helligkeit(c) {
    var l = c.map(function (v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  }
  B.kontrast = function (a, b) {
    var x = rgb(a), y = rgb(b);
    if (!x || !y) return null;
    var la = helligkeit(x), lb = helligkeit(y);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  function zahl(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function gross(v) { return +v.groesse >= 18 || (+v.groesse >= 14 && !!v.fett); }

  var BILD_ENDUNG = /\.(png|jpe?g|gif|webp|bmp|svg|tiff?|heic|avif)$/i;
  var ALT_ANFANG = /^(bild von|foto von|grafik)(?![\p{L}\p{N}])/iu;
  var LINK_LEER = ['hier', 'hier klicken', 'hier klicken!', 'klicken', 'klick', 'klick hier', 'mehr', 'mehr lesen', 'mehr erfahren', 'link', 'der link', 'dieser link', 'weiter', 'lesen', 'dort', 'da', 'siehe hier', 'hier lang'];
  function linkNorm(t) { return t.toLowerCase().replace(/[.,:;!?›»«‹>…()"'„“”\s]+$/g, '').replace(/^[.,:;!?›»«‹>…()"'„“”\s]+/g, '').replace(/\s+/g, ' '); }
  function nackteAdresse(t) {
    return /^(https?:\/\/|www\.)\S+$/i.test(t) || /^[\w-]+(\.[\w-]+)*\.(ch|com|de|org|net|at|eu|info|swiss)(\/\S*)?$/i.test(t);
  }

  /* ---------- Die Prüfung: rein, arbeitet auf einem Dokument-Objekt ---------- */
  var REGELN = [
    { id: 'alt', titel: 'Bilder haben einen Alternativtext oder sind als Schmuck markiert', keys: ['alt-fehlt'] },
    { id: 'alt2', titel: 'Alternativtexte sind keine Dateinamen, beginnen nicht mit «Bild von» oder «Grafik» und sind nicht zu lang', keys: ['alt-verdaechtig'] },
    { id: 'ueb', titel: 'Überschriften: keine übersprungene Ebene, keine leere Überschrift', keys: ['ueberschrift-sprung', 'ueberschrift-leer'] },
    { id: 'ueb2', titel: 'Ein Dokument mit mehreren Seiten hat Überschriften', keys: ['ueberschrift-fehlt'], fuer: 'dokument' },
    { id: 'folie', titel: 'Jede Folie hat einen Titel, kein Titel kommt doppelt vor', keys: ['folie-ohne-titel', 'folie-titel-doppelt'], fuer: 'praesentation' },
    { id: 'tab', titel: 'Tabellen: Kopfzeile vorhanden, keine verbundenen Zellen, nicht leer', keys: ['tabelle-ohne-kopf', 'tabelle-verbunden', 'tabelle-leer'] },
    { id: 'link', titel: 'Linktexte sagen, wohin der Link führt', keys: ['link-nichtssagend', 'link-adresse'] },
    { id: 'kontrast', titel: 'Kontrast: Textfarben und Textmarker gegen den Hintergrund (Weiss angenommen)', keys: ['kontrast-text', 'kontrast-marker'] },
    { id: 'schrift', titel: 'Schrift ist gross genug (Dokument ab 9 pt, Präsentation ab 18 pt)', keys: ['schrift-klein'] },
    { id: 'titel', titel: 'Das Dokument hat einen Titel', keys: ['dokumenttitel'] },
    { id: 'feld', titel: 'Ausfüllfelder haben eine Beschriftung', keys: ['feld-ohne-beschriftung'] },
    { id: 'leer', titel: 'Keine drei oder mehr leeren Absätze hintereinander', keys: ['leere-absaetze'] },
    { id: 'sprache', titel: 'Die Sprache des Dokuments ist angegeben', keys: ['sprache'] }
  ];
  var NICHT_GEPRUEFT = [
    'Ob ein Alternativtext inhaltlich zum Bild passt. Das kann nur ein Mensch beurteilen.',
    'Ob die Lesereihenfolge im Kopf der Lesenden stimmt. Geprüft wird nicht, ob der Inhalt in einer sinnvollen Reihenfolge steht.',
    'Ob das exportierte PDF Strukturmarken hat (ein «getaggtes» PDF): Es hat keine. Vorleseprogramme lesen es darum nur als Text, ohne Überschriften und Tabellenstruktur.',
    'Ob Texte verständlich und in einfacher Sprache geschrieben sind.',
    'Farben und Kontrast innerhalb von Bildern. Beim Text wird ein weisser Hintergrund angenommen; Tabellentext und Text in Farbe aus anderen Quellen bleiben ungeprüft.',
    'Ob Tabellen mit mehreren Kopfebenen oder Kopfspalten richtig aufgebaut sind. Geprüft wird nur, ob es eine Kopfzeile gibt.',
    'Ob fremdsprachige Wörter oder Sätze als solche gekennzeichnet sind.'
  ];
  B.regeln = function (doc) { return REGELN.filter(function (r) { return !r.fuer || r.fuer === (doc && doc.art === 'praesentation' ? 'praesentation' : 'dokument'); }); };
  B.nichtGeprueft = function () { return NICHT_GEPRUEFT.slice(); };

  /* zw (nur für die laufende Prüfung, optional): Zwischenspeicher { doc, seiten: { seitenId: Ergebnis }, schmutz: { seitenId: true } }.
     Eine Seite wird nur neu geprüft, wenn sie geändert wurde (schmutz), ein anderes Seitenobjekt ist, an anderer Stelle steht oder der Stand aus den
     Seiten davor (letzte Überschriftsebene, schon gemeldete Farben und Schriftgrössen, Folientitel) ein anderer ist. Das Ergebnis bleibt dasselbe. */
  B.pruefe = function (doc, zw) {
    var f = [];
    if (!doc || typeof doc !== 'object') return f;
    var pres = doc.art === 'praesentation';
    var seiten = Array.isArray(doc.seiten) ? doc.seiten : [];
    var vorl = doc.vorlagen || {};
    function werteVon(id) { return typeof LW.vorlageWerte === 'function' ? LW.vorlageWerte(doc, id) : vorl[id]; }
    function farbeVon(wert) { return typeof LW.farbe === 'function' ? LW.farbe(doc, wert, wert) : wert; }   // nicht auflösbar: der Wert selbst (z. B. '#FF9', wie bisher)
    function melde(regel, art, seite, i, text, hilfe, block, aktion, schluessel) {
      var vorne = i >= 0 ? seitenName(doc, i) + ': ' : '';
      var x = { regel: regel, art: art, text: vorne + text, hilfe: hilfe, seitenId: seite ? seite.id : (seiten[0] && seiten[0].id), id: 'bf-' + regel + '-' + (block ? block.id : (seite ? seite.id : 'doc')) + (schluessel ? '-' + schluessel : '') };
      if (block) x.blockId = block.id;
      if (aktion) x.aktion = aktion;
      f.push(x);
    }
    var AKTION_ALT = function (b) { return { text: 'Alternativtext schreiben', befehl: 'bild.alt', arg: b.id }; };
    var AKTION_VORL = { text: 'Formatvorlagen öffnen', befehl: 'vorlagen.verwalten' };

    var letzteEbene = 0, hatUeberschrift = false;
    var titelSeen = {};
    var kontrastGemeldet = {}, schriftGemeldet = {};
    var zwS = null, zwNeu = null, aufz = null;
    if (zw) { if (zw.doc !== doc || !zw.seiten) { zw.doc = doc; zw.seiten = {}; } zwS = zw.seiten; zwNeu = {}; }
    function merkeKontrast(k) { kontrastGemeldet[k] = 1; if (aufz) aufz.kon.push(k); }
    function merkeSchrift(k) { schriftGemeldet[k] = 1; if (aufz) aufz.sch.push(k); }
    function standKennung(i) {
      return i + '\u0001' + letzteEbene + '\u0001' + Object.keys(kontrastGemeldet).join('\u0002') + '\u0001' + Object.keys(schriftGemeldet).join('\u0002') + (pres ? '\u0001' + JSON.stringify(titelSeen) : '');
    }

    seiten.forEach(function (s, i) {
      aufz = null;
      if (zwS) {
        var kenn = standKennung(i), c = zwS[s.id];
        if (c && c.s === s && c.kenn === kenn && !(zw.schmutz && zw.schmutz[s.id])) {   // unverändert: gemerktes Ergebnis übernehmen
          Array.prototype.push.apply(f, c.funde);
          letzteEbene = c.ebene;
          if (c.hat) hatUeberschrift = true;
          c.kon.forEach(function (k) { kontrastGemeldet[k] = 1; });
          c.sch.forEach(function (k) { schriftGemeldet[k] = 1; });
          c.tit.forEach(function (t) { titelSeen[t[0]] = t[1]; });
          zwNeu[s.id] = c;
          return;
        }
        aufz = { s: s, kenn: kenn, vonF: f.length, hat: false, kon: [], sch: [], tit: [] };
      }
      var rahmen = Array.isArray(s.rahmen) ? s.rahmen : [];
      /* Regel 4: Folientitel */
      if (pres) {
        var tr = rahmen.filter(function (r) { return r.rolle === 'titel'; });
        var titel = '';
        tr.forEach(function (r) { blocksVon(r).forEach(function (b) { if (istAbsatz(b)) titel += ' ' + textVon(b.html); }); });
        titel = titel.trim();
        if (!titel) melde('folie-ohne-titel', 'muss', s, i, 'Die Folie hat keinen Titel.', 'Schreibe einen kurzen Titel. Lesende mit Vorleseprogramm finden Folien sonst nur durch Durchblättern.', tr[0] && blocksVon(tr[0])[0]);
        else {
          var k = titel.toLowerCase();
          if (titelSeen[k] != null) melde('folie-titel-doppelt', 'sollte', s, i, 'Der Titel «' + titel + '» steht schon auf Folie ' + (titelSeen[k] + 1) + '.', 'Gib jeder Folie einen eigenen Titel, damit man sie unterscheiden kann.', tr[0] && blocksVon(tr[0])[0]);
          else { titelSeen[k] = i; if (aufz) aufz.tit.push([k, i]); }
        }
      }
      rahmen.forEach(function (r) {
        /* Etappe 4: frei platzierte Bilder (Rahmen typ 'bild') brauchen einen Alternativtext wie Bilder im Text */
        if (r && r.typ === 'bild' && !r.dekorativ && !String(r.alt || '').trim())
          melde('alt-fehlt', 'muss', s, i, 'Ein frei platziertes Bild hat keinen Alternativtext.', 'Klicke das Bild an und schreibe rechts unter «Eigenschaften» in ein bis zwei Sätzen, was es zeigt.', null, { text: 'Bild wählen', befehl: 'objekt.zeige', arg: r.id }, r.id);
        var leerLauf = [];
        function leerLaufEnde() {
          if (leerLauf.length >= 3) melde('leere-absaetze', 'sollte', s, i, leerLauf.length + ' leere Absätze hintereinander.', 'Leere Absätze als Abstand lesen Vorleseprogramme als «leer» vor. Stelle den Abstand in der Formatvorlage ein oder lösche die leeren Absätze.', leerLauf[0]);
          leerLauf = [];
        }
        blocksVon(r).forEach(function (b) {
          if (!b || typeof b !== 'object') return;
          /* leere Absätze */
          if (istAbsatz(b) && !textVon(b.html) && !/<img\b/i.test(b.html || '')) leerLauf.push(b); else leerLaufEnde();

          if (b.typ === 'bild') {
            var alt = String(b.alt || '').trim();
            if (!b.dekorativ && !alt) melde('alt-fehlt', 'muss', s, i, 'Ein Bild hat keinen Alternativtext.', 'Beschreibe in ein bis zwei Sätzen, was das Bild zeigt. Ist es nur Schmuck, markiere es als dekorativ.', b, AKTION_ALT(b));
            else if (!b.dekorativ && alt) {
              var warum = null;
              if (BILD_ENDUNG.test(alt)) warum = 'Der Alternativtext «' + alt + '» ist ein Dateiname.';
              else if (ALT_ANFANG.test(alt)) warum = 'Der Alternativtext beginnt mit «' + alt.split(/\s+/).slice(0, 2).join(' ') + '».';
              else if (alt.length > MAX_ALT) warum = 'Der Alternativtext ist mit ' + alt.length + ' Zeichen sehr lang.';
              if (warum) melde('alt-verdaechtig', 'sollte', s, i, warum, alt.length > MAX_ALT && !BILD_ENDUNG.test(alt) && !ALT_ANFANG.test(alt) ? 'Fasse dich kürzer: Was zeigt das Bild, in ein bis zwei Sätzen? Längere Erklärungen gehören in den Text daneben.' : 'Schreibe, was auf dem Bild zu sehen ist, ohne «Bild von» davor und ohne Dateinamen.', b, AKTION_ALT(b));
            }
          } else if (b.typ === 'feld') {
            if (!String(b.beschriftung || '').trim()) melde('feld-ohne-beschriftung', 'muss', s, i, 'Ein Ausfüllfeld hat keine Beschriftung.', 'Schreibe auf, was in das Feld gehört. Vorleseprogramme können das Feld sonst nicht benennen.', b);
          } else if (istTabelle(b)) {
            var zeilen = (b.zeilen || []).filter(function (z) { return Array.isArray(z); });
            var alleLeer = zeilen.every(function (z) { return z.every(function (c) { return !textVon(zelleHtml(c)); }); });
            if (!zeilen.length || alleLeer) melde('tabelle-leer', 'sollte', s, i, 'Eine Tabelle ist leer.', 'Fülle die Tabelle oder lösche sie.', b);
            else {
              if (!(+b.kopfzeilen > 0) && zeilen.length > 1) melde('tabelle-ohne-kopf', 'sollte', s, i, 'Eine Tabelle hat keine Kopfzeile.', 'Mache die erste Zeile zur Kopfzeile. Dann erfahren Lesende, was jede Spalte bedeutet.', b);
              var verb = zeilen.some(function (z) { return z.some(function (c) { return c && !c.weg && (+c.cs > 1 || +c.rs > 1); }); });
              if (verb) melde('tabelle-verbunden', 'sollte', s, i, 'Eine Tabelle hat verbundene Zellen.', 'Verbundene Zellen sind mit Vorleseprogramm schwer zu verstehen. Trenne sie, wenn es geht.', b);
            }
          }

          if (istAbsatz(b)) {
            /* BUG-13 (A1b): Werte der Vorlage mit Basis aufgelöst (abgeleitete Vorlagen erben Grösse und Farbe), Farbe aus Rolle oder Ton ('@akzent', '~ton') */
            var text = textVon(b.html), v = werteVon(b.vorlage), vFarbe = v ? farbeVon(v.farbe) : null;
            /* Regel 3: Überschriften */
            var eb = ebeneVon(doc, b);
            if (eb > 0) {
              hatUeberschrift = true; if (aufz) aufz.hat = true;
              if (!text) { if (r.rolle !== 'titel') melde('ueberschrift-leer', 'muss', s, i, 'Eine Überschrift ist leer.', 'Schreibe einen Text hinein oder wähle die Formatvorlage «Standard».', b); }
              else {
                if (letzteEbene > 0 && eb > letzteEbene + 1) melde('ueberschrift-sprung', 'sollte', s, i, 'Die Überschrift «' + text.slice(0, 50) + '» springt von Ebene ' + letzteEbene + ' auf Ebene ' + eb + '.', 'Nimm Ebene ' + (letzteEbene + 1) + ' oder füge dazwischen eine Überschrift ein. Sonst findet man sich mit der Gliederung nicht zurecht.', b);
                letzteEbene = eb;
              }
            }
            if (text && v) {
              /* Regel 8: Schrift zu klein */
              var min = pres ? 18 : 9;
              if (+v.groesse < min && !schriftGemeldet[b.vorlage]) {
                merkeSchrift(b.vorlage);
                melde('schrift-klein', 'sollte', s, i, 'Die Formatvorlage «' + v.name + '» hat nur ' + v.groesse + ' pt.', (pres ? 'Auf Folien sollte Text mindestens 18 pt haben' : 'Im Dokument sollte Text mindestens 9 pt haben') + ', damit man ihn gut liest.', b, AKTION_VORL, b.vorlage);
              }
              /* Regel 7: Kontrast der Textfarbe */
              var k1 = 'v-' + b.vorlage;
              var kr = B.kontrast(vFarbe, '#FFFFFF'), grenze = gross(v) ? 3 : 4.5;
              if (kr != null && kr < grenze && !kontrastGemeldet[k1]) {
                merkeKontrast(k1);
                melde('kontrast-text', 'muss', s, i, 'Die Textfarbe der Formatvorlage «' + v.name + '» hat auf Weiss nur den Kontrast ' + zahl(kr) + ':1 (nötig: ' + (grenze === 3 ? '3' : '4.5') + ':1).', 'Wähle eine dunklere Textfarbe für diese Formatvorlage.', b, AKTION_VORL, b.vorlage);
              }
              /* Farbe einzelner Textstellen */
              var re = /data-tf="(#?[0-9a-fA-F]{3,6})"/g, m;
              while ((m = re.exec(String(b.html || '')))) {
                var farbe = m[1].charAt(0) === '#' ? m[1] : '#' + m[1], k2 = 'tf-' + farbe.toLowerCase() + '-' + (gross(v) ? 'g' : 'k');
                var kr2 = B.kontrast(farbe, '#FFFFFF');
                if (kr2 != null && kr2 < grenze && !kontrastGemeldet[k2]) {
                  merkeKontrast(k2);
                  melde('kontrast-text', 'muss', s, i, 'Eine Textstelle in der Farbe ' + farbe.toUpperCase() + ' hat auf Weiss nur den Kontrast ' + zahl(kr2) + ':1 (nötig: ' + (grenze === 3 ? '3' : '4.5') + ':1).', 'Wähle für diese Textstelle eine dunklere Farbe.', b, null, k2);
                }
              }
              /* Textmarker */
              var rm = /<mark\b[^>]*data-farbe="([a-z]+)"/gi, mm;
              while ((mm = rm.exec(String(b.html || '')))) {
                var mf = MARKER[mm[1].toLowerCase()]; if (!mf) continue;
                var k3 = 'm-' + b.vorlage + '-' + mm[1].toLowerCase();
                var kr3 = B.kontrast(vFarbe, mf);
                if (kr3 != null && kr3 < grenze && !kontrastGemeldet[k3]) {
                  merkeKontrast(k3);
                  melde('kontrast-marker', 'sollte', s, i, 'Die Textfarbe der Formatvorlage «' + v.name + '» hat auf dem Textmarker «' + (MARKER_NAME[mm[1].toLowerCase()] || mm[1]) + '» nur den Kontrast ' + zahl(kr3) + ':1 (nötig: ' + (grenze === 3 ? '3' : '4.5') + ':1).', 'Nimm eine dunklere Textfarbe oder einen anderen Textmarker.', b, null, k3);
                }
              }
            }
          }
          /* Regel 6: Links (Absätze und Tabellenzellen) */
          htmlStuecke(b).forEach(function (h) {
            var rl = /<a\b[^>]*>([\s\S]*?)<\/a>/gi, ml;
            while ((ml = rl.exec(h))) {
              var lt = textVon(ml[1]);
              if (!lt) continue;
              if (LINK_LEER.indexOf(linkNorm(lt)) >= 0) melde('link-nichtssagend', 'sollte', s, i, 'Der Linktext «' + lt + '» sagt nicht, wohin der Link führt.', 'Schreibe als Linktext, was man dort findet, zum Beispiel «Merkblatt zum Brandschutz».', b, null, lt.toLowerCase().replace(/\W+/g, ''));
              else if (nackteAdresse(lt)) melde('link-adresse', 'sollte', s, i, 'Der Linktext ist eine nackte Adresse («' + lt.slice(0, 50) + '»).', 'Schreibe als Linktext, was man dort findet. Vorleseprogramme lesen Adressen Zeichen für Zeichen vor.', b, null, lt.toLowerCase().replace(/\W+/g, '').slice(0, 30));
            }
          });
        });
        leerLaufEnde();
      });
      if (aufz) { aufz.funde = f.slice(aufz.vonF); aufz.ebene = letzteEbene; zwNeu[s.id] = aufz; aufz = null; }
    });
    if (zw) zw.seiten = zwNeu;   // Seiten, die es nicht mehr gibt, fallen weg

    /* Regel 3: Dokument mit mehreren Seiten ganz ohne Überschrift */
    if (!pres && seiten.length > 1 && !hatUeberschrift) melde('ueberschrift-fehlt', 'sollte', null, -1, 'Das Dokument hat ' + seiten.length + ' Seiten, aber keine Überschrift.', 'Gliedere den Text mit Überschriften (Formatvorlage «Überschrift 1» und «Überschrift 2»). Damit können Lesende springen.');
    /* Regel 9 und 12: Dokumentebene */
    var dt = String(doc.titel == null ? '' : doc.titel).trim();
    if (!dt || /^ohne titel$/i.test(dt)) melde('dokumenttitel', 'muss', null, -1, dt ? 'Das Dokument heisst noch «Ohne Titel».' : 'Das Dokument hat keinen Titel.', 'Gib dem Dokument einen Titel. Er steht in den Dateien, die du speicherst, und Programme zeigen ihn an.');
    if (!doc.sprache) melde('sprache', 'sollte', null, -1, 'Die Sprache des Dokuments ist nicht angegeben.', 'Stelle die Sprache auf Deutsch (Schweiz). Vorleseprogramme wählen danach die Stimme.');
    return f;
  };

  /* ---------- Hinweisliste (laufend, gebremst) ---------- */
  var timer = null;
  var zwischen = { doc: null, seiten: {}, schmutz: {} };   // Ergebnis je Seite für die laufende Prüfung (siehe B.pruefe)
  function alsHinweise(liste) {
    return liste.map(function (x) {
      var h = { id: x.id, art: 'hinweis', text: x.text + ' ' + x.hilfe, seitenId: x.seitenId };
      if (x.blockId) h.blockId = x.blockId;
      if (x.aktion) h.aktion = x.aktion;
      return h;
    });
  }
  /* Alle Funde als Hinweise, auch der Titel: für die Export-Prüfung (17-panel.js, zeichneExportIn). */
  B.hinweise = function (doc) { return alsHinweise(B.pruefe(doc)); };
  function aktualisiere() {
    timer = null;
    var doc = LW.zustand.doc;
    if (!doc) { LW.hinweise.melde('barrierefrei', []); return; }
    var liste;
    /* B5: Der Titel gehört in die Export-Prüfung (B.hinweise), nicht in die laufende Liste: Ein neues leeres Dokument heisst noch «Ohne Titel», das ist keine Warnung wert. */
    try { liste = B.pruefe(doc, zwischen).filter(function (x) { return x.regel !== 'dokumenttitel'; }); zwischen.schmutz = {}; }
    catch (e) { console.error('LW Barrierefreiheit', e); zwischen.doc = null; zwischen.seiten = {}; return; }
    var alt = JSON.stringify(LW.hinweise.alle().filter(function (h) { return /^bf-/.test(h.id); }).map(function (h) { return h.id + h.text; }));
    var neu = JSON.stringify(alsHinweise(liste).map(function (h) { return h.id + h.text; }));
    if (alt !== neu) LW.hinweise.melde('barrierefrei', alsHinweise(liste));
  }
  function plane(ms) { clearTimeout(timer); timer = setTimeout(aktualisiere, ms); }
  /* Welche Seiten sind seit der letzten Prüfung geändert? Ohne Seiteninfo oder bei Änderung am Kopf (Vorlagen, Titel …): alle neu. */
  LW.an('doc-geaendert', function (d) {
    if (!d || d.kopf || !Array.isArray(d.seitenIds)) zwischen.seiten = {};
    else d.seitenIds.forEach(function (id) { zwischen.schmutz[id] = true; });
    plane(700);
  });
  LW.an('tippt', function () { plane(1200); });
  LW.an('doc-geladen', function () { zwischen.doc = null; zwischen.seiten = {}; zwischen.schmutz = {}; plane(150); });

  /* ---------- Dialog «Barrierefreiheit prüfen» ---------- */
  function wort(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function pruefDialog() {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (E.syncAusDom) E.syncAusDom();
    var doc = LW.zustand.doc, liste = B.pruefe(doc), dlg = null;
    var muss = liste.filter(function (x) { return x.art === 'muss'; }), sollte = liste.filter(function (x) { return x.art === 'sollte'; });
    var zusammen = liste.length ? wort(muss.length, 'Stelle', 'Stellen') + ' zu beheben, ' + sollte.length + ' anzusehen' : 'Keine Fundstellen bei den geprüften Regeln';
    function zeile(x) {
      var knoepfe = [el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--ghost', text: 'Zeigen', on: { click: function () {
        dlg.schliessen();
        if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
        E.zeige(x.seitenId, x.blockId);
      } } })];
      if (x.aktion) knoepfe.push(el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--ghost', text: x.aktion.text, data: { aktion: x.aktion.befehl }, on: { click: function () {
        dlg.schliessen();
        if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
        LW.fuehreAus(x.aktion.befehl, x.aktion.arg);
      } } }));
      return el('li', { class: 'lw-bf-fund lw-hinweis lw-hinweis--hinweis', data: { regel: x.regel, seite: x.seitenId, block: x.blockId || '' } }, [
        ui.sym('warnung'),
        el('span', { class: 'lw-hinweis-text' }, [el('span', { text: x.text }), el('span', { class: 'lw-bf-hilfe lw-text-leise', text: x.hilfe })]),
        el('span', { class: 'lw-bf-knoepfe' }, knoepfe)
      ]);
    }
    function gruppe(titel, l) {
      if (!l.length) return null;
      return el('section', { class: 'lw-bf-gruppe' }, [el('h3', { text: titel + ' (' + l.length + ')' }), el('ul', { class: 'lw-bf-liste' }, l.map(zeile))]);
    }
    var regeln = B.regeln(doc).map(function (r) {
      var n = liste.filter(function (x) { return r.keys.indexOf(x.regel) >= 0; }).length;
      return el('li', {}, [r.titel + ': ', el('b', { text: n ? wort(n, 'Fundstelle', 'Fundstellen') : 'in Ordnung' })]);
    });
    var inhalt = el('div', { class: 'lw-bf' }, [
      el('p', { class: 'lw-bf-summe', text: zusammen + '.' }),
      liste.length ? null : el('p', { class: 'lw-text-leise', text: 'Das heisst nur, dass die Regeln unten nichts gefunden haben. Was das Werkzeug nicht prüfen kann, steht weiter unten.' }),
      gruppe('Muss behoben werden', muss), gruppe('Solltest du ansehen', sollte),
      el('details', { class: 'lw-bf-regeln' }, [el('summary', { text: 'Das wurde geprüft (' + regeln.length + ' Regeln)' }), el('ul', {}, regeln)]),
      el('section', { class: 'lw-bf-nicht' }, [el('h3', { text: 'Das prüft das Werkzeug nicht' }), el('ul', {}, NICHT_GEPRUEFT.map(function (t) { return el('li', { text: t }); }))])
    ]);
    dlg = ui.dialog({ titel: 'Barrierefreiheit prüfen', inhalt: inhalt, breite: 640, klasse: 'lw-bf-dialog',
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }

  /* ---------- Alternativtext ---------- */
  function findeBlock(doc, id) {
    var out = null;
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { blocksVon(r).forEach(function (b) { if (b.id === id) out = b; }); }); });
    return out;
  }
  function altDialog(blockId) {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (LW.zustand.modus !== 'bearbeiten') { ui.toast('Der Alternativtext lässt sich nur im Modus «Bearbeiten» ändern.', 'hinweis'); return false; }
    if (LW.zustand.doc.nurLesen) { ui.toast('Dieses Dokument ist nur zum Lesen offen.', 'hinweis'); return false; }
    if (E.syncAusDom) E.syncAusDom();
    blockId = typeof blockId === 'string' ? blockId : E.festGewaehlt();
    var b = blockId ? findeBlock(LW.zustand.doc, blockId) : null;
    if (!b || b.typ !== 'bild') { ui.toast('Wähle zuerst ein Bild: Klicke darauf.', 'hinweis'); return false; }
    var id = b.id;
    var vorschau = el('img', { class: 'lw-bf-vorschau', alt: '' });
    LW.medien.hole(b.medienId).then(function (m) { vorschau.src = m.dataUrl; }, function () { vorschau.replaceWith(el('p', { class: 'lw-text-leise', text: 'Das Bild fehlt in der Ablage.' })); });
    var feld = el('textarea', { class: 'lw-eingabe lw-bf-alt', id: 'lw-bf-alt', rows: 3, 'aria-describedby': 'lw-bf-alt-hilfe lw-bf-zaehler' });
    feld.value = b.alt || '';
    var zaehler = el('span', { class: 'lw-zaehlmarke', id: 'lw-bf-zaehler', 'aria-live': 'polite' });
    var warn = el('p', { class: 'lw-bf-lang lw-hinweis lw-hinweis--hinweis', hidden: true }, [ui.sym('warnung'), el('span', { class: 'lw-hinweis-text', text: 'Das ist lang. Fasse dich kürzer: Ein bis zwei Sätze genügen. Längeres gehört in den Text neben dem Bild.' })]);
    var deko = el('input', { type: 'checkbox', class: 'lw-schalter', id: 'lw-bf-deko' });
    deko.checked = !!b.dekorativ;
    function aktual() {
      var n = Array.from(feld.value).length;
      zaehler.textContent = n + (n === 1 ? ' Zeichen' : ' Zeichen');
      warn.hidden = !(n >= MAX_ALT) || deko.checked;
      feld.disabled = deko.checked;
    }
    feld.addEventListener('input', aktual); deko.addEventListener('change', aktual); aktual();
    var inhalt = el('div', { class: 'lw-bf-alt-dialog' }, [
      el('div', { class: 'lw-bf-vorschau-rahmen' }, [vorschau]),
      el('div', { class: 'lw-feld' }, [
        el('label', { for: 'lw-bf-alt', text: 'Alternativtext' }),
        el('p', { class: 'lw-text-leise', id: 'lw-bf-alt-hilfe', text: 'Was zeigt das Bild? Schreibe ein bis zwei Sätze, so wie du es jemandem am Telefon beschreiben würdest. Nicht «Bild von …» schreiben: Das Vorleseprogramm sagt schon «Bild».' }),
        feld, zaehler
      ]),
      warn,
      el('label', { class: 'lw-schalter-zeile' }, [deko, 'Dieses Bild ist nur Schmuck (dekorativ)']),
      el('p', { class: 'lw-text-leise', text: 'Schmuck ohne Inhalt wird vom Vorleseprogramm übersprungen.' })
    ]);
    var dlg = ui.dialog({ titel: 'Alternativtext', inhalt: inhalt, breite: 520, klasse: 'lw-bf-dialog', eingabe: true, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', id: 'speichern', aktion: function () {
        var text = feld.value.replace(/\s+/g, ' ').trim(), dek = deko.checked;
        var ok = LW.aendern('Alternativtext', function (d) {
          var z = findeBlock(d, id); if (!z) throw new Error('Das Bild gibt es nicht mehr.');
          z.alt = text; z.dekorativ = dek;
        });
        if (ok === false && LW.zustand.modus !== 'bearbeiten') return false;
        return true;
      } }
    ] });
    setTimeout(function () { if (!feld.disabled) feld.focus(); }, 30);
    return dlg;
  }

  LW.befehl('bild.alt', { titel: 'Alternativtext für das Bild', ausfuehren: function (arg) { return altDialog(arg); } });
  LW.befehl('barrierefrei.pruefen', { titel: 'Barrierefreiheit prüfen', ausfuehren: function () { return pruefDialog(); } });

  LW.an('block-doppelklick', function (d) { if (d && d.typ === 'bild' && LW.zustand.modus === 'bearbeiten') LW.fuehreAus('bild.alt', d.blockId); });
  E.kontext(function () {
    var id = E.festGewaehlt();
    if (!id || LW.zustand.modus !== 'bearbeiten') return [];
    var b = findeBlock(LW.zustand.doc, id);
    if (!b || b.typ !== 'bild') return [];
    return [{ text: 'Alternativtext …', aktion: function () { LW.fuehreAus('bild.alt', id); } }];
  });
  LW.funktionEcht('W35', 'barrierefrei.pruefen');
})();

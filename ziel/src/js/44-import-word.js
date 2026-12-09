/* == 44-import-word.js: W36 Word-Datei (.docx) als neues Dokument übernehmen. Bibliothek: mammoth (Text, Tabellen, Bilder), JSZip (Prüfung der Datei). == */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;
  var W = LW.wordImport = {};
  var MAX_BYTES = 40 * 1024 * 1024;
  var MAX_ENTPACKT = 600 * 1024 * 1024;   // Schutz vor ZIP-Bomben
  var SATZ_B = 165;                       // Satzspiegelbreite A4 (210 - 25 - 20) in mm
  var BILD_H_MAX = 240;                   // höchstens so hoch (mm), damit ein Bild auf eine Seite passt

  function fehler(text) { var e = new Error(text); e.klar = true; return e; }
  function istZahl(n) { return typeof n === 'number' && isFinite(n); }

  /* ---------- 1. Datei prüfen ---------- */
  function pruefeKopf(bytes) {
    if (!bytes || !bytes.length) throw fehler('Die Datei ist leer.');
    if (bytes.length > MAX_BYTES) throw fehler('Die Datei ist zu gross (über 40 MB).');
    if (bytes.length > 4 && bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0) {
      throw fehler('Das ist ein altes Word-Format (.doc) oder eine geschützte Datei. Öffne sie in Word und speichere sie als «Word-Dokument (.docx)». Dann wähle sie noch einmal.');
    }
    if (bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      throw fehler('Das ist eine PDF-Datei, keine Word-Datei. Gewählt werden kann nur eine .docx-Datei.');
    }
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4B) {
      throw fehler('Das ist keine Word-Datei (.docx). Möglicherweise wurde eine andere Datei umbenannt.');
    }
  }

  function textVonXml(xml) {
    var m = xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || [];
    return m.map(function (t) { return t.replace(/<[^>]*>/g, ''); }).join(' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }
  function zaehle(xml, re) { var m = xml.match(re); return m ? m.length : 0; }

  /* ---------- X-01c: Formatvorlagen, Umbruchregeln, Abschnitte und Textfelder aus der Datei lesen ----------
     W.alt = true: bisheriger Weg (keine Formatvorlagen, Seiten messen und verteilen). Sonst wird die Datei vor mammoth umgeschrieben:
     Jeder Absatz im Haupttext bekommt am Anfang einen unsichtbaren Marker (private Zeichen U+E000 … U+E001) mit Formatvorlage, direkten
     Umbruchregeln, Abschnittswechsel und Textfeld-Anker. mammoth nimmt Absatzstile über den Namen und würde Listen verlieren, darum geht es so. */
  W.alt = false;
  var MARK_AUF = '', MARK_ZU = '', MARK_RE = /[^]*/g;
  var NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  var NS_WPS = 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape';
  var NS_WPG = 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup';
  var NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  var NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  function xmlLesen(xml) { var d = new DOMParser().parseFromString(xml, 'application/xml'); return d && !d.getElementsByTagName('parsererror').length ? d : null; }
  function kinderVon(e, name) { var a = []; if (!e) return a; for (var k = e.firstElementChild; k; k = k.nextElementSibling) if (k.localName === name) a.push(k); return a; }
  function kind1(e, name) { return kinderVon(e, name)[0] || null; }
  function att(e, n) { if (!e) return null; var v = e.getAttribute('w:' + n); if (v === null) v = e.getAttributeNS(NS_W, n); return v; }
  function wv(e) { return att(e, 'val'); }
  function zahlAtt(e, n) { var v = att(e, n); v = v === null ? NaN : parseFloat(v); return isFinite(v) ? v : null; }
  function schalter(e) { if (!e) return null; var v = wv(e); return !(v === '0' || v === 'false' || v === 'off'); }   // null = nicht gesetzt
  function twipMm(t) { return Math.round(t / 56.693 * 10) / 10; }
  function istW(e, name) { return !!e && e.localName === name && e.namespaceURI === NS_W; }

  var TOOL_ABSATZ = { hinweis: 'hinweis', zitat: 'zitat', folientitel: 'folientitel', folientext: 'folientext' };
  var TOOL_ZEICHEN = { betont: 'z-betont', hervorgehoben: 'z-hervorgehoben' };
  var ZEICHEN_NIE = /^(default paragraph font|standardabsatz-schriftart|hyperlink|followedhyperlink|followed hyperlink|strong|emphasis|footnote reference|endnote reference|footnote characters|annotation reference|page number|line number|placeholder text|fussnotenzeichen|fußnotenzeichen)$/;
  /* Absatzstile, die mammoth oder der Import schon selbst deuten (Verzeichnis, Beschriftung, Listenebenen, Listenabsatz): kein eigener Stil */
  var ABSATZ_SONDER = /^((toc|verzeichnis|inhaltsverzeichnis) [1-9]|toc heading|tocheading|inhaltsverzeichnisüberschrift|caption|beschriftung|list paragraph|listenabsatz|(list bullet|list number|aufzählungszeichen|listennummer)( [2-5])?)$/;
  function slug(name) {
    var s = String(name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    return s || 's';
  }
  /* styles.xml: Absatz- und Zeichenstile mit den Werten, die das Werkzeug kennt (nur was der Stil selbst setzt, die Vererbung macht «basis») */
  function stileLesen(xml) {
    var res = { liste: [], nachId: {} }, dom = xml ? xmlLesen(xml) : null;
    if (!dom) return res;
    Array.prototype.forEach.call(dom.getElementsByTagNameNS(NS_W, 'style'), function (s) {
      var typ = att(s, 'type');
      if (typ !== 'paragraph' && typ !== 'character') return;
      var id = att(s, 'styleId');
      if (!id || res.nachId[id]) return;
      var d = att(s, 'default');
      var st = { idx: res.liste.length, id: id, name: wv(kind1(s, 'name')) || id, typ: typ, basedOn: wv(kind1(s, 'basedOn')), next: wv(kind1(s, 'next')),
        standard: d === '1' || d === 'true', p: {}, r: {}, ziel: null, eingebaut: false };
      var ppr = kind1(s, 'pPr'), rpr = kind1(s, 'rPr'), p = st.p, r = st.r;
      if (ppr) {
        p.kn = schalter(kind1(ppr, 'keepNext')); p.kl = schalter(kind1(ppr, 'keepLines')); p.pb = schalter(kind1(ppr, 'pageBreakBefore'));
        var ol = zahlAtt(kind1(ppr, 'outlineLvl'), 'val'); if (ol !== null && ol >= 0 && ol <= 2) p.ebene = ol + 1;
        var snp = kind1(ppr, 'numPr'); if (snp) st.num = { numId: wv(kind1(snp, 'numId')), ilvl: zahlAtt(kind1(snp, 'ilvl'), 'val') };   // M2-E: Liste über den Absatzstil
        var sp = kind1(ppr, 'spacing');
        if (sp) {
          var vb = zahlAtt(sp, 'before'), na = zahlAtt(sp, 'after'), li = zahlAtt(sp, 'line'), regel = att(sp, 'lineRule');
          if (vb !== null && vb >= 0) p.davor = Math.round(vb / 20 * 10) / 10;
          if (na !== null && na >= 0) p.danach = Math.round(na / 20 * 10) / 10;
          if (li !== null && li > 0 && (!regel || regel === 'auto')) p.zeilenhoehe = Math.round(li / 240 * 100) / 100;
        }
        var jc = wv(kind1(ppr, 'jc'));
        if (jc) { var aj = { left: 'links', start: 'links', center: 'mitte', right: 'rechts', end: 'rechts', both: 'block', distribute: 'block' }[jc]; if (aj) p.ausrichtung = aj; }
        var ind = kind1(ppr, 'ind');
        if (ind) {
          var il = zahlAtt(ind, 'left'); if (il === null) il = zahlAtt(ind, 'start');
          var ir = zahlAtt(ind, 'right'); if (ir === null) ir = zahlAtt(ind, 'end');
          var fl = zahlAtt(ind, 'firstLine'), ha = zahlAtt(ind, 'hanging');
          if (il !== null) p.einzugLinks = twipMm(il);
          if (ir !== null) p.einzugRechts = twipMm(ir);
          if (ha) p.einzugErste = -twipMm(ha); else if (fl) p.einzugErste = twipMm(fl);
        }
      }
      if (rpr) {
        var sz = zahlAtt(kind1(rpr, 'sz'), 'val'); if (sz !== null && sz >= 8 && sz <= 400) r.groesse = sz / 2;
        r.fett = schalter(kind1(rpr, 'b')); r.kursiv = schalter(kind1(rpr, 'i'));
        var fa = wv(kind1(rpr, 'color')); if (fa && /^[0-9a-fA-F]{6}$/.test(fa)) r.farbe = '#' + fa.toUpperCase();
      }
      res.liste.push(st); res.nachId[id] = st;
    });
    return res;
  }
  /* Zuordnung Word-Stil -> Vorlagen-Id des Werkzeugs (st.ziel). eingebaut = deutet mammoth oder der Import selbst (kein Marker nötig, keine neue Vorlage). */
  function stileZuordnen(res) {
    var belegt = {};
    Object.keys(LW.standardVorlagen ? LW.standardVorlagen() : {}).forEach(function (k) { belegt[k] = 1; });
    Object.keys(LW.EINGEBAUTE_ZEICHENVORLAGEN || {}).forEach(function (k) { belegt[k] = 1; });
    function frei(basis) { var id = basis, n = 1; while (belegt[id]) id = basis + '-' + (++n); belegt[id] = 1; return id; }
    res.liste.forEach(function (st) {
      var n = String(st.name).toLowerCase().replace(/\s+/g, ' ').trim(), m;
      if (st.typ === 'paragraph') {
        if (st.standard || n === 'normal' || n === 'standard') { st.ziel = 'standard'; st.eingebaut = true; }
        else if (n === 'title' || n === 'titel') { st.ziel = 'titel'; st.eingebaut = true; }
        else if ((m = /^(heading|überschrift|ueberschrift) ([1-6])$/.exec(n))) { st.ziel = 'u' + Math.min(3, +m[2]); st.eingebaut = true; }
        else if (ABSATZ_SONDER.test(n)) { st.ziel = 'standard'; st.eingebaut = true; }
        else if (TOOL_ABSATZ[n]) { st.ziel = TOOL_ABSATZ[n]; st.vorhanden = true; }
        else st.ziel = null;   // eigene Vorlage: Id unten
      } else {
        if (ZEICHEN_NIE.test(n)) st.ziel = null, st.eingebaut = true;
        else if (TOOL_ZEICHEN[n]) { st.ziel = TOOL_ZEICHEN[n]; st.vorhanden = true; }
        else st.ziel = null;
      }
    });
    res.liste.forEach(function (st) {
      if (st.ziel || st.eingebaut) return;
      st.ziel = frei((st.typ === 'character' ? 'z-' : '') + slug(st.name)); st.eigen = true;
    });
    return res;
  }
  /* Eine Vorlage aus den Werten eines Word-Stils (nur die gesetzten Felder) */
  function vorlageAusStil(st) {
    var v = { id: st.ziel, name: String(st.name).slice(0, 80), art: st.typ === 'character' ? 'zeichen' : 'absatz', fest: false };
    var p = st.p, r = st.r;
    ['groesse', 'fett', 'kursiv', 'farbe'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null) v[k] = r[k]; });
    if (v.art === 'absatz') ['davor', 'danach', 'zeilenhoehe', 'ausrichtung', 'einzugLinks', 'einzugRechts', 'einzugErste', 'ebene'].forEach(function (k) { if (p[k] !== undefined && p[k] !== null) v[k] = p[k]; });
    return v;
  }
  function umbruchAusStil(st) {
    var u = {};
    if (st.p.kn !== null && st.p.kn !== undefined) u.keepNext = st.p.kn;
    if (st.p.kl !== null && st.p.kl !== undefined) u.keepLines = st.p.kl;
    if (st.p.pb === true) u.seiteVorher = true;
    return Object.keys(u).length ? u : null;
  }
  /* Nur benutzte Stile plus ihre basedOn-Kette werden Vorlagen. Rückgabe: { absatz: [Namen], zeichen: [Namen] } der neu angelegten. */
  function vorlagenBauen(d, stile, benutztP, benutztZ) {
    var neu = { absatz: [], zeichen: [] }, fertig = {};
    function bau(st, tiefe) {
      if (!st || fertig[st.idx] || tiefe > 30) return;
      fertig[st.idx] = true;
      if (!st.eigen) return;
      var parent = st.basedOn ? stile.nachId[st.basedOn] : null;
      if (parent && parent.typ !== st.typ) parent = null;
      if (parent && parent.eigen) bau(parent, tiefe + 1);
      var v = vorlageAusStil(st), basis = parent && parent.ziel && d.vorlagen[parent.ziel] ? parent.ziel : (st.typ === 'paragraph' ? 'standard' : null);
      if (basis) v.basis = basis;
      if (st.typ === 'paragraph') {
        var ub = umbruchAusStil(st);
        if (ub) { var e = LW.vorlageWerte ? LW.vorlageWerte(d, basis) : null; v.umbruch = Object.assign({}, e && e.umbruch || {}, ub); }
      }
      d.vorlagen[v.id] = v;
      (st.typ === 'paragraph' ? neu.absatz : neu.zeichen).push(v.name);
    }
    stile.liste.forEach(function (st) { if (st.eigen && (st.typ === 'paragraph' ? benutztP : benutztZ)[st.ziel]) bau(st, 0); });
    // Folgevorlage («next»): nur wenn es sie im Dokument gibt und sie nicht die Vorlage selbst ist
    stile.liste.forEach(function (st) {
      if (!fertig[st.idx] || !st.eigen || st.typ !== 'paragraph' || !st.next || st.next === st.id) return;
      var nx = stile.nachId[st.next];
      if (nx && nx.typ === 'paragraph' && nx.ziel && nx.ziel !== st.ziel && d.vorlagen[nx.ziel]) d.vorlagen[st.ziel].folge = nx.ziel;
    });
    return neu;
  }

  /* ---------- Teil 2 (Runde 7, M2-E, EX-NF01): Nummerierungen aus numbering.xml ----------
     abstractNum -> Definition in doc.nummerierungen (Format, Anfangszahl, Einzüge je Ebene), num/numId -> Instanz (neue numId = «Neu beginnen»).
     Aufzählungen, die wie Words Standardliste aussehen (nur Punkte, übliche Zeichen, übliche Einzüge), bekommen KEINE Definition: Sie bleiben, was sie heute sind. */
  var FORMAT_REIHE = ['1.', 'a)', 'i.', '1)'];
  var PUNKT_UMSETZ = { '': '•', '': '▪', '': '➢', '': '✓', '': '❖', '': '◦', 'o': '◦' };
  var PUNKT_STANDARD = /^[•●○■□▪◦o]$/;
  /* Liste eines Absatzes: numPr am Absatz, sonst über den Absatzstil (und dessen «basiert auf»). null = keine Liste. */
  function numRefVon(ppr, stile) {
    var np = ppr ? kind1(ppr, 'numPr') : null, numId = null, ilvl = null, sid = ppr ? wv(kind1(ppr, 'pStyle')) : null, kette = [], tiefe = 0;
    if (np) { numId = wv(kind1(np, 'numId')); ilvl = zahlAtt(kind1(np, 'ilvl'), 'val'); }
    while (sid && tiefe++ < 30) {
      var st = stile.nachId[sid];
      if (!st) break;
      kette.push(sid);
      if (st.num) { if (numId === null && st.num.numId !== null) numId = st.num.numId; if (ilvl === null && st.num.ilvl !== null && st.num.numId !== null) ilvl = st.num.ilvl; }
      sid = st.basedOn;
    }
    if (numId === null || numId === '0' || numId === '') return null;
    return { numId: numId, ilvl: ilvl, kette: kette };
  }
  /* Ein Word-Zahlenformat (numFmt + lvlText) -> Format des Werkzeugs. Rückgabe { format, genau, wort } (wort = was in Word steht, für den Bericht) */
  function formatAus(fmt, text) {
    var t = String(text || ''), m = /^([^%]*)%(\d)([^%]*)$/.exec(t), nur = !!m, vor = m ? m[1] : '', schluss = m ? m[3] : '', k;
    var art = { decimal: '1', lowerLetter: 'a', upperLetter: 'A', lowerRoman: 'i', upperRoman: 'I' }[fmt], genau = true;
    if (!art) { art = '1'; genau = false; }
    if (!nur || vor) genau = false;
    var s = schluss === ')' ? ')' : '.';
    if (schluss !== '.' && schluss !== ')') genau = false;
    if (art === '1') k = '1' + s;
    else if (art === 'a') k = 'a' + s;
    else if (art === 'A') { k = 'A.'; if (s !== '.') genau = false; }
    else { k = art + '.'; if (s !== '.') genau = false; }
    return { format: k, genau: genau, wort: (fmt || '?') + ' «' + t + '»' };
  }
  function punktAus(text) {
    var t = String(text || '').replace(/\s+/g, '');
    if (!t) return '•';
    var c = t.charAt(0);
    if (PUNKT_UMSETZ[c]) return PUNKT_UMSETZ[c];
    if (c.charCodeAt(0) >= 0xE000 && c.charCodeAt(0) <= 0xF8FF) return '•';
    return c;
  }
  function mmClamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  /* numbering.xml: { abs: { id: { id, name, lvl: { i: {fmt, text, start, left, hanging, firstLine, pStyle} } } }, nums: { numId: { abs, ueber: { ilvl: Anfangszahl } } }, link: { absId: { stilId: ilvl } } } */
  function nummerierungLesen(xml) {
    var dom = xml ? xmlLesen(xml) : null;
    if (!dom || !dom.documentElement) return null;
    var res = { abs: {}, nums: {}, link: {} };
    Array.prototype.forEach.call(dom.documentElement.children, function (k) {
      if (istW(k, 'abstractNum')) {
        var id = att(k, 'abstractNumId');
        if (id === null) return;
        var a = res.abs[id] = { id: id, name: wv(kind1(k, 'name')) || null, lvl: {} };
        kinderVon(k, 'lvl').forEach(function (l) {
          var i = zahlAtt(l, 'ilvl');
          if (i === null || i < 0 || i > 8) return;
          var ppr = kind1(l, 'pPr'), ind = ppr ? kind1(ppr, 'ind') : null, il = ind ? zahlAtt(ind, 'left') : null;
          if (ind && il === null) il = zahlAtt(ind, 'start');
          var st = zahlAtt(kind1(l, 'start'), 'val'), ps = wv(kind1(l, 'pStyle'));
          a.lvl[i] = { fmt: wv(kind1(l, 'numFmt')), text: wv(kind1(l, 'lvlText')), start: st, left: il, hanging: ind ? zahlAtt(ind, 'hanging') : null, firstLine: ind ? zahlAtt(ind, 'firstLine') : null, pStyle: ps || null };
          if (ps) (res.link[id] = res.link[id] || {})[ps] = i;
        });
      } else if (istW(k, 'num')) {
        var nid = att(k, 'numId'), ab = wv(kind1(k, 'abstractNumId'));
        if (nid === null || ab === null) return;
        var n = res.nums[nid] = { abs: ab, ueber: {} };
        kinderVon(k, 'lvlOverride').forEach(function (o) {
          var i = zahlAtt(o, 'ilvl'), so = zahlAtt(kind1(o, 'startOverride'), 'val');
          if (i !== null && so !== null) n.ueber[i] = so;
        });
      }
    });
    return res;
  }
  /* Eine Ebene aus Word -> Ebene der Definition. e = Nummer der Ebene; aenderung() meldet ein ungefähres Format. */
  function ebeneAus(lv, e, meldung) {
    var o;
    if (!lv) return { art: 'nummer', format: FORMAT_REIHE[e % 4], start: 1, einzug: mmClamp(6 * e, 0, 100), haengend: 6 };
    if (lv.fmt === 'bullet') o = { art: 'punkt', zeichen: punktAus(lv.text) };
    else {
      var f = formatAus(lv.fmt, lv.text);
      if (!f.genau && meldung) meldung(f.wort, f.format);
      o = { art: 'nummer', format: f.format };
    }
    o.start = Math.round(mmClamp(lv.start === null || lv.start === undefined ? 1 : lv.start, 0, 9999));
    if (lv.hanging) { o.haengend = mmClamp(twipMm(lv.hanging), 0, 50); o.einzug = mmClamp(twipMm((lv.left || 0) - lv.hanging), 0, 100); }
    else if (lv.left !== null && lv.left !== undefined) { o.haengend = 6; o.einzug = mmClamp(twipMm(lv.left), 0, 100); }
    else { o.einzug = mmClamp(6 * e, 0, 100); o.haengend = 6; }
    return o;
  }
  /* Ist es die gewöhnliche Liste, die das Werkzeug ohnehin kennt? Dann bekommt sie keine Definition und bleibt, was sie heute ist (Ausnahme: sie ist durchgehend eine
     «normale» Liste). Gewöhnlich sind: (1) Words Standardaufzählung (nur Punkte mit üblichen Zeichen, Einzug ein Vielfaches von 0,25 Zoll, hängend 0,25 Zoll) und
     (2) die Listen, die das Werkzeug selbst ohne Definition exportiert (Einzug 567 × (Ebene + 1), hängend 360; Punkte • – ◦ ▪; Zahlen 1. / a) / 1. / 1.). */
  var PUNKT_WERKZEUG = ['\u2022', '\u2013', '\u25E6', '\u25AA'];
  function istStandardListe(a, benutzt) {
    return Object.keys(benutzt).every(function (k) {
      var lv = a.lvl[k], e = +k, ch, hang, links;
      if (!lv) return false;
      hang = lv.hanging; links = lv.left;
      var keinEinzug = (hang === null || hang === undefined) && (links === null || links === undefined);
      var wordRaster = (hang === null || hang === undefined || hang === 360) && (links === null || links === undefined || links % 360 === 0);
      var werkRaster = hang === 360 && links === 567 * (e + 1);
      if (lv.fmt === 'bullet') {
        ch = String(lv.text || '').replace(/\s+/g, '').charAt(0);
        if (ch && !PUNKT_STANDARD.test(ch) && PUNKT_WERKZEUG.indexOf(ch) < 0) return false;
        return keinEinzug || wordRaster || werkRaster;
      }
      if (!werkRaster) return false;
      return (e === 1 ? (lv.fmt === 'lowerLetter' && lv.text === '%2)') : (lv.fmt === 'decimal' && lv.text === '%' + (e + 1) + '.')) && (lv.start === null || lv.start === undefined || lv.start === 1);
    });
  }
  /* refs[i] = null | { numId, ilvl (oder null), kette: [Stil-Ids] } in Dokumentreihenfolge.
     Rückgabe { je: [null | { key, ebene, art, neu }], defs: { key: { name, ebenen } }, ... Zählungen für den Bericht } */
  function listenPlanen(nb, refs) {
    var aus = { je: [], defs: {}, defReihe: [], approx: {}, startAbw: 0, gekappt: 0, neuStellen: 0, standard: 0 };
    if (!nb) { refs.forEach(function () { aus.je.push(null); }); return aus; }
    var benutzt = {}, ok = [];
    refs.forEach(function (r, i) {
      var num = r && nb.nums[r.numId], a = num && nb.abs[num.abs], il = null;
      if (!a) { ok[i] = null; return; }
      if (r.ilvl !== null && r.ilvl !== undefined) il = r.ilvl;
      else (r.kette || []).some(function (sid) { var lk = nb.link[a.id]; if (lk && lk[sid] !== undefined) { il = lk[sid]; return true; } return false; });
      il = mmClamp(il === null ? 0 : Math.round(il), 0, 8);
      ok[i] = { numId: r.numId, num: num, abs: a, ilvl: il };
      (benutzt[a.id] = benutzt[a.id] || {})[il] = 1;
    });
    // je abstractNum: Standardaufzählung (keine Definition) oder Definition; gleiche Definitionen werden eine
    var keyVonAbs = {};
    Object.keys(benutzt).forEach(function (aid) {
      var a = nb.abs[aid], hoechste = Math.max.apply(null, Object.keys(benutzt[aid]).map(Number));
      if (istStandardListe(a, benutzt[aid])) { keyVonAbs[aid] = null; aus.standard++; return; }
      var n = mmClamp(Math.max(4, hoechste + 1), 1, 9), eb = [], hier = {};
      for (var e = 0; e < n; e++) eb.push(ebeneAus(a.lvl[e], e, function (w, f) { hier[w] = f; }));
      var key = JSON.stringify(eb);
      if (!aus.defs[key]) {
        aus.defs[key] = { name: (a.name || '').replace(/\s+/g, ' ').trim().slice(0, 80) || ('Liste ' + (aus.defReihe.length + 1)), ebenen: eb };
        aus.defReihe.push(key);
        Object.keys(hier).forEach(function (w) { aus.approx[w] = hier[w]; });
      }
      keyVonAbs[aid] = key;
    });
    /* «Neu beginnen» wie in Word: Eine num-Instanz mit startOverride für die Ebene beginnt diese Ebene beim ersten Gebrauch neu, aber nur dort, wo das Werkzeug
       sonst weiterzählen würde (Zählerstand z wie in 12c-nummerierung.js: eine höhere Ebene setzt die tieferen zurück). Eine neue numId ohne startOverride zählt in Word weiter. */
    var zaehler = {}, gesehen = {};
    ok.forEach(function (o, i) {
      if (!o || keyVonAbs[o.abs.id] === null || keyVonAbs[o.abs.id] === undefined) { aus.je.push(null); return; }
      var key = keyVonAbs[o.abs.id], d = aus.defs[key], z = zaehler[key] || (zaehler[key] = []), neu = false, k, gk = key + '|' + o.numId + '|' + o.ilvl;
      var e = Math.min(o.ilvl, d.ebenen.length - 1), eK = Math.min(e, 3);
      if (eK !== e) aus.gekappt++;
      if (!gesehen[gk]) {
        gesehen[gk] = true;
        var so = o.num.ueber[o.ilvl];
        if (so !== undefined) {
          if (d.ebenen[e].art === 'nummer' && so !== d.ebenen[e].start) aus.startAbw++;
          if (z[eK] !== undefined) neu = true;
        }
      }
      if (neu) { for (k = eK; k < 9; k++) z[k] = undefined; aus.neuStellen++; }
      z[eK] = 1;
      for (k = eK + 1; k < 9; k++) z[k] = undefined;
      aus.je.push({ key: key, ebene: eK, art: d.ebenen[eK].art, neu: neu });
    });
    return aus;
  }

  /* Text eines Absatzes im Textfeld als HTML (nur fett, kursiv, unterstrichen, durchgestrichen, hoch/tief, Zeichenvorlage); alles andere bleibt Text */
  function absatzHtml(p, stile, benutzt) {
    var out = '';
    (function geh(n) {
      Array.prototype.forEach.call(n.childNodes, function (k) {
        if (k.nodeType !== 1) return;
        var nm = k.localName;
        if (nm === 'pPr' || nm === 'del' || nm === 'moveFrom') return;
        if (nm === 'r') {
          var rpr = kind1(k, 'rPr'), auf = '', zu = '', rs = rpr ? stile.nachId[wv(kind1(rpr, 'rStyle'))] : null;
          if (rs && rs.ziel && rs.typ === 'character' && !rs.eingebaut) { auf += '<span data-zv="' + LW.esc(rs.ziel) + '">'; zu = '</span>' + zu; benutzt[rs.ziel] = 1; }
          if (rpr) {
            if (schalter(kind1(rpr, 'b')) === true) { auf += '<b>'; zu = '</b>' + zu; }
            if (schalter(kind1(rpr, 'i')) === true) { auf += '<i>'; zu = '</i>' + zu; }
            var u = wv(kind1(rpr, 'u')); if (u && u !== 'none') { auf += '<u>'; zu = '</u>' + zu; }
            if (schalter(kind1(rpr, 'strike')) === true) { auf += '<s>'; zu = '</s>' + zu; }
            var va = wv(kind1(rpr, 'vertAlign')); if (va === 'superscript' || va === 'subscript') { var tg = va === 'superscript' ? 'sup' : 'sub'; auf += '<' + tg + '>'; zu = '</' + tg + '>' + zu; }
          }
          var t = '';
          Array.prototype.forEach.call(k.childNodes, function (c) {
            if (c.nodeType !== 1) return;
            if (c.localName === 't') t += LW.esc(c.textContent || '');
            else if (c.localName === 'tab') t += ' ';
            else if (c.localName === 'br' && att(c, 'type') !== 'page') t += '<br>';
            else if (c.localName === 'noBreakHyphen') t += '-';
          });
          if (t) out += auf + t + zu;
          return;
        }
        geh(k);   // hyperlink, ins, smartTag, sdt …
      });
    })(p);
    return LW.saeubern(out);
  }

  /* Absatz ohne Inhalt: kein Text (ausser Leerraum), kein Bild, Umbruch, Tabstopp, Feld, Fussnotenverweis usw. */
  var NICHT_LEER = { drawing: 1, pict: 1, object: 1, br: 1, cr: 1, tab: 1, fldChar: 1, fldSimple: 1, instrText: 1, footnoteReference: 1, endnoteReference: 1, sym: 1, ptab: 1,
    commentReference: 1, AlternateContent: 1, txbxContent: 1, delText: 1, noBreakHyphen: 1, softHyphen: 1, math: 1, oMath: 1 };
  function absatzLeer(p) {
    var ppr = kind1(p, 'pPr'), leer = true;
    (function geh(n) {
      Array.prototype.forEach.call(n.children, function (k) {
        if (!leer || k === ppr) return;
        if (k.localName === 't') { if (/\S/.test(k.textContent || '')) leer = false; return; }
        if (NICHT_LEER[k.localName]) { leer = false; return; }
        geh(k);
      });
    })(p);
    return leer;
  }
  /* document.xml: Absatzmarker, Abschnitte, Textfelder. Gibt { xml, abschnitte, rahmen } oder null (nichts zu markieren). */
  function dokumentPlan(xml, stile, info) {
    var dom = xmlLesen(xml);
    if (!dom) return null;
    var body = null;
    Array.prototype.forEach.call(dom.documentElement.children, function (k) { if (istW(k, 'body')) body = k; });
    if (!body) return null;
    var absaetze = [], sects = [];
    (function sammle(n) {
      Array.prototype.forEach.call(n.children, function (k) {
        if (istW(k, 'p')) { k._top = true; k._lwi = absaetze.length; absaetze.push(k); }
        else if (k.localName === 'sdt' || k.localName === 'sdtContent' || k.localName === 'customXml') sammle(k);
      });
    })(body);
    function sectLesen(sp) {
      var sz = kind1(sp, 'pgSz'), mar = kind1(sp, 'pgMar'), ty = kind1(sp, 'type'), nr = kind1(sp, 'pgNumType');
      var b = zahlAtt(sz, 'w'), h = zahlAtt(sz, 'h'), o = { raender: null, quer: false, typ: ty ? wv(ty) : 'nextPage', start: nr && att(nr, 'start') !== null ? zahlAtt(nr, 'start') : null, b: b ? twipMm(b) : null, h: h ? twipMm(h) : null };
      if (mar) {
        var r = { o: zahlAtt(mar, 'top'), r: zahlAtt(mar, 'right'), u: zahlAtt(mar, 'bottom'), l: zahlAtt(mar, 'left') };
        if (['o', 'r', 'u', 'l'].every(function (k) { return r[k] !== null && r[k] >= 0 && r[k] / 56.693 <= 100; })) o.raender = { o: twipMm(r.o), r: twipMm(r.r), u: twipMm(r.u), l: twipMm(r.l) };
      }
      if (b && h) o.quer = b > h; else if (sz && att(sz, 'orient') === 'landscape') o.quer = true;
      return o;
    }
    var jeAbsatz = [];
    absaetze.forEach(function (p, i) {
      var ppr = kind1(p, 'pPr'), sp = ppr ? kind1(ppr, 'sectPr') : null;
      jeAbsatz[i] = { p: p, ppr: ppr, sekt: sp ? sects.length : -1 };
      if (sp) sects.push(sectLesen(sp));
    });
    var lastSp = kind1(body, 'sectPr');
    sects.push(lastSp ? sectLesen(lastSp) : { raender: null, quer: false, typ: 'nextPage', start: null });
    // Plan je Abschnitt ab dem zweiten: 'abschnitt' (Marke mit Angaben), 'umbruch' (nur Seitenumbruch), 'fort' (fortlaufend, nichts)
    var plan = sects.map(function (s, j) {
      if (!j) return null;
      var v = sects[j - 1];
      if (s.typ === 'continuous') return { art: 'fort' };
      var a = {}, hat = false;
      if (s.raender && v.raender && JSON.stringify(s.raender) !== JSON.stringify(v.raender)) { a.raender = s.raender; hat = true; }
      else if (s.raender && !v.raender) { a.raender = s.raender; hat = true; }
      if (s.quer !== v.quer) { a.ausrichtung = s.quer ? 'quer' : 'hoch'; hat = true; }
      if (s.start !== null && s.start !== undefined) hat = true;
      return hat ? { art: 'abschnitt', angaben: a } : { art: 'umbruch' };
    });
    // Textfelder (wp:anchor mit wps:txbx oder wps:linkedTxbx), nicht in mc:Fallback
    var rahmen = [];
    function imFallback(e) { for (var n = e.parentNode; n && n.nodeType === 1; n = n.parentNode) if (n.localName === 'Fallback') return true; return false; }
    function naechsterAbsatz(e) { for (var n = e.parentNode; n && n.nodeType === 1; n = n.parentNode) if (istW(n, 'p')) return n; return null; }
    /* Lage eines Textfelds (wps:wsp) in einer Gruppe: in den Koordinaten der Gruppe (chOff/chExt) nach oben umrechnen, bis zum Anker (Ergebnis in EMU relativ zum Anker) */
    function xfrmVon(e, spName) {
      var sp = kind1(e, spName), xf = sp ? kind1(sp, 'xfrm') : null, off = xf ? kind1(xf, 'off') : null, ext = xf ? kind1(xf, 'ext') : null, co = xf ? kind1(xf, 'chOff') : null, ce = xf ? kind1(xf, 'chExt') : null;
      function z(el, a) { var v = el ? parseFloat(el.getAttribute(a)) : NaN; return isFinite(v) ? v : null; }
      return xf && off && ext ? { x: z(off, 'x'), y: z(off, 'y'), b: z(ext, 'cx'), h: z(ext, 'cy'), cx: z(co, 'x'), cy: z(co, 'y'), cb: z(ce, 'cx'), ch: z(ce, 'cy') } : null;
    }
    function lageInGruppe(wsp) {
      var g = xfrmVon(wsp, 'spPr'); if (!g || g.x === null || g.y === null || !(g.b > 0) || !(g.h > 0)) return null;
      var x = g.x, y = g.y, b = g.b, h = g.h;
      for (var n = wsp.parentNode; n && n.nodeType === 1; n = n.parentNode) {
        if (n.localName !== 'grpSp' && n.localName !== 'wgp') continue;
        var q = xfrmVon(n, 'grpSpPr'); if (!q || q.x === null || q.y === null || !(q.b > 0) || !(q.h > 0)) return null;
        var sx = q.cb > 0 ? q.b / q.cb : 1, sy = q.ch > 0 ? q.h / q.ch : 1, ox = q.cx || 0, oy = q.cy || 0;
        x = q.x + (x - ox) * sx; y = q.y + (y - oy) * sy; b *= sx; h *= sy;
      }
      return { x: x, y: y, b: b, h: h };
    }
    /* Füllung (a:solidFill mit a:srgbClr) und Kontur (a:ln mit Breite in EMU und a:srgbClr) eines Textfelds -> rahmen.stil { fuellung, kontur } oder null (Farben aus dem Design, Verläufe, keine Füllung: nichts) */
    function farbeAus(fl) { var c = fl ? kind1(fl, 'srgbClr') : null, v = c ? c.getAttribute('val') : null; return v && /^[0-9a-fA-F]{6}$/.test(v) ? '#' + v.toUpperCase() : null; }
    function stilAusSpPr(wsp) {
      var sp = kind1(wsp, 'spPr'), st = {}, ln = sp ? kind1(sp, 'ln') : null, f = sp ? farbeAus(kind1(sp, 'solidFill')) : null, kf = ln ? farbeAus(kind1(ln, 'solidFill')) : null, w = ln ? parseFloat(ln.getAttribute('w')) : NaN;
      if (f) st.fuellung = f;
      if (kf && isFinite(w) && w > 0) {
        st.kontur = { breite: Math.round(w / 12700 * 100) / 100, farbe: kf };
        var da = kind1(ln, 'prstDash'), dv = da ? da.getAttribute('val') : '';
        if (/^(dash|sysDash|lgDash|dashDot|lgDashDot|sysDashDot)$/.test(dv)) st.kontur.art = 'gestrichelt'; else if (/^(sysDot|dot)$/.test(dv)) st.kontur.art = 'gepunktet';
      }
      return st.fuellung || st.kontur ? st : null;
    }
    function rahmenEintrag(an, tx, lk, lage, wsp) {
      var p = naechsterAbsatz(an), ph = kind1(an, 'positionH'), pv = kind1(an, 'positionV'), ex = kind1(an, 'extent');
      function emu(pos) { var o = pos ? kind1(pos, 'posOffset') : null, v = o ? parseFloat(o.textContent) : NaN; return pos && pos.getAttribute('relativeFrom') === 'page' && isFinite(v) ? v / 36000 : null; }
      var x = emu(ph), y = emu(pv), b = ex ? parseFloat(ex.getAttribute('cx')) / 36000 : NaN, h = ex ? parseFloat(ex.getAttribute('cy')) / 36000 : NaN;
      if (lage) { x = x === null ? null : x + lage.x / 36000; y = y === null ? null : y + lage.y / 36000; b = lage.b / 36000; h = lage.h / 36000; }   // Textfeld in einer Gruppe: eigene Lage und Grösse
      var r = { k: rahmen.length, absatz: p && p._top ? p : null, x: x, y: y, b: b, h: h, absaetze: [], kette: null, inhalt: !!tx && !!tx.getElementsByTagNameNS(NS_W, 'txbxContent')[0] };
      r.ok = r.absatz && x !== null && y !== null && isFinite(b) && isFinite(h) && b > 0 && h > 0;
      if (lk) r.kette = { n: lk.getAttribute('id'), seq: parseInt(lk.getAttribute('seq'), 10) || 0 };
      else if (tx && tx.getAttribute('id') !== null) r.kette = { n: tx.getAttribute('id'), seq: 0 };
      if (r.ok && tx) {
        var inh = tx.getElementsByTagNameNS(NS_W, 'txbxContent')[0];
        if (inh) {
          r.tabellen = inh.getElementsByTagNameNS(NS_W, 'tbl').length;
          Array.prototype.forEach.call(inh.getElementsByTagNameNS(NS_W, 'p'), function (q) {
            var ppr = kind1(q, 'pPr'), sid = ppr ? wv(kind1(ppr, 'pStyle')) : null, st = sid ? stile.nachId[sid] : null;
            r.absaetze.push({ ziel: st && st.ziel ? st.ziel : 'standard', html: absatzHtml(q, stile, info.rahmenZeichen) });
          });
        }
      }
      var gest = wsp ? stilAusSpPr(wsp) : null; if (gest) r.stil = gest;
      rahmen.push(r);
    }
    /* Frei platzierte Bilder (wp:anchor mit pic:pic, Lage relativ zur Seite = Stufe 1): ein Bildrahmen mit Lage und Grösse; das w:drawing wird aus dem Absatz genommen,
       damit mammoth daraus kein Bild im Fliesstext macht. Andere Bezüge (Spalte, Absatz, Rand) bleiben wie bisher ein Bild im Text. */
    var bilder = [], bildWeg = [];
    function bildEintrag(an) {
      var pic = an.getElementsByTagNameNS(NS_PIC, 'pic')[0];
      if (!pic || an.getElementsByTagNameNS(NS_WPG, 'wgp').length || an.getElementsByTagNameNS(NS_WPS, 'wsp').length) return;
      var blip = pic.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0] || null;
      var rid = blip ? (blip.getAttribute('r:embed') || blip.getAttributeNS(NS_R, 'embed')) : null;
      var p = naechsterAbsatz(an), ph = kind1(an, 'positionH'), pv = kind1(an, 'positionV'), ex = kind1(an, 'extent'), dp = kind1(an, 'docPr');
      function emu(pos) { var o = pos ? kind1(pos, 'posOffset') : null, v = o ? parseFloat(o.textContent) : NaN; return pos && pos.getAttribute('relativeFrom') === 'page' && isFinite(v) ? v / 36000 : null; }
      var x = emu(ph), y = emu(pv), b = ex ? parseFloat(ex.getAttribute('cx')) / 36000 : NaN, h = ex ? parseFloat(ex.getAttribute('cy')) / 36000 : NaN;
      var pfad = rid && info.rels ? info.rels[rid] : null;
      var r = { k: bilder.length, absatz: p && p._top ? p : null, x: x, y: y, b: b, h: h, rid: rid, pfad: pfad, alt: dp ? String(dp.getAttribute('descr') || dp.getAttribute('title') || '') : '', dekorativ: false };
      r.ok = !!(r.absatz && pfad && x !== null && y !== null && isFinite(b) && isFinite(h) && b > 0 && h > 0);
      if (!r.ok) return;
      bilder.push(r);
      for (var n = an.parentNode; n; n = n.parentNode) if (n.localName === 'drawing') { bildWeg.push(n); break; }
    }
    Array.prototype.forEach.call(dom.getElementsByTagNameNS(NS_WP, 'anchor'), function (an) {
      if (imFallback(an)) return;
      var tx = an.getElementsByTagNameNS(NS_WPS, 'txbx')[0] || null, lk = an.getElementsByTagNameNS(NS_WPS, 'linkedTxbx')[0] || null;
      if (!tx && !lk) { bildEintrag(an); return; }
      if (an.getElementsByTagNameNS(NS_WPG, 'wgp').length) {
        // Gruppe (wpg:wgp): jedes Textfeld darin wird ein eigener freier Rahmen (die Gruppe selbst gibt es beim Import nicht); vorher kam nur das erste zurück
        Array.prototype.forEach.call(an.getElementsByTagNameNS(NS_WPS, 'wsp'), function (w) {
          var t1 = kind1(w, 'txbx'), l1 = kind1(w, 'linkedTxbx');
          if (!t1 && !l1) return;
          rahmenEintrag(an, t1, l1, lageInGruppe(w) || { x: NaN, y: NaN, b: NaN, h: NaN }, w);
        });
        return;
      }
      rahmenEintrag(an, tx, lk, null, an.getElementsByTagNameNS(NS_WPS, 'wsp')[0] || null);
    });
    // Teil 2 (M2-E): Listen aus numbering.xml, in Dokumentreihenfolge
    var listen = null;
    if (info.numbering) {
      var refs = jeAbsatz.map(function (a) { return numRefVon(a.ppr, stile); });
      listen = listenPlanen(info.numbering, refs);
    }
    // Marker setzen
    var markiert = 0;
    var fehlt = {}, fehltB = {};
    rahmen.forEach(function (r) { if (r.ok) (fehlt[r.absatz._lwi] = fehlt[r.absatz._lwi] || []).push(r.k); });
    bilder.forEach(function (r) { (fehltB[r.absatz._lwi] = fehltB[r.absatz._lwi] || []).push(r.k); });
    bildWeg.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });   // erst nach dem Durchlauf (die Liste der Anker ist im Browser «live»)
    jeAbsatz.forEach(function (a, i) {
      var tok = [], sid = a.ppr ? wv(kind1(a.ppr, 'pStyle')) : null, st = sid ? stile.nachId[sid] : null;
      if (st && st.ziel && !st.eingebaut) tok.push('v' + st.idx);
      if (a.ppr) {
        if (schalter(kind1(a.ppr, 'pageBreakBefore')) === true) tok.push('pb');
        var kn = schalter(kind1(a.ppr, 'keepNext')), kl = schalter(kind1(a.ppr, 'keepLines'));
        if (kn !== null) tok.push(kn ? 'kn1' : 'kn0');
        if (kl !== null) tok.push(kl ? 'kl1' : 'kl0');
      }
      if (a.sekt >= 0 && a.sekt + 1 < sects.length && plan[a.sekt + 1].art !== 'fort') tok.push('sec' + (a.sekt + 1));
      (fehlt[i] || []).forEach(function (k) { tok.push('fr' + k); });
      (fehltB[i] || []).forEach(function (k) { tok.push('fb' + k); });
      if (listen && listen.je[i]) tok.push('nl' + i);
      if (!tok.length && a.sekt < 0 && absatzLeer(a.p)) tok.push('le');   // leerer Absatz: der Marker hält ihn für mammoth am Leben (es lässt leere Absätze sonst weg)
      if (!tok.length) return;
      var run = dom.createElementNS(NS_W, 'w:r'), t = dom.createElementNS(NS_W, 'w:t');
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      t.textContent = MARK_AUF + tok.join(';') + MARK_ZU;
      run.appendChild(t);
      a.p.insertBefore(run, a.ppr ? a.ppr.nextSibling : a.p.firstChild);
      markiert++;
    });
    return { xml: markiert ? new XMLSerializer().serializeToString(dom) : null, abschnitte: sects, plan: plan, rahmen: rahmen, bilder: bilder, listen: listen };
  }

  /* word/_rels/document.xml.rels -> { rId: Ziel } für Bilder (Type endet auf /image) */
  function relsLesen(xml) {
    var out = {}, re = /<Relationship\b[^>]*>/g, m;
    function a(t, n) { var q = new RegExp('\\b' + n + '\\s*=\\s*"([^"]*)"').exec(t); return q ? q[1] : null; }
    while ((m = re.exec(String(xml || '')))) {
      var id = a(m[0], 'Id'), ty = a(m[0], 'Type'), ziel = a(m[0], 'Target');
      if (id && ziel && ty && /\/image$/.test(ty) && a(m[0], 'TargetMode') !== 'External') out[id] = ziel;
    }
    return out;
  }
  function bildPfad(ziel) { return /^\//.test(ziel) ? ziel.slice(1) : 'word/' + ziel; }
  /* Öffnet das ZIP, prüft, dass es ein Word-Dokument ist, und liest, was mammoth nicht übernimmt. */
  function untersuche(bytes) {
    return LW.ladeSkript('lib/jszip.min.js').then(function () { return window.JSZip.loadAsync(bytes); }).then(function (zip) {
      var summe = 0;
      zip.forEach(function (pfad, f) { summe += (f._data && f._data.uncompressedSize) || 0; });
      if (summe > MAX_ENTPACKT) throw fehler('Die Datei ist entpackt viel zu gross und wird nicht gelesen.');
      var doku = zip.file('word/document.xml');
      if (!doku) throw fehler('Das ist ein ZIP-Archiv, aber kein Word-Dokument (es fehlt «word/document.xml»). Vielleicht wurde eine Excel- oder PowerPoint-Datei umbenannt.');
      var info = { kopf: [], fuss: [], kopfzeile: null, fusszeile: null, kfBild: {}, kfTabelle: {}, ersteEigene: {}, tocFeld: false, kommentare: 0, textfelder: 0, formfelder: 0, aenderungen: 0, spalten: 0, formeln: 0, diagramme: 0, formen: 0, bildGetrimmt: 0, stile: null, numbering: null, plan: null, neueBytes: null, rahmenZeichen: {} };
      var lesen = [doku.async('string').then(function (x) {
        x = x.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '');
        info.textfelder = zaehle(x, /<w:txbxContent[\s>]/g);
        info.formfelder = zaehle(x, /<w:ffData[\s>]/g) + zaehle(x, /<w:sdt[\s>]/g);
        info.aenderungen = zaehle(x, /<w:ins\s/g) + zaehle(x, /<w:del\s/g);
        info.spalten = zaehle(x, /<w:cols\s[^>]*w:num="([2-9]|\d\d+)"/g);
        info.formeln = zaehle(x, /<m:oMath[\s>]/g);
        info.diagramme = zaehle(x, /<c:chart[\s>]/g) + zaehle(x, /<dgm:relIds[\s>]/g);
        info.formen = zaehle(x, /<wps:wsp[\s>]/g) - info.textfelder;
        if (info.formen < 0) info.formen = 0;
        info.tocFeld = /<w:instrText[^>]*>\s*TOC\b/.test(x) || /w:instr="\s*TOC\b/.test(x);
        return kopfFussLesen(zip, x, info);
      })];
      zip.file(/^word\/(header|footer)\d*\.xml$/).forEach(function (f) {
        lesen.push(f.async('string').then(function (x) {
          var t = textVonXml(x);
          if (t) (/header/.test(f.name) ? info.kopf : info.fuss).push(t);
        }));
      });
      var relF = zip.file('word/_rels/document.xml.rels');
      var relLesen = relF ? relF.async('string').then(function (x) { info.rels = relsLesen(x); }) : Promise.resolve();
      var kom = zip.file('word/comments.xml');
      if (kom) lesen.push(kom.async('string').then(function (x) { info.kommentare = zaehle(x, /<w:comment\s/g); }));
      var stf = zip.file('word/styles.xml');
      var nuf = zip.file('word/numbering.xml');
      var planen = W.alt ? Promise.resolve() : Promise.all([stf ? stf.async('string') : '', doku.async('string'), nuf ? nuf.async('string') : '', relLesen]).then(function (a) {
        info.stile = stileZuordnen(stileLesen(a[0]));
        try { info.numbering = nummerierungLesen(a[2]); } catch (e) { console.error('LW Word-Import: Nummerierung', e); info.numbering = null; }
        var p = null;
        try { p = dokumentPlan(a[1], info.stile, info); } catch (e) { console.error('LW Word-Import: Struktur', e); p = null; }
        info.plan = p;
        if (!p || !p.xml) return null;
        zip.file('word/document.xml', p.xml);
        // Bilddateien der frei platzierten Bilder holen (das w:drawing ist aus dem Absatz genommen, mammoth sieht sie nicht mehr)
        var holen = (p.bilder || []).map(function (b) {
          var f = zip.file(bildPfad(b.pfad));
          if (!f) { b.ok = false; return Promise.resolve(); }
          return f.async('uint8array').then(function (u) { b.bytes = u; }, function () { b.ok = false; });
        });
        return Promise.all(holen).then(function () { return zip.generateAsync({ type: 'uint8array', compression: 'STORE' }); }).then(function (b) { info.neueBytes = b; });
      });
      return Promise.all(lesen).then(function () { return planen; }).then(function () {
        if (info.plan) { var n = info.plan.rahmen.filter(function (r) { return r.ok; }).length, mit = info.plan.rahmen.filter(function (r) { return r.ok && !r.inhalt; }).length; info.formen = Math.max(0, info.formen - mit); info.rahmenOk = n; }
        return info;
      });
    }, function () {
      throw fehler('Die Datei ist beschädigt: Sie lässt sich nicht als Word-Datei (ZIP) öffnen.');
    });
  }

  /* ---------- Kopf- und Fusszeile aus der Datei (Standardzeile des ersten Abschnitts) ----------
     Text an Tabulatoren in links/Mitte/rechts geteilt; Felder PAGE → {seite}, NUMPAGES → {seiten}, STYLEREF → {kapitel},
     DATE → {datum}, TITLE → {titel}. Bilder und Tabellen in der Zeile werden nicht übernommen (nur gemeldet). Alles bleibt Text. */
  var FELD_PLATZ = { PAGE: '{seite}', NUMPAGES: '{seiten}', SECTIONPAGES: '{seiten}', STYLEREF: '{kapitel}', DATE: '{datum}', TIME: '', TITLE: '{titel}' };
  function feldPlatz(instr) { var w = String(instr || '').trim().split(/\s+/)[0].toUpperCase(); return Object.prototype.hasOwnProperty.call(FELD_PLATZ, w) ? FELD_PLATZ[w] : null; }
  function kfAusXml(xml) {
    var dom = new DOMParser().parseFromString(xml, 'application/xml');
    if (!dom || dom.getElementsByTagName('parsererror').length) return null;
    var res = { zeilen: [], bild: false, tabelle: false };
    function name(e) { return e.localName; }
    function absatz(p) {
      var text = '', felder = [];
      function geh(n) {
        Array.prototype.forEach.call(n.childNodes, function (k) {
          if (k.nodeType !== 1) return;
          var nm = name(k), oben = felder[felder.length - 1];
          if (nm === 'pPr' || nm === 'rPr' || nm === 'instrText' && !oben) return;
          if (nm === 'drawing' || nm === 'pict' || nm === 'object') { res.bild = true; return; }
          if (nm === 'fldSimple') {
            var pl = feldPlatz(k.getAttribute('w:instr'));
            if (pl !== null) { if (!felder.some(function (f) { return f.weg; })) text += pl; return; }
            geh(k); return;
          }
          if (nm === 'fldChar') {
            var typ = k.getAttribute('w:fldCharType');
            if (typ === 'begin') felder.push({ instr: '', ergebnis: false, weg: false });
            else if (typ === 'separate' && oben) {
              oben.ergebnis = true;
              var p2 = feldPlatz(oben.instr);
              if (p2 !== null) { if (!felder.slice(0, -1).some(function (f) { return f.weg; })) text += p2; oben.weg = true; }
            } else if (typ === 'end' && oben) {
              if (!oben.ergebnis) { var p3 = feldPlatz(oben.instr); if (p3 !== null && !felder.slice(0, -1).some(function (f) { return f.weg; })) text += p3; }
              felder.pop();
            }
            return;
          }
          if (nm === 'instrText') { if (oben && !oben.ergebnis) oben.instr += k.textContent || ''; return; }
          var still = felder.some(function (f) { return f.weg || !f.ergebnis; });
          if (nm === 't') { if (!still) text += k.textContent || ''; return; }
          if (nm === 'tab' && name(k.parentNode) === 'r') { if (!still) text += '\t'; return; }
          if (nm === 'br' || nm === 'cr') { if (!still) text += ' '; return; }
          geh(k);
        });
      }
      geh(p);
      var jc = p.getElementsByTagNameNS('*', 'jc')[0];
      return { text: text, jc: jc ? jc.getAttribute('w:val') : '' };
    }
    function block(n) {
      Array.prototype.forEach.call(n.childNodes, function (k) {
        if (k.nodeType !== 1) return;
        if (name(k) === 'p') res.zeilen.push(absatz(k));
        else if (name(k) === 'tbl') { res.tabelle = true; if (/\S/.test(k.textContent || '')) res.tabelleText = true; }
        else if (name(k) === 'sdt' || name(k) === 'sdtContent' || name(k) === 'customXml') block(k);
      });
    }
    block(dom.documentElement);
    if (dom.getElementsByTagNameNS('*', 'drawing').length || dom.getElementsByTagNameNS('*', 'pict').length) res.bild = true;
    var z = { links: '', mitte: '', rechts: '' };
    function dazu(k, t) { t = t.replace(/\s+/g, ' ').trim(); if (t) z[k] = (z[k] ? z[k] + ' ' : '') + t; }
    res.zeilen.forEach(function (a) {
      if (!/\S/.test(a.text)) return;
      var teile = a.text.split('\t');
      if (teile.length === 1) dazu(a.jc === 'center' ? 'mitte' : (a.jc === 'right' || a.jc === 'end') ? 'rechts' : 'links', teile[0]);
      else { dazu('links', teile[0]); dazu('mitte', teile[1]); dazu('rechts', teile.slice(2).join(' ')); }
    });
    ['links', 'mitte', 'rechts'].forEach(function (k) { z[k] = z[k].slice(0, 300); });
    res.zeile = z;
    return res;
  }
  function kopfFussLesen(zip, dokXml, info) {
    var rels = zip.file('word/_rels/document.xml.rels');
    if (!rels) return null;
    var sect = /<w:sectPr[\s>][\s\S]*?<\/w:sectPr>/.exec(dokXml);
    if (!sect) return null;
    var sp = sect[0];
    var titlePg = /<w:titlePg(\s*\/>|\s+w:val="(1|true|on)"\s*\/>)/.test(sp);
    return rels.async('string').then(function (rx) {
      var ziele = {}, re = /<Relationship\s[^>]*>/g, m;
      while ((m = re.exec(rx))) {
        var id = /\sId="([^"]+)"/.exec(m[0]), t = /\sTarget="([^"]+)"/.exec(m[0]);
        if (id && t) ziele[id[1]] = t[1];
      }
      function ref(art, typ) {
        var r = new RegExp('<w:' + art + 'Reference\\s[^>]*>', 'g'), mm;
        while ((mm = r.exec(sp))) {
          var ty = /w:type="([^"]+)"/.exec(mm[0]), id = /r:id="([^"]+)"/.exec(mm[0]);
          if (ty && ty[1] === typ && id && ziele[id[1]]) return 'word/' + ziele[id[1]].replace(/^\/?(word\/)?/, '');
        }
        return null;
      }
      var arbeit = [];
      [['header', 'kopfzeile'], ['footer', 'fusszeile']].forEach(function (x) {
        var pfad = ref(x[0], 'default'), f = pfad && zip.file(pfad);
        if (f) arbeit.push(f.async('string').then(function (xml) {
          var r = kfAusXml(xml);
          if (!r) return;
          if (r.bild) info.kfBild[x[1]] = true;
          if (r.tabelle) info.kfTabelle[x[1]] = true;
          if (r.zeile.links || r.zeile.mitte || r.zeile.rechts) info[x[1]] = { links: r.zeile.links, mitte: r.zeile.mitte, rechts: r.zeile.rechts, ersteAnders: titlePg };
        }));
        var pf = titlePg && ref(x[0], 'first'), ff = pf && zip.file(pf);
        if (ff) arbeit.push(ff.async('string').then(function (xml) {
          var r = kfAusXml(xml);
          if (r && (r.zeile.links || r.zeile.mitte || r.zeile.rechts)) info.ersteEigene[x[1]] = true;
        }));
      });
      return Promise.all(arbeit);
    });
  }

  /* ---------- 2. mammoth: HTML in totem Dokument zerlegen ---------- */
  var STILE = (function () {
    var s = ['p[style-name=\'Title\'] => p.lw-titel:fresh', 'p[style-name=\'Titel\'] => p.lw-titel:fresh',
      'u => u', 'highlight => mark', 'br[type=\'page\'] => hr.lw-umbruch'];
    for (var i = 1; i <= 6; i++) {
      s.push('p[style-name=\'Heading ' + i + '\'] => h' + i + ':fresh');
      s.push('p[style-name=\'Überschrift ' + i + '\'] => h' + i + ':fresh');
      s.push('p[style-name=\'Ueberschrift ' + i + '\'] => h' + i + ':fresh');
    }
    /* Inhaltsverzeichnis und Bildbeschriftung (Namen englisch und deutsch, gross und klein) */
    for (var t = 1; t <= 9; t++) {
      ['toc ' + t, 'TOC ' + t, 'Verzeichnis ' + t, 'Inhaltsverzeichnis ' + t].forEach(function (n) { s.push('p[style-name=\'' + n + '\'] => p.lw-toc.lw-toc-' + Math.min(t, 3) + ':fresh'); });
    }
    ['TOC Heading', 'TOCHeading', 'Inhaltsverzeichnisüberschrift'].forEach(function (n) { s.push('p[style-name=\'' + n + '\'] => p.lw-toc-titel:fresh'); });
    ['Caption', 'caption', 'Beschriftung'].forEach(function (n) { s.push('p[style-name=\'' + n + '\'] => p.lw-beschriftung:fresh'); });
    /* Listen, die Word nur über die Formatvorlage («Aufzählungszeichen 2») in Ebenen teilt, nicht über die Listenebene */
    [['List Bullet', 'Aufzählungszeichen', 'ul'], ['List Number', 'Listennummer', 'ol']].forEach(function (x) {
      for (var e = 2; e <= 4; e++) {
        [x[0], x[1]].forEach(function (name) { s.push('p[style-name=\'' + name + ' ' + e + '\'] => ' + x[2] + '.lw-e' + (e - 1) + ' > li.lw-e' + (e - 1) + ':fresh'); });
      }
    });
    return s;
  })();

  /* Zeichenstile der Datei als mammoth-Regeln: r[style-name='…'] => span.lw-z-<Nr> (Nr = Stelle in der Stilliste) */
  function zeichenRegeln(stile) {
    if (!stile) return [];
    return stile.liste.filter(function (st) { return st.typ === 'character' && st.ziel && !st.eingebaut; })
      .map(function (st) { return 'r[style-name=\'' + String(st.name).replace(/\\/g, '\\\\').replace(/'/g, '\\\'') + '\'] => span.lw-z-' + st.idx; });
  }
  function umwandeln(bytes, stile) {
    return LW.ladeSkript('lib/mammoth.browser.min.js').then(function () {
      var ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      return window.mammoth.convertToHtml({ arrayBuffer: ab }, {
        styleMap: STILE.concat(zeichenRegeln(stile)),
        convertImage: window.mammoth.images.imgElement(function (bild) {
          return bild.read('base64').then(function (b64) { return { src: 'data:' + (bild.contentType || 'application/octet-stream') + ';base64,' + b64 }; });
        })
      });
    }, function (e) { throw e; }).then(null, function (e) {
      if (e && e.klar) throw e;
      console.error('LW Word-Import', e);
      throw fehler('Die Word-Datei konnte nicht gelesen werden. Sie ist vermutlich beschädigt. Öffne sie in Word, speichere sie neu als «Word-Dokument (.docx)» und übernimm sie noch einmal.');
    });
  }

  /* Inline-Inhalt eines Knotens als Teile: { typ:'html', html } | { typ:'bild', src, alt } | { typ:'umbruch' }.
     Es werden nur die erlaubten Auszeichnungen ausgegeben, Text immer maskiert; danach läuft alles noch durch LW.saeubern. */
  function teile(wurzel, ctx) {
    var out = [], buf = '', stack = [], hatInhalt = false;
    function zu() { for (var i = stack.length - 1; i >= 0; i--) buf += stack[i].zu; }
    function auf() { for (var i = 0; i < stack.length; i++) buf += stack[i].auf; }
    function trenne(t) { zu(); if (buf) out.push({ typ: 'html', html: buf }); buf = ''; if (t) out.push(t); auf(); }
    function gehe(n) {
      Array.prototype.forEach.call(n.childNodes, function (k) {
        if (k.nodeType === 3) { var tv = k.nodeValue.replace(MARK_RE, ''); if (tv) { buf += LW.esc(tv); if (/\S/.test(tv)) hatInhalt = true; } return; }
        if (k.nodeType !== 1) return;
        var t = k.tagName.toLowerCase();
        if (t === 'img') { hatInhalt = true; trenne({ typ: 'bild', src: k.getAttribute('src') || '', alt: k.getAttribute('alt') || '' }); return; }
        if (t === 'hr') { trenne({ typ: 'umbruch' }); return; }
        if (t === 'br') { buf += '<br>'; return; }
        if (t === 'script' || t === 'style') return;
        if (t === 'a') {
          var h = k.getAttribute('href') || '';
          var fn = /^#(footnote|endnote)-(\d+)$/.exec(h);
          if (fn) {   // Verweisziffer: echte Fussnote (span[data-lw-fn]); der Text kommt aus der Fussnotenliste am Schluss
            var key = fn[1] + '-' + fn[2];
            var zif = (k.textContent || '').replace(/[\[\]\s]/g, '') || '1';
            var fid = ctx.noteFid[key] || (ctx.noteFid[key] = LW.neueId('f'));
            ctx.noteNr[key] = zif;
            buf += '<span data-lw-fn="' + LW.esc(fid) + '">' + LW.esc(zif) + '</span>'; hatInhalt = true; return;
          }
          if (/^#(footnote|endnote)-ref-/.test(h)) return;   // Rücksprung in der Fussnotenliste
          if (/^(https?:|mailto:)/i.test(h)) {
            stack.push({ auf: '<a href="' + LW.esc(h) + '">', zu: '</a>' }); buf += stack[stack.length - 1].auf; gehe(k); buf += stack.pop().zu;
          } else if (h.length > 1 && h.charAt(0) === '#') {   // interner Link (Textmarke in Word): wird am Ende einer Überschrift zugeordnet oder entfernt
            stack.push({ auf: '<a href="#' + ANKER + LW.esc(encodeURIComponent(h.slice(1))) + '">', zu: '</a>' }); buf += stack[stack.length - 1].auf; gehe(k); buf += stack.pop().zu;
          } else {
            if (!h && k.getAttribute('id')) { if (ctx.offeneAnker) ctx.offeneAnker.push(k.getAttribute('id')); }
            else if (h && h.charAt(0) !== '#') ctx.linksWeg = (ctx.linksWeg || 0) + 1;
            gehe(k);
          }
          return;
        }
        if (t === 'span' && ctx.stile) {   // X-01c: Zeichenvorlage aus Word (mammoth-Klasse lw-z-<Nr>)
          var zc = /(?:^|\s)lw-z-(\d+)(?:\s|$)/.exec(k.getAttribute('class') || ''), zs = zc && ctx.stile.liste[+zc[1]];
          if (zs && zs.ziel) {
            ctx.benutztZ[zs.ziel] = 1;
            stack.push({ auf: '<span data-zv="' + LW.esc(zs.ziel) + '">', zu: '</span>' }); buf += stack[stack.length - 1].auf; gehe(k); buf += stack.pop().zu; return;
          }
        }
        if (t === 'sup' && nurNotenZiffer(k)) { gehe(k); return; }   // Fussnotenziffer nicht zusätzlich hochstellen
        var tag = { strong: 'b', b: 'b', em: 'i', i: 'i', u: 'u', s: 's', strike: 's', del: 's', sub: 'sub', sup: 'sup' }[t];
        if (tag) { stack.push({ auf: '<' + tag + '>', zu: '</' + tag + '>' }); buf += '<' + tag + '>'; gehe(k); buf += stack.pop().zu; return; }
        if (t === 'mark') { stack.push({ auf: '<mark data-farbe="gelb">', zu: '</mark>' }); buf += '<mark data-farbe="gelb">'; gehe(k); buf += stack.pop().zu; return; }
        if ((t === 'p' || t === 'div') && hatInhalt && !/<br>$/.test(buf)) buf += '<br>';
        gehe(k);
      });
    }
    gehe(wurzel);
    trenne(null);
    return out;
  }
  var ANKER = 'lw-anker-';
  function nurNotenZiffer(sup) {
    var a = sup.querySelector('a[href^="#footnote-"], a[href^="#endnote-"]');
    return !!a && !/^#(footnote|endnote)-ref-/.test(a.getAttribute('href')) && (sup.textContent || '').trim() === (a.textContent || '').trim();
  }
  function leer(html) { return !LW.textAus(html).replace(/[\s​]/g, ''); }

  /* ---------- X-01c: Marker am Absatzanfang (siehe dokumentPlan) ---------- */
  function wahl(ctx, std) { return ctx.vor || std; }
  function markerNehmen(k, ctx) {
    var tok = { vorlage: null, pb: false, kn: undefined, kl: undefined, sec: 0, fr: [], fb: [], nl: null };
    var w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT, { acceptNode: function (t) {   // nur der eigene Text, nicht der verschachtelter Listen
      for (var q = t.parentNode; q && q !== k; q = q.parentNode) if (q.nodeType === 1 && /^(UL|OL)$/.test(q.tagName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    } }), n, m;
    while ((n = w.nextNode())) {
      m = /\uE000([^\uE001]*)\uE001/.exec(n.nodeValue);
      if (!m) continue;
      n.nodeValue = n.nodeValue.replace(m[0], '');
      m[1].split(';').forEach(function (c) {
        var z;
        if ((z = /^v(\d+)$/.exec(c))) { var st = ctx.stile && ctx.stile.liste[+z[1]]; if (st && st.ziel) tok.vorlage = st.ziel; }
        else if (c === 'pb') tok.pb = true;
        else if (c === 'kn1' || c === 'kn0') tok.kn = c === 'kn1';
        else if (c === 'kl1' || c === 'kl0') tok.kl = c === 'kl1';
        else if ((z = /^sec(\d+)$/.exec(c))) tok.sec = +z[1];
        else if ((z = /^fr(\d+)$/.exec(c))) tok.fr.push(+z[1]);
        else if ((z = /^fb(\d+)$/.exec(c))) tok.fb.push('b' + z[1]);   // freies Bild: eigener Schlüssel «b<k>» in ankerBlock
        else if ((z = /^nl(\d+)$/.exec(c))) tok.nl = +z[1];
        /* 'le' (leerer Absatz): nur der Marker, nichts zu merken (blockBauen erkennt den leeren Absatz am fehlenden Inhalt) */
      });
      break;
    }
    return tok;
  }
  function markerVorher(tok, ctx) {
    if (tok.pb) ctx.pend.seiteVorher = true;
    tok.fr.forEach(function (r) { ctx.pend.rahmen.push(r); });
    tok.fb.forEach(function (r) { ctx.pend.rahmen.push(r); });
    ctx.pend.kn = tok.kn; ctx.pend.kl = tok.kl;
    ctx.vor = tok.vorlage;
  }
  function markerNachher(tok, items, vorher, ctx) {
    var p = ctx.pend;
    ctx.vor = null; p.kn = p.kl = undefined;
    // Ein leerer Absatz, an dem ein Textfeld hängt, bleibt als leerer Absatz stehen (das Textfeld braucht seine Seite)
    if (tok.fr.length && !items.slice(vorher).some(function (x) { return x.typ === 'absatz'; })) {
      var leerA = LW.neuerBlock(tok.vorlage || 'standard', ''); pendingAnwenden(leerA, ctx); items.push(leerA);
    }
    var erst = items.length > vorher ? items[vorher] : null;
    if (erst && erst.typ !== 'absatz') {   // Tabelle, Bild, Verzeichnis: tragen den Umbruch selbst; ein Abschnitt braucht einen leeren Absatz davor
      if (p.seiteVorher) { erst.umbruch = { seiteVorher: true }; p.seiteVorher = false; ctx.umbrueche++; }
      if (p.abschnitt) { var leerB = LW.neuerBlock('standard', ''); leerB.abschnitt = p.abschnitt; p.abschnitt = null; items.splice(vorher, 0, leerB); }
    }
    if (tok.sec) {
      var pl = ctx.plan && ctx.plan.plan[tok.sec];
      if (pl && pl.art === 'abschnitt') { p.abschnitt = JSON.parse(JSON.stringify(pl.angaben)); ctx.abschnitte++; }
      else if (pl && pl.art === 'umbruch') { p.seiteVorher = true; ctx.abschnittUmbrueche++; }
    }
  }
  function pendingAnwenden(b, ctx) {
    var p = ctx.pend;
    if (p.seiteVorher) { b.umbruch = Object.assign({}, b.umbruch, { seiteVorher: true }); p.seiteVorher = false; ctx.umbrueche++; }
    if (p.kn !== undefined || p.kl !== undefined) { ctx.direkt[b.id] = { kn: p.kn, kl: p.kl }; p.kn = p.kl = undefined; }
    if (p.abschnitt) { b.abschnitt = p.abschnitt; p.abschnitt = null; }
    while (p.rahmen.length) ctx.ankerBlock[p.rahmen.shift()] = b.id;
  }

  /* Teile in Blöcke/Marker verwandeln und an items hängen */
  function teileZuItems(ts, vorlage, liste, items, ctx) {
    ts.forEach(function (t) {
      if (t.typ === 'umbruch') { if (ctx.neu) ctx.pend.seiteVorher = true; else items.push({ typ: 'umbruch' }); return; }   // X-01c: harter Umbruch wird «Seitenumbruch davor» am nächsten Absatz
      if (t.typ === 'bild') { items.push({ typ: 'bild-roh', src: t.src, alt: t.alt }); return; }
      var h = LW.saeubern(t.html);
      if (leer(h)) return;
      var b = LW.neuerBlock(vorlage, h);
      b.liste = liste || null;
      if (ctx.neu) pendingAnwenden(b, ctx);
      items.push(b);
    });
  }

  function tabelleBauen(t, items, ctx) {
    var zeilen = Array.prototype.slice.call(t.rows || []);
    if (!zeilen.length) return;
    var gitter = [], nsp = 0;
    zeilen.forEach(function (tr, r) {
      gitter[r] = gitter[r] || [];
      var c = 0;
      Array.prototype.forEach.call(tr.cells, function (zelle) {
        while (gitter[r][c]) c++;
        var cs = Math.max(1, Math.min(50, parseInt(zelle.getAttribute('colspan'), 10) || 1));
        var rs = Math.max(1, Math.min(zeilen.length - r, parseInt(zelle.getAttribute('rowspan'), 10) || 1));
        var ts = teile(zelle, ctx), html = [];
        ts.forEach(function (x) {
          if (x.typ === 'html') { var h = LW.saeubern(x.html); if (!leer(h)) html.push(h); }
          else if (x.typ === 'bild') ctx.bilderInTabellen++;
        });
        gitter[r][c] = { html: html.join('<br>'), cs: cs, rs: rs };
        for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) {
          if (i === 0 && j === 0) continue;
          gitter[r + i] = gitter[r + i] || [];
          gitter[r + i][c + j] = { weg: true };
        }
        c += cs;
      });
      nsp = Math.max(nsp, gitter[r].length);
    });
    for (var r = 0; r < gitter.length; r++) {
      gitter[r] = gitter[r] || [];
      for (var c = 0; c < nsp; c++) if (!gitter[r][c]) gitter[r][c] = { html: '', cs: 1, rs: 1 };
    }
    // Kopfzeile: erste Zeile nur aus th (Word-Kennzeichnung «Kopfzeile wiederholen»)
    var erste = zeilen[0].cells, kopf = erste.length > 0 && Array.prototype.every.call(erste, function (c) { return c.tagName === 'TH'; }) ? 1 : 0;
    var sp = []; for (var k = 0; k < nsp; k++) sp.push(1);
    items.push({ id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: kopf, spalten: sp, zeilen: gitter });
    ctx.tabellen++;
  }

  /* Teil 2 (M2-E): Absätze dieses Listenpunkts bekommen Definition, Ebene und «Neu beginnen» aus numbering.xml. Die Definition entsteht erst hier (nur benutzte). */
  function listeDefinition(k, items, vorher, ctx) {
    var pl = ctx.plan && ctx.plan.listen, info = pl && pl.je[k];
    if (!info) return;
    var id = ctx.nrIds[info.key];
    if (!id) {
      do { id = LW.neueId('nr'); } while (ctx.nrDefs[id]);
      ctx.nrIds[info.key] = id;
      var def = pl.defs[info.key];
      ctx.nrDefs[id] = { id: id, name: def.name, ebenen: JSON.parse(JSON.stringify(def.ebenen)) };
    }
    var erster = true;
    for (var q = vorher; q < items.length; q++) {
      var b = items[q];
      if (b.typ !== 'absatz' || !b.liste) continue;
      b.liste = { art: info.art, ebene: info.ebene, def: id };
      if (info.neu && erster) { b.liste.neu = true; ctx.nrNeu++; }
      erster = false;
    }
  }
  function listeBauen(l, ebene, items, ctx) {
    var art = l.tagName.toLowerCase() === 'ol' ? 'nummer' : 'punkt';
    Array.prototype.forEach.call(l.children, function (li) {
      if (li.tagName.toLowerCase() !== 'li') return;
      var cm = /(?:^|\s)lw-e([1-3])(?:\s|$)/.exec(li.getAttribute('class') || '');
      var eb = cm ? Math.max(ebene, +cm[1]) : ebene;
      var tok = ctx.neu ? markerNehmen(li, ctx) : null, vorher = items.length;
      if (tok) markerVorher(tok, ctx);
      var klon = li.cloneNode(true);
      Array.prototype.slice.call(klon.children).forEach(function (k) { if (/^(ul|ol)$/i.test(k.tagName)) klon.removeChild(k); });
      teileZuItems(teile(klon, ctx), wahl(ctx, 'standard'), { art: art, ebene: Math.min(3, eb) }, items, ctx);
      if (tok && tok.nl !== null) listeDefinition(tok.nl, items, vorher, ctx);
      if (tok) markerNachher(tok, items, vorher, ctx);
      Array.prototype.forEach.call(li.children, function (k) {
        if (/^(ul|ol)$/i.test(k.tagName)) listeBauen(k, ebene + 1, items, ctx);
      });
    });
  }

  function blockBauen(k, items, ctx) {
    if (!ctx.neu || !/^(p|h[1-6])$/i.test(k.tagName)) return blockBauenRoh(k, items, ctx);
    var tok = markerNehmen(k, ctx), vorher = items.length;
    markerVorher(tok, ctx);
    // Ein leerer Absatz in Word (nur der Marker, kein Text, kein Bild, kein Umbruch, kein Abschnittswechsel) bleibt ein leerer Absatz (Runde 14)
    var leerAbsatz = /^p$/i.test(k.tagName) && !tok.sec && !tok.fr.length && !tok.fb.length && !/(^|\s)lw-(toc|toc-titel|beschriftung)(\s|$)/.test(k.getAttribute('class') || '') &&
      !(k.textContent || '').replace(/[\s\u200B]/g, '') && !k.querySelector('img, hr, br');
    try { blockBauenRoh(k, items, ctx); } finally {
      if (leerAbsatz && items.length === vorher) { var le = LW.neuerBlock(tok.vorlage || 'standard', ''); pendingAnwenden(le, ctx); items.push(le); }
      markerNachher(tok, items, vorher, ctx);
    }
  }
  function blockBauenRoh(k, items, ctx) {
    var t = k.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) {
      var n = parseInt(t.charAt(1), 10), vorher = items.length;
      ctx.offeneAnker = [];
      teileZuItems(teile(k, ctx), wahl(ctx, n === 1 ? 'u1' : n === 2 ? 'u2' : 'u3'), null, items, ctx);
      var ziel = null;
      for (var q = vorher; q < items.length; q++) if (items[q].typ === 'absatz') { ziel = items[q]; break; }
      if (ziel) ctx.offeneAnker.forEach(function (a) { if (!ctx.ankerZiel[a]) ctx.ankerZiel[a] = ziel.id; });
      ctx.offeneAnker = null;
    } else if (t === 'p' && k.classList.contains('lw-toc')) {
      // Zeile eines Inhaltsverzeichnisses: das ganze Verzeichnis wird EIN Verzeichnis-Block (Inhalt berechnet das Werkzeug)
      var ebene = k.classList.contains('lw-toc-1') ? 1 : k.classList.contains('lw-toc-2') ? 2 : 3;
      var letzter = items[items.length - 1];
      if (letzter && letzter.typ === 'verzeichnis' && letzter === ctx.tocLetzter) { letzter.ebenen = Math.max(letzter.ebenen, ebene); return; }
      var titel = null;
      if (letzter && letzter.typ === 'toc-titel') { titel = letzter.text; items.pop(); }
      var vz = LW.dossier.neuesVerzeichnis('inhalt', titel == null ? undefined : titel, ebene);
      items.push(vz); ctx.tocLetzter = vz; ctx.verzeichnisse++;
    } else if (t === 'p' && k.classList.contains('lw-toc-titel')) {
      items.push({ typ: 'toc-titel', text: (k.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200) });
    } else if (t === 'p' && k.classList.contains('lw-beschriftung') && items.length && items[items.length - 1].typ === 'bild-roh' && !items[items.length - 1].beschriftung) {
      // Bildbeschriftung direkt nach dem Bild: am Bild ablegen, ohne «Abbildung 1:» (die Nummer rechnet das Werkzeug)
      var bt = (k.textContent || '').replace(/\s+/g, ' ').trim()
        .replace(/^(Abbildung|Abb\.?|Figure|Fig\.?|Bild|Grafik)\s*\d*(\.\d+)*\s*[:.\-–—]?\s*/i, '').slice(0, 500);
      if (bt) { items[items.length - 1].beschriftung = bt; ctx.beschriftungen++; }
    } else if (t === 'p' && k.classList.contains('lw-beschriftung')) {
      teileZuItems(teile(k, ctx), 'standard', null, items, ctx);
    } else if (t === 'p') {
      teileZuItems(teile(k, ctx), wahl(ctx, k.classList.contains('lw-titel') ? 'titel' : 'standard'), null, items, ctx);
    } else if (t === 'ul' || t === 'ol') {
      var ersterId = k.firstElementChild && k.firstElementChild.getAttribute('id') || '';
      if (/^(footnote|endnote)-/.test(ersterId)) { ctx.notenListen.push(k); return; }
      listeBauen(k, 0, items, ctx);
    } else if (t === 'table') {
      tabelleBauen(k, items, ctx);
    } else if (t === 'hr') {
      if (ctx.neu) ctx.pend.seiteVorher = true; else items.push({ typ: 'umbruch' });
    } else if (t === 'script' || t === 'style') {
      /* nie */
    } else if (k.children.length && Array.prototype.some.call(k.children, function (c) { return /^(p|h[1-6]|ul|ol|table|div|blockquote)$/i.test(c.tagName); })) {
      Array.prototype.forEach.call(k.children, function (c) { blockBauen(c, items, ctx); });
    } else {
      teileZuItems(teile(k, ctx), 'standard', null, items, ctx);
    }
  }

  /* Fuss- und Endnoten der Datei werden echte Fussnoten: Text nach ctx.fussnoten[fnId] (die Ziffer steht schon als span im Text) */
  function notenSammeln(ctx) {
    ctx.notenListen.forEach(function (ol) {
      Array.prototype.forEach.call(ol.children, function (li) {
        var id = li.getAttribute('id') || '', m = /^(footnote|endnote)-(\d+)$/.exec(id);
        if (!m) return;
        var fid = ctx.noteFid[m[1] + '-' + m[2]];
        if (!fid) { ctx.notenOhneZiffer++; return; }
        var html = teile(li, ctx).filter(function (x) { return x.typ === 'html'; }).map(function (x) { return x.html; }).join('<br>');
        html = LW.saeubern(html).replace(/^(\s|<br>)+/, '').replace(/(\s|<br>)+$/, '');
        ctx.fussnoten[fid] = { html: html };
        if (m[1] === 'endnote') ctx.endnoten++; else ctx.noten++;
      });
    });
  }
  /* Interne Links: Ziel ist eine Überschrift → a[href="#blockId"], sonst Text behalten (gezählt) */
  function ankerAufloesen(items, ctx) {
    function los(html) {
      if (html.indexOf('#' + ANKER) < 0) return html;
      var tp = document.createElement('template'); tp.innerHTML = html;
      Array.prototype.forEach.call(tp.content.querySelectorAll('a[href^="#' + ANKER + '"]'), function (a) {
        var name = '';
        try { name = decodeURIComponent(a.getAttribute('href').slice(ANKER.length + 1)); } catch (e) { name = ''; }
        var ziel = ctx.ankerZiel[name];
        if (ziel) { a.setAttribute('href', '#' + ziel); ctx.ankerGut++; }
        else { ctx.ankerWeg++; while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a); a.remove(); }
      });
      return LW.saeubern(tp.innerHTML);
    }
    items.forEach(function (it) {
      if (it.typ === 'absatz') it.html = los(it.html || '');
      else if (it.typ === 'tabelle') (it.zeilen || []).forEach(function (z) { z.forEach(function (c) { if (c && !c.weg && c.html) c.html = los(c.html); }); });
    });
    Object.keys(ctx.fussnoten).forEach(function (k) { ctx.fussnoten[k].html = los(ctx.fussnoten[k].html); });
  }

  /* ---------- 3. Bilder ---------- */
  function bildMedium(roh, docId, ctx) {
    var key = roh.src;
    if (ctx.medien[key]) return ctx.medien[key];
    var m = /^data:([^;,]+)/.exec(roh.src) || [];
    var typ = m[1] || 'unbekannt';
    ctx.medien[key] = LW.medien.ausDataUrl(roh.src, 'word-bild').then(function (med) { return LW.medien.speichere(med, docId); }).then(null, function (e) {
      var kurz = typ.replace(/^image\/(x-)?/, '').toUpperCase();
      if (!ctx.bildFehler[kurz]) ctx.bildFehler[kurz] = 0;
      return null;
    });
    return ctx.medien[key];
  }
  function bilderEinsetzen(items, docId, ctx) {
    var kette = Promise.resolve(), ergebnis = [];
    items.forEach(function (it, i) {
      if (it.typ !== 'bild-roh') { ergebnis[i] = it; return; }
      kette = kette.then(function () { return bildMedium(it, docId, ctx); }).then(function (med) {
        if (!med) {
          var typ = (/^data:([^;,]+)/.exec(it.src) || [])[1] || 'unbekannt';
          var kurz = typ.replace(/^image\/(x-)?/, '').toUpperCase();
          ctx.bildFehler[kurz] = (ctx.bildFehler[kurz] || 0) + 1;
          ergebnis[i] = null; return;
        }
        var b = Math.min(SATZ_B, med.bpx * 25.4 / 96);
        var v = med.hpx / med.bpx;
        if (b * v > BILD_H_MAX) b = BILD_H_MAX / v;
        b = Math.round(b * 10) / 10;
        var blk = LW.neuerBildblock(med, b);
        blk.alt = String(it.alt || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
        if (it.beschriftung) blk.beschriftung = it.beschriftung;
        if (it.umbruch) blk.umbruch = it.umbruch;
        if (!blk.alt) ctx.bilderOhneAlt++;
        ctx.bilder++;
        ergebnis[i] = blk;
      });
    });
    return kette.then(function () { return ergebnis.filter(function (x) { return x; }); });
  }

  /* ---------- 4. Seiten füllen (messen am gezeichneten Satzspiegel) ---------- */
  function istUeberschrift(doc, b) {
    var v = b.typ === 'absatz' && doc.vorlagen[b.vorlage];
    return !!v && (v.ebene > 0 || b.vorlage === 'titel');
  }
  function schriftenLaden() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['400 11pt Inter', '700 11pt Inter', 'italic 400 11pt Inter'].map(function (f) { return document.fonts.load(f).catch(function () {}); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  }
  function verteilen(doc, items) {
    return schriftenLaden().then(function () {
      var vorlage = doc.seiten[0].rahmen[0];
      var huelle = el('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: '-30000px', top: '0', visibility: 'hidden', pointerEvents: 'none' } });
      huelle.appendChild(el('style', { text: LW.vorlagenCss(doc) }));
      document.body.appendChild(huelle);
      function ueberlauf(bloecke) {
        var seite = { id: 's_mess', layout: 'text', notizen: '', rahmen: [{ id: 'r_mess', typ: 'text', platzhalter: null, rolle: 'haupt', x: vorlage.x, y: vorlage.y, b: vorlage.b, h: vorlage.h, bloecke: bloecke }] };
        // Die Messseite steht kurz im Dokument, damit Fussnoten (Platz unten im Satzspiegel) und Verzeichnisse mitgerechnet werden
        doc.seiten.push(seite); LW.dossier.vergiss();
        try {
          var sEl = LW.editor.rendereSeite(seite, { doc: doc });
          huelle.appendChild(sEl);
          var r = sEl.querySelector('.lw-rahmen');
          var u = r.scrollHeight - r.clientHeight;
          huelle.removeChild(sEl);
          return u;
        } finally { doc.seiten.pop(); LW.dossier.vergiss(); }
      }
      var seiten = [], cur = [], zuVoll = [];
      function abschliessen(mitRest) {
        if (!cur.length) return;
        var rest = [];
        if (mitRest) while (cur.length > 1 && istUeberschrift(doc, cur[cur.length - 1])) rest.unshift(cur.pop());   // Überschrift nicht allein am Seitenende
        seiten.push(cur); cur = rest;
      }
      try {
        items.forEach(function (it) {
          if (it.typ === 'umbruch') { abschliessen(false); return; }
          var probe = cur.concat([it]);
          if (ueberlauf(probe) <= 2) { cur = probe; return; }
          if (cur.length) { abschliessen(true); }
          cur.push(it);
          if (cur.length === 1 && ueberlauf(cur) > 2) zuVoll.push(seiten.length);   // allein zu gross: bleibt allein, Werkzeug meldet «Seite zu voll»
        });
        abschliessen(false);
      } finally { huelle.remove(); }
      return { seiten: seiten, zuVoll: zuVoll };
    });
  }

  /* ---------- 5. Bericht ---------- */
  function uebersetzeMeldungen(msgs, stile) {
    var unbekannteStile = {}, elemente = {}, sonst = {}, extern = 0;
    msgs.forEach(function (m) {
      var t = String(m.message || '');
      var s = /^Unrecognised (paragraph|run|table) style: '([^']*)'/.exec(t);
      if (s) {
        var sid = /\(Style ID: ([^)]*)\)/.exec(t), st = stile && sid && stile.nachId[sid[1]];
        if (st && st.ziel && s[1] !== 'table') return;   // X-01c: als Vorlage übernommen (Marker), keine Meldung
        unbekannteStile[s[2]] = 1; return;
      }
      var e = /^An unrecognised element was ignored: (.*)$/.exec(t);
      if (e) { elemente[e[1]] = (elemente[e[1]] || 0) + 1; return; }
      if (/external image|linked files/i.test(t)) { extern++; return; }
      sonst[t] = (sonst[t] || 0) + 1;
    });
    var l = [];
    var sk = Object.keys(unbekannteStile);
    if (sk.length) l.push('Formatvorlagen von Word, die das Lernwerkzeug nicht kennt (als «Standard» übernommen): ' + sk.slice(0, 8).join(', ') + (sk.length > 8 ? ' und ' + (sk.length - 8) + ' weitere' : ''));
    var ek = Object.keys(elemente);
    if (ek.length) l.push('Nicht erkannte Word-Elemente (weggelassen): ' + ek.slice(0, 8).map(function (k) { return k + (elemente[k] > 1 ? ' (' + elemente[k] + '×)' : ''); }).join(', ') + (ek.length > 8 ? ' und weitere' : ''));
    if (extern) l.push(wort(extern, 'Bild ist', 'Bilder sind') + ' in Word nur verknüpft (Adresse im Netz oder andere Datei) und fehlt hier. Füge es in Word fest ein und übernimm die Datei neu.');
    var ns = Object.keys(sonst).reduce(function (n, k) { return n + sonst[k]; }, 0);
    if (ns) l.push(wort(ns, 'weitere technische Meldung', 'weitere technische Meldungen') + ' der Umwandlung: Einzelne Teile der Datei wurden nicht erkannt. Vergleiche das Ergebnis mit dem Original.');
    return l;
  }
  function kurz(t, n) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function wort(n, e, m) { return n + ' ' + (n === 1 ? e : m); }

  function berichtBauen(a) {
    var u = a.zahlen, nicht = [], hinweise = [], N = a.neu || null;
    var teilsatz = [N ? '' : wort(u.seiten, 'Seite', 'Seiten'), wort(u.absaetze, 'Absatz', 'Absätze') + (u.ueberschriften ? ' (davon ' + wort(u.ueberschriften, 'Überschrift', 'Überschriften') + ')' : ''),
      u.listenpunkte ? wort(u.listenpunkte, 'Listenpunkt', 'Listenpunkte') : '', wort(u.tabellen, 'Tabelle', 'Tabellen'), wort(u.bilder, 'Bild', 'Bilder')].filter(Boolean);
    var uebernommen = ['Neues Dokument «' + a.titel + '» (A4): ' + teilsatz.join(', ') + '.'];
    if (u.noten) uebernommen.push(wort(u.noten, 'Fussnote', 'Fussnoten') + ': als ' + (u.noten === 1 ? 'echte Fussnote' : 'echte Fussnoten') + ' übernommen (Ziffer im Text, Text unten auf der Seite).');
    if (a.endnoten) uebernommen.push('Endnoten (' + a.endnoten + '): als Fussnoten übernommen. Sie stehen jetzt unten auf der Seite statt am Schluss.');
    if (a.notenOhneZiffer) nicht.push(wort(a.notenOhneZiffer, 'Fussnote', 'Fussnoten') + ' ohne Ziffer im Text: nicht übernommen.');
    var z = a.zip;
    function kfText(k) { return [k.links, k.mitte, k.rechts].filter(function (x) { return x; }).join(' | '); }
    [['kopfzeile', 'Kopfzeile', z.kopf], ['fusszeile', 'Fusszeile', z.fuss]].forEach(function (x) {
      var k = z[x[0]];
      if (k) uebernommen.push(x[1] + ' als Text: «' + kurz(kfText(k), 80) + '»' + (/\{seite\}|\{seiten\}/.test(kfText(k)) ? ', mit Seitenzahl' : '') + (k.ersteAnders ? ', erste Seite ohne ' + x[1] : '') + '.');
      else if (x[2].length) nicht.push(x[1] + ': «' + kurz(x[2].join(' / '), 80) + '» (nur eine besondere ' + x[1] + ', zum Beispiel der ersten Seite, nicht die gewöhnliche).');
      if (z.kfBild[x[0]]) nicht.push('Bild in der ' + x[1] + ': nicht übernommen (die ' + x[1] + ' hier enthält nur Text).');
      if (z.kfTabelle[x[0]]) nicht.push('Tabelle in der ' + x[1] + ': nicht übernommen (die ' + x[1] + ' hier enthält nur Text).');
      if (k && z.ersteEigene[x[0]]) nicht.push('Eigene ' + x[1] + ' der ersten Seite: nicht übernommen. Die erste Seite bleibt hier ohne ' + x[1] + '.');
    });
    if (a.verzeichnisse) uebernommen.push(a.verzeichnisse === 1 ? 'Inhaltsverzeichnis: als Verzeichnis übernommen. Das Werkzeug berechnet die Einträge und Seitenzahlen aus den Überschriften neu.'
      : 'Inhaltsverzeichnisse (' + a.verzeichnisse + '): als Verzeichnisse übernommen. Das Werkzeug berechnet die Einträge und Seitenzahlen aus den Überschriften neu.');
    else if (z.tocFeld) hinweise.push('Die Datei enthält ein Inhaltsverzeichnis, das nicht erkannt wurde. Füge bei Bedarf hier ein neues Inhaltsverzeichnis ein.');
    if (a.beschriftungen) uebernommen.push(wort(a.beschriftungen, 'Bildbeschriftung', 'Bildbeschriftungen') + ': als Beschriftung am Bild übernommen. Die Nummer «Abbildung N» rechnet das Werkzeug.');
    if (a.ankerGut) uebernommen.push(wort(a.ankerGut, 'interner Link', 'interne Links') + ' auf eine Überschrift: als Sprung übernommen.');
    if (a.ankerWeg) nicht.push(wort(a.ankerWeg, 'interner Link', 'interne Links') + ' auf eine Stelle, die keine Überschrift ist: Der Text ist da, der Sprung fehlt.');
    // Etappe 6 (abgestimmt): Kommentare aus Word kommen nicht mit; der Bericht nennt die Zahl (Antworten zählen in Word als eigene Kommentare).
    if (z.kommentare) nicht.push(wort(z.kommentare, 'Kommentar', 'Kommentare') + ' aus Word (Antworten mitgezählt): nicht übernommen. Der kommentierte Text ist da.');
    if (N) {
      if (N.bilderFrei) uebernommen.push(wort(N.bilderFrei, 'frei platziertes Bild', 'frei platzierte Bilder') + ' mit Lage relativ zur Seite: als freier Bildrahmen übernommen (Lage und Grösse).');
      if (N.bilderFehl) nicht.push(wort(N.bilderFehl, 'frei platziertes Bild', 'frei platzierte Bilder') + ': nicht übernommen (Bildformat nicht lesbar).');
      var tfN = N.rahmen.filter(function (r) { return r.inhalt; }).length, er = N.ergebnis, tfStil = N.rahmen.filter(function (r) { return r.ok && r.stil; }).length;
      if (tfN && er) {
        uebernommen.push(wort(tfN, 'Textfeld', 'Textfelder') + ' mit Lage relativ zur Seite: als freier Rahmen übernommen (' + (tfStil ? 'Text, Lage, Grösse, einfarbige Füllung und Kontur; andere Füllungen und Linien fehlen' : 'Text, Lage und Grösse; Linien und Füllung fehlen') + ').' + (er.ketten ? ' ' + wort(er.ketten, 'Kette verknüpfter Textfelder', 'Ketten verknüpfter Textfelder') + ' als Rahmenkette übernommen.' : ''));
        if (er.kettenNicht) nicht.push(wort(er.kettenNicht, 'Kette verknüpfter Textfelder', 'Ketten verknüpfter Textfelder') + ': nicht verkettet (Glieder fehlen oder liegen nicht relativ zur Seite), die Rahmen stehen einzeln.');
        if (er.fallback) hinweise.push(wort(er.fallback, 'Textfeld', 'Textfelder') + ': Der Absatz, an dem es in Word hängt, wurde nicht gefunden. Es steht auf Seite 1.');
      } else if (tfN) nicht.push(wort(tfN, 'Textfeld', 'Textfelder') + ': nicht als freier Rahmen übernommen.');
      var tfTab = N.rahmen.reduce(function (n, r) { return n + (r.tabellen || 0); }, 0);
      if (tfTab) nicht.push(wort(tfTab, 'Tabelle', 'Tabellen') + ' in Textfeldern: nicht übernommen.');
      var tfRest = Math.max(0, z.textfelder - tfN);
      if (tfRest) nicht.push(wort(tfRest, 'Textfeld', 'Textfelder') + ': nicht als freier Rahmen übernommen (Lage nicht relativ zur Seite, in einer Tabelle oder nicht lesbar), Text darin kann fehlen.');
    } else if (z.textfelder) nicht.push(wort(z.textfelder, 'Textfeld', 'Textfelder') + ': nicht als freier Rahmen übernommen, Text darin kann fehlen.');
    if (z.formfelder) nicht.push(wort(z.formfelder, 'Formularfeld oder Inhaltssteuerelement', 'Formularfelder oder Inhaltssteuerelemente') + ' von Word (Textfeld, Kontrollkästchen, Auswahl): nur der Text darin ist übernommen, das Feld selbst fehlt. Setze es hier neu als Ausfüllfeld.');
    if (a.linksWeg) nicht.push(wort(a.linksWeg, 'Link', 'Links') + ' mit einer Adresse, die das Lernwerkzeug nicht zulässt (nur http, https und mailto): Der Text ist da, der Link fehlt.');
    if (z.aenderungen) nicht.push('Änderungsverfolgung (' + wort(z.aenderungen, 'Eintrag', 'Einträge') + '): übernommen ist der Text mit allen Änderungen angenommen, die Markierungen und gelöschter Text fehlen.');
    if (z.spalten) nicht.push('Mehrere Textspalten: der Text steht in einer Spalte.');
    if (z.formeln) nicht.push(wort(z.formeln, 'Formel', 'Formeln') + ' (Formeleditor) fehlen.');
    if (z.diagramme) nicht.push(wort(z.diagramme, 'Diagramm oder SmartArt-Grafik', 'Diagramme oder SmartArt-Grafiken') + ' fehlen.');
    if (z.formen > 0) nicht.push(wort(z.formen, 'gezeichnete Form', 'gezeichnete Formen') + ' fehlen.');
    Object.keys(a.bildFehler).forEach(function (f) {
      if (f === 'PNG' || f === 'JPEG' || f === 'JPG') nicht.push(wort(a.bildFehler[f], 'Bild', 'Bilder') + ' (' + f + ') ' + (a.bildFehler[f] === 1 ? 'ist' : 'sind') + ' beschädigt und nicht übernommen. Füge das Bild in Word neu ein.');
      else nicht.push(wort(a.bildFehler[f], 'Bild', 'Bilder') + ' im Format ' + f + ': kann der Browser nicht zeigen, nicht übernommen. Speichere es in Word als PNG oder JPEG neu ein.');
    });
    if (a.bilderInTabellen) nicht.push(wort(a.bilderInTabellen, 'Bild', 'Bilder') + ' in Tabellenzellen: nicht übernommen.');
    uebersetzeMeldungen(a.meldungen, a.stile).forEach(function (t) { nicht.push(t); });
    if (u.bilder && a.bilderOhneAlt) hinweise.push(wort(a.bilderOhneAlt, 'Bild', 'Bilder') + ' ohne Alternativtext in Word. Ergänze ihn im Dokument.');
    if (a.zuVoll.length) hinweise.push('Seite ' + a.zuVoll.map(function (n) { return n + 1; }).join(', ') + ': ein einzelner Block (z. B. eine lange Tabelle) ist höher als eine Seite. Das Werkzeug meldet dort «Seite zu voll». Eine lange Tabelle teilst du im Tabellenmenü mit «Kopfzeile wiederholen (Tabelle teilen)».');
    var allgemein = 'Immer verloren gehen: Schriftart, Schriftgrösse, Farben, Ausrichtung, Tabellenrahmen und Spaltenbreiten, Seitenränder. Es gelten die Formatvorlagen des Lernwerkzeugs.';
    if (N) {
      var vlA = N.vorlagen.absatz, vlZ = N.vorlagen.zeichen;
      if (vlA.length || vlZ.length) uebernommen.push('Formatvorlagen aus Word (nur die benutzten, samt «basiert auf» und Folgevorlage): ' + [vlA.length ? wort(vlA.length, 'Absatzvorlage', 'Absatzvorlagen') + ' (' + vlA.slice(0, 6).join(', ') + (vlA.length > 6 ? ' …' : '') + ')' : '', vlZ.length ? wort(vlZ.length, 'Zeichenvorlage', 'Zeichenvorlagen') + ' (' + vlZ.slice(0, 6).join(', ') + (vlZ.length > 6 ? ' …' : '') + ')' : ''].filter(Boolean).join(', ') + '. Übernommen sind Grösse, Fett, Kursiv, Farbe, Abstände, Zeilenabstand, Ausrichtung, Einzüge und die Umbruchregeln; die Schriftart bleibt die des Lernwerkzeugs.');
      if (N.umbrueche) uebernommen.push(wort(N.umbrueche, 'Seitenumbruch', 'Seitenumbrüche') + ' aus Word: als «Seitenumbruch davor» am folgenden Absatz übernommen.');
      if (N.direktAbweichend) uebernommen.push(wort(N.direktAbweichend, 'Absatz', 'Absätze') + ' mit eigener Umbruchregel (zum Beispiel «Nicht vom nächsten Absatz trennen») übernommen.');
      if (N.erster) uebernommen.push(N.erster);
      var nrIds = Object.keys(N.nummern || {}), pn = N.nummernPlan;
      if (nrIds.length) {
        uebernommen.push('Nummerierungen aus Word: ' + wort(nrIds.length, 'Listendefinition', 'Listendefinitionen') + ' (' + nrIds.slice(0, 5).map(function (i) { return N.nummern[i].name; }).join(', ') + (nrIds.length > 5 ? ' …' : '') + ') mit Zahlenformat, Anfangszahl und Einzügen je Ebene' + (N.nummernNeu ? '; an ' + wort(N.nummernNeu, 'Stelle', 'Stellen') + ' beginnt die Zählung neu («Neu beginnen»)' : '') + '.');
        var ap = pn ? Object.keys(pn.approx) : [];
        if (ap.length) hinweise.push('Nummernformate, die das Lernwerkzeug nicht kennt, wurden durch das nächste passende ersetzt: ' + ap.slice(0, 4).map(function (w) { return w + ' → «' + pn.approx[w] + '»'; }).join(', ') + (ap.length > 4 ? ' und weitere' : '') + '.');
        if (pn && pn.startAbw) hinweise.push(wort(pn.startAbw, 'Liste beginnt', 'Listen beginnen') + ' in Word bei einer anderen Zahl als der Anfangszahl der Definition: Hier beginnt sie bei der Anfangszahl.');
        if (pn && pn.gekappt) hinweise.push(wort(pn.gekappt, 'Listenpunkt', 'Listenpunkte') + ' tiefer als Ebene 4: als Ebene 4 übernommen.');
      }
      if (N.abschnitte) uebernommen.push(wort(N.abschnitte, 'Abschnittswechsel', 'Abschnittswechsel') + ' mit anderen Rändern, anderer Ausrichtung oder neuer Seitenzählung: als Abschnitt übernommen. Seitenzahl, Fussnoten und Abbildungen zählen in jedem Abschnitt neu.');
      if (N.abschnittUmbrueche) uebernommen.push(wort(N.abschnittUmbrueche, 'Abschnittswechsel', 'Abschnittswechsel') + ' ohne anderes Seitenformat: als Seitenumbruch übernommen (die Seitenzahlen laufen weiter).');
      if (N.abschnittFort) nicht.push(wort(N.abschnittFort, 'fortlaufender Abschnittswechsel', 'fortlaufende Abschnittswechsel') + ': nicht übernommen, der Text läuft weiter.');
      N.hinweisSeite.forEach(function (t) { hinweise.push(t); });
      hinweise.push('Die Seiten legt das Lernwerkzeug beim Öffnen selbst an (der Text fliesst durch das ganze Dokument). Die Seitenzahl kann darum von Word abweichen.');
      allgemein = 'Immer verloren gehen: direkte Formatierung (Schriftart, Schriftgrösse, Farben, Ausrichtung am einzelnen Absatz), Tabellenrahmen und Spaltenbreiten, Kopf- und Fusszeilen ab dem zweiten Abschnitt. Es gelten die Formatvorlagen aus Word und die des Lernwerkzeugs.';
    } else hinweise.push('Die Seiten wurden neu verteilt. Nur Seitenumbrüche, die in Word von Hand gesetzt waren, bleiben an derselben Stelle.');
    return { uebernommen: uebernommen, nichtUebernommen: nicht, hinweise: hinweise, allgemein: allgemein, zahlen: u };
  }

  /* ---------- X-01c: ein Textstrom (Hauptstory, Fluss an) ---------- */
  /* Grobe Schätzung, wie viele Seiten der Text braucht. Der Fluss legt höchstens 50 neue Seiten je Lauf an: bei langen Dokumenten kommen darum
     vorab so viele leere Seiten dazu, dass der Rest unter dieser Grenze bleibt. Zu viele Seiten am Ende räumt der Fluss selbst weg. */
  function seitenSchaetzung(haupt, items) {
    var mm = 0;
    items.forEach(function (b) {
      if (b.typ === 'absatz') mm += Math.max(1, Math.ceil(LW.textAus(b.html).length / (haupt.b * 0.58))) * 5.4 + 3;
      else if (b.typ === 'bild') mm += (b.b || 100) * (b.v || 0.75) + 4;
      else if (b.typ === 'tabelle') mm += (b.zeilen || []).length * 9;
      else mm += 20;
      if (b.umbruch && b.umbruch.seiteVorher) mm += haupt.h / 2;
    });
    return Math.floor(mm / haupt.h * 0.85);
  }
  function seitenVorab(d, st, items) {
    var h0 = d.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0], n = h0 ? seitenSchaetzung(h0, items) : 0;
    if (n <= 45) return 0;
    n = Math.min(n, 600);
    for (var i = 1; i < n; i++) {
      var s = LW.neueSeite(d, 'text'), h = s.rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
      s.rahmen = [h]; delete h.bloecke; h.story = st.id;
      d.seiten.push(s); st.rahmen.push(h.id);
    }
    return n;
  }
  /* Wartet, bis der Fluss die Seiten angelegt hat (kein «fluss-fertig» mehr seit 700 ms), höchstens maxMs */
  function flussAbwarten(maxMs) {
    return new Promise(function (ok) {
      var t0 = Date.now(), letzt = 0, aktiv = true;
      var abmelden = LW.an('fluss-fertig', function () { if (aktiv) letzt = Date.now(); });   // P1 (PERF-07): nach dem Warten wieder abmelden
      var iv = setInterval(function () {
        if ((letzt && Date.now() - letzt > 700) || Date.now() - t0 > maxMs) { aktiv = false; abmelden(); clearInterval(iv); ok(!!letzt); }
      }, 150);
    });
  }
  /* Freie Rahmen für die Textfelder (Lage relativ zur Seite). Gesetzt wird nach dem Fluss, damit jeder Rahmen auf der Seite seines Ankerabsatzes steht.
     Rückgabe: { gesetzt, ketten, kettenNicht, fallback } */
  function rahmenSetzen(d, rahmen, ankerBlock, st, kettenErlaubt) {
    var aus = { gesetzt: 0, ketten: 0, kettenNicht: 0, fallback: 0 }, seiteVon = {};
    if (st) LW.story.rahmenListe(d, st.id).forEach(function (x) { LW.story.anteil(d, x.rahmen).forEach(function (b) { seiteVon[b.id] = x.seite.id; }); });
    var angelegt = {};
    rahmen.forEach(function (r) {
      var sid = ankerBlock[r.k] && seiteVon[ankerBlock[r.k]], seite = null;
      d.seiten.forEach(function (s) { if (s.id === sid) seite = s; });
      if (!seite) { seite = d.seiten[0]; aus.fallback++; }
      var bl = r.inhalt && r.inhalt.length ? r.inhalt : [LW.neuerBlock('standard')];   // r = Textfeld-Plan aus Word (kein Rahmen)
      var fr = LW.neuerRahmen(Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.b * 10) / 10, Math.round(r.h * 10) / 10, bl);
      if (r.stil) fr.stil = JSON.parse(JSON.stringify(r.stil));   // Füllung und Kontur des Textfelds
      seite.rahmen.push(fr); angelegt[r.k] = fr; aus.gesetzt++;
    });
    // Ketten (linkedTxbx): nur wenn jedes Glied gesetzt ist, die Folge 0, 1, 2 … lückenlos ist und das erste den Text trägt
    var ketten = {};
    rahmen.forEach(function (r) { if (r.kette && r.kette.n !== null) (ketten[r.kette.n] = ketten[r.kette.n] || []).push(r); });
    Object.keys(ketten).forEach(function (n) {
      var l = ketten[n].slice().sort(function (a, b) { return a.kette.seq - b.kette.seq; });
      if (l.length < 2) return;
      var sicher = kettenErlaubt && l.every(function (r, i) { return r.kette.seq === i && angelegt[r.k]; }) && l[0].inhalt;
      if (!sicher) { aus.kettenNicht++; return; }
      try { for (var i = 0; i + 1 < l.length; i++) LW.story.verketten(d, angelegt[l[i].k].id, angelegt[l[i + 1].k].id); aus.ketten++; }
      catch (e) { console.error('LW Word-Import: Kette', e); aus.kettenNicht++; }
    });
    return aus;
  }
  /* Frei platzierte Bilder aus Word: Medien in die Ablage (Dokument docId), danach je Bild ein freier Bildrahmen (bilderSetzen). Ein Bild, das sich nicht lesen
     lässt (zum Beispiel EMF), fehlt und wird im Bericht gezählt. */
  function bildMedienAnlegen(zip, docId, ctx) {
    var liste = zip.plan && zip.plan.bilder ? zip.plan.bilder : [], kette = Promise.resolve();
    liste.forEach(function (b) {
      kette = kette.then(function () {
        if (!b.ok || !b.bytes) return null;
        var mime = /\.jpe?g$/i.test(b.pfad) ? 'image/jpeg' : /\.svg$/i.test(b.pfad) ? 'image/svg+xml' : /\.gif$/i.test(b.pfad) ? 'image/gif' : /\.bmp$/i.test(b.pfad) ? 'image/bmp' : /\.png$/i.test(b.pfad) ? 'image/png' : 'application/octet-stream';
        return LW.medien.ausBytes(b.bytes, mime, 'word-bild').then(function (med) { return LW.medien.speichere(med, docId); }).then(function (med) { b.medium = med; }, function () { b.medium = null; });
      });
    });
    return kette.then(function () { ctx.bilderFrei = liste.filter(function (b) { return b.medium; }).length; ctx.bilderFehl = liste.length - ctx.bilderFrei; });
  }
  function bilderSetzen(d, bilder, ankerBlock, st) {
    var seiteVon = {}, n = 0;
    if (st) LW.story.rahmenListe(d, st.id).forEach(function (x) { LW.story.anteil(d, x.rahmen).forEach(function (b) { seiteVon[b.id] = x.seite.id; }); });
    bilder.forEach(function (r) {
      if (!r.medium) return;
      var sid = ankerBlock['b' + r.k] && seiteVon[ankerBlock['b' + r.k]], seite = null;
      d.seiten.forEach(function (s) { if (s.id === sid) seite = s; });
      if (!seite) seite = d.seiten[0];
      var fr = LW.neuerBildrahmen(r.medium, Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.b * 10) / 10);
      fr.h = Math.round(r.h * 10) / 10;
      if (r.alt) fr.alt = r.alt.slice(0, 1000);
      seite.rahmen.push(fr); n++;
    });
    return n;
  }
  /* Letzter Schritt im neuen Weg: Vorlagen, Umbruchregeln, Hauptstory, Speichern, Öffnen, Textfelder */
  function neuAbschluss(d, fertig, zip, ctx, mm, opt) {
    var benutztP = {}, plan = zip.plan, rahmen = plan ? plan.rahmen.filter(function (r) { return r.ok; }) : [], bilder = plan && plan.bilder ? plan.bilder.filter(function (b) { return b.medium; }) : [];
    fertig.forEach(function (b) { if (b.typ === 'absatz') benutztP[b.vorlage] = 1; });
    rahmen.forEach(function (r) {
      r.inhalt = r.absaetze.map(function (a) { benutztP[a.ziel] = 1; return LW.neuerBlock(a.ziel, a.html); });
    });
    var benutztZ = Object.assign({}, ctx.benutztZ, zip.rahmenZeichen);
    var vl = zip.stile ? vorlagenBauen(d, zip.stile, benutztP, benutztZ) : { absatz: [], zeichen: [] };
    // direkte Umbruchregeln am Absatz: nur was von der Vorlage abweicht (sonst zählte der Absatz als «abweichend»)
    fertig.forEach(function (b) {
      var dr = ctx.direkt[b.id];
      if (!dr || b.typ !== 'absatz') return;
      var w = LW.umbruch(d, b), u = {};
      if (dr.kn !== undefined && dr.kn !== w.keepNext) u.keepNext = dr.kn;
      if (dr.kl !== undefined && dr.kl !== w.keepLines) u.keepLines = dr.kl;
      if (Object.keys(u).length) { b.umbruch = Object.assign({}, b.umbruch, u); ctx.direktAbweichend++; }
    });
    // Seitenformat und Ränder des ersten Abschnitts
    var s0 = plan && plan.abschnitte[0], hinweisSeite = [], erster = '', adoptR = false;
    if (s0) {
      if (s0.quer) d.format = { b: Math.max(d.format.b, d.format.h), h: Math.min(d.format.b, d.format.h) };
      if (s0.raender && s0.raender.l + s0.raender.r < d.format.b - 40 && s0.raender.o + s0.raender.u < d.format.h - 40) { if (JSON.stringify(s0.raender) !== JSON.stringify(d.raender)) { d.raender = JSON.parse(JSON.stringify(s0.raender)); adoptR = true; } }
      else if (s0.raender) hinweisSeite.push('Die Seitenränder des ersten Abschnitts sind ungewöhnlich gross: Es bleiben die Standardränder.');
      if (s0.b && s0.h && Math.abs(Math.min(s0.b, s0.h) - 210) > 3 || s0.b && s0.h && Math.abs(Math.max(s0.b, s0.h) - 297) > 3) hinweisSeite.push('Die Seitengrösse in Word ist nicht A4 (' + Math.round(s0.b) + ' × ' + Math.round(s0.h) + ' mm): Das Dokument hier ist A4.');
      if (LW.raenderAnwenden) LW.raenderAnwenden(d);
      if (adoptR || s0.quer) erster = 'Seitenränder' + (adoptR ? ' (oben ' + d.raender.o + ', rechts ' + d.raender.r + ', unten ' + d.raender.u + ', links ' + d.raender.l + ' mm)' : '') + (s0.quer ? ' und Querformat' : '') + ' des ersten Abschnitts übernommen.';
    }
    if (Object.keys(ctx.nrDefs).length) {   // Teil 2 (M2-E): Listen-Definitionen aus numbering.xml
      d.nummerierungen = {};
      Object.keys(ctx.nrDefs).forEach(function (id) { var n = LW.normNummerierung ? LW.normNummerierung(ctx.nrDefs[id], id) : ctx.nrDefs[id]; if (n) d.nummerierungen[id] = n; });
      fertig.forEach(function (b) { if (b.typ === 'absatz' && b.liste && b.liste.def && !d.nummerierungen[b.liste.def]) delete b.liste.def; });
    }
    try { LW.story.hauptstoryBilden(d); }
    catch (e) { console.error('LW Word-Import', e); throw fehler('Das Dokument konnte nicht als fortlaufender Text angelegt werden.'); }
    var st = LW.story.hauptstory(d);
    st.bloecke = fertig;
    var vorab = seitenVorab(d, st, fertig);
    LW.story.ansichtAnbringen(d);
    if (zip.kopfzeile) d.kopfzeile = zip.kopfzeile;
    if (zip.fusszeile) d.fusszeile = zip.fusszeile;
    var z = { seiten: 0, absaetze: 0, ueberschriften: 0, listenpunkte: 0, tabellen: 0, bilder: 0, noten: ctx.noten };
    fertig.forEach(function (b) {
      if (b.typ === 'tabelle') z.tabellen++;
      else if (b.typ === 'bild') z.bilder++;
      else if (b.typ === 'absatz') {
        z.absaetze++;
        if (b.liste) z.listenpunkte++;
        var vv = d.vorlagen[b.vorlage]; if (vv && vv.ebene > 0 || b.vorlage === 'titel') z.ueberschriften++;
      }
    });
    var ber = { neu: true, vorlagen: vl, umbrueche: ctx.umbrueche, abschnitte: ctx.abschnitte, abschnittUmbrueche: ctx.abschnittUmbrueche, abschnittFort: plan ? plan.plan.filter(function (p) { return p && p.art === 'fort'; }).length : 0,
      direktAbweichend: ctx.direktAbweichend, nummern: ctx.nrDefs, nummernNeu: ctx.nrNeu, nummernPlan: plan && plan.listen, hinweisSeite: hinweisSeite, erster: erster, vorab: vorab, rahmen: rahmen, ergebnis: null, bilderFrei: 0, bilderFehl: ctx.bilderFehl || 0 };
    function bericht() {
      return berichtBauen({ titel: d.titel, zahlen: z, zip: zip, meldungen: mm.messages || [], bildFehler: ctx.bildFehler, linksWeg: ctx.linksWeg || 0, bilderInTabellen: ctx.bilderInTabellen,
        bilderOhneAlt: ctx.bilderOhneAlt, zuVoll: [], endnoten: ctx.endnoten, notenOhneZiffer: ctx.notenOhneZiffer, verzeichnisse: ctx.verzeichnisse,
        beschriftungen: ctx.beschriftungen, ankerGut: ctx.ankerGut, ankerWeg: ctx.ankerWeg, neu: ber, stile: zip.stile });
    }
    var offen = opt.oeffnen !== false;
    if (rahmen.length && !offen) ber.ergebnis = rahmenSetzen(d, rahmen, ctx.ankerBlock, null, true);   // ohne Öffnen gibt es keinen Fluss: alle Rahmen auf die erste Seite
    if (bilder.length && !offen) ber.bilderFrei = bilderSetzen(d, bilder, ctx.ankerBlock, null);
    return LW.ablage.speichern(d).then(function () {
      if (!offen) return null;
      return LW.oeffne(d.id);
    }).then(function () {
      if (!offen || !(rahmen.length || bilder.length) || !LW.zustand.doc || LW.zustand.doc.id !== d.id) return null;
      return flussAbwarten(20000).then(function () {
        var dd = LW.zustand.doc, st2 = dd && LW.story.hauptstory(dd);
        if (!dd || dd.id !== d.id) return;
        var erg = null;
        LW.aendern('Textfelder aus Word', function (x) {
          var hs = LW.story.hauptstory(x);
          if (rahmen.length) erg = rahmenSetzen(x, rahmen, ctx.ankerBlock, hs, true);
          if (bilder.length) ber.bilderFrei = bilderSetzen(x, bilder, ctx.ankerBlock, hs);
        });
        ber.ergebnis = erg || { gesetzt: 0, ketten: 0, kettenNicht: 0, fallback: 0 };
      });
    }).then(function () { return { docId: d.id, bericht: bericht() }; }, function (e) {
      return LW.ablage.loeschen(d.id).catch(function () {}).then(function () { console.error('LW Word-Import', e); throw (e && e.klar ? e : fehler(LW.fehlerText ? LW.fehlerText(e, 'Das Dokument konnte nicht gespeichert werden') : 'Das Dokument konnte nicht gespeichert werden. Versuche es noch einmal.')); });
    });
  }

  /* ---------- 6. Hauptweg ---------- */
  function titelAusName(name) {
    var t = String(name || '').replace(/^.*[\\/]/, '').replace(/\.docx$/i, '').replace(/[_]+/g, ' ').trim();
    return t || 'Word-Dokument';
  }

  W.ausBytes = function (daten, dateiname, opt) {
    opt = opt || {};
    var bytes;
    try {
      bytes = daten instanceof Uint8Array ? daten : new Uint8Array(daten);
      pruefeKopf(bytes);
    } catch (e) { return Promise.reject(e); }
    var zip, mm;
    return untersuche(bytes).then(function (info) { zip = info; return umwandeln(info.neueBytes || bytes, info.stile); }).then(function (res) {
      mm = res;
      var tot = new DOMParser().parseFromString('<!DOCTYPE html><html><body>' + res.value + '</body></html>', 'text/html');
      var ctx = { noteNr: {}, noteFid: {}, notenListen: [], fussnoten: {}, tabellen: 0, bilderInTabellen: 0, bilder: 0, bilderOhneAlt: 0, medien: {}, bildFehler: {},
        noten: 0, endnoten: 0, notenOhneZiffer: 0, verzeichnisse: 0, beschriftungen: 0, ankerZiel: {}, offeneAnker: null, ankerGut: 0, ankerWeg: 0,
        neu: !W.alt && !!zip.stile, stile: zip.stile, plan: zip.plan, benutztZ: {}, pend: { seiteVorher: false, kn: undefined, kl: undefined, abschnitt: null, rahmen: [] }, direkt: {}, ankerBlock: {},
        umbrueche: 0, abschnitte: 0, abschnittUmbrueche: 0, direktAbweichend: 0, vor: null, nrIds: {}, nrDefs: {}, nrNeu: 0 };
      var items = [];
      Array.prototype.forEach.call(tot.body.children, function (k) { blockBauen(k, items, ctx); });
      // Titel eines Inhaltsverzeichnisses ohne Verzeichnis dahinter: gewöhnlicher Absatz
      items = items.map(function (it) { return it.typ === 'toc-titel' ? (it.text ? LW.neuerBlock('standard', LW.esc(it.text)) : null) : it; }).filter(Boolean);
      notenSammeln(ctx);
      ankerAufloesen(items, ctx);
      if (!items.length && ctx.neu && ctx.plan && (ctx.plan.rahmen.some(function (r) { return r.ok && r.inhalt; }) || (ctx.plan.bilder || []).length)) items.push(LW.neuerBlock('standard', ''));   // nur Textfelder oder freie Bilder: ein leerer Absatz hält sie
      if (!items.length) throw fehler('Das Dokument ist leer: Es enthält weder Text noch Tabellen noch Bilder.');
      var d = LW.neuesDokument(titelAusName(dateiname), 'dokument');
      if (Object.keys(ctx.fussnoten).length) d.fussnoten = ctx.fussnoten;
      var fertigNeu = null;
      return bilderEinsetzen(items, d.id, ctx).then(function (fertig) {
        fertigNeu = fertig;
        if (!fertig.some(function (x) { return x.typ !== 'umbruch'; })) throw fehler('Das Dokument enthält nur Bilder, die der Browser nicht lesen kann. Es wurde nichts übernommen.');
        if (ctx.neu) return bildMedienAnlegen(zip, d.id, ctx).then(function () { return { neu: true }; });
        return verteilen(d, fertig).then(function (v) {
          if (!fertig.some(function (x) { return x.typ === 'verzeichnis'; })) return v;
          // Mit Verzeichnis: ein zweites Mal verteilen, wenn die Überschriften im Dokument stehen (das Verzeichnis zeigt dann seine volle Länge)
          d.seiten = v.seiten.map(function (bl) { var s = LW.neueSeite(d, 'text'); s.rahmen[0].bloecke = bl; return s; });
          if (LW.dossier.vergiss) LW.dossier.vergiss();
          return verteilen(d, fertig);
        });
      }).then(function (v) {
        if (v && v.neu) return neuAbschluss(d, fertigNeu, zip, ctx, mm, opt);
        if (LW.dossier.vergiss) LW.dossier.vergiss();
        if (zip.kopfzeile) d.kopfzeile = zip.kopfzeile;
        if (zip.fusszeile) d.fusszeile = zip.fusszeile;
        if (!v.seiten.length) throw fehler('Das Dokument ist leer: Es enthält weder Text noch Tabellen noch Bilder.');
        d.seiten = v.seiten.map(function (bl) { var s = LW.neueSeite(d, 'text'); s.rahmen[0].bloecke = bl; return s; });
        var z = { seiten: d.seiten.length, absaetze: 0, ueberschriften: 0, listenpunkte: 0, tabellen: 0, bilder: 0, noten: ctx.noten };
        d.seiten.forEach(function (s) { LW.rahmenBloecke(s.rahmen[0], d).forEach(function (b) {
          if (b.typ === 'tabelle') z.tabellen++;
          else if (b.typ === 'bild') z.bilder++;
          else if (b.typ === 'absatz') {
            z.absaetze++;
            if (b.liste) z.listenpunkte++;
            var vl = d.vorlagen[b.vorlage]; if (vl && vl.ebene > 0 || b.vorlage === 'titel') z.ueberschriften++;
          }
        }); });
        var bericht = berichtBauen({ titel: d.titel, zahlen: z, zip: zip, meldungen: mm.messages || [], bildFehler: ctx.bildFehler, linksWeg: ctx.linksWeg || 0, bilderInTabellen: ctx.bilderInTabellen,
          bilderOhneAlt: ctx.bilderOhneAlt, zuVoll: v.zuVoll, endnoten: ctx.endnoten, notenOhneZiffer: ctx.notenOhneZiffer, verzeichnisse: ctx.verzeichnisse,
          beschriftungen: ctx.beschriftungen, ankerGut: ctx.ankerGut, ankerWeg: ctx.ankerWeg });
        return LW.ablage.speichern(d).then(function () {
          if (opt.oeffnen === false) return null;
          return LW.oeffne(d.id);
        }).then(function () { return { docId: d.id, bericht: bericht }; }, function (e) {
          return LW.ablage.loeschen(d.id).catch(function () {}).then(function () { console.error('LW Word-Import', e); throw fehler(LW.fehlerText ? LW.fehlerText(e, 'Das Dokument konnte nicht gespeichert werden') : 'Das Dokument konnte nicht gespeichert werden. Versuche es noch einmal.'); });
        });
      }, function (e) {
        return LW.ablage.loeschen(d.id).catch(function () {}).then(function () { throw e; });
      });
    });
  };

  W._t = { dokumentPlan: dokumentPlan, absatzLeer: absatzLeer, nummerierungLesen: nummerierungLesen, listenPlanen: listenPlanen, formatAus: formatAus, ebeneAus: ebeneAus, istStandardListe: istStandardListe, slug: slug, stileZuordnen: stileZuordnen, vorlagenBauen: vorlagenBauen, seitenSchaetzung: seitenSchaetzung, relsLesen: relsLesen, bildPfad: bildPfad, bildMedienAnlegen: bildMedienAnlegen, bilderSetzen: bilderSetzen };   // für material-bau/werkzeug/test-word-import.js

  /* ---------- 7. Oberfläche ---------- */
  function zeigeBericht(r, name) {
    function liste(l) { return el('ul', { class: 'lw-text-leise' }, l.map(function (t) { return el('li', { text: t }); })); }
    var teile = [el('h3', { text: 'Übernommen' }), liste(r.uebernommen)];
    teile.push(el('h3', { text: 'Nicht übernommen' }));
    if (r.nichtUebernommen.length) teile.push(liste(r.nichtUebernommen));
    teile.push(el('p', { class: 'lw-text-leise', text: r.allgemein }));
    teile.push(el('h3', { text: 'Gut zu wissen' }));
    teile.push(liste(r.hinweise));
    ui.dialog({ titel: 'Word-Datei übernommen', breite: 560, inhalt: el('div', { class: 'lw-feldgruppe lw-wi-bericht', data: { datei: name } }, teile),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
  }
  /* U1c: eine Datei übernehmen (Rumpf des früheren change-Handlers). Aufruf aus dem Wähler unten und aus LW.importDatei (16-rahmen.js). */
  function nimmDatei(f) {
    if (!f) return;
    if (f.size > MAX_BYTES) { ui.toast('Die Datei ist zu gross (über 40 MB). Es wurde nichts verändert.', 'fehler'); return; }
    var lauf = function () {
      var fort = ui.fortschritt ? ui.fortschritt('Word-Datei wird gelesen …') : null;
      if (!fort) ui.toast('Word-Datei wird gelesen …', 'hinweis');
      return f.arrayBuffer().then(function (ab) { return W.ausBytes(new Uint8Array(ab), f.name); }).then(function (r) {
        if (fort) fort.fertig('Word-Datei übernommen: ' + f.name, 'ok');
        zeigeBericht(r.bericht, f.name);
      }).catch(function (e) {
        console.error('LW Word-Import', e);
        if (e && e.klar && e.message) {
          var t = e.message + ' Es wurde nichts verändert.';
          if (fort) fort.fertig(t, 'fehler'); else ui.toast(t, 'fehler');
          return;
        }
        var was = 'Die Datei konnte nicht gelesen werden, es wurde nichts verändert';
        if (fort) fort.fehler(was, e);
        else if (ui.fehler) ui.fehler(was, e);
        else ui.toast(was + '. Versuche es noch einmal.', 'fehler');
      });
    };
    if (LW.einmal) LW.einmal('import.docx', 'Das Übernehmen der Word-Datei', lauf); else lauf();
  }
  W.nimmDatei = nimmDatei;
  function waehle() {
    var eingabe = el('input', { type: 'file', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    eingabe.addEventListener('change', function () { nimmDatei(eingabe.files && eingabe.files[0]); });
    eingabe.click();
    return true;
  }
  LW.befehl('import.docx', { titel: 'Word-Datei übernehmen', funktion: 'W36', ausfuehren: waehle });
  LW.funktionEcht('W36', 'import.docx');
})();

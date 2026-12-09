/* == 59-lp-export.js: Lernpfad-Dokumente in Word, PowerPoint, Suche und Sprachprüfung (Paket E) ==
   Spezifikation: docs/LERNPFAD-SPEZ.md («LW-Modell eines Lernpfad-Dokuments»). Blöcke { typ:'lp', art, props } tragen Studio-Text
   ({ absaetze: [{ laeufe: [{ text, marken }] }] }); die Exporte und die Textsuche kennen nur Werkzeug-Blöcke.
   LW.lpExport.flach(doc)           -> Kopie, in der jeder lp-Block zu gewöhnlichen Blöcken (absatz, tabelle, bild, kasten, verzeichnis) wurde
   LW.lpExport.htmlStellen(block)   -> [{ html, setze(neu) }] für lp-Blöcke (Suchen, Ersetzen, Zählen, Sprache); schreibt in props zurück
   LW.lpExport.stelleRef(stelle)    -> Objekt mit Eigenschaft html (lesen und schreiben) für Code, der ein Objekt mit .html erwartet
   LW.lpExport.vorwaermen(doc)      -> Promise: liest die Bildmasse (Medien sind roh gespeichert); danach stimmt das Seitenverhältnis in flach()
   Word und PowerPoint: flach() ist am Anfang von LW.docxExport.erzeuge und LW.pptx.erzeuge eingehängt; zusätzlich umhüllt dieses Modul beide
   Funktionen, damit vorher die Bildmasse gelesen wird (nur bei Lernpfad-Dokumenten). */
(function () {
  'use strict';
  var LW = window.LW;
  var X = LW.lpExport = {};
  X.masse = {};   // medienId -> Höhe/Breite

  /* ---------- Hilfen ---------- */
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function istText(w) { return !!w && typeof w === 'object' && Array.isArray(w.absaetze); }
  function istTextLauf(l) { return !!l && typeof l.text === 'string' && !('symbol' in l) && !('verweis' in l) && !('feld' in l) && !('nummer' in l); }
  /* Ergebnis je HTML-Text gemerkt (reine Funktion des Textes): die Durchläufe über alle Blöcke fragen bei jeder Änderung dieselben Absätze wieder */
  var textMerk = Object.create(null), textMerkN = 0;
  function nurText(html) {
    var h = String(html == null ? '' : html), r = textMerk[h];
    if (r !== undefined) return r;
    var t = document.createElement('template'); t.innerHTML = h.replace(/<br\s*\/?>/gi, ' ');
    r = (t.content.textContent || '').replace(/\s+/g, ' ').trim();
    if (h.length < 4000) {
      if (textMerkN > 20000) { textMerk = Object.create(null); textMerkN = 0; }
      textMerk[h] = r; textMerkN++;
    }
    return r;
  }
  function artDaten(id) { var a = LW.kastenDaten && LW.kastenDaten.arten || []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function hatTitel(id) { var a = artDaten(id), l = a && a.teile && a.teile.liste; return l === 'kacheln' || l === 'agenda' || l === 'skala' || l === 'felder'; }
  function hatListe(id) { var a = artDaten(id); return !!(a && a.teile && a.teile.liste); }

  /* ---------- Rechnen: Seitenzahlen und Nummern (wie web/kern/ableiten.js, vereinfacht) ---------- */
  function rechne(doc) {
    var k = { nr: {}, einh: {} }, zaehler = { wissen: 0, loesung: 0 }, auftrag = {}, letzte = { wissen: null, loesung: null }, letzterAuftrag = {};
    (doc.seiten || []).forEach(function (s, i) {
      var lp = s.lp || {}, id = lp.id || s.id;
      k.nr[id] = i + 1; k.nr[s.id] = i + 1;
      var z = lp.zaehlt;
      if (z !== 'auftrag' && z !== 'wissen' && z !== 'loesung') return;
      var zone = lp.zone == null ? null : lp.zone, vorige = z === 'auftrag' ? letzterAuftrag[zone] : letzte[z], e;
      if (lp.fortsetzung === true && vorige) e = { zaehlung: z, nummer: vorige.nummer };
      else if (z === 'auftrag') { auftrag[zone] = (auftrag[zone] || 0) + 1; e = { zaehlung: z, nummer: auftrag[zone] }; }
      else { zaehler[z] += 1; e = { zaehlung: z, nummer: zaehler[z] }; }
      k.einh[id] = e;
      if (z === 'auftrag') letzterAuftrag[zone] = e; else letzte[z] = e;
    });
    (doc.seiten || []).forEach(function (s) {
      var lp = s.lp || {}, id = lp.id || s.id;
      if (k.einh[id] || lp.zu == null || !k.einh[lp.zu]) return;
      k.einh[id] = { zaehlung: k.einh[lp.zu].zaehlung, nummer: k.einh[lp.zu].nummer };
    });
    return k;
  }
  var KUERZEL = { auftrag: 'A', wissen: 'W', loesung: 'L' };
  function verweisText(v, k) {
    var von = k.nr[v && v.seite], bis = v && v.bis != null ? k.nr[v.bis] : von;
    if (von == null || bis == null) return '?';
    return von === bis ? String(von) : von + '–' + bis;
  }
  function nummerText(n, k) {
    var e = k.einh[(n && n.seite) || k.seiteId];
    if (!e || !isFinite(e.nummer)) return '?';
    return n.form === 'ordnung' ? e.nummer + '.' : n.form === 'zahl' ? String(e.nummer) : (KUERZEL[e.zaehlung] || '') + e.nummer;
  }

  /* ---------- Studio-Text -> Inline-HTML ---------- */
  function laufHtml(l, k) {
    if (istTextLauf(l)) {
      var t = esc(l.text).replace(/\n/g, '<br>'), m = l.marken || {};
      /* X-04b: Textmarker und Direktformat (M-04/M-06) wie im Werkzeug auszeichnen (mark[data-farbe], span[data-fmt]),
         damit Word und PowerPoint sie übernehmen. Werte werden geprüft; LW.saeubern prüft sie im Export nochmals. */
      if (m.marker && LW.MARKERFARBEN && LW.MARKERFARBEN.indexOf(m.marker) >= 0) t = '<mark data-farbe="' + m.marker + '">' + t + '</mark>';
      if (m.unterstrichen) t = '<u>' + t + '</u>';
      if (m.kursiv) t = '<i>' + t + '</i>';
      if (m.fett) t = '<b>' + t + '</b>';
      var st = [];
      if (typeof m.schrift === 'string' && m.schrift) st.push('font-family:' + (LW.schriftCss ? LW.schriftCss(m.schrift) : m.schrift).replace(/"/g, "'"));
      if (+m.groesse > 0) st.push('font-size:' + (+m.groesse) + 'pt');
      if (/^#[0-9a-fA-F]{6}$/.test(m.farbe || '')) st.push('color:' + m.farbe);
      if (st.length) t = '<span data-fmt="1" style="' + esc(st.join(';')).replace(/"/g, '&quot;') + '">' + t + '</span>';
      return t;
    }
    if (l && l.verweis) return esc(verweisText(l.verweis, k));
    if (l && l.nummer) return esc(nummerText(l.nummer, k));
    return '';   // Symbol, Feld: kein Text
  }
  function absatzHtml(a, k) { return ((a && a.laeufe) || []).map(function (l) { return laufHtml(l, k); }).join(''); }
  function textListe(t, k) {
    if (typeof t === 'string') return t ? [esc(t).replace(/\n/g, '<br>')] : [];
    if (!istText(t)) return [];
    return t.absaetze.map(function (a) { return absatzHtml(a, k); }).filter(function (h) { return nurText(h); });
  }
  function textHtml(t, k) { return textListe(t, k).join('<br>'); }
  function plain(t, k) { return nurText(textHtml(t, k)); }

  /* ---------- html_legacy: HTML des Generators in Absätze ---------- */
  var BLOCK = { DIV: 1, P: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, UL: 1, OL: 1, LI: 1, DL: 1, DT: 1, DD: 1, LABEL: 1, TABLE: 1, TR: 1, TD: 1, TH: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, BLOCKQUOTE: 1 };
  var UEBER = { H1: 'u1', H2: 'u2', H3: 'u3', H4: 'u3', H5: 'u3', H6: 'u3' };
  function legacyAbsaetze(html) {
    var t = document.createElement('template'); t.innerHTML = String(html || '');
    var out = [], cur = '', vorlage = 'standard', liste = null;
    function leer() { return !nurText(cur); }
    function flush() {
      if (!leer()) out.push({ html: cur.replace(/^(\s|<br>)+|(\s|<br>)+$/g, ''), vorlage: vorlage, liste: liste });
      cur = '';
    }
    function geh(n, inLi) {
      if (n.nodeType === 3) { cur += esc(n.nodeValue.replace(/\s+/g, ' ')); return; }
      if (n.nodeType !== 1) return;
      var tag = n.nodeName.toUpperCase(), tl = tag.toLowerCase();
      if (/^(SCRIPT|STYLE|IMG|INPUT|TEXTAREA|PATH|CIRCLE|RECT|ELLIPSE|DEFS|STOP|LINEARGRADIENT|MARKER)$/.test(tag)) return;
      if (tag === 'SVG') {
        flush();
        Array.prototype.forEach.call(n.querySelectorAll('text'), function (x) { cur = esc((x.textContent || '').replace(/\s+/g, ' ')); flush(); });
        return;
      }
      if (tag === 'BR') { cur += '<br>'; return; }
      if (BLOCK[tag] || (tag === 'A' && ((n.previousElementSibling && n.previousElementSibling.nodeName === 'A') || (n.nextElementSibling && n.nextElementSibling.nodeName === 'A')))) {   // Linklisten (Inhaltsverzeichnis) Zeile für Zeile
        flush();
        var vo = vorlage, li = liste;
        if (UEBER[tag]) vorlage = UEBER[tag];
        if (tag === 'LI') liste = { art: 'punkt', ebene: 0 };
        Array.prototype.forEach.call(n.childNodes, function (c) { geh(c, inLi || tag === 'LI'); });
        flush(); vorlage = vo; liste = li;
        return;
      }
      if (/^(SPAN|SMALL|B|STRONG|I|EM|Q)$/.test(tag) && !/(\s|<br>)$/.test(cur) && nurText(cur) && n.previousSibling &&
          (n.previousSibling.nodeType === 1 || /^[A-ZÄÖÜ0-9«]/.test(n.textContent || ''))) cur += ' ';   // Kacheln aus span, Vorspann und Text: nicht zusammenkleben
      var auf = tl === 'b' || tl === 'strong' ? 'b' : tl === 'i' || tl === 'em' ? 'i' : tl === 'u' ? 'u' : '';
      if (auf) cur += '<' + auf + '>';
      Array.prototype.forEach.call(n.childNodes, function (c) { geh(c, inLi); });
      if (auf) cur += '</' + auf + '>';
      if (/^(SPAN|SMALL|B|STRONG|I|EM|U|Q)$/.test(tag) && n.nextSibling && n.nextSibling.nodeType === 3 && /^[A-ZÄÖÜ0-9]/.test(n.nextSibling.nodeValue) && /[\wäöüÄÖÜß]$/.test(n.textContent || '')) cur += ' ';   // fetter Vorspann direkt vor dem Text
    }
    Array.prototype.forEach.call(t.content.childNodes, function (c) { geh(c, false); });
    flush();
    return out;
  }

  /* ---------- Bausteine bauen ---------- */
  function Bauer(blk, doc, k) {
    var n = 0, aus = [];
    function id() { n += 1; return n === 1 ? blk.id : blk.id + '-' + n; }
    function mit(b) { if (blk.fassung) b.fassung = blk.fassung; aus.push(b); return b; }
    return {
      aus: aus,
      absatz: function (html, vorlage, liste) {
        html = LW.saeubern(html);
        if (!nurText(html)) return null;
        return mit({ id: id(), typ: 'absatz', vorlage: vorlage || 'standard', html: html, liste: liste || null, ausrichtung: null });
      },
      kasten: function (art, o) {
        o = o || {};
        var b = { id: id(), typ: 'kasten', art: art, text: o.text || '' };
        if (hatListe(art)) b.eintraege = o.eintraege || [];
        var a = artDaten(art);
        if (o.titel && nurText(o.titel) && (!a || nurText(o.titel) !== a.beschriftung)) b.titel = nurText(o.titel);
        if (o.loesung) b.loesung = o.loesung;
        return mit(b);
      },
      tabelle: function (zeilen, kopf) {
        var sp = 0; zeilen.forEach(function (z) { sp = Math.max(sp, z.length); });
        if (!sp) return null;
        var sps = []; for (var c = 0; c < sp; c++) sps.push(1);
        zeilen.forEach(function (z) { while (z.length < sp) z.push({ html: '', cs: 1, rs: 1 }); });
        return mit({ id: id(), typ: 'tabelle', kopfzeilen: kopf ? 1 : 0, spalten: sps, zeilen: zeilen });
      },
      bild: function (props) {
        var asset = props.bild && props.bild.asset, mid = asset && doc.lernpfad && doc.lernpfad.medien && doc.lernpfad.medien[asset], alt = String(props.alt || '');
        if (!mid) return alt ? this.absatz('<i>[Bild: ' + esc(alt) + ']</i>') : null;
        return mit({ id: id(), typ: 'bild', medienId: mid, alt: alt, dekorativ: alt === '', b: 150, v: X.masse[mid] || 0, ausrichtung: null });
      },
      verz: function (ebenen) { return mit({ id: id(), typ: 'verzeichnis', art: 'inhalt', titel: 'Inhaltsverzeichnis', ebenen: Math.min(3, Math.max(1, ebenen || 2)) }); }
    };
  }
  /* Eintrag je nach Liste mit eigener Überschrift oder mit fettem Vorspann */
  function eintrag(art, titel, text) {
    titel = nurText(titel);
    if (hatTitel(art)) return { titel: titel, text: text || '' };
    return { titel: '', text: (titel ? '<b>' + esc(titel) + '</b>' + (nurText(text) ? ' ' : '') : '') + (text || '') };
  }
  function beschr(p, name, k) { var b = p.beschriftungen && p.beschriftungen[name]; return b ? plain(b, k) : ''; }
  function zelle(html) { return { html: LW.saeubern(html || ''), cs: 1, rs: 1 }; }

  /* Wandelt einen lp-Block in eine Liste gewöhnlicher Blöcke */
  var ARTEN = {
    heading: function (B, p, k) {
      B.absatz(textHtml(p.ueber, k));
      B.absatz(textHtml(p.text, k), p.ebene >= 1 && p.ebene <= 3 ? 'u' + p.ebene : 'u3');
      B.absatz(textHtml(p.zusatz, k)); B.absatz(textHtml(p.datum, k));
    },
    paragraph: function (B, p, k) {
      B.absatz(textHtml(p.lead, k));
      var t = textHtml(p.text, k), v = textHtml(p.titel, k);
      B.absatz((v ? '<b>' + v + '</b>' + (nurText(t) ? ' ' : '') : '') + t);
    },
    textbox: function (B, p, k) { textListe(p.text, k).forEach(function (h) { B.absatz(h); }); },
    table: function (B, p, k) {
      var z = (p.zeilen || []).map(function (r) {
        return (r.zellen || []).map(function (c) {
          var h = textHtml(c.text, k), u = textHtml(c.unterzeile, k);
          return zelle(h + (h && u ? '<br>' : '') + u);
        });
      });
      B.tabelle(z, (p.kopfzeilen || 0) > 0);
    },
    ticktable: function (B, p, k) {
      var kopf = (p.kopf || []).map(function (t) { return zelle(textHtml(t, k)); }), z = [];
      if (kopf.length) z.push(kopf);
      (p.zeilen || []).forEach(function (r) {
        var row = [zelle(textHtml(r.text, k))];
        (r.felder || []).forEach(function () { row.push(zelle('☐')); });
        z.push(row);
      });
      B.tabelle(z, kopf.length > 0);
    },
    image: function (B, p) { B.bild(p); },
    merken: function (B, p, k) { B.kasten('merken', { text: textHtml(p.text, k), titel: beschr(p, 'merken', k) }); },
    kq: function (B, p, k) { B.kasten('kq', { text: textHtml(p.text, k), titel: beschr(p, 'kernfrage', k) }); },
    goto: function (B, p, k) { B.kasten('goto', { text: textHtml(p.text, k) }); },
    keyline: function (B, p, k) {
      var q = textHtml(p.quelle, k);
      B.kasten('keyline', { text: textHtml(p.text, k) + (q ? '<br>' + q : '') });
    },
    src: function (B, p, k) { B.kasten('src', { text: textHtml(p.text, k) }); },
    kopf: function (B, p, k) { B.kasten('kopf', { text: textHtml(p.text, k) }); },
    notes: function (B, p, k) { B.kasten('notes', { text: '', titel: plain(p.beschriftung, k) }); },
    agenda: function (B, p, k) {
      B.kasten('agenda', { eintraege: (p.punkte || []).map(function (pt) {
        var t = textHtml(pt.text, k), lab = pt.zustand ? beschr(p, pt.zustand, k) : '';
        if (lab) t = '<i>' + esc(lab) + '</i>' + (t ? '<br>' : '') + t;
        (pt.unterpunkte || []).forEach(function (u) { var h = textHtml(u.text, k); if (h) t += (t ? '<br>' : '') + '• ' + h; });
        return { titel: plain(pt.titel, k), text: t };
      }) });
    },
    scale: function (B, p, k) {
      B.kasten('scale', { eintraege: (p.stufen || []).map(function (s) { return { titel: plain(s.titel, k), text: textHtml(s.text, k) }; }) });
    },
    steps: function (B, p, k) {
      B.kasten('steps', { eintraege: (p.schritte || []).map(function (s) { return { titel: '', text: textHtml(s, k) }; }) });
    },
    tiles: function (B, p, k) {
      B.kasten('tiles', { eintraege: (p.kacheln || []).map(function (c) {
        var t = textHtml(c.text, k);
        (c.liste || []).forEach(function (l) { var h = textHtml(l, k); if (h) t += (t ? '<br>' : '') + '• ' + h; });
        return { titel: plain(c.titel, k), text: t };
      }) });
    },
    meta: function (B, p, k) {
      var e = [];
      [['zeit', 'Zeit'], ['sozialform', 'Sozialform'], ['hilfsmittel', 'Material']].forEach(function (f) {
        var t = textHtml(p[f[0]], k);
        if (t) e.push({ titel: beschr(p, f[0], k) || f[1], text: t });
      });
      if (e.length) B.kasten('meta', { eintraege: e });
    },
    band: function (B, p, k) {
      var e = [], ti = textHtml(p.titel, k), rf = p.ref && p.ref.absaetze ? textHtml(p.ref, k) : '';
      if (ti) e.push({ titel: 'Titel', text: ti });
      if (rf) e.push({ titel: 'Seite', text: rf });
      B.kasten('band', { eintraege: e, titel: plain(p.tag, k) });
    },
    lzbar: function (B, p, k) {
      var e = [];
      if (p.nummer != null) e.push({ titel: 'Nummer', text: String(p.nummer) });
      if (p.k != null) e.push({ titel: 'K-Stufe', text: 'K' + p.k });
      e.push({ titel: 'Text', text: textHtml(p.text, k) });
      B.kasten('lzbar', { eintraege: e });
    },
    thfoot: function (B, p, k) {
      var e = [];
      if (p.mehr) e.push({ titel: 'Mehr dazu', text: textHtml(p.mehr.text, k) });
      if (p.weiter) e.push({ titel: 'Weiter', text: textHtml(p.weiter.text, k) });
      if (e.length) B.kasten('thfoot', { eintraege: e });
    },
    end: function (B, p, k) {
      if (p.fertig && p.fertig.length) B.kasten('end', { titel: beschr(p, 'fertig', k), eintraege: p.fertig.map(function (f) { return { titel: '', text: textHtml(f.text, k) }; }) });
      if (textHtml(p.schneller, k)) B.kasten('schneller', { text: textHtml(p.schneller, k), titel: beschr(p, 'schneller', k) });
      if (textHtml(p.hilfe, k)) B.kasten('hilfe', { text: textHtml(p.hilfe, k), titel: beschr(p, 'hilfe', k) });
    },
    kette: function (B, p, k) {
      B.kasten('kette', { eintraege: (p.glieder || []).map(function (g) {
        var m = plain(g.marke, k);
        return eintrag('kette', plain(g.titel, k) + (m ? ' ' + m : ''), textHtml(g.text, k));
      }) });
    },
    list: function (B, p, k) {
      var koepfe = p.koepfe || [], ein = p.eintraege || [], e = [];
      if (koepfe.length && koepfe.length === ein.length) e = ein.map(function (t, i) { return eintrag('list', plain(koepfe[i].titel, k), textHtml(t, k)); });
      else {
        koepfe.forEach(function (c) { var t = plain(c.titel, k); if (t) e.push({ titel: '', text: '<b>' + esc(t) + '</b>' }); });
        ein.forEach(function (t) { e.push({ titel: '', text: textHtml(t, k) }); });
      }
      B.kasten('list', { eintraege: e });
    },
    refl: function (B, p, k) {
      B.kasten('refl', { eintraege: (p.eintraege || []).map(function (x) { return { titel: '', text: textHtml(x.beschriftung, k) }; }) });
    },
    karten: function (B, p, k) {
      var art = (p.variante || [])[0] === 'qa' ? 'refl' : 'tiles';
      B.kasten(art, { eintraege: (p.karten || []).map(function (c) {
        var kopf = plain(c.kopf, k), ti = plain(c.titel, k), tt = [kopf, ti].filter(Boolean).join(' · '), teile = [];
        ['frage', 'text', 'hinweis'].forEach(function (f) { var h = textHtml(c[f], k); if (h) teile.push(f === 'frage' ? '<i>' + h + '</i>' : h); });
        if (c.marke && c.marke.text) teile.push('<b>' + textHtml(c.marke.text, k) + '</b>');
        return eintrag(art, tt, teile.join('<br>'));
      }) });
    },
    story: function (B, p, k) {
      B.bild(p);
      textListe(p.text, k).forEach(function (h) { B.absatz(h); });
    },
    wegbild: function (B, p, k) {
      B.absatz(textHtml(p.beschriftungen && p.beschriftungen.titel, k), 'u3');
      B.bild(p);
    },
    html_legacy: function (B, p) { legacyAbsaetze(p.html).forEach(function (a) { B.absatz(a.html, a.vorlage, a.liste); }); },
    inhaltsverzeichnis: function (B, p) { B.verz(p.ebenen); }
  };
  /* Unbekannte Art: jeder Text darin wird ein Absatz (nichts geht verloren) */
  function alleTexte(w, fn) {
    if (Array.isArray(w)) w.forEach(function (x) { alleTexte(x, fn); });
    else if (istText(w)) fn(w);
    else if (w && typeof w === 'object') Object.keys(w).forEach(function (kk) { alleTexte(w[kk], fn); });
  }
  function ersatz(B, p, k) {
    alleTexte(p, function (t) { textListe(t, k).forEach(function (h) { B.absatz(h); }); });
    if (typeof p.html === 'string') ARTEN.html_legacy(B, p);
  }

  X.wandle = function (blk, doc, k) {
    k = k || rechne(doc);
    var B = Bauer(blk, doc, k), p = blk.props || {};
    k.seiteId = k.seiteId || null;
    (ARTEN[blk.art] || ersatz)(B, p, k);
    return B.aus;
  };

  /* ---------- flach ---------- */
  X.flach = function (doc) {
    var d = LW.story && LW.story.kopie ? LW.story.kopie(doc) : kopie(doc);   // Story-sicher (06b-story.js)
    if (!d.lernpfad) return d;
    var k = rechne(d);
    (d.seiten || []).forEach(function (s) {
      k.seiteId = (s.lp && s.lp.id) || s.id;
      (s.rahmen || []).forEach(function (r) {
        if (!Array.isArray(r.bloecke)) return;
        var neu = [];
        r.bloecke.forEach(function (b) { if (b && b.typ === 'lp') X.wandle(b, d, k).forEach(function (x) { neu.push(x); }); else neu.push(b); });
        r.bloecke = neu;
      });
    });
    var rd = d.raender || {};
    if (!(rd.o > 0 || rd.r > 0 || rd.u > 0 || rd.l > 0)) d.raender = { o: 15, r: 15, u: 15, l: 15 };   // Lernpfad-Seiten haben Rand 0, Word braucht einen
    d.lpFlach = true;
    delete d.lernpfad;
    return d;
  };

  /* ---------- htmlStellen (Suchen, Zählen, Sprache) ---------- */
  var EIGEN = { fett: 1, kursiv: 1, unterstrichen: 1 };
  /* Ein Absatz als Inline-HTML. Verweis- und Nummernläufe stehen als span[data-lp=Index], Textläufe mit weiteren Marken ebenfalls.
     Symbole und Felder haben keinen Text und bleiben beim Zurückschreiben vorn oder hinten stehen. */
  function absatzStelle(a, k) {
    var laeufe = a.laeufe || [], html = '', ersterGesetzt = false, vorn = [], hinten = [];
    laeufe.forEach(function (l, i) {
      if (istTextLauf(l)) {
        var m = l.marken || {}, t = esc(l.text).replace(/\n/g, '<br>');
        if (!l.text) return;
        var extra = Object.keys(m).some(function (x) { return !EIGEN[x] && m[x] !== false && m[x] != null; }) || Object.keys(l).some(function (x) { return x !== 'text' && x !== 'marken'; });
        if (extra) t = '<span data-lp="' + i + '">' + t + '</span>';
        if (m.unterstrichen) t = '<u>' + t + '</u>';
        if (m.kursiv) t = '<i>' + t + '</i>';
        if (m.fett) t = '<b>' + t + '</b>';
        html += t; ersterGesetzt = true;
      } else if (l && (l.verweis || l.nummer)) {
        var tx = l.verweis ? verweisText(l.verweis, k) : nummerText(l.nummer, k);
        html += '<span data-lp="' + i + '">' + esc(tx) + '</span>'; ersterGesetzt = true;
      } else (ersterGesetzt ? hinten : vorn).push(l);
    });
    return {
      html: html,
      setze: function (neu) {
        if (neu === html) return;
        var t = document.createElement('template'); t.innerHTML = LW.saeubern(neu);
        var aus = [];
        (function geh(n, z) {
          if (n.nodeType === 3) {
            if (!n.nodeValue) return;
            var lauf = { text: n.nodeValue }, orig = z.idx != null ? laeufe[z.idx] : null, mk = {};
            if (orig && istTextLauf(orig)) {
              Object.keys(orig).forEach(function (x) { if (x !== 'text' && x !== 'marken') lauf[x] = orig[x]; });
              Object.keys(orig.marken || {}).forEach(function (x) { if (!EIGEN[x]) mk[x] = orig.marken[x]; });
            }
            if (z.fett) mk.fett = true; if (z.kursiv) mk.kursiv = true; if (z.unterstrichen) mk.unterstrichen = true;
            if (Object.keys(mk).length) lauf.marken = mk;
            aus.push(lauf);
            return;
          }
          if (n.nodeType === 11) { Array.prototype.forEach.call(n.childNodes, function (c) { geh(c, z); }); return; }
          if (n.nodeType !== 1) return;
          var tag = n.nodeName;
          if (tag === 'BR') { geh(document.createTextNode('\n'), z); return; }
          var z2 = { fett: z.fett || tag === 'B' || tag === 'STRONG', kursiv: z.kursiv || tag === 'I' || tag === 'EM', unterstrichen: z.unterstrichen || tag === 'U', idx: z.idx };
          if (tag === 'SPAN' && n.hasAttribute('data-lp')) {
            var ix = +n.getAttribute('data-lp'), o = laeufe[ix];
            if (o && !istTextLauf(o)) { aus.push(o); return; }
            z2.idx = ix;
          }
          Array.prototype.forEach.call(n.childNodes, function (c) { geh(c, z2); });
        })(t.content, {});
        // zusammenlegen: gleiche Marken hintereinander
        var fertig = [];
        aus.forEach(function (l) {
          var v = fertig[fertig.length - 1];
          if (v && istTextLauf(v) && istTextLauf(l) && JSON.stringify(Object.assign({}, v, { text: 0 })) === JSON.stringify(Object.assign({}, l, { text: 0 }))) v.text += l.text;
          else fertig.push(l);
        });
        a.laeufe = vorn.concat(fertig, hinten);
      }
    };
  }
  /* pfad = JSON-Zeiger des Textwerts in props (wie data-text im Zeichner); jede Stelle trägt zeiger und absatz (Index im Textwert) */
  function zeigerTeil(s) { return String(s).replace(/~/g, '~0').replace(/\//g, '~1'); }
  function textStellen(w, k, out, pfad) {
    pfad = pfad || '';
    if (Array.isArray(w)) { w.forEach(function (x, i) { textStellen(x, k, out, pfad + '/' + i); }); return; }
    if (istText(w)) { w.absaetze.forEach(function (a, i) { var s = absatzStelle(a, k); if (nurText(s.html)) { s.zeiger = pfad; s.absatz = i; out.push(s); } }); return; }
    if (w && typeof w === 'object') Object.keys(w).forEach(function (kk) { if (kk !== 'bild' && kk !== 'symbole' && kk !== 'symbol') textStellen(w[kk], k, out, pfad + '/' + zeigerTeil(kk)); });
  }
  /* Kontext für Verweise: das offene Dokument (Seitenzahlen), sonst leer */
  /* Zwischenspeicher der Rechnung je Dokument: gilt nur bis zum Ende der laufenden Aufgabe (Mikrotask) und bis zur nächsten Dokumentänderung;
     htmlStellen läuft pro Block, die Rechnung geht aber über alle Seiten */
  var rechnung = { doc: null, k: null }, rechnungWacht = false;
  function vergissRechnung() { rechnung.doc = null; rechnung.k = null; }
  function rechneGemerkt(doc) {
    if (rechnung.doc !== doc || !rechnung.k) {
      rechnung.doc = doc; rechnung.k = rechne(doc);
      if (!rechnungWacht) { rechnungWacht = true; Promise.resolve().then(function () { rechnungWacht = false; vergissRechnung(); }); }
    }
    return rechnung.k;
  }
  /* vor allen anderen Hörern verwerfen, damit kein früher Hörer im selben Durchlauf die alte Rechnung bekommt */
  if (LW.anZuerst) { LW.anZuerst('doc-geaendert', vergissRechnung); LW.anZuerst('doc-geladen', vergissRechnung); }
  function kontextOffen() {
    var d = LW.zustand && LW.zustand.doc;
    return d && d.lernpfad ? rechneGemerkt(d) : { nr: {}, einh: {} };
  }
  X.htmlStellen = function (block, doc) {
    if (!block || block.typ !== 'lp') return [];
    var p = block.props || {}, k = doc && doc.lernpfad ? rechneGemerkt(doc) : kontextOffen(), out = [];
    if (typeof p.html === 'string') {
      var t = document.createElement('template'); t.innerHTML = p.html;
      var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT), n, knoten = [];
      while ((n = w.nextNode())) if (/\S/.test(n.nodeValue)) knoten.push(n);
      knoten.forEach(function (nd) {
        out.push({ html: esc(nd.nodeValue), setze: function (neu) {
          nd.nodeValue = LW.textAus(neu);
          var d = document.createElement('div'); d.appendChild(t.content.cloneNode(true)); p.html = d.innerHTML;
        } });
      });
    }
    textStellen(p, k, out);
    if (typeof p.alt === 'string' && p.alt) out.push({ html: esc(p.alt), setze: function (neu) { p.alt = LW.textAus(neu); } });
    return out;
  };
  X.stelleRef = function (st) {
    return Object.defineProperty({}, 'html', { get: function () { return st.html; }, set: function (h) { st.setze(h); }, enumerable: true });
  };

  /* ---------- Bildmasse (Medien sind roh gespeichert, ohne Pixelmasse) ---------- */
  X.vorwaermen = function (doc) {
    if (!doc || !doc.lernpfad || !LW.medien || !LW.medien.hole) return Promise.resolve();
    var ids = {};
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (b && b.typ === 'lp' && b.props && b.props.bild && b.props.bild.asset) { var m = doc.lernpfad.medien && doc.lernpfad.medien[b.props.bild.asset]; if (m && !X.masse[m]) ids[m] = 1; }
    }); }); });
    return Promise.all(Object.keys(ids).map(function (id) {
      return Promise.resolve(LW.medien.hole(id)).then(function (m) {
        if (!m) return;
        if (m.bpx && m.hpx) { X.masse[id] = m.hpx / m.bpx; return; }
        return new Promise(function (ok) {
          var im = new Image();
          im.onload = function () { if (im.naturalWidth && im.naturalHeight) X.masse[id] = im.naturalHeight / im.naturalWidth; ok(); };
          im.onerror = function () { ok(); };
          im.src = m.dataUrl;
        });
      }).catch(function () {});
    })).then(function () {});
  };
  function umhuelle(obj, name) {
    var f = obj && obj[name];
    if (typeof f !== 'function') return;
    obj[name] = function (doc) {
      var args = arguments, self = this;
      if (doc && doc.lernpfad) return X.vorwaermen(doc).then(function () { return f.apply(self, args); });
      return f.apply(self, args);
    };
  }
  umhuelle(LW.docxExport, 'erzeuge');
  umhuelle(LW.pptx, 'erzeuge');
})();

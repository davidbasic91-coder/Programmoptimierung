/* == 81-stilsuche.js: Stilsuche. Findet ß, gerade Anführungszeichen, doppelte Leerzeichen, verborgene Zeichen und Wörter der Du-Form. ==
   Herkunft: Basic Skills Studio, web/funktionen/abfragen.js (Muster ß, gerade Anführungszeichen, doppelte Leerzeichen, Du-Form, Wortliste DU_FORM,
   Regel «5"» ist kein Fund, Regel «Anführungszeichen nach Doppelpunkt oder Klammer öffnen») und web/funktionen/unsichtbares.js (Arten, Muster, Regel
   «Leerzeichen neben einem Trennzeichen sind gewollt»), Davids eigener Code. Angepasst: kein ES-Modul, kein Studio-Dokumentmodell; die Muster laufen
   auf dem Text der Absätze und Tabellenzellen des Lernwerkzeugs (Blocktext aus html, Fussnotenziffern und Querverweise zählen als ein fester Platz).
   Nicht übernommen: Gedankenstriche und gerade einfache Anführungszeichen (nur Hinweise im Studio, nicht im Auftrag), «leerer Absatz» (Studio-Textobjekte).
   Doppelt gebaut wird nichts: Die Autokorrektur (88-sprache.js) ändert beim Tippen, die Stilsuche prüft, was schon im Dokument steht.
   Schnittstelle: LW.stilsuche.finde(doc, arten?) -> [{ art, name, text, start, ende, ersatz|null, seitenId, blockId, einheit, stelle }],
   LW.stilsuche.korrigiere(funde) -> bool (ein Rückgängig-Schritt). Befehl: stilsuche.zeigen.
   Lädt vor 88/89 und nutzt darum nichts aus LW.sprache. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var S = LW.stilsuche = {};

  /* ---------- Arten ---------- */
  var ARTEN = [
    { id: 'eszett', name: 'ß (in der Schweiz ss)', korrigierbar: true, vorgabe: true },
    { id: 'anfuehrung', name: 'Gerade Anführungszeichen', korrigierbar: true, vorgabe: true },
    { id: 'doppelt', name: 'Doppelte Leerzeichen', korrigierbar: true, vorgabe: true },
    { id: 'ende', name: 'Leerzeichen am Absatzende', korrigierbar: true, vorgabe: true },
    { id: 'breitenlos', name: 'Unsichtbares Leerzeichen', korrigierbar: true, vorgabe: true },
    { id: 'tabulator', name: 'Tabulator', korrigierbar: false, vorgabe: true },
    { id: 'weich', name: 'Weiche Trennstelle', korrigierbar: false, vorgabe: false },
    { id: 'geschuetzt', name: 'Geschütztes Leerzeichen', korrigierbar: false, vorgabe: false },
    { id: 'duform', name: 'Wort der Du-Form', korrigierbar: false, vorgabe: false }
  ];
  S.ARTEN = ARTEN.map(function (a) { return { id: a.id, name: a.name, korrigierbar: a.korrigierbar }; });
  function artVon(id) { return ARTEN.filter(function (a) { return a.id === id; })[0]; }

  var LEER = '[ \\u00A0\\u202F\\u2000-\\u200A\\u205F\\u3000]';
  var TRENNZEICHEN = ['·', '•', '‧', '∙', '⋅', '|', '/', '–', '—', '-'];
  var OEFFNEND = ['(', '[', '{', '«', '‹', '–', '—', '-', '/', ':'];
  var DU_FORM = ['du', 'dich', 'dir', 'dein', 'deine', 'deinem', 'deinen', 'deiner', 'deines', 'euch', 'euer', 'eure', 'eurem', 'euren', 'eurer', 'eures'];
  var WORTZ = '[\\p{L}\\p{N}_]';
  function wortMuster(w) { return Array.from(w).map(function (z) { return z.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&'); }).join('\\u00AD*'); }
  var DU_RE = '(?<!' + WORTZ + '\\u00AD*)(?:' + DU_FORM.slice().sort(function (a, b) { return b.length - a.length; }).map(wortMuster).join('|') + ')(?!\\u00AD*' + WORTZ + ')';
  var MUSTER = {
    eszett: function () { return /[ßẞ]/gu; },
    anfuehrung: function () { return /(?<!\p{N})"/gu; },                       // nach einer Ziffer sind es Zoll («5"»)
    doppelt: function () { return new RegExp(LEER + '{2,}', 'gu'); },
    ende: function () { return new RegExp(LEER + '+(?=\\n|$)', 'gu'); },
    breitenlos: function () { return /​/gu; },
    tabulator: function () { return /\t/gu; },
    weich: function () { return /­/gu; },
    geschuetzt: function () { return /[  ]/gu; },
    duform: function () { return new RegExp(DU_RE, 'giu'); }
  };

  /* ---------- Text der Blöcke (gleiches Muster wie die Rechtschreibung, aber der Text bleibt wie er ist: auch &nbsp; und ­) ---------- */
  var FEST = 'span[data-lw-fn],span[data-lw-ref]';
  var BLATT = { acceptNode: function (n) {
    if (n.nodeType === 3) return n.parentElement && n.parentElement.closest(FEST) ? 2 : 1;
    return n.nodeName === 'BR' || (n.matches && n.matches(FEST)) ? 1 : 3;
  } };
  function textVon(html) {
    var t = document.createElement('template'); t.innerHTML = String(html || '');
    var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), n, out = '';
    while ((n = w.nextNode())) out += n.nodeType === 3 ? n.nodeValue : (n.nodeName === 'BR' ? '\n' : '￼');
    return out;
  }
  /* Kleinster Eingriff (gleiche Regel wie LW.sprache.kleinsterErsatz): nur die Zeichen, die sich ändern. */
  function kleinsterErsatz(alt, neu) {
    var a = Array.from(String(alt)), n = Array.from(String(neu)), pre = 0, suf = 0, max = Math.min(a.length, n.length);
    while (pre < max && a[pre] === n[pre]) pre++;
    while (suf < max - pre && a[a.length - 1 - suf] === n[n.length - 1 - suf]) suf++;
    var mitte = n.slice(pre, n.length - suf).join('');
    if (pre === a.length - suf && mitte) {
      if (pre > 0) { pre -= 1; mitte = a[pre] + mitte; } else if (suf > 0) { suf -= 1; mitte = mitte + a[a.length - 1 - suf]; }
    }
    return { von: a.slice(0, pre).join('').length, bis: String(alt).length - a.slice(a.length - suf).join('').length, text: mitte };
  }
  function ersetzeImHtml(html, s, e, neu) {
    var t = document.createElement('template'); t.innerHTML = html;
    var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), blaetter = [], n;
    while ((n = w.nextNode())) blaetter.push(n);
    var pos = 0, erst = true;
    blaetter.forEach(function (b) {
      var len = b.nodeType === 3 ? b.nodeValue.length : 1, a = pos, z = pos + len;
      pos = z;
      if (z <= s || a >= e) return;
      if (b.nodeType === 3) {
        var v = b.nodeValue;
        b.nodeValue = v.slice(0, Math.max(s - a, 0)) + (erst ? neu : '') + v.slice(Math.min(e - a, len));
        erst = false;
      } else if (b.nodeName !== 'BR') { return; }
      else if (erst) { b.parentNode.replaceChild(document.createTextNode(neu), b); erst = false; }
      else b.parentNode.removeChild(b);
    });
    (function leere(k) {   // keine leeren Hüllen zurücklassen
      Array.prototype.slice.call(k.childNodes).forEach(function (c) {
        if (c.nodeType === 3) { if (!c.nodeValue.length) k.removeChild(c); }
        else if (c.nodeType === 1 && c.nodeName !== 'BR' && !c.matches(FEST)) { leere(c); if (!c.firstChild) k.removeChild(c); }
      });
    })(t.content);
    return t.innerHTML;
  }

  /* Einheiten: Absatz oder Tabellenzelle (Fliesstext und Tabellen). Blöcke mit nichtPruefen werden übersprungen. */
  function einheiten(doc) {
    var out = [];
    (doc.seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b) {
          if (b.nichtPruefen === true) return;
          if (b.typ === 'tabelle') {
            (b.zeilen || []).forEach(function (z, zi) {
              z.forEach(function (c, ci) { if (c && !c.weg) out.push({ seite: s.id, block: b.id, ref: c, html: String(c.html || ''), stelle: 'Tabelle, Zeile ' + (zi + 1) + ', Spalte ' + (ci + 1) }); });
            });
          } else if (b.typ === 'absatz') out.push({ seite: s.id, block: b.id, ref: b, html: String(b.html || ''), stelle: '' });
        });
      });
    });
    return out;
  }
  function seitenWort(doc, id) {
    var i = (doc.seiten || []).map(function (s) { return s.id; }).indexOf(id);
    return (doc.art === 'praesentation' ? 'Folie ' : 'Seite ') + (i + 1);
  }
  function gewollteFolge(s, von, bis) {
    var f = s.slice(von, bis);
    if (!/[  ]/.test(f) || !/[  -  　]/.test(f)) return false;
    return TRENNZEICHEN.indexOf(s.charAt(von - 1)) >= 0 || TRENNZEICHEN.indexOf(s.charAt(bis)) >= 0;
  }
  function ersatzAnfuehrung(s, von) {
    var vor = von > 0 ? s.charAt(von - 1) : '';
    return (vor === '' || vor === '\n' || /\s/u.test(vor) || OEFFNEND.indexOf(vor) >= 0 || vor === '￼') ? '«' : '»';
  }
  function findeInText(s) {
    var funde = [];
    ARTEN.forEach(function (a) {
      var re = MUSTER[a.id](), m;
      while ((m = re.exec(s))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        var von = m.index, bis = von + m[0].length, ersatz = null;
        if (a.id === 'eszett') { var vor = s.charAt(von - 1), nach = s.charAt(bis); ersatz = (m[0] === 'ẞ' || (/[A-ZÄÖÜ]/.test(vor) && /[A-ZÄÖÜ]/.test(nach))) ? 'SS' : 'ss'; }
        else if (a.id === 'anfuehrung') ersatz = ersatzAnfuehrung(s, von);
        else if (a.id === 'doppelt') {
          if (gewollteFolge(s, von, bis)) continue;
          if (bis >= s.length || s.charAt(bis) === '\n') continue;   // am Ende zählt «Leerzeichen am Absatzende»
          ersatz = ' ';
        } else if (a.id === 'ende') ersatz = '';
        else if (a.id === 'breitenlos') ersatz = '';
        funde.push({ art: a.id, start: von, ende: bis, text: m[0], ersatz: ersatz });
      }
    });
    /* Ein geschütztes Leerzeichen, das schon als doppeltes oder als Leerzeichen am Ende gemeldet ist, wird nicht zusätzlich gemeldet. */
    funde = funde.filter(function (f) {
      if (f.art !== 'geschuetzt') return true;
      return !funde.some(function (g) { return (g.art === 'doppelt' || g.art === 'ende') && g.start <= f.start && g.ende >= f.ende; });
    });
    return funde.sort(function (a, b) { return a.start - b.start || a.ende - b.ende; });
  }

  /* finde(doc, arten?) -> alle Funde in Dokumentreihenfolge. arten: Liste von Art-IDs (Vorgabe: alle). */
  S.finde = function (doc, arten) {
    doc = doc || (LW.zustand.modus === 'lernende' && E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc);
    var gesucht = arten && arten.length ? arten : ARTEN.map(function (a) { return a.id; }), out = [];
    einheiten(doc).forEach(function (u, i) {
      var s = textVon(u.html);
      findeInText(s).forEach(function (f) {
        if (gesucht.indexOf(f.art) < 0) return;
        f.name = artVon(f.art).name; f.einheit = i; f.seitenId = u.seite; f.blockId = u.block; f.stelle = u.stelle; f.kontext = s;
        out.push(f);
      });
    });
    return out;
  };

  /* Korrigiert die Funde (nur die mit ersatz) in einem Schritt. -> true, wenn etwas geändert wurde. */
  S.korrigiere = function (funde) {
    var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
    E.syncAusDom();
    var liste = (funde || []).filter(function (f) { return f.ersatz !== null && f.ersatz !== undefined; });
    if (!liste.length) return false;
    var vorher = einheiten(LW.zustand.doc), seiten = {}, je = {};
    liste.forEach(function (f) { var u = vorher[f.einheit]; if (u) { seiten[u.seite] = 1; (je[f.einheit] = je[f.einheit] || []).push(f); } });
    var titel = liste.length === 1 ? 'Stilsuche: ' + liste[0].name + ' korrigieren' : 'Stilsuche: ' + liste.length + ' Stellen korrigieren';
    return LW.aendern(titel, function (doc) {
      var us = einheiten(doc);
      Object.keys(je).forEach(function (k) {
        var u = us[k]; if (!u) return;
        var s = textVon(u.html), h = u.html;
        je[k].sort(function (a, b) { return b.start - a.start; }).forEach(function (f) {
          if (s.slice(f.start, f.ende) !== f.text) return;   // hat sich geändert: nicht anfassen
          var kl = kleinsterErsatz(f.text, f.ersatz);
          h = ersetzeImHtml(h, f.start + kl.von, f.start + kl.bis, kl.text);
        });
        u.ref.html = h;
      });
    }, { seiten: Object.keys(seiten) });
  };

  /* ---------- Dialog ---------- */
  function sichtbar(t) {
    return String(t).replace(/[​­  \t]/g, function (z) { return z === '\t' ? '[Tab]' : '[U+' + ('0000' + z.charCodeAt(0).toString(16).toUpperCase()).slice(-4) + ']'; });
  }
  function ausschnitt(f) {
    var s = f.kontext, v = Math.max(0, f.start - 18), b = Math.min(s.length, f.ende + 18);
    var gl = function (t) { return sichtbar(t).replace(/\n/g, ' ').replace(/￼/g, ''); };
    return [(v > 0 ? '…' : '') + gl(s.slice(v, f.start)), gl(s.slice(f.start, f.ende)) || '[Leerzeichen]', gl(s.slice(f.ende, b)) + (b < s.length ? '…' : '')];
  }
  function markiere(f) {   // Schreibmarke auf den Fund (nur in Absätzen; in Tabellenzellen springt der Ring zum Block)
    var sEl = E.seiteEl(f.seitenId), p = sEl && sEl.querySelector('p[data-block="' + f.blockId + '"]');
    if (!p || LW.zustand.modus !== 'bearbeiten') return;
    var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), n, pos = 0, a = null, z = null;
    while ((n = w.nextNode())) {
      var len = n.nodeType === 3 ? n.nodeValue.length : 1;
      if (n.nodeType === 3) {
        if (!a && f.start < pos + len && f.start >= pos) a = [n, f.start - pos];
        if (!z && f.ende <= pos + len && f.ende > pos) z = [n, f.ende - pos];
      }
      pos += len;
    }
    if (!a || !z) return;
    var r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(z[0], z[1]);
    var rEl = p.closest('.lw-rahmen'); if (rEl && rEl.isContentEditable) rEl.focus({ preventScroll: true });
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }

  LW.befehl('stilsuche.zeigen', {
    titel: 'Stilsuche (ß, Anführungszeichen, Leerzeichen …)',
    auchGeschuetzt: true,
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      E.syncAusDom();
      var wahl = {}; ARTEN.forEach(function (a) { wahl[a.id] = LW.ablage.gemerkt('stilsuche-' + a.id, a.vorgabe) !== false; });
      var alle = [], halter = el('div', { class: 'lw-feldgruppe', 'data-stil': 'liste' }), arten = el('div', { class: 'lw-stil-arten', role: 'group', 'aria-label': 'Was gesucht wird', 'data-stil': 'arten' });
      var stand = el('p', { class: 'lw-text-leise', role: 'status', 'data-stil': 'stand' });
      var dlg, haupt, offen = true;
      function sperre() { return LW.gesperrt(); }
      function sichtbareFunde() { return alle.filter(function (f) { return wahl[f.art]; }); }
      function neu() { E.syncAusDom(); alle = S.finde(null, null); zeichne(); }
      function zeichne() {
        arten.textContent = '';
        ARTEN.forEach(function (a) {
          var n = alle.filter(function (f) { return f.art === a.id; }).length;
          var c = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-stil-art': a.id });
          c.checked = wahl[a.id];
          c.addEventListener('change', function () { wahl[a.id] = c.checked; LW.ablage.merke('stilsuche-' + a.id, c.checked); zeichne(); });
          arten.appendChild(el('label', { class: 'lw-schalter-zeile' }, [c, a.name + ' (' + n + ')']));
        });
        halter.textContent = '';
        var fs = sichtbareFunde(), grund = sperre(), korr = fs.filter(function (f) { return f.ersatz !== null; });
        stand.textContent = fs.length ? fs.length + (fs.length === 1 ? ' Fund' : ' Funde') + ', davon ' + korr.length + ' zum Korrigieren.' : 'Nichts gefunden.';
        if (grund) halter.appendChild(el('p', { class: 'lw-text-leise', 'data-stil': 'sperre', text: grund + ' Du kannst die Funde ansehen, aber nicht korrigieren.' }));
        if (!fs.length && ui.leer) halter.appendChild(ui.leer({ klein: true, titel: 'Nichts gefunden', text: 'Im Text stehen keine Stellen dieser Art. Schalte oben weitere Arten ein.' }));
        fs.slice(0, 300).forEach(function (f) {
          var t = ausschnitt(f), doc = LW.zustand.doc;
          var zeile = el('div', { class: 'lw-such-zeile', 'data-stil': 'fund', 'data-art': f.art }, [
            el('span', { class: 'lw-chip', text: f.name }),
            el('span', { class: 'lw-text-leise', text: seitenWort(doc, f.seitenId) + (f.stelle ? ', ' + f.stelle : '') }),
            el('span', { class: 'lw-stil-text' }, [t[0], el('mark', { text: t[1] }), t[2]]),
            ui.knopf('Zeigen', 'klein', function () { dlg.schliessen(); setTimeout(function () { E.zeige(f.seitenId, f.blockId); markiere(f); }, 0); })
          ]);
          if (f.ersatz !== null) {
            var k = ui.knopf('Korrigieren', 'klein', function () {
              var gr = sperre(); if (gr) { ui.toast(gr, 'hinweis'); return; }
              E.syncAusDom();
              var frisch = S.finde(null, null).filter(function (x) { return x.einheit === f.einheit && x.art === f.art && x.start === f.start && x.text === f.text; })[0];
              if (!frisch) { ui.toast('Der Text hat sich inzwischen geändert. Die Liste ist neu aufgebaut.', 'hinweis'); neu(); return; }
              if (S.korrigiere([frisch])) neu();
            });
            if (grund) { k.setAttribute('aria-disabled', 'true'); k.title = grund; }
            zeile.appendChild(k);
          }
          halter.appendChild(zeile);
        });
        if (fs.length > 300) halter.appendChild(el('p', { class: 'lw-text-leise', text: 'Es werden die ersten 300 Funde gezeigt. Korrigiere, dann erscheinen die nächsten.' }));
        if (haupt) { haupt.textContent = korr.length ? 'Alle korrigieren (' + korr.length + ')' : 'Alle korrigieren'; if (!korr.length || grund) haupt.setAttribute('aria-disabled', 'true'); else haupt.removeAttribute('aria-disabled'); }
      }
      var beiAenderung = function () { if (offen) { E.syncAusDom(); alle = S.finde(null, null); zeichne(); } };
      var abmelden = LW.an('doc-geaendert', beiAenderung);   // P1 (BUG-15): beim Schliessen wieder abmelden, sonst bleibt je Öffnen ein Hörer
      dlg = ui.dialog({ titel: 'Stilsuche', breite: 720, beimSchliessen: function () { offen = false; abmelden(); },
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { class: 'lw-text-leise', text: 'Sucht in Text und Tabellen nach Dingen, die in der Schweiz anders geschrieben werden oder die man nicht sieht. Markierungen und Formate bleiben beim Korrigieren erhalten.' }),
          arten, stand, halter]),
        knoepfe: [
          { text: 'Schliessen', art: 'ghost' },
          { text: 'Alle korrigieren', art: 'haupt', id: 'alle-korrigieren', aktion: function () {
            var gr = sperre(); if (gr) { ui.toast(gr, 'hinweis'); return false; }
            E.syncAusDom(); alle = S.finde(null, null);   // frisch lesen: Rückgängig oder Tippen kann die Liste überholt haben
            var fs = sichtbareFunde().filter(function (f) { return f.ersatz !== null; });
            if (!fs.length) { ui.toast('Es gibt nichts zu korrigieren.', 'hinweis'); return false; }
            if (S.korrigiere(fs)) { ui.toast(fs.length + (fs.length === 1 ? ' Stelle korrigiert.' : ' Stellen korrigiert.') + ' Rückgängig macht alles in einem Schritt rückgängig.', 'ok'); neu(); }
            return false;
          } }
        ] });
      haupt = dlg.fuss.querySelector('[data-knopf="alle-korrigieren"]');
      neu();
      return true;
    }
  });
})();

/* == 48-import-html.js: HTML-Dossier (.html) als neues Dokument übernehmen. Keine Bibliothek: DOMParser des Browsers.
   Vorbild: Studio `dienst/import_html/` (Python, Davids Code, hier neu in JavaScript geschrieben und stark vereinfacht), Aufbau wie 44-import-word.js.
   Schnittstelle:  LW.importHtml.lies(htmlText, opt) -> { doc, bericht, bilder }      (gleichzeitig, ohne Ablage; Bilder noch als Rohblöcke)
                   LW.importHtml.ausText(htmlText, dateiname, opt) -> Promise<{ docId, bericht }>   (lies + Bilder + Seiten verteilen + speichern + öffnen)
   Sicherheit: DOMParser führt nichts aus (kein Skript, kein Laden von Bildern). Der Baum wird nur gelesen; das Ergebnis wird aus eigenen Zeichenketten
   gebaut (nur b i u s sub sup br a span[data-lw-ref]) und geht dann durch LW.saeubern. Fremde Attribute, Stile, Skripte, Ereignisse kommen nie ins Dokument. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui && ui.el;
  var H = LW.importHtml = {};
  var MAX_BYTES = 40 * 1024 * 1024;
  var SATZ_B = 165, BILD_H_MAX = 240;
  var PLATZ = '\u0001', PLATZ_E = '\u0002';   // Platzhalter für Seitenverweise, bis alle Seiten stehen

  function fehler(text) { var e = new Error(text); e.klar = true; return e; }
  function wort(n, e, m) { return n + ' ' + (n === 1 ? e : m); }
  function kl(n) { return (n.tagName || '').toLowerCase(); }
  function hat(n, c) { return !!(n.classList && n.classList.contains(c)); }
  function hatEine(n, liste) { for (var i = 0; i < liste.length; i++) if (hat(n, liste[i])) return true; return false; }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nurText(html) {
    var t = document.createElement('template'); t.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, ' ');
    return (t.content.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function leerHtml(h) { return !nurText(h) && !/data-lw-ref/.test(h || ''); }
  function trimBr(h) { return String(h || '').replace(/^(\s|<br>)+/, '').replace(/(\s|<br>)+$/, '').replace(/(<br>\s*){3,}/g, '<br><br>'); }

  /* ---------- 1. Datei prüfen und lesen ---------- */
  H.dekodiere = function (bytes) {
    var utf = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (utf.indexOf('\ufffd') < 0) return utf;
    try { return new TextDecoder('windows-1252').decode(bytes); } catch (e) { return utf; }
  };
  function pruefeKopf(bytes) {
    if (!bytes || !bytes.length) throw fehler('Die Datei ist leer.');
    if (bytes.length > MAX_BYTES) throw fehler('Die Datei ist zu gross (über 40 MB).');
    var k = bytes.subarray(0, 8), s = String.fromCharCode.apply(null, Array.prototype.slice.call(k));
    if (s.indexOf('%PDF') === 0) throw fehler('Das ist eine PDF-Datei, keine HTML-Datei.');
    if (s.charCodeAt(0) === 0x50 && s.charCodeAt(1) === 0x4B) throw fehler('Das ist ein ZIP-Archiv (oder eine Word-, Excel-, PowerPoint-Datei), keine HTML-Datei.');
    for (var i = 0; i < Math.min(bytes.length, 4096); i++) if (bytes[i] === 0) throw fehler('Das ist keine Textdatei und damit keine HTML-Datei.');
  }

  /* ---------- 2. Lesen: Baum -> Blöcke ---------- */
  var INLINE = { label: 1, a: 1, b: 1, strong: 1, i: 1, em: 1, u: 1, s: 1, del: 1, ins: 1, strike: 1, span: 1, small: 1, sub: 1, sup: 1, mark: 1, abbr: 1, cite: 1, dfn: 1,
    code: 1, kbd: 1, samp: 1, q: 1, font: 1, big: 1, tt: 1, var: 1, time: 1, wbr: 1, br: 1, bdi: 1, bdo: 1 };
  var UEBERSPRINGEN = { script: 1, style: 1, noscript: 1, template: 1, link: 1, meta: 1, title: 1, head: 1, base: 1 };
  var EINGEBETTET = { iframe: 1, object: 1, embed: 1, canvas: 1, video: 1, audio: 1, applet: 1, frame: 1, frameset: 1 };
  var RAHMEN_KLASSEN = ['thumbs', 'faden', 'faden2', 'page-label', 'hint'];
  var BLOCK_IN = 'textarea, table, ul, ol, div, p, h1, h2, h3, h4, h5, h6, img, blockquote, pre, dl, section, article, figure, input[type=checkbox], input[type=radio]';

  function neuerKontext(doc, quelle) {
    return { doc: doc, quelle: quelle, ids: {}, links: [], z: { absaetze: 0, ueberschriften: 0, listenpunkte: 0, tabellen: 0, kasten: 0, verzeichnisse: 0, bilder: 0, bilderOhneAlt: 0,
      mehrzeilig: 0, ankreuz: 0, text: 0, textInZellen: 0, kaestchenInZellen: 0, radioInZellen: 0, radioBlock: 0, verweiseRef: 0, verweiseSprung: 0, verweiseText: 0, verweiseKasten: 0, linksExtern: 0 },
      n: { rahmen: 0, pageLabel: 0, symbole: 0, zeichnungen: 0, eingebettet: 0, bilderExtern: 0, bilderDatei: 0, bilderKlein: 0, feldAndere: 0, tocEintraege: 0, linksWeg: 0, leereSeiten: 0 } };
  }
  function absatz(ctx, html, vorlage) {
    var b = LW.neuerBlock(vorlage || 'standard', html); ctx.z.absaetze++; return b;
  }

  /* Inline-HTML aus eigenen Zeichenketten. st.nach: Blöcke (Bilder), die nach dem laufenden Absatz folgen. */
  function inl(n, ctx, st) {
    var out = '';
    Array.prototype.forEach.call(n.childNodes, function (k) { out += inlKnoten(k, ctx, st, out); });
    return out;
  }
  function wrap(tag, k, ctx, st) { var i = inl(k, ctx, st); return i ? '<' + tag + '>' + i + '</' + tag + '>' : ''; }
  function inlKnoten(k, ctx, st, bisher) {
    if (k.nodeType === 3) return esc(k.nodeValue.replace(/[­​]/g, '').replace(/\s+/g, ' '));
    if (k.nodeType !== 1) return '';
    var t = kl(k);
    if (UEBERSPRINGEN[t]) return '';
    if (EINGEBETTET[t]) { ctx.n.eingebettet++; return ''; }
    if (t === 'br') return '<br>';
    if (t === 'b' || t === 'strong') return wrap('b', k, ctx, st);
    if (t === 'i' || t === 'em' || t === 'cite' || t === 'dfn') return wrap('i', k, ctx, st);
    if (t === 'u' || t === 'ins') return wrap('u', k, ctx, st);
    if (t === 's' || t === 'del' || t === 'strike') return wrap('s', k, ctx, st);
    if (t === 'sub' || t === 'sup') return wrap(t, k, ctx, st);
    if (t === 'svg') { zaehleSvg(k, ctx); return ''; }
    if (t === 'img') { var b = bildRoh(k, ctx); if (b && st.nach) st.nach.push(b); return ''; }
    if (t === 'textarea') { ctx.z.textInZellen++; return ''; }
    if (t === 'input') {
      var typ = (k.getAttribute('type') || 'text').toLowerCase();
      if (typ === 'checkbox') { ctx.z.kaestchenInZellen++; return '☐ '; }
      if (typ === 'radio') { ctx.z.radioInZellen++; return '☐ '; }
      if (typ !== 'hidden') ctx.n.feldAndere++;
      return '';
    }
    if (t === 'select' || t === 'button' || t === 'option') { if (t !== 'option') ctx.n.feldAndere++; return ''; }
    if (t === 'a') return verweis(k, ctx, st, bisher);
    if (!INLINE[t]) {   // Blockelement im Inline-Zusammenhang (Zelle, Kasten): Zeilenumbruch davor und danach
      var inner = inl(k, ctx, st);
      if (!inner) return '';
      var sep = t === 'li' ? '' : '';
      return (bisher && !/<br>$/.test(bisher) ? '<br>' : '') + sep + inner + '<br>';
    }
    return inl(k, ctx, st);
  }
  function zaehleSvg(k, ctx) {
    var kls = (k.getAttribute('class') || '');
    if (/\bic\b/.test(kls) || k.getAttribute('aria-hidden') === 'true' && !k.querySelector('text')) ctx.n.symbole++; else ctx.n.zeichnungen++;
  }

  /* Links: Sprung auf eine Seite des Dossiers wird zum Platzhalter (später Querverweis «Seite N» oder Sprung); Web-Adressen bleiben. */
  function verweis(k, ctx, st, bisher) {
    var href = (k.getAttribute('href') || '').trim();
    var text = inl(k, ctx, st);
    if (!text) return '';
    if (href.charAt(0) === '#' && href.length > 1) {
      var id = href.slice(1);
      if (ctx.ids[id]) {
        var vorher = bisher || '';
        var zahl = /^\s*\d+\s*$/.test(nurText(text));
        var bereich = /[–\-]\s*$/.test(nurText(vorher)) || /^\s*[–\-]/.test(nurText(k.nextSibling && k.nextSibling.nodeValue || ''));
        var modus = (!bereich && zahl) ? 'ref' : 'sprung';
        var nr = ctx.links.length;
        ctx.links.push({ ziel: id, text: text, modus: modus });
        return PLATZ + nr + PLATZ_E;
      }
      ctx.n.linksWeg++; return text;
    }
    if (/^(https?:|mailto:)/i.test(href)) { ctx.z.linksExtern++; return '<a href="' + esc(href) + '">' + text + '</a>'; }
    if (href) ctx.n.linksWeg++;
    return text;
  }

  function bildRoh(k, ctx) {
    var src = (k.getAttribute('src') || '').trim();
    var kls = k.getAttribute('class') || '';
    var bw = parseInt(k.getAttribute('width') || '0', 10), bh = parseInt(k.getAttribute('height') || '0', 10);
    if (/\b(sym|ic|icon|emoji)\b/.test(kls) || (bw && bw <= 40) || (bh && bh <= 40)) { ctx.n.symbole++; return null; }
    if (/^data:image\//i.test(src)) {
      ctx.z.bilder++;
      var alt = (k.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (!alt) ctx.z.bilderOhneAlt++;
      return { id: LW.neueId('b'), typ: 'bild-roh', src: src, alt: alt };
    }
    if (/^https?:/i.test(src) || /^\/\//.test(src)) ctx.n.bilderExtern++;
    else if (src) ctx.n.bilderDatei++;
    return null;
  }

  /* ---------- Tabellen ---------- */
  function tabelle(t, ctx, out) {
    var zeilen = Array.prototype.slice.call(t.rows || []);
    if (!zeilen.length) return;
    var gitter = [], nsp = 0, st = { nach: null };
    zeilen.forEach(function (tr, r) {
      gitter[r] = gitter[r] || [];
      var c = 0;
      Array.prototype.forEach.call(tr.cells, function (zelle) {
        while (gitter[r][c]) c++;
        var cs = Math.max(1, Math.min(12, parseInt(zelle.getAttribute('colspan') || '1', 10) || 1));
        var rs = Math.max(1, Math.min(60, parseInt(zelle.getAttribute('rowspan') || '1', 10) || 1));
        gitter[r][c] = { html: trimBr(inl(zelle, ctx, st)), cs: cs, rs: rs };
        for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) {
          if (!dr && !dc) continue;
          if (r + dr >= zeilen.length) continue;
          gitter[r + dr] = gitter[r + dr] || [];
          gitter[r + dr][c + dc] = { weg: true };
        }
        c += cs;
      });
      nsp = Math.max(nsp, gitter[r].length);
    });
    for (var r = 0; r < zeilen.length; r++) {
      gitter[r] = gitter[r] || [];
      for (var c = 0; c < nsp; c++) if (!gitter[r][c]) gitter[r][c] = { html: '', cs: 1, rs: 1 };
    }
    var erste = zeilen[0].cells, kopf = erste.length > 0 && Array.prototype.every.call(erste, function (z) { return kl(z) === 'th'; }) ? 1 : 0;
    var sp = []; for (var k = 0; k < nsp; k++) sp.push(1);
    var cap = t.querySelector('caption');
    if (cap) { var h = trimBr(inl(cap, ctx, st)); if (!leerHtml(h)) out.push(absatz(ctx, '<b>' + h + '</b>')); }
    out.push({ id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: kopf, spalten: sp, zeilen: gitter });
    ctx.z.tabellen++;
  }

  /* ---------- Kästen und Felder ---------- */
  function kasten(ctx, artId, html, eintraege) {
    if (!LW.kasten || !LW.kasten.art(artId)) return null;
    var b = LW.kasten.neu(artId);
    b.text = LW.saeubern(html || '');
    if (eintraege) b.eintraege = eintraege;
    ctx.z.kasten++;
    return b;
  }
  function ohne(n, sel) {   // Kopie ohne die Teile, die als Beschriftung dienen
    var c = n.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll(sel), function (x) { x.parentNode.removeChild(x); });
    return c;
  }
  function textfeld(k, ctx, out, vorLauf) {
    var etikett = nurText(vorLauf || '');
    if (!etikett || etikett.length > 140) {
      if (vorLauf && etikett) { out.push(absatz(ctx, vorLauf)); etikett = ''; }
      var al = (k.getAttribute('aria-label') || '').trim();
      if (al && !/^ihre antwort$/i.test(al)) etikett = al.slice(0, 140);
    }
    var kette = k.closest ? k.closest('[style]') : null, mm = 0, stil = kette ? kette.getAttribute('style') : '';
    var m = /(?:height|--nh)\s*:\s*(\d+(?:\.\d+)?)mm/.exec(stil || '');
    if (m) mm = parseFloat(m[1]);
    var f = LW.neuesFeld('mehrzeilig', etikett, ctx.doc);
    f.zeilen = mm ? Math.max(2, Math.min(12, Math.round(mm / 7))) : 4;
    ctx.z.mehrzeilig++;
    out.push(f);
  }
  function eingabeBlock(k, ctx, out, vorLauf) {
    var typ = (k.getAttribute('type') || 'text').toLowerCase();
    if (typ === 'hidden' || typ === 'submit' || typ === 'button' || typ === 'reset' || typ === 'image' || typ === 'file') { ctx.n.feldAndere++; return; }
    if (typ === 'checkbox' || typ === 'radio') {
      var f = LW.neuesFeld('ankreuz', nurText(vorLauf || ''), ctx.doc);
      ctx.z.ankreuz++; if (typ === 'radio') ctx.z.radioBlock++;
      out.push(f); return;
    }
    var f2 = LW.neuesFeld('text', (k.getAttribute('aria-label') || k.getAttribute('placeholder') || nurText(vorLauf || '')).slice(0, 140), ctx.doc);
    ctx.z.text++; out.push(f2);
  }

  /* ---------- Block-Läufer ---------- */
  function istInlineElement(k) {
    var t = kl(k);
    if (!INLINE[t] && t !== 'label' && t !== 'input' && t !== 'img' && t !== 'svg' && t !== 'select' && t !== 'button' && t !== 'textarea') return false;
    if (t === 'input' || t === 'img' || t === 'svg' || t === 'textarea' || t === 'select' || t === 'button') return false;   // eigene Behandlung
    return !(k.querySelector && k.querySelector(BLOCK_IN));
  }
  function walk(parent, ctx, out, opt) {
    opt = opt || {};
    var run = '', nach = [], st = { nach: nach };
    function flush() {
      var h = trimBr(run); run = '';
      if (!leerHtml(h)) out.push(absatz(ctx, h, opt.vorlage));
      nach.forEach(function (b) { out.push(b); }); nach.length = 0;
    }
    Array.prototype.forEach.call(parent.childNodes, function (k) {
      if (k.nodeType === 3) { run += esc(k.nodeValue.replace(/[­​]/g, '').replace(/\s+/g, ' ')); return; }
      if (k.nodeType !== 1) return;
      var t = kl(k);
      if (UEBERSPRINGEN[t]) return;
      if (hatEine(k, RAHMEN_KLASSEN)) { if (hat(k, 'page-label')) ctx.n.pageLabel++; else ctx.n.rahmen++; return; }
      if (t === 'label' && !k.querySelector('textarea') && k.querySelector('input[type=checkbox], input[type=radio]')) {
        var ein = k.querySelector('input'), typ = (ein.getAttribute('type') || '').toLowerCase();
        flush();
        var f = LW.neuesFeld('ankreuz', nurText(inl(ohne(k, 'input'), ctx, { nach: null })), ctx.doc);
        ctx.z.ankreuz++; if (typ === 'radio') ctx.z.radioBlock++;
        out.push(f); return;
      }
      if (istInlineElement(k)) { run += inlKnoten(k, ctx, st, run); return; }
      if (t === 'br') { run += '<br>'; return; }
      if (t === 'img') { var b = bildRoh(k, ctx); if (b) { flush(); out.push(b); } return; }
      if (t === 'textarea') { var v = run; run = ''; textfeld(k, ctx, out, v); return; }
      if (t === 'input') { var v2 = run; run = ''; eingabeBlock(k, ctx, out, v2); return; }
      flush();
      block(k, ctx, out, opt);
    });
    flush();
  }

  function liste(l, ctx, out, ebene) {
    var art = kl(l) === 'ol' ? 'nummer' : 'punkt';
    Array.prototype.forEach.call(l.children, function (li) {
      if (kl(li) !== 'li') return;
      var run = '', st = { nach: [] };
      function punkt() {
        var h = trimBr(run); run = '';
        if (!leerHtml(h)) { var b = absatz(ctx, h); b.liste = { art: art, ebene: Math.min(3, ebene) }; ctx.z.listenpunkte++; out.push(b); }
        st.nach.forEach(function (x) { out.push(x); }); st.nach = [];
      }
      Array.prototype.forEach.call(li.childNodes, function (k) {
        var t = kl(k);
        if (t === 'ul' || t === 'ol') { punkt(); liste(k, ctx, out, ebene + 1); }
        else run += inlKnoten(k, ctx, st, run);
      });
      punkt();
    });
  }

  function ueberschrift(k, ctx, out, vorlage) {
    var h = trimBr(inl(k, ctx, { nach: [] }));
    if (leerHtml(h)) return;
    var b = absatz(ctx, h, vorlage); ctx.z.ueberschriften++; out.push(b);
  }

  function block(k, ctx, out, opt) {
    var t = kl(k), id;
    if (hatEine(k, RAHMEN_KLASSEN)) { if (hat(k, 'page-label')) ctx.n.pageLabel++; else ctx.n.rahmen++; return; }
    if (EINGEBETTET[t]) { ctx.n.eingebettet++; return; }
    if (t === 'svg') { zaehleSvg(k, ctx); return; }
    if (/^h[1-6]$/.test(t)) { ueberschrift(k, ctx, out, opt.titel && t === 'h1' ? 'titel' : (t === 'h1' ? 'u1' : t === 'h2' ? 'u2' : 'u3')); return; }
    if (t === 'p') { var vl = 'standard'; var h = trimBr(inl(k, ctx, { nach: [] })); if (!leerHtml(h)) out.push(absatz(ctx, h, vl)); return; }
    if (t === 'ul' || t === 'ol') {
      if (t === 'ol' && hat(k, 'steps') && LW.kasten) {
        var ein = Array.prototype.map.call(k.children, function (li) { return { titel: '', text: LW.saeubern(trimBr(inl(li, ctx, { nach: [] }))) }; }).filter(function (e) { return !leerHtml(e.text); });
        var kb = ein.length && kasten(ctx, 'steps', '', ein);
        if (kb) { out.push(kb); return; }
      }
      liste(k, ctx, out, 0); return;
    }
    if (t === 'table') { tabelle(k, ctx, out); return; }
    if (t === 'blockquote') { var q = trimBr(inl(k, ctx, { nach: [] })); if (!leerHtml(q)) out.push(absatz(ctx, q, 'zitat')); return; }
    if (t === 'pre') { var pr = esc(k.textContent || '').replace(/\n/g, '<br>'); if (!leerHtml(pr)) out.push(absatz(ctx, pr)); return; }
    if (t === 'dl') {
      Array.prototype.forEach.call(k.children, function (x) {
        var h2 = trimBr(inl(x, ctx, { nach: [] })); if (leerHtml(h2)) return;
        out.push(absatz(ctx, kl(x) === 'dt' ? '<b>' + h2 + '</b>' : h2));
      }); return;
    }
    if (t === 'hr') return;
    if (t === 'div' || t === 'section' || t === 'article' || t === 'aside' || t === 'main' || t === 'header' || t === 'footer' || t === 'nav' || t === 'figure' || t === 'details' || t === 'summary' || t === 'figcaption') {
      if (blockNachKlasse(k, ctx, out, opt)) return;
      walk(k, ctx, out, hat(k, 'cover') ? { titel: true } : opt);
      return;
    }
    // unbekanntes Element mit Blockinhalt: durchlaufen
    walk(k, ctx, out, opt);
  }

  /* Bekannte Bausteine des Lernpfad-Dossiers (Klassen). Gibt true zurück, wenn der Baustein behandelt ist. */
  function inh(n, ctx) { return trimBr(inl(n, ctx, { nach: [] })); }
  function blockNachKlasse(k, ctx, out, opt) {
    var b;
    if (hat(k, 'band')) {
      var tag = k.querySelector('.tag'), ti = k.querySelector('.ti'), rf = k.querySelector('.ref');
      var h = (tag ? nurText(tag.textContent) : '') + (tag && ti ? ' · ' : '') + (ti ? inh(ti, ctx) : '');
      if (!nurText(h)) return false;
      var u = absatz(ctx, h, 'u1'); ctx.z.ueberschriften++; out.push(u);
      if (rf) { var rh = inh(rf, ctx); if (!leerHtml(rh)) out.push(absatz(ctx, rh)); }
      return true;
    }
    if (hat(k, 'lzbar')) {
      var n = k.querySelector('.lzn'), kk = k.querySelector('.k'), tx = k.querySelector('.lzt');
      var kopf = (n ? nurText(n.textContent) : '') + (kk ? ' · ' + nurText(kk.textContent) : '');
      out.push(absatz(ctx, (kopf ? '<b>' + esc(kopf) + '</b> ' : '') + (tx ? inh(tx, ctx) : inh(k, ctx)))); return true;
    }
    if (hat(k, 'merken')) { b = kasten(ctx, 'merken', inh(ohne(k, 'b:first-child'), ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hat(k, 'kq')) { b = kasten(ctx, 'kq', inh(ohne(k, '.kq-l'), ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hatEine(k, ['keyline', 'key', 'minikey'])) { b = kasten(ctx, 'keyline', inh(k, ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hatEine(k, ['src', 'thsrc'])) { b = kasten(ctx, 'src', inh(k, ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hat(k, 'kopf')) { b = kasten(ctx, 'kopf', inh(k, ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hat(k, 'goto')) { b = kasten(ctx, 'goto', inh(k, ctx), null); if (b) { out.push(b); return true; } return false; }
    if (hat(k, 'meta') && LW.kasten) {
      var ein = [];
      Array.prototype.forEach.call(k.children, function (c) {
        var kl2 = c.querySelector('small'); if (!kl2) return;
        var txt = inh(ohne(c, 'small, svg'), ctx);
        ein.push({ titel: nurText(kl2.textContent), text: LW.saeubern(txt) });
      });
      b = ein.length && kasten(ctx, 'meta', '', ein);
      if (b) { out.push(b); return true; }
      return false;
    }
    if (hat(k, 'scale') && LW.kasten) {
      var e2 = Array.prototype.map.call(k.children, function (c) {
        var bb = c.querySelector('b'); return { titel: bb ? nurText(bb.textContent) : '', text: LW.saeubern(inh(ohne(c, 'b:first-child'), ctx)) };
      });
      b = e2.length && kasten(ctx, 'scale', '', e2);
      if (b) { out.push(b); return true; }
      return false;
    }
    if (hat(k, 'agenda') && LW.kasten) {
      var e3 = [];
      Array.prototype.forEach.call(k.querySelectorAll('.ag'), function (ag) {
        var tb = ag.querySelector('.txt > b'), ts = ag.querySelector('.txt > span');
        var teil = Array.prototype.map.call(ag.querySelectorAll('.inpart > i'), function (i) { return inh(i, ctx); }).filter(function (x) { return !leerHtml(x); });
        var th = (ts ? inh(ts, ctx) : '') + (teil.length ? (ts ? '<br>' : '') + teil.join('<br>') : '');
        e3.push({ titel: tb ? nurText(tb.textContent) : '', text: th });
      });
      b = e3.length && kasten(ctx, 'agenda', '', e3);
      if (b) { out.push(b); return true; }
      return false;
    }
    if (hat(k, 'toc') && LW.dossier && LW.dossier.neuesVerzeichnis) {
      ctx.n.tocEintraege += k.querySelectorAll('.tr').length;
      ctx.z.verzeichnisse++;
      out.push(LW.dossier.neuesVerzeichnis('inhalt', 'Inhaltsverzeichnis', 2));
      return true;
    }
    if (hat(k, 'open')) { var oh = inh(k, ctx); if (!leerHtml(oh)) out.push(absatz(ctx, oh, 'hinweis')); return true; }
    if (hatEine(k, ['intro', 'more', 'example', 'finish'])) { var ph = inh(k, ctx); if (!leerHtml(ph)) out.push(absatz(ctx, ph)); return true; }
    return false;
  }

  /* ---------- 3. Zusammenbau ---------- */
  function seitenKnoten(wurzel) {
    var s = Array.prototype.slice.call(wurzel.querySelectorAll('section.page'));
    return s;
  }
  function titelAusName(name) {
    var t = String(name || '').replace(/^.*[\\/]/, '').replace(/\.html?$/i, '').replace(/[_]+/g, ' ').trim();
    return t || 'HTML-Dokument';
  }
  function sicherheit(wurzel, ctx) {
    var s = { skripte: wurzel.querySelectorAll('script').length, ereignisse: 0, javascriptLinks: 0, stile: wurzel.querySelectorAll('style, link[rel~=stylesheet]').length };
    Array.prototype.forEach.call(wurzel.querySelectorAll('*'), function (n) {
      Array.prototype.forEach.call(n.attributes, function (a) {
        if (/^on/i.test(a.name)) s.ereignisse++;
        else if (/^(href|src|action|formaction|xlink:href)$/i.test(a.name) && /^\s*(javascript|vbscript):/i.test(a.value)) s.javascriptLinks++;
      });
    });
    return s;
  }
  function sichtbarerText(dom) {
    var c = dom.body.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('script, style, noscript, template'), function (x) { x.parentNode.removeChild(x); });
    return nurText(c.textContent);
  }
  function quellZahlen(seiten, wurzel) {
    var r = { textarea: 0, checkbox: 0, radio: 0, input: 0 };
    seiten.forEach(function (s) {
      r.textarea += s.querySelectorAll('textarea').length;
      r.checkbox += s.querySelectorAll('input[type=checkbox]').length;
      r.radio += s.querySelectorAll('input[type=radio]').length;
    });
    return r;
  }

  function loeseVerweiseAuf(doc, ctx, zielVonId) {
    // imKasten: Der Baustein «Kasten» zeigt nur b, i, u, br. Querverweis und Sprung gehen dort nicht; der Text des Originals bleibt (Zahl fest).
    function ersetze(h, imKasten) {
      if (!h || h.indexOf(PLATZ) < 0) return h;
      return h.replace(new RegExp(PLATZ + '(\\d+)' + PLATZ_E, 'g'), function (_, nr) {
        var l = ctx.links[+nr], z = zielVonId[l.ziel];
        if (!z) { ctx.z.verweiseText++; return l.text; }
        if (imKasten) { ctx.z.verweiseKasten++; return l.text; }
        if (l.modus === 'ref' && z.kopf) { ctx.z.verweiseRef++; return '<span data-lw-ref="' + z.kopf + '" data-lw-form="seite">Seite</span>'; }
        ctx.z.verweiseSprung++;
        return '<a href="#' + (z.kopf || z.erster) + '">' + l.text + '</a>';
      });
    }
    function praefix(h) {   // «S. » direkt vor einem Querverweis entfällt: der Verweis schreibt «Seite N» selbst
      return h.replace(/(\bS\.|\bSeiten?)\s*(<span data-lw-ref=)/g, '$2');
    }
    function fertig(h, imKasten) { return LW.saeubern(imKasten ? ersetze(h, true) : praefix(ersetze(h, false))); }
    doc.seiten.forEach(function (s) { s.rahmen.forEach(function (r) { r.bloecke.forEach(function (b) {
      if (b.typ === 'absatz') b.html = fertig(b.html);
      else if (b.typ === 'tabelle') b.zeilen.forEach(function (zl) { zl.forEach(function (z) { if (z && !z.weg) z.html = fertig(z.html); }); });
      else if (b.typ === 'kasten') { if (b.text) b.text = fertig(b.text, true); (b.eintraege || []).forEach(function (e) { e.text = fertig(e.text, true); }); }
    }); }); });
  }

  H.lies = function (htmlText, opt) {
    opt = opt || {};
    var text = String(htmlText == null ? '' : htmlText);
    if (!text.trim()) throw fehler('Die Datei ist leer.');
    if (text.length > MAX_BYTES) throw fehler('Die Datei ist zu gross (über 40 MB).');
    // DOMParser: inert. Es läuft kein Skript, kein Bild und keine Schrift wird geladen.
    var dom = new DOMParser().parseFromString(text, 'text/html');
    if (!dom || !dom.body) throw fehler('Das ist keine lesbare HTML-Datei.');
    var seiten = seitenKnoten(dom);
    var d = LW.neuesDokument(opt.titel || '', 'dokument');
    var ctx = neuerKontext(d, text);
    var sich = sicherheit(dom, ctx);
    var titelKnoten = dom.querySelector('title');
    var titel = (titelKnoten && nurText(titelKnoten.textContent)) || opt.titel || '';
    var format;
    var abschnitte = [];   // { id, bloecke }
    if (seiten.length) {
      format = (dom.querySelector('.thumbs, .faden2, .band, .page-label')) ? 'lernpfad' : 'seiten';
      seiten.forEach(function (s) { var id = s.getAttribute('id'); if (id) ctx.ids[id] = 1; });
      var quelle = quellZahlen(seiten, dom);
      seiten.forEach(function (s) {
        var out = [];
        walk(s, ctx, out, hat(s, 'cover') ? { titel: true } : {});
        /* F3b (Ziel 6): Lösungsseite (LW.fassung.istLoesungsKnoten) gehört nur zur Lehrperson. Blockmarke statt Seitenmarke, weil der Text danach
           durch alle Seiten fliesst (H.fertigstellen); die leere Seite im Export der Lernenden nimmt LW.fassung.filtere weg (07-dossier.js). */
        var loesung = !!(LW.fassung && LW.fassung.istLoesungsKnoten && LW.fassung.istLoesungsKnoten(s));
        if (loesung) out.forEach(function (b) { b.fassung = 'lehr'; });
        abschnitte.push({ id: s.getAttribute('id') || '', bloecke: out, loesung: loesung });
      });
      ctx.quelle = quelle;
    } else {
      format = 'allgemein';
      var wurzel = dom.querySelector('main, article') || dom.body;
      var out2 = [];
      walk(wurzel, ctx, out2, {});
      abschnitte.push({ id: '', bloecke: out2 });
      ctx.quelle = { textarea: wurzel.querySelectorAll('textarea').length, checkbox: wurzel.querySelectorAll('input[type=checkbox]').length, radio: wurzel.querySelectorAll('input[type=radio]').length };
    }
    // Seiten bauen
    var leer = 0, zielVonId = {};
    d.seiten = [];
    abschnitte.forEach(function (a) {
      if (!a.bloecke.length) { leer++; return; }
      if (a.loesung) ctx.n.loesungsSeiten = (ctx.n.loesungsSeiten || 0) + 1;
      var s = LW.neueSeite(d, 'text'); s.rahmen[0].bloecke = a.bloecke; d.seiten.push(s);
      a.seite = s;
      var kopf = null;
      a.bloecke.forEach(function (b) { if (!kopf && b.typ === 'absatz' && d.vorlagen[b.vorlage] && d.vorlagen[b.vorlage].ebene > 0) kopf = b.id; });
      if (a.id) zielVonId[a.id] = { kopf: kopf, erster: a.bloecke[0].id };
    });
    ctx.n.leereSeiten = leer;
    if (!d.seiten.length) {
      if (sich.skripte && !sichtbarerText(dom)) throw fehler('Die Datei baut ihren Inhalt erst mit JavaScript auf. Das Lernwerkzeug führt keine Skripte aus und sieht darum keinen Text. Speichere die fertig angezeigte Seite als HTML (im Browser «Seite speichern unter») und versuche es noch einmal.');
      throw fehler('Die Datei enthält weder Text noch Tabellen noch Bilder, die sich übernehmen lassen.');
    }
    loeseVerweiseAuf(d, ctx, zielVonId);
    // Feldnamen eindeutig vergeben (jetzt, wo alle Blöcke im Dokument stehen)
    d.seiten.forEach(function (s) { s.rahmen[0].bloecke.forEach(function (b) { if (b.typ === 'feld') b.name = ''; }); });
    d.seiten.forEach(function (s) { s.rahmen[0].bloecke.forEach(function (b) { if (b.typ === 'feld') b.name = LW.feldName(d, b.beschriftung || b.art, b.id); }); });
    d.titel = titel || opt.titel || 'HTML-Dokument';
    if (dom.documentElement && dom.documentElement.getAttribute('lang') && /^(de|fr|it|en)/i.test(dom.documentElement.getAttribute('lang'))) { /* Sprache bleibt de-CH: das Lernwerkzeug prüft Deutsch */ }
    var bilder = [];
    d.seiten.forEach(function (s) { s.rahmen[0].bloecke.forEach(function (b) { if (b.typ === 'bild-roh') bilder.push(b); }); });
    var bericht = berichtBauen({ titel: d.titel, format: format, ctx: ctx, sich: sich, html: seiten.length || 1, lwSeiten: d.seiten.length, leer: leer });
    return { doc: d, bericht: bericht, bilder: bilder };
  };

  /* ---------- 4. Bericht (Deutsch) ---------- */
  function berichtBauen(a) {
    var z = a.ctx.z, n = a.ctx.n, q = a.ctx.quelle, s = a.sich;
    var ok = [], nicht = [], hin = [];
    var form = { lernpfad: 'Lernpfad-Dossier (Seiten mit Reitern und Fussleiste)', seiten: 'HTML mit Seiten (section.page)', allgemein: 'allgemeine HTML-Seite ohne Seiteneinteilung' }[a.format];
    ok.push('Format erkannt: ' + form + '.');
    ok.push(wort(a.html, 'Seite', 'Seiten') + ' im Original' + (a.format === 'allgemein' ? '' : ', ' + wort(a.lwSeiten, 'Seite', 'Seiten') + ' im Lernwerkzeug übernommen') + '.');
    if (z.ueberschriften) ok.push(wort(z.ueberschriften, 'Überschrift', 'Überschriften') + ' (Titelbalken der Seiten, h1 bis h6).');
    if (z.absaetze - z.ueberschriften - z.listenpunkte > 0) ok.push('Text: ' + wort(z.absaetze - z.ueberschriften - z.listenpunkte, 'Absatz', 'Absätze') + (z.listenpunkte ? ' und ' + wort(z.listenpunkte, 'Listenpunkt', 'Listenpunkte') : '') + '. Fett, kursiv, unterstrichen, hoch- und tiefgestellt bleiben.');
    else if (z.listenpunkte) ok.push(wort(z.listenpunkte, 'Listenpunkt', 'Listenpunkte') + '.');
    if (z.tabellen) ok.push(wort(z.tabellen, 'Tabelle', 'Tabellen') + ' (verbundene Zellen bleiben; die erste Zeile mit Kopfzellen wird zur Kopfzeile).');
    if (z.bilder) ok.push(wort(z.bilder, 'Bild', 'Bilder') + ' (eingebettete Bilder).');
    if (z.kasten) ok.push(wort(z.kasten, 'Baustein', 'Bausteine') + ' (Merken, Kernfrage, Kernsatz, Quelle, Schritte, Auftragskopf u. a.) als Baustein «Kasten» übernommen.');
    var felder = z.mehrzeilig + z.ankreuz + z.text;
    if (felder) ok.push(wort(felder, 'Ausfüllfeld', 'Ausfüllfelder') + ': ' + z.mehrzeilig + ' Textfelder, ' + z.ankreuz + ' Ankreuzfelder' + (z.text ? ', ' + z.text + ' einzeilige' : '') + '.');
    var inZellen = z.textInZellen + z.kaestchenInZellen + z.radioInZellen;
    if (inZellen) ok.push(inZellen + ' Eingabefelder in Tabellen: Textfelder bleiben als leere Zelle, Kästchen und Auswahlknöpfe stehen als «☐» in der Zelle (zum Ankreuzen von Hand oder in Word, kein Formularfeld).');
    if (z.verzeichnisse) ok.push('Inhaltsverzeichnis' + (n.tocEintraege ? ' (' + wort(n.tocEintraege, 'Eintrag', 'Einträge') + ' im Original)' : '') + ': durch ein berechnetes Verzeichnis ersetzt. Es rechnet die Seitenzahlen aus den Überschriften.');
    if (z.verweiseRef) ok.push(wort(z.verweiseRef, 'Seitenverweis', 'Seitenverweise') + ' als Querverweis «Seite N» übernommen. Die Nummer rechnet das Werkzeug neu.');
    if (z.verweiseSprung) ok.push(wort(z.verweiseSprung, 'Verweis', 'Verweise') + ' als Sprung übernommen (der Text ist wie im Original; Seitenzahlen darin bleiben fester Text und können nach dem Umbruch abweichen).');
    if (z.verweiseKasten) hin.push(wort(z.verweiseKasten, 'Seitenverweis', 'Seitenverweise') + ' in einem Baustein: Der Text steht wie im Original, die Seitenzahl ist fest und stimmt nach dem Umbruch vielleicht nicht mehr. Setze den Verweis bei Bedarf neu.');
    if (z.linksExtern) ok.push(wort(z.linksExtern, 'Webadresse', 'Webadressen') + ' (http, https, mailto) als Link.');
    // nicht übernommen
    if (n.rahmen) nicht.push(wort(n.rahmen, 'Seitenrahmen-Teil', 'Seitenrahmen-Teile') + ' (Daumenregister, Fusszeile mit rotem Faden, Hinweiskasten): Kopf- und Fusszeile des Lernwerkzeugs ersetzen sie.');
    if (n.pageLabel) nicht.push(wort(n.pageLabel, 'Seitenbeschriftung', 'Seitenbeschriftungen') + ' (z. B. «Wissen», «Auftrag» am Seitenrand): nicht übernommen.');
    if (n.symbole) nicht.push(wort(n.symbole, 'kleines Symbol oder Icon', 'kleine Symbole oder Icons') + ': nicht übernommen.');
    if (n.zeichnungen) nicht.push(wort(n.zeichnungen, 'gezeichnete Grafik (SVG)', 'gezeichnete Grafiken (SVG)') + ': nicht übernommen, der Text daneben ist da.');
    if (a.format !== 'allgemein') nicht.push('Gestaltung der Seiten: Farben, Raster, Spalten, Kacheln und Schriftarten des Dossiers gehen verloren. Der Inhalt steht untereinander; es gelten die Formatvorlagen des Lernwerkzeugs.');
    else nicht.push('Gestaltung (CSS): Farben, Spalten, Schriftarten gehen verloren. Es gelten die Formatvorlagen des Lernwerkzeugs.');
    if (s.skripte) nicht.push(wort(s.skripte, 'Skript', 'Skripte') + ' nicht ausgeführt und nicht übernommen (auch die Speicherung von Eingaben im Browser). Das Lernwerkzeug führt nie Code aus einer fremden Datei aus.');
    if (s.ereignisse) nicht.push(wort(s.ereignisse, 'Ereignis-Attribut', 'Ereignis-Attribute') + ' (z. B. onclick) verworfen.');
    if (s.javascriptLinks) nicht.push(wort(s.javascriptLinks, 'Adresse', 'Adressen') + ' mit «javascript:» verworfen.');
    if (z.bilderOhneAlt) hin.push(wort(z.bilderOhneAlt, 'Bild', 'Bilder') + ' ohne Alternativtext. Ergänze ihn im Dokument.');
    if (n.bilderExtern) nicht.push(wort(n.bilderExtern, 'Bild', 'Bilder') + ' mit Web-Adresse: nicht geladen (das Werkzeug holt nichts aus dem Netz). Speichere das Bild in die HTML-Datei ein oder füge es von Hand ein.');
    if (n.bilderDatei) nicht.push(wort(n.bilderDatei, 'Bild', 'Bilder') + ' als eigene Datei neben der HTML-Datei: nicht übernommen (eine einzelne Datei sieht den Ordner nicht).');
    if (n.eingebettet) nicht.push(wort(n.eingebettet, 'eingebettetes Element', 'eingebettete Elemente') + ' (Video, Audio, Rahmen, Plugin): nicht übernommen.');
    if (n.feldAndere) nicht.push(wort(n.feldAndere, 'andere Eingabe-Element', 'andere Eingabe-Elemente') + ' (Auswahllisten, Knöpfe u. a.): nicht übernommen.');
    if (n.linksWeg) nicht.push(wort(n.linksWeg, 'Link', 'Links') + ' auf eine Stelle ausserhalb des Dokuments oder mit unzulässiger Adresse: nur der Text bleibt.');
    if (z.verweiseText) nicht.push(wort(z.verweiseText, 'Seitenverweis', 'Seitenverweise') + ' auf eine Seite, die es nicht mehr gibt (leere Seite): nur der Text bleibt.');
    if (n.loesungsSeiten) ok.push(wort(n.loesungsSeiten, 'Lösungsseite', 'Lösungsseiten') + ' als «Nur Lehrperson» markiert: Sie fehlen in der Fassung für Lernende (Export, Schau, Ansicht «Lernende»).');
    if (n.leereSeiten) nicht.push(wort(n.leereSeiten, 'Seite', 'Seiten') + ' ohne übernehmbaren Inhalt: weggelassen.');
    // Kontrolle gegen das Original
    var gefunden = z.mehrzeilig + z.textInZellen, gk = z.ankreuz - z.radioBlock + z.kaestchenInZellen, gr = z.radioBlock + z.radioInZellen;
    var abw = [];
    if (q.textarea !== gefunden) abw.push('Textfelder: ' + q.textarea + ' im Original, ' + gefunden + ' erfasst');
    if (q.checkbox !== gk) abw.push('Kästchen: ' + q.checkbox + ' im Original, ' + gk + ' erfasst');
    if (q.radio !== gr) abw.push('Auswahlknöpfe: ' + q.radio + ' im Original, ' + gr + ' erfasst');
    if (abw.length) nicht.push('Nicht alle Eingabefelder wurden gefunden (' + abw.join('; ') + '). Sie liegen vermutlich in einem Teil, der übersprungen wurde.');
    else if (q.textarea + q.checkbox + q.radio) hin.push('Kontrolle: Alle ' + q.textarea + ' Textfelder, ' + q.checkbox + ' Kästchen und ' + q.radio + ' Auswahlknöpfe des Originals sind erfasst.');
    if (z.radioBlock || z.radioInZellen) hin.push('Auswahlknöpfe (nur ein Knopf je Gruppe) sind jetzt einzelne Kästchen: Die Regel «nur eines» gilt nicht mehr.');
    hin.push('Die Seiten wurden neu verteilt, wenn ein Abschnitt zu lang für eine Seite war. Seitenzahlen im Text rechnet das Werkzeug neu, wo ein Querverweis steht.');
    var allgemein = 'Immer verloren gehen: Farben, Schriftarten, Raster und Spalten, Animationen, Skripte, Seitenränder des Originals.';
    return { titel: a.titel, format: a.format, uebernommen: ok, nichtUebernommen: nicht, hinweise: hin, allgemein: allgemein,
      zahlen: { seitenOriginal: a.html, seiten: a.lwSeiten, ueberschriften: z.ueberschriften, absaetze: z.absaetze, listenpunkte: z.listenpunkte, tabellen: z.tabellen, bilder: z.bilder, bausteine: z.kasten,
        mehrzeilig: z.mehrzeilig, ankreuz: z.ankreuz, textfelderInTabellen: z.textInZellen, kaestchenInTabellen: z.kaestchenInZellen, auswahlInTabellen: z.radioInZellen,
        verzeichnisse: z.verzeichnisse, verweiseRef: z.verweiseRef, verweiseSprung: z.verweiseSprung, verweiseKasten: z.verweiseKasten, tocEintraege: n.tocEintraege, skripte: s.skripte, original: q } };
  }

  /* ---------- 5. Bilder, Seiten verteilen, speichern ---------- */
  function schriftenLaden() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['400 11pt Inter', '700 11pt Inter', 'italic 400 11pt Inter'].map(function (f) { return document.fonts.load(f).catch(function () {}); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  }
  H.bilderEinsetzen = function (res) {
    var d = res.doc, ctxBild = {}, fehlerZahl = {}, kette = Promise.resolve(), geholt = 0;
    res.bilder.forEach(function (roh) {
      kette = kette.then(function () {
        var key = roh.src;
        if (!ctxBild[key]) ctxBild[key] = LW.medien.ausDataUrl(roh.src, 'html-bild').then(function (m) { return LW.medien.speichere(m, d.id); }).then(null, function () { return null; });
        return ctxBild[key];
      }).then(function (med) {
        roh.__med = med;
        if (!med) { var typ = ((/^data:([^;,]+)/.exec(roh.src) || [])[1] || 'unbekannt').replace(/^image\/(x-)?/, '').toUpperCase(); fehlerZahl[typ] = (fehlerZahl[typ] || 0) + 1; return; }
        geholt++;
      });
    });
    return kette.then(function () {
      d.seiten.forEach(function (s) {
        var bl = s.rahmen[0].bloecke;
        s.rahmen[0].bloecke = bl.map(function (b) {
          if (b.typ !== 'bild-roh') return b;
          var med = b.__med; if (!med) return null;
          var br = Math.min(SATZ_B, med.bpx * 25.4 / 96), v = med.hpx / med.bpx;
          if (br * v > BILD_H_MAX) br = BILD_H_MAX / v;
          var nb = LW.neuerBildblock(med, Math.round(br * 10) / 10);
          nb.id = b.id; nb.alt = String(b.alt || '').slice(0, 1000);
          return nb;
        }).filter(Boolean);
      });
      Object.keys(fehlerZahl).forEach(function (f) {
        res.bericht.nichtUebernommen.push(wort(fehlerZahl[f], 'Bild', 'Bilder') + ' im Format ' + f + ' oder beschädigt: nicht übernommen.');
      });
      d.seiten = d.seiten.filter(function (s) { return s.rahmen[0].bloecke.length; });
      return res;
    });
  };

  function istUeberschrift(doc, b) { var v = b.typ === 'absatz' && doc.vorlagen[b.vorlage]; return !!v && (v.ebene > 0 || b.vorlage === 'titel'); }
  /* Jeder Abschnitt (eine Seite des Originals) beginnt auf einer neuen Seite; was nicht passt, läuft auf Folgeseiten. */
  H.verteilen = function (doc) {
    var abschnitte = doc.seiten.map(function (s) { return s.rahmen[0].bloecke; });
    return schriftenLaden().then(function () {
      var vorlage = doc.seiten[0].rahmen[0];
      var huelle = document.createElement('div');
      huelle.setAttribute('aria-hidden', 'true'); huelle.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden;pointer-events:none';
      var stil = document.createElement('style'); stil.textContent = LW.vorlagenCss(doc); huelle.appendChild(stil);
      document.body.appendChild(huelle);
      var behalten = doc.seiten.slice();
      function ueberlauf(bloecke) {
        var seite = { id: 's_mess', layout: 'text', notizen: '', rahmen: [{ id: 'r_mess', typ: 'text', platzhalter: null, rolle: 'haupt', x: vorlage.x, y: vorlage.y, b: vorlage.b, h: vorlage.h, bloecke: bloecke }] };
        doc.seiten.push(seite); LW.dossier.vergiss();
        try {
          var sEl = LW.editor.rendereSeite(seite, { doc: doc }); huelle.appendChild(sEl);
          var r = sEl.querySelector('.lw-rahmen'), u = r.scrollHeight - r.clientHeight;
          huelle.removeChild(sEl); return u;
        } finally { doc.seiten.pop(); LW.dossier.vergiss(); }
      }
      var ergebnis = [], zuVoll = [], fortsetzung = [];   // fortsetzung[i]: Seite i setzt den Text der Vorseite fort (Rest desselben Abschnitts)
      try {
        abschnitte.forEach(function (items) {
          var cur = [], teile = [];
          function abschliessen(mitRest) {
            if (!cur.length) return;
            var rest = [];
            if (mitRest) while (cur.length > 1 && istUeberschrift(doc, cur[cur.length - 1])) rest.unshift(cur.pop());
            teile.push(cur); cur = rest;
          }
          items.forEach(function (it) {
            var probe = cur.concat([it]);
            if (ueberlauf(probe) <= 2) { cur = probe; return; }
            if (cur.length) abschliessen(true);
            cur.push(it);
            if (cur.length === 1 && ueberlauf(cur) > 2) zuVoll.push(ergebnis.length + teile.length);
          });
          abschliessen(false);
          teile.forEach(function (t, ti) { ergebnis.push(t); fortsetzung.push(ti > 0); });
        });
      } finally { huelle.remove(); doc.seiten = behalten; }
      doc.seiten = ergebnis.map(function (bl) { var s = LW.neueSeite(doc, 'text'); s.rahmen[0].bloecke = bl; return s; });
      LW.dossier.vergiss();
      /* voll[seitenId]: die Seite lief über, ihr Rest steht auf der nächsten (für den Textfluss: dort kein Seitenumbruch davor, 06b-story.js hauptstoryBilden) */
      var voll = {};
      doc.seiten.forEach(function (s, i) { if (i > 0 && fortsetzung[i]) voll[doc.seiten[i - 1].id] = true; });
      return { zuVoll: zuVoll, voll: voll };
    });
  };

  /* X-04a: Einzige Stelle nach dem Bauen des Dokuments und vor dem Speichern. Heute: getrennte Rahmen je Seite (rahmen.bloecke nur
     ganz zugewiesen, nie push/splice: Story-sicher, 06b-story.js). H.MIT_FLUSS (seit M1-1 an): der Text aller Seiten wird eine Hauptstory
     (LW.story.hauptstoryBilden) und fliesst. opt.voll (aus H.verteilen): Seiten, deren Rest auf der nächsten steht; dort setzt der Fluss
     keinen Seitenumbruch (sonst bliebe jede Folgeseite eines langen Abschnitts bei ihrem Block stehen). Jeder Abschnitt beginnt weiter auf einer neuen Seite.
     Rückweg: LW.importHtml.MIT_FLUSS = false. Gibt zurück, ob der Fluss eingeschaltet wurde (false auch bei Fehler; der Text bleibt dann auf getrennten Seiten). */
  H.MIT_FLUSS = true;
  H.fertigstellen = function (doc, opt) {
    if (!H.MIT_FLUSS || !LW.story || typeof LW.story.hauptstoryBilden !== 'function') return false;
    try { LW.story.hauptstoryBilden(doc, { voll: (opt && opt.voll) || {} }); return true; }
    catch (e) { console.warn('LW HTML-Import: Textfluss nicht eingeschaltet', e); return false; }
  };
  H.ausText = function (htmlText, dateiname, opt) {
    opt = opt || {};
    var res;
    try { res = H.lies(htmlText, { titel: titelAusName(dateiname) }); } catch (e) { return Promise.reject(e); }
    var d = res.doc;
    return H.bilderEinsetzen(res).then(function () {
      if (!d.seiten.length) throw fehler('Das Dokument enthält nur Bilder, die der Browser nicht lesen kann. Es wurde nichts übernommen.');
      var vorher = d.seiten.length;
      return H.verteilen(d).then(function (v) {
        var fliesst = H.fertigstellen(d, v);
        if (d.seiten.length !== vorher) res.bericht.hinweise.push('Der Text brauchte mehr Platz: ' + vorher + ' Abschnitte sind jetzt ' + (fliesst ? 'rund ' : '') + d.seiten.length + ' Seiten' + (fliesst ? '; der Textfluss führt die Seitenzahl beim Öffnen nach.' : '.'));
        if (v.zuVoll.length) res.bericht.hinweise.push('Seite ' + v.zuVoll.map(function (n) { return n + 1; }).join(', ') + ': ein einzelner Block (z. B. eine lange Tabelle) ist höher als eine Seite. Das Werkzeug meldet dort «Seite zu voll».');
        res.bericht.zahlen.seiten = d.seiten.length;
        if (fliesst) res.bericht.hinweise.push('Der Text fliesst durch alle Seiten (Textfluss): Wenn du vorne etwas einfügst, rutscht der Rest nach.');
        return LW.ablage.speichern(d);
      });
    }).then(function () {
      if (opt.oeffnen === false) return null;
      return LW.oeffne(d.id);
    }).then(function () { return { docId: d.id, bericht: res.bericht, doc: d }; }, function (e) {
      return LW.ablage.loeschen(d.id).catch(function () {}).then(function () { throw e; });
    });
  };

  /* ---------- 6. Oberfläche ---------- */
  function zeigeBericht(r, name) {
    function liste(l) { return el('ul', { class: 'lw-text-leise' }, l.map(function (t) { return el('li', { text: t }); })); }
    var teile = [el('h3', { text: 'Übernommen' }), liste(r.uebernommen), el('h3', { text: 'Nicht übernommen' })];
    teile.push(r.nichtUebernommen.length ? liste(r.nichtUebernommen) : el('p', { class: 'lw-text-leise', text: 'Nichts Wesentliches.' }));
    teile.push(el('p', { class: 'lw-text-leise', text: r.allgemein }));
    teile.push(el('h3', { text: 'Gut zu wissen' })); teile.push(liste(r.hinweise));
    ui.dialog({ titel: 'HTML-Datei übernommen', breite: 560, inhalt: el('div', { class: 'lw-feldgruppe lw-hi-bericht', data: { datei: name } }, teile),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
  }
  /* Bericht des Lernpfad-Imports (Text von LW.lpImport.textBericht) im Berichtsdialog zeigen; nichts gekürzt */
  function zeigeLpBericht(bericht, name) {
    if (!bericht || !LW.lpImport || !LW.lpImport.textBericht || !ui.bericht) return;
    var text;
    try { text = LW.lpImport.textBericht(bericht); } catch (e) { console.warn('LW HTML-Import: Bericht', e); return; }
    var zeilen = String(text).split('\n').filter(function (t) { return t.trim(); }).map(function (t) {
      return { art: /⚠|^Geduldet|nicht umgewandelt|nicht anwendbar/.test(t) ? 'hinweis' : 'ok', text: t };
    });
    ui.bericht('Bericht zur Übernahme', zeilen, { einleitung: '«' + name + '» ist übernommen. Das hat das Werkzeug in der Datei gefunden und übernommen:' });
  }
  /* U1c: eine Datei übernehmen (Rumpf des früheren change-Handlers, Einzug unverändert gelassen). Aufruf aus waehle() und aus LW.importDatei (16-rahmen.js). */
  function nimmDatei(f) {
      if (!f) return;
      if (f.size > MAX_BYTES) { ui.toast('Die Datei ist zu gross (über ' + Math.round(MAX_BYTES / 1048576) + ' MB). Es wurde nichts verändert.', 'fehler'); return; }
      var fort = null;
      function start() {
        if (fort) return;
        fort = ui.fortschritt ? ui.fortschritt('HTML-Datei wird gelesen …') : null;
        if (!fort) ui.toast('HTML-Datei wird gelesen …', 'hinweis');
      }
      /* Lernpfad-Dossier (Issue #16, U1a): Mit «Frei gestalten» (LW.lpFrei) startet die Übernahme ohne Dialog.
         Die drei anderen Wege bleiben hinter «Anders übernehmen …» in der Meldung erreichbar. Ohne LW.lpFrei bleibt der Dialog mit allen Wegen. */
      var kannBearbeitbar = !!(LW.lpImport && LW.lernpfad && LW.lpZeichner);
      var kannFrei = !!(LW.lpFrei && LW.lpFrei.uebernimm);
      /* Dialog mit den Wegen; mitFrei = false: ohne «Frei gestalten» (nach «Anders übernehmen …» oder wenn es LW.lpFrei nicht gibt). */
      function fragModus(mitFrei) {
        return new Promise(function (ok) {
          var g = false;
          var knoepfe = [{ text: 'Abbrechen', art: 'ghost' }, { text: 'In Bausteine umwandeln', art: 'ghost', aktion: function () { g = true; ok('bausteine'); } },
                         { text: 'Original 1:1', art: 'ghost', aktion: function () { g = true; ok('original'); } }];
          if (kannBearbeitbar) knoepfe.push({ text: 'Bearbeitbar übernehmen', art: mitFrei ? 'ghost' : 'haupt', aktion: function () { g = true; ok('bearbeitbar'); } });
          else if (!mitFrei) knoepfe[2].art = 'haupt';
          if (mitFrei) knoepfe.push({ text: 'Frei gestalten', art: 'haupt', aktion: function () { g = true; ok('frei'); } });
          ui.dialog({ titel: mitFrei || !kannFrei ? 'Lernpfad-Dossier übernehmen' : 'Dossier anders übernehmen', breite: 560, inhalt: el('div', { class: 'lw-feldgruppe' }, [
            el('p', { text: mitFrei || !kannFrei ? 'Wie soll das Dossier ins Lernwerkzeug kommen?' : 'Auf welchem Weg soll dieselbe Datei übernommen werden? Das schon frei übernommene Dokument bleibt bestehen, das neue kommt dazu.' }),
            mitFrei ? el('p', { class: 'lw-text-leise', text: '«Frei gestalten» (empfohlen): Jedes Element des Dossiers wird ein eigener Rahmen. Du kannst alles einzeln verschieben, vergrössern, umfärben und umschriften, wie in InDesign. Das Übernehmen dauert bei vielen Seiten einen Moment.' }) : null,
            kannBearbeitbar ? el('p', { class: 'lw-text-leise', text: '«Bearbeitbar übernehmen»: Das Dossier sieht aus wie im Original und lässt sich bearbeiten: Text direkt auf der Seite, Seiten und Bausteine, Prüfregeln und Exporte.' }) : null,
            el('p', { class: 'lw-text-leise', text: '«Original 1:1»: Es sieht genau aus wie die Datei. Du kannst Text ändern, speichern und als PDF drucken. Prüfregeln, Formatvorlagen und Word/PowerPoint gibt es dafür nicht.' }),
            el('p', { class: 'lw-text-leise', text: '«In Bausteine umwandeln»: Alles wird bearbeitbar wie ein eigenes Dokument, mit allen Exporten. Die Gestaltung des Dossiers geht dabei verloren.' })].filter(Boolean)),
            knoepfe: knoepfe, beimSchliessen: function () { if (!g) ok(null); } });
        });
      }
      /* Übernimmt den Text auf dem gewählten Weg. Rückgabe: null oder das Ergebnis von H.ausText (dann zeigt der Aufrufer den Bericht). */
      function modus(w, text) {
        if (w === 'original') return LW.htmlDossier.ausText(text, f.name).then(function () { if (fort) fort.fertig('Dossier im Original übernommen: ' + f.name, 'ok'); else ui.toast('Dossier im Original übernommen.', 'ok'); return null; });
        if (w === 'bearbeitbar') return LW.lernpfad.uebernimm(text, f.name).then(function (r) {
          var t = 'Dossier übernommen: ' + r.doc.seiten.length + ' Seiten, bearbeitbar.';
          if (fort) fort.weg();
          fort = null;
          if (r.bericht && LW.lpImport && LW.lpImport.textBericht && ui.bericht) ui.toast(t, 'ok', { dauer: 15000, knoepfe: [{ text: 'Bericht zeigen', aktion: function () { zeigeLpBericht(r.bericht, f.name); } }] });
          else ui.toast(t, 'ok');
          return null;
        });
        if (w === 'frei') return LW.lpFrei.uebernimm(text, f.name, { fortschritt: function (t, x) { if (fort) { fort.text(t); if (x != null) fort.anteil(x); } } }).then(function (r) {
          var t = 'Dossier frei übernommen: ' + r.doc.seiten.length + ' Seiten, jedes Element ein eigener Rahmen.';
          if (fort) fort.weg();
          fort = null;
          var knoepfe = [];
          if (r.bericht && LW.lpFrei.berichtZeilen && ui.bericht) knoepfe.push({ text: 'Bericht zeigen', aktion: function () { ui.bericht('Bericht zur freien Übernahme', LW.lpFrei.berichtZeilen(r.bericht), { einleitung: '«' + f.name + '» ist übernommen. Das hat das Werkzeug in der Datei gefunden und umgesetzt:' }); } });
          knoepfe.push({ text: 'Anders übernehmen …', aktion: function () { anders(text); } });
          ui.toast(t, 'ok', { bleibt: true, knoepfe: knoepfe });   // bleibt, bis man sie schliesst (Entscheid Auftraggeber, PR #22)
          return null;
        });
        return H.ausText(text, f.name);
      }
      function ergebnis(r) {
        if (r) { if (fort) fort.fertig('HTML-Datei übernommen: ' + f.name, 'ok'); zeigeBericht(r.bericht, f.name); }
        else if (fort) fort.weg();
      }
      function fehler(e) {
        console.error('LW HTML-Import', e);
        if (e && (e.klar || e.name === 'Verlust') && e.message) {
          var t = e.message + ' Es wurde nichts verändert.';
          if (fort) fort.fertig(t, 'fehler'); else ui.toast(t, 'fehler');
          return;
        }
        var was = 'Die Datei konnte nicht gelesen werden, es wurde nichts verändert';
        if (fort) fort.fehler(was, e);
        else if (ui.fehler) ui.fehler(was, e);
        else ui.toast(was + '. Versuche es noch einmal.', 'fehler');
      }
      /* «Anders übernehmen …»: dieselbe Datei auf einem der drei übrigen Wege. Das frei übernommene Dokument bleibt, das neue kommt dazu. */
      function anders(text) {
        var lauf2 = function () { fort = null; return fragModus(false).then(function (w) {
          if (!w) return null;
          start();
          return modus(w, text);
        }).then(ergebnis).catch(fehler); };
        if (LW.einmal) LW.einmal('import.html', 'Das Übernehmen der HTML-Datei', lauf2); else lauf2();
      }
      var lauf = function () { return f.arrayBuffer().then(function (ab) {
        var bytes = new Uint8Array(ab); pruefeKopf(bytes);
        var text = H.dekodiere(bytes);
        var istLp = LW.htmlDossier && LW.htmlDossier.istLernpfad(text);
        var wahl = !istLp ? Promise.resolve('bausteine') : kannFrei ? Promise.resolve('frei') : fragModus(false);
        return wahl.then(function (w) {
          if (!w) return null;
          start();
          return modus(w, text);
        });
      }).then(ergebnis).catch(fehler); };
      if (LW.einmal) LW.einmal('import.html', 'Das Übernehmen der HTML-Datei', lauf); else lauf();
  }
  function waehle() {
    var eingabe = el('input', { type: 'file', accept: '.html,.htm,text/html' });
    eingabe.addEventListener('change', function () { nimmDatei(eingabe.files && eingabe.files[0]); });
    eingabe.click();
    return true;
  }
  H.nimmDatei = nimmDatei;
  H.pruefeKopf = pruefeKopf;
  LW.befehl('import.html', { titel: 'HTML-Dossier übernehmen', ausfuehren: waehle });
})();

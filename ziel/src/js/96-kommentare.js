/* == 96-kommentare.js: Kommentare wie in Word (W12). Besitzer: Paket C (Etappe 6) ==
   Modell genau nach AUFBAU §18: doc.kommentare = [{ id, autor, zeit, text, erledigt, antworten: [{ id, autor, zeit, text }], anker }].
   Textstelle: <span data-lw-kommentar="ID"> im Blocktext (auch Tabellenzelle, auch über mehrere Absätze: dann trägt jeder Absatz einen span mit derselben ID).
   Objekt: anker = { typ: 'objekt', seitenId, rahmenId }. Wo die Stelle heute steht, wird immer aus dem Dokument gelesen (der Anker ist nur der Stand beim Anlegen).
   Anzeige: Spalte #lw-kommentare rechts neben der Arbeitsfläche (eigenes Element in .lw-ed-mitte), Hinterlegung nur per CSS unter #lw-seiten (nie in PDF, Druck, Vorführung).
   Jede Handlung ist ein Rückgängig-Schritt. Im Modus «Lernende» und bei nur lesen: nichts zu sehen, nichts anzulegen.
   Kopien: Eine Kommentar-ID steht nie doppelt. Seite duplizieren, Bausteine, kopierte Rahmen (LW.aendern) und Einfügen aus der Zwischenablage verlieren die Marke in der Kopie;
   Ausschneiden und Einfügen nimmt den Kommentar mit. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, D = LW.dossier;
  var K = LW.kommentare = {};
  var ATTR = 'data-lw-kommentar', FEST = 'span[data-lw-fn],span[data-lw-ref]';
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
  var KUERZEL = MAC ? '⌥⌘A' : 'Ctrl+Alt+M';
  var gemerkt = LW.ablage.gemerkt('kommentare', {}) || {};
  var an = typeof gemerkt.an === 'boolean' ? gemerkt.an : null;   // null = noch nie umgeschaltet: Spalte zeigt sich, sobald das Dokument Kommentare hat
  var person = 'Ich';
  var wurzel = null, kopfTitel = null, kopfZahl = null, kopfSeite = null, listeEl = null, stilEl = null;
  var aktivId = null, entwurf = null, letzteSig = null, timer = null;

  /* ---------- Hilfen ---------- */
  function doc() { return LW.zustand.doc; }
  function O() { return LW.objekte; }
  function wort(d) { return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function eng(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function kurz(t, n) { t = eng(t); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; }
  function sauberText(t) { return String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim(); }
  function css(id) { return window.CSS && CSS.escape ? CSS.escape(id) : String(id).replace(/["\\\]]/g, '\\$&'); }
  function hatApi() { return typeof CSS !== 'undefined' && !!CSS.highlights && typeof window.Highlight === 'function'; }
  function seitenEl() { return document.getElementById('lw-seiten'); }
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function zeitText(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return zwei(d.getDate()) + '.' + zwei(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + zwei(d.getHours()) + ':' + zwei(d.getMinutes());
  }
  function grund() {
    var d = doc();
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Im Modus «Lernende» gibt es keine Kommentare.';
    if (d.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen. Kommentare gibt es dort nicht.';
    return true;
  }
  function moeglich() { return grund() === true; }
  function liste0(d) { return d && Array.isArray(d.kommentare) ? d.kommentare.filter(function (k) { return k && k.id; }) : []; }
  function hol(d, id) { return liste0(d).filter(function (k) { return k.id === id; })[0] || null; }
  function tpl(html) { var t = document.createElement('template'); t.innerHTML = String(html || ''); return t; }
  function alsHtml(t) { var h = t.content.ownerDocument.createElement('div'); h.appendChild(t.content); return h.innerHTML; }
  function entpacke(sp) { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); }
  /* Entfernt Marken aus Inline-HTML. weg(id) -> true: diese Marke auflösen. Gibt das HTML unverändert zurück, wenn nichts zu tun ist. */
  function ohneMarken(html, weg) {
    if (!html || html.indexOf(ATTR) < 0) return html;
    var t = tpl(html), n = 0;
    Array.prototype.slice.call(t.content.querySelectorAll('span[' + ATTR + ']')).forEach(function (sp) { if (weg(sp.getAttribute(ATTR))) { entpacke(sp); n += 1; } });
    return n ? alsHtml(t) : html;
  }
  K.ohneMarken = function (html, id) { return ohneMarken(html, function (x) { return id == null || x === id; }); };

  /* ---------- Name der Person (Fähigkeit «user», sonst «Ich») ---------- */
  K.name = function () { return person; };
  K.nameSetzen = function (n) { n = eng(n).slice(0, 80); person = n || 'Ich'; plane(); return person; };
  LW.faehigkeit('user').then(function (u) {
    if (!u) return;
    var namen = ['name', 'displayName', 'fullName'], i = 0;
    (function naechster() {
      if (i >= namen.length) return;
      var v = u[namen[i++]];
      Promise.resolve().then(function () { return typeof v === 'function' ? v.call(u) : v; }).then(function (w) {
        if (typeof w === 'string' && eng(w)) K.nameSetzen(w); else naechster();
      }, naechster);
    })();
  }, function () { /* ohne Konto bleibt es bei «Ich» */ });

  /* ---------- Wo stehen die Marken? (immer aus dem Dokument gelesen) ---------- */
  var orteVon = null, orteKarte = null;
  function orte(d, frisch) {
    if (!frisch && orteVon === d && orteKarte) return orteKarte;
    var out = {};
    (d.seiten || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        if ((r.typ && r.typ !== 'text') || !Array.isArray(r.bloecke)) return;
        r.bloecke.forEach(function (b, bi) {
          if (!LW.istTextblock(b)) return;
          D.htmlStellen(b).forEach(function (st, zi) {
            if (!st.html || st.html.indexOf(ATTR) < 0) return;
            var t = tpl(st.html), w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT, null), n, pos = 0;
            while ((n = w.nextNode())) {
              for (var p = n.parentNode; p && p.getAttribute; p = p.parentNode) {
                var id = p.getAttribute(ATTR);
                if (!id) continue;
                if (!out[id]) out[id] = { seitenId: s.id, si: si, rahmenId: r.id, blockId: b.id, text: '', bloecke: {}, key: [si, +r.y || 0, +r.x || 0, bi, zi, pos] };
                out[id].text += n.nodeValue; out[id].bloecke[b.id] = true;
              }
              pos += n.nodeValue.length;
            }
          });
        });
      });
    });
    if (!frisch) { orteVon = d; orteKarte = out; }
    return out;
  }
  function vergiss() { orteVon = null; orteKarte = null; }
  function vergleiche(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; } return 0; }
  /* Alle Kommentare in der Reihenfolge der Stellen: [{ k, id, typ, fehlt, seitenId (null = Seite gibt es nicht mehr), si, rahmenId, blockId, zitat }] */
  K.liste = function (d) {
    d = d || doc();
    if (!d) return [];
    var o = orte(d), seitenNr = {};
    (d.seiten || []).forEach(function (s, i) { seitenNr[s.id] = i; });
    return liste0(d).map(function (k, i) {
      var a = k.anker || {}, e = { k: k, id: k.id, typ: a.typ === 'objekt' ? 'objekt' : 'text', fehlt: false, seitenId: null, si: -1, rahmenId: a.rahmenId || null, blockId: null, zitat: eng(a.zitat) };
      if (e.typ === 'objekt') {
        var f = O() && a.rahmenId ? O().finde(a.rahmenId, d) : null;
        if (f) { e.seitenId = f.seite.id; e.si = f.si; e.key = [f.si, +f.rahmen.y || 0, +f.rahmen.x || 0, -1, 0, 0, i]; }
        else e.fehlt = true;
      } else if (o[k.id]) {
        var x = o[k.id];
        e.seitenId = x.seitenId; e.si = x.si; e.rahmenId = x.rahmenId; e.blockId = x.blockId; e.zitat = eng(x.text); e.key = x.key.concat([i]);
      } else e.fehlt = true;
      if (e.fehlt) {
        var si = a.seitenId != null && seitenNr[a.seitenId] != null ? seitenNr[a.seitenId] : -1;
        e.seitenId = si >= 0 ? a.seitenId : null; e.si = si;
        e.key = [si >= 0 ? si : 1e9, 1e9, 1e9, 0, 0, 0, i];
      }
      return e;
    }).sort(function (x, y) { return vergleiche(x.key, y.key); });
  };
  K.offen = function (d) { return liste0(d || doc()).filter(function (k) { return !k.erledigt; }).length; };
  K.aktiv = function () { return aktivId; };

  /* ---------- Keine doppelte Kommentar-ID: Kopien verlieren die Marke ----------
     Jede Änderung über LW.aendern (ausser dem Tippen selbst) wird geprüft: Steht eine Marke in einem NEUEN Block (Kennung gab es vorher nicht) und
     gibt es dieselbe Marke noch in einem alten Block, ist der neue eine Kopie (Seite duplizieren, Baustein, kopierter Rahmen). Marken ohne Kommentar
     im Dokument (aus einem anderen Dokument kopiert) gehen in neuen Blöcken ebenfalls weg. Verschobene Blöcke behalten ihre Kennung und damit den Kommentar. */
  function blockIds(d) { var ids = {}; D.jederBlock(d, function (b) { if (b && b.id) ids[b.id] = true; }); return ids; }
  /* Nur die Blöcke der genannten Seiten (opt.seiten von LW.aendern: nur dort kann sich etwas ändern) */
  function blockIdsSeiten(d, seitenIds) {
    var ids = {};
    (d.seiten || []).forEach(function (s) {
      if (seitenIds.indexOf(s.id) < 0) return;
      (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && b.id) ids[b.id] = true; }); });
    });
    return ids;
  }
  /* nur (optional): Kennungen der Seiten, auf denen neue Blöcke entstehen können (opt.seiten und neue Seiten); sonst gilt das ganze Dokument */
  function raeumeKopien(d, vorher, nur) {
    function istNeu(b, ctx) { return !vorher[b.id] && (!nur || nur.indexOf(ctx.seite.id) >= 0); }
    if (nur) {   // Schnelltest: Steht in einem neuen Textblock überhaupt eine Marke? Sonst gibt es nichts zu tun.
      var hat = false;
      (d.seiten || []).forEach(function (s) {
        if (hat || nur.indexOf(s.id) < 0) return;
        (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) {
          if (hat || !b || vorher[b.id] || !LW.istTextblock(b)) return;
          if (D.htmlStellen(b).some(function (st) { return st.html && st.html.indexOf(ATTR) >= 0; })) hat = true;
        }); });
      });
      if (!hat) return;
    }
    var bekannt = {}; liste0(d).forEach(function (k) { bekannt[k.id] = true; });
    var neue = [], alt = {};
    D.jederBlock(d, function (b, ctx) {
      if (!LW.istTextblock(b)) return;
      var stellen = D.htmlStellen(b).filter(function (st) { return st.html && st.html.indexOf(ATTR) >= 0; });
      if (!stellen.length) return;
      if (istNeu(b, ctx)) { neue.push(stellen); return; }
      stellen.forEach(function (st) { Array.prototype.forEach.call(tpl(st.html).content.querySelectorAll('span[' + ATTR + ']'), function (sp) { alt[sp.getAttribute(ATTR)] = true; }); });
    });
    neue.forEach(function (stellen) { stellen.forEach(function (st) { var h = ohneMarken(st.html, function (id) { return !bekannt[id] || alt[id]; }); if (h !== st.html) st.setze(h); }); });
  }
  var aendernKern = LW.aendern;
  LW.aendern = function (titel, fn, opt) {
    var d = doc();
    if (!d || (opt && opt.ausSync) || typeof fn !== 'function') return aendernKern.apply(this, arguments);
    var seiten = opt && Array.isArray(opt.seiten) ? opt.seiten : null;   // nur diese Seiten werden vom Schritt erfasst; Neues kann nur dort entstehen
    return aendernKern.call(this, titel, function (dd) {
      var vorSeiten = null, vorher;
      if (seiten) { vorSeiten = {}; dd.seiten.forEach(function (s) { vorSeiten[s.id] = true; }); vorher = blockIdsSeiten(dd, seiten); }
      else vorher = blockIds(dd);
      fn(dd);
      var nur = null;
      if (seiten) { nur = seiten.slice(); dd.seiten.forEach(function (s) { if (!vorSeiten[s.id] && nur.indexOf(s.id) < 0) nur.push(s.id); }); }
      try { raeumeKopien(dd, vorher, nur); } catch (e) { console.error('LW Kommentare', e); }
    }, opt);
  };
  /* Einfügen aus der Zwischenablage: Marken, die es im Dokument schon gibt (Kopie) oder deren Kommentar es hier nicht gibt, kommen ohne Marke an.
     Ausgeschnittener Text (Marke steht nirgends mehr, Kommentar ist noch in der Liste) behält sie: Der Kommentar wandert mit.
     Der Browser wirft beim Einfügen fremde span weg. Darum reisen die Marken, die bleiben sollen, als Zeichenpaar mit (Anfang, Ende, je mit der
     Kommentar-ID) und werden gleich danach im selben Rückgängig-Schritt wieder zu span. */
  /* Zeichenpaar: Anfang = \uE000 + Kommentar-ID + \uE001, Ende = \uE002 + Kommentar-ID + \uE001. Umgewandelt wird nur, was genau so aussieht,
     dessen ID beim Einfügen gesetzt wurde und was in derselben Textstelle als Paar (gleich viele Anfänge und Enden) vorkommt.
     Alle anderen Zeichen aus dem privaten Bereich (z. B. Symbolschriften aus Word) bleiben unberührt stehen. */
  var ZA = '\uE000', ZM = '\uE001', ZE = '\uE002';
  function zeichenRe() { return /([\uE000\uE002])([^\uE000-\uE002<>"\s]{1,80})\uE001/g; }
  function markenAusZeichen(ids) {
    function eigen(text) {   // -> { id: [anfaenge, enden] } nur für unsere IDs
      var z = {}, re = zeichenRe(), x;
      while ((x = re.exec(text))) if (ids.indexOf(x[2]) >= 0) { z[x[2]] = z[x[2]] || [0, 0]; z[x[2]][x[1] === ZA ? 0 : 1] += 1; }
      return z;
    }
    var m = E.merkeAuswahl();
    if (m && m.a) {
      var eh = einheitAus({ blockId: m.a.block, zelle: m.a.zelle }), ab = 0, re0 = zeichenRe(), x0, vorn = eh ? (eh.textContent || '').slice(0, m.a.pos) : '';
      while ((x0 = re0.exec(vorn))) if (ids.indexOf(x0[2]) >= 0) ab += x0[0].length;
      m = { a: { block: m.a.block, zelle: m.a.zelle, pos: m.a.pos - ab } }; m.b = m.a;
    }
    function tun(d) {
      D.jederBlock(d, function (b) {
        if (!LW.istTextblock(b)) return;
        D.htmlStellen(b).forEach(function (st) {
          if (!st.html || st.html.indexOf(ZM) < 0) return;
          var t = tpl(st.html), od = t.content.ownerDocument, zahl = eigen(t.content.textContent || '');
          if (!Object.keys(zahl).length) return;
          var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT, null), n, alle = [], offen = null;
          while ((n = w.nextNode())) alle.push(n);
          alle.forEach(function (kn) {
            var s = kn.nodeValue, f = od.createDocumentFragment(), re = zeichenRe(), x, pos = 0;
            function stueck(text) {
              if (!text) return;
              var tx = od.createTextNode(text);
              if (offen) { var sp = od.createElement('span'); sp.setAttribute(ATTR, offen); sp.appendChild(tx); f.appendChild(sp); } else f.appendChild(tx);
            }
            while ((x = re.exec(s))) {
              if (ids.indexOf(x[2]) < 0) continue;            // fremd: bleibt als Text stehen
              stueck(s.slice(pos, x.index)); pos = x.index + x[0].length;
              var paar = zahl[x[2]][0] === zahl[x[2]][1];     // ohne Gegenstück: Zeichen weg, aber keine Marke
              offen = x[1] === ZA && paar ? x[2] : null;
            }
            stueck(s.slice(pos));
            kn.parentNode.replaceChild(f, kn);
          });
          st.setze(alsHtml(t));
        });
      });
    }
    if (!LW.aendern('Einfügen', tun, { anhaengen: true })) LW.aendern('Einfügen', tun);
    if (m) E.setzeAuswahl(m);
  }
  var eigenesEinfuegen = false;
  document.addEventListener('paste', function (e) {
    if (eigenesEinfuegen) return;
    var z = e.target && e.target.nodeType === 3 ? e.target.parentNode : e.target;
    if (!z || !z.closest || !z.closest('#lw-seiten .lw-rahmen')) return;
    var cd = e.clipboardData, html = cd ? cd.getData('text/html') : '';
    if (!html || html.indexOf(ATTR) < 0 || !doc()) return;
    E.syncAusDom();
    var d = doc(), da = orte(d, true), bekannt = {}, behalten = [];
    liste0(d).forEach(function (k) { bekannt[k.id] = true; });
    var t = tpl(html), od = t.content.ownerDocument;
    Array.prototype.slice.call(t.content.querySelectorAll('span[' + ATTR + ']')).forEach(function (sp) {
      var id = sp.getAttribute(ATTR), i = behalten.indexOf(id);
      if (bekannt[id] && !da[id] && !/[\uE000-\uE002<>"\s]/.test(id) && id.length <= 80) {
        if (i < 0) behalten.push(id);
        sp.insertBefore(od.createTextNode(ZA + id + ZM), sp.firstChild);
        sp.appendChild(od.createTextNode(ZE + id + ZM));
      }
      entpacke(sp);
    });
    var neu = alsHtml(t), text = cd.getData('text/plain') || '', ev = null;
    try {
      var dt = new DataTransfer(); dt.setData('text/html', neu); dt.setData('text/plain', text);
      ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      if (!ev.clipboardData || ev.clipboardData.getData('text/html') !== neu) ev = null;
    } catch (err) { ev = null; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (ev) {
      eigenesEinfuegen = true;
      try { e.target.dispatchEvent(ev); } finally { eigenesEinfuegen = false; }
      if (behalten.length) markenAusZeichen(behalten);
      return;
    }
    /* Browser ohne eigene Zwischenablage-Ereignisse: als reiner Text einfügen (ohne Marke, ohne Format) */
    E.domBefehl('Einfügen', function () { document.execCommand('insertText', false, text || (t.content.textContent || '').replace(zeichenRe(), '')); });
  }, true);

  /* ---------- Textstellen: Einheit (Absatz oder Zelle) und Zeichenplätze, Fussnotenziffern und Verweise zählen nicht ---------- */
  function einheitVon(n) {
    n = n && n.nodeType === 3 ? n.parentNode : n;
    var e = n && n.closest ? n.closest('.lw-rahmen td, .lw-rahmen th, .lw-rahmen > p[data-block]') : null;
    return e && !e.closest('.lw-fest') ? e : null;
  }
  function knoten(einheit) {
    var w = document.createTreeWalker(einheit, NodeFilter.SHOW_TEXT, null), n, out = [], pos = 0;
    while ((n = w.nextNode())) {
      if (n.parentElement && n.parentElement.closest(FEST)) continue;
      out.push({ n: n, a: pos, b: pos + n.nodeValue.length }); pos += n.nodeValue.length;
    }
    return out;
  }
  function stelleVon(einheit, a, b) {
    var blockEl = einheit.closest('[data-block]');
    if (!blockEl) return null;
    var zelle = einheit !== blockEl ? [einheit.parentNode.rowIndex, einheit.cellIndex] : null;
    return { blockId: blockEl.getAttribute('data-block'), zelle: zelle, start: a, ende: b };
  }
  function einheitAus(st) {
    var s = seitenEl(), b = s ? s.querySelector('[data-block="' + css(st.blockId) + '"]') : null;
    if (!b || !st.zelle) return b;
    var tr = b.rows && b.rows[st.zelle[0]];
    return tr && tr.cells[st.zelle[1]] ? tr.cells[st.zelle[1]] : null;
  }
  function bereichAus(st) {
    var e = einheitAus(st); if (!e) return null;
    var ks = knoten(e), r = document.createRange(), a = null, b = null;
    ks.forEach(function (k) {
      if (!a && st.start >= k.a && st.start < k.b) a = [k.n, st.start - k.a];
      if (st.ende > k.a && st.ende <= k.b) b = [k.n, st.ende - k.a];
    });
    if (!a || !b) return null;
    try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); } catch (err) { return null; }
    return r;
  }
  /* Markierung -> Stellen je Absatz oder Zelle */
  function stellenAusBereich(r, rahmenEl) {
    var out = [];
    Array.prototype.forEach.call(rahmenEl.querySelectorAll('td, th, p[data-block]'), function (e) {
      if (einheitVon(e) !== e || !r.intersectsNode(e)) return;
      var a = -1, b = -1;
      knoten(e).forEach(function (k) {
        if (!r.intersectsNode(k.n)) return;
        var s = k.n === r.startContainer ? r.startOffset : 0, x = k.n === r.endContainer ? r.endOffset : k.n.nodeValue.length;
        if (x <= s) return;
        if (a < 0) a = k.a + s;
        b = k.a + x;
      });
      if (a >= 0 && b > a) { var st = stelleVon(e, a, b); if (st) out.push(st); }
    });
    return out;
  }
  /* Schreibmarke -> das Wort, in dem oder an dem sie steht */
  var WORTZEICHEN = /[\p{L}\p{N}­'’\-]/u;
  function wortStelle(r) {
    var e = einheitVon(r.startContainer); if (!e) return null;
    var ks = knoten(e), text = '', pos = 0, gefunden = false;
    ks.forEach(function (k) {
      text += k.n.nodeValue;
      if (gefunden) return;
      if (k.n === r.startContainer) { pos = k.a + r.startOffset; gefunden = true; }
      else if (r.comparePoint(k.n, k.n.nodeValue.length) < 0) pos = k.b;
      else gefunden = true;
    });
    var a = pos, b = pos;
    while (a > 0 && WORTZEICHEN.test(text.charAt(a - 1))) a -= 1;
    while (b < text.length && WORTZEICHEN.test(text.charAt(b))) b += 1;
    while (a < b && /['’\-­]/.test(text.charAt(a))) a += 1;
    while (b > a && /['’\-­]/.test(text.charAt(b - 1))) b -= 1;
    if (b <= a) return null;
    var st = stelleVon(e, a, b);
    if (st) st.text = text.slice(a, b);
    return st;
  }
  function textDerStellen(stellen) {
    return stellen.map(function (st) { var r = bereichAus(st); return r ? r.toString() : ''; }).join(' ');
  }
  /* Setzt die Marke im DOM (innerhalb von E.domBefehl): jeder Textknoten der Stelle bekommt einen span */
  function umschliesse(st, id) {
    var e = einheitAus(st); if (!e) return 0;
    var n = 0;
    knoten(e).forEach(function (k) {
      var a = Math.max(st.start, k.a), b = Math.min(st.ende, k.b);
      if (b <= a) return;
      var kn = k.n;
      if (b < k.b) kn.splitText(b - k.a);
      if (a > k.a) kn = kn.splitText(a - k.a);
      var sp = document.createElement('span'); sp.setAttribute(ATTR, id);
      kn.parentNode.insertBefore(sp, kn); sp.appendChild(kn); n += 1;
    });
    return n;
  }

  /* ---------- Handlungen am Modell (je ein Rückgängig-Schritt) ---------- */
  function neuerEintrag(text, anker) { return { id: LW.neueId('k'), autor: person, zeit: LW.jetzt(), text: text, erledigt: false, antworten: [], anker: anker }; }
  function anlegenText(stellen, text) {
    var e0 = einheitAus(stellen[0]), rEl = e0 && e0.closest('.lw-rahmen'), sEl = rEl && rEl.closest('.lw-seite');
    var r0 = bereichAus(stellen[0]);
    if (!rEl || !sEl || !r0) { ui.toast('Die Stelle gibt es nicht mehr. Markiere den Text noch einmal.', 'hinweis'); return null; }
    var eintrag = neuerEintrag(text, { typ: 'text', seitenId: sEl.getAttribute('data-seite'), rahmenId: rEl.getAttribute('data-rahmen'), blockId: stellen[0].blockId, zitat: kurz(textDerStellen(stellen), 300) });
    if (rEl.isContentEditable && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r0);
    var gesetzt = 0;
    var ok = E.domBefehl('Kommentar einfügen', function () {
      stellen.forEach(function (st) { gesetzt += umschliesse(st, eintrag.id); });
      var letzte = seitenEl().querySelectorAll('span[' + ATTR + '="' + css(eintrag.id) + '"]');
      if (letzte.length) { var r = document.createRange(); r.selectNodeContents(letzte[letzte.length - 1]); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
    });
    if (!ok || !gesetzt || !orte(doc(), true)[eintrag.id]) { ui.toast('Der Kommentar liess sich an dieser Stelle nicht setzen.', 'fehler'); return null; }
    /* gehört zum selben Schritt wie die Marke im Text */
    var ok2 = LW.aendern('Kommentar einfügen', function (d) { if (!Array.isArray(d.kommentare)) d.kommentare = []; d.kommentare.push(eintrag); }, { anhaengen: true, seiten: [] });
    if (!ok2) { LW.rueckgaengig(); ui.toast('Der Kommentar liess sich nicht speichern.', 'fehler'); return null; }
    return eintrag.id;
  }
  function anlegenObjekt(rahmenId, seitenId, text) {
    var eintrag = neuerEintrag(text, { typ: 'objekt', seitenId: seitenId, rahmenId: rahmenId });
    var ok = LW.aendern('Kommentar einfügen', function (d) { if (!Array.isArray(d.kommentare)) d.kommentare = []; d.kommentare.push(eintrag); }, { seiten: [] });
    return ok ? eintrag.id : null;
  }
  K.antworte = function (id, text) {
    text = sauberText(text);
    if (!moeglich() || !text || !hol(doc(), id)) return false;
    return LW.aendern('Auf Kommentar antworten', function (d) {
      var k = hol(d, id); if (!Array.isArray(k.antworten)) k.antworten = [];
      k.antworten.push({ id: LW.neueId('k'), autor: person, zeit: LW.jetzt(), text: text });
    }, { seiten: [] });
  };
  K.aendere = function (id, text, antwortId) {
    text = sauberText(text);
    if (!moeglich() || !text || !hol(doc(), id)) return false;
    return LW.aendern(antwortId ? 'Antwort ändern' : 'Kommentar ändern', function (d) {
      var k = hol(d, id), z = antwortId ? (k.antworten || []).filter(function (a) { return a.id === antwortId; })[0] : k;
      if (z) z.text = text;
    }, { seiten: [] });
  };
  K.loescheAntwort = function (id, antwortId) {   // nur die eine Antwort, der Faden bleibt
    var k = hol(doc(), id);
    if (!moeglich() || !k || !(k.antworten || []).some(function (a) { return a.id === antwortId; })) return false;
    return LW.aendern('Antwort löschen', function (d) { var z = hol(d, id); z.antworten = z.antworten.filter(function (a) { return a.id !== antwortId; }); }, { seiten: [] });
  };
  K.erledige = function (id, wert) {
    if (!moeglich() || !hol(doc(), id)) return false;
    return LW.aendern(wert ? 'Kommentar erledigen' : 'Kommentar wieder öffnen', function (d) { hol(d, id).erledigt = !!wert; }, { seiten: [] });
  };
  K.loesche = function (id) {
    if (!moeglich() || !hol(doc(), id)) return false;
    var d0 = doc(), seiten = [];
    E.syncAusDom();
    D.jederBlock(d0, function (b, o) { D.htmlStellen(b).forEach(function (st) { if (st.html && st.html.indexOf(ATTR + '="' + id + '"') >= 0 && seiten.indexOf(o.seite.id) < 0) seiten.push(o.seite.id); }); });
    var ok = LW.aendern('Kommentar löschen', function (d) {
      d.kommentare = d.kommentare.filter(function (k) { return !k || k.id !== id; });
      D.jederBlock(d, function (b) { D.htmlStellen(b).forEach(function (st) { var h = ohneMarken(st.html, function (x) { return x === id; }); if (h !== st.html) st.setze(h); }); });
    }, { seiten: seiten });
    if (ok && aktivId === id) aktivId = null;
    return ok;
  };

  /* ---------- Neuer Kommentar: Stelle bestimmen, Entwurf in der Spalte ---------- */
  function neu() {
    var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (doc().schutz) { ui.toast((LW.gesperrt && LW.gesperrt()) || 'Das Dokument ist geschützt. Hebe zuerst den Schutz auf.', 'hinweis'); return false; }   // lesen geht, anlegen nicht
    E.syncAusDom();
    var gew = O() ? O().gewaehlt() : [], ziel = null;
    if (gew.length) {
      var f = O().finde(gew[0]);
      if (f) ziel = { typ: 'objekt', rahmenId: f.rahmen.id, seitenId: f.seite.id, zitat: objektName(f.rahmen) };
    }
    if (!ziel) {
      if (E.festGewaehlt()) { ui.toast('An einem Bild oder Feld im Textfluss geht kein Kommentar. Markiere den Text daneben.', 'hinweis'); return false; }
      var a = E.auswahl();
      if (!a.rahmenId || !a.range) { ui.toast('Markiere zuerst Text oder wähle ein Objekt, zu dem du etwas schreiben willst.', 'hinweis'); return false; }
      var stellen;
      if (a.range.collapsed) {
        var w = wortStelle(a.range);
        if (!w) { ui.toast('Hier steht kein Wort. Markiere Text oder setze die Schreibmarke in ein Wort.', 'hinweis'); return false; }
        stellen = [w];
      } else {
        stellen = stellenAusBereich(a.range, a.rahmenEl);
        if (!stellen.length || !eng(textDerStellen(stellen))) { ui.toast('In der Markierung steht kein Text. Markiere Text, zu dem du etwas schreiben willst.', 'hinweis'); return false; }
      }
      ziel = { typ: 'text', stellen: stellen, seitenId: a.seitenId, zitat: kurz(textDerStellen(stellen), 300) };
    }
    if (!K.sichtbar()) setze(true);
    entwurf = { art: 'neu', ziel: ziel, text: '', fokus: true };
    if (LW.zustand.seitenId !== ziel.seitenId) LW.zustand.seitenId = ziel.seitenId;
    zeichne(true);
    return true;
  }
  function objektName(r) {
    var def = LW.rahmentypen && LW.rahmentypen[r.typ], t = '';
    try { t = def && def.text ? eng(def.text(r)) : ''; } catch (e) { t = ''; }
    var name = r.typ === 'text' || !r.typ ? 'Textfeld' : def && def.name ? def.name : 'Objekt';
    if (!t && (r.typ === 'text' || !r.typ)) t = eng((r.bloecke || []).map(function (b) { return D.htmlStellen(b).map(function (st) { return LW.textAus(st.html); }).join(' '); }).join(' '));
    return t ? name + ' «' + kurz(t, 60) + '»' : eng(r.alt) ? name + ' «' + kurz(r.alt, 60) + '»' : name;
  }
  function entwurfSpeichern() {
    if (!entwurf || entwurf.art !== 'neu') return false;
    var text = sauberText(entwurf.text), z = entwurf.ziel, id;
    if (!text) return false;
    var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    entwurf = null; maleEntwurf();
    id = z.typ === 'objekt' ? anlegenObjekt(z.rahmenId, z.seitenId, text) : anlegenText(z.stellen, text);
    if (id) aktivId = id;
    zeichne(true);
    return !!id;
  }
  function entwurfWeg(zurueckInText) {
    var e = entwurf; entwurf = null; maleEntwurf(); zeichne(true);
    if (!zurueckInText || !e) return;
    if (e.art === 'neu' && e.ziel.typ === 'text') {
      var r = bereichAus(e.ziel.stellen[0]), rEl = r && einheitVon(r.startContainer) && einheitVon(r.startContainer).closest('.lw-rahmen');
      if (r && rEl) { rEl.focus({ preventScroll: true }); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    } else if (e.id) fokusKarte(e.id);
  }
  K.neu = function (text) {   // für Tests und andere Module: Kommentar an der Auswahl mit fertigem Text -> id | false
    if (!neu()) return false;
    entwurf.text = String(text || '');
    if (!sauberText(entwurf.text)) { entwurfWeg(false); return false; }
    var vorher = liste0(doc()).length;
    entwurfSpeichern();
    var l = liste0(doc());
    return l.length > vorher ? l[l.length - 1].id : false;
  };

  /* ---------- Stelle zeigen, Kommentar hervorheben, blättern ---------- */
  function spansVon(id) { var s = seitenEl(); return s ? Array.prototype.slice.call(s.querySelectorAll('span[' + ATTR + '="' + css(id) + '"]')) : []; }
  function zeigeStelle(e) {
    if (!e) return false;
    if (e.fehlt) { if (e.seitenId) E.zeige(e.seitenId); return false; }
    if (e.typ === 'objekt') { E.zeige(e.seitenId); if (O()) O().waehle([e.rahmenId], { fokus: false }); return true; }
    if (O() && O().gewaehlt().length) O().abwaehlen();
    E.zeige(e.seitenId, e.blockId);
    var sp = spansVon(e.id);
    if (!sp.length) return false;
    var r = document.createRange();
    r.setStart(sp[0], 0); r.setEnd(sp[sp.length - 1], sp[sp.length - 1].childNodes.length);
    var rEl = sp[0].closest('.lw-rahmen');
    if (rEl && rEl.isContentEditable && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    return true;
  }
  function eintragVon(id) { return K.liste().filter(function (e) { return e.id === id; })[0] || null; }
  K.waehle = function (id, opt) {   // hebt den Kommentar hervor; opt.stelle: zeigt und markiert auch die Stelle
    var e = id ? eintragVon(id) : null;
    aktivId = e ? e.id : null;
    if (e && opt && opt.stelle) { waehlt = true; try { zeigeStelle(e); } finally { waehlt = false; } }
    zeichne();
    if (e) { var karte = karteVon(e.id); if (karte && karte.scrollIntoView) karte.scrollIntoView({ block: 'nearest' }); }
    return !!e;
  };
  function gehe(richtung) {
    var d = doc();
    if (!d) return false;
    if (grund() !== true) { ui.toast(grund(), 'hinweis'); return false; }
    var l = K.liste();
    if (!l.length) { ui.toast('In diesem Dokument gibt es keine Kommentare.', 'hinweis'); return false; }
    var i = -1;
    l.forEach(function (e, n) { if (e.id === aktivId) i = n; });
    if (i < 0) {   // noch keiner gewählt: der erste ab der sichtbaren Seite (rückwärts: der letzte davor)
      var si = LW.seitenNr(LW.zustand.seitenId);
      if (richtung > 0) { i = -1; for (var a = 0; a < l.length; a++) if (l[a].si >= si) { i = a - 1; break; } if (i === -1 && !(l[0].si >= si)) i = l.length - 1; }
      else { i = l.length; for (var b = l.length - 1; b >= 0; b--) if (l[b].si >= 0 && l[b].si <= si) { i = b + 1; break; } }
    }
    var ziel = l[(i + richtung + l.length) % l.length];
    if (!K.sichtbar()) setze(true);
    K.waehle(ziel.id, { stelle: true });
    return ziel.id;
  }
  /* Klick oder Schreibmarke im Text: den Kommentar der Stelle hervorheben */
  var waehlt = false;
  function ausAuswahl() {
    if (!K.sichtbar() || entwurf || waehlt) return;
    var sel = window.getSelection(), id = null, imText = false;
    if (sel.rangeCount) {
      var n = sel.getRangeAt(0).startContainer, e = n && n.nodeType === 3 ? n.parentNode : n;
      if (e && e.closest && e.closest('#lw-seiten')) {
        imText = !!e.closest('.lw-rahmen');
        var sp = e.closest('span[' + ATTR + ']');
        if (!sp && sel.isCollapsed && n.nodeType === 3 && sel.getRangeAt(0).startOffset === n.nodeValue.length) {   // Schreibmarke direkt vor der Marke
          var nx = n.nextSibling; if (nx && nx.nodeType === 1 && nx.hasAttribute(ATTR)) sp = nx;
        }
        if (sp) id = sp.getAttribute(ATTR);
      }
    }
    var gew = O() ? O().gewaehlt() : [];
    if (!id && gew.length) liste0(doc()).forEach(function (k) { if (!id && k.anker && k.anker.typ === 'objekt' && gew.indexOf(k.anker.rahmenId) >= 0) id = k.id; });
    if (id && hol(doc(), id)) { if (id !== aktivId) K.waehle(id); }
    else if ((imText && document.activeElement && document.activeElement.closest && document.activeElement.closest('#lw-seiten')) && aktivId) { aktivId = null; zeichne(); }
  }

  /* ---------- Spalte ---------- */
  function baue() {
    if (wurzel) return true;
    var mitte = document.querySelector('.lw-ed-mitte');
    if (!mitte) return false;
    kopfTitel = el('h2', { class: 'lw-km-titel', text: 'Kommentare' });
    kopfZahl = el('span', { class: 'lw-zaehlmarke lw-km-zahl', data: { km: 'offen' } });
    kopfSeite = el('span', { class: 'lw-text-leise lw-km-seite', data: { km: 'seite' } });
    var kn = function (sym, titel, befehl) { var b = ui.symbolknopf(sym, titel, function () { LW.fuehreAus(befehl); }); b.setAttribute('data-km', befehl); return b; };
    var neuKn = kn('plus', 'Neuer Kommentar (' + KUERZEL + ')', 'kommentar.neu');
    neuKn.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Markierung im Text behalten
    listeEl = el('div', { class: 'lw-km-liste', role: 'list' });
    wurzel = el('aside', { id: 'lw-kommentare', class: 'lw-kommentare lw-glas lw-glas--vorn', 'aria-label': 'Kommentare', hidden: 'hidden' }, [
      el('div', { class: 'lw-km-kopf' }, [
        el('div', { class: 'lw-km-kopfzeile' }, [kopfTitel, el('span', { class: 'lw-km-luft' }),
          kn('hoch', 'Vorheriger Kommentar', 'kommentar.vorheriger'), kn('runter', 'Nächster Kommentar', 'kommentar.naechster'), neuKn,
          kn('schliessen', 'Kommentare ausblenden', 'kommentar.zeigen')]),
        el('div', { class: 'lw-km-stand' }, [kopfZahl, kopfSeite])
      ]),
      listeEl
    ]);
    mitte.appendChild(wurzel);
    stilEl = el('style', { id: 'lw-kommentare-stil' });
    document.head.appendChild(stilEl);
    return true;
  }
  K.sichtbar = function () { return !!wurzel && !wurzel.hidden; };
  function sollZeigen() {
    if (!moeglich()) return false;
    return an === null ? liste0(doc()).length > 0 : an;
  }
  function setze(wert) {
    an = !!wert;
    LW.ablage.merke('kommentare', { an: an });
    if (!an && entwurf) entwurf = null;
    zeichne(true);
    LW.melde('befehl-neu');
  }
  K.zeige = function (wert) { setze(wert === undefined ? true : wert); return K.sichtbar(); };
  function karteVon(id) { return listeEl ? listeEl.querySelector('.lw-km-karte[data-kommentar="' + css(id) + '"]') : null; }
  function fokusKarte(id) { var k = karteVon(id); if (k) k.focus({ preventScroll: false }); }

  /* Schreibfeld in der Spalte (neu, antworten, ändern): ⌘/Ctrl+Enter speichert, Esc bricht ab */
  function schreibfeld(label, knopfText, speichern, abbrechen) {
    var id = 'lw-km-feld-' + (entwurf.id || 'neu') + (entwurf.antwortId ? '-' + entwurf.antwortId : '');
    var feld = el('textarea', { class: 'lw-eingabe lw-km-feld', id: id, rows: '3', lang: 'de-CH', spellcheck: 'true', 'aria-label': label, data: { km: 'feld' } });
    feld.value = entwurf.text || '';
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    function los() {
      if (!sauberText(feld.value)) { fehler.textContent = 'Schreib zuerst einen Text.'; fehler.hidden = false; feld.setAttribute('aria-invalid', 'true'); feld.focus(); return; }
      entwurf.text = feld.value; speichern();
    }
    feld.addEventListener('input', function () { if (entwurf) entwurf.text = feld.value; if (!fehler.hidden) { fehler.hidden = true; feld.removeAttribute('aria-invalid'); } });
    feld.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); los(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); abbrechen(); }
    });
    var kS = ui.knopf(knopfText, 'klein', los); kS.setAttribute('data-km', 'speichern'); kS.title = knopfText + ' (' + (MAC ? '⌘' : 'Ctrl+') + 'Enter)';
    var kA = ui.knopf('Abbrechen', 'klein', abbrechen); kA.classList.add('lw-knopf--leise'); kA.setAttribute('data-km', 'abbrechen');
    return { el: el('div', { class: 'lw-km-schreiben' }, [el('label', { class: 'lw-km-label', for: id, text: label }), feld, fehler, el('div', { class: 'lw-km-knoepfe' }, [kS, kA])]), feld: feld };
  }
  function kopfzeile(autor, zeit) {
    return el('div', { class: 'lw-km-wer' }, [el('span', { class: 'lw-km-autor', text: autor || 'Ohne Namen' }), el('time', { class: 'lw-km-zeit', datetime: zeit || '', text: zeitText(zeit) })]);
  }
  function schutzGrund() { var d = doc(); return d && d.schutz ? ((LW.gesperrt && LW.gesperrt()) || 'Das Dokument ist geschützt. Hebe zuerst den Schutz auf.') : null; }
  function aktionsKnopf(text, name, aktion, gesperrt) {
    gesperrt = schutzGrund() || gesperrt;
    var b = ui.knopf(text, 'klein', function (ev) { ev.stopPropagation(); if (gesperrt) { ui.toast(gesperrt, 'hinweis'); return; } aktion(); });
    b.classList.add('lw-knopf--leise'); b.setAttribute('data-km', name);
    if (gesperrt) { b.setAttribute('aria-disabled', 'true'); b.title = gesperrt; }
    return b;
  }
  function beginne(art, id, text, antwortId) { entwurf = { art: art, id: id, antwortId: antwortId || null, text: text || '', fokus: true }; aktivId = id; zeichne(true); }
  function karte(e) {
    var k = e.k, eigen = k.autor === person, antworten = Array.isArray(k.antworten) ? k.antworten : [];
    var a = el('article', { class: 'lw-km-karte', role: 'listitem', tabindex: '0', data: { kommentar: k.id, erledigt: k.erledigt ? 'ja' : 'nein', fehlt: e.fehlt ? 'ja' : 'nein', typ: e.typ },
      'aria-label': 'Kommentar von ' + (k.autor || 'Ohne Namen') + ', ' + zeitText(k.zeit) + (k.erledigt ? ', erledigt' : '') + (e.fehlt ? ', Stelle gelöscht' : '') });
    if (k.id === aktivId) a.setAttribute('aria-current', 'true');
    a.appendChild(kopfzeile(k.autor, k.zeit));
    if (k.erledigt) a.appendChild(el('span', { class: 'lw-km-marke', data: { km: 'erledigt-marke' }, text: 'Erledigt' }));
    if (e.fehlt) {
      a.appendChild(el('p', { class: 'lw-km-stelle', data: { km: 'stelle-geloescht' } }, [el('b', { text: 'Stelle gelöscht' }), e.zitat ? el('span', { class: 'lw-km-zitat', text: ' «' + kurz(e.zitat, 160) + '»' }) : null]));
    } else if (e.typ === 'objekt') {
      var f = O() ? O().finde(e.rahmenId) : null;
      a.appendChild(el('p', { class: 'lw-km-stelle', data: { km: 'stelle' } }, el('span', { class: 'lw-km-zitat', text: 'Zu: ' + (f ? objektName(f.rahmen) : 'Objekt') })));
    } else if (e.zitat) a.appendChild(el('p', { class: 'lw-km-stelle', data: { km: 'stelle' } }, el('span', { class: 'lw-km-zitat', text: '«' + kurz(e.zitat, 90) + '»' })));
    var schreibt = entwurf && entwurf.id === k.id ? entwurf : null, feldInfo = null;
    if (schreibt && schreibt.art === 'aendern' && !schreibt.antwortId) {
      feldInfo = schreibfeld('Kommentar ändern', 'Speichern', function () { var t = entwurf.text; entwurf = null; K.aendere(k.id, t); zeichne(true); fokusKarte(k.id); }, function () { entwurfWeg(true); });
      a.appendChild(feldInfo.el);
    } else a.appendChild(el('p', { class: 'lw-km-text', data: { km: 'text' }, text: k.text || '' }));
    if (antworten.length) {
      var box = el('div', { class: 'lw-km-antworten', role: 'list', 'aria-label': 'Antworten' });
      antworten.forEach(function (aw) {
        var z = el('div', { class: 'lw-km-antwort', role: 'listitem', data: { antwort: aw.id } }, [kopfzeile(aw.autor, aw.zeit)]);
        if (schreibt && schreibt.art === 'aendern' && schreibt.antwortId === aw.id) {
          feldInfo = schreibfeld('Antwort ändern', 'Speichern', function () { var t = entwurf.text; entwurf = null; K.aendere(k.id, t, aw.id); zeichne(true); fokusKarte(k.id); }, function () { entwurfWeg(true); });
          z.appendChild(feldInfo.el);
        } else {
          z.appendChild(el('p', { class: 'lw-km-text', text: aw.text || '' }));
          if (!schreibt) {
            var fremd = aw.autor === person ? null : 'Nur die eigene Antwort kannst du ändern oder löschen. Diese ist von ' + (aw.autor || 'jemand anderem') + '.';
            z.appendChild(el('div', { class: 'lw-km-knoepfe' }, [
              aktionsKnopf('Bearbeiten', 'antwort-bearbeiten', function () { beginne('aendern', k.id, aw.text, aw.id); }, fremd),
              aktionsKnopf('Löschen', 'antwort-loeschen', function () { if (K.loescheAntwort(k.id, aw.id)) { if (ui.geloescht) ui.geloescht('Antwort gelöscht.'); else ui.toast('Antwort gelöscht. Mit ⌘Z holst du sie zurück.', 'ok'); fokusKarte(k.id); } }, fremd)
            ]));
          }
        }
        box.appendChild(z);
      });
      a.appendChild(box);
    }
    if (schreibt && schreibt.art === 'antwort') {
      feldInfo = schreibfeld('Antwort', 'Antworten', function () { var t = entwurf.text; entwurf = null; K.antworte(k.id, t); zeichne(true); fokusKarte(k.id); }, function () { entwurfWeg(true); });
      a.appendChild(feldInfo.el);
    } else if (!schreibt) {
      a.appendChild(el('div', { class: 'lw-km-knoepfe' }, [
        aktionsKnopf('Antworten', 'antworten', function () { beginne('antwort', k.id, ''); }),
        aktionsKnopf(k.erledigt ? 'Wieder öffnen' : 'Erledigt', 'erledigt', function () { K.erledige(k.id, !k.erledigt); fokusKarte(k.id); }),
        aktionsKnopf('Bearbeiten', 'bearbeiten', function () { beginne('aendern', k.id, k.text); }, eigen ? null : 'Nur den eigenen Kommentar kannst du ändern. Dieser ist von ' + (k.autor || 'jemand anderem') + '.'),
        aktionsKnopf('Löschen', 'loeschen', function () { loeschenMitFrage(k.id); })
      ]));
    }
    a.addEventListener('click', function (ev) {
      if (ev.target.closest('button, textarea, input, label')) return;
      K.waehle(k.id, { stelle: true });
    });
    a.addEventListener('keydown', function (ev) {
      if (ev.target !== a) return;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); K.waehle(k.id, { stelle: true }); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        var alle = Array.prototype.slice.call(listeEl.querySelectorAll('.lw-km-karte')), i = alle.indexOf(a) + (ev.key === 'ArrowDown' ? 1 : -1);
        if (alle[i]) { ev.preventDefault(); alle[i].focus(); }
      }
    });
    if (feldInfo && schreibt.fokus) { schreibt.fokus = false; fokusSpaeter = feldInfo.feld; }
    return a;
  }
  var fokusSpaeter = null;
  function loeschenMitFrage(id) {
    var k = hol(doc(), id); if (!k) return;
    var n = Array.isArray(k.antworten) ? k.antworten.length : 0;
    function tun() { if (K.loesche(id)) { if (ui.geloescht) ui.geloescht('Kommentar gelöscht.'); else ui.toast('Kommentar gelöscht. Mit ⌘Z holst du ihn zurück.', 'ok'); if (wurzel && !wurzel.hidden) { var erste = listeEl.querySelector('.lw-km-karte'); if (erste) erste.focus(); } } }
    if (!n) { tun(); return; }
    ui.frage('Kommentar löschen', 'Dieser Kommentar hat ' + (n === 1 ? 'eine Antwort' : n + ' Antworten') + '. Der Kommentar und alle Antworten werden gelöscht.', 'Alles löschen').then(function (ja) { if (ja) tun(); else fokusKarte(id); });
  }
  function entwurfKarte() {
    var z = entwurf.ziel, a = el('article', { class: 'lw-km-karte lw-km-karte--neu', role: 'listitem', data: { kommentar: 'neu' }, 'aria-label': 'Neuer Kommentar' });
    a.appendChild(kopfzeile(person, LW.jetzt()));
    a.appendChild(el('p', { class: 'lw-km-stelle', data: { km: 'stelle' } }, el('span', { class: 'lw-km-zitat', text: z.typ === 'objekt' ? 'Zu: ' + z.zitat : '«' + kurz(z.zitat, 90) + '»' })));
    var f = schreibfeld('Neuer Kommentar', 'Kommentieren', function () { entwurfSpeichern(); var id = aktivId; if (id) fokusKarte(id); }, function () { entwurfWeg(true); });
    a.appendChild(f.el);
    if (entwurf.fokus) { entwurf.fokus = false; fokusSpaeter = f.feld; }
    return a;
  }
  /* Entwurf im Text zeigen, ohne den DOM zu ändern (CSS Custom Highlight API) */
  function maleEntwurf() {
    if (!hatApi()) return;
    CSS.highlights.delete('lw-kommentar-entwurf');
    if (!entwurf || entwurf.art !== 'neu' || entwurf.ziel.typ !== 'text' || !K.sichtbar()) return;
    var rs = entwurf.ziel.stellen.map(bereichAus).filter(Boolean);
    if (rs.length) { var h = new window.Highlight(); rs.forEach(function (r) { h.add(r); }); CSS.highlights.set('lw-kommentar-entwurf', h); }
  }
  function maleStil(alle) {
    if (!stilEl) return;
    var vor = 'body[data-lw-kommentare="an"] #lw-seiten ', t = '';
    alle.forEach(function (e) {
      if (e.fehlt) return;
      if (e.typ === 'objekt') { if (!e.k.erledigt) t += vor + '.lw-rahmen[data-rahmen="' + css(e.rahmenId) + '"]{outline:1.5px dashed var(--akzent-rahmen);outline-offset:3px}'; }
      else if (e.k.erledigt) t += vor + 'span[' + ATTR + '="' + css(e.id) + '"]{background-color:transparent;box-shadow:inset 0 -1px 0 var(--linie-leise)}';
    });
    var ak = aktivId ? alle.filter(function (e) { return e.id === aktivId && !e.fehlt; })[0] : null;
    if (ak && ak.typ === 'objekt') t += vor + '.lw-rahmen[data-rahmen="' + css(ak.rahmenId) + '"]{outline:2px solid var(--auswahl-strich);outline-offset:3px}';
    else if (ak) t += vor + 'span[' + ATTR + '="' + css(ak.id) + '"]{background-color:var(--auswahl);box-shadow:inset 0 -2px 0 var(--auswahl-strich)}';
    t = t ? '@media screen{' + t + '}' : '';
    if (stilEl.textContent !== t) stilEl.textContent = t;
  }
  function zeichne(sofort) {
    if (!sofort) { plane(); return; }
    clearTimeout(timer); timer = null;
    if (!baue()) return;
    var d = doc(), zeigen = sollZeigen();
    if (!zeigen && entwurf) entwurf = null;
    wurzel.hidden = !zeigen;
    if (zeigen) document.body.setAttribute('data-lw-kommentare', 'an'); else document.body.removeAttribute('data-lw-kommentare');
    if (!zeigen) { maleStil([]); maleEntwurf(); letzteSig = null; listeEl.textContent = ''; return; }
    var alle = K.liste(d), sid = LW.seite(LW.zustand.seitenId) ? LW.zustand.seitenId : (d.seiten[0] && d.seiten[0].id);
    if (aktivId && !hol(d, aktivId)) aktivId = null;
    if (entwurf && entwurf.id && !hol(d, entwurf.id)) entwurf = null;
    var hier = alle.filter(function (e) { return e.seitenId === sid || e.seitenId === null; });
    var offen = K.offen(d), offenHier = hier.filter(function (e) { return !e.k.erledigt; }).length, nr = LW.seitenNr(sid) + 1;
    var sig = JSON.stringify([sid, nr, d.seiten.length, person, aktivId, schutzGrund(), entwurf ? [entwurf.art, entwurf.id, entwurf.antwortId, entwurf.art === 'neu' ? entwurf.ziel.zitat : ''] : null, offen,
      hier.map(function (e) { return [e.k, e.fehlt, e.typ, e.zitat, e.rahmenId]; })]);
    maleStil(alle);
    if (sig !== letzteSig) {
      letzteSig = sig;
      kopfZahl.textContent = offen + ' offen';
      kopfZahl.setAttribute('aria-label', offen === 1 ? 'Ein offener Kommentar im Dokument' : offen + ' offene Kommentare im Dokument');
      kopfZahl.title = kopfZahl.getAttribute('aria-label');
      kopfSeite.textContent = wort(d) + ' ' + nr + ' von ' + d.seiten.length + ': ' + (hier.length === 1 ? '1 Kommentar' : hier.length + ' Kommentare') + (hier.length ? ', ' + offenHier + ' offen' : '');
      var fokusId = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.lw-km-karte') : null;
      fokusId = fokusId && fokusId === document.activeElement ? fokusId.getAttribute('data-kommentar') : null;
      listeEl.textContent = ''; fokusSpaeter = null;
      if (entwurf && entwurf.art === 'neu') listeEl.appendChild(entwurfKarte());
      hier.forEach(function (e) { listeEl.appendChild(karte(e)); });
      if (!hier.length && !(entwurf && entwurf.art === 'neu')) {
        listeEl.appendChild(el('p', { class: 'lw-text-leise lw-km-leer', data: { km: 'leer' },
          text: alle.length ? 'Auf dieser ' + wort(d) + ' gibt es keine Kommentare. Mit den Pfeilen oben springst du zum nächsten.' : 'Noch keine Kommentare. Markiere Text oder wähle ein Objekt und drück oben auf das Plus (' + KUERZEL + ').' }));
      }
      if (fokusSpaeter) { fokusSpaeter.focus(); fokusSpaeter = null; }
      else if (fokusId) fokusKarte(fokusId);
    }
    maleEntwurf();
  }
  function plane() { clearTimeout(timer); timer = setTimeout(function () { zeichne(true); }, 60); }
  K.aktualisiere = function () { vergiss(); zeichne(true); };

  LW.an('doc-geaendert', function () { vergiss(); plane(); });
  LW.an('doc-geladen', function () { vergiss(); aktivId = null; entwurf = null; letzteSig = null; zeichne(true); });
  LW.an('modus', function () { zeichne(true); });
  LW.an('schutz', function () { if (entwurf && schutzGrund()) entwurf = null; zeichne(true); });
  LW.an('ansicht', function () { zeichne(true); });
  LW.an('auswahl', function () { ausAuswahl(); plane(); });
  LW.an('start', function () { zeichne(true); });

  /* ---------- Befehle, Menüs, Kürzel ---------- */
  LW.befehl('kommentar.neu', { titel: 'Neuer Kommentar', funktion: 'W12', kuerzel: KUERZEL, aktiv: grund, ausfuehren: neu });
  LW.befehl('kommentar.zeigen', {
    titel: 'Kommentare zeigen oder ausblenden', funktion: 'W12', aktiv: grund, auchGeschuetzt: true,
    gedrueckt: function () { return K.sichtbar(); },
    ausfuehren: function () { setze(!K.sichtbar()); if (K.sichtbar()) { var k = listeEl.querySelector('.lw-km-karte') || wurzel.querySelector('button'); if (k) k.focus(); } return true; }
  });
  LW.befehl('kommentar.naechster', { titel: 'Nächster Kommentar', funktion: 'W12', aktiv: grund, auchGeschuetzt: true, ausfuehren: function () { return gehe(1); } });
  LW.befehl('kommentar.vorheriger', { titel: 'Vorheriger Kommentar', funktion: 'W12', aktiv: grund, auchGeschuetzt: true, ausfuehren: function () { return gehe(-1); } });
  /* Knopf «Kommentare» im Band: kleines Menü mit allem */
  LW.befehl('kommentar.band', { titel: 'Kommentare', versteckt: true, aktiv: grund, auchGeschuetzt: true, gedrueckt: function () { return K.sichtbar(); }, ausfuehren: function () {
    var b = document.querySelector('#lw-band-inhalt [data-funktion="W12"]'), r = b ? b.getBoundingClientRect() : { left: window.innerWidth / 2 - 120, bottom: 120 };
    var neuOk = LW.befehlAktiv('kommentar.neu');
    var n = liste0(doc()).length, keine = n ? null : 'In diesem Dokument gibt es keine Kommentare.';
    ui.menu(r.left, r.bottom + 4, [
      { text: 'Neuer Kommentar', kuerzel: KUERZEL, aktion: function () { LW.fuehreAus('kommentar.neu'); }, gesperrt: neuOk === true ? null : (typeof neuOk === 'string' ? neuOk : 'Das geht gerade nicht.') },
      { text: K.sichtbar() ? 'Kommentare ausblenden' : 'Kommentare zeigen' + (n ? ' (' + n + ')' : ''), aktion: function () { LW.fuehreAus('kommentar.zeigen'); } },
      'trenner',
      { text: 'Nächster Kommentar', aktion: function () { LW.fuehreAus('kommentar.naechster'); }, gesperrt: keine },
      { text: 'Vorheriger Kommentar', aktion: function () { LW.fuehreAus('kommentar.vorheriger'); }, gesperrt: keine }
    ]);
    return true;
  } });
  E.kontext(function (a) { return a && a.rahmenId && moeglich() && !schutzGrund() ? [{ text: 'Neuer Kommentar', kuerzel: KUERZEL, aktion: function () { LW.fuehreAus('kommentar.neu'); } }] : []; });
  if (O() && O().kontext) O().kontext(function () { return moeglich() && !schutzGrund() ? [{ text: 'Neuer Kommentar', kuerzel: KUERZEL, aktion: function () { LW.fuehreAus('kommentar.neu'); } }] : []; });
  document.addEventListener('keydown', function (e) {
    if (e.shiftKey || !e.altKey || e.defaultPrevented) return;
    var passt = MAC ? (e.metaKey && !e.ctrlKey && e.code === 'KeyA') : (e.ctrlKey && !e.metaKey && e.code === 'KeyM');
    if (!passt || LW.zustand.ansicht !== 'editor' || !doc()) return;
    if (e.target && e.target.closest && e.target.closest('#lw-dialoge, #lw-schau')) return;
    e.preventDefault();
    LW.fuehreAus('kommentar.neu');
  });

  LW.funktionEcht('W12', 'kommentar.band');   // belegt durch tests/test_kommentare.py
})();

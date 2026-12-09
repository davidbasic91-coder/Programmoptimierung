/* == 32-suchen.js: W11 Suchen und Ersetzen. Leiste oben rechts in der Arbeitsfläche, Treffer per CSS Custom Highlight API. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var S = { halter: null, feld: null, ersatz: null, gk: null, gw: null, zaehler: null, knErsetzen: null, knAlle: null,
            aktiv: false, q: '', ersatzText: '', gkWert: false, gwWert: false,
            treffer: [], index: -1, letzterBlock: null, timer: null, zuletzt: { q: '', ersatz: '', gk: false, gw: false } };

  function hatApi() { return typeof CSS !== 'undefined' && !!CSS.highlights && typeof window.Highlight === 'function'; }

  /* ---------- Text im Modell: Einheiten (Absatz oder Tabellenzelle) ---------- */
  function einheiten(doc) {
    var out = [];
    doc.seiten.forEach(function (s) {
      s.rahmen.forEach(function (r) {
        /* Text in Formen (Nachbau Etappe 4): reiner Text im Feld r.text, in der Anzeige ein Textknoten in .lw-form-text */
        if (r.typ === 'form' && typeof r.text === 'string' && r.text && r.form !== 'linie' && r.form !== 'pfeil-linie') { out.push({ seite: s.id, block: 'form:' + r.id, rahmen: r.id, zelle: null, ref: r, text: r.text }); return; }
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b) {
          if (b.typ === 'tabelle') {
            (b.zeilen || []).forEach(function (z, ri) {
              var k = 0;
              z.forEach(function (c, ci) {
                if (!c || c.weg) return;
                out.push({ seite: s.id, block: b.id, zelle: [ri, ci], dom: k, ref: c, text: textFuer(c.html) });
                k += 1;
              });
            });
          } else if (b.typ === 'absatz') out.push({ seite: s.id, block: b.id, zelle: null, ref: b, text: textFuer(b.html) });
          else if (b.typ === 'lp' && LW.lpSuchen) LW.lpSuchen.einheiten(b, s.id, doc).forEach(function (u) { out.push(u); });   // Lernpfad-Baustein (59-lp-suchen.js)
        });
      });
    });
    return out;
  }
  /* Fussnotenziffern und Querverweise sind errechneter Text: Sie zählen als EIN fester Platz (\uFFFC), den keine Suche trifft.
     So stimmen die Stellen im Modell und in der Anzeige überein, und Ersetzen kann sie nicht zerstören. */
  var FEST = 'span[data-lw-fn],span[data-lw-ref]';
  function textFuer(html) {
    html = String(html || '');
    if (html.indexOf('data-lw-') < 0) return LW.textAus(html);
    var t = document.createElement('template'); t.innerHTML = html;
    var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), n, out = '';
    while ((n = w.nextNode())) out += n.nodeType === 3 ? n.nodeValue : (n.nodeName === 'BR' ? '\n' : '\uFFFC');
    return out;
  }
  function suchDoc() { return LW.zustand.modus === 'lernende' && E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc; }   // Lernende: nur was sie sehen
  function bauRegex(q, gk, gw) {
    var m = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (gw) m = '(?<![\\p{L}\\p{N}_])' + m + '(?![\\p{L}\\p{N}_])';
    return new RegExp(m, gk ? 'gu' : 'giu');
  }
  function suchText() { return S.feld ? S.feld.value : S.q; }
  function ersatzWert() { return S.ersatz ? S.ersatz.value : S.ersatzText; }
  function istGk() { return S.gk ? S.gk.checked : !!S.gkWert; }
  function istGw() { return S.gw ? S.gw.checked : !!S.gwWert; }
  function kontextFuer(text, start, end) {
    var sauber = String(text || '').replace(/\uFFFC/g, ' ').replace(/\s+/g, ' ');
    var maxSeite = 26;
    var a = Math.max(0, start - maxSeite), b = Math.min(sauber.length, end + maxSeite);
    var vor = (a > 0 ? '…' : '') + sauber.slice(a, start);
    var tr = sauber.slice(start, end);
    var nach = sauber.slice(end, b) + (b < sauber.length ? '…' : '');
    return { vor: vor, treffer: tr, nach: nach };
  }
  function finde() {
    var doc = suchDoc(), q = suchText();
    if (!doc || !q || q.indexOf('\uFFFC') >= 0) return [];
    var re;
    try { re = bauRegex(q, istGk(), istGw()); } catch (e) { return []; }
    var out = [], nrMap = {};
    doc.seiten.forEach(function (s, idx) { nrMap[s.id] = idx + 1; });
    einheiten(doc).forEach(function (u, i) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(u.text))) {
        if (m[0] === '') { re.lastIndex += 1; continue; }
        var ende = m.index + m[0].length;
        out.push({ u: i, seite: u.seite, seiteNr: nrMap[u.seite] || 1, block: u.block, rahmen: u.rahmen || null, zelle: u.zelle, dom: u.dom, lp: u.lp || null,
          start: m.index, end: ende, kontext: kontextFuer(u.text, m.index, ende), range: null });
      }
    });
    return out;
  }

  /* ---------- Treffer im DOM finden (nur lesen) ---------- */
  var BLATT = { acceptNode: function (n) {
    if (n.nodeType === 3) return n.parentElement && n.parentElement.closest(FEST) ? 2 : 1;
    return n.nodeName === 'BR' || (n.matches && n.matches(FEST)) ? 1 : 3;
  } };
  function elFuer(t) {
    if (t.lp) return LW.lpSuchen.elFuer(t);
    if (t.rahmen) return document.querySelector('#lw-seiten .lw-seite[data-seite="' + t.seite + '"] .lw-rahmen[data-rahmen="' + t.rahmen + '"] .lw-form-text');
    var b = document.querySelector('#lw-seiten .lw-seite[data-seite="' + t.seite + '"] [data-block="' + t.block + '"]');
    if (!b || !t.zelle) return b;
    var row = b.rows && b.rows[t.zelle[0]];
    return (row && row.cells[t.dom]) || null;
  }
  function bereich(elm, s, e) {
    var w = document.createTreeWalker(elm, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), pos = 0, r = document.createRange(), start = false, n;
    while ((n = w.nextNode())) {
      var len = n.nodeType === 3 ? n.nodeValue.length : 1;
      if (!start && s < pos + len) { if (n.nodeType === 3) r.setStart(n, s - pos); else r.setStartBefore(n); start = true; }
      if (start && e <= pos + len) { if (n.nodeType === 3) r.setEnd(n, e - pos); else r.setEndAfter(n); return r; }
      pos += len;
    }
    return null;
  }

  /* ---------- Treffer zeigen ---------- */
  function loescheHervorhebung() {
    if (hatApi()) { CSS.highlights.delete('lw-treffer'); CSS.highlights.delete('lw-treffer-aktuell'); }
  }
  function zeichneTreffer() {
    var cache = {};
    S.treffer.forEach(function (t) {
      var k = t.seite + '|' + t.block + '|' + (t.zelle ? t.zelle.join(',') : '') + (t.lp ? '|' + t.lp.zeiger + '|' + t.lp.absatz : '');
      if (!(k in cache)) cache[k] = elFuer(t);
      t.range = cache[k] ? bereich(cache[k], t.start, t.end) : null;
    });
    var akt = S.treffer[S.index];
    if (hatApi()) {
      var alle = new window.Highlight(), eins = new window.Highlight();
      S.treffer.forEach(function (t) { if (t.range) alle.add(t.range); });
      if (akt && akt.range) eins.add(akt.range);
      eins.priority = 1;
      CSS.highlights.set('lw-treffer', alle);
      CSS.highlights.set('lw-treffer-aktuell', eins);
    } else if (akt && akt.range) {
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(akt.range);
    }
    zeigeZaehler();
    LW.melde('suchen-aktualisiert');
  }
  function zeigeZaehler() {
    if (!S.zaehler) return;
    var n = S.treffer.length, t;
    if (!suchText()) t = '';
    else if (!n) t = 'Kein Treffer';
    else t = (S.index + 1) + ' von ' + n;
    S.zaehler.textContent = t;
  }
  function springe(i) {
    if (i < 0 || i >= S.treffer.length) return;
    S.index = i;
    zeichneTreffer();
    var t = S.treffer[i];
    if (!t) return;
    if (S.letzterBlock !== t.block) { E.zeige(t.seite, t.rahmen ? undefined : t.block); S.letzterBlock = t.block; }
    if (!t.range) {
      var elm = elFuer(t);
      if (elm) t.range = bereich(elm, t.start, t.end);
      if (t.range) zeichneTreffer();
    }
    if (!t.range) return;
    var k = t.range.startContainer, ziel = k.nodeType === 3 ? k.parentElement : k;
    if (ziel && ziel.scrollIntoView) ziel.scrollIntoView({ block: 'center' });
  }
  /* modus: 'springen' (erster Treffer ab der aktuellen Seite), 'behalten' (beim jetzigen Treffer bleiben), 'nachher' (Schlüssel {u,start}) */
  function berechne(modus, schluessel) {
    clearTimeout(S.timer); S.timer = null;
    if (!S.halter && !S.aktiv) return;
    var alt = S.treffer[S.index];
    S.treffer = finde();
    var n = S.treffer.length, i = -1;
    if (n) {
      if (modus === 'springen') {
        var nr = Math.max(0, LW.seitenNr(LW.zustand.seitenId)), doc = LW.zustand.doc, ids = doc.seiten.map(function (s) { return s.id; });
        i = 0;
        for (var j = 0; j < n; j++) { if (ids.indexOf(S.treffer[j].seite) >= nr) { i = j; break; } }
      } else {
        var k = modus === 'nachher' ? schluessel : (alt ? { u: alt.u, start: alt.start } : { u: 0, start: 0 });
        i = -1;
        for (var m = 0; m < n; m++) { var t = S.treffer[m]; if (t.u > k.u || (t.u === k.u && t.start >= k.start)) { i = m; break; } }
        if (i < 0) i = modus === 'nachher' ? 0 : n - 1;
      }
    }
    S.index = i;
    if (modus === 'springen' || modus === 'nachher') { if (i >= 0) { S.letzterBlock = null; springe(i); } else { zeichneTreffer(); } }
    else zeichneTreffer();
  }
  function planeNeu() {
    clearTimeout(S.timer);
    S.timer = setTimeout(function () { berechne('behalten'); }, 60);
  }

  function weiter(d) {
    if (!S.halter && !S.aktiv) return;
    E.syncAusDom();
    berechne('behalten');
    var n = S.treffer.length;
    if (!n) { ui.toast('Kein Treffer.', 'hinweis'); return; }
    springe((S.index + d + n) % n);
  }

  /* ---------- Ersetzen ---------- */
  function ersetzeImHtml(html, s, e, neu) {
    var t = document.createElement('template');
    t.innerHTML = html;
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
      } else if (b.nodeName !== 'BR') { return; }   // fester Platz (Ziffer, Verweis) bleibt
      else if (erst) { b.parentNode.replaceChild(document.createTextNode(neu), b); erst = false; }
      else b.parentNode.removeChild(b);
    });
    (function leere(k) {
      Array.prototype.slice.call(k.childNodes).forEach(function (c) {
        if (c.nodeType === 3) { if (!c.nodeValue.length) k.removeChild(c); }
        else if (c.nodeType === 1 && c.nodeName !== 'BR' && !c.matches(FEST)) { leere(c); if (!c.firstChild) k.removeChild(c); }
      });
    })(t.content);
    return t.innerHTML;
  }
  function wende(liste, neu, titel) {
    var seiten = {};
    liste.forEach(function (t) { seiten[t.seite] = 1; });
    return LW.aendern(titel, function (doc) {
      var us = einheiten(doc), je = {};
      liste.forEach(function (t) { (je[t.u] = je[t.u] || []).push(t); });
      Object.keys(je).forEach(function (k) {
        var u = us[k], ts = je[k].sort(function (a, b) { return b.start - a.start; });
        if (!u || u.block !== ts[0].block || JSON.stringify(u.zelle) !== JSON.stringify(ts[0].zelle)) throw new Error('Der Text hat sich inzwischen geändert. Suche noch einmal.');
        if (u.rahmen) {   // Form: reiner Text
          var tx = String(u.ref.text || '');
          ts.forEach(function (t) { tx = tx.slice(0, t.start) + neu + tx.slice(t.end); });
          u.ref.text = tx; return;
        }
        var h = u.ref.html;
        ts.forEach(function (t) { h = ersetzeImHtml(h, t.start, t.end, neu); });
        u.ref.html = h;
      });
    }, { seiten: Object.keys(seiten) });
  }
  function ersetzenGrund() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Ersetzen geht nur im Modus «Bearbeiten». Suchen geht auch bei «Lernende».';
    if (d.nurLesen) return 'Dieses Dokument wird nur gelesen.';
    return true;
  }
  function ersetze(neuArg) {
    var g = ersetzenGrund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (!suchText()) { if (S.feld) S.feld.focus(); return false; }
    if (typeof neuArg === 'string') S.ersatzText = neuArg;
    E.syncAusDom();
    S.treffer = finde();
    if (S.index >= S.treffer.length) S.index = S.treffer.length - 1;
    if (S.index < 0 && S.treffer.length) S.index = 0;
    var t = S.treffer[S.index];
    if (!t) { zeigeZaehler(); LW.melde('suchen-aktualisiert'); ui.toast('Kein Treffer zum Ersetzen.', 'hinweis'); return false; }
    var neu = typeof neuArg === 'string' ? neuArg : ersatzWert();
    wende([t], neu, 'Ersetzen');
    berechne('nachher', { u: t.u, start: t.start + neu.length });
    return true;
  }
  function ersetzeAlle(neuArg) {
    var g = ersetzenGrund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (!suchText()) { if (S.feld) S.feld.focus(); return false; }
    if (typeof neuArg === 'string') S.ersatzText = neuArg;
    E.syncAusDom();
    S.treffer = finde();
    var n = S.treffer.length;
    if (!n) { zeigeZaehler(); LW.melde('suchen-aktualisiert'); ui.toast('Kein Treffer zum Ersetzen.', 'hinweis'); return false; }
    var neu = typeof neuArg === 'string' ? neuArg : ersatzWert();
    var ok = wende(S.treffer, neu, 'Alle ersetzen');
    berechne('behalten');
    if (ok) ui.toast(n + ' Treffer ersetzt.' + ' Mit Rückgängig holst du alles zurück.', 'ok');
    return !!ok;
  }
  function stelleKnoepfe() {
    if (!S.halter) return;
    var g = ersetzenGrund();
    [S.knErsetzen, S.knAlle].forEach(function (b) {
      if (g === true) { b.removeAttribute('aria-disabled'); b.title = ''; }
      else { b.setAttribute('aria-disabled', 'true'); b.title = g; }
    });
  }

  /* ---------- Leiste ---------- */
  function schliesse() {
    clearTimeout(S.timer);
    if (S.halter) {
      S.zuletzt = { q: S.feld.value, ersatz: S.ersatz.value, gk: S.gk.checked, gw: S.gw.checked };
      S.halter.remove();
      S.halter = S.feld = S.ersatz = S.gk = S.gw = S.zaehler = S.knErsetzen = S.knAlle = null;
    } else if (S.aktiv) {
      S.zuletzt = { q: S.q, ersatz: S.ersatzText, gk: S.gkWert, gw: S.gwWert };
    }
    S.aktiv = false;
    S.treffer = []; S.index = -1; S.letzterBlock = null;
    loescheHervorhebung();
    LW.melde('suchen-aktualisiert');
  }
  function schalter(text, wert, aktion) {
    var c = el('input', { type: 'checkbox', class: 'lw-schalter' });
    c.checked = !!wert;
    c.addEventListener('change', aktion);
    return { zeile: el('label', { class: 'lw-schalter-zeile' }, [c, text]), box: c };
  }
  function baue() {
    var z = S.zuletzt;
    S.feld = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'text', placeholder: 'Suchen', 'aria-label': 'Suchen', autocomplete: 'off', spellcheck: 'false', value: z.q });
    S.ersatz = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'text', placeholder: 'Ersetzen durch', 'aria-label': 'Ersetzen durch', autocomplete: 'off', spellcheck: 'false', value: z.ersatz });
    S.zaehler = el('span', { class: 'lw-such-zaehler', role: 'status', 'aria-live': 'polite' });
    var neu = function () { E.syncAusDom(); berechne('springen'); };
    var s1 = schalter('Gross-/Kleinschreibung', z.gk, neu), s2 = schalter('Ganzes Wort', z.gw, neu);
    S.gk = s1.box; S.gw = s2.box;
    S.knErsetzen = ui.knopf('Ersetzen', 'klein', ersetze);
    S.knAlle = ui.knopf('Alle ersetzen', 'klein', ersetzeAlle);
    var vor = ui.symbolknopf('hoch', 'Vorheriger Treffer', function () { weiter(-1); });
    var nach = ui.symbolknopf('runter', 'Nächster Treffer', function () { weiter(1); });
    var zu = ui.symbolknopf('schliessen', 'Suchleiste schliessen', schliesse);
    var leiste = el('div', { class: 'lw-suchleiste lw-glas lw-glas--vorn', role: 'search', 'aria-label': 'Suchen und Ersetzen' }, [
      el('div', { class: 'lw-such-zeile' }, [S.feld, S.zaehler, vor, nach, zu]),
      el('div', { class: 'lw-such-zeile' }, [S.ersatz, S.knErsetzen, S.knAlle]),
      el('div', { class: 'lw-such-zeile lw-such-schalter' }, [s1.zeile, s2.zeile])
    ]);
    S.halter = el('div', { class: 'lw-suchleiste-halter' }, leiste);
    S.feld.addEventListener('input', neu);
    leiste.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schliesse(); var f = document.getElementById('lw-arbeitsflaeche'); if (f) f.focus({ preventScroll: true }); return; }
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); weiter(e.shiftKey ? -1 : 1); }
    });
    var fl = document.getElementById('lw-arbeitsflaeche');
    fl.insertBefore(S.halter, fl.firstChild);
    stelleKnoepfe();
  }
  LW.befehl('suchen.oeffnen', {
    titel: 'Suchen und Ersetzen', funktion: 'W11', kuerzel: '⌘F',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
      var a = E.auswahl(), t = (a.text || '').trim();
      var vorgabe = (t && t.length < 100 && !/[\n\t]/.test(t)) ? t : null;
      /* O-09: Navigationsbereich links übernimmt Suchen & Ersetzen, wenn geladen */
      if (LW.navigationSuchen && LW.navigationSuchen.oeffne) {
        if (S.halter) schliesse();
        return LW.navigationSuchen.oeffne(vorgabe);
      }
      if (S.halter) {
        if (vorgabe) S.feld.value = vorgabe;
      } else {
        if (vorgabe) S.zuletzt.q = vorgabe;
        baue();
      }
      E.syncAusDom();
      berechne('springen');
      S.feld.focus(); S.feld.select();
      return true;
    }
  });
  LW.an('doc-geaendert', function () { if (S.halter || S.aktiv) planeNeu(); });
  LW.an('modus', function () { stelleKnoepfe(); if (S.halter || S.aktiv) planeNeu(); });
  LW.an('doc-geladen', function () { schliesse(); });
  LW.an('ansicht', function (a) { if (a !== 'editor') schliesse(); });
  LW.suchen = {
    ersetzeImHtml: ersetzeImHtml,
    treffer: function () { return S.treffer.map(function (t) { return { seite: t.seite, block: t.block, start: t.start, end: t.end }; }); },
    trefferMitKontext: function () {
      return S.treffer.map(function (t, i) {
        return { index: i, seite: t.seite, seiteNr: t.seiteNr || 1, block: t.block, kontext: t.kontext || { vor: '', treffer: '', nach: '' } };
      });
    },
    index: function () { return S.index; },
    zustand: function () {
      return { q: suchText(), ersatz: ersatzWert(), gk: istGk(), gw: istGw(), anzahl: S.treffer.length, index: S.index, aktiv: !!(S.halter || S.aktiv) };
    },
    suche: function (q, opt) {
      opt = opt || {};
      S.aktiv = true;
      if (q !== undefined) S.q = String(q || '');
      if (opt.ersatz !== undefined) S.ersatzText = String(opt.ersatz || '');
      if (opt.gk !== undefined) S.gkWert = !!opt.gk;
      if (opt.gw !== undefined) S.gwWert = !!opt.gw;
      E.syncAusDom();
      if (!S.q) {
        S.treffer = []; S.index = -1; loescheHervorhebung(); LW.melde('suchen-aktualisiert');
        return 0;
      }
      berechne(opt.modus || 'springen');
      return S.treffer.length;
    },
    springe: springe,
    weiter: weiter,
    ersetze: ersetze,
    ersetzeAlle: ersetzeAlle,
    schliesse: schliesse,
    ersetzenGrund: ersetzenGrund
  };
  LW.funktionEcht('W11', 'suchen.oeffnen');
})();

/* == 93-vergleich.js: W14 Dokumente vergleichen. Besitzer: Paket D (Etappe 6) ==
   Teil 1 (Rechnen, ohne Oberfläche, ohne Nebenwirkung): LW.vergleich.woerter(a, b), LW.vergleich.dokumente(alt, neu),
   LW.vergleich.alsDokument(ergebnis, neu, titel). Teil 2: Befehl «vergleich.zeigen» mit Dialog und Ergebnis.
   Das Vergleichen ändert kein Dokument. */
(function () {
  'use strict';
  var LW = window.LW, V = LW.vergleich = {};

  /* =====================================================================================
     Teil 1: Rechnen
     ===================================================================================== */
  V.GRENZEN = {
    woerter: 30000,   // mehr Wörter und Zeichen (beide Texte zusammen): Vergleich nur noch je Absatz (Zeile)
    schritte: 1500,   // mehr Unterschiede als so viele: Rückfall auf die gröbere Ebene
    aehnlich: 0.4     // ab diesem Anteil gemeinsamer Wörter gelten zwei Absätze als «derselbe, geändert»
  };
  var WORT = /\p{N}+(?:[.,'’]\p{N}+)+|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|\s+|[^]/gu;   // Zahl (4.5, 1'000) | Wort (auch «geht's», «Lern-Ort») | Leerraum | ein einzelnes Zeichen
  var WOERTER = /[\p{L}\p{N}]+/gu;

  /* Myers: kürzeste Folge von Schritten von a nach b (Felder von Zahlen). Gibt die Schritte als Text aus
     'g' (gleich), 'w' (nur in a), 'n' (nur in b) zurück oder null, wenn es mehr als maxD Unterschiede sind. */
  function myers(a, b, maxD) {
    var n = a.length, m = b.length, vorn = 0, hinten = 0;
    while (vorn < n && vorn < m && a[vorn] === b[vorn]) vorn += 1;
    while (hinten < n - vorn && hinten < m - vorn && a[n - 1 - hinten] === b[m - 1 - hinten]) hinten += 1;
    var mitte = kern(a, b, vorn, n - hinten, vorn, m - hinten, maxD);
    if (mitte == null) return null;
    return wieder('g', vorn) + mitte + wieder('g', hinten);
  }
  function wieder(z, n) { return n > 0 ? new Array(n + 1).join(z) : ''; }
  function kern(a, b, a0, a1, b0, b1, maxD) {
    var n = a1 - a0, m = b1 - b0;
    if (!n) return wieder('n', m);
    if (!m) return wieder('w', n);
    var max = Math.min(n + m, maxD), off = max + 1, v = new Int32Array(2 * max + 3), spur = [], d, k, x, y, ende = -1;
    for (d = 0; d <= max && ende < 0; d++) {
      for (k = -d; k <= d; k += 2) {
        if (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) x = v[off + k + 1]; else x = v[off + k - 1] + 1;
        y = x - k;
        while (x < n && y < m && a[a0 + x] === b[b0 + y]) { x += 1; y += 1; }
        v[off + k] = x;
        if (x >= n && y >= m) { ende = d; break; }
      }
      spur.push(v.slice(off - d - 1, off + d + 2));   // Stand nach Runde d; Stelle = k + d + 1
    }
    if (ende < 0) return null;
    var teile = [];
    x = n; y = m;
    for (d = ende; d > 0; d--) {
      var vp = spur[d - 1], pk, px, py;   // Stelle in vp = k + d
      k = x - y;
      if (k === -d || (k !== d && vp[k - 1 + d] < vp[k + 1 + d])) pk = k + 1; else pk = k - 1;
      px = vp[pk + d]; py = px - pk;
      var schlange = 0;
      while (x > px && y > py) { x -= 1; y -= 1; schlange += 1; }
      teile.push(wieder('g', schlange));
      if (x === px) { teile.push('n'); y -= 1; } else { teile.push('w'); x -= 1; }
    }
    teile.push(wieder('g', x));
    return teile.reverse().join('');
  }
  function nummern(listeA, listeB, schluessel) {
    var karte = new Map(), naechste = 1;
    function eine(l) {
      var out = new Int32Array(l.length);
      for (var i = 0; i < l.length; i++) {
        var s = schluessel ? schluessel(l[i]) : l[i], nr = karte.get(s);
        if (nr === undefined) { nr = naechste++; karte.set(s, nr); }
        out[i] = nr;
      }
      return out;
    }
    return [eine(listeA), eine(listeB)];
  }
  function istLeerraum(t) { return /^\s+$/.test(t); }
  function wortSchluessel(t) { return istLeerraum(t) ? ' ' : t; }   // Leerraum gilt als gleich, egal wie viel und welcher

  /* Aus den Schritten die Teile bauen. Gelöschtes steht vor Neuem; gleiche Teile nehmen den Wortlaut von b. */
  function teileAus(schritte, ta, tb) {
    var out = [], i = 0, j = 0, weg = '', neu = '';
    function schluss() {
      if (weg) out.push({ art: 'weg', text: weg });
      if (neu) out.push({ art: 'neu', text: neu });
      weg = ''; neu = '';
    }
    for (var p = 0; p < schritte.length; p++) {
      var z = schritte.charAt(p);
      if (z === 'g') {
        schluss();
        if (out.length && out[out.length - 1].art === 'gleich') out[out.length - 1].text += tb[j]; else out.push({ art: 'gleich', text: tb[j] });
        i += 1; j += 1;
      } else if (z === 'w') { weg += ta[i]; i += 1; } else { neu += tb[j]; j += 1; }
    }
    schluss();
    return out;
  }
  /* Ein einzelner Leerraum zwischen zwei Änderungen gehört zur Änderung («der Hund» → «die Katze» ist eine Stelle, nicht zwei). */
  function leerraumInseln(schritte, ta, tb) {
    var z = schritte.split(''), i = 0, j = 0;
    for (var p = 0; p < z.length; p++) {
      if (z[p] === 'g') {
        if (p > 0 && p < z.length - 1 && z[p - 1] !== 'g' && z[p + 1] !== 'g' && istLeerraum(tb[j]) && tb[j].indexOf('\n') < 0) z[p] = 'x';
        i += 1; j += 1;
      } else if (z[p] === 'w') i += 1; else j += 1;
    }
    return z;
  }
  function teileMitInseln(schritte, ta, tb) {
    var z = leerraumInseln(schritte, ta, tb), out = [], i = 0, j = 0, weg = '', neu = '';
    function schluss() {
      if (weg) out.push({ art: 'weg', text: weg });
      if (neu) out.push({ art: 'neu', text: neu });
      weg = ''; neu = '';
    }
    for (var p = 0; p < z.length; p++) {
      if (z[p] === 'g') {
        schluss();
        if (out.length && out[out.length - 1].art === 'gleich') out[out.length - 1].text += tb[j]; else out.push({ art: 'gleich', text: tb[j] });
        i += 1; j += 1;
      } else if (z[p] === 'x') { weg += ta[i]; neu += tb[j]; i += 1; j += 1; }
      else if (z[p] === 'w') { weg += ta[i]; i += 1; } else { neu += tb[j]; j += 1; }
    }
    schluss();
    return out;
  }
  /* Rückfall für sehr lange Texte: Vergleich je Absatz (Zeile). Ein geänderter Absatz erscheint ganz als weg + neu. */
  function grob(a, b) {
    var la = a.match(/[^\n]*\n|[^\n]+/g) || [], lb = b.match(/[^\n]*\n|[^\n]+/g) || [];
    var nr = nummern(la, lb), schritte = myers(nr[0], nr[1], V.GRENZEN.schritte);
    var out = schritte == null ? [{ art: 'weg', text: a }, { art: 'neu', text: b }].filter(function (t) { return t.text; }) : teileAus(schritte, la, lb);
    out.grob = true;
    return out;
  }

  /* LW.vergleich.woerter(a, b) -> [{ art: 'gleich' | 'neu' | 'weg', text }]
     Alle Teile ohne 'weg' ergeben zusammen b. Alle Teile ohne 'neu' ergeben a (bis auf die Art des Leerraums in gleichen Teilen). */
  V.woerter = function (a, b) {
    a = a == null ? '' : String(a); b = b == null ? '' : String(b);
    if (a === b) return a ? [{ art: 'gleich', text: b }] : [];
    if (!a) return [{ art: 'neu', text: b }];
    if (!b) return [{ art: 'weg', text: a }];
    var ta = a.match(WORT) || [], tb = b.match(WORT) || [];
    if (ta.length + tb.length > V.GRENZEN.woerter) return grob(a, b);
    var nr = nummern(ta, tb, wortSchluessel), schritte = myers(nr[0], nr[1], V.GRENZEN.schritte);
    if (schritte == null) return grob(a, b);
    return teileMitInseln(schritte, ta, tb);
  };

  /* ---------- Text eines Absatzes oder einer Zelle (Zeilenumbruch = \n, ohne Fussnotenziffern: die sind errechnet) ---------- */
  function textVon(html) {
    html = html == null ? '' : String(html);
    if (html.indexOf('<') < 0 && html.indexOf('&') < 0) return html;
    var t = document.createElement('template'), out = [];
    t.innerHTML = html;
    blaetter(t.content, function (k) { out.push(k.nodeType === 3 ? k.nodeValue : '\n'); });
    return out.join('');
  }
  /* Textknoten und <br> in Lesefolge; Fussnotenziffern zählen nicht zum Text. */
  function blaetter(wurzel, fn) {
    for (var k = wurzel.firstChild; k; k = k.nextSibling) {
      if (k.nodeType === 3) fn(k);
      else if (k.nodeType === 1) {
        if (k.tagName === 'BR') fn(k);
        else if (k.tagName === 'SPAN' && k.hasAttribute('data-lw-fn')) continue;
        else blaetter(k, fn);
      }
    }
  }
  function norm(t) { return t.replace(/\s+/g, ' ').trim(); }
  V.text = textVon;

  /* Merkmale eines Absatzes für «ähnlich»: seine Wörter und seine Wortpaare (Paare machen die Reihenfolge mit aus). */
  function wortMenge(u) {
    if (!u.menge) {
      var w = u.norm.toLowerCase().match(WOERTER) || [];
      u.menge = new Set(w);
      for (var i = 1; i < w.length; i++) u.menge.add(w[i - 1] + ' ' + w[i]);
    }
    return u.menge;
  }
  function aehnlichkeit(ua, ub) {
    var a = wortMenge(ua), b = wortMenge(ub), gemeinsam = 0;
    if (!a.size || !b.size) return 0;
    var klein = a.size < b.size ? a : b, gross = klein === a ? b : a;
    klein.forEach(function (w) { if (gross.has(w)) gemeinsam += 1; });
    return gemeinsam / (a.size + b.size - gemeinsam);
  }

  /* ---------- Einheiten: Absätze und Tabellen der Textrahmen in Lesereihenfolge ---------- */
  function istTextrahmen(r) { return !!r && (r.typ === 'text' || r.typ === undefined) && Array.isArray(r.bloecke); }
  function lies(doc) {
    var e = { bloecke: [], fest: [], objekte: [], rahmen: [] };
    ((doc && doc.seiten) || []).forEach(function (s, si) {
      ((s && s.rahmen) || []).forEach(function (r) {
        if (!r) return;
        if (!istTextrahmen(r)) { e.objekte.push(r); return; }
        e.rahmen.push(r);
        r.bloecke.forEach(function (b) {
          if (!b) return;
          var u = { id: b.id, block: b, seitenId: s.id, rahmenId: r.id, si: si };
          if (b.typ === 'absatz' || !b.typ) {
            u.art = 'absatz'; u.text = textVon(b.html); u.norm = norm(u.text);
          } else if (b.typ === 'tabelle') {
            u.art = 'tabelle';
            u.zeilen = (b.zeilen || []).map(function (z, zi) {
              var zellen = [];
              (z || []).forEach(function (c, ci) {
                if (!c || c.weg) return;
                var t = textVon(c.html);
                zellen.push({ zeile: zi, spalte: ci, zelle: c, text: t, norm: norm(t) });
              });
              return { zellen: zellen, norm: zellen.map(function (c) { return c.norm; }).join('\u001f') };
            });
            u.norm = u.zeilen.map(function (z) { return z.norm; }).join('\u001e');
            if (!u.norm.replace(/[\u001e\u001f]/g, '')) u.norm = '';
          } else { e.fest.push(b); return; }
          e.bloecke.push(u);
        });
      });
    });
    return e;
  }

  /* ---------- Zuordnung: Block-ID, dann gleicher Text, dann ähnlicher Text ---------- */
  function ordneZu(A, B) {
    var nA = A.length, nB = B.length, zuB = new Int32Array(nA).fill(-1), zuA = new Int32Array(nB).fill(-1), i, j;
    function paar(a, b) { zuB[a] = b; zuA[b] = a; }
    // 1. Block-ID
    var nachId = new Map();
    for (i = 0; i < nA; i++) if (A[i].id != null && !nachId.has(A[i].id)) nachId.set(A[i].id, i);
    for (j = 0; j < nB; j++) {
      i = B[j].id != null ? nachId.get(B[j].id) : undefined;
      if (i !== undefined && zuB[i] < 0 && A[i].art === B[j].art) paar(i, j);
    }
    // 2a. gleicher Text in gleicher Reihenfolge (so finden auch wiederholte und leere Absätze ihren richtigen Partner)
    var restA = [], restB = [];
    for (i = 0; i < nA; i++) if (zuB[i] < 0) restA.push(i);
    for (j = 0; j < nB; j++) if (zuA[j] < 0) restB.push(j);
    if (restA.length && restB.length) {
      var nrn = nummern(restA.map(function (x) { return A[x]; }), restB.map(function (x) { return B[x]; }), function (u) { return u.art + '\u0000' + u.norm; });
      var weg2 = myers(nrn[0], nrn[1], 3000), pa = 0, pb = 0;
      for (var q2 = 0; weg2 && q2 < weg2.length; q2++) {
        var z2 = weg2.charAt(q2);
        if (z2 === 'g') { paar(restA[pa], restB[pb]); pa += 1; pb += 1; } else if (z2 === 'w') pa += 1; else pb += 1;
      }
    }
    // 2b. gleicher Text an anderer Stelle (leere Absätze nicht: die sagen nichts)
    var nachText = new Map();
    for (i = 0; i < nA; i++) {
      if (zuB[i] >= 0 || !A[i].norm) continue;
      var s = A[i].art + '\u0000' + A[i].norm, l = nachText.get(s);
      if (!l) nachText.set(s, l = []);
      l.push(i);
    }
    for (j = 0; j < nB; j++) {
      if (zuA[j] >= 0 || !B[j].norm) continue;
      var lj = nachText.get(B[j].art + '\u0000' + B[j].norm);
      if (lj && lj.length) paar(lj.shift(), j);
    }
    // 3. ähnlicher Text: Kandidaten über gemeinsame, nicht allzu häufige Wörter
    var wortListe = new Map(), offenA = 0;
    for (i = 0; i < nA; i++) {
      if (zuB[i] >= 0 || !A[i].norm) continue;
      offenA += 1;
      wortMenge(A[i]).forEach(function (w) { var wl = wortListe.get(w); if (!wl) wortListe.set(w, wl = []); wl.push(i); });
    }
    if (offenA) {
      var haeufig = Math.max(40, Math.ceil(offenA / 4)), vorschlaege = [];
      for (j = 0; j < nB; j++) {
        if (zuA[j] >= 0 || !B[j].norm) continue;
        var stimmen = new Map();
        wortMenge(B[j]).forEach(function (w) {
          var wl = wortListe.get(w);
          if (!wl || wl.length > haeufig) return;
          for (var q = 0; q < wl.length; q++) stimmen.set(wl[q], (stimmen.get(wl[q]) || 0) + 1);
        });
        var beste = [];
        stimmen.forEach(function (zahl, ia) { if (A[ia].art === B[j].art) beste.push([zahl, ia]); });
        beste.sort(function (p, q) { return q[0] - p[0] || Math.abs(p[1] - j) - Math.abs(q[1] - j); });
        var top = null;
        for (var t = 0; t < beste.length && t < 6; t++) {
          var wert = aehnlichkeit(A[beste[t][1]], B[j]);
          if (wert >= V.GRENZEN.aehnlich && (!top || wert > top[0])) top = [wert, beste[t][1], j];
        }
        if (top) vorschlaege.push(top);
      }
      vorschlaege.sort(function (p, q) { return q[0] - p[0] || p[2] - q[2]; });
      vorschlaege.forEach(function (v) { if (zuB[v[1]] < 0 && zuA[v[2]] < 0) paar(v[1], v[2]); });
    }
    // 4. Reihenfolge: Paare, die nicht in die längste gemeinsame Folge passen, sind verschoben (weg + neu)
    var folge = [], verschoben = [];
    for (j = 0; j < nB; j++) if (zuA[j] >= 0) folge.push(j);
    var enden = [], vorher = new Int32Array(folge.length).fill(-1), endeBei = [];
    folge.forEach(function (jb, p) {
      var wertA = zuA[jb], lo = 0, hi = enden.length;
      while (lo < hi) { var mi = (lo + hi) >> 1; if (enden[mi] < wertA) lo = mi + 1; else hi = mi; }
      enden[lo] = wertA; endeBei[lo] = p; vorher[p] = lo > 0 ? endeBei[lo - 1] : -1;
    });
    var bleibt = new Uint8Array(folge.length), p = enden.length ? endeBei[enden.length - 1] : -1;
    while (p >= 0) { bleibt[p] = 1; p = vorher[p]; }
    folge.forEach(function (jb, q) {
      if (bleibt[q]) return;
      verschoben.push([zuA[jb], jb]);
      zuB[zuA[jb]] = -1; zuA[jb] = -1;
    });
    return { zuA: zuA, zuB: zuB, verschoben: verschoben };
  }

  /* ---------- weitere Unterschiede (Formate, Objekte) zählen ---------- */
  function gleichJson(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function ohneId(o) {
    var k = {};
    Object.keys(o).sort().forEach(function (n) { if (n !== 'id') k[n] = o[n]; });
    return JSON.stringify(k);
  }
  function formatVon(b) { return JSON.stringify([b.vorlage || 'standard', b.liste || null, b.ausrichtung || null, b.zeilenhoehe || null, b.fassung || null]); }
  function ohneZiffern(html) { return String(html || '').replace(/<span data-lw-fn="[^"]*">[^<]*<\/span>/g, ''); }
  function tagsVon(html) {
    var m = String(html || '').match(/<[a-z]+/g) || [], s = {};
    m.forEach(function (t) { if (t !== '<br' && t !== '<span') s[t] = 1; });
    return Object.keys(s).sort().join('');
  }
  function formatAnders(artA, htmlA, htmlB, gleicherText) {
    if (gleicherText) return ohneZiffern(htmlA) !== ohneZiffern(htmlB);
    return tagsVon(htmlA) !== tagsVon(htmlB);
  }
  /* Paare über die ID, sonst über gleichen Inhalt; zählt Geändertes, Fehlendes und Zusätzliches. */
  function zaehleDinge(la, lb, zeichen) {
    var n = 0, nachId = new Map(), benutzt = new Uint8Array(lb.length), restA = [];
    lb.forEach(function (b, j) { if (b.id != null && !nachId.has(b.id)) nachId.set(b.id, j); });
    la.forEach(function (a) {
      var j = a.id != null ? nachId.get(a.id) : undefined;
      if (j !== undefined && !benutzt[j]) { benutzt[j] = 1; if (zeichen(a) !== zeichen(lb[j])) n += 1; } else restA.push(a);
    });
    var frei = new Map();
    lb.forEach(function (b, j) { if (!benutzt[j]) { var z = zeichen(b); frei.set(z, (frei.get(z) || 0) + 1); } });
    restA.forEach(function (a) { var z = zeichen(a), f = frei.get(z); if (f) frei.set(z, f - 1); else n += 1; });
    frei.forEach(function (f) { n += f; });
    return n;
  }
  function lageVon(r) { return JSON.stringify([r.x, r.y, r.b, r.h, r.drehung || 0, r.rolle || null, r.fassung || null, r.link || null]); }
  function zaehleRahmen(la, lb) {
    var n = 0, nachId = new Map(), benutzt = new Uint8Array(lb.length), restA = [];
    lb.forEach(function (b, j) { if (b.id != null && !nachId.has(b.id)) nachId.set(b.id, j); });
    la.forEach(function (a) {
      var j = a.id != null ? nachId.get(a.id) : undefined;
      if (j !== undefined && !benutzt[j]) { benutzt[j] = 1; if (lageVon(a) !== lageVon(lb[j])) n += 1; } else restA.push(a);
    });
    var restB = lb.filter(function (b, j) { return !benutzt[j]; });
    for (var i = 0; i < Math.max(restA.length, restB.length); i++) {
      if (!restA[i] || !restB[i] || lageVon(restA[i]) !== lageVon(restB[i])) n += 1;
    }
    return n;
  }
  function zaehleDokument(alt, neu) {
    var n = 0;
    ['art', 'format', 'raender', 'kopfzeile', 'fusszeile', 'farben', 'design', 'master', 'foliennummer', 'layouts'].forEach(function (k) {
      if (!gleichJson(alt[k], neu[k])) n += 1;
    });
    var va = alt.vorlagen || {}, vb = neu.vorlagen || {}, ids = {};
    Object.keys(va).forEach(function (k) { ids[k] = 1; });
    Object.keys(vb).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (k) { if (!gleichJson(va[k], vb[k])) n += 1; });
    return n;
  }

  /* LW.vergleich.dokumente(alt, neu): siehe Kopf der Datei und AUFBAU 18. Liest nur, ändert keines der beiden Dokumente. */
  V.dokumente = function (alt, neu) {
    alt = alt || { seiten: [] }; neu = neu || { seiten: [] };
    var ea = lies(alt), eb = lies(neu), A = ea.bloecke, B = eb.bloecke, z = ordneZu(A, B);
    var out = [], nach = { format: 0, feste: 0, objekte: 0, seiten: 0, dokument: 0 };
    var eintragA = new Int32Array(A.length).fill(-1), eintragB = new Int32Array(B.length).fill(-1);
    var bewegtA = new Uint8Array(A.length), bewegtB = new Uint8Array(B.length);
    z.verschoben.forEach(function (v) { bewegtA[v[0]] = 1; bewegtB[v[1]] = 1; });

    function grund(ua, ub) {
      var u = ub || ua, e = { art: 'gleich', seitenId: u.seitenId, rahmenId: u.rahmenId };
      if (ua) { e.altBlock = ua.block; if (ub) { e.altSeitenId = ua.seitenId; e.altRahmenId = ua.rahmenId; } }
      if (ub) e.neuBlock = ub.block;
      return e;
    }
    function fuelle(e, ta, tb, na, nb) {   // ta/tb: Text (null = gibt es auf dieser Seite nicht)
      if (ta != null && tb != null) {
        e.altText = ta; e.neuText = tb;
        if (na === nb) e.art = 'gleich';
        else { e.art = 'geaendert'; e.teile = V.woerter(ta, tb); }
      } else if (tb != null) {
        e.art = 'neu'; e.neuText = tb; e.teile = tb ? [{ art: 'neu', text: tb }] : [];
        if (!nb) e.leer = true;
      } else {
        e.art = 'weg'; e.altText = ta; e.teile = ta ? [{ art: 'weg', text: ta }] : [];
        if (!na) e.leer = true;
      }
      return e;
    }
    function absatz(ua, ub, bewegt) {
      var e = fuelle(grund(ua, ub), ua ? ua.text : null, ub ? ub.text : null, ua ? ua.norm : null, ub ? ub.norm : null);
      if (bewegt) e.verschoben = true;
      if (ua && ub && (formatVon(ua.block) !== formatVon(ub.block) || formatAnders('absatz', ua.block.html, ub.block.html, e.art === 'gleich'))) { e.formatAnders = true; nach.format += 1; }
      out.push(e);
      return out.length - 1;
    }
    function zelle(ua, ub, ca, cb, bewegt) {
      var e = fuelle(grund(ua, ub), ca ? ca.text : null, cb ? cb.text : null, ca ? ca.norm : null, cb ? cb.norm : null);
      e.tabelle = true;
      if (ca) e.altZelle = { zeile: ca.zeile, spalte: ca.spalte };
      if (cb) e.zelle = { zeile: cb.zeile, spalte: cb.spalte };
      if (bewegt) e.verschoben = true;
      if (ca && cb) {
        var f = (ca.zelle.cs || 1) !== (cb.zelle.cs || 1) || (ca.zelle.rs || 1) !== (cb.zelle.rs || 1) || formatAnders('zelle', ca.zelle.html, cb.zelle.html, e.art === 'gleich');
        if (f) { e.formatAnders = true; nach.format += 1; }
      }
      out.push(e);
    }
    function zeilenPaar(ua, ub, za, zb) {
      var nachSpalte = {}, spalten = {};
      za.zellen.forEach(function (c) { nachSpalte[c.spalte] = c; spalten[c.spalte] = 1; });
      var neuNach = {};
      zb.zellen.forEach(function (c) { neuNach[c.spalte] = c; spalten[c.spalte] = 1; });
      Object.keys(spalten).map(Number).sort(function (p, q) { return p - q; }).forEach(function (s) { zelle(ua, ub, nachSpalte[s] || null, neuNach[s] || null); });
    }
    function tabelle(ua, ub, bewegt) {
      if (!ua || !ub) {
        (ua || ub).zeilen.forEach(function (zl) { zl.zellen.forEach(function (c) { if (ua) zelle(ua, null, c, null, bewegt); else zelle(null, ub, null, c, bewegt); }); });
        return;
      }
      var b1 = ua.block, b2 = ub.block;
      if ((b1.kopfzeilen || 0) !== (b2.kopfzeilen || 0) || !gleichJson(b1.spalten, b2.spalten) || (b1.fassung || null) !== (b2.fassung || null)) nach.format += 1;
      var nr = nummern(ua.zeilen, ub.zeilen, function (zl) { return zl.norm; });
      var schritte = myers(nr[0], nr[1], 400) || (wieder('w', ua.zeilen.length) + wieder('n', ub.zeilen.length));
      var i = 0, j = 0, p = 0;
      while (p < schritte.length) {
        if (schritte.charAt(p) === 'g') { zeilenPaar(ua, ub, ua.zeilen[i], ub.zeilen[j]); i += 1; j += 1; p += 1; continue; }
        var wegZ = [], neuZ = [];
        while (p < schritte.length && schritte.charAt(p) !== 'g') { if (schritte.charAt(p) === 'w') wegZ.push(ua.zeilen[i++]); else neuZ.push(ub.zeilen[j++]); p += 1; }
        var a = 0, b = 0, gleichViele = wegZ.length === neuZ.length;
        while (a < wegZ.length || b < neuZ.length) {
          if (a < wegZ.length && b < neuZ.length && (gleichViele || aehnlichkeit(wegZ[a], neuZ[b]) >= 0.3)) { zeilenPaar(ua, ub, wegZ[a++], neuZ[b++]); }
          else if (a < wegZ.length && (b >= neuZ.length || wegZ.length - a >= neuZ.length - b)) { wegZ[a++].zellen.forEach(function (c) { zelle(ua, ub, c, null); }); }
          else { neuZ[b++].zellen.forEach(function (c) { zelle(ua, ub, null, c); }); }
        }
      }
    }
    function gib(ua, ub, bewegt) {
      var u = ua || ub;
      if (u.art === 'tabelle') { tabelle(ua, ub, bewegt); return -1; }
      return absatz(ua, ub, bewegt);
    }

    // Lesefolge des neuen Dokuments; Gelöschtes steht dort, wo es im alten stand (vor dem nächsten gemeinsamen Absatz)
    var naechsterAnker = new Int32Array(B.length + 1), j, i = 0;
    naechsterAnker[B.length] = A.length;
    for (j = B.length - 1; j >= 0; j--) naechsterAnker[j] = z.zuA[j] >= 0 ? z.zuA[j] : naechsterAnker[j + 1];
    function wegBis(grenze) {
      for (; i < grenze; i++) if (z.zuB[i] < 0) eintragA[i] = gib(A[i], null, !!bewegtA[i]);
    }
    for (j = 0; j < B.length; j++) {
      wegBis(naechsterAnker[j]);
      if (z.zuA[j] >= 0) { eintragB[j] = gib(A[z.zuA[j]], B[j], false); i = z.zuA[j] + 1; }
      else eintragB[j] = gib(null, B[j], !!bewegtB[j]);
    }
    wegBis(A.length);
    z.verschoben.forEach(function (v) {
      var ia = eintragA[v[0]], ib = eintragB[v[1]];
      if (ia >= 0 && ib >= 0) { out[ia].partner = ib; out[ib].partner = ia; }
    });

    // Stellen zählen: zusammenhängend Gelöschtes und Neues ist eine Stelle
    var stellen = 0, imLauf = false;
    out.forEach(function (e) {
      if (e.leer) return;
      if (e.art === 'gleich') { imLauf = false; return; }
      if (e.art === 'geaendert') {
        var vorherGleich = true;
        e.teile.forEach(function (t) {
          if (t.art === 'gleich') { vorherGleich = true; return; }
          if (vorherGleich) stellen += 1;
          t.stelle = stellen; vorherGleich = false;
        });
        imLauf = false; return;
      }
      if (!imLauf) stellen += 1;
      imLauf = true;
      e.teile.forEach(function (t) { t.stelle = stellen; });
    });

    nach.feste = zaehleDinge(ea.fest, eb.fest, ohneId);
    nach.objekte = zaehleDinge(ea.objekte, eb.objekte, ohneId) + zaehleRahmen(ea.rahmen, eb.rahmen);
    nach.seiten = ((alt.seiten || []).length !== (neu.seiten || []).length) ? 1 : 0;
    nach.dokument = zaehleDokument(alt, neu);
    return { absaetze: out, weitere: nach.format + nach.feste + nach.objekte + nach.seiten + nach.dokument, weitereNach: nach, stellen: stellen };
  };

  /* ---------- Vergleich als normales Dokument mit Markierungen ----------
     Neues: unterstrichen + Textmarker grün. Gelöschtes: durchgestrichen + Textmarker rosa. Grundlage ist eine Kopie von neu. */
  V.MARKE = { neu: ['u', 'gruen'], weg: ['s', 'rosa'] };
  function huelle(art) {
    var m = V.MARKE[art], aussen = document.createElement(m[0]), innen = document.createElement('mark');
    innen.setAttribute('data-farbe', m[1]);
    aussen.appendChild(innen);
    return { aussen: aussen, innen: innen };
  }
  function textInKnoten(ziel, text) {
    text.split('\n').forEach(function (zeile, n) {
      if (n) ziel.appendChild(document.createElement('br'));
      if (zeile) ziel.appendChild(document.createTextNode(zeile));
    });
  }
  /* Fremde Bezüge (Fussnote, Querverweis, Kommentar …) aus Text des alten Dokuments lösen: Der Text bleibt, der Bezug nicht. */
  function ohneBezuege(html) {
    var t = document.createElement('template');
    t.innerHTML = String(html || '');
    Array.prototype.forEach.call(t.content.querySelectorAll('span[data-lw-fn]'), function (s) { s.remove(); });
    Array.prototype.forEach.call(t.content.querySelectorAll('span'), function (s) {
      while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s);
      s.remove();
    });
    Array.prototype.forEach.call(t.content.querySelectorAll('a[href^="#"]'), function (s) {
      while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s);
      s.remove();
    });
    return t.innerHTML;
  }
  function ganzMarkiert(html, art) {
    if (!textVon(html)) return LW.saeubern(html);
    var h = huelle(art), t = document.createElement('template');
    t.innerHTML = String(html || '');
    h.innen.appendChild(t.content);
    var d = document.createElement('div');
    d.appendChild(h.aussen);
    return LW.saeubern(d.innerHTML);
  }
  function markiert(html, teile) {
    var t = document.createElement('template'), wurzel, eigene = new Set(), pos = 0, plan = [];
    t.innerHTML = String(html || '');
    wurzel = t.content;
    teile.forEach(function (teil) {
      if (teil.art === 'weg') plan.push({ art: 'weg', von: pos, text: teil.text });
      else { if (teil.art === 'neu') plan.push({ art: 'neu', von: pos, bis: pos + teil.text.length }); pos += teil.text.length; }
    });
    function liste() {
      var l = [], p = 0;
      blaetter(wurzel, function (k) { var n = k.nodeType === 3 ? k.nodeValue.length : 1; l.push({ k: k, von: p, bis: p + n }); p += n; });
      return l;
    }
    for (var q = plan.length - 1; q >= 0; q--) {   // von hinten, damit die Stellen davor gültig bleiben
      var s = plan[q], l = liste(), i;
      if (s.art === 'neu') {
        for (i = l.length - 1; i >= 0; i--) {
          var e = l[i];
          if (e.k.nodeType !== 3 || e.bis <= s.von || e.von >= s.bis) continue;
          var k = e.k, a = Math.max(s.von, e.von) - e.von, b = Math.min(s.bis, e.bis) - e.von;
          if (b < k.nodeValue.length) k.splitText(b);
          if (a > 0) k = k.splitText(a);
          var h = huelle('neu');
          k.parentNode.insertBefore(h.aussen, k);
          h.innen.appendChild(k);
          eigene.add(h.aussen); eigene.add(h.innen);
        }
      } else {
        var w = huelle('weg'), ort = null;
        textInKnoten(w.innen, s.text);
        for (i = 0; i < l.length; i++) if (s.von >= l[i].von && s.von < l[i].bis) { ort = l[i]; break; }
        if (!ort) {
          if (!l.length) wurzel.appendChild(w.aussen);
          else { var letzter = l[l.length - 1].k; while (eigene.has(letzter.parentNode)) letzter = letzter.parentNode; letzter.parentNode.insertBefore(w.aussen, letzter.nextSibling); }
        } else {
          var kn = ort.k, ab = s.von - ort.von;
          if (kn.nodeType === 3 && ab > 0) kn = kn.splitText(ab);
          while (eigene.has(kn.parentNode) && !kn.previousSibling) kn = kn.parentNode;
          kn.parentNode.insertBefore(w.aussen, kn);
        }
        eigene.add(w.aussen); eigene.add(w.innen);
      }
    }
    var d = document.createElement('div');
    d.appendChild(wurzel);
    return LW.saeubern(d.innerHTML);
  }
  V.markiert = markiert;

  function tabelleEinfach(b) {
    var n = -1, ok = true;
    (b.zeilen || []).forEach(function (zl) {
      if (n < 0) n = zl.length; else if (zl.length !== n) ok = false;
      zl.forEach(function (c) { if (!c || c.weg || (c.cs || 1) !== 1 || (c.rs || 1) !== 1) ok = false; });
    });
    return ok ? n : -1;
  }
  /* LW.vergleich.alsDokument(ergebnis, neu, titel) -> neues Dokument (noch nicht gespeichert). Ändert weder ergebnis noch neu. */
  V.alsDokument = function (erg, neu, titel) {
    var d = LW.story.kopie(neu);   // X-06c: eine JSON-Kopie verlöre den Text verketteter Rahmen (rahmen.bloecke ist dort nicht aufzählbar)
    d.id = LW.neueId('d'); d.titel = String(titel || 'Vergleich').slice(0, 200); d.erstellt = d.geaendert = LW.jetzt();
    delete d.nurLesen; delete d.nachverfolgen;
    var karte = new Map(), ersterRahmen = null;
    d.seiten.forEach(function (s) { s.rahmen.forEach(function (r) {
      if (!istTextrahmen(r)) return;
      if (!ersterRahmen) ersterRahmen = r;
      r.bloecke.forEach(function (b) { if (b && b.id != null) karte.set(b.id, { block: b, rahmen: r }); });
    }); });
    if (!ersterRahmen) { var seite = LW.neueSeite(d, 'text'); d.seiten.push(seite); ersterRahmen = seite.rahmen[0]; ersterRahmen.bloecke = []; }
    var ort = null;                 // { rahmen, nachId }: hinter diesem Block kommt das nächste Gelöschte
    var tabellen = new Map();       // neuBlock.id -> { versatz, letzte, einfach, reste: [] }
    var ganzeWeg = new Set();
    function fuegeEin(block) {
      var r = ort ? ort.rahmen : ersterRahmen, an = 0;
      if (ort && ort.nachId != null) { for (var q = 0; q < r.bloecke.length; q++) if (r.bloecke[q].id === ort.nachId) an = q + 1; }
      r.bloecke.splice(an, 0, block);
      ort = { rahmen: r, nachId: block.id };
    }
    function standVon(e, kb) {
      var st = tabellen.get(kb.block.id);
      if (!st) {
        var sa = e.altBlock ? tabelleEinfach(e.altBlock) : -1, sb = tabelleEinfach(kb.block);
        st = { versatz: 0, letzte: -1, einfach: sa > 0 && sa === sb, reste: [], fertig: {} };
        tabellen.set(kb.block.id, st);
      }
      return st;
    }
    erg.absaetze.forEach(function (e) {
      var kb = e.neuBlock ? karte.get(e.neuBlock.id) : null;
      if (e.tabelle) {
        if (kb && e.zelle) {                                   // Zelle gibt es im neuen Dokument
          var st = standVon(e, kb), c = kb.block.zeilen[e.zelle.zeile + st.versatz][e.zelle.spalte];
          if (e.art === 'geaendert') c.html = markiert(c.html, e.teile);
          else if (e.art === 'neu') c.html = ganzMarkiert(c.html, 'neu');
          st.letzte = e.zelle.zeile;
          ort = { rahmen: kb.rahmen, nachId: kb.block.id };
        } else if (kb) {                                       // Zelle fehlt in einer Tabelle, die es noch gibt
          var s2 = standVon(e, kb), zeileAlt = e.altBlock.zeilen[e.altZelle.zeile];
          var ganzeZeile = s2.einfach && !s2.fertig[e.altZelle.zeile];
          if (s2.einfach) {
            if (ganzeZeile) {
              s2.fertig[e.altZelle.zeile] = 1;
              kb.block.zeilen.splice(s2.letzte + s2.versatz + 1, 0, zeileAlt.map(function (z) { return { html: ganzMarkiert(ohneBezuege(z.html), 'weg'), cs: 1, rs: 1 }; }));
              s2.versatz += 1;
            }
          } else if (!e.leer) s2.reste.push(e.altText);
          ort = { rahmen: kb.rahmen, nachId: kb.block.id };
        } else if (e.altBlock && !ganzeWeg.has(e.altBlock)) {   // ganze Tabelle gelöscht
          ganzeWeg.add(e.altBlock);
          var kopie = JSON.parse(JSON.stringify(e.altBlock));
          kopie.id = LW.neueId('b');
          kopie.zeilen.forEach(function (zl) { zl.forEach(function (z) { if (z && !z.weg) z.html = ganzMarkiert(ohneBezuege(z.html), 'weg'); }); });
          fuegeEin(kopie);
        }
        return;
      }
      if (kb) {
        if (e.art === 'geaendert') kb.block.html = markiert(kb.block.html, e.teile);
        else if (e.art === 'neu') kb.block.html = ganzMarkiert(kb.block.html, 'neu');
        ort = { rahmen: kb.rahmen, nachId: kb.block.id };
      } else if (e.art === 'weg' && !e.leer && e.altBlock) {
        var b = JSON.parse(JSON.stringify(e.altBlock));
        b.id = LW.neueId('b'); b.html = ganzMarkiert(ohneBezuege(b.html), 'weg');
        if (!d.vorlagen || !d.vorlagen[b.vorlage]) b.vorlage = 'standard';
        fuegeEin(b);
      }
    });
    // Gelöschte Zellen, die sich nicht als Zeile zurücksetzen lassen (verbundene Zellen, andere Spaltenzahl): als Absatz hinter der Tabelle
    tabellen.forEach(function (st, id) {
      if (!st.reste.length) return;
      var kb = karte.get(id), h = huelle('weg'), div = document.createElement('div');
      st.reste.forEach(function (t, n) { if (n) h.innen.appendChild(document.createTextNode(' | ')); textInKnoten(h.innen, t); });
      div.appendChild(document.createTextNode('Aus dieser Tabelle gelöscht: '));
      div.appendChild(h.aussen);
      var p = LW.neuerBlock('standard', LW.saeubern(div.innerHTML));
      for (var q = 0; q < kb.rahmen.bloecke.length; q++) if (kb.rahmen.bloecke[q].id === id) { kb.rahmen.bloecke.splice(q + 1, 0, p); break; }
    });
    /* X-06c: Markierungen und eingefügte Blöcke stehen in den Rahmen; die Stories der Kopie daraus neu zusammensetzen, die Rahmen tragen wieder die Ansicht */
    LW.dossier.storiesAusRahmen(d, true);
    return d;
  };

  /* =====================================================================================
     Teil 2: Oberfläche
     ===================================================================================== */
  var ui = LW.ui, el = ui.el, A = LW.ablage;
  /* Fehlersatz ohne Rohtext: was nicht ging, plus was man tun kann (Rohtext nur in die Konsole) */
  function satz(e, was) { if (e) console.warn('LW Vergleich:', e); return LW.fehlerText ? LW.fehlerText(e, was) : was + '. Versuche es noch einmal.'; }
  function fehlerToast(was, e) { if (ui.fehler) ui.fehler(was, e); else ui.toast(satz(e, was), 'fehler'); }
  function grundGesperrt() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Vergleichen geht nur im Modus «Bearbeiten». Im Modus «Lernende» ist es gesperrt.';
    return true;
  }
  function fassungName(f) { return (f.name || (f.auto ? 'Automatisch' : 'Ohne Namen')) + ', ' + LW.datum(f.zeit); }
  function offenesDoc() {
    LW.editor.syncAusDom();
    return LW.story.kopie(LW.zustand.doc);   // Story-sichere Kopie (06b-story.js): Der Vergleich arbeitet nie am offenen Dokument
  }

  function zeigen() {
    var doc = LW.zustand.doc;
    Promise.all([A.liste(), A.fassungen(doc.id)]).then(function (r) {
      var andere = r[0].filter(function (e) { return e.id !== doc.id; }), fassungen = r[1];
      wahlDialog(doc, andere, fassungen);
    }, function (e) { fehlerToast('Die Liste der Dokumente liess sich nicht lesen', e); });
    return true;
  }

  function wahlDialog(doc, andere, fassungen) {
    if (!andere.length && !fassungen.length) {
      ui.dialog({ titel: 'Vergleichen mit …', breite: 520, klasse: 'lw-dialog--vergleich-wahl',
        inhalt: ui.leer ? ui.leer({ titel: 'Noch nichts zum Vergleichen', text: 'In deiner Bibliothek liegt nur dieses eine Dokument, und es hat keine früheren Fassungen. Lege ein zweites Dokument an oder halte unter «Sichern und Fassungen» eine Fassung fest.' })
          : el('p', { class: 'lw-vg-nichts', text: 'Es gibt noch nichts zum Vergleichen: In deiner Bibliothek liegt nur dieses eine Dokument, und es hat keine früheren Fassungen. Lege ein zweites Dokument an oder halte unter «Sichern und Fassungen» eine Fassung fest.' }),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return;
    }
    var name = 'lw-vg-' + LW.neueId('n');
    function wahl(gruppe, wert, text, an, gesperrt) {
      var i = el('input', { type: 'radio', name: name + gruppe, value: wert, checked: an, disabled: gesperrt });
      return { feld: i, zeile: el('label', { class: 'lw-vg-wahl' }, [i, el('span', { text: text })]) };
    }
    var rDok = wahl('q', 'dokument', andere.length ? 'Mit einem anderen Dokument aus der Bibliothek' : 'Mit einem anderen Dokument (in der Bibliothek liegt kein anderes)', !!andere.length, !andere.length);
    var rFas = wahl('q', 'fassung', fassungen.length ? 'Mit einer früheren Fassung dieses Dokuments' : 'Mit einer früheren Fassung dieses Dokuments (es gibt noch keine)', !andere.length, !fassungen.length);
    var sDok = el('select', { class: 'lw-auswahl', 'aria-label': 'Anderes Dokument', data: { feld: 'dokument' } }, andere.map(function (e) {
      return el('option', { value: e.id, text: e.titel + ' (' + (e.art === 'praesentation' ? 'Präsentation' : 'Dokument') + ', ' + LW.datum(e.geaendert) + ')' });
    }));
    var sFas = el('select', { class: 'lw-auswahl', 'aria-label': 'Frühere Fassung', data: { feld: 'fassung' } }, fassungen.map(function (f) {
      return el('option', { value: f.fid, text: fassungName(f) });
    }));
    var oAnd = wahl('o', 'anderes', 'Das Gewählte ist das Original. Das offene Dokument ist die Überarbeitung.', true);
    var oOff = wahl('o', 'offen', 'Das offene Dokument ist das Original. Das Gewählte ist die Überarbeitung.', false);
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true });
    function stelleEin() { sDok.disabled = !rDok.feld.checked; sFas.disabled = !rFas.feld.checked; }
    rDok.feld.addEventListener('change', stelleEin); rFas.feld.addEventListener('change', stelleEin);
    stelleEin();
    var inhalt = el('div', { class: 'lw-vg-wahlen' }, [
      el('p', { text: 'Offen ist «' + doc.titel + '». Wähle, womit du es vergleichen willst.' }),
      el('fieldset', { class: 'lw-feldgruppe lw-vg-gruppe' }, [el('legend', { text: 'Womit vergleichen?' }), rDok.zeile, sDok, rFas.zeile, sFas]),
      el('fieldset', { class: 'lw-feldgruppe lw-vg-gruppe' }, [el('legend', { text: 'Welches ist das Original?' }), oAnd.zeile, oOff.zeile]),
      el('p', { class: 'lw-text-leise', text: 'Das Vergleichen ändert kein Dokument. Du siehst nur, was anders ist.' }),
      fehler
    ]);
    var laeuft = false;
    var dlg = ui.dialog({ titel: 'Vergleichen mit …', breite: 560, klasse: 'lw-dialog--vergleich-wahl', eingabe: true, inhalt: inhalt, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Vergleichen', art: 'haupt', id: 'vergleichen', aktion: function () {
        if (laeuft) return false;
        var g = grundGesperrt();
        if (g !== true) { fehler.textContent = g; fehler.hidden = false; return false; }
        var mitFassung = rFas.feld.checked, laden, titelAnderes;
        if (mitFassung) {
          var f = fassungen.filter(function (x) { return x.fid === sFas.value; })[0];
          if (!f) return false;
          titelAnderes = doc.titel + ' (Fassung: ' + fassungName(f) + ')';
          laden = A.fassungLaden(doc.id, f.fid);
        } else {
          var e = andere.filter(function (x) { return x.id === sDok.value; })[0];
          if (!e) return false;
          titelAnderes = e.titel;
          laden = A.laden(e.id);
        }
        laeuft = true; fehler.hidden = true;
        var fp = ui.fortschritt ? ui.fortschritt('Die Dokumente werden verglichen …') : null;
        laden.then(function (anderes) {
          var offenes = offenesDoc(), original = oAnd.feld.checked;
          var alt = original ? anderes : offenes, neu = original ? offenes : anderes;
          var titelAlt = original ? titelAnderes : doc.titel, titelNeu = original ? doc.titel : titelAnderes;
          var erg = V.dokumente(alt, neu);
          if (fp) fp.weg();
          dlg.schliessen();
          ergebnisDialog({ erg: erg, alt: alt, neu: neu, titelAlt: titelAlt, titelNeu: titelNeu });
        }).catch(function (err) {
          laeuft = false; if (fp) fp.weg();
          fehler.textContent = satz(err, 'Das Vergleichen ging nicht');
          fehler.hidden = false;
        });
        return false;
      } }
    ] });
  }

  /* ---------- Ergebnis zeichnen ---------- */
  function zahlWort(n, eins, viele) { return n === 1 ? eins : n + ' ' + viele; }
  function zeichne(v) {
    var erg = v.erg, neu = v.neu, seitenNr = {}, wort = neu.art === 'praesentation' ? 'Folie' : 'Seite';
    (neu.seiten || []).forEach(function (s, n) { seitenNr[s.id] = n + 1; });
    var posten = [], letzteSeite = null;
    function teilEl(t) {
      if (t.art === 'gleich') return document.createTextNode(t.text);
      var neuArt = t.art === 'neu';
      return el(neuArt ? 'ins' : 'del', { class: neuArt ? 'lw-vg-neu' : 'lw-vg-weg' }, [el('span', { class: 'lw-vg-sr', text: neuArt ? ' Neu: ' : ' Gelöscht: ' }), t.text, el('span', { class: 'lw-vg-sr', text: neuArt ? ' (Ende neu) ' : ' (Ende gelöscht) ' })]);
    }
    erg.absaetze.forEach(function (e) {
      if (e.leer) return;
      if (e.art === 'gleich' && !e.neuText) return;
      if (e.neuBlock && e.seitenId !== letzteSeite && seitenNr[e.seitenId]) {
        letzteSeite = e.seitenId;
        posten.push({ gleich: true, el: el('h3', { class: 'lw-vg-seite', text: wort + ' ' + seitenNr[e.seitenId] }) });
      }
      var p = el('p', { class: 'lw-vg-absatz', data: { art: e.art } });
      if (e.tabelle) {
        var z = e.zelle || e.altZelle;
        p.appendChild(el('span', { class: 'lw-vg-ort', text: 'Tabelle, Zeile ' + (z.zeile + 1) + ', Spalte ' + (z.spalte + 1) + ': ' }));
      }
      if (e.art === 'gleich') p.appendChild(document.createTextNode(e.neuText));
      else {
        var gruppe = null, nr = null;
        e.teile.forEach(function (t) {
          if (t.art === 'gleich') { gruppe = null; nr = null; p.appendChild(teilEl(t)); return; }
          if (!gruppe || nr !== t.stelle) { nr = t.stelle; gruppe = el('span', { class: 'lw-vg-stelle', data: { stelle: String(nr) } }); p.appendChild(gruppe); }
          gruppe.appendChild(teilEl(t));
        });
        if (e.verschoben) p.appendChild(el('span', { class: 'lw-vg-ort', text: e.art === 'weg' ? ' (von hier verschoben)' : ' (hierher verschoben)' }));
      }
      posten.push({ gleich: e.art === 'gleich', absatz: true, el: p });
    });
    // lange unveränderte Strecken einklappen (je ein Absatz davor und danach bleibt als Halt sichtbar)
    var ziel = el('div', { class: 'lw-vg-text lw-hell', tabindex: '0', role: 'region', 'aria-label': 'Text mit den Änderungen' });
    var i = 0;
    while (i < posten.length) {
      if (!posten[i].gleich) { ziel.appendChild(posten[i].el); i += 1; continue; }
      var j = i;
      while (j < posten.length && posten[j].gleich) j += 1;
      var lauf = posten.slice(i, j), vorn = i > 0 ? 1 : 0, hinten = j < posten.length ? 1 : 0;
      var mitte = lauf.slice(vorn, lauf.length - hinten), zahl = mitte.filter(function (x) { return x.absatz; }).length;
      if (zahl >= 3) {
        lauf.slice(0, vorn).forEach(function (x) { ziel.appendChild(x.el); });
        ziel.appendChild(el('details', { class: 'lw-vg-gleich' }, [el('summary', { text: zahl + ' unveränderte Absätze zeigen' })].concat(mitte.map(function (x) { return x.el; }))));
        lauf.slice(lauf.length - hinten).forEach(function (x) { if (hinten) ziel.appendChild(x.el); });
      } else lauf.forEach(function (x) { ziel.appendChild(x.el); });
      i = j;
    }
    if (!posten.length) ziel.appendChild(el('p', { class: 'lw-text-leise', text: 'Beide Dokumente enthalten keinen Text.' }));
    return ziel;
  }

  function ergebnisDialog(v) {
    var erg = v.erg, n = erg.stellen, aktuell = 0;
    var text = zeichne(v);
    var zaehler = el('p', { class: 'lw-vg-zaehler', data: { feld: 'stellen' }, text: n ? zahlWort(n, '1 Stelle geändert', 'Stellen geändert') : 'Keine Stelle geändert: Der Text ist gleich.' });
    var weitere = el('p', { class: 'lw-vg-weitere', data: { feld: 'weitere' }, text: erg.weitere
      ? zahlWort(erg.weitere, '1 weiterer Unterschied', 'weitere Unterschiede') + ' an Formaten und Objekten (hier nicht einzeln gezeigt)'
      : 'Keine weiteren Unterschiede an Formaten und Objekten' });
    var stand = el('p', { class: 'lw-vg-stand', role: 'status', 'aria-live': 'polite', data: { feld: 'stand' }, text: n ? 'Noch keine Änderung gewählt.' : '' });
    function gehe(richtung) {
      if (!n) { stand.textContent = 'Es gibt keine geänderte Stelle.'; return; }
      aktuell = aktuell + richtung;
      if (aktuell > n) aktuell = 1;
      if (aktuell < 1) aktuell = n;
      Array.prototype.forEach.call(text.querySelectorAll('.lw-vg-aktuell'), function (x) { x.classList.remove('lw-vg-aktuell'); });
      var els = text.querySelectorAll('.lw-vg-stelle[data-stelle="' + aktuell + '"]'), vorlesen = '';
      Array.prototype.forEach.call(els, function (x) {
        x.classList.add('lw-vg-aktuell');
        Array.prototype.forEach.call(x.querySelectorAll('ins, del'), function (teil) {
          vorlesen += (teil.tagName === 'INS' ? ' Neu: ' : ' Gelöscht: ') + teil.childNodes[1].nodeValue + '.';
        });
      });
      if (els.length) els[0].scrollIntoView({ block: 'center' });
      vorlesen = vorlesen.replace(/\s+/g, ' ').trim();
      stand.textContent = 'Änderung ' + aktuell + ' von ' + n + (vorlesen ? ': ' + (vorlesen.length > 160 ? vorlesen.slice(0, 160) + ' …' : vorlesen) : '');
    }
    var zurueck = ui.knopf('Vorherige', 'klein', function () { gehe(-1); }, 'pfeil-links');
    var weiter = ui.knopf('Nächste Änderung', 'klein', function () { gehe(1); }, 'pfeil-rechts');
    zurueck.setAttribute('data-knopf', 'vorherige'); weiter.setAttribute('data-knopf', 'naechste');
    if (!n) { zurueck.setAttribute('aria-disabled', 'true'); weiter.setAttribute('aria-disabled', 'true'); }
    var gesichert = el('p', { class: 'lw-text-leise', role: 'status', data: { feld: 'gesichert' },
      text: '«Als neues Dokument sichern» legt ein normales Dokument an, in dem Neues unterstrichen und grün markiert und Gelöschtes durchgestrichen und rosa markiert ist.' });
    var inhalt = el('div', { class: 'lw-vg' }, [
      el('p', { class: 'lw-vg-wer' }, [el('b', { text: 'Original: ' }), '«' + v.titelAlt + '»', el('br'), el('b', { text: 'Überarbeitet: ' }), '«' + v.titelNeu + '»']),
      el('div', { class: 'lw-vg-kopf' }, [el('div', { class: 'lw-vg-zahlen' }, [zaehler, weitere]), el('div', { class: 'lw-vg-knoepfe' }, [zurueck, weiter])]),
      el('p', { class: 'lw-vg-legende lw-hell' }, [el('ins', { class: 'lw-vg-neu', text: 'Neues ist unterstrichen' }), ' · ', el('del', { class: 'lw-vg-weg', text: 'Gelöschtes ist durchgestrichen' })]),
      stand, text, gesichert
    ]);
    var sichert = false;
    var dlg = ui.dialog({ titel: 'Vergleich', breite: 960, klasse: 'lw-dialog--vergleich', ohneEnter: true, inhalt: inhalt, knoepfe: [
      { text: 'Als neues Dokument sichern', art: 'ghost', id: 'sichern', aktion: function () {
        if (sichert) return false;
        var g = grundGesperrt();
        if (g !== true) { ui.toast(g, 'hinweis'); return false; }
        if (v.neu.nurLesen) { ui.toast('Das überarbeitete Dokument stammt aus einer neueren Fassung des Werkzeugs. Daraus lässt sich kein neues Dokument sichern.', 'hinweis'); return false; }
        sichert = true;
        var d;
        try { d = V.alsDokument(erg, v.neu, 'Vergleich: ' + v.titelAlt + ' mit ' + v.titelNeu); }
        catch (e) { sichert = false; console.error('LW Vergleich sichern', e); fehlerToast('Das Sichern ging nicht', e); return false; }
        A.medienVerknuepfen(d.id, LW.medienIds(d)).then(function () { return A.speichern(d); }).then(function () {
          sichert = false;
          gesichert.textContent = 'Gesichert als «' + d.titel + '». Du findest es in der Bibliothek. Es ist ein normales Dokument mit Markierungen; die beiden verglichenen Dokumente sind unverändert.';
          ui.toast('Neues Dokument «' + d.titel + '» gesichert.', 'ok', { knoepfe: [{ text: 'Öffnen', aktion: function () { dlg.schliessen(); LW.oeffne(d.id); } }] });
          V.letztesNeues = d.id;
        }, function (e) { sichert = false; fehlerToast('Das Sichern ging nicht', e); });
        return false;
      } },
      { text: 'Schliessen', art: 'ghost', id: 'schliessen' }
    ] });
    if (n) weiter.focus(); else text.focus();
    return dlg;
  }
  V.zeigeErgebnis = ergebnisDialog;

  LW.befehl('vergleich.zeigen', {
    titel: 'Dokumente vergleichen', funktion: 'W14', auchGeschuetzt: true,   // liest nur, darum auch im geschützten Dokument
    aktiv: grundGesperrt,
    ausfuehren: zeigen
  });
  LW.funktionEcht('W14', 'vergleich.zeigen');
})();

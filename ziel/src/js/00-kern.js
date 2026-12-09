/* == 00-kern.js: Namensraum, Ereignisse, Rückgängig, Befehle, Helfer. Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW = {
    version: '0.2.0',
    zustand: { doc: null, ansicht: 'bibliothek', modus: 'bearbeiten', seitenId: null, zoom: 1 },
    ui: {}, editor: {}, hinweise: {}, ablage: {}
  };

  /* ---------- Ereignisse ---------- */
  var hoerer = {};
  /* P1 (PERF-07/ARCH-04): LW.an und LW.anZuerst geben eine Abmeldefunktion zurück. Sie nimmt genau diese Anmeldung wieder weg
     (mehrfaches Aufrufen schadet nicht). Wer Hörer für einen Dialog anmeldet, meldet sie beim Schliessen damit ab. */
  function abmelder(name, fn) {
    var weg = false;
    return function () {
      if (weg) return; weg = true;
      var l = hoerer[name], i = l ? l.indexOf(fn) : -1;
      if (i >= 0) l.splice(i, 1);
    };
  }
  LW.an = function (name, fn) { (hoerer[name] = hoerer[name] || []).push(fn); return abmelder(name, fn); };
  LW.anZuerst = function (name, fn) { (hoerer[name] = hoerer[name] || []).unshift(fn); return abmelder(name, fn); };   // vor allen anderen Hörern (z. B. Zwischenspeicher verwerfen)
  LW.hoererZahl = function (name) { return (hoerer[name] || []).length; };   // für Prüfungen (Lecks)

  /* P1 (PERF-07): Ein gemeinsamer MutationObserver auf #lw-seiten (childList, subtree) statt einem je Modul (72-uebergaenge, 73-animationen,
     77-aufnahme). Jeder Hörer bekommt dieselbe Liste der Änderungen wie bisher sein eigener Beobachter. 97-schutz.js behält seinen eigenen:
     Er verwirft mit takeRecords() die Änderungen, die er selbst macht; bei einem gemeinsamen Beobachter gingen sie auch den anderen verloren.
     Rückgabe false: kein
     #lw-seiten oder kein MutationObserver (dann wie bisher nichts beobachten). LW.seitenBeobachter.hoerer: Zahl der Hörer (für Prüfungen). */
  var seitenBeob = null, seitenHoerer = [];
  LW.beobachteSeiten = function (fn) {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return false;
    if (!seitenBeob) {
      var b = document.getElementById('lw-seiten'); if (!b) return false;
      seitenBeob = new MutationObserver(function (liste) {
        seitenHoerer.slice().forEach(function (f) { try { f(liste); } catch (e) { console.error('LW Seiten-Beobachter', e); } });
      });
      seitenBeob.observe(b, { childList: true, subtree: true });
    }
    seitenHoerer.push(fn);
    LW.seitenBeobachter.hoerer = seitenHoerer.length;
    return true;
  };
  LW.seitenBeobachter = { hoerer: 0 };
  /* Betrifft eine der Änderungen die Seiten selbst (Seite kam, ging oder wurde ersetzt; ein direktes Kind einer Seite kam oder ging)?
     Getipptes und alles andere in den Rahmen nicht. Für Zeichen, die direkt an der Seite hängen. */
  LW.seitenEbene = function (liste) {
    for (var i = 0; i < liste.length; i++) {
      var t = liste[i].target;
      if (t && t.nodeType === 1 && (t.id === 'lw-seiten' || t.classList.contains('lw-seite'))) return true;
    }
    return false;
  };
  LW.melde = function (name, daten) {
    (hoerer[name] || []).slice().forEach(function (fn) {
      try { fn(daten); } catch (e) { console.error('LW Ereignis ' + name, e); }
    });
  };

  /* ---------- kleine Helfer ---------- */
  var zaehler = 0;
  LW.neueId = function (praefix) {
    zaehler += 1;
    return (praefix || 'x') + '_' + Date.now().toString(36) + zaehler.toString(36) + Math.random().toString(36).slice(2, 6);
  };
  LW.esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  LW.textAus = function (html) {
    var t = document.createElement('template');
    t.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n');
    return t.content.textContent || '';
  };
  LW.MM = 96 / 25.4; // px je mm bei Zoom 100 %
  LW.jetzt = function () { return new Date().toISOString(); };
  LW.uhr = function (iso) {
    var d = iso ? new Date(iso) : new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  };
  LW.datum = function (iso) {
    var d = new Date(iso);
    return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear() + ', ' + LW.uhr(iso);
  };

  /* ---------- Fehler in einfachen Sätzen ----------
     LW.fehlerText(e, was) -> '<was>. <Grund in einfachen Worten> <Was tun>'. «was» ist ein ganzer Satzanfang,
     z. B. 'Das PDF liess sich nicht erstellen'. Der Rohfehler geht nur in die Konsole, nie in die Oberfläche.
     Ein Text in gutem Deutsch (eigene Meldung eines Moduls, ohne Stack und ohne Englisch) darf als Grund stehen. */
  var ENGLISCH = /\b(the|is|are|of|not|no|failed|fail|error|undefined|null|nan|cannot|can't|could|invalid|unexpected|to|and|for|with|from|property|function|object|read|write|unable|denied|allowed)\b/i;
  var DEUTSCH = /[äöüÄÖÜ]|\b(nicht|kein|keine|ist|sind|die|der|das|den|dem|ein|eine|einen|zu|und|sich|lässt|liess|wurde|gibt|fehlt|bitte)\b/i;
  function gutesDeutsch(t, streng) {
    t = String(t == null ? '' : t).trim();
    if (!t || t.length > 240) return '';
    if (/[\n\r]|\bat\s+\S+\s*\(|@\S+:\d+|https?:|\/\/|[{}<>\[\]=;\\]|\w+(Error|Exception)\b/.test(t)) return '';
    if (ENGLISCH.test(t) || !/^[A-ZÄÖÜ«]/.test(t)) return '';
    if (streng && !DEUTSCH.test(t)) return '';
    return /[.!?»]$/.test(t) ? t : t + '.';
  }
  var NOCHMAL = 'Versuch es noch einmal.';
  var ALLGEMEIN = 'Versuch es noch einmal. Bleibt der Fehler, lade die Seite neu.';
  function grundAus(e) {
    var name = '', code = '', text = '';
    try {
      if (e && typeof e === 'object') { name = String(e.name || ''); code = e.code == null ? '' : String(e.code); text = String(e.message || ''); }
      else if (e != null) text = String(e);
    } catch (f) { /* unlesbarer Fehler: allgemeiner Satz */ }
    var alles = name + ' ' + code + ' ' + text;
    var offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (/^(QuotaExceededError|NS_ERROR_DOM_QUOTA_REACHED)$/.test(name) || code === '22' || code === '1014' || /quota|storage.{0,20}full|disk.{0,10}full|speicher.{0,12}voll/i.test(alles))
      return { grund: 'Der Speicher im Browser ist voll.', tun: 'Lösche alte Dokumente oder leere den Papierkorb in der Bibliothek und versuch es dann noch einmal.' };
    if (name === 'AbortError' || code === '20' || /^(declined|dismissed|cancell?ed|abort(ed)?)$/i.test(code) || /\babort(ed)?\b|abgebrochen/i.test(text))
      return { grund: 'Der Vorgang wurde abgebrochen.', tun: 'Du kannst ihn noch einmal starten.' };
    if (name === 'TimeoutError' || code === '23' || /time ?out|timed out|zeitüberschreitung|dauerte zu lange/i.test(alles))
      return { grund: 'Es hat zu lange gedauert.', tun: NOCHMAL };
    if (name === 'NetworkError' || code === '19' || /failed to fetch|networkerror|network request failed|load failed|net::|\boffline\b|konnte nicht geladen werden|keine verbindung/i.test(alles) || (offline && name === 'TypeError'))
      return { grund: 'Es gibt gerade keine Verbindung zum Internet.', tun: 'Prüfe die Verbindung und versuch es dann noch einmal.' };
    if (/^(NotAllowedError|SecurityError|PermissionDeniedError)$/.test(name) || code === '18' || /not allowed|permission|denied|insecure|nicht erlaubt/i.test(alles))
      return { grund: 'Der Browser hat den Zugriff nicht erlaubt.', tun: 'Erlaube den Zugriff in den Einstellungen des Browsers und versuch es dann noch einmal.' };
    if (/^(NotFoundError|NotReadableError|EncodingError)$/.test(name) && !/\bnode\b/i.test(text) || /not ?readable|could not be read|nicht lesbar|liess sich nicht lesen/i.test(text))
      return { grund: 'Die Datei liess sich nicht lesen.', tun: 'Prüfe, ob es die Datei noch gibt, und wähle sie noch einmal aus.' };
    if (/^(zu-?gross|too-?large)$/i.test(code) || /too large|too big|zu gross|exceeds.{0,20}(size|limit)|payload|maximum.{0,10}size/i.test(alles) || (name === 'RangeError' && /length|allocation|array buffer/i.test(text)))
      return { grund: 'Die Datei ist zu gross.', tun: 'Nimm eine kleinere Datei oder teile sie auf und versuch es dann noch einmal.' };
    var deutsch = typeof e === 'string' ? gutesDeutsch(e, false) : e && typeof e === 'object' && (!name || name === 'Error') ? gutesDeutsch(text, true) : '';
    if (deutsch) return { grund: deutsch, tun: NOCHMAL };
    return { grund: '', tun: ALLGEMEIN };
  }
  LW.fehlerText = function (e, was) {
    try { console.error(was || 'Fehler', e); } catch (f) { /* keine Konsole */ }
    var satz = String(was == null || was === '' ? 'Das ging nicht' : was).trim().replace(/[\s.:;,]+$/, '');
    if (!/[!?»]$/.test(satz)) satz += '.';
    var g = grundAus(e), grund = g.grund, tun = g.tun;
    /* nichts doppelt: steht der Grund schon im Satz (Aufrufer hängt die Meldung an), fällt er weg;
       sagt der Grund schon, was zu tun ist («Versuch es …», «Lösche …»), kommt kein zweites «Versuch es noch einmal.» dazu */
    if (grund && satz.indexOf(grund.replace(/[.!?]+$/, '')) >= 0) grund = '';
    if (grund && /(^|[\s.])(Versuch|Versuche|Lade|Prüfe|Lösche|Wähle|Öffne|Nimm|Erlaube|Schliesse|Speichere)\s/.test(grund)) tun = '';
    return (satz + ' ' + (grund ? grund + ' ' : '') + tun).trim();
  };

  /* ---------- Nur einmal gleichzeitig ----------
     LW.einmal(name, was, fn) -> Promise. fn() läuft nur, wenn unter «name» nichts läuft; sonst Hinweis '<was> läuft schon.'
     und das laufende Promise zurück. */
  var laufend = {};
  LW.einmal = function (name, was, fn) {
    if (typeof was === 'function' && fn == null) { fn = was; was = ''; }
    var schluessel = name == null || name === '' ? null : String(name);
    if (schluessel && laufend[schluessel]) {
      var satz = (was ? String(was).trim().replace(/[\s.]+$/, '') : 'Das') + ' läuft schon.';
      if (LW.ui && LW.ui.toast) LW.ui.toast(satz, 'hinweis'); else console.log(satz);
      return laufend[schluessel];
    }
    var p;
    try { p = Promise.resolve(typeof fn === 'function' ? fn() : undefined); } catch (e) { p = Promise.reject(e); }
    if (schluessel) {
      laufend[schluessel] = p;
      var frei = function () { if (laufend[schluessel] === p) delete laufend[schluessel]; };
      p.then(frei, frei);
    }
    return p;
  };

  /* ---------- Inline-HTML säubern (Whitelist, siehe AUFBAU.md 3) ---------- */
  var ERLAUBT = { B: 1, I: 1, U: 1, S: 1, SUB: 1, SUP: 1, BR: 1, MARK: 1, SPAN: 1, A: 1 };
  var UMBENENNEN = { STRONG: 'B', EM: 'I', STRIKE: 'S', DEL: 'S', INS: 'U' };
  var WEG = { SCRIPT: 1, STYLE: 1, TEMPLATE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, NOSCRIPT: 1, TITLE: 1, META: 1, LINK: 1, HEAD: 1 };
  LW.MARKERFARBEN = ['gelb', 'gruen', 'blau', 'rosa', 'orange'];
  /* SEC-05: interne Merkmale an <span> im Text, die das Säubern stehen lässt (data-fmt läuft eigens über fmtLesen/fmtSetzen).
     lw-ref/lw-form Querverweis, lw-fn Fussnote, lw-ix Stichwort, lw-kommentar Kommentar, lw-fassung/lw-luecke Fassungen, zv Zeichenvorlage,
     lp Lauf im Lernpfad-Absatz (59-lp-export.js), fehlt Verweis ohne Ziel (07-dossier.js). Neue Merkmale hier eintragen. */
  var DATA_INTERN = { 'data-lw-ref': 1, 'data-lw-form': 1, 'data-lw-fn': 1, 'data-lw-ix': 1, 'data-lw-kommentar': 1, 'data-lw-fassung': 1, 'data-lw-luecke': 1,
    'data-zv': 1, 'data-lp': 1, 'data-fehlt': 1 };
  /* Direkte Formatierung (Schrift, Grösse, Farbe) als <span data-fmt="1" style="…">. Nur diese drei Eigenschaften, Werte geprüft und neu geschrieben.
     stile: 'alle' (Laden, eigene Quellen; wie 'eigene' nur Spans mit data-fmt, damit Chrome-Reste nicht als direkte Formatierung hängen bleiben) | 'eigene' (Einfügen: nur Spans mit data-fmt) | 'word' (Einfügen aus Word: auch fremde Spans, Schrift nur aus der Liste). */
  var stileModus = 'alle';
  var GENERISCH = { 'Arial': 'sans-serif', 'Verdana': 'sans-serif', 'Century Gothic': 'sans-serif', 'Georgia': 'serif', 'Times New Roman': 'serif', 'Courier New': 'monospace' };
  function fmtHex(w) {
    w = String(w || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(w);
    if (m) { var h = m[1]; if (h.length === 3) h = h.replace(/./g, '$&$&'); return '#' + h.toUpperCase(); }
    m = /^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*(?:[,\/]\s*([\d.]+%?)\s*)?\)$/i.exec(w);
    if (!m || (m[4] != null && parseFloat(m[4]) === 0)) return null;
    return '#' + [m[1], m[2], m[3]].map(function (z) { return ('0' + Math.min(255, +z).toString(16)).slice(-2); }).join('').toUpperCase();
  }
  function fmtGroesse(w) {
    var m = /^([\d.]+)(pt|px)$/i.exec(String(w || '').trim());
    if (!m) return null;
    var pt = parseFloat(m[1]) * (m[2].toLowerCase() === 'px' ? 0.75 : 1);
    return isFinite(pt) ? Math.max(6, Math.min(96, Math.round(pt * 2) / 2)) : null;
  }
  function fmtSchrift(w, streng) {
    var n = String(w || '').split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim();
    var liste = LW.SCHRIFTEN_DIREKT || LW.SCHRIFTEN || ['Inter'], i;
    for (i = 0; i < liste.length; i++) if (liste[i].toLowerCase() === n.toLowerCase()) return liste[i];
    return !streng && /^[A-Za-z0-9 _.-]{1,40}$/.test(n) ? n : null;
  }
  /* Stilwerte einer Schrift als CSS-Schriftliste (mit Ersatzschrift, falls sie auf dem Gerät fehlt) */
  LW.schriftCss = function (name) {
    return name === 'Inter' ? '"Inter",system-ui,sans-serif' : '"' + name + '",' + (GENERISCH[name] || 'sans-serif');
  };
  function fmtLesen(k) {
    var st = k.style; if (!st) return null;
    var streng = stileModus === 'word', f = fmtSchrift(st.fontFamily, streng), g = fmtGroesse(st.fontSize), c = fmtHex(st.color);
    if (streng && c === '#000000') c = null;
    if (!f && !g && !c) return null;
    return { f: f, g: g, c: c };
  }
  function fmtSetzen(neu, w) {
    var t = [];
    if (w.f) t.push('font-family:' + LW.schriftCss(w.f));
    if (w.g) t.push('font-size:' + w.g + 'pt');
    if (w.c) t.push('color:' + w.c);
    neu.setAttribute('data-fmt', '1'); neu.setAttribute('style', t.join(';'));
  }
  function farbeOk(f) { return /^#[0-9a-fA-F]{3,8}$/.test(f) || /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/.test(f); }
  function saeubereKnoten(quelle, ziel) {
    Array.prototype.forEach.call(quelle.childNodes, function (k) {
      if (k.nodeType === 3) { ziel.appendChild(document.createTextNode(k.nodeValue.replace(/​/g, ''))); return; }
      if (k.nodeType !== 1) return;
      var name = k.tagName.toUpperCase();
      if (WEG[name]) return;
      name = UMBENENNEN[name] || name;
      var neu = null;
      if (ERLAUBT[name]) {
        if (name === 'BR') { ziel.appendChild(document.createElement('br')); return; }
        neu = document.createElement(name.toLowerCase());
        if (name === 'MARK') {
          var f = k.getAttribute('data-farbe');
          neu.setAttribute('data-farbe', LW.MARKERFARBEN.indexOf(f) >= 0 ? f : 'gelb');
        } else if (name === 'A') {
          var h = k.getAttribute('href') || '';
          if (/^(https?:|mailto:|#)/i.test(h)) neu.setAttribute('href', h); else neu = null;
        } else if (name === 'SPAN') {
          var behalten = false;
          Array.prototype.forEach.call(k.attributes, function (a) {
            if (DATA_INTERN[a.name] !== 1) return;   // SEC-05: nur die Positivliste interner Merkmale, keine fremden data-*
            try { neu.setAttribute(a.name, a.value); behalten = true; } catch (e) { /* ungültiger Name: weglassen */ }
          });
          var fmt = stileModus !== 'word' && !k.hasAttribute('data-fmt') ? null : fmtLesen(k);
          if (fmt) { fmtSetzen(neu, fmt); behalten = true; }
          var st = k.style || {};
          // Stil-Spans aus contenteditable in Tags übersetzen
          var huelle = neu, innen = neu;
          if (!behalten) { huelle = innen = null; }
          var tags = [];
          if (st.fontWeight && (st.fontWeight === 'bold' || parseInt(st.fontWeight, 10) >= 600)) tags.push('b');
          if (st.fontStyle === 'italic') tags.push('i');
          if (st.textDecoration && /underline/.test(st.textDecoration)) tags.push('u');
          if (st.textDecorationLine && /underline/.test(st.textDecorationLine) && tags.indexOf('u') < 0) tags.push('u');
          tags.forEach(function (t) {
            var e = document.createElement(t);
            if (innen) innen.appendChild(e); else huelle = e;
            innen = e;
          });
          if (!huelle) neu = null; else { saeubereKnoten(k, innen); ziel.appendChild(huelle); return; }
        }
      }
      if (neu) { saeubereKnoten(k, neu); ziel.appendChild(neu); }
      else {
        // unbekanntes Element: Inhalt behalten, Hülle weg; Blockgrenzen als Zeilenumbruch
        var block = /^(P|DIV|LI|H[1-6]|TR|BLOCKQUOTE|PRE)$/.test(name);
        if (block && ziel.lastChild && ziel.lastChild.nodeName !== 'BR') ziel.appendChild(document.createElement('br'));
        saeubereKnoten(k, ziel);
      }
    });
  }
  function gleichartig(a, b) {
    if (a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName) return false;
    if (a.tagName === 'SPAN') return a.hasAttribute('data-fmt') && b.hasAttribute('data-fmt') && a.attributes.length === 2 && b.attributes.length === 2 && a.getAttribute('style') === b.getAttribute('style');   // gleiche direkte Formatierung
    if (!/^(B|I|U|S|MARK)$/.test(a.tagName)) return false;
    return (a.getAttribute('data-farbe') || '') === (b.getAttribute('data-farbe') || '');
  }
  function aufraeumen(wurzel) {
    var k = wurzel.firstChild;
    while (k) {
      var n = k.nextSibling;
      if (k.nodeType === 1) {
        aufraeumen(k);
        if (k.tagName !== 'BR' && !k.firstChild) { wurzel.removeChild(k); k = n; continue; }
        if (n && gleichartig(k, n)) {
          while (n.firstChild) k.appendChild(n.firstChild);
          wurzel.removeChild(n);
          continue; // k nochmals prüfen
        }
      }
      k = n;
    }
    wurzel.normalize();
  }
  LW.saeubern = function (html, opt) {
    var t = document.createElement('template');
    t.innerHTML = String(html || '');
    var ziel = document.createElement('div');
    stileModus = opt && opt.stile === 'eigene' || opt && opt.stile === 'word' ? opt.stile : 'alle';
    try { saeubereKnoten(t.content, ziel); } finally { stileModus = 'alle'; }
    aufraeumen(ziel);
    // ein einzelnes <br> am Ende ist nur der Platzhalter des Browsers für die leere Zeile
    while (ziel.lastChild && ziel.lastChild.nodeName === 'BR' && (!ziel.lastChild.previousSibling || ziel.lastChild.previousSibling.nodeName !== 'BR')) {
      ziel.removeChild(ziel.lastChild);
      break;
    }
    return ziel.innerHTML;
  };

  /* ---------- SVG bereinigen (S1: SEC-04, SONST-02, SEC-07; eine Bereinigung für alle Wege) ----------
     Positivliste für Elemente und Attribute. Gilt für SVG-Symbole beim Import eines Lernpfad-Dossiers (48-lp-import.js), die Mermaid-Vorschau
     (84b-mermaid.js) und SVG-Medien aus Projektdateien (34-fassungen.js, nach K2). Was nicht auf der Liste steht, fällt weg (Elemente mit Inhalt).
     Adressen (href) nur im selben Bild (#…) oder als data:-Rasterbild; Stilwerte ohne url() nach aussen, ohne @import und ohne expression().
       LW.svgBereinige(text, opt?)          -> sauberer SVG-Text (XML) oder null (kein gültiges SVG)
       LW.svgBereinigeKnoten(svgElement, opt?) -> bereinigt einen SVG-Baum an Ort und Stelle (auch SVG in HTML), gibt ihn zurück
     opt.stil: true lässt <style> im SVG zu (geprüft wie oben). Nur für SVG, das als Bild (<img>) gezeigt wird, nie für Inline-SVG. */
  var SVG_NS = 'http://www.w3.org/2000/svg', XLINK_NS = 'http://www.w3.org/1999/xlink';
  var SVG_ELEMENTE = {};
  ('svg g switch defs symbol use title desc path circle ellipse line polyline polygon rect text tspan textPath linearGradient radialGradient stop ' +
    'clipPath mask pattern marker image filter feGaussianBlur feOffset feBlend feFlood feComposite feMerge feMergeNode feColorMatrix feDropShadow feMorphology')
    .split(' ').forEach(function (n) { SVG_ELEMENTE[n.toLowerCase()] = 1; });
  var SVG_ATTRIBUTE = {};
  ('id class name style transform transform-origin x y x1 x2 y1 y2 cx cy r rx ry fx fy width height d points pathLength viewBox preserveAspectRatio ' +
    'fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit stroke-opacity ' +
    'opacity clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits marker-start marker-mid marker-end markerWidth markerHeight markerUnits refX refY orient ' +
    'gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity patternUnits patternContentUnits patternTransform ' +
    'font-family font-size font-weight font-style font-variant text-anchor dominant-baseline alignment-baseline baseline-shift letter-spacing word-spacing ' +
    'text-decoration dx dy rotate textLength lengthAdjust startOffset display visibility color overflow vector-effect paint-order shape-rendering text-rendering ' +
    'filter filterUnits primitiveUnits in in2 result stdDeviation mode operator k1 k2 k3 k4 values type flood-color flood-opacity radius ' +
    'xmlns xmlns:xlink version role focusable href xlink:href xml:space')
    .split(' ').forEach(function (n) { SVG_ATTRIBUTE[n.toLowerCase()] = 1; });
  /* Stilwert (Attribut style, Farbe, <style>): true, wenn er etwas lädt oder ausführt. Erlaubt ist url(#…) und url(data:image/…). */
  function svgStilKlartext(css) {
    return String(css).replace(/\/\*[^]*?(?:\*\/|$)/g, ' ').replace(/\\([0-9a-fA-F]{1,6})\s?/g, function (m, h) { var c = parseInt(h, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ''; }).replace(/\\(.)/g, '$1');
  }
  /* Korrekturrunde 1 und 2 (Review A, PR #30): Inline-SVG darf sich nicht über das Werkzeug legen. Positivliste statt Sperrliste,
     denn position:var(--p), inherit usw. können zu fixed werden. true, wenn eine position-Angabe nicht static, relative oder absolute ist. */
  var POSITION_ERLAUBT = { 'static': 1, relative: 1, absolute: 1 };
  function svgStilUeberdeckt(css) {
    var k = svgStilKlartext(css), re = /(?:^|[^a-z0-9_-])position\s*:\s*([^;}]*)/gi, m;
    while ((m = re.exec(k))) if (!POSITION_ERLAUBT[m[1].replace(/!\s*important\s*$/i, '').trim().toLowerCase()]) return true;
    return false;
  }
  LW.cssPositionUeberdeckt = svgStilUeberdeckt;
  function svgStilGefaehrlich(css) {
    var k = svgStilKlartext(css);
    if (/@import|expression\s*\(|image-set\s*\(|(?:^|[^a-z-])src\s*\(|behavio[u]?r\s*:|-moz-binding|javascript:/i.test(k)) return true;
    var re = /url\s*\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\)?/gi, m;
    while ((m = re.exec(k))) {
      var z = (m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] || '').replace(/[\u0000- ]/g, '');
      if (!(z.charAt(0) === '#' || /^data:image\/(png|jpeg|gif|webp);/i.test(z))) return true;
    }
    return false;
  }
  function svgAdresseOk(w) { var s = String(w).replace(/[\u0000- ]/g, ''); return s.charAt(0) === '#' || /^data:image\/(png|jpeg|gif|webp);base64,/i.test(s); }
  function svgDataOk(n) { return /^data-[a-z0-9][a-z0-9_.-]*$/.test(n) && !/^data-(lw-|block$|rahmen$|seite$)/.test(n); }
  LW.svgBereinigeKnoten = function (wurzel, opt) {
    var stil = !!(opt && opt.stil);
    (function geh(n) {
      Array.prototype.slice.call(n.children || []).forEach(function (k) {
        var name = String(k.localName || '').toLowerCase();
        if (k.namespaceURI !== SVG_NS || !(SVG_ELEMENTE[name] || (stil && name === 'style'))) { k.remove(); return; }
        if (name === 'style') {
          if (k.attributes.length) Array.prototype.slice.call(k.attributes).forEach(function (a) { if (a.name !== 'type') k.removeAttribute(a.name); });
          if (k.children.length || svgStilGefaehrlich(k.textContent || '') || svgStilUeberdeckt(k.textContent || '')) k.remove();
          return;
        }
        svgAttributeBereinigen(k, name);
        geh(k);
      });
    })(wurzel);
    if (wurzel.nodeType === 1) svgAttributeBereinigen(wurzel, 'svg');
    return wurzel;
  };
  function svgAttributeBereinigen(k, name) {
    Array.prototype.slice.call(k.attributes).forEach(function (a) {
      var n = a.name.toLowerCase(), w = a.value, weg = false;
      if (n.indexOf('aria-') === 0 || svgDataOk(n)) weg = false;
      else if (!SVG_ATTRIBUTE[n]) weg = true;
      else if (n === 'href' || n === 'xlink:href') weg = !svgAdresseOk(w) || (name === 'image') !== /^data:/i.test(String(w).replace(/[\u0000-\u0020]/g, ''));   // Bild: nur data:, sonst nur #…
      else if (n === 'id' && /^lw-/i.test(w)) weg = true;
      else if (n === 'class' && /(^|\s)lw-/i.test(w)) { k.setAttribute('class', w.split(/\s+/).filter(function (c) { return c && !/^lw-/i.test(c); }).join(' ')); return; }
      else if (n === 'style') weg = svgStilGefaehrlich(w) || svgStilUeberdeckt(w);
      else if (n === 'style' || n === 'fill' || n === 'stroke' || n === 'filter' || n === 'mask' || n === 'clip-path' || /^marker-/.test(n)) weg = svgStilGefaehrlich(w);
      if (weg) { try { k.removeAttributeNode(a); } catch (e) { k.removeAttribute(a.name); } }
    });
  }
  LW.svgBereinige = function (text, opt) {
    if (typeof text !== 'string' || !text.trim()) return null;
    try {
      var d = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = d.documentElement;
      if (!svg || d.getElementsByTagName('parsererror').length || svg.namespaceURI !== SVG_NS || svg.localName !== 'svg') return null;
      LW.svgBereinigeKnoten(svg, opt);
      return new XMLSerializer().serializeToString(svg);
    } catch (e) { return null; }
  };

  /* ---------- Kennungen aus fremden Dateien (S1: SEC-06, SEC-62) ----------
     LW.idGueltig(id): true für Kennungen, die das Werkzeug ohne Gefahr übernimmt: 1 bis 64 Zeichen aus Buchstaben, Ziffern, «_» und «-»,
     nicht mit «lw-» (Kennungen der Oberfläche, z. B. #lw-dialoge) und kein Name aus Object.prototype (__proto__, constructor …). */
  LW.idGueltig = function (id) {
    return typeof id === 'string' && /^[\w-]{1,64}$/.test(id) && !/^lw-/i.test(id) && !(id in Object.prototype) && id !== '__proto__' && id !== 'prototype';
  };

  /* ---------- Dokument-Zugriff ---------- */
  /* P1 (PERF-07): Merkzettel id -> Stelle in doc.seiten statt bei jedem Aufruf über alle Seiten zu laufen. Jeder Treffer wird geprüft
     (an der gemerkten Stelle steht eine Seite mit dieser id); sonst wird der Zettel einmal neu gelesen. Kein Abmelden nötig. */
  var seitenOrt = { seiten: null, karte: null };
  function seitenIndex(d, id) {
    var o = seitenOrt, i;
    if (o.seiten === d.seiten) { i = o.karte[id]; if (i !== undefined && d.seiten[i] && d.seiten[i].id === id) return i; }
    var k = Object.create(null);
    for (i = 0; i < d.seiten.length; i++) if (d.seiten[i] && !(d.seiten[i].id in k)) k[d.seiten[i].id] = i;
    seitenOrt = { seiten: d.seiten, karte: k };
    i = k[id];
    if (i !== undefined && d.seiten[i].id === id) return i;
    if (i === undefined && typeof id === 'string') return -1;
    for (i = 0; i < d.seiten.length; i++) if (d.seiten[i].id === id) return i;   // Kennung kein Text (z. B. Zahl): genau wie bisher vergleichen
    return -1;
  }
  LW.seite = function (id) {
    var d = LW.zustand.doc; if (!d) return null;
    var i = seitenIndex(d, id);
    return i < 0 ? null : d.seiten[i];
  };
  LW.seitenNr = function (id) {
    var d = LW.zustand.doc; if (!d) return -1;
    return seitenIndex(d, id);
  };
  /* A3 (Vorschau): Merkzettel id -> Fundort. Früher lief jeder Aufruf über alle Seiten und Rahmen; bei Flussrahmen rechnet jeder Zugriff
     auf rahmen.bloecke den Anteil neu (06b-story.js), dadurch wuchs ein Aufruf quadratisch mit der Seitenzahl (gemessen 21 ms bei 150 Seiten).
     Jeder Treffer aus dem Merkzettel wird geprüft (gleiches Dokument, Seite noch an ihrer Stelle, Rahmen auf der Seite, Block an seinem Platz);
     stimmt etwas nicht, wird einmal alles neu gelesen. Kein Abmelden nötig, auch nicht innerhalb von LW.aendern. */
  var blockOrt = { doc: null, karte: null };
  function blockOrtGilt(d, o, id) {
    if (!o || d.seiten[o.si] !== o.seite || o.seite.rahmen[o.ri] !== o.rahmen) return false;
    var b = LW.rahmenBloecke(o.rahmen, d)[o.index];
    return !!b && b.id === id;
  }
  function blockOrteLesen(d) {
    var karte = {};
    for (var i = 0; i < d.seiten.length; i++) {
      var s = d.seiten[i];
      for (var j = 0; j < s.rahmen.length; j++) {
        var r = s.rahmen[j], bl = LW.rahmenBloecke(r, d);
        for (var k = 0; k < bl.length; k++) if (!karte[bl[k].id]) karte[bl[k].id] = { seite: s, rahmen: r, index: k, si: i, ri: j };
      }
    }
    blockOrt.doc = d; blockOrt.karte = karte;
  }
  LW.block = function (id) {
    var d = LW.zustand.doc; if (!d) return null;
    var o = blockOrt.doc === d && blockOrt.karte ? blockOrt.karte[id] : null;
    if (!blockOrtGilt(d, o, id)) { blockOrteLesen(d); o = blockOrt.karte[id]; if (!blockOrtGilt(d, o, id)) return null; }
    return { block: LW.rahmenBloecke(o.rahmen, d)[o.index], rahmen: o.rahmen, seite: o.seite, index: o.index };
  };
  LW.alleBloecke = function (fn) {
    var d = LW.zustand.doc; if (!d) return;
    d.seiten.forEach(function (s) { s.rahmen.forEach(function (r) { r.bloecke.forEach(function (b, i) { fn(b, r, s, i); }); }); });
  };

  /* ---------- Dokument kopieren (K1, IDEE-Q07) ----------
     Die eine Stelle für «tiefe Kopie eines Dokuments». Eine reine JSON-Kopie verliert bei verketteten Rahmen den Text (rahmen.bloecke ist dort eine
     nicht aufzählbare Ansicht, 06b-story.js). Darum trägt in der Kopie jeder verkettete Rahmen seinen sichtbaren Anteil als echtes Feld bloecke.
     Das Original bleibt unverändert. Auch für Objekte ohne seiten (z. B. ein Lernpfad-Dossier) brauchbar: dann eine reine JSON-Kopie. */
  LW.kopieDokument = function (doc) {
    var k = JSON.parse(JSON.stringify(doc));
    if (LW.story && LW.story.anteileEintragen) LW.story.anteileEintragen(doc, k);
    return k;
  };

  /* ---------- Sperre: Lässt sich das offene Dokument ändern? false oder der Grund als Satz ---------- */
  LW.gesperrt = function () {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (d.nurLesen) return 'Dieses Dokument wird nur gelesen.';
    if (d.schutz) return d.schutz.art === 'felder' ? 'Das Dokument ist geschützt, nur die Ausfüllfelder lassen sich ausfüllen. Hebe zuerst den Schutz auf.' : 'Das Dokument ist geschützt. Hebe zuerst den Schutz auf.';
    return false;
  };

  /* ---------- Rückgängig: Vergleich je Seite ---------- */
  var verlauf = { rueck: [], vor: [] };
  var MAX_SCHRITTE = 200;
  LW.TIPP_PAUSE = 1000; LW.TIPP_DAUER = 3000;
  /* Wo steht die Schreibmarke nach Rückgängig/Wiederholen? An der Stelle der Änderung im wiederhergestellten Stand. */
  function markeAusUnterschied(altJson, neuJson) {
    if (!altJson || !neuJson) return null;
    var alt, neu;
    try { alt = JSON.parse(altJson); neu = JSON.parse(neuJson); } catch (e) { return null; }
    if (Array.isArray(alt.bloecke) && Array.isArray(neu.bloecke) && !(alt.rahmen && typeof alt.rahmen[0] === 'object')) {   // K-06b: Story (rahmen = Liste von Ids) wie einen Rahmen behandeln
      alt = { rahmen: [{ id: 's', bloecke: alt.bloecke }] }; neu = { rahmen: [{ id: 's', bloecke: neu.bloecke }] };
    }
    for (var j = 0; j < neu.rahmen.length; j++) {
      var rn = neu.rahmen[j], ra = null;
      alt.rahmen.forEach(function (x) { if (x.id === rn.id) ra = x; });
      var nb = ra && rn.bloecke, ab = ra && ra.bloecke;   // aus JSON gelesen: einfache Listen
      if (!nb || !ab) continue;
      for (var k = 0; k < nb.length; k++) {
        var bn = nb[k], ba = ab[k];
        if (ba && JSON.stringify(ba) === JSON.stringify(bn)) continue;
        if (bn.typ !== 'absatz') return null;
        var tn = LW.textAus(bn.html), ta = ba && ba.typ === 'absatz' && ba.id === bn.id ? LW.textAus(ba.html) : null;
        if (ta != null && ta === tn) return null;   // nur das Format wurde geändert (Schrift, Grösse, Farbe, Zeilenabstand …): Die Auswahl bleibt, wie sie ist
        if (ta == null) return { block: bn.id, zelle: null, pos: tn.length };
        var hinten = 0;
        while (hinten < tn.length && hinten < ta.length && tn.charAt(tn.length - 1 - hinten) === ta.charAt(ta.length - 1 - hinten)) hinten += 1;
        return { block: bn.id, zelle: null, pos: tn.length - hinten };
      }
      if (ab.length > nb.length && nb.length) {   // hinten fiel etwas weg: Marke ans Ende des letzten Absatzes
        var l = nb[nb.length - 1];
        if (l.typ === 'absatz') return { block: l.id, zelle: null, pos: LW.textAus(l.html).length };
      }
    }
    return null;
  }
  /* Abbild: Kopf, Seiten und (K-01c) Stories als eigene Einheit. Eine Story gehört nicht in den Kopf, sonst wäre jeder Tippschritt
     in einem verketteten Rahmen eine Kopfänderung (keine Tipp-Zusammenfassung, grosses Abbild). Mit nurSeiten: nur die Stories,
     die einen Rahmen auf diesen Seiten haben. */
  function aufnahme(doc, nurSeiten) {
    var kopf = {};
    Object.keys(doc).forEach(function (k) { if (k !== 'seiten' && k !== 'stories' && k !== 'geaendert') kopf[k] = doc[k]; });
    kopf.reihenfolge = doc.seiten.map(function (s) { return s.id; });
    var seiten = {}, stories = {}, alle = doc.stories ? Object.keys(doc.stories) : [];
    doc.seiten.forEach(function (s) {
      if (!nurSeiten || nurSeiten.indexOf(s.id) >= 0) seiten[s.id] = JSON.stringify(s);
    });
    var nurSt = nurSeiten && alle.length && LW.story ? LW.story.aufSeiten(doc, nurSeiten) : null;
    alle.forEach(function (id) { if (!nurSt || nurSt[id]) stories[id] = storyAbbild(doc.stories[id]); });
    return { kopf: JSON.stringify(kopf), seiten: seiten, stories: stories, storyIds: alle };
  }
  /* A2: Abbild einer Story je Block. kopf = Story ohne Blöcke (an der Stelle von «bloecke» steht 0, damit die Reihenfolge der Schlüssel
     bleibt), ids = Reihenfolge der Block-Ids, bl = Block-Id -> JSON. Hat ein Block keine Id oder kommt eine Id doppelt vor (ok false),
     gilt die ganze Story als JSON (json). */
  function storyAbbild(st) {
    var kopf = {}, ids = [], bl = {}, ok = !!st && Array.isArray(st.bloecke);
    if (!ok) return { ok: false, json: JSON.stringify(st) };
    Object.keys(st).forEach(function (k) { kopf[k] = k === 'bloecke' ? 0 : st[k]; });
    st.bloecke.forEach(function (b) {
      var id = b && b.id;
      if (typeof id !== 'string' || Object.prototype.hasOwnProperty.call(bl, id)) { ok = false; return; }
      bl[id] = JSON.stringify(b); ids.push(id);
    });
    if (!ok) return { ok: false, json: JSON.stringify(st) };
    return { ok: true, kopf: JSON.stringify(kopf), ids: JSON.stringify(ids), bl: bl };
  }
  /* Ganze Story als JSON aus dem Abbild (nur wo nötig: Fehler in fn, Story neu oder gelöscht) */
  function storyGanz(a) {
    if (!a) return null;
    if (!a.ok) return a.json;
    var kopf = JSON.parse(a.kopf), out = {};
    var bloecke = JSON.parse(a.ids).map(function (id) { return JSON.parse(a.bl[id]); });
    Object.keys(kopf).forEach(function (k) { out[k] = k === 'bloecke' ? bloecke : kopf[k]; });
    return JSON.stringify(out);
  }
  /* Änderung einer Story in einem Schritt. Entweder [vorher, nachher] als ganze Story (null = gab es nicht) oder, wenn beide Abbilder
     je Block vorliegen, ein Unterschied { kopf: [v, n] | null, ids: [v, n] | null, bl: { Block-Id: [v | null, n | null] } }:
     nur, was sich geändert hat. Gleich: null. */
  function storyUnterschied(a, b) {
    if (!a || !b || !a.ok || !b.ok) {
      var ga = storyGanz(a), gb = storyGanz(b);
      return ga === gb ? null : [ga, gb];
    }
    var u = { kopf: a.kopf !== b.kopf ? [a.kopf, b.kopf] : null, ids: a.ids !== b.ids ? [a.ids, b.ids] : null, bl: {} }, leer = !u.kopf && !u.ids, k;
    for (k in a.bl) if (a.bl[k] !== b.bl[k]) { u.bl[k] = [a.bl[k], b.bl[k] == null ? null : b.bl[k]]; leer = false; }
    for (k in b.bl) if (a.bl[k] == null) { u.bl[k] = [null, b.bl[k]]; leer = false; }
    return leer ? null : u;
  }
  /* Baut aus der Story im Stand 1 - richtung und dem Unterschied die Story im Stand richtung (neues Objekt, unveränderte Blöcke werden übernommen) */
  function storyAnwenden(st, u, richtung) {
    var kopf = u.kopf ? JSON.parse(u.kopf[richtung]) : st;
    var ids = u.ids ? JSON.parse(u.ids[richtung]) : st.bloecke.map(function (b) { return b.id; });
    var da = {}, out = {};
    st.bloecke.forEach(function (b) { da[b.id] = b; });
    var bloecke = ids.map(function (id) {
      var b = Object.prototype.hasOwnProperty.call(u.bl, id) ? (u.bl[id][richtung] == null ? null : JSON.parse(u.bl[id][richtung])) : da[id];
      if (!b) throw new Error('Rückgängig: Block ' + id + ' fehlt in der Story.');
      return b;
    });
    Object.keys(kopf).forEach(function (k) { out[k] = k === 'bloecke' ? bloecke : kopf[k]; });
    return out;
  }
  /* Zwei Änderungen derselben Story hintereinander zu einer (Tippen zusammenfassen, opt.anhaengen): vorher aus der älteren a, nachher
     aus der neueren b. Ein Block, den nur b ändert, nimmt sein «vorher» aus b. Ist eine davon die ganze Story, wird es die ganze Story. */
  function storyVerketten(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (Array.isArray(a) || Array.isArray(b)) {
      var vor = Array.isArray(a) ? a[0] : (b[0] == null ? null : JSON.stringify(storyAnwenden(JSON.parse(b[0]), a, 0)));
      var nach = Array.isArray(b) ? b[1] : (a[1] == null ? null : JSON.stringify(storyAnwenden(JSON.parse(a[1]), b, 1)));
      return [vor, nach];
    }
    function paar(x, y) { var p = x && y ? [x[0], y[1]] : (x || y); return p && p[0] === p[1] ? null : p; }
    var u = { kopf: paar(a.kopf, b.kopf), ids: paar(a.ids, b.ids), bl: {} }, k;
    for (k in a.bl) u.bl[k] = a.bl[k];
    for (k in b.bl) u.bl[k] = u.bl[k] ? [u.bl[k][0], b.bl[k][1]] : b.bl[k];
    for (k in u.bl) if (u.bl[k][0] === u.bl[k][1]) delete u.bl[k];
    return u;
  }
  function setzeStories(doc, storyAenderungen, richtung) {
    if (!storyAenderungen) return;
    var ziele = {};   // erst alle Ziele bauen, dann setzen: Wirft storyAnwenden, bleibt das Dokument unverändert
    Object.keys(storyAenderungen).forEach(function (id) {
      var a = storyAenderungen[id];
      if (Array.isArray(a)) ziele[id] = a[richtung] == null ? null : JSON.parse(a[richtung]);
      else {
        var st = doc.stories && doc.stories[id];
        if (!st) throw new Error('Rückgängig: Story ' + id + ' fehlt.');
        ziele[id] = storyAnwenden(st, a, richtung);
      }
    });
    Object.keys(ziele).forEach(function (id) {
      if (ziele[id] == null) { if (doc.stories) delete doc.stories[id]; }
      else { if (!doc.stories) doc.stories = {}; doc.stories[id] = ziele[id]; }
    });
    if (doc.stories && !Object.keys(doc.stories).length) delete doc.stories;
  }
  function setze(doc, kopfJson, seitenAenderungen, richtung, storyAenderungen) {
    setzeStories(doc, storyAenderungen, richtung);   // zuerst: kann werfen (A2), dann bleibt alles, wie es ist
    setzeSeiten(doc, kopfJson, seitenAenderungen, richtung);
    if (LW.story) LW.story.ansichtAnbringen(doc);   // K-01b: nach dem Zurückholen aus JSON fehlt die Ansicht rahmen.bloecke
  }
  function setzeSeiten(doc, kopfJson, seitenAenderungen, richtung) {
    var karte = {};
    doc.seiten.forEach(function (s) { karte[s.id] = s; });
    Object.keys(seitenAenderungen).forEach(function (id) {
      var ziel = seitenAenderungen[id][richtung];
      if (ziel == null) delete karte[id]; else karte[id] = JSON.parse(ziel);
    });
    if (kopfJson) {
      var kopf = JSON.parse(kopfJson);
      Object.keys(doc).forEach(function (k) { if (k !== 'seiten' && k !== 'stories' && k !== 'geaendert') delete doc[k]; });
      var folge = kopf.reihenfolge; delete kopf.reihenfolge;
      Object.keys(kopf).forEach(function (k) { doc[k] = kopf[k]; });
      doc.seiten = folge.map(function (id) { return karte[id]; }).filter(Boolean);
    } else {
      doc.seiten = doc.seiten.map(function (s) { return karte[s.id]; }).filter(Boolean);
    }
  }
  /* K-06a: Transaktion. Alle LW.aendern in fn bilden EINEN Rückgängig-Schritt mit dem Titel der äussersten Transaktion.
     Verschachtelt zählt nur die äusserste. Wirft etwas darin einen Fehler, wird alles zurückgenommen (Rückgabe false).
     Rückgabe sonst: der Rückgabewert von fn (oder true). Innere LW.aendern laufen direkt auf dem Dokument; das Abbild macht die äussere. */
  var transaktionTiefe = 0;
  LW.transaktion = function (titel, fn, opt) {
    if (transaktionTiefe > 0) return fn();
    var erg;
    var ok = LW.aendern(titel, function () {
      transaktionTiefe++;
      try { erg = fn(); } finally { transaktionTiefe--; }
    }, opt);
    if (ok === false) return false;
    return erg === undefined ? true : erg;
  };
  LW.aendern = function (titel, fn, opt) {
    opt = opt || {};
    var doc = LW.zustand.doc;
    if (!doc) return false;
    if (transaktionTiefe > 0) { fn(doc); return true; }   // Teil einer Transaktion (K-06a): Fehler gehen an die Transaktion
    if (LW.zustand.modus !== 'bearbeiten' && !opt.auchGesperrt) { LW.ui.toast('Nur im Modus «Bearbeiten» möglich.', 'hinweis'); return false; }
    /* Geschütztes Dokument (doc.schutz): Nur das Modul Schutz ändert etwas (opt.schutz: Schutz setzen, aufheben, Feld ausfüllen). */
    if (doc.schutz && !opt.schutz) { if (!opt.ausSync) LW.ui.toast(LW.gesperrt() || 'Das Dokument ist geschützt.', 'hinweis'); return false; }
    /* opt.anhaengen: Folgeänderung einer Handlung (z. B. Symbole nach einem Designwechsel neu färben). Sie wird Teil des letzten Schritts.
       Wurde inzwischen etwas rückgängig gemacht, unterbleibt sie (sonst ginge «Wiederholen» verloren). */
    if (opt.anhaengen && (verlauf.vor.length || !verlauf.rueck.length)) return false;
    if (!opt.ausSync && LW.editor.syncAusDom) LW.editor.syncAusDom();
    var vor = aufnahme(doc, opt.seiten);
    try { fn(doc); if (LW.story) LW.story.ansichtAnbringen(doc); }
    catch (e) {
      console.error('LW.aendern ' + titel, e);
      var stZurueck = {};   // Stories auf den Vorher-Stand; danach entstandene entfernen
      Object.keys(vor.stories).forEach(function (id) { stZurueck[id] = [storyGanz(vor.stories[id])]; });
      Object.keys(doc.stories || {}).forEach(function (id) { if (vor.storyIds.indexOf(id) < 0) stZurueck[id] = [null]; });
      setze(doc, vor.kopf, Object.keys(vor.seiten).reduce(function (m, id) { m[id] = [vor.seiten[id]]; return m; }, {}), 0, stZurueck);
      LW.ui.toast(LW.fehlerText(e, '«' + titel + '» ging nicht'), 'fehler');
      LW.melde('doc-geaendert', { seitenIds: null, kopf: true, titel: titel });
      return false;
    }
    var nach = aufnahme(doc, opt.seiten);
    if (opt.seiten) {   // neu entstandene Seiten gehören immer zum Schritt
      var alteIds = JSON.parse(vor.kopf).reihenfolge;
      doc.seiten.forEach(function (s) { if (alteIds.indexOf(s.id) < 0 && nach.seiten[s.id] == null) nach.seiten[s.id] = JSON.stringify(s); });
      nach.storyIds.forEach(function (id) { if (vor.storyIds.indexOf(id) < 0 && nach.stories[id] == null) nach.stories[id] = storyAbbild(doc.stories[id]); });
      vor.storyIds.forEach(function (id) { if (vor.stories[id] != null && nach.stories[id] == null && nach.storyIds.indexOf(id) < 0) nach.stories[id] = null; });
    }
    var seiten = {}, ids = {}, k;
    for (k in vor.seiten) ids[k] = 1;
    for (k in nach.seiten) ids[k] = 1;
    var geaendert = [];
    Object.keys(ids).forEach(function (id) {
      var a = vor.seiten[id], b = nach.seiten[id];
      if (a !== b) { seiten[id] = [a == null ? null : a, b == null ? null : b]; geaendert.push(id); }
    });
    var stories = {}, stGeaendert = [], sIds = {};
    for (k in vor.stories) sIds[k] = 1;
    for (k in nach.stories) sIds[k] = 1;
    Object.keys(sIds).forEach(function (id) {
      var u = storyUnterschied(vor.stories[id], nach.stories[id]);   // A2: nur geänderte Blöcke, ausser die Story ist neu oder weg
      if (u) { stories[id] = u; stGeaendert.push(id); }
    });
    var kopfAnders = vor.kopf !== nach.kopf;
    if (!geaendert.length && !stGeaendert.length && !kopfAnders) return false;
    var schritt = { titel: titel || 'Änderung', seiten: seiten, stories: stories, kopf: kopfAnders ? [vor.kopf, nach.kopf] : null, zeit: Date.now(), beginn: Date.now(), tippen: !!opt.tippen };
    var letzter = verlauf.rueck[verlauf.rueck.length - 1];
    // Tippen wird nur kurz zusammengefasst: Pause unter 1 s und der Schritt ist höchstens 3 s alt (etwa ein paar Wörter).
    // Zusammengefasst wird nur, wenn genau eine Einheit (eine Seite oder eine Story) geändert ist, dieselbe wie im letzten Schritt.
    var einheit = geaendert.length + stGeaendert.length === 1 ? (geaendert.length ? ['seiten', geaendert[0]] : ['stories', stGeaendert[0]]) : null;
    var lStories = letzter && letzter.stories || {};
    var lZahl = letzter ? Object.keys(letzter.seiten).length + Object.keys(lStories).length : 0;
    /* K-06b: Hat der Textfluss dem letzten Tipp-Schritt Seiten angefügt oder entfernt (flussAnhang), zählt nur die Story als Einheit */
    var nurFluss = letzter && letzter.flussAnhang && einheit && einheit[0] === 'stories' && lStories[einheit[1]] && Object.keys(lStories).length === 1;
    if (opt.tippen && letzter && letzter.tippen && !kopfAnders && (!letzter.kopf || nurFluss) && schritt.zeit - letzter.zeit < LW.TIPP_PAUSE && schritt.zeit - letzter.beginn < LW.TIPP_DAUER &&
        einheit && (lZahl === 1 || nurFluss) && (einheit[0] === 'seiten' ? letzter.seiten : lStories)[einheit[1]]) {
      if (einheit[0] === 'seiten') letzter.seiten[einheit[1]][1] = seiten[einheit[1]][1];
      else lStories[einheit[1]] = storyVerketten(lStories[einheit[1]], stories[einheit[1]]);
      letzter.zeit = schritt.zeit;
    } else if (opt.anhaengen && letzter) {
      geaendert.forEach(function (id) { letzter.seiten[id] = [letzter.seiten[id] ? letzter.seiten[id][0] : seiten[id][0], seiten[id][1]]; });
      if (stGeaendert.length && !letzter.stories) letzter.stories = {};
      stGeaendert.forEach(function (id) { letzter.stories[id] = storyVerketten(letzter.stories[id], stories[id]); });
      if (kopfAnders) letzter.kopf = [letzter.kopf ? letzter.kopf[0] : vor.kopf, nach.kopf];
      letzter.zeit = schritt.zeit;
      if (opt.flussAnhang && letzter.tippen) letzter.flussAnhang = true;   // K-06b: Tippen geht im selben Schritt weiter
      else letzter.tippen = false;
    } else {
      verlauf.rueck.push(schritt);
      if (verlauf.rueck.length > MAX_SCHRITTE) verlauf.rueck.shift();
    }
    verlauf.vor = [];
    doc.geaendert = LW.jetzt();
    var zeichnen = geaendert.slice();   // Seiten mit Rahmen einer geänderten Story neu zeichnen
    if (stGeaendert.length && LW.story) LW.story.seitenVon(doc, stGeaendert).forEach(function (id) { if (zeichnen.indexOf(id) < 0) zeichnen.push(id); });
    LW.melde('doc-geaendert', { seitenIds: zeichnen, kopf: kopfAnders, titel: titel, ohneRendern: !!opt.ohneRendern, tippen: !!opt.tippen, seitenGeaendert: geaendert, storiesGeaendert: stGeaendert });
    meldeVerlauf();
    return true;
  };
  /* A1 (Vorschau): von/nach erst NACH syncAusDom bestimmen. syncAusDom kann LW.aendern aufrufen, das verlauf.vor durch ein neues
     Feld ersetzt; mit vorher übergebenen Listen landete der Schritt im alten Feld und «Wiederholen» ging verloren. */
  function schritt(richtung) {
    var doc = LW.zustand.doc;
    if (!doc) return false;
    if (LW.editor.syncAusDom) LW.editor.syncAusDom();
    var von = richtung ? verlauf.vor : verlauf.rueck, nach = richtung ? verlauf.rueck : verlauf.vor;
    /* Schutz «nur Ausfüllfelder»: Ein ausgefülltes Feld lässt sich auch im Modus «Lernende» zurücknehmen und wiederholen (nur Schritte «Feld ausfüllen»). */
    var nurFeld = LW.zustand.modus !== 'bearbeiten' && !doc.nurLesen && !!doc.schutz && doc.schutz.art === 'felder';
    if (nurFeld) { var f0 = von[von.length - 1]; nurFeld = !f0 || (!f0.kopf && f0.titel === 'Feld ausfüllen'); }
    if ((LW.zustand.modus !== 'bearbeiten' && !nurFeld) || doc.nurLesen) { LW.ui.toast('Nur im Modus «Bearbeiten» möglich.', 'hinweis'); return null; }
    /* Geschützt: Ein Schritt, der den Schutz ändert, lässt sich weder zurücknehmen noch wiederholen (sonst käme man am Kennwort vorbei). */
    var oben = von[von.length - 1];
    if (doc.schutz && oben && oben.kopf && JSON.stringify(JSON.parse(oben.kopf[0]).schutz || null) !== JSON.stringify(JSON.parse(oben.kopf[1]).schutz || null)) {
      LW.ui.toast('Das Dokument ist geschützt. ' + (richtung ? 'Wiederholen' : 'Rückgängig') + ' geht erst wieder, wenn du den Schutz aufhebst.', 'hinweis'); return null;
    }
    var s = von.pop();
    if (!s) return false;
    /* K-06b: genau eine Story geändert, Seiten nur angefügt/entfernt (Textfluss): Schreibmarke an die geänderte Stelle der Story.
       A2: Speichert der Schritt nur die geänderten Blöcke, braucht der Vergleich die ganze Story vorher und nachher, nur hier und nur für diesen Schritt. */
    var stEins = s.stories && Object.keys(s.stories).length === 1 ? Object.keys(s.stories)[0] : null, stAlt = null;
    if (stEins && !Object.keys(s.seiten).every(function (id) { return s.seiten[id][0] == null || s.seiten[id][1] == null; })) stEins = null;
    if (stEins) stAlt = Array.isArray(s.stories[stEins]) ? s.stories[stEins][1 - richtung] : (doc.stories && doc.stories[stEins] ? JSON.stringify(doc.stories[stEins]) : null);
    try { setze(doc, s.kopf ? s.kopf[richtung] : null, s.seiten, richtung, s.stories); }
    catch (e) {   // A2: Der Schritt passt nicht zum Dokument (sollte nicht vorkommen). Nichts ist geändert, der Schritt bleibt, wo er war.
      console.error('LW ' + (richtung ? 'Wiederholen' : 'Rückgängig'), e);
      von.push(s);
      LW.ui.toast(LW.fehlerText(e, (richtung ? 'Wiederholen' : 'Rückgängig') + ' ging nicht'), 'fehler');
      return null;
    }
    nach.push(s);
    doc.geaendert = LW.jetzt();
    var sids = Object.keys(s.seiten), marke = null, stIds = s.stories ? Object.keys(s.stories) : [];
    if (stIds.length && LW.story) LW.story.seitenVon(doc, stIds).forEach(function (id) { if (sids.indexOf(id) < 0) sids.push(id); });
    if (sids.length === 1 && !s.kopf && !stIds.length) { var o = markeAusUnterschied(s.seiten[sids[0]][1 - richtung], s.seiten[sids[0]][richtung]); if (o) marke = { a: o, b: o }; }
    if (!marke && stEins) {
      var stNeu = Array.isArray(s.stories[stEins]) ? s.stories[stEins][richtung] : (doc.stories && doc.stories[stEins] ? JSON.stringify(doc.stories[stEins]) : null);
      var o2 = markeAusUnterschied(stAlt, stNeu); if (o2) marke = { a: o2, b: o2 };
    }
    LW.melde('doc-geaendert', { seitenIds: sids, kopf: !!s.kopf, titel: s.titel, verlauf: true, marke: marke });
    return s.titel;
  }
  /* NK-03: Meldung «verlauf» nach jeder Änderung des Verlaufs (Bereich «Verlauf» zeichnet neu). Beim Springen nur einmal am Ende. */
  var verlaufStumm = false;
  function meldeVerlauf() { if (!verlaufStumm) LW.melde('verlauf', LW.verlaufStand()); }
  LW.rueckgaengig = function () {
    var t = schritt(0);
    if (t === false) LW.ui.toast('Nichts mehr rückgängig zu machen.', 'hinweis');
    else if (t) meldeVerlauf();
    return t;
  };
  LW.wiederholen = function () {
    var t = schritt(1);
    if (t === false) LW.ui.toast('Nichts zu wiederholen.', 'hinweis');
    else if (t) meldeVerlauf();
    return t;
  };
  LW.verlaufLeeren = function () { verlauf.rueck = []; verlauf.vor = []; meldeVerlauf(); };
  /* Wunsch Mitarbeiter 1 (M1-4 «fluss.verbinden»): nach einer Probe mit LW.aendern + LW.rueckgaengig die Wiederholen-Schritte verwerfen,
     damit ⇧⌘Z die Probe nicht ohne Rückfrage ausführt. Gibt die Zahl der verworfenen Schritte zurück. */
  LW.verlaufVorVerwerfen = function () { var n = verlauf.vor.length; if (n) { verlauf.vor = []; meldeVerlauf(); } return n; };
  /* NK-03: Schritte in zeitlicher Reihenfolge (ältester zuerst): erst die gültigen («rueck»), danach die rückgängig gemachten («vor»,
     der nächste Wiederholen-Schritt zuerst). stand = Zahl der gültigen Schritte (0 = Ursprung, vor dem ersten Schritt). nr zählt ab 1. */
  LW.verlaufListe = function () {
    var schritte = [];
    function auf(s, art) { schritte.push({ nr: schritte.length + 1, titel: s.titel || 'Änderung', zeit: s.zeit || null, art: art }); }
    verlauf.rueck.forEach(function (s) { auf(s, 'rueck'); });
    for (var i = verlauf.vor.length - 1; i >= 0; i--) auf(verlauf.vor[i], 'vor');
    return { schritte: schritte, stand: verlauf.rueck.length };
  };
  /* Springt durch wiederholtes Rückgängig/Wiederholen zu Stand n (0 = Ursprung). Ausserhalb 0..Anzahl, keine ganze Zahl oder ein
     gesperrter Schritt: nichts oder nur bis dorthin. Rückgabe true, wenn Stand n erreicht ist (auch wenn schon dort), sonst false. */
  LW.verlaufSpringe = function (n) {
    var gesamt = verlauf.rueck.length + verlauf.vor.length;
    if (typeof n !== 'number' || n !== Math.floor(n) || n < 0 || n > gesamt) return false;
    if (n === verlauf.rueck.length) return true;
    var bewegt = false;
    verlaufStumm = true;
    try {
      while (verlauf.rueck.length !== n) {
        var t = verlauf.rueck.length > n ? schritt(0) : schritt(1);
        if (!t) break;
        bewegt = true;
      }
    } finally { verlaufStumm = false; }
    if (bewegt) meldeVerlauf();
    return verlauf.rueck.length === n;
  };
  /* A2: reine Messfunktion (Tests). Zählt die Zeichen aller Zeichenketten, die im Verlauf liegen; ändert nichts. */
  LW.verlaufZeichen = function () {
    var n = 0;
    function zaehle(x) {
      if (typeof x === 'string') n += x.length;
      else if (x && typeof x === 'object') Object.keys(x).forEach(function (k) { zaehle(x[k]); });
    }
    verlauf.rueck.forEach(zaehle); verlauf.vor.forEach(zaehle);
    return n;
  };
  LW.verlaufStand = function () { return { rueck: verlauf.rueck.length, vor: verlauf.vor.length, letzter: verlauf.rueck.length ? verlauf.rueck[verlauf.rueck.length - 1].titel : null }; };

  /* ---------- Befehle ---------- */
  LW.befehle = {};
  LW.befehl = function (id, def) { def.id = id; LW.befehle[id] = def; LW.melde('befehl-neu', def); return def; };
  LW.befehlAktiv = function (id) {
    var b = LW.befehle[id];
    if (!b) return 'Noch nicht vorhanden.';
    if (!b.aktiv) return true;
    var a;
    try { a = b.aktiv(); a = a === undefined ? true : a; } catch (e) { return true; }
    /* Geschütztes Dokument: Was im Modus «Lernende» gesperrt ist, ist es auch hier (AUFBAU 18). Ausnahme: Befehle mit auchGeschuetzt. */
    var d = LW.zustand.doc;
    if (a === true && d && d.schutz && !b.auchGeschuetzt && LW.zustand.modus === 'bearbeiten') {
      var wieLernende = true;
      LW.zustand.modus = 'lernende';
      try { wieLernende = b.aktiv(); } catch (e2) { wieLernende = true; } finally { LW.zustand.modus = 'bearbeiten'; }
      if (wieLernende !== true && wieLernende !== undefined) return LW.gesperrt();
    }
    return a;
  };
  LW.fuehreAus = function (id, arg) {
    var b = LW.befehle[id];
    if (!b) { LW.ui.toast('Befehl «' + id + '» gibt es nicht.', 'fehler'); return false; }
    var a = LW.befehlAktiv(id);
    if (a !== true) { LW.ui.toast(typeof a === 'string' ? a : 'Das geht gerade nicht.', 'hinweis'); return false; }
    LW.melde('befehl', { id: id });   // vor dem Ausführen, z. B. für Hinweise beim Start eines Exports
    try { return b.ausfuehren(arg); }
    catch (e) { console.error('LW Befehl ' + id, e); LW.ui.toast(LW.fehlerText(e, '«' + (b.titel || id) + '» ging nicht'), 'fehler'); return false; }
  };
  /* Funktionen (W1…P30): Stand echt/gespielt */
  LW.echt = {};
  LW.funktionEcht = function (nr, befehlId) { LW.echt[nr] = befehlId; LW.melde('funktion-echt', { nr: nr, befehl: befehlId }); };

  /* ---------- Blocktypen: feste Blöcke neben Absatz und Tabelle (Bild, Feld, später Diagramm, Formel …) ----------
     def = { name, zeichne(block, { doc, bearbeitbar }) -> HTMLElement, text?(block) -> string (für Suche, Zählen, Vorlesen) }
     Der Editor setzt um das Element selbst: Klassen lw-b lw-fest, data-block, data-typ, contenteditable=false.
     Feste Blöcke werden beim Tippen nie verändert; geändert werden sie nur über LW.aendern. */
  LW.blocktypen = {};
  LW.blocktyp = function (typ, def) { def.typ = typ; LW.blocktypen[typ] = def; return def; };
  LW.istTextblock = function (b) { return !!b && (b.typ === 'absatz' || b.typ === 'tabelle'); };

  /* ---------- Bibliotheken nachladen ---------- */
  var geladen = {};
  LW.ladeSkript = function (url) {
    if (geladen[url]) return geladen[url];
    var eing = LW.eingebettet && LW.eingebettet.fuehreAus(url);   // zuerst im Eingebetteten (01-lib-eingebettet.js), kein Netz, keine Nebendatei
    if (eing) { geladen[url] = eing.catch(function (e) { delete geladen[url]; throw e; }); return geladen[url]; }
    geladen[url] = new Promise(function (ok, nein) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { delete geladen[url]; nein(new Error('Bibliothek konnte nicht geladen werden: ' + url)); };
      document.head.appendChild(s);
    });
    return geladen[url];
  };

  /* ---------- Laufzeit des Artefakts (claude.use), mit Ersatz für lokale Tests ---------- */
  var faehig = {};
  LW.faehigkeit = function (name) {
    if (faehig[name]) return faehig[name];
    faehig[name] = new Promise(function (ok) {
      var versuche = 0;
      (function warte() {
        if (window.claude && typeof window.claude.use === 'function') {
          var fertig = false;
          var t = setTimeout(function () { if (!fertig) { fertig = true; ok(null); } }, 12000);
          Promise.resolve().then(function () { return window.claude.use(name); }).then(function (ns) {
            if (!fertig) { fertig = true; clearTimeout(t); ok(ns || null); }
          }, function () { if (!fertig) { fertig = true; clearTimeout(t); ok(null); } });
        } else if (versuche++ < 15) setTimeout(warte, 100);
        else ok(null);
      })();
    });
    return faehig[name];
  };

  /* ---------- Farbwert des Blatts ---------- */
  /* Wert einer CSS-Variablen, wie er auf dem Papier gilt (.lw-hell in 00-werte.css), nicht der Wert der dunklen Glas-Oberfläche.
     Exporte (Word, PowerPoint, Tabellenstile) lesen Farben nur hierüber. Ohne Seite oder ohne Wert: ''. Die Papierwerte sind fest, darum gemerkt. */
  var papierWerte = {};
  LW.papierWert = function (name) {
    if (papierWerte[name]) return papierWerte[name];
    var v = '';
    try {
      var e = document.createElement('div');
      e.className = 'lw-hell'; e.style.display = 'none';
      (document.body || document.documentElement).appendChild(e);
      v = getComputedStyle(e).getPropertyValue(name).trim();
      e.parentNode.removeChild(e);
    } catch (f) { v = ''; }
    if (v) papierWerte[name] = v;
    return v;
  };

  /* ---------- Datei an die Nutzerin geben ---------- */
  /* Dateiname: keine Pfadzeichen, nicht zu lang, Endung bleibt */
  LW.dateiname = function (name) {
    name = String(name || 'Dokument').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
    var m = /(\.[A-Za-z0-9.]{1,20})$/.exec(name), endung = m ? m[1] : '', stamm = (m ? name.slice(0, -endung.length) : name).replace(/^[. ]+|[. ]+$/g, '');
    if (!stamm) stamm = 'Dokument';
    if (stamm.length > 100) stamm = stamm.slice(0, 100).trim();
    return stamm + endung;
  };
  LW.herunterladen = function (dateiname, daten) {
    dateiname = LW.dateiname(dateiname);
    // In der installierten App kann das App-Modul die Datei direkt in den festen Ordner legen.
    if (LW.app && LW.app.speichereDatei && LW.app.da && LW.app.da()) {
      return Promise.resolve(LW.app.speichereDatei(dateiname, daten)).then(function (r) {
        if (r === 'weiter') return herunterladenImBrowser(dateiname, daten);
        return r;
      }, function (e) { console.error('Speichern auf dem Mac', e); LW.ui.toast('Speichern auf dem Mac ging nicht. Die Datei wird jetzt über den Browser gespeichert.', 'hinweis'); return herunterladenImBrowser(dateiname, daten); });
    }
    return herunterladenImBrowser(dateiname, daten);
  };
  function herunterladenImBrowser(dateiname, daten) {
    return LW.faehigkeit('downloads').then(function (dl) {
      if (dl && dl.save) {
        return dl.save({ filename: dateiname, data: daten }).then(function () {
          if (!LW.ui.laufend) LW.ui.toast('«' + dateiname + '» wurde gespeichert.', 'ok'); return true;
        }, function (e) {
          var code = e && e.code;
          if (code === 'declined' || code === 'dismissed' || code === 'cancelled') LW.ui.toast('Speichern abgebrochen.', 'hinweis');
          else LW.ui.toast(LW.fehlerText(e, 'Die Datei «' + dateiname + '» liess sich nicht speichern'), 'fehler');
          return false;
        });
      }
      // Ersatz ausserhalb des Artefakts (lokale Datei, Tests)
      try {
        var blob = daten instanceof Blob ? daten : new Blob([daten]);
        LW.letzterDownload = { name: dateiname, blob: blob };
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = dateiname;
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        if (!LW.ui.laufend) LW.ui.toast('«' + dateiname + '» wurde gespeichert.', 'ok');
        return true;
      } catch (e2) {
        LW.ui.toast(LW.fehlerText(e2, 'Die Datei liess sich hier nicht speichern'), 'fehler');
        return false;
      }
    });
  }

  /* ---------- Feldregister (F1, IDEE-Q08) ----------
     Die eine Stelle dafür, welche Felder ein Rahmen oder Block ausser seinen Grundfeldern tragen darf. Die Module melden ihre Standardfelder beim Laden an
     (LW.felder.registriereRahmen / registriereBlock, ein Name oder eine Liste); die Bildwerkzeuge (60-bilder.js) fragen sie ab (bekanntRahmen / bekanntBlock,
     je eine Kopie { name: 1 }) und sperren nur noch Bilder mit Zusatzdaten, die kein Modul als Standard gemeldet hat (diagramm, formel, schaubild, mermaid, symbol …).
     Die Felder, die 13-objekte.js, 13h-gruppen.js und 06-modell.js tragen, meldet der Kern hier selbst; die übrigen Module melden ihre eigenen.
     LW.felder trägt ausserdem die Ausfüllfelder (36-felder.js: alle, einfuegen, bearbeiten, hinweise). Weil 36-felder.js später lädt und LW.felder zuweist,
     fügt der Setter diese Zuweisung dem Register hinzu, statt es zu ersetzen. */
  (function () {
    var rahmen = {}, block = {};
    function trage(ziel, namen) {
      (Array.isArray(namen) ? namen : [namen]).forEach(function (n) { if (typeof n === 'string' && n) ziel[n] = 1; });
    }
    function kopie(o) { var k = {}; Object.keys(o).forEach(function (n) { k[n] = 1; }); return k; }
    var register = {
      registriereRahmen: function (namen) { trage(rahmen, namen); return register; },
      registriereBlock: function (namen) { trage(block, namen); return register; },
      bekanntRahmen: function () { return kopie(rahmen); },
      bekanntBlock: function () { return kopie(block); }
    };
    Object.defineProperty(LW, 'felder', {
      configurable: true, enumerable: true,
      get: function () { return register; },
      set: function (v) { if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { register[k] = v[k]; }); }
    });
    register.registriereRahmen(['gruppe', 'gesperrt', 'spiegelH', 'spiegelV', 'name']);   // 13-objekte.js, 13h-gruppen.js
    register.registriereBlock(['umbruch', 'davor']);                                       // 06-modell.js (Absatzumbruch, Abstand davor)
  })();
})();

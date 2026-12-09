/* == 95-vorlesen.js: Vorlesen mit der Stimme des Geräts (speechSynthesis). Besitzer: Paket B, Etappe 6.
   Aufbau der Datei: 1. Gemeinsames (Gerät, Einstellungen)  2. Vorlesen  3. Platz für «Diktieren» (noch nicht gebaut).
   Das Vorlesen ändert das Dokument nie: Es liest Modell und Anzeige nur, die Hervorhebung läuft über die
   CSS Custom Highlight API (Text) oder ein Merkmal an festen Teilen der Anzeige (Bild, Feld), nie im Modell.
   Durch dieses Modul geht nichts ins Netz: Die Vorgabe ist immer eine Stimme des Geräts; eine Stimme «aus dem Netz» (localService false)
   spricht nur, wenn man sie selbst wählt (SEC-10). == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el;

  /* =====================================================================================
     1. Gemeinsames
     ===================================================================================== */
  /* Das Gerät wird bei jedem Aufruf neu gefragt (nie gemerkt): So stürzt nichts ab, wenn es keine Stimme gibt. */
  function geraet() {
    try { return window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' && typeof window.speechSynthesis.speak === 'function' ? window.speechSynthesis : null; }
    catch (e) { return null; }
  }
  function hatMarkierApi() { return typeof CSS !== 'undefined' && !!CSS.highlights && typeof window.Highlight === 'function'; }

  /* Einstellungen je Person (über alle Dokumente): LW.ablage.wert('vorlesen') = { tempo, stimme (voiceURI), stimmeName } */
  var EINST = { tempo: 1, stimme: null, stimmeName: null }, einstDa = false, einstLaeuft = null;
  function tempoOk(v) { v = Number(v); if (!isFinite(v)) v = 1; return Math.round(Math.max(0.5, Math.min(2, v)) * 10) / 10; }
  function ladeEinst() {
    if (einstLaeuft) return einstLaeuft;
    var p;
    try { p = LW.ablage && LW.ablage.wert ? LW.ablage.wert('vorlesen') : Promise.resolve(null); } catch (e) { p = Promise.resolve(null); }
    einstLaeuft = Promise.resolve(p).then(function (w) {
      if (w && typeof w === 'object') {
        EINST.tempo = tempoOk(w.tempo);
        EINST.stimme = typeof w.stimme === 'string' ? w.stimme : null;
        EINST.stimmeName = typeof w.stimmeName === 'string' ? w.stimmeName : null;
      }
    }).catch(function () { /* ohne Ablage gelten die Vorgaben */ }).then(function () { einstDa = true; });
    return einstLaeuft;
  }
  function merkeEinst() {
    if (!LW.ablage || !LW.ablage.wertSetzen) return;
    LW.ablage.wertSetzen('vorlesen', { tempo: EINST.tempo, stimme: EINST.stimme, stimmeName: EINST.stimmeName })
      .catch(function () { ui.toast('Tempo und Stimme liessen sich nicht merken.', 'hinweis'); });
  }

  /* =====================================================================================
     2. Vorlesen
     ===================================================================================== */
  var OHNE_STIMME = 'Dieses Gerät hat keine Stimme zum Vorlesen. Schau in den Einstellungen des Geräts nach, ob eine Stimme für Deutsch geladen ist.';
  var Z = null;            // Zustand, solange die Leiste offen ist
  var MARKE = 'lw-vorlesen';

  /* ---------- Stimmen ---------- */
  function sprache(v) { return String((v && v.lang) || '').replace('_', '-').toLowerCase(); }
  function rang(v) { var l = sprache(v); return l === 'de-ch' ? 0 : l === 'de-de' ? 1 : (l === 'de' || l.indexOf('de-') === 0) ? 2 : 3; }
  /* SEC-10: Eine Stimme mit localService === false spricht über einen Dienst im Netz (der Text geht an dessen Anbieter). Sie ist nie die Vorgabe;
     wer sie will, wählt sie selbst. Fehlt die Angabe, gilt die Stimme als Stimme des Geräts. */
  function lokal(v) { return !!v && v.localService !== false; }
  function stimmen() {
    var s = geraet(), liste = [];
    try { liste = s ? Array.prototype.slice.call(s.getVoices() || []) : []; } catch (e) { liste = []; }
    return liste.map(function (v, i) { return { v: v, i: i }; }).sort(function (a, b) {
      return rang(a.v) - rang(b.v) || (lokal(b.v) - lokal(a.v)) || String(a.v.name).localeCompare(String(b.v.name), 'de') || a.i - b.i;
    }).map(function (x) { return x.v; });
  }
  function kennung(v) { return v ? String(v.voiceURI || v.name || '') : ''; }
  /* Gemerkte Stimme (selbst gewählt), sonst unter den Stimmen des Geräts: de-CH, sonst de-DE, sonst andere deutsche, sonst die Vorgabe des Geräts.
     Gibt es keine Stimme des Geräts: null (Netzstimmen nur, wenn man sie selbst wählt, SEC-10). */
  function waehleStimme(liste) {
    var i;
    if (EINST.stimme) for (i = 0; i < liste.length; i++) if (kennung(liste[i]) === EINST.stimme) return liste[i];
    if (EINST.stimmeName) for (i = 0; i < liste.length; i++) if (liste[i].name === EINST.stimmeName) return liste[i];
    liste = liste.filter(lokal);
    if (liste.length && rang(liste[0]) < 3) return liste[0];
    for (i = 0; i < liste.length; i++) if (liste[i].default) return liste[i];
    return liste[0] || null;
  }

  /* ---------- Was gelesen wird: Einheiten in Lesereihenfolge ---------- */
  var WEG = { acceptNode: function (n) {
    if (n.nodeType === 3) return 1;
    if (n.matches && n.matches('span[data-lw-fn], .lw-beigabe, .lw-zusatz')) return 2;   // Fussnotenzeichen und Beigaben werden nicht gelesen
    return n.nodeName === 'BR' ? 1 : 3;
  } };
  function textVon(knoten) {
    if (!knoten) return '';
    var w = document.createTreeWalker(knoten, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, WEG), n, out = '';
    while ((n = w.nextNode())) out += n.nodeType === 3 ? n.nodeValue : ' ';
    return rein(out);
  }
  function rein(t) { return String(t || '').replace(/[​‌‍﻿￼]/g, '').replace(/\s+/g, ' ').trim(); }
  function modellText(html) { return LW.dossier && LW.dossier.textOhne ? rein(LW.dossier.textOhne(html)) : rein(LW.textAus(html || '')); }

  function seiteEl(seitenId) { return document.querySelector('#lw-seiten .lw-seite[data-seite="' + seitenId + '"]'); }
  /* Element der Anzeige zu einer Einheit (immer frisch gesucht: Seiten werden neu gezeichnet) */
  function elVon(u) {
    var s = seiteEl(u.seite); if (!s) return null;
    if (u.art === 'form') return s.querySelector('.lw-rahmen[data-rahmen="' + u.rahmen + '"] .lw-form-text') || s.querySelector('.lw-rahmen[data-rahmen="' + u.rahmen + '"]');
    if (u.art === 'objekt') return s.querySelector('.lw-rahmen[data-rahmen="' + u.rahmen + '"]');
    var b = s.querySelector('[data-block="' + u.block + '"]');
    if (!b || !u.zelle) return b;
    var z = b.rows && b.rows[u.zelle[0]];
    return (z && z.cells[u.zelle[2]]) || null;
  }
  /* Lesereihenfolge der Rahmen einer Seite: Titel zuerst, dann von oben nach unten, auf gleicher Höhe von links nach rechts. */
  function geordnet(rahmen) {
    return rahmen.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) {
      var ta = a.r.platzhalter === 'titel' || a.r.rolle === 'titel' ? 0 : 1, tb = b.r.platzhalter === 'titel' || b.r.rolle === 'titel' ? 0 : 1;
      if (ta !== tb) return ta - tb;
      var ya = Number(a.r.y) || 0, yb = Number(b.r.y) || 0;
      if (Math.abs(ya - yb) >= 5) return ya - yb;
      return ((Number(a.r.x) || 0) - (Number(b.r.x) || 0)) || a.i - b.i;
    }).map(function (x) { return x.r; });
  }
  /* Liefert ALLE Einheiten, auch leere (leer: true); so findet die Schreibmarke ihren Platz. */
  function einheiten(doc) {
    var out = [];
    function dazu(u) {
      u.schluessel = u.art + ':' + (u.block || u.rahmen) + (u.zelle ? ':' + u.zelle[0] + ':' + u.zelle[1] : '');
      u.text = rein(u.text); u.leer = !u.text; u.voll = u.text; u.bereich = null;
      out.push(u);
    }
    (doc.seiten || []).forEach(function (s) {
      var alle = s.rahmen || [];
      var texte = geordnet(alle.filter(function (r) { return r && r.typ === 'text'; }));
      var dinge = geordnet(alle.filter(function (r) { return r && r.typ !== 'text'; }));
      texte.forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          if (!b) return;
          var u, e;
          if (b.typ === 'absatz' || !b.typ) {
            u = { art: 'absatz', seite: s.id, block: b.id };
            e = elVon(u);
            u.text = e ? textVon(e) : modellText(b.html);
            dazu(u);
          } else if (b.typ === 'tabelle') {
            (b.zeilen || []).forEach(function (z, ri) {
              var k = 0;
              (z || []).forEach(function (c, ci) {
                if (!c || c.weg) return;
                u = { art: 'zelle', seite: s.id, block: b.id, zelle: [ri, ci, k] };
                e = elVon(u);
                u.text = e ? textVon(e) : modellText(c.html);
                dazu(u); k += 1;
              });
            });
          } else if (b.typ === 'bild') {
            /* Bild: Alternativtext als «Bild: …» (nicht bei «dekorativ»), dazu die sichtbare Beschriftung */
            var teile = [];
            if (!b.dekorativ && rein(b.alt)) teile.push('Bild: ' + satz(rein(b.alt)));
            u = { art: 'fest', seite: s.id, block: b.id, fest: true };
            e = elVon(u);
            var bt = e ? e.querySelector('figcaption') : null;
            if (bt && textVon(bt)) teile.push(textVon(bt)); else if (!bt && rein(b.beschriftung)) teile.push(rein(b.beschriftung));
            u.text = teile.join(' ');
            dazu(u);
          } else {
            /* andere feste Blöcke (Ausfüllfeld, Verzeichnis …): der Text, den der Blocktyp selbst nennt */
            var def = LW.blocktypen && LW.blocktypen[b.typ], t = '';
            try { t = def && def.text ? def.text(b) : ''; } catch (err) { t = ''; }
            dazu({ art: 'fest', seite: s.id, block: b.id, fest: true, text: t });
          }
        });
      });
      /* Formen mit Text und freie Bilder mit Alternativtext: am Schluss der Seite oder Folie */
      dinge.forEach(function (r) {
        if (r.typ === 'form') {
          if (typeof r.text === 'string' && rein(r.text) && r.form !== 'linie' && r.form !== 'pfeil-linie') dazu({ art: 'form', seite: s.id, rahmen: r.id, text: r.text.replace(/\n/g, ' ') });
        } else if (r.typ === 'bild') {
          if (!r.dekorativ && rein(r.alt)) dazu({ art: 'objekt', seite: s.id, rahmen: r.id, fest: true, text: 'Bild: ' + satz(rein(r.alt)) });
        }
      });
    });
    return out;
  }
  function satz(t) { return /[.!?…:]$/.test(t) ? t : t + '.'; }

  /* Langer Text geht in Stücken an das Gerät (höchstens rund 220 Zeichen, an Satzenden geteilt):
     Manche Browser brechen lange Stücke ab. Die Stücke ergeben aneinandergereiht wieder den ganzen Text. */
  var LAENGE = 220;
  function stuecke(t) {
    if (t.length <= LAENGE) return [t];
    var saetze = t.match(/[^.!?…]+(?:[.!?…]+["»“”)\]]*\s*|$)|[.!?…]+\s*/g) || [t], out = [], akt = '';
    saetze.forEach(function (s) {
      while (s.length > LAENGE) {
        if (akt) { out.push(akt); akt = ''; }
        var i = s.lastIndexOf(' ', LAENGE); if (i < 40) i = LAENGE;
        out.push(s.slice(0, i + 1)); s = s.slice(i + 1);
      }
      if (akt && akt.length + s.length > LAENGE) { out.push(akt); akt = ''; }
      akt += s;
    });
    if (akt) out.push(akt);
    return out.filter(function (x) { return x.trim(); });
  }

  /* ---------- Womit beginnen: Markierung, sonst Schreibmarke, sonst Anfang der aktuellen Seite ---------- */
  function vorbereiten(a) {
    var doc = E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc;   // Lernende hören nur, was sie sehen
    var alle = einheiten(doc), r = a && a.range, i, u, e;
    if (r && !r.collapsed && rein(a.text)) {
      var teil = [];
      alle.forEach(function (x) {
        if (x.leer) return;
        var xe = elVon(x); if (!xe || !r.intersectsNode(xe)) return;
        if (x.fest) { teil.push(x); return; }
        var b = document.createRange(); b.selectNodeContents(xe);
        try {
          if (r.compareBoundaryPoints(Range.START_TO_START, b) > 0) b.setStart(r.startContainer, r.startOffset);
          if (r.compareBoundaryPoints(Range.END_TO_END, b) < 0) b.setEnd(r.endContainer, r.endOffset);
        } catch (err) { return; }
        var t = textVon(b.cloneContents());
        if (!t) return;
        x.text = t; x.voll = t; x.bereich = b; teil.push(x);
      });
      if (teil.length) return { liste: teil, start: 0, markierung: true };
    }
    var liste = alle, start = -1;
    if (r && a.rahmenId) {
      var k = r.startContainer;
      for (i = 0; i < liste.length && start < 0; i++) { e = elVon(liste[i]); if (e && (e === k || e.contains(k))) start = i; }
      if (start >= 0) {
        u = liste[start]; e = elVon(u);
        if (!u.fest && !u.leer) {
          /* ab der Schreibmarke, zurück bis zum Wortanfang */
          var b2 = document.createRange(); b2.selectNodeContents(e);
          try {
            var kn = r.startContainer, ab = r.startOffset;
            if (kn.nodeType === 3) while (ab > 0 && /[\p{L}\p{N}]/u.test(kn.nodeValue.charAt(ab - 1))) ab -= 1;
            b2.setStart(kn, ab);
            var rest = textVon(b2.cloneContents());
            if (!rest) start += 1;                        // Schreibmarke am Ende des Absatzes: weiter beim nächsten
            else if (rest !== u.text) { u.text = rest; u.bereich = b2; }
          } catch (err2) { /* dann der ganze Absatz */ }
        }
      }
    }
    if (start < 0) {
      var sid = (a && a.seitenId) || LW.zustand.seitenId, ids = (doc.seiten || []).map(function (s) { return s.id; }), nr = Math.max(0, ids.indexOf(sid));
      for (i = 0; i < liste.length && start < 0; i++) if (ids.indexOf(liste[i].seite) >= nr) start = i;
    }
    if (start < 0) start = liste.length;
    while (start < liste.length && liste[start].leer) start += 1;
    return { liste: liste, start: start, markierung: false };
  }

  /* ---------- Hervorheben (nur Anzeige) ---------- */
  function loescheMarke() {
    if (hatMarkierApi()) CSS.highlights.delete(MARKE);
    Array.prototype.forEach.call(document.querySelectorAll('[data-lw-liest]'), function (x) { x.removeAttribute('data-lw-liest'); });
  }
  function zeigeMarke(rollen) {
    loescheMarke();
    if (!Z || Z.zustand === 'fertig') return;
    var u = Z.liste[Z.i]; if (!u) return;
    var e = elVon(u); if (!e) return;
    if (u.fest) e.setAttribute('data-lw-liest', 'true');          // festes Teil der Anzeige (nicht beschreibbar, nie im Modell)
    else if (hatMarkierApi()) {
      var b = u.bereich;
      if (!b || !b.startContainer.isConnected || !e.contains(b.startContainer)) { b = document.createRange(); b.selectNodeContents(e); u.bereich = null; }
      try { CSS.highlights.set(MARKE, new window.Highlight(b)); } catch (err) { /* ohne Hervorhebung weiterlesen */ }
    }
    if (rollen) inDenBlick(e);
  }
  function inDenBlick(e) {
    var fl = document.getElementById('lw-arbeitsflaeche'); if (!fl || !e.getBoundingClientRect) return;
    var a = e.getBoundingClientRect(), f = fl.getBoundingClientRect(), unten = f.bottom - (Z && Z.leiste ? Z.leiste.offsetHeight + 24 : 8);
    if (a.top >= f.top + 8 && a.bottom <= unten) return;        // schon ganz zu sehen und nicht unter der Leiste: nicht rollen
    if (e.scrollIntoView) e.scrollIntoView({ block: 'center' });
  }

  /* ---------- Sprechen ---------- */
  function teileVon(u) { if (!u.teile || u.teileAus !== u.text) { u.teile = stuecke(u.text); u.teileAus = u.text; } return u.teile; }
  function stille() { var s = geraet(); if (s) { try { s.cancel(); } catch (e) { /* nichts */ } } }
  function sprich() {
    if (!Z) return;
    clearTimeout(Z.wartet); clearTimeout(Z.wache);
    var s = geraet();
    if (!s) { ui.toast(OHNE_STIMME, 'hinweis'); beende(true); return; }
    if (!Z.stimme && Z.stimmen.length && !Z.stimmen.some(lokal)) {   // nur Netzstimmen: nicht still eine wählen (auch nicht die Vorgabe des Browsers)
      Z.ohneWahl = true; netzHinweis();
      halt(); return;
    }
    var u = Z.liste[Z.i];
    if (!u) { fertig(); return; }
    var teile = teileVon(u);
    if (Z.ti >= teile.length) { naechste(); return; }
    var basis = Math.min(Z.pos, teile[Z.ti].length), text = teile[Z.ti].slice(basis);
    if (!text.trim()) { Z.ti += 1; Z.pos = 0; sprich(); return; }
    var gen = ++Z.gen, a = new window.SpeechSynthesisUtterance(text), st = Z.stimme;
    a.rate = EINST.tempo;
    if (st) { a.voice = st; a.lang = st.lang ? String(st.lang).replace('_', '-') : 'de-CH'; }
    else a.lang = (LW.zustand.doc && LW.zustand.doc.sprache) || 'de-CH';
    function meins() { return Z && gen === Z.gen; }
    a.onstart = function () { if (meins()) { Z.antwort = true; clearTimeout(Z.wache); } };
    a.onboundary = function (ev) { if (meins() && ev && typeof ev.charIndex === 'number') { Z.antwort = true; Z.pos = basis + ev.charIndex; } };
    a.onend = function () { if (!meins()) return; Z.antwort = true; clearTimeout(Z.wache); Z.ti += 1; Z.pos = 0; sprich(); };
    a.onerror = function (ev) {
      if (!meins()) return;
      var art = ev && ev.error;
      if (art === 'interrupted' || art === 'canceled') return;
      clearTimeout(Z.wache);
      halt();
      ui.toast(art === 'not-allowed' ? 'Der Browser erlaubt das Vorlesen hier nicht.' : 'Vorlesen ging nicht: Die Stimme des Geräts meldet einen Fehler.', 'fehler');
    };
    Z.aeusserung = a;            // festhalten: Sonst räumt der Browser sie weg und meldet das Ende nie
    function los() {
      if (!meins()) return;
      try { if (s.paused) s.resume(); s.speak(a); }
      catch (e) { halt(); if (ui.fehler) ui.fehler('Das Vorlesen ging nicht', e); else ui.toast('Das Vorlesen ging nicht. Versuche es noch einmal.', 'fehler'); return; }
      if (!Z.antwort) Z.wache = setTimeout(function () {       // Die Stimme meldet sich nie: ehrlich sagen statt stumm «lesen»
        if (!meins() || Z.antwort) return;
        halt();
        ui.toast('Die Stimme des Geräts antwortet nicht. Vielleicht ist Vorlesen in dieser Umgebung gesperrt.', 'hinweis');
      }, 6000);
    }
    var belegt = false; try { belegt = s.speaking || s.pending; } catch (e2) { belegt = false; }
    if (belegt) { stille(); Z.wartet = setTimeout(los, 80); } else los();
  }
  function naechste() {
    if (!Z) return;
    if (Z.veraltet) frische();
    var j = Z.i + 1;
    while (j < Z.liste.length && Z.liste[j].leer) j += 1;
    if (j >= Z.liste.length) { fertig(); return; }
    Z.i = j; Z.ti = 0; Z.pos = 0;
    zeigeMarke(true); zeigeStand();
    sprich();
  }
  /* Das Dokument hat sich während des Lesens geändert: Liste neu aufbauen, Platz behalten. */
  function frische() {
    Z.veraltet = false;
    if (Z.markierung) return;                       // Markierung: Der Text ist der vom Start
    var akt = Z.liste[Z.i], doc = E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc;
    if (!doc) return;
    var neu = einheiten(doc), k = -1;
    if (akt) for (var i = 0; i < neu.length; i++) if (neu[i].schluessel === akt.schluessel) { k = i; break; }
    if (k >= 0) { neu[k] = akt; Z.liste = neu; Z.i = k; }
    else { Z.liste = neu; Z.i = Math.min(Z.i, Math.max(0, neu.length - 1)); }
  }
  function halt() {            // Pause: Das Gerät schweigt, der Platz bleibt (Wortanfang, wenn das Gerät Wortgrenzen meldet)
    if (!Z) return;
    clearTimeout(Z.wartet); clearTimeout(Z.wache);
    Z.gen += 1; Z.zustand = 'pause';
    stille(); zeigeStand();
  }
  function weiter() {
    if (!Z) return;
    if (Z.zustand === 'fertig') { Z.i = Z.start; Z.ti = 0; Z.pos = 0; while (Z.i < Z.liste.length && Z.liste[Z.i].leer) Z.i += 1; }
    Z.zustand = 'liest';
    zeigeMarke(true); zeigeStand();
    sprich();
  }
  function fertig() {
    if (!Z) return;
    clearTimeout(Z.wartet); clearTimeout(Z.wache);
    Z.gen += 1; Z.zustand = 'fertig';
    loescheMarke(); zeigeStand();
  }
  function umschalten() { if (!Z) return; if (Z.zustand === 'liest') halt(); else weiter(); }
  /* Einen Absatz zurück (-1) oder vor (+1). Zurück am Anfang liest den ersten noch einmal; vor am Ende hört auf. */
  function absatz(d) {
    if (!Z) return;
    if (Z.veraltet) frische();
    var j, liest = Z.zustand !== 'pause';
    if (Z.zustand === 'fertig') { if (d > 0) return; j = Z.liste.length; } else j = Z.i;
    do { j += d; } while (j >= 0 && j < Z.liste.length && Z.liste[j].leer);
    if (j >= Z.liste.length) { stille(); fertig(); return; }
    if (j < 0) { j = Z.i; if (Z.zustand === 'fertig') return; }
    var u = Z.liste[j];
    if (!Z.markierung && u.text !== u.voll) { u.text = u.voll; u.bereich = null; }   // ein angefangener Absatz wird jetzt ganz gelesen
    Z.i = j; Z.ti = 0; Z.pos = 0;
    Z.gen += 1; clearTimeout(Z.wartet); clearTimeout(Z.wache);
    Z.zustand = liest ? 'liest' : 'pause';
    zeigeMarke(true); zeigeStand();
    if (liest) sprich(); else stille();
  }
  /* Tempo oder Stimme geändert: das laufende Stück ab dem letzten Wort neu sprechen. */
  function neuAnsetzen() {
    if (!Z || Z.zustand !== 'liest') return;
    clearTimeout(Z.ansatz);
    Z.ansatz = setTimeout(function () { if (Z && Z.zustand === 'liest') sprich(); }, 120);
  }

  /* ---------- Leiste ---------- */
  var BILDER = {
    spielen: 'M5 3.5v9l7.5-4.5z', pause: 'M5 3.5v9M11 3.5v9', stopp: 'M4 4h8v8H4z',
    zurueck: 'M3.5 3.5v9M12.5 3.5v9l-6.5-4.5z', vor: 'M12.5 3.5v9M3.5 3.5v9l6.5-4.5z'
  };
  function bild(name) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('class', 'lw-sym lw-vl-bild'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', BILDER[name]); s.appendChild(p);
    return s;
  }
  function knopf(name, titel, aktion) {
    return el('button', { type: 'button', class: 'lw-symbolknopf', title: titel, 'aria-label': titel, data: { vorlesen: name }, on: { click: aktion } }, bild(name));
  }
  function tempoText(v) { return v.toFixed(1).replace('.', ',') + '-fach'; }
  function fuelleStimmen() {
    if (!Z || !Z.wahl) return;
    var liste = stimmen(), gew = waehleStimme(liste);
    Z.stimmen = liste; Z.stimme = gew;
    Z.wahl.textContent = '';
    if (!gew && liste.length) Z.wahl.appendChild(el('option', { value: '', text: 'Stimme wählen …', selected: 'selected', disabled: 'disabled' }));
    liste.forEach(function (v, i) {
      var o = el('option', { value: String(i), text: v.name + (v.lang ? ' (' + String(v.lang).replace('_', '-') + ')' : '') + (lokal(v) ? '' : ' · aus dem Netz') });
      if (v === gew) o.selected = true;
      Z.wahl.appendChild(o);
    });
    var deutsch = liste.some(function (v) { return rang(v) < 3; });
    Z.fremd.hidden = deutsch || !liste.length;
    netzHinweis();
  }
  /* Hinweis unter der Wahl: gewählte Netzstimme, oder nur Netzstimmen und noch keine gewählt (SEC-10) */
  function netzHinweis() {
    if (!Z || !Z.netz) return;
    var t = Z.stimme ? (lokal(Z.stimme) ? '' : 'Diese Stimme kommt aus dem Netz: Der Text geht zum Vorlesen an ihren Anbieter.')
      : (Z.stimmen.length ? 'Auf diesem Gerät gibt es nur Stimmen aus dem Netz. Sie schicken den Text an ihren Anbieter. Wähle oben eine, wenn das in Ordnung ist.' : '');
    Z.netz.textContent = t; Z.netz.hidden = !t;
  }
  function zeigeStand() {
    if (!Z || !Z.leiste) return;
    var liest = Z.zustand === 'liest', n = 0, k = 0;
    Z.liste.forEach(function (u, i) { if (u.leer) return; n += 1; if (i <= Z.i) k = n; });
    var wort = Z.markierung ? 'Markierung: ' : '';
    Z.stand.textContent = Z.zustand === 'fertig' ? 'Fertig gelesen' : (Z.zustand === 'pause' ? 'Pause · ' : '') + wort + 'Absatz ' + k + ' von ' + n;
    var t = liest ? 'Pause' : (Z.zustand === 'fertig' ? 'Noch einmal vorlesen' : 'Weiter vorlesen');
    Z.knSpiel.title = t; Z.knSpiel.setAttribute('aria-label', t);
    Z.knSpiel.setAttribute('data-zustand', Z.zustand);
    Z.knSpiel.textContent = ''; Z.knSpiel.appendChild(bild(liest ? 'pause' : 'spielen'));
    Z.leiste.setAttribute('data-zustand', Z.zustand);
  }
  function baueLeiste() {
    Z.stand = el('span', { class: 'lw-vl-stand' });
    Z.knSpiel = knopf('spielen', 'Pause', umschalten);
    var zur = knopf('zurueck', 'Einen Absatz zurück', function () { absatz(-1); });
    var vor = knopf('vor', 'Einen Absatz vor', function () { absatz(1); });
    var aus = knopf('stopp', 'Vorlesen beenden', function () { beende(true); });
    Z.tempo = el('input', { type: 'range', class: 'lw-vl-tempo', min: '0.5', max: '2', step: '0.1', value: String(EINST.tempo), id: 'lw-vl-tempo', 'aria-valuetext': tempoText(EINST.tempo) });
    /* Zahlenfeld zum Tempo (B7): Zahl tippen + Enter oder Feld verlassen setzt den Regler; ausserhalb von 0,5 bis 2 wird auf die Grenze gesetzt. */
    Z.tempoZahl = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0.5', max: '2', step: '0.1', value: String(EINST.tempo), id: 'lw-vl-tempo-zahl', 'aria-label': 'Tempo', inputmode: 'decimal', style: 'width:60px;flex:none' });
    Z.tempoText = el('span', { class: 'lw-vl-wert', text: '-fach', style: 'min-width:0' });
    function tempoUebernehmen() {
      var v = parseFloat(String(Z.tempoZahl.value).replace(',', '.'));
      if (!isFinite(v)) { Z.tempoZahl.value = String(EINST.tempo); return; }
      v = tempoOk(v); Z.tempoZahl.value = String(v);
      if (Number(Z.tempo.value) !== v) { Z.tempo.value = String(v); Z.tempo.dispatchEvent(new Event('input', { bubbles: true })); Z.tempo.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    Z.tempoZahl.addEventListener('change', tempoUebernehmen);
    Z.tempoZahl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); tempoUebernehmen(); } });
    Z.wahl = el('select', { class: 'lw-auswahl lw-auswahl--klein', id: 'lw-vl-stimme' });
    Z.fremd = el('p', { class: 'lw-vl-klein', hidden: 'hidden', text: 'Dieses Gerät hat keine deutsche Stimme. Der Text klingt darum fremd.' });
    Z.fremd.hidden = true;
    Z.netz = el('p', { class: 'lw-vl-klein', hidden: 'hidden' });
    Z.netz.hidden = true;
    Z.tempo.addEventListener('input', function () {
      EINST.tempo = tempoOk(Z.tempo.value);
      Z.tempoZahl.value = String(EINST.tempo); Z.tempo.setAttribute('aria-valuetext', tempoText(EINST.tempo));
      neuAnsetzen();
    });
    Z.tempo.addEventListener('change', merkeEinst);
    Z.wahl.addEventListener('change', function () {
      var v = Z.stimmen[Number(Z.wahl.value)]; if (!v) return;
      Z.stimme = v; EINST.stimme = kennung(v); EINST.stimmeName = v.name || null;
      netzHinweis();
      merkeEinst();
      if (Z.ohneWahl) { Z.ohneWahl = false; weiter(); } else neuAnsetzen();
    });
    Z.leiste = el('div', { class: 'lw-vorlesen lw-glas lw-glas--vorn', role: 'group', 'aria-label': 'Vorlesen' }, [
      el('div', { class: 'lw-vl-zeile' }, [zur, Z.knSpiel, vor, aus, Z.stand]),
      el('div', { class: 'lw-vl-zeile' }, [el('label', { 'for': 'lw-vl-tempo', text: 'Tempo' }), Z.tempo, Z.tempoZahl, Z.tempoText]),
      el('div', { class: 'lw-vl-zeile' }, [el('label', { 'for': 'lw-vl-stimme', text: 'Stimme' }), Z.wahl]),
      el('p', { class: 'lw-vl-klein', text: 'Stimme des Geräts' }),
      Z.fremd, Z.netz
    ]);
    Z.halter = el('div', { class: 'lw-vorlesen-halter' }, Z.leiste);
    var fl = document.getElementById('lw-arbeitsflaeche');
    fl.insertBefore(Z.halter, fl.firstChild);
    /* Die Leiste sitzt unten links in der Arbeitsfläche (oben würde sie den Seitenanfang verdecken); dazu braucht der Stil die Höhe der Fläche. */
    var z = Z;
    z.lage = function () { z.halter.style.setProperty('--vl-h', fl.clientHeight + 'px'); };
    z.lage();
    window.addEventListener('resize', z.lage);
    if (window.ResizeObserver) { z.waechter = new ResizeObserver(z.lage); z.waechter.observe(fl); }
    fuelleStimmen();
  }

  /* ---------- Anfang und Ende ---------- */
  function beginne(a, gemerkt, vorher) {
    if (Z) beende(false);
    var v = vorbereiten(a);
    if (v.start >= v.liste.length) {
      ui.toast(v.liste.some(function (u) { return !u.leer; }) ? 'Ab hier steht kein Text mehr zum Vorlesen.' : 'In diesem Dokument steht noch kein Text zum Vorlesen.', 'hinweis');
      return false;
    }
    Z = { liste: v.liste, start: v.start, i: v.start, ti: 0, pos: 0, gen: 0, zustand: 'liest', markierung: v.markierung, veraltet: false,
          gemerkt: gemerkt, vorher: vorher, antwort: false, stimme: null, stimmen: [] };
    baueLeiste();
    zeigeMarke(true); zeigeStand();
    Z.knSpiel.focus({ preventScroll: true });
    sprich();
    return true;
  }
  function beende(fokusZurueck) {
    if (!Z) return false;
    var z = Z;
    clearTimeout(z.wartet); clearTimeout(z.wache); clearTimeout(z.ansatz); clearTimeout(z.frisch);
    z.gen += 1;
    Z = null;
    stille();
    loescheMarke();
    var drin = z.halter && z.halter.contains(document.activeElement);
    if (z.lage) window.removeEventListener('resize', z.lage);
    if (z.waechter) z.waechter.disconnect();
    if (z.halter) z.halter.remove();
    if (fokusZurueck && (drin || document.activeElement === document.body || !document.activeElement)) {
      if (!(z.gemerkt && E.setzeAuswahl(z.gemerkt))) {
        var f = z.vorher && document.body.contains(z.vorher) && z.vorher.focus ? z.vorher : document.getElementById('lw-arbeitsflaeche');
        if (f) f.focus({ preventScroll: true });
      }
    }
    return true;
  }

  LW.befehl('vorlesen.zeigen', {
    titel: 'Vorlesen',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      if (LW.schau && LW.schau.laeuft && LW.schau.laeuft()) { ui.toast('Vorlesen geht nicht während der Vorführung.', 'hinweis'); return false; }
      var s = geraet();
      if (!s) { ui.toast(OHNE_STIMME, 'hinweis'); return false; }
      if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
      var vorher = document.activeElement;
      if (Z && Z.halter.contains(vorher)) vorher = Z.vorher;
      E.syncAusDom();
      var a = E.auswahl(), gemerkt = E.merkeAuswahl ? E.merkeAuswahl() : null, docId = LW.zustand.doc.id;
      function los() {
        if (!LW.zustand.doc || LW.zustand.doc.id !== docId || LW.zustand.ansicht !== 'editor') return false;
        if (!stimmen().length) { ui.toast(OHNE_STIMME, 'hinweis'); return false; }
        return beginne(a, gemerkt, vorher);
      }
      /* Liegt alles bereit, beginnt das Lesen sofort (manche Geräte verlangen den Start direkt im Klick). */
      if (einstDa && stimmen().length) return los();
      var warten = [ladeEinst()];
      if (!stimmen().length) warten.push(new Promise(function (ok) {      // Stimmen kommen bei manchen Browsern erst kurz nach dem ersten Fragen
        var t = setTimeout(ok, 1200);
        try { s.addEventListener('voiceschanged', function h() { clearTimeout(t); s.removeEventListener('voiceschanged', h); ok(); }); } catch (e) { /* dann die Frist */ }
      }));
      Promise.all(warten).then(los);
      return true;
    }
  });
  LW.funktionEcht('W9', 'vorlesen.zeigen');   // nur Vorlesen; Diktieren ist auf Wunsch des Besitzers nicht gebaut (26.11.2026)
  LW.befehl('vorlesen.stopp', {
    titel: 'Vorlesen beenden', kuerzel: 'Esc',
    aktiv: function () { return Z ? true : 'Es wird gerade nichts vorgelesen.'; },
    ausfuehren: function () { return beende(true); }
  });

  /* Esc beendet (ausser ein Dialog, ein Menü oder die Suchleiste braucht die Taste selbst) */
  document.addEventListener('keydown', function (e) {
    if (!Z || e.key !== 'Escape' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (ui.dialogOffen && ui.dialogOffen()) return;
    var t = e.target;
    if (t && t.closest && t.closest('#lw-dialoge, #lw-menues, .lw-menu, .lw-suchleiste')) return;
    if (document.querySelector('#lw-dialoge .lw-schleier, #lw-menues .lw-menu')) return;
    e.preventDefault(); e.stopPropagation();
    beende(true);
  }, true);

  LW.an('doc-geladen', function () { beende(false); ladeEinst(); });
  LW.an('ansicht', function (a) { if (a !== 'editor') beende(false); });
  LW.an('schau-start', function () { beende(false); });
  LW.an('modus', function () { beende(false); });              // Die Sicht wechselt: Lernende sollen nie hören, was sie nicht sehen
  LW.an('doc-geaendert', function () {
    if (!Z) return;
    Z.veraltet = true;
    clearTimeout(Z.frisch);
    Z.frisch = setTimeout(function () { if (Z) zeigeMarke(false); }, 80);   // Seiten wurden neu gezeichnet: Hervorhebung wieder anbringen
  });
  window.addEventListener('pagehide', function () { if (Z) stille(); });
  (function () {
    var s = geraet(); if (!s) return;
    try { s.getVoices(); if (s.addEventListener) s.addEventListener('voiceschanged', function () { if (Z) fuelleStimmen(); }); } catch (e) { /* nichts */ }
  })();
  ladeEinst();

  LW.vorlesen = {
    da: function () { return !!geraet() && stimmen().length > 0; },
    laeuft: function () { return !!Z && Z.zustand === 'liest'; },
    offen: function () { return !!Z; },
    zustand: function () {
      if (!Z) return null;
      var u = Z.liste[Z.i];
      return { zustand: Z.zustand, index: Z.i, anzahl: Z.liste.length, text: u ? u.text : '', schluessel: u ? u.schluessel : null, seitenId: u ? u.seite : null,
               markierung: Z.markierung, tempo: EINST.tempo, stimme: Z.stimme ? Z.stimme.name : null };
    },
    texte: function (doc) { return einheiten(doc || (E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc)).filter(function (u) { return !u.leer; }).map(function (u) { return u.text; }); },
    stimmen: function () { return stimmen().map(function (v) { return { name: v.name, sprache: v.lang }; }); },
    pause: halt, weiter: weiter, absatz: absatz, stopp: function () { return beende(true); }
  };

  /* =====================================================================================
     3. Diktieren (noch nicht gebaut, wartet auf den Entscheid zum Datenschutz)
     Hierher kommt der Befehl 'diktieren.zeigen'. Er nutzt geraet()-artige Prüfungen und die Einstellungen von oben.
     ===================================================================================== */
})();

/* == 89-sprache-rechtschreibung.js: Rechtschreibprüfung mit Hunspell (WebAssembly) und dem Schweizer Wörterbuch. Läuft ohne Netz. ==
   Wörterbuch: dictionary-de-ch 3.0.0 (igerman98) mit ß -> ss (siehe tools/daten_einbetten.py). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, SP = LW.sprache = LW.sprache || {};
  var M = null, handle = 0, ladeVersprechen = null, ignoriert = {};
  var bekannt = new Map();   // Wort -> richtig? (Zwischenspeicher für die Wellenlinien; leer nach jeder Änderung am Wörterbuch)
  var enc = new TextEncoder(), dec = new TextDecoder('utf-8');

  function cstr(s) {
    var b = enc.encode(s + '\0'), p = M._malloc(b.length);
    M.HEAPU8.set(b, p);
    return p;
  }
  function lies(p) {
    var h = M.HEAPU8, e = p;
    while (h[e] !== 0) e++;
    return dec.decode(h.subarray(p, e));
  }
  /* Lädt Hunspell und das Wörterbuch (einmal). Gibt ein Versprechen zurück. */
  SP.ladeRechtschreibung = function () {
    if (ladeVersprechen) return ladeVersprechen;
    ladeVersprechen = (async function () {
      var t0 = performance.now();
      var bin = atob(SP.daten.wasm), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var Hunspell = SP.lib.lade('hunspell-wasm/wasm/hunspell.js');
      M = await Hunspell({ wasmBinary: bytes });
      var id = 'lw' + Math.floor(Math.random() * 1e9);
      M.FS.writeFile(id + '.aff', SP.daten.aff);
      M.FS.writeFile(id + '.dic', SP.daten.dic);
      var a = cstr(id + '.aff'), d = cstr(id + '.dic');
      handle = M._Hunspell_create(a, d);
      M._free(a); M._free(d);
      M.FS.unlink(id + '.aff'); M.FS.unlink(id + '.dic');
      if (!handle) throw new Error('Das Wörterbuch konnte nicht aufgebaut werden.');
      SP.ladezeitRechtschreibung = performance.now() - t0;
      synchronisiere();
      return true;
    })();
    ladeVersprechen.catch(function () { ladeVersprechen = null; });
    return ladeVersprechen;
  };
  SP.rechtschreibungBereit = function () { return !!handle; };

  /* ---------- Eigene Wörter: gelten für die Person, über alle Dokumente (LW.ablage.wert('eigene-woerter')).
     Ältere Dokumente tragen ihre Wörter in doc.eigeneWoerter; beim Öffnen gehen sie in die Liste der Person über, das Dokument behält seine.
     Als richtig gilt die Vereinigung beider Listen. ---------- */
  var SCHLUESSEL = 'eigene-woerter', WORTFORM = /^\p{L}+(?:['’\-]\p{L}+)*$/u;
  var drin = {};   // Wörter, die wir in Hunspell eingetragen haben
  var person = [], personGeladen = false, kette = Promise.resolve(), wartend = 0;
  function sauber(l) {
    var gesehen = {}, out = [];
    (Array.isArray(l) ? l : []).forEach(function (w) { if (typeof w === 'string' && WORTFORM.test(w) && !gesehen[w]) { gesehen[w] = true; out.push(w); } });
    return out.sort(function (a, b) { return a.localeCompare(b, 'de'); });
  }
  function docWoerter() { var d = LW.zustand.doc; return d ? sauber(d.eigeneWoerter) : []; }
  SP.eigeneWoerter = function () { return sauber(person.concat(docWoerter())); };
  SP.eigeneWoerterPerson = function () { return person.slice(); };
  function geaendert() { synchronisiere(); LW.melde('sprache-woerter'); }
  /* Liste der Person schreiben. Liest zuerst den Stand in der Ablage (anderes Fenster, anderes Gerät) und ändert dann nur das Nötige. */
  function schreibePerson(aendere) {
    wartend += 1;
    kette = kette.then(function () { return LW.ablage.wert(SCHLUESSEL); }).then(function (alt) {
      var l = sauber(aendere(sauber(alt)));
      return LW.ablage.wertSetzen(SCHLUESSEL, l).then(function () {
        wartend -= 1;
        if (!wartend && JSON.stringify(l) !== JSON.stringify(person)) { person = l; geaendert(); }
      });
    }).catch(function (e) {
      wartend -= 1;
      if (LW.ui.fehler) LW.ui.fehler('Die eigenen Wörter liessen sich nicht speichern', e); else LW.ui.toast('Die eigenen Wörter liessen sich nicht speichern. Versuche es noch einmal.', 'fehler');
    });
    return kette;
  }
  /* Wörter aus dem geöffneten Dokument in die Liste der Person übernehmen (das Dokument behält seine). */
  function uebernimmAusDoc() {
    if (!personGeladen) return;
    var fehlt = docWoerter().filter(function (w) { return person.indexOf(w) < 0; });
    if (!fehlt.length) return;
    person = sauber(person.concat(fehlt));
    schreibePerson(function (l) { return l.concat(fehlt); });
  }
  SP.eigeneWoerterBereit = LW.ablage.wert(SCHLUESSEL).then(function (l) {
    person = sauber(person.concat(sauber(l)));
  }, function (e) { console.error('LW eigene Wörter', e); }).then(function () {
    personGeladen = true;
    uebernimmAusDoc();
    geaendert();
  });
  function synchronisiere() {
    if (!handle) return;
    var soll = {}, anders = false;
    SP.eigeneWoerter().forEach(function (w) { soll[w] = true; });
    Object.keys(drin).forEach(function (w) {
      if (!soll[w]) { var p = cstr(w); M._Hunspell_remove(handle, p); M._free(p); delete drin[w]; anders = true; }
    });
    Object.keys(soll).forEach(function (w) {
      if (!drin[w]) { var p = cstr(w); M._Hunspell_add(handle, p); M._free(p); drin[w] = true; anders = true; }
    });
    if (anders) bekannt.clear();
  }
  function sperrGrund() {
    if (LW.zustand.modus !== 'bearbeiten') return 'Das geht nur im Modus «Bearbeiten».';
    if (LW.zustand.doc && LW.zustand.doc.nurLesen) return 'Dieses Dokument wird nur gelesen. Das Wörterbuch lässt sich hier nicht ändern.';
    return null;
  }
  /* Schreibt in die Liste der Person. Das Dokument bleibt unberührt (kein Rückgängig-Schritt). */
  SP.eigenesWortHinzu = function (wort) {
    var w = String(wort || '').trim();
    if (!WORTFORM.test(w)) { LW.ui.toast('Ein Wort besteht nur aus Buchstaben (mit Bindestrich oder Apostroph innen).', 'hinweis'); return false; }
    var g = sperrGrund(); if (g) { LW.ui.toast(g, 'hinweis'); return false; }
    if (person.indexOf(w) >= 0) return true;
    person = sauber(person.concat([w]));
    geaendert();
    schreibePerson(function (l) { return l.concat([w]); });
    return true;
  };
  /* Nimmt das Wort aus der Liste der Person und, wenn es dort steht, aus dem Dokument (das ist dann ein Schritt im Dokument). */
  SP.eigenesWortWeg = function (wort) {
    var g = sperrGrund(); if (g) { LW.ui.toast(g, 'hinweis'); return false; }
    if (docWoerter().indexOf(wort) >= 0) {
      var ok = LW.aendern('Eigenes Wort «' + wort + '» entfernen', function (doc) {
        doc.eigeneWoerter = (doc.eigeneWoerter || []).filter(function (x) { return x !== wort; });
      }, { seiten: [] });
      if (!ok) return false;
    }
    person = person.filter(function (x) { return x !== wort; });
    geaendert();
    schreibePerson(function (l) { return l.filter(function (x) { return x !== wort; }); });
    return true;
  };
  /* Für diese Sitzung nicht mehr melden (bis zum Neuladen). */
  SP.ignoriere = function (wort) { ignoriert[String(wort)] = true; LW.melde('sprache-woerter'); };
  LW.an('doc-geaendert', synchronisiere);
  LW.an('doc-geladen', function () { uebernimmAusDoc(); geaendert(); });

  function richtig(wort) {
    var schon = bekannt.get(wort);
    if (schon !== undefined) return schon;
    var p = cstr(wort), r = M._Hunspell_spell(handle, p) !== 0;
    M._free(p);
    if (bekannt.size > 20000) bekannt.clear();
    bekannt.set(wort, r);
    return r;
  }
  function vorschlaege(wort) {
    var p = cstr(wort), pp = M._malloc(4);
    M.HEAPU32[pp >> 2] = 0;
    var n = M._Hunspell_suggest(handle, pp, p), out = [];
    if (n > 0) {
      var liste = M.HEAPU32[pp >> 2];
      for (var i = 0; i < n; i++) out.push(lies(M.HEAPU32[(liste >> 2) + i]));
      M._Hunspell_free_list(handle, pp, n);
    }
    M._free(pp); M._free(p);
    return out;
  }
  SP.vorschlaege = function (wort) { if (!handle) throw new Error('Rechtschreibung ist noch nicht geladen.'); return vorschlaege(wort); };

  var WORT = /\p{L}+(?:['’\-]\p{L}+)*/gu;
  /* pruefe(text) -> [{ start, ende, wort, vorschlaege }]. Erst nach ladeRechtschreibung() aufrufen. Ohne Vorschläge: opt.ohneVorschlaege. */
  SP.pruefe = function (text, opt) {
    if (!handle) throw new Error('Rechtschreibung ist noch nicht geladen.');
    var out = [], m, t = String(text);
    WORT.lastIndex = 0;
    while ((m = WORT.exec(t))) {
      var w = m[0], vor = t.charAt(m.index - 1), nach = t.charAt(m.index + w.length);
      if (/[\p{N}]/u.test(vor) || /[\p{N}]/u.test(nach)) continue;          // Teil einer Zahl oder Kennung
      if (w.length < 2 || ignoriert[w]) continue;
      var f = w.replace(/’/g, "'");
      if (richtig(f)) continue;
      out.push({ start: m.index, ende: m.index + w.length, wort: w, vorschlaege: (opt && opt.ohneVorschlaege) ? [] : vorschlaege(f).slice(0, 6) });
    }
    return out;
  };

  /* ---------- Text im Modell (gleiches Muster wie das Suchmodul) ----------
     Einheit = Absatz, Tabellenzelle, Text einer Form (rahmen.text), Fussnote (doc.fussnoten[id].html) oder Sprechernotizen (seite.notizen).
     Fussnotenziffern und Querverweise im Satz sind errechnet: Sie zählen als EIN fester Platz (￼), den die Prüfung nie trifft. */
  var FEST = 'span[data-lw-fn],span[data-lw-ref]';
  var BLATT = { acceptNode: function (n) {
    if (n.nodeType === 3) return n.parentElement && n.parentElement.closest(FEST) ? 2 : 1;
    return n.nodeName === 'BR' || (n.matches && n.matches(FEST)) ? 1 : 3;
  } };
  function textFuer(html) {
    html = String(html || '');
    if (html.indexOf('data-lw-') < 0) return LW.textAus(html);
    var t = document.createElement('template'); t.innerHTML = html;
    var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), n, out = '';
    while ((n = w.nextNode())) out += n.nodeType === 3 ? n.nodeValue : (n.nodeName === 'BR' ? '\n' : '￼');
    return out;
  }
  SP.textBlatt = BLATT;   // derselbe Filter für die Wellenlinien (98-wellen.js)
  function pruefDoc() { return LW.zustand.modus === 'lernende' && E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc; }   // Lernende: nur was sie sehen
  function einheiten(doc) {
    var out = [], lern = LW.zustand.modus === 'lernende';
    (doc.seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        if (r.typ === 'form') {
          if (typeof r.text === 'string' && r.text && r.form !== 'linie' && r.form !== 'pfeil-linie') out.push({ art: 'form', seite: s.id, ref: r, text: r.text });
          return;
        }
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b) {
          if (b.nichtPruefen === true) return;   // Prüfsprache: «Diesen Absatz nicht prüfen»
          if (b.typ === 'tabelle') {
            (b.zeilen || []).forEach(function (z) {
              z.forEach(function (c) { if (c && !c.weg) out.push({ art: 'zelle', seite: s.id, ref: c, text: textFuer(c.html) }); });
            });
          } else if (b.typ === 'absatz') out.push({ art: 'absatz', seite: s.id, ref: b, text: textFuer(b.html) });
          else if (b.typ === 'lp' && LW.lpSuchen) LW.lpSuchen.einheiten(b, s.id, doc).forEach(function (u) { out.push(u); });   // Lernpfad-Baustein (59-lp-suchen.js)
        });
      });
      if (!lern && typeof s.notizen === 'string' && s.notizen.trim()) out.push({ art: 'notiz', seite: s.id, ref: s, text: s.notizen });   // Sprechernotizen sind nur für die Lehrperson
    });
    /* Fussnoten: nur die, deren Ziffer im Text steht (in der Reihenfolge des Dokuments) */
    var noten = doc.fussnoten && typeof doc.fussnoten === 'object' ? doc.fussnoten : null, liste = [];
    if (noten) {
      try { liste = LW.dossier.fussnoten(doc).map(function (f) { return { id: f.id, seite: f.seitenId }; }); }
      catch (e) { liste = Object.keys(noten).map(function (id) { return { id: id, seite: null }; }); }
      liste.forEach(function (f) {
        var n = noten[f.id];
        if (n && typeof n.html === 'string' && n.html) out.push({ art: 'fussnote', seite: f.seite, ref: n, text: textFuer(n.html) });
      });
    }
    return out;
  }
  SP.pruefEinheiten = function (doc) { return einheiten(doc || pruefDoc()).map(function (u) { return { art: u.art, seite: u.seite, text: u.text }; }); };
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
    (function leere(k) {   // keine leeren Hüllen (<b></b>, <mark></mark>) zurücklassen
      Array.prototype.slice.call(k.childNodes).forEach(function (c) {
        if (c.nodeType === 3) { if (!c.nodeValue.length) k.removeChild(c); }
        else if (c.nodeType === 1 && c.nodeName !== 'BR' && !c.matches(FEST)) { leere(c); if (!c.firstChild) k.removeChild(c); }
      });
    })(t.content);
    return t.innerHTML;
  }
  /* Kleinster Eingriff: Nur die Buchstaben, die sich wirklich ändern, werden ersetzt (gemeinsamer Anfang und gemeinsames Ende bleiben).
     So behält ein Wort mit Fett, Textmarker, Link oder Kommentar-Marke mitten drin sein Format. -> { von, bis, text } im alten Wort. */
  SP.kleinsterErsatz = function (alt, neu) {
    var a = Array.from(String(alt)), n = Array.from(String(neu)), pre = 0, suf = 0, max = Math.min(a.length, n.length);
    while (pre < max && a[pre] === n[pre]) pre++;
    while (suf < max - pre && a[a.length - 1 - suf] === n[n.length - 1 - suf]) suf++;
    var mitte = n.slice(pre, n.length - suf).join('');
    if (pre === a.length - suf) {   // reines Einfügen: an den Buchstaben davor (oder danach) hängen, damit es dessen Format bekommt
      if (pre > 0) { pre -= 1; mitte = a[pre] + mitte; }
      else if (suf > 0) { suf -= 1; mitte = mitte + a[a.length - 1 - suf]; }
    }
    return { von: a.slice(0, pre).join('').length, bis: String(alt).length - a.slice(a.length - suf).join('').length, text: mitte };
  };
  function ersetzeWort(html, s, alt, neu) {
    var k = SP.kleinsterErsatz(alt, neu);
    return ersetzeImHtml(html, s + k.von, s + k.bis, k.text);
  }
  /* Alle Fundstellen des Dokuments: [{ wort, treffer:[{u, start, ende}], vorschlaege }] nach Wort gruppiert. */
  function sammle(doc) {
    var us = einheiten(doc), gruppen = {}, reihenfolge = [];
    us.forEach(function (u, i) {
      SP.pruefe(u.text, { ohneVorschlaege: true }).forEach(function (f) {
        if (!gruppen[f.wort]) { gruppen[f.wort] = { wort: f.wort, treffer: [], vorschlaege: null }; reihenfolge.push(f.wort); }
        gruppen[f.wort].treffer.push({ u: i, start: f.start, ende: f.ende });
      });
    });
    return reihenfolge.map(function (w) {
      var g = gruppen[w];
      if (!vorschlagMerker.has(w)) vorschlagMerker.set(w, SP.vorschlaege(w.replace(/’/g, "'")).slice(0, 6));
      g.vorschlaege = vorschlagMerker.get(w);
      return g;
    });
  }
  var vorschlagMerker = new Map();   // Vorschläge je Wort (teuer), gilt bis zur nächsten Änderung am Wörterbuch
  LW.an('sprache-woerter', function () { vorschlagMerker.clear(); });
  function ersetzeAlle(gruppe, neu) {
    var seiten = {}, vorher = einheiten(LW.zustand.doc);
    gruppe.treffer.forEach(function (t) { var u = vorher[t.u]; if (u && u.seite) seiten[u.seite] = 1; });
    return LW.aendern('Rechtschreibung: «' + gruppe.wort + '» ersetzen', function (doc) {
      var us = einheiten(doc), je = {};
      gruppe.treffer.forEach(function (t) { (je[t.u] = je[t.u] || []).push(t); });
      Object.keys(je).forEach(function (k) {
        var u = us[k], ts = je[k].sort(function (a, b) { return b.start - a.start; });
        if (!u || ts.some(function (t) { return u.text.slice(t.start, t.ende) !== gruppe.wort; })) return;   // vorher geprüft (passtNoch)
        if (u.art === 'form' || u.art === 'notiz') {   // reiner Text
          var feld = u.art === 'form' ? 'text' : 'notizen', tx = String(u.ref[feld] || '');
          ts.forEach(function (t) { tx = tx.slice(0, t.start) + neu + tx.slice(t.ende); });
          u.ref[feld] = tx; return;
        }
        var h = u.ref.html;
        ts.forEach(function (t) { h = ersetzeWort(h, t.start, gruppe.wort, neu); });
        u.ref.html = h;
      });
    }, { seiten: Object.keys(seiten) });
  }
  function passtNoch(gruppe) {
    var us = einheiten(LW.zustand.doc);
    return gruppe.treffer.every(function (t) { var u = us[t.u]; return !!u && u.text.slice(t.start, t.ende) === gruppe.wort; });
  }
  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    return true;
  }
  function kannAendern() { return LW.zustand.modus === 'bearbeiten' && !(LW.zustand.doc && LW.zustand.doc.nurLesen); }

  LW.befehl('sprache.pruefen', {
    titel: 'Rechtschreibung prüfen',
    aktiv: grund,
    ausfuehren: function () {
      E.syncAusDom();
      var starte = function () {
      var fp = ui.fortschritt ? ui.fortschritt('Die Rechtschreibung wird geladen …') : null;
      if (!fp) ui.toast('Die Rechtschreibung wird geladen …', 'hinweis');
      return SP.ladeRechtschreibung().then(function () {
        if (fp) fp.weg();
        var liste = sammle(pruefDoc());
        if (!liste.length) { ui.toast('Keine unbekannten Wörter gefunden.', 'ok'); return; }
        var zeilenHalter = el('div', { class: 'lw-feldgruppe', 'data-sprache': 'fehlerliste' });
        var dlg = ui.dialog({ titel: 'Rechtschreibung', breite: 640, inhalt: zeilenHalter, knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
        var wahl = {};   // gewählter Vorschlag je Wort (bleibt beim Neuzeichnen)
        /* Nach jeder Handlung neu sammeln: Die Stellen der übrigen Wörter verschieben sich, wenn ein Wort im selben Absatz ersetzt wird. */
        function neuSammeln() { E.syncAusDom(); liste = sammle(pruefDoc()); zeichne(); }
        function zeichne() {
          zeilenHalter.textContent = '';
          if (!liste.length) { var fertigEl = ui.leer ? ui.leer({ klein: true, titel: 'Alles erledigt', text: 'Es gibt keine unbekannten Wörter mehr.' }) : el('p', { text: 'Alle unbekannten Wörter sind erledigt.' }); fertigEl.setAttribute('data-sprache', 'alles-erledigt'); zeilenHalter.appendChild(fertigEl); return; }
          liste.forEach(function (g) {
            var sel = el('select', { class: 'lw-auswahl lw-auswahl--klein', 'aria-label': 'Vorschlag für ' + g.wort, 'data-sprache': 'vorschlag' },
              (g.vorschlaege.length ? g.vorschlaege : ['(kein Vorschlag)']).map(function (v) { return el('option', { value: v, text: v }); }));
            if (wahl[g.wort] && g.vorschlaege.indexOf(wahl[g.wort]) >= 0) sel.value = wahl[g.wort];
            sel.addEventListener('change', function () { wahl[g.wort] = sel.value; });
            var zeile = el('div', { class: 'lw-such-zeile', 'data-sprache': 'fehlerwort', 'data-wort': g.wort }, [
              el('strong', { text: g.wort }), el('span', { class: 'lw-text-leise', text: g.treffer.length > 1 ? g.treffer.length + ' Stellen' : '1 Stelle' }), sel,
              ui.knopf('Ersetzen', 'klein', function () {
                if (!kannAendern()) { ui.toast('Ersetzen geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
                if (!g.vorschlaege.length) { ui.toast('Für dieses Wort gibt es keinen Vorschlag.', 'hinweis'); return; }
                E.syncAusDom();
                if (!passtNoch(g)) { ui.toast('Der Text hat sich inzwischen geändert. Die Liste ist neu aufgebaut.', 'hinweis'); neuSammeln(); return; }
                if (ersetzeAlle(g, sel.value)) neuSammeln();
              }),
              ui.knopf('Zum Wörterbuch', 'klein', function () { if (SP.eigenesWortHinzu(g.wort)) neuSammeln(); }),
              ui.knopf('Ignorieren', 'klein', function () { SP.ignoriere(g.wort); neuSammeln(); })
            ]);
            zeilenHalter.appendChild(zeile);
          });
        }
        zeichne();
      }).catch(function (e) { if (fp) fp.weg(); if (ui.fehler) ui.fehler('Die Rechtschreibprüfung liess sich nicht laden', e); else ui.toast('Die Rechtschreibprüfung liess sich nicht laden. Lade die Seite neu und versuche es noch einmal.', 'fehler'); });
      };
      if (LW.einmal) LW.einmal('rechtschreibung', 'Die Rechtschreibprüfung', starte); else starte();
      return true;
    }
  });

  LW.befehl('sprache.eigene-woerter', {
    titel: 'Eigene Wörter verwalten', funktion: 'W1',
    aktiv: grund,
    ausfuehren: function () {
      var halter = el('div', { class: 'lw-feldgruppe', 'data-sprache': 'eigene-liste' });
      var feld = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'text', placeholder: 'Neues Wort', 'aria-label': 'Neues Wort', 'data-sprache': 'eigenes-neu' });
      function zeichne() {
        halter.textContent = '';
        var l = SP.eigeneWoerter();
        if (!l.length) halter.appendChild(ui.leer ? ui.leer({ klein: true, titel: 'Noch keine eigenen Wörter', text: 'Wörter, die du dem Wörterbuch hinzufügst, stehen hier.' }) : el('p', { class: 'lw-text-leise', text: 'Noch keine eigenen Wörter.' }));
        l.forEach(function (w) {
          halter.appendChild(el('div', { class: 'lw-such-zeile', 'data-sprache': 'eigenes-wort', 'data-wort': w }, [
            el('span', { text: w }),
            ui.knopf('Entfernen', 'klein', function () { if (SP.eigenesWortWeg(w)) zeichne(); })
          ]));
        });
      }
      function hinzu() { if (SP.eigenesWortHinzu(feld.value)) { feld.value = ''; zeichne(); } }
      feld.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); hinzu(); } });
      zeichne();
      ui.dialog({ titel: 'Eigene Wörter', breite: 520,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { class: 'lw-text-leise', text: 'Diese Wörter gelten als richtig, in allen deinen Dokumenten. «Entfernen» nimmt ein Wort überall weg.' }),
          el('div', { class: 'lw-such-zeile' }, [feld, ui.knopf('Hinzufügen', 'klein', hinzu)]), halter]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
  LW.funktionEcht('W1', 'sprache.pruefen');

  /* ---------- Prüfsprache: nur Deutsch (Schweiz). Einzelne Blöcke lassen sich von der Prüfung ausnehmen (block.nichtPruefen === true; fehlt = prüfen). ---------- */
  function textbloecke(doc) {
    var out = [];
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (r.typ === 'text') (r.bloecke || []).forEach(function (b) { if (b.typ === 'absatz' || b.typ === 'tabelle' || b.typ === 'lp') out.push({ block: b, seite: s.id }); });
    }); });
    return out;
  }
  /* an = true: nicht prüfen; false: wieder prüfen. ids = null: alle Blöcke des Dokuments. Ein Schritt. */
  SP.nichtPruefen = function (ids, an) {
    var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
    E.syncAusDom();
    var ziele = textbloecke(LW.zustand.doc).filter(function (x) { return (!ids || ids.indexOf(x.block.id) >= 0) && (x.block.nichtPruefen === true) !== !!an; });
    if (!ziele.length) return true;
    var seiten = {}, welche = {};
    ziele.forEach(function (x) { seiten[x.seite] = 1; welche[x.block.id] = 1; });
    var n = ziele.length, titel = an ? (n === 1 ? 'Absatz nicht prüfen' : n + ' Absätze nicht prüfen') : (n === 1 ? 'Absatz wieder prüfen' : n + ' Absätze wieder prüfen');
    return LW.aendern(titel, function (doc) {
      textbloecke(doc).forEach(function (x) {
        if (!welche[x.block.id]) return;
        if (an) x.block.nichtPruefen = true; else delete x.block.nichtPruefen;
      });
    }, { seiten: Object.keys(seiten) });
  };
  LW.befehl('sprache.pruefsprache', {
    titel: 'Prüfsprache', funktion: 'W2',
    aktiv: function () { return LW.gesperrt() || true; },
    ausfuehren: function () {
      var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
      E.syncAusDom();
      var a = E.auswahl(), ids = (a.rahmenId ? a.blockIds : []).filter(function (id) { var f = LW.block(id); return f && (f.block.typ === 'absatz' || f.block.typ === 'tabelle' || f.block.typ === 'lp'); });
      var n = ids.length;
      function alleAus() { return n > 0 && ids.every(function (id) { var f = LW.block(id); return f && f.block.nichtPruefen === true; }); }
      function zahlAus() { return textbloecke(LW.zustand.doc).filter(function (x) { return x.block.nichtPruefen === true; }).length; }
      var c = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-sprache': 'nicht-pruefen' });
      c.checked = alleAus();
      if (!n) c.disabled = true;
      var stand = el('p', { class: 'lw-text-leise', 'data-sprache': 'nicht-pruefen-stand', role: 'status' });
      var kAlle = ui.knopf('Alle Absätze wieder prüfen', 'klein', function () {
        if (!zahlAus()) { ui.toast('Es ist kein Absatz von der Prüfung ausgenommen.', 'hinweis'); return; }
        if (SP.nichtPruefen(null, false)) { c.checked = false; zeige(); }
      });
      kAlle.setAttribute('data-sprache', 'alle-pruefen');
      function zeige() {
        var z = zahlAus();
        stand.textContent = z === 0 ? 'In diesem Dokument werden alle Absätze geprüft.' : z === 1 ? 'In diesem Dokument ist 1 Absatz von der Prüfung ausgenommen.' : 'In diesem Dokument sind ' + z + ' Absätze von der Prüfung ausgenommen.';
      }
      c.addEventListener('change', function () {
        if (!SP.nichtPruefen(ids, c.checked)) c.checked = alleAus();
        zeige();
      });
      zeige();
      ui.dialog({ titel: 'Prüfsprache', breite: 520,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { 'data-sprache': 'pruefsprache' }, [el('strong', { text: 'Deutsch (Schweiz)' })]),
          el('p', { class: 'lw-text-leise', text: 'Das ist die einzige Prüfsprache. Das Wörterbuch kennt die Schweizer Schreibung (ss statt ß). Andere Sprachen kann das Werkzeug nicht prüfen: Text in einer anderen Sprache, zum Beispiel Englisch, nimmst du hier von der Prüfung aus.' }),
          el('label', { class: 'lw-schalter-zeile' }, [c, n > 1 ? 'Diese ' + n + ' Absätze nicht prüfen' : 'Diesen Absatz nicht prüfen']),
          n ? null : el('p', { class: 'lw-text-leise', text: 'Setze zuerst die Schreibmarke in einen Absatz oder markiere mehrere Absätze.' }),
          el('p', { class: 'lw-text-leise', text: 'Gilt für den ganzen Absatz, bei einer Tabelle für die ganze Tabelle. Dort gibt es keine Wellenlinien, und «Rechtschreibung prüfen» lässt ihn aus.' }),
          stand, kAlle]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
  LW.funktionEcht('W2', 'sprache.pruefsprache');
})();

/* == 98b-material.js: Material (Runde 2): Fenster «Material» und Schwebe-Auswahl (Werkzeugleiste links). Besitzer: Paket «kern» ==
   Nachbesserung 3 (Wunsch David «mach das mit den lizenzen generell raus»): Die Oberfläche zeigt nichts mehr zu Lizenzen und
     Quellen; keine Quellenzeile, keine Befehle material.quellen/material.quellenliste. Die Felder «material» und «quelle» am Bild
     werden still weiter gespeichert; Lizenzdateien und Felder im Verzeichnis bleiben als Daten liegen.
   Vertrag: MATERIAL-REGELN.md («LW.material», Datenvertrag der Pakete, Screen-Spec).
   Tempo: Beim Start wird nichts geladen und nichts gerechnet, ausser dem Anmelden der Befehle und drei kleiner Symbole.
     Das Verzeichnis (material/verzeichnis.json) lädt beim ersten Gebrauch (Fenster oder Darüberfahren), Pakete erst, wenn ihr
     Reiter gezeigt wird, und bleiben danach im Speicher. Pakete mit Suchdatei (index): zuerst nur die Suchdatei, Teile erst,
     wenn Kacheln sichtbar werden. Das Raster zeichnet höchstens 120 Kacheln auf einmal; Vorschaubilder entstehen erst, wenn
     die Kachel sichtbar wird (IntersectionObserver). Die Suche wartet 120 ms.
   Sicherheit: SVG aus den Paketen wird nie als HTML eingesetzt, nur als Bild (<img src="data:image/svg+xml…">): Darin läuft kein Code.
     Dateipfade aus den Daten gelten nur, wenn sie mit «material/» beginnen und nicht aus dem Ordner hinausführen.
   Einfügen: Bild-Material wird ein PNG (einfarbige SVG in der gewählten Farbe, längste Kante mindestens 1024 Bildpunkte,
     durchsichtig) oder die Originaldatei (Fotos) und geht über LW.medien.fuegeEin (im Text) bzw. LW.bilder.freiEinfuegen (frei).
     Alternativtext, Grösse und die Felder «material» und «quelle» kommen mit
     LW.aendern(…, { anhaengen: true }) in DENSELBEN Rückgängig-Schritt wie das Bild: Ein ⌘Z nimmt alles zurück. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var M = LW.material = {};
  var SEITE = 120;            // Kacheln je Schub im Raster
  var MAX_CHIPS = 8;          // mehr Kategorien: Auswahlliste statt Chips
  var WARTEN = 120;           // ms nach dem letzten Tastendruck
  var SCHWEBE_LOS = 250;      // ms, bis die Schwebe-Auswahl nach dem Wegfahren zugeht
  var SPEICHER = 'material';  // localStorage lw1-ui:material (über LW.ablage.merke)

  /* ---------- Reiter ----------
     paket: Inhalt aus Paketen (verzeichnis.json, Feld «reiter»); anbieter: ein Modul meldet ihn an (LW.material.anbieter);
     werkzeug: das bisherige Werkzeug, das im Fenster als Knopf erreichbar bleibt. */
  var BILDWERKZEUG = ['bild.werkzeug', 'Eigene Datei oder Bild bearbeiten …'];
  var SYMBOLWERKZEUG = ['symbole.zeigen', 'Symbole und Bausteine …'];
  var REITER = [
    { id: 'fotos', name: 'Fotos', einzahl: 'Foto', sym: 'bild', art: 'paket', werkzeug: BILDWERKZEUG, mm: 120 },
    { id: 'illustrationen', name: 'Illustrationen', einzahl: 'Illustration', sym: 'pinsel', art: 'paket', werkzeug: BILDWERKZEUG, mm: 80, kante: 2048 },
    { id: 'icons', name: 'Icons', einzahl: 'Icon', sym: 'stern', art: 'paket', werkzeug: SYMBOLWERKZEUG, mm: 20 },
    { id: 'piktogramme', name: 'Piktogramme', einzahl: 'Piktogramm', sym: 'sprechblase', art: 'paket', werkzeug: SYMBOLWERKZEUG, mm: 30 },
    { id: 'emojis', name: 'Emojis', einzahl: 'Emoji', sym: 'mat-smiley', art: 'paket', werkzeug: SYMBOLWERKZEUG, mm: 20 },
    { id: 'figuren', name: 'Figuren', einzahl: 'Figur', sym: 'mat-figur', art: 'paket', werkzeug: BILDWERKZEUG, mm: 60, kante: 2048 },
    { id: 'formen', name: 'Formen', einzahl: 'Form', sym: 'formen', art: 'anbieter', werkzeug: ['form.einfuegen', 'Formen, Linien und Pfeile …'] },
    { id: 'schaubilder', name: 'Schaubilder', einzahl: 'Schaubild', sym: 'organigramm', art: 'anbieter', werkzeug: ['schaubild.einfuegen', 'Schaubild einfügen …'] },
    { id: 'diagramme', name: 'Diagramme', einzahl: 'Diagramm', sym: 'diagramm-balken', art: 'anbieter', werkzeug: ['diagramm.einfuegen', 'Diagramm aus Zahlen einfügen …'] },
    { id: 'muster', name: 'Muster', einzahl: 'Muster', sym: 'raster', art: 'paket', werkzeug: null, mm: 80 },
    { id: 'farben', name: 'Farben', einzahl: 'Farbe', sym: 'palette', art: 'farben', werkzeug: null },
    { id: 'web', name: 'Im Web suchen', einzahl: 'Bild aus dem Web', sym: 'globus', art: 'web', werkzeug: ['bild.werkzeug', 'Eigene Datei …'] }
  ];
  var REITER_VON = {};
  REITER.forEach(function (r) { REITER_VON[r.id] = r; });
  M.REITER = REITER;

  /* Drei Symbole, die es im Band noch nicht gibt (selbst gezeichnet, 24er-Kasten). Kostet beim Start nur drei kleine Knoten. */
  if (LW.glas && LW.glas.symbol) {
    LW.glas.symbol('mat-smiley', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1.9 2 5.1 2 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>', 24);
    LW.glas.symbol('mat-figur', '<circle cx="12" cy="5" r="2.5"/><path d="M12 8v7M7 11.5h10M12 15l-4 6M12 15l4 6"/>', 24);
  }

  /* ======================================================================
     Reine Funktionen (ohne DOM; geprüft mit material-bau/werkzeug/test-kern.js)
     ====================================================================== */
  var R = {};
  /* Für Vergleiche: klein, ß -> ss, ä/ö/ü -> ae/oe/ue (wie in der Schweiz getippt), übrige Akzente weg, Leerraum einfach */
  R.falte = function (t) {
    var s = String(t == null ? '' : t).toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.replace(/[_\-\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  };
  /* Wörterbuch { "haus": ["house","home"] } -> { falte(schluessel): [falte(wert) …] }. Unbrauchbares fällt still weg (Datei darf fehlen). */
  R.woerterbuch = function (roh) {
    var wb = {};
    if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return wb;
    Object.keys(roh).forEach(function (k) {
      var v = roh[k], key = R.falte(k);
      if (!key) return;
      var liste = (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).map(R.falte).filter(Boolean);
      if (!liste.length) return;
      wb[key] = (wb[key] || []).concat(liste.filter(function (w) { return (wb[key] || []).indexOf(w) < 0; }));
    });
    return wb;
  };
  var ENDUNGEN = ['en', 'er', 'n', 'e', 's'];
  function nachschlagen(wb, w) {
    if (wb[w]) return wb[w];
    for (var i = 0; i < ENDUNGEN.length; i++) {
      var e = ENDUNGEN[i];
      if (w.length > e.length + 2 && w.slice(-e.length) === e && wb[w.slice(0, -e.length)]) return wb[w.slice(0, -e.length)];
    }
    return null;
  }
  /* Eingabe -> Gruppen von Suchwörtern: [[wort, englisch1, …], …]. Jede Gruppe muss treffen (UND), innerhalb einer Gruppe genügt eines (ODER). */
  R.anfrage = function (text, wb) {
    wb = wb || {};
    return R.falte(text).split(/[\s,;]+/).filter(Boolean).map(function (w) {
      var g = [w], ueb = nachschlagen(wb, w);
      if (ueb) ueb.forEach(function (u) { if (g.indexOf(u) < 0) g.push(u); });
      return g;
    });
  };
  /* Heuhaufen eines Eintrags: Name, Suchwörter, Kategorie, id (gefaltet, mit Leerzeichen am Rand für Wortanfänge) */
  R.heu = function (e) {
    if (e._h == null) e._h = ' ' + R.falte([e.n, e.w, e.k, e.id].join(' ')) + ' ';
    return e._h;
  };
  /* Wert eines Eintrags für die Gruppen: 0 = passt nicht. Name genau > Name beginnt > ganzes Wort > Wortanfang > irgendwo. */
  R.wert = function (e, gruppen) {
    var heu = R.heu(e), name = e._n != null ? e._n : (e._n = R.falte(e.n)), summe = 0;
    for (var i = 0; i < gruppen.length; i++) {
      var best = 0, g = gruppen[i];
      for (var j = 0; j < g.length; j++) {
        var a = g[j], w = 0;
        if (name === a) w = 8;
        else if (name.indexOf(a) === 0) w = 6;
        else if (heu.indexOf(' ' + a + ' ') >= 0) w = 4;
        else if (heu.indexOf(' ' + a) >= 0) w = 3;
        else if (heu.indexOf(a) >= 0) w = 1;
        if (j > 0 && w) w = Math.max(1, w - 1);   // übersetztes Wort zählt etwas weniger als das getippte
        if (w > best) best = w;
      }
      if (!best) return 0;
      summe += best;
    }
    return summe;
  };
  /* Suche in einer Liste: Gruppen (aus R.anfrage) und eine Kategorie (oder null). Ohne Gruppen bleibt die Reihenfolge. */
  R.suche = function (liste, gruppen, kategorie) {
    var aus = [];
    for (var i = 0; i < liste.length; i++) {
      var e = liste[i];
      if (kategorie && (e.k || '') !== kategorie) continue;
      if (!gruppen || !gruppen.length) { aus.push(e); continue; }
      var w = R.wert(e, gruppen);
      if (w) aus.push({ e: e, w: w, i: i });
    }
    if (!gruppen || !gruppen.length) return aus;
    aus.sort(function (a, b) { return b.w - a.w || a.i - b.i; });
    return aus.map(function (x) { return x.e; });
  };
  /* Kategorien einer Liste, häufigste zuerst, höchstens max */
  R.kategorien = function (liste, max) {
    var n = {}, folge = [];
    liste.forEach(function (e) { var k = e.k || ''; if (!k) return; if (!n[k]) { n[k] = 0; folge.push(k); } n[k] += 1; });
    folge.sort(function (a, b) { return n[b] - n[a] || folge.indexOf(a) - folge.indexOf(b); });
    return folge.slice(0, max || 24).map(function (k) { return { k: k, n: n[k] }; });
  };
  /* Nutzungszähler: sp = { haeufig: { reiter: { schluessel: zahl } }, zuletzt: { reiter: {…} } } */
  var MAX_SCHLUESSEL = 300;
  R.leer = function (sp) {
    if (!sp || typeof sp !== 'object' || Array.isArray(sp)) sp = {};
    if (!sp.haeufig || typeof sp.haeufig !== 'object') sp.haeufig = {};
    if (!sp.zuletzt || typeof sp.zuletzt !== 'object') sp.zuletzt = {};
    return sp;
  };
  R.zaehle = function (sp, reiter, schluessel) {
    sp = R.leer(sp);
    var h = sp.haeufig[reiter] || (sp.haeufig[reiter] = {});
    h[schluessel] = (+h[schluessel] || 0) + 1;
    var k = Object.keys(h);
    if (k.length > MAX_SCHLUESSEL) {   // selten Genutztes vergessen, damit der Speicher klein bleibt
      k.sort(function (a, b) { return h[a] - h[b]; });
      k.slice(0, k.length - MAX_SCHLUESSEL).forEach(function (x) { if (x !== schluessel) delete h[x]; });
    }
    return sp;
  };
  R.haeufigste = function (sp, reiter, n) {
    sp = R.leer(sp);
    var h = sp.haeufig[reiter] || {}, k = Object.keys(h);
    k.sort(function (a, b) { return (h[b] - h[a]) || (k.indexOf(a) - k.indexOf(b)); });
    return k.slice(0, n || 10);
  };
  /* Pfad aus den Daten: nur eigene Nebendateien unter material/ */
  R.pfadOk = function (p) {
    return typeof p === 'string' && /^material\/[A-Za-z0-9._\-\/ äöüÄÖÜ]+$/.test(p) && p.indexOf('..') < 0 && p.indexOf('//') < 0;
  };
  R.linkOk = function (u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u); };
  R.hexOk = function (h) { return typeof h === 'string' && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(h) ? (h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h).toUpperCase() : null; };
  /* viewBox -> [x, y, b, h] */
  R.vb = function (t) {
    var z = String(t || '').trim().split(/[\s,]+/).map(Number);
    return z.length === 4 && z.every(isFinite) && z[2] > 0 && z[3] > 0 ? z : [0, 0, 24, 24];
  };
  /* Pixelmasse für die PNG-Ausgabe: längste Kante = kante */
  R.masse = function (vb, kante) {
    var z = R.vb(vb), k = kante || 1024;
    return z[2] >= z[3] ? { b: k, h: Math.max(1, Math.round(k * z[3] / z[2])) } : { b: Math.max(1, Math.round(k * z[2] / z[3])), h: k };
  };
  /* Verzeichnis: Liste von Paketen, auch { pakete: […] } oder eine Liste von Teilstücken (Listen). */
  R.pakete = function (roh) {
    var liste = Array.isArray(roh) ? roh : roh && typeof roh === 'object' ? (roh.pakete || roh.eintraege || []) : [];
    var flach = [];
    (Array.isArray(liste) ? liste : []).forEach(function (x) { if (Array.isArray(x)) flach = flach.concat(x); else flach.push(x); });
    var gesehen = {};
    return flach.filter(function (p) {
      if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id || typeof p.reiter !== 'string') return false;
      if (gesehen[p.id]) return false;
      gesehen[p.id] = 1; return true;
    }).map(function (p) {
      return {
        id: p.id, name: String(p.name || p.id), reiter: p.reiter, art: String(p.art || ''), anzahl: +p.anzahl || 0,
        vb: typeof p.vb === 'string' ? p.vb : '0 0 24 24', wurzel: typeof p.wurzel === 'string' ? p.wurzel : '',
        teile: (Array.isArray(p.teile) ? p.teile : []).map(function (t) { return typeof t === 'string' ? { datei: t } : t; })
          .filter(function (t) { return t && R.pfadOk(t.datei); }),
        index: R.pfadOk(p.index) ? p.index : null, sprache: p.sprache || 'en',
        lizenz: p.lizenz ? String(p.lizenz) : '', lizenzDatei: R.pfadOk(p.lizenzDatei) ? p.lizenzDatei : null,
        quelle: typeof p.quelle === 'string' ? p.quelle : '', urheber: p.urheber ? String(p.urheber) : '', fassung: p.fassung ? String(p.fassung) : '',
        nennung: typeof p.nennung === 'string' && p.nennung.trim() ? p.nennung.trim() : null,
        geprueft: p.geprueft ? String(p.geprueft) : '', beleg: p.beleg ? String(p.beleg) : '',
        familie: typeof p.familie === 'string' ? p.familie : '', gewicht: typeof p.gewicht === 'string' ? p.gewicht : '',
        eintraege: null, laden: null, teilLaden: {}
      };
    });
  };
  /* Eintrag aus einer Teil-Datei säubern (fehlende Felder vertragen) */
  R.eintrag = function (x, p, teil) {
    if (!x || typeof x !== 'object' || x.id == null) return null;
    var e = { id: String(x.id), n: String(x.n || x.id), w: String(x.w || ''), k: String(x.k || ''), p: p, teil: teil == null ? null : teil };
    if (typeof x.s === 'string') e.s = x.s;
    if (typeof x.vb === 'string') e.vb = x.vb;
    if (R.pfadOk(x.d)) e.d = x.d;
    if (typeof x.t === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(x.t)) e.t = x.t;
    if (+x.b) e.b = +x.b;
    if (+x.h) e.h = +x.h;
    if (typeof x.alt === 'string') e.alt = x.alt;
    if (typeof x.q === 'string' && x.q.trim()) e.q = x.q.trim();   // Quellenzeile des einzelnen Eintrags (z. B. Bioicons)
    return e;
  };
  /* Suchdatei: { teile:[…], eintraege:[[id,n,w,k,teilNummer]] } -> Einträge ohne Bilddaten (die kommen mit dem Teil).
     teilNummer zählt ab 0 (Stelle in «teile»). */
  R.ausIndex = function (roh, p) {
    var teile = (roh && Array.isArray(roh.teile) ? roh.teile : []).filter(R.pfadOk);
    var liste = (roh && Array.isArray(roh.eintraege) ? roh.eintraege : []).map(function (z) {
      if (!Array.isArray(z) || z[0] == null) return null;
      var nr = +z[4];
      return R.eintrag({ id: z[0], n: z[1], w: z[2], k: z[3] }, p, isFinite(nr) && nr >= 0 && nr < teile.length ? nr : null);
    }).filter(Boolean);
    return { teile: teile, eintraege: liste };
  };
  /* Quellenzeile eines Pakets (Feld «quelle» am Bild) */
  R.quelle = function (p, e) {
    return { text: (e && e.q) || p.nennung || (p.name + (p.lizenz ? ', ' + p.lizenz : '')), lizenz: p.lizenz || '', url: R.linkOk(p.quelle) ? p.quelle : '' };
  };
  /* Nachbesserung 1: Gewichte einer Paketfamilie (phosphor-bold, phosphor-regular …). In «Alle Sammlungen» bleibt je Familie
     nur das bevorzugte Gewicht; die anderen sind über die Wahl «Sammlung» erreichbar. Familie = Feld «familie», sonst die id vor dem
     ersten Bindestrich, aber nur, wenn der Rest ein Gewicht ist (so bleiben «eigene-icons» und «eigene-logo» beide sichtbar).
     -> { id: true } der in «Alle Sammlungen» ausgeblendeten Pakete */
  var GEWICHTE = ['regular', 'outline', 'outlined', 'linie', 'line', 'stroke', 'thin', 'light', 'bold', 'fill', 'filled', 'solid', 'duotone', 'sharp', 'rounded', 'twotone', 'mini', 'micro'];
  R.familien = function (pakete) {
    var gruppen = {}, folge = [];
    (pakete || []).forEach(function (p, i) {
      var fam = typeof p.familie === 'string' && p.familie ? p.familie : null, rest = '';
      var b = p.id.indexOf('-');
      if (b > 0) rest = p.id.slice(b + 1).toLowerCase();
      if (!fam && b > 0 && GEWICHTE.indexOf(rest) >= 0) fam = p.id.slice(0, b);
      if (!fam) return;
      if (!gruppen[fam]) { gruppen[fam] = []; folge.push(fam); }
      var r = GEWICHTE.indexOf(typeof p.gewicht === 'string' ? p.gewicht.toLowerCase() : rest);
      gruppen[fam].push({ id: p.id, rang: r < 0 ? 99 : r, i: i });
    });
    var weg = {};
    folge.forEach(function (f) {
      var g = gruppen[f]; if (g.length < 2) return;
      g.sort(function (a, b) { return a.rang - b.rang || a.i - b.i; });
      g.slice(1).forEach(function (x) { weg[x.id] = true; });
    });
    return weg;
  };
  /* Nachbesserung 2: Abschnitte ohne Suchwort.
     art 'fotos': je Lernsituation ein Abschnitt «LS 1.01» (n beginnt mit «LS x.xx» und k ist Titel-, Kachel- oder Themenbild),
       darin Titelbild, Kachelbild, Themenbilder in dieser Folge; danach die übrigen Kategorien.
     sonst: nach Kategorie k; mit opt.eigen(e) zuerst die eigenen Pakete (nur wenn es auch fremde gibt).
     Mehr als 12 Kategorien: die grössten zuerst. -> [{ id, titel, eintraege }] */
  var LS_FOLGE = ['Titelbilder', 'Kachelbilder', 'Themenbilder'];
  R.lsVon = function (e) {
    if (LS_FOLGE.indexOf(e.k) < 0) return null;
    var m = /^LS\s*(\d+)[.,](\d{1,2})/.exec(String(e.n || ''));
    return m ? 'LS ' + m[1] + '.' + (m[2].length === 1 ? '0' + m[2] : m[2]) : null;
  };
  R.abschnitte = function (liste, art, opt) {
    opt = opt || {};
    liste = liste || [];
    var nach = {}, folge = [], eigen = opt.eigen && liste.some(function (e) { return !opt.eigen(e); }) ? opt.eigen : null;
    liste.forEach(function (e) {
      var ls = art === 'fotos' ? R.lsVon(e) : null, id, titel, rang;
      if (ls) { id = 'ls:' + ls; titel = ls; rang = 0; }
      else if (eigen && eigen(e)) { id = 'e:' + e.p.id + ':' + (e.k || ''); titel = e.p.name + (e.k ? ' · ' + e.k : ''); rang = 1; }
      else { id = 'k:' + (e.k || ''); titel = e.k || 'Weitere'; rang = 2; }
      var a = nach[id];
      if (!a) { a = nach[id] = { id: id, titel: titel, rang: rang, eintraege: [], i: folge.length }; folge.push(a); }
      a.eintraege.push(e);
    });
    folge.forEach(function (a) {
      if (a.rang !== 0) return;
      a.eintraege = a.eintraege.map(function (e, i) { return { e: e, i: i, r: LS_FOLGE.indexOf(e.k) }; }).sort(function (x, y) { return x.r - y.r || x.i - y.i; }).map(function (x) { return x.e; });
    });
    var viele = folge.filter(function (a) { return a.rang === 2; }).length > 12;
    folge.sort(function (a, b) {
      if (a.rang !== b.rang) return a.rang - b.rang;
      if (a.rang === 0) return a.titel.localeCompare(b.titel, 'de', { numeric: true });
      if (a.rang === 2 && viele) return b.eintraege.length - a.eintraege.length || a.i - b.i;
      return a.i - b.i;
    });
    return folge.map(function (a) { return { id: a.id, titel: a.titel, eintraege: a.eintraege }; });
  };
  /* Zahl mit schmalem Leerzeichen ab 10 000 («40 030») */
  R.zahl = function (n) { n = Math.round(+n || 0); return n >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F') : String(n); };
  /* ColorBrewer: Art aus dem Gruppennamen; Kurzname ohne Klammer */
  R.brewerArt = function (name) { var m = /\b(sequenziell|divergierend|qualitativ)\b/i.exec(String(name || '')); return m ? m[1].toLowerCase() : null; };
  R.kurzName = function (name) { var t = String(name || '').replace(/\s*\(.*\)\s*$/, ''); return t || String(name || ''); };
  /* Zuletzt benutzt: höchstens 10, neueste zuerst */
  R.merkeBenutzt = function (sp, reiter, schluessel) {
    sp = R.leer(sp);
    var z = sp.zuletzt[reiter] && typeof sp.zuletzt[reiter] === 'object' ? sp.zuletzt[reiter] : (sp.zuletzt[reiter] = {});
    var l = Array.isArray(z.benutzt) ? z.benutzt.filter(function (x) { return x !== schluessel; }) : [];
    l.unshift(schluessel); z.benutzt = l.slice(0, 10);
    return sp;
  };
  M._rein = R;

  /* ======================================================================
     Speicher (Nutzung, letzte Werte je Reiter): erst beim ersten Gebrauch gelesen
     ====================================================================== */
  var sp = null;
  function speicher() {
    if (!sp) sp = R.leer(LW.ablage && LW.ablage.gemerkt ? LW.ablage.gemerkt(SPEICHER, null) : null);
    return sp;
  }
  function merke() { if (LW.ablage && LW.ablage.merke) LW.ablage.merke(SPEICHER, speicher()); }
  M.gezaehlt = function (reiter, schluessel) {
    if (!reiter || schluessel == null) return;
    R.zaehle(speicher(), String(reiter), String(schluessel)); R.merkeBenutzt(speicher(), String(reiter), String(schluessel)); merke();
  };
  /* Einstellungen (Nachbesserung 1): LW.material.einstellung(name) liest, (name, wert) setzt. Gemerkt in lw1-ui:material.einstellungen.
     Nachbesserung 3: Die Quellenzeile ist weg (fest: keine Bildbeschriftung); zurzeit gibt es keine Einstellung. */
  var VORGABEN = {};
  M.einstellung = function (name, wert) {
    var e = speicher().einstellungen;
    if (!e || typeof e !== 'object') e = speicher().einstellungen = {};
    if (wert === undefined) return e.hasOwnProperty(name) ? e[name] : VORGABEN[name];
    e[name] = typeof VORGABEN[name] === 'boolean' ? !!wert : wert; merke();
    return e[name];
  };
  function zuletzt(reiter) { var z = speicher().zuletzt; return z[reiter] && typeof z[reiter] === 'object' ? z[reiter] : (z[reiter] = {}); }
  function merkeZuletzt(reiter, werte) { var z = zuletzt(reiter); Object.keys(werte).forEach(function (k) { z[k] = werte[k]; }); merke(); }

  /* ======================================================================
     Laden (fetch auf eigene Nebendateien, im Speicher gehalten)
     ====================================================================== */
  var json = {};
  function fehler(text, code) { var e = new Error(text); e.code = code; return e; }
  function hole(url, wie) {
    return fetch(url).then(function (r) {
      if (r.status === 404) throw fehler('Die Datei mit dem Material fehlt.', 'fehlt');
      if (!r.ok) throw fehler('Die Datei mit dem Material liess sich nicht laden.', 'http');
      return wie === 'text' ? r.text() : wie === 'blob' ? r.blob() : r.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw fehler('Die Datei mit dem Material ist beschädigt.', 'json'); }
      });
    }, function (e) {
      console.error('Material', url, e);
      throw fehler('Die Datei mit dem Material liess sich nicht laden.', 'netz');
    });
  }
  function holeJson(url) {
    if (!json[url]) json[url] = hole(url).catch(function (e) { delete json[url]; throw e; });
    return json[url];
  }
  /* wie holeJson, aber ein Fehlen ist kein Fehler: -> { daten } | { fehlt: true } | { fehler } */
  function versuche(url) {
    return holeJson(url).then(function (d) { return { daten: d }; }, function (e) { return e && e.code === 'fehlt' ? { fehlt: true } : { fehler: e }; });
  }

  var verz = null;            // Promise<{ pakete, fehlt }>
  function verzeichnis() {
    if (!verz) verz = holeJson('material/verzeichnis.json').then(function (roh) { return { pakete: R.pakete(roh), fehlt: false }; }, function (e) {
      if (e && e.code === 'fehlt') return { pakete: [], fehlt: true };   // noch keine Pakete: kein Fehler, nur leer
      verz = null; throw e;
    });
    return verz;
  }
  var wbLaden = null, wb = null;
  function woerterbuch() {
    if (wb) return Promise.resolve(wb);
    if (!wbLaden) wbLaden = holeJson('material/woerter-de-en.json').then(function (roh) { wb = R.woerterbuch(roh); return wb; }, function () { wb = {}; return wb; });
    return wbLaden;
  }
  /* Ein Paket laden: mit Suchdatei nur diese, sonst alle Teile. -> Promise<[eintraege]> */
  function ladePaket(p) {
    if (p.eintraege) return Promise.resolve(p.eintraege);
    if (p.laden) return p.laden;
    var weg;
    if (p.index) {
      weg = holeJson(p.index).then(function (roh) {
        var x = R.ausIndex(roh, p);
        p.indexTeile = x.teile; p.nachId = {};
        x.eintraege.forEach(function (e) { p.nachId[e.id] = e; });
        return x.eintraege;
      });
    } else {
      weg = Promise.all(p.teile.map(function (t, nr) { return holeJson(t.datei).then(function (roh) { return { nr: nr, roh: roh }; }); })).then(function (alle) {
        var liste = [];
        p.nachId = {};
        alle.forEach(function (a) {
          ((a.roh && a.roh.eintraege) || []).forEach(function (x) { var e = R.eintrag(x, p, null); if (e && !p.nachId[e.id]) { p.nachId[e.id] = e; liste.push(e); } });
          json[p.teile[a.nr].datei] = null; delete json[p.teile[a.nr].datei];   // die Daten stecken jetzt in den Einträgen
        });
        return liste;
      });
    }
    p.laden = weg.then(function (liste) { p.eintraege = liste; p.laden = null; return liste; }, function (e) { p.laden = null; throw e; });
    return p.laden;
  }
  /* Bilddaten eines Eintrags aus einem Teil nachladen (Pakete mit Suchdatei) */
  function hatDaten(e) { return !!(e.s || e.d || e.t); }
  function ladeDaten(e) {
    if (hatDaten(e) || e.teil == null || !e.p.indexTeile) return Promise.resolve(e);
    var p = e.p, nr = e.teil, datei = p.indexTeile[nr];
    if (!p.teilLaden[nr]) {
      p.teilLaden[nr] = holeJson(datei).then(function (roh) {
        ((roh && roh.eintraege) || []).forEach(function (x) {
          var n = R.eintrag(x, p, nr), alt = n && p.nachId[n.id];
          if (!alt) return;
          ['s', 'vb', 'd', 't', 'b', 'h', 'alt', 'q'].forEach(function (k) { if (n[k] != null) alt[k] = n[k]; });
        });
        delete json[datei];
      }, function (e2) { delete p.teilLaden[nr]; throw e2; });
    }
    return p.teilLaden[nr].then(function () { return e; });
  }
  function paketeVon(reiter) { return verzeichnis().then(function (v) { return v.pakete.filter(function (p) { return p.reiter === reiter; }); }); }

  /* ======================================================================
     Bilder: SVG als Daten-URL, PNG über die Leinwand
     ====================================================================== */
  function farbbar(e) { var a = e.p && e.p.art; return a === 'linie' || a === 'flaeche' || a === 'kachel'; }
  function svgText(e, farbe, b, h) {
    var vb = e.vb || e.p.vb || '0 0 24 24', f = farbbar(e) ? (R.hexOk(farbe) || '#000000') : null;
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="' + LW.esc(vb) + '" width="' + b + '" height="' + h + '"' +
      (f ? ' color="' + f + '" style="color:' + f + '"' : '') + (e.p.wurzel ? ' ' + e.p.wurzel : '') + '>' + (e.s || '') + '</svg>';
  }
  /* Muster: die Kachel wiederholt sich auf einer Fläche b x h; je Kachel «zelle» Bildpunkte */
  function musterText(e, farbe, b, h, zelle) {
    var z = R.vb(e.vb || e.p.vb), f = R.hexOk(farbe) || '#000000', s = zelle / Math.max(z[2], z[3]);
    var tb = z[2] * s, th = z[3] * s;
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + b + '" height="' + h + '" viewBox="0 0 ' + b + ' ' + h + '" color="' + f + '" style="color:' + f + '">' +
      '<defs><pattern id="m" patternUnits="userSpaceOnUse" width="' + tb + '" height="' + th + '">' +
      '<svg viewBox="' + z.join(' ') + '" width="' + tb + '" height="' + th + '"' + (e.p.wurzel ? ' ' + e.p.wurzel : '') + '>' + (e.s || '') + '</svg>' +
      '</pattern></defs><rect width="' + b + '" height="' + h + '" fill="url(#m)"/></svg>';
  }
  function datenUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  function vorschauUrl(e, farbe, px) {
    if (e.p.art === 'kachel') return datenUrl(musterText(e, farbe, px, px, Math.max(12, Math.round(px / 3))));
    var m = R.masse(e.vb || e.p.vb, px);
    return datenUrl(svgText(e, farbe, m.b, m.h));
  }
  function ladeBild(url) {
    return new Promise(function (ok, nein) {
      var img = new Image();
      img.onload = function () { ok(img); };
      img.onerror = function () { nein(fehler('Das Bild liess sich nicht zeichnen.', 'bild')); };
      img.src = url;
    });
  }
  function pngAus(svg, b, h) {
    return ladeBild(datenUrl(svg)).then(function (img) {
      var c = document.createElement('canvas'); c.width = b; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, b, h);   // durchsichtig: kein Hintergrund
      return new Promise(function (ok, nein) {
        if (c.toBlob) c.toBlob(function (bl) { if (bl) ok(bl); else nein(fehler('Das Bild liess sich nicht erstellen.', 'bild')); }, 'image/png');
        else { var du = c.toDataURL('image/png'); ok(new Blob([LW.medien.bytesAusB64(du.slice(du.indexOf(',') + 1))], { type: 'image/png' })); }
      });
    });
  }
  /* -> Promise<{ blob, name }> */
  function bildDatei(e, farbe, reiter) {
    return ladeDaten(e).then(function () {
      var name = String(e.n || e.id).replace(/[\\\/:*?"<>|]+/g, ' ').trim() || 'material';
      if (e.d) return hole(e.d, 'blob').then(function (blob) { return { blob: blob, name: name + (/\.(\w+)$/.exec(e.d) ? /\.(\w+)$/.exec(e.d)[0] : '') }; });
      if (!e.s) throw fehler('Zu diesem Eintrag fehlen die Bilddaten.', 'daten');
      if (e.p.art === 'kachel') return pngAus(musterText(e, farbe, 2400, 1600, 160), 2400, 1600).then(function (blob) { return { blob: blob, name: name + '.png' }; });
      var m = R.masse(e.vb || e.p.vb, (REITER_VON[reiter] && REITER_VON[reiter].kante) || 1024);
      return pngAus(svgText(e, farbe, m.b, m.h), m.b, m.h).then(function (blob) { return { blob: blob, name: name + '.png' }; });
    });
  }

  /* ======================================================================
     Einfügen
     ====================================================================== */
  function sperre() { return LW.gesperrt ? LW.gesperrt() : (LW.zustand.doc ? false : 'Öffne zuerst ein Dokument.'); }
  function istPraesentation() { var d = LW.zustand.doc; return !!(d && d.art === 'praesentation'); }
  function textFarbe() { return R.hexOk(LW.farbe ? LW.farbe(LW.zustand.doc, '@text', '#2C100E') : '#2C100E') || '#2C100E'; }
  function standardMm(reiter) { var r = REITER_VON[reiter], mm = (r && r.mm) || 40; return istPraesentation() ? Math.round(mm * 1.5) : mm; }
  /* Werte für ein Einfügen ohne Fenster (Schwebe-Auswahl): zuletzt gewählt, sonst Vorgaben */
  function standardWahl(reiter) {
    var z = zuletzt(reiter);
    return { farbe: R.hexOk(z.farbe) || textFarbe(), mm: +z.mm > 0 ? +z.mm : standardMm(reiter), ort: z.ort === 'frei' || z.ort === 'text' ? z.ort : (istPraesentation() ? 'frei' : 'text') };
  }
  function rund(z) { return Math.round(z * 10) / 10; }
  function setzeFelder(obj, e, wahl, imText) {
    obj.alt = e.alt || e.n || '';
    obj.dekorativ = false;
    obj.material = { v: 1, paket: e.p.id, id: e.id, farbe: farbbar(e) ? (R.hexOk(wahl.farbe) || null) : null };
    obj.quelle = R.quelle(e.p, e);   // still gespeichert, nirgends angezeigt (Nachbesserung 3); keine Bildbeschriftung
  }
  /* Bild-Material einfügen. -> Promise<id | false> */
  function fuegePaketEin(e, wahl, reiter) {
    var g = sperre(); if (g) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    var frei = wahl.ort === 'frei' && LW.bilder && LW.bilder.freiEinfuegen;
    var O = LW.objekte;
    return bildDatei(e, wahl.farbe, reiter).then(function (dat) {
      if (frei) {
        return LW.bilder.freiEinfuegen(dat.blob, dat.name).then(function (rid) {
          if (!rid) return false;
          var f = O.finde(rid);
          LW.aendern('Material einfügen', function (doc) {
            var x = O.finde(rid, doc); if (!x) return;
            var r = x.rahmen, v = r.b ? r.h / r.b : 1, fb = doc.format.b, fh = doc.format.h;
            var nb = Math.max(2, Math.min(+wahl.mm || r.b, fb)), nh = nb * v;
            if (nh > fh) { nh = fh; nb = nh / v; }
            var cx = r.x + r.b / 2, cy = r.y + r.h / 2;
            r.b = rund(nb); r.h = rund(nh);
            r.x = rund(Math.max(0, Math.min(fb - r.b, cx - r.b / 2))); r.y = rund(Math.max(0, Math.min(fh - r.h, cy - r.h / 2)));
            setzeFelder(r, e, wahl, false);
          }, { anhaengen: true, ausSync: true, seiten: f ? [f.seite.id] : undefined });
          if (O.waehle) O.waehle([rid]);   // Griffe in der neuen Grösse
          return rid;
        });
      }
      return LW.medien.fuegeEin(dat.blob, dat.name).then(function (bid) {
        if (!bid) return false;
        var f = LW.block(bid);
        LW.aendern('Material einfügen', function () {
          var x = LW.block(bid); if (!x) return;
          x.block.b = rund(Math.max(5, Math.min(+wahl.mm || x.block.b, x.rahmen.b)));
          setzeFelder(x.block, e, wahl, true);
        }, { anhaengen: true, ausSync: true, seiten: f ? [f.seite.id] : undefined });
        return bid;
      });
    }).then(function (id) {
      if (!id) return false;
      M.gezaehlt(reiter, e.p.id + '/' + e.id);
      if (!frei) ui.toast('«' + e.n + '» eingefügt.', 'ok');   // frei: LW.bilder.freiEinfuegen meldet selbst (sonst zwei Meldungen)
      return id;
    }, function (err) { ui.fehler('«' + e.n + '» liess sich nicht einfügen', err); return false; });
  }
  /* Eintrag eines Anbieters einfügen */
  function fuegeAnbieterEin(reiter, id) {
    var def = anbieter[reiter]; if (!def) return Promise.resolve(false);
    var r;
    try { r = def.einfuegen(id); } catch (e) { ui.fehler('Das liess sich nicht einfügen', e); return Promise.resolve(false); }
    return Promise.resolve(r).then(function (x) { if (x !== false) M.gezaehlt(reiter, id); return x; }, function (e) { ui.fehler('Das liess sich nicht einfügen', e); return false; });
  }
  /* Farbe anwenden: gewählte Form -> Füllung (Linie -> Linienfarbe); markierter Text -> Schriftfarbe. Immer: Hex-Wert kopieren. */
  function kopiere(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    } catch (e) { /* gesperrt */ }
    return Promise.resolve(false);
  }
  var letzteFarbe = { hex: null, zeit: 0 };
  function wendeFarbeAn(c, gemerkt) {
    var hex = R.hexOk(c.hex); if (!hex) return;
    if (letzteFarbe.hex === hex && Date.now() - letzteFarbe.zeit < 400) return;   // Doppelklick: nur einmal
    letzteFarbe = { hex: hex, zeit: Date.now() };
    var O = LW.objekte, F = LW.formen, was = null, g = sperre();
    var formen = !g && O && O.gewaehlteRahmen ? O.gewaehlteRahmen().filter(function (r) { return r.typ === 'form'; }) : [];
    if (formen.length) {
      var ids = formen.map(function (r) { return r.id; });
      if (O.aendere('Farbe der Form', function (liste) {
        liste.forEach(function (r) { if (r.typ !== 'form') return; if (F && F.istLinie && F.istLinie(r.form)) r.linie = hex; else r.fuellung = hex; });
      }, ids)) was = formen.length === 1 ? 'auf die Form angewendet' : 'auf ' + formen.length + ' Formen angewendet';
    } else if (!g && LW.befehle['text.farbe']) {
      if (LW.befehlAktiv('text.farbe') !== true && gemerkt && LW.editor.setzeAuswahl) LW.editor.setzeAuswahl(gemerkt);
      if (LW.befehlAktiv('text.farbe') === true && LW.fuehreAus('text.farbe', hex) !== false) was = 'auf den markierten Text angewendet';
    }
    M.gezaehlt('farben', hex);
    kopiere(hex).then(function (kopiert) {
      var name = c.n && c.n !== hex ? '«' + c.n + '» (' + hex + ')' : hex;
      var tipp = g ? '' : ' Markiere Text oder wähle eine Form, dann färbt ein Klick sie ein.';
      if (was) ui.toast('Farbe ' + name + ' ' + was + (kopiert ? ' und kopiert.' : '.'), 'ok');
      else if (kopiert) ui.toast('Farbe ' + name + ' kopiert.' + tipp, 'ok');
      else ui.toast('Farbe ' + name + ': Der Browser hat das Kopieren nicht erlaubt.' + tipp, 'hinweis');
    });
  }

  /* ======================================================================
     Anbieter (Formen, Schaubilder, Diagramme)
     ====================================================================== */
  var anbieter = {};
  M.anbieter = function (reiter, def) {
    if (!REITER_VON[reiter] || !def || typeof def.liste !== 'function' || typeof def.einfuegen !== 'function') { console.error('LW.material.anbieter: ungültig', reiter); return false; }
    anbieter[reiter] = def;
    if (fenster) fenster.neuAufbauen();
    return true;
  };
  function anbieterListe(reiter) {
    var def = anbieter[reiter]; if (!def) return [];
    if (def._liste) return def._liste;
    var roh = [];
    try { roh = def.liste() || []; } catch (e) { console.error('Material: Liste von ' + reiter, e); roh = []; }
    def._liste = roh.filter(function (x) { return x && x.id != null; }).map(function (x) {
      return { id: String(x.id), n: String(x.name || x.id), k: String(x.gruppe || ''), w: Array.isArray(x.woerter) ? x.woerter.join(' ') : String(x.woerter || ''), anb: reiter };
    });
    setTimeout(function () { def._liste = null; }, 0);   // nur für diesen Durchgang zwischenspeichern (die Liste kann sich ändern)
    return def._liste;
  }
  function anbieterBild(reiter, id, px) {
    var def = anbieter[reiter];
    if (!def || typeof def.vorschau !== 'function') return Promise.resolve(null);
    try { return Promise.resolve(def.vorschau(id, px)); } catch (e) { return Promise.reject(e); }
  }

  /* ======================================================================
     Farben und Web (eigene kleine Dateien)
     ====================================================================== */
  var farbenDaten = null;   // { paletten: [{ id, name, … }], farben: [eintrag] }
  function farbenLaden() {
    if (farbenDaten) return Promise.resolve(farbenDaten);
    return holeJson('material/farben.json').then(function (roh) {
      var pal = (roh && Array.isArray(roh.paletten) ? roh.paletten : []).filter(function (p) { return p && p.id; });
      var farben = [];
      pal = pal.map(function (p) {
        var q = { id: String(p.id), name: String(p.name || p.id), quelle: typeof p.quelle === 'string' ? p.quelle : '', lizenz: p.lizenz ? String(p.lizenz) : '', nennung: typeof p.nennung === 'string' ? p.nennung : null, anzahl: 0 };
        q.gruppen = [];
        (Array.isArray(p.gruppen) ? p.gruppen : []).forEach(function (g) {
          var gr = { name: String((g && g.name) || ''), farben: [] };
          (g && Array.isArray(g.farben) ? g.farben : []).forEach(function (f) {
            var hex = f && R.hexOk(f.hex); if (!hex) return;
            q.anzahl += 1;
            var c = { id: q.id + '/' + hex + '/' + farben.length, hex: hex, n: String(f.name || hex), k: gr.name, w: q.name + ' ' + hex, pal: q, gruppe: gr.name };
            farben.push(c); gr.farben.push(c);
          });
          if (gr.farben.length) q.gruppen.push(gr);
        });
        return q;
      });
      farbenDaten = { paletten: pal, farben: farben };
      return farbenDaten;
    });
  }
  var webDaten = null;
  function webLaden() {
    if (webDaten) return Promise.resolve(webDaten);
    return holeJson('material/web.json').then(function (roh) {
      webDaten = (roh && Array.isArray(roh.plattformen) ? roh.plattformen : []).filter(function (p) { return p && p.id && (R.linkOk(p.suche) || R.linkOk(p.start)); }).map(function (p) {
        return { id: String(p.id), name: String(p.name || p.id), art: String(p.art || ''), suche: R.linkOk(p.suche) ? p.suche : '', start: R.linkOk(p.start) ? p.start : '',
          lizenz: p.lizenz ? String(p.lizenz) : '', hinweis: p.hinweis ? String(p.hinweis) : '', stufe: p.stufe === 'frei' ? 'frei' : 'pruefen' };
      });
      return webDaten;
    });
  }
  /* Namen der Arten in web.json (Filter im Reiter «Im Web suchen»), damit keine Roh-Ids erscheinen */
  var WEB_ARTEN = { fotos: 'Fotos', grafiken: 'Grafiken', icons: 'Icons', illustrationen: 'Illustrationen', diagramme: 'Diagramme', karten: 'Karten', ton: 'Musik und Klänge' };
  /* Tipp einer Plattform ohne Sätze zu Lizenz, Rechten und Quellen (Nachbesserung 3): übrig bleiben Such-Tipps */
  var LIZENZ_WORT = /lizenz|recht|urheber|quelle|namensnennung|credit|bildnachweis|\bcc\s?(0|by)|gemeinfrei|public domain|open access|kommerziell|nutzungsbedingung|rights|einstufung|geschützt|©/i;
  function webTipp(t) {
    var teile = String(t || '').replace(/([.;])\s+/g, '$1\n').split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s && !LIZENZ_WORT.test(s); });
    var s = teile.join(' ').replace(/;$/, '.').replace(/;\s/g, '. ');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }
  function webLink(p, q) {
    q = String(q || '').trim();
    var u = q && p.suche ? p.suche.split('{q}').join(encodeURIComponent(q)) : (p.start || p.suche.split('{q}').join(''));
    return R.linkOk(u) ? u : null;
  }

  /* ======================================================================
     Welche Reiter haben Inhalt? (nach dem ersten Laden bekannt)
     ====================================================================== */
  var grund = null;   // { pakete, fehlt, fehler, farben: {daten|fehlt|fehler}, web: {…} }
  function ladeGrund(neu) {
    if (grund && !neu) return Promise.resolve(grund);
    if (neu) { verz = null; }
    return Promise.all([verzeichnis().then(function (v) { return v; }, function (e) { return { pakete: [], fehler: e }; }), versuche('material/farben.json'), versuche('material/web.json')]).then(function (x) {
      grund = { pakete: x[0].pakete, fehlt: !!x[0].fehlt, fehler: x[0].fehler || null, farben: x[1], web: x[2] };
      return grund;
    });
  }
  function hatInhalt(r) {
    if (r.art === 'anbieter') return !!anbieter[r.id];
    if (!grund) return false;
    if (r.art === 'farben') return !grund.farben.fehlt;
    if (r.art === 'web') return !grund.web.fehlt;
    return !!grund.fehler || grund.pakete.some(function (p) { return p.reiter === r.id; });
  }

  /* ======================================================================
     Kacheln (Raster im Fenster und Schwebe-Auswahl)
     ====================================================================== */
  function eintragName(e) {
    if (e.hex) return e.n + ', ' + e.hex + ', ' + e.pal.name;
    if (e.anb) return e.n + (e.k ? ', ' + e.k : '');
    return e.n + ', ' + e.p.name;
  }
  function eintragSchluessel(e) { return e.hex ? e.hex : e.anb ? e.id : e.p.id + '/' + e.id; }
  /* Bildinhalt einer Kachel. -> Promise<Element> */
  function kachelBild(e, px, farbe) {
    if (e.hex) return Promise.resolve(el('span', { class: 'lw-mat-farbfeld', 'aria-hidden': 'true', style: { backgroundColor: e.hex } }));
    if (e.anb) return anbieterBild(e.anb, e.id, px).then(function (x) {
      if (!x || !x.nodeType) return el('span', { class: 'lw-mat-ersatz', 'aria-hidden': 'true', text: e.n.slice(0, 2) });
      var h = el('span', { class: 'lw-mat-papier lw-hell', 'aria-hidden': 'true' }, x); return h;
    });
    return ladeDaten(e).then(function () {
      var src = e.t || (e.s ? vorschauUrl(e, farbe, px * 2) : null);
      if (!src) return el('span', { class: 'lw-mat-ersatz', 'aria-hidden': 'true', text: '?' });
      var img = el('img', { alt: '', draggable: 'false', decoding: 'async', src: src });
      img.addEventListener('error', function () { img.hidden = true; });   // kaputter Eintrag (D): leere Kachel, keine Meldung
      return el('span', { class: 'lw-mat-papier lw-hell' + (e.t || e.d ? ' lw-mat-papier--foto' : ''), 'aria-hidden': 'true' }, img);
    });
  }
  function fuelleKachel(b, farbe) {
    if (b.lwGefuellt) return;
    b.lwGefuellt = true;
    var e = b.lwEintrag, px = b.lwPx || (b.classList.contains('lw-mat-kachel--klein') ? 72 : 96);
    kachelBild(e, px, farbe).then(function (inhalt) {
      var alt = b.querySelector('.lw-mat-leer'); if (alt) alt.remove();
      b.insertBefore(inhalt, b.firstChild); b.classList.remove('lw-mat-kachel--laedt');
    }, function (err) {
      console.error('Material: Vorschau', err);
      b.classList.remove('lw-mat-kachel--laedt'); b.classList.add('lw-mat-kachel--fehlt');
      b.lwGefuellt = false;
    });
  }
  function neueKachel(e, klein) {
    var foto = !!(e.p && e.p.art === 'bild');   // Fotos im echten Format (Fläche 4 : 3, Bild ganz sichtbar)
    var b = el('button', { type: 'button', class: 'lw-mat-kachel lw-mat-kachel--laedt' + (klein ? ' lw-mat-kachel--klein' : '') + (foto ? ' lw-mat-kachel--foto' : ''), 'aria-label': eintragName(e), tabindex: '-1' },
      [el('span', { class: 'lw-mat-leer', 'aria-hidden': 'true' }), klein ? null : el('span', { class: 'lw-mat-kachel-name', 'aria-hidden': 'true', text: e.n })]);
    b.lwEintrag = e;
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });   // Auswahl im Text behalten (Schwebe-Auswahl)
    return b;
  }
  /* Pfeiltasten in einem Raster aus Knöpfen. beiEnter(knopf) */
  function rasterTasten(raster, beiEnter) {
    raster.addEventListener('keydown', function (ev) {
      var ks = Array.prototype.slice.call(raster.querySelectorAll('.lw-mat-kachel')), i = ks.indexOf(document.activeElement);
      if (i < 0) return;
      var sp0 = ks[0].getBoundingClientRect().top, spalten = 1;
      while (spalten < ks.length && Math.abs(ks[spalten].getBoundingClientRect().top - sp0) < 2) spalten++;
      var z = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + spalten, ArrowUp: i - spalten, Home: 0, End: ks.length - 1 }[ev.key];
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); beiEnter(ks[i]); return; }
      if (z == null) return;
      ev.preventDefault();
      z = Math.max(0, Math.min(ks.length - 1, z));
      ks[i].setAttribute('tabindex', '-1'); ks[z].setAttribute('tabindex', '0'); ks[z].focus();
    });
  }

  /* ======================================================================
     Schwebe-Auswahl: 10 häufig genutzte Dinge unter einem Knopf
     ====================================================================== */
  var schwebe = null;   // { el, anker, reiter, zu }
  function schwebeZu(fokusZurueck) {
    if (!schwebe) return;
    var s = schwebe; schwebe = null;
    clearTimeout(s.zu);
    document.removeEventListener('mousedown', s.daneben, true);
    window.removeEventListener('resize', s.weg); window.removeEventListener('blur', s.weg);
    var drin = s.el.contains(document.activeElement);
    s.el.remove();
    if (s.anker && s.anker.getAttribute('aria-expanded') === 'true') s.anker.setAttribute('aria-expanded', 'false');
    if ((fokusZurueck || drin) && s.anker && document.body.contains(s.anker)) { try { s.anker.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
  }
  M.schwebeZu = schwebeZu;
  /* Maus hat den Knopf verlassen: nach 250 ms zu, ausser sie ist auf der Auswahl oder wieder auf dem Knopf */
  M.schwebeWeg = function (anker) {
    if (!schwebe || (anker && schwebe.anker !== anker)) return;
    clearTimeout(schwebe.zu);
    var s = schwebe;
    s.zu = setTimeout(function () { if (schwebe === s && !s.el.matches(':hover') && !(s.anker && s.anker.matches(':hover')) && !s.el.contains(document.activeElement)) schwebeZu(false); }, SCHWEBE_LOS);
  };
  /* Die 10 Einträge der Schwebe-Auswahl: zuerst die meistgenutzten, dann Vorgaben. -> Promise<[eintrag]> */
  function haeufige(reiter) {
    var r = REITER_VON[reiter], oben = R.haeufigste(speicher(), reiter, 10);
    if (r.art === 'anbieter') {
      var liste = anbieterListe(reiter), nach = {};
      liste.forEach(function (e) { nach[e.id] = e; });
      var vorgabe = (anbieter[reiter] && Array.isArray(anbieter[reiter].haeufig) ? anbieter[reiter].haeufig : []).map(String);
      return Promise.resolve(mische(oben.concat(vorgabe).map(function (id) { return nach[id]; }), liste));
    }
    if (r.art === 'farben') return farbenLaden().then(function (d) {
      var nachHex = {}; d.farben.forEach(function (f) { if (!nachHex[f.hex]) nachHex[f.hex] = f; });
      return mische(oben.map(function (h) { return nachHex[h]; }), d.farben);
    });
    if (r.art === 'web') return webLaden().then(function (p) { return p.slice(0, 10); });
    return paketeVon(reiter).then(function (pakete) {
      if (!pakete.length) return [];
      var nachId = {}; pakete.forEach(function (p) { nachId[p.id] = p; });
      var noetig = {};
      oben.forEach(function (s) { var p = nachId[s.split('/')[0]]; if (p) noetig[p.id] = p; });
      noetig[pakete[0].id] = pakete[0];
      return Promise.all(Object.keys(noetig).map(function (id) { return ladePaket(noetig[id]).catch(function () { return []; }); })).then(function () {
        var gez = oben.map(function (s) { var i = s.indexOf('/'), p = nachId[s.slice(0, i)]; return p && p.nachId ? p.nachId[s.slice(i + 1)] : null; });
        return mische(gez, pakete[0].eintraege || []);
      });
    });
  }
  function mische(erste, rest) {
    var aus = [], da = {};
    erste.concat(rest).forEach(function (e) { if (aus.length < 10 && e && !da[eintragSchluessel(e)]) { da[eintragSchluessel(e)] = 1; aus.push(e); } });
    return aus;
  }
  function schwebeEinfuegen(reiter, e) {
    schwebeZu(false);
    if (e.hex) { wendeFarbeAn(e, null); return; }
    if (e.anb) { fuegeAnbieterEin(reiter, e.id); return; }
    fuegePaketEin(e, standardWahl(reiter), reiter);
  }
  /* Beim ersten Darüberfahren schon laden (vor den 200 ms Wartezeit), damit die Kacheln schneller da sind. Lädt nur, was die
     Schwebe-Auswahl ohnehin braucht, und nur einmal (alles bleibt im Speicher). */
  M.vorbereiten = function (reiter) {
    if (!REITER_VON[reiter]) return;
    try { haeufige(reiter).then(null, function () { /* Fehler zeigt die Schwebe-Auswahl */ }); } catch (e) { /* egal */ }
  };
  M.schwebe = function (anker, reiter, opt) {
    opt = opt || {};
    var r = REITER_VON[reiter];
    if (!r || !anker || !document.body.contains(anker)) return null;
    if (schwebe && schwebe.anker === anker && schwebe.reiter === reiter) {
      clearTimeout(schwebe.zu);
      if (opt.tastatur) { var k0 = schwebe.el.querySelector('.lw-mat-kachel:not(.lw-mat-platzhalter), a, button'); if (k0) k0.focus(); }
      return schwebe.el;
    }
    schwebeZu(false);
    if (ui.dialogOffen && ui.dialogOffen()) return null;
    var titelId = LW.neueId('mat-sw');
    var raster = el('div', { class: 'lw-mat-schwebe-raster', role: 'group', 'aria-labelledby': titelId });
    var lebt = el('p', { class: 'lw-laedt lw-mat-schwebe-status', role: 'status' });   // sichtbar, solange es lädt (Nachbesserung 1)
    var alle = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-knopf--klein lw-mat-schwebe-alle', text: r.art === 'web' ? 'Im Web suchen …' : 'Alle ' + r.name + ' zeigen …' });
    alle.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    alle.addEventListener('click', function () { schwebeZu(false); M.zeige(reiter); });
    var box = el('div', { class: 'lw-mat-schwebe lw-glas lw-glas--vorn', role: 'dialog', 'aria-labelledby': titelId, data: { reiter: reiter } }, [
      el('div', { class: 'lw-mat-schwebe-kopf', id: titelId, text: r.art === 'web' ? 'Im Web suchen' : r.name + ': häufig genutzt' }),
      raster, lebt, el('div', { class: 'lw-mat-schwebe-fuss' }, alle)]);
    var g = sperre();
    if (g && r.art !== 'farben' && r.art !== 'web') raster.parentNode.insertBefore(el('p', { class: 'lw-mat-schwebe-grund', text: g }), raster);
    for (var i = 0; i < 10; i++) raster.appendChild(el('span', { class: 'lw-mat-kachel lw-mat-kachel--klein lw-mat-platzhalter lw-laedt', 'aria-hidden': 'true' }));
    lebt.textContent = 'Lädt …';
    var lage = document.getElementById('lw-menues') || document.body;
    lage.appendChild(box);
    /* Lage (Nachbesserung 3): seite 'rechts' (Werkzeugleiste links): rechts neben dem Anker, oben bündig, nie über der Leiste;
       sonst unter dem Anker. Immer ganz im Fenster: passt es unten nicht, rückt die Auswahl nach oben. Nach dem Laden der
       Kacheln ändert sich die Grösse, darum wird nochmals gesetzt. */
    function platziere() {
      if (!document.body.contains(box)) return;
      var ra = anker.getBoundingClientRect(), rb = box.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, x, y;
      if (opt.seite === 'rechts') {
        var leiste = anker.closest ? anker.closest('[role="toolbar"]') : null, rechts = leiste ? Math.max(ra.right, leiste.getBoundingClientRect().right) : ra.right;
        x = rechts + 6; y = ra.top;
        if (x + rb.width > vw - 8) x = Math.max(8, vw - rb.width - 8);
      } else { x = Math.min(ra.left, vw - rb.width - 8); y = ra.bottom + 6; }
      y = Math.min(y, vh - rb.height - 8);
      box.style.left = Math.round(Math.max(8, x)) + 'px';
      box.style.top = Math.round(Math.max(8, y)) + 'px';
    }
    box.classList.toggle('lw-mat-schwebe--rechts', opt.seite === 'rechts');
    platziere();
    anker.setAttribute('aria-expanded', 'true');   // so schweigt auch das Namensschild des Knopfs (05-glas.css)
    var s = schwebe = { el: box, anker: anker, reiter: reiter, zu: null };
    s.weg = function () { schwebeZu(false); };
    s.daneben = function (ev) { if (!box.contains(ev.target) && !anker.contains(ev.target)) schwebeZu(false); };
    document.addEventListener('mousedown', s.daneben, true);
    window.addEventListener('resize', s.weg); window.addEventListener('blur', s.weg);
    box.addEventListener('mouseenter', function () { clearTimeout(s.zu); });
    box.addEventListener('mouseleave', function () { M.schwebeWeg(anker); });
    box.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); schwebeZu(true); }
      else if (ev.key === 'Tab') {   // Tab bleibt in der Auswahl (Esc schliesst)
        var fk = Array.prototype.filter.call(box.querySelectorAll('button, a[href]'), function (x) { return !x.hidden && x.getClientRects().length; }), i0 = fk.indexOf(document.activeElement);
        if (!fk.length) return;
        ev.preventDefault();
        fk[ev.shiftKey ? (i0 <= 0 ? fk.length - 1 : i0 - 1) : (i0 + 1) % fk.length].focus();
      }
    });
    function fokusErste() { var k = raster.querySelector('.lw-mat-kachel:not(.lw-mat-platzhalter), a') || alle; k.focus(); }
    rasterTasten(raster, function (b) { b.click(); });
    haeufige(reiter).then(function (liste) {
      if (schwebe !== s) return;
      raster.textContent = ''; lebt.className = 'lw-nur-leser';
      if (r.art === 'web') {
        var q = '';
        liste.forEach(function (p) {
          var u = webLink(p, q); if (!u) return;
          raster.appendChild(el('a', { class: 'lw-mat-schwebe-link', href: u, target: '_blank', rel: 'noopener noreferrer', text: p.name }));
        });
        lebt.textContent = liste.length + ' Plattformen';
        raster.classList.add('lw-mat-schwebe-raster--links');
      } else if (!liste.length) {
        raster.appendChild(ui.leer({ klein: true, text: 'Für «' + r.name + '» ist noch kein Material da.' }));
        lebt.textContent = 'Noch kein Material.';
      } else {
        var farbe = standardWahl(reiter).farbe;
        liste.forEach(function (e, n) {
          var b = neueKachel(e, true);
          b.setAttribute('data-tipp', e.n); b.setAttribute('data-tipp-lage', 'oben');
          if (n === 0) b.setAttribute('tabindex', '0');
          b.addEventListener('click', function () { schwebeEinfuegen(reiter, e); });
          raster.appendChild(b); fuelleKachel(b, farbe);
        });
        lebt.textContent = liste.length + ' häufig genutzte ' + r.name;
      }
      platziere();
      if (opt.tastatur) fokusErste();
    }, function (err) {
      if (schwebe !== s) return;
      raster.textContent = ''; lebt.className = 'lw-nur-leser';
      raster.appendChild(ui.leer({ klein: true, text: LW.fehlerText(err, 'Das Material liess sich nicht laden'), knopf: { text: 'Noch einmal versuchen', aktion: function () { schwebeZu(false); M.schwebe(anker, reiter, opt); } } }));
      lebt.textContent = 'Fehler beim Laden.';
      platziere();
      if (opt.tastatur) fokusErste();
    });
    if (opt.tastatur) setTimeout(function () { if (schwebe === s && !box.contains(document.activeElement)) fokusErste(); }, 0);
    return box;
  };
  /* Für den Node-Test (material-bau/werkzeug/test-kern.js); im Werkzeug ungenutzt */
  M._laden = { verzeichnis: verzeichnis, ladePaket: ladePaket, ladeDaten: ladeDaten, haeufige: haeufige, woerterbuch: woerterbuch, farben: farbenLaden, web: webLaden, webLink: webLink, svgText: svgText, musterText: musterText };
  LW.an('ansicht', function () { schwebeZu(false); });
  LW.an('modus', function () { schwebeZu(false); });

  /* ======================================================================
     Fenster «Material» (Nachbesserung 2: fast bildschirmfüllend, Abschnitte mit Sprungleiste, Kachelgrösse wählbar,
     eine Zeile «Einstellungen» statt der rechten Spalte, Grossansicht über dem Raster, Farbkarte)
     ====================================================================== */
  var fenster = null, letzterReiter = null;
  var standJe = {};   // reiter -> { suche, quelle, kategorie, palette } (nur solange die Seite offen ist)
  function stand(reiter) { return standJe[reiter] || (standJe[reiter] = { suche: '', quelle: '', kategorie: '', palette: '' }); }
  var GROESSEN = { klein: 96, mittel: 150, gross: 240 };
  var GROESSE_VORGABE = { fotos: 'gross', illustrationen: 'gross' };   // sonst «mittel»
  function kachelGroesse(reiter) { var g = zuletzt(reiter).kachel; return GROESSEN[g] ? g : (GROESSE_VORGABE[reiter] || 'mittel'); }
  var VIELE_ABSCHNITTE = 6;   // mehr Abschnitte: je Abschnitt zuerst nur eine Zeile mit «Alle … zeigen»

  M.zeige = function (reiter, opt) {
    opt = opt || {};
    if (reiter && typeof reiter === 'object') { opt = reiter; reiter = reiter.reiter; }
    schwebeZu(false);
    if (!REITER_VON[reiter]) reiter = (fenster && fenster.reiter) || letzterReiter || 'icons';
    if (fenster) { fenster.wechsle(reiter, true); return true; }
    var gemerkt = LW.editor && LW.editor.merkeAuswahl ? LW.editor.merkeAuswahl() : null;
    var F = fenster = { reiter: reiter, angefragt: reiter };
    var uhr = null, ioKachel = null, ioAbschnitt = null, ioMehr = null, lauf = 0, reihe = [], offenBei = null;
    var wahl = { farbe: null, mm: null, ort: null };

    /* --- Gerüst: steht sofort, Daten füllen nach --- */
    var suche = el('input', { type: 'search', class: 'lw-eingabe lw-mat-suche', 'aria-label': 'Material suchen', placeholder: 'Suchen, z. B. Haus, Hund, Pfeil', autocomplete: 'off', spellcheck: 'false' });
    var groesseWahl = el('div', { class: 'lw-mat-groesse', role: 'radiogroup', 'aria-label': 'Grösse der Vorschaubilder' });
    var reiterLeiste = el('div', { class: 'lw-mat-reiter', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Arten von Material' });
    var einst = el('div', { class: 'lw-mat-einst', role: 'group', 'aria-label': 'Einstellungen für das Einfügen' });
    var sprung = el('div', { class: 'lw-mat-sprung', role: 'navigation', 'aria-label': 'Abschnitte' });
    var status = el('p', { class: 'lw-mat-status', role: 'status', 'aria-live': 'polite' });
    var liste = el('div', { class: 'lw-mat-liste', tabindex: '-1' });
    var gross = el('div', { class: 'lw-mat-grossansicht', role: 'region', 'aria-label': 'Grossansicht', hidden: true });
    var panelId = LW.neueId('mat-panel');
    var mitte = el('div', { class: 'lw-mat-mitte', role: 'tabpanel', id: panelId }, [einst, sprung, status, liste, gross]);
    var werkzeugZeile = el('div', { class: 'lw-mat-werkzeug' });
    var hinweis = el('p', { class: 'lw-mat-hinweis lw-text-leise' });
    var wurzel = el('div', { class: 'lw-mat' }, [
      el('div', { class: 'lw-mat-kopf' }, [suche, groesseWahl]),
      el('div', { class: 'lw-mat-koerper' }, [reiterLeiste, mitte]),
      el('div', { class: 'lw-mat-fuss' }, [werkzeugZeile, hinweis])
    ]);
    var api = ui.dialog({ titel: 'Material', klasse: 'lw-mat-dialog', inhalt: wurzel, knoepfe: [], ohneEnter: true,
      beimSchliessen: function () { clearTimeout(uhr); trenne(); if (fenster === F) fenster = null; } });
    F.api = api;
    function trenne() { [ioKachel, ioAbschnitt, ioMehr].forEach(function (o) { if (o) o.disconnect(); }); ioKachel = ioAbschnitt = ioMehr = null; }
    function beobachter() {
      trenne();
      if (!window.IntersectionObserver) return;
      ioKachel = new IntersectionObserver(function (x) { x.forEach(function (y) { if (y.isIntersecting) { ioKachel.unobserve(y.target); fuelleKachel(y.target, farbeJetzt()); } }); }, { root: liste, rootMargin: '300px 0px' });
      ioAbschnitt = new IntersectionObserver(function (x) { x.forEach(function (y) { if (y.isIntersecting) { ioAbschnitt.unobserve(y.target); if (y.target.lwFuelle) y.target.lwFuelle(); } }); }, { root: liste, rootMargin: '400px 0px' });
      ioMehr = new IntersectionObserver(function (x) { x.forEach(function (y) { if (y.isIntersecting && y.target.lwMehr) y.target.lwMehr(); }); }, { root: liste, rootMargin: '300px 0px' });
    }
    function beobachteKachel(b) { if (ioKachel) ioKachel.observe(b); else fuelleKachel(b, farbeJetzt()); }

    /* --- Suchfeld --- */
    suche.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && suche.value) { ev.preventDefault(); ev.stopPropagation(); suche.value = ''; stand(F.reiter).suche = ''; neuSuchen(); }
      if (ev.key === 'ArrowDown') { var k = liste.querySelector('.lw-mat-kachel[tabindex="0"], .lw-mat-farbe[tabindex="0"]') || liste.querySelector('.lw-mat-kachel, .lw-mat-farbe'); if (k) { ev.preventDefault(); k.focus(); } }
    });
    suche.addEventListener('input', function () { stand(F.reiter).suche = suche.value; clearTimeout(uhr); uhr = setTimeout(neuSuchen, WARTEN); });

    /* --- Kachelgrösse Klein / Mittel / Gross --- */
    function zeichneGroesse() {
      groesseWahl.textContent = '';
      var r = REITER_VON[F.reiter], g = kachelGroesse(F.reiter);
      groesseWahl.hidden = r.art === 'web' || r.art === 'farben';
      wurzel.style.setProperty('--mat-kachel', GROESSEN[g] + 'px');
      [['klein', 'Klein'], ['mittel', 'Mittel'], ['gross', 'Gross']].forEach(function (x) {
        var b = el('button', { type: 'button', role: 'radio', class: 'lw-chip lw-mat-chip', 'aria-checked': x[0] === g ? 'true' : 'false', tabindex: x[0] === g ? '0' : '-1', text: x[1] });
        b.addEventListener('click', function () { if (kachelGroesse(F.reiter) === x[0]) return; merkeZuletzt(F.reiter, { kachel: x[0] }); zeichneGroesse(); neuSuchen(); b.focus(); });
        groesseWahl.appendChild(b);
      });
    }
    radioTasten(groesseWahl);

    /* --- Reiterleiste (mit Anzahl aus dem Verzeichnis, wenn bekannt) --- */
    function sichtbar() { return REITER.filter(function (r) { return hatInhalt(r) || r.id === F.angefragt || r.id === F.reiter; }); }
    function anzahlVon(r) {
      if (!grund || r.art !== 'paket') return 0;
      /* Zahl wie im Fenster bei «Alle Sammlungen»: Nebengewichte einer Familie (phosphor-bold …) sind dort ausgeblendet und zählen nicht mit */
      var mein = grund.pakete.filter(function (p) { return p.reiter === r.id; }), weg = R.familien(mein);
      return mein.reduce(function (s, p) { return s + (weg[p.id] ? 0 : (+p.anzahl || 0)); }, 0);
    }
    function zeichneReiterLeiste() {
      reiterLeiste.textContent = '';
      var rs = grund ? sichtbar() : REITER.filter(function (r) { return r.id === F.reiter; });
      rs.forEach(function (r) {
        var an = r.id === F.reiter, n = anzahlVon(r);
        var b = el('button', { type: 'button', role: 'tab', class: 'lw-mat-tab', id: panelId + '-' + r.id, 'aria-selected': an ? 'true' : 'false', 'aria-controls': panelId, tabindex: an ? '0' : '-1',
          'data-tipp': r.name, 'data-tipp-lage': 'rechts', data: { reiter: r.id } },
          [ui.sym(r.sym), el('span', { class: 'lw-mat-tab-name', text: r.name }), n ? el('span', { class: 'lw-mat-tab-zahl', text: R.zahl(n) }) : null]);
        b.addEventListener('click', function () { F.wechsle(r.id); });
        b.addEventListener('keydown', function (ev) {
          var alle = Array.prototype.slice.call(reiterLeiste.querySelectorAll('[role="tab"]')), i = alle.indexOf(b);
          var z = { ArrowDown: (i + 1) % alle.length, ArrowUp: (i - 1 + alle.length) % alle.length, Home: 0, End: alle.length - 1 }[ev.key];
          if (z == null) return;
          ev.preventDefault();
          var id = alle[z].getAttribute('data-reiter'); F.wechsle(id);
          var n2 = reiterLeiste.querySelector('[data-reiter="' + id + '"]'); if (n2) n2.focus();
        });
        reiterLeiste.appendChild(b);
      });
      mitte.setAttribute('aria-labelledby', panelId + '-' + F.reiter);
    }
    F.neuAufbauen = function () { if (grund) { zeichneReiterLeiste(); if (REITER_VON[F.reiter].art === 'anbieter') zeichneReiterInhalt(); } };
    F.wechsle = function (id, vonAussen) {
      if (!REITER_VON[id]) return;
      if (vonAussen) F.angefragt = id;
      F.reiter = id; letzterReiter = id;
      suche.value = stand(id).suche;
      schliesseGross(false);
      zeichneReiterLeiste(); zeichneGroesse(); zeichneReiterInhalt();
      if (vonAussen) suche.focus();
    };

    /* --- Zustände --- */
    function zeigeKnoten(k) { trenne(); liste.textContent = ''; if (k) liste.appendChild(k); }
    function zeigeLaedt() {
      trenne(); liste.textContent = '';
      var r = el('div', { class: 'lw-mat-raster', 'aria-hidden': 'true' });
      for (var i = 0; i < 24; i++) r.appendChild(el('span', { class: 'lw-mat-kachel lw-mat-platzhalter lw-laedt' }));
      liste.appendChild(r);
      status.textContent = 'Lädt …';
    }
    function zeigeFehler(e, wieder) {
      status.textContent = 'Fehler beim Laden';
      zeigeKnoten(ui.leer({ symbol: 'warnung', titel: 'Das ging nicht', text: LW.fehlerText(e, 'Das Material liess sich nicht laden'), knopf: { text: 'Noch einmal versuchen', aktion: wieder } }));
    }
    function bisheriges(r) {
      if (!r.werkzeug || !LW.befehle[r.werkzeug[0]]) return null;
      return { text: r.werkzeug[1], aktion: function () { api.schliessen(); if (gemerkt && LW.editor.setzeAuswahl) LW.editor.setzeAuswahl(gemerkt); LW.fuehreAus(r.werkzeug[0]); } };
    }
    function werkzeugKnopf(r) {
      werkzeugZeile.textContent = '';
      var w = bisheriges(r); if (!w) return;
      var b = ui.knopf(w.text, 'ghost', w.aktion); b.classList.add('lw-knopf--klein');
      werkzeugZeile.appendChild(b);
    }
    function setzeHinweis() {
      var g = sperre(), r = REITER_VON[F.reiter];
      hinweis.textContent = g ? g + ' Ansehen und suchen geht trotzdem.'
        : r.art === 'farben' || r.art === 'web' ? '' : 'Klick: gross ansehen. Doppelklick, Enter oder «Einfügen» auf der Kachel: einfügen.';
    }

    /* --- Inhalt eines Reiters --- */
    function zeichneReiterInhalt() {
      var r = REITER_VON[F.reiter], meinLauf = ++lauf;
      F.basis = null; F.basisFuer = null; F.pakete = [];
      werkzeugKnopf(r); setzeHinweis();
      einst.textContent = ''; einst.hidden = true; sprung.textContent = ''; sprung.hidden = true;
      wurzel.setAttribute('data-reiter', r.id);
      if (r.art === 'web') { zeichneWeb(meinLauf); return; }
      if (r.art === 'farben') { zeichneFarben(meinLauf); return; }
      if (r.art === 'anbieter') {
        if (!anbieter[r.id]) {
          status.textContent = '';
          zeigeKnoten(ui.leer({ symbol: r.sym, titel: r.name + ' sind hier noch nicht da', text: 'Dieser Teil ist noch nicht angeschlossen.' + (bisheriges(r) ? ' Das bisherige Werkzeug geht weiter.' : ''), knopf: bisheriges(r) }));
          return;
        }
        F.basis = anbieterListe(r.id); F.basisFuer = r.id;
        neuSuchen(); return;
      }
      zeigeLaedt();
      paketeVon(r.id).then(function (pakete) {
        if (grund && grund.fehler && !pakete.length) throw grund.fehler;
        var weg = R.familien(pakete);
        var q = stand(r.id).quelle, gew = pakete.filter(function (p) { return q ? p.id === q : !weg[p.id]; });
        if (q && !gew.length) { stand(r.id).quelle = ''; gew = pakete.filter(function (p) { return !weg[p.id]; }); }
        return Promise.all(gew.map(ladePaket)).then(function (listen) { return { pakete: pakete, gew: gew, daten: [].concat.apply([], listen) }; });
      }).then(function (x) {
        if (meinLauf !== lauf || fenster !== F) return;
        if (!x.pakete.length) {
          status.textContent = '';
          zeigeKnoten(ui.leer({ symbol: r.sym, titel: 'Noch kein Material', text: 'Für «' + r.name + '» ist noch kein Material da.', knopf: bisheriges(r) }));
          return;
        }
        F.pakete = x.gew; F.allePakete = x.pakete;
        F.basis = x.daten; F.basisFuer = r.id;
        zeichneEinstellungen(r, x.pakete, x.gew);
        neuSuchen();
      }, function (e) {
        if (meinLauf !== lauf || fenster !== F) return;
        zeigeFehler(e, function () { if (grund && grund.fehler) ladeGrund(true).then(function () { zeichneReiterLeiste(); zeichneReiterInhalt(); }); else zeichneReiterInhalt(); });
      });
    }

    /* --- Eine Zeile «Einstellungen»: gilt für alles, was man einfügt --- */
    function farbeJetzt() { return wahl.farbe || standardWahl(F.reiter).farbe; }
    function zeichneEinstellungen(r, pakete, gew) {
      einst.textContent = '';
      var z = standardWahl(r.id);
      wahl = { farbe: z.farbe, mm: z.mm, ort: z.ort };
      if (pakete.length > 1) {
        var quellenWahl = el('select', { class: 'lw-auswahl lw-mat-quellen', 'aria-label': 'Sammlung' });
        quellenWahl.appendChild(el('option', { value: '', text: 'Alle Sammlungen' }));
        pakete.forEach(function (p) { quellenWahl.appendChild(el('option', { value: p.id, text: p.name + (p.anzahl ? ' (' + R.zahl(p.anzahl) + ')' : '') })); });
        quellenWahl.value = stand(r.id).quelle || '';
        quellenWahl.addEventListener('change', function () { stand(r.id).quelle = quellenWahl.value; stand(r.id).kategorie = ''; zeichneReiterInhalt(); });
        einst.appendChild(el('label', { class: 'lw-mat-einst-teil' }, [el('span', { text: 'Sammlung' }), quellenWahl]));
      }
      if (gew.some(function (p) { return p.art === 'linie' || p.art === 'flaeche' || p.art === 'kachel'; })) {
        var farben = [], gesehen = {};
        (LW.FARBROLLEN || []).forEach(function (x) { var h = R.hexOk(LW.farbe(LW.zustand.doc, '@' + x[0], null)); if (h && !gesehen[h]) { gesehen[h] = 1; farben.push([h, x[1]]); } });
        [['#000000', 'Schwarz'], ['#808080', 'Grau'], ['#FFFFFF', 'Weiss']].forEach(function (x) { if (!gesehen[x[0]]) { gesehen[x[0]] = 1; farben.push(x); } });
        if (!gesehen[wahl.farbe]) farben.unshift([wahl.farbe, 'Zuletzt gewählt']);
        var gruppe = el('div', { class: 'lw-mat-farbwahl', role: 'radiogroup', 'aria-label': 'Farbe' });
        farben.forEach(function (x) {
          var b = el('button', { type: 'button', role: 'radio', class: 'lw-mat-farbknopf', 'aria-checked': x[0] === wahl.farbe ? 'true' : 'false', 'aria-label': x[1] + ' (' + x[0] + ')', title: x[1] + ' ' + x[0], tabindex: x[0] === wahl.farbe ? '0' : '-1' },
            el('i', { 'aria-hidden': 'true', style: { backgroundColor: x[0] } }));
          b.addEventListener('click', function () { wahl.farbe = x[0]; merkeZuletzt(r.id, { farbe: x[0] }); farbeNeu(); });
          gruppe.appendChild(b);
        });
        radioTasten(gruppe);
        einst.appendChild(el('div', { class: 'lw-mat-einst-teil' }, [el('span', { text: 'Farbe' }), gruppe]));
      }
      var mmFeld = el('input', { type: 'number', class: 'lw-eingabe lw-eingabe--zahl lw-mat-mm', min: '5', max: '400', step: '1', value: String(wahl.mm), 'aria-label': 'Breite in Millimetern' });
      mmFeld.addEventListener('change', function () {
        var v = parseFloat(String(mmFeld.value).replace(',', '.'));
        if (isFinite(v) && v >= 5) { wahl.mm = Math.min(400, Math.round(v)); merkeZuletzt(r.id, { mm: wahl.mm }); }
        mmFeld.value = String(wahl.mm);
      });
      einst.appendChild(el('label', { class: 'lw-mat-einst-teil' }, [el('span', { text: 'Breite (mm)' }), mmFeld]));
      if (LW.bilder && LW.bilder.freiEinfuegen) {
        var ort = el('div', { class: 'lw-mat-ort', role: 'radiogroup', 'aria-label': 'Wohin' });
        [['text', 'Im Text'], ['frei', 'Frei']].forEach(function (x) {
          var b = el('button', { type: 'button', role: 'radio', class: 'lw-chip lw-mat-chip', 'aria-checked': wahl.ort === x[0] ? 'true' : 'false', tabindex: wahl.ort === x[0] ? '0' : '-1', text: x[1] });
          b.addEventListener('click', function () { wahl.ort = x[0]; merkeZuletzt(r.id, { ort: x[0] }); });
          ort.appendChild(b);
        });
        radioTasten(ort);
        einst.appendChild(el('div', { class: 'lw-mat-einst-teil' }, [el('span', { text: 'Wohin' }), ort]));
      }
      einst.hidden = !einst.children.length;
    }
    function farbeNeu() {
      Array.prototype.forEach.call(einst.querySelectorAll('.lw-mat-farbknopf'), function (k) { var an = k.getAttribute('aria-label').indexOf('(' + wahl.farbe + ')') >= 0; k.setAttribute('aria-checked', an ? 'true' : 'false'); k.setAttribute('tabindex', an ? '0' : '-1'); });
      Array.prototype.forEach.call(liste.querySelectorAll('.lw-mat-kachel'), function (b) {   // gezeichnete Vorschaubilder in der neuen Farbe
        var e = b.lwEintrag, img = b.querySelector('img');
        if (e && e.p && farbbar(e) && img && e.s) img.src = vorschauUrl(e, wahl.farbe, kachelPx() * 2);
      });
    }
    function kachelPx() { return GROESSEN[kachelGroesse(F.reiter)]; }

    /* --- Suchen: mit Suchwort flache Liste, ohne Abschnitte --- */
    function neuSuchen() {
      var r = REITER_VON[F.reiter];
      if (r.art === 'web') { zeichneWebLinks(); return; }
      if (r.art === 'farben') { zeichneFarbKarte(); return; }
      if (F.basisFuer !== r.id || !F.basis) return;
      schliesseGross(false);
      var text = suche.value.trim(), meinLauf = lauf;
      (text ? woerterbuch() : Promise.resolve({})).then(function (w) {
        if (meinLauf !== lauf || fenster !== F) return;
        if (!text) { zeigeAbschnitte(); return; }
        var st = stand(r.id), treffer = R.suche(F.basis, R.anfrage(text, w), null);
        zeichneKategorien(treffer, st);
        var l = st.kategorie ? treffer.filter(function (e) { return e.k === st.kategorie; }) : treffer;
        status.textContent = (l.length === 1 ? '1 Treffer' : R.zahl(l.length) + ' Treffer') + ' für ‹' + text + '›';
        zeigeFlach(l, text);
      });
    }
    function zeichneKategorien(treffer, st) {
      var hatteFokus = sprung.querySelector('select') === document.activeElement;
      sprung.textContent = ''; sprung.hidden = true;
      var ks = R.kategorien(treffer, 500);
      if (st.kategorie && !ks.some(function (k) { return k.k === st.kategorie; })) st.kategorie = '';
      if (ks.length < 2) return;
      sprung.hidden = false;
      if (ks.length > MAX_CHIPS) {
        var sel = el('select', { class: 'lw-auswahl lw-mat-kat-wahl', 'aria-label': 'Kategorie' });
        sel.appendChild(el('option', { value: '', text: 'Alle Kategorien' }));
        ks.slice().sort(function (a, b) { return a.k.localeCompare(b.k, 'de'); }).forEach(function (k) { sel.appendChild(el('option', { value: k.k, text: k.k + ' (' + k.n + ')' })); });
        sel.value = st.kategorie || '';
        sel.addEventListener('change', function () { st.kategorie = sel.value; neuSuchen(); });
        sprung.appendChild(sel);
        if (hatteFokus) sel.focus();
        return;
      }
      ks.forEach(function (k) {
        var an = st.kategorie === k.k;
        var b = el('button', { type: 'button', class: 'lw-chip lw-mat-chip', 'aria-pressed': an ? 'true' : 'false', text: k.k });
        b.addEventListener('click', function () { st.kategorie = an ? '' : k.k; neuSuchen(); });
        sprung.appendChild(b);
      });
    }
    function zeigeFlach(l, text) {
      reihe = l;
      if (!l.length) {
        zeigeKnoten(ui.leer({ symbol: 'suche', titel: 'Keine Treffer für «' + text + '»', text: 'Versuch ein anderes Wort oder eine andere Sammlung.',
          knopf: { text: 'Suche leeren', aktion: function () { suche.value = ''; var st = stand(F.reiter); st.suche = ''; st.kategorie = ''; neuSuchen(); suche.focus(); } } }));
        return;
      }
      zeigeKnoten(null); beobachter();
      var raster = el('div', { class: 'lw-mat-raster', role: 'group', 'aria-label': 'Treffer' });
      liste.appendChild(raster);
      fuelleRaster(raster, l, 0, SEITE, true);
      liste.scrollTop = 0;
    }
    /* Kacheln von «von» bis «bis» zeichnen; danach ein Knopf für den Rest (mitAuto: lädt auch beim Scrollen ans Ende) */
    function fuelleRaster(raster, l, von, bis, mitAuto, alleText) {
      var alt = raster.querySelector('.lw-mat-mehr'); if (alt) { if (ioMehr) ioMehr.unobserve(alt); alt.remove(); }
      bis = Math.min(l.length, bis);
      var frag = document.createDocumentFragment(), neu = [];
      for (var i = von; i < bis; i++) { var z = neueZelle(l[i]); neu.push(z.firstChild); frag.appendChild(z); }
      raster.appendChild(frag);
      if (von === 0 && !liste.querySelector('.lw-mat-kachel[tabindex="0"]') && neu[0]) neu[0].setAttribute('tabindex', '0');
      neu.forEach(beobachteKachel);
      raster.lwGezeigt = bis;
      if (bis < l.length) {
        var rest = l.length - bis;
        var m = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-knopf--klein lw-mat-mehr', text: alleText ? 'Alle ' + R.zahl(l.length) + ' zeigen' : 'Weitere zeigen (noch ' + R.zahl(rest) + ')' });
        var weiter = function () { fuelleRaster(raster, l, bis, bis + SEITE, true); };
        m.addEventListener('click', function () { var n = raster.querySelectorAll('.lw-mat-kachel').length; weiter(); var k = raster.querySelectorAll('.lw-mat-kachel')[n]; if (k) k.focus(); });
        raster.appendChild(m);
        if (mitAuto && ioMehr) { m.lwMehr = function () { m.lwMehr = null; weiter(); }; ioMehr.observe(m); }
      }
    }

    /* --- Ohne Suchwort: Abschnitte mit Zwischentitel und Sprungleiste --- */
    function zeigeAbschnitte() {
      var r = REITER_VON[F.reiter];
      var abschn = R.abschnitte(F.basis, r.id === 'fotos' ? 'fotos' : 'kategorie', { eigen: function (e) { return !!(e.p && /^eigene/.test(e.p.id)); } });
      /* «Zuletzt benutzt» zuerst (fehlt, wenn leer) */
      var nach = {}; F.basis.forEach(function (e) { nach[eintragSchluessel(e)] = e; });
      var zul = (zuletzt(r.id).benutzt || []).map(function (s) { return nach[s]; }).filter(Boolean).slice(0, 10);
      if (zul.length) abschn.unshift({ id: 'zuletzt', titel: 'Zuletzt benutzt', eintraege: zul });
      reihe = [].concat.apply([], abschn.map(function (a) { return a.eintraege; }));
      status.textContent = R.zahl(F.basis.length) + (F.basis.length === 1 ? ' Eintrag' : ' Einträge') + (abschn.length > 1 ? ' in ' + abschn.length + ' Abschnitten' : '');
      zeigeKnoten(null); beobachter();
      if (!F.basis.length) { zeigeKnoten(ui.leer({ symbol: r.sym, text: 'In dieser Auswahl gibt es nichts.' })); return; }
      var viele = abschn.length > VIELE_ABSCHNITTE, px = kachelPx();
      var spalten = Math.max(1, Math.floor((liste.clientWidth - 16 + 8) / (px + 8)));
      /* Sprungleiste */
      sprung.textContent = ''; sprung.hidden = abschn.length < 2;
      var ids = {};
      abschn.forEach(function (a, i) {
        var hid = panelId + '-a' + i; ids[a.id] = hid;
        var c = el('button', { type: 'button', class: 'lw-chip lw-mat-chip lw-mat-sprung-chip', text: a.titel + ' ' + R.zahl(a.eintraege.length) });
        c.addEventListener('click', function () {
          var sek = document.getElementById(hid); if (!sek) return;
          if (sek.lwFuelle) sek.lwFuelle();
          liste.scrollTop = sek.offsetTop;   // .lw-mat-liste ist position:relative
          var k = sek.querySelector('.lw-mat-kachel'); if (k) { Array.prototype.forEach.call(liste.querySelectorAll('.lw-mat-kachel[tabindex="0"]'), function (x) { x.setAttribute('tabindex', '-1'); }); k.setAttribute('tabindex', '0'); }
        });
        sprung.appendChild(c);
      });
      sprungTasten(sprung);
      abschn.forEach(function (a, i) {
        var limit = a.id === 'zuletzt' ? 10 : viele ? spalten : SEITE;
        var raster = el('div', { class: 'lw-mat-raster', role: 'group', 'aria-labelledby': panelId + '-t' + i });
        var reihen = Math.ceil(Math.min(limit, a.eintraege.length) / spalten);
        raster.style.minHeight = (reihen * (px + 30)) + 'px';   // geschätzte Höhe, damit Sprünge passen, bevor der Abschnitt gezeichnet ist
        var sek = el('section', { class: 'lw-mat-abschnitt', id: panelId + '-a' + i }, [
          el('h3', { class: 'lw-mat-abschnitt-titel', id: panelId + '-t' + i }, [a.titel, el('span', { class: 'lw-mat-abschnitt-zahl', text: R.zahl(a.eintraege.length) })]),
          raster]);
        sek.lwFuelle = function () {
          if (sek.lwGefuellt) return; sek.lwGefuellt = true; sek.lwFuelle = null; raster.style.minHeight = '';
          fuelleRaster(raster, a.eintraege, 0, limit, limit >= SEITE, limit < SEITE);
        };
        liste.appendChild(sek);
        if (ioAbschnitt) ioAbschnitt.observe(sek); else sek.lwFuelle();
      });
      liste.scrollTop = 0;
    }

    /* --- Kachel mit Knopf «Einfügen» (erscheint beim Darüberfahren und bei Fokus) --- */
    function neueZelle(e) {
      var b = neueKachel(e, false);
      b.lwPx = kachelPx();
      var ein = el('button', { type: 'button', class: 'lw-knopf lw-knopf--haupt lw-knopf--klein lw-mat-ein', tabindex: '-1', 'aria-label': 'Einfügen: ' + e.n, text: 'Einfügen' });
      ein.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      ein.addEventListener('click', function (ev) { ev.stopPropagation(); einfuegen(e); });
      return el('div', { class: 'lw-mat-zelle' }, [b, ein]);
    }
    liste.addEventListener('click', function (ev) { var b = ev.target.closest('.lw-mat-kachel'); if (b && b.lwEintrag) oeffneGross(b.lwEintrag, b); });
    liste.addEventListener('dblclick', function (ev) { var b = ev.target.closest('.lw-mat-kachel'); if (b && b.lwEintrag) { schliesseGross(false); einfuegen(b.lwEintrag); } });
    liste.addEventListener('focusin', function (ev) {
      var b = ev.target.closest && ev.target.closest('.lw-mat-kachel'); if (!b) return;
      Array.prototype.forEach.call(liste.querySelectorAll('.lw-mat-kachel[tabindex="0"]'), function (k) { if (k !== b) k.setAttribute('tabindex', '-1'); });
      b.setAttribute('tabindex', '0');
    });
    gitterTasten(liste, '.lw-mat-kachel', function (b) { if (b.lwEintrag) einfuegen(b.lwEintrag); });

    /* --- Grossansicht über dem Raster --- */
    function oeffneGross(e, ausloeser) {
      offenBei = ausloeser || offenBei;
      gross.textContent = ''; gross.hidden = false; mitte.classList.add('lw-mat-mitte--gross');
      var i = reihe.indexOf(e);
      var bildFlaeche = el('div', { class: 'lw-mat-gross-bild lw-hell' });
      var vor = el('button', { type: 'button', class: 'lw-symbolknopf lw-mat-gross-blaettern', 'aria-label': 'Vorheriger Treffer', 'data-tipp': 'Vorheriger (Pfeil links)' }, ui.sym('pfeil-links'));
      var nach = el('button', { type: 'button', class: 'lw-symbolknopf lw-mat-gross-blaettern', 'aria-label': 'Nächster Treffer', 'data-tipp': 'Nächster (Pfeil rechts)' }, ui.sym('pfeil-rechts'));
      vor.disabled = i <= 0; nach.disabled = i < 0 || i >= reihe.length - 1;
      vor.addEventListener('click', function () { blaettern(-1); }); nach.addEventListener('click', function () { blaettern(1); });
      var angaben = el('div', { class: 'lw-mat-gross-angaben' }, [el('h3', { class: 'lw-mat-name', text: e.n })]);
      if (e.p) {
        angaben.appendChild(el('p', { class: 'lw-mat-herkunft', text: e.p.name + (e.k ? ' · ' + e.k : '') }));   // Sammlung und Kategorie, ohne Lizenz (Nachbesserung 3)
      } else if (e.k) angaben.appendChild(el('p', { class: 'lw-mat-herkunft', text: e.k }));
      var g = sperre();
      var einK = ui.knopf('Einfügen', 'haupt', function () { var x = gross.lwEintrag; schliesseGross(false); einfuegen(x); });
      if (g) einK.setAttribute('aria-disabled', 'true');
      var zuK = ui.knopf('Schliessen', 'ghost', function () { schliesseGross(true); });
      angaben.appendChild(el('div', { class: 'lw-mat-gross-knoepfe' }, [zuK, einK]));
      if (g) angaben.appendChild(el('p', { class: 'lw-mat-grund', text: g }));
      angaben.appendChild(el('p', { class: 'lw-mat-gross-zahl lw-text-leise', text: i >= 0 ? (i + 1) + ' von ' + R.zahl(reihe.length) : '' }));
      gross.appendChild(el('div', { class: 'lw-mat-gross-innen' }, [vor, bildFlaeche, nach, angaben]));
      gross.lwEintrag = e;
      /* Bild */
      if (e.anb) anbieterBild(e.anb, e.id, 360).then(function (x) { if (x && x.nodeType && gross.lwEintrag === e) bildFlaeche.appendChild(x); }, function () { /* ohne Bild */ });
      else ladeDaten(e).then(function () {
        if (gross.lwEintrag !== e) return;
        var img = el('img', { alt: e.alt || e.n });
        if (e.d) { img.src = e.d; img.onerror = function () { if (e.t) img.src = e.t; }; }
        else if (e.t) img.src = e.t;
        else if (e.s) img.src = vorschauUrl(e, farbeJetzt(), 720);
        bildFlaeche.appendChild(img);
      }, function () { bildFlaeche.appendChild(el('p', { class: 'lw-mat-grund', text: 'Das Bild liess sich nicht laden.' })); });
      einK.focus();
    }
    function blaettern(d) {
      var i = reihe.indexOf(gross.lwEintrag) + d;
      if (i < 0 || i >= reihe.length) return;
      oeffneGross(reihe[i], null);
    }
    function schliesseGross(fokus) {
      if (gross.hidden) return;
      var e = gross.lwEintrag;
      gross.hidden = true; gross.textContent = ''; gross.lwEintrag = null; mitte.classList.remove('lw-mat-mitte--gross');
      if (!fokus) return;
      var k = null;
      Array.prototype.some.call(liste.querySelectorAll('.lw-mat-kachel'), function (b) { if (b.lwEintrag === e) { k = b; return true; } return false; });
      k = k || (offenBei && document.body.contains(offenBei) ? offenBei : null);
      if (k) { k.focus(); try { k.scrollIntoView({ block: 'nearest' }); } catch (x) { /* egal */ } } else suche.focus();
    }
    gross.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); schliesseGross(true); }
      else if (ev.key === 'ArrowLeft' && ev.target.tagName !== 'INPUT') { ev.preventDefault(); blaettern(-1); }
      else if (ev.key === 'ArrowRight' && ev.target.tagName !== 'INPUT') { ev.preventDefault(); blaettern(1); }
    });

    /* --- Einfügen (gilt mit den Einstellungen der Zeile) --- */
    function einfuegen(e) {
      if (!e) return;
      var g = sperre(); if (g) { ui.toast(g, 'hinweis'); return; }
      var reiter = F.reiter, w = { farbe: farbeJetzt(), mm: wahl.mm || standardMm(reiter), ort: wahl.ort || standardWahl(reiter).ort };
      api.schliessen();
      if (gemerkt && LW.editor.setzeAuswahl) LW.editor.setzeAuswahl(gemerkt);   // Einfügen an der Schreibmarke von vorher
      if (e.anb) fuegeAnbieterEin(reiter, e.id);
      else { merkeZuletzt(reiter, { farbe: w.farbe, mm: w.mm, ort: w.ort }); fuegePaketEin(e, w, reiter); }
    }

    /* --- Reiter «Farben»: Farbkarte --- */
    var farbWahlJetzt = null, farbKarteDaten = null;
    /* Ein kurzer Satz: worauf wirkt der Klick (Nachbesserung 3, ohne «Gilt für: nichts …») */
    function zielText() {
      var O = LW.objekte, f = O && O.gewaehlteRahmen ? O.gewaehlteRahmen().filter(function (x) { return x.typ === 'form'; }) : [];
      if (sperre()) return 'Ein Klick kopiert die Farbe.';
      if (f.length) return f.length === 1 ? 'Ein Klick färbt die gewählte Form.' : 'Ein Klick färbt die ' + f.length + ' gewählten Formen.';
      if (gemerkt && JSON.stringify(gemerkt.a) !== JSON.stringify(gemerkt.b)) return 'Ein Klick färbt die Markierung.';
      return 'Ein Klick kopiert die Farbe.';
    }
    function zeichneFarben(meinLauf) {
      zeigeLaedt();
      farbenLaden().then(function (d) {
        if (meinLauf !== lauf || fenster !== F) return;
        farbKarteDaten = d; zeichneFarbKarte();
      }, function (e) { if (meinLauf !== lauf || fenster !== F) return; zeigeFehler(e, zeichneReiterInhalt); });
    }
    function farbKnopf(c, gross0) {
      var b = el('button', { type: 'button', class: 'lw-mat-farbe' + (gross0 ? ' lw-mat-farbe--gross' : ''), tabindex: '-1', title: c.n + ' ' + c.hex, 'aria-label': c.n + ', ' + c.hex },
        [el('i', { 'aria-hidden': 'true', style: { backgroundColor: c.hex } }), gross0 ? el('span', { class: 'lw-mat-farbe-name', 'aria-hidden': 'true', text: c.n }) : null]);
      b.lwFarbe = c;
      if (farbWahlJetzt && farbWahlJetzt.hex === c.hex) b.classList.add('ist-gewaehlt');
      return b;
    }
    function zeichneFarbKarte() {
      var d = farbKarteDaten; if (!d) return;
      var q = R.falte(suche.value.trim());
      var karte = el('div', { class: 'lw-mat-farbkarte' });
      function passt(c) { return !q || R.falte(c.n + ' ' + c.hex + ' ' + (c.gruppe || '')).indexOf(q) >= 0; }
      /* 1. Farben des Dokuments */
      var doc = LW.zustand.doc, rollen = (LW.FARBROLLEN || []).map(function (x) { var h = R.hexOk(LW.farbe(doc, '@' + x[0], null)); return h ? { hex: h, n: x[1], k: 'Dokument', pal: { name: 'Farben des Dokuments' } } : null; }).filter(Boolean).filter(passt);
      if (rollen.length) karte.appendChild(el('section', { class: 'lw-mat-farbteil' }, [el('h3', { text: 'Farben des Dokuments' }), el('div', { class: 'lw-mat-farbreihe-gross' }, rollen.map(function (c) { return farbKnopf(c, true); }))]));
      /* 2. FaBe Basix */
      var basix = d.paletten.filter(function (p) { return p.id === 'fabe-basix'; })[0];
      if (basix) {
        var bf = [].concat.apply([], basix.gruppen.map(function (g) { return g.farben; })).filter(passt);
        if (bf.length) karte.appendChild(el('section', { class: 'lw-mat-farbteil' }, [el('h3', { text: basix.name }), el('div', { class: 'lw-mat-farbreihe-gross' }, bf.map(function (c) { return farbKnopf(c, true); }))]));
      }
      /* 3. eine Palette als kompakter Block */
      var andere = d.paletten.filter(function (p) { return p.id !== 'fabe-basix'; }), st = stand('farben');
      if (andere.length) {
        var akt = andere.filter(function (p) { return p.id === st.palette; })[0] || andere[0];
        var chips = el('div', { class: 'lw-mat-paletten', role: 'radiogroup', 'aria-label': 'Palette' }, andere.map(function (p) {
          var b = el('button', { type: 'button', role: 'radio', class: 'lw-chip lw-mat-chip', 'aria-checked': p === akt ? 'true' : 'false', tabindex: p === akt ? '0' : '-1', text: p.name });
          b.addEventListener('click', function () { st.palette = p.id; zeichneFarbKarte(); var n = liste.querySelector('.lw-mat-paletten [aria-checked="true"]'); if (n) n.focus(); });
          return b;
        }));
        radioTasten(chips);
        var block = el('div', { class: 'lw-mat-palette', role: 'group', 'aria-label': akt.name }), artVorher = null, zeilen = 0;
        akt.gruppen.forEach(function (g) {
          var fs = g.farben.filter(passt); if (!fs.length) return;
          var art = R.brewerArt(g.name);
          if (art && art !== artVorher) { block.appendChild(el('h4', { class: 'lw-mat-palette-art', text: art.charAt(0).toUpperCase() + art.slice(1) })); artVorher = art; }
          block.appendChild(el('div', { class: 'lw-mat-palette-zeile' }, [el('span', { class: 'lw-mat-palette-name', title: g.name, text: R.kurzName(g.name) }),
            el('div', { class: 'lw-mat-palette-stufen' }, fs.map(function (c) { return farbKnopf(c, false); }))]));
          zeilen++;
        });
        karte.appendChild(el('section', { class: 'lw-mat-farbteil' }, [el('h3', { text: 'Weitere Paletten' }), chips,
          el('p', { class: 'lw-mat-herkunft', text: akt.name + ' · ' + akt.anzahl + ' Farben' }),
          zeilen ? block : el('p', { class: 'lw-text-leise', text: 'Keine Farbe passt zur Suche.' })]));
      }
      /* 4. Zeile unten: worauf der Klick wirkt, zuletzt gewählt, Kopieren */
      var wert = el('span', { class: 'lw-mat-farb-wert' }, farbWahlJetzt ? [el('i', { 'aria-hidden': 'true', style: { backgroundColor: farbWahlJetzt.hex } }), farbWahlJetzt.n + ' ' + farbWahlJetzt.hex] : ['Noch keine Farbe gewählt']);
      var kop = ui.knopf('Kopieren', 'ghost', function () { if (farbWahlJetzt) kopiere(farbWahlJetzt.hex).then(function (ok) { ui.toast(ok ? farbWahlJetzt.hex + ' kopiert.' : 'Der Browser hat das Kopieren nicht erlaubt: ' + farbWahlJetzt.hex, ok ? 'ok' : 'hinweis'); }); });
      kop.classList.add('lw-knopf--klein'); if (!farbWahlJetzt) kop.setAttribute('aria-disabled', 'true');
      var fuss = el('div', { class: 'lw-mat-farb-fuss' }, [el('span', { text: zielText() }), wert, kop]);
      zeigeKnoten(null);
      liste.appendChild(karte); liste.appendChild(fuss);
      status.textContent = q ? 'Farben für ‹' + suche.value.trim() + '›' : '';
      var erste = karte.querySelector('.lw-mat-farbe.ist-gewaehlt') || karte.querySelector('.lw-mat-farbe'); if (erste) erste.setAttribute('tabindex', '0');
    }
    liste.addEventListener('click', function (ev) {
      var b = ev.target.closest('.lw-mat-farbe'); if (!b || !b.lwFarbe) return;
      farbWahlJetzt = b.lwFarbe;
      wendeFarbeAn(b.lwFarbe, gemerkt);
      zeichneFarbKarte();
      var neu = null;
      Array.prototype.some.call(liste.querySelectorAll('.lw-mat-farbe'), function (k) { if (k.lwFarbe.hex === farbWahlJetzt.hex && k.title === b.title) { neu = k; return true; } return false; });
      if (neu) { Array.prototype.forEach.call(liste.querySelectorAll('.lw-mat-farbe[tabindex="0"]'), function (k) { k.setAttribute('tabindex', '-1'); }); neu.setAttribute('tabindex', '0'); neu.focus({ preventScroll: true }); }
    });
    gitterTasten(liste, '.lw-mat-farbe', function (b) { b.click(); });

    /* --- Reiter «Im Web suchen» --- */
    var webListe = null;
    function zeichneWeb(meinLauf) {
      status.textContent = 'Lädt …';
      zeigeKnoten(el('p', { class: 'lw-laedt', text: 'Lädt …' }));
      webLaden().then(function (p) {
        if (meinLauf !== lauf || fenster !== F) return;
        webListe = p; zeichneWebLinks();
      }, function (e) { if (meinLauf !== lauf || fenster !== F) return; zeigeFehler(e, zeichneReiterInhalt); });
    }
    function zeichneWebLinks() {
      if (!webListe) return;
      var q = suche.value.trim(), st = stand('web');
      var arten = []; webListe.forEach(function (p) { if (p.art && arten.indexOf(p.art) < 0) arten.push(p.art); });
      sprung.textContent = ''; sprung.hidden = arten.length < 2;
      if (arten.length > 1) arten.forEach(function (a) {
        var an = st.kategorie === a;
        var b = el('button', { type: 'button', class: 'lw-chip lw-mat-chip', 'aria-pressed': an ? 'true' : 'false', text: WEB_ARTEN[a] || (REITER_VON[a] ? REITER_VON[a].name : a.charAt(0).toUpperCase() + a.slice(1)) });
        b.addEventListener('click', function () { st.kategorie = an ? '' : a; zeichneWebLinks(); });
        sprung.appendChild(b);
      });
      var gezeigtP = webListe.filter(function (p) { return !st.kategorie || p.art === st.kategorie; });
      status.textContent = gezeigtP.length + ' Plattformen' + (q ? ', Suchwort ‹' + q + '›' : '');
      var ul = el('ul', { class: 'lw-mat-web' }, gezeigtP.map(function (p) {
        var u = webLink(p, q);
        return el('li', { class: 'lw-mat-web-eintrag' }, [
          el('div', { class: 'lw-mat-web-kopf' }, [
            u ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', class: 'lw-mat-web-link', text: q ? '«' + q + '» bei ' + p.name + ' suchen' : p.name + ' öffnen' }) : el('span', { text: p.name })]),
          webTipp(p.hinweis) ? el('p', { class: 'lw-mat-web-text lw-text-leise', text: webTipp(p.hinweis) }) : null
        ]);
      }));
      var erkl = el('div', { class: 'lw-mat-web-erklaerung' }, [
        el('p', { text: 'So kommt ein Bild aus dem Web herein: Speichere es auf deinem Gerät. Ziehe die Datei dann auf die Seite, füge sie mit ⌘V ein oder wähle sie über «Eigene Datei …».' }),
        el('p', { class: 'lw-text-leise', text: 'Die Seiten öffnen sich in einem neuen Fenster.' })]);
      zeigeKnoten(el('div', { class: 'lw-mat-web-huelle' }, [ul, erkl]));
    }

    /* --- Start: Gerüst sofort, Inhalt kommt nach --- */
    zeichneReiterLeiste(); zeichneGroesse(); zeigeLaedt(); setzeHinweis(); werkzeugKnopf(REITER_VON[reiter]);
    suche.value = stand(reiter).suche;
    ladeGrund(false).then(function () {
      if (fenster !== F) return;
      zeichneReiterLeiste(); zeichneReiterInhalt();
    });
    return true;
  };
  /* Radiogruppe aus Knöpfen: Pfeiltasten wählen den nächsten (und klicken ihn) */
  function radioTasten(gruppe) {
    gruppe.addEventListener('keydown', function (ev) {
      var ks = Array.prototype.slice.call(gruppe.querySelectorAll('[role="radio"]')), i = ks.indexOf(document.activeElement);
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (i < 0 || !d) return;
      ev.preventDefault(); ev.stopPropagation();
      var n = ks[(i + d + ks.length) % ks.length]; n.focus(); n.click();
      ks.forEach(function (k) { k.setAttribute('aria-checked', k === n ? 'true' : 'false'); k.setAttribute('tabindex', k === n ? '0' : '-1'); });
    });
    gruppe.addEventListener('click', function (ev) {
      var n = ev.target.closest('[role="radio"]'); if (!n) return;
      Array.prototype.forEach.call(gruppe.querySelectorAll('[role="radio"]'), function (k) { k.setAttribute('aria-checked', k === n ? 'true' : 'false'); k.setAttribute('tabindex', k === n ? '0' : '-1'); });
    });
  }
  /* Sprungleiste: Pfeil links/rechts zwischen den Chips (eine Zeile, scrollt waagrecht) */
  function sprungTasten(leiste) {
    if (leiste.lwTasten) return; leiste.lwTasten = true;
    leiste.addEventListener('keydown', function (ev) {
      var ks = Array.prototype.slice.call(leiste.querySelectorAll('button')), i = ks.indexOf(document.activeElement);
      var d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (i < 0 || !d) return;
      ev.preventDefault();
      var n = ks[Math.max(0, Math.min(ks.length - 1, i + d))]; n.focus(); try { n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* egal */ }
    });
  }
  /* Pfeiltasten nach Lage auf dem Bildschirm (Abschnitte haben verschieden lange Zeilen). Home/End: erste und letzte Kachel. */
  function gitterTasten(wurzel, sel, beiEnter) {
    wurzel.addEventListener('keydown', function (ev) {
      var a = document.activeElement; if (!a || !a.matches || !a.matches(sel) || !wurzel.contains(a)) return;
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); beiEnter(a); return; }
      var ks = Array.prototype.slice.call(wurzel.querySelectorAll(sel)), ziel = null;
      if (ev.key === 'Home') ziel = ks[0];
      else if (ev.key === 'End') ziel = ks[ks.length - 1];
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') ziel = ks[ks.indexOf(a) + (ev.key === 'ArrowRight' ? 1 : -1)];
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        var r0 = a.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, best = 1e9, unten = ev.key === 'ArrowDown';
        ks.forEach(function (k) {
          var r = k.getBoundingClientRect(), dy = r.top + r.height / 2 - y0;
          if (unten ? dy <= r0.height / 3 : dy >= -r0.height / 3) return;
          var dist = Math.abs(dy) * 4 + Math.abs(r.left + r.width / 2 - x0);
          if (dist < best) { best = dist; ziel = k; }
        });
      } else return;
      ev.preventDefault();
      if (!ziel) return;
      a.setAttribute('tabindex', '-1'); ziel.setAttribute('tabindex', '0'); ziel.focus();
      try { ziel.scrollIntoView({ block: 'nearest' }); } catch (e) { /* egal */ }
    });
  }

  /* ======================================================================
     Befehle (das Einzige, was beim Start geschieht)
     ====================================================================== */
  LW.befehl('material.zeigen', { titel: 'Material: Fotos, Icons, Formen und mehr', ausfuehren: function (arg) { return M.zeige(arg); } });
  /* Nachbesserung 3: material.quellen und material.quellenliste gibt es nicht mehr (Wunsch David: keine Lizenzen in der Oberfläche). */
})();

/* == 31-vault-suche.js: Vault-Suche. Volltextsuche in drei Obsidian-Vaults (Markdown) auf dem Mac, nur lesend. ==
   Zwei Teile in einer Datei:
   1. LW.vault   schmaler Datei-Adapter (nur lesen): drei benannte Vaults (BFS, Didaktik, Aufgaben), je Ordner (gemerkt) und eigener Index im Speicher,
                 rekursiv einlesen, suche() in einem oder allen, lese(), Markdown zu einfachem Text (mdZuHtml).
                 Einziger Ort dieses Moduls, der claude.use('desktop').fs anfasst (über LW.faehigkeit, wie 20-app.js). Begründung: EINBAU-vault.md.
   2. Oberfläche: vierter Reiter «Vaults» in der rechten Leiste (17-panel.js ruft LW.vaultPanel). Der Befehl «Im Vault suchen» öffnet ihn.
   Nie schreiben im Vault. Geschrieben wird höchstens die eigene Index-Datei je Vault (speichereIndex) im Ordner «Daten» des Werkzeugs.
   Nichts hier ist in der echten App geprüft; getestet ist nur die Logik gegen einen Nachbau von desktop.fs (material-bau/werkzeug/test-vaults.js). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;

  /* ---------- Einstellungen ---------- */
  /* Die drei Vaults. «bfs» behält den alten Merkschlüssel und die alte Index-Datei, damit Bestehendes weiterläuft. */
  var VAULTS = [
    { id: 'bfs', name: 'BFS', standard: '~/Desktop/BFS/BFS', merke: 'vault-ordner', datei: 'vault-index.json' },
    { id: 'didaktik', name: 'Didaktik', standard: '~/Desktop/BFS/Didaktik', merke: 'vault-ordner-didaktik', datei: 'vault-index-didaktik.json' },
    { id: 'aufgaben', name: 'Aufgaben', standard: '~/Desktop/BFS/BKU1', merke: 'vault-ordner-aufgaben', datei: 'vault-index-aufgaben.json' }
  ];
  var MERKE_WAHL = 'vault-wahl';
  var INDEX_ORDNER = '~/Bau/Lernwerkzeug-Artefakt/Daten';   // Zwischenspeicher, nur diese Dateien werden je geschrieben
  var INDEX_VERSION = 1;
  var PARALLEL = 8;               // Dateien gleichzeitig lesen
  var MAX_BYTES = 2 * 1024 * 1024;  // grössere .md-Dateien werden nur mit Titel erfasst
  var MAX_TIEFE = 30, MAX_ORDNER = 20000, MAX_DATEIEN = 100000;

  var V = LW.vault = {};
  function def(id) { for (var i = 0; i < VAULTS.length; i++) if (VAULTS[i].id === id) return VAULTS[i]; return null; }
  function ids() { return VAULTS.map(function (d) { return d.id; }); }
  function einer(id) { id = id || 'bfs'; if (!def(id)) throw fehler('VAULT', 'Diesen Vault gibt es nicht.'); return id; }
  V.vaults = function () { return VAULTS.map(function (d) { return { id: d.id, name: d.name, standard: d.standard, ordner: V.ordner(d.id) }; }); };
  V.name = function (id) { var d = def(id); return d ? d.name : ''; };

  /* ---------- Zugang zum Mac ---------- */
  var D = null, geprueft = false;
  var pruefung = LW.faehigkeit('desktop').then(function (ns) { D = ns || null; geprueft = true; return !!(D && D.fs); }, function () { geprueft = true; return false; });
  V.bereit = function () { return pruefung; };   // Promise<bool>: gibt es Dateizugriff (nur in der installierten App)?
  V.grund = function () {                        // '' wenn alles geht, sonst ein Satz, warum nicht
    if (D && D.fs) return '';
    if (!geprueft) return 'Der Zugang zu deinem Mac wird noch geprüft. Versuch es in einem Augenblick nochmals.';
    return 'Die Vault-Suche gibt es nur in der installierten App auf dem Mac. Im Browser darf das Werkzeug deine Ordner nicht lesen.';
  };
  V.aktiv = function () { return V.grund() || true; };
  function code(e) { var m = e && e.message ? String(e.message) : String(e || ''); var i = m.indexOf(':'); return e && e.code ? e.code : (i > 0 && /^[A-Z]{3,}/.test(m) ? m.slice(0, i) : ''); }
  function msg(e) { return e && e.message ? e.message : String(e); }
  function warte(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  /* Ein Aufruf an fs, bei vorübergehender Belegung (EAGAIN, EBUSY) bis zu dreimal wiederholt */
  function fs(name, a, b) {
    var versuch = 0;
    function los() {
      return Promise.resolve().then(function () { return D.fs[name](a, b); }).catch(function (e) {
        var c = code(e);
        if ((c === 'EAGAIN' || c === 'EBUSY') && versuch < 3) { versuch++; return warte(40 * versuch).then(los); }
        throw e;
      });
    }
    return los();
  }
  function brauchtZugang() {
    return pruefung.then(function (ok) { if (!ok) throw fehler('KEIN_ZUGANG', V.grund()); });
  }
  function fehler(c, text) { var e = new Error(text); e.code = c; e.satz = true; return e; }
  /* Meldung ohne Rohtext: eigene Sätze (e.satz) zeigen wir, alles andere über ui.fehler. */
  function fehl(was, e, art) {
    if (e && e.satz) { ui.toast(e.message, art || 'fehler'); return; }
    if (ui.fehler) ui.fehler(was, e); else ui.toast(was + '.', 'fehler');
  }
  /* Recht «Dateien» (full-access): erst im Klick fragen, so wie 20-app.js es tut (LW.app.recht). Ohne LW.app wird es einfach versucht. */
  function rechtFrage(mitFrage) {
    if (LW.app && typeof LW.app.recht === 'function') return LW.app.recht('full-access', !!mitFrage);
    return Promise.resolve(true);
  }

  /* ---------- Pfade: der Vault-Ordner ist die einzige Wurzel ---------- */
  function normiere(p, alsOrdner) {
    p = String(p == null ? '' : p).trim();
    if (!p) throw fehler('PFAD', 'Es ist kein Pfad angegeben.');
    if (/[\u0000-\u001f\\]/.test(p)) throw fehler('PFAD', 'Der Pfad enthält ein nicht erlaubtes Zeichen.');
    if (p.charAt(0) !== '/' && p.slice(0, 2) !== '~/') p = '~/' + p;
    var kopf = p.charAt(0) === '/' ? '/' : '~/';
    var teile = p.slice(kopf.length).split('/'), aus = [];
    for (var i = 0; i < teile.length; i++) {
      if (teile[i] === '..') throw fehler('PFAD', '«..» ist in Pfaden nicht erlaubt.');
      if (teile[i] === '' || teile[i] === '.') continue;
      aus.push(teile[i]);
    }
    if (!aus.length) throw fehler('PFAD', alsOrdner ? 'Bitte einen Unterordner angeben, nicht den ganzen Home-Ordner.' : 'Der Pfad ist leer.');
    return kopf + aus.join('/');
  }
  V.ordner = function (id) {
    var d = def(einer(id));
    var w = LW.ablage && LW.ablage.gemerkt ? LW.ablage.gemerkt(d.merke, d.standard) : d.standard;
    try { return normiere(w || d.standard, true); } catch (e) { return d.standard; }
  };
  /* Setzt den Ordner eines Vaults (wird in der Ablage gemerkt). Wirft bei «..» oder zu weitem Ordner. Leert den Index dieses Vaults, wenn der Ordner wechselt. */
  V.setzeOrdner = function (pfad, id) {
    id = einer(id);
    var n = normiere(pfad, true);
    if (LW.ablage && LW.ablage.merke) LW.ablage.merke(def(id).merke, n);
    if (ixv(id).wurzel && ixv(id).wurzel !== n) V.leeren(id);
    return n;
  };
  /* Prüft, ob der Ordner da ist. -> Promise<true>, sonst Fehler mit Satz */
  V.ordnerPruefen = function (id) {
    var name;
    try { id = einer(id); name = def(id).name; } catch (e) { return Promise.reject(e); }
    return brauchtZugang().then(function () { return fs('stat', V.ordner(id)); }).then(function (st) {
      if (!st.isDirectory) throw fehler('KEIN_ORDNER', 'Das ist kein Ordner: ' + V.ordner(id));
      return true;
    }, function (e) {
      if (e.code === 'KEIN_ZUGANG' || e.code === 'KEIN_ORDNER') throw e;
      if (code(e) === 'ENOENT') throw fehler('ENOENT', 'Den Ordner ' + V.ordner(id) + ' (' + name + ') gibt es nicht. Ändere ihn mit «Ordner ändern».');
      if (code(e) === 'EPERM') throw fehler('EPERM', 'Die App darf den Ordner ' + V.ordner(id) + ' (' + name + ') nicht lesen. Unter «App und Dateien» kannst du das Recht erteilen.');
      throw e;
    });
  };
  /* Liegt der Pfad im Ordner eines Vaults (bei id: genau dieses), ist eine .md-Datei und hat keinen versteckten Teil? -> { id, p } oder null */
  function imVault(pfad, id) {
    var n, best = null;
    try { n = normiere(pfad, false); } catch (e) { return null; }
    if (!/\.md$/i.test(n)) return null;
    (id ? [id] : ids()).forEach(function (i) {
      if (!def(i)) return;
      var wurzel = V.ordner(i);
      if (n.indexOf(wurzel + '/') !== 0) return;
      var rel = n.slice(wurzel.length + 1).split('/');
      for (var k = 0; k < rel.length; k++) if (rel[k].charAt(0) === '.') return;
      if (!best || wurzel.length > best.w.length) best = { id: i, p: n, w: wurzel };
    });
    return best ? { id: best.id, p: best.p } : null;
  }
  V.imVault = function (pfad, id) { return !!imVault(pfad, id); };

  /* ---------- Text vorbereiten ---------- */
  var FALT = { 'ä': 'a', 'ö': 'o', 'ü': 'u', 'ß': 's', 'à': 'a', 'á': 'a', 'â': 'a', 'ã': 'a', 'å': 'a', 'æ': 'a', 'ç': 'c', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e',
    'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i', 'ñ': 'n', 'ò': 'o', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ø': 'o', 'œ': 'o', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ý': 'y', 'ÿ': 'y' };
  /* Kleinschreibung ohne Akzente, Umlaute auf den Grundbuchstaben, Zeilenwechsel zu Leerzeichen. Genau gleich lang wie der Eingang
     (so passen Fundstellen auf den Originaltext). */
  function falte(s) {
    s = String(s == null ? '' : s);
    var k = s.toLowerCase();
    if (k.length !== s.length) k = s.replace(/[^]/g, function (c) { var l = c.toLowerCase(); return l.length === c.length ? l : c; });
    return k.replace(/[^\u0000-\u007f]/g, function (c) { return FALT[c] || c; }).replace(/[\r\n\t ]/g, ' ');
  }
  V.falte = falte;

  function putze(s, behalteFett) {   // Markdown-Zeichen, die beim Lesen stören (behalteFett: **fett** bleibt stehen, für das Einfügen)
    s = s.replace(/!\[\[[^\]]*\]\]/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/%%[\s\S]*?%%/g, '')
      .replace(/\[\[([^\]|\n]*)\|([^\]\n]*)\]\]/g, '$2').replace(/\[\[([^\]|\n]*)\]\]/g, function (m, t) { return t.replace(/#.*/, '') || t; })
      .replace(/\[([^\]\n]*)\]\((?:[^)\n]*)\)/g, '$1');
    if (!behalteFett) s = s.replace(/(\*\*|__)(.+?)\1/g, '$2');
    return s.replace(/==(.+?)==/g, '$1');
  }
  function entferneAnfuehrung(w) { w = w.trim(); var a = w.charAt(0); if ((a === '"' || a === "'") && w.charAt(w.length - 1) === a) w = w.slice(1, -1); return w; }

  /* Eine Datei zerlegen. text = Inhalt, name = Dateiname ohne Ordner. -> Eintrag ohne pfad/mtime */
  function parse(text, name, roh) {   // roh: jeder Abschnitt behält auch seinen Rohtext (.r), nur zum Einfügen; nie im Index
    text = String(text == null ? '' : text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').normalize('NFC');
    var zeilen = text.split('\n'), fm = {}, tags = [], links = [], i = 0;
    if (zeilen[0] && zeilen[0].trim() === '---') {
      var ende = -1;
      for (var j = 1; j < zeilen.length && j < 400; j++) if (/^(---|\.\.\.)\s*$/.test(zeilen[j])) { ende = j; break; }
      if (ende > 0) {
        var schluessel = null;
        for (var k = 1; k < ende; k++) {
          var z = zeilen[k], m = /^([^\s:#-][^:]*?):\s*(.*)$/.exec(z), l = /^\s+-\s+(.*)$/.exec(z) || (schluessel && /^-\s+(.*)$/.exec(z));
          if (m) {
            schluessel = m[1].trim().toLowerCase();
            var w = m[2].trim();
            if (/^\[.*\]$/.test(w)) fm[schluessel] = w.slice(1, -1).split(',').map(entferneAnfuehrung).filter(Boolean).join(', ');
            else fm[schluessel] = entferneAnfuehrung(w);
          } else if (l && schluessel) {
            var alt = fm[schluessel] ? fm[schluessel] + ', ' : '';
            fm[schluessel] = alt + entferneAnfuehrung(l[1]);
          }
        }
        ['tags', 'tag'].forEach(function (s) {
          if (fm[s]) fm[s].split(/[,\s]+/).forEach(function (t) { t = t.replace(/^#/, ''); if (t && tags.indexOf(t) < 0) tags.push(t); });
        });
        i = ende + 1;
      }
    }
    var ab = [], akt = { h: '', l: 0, z: [] }, zaun = null;
    function zu() { var t = putze(akt.z.join('\n')).replace(/\n{3,}/g, '\n\n').trim(); if (akt.h || t) { var a = { h: akt.h, l: akt.l, t: t }; if (roh) a.r = akt.z.join('\n'); ab.push(a); } }
    var tagRe = /(?:^|[\s(,;])#([\p{L}\p{N}_\/-]+)/gu, linkRe = /(?<!!)\[\[([^\]|#\n]+?)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g;
    for (; i < zeilen.length; i++) {
      var s = zeilen[i], f = /^\s*(```|~~~)/.exec(s);
      if (f) { if (!zaun) zaun = f[1]; else if (zaun === f[1]) zaun = null; akt.z.push(s); continue; }
      if (zaun) { akt.z.push(s); continue; }
      var h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(s);
      if (h) { zu(); akt = { h: putze(h[2]).trim(), l: h[1].length, z: [] }; (function (roh) { var lm; linkRe.lastIndex = 0; while ((lm = linkRe.exec(roh))) addLink(lm[1]); })(h[2]); continue; }
      var tm; tagRe.lastIndex = 0;
      while ((tm = tagRe.exec(s))) if (/\p{L}/u.test(tm[1]) && tags.indexOf(tm[1]) < 0) tags.push(tm[1]);
      var lk; linkRe.lastIndex = 0;
      while ((lk = linkRe.exec(s))) addLink(lk[1]);
      akt.z.push(s);
    }
    zu();
    function addLink(t) { t = t.trim().replace(/^.*\//, ''); if (t && links.indexOf(t) < 0) links.push(t); }
    var titel = String(name || '').replace(/\.md$/i, '').normalize('NFC');
    var e = { titel: titel, tags: tags, links: links, fm: fm, ab: ab, voll: true };
    return faltEintrag(e);
  }
  V.parse = parse;
  /* gefaltete Felder (Suchtexte) neu rechnen; nach dem Laden aus der Datei nötig */
  function faltEintrag(e) {
    e.tn = falte(e.titel);
    e.tgN = falte(e.tags.join('\n'));
    e.lkN = falte(e.links.join('\n'));
    var fw = []; Object.keys(e.fm).forEach(function (k) { if (k !== 'tags' && k !== 'tag') fw.push(k + ' ' + e.fm[k]); });
    e.fmN = falte(fw.join('\n'));
    e.ab.forEach(function (a) { a.hn = falte(a.h); a.n = falte(a.t); });
    return e;
  }

  /* ---------- Index: je Vault einer ---------- */
  var IXS = {};                  // id -> { wurzel, d: Map(pfad -> Eintrag), stand }
  function ixv(id) { return IXS[id] || (IXS[id] = { wurzel: '', d: new Map(), stand: 0 }); }
  var LETZTE = {};               // id oder 'alle' -> Ergebnis des letzten Laufs (für die Statuszeile)
  var lauf = null;   // laufende Einlesung: { abbruch: bool, versprechen }
  V.leeren = function (id) { if (id && id !== 'alle') delete IXS[einer(id)]; else IXS = {}; };
  V.stand = function (voll, id) {   // voll: auch Abschnitte und Zeichen zählen (kostet etwas); id: ein Vault, sonst alle zusammen
    var wahl = id && id !== 'alle' ? [einer(id)] : ids(), n = 0, ab = 0, z = 0, st = 0, w = '';
    wahl.forEach(function (i) {
      var x = ixv(i); n += x.d.size; if (x.stand > st) st = x.stand; if (wahl.length === 1) w = x.wurzel;
      if (voll) x.d.forEach(function (e) { ab += e.ab.length; e.ab.forEach(function (a) { z += a.t.length; }); });
    });
    return { dateien: n, abschnitte: ab, zeichen: z, stand: st, wurzel: w, laeuft: !!lauf };
  };
  V.letzter = function (id) { return LETZTE[id || 'alle'] || null; };
  V.abbrechen = function () { if (lauf) lauf.abbruch = true; return !!lauf; };

  function relVon(wurzel, pfad) { return pfad.slice(wurzel.length + 1).normalize('NFC'); }

  /* Ordner durchlaufen: nur .md, keine Namen mit «.», keine Verknüpfungen. -> { dateien: [{pfad, rel}], ... } */
  function durchlaufe(wurzel, l, bericht) {
    var warteschlange = [{ pfad: wurzel, tiefe: 0 }], aktiv = 0, dateien = [], ordnerZahl = 0;
    return new Promise(function (fertig) {
      function weiter() {
        while (aktiv < PARALLEL && warteschlange.length && !l.abbruch) {
          if (ordnerZahl >= MAX_ORDNER || dateien.length >= MAX_DATEIEN) { bericht.gekappt = true; warteschlange.length = 0; break; }
          ordnerZahl++; aktiv++;
          (function (o) {
            fs('readdir', o.pfad).then(function (eintraege) {
              eintraege.forEach(function (e) {
                var n = e.name;
                if (n.charAt(0) === '.') { bericht.versteckt++; return; }
                if (e.isSymbolicLink) { bericht.verknuepfung++; return; }
                if (e.isDirectory) {
                  if (o.tiefe + 1 > MAX_TIEFE) { bericht.gekappt = true; return; }
                  warteschlange.push({ pfad: o.pfad + '/' + n, tiefe: o.tiefe + 1 });
                } else if (e.isFile) {
                  if (/\.md$/i.test(n)) dateien.push({ pfad: o.pfad + '/' + n });
                  else bericht.andere++;
                }
              });
            }, function (err) {
              bericht.fehlerOrdner.push({ pfad: o.pfad, code: code(err) || 'FEHLER', text: msg(err) });
            }).then(function () { aktiv--; weiter(); });
          })(warteschlange.shift());
        }
        if (!aktiv && (!warteschlange.length || l.abbruch)) fertig(dateien);
      }
      weiter();
    });
  }

  /* Liest einen Vault in kleinen Gruppen. Ruft fortschritt({vault, phase, gesamt, geprueft, gelesen, fehler, abgebrochen}) auf (höchstens alle 100 ms).
     opt: { vault: 'bfs' | 'didaktik' | 'aufgaben' | 'alle' (Standard: alle, nacheinander), signal (AbortSignal), speichern: true (Index danach in Daten/), parallel }
     -> Promise<{ dateien, neu, geaendert, unveraendert, entfernt, uebersprungen:{versteckt,verknuepfung,andere}, fehler:[{pfad,code}], fehlerOrdner, abgebrochen, gekappt, ms, vaults:{id: Ergebnis}, fehlerVaults:[{id,text}] }>
     Bei «alle» bleibt ein fehlender Ordner ein Eintrag in fehlerVaults; die anderen Vaults werden trotzdem gelesen. Bei einem einzelnen Vault wirft ein fehlender Ordner. */
  function indexiereEins(id, l, fortschritt, opt) {
    var t0 = Date.now(), parallel = opt.parallel || PARALLEL, X, wurzel;
    var bericht = { versteckt: 0, verknuepfung: 0, andere: 0, fehlerOrdner: [], gekappt: false };
    var ergebnis = { vault: id, dateien: 0, neu: 0, geaendert: 0, unveraendert: 0, entfernt: 0, uebersprungen: bericht, fehler: [], fehlerOrdner: bericht.fehlerOrdner, abgebrochen: false, gekappt: false, ms: 0 };
    var letzterRuf = 0, gelesen = 0, geprueft = 0, gesamt = 0;
    function melde(phase, erzwingen) {
      if (!fortschritt) return;
      var jetzt = Date.now();
      if (!erzwingen && jetzt - letzterRuf < 100) return;
      letzterRuf = jetzt;
      try { fortschritt({ vault: id, phase: phase, gesamt: gesamt, geprueft: geprueft, gelesen: gelesen, fehler: ergebnis.fehler.length, abgebrochen: l.abbruch }); } catch (e) { console.warn('Vault-Fortschritt:', msg(e)); }
    }
    return V.ordnerPruefen(id).then(function () {
      wurzel = V.ordner(id);
      X = ixv(id);
      if (X.wurzel !== wurzel) { X = IXS[id] = { wurzel: wurzel, d: new Map(), stand: 0 }; }
      melde('ordner', true);
      return durchlaufe(wurzel, l, bericht).then(function (dateien) {
        gesamt = dateien.length;
        melde('dateien', true);
        var gesehen = new Set(), naechste = 0, aktiv = 0;
        return new Promise(function (fertig) {
          function los() {
            while (aktiv < parallel && naechste < dateien.length && !l.abbruch) {
              aktiv++;
              (function (d) {
                einlesen(d).catch(function (e) {
                  ergebnis.fehler.push({ pfad: d.pfad, code: code(e) || 'FEHLER', text: msg(e) });
                  X.d.delete(d.pfad);
                }).then(function () { aktiv--; geprueft++; melde('dateien'); los(); });
              })(dateien[naechste++]);
            }
            if (!aktiv && (naechste >= dateien.length || l.abbruch)) fertig();
          }
          function einlesen(d) {
            gesehen.add(d.pfad);
            return fs('stat', d.pfad).then(function (st) {
              if (!st.isFile) return;   // Verknüpfung oder etwas anderes: nicht lesen
              var alt = X.d.get(d.pfad);
              if (alt && alt.mtime === st.mtimeMs && alt.size === st.size) { ergebnis.unveraendert++; return; }
              var name = d.pfad.slice(d.pfad.lastIndexOf('/') + 1);
              var neu;
              if (st.size > MAX_BYTES) { neu = parse('', name); neu.voll = false; return fertigEintrag(neu); }
              return fs('readFile', d.pfad, 'utf8').then(function (text) { gelesen++; return fertigEintrag(parse(text, name)); });
              function fertigEintrag(e) {
                e.pfad = d.pfad; e.rel = relVon(wurzel, d.pfad); e.mtime = st.mtimeMs; e.size = st.size;
                if (alt) ergebnis.geaendert++; else ergebnis.neu++;
                X.d.set(d.pfad, e);
              }
            });
          }
          los();
        }).then(function () {
          ergebnis.abgebrochen = l.abbruch;
          if (!l.abbruch) {   // Gelöschtes entfernen, ausser unter Ordnern, die sich nicht lesen liessen
            var gesperrt = bericht.fehlerOrdner.map(function (f) { return f.pfad + '/'; });
            Array.from(X.d.keys()).forEach(function (p) {
              if (gesehen.has(p)) return;
              for (var i = 0; i < gesperrt.length; i++) if (p.indexOf(gesperrt[i]) === 0) return;
              X.d.delete(p); ergebnis.entfernt++;
            });
          }
          X.stand = Date.now();
          ergebnis.dateien = X.d.size; ergebnis.gekappt = bericht.gekappt;
          melde('fertig', true);
          if (opt.speichern && (ergebnis.neu || ergebnis.geaendert || ergebnis.entfernt) && !ergebnis.abgebrochen) {
            return V.speichereIndex(id).then(function () { ergebnis.gespeichert = true; }, function (e) { ergebnis.speicherfehler = msg(e); });
          }
        });
      });
    }).then(function () { ergebnis.ms = Date.now() - t0; LETZTE[id] = ergebnis; return ergebnis; });
  }
  V.indexieren = function (fortschritt, opt) {
    if (lauf) return lauf.versprechen;
    opt = opt || {};
    var wahl = opt.vault && opt.vault !== 'alle' ? opt.vault : 'alle', liste;
    try { liste = wahl === 'alle' ? ids() : [einer(wahl)]; } catch (e) { return Promise.reject(e); }
    var l = lauf = { abbruch: false }, t0 = Date.now();
    if (opt.signal) { if (opt.signal.aborted) l.abbruch = true; else if (opt.signal.addEventListener) opt.signal.addEventListener('abort', function () { l.abbruch = true; }); }
    l.versprechen = brauchtZugang().then(function () {
      var ergs = {}, fehlerVaults = [], erster = null, reihe = Promise.resolve();
      liste.forEach(function (id) {
        reihe = reihe.then(function () {
          if (l.abbruch && liste.length > 1) return;
          return indexiereEins(id, l, fortschritt, opt).then(function (r) { ergs[id] = r; }, function (e) {
            if (liste.length === 1) throw e;
            if (!erster) erster = e;
            fehlerVaults.push({ id: id, text: msg(e) });
          });
        });
      });
      return reihe.then(function () {
        var got = Object.keys(ergs);
        if (!got.length && erster) throw erster;
        var summe;
        if (liste.length === 1) summe = ergs[liste[0]];
        else {
          summe = { dateien: 0, neu: 0, geaendert: 0, unveraendert: 0, entfernt: 0, uebersprungen: { versteckt: 0, verknuepfung: 0, andere: 0 }, fehler: [], fehlerOrdner: [], abgebrochen: l.abbruch, gekappt: false, ms: 0 };
          got.forEach(function (i) {
            var r = ergs[i];
            ['dateien', 'neu', 'geaendert', 'unveraendert', 'entfernt'].forEach(function (k) { summe[k] += r[k]; });
            ['versteckt', 'verknuepfung', 'andere'].forEach(function (k) { summe.uebersprungen[k] += r.uebersprungen[k]; });
            summe.fehler = summe.fehler.concat(r.fehler); summe.fehlerOrdner = summe.fehlerOrdner.concat(r.fehlerOrdner);
            if (r.gekappt) summe.gekappt = true;
            if (r.abgebrochen) summe.abgebrochen = true;
          });
        }
        summe.vaults = ergs; summe.fehlerVaults = fehlerVaults; summe.ms = Date.now() - t0;
        LETZTE.alle = summe;
        return summe;
      });
    }).then(function (r) { lauf = null; return r; }, function (e) { lauf = null; throw e; });
    return l.versprechen;
  };

  /* ---------- Index je Vault in einer Datei zwischenspeichern (abgetrennt, darf fehlen) ---------- */
  function indexPfad(id) {
    var b = LW.app && LW.app.ordner && LW.app.ordner.basis;
    return (b ? b + '/Daten' : INDEX_ORDNER) + '/' + def(einer(id)).datei;
  }
  V.indexPfad = indexPfad;
  V.speichereIndex = function (id) {
    var pfad, dir, X;
    try { id = einer(id); pfad = indexPfad(id); dir = pfad.slice(0, pfad.lastIndexOf('/')); X = ixv(id); } catch (e) { return Promise.reject(e); }
    return brauchtZugang().then(function () {
      var liste = [];
      X.d.forEach(function (e) {
        liste.push({ pfad: e.pfad, rel: e.rel, titel: e.titel, mtime: e.mtime, size: e.size, voll: e.voll, tags: e.tags, links: e.links, fm: e.fm,
          ab: e.ab.map(function (a) { return { h: a.h, l: a.l, t: a.t }; }) });
      });
      var text = JSON.stringify({ v: INDEX_VERSION, wurzel: X.wurzel, stand: X.stand, dateien: liste });
      return fs('mkdir', dir, { recursive: true }).then(function () { return D.fs.writeFile(pfad + '.tmp', text, 'utf8'); }).then(function () { return D.fs.rename(pfad + '.tmp', pfad); }).then(function () { return text.length; });
    });
  };
  /* -> Promise<bool>: true, wenn ein passender Index geladen wurde (gleicher Ordner, gleiche Version). Ohne id: alle drei, true wenn mindestens einer. */
  V.ladeIndex = function (id) {
    if (!id || id === 'alle') return Promise.all(ids().map(function (i) { return V.ladeIndex(i); })).then(function (r) { return r.some(Boolean); });
    var pfad;
    try { pfad = indexPfad(einer(id)); } catch (e) { return Promise.resolve(false); }
    return brauchtZugang().then(function () { return fs('readFile', pfad, 'utf8'); }).then(function (text) {
      var d = JSON.parse(text);
      if (!d || d.v !== INDEX_VERSION || d.wurzel !== V.ordner(id) || !Array.isArray(d.dateien)) return false;
      var neu = new Map();
      d.dateien.forEach(function (e) { e.ab = e.ab || []; e.tags = e.tags || []; e.links = e.links || []; e.fm = e.fm || {}; neu.set(e.pfad, faltEintrag(e)); });
      IXS[id] = { wurzel: d.wurzel, d: neu, stand: d.stand || 0 };
      return true;
    }).catch(function () { return false; });
  };
  /* ---------- Suche ---------- */
  function maskiere(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function varianten(w) {
    var s = falte(w).replace(/\s+/g, ' ').trim(), aus = [s];
    if (s.length >= 4) {   // «ue» = «ü», «ss» = «ß»: die Kurzformen finden auch die Umlaut-Schreibweise im Text
      var a = s.replace(/ae|oe|ue/g, function (m) { return m.charAt(0); }), b = s.replace(/ss/g, 's'), c = a.replace(/ss/g, 's');
      [a, b, c].forEach(function (x) { if (x.length >= 2 && aus.indexOf(x) < 0) aus.push(x); });
    }
    return aus;
  }
  /* Anfrage in Wörter und Phrasen zerlegen. Phrase: «…», "…", „…“. */
  function zerlege(q) {
    var re = /«([^»]*)»|"([^"]*)"|„([^“”"]*)[“”"]|“([^”]*)”|(\S+)/g, m, aus = [];
    q = String(q == null ? '' : q).normalize('NFC');
    while ((m = re.exec(q))) {
      var phrase = m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] != null ? m[3] : m[4];
      var wort = phrase != null ? phrase : m[5].replace(/["«»„“”]/g, '');
      var v = varianten(wort);
      if (!v[0]) continue;
      var tok = { roh: wort.trim(), phrase: phrase != null && /\s/.test(phrase.trim()), v: v, v0: v[0] };
      if (tok.phrase) tok.re = new RegExp(v.map(function (x) { return x.split(' ').map(maskiere).join('\\s+'); }).join('|'), 'g');
      aus.push(tok);
    }
    return aus;
  }
  function finde(n, tok, von) {
    if (tok.re) { tok.re.lastIndex = von; var m = tok.re.exec(n); return m ? { i: m.index, len: m[0].length } : null; }
    var best = null;
    for (var k = 0; k < tok.v.length; k++) {
      var i = n.indexOf(tok.v[k], von);
      if (i >= 0 && (!best || i < best.i)) best = { i: i, len: tok.v[k].length };
    }
    return best;
  }
  function hat(n, tok) { return !!n && !!finde(n, tok, 0); }
  function zaehle(n, tok, deckel) {
    var c = 0, p = 0, m;
    while (c < deckel && (m = finde(n, tok, p))) { c++; p = m.i + Math.max(1, m.len); }
    return c;
  }
  /* Bereiche [von, bis) aller Fundstellen im Text (für die Hervorhebung) */
  function bereiche(text, toks, max) {
    var n = falte(text);
    if (n.length !== text.length) return [];
    var r = [];
    toks.forEach(function (tok) {
      var p = 0, m, z = 0;
      while (z < (max || 40) && (m = finde(n, tok, p))) { r.push([m.i, m.i + Math.max(1, m.len)]); p = m.i + Math.max(1, m.len); z++; }
    });
    r.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var aus = [];
    r.forEach(function (x) { var l = aus[aus.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else aus.push([x[0], x[1]]); });
    return aus;
  }
  V.bereiche = function (text, q) { return bereiche(text, zerlege(q)); };

  function ausschnittAus(a, toks, laenge) {
    var best = -1;
    toks.forEach(function (tok) { var m = finde(a.n, tok, 0); if (m && (best < 0 || m.i < best)) best = m.i; });
    var t = a.t, von = best < 0 ? 0 : Math.max(0, best - 60);
    if (von > 0) { var sp = t.indexOf(' ', von); if (sp >= 0 && sp - von < 20) von = sp + 1; }
    var bis = Math.min(t.length, von + laenge);
    var s = t.slice(von, bis).replace(/\s+/g, ' ').trim();
    var vor = von > 0 ? '… ' : '', nach = bis < t.length ? ' …' : '';
    var text = vor + s + nach;
    return { ausschnitt: text, markiert: bereiche(text, toks, 10) };
  }

  /* Eine Datei bewerten. -> Treffer oder null (nicht alle Wörter vorhanden) */
  function bewerte(e, toks) {
    var datei = 0, sec = e.ab.map(function () { return { s: 0, alle: 0, kopf: false, text: false }; }), fundort = {};
    for (var t = 0; t < toks.length; t++) {
      var tok = toks[t], da = false;
      if (hat(e.tn, tok)) {
        datei += 40; da = true; fundort.titel = true;
        if (e.tn === tok.v0) datei += 40; else if (e.tn.indexOf(tok.v0) === 0) datei += 10;
      }
      if (hat(e.tgN, tok)) { datei += 12; da = true; fundort.tag = true; }
      if (hat(e.fmN, tok)) { datei += 8; da = true; fundort.feld = true; }
      if (hat(e.lkN, tok)) { datei += 6; da = true; fundort.link = true; }
      for (var i = 0; i < e.ab.length; i++) {
        var a = e.ab[i], s = 0, treffer = false;
        if (a.hn && hat(a.hn, tok)) { s += 20; treffer = true; sec[i].kopf = true; }
        var c = zaehle(a.n, tok, 5);
        if (c) { s += 2 * c; treffer = true; sec[i].text = true; }
        if (treffer) { sec[i].s += s; sec[i].alle++; da = true; }
      }
      if (!da) return null;
    }
    if (toks.length > 1 && e.tn === toks.map(function (x) { return x.v0; }).join(' ')) datei += 40;
    var beste = 0, bestPunkte = -1, andere = 0;
    for (var j = 0; j < sec.length; j++) {
      var p = sec[j].s + (sec[j].alle === toks.length ? 10 : 0);
      if (sec[j].alle) andere++;
      if (p > bestPunkte) { bestPunkte = p; beste = j; }
    }
    if (!sec.length) return { pfad: e.pfad, rel: e.rel, titel: e.titel, abschnitt: '', abschnittMarkiert: [], abschnittNr: -1, ausschnitt: '', markiert: [], punkte: datei, fundort: Object.keys(fundort), tags: e.tags };
    var ab = e.ab[beste], aus = ausschnittAus(ab, toks, 170);
    var ort = sec[beste].text ? 'text' : sec[beste].kopf ? 'ueberschrift' : fundort.titel ? 'titel' : fundort.tag ? 'tag' : fundort.feld ? 'feld' : 'link';
    return { pfad: e.pfad, rel: e.rel, titel: e.titel, abschnitt: ab.h, abschnittMarkiert: ab.h ? bereiche(ab.h, toks, 10) : [], abschnittNr: beste, ausschnitt: aus.ausschnitt, markiert: aus.markiert,
      punkte: datei + Math.max(0, bestPunkte) + Math.min(5, Math.max(0, andere - 1)), fundort: ort, tags: e.tags };
  }
  /* suche(q, opt) -> Treffer-Liste (nach Punkten, höchste zuerst), mit Eigenschaft .gesamt (alle Treffer, auch wenn nur opt.max gezeigt werden)
     Wörter UND, Teilwörter, Gross/klein und Umlaute egal, «Phrase» in Anführungszeichen. opt.max (50). opt.vault: ein Vault oder 'alle' (Standard).
     Jeder Treffer trägt vault (id), vaultName und ordner (Ordner der Notiz im Vault, '' im Hauptordner). */
  V.suche = function (q, opt) {
    opt = opt || {};
    var toks = zerlege(q), out = [], wahl;
    try { wahl = opt.vault && opt.vault !== 'alle' ? [einer(opt.vault)] : ids(); } catch (e) { wahl = []; }
    if (!toks.length) { out.gesamt = 0; return out; }
    wahl.forEach(function (id) {
      var name = def(id).name;
      ixv(id).d.forEach(function (e) {
        var r = bewerte(e, toks);
        if (!r) return;
        r.vault = id; r.vaultName = name;
        var i = e.rel.lastIndexOf('/'); r.ordner = i > 0 ? e.rel.slice(0, i) : '';
        out.push(r);
      });
    });
    out.sort(function (a, b) { return b.punkte - a.punkte || (a.titel < b.titel ? -1 : a.titel > b.titel ? 1 : 0); });
    var gesamt = out.length;
    out = out.slice(0, opt.max || 50);
    out.gesamt = gesamt;
    return out;
  };
  function eintragVon(pfad) {
    var l = ids();
    for (var i = 0; i < l.length; i++) { var e = ixv(l[i]).d.get(pfad); if (e) return { e: e, id: l[i] }; }
    return null;
  }
  /* Abschnitt aus dem Index (ohne Dateizugriff): -> { pfad, rel, titel, abschnitt, text, tags, vault, vaultName } oder null */
  V.abschnitt = function (pfad, nr) {
    var f = eintragVon(pfad);
    if (!f) return null;
    var e = f.e, k = { pfad: e.pfad, rel: e.rel, titel: e.titel, tags: e.tags, vault: f.id, vaultName: def(f.id).name };
    if (!e.ab.length) { k.abschnitt = ''; k.text = ''; return k; }
    var a = e.ab[Math.max(0, Math.min(nr | 0, e.ab.length - 1))];
    k.abschnitt = a.h; k.text = a.t;
    return k;
  };
  /* Die ganze Notiz aus dem Index: Überschriften als Markdown-Zeilen, dazwischen der Text -> { …wie abschnitt(), text } oder null */
  V.notiz = function (pfad) {
    var f = eintragVon(pfad);
    if (!f) return null;
    var e = f.e;
    return { pfad: e.pfad, rel: e.rel, titel: e.titel, tags: e.tags, vault: f.id, vaultName: def(f.id).name, abschnitt: '',
      text: e.ab.map(function (a) { return (a.h ? new Array((a.l || 1) + 1).join('#') + ' ' + a.h + (a.t ? '\n\n' : '') : '') + a.t; }).join('\n\n') };
  };

  /* ---------- Datei lesen, nur in einem Vault ---------- */
  /* lese(pfad) -> Promise<{ pfad, rel, titel, text, vault }>. Lehnt ab, was ausserhalb der drei Vault-Ordner liegt («..», fremder Ordner, versteckte Teile,
     keine .md-Datei) oder eine Verknüpfung ist. */
  V.lese = function (pfad) {
    var w = imVault(pfad);
    if (!w) return Promise.reject(fehler('AUSSERHALB', 'Diese Datei liegt in keinem der drei Vault-Ordner oder ist keine Markdown-Datei und wird nicht gelesen.'));
    var p = w.p, id = w.id;
    return brauchtZugang().then(function () { return fs('lstat', p); }).then(function (st) {
      if (st.isSymbolicLink) throw fehler('AUSSERHALB', 'Verknüpfungen werden nicht gelesen.');
      if (!st.isFile) throw fehler('KEINE_DATEI', 'Das ist keine Datei.');
      if (typeof D.fs.realpath !== 'function') return null;
      return Promise.all([fs('realpath', p), fs('realpath', V.ordner(id))]).then(function (r) {
        if (r[0].indexOf(r[1] + '/') !== 0) throw fehler('AUSSERHALB', 'Diese Datei liegt nicht im Vault-Ordner.');
      });
    }).then(function () { return fs('readFile', p, 'utf8'); }).then(function (text) {
      return { pfad: p, vault: id, rel: relVon(V.ordner(id), p), titel: p.slice(p.lastIndexOf('/') + 1).replace(/\.md$/i, '').normalize('NFC'), text: String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n') };
    });
  };

  /* ---------- Markdown zu einfachem Text ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function inline(s) {   // s ist schon maskiert
    return s.replace(/\*\*(.+?)\*\*|__(.+?)__/g, function (m, a, b) { return '<strong>' + (a || b) + '</strong>'; })
      .replace(/(^|[\s(])\*([^*\s](?:[^*]*[^*\s])?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])_([^_\s](?:[^_]*[^_\s])?)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '$1').replace(/~~(.+?)~~/g, '$1');
  }
  /* mdZuHtml(md) -> { html, text }. Nur Absätze, fett (<strong>) und kursiv (<em>): Überschriften werden fette Absätze, Aufzählungen Absätze mit «• »
     (nummerierte mit «1. »), Tabellenzeilen Absätze mit « · », Zitat- und Callout-Zeichen fallen weg, Links, Einbettungen und Kommentare ebenso. */
  V.mdZuHtml = function (md) {
    var zeilen = putze(String(md == null ? '' : md).replace(/\r\n?/g, '\n'), true).split('\n'), aus = [], buf = [], zaun = null;
    function fluss() { if (buf.length) { aus.push({ s: buf.join(' ') }); buf = []; } }
    zeilen.forEach(function (roh) {
      var z = roh, f = /^\s*(```|~~~)/.exec(z), m;
      if (f) { fluss(); zaun = zaun ? null : f[1]; return; }
      if (zaun) { if (z.trim()) aus.push({ s: z.replace(/\s+$/, '') }); return; }
      if (/^\s*>/.test(z)) z = z.replace(/^(\s*>\s?)+/, '').replace(/^\[![^\]]*\][+-]?\s*/, '');
      if (!z.trim()) { fluss(); return; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(z)) { fluss(); return; }
      if ((m = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(z))) { fluss(); aus.push({ s: m[2], fett: true }); return; }
      if (/^\s*\|.*\|\s*$/.test(z)) {
        fluss();
        if (/^[\s|:-]+$/.test(z)) return;
        aus.push({ s: z.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }).filter(Boolean).join(' · ') });
        return;
      }
      if ((m = /^(\s*)[-*+]\s+(.*)$/.exec(z))) {
        fluss();
        var r = m[2], k = /^\[( |x|X)\]\s+(.*)$/.exec(r);
        aus.push({ s: (k ? (k[1] === ' ' ? '☐ ' : '☑ ') + k[2] : (m[1].length >= 2 ? '– ' : '• ') + r) });
        return;
      }
      if ((m = /^\s*(\d+)[.)]\s+(.*)$/.exec(z))) { fluss(); aus.push({ s: m[1] + '. ' + m[2] }); return; }
      buf.push(z.trim());
    });
    fluss();
    var teile = aus.filter(function (a) { return a.s.trim(); }).map(function (a) { var h = inline(esc(a.s.trim())); return a.fett ? '<strong>' + h + '</strong>' : h; });
    var html = teile.map(function (h) { return '<p>' + h + '</p>'; }).join('');
    var text = teile.map(function (h) { return h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }).join('\n\n');
    return { html: html, text: text };
  };

  /* ---------- Markdown zu echten Blöcken (U3a, UX-03) ---------- */
  /* Wie inline(), aber mit den Zeichen des Modells: fett <b>, kursiv <i>. s ist schon maskiert (LW.esc). */
  function inlineModell(s) {
    return s.replace(/\*\*(.+?)\*\*|__(.+?)__/g, function (m, a, b) { return '<b>' + (a || b) + '</b>'; })
      .replace(/(^|[\s(])\*([^*\s](?:[^*]*[^*\s])?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>')
      .replace(/(^|[\s(])_([^_\s](?:[^_]*[^_\s])?)_(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>')
      .replace(/`([^`]+)`/g, '$1').replace(/~~(.+?)~~/g, '$1');
  }
  var MAX_SPALTEN = 12;   // wie 30-tabellen.js
  /* mdZuBloecken(md) -> [Modellblock]. Eine Quelle für Vorschau und Einfügen.
     # / ## / ### (und tiefer) -> Absätze der Vorlagen u1 / u2 / u3; «- » «* » «+ » -> Absätze mit liste { art: 'punkt' }, «1. » -> liste { art: 'nummer' }
     (Einzug ab 2 Leerzeichen: ebene 1 bis 3); Aufgaben «- [ ]» behalten ☐/☑ vor dem Text. Tabellenzeilen «| … |» -> Block «tabelle»
     (kopfzeilen 1, wenn die zweite Zeile die Trennlinie ist). Fett und kursiv -> <b>/<i>, alles andere Text, maskiert über LW.esc.
     Zitat- und Callout-Zeichen, Links, Einbettungen und Kommentare fallen weg wie bei mdZuHtml. Kein Block trägt «fassung» (Vault-Text ist für alle). */
  V.mdZuBloecken = function (md) {
    var zeilen = putze(String(md == null ? '' : md).replace(/\r\n?/g, '\n'), true).split('\n'), aus = [], buf = [], zaun = null, tab = null;
    function absatz(text, vorlage, liste, roh) {
      text = String(text).trim();
      if (!text) return;
      var b = LW.neuerBlock(vorlage || 'standard', roh ? LW.esc(text) : inlineModell(LW.esc(text)));
      if (liste) b.liste = liste;
      aus.push(b);
    }
    function fluss() { if (buf.length) { absatz(buf.join(' ')); buf = []; } }
    function tabZu() {
      if (!tab) return;
      var n = 0;
      tab.zeilen.forEach(function (z) { if (z.length > n) n = z.length; });
      if (n) {
        var tb = { id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: tab.kopf ? 1 : 0, spalten: [], zeilen: [] };
        for (var c = 0; c < n; c++) tb.spalten.push(1);
        tab.zeilen.forEach(function (z) {
          var zeile = [];
          for (var c = 0; c < n; c++) zeile.push({ html: z[c] ? inlineModell(LW.esc(z[c])) : '', cs: 1, rs: 1 });
          tb.zeilen.push(zeile);
        });
        aus.push(tb);
      }
      tab = null;
    }
    function zellen(z) {
      var teile = z.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(function (c) { return c.replace(/\\\|/g, '|').trim(); });
      if (teile.length > MAX_SPALTEN) teile = teile.slice(0, MAX_SPALTEN - 1).concat([teile.slice(MAX_SPALTEN - 1).filter(Boolean).join(' · ')]);
      return teile;
    }
    zeilen.forEach(function (roh) {
      var z = roh, f = /^\s*(```|~~~)/.exec(z), m;
      if (f) { fluss(); tabZu(); zaun = zaun ? null : f[1]; return; }
      if (zaun) { absatz(z.replace(/\s+$/, ''), 'standard', null, true); return; }
      if (/^\s*>/.test(z)) z = z.replace(/^(\s*>\s?)+/, '').replace(/^\[![^\]]*\][+-]?\s*/, '');
      if (/^\s*\|.*\|\s*$/.test(z)) {
        fluss();
        if (/^[\s|:-]+$/.test(z)) { if (tab && tab.zeilen.length === 1 && !tab.trenner) { tab.kopf = true; tab.trenner = true; } return; }
        if (!tab) tab = { zeilen: [], kopf: false, trenner: false };
        tab.zeilen.push(zellen(z));
        return;
      }
      tabZu();
      if (!z.trim()) { fluss(); return; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(z)) { fluss(); return; }
      if ((m = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(z))) { fluss(); absatz(m[2], 'u' + Math.min(3, m[1].length)); return; }
      if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(z))) {
        fluss();
        var ebene = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), r = m[3], k = /^\[( |x|X)\]\s+(.*)$/.exec(r);
        var art = /\d/.test(m[2]) ? 'nummer' : 'punkt';
        if (k && art === 'punkt') r = (k[1] === ' ' ? '☐ ' : '☑ ') + k[2];
        absatz(r, 'standard', { art: art, ebene: ebene });
        return;
      }
      buf.push(z.trim());
    });
    fluss(); tabZu();
    return aus;
  };

  /* V.inhalt(treffer, umfang) -> Promise<{ md, titel, abschnitt, rel, vault, vaultName, ausDatei }>. umfang: 'abschnitt' (Standard) oder 'notiz'.
     Liest wenn möglich die Datei selbst (dort steht fett noch drin) und fällt sonst auf den Index zurück. Schreibt nichts. */
  V.inhalt = function (t, umfang) {
    var ganz = umfang === 'notiz', idx = ganz ? V.notiz(t.pfad) : V.abschnitt(t.pfad, t.abschnittNr);
    if (!idx) return Promise.resolve(null);
    var aus = { titel: idx.titel, rel: idx.rel, vault: idx.vault, vaultName: idx.vaultName, abschnitt: idx.abschnitt };
    function ausIndex() {
      aus.md = ganz ? '# ' + idx.titel + '\n\n' + idx.text : (idx.abschnitt ? '# ' + idx.abschnitt + '\n\n' : '') + idx.text; aus.ausDatei = false; return aus;
    }
    var ix0 = eintragVon(t.pfad), a0 = !ganz && ix0 && ix0.e.ab.length ? ix0.e.ab[Math.max(0, Math.min(t.abschnittNr | 0, ix0.e.ab.length - 1))] : null;
    return V.lese(t.pfad).then(function (f) {
      var e = parse(f.text, t.pfad.slice(t.pfad.lastIndexOf('/') + 1), true), kopf = function (a) { return a.h ? new Array((a.l || 1) + 1).join('#') + ' ' + a.h + '\n\n' : ''; };
      if (ganz) { aus.md = '# ' + idx.titel + '\n\n' + e.ab.map(function (a) { return kopf(a) + a.r; }).join('\n\n'); aus.ausDatei = true; return aus; }
      var a = null, i;
      if (a0 && e.ab[t.abschnittNr | 0] && e.ab[t.abschnittNr | 0].h === a0.h) a = e.ab[t.abschnittNr | 0];
      else if (a0) for (i = 0; i < e.ab.length; i++) if (e.ab[i].h === a0.h) { a = e.ab[i]; break; }
      if (!a) return ausIndex();
      aus.md = kopf(a) + a.r; aus.ausDatei = true; return aus;
    }, ausIndex);
  };

  /* ---------- Zitat und Text einfügen ---------- */
  /* zitat(treffer) -> { html, text, quelle }. Der Text kommt aus dem Index; HTML ist maskiert (LW.esc). */
  V.zitat = function (t) {
    var a = V.abschnitt(t.pfad, t.abschnittNr);
    if (!a) return null;
    var quelle = 'Vault: ' + a.titel + (a.abschnitt ? ' › ' + a.abschnitt : '') + ' (' + a.vaultName + ': ' + a.rel + ')';
    var absaetze = (a.text || a.abschnitt || a.titel).split(/\n{2,}/).map(function (s) { return s.replace(/\n/g, ' ').trim(); }).filter(Boolean);
    var html = '<blockquote>' + absaetze.map(function (s) { return '<p>' + LW.esc(s) + '</p>'; }).join('') + '</blockquote><p><em>' + LW.esc(quelle) + '</em></p>';
    return { html: html, text: absaetze.join('\n\n') + '\n\n' + quelle, quelle: quelle };
  };
  function inZwischenablage(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return kopierAlt(text); });
    return Promise.resolve(kopierAlt(text));
  }
  function kopierAlt(text) {
    try {
      var ta = el('textarea', { style: { position: 'fixed', left: '-9999px' } }); ta.value = text; document.body.appendChild(ta); ta.select();
      var ok = document.execCommand && document.execCommand('copy'); ta.remove(); return !!ok;
    } catch (e) { return false; }
  }
  /* Schnittstelle zum Kern: LW.einfuegenHtml(html, opt) -> true/false, falls es sie gibt (siehe EINBAU-vault.md). Gibt es sie nicht, geht der Text in die Zwischenablage.
     -> Promise<'eingefuegt'|'kopiert'|'nichts'> */
  function ablegen(html, text, opt, was) {
    if (typeof LW.einfuegenHtml === 'function') {
      var r;
      try { r = LW.einfuegenHtml(html, opt); }
      catch (e) { fehl(was + ' liess sich nicht einfügen', e); return Promise.resolve('nichts'); }
      return Promise.resolve(r).then(function (ok) {
        if (ok === false) { ui.toast(was + ' liess sich nicht einfügen. Setz den Cursor in einen Text und versuch es nochmals.', 'hinweis'); return 'nichts'; }
        return 'eingefuegt';
      });
    }
    return inZwischenablage(text).then(function (ok) {
      if (ok) { ui.toast(was + ' ist in der Zwischenablage (Einfügen mit ⌘V). Direktes Einfügen ist noch nicht verfügbar.', 'hinweis'); return 'kopiert'; }
      ui.toast(was + ' liess sich weder einfügen noch kopieren.', 'fehler'); return 'nichts';
    });
  }
  V.zitatEinfuegen = function (t) {
    var z = V.zitat(t);
    if (!z) return Promise.resolve('nichts');
    return ablegen(z.html, z.text, { vorlage: 'zitat', text: z.text, quelle: z.quelle }, 'Das Zitat');
  };
  /* ---------- Blöcke an der Schreibmarke einfügen (U3a) ---------- */
  /* Die letzte Schreibmarke im Text (E.merkeAuswahl: { a, b } mit block, zelle, pos). Gebraucht, wenn der Fokus im grossen Fenster steht. */
  var marke = null;
  LW.an('auswahl', function () { var E = LW.editor, m = E && E.merkeAuswahl ? E.merkeAuswahl() : null; if (m) marke = m; });
  LW.an('doc-geladen', function () { marke = null; });
  /* Steht die Auswahl jetzt im Text, gilt sie und wird gemerkt (das Ereignis «auswahl» kommt erst ~80 ms nach der letzten Änderung, 10-editor.js). */
  function markeJetzt() { var E = LW.editor, m = E && E.merkeAuswahl ? E.merkeAuswahl() : null; if (m) marke = m; return marke; }
  function istLeer(html) { return !String(html || '').replace(/<br\s*\/?>/gi, '').trim(); }
  function klon(b) { var k = JSON.parse(JSON.stringify(b)); k.id = LW.neueId('b'); return k; }
  /* bloeckeEinfuegen(bloecke, m) -> true/false. Ein eigener Rückgängig-Schritt «Vault-Text einfügen».
     Ort: Steht die Schreibmarke in einem leeren Absatz, ersetzen die Blöcke ihn; ganz am Anfang eines Absatzes kommen sie davor; sonst danach
     (in einer Tabelle: nach der Tabelle). Ein Absatz wird nicht geteilt. Weg wie 30-tabellen.js: neue Liste in den Rahmen setzen (story-sicher). */
  function bloeckeEinfuegen(bloecke, m) {
    var E = LW.editor;
    if (E && E.syncAusDom) E.syncAusDom();
    var g = LW.gesperrt && LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return false; }
    var f = m && m.b && LW.block(m.b.block);
    if (!f) { ui.toast('Setz die Schreibmarke zuerst in einen Text. Dann füge den Text nochmals ein.', 'hinweis'); return false; }
    if (!f.rahmen || f.rahmen.typ !== 'text') { ui.toast('Hier lässt sich kein Text einfügen. Setz die Schreibmarke in einen Textrahmen.', 'hinweis'); return false; }
    var blockId = m.b.block, vorne = !m.a.zelle && !m.b.zelle && m.a.block === m.b.block && m.a.pos === 0 && m.b.pos === 0;
    var neu = bloecke.map(klon), danach = null, seitenId = f.seite.id;
    var ok = LW.aendern('Vault-Text einfügen', function () {
      var g2 = LW.block(blockId);
      if (!g2) throw fehler('ZIEL', 'Die Stelle zum Einfügen gibt es nicht mehr.');
      var r = g2.rahmen, nb = LW.rahmenBloecke(r).slice(), i = nb.map(function (b) { return b.id; }).indexOf(blockId);
      if (i < 0) i = nb.length - 1;
      var b0 = nb[i], leer = b0 && b0.typ === 'absatz' && istLeer(b0.html), pos = leer || vorne ? i : i + 1;
      Array.prototype.splice.apply(nb, [pos, leer ? 1 : 0].concat(neu));
      var ende = pos + neu.length;
      if (neu[neu.length - 1].typ === 'tabelle') {   // Platz zum Weiterschreiben nach einer Tabelle
        if (ende >= nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(r)));
        danach = nb[ende].id;
      }
      r.bloecke = nb;
    }, { seiten: [seitenId] });
    if (ok === false) return false;
    LW.zustand.seitenId = seitenId;
    try {   // Schreibmarke ans Ende des Eingefügten
      var o = danach ? { block: danach, zelle: null, pos: 0 } : { block: neu[neu.length - 1].id, zelle: null, pos: 1e9 };
      if (E && E.setzeAuswahl) E.setzeAuswahl({ a: o, b: o });
    } catch (e) { /* Schreibmarke ist nur Komfort */ }
    return true;
  }
  /* Eine Quelle für Vorschau und Einfügen: quelle(treffer, umfang, frisch) -> Promise<{ md, folge (Blöcke), ausDatei } | null>.
     Gemerkt wird das letzte Ergebnis je Treffer, Umfang und Indexstand; frisch: die Datei auf jeden Fall neu lesen (beim Einfügen). */
  var QUELLE = { schluessel: '', wert: null, laeuft: null };
  function quellSchluessel(t, umfang) { return V.stand(false).stand + '|' + t.pfad + '|' + (umfang === 'notiz' ? 'n' : (t.abschnittNr | 0)); }
  function quelle(t, umfang, frisch) {
    var s = quellSchluessel(t, umfang);
    if (!frisch && QUELLE.schluessel === s) return QUELLE.wert ? Promise.resolve(QUELLE.wert) : QUELLE.laeuft;
    QUELLE.schluessel = s; QUELLE.wert = null;
    var p = QUELLE.laeuft = V.inhalt(t, umfang).then(function (r) {
      var w = r ? { md: r.md, folge: V.mdZuBloecken(r.md), ausDatei: r.ausDatei } : null;
      if (QUELLE.schluessel === s) { QUELLE.wert = w; QUELLE.laeuft = null; }
      return w;
    }, function (e) { if (QUELLE.schluessel === s) { QUELLE.schluessel = ''; QUELLE.laeuft = null; } throw e; });
    return p;
  }
  /* Fügt den Abschnitt (umfang 'abschnitt') oder die ganze Notiz (umfang 'notiz') als echte Blöcke an der Schreibmarke ein:
     Überschriften, Listen, Tabellen, fett und kursiv (V.mdZuBloecken). opt.marke: Schreibmarke (sonst die aktuelle oder zuletzt gemerkte).
     -> Promise<'eingefuegt'|'nichts'> */
  V.einfuegen = function (t, umfang, opt) {
    var m = (opt && opt.marke) || markeJetzt();
    return quelle(t, umfang, true).then(function (q) {
      if (!q) { ui.toast('Diese Notiz ist nicht mehr im Index. Lies den Vault neu ein.', 'hinweis'); return 'nichts'; }
      if (!q.folge.length) { ui.toast('Hier ist kein Text zum Einfügen.', 'hinweis'); return 'nichts'; }
      zeigeVorschau();   // die Vorschau zeigt, was eingefügt wird
      return bloeckeEinfuegen(q.folge, m) ? 'eingefuegt' : 'nichts';
    }, function (e) { fehl('Die Notiz liess sich nicht lesen', e); return 'nichts'; });
  };

  /* ================= Oberfläche: Reiter «Vaults» in der rechten Leiste ================= */
  /* Text mit hervorgehobenen Bereichen als DOM (nie als HTML) */
  function markiertAls(huelle, text, bereich) {
    var p = 0;
    bereich.forEach(function (b) {
      if (b[0] > p) huelle.appendChild(document.createTextNode(text.slice(p, b[0])));
      huelle.appendChild(el('mark', { text: text.slice(b[0], b[1]) }));
      p = b[1];
    });
    if (p < text.length) huelle.appendChild(document.createTextNode(text.slice(p)));
    return huelle;
  }
  function zeit(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function zahl(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '’'); }
  var FUND = { titel: 'Titel', ueberschrift: 'Überschrift', text: 'Text', tag: 'Tag', feld: 'Angabe', link: 'Link' };
  var WAHLEN = VAULTS.map(function (d) { return [d.id, d.name]; }).concat([['alle', 'Alle']]);

  /* Der Zustand liegt im Modul, nicht im Blatt: Die Leiste zeichnet ihr Blatt oft neu (bei jeder Auswahl im Text), Suche und Treffer bleiben.
     U3a: Es gibt bis zu zwei Sichten auf denselben Zustand: den Reiter (P.r) und das grosse Fenster (P.g). Beide zeigen dieselben Treffer und dieselbe Vorschau. */
  var P = { wahl: 'alle', geladen: false, q: '', umfang: 'abschnitt', treffer: [], gewaehlt: -1, pfad: '', fortschritt: '', gestartet: false, ohneRecht: false, timer: null, r: null, g: null };
  function ladeWahl() {
    if (P.geladen) return;
    P.geladen = true;
    var w = LW.ablage && LW.ablage.gemerkt ? LW.ablage.gemerkt(MERKE_WAHL, 'alle') : 'alle';
    P.wahl = w === 'alle' || def(w) ? w : 'alle';
  }
  /* Eine Sicht lebt, wenn sie im Dokument hängt oder gerade gebaut wird: 17-panel.js zeichnet das Blatt zuerst und hängt es erst danach ein
     (bei jeder Auswahländerung im Text). Ohne imBau blieben Status, Trefferliste und Vorschau im neuen Blatt leer (gemeldet von A, #19). */
  function lebtSicht(s) { return !!(s && s.liste && (s.liste.isConnected || s.imBau)); }
  function sichten() { return [P.r, P.g].filter(lebtSicht); }
  function lebt() { return sichten().length > 0; }

  function zeigeStatus() {
    if (!lebtSicht(P.r)) return;
    var r = P.r, s = V.stand(false, P.wahl), l = V.letzter(P.wahl), nl = l ? l.fehler.length + l.fehlerOrdner.length : 0, t;
    if (s.laeuft) t = P.fortschritt || 'Liest …';
    else if (s.dateien) t = zahl(s.dateien) + ' Seiten' + (s.stand ? ' · Stand ' + zeit(s.stand) : '') + (nl ? ' · ' + nl + ' nicht lesbar' : '');
    else if (P.ohneRecht) t = 'Die App darf deine Dateien noch nicht lesen. «Einlesen» fragt danach.';
    else t = 'Noch nichts eingelesen.';
    r.status.textContent = t;
    r.pfad.textContent = P.wahl === 'alle' ? '' : V.ordner(P.wahl);
    r.knStopp.hidden = !s.laeuft;
    r.knEinlesen.disabled = s.laeuft;
    r.knEinlesen.lastChild.textContent = s.dateien ? 'Neu einlesen' : 'Einlesen';
    r.knOrdner.hidden = P.wahl === 'alle';
  }
  function setzeAktionen() {
    sichten().forEach(function (s) {
      [s.knEinfuegen, s.knZitat].forEach(function (b) { if (!b) return; if (P.gewaehlt < 0) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); });
    });
  }

  /* ---------- Vorschau aus denselben Blöcken, die eingefügt werden (U3a). Nur DOM-Elemente, nie innerHTML mit Fremdtext. ---------- */
  var ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  function entMask(s) { return s.replace(/&(amp|lt|gt|quot|#39);/g, function (m) { return ENT[m]; }); }
  /* Das Modell-HTML der Blöcke kennt hier nur <b>, <i> und maskierten Text (V.mdZuBloecken). Alles andere wird Text. */
  function inlineAls(huelle, html, toks) {
    var re = /<(\/?)(b|i)>|([^<]+)|</g, m, stapel = [huelle];
    while ((m = re.exec(html))) {
      var oben = stapel[stapel.length - 1];
      if (m[3] != null || m[2] == null) { var tx = entMask(m[3] != null ? m[3] : '<'); markiertAls(oben, tx, toks.length ? bereiche(tx, toks) : []); }
      else if (!m[1]) { var e = el(m[2]); oben.appendChild(e); stapel.push(e); }
      else if (stapel.length > 1) stapel.pop();
    }
    return huelle;
  }
  var MAX_VORSCHAU = 400;   // Blöcke; eingefügt wird immer alles
  function zeichneBloecke(ziel, bloecke, toks) {
    var liste = null;
    bloecke.slice(0, MAX_VORSCHAU).forEach(function (b) {
      if (b.typ === 'tabelle') {
        liste = null;
        var tab = el('table'), kopf = b.kopfzeilen | 0, tb = null;
        (b.zeilen || []).forEach(function (z, i) {
          var tr = el('tr');
          z.forEach(function (c) { tr.appendChild(inlineAls(el(i < kopf ? 'th' : 'td'), c.html || '', toks)); });
          if (i < kopf) { var th = tab.querySelector('thead') || tab.appendChild(el('thead')); th.appendChild(tr); }
          else { tb = tb || tab.appendChild(el('tbody')); tb.appendChild(tr); }
        });
        ziel.appendChild(el('div', { class: 'lw-vault-tabelle' }, [tab]));
      } else if (b.liste) {
        var tag = b.liste.art === 'nummer' ? 'ol' : 'ul';
        if (!liste || liste.tagName.toLowerCase() !== tag) { liste = el(tag); ziel.appendChild(liste); }
        liste.appendChild(inlineAls(el('li', { data: { ebene: String(b.liste.ebene || 0) } }), b.html || '', toks));
      } else {
        liste = null;
        var h = { u1: 'h2', u2: 'h3', u3: 'h4' }[b.vorlage] || 'p';
        ziel.appendChild(inlineAls(el(h), b.html || '', toks));
      }
    });
    if (bloecke.length > MAX_VORSCHAU) ziel.appendChild(el('p', { class: 'lw-vp-leer', text: 'Die Vorschau zeigt die ersten ' + MAX_VORSCHAU + ' Absätze. Eingefügt wird alles.' }));
    if (!bloecke.length) ziel.appendChild(el('p', { class: 'lw-vp-leer', text: '(Hier ist kein Text.)' }));
    return ziel;
  }
  /* Markdown aus dem Index (ohne Dateizugriff), wie V.inhalt es ohne Datei liefert: für die erste Anzeige, bis die Datei gelesen ist. */
  function mdAusIndex(a, ganz) { return ganz ? '# ' + a.titel + '\n\n' + a.text : (a.abschnitt ? '# ' + a.abschnitt + '\n\n' : '') + a.text; }
  function zeigeVorschau() {
    var alle = sichten();
    if (!alle.length) return;
    setzeAktionen();
    var t = P.treffer[P.gewaehlt], ganz = P.umfang === 'notiz', a = t ? (ganz ? V.notiz(t.pfad) : V.abschnitt(t.pfad, t.abschnittNr)) : null;
    var toks = zerlege(P.q), md0 = a ? mdAusIndex(a, ganz) : '';
    alle.forEach(function (s) {
      var v = s.vorschau;
      v.textContent = '';
      if (!t) { v.appendChild(el('p', { class: 'lw-vp-leer', text: P.treffer.length ? 'Wähle einen Treffer.' : 'Die Vorschau erscheint hier.' })); return; }
      if (!a) { v.appendChild(el('p', { class: 'lw-vp-leer', text: 'Diese Seite ist nicht mehr im Index. Lies den Vault neu ein.' })); return; }
      v.appendChild(el('h3', { class: 'lw-vp-titel', text: a.titel + (!ganz && a.abschnitt ? ' › ' + a.abschnitt : '') }));
      v.appendChild(el('div', { class: 'lw-vp-ort', text: a.vaultName + ' · ' + a.rel + (a.tags.length ? ' · ' + a.tags.map(function (x) { return '#' + x; }).join(' ') : '') }));
      v.appendChild(el('div', { class: 'lw-vp-pillen lw-vp-pillen--klein', role: 'group', 'aria-label': 'Umfang' }, [['abschnitt', 'Abschnitt'], ['notiz', 'Ganze Notiz']].map(function (x) {
        return el('button', { type: 'button', class: 'lw-vp-pille', 'aria-pressed': P.umfang === x[0] ? 'true' : 'false', data: { umfang: x[0] }, text: x[1], on: { click: function () { P.umfang = x[0]; zeigeVorschau(); } } });
      })));
      s.inhalt = zeichneBloecke(el('div', { class: 'lw-vp-text lw-vault-inhalt', data: { quelle: 'index' } }), V.mdZuBloecken(md0), toks);
      v.appendChild(s.inhalt);
    });
    if (!t || !a) return;
    /* Danach dieselbe Quelle wie beim Einfügen (Datei, sonst Index). Anders als die erste Anzeige: Inhalt ersetzen. */
    var schl = quellSchluessel(t, P.umfang);
    quelle(t, P.umfang).then(function (q) {
      if (!q || quellSchluessel(t, P.umfang) !== schl || P.treffer[P.gewaehlt] !== t) return;
      sichten().forEach(function (s) {
        if (!s.inhalt || !s.inhalt.isConnected) return;
        var neu = el('div', { class: 'lw-vp-text lw-vault-inhalt', data: { quelle: q.ausDatei ? 'datei' : 'index' } });
        if (q.md === md0) { s.inhalt.setAttribute('data-quelle', neu.getAttribute('data-quelle')); return; }
        zeichneBloecke(neu, q.folge, toks);
        s.inhalt.replaceWith(neu); s.inhalt = neu;
      });
    }, function () { /* Vorschau bleibt beim Index; der Fehler kommt beim Einfügen */ });
  }
  function waehle(i, fokus, sicht) {
    if (!lebt()) return;
    P.gewaehlt = i; P.pfad = P.treffer[i] ? P.treffer[i].pfad : '';
    sichten().forEach(function (s) {
      Array.prototype.forEach.call(s.liste.children, function (k, n) {
        k.setAttribute('aria-selected', n === i ? 'true' : 'false');
        if (n === i) { if (k.scrollIntoView) k.scrollIntoView({ block: 'nearest' }); if (fokus && s === (sicht || P.r)) k.focus(); }
      });
    });
    zeigeVorschau();
  }
  function zeichneListe() {
    var alle = sichten();
    if (!alle.length) return;
    var q = P.q.trim();
    P.treffer = q ? V.suche(q, { max: 30, vault: P.wahl }) : [];
    var zt = q ? (P.treffer.gesamt > P.treffer.length ? P.treffer.length + ' von ' + P.treffer.gesamt + ' Treffern' : P.treffer.gesamt + ' Treffer') : '';
    alle.forEach(function (s) {
      s.liste.textContent = '';
      s.zaehler.textContent = zt;
      if (!P.treffer.length) {
        var st = V.stand(false, P.wahl);
        var lt = !q ? (st.dateien ? 'Gib ein Wort ein.' : st.laeuft ? 'Der Vault wird gerade gelesen …' : 'Noch nichts eingelesen.') : (st.laeuft ? 'Noch nichts gefunden, der Vault wird noch gelesen …' : 'Nichts gefunden.');
        s.liste.appendChild(ui.leer ? ui.leer({ text: lt, klein: true }) : el('div', { class: 'lw-vp-leer', text: lt }));
        return;
      }
      P.treffer.forEach(function (t, i) {
        var fund = [].concat(t.fundort || []).map(function (x) { return FUND[x] || x; }).join(', ');
        var ort = (P.wahl === 'alle' ? t.vaultName + (t.ordner ? ' · ' : '') : '') + t.ordner;
        var b = el('button', { type: 'button', class: 'lw-vp-eintrag', role: 'option', 'aria-selected': 'false', data: { pfad: t.pfad }, on: { click: function () { waehle(i, false, s); } } }, [
          el('span', { class: 'lw-vp-t', text: t.titel }),
          ort ? el('span', { class: 'lw-vp-ordner', text: ort }) : null,
          t.abschnitt ? markiertAls(el('span', { class: 'lw-vp-abschn' }), '› ' + t.abschnitt, (t.abschnittMarkiert || []).map(function (x) { return [x[0] + 2, x[1] + 2]; })) : null,
          t.ausschnitt ? markiertAls(el('span', { class: 'lw-vp-aus' }), t.ausschnitt, t.markiert) : null,
          fund ? el('span', { class: 'lw-vp-fund', text: 'Fundstelle: ' + fund }) : null
        ]);
        b.addEventListener('keydown', function (ev) {
          if (ev.key === 'ArrowDown' && i < P.treffer.length - 1) { ev.preventDefault(); waehle(i + 1, true, s); }
          else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (i > 0) waehle(i - 1, true, s); else s.feld.focus(); }
        });
        s.liste.appendChild(b);
      });
    });
    if (!P.treffer.length) { P.gewaehlt = -1; zeigeVorschau(); return; }
    var alt = -1;
    P.treffer.forEach(function (t, i) { if (t.pfad === P.pfad) alt = i; });
    waehle(alt >= 0 ? alt : 0);
  }
  function aktualisiere() { zeigeStatus(); zeichneListe(); }
  function einlesen(neu, wahl) {
    if (V.stand().laeuft) return Promise.resolve();
    P.fortschritt = 'Liest …'; zeigeStatus();
    return rechtFrage(true).then(function (darf) {
      if (!darf) { P.ohneRecht = true; throw fehler('EPERM', 'Die App darf deine Dateien nicht lesen. Unter «App und Dateien» kannst du das Recht erteilen.'); }
      P.ohneRecht = false;
      return V.indexieren(function (f) {
        P.fortschritt = f.phase === 'ordner' ? 'Sucht in ' + V.name(f.vault) + ' …' : V.name(f.vault) + ': ' + zahl(f.geprueft) + ' von ' + zahl(f.gesamt) + (f.fehler ? ' · ' + f.fehler + ' nicht lesbar' : '');
        zeigeStatus();
      }, { speichern: true, vault: wahl || 'alle' });
    }).then(function (r) {
      var nl = r.fehler.length + r.fehlerOrdner.length;
      if (r.abgebrochen) ui.toast('Das Einlesen wurde abgebrochen. Der bisherige Stand bleibt durchsuchbar.', 'hinweis');
      else if (r.fehlerVaults && r.fehlerVaults.length) ui.toast(r.fehlerVaults.map(function (f) { return f.text; }).join(' '), 'hinweis');
      else if (neu && nl) ui.toast(nl + ' Datei(en) oder Ordner liessen sich nicht lesen. Der Rest ist durchsuchbar.', 'hinweis');
      else if (neu) ui.toast('Eingelesen: ' + zahl(r.dateien) + ' Seiten (' + r.neu + ' neu, ' + r.geaendert + ' geändert, ' + r.entfernt + ' entfernt).', 'ok');
    }, function (e) {
      fehl('Der Vault liess sich nicht einlesen', e);
    }).then(function () { P.fortschritt = ''; aktualisiere(); });
  }
  function ordnerAendern(id) {
    id = id || (P.wahl === 'alle' ? null : P.wahl);
    if (!id) { ui.toast('Wähle zuerst BFS, Didaktik oder Aufgaben.', 'hinweis'); return Promise.resolve(); }
    return ui.eingabe('Ordner für ' + V.name(id), 'Ordner auf deinem Mac (zum Beispiel ' + def(id).standard + ')', V.ordner(id), 'Übernehmen').then(function (p) {
      if (!p) return;
      var n;
      try { n = V.setzeOrdner(p, id); } catch (e) { fehl('Der Ordner liess sich nicht ändern', e); return; }
      return V.ordnerPruefen(id).then(function () { ui.toast(V.name(id) + ' liegt jetzt in ' + n + '.', 'ok'); }, function (e) { fehl('Der Ordner liess sich nicht prüfen', e, 'hinweis'); })
        .then(function () { aktualisiere(); return einlesen(true, id); });
    });
  }
  /* Beim ersten Zeigen: gespeicherten Index laden (schnell), dann nur Geändertes nachladen. Fragt nicht nach dem Recht; das tut erst «Einlesen». */
  function starte() {
    if (P.gestartet || V.grund()) return;
    P.gestartet = true;
    rechtFrage(false).then(function (darf) {
      if (!darf) { P.ohneRecht = true; aktualisiere(); return; }
      return (V.stand().dateien ? Promise.resolve() : V.ladeIndex()).then(function () { aktualisiere(); return einlesen(false, 'alle'); });
    });
  }
  /* Einfügen aus Reiter oder Fenster. -> Promise<'eingefuegt'|'nichts'> */
  function nimm(art) {
    var t = P.treffer[P.gewaehlt];
    if (!t) { ui.toast('Wähle zuerst einen Treffer.', 'hinweis'); return Promise.resolve('nichts'); }
    if (!LW.zustand || !LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return Promise.resolve('nichts'); }
    if (LW.gesperrt && LW.gesperrt()) { ui.toast(LW.gesperrt(), 'hinweis'); return Promise.resolve('nichts'); }
    var m = markeJetzt();
    if (art === 'zitat') {
      /* Zitat-Weg unverändert (LW.einfuegenHtml). Steht der Fokus im grossen Fenster, zuerst die gemerkte Schreibmarke wieder setzen. */
      if (P.g && m && LW.editor && LW.editor.setzeAuswahl) { try { LW.editor.setzeAuswahl(m); } catch (e) { /* dann gilt, was der Editor sich merkt */ } }
      return V.zitatEinfuegen(t);
    }
    return V.einfuegen(t, P.umfang, { marke: m });
  }
  /* Teile, die Reiter und Fenster gleich haben: Vault-Pillen, Suchfeld, Zähler, Trefferliste, Vorschau */
  function baueSicht(id) {
    var s = {};
    s.feld = el('input', { class: 'lw-eingabe', type: 'search', id: id, placeholder: 'Suchen …', 'aria-label': 'Im Vault suchen, «Phrase» in Anführungszeichen', autocomplete: 'off', spellcheck: 'false', value: P.q });
    s.pillen = el('div', { class: 'lw-vp-pillen', role: 'group', 'aria-label': 'Vault wählen' }, WAHLEN.map(function (x) {
      return el('button', { type: 'button', class: 'lw-vp-pille', 'aria-pressed': P.wahl === x[0] ? 'true' : 'false', data: { vault: x[0] }, text: x[1], on: { click: function () {
        P.wahl = x[0]; P.pfad = '';
        if (LW.ablage && LW.ablage.merke) LW.ablage.merke(MERKE_WAHL, P.wahl);
        sichten().forEach(function (o) { Array.prototype.forEach.call(o.pillen.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-vault') === P.wahl ? 'true' : 'false'); }); });
        aktualisiere();
      } } });
    }));
    s.zaehler = el('div', { class: 'lw-vp-zaehler', role: 'status' });
    s.liste = el('div', { class: 'lw-vp-liste', role: 'listbox', 'aria-label': 'Treffer' });
    s.vorschau = el('div', { class: 'lw-vault-vorschau', 'aria-live': 'polite' });
    var timer = null;
    s.feld.addEventListener('mousedown', function () { markeJetzt(); });   // vor dem Klick ins Suchfeld steht die Auswahl noch im Text
    s.feld.addEventListener('input', function () {
      P.q = s.feld.value;
      sichten().forEach(function (o) { if (o !== s) o.feld.value = P.q; });
      clearTimeout(timer); timer = setTimeout(zeichneListe, 120);
    });
    s.feld.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown' && P.treffer.length) { ev.preventDefault(); waehle(Math.max(0, Math.min(P.treffer.length - 1, P.gewaehlt)), true, s); }
      else if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(timer); P.q = s.feld.value; zeichneListe(); }
    });
    return s;
  }

  /* «Gross öffnen» (U3a): dasselbe wie der Reiter in einem grossen Fenster. Links Treffer, rechts Vorschau, Einfügeknöpfe fest unten.
     Der Reiter bleibt die schmale Schnellsuche; die Breite der rechten Leiste ändert sich nicht. */
  function oeffneGross() {
    markeJetzt();   // solange der Fokus noch im Text steht; danach liegt er im Fenster
    if (lebtSicht(P.g)) { P.g.feld.focus(); return; }
    var s = baueSicht('lw-vg-suche');
    var links = el('div', { class: 'lw-vg-links' }, [s.pillen, s.feld, s.zaehler, s.liste]);
    var rechts = el('div', { class: 'lw-kachel lw-vg-rechts' }, [s.vorschau]);
    var wurzel = el('div', { class: 'lw-vg' }, [links, rechts]);
    var api = ui.dialog({
      titel: 'Vaults', breite: 960, klasse: 'lw-glas lw-glas--fenster lw-dialog--vault', inhalt: wurzel, ohneEnter: true,
      knoepfe: [
        { text: 'Schliessen', art: 'ghost' },
        { text: 'Als Zitat einfügen', art: 'ghost', id: 'vault-zitat', aktion: function () { return nimm('zitat').then(function (r) { return r === 'eingefuegt'; }); } },
        { text: 'An der Schreibmarke einfügen', art: 'haupt', id: 'vault-einfuegen', aktion: function () { return nimm('text').then(function (r) { return r === 'eingefuegt'; }); } }
      ],
      beimSchliessen: function () {
        P.g = null;
        if (lebtSicht(P.r)) { P.r.feld.value = P.q; zeichneListe(); }
      }
    });
    s.knZitat = api.fuss.querySelector('[data-knopf="vault-zitat"]');
    s.knEinfuegen = api.fuss.querySelector('[data-knopf="vault-einfuegen"]');
    P.g = s;
    zeichneListe();
    if (!P.treffer.length) zeigeVorschau();
    s.feld.focus();
  }

  /* Zeichnet den Reiter in das Blatt der Leiste (17-panel.js). Ohne Dateizugriff steht nur der Grund da. */
  LW.vaultPanel = function (ziel) {
    ladeWahl();
    var g = V.grund();
    if (g) {
      P.r = null;
      if (!geprueft) pruefung.then(function () { if (LW.panelNeu) LW.panelNeu(); });
      ziel.appendChild(el('p', { class: 'lw-kachel lw-vp-grund', data: { vault: 'grund' } }, [ui.sym('bibliothek'), el('span', { text: g })]));
      return;
    }
    var kn = function (text, aktion, klasse) {
      var b = ui.knopf(text, klasse || 'ghost', aktion); b.classList.add('lw-knopf--klein', 'lw-vp-knopf');
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      return b;
    };
    var s = baueSicht('lw-vp-suche');
    s.status = el('div', { class: 'lw-vp-stand', role: 'status' }); s.pfad = el('div', { class: 'lw-vp-ort' });
    s.knEinlesen = kn('Einlesen', function () { einlesen(true, P.wahl); }); s.knOrdner = kn('Ordner ändern', function () { ordnerAendern(); }); s.knStopp = kn('Abbrechen', function () { V.abbrechen(); });
    s.knStopp.hidden = true;
    s.knEinfuegen = kn('An der Schreibmarke einfügen', function () { nimm('text'); }, 'haupt'); s.knZitat = kn('Als Zitat einfügen', function () { nimm('zitat'); });
    var knGross = kn('Gross öffnen', function () { oeffneGross(); });
    P.r = s;
    s.imBau = true;   // bis zum Ende dieses Aufrufs; danach hängt 17-panel.js das Blatt ein
    ziel.appendChild(el('div', { class: 'lw-kachel lw-vp-kopf' }, [s.pillen, s.feld, s.zaehler]));
    ziel.appendChild(el('div', { class: 'lw-kachel lw-vp-statuskachel' }, [s.status, s.pfad, el('div', { class: 'lw-vp-knoepfe' }, [s.knEinlesen, s.knOrdner, s.knStopp])]));
    ziel.appendChild(s.liste);
    ziel.appendChild(el('div', { class: 'lw-kachel lw-vp-vorschaukachel' }, [s.vorschau]));
    ziel.appendChild(el('div', { class: 'lw-vp-aktionen' }, [s.knEinfuegen, s.knZitat, knGross]));
    try { aktualisiere(); } finally { s.imBau = false; }
    starte();
  };
  /* Öffnet den Reiter «Vaults» und setzt die Schreibmarke ins Suchfeld. anfrage: Suchtext (optional). */
  V.oeffne = function (anfrage) {
    if (typeof anfrage === 'string') P.q = anfrage;
    if (LW.zustand && LW.zustand.ansicht !== 'editor' && LW.zeigeAnsicht) LW.zeigeAnsicht('editor');
    if (LW.zeigePanel) LW.zeigePanel('vaults');
    setTimeout(function () { var f = document.getElementById('lw-vp-suche'); if (f && f.focus) f.focus(); }, 0);
    return true;
  };

  LW.befehl('vault.suche', {
    titel: 'Im Vault suchen', auchGeschuetzt: true,
    ausfuehren: function (anfrage) {
      if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument. Die Vault-Suche steht dann rechts in der Leiste.', 'hinweis'); return true; }
      return V.oeffne(anfrage);
    }
  });
  LW.befehl('vault.neu-einlesen', {
    titel: 'Vault neu einlesen', auchGeschuetzt: true,
    aktiv: function () { return V.aktiv(); },
    ausfuehren: function () {
      return rechtFrage(true).then(function (darf) {
        if (!darf) { ui.toast('Die App darf deine Dateien nicht lesen. Unter «App und Dateien» kannst du das Recht erteilen.', 'hinweis'); return; }
        var fs = ui.fortschritt ? ui.fortschritt('Die Vaults werden gelesen …') : null;
        if (!fs) ui.toast('Liest die Vaults …', 'hinweis');
        return V.indexieren(null, { speichern: true }).then(function (r) {
          var t = 'Eingelesen: ' + zahl(r.dateien) + ' Seiten.';
          if (fs) fs.fertig(t, 'ok'); else ui.toast(t, 'ok');
          aktualisiere();
        }, function (e) { if (fs) fs.weg(); fehl('Die Vaults liessen sich nicht einlesen', e); });
      });
    }
  });
  LW.befehl('vault.ordner', {
    titel: 'Vault-Ordner ändern', auchGeschuetzt: true,
    aktiv: function () { return V.aktiv(); },
    ausfuehren: function () {
      ladeWahl();
      if (P.wahl === 'alle') { ui.toast('Wähle im Reiter «Vaults» zuerst BFS, Didaktik oder Aufgaben.', 'hinweis'); return V.oeffne(); }
      return ordnerAendern(P.wahl);
    }
  });
})();

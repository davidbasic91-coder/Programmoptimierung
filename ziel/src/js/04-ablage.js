/* == 04-ablage.js: Dokumente dauerhaft speichern (Konto-Datenbank des Artefakts, sonst Browser). Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW, A = LW.ablage;
  var MAX_BYTES = 190000;      // je Eintrag, Grenze der Datenbank ist 256 KiB
  var MAX_AUTO_FASSUNGEN = 20;
  A.art = null;                // 'konto' | 'browser' | 'datei'
  var kv = null;
  var geladenGen = {};         // docId -> gen, mit der dieses Fenster arbeitet

  function mitFrist(p, ms, was) {
    return new Promise(function (ok, nein) {
      var t = setTimeout(function () { nein(new Error(was + ': keine Antwort der Ablage.')); }, ms || 15000);
      p.then(function (x) { clearTimeout(t); ok(x); }, function (e) { clearTimeout(t); nein(e); });
    });
  }

  /* ---------- zwei Unterlagen mit gleicher Schnittstelle ---------- */
  /* Gelesene Daten immer kopieren: Was die Datenbank liefert, ist schreibgeschützt. */
  function kontoKv(db, uid) {
    var sammlung = db.collection('data/users/' + uid);
    return {
      get: function (k) { return mitFrist(sammlung.doc(k).get(), 15000, 'Lesen').then(function (s) { return s.exists ? JSON.parse(JSON.stringify(s.data())) : null; }); }, 
      set: function (k, v) { return mitFrist(sammlung.doc(k).set(v), 20000, 'Schreiben'); },
      del: function (k) { return mitFrist(sammlung.doc(k).delete(), 15000, 'Löschen'); }
    };
  }
  function browserKv() {
    var P = 'lw1:';
    return {
      get: function (k) { try { var t = localStorage.getItem(P + k); return Promise.resolve(t ? JSON.parse(t) : null); } catch (e) { return Promise.reject(e); } },
      set: function (k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return Promise.resolve(); } catch (e) { return Promise.reject(new Error('Der Browser-Speicher ist voll oder gesperrt.')); } },
      del: function (k) { try { localStorage.removeItem(P + k); return Promise.resolve(); } catch (e) { return Promise.reject(e); } }
    };
  }
  var kontoStand = Promise.all([LW.faehigkeit('db'), LW.faehigkeit('user')]).then(function (r) {
    var db = r[0], user = r[1];
    if (db && user && user.id) {
      return Promise.resolve(user.id()).then(function (uid) {
        if (uid) { kv = kontoKv(db, uid); A.art = 'konto'; return 'konto'; }
        kv = browserKv(); A.art = 'browser'; return 'browser';
      }, function () { kv = browserKv(); A.art = 'browser'; return 'browser'; });
    }
    kv = browserKv(); A.art = 'browser'; return 'browser';
  });
  /* Datei-Ablage (Paket «Ablage Datei»): nur in der installierten App mit dem Recht «Dateien und Programme»; sonst bleibt alles wie bisher.
     Beim ersten Start fragt die App einmal nach dem Recht (David 27.11.2026: «ja»); danach nie wieder von selbst. */
  /* K1 (BUG-04): Was nicht im Index steht, muss die Übernahme mit Namen kennen (03-ablage-datei.js, schluesselListe). Neue Sammlung oder Einstellung: hier eintragen. */
  var UEBERNAHME_SAMMLUNGEN = ['bausteine'];
  var UEBERNAHME_WERTE = ['autotext', 'eigene-woerter', 'sonderzeichen', 'vorlesen'];
  A.bereit = kontoStand.then(function (art) {
    if (!LW.ablageDatei) return art;
    return LW.faehigkeit('desktop').then(function (D) { return LW.ablageDatei.ersteFrage(D).then(function () { return LW.ablageDatei.bereit(D); }); }).then(function (dkv) {
      if (!dkv) return art;
      var davor = art === 'konto' ? LW.ablageDatei.uebernahme(kv, { fortschritt: function (x) { LW.melde('ablage-uebernahme', x); }, sammlungen: UEBERNAHME_SAMMLUNGEN, werte: UEBERNAHME_WERTE }) : Promise.resolve(null);
      return davor.then(function (r) { A.uebernahme = r; kv = dkv; A.art = 'datei'; return 'datei'; },
        function (e) { A.uebernahmeFehler = e; console.warn('Übernahme in die Datei-Ablage ging nicht, es bleibt bei «' + art + '»:', e && e.message); return art; });
    }, function () { return art; });
  });

  /* ---------- Schreiben nacheinander ---------- */
  var schlange = Promise.resolve();
  function nacheinander(fn) {
    var p = schlange.then(function () { return A.bereit; }).then(fn);
    schlange = p.catch(function () { /* Fehler geht an den Aufrufer */ });
    return p;
  }

  /* ---------- Text in Teile ---------- */
  function bytes(obj) { return new Blob([JSON.stringify(obj)]).size; }
  function teile(text) {
    var out = [], pos = 0;
    while (pos < text.length) {
      var n = Math.min(150000, text.length - pos), stueck = text.substr(pos, n);
      while (bytes({ i: 0, text: stueck }) > MAX_BYTES) { n = Math.floor(n * 0.8); stueck = text.substr(pos, n); }
      out.push(stueck); pos += n;
    }
    if (!out.length) out.push('');
    return out;
  }
  /* Grosse Dokumente (Lernpfad, Original 1:1: 30 und mehr Teile) brauchen viele Schreibvorgänge: drei gleichzeitig, und der Fortschritt
     geht als Ereignis 'ablage-fortschritt' { praefix, fertig, von } hinaus, damit die Anzeige nicht stumm bleibt. */
  var GLEICHZEITIG = 3;
  function schreibeTeile(praefix, text) {
    var ts = teile(text), naechster = 0, fertig = 0;
    function melde() { if (ts.length > 3) LW.melde('ablage-fortschritt', { praefix: praefix, fertig: fertig, von: ts.length }); }
    function arbeiter() {
      if (naechster >= ts.length) return Promise.resolve();
      var i = naechster++;
      return kv.set(praefix + '-t' + i, { i: i, text: ts[i] }).then(function () { fertig += 1; melde(); return arbeiter(); });
    }
    var los = [];
    for (var k = 0; k < Math.min(GLEICHZEITIG, ts.length); k++) los.push(arbeiter());
    melde();
    return Promise.all(los).then(function () { return ts.length; });
  }
  function leseTeile(praefix, n) {
    var ps = [];
    for (var i = 0; i < n; i++) ps.push(kv.get(praefix + '-t' + i));
    return Promise.all(ps).then(function (ts) {
      if (ts.some(function (t) { return !t; })) throw new Error('Die gespeicherten Daten sind unvollständig.');
      return ts.map(function (t) { return t.text; }).join('');
    });
  }
  function loescheTeile(praefix, n) {
    var p = Promise.resolve();
    for (var i = 0; i < n; i++) (function (i) { p = p.then(function () { return kv.del(praefix + '-t' + i).catch(function () {}); }); })(i);
    return p;
  }

  /* ---------- Dokument-Teile: an Seitengrenzen geschnitten, unveränderte Teile nicht neu geschrieben ----------
     Format: Kopf 'd-<id>' = { gen, teile: n, … } wie bisher. Neu: 'tg' = [Generation je Teil], wird bei jedem Speichern geschrieben (auch ohne
     Wiederverwendung, damit ein zusammenführendes Speichersystem kein altes 'tg' stehen lässt). Teil i liegt unter 'd-<id>-g<tg[i] oder gen>-t<i>'.
     Nur vorwärts kompatibel: dieses Programm liest auch das alte Format (Köpfe ohne 'tg'); ältere Programmfassungen können Dokumente mit 'tg'
     NICHT lesen (sie suchen alle Teile unter 'gen' und melden «unvollständig»). Fassungen darum nicht mischen.
     Die Schlüssel sind unveränderlich (ein Schlüssel wird nie mit anderem Inhalt überschrieben), darum ist Wiederverwenden sicher. */
  A.stat = { geschrieben: 0, uebersprungen: 0, letzte: null };   // zum Messen im Browser: LW.ablage.stat
  var fpMerke = {};            // Schlüssel -> Fingerabdruck dessen, was dort zuletzt erfolgreich geschrieben oder geladen wurde (nur im Speicher)
  function fingerabdruck(s) {  // Länge + zwei 32-Bit-Hashes (FNV-1a und ein zweiter mit anderem Start und Multiplikator)
    var h1 = 0x811c9dc5, h2 = 5381;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = (Math.imul(h2, 33) + c) | 0;
    }
    return s.length + ':' + (h1 >>> 0).toString(36) + ':' + (h2 >>> 0).toString(36);
  }
  function teilSchluessel(id, kopf, i) { return 'd-' + id + '-g' + (kopf.tg && kopf.tg[i] != null ? kopf.tg[i] : kopf.gen) + '-t' + i; }
  function teilSchluesselAlle(id, kopf) { var l = []; for (var i = 0; i < (kopf.teile || 0); i++) l.push(teilSchluessel(id, kopf, i)); return l; }
  function groesse(s) { return new Blob([JSON.stringify(s)]).size - 2; }   // Bytes eines Textes als JSON-Zeichenkette (ohne Anführungszeichen); addiert sich über Stücke
  /* Das Dokument als Stücke: Kopf, je Seite eines, Rest. Zusammengesetzt ergibt es genau JSON.stringify(doc) (mit Seiten an derselben Stelle). */
  /* X-06a: Neben den Seiten ist auch doc.stories (Text verketteter Rahmen, Kern K-01) in Einheiten geteilt, je Story eine. So schreibt Tippen
     in einer Story nur deren Teil und den Rest, nicht den ganzen Text. Die Stücke ergeben zusammen weiterhin genau JSON.stringify(doc). */
  /* A7: Eine Story als Stücke: Anfang bis '[', je Block eines (mit Komma davor), dann ']' und der Rest. Zusammen genau JSON.stringify(story).
     Die Teilgrenzen fallen so auf Blockgrenzen: Tippen in einem Block ändert nur dessen Teil. Ohne Blockliste (oder mit nur einem Block): ein Stück. */
  function storyStuecke(st) {
    var ganz = JSON.stringify(st), bl = st && typeof st === 'object' && !Array.isArray(st) && typeof st.toJSON !== 'function' ? st['bloecke'] : null;   // Klammern: Rohfeld der Story (nicht die Ansicht)
    if (!Array.isArray(bl) || bl.length < 2) return [ganz];
    var marke = '@@lw-bloecke-' + Math.random().toString(36).slice(2, 10) + '@@', kopie = {};
    Object.keys(st).forEach(function (k) { kopie[k] = st[k]; });
    kopie['bloecke'] = marke;
    var t = JSON.stringify(kopie), m = '"' + marke + '"', p = t.indexOf(m);
    if (p < 0 || t.indexOf(m, p + 1) >= 0) return [ganz];
    var out = [t.slice(0, p) + '['];
    bl.forEach(function (b, i) { var x = JSON.stringify(b); out.push((i ? ',' : '') + (x === undefined ? 'null' : x)); });
    out.push(']' + t.slice(p + m.length));
    return out;
  }
  function einheiten(doc) {
    var S = doc.seiten, ST = doc.stories && typeof doc.stories === 'object' && !Array.isArray(doc.stories) ? doc.stories : null;
    var stKeys = ST ? Object.keys(ST).filter(function (k) { return JSON.stringify(ST[k]) !== undefined; }) : [];
    var blockStory = stKeys.some(function (k) { return ST[k] && Array.isArray(ST[k]['bloecke']) && ST[k]['bloecke'].length >= 2; });
    if ((!Array.isArray(S) || S.length < 2) && stKeys.length < 2 && !blockStory) return null;
    var zufall = Math.random().toString(36).slice(2, 10), kopie = {}, felder = [];
    Object.keys(doc).forEach(function (k) { kopie[k] = doc[k]; });
    if (Array.isArray(S)) { kopie.seiten = '@@lw-seiten-' + zufall + '@@'; felder.push('seiten'); }
    if (ST) { kopie.stories = '@@lw-stories-' + zufall + '@@'; felder.push('stories'); }
    var t = JSON.stringify(kopie), stellen = [];
    for (var f = 0; f < felder.length; f++) {
      var m = '"' + kopie[felder[f]] + '"', p = t.indexOf(m);
      if (p < 0 || t.indexOf(m, p + 1) >= 0) return null;
      stellen.push({ feld: felder[f], p: p, len: m.length });
    }
    stellen.sort(function (a, b) { return a.p - b.p; });
    var u = [], vor = 0, offen = '';
    stellen.forEach(function (st) {
      var davor = offen + t.slice(vor, st.p);
      if (st.feld === 'seiten') {
        u.push(davor + '[');
        S.forEach(function (s, i) { var x = JSON.stringify(s); u.push((i ? ',' : '') + (x === undefined ? 'null' : x)); });
        offen = ']';
      } else {
        u.push(davor + '{');
        stKeys.forEach(function (k, i) {
          var sx = storyStuecke(ST[k]);
          sx[0] = (i ? ',' : '') + JSON.stringify(k) + ':' + sx[0];
          sx.forEach(function (x) { u.push(x); });
        });
        offen = '}';
      }
      vor = st.p + st.len;
    });
    u.push(offen + t.slice(vor));
    return u;
  }
  A._einheiten = einheiten;   // für Tests (werkzeuge): Stücke zusammen = JSON.stringify(doc)
  /* Teile an Einheitengrenzen (Seiten, Story-Blöcke). A7: Die Grenze steht nicht bei einer festen Zeichenzahl, sondern nach einer Einheit, deren
     Inhalt (Fingerabdruck) sie «vorschlägt», frühestens ab TEIL_MIN Zeichen und spätestens vor LIM. Je länger die Einheit, desto eher: Wahrscheinlichkeit
     Länge / TEIL_ZIEL. Die Grenze hängt so nur vom Inhalt der Einheit davor ab: eine Änderung in einem Teil verschiebt die Teile danach nicht
     (anders als bei «füllen, bis es nicht mehr passt»). Der Rest (enthält 'geaendert') bekommt bei mehrteiligen Dokumenten einen eigenen Teil. */
  var TEIL_MIN = 60000, TEIL_ZIEL = 40000;
  function hash32(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; }
  function teileNachSeiten(doc) {
    var u = einheiten(doc);
    if (!u) return teile(JSON.stringify(doc));
    var out = [], cur = '', curB = 0, LIM = 150000;
    function leere() { if (cur !== '') { out.push(cur); cur = ''; curB = 0; } }
    u.forEach(function (x, i) {
      if (i === u.length - 1 && out.length + (cur !== '' ? 1 : 0) >= 2) leere();
      var b = groesse(x);
      if (x.length > LIM || b + 40 > MAX_BYTES) { leere(); teile(x).forEach(function (z) { out.push(z); }); return; }   // eine übergrosse Einheit: wie früher in Stücke
      if (cur !== '' && (cur.length + x.length > LIM || curB + b + 40 > MAX_BYTES)) leere();
      cur += x; curB += b;
      if (cur.length >= TEIL_MIN && i < u.length - 1 && hash32(x) < x.length / TEIL_ZIEL) leere();
    });
    leere();
    if (!out.length) out.push('');
    return out;
  }
  function leseSchluessel(keys) {
    return Promise.all(keys.map(function (k) { return kv.get(k); })).then(function (ts) {
      if (ts.some(function (t) { return !t; })) throw new Error('Die gespeicherten Daten sind unvollständig.');
      return ts.map(function (t) { return t.text; });
    });
  }
  function loescheSchluessel(keys) {
    var p = Promise.resolve();
    keys.forEach(function (k) { p = p.then(function () { delete fpMerke[k]; return kv.del(k).catch(function () {}); }); });
    return p;
  }
  /* Schreibt nur die Teile mit Nummern in 'los' (drei gleichzeitig); Fingerabdruck erst nach Erfolg, bei Fehler gelöscht.
     Bei einem Fehler wird nichts Neues mehr begonnen; der Fehler geht erst hinaus, wenn alle Schreiber fertig sind (dann ist aufräumen sicher). */
  function schreibeAuswahl(keys, ts, fps, los) {
    var naechster = 0, fertig = 0, fehler = null;
    function melde() { if (los.length > 3) LW.melde('ablage-fortschritt', { praefix: 'd', fertig: fertig, von: los.length }); }
    function arbeiter() {
      if (fehler || naechster >= los.length) return Promise.resolve();
      var i = los[naechster++], k = keys[i];
      return kv.set(k, { i: i, text: ts[i] }).then(function () { fpMerke[k] = fps[i]; A.stat.geschrieben++; fertig += 1; melde(); return arbeiter(); },
        function (e) { delete fpMerke[k]; if (!fehler) fehler = { e: e }; });
    }
    var ps = [];
    for (var k = 0; k < Math.min(GLEICHZEITIG, los.length); k++) ps.push(arbeiter());
    melde();
    return Promise.all(ps).then(function () { if (fehler) throw fehler.e; });
  }
  /* Speichern gescheitert: die in diesem Lauf neu geschriebenen Teile wieder löschen, dann den ursprünglichen Fehler weiterwerfen.
     Nie Schlüssel, die der bisherige Kopf nennt. Nach einem Kopf-Fehler zuerst prüfen, ob der Kopf doch geschrieben wurde (Zeitüberschreitung):
     dann ist das neue Dokument gültig und nichts wird gelöscht. */
  function raeumeNeueAuf(id, gen, neu, alt, e, pruefeKopf) {
    var geschuetzt = {};
    if (alt) teilSchluesselAlle(id, alt).forEach(function (k) { geschuetzt[k] = 1; });
    var zu = neu.filter(function (k) { return !geschuetzt[k]; });
    var p = pruefeKopf
      ? kv.get('d-' + id).then(function (k) { return !(k && k.gen === gen); }, function () { return false; })
      : Promise.resolve(true);
    return p.then(function (ok) { return ok ? loescheSchluessel(zu) : null; })
      .then(function () { throw e; }, function () { throw e; });
  }

  /* ---------- Verzeichnis ---------- */
  function leseIndex() { return kv.get('index').then(function (x) { return (x && x.dokumente) || {}; }); }
  function schreibeIndex(d) { return kv.set('index', { dokumente: d }); }

  /* Papierkorb (Paket «Bibliothek plus»): Ein Dokument im Papierkorb bleibt voll erhalten (Inhalt, Fassungen, Bilder); nur sein Eintrag im
     Verzeichnis trägt 'korb' (Zeit des Löschens). A.liste() zeigt ohne Papierkorb; A.liste({ korb: true }) nur den Papierkorb; { alle: true } beides. */
  A.liste = function (opt) {
    opt = opt || {};
    return A.bereit.then(leseIndex).then(function (d) {
      return Object.keys(d).map(function (id) { var e = d[id]; e.id = id; return e; })
        .filter(function (e) { return opt.alle || (opt.korb ? !!e.korb : !e.korb); })
        .sort(function (a, b) { return a.geaendert < b.geaendert ? 1 : -1; });
    });
  };
  function korbSetzen(id, an) {
    return nacheinander(function () {
      return leseIndex().then(function (ix) {
        if (!ix[id]) throw new Error('Dieses Dokument gibt es in der Ablage nicht mehr.');
        if (an) ix[id].korb = LW.jetzt(); else delete ix[id].korb;
        return schreibeIndex(ix);
      });
    });
  }
  A.inPapierkorb = function (id) { return korbSetzen(id, true); };
  A.zurueckholen = function (id) { return korbSetzen(id, false); };

  A.laden = function (id) {
    return A.bereit.then(function () { return kv.get('d-' + id); }).then(function (kopf) {
      if (!kopf) throw new Error('Dieses Dokument gibt es in der Ablage nicht mehr.');
      var keys = teilSchluesselAlle(id, kopf);
      return leseSchluessel(keys).then(function (ts) {
        ts.forEach(function (t, i) { fpMerke[keys[i]] = fingerabdruck(t); });   // was dort liegt, ist bekannt
        var roh = ts.join(''), doc = JSON.parse(roh), vAlt = +doc.v || 1;
        doc = LW.migriere(doc);
        /* X-06a: Läuft eine Umstellung aus der Migrationstabelle, den Rohtext merken (nur im Speicher). Vor dem ersten Speichern wird er
           als Sicherungsfassung abgelegt; auf der Platte ändert sich bis dahin nichts. */
        if (!doc.nurLesen && LW.migrationNoetig && LW.migrationNoetig(vAlt)) rohAlt[id] = { text: roh, v: vAlt, seiten: doc.seitenZahl || (doc.seiten || []).length };
        else delete rohAlt[id];
        geladenGen[id] = kopf.gen;
        return doc;
      });
    });
  };

  /* NX-04: Speicherbedarf der Ablage messen (nur lesen). Zählt die Zeichen der gespeicherten Teile je Art: Dokumente (aktueller Stand), Fassungen
     (davon Sicherungen vor einer Umstellung) und Medien (Grösse aus dem Kopf; Videos in der Datei-Ablage gesondert). Liest jedes Teil einmal:
     bei vielen Dokumenten dauert das. -> Promise<{ dokumente, fassungen, sicherungen, medienDb, medienDatei, eintraege, je: [{ id, titel, dok, fass, sich }] }> */
  A.speicherbedarf = function () {
    var r = { dokumente: 0, fassungen: 0, sicherungen: 0, medienDb: 0, medienDatei: 0, eintraege: 0, je: [] };
    function laenge(keys) { return leseSchluessel(keys).then(function (ts) { r.eintraege += ts.length; return ts.reduce(function (n, t) { return n + groesse(t); }, 0); }); }
    function fassTeile(id, f) { var l = []; for (var i = 0; i < (f.teile || 0); i++) l.push('f-' + id + '-' + f.fid + '-t' + i); return l; }
    return A.bereit.then(function () { return A.liste({ alle: true }); }).then(function (liste) {
      var p = Promise.resolve();
      liste.forEach(function (e) {
        var z = { id: e.id, titel: e.titel || '', dok: 0, fass: 0, sich: 0 };
        p = p.then(function () { return kv.get('d-' + e.id); }).then(function (kopf) { return kopf ? laenge(teilSchluesselAlle(e.id, kopf)) : 0; })
          .then(function (n) { z.dok = n; return kv.get('fl-' + e.id); })
          .then(function (fl) {
            var q = Promise.resolve();
            ((fl && fl.fassungen) || []).forEach(function (f) { q = q.then(function () { return laenge(fassTeile(e.id, f)); }).then(function (n) { z.fass += n; if (f.sicherung) z.sich += n; }); });
            return q;
          }).then(function () { r.dokumente += z.dok; r.fassungen += z.fass; r.sicherungen += z.sich; r.je.push(z); }, function () { r.je.push(z); });
      });
      return p.then(leseMi).then(function (mi) {
        var q = Promise.resolve();
        Object.keys(mi).forEach(function (mid) {
          q = q.then(function () { return kv.get('m-' + mid); }).then(function (k) { if (!k) return; r.eintraege += 1 + (k.teile || 0); if (k.ablage) r.medienDatei += +k.groesse || 0; else r.medienDb += Math.ceil((+k.groesse || 0) * 4 / 3); });
        });
        return q;
      }).then(function () { return r; });
    });
  };
  /* X-06a: Rohtext eines Dokuments (ohne Migration), für den Trockenlauf (06d-migrationen.js). Speichert nichts. */
  A.rohLaden = function (id) {
    return A.bereit.then(function () { return kv.get('d-' + id); }).then(function (kopf) {
      if (!kopf) throw new Error('Dieses Dokument gibt es in der Ablage nicht mehr.');
      return leseSchluessel(teilSchluesselAlle(id, kopf)).then(function (ts) { return { text: ts.join(''), kopf: kopf }; });
    });
  };
  var rohAlt = {};   // docId -> { text, v, seiten }: Stand vor der Umstellung, bis die Sicherung geschrieben ist
  A.sicherungOffen = function (id) { return !!rohAlt[id]; };
  /* Sicherung als Fassung { sicherung: true, v }; nicht doppelt, falls es für diese Version schon eine gibt. Läuft innerhalb von nacheinander. */
  function sicherungSchreiben(id, nachV) {
    var alt = rohAlt[id]; if (!alt) return Promise.resolve(null);
    return kv.get('fl-' + id).then(function (fl) {
      var liste = (fl && fl.fassungen) || [];
      if (liste.some(function (f) { return f.sicherung && f.v === alt.v; })) { delete rohAlt[id]; return null; }
      var fid = LW.neueId('f');
      return schreibeTeile('f-' + id + '-' + fid, alt.text).then(function (n) {
        liste.push({ fid: fid, zeit: LW.jetzt(), name: 'Vor Umstellung auf Modell ' + (nachV || LW.MODELL_V), auto: false, sicherung: true, v: alt.v, teile: n, seiten: alt.seiten });
        return kv.set('fl-' + id, { fassungen: liste });
      }).then(function () { delete rohAlt[id]; return fid; });
    });
  }

  /* K-01d: Ein Dokument wird nur v3, wenn es Stories hat (verkettete Rahmen, LW.braucheV3); sonst bleibt es v2 und ältere
     Programmfassungen lesen es weiter. Höher als LW.MODELL_V wird nie gespeichert (sonst öffnete das Programm sein eigenes
     Dokument nur lesend), darum wirkt v3 erst, wenn die Leitung MODELL_V auf 3 hebt. */
  function zielVersion(doc) {
    if (!LW.braucheV3) return doc.v;
    var v = LW.braucheV3(doc) ? 3 : 2;
    /* Hat eine eingetragene Migrationsstufe das Dokument umgebaut (doc.migration, 06d), mindestens deren Version: sonst bekämen ältere
       Programmfassungen ein umgebautes Dokument mit alter Kennung */
    (Array.isArray(doc.migration) ? doc.migration : []).forEach(function (m) { if (m && +m.nach > v) v = +m.nach; });
    return v <= LW.MODELL_V ? v : Math.min(+doc.v || 2, LW.MODELL_V);
  }
  A.zielVersion = zielVersion;   // auch für die Projektdatei (34-fassungen.js): eine Regel
  /* Wird ein Dokument zum ersten Mal mit höherer Version gespeichert als auf der Platte, den Stand der Platte vorher als Sicherung
     ablegen (wie nach einer Migration, X-06a): sonst wäre er für ältere Programmfassungen verloren. Läuft innerhalb von nacheinander. */
  function sicherungVorHoeherer(id, kopfAlt, vNeu) {
    var vAlt = kopfAlt ? +kopfAlt.v || 2 : null;
    if (!kopfAlt || vNeu <= vAlt || rohAlt[id]) return Promise.resolve(null);
    return leseSchluessel(teilSchluesselAlle(id, kopfAlt)).then(function (ts) {
      rohAlt[id] = { text: ts.join(''), v: vAlt, seiten: kopfAlt.seiten };
      return sicherungSchreiben(id, vNeu);
    });
  }

  /* A8: Fremden Stand sichern. Ein anderes Fenster hat das Dokument seit dem Laden hier geändert: Der heute gespeicherte Stand wird als benannte
     Fassung «Stand aus anderem Fenster, <Uhrzeit>» abgelegt, bevor «Meinen Stand behalten» ihn überschreibt. Läuft innerhalb von nacheinander
     (kopfAlt = der gelesene Kopf). -> Promise<fid | null> */
  function fremdenStandAblegen(id, kopfAlt) {
    if (!kopfAlt) return Promise.resolve(null);
    return leseSchluessel(teilSchluesselAlle(id, kopfAlt)).then(function (ts) {
      var text = ts.join(''), fid = LW.neueId('f'), d = new Date(), z = function (x) { return (x < 10 ? '0' : '') + x; };
      return kv.get('fl-' + id).then(function (fl) {
        var liste = (fl && fl.fassungen) || [];
        return schreibeTeile('f-' + id + '-' + fid, text).then(function (n) {
          liste.push({ fid: fid, zeit: LW.jetzt(), name: 'Stand aus anderem Fenster, ' + z(d.getHours()) + ':' + z(d.getMinutes()), auto: false, teile: n, seiten: kopfAlt.seiten, zeichen: text.length });
          return kv.set('fl-' + id, { fassungen: liste });
        }).then(function () { return fid; }, function (e) { return loescheTeile('f-' + id + '-' + fid, teile(text).length).then(function () { throw e; }, function () { throw e; }); });
      });
    });
  }
  A.fremdenStandSichern = function (id) {
    return nacheinander(function () { return kv.get('d-' + id).then(function (alt) { return fremdenStandAblegen(id, alt); }); });
  };

  /* A8: Browser-Ablage: Ändert ein anderes Fenster den Kopf des hier offenen Dokuments, meldet 'ablage-fremd' { id, gen } (einmal je fremder gen).
     Das Ereignis 'storage' kommt nur in den anderen Fenstern an, nie im schreibenden. Die Anzeige baut der Rahmen (16-rahmen.js). */
  var fremdGemeldet = {};
  A.bereit.then(function () {
    if (A.art !== 'browser' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('storage', function (ev) {
      try {
        var d = LW.zustand && LW.zustand.doc;
        if (!ev || !d || !d.id || ev.key !== 'lw1:d-' + d.id || !ev.newValue) return;
        var gen = JSON.parse(ev.newValue).gen;
        if (!gen || gen === geladenGen[d.id] || fremdGemeldet[d.id] === gen) return;
        fremdGemeldet[d.id] = gen;
        LW.melde('ablage-fremd', { id: d.id, gen: gen });
      } catch (e) { /* ein unlesbarer Eintrag meldet nichts */ }
    });
  });

  /* speichern: Teile unter neuer Generation, Kopf zuletzt, alte Teile danach weg */
  A.speichern = function (doc, opt) {
    opt = opt || {};
    if (doc.nurLesen) return Promise.reject(new Error('Dieses Dokument stammt aus einer neueren Ausgabe des Werkzeugs und wird nur gelesen.'));
    var id = doc.id;
    return nacheinander(function () {
      return kv.get('d-' + id).then(function (alt) {
        if (alt && !opt.erzwingen && geladenGen[id] !== alt.gen) {
          var e = new Error('Dieses Dokument wurde in einem anderen Fenster oder auf einem anderen Gerät geändert.');
          e.konflikt = true; throw e;
        }
        var vNeu = zielVersion(doc);
        /* A8: «Meinen Stand behalten» über einen fremden Stand: diesen vorher als Fassung ablegen; scheitert das, wird nicht überschrieben */
        var fremd = alt && opt.erzwingen && geladenGen[id] !== alt.gen ? fremdenStandAblegen(id, alt) : Promise.resolve(null);
        return fremd.then(function () { return sicherungSchreiben(id); }).then(function () { return sicherungVorHoeherer(id, alt, vNeu); })   // X-06a: Sicherung zuerst; scheitert sie, wird nicht gespeichert
          .then(function () { doc.v = vNeu; return alt; });
      }).then(function (alt) {
        var gen = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        var ts = teileNachSeiten(doc), fps = ts.map(fingerabdruck), tg = [], keys = [], los = [];
        for (var i = 0; i < ts.length; i++) {   // gleicher Inhalt wie der zuletzt bekannte Teil an dieser Stelle: nicht neu schreiben
          var ak = alt && i < (alt.teile || 0) ? teilSchluessel(id, alt, i) : null;
          if (ak && fpMerke[ak] === fps[i]) { tg.push(alt.tg && alt.tg[i] != null ? alt.tg[i] : alt.gen); keys.push(ak); A.stat.uebersprungen++; }
          else { tg.push(gen); keys.push('d-' + id + '-g' + gen + '-t' + i); los.push(i); }
        }
        A.stat.letzte = { teile: ts.length, geschrieben: los.length, uebersprungen: ts.length - los.length };
        var neu = los.map(function (i) { return keys[i]; });
        return schreibeAuswahl(keys, ts, fps, los).then(function () {
          var kopf = { v: doc.v, gen: gen, teile: ts.length, titel: doc.titel, art: doc.art, geaendert: doc.geaendert, seiten: doc.seitenZahl || doc.seiten.length };
          kopf.tg = tg;   // immer schreiben (Generation je Teil), auch ohne Wiederverwendung
          return kv.set('d-' + id, kopf)
            .then(function () { geladenGen[id] = gen; }, function (e) { return raeumeNeueAuf(id, gen, neu, alt, e, true); })
            .then(function () {   // Teile der alten Fassung, die nicht mehr gebraucht werden, erst nach dem Kopf entfernen
              if (!alt) return null;
              var neuSet = {}; keys.forEach(function (k) { neuSet[k] = 1; });
              return loescheSchluessel(teilSchluesselAlle(id, alt).filter(function (k) { return !neuSet[k]; }));
            })
            .then(leseIndex).then(function (ix) {
              var e = { titel: doc.titel, art: doc.art, geaendert: doc.geaendert, seiten: doc.seitenZahl || doc.seiten.length };
              if (doc.lernpfad) e.lernpfad = true;
              if (doc.klasse) e.klasse = doc.klasse;
              if (doc.lernsituation) e.lernsituation = doc.lernsituation;
              if (ix[id] && ix[id].korb) e.korb = ix[id].korb;   // ein Dokument im Papierkorb bleibt dort
              ix[id] = e;
              return schreibeIndex(ix);
            });
        }, function (e) { return raeumeNeueAuf(id, gen, neu, alt, e, false); });
      });
    });
  };

  A.loeschen = function (id) {
    return nacheinander(function () {
      return kv.get('d-' + id).then(function (kopf) {
        var p = kopf ? loescheSchluessel(teilSchluesselAlle(id, kopf)) : Promise.resolve();
        return p.then(function () { return kv.get('fl-' + id); }).then(function (fl) {
          var q = Promise.resolve();
          ((fl && fl.fassungen) || []).forEach(function (f) { q = q.then(function () { return loescheTeile('f-' + id + '-' + f.fid, f.teile); }); });
          return q;
        }).then(function () { return kv.del('fl-' + id).catch(function () {}); })
          .then(function () { return kv.del('d-' + id); })
          .then(function () { return medienFreigeben(id).catch(function () { /* Reste stören nicht */ }); })
          .then(leseIndex).then(function (ix) { delete ix[id]; delete geladenGen[id]; return schreibeIndex(ix); });
      });
    });
  };

  /* ---------- Fassungen (volle Kopien; automatische werden nach Anzahl und Grösse aufgeräumt) ---------- */
  A.fassungen = function (id) {
    return A.bereit.then(function () { return kv.get('fl-' + id); }).then(function (fl) {
      return ((fl && fl.fassungen) || []).slice().sort(function (a, b) { return a.zeit < b.zeit ? 1 : -1; });
    });
  };
  /* A7: Automatische Fassungen zusammen höchstens AUTO_FAKTOR-mal so gross wie das Dokument (und höchstens MAX_AUTO_FASSUNGEN). Die Grösse steht
     als 'zeichen' im Eintrag; fehlt sie (ältere Einträge), gilt die Grösse des Dokuments. Älteste zuerst; benannte Fassungen und Sicherungen nie.
     Die neue (neuGr > 0, wenn sie automatisch ist) zählt mit und bleibt immer. Kleine Dokumente: die Grenze liegt mindestens bei AUTO_MIN Zeichen,
     sonst gäbe es bei einem Dokument von 2 KB nur 3 Fassungen. -> Einträge, die weg sollen */
  var AUTO_FAKTOR = 3, AUTO_MIN = 300000;
  function autoWeg(liste, neuGr, docGr) {
    var autos = liste.filter(function (f) { return f.auto && !f.sicherung; }).sort(function (a, b) { return a.zeit < b.zeit ? -1 : 1; });
    function gr(f) { return f.zeichen > 0 ? f.zeichen : docGr; }
    var summe = neuGr, anzahl = autos.length + (neuGr > 0 ? 1 : 0), weg = [];
    autos.forEach(function (f) { summe += gr(f); });
    while (autos.length && (anzahl > MAX_AUTO_FASSUNGEN || summe > Math.max(AUTO_FAKTOR * docGr, AUTO_MIN))) { var f = autos.shift(); weg.push(f); anzahl--; summe -= gr(f); }
    return weg;
  }
  var autoMeldungGezeigt = false;   // die Meldung über eine gescheiterte Auto-Fassung kommt einmal je Sitzung
  A.fassungSpeichern = function (id, name, auto, docOpt) {
    var doc = docOpt || (LW.zustand.doc && LW.zustand.doc.id === id ? LW.zustand.doc : null);
    if (!doc) return Promise.reject(new Error('Es ist kein Dokument geöffnet.'));
    var text = JSON.stringify(doc), fid = LW.neueId('f'), geschrieben = false;
    return nacheinander(function () {
      /* Zuerst Platz schaffen (die Eintragsliste ohne die weichenden Fassungen), dann die neue schreiben: ein voller Speicher erholt sich so von selbst. */
      return kv.get('fl-' + id).then(function (fl) {
        var liste = (fl && fl.fassungen) || [], weg = autoWeg(liste, auto ? text.length : 0, text.length), p = Promise.resolve();
        if (!weg.length) return liste;
        liste = liste.filter(function (f) { return weg.indexOf(f) < 0; });
        return kv.set('fl-' + id, { fassungen: liste }).then(function () {
          weg.forEach(function (f) { p = p.then(function () { return loescheTeile('f-' + id + '-' + f.fid, f.teile); }); });
          return p;
        }).then(function () { return liste; });
      }).then(function (liste) {
        geschrieben = true;
        return schreibeTeile('f-' + id + '-' + fid, text).then(function (n) {
          liste.push({ fid: fid, zeit: LW.jetzt(), name: name || '', auto: !!auto, teile: n, seiten: doc.seitenZahl || doc.seiten.length, zeichen: text.length });
          return kv.set('fl-' + id, { fassungen: liste });
        });
      }).then(function () { return fid; }, function (e) {
        /* Gescheitert: halb geschriebene Teile wieder entfernen (der Eintrag in der Liste kam erst nach den Teilen) */
        var rest = geschrieben ? loescheTeile('f-' + id + '-' + fid, teile(text).length) : Promise.resolve();
        return rest.then(function () { throw e; }, function () { throw e; });
      });
    }).catch(function (e) {
      if (auto && !autoMeldungGezeigt && LW.ui && LW.ui.fehler) {
        autoMeldungGezeigt = true;
        try { LW.ui.fehler('Die automatische Fassung liess sich nicht ablegen. Dein Dokument ist trotzdem gespeichert', e); } catch (x) { /* Meldung darf nichts verdecken */ }
      }
      throw e;
    });
  };
  A.fassungLaden = function (id, fid) {
    return A.bereit.then(function () { return kv.get('fl-' + id); }).then(function (fl) {
      var f = ((fl && fl.fassungen) || []).filter(function (x) { return x.fid === fid; })[0];
      if (!f) throw new Error('Diese Fassung gibt es nicht mehr.');
      return leseTeile('f-' + id + '-' + fid, f.teile).then(function (text) { return LW.migriere(JSON.parse(text)); });
    });
  };
  /* X-06e Rückweg: neueste Sicherung vor einer Umstellung (Fassung mit sicherung: true) oder null. */
  A.neuesteSicherung = function (id) {
    return A.fassungen(id).then(function (fs) { return fs.filter(function (f) { return f.sicherung; })[0] || null; });
  };
  /* X-06e Rückweg: Sicherungsfassung als Text einer Projektdatei { format, v, doc, medien }. Liest den Rohtext (leseTeile), migriert NICHT,
     doc.v bleibt wie gesichert (die Datei liest dann auch ein Programm, das nur das alte Modell kennt). Die Medien kommen aus der Medienliste
     dieses Rohdokuments; es wird nur gelesen, nichts neu verknüpft. Der Aufrufer lädt mit LW.herunterladen herunter. */
  A.sicherungAlsDatei = function (id, fid) {
    return A.bereit.then(function () { return kv.get('fl-' + id); }).then(function (fl) {
      var f = ((fl && fl.fassungen) || []).filter(function (x) { return x.fid === fid; })[0];
      if (!f) throw new Error('Diese Fassung gibt es nicht mehr.');
      if (!f.sicherung) throw new Error('Das ist keine Sicherung vor einer Umstellung.');
      return leseTeile('f-' + id + '-' + fid, f.teile).then(function (text) {
        var doc = JSON.parse(text);
        return LW.medien.alleVon(doc).then(function (medien) {
          return JSON.stringify({ format: 'lernwerkzeug', v: doc.v != null ? doc.v : (f.v || 2), doc: doc, medien: medien });
        });
      });
    });
  };
  A.fassungLoeschen = function (id, fid, opt) {
    opt = opt || {};
    return nacheinander(function () {
      return kv.get('fl-' + id).then(function (fl) {
        var liste = (fl && fl.fassungen) || [];
        var f = liste.filter(function (x) { return x.fid === fid; })[0];
        if (!f) return;
        if (f.sicherung && !opt.sicherungAuch) throw new Error('Diese Fassung ist die Sicherung vor der Umstellung. Sie wird nur nach einer zweiten Rückfrage gelöscht.');   // X-06a
        return loescheTeile('f-' + id + '-' + fid, f.teile).then(function () {
          return kv.set('fl-' + id, { fassungen: liste.filter(function (x) { return x.fid !== fid; }) });
        });
      });
    });
  };

  /* ---------- Medien (Bilder): getrennt vom Dokument, unveränderlich, je ID ----------
     Eintrag 'm-<mid>' = { typ, teile, bpx, hpx, name }, Daten als Base64 in Teilen 'm-<mid>-tN'.
     Verzeichnis 'mi' = { medien: { mid: [docId, …] } }: Ein Medium wird erst gelöscht, wenn kein Dokument es mehr braucht. */
  function leseMi() { return kv.get('mi').then(function (x) { return (x && x.medien) || {}; }); }
  /* Grosse Dateien (Etappe 5): Videos liegen nicht in der Datenbank, sondern in der Datei-Ablage des Artefakts (Fähigkeit «assets»,
     nur MP4 und WebM, bis 20 MiB). Kopf 'm-<mid>' = { typ, teile: 0, ablage: assetId, groesse, name }. Ohne diese Ablage (Browser, Tests,
     andere Dateiarten wie Audio) bleiben die Daten in Teilen in der Datenbank; dann gilt die kleinere Grenze A.MAX_DATEI_KLEIN. */
  A.MAX_DATEI_GROSS = 20 * 1024 * 1024; A.MAX_DATEI_KLEIN = 4 * 1024 * 1024;
  A.GROSS_TYPEN = { 'video/mp4': 1, 'video/webm': 1 };
  var dateiAblage = null;
  A.dateien = function () { if (!dateiAblage) dateiAblage = LW.faehigkeit('assets').then(function (ns) { return ns && ns.upload ? ns : null; }, function () { return null; }); return dateiAblage; };
  A.dateienSetzen = function (ns) { dateiAblage = Promise.resolve(ns || null); };   // für Tests und für die spätere Offline-App
  /* Grösste erlaubte Datei dieses Typs in Bytes */
  A.dateiGrenze = function (typ) { return A.dateien().then(function (ns) { return ns && A.GROSS_TYPEN[typ] ? A.MAX_DATEI_GROSS : A.MAX_DATEI_KLEIN; }); };
  function ablageFehler(e) {
    var c = e && e.code;
    if (e) console.warn('Datei-Ablage', c || '', e && e.message);
    return new Error(c === 'too_large' ? 'Die Datei ist zu gross für die Ablage (höchstens 20 MB).' : c === 'unsupported_type' ? 'Diese Dateiart nimmt die Ablage nicht an.' :
      c === 'quota_or_state' ? 'Die Ablage für Dateien ist voll. Lösche Videos, die du nicht mehr brauchst.' : c === 'rate_limited' ? 'Zu viele Dateien auf einmal. Versuch es in einer Minute noch einmal.' :
      'Die Datei konnte nicht abgelegt werden. Versuch es noch einmal.');   // kein technischer Rohtext in der Oberfläche (Wörterliste); er steht oben in der Konsole
  }
  function blobAus(m) {
    if (m.blob) return m.blob;
    var s = atob(m.b64), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new Blob([b], { type: m.typ });
  }
  function b64Aus(blob) {
    return blob.arrayBuffer().then(function (ab) { var b = new Uint8Array(ab), s = ''; for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); });
  }
  A.mediumSpeichern = function (docId, m) {
    var mid = m.id || LW.neueId('m');
    return nacheinander(function () {
      /* Die Datei-Ablage wird nur für Videos gefragt: Die Frage kann beim ersten Mal über eine Sekunde dauern, Bilder sollen darauf nicht warten. */
      return (A.GROSS_TYPEN[m.typ] ? A.dateien() : Promise.resolve(null)).then(function (ns) {
        var groesse = m.blob ? m.blob.size : Math.floor((m.b64 || '').length * 3 / 4);
        if (ns && A.GROSS_TYPEN[m.typ]) {
          return ns.upload(blobAus(m), { type: m.typ }).then(function (r) {
            return kv.set('m-' + mid, { typ: m.typ, teile: 0, ablage: r.id, groesse: r.sizeBytes || groesse, bpx: m.bpx || 0, hpx: m.hpx || 0, name: m.name || '' });
          }, function (e) { throw ablageFehler(e); });
        }
        if (m.datei && groesse > A.MAX_DATEI_KLEIN) throw new Error('Die Datei ist zu gross (' + (groesse / 1048576).toFixed(1).replace('.', ',') + ' MB). Ohne die Datei-Ablage sind höchstens ' + Math.round(A.MAX_DATEI_KLEIN / 1048576) + ' MB möglich.');
        return (m.b64 != null ? Promise.resolve(m.b64) : b64Aus(m.blob)).then(function (b64) { m.b64 = b64; return schreibeTeile('m-' + mid, b64); }).then(function (n) {
          return kv.set('m-' + mid, { typ: m.typ, teile: n, groesse: groesse, bpx: m.bpx || 0, hpx: m.hpx || 0, name: m.name || '' });
        });
      }).then(leseMi).then(function (mi) {
        var l = mi[mid] || []; if (l.indexOf(docId) < 0) l.push(docId); mi[mid] = l;
        return kv.set('mi', { medien: mi });
      }).then(function () { return mid; });
    });
  };
  A.mediumLaden = function (mid) {
    return A.bereit.then(function () { return kv.get('m-' + mid); }).then(function (kopf) {
      if (!kopf) throw new Error('Ein Bild fehlt in der Ablage.');
      if (kopf.ablage) return { id: mid, typ: kopf.typ, b64: null, ablage: kopf.ablage, url: '/_blob/' + kopf.ablage, groesse: kopf.groesse || 0, bpx: kopf.bpx, hpx: kopf.hpx, name: kopf.name };
      return leseTeile('m-' + mid, kopf.teile).then(function (b64) { return { id: mid, typ: kopf.typ, b64: b64, groesse: kopf.groesse || Math.floor(b64.length * 3 / 4), bpx: kopf.bpx, hpx: kopf.hpx, name: kopf.name }; });
    });
  };
  /* Meldet: Dokument docId braucht diese Medien (z. B. nach Kopieren in ein neues Dokument). */
  A.medienVerknuepfen = function (docId, mids) {
    if (!mids || !mids.length) return Promise.resolve();
    return nacheinander(function () {
      return leseMi().then(function (mi) {
        mids.forEach(function (mid) { var l = mi[mid] || []; if (l.indexOf(docId) < 0) l.push(docId); mi[mid] = l; });
        return kv.set('mi', { medien: mi });
      });
    });
  };
  function medienFreigeben(docId) {
    return leseMi().then(function (mi) {
      var p = Promise.resolve(), anders = false;
      Object.keys(mi).forEach(function (mid) {
        var i = mi[mid].indexOf(docId);
        if (i < 0) return;
        mi[mid].splice(i, 1); anders = true;
        if (!mi[mid].length) {
          delete mi[mid];
          p = p.then(function () { return kv.get('m-' + mid); }).then(function (kopf) {
            if (!kopf) return;
            var weg = kopf.ablage ? A.dateien().then(function (ns) { return ns ? ns.delete(kopf.ablage) : null; }).catch(function (e) { console.warn('Datei-Ablage: Löschen ging nicht', e && e.code); }) : Promise.resolve();
            return weg.then(function () { return loescheTeile('m-' + mid, kopf.teile); }).then(function () { return kv.del('m-' + mid).catch(function () {}); });
          });
        }
      });
      return p.then(function () { return anders ? kv.set('mi', { medien: mi }) : null; });
    });
  }

  /* Gibt die Bilder eines Besitzers frei (Dokument oder z. B. ein Baustein 'bs-<id>'). */
  A.medienFreigeben = function (besitzerId) { return nacheinander(function () { return medienFreigeben(besitzerId); }); };

  /* ---------- Sammlungen: Inhalt, der zu keinem einzelnen Dokument gehört (z. B. Bausteine) ----------
     Eintrag 'sm-<name>' = { teile, zeit }, Daten als JSON-Text in Teilen 'sm-<name>-tN'. name: nur Kleinbuchstaben. */
  function sammlungName(name) { if (!/^[a-z]{1,24}$/.test(String(name))) throw new Error('Ungültiger Name der Sammlung.'); return 'sm-' + name; }
  /* K1 (BUG-07): Teile liegen unter 'sm-<name>-g<gen>-t<i>'; ein Schlüssel wird nie mit anderem Inhalt überschrieben, der Kopf schaltet um.
     Köpfe ohne 'gen' (altes Format) lesen ihre Teile unter 'sm-<name>-t<i>'. Ältere Programmfassungen können das neue Format nicht lesen (wie bei 'tg' der Dokumente). */
  function sammlungPraefix(k, kopf) { return kopf && kopf.gen ? k + '-g' + kopf.gen : k; }
  A.sammlungLaden = function (name) {
    var k; try { k = sammlungName(name); } catch (e) { return Promise.reject(e); }
    return A.bereit.then(function () { return kv.get(k); }).then(function (kopf) {
      if (!kopf) return null;
      return leseTeile(sammlungPraefix(k, kopf), kopf.teile).then(function (text) { return JSON.parse(text); });
    });
  };
  A.sammlungSpeichern = function (name, daten) {
    var k; try { k = sammlungName(name); } catch (e) { return Promise.reject(e); }
    var text = JSON.stringify(daten);
    return nacheinander(function () {
      return kv.get(k).then(function (alt) {
        var gen = (alt && +alt.gen > 0 ? +alt.gen : 0) + 1;
        return schreibeTeile(k + '-g' + gen, text).then(function (n) {
          return kv.set(k, { teile: n, gen: gen, zeit: LW.jetzt() }).then(function () {
            return alt ? loescheTeile(sammlungPraefix(k, alt), alt.teile) : null;   // erst nach dem Umschalten des Kopfs: die alten Teile entfernen (Reste stören nicht)
          });
        });
      });
    });
  };

  /* kleine Einstellungen (Fensterbreiten usw.): nur Browser, darf fehlen */
  /* Kleine Werte je Person, über alle Dokumente (z. B. eigene Wörter der Rechtschreibung, eigene Autokorrektur; Etappe 6).
     Über denselben Adapter wie die Dokumente (Konto oder Browser). Schlüssel: Kleinbuchstaben, Ziffern, Bindestrich. Höchstens 150'000 Zeichen als JSON. */
  A.wert = function (schluessel) {
    if (!/^[a-z0-9-]{1,40}$/.test(String(schluessel))) return Promise.reject(new Error('Ungültiger Name für eine Einstellung.'));
    return A.bereit.then(function () { return kv.get('w-' + schluessel); }).then(function (x) { return x && Object.prototype.hasOwnProperty.call(x, 'wert') ? x.wert : null; });
  };
  A.wertSetzen = function (schluessel, wert) {
    if (!/^[a-z0-9-]{1,40}$/.test(String(schluessel))) return Promise.reject(new Error('Ungültiger Name für eine Einstellung.'));
    var text; try { text = JSON.stringify(wert === undefined ? null : wert); } catch (e) { return Promise.reject(new Error('Diese Einstellung lässt sich nicht speichern.')); }
    if (text.length > 150000) return Promise.reject(new Error('Diese Einstellung ist zu gross zum Speichern.'));
    return A.bereit.then(function () { return nacheinander(function () { return wert == null ? kv.del('w-' + schluessel).catch(function () {}) : kv.set('w-' + schluessel, { wert: JSON.parse(text) }); }); }).then(function () { LW.melde('wert', { schluessel: schluessel }); });
  };
  A.merke = function (k, v) { try { localStorage.setItem('lw1-ui:' + k, JSON.stringify(v)); } catch (e) { /* egal */ } };
  A.gemerkt = function (k, vorgabe) { try { var t = localStorage.getItem('lw1-ui:' + k); return t == null ? vorgabe : JSON.parse(t); } catch (e) { return vorgabe; } };
})();

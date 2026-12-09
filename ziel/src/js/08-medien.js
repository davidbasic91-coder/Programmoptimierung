/* == 08-medien.js: Bilder laden, verkleinern, in der Ablage halten; Blocktyp «bild». Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW, M = LW.medien = {};
  var MAX_KANTE = 2400;          // längste Seite in Bildpunkten; grössere Bilder werden verkleinert
  var cache = {};                // mid -> Promise<Medium>

  function b64AusBytes(b) {
    var s = '';
    for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function bytesAusB64(b64) {
    var s = atob(b64), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  M.b64AusBytes = b64AusBytes; M.bytesAusB64 = bytesAusB64;
  function fertig(m) {
    if (m.b64 == null) { m.dataUrl = null; m.bytes = function () { throw new Error('Diese Datei liegt in der Datei-Ablage. Nimm LW.medien.bytesVon.'); }; return m; }
    m.dataUrl = 'data:' + m.typ + ';base64,' + m.b64;
    m.bytes = function () { return bytesAusB64(m.b64); };
    return m;
  }
  function ladeBild(url) {
    return new Promise(function (ok, nein) {
      var img = new Image();
      img.onload = function () { ok(img); };
      img.onerror = function () { nein(new Error('Das Bild lässt sich nicht lesen (Format unbekannt oder Datei beschädigt).')); };
      img.src = url;
    });
  }
  /* Macht aus einer Datei (Blob) ein Medium { typ: 'image/png' | 'image/jpeg', b64, bpx, hpx, name }.
     PNG und JPEG bleiben unverändert, wenn sie klein genug sind; alles andere wird in PNG umgerechnet. */
  M.ausBlob = function (blob, name) {
    var typ = (blob.type || '').toLowerCase();
    if (/emf|wmf|tiff/.test(typ) || /\.(emf|wmf|tiff?)$/i.test(name || '')) {
      return Promise.reject(new Error('Dieses Bildformat (' + (typ || name) + ') kann der Browser nicht zeigen.'));
    }
    var url = URL.createObjectURL(blob);
    return ladeBild(url).then(function (img) {
      var b = img.naturalWidth || 300, h = img.naturalHeight || 150;
      var direkt = (typ === 'image/png' || typ === 'image/jpeg') && Math.max(b, h) <= MAX_KANTE;
      if (direkt) {
        return blob.arrayBuffer().then(function (ab) { return { typ: typ, b64: b64AusBytes(new Uint8Array(ab)), bpx: b, hpx: h, name: name || '' }; });
      }
      var f = Math.min(1, MAX_KANTE / Math.max(b, h)), cb = Math.max(1, Math.round(b * f)), ch = Math.max(1, Math.round(h * f));
      var c = document.createElement('canvas'); c.width = cb; c.height = ch;
      var ziel = typ === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      var g = c.getContext('2d');
      if (ziel === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, cb, ch); }
      g.drawImage(img, 0, 0, cb, ch);
      var du = c.toDataURL(ziel, 0.88);
      return { typ: ziel, b64: du.slice(du.indexOf(',') + 1), bpx: cb, hpx: ch, name: name || '' };
    }).then(function (m) { URL.revokeObjectURL(url); return m; }, function (e) { URL.revokeObjectURL(url); throw e; });
  };
  M.ausBytes = function (bytes, typ, name) { return M.ausBlob(new Blob([bytes], { type: typ || '' }), name); };
  M.ausDataUrl = function (dataUrl, name) {
    var m = /^data:([^;,]+)[^,]*;base64,(.*)$/.exec(String(dataUrl || '').replace(/\s+/g, ''));
    if (!m) return Promise.reject(new Error('Das Bild lässt sich nicht lesen.'));
    return M.ausBytes(bytesAusB64(m[2]), m[1], name);
  };
  /* Legt ein Medium in der Ablage ab (für das Dokument docId, sonst das geöffnete) und gibt es mit ID zurück. */
  M.speichere = function (medium, docId) {
    docId = docId || (LW.zustand.doc && LW.zustand.doc.id);
    if (!docId) return Promise.reject(new Error('Kein Dokument für das Bild.'));
    return LW.ablage.mediumSpeichern(docId, medium).then(function (mid) {
      medium.id = mid;
      if (medium.b64 == null) { delete cache[mid]; return M.hole(mid); }   // liegt in der Datei-Ablage: frisch holen (mit url)
      delete medium.blob; fertig(medium);
      cache[mid] = Promise.resolve(medium);
      return medium;
    });
  };
  /* Holt ein Medium: { id, typ, b64, bpx, hpx, name, dataUrl, bytes() }. */
  M.hole = function (mid) {
    if (!cache[mid]) cache[mid] = LW.ablage.mediumLaden(mid).then(fertig).catch(function (e) { delete cache[mid]; throw e; });
    return cache[mid];
  };
  /* ---------- Dateien ohne Bildumwandlung (Video, Audio; Etappe 5, AUFBAU §17) ----------
     M.ausDatei prüft die Grösse (Videos MP4/WebM bis 20 MB in der Datei-Ablage, alles andere bis 4 MB in der Datenbank) und gibt ein Medium
     für M.speichere. Ein so gespeichertes Medium hat entweder b64 (klein) oder url (gross); darum immer M.url und M.bytesVon benutzen. */
  M.ausDatei = function (blob, name) {
    if (!blob || !blob.size) return Promise.reject(new Error('Die Datei ist leer.'));
    var typ = blob.type || 'application/octet-stream';
    return LW.ablage.dateiGrenze(typ).then(function (max) {
      if (blob.size > max) throw new Error('Die Datei ist zu gross (' + (blob.size / 1048576).toFixed(1).replace('.', ',') + ' MB). Erlaubt sind hier höchstens ' + Math.round(max / 1048576) + ' MB.');
      return { typ: typ, blob: blob, datei: true, bpx: 0, hpx: 0, name: name || blob.name || '' };
    });
  };
  var urls = {};
  /* Adresse zum Abspielen oder Anzeigen (bleibt gültig, solange die Seite offen ist) */
  M.url = function (mid) {
    if (!urls[mid]) urls[mid] = M.hole(mid).then(function (m) { return m.url || URL.createObjectURL(new Blob([m.bytes()], { type: m.typ })); }).catch(function (e) { delete urls[mid]; throw e; });
    return urls[mid];
  };
  /* Rohdaten eines Mediums, auch wenn es in der Datei-Ablage liegt -> Promise<Uint8Array> */
  M.bytesVon = function (mid) {
    return M.hole(mid).then(function (m) {
      if (m.b64 != null) return m.bytes();
      return fetch(m.url).then(function (r) { if (!r.ok) throw new Error('Die Datei «' + (m.name || mid) + '» fehlt in der Ablage.'); return r.arrayBuffer(); }).then(function (ab) { return new Uint8Array(ab); });
    });
  };
  /* Für Projektdatei und Kopien: alle Medien eines Dokuments als { mid: { typ, b64, bpx, hpx, name } }.
     fehlend (optional, Liste): bekommt die IDs, die in der Ablage fehlen oder sich nicht lesen lassen (K2, SONST-Q21: nicht still übergehen). */
  M.alleVon = function (doc, fehlend) {
    var out = {};
    return Promise.all(LW.medienIds(doc).map(function (mid) {
      return M.hole(mid).then(function (m) {
        if (m.b64 != null) { out[mid] = { typ: m.typ, b64: m.b64, bpx: m.bpx, hpx: m.hpx, name: m.name }; return; }
        return M.bytesVon(mid).then(function (b) { out[mid] = { typ: m.typ, b64: b64AusBytes(b), bpx: m.bpx, hpx: m.hpx, name: m.name }; });   // Video aus der Datei-Ablage: kommt ganz in die Projektdatei
      }).catch(function () { if (Array.isArray(fehlend)) fehlend.push(mid); /* fehlt: Platzhalter im Dokument */ });
    })).then(function () { return out; });
  };

  /* ---------- Blocktyp «bild» ---------- */
  LW.blocktyp('bild', {
    name: 'Bild',
    zeichne: function (block) {
      var f = document.createElement('figure');
      f.className = 'lw-bild';
      if (block.ausrichtung) f.setAttribute('data-aus', block.ausrichtung);
      var img = document.createElement('img');
      img.alt = block.dekorativ ? '' : (block.alt || '');
      img.draggable = false;
      var b = +block.b || 60, v = +block.v || 0.75;
      img.style.width = b + 'mm'; img.style.height = (b * v) + 'mm';
      if (!block.dekorativ && !block.alt) f.setAttribute('data-ohne-alt', 'true');
      f.appendChild(img);
      if (typeof block.beschriftung === 'string' && block.beschriftung.trim()) {   // «Abbildung N: Text»; die Nummer setzt 07-dossier.js
        var fc = document.createElement('figcaption'); fc.className = 'lw-bildtext';
        var nr = document.createElement('span'); nr.className = 'lw-abb-nr'; nr.textContent = 'Abbildung:';
        fc.appendChild(nr); fc.appendChild(document.createTextNode(' ' + block.beschriftung.trim()));
        fc.style.maxWidth = Math.max(b, 40) + 'mm';
        f.appendChild(fc);
      }
      M.hole(block.medienId).then(function (m) { img.src = m.dataUrl; }, function () { f.setAttribute('data-fehlt', 'true'); f.title = 'Dieses Bild fehlt in der Ablage.'; });
      return f;
    },
    text: function (block) { return [block.dekorativ ? '' : (block.alt || ''), block.beschriftung || ''].filter(Boolean).join(' '); }
  });

  /* ---------- Bild aus Datei einfügen (einfacher Vorgriff: braucht es, damit Alternativtext und Exporte prüfbar sind;
     Zuschneiden, Grösse ändern, freies Platzieren folgen mit «Bilder» in Etappe 4) ---------- */
  M.fuegeEin = function (blob, name) {
    var doc = LW.zustand.doc;
    if (!doc) return Promise.reject(new Error('Öffne zuerst ein Dokument.'));
    if (blob.size > 25 * 1024 * 1024) return Promise.reject(new Error('Das Bild ist zu gross (über 25 MB).'));
    LW.editor.syncAusDom();
    var a = LW.editor.auswahl(), nachBlock = a.blockIds.length ? a.blockIds[a.blockIds.length - 1] : null, seitenId = a.seitenId || LW.zustand.seitenId;
    return M.ausBlob(blob, name).then(function (m) { return M.speichere(m); }).then(function (m) {
      var neuId = null;
      LW.aendern('Bild einfügen', function (d) {
        var f = nachBlock ? LW.block(nachBlock) : null, rahmen, index;
        if (f) { rahmen = f.rahmen; index = f.index + 1; }
        else {
          var s = LW.seite(seitenId) || d.seiten[0];
          rahmen = s.rahmen.filter(function (r) { return r.typ === 'text' && (r.rolle === 'haupt' || r.rolle === 'inhalt'); })[0] || s.rahmen.filter(function (r) { return r.typ === 'text'; })[0];
          if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Textrahmen für das Bild.');
          index = rahmen.bloecke.length;
        }
        var breite = Math.min(rahmen.b, Math.max(10, m.bpx / 96 * 25.4));
        var b = LW.neuerBildblock(m, Math.round(breite * 10) / 10);
        var nb = rahmen.bloecke.slice(); nb.splice(index, 0, b); rahmen.bloecke = nb; neuId = b.id;   // Story-sicher: verkettete Rahmen liefern eine eingefrorene Ansicht
      });
      return neuId;
    });
  };
  LW.befehl('bild.einfuegen', {
    titel: 'Bild aus Datei einfügen',
    aktiv: function () { return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus !== 'bearbeiten' ? 'Nur im Modus «Bearbeiten» möglich.' : true; },
    ausfuehren: function () {
      var eingabe = document.createElement('input');
      eingabe.type = 'file'; eingabe.accept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml';
      eingabe.setAttribute('data-lw-bildwahl', '1'); eingabe.style.display = 'none';
      document.body.appendChild(eingabe);
      eingabe.addEventListener('change', function () {
        var f = eingabe.files && eingabe.files[0]; eingabe.remove();
        if (!f) return;
        M.fuegeEin(f, f.name).then(function (id) {
          if (id) LW.ui.toast('Bild eingefügt. Doppelklick auf das Bild: Alternativtext schreiben.', 'ok');
        }, function (e) { if (LW.ui.fehler) LW.ui.fehler('Das Bild liess sich nicht einfügen', e); else LW.ui.toast('Das Bild liess sich nicht einfügen.', 'fehler'); });
      });
      eingabe.click();
      return true;
    }
  });
})();

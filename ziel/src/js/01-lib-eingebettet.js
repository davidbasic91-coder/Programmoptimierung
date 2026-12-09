/* 01-lib-eingebettet.js – Bibliotheken und Schriften, die bauen-einbetten.py in die index.html legt.
   Format im HTML (vom Bauskript erzeugt):
     Script-Element mit type="text/plain", id="lw-lib-…", data-url="lib/pdf-lib.min.js", data-enc="text": Quelltext, «<» vor «/script» und «!--» ist mit  maskiert
     gleiche Form für Schriften: data-url="schriften/InterVariable.woff2", data-enc="base64"
   LW.eingebettet.holeText(url)    -> String oder null (nicht eingebettet)
   LW.eingebettet.holeBytes(url)   -> Uint8Array oder null
   LW.eingebettet.fuehreAus(url)   -> Promise (Skript ausgeführt) oder null (nicht eingebettet)
   LW.eingebettet.hat(url), .liste()
   LW.holeDatei(url)               -> Promise<ArrayBuffer>: erst eingebettet, sonst fetch (Nebendatei/Netz)
   Kein Netz, kein fetch, kein eval. Läuft vor allen Modulen ab 02. */
(function () {
  'use strict';
  var LW = window.LW = window.LW || {};
  var textCache = {}, bytesCache = {};

  function norm(url) { return String(url || '').replace(/^\.\//, '').replace(/[?#].*$/, ''); }
  function knoten(url) {
    var u = norm(url), all = document.querySelectorAll('script[data-url]'), i;
    for (i = 0; i < all.length; i++) if (all[i].getAttribute('data-url') === u) return all[i];
    return null;
  }
  /* Rückgängig: \ue001 steht nur als Maske hinter «<» (das Bauskript prüft, dass die Quelle selbst kein \ue001 enthält) */
  function entmaske(t) { return t.replace(/<\ue001/g, '<'); }

  var E = LW.eingebettet = {
    hat: function (url) { return !!knoten(url); },
    liste: function () {
      return Array.prototype.map.call(document.querySelectorAll('script[data-url]'), function (n) {
        return { url: n.getAttribute('data-url'), art: n.getAttribute('data-enc'), zeichen: n.textContent.length };
      });
    },
    holeText: function (url) {
      var u = norm(url), n;
      if (textCache[u] !== undefined) return textCache[u];
      n = knoten(u);
      if (!n || n.getAttribute('data-enc') === 'base64') return null;
      return (textCache[u] = entmaske(n.textContent));
    },
    holeBytes: function (url) {
      var u = norm(url), n, b64, bin, out, i, teil, k;
      if (bytesCache[u]) return bytesCache[u];
      n = knoten(u);
      if (!n) return null;
      if (n.getAttribute('data-enc') === 'base64') {
        b64 = n.textContent.replace(/\s+/g, '');
        bin = atob(b64); out = new Uint8Array(bin.length);
        for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      } else out = new TextEncoder().encode(E.holeText(u));
      return (bytesCache[u] = out);
    },
    /* Skript ausführen: als Inline-Skript (kein Blob, kein eval; die Seite selbst ist ja Inline-Skript). */
    fuehreAus: function (url) {
      var t = E.holeText(url);
      if (t === null) return null;
      return new Promise(function (ok, nein) {
        var s = document.createElement('script');
        s.textContent = t + '\n//# sourceURL=lw-eingebettet/' + norm(url);
        try { document.head.appendChild(s); } catch (e) { return nein(e); }
        s.parentNode && s.parentNode.removeChild(s);
        ok();
      });
    }
  };

  LW.holeDatei = function (url) {
    var b = E.holeBytes(url);
    if (b) return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Datei «' + url + '» konnte nicht geladen werden (' + r.status + ').');
      return r.arrayBuffer();
    });
  };

  /* Schrift Inter auch für die Anzeige aus dem Eingebetteten (offline): die CSS-Angabe in 00-werte.css zeigt auf schriften/*.woff2,
     die es ohne Netz in der App nicht gibt. Darum dieselben Bytes als FontFace anmelden (Inter und der Ersatz für Century Gothic). */
  function schriftenAnmelden() {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    // Runde 3: Liefert das Werkzeug die echte Century Gothic (LW.SCHRIFT_DATEIEN, 12-text.js), meldet sich Inter nicht mehr unter diesem Namen an.
    // Sonst würde diese später angemeldete Schrift die echte überdecken (Bildschirm und Messung im PDF zeigten Inter).
    var echteCg = !!(LW.SCHRIFT_DATEIEN && LW.SCHRIFT_DATEIEN['Century Gothic']);
    [['schriften/InterVariable.woff2', 'normal'], ['schriften/InterVariable-Italic.woff2', 'italic']].forEach(function (s) {
      var b = E.holeBytes(s[0]); if (!b) return;
      (echteCg ? ['Inter'] : ['Inter', 'Century Gothic']).forEach(function (fam) {
        try { var f = new FontFace(fam, b, { weight: '100 900', style: s[1], display: 'swap' }); f.__lwEingebettet = true; document.fonts.add(f); f.load().catch(function () {}); } catch (e) { /* Anzeige fällt auf die Systemschrift zurück */ }
      });
    });
  }
  /* Questrial (OFL) für Lernpfad-Dossiers: das Studio zeigt «Century Gothic» als Questrial */
  function questrialAnmelden() {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    var b = E.holeBytes('schriften/questrial/Questrial-Regular.ttf');
    var quelle = b || 'url(schriften/questrial/Questrial-Regular.ttf)';
    try { var f = new FontFace('Questrial', quelle, { weight: '400', style: 'normal', display: 'swap' }); f.__lwEingebettet = !!b; document.fonts.add(f); f.load().catch(function () {}); } catch (e) { /* Systemschrift */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', questrialAnmelden); else questrialAnmelden();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schriftenAnmelden); else schriftenAnmelden();
})();

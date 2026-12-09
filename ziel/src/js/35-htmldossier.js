/* == 35-htmldossier.js: Lernpfad-Dossier im Original (1:1) behalten, zeigen, Text ändern, speichern, als PDF drucken ==
   David 27.11.2026 (Entscheid «Beides, zuerst Original»): Ein HTML-Dossier kann statt in Bausteine umgewandelt auch als Original
   gespeichert werden. Es ist ein Dokument der Art 'htmldossier' mit dem Feld `html` (bereinigt) und `seiten: []`; die Seitenzahl steht in
   `seitenZahl`. Gezeigt wird es in einem Rahmen ohne Skripte (sandbox ohne allow-scripts): genau wie das Original, nur ohne sein Skript.
   Bearbeiten: designMode im Rahmen (Text ändern, Felder ausfüllen). Speichern: Feldwerte in die Attribute zurückschreiben, Seite als HTML.
   PDF: Druckdialog des Rahmens (die Druckregeln des Dossiers gelten). Nicht für diese Art: Prüfregeln, Formatvorlagen, Word/PowerPoint. */
(function () {
  'use strict';
  var ui = LW.ui, el = ui.el;
  var D = LW.htmlDossier = {};

  /* ---------- Bereinigen: nichts Ausführbares, nichts von aussen ---------- */
  var WEG = 'script, iframe, frame, frameset, object, embed, applet, base, portal, noscript, template';
  function urlOk(u, bild) {
    u = String(u || '').trim();
    if (!u || u.charAt(0) === '#') return true;
    if (/^data:/i.test(u)) return bild ? /^data:image\/(png|jpe?g|gif|webp|svg\+xml|bmp)[;,]/i.test(u) : /^data:(image|font|application\/(font|x-font)|font)\//i.test(u);
    if (/^(https?:|mailto:)/i.test(u)) return !bild;   // Links ja, nachgeladene Bilder von aussen nein
    return false;
  }
  // url( … ) gilt nur mit data: oder #; die Anführungszeichen werden mit gelesen (sonst würde url("data:…") als fremd entfernt)
  var AUSSEN_CSS = /url\(\s*(?!['"]?\s*(?:data:|#))/i;
  function cssOhneAussen(t) {
    return String(t)
      .replace(/@import[^;]*;?/gi, '')
      .replace(/image-set\([^;}]*\)/gi, 'none')
      .replace(/url\(\s*(?!['"]?\s*(?:data:|#))[^)]*\)/gi, 'none');
  }
  function srcsetOk(v) { return String(v || '').split(',').every(function (k) { return urlOk(k.trim().split(/\s+/)[0], true); }); }
  // CSS-Escapes (\\75rl( …) bleiben stehen (Aufzählungszeichen wie "\\2022" sind echt); dagegen hilft die Inhaltsregel:
  // Sicherheitsnetz: Inhaltsregel im Dokument selbst (gilt im Rahmen und in der heruntergeladenen Datei): kein Skript, nichts von aussen
  var CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; media-src data:";
  var LINK_ERLAUBT = { A: 1, AREA: 1 };
  D.bereinige = function (htmlText) {
    var d = new DOMParser().parseFromString(String(htmlText || ''), 'text/html');
    var st = { skripte: 0, ereignisse: 0, links: 0, aussen: 0 };
    Array.prototype.forEach.call(d.querySelectorAll(WEG), function (x) { if (x.tagName === 'SCRIPT') st.skripte++; x.parentNode.removeChild(x); });
    Array.prototype.forEach.call(d.querySelectorAll('meta[http-equiv]'), function (x) { x.parentNode.removeChild(x); });
    Array.prototype.forEach.call(d.querySelectorAll('link'), function (x) { var h = x.getAttribute('href') || ''; if (!h || x.hasAttribute('imagesrcset') || !urlOk(h, false) || /^https?:/i.test(h)) { st.aussen++; x.parentNode.removeChild(x); } });
    Array.prototype.forEach.call(d.querySelectorAll('*'), function (x) {
      Array.prototype.slice.call(x.attributes).forEach(function (a) {
        var n = a.name.toLowerCase();
        if (/^on/.test(n)) { st.ereignisse++; x.removeAttribute(a.name); return; }
        if (n === 'srcdoc' || n === 'formaction' || n === 'action') { x.removeAttribute(a.name); return; }
        if (n === 'background' || n === 'imagesrcset' || n === 'ping' || n === 'data' || n === 'codebase' || n === 'archive' || n === 'lowsrc' || n === 'dynsrc') { st.aussen++; x.removeAttribute(a.name); return; }
        if ((n === 'to' || n === 'from' || n === 'values' || n === 'by') && /script:/i.test(a.value.replace(/\s+/g, ''))) { st.links++; x.removeAttribute(a.name); return; }
        if (n === 'href' || n === 'xlink:href') {
          var ok = LINK_ERLAUBT[x.tagName.toUpperCase()] || x.namespaceURI === 'http://www.w3.org/2000/svg' && x.localName === 'a' ? urlOk(a.value, false) || /^(https?:|mailto:)/i.test(a.value.trim()) : urlOk(a.value, true);
          if (!ok) { st.links++; x.removeAttribute(a.name); } return;
        }
        if (n === 'srcset') { if (!srcsetOk(a.value)) { st.aussen++; x.removeAttribute(a.name); } return; }
        if (n === 'src' || n === 'poster') { if (!urlOk(a.value, true)) { st.aussen++; x.removeAttribute(a.name); } return; }
        if (/^(fill|stroke|filter|mask|clip-path|marker-start|marker-mid|marker-end|cursor)$/.test(n) && AUSSEN_CSS.test(a.value)) { st.aussen++; x.removeAttribute(a.name); return; }
        if (n === 'style' && (AUSSEN_CSS.test(a.value) || /image-set\(/i.test(a.value))) { st.aussen++; x.setAttribute('style', cssOhneAussen(a.value)); }
      });
    });
    Array.prototype.forEach.call(d.querySelectorAll('style'), function (s) {
      if (/@import|image-set\(/i.test(s.textContent) || AUSSEN_CSS.test(s.textContent)) { st.aussen++; s.textContent = cssOhneAussen(s.textContent); }
    });
    var m = d.createElement('meta'); m.setAttribute('http-equiv', 'Content-Security-Policy'); m.setAttribute('content', CSP);
    d.head.insertBefore(m, d.head.firstChild);
    var html = '<!DOCTYPE html>\n' + d.documentElement.outerHTML;
    return { html: html, seiten: d.querySelectorAll('section.page').length || 1, titel: (d.title || '').trim(), stand: st };
  };
  D.istLernpfad = function (htmlText) { return /<section[^>]+class="[^"]*\bpage\b/i.test(String(htmlText || '').slice(0, 3000000)); };

  /* ---------- Anlegen aus einer Datei ---------- */
  D.ausText = function (htmlText, dateiname) {
    var b = D.bereinige(htmlText), jetzt = LW.jetzt();
    var titel = b.titel || String(dateiname || 'HTML-Dossier').replace(/\.html?$/i, '');
    var doc = { v: 2, id: LW.neueId('d'), art: 'htmldossier', titel: titel, erstellt: jetzt, geaendert: jetzt, html: b.html, seiten: [], seitenZahl: b.seiten, quelle: String(dateiname || '') };
    return LW.ablage.speichern(doc).then(function () { return LW.oeffne(doc.id); }).then(function () { return { doc: doc, stand: b.stand }; });
  };

  /* ---------- Ansicht ---------- */
  var offen = null;   // { doc, frame, huelle, geaendert, bearbeiten }
  function feldwerteZurueck(fd) {
    Array.prototype.forEach.call(fd.querySelectorAll('input'), function (i) {
      var t = (i.getAttribute('type') || 'text').toLowerCase();
      if (t === 'checkbox' || t === 'radio') { if (i.checked) i.setAttribute('checked', ''); else i.removeAttribute('checked'); }
      else if (t !== 'file' && t !== 'password') i.setAttribute('value', i.value);
    });
    Array.prototype.forEach.call(fd.querySelectorAll('textarea'), function (a) { a.textContent = a.value; });
    Array.prototype.forEach.call(fd.querySelectorAll('select option'), function (o) { if (o.selected) o.setAttribute('selected', ''); else o.removeAttribute('selected'); });
  }
  /* ---------- F3b: Lösungsseiten in der Fassung «Lernende» ----------
     Die Ansicht und die gespeicherte Datei (doc.html, «Speichern») bleiben vollständig. Nur die zwei Ausgabewege lassen die Lösungsseiten weg:
     «Als HTML speichern» gibt eine gefilterte Kopie ab (LW.fassung.htmlFiltere), «Als PDF drucken» blendet sie nur für den Druck aus (Marken im Rahmen,
     die htmlAusRahmen vor dem Speichern wieder entfernt). Schalter «Mit Lösungsseiten» im Kopf, nur wenn es Lösungsseiten gibt: setzt dieselbe Wahl
     wie das Export-Panel (LW.zustand.exportFassung) und fällt beim Schliessen auf «aus» zurück. */
  var DRUCK_STIL = 'lw-druck-loesung', MARKE = 'data-lw-loesung', OHNE = 'data-lw-ohne-loesung';
  function lernFassung() { return !(LW.fassung && LW.fassung.wahl) || LW.fassung.wahl() === 'lern'; }
  function druckMarken(fd) {   // Lösungsseiten im Rahmen markieren und die Druckregel einsetzen
    if (!fd || !fd.head || !LW.fassung || !LW.fassung.istLoesungsKnoten) return;
    Array.prototype.forEach.call(fd.querySelectorAll('section.page'), function (sx) { if (LW.fassung.istLoesungsKnoten(sx)) sx.setAttribute(MARKE, ''); else sx.removeAttribute(MARKE); });
    if (!fd.getElementById(DRUCK_STIL)) {
      var st = fd.createElement('style'); st.id = DRUCK_STIL;
      st.textContent = '@media print{html[' + OHNE + '] section.page[' + MARKE + ']{display:none!important}}';
      fd.head.appendChild(st);
    }
    druckWahl(fd);
  }
  function druckWahl(fd) { if (fd && fd.documentElement) { if (lernFassung()) fd.documentElement.setAttribute(OHNE, ''); else fd.documentElement.removeAttribute(OHNE); } }
  function ohneDruckMarken(fd, fn) {   // fn() ohne die Marken im Rahmen ausführen (sie gehören nie in die Datei)
    var st = fd.getElementById(DRUCK_STIL), stOrt = st && st.parentNode, stNach = st && st.nextSibling;
    var markiert = Array.prototype.slice.call(fd.querySelectorAll('[' + MARKE + ']')), ohne = fd.documentElement.hasAttribute(OHNE);
    if (st) stOrt.removeChild(st);
    markiert.forEach(function (x) { x.removeAttribute(MARKE); });
    fd.documentElement.removeAttribute(OHNE);
    try { return fn(); } finally {
      if (st) stOrt.insertBefore(st, stNach && stNach.parentNode === stOrt ? stNach : null);
      markiert.forEach(function (x) { x.setAttribute(MARKE, ''); });
      if (ohne) fd.documentElement.setAttribute(OHNE, '');
    }
  }
  function zeigeSchalter() {
    if (!offen || !offen.schalter) return;
    offen.schalter.setAttribute('aria-pressed', lernFassung() ? 'false' : 'true');
    druckWahl(offen.frame.contentDocument);
  }
  function schalterZurueck() {   // beim Schliessen: wieder Fassung «Lernende», nach der gespeicherten Wahl (im Modus «Lernende» zeigt lernFassung() sie nicht)
    var w = LW.zustand.exportFassung;
    if (offen && offen.loesN && (w === 'lehr' || w === 'alle')) LW.zustand.exportFassung = 'lern';
  }
  function satzLoesung(n, was) { return n + (n === 1 ? ' Lösungsseite ist ' : ' Lösungsseiten sind ') + was + ' Mit Lösungsseiten: Schalter im Kopf.'; }
  function htmlAusRahmen() {
    var fd = offen.frame.contentDocument;
    if (!fd || !fd.documentElement) return offen.doc.html;
    fd.designMode = 'off'; feldwerteZurueck(fd);
    var h = '<!DOCTYPE html>\n' + ohneDruckMarken(fd, function () { return fd.documentElement.outerHTML; });
    if (offen.bearbeiten) fd.designMode = 'on';
    return D.bereinige(h).html;   // nochmals bereinigen: was beim Bearbeiten eingefügt wurde, gilt wie eine fremde Datei
  }
  /* Speichern eines grossen Dossiers dauert (viele Teile): sofort «Speichert …» mit Fortschritt zeigen, doppelte Klicks abfangen. */
  var laeuft = null;
  /* Fehlermeldung ohne Rohtext (ui.fehler kommt aus dem Kern; sonst gewöhnliche Meldung). */
  function fehl(was, e) { if (ui.fehler) return ui.fehler(was, e); ui.toast(was + '.', 'fehler'); }
  D.speichern = function () {
    if (!offen) return Promise.resolve(false);
    if (laeuft) { ui.toast('Speichert noch …', 'hinweis'); return laeuft; }
    var doc = offen.doc, h = offen;
    try { doc.html = htmlAusRahmen(); } catch (e) { fehl('Das Dossier liess sich nicht speichern', e); return Promise.resolve(false); }
    doc.geaendert = LW.jetzt();
    staendig('Speichert …');
    function ende() { laeuft = null; }
    laeuft = LW.ablage.speichern(doc).then(function () { ende(); if (offen === h) { offen.geaendert = false; zeigeStand(); LW.melde('htmldossier-stand', false); } ui.toast('Gespeichert.', 'ok'); return true; },
      function (e) { ende(); if (offen === h) zeigeStand(); fehl('Das Dossier liess sich nicht speichern', e); return false; });
    return laeuft;
  };
  LW.an('ablage-fortschritt', function (x) { if (laeuft && offen && x && x.von && x.fertig < x.von) staendig('Speichert … ' + Math.round(x.fertig / x.von * 100) + ' %'); });
  function staendig(t) { var s = offen && offen.huelle.querySelector('.lw-hd-stand'); if (s) s.textContent = t; }
  function zeigeStand() {
    if (!offen) return;
    var s = offen.huelle.querySelector('.lw-hd-stand');
    if (s) s.textContent = offen.geaendert ? 'Ungespeicherte Änderungen' : 'Gespeichert';
  }
  D.drucken = function () {
    if (!offen) return;
    var fd = offen.frame.contentDocument;
    if (offen.loesN) {
      druckMarken(fd);   // Marken, Druckregel und Wahl frisch: vor dem load des Rahmens oder nach «Text ändern» können sie fehlen
      if (lernFassung()) ui.toast(satzLoesung(offen.loesN, 'im Druck nicht dabei.'), 'hinweis');
    }
    try { offen.frame.contentWindow.focus(); offen.frame.contentWindow.print(); }
    catch (e) { fehl('Das Dossier liess sich hier nicht drucken. Lade das HTML herunter und drucke es im Browser', e); }
  };
  D.herunterladen = function () {
    if (!offen) return;
    var h = offen.geaendert ? htmlAusRahmen() : offen.doc.html, weg = 0;
    if (offen.loesN && lernFassung() && LW.fassung && LW.fassung.htmlFiltere) { var f = LW.fassung.htmlFiltere(h, 'lern'); h = f.html; weg = f.weg; }
    var r = LW.herunterladen(offen.doc.titel + '.html', new Blob([h], { type: 'text/html' }));
    if (weg) ui.toast(satzLoesung(weg, 'nicht in der Datei.'), 'hinweis', { dauer: 8000 });
    return r;
  };
  D.schliessen = function (nichtFragen) {
    if (!offen) return Promise.resolve(true);
    var weiter = offen.geaendert && !nichtFragen ? D.speichern() : Promise.resolve(true);
    return weiter.then(function (ok) {
      if (ok === false) return false;   // Speichern ging nicht: offen lassen, nichts verlieren
      if (offen && offen.geaendert) LW.melde('htmldossier-stand', false);   // ohne Speichern geschlossen: Statuszeile nicht auf «Nicht gespeichert» stehen lassen
      schalterZurueck();
      if (offen && offen.huelle.parentNode) offen.huelle.parentNode.removeChild(offen.huelle);
      offen = null; document.documentElement.classList.remove('lw-hd-offen');
      LW.zeigeAnsicht('bibliothek');
      return true;
    });
  };
  D.wegnehmen = function () {   // sofort und ohne Ansichtswechsel (ungespeicherte Änderungen gehen verloren: nur aufrufen, wenn nichts offen ist oder es gewollt ist)
    if (!offen) return;
    if (offen.geaendert) LW.melde('htmldossier-stand', false);
    schalterZurueck();
    if (offen.huelle.parentNode) offen.huelle.parentNode.removeChild(offen.huelle);
    offen = null; document.documentElement.classList.remove('lw-hd-offen');
  };
  D.offen = function () { return offen ? offen.doc : null; };
  /* K2 (TEST-13): Das offene Dossier für die Projektdatei. Mit ungespeicherter Änderung kommt der Stand aus dem Rahmen (bereinigt); gespeichert wird dabei nichts. */
  D.fuerProjekt = function () {
    if (!offen) return null;
    var d = Object.assign({}, offen.doc);
    if (offen.geaendert) d.html = htmlAusRahmen();
    return d;
  };
  /* M1 (28.11.2026): vor einem Wechsel (LW.oeffne, LW.neu in 16-rahmen.js) Geändertes sichern, ohne die Ansicht zu wechseln.
     true = nichts offen, nichts geändert oder gespeichert; false = Speichern ging nicht (Meldung kommt von D.speichern). */
  D.sichern = function () { return offen && offen.geaendert ? D.speichern() : Promise.resolve(true); };
  D.ungespeichert = function () { return !!(offen && offen.geaendert); };   // M-01: für die Warnung beim Schliessen/Neuladen (16-rahmen.js beforeunload)
  D.zeige = function (doc) {
    if (offen) {
      if (offen.geaendert) return D.schliessen(false).then(function (ok) { return ok ? D.zeige(doc) : offen && offen.doc; });
      D.wegnehmen();
    }
    var frame = el('iframe', { class: 'lw-hd-rahmen', title: 'Dossier «' + doc.titel + '» im Original', sandbox: 'allow-same-origin allow-modals' });
    var knBearb = ui.knopf('Text ändern', 'ghost', function () { setzeBearbeiten(!offen.bearbeiten); }, 'stift');
    knBearb.setAttribute('aria-pressed', 'false');
    var loesN = 0;
    try { loesN = LW.fassung && LW.fassung.htmlFiltere ? LW.fassung.htmlFiltere(doc.html, 'lern').weg : 0; } catch (e) { loesN = 0; }
    var schalter = null;
    if (loesN) {
      schalter = ui.knopf('Mit Lösungsseiten', 'ghost', function () {
        /* Im Modus «Lernende» gilt immer die Fassung für Lernende (F.auswahl): der Klick schreibt dann nichts, sonst stünde nach dem Verlassen
           des Modus still «Lehrperson» (Review A, PR #42) */
        if (LW.zustand.modus === 'lernende') { ui.toast('Im Modus «Lernende» gibt es nur die Fassung für Lernende. Wechsle zu «Bearbeiten», um mit Lösungsseiten auszugeben.', 'hinweis'); zeigeSchalter(); return; }
        LW.zustand.exportFassung = lernFassung() ? 'lehr' : 'lern';
        zeigeSchalter();
      }, 'auge');
      schalter.classList.add('lw-hd-schalter');
      schalter.setAttribute('aria-pressed', 'false');
      schalter.setAttribute('data-tipp', loesN + (loesN === 1 ? ' Lösungsseite' : ' Lösungsseiten') + ': aus = «Als HTML speichern» und «Als PDF drucken» für Lernende, an = mit Lösungen');
    }
    var kopf = el('div', { class: 'lw-hd-kopf' }, [
      el('div', { class: 'lw-hd-titel' }, [el('strong', { text: doc.titel }), el('span', { class: 'lw-text-leise', text: ' · Original 1:1 · ' + (doc.seitenZahl || 1) + ' Seiten' })]),
      el('span', { class: 'lw-hd-stand lw-text-leise', text: 'Gespeichert' }),
      knBearb,
      ui.knopf('Speichern', 'ghost', function () { D.speichern(); }, 'download'),
      schalter,
      ui.knopf('Als PDF drucken', 'ghost', function () { D.drucken(); }, 'pdf'),
      ui.knopf('Als HTML speichern', 'ghost', function () { D.herunterladen(); }, 'export'),
      ui.knopf('Schliessen', 'haupt', function () { D.schliessen(); }, 'schliessen')
    ]);
    var hinweis = el('p', { class: 'lw-hd-hinweis lw-text-leise', text: 'Dieses Dossier bleibt genau wie das Original. Das Skript der Datei läuft nicht (z. B. das Verkleinern langer Eingaben). Prüfregeln, Formatvorlagen und der Export nach Word oder PowerPoint gelten hier nicht.' });
    var huelle = el('div', { class: 'lw-hd', role: 'region', 'aria-label': 'Dossier im Original' }, [kopf, hinweis, frame]);
    offen = { doc: doc, frame: frame, huelle: huelle, geaendert: false, bearbeiten: false, loesN: loesN, schalter: schalter };
    zeigeSchalter();
    function setzeBearbeiten(an) {
      offen.bearbeiten = an; knBearb.setAttribute('aria-pressed', an ? 'true' : 'false');
      knBearb.classList.toggle('lw-aktiv', an);
      try { frame.contentDocument.designMode = an ? 'on' : 'off'; } catch (e) { /* Rahmen noch nicht bereit */ }
    }
    D.setzeBearbeiten = setzeBearbeiten;
    frame.addEventListener('load', function () {
      var fd = frame.contentDocument; if (!fd) return;
      if (offen && offen.frame === frame && offen.loesN) druckMarken(fd);
      var merke = function () { if (offen && !offen.geaendert) { offen.geaendert = true; zeigeStand(); LW.melde('htmldossier-stand', true); } };   // Statuszeile (16-rahmen.js): «Nicht gespeichert»
      fd.addEventListener('input', merke, true); fd.addEventListener('change', merke, true);
      fd.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (a && !/^#/.test(a.getAttribute('href') || '')) { e.preventDefault(); ui.toast('Links öffnen sich in der Ansicht des Originals nicht: ' + a.getAttribute('href'), 'hinweis'); }
      }, true);
      LW.melde('htmldossier-bereit', doc);
    });
    frame.srcdoc = doc.html;
    document.body.appendChild(huelle);
    document.documentElement.classList.add('lw-hd-offen');
    return doc;
  };

  /* ---------- Speicher-Kurzbefehl im Rahmen und beim Verlassen ---------- */
  document.addEventListener('keydown', function (e) {
    if (offen && (e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); D.speichern(); }
  }, true);
  LW.an('htmldossier-bereit', function () {
    if (!offen) return;
    var fd = offen.frame.contentDocument; if (!fd || fd.__lwTaste) return; fd.__lwTaste = 1;
    fd.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); D.speichern(); }
    }, true);
  });
})();

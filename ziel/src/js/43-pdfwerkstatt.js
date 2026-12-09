/* == 43-pdfwerkstatt.js: PDF-Werkstatt, Oberfläche und Befehl. Besitzer: Paket «pdfwerkstatt» ==
   Fremde PDFs ansehen und bearbeiten, nur im Browser. Das Fenster hat links die Liste der geöffneten PDFs, in der Mitte die Seiten, rechts die Reiter
   Eigenschaften, Lesezeichen, Felder und Text samt Suche. Jede Änderung gibt eine NEUE Datei in der Liste (das Original bleibt unverändert,
   «neue Datei, nie überschreiben»); «Speichern» lädt sie herunter. Rechnen: 43-pdfwerkstatt-kern.js, Vorschau: 43-pdfwerkstatt-renderer.js.
   Befehl «pdfwerkstatt.zeigen»; LW.pdfwerkstatt.oeffne(dateien) (auch bei offenem Fenster: die Dateien kommen in die Liste). Die Liste lebt nur im Arbeitsspeicher (beim Neuladen der Seite ist sie weg). */
(function () {
  'use strict';
  var LW = window.LW, W = LW.pdfwerkstatt = LW.pdfwerkstatt || {}, K = W.kern, R = W.renderer, ui = LW.ui, el = ui.el;
  var MAX_BYTES = 64 * 1024 * 1024, MAX_DATEIEN = 30;
  var T = {
    titel: 'PDF-Werkstatt', oeffnen: 'PDF öffnen …', leer: 'Öffne eine PDF-Datei oder ziehe sie hierher. Das Original bleibt unverändert: jede Änderung gibt eine neue Datei.',
    neu: 'Als neue Datei in der Liste. Das Original bleibt unverändert.', speichern: 'Speichern', alsPdf: 'Als PDF speichern', entfernen: 'Aus der Liste nehmen',
    verlust: 'Die Vorlesestruktur dieses PDFs geht dabei verloren. Das ist die Struktur, aus der ein Vorlesegerät den Text liest.', trotzdem: 'Trotzdem',
    insDokument: 'In ein Dokument übernehmen …',
    ohneBild: 'Seitenbilder gibt es nur mit dem Seitenzeichner pdf.js, und der ist in dieser Ausgabe nicht dabei.'
  };
  var Z = null, api = null;   // Z: Zustand des offenen Fensters

  function melde(e) {
    if (e && e.satz) { ui.toast(e.satz, 'fehler'); return; }
    console.error('LW pdfwerkstatt', e);
    if (ui.fehler) ui.fehler('Das hat nicht geklappt', e); else ui.toast('Das hat nicht geklappt. Versuche es noch einmal.', 'fehler');
  }
  /* Leerzustand: ui.leer (Kern), sonst der bisherige Absatz */
  function leerStueck(mitKnopf) {
    if (!ui.leer) return el('p', { class: 'lw-pw-leer', text: T.leer });
    var o = { titel: 'Noch keine PDF-Datei geöffnet', text: T.leer, klein: true };
    if (mitKnopf) o.knopf = { text: T.oeffnen, aktion: waehleDateien };
    return ui.leer(o);
  }
  function stamm(n) { return String(n || 'PDF').replace(/\.pdf$/i, '').replace(/[\\/]/g, ' ').trim() || 'PDF'; }
  function freierName(basis) {
    var s = stamm(basis).replace(/ \d+$/, ''), n = 1, name;
    var belegt = {}; Z.dateien.forEach(function (d) { belegt[d.name] = 1; });
    do { name = n === 1 ? s + '.pdf' : s + ' ' + n + '.pdf'; n++; } while (belegt[name]);
    return name;
  }
  function groesse(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function aktiv() { return Z && Z.dateien.filter(function (d) { return d.id === Z.aktiv; })[0] || null; }
  var zaehler = 0;

  /* ---------- Dateien ---------- */
  function hinzufuegen(name, bytes, nachbar) {
    if (Z.dateien.length >= MAX_DATEIEN) { ui.toast('Die Liste ist voll (höchstens ' + MAX_DATEIEN + ' Dateien). Nimm zuerst eine heraus.', 'hinweis'); return Promise.resolve(null); }
    return K.info(bytes).then(function (info) {
      var d = { id: 'pw' + (++zaehler), name: freierName(name), bytes: bytes, info: info };
      Z.dateien.unshift(d);
      return aktiviere(d.id).then(function () { return d; });
    });
  }
  function dateiLesen(f) {
    if (f.size > MAX_BYTES) { ui.toast('«' + f.name + '» ist zu gross (höchstens ' + Math.round(MAX_BYTES / 1048576) + ' MB).', 'fehler'); return Promise.resolve(null); }
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { ui.toast('«' + f.name + '» ist keine PDF-Datei. Wähle eine Datei mit der Endung .pdf.', 'fehler'); return Promise.resolve(null); }
    return f.arrayBuffer().then(function (ab) { return hinzufuegen(f.name, new Uint8Array(ab)); }).catch(melde);
  }
  function dateienLesen(liste) {
    var p = Promise.resolve(), n = liste.length, offen = 0, fort = ui.fortschritt && n ? ui.fortschritt('PDF-Datei wird gelesen …') : null;
    Array.prototype.forEach.call(liste, function (f, i) {
      p = p.then(function () {
        if (fort) { fort.text(n > 1 ? 'Datei ' + (i + 1) + ' von ' + n + ' wird gelesen …' : '«' + f.name + '» wird gelesen …'); fort.anteil(i / n); }
        return dateiLesen(f);
      }).then(function (d) { if (d) offen++; });
    });
    return p.then(function () {
      if (fort) { if (offen) fort.fertig(offen === 1 ? 'PDF-Datei geöffnet.' : offen + ' PDF-Dateien geöffnet.', 'ok'); else fort.weg(); }
    }, function (e) { if (fort) fort.weg(); throw e; });
  }
  function waehleDateien() {
    var inp = el('input', { type: 'file', accept: 'application/pdf,.pdf', multiple: 'multiple', hidden: 'hidden', 'aria-label': 'PDF-Dateien wählen' });
    inp.addEventListener('change', function () { dateienLesen(inp.files).then(function () { inp.remove(); }); });
    document.body.appendChild(inp); inp.click();
  }
  function aktiviere(id) {
    var d = Z.dateien.filter(function (x) { return x.id === id; })[0]; if (!d) return Promise.resolve();
    if (Z.dok) { Z.dok.schliessen(); Z.dok = null; }
    Z.aktiv = id; Z.auswahl = [1]; Z.seite = 1; Z.suche = null;
    zeichneListe(); zeichneAlles();
    var mein = ++Z.zug;
    return R.oeffne(d.bytes).then(function (dok) {
      if (!Z || mein !== Z.zug) { dok.schliessen(); return; }
      Z.dok = dok; zeichneSeiten(); zeichneReiter();
    }, melde);
  }
  function nimmHeraus(id) {
    var i = Z.dateien.map(function (d) { return d.id; }).indexOf(id); if (i < 0) return;
    Z.dateien.splice(i, 1);
    if (Z.aktiv === id) { Z.aktiv = null; if (Z.dok) { Z.dok.schliessen(); Z.dok = null; } if (Z.dateien.length) aktiviere(Z.dateien[0].id); else { zeichneListe(); zeichneAlles(); } }
    else zeichneListe();
  }
  function herunterladen(d) {
    var blob = new Blob([d.bytes], { type: 'application/pdf' });
    return LW.herunterladen(d.name, blob).then(function (ok) { if (ok !== false) ui.toast('«' + d.name + '» gespeichert.', 'ok'); });
  }
  /* Jede Änderung: Bytes -> neue Datei in der Liste, Auswahl danach wie gewünscht */
  function aendere(promise, auswahlDanach, meldung) {
    var d = aktiv();
    return promise.then(function (bytes) {
      return hinzufuegen(d.name, bytes).then(function (n) {
        if (n && auswahlDanach && auswahlDanach.length) { Z.auswahl = auswahlDanach; Z.seite = auswahlDanach[0]; zeichneSeiten(); zeichneReiter(); }
        if (n) ui.toast(meldung || T.neu, 'ok');
        return n;
      });
    }).catch(melde);
  }
  function mitVerlust(tun) {   // fragt vor Griffen, die die Vorlesestruktur verlieren (nur wenn die Datei eine hat)
    var d = aktiv();
    if (!K.verlustBei[tun] || !d || !d.info.vorlesestruktur) return Promise.resolve(true);
    return ui.frage('Vorlesestruktur geht verloren', T.verlust, T.trotzdem, 'haupt');
  }

  /* ---------- Gerüst ---------- */
  var elListe, elMitte, elLeiste, elSeiten, elRechts, elSuche, elTreffer, elReiterKopf, elReiterInhalt;
  function baue() {
    var wurzel = el('div', { class: 'lw-pw', 'data-pw': 'wurzel' });
    elListe = el('div', { class: 'lw-pw-liste lw-kachel', 'aria-label': 'Geöffnete PDFs' });
    elLeiste = el('div', { class: 'lw-pw-leiste', role: 'toolbar', 'aria-label': 'Seiten bearbeiten' });
    elSeiten = el('div', { class: 'lw-pw-seiten', tabindex: '-1', 'aria-label': 'Seiten' });
    elMitte = el('div', { class: 'lw-pw-mitte lw-kachel' }, [elLeiste, elSeiten]);
    elSuche = el('input', { class: 'lw-eingabe', type: 'search', placeholder: 'Im PDF suchen', 'aria-label': 'Im PDF suchen' });
    elTreffer = el('div', { class: 'lw-pw-treffer', 'aria-live': 'polite' });
    elReiterKopf = el('div', { class: 'lw-segment lw-pw-reiter', role: 'group', 'aria-label': 'Bereiche' });
    elReiterInhalt = el('div', { class: 'lw-pw-reiter-inhalt', tabindex: '-1', role: 'region' });
    elRechts = el('div', { class: 'lw-pw-rechts lw-kachel' }, [elSuche, elTreffer, elReiterKopf, elReiterInhalt]);
    var zeit = null;
    elSuche.addEventListener('input', function () { clearTimeout(zeit); zeit = setTimeout(sucheStarten, 250); });
    elSuche.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(zeit); sucheStarten(); } });
    wurzel.appendChild(elListe); wurzel.appendChild(elMitte); wurzel.appendChild(elRechts);
    ['dragenter', 'dragover'].forEach(function (n) { wurzel.addEventListener(n, function (e) { if (hatDatei(e)) { e.preventDefault(); wurzel.classList.add('ist-ziel'); } }); });
    wurzel.addEventListener('dragleave', function (e) { if (!wurzel.contains(e.relatedTarget)) wurzel.classList.remove('ist-ziel'); });
    wurzel.addEventListener('drop', function (e) { wurzel.classList.remove('ist-ziel'); if (hatDatei(e)) { e.preventDefault(); dateienLesen(e.dataTransfer.files); } });
    return wurzel;
  }
  function hatDatei(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }

  function zeichneListe() {
    elListe.textContent = '';
    elListe.appendChild(el('div', { class: 'lw-pw-kopf' }, [el('h3', { text: 'PDFs' }), ui.knopf(T.oeffnen, 'haupt', waehleDateien, 'upload')]));
    if (!Z.dateien.length) { elListe.appendChild(leerStueck(false)); return; }
    var ul = el('ul', { class: 'lw-pw-dateien' });
    Z.dateien.forEach(function (d) {
      var gew = d.id === Z.aktiv;
      var oeffne = el('button', { type: 'button', class: 'lw-pw-datei lw-w', 'aria-pressed': gew ? 'true' : 'false', on: { click: function () { if (!gew) aktiviere(d.id); } } }, [
        el('span', { class: 'lw-pw-datei-name', text: d.name }),
        el('span', { class: 'lw-pw-datei-info', text: d.info.seiten + (d.info.seiten === 1 ? ' Seite' : ' Seiten') + ' · ' + groesse(d.bytes.length) })
      ]);
      ul.appendChild(el('li', { class: 'lw-pw-eintrag' }, [oeffne,
        ui.symbolknopf('download', T.alsPdf + ': ' + d.name, function () { herunterladen(d); }),
        ui.symbolknopf('schliessen', T.entfernen + ': ' + d.name, function () { nimmHeraus(d.id); })]));
    });
    elListe.appendChild(ul);
    elListe.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Die Liste bleibt nur, solange diese Seite offen ist. Speichere, was du behalten willst.' }));
  }
  function zeichneAlles() { zeichneLeiste(); zeichneSeiten(); zeichneReiter(); }

  /* ---------- Seiten ---------- */
  function gewaehlt() { return Z.auswahl.length ? Z.auswahl.slice().sort(function (a, b) { return a - b; }) : [Z.seite]; }
  function setzeAuswahl(liste, seite) { Z.auswahl = liste; Z.seite = seite || liste[0] || 1; markiere(); zeichneLeiste(); zeichneReiter(); }
  function zeichneLeiste() {
    elLeiste.textContent = '';
    var d = aktiv();
    function k(text, sym, fn, grund) {
      var b = ui.knopf(text, 'ghost', function () { if (b.getAttribute('aria-disabled') === 'true') { if (grund) ui.toast(grund, 'hinweis'); return; } fn(); }, sym);
      if (!d) { b.setAttribute('aria-disabled', 'true'); }
      elLeiste.appendChild(b); return b;
    }
    k('Links drehen', 'wiederholen', function () { tun('drehen', -90); });
    k('Rechts drehen', 'rueckgaengig', function () { tun('drehen', 90); });
    k('Löschen', 'papierkorb', function () { tun('loeschen'); });
    k('Nach vorn', 'hoch', function () { schiebe(-1); });
    k('Nach hinten', 'runter', function () { schiebe(1); });
    k('Herausziehen', 'kopie', function () { tun('herausziehen'); });
    k('Teilen vor Seite', 'seite', function () { tun('teilen'); });
    k('Zusammenfügen …', 'plus', zusammenMenue);
    k('Alle wählen', 'haken', function () { var a = []; for (var i = 1; i <= d.info.seiten; i++) a.push(i); setzeAuswahl(a, Z.seite); });
    k(T.insDokument, 'seite-plus', insDokumentDialog, 'Öffne zuerst eine PDF-Datei.');   // U1b (UX-02): hinter «Alle wählen», damit zusammenMenue seinen Knopf (8.) weiter findet
    if (d) elLeiste.appendChild(ui.knopf(T.alsPdf, 'haupt', function () { herunterladen(d); }, 'download'));
  }
  function tun(was, arg) {
    var d = aktiv(); if (!d) return;
    var s = gewaehlt();
    mitVerlust(was).then(function (ok) {
      if (!ok) return;
      if (was === 'drehen') return aendere(K.drehen(d.bytes, s, arg), s);
      if (was === 'loeschen') return aendere(K.loeschen(d.bytes, s), [Math.min(s[0], d.info.seiten - s.length) || 1]);
      if (was === 'herausziehen') return aendere(K.herausziehen(d.bytes, s), null, 'Die gewählten Seiten sind eine neue Datei.');
      if (was === 'teilen') {
        var n = s[0]; if (n < 2) { ui.toast('Wähle eine Seite ab der zweiten: dort wird geteilt.', 'hinweis'); return; }
        return K.teilen(d.bytes, n).then(function (z) {
          return hinzufuegen(d.name, z[1]).then(function () { return hinzufuegen(d.name, z[0]); }).then(function () { ui.toast('Zwei neue Dateien: Seiten 1 bis ' + (n - 1) + ' und ' + n + ' bis ' + d.info.seiten + '.', 'ok'); });
        }).catch(melde);
      }
    });
  }
  function neuReihe(von, nach) {   // eine Seite (von) vor Position nach (1-basiert, Ziel vor dem Entfernen)
    var n = aktiv().info.seiten, r = []; for (var i = 1; i <= n; i++) if (i !== von) r.push(i);
    var pos = nach > von ? nach - 1 : nach; r.splice(Math.max(0, Math.min(r.length, pos - 1)), 0, von); return r;
  }
  function schiebe(richtung) {
    var d = aktiv(), s = gewaehlt(); if (!d) return;
    if (s.length !== 1) { ui.toast('Zum Verschieben wähle genau eine Seite.', 'hinweis'); return; }
    aendere(K.verschieben(d.bytes, s[0], richtung), [s[0] + richtung]);
  }
  function zusammenMenue() {
    var d = aktiv(), andere = Z.dateien.filter(function (x) { return x.id !== Z.aktiv; });
    if (!andere.length) { ui.toast('Öffne zuerst noch eine zweite PDF-Datei. Ihre Seiten werden hinten angefügt.', 'hinweis'); return; }
    var knopf = elLeiste.querySelector('button:nth-child(8)'), r = knopf.getBoundingClientRect();
    ui.menu(r.left, r.bottom + 4, andere.map(function (x) {
      return { text: 'Hinten anfügen: ' + x.name, aktion: function () { mitVerlust('zusammenfuegen').then(function (ok) { if (ok) aendere(K.zusammenfuegen(d.bytes, x.bytes), null, 'Die zusammengefügte Datei steht oben in der Liste.'); }); } };
    }));
  }
  function ersatzKarte(n, dok) {
    var d = aktiv(), f = d.info.formate[n - 1], t = el('div', { class: 'lw-pw-ersatz', 'aria-hidden': 'true' }, [el('span', { class: 'lw-pw-nr', text: String(n) }), el('span', { class: 'lw-pw-format', text: f }), el('span', { class: 'lw-pw-auszug' })]);
    dok.text(n).then(function (txt) { var a = t.querySelector('.lw-pw-auszug'); a.textContent = txt ? txt.replace(/\s+/g, ' ').slice(0, 170) : 'Kein Text auf dieser Seite gefunden.'; });
    return t;
  }
  function zeichneSeiten() {
    var d = aktiv(); elSeiten.textContent = '';
    if (!d) { elSeiten.appendChild(leerStueck(true)); return; }
    if (!Z.dok) { elSeiten.appendChild(el('p', { class: 'lw-pw-leer', text: 'Die Seiten werden geladen …' })); return; }
    var dok = Z.dok, mein = Z.dok;
    if (dok.art === 'ersatz') elSeiten.appendChild(el('p', { class: 'lw-pw-hinweis lw-pw-hinweis--breit', 'data-pw': 'ersatz-hinweis', text: 'Ohne den Seitenzeichner (pdf.js) gibt es hier keine Seitenbilder: du siehst Nummer, Format und den Text der Seite. Auch die Textsuche geht erst mit pdf.js.' }));
    var raster = el('div', { class: 'lw-pw-raster', role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': 'Seiten von ' + d.name });
    var beo = 'IntersectionObserver' in window ? new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { if (e.isIntersecting) { beo.unobserve(e.target); zeichneBild(e.target, mein); } });
    }, { root: elSeiten, rootMargin: '300px' }) : null;
    for (var n = 1; n <= d.info.seiten; n++) (function (n) {
      var m = d.info.masse[n - 1], bildFlaeche = el('div', { class: 'lw-pw-bild', style: 'aspect-ratio:' + m[0].toFixed(1) + '/' + m[1].toFixed(1) });
      bildFlaeche.setAttribute('data-n', n);
      if (dok.art === 'ersatz') bildFlaeche.appendChild(ersatzKarte(n, dok));
      var karte = el('div', { class: 'lw-pw-karte', role: 'option', tabindex: '0', draggable: 'true', 'data-n': n, 'aria-selected': Z.auswahl.indexOf(n) >= 0 ? 'true' : 'false',
        'aria-label': 'Seite ' + n + ' von ' + d.info.seiten + ', ' + d.info.formate[n - 1] + (d.info.drehung[n - 1] ? ', gedreht um ' + d.info.drehung[n - 1] + ' Grad' : '') }, [
        bildFlaeche, el('div', { class: 'lw-pw-unter' }, [el('span', { text: 'Seite ' + n }), el('span', { class: 'lw-pw-klein', text: d.info.formate[n - 1] })])]);
      karte.addEventListener('click', function (e) { waehlen(n, e); });
      karte.addEventListener('keydown', function (e) { taste(e, n); });
      karte.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/x-lw-pdfseite', String(n)); e.dataTransfer.effectAllowed = 'move'; karte.classList.add('ist-gezogen'); });
      karte.addEventListener('dragend', function () { karte.classList.remove('ist-gezogen'); });
      karte.addEventListener('dragover', function (e) { if (Array.prototype.indexOf.call(e.dataTransfer.types, 'text/x-lw-pdfseite') >= 0) { e.preventDefault(); karte.classList.add('ist-ziel'); } });
      karte.addEventListener('dragleave', function () { karte.classList.remove('ist-ziel'); });
      karte.addEventListener('drop', function (e) {
        karte.classList.remove('ist-ziel'); var von = parseInt(e.dataTransfer.getData('text/x-lw-pdfseite'), 10); if (!von || von === n) return;
        e.preventDefault(); e.stopPropagation(); var r = neuReihe(von, n); aendere(K.neuordnen(d.bytes, r), [r.indexOf(von) + 1]);
      });
      raster.appendChild(karte);
      if (dok.art === 'pdfjs') { if (beo) beo.observe(bildFlaeche); else zeichneBild(bildFlaeche, mein); }
    })(n);
    elSeiten.appendChild(raster);
  }
  function zeichneBild(flaeche, dok) {
    if (Z.dok !== dok) return;
    dok.bild(parseInt(flaeche.getAttribute('data-n'), 10), 240).then(function (c) {
      if (c && Z && Z.dok === dok && flaeche.isConnected) { c.className = 'lw-pw-leinwand'; c.setAttribute('aria-hidden', 'true'); flaeche.appendChild(c); }
    }, function (e) { console.warn('LW pdfwerkstatt Seitenbild', e && e.message); flaeche.classList.add('lw-pw-bild--fehler'); });
  }
  function markiere() {
    Array.prototype.forEach.call(elSeiten.querySelectorAll('.lw-pw-karte'), function (k) { k.setAttribute('aria-selected', Z.auswahl.indexOf(parseInt(k.getAttribute('data-n'), 10)) >= 0 ? 'true' : 'false'); });
  }
  function waehlen(n, e) {
    var s = Z.auswahl.slice();
    if (e && e.shiftKey && Z.seite) { var a = Math.min(Z.seite, n), b = Math.max(Z.seite, n); s = []; for (var i = a; i <= b; i++) s.push(i); }
    else if (e && (e.metaKey || e.ctrlKey)) { var p = s.indexOf(n); if (p >= 0) s.splice(p, 1); else s.push(n); }
    else s = [n];
    setzeAuswahl(s, n);
  }
  function taste(e, n) {
    var d = aktiv(), k = e.key;
    if (k === ' ' || k === 'Enter') { e.preventDefault(); waehlen(n, e); }
    else if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); var r = (k === 'ArrowUp' || k === 'ArrowLeft') ? -1 : 1; Z.seite = n; Z.auswahl = [n]; schiebe(r); }
    else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp') {
      e.preventDefault(); var z = n + ((k === 'ArrowRight' || k === 'ArrowDown') ? 1 : -1);
      if (z >= 1 && z <= d.info.seiten) { var ziel = elSeiten.querySelector('.lw-pw-karte[data-n="' + z + '"]'); if (ziel) ziel.focus(); Z.seite = z; zeichneReiter(); }
    }
  }

  /* ---------- Suche ---------- */
  function sucheStarten() {
    var q = elSuche.value.trim(); elTreffer.textContent = '';
    if (!q || !Z.dok) return;
    var dok = Z.dok;
    if (dok.art === 'ersatz') { elTreffer.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Die Textsuche geht nur mit pdf.js. Das ist hier nicht dabei.' })); return; }
    elTreffer.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Ich suche …' }));
    dok.suche(q).then(function (t) {
      if (Z.dok !== dok) return; elTreffer.textContent = '';
      if (!t || !t.length) { elTreffer.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Nichts gefunden.' })); return; }
      var ul = el('ul', { class: 'lw-pw-trefferliste' });
      t.forEach(function (h) {
        ul.appendChild(el('li', {}, [el('button', { type: 'button', class: 'lw-pw-treffer-knopf lw-w', on: { click: function () { springe(h.seite); } } },
          [el('b', { text: 'Seite ' + h.seite }), el('span', { text: h.ausschnitt })])]));
      });
      elTreffer.appendChild(el('p', { class: 'lw-pw-hinweis', text: t.length + (t.length >= 200 ? ' oder mehr' : '') + (t.length === 1 ? ' Treffer' : ' Treffer') }));
      elTreffer.appendChild(ul);
    }, melde);
  }
  function springe(n) {
    setzeAuswahl([n], n);
    var k = elSeiten.querySelector('.lw-pw-karte[data-n="' + n + '"]'); if (k) { k.scrollIntoView({ block: 'center' }); k.focus(); }
  }

  /* ---------- Reiter ---------- */
  var REITER = [['eigenschaften', 'Eigenschaften'], ['lesezeichen', 'Lesezeichen'], ['felder', 'Felder'], ['text', 'Text']];
  function zeichneReiter() {
    var d = aktiv();
    if (!elReiterKopf.children.length) REITER.forEach(function (r) {   // die Reiter werden nur einmal gebaut, danach wechselt nur aria-selected (die Gleitmarkierung bleibt ruhig; aria-pressed, nicht role=tab, weil 20-teile.css für role=tab die Schriftfarbe fest setzt)
      elReiterKopf.appendChild(el('button', { type: 'button', class: 'lw-segment-knopf', id: 'pw-tab-' + r[0], 'aria-pressed': 'false', text: r[1],
        on: { click: function () { Z.reiter = r[0]; zeichneReiter(); } } }));
    });
    Array.prototype.forEach.call(elReiterKopf.children, function (b) { b.setAttribute('aria-pressed', b.id === 'pw-tab-' + Z.reiter ? 'true' : 'false'); });
    elReiterInhalt.textContent = ''; elReiterInhalt.id = 'pw-panel'; elReiterInhalt.setAttribute('aria-labelledby', 'pw-tab-' + Z.reiter);
    if (!d) { elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Noch keine PDF geöffnet.' })); return; }
    ({ eigenschaften: reiterEigenschaften, lesezeichen: reiterLesezeichen, felder: reiterFelder, text: reiterText })[Z.reiter](d);
  }
  function feld(label, inp) { return el('label', { class: 'lw-feld' }, [el('span', { text: label }), inp]); }
  function reiterEigenschaften(d) {
    var titel = el('input', { class: 'lw-eingabe', type: 'text', value: d.info.titel, maxlength: '500' }), autor = el('input', { class: 'lw-eingabe', type: 'text', value: d.info.autor, maxlength: '500' });
    var sp = ui.knopf(T.speichern, 'haupt', function () { if (sp.getAttribute('aria-disabled') === 'true') return; aendere(K.eigenschaften(d.bytes, { titel: titel.value, autor: autor.value }), null, 'Titel und Autor sind in einer neuen Datei gespeichert.'); });
    function pruefe() { var gleich = titel.value === d.info.titel && autor.value === d.info.autor; sp.setAttribute('aria-disabled', gleich ? 'true' : 'false'); }
    titel.addEventListener('input', pruefe); autor.addEventListener('input', pruefe); pruefe();
    elReiterInhalt.appendChild(el('div', { class: 'lw-pw-form' }, [feld('Titel', titel), feld('Autor', autor), sp,
      el('p', { class: 'lw-pw-hinweis', text: 'Seitenzahl: ' + d.info.seiten + ' · Grösse: ' + groesse(d.bytes.length) + ' · Vorlesestruktur: ' + (d.info.vorlesestruktur ? 'ja' : 'nein') })]));
    if (d.info.vorlesestruktur) elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Löschen, Herausziehen, Zusammenfügen und Teilen entfernen die Vorlesestruktur. Drehen und Verschieben lassen sie unberührt.' }));
  }
  function speichereLesezeichen(d, liste, meldung) { return aendere(K.lesezeichen(d.bytes, liste), null, meldung || 'Lesezeichen sind in einer neuen Datei gespeichert.'); }
  function reiterLesezeichen(d) {
    var liste = d.info.lesezeichen.map(function (z) { return { ebene: z.ebene, titel: z.titel, seite: z.seite }; });
    var ohneZiel = liste.filter(function (z) { return !z.seite; }).length;
    var neu = ui.knopf('Lesezeichen für Seite ' + Z.seite, 'ghost', function () {
      ui.eingabe('Lesezeichen hinzufügen', 'Titel', 'Seite ' + Z.seite, 'Hinzufügen').then(function (t) {
        if (t == null) return; var l = liste.filter(function (z) { return z.seite; }); l.push({ ebene: 1, titel: t.trim(), seite: Z.seite }); speichereLesezeichen(d, l);
      });
    }, 'plus');
    elReiterInhalt.appendChild(neu);
    if (!liste.length) { elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Diese PDF hat keine Lesezeichen.' })); return; }
    var ul = el('ul', { class: 'lw-pw-lz' });
    liste.forEach(function (z, i) {
      var zeile = el('li', { class: 'lw-pw-lz-zeile', style: 'padding-left:' + ((z.ebene - 1) * 16) + 'px' });
      var ziel = el('button', { type: 'button', class: 'lw-pw-lz-titel lw-w', text: (z.titel || '(ohne Titel)') + (z.seite ? '  · S. ' + z.seite : '  · anderes Ziel'),
        on: { click: function () { if (z.seite) springe(z.seite); } } });
      var knoepfe = el('span', { class: 'lw-pw-lz-knoepfe' }, [
        ui.symbolknopf('pfeil-links', 'Eine Ebene höher: ' + z.titel, function () { if (z.ebene > 1) { var l = liste.slice(); l[i] = Object.assign({}, z, { ebene: z.ebene - 1 }); speichereLesezeichen(d, l); } }),
        ui.symbolknopf('pfeil-rechts', 'Eine Ebene tiefer: ' + z.titel, function () { if (i > 0 && z.ebene <= liste[i - 1].ebene) { var l = liste.slice(); l[i] = Object.assign({}, z, { ebene: z.ebene + 1 }); speichereLesezeichen(d, l); } }),
        ui.symbolknopf('hoch', 'Nach oben: ' + z.titel, function () { var l = bewege(liste, i, -1); if (l) speichereLesezeichen(d, l); }),
        ui.symbolknopf('runter', 'Nach unten: ' + z.titel, function () { var l = bewege(liste, i, 1); if (l) speichereLesezeichen(d, l); }),
        ui.symbolknopf('marker', 'Umbenennen: ' + z.titel, function () { ui.eingabe('Lesezeichen umbenennen', 'Titel', z.titel, 'Umbenennen').then(function (t) { if (t != null) { var l = liste.slice(); l[i] = Object.assign({}, z, { titel: t.trim() }); speichereLesezeichen(d, l); } }); }),
        ui.symbolknopf('papierkorb', 'Löschen: ' + z.titel, function () {   // die Einträge darunter rücken eine Ebene hoch, nichts sonst geht verloren
          var l = [], tief = z.ebene; liste.forEach(function (x, j) { if (j === i) return; var y = Object.assign({}, x); if (j > i && x.ebene > tief) { var darunter = true; for (var q = i + 1; q < j; q++) if (liste[q].ebene <= tief) darunter = false; if (darunter) y.ebene = x.ebene - 1; } l.push(y); });
          speichereLesezeichen(d, l);
        })]);
      zeile.appendChild(ziel); zeile.appendChild(knoepfe); ul.appendChild(zeile);
    });
    elReiterInhalt.appendChild(ul);
    if (ohneZiel) elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: ohneZiel + ' Lesezeichen zeigen nicht auf eine Seite dieser Datei (zum Beispiel eine Webadresse). Sie gehen verloren, sobald du Lesezeichen änderst.' }));
  }
  function bewege(liste, i, r) {   // Eintrag samt allem darunter unter seinen Geschwistern verschieben
    function ende(a) { var j = a + 1; while (j < liste.length && liste[j].ebene > liste[a].ebene) j++; return j; }
    var e = ende(i), eb = liste[i].ebene;
    if (r < 0) { var s = -1; for (var j = i - 1; j >= 0; j--) { if (liste[j].ebene < eb) break; if (liste[j].ebene === eb) { s = j; break; } } if (s < 0) return null;
      return liste.slice(0, s).concat(liste.slice(i, e), liste.slice(s, i), liste.slice(e)); }
    if (e >= liste.length || liste[e].ebene !== eb) return null;
    var e2 = ende(e); return liste.slice(0, i).concat(liste.slice(e, e2), liste.slice(i, e), liste.slice(e2));
  }
  function reiterFelder(d) {
    var felder = d.info.felder, geaendert = {};
    var kopf = el('div', { class: 'lw-pw-felder-kopf' }, [
      ui.knopf('Textfeld einfügen', 'ghost', function () { aendere(K.feldErstellen(d.bytes, { art: 'text', seite: Z.seite, x: 56, y: 96 }), null, 'Ein Textfeld ist auf Seite ' + Z.seite + ' in einer neuen Datei.'); }, 'plus'),
      ui.knopf('Kästchen setzen', 'ghost', function () { aendere(K.feldErstellen(d.bytes, { art: 'kaestchen', seite: Z.seite, x: 56, y: 96 }), null, 'Ein Kästchen ist auf Seite ' + Z.seite + ' in einer neuen Datei.'); }, 'plus')]);
    elReiterInhalt.appendChild(kopf);
    if (!felder.length) { elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Diese PDF hat keine Formularfelder. Neue Felder erscheinen oben links auf der gewählten Seite.' })); return; }
    var sp = ui.knopf('Ausfüllen und speichern', 'haupt', function () {
      if (sp.getAttribute('aria-disabled') === 'true') return;
      aendere(K.felderFuellen(d.bytes, Object.keys(geaendert).map(function (k) { return { index: +k, wert: geaendert[k] }; })), null, 'Das Ausgefüllte ist in einer neuen Datei.');
    });
    function dirty() { sp.setAttribute('aria-disabled', Object.keys(geaendert).length ? 'false' : 'true'); }
    var ul = el('ul', { class: 'lw-pw-felder' });
    felder.forEach(function (f) {
      var eing, id = 'pw-f' + f.index;
      if (f.art === 'text') { eing = el('input', { class: 'lw-eingabe', type: 'text', id: id, value: f.wert }); eing.addEventListener('input', function () { geaendert[f.index] = eing.value; dirty(); }); }
      else if (f.art === 'kaestchen') { eing = el('input', { type: 'checkbox', id: id }); eing.checked = !!f.wert; eing.addEventListener('change', function () { geaendert[f.index] = eing.checked; dirty(); }); }
      else if (f.art === 'auswahl' || f.art === 'liste' || f.art === 'option') {
        eing = el('select', { class: 'lw-eingabe', id: id }, [el('option', { value: '', text: '(leer)' })].concat((f.optionen || []).map(function (o) { return el('option', { value: o, text: o }); }))); eing.value = f.wert || '';
        eing.addEventListener('change', function () { geaendert[f.index] = eing.value; dirty(); });
      } else eing = el('span', { class: 'lw-pw-klein', text: f.art === 'unterschrift' ? 'Unterschrift (nur ansehen)' : 'nur ansehen' });
      ul.appendChild(el('li', { class: 'lw-pw-feld' }, [el('label', { for: id }, [el('span', { class: 'lw-pw-feld-name', text: f.name }), el('span', { class: 'lw-pw-klein', text: f.seite ? 'Seite ' + f.seite : '' })]), eing,
        ui.symbolknopf('papierkorb', 'Feld entfernen: ' + f.name, function () { aendere(K.feldEntfernen(d.bytes, f.index), null, 'Das Feld ist in einer neuen Datei entfernt.'); })]));
    });
    elReiterInhalt.appendChild(ul); elReiterInhalt.appendChild(sp); dirty();
  }
  function reiterText(d) {
    var p = el('pre', { class: 'lw-pw-text', tabindex: '0', 'aria-label': 'Text der Seite ' + Z.seite, text: 'Ich lese …' });
    elReiterInhalt.appendChild(el('p', { class: 'lw-pw-hinweis', text: 'Text der Seite ' + Z.seite + (Z.dok && Z.dok.art === 'ersatz' ? ' (einfacher Auszug ohne pdf.js, kann Lücken haben)' : '') }));
    elReiterInhalt.appendChild(p);
    var dok = Z.dok; if (!dok) { p.textContent = ''; return; }
    dok.text(Z.seite).then(function (t) { p.textContent = t || 'Auf dieser Seite gibt es keinen Text. Vielleicht ist sie ein eingescanntes Bild.'; }, function () { p.textContent = 'Der Text liess sich nicht lesen.'; });
  }

  /* ---------- In ein Dokument übernehmen (U1b, UX-02) ----------
     Ein Knopf, ein kleiner Dialog: «Text» (Vorgabe) oder «Seite als Bild», für die gewählten Seiten. Ziel ist immer ein NEUES Dokument in der
     Bibliothek (SPEC Runde 2, Frage 3): Das offene Dokument wird nie verändert, die Werkstatt bleibt offen. */
  function seitenWort(s) { return s.length === 1 ? 'Seite ' + s[0] : 'Seiten ' + s.slice(0, -1).join(', ') + ' und ' + s[s.length - 1]; }
  /* Absätze aus dem Text einer Seite: Leerzeile = neuer Absatz, einfache Zeilenwechsel werden zu Leerzeichen (kein Seitenumbruch erzwungen) */
  function absaetzeAus(text) {
    return String(text || '').split(/\n[ \t]*\n+/).map(function (a) { return a.replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').trim(); }).filter(Boolean);
  }
  function textDokument(dok, seiten, titel) {
    var absaetze = [], p = Promise.resolve();
    seiten.forEach(function (n) { p = p.then(function () { return dok.text(n); }).then(function (t) { absaetze = absaetze.concat(absaetzeAus(t)); }); });
    return p.then(function () {
      if (!absaetze.length) {
        ui.toast((seiten.length === 1 ? 'Auf dieser Seite gibt es keinen Text.' : 'Auf den gewählten Seiten gibt es keinen Text.') + ' Vielleicht ' + (seiten.length === 1 ? 'ist sie ein eingescanntes Bild' : 'sind sie eingescannte Bilder') + '. Es ist kein Dokument entstanden.' + (dok.art === 'pdfjs' ? ' Versuche «Seite als Bild».' : ''), 'hinweis');
        return null;
      }
      var doc = LW.neuesDokument(titel, 'dokument', { ohneVorlage: true }), s = doc.seiten[0], h = s.rahmen[0], v0 = LW.rahmenBloecke(h, doc)[0];
      var vorlage = (v0 && v0.vorlage) || 'standard';
      /* frischer Hauptrahmen mit allen Absätzen (das Dokument hat noch keinen Textfluss, nichts ist geteilt) */
      s.rahmen[0] = Object.assign({}, h, { bloecke: absaetze.map(function (a) { return LW.neuerBlock(vorlage, LW.esc(a)); }) });
      /* wie «Neues Dokument» (16-rahmen.js LW.neu, E5): Textfluss an; er verteilt langen Text beim Öffnen auf weitere Seiten */
      if (LW.story && LW.story.hauptstoryBilden) { try { LW.story.hauptstoryBilden(doc); } catch (e) { console.warn('LW pdfwerkstatt: Textfluss nicht eingeschaltet', e); } }
      return doc;
    });
  }
  /* Je gewählte Seite eine Seite im neuen Dokument mit einem freien Bild (PNG aus pdf.js), so breit wie der Satzspiegel, höchstens so hoch wie er */
  var BILD_PX = 1600;   // Breite der Seitenbilder in Bildpunkten (unter der Grenze von 2400 in 08-medien.js: das Bild bleibt, wie es ist)
  function bildDokument(d, dok, seiten, titel, lauf) {
    var doc = LW.neuesDokument(titel, 'dokument', { ohneVorlage: true }), f = doc.format, ra = doc.raender, bMax = f.b - ra.l - ra.r, hMax = f.h - ra.o - ra.u, p = Promise.resolve();
    lauf.id = doc.id;   // die Bilder liegen schon vor dem Dokument in der Ablage: bei einem Fehler räumt insDokument sie weg
    seiten.forEach(function (n, k) {
      p = p.then(function () { return dok.bild(n, BILD_PX); }).then(function (c) {
        if (!c) throw new Error('Kein Seitenbild für Seite ' + n);
        return new Promise(function (ok, nein) { c.toBlob(function (b) { if (b) ok(b); else nein(new Error('Das Seitenbild ist leer.')); }, 'image/png'); });
      }).then(function (blob) { return LW.medien.ausBlob(blob, titel + ' Seite ' + n + '.png'); })
        .then(function (m) { return LW.medien.speichere(m, doc.id); })
        .then(function (m) {
          var seite = k === 0 ? doc.seiten[0] : LW.neueSeite(doc, 'text');
          if (k > 0) doc.seiten.push(seite);
          var v = m.hpx && m.bpx ? m.hpx / m.bpx : 1.414, b = LW.rund(Math.min(bMax, hMax / v));
          var r = LW.neuerBildrahmen(m, LW.rund(ra.l + (bMax - b) / 2), ra.o, b);
          r.alt = 'Seite ' + n + ' von ' + d.name;
          seite.rahmen.push(r);
        });
    });
    return p.then(function () { return doc; });
  }
  /* Liest die Seiten mit einem eigenen Seitenzeichner (unabhängig davon, ob man in der Werkstatt inzwischen eine andere Datei wählt oder sie schliesst) */
  function insDokument(d, seiten, wahl) {
    var fort = ui.fortschritt ? ui.fortschritt('Das Dokument wird angelegt …') : null, lauf = { id: null }, eigen = null;
    return R.oeffne(d.bytes).then(function (dok) {
      eigen = dok;
      return wahl === 'bild' ? bildDokument(d, dok, seiten, stamm(d.name), lauf) : textDokument(dok, seiten, stamm(d.name));
    }).then(function (doc) {
      if (eigen) { eigen.schliessen(); eigen = null; }
      if (!doc) return null;
      lauf.id = doc.id;
      return LW.ablage.speichern(doc).then(function () {
        /* Gespeichert: ein Fehler beim Melden oder Neuzeichnen darf das Dokument nicht mehr löschen */
        lauf.id = null;
        if (fort) { fort.weg(); fort = null; }
        try {
          ui.toast('«' + doc.titel + '» liegt als neues Dokument in der Bibliothek (' + seitenWort(seiten) + (wahl === 'bild' ? ' als Bild' : ' als Text') + ').', 'ok',
            { knoepfe: [{ text: 'Öffnen', aktion: function () { if (api) api.schliessen(); LW.oeffne(doc.id); } }] });
          if (LW.zustand.ansicht === 'bibliothek' && LW.zeichneBibliothek) LW.zeichneBibliothek();
        } catch (e) { console.error('LW pdfwerkstatt: Meldung nach dem Anlegen', e); }
        return doc;
      });
    }).then(function (doc) { if (fort) fort.weg(); return doc; }, function (e) {
      if (fort) fort.weg();
      if (eigen) eigen.schliessen();
      console.error('LW pdfwerkstatt: in ein Dokument übernehmen', e);
      var weg = lauf.id ? LW.ablage.loeschen(lauf.id).catch(function () {}) : Promise.resolve();
      return weg.then(function () {
        if (ui.fehler) ui.fehler('Das Dokument liess sich nicht anlegen', e); else ui.toast('Das Dokument liess sich nicht anlegen. Versuche es noch einmal.', 'fehler');
        return null;
      });
    });
  }
  function insDokumentDialog() {
    var d = aktiv(), dok = Z && Z.dok;
    if (!d) return;
    if (!dok) { ui.toast('Die Seiten werden noch geladen. Versuche es gleich noch einmal.', 'hinweis'); return; }
    var seiten = gewaehlt(), wahl = 'text', karten = {}, ohneBild = dok.art !== 'pdfjs';
    function karte(id, titel, text, grund) {
      var b = el('button', { type: 'button', class: 'lw-wahlkarte lw-pw-wahl', 'data-wahl': id, 'aria-pressed': id === wahl ? 'true' : 'false',
        on: { click: function () { if (grund) { ui.toast(grund, 'hinweis'); return; } wahl = id; Object.keys(karten).forEach(function (k) { karten[k].setAttribute('aria-pressed', k === wahl ? 'true' : 'false'); }); } } },
        [el('b', { text: titel }), el('small', { text: grund || text })]);
      if (grund) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('data-grund', grund); }
      karten[id] = b; return b;
    }
    var inhalt = el('div', { class: 'lw-pw-ins' }, [
      el('p', { text: 'Aus «' + d.name + '» ' + (seiten.length === 1 ? 'wird ' : 'werden ') + seitenWort(seiten) + ' übernommen. Es entsteht ein neues Dokument in der Bibliothek; ein offenes Dokument bleibt, wie es ist.' }),
      el('div', { class: 'lw-pw-wahlen', role: 'group', 'aria-label': 'Wie übernehmen?' }, [
        karte('text', 'Text', 'Der Text der Seiten als Absätze, zum Weiterschreiben.' + (ohneBild ? ' Ohne pdf.js ist es ein einfacher Auszug, er kann Lücken haben.' : '')),
        karte('bild', 'Seite als Bild', 'Jede Seite als Bild auf einer eigenen Seite, so wie sie aussieht.', ohneBild ? T.ohneBild : null)])
    ]);
    ui.dialog({ titel: 'In ein Dokument übernehmen', breite: 480, klasse: 'lw-dialog--pw-ins', inhalt: inhalt, knoepfe: [{ text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () { var w = wahl; (LW.einmal ? LW.einmal('pdfwerkstatt-ins-dokument', 'Die Übernahme', function () { return insDokument(d, seiten, w); }) : insDokument(d, seiten, w)); } }] });
  }

  /* ---------- Fenster ---------- */
  W.oeffne = function (dateien) {
    if (api) { if (dateien && dateien.length) dateienLesen(dateien); return api; }   // U1b: bei offenem Fenster kommen die Dateien in die Liste (Voraussetzung für U1c)
    Z = { dateien: [], aktiv: null, auswahl: [1], seite: 1, dok: null, reiter: 'eigenschaften', zug: 0 };
    var wurzel = baue();
    api = ui.dialog({ titel: T.titel, breite: 1240, klasse: 'lw-glas lw-glas--fenster lw-dialog--pw', inhalt: wurzel, fest: true, ohneEnter: true, knoepfe: [{ text: 'Schliessen', art: 'ghost' }],
      beimSchliessen: function () { if (Z && Z.dok) Z.dok.schliessen(); Z = null; api = null; if (LW.glas && LW.glas.vorn) LW.glas.vorn('pdfwerkstatt', false); } });
    if (LW.glas && LW.glas.vorn) LW.glas.vorn('pdfwerkstatt', true);
    zeichneListe(); zeichneAlles();
    if (dateien && dateien.length) dateienLesen(dateien);
    return api;
  };
  W.zustand = function () { return Z; };
  LW.befehl('pdfwerkstatt.zeigen', { titel: 'PDF-Werkstatt öffnen', ausfuehren: function () { W.oeffne(); return true; } });
})();

/* == 02-ui.js: Bausteine der Oberfläche (Element, Dialog, Menü, Toast). Besitzer: Paket Bauteile ==
   Glas-Design (docs/GLAS.md): Dialog = Vordergrundfenster aus Glas, das Interface weicht zurück; Menü = Glas vorne; Toast = Sandglas. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui;

  ui.el = function (tag, attrs, kinder) {
    var e = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v; // nur gesäubertes HTML übergeben
      else if (k === 'on') Object.keys(v).forEach(function (n) { e.addEventListener(n, v[n]); });
      else if (k === 'data') Object.keys(v).forEach(function (n) { e.setAttribute('data-' + n, v[n]); });
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (n) { e.style[n] = v[n]; });
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    (Array.isArray(kinder) ? kinder : kinder == null ? [] : [kinder]).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return e;
  };
  var el = ui.el;

  ui.sym = function (name) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'lw-sym'); s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(ns, 'use');
    u.setAttribute('href', '#s-' + name);
    s.appendChild(u);
    return s;
  };
  ui.knopf = function (text, art, aktion, symbol) {
    return el('button', { type: 'button', class: 'lw-knopf' + (art ? ' lw-knopf--' + art : ''), on: { click: aktion } },
      [symbol ? ui.sym(symbol) : null, text]);
  };
  ui.symbolknopf = function (symbol, titel, aktion) {
    /* Namensschild (data-tipp) statt title: sonst erscheinen zwei Blasen */
    return el('button', { type: 'button', class: 'lw-symbolknopf', 'data-tipp': titel, 'aria-label': titel, on: { click: aktion } }, ui.sym(symbol));
  };

  /* ---------- Vordergrundfenster: schwebt herein und hinaus, das Interface dahinter weicht zurück ----------
     ui.fensterAuf(schleier, platte, schluessel): Platte wird Glas, schwebt herein; LW.glas.vorn(schluessel, true).
     ui.fensterZu(schleier, platte, schluessel):  nimmt das Fenster weg. Bei «Bewegung reduzieren» (und in den Tests) sofort;
       sonst schwebt es hinaus: Der Schleier heisst solange .lw-schleier-geht (kein .lw-schleier mehr, fängt keine Klicks,
       ist für Tastatur und Vorlesehilfen weg), damit alle «Ist ein Dialog offen?»-Abfragen sofort stimmen.
     Wird im selben Atemzug wieder ein Fenster geöffnet (ein Dialog zeichnet sich neu), gibt es keine Bewegung. */
  function glas() { return LW.glas || null; }
  function ruhig() { var g = glas(); return !g || !g.ruhig || g.ruhig(); }
  function vorn(schluessel, an) { var g = glas(); if (g && g.vorn) g.vorn(schluessel, an); }
  var gehend = [], ebenZu = 0;
  function raeumeGehende() { gehend.forEach(function (s) { s.remove(); }); gehend = []; }
  ui.fensterAuf = function (schleier, platte, schluessel) {
    platte.classList.add('lw-glas', 'lw-glas--fenster');
    var gleichDanach = ebenZu > 0;          // eben ging ein Fenster zu: neu zeichnen ohne Bewegung
    if (gleichDanach) raeumeGehende();
    else if (!ruhig()) {
      platte.classList.add('lw-schwebt-herein');
      platte.addEventListener('animationend', function fertig(e) { if (e.target !== platte) return; platte.classList.remove('lw-schwebt-herein'); platte.removeEventListener('animationend', fertig); });
    }
    if (schluessel) vorn(schluessel, true);
  };
  ui.fensterZu = function (schleier, platte, schluessel, bleibtVorn) {
    if (schluessel && !bleibtVorn) vorn(schluessel, false);
    if (!schleier.parentNode) return;
    if (ruhig()) { schleier.remove(); return; }
    ebenZu++; setTimeout(function () { ebenZu--; }, 0);
    schleier.classList.remove('lw-schleier'); schleier.classList.add('lw-schleier-geht');
    schleier.setAttribute('aria-hidden', 'true'); schleier.inert = true;
    Array.prototype.forEach.call(schleier.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });   // keine doppelten IDs, falls gleich wieder geöffnet wird
    platte.classList.remove('lw-schwebt-herein'); platte.classList.add('lw-schwebt-hinaus');
    gehend.push(schleier);
    var weg = function () { schleier.remove(); gehend = gehend.filter(function (s) { return s !== schleier; }); };
    platte.addEventListener('animationend', function (e) { if (e.target === platte) weg(); });
    setTimeout(weg, 450);
  };

  /* ---------- Toast ----------
     ui.toast(text, art, opt): art 'ok' | 'hinweis' | 'fehler'.
       opt.knoepfe: [{ text, aktion }]; opt.dauer in ms (gilt, wenn gesetzt, ausser bei Knöpfen); opt.bleibt: true = bleibt, bis man sie schliesst.
     Dauer (C6): 5 s + 60 ms je Zeichen, höchstens 12 s. Die Uhr steht still, solange die Maus darüber ist oder der Fokus darin steht.
     Meldungen mit Knöpfen bleiben immer stehen, bis man sie schliesst (kleiner Knopf «Meldung schliessen»), auch mit opt.dauer (A1b, SONST-Q32):
     Wer den Knopf mit der Tastatur sucht (F6, 19c-bereichssprung.js), findet ihn noch. Fehler bleiben stehen, ausser opt.dauer ist gesetzt.
     Höchstens MAX_TOASTS Meldungen gleichzeitig: die älteste geht dann. Das Element hat t.lwWeg(sofort) zum Wegnehmen. */
  var MAX_TOASTS = 5;
  ui.toast = function (text, art, opt) {
    opt = opt || {};
    text = text == null ? '' : String(text);
    var lage = document.getElementById('lw-toasts');
    if (!lage) { console.log('Toast:', text); return null; }
    var sorte = art === 'fehler' || art === 'hinweis' ? art : 'ok';
    var knoepfe = Array.isArray(opt.knoepfe) ? opt.knoepfe.filter(function (k) { return k && k.text; }) : [];
    var dauer = typeof opt.dauer === 'number' && opt.dauer > 0 ? opt.dauer : 0;
    var bleibt = knoepfe.length > 0 || (!dauer && (opt.bleibt === true || sorte === 'fehler'));
    /* Sandglas-Pille mit dunkler Schrift; Fehler in Bordeaux. Jede Art hat ihr Symbol (nicht nur die Farbe unterscheidet). */
    var t = el('div', { class: 'lw-toast lw-toast--' + (art || 'ok') + ' lw-glas' + (sorte === 'fehler' ? '' : ' lw-glas--sand') + (ruhig() ? '' : ' lw-herein'), role: art === 'fehler' ? 'alert' : 'status' },
      [ui.sym(opt.symbol || (sorte === 'ok' ? 'haken' : sorte === 'hinweis' ? 'hilfe' : 'warnung')), el('span', { class: 'lw-toast-text', text: text })]);
    var rest = bleibt ? 0 : dauer || Math.min(12000, 5000 + 60 * text.length);
    var uhr = null, start = 0, maus = false, fokus = false, fokusVorher = null;
    function laufen() {
      if (bleibt || uhr || maus || fokus || !t.parentNode) return;
      start = Date.now();
      uhr = setTimeout(function () { uhr = null; weg(); }, rest);
    }
    function anhalten() {
      if (!uhr) return;
      clearTimeout(uhr); uhr = null;
      rest = Math.max(1500, rest - (Date.now() - start));   // nach dem Wegfahren bleibt noch ein Moment zum Lesen
    }
    function weg(sofort) {
      if (!t.parentNode || t.classList.contains('lw-toast--geht')) return;
      if (uhr) { clearTimeout(uhr); uhr = null; }
      /* Stand der Fokus in der Meldung, geht er dorthin zurück, wo er vorher war */
      if (t.contains(document.activeElement) && fokusVorher && document.contains(fokusVorher) && fokusVorher.focus) { try { fokusVorher.focus(); } catch (e) { /* egal */ } }
      if (sofort || ruhig()) { t.remove(); return; }
      t.classList.remove('lw-herein'); t.classList.add('lw-toast--geht');
      setTimeout(function () { t.remove(); }, 380);
    }
    t.lwWeg = weg;
    t.addEventListener('mouseenter', function () { maus = true; anhalten(); });
    t.addEventListener('mouseleave', function () { maus = false; laufen(); });
    t.addEventListener('focusin', function (e) {
      fokus = true; anhalten();
      if (e.relatedTarget && !t.contains(e.relatedTarget)) fokusVorher = e.relatedTarget;
    });
    t.addEventListener('focusout', function (e) { if (e.relatedTarget && t.contains(e.relatedTarget)) return; fokus = false; laufen(); });
    t.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); weg(); } });
    knoepfe.forEach(function (k) {
      t.appendChild(el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', text: k.text, on: { click: function () { weg(true); if (typeof k.aktion === 'function') k.aktion(); } } }));   // sofort weg: die Aktion zeigt oft gleich die nächste Meldung
    });
    if ((bleibt || knoepfe.length) && !opt.ohneZu) {
      var zu = ui.symbolknopf('schliessen', 'Meldung schliessen', function () { weg(); });
      zu.classList.add('lw-toast-zu');
      t.appendChild(zu);
    }
    lage.appendChild(t);
    var da = Array.prototype.filter.call(lage.children, function (x) { return x.classList.contains('lw-toast') && !x.classList.contains('lw-toast--geht'); });
    for (var i = 0; i < da.length - MAX_TOASTS; i++) { if (da[i].lwWeg) da[i].lwWeg(true); else da[i].remove(); }
    LW.letzterToast = { text: text, art: art || 'ok', el: t };
    laufen();
    return t;
  };

  /* Fehler-Toast mit einfachem Satz (LW.fehlerText); bleibt stehen, bis man ihn schliesst. opt wie bei ui.toast. */
  ui.fehler = function (was, e, opt) {
    var text = LW.fehlerText ? LW.fehlerText(e, was) : String(was || 'Das ging nicht') + '. Versuch es noch einmal.';
    return ui.toast(text, 'fehler', opt || {});
  };

  /* Toast mit Fortschrittsstreifen. Ohne anteil() läuft der Streifen unbestimmt.
     -> { el, text(t), anteil(x 0..1), fertig(text, art), fehler(was, e), weg() } */
  ui.fortschritt = function (text) {
    text = text == null || text === '' ? 'Einen Moment …' : String(text);
    var t = ui.toast(text, 'hinweis', { bleibt: true, ohneZu: true, symbol: 'uhr' });
    var streifen = el('i');
    var balken = el('div', { class: 'lw-fortschritt lw-fortschritt--unbestimmt', role: 'progressbar', 'aria-label': text }, streifen);
    var span = t ? t.querySelector('.lw-toast-text') : null;
    if (t && span) {
      t.classList.add('lw-toast--laeuft'); t.setAttribute('aria-busy', 'true');
      var spalte = el('div', { class: 'lw-toast-spalte' });
      t.insertBefore(spalte, span); spalte.appendChild(span); spalte.appendChild(balken);
    }
    var vorbei = false;
    ui.laufend = (ui.laufend || 0) + 1;   // solange ein Fortschritt offen ist, meldet LW.herunterladen den Erfolg nicht selbst (sonst käme die Meldung doppelt)
    var api = {
      el: t,
      text: function (neu) {
        if (neu == null) return api;
        neu = String(neu);
        if (span) span.textContent = neu;
        balken.setAttribute('aria-label', neu);
        return api;
      },
      anteil: function (x) {
        x = Number(x);
        if (!isFinite(x)) return api;
        x = Math.max(0, Math.min(1, x));
        balken.classList.remove('lw-fortschritt--unbestimmt');
        streifen.style.width = (Math.round(x * 1000) / 10) + '%';
        balken.setAttribute('aria-valuemin', '0'); balken.setAttribute('aria-valuemax', '100');
        balken.setAttribute('aria-valuenow', String(Math.round(x * 100)));
        return api;
      },
      fertig: function (neu, art) { weg(true); return neu ? ui.toast(neu, art || 'ok') : null; },
      fehler: function (was, e) { weg(true); return ui.fehler(was, e); },
      weg: function () { weg(false); }
    };
    function weg(sofort) {
      if (vorbei) return;
      vorbei = true;
      ui.laufend = Math.max(0, (ui.laufend || 1) - 1);
      if (t && t.lwWeg) t.lwWeg(sofort);
    }
    return api;
  };

  /* Nach einem Löschen (LW.aendern): Toast mit «Rückgängig». Er geht weg, sobald sich der Verlauf ändert
     (neue Änderung, Rückgängig über Tastatur oder Band): Dann würde «Rückgängig» etwas anderes zurücknehmen. */
  var geloeschtListe = [];
  function verlaufMarke() { var s = LW.verlaufStand ? LW.verlaufStand() : null; return s ? s.rueck + '|' + s.vor + '|' + s.letzter : ''; }
  ui.geloescht = function (text) {
    var marke = verlaufMarke();
    var t = ui.toast(text || 'Gelöscht.', 'ok', { knoepfe: [{ text: 'Rückgängig', aktion: function () { if (LW.rueckgaengig) LW.rueckgaengig(); } }] });
    if (t) geloeschtListe.push({ el: t, marke: marke });
    return t;
  };
  if (LW.an) LW.an('doc-geaendert', function () {
    if (!geloeschtListe.length) return;
    var jetzt = verlaufMarke();
    geloeschtListe = geloeschtListe.filter(function (g) {
      if (!g.el.parentNode) return false;
      if (g.marke === jetzt) return true;
      if (g.el.lwWeg) g.el.lwWeg(); else g.el.remove();
      return false;
    });
  });

  /* Leerer Zustand: Symbol, Titel, ein Satz, ein Knopf. opt.klein für Seitenleiste, Panel, Listen. */
  ui.leer = function (opt) {
    opt = opt || {};
    var k = opt.knopf && opt.knopf.text ? opt.knopf : null;
    return el('div', { class: 'lw-leer' + (opt.klein ? ' lw-leer--klein' : '') }, [
      opt.symbol ? el('span', { class: 'lw-leer-symbol' }, ui.sym(opt.symbol)) : null,
      opt.titel ? el(opt.klein ? 'h3' : 'h2', { class: 'lw-leer-titel', text: String(opt.titel) }) : null,
      opt.text ? el('p', { class: 'lw-leer-text', text: String(opt.text) }) : null,
      k ? ui.knopf(k.text, k.art || (opt.klein ? 'ghost' : 'haupt'), function (e) { if (typeof k.aktion === 'function') k.aktion(e); }, k.symbol) : null
    ]);
  };

  /* Bericht: Dialog mit einer Liste von Befunden. zeilen: [{ art: 'ok'|'hinweis'|'fehler', text, zeigen }]. opt.einleitung, opt.breite. */
  ui.bericht = function (titel, zeilen, opt) {
    opt = opt || {};
    zeilen = Array.isArray(zeilen) ? zeilen.filter(Boolean) : [];
    var SYM = { ok: 'haken', hinweis: 'hilfe', fehler: 'warnung' };
    var ART = { ok: '', hinweis: 'Hinweis: ', fehler: 'Fehler: ' };   // nicht nur Symbol und Farbe unterscheiden
    var api = null;
    var liste = zeilen.length ? el('ul', { class: 'lw-bericht' }, zeilen.map(function (z) {
      var art = SYM[z.art] ? z.art : 'hinweis';
      var zeigen = typeof z.zeigen === 'function' ? ui.knopf('Zeigen', 'ghost', function () { if (api) api.schliessen(); z.zeigen(); }) : null;
      if (zeigen) zeigen.classList.add('lw-knopf--klein');
      return el('li', { class: 'lw-bericht-zeile lw-bericht-zeile--' + art }, [
        ui.sym(SYM[art]),
        el('span', { class: 'lw-bericht-text' }, [ART[art] ? el('span', { class: 'lw-bericht-art', text: ART[art] }) : null, String(z.text == null ? '' : z.text)]),
        zeigen
      ]);
    })) : el('p', { class: 'lw-text-leise', text: 'Es gibt nichts zu melden.' });
    api = ui.dialog({
      titel: titel || 'Bericht', breite: opt.breite || 560, klasse: 'lw-bericht-dialog',
      inhalt: [opt.einleitung ? el('p', { text: String(opt.einleitung) }) : null, liste],
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
    return api;
  };

  /* ---------- Dialog ----------
     def: { titel, inhalt, knoepfe: [{ text, art, aktion, id }], breite, klasse, fest, ohneEnter, beimSchliessen, eingabe }
     def.eingabe: true = Esc oder Klick daneben fragt «Eingaben verwerfen?», wenn ein Feld geändert wurde.
     Hat ein Knopf art 'sperre' (z. B. «Löschen»), steht der Startfokus auf «Abbrechen» (ausser es gibt ein Textfeld).
     Solange ein Dialog offen ist, ist #lw-app «inert» (Tastatur und Vorlesehilfen bleiben im Dialog). Menüs, Toasts
     und Dialoge liegen ausserhalb von #lw-app (20-geruest.html). Während eine Handlung im Dialog läuft (Klick, Enter,
     Änderung), ist #lw-app kurz frei: So darf die Handlung den Fokus ins Dokument setzen, bevor der Dialog zugeht. */
  var offen = [];
  var appVonUns = false, appFrei = 0;
  function appSperren() {
    var app = document.getElementById('lw-app');
    if (!app) return;
    var soll = offen.length > 0 && appFrei === 0;
    if (soll && !appVonUns) {
      if (app.hasAttribute('inert')) return;   // hat schon ein anderes Modul gesetzt (Vorführung, schwebendes Fenster): nicht anfassen
      app.setAttribute('inert', ''); appVonUns = true;
    } else if (!soll && appVonUns) { app.removeAttribute('inert'); appVonUns = false; }
  }
  function appKurzFrei() {
    appFrei++; appSperren();
    setTimeout(function () { appFrei--; appSperren(); }, 0);
  }
  /* Was die Fokusfalle zählt: sichtbar, nicht deaktiviert, nicht in einem ausgeblendeten oder trägen Teil */
  function fokussierbar(wurzel) {
    return Array.prototype.filter.call(wurzel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'), function (x) {
      if (x.disabled || x.getAttribute('tabindex') === '-1' || x.type === 'hidden') return false;
      if (x.closest('[inert], [hidden]')) return false;
      if (!x.getClientRects().length) return false;
      return getComputedStyle(x).visibility !== 'hidden';
    });
  }
  function feldWert(f) {
    if (f.isContentEditable && f.getAttribute('contenteditable') === 'true') return f.innerHTML;
    if (f.type === 'checkbox' || f.type === 'radio') return f.checked ? '1' : '0';
    if (f.tagName === 'SELECT' && f.multiple) return Array.prototype.map.call(f.options, function (o) { return o.selected ? '1' : '0'; }).join('');
    return f.value;
  }
  function felderIn(wurzel) {
    return Array.prototype.filter.call(wurzel.querySelectorAll('input, select, textarea, [contenteditable="true"]'), function (f) {
      return !/^(hidden|button|submit|reset|image)$/.test(f.type || '');
    });
  }
  ui.dialog = function (def) {
    def = def || {};
    var lage = document.getElementById('lw-dialoge') || document.body;
    var vorher = document.activeElement;
    var schleier = el('div', { class: 'lw-schleier' });
    var kopf = el('div', { class: 'lw-dialog-kopf' }, [
      el('h2', { text: def.titel == null ? '' : String(def.titel), id: LW.neueId('dt') }),
      ui.symbolknopf('schliessen', 'Schliessen', function () { api.schliessen(); })
    ]);
    var inhalt = el('div', { class: 'lw-dialog-inhalt' }, def.inhalt);
    var fuss = el('div', { class: 'lw-dialog-fuss' });
    var knopfDefs = (Array.isArray(def.knoepfe) ? def.knoepfe : [{ text: 'Schliessen', art: 'ghost' }]).filter(Boolean);
    knopfDefs.forEach(function (k) {
      var b = ui.knopf(k.text, k.art || 'ghost', function () {
        var r = k.aktion ? k.aktion() : undefined;
        if (r && typeof r.then === 'function') {
          appFrei++; appSperren();   // läuft die Handlung noch, darf sie den Fokus ins Dokument setzen
          var ende = function () { appFrei--; appSperren(); };
          r.then(function (x) { ende(); if (x !== false) api.schliessen(); }, function (e) { ende(); throw e; });
          return;
        }
        if (r !== false) api.schliessen();
      });
      if (k.id) b.setAttribute('data-knopf', k.id);
      fuss.appendChild(b);
    });
    var dlg = el('div', { class: 'lw-dialog' + (def.klasse ? ' ' + def.klasse : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': kopf.firstChild.id },
      [kopf, inhalt, fuss]);
    if (def.breite) dlg.style.width = def.breite + 'px';
    schleier.appendChild(dlg);
    var zu = false;
    var api = {
      el: dlg, inhalt: inhalt, fuss: fuss,
      schliessen: function () {
        if (!schleier.parentNode || zu) return;
        zu = true;
        var aktiv = document.activeElement, fokusImDialog = !aktiv || aktiv === document.body || schleier.contains(aktiv);   // hat die Aktion den Fokus schon anderswohin gesetzt (z. B. in eine neue Tabellenzelle), bleibt er dort
        offen = offen.filter(function (o) { return o !== api; });
        appSperren();   // letzter Dialog zu: #lw-app wieder frei, bevor der Fokus zurückgeht
        ui.fensterZu(schleier, dlg, 'dialog', offen.length > 0);   // das Interface bleibt zurückgewichen, solange noch ein Dialog offen ist
        if (def.beimSchliessen) def.beimSchliessen();
        if (!fokusImDialog) { /* Fokus bleibt, wo die Aktion ihn hingesetzt hat */ }
        else if (vorher && vorher !== document.body && vorher.focus && document.contains(vorher)) { try { vorher.focus(); } catch (e) { /* egal */ } }
        else if (window.LW && LW.melde) LW.melde('fokus-verloren');   // das Element gibt es nicht mehr (z. B. neu gezeichnete Griffe): 13-objekte.js fängt das auf
      }
    };
    /* def.eingabe: Hat jemand ein Feld geändert (Ereignis input/change und der Wert ist anders als beim Öffnen)? */
    var beruehrt = false, startWerte = [], fragtGerade = false;
    function eingabenGeaendert() {
      if (!beruehrt) return false;
      return felderIn(dlg).some(function (f) {
        for (var i = 0; i < startWerte.length; i++) if (startWerte[i][0] === f) return startWerte[i][1] !== feldWert(f);
        return f.isContentEditable ? !!f.textContent.trim() : feldWert(f) !== (f.type === 'checkbox' || f.type === 'radio' ? (f.defaultChecked ? '1' : '0') : f.defaultValue || '');
      });
    }
    /* Esc und Klick daneben: bei geänderten Eingaben zuerst nachfragen */
    api.wegWunsch = function () {
      if (!def.eingabe || !eingabenGeaendert()) { api.schliessen(); return; }
      if (fragtGerade) return;
      fragtGerade = true;
      ui.frage('Eingaben verwerfen?', 'Was du hier eingegeben hast, geht verloren.', 'Verwerfen', 'sperre').then(function (ja) {
        fragtGerade = false;
        if (ja) api.schliessen();
      });
    };
    if (def.eingabe) {
      dlg.addEventListener('input', function () { beruehrt = true; });
      dlg.addEventListener('change', function () { beruehrt = true; });
    }
    schleier.addEventListener('mousedown', function (e) { if (e.target === schleier && !def.fest) api.wegWunsch(); });
    /* Handlungen im Dialog dürfen den Fokus ins Interface setzen: #lw-app ist dafür kurz frei (siehe oben) */
    schleier.addEventListener('mousedown', function (e) { if (e.target !== schleier) appKurzFrei(); }, true);
    schleier.addEventListener('click', function () { appKurzFrei(); }, true);
    schleier.addEventListener('change', function () { appKurzFrei(); }, true);
    schleier.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') appKurzFrei(); }, true);
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); api.wegWunsch(); }
      if (e.key === 'Enter' && !e.shiftKey && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SELECT' && !def.ohneEnter) {
        var haupt = fuss.querySelector('.lw-knopf--haupt');
        if (haupt) { e.preventDefault(); haupt.click(); }
      }
      if (e.key === 'Tab') { // Fokus im Dialog halten; es zählen nur sichtbare, nicht deaktivierte Elemente
        var f = fokussierbar(dlg);
        if (!f.length) return;
        var akt = document.activeElement, i = f.indexOf(akt), draussen = !akt || akt === dlg || !dlg.contains(akt);
        if (i < 0 && !draussen) return;   // z. B. ein Eintrag einer Liste mit eigener Tastaturführung: der Browser macht weiter
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      }
    });
    lage.appendChild(schleier);
    offen.push(api);
    ui.fensterAuf(schleier, dlg, 'dialog');
    var textfeld = inhalt.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="hidden"]):not([type="color"]):not([type="file"]):not([type="range"]), textarea');
    var abbrechen = null;
    if (!textfeld && knopfDefs.some(function (k) { return k.art === 'sperre'; })) {   // Löschen und Ähnliches: Enter darf nicht gleich löschen
      Array.prototype.forEach.call(fuss.querySelectorAll('button'), function (b) { if (!abbrechen && b.textContent.trim() === 'Abbrechen') abbrechen = b; });
      if (!abbrechen) abbrechen = fuss.querySelector('.lw-knopf--ghost');
    }
    var erstes = abbrechen || inhalt.querySelector('input, select, textarea, button') || fuss.querySelector('.lw-knopf--haupt') || fuss.querySelector('button') || kopf.querySelector('button');
    /* Fokus sofort in den Dialog (nicht erst im nächsten Atemzug: das Glas zeichnet länger, die Tastatur wäre solange noch im Text);
       der Nachgang unten bleibt für Aufrufer, die den Fokus gleich nach dem Öffnen noch einmal verschieben (z. B. ein Menü, das zugeht). */
    if (erstes) { try { erstes.focus(); } catch (e) { /* egal */ } }
    if (erstes) setTimeout(function () { if (schleier.contains(document.activeElement) && document.activeElement !== erstes) return; erstes.focus(); if (erstes.select && erstes.type !== 'checkbox' && erstes.tagName === 'INPUT') erstes.select(); }, 0);
    if (def.eingabe) startWerte = felderIn(dlg).map(function (f) { return [f, feldWert(f)]; });
    appSperren();   // erst jetzt: der Fokus steht schon im Dialog
    return api;
  };
  ui.dialogOffen = function () { return offen.length > 0; };
  document.addEventListener('keydown', function (e) {   // Esc schliesst den obersten Dialog, auch wenn der Fokus anderswo steht
    if (e.key === 'Escape' && offen.length && !e.defaultPrevented) { e.preventDefault(); var o = offen[offen.length - 1]; if (o.wegWunsch) o.wegWunsch(); else o.schliessen(); }
  });
  /* Rückfrage statt confirm() */
  ui.frage = function (titel, text, jaText, jaArt) {
    return new Promise(function (ok) {
      var entschieden = false;
      ui.dialog({
        titel: titel, breite: 440, inhalt: el('p', { text: text }),
        knoepfe: [
          { text: 'Abbrechen', art: 'ghost' },
          { text: jaText || 'Weiter', art: jaArt || 'haupt', aktion: function () { entschieden = true; ok(true); } }
        ],
        beimSchliessen: function () { if (!entschieden) ok(false); }
      });
    });
  };
  /* Eingabe statt prompt() */
  ui.eingabe = function (titel, label, wert, jaText) {
    return new Promise(function (ok) {
      var entschieden = false;
      var feld = el('input', { class: 'lw-eingabe', type: 'text', value: wert || '' });
      ui.dialog({
        titel: titel, breite: 440,
        inhalt: el('label', { class: 'lw-feld' }, [el('span', { text: label }), feld]),
        knoepfe: [
          { text: 'Abbrechen', art: 'ghost' },
          { text: jaText || 'Übernehmen', art: 'haupt', aktion: function () {
            if (!feld.value.trim()) { feld.focus(); return false; }
            entschieden = true; ok(feld.value.trim());
          } }
        ],
        beimSchliessen: function () { if (!entschieden) ok(null); }
      });
    });
  };

  /* ---------- Menü ---------- */
  var menuOffen = null;
  var menuAusloeser = null;
  var menuKnopf = null;   // der Knopf, der das Menü geöffnet hat (trägt aria-expanded)
  /* zurueck = true: Der Fokus geht an den Knopf zurück, der das Menü geöffnet hat (nur wenn der Fokus im Menü war).
     Das Menü geht weich zu: Es heisst sofort .lw-menu--geht statt .lw-menu (alle «Ist ein Menü offen?»-Abfragen stimmen gleich),
     ist für Tastatur und Vorlesehilfen weg und wird nach der kurzen Ausblendung entfernt. Im ruhigen Modus sofort. */
  ui.menuZu = function (zurueck) {
    if (!menuOffen) return;
    var m = menuOffen, drin = m.contains(document.activeElement), a = menuAusloeser, k = menuKnopf;
    menuOffen = null; menuAusloeser = null; menuKnopf = null;
    if (k) k.setAttribute('aria-expanded', 'false');
    if (ruhig()) m.remove();
    else {
      m.classList.remove('lw-menu'); m.classList.add('lw-menu--geht');
      m.setAttribute('aria-hidden', 'true'); m.setAttribute('inert', '');
      setTimeout(function () { m.remove(); }, 200);
    }
    if (zurueck && drin && a && document.body.contains(a) && a.focus) a.focus();
  };
  /* opt (frei): { titel } = Name des Menüs für Vorlesehilfen; sonst der Name des Auslösers */
  ui.menu = function (x, y, eintraege, opt) {
    opt = opt || {};
    eintraege = Array.isArray(eintraege) ? eintraege : [];
    ui.menuZu();
    var vorher = document.activeElement;
    if (vorher && vorher.closest && vorher.closest('.lw-menu--geht')) vorher = null;   // der Fokus stand im Menü, das eben zuging
    var lage = document.getElementById('lw-menues') || document.body;
    var knopf = vorher && vorher.tagName === 'BUTTON' && !vorher.closest('.lw-menu') ? vorher : null;
    var name = opt.titel || (knopf ? (knopf.getAttribute('aria-label') || knopf.getAttribute('data-tipp') || knopf.textContent || '').replace(/\s+/g, ' ').trim() : '') || 'Menü';
    var m = el('div', { class: 'lw-menu lw-glas lw-glas--vorn', role: 'menu', 'aria-label': name });   // Glas vorne; öffnet weich (CSS, steht bei «Bewegung reduzieren» still)
    eintraege.forEach(function (e) {
      if (!e) return;
      if (e === 'trenner') { m.appendChild(el('div', { class: 'lw-menu-trenner', role: 'separator' })); return; }
      var b = el('button', { type: 'button', class: 'lw-menu-eintrag', role: 'menuitem' },
        [el('span', { text: e.text }), e.kuerzel ? el('kbd', { text: e.kuerzel }) : null]);
      if (e.gesperrt) { b.setAttribute('aria-disabled', 'true'); b.title = e.gesperrt === true ? '' : e.gesperrt; if (typeof e.gesperrt === 'string' && e.gesperrt) b.setAttribute('aria-description', e.gesperrt); }
      b.addEventListener('click', function () {
        if (e.gesperrt) { if (typeof e.gesperrt === 'string') ui.toast(e.gesperrt, 'hinweis'); return; }
        ui.menuZu(true); if (typeof e.aktion === 'function') e.aktion();
      });
      m.appendChild(b);
    });
    m.style.left = '0px'; m.style.top = '0px';
    lage.appendChild(m);
    var r = m.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
    m.addEventListener('keydown', function (ev) {
      var alle = Array.prototype.slice.call(m.querySelectorAll('.lw-menu-eintrag'));
      var i = alle.indexOf(document.activeElement);
      if (!alle.length) { if (ev.key === 'Escape' || ev.key === 'Tab') ui.menuZu(true); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); alle[(i + 1) % alle.length].focus(); }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); alle[(i - 1 + alle.length) % alle.length].focus(); }
      if (ev.key === 'Home') { ev.preventDefault(); alle[0].focus(); }
      if (ev.key === 'End') { ev.preventDefault(); alle[alle.length - 1].focus(); }
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); ui.menuZu(true); }
      if (ev.key === 'Tab') { ui.menuZu(true); } // Tab schliesst; der Fokus geht vom Auslöser aus weiter
    });
    menuOffen = m;
    /* Kommt das Menü von einem Knopf (Tastatur oder Klick), geht der Fokus auf den ersten Eintrag.
       Steht der Fokus im Text, bleibt er dort, damit die Auswahl hält; Pfeil unten holt ihn ins Menü. */
    menuAusloeser = vorher && vorher !== document.body ? vorher : null;
    if (knopf) {   // der Auslöser sagt Vorlesehilfen, dass er ein Menü öffnet und dass es offen ist
      if (!knopf.hasAttribute('aria-haspopup')) knopf.setAttribute('aria-haspopup', 'menu');
      knopf.setAttribute('aria-expanded', 'true');
      menuKnopf = knopf;
      var erster = m.querySelector('.lw-menu-eintrag'); if (erster) erster.focus();
    }
    return m;
  };
  document.addEventListener('mousedown', function (e) { if (menuOffen && !menuOffen.contains(e.target)) ui.menuZu(); }, true);
  /* Tastatur: Esc schliesst ein offenes Menü immer; Pfeil unten/oben holt den Fokus ins Menü (die Auswahl im Text bleibt bis dahin) */
  document.addEventListener('keydown', function (e) {
    if (!menuOffen || menuOffen.contains(e.target)) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ui.menuZu(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var alle = menuOffen.querySelectorAll('.lw-menu-eintrag');
      if (alle.length) { e.preventDefault(); e.stopPropagation(); alle[e.key === 'ArrowDown' ? 0 : alle.length - 1].focus(); }
    }
  }, true);
  window.addEventListener('blur', function () { ui.menuZu(); });
  window.addEventListener('resize', function () { ui.menuZu(); });
})();

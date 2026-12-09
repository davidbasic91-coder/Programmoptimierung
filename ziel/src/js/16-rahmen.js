/* == 16-rahmen.js: Ansichten, obere Leiste, Bibliothek, automatisches Speichern, Statuszeile, Tastenkürzel. Besitzer: Paket Kopf (Glas-Umbau) == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, A = LW.ablage, el = LW.ui.el, ui = LW.ui;
  /* «funktionen» ist das Funktionsverzeichnis: nicht mehr in der Schiene, erreichbar über das Hilfe-Menü und ⌘K (A14) */
  var ANSICHTEN = ['bibliothek', 'editor', 'funktionen', 'export'];
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  function kuerzelK() { return MAC ? '⌘K' : 'Strg+K'; }
  /* Fehler ohne technischen Rohtext (Wörterliste): ui.fehler und LW.fehlerText baut Paket «kern»; ohne sie ein einfacher Satz */
  function meldeFehler(was, e, opt) {
    if (typeof ui.fehler === 'function') return ui.fehler(was, e, opt);
    console.error(was, e);
    return ui.toast(typeof LW.fehlerText === 'function' ? LW.fehlerText(e, was) : was + '. Versuch es noch einmal.', 'fehler', opt);
  }

  /* ---------- Ansichten ---------- */
  LW.zeigeAnsicht = function (name) {
    if (ANSICHTEN.indexOf(name) < 0) return false;
    if ((name === 'editor' || name === 'export') && !LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument oder lege ein neues an.', 'hinweis'); name = 'bibliothek'; }
    var vorher = LW.zustand.ansicht;
    LW.zustand.ansicht = name;
    ANSICHTEN.forEach(function (a) { var s = document.getElementById('ansicht-' + a); if (s) s.hidden = a !== name; });
    document.body.setAttribute('data-ansicht', name);
    Array.prototype.forEach.call(document.querySelectorAll('#lw-schiene [data-ansicht]'), function (b) {
      if (b.getAttribute('data-ansicht') === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    zeichneSchiene();
    zeichneKopf();
    LW.melde('ansicht', name);
    if (vorher !== name) { herein(name); planeFokus(name); }
    return true;
  };
  /* A15: «Editor» und «Export» in der Schiene sind ohne offenes Dokument gesperrt; der Grund steht im Namensschild */
  function zeichneSchiene() {
    var ohne = !LW.zustand.doc;
    Array.prototype.forEach.call(document.querySelectorAll('#lw-schiene [data-ansicht="editor"], #lw-schiene [data-ansicht="export"]'), function (b) {
      if (ohne) {
        b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-description', 'Öffne zuerst ein Dokument');
        b.setAttribute('data-tipp', 'Öffne zuerst ein Dokument'); b.setAttribute('data-tipp-lage', 'rechts');
      } else ['aria-disabled', 'aria-description', 'data-tipp', 'data-tipp-lage'].forEach(function (x) { b.removeAttribute(x); });
    });
  }
  /* D1: Die neue Ansicht blendet weich ein (Technik wie im Band). Bibliothek und Export blenden schon selbst ein (41-bibliothek-plus, 17-panel).
     Im Editor nur die Dokumentfläche und nur mit Deckkraft: das Glas und die Seitenbereiche bleiben ruhig stehen. */
  function herein(name) {
    if (LW.glas && LW.glas.ruhig && LW.glas.ruhig()) return;
    var z = name === 'editor' ? document.querySelector('#ansicht-editor .lw-ed-mitte') : name === 'funktionen' ? document.getElementById('ansicht-funktionen') : null;
    if (!z) return;
    z.classList.remove('lw-herein', 'lw-herein--sanft'); void z.offsetWidth;
    z.classList.add('lw-herein'); if (name === 'editor') z.classList.add('lw-herein--sanft');
    z.addEventListener('animationend', function fertig(e) { if (e.target !== z) return; z.classList.remove('lw-herein', 'lw-herein--sanft'); z.removeEventListener('animationend', fertig); });
  }
  /* C4, C5: Hauptfläche einer Ansicht: im Editor die Arbeitsfläche, sonst die Überschrift (h1) oder die Ansicht selbst; alle mit tabindex=-1 */
  function fokusZiel(name) {
    if (name === 'editor') return document.getElementById('lw-arbeitsflaeche');
    var s = document.getElementById('ansicht-' + name); if (!s) return null;
    var h = s.querySelector('h1');
    if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); return h; }
    if (!s.hasAttribute('tabindex')) s.setAttribute('tabindex', '-1');
    return s;
  }
  function fokussiere(z) { if (z && z.focus) { try { z.focus({ preventScroll: true }); } catch (e) { z.focus(); } } }
  /* Nach dem Wechsel: Steht der Fokus nirgends mehr (auf body oder in der eben versteckten Ansicht), kommt er auf die Hauptfläche.
     Wer in der Schiene oder im Pfad weiterklickt, behält den Fokus dort. Die Bibliothek zeichnet später: dann noch einmal auf ihre Überschrift. */
  var fokusWartet = null;
  function fokusVerloren() {
    var a = document.activeElement;
    return !a || a === document.body || a === document.documentElement || !a.getClientRects().length;
  }
  function planeFokus(name) {
    fokusWartet = null;
    requestAnimationFrame(function () {
      if (LW.zustand.ansicht !== name || !fokusVerloren()) return;
      var z = fokusZiel(name); fokussiere(z);
      if (name === 'bibliothek' && z && z.tagName !== 'H1') fokusWartet = z;
    });
  }
  function fokusNachBibliothek() {
    var war = fokusWartet; fokusWartet = null;
    if (!war || LW.zustand.ansicht !== 'bibliothek' || (document.activeElement !== war && !fokusVerloren())) return;
    fokussiere(fokusZiel('bibliothek'));
  }
  /* Obere Leiste: links der Pfad, Mitte der Umschalter (steht im Gerüst), rechts Werkzeug («Claude-Hilfen», «?») und die Aktion der Ansicht. */
  function trenner() { return el('span', { class: 'lw-pfad-trenner', 'aria-hidden': 'true', text: '›' }); }
  function seitenWort() {
    var doc = LW.zustand.doc; if (!doc) return '';
    var nr = LW.seitenNr(LW.zustand.seitenId) + 1;
    return (doc.art === 'praesentation' ? 'Folie ' : 'Seite ') + (nr > 0 ? nr : 'wird berechnet');   // A6
  }
  /* P1 (BUG-25/PERF-05): Stand, zu dem der Pfad zuletzt gezeichnet wurde. Ändert sich nur der Inhalt (Tippen), bleibt der Pfad stehen
     (und mit ihm der Fokus); nur die Seitenzahl folgt (zeichnePfadSeite). */
  var pfadSig = null;
  function pfadStand() { var d = LW.zustand.doc; return [LW.zustand.ansicht, d ? d.id : '', d ? d.titel : '', d ? d.art : ''].join('\u0001'); }
  function zeichnePfad() {
    var pfad = document.getElementById('lw-pfad'); if (!pfad) return;
    var a = LW.zustand.ansicht, doc = LW.zustand.doc;
    pfadSig = pfadStand();
    var hatte = document.activeElement && pfad.contains(document.activeElement) ? document.activeElement.getAttribute('data-pfad') : null;
    pfad.textContent = '';
    var namen = { bibliothek: 'Bibliothek', editor: 'Editor', funktionen: 'Funktionsverzeichnis', export: 'Export' };
    if (a === 'bibliothek') pfad.appendChild(el('b', { text: namen[a], 'aria-current': 'page' }));
    else if (a === 'funktionen') {   // M21: ohne Schiene braucht das Funktionsverzeichnis einen sichtbaren Rückweg
      pfad.appendChild(el('button', { type: 'button', text: 'Bibliothek', data: { pfad: 'bibliothek' }, on: { click: function () { LW.zeigeAnsicht('bibliothek'); } } }));
      pfad.appendChild(trenner());
      pfad.appendChild(el('b', { text: namen[a], 'aria-current': 'page' }));
    } else {
      pfad.appendChild(el('button', { type: 'button', text: 'Bibliothek', data: { pfad: 'bibliothek' }, on: { click: function () { LW.zeigeAnsicht('bibliothek'); } } }));
      pfad.appendChild(trenner());
      if (a === 'export') {
        pfad.appendChild(el('button', { type: 'button', class: 'lw-pfad-titel', text: doc ? doc.titel : '', data: { pfad: 'titel' }, on: { click: function () { LW.zeigeAnsicht('editor'); } } }));
        pfad.appendChild(trenner());
        pfad.appendChild(el('b', { text: namen.export, 'aria-current': 'page' }));
      } else {
        pfad.appendChild(dokumentKnopf(doc));
        pfad.appendChild(trenner());
        pfad.appendChild(el('b', { text: seitenWort(), 'aria-current': 'page', id: 'lw-pfad-seite' }));
      }
    }
    if (hatte) { var wieder = pfad.querySelector('[data-pfad="' + hatte + '"]'); if (wieder) wieder.focus(); }
    document.title = (doc && a !== 'bibliothek' && a !== 'funktionen' ? doc.titel + ' · ' : '') + 'Lernwerkzeug';
    var h1 = document.getElementById('lw-editor-titel');   // C13: die (versteckte) Hauptüberschrift des Editors ist der Dokumenttitel
    if (h1) h1.textContent = doc ? doc.titel : 'Editor';
  }
  /* A8: Im Editor ist der Dokumenttitel ein Knopf mit dem Menü «Dokument» */
  function dokumentKnopf(doc) {
    var titel = doc ? doc.titel : '';
    var b = el('button', { type: 'button', class: 'lw-pfad-titel lw-pfad-dokument', id: 'lw-pfad-titel', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      'aria-label': 'Dokument «' + titel + '»', data: { pfad: 'titel' } }, [el('span', { text: titel }), ui.sym('runter')]);
    b.addEventListener('click', function () { dokumentMenu(b); });
    return b;
  }
  function dokumentMenu(knopf) {
    var doc = LW.zustand.doc; if (!doc) return;
    /* die vorhandenen Befehle; gesperrt mit ihrem eigenen Grund */
    function befehl(text, id) {
      if (!LW.befehle[id]) return null;
      var a = LW.befehlAktiv(id);
      return { text: text, gesperrt: a === true ? false : (typeof a === 'string' ? a : 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(id); } };
    }
    var r = knopf.getBoundingClientRect();
    var korb = befehl('In den Papierkorb', 'dokument.papierkorb');
    var m = ui.menu(r.left, r.bottom + 4, [
      { text: 'Umbenennen …', gesperrt: LW.gesperrt() || false, aktion: function () { benenneUm({ id: doc.id, titel: doc.titel }); } },
      befehl('Kopie für neue Klasse …', 'dokument.klassenkopie'),
      befehl('Lernsituation setzen …', 'dokument.lernsituation'),
      befehl('Sichern und Fassungen …', 'fassungen.zeigen'),
      korb ? 'trenner' : null, korb
    ]);
    alsOffenMarkieren(knopf, m);
  }
  /* solange das Menü offen ist, trägt der Auslöser aria-expanded (und sein Namensschild schweigt) */
  function alsOffenMarkieren(knopf, m) {
    if (!m || !window.MutationObserver) return;
    knopf.setAttribute('aria-expanded', 'true'); knopf.lwMenu = m;
    /* Das Menü geht weich zu (02-ui.js, bleibt noch 200 ms im Gerüst): Ist inzwischen ein neues Menü desselben Knopfs offen, bleibt aria-expanded */
    var mo = new MutationObserver(function () { if (!m.isConnected) { mo.disconnect(); if (knopf.lwMenu === m) { knopf.lwMenu = null; knopf.setAttribute('aria-expanded', 'false'); } } });
    mo.observe(m.parentNode, { childList: true });
  }
  /* die Seitenzahl im Pfad folgt der aktuellen Seite */
  function zeichnePfadSeite() {
    var s = document.getElementById('lw-pfad-seite'); if (!s) return;
    var t = seitenWort(); if (s.textContent !== t) s.textContent = t;
  }
  /* «Befehle suchen» (A3), «Claude-Hilfen» (nur wenn es den Befehl gibt) und der runde Hilfe-Knopf; bleiben stehen, damit der Fokus hält */
  function zeichneWerkzeug() {
    var w = document.getElementById('lw-kopf-werkzeug'); if (!w) return;
    var c = document.getElementById('lw-kopf-claude'), h = document.getElementById('lw-kopf-hilfe'), s = document.getElementById('lw-kopf-suche');
    if (!h) {
      h = el('button', { type: 'button', class: 'lw-symbolknopf', id: 'lw-kopf-hilfe', 'aria-label': 'Hilfe und Optionen', 'aria-haspopup': 'menu', data: { tipp: 'Hilfe und Optionen' }, text: '?', on: { click: function () { hilfeMenu(h); } } });
      w.appendChild(h);
    }
    /* sieht aus wie ein Suchfeld, öffnet das Befehlsfeld; im schmalen Fenster nur das Symbol (11-kopf.css) */
    if (!s) {
      s = el('button', { type: 'button', class: 'lw-licht', id: 'lw-kopf-suche', 'aria-label': 'Befehle suchen', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': MAC ? 'Meta+K' : 'Control+K',
        data: { tipp: 'Befehle suchen (' + kuerzelK() + ')' }, on: { click: function () { LW.fuehreAus('befehlsfeld'); } } },
        [ui.sym('suche'), el('span', { text: 'Befehle suchen' }), el('kbd', { 'aria-hidden': 'true', text: kuerzelK() })]);
      w.insertBefore(s, w.firstChild);
    }
    /* Davids Entscheid 28.11.2026 (ersetzt E4): Knopf «Claude-Hilfen» wieder im Kopf, links vom «?». Er öffnet den Reiter «Claude-Hilfen»
       der rechten Leiste (Befehl hilfe.fenster, 92-hilfe.js); ohne den Befehl kein Knopf. */
    if (!LW.befehle['hilfe.fenster']) { if (c) c.remove(); }
    else if (!c) {
      c = el('button', { type: 'button', class: 'lw-symbolknopf', id: 'lw-kopf-claude', 'aria-label': 'Claude-Hilfen', data: { tipp: 'Claude-Hilfen' },
        on: { click: function () { LW.fuehreAus('hilfe.fenster'); } } }, [ui.sym('funken')]);
      w.insertBefore(c, h);
    }
  }
  function zeichneKopf() {
    var akt = document.getElementById('lw-kopf-aktion'), modus = document.getElementById('lw-modus');
    var a = LW.zustand.ansicht;
    zeichnePfad();
    zeichneWerkzeug();
    modus.hidden = a !== 'editor';
    akt.textContent = '';
    /* M21: Rückweg ins offene Dokument (früher Knopf «Editor» der Schiene) */
    if ((a === 'bibliothek' || a === 'funktionen') && LW.zustand.doc) {
      var t0 = LW.zustand.doc.titel || 'Dokument', kurz0 = t0.length > 28 ? t0.slice(0, 27) + '…' : t0;
      var zk = ui.knopf('Zurück zu «' + kurz0 + '»', 'ghost', function () { LW.zeigeAnsicht('editor'); }, 'pfeil-links'); zk.id = 'lw-kopf-zurueck';
      zk.setAttribute('aria-label', 'Zurück zum offenen Dokument «' + t0 + '»'); if (kurz0 !== t0) zk.setAttribute('data-tipp', t0);
      akt.appendChild(zk);
    }
    if (a === 'bibliothek') { var neuK = ui.knopf('Neues Dokument', 'ghost', function () { LW.fuehreAus('dokument.neu'); }, 'plus'); neuK.id = 'lw-neu-kopf'; akt.appendChild(neuK); }
    if (a === 'bibliothek') {
      /* U1c (UX-02b, IDEE-03): ein Knopf ohne Menü; die Art erkennt LW.importDatei an der Endung. Die vier Einzelbefehle bleiben über ⌘K. */
      var ueb = ui.knopf('Datei übernehmen', 'ghost', function () {
        var eingabe = el('input', { type: 'file', accept: IMPORT_ENDUNGEN, multiple: 'multiple' });
        eingabe.addEventListener('change', function () { LW.importDatei(eingabe.files, { ausWaehler: true }); });
        eingabe.click();
      }, 'upload');
      ueb.id = 'lw-uebernehmen';
      ueb.setAttribute('data-tipp', 'Word, PowerPoint, HTML, PDF oder Projektdatei. Du kannst Dateien auch auf die Bibliothek ziehen.');
      akt.appendChild(ueb);
      if (LW.befehle['pdfwerkstatt.zeigen']) { var pw = ui.knopf('PDF-Werkstatt', 'ghost', function () { LW.fuehreAus('pdfwerkstatt.zeigen'); }, 'pdf'); pw.id = 'lw-pdfwerkstatt-kopf'; akt.appendChild(pw); }
    }
    /* Vorlesen ist auch im Modus «Lernende» erreichbar (dort ist das Band weg); sichtbar nur dort, siehe 10-rahmen.css */
    if (a === 'editor' && LW.befehle['vorlesen.zeigen']) { var vk = ui.knopf('Vorlesen', 'ghost', function () { LW.fuehreAus('vorlesen.zeigen'); }); vk.id = 'lw-vorlesen-kopf'; akt.appendChild(vk); }
    /* der eine Hauptknopf des Editors: öffnet die Ansicht «Export», wie Schiene, ⇧⌘E und ⌘K (A12) */
    if (a === 'editor') { var pk = ui.knopf('Exportieren', 'haupt', function () { LW.zeigeAnsicht('export'); }); pk.id = 'lw-kopf-export'; akt.appendChild(pk); }
  }
  LW.setzeModus = function (m) {
    if (m !== 'bearbeiten' && m !== 'lernende') return;
    if (LW.zustand.modus === m) return;
    E.syncAusDom();
    LW.zustand.modus = m;
    document.body.setAttribute('data-modus', m);
    Array.prototype.forEach.call(document.querySelectorAll('#lw-modus [data-modus]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-modus') === m ? 'true' : 'false'); });
    LW.melde('modus', m);
  };

  /* ---------- Dokument öffnen, anlegen, schliessen ---------- */
  function setzeDoc(doc) {
    speicherFehlerVorbei();   // die Meldung (B4, Konflikt, «bleibt offen») gehört zum Dokument, das jetzt geht
    if (doc && LW.htmlDossier && LW.htmlDossier.offen()) LW.htmlDossier.wegnehmen();   // ein normales Dokument nimmt die Original-Ansicht weg (sofort, ohne Ansichtswechsel)
    LW.zustand.doc = doc;
    LW.zustand.seitenId = doc && doc.seiten.length ? doc.seiten[0].id : null;
    LW.verlaufLeeren();
    ungespeichert = false; letzteFassung = Date.now(); aenderungenSeitFassung = 0;
    LW.melde('doc-geladen', doc);
    setzeSpeicher(doc ? 'gespeichert' : 'leer');
    if (doc && doc.nurLesen) ui.toast('Dieses Dokument stammt aus einer neueren Ausgabe des Werkzeugs. Es wird nur angezeigt, nicht gespeichert.', 'hinweis');
  }
  /* Vor einem Wechsel: speichern, bis nichts Ungespeichertes mehr da ist (auch was während des Speicherns dazukam). false = ging nicht. */
  /* M1 (28.11.2026, Prüfung PR #2): Ein offenes HTML-Dossier (35-htmldossier.js) wurde beim Wechsel ohne Speichern weggenommen
     (setzeDoc → wegnehmen). Jetzt wird es zuerst gesichert; geht das nicht, bleibt es offen. Die Meldung dazu kommt von D.speichern. */
  var dossierNichtGespeichert = false;
  function allesGespeichert() {
    var hd = LW.htmlDossier && LW.htmlDossier.sichern ? LW.htmlDossier.sichern() : Promise.resolve(true);
    return hd.then(function (ok0) {
      if (ok0 === false) { dossierNichtGespeichert = true; return false; }
      return dokumentGespeichert();
    });
  }
  function dokumentGespeichert() {
    return jetztSpeichern(false, false, true).then(function (ok) {   // M2: stumm, die Meldung kommt einmal von bleibtOffen
      var doc = LW.zustand.doc;
      if (!ok) return false;
      if (!doc || doc.nurLesen) return true;
      E.syncAusDom();
      return ungespeichert || speichertGerade ? allesGespeichert() : true;
    });
  }
  /* Ging das Speichern nicht, bleibt das offene Dokument, wie es ist. Die Meldung ersetzt die Speicher-Fehlermeldung (B4), es steht nur eine da. */
  var offenerWechsel = null;   // M3: { nochmal, knopfText } des Wechsels, der am Speichern scheiterte
  function meldungWeg() {   // M8: lwWeg gibt den Fokus zurück (02-ui.js), .remove() nicht
    if (!fehlerMeldung || !fehlerMeldung.isConnected) return;
    if (fehlerMeldung.lwWeg) fehlerMeldung.lwWeg(true); else fehlerMeldung.remove();
  }
  function bleibtOffen(nochmal, knopfText) {
    if (dossierNichtGespeichert) { dossierNichtGespeichert = false; return null; }   // M1: das Dossier bleibt offen, seine Meldung steht schon (D.speichern)
    offenerWechsel = { nochmal: nochmal, knopfText: knopfText };
    meldungWeg();
    fehlerPhase = true;
    var satz = 'Das Dokument bleibt offen, weil es sich nicht speichern liess. Deine Änderungen sind noch da';
    if (LW.zustand.speicher === 'konflikt') fehlerMeldung = ui.toast(satz + '. Es wurde in einem anderen Fenster geändert: Wähle «Lösen».', 'fehler', { knoepfe: [{ text: 'Lösen', aktion: konfliktDialog }] });
    else {   // mit Grund und Rat (LW.fehlerText); der Knopf wiederholt den Wechsel, darum nicht «Erneut versuchen» wie in der Statuszeile
      var knopf = [{ text: knopfText, aktion: nochmal }];
      fehlerMeldung = typeof ui.fehler === 'function' ? ui.fehler(satz, letzterSpeicherFehler, { knoepfe: knopf })
        : ui.toast(satz + '. Versuch es noch einmal.', 'fehler', { knoepfe: knopf });
    }
    return null;
  }
  /* opt.andererStand (M4): nur der Konfliktdialog «Anderen Stand laden» lädt das offene Dokument neu, ohne es vorher zu speichern */
  LW.oeffne = function (id, opt) {
    function nochmal() { LW.oeffne(id); }
    offenerWechsel = null;   // ein neuer Wechsel ersetzt den gemerkten (M3)
    return allesGespeichert().then(function (ok) { if (!ok) { var e = new Error('nicht gespeichert'); e.nichtGespeichert = true; throw e; } return A.laden(id); }).then(function (doc) {
      if (doc && doc.art === 'htmldossier' && LW.htmlDossier) { A.merke('zuletzt', id); return LW.htmlDossier.zeige(doc); }   // Original 1:1 (35-htmldossier.js)
      /* während des Ladens geändert: erst das sichern. Nicht beim selben Dokument («Anderen Stand laden»): das Laden hat dessen Stand übernommen, Speichern überschriebe ihn */
      /* M4: Die Ausnahme gilt nur für «Anderen Stand laden». Öffnet jemand das schon offene Dokument erneut (Bibliothek, Beamer) und wurde
         während des Ladens daran geändert, ist der Stand im Speicher der neuste: er wird gesichert und bleibt (statt des älteren geladenen). */
      var selbes = LW.zustand.doc && LW.zustand.doc.id === id, anders = !!(opt && opt.andererStand);
      var behalte = selbes && !anders && (ungespeichert || !!speichertGerade);
      return (selbes && anders ? Promise.resolve(true) : allesGespeichert()).then(function (ok) {
        if (!ok) return bleibtOffen(nochmal, 'Öffnen');
        var neuDoc = behalte ? LW.zustand.doc : doc;
        setzeDoc(neuDoc); LW.setzeModus('bearbeiten'); LW.zeigeAnsicht('editor');
        A.merke('zuletzt', id);
        return neuDoc;
      });
    }, function (e) { if (e && e.nichtGespeichert) return bleibtOffen(nochmal, 'Öffnen'); meldeFehler('Das Dokument liess sich nicht öffnen', e); zeichneBibliothek(); return null; })
      .catch(function (e) { meldeFehler('Das Dokument liess sich nicht öffnen', e); return null; });   // M6: Fehler im Erfolgszweig (wie LW.neu)
  };
  LW.neu = function (titel, art, paketId) {
    function nochmal() { LW.neu(titel, art, paketId); }
    offenerWechsel = null;   // M3
    return allesGespeichert().then(function (ok) {
      if (!ok) return bleibtOffen(nochmal, 'Anlegen');
      var doc = LW.neuesDokument(titel, art, { ohneVorlage: !paketId });   // A10: nur «Ohne Vorlage» bekommt die lesbare Zeilenlänge (06-modell.js, Opus A)
      /* Runde 3: mit einer Vorlage aus «Vorlagen und Designsysteme» (68b-vorlagenpakete.js); ein neues Dokument übernimmt auch die Seitenränder */
      var paket = paketId && LW.vorlagenpakete && LW.vorlagenpakete.finde ? LW.vorlagenpakete.finde(paketId) : null;
      if (paket && paket.fuer === doc.art) LW.vorlagenpakete.aufDoc(doc, paket, { raender: true });
      /* K-12a (Entscheid David): Platzhalter neuer Folien mit «Text verkleinern», auch auf der ersten Folie einer neuen Präsentation */
      if (doc.art === 'praesentation' && LW.autofit && LW.autofit.neueFolie) doc.seiten.forEach(function (s) { LW.autofit.neueFolie(s, doc); });
      /* E5 (Entscheid David): Neue Dokumente haben den Textfluss an. Präsentationen und Lernpfade nicht. Ausschalten: Befehl «Textfluss ausschalten». */
      if (doc.art === 'dokument' && !doc.lernpfad && LW.story && LW.story.hauptstoryBilden) {
        try { LW.story.hauptstoryBilden(doc); } catch (e) { console.error('Textfluss beim Anlegen', e); }
      }
      return A.speichern(doc).then(allesGespeichert).then(function (ok2) {
        /* während des Anlegens geändert und nicht speicherbar: das neue, leere Dokument nicht in der Bibliothek liegen lassen */
        if (!ok2) {
          var weg = true;
          return A.loeschen(doc.id).catch(function (e) { weg = false; console.error('Neues Dokument wegräumen', e); }).then(function () {
            /* M5: blieb das leere Dokument liegen, öffnet der Knopf dieses, statt ein weiteres anzulegen */
            return weg ? bleibtOffen(nochmal, 'Anlegen') : bleibtOffen(function () { LW.oeffne(doc.id); }, 'Öffnen');
          });
        }
        setzeDoc(doc); LW.setzeModus('bearbeiten'); LW.zeigeAnsicht('editor');
        A.merke('zuletzt', doc.id);
        var r = document.querySelector('#lw-seiten .lw-rahmen[contenteditable]'); if (r) r.focus();
        return doc;
      });
    }).catch(function (e) { meldeFehler('Das Dokument liess sich nicht anlegen', e); return null; });
  };
  /* ersetzt den Inhalt des offenen Dokuments (Fassung wiederherstellen, Projektdatei laden); rückgängig machbar */
  LW.ersetzeInhalt = function (titel, quelle, behalte) {
    return LW.aendern(titel, function (doc) {
      var id = doc.id, erstellt = doc.erstellt, vorher = {};
      (behalte || []).forEach(function (k) { if (doc[k] !== undefined) vorher[k] = doc[k]; });
      Object.keys(doc).forEach(function (k) { delete doc[k]; });
      var neu = JSON.parse(JSON.stringify(quelle));
      Object.keys(neu).forEach(function (k) { doc[k] = neu[k]; });
      doc.id = id; doc.erstellt = erstellt; delete doc.nurLesen;
      Object.keys(vorher).forEach(function (k) { if (doc[k] === undefined) doc[k] = vorher[k]; }); /* Angaben, die nicht zur Fassung gehören (Klasse, Lernsituation), bleiben */
    });
  };
  LW.befehl('dokument.neu', { titel: 'Neues Dokument', ausfuehren: function () {
    var name = el('input', { class: 'lw-eingabe', type: 'text', value: '', placeholder: 'z. B. Arbeitsblatt Hygiene', id: 'lw-neu-titel' });
    var art = 'dokument';
    var seg = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Art' });
    /* UX-11 (U1c): «Lernpfad-Dossier» ist hier weg; ein Dossier kommt über «Datei übernehmen» oder durch Ziehen auf die Bibliothek. */
    var arten = [['dokument', 'Dokument (A4)'], ['praesentation', 'Präsentation (16:9)']];
    arten.forEach(function (x) {
      var b = el('button', { type: 'button', text: x[1], 'aria-pressed': x[0] === art ? 'true' : 'false', data: { art: x[0] } });
      b.addEventListener('click', function () { art = x[0]; Array.prototype.forEach.call(seg.children, function (k) { k.setAttribute('aria-pressed', k === b ? 'true' : 'false'); }); });
      seg.appendChild(b);
    });
    /* Runde 3: Zeile «Vorlage» (Vorgabe «Ohne Vorlage» wie bisher). Die Liste zeigt nur Vorlagen, die zur gewählten Art passen. */
    var VP = LW.vorlagenpakete, paketId = '', vorlageZeile = null, titelFeld = null;
    var vorlageSel = el('select', { class: 'lw-auswahl', id: 'lw-neu-vorlage', 'aria-label': 'Vorlage' });
    function fuelleVorlagen() {
      vorlageSel.textContent = '';
      vorlageSel.appendChild(el('option', { value: '', text: 'Ohne Vorlage' }));
      var liste = VP && VP.liste ? VP.liste().filter(function (p) { return p.fuer === art; }) : [];
      if (!liste.some(function (p) { return p.id === paketId; })) paketId = '';
      /* B11: nach Herkunft gruppiert (optgroup); die Herkunft steht nicht mehr im Text jedes Eintrags */
      var gruppen = [['original', 'Original'], ['aehnlich', 'Ähnlich'], ['kontrast', 'Kontrastierend']], gz = {};
      liste.forEach(function (p) {
        var h = gruppen.some(function (g) { return g[0] === p.herkunft; }) ? p.herkunft : '';
        var o = el('option', { value: p.id, text: p.name + (p.zusatz ? ' (' + p.zusatz + ')' : '') }); if (p.id === paketId) o.selected = true;
        if (!h) { vorlageSel.appendChild(o); return; }
        if (!gz[h]) gz[h] = el('optgroup', { label: gruppen.filter(function (g) { return g[0] === h; })[0][1] });
        gz[h].appendChild(o);
      });
      gruppen.forEach(function (g) { if (gz[g[0]]) vorlageSel.appendChild(gz[g[0]]); });
    }
    vorlageSel.addEventListener('change', function () { paketId = vorlageSel.value; });
    Array.prototype.forEach.call(seg.children, function (k) { k.addEventListener('click', fuelleVorlagen); });
    var mitBild = VP && VP.waehlen ? ui.knopf('Mit Vorschau wählen …', 'ghost', function () {
      VP.waehlen(art, paketId || null).then(function (p) { if (p === undefined) return; paketId = p ? p.id : ''; fuelleVorlagen(); vorlageSel.focus(); });
    }) : null;
    if (mitBild) mitBild.setAttribute('data-knopf', 'vorlage-vorschau');
    vorlageZeile = el('div', { class: 'lw-feld' }, [el('label', { for: 'lw-neu-vorlage', text: 'Vorlage' }), el('div', { class: 'lw-neu-vorlage-reihe', style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [vorlageSel, mitBild])]);
    fuelleVorlagen();
    titelFeld = el('label', { class: 'lw-feld' }, [el('span', { text: 'Titel' }), name]);
    ui.dialog({ titel: 'Neues Dokument', breite: 520,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [titelFeld, el('div', { class: 'lw-feld' }, [el('span', { text: 'Art' }), seg]), vorlageZeile]),
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Anlegen', art: 'haupt', id: 'anlegen', aktion: function () {
        LW.neu(name.value.trim() || 'Ohne Titel', art, paketId || null); } }] });
  } });

  /* ---------- U1c: ein Eingang für alle Dateien (Knopf «Datei übernehmen», Ziehen auf die Bibliothek) ----------
     LW.importDatei(datei oder Liste, opt): erkennt die Art an der Endung und startet den Weg des Importmoduls (nimmDatei).
     Mehrere Dateien gehen nur, wenn alle PDFs sind (PDF-Werkstatt, auch bei offenem Fenster). opt.ausWaehler: Hinweis für den Dateiwähler. */
  var IMPORT_ENDUNGEN = '.docx,.pptx,.ppt,.html,.htm,.pdf,.json,.lernwerk.json';
  function importArt(name) {
    var n = String(name || '').toLowerCase();
    return /\.docx$/.test(n) ? 'docx' : /\.pptx?$/.test(n) ? 'pptx' : /\.html?$/.test(n) ? 'html' : /\.pdf$/.test(n) ? 'pdf' : /\.json$/.test(n) ? 'projekt' : null;
  }
  function importWeg(art) {
    var W = LW.pdfwerkstatt;
    if (art === 'docx') return LW.wordImport && LW.wordImport.nimmDatei;
    if (art === 'pptx') return LW.pptxImport && LW.pptxImport.nimmDatei;
    if (art === 'html') return LW.importHtml && LW.importHtml.nimmDatei;
    if (art === 'projekt') return LW.projektNimmDatei;
    if (art === 'pdf') return W && W.oeffne ? function (f) { W.oeffne([f]); } : null;
    return null;
  }
  LW.importDatei = function (dateien, opt) {
    var liste = !dateien ? [] : typeof dateien.length === 'number' ? Array.prototype.slice.call(dateien) : [dateien];
    if (!liste.length) return false;
    if (liste.length > 1) {
      var W = LW.pdfwerkstatt;
      if (W && W.oeffne && liste.every(function (f) { return importArt(f.name) === 'pdf'; })) { W.oeffne(liste); return true; }
      ui.toast((opt && opt.ausWaehler ? 'Wähl die Dateien einzeln.' : 'Zieh die Dateien einzeln.') + ' Zusammen gehen nur mehrere PDFs, sie kommen in die PDF-Werkstatt. Es wurde nichts verändert.', 'hinweis');
      return false;
    }
    var weg = importWeg(importArt(liste[0].name));
    if (!weg) { ui.toast('Das kann das Werkzeug nicht übernehmen. Möglich sind Word, PowerPoint, HTML, PDF und Projektdateien.', 'hinweis'); return false; }
    weg(liste[0]);
    return true;
  };
  /* Ziehen auf das Bibliothek-Fenster: nur Dateien (dataTransfer.types mit «Files»), Hervorhebung wie 32-seitenleiste.css (ist-ziel) */
  function hatDateien(e) { var t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.prototype.indexOf.call(t, 'Files') >= 0; }
  function bibliothekZiehZiel(ziel) {
    ['dragenter', 'dragover'].forEach(function (n) {
      ziel.addEventListener(n, function (e) { if (!hatDateien(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; ziel.classList.add('ist-ziel'); });
    });
    ziel.addEventListener('dragleave', function (e) { if (!e.relatedTarget || !ziel.contains(e.relatedTarget)) ziel.classList.remove('ist-ziel'); });
    ziel.addEventListener('drop', function (e) { ziel.classList.remove('ist-ziel'); if (!hatDateien(e)) return; e.preventDefault(); LW.importDatei(e.dataTransfer.files); });
  }

  /* ---------- Bibliothek ---------- */
  var bibSuche = '';
  function karte(e) {
    var bild = el('div', { class: 'lw-karte-bild', 'aria-hidden': 'true' }, ui.sym(e.art === 'praesentation' ? 'folie' : 'seite'));
    var offen = el('button', { type: 'button', class: 'lw-karte-offen', data: { dok: e.id }, on: { click: function () { LW.oeffne(e.id); } } }, [
      bild, el('span', { class: 'lw-karte-titel', text: e.titel }),
      el('span', { class: 'lw-karte-meta', text: (e.art === 'htmldossier' ? 'Dossier im Original · ' + e.seiten + ' Seiten' : e.lernpfad ? 'Lernpfad-Dossier · ' + e.seiten + ' Seiten' : e.art === 'praesentation' ? 'Präsentation · ' + e.seiten + (e.seiten === 1 ? ' Folie' : ' Folien') : 'Dokument · ' + e.seiten + (e.seiten === 1 ? ' Seite' : ' Seiten')) + ' · ' + LW.datum(e.geaendert) })]);
    var mehr = el('button', { type: 'button', class: 'lw-symbolknopf lw-karte-mehr', 'aria-label': 'Mehr zu «' + e.titel + '»', title: 'Mehr' }, ui.sym('mehr'));
    function menu(x, y) {
      ui.menu(x, y, [
        { text: 'Öffnen', aktion: function () { LW.oeffne(e.id); } },
        { text: 'Kopie anlegen', aktion: function () { kopiere(e); } },
        { text: 'Umbenennen', aktion: function () { benenneUm(e); } },
        'trenner',
        { text: 'Löschen', aktion: function () { loesche(e); } }
      ]);
    }
    mehr.addEventListener('click', function () { var r = mehr.getBoundingClientRect(); menu(r.left, r.bottom + 4); });
    var art = el('article', { class: 'lw-karte', data: { dok: e.id } }, [offen, mehr]);
    art.addEventListener('contextmenu', function (ev) { ev.preventDefault(); menu(ev.clientX, ev.clientY); });
    return art;
  }
  function kopiere(e) {
    A.laden(e.id).then(function (doc) {
      doc.id = LW.neueId('d'); doc.titel = doc.titel + ' (Kopie)'; doc.erstellt = doc.geaendert = LW.jetzt();
      /* Die Kopie braucht ihre Bilder auch dann noch, wenn das Original gelöscht wird. */
      return A.medienVerknuepfen(doc.id, LW.medienIds(doc)).then(function () { return A.speichern(doc); });
    }).then(function () { ui.toast('Kopie angelegt.', 'ok'); zeichneBibliothek(); }, function (err) { meldeFehler('Die Kopie liess sich nicht anlegen', err); });
  }
  function benenneUm(e) {
    ui.eingabe('Umbenennen', 'Neuer Titel', e.titel, 'Umbenennen').then(function (name) {
      if (!name) return;
      if (LW.zustand.doc && LW.zustand.doc.id === e.id) { LW.aendern('Umbenennen', function (d) { d.titel = name; }, { seiten: [] }); return jetztSpeichern().then(zeichneBibliothek); }
      return A.laden(e.id).then(function (doc) {
        if (doc.schutz) { ui.toast('«' + doc.titel + '» ist geschützt. Öffne das Dokument und hebe zuerst den Schutz auf.', 'hinweis'); return; }
        doc.titel = name; doc.geaendert = LW.jetzt(); return A.speichern(doc); }).then(zeichneBibliothek);
    }).catch(function (err) { meldeFehler('Das Dokument liess sich nicht umbenennen', err); });
  }
  function loesche(e) {
    ui.frage('Dokument löschen', '«' + e.titel + '» wird mit allen früheren Fassungen gelöscht. Das lässt sich nicht rückgängig machen.', 'Endgültig löschen', 'sperre').then(function (ja) {
      if (!ja) return;
      var offen = LW.zustand.doc && LW.zustand.doc.id === e.id;
      if (offen) { clearTimeout(speicherTimer); ungespeichert = false; }
      return A.loeschen(e.id).then(function () {
        if (offen) { setzeDoc(null); zeichneKopf(); }
        ui.toast('Gelöscht.', 'ok'); zeichneBibliothek();
      });
    }).catch(function (err) { meldeFehler('Das Dokument liess sich nicht löschen', err); });
  }
  /* Die Bibliothek mit Papierkorb, Gruppen und Filtern zeichnet 41-bibliothek-plus.js; ohne dieses Modul gilt die einfache Ansicht unten. */
  LW.bibliothekKern = {
    kopiere: kopiere, benenneUm: benenneUm, kopf: function () { zeichneKopf(); },
    /* schliesst das offene Dokument, wenn es dieses ist (ohne Rückfrage, es wurde gespeichert oder wird verworfen) */
    schliesse: function (id) { if (!LW.zustand.doc || LW.zustand.doc.id !== id) return; clearTimeout(speicherTimer); ungespeichert = false; setzeDoc(null); zeichneKopf(); }
  };
  function zeichneBibliothek() {
    var ziel = document.getElementById('ansicht-bibliothek'); if (!ziel) return Promise.resolve();
    if (LW.bibliothekPlus) return LW.bibliothekPlus.zeichne(ziel);
    return A.liste().then(function (liste) {
      ziel.textContent = '';
      var suche = el('input', { type: 'search', placeholder: 'In der Bibliothek suchen', 'aria-label': 'In der Bibliothek suchen', value: bibSuche });
      var raster = el('div', { class: 'lw-bib-raster' });
      function fuelle() {
        raster.textContent = '';
        var q = bibSuche.trim().toLowerCase();
        var treffer = liste.filter(function (e) { return !q || e.titel.toLowerCase().indexOf(q) >= 0; });
        treffer.forEach(function (e) { raster.appendChild(karte(e)); });
        if (!treffer.length && liste.length) raster.appendChild(el('p', { class: 'lw-text-leise', text: 'Kein Dokument passt zu «' + bibSuche + '».' }));
      }
      suche.addEventListener('input', function () { bibSuche = suche.value; fuelle(); });
      ziel.appendChild(el('div', { class: 'lw-bib-kopf' }, [
        el('h1', { text: 'Bibliothek' }), el('span', { class: 'lw-zaehlmarke', text: String(liste.length) }),
        el('label', { class: 'lw-suche' }, [ui.sym('suche'), suche]),
        A.art === 'browser' ? el('span', { class: 'lw-status-chip lw-status-chip--fehler', id: 'lw-ablage-warnung', title: 'Die Ablage in deinem Claude-Konto ist hier nicht erreichbar. Gespeichert wird nur in diesem Browser.', text: 'Nur in diesem Browser gespeichert' }) : null
      ]));
      var neuK = document.getElementById('lw-neu-kopf'); // ein Hauptknopf je Ansicht: oben, sobald es Dokumente gibt
      if (neuK) { neuK.classList.toggle('lw-knopf--haupt', !!liste.length); neuK.classList.toggle('lw-knopf--ghost', !liste.length); }
      if (!liste.length) {
        ziel.appendChild(el('div', { class: 'lw-leer' }, [el('h2', { text: 'Noch kein Dokument' }),
          el('p', { text: 'Lege ein Dokument (A4) oder eine Präsentation (16:9) an und schreib direkt los.' }),
          ui.knopf('Neues Dokument', 'haupt', function () { LW.fuehreAus('dokument.neu'); }, 'plus')]));
      } else { fuelle(); ziel.appendChild(raster); }
    }, function (e) {
      ziel.textContent = '';
      ziel.appendChild(el('div', { class: 'lw-leer' }, [el('h2', { text: 'Die Ablage antwortet nicht' }),
        el('p', { text: typeof LW.fehlerText === 'function' ? LW.fehlerText(e, 'Die Bibliothek liess sich nicht laden') : 'Die Bibliothek liess sich nicht laden. Versuch es erneut.' }), ui.knopf('Erneut versuchen', 'haupt', zeichneBibliothek)]));
    });
  }
  LW.zeichneBibliothek = zeichneBibliothek;

  /* ---------- Speichern ---------- */
  var speicherTimer = null, ungespeichert = false, speichertGerade = null, letzteFassung = Date.now(), aenderungenSeitFassung = 0;
  var FASSUNG_ALLE_MS = 10 * 60 * 1000;
  /* C7: Der laufende Stand in der Statuszeile wird nicht angesagt (kein aria-live). Ein Konflikt geht in das role=alert-Feld des Gerüsts;
     ein Fehler zeigt die stehende Meldung (B4, Toast mit role=alert); «Gespeichert» sagt nur der Toast nach ⌘S an. */
  function alarm(text) {
    var a = document.getElementById('lw-ansage-alarm'); if (!a) return;
    a.textContent = ''; setTimeout(function () { a.textContent = text; }, 60);
  }
  function setzeSpeicher(zustand, text) {
    var s = document.getElementById('lw-status-speicher'); if (!s) return;
    var doc = LW.zustand.doc, vorher = LW.zustand.speicher;
    s.textContent = '';
    s.parentNode.parentNode.setAttribute('data-zustand', zustand);
    LW.zustand.speicher = zustand;
    if (zustand === 'leer' || !doc) return;
    if (zustand === 'gespeichert') { s.appendChild(ui.sym('haken')); s.appendChild(el('span', { text: 'Gespeichert ' + LW.uhr() })); }   // wo gespeichert wird, steht rechts in #lw-status-ort
    else if (zustand === 'offen') s.appendChild(el('span', { text: 'Nicht gespeichert' }));
    else if (zustand === 'speichert') s.appendChild(el('span', { text: 'Speichert …' }));
    else if (zustand === 'fehler') {
      /* der Grund steht in der stehenden Fehlermeldung (B4), hier nur der Zustand ohne technischen Text */
      s.appendChild(el('span', { class: 'lw-status-chip lw-status-chip--fehler', text: 'Nicht gespeichert' }));
      s.appendChild(el('button', { type: 'button', class: 'lw-status-knopf', text: 'Erneut versuchen', on: { click: function () { jetztSpeichern(false, true); } } }));
    } else if (zustand === 'konflikt') {
      s.appendChild(el('span', { class: 'lw-status-chip lw-status-chip--fehler', text: 'Nicht gespeichert: in einem anderen Fenster geändert' }));
      s.appendChild(el('button', { type: 'button', class: 'lw-status-knopf', text: 'Lösen', on: { click: konfliktDialog } }));
      if (vorher !== 'konflikt') alarm('Nicht gespeichert: Dieses Dokument wurde in einem anderen Fenster geändert. Wähle in der Statuszeile «Lösen».');
    }
    LW.melde('gespeichert', zustand);
  }
  /* Speicherort, rechts in der Statuszeile: die Angabe, die früher in Klammern hinter «Gespeichert» stand */
  function zeichneOrt() {
    var o = document.getElementById('lw-status-ort'); if (!o) return;
    o.textContent = A.art === 'browser' ? 'Nur in diesem Browser gespeichert' : A.art === 'konto' ? 'In deinem Claude-Konto gespeichert' : A.art === 'datei' ? 'Auf diesem Computer gespeichert' : '';
    if (A.art === 'browser') o.title = 'Die Ablage in deinem Claude-Konto ist hier nicht erreichbar. Gespeichert wird nur in diesem Browser.'; else o.removeAttribute('title');
  }
  /* B4: Scheitert das Speichern, erscheint eine stehende Meldung mit «Erneut versuchen», einmal je Fehlerphase.
     Neu nur, wenn jemand ausdrücklich erneut versucht hat und die Meldung schon weg ist. Gelingt das Speichern, verschwindet sie. */
  var fehlerPhase = false, fehlerMeldung = null, letzterSpeicherFehler = null;
  function zeigeSpeicherFehler(e, vonHand) {
    var sichtbar = !!(fehlerMeldung && fehlerMeldung.isConnected);
    if (fehlerPhase && (sichtbar || !vonHand)) return;
    fehlerPhase = true;
    var knopf = [{ text: 'Erneut versuchen', aktion: function () { jetztSpeichern(false, true); } }];
    fehlerMeldung = typeof ui.fehler === 'function' ? ui.fehler('Das Dokument liess sich nicht speichern', e, { knoepfe: knopf })
      : ui.toast((typeof LW.fehlerText === 'function' ? LW.fehlerText(e, 'Das Dokument liess sich nicht speichern') : 'Das Dokument liess sich nicht speichern. Deine Änderungen sind noch da. Versuch es erneut.'), 'fehler', { knoepfe: knopf, dauer: 600000 });
    if (e) console.error('Speichern', e);
  }
  function speicherFehlerVorbei() {
    fehlerPhase = false;
    meldungWeg();
    fehlerMeldung = null;
  }
  function konfliktDialog() {
    ui.dialog({ titel: 'Zwei Stände dieses Dokuments', breite: 480, fest: true,
      inhalt: el('p', { text: 'Dieses Dokument wurde in einem anderen Fenster oder auf einem anderen Gerät geändert. Welcher Stand soll gelten? Der andere geht verloren, ausser du hältst ihn vorher als Fassung fest.' }),
      knoepfe: [
        { text: 'Anderen Stand laden', art: 'ghost', aktion: function () { E.syncAusDom(); ungespeichert = false; LW.oeffne(LW.zustand.doc.id, { andererStand: true }); } },
        { text: 'Meinen Stand behalten', art: 'haupt', aktion: function () { jetztSpeichern(true); } }] });
  }
  /* A8: Band über dem Blatt, wenn ein anderes Fenster dasselbe Dokument gespeichert hat (Ereignis 'ablage-fremd' aus 04-ablage.js; ohne es geschieht nichts) */
  function fremdBandWeg() { var b = document.getElementById('lw-fremdband'); if (b && b.parentNode) b.parentNode.removeChild(b); }
  LW.an('ablage-fremd', function (d) {
    var doc = LW.zustand.doc, mitte = document.querySelector('.lw-ed-mitte'), fl = document.getElementById('lw-arbeitsflaeche');
    if (!d || !doc || doc.id !== d.id || !mitte || !fl) return;
    fremdBandWeg();
    var band = el('div', { id: 'lw-fremdband', class: 'lw-hinweis', role: 'alert', style: 'margin:var(--a2) var(--a2) 0 64px;flex:none;align-items:center' }, [
      el('span', { class: 'lw-hinweis-text', text: 'Dieses Dokument wurde in einem anderen Fenster geändert.' }),
      el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', text: 'Neu laden', on: { click: function () {
        fremdBandWeg(); E.syncAusDom(); ungespeichert = false; LW.oeffne(doc.id, { andererStand: true }); } } }),
      el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-knopf--haupt', text: 'Meinen Stand behalten', on: { click: function () {
        fremdBandWeg(); jetztSpeichern(true); } } })]);
    mitte.insertBefore(band, fl);
  });
  LW.an('doc-geladen', fremdBandWeg);
  /* vonHand: ausdrücklich ausgelöst («Erneut versuchen»); nur für die Fehlermeldung (B4), das Speichern selbst bleibt gleich.
     stumm (M2): vor einem Wechsel; ein Fehler zeigt keine B4-Meldung, weil bleibtOffen gleich danach die eine Meldung zeigt. */
  function jetztSpeichern(erzwingen, vonHand, stumm) {
    clearTimeout(speicherTimer); speicherTimer = null;
    var doc = LW.zustand.doc;
    if (!doc || doc.nurLesen) return Promise.resolve(true);
    E.syncAusDom();
    if (!ungespeichert && !erzwingen) return speichertGerade || Promise.resolve(true);
    ungespeichert = false;
    setzeSpeicher('speichert');
    var p = A.speichern(doc, { erzwingen: !!erzwingen }).then(function () {
      var w = offenerWechsel; offenerWechsel = null;
      speicherFehlerVorbei();
      /* M3: Der Wechsel, der am Speichern scheiterte, wird nach dem gelungenen Speichern («Erneut versuchen», «Meinen Stand behalten») angeboten */
      if (w) ui.toast('Gespeichert. Du kannst jetzt weiter.', 'ok', { knoepfe: [{ text: w.knopfText, aktion: w.nochmal }] });
      if (!ungespeichert) setzeSpeicher('gespeichert');
      if (aenderungenSeitFassung > 0 && Date.now() - letzteFassung > FASSUNG_ALLE_MS) {
        letzteFassung = Date.now(); aenderungenSeitFassung = 0;
        A.fassungSpeichern(doc.id, '', true).catch(function (e) { console.error('Auto-Fassung', e); });
      }
      return true;
    }, function (e) {
      ungespeichert = true; letzterSpeicherFehler = e;
      if (e && e.konflikt) setzeSpeicher('konflikt');
      else { setzeSpeicher('fehler', e && e.message ? e.message : 'unbekannter Fehler'); if (stumm) console.error('Speichern', e); else zeigeSpeicherFehler(e, vonHand); }
      return false;
    }).then(function (r) { if (speichertGerade === p) speichertGerade = null; return r; });
    speichertGerade = p;
    return p;
  }
  LW.jetztSpeichern = jetztSpeichern;
  LW.an('doc-geaendert', function () {
    ungespeichert = true; aenderungenSeitFassung += 1;
    if (LW.zustand.speicher !== 'konflikt') setzeSpeicher('offen');
    clearTimeout(speicherTimer);
    speicherTimer = setTimeout(function autoSpeichern() {
      if (LW.story && LW.story.probeLaeuft && LW.story.probeLaeuft()) { speicherTimer = setTimeout(autoSpeichern, 500); return; }   // K1 (BUG-06): nie den Stand mitten in der Probe speichern
      if (LW.zustand.speicher !== 'konflikt') jetztSpeichern();
    }, 1500);
    if (LW.zustand.ansicht !== 'bibliothek') { if (pfadStand() !== pfadSig) zeichnePfad(); else zeichnePfadSeite(); }   // Titel und Seitenzahl; die Knöpfe bleiben stehen (P1: neu gezeichnet nur bei anderem Titel)
  });
  LW.an('tippt', function () { if (LW.zustand.speicher === 'gespeichert') setzeSpeicher('offen'); });
  /* Original-1:1-Dossier (35-htmldossier.js): hat keinen Kern-Speicherlauf, meldet nur seinen Stand. Die Statuszeile folgt ihm; gespeichert wird dort nur über D.speichern. */
  LW.an('htmldossier-stand', function (offenSein) { if (LW.zustand.doc && LW.zustand.speicher !== 'konflikt') setzeSpeicher(offenSein ? 'offen' : 'gespeichert'); });

  /* ---------- Statuszeile ---------- */
  function zeichneAuswahlStatus() {
    var s = document.getElementById('lw-status-auswahl'); if (!s) return;
    var doc = LW.zustand.doc;
    if (!doc || LW.zustand.ansicht !== 'editor') { s.textContent = ''; return; }
    var a = E.auswahl(), z = LW.seitenZaehlung(doc, LW.zustand.seitenId), nr = z.nr, wort = doc.art === 'praesentation' ? 'Folie' : 'Seite';
    var t = z.muster ? 'Muster ' + z.mnr + ' von ' + z.mn : (nr ? wort + ' ' + nr + ' von ' + z.n : wort + ' wird berechnet');   // A6: unbekannte Seite nicht still als «Seite 1» zeigen
    if (a.rahmenId && a.blockIds.length) {
      var f = LW.block(a.blockIds[0]);
      if (f) t += ' · ' + (f.block.typ === 'tabelle' ? 'Tabelle' : (doc.vorlagen[f.block.vorlage] ? doc.vorlagen[f.block.vorlage].name : 'Absatz'));
      if (a.blockIds.length > 1) t += ' (' + a.blockIds.length + ' Absätze)';
    } else t += ' · Keine Auswahl';
    s.textContent = t;
  }
  function hilfeMenu(knopf) {
    var r = knopf.getBoundingClientRect();
    var app = [];
    if (LW.befehle['app.zeigen']) app.push({ text: 'App und Dateien', aktion: function () { LW.fuehreAus('app.zeigen'); } });
    if (LW.befehle['app.installieren'] && LW.befehlAktiv('app.installieren') === true) app.push({ text: 'Als App installieren', aktion: function () { LW.fuehreAus('app.installieren'); } });
    var G = LW.glas || {};
    var schalter = G.setzeRuhig ? ['trenner',
      { text: 'Ruhiger Modus', aktion: function () { G.setzeRuhig(!G.ruhigGewaehlt()); } },
      { text: 'Deckende Flächen', aktion: function () { G.setzeDeckend(!G.deckendGewaehlt()); } }] : [];
    var oben = r.top < window.innerHeight / 2;   // «?» in der oberen Leiste: Menü darunter (es gibt nur noch dieses eine, A16)
    var m = ui.menu(r.right - 240, oben ? r.bottom + 6 : r.top - 190, app.concat(app.length ? ['trenner'] : [], [
      { text: 'Tastenkürzel', aktion: zeigeKuerzel },
      { text: 'Befehle suchen', kuerzel: kuerzelK(), aktion: function () { LW.fuehreAus('befehlsfeld'); } },
      { text: 'Funktionsverzeichnis', aktion: function () { LW.zeigeAnsicht('funktionen'); } },
      { text: 'Wo wird gespeichert?', aktion: function () {
        ui.dialog({ titel: 'Wo wird gespeichert?', breite: 480, inhalt: el('div', {}, [
          el('p', { text: A.art === 'konto' ? 'Deine Dokumente liegen in deinem Claude-Konto. Sie sind privat und bleiben über Neuladen und andere Geräte hinweg erhalten.'
            : A.art === 'datei' ? 'Deine Dokumente liegen als Dateien auf diesem Computer.'
            : 'Die Ablage in deinem Claude-Konto ist hier nicht erreichbar. Deine Dokumente liegen nur im Speicher dieses Browsers. Das ist ein Notbehelf: Sichere wichtige Arbeit zusätzlich als Projektdatei (im offenen Dokument Knopf «Exportieren», dann «Projektdatei speichern»).' }),
          el('p', { text: 'Gespeichert wird automatisch 1,5 Sekunden nach der letzten Änderung. Etwa alle 10 Minuten Arbeit entsteht eine frühere Fassung.' })]) });
      } }
    ], schalter));
    if (m && !oben) m.style.top = Math.max(4, r.top - m.getBoundingClientRect().height - 6) + 'px';
    /* C12: die zwei Schalter als Menü-Kontrollkästchen mit sichtbarem «An» / «Aus» */
    if (m && G.setzeRuhig) Array.prototype.forEach.call(m.querySelectorAll('.lw-menu-eintrag'), function (b) {
      var t = b.textContent, an = t === 'Ruhiger Modus' ? G.ruhigGewaehlt() : t === 'Deckende Flächen' ? G.deckendGewaehlt() : null;
      if (an === null) return;
      b.setAttribute('role', 'menuitemcheckbox'); b.setAttribute('aria-checked', an ? 'true' : 'false');
      b.appendChild(el('span', { class: 'lw-menu-zustand', 'aria-hidden': 'true', text: an ? 'An' : 'Aus' }));
    });
    alsOffenMarkieren(knopf, m);   // solange das Menü offen ist, schweigt das Namensschild des Knopfs
  }
  function zeigeKuerzel() {
    var inApp = !!(LW.app && LW.app.da && LW.app.da());
    var liste = Object.keys(LW.befehle).map(function (k) { return LW.befehle[k]; }).filter(function (b) { return b.kuerzel && (b.kuerzel !== '⌘P' || inApp); })
      .concat([{ titel: 'Wiederholen (auch)', kuerzel: 'Ctrl+Y' }, { titel: 'Jetzt speichern', kuerzel: '⌘S' }, { titel: 'Export öffnen', kuerzel: '⇧⌘E' }]);
    ui.dialog({ titel: 'Tastenkürzel', breite: 480, inhalt: el('div', {}, [el('table', { class: 'lw-tabelle-ui' }, el('tbody', {}, liste.map(function (b) {
      var nurListe = b.kuerzel === '⌥↑' || b.kuerzel === '⌥↓';
      return el('tr', {}, [el('td', { text: b.titel + (nurListe ? ' (nur in der Seitenliste)' : '') }), el('td', {}, el('kbd', { text: b.kuerzel }))]);
    }))), el('p', { class: 'lw-text-leise', text: '⌥↑ und ⌥↓ (Wahltaste oder Alt mit Pfeil) verschieben eine Seite nur in der Seitenliste. Im Text bewegen sie die Schreibmarke, überall sonst tun sie nichts.' })]) });
  }

  /* ---------- Tastenkürzel ---------- */
  function beiTaste(e) {
    var mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (mod && k === 'k') { e.preventDefault(); LW.fuehreAus('befehlsfeld'); return; }
    if (ui.dialogOffen()) return;
    var inFeld = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (mod && k === 'z' && !inFeld) { e.preventDefault(); if (e.shiftKey) LW.wiederholen(); else LW.rueckgaengig(); return; }
    if (mod && k === 'y' && !inFeld) { e.preventDefault(); LW.wiederholen(); return; }
    if (mod && k === 's') { e.preventDefault(); if (LW.zustand.doc) jetztSpeichern(true).then(function (ok) { if (ok) ui.toast('Gespeichert.', 'ok'); }); return; }
    if (mod && k === 'f' && LW.zustand.ansicht === 'editor' && LW.befehle['suchen.oeffnen']) { e.preventDefault(); LW.fuehreAus('suchen.oeffnen'); return; }
    if (mod && e.shiftKey && k === 'e') { e.preventDefault(); LW.zeigeAnsicht('export'); return; }
    /* Wahltaste/Alt + Pfeil verschiebt eine Seite nur in der Seitenliste (11-seiten.js); hier gibt es dafür keinen allgemeinen Weg mehr. */
  }

  /* ---------- Start ---------- */
  function start() {
    document.body.setAttribute('data-modus', 'bearbeiten');
    Array.prototype.forEach.call(document.querySelectorAll('#lw-schiene [data-ansicht]'), function (b) {
      b.addEventListener('click', function () { LW.zeigeAnsicht(b.getAttribute('data-ansicht')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#lw-modus [data-modus]'), function (b) {
      b.addEventListener('click', function () { LW.setzeModus(b.getAttribute('data-modus')); });
    });
    var schiene0 = document.getElementById('lw-schiene');   // M21: Die Schiene ist entfernt; der Pfad im Kopf führt (Gerüst ohne #lw-schiene)
    if (schiene0) schiene0.addEventListener('keydown', function (e) { // Pfeiltasten in der Schiene
      var alle = Array.prototype.slice.call(this.querySelectorAll('[data-ansicht]')), i = alle.indexOf(document.activeElement);
      if (i < 0) return;
      var z = e.key === 'ArrowDown' ? (i + 1) % alle.length : e.key === 'ArrowUp' ? (i - 1 + alle.length) % alle.length : e.key === 'Home' ? 0 : e.key === 'End' ? alle.length - 1 : -1;
      if (z >= 0) { e.preventDefault(); alle[z].focus(); }
    });
    /* A16: Das «?» der Statuszeile ist weg; Hilfe gibt es nur noch im Kopf (dasselbe Menü). */
    /* A7: Rückweg aus der Vorschau Lernende; der Fokus geht danach auf «Bearbeiten» im Umschalter */
    var zurueck = document.getElementById('lw-vorschau-zurueck');
    if (zurueck) zurueck.addEventListener('click', function () { LW.setzeModus('bearbeiten'); var b = document.querySelector('#lw-modus [data-modus="bearbeiten"]'); if (b) b.focus(); });
    /* C5: «Zum Inhalt springen» führt auf die Hauptfläche der offenen Ansicht */
    var sprung = document.querySelector('.lw-sprung');
    if (sprung) sprung.addEventListener('click', function (e) { var z = fokusZiel(LW.zustand.ansicht); if (z && z.getClientRects().length) { e.preventDefault(); fokussiere(z); } });
    document.addEventListener('keydown', beiTaste);
    LW.melde('start');
    LW.zeigeAnsicht('bibliothek');
    var ziel = document.getElementById('ansicht-bibliothek');
    bibliothekZiehZiel(ziel);
    ziel.appendChild(el('div', { class: 'lw-leer' }, el('p', { text: 'Die Ablage wird geöffnet …' })));
    A.bereit.then(function () { LW.bereit = true; zeichneOrt(); return zeichneBibliothek(); }).then(function () { LW.melde('bereit'); });
  }
  LW.an('ansicht', function (a) {
    if (a === 'bibliothek') { jetztSpeichern().then(zeichneBibliothek).then(fokusNachBibliothek); }
    zeichneAuswahlStatus();
  });
  LW.an('auswahl', function () { zeichneAuswahlStatus(); zeichnePfadSeite(); });
  LW.an('seiten-wahl', zeichnePfadSeite);
  // K-09: Musteransicht öffnen/schliessen ändert die Seitenzahl, ohne dass sich die Auswahl ändert; nur dann neu zeichnen (nicht bei jedem Tastendruck)
  var statusN = -1;
  LW.an('doc-geaendert', function () { var d = LW.zustand.doc, n = d ? d.seiten.length : 0; if (n !== statusN) { statusN = n; zeichneAuswahlStatus(); } });
  LW.an('befehl-neu', function (d) { if (d && d.id === 'hilfe.fenster') zeichneWerkzeug(); });
  LW.an('doc-geladen', function () { statusN = -1; zeichneSchiene(); zeichneKopf(); zeichneAuswahlStatus(); });   // Seitenzahl des neuen Dokuments neu merken
  var passeEin = false;
  LW.an('doc-geladen', function () { passeEin = true; });
  /* erstes Einpassen beim Öffnen; den Zoom selbst zeichnet 19-zoomleiste.js (hört auf «zoom») */
  LW.an('ansicht', function (a) { if (a === 'editor' && passeEin) { passeEin = false; if (typeof E.zoomStart === 'function') E.zoomStart(); else E.einpassen(); var fl = document.getElementById('lw-arbeitsflaeche'); if (fl) fl.scrollTop = 0; } });
  /* --gz (Gegenzoom für Marken auf der Seite, z. B. den Überlauf-Streifen) gehört zum Blatt, nicht zur Zoomanzeige */
  LW.an('zoom', function () { var b = document.getElementById('lw-seiten'); if (b) b.style.setProperty('--gz', String(1 / LW.zustand.zoom)); });
  /* B4: Warnung beim Schliessen nur bei ungespeicherten Änderungen oder wenn der letzte Speicherversuch scheiterte.
     Nicht in der installierten App: dort schliesst das Fenster über die App selbst (eine Rückfrage des Browsers gibt es da nicht). */
  window.addEventListener('beforeunload', function (e) {
    var doc = LW.zustand.doc;
    var dossier = !!(LW.htmlDossier && typeof LW.htmlDossier.ungespeichert === 'function' && LW.htmlDossier.ungespeichert());   // M-01: Original 1:1 mit Änderung
    var offen = dossier || (!!doc && !doc.nurLesen && (ungespeichert || !!speichertGerade || LW.zustand.speicher === 'speichert' || LW.zustand.speicher === 'fehler' || LW.zustand.speicher === 'konflikt'));
    if (ungespeichert) jetztSpeichern();
    if (!offen || (LW.app && typeof LW.app.da === 'function' && LW.app.da())) return;
    e.preventDefault(); e.returnValue = '';
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && ungespeichert) jetztSpeichern(); });
  LW.start = start;
})();

/* == 59-lp-einfuegen.js: Lernpfad-Dossier bearbeiten: Bausteine und Seiten einfügen, Teile und Zonen (Paket H). Besitzer: Paket H ==
   Gehört zu docs/LERNPFAD-SPEZ.md («LW-Modell eines Lernpfad-Dokuments»): doc.lernpfad gesetzt, Seiten tragen seite.lp, ihr Hauptrahmen
   trägt Blöcke { id, typ: 'lp', art, props } (Studio-Arten und Studio-Props, Texte als { absaetze: [{ laeufe: [...] }] }).
   Herkunft: Basic Skills Studio, web/ui/objekte.js (ANFANG = Startinhalt je Art, Menü «Baustein»), web/ui/seitenliste.js (Seite aus Vorlage:
   Namen, Zone, «zaehlt»), web/zeichnen/seite.js (die 16 Seitenvorlagen). Davids eigener Code, angepasst: kein Store, kein Dienst, keine Symbol-Kopie
   aus dem Dienst (das Werkzeug hat die Symbolquellen nicht; ein Symbol wird aus einem gleichartigen Baustein des Dokuments übernommen, sonst fehlt es
   und der Zeichner zeigt die Art ohne Symbol). Die Studio-Seitenvorlagen legen leere Seiten an (bausteine: []); die Grundbausteine jeder Vorlage
   hier stammen aus den typischen Seiten der Referenz lernpfad-design/probe/ls105-referenz.bsdoc (Reihenfolge der Bausteine je Vorlage, Varianten, feste
   Beschriftungen); «zusammenfassung» kommt in der Referenz nicht vor, ihr Aufbau ist eigene Arbeit (Wissensseite ohne Kernfrage).
   Eigene Zusatzart: «karten» (in PROPS und Referenz, im Studio-Menü nicht).
   Schnittstelle LW.lpEinfuegen:
     arten() -> [{ id, name, gruppe, hinweis }]          vorlagen() -> [{ id, name, beschreibung }]
     neuerBlock(art, doc?) -> Block | null               (null: Art braucht eine Datei oder gibt es nicht; id und Feld-Ids im Dokument eindeutig)
     neueSeite(vorlageId, doc?, optionen?) -> Seite       optionen { zone, id }
     einfuegen(art) -> blockId | false                    nach dem gewählten Baustein, sonst ans Ende der aktuellen Seite; ein Rückgängig-Schritt
     seiteEinfuegen(vorlageId, zoneId?) -> seitenId | false (nach der aktuellen Seite)
     verschieben(+1 | -1)  duplizieren()  loeschen()      auf den gewählten Baustein
   Befehle: lp.baustein.einfuegen (Argument Art-Id, sonst Auswahl), lp.baustein.hoch/runter/duplizieren/loeschen, lp.seite.neu (Argument Vorlagen-Id, sonst
     Auswahl), lp.zonen (Teile und Zonen), lp.seite.eigenschaften (Zone und Beschriftung der Seite).
   Tasten (nur im Lernpfad-Dokument, Baustein gewählt oder Schreibmarke darin): Alt+Umschalt+↑/↓ (bei als Ganzes gewähltem Baustein auch ⌘/Strg+Umschalt+↑/↓) verschiebt, ⇧⌘D dupliziert, ⇧⌘⌫ löscht (der Entf-Weg des Editors für als Ganzes gewählte Bausteine geht bei Bausteinen mit Schreibfeldern nicht: Chrome gibt die Auswahl frei).
   Einhängen ohne Kern-Änderung: In einem Lernpfad-Dokument übernehmen die vorhandenen Befehle kasten.einfuegen (Band «Einfügen», Knopf «Baustein (Kasten)»),
   seitenvorlage.zeigen und seite.neu die Lernpfad-Fassung (Umhüllung bei 'befehl-neu', unabhängig von der Ladereihenfolge); seite.duplizieren,
   seite.loeschen und LW.seiteVerschieben halten seite.lp, Zonen und Stationen stimmig. Normale Dokumente bleiben unverändert. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var H = LW.lpEinfuegen = {};

  function lpDoc(doc) { doc = doc || LW.zustand.doc; return !!(doc && doc.lernpfad); }
  function zonenVon(doc) { var s = doc && doc.lernpfad && doc.lernpfad.studio; return s && Array.isArray(s.zonen) ? s.zonen : []; }
  function nurBearbeiten() { var g = LW.gesperrt(); return g || true; }
  function lpAktiv() { var g = LW.gesperrt(); if (g) return g; return lpDoc() ? true : 'Das gibt es nur im Lernpfad-Dossier.'; }

  /* ---------- Texte im Studio-Format ---------- */
  function txt(s) { return { absaetze: [{ laeufe: s ? [{ text: s }] : [] }] }; }
  function leer() { return txt(''); }
  function klar(t) {
    if (!t || !Array.isArray(t.absaetze)) return '';
    return t.absaetze.map(function (a) { return (a.laeufe || []).map(function (l) { return typeof l.text === 'string' ? l.text : ''; }).join(''); }).join('\n');
  }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }

  /* ---------- Ids (Studio: Buchstaben und Ziffern ohne l, o, 0, 1; je Dokument eindeutig) ---------- */
  var ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
  function sammleIds(doc) {
    var ids = {};
    ((doc && doc.seiten) || []).forEach(function (s) {
      ids[s.id] = 1;
      (s.rahmen || []).forEach(function (r) {
        ids[r.id] = 1;
        (r.bloecke || []).forEach(function (b) { ids[b.id] = 1; (b.felder || []).forEach(function (f) { if (f && f.id) ids[f.id] = 1; }); });
      });
    });
    zonenVon(doc).forEach(function (z) { ids[z.id] = 1; });
    return ids;
  }
  function idGeber(doc) {
    var vergeben = sammleIds(doc);
    return function (praefix) {
      for (var n = 0; n < 1000; n++) {
        var t = '';
        for (var i = 0; i < 6; i++) t += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
        if (!vergeben[praefix + '_' + t]) { vergeben[praefix + '_' + t] = 1; return praefix + '_' + t; }
      }
      return LW.neueId(praefix);
    };
  }

  /* ---------- Symbole: aus einem gleichartigen Baustein des Dokuments ---------- */
  function symbolAus(doc, art, schluessel, variante) {
    var fund = null;
    ((doc && doc.seiten) || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          if (fund || b.typ !== 'lp' || b.art !== art || !b.props || !b.props.symbole || !b.props.symbole[schluessel]) return;
          if (variante && (b.props.variante || null) !== variante) return;
          fund = b.props.symbole[schluessel];
        });
      });
    });
    return fund ? kopie(fund) : null;
  }

  /* ---------- Startinhalt je Art (Port von ANFANG, Studio web/ui/objekte.js) ----------
     k = { doc, id(praefix) }; Rückgabe { props, felder? }. Symbole: SYMBOLE[art] = { schluessel: variante-der-Art oder null }. */
  var SYMBOLE = { band: { symbol: null }, lzbar: { symbol: null }, meta: { zeit: null, sozialform: null, hilfsmittel: null }, kq: { symbol: null }, heading: {} };
  function fid(k, felder, typ) { var f = k.id('f'); felder.push({ id: f, typ: typ }); return f; }
  var ANFANG = {
    agenda: function () { return { props: { punkte: [{ titel: leer(), text: leer() }] } }; },
    band: function () { return { props: { tag: leer(), titel: leer() } }; },
    end: function (k) { var f = []; var id = fid(k, f, 'kaestchen');
      return { props: { fertig: [{ text: leer(), feld: id }], schneller: leer(), hilfe: leer(),
        beschriftungen: { fertig: txt('Fertig, wenn'), schneller: txt('Schneller fertig?'), hilfe: txt('Hilfe:') } }, felder: f }; },
    goto: function () { return { props: { text: leer() } }; },
    heading: function () { return { props: { text: leer(), ebene: 1 } }; },
    inhaltsverzeichnis: function () { return { props: { ebenen: 2 } }; },
    karten: function () { return { props: { variante: ['cards'], karten: [{ kopf: txt('Karte 1'), text: leer() }] } }; },
    kette: function () { return { props: { variante: 'flowh', glieder: [{ text: leer() }] } }; },
    keyline: function () { return { props: { variante: 'key', text: leer() } }; },
    kopf: function () { return { props: { text: leer() } }; },
    kq: function () { return { props: { text: leer(), beschriftungen: { kernfrage: txt('Kernfrage') } } }; },
    list: function () { return { props: { variante: ['six'], eintraege: [leer()] } }; },
    lzbar: function () { return { props: { text: leer(), nummer: 1, k: 1 } }; },
    merken: function () { return { props: { text: leer(), beschriftungen: { merken: txt('Merken') } } }; },
    meta: function () { return { props: { zeit: leer(), sozialform: leer(), hilfsmittel: null,
      beschriftungen: { zeit: txt('Zeit'), sozialform: txt('Sozialform'), hilfsmittel: txt('Hilfsmittel') } } }; },
    notes: function (k) { var f = []; var id = fid(k, f, 'text'); return { props: { feld: id, beschriftung: leer(), hoehe_mm: 30 }, felder: f }; },
    paragraph: function () { return { props: { text: leer() } }; },
    refl: function (k) { var f = []; var id = fid(k, f, 'text'); return { props: { eintraege: [{ beschriftung: leer(), feld: id }] }, felder: f }; },
    scale: function () { return { props: { stufen: [{ titel: leer(), text: leer() }] } }; },
    src: function () { return { props: { variante: 'src', text: leer() } }; },
    steps: function () { return { props: { schritte: [leer()] } }; },
    table: function () { return { props: { spalten: [{ breite: null }, { breite: null }], kopfzeilen: 1, stil: 'standard',
      zeilen: [0, 1, 2].map(function () { return { zellen: [{ text: leer() }, { text: leer() }] }; }) } }; },
    textbox: function () { return { props: { text: leer(), breite: 80, hoehe: null, innen: 3 } }; },
    textfield: function (k) { var f = []; fid(k, f, 'text'); return { props: {}, felder: f }; },
    thfoot: function () { return { props: { mehr: null, weiter: null } }; },
    ticktable: function (k) { var f = []; var id = fid(k, f, 'kaestchen');
      return { props: { kopf: [leer(), leer()], zeilen: [{ text: leer(), felder: [id] }] }, felder: f }; },
    tiles: function () { return { props: { variante: [], kacheln: [{ titel: leer() }] } }; }
  };
  /* Arten mit Name, Gruppe (für das Fenster) und kurzem Hinweis. «image» braucht eine Datei (eigener Weg), story, wegbild, html_legacy gibt es nur im Import. */
  var ARTEN = [
    ['heading', 'Überschrift', 'Text', 'Titel mit Ebene 1 bis 3'], ['paragraph', 'Absatz', 'Text', 'Fliesstext'], ['kopf', 'Kopfzeile', 'Text', 'Zeile «BKU1 | LS …» oben auf der Seite'],
    ['list', 'Liste', 'Text', 'Aufzählung, Chips oder Legende'], ['steps', 'Schritte', 'Text', 'Nummerierte Schritte'], ['merken', 'Merken', 'Text', 'Merkkasten'],
    ['keyline', 'Merksatz', 'Text', 'Hervorgehobener Kernsatz'], ['kq', 'Kernfrage', 'Text', 'Frage, die die Seite führt'], ['src', 'Quelle', 'Text', 'Quellenzeile'],
    ['goto', 'Verweis', 'Text', 'Hinweis mit Seitenverweis'], ['textbox', 'Textfeld', 'Text', 'Rahmen mit Text'],
    ['band', 'Kopfband', 'Seitenaufbau', 'Band «AUFTRAG», «WISSEN», «LÖSUNG»'], ['lzbar', 'Lernziel', 'Seitenaufbau', 'Lernziel-Leiste'], ['meta', 'Zeit und Sozialform', 'Seitenaufbau', 'Zeit, Sozialform, Material'],
    ['agenda', 'Agenda', 'Seitenaufbau', 'Wegweiser mit Stationen'], ['inhaltsverzeichnis', 'Inhaltsverzeichnis', 'Seitenaufbau', 'Aus den Überschriften'], ['thfoot', 'Fuss einer Wissensseite', 'Seitenaufbau', 'Mehr wissen, Weiter'],
    ['end', 'Fertig, wenn', 'Aufgaben', 'Kästchen, Schneller fertig, Hilfe'], ['notes', 'Notizfeld', 'Aufgaben', 'Feld zum Schreiben'], ['refl', 'Reflexion', 'Aufgaben', 'Fragen mit Schreibfeld'],
    ['ticktable', 'Ankreuztabelle', 'Aufgaben', 'Tabelle mit Kästchen'], ['textfield', 'Antwortfeld', 'Aufgaben', 'Einzelnes Schreibfeld'], ['scale', 'Skala', 'Aufgaben', 'Stufen sicher bis noch nicht'], ['table', 'Tabelle', 'Aufgaben', '2 Spalten, 3 Zeilen'],
    ['karten', 'Karten', 'Gestaltung', 'Karten mit Kopf, Frage, Text'], ['tiles', 'Kacheln', 'Gestaltung', 'Kacheln mit Titel'], ['kette', 'Kette', 'Gestaltung', 'Glieder mit Pfeilen'],
    ['image', 'Bild', 'Gestaltung', 'Bilddatei wählen']
  ].map(function (a) { return { id: a[0], name: a[1], gruppe: a[2], hinweis: a[3] }; });
  H.arten = function () { return kopie(ARTEN); };
  function artName(id) { for (var i = 0; i < ARTEN.length; i++) if (ARTEN[i].id === id) return ARTEN[i].name; return id; }

  /* Neuer Baustein mit Startinhalt. geber: Id-Geber (idGeber(doc)); ohne Angabe wird einer für das offene Dokument gebaut. */
  function baueBlock(art, doc, geber, varianteBand) {
    if (!ANFANG[art]) return null;
    geber = geber || idGeber(doc);
    var a = ANFANG[art]({ doc: doc, id: geber });
    var b = { id: geber('b'), typ: 'lp', art: art, props: a.props };
    if (a.felder) b.felder = a.felder;
    var sym = SYMBOLE[art];
    if (sym) Object.keys(sym).forEach(function (key) {
      var s = symbolAus(doc, art, key, art === 'band' ? varianteBand : null) || (art === 'band' ? symbolAus(doc, art, key, null) : null);
      if (s) { if (!b.props.symbole) b.props.symbole = {}; b.props.symbole[key] = s; }
    });
    return b;
  }
  H.neuerBlock = function (art, doc) { doc = doc || LW.zustand.doc; return baueBlock(art, doc, null); };

  /* ---------- Auswahl und Ziel ---------- */
  function gewaehlterBlockId() {
    var id = E.festGewaehlt && E.festGewaehlt();
    if (!id) { var a = E.auswahl(); id = a && a.blockIds && a.blockIds.length ? a.blockIds[a.blockIds.length - 1] : null; }
    return id;
  }
  function zielJetzt() {
    var id = gewaehlterBlockId(), f = id ? LW.block(id) : null;
    return { blockId: f ? id : null, seitenId: f ? f.seite.id : LW.zustand.seitenId };
  }
  function hauptRahmen(seite) {
    var r = null;
    (seite.rahmen || []).forEach(function (x) { if (!r && x.rolle === 'haupt' && Array.isArray(x.bloecke)) r = x; });
    (seite.rahmen || []).forEach(function (x) { if (!r && x.typ === 'text' && Array.isArray(x.bloecke)) r = x; });
    return r;
  }
  /* Auswahl wiederherstellen: der Baustein ist als Ganzes gewählt (Tasten wirken gleich weiter) */
  function waehle(blockId) {
    var f = LW.block(blockId); if (!f) return;
    LW.zustand.seitenId = f.seite.id;
    E.zeige(f.seite.id, blockId);
    var b = document.querySelector('#lw-seiten [data-block="' + blockId + '"]');
    if (!b || !b.parentNode) return;
    var rEl = b.parentNode; if (rEl.focus) rEl.focus({ preventScroll: true });
    var i = Array.prototype.indexOf.call(rEl.childNodes, b), r = document.createRange();
    r.setStart(rEl, i); r.setEnd(rEl, i + 1);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }

  /* ---------- Bausteine einfügen, verschieben, duplizieren, löschen ---------- */
  function setzeBlockEin(erzeuge, titel, ziel) {
    ziel = ziel || zielJetzt();
    var neu = null;
    var ok = LW.aendern(titel, function (doc) {
      var seite = null, rahmen = null, pos = null;
      if (ziel.blockId) { var f = LW.block(ziel.blockId); if (f) { seite = f.seite; rahmen = f.rahmen; pos = f.index + 1; } }
      if (!seite) { seite = LW.seite(ziel.seitenId) || doc.seiten[0]; rahmen = hauptRahmen(seite); }
      if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Rahmen für den Baustein.');
      if (pos == null) pos = rahmen.bloecke.length;
      var b = erzeuge(doc); if (!b) throw new Error('Diesen Baustein gibt es nicht.');
      var nb = rahmen.bloecke.slice(); nb.splice(pos, 0, b); rahmen.bloecke = nb; neu = b.id;
    });
    if (ok && neu) waehle(neu);
    return ok && neu ? neu : false;
  }
  H.einfuegen = function (art, ziel) {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (art === 'image') return bildEinfuegen(ziel);
    if (!ANFANG[art]) { ui.toast('«' + art + '» lässt sich nicht neu einfügen.', 'hinweis'); return false; }
    var id = setzeBlockEin(function (doc) { return baueBlock(art, doc, null); }, artName(art) + ' einfügen', ziel);
    if (id) LW.melde('lp-baustein', { art: art, id: id });
    return id;
  };

  /* Bild: Dateidialog, dann ein Baustein «image»; das Bild liegt in LW.medien, im Dokument steht sein Name unter doc.lernpfad.medien */
  function hex(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
  function bildEinfuegen(ziel) {
    ziel = ziel || zielJetzt();
    Array.prototype.forEach.call(document.querySelectorAll('input[data-lp-datei]'), function (n) { n.remove(); });
    var eingabe = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', hidden: 'hidden' });
    eingabe.setAttribute('data-lp-datei', '');
    document.body.appendChild(eingabe);
    eingabe.addEventListener('cancel', function () { eingabe.remove(); });
    eingabe.addEventListener('change', function () {
      var datei = eingabe.files && eingabe.files[0]; eingabe.remove();
      if (datei) legeBildAn(datei, ziel).catch(function (e) { (ui.fehler ? ui.fehler('Das Bild liess sich nicht einfügen', e) : ui.toast('Das Bild liess sich nicht einfügen.', 'fehler')); });
    });
    eingabe.click();
    return true;
  }
  function legeBildAn(datei, ziel) {
    return LW.medien.ausBlob(datei, datei.name).then(function (m) { return LW.medien.speichere(m); }).then(function (medium) {
      var rohe = medium.b64 ? Uint8Array.from(atob(medium.b64), function (c) { return c.charCodeAt(0); }) : new Uint8Array(0);
      var ende = medium.typ === 'image/png' ? 'png' : medium.typ === 'image/gif' ? 'gif' : medium.typ === 'image/webp' ? 'webp' : 'jpg';
      var hash = window.crypto && window.crypto.subtle ? window.crypto.subtle.digest('SHA-256', rohe).then(hex) : Promise.resolve(LW.neueId('x').replace(/[^a-z0-9]/g, ''));
      return hash.then(function (h) {
        var name = 'sha256-' + h + '.' + ende;
        return setzeBlockEin(function (doc) {
          doc.lernpfad.medien = doc.lernpfad.medien || {}; doc.lernpfad.medien[name] = medium.id;
          return { id: idGeber(doc)('b'), typ: 'lp', art: 'image', props: { bild: { asset: name }, alt: '' } };
        }, 'Bild einfügen', ziel);
      });
    });
  }

  function gewaehlterLp(meldung) {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return null; }
    var id = gewaehlterBlockId() || merkId(), f = id ? LW.block(id) : null;
    if (!f || f.block.typ !== 'lp') { if (meldung !== false) ui.toast('Wähle zuerst einen Baustein auf der Seite.', 'hinweis'); return null; }
    return f;
  }
  H.verschieben = function (richtung) {
    var f = gewaehlterLp(); if (!f) return false;
    var id = f.block.id, ziel = f.index + richtung, n = f.rahmen.bloecke.length;
    if (ziel < 0 || ziel >= n) { ui.toast(richtung < 0 ? 'Das ist schon der erste Baustein.' : 'Das ist schon der letzte Baustein.', 'hinweis'); return false; }
    var ok = LW.aendern('Baustein ' + (richtung < 0 ? 'nach oben' : 'nach unten'), function () {
      var g = LW.block(id); var nb = g.rahmen.bloecke.slice(); var b = nb.splice(g.index, 1)[0]; nb.splice(g.index + richtung, 0, b); g.rahmen.bloecke = nb;
    });
    if (ok) waehle(id);
    return ok;
  };
  /* Neue Feld-Ids für eine Kopie: jede Feld-Id des Bausteins wird ersetzt, auch die Verweise darauf in props */
  function feldIdsErneuern(b, geber) {
    if (!Array.isArray(b.felder) || !b.felder.length) return;
    var karte = {};
    b.felder.forEach(function (f) { var n = geber('f'); karte[f.id] = n; f.id = n; });
    (function geh(x, tr, k) {
      if (Array.isArray(x)) { x.forEach(function (v, i) { if (typeof v === 'string' && karte[v]) x[i] = karte[v]; else geh(v); }); return; }
      if (x && typeof x === 'object') Object.keys(x).forEach(function (key) { var v = x[key]; if (typeof v === 'string' && karte[v]) x[key] = karte[v]; else geh(v); });
    })(b.props);
  }
  H.duplizieren = function () {
    var f = gewaehlterLp(); if (!f) return false;
    var id = f.block.id, neu = null;
    var ok = LW.aendern('Baustein duplizieren', function (doc) {
      var g = LW.block(id), geber = idGeber(doc), b = kopie(g.block);
      b.id = geber('b'); feldIdsErneuern(b, geber);
      var nb = g.rahmen.bloecke.slice(); nb.splice(g.index + 1, 0, b); g.rahmen.bloecke = nb; neu = b.id;
    });
    if (ok && neu) waehle(neu);
    return ok && neu ? neu : false;
  };
  H.loeschen = function () {
    var f = gewaehlterLp(); if (!f) return false;
    var id = f.block.id, nachbar = f.rahmen.bloecke[f.index + 1] || f.rahmen.bloecke[f.index - 1] || null, nid = nachbar ? nachbar.id : null;
    var ok = LW.aendern('Baustein löschen', function () { var g = LW.block(id); var nb = g.rahmen.bloecke.slice(); nb.splice(g.index, 1); g.rahmen.bloecke = nb; });
    if (ok && nid) waehle(nid);
    if (ok) (ui.geloescht ? ui.geloescht('Baustein gelöscht.') : ui.toast('Baustein gelöscht.', 'ok'));
    return ok;
  };
  LW.befehl('lp.baustein.hoch', { titel: 'Baustein nach oben', kuerzel: '⌥⇧↑', aktiv: lpAktiv, ausfuehren: function () { return H.verschieben(-1); } });
  LW.befehl('lp.baustein.runter', { titel: 'Baustein nach unten', kuerzel: '⌥⇧↓', aktiv: lpAktiv, ausfuehren: function () { return H.verschieben(1); } });
  LW.befehl('lp.baustein.duplizieren', { titel: 'Baustein duplizieren', kuerzel: '⇧⌘D', aktiv: lpAktiv, ausfuehren: function () { return H.duplizieren(); } });
  LW.befehl('lp.baustein.loeschen', { titel: 'Baustein löschen', kuerzel: '⇧⌘⌫', aktiv: lpAktiv, ausfuehren: function () { return H.loeschen(); } });
  /* Chrome nimmt die Auswahl eines ganzen Bausteins mit Schreibfeldern schon beim Druck auf Umschalt, Strg oder Alt zurück. Darum merkt sich das Modul,
     welcher Baustein zuletzt gewählt war (Schreibmarke darin oder als Ganzes), und nimmt ihn für Tasten und Befehle, solange keine Auswahl mehr da ist. */
  var merk = null;
  document.addEventListener('selectionchange', function () {
    if (!lpDoc()) return;
    var id = gewaehlterBlockId0(), f = id ? LW.block(id) : null;
    if (f && f.block.typ === 'lp') merk = { id: id, ganz: !!(E.festGewaehlt && E.festGewaehlt()) };
  });
  function gewaehlterBlockId0() {
    var id = E.festGewaehlt && E.festGewaehlt();
    if (!id) { var a = E.auswahl(); id = a && a.blockIds && a.blockIds.length ? a.blockIds[a.blockIds.length - 1] : null; }
    return id;
  }
  function ohneAuswahl() { var s = window.getSelection(); return !s || !s.rangeCount; }
  function merkId() { return merk && LW.block(merk.id) && ohneAuswahl() ? merk.id : null; }
  /* Tasten im Capture-Phase-Hörer: sie kommen vor dem Kern und vor dem Textfeld-Hörer des Lernpfad-Zeichners (der alles im Text für sich nimmt) */
  document.addEventListener('keydown', function (e) {
    if (!lpDoc() || LW.zustand.modus !== 'bearbeiten' || LW.zustand.ansicht !== 'editor') return;
    var tg = e.target; if (!tg || !tg.closest || !tg.closest('#lw-seiten') || document.querySelector('.lw-schleier')) return;
    var mod = e.metaKey || e.ctrlKey, pfeil = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    var dup = mod && e.shiftKey && !e.altKey && (e.code === 'KeyD' || String(e.key).toLowerCase() === 'd');
    var ganz = !!(E.festGewaehlt && E.festGewaehlt()) || (ohneAuswahl() && merk && merk.ganz);
    var hoch = pfeil && e.shiftKey && ((e.altKey && !mod) || (mod && !e.altKey && ganz));   // ⌘⇧↑/↓ nur bei als Ganzes gewähltem Baustein (sonst wählt es Text)
    var weg = mod && e.shiftKey && !e.altKey && (e.key === 'Backspace' || e.key === 'Delete');   // Entf auf einem als Ganzes gewählten Baustein löscht der Editor; Chrome gibt diese Auswahl bei Bausteinen mit Schreibfeldern aber sofort frei
    if (!hoch && !dup && !weg) return;
    if (!gewaehlterLp(false)) return;
    e.preventDefault(); e.stopPropagation();
    if (weg) LW.fuehreAus('lp.baustein.loeschen'); else if (dup) LW.fuehreAus('lp.baustein.duplizieren'); else LW.fuehreAus(e.key === 'ArrowUp' ? 'lp.baustein.hoch' : 'lp.baustein.runter');
  }, true);

  /* ---------- Bausteine mit der Maus umordnen (F477) ----------
     Ein Griff ausserhalb des Textes (ein Element im body, nicht im bearbeitbaren Dokument) erscheint am Rand des Bausteins unter der Maus. Nur der Griff ist ziehbar,
     darum bleiben Tippen und Markieren im Text unberührt. Beim Ziehen zeigt eine Linie die Einfügestelle; verschoben wird nur innerhalb des Rahmens einer
     Seite (nicht zwischen Seiten). Der Weg ist derselbe wie bei «nach oben/unten»: LW.aendern, ein Rückgängig-Schritt «Baustein verschieben». */
  /* Lesen über LW.rahmenBloecke (Prüfregel NX-03 in ma-objekte); auf Ständen ohne diese Funktion direkt. Schreiben nur so: Kopie ändern, dann die ganze Liste zuweisen. */
  function bloeckeLesen(r) { return LW.rahmenBloecke ? LW.rahmenBloecke(r) : r.bloecke || []; }
  H.verschiebeZu = function (id, zielId, davor) {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var q = LW.block(id), z = LW.block(zielId);
    if (!q || !z || id === zielId || q.block.typ !== 'lp' || q.rahmen.id !== z.rahmen.id) return false;
    var ids = bloeckeLesen(q.rahmen).map(function (b) { return b.id; }), von = ids.indexOf(id);
    ids.splice(von, 1);
    var nach = ids.indexOf(zielId) + (davor ? 0 : 1);
    if (nach === von) return false;   // bleibt an derselben Stelle: kein Schritt im Verlauf
    var ok = LW.aendern('Baustein verschieben', function () {
      var a = LW.block(id), nb = bloeckeLesen(a.rahmen).slice(), b = nb.splice(a.index, 1)[0], p = -1;
      nb.forEach(function (x, i) { if (x.id === zielId) p = i; });
      nb.splice(p + (davor ? 0 : 1), 0, b); a.rahmen.bloecke = nb;
    });
    if (ok) waehle(id);
    return ok;
  };
  (function ziehen() {
    var griff = null, marke = null, ueber = null, ausTimer = 0, zug = null;   // zug: { id, rahmenEl, ziel: { id, davor, el } | null }
    function kannZiehen() { return lpDoc() && !LW.gesperrt() && LW.zustand.ansicht === 'editor'; }
    function blockEl(n) {
      var b = n && n.closest ? n.closest('[data-block][data-typ="lp"]') : null;
      return b && b.parentNode && b.parentNode.hasAttribute && b.parentNode.hasAttribute('data-rahmen') ? b : null;
    }
    function griffEl() {
      if (griff) return griff;
      griff = el('div', { class: 'lw-lpd-griff', draggable: 'true', role: 'button', 'aria-label': 'Baustein ziehen', title: 'Baustein ziehen (oder Alt+Umschalt+↑/↓)', text: '⠿', hidden: 'hidden' });
      griff.addEventListener('mouseenter', function () { clearTimeout(ausTimer); });
      griff.addEventListener('mouseleave', verberge);
      griff.addEventListener('dragstart', function (e) {
        var b = ueber && document.querySelector('#lw-seiten [data-block="' + ueber + '"]');
        if (!b || !kannZiehen()) { e.preventDefault(); return; }
        zug = { id: ueber, rahmenEl: b.parentNode, ziel: null };
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', ueber); e.dataTransfer.setDragImage(b, 8, 8); } catch (err) { /* egal */ }
        document.body.classList.add('lw-lpd-zieht');
      });
      griff.addEventListener('dragend', aufraeumen);
      document.body.appendChild(griff);
      return griff;
    }
    function markeEl() {
      if (!marke) { marke = el('div', { class: 'lw-lpd-marke', hidden: 'hidden', 'aria-hidden': 'true' }); document.body.appendChild(marke); }
      return marke;
    }
    function verberge() { clearTimeout(ausTimer); ausTimer = setTimeout(function () { if (griff && !zug) griff.hidden = true; }, 200); }
    function zeigeGriff(b) {
      if (!kannZiehen()) { if (griff) griff.hidden = true; return; }
      var r = b.getBoundingClientRect(), g = griffEl();
      ueber = b.getAttribute('data-block');
      g.style.left = Math.max(2, r.left - 26) + 'px'; g.style.top = Math.max(2, r.top) + 'px';
      g.hidden = false;
    }
    function aufraeumen() {
      zug = null; document.body.classList.remove('lw-lpd-zieht');
      if (marke) marke.hidden = true;
      if (griff) griff.hidden = true;
    }
    function zielFuer(y) {
      var bs = Array.prototype.filter.call(zug.rahmenEl.children, function (c) { return c.hasAttribute && c.hasAttribute('data-block'); }), z = null;
      bs.forEach(function (c) { if (!z) { var r = c.getBoundingClientRect(); if (y < r.top + r.height / 2) z = { id: c.getAttribute('data-block'), davor: true, el: c }; } });
      if (!z && bs.length) { var l = bs[bs.length - 1]; z = { id: l.getAttribute('data-block'), davor: false, el: l }; }
      return z;
    }
    document.addEventListener('mouseover', function (e) {
      if (zug || !lpDoc() || LW.zustand.ansicht !== 'editor') return;
      var b = blockEl(e.target);
      if (b && e.target.closest('#lw-seiten')) { clearTimeout(ausTimer); zeigeGriff(b); }
      else if (griff && !griff.hidden && e.target !== griff) verberge();
    });
    window.addEventListener('scroll', function () { if (griff && !zug) griff.hidden = true; }, true);
    document.addEventListener('dragover', function (e) {
      if (!zug) return;
      var seite = e.target.closest && e.target.closest('.lw-seite');
      if (!seite || seite !== zug.rahmenEl.closest('.lw-seite')) { zug.ziel = null; if (marke) marke.hidden = true; return; }   // nicht zwischen Seiten
      var z = zielFuer(e.clientY); zug.ziel = z;
      if (!z) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      var r = z.el.getBoundingClientRect(), m = markeEl();
      m.style.left = r.left + 'px'; m.style.width = r.width + 'px'; m.style.top = (z.davor ? r.top - 2 : r.bottom) + 'px'; m.hidden = false;
   }, true);
    document.addEventListener('drop', function (e) {
      if (!zug) return;
      var z = zug.ziel, id = zug.id;
      if (z) e.preventDefault();
      aufraeumen();
      if (z) H.verschiebeZu(id, z.id, z.davor);
   }, true);
  })();

  /* ---------- Fenster «Baustein einfügen» ---------- */
  function bausteinFenster() {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var ziel = zielJetzt(), api = null, gruppen = {}, reihe = [];
    ARTEN.forEach(function (a) { if (!gruppen[a.gruppe]) { gruppen[a.gruppe] = []; reihe.push(a.gruppe); } gruppen[a.gruppe].push(a); });
    var inhalt = el('div', { class: 'lw-lpe' }, reihe.map(function (name) {
      return el('section', { class: 'lw-lpe-gruppe' }, [el('h3', { text: name }), el('div', { class: 'lw-lpe-raster' }, gruppen[name].map(function (a) {
        return el('button', { type: 'button', class: 'lw-lpe-knopf lw-wahlkarte', data: { art: a.id }, title: a.hinweis,
          on: { click: function () { api.schliessen(); H.einfuegen(a.id, ziel); } } },
          [el('strong', { text: a.name }), el('small', { text: a.hinweis })]);
      }))]);
    }));
    api = ui.dialog({ titel: 'Baustein einfügen', breite: 720, klasse: 'lw-dialog--lpe', inhalt: inhalt, knoepfe: [{ text: 'Abbrechen', art: 'ghost' }] });
    return true;
  }

  /* ---------- Die 16 Seitenvorlagen ---------- */
  var VORLAGEN = [
    ['titelseite', 'Titel', 'Titelseite ohne Rahmen', false], ['landkarte', 'Landkarte', 'Advance Organizer: Überblick über die Teile', true],
    ['inhaltsverzeichnis', 'Inhaltsverzeichnis', 'Verzeichnis aus den Überschriften', true], ['kapitel', 'Kapitel', 'Kapitelseite mit Einstieg', true],
    ['auftakt', 'Auftakt', 'Beginn eines Teils: Lernziele, Rück- und Ausblick', true], ['praxissituation', 'Praxissituation', 'Fall mit Fragen', true],
    ['wegweiser', 'Wegweiser', 'Agenda des Teils', true], ['auftrag', 'Einstieg/Auftrag', 'Auftrag mit Schritten und «Fertig, wenn»', true],
    ['wissen', 'Wissen (Folienstil)', 'Wissensseite mit Kernfrage', true], ['zusammenfassung', 'Zusammenfassung', 'Wissen kurz gefasst', true],
    ['ergebnissicherung', 'Ergebnissicherung', 'Ergebnisse festhalten', true], ['lerncheck', 'Lerncheck', 'Selbsteinschätzung mit Skala', true],
    ['loesung', 'Lösung', 'Lösung zu einem Auftrag, für Lernende und Lehrperson', true], ['nachschlagen', 'Nachschlagen', 'Einstieg in den Nachschlageteil', true],
    ['glossar', 'Glossar', 'Begriffe und Definitionen', true], ['literatur', 'Literatur', 'Quellen und Literatur', true]
  ].map(function (v) { return { id: v[0], name: v[1], beschreibung: v[2], rahmen: v[3] }; });
  var ZAEHLT = { auftrag: 'auftrag', wissen: 'wissen', loesung: 'loesung' };   // wie ZAEHLT_VORLAGE im Studio (Seite aus Vorlage zählt mit)
  H.vorlagen = function () { return VORLAGEN.map(function (v) { return { id: v.id, name: v.name, beschreibung: v.beschreibung }; }); };
  function vorlage(id) { for (var i = 0; i < VORLAGEN.length; i++) if (VORLAGEN[i].id === id) return VORLAGEN[i]; return null; }

  /* Grundbausteine je Vorlage (Reihenfolge und Varianten aus den typischen Seiten der Referenz). Eintrag: [art, anpassung(props, k)] */
  function tag(text, mitNummer) { var l = [{ text: text }]; if (mitNummer) l.push({ nummer: { form: 'kuerzel' } }); return { absaetze: [{ laeufe: l }] }; }
  function bandB(text, nummer, variante, titel) { return ['band', function (p) { p.tag = tag(text, nummer); p.variante = variante; if (titel) p.titel = txt(titel); }, variante]; }
  function kopfB() { return ['kopf', function (p, k) { var t = kopfText(k.doc); if (t) p.text = t; }]; }
  function kopfText(doc) {   // die Kopfzeile «BKU1 | LS …» eines vorhandenen Kopf-Bausteins übernehmen
    var t = null;
    ((doc && doc.seiten) || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (!t && b.typ === 'lp' && b.art === 'kopf' && b.props && klar(b.props.text).trim()) t = kopie(b.props.text); }); }); });
    return t;
  }
  function h(ebene, text, extra) { return ['heading', function (p) { p.ebene = ebene; p.text = txt(text); if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; }); }]; }
  function nur(art, fn) { return [art, fn || function () {}]; }
  var AUFBAU = {
    titelseite: [h(1, ''), nur('paragraph')],
    landkarte: [kopfB(), h(1, 'Landkarte'), nur('paragraph', function (p) { p.variante = ['more']; }), h(2, ''), nur('list', function (p) { p.variante = ['legend']; p.koepfe = [{ ton: 'w', titel: txt('Wissen') }]; })]   /* M-07: Legende braucht je Eintrag einen Kopf (Ton w|wi|a|lo); Symbol gibt der Zeichner vor. ENTWURF (David) */,
    inhaltsverzeichnis: [kopfB(), h(1, 'Inhaltsverzeichnis'), nur('inhaltsverzeichnis')],
    kapitel: [kopfB(), h(1, ''), nur('paragraph', function (p) { p.variante = ['intro']; p.lead = leer(); })],   // M-07: «intro» zeichnet den Lead
    auftakt: [kopfB(), h(1, ''), h(3, 'Heutige Lernziele: Ich kann …'), nur('lzbar'), nur('tiles', function (p) { p.variante = ['rb']; p.kacheln = [{ titel: txt('↶ RÜCKBLICK'), text: leer() }, { titel: txt('→ AUSBLICK'), text: leer() }]; })],
    praxissituation: [kopfB(), h(1, 'PRAXISSITUATION', { variante: 'story-h', ebene: undefined }), nur('paragraph'), h(3, 'Fragen'),
      nur('karten', function (p, k) { var f = []; var a = fid(k, f, 'text'), b = fid(k, f, 'text'); p.variante = ['qa']; p.karten = [{ kopf: txt('1'), text: leer(), feld: a }, { kopf: txt('2'), text: leer(), feld: b }]; k.felder = f; })],
    wegweiser: [kopfB(), h(1, '', { variante: 'ww-top', ueber: txt('WEGWEISER'), datum: leer() }), nur('agenda', function (p) {
      p.beschriftungen = { jetzt: txt('Jetzt'), naechstes: txt('als Nächstes') }; p.punkte = [{ titel: txt('Einstieg'), text: leer(), zustand: 'jetzt' }]; })],
    auftrag: [bandB('AUFTRAG ', true, 'a'), nur('lzbar'), nur('meta'), h(3, 'Schritte'), nur('steps'), nur('end')],
    wissen: [bandB('WISSEN ', true, 'wi'), nur('lzbar'), nur('kq'), h(3, ''), nur('paragraph'), nur('keyline', function (p) { p.variante = 'keyline'; }),
      nur('src', function (p) { p.variante = 'thsrc'; }), nur('thfoot')],
    zusammenfassung: [bandB('ZUSAMMENFASSUNG', false, 'wi'), nur('lzbar'), h(3, ''), nur('list'), nur('keyline', function (p) { p.variante = 'keyline'; }),
      nur('src', function (p) { p.variante = 'thsrc'; }), nur('thfoot')],
    ergebnissicherung: [bandB('ERGEBNISSICHERUNG', false, 'a'), nur('lzbar'), nur('meta'), h(3, 'Schritte'), nur('steps'),
      nur('karten', function (p, k) { var f = []; var a = fid(k, f, 'text'), b = fid(k, f, 'text'); p.variante = ['cards']; p.karten = [{ kopf: txt('Karte 1'), text: leer(), feld: a }, { kopf: txt('Karte 2'), text: leer(), feld: b }]; k.felder = f; }), nur('end')],
    lerncheck: [bandB('LERNCHECK', false, 'lo', 'Wo stehen Sie?'), nur('paragraph', function (p) { p.variante = ['small']; }),
      nur('scale', function (p) { p.stufen = ['SICHER', 'MEISTENS', 'UNSICHER', 'NOCH NICHT'].map(function (t) { return { titel: txt(t), text: leer() }; }); }),
      nur('paragraph', function (p) { p.variante = ['small']; p.text = txt('Kreuzen Sie pro Ziel eine Stufe an.'); }),
      nur('ticktable', function (p, k) { var f = [], a = fid(k, f, 'kaestchen'), b = fid(k, f, 'kaestchen'); p.kopf = [txt('Ich kann …'), txt('sicher')]; p.variante = ['lc']; p.zeilen = [{ text: leer(), felder: [a, b] }]; k.felder = f; }),
      nur('refl', function (p, k) { var f = [], a = fid(k, f, 'text'), b = fid(k, f, 'text'); p.eintraege = [{ beschriftung: txt('Wichtigste Erkenntnisse'), feld: a }, { beschriftung: txt('Das möchte ich vertiefen'), feld: b }]; k.felder = f; })],
    loesung: [bandB('LÖSUNG', false, 'lo'), nur('paragraph'), nur('keyline', function (p) { p.variante = 'key'; }), nur('goto', function (p) { p.variante = 'zurueck'; p.text = txt('↩ Zurück zum Auftrag'); })],
    /* M-07: «nachhead» zeichnet eine Überzeile (ueber); Inhalt leer, ENTWURF (David) */
    nachschlagen: [kopfB(), h(1, 'Nachschlagen', { variante: 'nachhead', zusatz: leer(), ueber: leer() }), nur('paragraph')],
    glossar: [bandB('NACHSCHLAGEN', false, 'wi', 'Glossar'), nur('table', function (p) {
      p.stil = 'gl'; p.variante = []; p.zeilen = [['Fachbegriff', 'Definition'], ['', ''], ['', '']].map(function (z) { return { zellen: z.map(function (t) { return { text: txt(t) }; }) }; }); })],
    literatur: [bandB('NACHSCHLAGEN', false, 'wi', 'Literatur'), nur('list', function (p) { p.variante = ['lit']; p.eintraege = [leer(), leer()]; p.spalten = [1, 1]; })]   // M-07: Literaturliste in zwei Spalten (Summe = Einträge)
  };
  function aufbauBloecke(vid, doc, geber, zone) {
    return (AUFBAU[vid] || []).map(function (e) {
      var art = e[0], b = baueBlock(art, doc, geber, e[2]);
      var k = { doc: doc, id: geber, felder: null };
      if (e[1]) e[1](b.props, k);
      if (k.felder) b.felder = k.felder;   // Bausteine mit eigenen Feldern ersetzen die Felder des Startinhalts
      Object.keys(b.props).forEach(function (key) { if (b.props[key] === undefined) delete b.props[key]; });
      if (art === 'heading' && vid === 'wegweiser' && zone) b.props.ueber = txt('WEGWEISER · ' + zone.toUpperCase());
      return b;
    });
  }
  /* Neue Seite (LW-Modell): seite.lp trägt die Studio-Seitenfelder, der Hauptrahmen die Bausteine. optionen { zone: Zonen-Id oder null, id } */
  H.neueSeite = function (vid, doc, optionen) {
    doc = doc || LW.zustand.doc; optionen = optionen || {};
    var v = vorlage(vid); if (!v) throw new Error('Diese Seitenvorlage gibt es nicht.');
    var geber = idGeber(doc), sid = optionen.id || geber('p');
    var zone = optionen.zone === undefined ? null : optionen.zone;
    var zt = null; zonenVon(doc).forEach(function (z) { if (z.id === zone) zt = z.titel; });
    var lp = { id: sid, vorlage: v.id, modus: 'auto', zone: zone, label: v.name };
    if (ZAEHLT[v.id]) lp.zaehlt = ZAEHLT[v.id];
    var bloecke = aufbauBloecke(v.id, doc, geber, zt);
    var b = doc.format && doc.format.b || 210, hh = doc.format && doc.format.h || 297;
    return { id: sid, layout: 'text', lp: lp, rahmen: [{ id: 'r_' + sid, typ: 'text', platzhalter: null, rolle: 'haupt', x: 0, y: 0, b: b, h: hh, bloecke: bloecke }], notizen: '' };
  };
  /* Zone einer neuen Seite wie im Studio: die Zone der Seite davor; eine Seite mit Rahmen braucht eine Zone (die der folgenden, sonst die erste) */
  function zoneFuerNeue(doc, vid, nachIndex) {
    var v = vorlage(vid), vor = doc.seiten[nachIndex] || null, zone = vor && vor.lp ? vor.lp.zone || null : null;
    if (v && !v.rahmen) return null;
    if (!zone) { var nach = doc.seiten[nachIndex + 1]; zone = nach && nach.lp && nach.lp.zone || (zonenVon(doc)[0] || {}).id || null; }
    return zone;
  }
  H.seiteEinfuegen = function (vid, zoneId) {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var v = vorlage(vid); if (!v) { ui.toast('Diese Seitenvorlage gibt es nicht.', 'hinweis'); return false; }
    var neuId = null, nach = LW.seitenNr(LW.zustand.seitenId);
    var ok = LW.aendern('Neue Seite aus Vorlage «' + v.name + '»', function (doc) {
      var i = nach < 0 ? doc.seiten.length - 1 : nach;
      var zone = zoneId === undefined ? zoneFuerNeue(doc, vid, i) : zoneId;
      var s = H.neueSeite(vid, doc, { zone: zone }); doc.seiten.splice(i + 1, 0, s); neuId = s.id;
    });
    if (ok && neuId) { LW.zustand.seitenId = neuId; E.zeige(neuId); LW.melde('lp-seite', { id: neuId, vorlage: vid }); }
    return ok && neuId ? neuId : false;
  };
  function seitenFenster() {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, aktuell = LW.seite(LW.zustand.seitenId), api = null;
    var zonen = zonenVon(doc), zoneWahl = el('select', { class: 'lw-eingabe', 'aria-label': 'Zone der neuen Seite' }, [el('option', { value: '', text: 'wie Vorlage und Nachbarseite' })].concat(
      zonen.map(function (z) { return el('option', { value: z.id, text: z.titel || z.id }); })));
    var liste = el('div', { class: 'lw-lpe-raster' }, VORLAGEN.map(function (v) {
      return el('button', { type: 'button', class: 'lw-lpe-knopf lw-wahlkarte', data: { vorlage: v.id }, on: { click: function () {
        var z = zoneWahl.value; api.schliessen(); if (LW.seite(aktuell && aktuell.id)) LW.zustand.seitenId = aktuell.id;
        H.seiteEinfuegen(v.id, z ? z : (v.rahmen ? undefined : null)); } } }, [el('strong', { text: v.name }), el('small', { text: v.beschreibung })]);
    }));
    var inhalt = el('div', { class: 'lw-lpe' }, [el('p', { text: 'Die neue Seite kommt nach der aktuellen Seite.' }), el('label', { class: 'lw-feld' }, [el('span', { text: 'Zone' }), zoneWahl]), liste]);
    api = ui.dialog({ titel: 'Neue Seite aus Vorlage', breite: 720, klasse: 'lw-dialog--lpe', inhalt: inhalt, knoepfe: [{ text: 'Abbrechen', art: 'ghost' }] });
    return true;
  }
  LW.befehl('lp.baustein.einfuegen', { titel: 'Baustein einfügen (Lernpfad)', aktiv: lpAktiv, ausfuehren: function (art) { return typeof art === 'string' && art ? H.einfuegen(art) : bausteinFenster(); } });
  LW.befehl('lp.seite.neu', { titel: 'Neue Seite aus Vorlage (Lernpfad)', aktiv: lpAktiv, ausfuehren: function (vid) { return typeof vid === 'string' && vid ? H.seiteEinfuegen(vid) : seitenFenster(); } });

  /* ---------- Seiteneigenschaften: Zone und Beschriftung ---------- */
  LW.befehl('lp.seite.eigenschaften', { titel: 'Seite im Lernpfad: Zone und Beschriftung', aktiv: lpAktiv, ausfuehren: function () {
    var s = LW.seite(LW.zustand.seitenId); if (!s || !s.lp) { ui.toast('Diese Seite gehört nicht zum Lernpfad.', 'hinweis'); return false; }
    var id = s.id, lp = s.lp;
    var label = el('input', { class: 'lw-eingabe', type: 'text', value: lp.label || '', 'aria-label': 'Beschriftung der Seite' });
    var zone = el('select', { class: 'lw-eingabe', 'aria-label': 'Zone der Seite' }, [el('option', { value: '', text: 'keine Zone' })].concat(
      zonenVon(LW.zustand.doc).map(function (z) { return el('option', { value: z.id, text: z.titel || z.id }); })));
    zone.value = lp.zone || '';
    ui.dialog({ eingabe: true, titel: 'Seite im Lernpfad', breite: 460, inhalt: el('div', { class: 'lw-feldgruppe' }, [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Beschriftung' }), label]), el('label', { class: 'lw-feld' }, [el('span', { text: 'Zone' }), zone])]),
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () {
        LW.aendern('Seite im Lernpfad ändern', function () { var x = LW.seite(id); x.lp.label = label.value; x.lp.zone = zone.value || null; });
      } }] });
  } });

  /* ---------- Teile und Zonen ---------- */
  function kk(zeichen, titel, aktion) { return el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', title: titel, 'aria-label': titel, text: zeichen, on: { click: aktion } }); }
  function zonenFenster() {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, zonen = kopie(zonenVon(doc)), api = null, wurzel = el('div', { class: 'lw-lpz' });
    function seitenDer(zid) { return doc.seiten.filter(function (s) { return s.lp && (s.lp.zone || null) === zid; }); }
    function seitenName(s) {
      var t = ''; (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (!t && b.typ === 'lp' && b.art === 'heading' && b.props) t = klar(b.props.text).replace(/\s+/g, ' ').trim(); }); });
      return (s.lp.label || s.lp.vorlage || 'Seite') + (t ? ': ' + t.slice(0, 40) : '');
    }
    function eingabe(wert, beschriftung, bei) {
      var i = el('input', { class: 'lw-eingabe', type: 'text', value: wert || '', 'aria-label': beschriftung });
      i.addEventListener('input', function () { bei(i.value); });
      return i;
    }
    function zeichne() {
      wurzel.textContent = '';
      zonen.forEach(function (z, zi) {
        var teil = !!z.teil, kopf = el('div', { class: 'lw-lpz-kopf' }, [
          el('label', { class: 'lw-feld lw-lpz-titel' }, [el('span', { text: teil ? 'Teil' : 'Zone' }), eingabe(z.titel, 'Titel der Zone ' + (zi + 1), function (v) { z.titel = v; })])]);
        if (teil) kopf.appendChild(el('label', { class: 'lw-feld lw-lpz-datum' }, [el('span', { text: 'Datum' }), eingabe(klar(z.teil.datum), 'Datum von ' + (z.titel || 'Teil'), function (v) { z.teil.datum = txt(v); })]));
        var knoepfe = el('div', { class: 'lw-lpz-knoepfe' }, [
          kk('↑', 'Zone nach oben', function () { if (zi > 0) { zonen.splice(zi - 1, 0, zonen.splice(zi, 1)[0]); zeichne(); } }),
          kk('↓', 'Zone nach unten', function () { if (zi < zonen.length - 1) { zonen.splice(zi + 1, 0, zonen.splice(zi, 1)[0]); zeichne(); } }),
          kk('✕', 'Zone löschen', function () {
            if (seitenDer(z.id).length) { ui.toast('Diese Zone hat noch Seiten. Verschiebe sie zuerst in eine andere Zone.', 'hinweis'); return; }
            zonen.splice(zi, 1); zeichne(); })]);
        kopf.appendChild(knoepfe);
        var box = el('section', { class: 'lw-lpz-zone', data: { zone: z.id } }, [kopf]);
        if (teil) {
          var st = z.teil.stationen = z.teil.stationen || [], seiten = seitenDer(z.id);
          var tab = el('div', { class: 'lw-lpz-stationen' }, [el('h4', { text: 'Stationen (Reiter im Fuss)' })]);
          st.forEach(function (s, si) {
            var wahl = el('select', { class: 'lw-eingabe', 'aria-label': 'Seite der Station ' + (si + 1) }, [el('option', { value: '', text: '(keine Seite)' })].concat(
              seiten.map(function (p) { return el('option', { value: p.id, text: seitenName(p) }); })));
            if (s.seite && !seiten.some(function (p) { return p.id === s.seite; })) wahl.appendChild(el('option', { value: s.seite, text: s.seite + ' (andere Zone)' }));
            wahl.value = s.seite || '';
            wahl.addEventListener('change', function () { if (wahl.value) s.seite = wahl.value; else delete s.seite; });
            tab.appendChild(el('div', { class: 'lw-lpz-station', data: { station: String(si) } }, [
              eingabe(klar(s.name), 'Name der Station ' + (si + 1), function (v) { s.name = txt(v); }), wahl,
              kk('↑', 'Station nach oben', function () { if (si > 0) { st.splice(si - 1, 0, st.splice(si, 1)[0]); zeichne(); } }),
              kk('↓', 'Station nach unten', function () { if (si < st.length - 1) { st.splice(si + 1, 0, st.splice(si, 1)[0]); zeichne(); } }),
              kk('✕', 'Station löschen', function () { st.splice(si, 1); zeichne(); })]));
          });
          tab.appendChild(ui.knopf('Station hinzufügen', 'ghost', function () { st.push({ name: txt('Neue Station') }); zeichne(); }));
          box.appendChild(tab);
        }
        wurzel.appendChild(box);
      });
      wurzel.appendChild(el('div', { class: 'lw-lpz-neu' }, [
        ui.knopf('Teil hinzufügen', 'ghost', function () { var n = zonen.filter(function (z) { return z.teil; }).length + 1;
          zonen.push({ id: idGeber({ seiten: doc.seiten, lernpfad: { studio: { zonen: zonen } } })('z'), titel: 'Teil ' + n, teil: { datum: leer(), stationen: [] } }); zeichne(); }),
        ui.knopf('Zone hinzufügen', 'ghost', function () { zonen.push({ id: idGeber({ seiten: doc.seiten, lernpfad: { studio: { zonen: zonen } } })('z'), titel: 'Neue Zone' }); zeichne(); })]));
    }
    zeichne();
    api = ui.dialog({ eingabe: true, titel: 'Teile und Zonen', breite: 760, klasse: 'lw-dialog--lpz', inhalt: wurzel, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () { return H.setzeZonen(zonen); } }] });
    return true;
  }
  /* Zonen setzen (ein Rückgängig-Schritt); Seiten, die auf eine entfernte Zone zeigen, verlieren die Zone; Stationen auf fremde Seiten fallen nicht weg */
  H.setzeZonen = function (zonen) {
    var g = lpAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    return LW.aendern('Teile und Zonen ändern', function (doc) {
      var neu = kopie(zonen), da = {}; neu.forEach(function (z) { da[z.id] = 1; });
      if (!doc.lernpfad.studio) doc.lernpfad.studio = {};
      doc.lernpfad.studio.zonen = neu;
      doc.seiten.forEach(function (s) { if (s.lp && s.lp.zone && !da[s.lp.zone]) s.lp.zone = null; });
    });
  };
  LW.befehl('lp.zonen', { titel: 'Teile und Zonen bearbeiten', aktiv: lpAktiv, ausfuehren: zonenFenster });

  /* ---------- Seiten: Verschieben, Duplizieren, Löschen halten das Lernpfad-Modell stimmig ---------- */
  var seiteVerschieben0 = LW.seiteVerschieben;
  LW.seiteVerschieben = function (quelleId, zielIndex) {
    if (!lpDoc()) return seiteVerschieben0.apply(this, arguments);
    return LW.aendern('Seite verschieben', function (doc) {
      var von = LW.seitenNr(quelleId); if (von < 0) return;
      var s = doc.seiten.splice(von, 1)[0], i = Math.max(0, Math.min(doc.seiten.length, zielIndex));
      doc.seiten.splice(i, 0, s);
      /* über eine Teil-Grenze verschoben: die Seite übernimmt die Zone der Seite davor (Studio E P59); Titelseite und Seiten ohne Rahmen bleiben */
      var vor = doc.seiten[i - 1], v = s.lp && vorlage(s.lp.vorlage);
      if (s.lp && v && v.rahmen && vor && vor.lp && (vor.lp.zone || null) !== (s.lp.zone || null) && vor.lp.zone) s.lp.zone = vor.lp.zone;
    }, { seiten: [quelleId] });   // die verschobene Seite kann ihre Zone wechseln: ihr Stand gehört in den Rückgängig-Schritt
  };
  function stationenBereinigen(doc) {
    var da = {}; doc.seiten.forEach(function (s) { da[s.id] = 1; });
    zonenVon(doc).forEach(function (z) {
      if (z.teil && Array.isArray(z.teil.stationen)) z.teil.stationen = z.teil.stationen.filter(function (st) { return !st.seite || da[st.seite]; });
    });
  }
  function umhuelle(id, fn) {
    var def = LW.befehle[id];
    if (!def || def.lpUmhuellt === def.ausfuehren) return;
    var alt = def.ausfuehren;
    def.ausfuehren = function (arg) { return fn(alt, arg, def); };
    def.lpUmhuellt = def.ausfuehren;
  }
  function umhuelleAktiv(id, fn) {
    var def = LW.befehle[id]; if (!def || def.lpAktiv) return;
    var alt = def.aktiv; def.aktiv = function () { return lpDoc() ? fn() : (alt ? alt.apply(this, arguments) : true); }; def.lpAktiv = true;
  }
  /* Seite duplizieren (Lernpfad): Kopie direkt hinter der Seite, neue Seiten-, Rahmen-, Baustein- und Feld-Ids im Studio-Format; seite.lp.id folgt */
  H.seiteDuplizieren = function () {
    var id = LW.zustand.seitenId, neuId = null;
    var ok = LW.aendern('Seite duplizieren', function (doc) {
      var i = LW.seitenNr(id); if (i < 0) return;
      var geber = idGeber(doc), s = kopie(doc.seiten[i]);
      s.id = geber('p'); if (s.lp) s.lp.id = s.id;
      (s.rahmen || []).forEach(function (r) {
        r.id = r.rolle === 'haupt' ? 'r_' + s.id : geber('r');
        (r.bloecke || []).forEach(function (b) { b.id = geber('b'); if (b.typ === 'lp') feldIdsErneuern(b, geber); });
      });
      if (Array.isArray(s.animationen)) delete s.animationen;
      doc.seiten.splice(i + 1, 0, s); neuId = s.id;
    });
    if (ok && neuId) { LW.zustand.seitenId = neuId; E.zeige(neuId); }
    return ok && neuId ? neuId : false;
  };
  function installiere(id) {
    if (id === 'kasten.einfuegen') { umhuelle(id, function (alt, arg) { return lpDoc() ? (typeof arg === 'string' && arg ? H.einfuegen(arg) : bausteinFenster()) : alt(arg); }); umhuelleAktiv(id, lpAktiv); }
    else if (id === 'seitenvorlage.zeigen') { umhuelle(id, function (alt, arg) { return lpDoc() ? (typeof arg === 'string' && arg ? H.seiteEinfuegen(arg) : seitenFenster()) : alt(arg); }); umhuelleAktiv(id, lpAktiv); }
    else if (id === 'seite.neu') { umhuelle(id, function (alt, arg) { return lpDoc() ? (typeof arg === 'string' && vorlage(arg) ? H.seiteEinfuegen(arg) : seitenFenster()) : alt(arg); }); }
    else if (id === 'seite.duplizieren') {
      umhuelle(id, function (alt, arg) { return lpDoc() ? H.seiteDuplizieren() : alt(arg); });
    } else if (id === 'seite.loeschen') {
      umhuelle(id, function (alt, arg) {
        var r = alt(arg);
        if (r && lpDoc()) LW.aendern('Stationen bereinigen', stationenBereinigen, { anhaengen: true, seiten: [] });
        return r;
      });
    }
  }
  ['kasten.einfuegen', 'seitenvorlage.zeigen', 'seite.neu', 'seite.duplizieren', 'seite.loeschen'].forEach(installiere);
  LW.an('befehl-neu', function (def) { if (def && def.id) installiere(def.id); });   // 69-seitenvorlagen.js lädt nach diesem Modul und ersetzt seinen Befehl
})();

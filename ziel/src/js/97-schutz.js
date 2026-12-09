/* == 97-schutz.js: Dokument schützen (W16). Besitzer: Paket «Schützen» ==
   Modell (AUFBAU 18): doc.schutz = { art: 'alles' | 'felder', kennwort?: { salz, hash } }  (fehlt = kein Schutz)
     kennwort.hash = PBKDF2-SHA-256 über das Kennwort (UTF-8, NFC), 210'000 Runden, 32 Bytes; salz = 16 zufällige Bytes; beides Base64.
     Das Kennwort steht nie im Klartext im Dokument. Es schützt vor Versehen, nicht vor jemandem, der sich auskennt (der Dialog sagt das).
   Geschützt heisst: Nichts am Dokument lässt sich ändern. Bei art 'felder' lassen sich die Ausfüllfelder ausfüllen.
     Ausgefüllt wird in block.wert (Text bei Textfeldern, true bei Ankreuzfeldern; fehlt = leer). Ein Feld ausfüllen ist ein Rückgängig-Schritt.
   Rückgängig hebelt den Schutz nicht aus: Solange das Dokument geschützt ist, lassen sich nur ausgefüllte Felder zurücknehmen.
     Der Schritt «Dokument schützen» lässt sich erst zurücknehmen, wenn der Schutz (mit Kennwort) aufgehoben ist.
   Sperre: Der Kern kennt den Schutz noch nicht. Solange LW.gesperrt fehlt (siehe docs/PATCH-schutz.md), hängt sich dieses Modul
     an die öffentlichen Stellen des Kerns (Abschnitt «Brücke»). Ist der Patch im Kern, bleibt die Brücke aus.
   Nicht drin: Kennwort im PDF, Verschlüsseln des Dokuments (dafür gibt es die verschlüsselte Projektdatei, 34-fassungen.js),
     Word-Schreibschutz (baut das Paket Exporte aus doc.schutz). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, O = LW.objekte, el = LW.ui.el, ui = LW.ui;
  var RUNDEN = 210000;
  var S = LW.schutz = {};
  var SATZ_KENNWORT = 'Das Kennwort schützt vor Versehen, nicht vor jemandem, der sich auskennt.';
  var SATZ_OHNE_KRYPTO = 'Ein Kennwort geht hier nicht: Diese Seite läuft ohne sichere Verbindung, darum fehlt dem Browser die Verschlüsselung. Schützen ohne Kennwort geht.';

  /* ---------- Stand ---------- */
  function doc() { return LW.zustand.doc; }
  /* null oder { art, kennwort: null | { salz, hash } }. Unbekannte Art gilt als 'alles' (lieber zu streng). */
  function stand(d) {
    d = d === undefined ? doc() : d;
    var s = d && d.schutz;
    if (!s || typeof s !== 'object') return null;
    var k = s.kennwort;
    var ok = k && typeof k === 'object' && typeof k.salz === 'string' && typeof k.hash === 'string' && k.salz && k.hash;
    return { art: s.art === 'felder' ? 'felder' : 'alles', kennwort: ok ? { salz: k.salz, hash: k.hash } : null };
  }
  S.stand = function () { var s = stand(); return s ? { art: s.art, kennwort: !!s.kennwort } : null; };
  function grund() {
    var s = stand();
    if (!s) return false;
    return s.art === 'felder' ? 'Das Dokument ist geschützt, nur die Ausfüllfelder lassen sich ausfüllen. Hebe zuerst den Schutz auf.'
      : 'Das Dokument ist geschützt. Hebe zuerst den Schutz auf.';
  }
  /* false oder der Grund als Satz */
  S.grund = grund;
  var letzteMeldung = 0;
  function melde() {
    var jetzt = Date.now();
    if (jetzt - letzteMeldung < 1200) return;
    letzteMeldung = jetzt;
    ui.toast(grund() || 'Das Dokument ist geschützt.', 'hinweis');
  }

  /* ---------- Kennwort: Salz und Hash ---------- */
  function subtle() { var c = window.crypto; return c && c.subtle && typeof c.getRandomValues === 'function' ? c.subtle : null; }
  S.kennwortMoeglich = function () { return !!subtle(); };
  function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function ausB64(text) {
    var s = atob(text), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function hashe(kennwort, salz) {
    var k = subtle();
    if (!k) return Promise.reject(new Error(SATZ_OHNE_KRYPTO));
    return k.importKey('raw', new TextEncoder().encode(String(kennwort).normalize('NFC')), 'PBKDF2', false, ['deriveBits']).then(function (roh) {
      return k.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: RUNDEN }, roh, 256);
    }).then(function (bits) { return b64(new Uint8Array(bits)); });
  }

  /* ---------- Schutz setzen und aufheben (je ein Schritt) ---------- */
  function darfEinstellen() {
    var d = doc();
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Den Schutz stellst du im Modus «Bearbeiten» ein. Im Modus «Lernende» lässt er sich nicht setzen und nicht aufheben.';
    if (d.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  /* -> Promise<true | Satz (warum es nicht ging)> */
  S.setzen = function (art, kennwort) {
    var g = darfEinstellen();
    if (g !== true) return Promise.resolve(g);
    if (stand()) return Promise.resolve('Das Dokument ist schon geschützt.');
    if (art !== 'alles' && art !== 'felder') return Promise.resolve('Wähle, was geschützt wird.');
    var p = Promise.resolve(null);
    if (kennwort) {
      if (!subtle()) return Promise.resolve(SATZ_OHNE_KRYPTO);
      var salz = window.crypto.getRandomValues(new Uint8Array(16));
      p = hashe(kennwort, salz).then(function (h) { return { salz: b64(salz), hash: h }; });
    }
    return p.then(function (kw) {
      var g2 = darfEinstellen();
      if (g2 !== true) return g2;
      if (stand()) return 'Das Dokument ist schon geschützt.';
      var ok = LW.aendern('Dokument schützen', function (d) {
        d.schutz = { art: art };
        if (kw) d.schutz.kennwort = kw;
      }, { schutz: true, seiten: [] });
      if (!ok) return 'Der Schutz liess sich nicht setzen.';
      fuell = 0; wieder = 0;
      return true;
    }, function (e) { return LW.fehlerText ? LW.fehlerText(e, 'Der Schutz liess sich nicht setzen') : 'Der Schutz liess sich nicht setzen. Versuche es noch einmal.'; });
  };
  /* -> Promise<true | Satz>. Ist ein Kennwort gesetzt, muss es stimmen. */
  S.aufheben = function (kennwort) {
    var g = darfEinstellen();
    if (g !== true) return Promise.resolve(g);
    var s = stand();
    if (!s) return Promise.resolve('Das Dokument ist nicht geschützt.');
    var p = Promise.resolve(true);
    if (s.kennwort) {
      if (!kennwort) return Promise.resolve('Gib das Kennwort ein.');
      var salz;
      try { salz = ausB64(s.kennwort.salz); } catch (e) { return Promise.resolve('Das Kennwort stimmt nicht.'); }
      p = hashe(kennwort, salz).then(function (h) { return h === s.kennwort.hash; });
    }
    return p.then(function (stimmt) {
      if (!stimmt) return 'Das Kennwort stimmt nicht. Der Schutz bleibt.';
      var g2 = darfEinstellen();
      if (g2 !== true) return g2;
      var jetzt = stand();
      if (!jetzt || JSON.stringify(jetzt) !== JSON.stringify(s)) return 'Der Schutz hat sich inzwischen geändert. Versuche es nochmals.';
      var ok = LW.aendern('Schutz aufheben', function (d) { delete d.schutz; }, { schutz: true, seiten: [] });
      return ok ? true : 'Der Schutz liess sich nicht aufheben.';
    }, function (e) { return LW.fehlerText ? LW.fehlerText(e, 'Das Kennwort liess sich nicht prüfen') : 'Das Kennwort liess sich nicht prüfen. Versuche es noch einmal.'; });
  };

  /* ---------- Dialoge ---------- */
  function kennwortFeld(label, name, neu) {
    return el('input', { class: 'lw-eingabe', type: 'password', 'aria-label': label, 'data-feld': name, autocomplete: neu ? 'new-password' : 'off', maxlength: '200', spellcheck: 'false' });
  }
  function hatFelder(d) {
    var ja = false;
    (d.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && b.typ === 'feld') ja = true; }); }); });
    return ja;
  }
  function dialogSetzen() {
    if (document.querySelector('.lw-dialog--schutz')) return true;   // schon offen
    var d = doc(), art = 'alles', laeuft = false;
    var k1 = kennwortFeld('Kennwort (freiwillig)', 'kennwort', true), k2 = kennwortFeld('Kennwort wiederholen', 'kennwort2', true);
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var ohne = !subtle();
    if (ohne) { k1.disabled = true; k2.disabled = true; }
    function wahl(wert, titel, text) {
      var r = el('input', { type: 'radio', name: 'lw-schutz-art', value: wert });
      if (wert === art) r.checked = true;
      r.addEventListener('change', function () { if (r.checked) art = wert; });
      return el('label', { class: 'lw-schutz-wahl' }, [r, el('span', {}, [el('b', { text: titel }), el('span', { class: 'lw-text-leise', text: text })])]);
    }
    function meldeFehler(t, feld) {
      fehler.textContent = t; fehler.hidden = false;
      [k1, k2].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); }
      return false;
    }
    ui.dialog({
      titel: 'Dokument schützen', breite: 540, klasse: 'lw-dialog--schutz', eingabe: true,
      inhalt: el('div', { class: 'lw-feldgruppe lw-schutz' }, [
        el('p', { text: 'Ein geschütztes Dokument lässt sich im Werkzeug nicht mehr ändern, bis du den Schutz aufhebst. Ansehen, Vorführen und Exportieren gehen weiter.' }),
        el('fieldset', { class: 'lw-schutz-arten' }, [
          el('legend', { text: 'Was ist erlaubt?' }),
          wahl('alles', 'Nichts ändern', 'Text, Objekte, Seiten und Einstellungen sind gesperrt.'),
          wahl('felder', 'Nur Ausfüllfelder ausfüllen', 'Alles ist gesperrt. Nur in die Ausfüllfelder lässt sich schreiben.' + (hatFelder(d) ? '' : ' In diesem Dokument gibt es noch keine Ausfüllfelder.'))
        ]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort (freiwillig)' }), k1]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort wiederholen' }), k2]),
        ohne ? el('p', { class: 'lw-text-leise', 'data-teil': 'ohne-krypto', text: SATZ_OHNE_KRYPTO }) : null,
        el('p', { class: 'lw-hinweis', 'data-teil': 'ehrlich', text: SATZ_KENNWORT + ' Der Inhalt bleibt lesbar. Ohne Kennwort hebt ein Klick den Schutz auf. Vergisst du das Kennwort, kannst du den Schutz hier nicht mehr aufheben.' }),
        fehler
      ]),
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Dokument schützen', art: 'haupt', id: 'ok', aktion: function () {
          if (laeuft) return false;
          if (k1.value !== k2.value) return meldeFehler(k1.value ? 'Die beiden Kennwörter sind nicht gleich. Gib sie nochmals ein.' : 'Gib das Kennwort zuerst im oberen Feld ein.', k1.value ? k2 : k1);
          laeuft = true; fehler.hidden = true;
          return S.setzen(art, k1.value).then(function (r) {
            laeuft = false;
            if (r !== true) return meldeFehler(r, null);
            ui.toast(art === 'felder' ? 'Das Dokument ist geschützt. Nur die Ausfüllfelder lassen sich ausfüllen.' : 'Das Dokument ist geschützt.', 'ok');
            return true;
          });
        } }
      ]
    });
    return true;
  }
  function dialogAufheben() {
    if (document.querySelector('.lw-dialog--schutz-auf')) return true;   // schon offen
    var s = stand(), laeuft = false;
    var k = s.kennwort ? kennwortFeld('Kennwort', 'kennwort', false) : null;
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    ui.dialog({
      titel: 'Schutz aufheben', breite: 460, klasse: 'lw-dialog--schutz-auf', eingabe: true,
      inhalt: el('div', { class: 'lw-feldgruppe lw-schutz' }, [
        el('p', { text: s.art === 'felder' ? 'Dieses Dokument ist geschützt. Nur die Ausfüllfelder lassen sich ausfüllen.' : 'Dieses Dokument ist geschützt. Nichts lässt sich ändern.' }),
        k ? el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort' }), k]) : el('p', { class: 'lw-text-leise', text: 'Es ist kein Kennwort gesetzt.' }),
        fehler
      ]),
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Schutz aufheben', art: 'haupt', id: 'ok', aktion: function () {
          if (laeuft) return false;
          laeuft = true;
          return S.aufheben(k ? k.value : '').then(function (r) {
            laeuft = false;
            if (r !== true) {
              fehler.textContent = r; fehler.hidden = false;
              if (k) { k.setAttribute('aria-invalid', 'true'); k.focus(); k.select(); }
              return false;
            }
            ui.toast('Der Schutz ist aufgehoben.', 'ok');
            return true;
          });
        } }
      ]
    });
    return true;
  }
  LW.befehl('schutz.zeigen', {
    titel: 'Dokument schützen', funktion: 'W16', auchGeschuetzt: true,   // bleibt im geschützten Dokument bedienbar (siehe docs/PATCH-schutz.md)
    aktiv: darfEinstellen,
    gedrueckt: function () { return !!stand(); },
    ausfuehren: function () { return stand() ? dialogAufheben() : dialogSetzen(); }
  });

  /* ---------- Band «Geschützt» über der Arbeitsfläche ---------- */
  var band = null;
  function zeichneBand() {
    var mitte = document.querySelector('.lw-ed-mitte');
    if (!mitte) return;
    var s = stand();
    if (s) document.body.setAttribute('data-schutz', s.art); else document.body.removeAttribute('data-schutz');
    if (!s) { if (band) band.hidden = true; return; }
    if (!band) {
      band = el('div', { class: 'lw-schutz-band', id: 'lw-schutz-band', role: 'status' });
      mitte.insertBefore(band, mitte.firstChild);
    }
    var zustand = s.art + '|' + (s.kennwort ? 'k' : '') + '|' + LW.zustand.modus;
    band.hidden = false;
    if (band.getAttribute('data-zustand') === zustand) return;
    var hatte = band.contains(document.activeElement);
    band.setAttribute('data-zustand', zustand);
    band.setAttribute('data-art', s.art);
    band.textContent = '';
    var g = darfEinstellen();
    var knopf = ui.knopf('Schutz aufheben', 'sperre', function () {
      var a = LW.befehlAktiv('schutz.zeigen');
      if (a !== true) { ui.toast(typeof a === 'string' ? a : 'Das geht gerade nicht.', 'hinweis'); return; }
      LW.fuehreAus('schutz.zeigen');
    });
    knopf.setAttribute('data-knopf', 'schutz-aufheben');
    if (g !== true) { knopf.setAttribute('aria-disabled', 'true'); knopf.title = g; }
    band.appendChild(ui.sym('sperre'));
    band.appendChild(el('span', { class: 'lw-schutz-band-text' }, [
      el('b', { text: 'Geschützt' }),
      el('span', { text: s.art === 'felder' ? 'Nur die Ausfüllfelder lassen sich ausfüllen.' : 'Nichts lässt sich ändern.' })
    ]));
    band.appendChild(knopf);
    if (hatte) knopf.focus();
  }

  /* ---------- Hinweis: Ausgefüllte Felder bleiben im Werkzeug ----------
     Die Werte (block.wert) stehen im PDF in den Feldern («Als PDF speichern», «Ausfüllbares PDF»; Davids Entscheid 28.11.2026),
     nicht in Word, PowerPoint, Broschüre und Seriendruck. Das sagt ein ruhiger Satz über der Arbeitsfläche, sobald ein Feld ausgefüllt ist,
     und ein Toast beim Start eines Exports (Ereignis 'befehl' des Kerns, falls es das gibt; siehe Bericht). */
  var SATZ_WERTE = 'Was du hier in die Felder schreibst, steht auch im PDF. In Word und PowerPoint sind die Felder leer.';
  var feldHinweis = null;
  function hatWerte(d) {
    var ja = false;
    ((d && d.seiten) || []).some(function (s) { return (s.rahmen || []).some(function (r) { return (r.bloecke || []).some(function (b) {
      // «auswahl» (Radioknopf): wert ist der Wert der Option, nicht etwas Ausgefülltes; ausgefüllt heisst angekreuzt (M-02)
      if (b && b.typ === 'feld' && (b.art === 'auswahl' ? b.angekreuzt === true : (b.wert === true || (typeof b.wert === 'string' && b.wert !== '')))) ja = true;
      return ja;
    }); }); });
    return ja;
  }
  S.hatWerte = function () { return hatWerte(doc()); };
  function zeichneFeldHinweis() {
    var mitte = document.querySelector('.lw-ed-mitte');
    if (!mitte) return;
    var zeigen = hatWerte(doc());
    if (!zeigen) { if (feldHinweis) feldHinweis.hidden = true; return; }
    if (!feldHinweis) {
      feldHinweis = el('p', { class: 'lw-schutz-feldhinweis', id: 'lw-schutz-feldhinweis', role: 'note', text: SATZ_WERTE });
      var flaeche = document.getElementById('lw-arbeitsflaeche');
      mitte.insertBefore(feldHinweis, flaeche && flaeche.parentNode === mitte ? flaeche : null);
    }
    feldHinweis.hidden = false;
  }
  LW.an('befehl', function (d) {
    if (d && typeof d.id === 'string' && /^export\./.test(d.id) && hatWerte(doc())) ui.toast(SATZ_WERTE, 'hinweis');
  });

  /* ---------- Ausfüllfelder ausfüllen (nur bei art 'felder') ---------- */
  function feldWert(b) {
    if (!b) return '';
    if (b.art === 'ankreuz') return b.wert === true;
    if (b.art === 'auswahl') return b.angekreuzt === true;   // M-02: «wert» ist hier der Optionswert, nicht das Ausgefüllte
    return typeof b.wert === 'string' ? b.wert : '';
  }
  function gruppeVon(b) { return String(b.gruppe || b.name || 'auswahl'); }   // wie setzeFelder in 40-export-pdf.js
  function schreibeFeld(blockId, wert) {
    var s = stand();
    if (!s || s.art !== 'felder') { melde(); return false; }
    var f = LW.block(blockId);
    if (!f || f.block.typ !== 'feld') return false;
    if (feldWert(f.block) === wert) return false;
    /* Radiogruppe: gleiche Gruppe wie im PDF (gruppe, sonst name); alle Seiten der Gruppe gehören zum Schritt, sonst holt Rückgängig
       die Wahl auf einer anderen Seite nicht zurück */
    var grp = f.block.art === 'auswahl' ? gruppeVon(f.block) : null, seitenIds = [f.seite.id];
    if (grp) LW.zustand.doc.seiten.forEach(function (se) { se.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (b && b.typ === 'feld' && b.art === 'auswahl' && gruppeVon(b) === grp && seitenIds.indexOf(se.id) < 0) seitenIds.push(se.id);
    }); }); });
    var ok = LW.aendern('Feld ausfüllen', function (d) {
      var g = null;
      d.seiten.forEach(function (se) { se.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b.id === blockId) g = b; }); }); });
      if (!g) throw new Error('Dieses Feld gibt es nicht mehr.');
      if (g.art === 'auswahl') {   // M-02: Radiogruppe: es gilt nur eine Option; «wert» (Optionswert) bleibt unberührt
        d.seiten.forEach(function (se) { se.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) {
          if (b && b.typ === 'feld' && b.art === 'auswahl' && gruppeVon(b) === grp) delete b.angekreuzt;
        }); }); });
        if (wert === true) g.angekreuzt = true;
      } else if (wert === '' || wert === false) delete g.wert; else g.wert = wert;
    }, { schutz: 'feld', seiten: seitenIds, ohneRendern: true, auchGesperrt: true });
    if (ok) { fuell += 1; wieder = 0; }
    return ok;
  }
  S.fuelle = function (blockId, wert) { return schreibeFeld(blockId, wert); };
  function baueEingabe(b) {
    var e, name = b.beschriftung || (LW.FELDARTEN && LW.FELDARTEN[b.art]) || 'Ausfüllfeld';
    if (b.art === 'ankreuz') {
      e = el('input', { type: 'checkbox', class: 'lw-schutz-eingabe', 'aria-label': name });
      e.checked = feldWert(b);
      e.addEventListener('change', function () { schreibeFeld(b.id, !!e.checked); });
    } else if (b.art === 'auswahl') {
      e = el('input', { type: 'radio', name: 'lw-grp-' + gruppeVon(b), class: 'lw-schutz-eingabe', 'aria-label': name });
      e.checked = feldWert(b) === true;
      e.addEventListener('change', function () { if (e.checked) schreibeFeld(b.id, true); });
    } else {
      e = b.art === 'mehrzeilig' ? el('textarea', { class: 'lw-schutz-eingabe', 'aria-label': name, maxlength: '4000' })
        : el('input', { type: 'text', class: 'lw-schutz-eingabe', 'aria-label': name, maxlength: '500' });
      e.value = feldWert(b);
      e.addEventListener('change', function () { schreibeFeld(b.id, b.art === 'mehrzeilig' ? e.value.replace(/\r\n?/g, '\n') : e.value.replace(/[\r\n]+/g, ' ')); });
    }
    if (b.pflicht) e.setAttribute('aria-required', 'true');
    e.setAttribute('data-schutz-feld', b.id);
    return e;
  }
  function baueWert(b) {
    var w = feldWert(b);
    if (w === '' || w === false) return null;
    return el('span', { class: 'lw-schutz-wert', 'data-schutz-feld': b.id, text: w === true ? (b.art === 'auswahl' ? '●' : '✕') : w });
  }
  /* Zeichnet in jedes Feld der Arbeitsfläche die Eingabe (geschützt, art 'felder') oder den ausgefüllten Wert (sonst). Gehört nicht zum Inhalt. */
  var feldTimer = null, feldAlle = true, feldSeiten = {};   // vorgemerkt: alles oder nur diese Seiten (Kennungen)
  var feldBeobachter = null;
  function zeichneFelder() {
    feldTimer = null;
    var alle = feldAlle, ids = Object.keys(feldSeiten);
    feldAlle = false; feldSeiten = {};
    var seiten = document.getElementById('lw-seiten');
    if (!seiten || !doc()) return;
    var s = stand(), offen = !!s && s.art === 'felder';
    var felder;
    if (alle) felder = Array.prototype.slice.call(seiten.querySelectorAll('.lw-feld'));
    else {
      felder = [];
      ids.forEach(function (id) {
        var sEl = seiten.querySelector('.lw-seite[data-seite="' + id + '"]');
        if (sEl) Array.prototype.push.apply(felder, sEl.querySelectorAll('.lw-feld'));
      });
    }
    felder.forEach(function (fEl) {
      var huelle = fEl.closest('[data-block]'), fl = fEl.querySelector('.lw-feld-flaeche');
      if (!huelle || !fl) return;
      var f = LW.block(huelle.getAttribute('data-block'));
      if (!f || f.block.typ !== 'feld') return;
      var b = f.block, w = feldWert(b), soll = (offen ? 'ein' : 'aus') + '|' + b.art + '|' + JSON.stringify(w);
      var da = fl.querySelector('[data-schutz-feld]');
      if (fl.getAttribute('data-schutz-stand') === soll && (!!da === (offen || !(w === '' || w === false)))) return;
      if (da && offen && da === document.activeElement && fl.getAttribute('data-schutz-stand').split('|')[0] === 'ein' && fl.getAttribute('data-schutz-stand').split('|')[1] === b.art) {
        fl.setAttribute('data-schutz-stand', soll); return;   // gerade am Tippen: nicht ersetzen
      }
      if (da) da.remove();
      var neu = offen ? baueEingabe(b) : baueWert(b);
      if (neu) fl.appendChild(neu);
      fl.setAttribute('data-schutz-stand', soll);
    });
    if (feldBeobachter) feldBeobachter.takeRecords();   // die eigenen Änderungen lösen keinen zweiten Durchlauf aus
  }
  /* ids: Array von Seiten-Kennungen = nur diese Seiten; sonst (null, nichts) alle Seiten */
  function planeFelder(ids) {
    if (Array.isArray(ids)) ids.forEach(function (id) { feldSeiten[id] = true; }); else feldAlle = true;
    if (feldTimer == null) feldTimer = setTimeout(zeichneFelder, 0);
  }
  /* Welche Seite hat sich im DOM geändert? Nicht bestimmbar = alle. */
  function seiteVonKnoten(n) {
    var e = n && (n.nodeType === 1 ? n : n.parentNode);
    var sEl = e && e.closest ? e.closest('.lw-seite') : null;
    return sEl ? sEl.getAttribute('data-seite') : null;
  }
  (function () {
    var seiten = document.getElementById('lw-seiten');
    if (!seiten || !window.MutationObserver) return;
    feldBeobachter = new MutationObserver(function (liste) {
      var ids = [], alle = false;
      liste.forEach(function (m) {
        if (m.target === seiten) {   // Seiten kamen dazu oder gingen weg
          Array.prototype.forEach.call(m.addedNodes, function (n) {
            var id = n.nodeType === 1 && n.classList.contains('lw-seite') ? n.getAttribute('data-seite') : null;
            if (id) ids.push(id); else if (n.nodeType === 1) alle = true;
          });
          return;
        }
        var id2 = seiteVonKnoten(m.target);
        if (id2) ids.push(id2); else alle = true;
      });
      planeFelder(alle ? null : ids);
    });
    feldBeobachter.observe(seiten, { childList: true, subtree: true });
  })();

  /* Doppelklick auf einen festen Block (Feld, Bild, Diagramm …) öffnet sonst dessen Dialog: im geschützten Dokument nicht. */
  window.addEventListener('dblclick', function (e) {
    if (!stand() || !e.target || !e.target.closest || !e.target.closest('#lw-seiten')) return;
    if (e.target.closest('[data-schutz-feld]')) { e.stopPropagation(); return; }
    e.stopPropagation(); melde();
  }, true);

  /* ---------- Rückgängig im geschützten Dokument ----------
     Solange geschützt, kommen nur Schritte «Feld ausfüllen» dazu. fuell zählt, wie viele davon oben auf dem Stapel liegen, wieder die zurückgenommenen.
     Nur diese lassen sich zurücknehmen und wiederholen. So kommt niemand über «Rückgängig» oder «Wiederholen» am Kennwort vorbei. */
  var fuell = 0, wieder = 0;
  var SATZ_RUECK = 'Das Dokument ist geschützt. Rückgängig geht erst wieder, wenn du den Schutz aufhebst.';
  LW.an('doc-geladen', function () { fuell = 0; wieder = 0; });

  /* ---------- Brücke: Sperre über die öffentlichen Stellen des Kerns (nur solange der Kern LW.gesperrt nicht hat) ---------- */
  S.imKern = typeof LW.gesperrt === 'function';
  if (!S.imKern) {
    /* 1. Jede Änderung am Dokument geht durch LW.aendern: geschützt nur mit opt.schutz (dieses Modul). */
    var aendernKern = LW.aendern;
    LW.aendern = function (titel, fn, opt) {
      if (stand() && !(opt && opt.schutz)) {
        if (!(opt && opt.ausSync)) melde();
        return false;
      }
      return aendernKern.apply(this, arguments);
    };
    /* 2. Rückgängig und Wiederholen */
    var rueckKern = LW.rueckgaengig, vorKern = LW.wiederholen;
    LW.rueckgaengig = function () {
      if (stand()) {
        if (fuell < 1) { ui.toast(SATZ_RUECK, 'hinweis'); return null; }
        var t = rueckKern.apply(this, arguments);
        if (typeof t === 'string') { fuell -= 1; wieder += 1; }
        return t;
      }
      var r = rueckKern.apply(this, arguments);
      if (stand()) { fuell = 0; wieder = 0; }
      return r;
    };
    LW.wiederholen = function () {
      if (stand()) {
        if (wieder < 1) { ui.toast(SATZ_RUECK.replace('Rückgängig', 'Wiederholen'), 'hinweis'); return null; }
        var t = vorKern.apply(this, arguments);
        if (typeof t === 'string') { wieder -= 1; fuell += 1; }
        return t;
      }
      var r = vorKern.apply(this, arguments);
      if (stand()) { fuell = 0; wieder = 0; }
      return r;
    };
    /* 3. Befehle: Was im Modus «Lernende» gesperrt ist, ist es auch im geschützten Dokument (AUFBAU 18). */
    var FREI = { 'schutz.zeigen': 1, 'bearbeiten.rueckgaengig': 1, 'bearbeiten.wiederholen': 1 };
    var aktivKern = LW.befehlAktiv;
    LW.befehlAktiv = function (id) {
      var a = aktivKern.apply(this, arguments);
      if (a !== true || FREI[id] || !stand() || LW.zustand.modus !== 'bearbeiten') return a;
      var wieLernende;
      LW.zustand.modus = 'lernende';
      try { wieLernende = aktivKern.call(this, id); } finally { LW.zustand.modus = 'bearbeiten'; }
      return wieLernende === true ? true : grund();
    };
    /* 4. Anzeige: Die Seiten werden nicht beschreibbar gezeichnet. */
    var rendereKern = E.rendereSeite;
    E.rendereSeite = function (seite, opt) {
      if (opt && opt.bearbeitbar && stand()) {
        var o = {}; Object.keys(opt).forEach(function (k) { o[k] = opt[k]; });
        o.bearbeitbar = false;
        return rendereKern.call(this, seite, o);
      }
      return rendereKern.apply(this, arguments);
    };
    var domKern = E.domBefehl;
    E.domBefehl = function () {
      if (stand()) { melde(); return false; }
      return domKern.apply(this, arguments);
    };
    /* 5. Objekte: kein Wählen, kein Ziehen. */
    var grundKern = O.grund;
    O.grund = function () {
      var g = grundKern.apply(this, arguments);
      return g === true && stand() ? grund() : g;
    };
    window.addEventListener('mousedown', function (e) {
      if (!stand() || !e.target || !e.target.closest || !e.target.closest('#lw-seiten')) return;
      if (e.target.closest('.lw-rahmen.lw-objekt, .lw-griffe, .lw-anfasser')) e.stopPropagation();
    }, true);
  }
  /* Im geschützten Dokument bleibt kein Objekt gewählt (gilt mit und ohne Brücke). */
  var raeumt = false;
  LW.an('objekt-auswahl', function () {
    if (raeumt || !stand() || !O.gewaehlt().length) return;
    raeumt = true;
    try { O.abwaehlen(); } finally { raeumt = false; }
  });

  /* ---------- Anzeige nachführen ---------- */
  function nachfuehren() { zeichneBand(); zeichneFeldHinweis(); planeFelder(); }
  LW.an('doc-geladen', nachfuehren);
  /* Nur die geänderten Seiten neu durchsehen; bei Änderung am Kopf (z. B. Schutz) oder ohne Seiteninfo alle */
  LW.an('doc-geaendert', function (d) {
    zeichneBand(); zeichneFeldHinweis();
    planeFelder(d && !d.kopf && Array.isArray(d.seitenIds) ? d.seitenIds : null);
  });
  LW.an('modus', nachfuehren);
  LW.an('ansicht', nachfuehren);
  LW.an('start', nachfuehren);

  LW.funktionEcht('W16', 'schutz.zeigen');
})();

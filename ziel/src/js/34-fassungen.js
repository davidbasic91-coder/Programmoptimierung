/* == 34-fassungen.js: W15 Sichern und frühere Fassungen, Projektdatei speichern und laden.
   Projektdatei mit Kennwort (Etappe 6, Paket «Schützen»): { format: 'lernwerkzeug-geschuetzt', v: 1, salz, iv, daten } (alles Base64).
   daten = AES-GCM 256 über den Text der gewöhnlichen Projektdatei; Schlüssel = PBKDF2-SHA-256 mit 600'000 Runden (fest für v 1), Salz 16 Bytes, IV 12 Bytes.
   Alles über crypto.subtle. Das Kennwort wird nirgends gespeichert. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, A = LW.ablage, el = LW.ui.el, ui = LW.ui;
  var offen = null; // { stand: Element, aktualisiere: fn } solange der Dialog offen ist

  function standText() {
    var s = document.getElementById('lw-status-speicher');
    return (s && s.textContent.trim()) || 'Noch nicht gespeichert';
  }
  function dateiName(titel) {
    var n = String(titel || 'Dokument').replace(/[\\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    return (n || 'Dokument') + '.lernwerk.json';
  }
  /* Fehler mit einem fertigen Satz für die Anzeige (kein technischer Rohtext). */
  function satzFehler(t) { var e = new Error(t); e.satz = true; return e; }
  /* Fehlermeldung: eigene Sätze zeigen wir, alles andere über ui.fehler (ohne Rohtext). */
  function fehler(was, e) {
    if (e && e.satz) { ui.toast(was + '. ' + e.message, 'fehler'); return; }
    if (ui.fehler) ui.fehler(was, e); else ui.toast(was + '.', 'fehler');
  }

  /* K2 (SONST-Q08): Lesegrenzen einer Projektdatei in Bytes. Das Speichern warnt mit denselben Werten, die das Laden prüft (klar: ohne Kennwort, geschuetzt: mit Kennwort,
     eine verschlüsselte Datei ist um einen Drittel grösser als ihr Inhalt). Tests setzen sie klein, statt 40 MB zu erzeugen. */
  LW.projektGrenze = { klar: 40 * 1024 * 1024, geschuetzt: 54 * 1024 * 1024 };
  function mbText(b) { var m = b / 1048576; return (m >= 10 ? String(Math.round(m)) : m.toFixed(1).replace(/\.0$/, '')).replace('.', ','); }
  /* Fragt vor dem Speichern, wenn die Datei grösser ist als die Lesegrenze (sonst entstünde still eine Datei, die dieses Werkzeug nicht mehr öffnet). -> Promise<boolean> */
  function groesseOk(text, verschluesselt) {
    var grenze = verschluesselt ? LW.projektGrenze.geschuetzt : LW.projektGrenze.klar, n = new Blob([text]).size;
    if (n <= grenze) return Promise.resolve(true);
    return ui.frage('Die Projektdatei ist sehr gross',
      'Die Projektdatei ist ' + mbText(n) + ' MB gross. Dieses Werkzeug öffnet ' + (verschluesselt ? 'verschlüsselte ' : '') + 'Projektdateien nur bis ' + mbText(grenze) + ' MB. Die Datei wäre zu gross zum Wiederöffnen. Entferne zuerst Videos oder grosse Bilder, oder speichere sie trotzdem.',
      'Trotzdem speichern', 'haupt');
  }
  /* Offenes Dossier im Original (35-htmldossier.js) setzt LW.zustand.doc nicht: es gilt vor dem Dokument des Editors. */
  function offenesDoc() { var D = LW.htmlDossier; return (D && D.offen && D.offen()) || LW.zustand.doc; }
  function dateiDoc() { var D = LW.htmlDossier; return (D && D.fuerProjekt && D.fuerProjekt()) || LW.zustand.doc; }
  function meldeFehlende(fehlend) {
    if (!fehlend || !fehlend.length) return;
    var n = fehlend.length;
    ui.toast(n === 1 ? '1 Medium fehlt in der Ablage und ist darum nicht in der Datei.' : n + ' Medien fehlen in der Ablage und sind darum nicht in der Datei.', 'hinweis');
  }

  /* ---------- Projektdatei speichern ---------- */
  /* X-06c: Version der Projektdatei = Version, die das Dokument beim Speichern in der Ablage bekäme (04-ablage.js zielVersion): v3 nur mit Ketten
     (LW.braucheV3) und nur, wenn das Programm v3 kennt (LW.MODELL_V); sonst bleibt es bei 2. Das Lesen lehnt nur Dateien über LW.MODELL_V ab. */
  function dateiVersion(doc) {
    if (LW.ablage && LW.ablage.zielVersion) return LW.ablage.zielVersion(doc);   // dieselbe Regel wie beim Speichern in der Ablage (auch Migrationsstufen)
    var v = LW.braucheV3 && LW.braucheV3(doc) ? 3 : 2;
    return v <= LW.MODELL_V ? v : Math.min(Math.max(+doc.v || 2, 2), LW.MODELL_V);
  }
  function projektSpeichern(alsV2) {
    var doc = offenesDoc();
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (doc.art === 'htmldossier') { alsV2 = false; try { doc = dateiDoc(); } catch (e) { fehler('Die Projektdatei liess sich nicht speichern', e); return false; } }   // Original 1:1: html aus dem Rahmen (TEST-13)
    else E.syncAusDom();
    /* Eine eingetragene Migrationsstufe hat das Dokument umgebaut: LW.alsV2 nimmt nur Ketten zurück, nicht diesen Umbau. Dann keine Datei
       «Modell 2», sondern auf die Sicherung verweisen (Wortlaut ENTWURF). */
    if (alsV2 === true && (Array.isArray(doc.migration) ? doc.migration : []).some(function (m) { return m && +m.nach >= 3; })) {
      ui.toast('Dieses Dokument wurde auf ein neues Format umgestellt. Für ältere Fassungen gibt es die Sicherung: Fassungen › «Als Datei für ältere Fassung».', 'hinweis');
      return false;
    }
    /* X-06e: «als Modell 2» nur, wenn das Dokument etwas hat, das Modell 3 braucht; sonst ist die gewöhnliche Datei schon Modell 2 */
    var v2 = alsV2 === true && dateiVersion(doc) >= 3 && LW.alsV2;
    var quelle = v2 ? LW.alsV2(doc) : doc;
    // Bilder liegen getrennt in der Ablage: Sie kommen mit in die Datei, damit sie auf einem anderen Gerät da sind
    var fs = ui.fortschritt ? ui.fortschritt('Die Projektdatei wird gespeichert …') : null;
    var fehlend = [];
    LW.medien.alleVon(quelle, fehlend).then(function (medien) {
      var text = JSON.stringify({ format: 'lernwerkzeug', v: v2 ? 2 : dateiVersion(doc), doc: quelle, medien: medien });
      return groesseOk(text, false).then(function (ok) {
        if (!ok) return false;
        return LW.herunterladen(v2 ? dateiName((doc.titel || 'Dokument') + ' (Modell 2)') : dateiName(doc.titel), text);
      });
    }).then(function (ok) { if (fs) { if (ok === false) fs.weg(); else { fs.fertig('Die Projektdatei ist gespeichert.', 'ok'); meldeFehlende(fehlend); } } }).catch(function (e) { if (fs) fs.weg(); fehler('Die Projektdatei liess sich nicht speichern', e); });
    return true;
  }
  /* Die Projektdatei enthält immer alles (Lösungen, Notizen, Kommentare). Aus der Sicht «Lernende» entsteht sie darum nicht. */
  var PROJEKT_LERNENDE = 'Die Projektdatei enthält alles, auch Lösungen und Notizen. Wechsle zuerst in den Modus «Bearbeiten».';
  LW.befehl('projekt.speichern', { titel: 'Projektdatei speichern', funktion: null, auchGeschuetzt: true,
    aktiv: function () { return !offenesDoc() ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? PROJEKT_LERNENDE : true; }, ausfuehren: function () { return projektSpeichern(); } });
  /* X-06e Rückweg: Projektdatei im alten Format (Modell 2), ohne verkettete Rahmen (Text steht dann in den Rahmen). ENTWURF Wortlaut. */
  LW.befehl('projekt.speichern-v2', { titel: 'Projektdatei für ältere Fassung speichern (Modell 2)', funktion: null, auchGeschuetzt: true,
    aktiv: function () { return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? PROJEKT_LERNENDE : true; }, ausfuehren: function () { return projektSpeichern(true); } });
  /* X-06e Rückweg: Sicherung vor der Umstellung als Projektdatei (Rohtext, alte Version). ENTWURF Wortlaut. */
  function sicherungDatei(docId, titel, f) {
    var fs = ui.fortschritt ? ui.fortschritt('Die Sicherung wird als Datei gespeichert …') : null;
    return A.sicherungAlsDatei(docId, f.fid).then(function (text) {
      return LW.herunterladen(dateiName(String(titel || 'Dokument').slice(0, 60) + ' (vor Umstellung)'), text);
    }).then(function (ok) { if (fs) { if (ok === false) fs.weg(); else fs.fertig('Die Sicherung ist als Datei gespeichert.', 'ok'); } }).catch(function (e) { if (fs) fs.weg(); fehler('Die Sicherung liess sich nicht als Datei speichern', e); });
  }
  LW.befehl('ablage.sicherung-datei', { titel: 'Sicherung vor der Umstellung als Datei speichern', funktion: null, auchGeschuetzt: true,
    aktiv: function () { return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? PROJEKT_LERNENDE : true; },
    ausfuehren: function () {
      var doc = LW.zustand.doc; if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
      A.neuesteSicherung(doc.id).then(function (f) {
        if (!f) { ui.toast('Es gibt keine Sicherung: Dieses Dokument wurde noch nie auf ein neues Format umgestellt.', 'hinweis'); return; }
        return sicherungDatei(doc.id, doc.titel, f);
      }).catch(function (e) { fehler('Die Sicherung liess sich nicht lesen', e); });
      return true;
    } });

  /* ---------- Projektdatei mit Kennwort verschlüsseln ---------- */
  var RUNDEN = 600000, GESCHUETZT = 'lernwerkzeug-geschuetzt';
  var SATZ_OHNE_KRYPTO = 'Verschlüsseln geht hier nicht: Diese Seite läuft ohne sichere Verbindung, darum fehlt dem Browser die Verschlüsselung.';
  var SATZ_FALSCH = 'Das Kennwort stimmt nicht, oder die Datei ist beschädigt.';
  function subtle() { var c = window.crypto; return c && c.subtle && typeof c.getRandomValues === 'function' ? c.subtle : null; }
  function b64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function ausB64(text) {
    if (typeof text !== 'string' || !/^[A-Za-z0-9+\/]*={0,2}$/.test(text)) throw satzFehler('Die verschlüsselte Projektdatei ist beschädigt.');
    var s;
    try { s = atob(text); } catch (e) { throw satzFehler('Die verschlüsselte Projektdatei ist beschädigt.'); }
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function schluessel(kennwort, salz) {
    var k = subtle();
    return k.importKey('raw', new TextEncoder().encode(String(kennwort).normalize('NFC')), 'PBKDF2', false, ['deriveKey']).then(function (roh) {
      return k.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: RUNDEN }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  /* text (gewöhnliche Projektdatei) -> Promise<Text der verschlüsselten Projektdatei> */
  function verschluesseln(text, kennwort) {
    if (!subtle()) return Promise.reject(satzFehler(SATZ_OHNE_KRYPTO));
    if (!kennwort) return Promise.reject(satzFehler('Gib ein Kennwort ein.'));
    var salz = window.crypto.getRandomValues(new Uint8Array(16)), iv = window.crypto.getRandomValues(new Uint8Array(12));
    return schluessel(kennwort, salz).then(function (key) {
      return subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text));
    }).then(function (geheim) {
      return JSON.stringify({ format: GESCHUETZT, v: 1, salz: b64(salz), iv: b64(iv), daten: b64(new Uint8Array(geheim)) });
    });
  }
  /* Ist der Text eine verschlüsselte Projektdatei? Gibt das geprüfte Objekt oder null; wirft bei neuerer oder beschädigter Datei. */
  function geschuetzt(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.format !== GESCHUETZT) return null;
    if (typeof o.v !== 'number' || o.v > 1) throw satzFehler('Diese verschlüsselte Projektdatei stammt aus einer neueren Fassung des Werkzeugs und kann hier nicht geöffnet werden.');
    if (typeof o.salz !== 'string' || typeof o.iv !== 'string' || typeof o.daten !== 'string' || !o.daten) throw satzFehler('Die verschlüsselte Projektdatei ist beschädigt.');
    return o;
  }
  /* Text der verschlüsselten Datei + Kennwort -> Promise<Text der gewöhnlichen Projektdatei>. Falsches Kennwort: Fehler mit code 'kennwort'. */
  function entschluesseln(text, kennwort) {
    var o;
    try { o = geschuetzt(text); } catch (e) { return Promise.reject(e); }
    if (!o) return Promise.reject(satzFehler('Das ist keine verschlüsselte Projektdatei des Lernwerkzeugs.'));
    if (!subtle()) return Promise.reject(satzFehler('Diese Projektdatei ist verschlüsselt. ' + SATZ_OHNE_KRYPTO.replace('Verschlüsseln', 'Entschlüsseln')));
    var salz, iv, daten;
    try { salz = ausB64(o.salz); iv = ausB64(o.iv); daten = ausB64(o.daten); } catch (e) { return Promise.reject(e); }
    if (salz.length < 8 || iv.length !== 12) return Promise.reject(satzFehler('Die verschlüsselte Projektdatei ist beschädigt.'));
    return schluessel(kennwort, salz).then(function (key) {
      return subtle().decrypt({ name: 'AES-GCM', iv: iv }, key, daten);
    }).then(function (klar) { return new TextDecoder('utf-8', { fatal: true }).decode(klar); }, function () {
      var e = satzFehler(SATZ_FALSCH); e.code = 'kennwort'; throw e;
    });
  }
  LW.projektVerschluesseln = verschluesseln;
  LW.projektEntschluesseln = entschluesseln;
  LW.projektIstGeschuetzt = function (text) { try { return !!geschuetzt(text); } catch (e) { return true; } };

  function kennwortFeld(label, neu) {
    return el('input', { class: 'lw-eingabe', type: 'password', 'aria-label': label, autocomplete: neu ? 'new-password' : 'off', maxlength: '200', spellcheck: 'false' });
  }
  function projektSpeichernGeschuetzt() {
    var doc = offenesDoc();
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (!subtle()) { ui.toast(SATZ_OHNE_KRYPTO, 'hinweis'); return false; }
    if (document.querySelector('.lw-dialog--projekt-kennwort')) return true;   // schon offen
    var k1 = kennwortFeld('Kennwort', true), k2 = kennwortFeld('Kennwort wiederholen', true);
    k1.setAttribute('data-feld', 'kennwort'); k2.setAttribute('data-feld', 'kennwort2');
    var fehlerText = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), laeuft = false, dlg;
    function melde(t, feld) {
      fehlerText.textContent = t; fehlerText.hidden = false;
      [k1, k2].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); }
      return false;
    }
    dlg = ui.dialog({
      titel: 'Projektdatei mit Kennwort verschlüsseln', breite: 520, klasse: 'lw-dialog--projekt-kennwort', eingabe: true,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { text: 'Die Projektdatei wird mit deinem Kennwort verschlüsselt. Ohne das Kennwort lässt sie sich nicht lesen, auch nicht mit einem anderen Programm.' }),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort' }), k1]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort wiederholen' }), k2]),
        el('p', { class: 'lw-hinweis lw-hinweis--sperre', 'data-teil': 'warnung', text: 'Vergisst du das Kennwort, ist die Datei verloren. Niemand kann sie öffnen. Der Dateiname ist nicht verschlüsselt: Der Titel des Dokuments steht darin lesbar.' }),
        el('p', { class: 'lw-text-leise', text: 'Ein langes Kennwort schützt besser, zum Beispiel ein Satz aus vier Wörtern. Dein Dokument im Werkzeug bleibt, wie es ist.' }),
        fehlerText
      ]),
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Verschlüsselt speichern', art: 'haupt', id: 'ok', aktion: function () {
          if (laeuft) return false;
          if (!k1.value) return melde('Gib ein Kennwort ein.', k1);
          if (k1.value !== k2.value) return melde('Die beiden Kennwörter sind nicht gleich. Gib sie nochmals ein.', k2);
          var kennwort = k1.value;
          laeuft = true; fehlerText.hidden = true;
          var dossier = doc.art === 'htmldossier', quelle = doc, fehlend = [];
          if (dossier) { try { quelle = dateiDoc(); } catch (e) { laeuft = false; return melde('Das Dossier liess sich nicht lesen.', null); } } else E.syncAusDom();
          return LW.medien.alleVon(quelle, fehlend).then(function (medien) {
            return verschluesseln(JSON.stringify({ format: 'lernwerkzeug', v: dateiVersion(quelle), doc: quelle, medien: medien }), kennwort);
          }).then(function (text) {
            return groesseOk(text, true).then(function (ok) { return ok ? LW.herunterladen(dateiName(doc.titel), text).then(function () { meldeFehlende(fehlend); return true; }) : (laeuft = false); });
          }).then(function (r) { return r; }, function (e) {
            laeuft = false; melde(e && e.satz ? e.message : (LW.fehlerText ? LW.fehlerText(e, 'Die Projektdatei liess sich nicht verschlüsseln') : 'Die Projektdatei liess sich nicht verschlüsseln.'), null); return false;
          });
        } }
      ]
    });
    return true;
  }
  LW.befehl('projekt.speichern-geschuetzt', { titel: 'Projektdatei mit Kennwort verschlüsselt speichern', auchGeschuetzt: true,
    aktiv: function () { return !offenesDoc() ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? PROJEKT_LERNENDE : subtle() ? true : SATZ_OHNE_KRYPTO; }, ausfuehren: projektSpeichernGeschuetzt });

  /* Fragt das Kennwort einer verschlüsselten Projektdatei, bis es stimmt oder die Nutzerin abbricht. -> Promise<Text | null> */
  function frageKennwort(text) {
    return new Promise(function (ok) {
      var k = kennwortFeld('Kennwort', false); k.setAttribute('data-feld', 'kennwort');
      var fehlerText = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), fertig = false, laeuft = false;
      ui.dialog({
        titel: 'Kennwort der Projektdatei', breite: 460, klasse: 'lw-dialog--projekt-oeffnen', eingabe: true,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { text: 'Diese Projektdatei ist mit einem Kennwort verschlüsselt. Gib das Kennwort ein, um sie zu öffnen.' }),
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Kennwort' }), k]),
          fehlerText
        ]),
        knoepfe: [
          { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
          { text: 'Öffnen', art: 'haupt', id: 'ok', aktion: function () {
            if (laeuft) return false;
            if (!k.value) { fehlerText.textContent = 'Gib das Kennwort ein.'; fehlerText.hidden = false; k.focus(); return false; }
            laeuft = true;
            return entschluesseln(text, k.value).then(function (klar) { fertig = true; ok(klar); return true; }, function (e) {
              laeuft = false;
              fehlerText.textContent = (e && e.satz ? e.message : SATZ_FALSCH) + (e && e.code === 'kennwort' ? ' Es wurde nichts geöffnet.' : '');
              fehlerText.hidden = false; k.setAttribute('aria-invalid', 'true'); k.focus(); k.select();
              return false;
            });
          } }
        ],
        beimSchliessen: function () { if (!fertig) ok(null); }
      });
    });
  }

  /* ---------- Projektdatei laden ---------- */
  /* K2 (SONST-01 #4): SVG aus einer Projektdatei wird beim Laden bereinigt, mit der vorhandenen Bereinigung des HTML-Dossiers (35-htmldossier.js:
     keine Skripte, keine Ereignisse, nichts von aussen). Ergebnis: bereinigter, wohlgeformter SVG-Text oder null (dann wird das Medium nicht übernommen). */
  function svgSaeubern(text) {
    var D = LW.htmlDossier;
    if (!D || !D.bereinige || typeof text !== 'string') return null;
    try {
      var h = D.bereinige('<!DOCTYPE html><html><body>' + text + '</body></html>').html;
      var svg = new DOMParser().parseFromString(h, 'text/html').body.querySelector('svg');
      if (!svg) return null;
      var aus = new XMLSerializer().serializeToString(svg);
      var xml = new DOMParser().parseFromString(aus, 'image/svg+xml');
      if (xml.getElementsByTagName('parsererror').length || !xml.documentElement || xml.documentElement.localName !== 'svg') return null;
      return aus;
    } catch (e) { return null; }
  }
  /* Original 1:1 (art 'htmldossier'): das Dokument besteht aus html, hat keine Seiten und keine Medien (35-htmldossier.js D.ausText); html wird wie eine fremde Datei bereinigt. */
  function pruefeDossier(d) {
    var D = LW.htmlDossier;
    if (!D || !D.bereinige) throw satzFehler('Das Dossier im Original lässt sich hier nicht öffnen.');
    if (typeof d.html !== 'string' || !d.html.trim()) throw satzFehler('Das Dossier im Original in der Projektdatei enthält keinen Inhalt.');
    var b = D.bereinige(d.html), jetzt = LW.jetzt();
    var doc = { v: 2, id: LW.neueId('d'), art: 'htmldossier', titel: typeof d.titel === 'string' && d.titel.trim() ? d.titel.slice(0, 200) : (b.titel || 'HTML-Dossier'),
      erstellt: d.erstellt || jetzt, geaendert: jetzt, html: b.html, seiten: [], seitenZahl: b.seiten, quelle: typeof d.quelle === 'string' ? d.quelle.slice(0, 200) : '' };
    doc._medien = {};
    return doc;
  }
  function pruefeProjekt(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { throw satzFehler('Das ist keine Projektdatei des Lernwerkzeugs: Der Inhalt lässt sich nicht lesen.'); }
    if (!o || typeof o !== 'object' || o.format !== 'lernwerkzeug') throw satzFehler('Das ist keine Projektdatei des Lernwerkzeugs.');
    if (typeof o.v !== 'number' || o.v > LW.MODELL_V) throw satzFehler('Diese Projektdatei stammt aus einer neueren Fassung des Werkzeugs und kann hier nicht geöffnet werden.');
    var d = o.doc;
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw satzFehler('Die Projektdatei enthält kein Dokument.');
    if (d.art === 'htmldossier') return pruefeDossier(d);
    if (d.art !== 'dokument' && d.art !== 'praesentation') throw satzFehler('Die Projektdatei enthält kein Dokument (Art fehlt oder ist unbekannt).');
    if (!Array.isArray(d.seiten) || !d.seiten.length) throw satzFehler('Das Dokument in der Projektdatei hat keine Seiten.');
    /* X-06c: Text verketteter Rahmen steht in doc.stories (rahmen.bloecke wird nicht gespeichert); dort wird er so geprüft wie der Text eines Rahmens */
    function pruefeBloecke(liste) {
      liste.forEach(function (b) {
        if (!b || typeof b !== 'object' || typeof b.typ !== 'string') throw satzFehler('Ein Absatz in der Projektdatei ist beschädigt.');
        if (b.typ === 'tabelle' && (!Array.isArray(b.zeilen) || b.zeilen.some(function (z) { return !Array.isArray(z); }))) throw satzFehler('Eine Tabelle in der Projektdatei ist beschädigt.');
      });
    }
    var ST = d.stories;
    if (ST != null) {
      if (typeof ST !== 'object' || Array.isArray(ST)) throw satzFehler('Eine Kette von Textrahmen in der Projektdatei ist beschädigt.');
      Object.keys(ST).forEach(function (k) {
        var st = ST[k];
        if (!st || typeof st !== 'object' || !Array.isArray(st.rahmen) || !Array.isArray(st.bloecke) || st.rahmen.some(function (x) { return typeof x !== 'string'; })) throw satzFehler('Eine Kette von Textrahmen in der Projektdatei ist beschädigt.');
        pruefeBloecke(st.bloecke);
      });
    }
    d.seiten.forEach(function (s) {
      if (!s || typeof s !== 'object' || !Array.isArray(s.rahmen)) throw satzFehler('Eine Seite in der Projektdatei ist beschädigt.');
      s.rahmen.forEach(function (r) {
        if (!r || typeof r !== 'object') throw satzFehler('Ein Rahmen in der Projektdatei ist beschädigt.');
        if (r.typ === 'text' || r.typ === undefined) {
          if (typeof r.story === 'string' && ST && ST[r.story]) return;   // verketteter Rahmen: sein Text liegt in der Story
          if (!Array.isArray(r.bloecke)) throw satzFehler('Ein Rahmen in der Projektdatei ist beschädigt.');
          pruefeBloecke(r.bloecke);
        }
      });
    });
    var doc = LW.migriere(d);
    if (doc.nurLesen) throw satzFehler('Diese Projektdatei stammt aus einer neueren Fassung des Werkzeugs und kann hier nicht geöffnet werden.');
    // Inhalt aus Dateien nie ungeprüft: Inline-HTML säubern, fehlende IDs ergänzen
    doc.id = LW.neueId('d');
    doc.titel = typeof doc.titel === 'string' && doc.titel.trim() ? doc.titel.slice(0, 200) : 'Ohne Titel';
    /* SEC-06/SEC-62: Kennungen aus der Datei nur, wenn LW.idGueltig (00-kern.js); sonst neu. Verweise im Text (data-lw-ref, href="#…") und Ketten folgen. */
    var neueIds = new Map();
    function sichereId(alt, praefix) {
      if (LW.idGueltig(alt)) return alt;
      var neu = LW.neueId(praefix);
      if (typeof alt === 'string') neueIds.set(alt, neu);
      return neu;
    }
    doc.seiten.forEach(function (s) {
      s.id = sichereId(s.id, 's');
      s.rahmen.forEach(function (r) {
        var alt = r.id; r.id = sichereId(r.id, 'r');
        if (alt !== r.id && doc.stories && typeof r.story === 'string' && Object.prototype.hasOwnProperty.call(doc.stories, r.story)) {
          var st = doc.stories[r.story]; st.rahmen = st.rahmen.map(function (x) { return x === alt ? r.id : x; });
        }
      });
    });
    if (doc.stories && typeof doc.stories === 'object') Object.keys(doc.stories).forEach(function (k) {   // Schlüssel der Ketten
      if (LW.idGueltig(k)) return;
      var neu = LW.neueId('k'); doc.stories[neu] = doc.stories[k]; delete doc.stories[k];
      doc.seiten.forEach(function (s) { s.rahmen.forEach(function (r) { if (r.story === k) r.story = neu; }); });
    });
    LW.dossier.jederBlockAlle(doc, function (b) {   // auch der Text der Ketten (X-06c)
      b.id = sichereId(b.id, 'b');
      if (b.typ === 'absatz') b.html = LW.saeubern(typeof b.html === 'string' ? b.html : '');
      else if (b.typ === 'tabelle') b.zeilen.forEach(function (z) { z.forEach(function (c) { if (c && !c.weg) c.html = LW.saeubern(typeof c.html === 'string' ? c.html : ''); }); });
      /* SEC-03: starre Bausteine eines Lernpfads (typ 'lp', art 'html_legacy') schon im Modell säubern, nicht erst beim Zeichnen */
      else if (b.typ === 'lp' && b.art === 'html_legacy' && b.props && typeof b.props === 'object') b.props.html = LW.lpZeichner ? LW.lpZeichner.legacyHtml(b.props.html) : '';
    });
    if (neueIds.size) LW.dossier.jederBlockAlle(doc, function (b) {
      function zielNeu(h) {
        if (typeof h !== 'string' || (h.indexOf('data-lw-ref') < 0 && h.indexOf('href="#') < 0)) return h;
        var t = document.createElement('template'); t.innerHTML = h;
        t.content.querySelectorAll('span[data-lw-ref]').forEach(function (e) { var z = e.getAttribute('data-lw-ref'); if (neueIds.has(z)) e.setAttribute('data-lw-ref', neueIds.get(z)); });
        t.content.querySelectorAll('a[href^="#"]').forEach(function (e) { var z = e.getAttribute('href').slice(1); if (neueIds.has(z)) e.setAttribute('href', '#' + neueIds.get(z)); });
        return t.innerHTML;
      }
      if (b.typ === 'absatz') b.html = zielNeu(b.html);
      else if (b.typ === 'tabelle') b.zeilen.forEach(function (z) { z.forEach(function (c) { if (c && !c.weg) c.html = zielNeu(c.html); }); });
    });
    // Bilder, Filme und Ton aus der Datei: nur sauber geformte Einträge mit bekanntem Typ (Film und Ton seit Etappe 5)
    var medien = {};
    if (o.medien && typeof o.medien === 'object') Object.keys(o.medien).forEach(function (mid) {
      var m = o.medien[mid];
      if (m && /^(image\/(png|jpeg|gif|webp|svg\+xml)|video\/(mp4|webm)|audio\/(mpeg|mp4|x-m4a|wav|x-wav|webm|ogg))(;[ \w=.,"-]*)?$/.test(m.typ) && typeof m.b64 === 'string' && /^[A-Za-z0-9+\/=]*$/.test(m.b64)) {
        var eintrag = { typ: m.typ, b64: m.b64, bpx: +m.bpx || 0, hpx: +m.hpx || 0, name: String(m.name || '').slice(0, 120) };
        if (/^image\/svg\+xml/.test(m.typ)) {   // SVG nie ungeprüft: bereinigen, sonst nicht übernehmen
          var sauber = null;
          try { sauber = svgSaeubern(new TextDecoder('utf-8').decode(LW.medien.bytesAusB64(m.b64))); } catch (e) { sauber = null; }
          if (sauber == null) return;
          eintrag.typ = 'image/svg+xml'; eintrag.b64 = LW.medien.b64AusBytes(new TextEncoder().encode(sauber));
        }
        medien[mid] = eintrag;
      }
    });
    doc._medien = medien;
    return doc;
  }
  /* Legt die Bilder der Projektdatei unter neuen IDs ab und trägt die neuen IDs im Dokument ein (ein gemeinsamer Durchlauf mit LW.medienIds: LW.medienDurchlauf,
     06-modell.js; er deckt Seiten, Master, Muster, Stories und Lernpfad ab, K2 SONST-Q03 / BUG-05). bericht (optional): bekommt .fehlend = IDs, die weder in der Datei noch in der Ablage liegen. */
  function medienAblegen(doc, bericht) {
    var medien = doc._medien || {}; delete doc._medien;
    var neu = {}, p = Promise.resolve();
    Object.keys(medien).forEach(function (alt) {
      p = p.then(function () { var m = medien[alt]; return A.mediumSpeichern(doc.id, m); }).then(function (mid) { neu[alt] = mid; });
    });
    return p.then(function () {
      LW.medienDurchlauf(doc, function (o, f) { if (neu[o[f]]) o[f] = neu[o[f]]; });
      /* Bilder, die die Datei nur nennt, aber nicht mitbringt: Liegen sie schon in der Ablage, gehören sie jetzt auch zu diesem Dokument; sonst werden sie gezählt (SONST-Q21). */
      var eigene = {}; Object.keys(neu).forEach(function (k) { eigene[neu[k]] = 1; });
      var fremd = LW.medienIds(doc).filter(function (mid) { return !eigene[mid]; });
      return Promise.all(fremd.map(function (mid) { return LW.medien.hole(mid).then(function () { return null; }, function () { return mid; }); })).then(function (weg) {
        var fehlend = weg.filter(Boolean);
        if (bericht) bericht.fehlend = fehlend;
        return A.medienVerknuepfen(doc.id, fremd.filter(function (mid) { return fehlend.indexOf(mid) < 0; }));
      }).then(function () { return doc; });
    });
  }
  LW.projektMedienAblegen = medienAblegen;
  /* U1c: eine Projektdatei übernehmen (Rumpf des früheren change-Handlers). Aufruf aus projektLaden und aus LW.importDatei (16-rahmen.js, als LW.projektNimmDatei). */
  function nimmDatei(f, dialog) {
    if (!f) return;
    /* Eine verschlüsselte Datei ist um einen Drittel grösser als ihr Inhalt (Base64). */
    if (f.size > LW.projektGrenze.geschuetzt) { ui.toast('Die Datei ist zu gross. Eine Projektdatei darf höchstens ' + mbText(LW.projektGrenze.geschuetzt) + ' MB haben, ohne Kennwort höchstens ' + mbText(LW.projektGrenze.klar) + ' MB. Es wurde nichts verändert.', 'fehler'); return; }
    f.text().then(function (text) {
      if (!geschuetzt(text)) {
        if (f.size > LW.projektGrenze.klar) throw satzFehler('Die Datei ist zu gross: Ohne Kennwort darf eine Projektdatei höchstens ' + mbText(LW.projektGrenze.klar) + ' MB haben.');
        return text;
      }
      if (!subtle()) throw satzFehler('Diese Projektdatei ist verschlüsselt. ' + SATZ_OHNE_KRYPTO.replace('Verschlüsseln', 'Entschlüsseln'));
      return frageKennwort(text);
    }).then(function (text) {
      if (text == null) { ui.toast('Abgebrochen. Es wurde nichts verändert.', 'hinweis'); return null; }
      var doc = pruefeProjekt(text), bericht = {};
      return medienAblegen(doc, bericht).then(function () { return A.speichern(doc); }).then(function () { return LW.oeffne(doc.id); }).then(function (r) {
        if (r) {
          ui.toast('Projektdatei übernommen. Sie liegt als neues Dokument «' + doc.titel + '» vor.', 'ok'); if (dialog) dialog.schliessen();
          var n = bericht.fehlend ? bericht.fehlend.length : 0;
          if (n) ui.toast(n === 1 ? '1 Bild oder Medium fehlt: Es war weder in der Datei noch in der Ablage.' : n + ' Bilder oder Medien fehlen: Sie waren weder in der Datei noch in der Ablage.', 'hinweis');
        }
      });
    }).catch(function (e) { if (e && e.satz) ui.toast(e.message + ' Es wurde nichts verändert.', 'fehler'); else fehler('Die Projektdatei liess sich nicht übernehmen. Es wurde nichts verändert', e); });
  }
  LW.projektNimmDatei = function (f) { nimmDatei(f, null); };
  function projektLaden(dialog) {
    var eingabe = el('input', { type: 'file', accept: '.json,.lernwerk.json,application/json' });
    eingabe.addEventListener('change', function () { nimmDatei(eingabe.files && eingabe.files[0], dialog); });
    eingabe.click();
  }
  LW.befehl('projekt.laden', { titel: 'Projektdatei übernehmen', ausfuehren: function () { projektLaden(null); return true; } });
  LW.projektPruefen = pruefeProjekt;

  /* Knopf im Dialog «Sichern und Fassungen»: ohne crypto.subtle gesperrt, mit Grund */
  function knopfGeschuetzt() {
    var grund = subtle() ? '' : SATZ_OHNE_KRYPTO;
    var b = ui.knopf('Mit Kennwort verschlüsseln …', grund ? 'sperre' : 'ghost', function () { LW.fuehreAus('projekt.speichern-geschuetzt'); }, grund ? 'sperre' : 'download');
    b.setAttribute('data-knopf', 'projekt-geschuetzt');
    if (grund) { b.setAttribute('aria-disabled', 'true'); b.title = grund; }
    return b;
  }

  /* ---------- Vorschau einer Fassung ---------- */
  function zeichneVorschau(ziel, fd) {
    ziel.textContent = '';
    var css = LW.vorlagenCss(fd).split('.lw-seite ').join('.lw-fv-vorschau .lw-seite ');
    var zoom = Math.min(0.5, 300 / (fd.format.b * LW.MM));
    var reihe = el('div', { class: 'lw-fv-vorschau' }, [el('style', { text: css })]);
    fd.seiten.forEach(function (s) {
      var huelle = el('div', { class: 'lw-fv-seite' }, LW.editor.rendereSeite(s, { doc: fd }));
      huelle.style.zoom = String(zoom);
      reihe.appendChild(huelle);
    });
    ziel.appendChild(reihe);
  }

  /* ---------- Dialog ---------- */
  function zeigen() {
    var doc = LW.zustand.doc;
    var wo = A.art === 'datei' ? 'Gespeichert wird als Dateien auf deinem Mac, im Ordner «Daten» (App und Dateien).' : A.art === 'konto' ? 'Gespeichert wird in deinem Claude-Konto, dauerhaft.'
      : 'Gespeichert wird nur in diesem Browser. Das ist ein Notbehelf. Sichere wichtige Arbeit zusätzlich als Projektdatei.';
    var stand = el('span', { class: 'lw-text-leise', id: 'lw-fv-stand', text: standText() });
    var liste = el('div', { class: 'lw-fv-liste' });
    var vorschau = el('div', { class: 'lw-fv-vorschau-rahmen', hidden: true });
    var vorschauTitel = el('h3', { hidden: true });
    var name = el('input', { class: 'lw-eingabe', type: 'text', placeholder: 'Name der Fassung, z. B. «vor dem Elternabend»', 'aria-label': 'Name der Fassung', maxlength: '80' });
    var dlg;

    function laden() {
      return A.fassungen(doc.id).then(zeichneListe, function (e) { liste.textContent = ''; liste.appendChild(el('p', { class: 'lw-fehlertext', text: LW.fehlerText ? LW.fehlerText(e, 'Die Fassungen liessen sich nicht lesen') : 'Die Fassungen liessen sich nicht lesen.' })); });
    }
    function zeichneListe(fs) {
      liste.textContent = '';
      if (!fs.length) { var lt = 'Noch keine früheren Fassungen. Halte oben eine fest, bevor du etwas Grösseres änderst.'; liste.appendChild(ui.leer ? ui.leer({ text: lt, klein: true }) : el('p', { class: 'lw-text-leise lw-leer--klein', style: { padding: 'var(--a3)' }, text: lt })); return; }
      var wort = doc.art === 'praesentation' ? 'Folien' : 'Seiten';
      var kopf = el('thead', {}, el('tr', {}, [el('th', { text: 'Datum' }), el('th', { text: 'Name' }), el('th', { class: 'lw-spalte-zahl', text: wort }), el('th', { text: '' })]));
      var koerper = el('tbody', {}, fs.map(function (f) {
        var knoepfe = el('div', { class: 'lw-fv-knoepfe' }, [
          ui.knopf('Ansehen', 'klein', function () { ansehen(f); }),
          ui.knopf('Wiederherstellen', 'klein', function () { wiederherstellen(f); }),
          f.sicherung ? ui.knopf('Als Datei für ältere Fassung', 'klein', function () { sicherungDatei(doc.id, doc.titel, f); }) : null,   // X-06e, ENTWURF Wortlaut
          ui.knopf('Löschen', 'klein', function () { loeschen(f); })
        ].filter(Boolean));
        return el('tr', { data: { fassung: f.fid } }, [
          el('td', { text: LW.datum(f.zeit) }),
          el('td', { text: f.name || (f.auto ? 'Automatisch' : 'Ohne Namen') }),
          el('td', { class: 'lw-spalte-zahl', text: String(f.seiten == null ? '–' : f.seiten) }),
          el('td', {}, knoepfe)
        ]);
      }));
      liste.appendChild(el('table', { class: 'lw-tabelle-ui lw-fv-tabelle' }, [kopf, koerper]));
    }
    function ansehen(f) {
      A.fassungLaden(doc.id, f.fid).then(function (fd) {
        /* Im Modus «Lernende» zeigt auch die Vorschau nur, was Lernende sehen (keine Lösungen, keine Notizen der Lehrperson). */
        var lern = LW.zustand.modus === 'lernende';
        if (lern) {
          if (!LW.fassung || !LW.fassung.filtere) { ui.toast('Frühere Fassungen siehst du im Modus «Bearbeiten» an.', 'hinweis'); return; }
          fd = LW.fassung.filtere(fd, 'lern');
        }
        vorschau.hidden = false; vorschauTitel.hidden = false;
        vorschauTitel.textContent = 'Vorschau (nur ansehen' + (lern ? ', Sicht der Lernenden' : '') + '): ' + (f.name || (f.auto ? 'Automatisch' : 'Ohne Namen')) + ', ' + LW.datum(f.zeit);
        zeichneVorschau(vorschau, fd);
        vorschau.scrollIntoView({ block: 'nearest' });
      }).catch(function (e) { fehler('Die Fassung liess sich nicht ansehen', e); });
    }
    function wiederherstellen(f) {
      if (LW.zustand.modus !== 'bearbeiten') { ui.toast('Wiederherstellen geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
      if (doc.nurLesen) { ui.toast('Dieses Dokument wird nur gelesen.', 'hinweis'); return; }
      /* Geschütztes Dokument: ablehnen, bevor eine Fassung «Vor dem Wiederherstellen» entsteht. */
      var gesperrt = LW.gesperrt ? LW.gesperrt() : (doc.schutz ? 'Das Dokument ist geschützt. Hebe zuerst den Schutz auf.' : false);
      if (gesperrt) { ui.toast(gesperrt, 'hinweis'); return; }
      E.syncAusDom();
      A.fassungSpeichern(doc.id, 'Vor dem Wiederherstellen', false)
        .then(function () { return A.fassungLaden(doc.id, f.fid); })
        .then(function (fd) {
          if (fd.nurLesen) throw satzFehler('Diese Fassung stammt aus einer neueren Fassung des Werkzeugs.');
          var geaendert = LW.ersetzeInhalt('Fassung wiederherstellen', fd, ['klasse', 'lernsituation']);
          return LW.jetztSpeichern(true).then(function () {
            ui.toast(geaendert ? 'Fassung vom ' + LW.datum(f.zeit) + ' ist wiederhergestellt. Mit Rückgängig kommst du zurück.' : 'Diese Fassung ist gleich wie der jetzige Stand. Es wurde nichts geändert.', geaendert ? 'ok' : 'hinweis');
            stand.textContent = standText();
            return laden();
          });
        })
        .catch(function (e) { fehler('Die Fassung liess sich nicht wiederherstellen', e); });
    }
    function loeschen(f) {
      ui.frage('Fassung löschen', 'Die Fassung «' + (f.name || (f.auto ? 'Automatisch' : 'Ohne Namen')) + '» vom ' + LW.datum(f.zeit) + ' wird gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen', 'sperre').then(function (ja) {
        if (!ja) return;
        /* X-06a: Die Sicherung vor der Umstellung ist der Rückweg zum alten Stand: zweite Rückfrage */
        var zweite = f.sicherung ? ui.frage('Sicherung wirklich löschen?', 'Das ist der Stand vor der Umstellung auf das neue Format. Ohne ihn gibt es keinen Weg zurück zum alten Stand.', 'Sicherung löschen', 'sperre') : Promise.resolve(true);
        return zweite.then(function (ja2) {
          if (!ja2) return;
          return A.fassungLoeschen(doc.id, f.fid, { sicherungAuch: !!f.sicherung }).then(function () { ui.toast('Fassung gelöscht.', 'ok'); return laden(); });
        });
      }).catch(function (e) { fehler('Die Fassung liess sich nicht löschen', e); });
    }
    function festhalten() {
      var n = name.value.trim() || ('Fassung vom ' + LW.datum(LW.jetzt()));
      E.syncAusDom();
      LW.jetztSpeichern(true).then(function (ok) {
        if (!ok) throw satzFehler('Das Dokument liess sich nicht speichern, darum wurde keine Fassung festgehalten.');
        return A.fassungSpeichern(doc.id, n, false);
      }).then(function () { name.value = ''; ui.toast('Fassung «' + n + '» festgehalten.', 'ok'); stand.textContent = standText(); return laden(); })
        .catch(function (e) { fehler('Die Fassung liess sich nicht festhalten', e); });
    }
    name.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); festhalten(); } });

    var inhalt = el('div', { class: 'lw-feldgruppe' }, [
      el('div', { class: 'lw-fv-kopf' }, [
        el('p', {}, [el('b', { text: 'Wo wird gespeichert? ' }), wo, ' ', stand]),
        ui.knopf('Jetzt speichern', 'haupt', function () {
          E.syncAusDom();
          LW.jetztSpeichern(true).then(function (ok) { stand.textContent = standText(); if (ok) ui.toast('Gespeichert.', 'ok'); });
        }, 'sichern')
      ]),
      el('div', { class: 'lw-fv-gruppe' }, [
        el('h3', { text: 'Fassung festhalten' }),
        el('div', { class: 'lw-fv-reihe' }, [name, ui.knopf('Fassung festhalten', 'ghost', festhalten)])
      ]),
      el('div', { class: 'lw-fv-gruppe' }, [el('h3', { text: 'Frühere Fassungen' }), liste]),
      vorschauTitel, vorschau,
      el('div', { class: 'lw-fv-gruppe' }, [
        el('h3', { text: 'Projektdatei' }),
        el('p', { class: 'lw-text-leise', text: 'Eine Projektdatei ist eine Kopie des ganzen Dokuments auf deinem Gerät. Beim Übernehmen entsteht ein neues Dokument. Dein jetziges Dokument bleibt, wie es ist.' }),
        el('div', { class: 'lw-fv-reihe' }, [
          ui.knopf('Projektdatei speichern', 'ghost', function () { LW.fuehreAus('projekt.speichern'); }, 'download'),
          knopfGeschuetzt(),
          ui.knopf('Projektdatei übernehmen', 'ghost', function () { projektLaden(dlg); }, 'upload')
        ]),
        subtle() ? null : el('p', { class: 'lw-text-leise', 'data-teil': 'ohne-krypto', text: SATZ_OHNE_KRYPTO })
      ])
    ]);
    dlg = ui.dialog({ titel: 'Sichern und Fassungen', breite: 880, klasse: 'lw-dialog--fassungen', inhalt: inhalt,
      beimSchliessen: function () { offen = null; }, knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    offen = { stand: stand };
    laden();
    return true;
  }
  LW.an('gespeichert', function () { if (offen && offen.stand.isConnected) offen.stand.textContent = standText(); });
  LW.befehl('fassungen.zeigen', {
    titel: 'Sichern und Fassungen', funktion: 'W15',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: zeigen
  });
  LW.funktionEcht('W15', 'fassungen.zeigen');
})();

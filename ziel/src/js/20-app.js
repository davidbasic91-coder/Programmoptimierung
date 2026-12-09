/* == 20-app.js: Anschluss an die Desktop-App (claude.use('desktop')): feste Ordner, Sicherung, Drucken, Mitteilungen, App-Menü, Installieren.
   Besitzer: Paket «App-Anschluss». Im Browser (kein Dateizugriff) ändert dieses Modul nichts am Verhalten des Werkzeugs. ==
   Schnittstelle laut docs/laufzeit/desktop.txt. Nichts hier ist in der echten App geprüft; getestet ist nur mit einem Nachbau (tests/test_app.py). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;

  /* ---------- feste Ordner (nur hier wird geschrieben) ---------- */
  var BASIS = '~/Bau/Lernwerkzeug-Artefakt';
  var AUSGABE = BASIS + '/Ausgabe';       // Exportdateien
  var SICHERUNG = BASIS + '/Sicherung';   // Sicherungskopien der Dokumente

  var D = null;               // Namensraum «desktop» oder null
  var instStand = 'unavailable';
  var App = LW.app = {
    ordner: { basis: BASIS, ausgabe: AUSGABE, sicherung: SICHERUNG },
    sicherungsAbstandMs: 60000,
    da: function () { return !!(D && D.fs); },
    bereit: null
  };

  /* ---------- kleine Helfer ---------- */
  function code(e) { var m = e && e.message ? String(e.message) : String(e || ''); var i = m.indexOf(':'); return i > 0 && /^[A-Z]{3,}/.test(m) ? m.slice(0, i) : ''; }
  function msg(e) { return e && e.message ? e.message : String(e); }
  /* Fehlermeldung ohne Rohtext (ui.fehler kommt aus dem Kern; sonst gewöhnliche Meldung). */
  function fehl(was, e) { if (ui.fehler) return ui.fehler(was, e); ui.toast(was + '.', 'fehler'); }
  function warte(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function keinFeld(s) { return s === 'granted' ? 'erteilt' : s === 'prompt' ? 'noch nicht gefragt' : s === 'denied' ? 'abgelehnt' : 'nicht verfügbar'; }
  var einmal = {};
  function hinweisEinmal(schluessel, text, art) { if (einmal[schluessel]) return; einmal[schluessel] = 1; ui.toast(text, art || 'hinweis'); }

  /* Dateiname säubern: keine Pfade, keine «..», nichts Verstecktes */
  function saeubere(name) {
    var n = String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').replace(/[\\\/:]/g, '_').replace(/\.{2,}/g, '.').replace(/^[.\s]+/, '').replace(/\s+$/, '');
    if (n.length > 120) { var i = n.lastIndexOf('.'); var ext = i > 0 && n.length - i <= 12 ? n.slice(i) : ''; n = n.slice(0, 120 - ext.length) + ext; }
    return n || 'Datei';
  }
  function teile(name) { var i = name.lastIndexOf('.'); return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, '']; }
  function pfadOk(ordner, pfad) { return pfad.indexOf(ordner + '/') === 0 && pfad.slice(ordner.length + 1).indexOf('/') < 0 && pfad.indexOf('..') < 0; }

  function alsDaten(daten) {
    if (typeof daten === 'string') return Promise.resolve(daten);
    if (typeof Blob !== 'undefined' && daten instanceof Blob) return daten.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    if (daten instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(daten));
    if (ArrayBuffer.isView(daten)) return Promise.resolve(new Uint8Array(daten.buffer, daten.byteOffset, daten.byteLength));
    return Promise.reject(new Error('Unbekannte Art von Daten.'));
  }
  function schreibeRoh(pfad, inhalt) { return typeof inhalt === 'string' ? D.fs.writeFile(pfad, inhalt, 'utf8') : D.fs.writeFile(pfad, inhalt); }

  /* ---------- Rechte: erst fragen, wenn gebraucht, vorher in einem Satz sagen wofür ---------- */
  var neinDiese = {};
  var ERKLAERUNG = {
    'full-access': ['Dateien auf deinem Mac', 'Damit das Werkzeug fertige Dateien in den Ordner «Ausgabe» und Sicherungskopien in den Ordner «Sicherung» auf deinem Mac ablegen kann, braucht die App das Recht «Dateien und Programme». Das Werkzeug schreibt nur in diese Ordner und in den Ordner «Daten» (deine Dokumente und das Verzeichnis der Vault-Suche); den Vault liest es nur. Danach fragt die App dich selbst nochmals.'],
    'menu-bar': ['Eintrag in der Menüleiste', 'Das Werkzeug kann oben rechts in der Menüleiste einen Eintrag zeigen, mit dem du die Vorführung startest und blätterst, auch wenn ein anderes Programm vorn ist. Dafür braucht die App das Recht «Menüleiste».'],
    'overlay': ['Schwebendes Fenster', 'Damit das Werkzeug als kleines Fenster immer vorn bleiben oder durchsichtig über dem ganzen Bildschirm liegen kann (Laserpunkt und Stift über anderen Programmen), braucht die App das Recht «Schwebendes Fenster».'],
    'shortcuts': ['Tastenkürzel', 'Damit du den Laserpunkt und den Stift auch dann ein- und ausschalten kannst, wenn ein anderes Programm vorn ist, braucht die App das Recht «Tastenkürzel».'],
    'notifications': ['Mitteilungen', 'Das Werkzeug kann dir eine Mitteilung zeigen, wenn eine Datei oder Sicherung fertig ist. Dafür braucht die App das Recht «Mitteilungen».']
  };
  function rechtStand(name) {
    if (!D || !D.permissions || !D.permissions.state) return Promise.resolve('granted'); // nicht abfragbar: einfach versuchen
    return Promise.resolve().then(function () { return D.permissions.state(name); }).then(function (s) { return s; }, function () { return 'granted'; });
  }
  /* true = darf; false = nein (abgelehnt, nicht verfügbar oder Nutzer will nicht). Fragt nur, wenn mitFrage und noch nicht gefragt. */
  function recht(name, mitFrage) {
    return rechtStand(name).then(function (s) {
      if (s === 'granted') return true;
      if (s !== 'prompt' || !mitFrage || neinDiese[name]) return false;
      return ui.frage(ERKLAERUNG[name][0], ERKLAERUNG[name][1], 'Weiter', 'haupt').then(function (ja) {
        if (!ja) { neinDiese[name] = true; return false; }
        return Promise.resolve().then(function () { return D.permissions.request([name]); }).then(function (r) {
          var ok = !!(r && r[name] === 'granted');
          if (!ok) neinDiese[name] = true;
          return ok;
        }, function () { return false; });
      });
    });
  }
  function keinRechtHinweis() {
    return rechtStand('full-access').then(function (s) {
      if (s === 'denied') hinweisEinmal('dateien-nein', 'Die App darf keine Dateien auf deinem Mac ablegen. Die Datei wird stattdessen normal heruntergeladen. Unter «App und Dateien» kannst du das Recht ändern.');
      else if (s === 'unavailable') hinweisEinmal('dateien-nein', 'In diesem Fenster ist der Dateizugriff nicht verfügbar. Die Datei wird stattdessen normal heruntergeladen.');
      else hinweisEinmal('dateien-nein', 'Ohne das Recht für Dateien wird die Datei normal heruntergeladen.');
    });
  }

  /* ---------- Ordner und Dateien ---------- */
  function ordnerSichern(pfad) { return D.fs.mkdir(pfad, { recursive: true }); }

  function dreiWege(titel, text, knoepfe) {
    return new Promise(function (ok) {
      var gewaehlt = null;
      ui.dialog({
        titel: titel, breite: 480, fest: false, inhalt: el('p', { text: text }),
        knoepfe: knoepfe.map(function (k) { return { text: k.text, art: k.art, id: k.id, aktion: function () { gewaehlt = k.id; } }; }),
        beimSchliessen: function () { ok(gewaehlt || 'abbrechen'); }
      });
    });
  }
  function freierName(name) {
    var t = teile(name), n = 2;
    function versuch() {
      if (n > 999) return Promise.reject(new Error('Kein freier Name gefunden.'));
      var kandidat = t[0] + ' ' + n + t[1];
      return D.fs.exists(AUSGABE + '/' + kandidat).then(function (da) { if (!da) return kandidat; n += 1; return versuch(); });
    }
    return versuch();
  }

  var reihe = Promise.resolve();   // Speichern nacheinander, damit sich Rückfragen nicht überlagern
  App.letzteDatei = null;
  App.speichereDatei = function (name, daten) {
    var lauf = reihe.then(function () { return speichereIntern(name, daten); });
    reihe = lauf.then(function () {}, function () {});
    return lauf;
  };
  function speichereIntern(name, daten) {
    if (!App.da()) return Promise.resolve('weiter');
    var sauber = saeubere(name), pfad = AUSGABE + '/' + sauber;
    if (!pfadOk(AUSGABE, pfad)) return Promise.reject(new Error('Dateiname nicht erlaubt.'));
    return recht('full-access', true).then(function (darf) {
      if (!darf) return keinRechtHinweis().then(function () { return 'weiter'; });
      return ordnerSichern(AUSGABE).then(function () { return D.fs.exists(pfad); }).then(function (gibt) {
        if (!gibt) return pfad;
        return dreiWege('Datei gibt es schon', '«' + sauber + '» liegt schon im Ordner «Ausgabe». Ersetzen: die alte Datei kommt in den Papierkorb, die neue nimmt ihren Platz. Neuer Name: beide Dateien bleiben.', [
          { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
          { text: 'Ersetzen', art: 'ghost', id: 'ersetzen' },
          { text: 'Neuer Name', art: 'haupt', id: 'neu' }]).then(function (w) {
          if (w === 'ersetzen') {
            return D.fs.exists(pfad).then(function (nochDa) { return nochDa ? D.shell.trashItem(pfad) : null; }).then(function () { return pfad; }, function (e) {
              fehl('Die alte Datei liess sich nicht in den Papierkorb legen. Es wurde nichts geändert', e);
              return null;
            });
          }
          if (w === 'neu') return freierName(sauber).then(function (n) { return AUSGABE + '/' + n; });
          return null;
        });
      }).then(function (ziel) {
        if (!ziel) { return 'abgebrochen'; }
        if (!pfadOk(AUSGABE, ziel)) throw new Error('Dateiname nicht erlaubt.');
        return alsDaten(daten).then(function (inhalt) { return schreibeRoh(ziel, inhalt); }).then(function () {
          App.letzteDatei = ziel;
          meldeFertig(ziel);
          return true;
        });
      }).then(function (r) {
        if (r === 'abgebrochen') { ui.toast('Nicht gespeichert.', 'hinweis'); return false; }
        return r;
      }, function (e) {
        var c = code(e);
        if (c === 'EPERM' || c === 'ENOSYS') return keinRechtHinweis().then(function () { return 'weiter'; });
        throw e;
      });
    });
  }
  function meldeFertig(pfad) {
    var datei = pfad.slice(pfad.lastIndexOf('/') + 1);
    ui.toast('«' + datei + '» liegt im Ordner «Ausgabe».', 'ok');
    var lage = document.getElementById('lw-toasts'), t = lage && lage.lastElementChild;
    if (t) {
      t.appendChild(ui.knopf('Im Finder zeigen', 'klein', function () { zeigeImFinder(pfad); }));
      t.appendChild(ui.knopf('Öffnen', 'klein', function () { oeffnePfad(pfad); }));
    }
    App.melde('Datei gespeichert', '«' + datei + '» liegt im Ordner «Ausgabe».', { immer: true });
  }
  function zeigeImFinder(pfad) { return Promise.resolve().then(function () { return D.shell.showItemInFolder(pfad); }).catch(function (e) { fehl('Der Finder liess sich nicht öffnen', e); }); }
  function oeffnePfad(pfad) { return Promise.resolve().then(function () { return D.shell.openPath(pfad); }).catch(function (e) { fehl('Die Datei liess sich nicht öffnen', e); }); }

  /* ---------- Mitteilungen ---------- */
  var benachrichtigtFrage = false;
  App.melde = function (titel, text, opt) {
    if (!(D && D.notification && D.notification.show)) return Promise.resolve(false);
    if (!(opt && opt.immer) && document.hasFocus() && document.visibilityState === 'visible') return Promise.resolve(false);
    var body = String(titel || '') + (text ? ': ' + text : '');
    return rechtStand('notifications').then(function (s) {
      if (s === 'prompt' && !benachrichtigtFrage && !neinDiese.notifications && document.visibilityState === 'visible') { benachrichtigtFrage = true; return recht('notifications', true); }
      return s === 'granted';
    }).then(function (ok) {
      if (!ok) return false;
      return D.notification.show({ body: body.slice(0, 300) }).then(function () { return true; });
    }).catch(function () { return false; }); // Mitteilungen sind nur ein Zusatz: Fehler hier stören nicht
  };

  /* ---------- Sicherungskopien ---------- */
  var sich = { letzte: {}, stand: {}, timer: {}, snap: {}, fehlerGemeldet: false, sitzungErste: false, info: null };
  var sichReihe = Promise.resolve();
  function snapshot(doc) {
    /* K-01d: dieselbe Zielversion wie beim Speichern in der Ablage (v3 nur mit Ketten), damit ältere Fassungen eine Kette nicht still verlieren */
    var v = LW.ablage && LW.ablage.zielVersion ? LW.ablage.zielVersion(doc) : 1, d = v === doc.v ? doc : Object.assign({}, doc, { v: v });
    return { id: doc.id, titel: doc.titel || 'Ohne Titel', geaendert: doc.geaendert, json: JSON.stringify({ format: 'lernwerkzeug', v: v, doc: d }) };
  }
  function sicherungsPfad(s) { return SICHERUNG + '/' + saeubere(s.titel).replace(/^_+$/, 'Dokument') + ' (' + saeubere(s.id) + ').lernwerk.json'; }
  /* ask: true = darf nachfragen (nach Klick), sonst nur wenn das Recht schon da ist */
  function schreibeSicherung(s, ask) {
    var lauf = sichReihe.then(function () {
      return recht('full-access', !!ask).then(function (darf) {
        if (!darf) {
          if (ask) return keinRechtHinweis().then(function () { return false; });
          hinweisEinmal('sicherung-recht', 'Für Sicherungskopien auf deinem Mac fehlt der App das Recht für Dateien. Öffne «App und Dateien», um es zu erteilen.');
          return false;
        }
        var pfad = sicherungsPfad(s);
        if (!pfadOk(SICHERUNG, pfad)) throw new Error('Dateiname nicht erlaubt.');
        return ordnerSichern(SICHERUNG).then(function () { return schreibeRoh(pfad, s.json); }).then(function () {
          sich.letzte[s.id] = Date.now(); sich.stand[s.id] = s.geaendert; sich.fehlerGemeldet = false;
          sich.info = { zeit: new Date().toISOString(), titel: s.titel, pfad: pfad };
          if (!sich.sitzungErste) { sich.sitzungErste = true; App.melde('Sicherung', 'Erste Sicherungskopie dieser Sitzung geschrieben.', { immer: true }); }
          return pfad;
        });
      });
    }).catch(function (e) {
      if (!sich.fehlerGemeldet) { sich.fehlerGemeldet = true; fehl('Die Sicherungskopie auf deinem Mac liess sich nicht schreiben. Weitere Fehler dieser Art melde ich nicht einzeln', e); }
      return false;
    });
    sichReihe = lauf.then(function () {}, function () {});
    return lauf;
  }
  function nachSpeichern() {
    if (!App.da()) return;
    var doc = LW.zustand.doc;
    if (!doc || doc.nurLesen) return;
    if (sich.stand[doc.id] === doc.geaendert) return;      // nichts Neues seit der letzten Sicherung (oder nur geöffnet)
    var s = snapshot(doc), id = doc.id;
    var rest = (sich.letzte[id] || 0) + App.sicherungsAbstandMs - Date.now();
    if (rest <= 0 && !sich.timer[id]) { schreibeSicherung(s, false); return; }
    sich.snap[id] = s;                                       // neuester Stand merken, später schreiben
    if (!sich.timer[id]) sich.timer[id] = setTimeout(function () {
      delete sich.timer[id]; var neu = sich.snap[id]; delete sich.snap[id];
      if (neu && sich.stand[id] !== neu.geaendert) schreibeSicherung(neu, false);
    }, Math.max(rest, 0));
  }
  /* sofort, ohne Wartezeit; darf nach dem Recht fragen (kommt aus einem Klick) */
  App.sicherungJetzt = function () {
    var doc = LW.zustand.doc;
    if (!App.da()) { ui.toast('Sicherungskopien gibt es nur in der installierten App.', 'hinweis'); return Promise.resolve(false); }
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return Promise.resolve(false); }
    LW.editor.syncAusDom();
    var id = doc.id;
    if (sich.timer[id]) { clearTimeout(sich.timer[id]); delete sich.timer[id]; delete sich.snap[id]; }
    var fs = ui.fortschritt ? ui.fortschritt('Die Sicherungskopie wird geschrieben …') : null;
    return schreibeSicherung(snapshot(doc), true).then(function (pfad) {
      var t = 'Sicherungskopie geschrieben: Ordner «Sicherung».';
      if (fs) { if (pfad) fs.fertig(t, 'ok'); else fs.weg(); }
      else if (pfad) ui.toast(t, 'ok');
      return !!pfad;
    });
  };
  LW.an('gespeichert', function (w) { if (w === 'gespeichert') { try { nachSpeichern(); } catch (e) { console.error('Sicherung', e); } } });
  LW.an('doc-geladen', function (doc) {
    if (doc) sich.stand[doc.id] = doc.geaendert;             // ein nur geöffnetes Dokument braucht keine neue Kopie
  });

  /* ---------- Drucken ---------- */
  var druckt = false;
  var DRUCK_BROWSER = 'Drucken geht nur in der installierten App. Im Browser: PDF speichern und von dort drucken.';
  function druckFehler(e) {
    var c = code(e);
    if (c === 'EBUSY') return 'Das Fenster ist gerade nicht bereit zum Drucken. Klick einmal ins Fenster, schliesse offene Dialoge und versuch es nochmals.';
    if (c === 'ENOTSUP') return 'Drucken geht nicht, solange das Fenster versteckt oder klein im Dock ist. Hol es nach vorne und versuch es nochmals.';
    if (c === 'EPERM') return 'Die App hat das Drucken nicht erlaubt.';
    try { console.error('Drucken', e); } catch (x) { /* Konsole nicht da */ }
    return 'Das Drucken ging nicht. Versuch es nochmals.';
  }
  App.drucken = function () {            // aus einem Klick oder Tastendruck aufrufen
    if (!(D && D.window && D.window.print)) { ui.toast(DRUCK_BROWSER, 'hinweis'); return Promise.resolve(false); }
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return Promise.resolve(false); }
    if (druckt) return Promise.resolve(false);
    druckt = true;
    var b = document.getElementById('lw-seiten'), altZoom = b ? b.style.zoom : '';
    return Promise.resolve().then(function () {
      if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
      LW.editor.syncAusDom();
      if (b) b.style.zoom = '1';           // neutral; die Druck-Stile (60-kern.css) setzen es ebenfalls
      return warte(60);
    }).then(function () { return D.window.print(); }).then(function (ok) {
      if (!ok) ui.toast('Nicht gedruckt.', 'hinweis');
      return !!ok;
    }, function (e) { ui.toast(druckFehler(e), 'hinweis'); return false; }).then(function (r) {
      if (b) b.style.zoom = altZoom;
      druckt = false;
      return r;
    });
  };
  LW.befehl('app.drucken', {
    titel: 'Drucken', kuerzel: '⌘P',
    aktiv: function () {
      if (!(D && D.window && D.window.print)) return DRUCK_BROWSER;
      return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.';
    },
    ausfuehren: function () { return App.drucken(); }
  });
  document.addEventListener('keydown', function (e) {       // ⌘P nur in der App abfangen; im Browser bleibt alles wie es ist
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || String(e.key).toLowerCase() !== 'p') return;
    if (!(D && D.window && D.window.print) || LW.zustand.ansicht !== 'editor' || ui.dialogOffen()) return;
    e.preventDefault();
    LW.fuehreAus('app.drucken');
  });

  /* ---------- Installieren ---------- */
  function ladeInstallStand() {
    if (!(D && D.install && D.install.state)) { instStand = 'unavailable'; return Promise.resolve(instStand); }
    return Promise.resolve().then(function () { return D.install.state(); }).then(function (s) { instStand = s || 'unavailable'; return instStand; }, function () { instStand = 'unavailable'; return instStand; });
  }
  App.installieren = function () {   // muss direkt aus einem Klick kommen (kein await davor)
    if (!(D && D.install && D.install.request)) { ui.toast('Installieren geht hier nicht.', 'hinweis'); return Promise.resolve('unavailable'); }
    return Promise.resolve().then(function () { return D.install.request(); }).then(function (r) {
      if (r === 'installed') ui.toast('Die Installation läuft. Claude meldet sich selbst, wenn sie fertig ist oder nicht geklappt hat.', 'ok');
      else if (r === 'cancelled') ui.toast('Installation abgebrochen.', 'hinweis');
      else ui.toast('Installieren ist gerade nicht möglich.', 'hinweis');
      ladeInstallStand();
      return r;
    }, function (e) {
      ui.toast(code(e) === 'EPERM' ? 'Bitte drück den Knopf nochmals: Installieren braucht einen Klick von dir.' : 'Die App liess sich nicht installieren. Versuch es später nochmals.', 'hinweis');
      return 'failed';
    });
  };
  LW.befehl('app.installieren', {
    titel: 'Als App installieren',
    aktiv: function () {
      if (instStand === 'available') return true;
      if (instStand === 'installed') return App.da() ? 'Du arbeitest schon in der installierten App.' : 'Die App ist auf diesem Mac schon installiert. Öffne sie über ihr Symbol.';
      return 'Installieren geht nur im Claude-Programm auf dem Mac, nicht im Browser.';
    },
    ausfuehren: function () { return App.installieren(); }
  });

  /* ---------- Sicherung jetzt, App und Dateien ---------- */
  LW.befehl('app.sicherung-jetzt', {
    titel: 'Sicherungskopie jetzt schreiben', versteckt: true,
    aktiv: function () { return !App.da() ? 'Sicherungskopien gibt es nur in der installierten App.' : (LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'); },
    ausfuehren: function () { return App.sicherungJetzt(); }
  });
  function oeffneOrdner() {
    return recht('full-access', true).then(function (darf) {
      if (!darf) return keinRechtHinweis();
      return ordnerSichern(AUSGABE).then(function () { return ordnerSichern(SICHERUNG); }).then(function () { return D.shell.openPath(BASIS); }).catch(function () { return D.shell.showItemInFolder(AUSGABE); });
    }).catch(function (e) { fehl('Der Ordner liess sich nicht öffnen', e); });
  }
  App.zeigen = function () {
    return Promise.all([ladeInstallStand(), rechtStand('full-access'), rechtStand('notifications')]).then(function (r) {
      var da = App.da(), voll = r[1], mit = r[2];
      var stand = da ? 'Du arbeitest in der installierten App.' : (D ? 'Du arbeitest im Browser oder in einem Fenster ohne Dateizugriff.' : 'Du arbeitest im Browser. Die App-Funktionen sind aus.');
      var letzte = sich.info ? LW.uhr(sich.info.zeit) + ' Uhr, «' + sich.info.titel + '»' : 'noch keine in dieser Sitzung';
      var zeilen = [['Stand', stand]];
      if (da) {
        zeilen.push(['Recht «Dateien und Programme»', keinFeld(voll)]);
        zeilen.push(['Recht «Mitteilungen»', keinFeld(mit)]);
      } else zeilen.push(['Rechte', 'Rechte gibt es nur in der installierten App.']);
      zeilen.push(['Ordner für Exportdateien', AUSGABE], ['Ordner für Sicherungskopien', SICHERUNG], ['Letzte Sicherung', da ? letzte : 'nur in der installierten App']);
      var art = LW.ablage.art, ue = LW.ablage.uebernahme, uf = LW.ablage.uebernahmeFehler;
      zeilen.push(['Ablage der Dokumente', art === 'datei' ? 'Dateien auf diesem Mac' : art === 'konto' ? 'Dein Claude-Konto' : 'Nur dieser Browser']);
      if (art === 'datei') zeilen.push(['Ordner der Dokumente', LW.ablageDatei.ordner],
        ['Übernahme aus dem Konto', ue ? (ue.schon ? 'schon früher erledigt' : ue.anzahl + ' Einträge übernommen' + (ue.uebersprungen && ue.uebersprungen.length ? ', ' + ue.uebersprungen.length + ' schon vorhanden' : '')) : 'nicht nötig']);
      else if (uf) zeilen.push(['Übernahme in Dateien', 'ging nicht. Die Dokumente bleiben im Konto. Beim nächsten Start wird es nochmals versucht.']);
      var inhalt = el('div', {}, [
        el('table', { class: 'lw-tabelle-ui' }, el('tbody', {}, zeilen.map(function (z) { return el('tr', {}, [el('td', { text: z[0] }), el('td', { text: z[1] })]); }))),
        da && (voll === 'denied' || mit === 'denied') && D.permissions && D.permissions.manage ? el('p', {}, ui.knopf('Rechte verwalten', 'ghost', function () { D.permissions.manage().catch(function (e) { fehl('Die Rechte liessen sich nicht öffnen', e); }); })) : null,
        el('p', { class: 'lw-text-leise', text: da ? (LW.ablage.art === 'datei' ? 'Das Werkzeug schreibt nur in die Ordner «Ausgabe», «Sicherung» und «Daten». Die Dokumente selbst liegen im Ordner «Daten», Datei für Datei: bitte nicht von Hand ändern. ' : 'Das Werkzeug schreibt nur in diese zwei Ordner. ') + 'Eine bestehende Datei ersetzt es erst, wenn du auf «Ersetzen» drückst; die alte kommt dann in den Papierkorb.' : 'Dateien gehen hier über den normalen Download. Sicherungskopien auf dem Mac gibt es nur in der installierten App.' })
      ]);
      var knoepfe = [{ text: 'Schliessen', art: 'ghost' }];
      if (instStand === 'available') knoepfe.push({ text: 'Als App installieren', art: 'ghost', aktion: function () { App.installieren(); } });
      if (da) {
        knoepfe.push({ text: 'Jetzt sichern', art: 'ghost', aktion: function () { App.sicherungJetzt(); } });
        knoepfe.push({ text: 'Ordner öffnen', art: 'haupt', aktion: function () { oeffneOrdner(); } });
      }
      ui.dialog({ titel: 'App und Dateien', breite: 560, inhalt: inhalt, knoepfe: knoepfe });
      return true;
    });
  };
  LW.befehl('app.zeigen', { titel: 'App und Dateien', ausfuehren: function () { return App.zeigen(); } });

  /* ---------- App-Rahmen: Symbol und Menü ---------- */
  /* B16 (Logo von David, aenderungen/analyse-b/logo/app-icon.svg): App-Symbol aus dem Logo. Braunverlauf an B15 «Warmgrau» angeglichen
     (Wunsch David: «aus einem Guss»): oben #8C5832 (der eine Braunton aus B15), unten #2A1810 (Wahl Opus B); Ring golden wie geliefert. symbolAusLogo() -> Promise<PNG-Data-URL | null>;
     gelingt das Zeichnen nicht (kein Canvas, Bild lädt nicht), gilt die bisherige Zeichnung zeichneSymbol(). Das Favicon steht in src/rest/00-kopf.html. */
  var LOGO_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\" width=\"1024\" height=\"1024\"><defs><linearGradient id=\"bs-hg\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8C5832\"/><stop offset=\"1\" stop-color=\"#2A1810\"/></linearGradient></defs><defs><linearGradient id=\"bs-e-g\" gradientUnits=\"userSpaceOnUse\" x1=\"20\" y1=\"5\" x2=\"75\" y2=\"95\"><stop offset=\"0\" stop-color=\"#FFEBB0\"/><stop offset=\"1\" stop-color=\"#DD9C34\"/></linearGradient><linearGradient id=\"bs-e-w\" gradientUnits=\"userSpaceOnUse\" x1=\"20\" y1=\"5\" x2=\"75\" y2=\"95\"><stop offset=\"0\" stop-color=\"#FFFFFF\"/><stop offset=\"1\" stop-color=\"#E6D8C8\"/></linearGradient></defs><rect width=\"100\" height=\"100\" rx=\"22.5\" fill=\"url(#bs-hg)\"/><g transform=\"translate(14 14) scale(.72)\"><path d=\"M65.39 12.92A42 42 0 1 1 34.61 12.92\" fill=\"none\" stroke=\"url(#bs-e-g)\" stroke-width=\"6.2\" stroke-linecap=\"round\"/><mask id=\"bs-e-b\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"100\" height=\"100\"><rect width=\"100\" height=\"100\" fill=\"#fff\"/><path d=\"M48.6 4.6Q50 1.8 51.4 4.6C57 16 69.5 28.5 69.5 41C69.5 49 64 54 57 57.5L52 60Q50 61 48 60L43 57.5C36 54 30.5 49 30.5 41C30.5 28.5 43 16 48.6 4.6Z\" fill=\"#000\" stroke=\"#000\" stroke-width=\"8.8\" stroke-linejoin=\"round\"/></mask><g mask=\"url(#bs-e-b)\"><path d=\"M48.2 69.5C42 62 33.5 60 25.5 61.4Q23 62 23 64.8V74.5Q23 77.6 26.2 77C34 75.8 42 78.2 48.2 86Z\" fill=\"url(#bs-e-w)\"/><g transform=\"matrix(-1 0 0 1 100 0)\"><path d=\"M48.2 69.5C42 62 33.5 60 25.5 61.4Q23 62 23 64.8V74.5Q23 77.6 26.2 77C34 75.8 42 78.2 48.2 86Z\" fill=\"url(#bs-e-w)\"/></g></g><mask id=\"bs-e-f\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"100\" height=\"100\"><rect width=\"100\" height=\"100\" fill=\"#fff\"/><path d=\"M49.7 0H50.3L51.9 24.2V39H48.1V24.2Z\" fill=\"#000\"/><circle cx=\"50\" cy=\"39\" r=\"6.4\" fill=\"#000\"/></mask><g mask=\"url(#bs-e-f)\"><path d=\"M48.6 4.6Q50 1.8 51.4 4.6C57 16 69.5 28.5 69.5 41C69.5 49 64 54 57 57.5L52 60Q50 61 48 60L43 57.5C36 54 30.5 49 30.5 41C30.5 28.5 43 16 48.6 4.6Z\" fill=\"url(#bs-e-w)\"/></g></g></svg>";
  function symbolAusLogo() {
    return new Promise(function (ok) {
      try {
        var c = document.createElement('canvas'); c.width = c.height = 256;
        var g = c.getContext('2d'), bildEl = new Image();
        if (!g) { ok(null); return; }
        bildEl.onload = function () { try { g.drawImage(bildEl, 0, 0, 256, 256); ok(c.toDataURL('image/png')); } catch (e) { ok(null); } };
        bildEl.onerror = function () { ok(null); };
        bildEl.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO_SVG);
      } catch (e) { ok(null); }
    });
  }
  App._symbolAusLogo = symbolAusLogo;   // zum Prüfen
  App._logoSvg = LOGO_SVG;
  function zeichneSymbol() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'); if (!g) return null;
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    g.fillStyle = '#38291C'; rr(8, 8, 240, 240, 54); g.fill();             // Braun
    g.fillStyle = '#F8F5F1'; rr(66, 44, 124, 168, 10); g.fill();            // Seite
    g.fillStyle = '#8F3E2E';                                                // Kupfer: Titelbalken und Zeilen
    g.fillRect(84, 66, 62, 14);
    for (var i = 0; i < 4; i++) g.fillRect(84, 98 + i * 22, i === 3 ? 56 : 88, 8);
    g.beginPath(); g.moveTo(190, 44); g.lineTo(190, 82); g.lineTo(152, 44); g.closePath(); g.fill();   // umgeschlagene Ecke
    return c.toDataURL('image/png');
  }
  function baueMenue() {
    if (!(D && D.Menu && D.Menu.setApplicationMenu)) return Promise.resolve(false);
    function befehl(id) { return function () { LW.fuehreAus(id); }; }
    var datei = [];
    if (LW.befehle['dokument.neu']) datei.push({ label: 'Neues Dokument', accelerator: 'CmdOrCtrl+N', click: befehl('dokument.neu') });
    datei.push({ label: 'Speichern', click: function () {
      if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return; }
      LW.jetztSpeichern(true).then(function (ok) { if (ok) ui.toast('Gespeichert.', 'ok'); });
    } });
    if (LW.befehle['app.drucken'] || LW.befehle['export.pdf']) datei.push({ type: 'separator' });
    if (LW.befehle['app.drucken']) datei.push({ label: 'Drucken …', click: befehl('app.drucken') });
    if (LW.befehle['export.pdf']) datei.push({ label: 'PDF speichern', click: befehl('export.pdf') });
    var werk = [];
    if (LW.befehle.befehlsfeld) werk.push({ label: 'Befehle und Suche', click: befehl('befehlsfeld') });
    werk.push({ label: 'App und Dateien', click: befehl('app.zeigen') });
    var schau = vorfuehrMenue();
    var leiste = [{ label: 'Datei', submenu: datei }, { role: 'editMenu' }];
    if (schau.length) leiste.push({ label: 'Vorführen', submenu: schau });
    leiste.push({ label: 'Werkzeug', submenu: werk });
    return Promise.resolve().then(function () {
      return D.Menu.setApplicationMenu(leiste);
    }).then(function () { return true; }, function (e) { console.warn('Anwendungsmenü:', msg(e)); return false; });
  }
  /* ---------- Vorführen im App-Menü und in der Menüleiste (Etappe 5) ---------- */
  function vorfuehrMenue() {
    if (!LW.schau || !LW.befehle['schau.start']) return [];
    var laeuft = LW.schau.laeuft(), offen = !!LW.zustand.doc && LW.zustand.ansicht === 'editor';
    function tu(fn) { return function () { try { fn(); } catch (e) { console.error('LW App Menü', e); } }; }
    return [
      { label: 'Von Anfang an vorführen', enabled: offen && !laeuft, click: tu(function () { LW.fuehreAus('schau.start'); }) },
      { label: 'Ab dieser Folie vorführen', enabled: offen && !laeuft, click: tu(function () { LW.fuehreAus('schau.start-aktuell'); }) },
      { type: 'separator' },
      { label: 'Nächste Folie', enabled: laeuft, click: tu(function () { LW.schau.weiter(); }) },
      { label: 'Vorherige Folie', enabled: laeuft, click: tu(function () { LW.schau.zurueck(); }) },
      { label: 'Vorführung beenden', enabled: laeuft, click: tu(function () { LW.schau.ende(); }) }
    ];
  }
  var leisteAn = false;
  /* Setzt oder entfernt den Eintrag oben rechts in der Menüleiste. mitFrage: darf nach dem Recht fragen. -> Promise<bool> (steht er?) */
  function setzeMenueleiste(mitFrage) {
    if (!(D && D.tray && D.tray.set)) return Promise.resolve(false);
    if (LW.ablage.gemerkt('menueleiste', true) === false) { leisteAn = false; return Promise.resolve().then(function () { return D.tray.remove(); }).then(function () { return false; }, function () { return false; }); }
    return recht('menu-bar', mitFrage).then(function (ok) {
      if (!ok) { leisteAn = false; return false; }
      var menu = [{ label: 'Werkzeug zeigen', click: function () { if (D.window && D.window.show) D.window.show().catch(function () {}); } }];
      var schau = vorfuehrMenue(); if (schau.length) menu = menu.concat([{ type: 'separator' }], schau);
      return D.tray.set({ title: 'Lernwerkzeug', toolTip: LW.schau && LW.schau.laeuft() ? 'Vorführung läuft' : 'Lernwerkzeug', menu: menu }).then(function () { leisteAn = true; return true; });
    }).catch(function (e) { console.warn('Menüleiste:', msg(e)); leisteAn = false; return false; });
  }
  /* Für das Fenster-Modul (78-schwebe.js, Etappe 5): Zugang zur App-Schnittstelle und zu den Rechten. Kein anderes Modul benutzt das. */
  App.roh = function () { return App.da() ? D : null; };
  App.recht = function (name, mitFrage) { return D ? recht(name, mitFrage) : Promise.resolve(false); };
  App.menueleisteAn = function () { return leisteAn; };
  function frischeMenues() { if (!App.da()) return; baueMenue(); setzeMenueleiste(false); }
  ['schau-start', 'schau-ende', 'doc-geladen', 'ansicht'].forEach(function (ev) { LW.an(ev, frischeMenues); });
  LW.befehl('app.menueleiste', { titel: 'Eintrag in der Menüleiste ein oder aus (nur in der App)', aktiv: function () { return D && D.tray && D.tray.set ? true : 'Das geht nur in der installierten App.'; }, ausfuehren: function () {
    var an = !leisteAn; LW.ablage.merke('menueleiste', an);
    return setzeMenueleiste(true).then(function (steht) {
      if (an && !steht) { LW.ablage.merke('menueleiste', true); ui.toast('Der Eintrag in der Menüleiste konnte nicht gesetzt werden. Das Recht «Menüleiste» fehlt. Unter «App und Dateien» kannst du die Rechte verwalten.', 'hinweis'); return false; }
      ui.toast(steht ? 'Oben rechts in der Menüleiste steht jetzt «Lernwerkzeug». Dort startest du die Vorführung und blätterst.' : 'Der Eintrag in der Menüleiste ist weg.', 'ok'); return steht;
    });
  } });

  /* ---------- Start ---------- */
  var startOk = new Promise(function (ok) { var fertig = false; LW.an('bereit', function () { if (!fertig) { fertig = true; ok(); } }); });
  App.bereit = LW.faehigkeit('desktop').then(function (ns) {
    D = ns || null;
    return ladeInstallStand();
  }).then(function () {
    if (!App.da()) return true;
    LW.befehle['app.sicherung-jetzt'].versteckt = false;
    try {
      if (D.app && D.app.dock && D.app.dock.setIcon) symbolAusLogo().then(function (logo) {
        var bild = logo || zeichneSymbol();
        if (bild) return D.app.dock.setIcon(bild);
      }).catch(function (e) { console.warn('App-Symbol:', msg(e)); });
    } catch (e) { console.warn('App-Symbol:', msg(e)); }
    return startOk.then(baueMenue).then(function () { return setzeMenueleiste(false); }).then(function () { return true; });
  }).catch(function (e) { console.warn('App-Anschluss:', msg(e)); return true; });
})();

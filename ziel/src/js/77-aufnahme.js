/* == 77-aufnahme.js: Sprachaufnahme je Folie und Video der Vorführung (Paket F, Etappe 5, AUFBAU §17). ==
   Befehle: aufnahme.zeigen (Dialog «Aufzeichnen», Knopf im Band), aufnahme.video (Video der ganzen Vorführung).
   Modell: seite.aufnahme = { medienId, mime, dauer (s) }; Ton liegt über LW.medien in der Ablage (höchstens 4 MB je Folie).
   Was geht, wird immer zur Laufzeit geprüft (Mikrofon, MediaRecorder, Bildschirmaufnahme, Rahmen-Regeln); nichts wird vorgetäuscht. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, S = LW.schau, E = LW.editor;
  var A = LW.aufnahme = { grenze: 4 * 1024 * 1024, minDauer: 1 };   // Grenze je Folie in Bytes; kürzere Stücke als minDauer (s) zählen nicht
  var TON_TYPEN = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
  var VIDEO_TYPEN = ['video/mp4', 'video/webm'];
  var WO = 'Im eigenen Browser-Tab und in der installierten App geht es: Öffne das Werkzeug dort.';

  /* ---------- kleine Helfer ---------- */
  function wort() { var d = LW.zustand.doc; return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function zeit(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function mb(n) { return (n / 1048576).toFixed(1).replace('.', ','); }
  function msg(e) { return e && e.message ? e.message : String(e); }
  function grundSatz(e) { return e && e.lw ? e.message : LW.fehlerText ? LW.fehlerText(e, 'Das ging nicht') : 'Das ging nicht. Versuche es noch einmal.'; }
  function fehlerMeldung(was, e) { if (e) console.warn('LW Aufnahme:', e); if (ui.fehler) ui.fehler(was, e); else ui.toast(was + '. Versuche es noch einmal.', 'fehler'); }
  function fehler(text) { var e = new Error(text); e.lw = true; return e; }
  function jetzt() { return performance.now(); }
  function grundTyp(t) { return String(t || '').split(';')[0].trim(); }
  function ersterTyp(liste) {
    if (!window.MediaRecorder) return null;
    if (!MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < liste.length; i++) { try { if (MediaRecorder.isTypeSupported(liste[i])) return liste[i]; } catch (e) { /* weiter */ } }
    return null;
  }
  function rahmenErlaubt(feature) {   // true | false | null (nicht feststellbar)
    var fp = document.featurePolicy || document.permissionsPolicy;
    try { return fp && fp.allowsFeature ? !!fp.allowsFeature(feature) : null; } catch (e) { return null; }
  }
  function stoppeSpuren(strom) { if (strom && strom.getTracks) strom.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* schon aus */ } }); }
  function seiteIm(doc, id) { var s = null; (doc && doc.seiten || []).forEach(function (x) { if (x.id === id) s = x; }); return s; }
  function nrVon(doc, id) { var n = 0; (doc && doc.seiten || []).forEach(function (x, i) { if (x.id === id) n = i + 1; }); return n; }

  /* ---------- Was geht hier? (Laufzeit-Prüfung) ---------- */
  A.tonMoeglich = function () {
    if (window.isSecureContext === false) return 'Aufnahmen gehen nur auf einer sicheren Seite (https). ' + WO;
    if (rahmenErlaubt('microphone') === false) return 'In diesem Fenster ist das Mikrofon gesperrt (so ist es im Fenster neben dem Chat). ' + WO;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'Hier gibt es keinen Zugang zum Mikrofon. ' + WO;
    if (!window.MediaRecorder) return 'Dieser Browser kann hier nicht aufnehmen. ' + WO;
    if (ersterTyp(TON_TYPEN) === null) return 'Dieser Browser kann Ton weder als MP4 noch als WebM aufnehmen. ' + WO;
    return true;
  };
  A.videoMoeglich = function () {
    if (window.isSecureContext === false) return 'Aufnahmen gehen nur auf einer sicheren Seite (https). ' + WO;
    if (rahmenErlaubt('display-capture') === false) return 'In diesem Fenster ist die Bildschirmaufnahme gesperrt (so ist es im Fenster neben dem Chat). ' + WO;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) return 'Dieser Browser bietet hier keine Bildschirmaufnahme an. ' + WO;
    if (!window.MediaRecorder) return 'Dieser Browser kann hier nicht aufnehmen. ' + WO;
    if (ersterTyp(VIDEO_TYPEN) === null) return 'Dieser Browser kann Video weder als MP4 noch als WebM aufnehmen. ' + WO;
    return true;
  };
  function mikrofonSatz(e) {
    var n = e && e.name || '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') {
      if (rahmenErlaubt('microphone') === false) return 'In diesem Fenster ist das Mikrofon gesperrt (so ist es im Fenster neben dem Chat). ' + WO;
      return 'Das Mikrofon ist hier nicht erlaubt. Erlaube es in den Einstellungen des Browsers für diese Seite und versuche es nochmals. Im Fenster neben dem Chat ist das Mikrofon immer gesperrt; im eigenen Browser-Tab und in der installierten App geht es.';
    }
    if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return 'Es ist kein Mikrofon angeschlossen oder eingeschaltet.';
    if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') return 'Das Mikrofon lässt sich gerade nicht öffnen. Vielleicht benutzt es ein anderes Programm.';
    return 'Das Mikrofon liess sich nicht öffnen. Prüfe, ob es angeschlossen ist, und versuche es nochmals.';
  }
  function bildschirmSatz(e) {
    var n = e && e.name || '';
    if (n === 'NotAllowedError' || n === 'SecurityError') {
      if (rahmenErlaubt('display-capture') === false) return 'In diesem Fenster ist die Bildschirmaufnahme gesperrt (so ist es im Fenster neben dem Chat). ' + WO;
      return 'Es wurde kein Fenster und kein Bildschirm freigegeben (abgebrochen oder vom System nicht erlaubt). Auf dem Mac: Systemeinstellungen, «Datenschutz & Sicherheit», «Bildschirmaufnahme».';
    }
    if (n === 'NotFoundError') return 'Es gibt nichts, was sich aufnehmen lässt.';
    if (n === 'NotReadableError' || n === 'AbortError') return 'Die Bildschirmaufnahme liess sich nicht starten. Versuche es nochmals.';
    return 'Die Bildschirmaufnahme liess sich nicht starten. Versuche es nochmals.';
  }
  /* Öffnet das Mikrofon -> Promise<MediaStream>; Fehler tragen einen klaren Satz */
  A.mikrofon = function () {
    var g = A.tonMoeglich();
    if (g !== true) return Promise.reject(fehler(g));
    var p;
    try { p = navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return Promise.reject(fehler(mikrofonSatz(e))); }
    return Promise.resolve(p).then(function (s) {
      if (!s || !s.getAudioTracks || !s.getAudioTracks().length) { stoppeSpuren(s); throw fehler('Das Mikrofon liefert keinen Ton.'); }
      return s;
    }, function (e) { throw fehler(mikrofonSatz(e)); });
  };

  /* ---------- Zustand der laufenden Aufnahme ---------- */
  var rz = null;   // { art: 'ton' | 'video', … } oder null
  A.laeuft = function () { return rz ? rz.art : null; };
  A.zustand = function () {
    if (!rz) return null;
    return { art: rz.art, pause: rz.pause, mitTon: rz.art === 'video' ? !!rz.stimme : true, sekunden: dauerVon(rz) / 1000, stuecke: rz.art === 'ton' ? Object.keys(rz.stuecke).map(function (k) { var x = rz.stuecke[k]; return { seitenId: x.seitenId, nr: x.nr, bytes: x.blob.size, dauer: x.dauer, mime: x.mime }; }) : [] };
  };
  function dauerVon(o) { return o.basis + (o.seit != null ? jetzt() - o.seit : 0); }
  function uhrAn(o) { if (o.seit == null) o.seit = jetzt(); }
  function uhrAus(o) { if (o.seit != null) { o.basis += jetzt() - o.seit; o.seit = null; } }

  /* Anzeige in der Leiste und Zustände an der Bühne (CSS blendet ein und aus) */
  function wurzelAttr(name, wert) { var w = S.wurzel(); if (!w) return; if (wert == null) w.removeAttribute(name); else w.setAttribute(name, wert); }
  function zeigeStand() {
    var w = S.wurzel(); if (!w) return;
    wurzelAttr('data-lw-aufnahme', rz ? rz.art : null);
    wurzelAttr('data-lw-aufnahme-pause', rz && rz.pause ? 'ja' : null);
    var k = w.querySelector('[data-schau="aufnahme-stand"]');
    if (k && rz) {
      var was = rz.art === 'video' ? 'Video' : 'Aufnahme', t = zeit(dauerVon(rz) / 1000);
      var text = rz.pause ? was + ' angehalten ' + t : was + ' läuft ' + t;
      if (k.getAttribute('data-text') !== text) {
        k.setAttribute('data-text', text); k.textContent = '';
        if (!rz.pause) k.appendChild(el('span', { class: 'lw-aufnahme-punkt', 'aria-hidden': 'true' }));
        k.appendChild(el('span', { text: text }));
        var titel = rz.pause ? was + ' fortsetzen (' + t + ')' : was + ' anhalten (' + t + ')';
        k.setAttribute('aria-label', titel); k.title = titel;
      }
    }
    var st = S.zustand(), d = S.doc(), seite = st && d ? d.seiten[st.index] : null;
    wurzelAttr('data-lw-aufnahmen', d && d.seiten.some(function (s) { return s.aufnahme && s.aufnahme.medienId; }) ? 'ja' : null);
    var bereit = !rz && seite && seite.aufnahme && seite.aufnahme.medienId && !(ton && ton.seitenId === seite.id && ton.zustand === 'laeuft');
    wurzelAttr('data-lw-ton', bereit ? 'bereit' : ton && ton.zustand === 'laeuft' ? 'laeuft' : null);
  }
  function tickAn() { tickAus(); A._tick = setInterval(zeigeStand, 500); }
  function tickAus() { if (A._tick) { clearInterval(A._tick); A._tick = null; } }

  function pauseUmschalten() {
    if (!rz) return;
    rz.pause = !rz.pause;
    if (rz.art === 'ton') {
      var st = rz.akt;
      if (rz.pause) { uhrAus(rz); if (st) { uhrAus(st); try { if (st.rec.state === 'recording') st.rec.pause(); } catch (e) { /* egal */ } } }
      else { uhrAn(rz); if (st) { uhrAn(st); try { if (st.rec.state === 'paused') st.rec.resume(); } catch (e) { /* egal */ } } }
    } else {
      if (rz.pause) { uhrAus(rz); try { if (rz.rec.state === 'recording') rz.rec.pause(); } catch (e) { /* egal */ } }
      else { uhrAn(rz); try { if (rz.rec.state === 'paused') rz.rec.resume(); } catch (e) { /* egal */ } }
    }
    zeigeStand();
  }
  function stoppKnopf() {
    if (!rz) return;
    if (rz.art === 'video') stoppeVideo('knopf');
    else S.ende();   // Sprachaufnahme: Stopp beendet Aufnahme und Vorführung, dann kommt die Frage «behalten?»
  }

  /* ---------- Sprachaufnahme je Folie ---------- */
  function neuesStueck(r, seitenId, nr) {
    var rec, st = { seitenId: seitenId, nr: nr, chunks: [], basis: 0, seit: null };
    try { rec = new MediaRecorder(r.strom, r.mime ? { mimeType: r.mime } : undefined); }
    catch (e) { fehlerMeldung('Die Aufnahme liess sich nicht starten', e); return; }
    st.rec = rec;
    st.fertig = new Promise(function (ok) { st.ok = ok; });
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) st.chunks.push(ev.data); };
    rec.onstop = function () { st.ok(); };
    rec.onerror = function (ev) { console.warn('Aufnahme:', ev && ev.error); fehlerMeldung('Bei der Aufnahme von ' + wort() + ' ' + nr + ' ging etwas schief', ev && ev.error); st.ok(); };
    try { rec.start(1000); } catch (e) { fehlerMeldung('Die Aufnahme liess sich nicht starten', e); return; }
    if (r.pause) { try { rec.pause(); } catch (e) { /* egal */ } } else uhrAn(st);
    r.akt = st;
  }
  function schliesseStueck(r) {
    var st = r.akt; if (!st) return Promise.resolve();
    r.akt = null; uhrAus(st);
    var p = st.fertig.then(function () {
      var mime = grundTyp(st.rec.mimeType || r.mime) || 'audio/webm';
      var blob = new Blob(st.chunks, { type: mime }), dauer = Math.round(st.basis / 100) / 10;
      if (!blob.size || dauer < A.minDauer) return;          // zu kurz: zählt nicht (ein früheres Stück dieser Folie bleibt)
      r.stuecke[st.seitenId] = { seitenId: st.seitenId, nr: st.nr, blob: blob, mime: mime, dauer: dauer };   // das neuere Stück gilt
    });
    try { if (st.rec.state !== 'inactive') st.rec.stop(); else st.ok(); } catch (e) { st.ok(); }
    r.offen.push(p);
    return p;
  }
  function beiFolieTon(st) {
    var r = rz; if (!r || r.art !== 'ton' || r.mikrofonWeg) return;
    if (r.akt && r.akt.seitenId === st.seitenId) return;   // Schritte und gleiche Folie: dasselbe Stück
    schliesseStueck(r);
    neuesStueck(r, st.seitenId, st.index + 1);
  }
  /* Startet die Vorführung im Aufnahme-Modus mit einem offenen Mikrofon */
  function starteTonAufnahme(strom, ab) {
    var doc = LW.zustand.doc;
    rz = { art: 'ton', docId: doc.id, strom: strom, mime: ersterTyp(TON_TYPEN) || '', pause: false, basis: 0, seit: null, stuecke: {}, offen: [], akt: null };
    uhrAn(rz);
    strom.getAudioTracks().forEach(function (t) { t.addEventListener('ended', function () {
      if (!rz || rz.strom !== strom) return;
      rz.mikrofonWeg = true; schliesseStueck(rz);
      ui.toast('Das Mikrofon ist weg. Was bis jetzt aufgenommen ist, kannst du am Ende behalten.', 'hinweis');
    }); });
    var ok = false;
    try { ok = S.start({ ab: ab, vollbild: LW.ablage.gemerkt('schau', {}).vollbild !== false }); } catch (e) { console.error('Aufnahme', e); }
    if (!ok) { stoppeSpuren(strom); rz = null; return false; }
    tickAn(); zeigeStand();
    return true;
  }
  function beendeTon() {
    var r = rz; if (!r || r.art !== 'ton') return;
    rz = null; tickAus(); uhrAus(r);
    schliesseStueck(r);
    Promise.all(r.offen).then(function () { stoppeSpuren(r.strom); frageBehalten(r); }, function (e) { stoppeSpuren(r.strom); fehlerMeldung('Die Aufnahme liess sich nicht abschliessen', e); });
  }
  function frageBehalten(r) {
    var liste = Object.keys(r.stuecke).map(function (k) { return r.stuecke[k]; }).sort(function (a, b) { return a.nr - b.nr; });
    A.letzte = liste.map(function (x) { return { seitenId: x.seitenId, nr: x.nr, bytes: x.blob.size, dauer: x.dauer, mime: x.mime }; });   // Auskunft (Tests)
    if (!liste.length) { ui.toast('Es wurde nichts aufgenommen. Jede ' + wort() + ' braucht mindestens eine Sekunde Aufnahme.', 'hinweis'); return; }
    var doc = LW.zustand.doc;
    if (!doc || doc.id !== r.docId) { ui.toast('Das Dokument ist nicht mehr offen. Die Aufnahme wurde verworfen.', 'hinweis'); return; }
    var w = wort(), ersetzt = liste.filter(function (st) { var s = seiteIm(doc, st.seitenId); return s && s.aufnahme && s.aufnahme.medienId; });
    var inhalt = el('div', { class: 'lw-aufnahme-behalten' });
    inhalt.appendChild(el('p', { text: 'Aufgenommen: ' + liste.length + ' ' + (liste.length === 1 ? w : w + 'n') + '. Behalten legt den Ton zu jeder ' + w + ' ins Dokument; die Vorführung spielt ihn dann ab.' }));
    var ul = el('ul', { class: 'lw-aufnahme-liste' });
    liste.forEach(function (st) { ul.appendChild(el('li', { text: w + ' ' + (nrVon(doc, st.seitenId) || st.nr) + ': ' + zeit(st.dauer) + ' (' + mb(st.blob.size) + ' MB)' })); });
    inhalt.appendChild(ul);
    if (ersetzt.length) inhalt.appendChild(el('p', { class: 'lw-aufnahme-ersetzt', text: (ersetzt.length === 1 ? w + ' ' + ersetzt[0].nr + ' hat' : w + 'n ' + ersetzt.map(function (x) { return x.nr; }).join(', ') + ' haben') + ' schon eine Aufnahme. Behältst du die neue, wird die alte ersetzt.' }));
    inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Verwerfen ändert nichts am Dokument. Höchstens ' + mb(A.grenze) + ' MB je ' + w + '.' }));
    var entschieden = false;
    ui.dialog({ titel: 'Aufnahme behalten?', inhalt: inhalt, breite: 460, klasse: 'lw-aufnahme-dialog', knoepfe: [
      { text: 'Verwerfen', art: 'ghost', aktion: function () { entschieden = true; ui.toast('Die Aufnahme wurde verworfen. Das Dokument ist unverändert.', 'ok'); } },
      { text: 'Behalten', art: 'haupt', aktion: function () { entschieden = true; return behalte(r, liste).then(function () { return true; }); } }
    ], beimSchliessen: function () { if (!entschieden) ui.toast('Die Aufnahme wurde verworfen. Das Dokument ist unverändert.', 'hinweis'); } });
  }
  function behalte(r, liste) {
    var w = wort(), gut = [], nein = [];
    var g = LW.objekte ? LW.objekte.grund() : true;
    if (g !== true) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    return liste.reduce(function (p, st) {
      return p.then(function () {
        if (st.blob.size > A.grenze) { nein.push(w + ' ' + st.nr + ': Die Aufnahme ist zu lang (' + zeit(st.dauer) + ', ' + mb(st.blob.size) + ' MB). Erlaubt sind höchstens ' + mb(A.grenze) + ' MB je ' + w + '; sie wurde nicht übernommen.'); return; }
        var endung = st.mime === 'audio/mp4' ? 'm4a' : 'webm';
        return LW.medien.ausDatei(st.blob, 'Aufnahme ' + w + ' ' + st.nr + '.' + endung).then(function (m) { return LW.medien.speichere(m); }).then(function (m) {
          gut.push({ seitenId: st.seitenId, medienId: m.id, mime: st.mime, dauer: st.dauer });
        }, function (e) { nein.push(w + ' ' + st.nr + ': ' + (LW.fehlerText ? LW.fehlerText(e, 'Die Aufnahme liess sich nicht ablegen') : 'Die Aufnahme liess sich nicht ablegen.')); });
      });
    }, Promise.resolve()).then(function () {
      var doc = LW.zustand.doc;
      if (!doc || doc.id !== r.docId) { ui.toast('Das Dokument ist nicht mehr offen. Die Aufnahme wurde nicht übernommen.', 'fehler'); return false; }
      if (gut.length) {
        LW.aendern('Sprachaufnahme behalten', function (d) {
          gut.forEach(function (x) { var s = seiteIm(d, x.seitenId); if (s) s.aufnahme = { medienId: x.medienId, mime: x.mime, dauer: x.dauer }; });
        }, { seiten: gut.map(function (x) { return x.seitenId; }) });
      }
      if (nein.length) ui.toast(nein.join(' ') + (gut.length ? ' Die anderen Aufnahmen sind im Dokument.' : ''), 'fehler', { dauer: 15000 });
      else ui.toast('Die Aufnahme ist im Dokument (' + gut.length + ' ' + (gut.length === 1 ? w : w + 'n') + ').', 'ok');
      return true;
    });
  }

  /* ---------- Abspielen in der Vorführung ---------- */
  var ton = null;   // { seitenId, audio, zustand: 'laedt' | 'laeuft' | 'gesperrt' | 'fertig' }
  A.abspielenAn = function () { return LW.ablage.gemerkt('aufnahme-abspielen', true) !== false; };
  A.setzeAbspielen = function (an) { LW.ablage.merke('aufnahme-abspielen', !!an); return !!an; };
  function stoppeWiedergabe() {
    if (ton && ton.audio) { try { ton.audio.pause(); } catch (e) { /* egal */ } ton.audio.removeAttribute('src'); try { ton.audio.load(); } catch (e) { /* egal */ } ton.audio.remove(); }
    ton = null;
  }
  function aktuelleSeite() { var st = S.zustand(), d = S.doc(); return st && d ? d.seiten[st.index] : null; }
  function spiele(seite) {
    stoppeWiedergabe();
    if (!seite || !seite.aufnahme || !seite.aufnahme.medienId) { zeigeStand(); return; }
    var mein = { seitenId: seite.id, audio: null, zustand: 'laedt' };
    ton = mein;
    LW.medien.url(seite.aufnahme.medienId).then(function (url) {
      if (ton !== mein || !S.laeuft()) return;
      var au = el('audio', { class: 'lw-aufnahme-ton', preload: 'auto', 'data-schau-eigen': '', 'aria-hidden': 'true' });
      au.src = url; mein.audio = au;
      au.addEventListener('ended', function () { if (ton === mein) { mein.zustand = 'fertig'; zeigeStand(); } });
      S.wurzel().appendChild(au);
      mein.zustand = 'laeuft'; zeigeStand();
      var p; try { p = au.play(); } catch (e) { p = Promise.reject(e); }
      if (p && p.catch) p.catch(function (e) {
        if (ton !== mein) return;
        mein.zustand = 'gesperrt'; zeigeStand();
        if (!(e && (e.name === 'NotAllowedError' || e.name === 'AbortError'))) fehlerMeldung('Die Aufnahme dieser ' + wort() + ' lässt sich nicht abspielen', e);
      });
    }, function () { if (ton === mein) { ton = null; ui.toast('Die Aufnahme dieser ' + wort() + ' fehlt in der Ablage.', 'hinweis'); zeigeStand(); } });
  }
  function beiFolieAbspielen() {
    stoppeWiedergabe();
    if (rz && rz.art === 'ton') { zeigeStand(); return; }        // im Aufnahme-Modus nie abspielen
    if (A.abspielenAn()) spiele(aktuelleSeite()); else zeigeStand();
  }
  function knopfAbspielen() {   // Knopf «Aufnahme abspielen» (wenn der Browser das automatische Abspielen sperrt oder es aus ist)
    var seite = aktuelleSeite(); if (!seite || !seite.aufnahme) return;
    if (ton && ton.audio && ton.seitenId === seite.id) {
      var mein = ton; mein.zustand = 'laeuft'; zeigeStand();
      var p = ton.audio.play(); if (p && p.catch) p.catch(function (e) { if (ton === mein) { mein.zustand = 'gesperrt'; zeigeStand(); fehlerMeldung('Die Aufnahme lässt sich nicht abspielen', e); } });
    } else spiele(seite);
  }
  function schalterAbspielen() {
    var an = A.setzeAbspielen(!A.abspielenAn());
    if (!S.laeuft()) return;
    if (an && !(rz && rz.art === 'ton')) spiele(aktuelleSeite()); else { stoppeWiedergabe(); zeigeStand(); }
    ui.toast(an ? 'Aufnahmen werden beim Betreten einer ' + wort() + ' abgespielt.' : 'Aufnahmen werden nicht mehr abgespielt.', 'ok', { dauer: 2000 });
  }

  /* ---------- Video der ganzen Vorführung ---------- */
  function videoName() {
    var d = LW.zustand.doc, t = (d && d.titel || 'Vorführung').replace(/[\\\/:*?"<>|]+/g, '-').trim() || 'Vorführung';
    var j = new Date(), z = function (n) { return ('0' + n).slice(-2); };
    return t + ' – Vorführung ' + j.getFullYear() + '-' + z(j.getMonth() + 1) + '-' + z(j.getDate()) + ' ' + z(j.getHours()) + '-' + z(j.getMinutes());
  }
  function starteVideoAufnahme(bild, stimme, ab) {
    var spuren = bild.getVideoTracks().concat(stimme ? stimme.getAudioTracks() : []);
    var mime = ersterTyp(VIDEO_TYPEN) || '', rec;
    try { rec = new MediaRecorder(new MediaStream(spuren), mime ? { mimeType: mime } : undefined); }
    catch (e) { stoppeSpuren(bild); stoppeSpuren(stimme); throw fehler(LW.fehlerText ? LW.fehlerText(e, 'Das Video liess sich nicht starten') : 'Das Video liess sich nicht starten. Versuche es nochmals.'); }
    var r = rz = { art: 'video', rec: rec, chunks: [], bild: bild, stimme: stimme, mime: mime, pause: false, basis: 0, seit: null, name: videoName() };
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) r.chunks.push(ev.data); };
    rec.onstop = function () { videoFertig(r); };
    rec.onerror = function (ev) { fehlerMeldung('Beim Video ging etwas schief', ev && ev.error); };
    bild.getVideoTracks().forEach(function (t) { t.addEventListener('ended', function () { if (rz === r) stoppeVideo('freigabe'); }); });
    rec.start(1000); uhrAn(r);
    if (!S.laeuft()) {
      var ok = false;
      try { ok = S.start({ ab: ab, vollbild: LW.ablage.gemerkt('schau', {}).vollbild !== false }); } catch (e) { console.error('Video', e); }
      if (!ok) { stoppeVideo('abbruch'); return false; }
    }
    tickAn(); zeigeStand();
    return true;
  }
  function stoppeVideo(grund) {
    var r = rz; if (!r || r.art !== 'video') return;
    rz = null; tickAus(); uhrAus(r); r.grund = grund;
    try { if (r.rec.state !== 'inactive') r.rec.stop(); else videoFertig(r); } catch (e) { videoFertig(r); }
    zeigeStand();
  }
  function videoFertig(r) {
    if (r.fertig) return; r.fertig = true;
    stoppeSpuren(r.bild); stoppeSpuren(r.stimme);
    if (r.grund === 'abbruch') return;
    var mime = grundTyp(r.rec.mimeType || r.mime) || 'video/webm';
    var blob = new Blob(r.chunks, { type: mime });
    if (!blob.size) { ui.toast('Das Video ist leer geblieben; es gibt keine Datei.', 'fehler'); return; }
    var name = r.name + (mime === 'video/mp4' ? '.mp4' : '.webm');
    if (r.grund === 'freigabe') ui.toast('Die Freigabe des Fensters wurde beendet. Das Video ist fertig.', 'hinweis');
    LW.herunterladen(name, blob).then(function (ok) {
      if (ok !== false) ui.toast('Das Video «' + name + '» ist gespeichert (' + mb(blob.size) + ' MB). Ins Dokument kommt nichts.', 'ok');
    }, function (e) { fehlerMeldung('Das Video liess sich nicht speichern', e); });
  }
  /* Öffnet Bildschirm (aus dem Klick) und Mikrofon; ohne Mikrofon nur nach ausdrücklicher Wahl. -> Promise<bool> */
  A.starteVideo = function (ab) {
    if (rz) return Promise.reject(fehler('Es läuft schon eine Aufnahme.'));
    var g = A.videoMoeglich(); if (g !== true) return Promise.reject(fehler(g));
    var bild;
    var p; try { p = navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); } catch (e) { return Promise.reject(fehler(bildschirmSatz(e))); }
    return Promise.resolve(p).then(function (s) { bild = s; }, function (e) { throw fehler(bildschirmSatz(e)); })
      .then(function () {
        return A.mikrofon().then(function (m) { return m; }, function (e) {
          return ui.frage('Ohne Ton aufnehmen?', grundSatz(e) + ' Willst du das Video ohne Ton aufnehmen?', 'Ohne Ton aufnehmen', 'haupt').then(function (ja) {
            if (!ja) { stoppeSpuren(bild); throw fehler('Abgebrochen. Es wird kein Video aufgenommen.'); }
            return null;
          });
        });
      })
      .then(function (stimme) {
        if (rz) { stoppeSpuren(bild); stoppeSpuren(stimme); throw fehler('Es läuft schon eine Aufnahme.'); }
        return starteVideoAufnahme(bild, stimme, ab);
      });
  };

  /* ---------- Bühne: Leiste, Ereignisse ---------- */
  S.leiste({ id: 'aufnahme-stand', titel: 'Aufnahme anhalten', text: 'Aufnahme', aktion: pauseUmschalten });
  S.leiste({ id: 'aufnahme-stopp', titel: 'Aufnahme beenden', text: 'Stopp', aktion: stoppKnopf });
  S.leiste({ id: 'aufnahme-abspielen', titel: 'Aufnahme dieser Folie abspielen', text: 'Aufnahme abspielen', aktion: knopfAbspielen });
  S.leiste({ id: 'aufnahme-schalter', titel: 'Aufnahmen beim Betreten einer Folie abspielen', text: 'Ton', aktion: schalterAbspielen, gedrueckt: A.abspielenAn });
  LW.an('schau-start', function () { zeigeStand(); });
  LW.an('schau-folie', function (st) { beiFolieTon(st); beiFolieAbspielen(); });
  LW.an('schau-ende', function () {
    stoppeWiedergabe();
    if (rz && rz.art === 'video') stoppeVideo('ende');
    if (rz && rz.art === 'ton') beendeTon();
    tickAus();
  });

  /* ---------- Zeichen an der Folie im Editor ---------- */
  var markeTimer = null;
  function markiere() {
    var b = document.getElementById('lw-seiten'), d = LW.zustand.doc; if (!b || !d) return;
    var an = LW.zustand.ansicht === 'editor';
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite[data-seite]'), function (sEl) {
      var s = LW.seite(sEl.getAttribute('data-seite')), a = s && s.aufnahme, m = sEl.querySelector(':scope > .lw-aufnahme-marke');
      if (!a || !a.medienId || !an) { if (m) m.remove(); return; }
      var text = 'Sprachaufnahme ' + zeit(a.dauer);
      if (!m) { m = el('div', { class: 'lw-aufnahme-marke lw-beigabe', contenteditable: 'false', role: 'img' }); sEl.appendChild(m); }
      if (m.getAttribute('aria-label') !== text) { m.setAttribute('aria-label', text); m.title = text; m.textContent = 'Ton ' + zeit(a.dauer); }
    });
  }
  function planeMarke() { clearTimeout(markeTimer); markeTimer = setTimeout(markiere, 40); }
  /* P1 (PERF-07): gemeinsamer Beobachter (00-kern.js); das Zeichen hängt direkt an der Seite, darum nur Änderungen auf Seitenebene, nicht jedes Tippen */
  LW.beobachteSeiten(function (liste) { if (LW.seitenEbene(liste)) planeMarke(); });
  ['doc-geaendert', 'doc-geladen', 'modus', 'ansicht'].forEach(function (e) { LW.an(e, planeMarke); });

  /* ---------- Dialoge ---------- */
  function grundOffen() { var d = LW.zustand.doc; return !d ? 'Öffne zuerst ein Dokument.' : LW.zustand.ansicht !== 'editor' ? 'Öffne zuerst das Dokument im Editor.' : !d.seiten.length ? 'Es gibt nichts vorzuführen.' : S.laeuft() ? 'Die Vorführung läuft schon.' : true; }
  A.grundAufnehmen = function () {
    var g = LW.objekte ? LW.objekte.grund() : true;
    if (g !== true) return (LW.zustand.modus !== 'bearbeiten' ? 'Im Modus «Lernende» lässt sich nichts aufnehmen. ' : g + ' ') + 'Video der Vorführung und Abspielen gehen.';
    if (rz) return 'Es läuft schon eine Aufnahme.';
    return true;
  };
  function wahl(titel, name, werte, wert) {
    var g = el('fieldset', { class: 'lw-feldgruppe' }, el('legend', { text: titel }));
    werte.forEach(function (w) {
      var r = el('input', { type: 'radio', name: name, value: w[0] }); if (w[0] === wert) r.checked = true;
      g.appendChild(el('label', { class: 'lw-schalter-zeile' }, [r, document.createTextNode(' ' + w[1])]));
    });
    return g;
  }
  function gewaehlt(wurzel, name) { var r = wurzel.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : 'anfang'; }
  function hinweis(art, text) {
    return el('div', { class: 'lw-hinweis lw-hinweis--' + art + ' lw-aufnahme-hinweis', role: art === 'sperre' ? 'alert' : 'status' },
      el('span', { class: 'lw-hinweis-text' }, [el('span', { class: 'lw-hinweis-art', text: art === 'sperre' ? 'Sperre: ' : 'Hinweis: ' }), document.createTextNode(text)]));
  }
  function setzeFehler(box, text) { box.textContent = text || ''; box.hidden = !text; }

  /* Liste der Folien mit Aufnahme: anhören, je Folie löschen, alle löschen */
  function baueListe(box, darf) {
    box.textContent = '';
    var d = LW.zustand.doc, w = wort(), mit = [];
    d.seiten.forEach(function (s, i) { if (s.aufnahme && s.aufnahme.medienId) mit.push({ s: s, nr: i + 1 }); });
    box.appendChild(el('h3', { text: w + 'n mit Aufnahme' }));
    if (!mit.length) { box.appendChild(ui.leer ? ui.leer({ klein: true, titel: 'Noch keine Aufnahme', text: 'Auf keiner ' + w + ' ist eine Sprachaufnahme.' }) : el('p', { class: 'lw-text-leise', text: 'Noch keine ' + w + ' hat eine Aufnahme.' })); return; }
    var ul = el('ul', { class: 'lw-aufnahme-folien' });
    mit.forEach(function (x) {
      var t = S.titelVon(x.s), li = el('li', { class: 'lw-aufnahme-zeile', data: { seite: x.s.id } });
      li.appendChild(el('span', { class: 'lw-aufnahme-name', text: w + ' ' + x.nr + (t ? ': ' + t : '') + ' · ' + zeit(x.s.aufnahme.dauer) }));
      var hoeren = ui.knopf('Anhören', 'ghost', function () {
        var alt = li.querySelector('audio'); if (alt) { alt.pause(); alt.remove(); }
        LW.medien.url(x.s.aufnahme.medienId).then(function (url) {
          var au = el('audio', { controls: 'controls', class: 'lw-aufnahme-hoeren' }); au.src = url;
          li.appendChild(au);
          var p = au.play(); if (p && p.catch) p.catch(function () { /* Knopf «Abspielen» im Element bleibt */ });
        }, function () { ui.toast('Diese Aufnahme fehlt in der Ablage.', 'fehler'); });
      });
      hoeren.classList.add('lw-knopf--klein'); hoeren.setAttribute('aria-label', 'Aufnahme von ' + w + ' ' + x.nr + ' anhören');
      var weg = ui.knopf('Löschen', 'ghost', function () {
        if (darf !== true) { ui.toast(darf, 'hinweis'); return; }
        if (LW.aendern('Sprachaufnahme löschen', function (doc) { var s = seiteIm(doc, x.s.id); if (s) delete s.aufnahme; }, { seiten: [x.s.id] }) && ui.geloescht) ui.geloescht('Aufnahme gelöscht.');
        baueListe(box, darf);
      });
      weg.classList.add('lw-knopf--klein'); weg.setAttribute('aria-label', 'Aufnahme von ' + w + ' ' + x.nr + ' löschen');
      if (darf !== true) { weg.setAttribute('aria-disabled', 'true'); weg.title = darf; }
      li.appendChild(el('span', { class: 'lw-aufnahme-knoepfe' }, [hoeren, weg]));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    var alle = ui.knopf('Alle Aufnahmen löschen', 'ghost', function () {
      if (darf !== true) { ui.toast(darf, 'hinweis'); return; }
      var ids = mit.map(function (x) { return x.s.id; });
      if (LW.aendern('Alle Sprachaufnahmen löschen', function (doc) { ids.forEach(function (id) { var s = seiteIm(doc, id); if (s) delete s.aufnahme; }); }, { seiten: ids }) && ui.geloescht) ui.geloescht('Alle Aufnahmen gelöscht.');
      baueListe(box, darf);
    });
    alle.classList.add('lw-knopf--klein'); alle.setAttribute('data-aufnahme', 'alle-loeschen');
    if (darf !== true) { alle.setAttribute('aria-disabled', 'true'); alle.title = darf; }
    box.appendChild(alle);
  }

  function dialogAufnahme() {
    var d = LW.zustand.doc, w = wort(), darf = A.grundAufnehmen(), geht = A.tonMoeglich();
    var merk = LW.ablage.gemerkt('aufnahme', {}) || {};
    var inhalt = el('div', { class: 'lw-aufnahme-start' });
    var fehlerBox = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: 'hidden' });
    if (darf === true) inhalt.appendChild(wahl('Beginnen', 'lw-aufnahme-ab', [['anfang', 'Von Anfang an'], ['aktuell', 'Ab der gewählten ' + w]], merk.ab === 'aktuell' ? 'aktuell' : 'anfang'));
    inhalt.appendChild(el('p', { text: 'Du führst vor und sprichst dazu; jede ' + w + ' bekommt ihr eigenes Tonstück. Am Ende entscheidest du, ob die Aufnahme ins Dokument kommt.' }));
    if (darf !== true) inhalt.appendChild(hinweis('sperre', darf));
    else if (geht !== true) inhalt.appendChild(hinweis('sperre', geht));
    else inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Hat eine ' + w + ' schon eine Aufnahme, ersetzt die neue sie, wenn du sie behältst. Höchstens ' + mb(A.grenze) + ' MB je ' + w + ' (je nach Browser etwa 10 bis 15 Minuten).' }));
    var schalter = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-aufnahme': 'abspielen' }); schalter.checked = A.abspielenAn();
    schalter.addEventListener('change', function () { A.setzeAbspielen(schalter.checked); });
    inhalt.appendChild(el('label', { class: 'lw-schalter-zeile' }, [schalter, document.createTextNode('Aufnahmen in der Vorführung abspielen')]));
    var liste = el('div', { class: 'lw-aufnahme-bestand' });
    baueListe(liste, darf);
    inhalt.appendChild(liste);
    inhalt.appendChild(fehlerBox);
    var dlg, knoepfe = [
      { text: 'Video der Vorführung …', art: darf === true ? 'ghost' : 'haupt', aktion: function () { setTimeout(dialogVideo, 0); } },
      { text: 'Schliessen', art: 'ghost' }
    ];
    if (darf === true) knoepfe.push({ text: 'Aufnahme starten', art: 'haupt', aktion: function () {
      var ab = gewaehlt(inhalt, 'lw-aufnahme-ab');
      LW.ablage.merke('aufnahme', { ab: ab });
      setzeFehler(fehlerBox, '');
      return A.mikrofon().then(function (strom) {
        if (A.grundAufnehmen() !== true) { stoppeSpuren(strom); setzeFehler(fehlerBox, A.grundAufnehmen()); return false; }
        if (dlg) dlg.schliessen();
        return starteTonAufnahme(strom, ab);
      }, function (e) { setzeFehler(fehlerBox, grundSatz(e)); return false; });
    } });
    dlg = ui.dialog({ titel: 'Aufzeichnen', inhalt: inhalt, breite: 520, klasse: 'lw-aufnahme-dialog', knoepfe: knoepfe });
    return true;
  }

  function dialogVideo() {
    var w = wort(), geht = A.videoMoeglich(), merk = LW.ablage.gemerkt('aufnahme', {}) || {};
    var inhalt = el('div', { class: 'lw-aufnahme-video' });
    var fehlerBox = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: 'hidden' });
    inhalt.appendChild(wahl('Beginnen', 'lw-video-ab', [['anfang', 'Von Anfang an'], ['aktuell', 'Ab der gewählten ' + w]], merk.ab === 'aktuell' ? 'aktuell' : 'anfang'));
    inhalt.appendChild(el('p', { text: 'Das Werkzeug nimmt die ganze Vorführung als Video auf, mit deiner Stimme. Du wählst gleich das Fenster oder den Bildschirm; am Ende kommt eine Datei zum Herunterladen, ins Dokument kommt nichts.' }));
    if (geht !== true) inhalt.appendChild(hinweis('sperre', geht));
    else inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Stopp in der Leiste beendet das Video; auch das Ende der Vorführung oder das Beenden der Freigabe. Ist das Mikrofon gesperrt, fragt das Werkzeug, ob du ohne Ton aufnehmen willst.' }));
    if (rz) inhalt.appendChild(hinweis('sperre', 'Es läuft schon eine Aufnahme.'));
    inhalt.appendChild(fehlerBox);
    var dlg = ui.dialog({ titel: 'Video der Vorführung', inhalt: inhalt, breite: 480, klasse: 'lw-aufnahme-dialog', knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Fenster wählen und starten', art: 'haupt', aktion: function () {
        var ab = gewaehlt(inhalt, 'lw-video-ab');
        LW.ablage.merke('aufnahme', { ab: ab });
        setzeFehler(fehlerBox, '');
        return A.starteVideo(ab).then(function (ok) { if (ok && dlg) dlg.schliessen(); return ok; }, function (e) { setzeFehler(fehlerBox, grundSatz(e)); return false; });
      } }
    ] });
    return true;
  }

  LW.befehl('aufnahme.zeigen', { titel: 'Aufzeichnen: Sprachaufnahme je Folie …', funktion: 'P23', aktiv: grundOffen, ausfuehren: dialogAufnahme });
  LW.befehl('aufnahme.video', { titel: 'Video der Vorführung aufnehmen …', aktiv: function () { var g = grundOffen(); return g !== true ? g : rz ? 'Es läuft schon eine Aufnahme.' : true; }, ausfuehren: dialogVideo });
})();
(function () { 'use strict'; window.LW.funktionEcht('P23', 'aufnahme.zeigen'); })();   // belegt durch tests/test_aufnahme.py

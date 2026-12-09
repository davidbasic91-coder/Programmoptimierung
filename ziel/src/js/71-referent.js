/* == 71-referent.js: Referentenansicht (P18) und Kopplung mit einem zweiten Fenster. Besitzer: Paket A ==
   Meldet die Ansicht 'referent' bei der Bühne (LW.schau.ansicht) an: aktuelle Folie gross, nächste Folie, Notizen (Schrift grösser/kleiner),
   Uhrzeit, Stoppuhr, «Folie n von N» und Schritt. Befehle: referent.zeigen (startet die Vorführung in dieser Ansicht),
   referent.folgen (dieses Fenster zeigt die Publikumsansicht und folgt dem Referentenfenster).
   Kopplung: BroadcastChannel 'lw-schau-<Dokument-ID>' zwischen zwei Fenstern desselben Browsers (nichts verlässt den Rechner).
   Gesendet wird nur vom Referentenfenster bei 'schau-folie', 'schau-schritt', 'schau-ende'. Im Artefakt am echten Gerät noch nicht geprüft.
   Paket N: Abschnitt «Lösungen» unter den Notizen: die Lösungen der Kästen der aktuellen Folie (LW.notizen.loesungen), je Kasten ein Knopf «Lösung zeigen»
   (Taste Z zeigt die nächste, Umschalt+Z deckt die zuletzt gezeigte zu). In der Vorführung sind alle Lösungsfelder per CSS (70-notizen-plus.css) ausgeblendet; nur,
   was hier gezeigt wird, trägt data-lw-gezeigt. Das Beamer-Fenster folgt über denselben Kanal (Feld «loesungen» = Block-IDs). Nichts davon ändert das Dokument.
   Nicht gebaut: Kopplung über Browsergrenzen, zwei Bildschirme automatisch öffnen (window.open ist gesperrt), Abgleich geänderter Folien. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, S = LW.schau;
  var R = LW.referent = {};
  var HINWEIS_UNGEPRUEFT = 'Die Kopplung mit einem zweiten Fenster ist noch nicht auf allen Geräten geprüft.';
  var STUFEN = [14, 16, 18, 20, 24, 28, 32, 40];

  function zweistellig(n) { return (n < 10 ? '0' : '') + n; }
  function uhrzeit(d) { return zweistellig(d.getHours()) + ':' + zweistellig(d.getMinutes()) + ':' + zweistellig(d.getSeconds()); }
  function dauer(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return (h ? h + ':' + zweistellig(m) : zweistellig(m)) + ':' + zweistellig(s % 60);
  }

  /* ---------- Ansicht ---------- */
  var aktiv = null;   // Zustand der laufenden Referentenansicht
  S.ansicht('referent', {
    titel: 'Referentenansicht (mit Notizen und Uhr)',
    baue: function (wurzel, bue) {
      var merk = LW.ablage.gemerkt('referent', {}) || {};
      var stufe = STUFEN.indexOf(merk.schrift) >= 0 ? STUFEN.indexOf(merk.schrift) : 3;
      var a = aktiv = { stopp: { laeuft: true, start: Date.now(), summe: 0 }, timer: null, stufe: stufe, letzteSeite: null, gezeigt: [], loesungen: [], seitenId: null };
      var ansicht = el('div', { class: 'lw-ref' });
      var flaeche = el('div', { class: 'lw-ref-folie' });
      var rechts = el('div', { class: 'lw-ref-rechts', role: 'region', 'aria-label': 'Referentenansicht', 'data-schau-eigen': '' });

      a.stand = el('p', { class: 'lw-ref-stand', role: 'status' });
      a.naechste = el('div', { class: 'lw-ref-naechste' });
      a.notizen = el('div', { class: 'lw-ref-notizen', tabindex: '0', role: 'region', 'aria-label': 'Notizen zur Folie' });
      var kleiner = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', 'aria-label': 'Notizen: Schrift kleiner', title: 'Schrift kleiner (Taste –)', text: 'A–', on: { click: function () { schrift(-1); } } });
      var groesser = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', 'aria-label': 'Notizen: Schrift grösser', title: 'Schrift grösser (Taste +)', text: 'A+', on: { click: function () { schrift(1); } } });
      a.uhr = el('span', { class: 'lw-ref-zeit', 'aria-label': 'Uhrzeit' });
      a.stoppuhr = el('span', { class: 'lw-ref-zeit', 'aria-label': 'Stoppuhr' });
      a.pauseKnopf = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', on: { click: function () { stoppPause(); } } });
      var zurueck = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', title: 'Stoppuhr auf null setzen', text: 'Zurücksetzen', on: { click: function () { stoppNull(); } } });

      rechts.appendChild(a.stand);
      rechts.appendChild(el('h3', { class: 'lw-ref-titel', text: 'Nächste Folie' }));
      rechts.appendChild(a.naechste);
      rechts.appendChild(el('div', { class: 'lw-ref-kopf' }, [el('h3', { class: 'lw-ref-titel', text: 'Notizen' }), el('span', { class: 'lw-ref-schrift' }, [kleiner, groesser])]));
      rechts.appendChild(a.notizen);
      a.loesungBox = el('div', { class: 'lw-ref-loesungen-box', role: 'region', 'aria-label': 'Lösungen zur Folie' });
      rechts.appendChild(a.loesungBox);
      rechts.appendChild(el('div', { class: 'lw-ref-uhren' }, [
        el('div', {}, [el('span', { class: 'lw-ref-etikett', text: 'Uhrzeit' }), a.uhr]),
        el('div', {}, [el('span', { class: 'lw-ref-etikett', text: 'Stoppuhr' }), a.stoppuhr]),
        el('div', { class: 'lw-ref-uhrknoepfe' }, [a.pauseKnopf, zurueck])
      ]));
      /* Beamer einrichten (49-beamer.js): Knopf nur, wenn das Modul da ist; es passiert nichts ohne Klick. */
      if (LW.befehle && LW.befehle['beamer.einrichten']) rechts.appendChild(el('div', { class: 'lw-ref-uhrknoepfe' }, [el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', 'data-beamer': 'einrichten', title: 'Beamer-Bildschirm wählen, Fenster dorthin legen, Bildschirme tauschen', text: 'Beamer einrichten', on: { click: function () { LW.fuehreAus('beamer.einrichten'); } } })]));
      rechts.appendChild(el('p', { class: 'lw-ref-kopplung' }, typeof BroadcastChannel === 'undefined' ? 'Zweites Fenster: Dieser Browser kann zwei Fenster nicht koppeln.' : 'Zweites Fenster: Öffne dasselbe Dokument in einem zweiten Fenster desselben Browsers und wähle dort «Als Beamer-Fenster folgen». ' + HINWEIS_UNGEPRUEFT));
      ansicht.appendChild(flaeche); ansicht.appendChild(rechts);
      wurzel.appendChild(ansicht);
      zeigeSchrift(); zeigeUhren();
      a.timer = setInterval(zeigeUhren, 500);
      return {
        flaeche: flaeche,
        aktualisiere: function (st) { aktualisiere(st); },
        ende: function () { clearInterval(a.timer); a.timer = null; if (aktiv === a) aktiv = null; }
      };
    }
  });

  function schrift(d) {
    if (!aktiv) return;
    aktiv.stufe = Math.max(0, Math.min(STUFEN.length - 1, aktiv.stufe + d));
    LW.ablage.merke('referent', { schrift: STUFEN[aktiv.stufe] });
    zeigeSchrift();
  }
  function zeigeSchrift() { if (aktiv) aktiv.notizen.style.fontSize = STUFEN[aktiv.stufe] + 'px'; }
  function stoppMs() { var s = aktiv.stopp; return s.summe + (s.laeuft ? Date.now() - s.start : 0); }
  function stoppPause() {
    if (!aktiv) return;
    var s = aktiv.stopp;
    if (s.laeuft) { s.summe += Date.now() - s.start; s.laeuft = false; } else { s.start = Date.now(); s.laeuft = true; }
    zeigeUhren();
  }
  function stoppNull() { if (!aktiv) return; aktiv.stopp.summe = 0; aktiv.stopp.start = Date.now(); zeigeUhren(); }
  function zeigeUhren() {
    if (!aktiv) return;
    aktiv.uhr.textContent = uhrzeit(new Date());
    aktiv.stoppuhr.textContent = dauer(stoppMs());
    var l = aktiv.stopp.laeuft;
    aktiv.pauseKnopf.textContent = l ? 'Pause' : 'Weiter';
    aktiv.pauseKnopf.setAttribute('aria-label', l ? 'Stoppuhr anhalten' : 'Stoppuhr weiterlaufen lassen');
    aktiv.pauseKnopf.title = (l ? 'Stoppuhr anhalten' : 'Stoppuhr weiterlaufen lassen') + ' (Taste U)';
    aktiv.stopp.laeuft ? aktiv.stoppuhr.removeAttribute('data-pause') : aktiv.stoppuhr.setAttribute('data-pause', '');
  }

  function aktualisiere(st) {
    if (!aktiv) return;
    var d = S.doc(); if (!d) return;
    aktiv.stand.textContent = 'Folie ' + (st.index + 1) + ' von ' + st.anzahl + (st.schritte ? ' · Schritt ' + st.schritt + ' von ' + st.schritte : '');
    // nächste Folie
    aktiv.naechste.textContent = '';
    var nx = d.seiten[st.index + 1];
    if (st.amEnde || !nx) aktiv.naechste.appendChild(el('p', { class: 'lw-ref-ende', text: st.amEnde ? 'Ende der Vorführung' : 'Ende: das ist die letzte Folie' }));
    else aktiv.naechste.appendChild(S.vorschau(nx, d, 300));
    // Notizen
    var seite = d.seiten[st.index];
    aktiv.notizen.textContent = '';
    var zeilen = LW.notizen ? LW.notizen.absaetze(seite) : String((seite && seite.notizen) || '').split('\n');
    if (LW.zustand.modus === 'lernende') aktiv.notizen.appendChild(el('p', { class: 'lw-ref-leer', text: 'Im Modus «Lernende» gibt es keine Notizen.' }));
    else if (!zeilen.join('').trim()) aktiv.notizen.appendChild(el('p', { class: 'lw-ref-leer', text: 'Keine Notizen zu dieser Folie.' }));
    else zeilen.forEach(function (z) { aktiv.notizen.appendChild(z ? el('p', { text: z }) : el('p', { class: 'lw-ref-abstand', html: '&nbsp;' })); });
    aktiv.notizen.scrollTop = 0;
    // Lösungen: bei jeder anderen Folie (oder neu betretenen) sind alle wieder zugedeckt
    if (aktiv.seitenId !== (seite && seite.id) || aktiv.folieEl !== S.folieEl()) { aktiv.gezeigt = []; aktiv.seitenId = seite && seite.id; aktiv.folieEl = S.folieEl(); }
    aktiv.loesungen = LW.notizen && LW.notizen.loesungen ? LW.notizen.loesungen(seite) : [];
    aktiv.gezeigt = aktiv.gezeigt.filter(function (id) { return aktiv.loesungen.some(function (l) { return l.blockId === id; }); });
    zeichneLoesungen();
    wendeAn(S.folieEl(), aktiv.gezeigt);
  }

  /* ---------- Lösungen zeigen (Paket N) ---------- */
  var KAPPE = 'data-lw-gezeigt';
  /* Setzt auf einer gerenderten Folie genau die genannten Lösungen sichtbar. Fehlt das Lösungsfeld im Kasten (gefilterte Fassung), wird es aus dem Dokument gebaut. */
  function wendeAn(folie, ids) {
    if (!folie) return;
    var d = LW.zustand.doc;
    Array.prototype.forEach.call(folie.querySelectorAll('.lw-kasten-loesung[' + KAPPE + ']'), function (e) { e.removeAttribute(KAPPE); });
    if (!ids || !ids.length || LW.zustand.modus === 'lernende') return;
    ids.forEach(function (id) {
      var k = folie.querySelector('[data-block="' + String(id).replace(/"/g, '') + '"]');
      if (!k) return;
      var l = k.querySelector('.lw-kasten-loesung');
      if (!l) {
        var info = null;
        ((d && d.seiten) || []).forEach(function (s) { (LW.notizen.loesungen(s) || []).forEach(function (x) { if (x.blockId === id) info = x; }); });
        if (!info) return;
        l = el('div', { class: 'lw-kasten-loesung' }, [el('span', { class: 'lw-kasten-loesung-name', text: 'Lösung' })]);
        var lt = el('span', { class: 'lw-kasten-loesung-text' }); lt.innerHTML = info.html; l.appendChild(lt);
        (k.querySelector('.lw-kasten') || k).appendChild(l);
      }
      l.setAttribute(KAPPE, '');
    });
  }
  R.gezeigt = function () { return aktiv ? aktiv.gezeigt.slice() : []; };
  function setzeLoesung(id, an) {
    if (!aktiv) return;
    var i = aktiv.gezeigt.indexOf(id);
    if (an && i < 0) {
      aktiv.gezeigt.push(id);
      // Reihenfolge wie auf der Seite
      aktiv.gezeigt.sort(function (a, b) { return pos(a) - pos(b); });
    } else if (!an && i >= 0) aktiv.gezeigt.splice(i, 1);
    else return;
    wendeAn(S.folieEl(), aktiv.gezeigt);
    zeichneLoesungen();
    var st = S.zustand(); if (st && kanalRolle === 'referent') sende('zustand', st);
    var l = aktiv.loesungen.filter(function (x) { return x.blockId === id; })[0];
    if (aktiv.stand) aktiv.stand.setAttribute('aria-label', (an ? 'Lösung gezeigt: ' : 'Lösung zugedeckt: ') + (l ? l.titel : ''));
  }
  function pos(id) { for (var i = 0; i < aktiv.loesungen.length; i++) if (aktiv.loesungen[i].blockId === id) return i; return 999; }
  function naechsteLoesung(vor) {
    if (!aktiv) return false;
    if (vor) {
      for (var i = 0; i < aktiv.loesungen.length; i++) if (aktiv.gezeigt.indexOf(aktiv.loesungen[i].blockId) < 0) { setzeLoesung(aktiv.loesungen[i].blockId, true); return true; }
      return false;
    }
    var z = aktiv.gezeigt.length ? aktiv.gezeigt[aktiv.gezeigt.length - 1] : null;
    if (z == null) return false;
    setzeLoesung(z, false); return true;
  }
  function zeichneLoesungen() {
    if (!aktiv || !aktiv.loesungBox) return;
    var b = aktiv.loesungBox, fokus = document.activeElement && b.contains(document.activeElement) ? document.activeElement.getAttribute('data-id') : null;
    b.textContent = '';
    b.appendChild(el('h3', { class: 'lw-ref-titel', text: 'Lösungen' }));
    if (LW.zustand.modus === 'lernende') { b.appendChild(el('p', { class: 'lw-ref-leer', text: 'Im Modus «Lernende» gibt es keine Lösungen.' })); return; }
    if (!aktiv.loesungen.length) { b.appendChild(el('p', { class: 'lw-ref-leer', text: 'Keine Lösungen auf dieser Folie.' })); return; }
    b.appendChild(el('p', { class: 'lw-ref-leer lw-ref-loesungen-hinweis', text: 'Die Klasse sieht eine Lösung erst, wenn du sie zeigst (Taste Z: nächste zeigen, Umschalt+Z: zudecken).' }));
    var ol = el('ol', { class: 'lw-ref-loesungen' });
    aktiv.loesungen.forEach(function (x) {
      var an = aktiv.gezeigt.indexOf(x.blockId) >= 0;
      var kn = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-ref-knopf', 'aria-pressed': an ? 'true' : 'false', 'data-id': x.blockId,
        'aria-label': (an ? 'Lösung zudecken: ' : 'Lösung zeigen: ') + x.titel, text: an ? 'Lösung zudecken' : 'Lösung zeigen',
        on: { click: function () { setzeLoesung(x.blockId, aktiv.gezeigt.indexOf(x.blockId) < 0); } } });
      ol.appendChild(el('li', { class: an ? 'lw-ref-loesung lw-ref-loesung--gezeigt' : 'lw-ref-loesung' }, [el('strong', { text: x.titel }), el('span', { class: 'lw-ref-loesung-text', text: x.text }), kn]));
    });
    b.appendChild(ol);
    if (fokus) { var wieder = b.querySelector('button[data-id="' + fokus.replace(/"/g, '') + '"]'); if (wieder) wieder.focus(); }
  }

  S.tasten(function (e, st) {
    if (!aktiv || st.ansicht !== 'referent') return false;
    if (e.key === 'u' || e.key === 'U') { stoppPause(); return true; }   // U wie Uhr; S gehört dem Stift (75-zeichnen.js)
    if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey && !e.altKey) { naechsteLoesung(!e.shiftKey); return true; }   // Z wie zeigen
    if (e.key === '+') { schrift(1); return true; }
    if (e.key === '-') { schrift(-1); return true; }
    return false;
  });

  /* ---------- Kopplung (BroadcastChannel) ---------- */
  var kanal = null, kanalRolle = null, kanalName = null, wartet = null, verbunden = false;
  function kanalOeffnen(rolle) {
    kanalSchliessen();
    var d = LW.zustand.doc;
    if (typeof BroadcastChannel === 'undefined' || !d || !d.id) return false;
    kanalName = 'lw-schau-' + d.id;
    try { kanal = new BroadcastChannel(kanalName); } catch (e) { kanal = null; return false; }
    kanalRolle = rolle;
    kanal.onmessage = function (ev) { empfange(ev && ev.data); };
    return true;
  }
  function kanalSchliessen() {
    clearTimeout(wartet); wartet = null; verbunden = false;
    if (kanal) { try { kanal.close(); } catch (e) { /* schon zu */ } }
    kanal = null; kanalRolle = null;
  }
  R.kanalName = function () { return kanalName; };
  function sende(typ, st) {
    if (!kanal) return;
    var m = { lw: 1, typ: typ };
    if (st) { m.seitenId = st.seitenId; m.index = st.index; m.schritt = st.schritt; m.schritte = st.schritte; m.pause = st.pause; m.amEnde = !!st.amEnde; m.gezeigt = gezeigt(st); if (aktiv && aktiv.seitenId === st.seitenId) m.loesungen = aktiv.gezeigt.slice(); }
    try { kanal.postMessage(m); } catch (e) { console.error('LW Referent senden', e); }
  }
  function gueltig(m) {
    return !!m && typeof m === 'object' && m.lw === 1 && typeof m.typ === 'string';
  }
  function empfange(m) {
    if (!gueltig(m)) return;
    if (kanalRolle === 'referent') {
      if (m.typ === 'hallo' && S.laeuft()) sende('zustand', S.zustand());   // ein Beamer-Fenster meldet sich: aktuellen Stand schicken
      return;
    }
    if (kanalRolle !== 'folger' || !S.laeuft()) return;
    if (m.typ === 'ende') { S.ende(); return; }
    if (m.typ !== 'zustand') return;
    if (!verbunden) { verbunden = true; clearTimeout(wartet); wartet = null; ui.toast('Verbunden: Dieses Fenster folgt dem Referentenfenster.', 'ok'); }
    gleiche(m);
  }
  /* Schritte einer Folie nach derselben Regel wie 73-animationen.js: neuer Schritt bei der ersten Animation und bei jedem Start «klick».
     Nur Animationen, deren Rahmen es auf der Folie gibt. -> [[id, …], …] */
  function stufen(seite) {
    var da = {}, l = [];
    ((seite && seite.rahmen) || []).forEach(function (r) { da[r.id] = 1; });
    ((seite && seite.animationen) || []).forEach(function (a) { if (!a || !da[a.ziel]) return; if (!l.length || a.start === 'klick' || !a.start) l.push([]); l[l.length - 1].push(String(a.id)); });
    return l;
  }
  /* IDs der Animationen, die im Referentenfenster schon gelaufen sind */
  function gezeigt(st) {
    var d = S.doc(), seite = d && d.seiten[st.index], ids = [], alle = stufen(seite);
    if (alle.length !== (st.schritte | 0)) return null;   // die Schritte kommen nicht aus den Animationen des Dokuments: Dann gilt die Schrittnummer
    alle.slice(0, Math.max(0, st.schritt | 0)).forEach(function (s) { ids = ids.concat(s); });
    return ids.slice(0, 400);
  }
  function gleiche(m) {
    var f = S.zustand(), d = S.doc(), i;
    if (!f || !d) return;
    if (f.pause && !m.pause) S.pause(null);
    var ziel = -1;
    for (i = 0; i < d.seiten.length; i++) if (d.seiten[i].id === m.seitenId) ziel = i;
    /* Die Folie gibt es hier nicht (im Referentenfenster «nur Lehrperson»): Der Beamer bleibt, wie er ist. */
    if (ziel < 0) { if (m.pause && S.zustand().pause !== m.pause) S.pause(m.pause); return; }
    if (ziel !== f.index) S.gehe(ziel, ziel === f.index + 1 ? {} : { ohneUebergang: true });
    f = S.zustand();
    var n = 0, soll = Math.max(0, m.schritt | 0);
    /* Hat dieses Fenster andere Schritte (Objekte «nur Lehrperson» fehlen hier), zählt, welche Animationen drüben schon gelaufen sind. */
    if (Array.isArray(m.gezeigt)) {
      var hier = stufen(d.seiten[ziel]), war = {}; m.gezeigt.forEach(function (id) { war[String(id)] = 1; });
      soll = 0; hier.forEach(function (s, j) { if (war[s[0]]) soll = j + 1; });
    }
    while (n++ < 200 && f.schritt < soll && !f.amEnde) { S.weiter(); f = S.zustand(); }
    n = 0; while (n++ < 200 && f.schritt > soll) { S.zurueck(); f = S.zustand(); }
    if (m.amEnde && !f.amEnde) S.weiter();
    else if (!m.amEnde && f.amEnde) S.zurueck();
    wendeAn(S.folieEl(), Array.isArray(m.loesungen) ? m.loesungen.slice(0, 200).map(String) : []);
    if (m.pause && S.zustand().pause !== m.pause) S.pause(m.pause);
  }

  LW.an('schau-start', function (st) { if (st && st.ansicht === 'referent') kanalOeffnen('referent'); });
  LW.an('schau-ansicht', function (st) {
    if (!st) return;
    if (st.ansicht === 'referent' && kanalRolle !== 'referent') { kanalOeffnen('referent'); sende('zustand', st); }
    else if (st.ansicht !== 'referent' && kanalRolle === 'referent') kanalSchliessen();
  });
  ['schau-folie', 'schau-schritt'].forEach(function (e) { LW.an(e, function (st) { if (kanalRolle === 'referent' && st && st.ansicht === 'referent') sende('zustand', st); }); });
  LW.an('schau-ende', function (st) {
    if (kanalRolle === 'referent') sende('ende', st);
    kanalSchliessen();
  });

  /* ---------- Befehle ---------- */
  function gruende() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
    if (!d.seiten.length) return 'Es gibt nichts zu zeigen.';
    if (S.laeuft()) return 'Die Vorführung läuft schon. Beende sie zuerst mit Esc.';
    return true;
  }
  LW.befehl('referent.zeigen', {
    titel: 'Referentenansicht (Notizen, Uhr)', funktion: 'P18', aktiv: gruende,
    ausfuehren: function (arg) { return gruende() === true ? S.start(Object.assign({ ab: 'aktuell', ansicht: 'referent', vollbild: false }, arg || {})) : false; }
  });
  LW.befehl('referent.folgen', {
    titel: 'Als Beamer-Fenster folgen (zweites Fenster)', aktiv: function () { var g = gruende(); return g !== true ? g : typeof BroadcastChannel === 'undefined' ? 'Dieser Browser kann zwei Fenster nicht koppeln.' : true; },
    ausfuehren: function () {
      if (gruende() !== true) return false;
      if (typeof BroadcastChannel === 'undefined') {
        ui.toast('Dieser Browser kann zwei Fenster nicht koppeln. Zeige die Folien im zweiten Fenster ohne Kopplung.', 'fehler');
        return false;
      }
      if (!kanalOeffnen('folger')) { ui.toast('Die Kopplung mit dem zweiten Fenster ging nicht auf. Lade die Seite neu und versuche es noch einmal.', 'fehler'); return false; }
      var ok = S.start({ ab: 'anfang', ansicht: 'publikum', vollbild: false, fassung: 'lern' });
      if (!ok) { kanalSchliessen(); return false; }
      ui.toast('Dieses Fenster folgt dem Referentenfenster. ' + HINWEIS_UNGEPRUEFT, 'hinweis', { dauer: 8000 });
      sende('hallo');
      wartet = setTimeout(function () {
        wartet = null;
        if (!verbunden && S.laeuft() && kanalRolle === 'folger') ui.toast('Es antwortet kein anderes Fenster. Öffne dasselbe Dokument in einem zweiten Fenster desselben Browsers und starte dort die Referentenansicht. Dieses Fenster folgt dann von selbst.', 'hinweis', { dauer: 12000 });
      }, 2500);
      return true;
    }
  });
  LW.funktionEcht('P18', 'referent.zeigen');   // belegt durch tests/test_referent.py
})();

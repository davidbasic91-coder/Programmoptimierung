/* 15-schau.js: Vorführ-Bühne (Kern Etappe 5, AUFBAU §17).
   Zeigt die Seiten des Dokuments gross und allein, Schritt für Schritt. Pakete hängen sich ein:
   Ablauf (Animationen), Übergang, Ansichten (Referentenansicht), Ebenen (Zeichnen, Laser), Leiste, Menü, Tasten. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, E = LW.editor;
  var S = LW.schau = {};
  var z = null;                       // Zustand der laufenden Vorführung, sonst null
  var ansichten = {}, ablaufGeber = null, uebergangGeber = null, leistenKnoepfe = [], menueGeber = [], tastenGeber = [];
  var MM = 96 / 25.4;

  function sym(name) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'lw-sym'); s.setAttribute('aria-hidden', 'true'); var u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#s-' + name); s.appendChild(u); return s; }
  function titelVon(seite) {
    var t = '';
    (seite.rahmen || []).forEach(function (r) { if (!t && r.typ === 'text' && (r.rolle === 'titel' || r.platzhalter === 'titel')) t = (r.bloecke || []).map(function (b) { return LW.textAus(b.html || ''); }).join(' ').trim(); });
    return t;
  }
  S.titelVon = titelVon;

  /* ---------- Einhängen ---------- */
  /* Ansicht: { titel, baue(wurzel, S) -> { flaeche: Element (dort steht die Folie), aktualisiere(zustand)?, ende()? } } */
  S.ansicht = function (name, def) { ansichten[name] = def; };
  S.ansichten = function () { return Object.keys(ansichten).map(function (k) { return { name: k, titel: ansichten[k].titel }; }); };
  /* Ablauf einer Folie: fn(seite, folieEl, doc) -> { schritte: n, zeige(k, sofort), auto?: true (Schritt 1 läuft beim Betreten von selbst) } | null. zeige(0) = Anfang, zeige(n) = alles da. */
  S.ablauf = function (fn) { ablaufGeber = fn; };
  /* Übergang: fn({ alt, neu, seite, rueckwaerts, blatt }) -> Promise | null. Beide Elemente liegen im Blatt übereinander. */
  S.uebergang = function (fn) { uebergangGeber = fn; };
  /* Knopf in der Leiste: { id, titel, symbol?, text?, aktion(), gedrueckt?() -> bool } */
  S.leiste = function (def) { leistenKnoepfe = leistenKnoepfe.filter(function (k) { return k.id !== def.id; }); leistenKnoepfe.push(def); if (z) baueLeiste(); };
  S.menue = function (fn) { menueGeber.push(fn); };
  /* Tasten: fn(e, zustand) -> true, wenn verbraucht (läuft vor den Tasten der Bühne) */
  S.tasten = function (fn) { tastenGeber.push(fn); };

  /* ---------- Auskunft ---------- */
  S.laeuft = function () { return !!z; };
  S.zustand = function () {
    if (!z) return null;
    var s = z.doc.seiten[z.index];
    return { index: z.index, anzahl: z.doc.seiten.length, schritt: z.schritt, schritte: z.schritte, seitenId: s ? s.id : null, ansicht: z.ansicht, pause: z.pause, amEnde: z.amEnde, beginn: z.beginn, vollbild: !!document.fullscreenElement };
  };
  S.doc = function () { return z ? z.doc : null; };
  S.folieEl = function () { return z ? z.folieEl : null; };
  S.wurzel = function () { return z ? z.wurzel : null; };
  /* Ebene über der Folie, in mm der Folie (bleibt beim Folienwechsel stehen; der Besitzer räumt selbst auf). */
  S.ebene = function (name) {
    if (!z) return null;
    var e = z.ebenen.querySelector('[data-ebene="' + name + '"]');
    if (!e) { e = el('div', { class: 'lw-schau-ebene', data: { ebene: name } }); z.ebenen.appendChild(e); }
    return e;
  };
  /* Solange gesperrt, blättert ein Klick auf die Folie nicht weiter (für Stift und Radierer). */
  S.sperreKlick = function (an) { if (z) { z.klickGesperrt = !!an; z.wurzel.setAttribute('data-werkzeug', an ? 'an' : 'aus'); } };
  /* Kleine, feste Darstellung einer Seite (für Übersicht und Referentenansicht). */
  S.vorschau = function (seite, doc, breitePx) {
    doc = doc || (z && z.doc) || LW.zustand.doc;
    var f = breitePx / (doc.format.b * MM);
    var h = el('div', { class: 'lw-schau-mini', style: { width: breitePx + 'px', height: Math.round(doc.format.h * MM * f) + 'px' } });
    var s = E.rendereSeite(seite, { doc: doc, bearbeitbar: false });
    s.style.transform = 'scale(' + f + ')'; s.style.transformOrigin = '0 0'; s.setAttribute('aria-hidden', 'true');
    h.appendChild(s);
    return h;
  };

  /* ---------- Aufbau ---------- */
  function passeAn() {
    if (!z || !z.flaeche) return;
    var r = z.flaeche.getBoundingClientRect(), b = z.doc.format.b * MM, h = z.doc.format.h * MM;
    if (!r.width || !r.height) return;
    var f = Math.min(r.width / b, r.height / h);
    z.massstab = f;
    z.blatt.style.width = b + 'px'; z.blatt.style.height = h + 'px';
    z.blatt.style.transform = 'translate(-50%, -50%) scale(' + f + ')';
  }
  S.massstab = function () { return z ? z.massstab : 1; };
  /* Ort eines Zeigers in mm der Folie */
  S.ortMm = function (e) {
    if (!z) return null;
    var r = z.blatt.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * z.doc.format.b, y: (e.clientY - r.top) / r.height * z.doc.format.h };
  };
  function knopf(def) {
    var k = el('button', { type: 'button', class: 'lw-symbolknopf lw-schau-knopf', 'aria-label': def.titel, title: def.titel, data: { schau: def.id }, on: { click: function (e) { e.stopPropagation(); def.aktion(); zeigeLeiste(); aktualisiereLeiste(); if (e.detail > 0 && z && z.wurzel && !z.uebersicht && document.activeElement === k) z.wurzel.focus(); } } });   // nach Mausklick: Leertaste soll wieder blättern
    if (def.symbol) k.appendChild(sym(def.symbol)); else k.textContent = def.text || def.titel;
    if (def.text && def.symbol) k.appendChild(el('span', { text: def.text }));
    k._def = def;
    return k;
  }
  function baueLeiste() {
    var l = z.leiste; l.textContent = '';
    l.appendChild(knopf({ id: 'zurueck', titel: 'Zurück', symbol: 'pfeil-links', aktion: S.zurueck }));
    z.zaehler = el('span', { class: 'lw-schau-zaehler', 'aria-hidden': 'true' }); l.appendChild(z.zaehler);
    l.appendChild(knopf({ id: 'weiter', titel: 'Weiter', symbol: 'pfeil-rechts', aktion: S.weiter }));
    l.appendChild(el('span', { class: 'lw-schau-trenner', 'aria-hidden': 'true' }));
    l.appendChild(knopf({ id: 'uebersicht', titel: 'Alle Folien zeigen', symbol: 'bibliothek', aktion: S.uebersicht }));
    leistenKnoepfe.forEach(function (d) { l.appendChild(knopf(d)); });
    l.appendChild(el('span', { class: 'lw-schau-trenner', 'aria-hidden': 'true' }));
    l.appendChild(knopf({ id: 'ende', titel: 'Vorführung beenden', symbol: 'schliessen', aktion: S.ende }));
    aktualisiereLeiste();
  }
  function aktualisiereLeiste() {
    if (!z) return;
    var n = z.doc.seiten.length;
    if (z.zaehler) z.zaehler.textContent = (z.index + 1) + ' / ' + n;
    Array.prototype.forEach.call(z.leiste.querySelectorAll('button'), function (k) {
      var d = k._def; if (!d) return;
      if (d.gedrueckt) k.setAttribute('aria-pressed', d.gedrueckt() ? 'true' : 'false');
      if (d.id === 'zurueck') k.setAttribute('aria-disabled', z.index === 0 && z.schritt === 0 && !z.amEnde ? 'true' : 'false');
    });
  }
  S.aktualisiereLeiste = aktualisiereLeiste;
  function zeigeLeiste() {
    if (!z) return;
    z.wurzel.classList.remove('ist-ruhig');
    clearTimeout(z.ruheTimer);
    z.ruheTimer = setTimeout(function () { if (z && !z.leiste.contains(document.activeElement)) z.wurzel.classList.add('ist-ruhig'); }, 2500);
  }
  function sage(text) { if (z && z.live) z.live.textContent = text; }

  function baueAnsicht(name) {
    var def = ansichten[name] || ansichten.publikum;
    if (z.ansichtObj && z.ansichtObj.ende) { try { z.ansichtObj.ende(); } catch (e) { console.error('LW Schau Ansicht', e); } }
    z.ansichtEl.textContent = '';
    z.ansicht = ansichten[name] ? name : 'publikum';
    z.wurzel.setAttribute('data-ansicht', z.ansicht);
    z.ansichtObj = def.baue(z.ansichtEl, S) || {};
    z.flaeche = z.ansichtObj.flaeche;
    z.flaeche.classList.add('lw-schau-flaeche');
    z.flaeche.appendChild(z.blatt); z.flaeche.appendChild(z.pauseEl); z.flaeche.appendChild(z.endeEl);
    if (z.beobachter) z.beobachter.disconnect();
    if (window.ResizeObserver) { z.beobachter = new ResizeObserver(passeAn); z.beobachter.observe(z.flaeche); }
    passeAn();
  }
  ansichten.publikum = { titel: 'Nur die Folie', baue: function (wurzel) { var f = el('div', {}); wurzel.appendChild(f); return { flaeche: f }; } };
  S.wechsleAnsicht = function (name) {
    if (!z || !ansichten[name]) return false;
    baueAnsicht(name); meldeStand('schau-ansicht'); return true;
  };
  function meldeStand(ereignis, mehr) {
    var st = S.zustand(); if (!st) return;
    if (mehr) Object.keys(mehr).forEach(function (k) { st[k] = mehr[k]; });
    aktualisiereLeiste();
    if (z.ansichtObj && z.ansichtObj.aktualisiere) { try { z.ansichtObj.aktualisiere(st); } catch (e) { console.error('LW Schau Ansicht', e); } }
    LW.melde(ereignis, st);
  }

  /* ---------- Folie betreten, Schritte ---------- */
  function betrete(index, opt) {
    opt = opt || {};
    var seite = z.doc.seiten[index]; if (!seite) return false;
    Array.prototype.forEach.call(z.blatt.querySelectorAll(':scope > .lw-seite'), function (s) { if (s !== z.folieEl) s.remove(); });   // Reste eines abgebrochenen Übergangs
    var alt = z.folieEl, neu;
    try { neu = E.rendereSeite(seite, { doc: z.doc, bearbeitbar: false }); }
    catch (e) { console.error('LW Schau', e); neu = el('div', { class: 'lw-seite', style: { width: z.doc.format.b + 'mm', height: z.doc.format.h + 'mm' } }, el('p', { text: 'Diese Folie lässt sich nicht zeigen.' })); }
    neu.classList.add('lw-schau-seite');
    z.index = index; z.folieEl = neu; z.amEnde = false; z.endeEl.hidden = true;
    z.ablaufObj = null; z.schritte = 0;
    if (ablaufGeber) { try { z.ablaufObj = ablaufGeber(seite, neu, z.doc) || null; } catch (e) { console.error('LW Schau Ablauf', e); } }
    if (z.ablaufObj) z.schritte = Math.max(0, z.ablaufObj.schritte | 0);
    z.schritt = opt.rueckwaerts ? z.schritte : 0;
    if (z.ablaufObj) { try { z.ablaufObj.zeige(z.schritt, true); } catch (e) { console.error('LW Schau Ablauf', e); } }
    z.blatt.insertBefore(neu, z.ebenen);
    var weg = function () { if (alt && alt.parentNode) alt.remove(); };
    var p = null;
    if (alt && !opt.ohneUebergang && uebergangGeber) { try { p = uebergangGeber({ alt: alt, neu: neu, seite: seite, rueckwaerts: !!opt.rueckwaerts, blatt: z.blatt }); } catch (e) { console.error('LW Schau Übergang', e); } }
    /* Beginnt der Ablauf ohne Klick (erste Animation «Mit vorherigem» oder «Nach vorherigem»: ablauf.auto), läuft der erste Schritt
       von selbst, sobald der Übergang fertig ist. Rückwärts betreten: nie. */
    var selbst = function () {
      if (!z || z.folieEl !== neu || opt.rueckwaerts || !z.ablaufObj || !z.ablaufObj.auto || z.schritt !== 0 || z.schritte < 1 || z.pause) return;
      z.schritt = 1;
      try { z.ablaufObj.zeige(1, false); } catch (e) { console.error('LW Schau Ablauf', e); }
      meldeStand('schau-schritt');
    };
    var danach = function () { weg(); setTimeout(selbst, 0); };
    if (p && p.then) p.then(danach, danach); else danach();
    var t = titelVon(seite);
    sage('Folie ' + (index + 1) + ' von ' + z.doc.seiten.length + (t ? ': ' + t : ''));
    meldeStand('schau-folie', { el: neu, rueckwaerts: !!opt.rueckwaerts });
    return true;
  }
  S.weiter = function () {
    if (!z) return false;
    if (z.pause) { S.pause(null); return true; }
    if (z.amEnde) { S.ende(); return true; }
    if (z.schritt < z.schritte) {
      z.schritt += 1;
      try { z.ablaufObj.zeige(z.schritt, false); } catch (e) { console.error('LW Schau Ablauf', e); }
      meldeStand('schau-schritt'); return true;
    }
    if (z.index < z.doc.seiten.length - 1) return betrete(z.index + 1);
    z.amEnde = true; z.endeEl.hidden = false; sage('Ende der Vorführung. Weiter beendet sie.');
    meldeStand('schau-schritt'); return true;
  };
  S.zurueck = function () {
    if (!z) return false;
    if (z.pause) { S.pause(null); return true; }
    if (z.amEnde) { z.amEnde = false; z.endeEl.hidden = true; meldeStand('schau-schritt'); return true; }
    if (z.schritt > 0) {
      z.schritt -= 1;
      try { z.ablaufObj.zeige(z.schritt, true); } catch (e) { console.error('LW Schau Ablauf', e); }
      meldeStand('schau-schritt'); return true;
    }
    if (z.index > 0) return betrete(z.index - 1, { rueckwaerts: true, ohneUebergang: true });
    return false;
  };
  S.gehe = function (index, opt) {
    if (!z) return false;
    index = Math.max(0, Math.min(z.doc.seiten.length - 1, index | 0));
    if (z.pause) S.pause(null);
    schliesseUebersicht();
    return betrete(index, opt);
  };
  S.geheZuSeite = function (seitenId) {
    if (!z) return false;
    for (var i = 0; i < z.doc.seiten.length; i++) if (z.doc.seiten[i].id === seitenId) return S.gehe(i);
    ui.toast('Das Ziel gibt es nicht mehr.', 'hinweis'); return false;
  };
  /* Folgt einem Link oder Sprung während der Vorführung (Ziele wie in AUFBAU §16). */
  S.folge = function (link) {
    if (!z) return false;
    link = String(link || ''); if (!link) return false;
    var n = z.doc.seiten.length;
    if (link === 'naechste') return S.gehe(Math.min(n - 1, z.index + 1));
    if (link === 'vorherige') return S.gehe(Math.max(0, z.index - 1));
    if (link === 'erste') return S.gehe(0);
    if (link === 'letzte') return S.gehe(n - 1);
    if (link.charAt(0) === '@') return S.geheZuSeite(link.slice(1));
    if (link.charAt(0) === '#') {
      var sid = null;
      LW.dossier.jederBlock(z.doc, function (b, o) { if (b.id === link.slice(1)) sid = o.seite.id; });
      if (!sid) { ui.toast('Das Ziel gibt es nicht mehr.', 'hinweis'); return false; }
      return S.geheZuSeite(sid);
    }
    LW.melde('link-klick', { href: link });
    return true;
  };
  /* Schwarzer oder weisser Bildschirm: 'schwarz' | 'weiss' | null */
  S.pause = function (art) {
    if (!z) return false;
    z.pause = art === 'schwarz' || art === 'weiss' ? art : null;
    z.pauseEl.hidden = !z.pause;
    if (z.pause) z.pauseEl.setAttribute('data-art', z.pause);
    sage(z.pause === 'schwarz' ? 'Bildschirm schwarz. Eine Taste zeigt die Folie wieder.' : z.pause === 'weiss' ? 'Bildschirm weiss. Eine Taste zeigt die Folie wieder.' : 'Folie wieder sichtbar.');
    meldeStand('schau-schritt'); return true;
  };

  /* ---------- Übersicht aller Folien ---------- */
  function schliesseUebersicht() { if (z && z.uebersicht) { z.uebersicht.remove(); z.uebersicht = null; z.wurzel.focus(); } }
  S.uebersicht = function () {
    if (!z) return false;
    if (z.uebersicht) { schliesseUebersicht(); return true; }
    var raster = el('div', { class: 'lw-schau-raster', role: 'list' });
    z.doc.seiten.forEach(function (s, i) {
      var t = titelVon(s);
      var k = el('button', { type: 'button', class: 'lw-schau-karte', 'aria-label': 'Folie ' + (i + 1) + (t ? ': ' + t : ''), 'aria-current': i === z.index ? 'true' : null, on: { click: function (e) { e.stopPropagation(); S.gehe(i, { ohneUebergang: true }); } } },
        [S.vorschau(s, z.doc, 220), el('span', { class: 'lw-schau-karte-nr', text: String(i + 1) })]);
      raster.appendChild(el('div', { role: 'listitem' }, k));
    });
    z.uebersicht = el('div', { class: 'lw-schau-uebersicht', role: 'group', 'aria-label': 'Alle Folien' }, [el('h2', { text: 'Alle Folien' }), raster]);
    z.uebersicht.addEventListener('click', function (e) { e.stopPropagation(); });
    z.uebersicht.addEventListener('keydown', function (e) {
      var ks = Array.prototype.slice.call(raster.querySelectorAll('button')), i = ks.indexOf(document.activeElement);
      if (i < 0) return;
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var spalten = 1, oben = ks[0].getBoundingClientRect().top;
        while (spalten < ks.length && Math.abs(ks[spalten].getBoundingClientRect().top - oben) < 2) spalten++;
        d = e.key === 'ArrowDown' ? spalten : -spalten;
      }
      if (d) { e.preventDefault(); e.stopPropagation(); var n = Math.max(0, Math.min(ks.length - 1, i + d)); ks[n].focus(); }
    });
    z.wurzel.appendChild(z.uebersicht);
    var akt = raster.querySelectorAll('button')[z.index]; if (akt) { akt.focus(); if (akt.scrollIntoView) akt.scrollIntoView({ block: 'center' }); }
    return true;
  };

  /* ---------- Bedienung ---------- */
  function beiKlick(e) {
    if (!z) return;
    var t = e.target && e.target.closest ? e.target : e.target && e.target.parentNode; if (!t || !t.closest) return;
    if (t.closest('.lw-schau-leiste, .lw-schau-uebersicht, [data-schau-eigen], button, input, textarea, select, video, audio')) return;
    if (!t.closest('.lw-schau-flaeche')) return;
    if (z.klickGesperrt) return;
    var obj = t.closest('.lw-rahmen[data-link]');
    if (obj) { e.preventDefault(); S.folge(obj.getAttribute('data-link')); return; }
    var a = t.closest('a[href]');
    if (a) { e.preventDefault(); S.folge(a.getAttribute('href')); return; }
    S.weiter();
  }
  function beiMenue(e) {
    if (!z || !e.target.closest || !e.target.closest('.lw-schau-flaeche')) return;
    e.preventDefault();
    var st = S.zustand(), ein = [
      { text: 'Weiter', kuerzel: '→', aktion: S.weiter },
      { text: 'Zurück', kuerzel: '←', aktion: S.zurueck, gesperrt: st.index === 0 && st.schritt === 0 && !st.amEnde ? 'Das ist der Anfang.' : null },
      { text: 'Alle Folien zeigen', kuerzel: 'G', aktion: S.uebersicht },
      'trenner',
      { text: st.pause === 'schwarz' ? 'Folie wieder zeigen' : 'Bildschirm schwarz', kuerzel: 'B', aktion: function () { S.pause(st.pause === 'schwarz' ? null : 'schwarz'); } },
      { text: st.pause === 'weiss' ? 'Folie wieder zeigen' : 'Bildschirm weiss', kuerzel: 'W', aktion: function () { S.pause(st.pause === 'weiss' ? null : 'weiss'); } }
    ];
    var andere = S.ansichten().filter(function (a) { return a.name !== st.ansicht; });
    if (andere.length) { ein.push('trenner'); andere.forEach(function (a) { ein.push({ text: 'Ansicht: ' + a.titel, aktion: function () { S.wechsleAnsicht(a.name); } }); }); }
    menueGeber.forEach(function (fn) { try { var m = fn(st) || []; if (m.length) { ein.push('trenner'); ein = ein.concat(m); } } catch (err) { console.error('LW Schau Menü', err); } });
    ein.push('trenner'); ein.push({ text: 'Vorführung beenden', kuerzel: 'Esc', aktion: S.ende });
    ui.menu(e.clientX, e.clientY, ein);
  }
  function dialogOffen() { return !!document.querySelector('#lw-dialoge .lw-schleier, #lw-menues .lw-menu'); }
  function beiTaste(e) {
    if (!z) {
      if (e.key === 'F5' && !e.metaKey && !e.ctrlKey && !e.altKey && LW.zustand.ansicht === 'editor' && LW.zustand.doc && !dialogOffen()) { e.preventDefault(); LW.fuehreAus(e.shiftKey ? 'schau.start-aktuell' : 'schau.start'); }
      return;
    }
    if (e.defaultPrevented || dialogOffen()) return;   // ein Menü oder Dialog hat die Taste schon verbraucht
    var ziel = e.target, imFeld = ziel && ziel.closest && ziel.closest('input, textarea, select, [contenteditable="true"]');
    if (imFeld && e.key !== 'Escape') return;
    for (var i = 0; i < tastenGeber.length; i++) { try { if (tastenGeber[i](e, S.zustand()) === true) { e.preventDefault(); e.stopPropagation(); return; } } catch (err) { console.error('LW Schau Tasten', err); } }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key, verbraucht = true, aufKnopf = ziel && ziel.closest && ziel.closest('button');
    if (z.uebersicht) {
      if (k === 'Escape' || k === 'g' || k === 'G') schliesseUebersicht(); else verbraucht = false;
    } else if (k === 'Escape') S.ende();
    else if ((k === 'Enter' || k === ' ') && aufKnopf) verbraucht = false;     // Knopf in der Leiste auslösen lassen
    else if (k === 'Enter' && z.zahl) { var n = parseInt(z.zahl, 10); z.zahl = ''; if (n >= 1) S.gehe(n - 1, { ohneUebergang: true }); }
    else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter' || k === 'n' || k === 'N') S.weiter();
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace' || k === 'p' || k === 'P') S.zurueck();
    else if (k === 'Home') S.gehe(0, { ohneUebergang: true });
    else if (k === 'End') S.gehe(z.doc.seiten.length - 1, { ohneUebergang: true });
    else if (k === 'b' || k === 'B' || k === '.') S.pause(z.pause === 'schwarz' ? null : 'schwarz');
    else if (k === 'w' || k === 'W' || k === ',') S.pause(z.pause === 'weiss' ? null : 'weiss');
    else if (k === 'g' || k === 'G') S.uebersicht();
    else if (/^[0-9]$/.test(k)) { z.zahl = (z.zahl + k).slice(-4); clearTimeout(z.zahlTimer); z.zahlTimer = setTimeout(function () { if (z) z.zahl = ''; }, 3000); }
    else verbraucht = false;
    if (verbraucht) { e.preventDefault(); e.stopPropagation(); }
  }
  function beiFokus(e) {   // der Fokus bleibt in der Vorführung (oder in einem Dialog darüber)
    if (!z || z.wurzel.contains(e.target) || (e.target.closest && e.target.closest('#lw-dialoge, #lw-menues, #lw-toasts'))) return;
    z.wurzel.focus();
  }
  function beiVollbild() { if (z && z.warVollbild && !document.fullscreenElement) S.ende(); }

  /* ---------- Start und Ende ---------- */
  /* opt: { ab: 'anfang' | 'aktuell' | Nummer (ab 0) | seitenId, ansicht: 'publikum' | …, vollbild: true, fassung: 'lern' (Vorgabe) | 'alle' } */
  S.start = function (opt) {
    opt = opt || {};
    if (z) return false;
    var d = LW.zustand.doc;
    if (!d) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    E.syncAusDom();
    var doc = E.gezeigtesDoc() || d;
    /* SEC-41 (F3, Entscheid des Auftraggebers): Vorgabe ist «Lernende», auch bei F5, «Vom Anfang», «Ab dieser Folie». Alles zeigt die Vorführung nur,
       wenn es bewusst gewählt ist (Dialog «Vorführen …»: opt.fassung 'alle'). In der Vorgabe fehlen darum auch Notizen und Lösungen in der Referentenansicht. */
    var fassung = opt.fassung === 'alle' && LW.zustand.modus !== 'lernende' ? 'alle' : 'lern';
    if (fassung === 'lern' && doc === d && LW.fassung && LW.fassung.hat(d)) doc = LW.fassung.filtere(d, 'lern');
    if (!doc.seiten.length) { ui.toast('Es gibt nichts zu zeigen.', 'hinweis'); return false; }
    var index = 0, ab = opt.ab;
    if (typeof ab === 'number') index = ab;
    else if (ab && ab !== 'anfang') { var sid = ab === 'aktuell' ? LW.zustand.seitenId : ab; doc.seiten.forEach(function (s, i) { if (s.id === sid) index = i; }); }
    index = Math.max(0, Math.min(doc.seiten.length - 1, index));
    if (LW.objekte) LW.objekte.abwaehlen();
    var wurzel = el('div', { id: 'lw-schau', class: 'lw-hell', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Vorführung: ' + (d.titel || 'Dokument'), tabindex: '-1' });
    z = { doc: doc, index: -1, schritt: 0, schritte: 0, ablaufObj: null, wurzel: wurzel, folieEl: null, ansicht: 'publikum', pause: null, amEnde: false, zahl: '', beginn: Date.now(), vorherFokus: document.activeElement, massstab: 1, klickGesperrt: false };
    z.ansichtEl = el('div', { class: 'lw-schau-ansicht' });
    z.blatt = el('div', { class: 'lw-schau-blatt' });
    z.ebenen = el('div', { class: 'lw-schau-ebenen' }); z.blatt.appendChild(z.ebenen);
    z.pauseEl = el('div', { class: 'lw-schau-pause', hidden: 'hidden', 'aria-hidden': 'true' });
    z.endeEl = el('div', { class: 'lw-schau-schluss', hidden: 'hidden' }, el('p', { text: 'Ende der Vorführung. Klicke oder drücke eine Pfeiltaste, um sie zu beenden.' }));
    z.leiste = el('div', { class: 'lw-schau-leiste', role: 'toolbar', 'aria-label': 'Vorführung steuern' });
    z.live = el('div', { class: 'lw-schau-live', 'aria-live': 'polite' });
    wurzel.appendChild(z.ansichtEl); wurzel.appendChild(z.leiste); wurzel.appendChild(z.live);
    document.body.insertBefore(wurzel, document.getElementById('lw-dialoge'));
    var app = document.getElementById('lw-app'); if (app) app.setAttribute('inert', '');
    document.body.setAttribute('data-schau', 'an');
    wurzel.addEventListener('click', beiKlick);
    wurzel.addEventListener('contextmenu', beiMenue);
    wurzel.addEventListener('pointermove', zeigeLeiste);
    document.addEventListener('focusin', beiFokus);
    document.addEventListener('fullscreenchange', beiVollbild);
    window.addEventListener('resize', passeAn);
    baueAnsicht(opt.ansicht || 'publikum');
    baueLeiste();
    LW.melde('schau-start', S.zustand());
    betrete(index, { ohneUebergang: true });
    wurzel.focus(); zeigeLeiste();
    if (opt.vollbild !== false && document.documentElement.requestFullscreen) {
      try {
        var p = document.documentElement.requestFullscreen();
        if (p && p.then) p.then(function () { if (z) { z.warVollbild = true; passeAn(); } }, function () { /* kein Vollbild erlaubt: die Vorführung füllt das Fenster */ });
      } catch (e) { /* ohne Vollbild weiter */ }
    }
    return true;
  };
  S.ende = function () {
    if (!z) return false;
    var alt = z, st = S.zustand();
    schliesseUebersicht();
    if (alt.ansichtObj && alt.ansichtObj.ende) { try { alt.ansichtObj.ende(); } catch (e) { console.error('LW Schau Ansicht', e); } }
    if (alt.beobachter) alt.beobachter.disconnect();
    clearTimeout(alt.ruheTimer); clearTimeout(alt.zahlTimer);
    document.removeEventListener('focusin', beiFokus);
    document.removeEventListener('fullscreenchange', beiVollbild);
    window.removeEventListener('resize', passeAn);
    z = null;
    if (document.fullscreenElement && document.exitFullscreen) { try { var p = document.exitFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* schon draussen */ } }
    alt.wurzel.remove();
    var app = document.getElementById('lw-app'); if (app) app.removeAttribute('inert');
    document.body.removeAttribute('data-schau');
    if (st.seitenId && LW.zustand.ansicht === 'editor') { try { E.zeige(st.seitenId); } catch (e) { /* Seite in dieser Sicht nicht da */ } }
    if (alt.vorherFokus && alt.vorherFokus.focus && document.contains(alt.vorherFokus)) { try { alt.vorherFokus.focus(); } catch (e) { /* egal */ } }
    LW.melde('schau-ende', st);
    return true;
  };
  document.addEventListener('keydown', beiTaste, true);
  LW.an('doc-geladen', function () { if (z) S.ende(); });

  /* ---------- Befehle ---------- */
  function aktiv() { var d = LW.zustand.doc; return !d ? 'Öffne zuerst ein Dokument.' : LW.zustand.ansicht !== 'editor' ? 'Öffne zuerst das Dokument im Editor.' : !d.seiten.length ? 'Es gibt nichts zu zeigen.' : true; }
  LW.befehl('schau.start', { titel: 'Vorführen: von Anfang an', kuerzel: 'F5', aktiv: aktiv, ausfuehren: function (arg) { return S.start(Object.assign({ ab: 'anfang' }, arg || {})); } });
  LW.befehl('schau.start-aktuell', { titel: 'Vorführen: ab dieser Folie', kuerzel: '⇧F5', aktiv: aktiv, ausfuehren: function (arg) { return S.start(Object.assign({ ab: 'aktuell' }, arg || {})); } });
  /* Dialog vor dem Start: ab wo, welche Ansicht, welche Fassung, Vollbild. Die Wahl bleibt gemerkt. */
  function wahlfeld(titel, name, werte, wert) {
    var g = el('fieldset', { class: 'lw-feldgruppe' }, el('legend', { text: titel }));
    werte.forEach(function (w) {
      var r = el('input', { type: 'radio', name: name, value: w[0] }); if (w[0] === wert) r.checked = true;
      g.appendChild(el('label', { class: 'lw-schalter-zeile' }, [r, document.createTextNode(' ' + w[1])]));
    });
    return g;
  }
  function gewaehlt(wurzel, name) { var r = wurzel.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : null; }
  function startDialog() {
    var d = LW.zustand.doc, merk = LW.ablage.gemerkt('schau', {}) || {};
    var hatFassung = !!(LW.fassung && LW.fassung.hat && LW.fassung.hat(d)) && LW.zustand.modus === 'bearbeiten';
    var inhalt = el('div', { class: 'lw-schau-start' });
    inhalt.appendChild(wahlfeld('Beginnen', 'lw-schau-ab', [['anfang', 'Von Anfang an'], ['aktuell', 'Ab der gewählten ' + (d.art === 'praesentation' ? 'Folie' : 'Seite')]], merk.ab === 'aktuell' ? 'aktuell' : 'anfang'));
    var an = S.ansichten();
    if (an.length > 1) inhalt.appendChild(wahlfeld('Ansicht', 'lw-schau-ansicht', an.map(function (a) { return [a.name, a.titel]; }), ansichten[merk.ansicht] ? merk.ansicht : 'publikum'));
    if (hatFassung) inhalt.appendChild(wahlfeld('Zeigen', 'lw-schau-fassung', [['lern', 'Nur, was Lernende sehen'], ['alle', 'Alles, auch «Nur Lehrperson», Notizen und Lösungen']], merk.fassung === 'alle' ? 'alle' : 'lern'));
    var voll = el('input', { type: 'checkbox', class: 'lw-schalter' }); voll.checked = merk.vollbild !== false;
    inhalt.appendChild(el('label', { class: 'lw-schalter-zeile' }, [voll, document.createTextNode('Ganzer Bildschirm')]));
    inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Weiter mit Klick, Leertaste oder Pfeil nach rechts. Zurück mit Pfeil nach links. Esc beendet.' }));
    var knoepfe = [{ text: 'Abbrechen', art: 'ghost' }];
    /* Zweites Fenster (71-referent.js): Dieses Fenster zeigt nur die Folie und folgt dem Fenster mit der Referentenansicht. */
    if (LW.befehle['referent.folgen']) {
      knoepfe.push({ text: 'Als Beamer-Fenster folgen', art: 'ghost', aktion: function () { if (dlg && dlg.schliessen) dlg.schliessen(); LW.fuehreAus('referent.folgen'); return true; } });
    }
    var dlg = ui.dialog({ titel: 'Vorführen', inhalt: inhalt, breite: 460, eingabe: true, knoepfe: knoepfe.concat([
      { text: 'Vorführen', art: 'haupt', aktion: function () {
        var o = { ab: gewaehlt(inhalt, 'lw-schau-ab') || 'anfang', ansicht: gewaehlt(inhalt, 'lw-schau-ansicht') || 'publikum', vollbild: voll.checked };
        if (hatFassung) o.fassung = gewaehlt(inhalt, 'lw-schau-fassung') || 'lern';
        LW.ablage.merke('schau', { ab: o.ab, ansicht: o.ansicht, vollbild: o.vollbild, fassung: o.fassung || merk.fassung });
        if (dlg && dlg.schliessen) dlg.schliessen();
        S.start(o);
        return true;
      } }
    ]) });
    return true;
  }
  LW.befehl('schau.zeigen', { titel: 'Vorführen …', funktion: 'P17', aktiv: aktiv, ausfuehren: startDialog });
  LW.befehl('schau.ende', { titel: 'Vorführung beenden', versteckt: true, ausfuehren: S.ende });
})();
(function () { 'use strict'; window.LW.funktionEcht('P17', 'schau.zeigen'); })();   // belegt durch tests/test_schau.py

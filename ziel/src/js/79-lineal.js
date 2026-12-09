/* == 79-lineal.js: Lineal ueber der Seite mit ziehbaren Einzugsmarken (O-05a/b). ==
   Zeigt Seitenbreite in cm, Seitenraender (Textbereich), Spaltenbreiten der Tabelle und Einzugsmarken
   des Absatzes unter der Schreibmarke:
   - Erstzeileneinzug (▽ oben, data-lineal="einzug-erste")
   - Haengender Einzug (△ unten, data-lineal="einzug-haengend")
   - Linker Einzug (□ unten, data-lineal="einzug-links", zieht Erstzeile + haengend zusammen wie Word)
   - Rechter Einzug (△ rechts, data-lineal="einzug-rechts")
   Einzuege liegen im heutigen Modell an der Formatvorlage (einzugLinks, einzugRechts, einzugErste in mm,
   06-modell.js:418). Der Tipp nennt jeweils die betroffene Formatvorlage.
   O-05c Tabstopps warten auf Kern (K-05, Modellfeld tabs) und werden noch nicht angezeigt.
   K-10b: Ziehen aus dem waagrechten oder senkrechten Lineal erzeugt eine Hilfslinie (13g-hilfslinien.js).
   Schnittstelle: LW.lineal.an(), setze(bool), messung(), marken(). Befehle: lineal.zeigen, vorlage.einzug. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el;
  var L = LW.lineal = {};
  var an = LW.ablage.gemerkt('lineal', false) === true, leiste = null, geplant = false;
  var letzterEinzug = null;
  var ziehAktiv = null;

  function cm(mm) { return (Math.round(mm / 10 * 100) / 100).toFixed(2).replace('.', ','); }
  function cmKurz(mm) { return (Math.round(mm / 10 * 10) / 10).toFixed(1).replace('.', ','); }
  function fl() { return document.getElementById('lw-arbeitsflaeche'); }
  function sichtbar() { return an && LW.zustand.ansicht === 'editor' && LW.zustand.modus === 'bearbeiten' && !!LW.zustand.doc; }

  /* ---------- Befehl vorlage.einzug (ein Rueckgaengig-Schritt je Zug) ---------- */
  function einzugAktiv() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.gesperrt && LW.gesperrt()) return LW.gesperrt();
    return (LW.zielVorlage && LW.zielVorlage()) ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  function begrenze(feld, mm) {
    var z = parseFloat(mm);
    if (isNaN(z)) return null;
    z = Math.round(z * 2) / 2;
    if (feld === 'einzugErste') return Math.max(-50, Math.min(50, z));
    if (feld === 'einzugLinks') return Math.max(0, Math.min(100, z));
    if (feld === 'einzugRechts') return Math.max(0, Math.min(150, z));
    return null;
  }
  LW.befehl('vorlage.einzug', {
    titel: 'Einzug der Formatvorlage ändern', versteckt: true, aktiv: einzugAktiv,
    ausfuehren: function (arg) {
      if (!arg || typeof arg !== 'object') return false;
      var d = LW.zustand.doc, id = arg.vorlage || (LW.zielVorlage && LW.zielVorlage());
      if (!d || !id || !d.vorlagen[id]) return false;
      var v = d.vorlagen[id];
      var aenderungen = {};
      if (arg.feld) {
        var w = begrenze(arg.feld, arg.wert);
        if (w == null) return false;
        aenderungen[arg.feld] = w;
      } else {
        ['einzugLinks', 'einzugRechts', 'einzugErste'].forEach(function (k) {
          if (arg[k] !== undefined) {
            var wk = begrenze(k, arg[k]);
            if (wk != null) aenderungen[k] = wk;
          }
        });
      }
      var felder = Object.keys(aenderungen);
      if (!felder.length) return false;
      var titel = 'Einzug der Formatvorlage «' + v.name + '»';
      var st = LW.verlaufStand(), jetzt = Date.now();
      var key = felder.join(',') + '|' + id + '|' + d.id;
      var anh = !!(arg.zusammen && letzterEinzug && letzterEinzug.key === key &&
        jetzt - letzterEinzug.zeit < 3000 && st.rueck === letzterEinzug.rueck && st.vor === 0 && st.letzter === titel);
      var ok = LW.aendern(titel, function (doc) {
        var tv = doc.vorlagen[id]; if (!tv) return;
        felder.forEach(function (k) {
          if (aenderungen[k] === 0) delete tv[k];
          else tv[k] = aenderungen[k];
        });
      }, { seiten: [], anhaengen: anh });
      if (ok) letzterEinzug = { key: key, zeit: jetzt, rueck: LW.verlaufStand().rueck };
      return ok;
    }
  });

  /* ---------- Messung an der Seite unter der Schreibmarke ---------- */
  L.messung = function () {
    var doc = LW.zustand.doc; if (!doc) return null;
    var sEl = E.seiteEl(LW.zustand.seitenId) || document.querySelector('#lw-seiten .lw-seite');
    if (!sEl) return null;
    var r = sEl.getBoundingClientRect(), px = r.width / doc.format.b;
    if (!(px > 0)) return null;
    var m = { seiteMm: doc.format.b, links: r.left, pxProMm: px, randLinksMm: null, randRechtsMm: null, rahmenLinksMm: null, rahmenRechtsMm: null, spaltenMm: null, art: doc.art, seiteEl: sEl };
    if (doc.art === 'dokument' && doc.raender) { m.randLinksMm = doc.raender.l; m.randRechtsMm = doc.raender.r; }
    var a = E.auswahl(), seite = LW.seite(sEl.getAttribute('data-seite')), rahmen = null;
    if (seite) (seite.rahmen || []).forEach(function (rh) { if (a && rh.id === a.rahmenId) rahmen = rh; });
    if (!rahmen && seite && doc.art === 'dokument') (seite.rahmen || []).forEach(function (rh) { if (!rahmen && rh.rolle === 'haupt') rahmen = rh; });
    if (rahmen) { m.rahmenLinksMm = rahmen.x; m.rahmenRechtsMm = doc.format.b - (rahmen.x + rahmen.b); }
    if (a && a.inTabelle && a.inTabelle.zelle) {
      var tEl = a.inTabelle.zelle.closest('table'), f = LW.block(a.inTabelle.blockId);
      if (tEl && f && f.block.spalten && f.block.spalten.length) {
        var tr = tEl.getBoundingClientRect(), sum = f.block.spalten.reduce(function (x, y) { return x + (+y || 0); }, 0) || 1, tb = tr.width / px;
        m.tabelleLinksMm = (tr.left - r.left) / px;
        m.spaltenMm = f.block.spalten.map(function (x) { return (+x || 0) / sum * tb; });
      }
    }
    return m;
  };

  /* ---------- O-05a: Einzugsmarken-Positionen aus der Formatvorlage ---------- */
  function einzugMarken(m) {
    var doc = LW.zustand.doc; if (!doc || !m) return null;
    var a = E.auswahl();
    var vid = null;
    if (a && a.blockIds && a.blockIds.length) {
      var f = LW.block(a.blockIds[0]);
      if (f && f.block.typ === 'absatz') vid = f.block.vorlage;
    }
    if (!vid) {
      /* In Praesentationen nur im Textrahmen zeigen; in Dokumenten Zielvorlage nutzen */
      if (doc.art === 'praesentation') return null;
      vid = LW.zielVorlage ? LW.zielVorlage() : null;
    }
    if (!vid || !doc.vorlagen[vid]) return null;
    var v = doc.vorlagen[vid];
    var randL = m.randLinksMm !== null ? m.randLinksMm : m.rahmenLinksMm;
    var randR = m.randRechtsMm !== null ? m.randRechtsMm : m.rahmenRechtsMm;
    if (randL === null || randR === null) return null;
    var l = +v.einzugLinks || 0, e = +v.einzugErste || 0, r = +v.einzugRechts || 0;
    return {
      vorlageId: vid, vorlageName: v.name || vid,
      randL: randL, randR: randR,
      einzugLinks: l, einzugErste: e, einzugRechts: r,
      linksMm: randL + l,
      ersteMm: randL + l + e,
      rechtsMm: m.seiteMm - randR - r
    };
  }
  L.marken = function () { return einzugMarken(L.messung()); };

  /* ---------- O-05b: Einzugsmarken ziehen mit Hilfslinie und Live-Tipp ---------- */
  function starteZug(e, art, m, em) {
    if (e.button) return;
    if (LW.gesperrt && LW.gesperrt()) return;
    e.preventDefault();
    e.stopPropagation();
    var griff = e.currentTarget;
    try { griff.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }

    var startWerte = { einzugLinks: em.einzugLinks, einzugErste: em.einzugErste, einzugRechts: em.einzugRechts };
    var gezogen = false;
    var fEl = fl();
    var hilfsLinie = el('div', { class: 'lw-lineal-hilfslinie', 'aria-hidden': 'true' });
    var tipp = el('div', { class: 'lw-lineal-ziehtipp', 'aria-hidden': 'true' });
    if (fEl) {
      var sRect = m.seiteEl ? m.seiteEl.getBoundingClientRect() : fEl.getBoundingClientRect();
      hilfsLinie.style.top = (leiste.getBoundingClientRect().bottom) + 'px';
      hilfsLinie.style.height = Math.max(120, Math.min(window.innerHeight - leiste.getBoundingClientRect().bottom, sRect.height)) + 'px';
      document.body.appendChild(hilfsLinie);
      document.body.appendChild(tipp);
    }

    function stelleHilfe(clientX, labelText) {
      hilfsLinie.style.left = Math.round(clientX) + 'px';
      tipp.textContent = labelText;
      tipp.style.left = Math.max(8, Math.min(window.innerWidth - 180, Math.round(clientX + 10))) + 'px';
      tipp.style.top = (Math.round(leiste.getBoundingClientRect().bottom) + 6) + 'px';
    }

    function bewege(ev) {
      var mmAufSeite = (ev.clientX - m.links) / m.pxProMm;
      var schritt = ev.altKey ? 0.5 : 1;
      var gerundet = Math.round(mmAufSeite / schritt) * schritt;
      var payload = { vorlage: em.vorlageId, zusammen: gezogen };
      var zeigeText = '';

      if (art === 'einzug-erste') {
        var neuerErste = Math.max(-50, Math.min(50, Math.round((gerundet - em.randL - startWerte.einzugLinks) / schritt) * schritt));
        payload.einzugErste = neuerErste;
        zeigeText = 'Erstzeileneinzug: ' + cmKurz(neuerErste) + ' cm';
      } else if (art === 'einzug-haengend') {
        var neuerLinksH = Math.max(0, Math.min(100, Math.round((gerundet - em.randL) / schritt) * schritt));
        /* Haengender Einzug verschiebt den linken Einzug, Erstzeile bleibt absolut am Ort */
        var diff = neuerLinksH - startWerte.einzugLinks;
        var kompensErste = Math.max(-50, Math.min(50, Math.round((startWerte.einzugErste - diff) * 2) / 2));
        payload.einzugLinks = neuerLinksH;
        payload.einzugErste = kompensErste;
        zeigeText = 'Hängender Einzug: ' + cmKurz(neuerLinksH) + ' cm';
      } else if (art === 'einzug-links') {
        var neuerLinks = Math.max(0, Math.min(100, Math.round((gerundet - em.randL) / schritt) * schritt));
        /* Linker Einzug □ zieht Erstzeile und haengend zusammen (einzugErste bleibt relativ unveraendert) */
        payload.einzugLinks = neuerLinks;
        zeigeText = 'Linker Einzug: ' + cmKurz(neuerLinks) + ' cm';
      } else if (art === 'einzug-rechts') {
        var neuerRechts = Math.max(0, Math.min(150, Math.round((m.seiteMm - em.randR - gerundet) / schritt) * schritt));
        payload.einzugRechts = neuerRechts;
        zeigeText = 'Rechter Einzug: ' + cmKurz(neuerRechts) + ' cm';
      }

      LW.fuehreAus('vorlage.einzug', payload);
      gezogen = true;
      stelleHilfe(ev.clientX, zeigeText + ' · «' + em.vorlageName + '»');
    }

    function beenden(abbrechen) {
      if (!ziehAktiv) return;
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('keydown', onKey, true);
      if (hilfsLinie.parentNode) hilfsLinie.remove();
      if (tipp.parentNode) tipp.remove();
      ziehAktiv = null;
      if (abbrechen && gezogen) {
        LW.fuehreAus('vorlage.einzug', {
          vorlage: em.vorlageId,
          einzugLinks: startWerte.einzugLinks,
          einzugErste: startWerte.einzugErste,
          einzugRechts: startWerte.einzugRechts,
          zusammen: true
        });
      }
      plane();
    }

    function onMove(ev) { bewege(ev); }
    function onUp() { beenden(false); }
    function onCancel() { beenden(true); }
    function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); beenden(true); } }

    ziehAktiv = { beenden: beenden };
    stelleHilfe(e.clientX, 'Ziehen zum Anpassen · Esc bricht ab');
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('keydown', onKey, true);
  }

  function zeichne() {
    geplant = false;
    var f = fl();
    if (!f) return;
    if (!sichtbar()) { if (leiste) { leiste.remove(); leiste = null; } zeichneSenkrecht(null); return; }
    var m = L.messung();
    if (!m) { if (leiste) leiste.hidden = true; zeichneSenkrecht(null); return; }
    if (!leiste) {
      leiste = el('div', { id: 'lw-lineal', role: 'group', 'data-lineal': 'leiste' });
      f.insertBefore(leiste, f.firstChild);
    }
    leiste.hidden = false;
    leiste.textContent = '';
    /* K-10b: Ziehen aus dem waagrechten Lineal erzeugt eine waagrechte Hilfslinie (liegt unter den Marken) */
    var zf = el('span', { class: 'lw-lineal-ziehflaeche', 'data-lineal': 'hilfslinie-ziehen', 'aria-hidden': 'true', title: 'Nach unten auf die Seite ziehen: waagrechte Hilfslinie' });
    zf.addEventListener('mousedown', function (ev) { if (LW.hilfslinien) LW.hilfslinien.zieheNeu(ev, 'y'); });
    leiste.appendChild(zf);
    var px = m.pxProMm, x0 = m.links - leiste.getBoundingClientRect().left;
    function stelle(klasse, mm, art, text) {
      var e = el('span', { class: klasse, 'data-lineal': art }, text ? [text] : null);
      e.style.left = (x0 + mm * px) + 'px'; if (mm !== null) e.setAttribute('data-mm', String(Math.round(mm * 100) / 100));
      leiste.appendChild(e); return e;
    }
    var seite = el('span', { class: 'lw-lineal-seite', 'data-lineal': 'seite', 'data-mm': String(m.seiteMm) });
    seite.style.left = x0 + 'px'; seite.style.width = (m.seiteMm * px) + 'px'; leiste.appendChild(seite);
    var randL = m.randLinksMm !== null ? m.randLinksMm : m.rahmenLinksMm, randR = m.randRechtsMm !== null ? m.randRechtsMm : m.rahmenRechtsMm;
    var randName = m.randLinksMm !== null ? 'rand' : 'rahmen';
    if (randL !== null && randR !== null) {
      var text = el('span', { class: 'lw-lineal-text', 'data-lineal': 'textbereich' });
      text.style.left = (x0 + randL * px) + 'px'; text.style.width = Math.max(0, (m.seiteMm - randL - randR) * px) + 'px'; leiste.appendChild(text);
    }
    for (var c = 0; c * 10 <= m.seiteMm; c++) {
      var t = stelle('lw-lineal-strich' + (c % 5 === 0 ? ' lw-lineal-strich--gross' : ''), c * 10, 'strich');
      t.removeAttribute('data-mm'); t.setAttribute('aria-hidden', 'true');
      if (c % 2 === 0 || m.seiteMm < 260) { var z = el('span', { class: 'lw-lineal-zahl', 'aria-hidden': 'true', text: String(c) }); z.style.left = (x0 + c * 10 * px) + 'px'; leiste.appendChild(z); }
    }
    if (randL !== null) stelle('lw-lineal-marke', randL, randName + '-links');
    if (randR !== null) stelle('lw-lineal-marke', m.seiteMm - randR, randName + '-rechts').setAttribute('data-mm', String(Math.round(randR * 100) / 100));
    if (m.spaltenMm) {
      var pos = m.tabelleLinksMm;
      m.spaltenMm.forEach(function (b, i) {
        var s = stelle('lw-lineal-spalte', pos + b, 'spalte'); s.setAttribute('data-spalte', String(i + 1)); s.setAttribute('data-breite-cm', cm(b)); pos += b;
      });
    }

    /* O-05a/b: Ziehbare Einzugsmarken (▽ Erstzeile, △ haengend, □ links, △ rechts) */
    var em = einzugMarken(m);
    if (em) {
      function baueEinzugGriff(klasse, mm, art, name, wertMm) {
        var b = el('button', {
          type: 'button',
          class: 'lw-lineal-einzug ' + klasse,
          'data-lineal': art,
          'data-mm': String(Math.round(mm * 100) / 100),
          'aria-label': name + ' (' + cmKurz(wertMm) + ' cm, Formatvorlage «' + em.vorlageName + '»)',
          title: name + ': ' + cmKurz(wertMm) + ' cm · Formatvorlage «' + em.vorlageName + '» (ziehen zum Ändern)'
        });
        b.style.left = (x0 + mm * px) + 'px';
        b.addEventListener('pointerdown', function (ev) { starteZug(ev, art, m, em); });
        b.addEventListener('keydown', function (ev) {
          var d = ev.key === 'ArrowRight' ? 1 : (ev.key === 'ArrowLeft' ? -1 : 0);
          if (!d) return;
          ev.preventDefault();
          var step = ev.shiftKey ? 5 : 1;
          var p = { vorlage: em.vorlageId, zusammen: true };
          if (art === 'einzug-erste') p.einzugErste = em.einzugErste + d * step;
          else if (art === 'einzug-haengend') { p.einzugLinks = Math.max(0, em.einzugLinks + d * step); p.einzugErste = em.einzugErste - (p.einzugLinks - em.einzugLinks); }
          else if (art === 'einzug-links') p.einzugLinks = Math.max(0, em.einzugLinks + d * step);
          else if (art === 'einzug-rechts') p.einzugRechts = Math.max(0, em.einzugRechts - d * step);
          LW.fuehreAus('vorlage.einzug', p);
        });
        leiste.appendChild(b);
      }
      baueEinzugGriff('lw-lineal-einzug--erste', em.ersteMm, 'einzug-erste', 'Erstzeileneinzug', em.einzugErste);
      baueEinzugGriff('lw-lineal-einzug--haengend', em.linksMm, 'einzug-haengend', 'Hängender Einzug', em.einzugLinks);
      baueEinzugGriff('lw-lineal-einzug--links', em.linksMm, 'einzug-links', 'Linker Einzug', em.einzugLinks);
      baueEinzugGriff('lw-lineal-einzug--rechts', em.rechtsMm, 'einzug-rechts', 'Rechter Einzug', em.einzugRechts);
    }

    var teile = [(m.art === 'dokument' ? 'Seite ' : 'Folie ') + cm(m.seiteMm) + ' cm breit'];
    if (m.randLinksMm !== null) teile.push('Rand links ' + cm(m.randLinksMm) + ' cm, rechts ' + cm(m.randRechtsMm) + ' cm');
    else if (m.rahmenLinksMm !== null) teile.push('Rahmen: ' + cm(m.rahmenLinksMm) + ' cm vom linken, ' + cm(m.rahmenRechtsMm) + ' cm vom rechten Rand');
    if (em) teile.push('Einzug «' + em.vorlageName + '»: L ' + cmKurz(em.einzugLinks) + ' / E ' + cmKurz(em.einzugErste) + ' / R ' + cmKurz(em.einzugRechts) + ' cm');
    if (m.spaltenMm) teile.push('Spalten: ' + m.spaltenMm.map(cm).join(' | ') + ' cm');
    var zusammen = teile.join('. ');
    leiste.setAttribute('aria-label', 'Lineal. ' + zusammen);
    leiste.appendChild(el('span', { class: 'lw-lineal-info', 'data-lineal': 'info', text: zusammen }));
    zeichneSenkrecht(m);
  }

  /* ---------- K-10b: senkrechtes Lineal (fest am linken Rand der Arbeitsfläche, zeigt die Seiten im Sichtfeld in cm von oben) ---------- */
  var senkrecht = null;
  function zeichneSenkrecht(m) {
    var f = fl();
    if (!m || !f || !leiste) { if (senkrecht) senkrecht.hidden = true; return; }
    var doc = LW.zustand.doc;
    if (!senkrecht) {
      senkrecht = el('div', { id: 'lw-lineal-v', role: 'presentation', 'data-lineal': 'senkrecht', title: 'Nach rechts auf die Seite ziehen: senkrechte Hilfslinie' });
      senkrecht.addEventListener('mousedown', function (ev) { if (LW.hilfslinien) LW.hilfslinien.zieheNeu(ev, 'x'); });
      document.body.appendChild(senkrecht);
    }
    var fr = f.getBoundingClientRect(), lr = leiste.getBoundingClientRect();
    var oben = Math.max(lr.bottom, fr.top), unten = fr.bottom;
    senkrecht.hidden = false;
    senkrecht.textContent = '';
    senkrecht.style.left = (fr.left + 2) + 'px'; senkrecht.style.top = oben + 'px'; senkrecht.style.height = Math.max(0, unten - oben) + 'px';
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten > .lw-seite'), function (sEl) {
      var r = sEl.getBoundingClientRect(); if (r.bottom < oben || r.top > unten || !(r.height > 0)) return;
      var px = r.height / doc.format.h, y0 = r.top - oben;
      var sp = el('span', { class: 'lw-lv-seite', 'data-lineal': 'seite-v', 'data-mm': String(doc.format.h) });
      sp.style.top = Math.max(0, y0) + 'px'; sp.style.height = (Math.min(r.bottom, unten) - Math.max(r.top, oben)) + 'px';
      senkrecht.appendChild(sp);
      for (var c = 0; c * 10 <= doc.format.h; c++) {
        var y = y0 + c * 10 * px; if (y < -2 || y > unten - oben + 2) continue;
        var st = el('span', { class: 'lw-lv-strich', 'aria-hidden': 'true' }); st.style.top = y + 'px'; senkrecht.appendChild(st);
        if (c % 2 === 0 && px * 20 >= 14 && c > 0) { var z = el('span', { class: 'lw-lv-zahl', 'aria-hidden': 'true', text: String(c) }); z.style.top = (y + 7) + 'px'; senkrecht.appendChild(z); }
      }
    });
  }
  function plane() { if (geplant) return; geplant = true; requestAnimationFrame(zeichne); }

  L.an = function () { return an; };
  L.setze = function (b) {
    an = !!b; LW.ablage.merke('lineal', an);
    plane(); LW.melde('lineal');
    return an;
  };

  ['doc-geladen', 'doc-geaendert', 'auswahl', 'ansicht', 'modus', 'zoom'].forEach(function (e) { LW.an(e, plane); });
  window.addEventListener('resize', plane);
  var f0 = fl(); if (f0) f0.addEventListener('scroll', plane, { passive: true });
  if (window.ResizeObserver) { var sp = document.getElementById('lw-seiten'); if (sp) new ResizeObserver(plane).observe(sp); }
  if (an) plane();

  LW.befehl('lineal.zeigen', {
    titel: 'Lineal ein- oder ausblenden', auchGeschuetzt: true,
    gedrueckt: function () { return an; },
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Das Lineal gibt es nur im Modus «Bearbeiten».') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var jetzt = L.setze(!an);
      LW.ui.toast(jetzt ? 'Lineal eingeblendet. Ziehe die Marken für die Einzüge der Formatvorlage.' : 'Lineal ausgeblendet.', 'ok');
      return true;
    }
  });
})();

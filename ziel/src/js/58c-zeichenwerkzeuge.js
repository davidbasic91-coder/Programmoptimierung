/* == 58c-zeichenwerkzeuge.js: O-06 Flyout-Untermenü (Lang-Klick / Pfeil rechts) und Zieh-Werkzeuge
   (Textrahmen und Formen direkt auf der Seite aufziehen, Einrasten 6 px, Esc bricht ab, Klick = Standardgrösse). == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var NS = 'http://www.w3.org/2000/svg';
  var flyoutEl = null, flyoutAnker = null;
  var zug = null, geradeGezogen = false;

  function pxJeMm() { return (LW.zustand.zoom || 1) * LW.MM; }
  function runde(mm) { return Math.round(mm * 2) / 2; }   // halbe mm wie 13-objekte.js
  function bearbeitbar() { return !LW.gesperrt() && LW.zustand.ansicht === 'editor' && !!LW.zustand.doc; }

  /* ---------- Kleine Formvorschau aus 62-formen.js ---------- */
  function formSymbol(formId) {
    var F = LW.formen;
    if (!F || !F.pfad || !F.def) return ui.sym('formen');
    var d = F.def(formId);
    if (!d) return ui.sym('formen');
    var b = d.b || 40, h = d.h || 30, lw = F.istLinie(formId) ? 2.5 : 1.8;
    var g = F.pfad(formId, b, h, lw);
    var teile = g && Array.isArray(g.teile) ? g.teile : [];
    if (!teile.length) return ui.sym('formen');
    var sw = Math.max(b, h) * 0.085;
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('class', 'lw-sym lw-wl-flyout-form');
    s.setAttribute('viewBox', '0 0 ' + b + ' ' + h);
    s.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    s.setAttribute('aria-hidden', 'true');
    teile.forEach(function (t) {
      var pe = document.createElementNS(NS, 'path');
      pe.setAttribute('d', t.d);
      if (t.regel) pe.setAttribute('fill-rule', t.regel);
      if (t.art === 'spitze') {
        pe.setAttribute('fill', 'currentColor');
        pe.setAttribute('stroke', 'currentColor');
        pe.setAttribute('stroke-width', String(sw * 0.6));
        pe.setAttribute('stroke-linejoin', 'round');
      } else if (t.art === 'form' && !F.istLinie(formId)) {
        pe.setAttribute('fill', 'currentColor');
        pe.setAttribute('fill-opacity', '0.22');
        pe.setAttribute('stroke', 'currentColor');
        pe.setAttribute('stroke-width', String(sw));
        pe.setAttribute('stroke-linejoin', 'round');
      } else {
        pe.setAttribute('fill', 'none');
        pe.setAttribute('stroke', 'currentColor');
        pe.setAttribute('stroke-width', String(sw * 1.25));
        pe.setAttribute('stroke-linecap', 'round');
        pe.setAttribute('stroke-linejoin', 'round');
      }
      s.appendChild(pe);
    });
    return s;
  }

  /* ---------- Flyout-Untermenü ---------- */
  function schliesseFlyout(fokusZurueck) {
    if (!flyoutEl) return;
    var anker = flyoutAnker;
    flyoutEl.remove();
    flyoutEl = null;
    flyoutAnker = null;
    if (anker) {
      anker.setAttribute('aria-expanded', 'false');
      if (fokusZurueck && anker.focus) { try { anker.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    }
  }
  function zeigeFlyout(anker, eintraege, aktuellId, beiWahl, opt) {
    opt = opt || {};
    var warDerselbe = flyoutAnker === anker && !!flyoutEl;
    schliesseFlyout(false);
    if (warDerselbe) return;

    var menu = el('div', {
      class: 'lw-wl-flyout lw-glas lw-glas--vorn',
      role: 'menu',
      'aria-label': 'Unterwerkzeuge'
    });
    var knoepfe = [], g = LW.gesperrt();

    function baueEintrag(u) {
      if (u.trenner) {
        menu.appendChild(el('hr', { class: 'lw-wl-flyout-trenner' }));
        return;
      }
      var gesperrt = !!(u.bearbeiten && g);
      var aktiv = u.id === aktuellId;
      var symEl = u.form ? formSymbol(u.form) : (LW.werkzeug && LW.werkzeug._symbol ? LW.werkzeug._symbol(u.sym || u.id) : ui.sym(u.sym || 'formen'));
      var k = el('button', {
        type: 'button',
        role: 'menuitemradio',
        class: 'lw-wl-flyout-eintrag lw-licht' + (aktiv ? ' ist-aktiv' : ''),
        'aria-checked': aktiv ? 'true' : 'false',
        'aria-disabled': gesperrt ? 'true' : null,
        data: { eintrag: u.id }
      }, [
        symEl,
        el('span', { class: 'lw-wl-flyout-name', text: u.name }),
        u.taste ? el('kbd', { class: 'lw-wl-flyout-taste', text: u.taste }) : null
      ]);
      k.addEventListener('mousedown', function (e) { e.preventDefault(); });
      k.addEventListener('click', function () {
        if (gesperrt) { ui.toast(typeof g === 'string' ? g : 'Das geht gerade nicht.', 'hinweis'); return; }
        schliesseFlyout(false);
        if (typeof u.aktion === 'function') u.aktion();
        else if (beiWahl) beiWahl(u);
      });
      menu.appendChild(k);
      knoepfe.push(k);
    }

    (eintraege || []).forEach(baueEintrag);
    if (Array.isArray(opt.extra)) opt.extra.forEach(baueEintrag);

    menu.addEventListener('keydown', function (e) {
      var i = knoepfe.indexOf(document.activeElement), n = knoepfe.length;
      if (e.key === 'Escape' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); schliesseFlyout(true); return; }
      if (!n) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); knoepfe[(i + 1 + n) % n].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); knoepfe[(i - 1 + n) % n].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); knoepfe[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); knoepfe[n - 1].focus(); }
    });

    document.body.appendChild(menu);
    var r = anker.getBoundingClientRect(), mw = menu.offsetWidth || 190, mh = menu.offsetHeight || 120;
    var left = Math.min(window.innerWidth - mw - 8, r.right + 8);
    var top = Math.min(window.innerHeight - mh - 8, Math.max(8, r.top));
    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = top + 'px';

    flyoutEl = menu;
    flyoutAnker = anker;
    anker.setAttribute('aria-expanded', 'true');
    if (opt.tastatur && knoepfe.length) {
      var z = knoepfe.filter(function (k) { return k.classList.contains('ist-aktiv'); })[0] || knoepfe[0];
      z.focus();
    }
  }

  /* ---------- Einrasten beim Aufziehen (6 px wie beim Verschieben) ---------- */
  function rasterZiele(seite, doc) {
    var xs = [0, doc.format.b / 2, doc.format.b], ys = [0, doc.format.h / 2, doc.format.h];
    if (doc.raender) {
      xs.push(doc.raender.l || 0, doc.format.b - (doc.raender.r || 0));
      ys.push(doc.raender.o || 0, doc.format.h - (doc.raender.u || 0));
    }
    (seite.rahmen || []).forEach(function (r) {
      if (typeof r.x === 'number' && typeof r.b === 'number') xs.push(r.x, r.x + r.b / 2, r.x + r.b);
      if (typeof r.y === 'number' && typeof r.h === 'number') ys.push(r.y, r.y + r.h / 2, r.y + r.h);
    });
    return { x: xs, y: ys };
  }
  function raste(wert, liste, tol) {
    var best = wert, dBest = tol;
    for (var i = 0; i < liste.length; i++) {
      var d = Math.abs(liste[i] - wert);
      if (d <= dBest) { dBest = d; best = liste[i]; }
    }
    return best;
  }

  /* ---------- Rahmen erzeugen ---------- */
  function fuegeEin(art, seitenId, x, y, b, h, geklickt) {
    var O = LW.objekte, doc = LW.zustand.doc;
    if (!O || !O.einfuegen || !doc) return false;
    var fb = doc.format.b, fh = doc.format.h;
    if (art === 'textrahmen') {
      if (geklickt) {
        b = Math.min(120, fb - 40);
        h = 30;
        x = Math.max(5, Math.min(fb - b - 5, x - b / 2));
        y = Math.max(5, Math.min(fh - h - 5, y - h / 2));
      } else {
        b = Math.max(12, Math.min(fb, b));
        h = Math.max(8, Math.min(fh, h));
        x = Math.max(0, Math.min(fb - b, x));
        y = Math.max(0, Math.min(fh - h, y));
      }
      var tr = LW.neuerRahmen(runde(x), runde(y), runde(b), runde(h));
      tr.rolle = 'frei';
      return O.einfuegen(tr, { seitenId: seitenId, titel: 'Textrahmen einfügen' });
    }
    if (art === 'form') {
      var F = LW.formen, formId = LW.werkzeug && LW.werkzeug.aktiveForm ? LW.werkzeug.aktiveForm() : 'rechteck';
      var d = (F && F.def && F.def(formId)) || { id: 'rechteck', name: 'Rechteck', b: 50, h: 32 };
      var k = doc.art === 'praesentation' ? 1.6 : 1;
      var lin = F && F.istLinie ? F.istLinie(d.id) : false;
      if (geklickt) {
        b = Math.round(d.b * k);
        h = Math.round(d.h * k);
        x = Math.max(5, Math.min(fb - b - 5, x - b / 2));
        y = Math.max(5, Math.min(fh - h - 5, y - h / 2));
      } else {
        b = Math.max(lin ? 8 : 6, Math.min(fb, b));
        h = Math.max(lin ? 4 : 6, Math.min(fh, h));
        x = Math.max(0, Math.min(fb - b, x));
        y = Math.max(0, Math.min(fh - h, y));
      }
      var fr = {
        id: LW.neueId('r'),
        typ: 'form',
        platzhalter: null,
        rolle: 'frei',
        bloecke: [],
        x: runde(x),
        y: runde(y),
        b: runde(b),
        h: runde(h),
        form: d.id,
        fuellung: lin ? null : '@akzent',
        linie: '@akzent',
        linienbreite: lin ? 2.5 : 1,
        text: '',
        textfarbe: '#FFFFFF',
        textgroesse: k > 1 ? 20 : 14,
        fett: false
      };
      return O.einfuegen(fr, { seitenId: seitenId, titel: d.name + ' einfügen' });
    }
    return false;
  }

  /* ---------- Zeiger-Ziehen auf der Seite ---------- */
  function aktualisiereVorschau(z) {
    var x = Math.min(z.x0, z.x1), y = Math.min(z.y0, z.y1);
    var b = Math.abs(z.x1 - z.x0), h = Math.abs(z.y1 - z.y0);
    if (z.shift) {
      var m = Math.max(b, h);
      b = m; h = m;
      x = z.x1 < z.x0 ? z.x0 - m : z.x0;
      y = z.y1 < z.y0 ? z.y0 - m : z.y0;
    }
    z.box = { x: x, y: y, b: b, h: h };
    z.el.style.left = x + 'mm';
    z.el.style.top = y + 'mm';
    z.el.style.width = Math.max(0.5, b) + 'mm';
    z.el.style.height = Math.max(0.5, h) + 'mm';
    z.mass.textContent = Math.round(b) + ' × ' + Math.round(h) + ' mm';
  }
  function brichZugAb() {
    if (!zug) return;
    var z = zug; zug = null;
    if (z.el && z.el.parentNode) z.el.remove();
    document.body.removeAttribute('data-lw-zieht');
    window.removeEventListener('pointermove', beiBewegung, true);
    window.removeEventListener('pointerup', beiLos, true);
    window.removeEventListener('pointercancel', beiAbbruch, true);
    window.removeEventListener('keydown', beiZugTaste, true);
  }
  function beiBewegung(e) {
    if (!zug) return;
    var z = zug, rect = z.seiteEl.getBoundingClientRect(), px = pxJeMm();
    if (!px) return;
    var rx = (e.clientX - rect.left) / px, ry = (e.clientY - rect.top) / px;
    if (!z.bewegt && Math.hypot(e.clientX - z.cx0, e.clientY - z.cy0) < 4) return;
    z.bewegt = true;
    var tol = 6 / px;
    rx = Math.max(0, Math.min(z.doc.format.b, e.altKey ? rx : raste(rx, z.raster.x, tol)));
    ry = Math.max(0, Math.min(z.doc.format.h, e.altKey ? ry : raste(ry, z.raster.y, tol)));
    z.x1 = rx; z.y1 = ry; z.shift = e.shiftKey;
    aktualisiereVorschau(z);
  }
  function beiLos(e) {
    if (!zug) return;
    var z = zug;
    brichZugAb();
    geradeGezogen = true;
    setTimeout(function () { geradeGezogen = false; }, 120);
    var geklickt = !z.bewegt || (z.box.b < 4 && z.box.h < 4);
    if (LW.editor && LW.editor.syncAusDom) LW.editor.syncAusDom();
    fuegeEin(z.art, z.seitenId, geklickt ? z.x0 : z.box.x, geklickt ? z.y0 : z.box.y, z.box.b, z.box.h, geklickt);
    if (LW.werkzeug && LW.werkzeug.setze) LW.werkzeug.setze('auswahl');
  }
  function beiAbbruch() { brichZugAb(); }
  function beiZugTaste(e) {
    if (!zug) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); brichZugAb(); }
  }
  function beiPointerAb(e) {
    if (e.button !== 0 || !bearbeitbar()) return;
    var art = LW.werkzeug && LW.werkzeug.art ? LW.werkzeug.art() : 'auswahl';
    if (art !== 'textrahmen' && art !== 'form') return;
    var seiteEl = e.target && e.target.closest ? e.target.closest('.lw-seite[data-seite]') : null;
    if (!seiteEl) return;
    var sid = seiteEl.getAttribute('data-seite'), doc = LW.zustand.doc, seite = LW.seite && LW.seite(sid);
    if (!doc || !seite) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    schliesseFlyout(false);

    var rect = seiteEl.getBoundingClientRect(), px = pxJeMm();
    if (!px) return;
    var tol = 6 / px, raster = rasterZiele(seite, doc);
    var x0 = Math.max(0, Math.min(doc.format.b, e.altKey ? (e.clientX - rect.left) / px : raste((e.clientX - rect.left) / px, raster.x, tol)));
    var y0 = Math.max(0, Math.min(doc.format.h, e.altKey ? (e.clientY - rect.top) / px : raste((e.clientY - rect.top) / px, raster.y, tol)));
    var mass = el('span', { class: 'lw-wl-vorschau-mass', text: '0 × 0 mm' });
    var boxEl = el('div', { class: 'lw-wl-vorschau lw-beigabe', 'aria-hidden': 'true' }, [mass]);
    seiteEl.appendChild(boxEl);

    zug = {
      art: art, seitenId: sid, seiteEl: seiteEl, doc: doc, raster: raster,
      cx0: e.clientX, cy0: e.clientY, x0: x0, y0: y0, x1: x0, y1: y0,
      shift: e.shiftKey, bewegt: false, el: boxEl, mass: mass, box: { x: x0, y: y0, b: 0, h: 0 }
    };
    aktualisiereVorschau(zug);
    document.body.setAttribute('data-lw-zieht', 'zeichnen');
    window.addEventListener('pointermove', beiBewegung, true);
    window.addEventListener('pointerup', beiLos, true);
    window.addEventListener('pointercancel', beiAbbruch, true);
    window.addEventListener('keydown', beiZugTaste, true);
  }
  function beiKlickNachZug(e) {
    var art = LW.werkzeug && LW.werkzeug.art ? LW.werkzeug.art() : 'auswahl';
    if (geradeGezogen || art === 'textrahmen' || art === 'form') {
      if (e.target && e.target.closest && e.target.closest('.lw-seite')) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
  }
  function beiMausAbSperre(e) {
    var art = LW.werkzeug && LW.werkzeug.art ? LW.werkzeug.art() : 'auswahl';
    if (e.button === 0 && (art === 'textrahmen' || art === 'form') && e.target && e.target.closest && e.target.closest('.lw-seite')) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  /* ---------- Anschluss ---------- */
  if (LW.werkzeug) {
    LW.werkzeug._zeigeFlyout = zeigeFlyout;
    LW.werkzeug.schliesseFlyout = function () { schliesseFlyout(false); };
  }
  LW.an('start', function () {
    var fl = document.getElementById('lw-arbeitsflaeche');
    if (fl) {
      fl.addEventListener('pointerdown', beiPointerAb, true);
      fl.addEventListener('mousedown', beiMausAbSperre, true);
      fl.addEventListener('click', beiKlickNachZug, true);
    }
    document.addEventListener('pointerdown', function (e) {
      if (!flyoutEl) return;
      if (flyoutEl.contains(e.target) || (flyoutAnker && flyoutAnker.contains(e.target))) return;
      schliesseFlyout(false);
    }, true);
    window.addEventListener('resize', function () { schliesseFlyout(false); });
    window.addEventListener('blur', function () { schliesseFlyout(false); brichZugAb(); });
  });
  LW.an('ansicht', function () { schliesseFlyout(false); brichZugAb(); });
})();

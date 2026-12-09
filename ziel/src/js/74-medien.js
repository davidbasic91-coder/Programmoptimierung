/* == 74-medien.js: Video und Audio (P14). Besitzer: Paket C (Etappe 5) ==
   Rahmentyp 'medium' nach AUFBAU §17: { medienId, art: 'video' | 'audio', mime, name, posterId, start: 'klick' | 'auto', schleife, stumm, dauer (s), alt }.
   Befehle: medium.einfuegen (Argument { blob, name } oder Dateiwahl), medium.eigenschaften (Dialog).
   Im Editor zeigt der Rahmen das Vorschaubild (Video) oder eine Kachel (Ton) mit Abspiel-Zeichen; in der Vorführung (Ereignis 'schau-folie')
   und im Modus «Lernende» steckt ein echtes <video> oder <audio> mit Bedienelementen darin. Exporte bekommen über O.alsPng das Vorschaubild.
   Nicht gebaut: Kürzen, Ein- und Ausblenden, YouTube (im Artefakt gesperrt, der Dialog verweist auf «Link»). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte, S = LW.schau;
  var Mp = LW.medium = {};
  var NS = 'http://www.w3.org/2000/svg';

  var ENDUNG = { mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };
  var ERLAUBT = { 'video/mp4': 1, 'video/webm': 1, 'audio/mpeg': 1, 'audio/mp4': 1, 'audio/wav': 1, 'audio/webm': 1 };
  var ALIAS = { 'audio/mp3': 'audio/mpeg', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav' };
  var ACCEPT = 'video/mp4,video/webm,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav,.mp4,.webm,.mp3,.m4a,.wav';
  var SATZ_FORMAT = 'Dieses Dateiformat wird nicht unterstützt. Möglich sind MP4, WebM (Video) sowie MP3, M4A und WAV (Ton).';
  var SATZ_ABSPIELEN = 'Diese Datei lässt sich in diesem Browser nicht abspielen. Wähle eine andere Datei oder wandle sie vorher in MP4, WebM, MP3, M4A oder WAV um.';
  var SATZ_YOUTUBE = 'YouTube und andere Web-Videos lassen sich hier nicht einbetten (hier gesperrt). Dafür gibt es «Link»: Wähle ein Objekt und lege einen Link darauf.';

  function istMedium(r) { return !!r && r.typ === 'medium'; }
  function mm1(n) { return Math.round(n * 10) / 10; }
  function dauerText(s) {
    s = Math.max(0, Math.round(+s || 0)); var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r + ' min';
  }
  function groesseText(b) {
    if (!b) return 'unbekannt';
    return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  }
  function artName(r) { return r.art === 'audio' ? 'Ton' : 'Video'; }
  function beschreibung(r) { return artName(r) + ': ' + (r.alt || r.name || 'ohne Namen'); }

  /* ---------- Datei prüfen ---------- */
  function mimeVon(blob, name) {
    var t = String(blob.type || '').toLowerCase().split(';')[0].trim();
    t = ALIAS[t] || t;
    var m = /\.([a-z0-9]+)$/i.exec(name || blob.name || ''), e = m ? ENDUNG[m[1].toLowerCase()] : null;
    if ((!t || t === 'application/octet-stream') && e) t = e;
    if (!ERLAUBT[t]) throw new Error(SATZ_FORMAT);
    return t;
  }
  /* Lädt die Metadaten: Promise<{ art, dauer, b, h }>; lehnt mit klarem Satz ab, wenn der Browser die Datei nicht abspielen kann. */
  function metadaten(url, mime) {
    return new Promise(function (ok, nein) {
      var m = document.createElement(/^video\//.test(mime) ? 'video' : 'audio'), fertig = false, zeit;
      m.preload = 'metadata'; m.muted = true;
      function ende(f, wert) {
        if (fertig) return; fertig = true; clearTimeout(zeit); m.removeAttribute('src'); try { m.load(); } catch (e) { /* egal */ }
        if (f) nein(new Error(SATZ_ABSPIELEN)); else ok(wert);
      }
      function fertigMit() {
        var istVideo = m.videoWidth > 0 && m.videoHeight > 0;
        ende(false, { art: istVideo ? 'video' : 'audio', dauer: isFinite(m.duration) ? Math.round(m.duration * 10) / 10 : 0, b: m.videoWidth || 0, h: m.videoHeight || 0 });
      }
      m.addEventListener('error', function () { ende(true); });
      m.addEventListener('loadedmetadata', function () {
        if (m.duration === Infinity) {   // Aufnahmen ohne Längenangabe: ans Ende springen, dann ist die Dauer bekannt
          m.addEventListener('durationchange', function () { if (isFinite(m.duration)) fertigMit(); });
          try { m.currentTime = 1e7; } catch (e) { fertigMit(); }
          setTimeout(function () { if (!fertig) fertigMit(); }, 1500);
        } else fertigMit();
      });
      zeit = setTimeout(function () { ende(true); }, 10000);
      m.src = url;
    });
  }
  /* Ein Bild aus dem Film (bei etwa 0,5 s) -> Promise<Blob (JPEG) | null> */
  function bildAusFilm(url, dauer) {
    return new Promise(function (ok) {
      var v = document.createElement('video'), fertig = false, zeit;
      v.muted = true; v.preload = 'auto'; v.playsInline = true;
      function ende(blob) { if (fertig) return; fertig = true; clearTimeout(zeit); v.removeAttribute('src'); try { v.load(); } catch (e) { /* egal */ } ok(blob); }
      function zeichne() {
        try {
          var w = v.videoWidth, h = v.videoHeight; if (!w || !h) return ende(null);
          var f = Math.min(1, 640 / w), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * f)); c.height = Math.max(1, Math.round(h * f));
          c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(function (b) { ende(b || null); }, 'image/jpeg', 0.85);
        } catch (e) { ende(null); }
      }
      v.addEventListener('error', function () { ende(null); });
      v.addEventListener('loadeddata', function () {
        var ziel = isFinite(v.duration) && v.duration > 0 ? Math.min(0.5, v.duration / 2) : 0.5;
        if (ziel < 0.05) return zeichne();
        v.addEventListener('seeked', zeichne, { once: true });
        try { v.currentTime = ziel; } catch (e) { zeichne(); }
      });
      zeit = setTimeout(function () { ende(null); }, 10000);
      v.src = url;
    });
  }
  function posterAblegen(blob, name) {
    if (!blob) return Promise.resolve(null);
    return LW.medien.ausBlob(blob, (name || 'Film').replace(/\.[^.]+$/, '') + ' Vorschau.jpg').then(function (m) { return LW.medien.speichere(m); }).then(function (m) { return m.id; });
  }

  /* ---------- Einfügen ---------- */
  function einfuegeDatei(blob, name) {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    name = name || blob.name || 'Medium';
    function fehler(e) { if (e && e.message === SATZ_FORMAT) ui.toast(SATZ_FORMAT, 'fehler'); else if (ui.fehler) ui.fehler('Die Datei liess sich nicht einfügen', e); else ui.toast('Die Datei liess sich nicht einfügen. Versuche es mit einer anderen Datei.', 'fehler'); return false; }
    var mime; try { mime = mimeVon(blob, name); } catch (e) { return Promise.resolve(fehler(e)); }
    if (blob.type !== mime) blob = new Blob([blob], { type: mime });
    var doc = LW.zustand.doc, docId = doc.id, seitenId = LW.zustand.seitenId, url = URL.createObjectURL(blob), info;
    return LW.medien.ausDatei(blob, name).then(function (medium) {
      return metadaten(url, mime).then(function (i) { info = i; return LW.medien.speichere(medium, docId); });
    }).then(function (m) {
      return (info.art === 'video' ? bildAusFilm(url, info.dauer).then(function (b) { return posterAblegen(b, name); }).catch(function () { return null; }) : Promise.resolve(null)).then(function (posterId) {
        var f = LW.zustand.doc.format, b, h;
        if (info.art === 'video') { b = Math.min(f.b * 0.55, 160); h = b * info.h / info.b; if (h > f.h * 0.7) { h = f.h * 0.7; b = h * info.b / info.h; } }
        else { b = Math.min(f.b * 0.6, 90); h = 28; }
        var r = { id: LW.neueId('r'), typ: 'medium', platzhalter: null, rolle: 'frei', bloecke: [], b: mm1(b), h: mm1(h), medienId: m.id, art: info.art, mime: mime, name: name,
          posterId: posterId || undefined, start: 'klick', schleife: false, stumm: false, dauer: info.dauer, alt: '' };
        if (!posterId) delete r.posterId;
        var id = O.einfuegen(r, { titel: info.art === 'video' ? 'Video einfügen' : 'Ton einfügen', seitenId: seitenId });
        if (id) ui.toast((info.art === 'video' ? 'Video' : 'Ton') + ' eingefügt. Doppelklick darauf: Start, Schleife und Alternativtext einstellen.' + (info.art === 'video' && !posterId ? ' Ein Vorschaubild liess sich nicht holen; du kannst eines in den Eigenschaften wählen.' : ''), 'ok');
        return id;
      });
    }).catch(fehler).then(function (r) { URL.revokeObjectURL(url); return r; });
  }
  function dateiWaehlen() {
    var eingabe = document.createElement('input');
    eingabe.type = 'file'; eingabe.accept = ACCEPT; eingabe.setAttribute('data-lw-mediumwahl', '1'); eingabe.style.display = 'none';
    document.body.appendChild(eingabe);
    eingabe.addEventListener('change', function () {
      var f = eingabe.files && eingabe.files[0]; eingabe.remove();
      if (f) einfuegeDatei(f, f.name);
    });
    eingabe.click();
  }
  function einfuegen(arg) {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (arg && arg.blob) return einfuegeDatei(arg.blob, arg.name);
    ui.dialog({ titel: 'Video oder Ton einfügen', breite: 480, klasse: 'lw-medium-dialog', inhalt: el('div', { class: 'lw-feldgruppe' }, [
      el('p', { text: 'Wähle eine Datei von deinem Gerät: MP4 oder WebM für Video, MP3, M4A oder WAV für Ton.' }),
      el('p', { class: 'lw-text-leise', text: 'Videos dürfen bis 20 MB gross sein, Ton bis 4 MB. Die Datei bleibt im Dokument.' }),
      el('p', { class: 'lw-text-leise', 'data-medium-hinweis': 'youtube', text: SATZ_YOUTUBE })
    ]), knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Datei wählen …', art: 'haupt', id: 'wahl', aktion: function () { dateiWaehlen(); return true; } }
    ] });
    return true;
  }

  /* ---------- Vorschaubild laden (für Exporte: male() zeichnet synchron) ---------- */
  var bilder = {};   // posterId -> HTMLImageElement
  function ladePoster(id) {
    if (!id) return Promise.resolve(null);
    if (bilder[id] && bilder[id].complete && bilder[id].naturalWidth) return Promise.resolve(bilder[id]);
    return LW.medien.hole(id).then(function (m) {
      return new Promise(function (ok, nein) {
        var i = new Image(); i.onload = function () { bilder[id] = i; ok(i); }; i.onerror = function () { nein(new Error('Vorschaubild nicht lesbar.')); }; i.src = m.dataUrl;
      });
    });
  }
  Mp.ladePoster = ladePoster;

  /* ---------- Anzeige im Editor ---------- */
  function lautsprecher() {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'lw-medium-laut'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
    return s;
  }
  function abspielZeichen() {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('class', 'lw-medium-zeichen'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<circle cx="24" cy="24" r="23" fill="rgba(0,0,0,0.58)" stroke="#fff" stroke-width="2"/><path d="M19 14l15 10-15 10z" fill="#fff"/>';
    return s;
  }
  function kachel(r) {
    return el('div', { class: 'lw-medium-kachel' }, [lautsprecher(), el('span', { class: 'lw-medium-name', text: r.name || 'Ton' })]);
  }
  function zeichne(r) {
    var h = el('div', { class: 'lw-medium lw-medium--' + (r.art === 'audio' ? 'audio' : 'video'), role: 'img', 'aria-label': beschreibung(r), 'data-medium-art': r.art === 'audio' ? 'audio' : 'video' });
    if (r.art === 'audio') h.appendChild(kachel(r));
    else if (r.posterId) {
      var img = el('img', { class: 'lw-medium-poster', alt: '', draggable: 'false' });
      LW.medien.hole(r.posterId).then(function (m) { img.src = m.dataUrl; }, function () { h.classList.add('lw-medium--ohnebild'); });
      ladePoster(r.posterId).catch(function () {});
      h.appendChild(img);
    } else h.classList.add('lw-medium--ohnebild');
    h.appendChild(abspielZeichen());
    return h;
  }

  /* ---------- Bild für Exporte ---------- */
  function rundRechteck(c, x, y, b, h, rad) {
    c.beginPath(); c.moveTo(x + rad, y); c.arcTo(x + b, y, x + b, y + h, rad); c.arcTo(x + b, y + h, x, y + h, rad); c.arcTo(x, y + h, x, y, rad); c.arcTo(x, y, x + b, y, rad); c.closePath();
  }
  function zeichenAufLeinwand(c, cx, cy, d) {
    c.save(); c.fillStyle = 'rgba(0,0,0,0.58)'; c.strokeStyle = '#fff'; c.lineWidth = d * 0.05;
    c.beginPath(); c.arc(cx, cy, d / 2, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - d * 0.13, cy - d * 0.26); c.lineTo(cx + d * 0.27, cy); c.lineTo(cx - d * 0.13, cy + d * 0.26); c.closePath(); c.fill(); c.restore();
  }
  function male(r, doc, c, b, h) {
    var bild = r.posterId && r.art !== 'audio' ? bilder[r.posterId] : null;
    if (r.art === 'audio') {
      c.fillStyle = '#EDEBE8'; c.fillRect(0, 0, b, h);
      var u = Math.min(h * 0.46, b * 0.2), x0 = b * 0.06, y0 = (h - u) / 2;
      c.save(); c.fillStyle = '#3A3733'; c.strokeStyle = '#3A3733'; c.lineWidth = u * 0.075; c.lineCap = 'round';
      c.translate(x0, y0); c.scale(u / 24, u / 24);
      c.beginPath(); c.moveTo(3, 9); c.lineTo(7, 9); c.lineTo(12, 5); c.lineTo(12, 19); c.lineTo(7, 15); c.lineTo(3, 15); c.closePath(); c.fill();
      c.lineWidth = 1.8; c.beginPath(); c.arc(11, 12, 5.5, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(11, 12, 9.5, -0.9, 0.9); c.stroke(); c.restore();
      var tx = x0 + u * 1.35, rest = b - tx - b * 0.2;
      c.fillStyle = '#3A3733'; c.textBaseline = 'middle'; c.font = Math.min(h * 0.17, 5) + 'px Inter, sans-serif';
      var t = String(r.name || 'Ton');
      while (t.length > 1 && c.measureText(t).width > rest) t = t.slice(0, -2) + '…';
      c.fillText(t, tx, h / 2);
      zeichenAufLeinwand(c, b - b * 0.1, h / 2, Math.min(h * 0.5, b * 0.14));
      return;
    }
    c.fillStyle = '#1F1F1F'; c.fillRect(0, 0, b, h);
    if (bild) {
      var f = Math.max(b / bild.naturalWidth, h / bild.naturalHeight), w = bild.naturalWidth * f, hh = bild.naturalHeight * f;
      c.drawImage(bild, (b - w) / 2, (h - hh) / 2, w, hh);
    }
    zeichenAufLeinwand(c, b / 2, h / 2, Math.min(b, h) * 0.34);
  }
  /* O.alsPng zeichnet synchron: das Vorschaubild muss vorher geladen sein, darum wird der Aufruf für 'medium' vorbereitet. */
  var alsPngAlt = O.alsPng;
  O.alsPng = function (r) {
    if (istMedium(r) && r.posterId) { var a = arguments, selbst = this; return ladePoster(r.posterId).catch(function () { return null; }).then(function () { return alsPngAlt.apply(selbst, a); }); }
    return alsPngAlt.apply(this, arguments);
  };

  LW.rahmentyp('medium', {
    name: 'Video oder Ton', verhaeltnis: true, minB: 20, minH: 12,
    zeichne: zeichne,
    text: function (r) { return [r.name, r.alt].filter(Boolean).join(' – '); },
    male: male
  });

  /* ---------- Spieler (Vorführung, Modus «Lernende», Probehören) ---------- */
  var aktiv = [];   // { m: <video|audio>, id, huelle }
  function aufraeumen(behalte) {
    aktiv = aktiv.filter(function (a) {
      var drin = a.m.isConnected && (!behalte || behalte.contains(a.m));
      if (!drin) { try { a.m.pause(); } catch (e) { /* egal */ } a.m.removeAttribute('src'); try { a.m.load(); } catch (e2) { /* egal */ } }
      return drin;
    });
  }
  function baueSpieler(rEl, r, opt) {
    opt = opt || {};
    var audio = r.art === 'audio';
    var m = el(audio ? 'audio' : 'video', { controls: true, preload: 'metadata', 'aria-label': (audio ? 'Ton' : 'Video') + ' abspielen: ' + (r.alt || r.name || ''), class: 'lw-medium-spieler-el' });
    m.loop = !!r.schleife; m.muted = !!r.stumm; m.playsInline = true;
    if (!audio && r.posterId) LW.medien.hole(r.posterId).then(function (p) { m.poster = p.dataUrl; }, function () { /* ohne Bild */ });
    var huelle = el('div', { class: 'lw-medium-spieler lw-medium--' + (audio ? 'audio' : 'video'), 'data-schau-eigen': '', 'data-medium-id': r.id, 'data-medium-art': audio ? 'audio' : 'video' }, audio ? [kachel(r), m] : [m]);
    rEl.textContent = ''; rEl.appendChild(huelle);
    var a = { m: m, id: r.id, huelle: huelle }; aktiv.push(a);
    LW.medien.url(r.medienId).then(function (u) {
      if (!m.isConnected) return;
      m.src = u;
      if (opt.abspielen) { var p = m.play(); if (p && p.catch) p.catch(function () { /* der Browser sperrt das Abspielen: das Medium bleibt mit Abspiel-Knopf stehen */ }); }
    }, function () { huelle.setAttribute('data-fehlt', 'true'); huelle.appendChild(el('p', { class: 'lw-medium-fehlt', text: 'Diese Datei fehlt in der Ablage.' })); });
    return a;
  }
  function seitenMedien(folieEl, doc) {
    Array.prototype.forEach.call(folieEl.querySelectorAll('.lw-objekt[data-typ="medium"]'), function (rEl) {
      if (rEl.querySelector('.lw-medium-spieler')) return;
      var f = O.finde(rEl.getAttribute('data-rahmen'), doc); if (!f || !istMedium(f.rahmen)) return;
      baueSpieler(rEl, f.rahmen, { abspielen: f.rahmen.start === 'auto' });
    });
  }
  LW.an('schau-folie', function (st) {
    if (!st || !st.el) return;
    aufraeumen(st.el);
    seitenMedien(st.el, S.doc() || LW.zustand.doc);
  });
  LW.an('schau-ende', function () { aufraeumen(null); });
  LW.an('modus', function () { aufraeumen(null); });
  S.tasten(function (e, z) {
    if ((e.key !== 'k' && e.key !== 'K') || e.metaKey || e.ctrlKey || e.altKey) return false;
    aufraeumen(S.folieEl()); var a = aktiv[0]; if (!a) return false;
    if (a.m.paused) { var p = a.m.play(); if (p && p.catch) p.catch(function () { /* gesperrt */ }); } else a.m.pause();
    return true;
  });
  document.addEventListener('click', function (e) {   // Modus «Lernende» im Editor: Klick auf das Medium spielt es
    if (LW.zustand.modus !== 'lernende' || (S.laeuft && S.laeuft())) return;
    var t = e.target && e.target.closest && e.target.closest('#lw-seiten .lw-objekt[data-typ="medium"]');
    if (!t || t.querySelector('.lw-medium-spieler')) return;
    var f = O.finde(t.getAttribute('data-rahmen')); if (!f || !istMedium(f.rahmen)) return;
    aufraeumen(null); baueSpieler(t, f.rahmen, { abspielen: true });
  }, true);
  Mp.spieler = function () { aufraeumen(); return aktiv.filter(function (a) { return a.m.isConnected; }).map(function (a) { return { id: a.id, paused: a.m.paused, loop: a.m.loop, muted: a.m.muted, src: !!a.m.src, controls: a.m.controls, art: a.m.tagName.toLowerCase() }; }); };
  Mp.laufend = function () { return aktiv.filter(function (a) { return !a.m.paused; }).length; };

  /* ---------- Eigenschaften ---------- */
  function mediumInfo(r) {
    return LW.medien.hole(r.medienId).then(function (m) { return m.groesse || (m.b64 != null ? Math.floor(m.b64.length * 3 / 4) : 0); }, function () { return 0; });
  }
  function eigenschaften() {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var r0 = O.gewaehlteRahmen().filter(istMedium)[0];
    if (!r0) { ui.toast('Wähle zuerst ein Video oder einen Ton: Klicke es an.', 'hinweis'); return false; }
    var id = r0.id, neu = { posterId: r0.posterId }, probe = null, arbeitet = false;
    var radios = ['klick', 'auto'].map(function (w) {
      var i = el('input', { type: 'radio', name: 'lw-medium-start', value: w, class: 'lw-schalter' }); i.checked = (r0.start === 'auto' ? 'auto' : 'klick') === w; return i;
    });
    var schleife = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'schleife' }); schleife.checked = !!r0.schleife;
    var stumm = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'stumm' }); stumm.checked = !!r0.stumm;
    var alt = el('input', { type: 'text', class: 'lw-eingabe', 'data-feld': 'alt', maxlength: '300', placeholder: 'Was ist zu sehen oder zu hören?' }); alt.value = r0.alt || '';
    var vorschau = el('img', { class: 'lw-medium-dlg-bild', alt: 'Vorschaubild', hidden: !r0.posterId });
    function zeigePoster(pid) {
      if (!pid) { vorschau.hidden = true; vorschau.removeAttribute('src'); return; }
      LW.medien.hole(pid).then(function (m) { vorschau.src = m.dataUrl; vorschau.hidden = false; });
    }
    zeigePoster(r0.posterId);
    var status = el('p', { class: 'lw-text-leise', role: 'status', 'aria-live': 'polite' });
    function setzeStatus(t) { status.textContent = t || ''; }
    var knopfErsetzen = ui.knopf('Vorschaubild ersetzen …', 'ghost', function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/gif,image/webp'; i.style.display = 'none'; i.setAttribute('data-lw-vorschauwahl', '1'); document.body.appendChild(i);
      i.addEventListener('change', function () {
        var f = i.files && i.files[0]; i.remove(); if (!f) return;
        setzeStatus('Bild wird gelesen …');
        LW.medien.ausBlob(f, f.name).then(function (m) { return LW.medien.speichere(m); }).then(function (m) { neu.posterId = m.id; zeigePoster(m.id); setzeStatus('Eigenes Vorschaubild gewählt. Es gilt, sobald du übernimmst.'); },
          function (e) { setzeStatus(LW.fehlerText ? LW.fehlerText(e, 'Das Bild lässt sich nicht lesen') : 'Das Bild lässt sich nicht lesen. Versuche es mit einem anderen Bild.'); });
      });
      i.click();
    });
    knopfErsetzen.setAttribute('data-aktion', 'ersetzen');
    var knopfHolen = ui.knopf('Aus dem Film neu holen', 'ghost', function () {
      if (arbeitet) return; arbeitet = true; setzeStatus('Bild wird aus dem Film geholt …');
      LW.medien.url(r0.medienId).then(function (u) { return bildAusFilm(u, r0.dauer); }).then(function (b) {
        if (!b) throw new Error('Aus diesem Film liess sich kein Bild holen.');
        return posterAblegen(b, r0.name);
      }).then(function (pid) { neu.posterId = pid; zeigePoster(pid); setzeStatus('Neues Vorschaubild aus dem Film geholt. Es gilt, sobald du übernimmst.'); },
        function (e) { setzeStatus(LW.fehlerText ? LW.fehlerText(e, 'Aus diesem Film liess sich kein Bild holen') : 'Aus diesem Film liess sich kein Bild holen. Wähle ein eigenes Bild.'); }).then(function () { arbeitet = false; });
    });
    knopfHolen.setAttribute('data-aktion', 'holen'); if (r0.art === 'audio') knopfHolen.hidden = true;
    var probeFlaeche = el('div', { class: 'lw-medium-dlg-probe' });
    var knopfProbe = ui.knopf('Abspielen', 'ghost', function () {
      if (probe) { stoppeProbe(); return; }
      var m = el(r0.art === 'audio' ? 'audio' : 'video', { controls: true, 'aria-label': (r0.art === 'audio' ? 'Ton' : 'Video') + ' zum Probehören: ' + (r0.name || ''), class: 'lw-medium-dlg-spieler' });
      m.muted = false; m.loop = false; probe = m; probeFlaeche.appendChild(m); knopfProbe.lastChild.textContent = 'Anhalten';
      LW.medien.url(r0.medienId).then(function (u) { m.src = u; var p = m.play(); if (p && p.catch) p.catch(function () { setzeStatus('Der Browser hat das Abspielen gesperrt. Drücke den Abspiel-Knopf im Spieler.'); }); },
        function () { setzeStatus('Diese Datei fehlt in der Ablage.'); });
    });
    knopfProbe.setAttribute('data-aktion', 'abspielen');
    function stoppeProbe() { if (!probe) return; try { probe.pause(); } catch (e) { /* egal */ } probe.removeAttribute('src'); probe.remove(); probe = null; if (knopfProbe.lastChild) knopfProbe.lastChild.textContent = 'Abspielen'; }
    var infoGroesse = el('dd', { text: '…' });
    mediumInfo(r0).then(function (b) { infoGroesse.textContent = groesseText(b); });
    var infos = el('dl', { class: 'lw-medium-infos' }, [
      el('dt', { text: 'Datei' }), el('dd', { text: r0.name || 'ohne Namen' }),
      el('dt', { text: 'Art' }), el('dd', { text: (r0.art === 'audio' ? 'Ton' : 'Video') + (r0.mime ? ' (' + r0.mime + ')' : '') }),
      el('dt', { text: 'Dauer' }), el('dd', { text: r0.dauer ? dauerText(r0.dauer) : 'unbekannt' }),
      el('dt', { text: 'Grösse' }), infoGroesse]);
    var inhalt = el('div', { class: 'lw-feldgruppe lw-medium-dialog' }, [
      el('fieldset', { class: 'lw-feld lw-medium-start' }, [el('legend', { text: 'Start' }),
        el('label', { class: 'lw-schalter-zeile' }, [radios[0], 'beim Klick']),
        el('label', { class: 'lw-schalter-zeile' }, [radios[1], 'automatisch, wenn die Folie erscheint'])]),
      el('label', { class: 'lw-schalter-zeile' }, [schleife, 'Schleife (beginnt von vorn, wenn es zu Ende ist)']),
      el('label', { class: 'lw-schalter-zeile' }, [stumm, 'stumm']),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Alternativtext (beschreibt das Medium für Bildschirmleser)' }), alt]),
      el('div', { class: 'lw-feld' }, [el('span', { text: 'Vorschaubild' }), vorschau, el('div', { class: 'lw-feld-reihe lw-medium-dlg-knoepfe' }, [knopfErsetzen, knopfHolen])]),
      el('div', { class: 'lw-feld' }, [el('span', { text: 'Probehören' }), el('div', { class: 'lw-medium-dlg-knoepfe' }, knopfProbe), probeFlaeche]),
      infos, status
    ]);
    ui.dialog({ titel: r0.art === 'audio' ? 'Ton bearbeiten' : 'Video bearbeiten', breite: 520, klasse: 'lw-dialog--medium', eingabe: true, inhalt: inhalt, beimSchliessen: stoppeProbe, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () {
        var start = radios[1].checked ? 'auto' : 'klick', a = alt.value.trim().slice(0, 300);
        var aend = start !== (r0.start === 'auto' ? 'auto' : 'klick') || schleife.checked !== !!r0.schleife || stumm.checked !== !!r0.stumm || a !== (r0.alt || '') || neu.posterId !== r0.posterId;
        if (!aend) return true;
        O.aendere('Medium ändern', function (rl) {
          rl.forEach(function (r) {
            if (r.id !== id || !istMedium(r)) return;
            r.start = start; r.schleife = schleife.checked; r.stumm = stumm.checked; r.alt = a;
            if (neu.posterId) r.posterId = neu.posterId; else delete r.posterId;
          });
        }, [id]);
        return true;
      } }
    ] });
    return true;
  }

  /* ---------- Befehle und Anschluss ---------- */
  function aktivEinfuegen() { return O.grund(); }
  function aktivEigenschaften() {
    var g = O.grund(); if (g !== true) return g;
    return O.gewaehlteRahmen().some(istMedium) ? true : 'Wähle zuerst ein Video oder einen Ton: Klicke es an.';
  }
  LW.befehl('medium.einfuegen', { titel: 'Video oder Ton einfügen', funktion: 'P14', aktiv: aktivEinfuegen, ausfuehren: einfuegen });
  LW.befehl('medium.eigenschaften', { titel: 'Video oder Ton bearbeiten (Start, Schleife, Vorschaubild)', aktiv: aktivEigenschaften, ausfuehren: eigenschaften });
  LW.an('objekt-doppelklick', function (e) {
    if (!e || e.typ !== 'medium' || LW.zustand.modus !== 'bearbeiten') return;
    if (O.gewaehlt().indexOf(e.rahmenId) < 0) O.waehle([e.rahmenId]);
    LW.fuehreAus('medium.eigenschaften');
  });
  O.kontext(function (liste) {
    return liste.some(istMedium) ? [{ text: 'Video oder Ton bearbeiten …', aktion: function () { LW.fuehreAus('medium.eigenschaften'); } }] : [];
  });
  Mp.ACCEPT = ACCEPT; Mp.einfuegeDatei = einfuegeDatei; Mp.bildAusFilm = bildAusFilm;
  LW.funktionEcht('P14', 'medium.einfuegen');
})();

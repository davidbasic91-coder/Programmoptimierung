/* == 46-import-pptx.js: PowerPoint-Datei (.pptx) als NEUE Präsentation übernehmen, mit ehrlichem Bericht. Paket «PowerPoint übernehmen» == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var P = LW.pptxImport = {};
  var MAX_BYTES = 40 * 1024 * 1024;
  var MAX_ENTPACKT = 600 * 1024 * 1024;   // Schutz vor «Zip-Bomben»
  var PT_MM = 25.4 / 72;
  var laeuft = false;

  function mm(pt) { return Math.round((+pt || 0) * PT_MM * 100) / 100; }
  function klar(text) { var e = new Error(text); e.klar = true; return e; }
  function nachDatei(name) { return String(name || 'Präsentation').replace(/\.(pptx|pptm|potx|ppsx|ppt)$/i, '').trim() || 'Präsentation'; }

  /* ---------- Datei prüfen ---------- */
  function pruefeBytes(u8) {
    if (!u8 || !u8.length) throw klar('Die Datei ist leer.');
    if (u8.length > MAX_BYTES) throw klar('Die Datei ist zu gross (über 40 MB).');
    if (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0) {
      throw klar('Das ist eine alte Office-Datei (zum Beispiel .ppt von PowerPoint 97 bis 2003). Öffne sie in PowerPoint und speichere sie als «PowerPoint-Präsentation (.pptx)». Dann kannst du sie hier übernehmen.');
    }
    if (!(u8[0] === 0x50 && u8[1] === 0x4B)) throw klar('Das ist keine PowerPoint-Datei im Format .pptx.');
  }
  function ladeBibliotheken() {
    return LW.ladeSkript('lib/jszip.min.js').then(function () { return LW.ladeSkript('lib/pptxtojson.umd.js'); }).then(function () {
      if (!window.JSZip || !window.pptxtojson) throw klar('Die Bibliothek zum Lesen von PowerPoint-Dateien liess sich nicht laden.');
    });
  }
  function oeffneZip(u8) {
    return window.JSZip.loadAsync(u8).then(function (zip) {
      var summe = 0;
      Object.keys(zip.files).forEach(function (n) { var d = zip.files[n]._data; if (d && d.uncompressedSize) summe += d.uncompressedSize; });
      if (summe > MAX_ENTPACKT) throw klar('Die Datei ist entpackt viel zu gross und wird deshalb nicht gelesen.');
      if (zip.file('word/document.xml')) throw klar('Das ist eine Word-Datei, keine PowerPoint-Datei. Dafür gibt es «Word-Datei übernehmen».');
      if (zip.file('xl/workbook.xml')) throw klar('Das ist eine Excel-Datei, keine PowerPoint-Datei.');
      if (!zip.file('ppt/presentation.xml')) throw klar('Das ist keine PowerPoint-Datei (die Folien fehlen). Wurde die Datei nur umbenannt?');
      return zip;
    }, function () { throw klar('Die Datei ist beschädigt: Sie lässt sich nicht öffnen.'); });
  }

  /* ---------- XML der Folien: Platzhalter, Alternativtexte, Animationen (liefert pptxtojson nicht) ---------- */
  function xmlAus(text) {
    var d = new DOMParser().parseFromString(text, 'application/xml');
    if (d.getElementsByTagName('parsererror').length) return null;
    return d;
  }
  function alle(knoten, name) { return Array.prototype.slice.call(knoten.getElementsByTagNameNS('*', name)); }
  function kind(knoten, name) {
    for (var i = 0; i < knoten.childNodes.length; i++) if (knoten.childNodes[i].localName === name) return knoten.childNodes[i];
    return null;
  }
  function folienPfade(zip) {
    return Promise.all([zip.file('ppt/presentation.xml').async('string'), zip.file('ppt/_rels/presentation.xml.rels') ? zip.file('ppt/_rels/presentation.xml.rels').async('string') : Promise.resolve('')]).then(function (t) {
      var pres = xmlAus(t[0]), rels = t[1] ? xmlAus(t[1]) : null;
      if (!pres || !rels) return [];
      var ziel = {};
      alle(rels, 'Relationship').forEach(function (r) { ziel[r.getAttribute('Id')] = r.getAttribute('Target'); });
      var pfade = [];
      alle(pres, 'sldId').forEach(function (s) {
        var id = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
        var t2 = ziel[id]; if (!t2) return;
        pfade.push(t2.charAt(0) === '/' ? t2.slice(1) : 'ppt/' + t2.replace(/^\.\//, ''));
      });
      return pfade;
    });
  }
  /* Textanpassung je Form aus dem XML der Folie (pptxtojson liefert sie nicht): <a:normAutofit> im bodyPr = «Text verkleinern» ('text', der Faktor fontScale wird
     im Lernwerkzeug selbst gemessen), <a:spAutoFit> = «Form an Text» ('form'), noAutofit oder nichts = keine Angabe. Ergebnis: { formId: 'text' | 'form' }.
     Ein bodyPr ohne Angabe erbt in PowerPoint vom Layout und Master; diese Vererbung wird nicht gelesen. */
  function autofitAusXml(text) {
    var aus = {}, re = /<p:sp\b[^>]*>[\s\S]*?<\/p:sp>/g, x;
    while ((x = re.exec(String(text || '')))) {
      var id = /<p:cNvPr\b[^>]*?\bid="(\d+)"/.exec(x[0]), bp = /<a:bodyPr\b[^>]*?(?:\/>|>([\s\S]*?)<\/a:bodyPr>)/.exec(x[0]);
      if (!id || !bp || !bp[1]) continue;
      if (/<a:normAutofit\b/.test(bp[1])) aus[id[1]] = 'text';
      else if (/<a:spAutoFit\b/.test(bp[1])) aus[id[1]] = 'form';
    }
    return aus;
  }
  /* Füllung und Kontur eines Textrahmens aus dem Element von pptxtojson (fill, borderColor, borderWidth in pt, borderType) -> rahmen.stil oder null.
     Nur einfarbige Füllung und sichtbare Kontur; Verläufe, Bildfüllungen und Deckkraft fallen weg. */
  function stilAus(e) {
    if (!e || typeof e !== 'object') return null;
    var st = {}, f = e.fill, hex = function (v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null; };
    if (f && f.type === 'color' && hex(f.value)) st.fuellung = hex(f.value);
    var bw = +e.borderWidth, bc = hex(e.borderColor);
    if (bw > 0 && bc) st.kontur = { farbe: bc, breite: Math.round(bw * 100) / 100, art: e.borderType === 'dotted' ? 'gepunktet' : /dash/i.test(String(e.borderType || '')) ? 'gestrichelt' : 'voll' };
    return Object.keys(st).length ? st : null;
  }
  P._autofitAusXml = autofitAusXml; P._stilAus = stilAus;
  function folienInfo(zip, pfad) {
    var info = { ph: {}, alt: {}, zuschnitt: {}, autofit: {}, uebergang: false, animation: false, ausgeblendet: false, hintergrund: false, verknuepft: 0 };
    var f = pfad ? zip.file(pfad) : null;
    if (!f) return Promise.resolve(info);
    return f.async('string').then(function (text) {
      var d = xmlAus(text); if (!d) return info;
      var wurzel = d.documentElement;
      info.autofit = autofitAusXml(text);
      info.ausgeblendet = wurzel.getAttribute('show') === '0';
      info.uebergang = alle(d, 'transition').length > 0;
      info.animation = alle(d, 'timing').length > 0;
      alle(d, 'blip').forEach(function (bl) { // Bild nur verknüpft (r:link), nicht in der Datei
        var ein = false, link = false;
        Array.prototype.forEach.call(bl.attributes, function (at) { if (at.localName === 'embed' && at.value) ein = true; if (at.localName === 'link' && at.value) link = true; });
        if (link && !ein) info.verknuepft++;
      });
      var csld = kind(wurzel, 'cSld');
      info.hintergrund = !!(csld && kind(csld, 'bg'));
      alle(d, 'cNvPr').forEach(function (c) {
        var id = c.getAttribute('id'), eltern = c.parentNode;
        var alt = c.getAttribute('descr') || '';
        if (alt) info.alt[id] = alt;
        var ph = eltern ? alle(eltern, 'ph')[0] : null;
        if (ph) info.ph[id] = ph.getAttribute('type') || 'obj';
        if (eltern && eltern.localName === 'nvPicPr') {
          var pic = eltern.parentNode, sr = pic ? alle(pic, 'srcRect')[0] : null;
          if (sr && ['l', 't', 'r', 'b'].some(function (k) { return +sr.getAttribute(k) > 0; })) info.zuschnitt[id] = true;
        }
      });
      return info;
    });
  }

  /* ---------- Text: fremdes HTML nur in einem toten Dokument zerlegen ---------- */
  function totesDok(html) { return new DOMParser().parseFromString('<!DOCTYPE html><body>' + String(html || '') + '</body>', 'text/html').body; }
  function inline(knoten, opt) {
    var s = '';
    Array.prototype.forEach.call(knoten.childNodes, function (k) {
      if (k.nodeType === 3) { s += LW.esc(k.nodeValue).replace(/[\r\n]+/g, '<br>'); return; }
      if (k.nodeType !== 1) return;
      var n = k.nodeName;
      if (n === 'BR') { s += '<br>'; return; }
      var inn = inline(k, opt);
      if (!inn) return;
      var st = (k.getAttribute('style') || '').toLowerCase();
      if (n === 'A') {
        var h = k.getAttribute('href') || '';
        if (/^(https?:|mailto:)/i.test(h)) inn = '<a href="' + LW.esc(h) + '">' + inn + '</a>';
      }
      if ((n === 'B' || n === 'STRONG' || /font-weight:\s*(bold|[6-9]00)/.test(st)) && !opt.ohneFett) inn = '<b>' + inn + '</b>';
      if (n === 'I' || n === 'EM' || /font-style:\s*(italic|oblique)/.test(st)) inn = '<i>' + inn + '</i>';
      if (n === 'U' || /text-decoration[a-z-]*:[^;]*underline/.test(st)) inn = '<u>' + inn + '</u>';
      if (n === 'S' || /text-decoration[a-z-]*:[^;]*line-through/.test(st)) inn = '<s>' + inn + '</s>';
      if (/vertical-align:\s*(super|[1-9][0-9]*%)/.test(st)) inn = '<sup>' + inn + '</sup>';
      else if (/vertical-align:\s*(sub|-[0-9]+%)/.test(st)) inn = '<sub>' + inn + '</sub>';
      s += inn;
    });
    return s;
  }
  function leer(html) { return !LW.textAus(html).replace(/[\s ​]+/g, ''); }
  /* Text eines pptxtojson-Elements -> Blöcke (Absätze, Listen mit Ebenen) */
  function bloeckeAus(html, vorlage, opt) {
    var out = [];
    function absatz(p, liste) {
      var h = LW.saeubern(inline(p, opt));
      if (leer(h)) return;
      var b = LW.neuerBlock(vorlage, h);
      if (liste) b.liste = liste;
      out.push(b);
    }
    function gehe(knoten, liste) {
      Array.prototype.forEach.call(knoten.childNodes, function (k) {
        if (k.nodeType === 3) { if (k.nodeValue.trim()) { var d = document.createElement('p'); d.textContent = k.nodeValue; absatz(d, liste); } return; }
        if (k.nodeType !== 1) return;
        var n = k.nodeName;
        if (n === 'UL' || n === 'OL') {
          var ohne = /list-style-type:\s*none/i.test(k.getAttribute('style') || '');
          Array.prototype.forEach.call(k.children, function (li) {
            if (li.nodeName !== 'LI') return;
            var ebene = Math.max(0, Math.min(3, parseInt(li.getAttribute('data-pptx-level'), 10) || 0));
            gehe(li, ohne ? null : { art: n === 'OL' ? 'nummer' : 'punkt', ebene: ebene });
          });
        } else if (n === 'P') absatz(k, liste);
        else if (n === 'BR') { /* Leerzeile ignorieren */ }
        else gehe(k, liste);
      });
    }
    gehe(totesDok(html), null);
    return out;
  }
  function textZelle(html) {
    var teile = [];
    Array.prototype.forEach.call(totesDok(html).querySelectorAll('p'), function (p) { teile.push(inline(p, {})); });
    if (!teile.length) teile.push(inline(totesDok(html), {}));
    var h = LW.saeubern(teile.filter(function (t) { return !leer(t); }).join('<br>'));
    return h;
  }
  function textVonNotiz(html) {
    if (!html || !String(html).trim()) return '';
    var w = totesDok(html), ps = w.querySelectorAll('p'), z = [];
    if (ps.length) Array.prototype.forEach.call(ps, function (p) { z.push(p.textContent); });
    else z.push(w.textContent);
    return z.join('\n').replace(/ /g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- Elemente einer Folie sammeln (Gruppen: Lage in Seitenkoordinaten, gemeinsame Gruppen-Id) ---------- */
  var TYP_NAMEN = { chart: 'Diagramm', diagram: 'SmartArt-Grafik', video: 'Video', audio: 'Audio', math: 'Formel' };
  /* pptxtojson liefert die Kinder einer Gruppe schon im Raum der Gruppe, auf deren Grösse umgerechnet (chOff/chExt gegen off/ext erledigt die Bibliothek),
     und gibt der Gruppe rotate, isFlipH, isFlipV mit. Hier wird die Gruppe in die Kinder eingerechnet: erst spiegeln, dann drehen, um die Gruppenmitte.
     kette: umgebende Gruppen, innerste zuerst. Ergebnis: Mitte, Drehung (Grad), Spiegel des Elements in Seitenkoordinaten (pt). */
  function lageInSeite(e, kette) {
    var cx = (+e.left || 0) + (+e.width || 0) / 2, cy = (+e.top || 0) + (+e.height || 0) / 2;
    var rot = +e.rotate || 0, fh = !!e.isFlipH, fv = !!e.isFlipV;
    kette.forEach(function (g) {
      var gx = (+g.left || 0), gy = (+g.top || 0), mx = gx + (+g.width || 0) / 2, my = gy + (+g.height || 0) / 2;
      var dx = cx + gx - mx, dy = cy + gy - my, w = (+g.rotate || 0) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
      if (g.isFlipH) dx = -dx;
      if (g.isFlipV) dy = -dy;
      cx = mx + dx * c - dy * s; cy = my + dx * s + dy * c;
      rot = (+g.rotate || 0) + (!g.isFlipH !== !g.isFlipV ? -rot : rot);   // S·R(d) = R(−d)·S
      if (g.isFlipH) fh = !fh;
      if (g.isFlipV) fv = !fv;
    });
    rot = ((rot % 360) + 360) % 360;
    return { cx: cx, cy: cy, rot: rot < 0.01 || rot > 359.99 ? 0 : rot, fh: fh, fv: fv };
  }
  /* aus.alle: je Blatt { e, x, y, b, h (pt, linke obere Ecke vor dem Drehen), rot, fh, fv, gruppe (Schlüssel der unmittelbaren Gruppe oder ''), order }.
     aus.gk: je Gruppen-Schlüssel { eltern (Schlüssel der Gruppe darüber oder ''), rot (Drehung der Gruppe auf der Seite, Grad, alle äusseren Gruppen eingerechnet) }. */
  function sammle(liste, aus, kette, eltern) {
    kette = kette || [];
    (liste || []).forEach(function (e) {
      if (!e) return;
      if (e.type === 'group') {
        aus.gruppen += 1;
        var key = 'g' + aus.gruppen;
        if (!aus.gk) aus.gk = {};
        aus.gk[key] = { eltern: eltern || '', rot: lageInSeite(e, kette).rot };
        sammle(e.elements, aus, [e].concat(kette), key);
        return;
      }
      var l = lageInSeite(e, kette), b = +e.width || 0, h = +e.height || 0;
      aus.alle.push({ e: e, x: l.cx - b / 2, y: l.cy - h / 2, b: b, h: h, rot: l.rot, fh: l.fh, fv: l.fv, gruppe: eltern || '', order: typeof e.order === 'number' ? e.order : 1e9 + aus.alle.length });
    });
  }
  /* Gruppen-Id nur dort, wo mindestens zwei Rahmen übrig bleiben (auch über innere Gruppen gezählt); eine innere Gruppe mit nur einem Rahmen löst sich auf,
     der Rahmen hängt dann an der nächsten echten Gruppe darüber. eintraege: [{ r: rahmen, g: Schlüssel }], gk: aus.gk.
     Ergebnis: seite.gruppen ({ id: { id, eltern, drehung, spiegelH, spiegelV } }) oder null, wenn weder verschachtelt noch gedreht (dann genügt rahmen.gruppe). */
  function gruppeVergeben(eintraege, neueId, gk) {
    var zahl = {}, ids = {}, echte = [], g, dreht = false, schachtel = false;
    function oben(k) { return gk && gk[k] ? gk[k].eltern : ''; }
    function echt(k) { var n = 0; while (k && !(zahl[k] >= 2) && n++ < 100) k = oben(k); return k; }
    eintraege.forEach(function (x) { var k = x.g, n = 0; while (k && n++ < 100) { zahl[k] = (zahl[k] || 0) + 1; k = oben(k); } });
    function idVon(k) { if (!ids[k]) { ids[k] = neueId(); echte.push(k); } return ids[k]; }
    eintraege.forEach(function (x) { var k = echt(x.g); if (k) x.r.gruppe = idVon(k); });
    for (var i = 0; i < echte.length; i++) { var h = echt(oben(echte[i])); if (h) idVon(h); }   // äussere Gruppen ohne eigenen unmittelbaren Rahmen
    var aus = {};
    echte.forEach(function (k) {
      var e = echt(oben(k)), rot = gk && gk[k] ? Math.round((+gk[k].rot || 0) * 100) / 100 : 0;
      if (e) schachtel = true;
      if (rot) dreht = true;
      aus[ids[k]] = { id: ids[k], eltern: e ? ids[e] : null, drehung: rot, spiegelH: false, spiegelV: false };
    });
    return (schachtel || dreht) ? aus : null;
  }
  P._sammle = sammle; P._gruppeVergeben = gruppeVergeben;
  function medium(zip, e, cache, docId) {
    var url = typeof e.base64 === 'string' && /^data:/.test(e.base64) ? e.base64 : '';
    var ref = e.ref || '';
    var name = ref.split('/').pop() || 'bild';
    var schluessel = ref || url.slice(0, 80);
    if (schluessel && cache[schluessel]) return cache[schluessel];
    var p = (url ? LW.medien.ausDataUrl(url, name) : (zip.file(ref) ? zip.file(ref).async('uint8array').then(function (b) {
      var ext = (/\.([A-Za-z0-9]+)$/.exec(name) || [])[1] || '';
      return LW.medien.ausBytes(b, ext ? 'image/' + ext.toLowerCase().replace('jpg', 'jpeg') : '', name);
    }) : Promise.reject(new Error('fehlt')))).then(function (m) { return LW.medien.speichere(m, docId); });
    if (schluessel) cache[schluessel] = p;
    return p;
  }
  function bildFormat(e) {
    var m = /^data:image\/([a-z0-9.+-]+)/i.exec(e.base64 || '');
    var ext = (/\.([A-Za-z0-9]+)$/.exec(e.ref || '') || [])[1] || (m && m[1]) || '';
    return ext.toUpperCase().replace('X-', '');
  }

  /* ---------- Übernehmen ---------- */
  function bauen(zip, json, info, docId) {
    var gw = +json.size.width, gh = +json.size.height;
    var doc = LW.neuesDokument('x', 'praesentation');
    doc.id = docId; doc.seiten = [];
    doc.format = { b: mm(gw), h: mm(gh) };
    var b = { folien: 0, autofit: 0, stil: 0, textrahmen: 0, bilder: 0, bilderMitAlt: 0, tabellen: 0, notizen: 0, ohneTitel: [], bilderOhneAlt: [], nichtUebernommen: [], allgemein: [], hinweise: [] };
    var cache = {}, hatLayoutKram = false, hatDesign = false, ausgeblendet = [];
    function nicht(folie, text) { b.nichtUebernommen.push({ folie: folie, text: text }); }
    var kette = Promise.resolve();
    json.slides.forEach(function (sl, idx) {
      kette = kette.then(function () {
        var nr = idx + 1, inf = info[idx] || { ph: {}, alt: {}, zuschnitt: {}, uebergang: false, animation: false, ausgeblendet: false };
        var sam = { alle: [], gruppen: 0, gk: {} }, gruppenRahmen = [];
        sammle(sl.elements, sam);
        sam.alle.sort(function (a, c) { return a.order - c.order; });
        if (sam.gruppen) b.hinweise.push('Folie ' + nr + ': Gruppen bleiben Gruppen, auch Gruppen in Gruppen; die Drehung von Gruppen bleibt erhalten. Spiegelung von Gruppen ist in die Lage der Teile eingerechnet.');
        var seite = { id: LW.neueId('s'), layout: 'titel-inhalt', rahmen: [], notizen: textVonNotiz(sl.note) };
        if (seite.notizen) b.notizen += 1;
        var titel = null, inhalt = null, titelTyp = '', rest = [];
        var ohneText = [], andere = {}, ohneFuss = 0;
        var kettB = Promise.resolve();
        sam.alle.forEach(function (k) {
          var e = k.e, id = e.id != null ? String(e.id) : '', phTyp = inf.ph[id] || '';
          var x = mm(k.x), y = mm(k.y), w = mm(k.b), h = mm(k.h);
          function lage(r) {   // Drehung und Gruppe aus der Folie übernehmen; Spiegelung nur melden (Textrahmen sind fürs Spiegeln gesperrt)
            if (k.rot) r.drehung = Math.round(k.rot * 100) / 100;
            if (k.fh || k.fv) andere['gespiegelte Bilder, Formen oder Textrahmen (sie erscheinen ungespiegelt)'] = (andere['gespiegelte Bilder, Formen oder Textrahmen (sie erscheinen ungespiegelt)'] || 0) + 1;
            if (k.gruppe) gruppenRahmen.push({ r: r, g: k.gruppe });
            return r;
          }
          if (e.type === 'text' || e.type === 'shape') {
            if (/^(ftr|dt|sldNum)$/.test(phTyp)) { ohneFuss += 1; return; }
            var istTitel = /^(title|ctrTitle)$/.test(phTyp);
            var bl = bloeckeAus(e.content || '', istTitel ? 'folientitel' : 'folientext', { ohneFett: istTitel });
            if (!bl.length) {
              if (e.type === 'shape') ohneText.push(e.name || 'Form');
              return;
            }
            var r = LW.neuerRahmen(x, y, w, h, bl);
            var af = (inf.autofit || {})[id], stil = stilAus(e);
            if (af) { r.autofit = af; b.autofit += 1; }
            if (stil) { r.stil = stil; b.stil += 1; }
            if (istTitel && !titel) { r.platzhalter = 'titel'; r.rolle = 'titel'; titel = r; titelTyp = phTyp; return; }
            if (/^(body|subTitle|obj)$/.test(phTyp) && !inhalt) { r.platzhalter = 'inhalt'; r.rolle = 'inhalt'; inhalt = r; rest.push({ order: k.order, r: r }); return; }
            lage(r);
            rest.push({ order: k.order, r: r });
            return;
          }
          if (e.type === 'image') {
            var alt = inf.alt[id] || '';
            kettB = kettB.then(function () {
              return medium(zip, e, cache, docId).then(function (m) {
                var bl = LW.neuerBildblock(m, w);
                if (w > 0 && h > 0) bl.v = Math.round(h / w * 10000) / 10000;
                bl.alt = alt;
                rest.push({ order: k.order, r: lage(LW.neuerRahmen(x, y, w, h, [bl])) });
                b.bilder += 1;
                if (alt) b.bilderMitAlt += 1; else if (b.bilderOhneAlt.indexOf(nr) < 0) b.bilderOhneAlt.push(nr);
                if (inf.zuschnitt[id]) andere['zugeschnittene Bilder (sie erscheinen ungeschnitten)'] = (andere['zugeschnittene Bilder (sie erscheinen ungeschnitten)'] || 0) + 1;
              }, function () {
                nicht(nr, 'Bild «' + (e.name || (e.ref || '').split('/').pop() || 'Bild') + '» im Format ' + (bildFormat(e) || 'unbekannt') + ' (der Browser kann dieses Format nicht zeigen)');
              });
            });
            return;
          }
          if (e.type === 'table') {
            var zeilen = (e.data || []).map(function (z) {
              return (z || []).map(function (c) {
                if (c && (c.hMerge || c.vMerge)) return { weg: true };
                return { html: textZelle(c && c.text), cs: Math.max(1, +c.colSpan || 1), rs: Math.max(1, +c.rowSpan || 1) };
              });
            });
            if (!zeilen.length || !zeilen[0].length) return;
            var sp = zeilen.reduce(function (m, z) { return Math.max(m, z.length); }, 0);
            zeilen.forEach(function (z) { while (z.length < sp) z.push({ html: '', cs: 1, rs: 1 }); });
            zeilen.forEach(function (z, zi) { z.forEach(function (c, ci) {   // Gitter rechteckig halten: verdeckte Plätze sind «weg»
              if (c.weg) return;
              c.cs = Math.min(c.cs, sp - ci); c.rs = Math.min(c.rs, zeilen.length - zi);
              for (var a = 0; a < c.rs; a++) for (var d = 0; d < c.cs; d++) if (a || d) zeilen[zi + a][ci + d] = { weg: true };
            }); });
            var anteile = (e.colWidths && e.colWidths.length === sp) ? e.colWidths.map(function (v) { return Math.max(1, Math.round(v * 100) / 100); }) : zeilen[0].map(function () { return 1; });
            rest.push({ order: k.order, r: lage(LW.neuerRahmen(x, y, w, h, [{ id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: 1, spalten: anteile, zeilen: zeilen }])) });
            b.tabellen += 1;
            return;
          }
          var tn = TYP_NAMEN[e.type] || ('Element vom Typ «' + e.type + '»');
          andere[tn + (e.name ? ' «' + e.name + '»' : '')] = (andere[tn + (e.name ? ' «' + e.name + '»' : '')] || 0) + 1;
        });
        return kettB.then(function () {
          rest.sort(function (a, c) { return a.order - c.order; });
          var gr = gruppeVergeben(gruppenRahmen, function () { return LW.neueId('g'); }, sam.gk);
          if (gr) seite.gruppen = gr;
          if (titel) seite.rahmen.push(titel);
          rest.forEach(function (o) { seite.rahmen.push(o.r); });
          if (!titel) b.ohneTitel.push(nr);
          seite.layout = titel ? (inhalt ? (titelTyp === 'ctrTitle' ? 'titel' : 'titel-inhalt') : 'nur-titel') : 'titel-inhalt';
          seite.rahmen.forEach(function (r) { if (r.bloecke.some(function (x) { return x.typ === 'absatz'; })) b.textrahmen += 1; });
          // Bericht «Nicht übernommen» je Folie
          if (ohneText.length) nicht(nr, ohneText.length + (ohneText.length === 1 ? ' Form ohne Text' : ' Formen ohne Text') + ' («' + ohneText.slice(0, 4).join('», «') + (ohneText.length > 4 ? '», …' : '»') + ')');
          Object.keys(andere).forEach(function (t) { nicht(nr, (andere[t] > 1 ? andere[t] + ' × ' : '') + t); });
          if (ohneFuss) nicht(nr, 'Fusszeile, Datum oder Foliennummer');
          if (inf.uebergang) nicht(nr, 'Folienübergang');
          if (inf.animation) nicht(nr, 'Animationen');
          if (inf.verknuepft) nicht(nr, inf.verknuepft === 1 ? 'Ein Bild ist nur verknüpft (Adresse im Netz oder andere Datei) und fehlt' : inf.verknuepft + ' Bilder sind nur verknüpft (Adresse im Netz oder andere Datei) und fehlen');
          if (inf.hintergrund) hatDesign = true;
          if (sl.layoutElements && sl.layoutElements.length) hatLayoutKram = true;
          if (inf.ausgeblendet) ausgeblendet.push(nr);
          doc.seiten.push(seite);
        });
      });
    });
    return kette.then(function () {
      b.folien = doc.seiten.length;
      if (b.autofit) {
        b.hinweise.push('Textanpassung: «Text verkleinern» bzw. «Form an Text» ist bei ' + (b.autofit === 1 ? 'einem Textrahmen' : b.autofit + ' Textrahmen') + ' übernommen. ' +
          'Wie stark die Schrift verkleinert wird, rechnet das Lernwerkzeug neu; PowerPoint kann es anders gerechnet haben.');
      }
      if (b.stil) {
        b.hinweise.push('Füllung und Kontur von ' + (b.stil === 1 ? 'einem Textrahmen' : b.stil + ' Textrahmen') + ' sind übernommen ' +
          '(einfarbige Füllung, Kontur durchgezogen, gestrichelt oder gepunktet; Verläufe, Deckkraft und Schatten fallen weg).');
      }
      if (ausgeblendet.length) b.hinweise.push('Ausgeblendete Folien (' + ausgeblendet.join(', ') + ') sind jetzt sichtbar.');
      b.allgemein.push('Design, Masterfolien' + (hatLayoutKram ? ' (mit Elementen wie Logos oder Fusszeilen)' : '') + (hatDesign ? ' und Folienhintergründe' : '') + ': Die Folien verwenden die Formatvorlagen des Lernwerkzeugs.');
      b.allgemein.push('Schriftgrössen, Schriftarten und Farben einzelner Textstellen: Es gelten die Formatvorlagen. Fett, kursiv, unterstrichen, hochgestellt und Links bleiben.');
      b.format = doc.format;
      return { doc: doc, bericht: b };
    });
  }

  /* ---------- Bericht als Text und als Dialog ---------- */
  function formatName(f) {
    var q = f.b / f.h;
    if (Math.abs(q - 16 / 9) < 0.01) return '16:9';
    if (Math.abs(q - 4 / 3) < 0.01) return '4:3';
    return Math.round(f.b) + ' × ' + Math.round(f.h) + ' mm';
  }
  function nrListe(l) { return l.join(', '); }
  P.berichtText = function (b) {
    var z = [];
    z.push('Übernommen aus «' + b.dateiname + '» (Format ' + formatName(b.format) + '):');
    z.push('- ' + b.folien + (b.folien === 1 ? ' Folie' : ' Folien'));
    z.push('- ' + b.textrahmen + (b.textrahmen === 1 ? ' Textrahmen' : ' Textrahmen'));
    z.push('- ' + b.bilder + (b.bilder === 1 ? ' Bild' : ' Bilder') + (b.bilder ? ' (' + b.bilderMitAlt + ' mit Alternativtext)' : ''));
    z.push('- ' + b.tabellen + (b.tabellen === 1 ? ' Tabelle' : ' Tabellen'));
    z.push('- Sprechernotizen auf ' + b.notizen + (b.notizen === 1 ? ' Folie' : ' Folien'));
    if (b.ohneTitel.length) z.push('Folien ohne Titel: ' + nrListe(b.ohneTitel) + '. Ohne Titel finden Menschen mit Screenreader die Folie nicht. Gib diesen Folien einen Titel.');
    if (b.bilderOhneAlt.length) z.push('Bilder ohne Alternativtext auf Folie: ' + nrListe(b.bilderOhneAlt) + '.');
    b.hinweise.forEach(function (h) { z.push(h); });
    z.push('Nicht übernommen:');
    b.nichtUebernommen.forEach(function (n) { z.push('- Folie ' + n.folie + ': ' + n.text); });
    b.allgemein.forEach(function (a) { z.push('- ' + a); });
    return z.join('\n');
  };
  P.zeigeBericht = function (b) {
    function liste(eintraege) { return el('ul', { class: 'lw-ip-liste' }, eintraege.map(function (t) { return el('li', { text: t }); })); }
    var ok = [b.folien + (b.folien === 1 ? ' Folie' : ' Folien') + ' (Format ' + formatName(b.format) + ')', b.textrahmen + ' Textrahmen',
      b.bilder + (b.bilder === 1 ? ' Bild' : ' Bilder') + (b.bilder ? ' (' + b.bilderMitAlt + ' mit Alternativtext)' : ''), b.tabellen + (b.tabellen === 1 ? ' Tabelle' : ' Tabellen'),
      'Sprechernotizen auf ' + b.notizen + (b.notizen === 1 ? ' Folie' : ' Folien')];
    var teile = [el('h3', { text: 'Übernommen' }), liste(ok)];
    var hin = [];
    if (b.ohneTitel.length) hin.push('Folien ohne Titel: ' + nrListe(b.ohneTitel) + '. Ohne Titel finden Menschen mit Screenreader die Folie nicht. Gib diesen Folien einen Titel.');
    if (b.bilderOhneAlt.length) hin.push('Bilder ohne Alternativtext auf Folie ' + nrListe(b.bilderOhneAlt) + '. Ergänze sie.');
    b.hinweise.forEach(function (h) { hin.push(h); });
    if (hin.length) { teile.push(el('h3', { text: 'Bitte prüfen' })); teile.push(liste(hin)); }
    teile.push(el('h3', { text: 'Nicht übernommen' }));
    teile.push(liste(b.nichtUebernommen.map(function (n) { return 'Folie ' + n.folie + ': ' + n.text; }).concat(b.allgemein)));
    teile.push(el('p', { class: 'lw-text-leise', text: 'Die Präsentation liegt als neues Dokument vor. Dein bisheriges Dokument ist unverändert.' }));
    return ui.dialog({ titel: 'PowerPoint-Datei übernommen', breite: 640, klasse: 'lw-dialog--ipptx', inhalt: el('div', { class: 'lw-feldgruppe lw-ip-bericht' }, teile),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
  };

  /* ---------- Hauptweg ---------- */
  /* Legt eine NEUE Präsentation an und speichert sie in der Ablage. Das offene Dokument wird nicht berührt. */
  P.ausBytes = function (u8, dateiname) {
    var neuId = null;
    return Promise.resolve().then(function () {
      if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
      pruefeBytes(u8);
      return ladeBibliotheken();
    }).then(function () { return oeffneZip(u8); }).then(function (zip) {
      var ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
      return Promise.all([window.pptxtojson.parse(ab).catch(function () { throw klar('Die Datei ist beschädigt oder so aufgebaut, dass das Werkzeug sie nicht lesen kann.'); }), folienPfade(zip)]).then(function (r) {
        var json = r[0], pfade = r[1];
        if (!json || !json.slides || !json.slides.length) throw klar('Die Datei enthält keine Folien.');
        if (!json.size || !(json.size.width > 0) || !(json.size.height > 0)) throw klar('Die Foliengrösse in der Datei ist unlesbar.');
        var passt = pfade.length === json.slides.length;
        return Promise.all(json.slides.map(function (s, i) { return folienInfo(zip, passt ? pfade[i] : null); })).then(function (info) {
          neuId = LW.neueId('d');
          return bauen(zip, json, info, neuId);
        });
      });
    }).then(function (r) {
      var doc = r.doc;
      doc.titel = nachDatei(dateiname).slice(0, 200);
      r.bericht.dateiname = LW.dateiname(dateiname || 'Präsentation.pptx');
      return LW.ablage.speichern(doc).then(function () { return { docId: doc.id, bericht: r.bericht }; });
    }).catch(function (e) {
      if (neuId) { try { LW.ablage.loeschen(neuId).catch(function () {}); } catch (x) { /* egal */ } }
      throw e;
    });
  };

  /* ---------- Befehl: Datei wählen ---------- */
  /* U1c: eine Datei übernehmen (Rumpf des früheren change-Handlers). Aufruf aus dem Wähler unten und aus LW.importDatei (16-rahmen.js). */
  function nimmDatei(f) {
    if (!f) return;
    if (laeuft) { ui.toast('Eine Datei wird gerade übernommen. Bitte einen Moment warten.', 'hinweis'); return; }
    var fort = null;
    var meldung = function (e) {
      console.error('LW PowerPoint-Import', e);
      if (e && e.klar && e.message) {
        var t = e.message + ' Es wurde nichts verändert.';
        if (fort) fort.fertig(t, 'fehler'); else ui.toast(t, 'fehler');
        return;
      }
      var was = 'Die Datei konnte nicht übernommen werden, es wurde nichts verändert';
      if (fort) fort.fehler(was, e);
      else if (ui.fehler) ui.fehler(was, e);
      else ui.toast(was + '. Versuche es noch einmal.', 'fehler');
    };
    if (f.size > MAX_BYTES) { meldung(klar('Die Datei ist zu gross (über 40 MB).')); return; }
    laeuft = true;
    fort = ui.fortschritt ? ui.fortschritt('«' + f.name + '» wird gelesen …') : null;
    if (!fort) ui.toast('«' + f.name + '» wird gelesen …', 'hinweis');
    f.arrayBuffer().then(function (ab) { return P.ausBytes(new Uint8Array(ab), f.name); }).then(function (r) {
      return LW.oeffne(r.docId).then(function (d) {
        var t = d ? 'PowerPoint-Datei übernommen: ' + f.name : '«' + f.name + '» liegt in der Bibliothek. Öffnen ging nicht, siehe Meldung.';   // M7
        if (fort) fort.fertig(t, d ? 'ok' : 'hinweis'); else if (!d) ui.toast(t, 'hinweis');
        if (d) P.zeigeBericht(r.bericht);
      });
    }).catch(meldung).then(function () { laeuft = false; });
  }
  P.nimmDatei = nimmDatei;
  function dateiWaehlen() {
    if (laeuft) { ui.toast('Eine Datei wird gerade übernommen. Bitte einen Moment warten.', 'hinweis'); return; }
    var eingabe = el('input', { type: 'file', accept: '.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    eingabe.addEventListener('change', function () { nimmDatei(eingabe.files && eingabe.files[0]); });
    eingabe.click();
  }
  LW.befehl('import.pptx', { titel: 'PowerPoint-Datei übernehmen', ausfuehren: function () { dateiWaehlen(); return true; } });
  LW.funktionEcht('P26', 'import.pptx');
})();

/* == 60-bilder.js: Bilder-Werkzeug (P12): einfügen im Text oder frei, ersetzen, zuschneiden, drehen, Verhältnis, Alternativtext, lösen/einsetzen. Besitzer: Paket A ==
   Bausteine aus dem Kern: LW.medien (08), Bildblock (LW.neuerBildblock), freier Bildrahmen (LW.neuerBildrahmen, LW.objekte). Alternativtext eines Bildblocks: Befehl bild.alt (38).
   Ein freies Bild mit Zusatzfeld (symbol, schaubild …) gehört einem anderen Modul: hier wird es nicht verändert (Satz statt Knopf).
   Zuschneiden und Drehen rechnen ein NEUES Medium (Canvas); das alte bleibt in der Ablage, darum geht Rückgängig.
   Zuschneiden mit der Maus (Etappe 5, Paket D): bild.zuschneiden schaltet einen Modus ein (Beigabe .lw-zuschnitt über dem Bild, acht Griffe, Leiste mit den Prozentfeldern);
   der Zuschnitt selbst läuft wie bisher über B.zuschneide (Prozent). Es wird das Bild so zugeschnitten, wie es jetzt im Dokument ist: ein früher weggeschnittener Rand kommt nicht zurück. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, O = LW.objekte, el = LW.ui.el, ui = LW.ui;
  var B = LW.bilder = {};
  /* Grundfelder eines Bildes; dazu kommen die Standardfelder der anderen Module aus LW.felder (00-kern.js: stil, umfluss, ebene, vonMuster, umbruch …).
     Fremd ist nur, was kein Modul als Standardfeld gemeldet hat (diagramm, formel, schaubild, mermaid, symbol …). */
  var RAHMEN_BEKANNT = { id: 1, typ: 1, platzhalter: 1, rolle: 1, bloecke: 1, x: 1, y: 1, b: 1, h: 1, drehung: 1, alt: 1, link: 1, fassung: 1, medienId: 1, dekorativ: 1, material: 1, quelle: 1 };
  var BLOCK_BEKANNT = { id: 1, typ: 1, medienId: 1, alt: 1, dekorativ: 1, b: 1, v: 1, ausrichtung: 1, beschriftung: 1, fassung: 1, material: 1, quelle: 1 };
  var NICHTS_GEWAEHLT = 'Wähle zuerst ein Bild: Klicke es an. Ein Bild im Text ist gewählt, wenn es einen Rahmen hat.';

  /* ---------- Hilfen ---------- */
  function fremdFeld(obj, grund, register) { for (var k in obj) if (!grund[k] && !register[k] && obj[k] != null) return k; return null; }
  B.fremd = function (rahmenOderBlock, istBlock) {
    return rahmenOderBlock ? fremdFeld(rahmenOderBlock, istBlock ? BLOCK_BEKANNT : RAHMEN_BEKANNT, istBlock ? LW.felder.bekanntBlock() : LW.felder.bekanntRahmen()) : null;
  };
  function findeBlockIn(doc, id) {
    var out = null;
    doc.seiten.forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && b.id === id) out = { block: b, rahmen: r, seite: s }; }); }); });
    return out;
  }
  /* Welches Bild ist gemeint? arg: { rahmenId } | { blockId } | leer (dann das gewählte). -> { art: 'frei' | 'block', id, rahmen?, block?, seiteId, fremd } | null */
  function ziel(arg) {
    var doc = LW.zustand.doc; if (!doc) return null;
    if (E.syncAusDom) E.syncAusDom();
    var f = null;
    if (arg && typeof arg === 'object' && arg.rahmenId) { f = O.finde(arg.rahmenId); if (f && f.rahmen.typ === 'bild') return { art: 'frei', id: f.rahmen.id, rahmen: f.rahmen, seiteId: f.seite.id, fremd: B.fremd(f.rahmen, false) }; return null; }
    var bid = arg && typeof arg === 'object' && arg.blockId ? arg.blockId : (typeof arg === 'string' ? arg : null);
    if (!bid) {
      var rs = O.gewaehlteRahmen();
      if (rs.length === 1 && rs[0].typ === 'bild') { f = O.finde(rs[0].id); return { art: 'frei', id: rs[0].id, rahmen: rs[0], seiteId: f.seite.id, fremd: B.fremd(rs[0], false) }; }
      if (rs.length) return null;
      bid = E.festGewaehlt();
    }
    var b = bid ? LW.block(bid) : null;
    if (b && b.block.typ === 'bild') return { art: 'block', id: b.block.id, block: b.block, seiteId: b.seite.id, fremd: B.fremd(b.block, true) };
    return null;
  }
  B.ziel = ziel;
  function meldeZiel(z) {
    if (!z) { ui.toast(NICHTS_GEWAEHLT, 'hinweis'); return false; }
    if (z.fremd) { ui.toast('Dieses Bild trägt Zusatzdaten («' + z.fremd + '»). Ändere es mit dem Werkzeug, mit dem du es gemacht hast; hier gingen die Daten verloren.', 'hinweis'); return false; }
    return true;
  }
  function pruefeBearbeiten() { var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; } return true; }
  function fehler(e) { (ui.fehler ? ui.fehler('Das hat nicht geklappt', e) : ui.toast('Das hat nicht geklappt.', 'fehler')); return false; }

  /* Ändert ein Bild (frei oder im Text) in EINEM Schritt. fn(objekt, rahmen, doc, seite): objekt = Rahmen (frei) oder Block */
  function aendereBild(z, titel, fn) {
    if (z.art === 'frei') return O.aendere(titel, function (liste, doc, seite) { if (liste[0]) fn(liste[0], liste[0], doc, seite); }, [z.id]);
    return LW.aendern(titel, function (doc) {
      var f = findeBlockIn(doc, z.id); if (!f) throw new Error('Das Bild gibt es nicht mehr.');
      fn(f.block, f.rahmen, doc, f.seite);
    }, { seiten: [z.seiteId] });
  }
  /* Masse in mm: frei b, h; im Text b und h = b * v */
  function masseVon(z) { return z.art === 'frei' ? { b: z.rahmen.b, h: z.rahmen.h } : { b: z.block.b, h: z.block.b * z.block.v }; }
  function mediumIdVon(z) { return z.art === 'frei' ? z.rahmen.medienId : z.block.medienId; }

  /* ---------- Auswahl halten ----------
     Ein Bildbefehl (auch Alternativtext und Beschriftung) lässt das Bild gewählt: Beim Neuzeichnen, in einem Dialog oder im Zuschneide-Modus
     geht die Auswahl verloren, danach wird sie wiederhergestellt. Solange B.haelt() gilt, ändert das Band seinen Kontextreiter nicht.
     Wählt die Nutzerin inzwischen selbst etwas anderes (Druck oder Tippen auf der Seite), wird nichts wiederhergestellt. */
  var halt = null;   // { art: 'block' | 'frei', id, laeuft: offene Vorgänge, ruhe, uhr }
  function halteEnde(wiederherstellen) {
    var h = halt; if (!h) return;
    halt = null; clearInterval(h.uhr);
    if (wiederherstellen) waehleWieder(h);
    LW.melde('auswahl');
  }
  function halte(z) {
    if (halt && halt.id === z.id && halt.art === z.art) { halt.ruhe = 0; return; }
    if (halt) { clearInterval(halt.uhr); halt = null; }
    var h = halt = { art: z.art, id: z.id, doc: LW.zustand.doc && LW.zustand.doc.id, laeuft: 0, ruhe: 0, stumm: 0, uhr: 0 };
    h.uhr = setInterval(function () {
      if (halt !== h) { clearInterval(h.uhr); return; }
      /* Anderes Dokument oder andere Ansicht: Der Halt endet, auch wenn die Dateiwahl nie antwortet */
      if (!LW.zustand.doc || LW.zustand.doc.id !== h.doc || (LW.zustand.ansicht && LW.zustand.ansicht !== 'editor')) { halteEnde(false); return; }
      /* Vorschau oder Schutz: Im Modus «Bearbeiten» gibt es nichts zu halten */
      if (LW.gesperrt()) { halteEnde(false); return; }
      /* Dateiwahl ohne Antwort (kein «cancel», z. B. ältere Browser): Das Fenster hat den Fokus, aber die Wahl bleibt offen. Nach 3 Sekunden gibt der Halt auf. */
      if (wahlOffen > 0 && !zs && document.hasFocus() && !(ui.dialogOffen && ui.dialogOffen())) { h.stumm += 1; if (h.stumm >= 100) { wahlOffen = 0; halteEnde(false); return; } } else h.stumm = 0;
      if (h.laeuft > 0 || zs || (ui.dialogOffen && ui.dialogOffen())) { h.ruhe = 0; return; }
      h.ruhe += 1;
      if (h.ruhe >= 2) halteEnde(true);   // erst wenn Dialog und Zeichnen fertig sind und der Fokus zurück ist
    }, 30);
  }
  /* Offenen Vorgang mitzählen (Medium rechnen, Dateiwahl): vorher wird nicht wiederhergestellt. Gibt das Versprechen unverändert zurück. */
  function bleibt(p) {
    var h = halt;
    if (h) { h.laeuft += 1; var fertig = function () { h.laeuft -= 1; h.ruhe = 0; }; p.then(fertig, fertig); }
    return p;
  }
  function waehleWieder(h) {
    if (LW.gesperrt() || (LW.zustand.ansicht && LW.zustand.ansicht !== 'editor')) return;
    if (O.gewaehlt().length) return;   // etwas anderes ist gewählt (z. B. «Vom Text lösen»)
    if (h.art === 'frei') { if (O.finde(h.id)) O.waehle([h.id]); return; }
    if (E.festGewaehlt() === h.id) return;
    var ziel = document.querySelector('#lw-seiten .lw-rahmen[contenteditable] .lw-fest[data-block="' + h.id + '"]');
    if (!ziel) return;
    var rEl = ziel.closest('.lw-rahmen'), a = document.activeElement;
    var anderswo = !!a && a !== document.body && a.id !== 'lw-seiten' && !(a.closest && a.closest('.lw-seite'));   // z. B. Knopf im Band (Tastatur): Fokus bleibt dort
    if (!anderswo) rEl.focus({ preventScroll: true });
    var rg = document.createRange(); rg.selectNode(ziel);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
    if (anderswo && document.activeElement !== a && document.body.contains(a)) a.focus({ preventScroll: true });
  }
  B.haelt = function () { return !!halt; };
  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (halt && t && t.closest && t.closest('#lw-seiten') && !t.closest('.lw-zuschnitt, .lw-zuschnitt-leiste')) halteEnde(false);
  }, true);
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (halt && !zs && t && t.closest && t.closest('.lw-rahmen[contenteditable]') && e.key !== 'Escape' && e.key !== 'Enter' && !e.metaKey && !e.ctrlKey) halteEnde(false);
  }, true);
  document.addEventListener('paste', function (e) {   // Einfügen ohne Tastendruck (Menü): ebenfalls eine eigene Wahl
    var t = e.target;
    if (halt && !zs && t && t.closest && t.closest('.lw-rahmen[contenteditable]')) halteEnde(false);
  }, true);
  /* Alternativtext (38) und Beschriftung (55) liegen in anderen Modulen: Ihre Befehle bekommen hier nur das Halten dazu. */
  ['bild.alt', 'bild.beschriftung'].forEach(function (id) {
    var def = LW.befehle[id]; if (!def || !def.ausfuehren) return;
    var vorher = def.ausfuehren;
    def.ausfuehren = function (arg) {
      var bid = typeof arg === 'string' ? arg : E.festGewaehlt();
      if (bid) halte({ art: 'block', id: bid });
      return vorher.apply(this, arguments);
    };
  });

  /* ---------- Dateiwahl und Medien ---------- */
  var wahlOffen = 0;   // Dateiwahlen, die noch nicht geantwortet haben (der Halt gibt auf, wenn keine Antwort kommt)
  function dateiWaehlen() {
    wahlOffen += 1;
    return new Promise(function (ok0) {
      var ok = function (f) { wahlOffen = Math.max(0, wahlOffen - 1); ok0(f); };
      var eingabe = document.createElement('input');
      eingabe.type = 'file'; eingabe.accept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml';
      eingabe.setAttribute('data-lw-bildwahl', '1'); eingabe.style.display = 'none';
      document.body.appendChild(eingabe);
      eingabe.addEventListener('change', function () { var f = eingabe.files && eingabe.files[0]; eingabe.remove(); ok(f || null); });
      eingabe.addEventListener('cancel', function () { eingabe.remove(); ok(null); });
      eingabe.click();
    });
  }
  function mediumAusDatei(blob, name) {
    if (blob.size > 25 * 1024 * 1024) return Promise.reject(new Error('Das Bild ist zu gross (über 25 MB).'));
    return LW.medien.ausBlob(blob, name).then(function (m) { return LW.medien.speichere(m); });
  }
  function ladeBild(url) {
    return new Promise(function (ok, nein) {
      var img = new Image(); img.onload = function () { ok(img); }; img.onerror = function () { nein(new Error('Das Bild lässt sich nicht lesen.')); }; img.src = url;
    });
  }
  /* Rechnet aus einem Medium ein neues (Canvas). zeichne(ctx, img, m) füllt die Leinwand der Grösse w x h. -> Promise<Medium ohne ID> */
  function neuesMedium(m, w, h, zeichne) {
    return ladeBild(m.dataUrl).then(function (img) {
      var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h);
      var g = c.getContext('2d'), jpeg = m.typ === 'image/jpeg';
      if (jpeg) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      zeichne(g, img, m);
      var du = c.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.92);
      return { typ: jpeg ? 'image/jpeg' : 'image/png', b64: du.slice(du.indexOf(',') + 1), bpx: c.width, hpx: c.height, name: m.name || '' };
    });
  }
  B.zuschneidenMedium = function (m, l, r, o, u) {   // Anteile 0..1
    var sx = Math.round(l * m.bpx), sy = Math.round(o * m.hpx);
    var sw = Math.max(1, Math.min(m.bpx - sx, Math.round((1 - l - r) * m.bpx))), sh = Math.max(1, Math.min(m.hpx - sy, Math.round((1 - o - u) * m.hpx)));
    return neuesMedium(m, sw, sh, function (g, img) { g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh); });
  };
  B.drehenMedium = function (m, richtung) {
    var rechts = richtung === 'rechts';
    return neuesMedium(m, m.hpx, m.bpx, function (g, img) {
      if (rechts) { g.translate(m.hpx, 0); g.rotate(Math.PI / 2); } else { g.translate(0, m.bpx); g.rotate(-Math.PI / 2); }
      g.drawImage(img, 0, 0);
    });
  };
  function speichereNeu(mneu) { return LW.medien.speichere(mneu); }

  /* ---------- Frei einfügen ---------- */
  /* Startbreite: so gross wie das Bild bei 96 dpi, höchstens 60 % der Breite und 70 % der Höhe der Seite */
  B.startBreite = function (doc, m) {
    var v = m.hpx && m.bpx ? m.hpx / m.bpx : 0.75, b = Math.min((m.bpx || 300) / 96 * 25.4, doc.format.b * 0.6);
    if (b * v > doc.format.h * 0.7) b = doc.format.h * 0.7 / v;
    b = Math.max(b, 10);
    if (b * v > doc.format.h * 0.95) b = doc.format.h * 0.95 / v;
    return Math.max(2, LW.rund(b));
  };
  B.freiEinfuegen = function (blob, name) {
    if (!pruefeBearbeiten()) return Promise.resolve(false);
    return mediumAusDatei(blob, name).then(function (m) {
      var doc = LW.zustand.doc, id = O.einfuegen(LW.neuerBildrahmen(m, undefined, undefined, B.startBreite(doc, m)), { titel: 'Bild frei einfügen' });
      if (id) ui.toast('Bild eingefügt und gewählt. Ziehen verschiebt es, die Griffe ändern die Grösse. Rechtsklick: Alternativtext, Zuschneiden …', 'ok');
      return id;
    });
  };

  /* ---------- Ersetzen ---------- */
  B.ersetze = function (z, blob, name) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return Promise.resolve(false);
    return mediumAusDatei(blob, name).then(function (m) {
      var v = m.hpx / m.bpx, hatAlt = false;
      var ok = aendereBild(z, 'Bild ersetzen', function (obj) {
        hatAlt = !!(obj.alt && !obj.dekorativ);
        obj.medienId = m.id;
        if (z.art === 'frei') obj.h = LW.rund(obj.b * v); else obj.v = v;
      });
      if (ok) ui.toast('Bild ersetzt. Lage und Breite sind geblieben, die Höhe folgt dem neuen Bild.' + (hatAlt ? ' Prüfe den Alternativtext: Er beschreibt noch das alte Bild.' : ''), 'ok');
      return ok;
    });
  };

  /* ---------- Zuschneiden und Drehen ---------- */
  /* ab: { l, r, o, u } in Prozent */
  B.zuschneide = function (z, ab) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return Promise.resolve(false);
    var l = ab.l / 100, r = ab.r / 100, o = ab.o / 100, u = ab.u / 100, fb = 1 - l - r, fh = 1 - o - u;
    return bleibt(LW.medien.hole(mediumIdVon(z)).then(function (m) { return B.zuschneidenMedium(m, l, r, o, u); }).then(speichereNeu).then(function (m2) {
      var ok = aendereBild(z, 'Bild zuschneiden', function (obj) {
        obj.medienId = m2.id;
        if (z.art === 'frei') {
          if (!+obj.drehung) { obj.x = LW.rund(obj.x + obj.b * l); obj.y = LW.rund(obj.y + obj.h * o); }
          obj.b = Math.max(2, LW.rund(obj.b * fb)); obj.h = Math.max(2, LW.rund(obj.h * fh));
        } else { obj.v = obj.v * fh / fb; obj.b = Math.max(5, LW.rund(obj.b * fb)); }
      });
      if (ok) ui.toast('Bild zugeschnitten. Mit Rückgängig (⌘Z) ist das ganze Bild wieder da.', 'ok');
      return ok;
    }));
  };
  B.drehe = function (z, richtung) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return Promise.resolve(false);
    return bleibt(LW.medien.hole(mediumIdVon(z)).then(function (m) { return B.drehenMedium(m, richtung); }).then(speichereNeu).then(function (m2) {
      var fmt = LW.zustand.doc.format;
      var ok = aendereBild(z, richtung === 'rechts' ? 'Bild nach rechts drehen' : 'Bild nach links drehen', function (obj, rahmen) {
        obj.medienId = m2.id;
        if (z.art === 'frei') {
          var cx = obj.x + obj.b / 2, cy = obj.y + obj.h / 2, nb = obj.h, nh = obj.b, f = Math.min(1, fmt.b / nb, fmt.h / nh);
          nb *= f; nh *= f;
          obj.b = LW.rund(nb); obj.h = LW.rund(nh);
          obj.x = LW.rund(Math.max(0, Math.min(fmt.b - obj.b, cx - obj.b / 2))); obj.y = LW.rund(Math.max(0, Math.min(fmt.h - obj.h, cy - obj.h / 2)));
        } else {
          var nbb = obj.b * obj.v, nv = 1 / obj.v;
          if (nbb > rahmen.b) nbb = rahmen.b;
          obj.b = LW.rund(Math.max(5, nbb)); obj.v = nv;
        }
      });
      return ok;
    }));
  };
  B.verhaeltnis = function (z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return Promise.resolve(false);
    if (z.art !== 'frei') { ui.toast('Ein Bild im Text behält sein Verhältnis von selbst.', 'hinweis'); return Promise.resolve(false); }
    return LW.medien.hole(z.rahmen.medienId).then(function (m) {
      var ok = aendereBild(z, 'Originalverhältnis', function (obj) { obj.h = LW.rund(obj.b * m.hpx / m.bpx); });
      if (ok) ui.toast('Das Bild hat wieder sein ursprüngliches Verhältnis (Breite blieb gleich).', 'ok');
      return ok;
    });
  };

  /* ---------- Umwandeln: Bild im Text <-> freies Bild ---------- */
  function seitenMass(sEl, doc) { var sr = sEl.getBoundingClientRect(); return { sr: sr, pp: sr.width / doc.format.b }; }
  B.loese = function (z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    if (z.art !== 'block') { ui.toast('Dieses Bild ist schon frei platziert.', 'hinweis'); return false; }
    var doc = LW.zustand.doc, f = LW.block(z.id), bl = f.block, sEl = E.seiteEl(f.seite.id), img = sEl && sEl.querySelector('[data-block="' + z.id + '"] img');
    var x = f.rahmen.x, y = f.rahmen.y;
    if (sEl && img) { var mm = seitenMass(sEl, doc), ir = img.getBoundingClientRect(); if (mm.pp > 0) { x = (ir.left - mm.sr.left) / mm.pp; y = (ir.top - mm.sr.top) / mm.pp; } }
    var b = Math.min(bl.b, doc.format.b), h = b * bl.v, fk = Math.min(1, doc.format.h / h); b *= fk;
    var neu = LW.neuerBildrahmen({ id: bl.medienId, bpx: 1000, hpx: 1000 * bl.v }, 0, 0, LW.rund(b));
    neu.x = LW.rund(Math.max(0, Math.min(doc.format.b - neu.b, x))); neu.y = LW.rund(Math.max(0, Math.min(doc.format.h - neu.h, y)));
    neu.alt = bl.alt || ''; neu.dekorativ = !!bl.dekorativ; if (bl.fassung) neu.fassung = bl.fassung;
    var hatText = typeof bl.beschriftung === 'string' && bl.beschriftung.trim();
    var ok = LW.aendern('Bild vom Text lösen', function (d) {
      var g = findeBlockIn(d, z.id); if (!g) throw new Error('Das Bild gibt es nicht mehr.');
      var nb = g.rahmen.bloecke.filter(function (k) { return k.id !== z.id; });
      if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(g.rahmen)));
      g.rahmen.bloecke = nb;   // Story-sicher
      g.seite.rahmen.push(neu);
    }, { seiten: [f.seite.id] });
    if (ok) { O.waehle([neu.id]); ui.toast('Das Bild ist frei platziert und gewählt.' + (hatText ? ' Die Bildbeschriftung gibt es nur bei Bildern im Text; mit Rückgängig holst du sie zurück.' : ''), 'ok'); }
    return ok;
  };
  B.setzeInText = function (z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    if (z.art !== 'frei') { ui.toast('Dieses Bild steht schon im Text.', 'hinweis'); return false; }
    var r = z.rahmen, doc = LW.zustand.doc;
    if (r.link) { ui.toast('Dieses Bild hat einen Link. Im Text gibt es keine Links an Bildern: Entferne zuerst den Link (Rechtsklick, «Link oder Sprung»).', 'hinweis'); return false; }
    if (+r.drehung) { ui.toast('Dieses Bild ist gedreht. Stelle die Drehung unter «Lage und Grösse» auf 0, dann lässt es sich in den Text setzen.', 'hinweis'); return false; }
    var f = O.finde(z.id), seite = f.seite, texte = seite.rahmen.filter(function (k) { return k.typ === 'text' && Array.isArray(k.bloecke); });
    var cx = r.x + r.b / 2, cy = r.y + r.h / 2, ziel = null;
    texte.forEach(function (k) { if (!ziel && k.rolle !== 'titel' && cx >= k.x && cx <= k.x + k.b && cy >= k.y && cy <= k.y + k.h) ziel = k; });
    ['haupt', 'inhalt'].forEach(function (ro) { if (!ziel) texte.forEach(function (k) { if (!ziel && k.rolle === ro) ziel = k; }); });
    if (!ziel) texte.forEach(function (k) { if (!ziel && k.rolle !== 'titel') ziel = k; });
    if (!ziel) { ui.toast('Auf dieser ' + (doc.art === 'praesentation' ? 'Folie' : 'Seite') + ' gibt es keinen Textrahmen, in den das Bild passt. Füge zuerst einen Textrahmen ein.', 'hinweis'); return false; }
    var zielId = ziel.id, pos = ziel.bloecke.length, sEl = E.seiteEl(seite.id), rEl = sEl && sEl.querySelector('.lw-rahmen[data-rahmen="' + zielId + '"]');
    if (sEl && rEl) {
      var mm = seitenMass(sEl, doc), cyPx = mm.sr.top + cy * mm.pp; pos = 0;
      ziel.bloecke.forEach(function (bk, i) {
        var be = rEl.querySelector('[data-block="' + bk.id + '"]'); if (!be) return;
        var br = be.getBoundingClientRect(); if (br.top + br.height / 2 < cyPx) pos = i + 1;
      });
    }
    var breite = LW.rund(Math.min(r.b, ziel.b)), v = r.h / r.b;
    var bl = LW.neuerBildblock({ id: r.medienId, bpx: 1000, hpx: 1000 * v }, breite);
    bl.alt = r.alt || ''; bl.dekorativ = !!r.dekorativ; if (r.fassung) bl.fassung = r.fassung;
    var ok = LW.aendern('Bild in den Text setzen', function (d) {
      var g = O.finde(z.id, d), zr = null;
      if (!g) throw new Error('Das Bild gibt es nicht mehr.');
      g.seite.rahmen.forEach(function (k) { if (k.id === zielId) zr = k; });
      if (!zr) throw new Error('Der Textrahmen gibt es nicht mehr.');
      g.seite.rahmen = g.seite.rahmen.filter(function (k) { return k.id !== z.id; });
      var nb = zr.bloecke.slice(); nb.splice(Math.min(pos, nb.length), 0, bl);
      var danach = nb[Math.min(pos, nb.length - 1) + 1];
      if (!danach || !LW.istTextblock(danach)) nb.splice(nb.indexOf(bl) + 1, 0, LW.neuerBlock(LW.rahmenVorlage(zr)));
      zr.bloecke = nb;   // Story-sicher
    }, { seiten: [seite.id] });
    if (ok) { halte({ art: 'block', id: bl.id }); O.abwaehlen(); ui.toast('Das Bild steht jetzt im Text und wandert mit ihm.', 'ok'); }
    return ok;
  };

  /* ---------- Alternativtext ---------- */
  function altDialog(z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    if (z.art === 'block') {
      if (!LW.befehle['bild.alt']) { ui.toast('Den Alternativtext schreibst du mit Doppelklick auf das Bild.', 'hinweis'); return false; }
      return LW.fuehreAus('bild.alt', z.id);
    }
    var r = z.rahmen, feld = el('textarea', { class: 'lw-eingabe', rows: '3', maxlength: '300', 'aria-label': 'Alternativtext', data: { feld: 'alt' } }), deko = el('input', { type: 'checkbox', class: 'lw-schalter', data: { feld: 'dekorativ' } });
    feld.value = r.alt || ''; deko.checked = !!r.dekorativ; feld.disabled = !!r.dekorativ;
    deko.addEventListener('change', function () { feld.disabled = deko.checked; });
    var inhalt = el('div', { class: 'lw-feldgruppe' }, [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Was zeigt das Bild?' }), feld]),
      el('p', { class: 'lw-text-leise', text: 'Schreibe ein bis zwei Sätze, so wie du das Bild jemandem am Telefon beschreiben würdest. Das Vorleseprogramm liest sie vor.' }),
      el('label', { class: 'lw-schalter-zeile' }, [deko, 'Dieses Bild ist nur Schmuck (dekorativ)'])
    ]);
    ui.dialog({ eingabe: true, titel: 'Alternativtext', inhalt: inhalt, breite: 480, klasse: 'lw-dialog--bild', knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', id: 'speichern', aktion: function () {
        var text = feld.value.replace(/\s+/g, ' ').trim(), dek = deko.checked;
        O.aendere('Alternativtext', function (liste) { liste[0].alt = text; liste[0].dekorativ = dek; }, [z.id]);
        return true;
      } }
    ] });
    return true;
  }

  /* ---------- Zuschneiden: Dialog ---------- */
  function zuschneidenDialog(z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    bleibt(LW.medien.hole(mediumIdVon(z)).then(function (m) {
      var felder = {}, meld = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true });
      var ausschnitt = el('div', { class: 'lw-bw-ausschnitt', 'aria-hidden': 'true', data: { feld: 'ausschnitt' } });
      var bild = el('img', { class: 'lw-bw-bild', src: m.dataUrl, alt: '', draggable: 'false' });
      var vorschau = el('div', { class: 'lw-bw-vorschau' }, [bild, ausschnitt]);
      var info = el('p', { class: 'lw-text-leise', 'aria-live': 'polite', data: { feld: 'ergebnis' } });
      function feld(k, name) {
        var i = el('input', { class: 'lw-eingabe', type: 'number', min: '0', max: '95', step: '1', value: '0', inputmode: 'decimal', data: { feld: k } });
        felder[k] = i; i.addEventListener('input', aktuell);
        return el('label', { class: 'lw-feld' }, [el('span', { text: name }), i]);
      }
      function werte() {
        var w = {}, gut = true;
        ['l', 'r', 'o', 'u'].forEach(function (k) { var t = parseFloat(String(felder[k].value).replace(',', '.')); if (felder[k].value === '') t = 0; if (!isFinite(t) || t < 0 || t > 95) gut = false; w[k] = t; });
        return gut ? w : null;
      }
      function aktuell() {
        var w = werte(); meld.hidden = true;
        [felder.l, felder.r, felder.o, felder.u].forEach(function (i) { i.removeAttribute('aria-invalid'); });
        if (!w) { info.textContent = 'Gib in jedes Feld eine Zahl von 0 bis 95 ein.'; return; }
        ausschnitt.style.left = w.l + '%'; ausschnitt.style.right = w.r + '%'; ausschnitt.style.top = w.o + '%'; ausschnitt.style.bottom = w.u + '%';
        var rb = Math.max(0, 100 - w.l - w.r), rh = Math.max(0, 100 - w.o - w.u);
        info.textContent = 'Übrig bleiben ' + Math.round(m.bpx * rb / 100) + ' × ' + Math.round(m.hpx * rh / 100) + ' Bildpunkte (' + Math.round(rb) + ' % der Breite, ' + Math.round(rh) + ' % der Höhe).';
      }
      var inhalt = el('div', { class: 'lw-feldgruppe lw-bw' }, [
        el('p', { class: 'lw-text-leise', text: 'Gib an, wie viel Prozent du von jeder Seite wegschneidest. Der helle Bereich bleibt.' }),
        vorschau,
        el('div', { class: 'lw-feld-reihe' }, [feld('l', 'Links (%)'), feld('r', 'Rechts (%)')]),
        el('div', { class: 'lw-feld-reihe' }, [feld('o', 'Oben (%)'), feld('u', 'Unten (%)')]),
        info, meld
      ]);
      ui.dialog({ eingabe: true, titel: 'Bild zuschneiden', inhalt: inhalt, breite: 520, klasse: 'lw-dialog--bild', knoepfe: [
        { text: 'Abbrechen', art: 'ghost' },
        { text: 'Zuschneiden', art: 'haupt', id: 'zuschneiden', aktion: function () {
          var w = werte();
          function nein(t, f) { meld.textContent = t; meld.hidden = false; (f || felder.l).setAttribute('aria-invalid', 'true'); (f || felder.l).focus(); return false; }
          if (!w) return nein('Gib in jedes Feld eine Zahl von 0 bis 95 ein.');
          if (!w.l && !w.r && !w.o && !w.u) return nein('Es ist nichts zu schneiden: Alle vier Werte sind 0.');
          if (w.l + w.r > 95) return nein('Links und rechts zusammen dürfen höchstens 95 % sein, sonst bleibt kein Bild übrig.', felder.r);
          if (w.o + w.u > 95) return nein('Oben und unten zusammen dürfen höchstens 95 % sein, sonst bleibt kein Bild übrig.', felder.u);
          return B.zuschneide(z, w).then(function (ok) { return ok !== false; }, function (e) { fehler(e); return false; });
        } }
      ] });
      aktuell();
    }, function () { ui.toast('Das Bild fehlt in der Ablage und lässt sich nicht zuschneiden.', 'fehler'); }));
    return true;
  }

/* ---------- Zuschneiden mit der Maus ---------- */
  var zs = null;   // der laufende Zuschneide-Modus, sonst null
  var GRIFFE = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  var GRIFFNAME = { nw: 'oben links', n: 'oben', ne: 'oben rechts', e: 'rechts', se: 'unten rechts', s: 'unten', sw: 'unten links', w: 'links' };
  function prz(v) { return Math.round(v * 1000) / 10; }   // Anteil 0..1 -> Prozent mit einer Stelle
  function zsKlemme(w, kx, ky) {   // höchstens 95 % weg je Richtung, nie negativ; kx 'l' | 'r', ky 'o' | 'u': diese Kante gibt nach
    ['l', 'r', 'o', 'u'].forEach(function (k) { w[k] = Math.max(0, Math.min(0.95, Math.round(w[k] * 1000) / 1000)); });
    if (w.l + w.r > 0.95) { if (kx === 'l') w.l = 0.95 - w.r; else w.r = 0.95 - w.l; }
    if (w.o + w.u > 0.95) { if (ky === 'o') w.o = 0.95 - w.u; else w.u = 0.95 - w.o; }
    return w;
  }
  function kanten(g) { return [g.indexOf('w') >= 0 ? 'l' : g.indexOf('e') >= 0 ? 'r' : null, g.indexOf('n') >= 0 ? 'o' : g.indexOf('s') >= 0 ? 'u' : null]; }
  function zsZeichne() {
    var w = zs.w;
    zs.fenster.style.left = prz(w.l) + '%'; zs.fenster.style.right = prz(w.r) + '%'; zs.fenster.style.top = prz(w.o) + '%'; zs.fenster.style.bottom = prz(w.u) + '%';
    zs.dunkel.o.style.height = prz(w.o) + '%'; zs.dunkel.u.style.height = prz(w.u) + '%';
    zs.dunkel.l.style.top = prz(w.o) + '%'; zs.dunkel.l.style.bottom = prz(w.u) + '%'; zs.dunkel.l.style.width = prz(w.l) + '%';
    zs.dunkel.r.style.top = prz(w.o) + '%'; zs.dunkel.r.style.bottom = prz(w.u) + '%'; zs.dunkel.r.style.width = prz(w.r) + '%';
    ['l', 'r', 'o', 'u'].forEach(function (k) { if (document.activeElement !== zs.felder[k]) zs.felder[k].value = String(prz(w[k])); zs.felder[k].removeAttribute('aria-invalid'); });
    var bpx = Math.round(zs.m.bpx * (1 - w.l - w.r)), hpx = Math.round(zs.m.hpx * (1 - w.o - w.u));
    zs.info.textContent = 'Übrig bleiben ' + bpx + ' × ' + hpx + ' Bildpunkte.';
  }
  function zsAbstand() { return (zs.z.art === 'frei' && +zs.z.rahmen.drehung) || 0; }
  /* Mauszug in Anteile des Bildes umrechnen (gedrehte Bilder: Zug in die Achsen des Bildes drehen) */
  function zsZieh(griff, start, dxPx, dyPx) {
    var a = -zsAbstand() * Math.PI / 180, dx = dxPx * Math.cos(a) - dyPx * Math.sin(a), dy = dxPx * Math.sin(a) + dyPx * Math.cos(a);
    var fx = dx / (zs.pp * zs.b), fy = dy / (zs.pp * zs.h);
    var w = { l: start.l, r: start.r, o: start.o, u: start.u };
    if (griff.indexOf('w') >= 0) w.l = start.l + fx;
    if (griff.indexOf('e') >= 0) w.r = start.r - fx;
    if (griff.indexOf('n') >= 0) w.o = start.o + fy;
    if (griff.indexOf('s') >= 0) w.u = start.u - fy;
    var kk = kanten(griff); zs.w = zsKlemme(w, kk[0], kk[1]);
    zsZeichne();
  }
  function zsMausAb(e) {
    var g = e.target.closest ? e.target.closest('.lw-zs-griff') : null;
    if (!g || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    var griff = g.getAttribute('data-griff'); zs.aktiv = griff; g.focus({ preventScroll: true });
    var start = { l: zs.w.l, r: zs.w.r, o: zs.w.o, u: zs.w.u }, x0 = e.clientX, y0 = e.clientY;
    function bewegt(ev) { ev.preventDefault(); zsZieh(griff, start, ev.clientX - x0, ev.clientY - y0); }
    function los() { document.removeEventListener('mousemove', bewegt, true); document.removeEventListener('mouseup', los, true); }
    document.addEventListener('mousemove', bewegt, true); document.addEventListener('mouseup', los, true);
    zs.lassLos = los;
  }
  function zsDraussen(e) {   // Mausdruck ausserhalb des Fensters: übernimmt (Klick daneben)
    if (!zs) return;
    var t = e.target.closest ? e.target : e.target.parentNode; if (!t || !t.closest) return;
    if (t.closest('.lw-zs-griff, .lw-zuschnitt-leiste, #lw-toasts, #lw-dialoge, #lw-menues')) return;
    if (t.closest('.lw-zs-fenster')) { e.preventDefault(); e.stopPropagation(); return; }   // im hellen Bereich passiert nichts
    var imSeiten = t.closest('#lw-seiten'), marke = null;
    if (imSeiten) { e.preventDefault(); e.stopPropagation(); marke = textStelleAn(e.clientX, e.clientY); }
    zsUebernehmen(marke);
  }
  /* Textstelle unter dem Mauszeiger als Merkzettel (Block-ID und Zeichenposition), damit der Klick, der den Zuschnitt beendet,
     danach die Schreibmarke setzt, auch wenn das Zuschneiden die Seite neu zeichnet. Kein Text darunter (Bild, Baustein): null. */
  function textStelleAn(x, y) {
    try {
      var rg = null;
      if (document.caretRangeFromPoint) rg = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) { var p = document.caretPositionFromPoint(x, y); if (p) { rg = document.createRange(); rg.setStart(p.offsetNode, p.offset); rg.collapse(true); } }
      var k = rg && rg.startContainer, kEl = k && (k.nodeType === 3 ? k.parentNode : k);
      var rEl = kEl && kEl.closest ? kEl.closest('#lw-seiten .lw-rahmen[contenteditable]') : null;
      if (!rEl || kEl.closest('.lw-fest, .lw-zuschnitt')) return null;
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      return E.merkeAuswahl();
    } catch (err) { return null; }
  }
  function zsTaste(e) {
    if (!zs || document.querySelector('#lw-dialoge .lw-schleier, #lw-menues .lw-menu')) return;
    var t = e.target, imFeld = t && t.closest && t.closest('.lw-zuschnitt-leiste input'), aufKnopf = t && t.closest && t.closest('.lw-zuschnitt-leiste button');
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zsAbbrechen(); return; }
    if (e.key === 'Enter' && !aufKnopf) { e.preventDefault(); e.stopPropagation(); zsUebernehmen(); return; }
    var pfeil = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!pfeil || imFeld || e.metaKey || e.ctrlKey) return;
    var g = t && t.closest && t.closest('.lw-zs-griff'); g = g ? g.getAttribute('data-griff') : zs.aktiv;
    e.preventDefault(); e.stopPropagation();
    if (!g) return;
    var schritt = (e.shiftKey ? 5 : e.altKey ? 0.1 : 1) / 100, w = { l: zs.w.l, r: zs.w.r, o: zs.w.o, u: zs.w.u };
    if (g.indexOf('w') >= 0) w.l += pfeil[0] * schritt;
    if (g.indexOf('e') >= 0) w.r -= pfeil[0] * schritt;
    if (g.indexOf('n') >= 0) w.o += pfeil[1] * schritt;
    if (g.indexOf('s') >= 0) w.u -= pfeil[1] * schritt;
    var kg = kanten(g); zs.w = zsKlemme(w, kg[0], kg[1]);
    zs.aktiv = g; zsZeichne();
  }
  function zsRaeume() {
    if (!zs) return;
    var a = zs; zs = null;
    if (a.lassLos) a.lassLos();
    document.removeEventListener('mousedown', zsDraussen, true);
    document.removeEventListener('keydown', zsTaste, true);
    if (a.el.parentNode) a.el.remove();
    if (a.leiste.parentNode) a.leiste.remove();
  }
  function zsAbbrechen(still) {
    if (!zs) return false;
    var vorher = document.activeElement, imModus = vorher && vorher.closest && vorher.closest('.lw-zuschnitt, .lw-zuschnitt-leiste');
    zsRaeume();
    if (imModus) { var b = document.getElementById('lw-seiten'); if (b) { if (!b.hasAttribute('tabindex')) b.setAttribute('tabindex', '-1'); b.focus({ preventScroll: true }); } }
    if (!still) ui.toast('Zuschneiden abgebrochen. Das Bild ist unverändert.', 'hinweis');
    return true;
  }
  function zsUebernehmen(marke) {   // marke: Textstelle des Klicks, der den Zuschnitt beendet (optional)
    if (!zs) return false;
    var w = zs.w, z = zs.z, p = { l: prz(w.l), r: prz(w.r), o: prz(w.o), u: prz(w.u) };
    if (!p.l && !p.r && !p.o && !p.u) { zsAbbrechen(true); if (marke) E.setzeAuswahl(marke); ui.toast('Es ist nichts zu schneiden: Ziehe zuerst einen Griff nach innen.', 'hinweis'); return false; }
    zsRaeume();
    bleibt(B.zuschneide(z, p)).then(function (ok) {
      if (marke) { if (ok) E.setzeAuswahl(marke); }   // der Klick in den Text gewinnt gegen die Wiederwahl des Bildes
      else if (ok && z.art === 'frei') O.waehle([z.id]);
      return ok;
    }, fehler);
    return true;
  }
  B.zuschnittLaeuft = function () { return !!zs; };
  B.zuschnittAbbrechen = function () { return zsAbbrechen(true); };
  function zuschneidenMaus(z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    if (zs) zsAbbrechen(true);
    halte(z);
    var doc = LW.zustand.doc, sEl = E.seiteEl(z.seiteId);
    if (!sEl) { ui.toast('Zeige zuerst die ' + (doc.art === 'praesentation' ? 'Folie' : 'Seite') + ' mit dem Bild.', 'hinweis'); return false; }
    var img = z.art === 'frei' ? sEl.querySelector('.lw-rahmen[data-rahmen="' + z.id + '"] img') : sEl.querySelector('[data-block="' + z.id + '"] img');
    if (!img) { ui.toast('Das Bild ist gerade nicht zu sehen.', 'hinweis'); return false; }
    var sr = sEl.getBoundingClientRect(), pp = sr.width / doc.format.b, lage;
    if (z.art === 'frei') lage = { x: z.rahmen.x, y: z.rahmen.y, b: z.rahmen.b, h: z.rahmen.h };
    else { var ir = img.getBoundingClientRect(); lage = { x: (ir.left - sr.left) / pp, y: (ir.top - sr.top) / pp, b: ir.width / pp, h: ir.height / pp }; }
    if (!(lage.b > 0 && lage.h > 0 && pp > 0)) { ui.toast('Das Bild ist gerade nicht zu sehen.', 'hinweis'); return false; }
    bleibt(LW.medien.hole(mediumIdVon(z)).then(function (m) {
      if (!m) { ui.toast('Das Bild fehlt in der Ablage und lässt sich nicht zuschneiden.', 'fehler'); return; }
      if (!O.grund || O.grund() !== true) return;
      O.abwaehlen();
      var dunkel = { o: el('div', { class: 'lw-zs-dunkel', data: { seite: 'o' } }), u: el('div', { class: 'lw-zs-dunkel', data: { seite: 'u' } }),
        l: el('div', { class: 'lw-zs-dunkel', data: { seite: 'l' } }), r: el('div', { class: 'lw-zs-dunkel', data: { seite: 'r' } }) };
      var fenster = el('div', { class: 'lw-zs-fenster', data: { feld: 'zs-fenster' } });
      GRIFFE.forEach(function (g) {
        fenster.appendChild(el('button', { type: 'button', class: 'lw-zs-griff', data: { griff: g }, 'aria-label': 'Zuschneiden: Griff ' + GRIFFNAME[g] + '. Pfeiltasten verschieben die Kante, Umschalt grob, Alt fein.' }));
      });
      var drehung = z.art === 'frei' && +z.rahmen.drehung ? +z.rahmen.drehung : 0;
      var box = el('div', { class: 'lw-zuschnitt lw-beigabe', contenteditable: 'false', role: 'group', 'aria-label': 'Bild zuschneiden',
        style: { left: lage.x + 'mm', top: lage.y + 'mm', width: lage.b + 'mm', height: lage.h + 'mm', transform: drehung ? 'rotate(' + drehung + 'deg)' : '' } },
        [dunkel.o, dunkel.u, dunkel.l, dunkel.r, fenster]);
      var felder = {}, info = el('span', { class: 'lw-zuschnitt-info', 'aria-live': 'polite', data: { feld: 'zs-ergebnis' } });
      function feld(k, name) {
        var i = el('input', { class: 'lw-eingabe lw-eingabe--klein lw-eingabe--zahl', type: 'number', min: '0', max: '95', step: '1', value: '0', inputmode: 'decimal', 'aria-label': name + ' (%)', data: { feld: 'zs-' + k } });
        felder[k] = i;
        i.addEventListener('input', function () {
          var t = parseFloat(String(i.value).replace(',', '.')); if (i.value === '') t = 0;
          if (!isFinite(t) || t < 0 || t > 95) { i.setAttribute('aria-invalid', 'true'); return; }
          var w = { l: zs.w.l, r: zs.w.r, o: zs.w.o, u: zs.w.u }; w[k] = t / 100;
          zs.w = zsKlemme(w, k === 'l' || k === 'r' ? k : null, k === 'o' || k === 'u' ? k : null); zsZeichne();
        });
        return el('label', { class: 'lw-zuschnitt-feld' }, [el('span', { text: name }), i]);
      }
      var leiste = el('div', { class: 'lw-zuschnitt-leiste lw-beigabe lw-glas lw-glas--vorn', role: 'toolbar', 'aria-label': 'Zuschneiden' }, [
        el('strong', { text: 'Zuschneiden' }),
        feld('l', 'Links'), feld('r', 'Rechts'), feld('o', 'Oben'), feld('u', 'Unten'), info,
        ui.knopf('Abbrechen', 'ghost', function () { zsAbbrechen(); }),
        ui.knopf('Übernehmen', 'haupt', function () { zsUebernehmen(); })
      ]);
      leiste.appendChild(el('span', { class: 'lw-zuschnitt-hilfe', text: 'Ziehe die Griffe. Enter übernimmt, Esc bricht ab.' }));
      var sEl2 = E.seiteEl(z.seiteId); if (!sEl2) return;
      sEl2.appendChild(box); document.body.appendChild(leiste);
      zs = { z: z, m: m, el: box, leiste: leiste, fenster: fenster, dunkel: dunkel, felder: felder, info: info, w: { l: 0, r: 0, o: 0, u: 0 }, b: lage.b, h: lage.h, pp: pp, aktiv: null, lassLos: null };
      box.addEventListener('mousedown', zsMausAb, true);
      document.addEventListener('mousedown', zsDraussen, true);
      document.addEventListener('keydown', zsTaste, true);
      zsZeichne();
      var erst = fenster.querySelector('.lw-zs-griff'); if (erst) erst.focus({ preventScroll: true });
      zs.aktiv = 'nw';
    }, function () { ui.toast('Das Bild fehlt in der Ablage und lässt sich nicht zuschneiden.', 'fehler'); }));
    return true;
  }
  /* Ändert sich das Dokument von aussen (Rückgängig, Moduswechsel, anderes Dokument), endet der Modus ohne Zuschnitt. */
  LW.an('doc-geaendert', function () { if (zs) zsAbbrechen(true); });
  LW.an('doc-geladen', function () { if (zs) zsAbbrechen(true); });
  LW.an('modus', function () { if (zs) zsAbbrechen(true); });

  /* ---------- Das Werkzeug «Bilder» ---------- */
  function ersetzenWaehlen(z) {
    if (!pruefeBearbeiten() || !meldeZiel(z)) return false;
    bleibt(dateiWaehlen().then(function (f) { if (f) return B.ersetze(z, f, f.name); })).then(null, fehler);
    return true;
  }
  function freiWaehlen() {
    if (!pruefeBearbeiten()) return false;
    dateiWaehlen().then(function (f) { if (f) return B.freiEinfuegen(f, f.name); }).then(null, fehler);
    return true;
  }
  function werkzeugDialog(arg) {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var z = ziel(arg), doc = LW.zustand.doc, ort = doc.art === 'praesentation' ? 'Folie' : 'Seite';
    var sperre = !z ? 'Wähle zuerst ein Bild.' : z.fremd ? 'Dieses Bild trägt Zusatzdaten («' + z.fremd + '»). Ändere es mit dem Werkzeug, mit dem du es gemacht hast.' : null;
    var dlg;
    function knopf(id, text, aktion, grund) {
      var b = el('button', { type: 'button', class: 'lw-knopf', data: { aktion: id }, text: text });
      if (grund) { b.setAttribute('aria-disabled', 'true'); b.title = grund; }
      b.addEventListener('click', function () {
        if (grund) { ui.toast(grund, 'hinweis'); return; }
        dlg.schliessen(); aktion();
      });
      return b;
    }
    if (z && z.art === 'block' && !z.fremd) halte(z);
    var gew = el('div', { class: 'lw-bw-knoepfe' }, [
      knopf('ersetzen', 'Bild ersetzen …', function () { ersetzenWaehlen(z); }, sperre),
      knopf('zuschneiden', 'Zuschneiden mit der Maus', function () { zuschneidenMaus(z); }, sperre),
      knopf('prozent', 'Zuschneiden mit Prozentwerten …', function () { zuschneidenDialog(z); }, sperre),
      knopf('links', 'Nach links drehen', function () { B.drehe(z, 'links').then(null, fehler); }, sperre),
      knopf('rechts', 'Nach rechts drehen', function () { B.drehe(z, 'rechts').then(null, fehler); }, sperre),
      knopf('verhaeltnis', 'Originalverhältnis wiederherstellen', function () { B.verhaeltnis(z).then(null, fehler); }, sperre || (z.art !== 'frei' ? 'Ein Bild im Text behält sein Verhältnis von selbst.' : null)),
      knopf('alt', 'Alternativtext, rein dekorativ …', function () { altDialog(z); }, sperre),
      knopf('loesen', 'Bild vom Text lösen (frei platzieren)', function () { B.loese(z); }, sperre || (z.art !== 'block' ? 'Dieses Bild ist schon frei platziert.' : null)),
      knopf('einsetzen', 'Bild in den Text setzen', function () { B.setzeInText(z); }, sperre || (z.art !== 'frei' ? 'Dieses Bild steht schon im Text.' : null))
    ]);
    var name = !z ? null : z.art === 'frei' ? 'Freies Bild auf der ' + ort : 'Bild im Text';
    var inhalt = el('div', { class: 'lw-feldgruppe lw-bw' }, [
      el('h3', { text: 'Bild aus einer Datei einfügen' }),
      el('div', { class: 'lw-bw-knoepfe' }, [
        knopf('im-text', 'Im Text', function () { halteEnde(false); LW.fuehreAus('bild.einfuegen'); }),
        knopf('frei', 'Frei auf der ' + ort, function () { halteEnde(false); LW.fuehreAus('bild.frei'); })
      ]),
      el('p', { class: 'lw-text-leise', text: 'Im Text wandert das Bild mit den Wörtern. Frei kannst du es überall auf der ' + ort + ' hinziehen.' }),
      el('h3', { text: 'Gewähltes Bild' }),
      el('p', { class: 'lw-text-leise', data: { feld: 'gewaehlt' }, text: !z ? 'Kein Bild gewählt. Schliesse den Dialog, klicke ein Bild an und öffne ihn wieder.' : name + (z.fremd ? ' (mit Zusatzdaten, hier nicht änderbar)' : ' ist gewählt.') }),
      gew
    ]);
    dlg = ui.dialog({ titel: 'Bilder', inhalt: inhalt, breite: 520, klasse: 'lw-dialog--bild', knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }
  B.werkzeug = werkzeugDialog;

  /* ---------- Befehle ---------- */
  var AKTIV = function () { return O.grund(); };
  LW.befehl('bild.werkzeug', { titel: 'Bilder: einfügen, ersetzen, zuschneiden, drehen', funktion: 'P12', aktiv: AKTIV, ausfuehren: function (arg) { return werkzeugDialog(arg); } });
  LW.befehl('bild.frei', { titel: 'Bild frei auf der Seite oder Folie einfügen', aktiv: AKTIV, ausfuehren: function (arg) {
    if (arg && arg.blob) { B.freiEinfuegen(arg.blob, arg.name || 'bild').then(null, fehler); return true; }
    return freiWaehlen();
  } });
  function mitZiel(f) { return function (arg) { var z = ziel(arg); if (!pruefeBearbeiten() || !meldeZiel(z)) return false; if (z.art === 'block') halte(z); return f(z, arg); }; }
  LW.befehl('bild.ersetzen', { titel: 'Bild ersetzen', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return ersetzenWaehlen(z); }) });
  LW.befehl('bild.zuschneiden', { titel: 'Bild zuschneiden: mit der Maus', aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return zuschneidenMaus(z); }) });
  LW.befehl('bild.zuschneiden-prozent', { titel: 'Bild zuschneiden: mit Prozentwerten', aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return zuschneidenDialog(z); }) });
  LW.befehl('bild.drehen', { titel: 'Bild um 90° drehen (arg: links oder rechts)', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z, arg) {
    var r = arg && arg.richtung ? arg.richtung : arg; B.drehe(z, r === 'links' ? 'links' : 'rechts').then(null, fehler); return true; }) });
  LW.befehl('bild.verhaeltnis', { titel: 'Originalverhältnis des Bildes wiederherstellen', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z) { B.verhaeltnis(z).then(null, fehler); return true; }) });
  LW.befehl('bild.loesen', { titel: 'Bild vom Text lösen (frei platzieren)', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return B.loese(z); }) });
  LW.befehl('bild.einsetzen', { titel: 'Bild in den Text setzen', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return B.setzeInText(z); }) });
  LW.befehl('bild.alttext', { titel: 'Alternativtext des Bildes', versteckt: true, aktiv: AKTIV, ausfuehren: mitZiel(function (z) { return altDialog(z); }) });

  /* ---------- Rechtsklick und Doppelklick ---------- */
  O.kontext(function (liste) {
    if (liste.length !== 1 || liste[0].typ !== 'bild' || B.fremd(liste[0], false)) return [];
    var a = { rahmenId: liste[0].id };
    return [
      { text: 'Bild ersetzen …', aktion: function () { LW.fuehreAus('bild.ersetzen', a); } },
      { text: 'Zuschneiden …', aktion: function () { LW.fuehreAus('bild.zuschneiden', a); } },
      { text: 'Zuschneiden mit Prozentwerten …', aktion: function () { LW.fuehreAus('bild.zuschneiden-prozent', a); } },
      { text: 'Nach links drehen', aktion: function () { LW.fuehreAus('bild.drehen', { rahmenId: a.rahmenId, richtung: 'links' }); } },
      { text: 'Nach rechts drehen', aktion: function () { LW.fuehreAus('bild.drehen', { rahmenId: a.rahmenId, richtung: 'rechts' }); } },
      { text: 'Originalverhältnis wiederherstellen', aktion: function () { LW.fuehreAus('bild.verhaeltnis', a); } },
      { text: 'Alternativtext …', aktion: function () { LW.fuehreAus('bild.alttext', a); } },
      { text: 'Bild in den Text setzen', aktion: function () { LW.fuehreAus('bild.einsetzen', a); } }
    ];
  });
  E.kontext(function () {
    var id = E.festGewaehlt();
    if (!id || LW.zustand.modus !== 'bearbeiten') return [];
    var f = LW.block(id);
    if (!f || f.block.typ !== 'bild' || B.fremd(f.block, true)) return [];
    var a = { blockId: id };
    return ['trenner',
      { text: 'Bild ersetzen …', aktion: function () { LW.fuehreAus('bild.ersetzen', a); } },
      { text: 'Zuschneiden …', aktion: function () { LW.fuehreAus('bild.zuschneiden', a); } },
      { text: 'Zuschneiden mit Prozentwerten …', aktion: function () { LW.fuehreAus('bild.zuschneiden-prozent', a); } },
      { text: 'Nach links drehen', aktion: function () { LW.fuehreAus('bild.drehen', { blockId: id, richtung: 'links' }); } },
      { text: 'Nach rechts drehen', aktion: function () { LW.fuehreAus('bild.drehen', { blockId: id, richtung: 'rechts' }); } },
      { text: 'Bild vom Text lösen (frei platzieren)', aktion: function () { LW.fuehreAus('bild.loesen', a); } }];
  });
  LW.an('objekt-doppelklick', function (d) {
    if (!d || d.typ !== 'bild' || LW.zustand.modus !== 'bearbeiten') return;
    var f = O.finde(d.rahmenId);
    if (!f || B.fremd(f.rahmen, false)) return;   // Bilder mit Zusatzfeld gehören dem Modul, das sie gemacht hat
    LW.fuehreAus('bild.werkzeug', { rahmenId: d.rahmenId });
  });

  LW.funktionEcht('P12', 'bild.werkzeug');
})();

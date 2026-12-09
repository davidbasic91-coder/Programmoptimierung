/* == 42-export-pptx.js: «Als PowerPoint speichern» (P27). Besitzer: Paket PowerPoint-Export == */
(function () {
  'use strict';
  var LW = window.LW;
  LW.pptx = LW.pptx || {};

  /* Schriftart in der Datei: bewusst «Arial». Sie ist auf jedem Rechner mit PowerPoint vorhanden;
     «Inter» (Schrift der Seite) wäre dort nicht installiert und würde ersetzt, was den Umbruch verschiebt. */
  var SCHRIFT = 'Arial';
  /* Runde 3: Schrift für Text ausserhalb der Absätze (Tabellen, Kästen, Kopf-/Fusszeile, Fussnoten, Felder, Verzeichnis, Formen, Foliennummer):
     die Schrift der Vorlage «Standard». Ohne Vorlagenpaket ist sie Inter, also wie bisher Arial. Gesetzt in LW.pptx.erzeuge. */
  var TEXT_SCHRIFT = SCHRIFT;

  /* PptxGenJS 3.12.0 mit JSZip. Die Datei liegt bei der Seite (kein Netz nötig). Geladen wird erst beim Export. */
  var BIB_URLS = ['lib/pptxgen.bundle.js'];

  /* Sprache der Textläufe: doc.sprache (Vorgabe de-CH); wird beim Erzeugen gesetzt. Meldungen: Dinge, die nicht oder nur als Platzhalter ankamen. */
  var SPR = 'de-CH';
  var meldungen = [];
  var INDEX = null;   // LW.dossier.index des aufgelösten Dokuments: Foliennummer je Block, Abbildungsnummern

  /* Textmarker-Farben (Hex ohne #) */
  var MARKER = { gelb: 'FFF176', gruen: 'A5D6A7', blau: '90CAF9', rosa: 'F8BBD0', orange: 'FFCC80' };

  /* Tabellen wie auf der Seite (siehe 40-seite.css) */
  var TAB = { groesse: 10, zeilenhoehe: 1.35, farbe: '2C100E', rand: '8C6542', kopfFlaeche: 'EFE6D8', randPt: 0.5, polsterPt: 4.3 };

  /* Tabellenfarben: mit Design (doc.farben) aus den Rollen Text, Linie, Fläche; ohne Design fest wie auf der Seite */
  function tabFarben(doc) {
    if (!doc || !doc.farben) return { farbe: TAB.farbe, rand: TAB.rand, kopfFlaeche: TAB.kopfFlaeche };
    return { farbe: hexOhne(LW.farbe(doc, '@text', '#' + TAB.farbe), TAB.farbe), rand: hexOhne(LW.farbe(doc, '@linie', '#' + TAB.rand), TAB.rand),
      kopfFlaeche: hexOhne(LW.farbe(doc, '@flaeche', '#' + TAB.kopfFlaeche), TAB.kopfFlaeche) };
  }
  function mmZuIn(mm) { return (+mm || 0) / 25.4; }
  function hexOhne(f, ersatz) {
    var s = String(f || '').replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    return /^[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : ersatz;
  }
  /* ---------- Runde 3: Stil des Dokuments (doc.stil) und neue Felder der Formatvorlage ----------
     Farbe: '#RRGGBB', '@rolle' oder '~tonname'; aufgelöst mit LW.stilFarbe (Paket editor), fehlt sie, mit derselben Regel hier. */
  function stilFarbe(doc, wert, ersatz) {
    if (LW.stilFarbe) { try { return LW.stilFarbe(doc, wert, ersatz); } catch (e) { /* unten selbst */ } }
    if (typeof wert === 'string' && wert.charAt(0) === '~') { var t = (doc && doc.stil && doc.stil.toene) || {}; wert = t[wert.slice(1)]; }
    return LW.farbe ? LW.farbe(doc, wert, ersatz) : ersatz;
  }
  function farbHex(doc, wert, ersatz) {
    if (wert == null || wert === '') return ersatz;
    if (typeof wert === 'string' && /^[@~]/.test(wert)) { var f = stilFarbe(doc, wert, null); return f ? hexOhne(f, ersatz) : ersatz; }
    return hexOhne(wert, ersatz);
  }
  function stilTeil(doc, teil) {
    var s = doc && doc.stil;
    return s && typeof s === 'object' && s[teil] && typeof s[teil] === 'object' ? s[teil] : null;
  }
  function zahl(w) { var n = +w; return typeof w !== 'boolean' && w !== null && w !== '' && isFinite(n) ? n : null; }
  /* Runde 7 (EX-NF03): Rahmen mit Objektformat (rahmen.objektformat) bekommen die Werte des Formats, wie im Editor (LW.rahmenMitFormat, 06c-kaskade.js): bei Formen
     fuellung, linie, linienbreite (formAufFolie liest sie), sonst stil/einpassen. Eine Kopie des Dokuments nur dort, wo es etwas zu tun gibt; ohne Formate
     oder ohne Rahmen mit Format kommt dasselbe Dokument zurück (Ausgabe unverändert). Gilt für Folien und Folienmaster-Elemente. */
  function formateAufloesen(doc) {
    if (!doc || !LW.rahmenMitFormat || !doc.objektformate || typeof doc.objektformate !== 'object' || !Object.keys(doc.objektformate).length) return doc;
    var hat = false;
    function ma(l) { return (l || []).map(function (r) { if (r && r.objektformat) { hat = true; return LW.rahmenMitFormat(doc, r); } return r; }); }
    var c = Object.assign({}, doc);
    c.seiten = (doc.seiten || []).map(function (s) { if (!s || !s.rahmen) return s; var k = Object.assign({}, s); k.rahmen = ma(s.rahmen); return k; });
    if (doc.master && Array.isArray(doc.master.elemente)) c.master = Object.assign({}, doc.master, { elemente: ma(doc.master.elemente) });
    return hat ? c : doc;
  }
  /* Schrift der Formatvorlage als Name in der Datei; Inter (nicht in Office) wird Arial wie bisher */
  function schriftName(name) { return (!name || /^inter$/i.test(String(name).trim())) ? SCHRIFT : String(name); }
  /* Was PptxGenJS nicht schreibt (Grossbuchstaben, Kapitälchen, Farbe des Aufzählungszeichens), trägt der Lauf als Marke in «lang»;
     beim Nachziehen wird daraus lang="<Sprache>" cap="all|small" bzw. <a:buClr> im Absatz (markenNachziehen). */
  var LISTE_FARBE = null;
  /* einzugNr: Index in EINZUEGE (Einzüge des Absatzes in EMU), wird beim Nachziehen zu marL/marR/indent im <a:pPr> */
  function marke(o, versal, bulletFarbe, einzugNr) {
    var f = (versal === 'gross' ? 'g' : versal === 'kapitaelchen' ? 'k' : '') + (bulletFarbe ? 'b' : '') + (einzugNr != null ? 'e' + einzugNr : '');
    if (f) o.lang = 'x-lwm-' + f;
  }
  var EINZUEGE = [];
  var EMU_MM = 36000;

  function dateiName(titel, fassung) {
    var n = String(titel || '').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
    return (n || 'Ohne Titel') + (fassung ? ' (' + fassung + ')' : '') + '.pptx';
  }

  /* ---------- Inline-HTML in Textläufe ---------- */
  /* Ergebnis: Liste aus { text, st } oder { br: true }; st = Zeichenformat dieses Stücks. */
  function zerlege(html) {
    var t = document.createElement('template');
    t.innerHTML = LW.saeubern(html || ''); // zur Sicherheit nochmals durch die Whitelist; Entitäten löst der Parser auf
    // Etappe 6: Marken von Kommentaren gehören nicht in die PowerPoint-Datei. Hülle auflösen, Text bleibt: die Datei ist gleich wie ohne Marke.
    var marken = t.content.querySelectorAll('span[data-lw-kommentar]');
    if (marken.length) {
      Array.prototype.forEach.call(marken, function (sp) {
        sp.removeAttribute('data-lw-kommentar');
        if (sp.attributes.length) return;
        var e = sp.parentNode; while (sp.firstChild) e.insertBefore(sp.firstChild, sp); e.removeChild(sp);
      });
      t.content.normalize();
    }
    var aus = [];
    function geh(knoten, st) {
      Array.prototype.forEach.call(knoten.childNodes, function (k) {
        if (k.nodeType === 3) {
          var tx = k.nodeValue.replace(/[\r\n]+/g, ' ');
          if (tx) aus.push({ text: tx, st: st });
          return;
        }
        if (k.nodeType !== 1) return;
        var tag = k.nodeName.toLowerCase(), n = Object.assign({}, st);
        if (tag === 'br') { aus.push({ br: true }); return; }
        if (tag === 'b' || tag === 'strong') n.fett = true;
        else if (tag === 'i' || tag === 'em') n.kursiv = true;
        else if (tag === 'u') n.unter = true;
        else if (tag === 's' || tag === 'strike' || tag === 'del') n.streich = true;
        else if (tag === 'sup') { n.hoch = true; n.tief = false; }
        else if (tag === 'sub') { n.tief = true; n.hoch = false; }
        else if (tag === 'mark') n.marker = MARKER[k.getAttribute('data-farbe')] || MARKER.gelb;
        else if (tag === 'a') {
          var href = k.getAttribute('href') || '';
          if (/^(https?:|mailto:)/i.test(href)) n.link = href;
          else if (href.charAt(0) === '#' && INDEX && INDEX.seiteVon[href.slice(1)]) n.folie = INDEX.seiteVon[href.slice(1)];   // Sprung zu einem Block: Link auf die Folie
        } else if (tag === 'span') {
          var tf = hexOhne(k.getAttribute('data-tf'), null);
          if (tf) n.farbe = tf;
          if (k.hasAttribute('data-fmt') && k.style) {   // direkte Formatierung (Modul direktformat)
            var ff = String(k.style.fontFamily || '').split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim();
            if (ff) n.schrift = /^inter$/i.test(ff) ? SCHRIFT : ff;   // Inter ist in Office nicht da: Arial
            if (parseFloat(k.style.fontSize) > 0) n.groesse = parseFloat(k.style.fontSize);
            var fc = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(k.style.color || '');
            if (fc) n.farbe = [fc[1], fc[2], fc[3]].map(function (z) { return ('0' + (+z).toString(16)).slice(-2); }).join('').toUpperCase();
          }
          if (k.hasAttribute('data-lw-fn')) { n.hoch = true; n.tief = false; }   // Fussnotenziffer hochgestellt
          else if (k.hasAttribute('data-lw-ref') && INDEX && INDEX.seiteVon[k.getAttribute('data-lw-ref')]) n.folie = INDEX.seiteVon[k.getAttribute('data-lw-ref')];   // Querverweis: Link auf die Folie
        }
        geh(k, n);
      });
    }
    geh(t.content, {});
    return aus;
  }

  /* Link eines Textstücks: Adresse oder Sprung auf eine Folie */
  function linkVon(st) { return st.link ? { url: st.link } : st.folie ? { slide: st.folie } : null; }

  /* '3.' -> 3, 'c)' -> 3 */
  function nummerWert(z) {
    var m = /^(\d+)/.exec(z || '');
    if (m) return parseInt(m[1], 10);
    var s = String(z || '').replace(/[^a-z]/g, ''), n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 96);
    return n || 1;
  }

  /* Ein Absatz (Block) -> { laeufe: [PptxGenJS-Textläufe], hoehePt, ... }. Absatzeigenschaften stehen am ersten Lauf.
     inBox (Runde 3): der Absatz steht allein in einem Textfeld mit Fläche oder Linien (dekoAbsatz); das Feld liegt schon zwischen den Einzügen,
     und «davor»/«danach» stehen ausserhalb des Felds. */
  function absatz(doc, block, erster, breitePt, zeichen0, inBox) {
    var v = doc.vorlagen[block.vorlage] || doc.vorlagen.standard || {};
    var groesse = +v.groesse || 11, zh = +v.zeilenhoehe || 1.4;
    var farbe = farbHex(doc, v.farbe, '2C100E');
    var stuecke = zerlege(block.html);
    // Runde 3: Schrift der Vorlage (Name), Laufweite, Unterstreichung, Versalien; Nummer einer gezählten Überschrift als Text davor
    var vSchrift = schriftName(v.schrift), vLauf = zahl(v.laufweite), istListe = !!(block.liste && block.liste.art);
    // Einzüge der Vorlage (mm): links, rechts, erste Zeile (negativ = hängend). Hängend und gezählt: Tabulator nach der Nummer (wie Word)
    var eL = zahl(v.einzugLinks) || 0, eR = zahl(v.einzugRechts) || 0, eE = zahl(v.einzugErste) || 0;
    if (NUMMERN && NUMMERN[block.id]) stuecke.unshift({ text: NUMMERN[block.id] + (eE < 0 ? '\t' : ' '), st: {} });
    var einzugNr = null;
    if (eL || eR || eE) {
      var ez;
      if (inBox) { var links0 = Math.min(eL, eL + eE); ez = { marL: eL - links0, marR: 0, indent: eE }; }
      else ez = { marL: eL, marR: eR, indent: eL + eE < 0 ? -eL : eE };
      ez.liste = !!(block.liste && block.liste.art);
      if (ez.marL || ez.marR || ez.indent) { EINZUEGE.push(ez); einzugNr = EINZUEGE.length - 1; }
    }
    var zhAbs = +block.zeilenhoehe > 0 ? +block.zeilenhoehe : zh, groesseMax = groesse;   // direkter Zeilenabstand und direkte Schriftgrössen
    stuecke.forEach(function (x) { if (x.st && x.st.groesse > groesseMax) groesseMax = x.st.groesse; });
    var laeufe = [], weich = false, zeichen = 0, umbrueche = 0;
    function lauf(text, st, soft) {
      var o = { lang: SPR, fontFace: st.schrift || vSchrift, fontSize: st.groesse || groesse, color: st.farbe || farbe };
      if (v.fett || st.fett) o.bold = true;
      if (v.kursiv || st.kursiv) o.italic = true;
      if (st.unter || v.unterstrichen === true) o.underline = { style: 'sng' };
      if (vLauf) o.charSpacing = vLauf;
      marke(o, v.versal, istListe && LISTE_FARBE, einzugNr);
      if (st.streich) o.strike = 'sngStrike';
      if (st.hoch) o.superscript = true;
      if (st.tief) o.subscript = true;
      if (st.marker) o.highlight = st.marker;
      if (linkVon(st)) o.hyperlink = linkVon(st);
      if (soft) o.softBreakBefore = true;
      laeufe.push({ text: text, options: o });
    }
    stuecke.forEach(function (s) {
      if (s.br) {
        if (!laeufe.length) lauf(' ', {}, false); // ein Zeilenumbruch am Anfang braucht ein Stück davor
        weich = true; umbrueche += 1; return;
      }
      lauf(s.text, s.st, weich); weich = false; zeichen += s.text.length;
    });
    if (weich) lauf(' ', {}, true);
    if (!laeufe.length) lauf('', {}, false); // leerer Absatz behält seine Schriftgrösse
    var p = laeufe[0].options;
    p.breakLine = false;
    p.align = { mitte: 'center', rechts: 'right', block: 'justify' }[block.ausrichtung || v.ausrichtung] || 'left';   // Ausrichtung am Block gewinnt, sonst die der Vorlage
    p.lineSpacing = Math.round(groesseMax * zhAbs * 10) / 10;   // feste Zeilenhöhe in pt, wie auf der Seite (CSS: Faktor × Schriftgrösse; bei direkter Grösse die grösste im Absatz)
    p.paraSpaceBefore = (erster || inBox) ? 0 : (+v.davor || 0);       // erster Absatz im Rahmen: kein Abstand davor (wie auf der Seite)
    p.paraSpaceAfter = inBox ? 0 : (+v.danach || 0);
    var einzug = 0;
    if (block.liste && block.liste.art) {
      var e = Math.max(0, Math.min(3, block.liste.ebene || 0));
      if (block.liste.art === 'nummer') {
        // Zählung wie auf der Seite (LW.listenZeichen). Startwert je Absatz setzen: PowerPoint und LibreOffice zählen sonst nicht gleich weiter.
        p.bullet = { type: 'number', style: e === 1 ? 'alphaLcParenR' : 'arabicPeriod', indent: 20, numberStartAt: nummerWert(zeichen0) };
      }
      else p.bullet = { characterCode: zeichenCode(LISTE_ZEICHEN[e]) || ['2022', '2013', '25E6', '25AA'][e], indent: 20 };
      if (e > 0) p.indentLevel = e;
      einzug = 20 * (e + 1);
    }
    laeufe[laeufe.length - 1].options.breakLine = true;
    // Höhe schätzen (nur für die Lage von Tabellen): mittlere Zeichenbreite 0,5 × Schriftgrösse
    var proZeile = Math.max(1, (breitePt - einzug - (inBox ? 0 : (eL + eR) * 72 / 25.4)) / (groesseMax * (v.versal === 'gross' ? 0.62 : 0.5)));
    var zeilen = Math.max(1, Math.ceil(zeichen / proZeile)) + umbrueche;
    var textPt = zeilen * groesseMax * zhAbs, davorPt = erster ? 0 : (+v.davor || 0), danachPt = +v.danach || 0;
    return { laeufe: laeufe, hoehePt: textPt + (inBox ? 0 : davorPt + danachPt), titel: (+v.ebene || 0) > 0, textPt: textPt, davorPt: davorPt, danachPt: danachPt };
  }

  /* ---------- Runde 3: Absatz mit Fläche oder Linien (Felder flaeche, innen, linieOben, linieUnten, linieLinks) ----------
     PowerPoint kennt keine Absatzrahmen und keine Absatzschattierung. Nächstes Gegenstück: Der Absatz steht in einem eigenen Textfeld,
     dahinter ein Rechteck in der Flächenfarbe, die Linien sind Linienformen an den Kanten. Lage und Höhe sind geschätzt (wie bei Tabellen). */
  function dekoLinie(doc, l, innen) {
    if (!l || typeof l !== 'object') return null;
    var b = zahl(l.breite); if (b === null) b = 0.5;
    if (!(b > 0)) return null;
    var ab = zahl(l.abstand); if (ab === null) ab = innen || 0;
    return { b: b, ab: Math.max(0, ab), farbe: farbHex(doc, l.farbe, '2C100E'), strich: l.stil === 'gestrichelt' ? 'dash' : 'solid' };
  }
  function dekoVon(doc, v) {
    if (!v) return null;
    var innen = Math.max(0, zahl(v.innen) || 0), fl = v.flaeche ? farbHex(doc, v.flaeche, null) : null;
    var d = { fl: fl, oben: dekoLinie(doc, v.linieOben, innen), unten: dekoLinie(doc, v.linieUnten, innen), links: dekoLinie(doc, v.linieLinks, innen), innen: innen };
    return (d.fl || d.oben || d.unten || d.links) ? d : null;
  }
  /* Formen hinter dem Text zeichnen. x, w: Kasten zwischen den Einzügen (Zoll); y0: obere Kante; textPt: Höhe des Texts.
     Rückgabe: Polster (pt) oben, unten, links, rechts zwischen Kante und Text. */
  function dekoFormen(folie, d, x, w, y0, textPt) {
    var flP = d.fl ? d.innen : 0;
    var pad = { o: d.oben ? d.oben.b + d.oben.ab : flP, u: d.unten ? d.unten.b + d.unten.ab : flP, l: d.links ? d.links.b + d.links.ab : flP, r: flP };
    var hPt = pad.o + textPt + pad.u;
    if (d.fl) {
      var fo = d.oben ? d.oben.b : 0, fu = d.unten ? d.unten.b : 0, fl0 = d.links ? d.links.b : 0;
      folie.addShape('rect', { x: x + fl0 / 72, y: y0 + fo / 72, w: Math.max(0.01, w - fl0 / 72), h: Math.max(0.01, (hPt - fo - fu) / 72), fill: { color: d.fl }, line: { type: 'none' }, objectName: 'Absatz Fläche' });
    }
    var strich = function (l, o) { o.line = { color: l.farbe, width: l.b, dashType: l.strich }; folie.addShape('line', o); };
    if (d.oben) strich(d.oben, { x: x, y: y0 + d.oben.b / 144, w: w, h: 0, objectName: 'Absatz Linie oben' });
    if (d.unten) strich(d.unten, { x: x, y: y0 + (hPt - d.unten.b / 2) / 72, w: w, h: 0, objectName: 'Absatz Linie unten' });
    if (d.links) strich(d.links, { x: x + d.links.b / 144, y: y0, w: 0, h: hPt / 72, objectName: 'Absatz Linie links' });
    return pad;
  }
  /* Ein Absatz mit Fläche/Linien als eigenes Textfeld. Rückgabe: verbrauchte Höhe (Zoll), inklusive «davor» und «danach». */
  function dekoAbsatz(folie, doc, e, x, y, w, erster, link) {
    var v = doc.vorlagen[e.b.vorlage] || doc.vorlagen.standard || {}, d = dekoVon(doc, v);
    var eL = zahl(v.einzugLinks) || 0, eR = zahl(v.einzugRechts) || 0, eE = zahl(v.einzugErste) || 0, l0 = Math.min(eL, eL + eE);
    var bx = x + mmZuIn(l0), bw = Math.max(0.05, w - mmZuIn(l0) - mmZuIn(eR));
    var flP = d.fl ? d.innen : 0, padL = d.links ? d.links.b + d.links.ab : flP;
    var a = absatz(doc, e.b, erster, Math.max(10, bw * 72 - padL - flP), e.z, true);
    var y0 = y + a.davorPt / 72, pad = dekoFormen(folie, d, bx, bw, y0, a.textPt);
    var opt = textOpt(bx + pad.l / 72, y0 + pad.o / 72, Math.max(0.05, bw - (pad.l + pad.r) / 72), Math.max(0.05, a.textPt / 72));
    opt.objectName = 'Absatz';
    if (link) feldLink(opt, a.laeufe, link);
    folie.addText(a.laeufe, opt);
    return (a.davorPt + pad.o + a.textPt + pad.u + a.danachPt) / 72;
  }

  /* Runde 3: Aufzählungszeichen aus doc.stil.liste.zeichen (je Ebene ein Zeichen) als Zeichencode für PptxGenJS */
  var LISTE_ZEICHEN = [], NUMMERN = null;
  function zeichenCode(z) {
    if (typeof z !== 'string' || !z) return null;
    var h = z.codePointAt(0).toString(16).toUpperCase();
    return h.length < 4 ? ('0000' + h).slice(-4) : h;
  }

  /* ---------- Tabelle ---------- */
  /* Runde 3: Tabellenfarben aus doc.stil.tabelle. Die Stile gl, up, fill, ampel übernehmen nur Linienfarbe und -breite (Ergänzung 7). */
  /* Runde 7 (EX-NF03): wirksame Werte des Tabellenformats (Format, darüber block.abw und block.stil) oder null, wenn die Tabelle weder Format noch eigene Werte hat */
  function tabWerte(doc, block) {
    if (!block || !(block.format || block.abw) || !LW.wirksamWerte) return null;
    return LW.wirksamWerte(doc, block, 'tabelle').werte;
  }
  function tabStil(doc, block) {
    var TF = tabFarben(doc), T = stilTeil(doc, 'tabelle'), W = tabWerte(doc, block);
    TF.randPt = TAB.randPt; TF.kopfText = null; TF.band = null; TF.nurWaagrecht = false;
    if (W) {   // Format und eigene Werte der Tabelle gehen vor doc.stil.tabelle
      var T2 = Object.assign({}, T || {});
      ['kopf', 'kopfText', 'band', 'linie', 'linienbreite', 'nurWaagrecht'].forEach(function (n) { if (n in W) T2[n] = W[n]; });
      T = T2;
      if ('linienbreite' in W && +W.linienbreite === 0) TF.ohneLinien = true;
    }
    if (!T) return TF;
    if (T.linie) TF.rand = farbHex(doc, T.linie, TF.rand);
    var lb = zahl(T.linienbreite); if (lb > 0) TF.randPt = lb;
    if ((W && W.stil !== undefined ? W.stil : block && block.stil) && (W && W.stil !== undefined ? W.stil : block && block.stil) !== 'standard') return TF;
    if (T.kopf) TF.kopfFlaeche = farbHex(doc, T.kopf, TF.kopfFlaeche);
    if (T.kopfText) TF.kopfText = farbHex(doc, T.kopfText, null);
    if (T.band) TF.band = farbHex(doc, T.band, null);
    TF.nurWaagrecht = T.nurWaagrecht === true;
    return TF;
  }
  /* Runde 7 (EX-NF03): Aussehen der Zelle aus Tabellen- und Zellenformat (zs.zf aus LW.tabellen.zellStil); null, wenn die Zelle kein Format und keine eigenen Werte hat.
     { fill: undefined (bisherige Reihenfolge) | null (keine Füllung) | hex, color: hex|null, bold: undefined|bool, align: 'left'|'center'|'right'|null, valign: 'top'|'middle'|'bottom'|null,
       linie: hex|null, linienbreite: pt|null, innenV, innenH: mm|null }. Reihenfolge der Füllung wie im Editor: Füllung der Zelle, Kopf, Streifen, Füllung der Tabelle. */
  var SENKR_P = { oben: 'top', mitte: 'middle', unten: 'bottom' }, AUSR_P = { links: 'left', mitte: 'center', rechts: 'right' };
  function zellPlan(doc, block, r, c, TF, zs) {
    var zf = zs && zs.zf; if (!zf) return null;
    var q = zf.quelle || {}, kopfN = Math.min(block.kopfzeilen || 0, (block.zeilen || []).length), istKopf = r < kopfN;
    var p = { fill: undefined, color: null, bold: undefined, align: null, valign: null, linie: null, linienbreite: null, innenV: null, innenH: null };
    if (q.fuellung === 'zelle') p.fill = farbHex(doc, zf.fuellung, null);
    else if (q.fuellung === 'tabelle' && !istKopf && TF.band && (r - kopfN) % 2 === 1) p.fill = TF.band;
    if (zf.farbe) p.color = farbHex(doc, zf.farbe, null);
    if (q.fett === 'zelle') p.bold = zf.fett === true;
    if (zf.ausrichtung && (q.ausrichtung === 'zelle' || !zs.ausrichtung) && AUSR_P[zf.ausrichtung]) p.align = AUSR_P[zf.ausrichtung];
    if (zf.senkrecht && SENKR_P[zf.senkrecht]) p.valign = SENKR_P[zf.senkrecht];
    if (zf.linie) p.linie = farbHex(doc, zf.linie, null);
    if (zf.linienbreite != null && isFinite(+zf.linienbreite)) p.linienbreite = +zf.linienbreite;
    if (zf.innenV != null && isFinite(+zf.innenV)) p.innenV = +zf.innenV;
    if (zf.innenH != null && isFinite(+zf.innenH)) p.innenH = +zf.innenH;
    return p;
  }
  function tabelle(doc, block, rahmenBreiteIn) {
    var TF = tabStil(doc, block);
    var sp = (block.spalten && block.spalten.length) ? block.spalten : (block.zeilen[0] || []).map(function () { return 1; });
    var summe = sp.reduce(function (a, b) { return a + b; }, 0) || 1;
    var colW = sp.map(function (a) { return rahmenBreiteIn * a / summe; });
    var kopf = block.kopfzeilen || 0, hoeheIn = 0, rowH = [];
    var zeilen = [];
    (block.zeilen || []).forEach(function (zeile, r) {
      var zellen = [], maxPt = TAB.groesse * TAB.zeilenhoehe, minMm = 0, padPt = TAB.polsterPt;
      zeile.forEach(function (z, c) {
        if (!z || z.weg) return;
        var istKopf = r < kopf, zs = LW.tabellen.zellStil(block, r, c, doc);   // Tabellenstil (Paket T); Runde 7: mit zs.zf (Tabellen- und Zellenformat)
        var zp = zellPlan(doc, block, r, c, TF, zs);   // null ohne Format und eigene Werte: dann alles wie bisher
        var stuecke = zerlege(z.html), laeufe = [], weich = false, zeichen = 0;
        stuecke.forEach(function (s) {
          if (s.br) { if (!laeufe.length) laeufe.push({ text: ' ', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: TAB.groesse } }); weich = true; return; }
          var st = s.st, o = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: TAB.groesse, color: st.farbe || (zp && zp.color) || (istKopf && TF.kopfText) || TF.farbe };
          if ((zp && zp.bold !== undefined ? zp.bold : (istKopf || zs.fett)) || st.fett) o.bold = true;
          if (st.kursiv) o.italic = true;
          if (st.unter) o.underline = { style: 'sng' };
          if (st.streich) o.strike = 'sngStrike';
          if (st.hoch) o.superscript = true;
          if (st.tief) o.subscript = true;
          if (st.marker) o.highlight = st.marker;
          if (linkVon(st)) o.hyperlink = linkVon(st);
          if (weich) o.softBreakBefore = true;
          weich = false; zeichen += s.text.length;
          laeufe.push({ text: s.text, options: o });
        });
        if (!laeufe.length) laeufe.push({ text: '', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: TAB.groesse } });
        if (zs.ampel) laeufe.unshift({ text: zs.ampel.form + ' ' + zs.ampel.text + ' ', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: TAB.groesse, color: TF.farbe, bold: true } });
        laeufe[0].options.lineSpacing = Math.round(TAB.groesse * TAB.zeilenhoehe * 10) / 10;
        var cs = Math.max(1, z.cs || 1), rs = Math.max(1, z.rs || 1);
        var breiteIn = 0; for (var k = c; k < c + cs && k < colW.length; k++) breiteIn += colW[k];
        var proZeile = Math.max(1, (breiteIn * 72 - 2 * TAB.polsterPt) / (TAB.groesse * 0.5));
        var zl = Math.max(1, Math.ceil(zeichen / proZeile));
        if (rs === 1) maxPt = Math.max(maxPt, zl * TAB.groesse * TAB.zeilenhoehe);
        var opt = { valign: 'top', border: { type: zs.gestrichelt ? 'dash' : 'solid', pt: TF.randPt, color: TF.rand } };
        if (TF.ohneLinien) opt.border = { type: 'none' };
        if (zp && (zp.linie || zp.linienbreite !== null) && opt.border.type !== 'none') {   // Linie der Zelle (oder der Tabelle, über das Zellenformat)
          if (zp.linienbreite !== null && zp.linienbreite <= 0) opt.border = { type: 'none' };
          else opt.border = { type: opt.border.type, pt: zp.linienbreite > 0 ? zp.linienbreite : opt.border.pt, color: zp.linie || opt.border.color };
        }
        if (TF.nurWaagrecht) { var bw = opt.border, kein = { type: 'none' }; opt.border = [bw, kein, bw, kein]; }   // oben, rechts, unten, links
        if (zs.ausrichtung === 'center') opt.align = 'center';
        if (zp) {
          if (zp.align) opt.align = zp.align;
          if (zp.valign) opt.valign = zp.valign;
          if (zp.innenV !== null || zp.innenH !== null) {   // PptxGenJS: Rand der Zelle in pt (oben, rechts, unten, links), ab 1 pt gilt die Zahl als pt
            var mv = zp.innenV !== null ? Math.max(1, zp.innenV * 72 / 25.4) : TAB.polsterPt, mh = zp.innenH !== null ? Math.max(1, zp.innenH * 72 / 25.4) : TAB.polsterPt;
            opt.margin = [mv, mh, mv, mh]; if (zp.innenV !== null && mv > padPt) padPt = mv;
          }
        }
        if (zs.minHoeheMm > minMm) minMm = zs.minHoeheMm;
        if (cs > 1) opt.colspan = cs;
        if (rs > 1) opt.rowspan = rs;
        if (zp && zp.fill !== undefined) { if (zp.fill) opt.fill = { color: zp.fill }; }   // Füllung der Zelle (null = keine) oder Streifen vor der Füllung der Tabelle
        else if (istKopf) opt.fill = { color: TF.kopfFlaeche };
        else if (zs.fuellung) opt.fill = { color: zs.fuellung };
        else if (TF.band && (r - kopf) % 2 === 1) opt.fill = { color: TF.band };   // Runde 3: jede zweite Zeile
        zellen.push({ text: laeufe, options: opt });
      });
      zeilen.push(zellen);
      var h = Math.max((maxPt + 2 * padPt) / 72, minMm / 25.4);
      rowH.push(h); hoeheIn += h;
    });
    return { zeilen: zeilen, colW: colW, rowH: rowH, hoeheIn: hoeheIn };
  }

  /* ---------- Feste Blöcke: Bild und Ausfüllfeld ---------- */
  var BILD_NACH = 6 / 72;       // Abstand nach einem Bild, wie auf der Seite (6 pt)
  var FELD_NACH = 3 / 25.4;     // Abstand nach einem Feld (3 mm)
  var FELD_RAND = '6B5548';
  var LEER_ALT = 'LW_LEER_ALT';

  /* Bild: Breite block.b mm, Höhe b × v; Daten aus LW.medien (synchron nicht möglich, darum vorab in «bilder» geholt). */
  function bildAufFolie(pptx, folie, b, x, y, rahmenB, nr) {
    var bw = mmZuIn(+b.b || 60), bh = bw * (+b.v || 0.75);
    if (bw > rahmenB && rahmenB > 0) { bh = bh * rahmenB / bw; bw = rahmenB; }
    var bx = x;
    if (b.ausrichtung === 'mitte') bx = x + (rahmenB - bw) / 2;
    else if (b.ausrichtung === 'rechts') bx = x + rahmenB - bw;
    var alt = b.dekorativ ? '' : String(b.alt || '');
    var altDatei = alt || LEER_ALT;   // PptxGenJS setzt bei leerem Text den Dateinamen ein; die Marke wird beim Nachziehen zu descr=""
    var m = bilder[b.medienId];
    if (m && m.dataUrl) {
      folie.addImage({ data: m.dataUrl, x: bx, y: y, w: bw, h: bh, altText: altDatei });
    } else {
      meldungen.push('Ein Bild auf Folie ' + nr + ' fehlt in der Ablage und ist als leerer Platzhalter eingesetzt.');
      folie.addShape(pptx.ShapeType.rect, { x: bx, y: y, w: bw, h: bh, fill: { color: 'F3EEE6' }, line: { color: '8F3E2E', width: 1, dashType: 'dash' }, altText: alt || 'Bild fehlt' });
      folie.addText([{ text: 'Bild fehlt', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 11, color: '8F3E2E', align: 'center', valign: 'middle' } }], { x: bx, y: y, w: bw, h: bh, margin: 0, valign: 'middle', fit: 'none', autoFit: false });
    }
    var capH = 0, bt = typeof b.beschriftung === 'string' ? b.beschriftung.trim() : '';
    if (bt) {
      // Beschriftung «Abbildung N: Text» unter dem Bild (9 pt, Nummer fett)
      var z = INDEX && INDEX.ziel[b.id], marke = 'Abbildung ' + (z && z.art === 'abbildung' ? z.nr : '') + ': ';
      var zeilen = Math.max(1, Math.ceil((marke.length + bt.length) / Math.max(1, rahmenB * 72 / (9 * 0.5))));
      capH = zeilen * 9 * 1.3 / 72;
      var ba = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 9, color: '2C100E' };
      folie.addText([
        { text: marke, options: Object.assign({}, ba, { bold: true, align: { mitte: 'center', rechts: 'right' }[b.ausrichtung] || 'left', lineSpacing: 11.7 }) },
        { text: bt, options: Object.assign({}, ba, { breakLine: true }) }
      ], Object.assign(textOpt(x, y + bh + 1 / 25.4, rahmenB, capH), { objectName: 'Bildbeschriftung' }));
      capH += 1 / 25.4;
    }
    return bh + BILD_NACH + capH;
  }

  /* ---------- Dossier: Kopf- und Fusszeile, Fussnoten, Verzeichnis ---------- */
  var NOTE_PT = 9, NOTE_ZH = 1.3, NOTE_PAD = 1.5 / 25.4;
  /* Textläufe aus Inline-HTML mit fester Schriftgrösse (ohne Absatzeigenschaften) */
  function einfach(html, gr, farbe, fett) {
    var aus = [];
    zerlege(html).forEach(function (sk) {
      if (sk.br) { aus.push({ text: ' ', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: farbe } }); return; }
      var st = sk.st, o = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: st.farbe || farbe };
      if (fett || st.fett) o.bold = true;
      if (st.kursiv) o.italic = true;
      if (st.unter) o.underline = { style: 'sng' };
      if (st.streich) o.strike = 'sngStrike';
      if (st.hoch) o.superscript = true;
      if (st.tief) o.subscript = true;
      if (linkVon(st)) o.hyperlink = linkVon(st);
      aus.push({ text: sk.text, options: o });
    });
    return aus;
  }
  /* Kopfzeile und Fusszeile: je ein Textfeld links, Mitte, rechts an der Stelle wie auf der Seite */
  function kopfFussFolie(folie, doc, si) {
    if (doc.art !== 'dokument' || !doc.raender) return;
    // K-13: Ränder des Abschnitts der Seite (D.seitenRaender), Kopf/Fuss stehen an ihnen (Entscheid David)
    var D = LW.dossier, kf = D.kopfFuss(doc, si), R = (D.seitenRaender && D.seitenRaender(doc, si)) || doc.raender, breite = doc.format.b - R.l - R.r, sp = (breite - 8) / 3;
    // Runde 3: Grösse, Farbe, Linie und Seitenzahl aus doc.stil.kopfFuss
    var KF = stilTeil(doc, 'kopfFuss'), kfG = KF && zahl(KF.groesse) > 0 ? zahl(KF.groesse) : 9, kfF = KF && KF.farbe ? farbHex(doc, KF.farbe, '6B5548') : '6B5548';
    var kfL = KF && KF.linie && typeof KF.linie === 'object' ? dekoLinie(doc, KF.linie, 0) : null;
    var SZ = KF && KF.seitenzahl && typeof KF.seitenzahl === 'object' ? KF.seitenzahl : null;
    // Rohzeile (mit {seite}) des Abschnitts, erste/gerade Seite schon gewählt (D.kopfFuss), nicht mehr doc.kopfzeile
    var roh = { kopf: kf.rohKopf || {}, fuss: kf.rohFuss || {} };
    [['kopf', 'Kopfzeile', D.kopfOben(doc, R)], ['fuss', 'Fusszeile', D.fussOben(doc, R)]].forEach(function (t) {
      var z = kf[t[0]];
      if (!z) return;
      // Linie: wo 'unten' = unter der Kopfzeile, wo 'oben' = über der Fusszeile (wie am Bildschirm, 06-modell.js stilCss)
      if (kfL && ((t[0] === 'kopf' && KF.linie.wo === 'unten') || (t[0] === 'fuss' && KF.linie.wo !== 'unten'))) {
        var ly = t[0] === 'kopf' ? t[2] + D.KF_HOEHE : t[2];
        folie.addShape('line', { x: mmZuIn(R.l), y: mmZuIn(ly), w: mmZuIn(breite), h: 0, line: { color: kfL.farbe, width: kfL.b, dashType: kfL.strich }, objectName: t[1] + ' Linie' });
      }
      ['links', 'mitte', 'rechts'].forEach(function (k, i) {
        if (!String(z[k] || '').trim()) return;
        var o = textOpt(mmZuIn(R.l + i * (sp + 4)), mmZuIn(t[2]), mmZuIn(sp), mmZuIn(D.KF_HOEHE));
        o.valign = (t[0] === 'fuss' && kfL && KF.linie.wo !== 'unten') ? 'middle' : 'bottom'; o.objectName = t[1] + ' ' + k;
        var basis = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: kfG, color: kfF, align: { links: 'left', mitte: 'center', rechts: 'right' }[k] };
        // Seitenzahl als eigener Lauf: Farbe, fett; der Kasten wird zur Hervorhebung des Laufs (PowerPoint hat keinen Zeichenkasten)
        var teile = SZ && D.kopfFussTeile ? D.kopfFussTeile(doc, roh[t[0]][k], si) : null, laeufe;
        if (teile && teile.length) {
          laeufe = teile.map(function (x) {
            var o2 = Object.assign({}, basis);
            if (x.nr) {
              if (SZ.text) o2.color = farbHex(doc, SZ.text, kfF);
              if (SZ.fett === true) o2.bold = true;
              if (SZ.kasten && farbHex(doc, SZ.kasten, null)) o2.highlight = farbHex(doc, SZ.kasten, null);
              return { text: x.text, options: o2 };
            }
            return { text: x.text, options: o2 };
          });
          if (SZ.kasten && farbHex(doc, SZ.kasten, null)) laeufe = laeufe.reduce(function (a, l) {
            if (l.options.highlight) { var lr = Object.assign({}, l.options); a.push({ text: '\u00A0', options: lr }, l, { text: '\u00A0', options: Object.assign({}, lr) }); } else a.push(l);
            return a;
          }, []);
        } else laeufe = [{ text: String(z[k]), options: basis }];
        folie.addText(laeufe, o);
      });
    });
  }
  /* Die Fussnoten dieser Seite: Höhe schätzen (Zeichen je Zeile aus der Breite) */
  function fussnotenHoehe(noten, breiteIn) {
    if (!noten.length) return 0;
    var cpl = Math.max(1, breiteIn * 72 / (NOTE_PT * 0.5)), pt = 0;
    noten.forEach(function (f) { pt += Math.max(1, Math.ceil((LW.dossier.textOhne(f.html).length + 3) / cpl)) * NOTE_PT * NOTE_ZH + 2; });
    return pt / 72 + NOTE_PAD;
  }
  /* Fussnoten unten im Satzspiegel: ein Textfeld, Ziffer hochgestellt, darüber eine kurze Trennlinie */
  function fussnotenFolie(pptx, folie, noten, haupt, hoeheIn) {
    var x = mmZuIn(haupt.x), w = mmZuIn(haupt.b), unten = mmZuIn(haupt.y + haupt.h), oben = unten - hoeheIn;
    var laeufe = [];
    noten.forEach(function (f) {
      var teil = [{ text: String(f.nr), options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: NOTE_PT, color: '2C100E', superscript: true } },
        { text: ' ', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: NOTE_PT, color: '2C100E' } }].concat(einfach(f.html, NOTE_PT, '2C100E', false));
      if (!f.html || !LW.dossier.textOhne(f.html)) teil.push({ text: 'Fussnote ohne Text', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: NOTE_PT, color: '8A6F63', italic: true } });
      teil[0].options.lineSpacing = Math.round(NOTE_PT * NOTE_ZH * 10) / 10;
      teil[0].options.paraSpaceAfter = 2;
      teil[teil.length - 1].options.breakLine = true;
      laeufe = laeufe.concat(teil);
    });
    folie.addShape(pptx.ShapeType.line, { x: x, y: oben, w: 40 / 25.4, h: 0, line: { color: '6B5548', width: 0.5 }, objectName: 'Fussnotenlinie' });
    var o = textOpt(x, oben + NOTE_PAD, w, Math.max(0.1, hoeheIn - NOTE_PAD));
    o.valign = 'bottom'; o.objectName = 'Fussnoten';
    folie.addText(laeufe, o);
  }
  /* Verzeichnis als Text: Titel fett, je Eintrag «Text [Tabstopp rechts] Seite». PowerPoint hat keine Füllpunkte; die Seitenzahl steht am rechten Rand. */
  function verzeichnisLaeufe(doc, b, breiteIn) {
    var liste = LW.dossier.verzeichnis(doc, b), laeufe = [], pt = 0, farbe = '2C100E';
    if (b.titel) {
      laeufe.push({ text: b.titel, options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 14, color: farbe, bold: true, breakLine: true, lineSpacing: 17.5, paraSpaceAfter: 8 } });
      pt += 17.5 + 8;
    }
    if (!liste.length) {
      laeufe.push({ text: b.art === 'stichwort' ? 'Noch keine Stichworte markiert.' : b.art === 'abbildungen' ? 'Noch keine beschrifteten Abbildungen.' : 'Noch keine Überschriften im Dokument.', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 10, color: '8A6F63', italic: true, breakLine: true } });
      pt += 14;
    }
    liste.forEach(function (e) {
      var gr = e.ebene === 3 ? 10 : 11, einzug = new Array(Math.max(0, e.ebene - 1) * 2 + 1).join('\u2003');
      laeufe.push({ text: einzug + e.text + '\t' + e.seiten.join(', '), options: {
        lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: farbe, bold: b.art !== 'stichwort' && b.art !== 'abbildungen' && e.ebene === 1, breakLine: true,
        lineSpacing: Math.round(gr * 1.5 * 10) / 10, tabStops: [{ position: Math.max(0.5, breiteIn - 0.02), alignment: 'r' }]
      } });
      pt += gr * 1.5 * Math.max(1, Math.ceil((e.text.length + einzug.length + 4) / Math.max(1, breiteIn * 72 / (gr * 0.5))));
    });
    return { laeufe: laeufe, hoehePt: pt + 8 };
  }

  /* Ausfüllfeld: Beschriftung und leerer Kasten (PowerPoint kennt keine ausfüllbaren Felder). */
  function feldAufFolie(pptx, folie, doc, b, x, y, rahmenB) {
    var v = doc.vorlagen.standard || {}, gr = +v.groesse || 11, farbe = hexOhne(v.farbe, '2C100E');
    var zeileIn = gr * (+v.zeilenhoehe || 1.4) / 72, kastenH = 7 / 25.4;
    var art = b.art === 'mehrzeilig' || b.art === 'ankreuz' ? b.art : 'text';
    var text = String(b.beschriftung || '');
    var lauf = function () { return [{ text: text, options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: farbe, bold: !!v.fett, italic: !!v.kursiv } }]; };
    var kasten = function (kx, ky, kw, kh) {
      folie.addShape(pptx.ShapeType.rect, { x: kx, y: ky, w: kw, h: kh, fill: { color: 'FFFFFF' }, line: { color: FELD_RAND, width: 0.85 } });
    };
    if (art === 'ankreuz') {
      var q = 5 / 25.4;
      kasten(x, y + (zeileIn - q) / 2, q, q);
      if (text) folie.addText(lauf(), { x: x + q + 2 / 25.4, y: y, w: Math.max(0.3, rahmenB - q - 2 / 25.4), h: zeileIn, margin: 0, valign: 'middle', fit: 'none', autoFit: false });
      return Math.max(zeileIn, q) + FELD_NACH;
    }
    if (art === 'mehrzeilig') {
      var kh = Math.max(2, Math.min(12, +b.zeilen || 3)) * 7 / 25.4, hv = 0;
      if (text) { folie.addText(lauf(), { x: x, y: y, w: rahmenB, h: zeileIn, margin: 0, valign: 'top', fit: 'none', autoFit: false }); hv = zeileIn + 1 / 25.4; }
      kasten(x, y + hv, rahmenB, kh);
      return hv + kh + FELD_NACH;
    }
    // Textfeld: Beschriftung links, Kasten füllt den Rest der Zeile (mindestens 20 mm)
    var tw = text ? Math.min(rahmenB * 0.6, text.length * gr * 0.58 / 72 + 0.15) : 0, abst = text ? 2 / 25.4 : 0;
    if (text) folie.addText(lauf(), { x: x, y: y + kastenH - zeileIn, w: tw, h: zeileIn, margin: 0, valign: 'bottom', fit: 'none', autoFit: false });
    kasten(x + tw + abst, y, Math.max(20 / 25.4, rahmenB - tw - abst), kastenH);
    return kastenH + FELD_NACH;
  }

  /* ---------- Baustein «Kasten» (Spezifikation: docs/KASTEN-SPEZ.md) ----------
     Aus LW.kasten.teile(): umrandete Fläche (Rechteck, Rand und Fläche aus der Farbgruppe), Kopf mit Beschriftung, Text mit Inline-Formatierung,
     Einträge je nach Liste als Absätze oder (Kacheln) als eigene Formen, in der Lehrfassung die Lösung abgesetzt. Alles bearbeitbar, kein Bild.
     Höhe: aus der Textmenge geschätzt (Zeichenbreite 0,55 × Schrift, bewusst grosszügig); passt der Kasten nicht in den Rahmen, wird die Schrift verkleinert. */
  var KASTEN_FARBEN = { akzent: ['--akzent-rahmen', '--auswahl', 'BA7F62', 'EEE0D9'], hinweis: ['--hinweis', '--hinweis-f', '764A21', 'F0E7E0'],
    ok: ['--ok', '--ok-f', '4C3826', 'EEE6DB'], auswahl: ['--auswahl-strich', '--auswahl', 'A3542D', 'EEE0D9'], fokus: ['--fokus-rahmen', '--grund', 'BD9C6F', 'F8F5F1'] };
  function kastenFarbe(gruppe) {
    var g = KASTEN_FARBEN[gruppe] || KASTEN_FARBEN.hinweis;
    var v = function (n, ers) { return hexOhne(LW.papierWert ? LW.papierWert(n) : '', ers); };   // Farben des Blatts, nicht der Glas-Oberfläche; ohne Seite: feste Werte
    return { rand: v(g[0], g[2]), flaeche: v(g[1], g[3]), text: v('--text', '2C100E') };
  }
  var KASTEN_MARKE = { nummern: 1, schritte: 1, kette: 1, skala: 1, agenda: 1 };
  function kastenLaeufe(html, gr, farbe, fett) {
    var laeufe = [], weich = false, zeichen = 0, umbr = 0;
    zerlege(html).forEach(function (s) {
      if (s.br) { if (laeufe.length) { weich = true; umbr += 1; } return; }
      var st = s.st, o = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: st.farbe || farbe };
      if (fett || st.fett) o.bold = true;
      if (st.kursiv) o.italic = true;
      if (st.unter) o.underline = { style: 'sng' };
      if (weich) o.softBreakBefore = true;
      weich = false; zeichen += s.text.length;
      laeufe.push({ text: s.text, options: o });
    });
    return { laeufe: laeufe, zeichen: zeichen, umbr: umbr };
  }
  function kastenZeilen(zeichen, umbr, gr, breitePt) { return Math.max(1, Math.ceil(zeichen * 0.55 * gr / Math.max(20, breitePt))) + umbr; }
  /* Absatz aus Teilläufen: Absatzoptionen am ersten Lauf, Absatzende am letzten */
  function kastenAbsatz(teile, gr, nachPt, bullet) {
    var l = [];
    teile.forEach(function (t) { l = l.concat(t); });
    if (!l.length) l.push({ text: '', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr } });
    var p = l[0].options;
    p.align = 'left'; p.lineSpacing = Math.round(gr * 1.25 * 10) / 10; p.paraSpaceAfter = nachPt; p.paraSpaceBefore = 0;
    if (bullet) p.bullet = { characterCode: '2022', indent: 14 };
    l[l.length - 1].options.breakLine = true;
    return l;
  }
  function kastenAufFolie(pptx, folie, doc, b, x, y, w, unten) {
    var fassung = (LW.fassung && LW.fassung.wahl && LW.fassung.wahl() === 'lehr') ? 'lehr' : 'lern';
    var t = LW.kasten.teile(b, { fassung: fassung }), F = kastenFarbe(t.farbe);
    // Runde 3: Farben und Rand je Kastenart aus doc.stil.kaesten (sonst Eintrag '*', sonst wie bisher)
    var KS = stilTeil(doc, 'kaesten'), ks = KS ? ((b.art && KS[b.art] && typeof KS[b.art] === 'object') ? KS[b.art] : (KS['*'] && typeof KS['*'] === 'object' ? KS['*'] : null)) : null;
    var titelFarbe = F.text, randBreite = 1.25, randArt = 'voll';
    if (ks) {
      F = { rand: farbHex(doc, ks.rand, F.rand), flaeche: farbHex(doc, ks.flaeche, F.flaeche), text: farbHex(doc, ks.text, F.text) };
      titelFarbe = ks.titel ? farbHex(doc, ks.titel, F.text) : F.text;
      var rbz = zahl(ks.randBreite); if (rbz !== null) randBreite = Math.max(0, rbz);
      if (ks.randStil === 'gestrichelt' || ks.randStil === 'links' || ks.randStil === 'keiner') randArt = ks.randStil;
    }
    var PAD = 8, breitePt = w * 72, wi = breitePt - 2 * PAD, grosse = [11, 10, 9, 8, 7], plan = null;
    var kacheln = t.liste === 'kacheln';
    function entwurf(gr) {
      var lh = gr * 1.25, GAP = 4, pt = PAD, ops = [];
      var kopf = (gr + 1) * 1.25 + 2;
      ops.push({ art: 'kopf', y: pt, h: kopf, gr: gr + 1 }); pt += kopf + GAP;
      var tx = kastenLaeufe(t.text, gr, F.text, false);
      if (tx.laeufe.length) {
        var th = kastenZeilen(tx.zeichen, tx.umbr, gr, wi) * lh;
        ops.push({ art: 'text', y: pt, h: th, laeufe: kastenAbsatz([tx.laeufe], gr, 0, false) }); pt += th + GAP;
      }
      if (t.liste && t.eintraege.length) {
        if (kacheln) {
          var gap = 6, tb = (wi - gap) / 2, ti = tb - 8, reihe = [], rows = [];
          t.eintraege.forEach(function (e, i) {
            var teile = [], z = 0, um = 0;
            if (e.titel) { teile.push([{ text: e.titel, options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: F.text, bold: true } }]); z += e.titel.length; }
            var et = kastenLaeufe(e.text, gr, F.text, false);
            if (et.laeufe.length) {
              if (e.titel) et.laeufe[0].options.softBreakBefore = true;
              teile.push(et.laeufe); z += et.zeichen; um += et.umbr + (e.titel ? 1 : 0);
            }
            reihe.push({ laeufe: kastenAbsatz(teile, gr, 0, false), h: kastenZeilen(z, um, gr, ti) * lh + 8 });
            if (reihe.length === 2 || i === t.eintraege.length - 1) { rows.push(reihe); reihe = []; }
          });
          rows.forEach(function (r) {
            var rh = Math.max.apply(null, r.map(function (k) { return k.h; }));
            r.forEach(function (k, c) { ops.push({ art: 'kachel', y: pt, h: rh, xo: PAD + c * (tb + gap), w: tb, laeufe: k.laeufe }); });
            pt += rh + gap;
          });
          pt += GAP - gap;
        } else {
          var laeufe = [], hh = 0;
          t.eintraege.forEach(function (e) {
            var teile = [], z = 0, um = 0, marke = '';
            if (t.liste === 'ankreuz') marke = '☐ ';
            else if (t.liste === 'eingabe') marke = '– ';
            else if (t.liste === 'kette') marke = (e.nr > 1 ? '→ ' : '');
            else if (KASTEN_MARKE[t.liste]) marke = e.nr + (t.liste === 'skala' || t.liste === 'agenda' ? '  ' : '. ');
            if (marke) { teile.push([{ text: marke, options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: F.rand, bold: true } }]); z += marke.length; }
            if (e.titel) { teile.push([{ text: e.titel + (t.liste === 'felder' ? ':' : '') + (e.text ? ' ' : ''), options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: F.text, bold: true } }]); z += e.titel.length + 1; }
            var et = kastenLaeufe(e.text, gr, F.text, false);
            if (et.laeufe.length) { teile.push(et.laeufe); z += et.zeichen; um += et.umbr; }
            laeufe = laeufe.concat(kastenAbsatz(teile, gr, 2, t.liste === 'punkte'));
            hh += kastenZeilen(z + (t.liste === 'punkte' ? 3 : 0), um, gr, wi) * lh + 2;
          });
          ops.push({ art: 'liste', y: pt, h: hh, laeufe: laeufe }); pt += hh + GAP;
        }
      }
      if (t.loesung) {
        var lo = kastenLaeufe(t.loesung, gr, F.text, false);
        lo.laeufe.unshift({ text: 'Lösung ', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: F.rand, bold: true } });
        var lhh = kastenZeilen(lo.zeichen + 8, lo.umbr, gr, wi) * lh;
        pt += 2; ops.push({ art: 'trenn', y: pt - 2 }); ops.push({ art: 'loesung', y: pt + 2, h: lhh, laeufe: kastenAbsatz([lo.laeufe], gr, 0, false) });
        pt += lhh + 4 + GAP;
      }
      return { ops: ops, h: pt - GAP + PAD };
    }
    grosse.forEach(function (gr) { if (!plan || (plan.h / 72 > unten - y)) plan = entwurf(gr); });
    var H = plan.h / 72, x0 = x + PAD / 72, wInnen = wi / 72;
    var kLinie = { color: F.rand, width: 1.25 };
    if (ks) kLinie = (randArt === 'links' || randArt === 'keiner' || !(randBreite > 0)) ? { type: 'none' } : { color: F.rand, width: randBreite, dashType: randArt === 'gestrichelt' ? 'dash' : 'solid' };
    folie.addShape('rect', { x: x, y: y, w: w, h: H, fill: { color: F.flaeche }, line: kLinie, objectName: 'Kasten: ' + t.titel });
    if (ks && randArt === 'links' && randBreite > 0) folie.addShape('rect', { x: x, y: y, w: randBreite / 72, h: H, fill: { color: F.rand }, line: { type: 'none' }, objectName: 'Kasten Rand links' });
    plan.ops.forEach(function (o) {
      var oy = y + o.y / 72;
      if (o.art === 'kopf') {
        folie.addText([{ text: t.titel, options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: o.gr, color: titelFarbe, bold: true } }],
          { x: x0, y: oy, w: wInnen, h: o.h / 72, margin: 0, valign: 'middle', fit: 'none', wrap: true, autoFit: false, objectName: 'Kasten Kopf' });
      } else if (o.art === 'trenn') {
        folie.addShape('line', { x: x0, y: oy, w: wInnen, h: 0, line: { color: F.rand, width: 0.75, dashType: 'dash' }, objectName: 'Kasten Trennlinie' });
      } else if (o.art === 'kachel') {
        folie.addText(o.laeufe, { shape: 'rect', x: x + o.xo / 72, y: oy, w: o.w / 72, h: o.h / 72, margin: 4, valign: 'top', fit: 'none', wrap: true, autoFit: false,
          fill: { color: 'FFFFFF' }, line: { color: F.rand, width: 0.75 }, objectName: 'Kasten Kachel' });
      } else {
        folie.addText(o.laeufe, { x: x0, y: oy, w: wInnen, h: Math.max(0.1, o.h / 72), margin: 0, valign: 'top', fit: 'none', wrap: true, autoFit: false,
          objectName: o.art === 'text' ? 'Kasten Text' : o.art === 'liste' ? 'Kasten Einträge' : 'Kasten Lösung' });
      }
    });
    if (plan.h / 72 > unten - y + 0.01) meldungen.push('Ein Baustein «' + t.titel + '» ist länger als der Rahmen auf der Folie; die Schrift ist verkleinert, er kann über den Rahmen ragen.');
    return H + 3 / 25.4;
  }

  /* ---------- Folie ---------- */
  var textOpt = function (x, y, w, h) {
    return { x: x, y: y, w: w, h: h, margin: 0, valign: 'top', fit: 'none', wrap: true, autoFit: false, shrinkText: false };
  };

  /* ---------- Etappe 4: Objekte, Links und Sprünge, Folienmaster, Foliennummer ----------
     Formen werden echte PowerPoint-Formen, freie Bilder echte Bilder, alles andere (Schaubild, Symbol, Diagramm, Formel …) ein Bild über
     LW.objekte.alsPng. Die Masterelemente stehen im echten Folienmaster (slideMaster1.xml), siehe masterNachziehen. */
  var FORMEN = { rechteck: 'rect', 'rund-rechteck': 'roundRect', ellipse: 'ellipse', dreieck: 'triangle', raute: 'diamond', fuenfeck: 'pentagon',
    sechseck: 'hexagon', stern: 'star5', 'pfeil-rechts': 'rightArrow', 'pfeil-links': 'leftArrow', 'pfeil-oben': 'upArrow', 'pfeil-unten': 'downArrow',
    doppelpfeil: 'leftRightArrow', sprechblase: 'wedgeRoundRectCallout', kreuz: 'plus', herz: 'heart', wolke: 'cloud', trapez: 'trapezoid',
    parallelogramm: 'parallelogram', linie: 'line', 'pfeil-linie': 'line' };
  var FORMNAMEN = { rechteck: 'Rechteck', 'rund-rechteck': 'Abgerundetes Rechteck', ellipse: 'Ellipse', dreieck: 'Dreieck', raute: 'Raute', fuenfeck: 'Fünfeck',
    sechseck: 'Sechseck', stern: 'Stern', 'pfeil-rechts': 'Pfeil nach rechts', 'pfeil-links': 'Pfeil nach links', 'pfeil-oben': 'Pfeil nach oben', 'pfeil-unten': 'Pfeil nach unten',
    doppelpfeil: 'Doppelpfeil', sprechblase: 'Sprechblase', kreuz: 'Kreuz', herz: 'Herz', wolke: 'Wolke', trapez: 'Trapez', parallelogramm: 'Parallelogramm', linie: 'Linie', 'pfeil-linie': 'Linie mit Pfeil' };
  var objPng = {};          // Rahmen-ID -> PNG (alsPng) für Objekte, die keine Form und kein freies Bild sind
  var objNamen = [];        // je Objekt { name, alt, deko }; im Objektnamen steht die Marke LWOBJ_n, beim Nachziehen ersetzt
  var FOLIEN = null;        // die Seiten des Exports (für Sprungziele)

  /* Spiegeln (K-11a, Felder spiegelH/spiegelV): PptxGenJS schreibt flipH/flipV in <a:xfrm>. OOXML spiegelt zuerst und dreht dann um die Mitte,
     die Drehung bleibt darum unverändert (wie im Editor: erst spiegeln, dann drehen). Nur Bild und Form. */
  function spiegelSetzen(o, r) { if (r.spiegelH) o.flipH = true; if (r.spiegelV) o.flipV = true; return o; }
  function drehWinkel(r) { var d = +r.drehung || 0; d = ((d % 360) + 360) % 360; return d ? Math.round(d * 100) / 100 : 0; }
  /* Marke für Name, Alternativtext und «dekorativ» eines Objekts (PptxGenJS schreibt bei Formen keinen Alternativtext) */
  function objMarke(name, alt, deko, behalte) {
    objNamen.push({ name: name, alt: deko ? '' : String(alt || ''), deko: !!deko, behalte: !!behalte, rahmen: AKT_RAHMEN, gruppe: AKT_GRUPPE });
    return 'LWOBJ_' + (objNamen.length - 1);
  }
  /* Jede Form auf einer Folie bekommt eine Marke im Namen (auch Textfelder, Tabellen, Bilder in Textrahmen). So weiss das Nachziehen, welche
     Form-ID (<p:cNvPr id>) zu welchem Rahmen gehört (Ziel der Animationen). Vorhandene Namen bleiben (behalte: nur der Name wird zurückgesetzt). */
  var AKT_RAHMEN = null;    // ID des Rahmens, der gerade auf die Folie kommt
  var AKT_GRUPPE = null;    // Gruppen-ID dieses Rahmens (X-02a; später evtl. ein Pfad aus mehreren Ids)
  var AUTOFIT = {};         // X-02b: Rahmen-ID -> { modus: 'text' | 'form', f: Faktor }; wird beim Nachziehen ins bodyPr der Form geschrieben
  var TITEL = [];           // je Folie die ID des Titelrahmens (Titel-Platzhalter)
  var PH = [];              // je Folie die Platzhalter in der Reihenfolge, wie sie auf die Folie kommen: { rahmen, titel, ln } (ln: Kontur-XML, die PptxGenJS im Platzhalter weglässt)
  function markiert(folie) {
    var VOR = { addText: 'Textrahmen', addImage: 'Bild', addShape: 'Form', addTable: 'Tabelle', addMedia: 'Medium' }, f = {};
    Object.keys(VOR).forEach(function (fn) {
      f[fn] = function (a, o) {
        if (fn === 'addImage' || fn === 'addMedia') o = a;
        if (o && typeof o === 'object' && !/^LWOBJ_\d+$/.test(String(o.objectName || ''))) o.objectName = objMarke(o.objectName || (o.placeholder ? 'Titel' : VOR[fn]), '', false, true);
        folie[fn].apply(folie, arguments);
        return f;
      };
    });
    f.addNotes = function (t) { folie.addNotes(t); return f; };
    return f;
  }

  /* Linkziel eines Objekts -> PptxGenJS-hyperlink oder null (mit Meldung). Im Master: relative Sprünge bleiben relativ (PowerPoint-Aktion). */
  function folieVonBlock(blockId) {
    var n = 0;
    (FOLIEN || []).forEach(function (s, i) { if (n) return; (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && b.id === blockId) n = i + 1; }); }); });
    return n;
  }
  function linkZiel(link, si, wo) {
    link = String(link || '').trim(); if (!link) return null;
    var N = (FOLIEN || []).length, ziel = 0, mst = si < 0;
    if (/^(https?:|mailto:)/i.test(link)) return { url: link };
    if (LW.objekte && LW.objekte.SPRUENGE && LW.objekte.SPRUENGE[link]) {
      if (mst) return { url: 'LWSPRUNG:' + { naechste: 'nextslide', vorherige: 'previousslide', erste: 'firstslide', letzte: 'lastslide' }[link] };
      ziel = link === 'naechste' ? Math.min(N, si + 2) : link === 'vorherige' ? Math.max(1, si) : link === 'erste' ? 1 : N;
    } else if (link.charAt(0) === '@') {
      (FOLIEN || []).forEach(function (s, i) { if (s.id === link.slice(1)) ziel = i + 1; });
      if (!ziel) { meldungen.push('Ein Sprung ' + wo + ' zeigt auf eine Folie, die es (in dieser Fassung) nicht gibt; er ist weggelassen.'); return null; }
    } else if (link.charAt(0) === '#') {
      ziel = folieVonBlock(link.slice(1));
      if (!ziel) { meldungen.push('Ein Sprung ' + wo + ' zeigt auf einen Absatz, den es (in dieser Fassung) nicht gibt; er ist weggelassen.'); return null; }
    } else { meldungen.push('Ein Link ' + wo + ' hat ein unbekanntes Ziel und ist weggelassen.'); return null; }
    return ziel ? { slide: ziel } : null;
  }

  /* Link des ganzen Textfelds: PptxGenJS legt die Beziehung nur für Textläufe an und gibt den Link des Felds an alle Läufe ohne eigenen
     Link weiter. Darum trägt der erste Lauf ohne eigenen Link dasselbe Ziel (gleiches Objekt, also gleiche Beziehung); «underline: none»
     verhindert, dass der Text dadurch unterstrichen wird. false = kein Lauf frei (alle haben eigene Links). */
  function feldLink(o, laeufe, link) {
    var frei = laeufe.filter(function (l) { return !(l.options && l.options.hyperlink); })[0];
    if (!frei) return false;
    frei.options.hyperlink = link; o.hyperlink = link; o.underline = 'none';
    laeufe.forEach(function (l) { if (l.options && l.options.hyperlink === link && !l.options.underline) l.options.underline = 'none'; });
    return true;
  }
  /* Form als echte PowerPoint-Form (Werte wie in 62-formen.js: fehlende Füllung = keine, Linie ohne Breite = keine Linie) */
  function formAufFolie(pptx, folie, doc, r, link, wo) {
    var form = FORMEN[r.form] ? r.form : 'rechteck', lin = form === 'linie' || form === 'pfeil-linie';
    if (!FORMEN[r.form]) meldungen.push('Eine Form «' + r.form + '» ' + wo + ' ist unbekannt und als Rechteck übernommen.');
    var lw = +r.linienbreite; if (!isFinite(lw) || lw < 0) lw = 0;
    var strich = LW.farbe(doc, r.linie, lin ? '#2C100E' : null);
    if (lin && lw <= 0) lw = 1;
    if (!strich) lw = 0;
    var fuell = lin ? null : LW.farbe(doc, r.fuellung, null);
    var x = mmZuIn(r.x), y = mmZuIn(r.y), w = mmZuIn(r.b), h = mmZuIn(r.h), rot = drehWinkel(r);
    var o = { x: x, y: y, w: w, h: h, objectName: objMarke(FORMNAMEN[form], r.alt, false) };
    if (rot) o.rotate = rot;
    spiegelSetzen(o, r);
    o.line = lw > 0 ? { color: hexOhne(strich, '2C100E'), width: lw } : { type: 'none' };
    if (fuell) o.fill = { color: hexOhne(fuell, 'FFFFFF') };
    if (lin) {   // von links Mitte nach rechts Mitte; die Drehung um die Mitte bleibt gleich
      o.y = y + h / 2; o.h = 0;
      if (form === 'pfeil-linie') o.line.endArrowType = 'triangle';
      if (link) o.hyperlink = link;
      folie.addShape('line', o);
      return;
    }
    var text = String(r.text || '');
    if (!text.trim()) { if (link) o.hyperlink = link; folie.addShape(FORMEN[form], o); return; }
    var gr = +r.textgroesse; if (!isFinite(gr) || gr < 1) gr = 14;
    var farbe = hexOhne(LW.farbe(doc, r.textfarbe, '#2C100E'), '2C100E');
    var laeufe = text.split('\n').map(function (z) {
      var lo = { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: gr, color: farbe, breakLine: true, align: 'center' };
      if (r.fett) lo.bold = true;
      return { text: z, options: lo };
    });
    o.shape = FORMEN[form]; o.align = 'center'; o.valign = 'middle'; o.margin = 2; o.fit = 'none'; o.autoFit = false; o.wrap = true;
    if (link) feldLink(o, laeufe, link);
    folie.addText(laeufe, o);
  }

  /* Freies Bild (typ 'bild'): Lage, Drehung, Alternativtext, dekorativ */
  function bildObjekt(pptx, folie, r, link, wo) {
    var x = mmZuIn(r.x), y = mmZuIn(r.y), w = mmZuIn(r.b), h = mmZuIn(r.h), rot = drehWinkel(r), m = bilder[r.medienId];
    var marke = objMarke('Bild', r.alt, r.dekorativ);
    if (m && m.dataUrl) {
      var o = { data: m.dataUrl, x: x, y: y, w: w, h: h, altText: marke, objectName: marke };
      if (rot) o.rotate = rot;
      spiegelSetzen(o, r);
      if (link) o.hyperlink = link;
      folie.addImage(o);
      return;
    }
    meldungen.push('Ein Bild ' + wo + ' fehlt in der Ablage und ist als leerer Platzhalter eingesetzt.');
    folie.addText([{ text: 'Bild fehlt', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 11, color: '8F3E2E' } }],
      { shape: 'rect', x: x, y: y, w: w, h: h, fill: { color: 'F3EEE6' }, line: { color: '8F3E2E', width: 1, dashType: 'dash' }, align: 'center', valign: 'middle', margin: 0, objectName: marke, rotate: rot || undefined });
  }

  /* Alles andere: als Bild (vorab mit alsPng umgerechnet) */
  function pngObjekt(folie, r, link, wo) {
    var p = objPng[r.id];
    if (!p) { meldungen.push('Ein Objekt der Art «' + r.typ + '» ' + wo + ' liess sich nicht in ein Bild umrechnen und fehlt.'); return; }
    var name = (LW.rahmentypen && LW.rahmentypen[r.typ] && LW.rahmentypen[r.typ].name) || 'Objekt';
    var marke = objMarke(name, r.alt, false), rot = drehWinkel(r);
    var o = { data: p.dataUrl, x: mmZuIn(r.x), y: mmZuIn(r.y), w: mmZuIn(r.b), h: mmZuIn(r.h), altText: marke, objectName: marke };
    if (rot) o.rotate = rot;
    if (link) o.hyperlink = link;
    folie.addImage(o);
  }

  /* ---------- Etappe 5: Video und Ton (typ 'medium'), echt eingebettet ----------
     PptxGenJS 3.12 schreibt für Ton und Video dasselbe Element <a:videoFile>; beim Nachziehen wird es für Ton zu <a:audioFile> (folieNachziehen).
     Inhaltstypen: PptxGenJS setzt «audio/<Endung>» (audio/mp3, audio/m4a); richtig sind audio/mpeg und audio/mp4 (typenNachziehen). */
  var MEDIEN_ENDUNG = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'm4a',
    'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/vnd.wave': 'wav', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'video/quicktime': 'mov' };
  var medienDaten = {};     // medienId -> { b64, mime } (vorab geholt, LW.medien.bytesVon)
  var poster = {};          // Rahmen-ID -> PNG-dataUrl des Vorschaubilds (posterId, sonst alsPng des Rahmentyps)
  function medienEndung(mime, name) {
    var e = MEDIEN_ENDUNG[String(mime || '').toLowerCase().split(';')[0]];
    if (e) return e;
    var m = /\.([a-z0-9]{2,4})$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : 'mp4';
  }
  function mediumObjekt(pptx, folie, r, link, wo) {
    var art = r.art === 'audio' ? 'audio' : 'video', name = String(r.name || (art === 'audio' ? 'Ton' : 'Video'));
    var x = mmZuIn(r.x), y = mmZuIn(r.y), w = mmZuIn(r.b), h = mmZuIn(r.h), rot = drehWinkel(r), m = medienDaten[r.medienId];
    var mime = String((m && m.mime) || r.mime || '').toLowerCase(), endung = medienEndung(mime, r.name);
    var marke = objMarke(r.aufnahme ? 'Sprachaufnahme' : art === 'audio' ? 'Ton' : 'Video', r.alt || name, false);
    objNamen[objNamen.length - 1].audio = art === 'audio';
    objNamen[objNamen.length - 1].rot = rot;   // addMedia kennt keine Drehung: wird beim Nachziehen in <a:xfrm rot> gesetzt
    if (link) meldungen.push('Ein Link an einem Video oder Ton ' + wo + ' ist weggelassen: In PowerPoint startet ein Klick darauf die Wiedergabe.');
    if (!m) {
      meldungen.push('Die Datei «' + name + '» ' + wo + ' fehlt in der Ablage; an ihrer Stelle steht ' + (poster[r.id] ? 'nur das Vorschaubild.' : 'ein leerer Platzhalter.'));
      if (poster[r.id]) { var po = { data: poster[r.id], x: x, y: y, w: w, h: h, altText: marke, objectName: marke }; if (rot) po.rotate = rot; folie.addImage(po); return; }
      folie.addText([{ text: name + ' fehlt', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 11, color: '8F3E2E' } }],
        { shape: 'rect', x: x, y: y, w: w, h: h, fill: { color: 'F3EEE6' }, line: { color: '8F3E2E', width: 1, dashType: 'dash' }, align: 'center', valign: 'middle', margin: 0, objectName: marke, rotate: rot || undefined });
      return;
    }
    if (endung === 'webm' || endung === 'ogg') meldungen.push('«' + name + '» ' + wo + ' ist im Format ' + endung.toUpperCase() + ': Es ist eingebettet, aber PowerPoint spielt dieses Format meist nicht ab. Wandle die Datei für PowerPoint in ' + (art === 'audio' ? 'MP3 oder M4A' : 'MP4') + ' um.');
    var o = { type: art, data: 'data:' + (mime || (art + '/' + endung)) + ';base64,' + m.b64, extn: endung, x: x, y: y, w: w, h: h, objectName: marke };
    if (poster[r.id]) o.cover = poster[r.id];
    folie.addMedia(o);
  }
  /* Sprachaufnahme der Folie (seite.aufnahme = { medienId, mime, dauer }, Paket F): wird ein Ton-Objekt mit kleinem Lautsprecher unten rechts,
     das beim Betreten der Folie von selbst spielt (als erster Effekt ohne Klick, Medienknoten isNarration wie bei «Aufzeichnen» in PowerPoint). */
  var AUFN = {};            // seitenId -> Ton-Rahmen der Aufnahme (nur für den Export, nie im Dokument)
  function aufnahmeRahmen(doc, seite) {
    var a = seite && seite.aufnahme;
    if (!a || !a.medienId) return null;
    if (AUFN[seite.id]) return AUFN[seite.id];
    var B = +doc.format.b || 338.67, H = +doc.format.h || 190.5, g = 10;
    return (AUFN[seite.id] = { id: 'r_aufnahme_' + seite.id, typ: 'medium', art: 'audio', aufnahme: true, medienId: a.medienId, mime: a.mime || '', name: 'Sprachaufnahme',
      alt: 'Sprachaufnahme zu dieser Folie', start: 'auto', schleife: false, stumm: false, dauer: +a.dauer || 0, x: B - g - 4, y: H - g - 4, b: g, h: g, rolle: 'frei', bloecke: [] });
  }
  function lautsprecherPng() {
    var c = document.createElement('canvas'); c.width = c.height = 96;
    var g = c.getContext('2d'); g.fillStyle = '#EDEBE8'; g.fillRect(0, 0, 96, 96); g.fillStyle = g.strokeStyle = '#3A3733'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(14, 36); g.lineTo(30, 36); g.lineTo(50, 18); g.lineTo(50, 78); g.lineTo(30, 60); g.lineTo(14, 60); g.closePath(); g.fill();
    g.beginPath(); g.arc(50, 48, 18, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(50, 48, 32, -0.8, 0.8); g.stroke();
    return c.toDataURL('image/png');
  }
  /* Vorschaubild als PNG (PptxGenJS legt das Vorschaubild immer als .png ab; ein JPEG darin wäre falsch gekennzeichnet) */
  function alsPngDaten(dataUrl) {
    if (/^data:image\/png;/i.test(dataUrl)) return Promise.resolve(dataUrl);
    return new Promise(function (ja, nein) {
      var img = new Image();
      img.onload = function () {
        try { var c = document.createElement('canvas'); c.width = img.naturalWidth || 320; c.height = img.naturalHeight || 180; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ja(c.toDataURL('image/png')); } catch (e) { nein(e); }
      };
      img.onerror = function () { nein(new Error('Vorschaubild unlesbar')); };
      img.src = dataUrl;
    });
  }
  /* Zeichnung (typ 'zeichnung') ohne Bild vom Rahmentyp: Striche selbst auf eine Leinwand (Notbehelf, gleiche Daten wie AUFBAU §17) */
  function zeichnungPng(r, ppmm) {
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round((+r.b || 1) * ppmm)); c.height = Math.max(1, Math.round((+r.h || 1) * ppmm));
    var g = c.getContext('2d'); g.scale(ppmm, ppmm); g.lineCap = 'round'; g.lineJoin = 'round';
    (r.striche || []).forEach(function (s) {
      var p = s && s.punkte || []; if (p.length < 2) return;
      g.globalAlpha = +s.deck > 0 && +s.deck <= 1 ? +s.deck : 1; g.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.farbe || '') ? s.farbe : '#2C100E'; g.lineWidth = +s.breite > 0 ? +s.breite : 0.6;
      g.beginPath(); g.moveTo(p[0], p[1]);
      if (p.length < 4) g.lineTo(p[0] + 0.01, p[1]); else for (var i = 2; i + 1 < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    });
    var d = c.toDataURL('image/png');
    return { dataUrl: d, mime: 'image/png', bpx: c.width, hpx: c.height };
  }

  /* Ein Rahmen der Seite (oder des Masters, si = -1) in Stapelfolge */
  function rahmenAufFolie(pptx, folie, doc, r, info) {
    if (!r) return;
    var vorher = AKT_RAHMEN, vg = AKT_GRUPPE; AKT_RAHMEN = info.si >= 0 ? r.id : null; AKT_GRUPPE = info.si >= 0 && r.gruppe ? r.gruppe : null;
    try { return rahmenAufFolie2(pptx, folie, doc, r, info); } finally { AKT_RAHMEN = vorher; AKT_GRUPPE = vg; }
  }
  function rahmenAufFolie2(pptx, folie, doc, r, info) {
    var wo = info.si < 0 ? 'im Folienmaster' : 'auf Folie ' + (info.si + 1);
    var link = r.link ? linkZiel(r.link, info.si, wo) : null;
    if (r.typ === 'medium') return mediumObjekt(pptx, folie, r, link, wo);
    if (r.typ === 'form') return FORMEN[r.form] ? formAufFolie(pptx, folie, doc, r, link, wo) : pngObjekt(folie, r, link, wo);   // Runde 2: neue Formen ohne PowerPoint-Gegenstück gehen als Bild
    if (r.typ === 'bild' && !(r.bloecke && r.bloecke.length)) return bildObjekt(pptx, folie, r, link, wo);
    if (r.typ !== 'text') return pngObjekt(folie, r, link, wo);
    textRahmen(pptx, folie, doc, r, info, link);
  }

  /* Füllung und Kontur eines Textrahmens (rahmen.stil.fuellung / .kontur, Breite in pt): { fill: 'RRGGBB' | null, line: { color, width, dashType } | null } oder null.
     Ohne rahmen.stil, ohne Füllung und ohne sichtbare Kontur: null (das XML bleibt wie vorher). */
  function flaecheVon(doc, r) {
    var s = r && r.stil && typeof r.stil === 'object' ? r.stil : null;
    if (!s) return null;
    var fill = s.fuellung ? farbHex(doc, s.fuellung, null) : null, k = s.kontur && typeof s.kontur === 'object' ? s.kontur : null, line = null;
    if (k) {
      var kf = farbHex(doc, k.farbe, null), kb = +k.breite;
      if (kf && kb > 0) line = { color: kf, width: kb, dashType: k.art === 'gestrichelt' ? 'dash' : k.art === 'gepunktet' ? 'sysDot' : 'solid' };
    }
    return fill || line ? { fill: fill, line: line } : null;
  }
  function linieXml(l) {
    return '<a:ln w="' + Math.round(l.width * 12700) + '"><a:solidFill><a:srgbClr val="' + l.color + '"/></a:solidFill><a:prstDash val="' + l.dashType + '"/></a:ln>';
  }
  /* Inhaltsplatzhalter einer Folie (rahmen.platzhalter 'inhalt', 'inhalt2' …): nur dort, wo der Rahmen als EIN Textfeld auf die Folie kommt (wie nurText in textRahmen:
     lauter Absätze ohne Fläche/Linie der Vorlage, nicht gedreht). Ergebnis: Liste { r, name } in der Reihenfolge der Rahmen; name 'inhalt', 'inhalt2' … */
  function inhaltsRahmen(doc, seite, titelRahmen) {
    var l = [];
    (seite.rahmen || []).forEach(function (r) {
      if (!r || r === titelRahmen || r.typ !== 'text' || r.rolle !== 'inhalt' || !/^inhalt\d*$/.test(String(r.platzhalter || ''))) return;
      if (drehWinkel(r)) return;
      if ((LW.rahmenBloecke ? LW.rahmenBloecke(r, doc) : []).some(function (b) { return !b || b.typ !== 'absatz' || dekoVon(doc, doc.vorlagen[b.vorlage]); })) return;   // LW.rahmenBloecke (06b-story.js) liest die Blöcke
      l.push({ r: r, name: l.length ? 'inhalt' + (l.length + 1) : 'inhalt' });
    });
    return l;
  }
  /* Typ des Folienlayouts für PowerPoint (<p:sldLayout type=…>) aus dem Layout des Werkzeugs und den Platzhaltern; null = keine Angabe */
  function layoutTyp(layoutId, hatTitel, nInhalt) {
    if (hatTitel) {
      if (layoutId === 'titel') return 'title';
      if (!nInhalt) return layoutId === 'abschnitt' ? 'secHead' : 'titleOnly';
      return nInhalt === 1 ? 'obj' : nInhalt === 2 ? 'twoObj' : null;
    }
    return nInhalt ? null : 'blank';
  }

  function baueFolie(pptx, doc, seite, masterNr) {
    // Das erste Rahmen mit Rolle «titel» (ohne Tabelle) wird Titel-Platzhalter
    var titelRahmen = null;
    seite.rahmen.forEach(function (r) {
      if (!titelRahmen && r.typ === 'text' && r.rolle === 'titel' && !(r.bloecke || []).some(function (b) { return !b || b.typ !== 'absatz'; })) titelRahmen = r;
    });
    var inh = inhaltsRahmen(doc, seite, titelRahmen), inhName = {};
    inh.forEach(function (e) { inhName[e.r.id] = e.name; });
    var folie = markiert(pptx.addSlide({ masterName: layoutFuer(pptx, doc, seite, masterNr - 1, titelRahmen, inh) }));
    if (WZ_BILD) folie.addImage({ data: WZ_BILD, x: 0, y: 0, w: mmZuIn(+doc.format.b || 210), h: mmZuIn(+doc.format.h || 297), altText: 'Wasserzeichen', objectName: 'Wasserzeichen' });   // NO-05, hinter allem

    // Dossier: Kopf- und Fusszeile, Fussnoten der Seite (der Haupttext bekommt entsprechend weniger Höhe, wie auf der Seite)
    var si = doc.seiten.indexOf(seite), haupt = null, fnHoehe = 0, noten = [];
    seite.rahmen.forEach(function (r) { if (!haupt && r && r.rolle === 'haupt' && r.typ === 'text') haupt = r; });
    if (si >= 0) kopfFussFolie(folie, doc, si);
    if (INDEX) noten = INDEX.fussnoten.filter(function (f) { return f.seitenId === seite.id; });
    if (noten.length && haupt) { fnHoehe = fussnotenHoehe(noten, mmZuIn(haupt.b)); fussnotenFolie(pptx, folie, noten, haupt, fnHoehe); }
    else if (noten.length) meldungen.push('Die Fussnotentexte auf Folie ' + masterNr + ' fehlen: Auf Folien ohne Satzspiegel gibt es keinen Platz dafür (die Ziffern bleiben im Text).');
    var info = { si: masterNr - 1, haupt: haupt, fnHoehe: fnHoehe, titelRahmen: titelRahmen, inhalt: inhName };
    PH[masterNr - 1] = [];
    TITEL[masterNr - 1] = titelRahmen ? titelRahmen.id : null;
    // K-09: Folie überschreibt Musterobjekte (rahmen.vonMuster): die übrigen Musterobjekte stehen auf der Folie selbst (Layout ohne Masterelemente)
    var mu = musterFuer(doc, seite);
    if (mu && mu.proFolie && !seite.ohneMaster) {
      LW.muster.musterElemente(doc, seite).forEach(function (r) { rahmenAufFolie(pptx, folie, doc, r, info); });
      MU_FOLIE.push(masterNr);
    }
    // K-07: PowerPoint kennt keinen Textumbruch um Objekte: Text läuft unter dem Objekt durch
    if (LW.umfluss && LW.umfluss.hindernisse && seite.rahmen.some(function (r) { return r && r.typ === 'text' && LW.umfluss.hindernisse(doc, seite, r).length; })) UMFLUSS_FOLIE.push(masterNr);
    seite.rahmen.forEach(function (r) { rahmenAufFolie(pptx, folie, doc, r, info); });
    var aufn = aufnahmeRahmen(doc, seite);
    if (aufn) rahmenAufFolie(pptx, folie, doc, aufn, info);
    // Notizen: reiner Text; die Absätze (\n) werden beim Nachziehen zu eigenen Absätzen (<a:p>) im Notizenfeld (notizenNachziehen)
    if (seite.notizen && String(seite.notizen).trim()) folie.addNotes(String(seite.notizen).replace(/\r\n?/g, '\n'));
  }

  /* X-02b AutoFit (K-12): rahmen.autofit 'text' = Schrift verkleinert, 'form' = Rahmen so hoch wie der Text. PptxGenJS schreibt bei fit:'shrink' nur ein
     <a:normAutofit/> ohne Faktor, bei fit:'resize' <a:spAutoFit/>; der Faktor (aus dem Editor: LW.autofit.faktor, ein Wert) kommt beim Nachziehen dazu.
     Die Schriftgrössen in den Läufen bleiben die ursprünglichen, PowerPoint wendet fontScale an. Nur bei reinen Textrahmen (ein Textfeld). */
  var AF_MELDET = false, AF_NICHT = {};
  /* Rahmen mit autofit, die nicht als ein Textfeld auf die Folie kommen (Tabelle, Bild, Feld …): AutoFit fällt weg; Meldung je Folie einmal (Text oder null). */
  function autofitNichtMeldung(r, si, schonGemeldet) {
    if (!r || (r.autofit !== 'text' && r.autofit !== 'form') || si < 0 || (schonGemeldet && schonGemeldet[si])) return null;
    if (schonGemeldet) schonGemeldet[si] = 1;
    return 'Auf Folie ' + (si + 1) + ' wird «Text verkleinern» bzw. «Form an Text» bei einem Rahmen mit Tabelle, Bild oder anderen Bausteinen nicht nach PowerPoint übernommen.';
  }
  function autofitVormerken(r, opt, si) {
    var m = r.autofit === 'text' || r.autofit === 'form' ? r.autofit : null;
    if (!m || si < 0) return;
    var f = 1;
    if (m === 'text') {
      try { f = LW.autofit && LW.autofit.faktor ? +LW.autofit.faktor(r.id) : 1; } catch (e) { f = 1; }
      if (!(f > 0 && f < 1)) f = 1;
      f = Math.max(0.5, Math.round(f * 100) / 100);
    }
    opt.fit = m === 'text' ? 'shrink' : 'resize';
    AUTOFIT[r.id] = { modus: m, f: f };
    if (m === 'text' && f < 1) meldungen.push('Auf Folie ' + (si + 1) + ' ist ein Text auf ' + Math.round(f * 100) + ' % verkleinert; PowerPoint rechnet die Verkleinerung beim Bearbeiten selbst neu, mit Arial statt Inter kann sie abweichen.');
    if (m === 'form' && !AF_MELDET) { AF_MELDET = true; meldungen.push('Bei «Form an Text» passt PowerPoint die Höhe des Rahmens beim Bearbeiten selbst an.'); }
  }
  /* Das bodyPr einer Form (<p:sp>…</p:sp>): 'text' -> <a:normAutofit fontScale lnSpcReduction/> (Faktor 1: <a:normAutofit/>, PowerPoint verkleinert bei Bedarf selbst),
     'form' -> <a:spAutoFit/>, sonst unverändert. */
  function autofitNachziehen(xml, modus, f) {
    if (modus !== 'text' && modus !== 'form') return xml;
    var m = /<a:bodyPr\b([^>]*?)(\/>|>([\s\S]*?)<\/a:bodyPr>)/.exec(xml);
    if (!m) return xml;
    var attr = m[1].replace(/\s*\/$/, ''), innen = (m[3] || '').replace(/<a:(?:normAutofit|spAutoFit|noAutofit)\b[^>]*\/>/g, ''), af;
    if (modus === 'form') af = '<a:spAutoFit/>';
    else {
      f = +f; if (!(f > 0 && f < 1)) f = 1;
      f = Math.max(0.5, f);
      var fs = Math.round(f * 100) * 1000, ln = lnReduktion(f);
      af = f >= 1 ? '<a:normAutofit/>' : '<a:normAutofit fontScale="' + fs + '"' + (ln ? ' lnSpcReduction="' + ln + '"' : '') + '/>';
    }
    return xml.slice(0, m.index) + '<a:bodyPr' + attr + '>' + af + innen + '</a:bodyPr>' + xml.slice(m.index + m[0].length);
  }
  /* Zeilenabstand: der Editor skaliert Zeilenhöhe und Absatzabstände mit demselben Faktor (06-modell.js, --lw-fs), also um (1 - f). PowerPoint kennt
     höchstens 20 % Zeilenabstand-Verkleinerung (lnSpcReduction wie in selbst gespeicherten Dateien: 10000 oder 20000): so viel, wie der Editor, aber nie mehr. */
  function lnReduktion(f) { return Math.min(20000, Math.round((1 - f) * 100) * 1000); }

  /* Textrahmen: Absätze, Tabellen, Bilder, Felder, Verzeichnisse untereinander. link: Link/Sprung des ganzen Rahmens (an jedem Textfeld). */
  function textRahmen(pptx, folie, doc, r, info, link) {
    var masterNr = info.si + 1, haupt = info.haupt, fnHoehe = info.fnHoehe, titelRahmen = info.titelRahmen;
    (function () {
      var x = mmZuIn(r.x), y = mmZuIn(r.y), w = mmZuIn(r.b), h = mmZuIn(r.h) - (r === haupt && fnHoehe ? fnHoehe + 2 / 25.4 : 0), unten = y + h, breitePt = w * 72;
      var segmente = [], akt = null;
      // Runde 3: Absätze mit Fläche/Linien bekommen ein eigenes Textfeld; nicht im Titel-Platzhalter und nicht in gedrehten Rahmen
      var trennen = r !== titelRahmen && !drehWinkel(r);
      var eintraege = (r.bloecke || []).map(function (b) { return { liste: b && b.typ === 'absatz' ? b.liste : null }; });
      (r.bloecke || []).forEach(function (b, bi) {
        if (!b) return;
        if (b.typ === 'tabelle') { akt = null; segmente.push({ tab: b }); }
        else if (b.typ === 'absatz' && trennen && dekoVon(doc, doc.vorlagen[b.vorlage])) { akt = null; segmente.push({ deko: { b: b, z: LW.listenZeichen(eintraege, bi) } }); }   // Runde 3
        else if (b.typ === 'absatz') { if (!akt) { akt = { abs: [] }; segmente.push(akt); } akt.abs.push({ b: b, z: LW.listenZeichen(eintraege, bi) }); }
        else if (b.typ === 'bild') { akt = null; segmente.push({ bild: b }); }
        else if (b.typ === 'feld') { akt = null; segmente.push({ feld: b }); }
        else if (b.typ === 'verzeichnis') { akt = null; segmente.push({ vz: b }); }
        else if (b.typ === 'kasten' && LW.kasten && LW.kasten.teile) { akt = null; segmente.push({ kasten: b }); }
        else { akt = null; meldungen.push('Ein Block der Art «' + b.typ + '» auf Folie ' + masterNr + ' wurde nicht übernommen.'); }
      });
      if (!segmente.length) segmente.push({ abs: [] });
      var cursor = y;
      var sf = flaecheVon(doc, r);
      var nurText = segmente.length === 1 && !!segmente[0].abs;
      if (sf && !nurText) {   // mehrere Teile (Tabelle, Bild, Linie am Absatz …): Füllung und Kontur als Rechteck hinter dem Rahmen
        var ro = { x: x, y: y, w: w, h: Math.max(0.05, h), fill: sf.fill ? { color: sf.fill } : undefined, line: sf.line || { type: 'none' } };
        if (!sf.fill) delete ro.fill;
        folie.addShape('rect', ro);
      }   // gleich wie vorher: aufeinanderfolgende Absätze bilden ein Segment
      if (!nurText) { var afm = autofitNichtMeldung(r, info.si, AF_NICHT); if (afm) meldungen.push(afm); }
      if (drehWinkel(r) && !nurText) meldungen.push('Ein gedrehter Textrahmen ' + (info.si < 0 ? 'im Folienmaster' : 'auf Folie ' + masterNr) + ' enthält Tabelle, Bild oder Feld und steht in PowerPoint ungedreht.');
      segmente.forEach(function (sg, i) {
        var letzter = i === segmente.length - 1;
        if (sg.tab) {
          var t = tabelle(doc, sg.tab, w);
          var tsf = tabStil(doc, sg.tab);
          folie.addTable(t.zeilen, { x: x, y: cursor, w: w, colW: t.colW, rowH: t.rowH, border: { type: 'solid', pt: tsf.randPt, color: tsf.rand } });
          cursor += t.hoeheIn;
          return;
        }
        if (sg.bild) { cursor += bildAufFolie(pptx, folie, sg.bild, x, cursor, w, masterNr); return; }
        if (sg.feld) { cursor += feldAufFolie(pptx, folie, doc, sg.feld, x, cursor, w); return; }
        if (sg.kasten) { cursor += kastenAufFolie(pptx, folie, doc, sg.kasten, x, cursor, w, unten); return; }
        if (sg.deko) { cursor += dekoAbsatz(folie, doc, sg.deko, x, cursor, w, i === 0, link); return; }
        if (sg.vz) {
          var vz = verzeichnisLaeufe(doc, sg.vz, w), vo = textOpt(x, cursor, w, Math.max(0.2, vz.hoehePt / 72));
          vo.objectName = 'Verzeichnis';
          folie.addText(vz.laeufe, vo);
          cursor += vz.hoehePt / 72;
          return;
        }
        var laeufe = [], pt = 0, dekoSpaeter = [];
        if (!sg.abs.length) laeufe.push({ text: '', options: { lang: SPR, fontFace: TEXT_SCHRIFT, fontSize: 12 } });
        sg.abs.forEach(function (e, k) {
          var a = absatz(doc, e.b, i === 0 && k === 0, breitePt, e.z);
          // Runde 3: Fläche/Linien im Titel-Platzhalter: Formen an der geschätzten Stelle (der Text bleibt ein Feld); gedreht: weggelassen
          var vd = doc.vorlagen[e.b.vorlage], d = !trennen && dekoVon(doc, vd);
          if (d && drehWinkel(r)) meldungen.push('Eine Linie oder Fläche einer Formatvorlage in einem gedrehten Textrahmen ' + (info.si < 0 ? 'im Folienmaster' : 'auf Folie ' + masterNr) + ' fehlt in PowerPoint.');
          else if (d) dekoSpaeter.push({ d: d, v: vd, y: cursor + (pt + a.davorPt) / 72, textPt: a.textPt });
          laeufe = laeufe.concat(a.laeufe); pt += a.hoehePt;
        });
        dekoSpaeter.forEach(function (q) {
          var eL = zahl(q.v.einzugLinks) || 0, eR = zahl(q.v.einzugRechts) || 0, eE = zahl(q.v.einzugErste) || 0, l0 = Math.min(eL, eL + eE);
          dekoFormen(folie, q.d, x + mmZuIn(l0), Math.max(0.05, w - mmZuIn(l0) - mmZuIn(eR)), q.y, q.textPt);
        });
        var boxH = nurText ? h : (letzter ? Math.max(0.3, unten - cursor) : Math.max(0.2, pt / 72));
        var opt = textOpt(x, cursor, w, boxH);
        if (r === titelRahmen) opt.placeholder = 'titel';
        else if (nurText && info.inhalt && info.inhalt[r.id]) opt.placeholder = info.inhalt[r.id];
        if (opt.placeholder && info.si >= 0) PH[info.si].push({ rahmen: r.id, titel: r === titelRahmen, ln: nurText && sf && sf.line ? linieXml(sf.line) : null });
        if (nurText && sf) {   // PptxGenJS schreibt die Kontur nicht in einen Platzhalter: sie kommt beim Nachziehen (phNachziehen)
          if (sf.fill) opt.fill = { color: sf.fill };
          if (sf.line && !opt.placeholder) opt.line = sf.line;
        }
        if (nurText) autofitVormerken(r, opt, info.si);
        if (drehWinkel(r) && nurText) opt.rotate = drehWinkel(r);   // gedrehter Textrahmen (ein Textfeld dreht sich um seine Mitte = Rahmenmitte)
        if (link && !feldLink(opt, laeufe, link)) meldungen.push('Ein Link an einem Textrahmen ' + (info.si < 0 ? 'im Folienmaster' : 'auf Folie ' + masterNr) + ' ist weggelassen, weil jedes Wort darin schon einen eigenen Link hat.');
        folie.addText(laeufe, opt);
        cursor += pt / 72;
      });
    })();
  }

  /* ---------- Erzeugen ---------- */
  function ladeBibliothek() {
    if (typeof window.PptxGenJS === 'function') return Promise.resolve();
    var i = 0;
    function versuche() {
      return LW.ladeSkript(BIB_URLS[i]).then(function () {
        if (typeof window.PptxGenJS !== 'function') throw new Error('Die Bibliothek ist geladen, aber unbrauchbar.');
      }, function (e) {
        i += 1;
        if (i < BIB_URLS.length) return versuche();
        throw e;
      });
    }
    return versuche();
  }

  /* Bilder aller Blöcke und freien Bilder vorab holen (LW.medien ist asynchron); fehlende bleiben aus der Liste.
     Objekte, die weder Form noch freies Bild sind, vorab mit LW.objekte.alsPng umrechnen (12 Pixel je mm). */
  var bilder = {};
  function alleRahmen(doc) {
    var l = [];
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (r) l.push(r); }); });
    ((doc.master && doc.master.elemente) || []).forEach(function (r) { if (r) l.push(r); });
    return l;
  }
  function holeBilder(doc) {
    bilder = {};
    var ids = {};
    alleRahmen(doc).forEach(function (r) {
      if (r.typ === 'bild' && r.medienId) ids[r.medienId] = 1;
      (r.bloecke || []).forEach(function (b) { if (b && b.typ === 'bild' && b.medienId) ids[b.medienId] = 1; });
    });
    return Promise.all(Object.keys(ids).map(function (id) {
      return Promise.resolve().then(function () { return LW.medien.hole(id); }).then(function (m) { if (m && m.dataUrl) bilder[id] = m; }, function () { /* fehlt: Platzhalter */ });
    }));
  }
  function holeObjekte(doc) {
    objPng = {};
    var liste = alleRahmen(doc).filter(function (r) { return r.typ !== 'text' && (r.typ !== 'form' || !FORMEN[r.form]) && r.typ !== 'bild' && r.typ !== 'medium'; });
    return Promise.all(liste.map(function (r) {
      return Promise.resolve().then(function () { return LW.objekte.alsPng(r, doc, { ppmm: 12 }); })
        .then(function (p) { if (p && p.dataUrl) objPng[r.id] = p; else throw new Error('leer'); })
        .catch(function () { if (r.typ === 'zeichnung') { try { objPng[r.id] = zeichnungPng(r, 12); } catch (e) { /* Meldung beim Einsetzen */ } } });
    }));
  }
  /* Video und Ton: Rohdaten (LW.medien.bytesVon, auch aus der Datei-Ablage) und Vorschaubild (posterId, sonst Bild des Rahmentyps) */
  function holeMedien(doc) {
    medienDaten = {}; poster = {};
    var liste = alleRahmen(doc).filter(function (r) { return r.typ === 'medium'; }), ids = {};
    (doc.seiten || []).forEach(function (s) { var a = aufnahmeRahmen(doc, s); if (a) { liste.push(a); poster[a.id] = lautsprecherPng(); } });
    liste.forEach(function (r) { if (r.medienId) ids[r.medienId] = 1; });
    var arbeit = Object.keys(ids).map(function (mid) {
      return Promise.all([LW.medien.bytesVon(mid), LW.medien.hole(mid)]).then(function (t) {
        if (!t[0] || !t[0].length) return;
        medienDaten[mid] = { b64: LW.medien.b64AusBytes(t[0]), mime: t[1] && t[1].typ };
      }).catch(function () { /* fehlt: Meldung beim Einsetzen */ });
    });
    liste.forEach(function (r) {
      if (r.aufnahme) return;   // Lautsprecher-Symbol, oben gesetzt
      arbeit.push(Promise.resolve().then(function () {
        if (!r.posterId) throw new Error('ohne');
        return LW.medien.hole(r.posterId).then(function (m) { if (!m || !m.dataUrl) throw new Error('leer'); return alsPngDaten(m.dataUrl); });
      }).catch(function () {
        return LW.objekte.alsPng(r, doc, { ppmm: 8 }).then(function (p) { if (!p || !p.dataUrl) throw new Error('leer'); return alsPngDaten(p.dataUrl); });
      }).then(function (d) { poster[r.id] = d; }, function () { /* ohne Vorschaubild: PowerPoint zeigt das Standardbild */ }));
    });
    return Promise.all(arbeit);
  }

  /* ---------- Folienlayouts (PptxGenJS «defineSlideMaster» = Folienlayout unter dem einen Folienmaster) ----------
     Je Kombination aus Titelplatzhalter, «ohne Masterelemente» und «mit/ohne Foliennummer» ein Layout. Hintergrund und Foliennummer
     stehen im Layout; die Masterelemente stehen im Folienmaster selbst (masterNachziehen). Ein Layout für Folien mit seite.ohneMaster
     blendet sie aus (showMasterSp="0", in PowerPoint «Hintergrundgrafiken ausblenden"). */
  var LAY = null, MU_FOLIE = [], UMFLUSS_FOLIE = [], WZ_BILD = null;
  function nummerOptionen(doc) {
    var f = doc.foliennummer;
    if (!f || !f.an || doc.art !== 'praesentation') return null;
    var B = +doc.format.b || 338.67, H = +doc.format.h || 190.5, ort = f.ort === 'ul' || f.ort === 'um' ? f.ort : 'ur', bw = 40, x = ort === 'ul' ? 10 : ort === 'um' ? 0 : B - 10 - bw;
    if (ort === 'um') bw = B;
    // wie am Bildschirm: 11 pt, 6 mm über dem unteren Rand, Textfarbe des Designs
    return { x: mmZuIn(x), y: mmZuIn(H - 6 - 6), w: mmZuIn(bw), h: mmZuIn(6), fontFace: TEXT_SCHRIFT, fontSize: 11, color: hexOhne(LW.farbe(doc, '@text', '#2C100E'), '2C100E'),
      align: ort === 'ul' ? 'left' : ort === 'um' ? 'center' : 'right', valign: 'bottom', margin: 0 };
  }
  /* K-09: Muster einer Folie (67b-muster.js). null = nur das Standardmuster (wie bisher im Folienmaster).
     Sonst { kette, name, elemente (die Objekte der weiteren Muster, Basis zuerst), ohneStd (Kette ohne Standard: Masterobjekte ausblenden),
     proFolie (die Folie überschreibt Musterobjekte: Musterobjekte stehen dann auf der Folie selbst, Master ausgeblendet) } */
  function musterFuer(doc, seite) {
    var M = LW.muster; if (!M || !M.musterVon || !seite) return null;
    var kette = M.musterVon(doc, seite), eigene = kette.filter(function (k) { return k !== 'standard'; });
    var ueber = (seite.rahmen || []).some(function (r) { return r && r.vonMuster; });
    if (!eigene.length && !ueber) return null;
    var el = [];
    eigene.forEach(function (k) { ((M.hole(doc, k) || {}).elemente || []).forEach(function (r) { if (r) el.push(r); }); });
    return { kette: kette.join('>'), name: M.name(doc, kette[kette.length - 1]), elemente: el, ohneStd: kette[0] !== 'standard', proFolie: ueber };
  }
  function layoutFuer(pptx, doc, seite, si, titelRahmen, inhalte) {
    inhalte = inhalte || [];
    var nummer = !!LAY.nummer && !(doc.foliennummer.ersteAuslassen && si === 0);
    // Runde 3: Layout mit eigenem Hintergrund oder eigenen Elementen (doc.stil.folie.layouts[seite.layout]). «Ohne Master» blendet
    // Master- und Layoutelemente aus, der Hintergrund bleibt (Ergänzung 2).
    var ls = layoutStil(doc, seite.layout), lsEl = ls && Array.isArray(ls.elemente) ? ls.elemente.filter(Boolean) : [];
    // K-09: weiteres Muster = eigenes Folienlayout mit seinen Objekten und seinem Hintergrund; ohne Basis «Standard» blendet es die Masterobjekte aus
    var mu = musterFuer(doc, seite), muEl = mu && !mu.proFolie ? mu.elemente : [];
    var ohne = !!(seite.ohneMaster && (LAY.mitElementen || lsEl.length || muEl.length));
    var stdWeg = !!(!seite.ohneMaster && mu && (mu.ohneStd || mu.proFolie) && LAY.mitElementen);
    var muHg = mu ? LW.hintergrund(doc, seite) : null; muHg = muHg && muHg !== '#FFFFFF' ? hexOhne(muHg, null) : null;
    var typ = layoutTyp(seite.layout, !!titelRahmen, inhalte.length);
    var key = (titelRahmen ? [titelRahmen.x, titelRahmen.y, titelRahmen.b, titelRahmen.h].join(',') : '-') + '|' + (ohne ? 1 : 0) + '|' + (nummer ? 1 : 0) + (ls ? '|L:' + seite.layout : '') +
      (mu ? '|M:' + (mu.proFolie ? 'folie' : mu.kette) + '|' + (stdWeg ? 1 : 0) + '|' + (muHg || '') : '') +
      '|T:' + (typ || '-') + inhalte.map(function (e) { return ';' + [e.r.x, e.r.y, e.r.b, e.r.h].join(','); }).join('');
    LAY.folieTyp[si] = typ;
    if (LAY.namen[key]) return LAY.namen[key];
    var basis = titelRahmen ? ((LW.LAYOUTS[seite.layout] && LW.LAYOUTS[seite.layout].name) || 'Mit Titel') : 'Ohne Titel';
    var name = basis + (mu && !mu.proFolie ? ' – Muster ' + mu.name : '') + (ohne || stdWeg ? ' (ohne Masterelemente)' : '') + (LAY.nummer && !nummer ? ' (ohne Foliennummer)' : ''), n = 2, frei = name;
    var vergeben = function (x) { return Object.keys(LAY.namen).some(function (k) { return LAY.namen[k] === x; }); };
    while (vergeben(frei)) frei = name + ' ' + (n++);
    var def = { title: frei, objects: [] };
    if (titelRahmen) def.objects.push({ placeholder: { options: Object.assign({ name: 'titel', type: 'title' }, textOpt(mmZuIn(titelRahmen.x), mmZuIn(titelRahmen.y), mmZuIn(titelRahmen.b), mmZuIn(titelRahmen.h))), text: '' } });
    inhalte.forEach(function (e) { def.objects.push({ placeholder: { options: Object.assign({ name: e.name, type: 'body' }, textOpt(mmZuIn(e.r.x), mmZuIn(e.r.y), mmZuIn(e.r.b), mmZuIn(e.r.h))), text: '' } }); });
    if (LAY.hg) def.background = { color: LAY.hg };
    if (muHg) def.background = { color: muHg };   // K-09: Hintergrund aus der Musterkette (LW.hintergrund kennt sie, 67b-muster.js)
    var lhg = ls && ls.hintergrund ? farbHex(doc, ls.hintergrund, null) : null;
    if (lhg) def.background = { color: lhg };
    if (nummer) def.slideNumber = Object.assign({}, LAY.nummer);
    pptx.defineSlideMaster(def);
    LAY.namen[key] = frei;
    if (typ) LAY.typen[frei] = typ;
    if ((ohne || stdWeg) && LAY.mitElementen) LAY.ohneMaster.push(frei);
    // Elemente des Layouts: entstehen auf einer Hilfsfolie und wandern danach in dieses Folienlayout (layoutsNachziehen).
    // Reihenfolge wie im Editor: Objekte der Muster (Basis zuerst), darüber die festen Elemente des Layouts.
    var alleEl = ohne ? [] : muEl.concat(lsEl);
    if (alleEl.length) {
      var ekey = (ls ? 'L:' + seite.layout : '') + '|' + (muEl.length ? 'M:' + mu.kette : '');
      (LAY.layoutEl[ekey] = LAY.layoutEl[ekey] || []).push(frei); LAY.quelle[ekey] = alleEl;
    }
    return frei;
  }
  function layoutStil(doc, layoutId) {
    var f = stilTeil(doc, 'folie'), l = f && f.layouts && typeof f.layouts === 'object' ? f.layouts[layoutId] : null;
    return l && typeof l === 'object' && (l.hintergrund || (Array.isArray(l.elemente) && l.elemente.length)) ? l : null;
  }

  /* ---------- Nachziehen in der fertigen Datei (JSZip) ---------- */
  function xmlAttr(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var DEKO_EXT = '<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>';
  /* Objektnamen und Alternativtext (descr) einsetzen, «dekorativ» als Kennzeichen wie in PowerPoint («Als dekorativ markieren») */
  function objekteBenennen(t) {
    return t.replace(/<p:cNvPr ([^>]*?)name="LWOBJ_(\d+)"([^>]*?)(\/?)>/g, function (alles, vor, nr, nach, zu) {
      var o = objNamen[+nr]; if (!o) return alles;
      if (o.behalte) return '<p:cNvPr ' + vor + 'name="' + xmlAttr(o.name) + '"' + nach + zu + '>';
      var attr = (vor + nach).replace(/\s*descr="[^"]*"/g, '').trim();
      var kopf = '<p:cNvPr ' + attr + ' name="' + xmlAttr(o.name) + '" descr="' + xmlAttr(o.alt) + '"';
      if (!o.deko) return kopf + zu + '>';
      return zu ? kopf + '>' + DEKO_EXT + '</p:cNvPr>' : kopf + '>' + '<!--LWDEKO-->';
    }).replace(/<!--LWDEKO-->([\s\S]*?)<\/p:cNvPr>/g, function (a, innen) { return innen + DEKO_EXT + '</p:cNvPr>'; });
  }
  function relsLesen(t) {
    var m = {}, re = /<Relationship\b([^>]*?)\/?>/g, x;
    while ((x = re.exec(t || ''))) {
      var a = x[1], id = /\bId="([^"]+)"/.exec(a), ty = /\bType="([^"]+)"/.exec(a), ta = /\bTarget="([^"]*)"/.exec(a), mo = /\bTargetMode="([^"]+)"/.exec(a);
      if (id) m[id[1]] = { type: ty ? ty[1] : '', target: ta ? ta[1] : '', mode: mo ? mo[1] : '' };
    }
    return m;
  }
  /* Die Masterelemente wurden auf eine Hilfsfolie (die letzte) gelegt. Hier wandern ihre Formen in den Folienmaster (slideMaster1.xml),
     mit Bildern und Links; die Hilfsfolie wird danach ganz entfernt. Hintergrund des Masters und Kennzeichen «ohne Masterelemente». */
  function masterNachziehen(zip, info) {
    var dateien = {};
    var lies = function (p) { var f = zip.file(p); return f ? f.async('string') : Promise.resolve(null); };
    var pfade = ['ppt/slideMasters/slideMaster1.xml', 'ppt/slideMasters/_rels/slideMaster1.xml.rels', 'ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels', '[Content_Types].xml', 'docProps/app.xml'];
    if (info.hilfe) pfade.push('ppt/slides/slide' + info.hilfe + '.xml', 'ppt/slides/_rels/slide' + info.hilfe + '.xml.rels');
    zip.forEach(function (p) { if (/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(p)) pfade.push(p); });
    return Promise.all(pfade.map(function (p) { return lies(p).then(function (t) { dateien[p] = t; }); })).then(function () {
      var M = 'ppt/slideMasters/slideMaster1.xml', MR = 'ppt/slideMasters/_rels/slideMaster1.xml.rels';
      var master = dateien[M], mrels = dateien[MR];
      if (!master || !mrels) throw new Error('Der Folienmaster fehlt in der Datei.');
      // Hintergrund des Masters
      if (info.hg) {
        master = master.replace(/<p:bg>[\s\S]*?<\/p:bg>/, '');
        master = master.replace(/(<p:cSld\b[^>]*>)/, '$1<p:bg><p:bgPr><a:solidFill><a:srgbClr val="' + info.hg + '"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>');
      }
      // Layouts «ohne Masterelemente»
      Object.keys(dateien).forEach(function (p) {
        if (!/slideLayout\d+\.xml$/.test(p) || !dateien[p]) return;
        var nm = /<p:cSld name="([^"]*)"/.exec(dateien[p]);
        if (nm && info.ohneMaster.indexOf(nm[1].replace(/&amp;/g, '&')) >= 0 && dateien[p].indexOf('showMasterSp=') < 0) zip.file(p, dateien[p].replace('<p:sldLayout ', '<p:sldLayout showMasterSp="0" '));
      });
      if (info.hilfe) {
        var sp = dateien['ppt/slides/slide' + info.hilfe + '.xml'] || '', srels = relsLesen(dateien['ppt/slides/_rels/slide' + info.hilfe + '.xml.rels']);
        var baum = /<p:spTree>([\s\S]*)<\/p:spTree>/.exec(sp), teile = [];
        if (baum) {
          var re = /<p:(sp|pic|cxnSp|graphicFrame)>[\s\S]*?<\/p:\1>/g, x;
          while ((x = re.exec(baum[1]))) if (x[0].indexOf('<p:ph ') < 0) teile.push(x[0]);
        }
        var neueRels = '', zaehler = 0, idNr = 3000;
        var inhalt = teile.join('').replace(/<p:cNvPr id="\d+"/g, function () { return '<p:cNvPr id="' + (idNr++) + '"'; });
        // Relative Sprünge: PowerPoint-Aktion statt Beziehung
        inhalt = inhalt.replace(/<a:hlinkClick r:id="(rId\d+)"[^>]*?(\/?)>/g, function (a, rid, zu) {
          var rel = srels[rid];
          if (rel && /^LWSPRUNG:/.test(rel.target)) return '<a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=' + rel.target.slice(9) + '"' + zu + '>';
          return a;
        });
        var umbenannt = {};
        inhalt = inhalt.replace(/r:(embed|id|link)="(rId\d+)"/g, function (a, art, rid) {
          var rel = srels[rid]; if (!rel) return a;
          if (!umbenannt[rid]) {
            umbenannt[rid] = 'rIdLw' + (++zaehler);
            var ziel = rel.target;
            if (/\/slide$/.test(rel.type) && !/^\.\.\//.test(ziel)) ziel = '../slides/' + ziel;   // Sprung auf eine Folie: Pfad vom Master aus
            neueRels += '<Relationship Id="' + umbenannt[rid] + '" Type="' + rel.type + '" Target="' + ziel + '"' + (rel.mode ? ' TargetMode="' + rel.mode + '"' : '') + '/>';
          }
          return 'r:' + art + '="' + umbenannt[rid] + '"';
        });
        master = master.replace(/<\/p:spTree>/, inhalt + '</p:spTree>');
        mrels = mrels.replace('</Relationships>', neueRels + '</Relationships>');
        // Hilfsfolie entfernen (Folie, Notizen, Verweise in presentation.xml, Inhaltstypen, Zähler in app.xml)
        var pres = dateien['ppt/presentation.xml'], prels = dateien['ppt/_rels/presentation.xml.rels'], ct = dateien['[Content_Types].xml'], app = dateien['docProps/app.xml'];
        var prr = relsLesen(prels), ridHilfe = null;
        Object.keys(prr).forEach(function (k) { if (prr[k].target === 'slides/slide' + info.hilfe + '.xml') ridHilfe = k; });
        if (ridHilfe) {
          pres = pres.replace(new RegExp('<p:sldId [^>]*r:id="' + ridHilfe + '"\\s*/>'), '');
          prels = prels.replace(new RegExp('<Relationship [^>]*Id="' + ridHilfe + '"[^>]*/>'), '');
        }
        if (zip.file('ppt/slides/_rels/slide' + info.hilfe + '.xml.rels')) zip.remove('ppt/slides/_rels/slide' + info.hilfe + '.xml.rels');
        zip.remove('ppt/slides/slide' + info.hilfe + '.xml');
        if (zip.file('ppt/notesSlides/notesSlide' + info.hilfe + '.xml')) zip.remove('ppt/notesSlides/notesSlide' + info.hilfe + '.xml');
        if (zip.file('ppt/notesSlides/_rels/notesSlide' + info.hilfe + '.xml.rels')) zip.remove('ppt/notesSlides/_rels/notesSlide' + info.hilfe + '.xml.rels');
        ct = ct.replace(new RegExp('<Override [^>]*PartName="/ppt/slides/slide' + info.hilfe + '\\.xml"[^>]*/>'), '')
          .replace(new RegExp('<Override [^>]*PartName="/ppt/notesSlides/notesSlide' + info.hilfe + '\\.xml"[^>]*/>'), '');
        if (app) {
          app = app.replace(/<Slides>(\d+)<\/Slides>/, function (a, n) { return '<Slides>' + Math.max(0, +n - 1) + '</Slides>'; })
            .replace(/<Notes>(\d+)<\/Notes>/, function (a, n) { return '<Notes>' + Math.max(0, +n - 1) + '</Notes>'; });
          zip.file('docProps/app.xml', app);
        }
        zip.file('ppt/presentation.xml', pres); zip.file('ppt/_rels/presentation.xml.rels', prels); zip.file('[Content_Types].xml', ct);
      }
      zip.file(M, master); zip.file(MR, mrels);
    });
  }
  /* ---------- Runde 3: Elemente der Folienlayouts (doc.stil.folie.layouts[..].elemente) ----------
     Wie beim Master: Die Elemente entstehen auf einer Hilfsfolie je Layout und wandern hier in jedes PowerPoint-Folienlayout, das für
     dieses Layout angelegt wurde (in spTree vor die Platzhalter, also hinter den Inhalt jeder Folie und über die Masterelemente).
     Erst wird alles gerechnet, dann geschrieben; die Hilfsfolien werden in jedem Fall entfernt (auch wenn das Übertragen scheitert). */
  function layoutsNachziehen(zip, info) {
    var lies = function (p) { var f = zip.file(p); return f ? f.async('string') : Promise.resolve(null); };
    var dateien = {}, pfade = [];
    zip.forEach(function (p) { if (/^ppt\/slideLayouts\/(_rels\/)?slideLayout\d+\.xml(\.rels)?$/.test(p)) pfade.push(p); });
    info.layouts.forEach(function (l) { pfade.push('ppt/slides/slide' + l.nr + '.xml', 'ppt/slides/_rels/slide' + l.nr + '.xml.rels'); });
    var arbeit = Promise.all(pfade.map(function (p) { return lies(p).then(function (t) { dateien[p] = t; }); })).then(function () {
      var neu = {};   // Pfad -> neuer Inhalt
      var layoutVon = {};
      Object.keys(dateien).forEach(function (p) {
        var m = /^ppt\/slideLayouts\/slideLayout(\d+)\.xml$/.exec(p); if (!m || !dateien[p]) return;
        var nm = /<p:cSld name="([^"]*)"/.exec(dateien[p]);
        if (nm) layoutVon[nm[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')] = m[1];
      });
      var zaehler = 0, idNr = 4000, fehlt = 0;
      info.layouts.forEach(function (l) {
        var sp = dateien['ppt/slides/slide' + l.nr + '.xml'] || '', srels = relsLesen(dateien['ppt/slides/_rels/slide' + l.nr + '.xml.rels']);
        var baum = /<p:spTree>([\s\S]*)<\/p:spTree>/.exec(sp), teile = [], x;
        if (baum) { var re = /<p:(sp|pic|cxnSp|graphicFrame)>[\s\S]*?<\/p:\1>/g; while ((x = re.exec(baum[1]))) if (x[0].indexOf('<p:ph ') < 0) teile.push(x[0]); }
        l.namen.forEach(function (name) {
          var nr = layoutVon[name]; if (!nr) { fehlt++; return; }
          var LP = 'ppt/slideLayouts/slideLayout' + nr + '.xml', LR = 'ppt/slideLayouts/_rels/slideLayout' + nr + '.xml.rels';
          var lay = neu[LP] || dateien[LP], lrels = neu[LR] || dateien[LR];
          if (!lay || !lrels) { fehlt++; return; }
          var inhalt = teile.join('').replace(/<p:cNvPr id="\d+"/g, function () { return '<p:cNvPr id="' + (idNr++) + '"'; });
          inhalt = inhalt.replace(/<a:hlinkClick r:id="(rId\d+)"[^>]*?(\/?)>/g, function (a, rid, zu) {
            var rel = srels[rid];
            if (rel && /^LWSPRUNG:/.test(rel.target)) return '<a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=' + rel.target.slice(9) + '"' + zu + '>';
            return a;
          });
          var umbenannt = {}, neueRels = '';
          inhalt = inhalt.replace(/r:(embed|id|link)="(rId\d+)"/g, function (a, art, rid) {
            var rel = srels[rid]; if (!rel) return a;
            if (!umbenannt[rid]) {
              umbenannt[rid] = 'rIdLwL' + (++zaehler);
              var ziel = rel.target;
              if (/\/slide$/.test(rel.type) && !/^\.\.\//.test(ziel)) ziel = '../slides/' + ziel;
              neueRels += '<Relationship Id="' + umbenannt[rid] + '" Type="' + rel.type + '" Target="' + ziel + '"' + (rel.mode ? ' TargetMode="' + rel.mode + '"' : '') + '/>';
            }
            return 'r:' + art + '="' + umbenannt[rid] + '"';
          });
          // vor den Platzhaltern: direkt nach den Gruppeneigenschaften des Formbaums
          var gp = /(<p:spTree>[\s\S]*?(?:<p:grpSpPr\s*\/>|<p:grpSpPr>[\s\S]*?<\/p:grpSpPr>))/.exec(lay);
          if (!gp) { fehlt++; return; }
          neu[LP] = lay.replace(gp[1], gp[1] + inhalt);
          neu[LR] = lrels.replace('</Relationships>', neueRels + '</Relationships>');
        });
      });
      Object.keys(neu).forEach(function (p) { zip.file(p, neu[p]); });
      if (fehlt) throw new Error('Layout nicht gefunden (' + fehlt + ')');
    });
    var weg = function () { return info.layouts.reduce(function (pr, l) { return pr.then(function () { return hilfsfolieEntfernen(zip, l.nr); }); }, Promise.resolve()); };
    return arbeit.then(weg, function (e) { return weg().then(function () { throw e; }); });
  }
  /* Eine Hilfsfolie ganz entfernen (Folie, Notizen, Verweise in presentation.xml, Inhaltstypen, Zähler in app.xml) */
  function hilfsfolieEntfernen(zip, nr) {
    var lies = function (p) { var f = zip.file(p); return f ? f.async('string') : Promise.resolve(null); };
    return Promise.all(['ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels', '[Content_Types].xml', 'docProps/app.xml'].map(lies)).then(function (t) {
      var pres = t[0], prels = t[1], ct = t[2], app = t[3];
      var prr = relsLesen(prels), rid = null;
      Object.keys(prr).forEach(function (k) { if (prr[k].target === 'slides/slide' + nr + '.xml') rid = k; });
      if (rid) {
        pres = pres.replace(new RegExp('<p:sldId [^>]*r:id="' + rid + '"\\s*/>'), '');
        prels = prels.replace(new RegExp('<Relationship [^>]*Id="' + rid + '"[^>]*/>'), '');
      }
      ['ppt/slides/_rels/slide' + nr + '.xml.rels', 'ppt/slides/slide' + nr + '.xml', 'ppt/notesSlides/notesSlide' + nr + '.xml', 'ppt/notesSlides/_rels/notesSlide' + nr + '.xml.rels']
        .forEach(function (p) { if (zip.file(p)) zip.remove(p); });
      ct = ct.replace(new RegExp('<Override [^>]*PartName="/ppt/slides/slide' + nr + '\\.xml"[^>]*/>'), '')
        .replace(new RegExp('<Override [^>]*PartName="/ppt/notesSlides/notesSlide' + nr + '\\.xml"[^>]*/>'), '');
      if (app) {
        app = app.replace(/<Slides>(\d+)<\/Slides>/, function (a, n) { return '<Slides>' + Math.max(0, +n - 1) + '</Slides>'; })
          .replace(/<Notes>(\d+)<\/Notes>/, function (a, n) { return '<Notes>' + Math.max(0, +n - 1) + '</Notes>'; });
        zip.file('docProps/app.xml', app);
      }
      zip.file('ppt/presentation.xml', pres); zip.file('ppt/_rels/presentation.xml.rels', prels); zip.file('[Content_Types].xml', ct);
    });
  }
  /* Marken aus «lang» (siehe marke()): Grossbuchstaben/Kapitälchen als cap-Attribut des Laufs, Farbe des Aufzählungszeichens als <a:buClr> */
  function markenNachziehen(t) {
    if (t.indexOf('x-lwm-') < 0) return t;
    if (LISTE_FARBE) t = t.replace(/<a:p>(?:(?!<\/a:p>)[\s\S])*?<\/a:p>/g, function (p) {
      if (!/lang="x-lwm-[gk]?b(?:e\d+)?"/.test(p) || p.indexOf('<a:buClr>') >= 0) return p;
      return p.replace(/(<a:pPr\b[^>]*>(?:(?!<\/a:pPr>)[\s\S])*?)(<a:buSzPct|<a:buSzPts|<a:buFont|<a:buChar|<a:buAutoNum)/, '$1<a:buClr><a:srgbClr val="' + LISTE_FARBE + '"/></a:buClr>$2');
    });
    // Einzüge (marL, marR, indent in EMU) im <a:pPr> des Absatzes; in Listen kommt der linke Einzug zum Einzug der Liste dazu
    if (EINZUEGE.length && /lang="x-lwm-[gkb]*e\d+"/.test(t)) t = t.replace(/<a:p>(?:(?!<\/a:p>)[\s\S])*?<\/a:p>/g, function (p) {
      var m = /lang="x-lwm-[gkb]*e(\d+)"/.exec(p), ez = m && EINZUEGE[+m[1]];
      if (!ez) return p;
      var emu = function (mm) { return Math.round(mm * EMU_MM); };
      var setze = function (attr) {
        var a = {}, rest = String(attr || '').replace(/\s(marL|marR|indent)="(-?\d+)"/g, function (x, k, w) { a[k] = +w; return ''; });
        var marL = ez.liste ? (a.marL || 0) + emu(ez.marL) : emu(ez.marL);
        var indent = ez.liste && !ez.indent ? (a.indent || 0) : emu(ez.indent);
        if (marL + indent < 0) indent = -marL;
        return rest + ' marL="' + marL + '"' + (ez.marR ? ' marR="' + emu(ez.marR) + '"' : (a.marR ? ' marR="' + a.marR + '"' : '')) + ' indent="' + indent + '"';
      };
      if (/<a:pPr\b/.test(p)) return p.replace(/<a:pPr\b([^>]*?)(\/?)>/, function (x, attr, zu) { return '<a:pPr' + setze(attr) + zu + '>'; });
      return p.replace('<a:p>', '<a:p><a:pPr' + setze('') + '/>');
    });
    return t.replace(/lang="x-lwm-([gkb]*)(?:e\d+)?"/g, function (a, f) {
      return 'lang="' + SPR + '"' + (f.indexOf('g') >= 0 ? ' cap="all"' : f.indexOf('k') >= 0 ? ' cap="small"' : '');
    });
  }

  /* Foliennummer «Folie n» und «n / N»: Feld bleibt echt (Nummer rechnet PowerPoint), der Zusatz steht als Text daneben; N ist fest. */
  function nummerText(t, info) {
    if (t.indexOf('type="slidenum"') < 0) return t;
    return t.replace(/<a:fld [^>]*type="slidenum"[^>]*>[\s\S]*?<\/a:fld>/g, function (fld) {
      fld = fld.replace(/<a:t>(?:null|undefined|)<\/a:t>/, '<a:t>\u2039#\u203A</a:t>');   // Master und Layouts: Platzhalter wie in PowerPoint
      if (!info.form || info.form === 'n') return fld;
      var rpr = '<a:rPr lang="' + SPR + '" dirty="0"/>';
      if (info.form === 'Folie n') return '<a:r>' + rpr + '<a:t>Folie </a:t></a:r>' + fld;
      return fld + '<a:r>' + rpr + '<a:t> / ' + info.N + '</a:t></a:r>';
    });
  }

  /* ---------- Etappe 5: Übergänge und Animationen in der Folien-XML ----------
     PptxGenJS kennt beides nicht. Nach dem Erzeugen wird jede ppt/slides/slideN.xml ergänzt, an der Stelle, die das Schema verlangt:
     <p:sld> = cSld, clrMapOvr, transition, timing, extLst. Aufbau wie ihn PowerPoint selbst schreibt (tmRoot -> mainSeq -> Klick-Gruppen -> Effekte).
     LW.pptx.animationenSchreiben = false: keine <p:timing> (Animationen, automatischer Start, Schleife, stumm fallen weg, mit Hinweis). */
  LW.pptx.animationenSchreiben = true;
  LW.pptx.ohneGruppen = false;   // X-02a: true = Gruppen nicht als <p:grpSp> schreiben (Formen einzeln, wie vor X-02a)
  var NS_MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006', NS_P14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main';
  var ZAEHL = null;         // Zähler für zusammenfassende Hinweise eines Exports

  /* Richtung: seite.uebergang.richtung ist die Seite, VON der die neue Folie kommt. PowerPoint schreibt in dir die Richtung der BEWEGUNG
     (ST_TransitionSideDirectionType): «von rechts» bewegt sich nach links.
       richtung 'rechts' -> dir="l"   'links' -> dir="r"   'oben' -> dir="d"   'unten' -> dir="u"
     Gegenprobe mit LibreOffice: Dessen PowerPoint-Export schreibt für «Schieben von links» (pushWipe fromLeft) dir="r" und für «von unten» dir="u".
     (Dessen Import liest bei push/pull l und r umgekehrt; das ist eine Ungenauigkeit von LibreOffice, nicht dieser Datei.)
     Schieben = push, Wischen = wipe, Aufdecken = pull (die alte Folie wird in Richtung dir weggezogen), alle mit derselben Zuordnung.
     Teilen: 'waagrecht' -> orient="horz", 'senkrecht' -> orient="vert", immer dir="out". Tempo spd aus der Dauer (PowerPoint: fast 0,5 s,
     med 0,75 s, slow 1 s); die genaue Dauer steht zusätzlich als p14:dur (PowerPoint 2010 und neuer) in mc:AlternateContent mit Rückfall. */
  var DIR = { rechts: 'l', links: 'r', oben: 'd', unten: 'u' };
  function uebergangXml(seite) {
    var u = seite && seite.uebergang;
    if (!u || typeof u !== 'object') return '';
    var dir = DIR[u.richtung] || 'l', kind = '';
    switch (u.art) {
      case 'ueberblenden': kind = '<p:fade/>'; break;
      case 'schwarzblende': kind = '<p:fade thruBlk="1"/>'; break;
      case 'schieben': kind = '<p:push dir="' + dir + '"/>'; break;
      case 'wischen': kind = '<p:wipe dir="' + dir + '"/>'; break;
      case 'aufdecken': kind = '<p:pull dir="' + dir + '"/>'; break;
      case 'teilen': kind = '<p:split orient="' + (u.richtung === 'senkrecht' ? 'vert' : 'horz') + '" dir="out"/>'; break;
      case 'zoomen': kind = '<p:zoom dir="in"/>'; break;
      default: kind = '';
    }
    var auto = +u.auto > 0 ? Math.round(+u.auto * 1000) : 0;
    if (!kind && !auto) return '';
    var dauer = Math.max(0.2, Math.min(5, +u.dauer > 0 ? +u.dauer : 0.6)), dms = Math.round(dauer * 1000);
    var spd = dauer < 0.625 ? 'fast' : dauer < 0.875 ? 'med' : 'slow';
    var weiter = auto ? ' advClick="1" advTm="' + auto + '"' : '';
    if (!kind) return '<p:transition' + weiter + '/>';
    return '<mc:AlternateContent xmlns:mc="' + NS_MC + '"><mc:Choice xmlns:p14="' + NS_P14 + '" Requires="p14">' +
      '<p:transition spd="' + spd + '" p14:dur="' + dms + '"' + weiter + '>' + kind + '</p:transition></mc:Choice>' +
      '<mc:Fallback><p:transition spd="' + spd + '"' + weiter + '>' + kind + '</p:transition></mc:Fallback></mc:AlternateContent>';
  }

  /* Effekte: was PowerPoint echt bekommt. Alles andere wird «Einblenden» (ein Hinweis je Export). */
  var FLIEG = { unten: [4, '#ppt_x', '1+#ppt_h/2'], oben: [1, '#ppt_x', '0-#ppt_h/2'], links: [8, '0-#ppt_w/2', '#ppt_y'], rechts: [2, '1+#ppt_w/2', '#ppt_y'] };
  function effektVon(a) {
    var g = a.gruppe, e = a.effekt;
    if (g === 'eingang' && (e === 'erscheinen' || e === 'einblenden' || e === 'einfliegen' || e === 'zoomen')) return { klasse: 'entr', effekt: e };
    if (g === 'ausgang' && (e === 'verschwinden' || e === 'ausblenden')) return { klasse: 'exit', effekt: e };
    return { klasse: 'entr', effekt: 'einblenden', ersetzt: true };
  }
  function ms(s, vorgabe) { var v = +s; return Math.max(0, Math.round((isFinite(v) && v >= 0 ? v : vorgabe) * 1000)); }

  function timingXml(seite, formen, si) {
    var rahmenVon = {};
    (seite.rahmen || []).forEach(function (r) { if (r) rahmenVon[r.id] = r; });
    var schreiben = LW.pptx.animationenSchreiben !== false;
    var anims = Array.isArray(seite.animationen) ? seite.animationen.filter(function (a) { return a && formen[a.ziel] && formen[a.ziel].length; }) : [];
    var aufn = AUFN[seite.id] ? [AUFN[seite.id]] : [];   // die Sprachaufnahme zuerst: sie beginnt mit der Folie
    var medien = aufn.concat(seite.rahmen || []).filter(function (r) { return r && r.typ === 'medium' && formen[r.id] && formen[r.id].length && medienDaten[r.medienId]; });
    if (!schreiben) {
      if (anims.length) ZAEHL.aus += anims.length;
      medien.forEach(function (r) { if (r.start === 'auto' || r.schleife || r.stumm) ZAEHL.medienAus += 1; });
      return '';
    }
    // Ablauf: zuerst Medien mit «automatisch» (beim Öffnen der Folie), dann die Animationen in der Reihenfolge der Liste
    var posten = [];
    medien.forEach(function (r) {
      if (r.start === 'auto') posten.push({ media: true, start: posten.length ? 'mit' : 'nach', dauer: +r.dauer > 0 ? Math.round(+r.dauer * 1000) : 0, verz: 0, ziele: [{ spid: formen[r.id][0].id }] });
    });
    anims.forEach(function (a) {
      var ef = effektVon(a), f = formen[a.ziel], ziele = null;
      if (ef.ersetzt) ZAEHL.ersetzt[a.gruppe === 'betonung' ? 'Betonungen' : a.effekt === 'hinausfliegen' ? '«Hinausfliegen»' : a.effekt === 'verkleinern' ? '«Verkleinern»' : '«' + String(a.effekt || '?') + '»'] = 1;
      if (ef.ersetzt) ZAEHL.nErsetzt += 1;
      if (a.absatz) {
        var r = rahmenVon[a.ziel], bl = r && r.typ === 'text' ? (r.bloecke || []) : [], bi = -1;
        bl.forEach(function (b, i) { if (b && b.id === a.absatz) bi = i; });
        if (bi < 0) return;   // Absatz fehlt (in dieser Fassung): wie beim Abspielen übersprungen
        var eineForm = f.length === 1 && f[0].sp && bl.every(function (b) { return b && b.typ === 'absatz'; }) && f[0].absaetze === bl.length;
        if (eineForm) ziele = [{ spid: f[0].id, absatz: bi }];
        else ZAEHL.absatzGanz += 1;
      }
      if (!ziele) ziele = f.map(function (x) { return { spid: x.id, sp: x.sp, leer: !x.text }; });
      else ziele[0].sp = true;
      posten.push({ ef: ef, start: a.start === 'mit' || a.start === 'nach' ? a.start : 'klick', dauer: ms(a.dauer, 0.5), verz: ms(a.verzoegerung, 0), ziele: ziele, richtung: a.richtung });
    });
    if (!posten.length && !medien.length) return '';

    var id = 0, nid = function () { return ++id; };
    var tgt = function (z) { return '<p:tgtEl><p:spTgt spid="' + z.spid + '">' + (z.absatz != null ? '<p:txEl><p:pRg st="' + z.absatz + '" end="' + z.absatz + '"/></p:txEl>' : '') + '</p:spTgt></p:tgtEl>'; };
    var bld = [], grpZ = {}, grpP = {};
    function grpId(z) {
      if (z.absatz != null) {
        if (grpP[z.spid] == null) { grpP[z.spid] = grpZ[z.spid] = (grpZ[z.spid] == null ? 0 : grpZ[z.spid] + 1); if (z.sp) bld.push('<p:bldP spid="' + z.spid + '" grpId="' + grpP[z.spid] + '" build="p"/>'); }
        return grpP[z.spid];
      }
      var g = grpZ[z.spid] = (grpZ[z.spid] == null ? 0 : grpZ[z.spid] + 1);
      if (z.sp) bld.push('<p:bldP spid="' + z.spid + '" grpId="' + g + '"' + (z.leer ? ' animBg="1"' : '') + '/>');
      return g;
    }
    function sichtbar(z, wert, verz) {
      return '<p:set><p:cBhvr><p:cTn id="' + nid() + '" dur="1" fill="hold"><p:stCondLst><p:cond delay="' + verz + '"/></p:stCondLst></p:cTn>' + tgt(z) +
        '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="' + wert + '"/></p:to></p:set>';
    }
    function blende(z, rein, d) { return '<p:animEffect transition="' + (rein ? 'in' : 'out') + '" filter="fade"><p:cBhvr><p:cTn id="' + nid() + '" dur="' + d + '"/>' + tgt(z) + '</p:cBhvr></p:animEffect>'; }
    function anim(z, attr, von, bis, d, additiv) {
      var wert = function (v) { return typeof v === 'number' ? '<p:fltVal val="' + v + '"/>' : '<p:strVal val="' + v + '"/>'; };
      return '<p:anim calcmode="lin" valueType="num"><p:cBhvr' + (additiv ? ' additive="base"' : '') + '><p:cTn id="' + nid() + '" dur="' + d + '" fill="hold"/>' + tgt(z) +
        '<p:attrNameLst><p:attrName>' + attr + '</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val>' + wert(von) + '</p:val></p:tav>' +
        '<p:tav tm="100000"><p:val>' + wert(bis) + '</p:val></p:tav></p:tavLst></p:anim>';
    }
    function effekt(p, z, knoten) {
      var d = Math.max(1, p.dauer), kopf, innen;
      if (p.media) {
        kopf = '<p:cTn id="' + nid() + '" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="' + knoten + '">';
        innen = '<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="' + nid() + '" dur="' + (p.dauer > 0 ? p.dauer : 'indefinite') + '" fill="hold"/>' + tgt(z) + '</p:cBhvr></p:cmd>';
        return '<p:par>' + kopf + '<p:stCondLst><p:cond delay="' + p.verz + '"/></p:stCondLst><p:childTnLst>' + innen + '</p:childTnLst></p:cTn></p:par>';
      }
      var e = p.ef.effekt, preset = 1, sub = 0, cTnId = nid(), g = grpId(z);
      if (p.ef.klasse === 'entr') {
        if (e === 'erscheinen') innen = sichtbar(z, 'visible', 0);
        else if (e === 'einblenden') { preset = 10; innen = sichtbar(z, 'visible', 0) + blende(z, true, d); }
        else if (e === 'einfliegen') {
          var fl = FLIEG[p.richtung] || FLIEG.unten; preset = 2; sub = fl[0];
          innen = sichtbar(z, 'visible', 0) + anim(z, 'ppt_x', fl[1], '#ppt_x', d, true) + anim(z, 'ppt_y', fl[2], '#ppt_y', d, true);
        } else { preset = 53; sub = 16; innen = sichtbar(z, 'visible', 0) + anim(z, 'ppt_w', 0, '#ppt_w', d, false) + anim(z, 'ppt_h', 0, '#ppt_h', d, false) + blende(z, true, d); }
      } else if (e === 'verschwinden') innen = sichtbar(z, 'hidden', 0);
      else { preset = 10; innen = blende(z, false, d) + sichtbar(z, 'hidden', Math.max(0, d - 1)); }
      return '<p:par><p:cTn id="' + cTnId + '" presetID="' + preset + '" presetClass="' + p.ef.klasse + '" presetSubtype="' + sub + '" fill="hold" grpId="' + g + '" nodeType="' + knoten + '">' +
        '<p:stCondLst><p:cond delay="' + p.verz + '"/></p:stCondLst><p:childTnLst>' + innen + '</p:childTnLst></p:cTn></p:par>';
    }
    // Klick-Gruppen (je Klick eine) mit Untergruppen (je «nach vorherigem» eine, Start = Ende der vorigen Untergruppe)
    var gruppen = [], g = null, u = null;
    posten.forEach(function (p, i) {
      if (!g || p.start === 'klick') { g = { klick: p.start === 'klick', unter: [] }; gruppen.push(g); u = null; }
      if (!u || p.start === 'nach') { var st = u ? u.ende : 0; u = { start: st, ende: st, posten: [] }; g.unter.push(u); }
      p.knoten = p.start === 'klick' ? 'clickEffect' : p.start === 'mit' ? 'withEffect' : 'afterEffect';
      u.posten.push(p); u.ende = Math.max(u.ende, u.start + p.verz + (p.media ? 0 : p.dauer));
    });
    var xml = '<p:timing><p:tnLst><p:par><p:cTn id="' + nid() + '" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>';
    if (gruppen.length) {
      xml += '<p:seq concurrent="1" nextAc="seek"><p:cTn id="' + nid() + '" dur="indefinite" nodeType="mainSeq"><p:childTnLst>';
      gruppen.forEach(function (gr) {
        xml += '<p:par><p:cTn id="' + nid() + '" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>' + (gr.klick ? '' : '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>') + '</p:stCondLst><p:childTnLst>';
        gr.unter.forEach(function (un) {
          xml += '<p:par><p:cTn id="' + nid() + '" fill="hold"><p:stCondLst><p:cond delay="' + un.start + '"/></p:stCondLst><p:childTnLst>';
          un.posten.forEach(function (p) { p.ziele.forEach(function (z, k) { xml += effekt(p, z, k ? 'withEffect' : p.knoten); }); });
          xml += '</p:childTnLst></p:cTn></p:par>';
        });
        xml += '</p:childTnLst></p:cTn></p:par>';
      });
      xml += '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>' +
        '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>';
    }
    // Medienknoten: Lautstärke, stumm, Schleife (wie PowerPoint je Video oder Ton einen Knoten schreibt)
    medien.forEach(function (r) {
      var tag = r.art === 'audio' ? 'audio' : 'video';
      xml += '<p:' + tag + (r.aufnahme ? ' isNarration="1"' : '') + '><p:cMediaNode vol="80000"' + (r.stumm ? ' mute="1"' : '') + (r.aufnahme ? ' showWhenStopped="0"' : '') + '><p:cTn id="' + nid() + '"' + (r.schleife ? ' repeatCount="indefinite"' : '') +
        ' fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="' + formen[r.id][0].id + '"/></p:tgtEl></p:cMediaNode></p:' + tag + '>';
    });
    xml += '</p:childTnLst></p:cTn></p:par></p:tnLst>' + (bld.length ? '<p:bldLst>' + bld.join('') + '</p:bldLst>' : '') + '</p:timing>';
    return xml;
  }

  /* X-02a Stufe 1 und 2: Formen mit gleicher Gruppe in <p:grpSp> einhüllen, auch verschachtelt, mit Gruppendrehung.
     t: Folien-XML nach der Id-Neunummerierung; pfadVon(formXml) liefert den Pfad der Gruppen (Feld, oberste ... unmittelbare Gruppe; ein einzelner Text gilt
     als Pfad mit einer Gruppe) oder null; naechsteId: erste freie cNvPr-Id; drehungVon(gruppe) = Drehung der Gruppe als Ganzes in Grad (absolut, in den Kindern
     enthalten; fehlt die Funktion: 0); meld(text) nimmt die Meldung beim Rückfall entgegen. Die Gruppe steht an der Stelle ihres untersten Kinds, die Kinder
     behalten ihre Reihenfolge; Ungruppiertes dazwischen bleibt, wo es war. Eine Gruppe mit nur einer Form und Platzhalter (<p:ph>) werden nicht eingehüllt.
     Gruppe ohne Drehung: off = chOff, ext = chExt = Umhüllende der Kinder in EMU, Kinder unverändert (Stufe 1).
     Gruppe mit Drehung rel (gegenüber der umgebenden Gruppe): Kinder um die Mitte der Gruppe um -rel zurückdrehen (Lage per a:off, rot = Kinddrehung - rel), off/ext =
     Umhüllende der zurückgedrehten Kinder, rot an a:xfrm der Gruppe. Die Mitte c ist der Fixpunkt, um den PowerPoint wieder dreht (Mitte dieser Umhüllenden);
     sie fällt mit der Mitte des Gruppenrahmens von K-11b zusammen (gleiche Formel), die Lage der Kinder stimmt ohnehin für jede Wahl von c. Enthält eine gedrehte
     Gruppe eine Tabelle (graphicFrame, in PowerPoint nicht drehbar), bleibt rot weg (Rückfall, Kinder absolut) und meld() meldet es. Spiegelung: kein flip an der
     Gruppe, die Kinder tragen flipH/flipV schon. Ohne Gruppe bleibt t unverändert. */
  function gruppenNachziehen(t, pfadVon, naechsteId, drehungVon, meld) {
    var baum = /<p:spTree>[\s\S]*<\/p:spTree>/.exec(t);
    if (!baum) return t;
    var re = /<p:(sp|pic|cxnSp|graphicFrame)>[\s\S]*?<\/p:\1>/g, x, teile = [], pos = 0, anzahl = {}, PI = Math.PI;
    var GEO = /<(a|p):xfrm\b([^>]*)>(\s*)<a:off x="(-?\d+)" y="(-?\d+)"(\s*)\/>(\s*)<a:ext cx="(\d+)" cy="(\d+)"/;
    while ((x = re.exec(baum[0]))) {
      var pf = /<p:ph\b/.test(x[0]) ? null : pfadVon(x[0]);
      if (pf != null && typeof pf === 'string') pf = [pf];
      var it = { von: x.index, bis: x.index + x[0].length, xml: x[0], tag: x[1], pfad: pf || [], geo: null };
      var m = GEO.exec(x[0]);
      if (m) { var d = /\brot="(-?\d+)"/.exec(m[2]); it.geo = { x: +m[4], y: +m[5], w: +m[8], h: +m[9], rot: d ? +d[1] : 0, neu: false }; }
      teile.push(it);
      it.pfad.forEach(function (k) { anzahl[k] = (anzahl[k] || 0) + 1; });
    }
    teile.forEach(function (it) { it.pfad = it.pfad.filter(function (k) { return anzahl[k] > 1; }); });
    // Knoten der Gruppen in Reihenfolge des ersten Auftretens (Nummer und Id wie Stufe 1)
    var knoten = {}, wurzeln = [], nr = 0;
    teile.forEach(function (it) {
      it.pfad.forEach(function (k, i) {
        if (knoten[k]) return;
        knoten[k] = { key: k, nr: ++nr, id: naechsteId + nr - 1, kinder: [], items: [], env: null, rel: 0 };
        if (i) knoten[it.pfad[i - 1]].kinder.push(knoten[k]); else wurzeln.push(knoten[k]);
      });
      it.pfad.forEach(function (k) { knoten[k].items.push(it); });
    });
    if (!nr) return t;
    function huelleVon(g) {   // Umhüllende der (gedrehten) Fläche in EMU: [links, oben, rechts, unten]
      var x0 = g.x, y0 = g.y, w = g.w, h = g.h;
      if (g.rot % 21600000) {
        var a = (g.rot / 60000) * PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), mx = x0 + w / 2, my = y0 + h / 2, w2 = w * c + h * s, h2 = w * s + h * c;
        w = Math.round(w2); h = Math.round(h2); x0 = Math.round(mx - w2 / 2); y0 = Math.round(my - h2 / 2);
      }
      return [x0, y0, x0 + w, y0 + h];
    }
    function umhuelle(items) {
      var l = null, o = null, r = null, u = null;
      items.forEach(function (it) {
        if (!it.geo) return;
        var b = huelleVon(it.geo);
        l = l === null ? b[0] : Math.min(l, b[0]); o = o === null ? b[1] : Math.min(o, b[1]);
        r = r === null ? b[2] : Math.max(r, b[2]); u = u === null ? b[3] : Math.max(u, b[3]);
      });
      return l === null ? null : [l, o, r, u];
    }
    function drehe(px, py, cx, cy, a) { var c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }
    // Geometrie von oben nach unten: erst die Kinder in den Raum dieser Gruppe zurückdrehen, dann die inneren Gruppen
    function rechne(k, eff) {
      var rel = (((((drehungVon ? +drehungVon(k.key) || 0 : 0) - eff) % 360) + 360) % 360);
      if (rel < 0.005 || rel > 359.995) rel = 0;
      if (rel && k.items.some(function (it) { return it.tag === 'graphicFrame'; })) {
        rel = 0; if (meld) meld('Gruppe mit Drehung in PowerPoint ohne Gruppendrehung geschrieben (enthält eine Tabelle, die PowerPoint nicht drehen kann)');
      }
      if (rel) {
        var a = rel * PI / 180, l = null, o = null, r = null, u = null;
        k.items.forEach(function (it) {   // Mitte B der Umhüllenden, in Achsen der Gruppe gemessen; c = B zurück in den Raum der umgebenden Gruppe gedreht
          if (!it.geo) return;
          var g = it.geo, w = g.w, h = g.h, mx = g.x + w / 2, my = g.y + h / 2, dd = g.rot / 60000 * PI / 180;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) {
            var p = drehe(mx + e[0] * w / 2, my + e[1] * h / 2, mx, my, dd), q = drehe(p[0], p[1], 0, 0, -a);
            l = l === null ? q[0] : Math.min(l, q[0]); r = r === null ? q[0] : Math.max(r, q[0]); o = o === null ? q[1] : Math.min(o, q[1]); u = u === null ? q[1] : Math.max(u, q[1]);
          });
        });
        if (l !== null) {
          var c = drehe((l + r) / 2, (o + u) / 2, 0, 0, a), un = Math.round(rel * 60000);
          k.items.forEach(function (it) {
            if (!it.geo) return;
            var g = it.geo, p = drehe(g.x + g.w / 2, g.y + g.h / 2, c[0], c[1], -a);
            g.x = Math.round(p[0] - g.w / 2); g.y = Math.round(p[1] - g.h / 2); g.rot = (((g.rot - un) % 21600000) + 21600000) % 21600000; g.neu = true;
          });
        }
      }
      k.rel = rel; k.env = umhuelle(k.items);
      k.kinder.forEach(function (kk) { rechne(kk, (eff + rel) % 360); });
    }
    wurzeln.forEach(function (k) { rechne(k, 0); });
    Object.keys(knoten).forEach(function (key) { if (!knoten[key].env) knoten[key].leer = true; });
    teile.forEach(function (it) {
      it.pfad = it.pfad.filter(function (k) { return !knoten[k].leer; });
      it.aus = it.xml;
      if (it.geo && it.geo.neu) {
        var g = it.geo;
        it.aus = it.xml.replace(GEO, function (all, pre, attr, s1, ox, oy, s2, s3, cx, cy) {
          attr = attr.replace(/\s*\brot="-?\d+"/, '');
          if (g.rot) attr = ' rot="' + g.rot + '"' + attr;
          return '<' + pre + ':xfrm' + attr + '>' + s1 + '<a:off x="' + g.x + '" y="' + g.y + '"' + s2 + '/>' + s3 + '<a:ext cx="' + cx + '" cy="' + cy + '"';
        });
      }
    });
    function huelle(k, inhalt) {
      var e = k.env, off = '<a:off x="' + e[0] + '" y="' + e[1] + '"/>', ext = '<a:ext cx="' + (e[2] - e[0]) + '" cy="' + (e[3] - e[1]) + '"/>';
      return '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="' + k.id + '" name="Gruppe ' + k.nr + '"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm' +
        (k.rel ? ' rot="' + Math.round(k.rel * 60000) + '"' : '') + '>' + off + ext + off.replace('a:off', 'a:chOff') + ext.replace('a:ext', 'a:chExt') + '</a:xfrm></p:grpSpPr>' + inhalt + '</p:grpSp>';
    }
    function ausgabe(liste, tiefe) {
      var s = '', gesehen = {};
      liste.forEach(function (it) {
        if (it.pfad.length <= tiefe) { s += it.aus; return; }
        var k = it.pfad[tiefe];
        if (gesehen[k]) return; gesehen[k] = 1;
        s += huelle(knoten[k], ausgabe(liste.filter(function (y) { return y.pfad.length > tiefe && y.pfad[tiefe] === k; }), tiefe + 1));
      });
      return s;
    }
    var aus = '', gesehen = {};
    teile.forEach(function (it) {
      aus += baum[0].slice(pos, it.von); pos = it.bis;
      if (!it.pfad.length) { aus += it.aus; return; }
      var k = it.pfad[0];
      if (gesehen[k]) return; gesehen[k] = 1;
      aus += huelle(knoten[k], ausgabe(teile.filter(function (y) { return y.pfad[0] === k; }), 1));
    });
    aus += baum[0].slice(pos);
    return t.slice(0, baum.index) + aus + t.slice(baum.index + baum[0].length);
  }

  /* Eine Folie nachziehen: Form-IDs eindeutig neu (PptxGenJS vergibt bei Medien IDs, die mit anderen zusammenfallen können), Formen den Rahmen
     zuordnen, Ton als <a:audioFile>, dann Übergang und Ablauf an der Stelle nach <p:clrMapOvr>. */
  function folieNachziehen(t, si) {
    var seite = (FOLIEN || [])[si];
    if (!seite) return t;
    var n = 0;
    t = t.replace(/<p:cNvPr id="\d+"/g, function () { return '<p:cNvPr id="' + (++n) + '"'; });
    var formen = {}, re = /<p:(sp|pic|cxnSp|graphicFrame)>[\s\S]*?<\/p:\1>/g, x, tausch = [], phListe = PH[si] || [], phNr = 0, inhaltNr = 0;
    var baum = /<p:spTree>[\s\S]*<\/p:spTree>/.exec(t);
    while (baum && (x = re.exec(baum[0]))) {
      var m = /<p:cNvPr id="(\d+)" name="LWOBJ_(\d+)"/.exec(x[0]), o = m && objNamen[+m[2]];
      if (!m && /<p:ph\b[^>]*type="(?:title|body)"/.test(x[0])) {
        // Platzhalter (Titel, Inhalt): PptxGenJS übergeht dort den Objektnamen; die Platzhalter stehen in der Reihenfolge, wie sie auf die Folie kamen (PH)
        var pe = phListe[phNr++], tm = pe && /<p:cNvPr id="(\d+)" name="[^"]*"/.exec(x[0]);
        if (tm) {
          (formen[pe.rahmen] = formen[pe.rahmen] || []).push({ id: +tm[1], sp: true, text: x[0].indexOf('<a:t>') >= 0, absaetze: (x[0].match(/<a:p>/g) || []).length });
          var tneu = x[0].replace(/(<p:cNvPr id="\d+" )name="[^"]*"/, '$1name="' + (pe.titel ? 'Titel' : 'Inhalt' + (++inhaltNr > 1 ? ' ' + inhaltNr : '')) + '"');
          if (pe.ln) tneu = tneu.replace('<a:ln></a:ln>', pe.ln);   // Kontur des Rahmens (rahmen.stil.kontur), die PptxGenJS im Platzhalter nicht schreibt
          if (AUTOFIT[pe.rahmen]) tneu = autofitNachziehen(tneu, AUTOFIT[pe.rahmen].modus, AUTOFIT[pe.rahmen].f);
          tausch.push([x[0], tneu]);
        }
        continue;
      }
      if (!o || !o.rahmen) continue;
      (formen[o.rahmen] = formen[o.rahmen] || []).push({ id: +m[1], sp: x[1] === 'sp' && x[0].indexOf('<p:txBody>') >= 0, text: x[0].indexOf('<a:t>') >= 0,
        absaetze: (x[0].match(/<a:p>/g) || []).length });
      var neu = x[0];
      if (o.audio) neu = neu.replace('<a:videoFile ', '<a:audioFile ');
      if (o.rot && x[1] === 'pic') neu = neu.replace('<a:xfrm>', '<a:xfrm rot="' + Math.round(o.rot * 60000) + '">');
      if (x[1] === 'sp' && AUTOFIT[o.rahmen]) neu = autofitNachziehen(neu, AUTOFIT[o.rahmen].modus, AUTOFIT[o.rahmen].f);
      if (neu !== x[0]) tausch.push([x[0], neu]);
    }
    tausch.forEach(function (p) { t = t.split(p[0]).join(p[1]); });   // jedes Stück enthält eine eindeutige Form-ID: kommt genau einmal vor
    if (!LW.pptx.ohneGruppen) {
      // X-02a: Gruppen. Eine Gruppe mit animiertem Mitglied oder mit Medium bleibt einzeln (Animationen und Medienabläufe zielen auf Formen, nicht auf Gruppenmitglieder)
      var sperr = {}, gr = {}, gesperrt = 0;
      (seite.rahmen || []).forEach(function (r) { if (r) { gr[r.id] = r; if (r.gruppe && r.typ === 'medium') sperr[r.gruppe] = 1; } });
      if (LW.pptx.animationenSchreiben !== false) (seite.animationen || []).forEach(function (a) { var r = a && gr[a.ziel]; if (r && r.gruppe) sperr[r.gruppe] = 1; });
      var kette = function (g) {   // Gruppenpfad oberste ... unmittelbare Gruppe (Eintrag fehlt: oberste)
        var p = [], n2 = 0, i;
        while (g && n2++ < 50) { p.unshift(g); i = seite.gruppen && seite.gruppen[g]; g = i && i.eltern; }
        return p;
      };
      (seite.rahmen || []).forEach(function (r) { if (r && r.gruppe && sperr[r.gruppe]) kette(r.gruppe).forEach(function (g) { sperr[g] = 1; }); });
      t = gruppenNachziehen(t, function (xml) {
        var m = /<p:cNvPr id="\d+" name="LWOBJ_(\d+)"/.exec(xml), o = m && objNamen[+m[1]];
        return o && o.gruppe ? kette(o.gruppe).filter(function (g) { return !sperr[g]; }) : null;
      }, n + 1, function (g) { var i = seite.gruppen && seite.gruppen[g]; return i ? +i.drehung || 0 : 0; },
      function (text) { meldungen.push('Auf Folie ' + (si + 1) + ': ' + text + '.'); });
      Object.keys(sperr).forEach(function (k) { if ((seite.rahmen || []).filter(function (r) { return r && r.gruppe === k; }).length > 1) gesperrt++; });
      if (gesperrt) meldungen.push('Auf Folie ' + (si + 1) + ' ' + (gesperrt === 1 ? 'bleibt eine Gruppe' : 'bleiben ' + gesperrt + ' Gruppen') + ' in PowerPoint einzelne Formen, weil ein Mitglied animiert ist oder ein Video oder Ton ist.');
    }
    var zus = uebergangXml(seite) + timingXml(seite, formen, si);
    if (!zus) return t;
    if (t.indexOf('</p:clrMapOvr>') >= 0) return t.replace('</p:clrMapOvr>', '</p:clrMapOvr>' + zus);
    return t.replace('</p:cSld>', '</p:cSld>' + zus);
  }
  /* Platzhaltertypen wie PowerPoint sie schreibt: Titelfolie ctrTitle + subTitle, sonst title und der Inhaltsplatzhalter ohne type (= obj, nur idx). PptxGenJS kennt nur title/body.
     typ: Layouttyp der Folie bzw. des Layouts (layoutTyp). Gilt für Folien und Layouts. */
  function phTypenNachziehen(t, typ) {
    if (!typ) return t;
    return t.replace(/<p:ph\b[^>]*>/g, function (ph) {
      if (/type="title"/.test(ph)) return typ === 'title' ? ph.replace('type="title"', 'type="ctrTitle"') : ph;
      if (/type="body"/.test(ph)) return typ === 'title' ? ph.replace('type="body"', 'type="subTitle"') : ph.replace(/\s*type="body"/, '');
      return ph;
    });
  }
  /* Typ des Folienlayouts (<p:sldLayout type="title|obj|titleOnly|twoObj|secHead|blank">): PptxGenJS schreibt keinen; info.typen: Layoutname -> Typ */
  function layoutTypNachziehen(t, info) {
    var nm = /<p:cSld name="([^"]*)"/.exec(t), typ = nm && info && info.typen ? info.typen[nm[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')] : null;
    if (!typ || /<p:sldLayout\b[^>]*\btype="/.test(t)) return t;
    return phTypenNachziehen(t.replace('<p:sldLayout ', '<p:sldLayout type="' + typ + '" '), typ);
  }

  /* Notizen: PptxGenJS schreibt den ganzen Text in ein <a:t> (Zeilenenden als \r\n); jeder Absatz wird ein eigener Absatz <a:p> im Notizenfeld */
  function notizenNachziehen(t) {
    return t.replace(/<a:p><a:r>(<a:rPr [^>]*\/>)<a:t>([^<]*\n[^<]*)<\/a:t><\/a:r>/g, function (a, rpr, text) {
      return '<a:p>' + text.replace(/\r/g, '').split('\n').map(function (z, i) { return (i ? '</a:p><a:p>' : '') + (z ? '<a:r>' + rpr + '<a:t>' + z + '</a:t></a:r>' : ''); }).join('');
    });
  }
  /* Inhaltstypen der Ton- und Videodateien wie PowerPoint sie kennt */
  function typenNachziehen(t) {
    t = t.replace(/ContentType="audio\/mp3"/g, 'ContentType="audio/mpeg"').replace(/ContentType="audio\/m4a"/g, 'ContentType="audio/mp4"');
    // Je Endung nur EIN Eintrag: PptxGenJS schreibt für Ton und Video mit derselben Endung (WebM) zwei, das wäre ein fehlerhaftes Paket
    var gesehen = {};
    return t.replace(/\s*<Default Extension="([^"]+)"[^>]*\/>/g, function (a, ext) { var k = ext.toLowerCase(); if (gesehen[k]) return ''; gesehen[k] = 1; return a; });
  }

  /* Die Bibliothek schreibt «en-US» an Stellen, die wir nicht setzen können (Zeilenenden, Notizen, Vorlagen); hier auf doc.sprache bringen. */
  function spracheNachziehen(arrayBuffer, info) {
    var jz = window.JSZip ? Promise.resolve() : LW.ladeSkript('lib/jszip.min.js');
    info = info || {};
    return jz.then(function () { return window.JSZip.loadAsync(arrayBuffer); }).then(function (zip) {
      return (info.master ? masterNachziehen(zip, info) : Promise.resolve()).then(function () {
        return info.layouts && info.layouts.length ? layoutsNachziehen(zip, info).catch(function (e) {
          console.warn('LW PowerPoint Layouts', e);
          meldungen.push('Die Elemente der Folienlayouts liessen sich nicht in die Layouts der PowerPoint-Datei übertragen und fehlen dort.');
        }) : null;
      }).then(function () { return zip; });
    }).then(function (zip) {
      var jobs = [];
      zip.forEach(function (pfad, f) {
        if (f.dir || !/\.(xml|rels)$/i.test(pfad)) return;
        jobs.push(f.async('string').then(function (t) {
          var vorher = t, sm = /^ppt\/slides\/slide(\d+)\.xml$/.exec(pfad);
          if (sm) { t = folieNachziehen(t, +sm[1] - 1); t = phTypenNachziehen(t, (info.folieTyp || [])[+sm[1] - 1]); }
          else if (/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(pfad)) t = layoutTypNachziehen(t, info);
          t = markenNachziehen(t);   // Runde 3
          if (/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(pfad) && t.indexOf('\n') >= 0) t = notizenNachziehen(t);
          if (pfad === '[Content_Types].xml') t = typenNachziehen(t);
          if (t.indexOf('LWOBJ_') >= 0) t = objekteBenennen(t);
          if (t.indexOf('type="slidenum"') >= 0) t = nummerText(t, info);
          if (t.indexOf('</a:solidFill></p:bgPr>') >= 0) t = t.replace(/<\/a:solidFill><\/p:bgPr>/g, '</a:solidFill><a:effectLst/></p:bgPr>');   // Hintergrund nach Schema vollständig
          if (/\.rels$/i.test(pfad)) t = t.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');   // Bild-Links: PptxGenJS maskiert «&» in der Adresse nicht
          if (t !== vorher || t.indexOf('en-US') >= 0 || t.indexOf(LEER_ALT) >= 0 || t.indexOf('<a:tabLst>') >= 0) {
            t = t.replace(/descr="LW_LEER_ALT"/g, 'descr=""').replace(/lang="en-US"/g, 'lang="' + SPR + '"').replace(/altLang="en-US"/g, 'altLang="' + SPR + '"');
            // Absätze mit Tabstopp (Verzeichnis): Einzug-Angaben weglassen, sonst übergeht LibreOffice den Tabstopp (PowerPoint nimmt den Einzug 0 vom Standard)
            t = t.replace(/<a:pPr indent="0" marL="0">((?:(?!<\/a:pPr>)[\s\S])*?<a:tabLst>)/g, '<a:pPr>$1');
            zip.file(pfad, t);
          }
        }));
      });
      return Promise.all(jobs).then(function () {
        return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', compression: 'DEFLATE' });
      });
    });
  }

  /* Was PowerPoint nicht als echte Funktion kennt, sagt das Werkzeug klar */
  function dossierMeldungen(doc) {
    var hatRef = false, hatVz = false;
    LW.dossier.jederBlock(doc, function (b) {
      if (b.typ === 'verzeichnis') hatVz = true;
      LW.dossier.htmlStellen(b).forEach(function (st) { if (st.html.indexOf('data-lw-ref') >= 0) hatRef = true; });
    });
    if (INDEX.fussnoten.length) meldungen.push('Fussnoten stehen als Text unten auf der Folie; PowerPoint kennt keine echten Fussnoten und zählt sie nicht nach.');
    if (hatVz) meldungen.push('Verzeichnisse stehen als Text mit Seitenzahlen (ohne Füllpunkte); PowerPoint führt sie nicht nach.');
    if (hatRef) meldungen.push('Querverweise sind Text mit fester Seitenzahl (gleich der Foliennummer) und ein Link auf die Folie.');
    if (doc.art === 'dokument' && (!LW.dossier.zeileLeer(doc.kopfzeile) || !LW.dossier.zeileLeer(doc.fusszeile))) meldungen.push('Kopf- und Fusszeile sind Textfelder auf jeder Folie, keine Kopf- und Fusszeile von PowerPoint; die Seitenzahl wird nicht nachgeführt.');
  }

  /* Zusammenfassende Hinweise zu Animationen und Medien (je Export einmal) */
  function schauMeldungen() {
    var z = ZAEHL; if (!z) return;
    if (z.nErsetzt) meldungen.push((z.nErsetzt === 1 ? 'Eine Animation' : z.nErsetzt + ' Animationen') + ' (' + Object.keys(z.ersetzt).join(', ') +
      ') gibt es so in dieser PowerPoint-Datei nicht; ' + (z.nErsetzt === 1 ? 'sie steht' : 'sie stehen') + ' dort als «Einblenden».');
    if (z.absatzGanz) meldungen.push((z.absatzGanz === 1 ? 'Eine Animation für einen einzelnen Absatz wirkt' : z.absatzGanz + ' Animationen für einzelne Absätze wirken') +
      ' in PowerPoint auf den ganzen Textrahmen (er besteht dort nicht aus einem einzigen Textfeld).');
    if (z.aus) meldungen.push('Die Animationen (' + z.aus + ') sind in dieser PowerPoint-Datei nicht enthalten: Das Schreiben der Animationen ist abgeschaltet.');
    if (z.medienAus) meldungen.push('Bei ' + (z.medienAus === 1 ? 'einem Video oder Ton fehlen' : z.medienAus + ' Videos oder Tönen fehlen') + ' in PowerPoint «automatisch starten», «Schleife» und «stumm», weil das Schreiben der Abläufe abgeschaltet ist.');
  }

  /* Reine Umrechnungen für den Test (material-bau/werkzeug/export_test.js); im Werkzeug nicht benutzt */
  LW.pptx.intern = { tabStil: tabStil, formateAufloesen: formateAufloesen, tabWerte: tabWerte, zellPlan: zellPlan, zeichenCode: zeichenCode, marke: marke, markenNachziehen: function (t, farbe, spr) { var a = LISTE_FARBE, b = SPR; LISTE_FARBE = farbe || null; SPR = spr || 'de-CH'; try { return markenNachziehen(t); } finally { LISTE_FARBE = a; SPR = b; } }, layoutStil: layoutStil, dekoVon: dekoVon,
    einzugNachziehen: function (t, einzuege) { var a = EINZUEGE; EINZUEGE = einzuege || []; try { return markenNachziehen(t); } finally { EINZUEGE = a; } } };

  LW.pptx.intern.gruppenNachziehen = gruppenNachziehen;   // X-02a, test-pptx-gruppen.js
  LW.pptx.intern.autofitNichtMeldung = autofitNichtMeldung;
  LW.pptx.intern.autofitNachziehen = autofitNachziehen;   // X-02b, test-pptx-autofit.js
  LW.pptx.intern.spiegelSetzen = spiegelSetzen;   // für test-export-spiegeln.js
  LW.pptx.meldungen = [];
  /* K1: Was beim PowerPoint-Export verloren geht oder anders wird, aus dem Dokument gelesen (ohne den Export auszuführen). -> Liste von Sätzen.
     Zahlen kommen aus LW.pdf.vorabZahlen (40-export-pdf.js); fehlt es, bleibt die Liste leer. Beleg je Fall im Kommentar. */
  LW.pptx.vorabVerlust = function (doc) {
    var out = [], z = LW.pdf && LW.pdf.vorabZahlen ? LW.pdf.vorabZahlen(doc) : null;
    if (!doc || !z) return out;
    if (z.kommentare) out.push('Kommentare sind in der PowerPoint-Datei nicht enthalten.');   // 42-export-pptx.js:1972
    if (z.ebenenWeg) out.push(z.ebenenWeg === 1 ? 'Ein Objekt auf einer ausgeblendeten oder nicht druckbaren Ebene fehlt in der Datei.' : z.ebenenWeg + ' Objekte auf ausgeblendeten oder nicht druckbaren Ebenen fehlen in der Datei.');   // :2034
    var fn = LW.dossier && LW.dossier.fussnoten ? LW.dossier.fussnoten(doc).length : 0;
    if (fn) out.push('Fussnoten stehen als Text unten auf der Folie; PowerPoint zählt sie nicht nach.');   // :1936
    if (z.verzeichnisse) out.push('Verzeichnisse stehen als Text mit Seitenzahlen; PowerPoint führt sie nicht nach.');   // :1937
    if (z.querverweise) out.push('Querverweise sind Text mit fester Seitenzahl (gleich der Foliennummer) und ein Link auf die Folie.');   // :1938
    if (doc.art === 'dokument' && LW.dossier && LW.dossier.zeileLeer && (!LW.dossier.zeileLeer(doc.kopfzeile) || !LW.dossier.zeileLeer(doc.fusszeile))) out.push('Kopf- und Fusszeile sind Textfelder auf jeder Folie; PowerPoint führt die Seitenzahl nicht nach.');   // :1939
    if (doc.art === 'dokument' && LW.dossier && LW.dossier.seitenFormat) {   // :2027-2030 (eine Foliengrösse für alle)
      var fb = doc.format && +doc.format.b > 0 && +doc.format.h > 0 ? doc.format : { b: 338.67, h: 190.5 }, anders = 0;
      (doc.seiten || []).forEach(function (sx, i) { var f = LW.dossier.seitenFormat(doc, i); if (f && (f.b !== fb.b || f.h !== fb.h)) anders++; });
      if (anders) out.push('PowerPoint kennt nur eine Foliengrösse: ' + (anders === 1 ? 'Eine Seite steht' : anders + ' Seiten stehen') + ' quer oder hoch und kann über den Rand ragen.');
    }
    if (LW.bogenAktiv && LW.bogenAktiv(doc)) out.push('In PowerPoint ist jede Seite eine eigene Folie; linke und rechte Seite nebeneinander gibt es im PDF mit Doppelseiten.');   // :2033
    var dreh = 0;   // :1100 (gedrehter Textrahmen mit Tabelle, Bild oder Feld steht ungedreht)
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (r && r.typ === 'text' && (+r.drehung || 0) % 360 !== 0 && LW.rahmenBloecke(r, doc).some(function (b) { return b && (b.typ === 'tabelle' || b.typ === 'bild' || b.typ === 'feld'); })) dreh++;
    }); });
    if (dreh) out.push((dreh === 1 ? 'Ein gedrehter Textrahmen mit Tabelle, Bild oder Feld steht' : dreh + ' gedrehte Textrahmen mit Tabelle, Bild oder Feld stehen') + ' in PowerPoint ungedreht.');
    if (LW.pptx.animationenSchreiben === false && (doc.seiten || []).some(function (s) { return s && Array.isArray(s.animationen) && s.animationen.length; })) out.push('Die Animationen sind in der PowerPoint-Datei nicht enthalten.');   // :1949
    return out;
  };
  LW.pptx.erzeuge = function (doc) {
    doc = doc || LW.zustand.doc;
    if (!doc) return Promise.reject(new Error('Es ist kein Dokument offen.'));
    if (doc.lernpfad && LW.lpExport) doc = LW.lpExport.flach(doc);   // Lernpfad-Bausteine als Werkzeug-Blöcke (59-lp-export.js)
    // Ziffern der Fussnoten und Texte der Querverweise stehen danach in den spans (Kopie, das Original bleibt)
    doc = LW.dossier.aufloesen(doc);
    INDEX = LW.dossier.index(doc, true);
    SPR = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(String(doc.sprache || '')) ? doc.sprache : 'de-CH';
    meldungen = []; AF_MELDET = false;
    // Etappe 6: Kommentare (und der Schutz) gehen nicht in die PowerPoint-Datei. Ein Satz, als erster, damit er in der Meldung nicht abgeschnitten wird.
    if (Array.isArray(doc.kommentare) && doc.kommentare.length) meldungen.push('Kommentare sind in der PowerPoint-Datei nicht enthalten.');
    var fb = doc.format && +doc.format.b > 0 && +doc.format.h > 0 ? doc.format : { b: 338.67, h: 190.5 };
    // K-08: nur sichtbare und druckbare Rahmen, in der Zeichenfolge der Ebenen (13f-ebenen.js); ohne Ebenen und verborgene Objekte: doc selbst
    var weg = 0;
    if (LW.ebenen && LW.ebenen.ausgabe) {
      (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (r && !LW.ebenen.ausgabe(doc, r)) weg++; }); });
      doc = LW.ebenen.ausgabe(doc);
    }
    doc = formateAufloesen(doc);   // Runde 7 (EX-NF03): Werte der Objektformate in die Rahmen (wie im Editor)
    MU_FOLIE = []; UMFLUSS_FOLIE = [];
    objNamen = []; FOLIEN = doc.seiten || []; TITEL = []; PH = []; AUFN = {}; AUTOFIT = {}; AF_NICHT = {};
    ZAEHL = { ersetzt: {}, nErsetzt: 0, absatzGanz: 0, aus: 0, medienAus: 0 };
    var elemente = ((doc.master && doc.master.elemente) || []).filter(Boolean);
    var hg = LW.hintergrund(doc), nachInfo = null;
    // NO-05: Seitenfarbe eines Dokuments als Folienhintergrund (wo kein eigener Hintergrund ist); Wasserzeichen als Bild auf jeder Folie, hinter allem
    if ((!hg || String(hg).toUpperCase() === '#FFFFFF') && LW.seitengestalt && LW.seitengestalt.farbe(doc)) hg = LW.seitengestalt.farbe(doc);
    WZ_BILD = LW.seitengestalt && LW.seitengestalt.wasserzeichenPng ? LW.seitengestalt.wasserzeichenPng(doc, fb.b, fb.h, 150) : null;
    // Runde 3: Aufzählung (Zeichen, Farbe) aus doc.stil.liste, Nummern gezählter Überschriften
    var LS = stilTeil(doc, 'liste');
    LISTE_ZEICHEN = LS && Array.isArray(LS.zeichen) ? LS.zeichen : [];
    LISTE_FARBE = LS && LS.farbe ? farbHex(doc, LS.farbe, null) : null;
    try { NUMMERN = LW.ueberschriftNummern ? LW.ueberschriftNummern(doc) : null; } catch (e) { NUMMERN = null; }
    // Runde 3: Schrift der Vorlage «Standard» für Text ausserhalb der Absätze; Einzüge je Export neu
    var VL = doc.vorlagen || {};
    TEXT_SCHRIFT = schriftName((VL.standard || {}).schrift);
    EINZUEGE = [];
    var titelSchrift = schriftName(((doc.art === 'praesentation' ? VL.folientitel : VL.u1) || VL.titel || {}).schrift || (VL.standard || {}).schrift);
    return Promise.all([ladeBibliothek(), holeBilder(doc), holeObjekte(doc), holeMedien(doc)]).then(function () {
      var pptx = new window.PptxGenJS();
      // Runde 3: Themenschriften der Datei (Überschriften / Text) = Schriften der Vorlagen, nur wenn nicht Inter (sonst wie bisher die Vorgabe der Bibliothek)
      if (TEXT_SCHRIFT !== SCHRIFT || titelSchrift !== SCHRIFT) pptx.theme = { headFontFace: titelSchrift, bodyFontFace: TEXT_SCHRIFT };
      pptx.defineLayout({ name: 'LW_FORMAT', width: mmZuIn(fb.b), height: mmZuIn(fb.h) });
      pptx.layout = 'LW_FORMAT';
      pptx.title = doc.titel || '';
      pptx.author = '';
      LAY = { namen: {}, ohneMaster: [], mitElementen: elemente.length > 0, hg: hg && hg !== '#FFFFFF' ? hexOhne(hg, null) : null, nummer: nummerOptionen(doc), layoutEl: {}, quelle: {}, typen: {}, folieTyp: [] };
      (doc.seiten || []).forEach(function (s, i) { baueFolie(pptx, doc, s, i + 1); });
      nachInfo = { master: !!(elemente.length || LAY.hg || LAY.ohneMaster.length), hg: LAY.hg, ohneMaster: LAY.ohneMaster.slice(), hilfe: 0,
        form: LAY.nummer ? doc.foliennummer.form : null, N: (doc.seiten || []).length, typen: LAY.typen, folieTyp: LAY.folieTyp.slice() };
      if (elemente.length) {
        // Hilfsfolie (die letzte): die Elemente entstehen mit denselben Mitteln wie auf den Folien und wandern danach in den Folienmaster
        var hilfe = pptx.addSlide();
        elemente.forEach(function (r) { rahmenAufFolie(pptx, hilfe, doc, r, { si: -1, haupt: null, fnHoehe: 0, titelRahmen: null }); });
        nachInfo.hilfe = (doc.seiten || []).length + 1;
      }
      // Runde 3: Elemente der Layouts, je Layout eine Hilfsfolie (nach den Folien und der Hilfsfolie des Masters); sie wandern ins Folienlayout
      nachInfo.layouts = [];
      Object.keys(LAY.layoutEl).forEach(function (lid) {
        var hf = pptx.addSlide(), nr = (doc.seiten || []).length + (elemente.length ? 1 : 0) + nachInfo.layouts.length + 1;
        (LAY.quelle[lid] || []).forEach(function (r) { rahmenAufFolie(pptx, hf, doc, r, { si: -1, haupt: null, fnHoehe: 0, titelRahmen: null }); });
        nachInfo.layouts.push({ nr: nr, namen: LAY.layoutEl[lid].slice(), id: lid });
      });
      if (nachInfo.layouts.length) nachInfo.master = true;
      if (LAY.nummer && doc.foliennummer.form === 'n/N') meldungen.push('Foliennummer «n / N»: Die Nummer n rechnet PowerPoint selbst, die Gesamtzahl N steht als fester Text und passt nach Einfügen oder Löschen von Folien nicht mehr.');
      dossierMeldungen(doc);
      // K-13d: Abschnitte hoch/quer – eine PowerPoint-Datei hat eine Foliengrösse für alle Folien (die des Dokuments)
      if (doc.art === 'dokument' && LW.dossier && LW.dossier.seitenFormat) {
        var anders = []; (doc.seiten || []).forEach(function (sx, i) { var f = LW.dossier.seitenFormat(doc, i); if (f && (f.b !== fb.b || f.h !== fb.h)) anders.push(i + 1); });
        if (anders.length) meldungen.push('PowerPoint kennt nur eine Foliengrösse: ' + (anders.length === 1 ? 'Seite ' : 'Die Seiten ') + anders.join(', ') + (anders.length === 1 ? ' steht' : ' stehen') + ' im Lernwerkzeug quer bzw. hoch, in der Datei im Format des Dokuments; der Inhalt kann dort über den Rand ragen.');
      }
      // NF-04 (M2-F): Druckbogen – PowerPoint kennt keine Doppelseiten; jede Seite ist eine Folie
      if (LW.bogenAktiv && LW.bogenAktiv(doc)) meldungen.push('Doppelseiten: In PowerPoint ist jede Seite eine eigene Folie. Linke und rechte Seite nebeneinander gibt es im PDF «Als Doppelseiten speichern».');
      if (weg) meldungen.push(weg === 1 ? 'Ein Objekt auf einer ausgeblendeten oder nicht druckbaren Ebene (oder einzeln ausgeblendet) ist nicht in der Datei.' : weg + ' Objekte auf ausgeblendeten oder nicht druckbaren Ebenen (oder einzeln ausgeblendet) sind nicht in der Datei.');
      if (UMFLUSS_FOLIE.length) meldungen.push('Textumbruch um Objekte gibt es in PowerPoint nicht: Der Text läuft auf ' + (UMFLUSS_FOLIE.length === 1 ? 'Folie ' : 'den Folien ') + UMFLUSS_FOLIE.join(', ') + ' unter dem Objekt durch.');
      if (MU_FOLIE.length) meldungen.push('Auf ' + (MU_FOLIE.length === 1 ? 'Folie ' : 'den Folien ') + MU_FOLIE.join(', ') + ' sind Musterobjekte geändert: Die Musterobjekte stehen dort auf der Folie selbst, nicht im Layout.');
      return pptx.write({ outputType: 'arraybuffer' });
    }).then(function (ab) { return spracheNachziehen(ab, nachInfo); }).then(function (blob) {
      schauMeldungen();
      LW.pptx.meldungen = meldungen.slice();
      return blob;
    });
  };

  LW.befehl('export.pptx', {
    titel: 'Als PowerPoint speichern', funktion: 'P27',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      LW.editor.syncAusDom();
      var orig = LW.story.kopie(LW.zustand.doc), fassung = LW.fassung.zusatzName(orig), doc = LW.fassung.fuerExport(orig);
      var ui = LW.ui, dname = dateiName(doc.titel, fassung);
      function lauf() {
        var fort = ui.fortschritt ? ui.fortschritt('PowerPoint-Datei wird erstellt …') : null;
        if (!fort) ui.toast('PowerPoint-Datei wird erstellt …', 'hinweis');
        return LW.pptx.erzeuge(doc).then(function (daten) {
          var rh = LW.fassung.rundreiseHinweis ? LW.fassung.rundreiseHinweis(doc) : '';   // SONST-Q02: Lösungen und Fassungen überleben das Wiedereinlesen nicht
          if (rh) (LW.pptx.meldungen = LW.pptx.meldungen || []).push(rh);
          var m = (LW.pptx.meldungen || []).slice();
          if (fort) fort.text('Datei wird gespeichert …');
          return LW.herunterladen(dname, daten).then(function (ok) {
            if (ok === false) { if (fort) fort.weg(); return ok; }
            var fertigText = 'Die PowerPoint-Datei ist gespeichert: ' + dname;
            if (m.length && ui.bericht) {
              if (fort) fort.weg();
              ui.toast(fertigText + '. Einiges wurde nicht übernommen oder ersetzt.', 'ok', { dauer: 15000, knoepfe: [{ text: 'Bericht zeigen', aktion: function () {
                ui.bericht('Nicht übernommen oder ersetzt', m.map(function (t) { return { art: 'hinweis', text: t }; }), { einleitung: dname + ' wurde gespeichert. Diese Stellen sind in PowerPoint anders als im Dokument:' });
              } }] });
            } else if (m.length) {
              if (fort) fort.weg();
              ui.toast('Nicht übernommen oder ersetzt: ' + m.join(' '), 'hinweis', { dauer: 15000 });
            } else if (fort) fort.fertig(fertigText, 'ok');
            return ok;
          });
        }).catch(function (e) {
          console.error('LW PowerPoint', e);
          var net = e && /Bibliothek konnte nicht geladen werden/.test(e.message || '');
          var was = 'Die PowerPoint-Datei konnte nicht erstellt werden';
          if (net) {
            var t = was + ': Die Bibliothek dafür liess sich nicht laden. Lade die Seite neu und versuche es noch einmal.';
            if (fort) fort.weg();
            ui.toast(t, 'fehler');   // fertiger Satz: nicht über ui.fehler, sonst kommt der Grund «keine Verbindung» doppelt dazu
          } else if (fort) fort.fehler(was, e);
          else if (ui.fehler) ui.fehler(was, e);
          else ui.toast(was + '. Versuche es noch einmal.', 'fehler');
          return false;
        });
      }
      return LW.einmal ? LW.einmal('export.pptx', 'Der PowerPoint-Export', lauf) : lauf();
    }
  });
  LW.funktionEcht('P27', 'export.pptx');
})();

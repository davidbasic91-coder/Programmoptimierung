/* == 68b-vorlagenpakete.js: Vorlagen und Designsysteme (Runde 3, Paket «editor») ==
   Daten: LW.vorlagenpakete.daten (Vertrag 3, Modul 68c-vorlagenpakete-daten.js, Paket «daten»). Dieses Modul liest sie nur.
   Anwenden (ein Rückgängig-Schritt): Farben, Formatvorlagen (überschreiben, fehlende anlegen mit fest:false), doc.stil, Ränder (nur mit Schalter),
   Master und Layout-Elemente bei Präsentationen, doc.vorlagenpaket. Direktformatierungen im Text bleiben.
   Muster (K-09, 67b-muster.js): Das Paket ersetzt nur das Muster «standard» (doc.master). Weitere Muster (doc.muster) und seite.muster bleiben; was auf «standard» beruht, zeigt danach das neue
   Standardmuster. Überschriebene Musterobjekte (rahmen.vonMuster), die auf ein ersetztes Standardobjekt zeigten, werden gewöhnliche Rahmen (Text und Lage bleiben): LW.muster.nachfuehren, im selben Schritt.
   Anwenden ist gesperrt, solange die Musteransicht offen ist (sie würde beim Schliessen das alte Standardmuster zurückschreiben). seite.gruppen und rahmen.gruppe rührt das Anwenden nicht an.
   Kaskade (K-05, 06c-kaskade.js): Paketformate setzen alle Felder selbst und die Basis ausdrücklich auf null («keine»); neue Formate bekommen folge = sich selbst (Überschriften: «standard»).
   Vertrag 3, Fassung 2 (NX-02, VORLAGEN-REGELN.md): Ein Paketformat darf eine eigene Basis nennen (Feld «basis», Id einer Absatzvorlage des Pakets oder des Dokuments): Es setzt dann nur die Felder,
   die es nennt, und erbt den Rest von der Basis (Kaskade, LW.vorlageWerte). Ist die Basis nicht möglich (fehlt, andere Art, Zyklus), bleibt die Basis null und die fehlenden Felder kommen aus dem Standard
   (VP.pruefe meldet es). Zeichenvorlagen (art 'zeichen', Felder schrift, groesse, fett, kursiv, farbe, basis) legt das Paket an oder überschreibt gleiche Ids; eine Absatzvorlage gleicher Id wird nie umgebaut.
   Ohne die neuen Felder (alle Pakete bis Fassung 1): Verhalten wie bisher (Basis null, Zeichenvorlagen unberührt).
   Miniatur: zeichnet eine Probeseite mit LW.editor.rendereSeite und dem CSS aus LW.vorlagenCss(doc, wurzel): dieselben Regeln wie der Editor.
   Befehl: vorlagenpaket.zeigen (Dialog «Vorlagen und Designsysteme»). Schnittstelle: LW.vorlagenpakete.{ liste, finde, aufDoc, plan, anwenden, zeigen, waehlen, miniatur }. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;
  var VP = LW.vorlagenpakete = LW.vorlagenpakete || {};
  var STAEMME = [['basix-pro', 'Basix Pro'], ['fabe-arbeitsdossier', 'FaBe Arbeitsdossier'], ['ls101', 'Präsentation LS 1.01'], ['frei', 'Freie Designs']];
  var STAMMNAME = {}; STAEMME.forEach(function (s) { STAMMNAME[s[0]] = s[1]; });
  var HERKUNFT = [['original', 'Original'], ['aehnlich', 'Ähnlich'], ['kontrast', 'Kontrastierend']];
  var HERKUNFTNAME = { original: 'Original', aehnlich: 'Ähnlich', kontrast: 'Kontrastierend' };
  var ROLLEN = ['hintergrund', 'text', 'ueberschrift', 'akzent', 'flaeche', 'linie'];
  var ROLLENNAME = { hintergrund: 'Hintergrund', text: 'Text', ueberschrift: 'Überschrift', akzent: 'Akzent', flaeche: 'Fläche', linie: 'Linie' };
  /* Felder einer Formatvorlage: Kern (bisher) und neu (Vertrag 1) */
  var KERNFELDER = ['name', 'schrift', 'groesse', 'fett', 'kursiv', 'farbe', 'zeilenhoehe', 'davor', 'danach', 'ebene'];
  var ZEICHENFELDER = ['schrift', 'groesse', 'fett', 'kursiv', 'farbe'];   // Vertrag 3, Fassung 2: Felder einer Zeichenvorlage im Paket (dazu name, basis)
  var NEUFELDER = ['ausrichtung', 'linieUnten', 'linieOben', 'linieLinks', 'flaeche', 'innen', 'einzugLinks', 'einzugRechts', 'einzugErste', 'versal', 'laufweite', 'unterstrichen', 'nummer'];
  var MM_PX = 96 / 25.4;

  function kopie(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function hexOk(w) { return typeof w === 'string' && /^#[0-9a-fA-F]{6}$/.test(w); }

  /* ---------- B12: Vorlagen «Plakat» (A3/A2, hoch/quer) und «Lernkontrolle» (Entscheid David) ----------
     Eigene Pakete, hier gebaut (kein Eintrag in 68c): Farben, Formatvorlagen, Ränder wie jedes Paket; zusätzlich baut SCHULBAU[id] beim Anlegen
     eines leeren Dokuments (aufDoc mit opt.raender, also LW.neu) das Papierformat (LW.formatSetzen) und die Seite. Plakate gibt es nur, wenn A9 (LW.papierSetzen) da ist. */
  var SCHULBAU = {};
  function vl(name, groesse, fett, zh, davor, danach, ebene) { return { name: name, groesse: groesse, fett: fett, kursiv: false, zeilenhoehe: zh, davor: davor, danach: danach, ebene: ebene || 0, ausrichtung: 'links' }; }
  function plakatPaket(papier, ausr) {
    var A2 = papier === 'A2', q = ausr === 'quer', titel = A2 ? (q ? 120 : 100) : (q ? 88 : 72), text = A2 ? 40 : (q ? 28 : 26);
    var p = { id: 'plakat-' + papier.toLowerCase() + '-' + ausr, name: 'Plakat ' + papier + ' ' + ausr, stamm: 'frei', herkunft: 'original', zusatz: null, fuer: 'dokument',
      beschreibung: 'Plakat ' + papier + ' ' + ausr + ': grosser Titel, Untertitel, Bildplatz und zwei Textfelder.',
      farben: { hintergrund: '#FFFFFF', text: '#2C100E', ueberschrift: '#2C100E', akzent: '#9A4A22', flaeche: '#F3E9E1', linie: '#8A6F63' },
      schrift: 'Inter', schriftTitel: 'Poppins', raender: { o: 18, r: 18, u: 18, l: 18 },
      vorlagen: { standard: vl('Standard', text, false, 1.3, 0, 8), titel: vl('Titel', titel, true, 1.05, 0, 4), untertitel: vl('Untertitel', Math.round(titel * 0.42), false, 1.2, 0, 0),
        u1: vl('Überschrift 1', Math.round(text * 1.5), true, 1.15, 0, 6, 1) } };
    p.plakat = { papier: papier, ausr: ausr, titel: titel, untertitel: Math.round(titel * 0.42), text: text };
    return p;
  }
  function formRahmen(x, y, b, h, text, gr) {
    return { id: LW.neueId('r'), typ: 'form', platzhalter: null, rolle: 'frei', x: LW.rund(x), y: LW.rund(y), b: LW.rund(b), h: LW.rund(h), bloecke: [], form: 'rechteck', fuellung: '@flaeche', linie: '@linie', linienbreite: 0.5,
      text: text, textfarbe: '#8A6F63', textgroesse: gr, fett: false };
  }
  function textRahmen(x, y, b, h, bloecke) { return LW.neuerRahmen(LW.rund(x), LW.rund(y), LW.rund(b), LW.rund(h), bloecke); }
  function plakatBauen(doc, p) {
    var k = p.plakat, m = LW.PAPIERE.filter(function (x) { return x.id === k.papier; })[0], b = k.ausr === 'quer' ? m.lang : m.kurz, h = k.ausr === 'quer' ? m.kurz : m.lang;
    LW.formatSetzen(doc, b, h);
    var R = 18, G = 8, W = b - 2 * R, pt = 25.4 / 72, s = doc.seiten[0], haupt = s.rahmen[0];
    var kopfH = Math.round(k.titel * pt * 1.05 * (k.titel * 0.55 * pt * 17 > W ? 2 : 1) + k.untertitel * pt * 1.2 + 10);
    Object.assign(haupt, { x: R, y: R, b: W, h: kopfH, bloecke: [LW.neuerBlock('titel', 'Titel des Plakats'), LW.neuerBlock('untertitel', 'Untertitel: worum es geht, in einem Satz')] });
    var y0 = R + kopfH + G, unten = h - R, H = unten - y0;
    function txt(ueb, t) { return [LW.neuerBlock('u1', ueb), LW.neuerBlock('standard', t)]; }
    var t1 = 'Hier steht der Text. Kurze Sätze und grosse Schrift: Ein Plakat liest man aus einigen Schritten Abstand.';
    var t2 = 'Ein zweiter Gedanke, ein Beispiel oder eine Merkregel. Ersetze diesen Text durch deinen eigenen.';
    if (k.ausr === 'quer') {
      var bw = Math.round(W * 0.5), tw = W - bw - G, th = (H - G) / 2;
      s.rahmen.push(formRahmen(R, y0, bw, H, 'Bild hier einfügen', k.text), textRahmen(R + bw + G, y0, tw, th, txt('Das Wichtigste', t1)), textRahmen(R + bw + G, y0 + th + G, tw, th, txt('Zum Merken', t2)));
    } else {
      var bh = Math.round(H * 0.45), tb = (W - G) / 2, ty = y0 + bh + G;
      s.rahmen.push(formRahmen(R, y0, W, bh, 'Bild hier einfügen', k.text), textRahmen(R, ty, tb, unten - ty, txt('Das Wichtigste', t1)), textRahmen(R + tb + G, ty, tb, unten - ty, txt('Zum Merken', t2)));
    }
  }
  function lernkontrollePaket() {
    return { id: 'lernkontrolle', name: 'Lernkontrolle', stamm: 'frei', herkunft: 'original', zusatz: null, fuer: 'dokument',
      beschreibung: 'Lernkontrolle A4 hoch: Kopf mit Name, Klasse und Datum, Aufgaben mit Punktespalte, Fusszeile mit Gesamtpunkten und Note.',
      farben: { hintergrund: '#FFFFFF', text: '#2C100E', ueberschrift: '#2C100E', akzent: '#9A4A22', flaeche: '#F3E9E1', linie: '#8A6F63' },
      schrift: 'Inter', schriftTitel: null, raender: { o: 20, r: 20, u: 20, l: 20 },
      vorlagen: { standard: vl('Standard', 11, false, 1.4, 0, 6), titel: vl('Titel', 28, true, 1.1, 6, 2), untertitel: vl('Untertitel', 12, false, 1.3, 0, 12), u1: vl('Überschrift 1', 15, true, 1.2, 12, 4, 1) } };
  }
  function lernkontrolleBauen(doc) {
    var zeilen = [[{ html: 'Nr.' }, { html: 'Aufgabe' }, { html: 'Punkte' }]];
    ['Schreibe hier die erste Aufgabe.', 'Schreibe hier die zweite Aufgabe.', 'Schreibe hier die dritte Aufgabe.', 'Schreibe hier die vierte Aufgabe.'].forEach(function (t, i) {
      zeilen.push([{ html: String(i + 1) }, { html: t + '<br><br><br>' }, { html: 'Punkte: __ / __' }]);
    });
    Object.assign(doc.seiten[0].rahmen[0], { bloecke: [LW.neuerBlock('standard', 'Name: ____________________   Klasse: ________   Datum: ____________'),
      LW.neuerBlock('titel', 'Lernkontrolle: Thema'), LW.neuerBlock('untertitel', 'Hilfsmittel: keine. Zeit: 30 Minuten. Mögliche Punkte: __'),
      { id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: 1, spalten: [1, 9, 3], zeilen: zeilen }] });
    doc.fusszeile = { links: 'Gesamtpunkte: __ / __', mitte: 'Note: ____', rechts: '{seite}', ersteAnders: false };
  }
  var SCHUL = [lernkontrollePaket()].concat([['A3', 'quer'], ['A3', 'hoch'], ['A2', 'quer'], ['A2', 'hoch']].map(function (x) { return plakatPaket(x[0], x[1]); }));
  SCHULBAU['lernkontrolle'] = lernkontrolleBauen;
  SCHUL.forEach(function (p) { if (p.plakat) SCHULBAU[p.id] = function (doc) { plakatBauen(doc, p); }; });
  /* Plakate nur mit A9 (LW.papierSetzen); die Lernkontrolle immer */
  function schulListe() { return SCHUL.filter(function (p) { return !p.plakat || typeof LW.papierSetzen === 'function'; }); }
  /* nur ein leeres, frisches Dokument bekommt die Seite (nicht ein bestehendes mit Inhalt) */
  function istLeer(doc) {
    var s = doc.seiten || [];
    if (s.length !== 1 || s[0].rahmen.length !== 1) return false;
    return ((LW.rahmenBloecke ? LW.rahmenBloecke(s[0].rahmen[0], doc) : s[0].rahmen[0]['bloecke']) || []).every(function (b) { return b && b.typ === 'absatz' && !LW.textAus(b.html || '').trim(); });
  }

  /* ---------- Daten lesen ---------- */
  function rohDaten() { return Array.isArray(VP.daten) ? VP.daten.concat(schulListe()) : null; }
  function gueltig(p) { return p && typeof p === 'object' && typeof p.id === 'string' && p.id && typeof p.name === 'string' && (p.fuer === 'dokument' || p.fuer === 'praesentation'); }
  function rang(liste, wert) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === wert) return i; return liste.length; }
  function zusatzRang(z) { return !z ? 0 : z === 'anderes Design' ? 1 : 2; }
  /* Alle gültigen Pakete, geordnet: Stamm, dann Original, Ähnlich, Kontrastierend, dann ohne Zusatz vor «anderes Design» vor «eigenes Design», dann Reihenfolge der Daten */
  VP.liste = function () {
    var d = rohDaten(); if (!d) return [];
    return d.map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return gueltig(x.p); }).sort(function (a, b) {
      return (rang(STAEMME, a.p.stamm) - rang(STAEMME, b.p.stamm)) || (rang(HERKUNFT, a.p.herkunft) - rang(HERKUNFT, b.p.herkunft)) ||
        (zusatzRang(a.p.zusatz) - zusatzRang(b.p.zusatz)) || (a.i - b.i);
    }).map(function (x) { return x.p; });
  };
  VP.finde = function (id) { return VP.liste().filter(function (p) { return p.id === id; })[0] || null; };
  /* Prüft ein Paket gegen das Werkzeug (Schriften, Ids). -> [Satz] */
  VP.pruefe = function (p) {
    var f = [];
    if (!gueltig(p)) return ['Dem Paket fehlen id, name oder fuer.'];
    [p.schrift, p.schriftTitel].concat(Object.keys(p.vorlagen || {}).map(function (k) { return p.vorlagen[k] && p.vorlagen[k].schrift; })).forEach(function (s) {
      if (s && LW.SCHRIFTEN.indexOf(s) < 0) f.push('Schrift «' + s + '» gibt es im Werkzeug nicht.');
    });
    Object.keys(p.vorlagen || {}).forEach(function (k) { if (!/^[a-z0-9-]+$/.test(k)) f.push('Formatvorlage «' + k + '»: Id nur mit a bis z, Ziffern und Bindestrich.'); });
    /* Fassung 2 (NX-02): art und basis. Basis: Id im Paket oder im Werkzeug (Standardvorlagen, eingebaute Zeichenvorlagen), gleiche Art, kein Zyklus. */
    var pv0 = p.vorlagen || {}, stdv = LW.standardVorlagen(), neuGenutzt = false;
    function artVon(id) { var q = pv0[id] || stdv[id] || (LW.EINGEBAUTE_ZEICHENVORLAGEN && LW.EINGEBAUTE_ZEICHENVORLAGEN[id]); return q ? (q.art === 'zeichen' ? 'zeichen' : 'absatz') : null; }
    Object.keys(pv0).forEach(function (k) {
      var q = pv0[k]; if (!q || typeof q !== 'object') return;
      if (q.art !== undefined && q.art !== 'absatz' && q.art !== 'zeichen') f.push('Formatvorlage «' + k + '»: art ist «' + q.art + '», erlaubt sind «absatz» und «zeichen».');
      if (q.art === 'zeichen') {
        neuGenutzt = true;
        Object.keys(q).forEach(function (x) { if (x !== 'name' && x !== 'art' && x !== 'basis' && ZEICHENFELDER.indexOf(x) < 0) f.push('Zeichenvorlage «' + k + '»: Das Feld «' + x + '» gibt es bei Zeichenvorlagen nicht.'); });
      }
      if (q.basis !== undefined && q.basis !== null) {
        neuGenutzt = true;
        if (typeof q.basis !== 'string' || !q.basis) { f.push('Formatvorlage «' + k + '»: basis muss eine Id sein.'); return; }
        var a = artVon(q.basis), mein = q.art === 'zeichen' ? 'zeichen' : 'absatz';
        if (q.basis === k) f.push('Formatvorlage «' + k + '»: Sie kann nicht auf sich selbst beruhen.');
        else if (!a) f.push('Formatvorlage «' + k + '»: Die Basis «' + q.basis + '» gibt es weder im Paket noch im Werkzeug.');
        else if (a !== mein) f.push('Formatvorlage «' + k + '»: Die Basis «' + q.basis + '» hat eine andere Art (' + a + ').');
        else {
          var gesehen = {}, x = q.basis;
          while (x && pv0[x] && !gesehen[x]) { if (x === k) { f.push('Formatvorlage «' + k + '»: Die Basiskette läuft im Kreis.'); break; } gesehen[x] = 1; x = pv0[x].basis; }
        }
      }
    });
    if (neuGenutzt && !(+p.vertrag >= 2)) f.push('Das Paket nutzt art oder basis, trägt aber nicht «vertrag: 2».');
    /* Vorlage je Layout (Nachtrag): genannte Formatvorlagen müssen im Paket oder im Werkzeug vorhanden sein */
    var lay = p.stil && p.stil.folie && p.stil.folie.layouts, std = LW.standardVorlagen();
    if (lay && typeof lay === 'object') Object.keys(lay).forEach(function (lid) {
      var vk = lay[lid] && lay[lid].vorlagen; if (!vk || typeof vk !== 'object') return;
      Object.keys(vk).forEach(function (ph) { var v = vk[ph]; if (!(p.vorlagen && p.vorlagen[v]) && !std[v]) f.push('Layout «' + lid + '»: Formatvorlage «' + v + '» für den Platzhalter «' + ph + '» fehlt.'); });
    });
    return f;
  };

  /* ---------- Anwenden auf ein Modell (rein, ohne Oberfläche; im Editor innerhalb von LW.aendern) ---------- */
  function istUeberschrift(id, v) { return id === 'titel' || id === 'folientitel' || +(v && v.ebene) >= 1; }
  function vollFarben(f) { var o = {}; ROLLEN.forEach(function (r) { o[r] = hexOk(f && f[r]) ? f[r].toUpperCase() : LW.FARBEN_VORGABE[r]; }); return o; }
  function kernFarbe(id) { var s = LW.standardVorlagen()[id]; return String((s && s.farbe) || '#2C100E').toUpperCase(); }
  /* Ein Rahmen aus dem Paket (Master oder Layout-Element): neue Ids, Felder auffüllen, auf das Folienformat umrechnen */
  function rahmenAusPaket(doc, r) {
    if (!r || typeof r !== 'object') return null;
    var std = LW.FORMATE.praesentation, fx = doc.format ? doc.format.b / std.b : 1, fy = doc.format ? doc.format.h / std.h : 1;
    var o = kopie(r);
    o.id = LW.neueId('r'); o.platzhalter = null; o.rolle = 'frei';
    o.x = LW.rund((+r.x || 0) * fx); o.y = LW.rund((+r.y || 0) * fy); o.b = LW.rund((+r.b || 10) * fx); o.h = LW.rund((+r.h || 10) * fy);
    if (!o.typ) o.typ = 'text';
    if (o.typ === 'text') {
      o.bloecke = (Array.isArray(r.bloecke) ? r.bloecke : []).map(function (b) {
        return { id: LW.neueId('b'), typ: 'absatz', vorlage: (b && b.vorlage) || 'standard', html: LW.saeubern ? LW.saeubern(String((b && b.html) || '')) : String((b && b.html) || ''), liste: (b && b.liste) || null, ausrichtung: (b && b.ausrichtung) || null };
      });
      if (!o.bloecke.length) o.bloecke = [LW.neuerBlock('standard')];
    } else {
      o.bloecke = [];
      if (o.typ === 'form') {
        if (!o.form) o.form = 'rechteck';
        if (o.fuellung === undefined) o.fuellung = '@akzent';
        if (o.linie === undefined) o.linie = null;
        if (o.linienbreite == null) o.linienbreite = 0;
        if (o.text == null) o.text = '';
        if (!o.textfarbe) o.textfarbe = '#FFFFFF';
        if (!o.textgroesse) o.textgroesse = 14;
        if (o.fett == null) o.fett = false;
      }
    }
    return o;
  }
  /* Was das Anwenden ändert (für die Rückfrage und die Meldung). opt.raender: Seitenränder übernehmen */
  VP.plan = function (doc, p, opt) {
    opt = opt || {};
    var pv = p.vorlagen || {}, ueber = [], neu = [], zUeber = [], zNeu = [], abgeleitet = 0;
    Object.keys(pv).forEach(function (id) {
      var q = pv[id], zeichen = !!(q && q.art === 'zeichen'), v = doc.vorlagen[id];
      if (q && typeof q.basis === 'string' && q.basis) abgeleitet++;
      if (zeichen) { if (!v) zNeu.push((q && q.name) || id); else if (v.art === 'zeichen') zUeber.push(v.name || id); return; }   // gleiche Id einer Absatzvorlage: wird nicht umgebaut
      if (v) ueber.push(v.name || id); else neu.push((q && q.name) || id);
    });
    var inhalt = false;
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && (b.typ !== 'absatz' || LW.textAus(b.html || '').trim())) inhalt = true; }); }); });
    var aus = {
      ueberschrieben: ueber, neu: neu, zeichenUeberschrieben: zUeber, zeichenNeu: zNeu, abgeleitet: abgeleitet, inhalt: inhalt,
      schrift: p.schrift || null, stil: !!(p.stil && typeof p.stil === 'object'),
      raender: !!(opt.raender && p.raender && doc.art === 'dokument'),
      master: doc.art === 'praesentation' && p.master ? { alt: ((doc.master && doc.master.elemente) || []).length, neu: (p.master.elemente || []).length } : null
    };
    if (aus.master && LW.muster && doc.muster) aus.master.muster = musterPlan(doc);
    var lvt = doc.art === 'praesentation' ? layoutVorlagenText(p) : null;   // Vorlage je Layout (Nachtrag): nur, wenn das Paket sie hat
    if (lvt) aus.layoutVorlagen = lvt;
    return aus;
  };
  /* Was das Ersetzen des Standardmusters für weitere Muster und überschriebene Musterobjekte heisst: { weitere: [Name], ohneBasis: [Name], seiten: n, geloest: n, geloestSeiten: n } */
  function musterPlan(doc) {
    var M = LW.muster, weitere = [], ohneBasis = [], geloest = 0, seiten = {}, mitMuster = 0;
    Object.keys(doc.muster || {}).forEach(function (k) { (M.kette(doc, k).indexOf('standard') >= 0 ? weitere : ohneBasis).push(M.name(doc, k)); });
    (doc.seiten || []).forEach(function (s) { if (s.muster && !s.musterSeite) mitMuster++; });
    M.kopien(doc).forEach(function (k) { var f = M.finde(doc, k.rahmen.vonMuster); if (f && f.muster === 'standard') { geloest++; seiten[k.seite.id] = 1; } });
    return { weitere: weitere, ohneBasis: ohneBasis, seiten: mitMuster, geloest: geloest, geloestSeiten: Object.keys(seiten).length };
  }
  /* Paket auf doc legen. Nur das Modell; wer im Editor arbeitet, ruft das innerhalb von LW.aendern auf (VP.anwenden). */
  VP.aufDoc = function (doc, p, opt) {
    opt = opt || {};
    var f = vollFarben(p.farben);
    /* Vorlage je Layout (Nachtrag): Layouts vor dem Anwenden merken, damit die Platzhalter danach ihre neue Vorlage bekommen */
    var layoutsVorher = doc.art === 'praesentation' ? alleLayouts(doc) : null;
    var designPlan = LW.designs && LW.designs.plan ? LW.designs.plan(doc, f) : { setze: {} };
    doc.farben = f; doc.design = p.name;
    /* doc.stil zuerst: Vorlagenfarben dürfen '~ton' nennen */
    if (p.stil && typeof p.stil === 'object') doc.stil = kopie(p.stil); else delete doc.stil;
    if (doc.stil && doc.stil.folie && doc.stil.folie.layouts) {
      Object.keys(doc.stil.folie.layouts).forEach(function (k) {
        var l = doc.stil.folie.layouts[k];
        if (l && Array.isArray(l.elemente)) l.elemente = l.elemente.map(function (r) { return rahmenAusPaket(doc, r); }).filter(Boolean);
      });
    }
    var pv = p.vorlagen || {}, df = {}, std = doc.vorlagen.standard || LW.standardVorlagen().standard, mitBasis = [];
    /* 1. Vorlagen des Pakets: überschreiben oder neu anlegen */
    Object.keys(pv).forEach(function (id) {
      var q = pv[id]; if (!q || typeof q !== 'object' || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
      if (q.art === 'zeichen') { zeichenvorlageAnlegen(doc, id, q, mitBasis); return; }   // Fassung 2: Zeichenvorlage des Pakets
      var v = doc.vorlagen[id], neuAngelegt = !v, abgel = typeof q.basis === 'string' && q.basis !== '' && q.basis !== id;
      if (v && (typeof v !== 'object' || v.art === 'zeichen')) return;   /* K-05c: eine Zeichenvorlage gleicher Id wird nicht zur Absatzvorlage umgebaut */
      if (!v) { v = kopie(std); v.id = id; v.name = id; v.fest = false; NEUFELDER.forEach(function (k) { delete v[k]; }); delete v.folge; doc.vorlagen[id] = v; }
      KERNFELDER.forEach(function (k) { if (q[k] !== undefined && q[k] !== null) v[k] = kopie(q[k]); });
      if (abgel) {
        /* Fassung 2: abgeleitetes Format setzt nur, was es nennt; der Rest kommt von der Basis (Schrift, Farbe, Grösse … werden nicht aufgefüllt) */
        KERNFELDER.forEach(function (k) { if (k !== 'name' && (q[k] === undefined || q[k] === null)) delete v[k]; });
        if (q.farbe !== undefined && q.farbe !== null) v.farbe = LW.stilFarbe(doc, q.farbe, null) || v.farbe;
      } else {
        if (!q.schrift) v.schrift = (istUeberschrift(id, v) && p.schriftTitel) ? p.schriftTitel : (p.schrift || v.schrift);
        if (q.farbe !== undefined && q.farbe !== null) v.farbe = LW.stilFarbe(doc, q.farbe, null) || v.farbe;
        else v.farbe = istUeberschrift(id, v) ? f.ueberschrift : f.text;
      }
      NEUFELDER.forEach(function (k) { if (q[k] !== undefined && q[k] !== null) v[k] = kopie(q[k]); else delete v[k]; });
      if (!abgel || v.ebene !== undefined) v.ebene = Math.max(0, Math.min(3, parseInt(v.ebene, 10) || 0));
      /* K-05a/b: Das Paket setzt alle Felder selbst. Die Basis-Vorlage ist ausdrücklich «keine» (null), damit das Aussehen genau dem Paket entspricht und eine
         spätere Änderung einer anderen Vorlage (z. B. «Standard») das Paketformat nicht unbemerkt verändert. Die Folgevorlage (Feld «folge») ändert das Paket
         nur bei neu angelegten Formaten: sie selbst, Überschriften «Standard» (wie Word). Vorhandene Formate behalten ihre Folge. */
      v.basis = null;
      if (abgel) mitBasis.push({ id: id, basis: q.basis, q: q });
      if (neuAngelegt) v.folge = (istUeberschrift(id, v) && id !== 'standard' && doc.vorlagen.standard && doc.vorlagen.standard.art !== 'zeichen') ? 'standard' : id;
      if (v.farbe !== undefined) df[id] = v.farbe;
    });
    /* 1b. Fassung 2: Basis setzen, wenn sie möglich ist (gleiche Art, kein Zyklus). Sonst bleibt sie null, und das Format bekommt die fehlenden Felder wie ein Format ohne Basis. */
    mitBasis.forEach(function (m) {
      var v = doc.vorlagen[m.id];
      if (v.art === 'zeichen' && LW.zeichenvorlageSicherstellen && LW.EINGEBAUTE_ZEICHENVORLAGEN && LW.EINGEBAUTE_ZEICHENVORLAGEN[m.basis] && !doc.vorlagen[m.basis]) LW.zeichenvorlageSicherstellen(doc, m.basis);
      if (LW.vorlageBasisMoeglich && LW.vorlageBasisMoeglich(doc, m.id, m.basis)) { v.basis = m.basis; return; }
      console.warn('LW Vorlagenpaket «' + p.id + '»: Die Basis «' + m.basis + '» für «' + m.id + '» ist nicht möglich; Format ohne Basis.');
      if (v.art === 'zeichen') return;
      var ue = istUeberschrift(m.id, v);
      KERNFELDER.forEach(function (k) { if (v[k] === undefined && std[k] !== undefined) v[k] = kopie(std[k]); });
      if (m.q.schrift == null) v.schrift = (ue && p.schriftTitel) ? p.schriftTitel : (p.schrift || v.schrift);
      if (m.q.farbe == null) v.farbe = ue ? f.ueberschrift : f.text;
      v.ebene = Math.max(0, Math.min(3, parseInt(v.ebene, 10) || 0));
      df[m.id] = v.farbe;
    });
    /* 2. Übrige Vorlagen: Schrift des Pakets; Farbe wie im Dialog «Designs» (nur, wenn sie nicht von Hand geändert ist) */
    Object.keys(doc.vorlagen).forEach(function (id) {
      if (pv[id]) return;
      var v = doc.vorlagen[id]; if (!v || typeof v !== 'object' || v.art === 'zeichen') return;   /* Zeichenvorlagen (K-05c) setzen nur ihre eigenen Felder: keine Paketschrift, keine Paketfarbe */
      if (p.schrift && !(v.basis && v.schrift === undefined)) v.schrift = (istUeberschrift(id, v) && p.schriftTitel) ? p.schriftTitel : p.schrift;   /* ohne eigene Schrift erbt sie von der Basis (K-05a) */
      if (designPlan.setze[id]) { v.farbe = designPlan.setze[id]; df[id] = v.farbe; }
    });
    doc.designFarben = df;
    /* 3. Ränder (nur Dokumente, nur mit Schalter) */
    if (opt.raender && p.raender && doc.art === 'dokument') {
      var r = p.raender, z = function (w, alt) { w = +w; return isFinite(w) && w >= 0 && w <= 80 ? LW.rund(w) : alt; };
      doc.raender = { o: z(r.o, doc.raender.o), r: z(r.r, doc.raender.r), u: z(r.u, doc.raender.u), l: z(r.l, doc.raender.l) };
      LW.raenderAnwenden(doc);
    }
    /* B12: Seite der Schulvorlagen (Plakat, Lernkontrolle) in ein neues, leeres Dokument */
    if (opt.raender && SCHULBAU[p.id] && doc.art === 'dokument' && istLeer(doc)) SCHULBAU[p.id](doc);
    /* 4. Master (nur Präsentationen): ersetzt Hintergrund und feste Elemente */
    if (doc.art === 'praesentation' && p.master && typeof p.master === 'object') {
      doc.master = { hintergrund: p.master.hintergrund == null ? null : p.master.hintergrund, elemente: (p.master.elemente || []).map(function (r) { return rahmenAusPaket(doc, r); }).filter(Boolean) };
      /* K-09: Die Standardobjekte haben neue Ids. Rahmen auf Folien, die ein altes Standardobjekt überschrieben hatten, werden gewöhnlich (vonMuster, eigen, geloest fallen weg; Text und Lage bleiben).
         Weitere Muster (doc.muster) und seite.muster bleiben; ihre Basis «standard» zeigt jetzt auf das neue Standardmuster. */
      if (LW.muster && LW.muster.nachfuehren) LW.muster.nachfuehren(doc);
    }
    /* 5. Lage der Platzhalter je Layout (Paketfeld layouts, Format von doc.layouts; Bitte von Paket «daten»).
       Platzhalter auf vorhandenen Folien, die noch an der alten Layout-Stelle stehen, ziehen mit; von Hand verschobene bleiben. */
    if (doc.art === 'praesentation') layoutsAufDoc(doc, p.layouts);
    /* 6. Vorlage je Layout (Nachtrag, doc.stil.folie.layouts[id].vorlagen / .platzhalter): Platzhalter vorhandener Folien nachführen */
    if (layoutsVorher && LW.layoutVorlagenNachfuehren) LW.layoutVorlagenNachfuehren(doc, layoutsVorher);
    doc.vorlagenpaket = { id: p.id, name: p.name, herkunft: p.herkunft || null, stamm: p.stamm || null };
    return doc;
  };
  /* Fassung 2: Zeichenvorlage des Pakets anlegen oder überschreiben (nur gleiche Art; die Basis setzt aufDoc danach über mitBasis) */
  function zeichenvorlageAnlegen(doc, id, q, mitBasis) {
    var v = doc.vorlagen[id];
    if (v && (typeof v !== 'object' || v.art !== 'zeichen')) return;   // eine Absatzvorlage gleicher Id wird nicht zur Zeichenvorlage
    if (!v) v = doc.vorlagen[id] = { id: id, name: id, art: 'zeichen', fest: false };
    if (typeof q.name === 'string' && q.name) v.name = q.name;
    ZEICHENFELDER.forEach(function (k) {
      var w = q[k];
      if (w === undefined || w === null) { delete v[k]; return; }
      if (k === 'farbe') w = LW.stilFarbe(doc, w, null) || undefined; else w = kopie(w);
      if (w === undefined) delete v[k]; else v[k] = w;
    });
    v.basis = null;
    if (typeof q.basis === 'string' && q.basis && q.basis !== id) mitBasis.push({ id: id, basis: q.basis, q: q });
  }
  /* Satz für die Rückfrage: welche Layouts eigene Vorlagen oder Zusatz-Platzhalter bekommen (Vorlage je Layout) -> Text oder null */
  function layoutVorlagenText(p) {
    var lay = p && p.stil && p.stil.folie && p.stil.folie.layouts, mit = [], zusatz = false;
    if (!lay || typeof lay !== 'object') return null;
    Object.keys(lay).forEach(function (lid) {
      var l = lay[lid], v = l && l.vorlagen && typeof l.vorlagen === 'object' ? Object.keys(l.vorlagen).length : 0, z = l && l.platzhalter && typeof l.platzhalter === 'object' ? Object.keys(l.platzhalter).length : 0;
      if ((v || z) && LW.LAYOUTS[lid]) { mit.push('«' + LW.LAYOUTS[lid].name + '»'); if (z) zusatz = true; }
    });
    if (!mit.length) return null;
    return 'Auf Folien mit dem Layout ' + mit.join(' und ') + ' bekommen Titel und Text die Formatvorlagen der Vorlage' + (zusatz ? '; dazu kommt eine leere Zusatzzeile über dem Titel' : '') + '. Was du von Hand anders formatiert hast, bleibt.';
  }
  function alleLayouts(doc) {
    var o = {};
    Object.keys(LW.LAYOUTS).forEach(function (lid) { if (LW.LAYOUTS[lid].fuer === 'praesentation') o[lid] = LW.layout(doc, lid); });
    return o;
  }
  function layoutsAufDoc(doc, pl) {
    var alt = alleLayouts(doc);
    var std = LW.FORMATE.praesentation, fx = doc.format ? doc.format.b / std.b : 1, fy = doc.format ? doc.format.h / std.h : 1;
    var neu = {};
    if (pl && typeof pl === 'object') {
      Object.keys(pl).forEach(function (lid) {
        var basis = LW.LAYOUTS[lid], q = pl[lid]; if (!basis || basis.fuer !== 'praesentation' || !q || typeof q !== 'object') return;
        var namen = alt[lid].rahmen.map(function (r) { return r.platzhalter; }), e = {};   // auch Zusatz-Platzhalter (Vorlage je Layout)
        Object.keys(q).forEach(function (ph) {
          var r = q[ph]; if (namen.indexOf(ph) < 0 || !r || !isFinite(+r.x) || !isFinite(+r.y) || !(+r.b > 0) || !(+r.h > 0)) return;
          e[ph] = { x: LW.rund(+r.x * fx), y: LW.rund(+r.y * fy), b: LW.rund(+r.b * fx), h: LW.rund(+r.h * fy) };
        });
        if (Object.keys(e).length) neu[lid] = e;
      });
    }
    /* Ein Paket ohne layouts setzt die Lage auf die Werkzeug-Vorgabe zurück (sonst blieben die Lagen der vorigen Vorlage stehen) */
    if (Object.keys(neu).length) doc.layouts = neu; else delete doc.layouts;
    function gleich(a, b) { return a && b && Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6 && Math.abs(a.b - b.b) < 0.6 && Math.abs(a.h - b.h) < 0.6; }
    (doc.seiten || []).forEach(function (s) {
      var a = alt[s.layout]; if (!a) return;
      var n = LW.layout(doc, s.layout);
      (s.rahmen || []).forEach(function (r) {
        if (!r.platzhalter) return;
        var ar = a.rahmen.filter(function (x) { return x.platzhalter === r.platzhalter; })[0], nr = n.rahmen.filter(function (x) { return x.platzhalter === r.platzhalter; })[0];
        if (ar && nr && gleich(r, ar)) { r.x = nr.x; r.y = nr.y; r.b = nr.b; r.h = nr.h; }
      });
    });
  }
  VP.layoutsAufDoc = layoutsAufDoc;

  /* ---------- Handlungen im Editor ---------- */
  function passt(p, doc) { return !doc || !p || p.fuer === doc.art; }
  function passtNichtText(p) {
    return p.fuer === 'praesentation' ? 'Diese Vorlage ist für Präsentationen (16:9). Für ein A4-Dokument wähle eine Vorlage für Dokumente.'
      : 'Diese Vorlage ist für Dokumente (A4). Für eine Präsentation wähle eine Vorlage für Präsentationen.';
  }
  function grundAnwenden(p) {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument, oder lege mit dieser Vorlage ein neues an.';
    if (d.nurLesen) return 'Dieses Dokument wird nur angezeigt. Darum lässt sich keine Vorlage anwenden.';
    if (LW.zustand.modus && LW.zustand.modus !== 'bearbeiten') return 'Eine Vorlage wendest du im Modus «Bearbeiten» an.';
    if (LW.gesperrt && LW.gesperrt()) return 'Das Dokument ist gerade gesperrt. Darum lässt sich keine Vorlage anwenden.';
    if (!passt(p, d)) return passtNichtText(p);
    if ((d.seiten || []).some(function (s) { return s && s.musterSeite; })) return 'Die Musteransicht ist offen. Schliesse sie zuerst mit «Musteransicht schliessen», dann lässt sich die Vorlage anwenden.';
    return true;
  }
  function planText(p, pl) {
    var t = [];
    t.push('Farben und Schrift' + (pl.schrift ? ' («' + pl.schrift + '»)' : '') + ' der Vorlage gelten für das ganze Dokument.');
    if (pl.ueberschrieben.length) t.push(pl.ueberschrieben.length + (pl.ueberschrieben.length === 1 ? ' Formatvorlage wird' : ' Formatvorlagen werden') + ' überschrieben: ' + pl.ueberschrieben.join(', ') + '.');
    if (pl.neu.length) t.push(pl.neu.length + (pl.neu.length === 1 ? ' Formatvorlage kommt' : ' Formatvorlagen kommen') + ' dazu: ' + pl.neu.join(', ') + '.');
    var zv = (pl.zeichenNeu || []).concat(pl.zeichenUeberschrieben || []);
    if (zv.length) t.push(zv.length + (zv.length === 1 ? ' Zeichenvorlage' : ' Zeichenvorlagen') + ' (für einzelne Wörter): ' + zv.join(', ') + (pl.zeichenUeberschrieben && pl.zeichenUeberschrieben.length ? '; gleichnamige werden überschrieben.' : '.'));
    if (pl.abgeleitet) t.push(pl.abgeleitet + (pl.abgeleitet === 1 ? ' Formatvorlage baut' : ' Formatvorlagen bauen') + ' auf einer anderen auf («Basiert auf») und erbt von ihr.');
    if (pl.stil) t.push('Tabellen, Listen, Kästen' + (p.fuer === 'dokument' ? ', Kopf- und Fusszeile' : ' und Folien') + ' bekommen das Aussehen der Vorlage.');
    if (pl.raender) t.push('Die Seitenränder werden die der Vorlage.');
    if (p.fuer === 'praesentation' && p.layouts) t.push('Titel- und Textfelder rücken an die Stellen der Vorlage; was du von Hand verschoben hast, bleibt.');
    if (p.fuer === 'praesentation' && pl.layoutVorlagen) t.push(pl.layoutVorlagen);
    if (pl.master) {
      var mu = pl.master.muster;
      t.push('Der Folienmaster (das Muster «Standard») wird ersetzt' + (pl.master.alt ? ' (' + pl.master.alt + (pl.master.alt === 1 ? ' festes Element fällt' : ' feste Elemente fallen') + ' weg)' : '') + '.');
      if (mu && mu.weitere.length) { var ein = mu.weitere.length === 1; t.push((ein ? 'Das weitere Muster ' : 'Die weiteren Muster ') + mu.weitere.map(function (x) { return '«' + x + '»'; }).join(', ') + (ein ? ' bleibt' : ' bleiben') + ' mit den eigenen Objekten und ' + (ein ? 'beruht' : 'beruhen') + ' weiter auf «Standard»; Folien mit ' + (ein ? 'diesem Muster zeigen' : 'diesen Mustern zeigen') + ' danach das neue Standardmuster dazu.'); }
      if (mu && mu.ohneBasis.length) t.push((mu.ohneBasis.length === 1 ? 'Das Muster ' : 'Die Muster ') + mu.ohneBasis.map(function (n) { return '«' + n + '»'; }).join(', ') + (mu.ohneBasis.length === 1 ? ' beruht' : ' beruhen') + ' nicht auf «Standard» und ' + (mu.ohneBasis.length === 1 ? 'bleibt' : 'bleiben') + ' unverändert.');
      if (mu && mu.geloest) t.push(mu.geloest + (mu.geloest === 1 ? ' überschriebenes Musterobjekt' : ' überschriebene Musterobjekte') + ' auf ' + mu.geloestSeiten + (mu.geloestSeiten === 1 ? ' Folie' : ' Folien') + (mu.geloest === 1 ? ' wird ein gewöhnliches Objekt' : ' werden gewöhnliche Objekte') + ': Die Verbindung zum alten Standardmuster fällt weg, Text und Lage bleiben.');
    }
    t.push('Was du direkt im Text formatiert hast (Schrift, Farbe, Textmarker), bleibt. Du kannst alles mit «Rückgängig» zurücknehmen.');
    return t.join(' ');
  }
  /* Paket anwenden: Rückfrage, wenn das Dokument schon Inhalt hat; ein Schritt; Meldung mit «Rückgängig». -> Promise<bool> */
  VP.anwenden = function (id, opt) {
    opt = opt || {};
    var p = typeof id === 'object' ? id : VP.finde(id);
    if (!p) { ui.toast('Diese Vorlage gibt es nicht.', 'hinweis'); return Promise.resolve(false); }
    var g = grundAnwenden(p); if (g !== true) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    if (LW.editor && LW.editor.syncAusDom) { try { LW.editor.syncAusDom(); } catch (e) { /* weiter */ } }
    var pl = VP.plan(LW.zustand.doc, p, opt);
    var frage = pl.inhalt && !opt.ohneFrage ? ui.frage('Vorlage «' + p.name + '» anwenden?', planText(p, pl), 'Vorlage anwenden', 'haupt') : Promise.resolve(true);
    return frage.then(function (ja) {
      if (!ja) return false;
      var ok = LW.aendern('Vorlage «' + p.name + '»', function (doc) { VP.aufDoc(doc, p, opt); });
      if (ok) (ui.geloescht ? ui.geloescht('Vorlage «' + p.name + '» angewendet.') : ui.toast('Vorlage «' + p.name + '» angewendet.', 'ok'));
      return !!ok;
    });
  };
  /* Neues Dokument mit einem Paket (fragt nach dem Titel) */
  function neuMit(p) {
    return ui.eingabe('Neues Dokument mit «' + p.name + '»', 'Titel', '', 'Anlegen').then(function (name) {
      if (name === null || name === undefined || name === false) return false;
      return LW.neu(String(name).trim() || 'Ohne Titel', p.fuer, p.id);
    });
  }

  /* ---------- Miniatur: Probeseite mit den Zeichenregeln des Editors ---------- */
  var miniNr = 0, miniStil = null;
  function stilElement() {
    if (!miniStil || !miniStil.parentNode) { miniStil = el('style', { id: 'lw-vp-mini-css' }); document.head.appendChild(miniStil); miniStil.textContent = ''; }
    return miniStil;
  }
  function absatz(vorlage, html, liste) { var b = LW.neuerBlock(vorlage, html); if (liste) b.liste = liste; return b; }
  /* Kastenart der Probe: die erste Art, die das Paket eigens färbt (Hilfe bevorzugt), sonst «merken» */
  function kastenArt(doc) {
    var ka = doc.stil && doc.stil.kaesten ? Object.keys(doc.stil.kaesten).filter(function (k) { return k !== '*'; }) : [];
    return ka.indexOf('hilfe') >= 0 ? 'hilfe' : (ka[0] || 'merken');
  }
  function probeTabelle() {
    return { id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: 1, spalten: [1, 1, 1], zeilen: [
      [{ html: 'Begriff' }, { html: 'Erklärung' }, { html: 'Beispiel' }], [{ html: 'Zeile 1' }, { html: 'Text' }, { html: 'Text' }],
      [{ html: 'Zeile 2' }, { html: 'Text' }, { html: 'Text' }], [{ html: 'Zeile 3' }, { html: 'Text' }, { html: 'Text' }]] };
  }
  /* Formatvorlage eines Platzhalters auf der Probefolie: die des Layouts (Vorlage je Layout), sonst ersatz (wie bisher) */
  function phVorlage(doc, seite, r, ersatz) {
    var lay = LW.layout(doc, seite.layout), lr = lay && r.platzhalter ? lay.rahmen.filter(function (x) { return x.platzhalter === r.platzhalter; })[0] : null;
    return lr && lr.vorlage && doc.vorlagen[lr.vorlage] ? lr.vorlage : ersatz;
  }
  var ZUSATZ_PROBE = 'Zusatzzeile';
  function probeDokument(p) {
    var doc = LW.neuesDokument('Probe', p.fuer);
    VP.aufDoc(doc, p, { raender: true });
    if (SCHULBAU[p.id]) return doc;   // B12: die Seite der Schulvorlage ist die Probe
    var hat = function (id) { return !!doc.vorlagen[id]; };
    if (p.fuer === 'praesentation') {
      var s1 = doc.seiten[0];
      s1.rahmen.forEach(function (r) { r.bloecke = [absatz(phVorlage(doc, s1, r, r.rolle === 'titel' ? 'folientitel' : 'folientext'), r.rolle === 'titel' ? 'Titel der Präsentation' : r.rolle === 'zusatz' ? ZUSATZ_PROBE : 'Untertitel und Datum')]; });
      var s2 = LW.neueSeite(doc, 'titel-inhalt');
      s2.rahmen.forEach(function (r) {
        var v = phVorlage(doc, s2, r, r.rolle === 'titel' ? 'folientitel' : 'folientext');
        if (r.rolle === 'titel') r.bloecke = [absatz(v, 'Folientitel')];
        else if (r.rolle === 'zusatz') r.bloecke = [absatz(v, ZUSATZ_PROBE)];
        else r.bloecke = [absatz(v, 'Erste Ebene mit Text', { art: 'punkt', ebene: 0 }), absatz(v, 'Zweite Ebene', { art: 'punkt', ebene: 1 }),
          absatz(v, 'Dritte Ebene', { art: 'punkt', ebene: 2 }), absatz(v, 'Wieder erste Ebene', { art: 'punkt', ebene: 0 })];
      });
      doc.seiten.push(s2);
      /* Folie 3: Kasten und Tabelle (Farben aus doc.stil), Folie 4: Abschnittstitel (eigener Grund, Titelfarbe je Layout). Nur in der grossen Vorschau. */
      var s3 = LW.neueSeite(doc, 'zwei-inhalte');
      s3.rahmen.forEach(function (r) {
        if (r.rolle === 'titel') r.bloecke = [absatz(phVorlage(doc, s3, r, 'folientitel'), 'Kasten und Tabelle')];
        else if (r.rolle === 'zusatz') r.bloecke = [absatz(phVorlage(doc, s3, r, 'folientext'), ZUSATZ_PROBE)];
        else if (r.platzhalter === 'inhalt') r.bloecke = [absatz(phVorlage(doc, s3, r, 'folientext'), 'Punkt mit Text', { art: 'punkt', ebene: 0 }),
          LW.blocktypen && LW.blocktypen.kasten ? { id: LW.neueId('b'), typ: 'kasten', art: kastenArt(doc), text: 'Ein Kasten in den Farben der Vorlage.' } : absatz('folientext', 'Kasten')];
        else r.bloecke = [probeTabelle()];
      });
      doc.seiten.push(s3);
      var s4 = LW.neueSeite(doc, 'abschnitt');
      s4.rahmen.forEach(function (r) { r.bloecke = [absatz(phVorlage(doc, s4, r, 'folientitel'), r.rolle === 'zusatz' ? ZUSATZ_PROBE : 'Abschnitt')]; });
      doc.seiten.push(s4);
      return doc;
    }
    var bl = [];
    if (hat('kicker')) bl.push(absatz('kicker', 'Institution | Reihe'));
    bl.push(absatz('titel', 'Titel des Dokuments'));
    if (hat('untertitel')) bl.push(absatz('untertitel', 'Untertitel der Arbeit'));
    bl.push(absatz('u1', 'Überschrift 1'));
    if (hat('akzentstrich')) bl.push(absatz('akzentstrich', ''));
    bl.push(absatz('standard', 'Fliesstext in der Schrift der Vorlage. So sieht ein ganzer Absatz aus, wenn er über mehrere Zeilen läuft und den Satzspiegel füllt.'));
    bl.push(absatz('u2', 'Überschrift 2'));
    bl.push(absatz('standard', 'Erster Punkt der Aufzählung', { art: 'punkt', ebene: 0 }), absatz('standard', 'Zweiter Punkt', { art: 'punkt', ebene: 0 }), absatz('standard', 'Unterpunkt', { art: 'punkt', ebene: 1 }));
    bl.push(absatz('zitat', 'Ein Zitat oder ein Kernsatz steht so im Text.'));
    if (LW.blocktypen && LW.blocktypen.kasten) bl.push({ id: LW.neueId('b'), typ: 'kasten', art: kastenArt(doc), text: 'Inhalt des Kastens in den Farben der Vorlage.' });
    bl.push(probeTabelle());
    bl.push(absatz('standard', 'Noch ein Absatz Fliesstext, damit der Ausschnitt wie eine echte Seite wirkt.'));
    doc.seiten[0].rahmen[0].bloecke = bl;
    doc.fusszeile = { links: 'Titel des Dokuments | Institution', mitte: '', rechts: '{seite}', ersteAnders: false };
    return doc;
  }
  /* Fusszeile der Probeseite (wie 07-dossier.js, aber ohne dessen Verzeichnis-Rechnung) */
  function probeFuss(sEl, doc) {
    var kf = LW.stil(doc, 'kopfFuss');
    var e = el('div', { class: 'lw-zusatz lw-fusszeile', 'aria-hidden': 'true', style: { left: doc.raender.l + 'mm', width: (doc.format.b - doc.raender.l - doc.raender.r) + 'mm', top: (LW.dossier ? LW.dossier.fussOben(doc) : doc.format.h - 12) + 'mm' } }, [
      el('span', { class: 'lw-kf-links', text: 'Titel des Dokuments | Institution' }), el('span', { class: 'lw-kf-mitte' }),
      el('span', { class: 'lw-kf-rechts' }, kf && kf.seitenzahl ? [el('span', { class: 'lw-kf-nr', text: '1' })] : ['1'])]);
    sEl.appendChild(e);
  }
  /* -> Element (Wrapper mit fester Grösse in px). breitePx: Breite der Miniatur; ausschnittMm: sichtbare Höhe der A4-Seite (Dokument) */
  VP.miniatur = function (p, breitePx, opt) {
    opt = opt || {};
    var doc = probeDokument(p), nr = ++miniNr, W = '.lw-vp-seite[data-vp="' + nr + '"]';
    var k = breitePx / (doc.format.b * MM_PX);
    var seiten = p.fuer === 'praesentation' ? (opt.alleFolien ? doc.seiten : [doc.seiten[opt.folie || 1] || doc.seiten[0]]) : [doc.seiten[0]];
    var hMm = p.fuer === 'praesentation' ? doc.format.h : Math.min(doc.format.h, opt.ausschnittMm || doc.format.h);
    /* zuerst, was 94-master.css im Editor aus den Designfarben macht (Seitengrund, Tabellen), dann dieselben Regeln wie der Editor (LW.vorlagenCss) */
    stilElement().textContent += W + '{background-color:' + LW.farbe(doc, '@hintergrund', '#FFFFFF') + ';color:' + LW.farbe(doc, '@text', '#2C100E') + '}\n' +
      W + ' table.lw-tabelle{color:' + LW.farbe(doc, '@text', '#2C100E') + '}' + W + ' .lw-tabelle th,' + W + ' .lw-tabelle td{border-color:' + LW.farbe(doc, '@linie', '#8A6F63') + '}' +
      W + ' .lw-tabelle th{background:' + LW.farbe(doc, '@flaeche', '#EFE6D8') + ';color:' + LW.farbe(doc, '@text', '#2C100E') + '}\n' + LW.vorlagenCss(doc, W);
    var huelle = el('div', { class: 'lw-vp-mini', 'aria-hidden': 'true' });
    seiten.forEach(function (s) {
      var sEl;
      try { sEl = LW.editor.rendereSeite(s, { doc: doc, bearbeitbar: false, ohneSchmuck: true }); } catch (e) { console.error('LW Vorlagen Miniatur', e); sEl = el('div'); }
      sEl.classList.remove('lw-seite'); sEl.classList.add('lw-vp-seite'); sEl.setAttribute('data-vp', String(nr)); sEl.removeAttribute('data-seite');
      Array.prototype.forEach.call(sEl.querySelectorAll('[data-rahmen]'), function (r) { r.removeAttribute('data-rahmen'); });
      Array.prototype.forEach.call(sEl.querySelectorAll('[data-block]'), function (b) { b.setAttribute('data-vp-block', b.getAttribute('data-block')); b.removeAttribute('data-block'); });
      if (p.fuer === 'dokument' && (!opt.ausschnittMm || opt.ausschnittMm >= doc.format.h - 1)) probeFuss(sEl, doc);
      sEl.style.transform = 'scale(' + k + ')';
      var rahmen = el('div', { class: 'lw-vp-blatt', style: { width: Math.round(breitePx) + 'px', height: Math.round(hMm * MM_PX * k) + 'px' } }, [sEl]);
      huelle.appendChild(rahmen);
    });
    return huelle;
  };

  /* ---------- Dialog «Vorlagen und Designsysteme» ---------- */
  var dlg = null;
  function plakette(p) {
    return el('span', { class: 'lw-vp-plakette', data: { herkunft: p.herkunft || 'original' } }, [
      el('span', { class: 'lw-vp-plakette-wort', text: HERKUNFTNAME[p.herkunft] || 'Original' }),
      p.zusatz ? el('span', { class: 'lw-vp-plakette-zusatz', text: p.zusatz }) : null]);
  }
  function herkunftText(p) {
    if (p.herkunft === 'original') return 'Original' + (p.quelle ? ' aus «' + p.quelle + '»' : '') + ', unverändert im Stil.';
    if (p.stamm === 'frei') return (HERKUNFTNAME[p.herkunft] || 'Kontrastierend') + ', ' + (p.zusatz || 'eigenes Design') + ', frei gestaltet (keine fremde Vorlage).';
    return (HERKUNFTNAME[p.herkunft] || '') + (p.zusatz ? ' (' + p.zusatz + ')' : '') + ', abgeleitet von ' + (STAMMNAME[p.stamm] || p.stamm) + '.';
  }
  function ariaText(p, doc) {
    return '«' + p.name + '», ' + (HERKUNFTNAME[p.herkunft] || 'Original') + (p.zusatz ? ', ' + p.zusatz : '') + ', ' + (STAMMNAME[p.stamm] || '') + ', für ' + (p.fuer === 'praesentation' ? 'Präsentationen' : 'Dokumente') + (doc && !passt(p, doc) ? '. Passt nicht zu diesem Dokument.' : '');
  }
  /* opt.waehlen: function(paket|null) -> Auswahlmodus (aus «Neues Dokument»): Hauptknopf «Diese Vorlage wählen», nichts wird angewendet. opt.art: 'dokument'|'praesentation' */
  function zeigen(opt) {
    opt = opt && typeof opt === 'object' ? opt : {};
    if (dlg && dlg.el && dlg.el.parentNode) return true;
    var doc = opt.waehlen ? null : LW.zustand.doc;
    var art = opt.art || (doc ? doc.art : 'alle');
    var zustand = { art: art, stamm: 'alle', herkunft: 'alle', gewaehlt: null, raender: false };
    var alle = VP.liste();
    var aktuell = doc && doc.vorlagenpaket ? doc.vorlagenpaket.id : null;
    if (opt.vorgabe && VP.finde(opt.vorgabe)) zustand.gewaehlt = opt.vorgabe;
    else if (aktuell && VP.finde(aktuell)) zustand.gewaehlt = aktuell;

    var inhalt = el('div', { class: 'lw-vp' });
    var filter = el('div', { class: 'lw-vp-filter', role: 'group', 'aria-label': 'Filter' });
    var galerie = el('div', { class: 'lw-vp-galerie', role: 'listbox', 'aria-label': 'Vorlagen', tabindex: '-1' });
    var vorschau = el('aside', { class: 'lw-vp-vorschau', 'aria-live': 'polite', 'aria-label': 'Grosse Vorschau' });
    inhalt.appendChild(filter);
    inhalt.appendChild(el('div', { class: 'lw-vp-haupt' }, [galerie, vorschau]));

    function hauptKnopf() { return dlg && dlg.fuss ? dlg.fuss.querySelector('[data-knopf="anwenden"]') : null; }
    var knoepfe = [{ text: opt.waehlen ? 'Abbrechen' : 'Schliessen', art: 'ghost', id: 'zu', aktion: function () { if (opt.waehlen) opt.waehlen(undefined); } }];
    if (!opt.waehlen && doc) knoepfe.push({ text: 'Neues Dokument mit dieser Vorlage', art: 'ghost', id: 'neu', aktion: function () {
      var p = VP.finde(zustand.gewaehlt); if (!p) { ui.toast('Wähle zuerst eine Vorlage.', 'hinweis'); return false; }
      neuMit(p); return true; } });
    knoepfe.push({ text: opt.waehlen ? 'Diese Vorlage wählen' : (doc ? 'Vorlage anwenden' : 'Neues Dokument mit dieser Vorlage'), art: 'haupt', id: 'anwenden', aktion: function () {
      var p = VP.finde(zustand.gewaehlt);
      if (!p) { ui.toast('Wähle zuerst eine Vorlage: Klick auf eine Karte.', 'hinweis'); return false; }
      if (opt.waehlen) { opt.waehlen(p); return true; }
      if (!doc) { neuMit(p); return true; }
      var g = grundAnwenden(p); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      return VP.anwenden(p, { raender: zustand.raender }).then(function (ok) { return ok ? true : false; });
    } });
    dlg = ui.dialog({ titel: 'Vorlagen und Designsysteme', klasse: 'lw-dialog--vorlagenpakete', inhalt: inhalt, knoepfe: knoepfe,
      beimSchliessen: function () { dlg = null; if (beobachter) beobachter.disconnect(); if (miniStil) miniStil.textContent = ''; } });

    /* Zustände: keine Daten = Fehler */
    if (!rohDaten()) {
      inhalt.textContent = '';
      inhalt.appendChild(ui.leer({ symbol: 'warnung', titel: 'Die Vorlagen fehlen', text: 'In dieser Fassung des Werkzeugs sind keine Vorlagen dabei. Lade das Werkzeug neu. Bleibt es so, fehlt die Datei mit den Vorlagen.' }));
      var hk = hauptKnopf(); if (hk) hk.setAttribute('aria-disabled', 'true');
      return true;
    }

    function segment(name, werte, wert, setzen) {
      var g = el('div', { class: 'lw-segment lw-vp-segment', role: 'group', 'aria-label': name }, werte.map(function (w) {
        var b = el('button', { type: 'button', text: w[1], 'aria-pressed': w[0] === wert ? 'true' : 'false', data: { wert: w[0] } });
        b.addEventListener('click', function () { setzen(w[0]); Array.prototype.forEach.call(g.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); zeichneGalerie(); });
        return b;
      }));
      return el('div', { class: 'lw-vp-filtergruppe' }, [el('span', { class: 'lw-vp-filtername', text: name }), g]);
    }
    filter.appendChild(segment('Für', [['alle', 'Alle'], ['dokument', 'Dokumente'], ['praesentation', 'Präsentationen']], zustand.art, function (w) { zustand.art = w; }));
    filter.appendChild(segment('Vorlage', [['alle', 'Alle']].concat(STAEMME), zustand.stamm, function (w) { zustand.stamm = w; }));
    filter.appendChild(segment('Kennzeichnung', [['alle', 'Alle']].concat(HERKUNFT), zustand.herkunft, function (w) { zustand.herkunft = w; }));
    filter.appendChild(el('p', { class: 'lw-text-leise lw-vp-hinweis', text: 'Ein Klick auf eine Karte zeigt die Vorlage gross. Angewendet wird erst mit «' + (opt.waehlen ? 'Diese Vorlage wählen' : doc ? 'Vorlage anwenden' : 'Neues Dokument mit dieser Vorlage') + '».' }));

    /* Miniaturen erst zeichnen, wenn die Karte sichtbar wird (Schriften laden dann auch erst) */
    var beobachter = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { if (e.isIntersecting) { zeichneMini(e.target); beobachter.unobserve(e.target); } });
    }, { root: galerie, rootMargin: '200px' }) : null;
    function zeichneMini(platz) {
      if (platz.getAttribute('data-gezeichnet')) return;
      var p = VP.finde(platz.getAttribute('data-paket')); if (!p) return;
      platz.setAttribute('data-gezeichnet', '1'); platz.classList.remove('lw-laedt');
      var b = Math.max(220, platz.clientWidth || 260);
      platz.appendChild(VP.miniatur(p, b, { ausschnittMm: p.fuer === 'dokument' ? 150 : null, folie: 1 }));
    }
    var karten = [];
    function zeichneGalerie() {
      galerie.textContent = ''; karten = [];
      if (beobachter) beobachter.disconnect();
      var sichtbar = alle.filter(function (p) {
        return (zustand.art === 'alle' || p.fuer === zustand.art) && (zustand.stamm === 'alle' || p.stamm === zustand.stamm) && (zustand.herkunft === 'alle' || p.herkunft === zustand.herkunft);
      });
      if (!sichtbar.length) {
        galerie.appendChild(ui.leer({ klein: true, symbol: 'suche', titel: 'Keine Vorlage passt zu diesem Filter', text: 'Stelle einen Filter auf «Alle».' }));
        zeichneVorschau(); return;
      }
      if (!zustand.gewaehlt || !sichtbar.some(function (p) { return p.id === zustand.gewaehlt; })) {
        var erst = sichtbar.filter(function (p) { return passt(p, doc); })[0] || sichtbar[0];
        zustand.gewaehlt = erst.id;
      }
      STAEMME.concat([['', 'Weitere']]).forEach(function (st) {
        var gruppe = sichtbar.filter(function (p) { return st[0] ? p.stamm === st[0] : !STAMMNAME[p.stamm]; });
        if (!gruppe.length) return;
        var hid = 'lw-vp-g-' + (st[0] || 'weitere');
        var raster = el('div', { class: 'lw-vp-raster', role: 'group', 'aria-labelledby': hid });
        gruppe.forEach(function (p) {
          var an = p.id === zustand.gewaehlt, nichtPassend = doc && !passt(p, doc);
          var platz = el('div', { class: 'lw-vp-karte-bild lw-laedt' + (p.fuer === 'praesentation' ? ' ist-folie' : ''), data: { paket: p.id } });
          var karte = el('button', { type: 'button', role: 'option', class: 'lw-vp-karte lw-wahlkarte' + (nichtPassend ? ' passt-nicht' : ''), 'aria-selected': an ? 'true' : 'false',
            'aria-label': ariaText(p, doc), data: { paket: p.id } }, [
            platz,
            el('span', { class: 'lw-vp-karte-kopf' }, [el('span', { class: 'lw-vp-karte-name', text: p.name + (aktuell === p.id ? ' (aktuell)' : '') }), plakette(p)]),
            el('span', { class: 'lw-vp-karte-art lw-text-leise', text: p.fuer === 'praesentation' ? 'Präsentation' : 'Dokument' }),
            nichtPassend ? el('span', { class: 'lw-vp-karte-passt lw-text-leise', text: p.fuer === 'praesentation' ? 'Nur für Präsentationen' : 'Nur für Dokumente' }) : null]);
          karte.addEventListener('click', function () { waehle(p.id); });
          karte.addEventListener('dblclick', function () { if (!nichtPassend) { var hk = hauptKnopf(); if (hk) hk.click(); } });
          karten.push(karte); raster.appendChild(karte);
          if (beobachter) beobachter.observe(platz); else setTimeout(function () { zeichneMini(platz); }, 0);
        });
        galerie.appendChild(el('section', { class: 'lw-vp-gruppe' }, [el('h3', { class: 'lw-vp-gruppe-titel', id: hid, text: st[1] }), raster]));
      });
      zeichneVorschau();
    }
    function waehle(id) {
      zustand.gewaehlt = id;
      karten.forEach(function (k) { k.setAttribute('aria-selected', k.getAttribute('data-paket') === id ? 'true' : 'false'); });
      zeichneVorschau();
    }
    /* Pfeiltasten in der Galerie */
    galerie.addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      var i = karten.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); e.stopPropagation();
      var n = karten[(i + k + karten.length) % karten.length]; n.focus(); waehle(n.getAttribute('data-paket'));
    });
    function zeichneVorschau() {
      vorschau.textContent = '';
      var p = VP.finde(zustand.gewaehlt), hk = hauptKnopf();
      if (!p) { vorschau.appendChild(ui.leer({ klein: true, symbol: 'auge', titel: 'Keine Vorlage gewählt', text: 'Klick links auf eine Karte.' })); if (hk) hk.setAttribute('aria-disabled', 'true'); return; }
      var nichtPassend = doc && !passt(p, doc);
      if (hk) { if (nichtPassend) hk.setAttribute('aria-disabled', 'true'); else hk.removeAttribute('aria-disabled'); }
      vorschau.appendChild(el('div', { class: 'lw-vp-vorschau-kopf' }, [el('h3', { class: 'lw-vp-vorschau-name', text: p.name }), plakette(p)]));
      vorschau.appendChild(el('p', { class: 'lw-vp-herkunft', text: herkunftText(p) }));
      if (nichtPassend) vorschau.appendChild(el('p', { class: 'lw-vp-passt-nicht', role: 'note', text: passtNichtText(p) }));
      var bild = el('div', { class: 'lw-vp-gross' + (p.fuer === 'praesentation' ? ' ist-folie' : '') });
      vorschau.appendChild(bild);
      var breite = Math.max(320, Math.min(620, (vorschau.clientWidth || 520) - 8));
      bild.appendChild(VP.miniatur(p, breite, { alleFolien: true }));
      if (p.beschreibung) vorschau.appendChild(el('p', { class: 'lw-vp-beschreibung', text: p.beschreibung }));
      var fakten = el('dl', { class: 'lw-vp-fakten' });
      function fakt(n, w) { if (!w) return; fakten.appendChild(el('dt', { text: n })); fakten.appendChild(el('dd', { text: w })); }
      fakt('Für', p.fuer === 'praesentation' ? 'Präsentationen (16:9)' : 'Dokumente (A4)');
      fakt('Schrift', (p.schrift || 'Inter') + (p.schriftTitel ? ', Titel in ' + p.schriftTitel : ''));
      if (p.fuer === 'dokument' && p.raender) fakt('Seitenränder', ['o', 'r', 'u', 'l'].map(function (k) { return String(p.raender[k]).replace('.', ','); }).join(' / ') + ' mm (oben / rechts / unten / links)');
      vorschau.appendChild(fakten);
      if (p.herkunft !== 'original' && Array.isArray(p.abweichung) && p.abweichung.length) {
        vorschau.appendChild(el('h4', { class: 'lw-vp-titel-klein', text: 'Anders als das Original' }));
        vorschau.appendChild(el('ul', { class: 'lw-vp-abweichung' }, p.abweichung.map(function (a) { return el('li', { text: String(a) }); })));
      }
      vorschau.appendChild(el('h4', { class: 'lw-vp-titel-klein', text: 'Farben' }));
      var f = vollFarben(p.farben);
      vorschau.appendChild(el('ul', { class: 'lw-vp-farben' }, ROLLEN.map(function (r) {
        return el('li', { class: 'lw-vp-farbe' }, [el('span', { class: 'lw-vp-farbfeld', 'aria-hidden': 'true', style: { backgroundColor: f[r] } }), el('span', { text: ROLLENNAME[r] + ' ' + f[r] })]);
      })));
      if (!opt.waehlen && doc && p.fuer === 'dokument' && p.raender && !nichtPassend) {
        var sch = el('input', { type: 'checkbox', class: 'lw-schalter', data: { vp: 'raender' } }); sch.checked = zustand.raender;
        sch.addEventListener('change', function () { zustand.raender = sch.checked; });
        vorschau.appendChild(el('label', { class: 'lw-schalter-zeile lw-vp-raender' }, [sch, 'Seitenränder der Vorlage übernehmen']));
      }
      var probleme = VP.pruefe(p);
      if (probleme.length) vorschau.appendChild(el('p', { class: 'lw-text-leise', text: 'Hinweis: ' + probleme.join(' ') }));
    }
    zeichneGalerie();
    setTimeout(function () { var k = galerie.querySelector('[aria-selected="true"]'); if (k) { try { k.scrollIntoView({ block: 'nearest' }); } catch (e) { /* egal */ } k.focus(); } }, 0);
    return true;
  }
  VP.zeigen = zeigen;
  /* Auswahl für «Neues Dokument»: -> Promise<paket|null|undefined> (undefined = abgebrochen, null = ohne Vorlage) */
  VP.waehlen = function (art, vorgabe) {
    return new Promise(function (fertig) {
      var erledigt = false;
      zeigen({ art: art, vorgabe: vorgabe, waehlen: function (p) { if (erledigt) return; erledigt = true; fertig(p); } });
      if (dlg) { var alt = dlg.schliessen; dlg.schliessen = function () { alt(); if (!erledigt) { erledigt = true; fertig(undefined); } }; }
    });
  };

  LW.befehl('vorlagenpaket.zeigen', { titel: 'Vorlagen und Designsysteme', ausfuehren: function (o) { return zeigen(o); } });
  LW.befehl('vorlagenpaket.anwenden', { titel: 'Vorlage anwenden', versteckt: true, ausfuehren: function (id) { return id ? VP.anwenden(id) : zeigen(); } });
})();

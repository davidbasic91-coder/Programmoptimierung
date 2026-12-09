/* == 11b-bogen.js: Druckbogen (Doppelseiten), NF-04 / M1-5 ==
   Modellfeld: doc.bogen = { an: true, erste: 'rechts' | 'links', bundsteg: mm 0..50 } (06-modell.js; lesen nur über LW.bogen(doc)).
   Ohne das Feld sieht alles aus wie bisher. Das Feld gilt nur für Dokumente (art 'dokument', nicht Lernpfad-Dossier) und nicht in der Musteransicht.

   LW.bogenAktiv(doc)      -> der bereinigte Bogen { an, erste, bundsteg } oder null (Feld fehlt, Präsentation, Lernpfad, Musteransicht)
   LW.bogenLage(doc, si)   -> 'links' | 'rechts' (Lage der Seite mit dem Index si im Bogen) oder null ohne Bogen.
                              Die Lage folgt der physischen Position im Dokument (Index in doc.seiten), nicht der Seitenzahl eines Abschnitts.
   LW.boegen(doc)          -> Bogenliste für die Exporte (PDF-Seitenpaar): [[{ seite, index, lage }], …]
                              seite = Seiten-id, index = Index in doc.seiten (0-basiert), lage = 'links' | 'rechts' (ohne Bogen: null, je Seite ein Eintrag).
                              Erste rechts: [[S1 rechts], [S2 links, S3 rechts], [S4 links, S5 rechts], …]; erste links: [[S1 links, S2 rechts], …].
                              Eine letzte linke Seite ohne Gegenüber steht allein im Paar. Bundsteg: LW.bogen(doc).bundsteg (mm).
   LW.bogenBreiteMm(doc)   -> Breite der Zeichenfläche in mm (beide Seiten + Bundsteg, sonst eine Seite), für den Zoom
   LW.bogenSetzen({ an, erste, bundsteg }) -> setzt oder löscht das Feld in EINEM Rückgängig-Schritt «Doppelseiten»
   Befehl seite.doppelseiten (Dialog; mit Objekt als Argument ohne Dialog).
   Ansicht: reine CSS-Anordnung (11b-bogen.css, Raster mit zwei Spalten); die Seiten bleiben flache Kinder von #lw-seiten, nur data-lage
   (links/rechts) wird gesetzt. Kopf-/Fusszeilen: «gerade Seiten anders» heisst mit Bogen «linke Seiten anders» (D.zeileFuerSeite, unten). */
(function () {
  'use strict';
  var LW = window.LW, D = LW.dossier;

  /* ---------- Lesen ---------- */
  function hatMuster(doc) { return (doc.seiten || []).some(function (s) { return s && s.musterSeite; }); }
  LW.bogenAktiv = function (doc) {
    if (!doc || doc.art !== 'dokument' || doc.lernpfad) return null;
    var b = LW.bogen(doc);
    return b && !hatMuster(doc) ? b : null;
  };
  LW.bogenLage = function (doc, si) {
    var b = LW.bogenAktiv(doc);
    si = +si;
    if (!b || !(si >= 0)) return null;
    return (si % 2 === 0) === (b.erste === 'links') ? 'links' : 'rechts';
  };
  LW.boegen = function (doc) {
    var seiten = doc && doc.seiten || [], b = LW.bogenAktiv(doc), aus = [], i = 0;
    function eintrag(k, lage) { return { seite: seiten[k].id, index: k, lage: lage }; }
    if (!b) { seiten.forEach(function (s, k) { aus.push([eintrag(k, null)]); }); return aus; }
    if (b.erste === 'rechts' && seiten.length) { aus.push([eintrag(0, 'rechts')]); i = 1; }
    for (; i < seiten.length; i += 2) {
      var paar = [eintrag(i, 'links')];
      if (i + 1 < seiten.length) paar.push(eintrag(i + 1, 'rechts'));
      aus.push(paar);
    }
    return aus;
  };
  /* Gespiegelte Ränder (doc.bogen.gespiegelt, wie InDesign «gegenüberliegende Seiten»): raender.l ist innen, raender.r aussen.
     Auf einer linken Seite liegt innen rechts, darum l und r vertauscht. r: die Ränder der Seite (Abschnitt); Rückgabe: dieselben oder eine Kopie. */
  LW.bogenGespiegelt = function (doc) { var b = LW.bogenAktiv(doc); return !!(b && b.gespiegelt); };
  LW.bogenRaender = function (doc, si, r) {
    if (!r || !LW.bogenGespiegelt(doc) || LW.bogenLage(doc, si) !== 'links') return r;
    return { o: r.o, u: r.u, l: r.r, r: r.l };
  };
  /* Kennt 06-modell.js (normBogen) das Feld gespiegelt? Erst dann bietet der Dialog es an. */
  function spiegelnMoeglich() { var n = LW.normBogen && LW.normBogen({ an: true, gespiegelt: true }); return !!(n && n.gespiegelt); }
  LW.bogenBreiteMm = function (doc) {
    var b = LW.bogenAktiv(doc), f = doc && doc.format && doc.format.b > 0 ? doc.format.b : 210;
    return b ? 2 * f + b.bundsteg : f;
  };

  /* ---------- Kopf-/Fusszeilen nach der Lage ----------
     Ohne Bogen: «gerade Seiten anders» = Seitenzahl im Abschnitt gerade (07-dossier.js, unverändert).
     Mit Bogen: die Zeile «gerade» gilt für die LINKEN Seiten, die Hauptzeile für die rechten; «erste Seite anders» bleibt die erste Seite des Abschnitts.
     D.kopfFuss merkt sich die Lage der Seite und D.zeileFuerSeite liest sie; ausserhalb von D.kopfFuss (z. B. Word-Export) gilt die alte Regel. */
  if (D && D.kopfFuss && D.zeileFuerSeite) {
    var kopfFussAlt = D.kopfFuss, zeileAlt = D.zeileFuerSeite, lageJetzt = null;
    var leer = function (z) { return !z || !(String(z.links || '').trim() || String(z.mitte || '').trim() || String(z.rechts || '').trim()); };
    D.zeileFuerSeite = function (z, nr) {
      if (!lageJetzt || !z) return zeileAlt(z, nr);
      var r = z.ersteAnders && nr === 1 ? z.erste : z.geradeAnders && lageJetzt === 'links' ? z.gerade : z;
      return leer(r) ? null : r;
    };
    D.kopfFuss = function (doc, si) {
      var lage = LW.bogenLage(doc, si);
      if (!lage) return kopfFussAlt(doc, si);
      lageJetzt = lage;
      try { return kopfFussAlt(doc, si); } finally { lageJetzt = null; }
    };
  }

  /* ---------- Ändern ---------- */
  /* Wortlaut: ENTWURF */
  function grund() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art !== 'dokument') return 'Doppelseiten gibt es nur in Dokumenten, nicht in Präsentationen.';
    if (doc.lernpfad) return 'Im Lernpfad-Dossier bleiben die Seiten einzeln.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  LW.bogenSetzen = function (w) {
    var g = grund();
    if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var neu = w && w.an ? LW.normBogen({ an: true, erste: w.erste, bundsteg: parseFloat(w.bundsteg), gespiegelt: !!w.gespiegelt }) : null;
    if (JSON.stringify(neu) === JSON.stringify(LW.bogen(LW.zustand.doc))) return true;
    return LW.aendern('Doppelseiten', function (d) {
      if (neu) d.bogen = neu; else delete d.bogen;
      if (LW.raenderAnwenden) LW.raenderAnwenden(d);   // Hauptrahmen nach den (gespiegelten) Rändern, im selben Schritt
    });
  };

  /* ---------- Dialog ---------- */
  function dialog() {
    var g = grund();
    if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var ui = LW.ui, el = ui.el, alt = LW.bogen(LW.zustand.doc);
    var an = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'bogen-an' }); an.checked = !!alt;
    var rechts = el('input', { type: 'radio', name: 'lw-bogen-erste', value: 'rechts', 'data-feld': 'bogen-erste-rechts' });
    var links = el('input', { type: 'radio', name: 'lw-bogen-erste', value: 'links', 'data-feld': 'bogen-erste-links' });
    (alt && alt.erste === 'links' ? links : rechts).checked = true;
    var steg = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0', max: '50', step: '0.5', value: String(alt ? alt.bundsteg : 0), 'aria-label': 'Bundsteg in mm', 'data-feld': 'bogen-bundsteg', inputmode: 'decimal' });
    var spiegel = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'bogen-gespiegelt' }); spiegel.checked = !!(alt && alt.gespiegelt);
    var hinweis = el('p', { class: 'lw-text-leise lw-bogen-hinweis', 'data-bogen-hinweis': '' });
    function zeige() {
      var r = rechts.checked;
      hinweis.textContent = an.checked ? (r ? 'Seite 1 steht allein rechts, dann 2 | 3, 4 | 5 …' : 'Die Seiten stehen paarweise: 1 | 2, 3 | 4 …') : 'Die Seiten stehen einzeln untereinander.';
      rechts.disabled = links.disabled = steg.disabled = spiegel.disabled = !an.checked;
    }
    [an, rechts, links].forEach(function (f) { f.addEventListener('change', zeige); });
    var inhalt = el('div', { class: 'lw-bogen-dialog' }, [
      el('label', { class: 'lw-schalter-zeile' }, [an, 'Doppelseiten anzeigen (gegenüberliegende Seiten)']),
      el('fieldset', { class: 'lw-feldgruppe' }, [el('legend', { text: 'Erste Seite steht' }),
        el('label', { class: 'lw-schalter-zeile' }, [rechts, ' rechts (wie in einem Buch)']),
        el('label', { class: 'lw-schalter-zeile' }, [links, ' links'])]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Bundsteg (Abstand zwischen den beiden Seiten, in mm)' }), steg]),
      spiegelnMoeglich() ? el('label', { class: 'lw-schalter-zeile' }, [spiegel, 'Ränder spiegeln (links = innen, rechts = aussen)']) : null,
      hinweis,
      el('p', { class: 'lw-text-leise', text: 'Kopf- und Fusszeilen richten sich nach der Lage: «Gerade und ungerade Seiten anders» gilt dann für linke und rechte Seiten.' })
    ]);
    zeige();
    return ui.dialog({ eingabe: true, titel: 'Doppelseiten', breite: 480, klasse: 'lw-dialog--bogen', inhalt: inhalt, knoepfe: [
      { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
      { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
        LW.bogenSetzen({ an: an.checked, erste: links.checked ? 'links' : 'rechts', bundsteg: steg.value, gespiegelt: spiegel.checked });
        return true;
      } }
    ] });
  }
  LW.befehl('seite.doppelseiten', { titel: 'Doppelseiten (Druckbogen)', aktiv: grund,
    gedrueckt: function () { return !!LW.bogenAktiv(LW.zustand.doc); },
    ausfuehren: function (arg) { return arg && typeof arg === 'object' ? LW.bogenSetzen(arg) : dialog(); } });

  /* ---------- Ansicht: Lage an die Seiten setzen ----------
     data-bogen (rechts | links) und --bundsteg an #lw-seiten, data-lage an jeder Seite. Ein MutationObserver setzt es nach jedem (Neu-)Zeichnen. */
  var beh = null, beob = null;
  function anwenden() {
    var b = document.getElementById('lw-seiten'); if (!b) return;
    var E = LW.editor, doc = E && E.gezeigtesDoc ? E.gezeigtesDoc() : LW.zustand.doc, bg = LW.bogenAktiv(doc), k, s;
    if (!bg) {
      if (!b.hasAttribute('data-bogen')) return;
      b.removeAttribute('data-bogen'); b.style.removeProperty('--bundsteg');
      for (k = 0; k < b.children.length; k++) b.children[k].removeAttribute('data-lage');
      return;
    }
    if (b.getAttribute('data-bogen') !== bg.erste) b.setAttribute('data-bogen', bg.erste);
    var mm = bg.bundsteg + 'mm';
    if (b.style.getPropertyValue('--bundsteg') !== mm) b.style.setProperty('--bundsteg', mm);
    var nr = {}; doc.seiten.forEach(function (x, i) { nr[x.id] = i; });
    for (k = 0; k < b.children.length; k++) {
      s = b.children[k];
      var i = nr[s.getAttribute('data-seite')], lage = i === undefined ? null : LW.bogenLage(doc, i);
      if (lage) { if (s.getAttribute('data-lage') !== lage) s.setAttribute('data-lage', lage); } else if (s.hasAttribute('data-lage')) s.removeAttribute('data-lage');
    }
  }
  LW.bogenAnwenden = anwenden;
  function einrichten() {
    var b = document.getElementById('lw-seiten');
    if (!b) return;
    if (b !== beh) {
      if (beob) beob.disconnect();
      beh = b;
      if (window.MutationObserver) { beob = new MutationObserver(anwenden); beob.observe(b, { childList: true }); }
    }
    anwenden();
  }
  /* Gespiegelte Ränder: Nach Seite einfügen, löschen oder verschieben kann eine Seite die Lage wechseln. Dann folgt ihr Hauptrahmen
     (hängt sich an den letzten Schritt). Nach Rückgängig unterbleibt es (sonst ginge «Wiederholen» verloren); der wiederhergestellte Stand stimmt ohnehin. */
  var nachN = 0, nachZ = 0;
  LW.an('doc-geaendert', function (d) {
    var doc = LW.zustand.doc;
    if (!doc || (d && d.verlauf) || !LW.bogenGespiegelt(doc) || !LW.raenderUnstimmig || !LW.raenderAnwenden) return;
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt() || LW.verlaufStand().vor) return;
    if (!LW.raenderUnstimmig(doc)) return;
    var jetzt = Date.now(); if (jetzt - nachZ > 3000) nachN = 0; nachZ = jetzt; if (++nachN > 8) return;   // Sicherung gegen Schwingen
    setTimeout(function () {
      if (LW.zustand.doc !== doc || LW.verlaufStand().vor || !LW.raenderUnstimmig(doc)) return;
      LW.aendern('Seitenränder nachgeführt', function (x) { LW.raenderAnwenden(x); }, { anhaengen: true, flussAnhang: true });
    }, 0);
  });
  LW.an('start', einrichten);
  LW.an('doc-geladen', einrichten);
  LW.an('doc-geaendert', einrichten);
  LW.an('modus', einrichten);
})();

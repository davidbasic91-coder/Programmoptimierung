/* == 09-feld.js: Blocktyp «feld» (Ausfüllfeld für Lernende): nur Darstellung. Bedienung: 36-felder.js, PDF-Formular: 40-export-pdf.js. Besitzer: Leitung ==
   Block = { id, typ: 'feld', art: 'text' | 'mehrzeilig' | 'ankreuz' | 'auswahl', name (eindeutig im Dokument, Feldname im PDF), beschriftung (reiner Text),
             zeilen (nur mehrzeilig, 2..12), pflicht: false }
   Runde 6: art 'auswahl' = Auswahlknopf (Radio). Zusätzlich gruppe (Name der Radiogruppe im PDF: gleiche gruppe = eine Gruppe, es lässt sich nur eines wählen),
   wert (Wert dieser Option, in der Gruppe einmalig) und gewaehlt (true = vorausgewählt). Bei den anderen Arten bleibt block.wert das, was im Werkzeug
   ausgefüllt wurde (97-schutz.js); die Vorgabe für das PDF steht in block.vorgabe (Text; bei Ankreuzfeldern true).
   Bei «auswahl» bleibt wert der Optionswert; angekreuzt: true (höchstens ein Block je gruppe) ist die im Werkzeug gewählte Option (97-schutz.js).
   DOM-Vertrag: <div class="lw-feld" data-art data-vorlage="standard"><span class="lw-feld-text">Beschriftung</span><span class="lw-feld-flaeche"></span></div>
   (bei «ankreuz» steht die Fläche vor dem Text). Die Fläche ist der Ort des Formularfelds im PDF. */
(function () {
  'use strict';
  var LW = window.LW;
  LW.FELDARTEN = { text: 'Textfeld (eine Zeile)', mehrzeilig: 'Textfeld (mehrere Zeilen)', ankreuz: 'Ankreuzfeld', auswahl: 'Auswahlfeld (Radio)' };
  /* nächster freier Optionswert («w1», «w2» …) in einer Radiogruppe */
  LW.feldWertFrei = function (doc, gruppe, ausserBlockId) {
    var belegt = {};
    ((doc && doc.seiten) || []).forEach(function (s) { s.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (b.typ === 'feld' && b.art === 'auswahl' && b.gruppe === gruppe && b.id !== ausserBlockId) belegt[b.wert] = 1;
    }); }); });
    var n = 1; while (belegt['w' + n]) n += 1;
    return 'w' + n;
  };
  LW.neuesFeld = function (art, beschriftung, doc) {
    art = LW.FELDARTEN[art] ? art : 'text';
    doc = doc || LW.zustand.doc;
    var f = { id: LW.neueId('b'), typ: 'feld', art: art, name: LW.feldName(doc, beschriftung || art), beschriftung: beschriftung || '', zeilen: art === 'mehrzeilig' ? 3 : 1, pflicht: false };
    if (art === 'auswahl') { f.gruppe = 'auswahl'; f.wert = LW.feldWertFrei(doc, f.gruppe, f.id); }
    return f;
  };
  /* Eindeutiger, PDF-tauglicher Feldname (nur a-z, 0-9, _) */
  LW.feldName = function (doc, wunsch, ausserBlockId) {
    var basis = String(wunsch || 'feld').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'feld';
    var belegt = {};
    ((doc && doc.seiten) || []).forEach(function (s) { s.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b.typ === 'feld' && b.id !== ausserBlockId) belegt[b.name] = 1; }); }); });
    if (!belegt[basis]) return basis;
    var n = 2; while (belegt[basis + '_' + n]) n += 1;
    return basis + '_' + n;
  };
  LW.blocktyp('feld', {
    name: 'Ausfüllfeld',
    zeichne: function (block) {
      var d = document.createElement('div');
      d.className = 'lw-feld';
      var art = LW.FELDARTEN[block.art] ? block.art : 'text';
      d.setAttribute('data-art', art); d.setAttribute('data-vorlage', 'standard');
      d.setAttribute('data-feldname', block.name || '');
      var t = document.createElement('span'); t.className = 'lw-feld-text'; t.textContent = block.beschriftung || '';
      var f = document.createElement('span'); f.className = 'lw-feld-flaeche';
      if (art === 'mehrzeilig') f.style.height = (Math.max(2, Math.min(12, +block.zeilen || 3)) * 7) + 'mm';
      if (art === 'auswahl') {
        // rund, Grösse wie das Ankreuzfeld; vorausgewählt: dunkler Punkt (die Regeln der Kern-Formatvorlage kennen nur ankreuz)
        d.setAttribute('data-gruppe', block.gruppe || ''); d.setAttribute('data-wert', block.wert == null ? '' : String(block.wert));
        d.style.alignItems = 'flex-start';
        f.style.flex = '0 0 4.5mm'; f.style.minWidth = '0'; f.style.width = '4.5mm'; f.style.height = '4.5mm'; f.style.marginTop = '0.5mm'; f.style.borderRadius = '50%';
        if (block.gewaehlt === true) { f.style.background = '#6B5548'; f.style.boxShadow = 'inset 0 0 0 0.9mm #FFFFFF'; }
      }
      if (art === 'ankreuz' || art === 'auswahl') { d.appendChild(f); d.appendChild(t); } else { d.appendChild(t); d.appendChild(f); }
      if (!block.beschriftung) d.setAttribute('data-ohne-text', 'true');
      return d;
    },
    text: function (block) { return block.beschriftung || ''; }
  });
})();

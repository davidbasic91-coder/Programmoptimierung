/* == 51-kopffuss.js: Kopf- und Fusszeile mit Seitenzahl (W22). Besitzer: Paket A (Etappe 3) ==
   Gezeichnet und gerechnet wird im Kern (07-dossier.js, doc.kopfzeile / doc.fusszeile). Hier: Dialog, Befehl, Doppelklick, Hinweise.
   K-13b: je Abschnitt (Auswahl «Abschnitt n», «Wie vorheriger Abschnitt»), «Erste Seite anders», «Gerade und ungerade Seiten anders».
   Nicht drin (bewusst): Foliennummern für Präsentationen (später). */
(function () {
  'use strict';
  var LW = window.LW, D = LW.dossier, ui = LW.ui, el = ui.el;
  var TEILE = { kopf: { feld: 'kopfzeile', name: 'Kopfzeile', id: 'kopf' }, fuss: { feld: 'fusszeile', name: 'Fusszeile', id: 'fuss' } };
  var MIN_RAND = 12;   // mm: darunter ist kein Platz für die Zeile

  /* ---------- Hilfen ---------- */
  function sperrGrund() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art !== 'dokument') return 'Kopf- und Fusszeile gibt es nur in Dokumenten. Für Präsentationen gibt es noch keine Foliennummern.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Kopf- und Fusszeile lassen sich nur im Modus «Bearbeiten» ändern.';
    if (doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function einzeilig(t) { return String(t || '').replace(/[\r\n]+/g, ' '); }
  function drei(z) { z = z || {}; return { links: String(z.links || ''), mitte: String(z.mitte || ''), rechts: String(z.rechts || '') }; }
  /* Volle Form für den Dialog: Zeile, erste Seite, gerade Seiten (immer alle Felder) */
  function zeileKopie(z) {
    z = z || {};
    var k = drei(z); k.ersteAnders = !!z.ersteAnders; k.erste = drei(z.erste); k.geradeAnders = !!z.geradeAnders; k.gerade = drei(z.gerade);
    return k;
  }
  /* Wie gespeichert wird: Form wie bisher; erste nur mit Schalter und Text, gerade nur mit Schalter */
  function zeileSpeichern(k) {
    var o = drei(k); o.ersteAnders = !!k.ersteAnders;
    if (k.ersteAnders && (k.erste.links || k.erste.mitte || k.erste.rechts)) o.erste = drei(k.erste);   // ohne Text: wie bisher, auf der ersten Seite steht nichts
    if (k.geradeAnders) { o.geradeAnders = true; o.gerade = drei(k.gerade); }
    return o;
  }

  /* ---------- Dialog ---------- */
  var DREI = [['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']];
  function dialog(arg) {
    var g = sperrGrund();
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc;
    var teil = typeof arg === 'string' ? arg : (arg && arg.teil);
    teil = teil === 'fuss' ? 'fuss' : 'kopf';

    /* Abschnitte (K-13b): Abschnitt 1 liegt im Dokument, ab 2 in den Angaben der Marke im Text. Nur änderbare Abschnitte stehen zur Wahl. */
    var liste = LW.abschnitte ? LW.abschnitte(doc) : [], wahl = [];
    liste.forEach(function (a) { if (a.nr === 0 || (a.imText && a.angaben && typeof a.angaben === 'object')) wahl.push(a.nr); });
    var mehrere = wahl.length > 1, cur = 0;
    if (mehrere) {
      var si = doc.seiten.map(function (s) { return s.id; }).indexOf(LW.zustand.seitenId);
      liste.forEach(function (a) { if (si >= a.vonSeite && si <= a.bisSeite && wahl.indexOf(a.nr) >= 0) cur = a.nr; });
    }
    var state = {};   // state[nr][t] = { verk: erbt vom vorigen, z: zeileKopie }
    wahl.forEach(function (nr) {
      state[nr] = {};
      ['kopf', 'fuss'].forEach(function (t) {
        var eig = nr > 0 ? liste[nr].angaben[t] : (t === 'kopf' ? doc.kopfzeile : doc.fusszeile), verk = nr > 0 && !(eig && typeof eig === 'object');
        state[nr][t] = { verk: verk, z: zeileKopie(verk ? D.abschnittZeile(doc, liste, nr, t) : eig) };
      });
    });
    var start = JSON.stringify(state);
    function gilt(nr, t) {   // die Zeile, deren Inhalte im Abschnitt nr gelten (Vererbung über die Angaben im Dialog); «erste Seite anders» erbt nicht, das steht je Abschnitt in state[nr][t].z
      for (var k = nr; k > 0; k--) if (state[k] && !state[k][t].verk) return state[k][t].z;
      return state[0][t].z;
    }

    var bogenAn = !!(LW.bogenAktiv && LW.bogenAktiv(doc));   // NF-04: mit Doppelseiten gilt «gerade» für die linken Seiten (11b-bogen.js)
    var felder = { kopf: {}, fuss: {} }, schalter = {}, letztes = null, verkSchalter = {}, gruppen = {};
    function feldReihe(t, vor, quelle, text) {
      var reihe = el('div', { class: 'lw-kfd-felder' });
      DREI.forEach(function (p) {
        var T = TEILE[t];
        var i = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '120', value: '', 'aria-label': T.name + ' ' + (text ? text + ' ' : '') + p[1].toLowerCase(), 'data-feld': t + '-' + (vor ? vor + '-' : '') + p[0] });
        i.addEventListener('focus', function () { letztes = i; });
        i.addEventListener('input', vorschau);
        (vor ? felder[t][vor] : felder[t])[p[0]] = i;
        reihe.appendChild(el('label', { class: 'lw-kfd-feld' }, [el('span', { text: p[1] }), i]));
      });
      return reihe;
    }
    function gruppe(t) {
      var T = TEILE[t];
      felder[t].erste = {}; felder[t].gerade = {};
      var haupt = feldReihe(t, '', null, '');
      var rErste = feldReihe(t, 'erste', null, 'erste Seite'), rGerade = feldReihe(t, 'gerade', null, bogenAn ? 'linke Seiten' : 'gerade Seiten');
      rErste.setAttribute('data-reihe', t + '-erste'); rGerade.setAttribute('data-reihe', t + '-gerade');
      var sE = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': t + '-erste' });
      var sG = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': t + '-gerade' });
      sE.addEventListener('change', function () { zeigeReihen(); vorschau(); });
      sG.addEventListener('change', function () { zeigeReihen(); vorschau(); });
      schalter[t] = { erste: sE, gerade: sG, rErste: rErste, rGerade: rGerade };
      var kinder = [el('legend', { text: T.name })];
      var vk = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': t + '-verknuepft' });
      vk.addEventListener('change', function () { verknuepfen(t, vk.checked); });
      verkSchalter[t] = vk;
      var vkZeile = el('label', { class: 'lw-schalter-zeile', 'data-zeile': t + '-verknuepft' }, [vk, 'Wie vorheriger Abschnitt']);
      vkZeile.hidden = true;
      kinder.push(vkZeile, haupt,
        el('label', { class: 'lw-schalter-zeile' }, [sE, 'Erste Seite anders']), rErste,
        el('label', { class: 'lw-schalter-zeile' }, [sG, bogenAn ? 'Linke und rechte Seiten anders' : 'Gerade und ungerade Seiten anders']), rGerade);
      var f = el('fieldset', { class: 'lw-feldgruppe lw-kfd-gruppe', 'data-gruppe': t }, kinder);
      gruppen[t] = vkZeile;
      return f;
    }
    var gKopf = gruppe('kopf'), gFuss = gruppe('fuss');
    letztes = felder[teil].links;
    function zeigeReihen() {
      ['kopf', 'fuss'].forEach(function (t) { schalter[t].rErste.hidden = !schalter[t].erste.checked; schalter[t].rGerade.hidden = !schalter[t].gerade.checked; });
    }
    /* Eingaben -> Zustand (nur wenn der Abschnitt eigene Zeilen hat) */
    function lies(t) {
      var z = zeileKopie(null), f = felder[t];
      DREI.forEach(function (p) { z[p[0]] = einzeilig(f[p[0]].value); z.erste[p[0]] = einzeilig(f.erste[p[0]].value); z.gerade[p[0]] = einzeilig(f.gerade[p[0]].value); });
      z.ersteAnders = !!schalter[t].erste.checked; z.geradeAnders = !!schalter[t].gerade.checked;
      return z;
    }
    function speichere() {
      ['kopf', 'fuss'].forEach(function (t) {
        var st = state[cur][t], z = lies(t);
        if (!st.verk) st.z = z;
        else { st.z.ersteAnders = z.ersteAnders; st.z.erste = z.erste; }   // erbender Abschnitt: nur «erste Seite anders» ist eigen
      });
    }
    function lade() {
      ['kopf', 'fuss'].forEach(function (t) {
        var st = state[cur][t], z = zeileKopie(st.verk ? gilt(cur, t) : st.z), f = felder[t];
        if (st.verk) { z.ersteAnders = !!st.z.ersteAnders; z.erste = drei(st.z.erste); }   // «erste Seite anders» gilt nur in diesem Abschnitt
        DREI.forEach(function (p) { f[p[0]].value = z[p[0]]; f.erste[p[0]].value = z.erste[p[0]]; f.gerade[p[0]].value = z.gerade[p[0]]; f[p[0]].disabled = f.gerade[p[0]].disabled = st.verk; f.erste[p[0]].disabled = false; });
        schalter[t].erste.checked = z.ersteAnders; schalter[t].gerade.checked = z.geradeAnders;
        schalter[t].gerade.disabled = st.verk; schalter[t].erste.disabled = false;
        verkSchalter[t].checked = st.verk;
        gruppen[t].hidden = cur === 0;
      });
      zeigeReihen();
    }
    function verknuepfen(t, an) {
      var st = state[cur][t], ez = lies(t);
      if (!st.verk) st.z = ez; else { st.z.ersteAnders = ez.ersteAnders; st.z.erste = ez.erste; }
      var vorher = st.verk; st.verk = an;
      if (vorher && !an) { var eig = st.z; st.z = zeileKopie(gilt(cur, t)); st.z.ersteAnders = !!eig.ersteAnders; st.z.erste = drei(eig.erste); }   // lösen: der geerbte Inhalt wird zur eigenen Zeile, «erste Seite anders» bleibt
      lade(); vorschau();
    }

    /* Knöpfe für Platzhalter: setzen den Platzhalter an die Schreibmarke im zuletzt benutzten Feld */
    var platz = el('div', { class: 'lw-kfd-platz', role: 'group', 'aria-label': 'Platzhalter einsetzen' });
    D.PLATZHALTER.forEach(function (p) {
      var b = ui.knopf(p[1], 'klein', function () { setzePlatzhalter(p[0]); });
      b.setAttribute('data-platzhalter', p[0]); b.title = 'Setzt ' + p[0] + ' in das Feld, in dem du zuletzt warst.';
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Schreibmarke im Feld behalten
      platz.appendChild(b);
    });
    function setzePlatzhalter(p) {
      var i = letztes || felder.kopf.links;
      if (i.disabled) return;
      var a = typeof i.selectionStart === 'number' ? i.selectionStart : i.value.length, b = typeof i.selectionEnd === 'number' ? i.selectionEnd : a;
      i.value = i.value.slice(0, a) + p + i.value.slice(b);
      i.focus(); try { i.setSelectionRange(a + p.length, a + p.length); } catch (e) { /* egal */ }
      vorschau();
    }
    var schnell = ui.knopf('Seitenzahl unten in der Mitte', 'ghost', function () {
      if (felder.fuss.mitte.disabled) { ui.toast('Dieser Abschnitt übernimmt die Fusszeile des vorigen. Schalte «Wie vorheriger Abschnitt» aus.', 'hinweis'); return; }
      felder.fuss.mitte.value = 'Seite {seite} von {seiten}';
      letztes = felder.fuss.mitte; felder.fuss.mitte.focus();
      vorschau();
    });
    schnell.setAttribute('data-knopf', 'schnell-seitenzahl');

    /* Vorschau: Seite 1 und Seite 2 (mit «Gerade und ungerade anders»: Seite 1 bis 3), gerechnet mit dem Rechenteil des Kerns an einer Kopie */
    var vorBox = el('div', { class: 'lw-kfd-vorschau', 'data-vorschau': '' });
    function lesenAlle() {
      var out = {};
      ['kopf', 'fuss'].forEach(function (t) { out[t] = zeileSpeichern(lies(t)); });   // die Felder zeigen schon, was im Abschnitt gilt
      return out;
    }
    function vorschau() {
      var w = lesenAlle();
      var a = mehrere ? liste[cur] : null, quellen = a ? doc.seiten.slice(a.vonSeite, a.bisSeite + 1) : doc.seiten.slice();
      var n = w.kopf.geradeAnders || w.fuss.geradeAnders ? 3 : 2, pages = [];
      for (var q = 0; q < n; q++) {
        var qs = quellen[Math.min(q, quellen.length - 1)];
        pages.push(mehrere ? Object.assign({}, qs, { abschnitt: false }) : qs);
      }
      var kopie = { art: 'dokument', titel: doc.titel, raender: doc.raender, format: doc.format, vorlagen: doc.vorlagen, fussnoten: doc.fussnoten, seiten: mehrere ? pages : doc.seiten.slice(), kopfzeile: w.kopf, fusszeile: w.fuss, bogen: doc.bogen };
      if (!mehrere) while (kopie.seiten.length < n) kopie.seiten.push(kopie.seiten[0]);
      vorBox.textContent = '';
      for (var p = 0; p < n; p++) (function (si) {
        var kf = D.kopfFuss(kopie, si);
        function zeile(z, art) {
          var r = el('div', { class: 'lw-kfd-zeile', 'data-art': art });
          if (!z) { r.appendChild(el('span', { class: 'lw-kfd-leer', text: art === 'kopf' ? 'keine Kopfzeile' : 'keine Fusszeile' })); return r; }
          r.appendChild(el('span', { class: 'lw-kfd-l', text: z.links })); r.appendChild(el('span', { class: 'lw-kfd-m', text: z.mitte })); r.appendChild(el('span', { class: 'lw-kfd-r', text: z.rechts }));
          return r;
        }
        vorBox.appendChild(el('div', { class: 'lw-kfd-blatt lw-hell', 'data-seite-nr': String(si + 1) }, [
          el('div', { class: 'lw-kfd-blattname', text: 'Seite ' + (si + 1) + (bogenAn && LW.bogenLage ? ' (' + LW.bogenLage(kopie, si) + ')' : '') }), zeile(kf.kopf, 'kopf'),
          el('div', { class: 'lw-kfd-koerper', 'aria-hidden': 'true' }), zeile(kf.fuss, 'fuss')
        ]));
      })(p);
    }

    /* Auswahl des Abschnitts (nur wenn es mehr als einen gibt) */
    var wahlEl = null, wahlZeile = null;
    if (mehrere) {
      wahlEl = el('select', { class: 'lw-auswahl', 'aria-label': 'Abschnitt', 'data-feld': 'abschnitt' }, wahl.map(function (nr) {
        var op = el('option', { value: String(nr), text: 'Abschnitt ' + (nr + 1) }); if (nr === cur) op.selected = true; return op;
      }));
      wahlEl.addEventListener('change', function () { speichere(); cur = +wahlEl.value; lade(); vorschau(); });
      wahlZeile = el('label', { class: 'lw-feld lw-kfd-abschnitt' }, [el('span', { text: 'Abschnitt' }), wahlEl]);
    }
    lade(); vorschau();

    var inhalt = el('div', { class: 'lw-kfd' }, [
      el('p', { class: 'lw-text-leise', text: 'Schreibe, was oben und unten auf jeder Seite stehen soll. Mit den Knöpfen setzt du Platzhalter ein: Sie werden auf jeder Seite durch den richtigen Wert ersetzt. Eine leere Zeile bleibt weg.' })
    ].concat(wahlZeile ? [wahlZeile] : [], [
      gKopf, gFuss,
      el('div', { class: 'lw-kfd-block' }, [el('h3', { text: 'Platzhalter einsetzen' }), platz, schnell]),
      el('div', { class: 'lw-kfd-block' }, [el('h3', { text: 'So sehen die ersten Seiten aus' }), vorBox])
    ]));
    var dlg = ui.dialog({ eingabe: true,
      titel: 'Kopf- und Fusszeile', breite: 640, klasse: 'lw-dialog--kopffuss', inhalt: inhalt,
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          speichere();
          var geaendert = {};
          wahl.forEach(function (nr) { ['kopf', 'fuss'].forEach(function (t) {
            if (JSON.stringify(JSON.parse(start)[nr][t]) !== JSON.stringify(state[nr][t])) geaendert[nr + t] = true;
          }); });
          LW.aendern('Kopf- und Fusszeile', function (d) {
            var l = LW.abschnitte && mehrere ? LW.abschnitte(d) : [];
            wahl.forEach(function (nr) {
              ['kopf', 'fuss'].forEach(function (t) {
                if (mehrere && !geaendert[nr + t]) return;
                var st = state[nr][t], z = zeileSpeichern(st.z);
                if (nr === 0) {
                  var f = TEILE[t].feld;
                  if (D.zeileLeer(z)) delete d[f];   // leere Zeile: Feld im Modell entfernen
                  else d[f] = z;
                } else {
                  var an = l[nr] && l[nr].imText ? l[nr].angaben : null;
                  if (!an) return;
                  if (st.verk) {   // erbt die Inhalte; «erste Seite anders» gilt nur hier (kopfErste / fussErste)
                    delete an[t];
                    var ez = zeileKopie(st.z);
                    if (ez.ersteAnders) an[t + 'Erste'] = { ersteAnders: true, erste: drei(ez.erste) }; else delete an[t + 'Erste'];
                  } else { an[t] = z; delete an[t + 'Erste']; }   // leere eigene Zeile bleibt als Objekt: «hier keine Zeile»
                }
              });
            });
          });
          return true;
        } }
      ]
    });
    // Fokus in die passende Gruppe. Nur wenn noch nichts getippt wurde: ein späterer Fokus-Sprung würde Getipptes ins falsche Feld lenken.
    if (teil !== 'kopf') setTimeout(function () { var i = felder[teil].links, a = document.activeElement; if (i && document.contains(i) && (!a || a === felder.kopf.links || a === document.body)) { i.focus(); i.select(); } }, 20);
    return dlg;
  }

  /* ---------- Befehl, Doppelklick, echt melden ---------- */
  LW.befehl('kopffuss.zeigen', { titel: 'Kopf- und Fusszeile', funktion: 'W22', aktiv: sperrGrund, ausfuehren: function (arg) { return dialog(arg); } });
  LW.funktionEcht('W22', 'kopffuss.zeigen');
  LW.an('kopffuss-doppelklick', function (d) {
    if (LW.zustand.modus !== 'bearbeiten') return;
    LW.fuehreAus('kopffuss.zeigen', d && d.teil);
  });

  /* ---------- Hinweise: Rand zu klein, Text abgeschnitten ---------- */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc && doc.art === 'dokument' && doc.seiten.length) {
      var erste = doc.seiten[0].id;
      var abl = LW.abschnitte ? LW.abschnitte(doc) : [];
      function gibt(feld, t) { return !D.zeileLeer(doc[feld]) || abl.some(function (a) { return a.angaben && a.angaben[t] && !D.zeileLeer(a.angaben[t]); }); }
      if (gibt('kopfzeile', 'kopf') && doc.raender.o < MIN_RAND) {
        liste.push({ id: 'kopf-rand', art: 'hinweis', text: 'Der obere Seitenrand ist zu klein für die Kopfzeile (' + doc.raender.o + ' mm). Mach ihn mindestens ' + MIN_RAND + ' mm gross oder lösche die Kopfzeile.', seitenId: erste });
      }
      if (gibt('fusszeile', 'fuss') && doc.raender.u < MIN_RAND) {
        liste.push({ id: 'fuss-rand', art: 'hinweis', text: 'Der untere Seitenrand ist zu klein für die Fusszeile (' + doc.raender.u + ' mm). Mach ihn mindestens ' + MIN_RAND + ' mm gross oder lösche die Fusszeile.', seitenId: erste });
      }
      doc.seiten.forEach(function (s, i) {
        var sEl = LW.editor.seiteEl(s.id); if (!sEl) return;
        var abgeschnitten = false;
        Array.prototype.forEach.call(sEl.querySelectorAll('.lw-kopfzeile > span, .lw-fusszeile > span'), function (sp) { if (sp.scrollWidth > sp.clientWidth + 1) abgeschnitten = true; });
        if (abgeschnitten) liste.push({ id: 'kf-lang-' + s.id, art: 'hinweis', text: 'Auf Seite ' + (i + 1) + ' ist ein Text in der Kopf- oder Fusszeile zu lang und wird abgeschnitten. Kürze ihn oder verteile ihn auf links, Mitte und rechts.', seitenId: s.id });
      });
    }
    LW.hinweise.melde('kopffuss', liste);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 400); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);
  LW.an('ansicht', plane);
  LW.an('modus', plane);

  LW.kopffuss = { dialog: dialog, hinweise: hinweise };
})();

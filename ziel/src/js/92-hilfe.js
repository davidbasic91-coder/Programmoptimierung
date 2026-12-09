/* == 92-hilfe.js: Grammatik prüfen, Synonyme, Übersetzen, freier Auftrag an Claude (Oberfläche). ==
   Fragt Claude nur über LW.hilfe.senden (82). Übernommen wird nur auf Klick, immer über LW.aendern (ein Rückgängig-Schritt). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el, H = LW.hilfe, A = H.auftraege;
  /* Echt-Meldung an das Band. Seit 26.11.2026 true: David hat die Probe im echten Artefakt geöffnet und «ALLES GRÜN» gemeldet (siehe BERICHT.md). */
  var ECHT_MELDEN = true;

  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    return H.grund() || true;
  }
  function kannAendern() { return LW.zustand.modus === 'bearbeiten' && !(LW.zustand.doc && LW.zustand.doc.nurLesen); }

  /* ---------- Text im Modell ---------- */
  /* Alle Textstücke (Absätze, Tabellenzellen) mit Text. nurBloecke: Liste von Block-IDs oder null für das ganze Dokument. */
  function einheiten(doc, nurBloecke) {
    var nur = null, out = [];
    if (nurBloecke) { nur = {}; nurBloecke.forEach(function (id) { nur[id] = true; }); }
    doc.seiten.forEach(function (s) {
      s.rahmen.forEach(function (r) {
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b) {
          if (nur && !nur[b.id]) return;
          if (b.typ === 'absatz') out.push({ seite: s.id, block: b.id, zelle: null, html: b.html, text: LW.textAus(b.html) });
          else if (b.typ === 'tabelle') (b.zeilen || []).forEach(function (z, ri) {
            z.forEach(function (c, ci) { if (c && !c.weg) out.push({ seite: s.id, block: b.id, zelle: [ri, ci], html: c.html, text: LW.textAus(c.html) }); });
          });
        });
      });
    });
    return out.filter(function (u) { return u.text.trim().length > 0; });
  }
  /* Dieselbe Stelle im Dokument wiederfinden -> { ref (Absatz oder Zelle), block, rahmen, index } oder null */
  function finde(doc, u) {
    var treffer = null;
    doc.seiten.forEach(function (s) {
      s.rahmen.forEach(function (r) {
        if (r.typ !== 'text') return;
        (r.bloecke || []).forEach(function (b, i) {
          if (b.id !== u.block) return;
          if (!u.zelle && b.typ === 'absatz') treffer = { ref: b, block: b, rahmen: r, index: i };
          else if (u.zelle && b.typ === 'tabelle') {
            var c = b.zeilen && b.zeilen[u.zelle[0]] && b.zeilen[u.zelle[0]][u.zelle[1]];
            if (c && !c.weg) treffer = { ref: c, block: b, rahmen: r, index: i };
          }
        });
      });
    });
    return treffer;
  }
  var BLATT = { acceptNode: function (n) { return n.nodeType === 3 || n.nodeName === 'BR' ? 1 : 3; } };
  /* Ersetzt die Zeichen s bis e (gezählt wie LW.textAus: Text plus ein Zeichen je Zeilenumbruch); die Formatierung rundherum bleibt. */
  function ersetzeImHtml(html, s, e, neu) {
    var t = document.createElement('template');
    t.innerHTML = html;
    var w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), blaetter = [], n;
    while ((n = w.nextNode())) blaetter.push(n);
    /* Der neue Text kommt in den Textknoten mit dem grössten Anteil an der Stelle. So bleibt eine Hülle (Kommentar-Marke, Fett) stehen,
       auch wenn die Stelle über ihre Grenze reicht. Ohne Textknoten in der Stelle ersetzt der neue Text das erste Blatt. */
    var pos = 0, ziel = null, meist = 0;
    blaetter.forEach(function (b) {
      var len = b.nodeType === 3 ? b.nodeValue.length : 1, a = pos, z = pos + len;
      pos = z;
      var teil = Math.min(e, z) - Math.max(s, a);
      if (b.nodeType === 3 && teil > meist) { meist = teil; ziel = b; }
    });
    pos = 0; var erst = true;
    blaetter.forEach(function (b) {
      var len = b.nodeType === 3 ? b.nodeValue.length : 1, a = pos, z = pos + len;
      pos = z;
      if (z <= s || a >= e) return;
      if (b.nodeType === 3) {
        var v = b.nodeValue, hier = ziel ? b === ziel : erst;
        b.nodeValue = v.slice(0, Math.max(s - a, 0)) + (hier ? neu : '') + v.slice(Math.min(e - a, len));
        erst = false;
      } else if (erst && !ziel) { b.parentNode.replaceChild(document.createTextNode(neu), b); erst = false; }
      else b.parentNode.removeChild(b);
    });
    return LW.saeubern(t.innerHTML);   // räumt leer gewordene Auszeichnungen weg
  }
  if (LW.hilfe) LW.hilfe._ersetzeImHtml = ersetzeImHtml;   // nur für Tests
  function gesamtText(us) { return us.map(function (u) { return A.glatt(u.text); }).join('\n'); }
  function still() { /* Abbruch und Fehler hat der Sende-Dialog schon gezeigt */ }
  /* Vor jeder Übernahme prüfen, ob die Stelle noch stimmt. Gibt true zurück oder meldet den Grund (dann wird nichts geändert). */
  function nochDa(pruefung) {
    var grundText = null;
    try { pruefung(LW.zustand.doc); } catch (e) { grundText = e && e.message ? e.message : String(e); }
    if (grundText) { ui.toast(grundText, 'hinweis'); return false; }
    return true;
  }
  var IRRTUM = 'Das sind Vorschläge von Claude. Claude kann sich irren: Prüfe jeden Vorschlag, bevor du ihn übernimmst. Mit Rückgängig nimmst du eine Übernahme zurück.';

  /* ================= Grammatik ================= */
  function grammatikUebernehmen(v, u) {
    function tu(doc, nurPruefen) {
      var f = finde(doc, u);
      if (!f) throw new Error('Diese Stelle gibt es nicht mehr.');
      var i = A.glatt(LW.textAus(f.ref.html)).indexOf(v.falsch);
      if (i < 0) throw new Error('Der Text hat sich inzwischen geändert. Prüfe noch einmal.');
      if (!nurPruefen) f.ref.html = ersetzeImHtml(f.ref.html, i, i + v.falsch.length, v.richtig);
    }
    E.syncAusDom();
    if (!nochDa(function (doc) { tu(doc, true); })) return false;
    return LW.aendern('Grammatik: «' + v.falsch + '» ersetzen', function (doc) { tu(doc, false); }, { seiten: [u.seite] });
  }
  function zeigeGrammatik(erg, us) {
    var liste = erg.vorschlaege.slice();
    var halter = el('div', { class: 'lw-hilfe-liste', 'data-hilfe': 'grammatik-liste' });
    function zeichne() {
      halter.textContent = '';
      if (!liste.length) { halter.appendChild(el('p', { text: 'Alle Vorschläge sind erledigt.' })); return; }
      liste.forEach(function (v) {
        var u = us[v.u], text = A.glatt(u.text);
        var davor = text.slice(Math.max(0, v.start - 30), v.start), danach = text.slice(v.start + v.falsch.length, v.start + v.falsch.length + 30);
        var zeile = el('div', { class: 'lw-hilfe-zeile', 'data-hilfe': 'vorschlag', 'data-falsch': v.falsch, 'data-richtig': v.richtig }, [
          el('div', { class: 'lw-hilfe-inhalt' }, [
            el('div', {}, [(v.start > 30 ? '…' : '') + davor, el('s', { text: v.falsch }), ' ', el('ins', { text: v.richtig || '(löschen)' }), danach + (v.start + v.falsch.length + 30 < text.length ? '…' : '')]),
            v.grund ? el('div', { class: 'lw-text-leise', text: v.grund }) : null,
            v.mehrfach ? el('div', { class: 'lw-text-leise', text: 'Diese Stelle kommt im Absatz mehrmals vor. Ersetzt wird die erste.' }) : null
          ]),
          el('div', { class: 'lw-hilfe-knoepfe' }, [
            ui.knopf('Übernehmen', 'klein', function () {
              if (!kannAendern()) { ui.toast('Übernehmen geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
              if (grammatikUebernehmen(v, u)) {
                u.text = LW.textAus(finde(LW.zustand.doc, u).ref.html);
                liste = liste.filter(function (x) { return x !== v; });
                liste.forEach(function (x) { if (x.u === v.u) { var i = A.glatt(u.text).indexOf(x.falsch); if (i >= 0) x.start = i; } });
                zeichne();
              }
            }),
            ui.knopf('Verwerfen', 'klein', function () { liste = liste.filter(function (x) { return x !== v; }); zeichne(); })
          ])
        ]);
        halter.appendChild(zeile);
      });
    }
    zeichne();
    ui.dialog({ titel: 'Grammatik: ' + liste.length + (liste.length === 1 ? ' Vorschlag' : ' Vorschläge'), breite: 720,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { class: 'lw-text-leise', text: IRRTUM }),
        erg.verworfen ? el('p', { class: 'lw-text-leise', 'data-hilfe': 'verworfen', text: erg.verworfen + (erg.verworfen === 1 ? ' Vorschlag passte' : ' Vorschläge passten') + ' nicht zum Text und wurde' + (erg.verworfen === 1 ? '' : 'n') + ' weggelassen.' }) : null,
        halter]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
  }
  LW.befehl('hilfe.grammatik', {
    titel: 'Grammatik prüfen (mit Claude)', funktion: 'W3',
    aktiv: grund,
    ausfuehren: function () {
      E.syncAusDom();
      var a = E.auswahl(), markiert = !!(a.text || '').trim();
      var us = einheiten(LW.zustand.doc, markiert ? a.blockIds : null);
      if (!us.length) { ui.toast('Kein Text zum Prüfen.', 'hinweis'); return false; }
      H.senden({ titel: 'Grammatik prüfen' + (markiert ? ' (markierte Absätze)' : ' (ganzes Dokument)'), wozu: 'die Grammatik prüft',
        text: gesamtText(us), auftrag: A.grammatik.baue(us), json: true, schweiz: false }).then(function (r) {
        var erg = A.grammatik.lies(r.daten, us);
        if (!erg) { ui.toast('Die Antwort von Claude war nicht lesbar. Versuch es noch einmal.', 'fehler'); return; }
        if (!erg.vorschlaege.length) {
          ui.toast(erg.verworfen ? 'Kein brauchbarer Vorschlag: ' + erg.verworfen + ' passte' + (erg.verworfen === 1 ? '' : 'n') + ' nicht zum Text.' : 'Claude hat keine Fehler gefunden. Das ist keine Garantie.', erg.verworfen ? 'hinweis' : 'ok');
          return;
        }
        zeigeGrammatik(erg, us);
      }, still);
      return true;
    }
  });

  /* ================= Synonyme ================= */
  /* Zeichen vom Anfang von wurzel bis (knoten, off), gezählt wie LW.textAus */
  function versatz(wurzel, knoten, off) {
    var r = document.createRange();
    r.selectNodeContents(wurzel); r.setEnd(knoten, off);
    var w = document.createTreeWalker(r.cloneContents(), NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, BLATT), n = 0, k;
    while ((k = w.nextNode())) n += k.nodeType === 3 ? k.nodeValue.length : 1;
    return n;
  }
  /* Wort an der Schreibmarke oder in der Markierung -> { u, start, ende, wort, satz } oder ein Satz mit dem Grund */
  function wortStelle() {
    var a = E.auswahl(), r = a.range;
    if (!r || !a.rahmenId) return 'Setze die Schreibmarke in ein Wort oder markiere ein Wort.';
    var k = r.startContainer.nodeType === 3 ? r.startContainer.parentNode : r.startContainer;
    var bEl = k.closest ? k.closest('[data-block]') : null;
    if (!bEl) return 'Setze die Schreibmarke in ein Wort oder markiere ein Wort.';
    var wurzel = bEl, zelle = null;
    if (bEl.tagName === 'TABLE') {
      var c = k.closest('td,th');
      if (!c) return 'Setze die Schreibmarke in ein Wort oder markiere ein Wort.';
      var b = LW.block(bEl.getAttribute('data-block')), ri = c.parentNode.rowIndex, sichtbar = -1, ci = -1;
      ((b && b.block.zeilen && b.block.zeilen[ri]) || []).forEach(function (z, i) { if (z && !z.weg) { sichtbar += 1; if (sichtbar === c.cellIndex) ci = i; } });
      if (ci < 0) return 'Diese Zelle wurde nicht gefunden.';
      wurzel = c; zelle = [ri, ci];
    } else if (bEl.tagName !== 'P') return 'Hier steht kein Text.';
    if (!wurzel.contains(r.endContainer)) return 'Markiere nur ein Wort (höchstens drei Wörter) in einem Absatz.';
    var u = { seite: a.seitenId, block: bEl.getAttribute('data-block'), zelle: zelle };
    var f = finde(LW.zustand.doc, u);
    if (!f) return 'Diese Stelle wurde nicht gefunden.';
    var text = A.glatt(LW.textAus(f.ref.html));
    var s = versatz(wurzel, r.startContainer, r.startOffset), e = r.collapsed ? s : versatz(wurzel, r.endContainer, r.endOffset);
    if (r.collapsed) {
      while (s > 0 && /[\p{L}\-]/u.test(text[s - 1])) s--;
      while (e < text.length && /[\p{L}\-]/u.test(text[e])) e++;
    }
    while (s < e && /[^\p{L}]/u.test(text[s])) s++;
    while (e > s && /[^\p{L}]/u.test(text[e - 1])) e--;
    var wort = text.slice(s, e);
    if (!wort) return 'Setze die Schreibmarke in ein Wort oder markiere ein Wort.';
    if (wort.length > 60 || wort.split(/\s+/).length > 3 || /\n/.test(wort)) return 'Markiere nur ein Wort (höchstens drei Wörter).';
    var sa = s, se = e;
    while (sa > 0 && !/[.!?…\n]/.test(text[sa - 1])) sa--;
    while (se < text.length && !/[.!?…\n]/.test(text[se])) se++;
    if (se < text.length) se++;
    var satz = text.slice(sa, se).trim();
    if (satz.length > 400) satz = text.slice(Math.max(0, s - 150), Math.min(text.length, e + 150)).trim();
    return { u: u, start: s, ende: e, wort: wort, satz: satz };
  }
  function synonymUebernehmen(st, neu) {
    function tu(doc, nurPruefen) {
      var f = finde(doc, st.u);
      if (!f) throw new Error('Diese Stelle gibt es nicht mehr.');
      var text = A.glatt(LW.textAus(f.ref.html)), s = st.start;
      if (text.slice(s, st.ende) !== st.wort) {
        s = text.indexOf(st.wort);
        if (s < 0 || text.indexOf(st.wort, s + 1) >= 0) throw new Error('Der Text hat sich inzwischen geändert. Frag noch einmal.');
      }
      if (!nurPruefen) f.ref.html = ersetzeImHtml(f.ref.html, s, s + st.wort.length, neu);
    }
    E.syncAusDom();
    if (!nochDa(function (doc) { tu(doc, true); })) return false;
    return LW.aendern('Synonym: «' + st.wort + '» durch «' + neu + '» ersetzen', function (doc) { tu(doc, false); }, { seiten: [st.u.seite] });
  }
  LW.befehl('hilfe.synonyme', {
    titel: 'Synonyme suchen (mit Claude)', funktion: 'W6',
    aktiv: grund,
    ausfuehren: function () {
      E.syncAusDom();
      var st = wortStelle();
      if (typeof st === 'string') { ui.toast(st, 'hinweis'); return false; }
      H.senden({ titel: 'Synonyme für «' + st.wort + '»', wozu: 'Synonyme für das Wort «' + st.wort + '» vorschlägt',
        text: st.satz, auftrag: A.synonyme.baue(st.wort, st.satz), json: true, stufe: 'schnell' }).then(function (r) {
        var liste = A.synonyme.lies(r.daten, st.wort);
        if (!liste) { ui.toast('Die Antwort von Claude war nicht lesbar. Versuch es noch einmal.', 'fehler'); return; }
        if (!liste.length) { ui.toast('Claude kennt kein passendes Synonym für «' + st.wort + '».', 'hinweis'); return; }
        var dlg = ui.dialog({ titel: 'Synonyme für «' + st.wort + '»', breite: 520,
          inhalt: el('div', { class: 'lw-feldgruppe' }, [
            el('p', { class: 'lw-text-leise', text: IRRTUM }),
            el('div', { class: 'lw-hilfe-liste', 'data-hilfe': 'synonym-liste' }, liste.map(function (s) {
              return el('div', { class: 'lw-hilfe-zeile', 'data-hilfe': 'synonym', 'data-wort': s.wort }, [
                el('div', { class: 'lw-hilfe-inhalt' }, [el('strong', { text: s.wort }), s.hinweis ? el('span', { class: 'lw-text-leise', text: s.hinweis }) : null]),
                el('div', { class: 'lw-hilfe-knoepfe' }, [ui.knopf('Übernehmen', 'klein', function () {
                  if (!kannAendern()) { ui.toast('Übernehmen geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
                  if (synonymUebernehmen(st, s.wort)) dlg.schliessen();
                })])
              ]);
            }))]),
          knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      }, still);
      return true;
    }
  });

  /* ================= Übersetzen ================= */
  var KEY_SPRACHE = 'lw-hilfe-sprache';
  function uebersetzungSetzen(doc, u, z, nurPruefen) {
    var f = finde(doc, u);
    if (!f) throw new Error('Eine Stelle gibt es nicht mehr.');
    if (LW.textAus(f.ref.html) !== u.text) throw new Error('Der Text hat sich inzwischen geändert. Übersetze noch einmal.');
    if (!nurPruefen) f.ref.html = z.html;
    return f;
  }
  function alleNochDa(us, zs) { E.syncAusDom(); return nochDa(function (doc) { zs.forEach(function (z) { uebersetzungSetzen(doc, us[z.u], z, true); }); }); }
  function zeigeUebersetzung(erg, us, sprache) {
    var liste = erg.zeilen.slice();
    var halter = el('div', { class: 'lw-hilfe-liste', 'data-hilfe': 'uebersetzung-liste' });
    function weg(z) { liste = liste.filter(function (x) { return x !== z; }); }
    function zeichne() {
      halter.textContent = '';
      if (!liste.length) { halter.appendChild(el('p', { text: 'Alle Absätze sind erledigt.' })); return; }
      liste.forEach(function (z) {
        var u = us[z.u];
        halter.appendChild(el('div', { class: 'lw-hilfe-zeile', 'data-hilfe': 'uebersetzung' }, [
          el('div', { class: 'lw-hilfe-inhalt' }, [
            el('div', { class: 'lw-hilfe-paar' }, [el('div', { class: 'lw-text-leise', text: u.text }), el('div', { 'data-hilfe': 'uebersetzt', text: z.text })]),
            z.ohneFormat ? el('div', { class: 'lw-text-leise', text: 'Hinweis: Fett, Kursiv und andere Auszeichnungen dieses Absatzes gehen beim Ersetzen verloren.' }) : null
          ]),
          el('div', { class: 'lw-hilfe-knoepfe' }, [ui.knopf('Ersetzen', 'klein', function () {
            if (!kannAendern()) { ui.toast('Ersetzen geht nur im Modus «Bearbeiten».', 'hinweis'); return; }
            if (alleNochDa(us, [z]) && LW.aendern('Übersetzung (' + sprache.name + ') einsetzen', function (doc) { uebersetzungSetzen(doc, u, z); }, { seiten: [u.seite] })) { weg(z); zeichne(); }
          })])
        ]));
      });
    }
    zeichne();
    function seitenVon(zs) { var m = {}; zs.forEach(function (z) { m[us[z.u].seite] = 1; }); return Object.keys(m); }
    var dlg = ui.dialog({ titel: 'Übersetzung: ' + sprache.name, breite: 820,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { class: 'lw-text-leise', text: 'Links steht dein Text, rechts die Übersetzung von Claude. Claude kann sich irren: Lies die Übersetzung, bevor du sie weitergibst. Mit Rückgängig nimmst du eine Übernahme zurück.' }),
        erg.fehlend ? el('p', { class: 'lw-fehlertext', 'data-hilfe': 'fehlend', text: erg.fehlend + (erg.fehlend === 1 ? ' Absatz kam' : ' Absätze kamen') + ' ohne Übersetzung zurück und fehl' + (erg.fehlend === 1 ? 't' : 'en') + ' in der Liste.' }) : null,
        halter]),
      knoepfe: [
        { text: 'Schliessen', art: 'ghost' },
        { text: 'Alle darunter einfügen', art: 'ghost', id: 'darunter', aktion: function () {
          if (!kannAendern()) { ui.toast('Das geht nur im Modus «Bearbeiten».', 'hinweis'); return false; }
          var abs = liste.filter(function (z) { return !us[z.u].zelle; }), zellen = liste.length - abs.length;
          if (!abs.length) { ui.toast('In Tabellen geht nur «Ersetzen».', 'hinweis'); return false; }
          if (!alleNochDa(us, abs)) return false;
          var ok = LW.aendern('Übersetzung (' + sprache.name + ') darunter einfügen', function (doc) {
            abs.forEach(function (z) {
              var f = uebersetzungSetzen(doc, us[z.u], z, true);
              var nb = LW.neuerBlock(f.block.vorlage, z.html);
              nb.liste = f.block.liste ? JSON.parse(JSON.stringify(f.block.liste)) : null;
              nb.ausrichtung = f.block.ausrichtung || null;
              if (f.block.zeilenhoehe) nb.zeilenhoehe = f.block.zeilenhoehe;
              var rb = f.rahmen.bloecke.slice(); rb.splice(f.index + 1, 0, nb); f.rahmen.bloecke = rb;   // Story-sicher
            });
          }, { seiten: seitenVon(abs) });
          if (!ok) return false;
          if (zellen) ui.toast(zellen + (zellen === 1 ? ' Tabellenzelle wurde' : ' Tabellenzellen wurden') + ' ausgelassen. Dort geht nur «Ersetzen».', 'hinweis');
          abs.forEach(weg);
          if (liste.length) { zeichne(); return false; }
        } },
        { text: 'Alle ersetzen', art: 'haupt', id: 'alle', aktion: function () {
          if (!kannAendern()) { ui.toast('Das geht nur im Modus «Bearbeiten».', 'hinweis'); return false; }
          if (!liste.length) return;
          if (!alleNochDa(us, liste)) return false;
          var ok = LW.aendern('Übersetzung (' + sprache.name + ') einsetzen', function (doc) { liste.forEach(function (z) { uebersetzungSetzen(doc, us[z.u], z); }); }, { seiten: seitenVon(liste) });
          if (!ok) return false;
        } }
      ] });
    return dlg;
  }
  LW.befehl('hilfe.uebersetzen', {
    titel: 'Übersetzen (mit Claude)', funktion: 'W10',
    aktiv: grund,
    ausfuehren: function () {
      E.syncAusDom();
      var a = E.auswahl(), markiert = !!(a.text || '').trim();
      var us = einheiten(LW.zustand.doc, markiert ? a.blockIds : null);
      if (!us.length) { ui.toast('Kein Text zum Übersetzen.', 'hinweis'); return false; }
      var zuletzt = 'en';
      try { zuletzt = localStorage.getItem(KEY_SPRACHE) || 'en'; } catch (e) { /* egal */ }
      var wahl = el('select', { class: 'lw-auswahl', 'data-hilfe': 'sprache', 'aria-label': 'Zielsprache' },
        A.SPRACHEN.map(function (s) { var o = el('option', { value: s.id, text: s.name }); if (s.id === zuletzt) o.selected = true; return o; }));
      ui.dialog({ titel: 'Übersetzen', breite: 440,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('label', { class: 'lw-feld' }, [el('span', { text: 'In welche Sprache?' }), wahl]),
          el('p', { class: 'lw-text-leise', text: (markiert ? 'Übersetzt werden die markierten Absätze: ' : 'Übersetzt wird das ganze Dokument: ') + us.length + (us.length === 1 ? ' Textstück.' : ' Textstücke.') + ' Im nächsten Schritt siehst du den Text, bevor er an Claude geht.' })]),
        knoepfe: [
          { text: 'Abbrechen', art: 'ghost' },
          { text: 'Weiter', art: 'haupt', id: 'weiter', aktion: function () {
            var sprache = A.SPRACHEN.filter(function (s) { return s.id === wahl.value; })[0];
            try { localStorage.setItem(KEY_SPRACHE, sprache.id); } catch (e) { /* egal */ }
            setTimeout(function () {
              H.senden({ titel: 'Übersetzen: ' + sprache.name, wozu: 'den Text übersetzt (' + sprache.name + ')',
                text: us.map(function (u) { return A.uebersetzen.quelle(u); }).join('\n'), auftrag: A.uebersetzen.baue(us, sprache), json: true, schweiz: false }).then(function (r) {
                var erg = A.uebersetzen.lies(r.daten, us, sprache);
                if (!erg || !erg.zeilen.length) { ui.toast('Die Antwort von Claude war nicht brauchbar. Versuch es noch einmal.', 'fehler'); return; }
                zeigeUebersetzung(erg, us, sprache);
              }, still);
            }, 0);
          } }
        ] });
      return true;
    }
  });

  /* ================= Kontext für Claude (A11) =================
     «Kontext für Claude kopieren» legt den geordneten Text in die Zwischenablage; «Änderungen von Claude prüfen» nimmt die eingefügte Antwort
     (JSON-Liste) und zeigt jede Änderung einzeln zum Übernehmen oder Verwerfen. Hier geht nichts an einen Server. Die Logik steht in 90-hilfe-adapter.js (H.kontext). */
  var K = H.kontext;
  if (K) K.ersetzer = ersetzeImHtml;
  function grundKontext() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Im Modus «Lernende» gibt es keine Claude-Hilfen.';
    return true;
  }
  function grundVorschlaege() {
    var g = grundKontext();
    if (g !== true) return g;
    return K.sperre() || true;
  }
  /* Rückfall ohne Zwischenablage: Dialog mit markiertem Textfeld */
  function zeigeKontextText(text) {
    var feld = el('textarea', { class: 'lw-eingabe', rows: '12', readonly: 'readonly', 'aria-label': 'Kontext für Claude', 'data-hilfe': 'kontext-text' });
    feld.value = text;
    ui.dialog({ titel: 'Kontext für Claude', breite: 640,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { text: 'Das Kopieren ging nicht von selbst. Der Text ist markiert: Kopiere ihn mit Strg+C (Mac: ⌘C) und füge ihn bei Claude ein.' }),
        feld]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    feld.focus(); feld.select();
  }
  /* Markierung für den Kontext: { text, blockIds, teile: [{ id, html }] }. teile = das markierte Stück je Block als HTML (aus der Range,
     auf den Block beschnitten). Hier wird nichts gefiltert: K.baue/K.anfrage bilden daraus die Auswahl in der Sicht «Lernende» (90-hilfe-adapter.js). */
  function auswahlFuerClaude() {
    var a = { text: '', blockIds: [], teile: [] };
    try {
      var w = E.auswahl(), r = w.range;
      a.text = w.text || ''; a.blockIds = (w.blockIds || []).slice();
      if (r && !r.collapsed && w.rahmenEl) Array.prototype.forEach.call(w.rahmenEl.children, function (bEl) {
        var id = bEl.getAttribute('data-block');
        if (!id || a.blockIds.indexOf(id) < 0) return;
        var rb = document.createRange(); rb.selectNodeContents(bEl);
        if (r.compareBoundaryPoints(Range.START_TO_START, rb) > 0) rb.setStart(r.startContainer, r.startOffset);
        if (r.compareBoundaryPoints(Range.END_TO_END, rb) < 0) rb.setEnd(r.endContainer, r.endOffset);
        var h = document.createElement('div'); h.appendChild(rb.cloneContents());
        a.teile.push({ id: id, html: h.innerHTML });
      });
    } catch (e) { /* ohne Auswahl */ }
    return a;
  }
  LW.befehl('hilfe.kontext', {
    titel: 'Kontext für Claude kopieren',
    aktiv: grundKontext,
    ausfuehren: function () {
      E.syncAusDom();
      var text = K.baue(LW.zustand.doc, { auswahl: auswahlFuerClaude() });
      var fertig = function () { ui.toast('Der Kontext ist kopiert. Füge ihn bei Claude ein. Entferne vorher Namen und Angaben von Lernenden.', 'ok'); };
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(fertig, function () { zeigeKontextText(text); });
      } else zeigeKontextText(text);
      return true;
    }
  });

  function zeigeVorschlaege(erg) {
    var gesamt = erg.aenderungen.length;
    var liste = erg.aenderungen.map(function (a, i) { return { a: a, nr: i + 1 }; });
    var halter = el('div', { class: 'lw-hilfe-liste', role: 'list', 'data-hilfe': 'vorschlag-liste' });
    var aktuell = 0;   // Zeile mit dem Fokus (Pfeiltasten)
    function name(p) { return 'Änderung ' + p.nr + ' von ' + gesamt; }
    /* Kasten (U4): welches Feld sich ändert */
    function feldName(a) {
      if (!a.feld) return '';
      if (a.feld === 'loesung') return 'Kasten, neue Lösung';
      if (a.feld === 'titel') return 'Kasten, Titel';
      if (a.feld === 'text') return 'Kasten, Text';
      return 'Kasten, Eintrag ' + a.feld.slice(8);
    }
    function zeilen() { return Array.prototype.slice.call(halter.querySelectorAll('[data-hilfe="aenderung"]')); }
    function geheZu(i) {
      var z = zeilen(); if (!z.length) return;
      aktuell = Math.max(0, Math.min(i, z.length - 1));
      z.forEach(function (x, k) { x.setAttribute('tabindex', k === aktuell ? '0' : '-1'); });
      z[aktuell].focus();
    }
    function weg(p, i) { liste = liste.filter(function (x) { return x !== p; }); zeichne(); geheZu(i); }
    function uebernehmen(p, i) {
      var r = K.uebernehmen(p.a);
      if (!r.ok) { p.problem = r.meldung; ui.toast(r.meldung, 'hinweis'); zeichne(); geheZu(i); return; }
      weg(p, i);
    }
    function zeichne() {
      halter.textContent = '';
      if (!liste.length) { halter.appendChild(el('p', { 'data-hilfe': 'fertig', text: 'Alle Änderungen sind erledigt.' })); return; }
      var doc = LW.zustand.doc;
      liste.forEach(function (p, i) {
        var problem = p.problem || (doc ? K.pruefe(doc, p.a) : 'Öffne zuerst ein Dokument.');
        var n = name(p);
        var zeile = el('div', { class: 'lw-hilfe-zeile', role: 'listitem', tabindex: i === aktuell ? '0' : '-1', 'data-hilfe': 'aenderung', 'data-block': p.a.block,
          'aria-label': n + (p.a.feld ? ' (' + feldName(p.a) + ')' : '') + ': ' + (p.a.feld === 'loesung' ? 'Lösung «' + p.a.neu + '» einfügen' : '«' + p.a.alt + '» durch «' + p.a.neu + '» ersetzen') }, [
          el('div', { class: 'lw-hilfe-inhalt' }, [
            el('strong', { text: n }),
            p.a.feld ? el('span', { class: 'lw-text-leise', 'data-hilfe': 'feld', text: feldName(p.a) }) : null,
            el('div', {}, [p.a.alt ? el('s', { text: p.a.alt }) : null, p.a.alt ? ' ' : null, el('ins', { text: p.a.neu || '(löschen)' })]),
            problem ? el('div', { class: 'lw-fehlertext', 'data-hilfe': 'problem', text: problem }) : null
          ]),
          el('div', { class: 'lw-hilfe-knoepfe' }, [
            el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', 'aria-label': n + ' übernehmen', 'data-hilfe': 'uebernehmen', on: { click: function () { uebernehmen(p, i); } } }, ['Übernehmen']),
            el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', 'aria-label': n + ' verwerfen', 'data-hilfe': 'verwerfen', on: { click: function () { weg(p, i); } } }, ['Verwerfen'])
          ])
        ]);
        zeile.addEventListener('keydown', function (e) {
          if (e.target !== zeile) return;   // in den Knöpfen gilt ihr eigenes Verhalten
          if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); geheZu(i + 1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); geheZu(i - 1); }
          else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); uebernehmen(p, i); }
          else if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); weg(p, i); }
        });
        halter.appendChild(zeile);
      });
    }
    zeichne();
    var dlg = ui.dialog({ titel: 'Änderungen von Claude: ' + gesamt + (gesamt === 1 ? ' Vorschlag' : ' Vorschläge'), breite: 720,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { class: 'lw-text-leise', text: IRRTUM }),
        el('p', { class: 'lw-text-leise', text: 'Mit den Pfeiltasten wechselst du die Zeile. Enter übernimmt die Änderung, Entf verwirft sie. Jede Übernahme ist ein eigener Rückgängig-Schritt.' }),
        erg.verworfen ? el('p', { class: 'lw-text-leise', 'data-hilfe': 'verworfen', text: erg.verworfen + (erg.verworfen === 1 ? ' Eintrag war' : ' Einträge waren') + ' nicht lesbar und wurde' + (erg.verworfen === 1 ? '' : 'n') + ' weggelassen.' }) : null,
        halter]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    geheZu(0);
    return dlg;
  }
  LW.befehl('hilfe.vorschlaege', {
    titel: 'Änderungen von Claude prüfen',
    aktiv: grundVorschlaege,
    ausfuehren: function () {
      var feld = el('textarea', { class: 'lw-eingabe', rows: '10', 'aria-label': 'Antwort von Claude', 'data-hilfe': 'antwort', placeholder: '[{"block":"b_xxx","alt":"…","neu":"…"}]' });
      var status = el('p', { class: 'lw-text-leise', role: 'status', 'aria-live': 'polite', 'data-hilfe': 'status' });
      ui.dialog({ titel: 'Änderungen von Claude prüfen', breite: 640, eingabe: true,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { text: 'Füge hier die Antwort von Claude ein: eine Liste mit Änderungen. Du siehst danach jede Änderung einzeln und entscheidest selbst. Es geht nichts an Claude.' }),
          feld, status]),
        knoepfe: [
          { text: 'Abbrechen', art: 'ghost' },
          { text: 'Prüfen', art: 'haupt', id: 'pruefen', aktion: function () {
            var erg = K.lies(feld.value);
            status.className = 'lw-fehlertext';
            if (!erg) { status.textContent = 'Das war keine Liste mit Änderungen. Bitte Claude, nur die JSON-Liste zu schreiben, und füge sie noch einmal ein.'; return false; }
            if (!erg.aenderungen.length) { status.textContent = 'Die Liste enthält keine brauchbare Änderung.'; return false; }
            setTimeout(function () { zeigeVorschlaege(erg); }, 0);
          } }
        ] });
      return true;
    }
  });

  /* ================= Freier Auftrag (U4, Frage 7 Variante A) =================
     Derselbe geprüfte Weg wie «von Hand»: K.anfrage (Standard «Lernende») -> H.senden (zeigt den Text, erst der Klick sendet)
     -> K.lies -> zeigeVorschlaege (jede Änderung einzeln, je Übernahme ein Rückgängig-Schritt). */
  var entwurf = '', handOffen = false;   // Feld und Abschnitt «Von Hand» überstehen das Neuzeichnen des Reiters
  /* Markierung für den freien Auftrag auf dem Mausweg (Korrektur 2, Entscheid des Auftraggebers): Ein Mausklick ausserhalb des Bands lässt den
     Editor die gemerkte Markierung vergessen (10-editor.js, mousedown), schon der Klick ins Feld «Auftrag an Claude». pointerdown kommt vor
     mousedown: Beim Druck in den Auftragsteil (Feld, Vorlage, Knopf) wird die Markierung darum hier festgehalten, solange es sie noch gibt
     (eine leere überschreibt eine gemerkte nicht). Sie verfällt bei einem Druck ins Dokument, bei einer neuen Auswahl im Dokument (auch mit
     der Tastatur) und beim Laden eines Dokuments. Sie läuft wie jede Auswahl durch K.anfrage, also durch die Sicht «Lernende». */
  var auswahlGemerkt = null;
  function imDokument(n) { var s = document.getElementById('lw-seiten'); return !!(s && n && s.contains(n.nodeType === 1 ? n : n.parentNode)); }
  window.addEventListener('pointerdown', function (e) {
    var z = e.target && e.target.closest ? e.target : null;
    if (z && z.closest('.lw-hilfe-p-auftrag')) {
      var a = auswahlFuerClaude();
      if (String(a.text || '').trim()) auswahlGemerkt = a;
    } else if (z && imDokument(z)) auswahlGemerkt = null;
  }, true);
  document.addEventListener('selectionchange', function () {
    if (!auswahlGemerkt) return;
    var sel = window.getSelection();
    if (sel && sel.rangeCount && imDokument(sel.getRangeAt(0).startContainer)) auswahlGemerkt = null;
  });
  LW.an('doc-geladen', function () { auswahlGemerkt = null; });
  function grundAuftrag() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    return H.grund();
  }
  function sendeAuftrag(text) {
    var g = grundAuftrag();
    if (g) { ui.toast(g, 'hinweis'); return; }
    text = String(text == null ? '' : text).trim();
    if (!text) { ui.toast('Schreib zuerst in das Feld «Auftrag an Claude», was Claude tun soll.', 'hinweis'); return; }
    E.syncAusDom();
    var jetzt = auswahlFuerClaude();
    var anf = K.anfrage(LW.zustand.doc, { auswahl: String(jetzt.text || '').trim() || !auswahlGemerkt ? jetzt : auswahlGemerkt, aufgabe: text });
    H.senden({ titel: 'Auftrag an Claude', wozu: 'deinen Auftrag ausführt und Änderungen vorschlägt', text: anf.text, auftrag: anf.ganz, json: true }).then(function (r) {
      var erg = K.lies(r.text);
      if (!erg) { ui.toast('Die Antwort von Claude war keine Liste mit Änderungen. Das Dokument ist unverändert. Versuch es noch einmal oder schreib den Auftrag genauer.', 'hinweis'); return; }
      if (!erg.aenderungen.length) { ui.toast('Claude hat keine Änderung vorgeschlagen. Das Dokument ist unverändert.', 'hinweis'); return; }
      zeigeVorschlaege(erg);
    }, still);
  }

  /* ================= Fenster «Claude-Hilfen» =================
     Vordergrundfenster mit den drei Hilfen als Kacheln. Ein Klick startet denselben Befehl wie der Bandknopf (LW.fuehreAus),
     mit denselben Bedingungen und Sperren. Hier geht nichts an Claude: Das tut erst der Sende-Dialog der gewählten Hilfe. */
  if (LW.glas && LW.glas.symbol) {
    LW.glas.symbol('hilfe-grammatik', '<path d="M2.5 4h8M2.5 7.5h5M2.5 11h3.5M8.5 11.2l2 2 3.5-4.2"/>');
    LW.glas.symbol('hilfe-synonyme', '<path d="M2.5 5.5h9.5M9.5 3l2.5 2.5L9.5 8M13.5 10.5H4M6.5 8L4 10.5 6.5 13"/>');
    LW.glas.symbol('hilfe-uebersetzen', '<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c-2 1.6-2 9.4 0 11M8 2.5c2 1.6 2 9.4 0 11"/>');
  }
  var KACHELN = [
    { id: 'hilfe.grammatik', sym: 'hilfe-grammatik', name: 'Grammatik prüfen',
      was: 'Claude liest die markierten Absätze oder das ganze Dokument und schlägt Verbesserungen vor. Du entscheidest bei jedem Vorschlag selbst.',
      geht: 'Dieser Text geht dabei an Claude.' },
    { id: 'hilfe.synonyme', sym: 'hilfe-synonyme', name: 'Synonyme suchen',
      was: 'Claude schlägt andere Wörter für das Wort vor, in dem die Schreibmarke steht. Du wählst eines aus oder lässt es.',
      geht: 'Das Wort und sein Satz gehen dabei an Claude.' },
    { id: 'hilfe.uebersetzen', sym: 'hilfe-uebersetzen', name: 'Übersetzen',
      was: 'Claude übersetzt die markierten Absätze oder das ganze Dokument in die Sprache, die du wählst. Du siehst beide Fassungen nebeneinander.',
      geht: 'Dieser Text geht dabei an Claude.' }
  ];
  /* M20 (David, 28.11.2026): Die Claude-Hilfen stehen als Reiter in der rechten Leiste (17-panel.js ruft LW.hilfePanel).
     Die Knöpfe nehmen dem Text den Fokus nicht (mousedown), damit Schreibmarke und Markierung für die Hilfe bleiben.
     Hier geht nichts an Claude: Das tut erst der Sende-Dialog der gewählten Hilfe. */
  var KURZ = {
    'hilfe.grammatik': 'Prüft die markierten Absätze oder das ganze Dokument. Du entscheidest bei jedem Vorschlag.',
    'hilfe.synonyme': 'Schlägt andere Wörter vor für das Wort, in dem die Schreibmarke steht.',
    'hilfe.uebersetzen': 'Übersetzt die markierten Absätze oder das ganze Dokument.'
  };
  /* Feld «Auftrag an Claude», Auswahl «Vorlage …», Knopf «Senden …» (3 neue Bedienelemente) und der Abschnitt «Von Hand».
     Der Reiter wird bei jedem Auswahlwechsel und jeder Änderung neu gezeichnet (17-panel.js). Diese Teile werden darum nur EINMAL gebaut
     und beim Neuzeichnen wieder eingehängt: Text, Schreibmarke, Scrollstand und der offene Abschnitt bleiben, wie sie sind.
     Bei jedem Zeichnen wird nur der Zustand nachgeführt (gesperrt, Grund). */
  var auftragTeile = null, handTeile = null;
  function auftragGruppe(gemeinsam) {
    if (!auftragTeile) {
      var feld = el('textarea', { class: 'lw-eingabe lw-hilfe-p-feld', id: 'lw-hilfe-p-auftrag', rows: '4', 'data-hilfe': 'auftrag-feld',
        placeholder: 'Zum Beispiel: Kürze jeden Absatz auf einen Satz.' });
      feld.value = entwurf;
      feld.addEventListener('input', function () { entwurf = feld.value; });
      feld.addEventListener('keydown', function (e) {   // ⌘Enter oder Strg+Enter: wie «Senden …»
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); sendeAuftrag(feld.value); }
      });
      var wahl = el('select', { class: 'lw-auswahl lw-hilfe-p-wahl', 'data-hilfe': 'vorlage', 'aria-label': 'Vorlage für den Auftrag' },
        [el('option', { value: '', text: 'Vorlage …' })].concat((A.vorlagen || []).map(function (v) { return el('option', { value: v.id, text: v.name }); })));
      wahl.addEventListener('change', function () {
        var v = (A.vorlagen || []).filter(function (x) { return x.id === wahl.value; })[0];
        wahl.value = '';
        if (!v) return;
        feld.value = v.text; entwurf = v.text;   // füllt nur das Feld; gesendet wird erst mit «Senden …»
        feld.focus();
      });
      var knopf = ui.knopf('Senden …', 'haupt', function () { sendeAuftrag(feld.value); });   // gesperrt: sendeAuftrag meldet den Grund
      knopf.classList.add('lw-hilfe-p-senden');
      knopf.setAttribute('data-hilfe', 'auftrag-senden');
      knopf.addEventListener('mousedown', function (e) { e.preventDefault(); });
      var grundZeile = el('span', { class: 'lw-hilfe-p-zu', id: 'lw-hilfe-p-auftrag-grund', 'data-hilfe': 'auftrag-grund' });
      var gruppe = el('div', { class: 'lw-kachel lw-hilfe-p-auftrag', role: 'group', 'aria-labelledby': 'lw-hilfe-p-auftrag-name' }, [
        el('label', { class: 'lw-hilfe-p-kopf', id: 'lw-hilfe-p-auftrag-name', for: 'lw-hilfe-p-auftrag' }, [ui.sym('funken'), el('strong', { text: 'Auftrag an Claude' })]),
        feld, wahl, knopf, grundZeile]);
      auftragTeile = { gruppe: gruppe, knopf: knopf, grund: grundZeile };
    }
    var t = auftragTeile, g = grundAuftrag();
    if (!g) { t.knopf.removeAttribute('aria-disabled'); t.knopf.removeAttribute('aria-describedby'); }
    else {
      t.knopf.setAttribute('aria-disabled', 'true');
      t.knopf.setAttribute('aria-describedby', gemeinsam === g ? 'lw-hilfe-p-grund' : 'lw-hilfe-p-auftrag-grund');
    }
    t.grund.textContent = g && gemeinsam !== g ? g : '';
    t.grund.hidden = !(g && gemeinsam !== g);
    return t.gruppe;
  }
  /* UX-14 Teil 2: die Wege ohne Verbindung, zugeklappt (dieselben Befehle wie im Befehlsfeld ⌘K) */
  function vonHand() {
    if (!handTeile) {
      var knoepfe = [];
      var knopf = function (id, text) {
        var b = ui.knopf(text, 'ghost', function () { LW.fuehreAus(id); });   // gesperrt: der Befehl meldet den Grund selbst
        b.classList.add('lw-hilfe-p-hand-knopf');
        b.setAttribute('data-befehl', id);
        b.setAttribute('data-hilfe', 'hand');
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Auswahl im Text bleibt für den Kontext
        knoepfe.push(b);
        return b;
      };
      var det = el('details', { class: 'lw-hilfe-details lw-hilfe-p-hand', 'data-hilfe': 'von-hand' }, [
        el('summary', { text: 'Von Hand mit Claude arbeiten' }),
        el('p', { class: 'lw-text-leise lw-hilfe-p-hinweis', text: 'Kopiere den Kontext, frag Claude in einem anderen Fenster und füge die Antwort hier ein. Das geht auch, wenn Claude hier nicht verfügbar ist.' }),
        knopf('hilfe.kontext', 'Kontext für Claude kopieren'),
        knopf('hilfe.vorschlaege', 'Antwort von Claude prüfen …')]);
      det.open = handOffen;
      det.addEventListener('toggle', function () { handOffen = det.open; });
      handTeile = { det: det, knoepfe: knoepfe };
    }
    handTeile.knoepfe.forEach(function (b) {
      if (LW.befehlAktiv(b.getAttribute('data-befehl')) === true) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
    });
    return handTeile.det;
  }
  LW.hilfePanel = function (ziel) {
    var stand = KACHELN.map(function (k) { var a = LW.befehlAktiv(k.id); return a === true ? '' : (typeof a === 'string' ? a : 'Das geht gerade nicht.'); });
    var gemeinsam = stand[0] && stand.every(function (g) { return g === stand[0]; }) ? stand[0] : '';
    if (gemeinsam) ziel.appendChild(el('p', { class: 'lw-kachel lw-hilfe-p-grund', id: 'lw-hilfe-p-grund', data: { hilfe: 'grund' } }, [ui.sym('sperre'), el('span', { text: gemeinsam })]));
    KACHELN.forEach(function (k, i) {
      var zu = !!stand[i];
      var b = el('button', { type: 'button', class: 'lw-kachel lw-w lw-hilfe-p-knopf', data: { hilfe: 'kachel', befehl: k.id } }, [
        el('span', { class: 'lw-hilfe-p-kopf' }, [ui.sym(k.sym), el('strong', { text: k.name })]),
        el('span', { class: 'lw-hilfe-p-was', text: KURZ[k.id] }),
        zu && !gemeinsam ? el('span', { class: 'lw-hilfe-p-zu', text: stand[i] }) : null
      ]);
      if (zu) b.setAttribute('aria-disabled', 'true');
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { LW.fuehreAus(k.id); });   // gesperrt: der Befehl meldet den Grund selbst
      ziel.appendChild(b);
    });
    ziel.appendChild(auftragGruppe(gemeinsam));
    ziel.appendChild(el('p', { class: 'lw-text-leise lw-hilfe-p-hinweis', 'data-hilfe': 'einordnung',
      text: 'Claude prüft, vereinfacht und übersetzt hier den Text von Absätzen und Kästen und entwirft Lösungen. Du übernimmst jeden Vorschlag einzeln. Das ist kein Chat: Claude ändert kein Layout, keine Bilder und keine Tabellen. Eine Anfrage hat höchstens ' + H.MAX_ZEICHEN.toLocaleString('de-CH') + ' Zeichen. Notizen, Kommentare, Lösungen und Stellen «Nur Lehrperson» gehen nicht mit.' }));
    ziel.appendChild(el('p', { class: 'lw-text-leise lw-hilfe-p-hinweis', text: 'Dabei geht Text an Claude (Anthropic). Du siehst ihn vorher und bestätigst das Senden. Sende keine Namen und keine Angaben von Lernenden.' }));
    ziel.appendChild(vonHand());
    var c = el('input', { type: 'checkbox', class: 'lw-schalter', id: 'lw-hilfe-p-schalter' });
    c.checked = !H.istAus();
    c.addEventListener('change', function () { if (c.checked) H.einschalten(); else H.abschalten(); if (LW.panelNeu) LW.panelNeu(); });
    ziel.appendChild(el('label', { class: 'lw-kachel lw-hilfe-p-schalter', for: 'lw-hilfe-p-schalter' }, [el('span', { text: 'Claude-Hilfen ein' }), c]));
  };
  LW.befehl('hilfe.fenster', {
    titel: 'Claude-Hilfen',
    aktiv: function () { return LW.zustand.modus === 'bearbeiten' ? true : 'Im Modus «Lernende» gibt es keine Claude-Hilfen.'; },
    ausfuehren: function () {
      if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument. Die Claude-Hilfen stehen dann rechts in der Leiste.', 'hinweis'); return true; }
      if (LW.zustand.ansicht !== 'editor') LW.zeigeAnsicht('editor');
      LW.zeigePanel('claude');
      return true;
    }
  });

  /* ---------- Rechtsklick im Text ---------- */
  E.kontext(function (a) {
    if (!LW.zustand.doc || LW.zustand.modus !== 'bearbeiten' || H.istAus()) return [];
    var g = H.grund() || undefined, markiert = !!(a.text || '').trim();
    var out = [{ text: 'Synonyme (mit Claude) …', gesperrt: g, aktion: function () { LW.fuehreAus('hilfe.synonyme'); } }];
    if (markiert) {
      out.push({ text: 'Grammatik prüfen (mit Claude) …', gesperrt: g, aktion: function () { LW.fuehreAus('hilfe.grammatik'); } });
      out.push({ text: 'Übersetzen (mit Claude) …', gesperrt: g, aktion: function () { LW.fuehreAus('hilfe.uebersetzen'); } });
    }
    return out;
  });

  if (ECHT_MELDEN) {
    LW.funktionEcht('W3', 'hilfe.grammatik');
    LW.funktionEcht('W6', 'hilfe.synonyme');
    LW.funktionEcht('W10', 'hilfe.uebersetzen');
  }
})();

/* == 10d-fluss.js: Text fliesst absatzweise durch eine Kette verketteter Rahmen (K-02b). Besitzer: Leitung ==
   Die Wahrheit ist doc.stories[id].bloecke (06b-story.js). Hier steht nur, wie viele Blöcke jeder Rahmen der Kette zeigt
   (F.stand[id].anzahl[rahmenId]). Das ist Bildschirmzustand: nie gespeichert, nie im Rückgängig-Abbild; nach Laden, Rückgängig
   oder jeder Änderung wird neu gemessen.
   Regeln (Stufe 1, ganze Absätze; Zeilen innerhalb eines Absatzes teilt erst K-03):
   - Vom ersten Rahmen an bekommt jeder Rahmen so viele ganze Blöcke, wie unten hineinpassen, mindestens einen
     (sonst liefe ein Absatz, der höher als der Rahmen ist, nie weiter).
   - Was im letzten Rahmen keinen Platz hat, ist Übersatz: Es bleibt im letzten Rahmen, wird dort ausgeblendet (.lw-uebersatz)
     und der Rahmen bekommt unten rechts ein rotes Plus. Der Text geht nie verloren.
   - Vor dem ersten Messen steht alles im ersten Rahmen (wie bis K-02a).
   Gezählt wird mit der Anzahl je Rahmen, nicht mit festen Stellen: Schreibt der Editor einen Rahmen zurück (Setter in 06b-story.js),
   ändert sich nur dessen Anzahl, die Blöcke der anderen Rahmen bleiben, wo sie sind. == */
(function () {
  'use strict';
  var LW = window.LW, F = LW.fluss = {};
  F.stand = {};   // storyId -> { anzahl: { rahmenId: n }, uebersatz: n }

  function storyVon(id, st) {
    if (st) return st;
    var d = LW.zustand && LW.zustand.doc;
    return d && d.stories ? d.stories[id] : null;
  }
  /* Stand anlegen, wie er vor dem ersten Messen gilt: alles im ersten Rahmen */
  function standVon(id, st) {
    var s = F.stand[id];
    if (!s) {
      s = F.stand[id] = { anzahl: {}, uebersatz: 0, vorlaeufig: true };   // A6: noch nicht gemessen (F.seiteVonBlock gibt dann -1)
      if (st.rahmen.length) s.anzahl[st.rahmen[0]] = st.bloecke.length;
    }
    return s;
  }
  /* [von, bis] der Blöcke, die der Rahmen zeigt; null = Rahmen nicht in der Kette oder Story unbekannt.
     Der letzte Rahmen zeigt in der Ansicht zusätzlich den Übersatz (06b-story.js anteil setzt dort bis = Ende). */
  F.teil = function (id, rid, st) {
    st = storyVon(id, st);
    if (!st || st.rahmen.indexOf(rid) < 0) return null;
    var s = standVon(id, st), n = st.bloecke.length, von = 0;
    for (var i = 0; i < st.rahmen.length; i++) {
      var k = st.rahmen[i], a = Math.max(0, s.anzahl[k] || 0);
      if (k === rid) return [Math.min(von, n), Math.min(von + a, n)];
      von += a;
    }
    return null;
  };
  /* Vom Setter (06b-story.js) und von K-02a gerufen: Der Rahmen hat jetzt n Blöcke (falls angegeben); neu verteilen. */
  F.ungueltig = function (id, rid, n) {
    var st = storyVon(id);
    if (st && rid && typeof n === 'number') standVon(id, st).anzahl[rid] = n;
    F.plane([id], rid ? [rid] : null);
  };
  F.uebersatz = function (id) { return F.stand[id] ? F.stand[id].uebersatz || 0 : 0; };
  /* Verteilung direkt setzen (Messergebnis; auch für Tests) */
  F.setze = function (id, anzahl, uebersatz, start, teile, extra) { F.stand[id] = { anzahl: anzahl, uebersatz: uebersatz || 0, start: start || null, teile: teile || {}, extra: extra || 0 }; };
  /* K-02: Übersatz im letzten Rahmen = Blöcke, die nicht mehr hineinpassen (anzahl - sichtbar), plus 1, wenn schon der erste Absatz
     (oder die Fortsetzung eines geteilten Absatzes) höher ist als der Rahmen und abgeschnitten wird (extra). */
  F.rechneUebersatz = function (anzahl, sichtbar, extra) { return Math.max(0, (anzahl || 0) - (sichtbar || 0)) + (extra ? 1 : 0); };
  /* K-03b: Zeigt der Rahmen etwas? Ganze Blöcke oder die Fortsetzung eines Absatzes, der im Rahmen davor beginnt (anzahl ist dann 0). */
  F.rahmenBelegt = function (id, rid) {
    var s = F.stand[id]; if (!s) return false;
    var t = s.teile && s.teile[rid];
    return (s.anzahl && s.anzahl[rid] > 0) || !!(t && t.vorlauf);
  };
  F.vergiss = function () { F.stand = {}; };
  /* A6: Seitenindex (0-basiert) des Blocks blockId nach dem letzten Messstand; -1 = noch nicht gemessen oder unbekannt.
     Block einer Story: Rahmen der Kette in story.rahmen durchgehen, anzahl aufsummieren; der Block zählt zum Rahmen, in dem er beginnt
     (ein geteilter Absatz also zur Seite seines Anfangs); Übersatz und Blöcke hinter allen Anzahlen zum letzten Rahmen. Ein Rahmen, den
     es nicht mehr gibt, gibt seine Blöcke an den nächsten vorhandenen weiter. Block ohne Kette: die Seite seines Rahmens.
     Nur lesen: ändert weder F.stand noch das Dokument, kein Zwischenspeicher. */
  F.seiteVonBlock = function (doc, blockId) {
    if (!doc || !doc.seiten || !blockId) return -1;
    var wo = {}, ids = doc.stories ? Object.keys(doc.stories) : [];
    doc.seiten.forEach(function (s, si) { (s.rahmen || []).forEach(function (r) { if (!(r.id in wo)) wo[r.id] = si; }); });
    for (var k = 0; k < ids.length; k++) {
      var st = doc.stories[ids[k]], bl = LW.story.bloeckeVon(doc, ids[k]), idx = -1;
      for (var b = 0; b < bl.length; b++) if (bl[b] && bl[b].id === blockId) { idx = b; break; }
      if (idx < 0) continue;
      var s = F.stand[st.id], kette = st.rahmen || [];
      if (!s || s.vorlaeufig || !s.anzahl) return -1;
      var von = 0, letzte = -1;
      for (var i = 0; i < kette.length; i++) {
        var a = Math.max(0, s.anzahl[kette[i]] || 0), da = kette[i] in wo;
        if (da) letzte = wo[kette[i]];
        if (idx < von + a) {
          if (da) return wo[kette[i]];
          for (var j = i + 1; j < kette.length; j++) if (kette[j] in wo) return wo[kette[j]];   // Rahmen fehlt: nächster vorhandener
          return letzte;
        }
        von += a;
      }
      return letzte;   // Übersatz oder noch nicht neu gezählte Blöcke: letzter vorhandener Rahmen
    }
    for (var si = 0; si < doc.seiten.length; si++) {   // Block ohne Kette
      var rs = doc.seiten[si].rahmen || [];
      for (var ri = 0; ri < rs.length; ri++) {
        if (rs[ri].story) continue;
        var eig = LW.rahmenBloecke(rs[ri], doc);
        for (var q = 0; q < eig.length; q++) if (eig[q] && eig[q].id === blockId) return si;
      }
    }
    return -1;
  };

  /* ---------- Umbruchregeln (K-04a) ----------
     LW.umbruch(doc, block) -> { seiteVorher, keepNext, keepLines }: direkt am Absatz (block.umbruch) vor Formatvorlage (umbruch, mit Kaskade)
     vor Vorgabe. Dokumente, deren Vorlagen noch kein Feld «umbruch» tragen, bekommen die Vorgabe der gleichnamigen Standardvorlage
     (Titel und Überschriften: nicht vom nächsten Absatz trennen). Wirkt nur im Fluss (verkettete Rahmen); einzelne Rahmen bleiben, wie sie sind.
     keepLines (Zeilen nicht trennen) ist bei ganzen Absätzen immer erfüllt; es zählt erst, wenn Absätze zeilenweise fliessen (K-04b). */
  var STD = null;
  LW.umbruch = function (doc, block) {
    var aus = { seiteVorher: false, keepNext: false, keepLines: false };
    if (!block) return aus;
    var w = LW.vorlageWerte ? LW.vorlageWerte(doc, block.vorlage) : (doc && doc.vorlagen ? doc.vorlagen[block.vorlage] : null), vu = w && w.umbruch;
    if (!vu && LW.standardVorlagen) { STD = STD || LW.standardVorlagen(); vu = STD[block.vorlage] && STD[block.vorlage].umbruch; }
    [vu, block.umbruch].forEach(function (q) { if (q && typeof q === 'object') Object.keys(aus).forEach(function (k) { if (typeof q[k] === 'boolean') aus[k] = q[k]; }); });
    if (block.abschnitt) aus.seiteVorher = true;   // K-13a: ein neuer Abschnitt beginnt immer auf einer neuen Seite
    return aus;
  };
  F.regeln = true;   // Rückweg: LW.fluss.regeln = false
  /* Wie viele der k gemessenen Blöcke ab pos bleiben im Rahmen, wenn die Regeln gelten? (mindestens einer)
     - «Seitenumbruch davor»: der Block beginnt im nächsten Rahmen (am Anfang eines Rahmens wirkt er nicht).
     - «Nicht vom nächsten trennen»: Passt der nächste Block nicht mehr, wandert die ganze Kette solcher Absätze mit ihm in den nächsten Rahmen.
       Füllt die Kette den Rahmen schon vom Anfang an, wird die Regel für diesen Lauf aufgegeben (wie Word).
     - Seitenumbruch davor gewinnt über «nicht trennen». */
  F.grenze = function (doc, bl, pos, k) {
    if (!F.regeln || k <= 0) return k;
    var n = bl.length, e = pos + k, j;
    for (j = pos + 1; j < e; j++) if (LW.umbruch(doc, bl[j]).seiteVorher) { e = j; break; }
    if (e < n && e > pos + 0 && !LW.umbruch(doc, bl[e]).seiteVorher && LW.umbruch(doc, bl[e - 1]).keepNext) {
      var s = e - 1;
      while (s - 1 >= pos && LW.umbruch(doc, bl[s - 1]).keepNext) s--;
      if (s > pos) e = s;
    }
    return e - pos;
  };

  /* ---------- Messen und Zeichnen (nur im Browser) ---------- */
  function rahmenEl(sEl, rid) { return sEl ? sEl.querySelector('.lw-rahmen[data-rahmen="' + rid + '"]') : null; }
  /* K-04b: Absätze teilen sich an der Zeilengrenze. Ein geteilter Absatz bleibt im Modell EIN Block: Der Rahmen, dem er gehört, zeigt ihn
     bis zur letzten ganzen Zeile (schnitt, px ab Oberkante des Absatzes); der nächste Rahmen zeigt oben eine bearbeitbare Fortsetzung
     (Klasse lw-fortsetzung, gleiche data-block), um schnitt nach oben verschoben. Schalter: LW.fluss.zeilen = false → ganze Absätze (E1). */
  F.zeilen = true;
  /* K-04c: Absatzkontrolle wie in Word: unten bleiben mindestens F.waisen Zeilen eines Absatzes, oben stehen mindestens F.witwen Zeilen.
     Rückweg: beide auf 1. «Zeilen nicht trennen» (keepLines) teilt nie. */
  F.waisen = 2; F.witwen = 2;
  function teilbar(doc, b) { return !!b && (b.typ === 'absatz' || !b.typ) && !LW.umbruch(doc, b).keepLines; }
  /* Unterkanten der Zeilen eines Elements in CSS-px ab seiner Oberkante (unabhängig vom Seitenzoom) */
  function zeilenUnten(e) {
    var rg = document.createRange(); rg.selectNodeContents(e);
    var er = e.getBoundingClientRect(), sc = e.offsetHeight ? er.height / e.offsetHeight : 1, zeilen = [];
    Array.prototype.forEach.call(rg.getClientRects(), function (q) {
      if (!q.height) return;
      var o = (q.top - er.top) / sc, u = (q.bottom - er.top) / sc, l = zeilen[zeilen.length - 1];
      if (!l || o >= l.u - 1) zeilen.push({ o: o, u: u }); else l.u = Math.max(l.u, u);
    });
    if (!zeilen.length) return [];
    // Zeilenbox statt Glyphenbox: Grenze in der Mitte zwischen zwei Zeilen, letzte Zeile = Unterkante des Inhalts
    var ch = e.clientHeight - (parseFloat(getComputedStyle(e).paddingBottom) || 0);
    return zeilen.map(function (z, i) { return i < zeilen.length - 1 ? (z.u + zeilen[i + 1].o) / 2 : Math.max(z.u, ch); });
  }
  /* Misst in einer unsichtbaren, flachen Kopie des Rahmens (gleiche Grösse, Formatvorlagen), was ab pos hineinpasst.
     vorlauf = { idx, versatz }: Fortsetzung eines geteilten Absatzes oben im Rahmen. darfTeilen: nicht im letzten Rahmen der Kette.
     Rückgabe { k, teil: { idx, schnitt } | null, weiter: { versatz } | null (die Fortsetzung füllt den Rahmen und geht weiter) } */
  function messe(rEl, bloecke, pos, eintraege, kontext, vorlauf, darfTeilen) {
    var c = rEl.cloneNode(false);
    ['contenteditable', 'data-rahmen', 'id', 'role', 'aria-multiline', 'tabindex'].forEach(function (a) { c.removeAttribute(a); });
    c.setAttribute('aria-hidden', 'true');
    c.classList.add('lw-fluss-mess');
    if (LW.umfluss) LW.umfluss.messkopie(c, rEl);   // K-07: Platzhalter des Umflusses mitmessen
    rEl.parentNode.appendChild(c);
    var h = c.clientHeight, aus = { k: 0, teil: null, weiter: null, ueberlauf: 0 };
    function schnittIn(e, ab) {   // tiefste Zeilengrenze, die noch passt (und unter ab liegt), mit Witwen/Waisen; 0 = keine
      var grenze = h - e.offsetTop, alle = zeilenUnten(e).filter(function (u) { return u > ab + 0.5; });
      var passt = alle.filter(function (u) { return u <= grenze + 0.5; }).length, gesamt = alle.length;
      var w = Math.max(1, F.waisen | 0), o = Math.max(1, F.witwen | 0);
      if (passt >= gesamt) return 0;
      if (gesamt - passt < o) passt = gesamt - o;   // oben im nächsten Rahmen mindestens o Zeilen
      if (passt < w) return 0;                     // unten mindestens w Zeilen, sonst nicht teilen
      return alle[passt - 1];
    }
    function kappeIn(e, ab) {   // letzter Rahmen: Höhe (px ab Oberkante des Absatzes), bei der abgeschnitten wird: letzte ganze Zeile, die noch passt
      var grenze = h - e.offsetTop, fit = zeilenUnten(e).filter(function (u) { return u > ab + 0.5 && u <= grenze + 0.5; });
      return fit.length ? fit[fit.length - 1] : Math.max(1, Math.floor(grenze));
    }
    try {
      if (vorlauf) {
        var e0 = LW.editor.zeichneBlock(bloecke[vorlauf.idx], eintraege, vorlauf.idx, kontext);
        e0.style.marginTop = (-vorlauf.versatz) + 'px';
        c.appendChild(e0);
        if (e0.offsetTop + e0.offsetHeight > h + 1) {
          if (darfTeilen) {
            var s0 = schnittIn(e0, vorlauf.versatz);
            if (s0) { aus.weiter = { versatz: s0 }; return aus; }
          } else aus.ueberlauf = kappeIn(e0, vorlauf.versatz);   // K-02: Rest des Absatzes ist höher als der letzte Rahmen: abschneiden, als Übersatz zählen
        }
      }
      /* P1 (PERF-20): Blöcke schubweise anhängen und erst dann messen. Bisher kam jeder Block einzeln dazu, und jedes Lesen von offsetTop
         erzwang eine neue Berechnung von Stil und Lage (gemessen: rund 35 je Rahmen, je 3 bis 4 ms im 50-Seiten-Dokument). Lage und Höhe eines
         Blocks hängen nur von den Blöcken davor ab, darum ist der erste Block, der unten hinausragt, derselbe. Bevor er genauer gemessen wird
         (Zeilen, Witwen und Waisen), kommen die Blöcke dahinter wieder weg: Der Rahmen sieht dann genau so aus wie beim Messen Block für Block.
         Rückweg: LW.fluss.schub = 1 (wieder Block für Block). */
      var els = [], drin = pos, schub = Math.max(1, F.schub | 0);
      function haengeAn(bis) {
        for (var j = drin; j < bis; j++) {
          var ej = els[j - pos] || (els[j - pos] = LW.editor.zeichneBlock(bloecke[j], eintraege, j, kontext));
          c.appendChild(ej);
        }
        drin = Math.max(drin, bis);
      }
      for (var i = pos; i < bloecke.length; i++) {
        if (i >= drin) { haengeAn(Math.min(bloecke.length, drin + schub)); if (schub > 1) schub *= 2; }
        var e = els[i - pos];
        if (e.offsetTop + e.offsetHeight > h + 1) {
          if (drin > i + 1) { for (var w = i + 1; w < drin; w++) els[w - pos].remove(); drin = i + 1; }
          if (F.zeilen && darfTeilen && teilbar(kontext.doc, bloecke[i])) {
            var s1 = schnittIn(e, 0);
            if (s1) { aus.k++; aus.teil = { idx: i, schnitt: s1 }; return aus; }
          }
          if (!darfTeilen && i === pos && !vorlauf && F.zeilen && teilbar(kontext.doc, bloecke[i])) aus.ueberlauf = kappeIn(e, 0);   // K-02: wie oben, erster Absatz im letzten Rahmen
          if (i > pos || vorlauf) break;   // gleiche Regel wie «Rest auf neue Seite» (10-editor.js): der erste Block bleibt immer
        }
        aus.k++;
      }
    } finally { c.remove(); }
    return aus;
  }
  F.schub = 8;   // P1: so viele Blöcke kommen im ersten Schub in die Messkopie, danach je doppelt so viele
  function markiere(id, st, liste, sichtbar) {
    var letzt = liste[liste.length - 1], sEl = LW.editor.seiteEl(letzt.seite.id), rEl = rahmenEl(sEl, letzt.rahmen.id);
    var ueber = F.uebersatz(id);
    Array.prototype.forEach.call(document.querySelectorAll('.lw-fluss-plus[data-story="' + id + '"]'), function (p) {
      if (!rEl || p.parentNode !== sEl || !ueber) p.remove();
    });
    if (!rEl) return;
    Array.prototype.filter.call(rEl.children, function (k) { return !k.classList.contains('lw-umfluss') && !k.classList.contains('lw-fortsetzung'); }).forEach(function (k, i) { k.classList.toggle('lw-uebersatz', ueber > 0 && i >= sichtbar); });   // K-07: Platzhalter zählen nicht
    if (!ueber) return;
    var plus = sEl.querySelector('.lw-fluss-plus[data-story="' + id + '"]'), r = letzt.rahmen;
    var text = 'Übersatz: ' + (ueber === 1 ? 'Ein Absatz passt' : ueber + ' Absätze passen') + ' nicht mehr in die Kette. Rahmen grösser machen oder einen Rahmen anhängen.';
    if (!plus) {
      plus = LW.ui.el('button', { type: 'button', class: 'lw-fluss-plus', contenteditable: 'false', data: { story: id }, text: '+',
        on: { click: function () { LW.melde('zeige-hinweise'); } } });
      sEl.appendChild(plus);
    }
    plus.style.left = (+r.x + +r.b) + 'mm'; plus.style.top = (+r.y + +r.h) + 'mm';
    plus.title = text; plus.setAttribute('aria-label', text);
  }
  /* Misst die Kette neu und zeichnet die Seiten neu, deren Rahmen jetzt andere Blöcke zeigen. false = jetzt nicht messbar.
     K-03c: opt.ab = Index des ersten Rahmens, der neu gemessen werden muss (davor bleibt die Verteilung; der Rahmen davor wird mitgemessen,
     weil er nach einem Löschen wieder Platz haben kann). Beginnt ein späterer Rahmen mit demselben Block wie beim letzten Lauf und ist ab dort
     nichts geändert, endet der Lauf: der Rest bleibt, wie er war. Lange Läufe gehen in Zeitscheiben (opt.frist ms), ohne Frist am Stück.
     Rückweg: LW.fluss.immerVoll = true (immer alles messen, am Stück). */
  F.immerVoll = false;
  /* A5: Wo darf ein Lauf ab dem Rahmen ab beginnen, wenn im Rahmen davor ein Absatz geteilt ist? Rückgabe { ab, versatz }:
     versatz > 0 = der Startrahmen beginnt mit der Fortsetzung des Blocks vor seinem ersten Block, um versatz verschoben
     (schnitt: Absatz unten geteilt; klemme: die Fortsetzung füllt den Rahmen davor und geht weiter). Beides ist genau der Wert,
     den der volle Lauf als vorlauf weitergibt. Ein Rahmen mit Klemme hängt nur von seiner Fortsetzung ab. Ein Rahmen mit Schnitt
     hängt über F.grenze auch vom Block danach ab (Seitenumbruch davor, Ende der Story): Der liegt im Startrahmen und ist unverändert,
     wenn der Startrahmen ganze Blöcke hat (anzahl > 0). Sonst liegt er weiter hinten, wo sich etwas geändert haben kann: dann einen Rahmen
     früher beginnen (der Rahmen mit dem Schnitt hat immer anzahl >= 1, also endet das spätestens dort). Reine Logik, ohne DOM. */
  F.startNachTeil = function (alt, rids, ab) {
    var teile = alt && alt.teile, anz = (alt && alt.anzahl) || {};
    if (!teile || !(ab > 0)) return { ab: ab > 0 ? ab : 0, versatz: 0 };
    while (ab > 0) {
      var tv = teile[rids[ab - 1]];
      if (tv && tv.schnitt && !tv.klemme && !((anz[rids[ab]] || 0) > 0)) { ab--; continue; }
      break;
    }
    var t = ab > 0 ? teile[rids[ab - 1]] : null;
    return { ab: ab, versatz: t ? (t.klemme || t.schnitt || 0) : 0 };
  };
  function startKey(st, pos, vl) { return (pos < st.bloecke.length ? st.bloecke[pos].id : '') + (vl ? '|' + st.bloecke[vl.idx].id + ':' + Math.round(vl.versatz) : ''); }
  /* A1a (SONST-Q30): Jede Fortsetzung ist eine ganze Kopie des Absatzes. Damit Vorlesehilfen ihn nur einmal lesen, ist sie gesperrt
     (aria-hidden, nicht beschreibbar, fokussierbare Nachfahren mit tabindex=-1), solange ihr Rahmen nicht den Fokus hat. Bekommt der Rahmen
     den Fokus (Klick, Tab, Schreibmarke über die Seitengrenze), fällt die Sperre, bevor die Schreibmarke gesetzt wird; Fokus in einem anderen
     Rahmen sperrt wieder. Alte tabindex-Werte stehen in einer WeakMap, nicht im DOM; nichts davon gelangt ins Modell. */
  var FOKUSSIERBAR = 'a[href],button,input,select,textarea,iframe,[tabindex],[contenteditable]';
  var altTab = new WeakMap();
  function gesperrt(f) { return f.getAttribute('aria-hidden') === 'true'; }
  function sperre(f) {
    if (gesperrt(f)) return;
    f.setAttribute('aria-hidden', 'true'); f.setAttribute('contenteditable', 'false');
    Array.prototype.forEach.call(f.querySelectorAll(FOKUSSIERBAR), function (k) { altTab.set(k, k.getAttribute('tabindex')); k.setAttribute('tabindex', '-1'); });
  }
  function entsperre(f) {
    if (!gesperrt(f)) return;
    f.removeAttribute('aria-hidden'); f.removeAttribute('contenteditable');
    Array.prototype.forEach.call(f.querySelectorAll(FOKUSSIERBAR), function (k) {
      if (!altTab.has(k)) return;
      var w = altTab.get(k); altTab.delete(k);
      if (w == null) k.removeAttribute('tabindex'); else k.setAttribute('tabindex', w);
    });
  }
  function sperreNachFokus(rEl) {   // Fortsetzungen im Rahmen rEl frei, alle anderen gesperrt
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-fortsetzung'), function (f) { if (f.parentNode === rEl) entsperre(f); else sperre(f); });
  }
  /* K-04b: geteilte Absätze zeichnen (nach jedem Verteilen; das Neuzeichnen einer Seite durch den Editor entfernt sie) */
  function zeichneTeile(id, st, liste) {
    var teile = (F.stand[id] && F.stand[id].teile) || {}, eintraege = null, stelle = null;
    // Schreibmarke in einer Fortsetzung merken: Sie wird gleich ersetzt
    var sel = window.getSelection(), merk = null;
    if (sel.rangeCount && sel.isCollapsed) {
      var an = sel.anchorNode, pe = an && (an.nodeType === 3 ? an.parentElement : an), fo = pe && pe.closest && pe.closest('.lw-fortsetzung');
      if (fo) merk = { id: fo.getAttribute('data-block'), z: zeichenVor(fo, sel.anchorNode, sel.anchorOffset) };
    }
    liste.forEach(function (x) {
      var rEl = rahmenEl(LW.editor.seiteEl(x.seite.id), x.rahmen.id);
      if (!rEl) return;
      Array.prototype.forEach.call(rEl.querySelectorAll(':scope > .lw-fortsetzung'), function (k) { k.remove(); vergiss(); });
      Array.prototype.forEach.call(rEl.querySelectorAll(':scope > .lw-geteilt'), function (k) { k.classList.remove('lw-geteilt'); k.style.height = ''; k.style.overflow = ''; });
      var t = teile[x.rahmen.id];
      if (!t) return;
      if (t.schnitt) {
        var kinder = Array.prototype.filter.call(rEl.children, function (k) { return k.hasAttribute('data-block') && !k.classList.contains('lw-uebersatz'); });
        var l = kinder[kinder.length - 1];
        if (l) { l.classList.add('lw-geteilt'); l.style.height = t.schnitt + 'px'; l.style.overflow = 'hidden'; }
      }
      if (t.vorlauf) {
        if (!stelle) { stelle = {}; st.bloecke.forEach(function (b, i) { stelle[b.id] = i; }); eintraege = st.bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; }); }
        var i = stelle[t.vorlauf.id]; if (i === undefined) return;
        var e = LW.editor.zeichneBlock(st.bloecke[i], eintraege, i, { doc: LW.zustand.doc, bearbeitbar: true });
        e.classList.add('lw-fortsetzung');
        e.style.marginTop = (-t.vorlauf.versatz) + 'px';
        e.style.clipPath = 'inset(' + t.vorlauf.versatz + 'px 0 0 0)';
        if (t.klemme) { e.style.height = t.klemme + 'px'; e.style.overflow = 'hidden'; }
        if (document.activeElement !== rEl) sperre(e);   // A1a: frei nur im Rahmen mit dem Fokus (Neuzeichnen beim Tippen)
        rEl.insertBefore(e, LW.umfluss ? LW.umfluss.hinter(rEl) : rEl.firstChild);   // K-07: hinter den Umfluss-Platzhaltern
        vergiss();
      }
    });
    if (merk && merk.z >= 0) {
      var neuF = document.querySelector('#lw-seiten .lw-fortsetzung[data-block="' + merk.id + '"]') || document.querySelector('#lw-seiten [data-block="' + merk.id + '"]');
      if (neuF) { schiebt = true; try { setzeZeichen(neuF, merk.z); } finally { schiebt = false; } }
    }
    schreibmarkeSichtbar();
  }
  /* P1: Fortsetzungen tragen data-block. Kommen oder gehen sie, gilt die gemerkte Auswahl des Editors (E.auswahl) nicht mehr. */
  function vergiss() { if (LW.editor.auswahlVergessen) LW.editor.auswahlVergessen(); }
  /* Steht die Schreibmarke im verdeckten Teil eines geteilten Absatzes, kommt sie an dieselbe Textstelle im sichtbaren Teil */
  function zeichenVor(p, knoten, off) { var r = document.createRange(); r.selectNodeContents(p); try { r.setEnd(knoten, off); } catch (e) { return -1; } return r.toString().length; }
  function setzeZeichen(p, n) {
    var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), t, rest = n, letzt = null;
    while ((t = w.nextNode())) { letzt = t; if (rest <= t.data.length) break; rest -= t.data.length; }
    if (!letzt) return false;
    var r = document.createRange(); r.setStart(letzt, Math.min(rest, letzt.data.length)); r.collapse(true);
    var rEl = p.closest('.lw-rahmen'); if (rEl && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var s = getSelection(); s.removeAllRanges(); s.addRange(r); return true;
  }
  var schiebt = false;
  function schreibmarkeSichtbar() {
    var s = window.getSelection(); if (schiebt || !s.rangeCount || !s.isCollapsed) return;
    var n = s.anchorNode, p = n && (n.nodeType === 3 ? n.parentElement : n), b = p && p.closest && p.closest('.lw-geteilt, .lw-fortsetzung');
    if (!b) return;
    var r = s.getRangeAt(0), q = r.getClientRects()[0] || r.getBoundingClientRect(), br = b.getBoundingClientRect(), sc = b.offsetHeight ? br.height / b.offsetHeight : 1;
    var y = (q.top + q.bottom) / 2, ziel = null, id = b.getAttribute('data-block');
    if (b.classList.contains('lw-geteilt') && y > br.top + b.clientHeight * sc) ziel = document.querySelector('#lw-seiten .lw-fortsetzung[data-block="' + id + '"]');
    else if (b.classList.contains('lw-fortsetzung')) {
      var oben = br.top + (parseFloat(b.style.marginTop) ? -parseFloat(b.style.marginTop) * sc : 0);
      if (y < oben) ziel = document.querySelector('#lw-seiten .lw-geteilt[data-block="' + id + '"]');
    }
    if (!ziel) return;
    var z = zeichenVor(b, s.anchorNode, s.anchorOffset);
    if (z < 0) return;
    schiebt = true; try { setzeZeichen(ziel, z); } finally { schiebt = false; }
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('focusin', function (ev) {   // A1a: vor dem Setzen der Schreibmarke (Klick, Tab, setzeZeichen)
      var rEl = ev.target && ev.target.closest && ev.target.closest('#lw-seiten .lw-rahmen');
      if (rEl && document.querySelector('#lw-seiten .lw-fortsetzung')) sperreNachFokus(rEl);
    }, true);
    document.addEventListener('selectionchange', function () { if (document.querySelector('#lw-seiten .lw-fortsetzung')) schreibmarkeSichtbar(); });
    /* Getippt in der Fortsetzung: Inhalt in den Absatz übernehmen, dem der Block gehört (dessen Seite wird gelesen); Enter verdoppelt die
       Fortsetzung: Die zweite Hälfte wird ein gewöhnlicher neuer Absatz im Rahmen. */
    document.addEventListener('input', function () {
      var s = window.getSelection(), n = s.anchorNode, p = n && (n.nodeType === 3 ? n.parentElement : n);
      var rEl = p && p.closest && p.closest('#lw-seiten .lw-rahmen'); if (!rEl) return;
      var fs = rEl.querySelectorAll(':scope > .lw-fortsetzung'); if (!fs.length) return;
      var f = fs[0], id = f.getAttribute('data-block');
      vergiss();
      entsperre(f);   // A1a: getippt wird nur im freien Rahmen; sicherheitshalber, bevor der Inhalt kopiert wird
      for (var i = 1; i < fs.length; i++) { entsperre(fs[i]); fs[i].classList.remove('lw-fortsetzung'); fs[i].removeAttribute('data-block'); fs[i].style.marginTop = ''; fs[i].style.clipPath = ''; fs[i].style.height = ''; fs[i].style.overflow = ''; }
      var o = document.querySelector('#lw-seiten .lw-geteilt[data-block="' + id + '"]');
      if (!o || o.innerHTML === f.innerHTML) return;
      o.innerHTML = f.innerHTML;
      var sEl = o.closest('[data-seite]'); if (sEl && LW.editor.markiereSchmutzig) LW.editor.markiereSchmutzig(sEl.getAttribute('data-seite'));
    }, true);
  }
  var laeufe = {};   // angefangene Läufe in Zeitscheiben, je Story
  F.verteile = function (id, opt) {
    opt = opt || {};
    var doc = LW.zustand.doc, E = LW.editor, st = doc && doc.stories && doc.stories[id];
    if (!st || !E || !E.zeichneBlock || E.gezeigtesDoc() !== doc) { delete laeufe[id]; return false; }   // gefilterte Sicht (Lernende): nicht messen
    var liste = LW.story.rahmenListe(doc, id);
    if (!liste.length) { delete F.stand[id]; delete laeufe[id]; return false; }
    var alt = F.stand[id], voll = F.immerVoll || opt.voll || !alt || !alt.start, n = st.bloecke.length;
    var L = laeufe[id];
    if (!L || L.doc !== doc || L.n !== n || L.liste !== liste.map(function (x) { return x.rahmen.id; }).join(',')) {
      var ab = voll ? 0 : Math.max(0, Math.min(liste.length - 1, (opt.ab == null ? 0 : opt.ab) - 1));
      var nt = voll ? { ab: 0, versatz: 0 } : F.startNachTeil(alt, liste.map(function (x) { return x.rahmen.id; }), ab);
      ab = nt.ab;
      var pos0 = 0, anz0 = {}, start0 = {};
      for (var q = 0; q < ab; q++) { var rq = liste[q].rahmen.id, aq = Math.max(0, (alt.anzahl[rq] || 0)); anz0[rq] = aq; start0[rq] = pos0 < n ? st.bloecke[pos0].id : null; pos0 += aq; }
      if (pos0 > n) { ab = 0; pos0 = 0; anz0 = {}; start0 = {}; voll = true; }
      var teile0 = {}, vorlauf0 = null;
      for (var q2 = 0; q2 < ab; q2++) { var rq2 = liste[q2].rahmen.id; if (alt && alt.teile && alt.teile[rq2]) teile0[rq2] = alt.teile[rq2]; }
      if (ab > 0 && nt.versatz) {   // A5: geteilter Absatz im Rahmen davor: dessen Fortsetzung oben im Startrahmen, wie im vollen Lauf
        var vl0 = { idx: pos0 - 1, versatz: nt.versatz }, sk = alt.start && alt.start[liste[ab].rahmen.id];
        var erw = pos0 > 0 && pos0 <= n ? startKey(st, pos0, vl0).slice(startKey(st, pos0, null).length) : '';   // Teil des Startschlüssels, der die Fortsetzung nennt
        if (erw && typeof sk === 'string' && sk.length >= erw.length && sk.slice(-erw.length) === erw) vorlauf0 = vl0;
        else { ab = 0; pos0 = 0; anz0 = {}; start0 = {}; teile0 = {}; voll = true; }   // passt nicht zum letzten Lauf: vorne beginnen
      }
      L = laeufe[id] = { doc: doc, n: n, liste: liste.map(function (x) { return x.rahmen.id; }).join(','), i: ab, ab: ab, pos: pos0, anzahl: anz0, start: start0, sichtbar: 0, teile: teile0, vorlauf: vorlauf0,
        voll: voll, schmutzAb: opt.schmutzAb == null ? ab : opt.schmutzAb,
        vorher: liste.map(function (x) { return LW.story.anteil(doc, x.rahmen).map(function (b) { return b.id; }).join(','); }) };
    }
    var eintraege = st.bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; });
    var kontext = { doc: doc, bearbeitbar: false }, gemessen = [], t0 = Date.now(), fertig = false, uebersatz = null, extra = 0;
    try {
      for (; L.i < liste.length; L.i++) {
        var i = L.i, x = liste[i], rid = x.rahmen.id;
        // Abbruch: gleicher Anfang wie beim letzten Lauf und ab hier nichts geändert
        if (!L.voll && i > L.ab && i > L.schmutzAb && L.pos < n && alt.start && alt.start[rid] === startKey(st, L.pos, L.vorlauf)) {
          var summe = L.pos;
          for (var j = i; j < liste.length - 1; j++) { var rj = liste[j].rahmen.id; L.anzahl[rj] = Math.max(0, alt.anzahl[rj] || 0); L.start[rj] = alt.start[rj]; if (alt.teile && alt.teile[rj]) L.teile[rj] = alt.teile[rj]; summe += L.anzahl[rj]; }
          if (alt.teile && alt.teile[liste[liste.length - 1].rahmen.id]) L.teile[liste[liste.length - 1].rahmen.id] = alt.teile[liste[liste.length - 1].rahmen.id];
          var rl = liste[liste.length - 1].rahmen.id;
          if (summe > n) { L.voll = true; L.pos = 0; L.anzahl = {}; L.start = {}; L.teile = {}; L.vorlauf = null; L.i = -1; continue; }   // passt nicht zusammen: doch alles messen (L.i++ setzt auf 0)
          L.anzahl[rl] = n - summe; L.start[rl] = alt.start[rl];
          extra = alt.extra || 0;
          uebersatz = Math.min(alt.uebersatz || 0, L.anzahl[rl] + extra); L.sichtbar = L.anzahl[rl] - Math.max(0, uebersatz - extra);
          fertig = true; break;
        }
        var sEl = E.seiteEl(x.seite.id), rEl = rahmenEl(sEl, rid);
        if (!rEl || !sEl.offsetHeight) { delete laeufe[id]; return false; }   // Seite nicht gezeichnet oder Ansicht verborgen: alten Stand behalten
        if (sEl.classList.contains('lw-fern') && gemessen.indexOf(sEl) < 0) { sEl.classList.add('lw-misst'); gemessen.push(sEl); }
        L.start[rid] = startKey(st, L.pos, L.vorlauf);
        var letzter = i === liste.length - 1, vl = L.vorlauf;
        var m = L.pos < n || vl ? messe(rEl, st.bloecke, L.pos, eintraege, kontext, vl, !letzter) : { k: 0, teil: null, weiter: null, ueberlauf: 0 };
        var t = vl ? { vorlauf: { id: st.bloecke[vl.idx].id, versatz: vl.versatz } } : null;
        if (m.weiter) {   // die Fortsetzung füllt diesen Rahmen und geht im nächsten weiter
          t.klemme = m.weiter.versatz; L.teile[rid] = t; L.anzahl[rid] = 0;
          L.vorlauf = { idx: vl.idx, versatz: m.weiter.versatz };
          continue;
        }
        var k = m.k;
        if (L.pos < n) { var kg = F.grenze(doc, st.bloecke, L.pos, k); if (kg < k) { k = kg; m.teil = null; } }
        if (m.teil) { t = t || {}; t.schnitt = m.teil.schnitt; }
        if (letzter && m.ueberlauf) {   // K-02: abgeschnitten und als Übersatz gezählt (rotes Plus)
          extra = 1; t = t || {};
          if (vl) t.klemme = m.ueberlauf; else t.schnitt = m.ueberlauf;
        }
        if (t) L.teile[rid] = t; else delete L.teile[rid];
        L.vorlauf = m.teil ? { idx: m.teil.idx, versatz: m.teil.schnitt } : null;
        if (letzter) { L.anzahl[rid] = n - L.pos; L.sichtbar = k; }
        else { L.anzahl[rid] = k; L.pos += k; }
        if (opt.frist && i < liste.length - 1 && Date.now() - t0 > opt.frist) {   // Zeitscheibe voll: später weiter
          L.i++; weiterLaufen(id); return true;
        }
      }
      fertig = true;
    } finally { gemessen.forEach(function (s2) { s2.classList.remove('lw-misst'); }); }
    delete laeufe[id];
    var rl2 = liste[liste.length - 1].rahmen.id;
    if (uebersatz === null) uebersatz = F.rechneUebersatz(L.anzahl[rl2], L.sichtbar, extra);
    F.setze(id, L.anzahl, uebersatz, L.start, L.teile, extra);
    F.letzterLauf = { story: id, ab: L.ab, gemessen: L.i - L.ab, rahmen: liste.length };   // für Prüfungen
    var neuZeichnen = [];
    liste.forEach(function (x, j) {
      var jetzt = LW.story.anteil(doc, x.rahmen).map(function (b) { return b.id; }).join(',');
      if (jetzt !== L.vorher[j] && neuZeichnen.indexOf(x.seite.id) < 0) neuZeichnen.push(x.seite.id);
    });
    if (neuZeichnen.length) {
      if (LW.dossier && LW.dossier.vergiss) LW.dossier.vergiss();   // Seiten der Blöcke haben sich verschoben: Verzeichnis (Seitenzahlen, Abschnitte) neu
      var m = E.merkeAuswahl();
      neuZeichnen.forEach(E.zeichneSeiteNeu);
      E.setzeAuswahl(m);
      if (E.schmueckeAlle) { try { E.schmueckeAlle(null); } catch (e) { console.error('LW Fluss', e); } }   // Kopf/Fuss aller Seiten (Seitenzahlen, Abschnitte)
    }
    markiere(id, st, liste, L.sichtbar);
    zeichneTeile(id, st, liste);
    nummeriere(st, liste);
    if (st.art === 'haupt' && doc.fluss === 'an') nachfuehren(doc, st, liste);
    LW.melde('fluss-fertig', { story: id, uebersatz: F.uebersatz(id), seitenIds: neuZeichnen });
    return true;
  };
  var scheibe = typeof requestIdleCallback === 'function' ? function (fn) { requestIdleCallback(fn, { timeout: 200 }); } : function (fn) { setTimeout(fn, 16); };
  function weiterLaufen(id) {
    scheibe(function () {
      if (!laeufe[id]) return;
      try { F.verteile(id, { frist: FRIST }); } catch (e) { delete laeufe[id]; console.error('LW Fluss', e); }
      if (!laeufe[id] && LW.zustand.doc) meldeHinweise(LW.zustand.doc);
    });
  }
  var FRIST = 30;   // ms je Zeitscheibe
  /* Listen zählen über die ganze Kette weiter (der Editor nummeriert jeden Rahmen für sich, 10-editor.js nummeriereDom) */
  function nummeriere(st, liste) {
    var eintraege = st.bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; }), stelle = {};
    st.bloecke.forEach(function (b, i) { stelle[b.id] = i; });
    liste.forEach(function (x) {
      var rEl = rahmenEl(LW.editor.seiteEl(x.seite.id), x.rahmen.id);
      if (!rEl) return;
      Array.prototype.forEach.call(rEl.children, function (k) {
        var i = stelle[k.getAttribute('data-block')];
        if (i === undefined || !eintraege[i].liste || !k.hasAttribute('data-nr')) return;
        var nr = LW.listenZeichen(eintraege, i);
        if (k.getAttribute('data-nr') !== nr) k.setAttribute('data-nr', nr);
      });
    });
  }
  function meldeHinweise(doc) {
    if (!LW.hinweise || !LW.hinweise.melde) return;
    var liste = [];
    LW.story.alle(doc).forEach(function (st) {
      var u = F.uebersatz(st.id), l = u ? LW.story.rahmenListe(doc, st.id) : [];
      if (!u || !l.length) return;
      var letzt = l[l.length - 1], wort = doc.art === 'praesentation' ? 'Folie' : 'Seite';
      liste.push({ id: 'uebersatz-' + st.id, art: 'hinweis', seitenId: letzt.seite.id,
        text: wort + ' ' + (letzt.si + 1) + ': ' + (u === 1 ? 'Ein Absatz passt' : u + ' Absätze passen') + ' nicht mehr in die Rahmenkette (Übersatz).' });
    });
    var neu = JSON.stringify(liste);
    if (neu !== letzteHinweise) { letzteHinweise = neu; LW.hinweise.melde('uebersatz', liste); }   // nur bei Änderung (sonst zeichnen Listen bei jedem Tastendruck neu)
  }
  var letzteHinweise = '[]';

  /* ---------- K-03b: Seiten anlegen und leere Seiten entfernen (nur Hauptstory mit doc.fluss 'an') ----------
     Bleibt Übersatz, kommt hinter die letzte Seite der Kette eine neue Textseite (höchstens 50 je Tippschritt, dann Hinweis).
     Zeigt der letzte Rahmen nichts mehr und trägt seine Seite sonst nichts (keine weiteren Rahmen, keine Notizen), verschwindet sie.
     Die Änderung hängt sich an den letzten Schritt (⌘Z nimmt Text und Seite zusammen zurück). Geht das nicht, weil noch «Wiederholen»-Schritte
     da sind (nach Rückgängig), unterbleibt sie: ein eigener Schritt würde «Wiederholen» löschen, und das nächste Rückgängig brächte die Seite
     wieder (Runde 7, gemessen: 140 statt 90 Schritte). Eine leere Seite bleibt dann bis zur nächsten Änderung stehen. Ohne Verlauf (frisch
     geöffnet) wird sie ein eigener Schritt «Seiten nachgeführt». */
  var neuZaehler = 0, grenzeGemeldet = false;
  function aendernAngehaengt(fn) {
    var ok = LW.aendern('Seiten nachgeführt', fn, { anhaengen: true, flussAnhang: true });
    if (ok === false && !LW.verlaufStand().vor) ok = LW.aendern('Seiten nachgeführt', fn);
    return ok;
  }
  function leerBar(seite) { return (seite.rahmen || []).length === 1 && !String(seite.notizen || '').trim() && !(seite.animationen && seite.animationen.length); }
  function nachfuehren(doc, st, liste) {
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return;
    var id = st.id, u = F.uebersatz(id);
    if (u > 0) {
      if (neuZaehler >= 50) {
        if (!grenzeGemeldet) { grenzeGemeldet = true; LW.ui.toast('Der Text braucht mehr als 50 neue Seiten. Es geht weiter, sobald du wieder tippst.', 'hinweis'); }
        return;
      }
      var letzt = liste[liste.length - 1];
      var angelegt = aendernAngehaengt(function (d) {
        var s2 = d.stories[id], nach = d.seiten.map(function (x) { return x.id; }).indexOf(letzt.seite.id);
        var neu = LW.neueSeite(d, 'text'), h = neu.rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
        if (!s2 || !h || nach < 0) return;
        neu.rahmen = [h];
        delete h.bloecke; h.story = id;
        d.seiten.splice(nach + 1, 0, neu);
        if (LW.raenderFuerSeite) LW.raenderFuerSeite(d, neu);   // K-13c: Ränder des Abschnitts, zu dem die neue Seite gehört
        s2.rahmen.push(h.id);
      });
      if (angelegt !== false) neuZaehler++;   // nur gelungene Anlagen zählen: ein abgelehnter Versuch (Wiederholen-Schritte offen) ist keine neue Seite
      return;
    }
    var weg = [], anz = F.stand[id] ? F.stand[id].anzahl : {};
    for (var i = liste.length - 1; i > 0; i--) {
      var x = liste[i];
      if (F.rahmenBelegt(id, x.rahmen.id) || (anz[x.rahmen.id] || 0) > 0 || !leerBar(x.seite)) break;   // auch eine Fortsetzung (anzahl 0) belegt die Seite, sonst entstünde und verschwände die Seite im Wechsel (K-03)
      weg.push(x);
    }
    if (!weg.length) return;
    aendernAngehaengt(function (d) {
      weg.forEach(function (x) {
        var s2 = d.stories[id]; if (s2) s2.rahmen = s2.rahmen.filter(function (rid) { return rid !== x.rahmen.id; });
        d.seiten = d.seiten.filter(function (sx) { return sx.id !== x.seite.id; });
      });
      if (d.seiten.map(function (sx) { return sx.id; }).indexOf(LW.zustand.seitenId) < 0) LW.zustand.seitenId = liste[0].seite.id;
    });
  }

  /* ---------- K-03a: Textfluss je Dokument ein- und ausschalten ---------- */
  function grundFluss(an) {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.';
    if (doc.art !== 'dokument') return 'Textfluss gibt es nur in Dokumenten, nicht in Präsentationen.';
    if (doc.lernpfad) return 'Im Lernpfad-Dossier bleiben die Seiten fest.';
    var ist = !!LW.story.hauptstory(doc);
    if (an && ist) return 'Der Textfluss ist schon eingeschaltet.';
    if (!an && !ist) return 'Der Textfluss ist schon ausgeschaltet.';
    return true;
  }
  /* Übervolle Seiten (Haupttext ragt unten hinaus) messen, bevor der Fluss sie verbindet */
  function uebervoll(doc) {
    var voll = {}, E = LW.editor;
    doc.seiten.forEach(function (s) {
      var sEl = E.seiteEl(s.id), h = (s.rahmen || []).filter(function (r) { return r.rolle === 'haupt'; })[0], rEl = h && rahmenEl(sEl, h.id);
      if (!rEl) return;
      var fern = sEl.classList.contains('lw-fern'); if (fern) sEl.classList.add('lw-misst');
      if (rEl.scrollHeight - rEl.clientHeight > 2) voll[s.id] = true;
      if (fern) sEl.classList.remove('lw-misst');
    });
    return voll;
  }
  LW.befehl('fluss.einschalten', { titel: 'Textfluss einschalten', aktiv: function () { return grundFluss(true); }, ausfuehren: function () {
    var g = grundFluss(true); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var doc = LW.zustand.doc, voll = uebervoll(doc), n = Object.keys(voll).length, ok;
    neuZaehler = 0; grenzeGemeldet = false;
    try { LW.story.hauptstoryBilden(LW.story.kopie(doc), { voll: voll }); }   // erst auf einer Kopie: Grund als Hinweis, keine Änderung
    catch (e) { LW.ui.toast(e.message, 'hinweis'); return false; }
    ok = LW.aendern('Textfluss einschalten', function (d) { LW.story.hauptstoryBilden(d, { voll: voll }); });
    if (ok !== false) LW.ui.toast('Textfluss ist an: Der Text läuft über die Seiten weiter.' + (n ? ' ' + (n === 1 ? 'Eine Seite war' : n + ' Seiten waren') + ' zu voll; ihr Rest fliesst auf die nächste Seite.' : ' Jede Seite beginnt dort, wo sie vorher begann.'), 'hinweis');
    return ok !== false;
  } });
  LW.befehl('fluss.ausschalten', { titel: 'Textfluss ausschalten', aktiv: function () { return grundFluss(false); }, ausfuehren: function () {
    var g = grundFluss(false); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var ok = LW.aendern('Textfluss ausschalten', function (d) { LW.story.hauptstoryAufloesen(d); });
    if (ok !== false) LW.ui.toast('Textfluss ist aus: Jede Seite behält ihren Text als eigene Seite.', 'hinweis');
    return ok !== false;
  } });

  /* ---------- Befehle: Seitenumbruch davor, Nicht vom nächsten trennen (K-04a, Bedienung minimal) ---------- */
  function blockVon(id) { var f = LW.block(id); return f ? f.block : null; }   // LW.block liefert { block, rahmen, seite, index }
  function absaetze() {
    var E = LW.editor, a = E && E.auswahl ? E.auswahl() : null;
    return a && a.blockIds && a.blockIds.length ? a.blockIds : [];
  }
  function umschalten(feld, titel) {
    var ids = absaetze();
    if (!ids.length) { LW.ui.toast('Setze zuerst die Schreibmarke in einen Absatz.', 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var doc = LW.zustand.doc, erst = blockVon(ids[0]), neu = !LW.umbruch(doc, erst)[feld];
    return LW.aendern(titel, function (d) {
      ids.forEach(function (id) {
        var b = blockVon(id); if (!b || b.typ !== 'absatz') return;
        var u = {}; Object.keys(b.umbruch || {}).forEach(function (k) { u[k] = b.umbruch[k]; });
        u[feld] = neu; b.umbruch = u;
      });
    }) !== false;
  }
  function grundAbsatz() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.';
    return absaetze().length ? true : 'Setze zuerst die Schreibmarke in einen Absatz.';
  }
  LW.befehl('absatz.seitenumbruch', { titel: 'Seitenumbruch davor', aktiv: grundAbsatz, ausfuehren: function () { return umschalten('seiteVorher', 'Seitenumbruch davor'); } });
  LW.befehl('absatz.zusammenhalten', { titel: 'Nicht vom nächsten Absatz trennen', aktiv: grundAbsatz, ausfuehren: function () { return umschalten('keepNext', 'Nicht vom nächsten Absatz trennen'); } });
  if (LW.editor && LW.editor.kontext) LW.editor.kontext(function (a) {
    var doc = LW.zustand.doc, b = a && a.blockIds && a.blockIds.length ? blockVon(a.blockIds[0]) : null;
    if (!doc || !b || b.typ !== 'absatz') return [];
    var u = LW.umbruch(doc, b);
    return [
      { text: u.seiteVorher ? 'Seitenumbruch davor entfernen' : 'Seitenumbruch davor', aktion: function () { LW.fuehreAus('absatz.seitenumbruch'); } },
      { text: u.keepNext ? 'Vom nächsten Absatz trennen erlauben' : 'Nicht vom nächsten Absatz trennen', aktion: function () { LW.fuehreAus('absatz.zusammenhalten'); } }
    ];
  });

  /* ---------- Wann neu verteilt wird ---------- */
  /* offen[id] = true (alles messen) oder { rahmen: [ids] } (ab dem frühesten dieser Rahmen) */
  var offen = {}, alle = false, timer = null;
  F.plane = function (ids, rahmenIds) {
    if (Array.isArray(ids)) ids.forEach(function (id) {
      if (rahmenIds && rahmenIds.length && offen[id] !== true) { var o = offen[id] || (offen[id] = { rahmen: [] }); o.rahmen = o.rahmen.concat(rahmenIds); }
      else offen[id] = true;
      if (laeufe[id]) { var L = laeufe[id]; delete laeufe[id]; if (offen[id] !== true) offen[id].rahmen.push(L.liste.split(',')[L.ab] || ''); }   // angefangener Lauf: neu ab dem früheren Punkt
    }); else alle = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { F.jetzt({ frist: FRIST }); }, 0);
  };
  /* Führt alle geplanten Verteilungen sofort aus (auch für Prüfungen in der Konsole) */
  F.jetzt = function (o) {
    if (timer) { clearTimeout(timer); timer = null; }
    var doc = LW.zustand && LW.zustand.doc, auf = offen, ids = alle ? null : Object.keys(offen);
    offen = {}; alle = false;
    if (!doc || typeof document === 'undefined' || !LW.editor || !LW.editor.zeichneBlock) return;
    if (LW.editor.syncAusDom) LW.editor.syncAusDom();   // noch nicht übernommenes Tippen zuerst ins Modell, sonst ginge es beim Neuzeichnen verloren
    (ids || Object.keys(doc.stories || {})).forEach(function (id) {
      var opt = { frist: o && o.frist };
      var w = ids && auf[id];
      if (w && w !== true) {   // ab dem frühesten geänderten Rahmen
        var st = doc.stories && doc.stories[id], idx = w.rahmen.map(function (r) { return st ? st.rahmen.indexOf(r) : -1; }).filter(function (k) { return k >= 0; });
        if (idx.length) { opt.ab = Math.min.apply(null, idx); opt.schmutzAb = Math.max.apply(null, idx); } else opt.voll = true;
      } else opt.voll = true;
      delete laeufe[id];
      try { F.verteile(id, opt); } catch (e) { delete laeufe[id]; console.error('LW Fluss', e); }
    });
    meldeHinweise(doc);
  };
  /* Runde 7 (13i-anker.js): Ist noch eine Verteilung geplant oder angefangen? Dann stimmt die Lage der Absätze im DOM noch nicht. */
  F.beschaeftigt = function () { return !!timer || alle || Object.keys(offen).length > 0 || Object.keys(laeufe).length > 0; };
  /* Rahmen der Stories auf diesen Seiten: { storyId: [rahmenIds] } */
  function rahmenAuf(seitenIds) {
    var doc = LW.zustand.doc, m = {};
    if (!doc || !doc.stories) return m;
    (doc.seiten || []).forEach(function (s) {
      if (seitenIds.indexOf(s.id) < 0) return;
      (s.rahmen || []).forEach(function (r) { if (LW.story.ist(doc, r)) (m[r.story] || (m[r.story] = [])).push(r.id); });
    });
    return m;
  }
  function planeAuf(seitenIds) { var m = rahmenAuf(seitenIds), ks = Object.keys(m); ks.forEach(function (id) { F.plane([id], m[id]); }); return ks.length; }
  function storiesAuf(seitenIds) {
    var doc = LW.zustand.doc;
    if (!doc || !doc.stories) return [];
    return Object.keys(LW.story.aufSeiten(doc, seitenIds));
  }
  LW.an('text-gelesen', function (d) { neuZaehler = 0; grenzeGemeldet = false; planeAuf((d && d.seitenIds) || []); });
  LW.an('doc-geaendert', function (d) {
    var doc = LW.zustand.doc;
    if (!doc || (!doc.stories && !Object.keys(F.stand).length)) return;   // Regelfall ohne Ketten: nichts tun
    if (!d || d.kopf || !Array.isArray(d.seitenIds)) { F.plane(null); return; }
    if (Array.isArray(d.storiesGeaendert)) {   // K-03c: genau ab der Änderung. Geänderte Seiten (Rahmen, Grösse) zählen mit ihren Rahmen;
      planeAuf(d.seitenGeaendert || []);       // eine geänderte Story ohne genaue Meldung des Setters (F.ungueltig) wird ganz gemessen
      d.storiesGeaendert.forEach(function (id) { if (!(offen[id] && offen[id] !== true)) F.plane([id]); });
      if (!doc.stories) meldeHinweise(doc);
      return;
    }
    if (!planeAuf(d.seitenIds) && !doc.stories) meldeHinweise(doc);
  });
  LW.an('doc-geladen', function () { F.vergiss(); neuZaehler = 0; grenzeGemeldet = false; F.plane(null); });
  LW.an('modus', function () { F.plane(null); });
  LW.an('ansicht', function (a) { if (a === 'editor') F.plane(null); });
})();

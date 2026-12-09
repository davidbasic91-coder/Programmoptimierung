/* == 17d-bereich-auswahl.js: O-08 Auswahlbereich (registriert in O-07 LW.bereiche).
   Liste aller Objekte der aktuellen Seite (oberstes zuerst), Mehrfachauswahl (Klick, Umschalt, ⌘/Strg),
   Reihenfolge ziehen (über O.aendere, mit ⌘Z rückgängig), Sperren/Entsperren, Nach vorne/Nach hinten.
   K-08: Auge (ausblenden), Druckbar (Drucker), Umbenennen (Doppelklick) und Ebenen (13f-ebenen.js): mit Ebenen gruppiert, oberste Ebene zuerst. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var ankerId = null;

  function objekteApi() { return LW.objekte || null; }
  function istBeweglich(r) {
    var O = objekteApi();
    if (!r) return false;
    if (O && typeof O.beweglich === 'function') return O.beweglich(r);
    return r.rolle !== 'haupt';
  }
  function symbolFuer(r) {
    if (!r) return 'bausteine';
    if (r.typ === 'bild') return 'bild';
    if (r.typ === 'form') return 'formen';
    if (r.typ === 'text') return r.rolle === 'haupt' ? 'seite' : 'textbaustein';
    if (r.typ === 'schaubild') return 'organigramm';
    if (r.typ === 'diagramm') return 'diagramm-balken';
    if (r.typ === 'medium') return 'video';
    if (r.typ === 'formel') return 'formel';
    return 'bausteine';
  }
  function grundName(r) {
    if (r.rolle === 'haupt') return 'Haupttext';
    if (r.typ === 'form' && LW.formen && LW.formen.def) {
      var d = LW.formen.def(r.form);
      if (d && d.name) return d.name;
    }
    if (r.typ === 'text') return 'Textrahmen';
    if (r.typ === 'bild') return 'Bild';
    var def = LW.rahmentypen && LW.rahmentypen[r.typ];
    return (def && def.name) || 'Objekt';
  }
  function namenMap(rahmen) {
    var zaehl = {}, map = {};
    rahmen.forEach(function (r) {
      if (r.name && String(r.name).trim()) { map[r.id] = String(r.name).trim(); return; }
      if (r.rolle === 'haupt') { map[r.id] = 'Haupttext'; return; }
      var basis = grundName(r);
      zaehl[basis] = (zaehl[basis] || 0) + 1;
      map[r.id] = basis + ' ' + zaehl[basis];
    });
    return map;
  }

  /* Verschiebt einen Rahmen in seite.rahmen (oberstes = letztes Element in seite.rahmen).
     vorZiel = true bedeutet in der umgekehrten Anzeige ÜBER dem Ziel (also höherer Index in seite.rahmen). */
  function verschiebeRahmen(quelleId, zielId, vorZiel) {
    var O = objekteApi();
    if (!O || !O.aendere || !quelleId || !zielId || quelleId === zielId) return false;
    var ok = O.aendere('Reihenfolge ändern', function (liste, doc, seite) {
      var a = seite.rahmen, von = -1, zu = -1;
      for (var i = 0; i < a.length; i++) {
        if (a[i].id === quelleId) von = i;
        if (a[i].id === zielId) zu = i;
      }
      if (von < 0 || zu < 0 || von === zu) return;
      if (!istBeweglich(a[von]) || !istBeweglich(a[zu])) return;
      var bewegt = a.splice(von, 1)[0];
      var EB = LW.ebenen;
      if (EB && EB.hat(doc)) {   // Zeile einer anderen Ebene getroffen: das Objekt wechselt auf deren Ebene
        var zEb = EB.von(doc, a[zu > von ? zu - 1 : zu]).id;
        if (EB.von(doc, bewegt).id !== zEb) EB.legeAuf(doc, [bewegt], zEb);
      }
      var zielNeu = -1;
      for (var j = 0; j < a.length; j++) if (a[j].id === zielId) { zielNeu = j; break; }
      if (zielNeu < 0) { a.splice(von, 0, bewegt); return; }
      var einfuege = vorZiel ? zielNeu + 1 : zielNeu;
      a.splice(Math.max(0, Math.min(a.length, einfuege)), 0, bewegt);
    }, [quelleId]);
    if (ok && O.gewaehlt && O.gewaehlt().indexOf(quelleId) >= 0) {
      O.waehle(O.gewaehlt(), { fokus: false });
    }
    return !!ok;
  }

  function waehleEintrag(r, reihenIds, e) {
    var O = objekteApi();
    if (!O) return;
    if (!istBeweglich(r)) {
      if (O.abwaehlen) O.abwaehlen();
      var rEl = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + r.id + '"]');
      if (rEl && rEl.focus) { try { rEl.focus({ preventScroll: false }); } catch (err) { /* egal */ } }
      return;
    }
    var EB = LW.ebenen, dk = LW.zustand.doc;
    if (EB && EB.hat(dk)) {
      if (!EB.sichtbar(dk, r)) { ui.toast('Ausgeblendete Objekte lassen sich nicht wählen.', 'hinweis'); return; }
      if (EB.gesperrt(dk, r)) { ui.toast('Die Ebene «' + EB.von(dk, r).name + '» ist gesperrt.', 'hinweis'); return; }
    } else if (r.verborgen) { ui.toast('Ausgeblendete Objekte lassen sich nicht wählen.', 'hinweis'); return; }
    var gew = O.gewaehlt ? O.gewaehlt() : [];
    if (e.shiftKey && ankerId && reihenIds.indexOf(ankerId) >= 0) {
      var a = reihenIds.indexOf(ankerId), b = reihenIds.indexOf(r.id);
      if (a >= 0 && b >= 0) {
        var von = Math.min(a, b), bis = Math.max(a, b);
        var bereich = reihenIds.slice(von, bis + 1);
        O.waehle(bereich, { fokus: false });
        return;
      }
    }
    if (e.metaKey || e.ctrlKey) {
      var neu = gew.indexOf(r.id) >= 0 ? gew.filter(function (id) { return id !== r.id; }) : gew.concat([r.id]);
      ankerId = r.id;
      if (neu.length) O.waehle(neu, { fokus: false });
      else if (O.abwaehlen) O.abwaehlen();
      return;
    }
    ankerId = r.id;
    O.waehle([r.id], { fokus: false });
  }

  function fussKnopf(titel, symbol, befehlId, istAktiv) {
    var grund = LW.befehlAktiv ? LW.befehlAktiv(befehlId) : false;
    var ok = istAktiv !== undefined ? istAktiv : (grund === true);
    var b = el('button', {
      type: 'button',
      class: 'lw-knopf lw-knopf--ghost lw-auswahl-fussknopf',
      'aria-label': titel,
      'data-tipp': ok ? titel : (typeof grund === 'string' ? grund : titel),
      'data-tipp-lage': 'oben',
      'aria-disabled': ok ? null : 'true',
      data: { befehl: befehlId },
      on: {
        click: function () {
          if (!ok) {
            ui.toast(typeof grund === 'string' ? grund : 'Wähle zuerst ein Objekt.', 'hinweis');
            return;
          }
          LW.fuehreAus(befehlId);
        }
      }
    }, [ui.sym(symbol)]);
    return b;
  }

  /* ---------- Ebenen (K-08): Auge, Schloss, Namen ---------- */
  function ebenenApi() { return LW.ebenen || null; }
  var TEXT_ZU = 'Die Ebene ist gesperrt.', TEXT_AUS = 'Die Ebene ist ausgeblendet.';
  function inlineUmbenennen(span, name, speichere) {
    var inp = el('input', { type: 'text', class: 'lw-auswahl-eingabe', value: name, 'aria-label': 'Neuer Name', maxlength: '60' });
    var fertig = false;
    function ende(ja) {
      if (fertig) return; fertig = true;
      var neu = inp.value;
      if (inp.parentNode) inp.parentNode.replaceChild(span, inp);
      if (ja) speichere(neu);
    }
    inp.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); ende(true); }
      else if (e.key === 'Escape') { e.preventDefault(); ende(false); }
    });
    inp.addEventListener('click', function (e) { e.stopPropagation(); });
    inp.addEventListener('blur', function () { ende(true); });
    span.parentNode.replaceChild(inp, span);
    inp.focus(); inp.select();
  }
  function benenneObjekt(r, neu) {
    var O = objekteApi(); if (!O) return;
    neu = String(neu || '').replace(/\s+/g, ' ').trim();
    if (neu === (r.name || '')) return;
    O.aendere('Umbenennen', function (liste) { liste.forEach(function (x) { if (neu) x.name = neu; else delete x.name; }); }, [r.id]);
  }
  function setzeVerborgen(r, an) {
    var O = objekteApi(); if (!O) return;
    O.aendere(an ? 'Objekt ausblenden' : 'Objekt einblenden', function (liste, doc, seite) {
      var ids = O.logik && O.logik.mitGruppen ? O.logik.mitGruppen(seite, [r.id]) : [r.id];
      seite.rahmen.forEach(function (x) { if (ids.indexOf(x.id) >= 0) { if (an) x.verborgen = true; else delete x.verborgen; } });
    }, [r.id]);
  }
  function alleAugen(seite, doc) {
    var beweglich = seite.rahmen.filter(istBeweglich);
    var einAus = beweglich.some(function (x) { return !x.verborgen; });   // irgendwas sichtbar: alles aus, sonst alles ein
    LW.aendern(einAus ? 'Alle ausblenden' : 'Alle einblenden', function (d) {
      var s = LW.seite(seite.id);
      s.rahmen.forEach(function (x) { if (!istBeweglich(x)) return; if (einAus) x.verborgen = true; else delete x.verborgen; });
    }, { seiten: [seite.id] });
  }
  function augeKnopf(klasse, name, aus, gesperrtGrund, klick) {
    var b = el('button', {
      type: 'button', class: 'lw-auswahl-aktion lw-auswahl-auge' + (klasse ? ' ' + klasse : '') + (aus ? ' ist-aus' : ''),
      'aria-label': name + (aus ? ' einblenden' : ' ausblenden'), 'aria-pressed': aus ? 'true' : 'false',
      'aria-disabled': gesperrtGrund ? 'true' : null,
      'data-tipp': gesperrtGrund || (aus ? 'Einblenden' : 'Ausblenden'), 'data-tipp-lage': 'links',
      on: { click: function (e) { e.stopPropagation(); if (gesperrtGrund) { ui.toast(gesperrtGrund, 'hinweis'); return; } klick(); } }
    }, [ui.sym('auge')]);
    return b;
  }
  function kleinKnopf(symbol, tipp, klick, aus) {
    return el('button', {
      type: 'button', class: 'lw-auswahl-aktion', 'aria-label': tipp, 'data-tipp': aus || tipp, 'data-tipp-lage': 'links',
      'aria-disabled': aus ? 'true' : null,
      on: { click: function (e) { e.stopPropagation(); if (aus) return; klick(); } }
    }, [ui.sym(symbol)]);
  }

  function zeichne(ziel) {
    var doc = LW.zustand.doc;
    if (!doc) {
      ziel.appendChild(el('p', { class: 'lw-kachel lw-text-leise', text: 'Öffne zuerst ein Dokument.' }));
      return;
    }
    var seite = LW.seite ? LW.seite(LW.zustand.seitenId) : null;
    if (!seite) seite = doc.seiten[0];
    if (!seite) return;

    var praes = doc.art === 'praesentation';
    var wort = praes ? 'Folie' : 'Seite';
    var rahmen = Array.isArray(seite.rahmen) ? seite.rahmen : [];
    var namen = namenMap(rahmen);
    var O = objekteApi();
    var EB = ebenenApi();
    var mitEbenen = !!(EB && EB.hat(doc));
    var gew = O && O.gewaehlt ? O.gewaehlt() : [];
    var gesperrtDoc = !!LW.gesperrt();
    var aktivEbene = mitEbenen ? EB.aktiv(doc) : null;

    /* Gruppen von Objekten: ohne Ebenen eine einzige (oberstes zuerst), mit Ebenen je Ebene, oberste Ebene zuerst */
    var abschnitte = [];
    if (mitEbenen) {
      var folge = EB.zeichenfolge(doc, seite);
      doc.ebenen.slice().reverse().forEach(function (e) {
        abschnitte.push({ ebene: e, objekte: folge.filter(function (r) { return EB.von(doc, r).id === e.id; }).reverse() });
      });
    } else abschnitte.push({ ebene: null, objekte: rahmen.slice().reverse() });
    var oben = [];
    abschnitte.forEach(function (a) { oben = oben.concat(a.objekte); });
    var beweglichIds = oben.filter(istBeweglich).filter(function (r) { return !mitEbenen || (EB.sichtbar(doc, r) && !EB.gesperrt(doc, r)); }).map(function (r) { return r.id; });
    var anzahl = oben.length;

    /* Kopfinfo mit «Alle ein-/ausblenden» */
    var alleAus = rahmen.filter(istBeweglich).length > 0 && rahmen.filter(istBeweglich).every(function (x) { return x.verborgen; });
    ziel.appendChild(el('div', { class: 'lw-auswahl-kopf' }, [
      el('span', { class: 'lw-text-leise', text: (seite.musterSeite ? 'Muster «' + (LW.muster ? LW.muster.name(LW.zustand.doc, seite.musterSeite) : seite.musterSeite) + '»' : wort + ' ' + (LW.seitenNr(seite.id) + 1)) + ' · ' + anzahl + (anzahl === 1 ? ' Objekt' : ' Objekte') }),
      el('button', {
        type: 'button', class: 'lw-auswahl-auge-alle lw-w' + (alleAus ? ' ist-aus' : ''),
        'aria-label': 'Alle ein- oder ausblenden', 'aria-disabled': gesperrtDoc || !anzahl ? 'true' : null,
        'data-tipp': 'Alle ein- oder ausblenden', 'data-tipp-lage': 'links',
        on: { click: function () { if (gesperrtDoc || !anzahl) return; alleAugen(seite, doc); } }
      }, [ui.sym('auge')])
    ]));

    var listeEl = el('ul', { class: 'lw-auswahl-liste', role: 'listbox', 'aria-label': 'Objekte der ' + wort, 'aria-multiselectable': 'true' });
    var gezogenId = null;
    function aufraeumen() {
      gezogenId = null;
      Array.prototype.forEach.call(listeEl.querySelectorAll('.ist-ziel-oben, .ist-ziel-unten, .ist-gezogen, .ist-ziel-ebene'), function (x) {
        x.classList.remove('ist-ziel-oben', 'ist-ziel-unten', 'ist-gezogen', 'ist-ziel-ebene');
      });
    }

    function ebeneZeile(e, nr) {
      var zu = e.gesperrt === true, aus = e.sichtbar === false, nichtDruck = e.druck === false;
      var nameSpan = el('span', { class: 'lw-auswahl-name', text: e.name });
      var wahl = el('button', {
        type: 'button', class: 'lw-auswahl-wahl', 'aria-label': 'Ebene ' + e.name + (e.id === aktivEbene ? ', aktiv (neue Objekte kommen hierhin)' : ''),
        'data-tipp': e.id === aktivEbene ? 'Aktive Ebene: neue Objekte kommen hierhin. Doppelklick: umbenennen.' : 'Zur aktiven Ebene machen. Doppelklick: umbenennen.', 'data-tipp-lage': 'links',
        on: {
          click: function () { if (e.id !== aktivEbene) { EB.setzeAktiv(e.id); if (LW.panelNeu) LW.panelNeu(); } },
          dblclick: function (ev) {
            ev.preventDefault(); ev.stopPropagation();
            if (gesperrtDoc) return;
            var sp = wahl.querySelector('.lw-auswahl-name');
            inlineUmbenennen(sp, e.name, function (neu) { EB.umbenennen(e.id, neu); });
          }
        }
      }, [ui.sym('master'), nameSpan]);
      var n = doc.ebenen.length;
      var zeile = el('li', { class: 'lw-auswahl-zeile lw-auswahl-ebene' + (e.id === aktivEbene ? ' ist-aktiv-ebene' : '') + (aus ? ' ist-aus' : '') + (zu ? ' ist-gesperrt' : ''), role: 'presentation', data: { ebene: e.id } }, [
        wahl,
        augeKnopf('', 'Ebene ' + e.name, aus, gesperrtDoc ? LW.gesperrt() : null, function () { LW.fuehreAus('ebene.sichtbar', { id: e.id }); }),
        el('button', {
          type: 'button', class: 'lw-auswahl-aktion' + (zu ? ' ist-an' : ''), 'aria-label': 'Ebene ' + e.name + (zu ? ' entsperren' : ' sperren'), 'aria-pressed': zu ? 'true' : 'false',
          'data-tipp': zu ? 'Ebene entsperren' : 'Ebene sperren', 'data-tipp-lage': 'links',
          on: { click: function (ev) { ev.stopPropagation(); if (gesperrtDoc) return; LW.fuehreAus('ebene.sperren', { id: e.id }); } }
        }, [ui.sym('schloss')]),
        el('button', {
          type: 'button', class: 'lw-auswahl-aktion lw-auswahl-druck' + (nichtDruck ? ' ist-aus' : ''), 'aria-label': 'Ebene ' + e.name + ' druckbar', 'aria-pressed': nichtDruck ? 'false' : 'true',
          'data-tipp': nichtDruck ? 'Nicht druckbar: die Ebene fehlt in Druck und PDF. Klicken: druckbar machen.' : 'Druckbar. Klicken: aus Druck und PDF nehmen.', 'data-tipp-lage': 'links',
          on: { click: function (ev) { ev.stopPropagation(); if (gesperrtDoc) return; LW.fuehreAus('ebene.druck', { id: e.id }); } }
        }, [ui.sym('drucker')]),
        el('span', { class: 'lw-auswahl-ebene-mehr' }, [
          kleinKnopf('hoch', 'Ebene nach vorn', function () { LW.fuehreAus('ebene.hoch', { id: e.id }); }, nr === 0 ? 'Die Ebene liegt schon ganz vorn.' : null),
          kleinKnopf('runter', 'Ebene nach hinten', function () { LW.fuehreAus('ebene.runter', { id: e.id }); }, nr === n - 1 ? 'Die Ebene liegt schon ganz hinten.' : null),
          kleinKnopf('minus', 'Ebene löschen', function () { LW.fuehreAus('ebene.loeschen', { id: e.id }); }, n < 2 ? 'Mindestens eine Ebene bleibt.' : null)
        ])
      ]);
      /* Objekt auf die Ebenenzeile ziehen: legt es auf diese Ebene */
      zeile.addEventListener('dragover', function (ev) { if (!gezogenId) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; zeile.classList.add('ist-ziel-ebene'); });
      zeile.addEventListener('dragleave', function () { zeile.classList.remove('ist-ziel-ebene'); });
      zeile.addEventListener('drop', function (ev) {
        if (!gezogenId) return; ev.preventDefault();
        var q = gezogenId; aufraeumen();
        legeAufEbene(q, e.id);
      });
      return zeile;
    }

    function objektZeile(r) {
      var bew = istBeweglich(r);
      var aktiv = gew.indexOf(r.id) >= 0;
      var zu = !!r.gesperrt;
      var name = namen[r.id];
      var eb = mitEbenen ? EB.von(doc, r) : null;
      var ebAus = !!eb && eb.sichtbar === false, ebZu = !!eb && eb.gesperrt === true;
      var aus = !!r.verborgen || ebAus;

      var nameSpan = el('span', { class: 'lw-auswahl-name', text: name });
      var nameBtn = el('button', {
        type: 'button', class: 'lw-auswahl-wahl',
        'aria-label': name + (r.gruppe ? ', in einer Gruppe' : '') + (zu ? ', gesperrt' : '') + (!bew ? ', fest' : '') + (aus ? ', ausgeblendet' : '') + (ebZu ? ', Ebene gesperrt' : ''),
        on: {
          click: function (e) { waehleEintrag(r, beweglichIds, e); },
          dblclick: function (e) {
            e.preventDefault(); e.stopPropagation();
            if (!bew || gesperrtDoc) return;
            inlineUmbenennen(nameBtn.querySelector('.lw-auswahl-name'), r.name || '', function (neu) { benenneObjekt(r, neu); });
          }
        }
      }, [ui.sym(symbolFuer(r)), nameSpan, !bew ? el('span', { class: 'lw-auswahl-marke', text: 'Fest' }) : null]);

      var schlossBtn = bew ? el('button', {
        type: 'button', class: 'lw-auswahl-aktion' + (zu ? ' ist-an' : ''),
        'aria-label': zu ? name + ' entsperren' : name + ' sperren', 'aria-pressed': zu ? 'true' : 'false',
        'data-tipp': zu ? 'Entsperren' : 'Sperren', 'data-tipp-lage': 'links', 'aria-disabled': gesperrtDoc || ebZu ? 'true' : null,
        on: { click: function (e) { e.stopPropagation(); if (ebZu) { ui.toast(TEXT_ZU, 'hinweis'); return; } if (gesperrtDoc || !O) return; O.waehle([r.id], { fokus: false }); O.sperren(!zu); } }
      }, [ui.sym('schloss')]) : null;

      var augeBtn = bew ? augeKnopf('', name, !!r.verborgen, gesperrtDoc ? LW.gesperrt() : (ebAus ? TEXT_AUS : null), function () { setzeVerborgen(r, !r.verborgen); }) : null;
      if (augeBtn && ebAus) augeBtn.classList.add('ist-aus');

      var zeile = el('li', {
        class: 'lw-auswahl-zeile' + (mitEbenen ? ' ist-in-ebene' : '') + (aktiv ? ' ist-aktiv' : '') + (r.gruppe ? ' ist-gruppe' : '') + (!bew ? ' ist-fest' : '') + (zu ? ' ist-gesperrt' : '') + (aus ? ' ist-aus' : ''),
        role: 'option', 'aria-selected': aktiv ? 'true' : 'false', draggable: bew && !gesperrtDoc ? 'true' : 'false', data: { rahmen: r.id }
      }, [nameBtn, schlossBtn, augeBtn]);

      if (bew && !gesperrtDoc) {
        zeile.addEventListener('dragstart', function (e) {
          gezogenId = r.id; zeile.classList.add('ist-gezogen');
          e.dataTransfer.effectAllowed = 'move';
          try { e.dataTransfer.setData('text/plain', r.id); } catch (err) { /* egal */ }
        });
        zeile.addEventListener('dragover', function (e) {
          if (!gezogenId || gezogenId === r.id) return;
          e.preventDefault(); e.dataTransfer.dropEffect = 'move';
          var rect = zeile.getBoundingClientRect();
          Array.prototype.forEach.call(listeEl.querySelectorAll('.ist-ziel-oben, .ist-ziel-unten'), function (x) { x.classList.remove('ist-ziel-oben', 'ist-ziel-unten'); });
          zeile.classList.add(e.clientY < rect.top + rect.height / 2 ? 'ist-ziel-oben' : 'ist-ziel-unten');
        });
        zeile.addEventListener('drop', function (e) {
          if (!gezogenId || gezogenId === r.id) return;
          e.preventDefault();
          var rect = zeile.getBoundingClientRect();
          var vorZiel = e.clientY < rect.top + rect.height / 2, quelle = gezogenId;
          aufraeumen();
          verschiebeRahmen(quelle, r.id, vorZiel);
        });
        zeile.addEventListener('dragend', aufraeumen);
      }
      return zeile;
    }

    if (!oben.length && !mitEbenen) {
      ziel.appendChild(el('p', { class: 'lw-kachel lw-text-leise', text: 'Auf dieser ' + wort + ' liegen noch keine Objekte.' }));
    } else {
      abschnitte.forEach(function (a, nr) {
        if (a.ebene) listeEl.appendChild(ebeneZeile(a.ebene, nr));
        a.objekte.forEach(function (r) { listeEl.appendChild(objektZeile(r)); });
      });
      ziel.appendChild(listeEl);
    }

    /* Fussleiste: Nach vorne, Nach hinten, Sperren / Entsperren, Ebene hinzufügen (und Auswahl auf die aktive Ebene) */
    var gewRahmen = O && O.gewaehlteRahmen ? O.gewaehlteRahmen() : [];
    var alleGesperrt = gewRahmen.length > 0 && gewRahmen.every(function (r) { return !!r.gesperrt; });
    var knoepfe = [
      fussKnopf('Eine Ebene nach vorn', 'hoch', 'objekt.vor'),
      fussKnopf('Eine Ebene nach hinten', 'runter', 'objekt.zurueck'),
      fussKnopf(alleGesperrt ? 'Entsperren' : 'Sperren', 'schloss', alleGesperrt ? 'objekt.entsperren' : 'objekt.sperren'),
      fussKnopf('Ebene hinzufügen', 'plus', 'ebene.neu', true)
    ];
    if (mitEbenen) knoepfe.push(fussKnopf('Auswahl auf die aktive Ebene legen', 'master', 'ebene.auswahl-hierher'));
    ziel.appendChild(el('div', { class: 'lw-auswahl-fuss', role: 'toolbar', 'aria-label': 'Reihenfolge, Sperren und Ebenen' }, knoepfe));
  }

  /* Objekt (mit Gruppe) auf eine Ebene legen; wird obenauf der Ebene gesetzt */
  function legeAufEbene(quelleId, ebeneId) {
    var O = objekteApi(), EB = ebenenApi();
    if (!O || !EB) return false;
    return !!O.aendere('Auf Ebene legen', function (liste, doc, seite) {
      EB.legeAuf(doc, liste, ebeneId);
      var f = liste[0], i = seite.rahmen.indexOf(f);
      if (i >= 0) { seite.rahmen.splice(i, 1); seite.rahmen.push(f); }
    }, [quelleId]);
  }

  /* Bereich in O-07 registrieren (Symbol «master» aus 05-symbole.js: gestapelte Ebenen) */
  if (LW.bereiche && LW.bereiche.registriere) {
    LW.bereiche.registriere({
      id: 'auswahl',
      name: 'Auswahl',
      symbol: 'master',
      prio: 30,
      sig: true,
      zeichne: zeichne
    });
  }

  /* Befehl «Auswahlbereich» (für Layout/Anordnen, Kontextreiter und Befehlsfeld) */
  LW.befehl('auswahlbereich.zeigen', {
    titel: 'Auswahlbereich',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    gedrueckt: function () {
      var b = LW.glas && LW.glas.bereiche && LW.glas.bereiche.rechts;
      var offen = !b || b.istOffen();
      var akt = LW.bereiche && (LW.bereiche.aktuell() === 'auswahl' || LW.bereiche.gestapelt() === 'auswahl');
      return !!(offen && akt);
    },
    ausfuehren: function () {
      if (LW.bereiche) LW.bereiche.zeige('auswahl');
      else if (LW.zeigePanel) LW.zeigePanel('auswahl');
      return true;
    }
  });
})();

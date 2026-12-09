/* == 57-bausteine.js: Bausteine wiederverwenden (W30): Auswahl als Baustein sichern, Sammlung, einfügen. Besitzer: Paket D ==
   Sammlung 'bausteine' in LW.ablage: { v: 1, liste: [ { id, name, erstellt, bloecke, fussnoten, medien } ] }.
   Bilder eines Bausteins gehören dem Besitzer 'bs-<id>' (medienVerknuepfen beim Sichern, medienFreigeben beim Löschen),
   damit sie das Ursprungsdokument überleben. Mitgelieferte Bausteine sind fest im Code und nicht löschbar.
   Fremde Daten: Form prüfen, html säubern, Kaputtes verwerfen. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, D = LW.dossier;
  var MAX_BLOECKE = 40, MAX_BAUSTEINE = 200;

  /* ---------- Hilfen ---------- */
  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.zustand.doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function bearbeitenOk() { var g = grund(); if (g !== true) { ui.toast(g === 'Nur im Modus «Bearbeiten» möglich.' ? 'Bausteine lassen sich nur im Modus «Bearbeiten» einfügen.' : g, 'hinweis'); return false; } return true; }
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function blockText(b) {
    if (!b) return '';
    if (b.typ === 'absatz' || !b.typ) return D.textOhne(b.html || '');
    if (b.typ === 'tabelle') {
      var t = '';
      (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { if (!t && c && !c.weg) t = D.textOhne(c.html || ''); }); });
      return t;
    }
    var def = LW.blocktypen && LW.blocktypen[b.typ];
    try { return (def && def.text ? def.text(b) : '') || (b.typ === 'bild' ? (b.alt || '') : ''); } catch (e) { return ''; }
  }
  /* SEC-68: Im Modus «Lernende» zeigt die Vorschau nur, was Lernende sehen: ohne Blöcke und Textstellen «Nur Lehrperson» (Kasten-Lösungen zeigt blockText nie) */
  function fuerLernende(bloecke) {
    return kopie(bloecke.filter(function (b) { return b && b.fassung !== 'lehr'; })).map(function (b) {
      D.htmlStellen(b).forEach(function (st) {
        if (String(st.html).indexOf('data-lw-fassung') < 0) return;
        var h = document.createElement('template'); h.innerHTML = st.html;   // template: inert, nichts wird geladen oder ausgeführt
        Array.prototype.forEach.call(h.content.querySelectorAll('span[data-lw-fassung="lehr"]'), function (sp) { sp.remove(); });
        st.setze(h.innerHTML);
      });
      return b;
    });
  }
  function textAnfang(bloecke) {
    for (var i = 0; i < bloecke.length; i++) { var t = blockText(bloecke[i]); if (t) return kurz(t, 60); }
    return '';
  }
  function medienVon(bloecke) {
    var ids = {};
    bloecke.forEach(function (b) { if (b && typeof b.medienId === 'string' && b.medienId) ids[b.medienId] = 1; });
    return Object.keys(ids);
  }
  function fnIds(bloecke) {
    var ids = [];
    bloecke.forEach(function (b) {
      D.htmlStellen(b).forEach(function (st) {
        if (String(st.html).indexOf('data-lw-fn') < 0) return;
        var h = document.createElement('template'); h.innerHTML = LW.saeubern(st.html);
        Array.prototype.forEach.call(h.content.querySelectorAll('span[data-lw-fn]'), function (sp) { var i = sp.getAttribute('data-lw-fn'); if (i && ids.indexOf(i) < 0) ids.push(i); });
      });
    });
    return ids;
  }

  /* ---------- Fremde Daten prüfen und säubern ---------- */
  function sauberBlock(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
    var typ = b.typ || 'absatz', out;
    if (typ === 'absatz') {
      out = kopie(b); out.typ = 'absatz';
      out.html = LW.saeubern(typeof b.html === 'string' ? b.html : '');
      out.vorlage = typeof b.vorlage === 'string' && /^[\w-]{1,40}$/.test(b.vorlage) ? b.vorlage : 'standard';
      var l = b.liste;
      out.liste = l && typeof l === 'object' && (l.art === 'punkt' || l.art === 'nummer') ? { art: l.art, ebene: Math.max(0, Math.min(3, parseInt(l.ebene, 10) || 0)) } : null;
      out.ausrichtung = ['links', 'mitte', 'rechts', 'block'].indexOf(b.ausrichtung) >= 0 ? b.ausrichtung : null;
      if (+b.zeilenhoehe >= 1 && +b.zeilenhoehe <= 2.5) out.zeilenhoehe = Math.round(+b.zeilenhoehe * 100) / 100; else delete out.zeilenhoehe;   // direkter Zeilenabstand
    } else if (typ === 'tabelle') {
      if (!Array.isArray(b.zeilen) || !b.zeilen.length || !Array.isArray(b.spalten) || !b.spalten.length) return null;
      out = kopie(b);
      var ok = true;
      out.zeilen = b.zeilen.map(function (z) {
        if (!Array.isArray(z) || z.length !== b.spalten.length) { ok = false; return []; }
        return z.map(function (c) {
          if (!c || typeof c !== 'object') { ok = false; return { html: '' }; }
          if (c.weg) return { weg: true };
          return { html: LW.saeubern(typeof c.html === 'string' ? c.html : ''), cs: Math.max(1, parseInt(c.cs, 10) || 1), rs: Math.max(1, parseInt(c.rs, 10) || 1) };
        });
      });
      if (!ok) return null;
      out.spalten = b.spalten.map(function (x) { return +x > 0 ? +x : 1; });
      out.kopfzeilen = b.kopfzeilen === 1 ? 1 : 0;
    } else if (LW.blocktypen && LW.blocktypen[typ]) {
      out = kopie(b);
      if (typ === 'bild' && (typeof b.medienId !== 'string' || !b.medienId)) return null;
      if (typ === 'bild') { out.alt = typeof b.alt === 'string' ? b.alt : ''; out.b = +b.b > 0 ? +b.b : 60; out.v = +b.v > 0 ? +b.v : 0.75; }
      if (typeof out.beschriftung === 'string') out.beschriftung = out.beschriftung.slice(0, 300);
    } else return null;
    out.id = typeof b.id === 'string' && b.id ? b.id : LW.neueId('b');
    if (b.fassung === 'lehr' || b.fassung === 'lern') out.fassung = b.fassung; else delete out.fassung;
    return out;
  }
  function sauberBaustein(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    if (typeof x.id !== 'string' || !/^[\w-]{1,80}$/.test(x.id)) return null;
    if (!Array.isArray(x.bloecke) || !x.bloecke.length || x.bloecke.length > MAX_BLOECKE) return null;
    var bl = [];
    x.bloecke.forEach(function (b) { var s = sauberBlock(b); if (s) bl.push(s); });
    if (!bl.length) return null;
    var noten = {};
    if (x.fussnoten && typeof x.fussnoten === 'object' && !Array.isArray(x.fussnoten)) {
      Object.keys(x.fussnoten).forEach(function (k) { var n = x.fussnoten[k]; if (n && typeof n === 'object') noten[k] = { html: LW.saeubern(typeof n.html === 'string' ? n.html : '') }; });
    }
    return {
      id: x.id, name: kurz(typeof x.name === 'string' && x.name.trim() ? x.name : (textAnfang(bl) || 'Baustein'), 80),
      erstellt: typeof x.erstellt === 'string' ? x.erstellt.slice(0, 40) : '',
      bloecke: bl, fussnoten: noten, medien: medienVon(bl)
    };
  }
  function sauberSammlung(roh) {
    var liste = [], ids = {};
    if (roh && typeof roh === 'object' && Array.isArray(roh.liste)) {
      roh.liste.forEach(function (x) { var s = sauberBaustein(x); if (s && !ids[s.id]) { ids[s.id] = 1; liste.push(s); } });
    }
    return liste.slice(0, MAX_BAUSTEINE);
  }

  /* ---------- Sammlung laden und speichern (alles nacheinander) ---------- */
  var reihe = Promise.resolve();
  function nacheinander(fn) { var p = reihe.then(fn); reihe = p.catch(function () {}); return p; }
  function lade() {
    return LW.ablage.sammlungLaden('bausteine').then(function (roh) { return { liste: sauberSammlung(roh), fehler: null }; }, function (e) {
      /* K1 (TEST-17): Auch unlesbarer Inhalt (SyntaxError) ist ein Fehler, nicht «leer»: sonst überschreibt das nächste Sichern die beschädigte Sammlung */
      return { liste: [], fehler: (LW.fehlerText ? LW.fehlerText(e, 'Die gespeicherten Bausteine lassen sich gerade nicht lesen') : 'Die gespeicherten Bausteine lassen sich gerade nicht lesen.') };
    });
  }
  function speichere(liste) { return LW.ablage.sammlungSpeichern('bausteine', { v: 1, liste: liste }); }
  /* aendere(fn(liste) -> liste|false): lädt frisch, ändert, speichert. Gibt die neue Liste zurück oder wirft. */
  function aendereSammlung(fn) {
    return nacheinander(function () {
      return lade().then(function (s) {
        if (s.fehler) throw new Error('Die gespeicherten Bausteine lassen sich gerade nicht lesen. Es wurde nichts überschrieben.');   // der Aufrufer setzt den Satz in ui.fehler ein (s.fehler ist schon ein ganzer Fehlertext)
        var neu = fn(s.liste);
        if (neu === false) return s.liste;
        return speichere(neu).then(function () { return neu; });
      });
    });
  }

  /* ---------- Mitgelieferte Bausteine (nur aus vorhandenen Mitteln) ---------- */
  function ab(vorlage, html, extra) { var b = LW.neuerBlock(vorlage, html); if (extra) Object.keys(extra).forEach(function (k) { b[k] = extra[k]; }); return b; }
  var EINGEBAUT = [
    { id: 'mg-auftrag', name: 'Auftrag', info: 'Überschrift 3 mit nummerierten Schritten', bauen: function () {
      return [ab('u3', 'Auftrag'), ab('standard', 'Lesen Sie den Text genau.', { liste: { art: 'nummer', ebene: 0 } }), ab('standard', 'Notieren Sie Ihre Antworten auf die Fragen.', { liste: { art: 'nummer', ebene: 0 } }), ab('standard', 'Vergleichen Sie Ihre Antwort mit der Partnerin oder dem Partner.', { liste: { art: 'nummer', ebene: 0 } })];
    } },
    { id: 'mg-lernziele', name: 'Lernziele', info: 'Überschrift mit Aufzählung «Ich kann …»', bauen: function () {
      return [ab('u2', 'Lernziele'), ab('standard', 'Ich kann …', { liste: { art: 'punkt', ebene: 0 } }), ab('standard', 'Ich kann …', { liste: { art: 'punkt', ebene: 0 } }), ab('standard', 'Ich kann …', { liste: { art: 'punkt', ebene: 0 } })];
    } },
    { id: 'mg-merksatz', name: 'Merksatz', info: 'Absatz in der Vorlage «Hinweis»', bauen: function () { return [ab('hinweis', 'Merke: …')]; } },
    { id: 'mg-antwort', name: 'Antwortzeilen', info: 'Ausfüllfeld mit mehreren Zeilen', bauen: function () {
      var f = LW.neuesFeld('mehrzeilig', 'Antwort', LW.zustand.doc); f.zeilen = 4; return [f];
    }, da: function () { return typeof LW.neuesFeld === 'function'; } },
    { id: 'mg-loesung', name: 'Lösung (nur Lehrperson)', info: 'Absatz, den nur die Lehrperson sieht', bauen: function () { return [ab('standard', 'Lösung: …', { fassung: 'lehr' })]; } }
  ];
  function eingebauteListe() {
    var out = [];
    EINGEBAUT.forEach(function (e) {
      if (e.da && !e.da()) return;
      var bl; try { bl = e.bauen(); } catch (err) { console.error('LW Baustein ' + e.id, err); return; }
      out.push({ id: e.id, name: e.name, erstellt: '', bloecke: bl, fussnoten: {}, medien: [], fest: true, info: e.info });
    });
    return out;
  }

  /* ---------- Auswahl gemerkt ---------- */
  function merkeOrt() {
    E.syncAusDom();
    var a = E.auswahl(), fest = E.festGewaehlt();
    var ids = fest ? [fest] : (a.blockIds || []).slice();
    return { seitenId: a.rahmenId ? a.seitenId : LW.zustand.seitenId, rahmenId: a.rahmenId, blockIds: ids };
  }

  /* ---------- Sichern ---------- */
  function sichern(ort) {
    if (!bearbeitenOk()) return false;
    ort = ort || merkeOrt();
    E.syncAusDom();
    var doc = LW.zustand.doc, ids = ort.blockIds || [];
    if (!ids.length) { ui.toast('Setze die Schreibmarke in einen Absatz oder wähle Absätze, ein Bild oder eine Tabelle.', 'hinweis'); return false; }
    if (ids.length > MAX_BLOECKE) { ui.toast('Ein Baustein darf höchstens ' + MAX_BLOECKE + ' Blöcke haben. Du hast ' + ids.length + ' gewählt. Wähle weniger.', 'hinweis'); return false; }
    var bloecke = [];
    ids.forEach(function (id) { var f = LW.block(id); if (f && f.block) bloecke.push(kopie(f.block)); });
    if (!bloecke.length) { ui.toast('Die Auswahl gibt es nicht mehr.', 'hinweis'); return false; }
    var noten = {};
    fnIds(bloecke).forEach(function (id) { var n = doc.fussnoten && doc.fussnoten[id]; if (n) noten[id] = { html: LW.saeubern(n.html || '') }; });
    var medien = medienVon(bloecke);
    ui.eingabe('Auswahl als Baustein sichern', 'Name des Bausteins', textAnfang(bloecke) || 'Baustein', 'Sichern').then(function (name) {
      if (!name) return;
      var bs = { id: LW.neueId('bs'), name: kurz(name, 80), erstellt: LW.jetzt(), bloecke: bloecke, fussnoten: noten, medien: medien };
      var voll = false;
      return LW.ablage.medienVerknuepfen('bs-' + bs.id, medien).then(function () {
        return aendereSammlung(function (liste) {
          if (liste.length >= MAX_BAUSTEINE) { voll = true; return false; }
          return [bs].concat(liste);
        });
      }).then(function () {
        if (voll) { LW.ablage.medienFreigeben('bs-' + bs.id).catch(function () {}); ui.toast('Du hast schon ' + MAX_BAUSTEINE + ' Bausteine. Lösche zuerst einen.', 'hinweis'); return; }
        ui.toast('Baustein «' + bs.name + '» gesichert.', 'ok');
        LW.melde('bausteine-geaendert');
      });
    }).catch(function (e) { console.error('LW Baustein', e); (ui.fehler ? ui.fehler('Der Baustein liess sich nicht sichern', e) : ui.toast('Der Baustein liess sich nicht sichern.', 'fehler')); });
    return true;
  }

  /* ---------- Einfügen ---------- */
  function einfuegen(bs, ort) {
    if (!bearbeitenOk()) return Promise.resolve(false);
    E.syncAusDom();
    var doc0 = LW.zustand.doc;
    ort = ort || merkeOrt();
    var ids = medienVon(bs.bloecke);
    return LW.ablage.medienVerknuepfen(doc0.id, ids).then(function () {
      if (LW.zustand.doc !== doc0) throw new Error('Das Dokument wurde inzwischen gewechselt.');
      var ohneNoten = 0;
      var ok = LW.aendern('Baustein «' + kurz(bs.name, 40) + '» einfügen', function (doc) {
        var seite = null, rahmen = null;
        doc.seiten.forEach(function (s) { if (s.id === ort.seitenId) seite = s; });
        if (!seite) doc.seiten.forEach(function (s) { if (!seite && s.id === LW.zustand.seitenId) seite = s; });
        if (!seite) seite = doc.seiten[0];
        seite.rahmen.forEach(function (r) { if (textRahmen(r) && r.id === ort.rahmenId) rahmen = r; });
        var pos;
        if (rahmen) {
          pos = rahmen.bloecke.length;
          var letzter = ort.blockIds && ort.blockIds.length ? ort.blockIds[ort.blockIds.length - 1] : null;
          rahmen.bloecke.forEach(function (b, i) { if (b.id === letzter) pos = i + 1; });
        } else {
          ['haupt', 'inhalt'].forEach(function (rolle) { if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === rolle) rahmen = r; }); });
          if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r)) rahmen = r; });
          if (!rahmen) throw new Error('Auf dieser ' + (doc.art === 'praesentation' ? 'Folie' : 'Seite') + ' gibt es keinen Textrahmen.');
          pos = rahmen.bloecke.length;
        }
        var neu = kopie(bs.bloecke);
        neu.forEach(function (b) { if (b.typ === 'feld') b.name = '__neu_' + Math.random().toString(36).slice(2); });   // bis zur Eindeutigkeit
        if (doc.art === 'praesentation') {   // Fussnoten gibt es nur in Dokumenten: Ziffern nicht mitnehmen (sonst stünde eine Ziffer ohne Text da)
          neu.forEach(function (b) { D.htmlStellen(b).forEach(function (st) {
            if (st.html.indexOf('data-lw-fn') < 0) return;
            var h = document.createElement('div'); h.innerHTML = LW.saeubern(st.html);
            Array.prototype.forEach.call(h.querySelectorAll('span[data-lw-fn]'), function (sp) { sp.remove(); ohneNoten++; });
            st.setze(h.innerHTML);
          }); });
        }
        D.neueIds(neu, doc, bs.fussnoten || {});
        neu.forEach(function (b) {
          if (b.typ === 'absatz' || !b.typ) { if (!doc.vorlagen || !doc.vorlagen[b.vorlage]) b.vorlage = 'standard'; }
        });
        var nb = rahmen.bloecke.slice();
        Array.prototype.splice.apply(nb, [pos, 0].concat(neu));
        neu.forEach(function (b) { if (b.typ === 'feld') b.name = LW.feldName(doc, b.beschriftung || b.art, b.id); });
        var danach = nb[pos + neu.length];
        if (!danach && !LW.istTextblock(neu[neu.length - 1]) && rahmen.rolle !== 'frei') nb.push(LW.neuerBlock(LW.rahmenVorlage(rahmen)));
        rahmen.bloecke = nb;   // Story-sicher
      });
      if (ok) ui.toast('Baustein «' + kurz(bs.name, 40) + '» eingefügt.' + (ohneNoten ? ' Fussnoten gibt es nur in Dokumenten: ' + (ohneNoten === 1 ? 'Eine Fussnote wurde' : ohneNoten + ' Fussnoten wurden') + ' weggelassen.' : ''), ohneNoten ? 'hinweis' : 'ok');
      return !!ok;
    }).catch(function (e) { console.error('LW Baustein einfügen', e); (ui.fehler ? ui.fehler('Der Baustein liess sich nicht einfügen', e) : ui.toast('Der Baustein liess sich nicht einfügen.', 'fehler')); return false; });
  }

  /* ---------- Dialog ---------- */
  var dialogOffen = null, auffrischen = null;
  LW.an('bausteine-geaendert', function () { if (auffrischen) auffrischen(); });
  function zeigen() {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (dialogOffen) { try { dialogOffen.schliessen(); } catch (e) { /* egal */ } }
    var kannAendern = grund() === true;
    var ort = merkeOrt();
    var suche = el('input', { class: 'lw-eingabe', type: 'search', 'aria-label': 'Bausteine suchen', placeholder: 'Bausteine suchen', 'data-feld': 'suche' });
    var listeEl = el('div', { class: 'lw-bs-liste', role: 'list' });
    var meldung = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var stand = { eigene: [], fehler: null };

    function vorschau(bs) {
      var n = bs.bloecke.length, mitBild = bs.bloecke.some(function (b) { return b.typ === 'bild'; });
      var t = textAnfang(LW.zustand.modus === 'lernende' ? fuerLernende(bs.bloecke) : bs.bloecke);
      return (t ? '«' + t + '» · ' : '') + n + (n === 1 ? ' Block' : ' Blöcke') + (mitBild ? ' · mit Bild' : '');
    }
    function zeichne() {
      var q = suche.value.trim().toLowerCase();
      var alle = stand.eigene.concat(eingebauteListe()).filter(function (b) { return !q || b.name.toLowerCase().indexOf(q) >= 0 || vorschau(b).toLowerCase().indexOf(q) >= 0; });
      listeEl.textContent = '';
      meldung.hidden = !stand.fehler; meldung.textContent = stand.fehler || '';
      if (!alle.length) { listeEl.appendChild(ui.leer ? ui.leer({ titel: q ? 'Kein Baustein passt zur Suche' : 'Noch keine Bausteine', text: q ? 'Versuche ein anderes Wort.' : 'Sichere eine Auswahl als Baustein, dann steht sie hier bereit.', klein: true }) : el('p', { class: 'lw-text-leise', text: q ? 'Kein Baustein passt zur Suche.' : 'Noch keine Bausteine.' })); return; }
      alle.forEach(function (bs) {
        var knoepfe = [];
        var ein = ui.knopf('Einfügen', 'ghost', function () {
          if (!kannAendern) { bearbeitenOk(); return; }
          einfuegen(bs, ort).then(function (ok) { if (ok && dlg) dlg.schliessen(); });
        });
        ein.setAttribute('data-aktion', 'einfuegen');
        if (!kannAendern) ein.setAttribute('aria-disabled', 'true');
        knoepfe.push(ein);
        if (!bs.fest) {
          var um = ui.knopf('Umbenennen', 'ghost', function () {
            ui.eingabe('Baustein umbenennen', 'Neuer Name', bs.name, 'Umbenennen').then(function (n) {
              if (!n) return;
              return aendereSammlung(function (l) { l.forEach(function (x) { if (x.id === bs.id) x.name = kurz(n, 80); }); return l; }).then(function (l) { stand.eigene = l; zeichne(); });
            }).catch(function (e) { (ui.fehler ? ui.fehler('Das Umbenennen ging nicht', e) : ui.toast('Das Umbenennen ging nicht.', 'fehler')); });
          });
          um.setAttribute('data-aktion', 'umbenennen');
          var lo = ui.knopf('Löschen', 'ghost', function () {
            ui.frage('Baustein löschen', 'Soll der Baustein «' + bs.name + '» gelöscht werden? Das lässt sich nicht rückgängig machen.', 'Löschen', 'sperre').then(function (ja) {
              if (!ja) return;
              return aendereSammlung(function (l) { return l.filter(function (x) { return x.id !== bs.id; }); }).then(function (l) {
                stand.eigene = l;
                return LW.ablage.medienFreigeben('bs-' + bs.id).catch(function () {});
              }).then(function () { zeichne(); ui.toast('Baustein gelöscht.', 'ok'); });
            }).catch(function (e) { (ui.fehler ? ui.fehler('Das Löschen ging nicht', e) : ui.toast('Das Löschen ging nicht.', 'fehler')); });
          });
          lo.setAttribute('data-aktion', 'loeschen');
          knoepfe.push(um, lo);
        }
        listeEl.appendChild(el('div', { class: 'lw-bs-eintrag', role: 'listitem', 'data-baustein': bs.id, 'data-fest': bs.fest ? 'ja' : 'nein' }, [
          el('div', { class: 'lw-bs-text' }, [
            el('div', { class: 'lw-bs-name' }, [el('strong', { text: bs.name }), bs.fest ? el('span', { class: 'lw-chip', text: 'Mitgeliefert' }) : null]),
            el('div', { class: 'lw-text-leise', text: bs.fest ? (bs.info + ' · ' + vorschau(bs)) : vorschau(bs) })
          ]),
          el('div', { class: 'lw-bs-knoepfe' }, knoepfe)
        ]));
      });
    }
    suche.addEventListener('input', zeichne);
    var sichernKnopf = ui.knopf('Auswahl als Baustein sichern', 'ghost', function () {
      if (!kannAendern) { bearbeitenOk(); return; }
      var o = ort.blockIds.length ? ort : merkeOrt();
      if (sichern(o)) { /* Dialog bleibt offen, die Liste wird nach dem Sichern aufgefrischt */ }
    });
    sichernKnopf.setAttribute('data-aktion', 'sichern');
    var inhalt = el('div', { class: 'lw-feldgruppe lw-bs' }, [
      el('p', { text: 'Ein Baustein ist ein Stück Text, das du oft brauchst: zum Beispiel ein Auftrag oder ein Merksatz. Du fügst ihn mit einem Klick in jedes Dokument ein. Eigene Bausteine bleiben für alle deine Dokumente erhalten.' }),
      kannAendern ? null : el('p', { class: 'lw-text-leise', text: 'Zum Einfügen wechselst du in den Modus «Bearbeiten».' }),
      el('div', { class: 'lw-bs-kopf' }, [suche, sichernKnopf]),
      meldung, listeEl
    ]);
    var dlg = ui.dialog({
      titel: 'Bausteine', breite: 640, klasse: 'lw-dialog--bausteine', inhalt: inhalt, ohneEnter: true,
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }],
      beimSchliessen: function () { dialogOffen = null; auffrischen = null; }
    });
    dialogOffen = dlg;
    function laden() { return lade().then(function (s) { stand.eigene = s.liste; stand.fehler = s.fehler || null; zeichne(); }); }
    auffrischen = laden;
    zeichne(); laden();
    return true;
  }

  LW.befehl('bausteine.zeigen', {
    titel: 'Bausteine', funktion: 'W30', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () { return zeigen(); }
  });
  LW.befehl('baustein.speichern', {
    titel: 'Auswahl als Baustein sichern', aktiv: grund,
    ausfuehren: function () { return sichern(); }
  });

  LW.bausteine = { laden: lade, eingebaute: eingebauteListe, MAX_BLOECKE: MAX_BLOECKE, MAX_BAUSTEINE: MAX_BAUSTEINE };
  LW.funktionEcht('W30', 'bausteine.zeigen');
})();

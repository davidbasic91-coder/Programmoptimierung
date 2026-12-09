/* == 48-lp-import-arten.js: Bausteinarten des Lernpfad-Imports (Port von arten_a.py, arten_b.py, b_raster.py, b_navigation.py aus Davids Basic Skills Studio). ==
   Wird von 48-lp-import.js benutzt (lädt vor ihr und legt nur die Fabrik LW._lpArten ab; die Hauptdatei ruft sie mit ihren Hilfen auf). Eigener Code von David (Erlaubnis 27.11.2026). == */
(function () {
  'use strict';
  window.LW._lpArten = function (X) {
    var V = X.V, Verlust = X.Verlust, Node = X.Node, kinder = X.kinder, leer = X.leer, erwarte = X.erwarte, nurAttrs = X.nurAttrs, nurText = X.nurText, mm = X.mm, laeufe = X.laeufe, text = X.text;
    var eq = X.eq, hat = X.hat, trim = X.trim, pyListe = X.pyListe, lstripHash = X.lstripHash, bildAusSrc = X.bildAusSrc, bildSymbol = X.bildSymbol;
    var PARSER = {};
    function cls(n) { return n.cls; }
    function inL(c, liste) { return liste.some(function (l) { return eq(c, l); }); }
    function nurErste(c, w) { return c.length >= 1 && c[0] === w; }

    /* ================= arten_a.py: Text und Kästen ================= */
    var DIV_ABSATZ = ['intro', 'more', 'example', 'finish', 'open'], LEGENDE_TOENE = ['w', 'wi', 'a', 'lo'], LISTE = { art: 'aufzaehlung', ebene: 1 };
    function artVonA(n) {
      var c = n.cls;
      if (n.tag === 'p' && inL(c, [[], ['small'], ['cap'], ['wa-lead'], ['wc-lead'], ['zcap']])) return 'paragraph';
      if (n.tag === 'div' && c.length && DIV_ABSATZ.indexOf(c[0]) >= 0 && (c.length === 1 || eq(c, ['example', 'ex2']))) return 'paragraph';
      if (n.tag === 'div' && inL(c, [['ww-top'], ['story-h'], ['nachhead']])) return 'heading_variante';
      if (n.tag === 'div' && inL(c, [['src'], ['thsrc']])) return 'src';
      if (n.tag === 'div' && eq(c, ['kopf'])) return 'kopf';
      if (n.tag === 'div' && eq(c, ['merken'])) return 'merken';
      if (n.tag === 'div' && inL(c, [['keyline'], ['key'], ['minikey']])) return 'keyline';
      if (n.tag === 'div' && eq(c, ['kq'])) return 'kq';
      if ((n.tag === 'div' && inL(c, [['chips'], ['chips', 'four-c'], ['legend'], ['lit']])) || (n.tag === 'ol' && eq(c, ['six']))) return 'list';
      return null;
    }
    function abstandVor(n, props) {
      var stil = n.attrs.style;
      if (stil === undefined || stil === null) return;
      var m = /^margin-top:([^;]+);?$/.exec(trim(stil));
      if (!m) throw V('Stil «' + stil + '» hat keinen Wert im Format');
      props.abstand_mm = { vor: mm(m[1]) };
    }
    function nachSymbol(seite, nodes) {
      if (!nodes.length || nodes[0].tag !== 'svg') throw V('Symbol am Anfang erwartet');
      var symbol = seite.k.symbol(nodes[0]), rest = nodes.slice(1);
      if (!rest.length || rest[0].tag !== '#text' || rest[0].text.charAt(0) !== ' ' || !trim(rest[0].text.slice(1))) throw V('nach dem Symbol fehlt der Text mit einem Leerzeichen davor');
      rest[0] = new Node('#text', {}, rest[0].parent, rest[0].text.slice(1));
      return [symbol, rest];
    }
    function absatz(nodes, k, extra) { return Object.assign({}, extra || {}, { laeufe: laeufe(nodes, k) }); }
    function kinderGenau(n, tag) {
      var ks = kinder(n);
      ks.forEach(function (x) { if (x.tag !== tag) throw V('Kind <' + x.name() + '> in <' + n.name() + '>, erwartet nur <' + tag + '>'); nurAttrs(x, []); });
      return ks;
    }
    PARSER.paragraph = function (seite, n) {
      var props = {};
      if (n.tag === 'p') {
        nurAttrs(n, ['class', 'style']);
        if (n.cls.length) props.variante = n.cls.slice();
        abstandVor(n, props);
        props.text = text(n, seite.k);
      } else if (eq(n.cls, ['intro'])) {
        nurAttrs(n, ['class']);
        var ps = kinder(n);
        if (ps.length < 2 || ps.some(function (p) { return p.tag !== 'p'; }) || !eq(ps[0].cls, ['lead']) || ps.slice(1).some(function (p) { return p.cls.length; }))
          throw V('Aufbau von div.intro: ' + pyListe(ps.map(function (p) { return p.name(); })) + ' (erwartet p.lead, dann p)');
        nurAttrs(ps[0], ['class']);
        ps.slice(1).forEach(function (p) { nurAttrs(p, []); });
        props.variante = ['intro'];
        props.lead = text(ps[0], seite.k);
        props.text = { absaetze: ps.slice(1).map(function (p) { return absatz(p.children, seite.k); }) };
      } else {
        nurAttrs(n, ['class']);
        props.variante = n.cls.slice();
        var b = n.children.length ? n.children[0] : null;
        if (b === null || b.tag !== 'b') throw V('<' + n.name() + '> beginnt nicht mit dem fetten Vorspann <b>');
        nurAttrs(b, []);
        props.titel = text(b, seite.k);
        props.text = text(n.children.slice(1), seite.k);
      }
      return { id: seite.bid('para'), art: 'paragraph', props: props };
    };
    function ueber(seite, over) {
      nurAttrs(over, ['class']);
      var sr = nachSymbol(seite, over.children);
      return [sr[0], text(sr[1], seite.k)];
    }
    PARSER.heading_variante = function (seite, n) {
      nurAttrs(n, ['class']);
      var variante = n.cls[0], props;
      if (variante === 'story-h') props = { variante: variante, text: text(n, seite.k) };
      else if (variante === 'ww-top') {
        var ld = erwarte(n, ['div', 'div.date']), links = ld[0], datum = ld[1];
        nurAttrs(links, []); nurAttrs(datum, ['class']);
        if (!eq(datum.cls, ['date'])) throw V('Datum mit Klasse ' + pyListe(datum.cls));
        var oh = erwarte(links, ['div.over', 'h1']), over = oh[0], h1 = oh[1];
        if (!eq(over.cls, ['over'])) throw V('Überzeile mit Klasse ' + pyListe(over.cls));
        nurAttrs(h1, []);
        var su = ueber(seite, over);
        props = { variante: variante, ebene: 1, ueber: su[1], text: text(h1, seite.k), datum: text(datum, seite.k), symbole: { symbol: su[0] } };
      } else {
        var ohp = erwarte(n, ['div.over', 'h1', 'p']), over2 = ohp[0], h12 = ohp[1], p = ohp[2];
        if (!eq(over2.cls, ['over'])) throw V('Überzeile mit Klasse ' + pyListe(over2.cls));
        nurAttrs(h12, []); nurAttrs(p, []);
        var su2 = ueber(seite, over2);
        props = { variante: variante, ebene: 1, ueber: su2[1], text: text(h12, seite.k), zusatz: text(p, seite.k), symbole: { symbol: su2[0] } };
      }
      return { id: seite.bid('hv'), art: 'heading', props: props };
    };
    PARSER.src = function (seite, n) { nurAttrs(n, ['class']); return { id: seite.bid('src'), art: 'src', props: { variante: n.cls[0], text: text(n, seite.k) } }; };
    PARSER.kopf = function (seite, n) { nurAttrs(n, ['class']); return { id: seite.bid('kopf'), art: 'kopf', props: { text: text(n, seite.k) } }; };
    PARSER.merken = function (seite, n) {
      nurAttrs(n, ['class']);
      var bd = erwarte(n, ['b', 'div']), b = bd[0], div = bd[1];
      if (div.cls.length) throw V('Merken-Text mit Klasse ' + pyListe(div.cls));
      nurAttrs(b, []); nurAttrs(div, []);
      return { id: seite.bid('merken'), art: 'merken', props: { beschriftungen: { merken: text(b, seite.k) }, text: text(div, seite.k) } };
    };
    PARSER.keyline = function (seite, n) {
      nurAttrs(n, ['class']);
      var variante = n.cls[0], props = { variante: variante };
      if (variante === 'keyline') {
        var sr = nachSymbol(seite, n.children);
        props.text = text(sr[1], seite.k);
        props.symbole = { symbol: sr[0] };
      } else {
        var tag = variante === 'key' ? 'div' : 'small', ks = n.children, quelle = ks.length && ks[ks.length - 1].tag === tag ? ks[ks.length - 1] : null;
        if (quelle === null && variante === 'minikey') throw V('div.minikey ohne <small> mit der Quelle');
        props.text = text(quelle !== null ? ks.slice(0, -1) : ks, seite.k);
        if (quelle !== null) {
          if (variante === 'key' && !eq(quelle.cls, ['ks'])) throw V('Quelle des Kernsatzes mit Klasse ' + pyListe(quelle.cls));
          nurAttrs(quelle, variante === 'key' ? ['class'] : []);
          props.quelle = text(quelle, seite.k);
        }
      }
      return { id: seite.bid('key'), art: 'keyline', props: props };
    };
    PARSER.kq = function (seite, n) {
      nurAttrs(n, ['class']);
      var lb = erwarte(n, ['span.kq-l', 'b']), label = lb[0], b = lb[1];
      if (!eq(label.cls, ['kq-l'])) throw V('Beschriftung der Kernfrage mit Klasse ' + pyListe(label.cls));
      nurAttrs(label, ['class']); nurAttrs(b, []);
      var sr = nachSymbol(seite, label.children);
      return { id: seite.bid('kq'), art: 'kq', props: { beschriftungen: { kernfrage: text(sr[1], seite.k) }, text: text(b, seite.k), symbole: { symbol: sr[0] } } };
    };
    function chip(seite, span) {
      var nodes = span.children;
      if (nodes.length && nodes[0].tag === 'svg') {
        var sr = nachSymbol(seite, nodes);
        return { absaetze: [{ laeufe: [{ symbol: sr[0] }].concat(laeufe(sr[1], seite.k)) }] };
      }
      return text(span, seite.k);
    }
    PARSER.list = function (seite, n) {
      nurAttrs(n, ['class']);
      var k = seite.k, props = { variante: n.cls.slice() };
      if (n.tag === 'ol') props.eintraege = kinderGenau(n, 'li').map(function (li) { return text(li, k); });
      else if (n.cls[0] === 'chips') props.eintraege = kinderGenau(n, 'span').map(function (sp) { return chip(seite, sp); });
      else if (eq(n.cls, ['legend'])) {
        var koepfe = [], eintraege = [];
        kinder(n).forEach(function (d) {
          if (d.tag !== 'div' || d.cls.length !== 1 || LEGENDE_TOENE.indexOf(d.cls[0]) < 0) throw V('Eintrag der Legende <' + d.name() + '>');
          nurAttrs(d, ['class']);
          var ton = d.cls[0], b = d.children.length ? d.children[0] : null;
          if (b === null || b.tag !== 'b') throw V('Eintrag der Legende beginnt nicht mit <b>');
          nurAttrs(b, []);
          var ico = b.children.length ? b.children[0] : null;
          if (ico === null || ico.tag !== 'span' || !eq(ico.cls, ['ico', ton])) throw V('Symbol der Legende nicht als span.ico.' + ton);
          nurAttrs(ico, ['class']);
          var svg = erwarte(ico, ['svg'])[0];
          koepfe.push({ ton: ton, titel: text(b.children.slice(1), k), symbol: k.symbol(svg) });
          eintraege.push(text(d.children.slice(1), k));
        });
        props.koepfe = koepfe; props.eintraege = eintraege;
      } else {
        var ein = [], spalten = [];
        kinder(n).forEach(function (spalte) {
          if (spalte.tag !== 'div') throw V('Spalte der Literaturliste <' + spalte.name() + '>');
          nurAttrs(spalte, []);
          var teile = kinder(spalte);
          if (!teile.length || teile.length % 2) throw V('Literaturliste: Gruppen aus <b> und <ul> erwartet');
          for (var i = 0; i < teile.length; i += 2) {
            var b = teile[i], ul = teile[i + 1];
            if (b.tag !== 'b' || ul.tag !== 'ul') throw V('Literaturliste: <' + b.name() + '>, <' + ul.name() + '> statt <b>, <ul>');
            nurAttrs(b, []); nurAttrs(ul, []);
            var absaetze = [{ laeufe: laeufe(b.children, k, { fett: true }) }];
            kinderGenau(ul, 'li').forEach(function (li) { absaetze.push(absatz(li.children, k, { format: { liste: Object.assign({}, LISTE) } })); });
            ein.push({ absaetze: absaetze });
          }
          spalten.push(teile.length / 2);
        });
        props.eintraege = ein; props.spalten = spalten;
      }
      return { id: seite.bid('list'), art: 'list', props: props };
    };

    /* ================= b_raster.py: Tabellen, Kacheln, Ketten, Skala, Reflexion, Geschichte, Karten ================= */
    var STIL_MM = /^margin-top:(\d*\.?\d+mm);?$/;
    function abstandAusStil(n, props) {
      var stil = n.attrs.style;
      if (stil === undefined || stil === null) return;
      var m = STIL_MM.exec(trim(stil));
      if (!m) throw V('Stil «' + stil + '» hat keinen Wert im Format');
      props.abstand_mm = { vor: mm(m[1]) };
    }
    function ohneLeerraumVorne(nodes) { var i = 0; while (i < nodes.length && leer(nodes[i])) i++; return nodes.slice(i); }
    var TABELLEN = { tw: ['standard', ['cmp', 'half', 'ls']], gl: ['gl', []], up: ['up', []], ampel: ['ampel', []], 'wc-t': ['wc', ['six']] };
    var AMPEL_ZEILEN = ['gr', 'ge', 'or', 'ro'];
    function eindeutig(a) { return a.every(function (x, i) { return a.indexOf(x) === i; }); }
    function istTabelle(n) {
      var c = n.cls;
      return n.tag === 'table' && c.length > 0 && hat(TABELLEN, c[0]) && c.slice(1).every(function (x) { return TABELLEN[c[0]][1].indexOf(x) >= 0; }) && eindeutig(c.slice(1));
    }
    function zelle(seite, td, stil, kopf, c) {
      var z = {};
      if (td.cls.length) {
        var erlaubt = stil === 'up' && !kopf ? ['tn'] : stil === 'wc' ? ['num'] : [];
        if (!td.cls.every(function (x) { return erlaubt.indexOf(x) >= 0; })) throw V('Zelle mit Klasse ' + pyListe(td.cls));
        z.variante = td.cls.slice();
        nurAttrs(td, ['class']);
      } else nurAttrs(td, []);
      var nodes = td.children.slice();
      if (stil === 'ampel' && !kopf && c === 0) {
        if (!nodes.length || nodes[0].tag !== 'span' || Object.keys(nodes[0].attrs).length || nodes[0].children.length) throw V('Ampel-Zeile ohne Farbpunkt am Anfang');
        nodes = nodes.slice(1);
      }
      var elems = nodes.filter(function (x) { return x.tag !== '#text'; }), spans = elems.filter(function (x) { return x.tag === 'span'; });
      if (spans.length) {
        var letzte = elems[elems.length - 1];
        if (spans.length === 1 && letzte === spans[0] && eq(letzte.cls, ['small']) && nodes[nodes.length - 1] === letzte) {
          nurAttrs(letzte, ['class']);
          z.unterzeile = text(letzte, seite.k);
          nodes = nodes.slice(0, -1);
        } else if (nodes.length === 1 && spans.length === 1 && eq(spans[0].attrs, { style: 'font-weight:400' })) {
          z.schriftgewicht = 400;
          nodes = spans[0].children.slice();
        } else throw V('Zelle mit span in unbekannter Form');
      }
      z.text = text(nodes, seite.k);
      return z;
    }
    PARSER.irb_table = function (seite, n) {
      nurAttrs(n, ['class']);
      var stil = TABELLEN[n.cls[0]][0], variante = n.cls.slice(1), zeilen = [], kopf = 0;
      kinder(n).forEach(function (tr, r) {
        if (tr.tag !== 'tr') throw V('Kind der Tabelle ist kein tr');
        var zeile = {};
        if (tr.cls.length) {
          if (stil !== 'ampel' || tr.cls.length !== 1 || AMPEL_ZEILEN.indexOf(tr.cls[0]) < 0) throw V('Tabellenzeile mit Klasse ' + pyListe(tr.cls));
          zeile.variante = tr.cls.slice();
          nurAttrs(tr, ['class']);
        } else nurAttrs(tr, []);
        var tds = kinder(tr), alleTh = tds.every(function (x) { return x.tag === 'th'; });
        if (alleTh && r !== kopf) throw V('Kopfzeile nach einer Inhaltszeile');
        if (alleTh && Object.keys(zeile).length) throw V('Kopfzeile mit Klasse');
        var zellen = [];
        tds.forEach(function (td, c) {
          if ((td.tag !== 'th' && td.tag !== 'td') || (td.tag === 'th') !== alleTh) throw V('Tabellenzelle <' + td.tag + '> an dieser Stelle');
          zellen.push(zelle(seite, td, stil, alleTh, c));
        });
        if (alleTh) kopf++;
        zeilen.push(Object.assign({ zellen: zellen }, zeile));
      });
      var breiten = {}; zeilen.forEach(function (z) { breiten[z.zellen.length] = 1; });
      if (!zeilen.length || Object.keys(breiten).length !== 1) throw V('Zeilen mit verschieden vielen Zellen');
      var props = { stil: stil, variante: variante, kopfzeilen: kopf, spalten: zeilen[0].zellen.map(function () { return { breite: null }; }), zeilen: zeilen };
      return { id: seite.bid(n.cls[0].replace(/-/g, '')), art: 'table', props: props };
    };
    var KACHEL_BEHAELTER = [['grid3c'], ['grid3c', 'g6'], ['grid3i'], ['grid4'], ['grid4', 'g4s'], ['two-c'], ['laws'], ['rb'], ['rb', 'solo'], ['three', 'ic3']];
    function istKacheln(n) { return n.tag === 'div' && inL(n.cls, KACHEL_BEHAELTER); }
    function kachel(seite, d, i) {
      if (d.tag !== 'div') throw V('Kachel ' + i + ' ist <' + d.tag + '>');
      var ka = {};
      if (d.cls.length) {
        if (!eq(d.cls, ['tile'])) throw V('Kachel mit Klasse ' + pyListe(d.cls));
        ka.variante = ['tile'];
        nurAttrs(d, ['class']);
      } else nurAttrs(d, []);
      var nodes = ohneLeerraumVorne(d.children.slice());
      if (nodes.length && nodes[0].tag === 'svg') { ka.symbol = seite.k.symbol(nodes[0]); nodes = nodes.slice(1); }
      if (!nodes.length || nodes[0].tag !== 'b') throw V('Kachel ' + i + ' ohne Titel (b)');
      nurAttrs(nodes[0], []);
      ka.titel = text(nodes[0], seite.k);
      var rest = nodes.slice(1);
      if (rest.length && rest[rest.length - 1].tag === 'ul') {
        var ul = rest[rest.length - 1];
        if (!eq(ul.cls, ['mini'])) throw V('Liste in der Kachel mit Klasse ' + pyListe(ul.cls));
        nurAttrs(ul, ['class']);
        ka.liste = kinder(ul).map(function (li) {
          if (li.tag !== 'li') throw V('Kind von ul.mini ist kein li');
          nurAttrs(li, []);
          return text(li, seite.k);
        });
        rest = rest.slice(0, -1);
      }
      if (rest.length) ka.text = text(rest, seite.k);
      return ka;
    }
    PARSER.irb_tiles = function (seite, n) {
      nurAttrs(n, ['class', 'style']);
      var props = { variante: n.cls.slice(), kacheln: kinder(n).map(function (d, i) { return kachel(seite, d, i); }) };
      abstandAusStil(n, props);
      if (!props.kacheln.length) throw V('Kachelgruppe ohne Kacheln');
      return { id: seite.bid('tiles'), art: 'tiles', props: props };
    };
    var KETTEN = { flowh: [[], true], flow4: [[], false], introflow: [['tn'], true] };
    function istKette(n) { return n.tag === 'div' && n.cls.length === 1 && hat(KETTEN, n.cls[0]); }
    PARSER.irb_kette = function (seite, n) {
      nurAttrs(n, ['class']);
      var variante = n.cls[0], marke_klasse = KETTEN[variante][0], mitPfeil = KETTEN[variante][1], ks = kinder(n);
      var divs = mitPfeil ? ks.filter(function (_, i) { return i % 2 === 0; }) : ks, pfeile = mitPfeil ? ks.filter(function (_, i) { return i % 2 === 1; }) : [];
      if (mitPfeil && pfeile.length !== divs.length - 1) throw V('Kette: Pfeile und Glieder wechseln sich nicht ab');
      var props = { variante: variante, glieder: [] }, pfeilText = null;
      pfeile.forEach(function (p) {
        if (p.tag !== 'i') throw V('Kette: <' + p.tag + '> statt Pfeil');
        nurAttrs(p, []);
        var s = nurText(p);
        if (pfeilText !== null && s !== pfeilText) throw V('Kette: verschiedene Pfeile');
        pfeilText = s;
      });
      if (pfeile.length) props.beschriftungen = { pfeil: text(pfeile[0], seite.k) };
      divs.forEach(function (d, i) {
        if (d.tag !== 'div') throw V('Kette: Glied ' + i + ' ist <' + d.tag + '>');
        var glied = {};
        if (d.cls.length) {
          if (!eq(d.cls, ['hi'])) throw V('Glied mit Klasse ' + pyListe(d.cls));
          glied.hervorgehoben = true;
          nurAttrs(d, ['class']);
        } else nurAttrs(d, []);
        var nodes = ohneLeerraumVorne(d.children.slice());
        if (!nodes.length || nodes[0].tag !== 'span' || !eq(nodes[0].cls, marke_klasse)) throw V('Glied ' + i + ' ohne Marke');
        nurAttrs(nodes[0], marke_klasse.length ? ['class'] : []);
        var marke = nurText(nodes[0]);
        if (marke !== String(i + 1)) glied.marke = text(nodes[0], seite.k);
        nodes = nodes.slice(1);
        if (nodes.length && nodes[0].tag === 'b') { nurAttrs(nodes[0], []); glied.titel = text(nodes[0], seite.k); nodes = nodes.slice(1); }
        glied.text = text(nodes, seite.k);
        props.glieder.push(glied);
      });
      return { id: seite.bid('kette'), art: 'kette', props: props };
    };
    PARSER.irb_scale = function (seite, n) {
      nurAttrs(n, ['class']);
      var stufen = kinder(n).map(function (d) {
        if (d.tag !== 'div') throw V('Kind von div.scale ist kein div');
        nurAttrs(d, []);
        var nodes = d.children.slice();
        if (!nodes.length || nodes[0].tag !== 'b') throw V('Stufe ohne Titel');
        nurAttrs(nodes[0], []);
        return { titel: text(nodes[0], seite.k), text: text(nodes.slice(1), seite.k) };
      });
      return { id: seite.bid('scale'), art: 'scale', props: { stufen: stufen } };
    };
    PARSER.irb_refl = function (seite, n) {
      nurAttrs(n, ['class']);
      var eintraege = [], felder = [];
      kinder(n).forEach(function (d, i0) {
        var i = i0 + 1;
        if (d.tag !== 'div') throw V('Kind von div.refl ist kein div');
        nurAttrs(d, []);
        var nodes = d.children.slice(), ta = nodes.length ? nodes[nodes.length - 1] : null;
        if (ta === null || ta.tag !== 'textarea' || !eq(ta.cls, ['tf']) || ta.children.length) throw V('Reflexionsfeld ohne leeres textarea.tf am Ende');
        var ak = Object.keys(ta.attrs).sort();
        if (!eq(ak, ['aria-label', 'class'])) throw V('Antwortfeld mit Attributen ' + pyListe(ak));
        var fid = ta.attrs['aria-label'] === 'Ihre Antwort' ? 'f_r' + i : 'f_' + i;
        felder.push({ id: fid, typ: 'text' });
        eintraege.push({ beschriftung: text(nodes.slice(0, -1), seite.k), feld: fid });
      });
      return { id: seite.bid('refl'), art: 'refl', props: { eintraege: eintraege }, felder: felder };
    };
    PARSER.irb_story = function (seite, n) {
      nurAttrs(n, ['class']);
      if (n.cls.some(function (c) { return ['story', 'rev', 'fl'].indexOf(c) < 0; }) || n.cls[0] !== 'story' || !eindeutig(n.cls)) throw V('Geschichte mit Klasse ' + pyListe(n.cls));
      var ks = kinder(n), mehrere = ks.length === 2 && ks[1].tag === 'div';
      var ir = erwarte(n, ['img', mehrere ? 'div' : 'p']), img = ir[0], rest = ir[1];
      nurAttrs(img, ['src', 'alt']); nurAttrs(rest, []);
      if (img.cls.length) throw V('Bild der Geschichte mit Klasse');
      var props = { bild: { asset: seite.k.assets.add(bildAusSrc(img.attrs.src)) }, alt: img.attrs.alt || '' };
      if (mehrere) {
        var absaetze = kinder(rest);
        if (!absaetze.length || absaetze.some(function (p) { return p.tag !== 'p'; })) throw V('Geschichte: der div enthält mehr als Absätze');
        absaetze.forEach(function (p) { nurAttrs(p, []); });
        props.text = { absaetze: absaetze.map(function (p) { return { laeufe: laeufe(p.children, seite.k) }; }) };
        props.absaetze_in_div = true;
      } else props.text = text(rest, seite.k);
      if (n.cls.slice(1).length) props.variante = n.cls.slice(1);
      return { id: seite.bid('story'), art: 'story', props: props };
    };
    var TEILE = { qa: ['kopf', 'frage', 'text', 'feld'], cards: ['kopf', 'text', 'feld'], begr: ['kopf', 'titel', 'text'], ev: ['titel', 'hinweis', 'marke'], take: ['titel', 'text'], six2: ['kopf', 'text'],
      'wc-three': ['titel', 'text'], minis: ['text'], grid3c: ['titel', 'text'], 'wa-scale': ['text'], 'wc-smart': ['titel', 'text'] };
    var KARTEN_KLASSEN = [['qa'], ['qa', 't56'], ['cards'], ['cards', 'three-steps'], ['begr'], ['ev'], ['ev', 'c9'], ['ev', 'zwide'], ['take'], ['take', 'three'], ['six2'], ['grid3c', 't56'], ['wa-scale'], ['wc-smart'],
      ['wc-three', 'nic'], ['wc-three', 'g', 'nic'], ['minis', 'c2'], ['minis', 'c3'], ['qa', 'q3'], ['qa', 'q2'], ['qa', 't56b'], ['qa', 't56b', 't56c']];
    var KARTEN_TITEL = { ev: 'p' }, B_ALS_BLOCK = ['begr', 'take', 'grid3c'];
    function istKarten(n) { return n.tag === 'div' && inL(n.cls, KARTEN_KLASSEN); }
    function hatStrong(nodes) { return nodes.some(function (n) { return n.iter().some(function (x) { return x.tag === 'strong'; }); }); }
    function karte(seite, d, i, stil, nr) {
      var teile = TEILE[stil];
      if (d.tag !== 'div') throw V('Karte ' + i + ' ist <' + d.tag + '>');
      nurAttrs(d, []);
      var nodes = ohneLeerraumVorne(d.children.slice());
      while (nodes.length && leer(nodes[nodes.length - 1])) nodes = nodes.slice(0, -1);
      var ka = {}, felder = [];
      if (teile.indexOf('kopf') >= 0 && nodes.length && nodes[0].tag === 'span' && !nodes[0].cls.length) { nurAttrs(nodes[0], []); ka.kopf = text(nodes[0], seite.k); nodes = nodes.slice(1); }
      if (teile.indexOf('frage') >= 0 && nodes.length && nodes[0].tag === 'i' && eq(nodes[0].cls, ['qt'])) { nurAttrs(nodes[0], ['class']); ka.frage = text(nodes[0], seite.k); nodes = nodes.slice(1); }
      if (teile.indexOf('titel') >= 0 && nodes.length && nodes[0].tag === (hat(KARTEN_TITEL, stil) ? KARTEN_TITEL[stil] : 'b') && !nodes[0].cls.length) { nurAttrs(nodes[0], []); ka.titel = text(nodes[0], seite.k); nodes = nodes.slice(1); }
      if (teile.indexOf('feld') >= 0 && nodes.length && nodes[nodes.length - 1].tag === 'textarea') {
        var ta = nodes[nodes.length - 1];
        if (!eq(ta.cls, ['tf']) || ta.children.length || !eq(Object.keys(ta.attrs).sort(), ['aria-label', 'class'])) throw V('Antwortfeld mit anderem Aufbau als leeres textarea.tf mit aria-label');
        ka.feld = 'f_' + nr;
        if (ta.attrs['aria-label'] !== 'Ihre Antwort') ka.aria = ta.attrs['aria-label'];
        felder.push({ id: ka.feld, typ: 'text' });
        nodes = nodes.slice(0, -1);
      }
      if (teile.indexOf('marke') >= 0 && nodes.length && nodes[nodes.length - 1].tag === 'span' && inL(nodes[nodes.length - 1].cls, [['yes'], ['no'], ['part']])) {
        var sp = nodes[nodes.length - 1];
        nurAttrs(sp, ['class']);
        ka.marke = { ton: sp.cls[0], text: text(sp, seite.k) };
        nodes = nodes.slice(0, -1);
      }
      if (teile.indexOf('hinweis') >= 0 && nodes.length && nodes[nodes.length - 1].tag === 'small' && !nodes[nodes.length - 1].cls.length) {
        nurAttrs(nodes[nodes.length - 1], []);
        ka.hinweis = text(nodes[nodes.length - 1], seite.k);
        nodes = nodes.slice(0, -1);
      }
      if (nodes.length) {
        if (teile.indexOf('text') < 0) throw V('Karte ' + i + ': Rest <' + nodes[0].tag + '> passt zu keinem Teil von «' + stil + '»');
        if (B_ALS_BLOCK.indexOf(stil) >= 0 && hatStrong(nodes)) throw V('Karte ' + i + ': <strong> im Text, die Klasse «' + stil + '» setzt jedes fette Wort als Titelblock');
        ka.text = text(nodes, seite.k);
      }
      if (!Object.keys(ka).length) throw V('Karte ' + i + ' ist leer');
      return [ka, felder];
    }
    PARSER.irb_karten = function (seite, n) {
      nurAttrs(n, ['class']);
      var stil = n.cls[0], liste = [], felder = [];
      kinder(n).forEach(function (d, i) { var r = karte(seite, d, i, stil, felder.length + 1); liste.push(r[0]); felder = felder.concat(r[1]); });
      if (!liste.length) throw V('Kartengruppe ohne Karten');
      var b = { id: seite.bid('karten'), art: 'karten', props: { variante: n.cls.slice(), karten: liste } };
      if (felder.length) b.felder = felder;
      return b;
    };

    /* ================= b_navigation.py: Themenfuss, Agenda, Wegbild, Rücklink ================= */
    function zonenIds(k) { return X.zonenIds(k); }
    function zoneId(k, index) {
      var ids = zonenIds(k);
      if (index >= ids.length) throw V('Seite gehört zu Reiter ' + (index + 1) + ', das Dokument hat ' + ids.length + ' Zonen');
      return ids[index];
    }
    var HARMLOS = ['box-sizing', 'print-color-adjust', '-webkit-print-color-adjust'], PSEUDO = /::?[a-zA-Z-]+(\([^)]*\))?/g;
    function wurzelVon(n) { while (n.parent !== null) n = n.parent; return n; }
    function styleCss(wurzel) { return wurzel.iter().filter(function (x) { return x.tag === 'style'; }).map(function (x) { return x.alltext(); }).join('').replace(/\/\*[\s\S]*?\*\//g, ''); }
    function cssRegelnNav(k, ort) {
      if (k.cssRegeln === null) {
        var css = styleCss(wurzelVon(ort)), cache = [], re = /([^{}]+)\{([^{}]*)\}/g, m;
        while ((m = re.exec(css))) {
          var eig = m[2].split(';').filter(function (d) { return d.indexOf(':') >= 0; }).map(function (d) { return trim(d.split(':')[0]); });
          m[1].split(',').forEach(function (x) { x = trim(x); if (x && x.charAt(0) !== '@') cache.push([x, eig]); });
        }
        k.cssRegeln = cache;
      }
      return k.cssRegeln;
    }
    function letzterTeil(sel) { var t = trim(sel).split(/[\s>+~]+/); return t[t.length - 1].replace(PSEUDO, ''); }
    function css_trifft(k, span) {
      var wurzel = wurzelVon(span), rg = cssRegelnNav(k, span);
      for (var i = 0; i < rg.length; i++) {
        var sel = rg[i][0], eig = rg[i][1];
        if (sel === ':root') continue;
        if (sel === '*') { if (eig.some(function (e) { return HARMLOS.indexOf(e) < 0; })) return true; continue; }
        try { if (X.passt(span, sel, wurzel)) return true; }
        catch (e) {
          if (!(e instanceof X.SelektorFehler)) throw e;
          try { if (X.passt(span, sel.replace(PSEUDO, ''), wurzel)) return true; }
          catch (e2) {
            if (!(e2 instanceof X.SelektorFehler)) throw e2;
            var letzte = letzterTeil(sel), tag = /^[a-zA-Z0-9]*/.exec(letzte)[0];
            if (!/[.#\[]/.test(letzte) && (tag === '' || tag === 'span')) return true;
          }
        }
      }
      return false;
    }
    function huelleAuspacken(k, nodes) {
      if (!k.duldsam) return nodes.slice();
      var out = [];
      nodes.forEach(function (n) {
        if (n.tag === 'span' && !Object.keys(n.attrs).length && !css_trifft(k, n)) huelleAuspacken(k, n.children).forEach(function (x) { out.push(x); });
        else out.push(n);
      });
      return out;
    }
    function cssWerte(k, ort) {
      var wurzel = wurzelVon(ort), css = styleCss(wurzel), werte = {}, re = /([^{}]+)\{([^{}]*)\}/g, m;
      while ((m = re.exec(css))) {
        var sels = m[1].split(',').map(trim);
        for (var si = 0; si < sels.length; si++) {
          var einzel = sels[si], trifft;
          if (!einzel || einzel.charAt(0) === '@' || einzel === ':root') continue;
          if (einzel === '*') trifft = true;
          else {
            try { trifft = X.passt(ort, einzel, wurzel); }
            catch (e) {
              if (!(e instanceof X.SelektorFehler)) throw e;
              try { trifft = X.passt(ort, einzel.replace(PSEUDO, ''), wurzel); }
              catch (e2) {
                if (!(e2 instanceof X.SelektorFehler)) throw e2;
                var letzte = einzel.split(/[\s>+~]+/).pop().replace(PSEUDO, ''), tag = /^[a-zA-Z0-9]*/.exec(letzte)[0];
                trifft = !/[.#\[]/.test(letzte) && (tag === '' || tag === 'span');
              }
            }
          }
          if (!trifft) continue;
          m[2].split(';').forEach(function (d) {
            var i = d.indexOf(':');
            if (i >= 0) {
              var name = trim(d.slice(0, i)), wert = trim(d.slice(i + 1));
              if (HARMLOS.indexOf(name) >= 0) return;
              if (!hat(werte, name)) werte[name] = wert;
              else if (werte[name] !== wert) throw V('Regeln geben «' + name + '» zwei Werte');
            }
          });
        }
      }
      return werte;
    }
    function textMitSpanGroesse(k, nodes) {
      if (!k.duldsam) return text(huelleAuspacken(k, nodes), k);
      var ls = [];
      nodes.forEach(function (n) {
        var teil;
        if (n.tag === 'span' && !Object.keys(n.attrs).length) {
          var werte = cssWerte(k, n), andere = Object.keys(werte).filter(function (x) { return x !== 'font-size'; }).sort();
          if (andere.length) throw V('Span mit Regel für ' + pyListe(andere));
          var marken = null;
          if (hat(werte, 'font-size')) {
            var m = /^(\d*\.?\d+)pt$/.exec(werte['font-size']);
            if (!m) throw V('Span mit Schriftgrösse «' + werte['font-size'] + '»');
            marken = { groesse: parseFloat(m[1]) };
          }
          teil = laeufe(n.children, k, marken);
        } else teil = laeufe([n], k);
        teil.forEach(function (l) {
          var z = ls[ls.length - 1];
          if (ls.length && hat(z, 'text') && hat(l, 'text') && eq(z.marken, l.marken) && eq(z.vorlage, l.vorlage)) z.text += l.text; else ls.push(l);
        });
      });
      return { absaetze: [{ laeufe: ls }] };
    }
    PARSER.irb_goto_back = function (seite, n) {
      nurAttrs(n, ['class']);
      if (!eq(n.cls, ['back'])) throw V('Rücklink mit Klasse ' + pyListe(n.cls));
      return { id: seite.bid('back'), art: 'goto', props: { variante: 'zurueck', text: text(n, seite.k) } };
    };
    var SEITENZAHL_AM_ENDE = /(?:\bS\. |\bSeiten? )(\d+)(?:–(\d+))?$/;
    function ziel(seite, a) {
      var href = a.attrs.href || '';
      if (href.charAt(0) !== '#') throw V('Link ohne Seitenziel: «' + href + '»');
      return seite.k.seiteId(href.slice(1));
    }
    function mitVerweis(seite, nodes, zielId) {
      var k = seite.k, ls = laeufe(nodes, k), letzter = ls.length ? ls[ls.length - 1] : null, m = letzter && hat(letzter, 'text') ? SEITENZAHL_AM_ENDE.exec(letzter.text) : null;
      if (!m) throw V('Link ohne Seitenzahl am Ende');
      var alt = zielId.slice(2);
      if (parseInt(m[1], 10) !== k.nummern[alt]) throw V('Link auf ' + alt + ' nennt Seite ' + m[1] + ', die Seite hat ' + k.nummern[alt]);
      var verweis = { seite: zielId };
      if (m[2]) {
        var nr = parseInt(m[2], 10);
        if (!(nr >= 1 && nr <= k.reihenfolge.length) || nr <= parseInt(m[1], 10)) throw V('Seitenbereich bis ' + nr + ': Seite gibt es nicht');
        verweis.bis = 'p_' + k.reihenfolge[nr - 1];
      }
      var vorher = letzter.text.slice(0, m.index + m[0].indexOf(m[1]));
      var ersatz = (vorher ? [Object.assign({}, letzter, { text: vorher })] : []).concat([{ verweis: verweis }]);
      return { absaetze: [{ laeufe: ls.slice(0, -1).concat(ersatz) }] };
    }
    function zwei(n) {
      var ks = kinder(n);
      if (ks.length !== 2 || ks.some(function (x) { return x.tag !== 'a' && x.tag !== 'span'; })) throw V('Themenfuss mit Inhalt ' + pyListe(ks.map(function (x) { return x.name(); })));
      return ks;
    }
    function leererSpan(x) { if (x.tag !== 'span' || Object.keys(x.attrs).length || x.children.length) throw V('Platzhalter im Themenfuss ist kein leerer span'); }
    PARSER.irb_thfoot = function (seite, n) {
      nurAttrs(n, ['class']);
      var lr = zwei(n), links = lr[0], rechts = lr[1], props = { mehr: null, weiter: null };
      if (links.tag === 'a') {
        if (!eq(links.cls, ['more-z'])) throw V('Link links mit Klasse ' + pyListe(links.cls));
        nurAttrs(links, ['class', 'href']);
        var ss = erwarte(links, ['svg', 'span']), svg = ss[0], span = ss[1];
        nurAttrs(span, []);
        var z = ziel(seite, links);
        props.mehr = { ziel: { seite: z }, symbol: seite.k.symbol(svg), text: mitVerweis(seite, span.children, z) };
      } else leererSpan(links);
      if (rechts.tag === 'a') {
        if (!eq(rechts.cls, ['next-a'])) throw V('Link rechts mit Klasse ' + pyListe(rechts.cls));
        nurAttrs(rechts, ['class', 'href']);
        rechts.children.forEach(function (x) { if (x.tag !== '#text') throw V('Element <' + x.tag + '> im Weiter-Link'); });
        var z2 = ziel(seite, rechts);
        props.weiter = { ziel: { seite: z2 }, text: mitVerweis(seite, rechts.children, z2) };
      } else leererSpan(rechts);
      if (props.mehr === null && props.weiter === null) throw V('Themenfuss ohne Link');
      return { id: seite.bid('thfoot'), art: 'thfoot', props: props };
    };
    var ZUSTAND = { done: 'erledigt', now: 'jetzt', next: 'naechstes' };
    PARSER.irb_agenda = function (seite, n) {
      nurAttrs(n, ['class']);
      var punkte = [], beschriftungen = {};
      kinder(n).forEach(function (ag, i) {
        if (ag.tag !== 'div' || ag.cls[0] !== 'ag' || ag.cls.length > 2 || (ag.cls.length === 2 && !hat(ZUSTAND, ag.cls[1]))) throw V('Agenda-Punkt ' + i + ' hat die Form ' + ag.name());
        nurAttrs(ag, ['class']);
        var zustand = ag.cls.length === 2 ? ZUSTAND[ag.cls[1]] : null;
        var nts = erwarte(ag, ['div.num', 'div.txt', 'div.state']), num = nts[0], txt = nts[1], state = nts[2];
        nts.forEach(function (x) { nurAttrs(x, ['class']); if (x.cls.length !== 1) throw V('Agenda: Klasse ' + pyListe(x.cls)); });
        if (nurText(num) !== String(i + 1)) throw V('Agenda-Punkt ' + i + ': Nummer «' + nurText(num) + '» ist nicht die Position');
        var ks = kinder(txt), teile = erwarte(txt, ['b', 'span'].concat(ks.length === 3 ? ['div.inpart'] : []));
        nurAttrs(teile[0], []); nurAttrs(teile[1], []);
        var punkt = { titel: text(teile[0], seite.k), text: text(teile[1], seite.k), zustand: zustand };
        if (teile.length === 3) {
          var inpart = teile[2];
          if (!eq(inpart.cls, ['inpart'])) throw V('Agenda: Klasse ' + pyListe(inpart.cls));
          var unter = [];
          kinder(inpart).forEach(function (x) {
            if (x.tag !== 'i' || !(eq(x.cls, []) || eq(x.cls, ['on']))) throw V('Agenda: Unterpunkt ' + x.name());
            nurAttrs(x, ['class']);
            var eintrag = { text: textMitSpanGroesse(seite.k, x.children) };
            if (eq(x.cls, ['on'])) eintrag.aktiv = true;
            unter.push(eintrag);
          });
          if (!unter.length) throw V('Agenda: leere Unterpunkte');
          punkt.unterpunkte = unter;
        }
        var s = nurText(state);
        if (zustand === null) { if (s) throw V('Agenda-Punkt ' + i + ' ohne Zustand zeigt «' + s + '»'); }
        else {
          var label = text(state, seite.k);
          if (!hat(beschriftungen, zustand)) beschriftungen[zustand] = label;
          else if (!eq(beschriftungen[zustand], label)) throw V('Agenda: Zustand ' + zustand + ' mit zwei Beschriftungen');
        }
        punkte.push(punkt);
      });
      return { id: seite.bid('agenda'), art: 'agenda', props: { punkte: punkte, beschriftungen: beschriftungen } };
    };
    function zonenStationen(seite) {
      var k = seite.k;
      if (k.stationen !== null) return k.stationen;
      var cache = {}, eltern = seite.section.parent;
      eltern.children.filter(function (x) { return x.tag === 'section' && x.cls.indexOf('page') >= 0; }).forEach(function (s) {
        var th = s.elems().filter(function (c) { return eq(c.cls, ['thumbs']); })[0], f2 = s.elems().filter(function (c) { return eq(c.cls, ['faden2']); })[0];
        if (!th || !f2) return;
        var on = []; th.elems().forEach(function (a, i) { if (a.cls.indexOf('on') >= 0) on.push(i); });
        var track = f2.iter().filter(function (x) { return x.tag === 'div' && x.cls.indexOf('track2') >= 0; })[0];
        if (on.length !== 1 || !track || track.cls.indexOf('zone') >= 0) return;
        if (on[0] >= zonenIds(k).length) return;
        var sns = track.elems().filter(function (x) { return x.cls.indexOf('sn') >= 0; });
        if (k.duldsam && sns.some(function (sn) { return !sn.elems().filter(function (x) { return eq(x.cls, ['nm']); })[0]; })) return;
        var zid = zonenIds(k)[on[0]];
        if (!cache[zid]) cache[zid] = [];
        var liste = cache[zid];
        sns.forEach(function (sn, j) {
          var nm = sn.elems().filter(function (x) { return eq(x.cls, ['nm']); })[0], a = sn.iter().filter(function (x) { return x.tag === 'a'; })[0] || null;
          if (liste.length <= j) liste.push({ name: nm.alltext(), seite: null });
          if (a !== null && hat(a.attrs, 'href')) liste[j].seite = 'p_' + lstripHash(a.attrs.href);
          else if (a !== null && !k.duldsam) throw new Error("KeyError: 'href'");
        });
      });
      k.stationen = cache;
      return cache;
    }
    function hintergrundbild(bimg) {
      nurAttrs(bimg, ['class', 'aria-hidden']);
      if (bimg.cls.length !== 2 || !/^bg\d+$/.test(bimg.cls[1]) || bimg.attrs['aria-hidden'] !== 'true' || bimg.children.length) throw V('Wegbild mit Hintergrundbild in unbekannter Form');
      var css = wurzelVon(bimg).iter().filter(function (x) { return x.tag === 'style'; }).map(function (x) { return x.alltext(); }).join('');
      var re = new RegExp('\\.' + bimg.cls[1] + '\\s*\\{\\s*background-image:\\s*url\\(\\s*["\']?(data:[^)"\']+)["\']?\\s*\\)\\s*;?\\s*\\}', 'g'), treffer = [], m;
      while ((m = re.exec(css))) treffer.push(m[1]);
      if (treffer.length !== 1) throw V('Wegbild: Hintergrundbild .' + bimg.cls[1] + ' nicht eindeutig im CSS');
      return bildAusSrc(treffer[0]);
    }
    function zoneDerSeite(seite) {
      var th = seite.section.elems().filter(function (c) { return eq(c.cls, ['thumbs']); })[0], on = [];
      if (th) th.elems().forEach(function (a, i) { if (a.cls.indexOf('on') >= 0) on.push(i); });
      if (on.length !== 1) throw V('Wegbild auf einer Seite ohne Zone');
      return zoneId(seite.k, on[0]);
    }
    PARSER.irb_wegbild = function (seite, n) {
      nurAttrs(n, ['class']);
      if (!(eq(n.cls, ['wwimg']) || eq(n.cls, ['wwimg', 'small']))) throw V('Wegbild mit Klasse ' + pyListe(n.cls));
      var ks = kinder(n), hintergrund = ks.length > 0 && ks[0].tag === 'div';
      var iw = erwarte(n, [hintergrund ? 'div.bimg' : 'img', 'div.wwway']), img = iw[0], way = iw[1], daten;
      if (hintergrund) daten = hintergrundbild(img);
      else {
        nurAttrs(img, ['src', 'alt']);
        if (img.cls.length) throw V('Wegbild mit Bildklasse');
        daten = bildAusSrc(img.attrs.src);
      }
      nurAttrs(way, ['class']);
      var whl = erwarte(way, ['div.wh', 'div.wl']), wh = whl[0], wl = whl[1];
      nurAttrs(wh, ['class']); nurAttrs(wl, ['class']);
      var svg = wh.children[0], titel = wh.children.slice(1);
      if (svg.tag !== 'svg') throw V('Wegbild: Überschrift ohne Symbol');
      var stationen = [], seiteLabel = null;
      kinder(wl).forEach(function (d) {
        if (d.tag !== 'div') throw V('Wegbild: Station ist kein div');
        nurAttrs(d, []);
        var sb = erwarte(d, ['span', 'b']), span = sb[0], b = sb[1];
        nurAttrs(span, []); nurAttrs(b, []);
        var vor = b.children[0], a = b.children.slice(1);
        if (vor.tag !== '#text' || a.length !== 1 || a[0].tag !== 'a' || !eq(a[0].cls, ['pl'])) throw V('Wegbild: Seitenangabe in unerwarteter Form');
        nurAttrs(a[0], ['class', 'href']);
        var label = text([vor], seite.k);
        if (seiteLabel !== null && !eq(label, seiteLabel)) throw V('Wegbild: verschiedene Beschriftungen der Seite');
        seiteLabel = label;
        var z = lstripHash(a[0].attrs.href);
        if (nurText(a[0]) !== String(seite.k.nummern[z])) throw V('Wegbild: Verweis auf ' + z + ' zeigt ' + nurText(a[0]));
        stationen.push({ name: nurText(span), seite: seite.k.seiteId(z) });
      });
      var zone = zoneDerSeite(seite), soll = zonenStationen(seite)[zone];
      if (!eq(soll === undefined ? null : soll, stationen)) throw V('Wegbild: Stationsliste weicht von den Stationen der Zone ' + zone + ' ab');
      if (seite.k.rahmenArt === 'frei') {
        var zz = seite.k.zonen.filter(function (x) { return x.id === zone; })[0];
        var f2 = seite.section.elems().filter(function (c) { return eq(c.cls, ['faden2']); })[0] || null;
        var tab = f2 ? f2.iter().filter(function (x) { return x.tag === 'div' && eq(x.cls, ['tab', 'on']); })[0] || null : null;
        var datum = tab ? tab.elems().filter(function (x) { return x.tag === 'small'; })[0] || null : null;
        if (!hat(zz, 'teil')) zz.teil = {
          datum: { absaetze: [{ laeufe: [{ text: datum ? datum.alltext() : '' }] }] },
          stationen: soll.map(function (st) { return { name: { absaetze: [{ laeufe: [{ text: st.name }] }] }, seite: st.seite }; }) };
      }
      var props = { bild: { asset: seite.k.assets.add(daten) }, alt: hintergrund ? '' : (img.attrs.alt || ''), symbole: { titel: seite.k.symbol(svg) },
        beschriftungen: { titel: text(titel, seite.k), seite: seiteLabel } };
      if (hintergrund) props.bild_als = 'hintergrund';
      if (n.cls.slice(1).length) props.variante = n.cls.slice(1);
      return { id: seite.bid('wegbild'), art: 'wegbild', props: props };
    };

    /* ================= arten_b.py: welche Art ist ein Element ================= */
    function artVonB(n) {
      var c = n.cls;
      if (istTabelle(n)) return 'irb_table';
      if (istKacheln(n)) return 'irb_tiles';
      if (istKette(n)) return 'irb_kette';
      if (n.tag !== 'div') return null;
      if (istKarten(n)) return 'irb_karten';
      if (eq(c, ['scale'])) return 'irb_scale';
      if (eq(c, ['refl'])) return 'irb_refl';
      if (inL(c, [['story'], ['story', 'rev'], ['story', 'fl']])) return 'irb_story';
      if (eq(c, ['thfoot'])) return 'irb_thfoot';
      if (eq(c, ['agenda'])) return 'irb_agenda';
      if (inL(c, [['wwimg'], ['wwimg', 'small']])) return 'irb_wegbild';
      if (eq(c, ['back'])) return 'irb_goto_back';
      return null;
    }
    return { PARSER: PARSER, artVon: function (n) { var a = artVonA(n); return a !== null ? a : artVonB(n); } };
  };
})();

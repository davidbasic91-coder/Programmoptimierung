/* test-a1a.js (Runde 2, Paket A1a: Editor-Semantik für Vorlesehilfen; Funde SONST-Q30, SONST-Q31, IDEE-Q11).
   Je Ja/Nein-Kriterium der SPEC (Abschnitt «Paket A1a») eine Prüfung. Probe wie in der SPEC: neues Dokument über die Oberfläche,
   Absätze «Überschrift 1», «Überschrift 2», eine Vorlage mit Ebene 9, «Standard», dann ein langer Absatz «Standard» (2000 Wörter,
   Marken A1A-ANFANG und A1A-ENDE), der über mehrere Seiten läuft (lw-geteilt auf der ersten, lw-fortsetzung auf den folgenden Seiten).
   Entstanden als Charakterisierungstest (t.bekannt), seit A1a feste Prüfungen. Dazu A's vier Bedingungen für die Fokus-Sperre der Fortsetzung
   (Issue #19): Enter in der Fortsetzung, Link nicht mit Tab erreichbar, Tastaturweg (Pfeile, Tab), Neuzeichnen mit Fokus.
   Kriterium 6 (Layout vor/nach) prüft hier nur die innere Gegenprobe (Rechtecke mit und ohne die neuen Attribute, Rahmen gegen Modell);
   den Vergleich mit dem Stand vor dem Paket macht A's Abnahmeskript mit LW_VORHER.
   Aufruf (in ziel/tests): node browser/test-a1a.js */
'use strict';
const H = require('../hilfen');

const WOERTER = 2000;
const zaehle = (s, m) => s.split(m).length - 1;

/* Hilfen in der Seite (window.__a1a) */
const SEITE = function () {
  var A = window.__a1a = {};
  A.absatz = function () { var r = null; LW.dossier.jederBlockAlle(LW.zustand.doc, function (b) { if (b.id === A.block) r = b.html; }); return r; };
  A.marke = function () { var s = getSelection(), n = s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n); return e && e.closest ? e : null; };
  A.ps = function () { return Array.prototype.filter.call(document.querySelectorAll('#lw-seiten p.lw-b[data-block][data-vorlage]'), function (p) { return !p.closest('.lw-master'); }); };
  A.ebene = function (id) { var doc = LW.zustand.doc, v = (LW.vorlageWerte ? LW.vorlageWerte(doc, id) : null) || doc.vorlagen[id]; return v && +v.ebene > 0 ? +v.ebene : 0; };
  /* Rechtecke der ersten 3 Seiten, ihrer Rahmen und Absätze (relativ zu #lw-seiten) und Abweichung Rahmen gegen Modell */
  A.masse = function () {
    var cont = document.getElementById('lw-seiten'), c = cont.getBoundingClientRect(), doc = LW.zustand.doc, modellAbw = 0, geprueft = 0;
    var rel = function (e) { var r = e.getBoundingClientRect(); return [r.left - c.left, r.top - c.top, r.width, r.height]; };
    var liste = [];
    Array.prototype.slice.call(cont.querySelectorAll('.lw-seite'), 0, 3).forEach(function (s, i) {
      liste.push(rel(s));
      Array.prototype.forEach.call(s.querySelectorAll('.lw-rahmen[data-rahmen], p.lw-b[data-block]'), function (e) { liste.push(rel(e)); });
      var sr = s.getBoundingClientRect(), mm = 96 / 25.4 * sr.width / (doc.format.b * 96 / 25.4), modell = doc.seiten[i];
      if (modell) Array.prototype.forEach.call(s.querySelectorAll(':scope > .lw-rahmen[data-rahmen]'), function (r) {
        var m = modell.rahmen.filter(function (x) { return x.id === r.getAttribute('data-rahmen'); })[0]; if (!m || +m.drehung) return;
        var rr = r.getBoundingClientRect(); geprueft++;
        modellAbw = Math.max(modellAbw, Math.abs(rr.left - sr.left - m.x * mm), Math.abs(rr.top - sr.top - m.y * mm), Math.abs(rr.width - m.b * mm), Math.abs(rr.height - m.h * mm));
      });
    });
    return { liste: liste, modellAbw: modellAbw, geprueft: geprueft, fortsetzungen: cont.querySelectorAll('.lw-fortsetzung').length };
  };
  /* Die Attribute, die A1a setzen darf, entfernen (innere Gegenprobe für das Layout) */
  A.attributeWeg = function () {
    var c = document.getElementById('lw-seiten'), z = 0, w = function (e, n) { if (e.hasAttribute(n)) { e.removeAttribute(n); z++; } };
    Array.prototype.forEach.call(c.querySelectorAll('p.lw-b'), function (p) { if (p.getAttribute('role') === 'heading') w(p, 'role'); w(p, 'aria-level'); });
    Array.prototype.forEach.call(c.querySelectorAll('.lw-fortsetzung'), function (p) { w(p, 'aria-hidden'); if (p.getAttribute('contenteditable') === 'false') w(p, 'contenteditable'); });
    Array.prototype.forEach.call(c.querySelectorAll('.lw-rahmen[role="textbox"]'), function (r) { w(r, 'aria-label'); w(r, 'lang'); });
    Array.prototype.forEach.call(c.querySelectorAll('.lw-seite'), function (s) { w(s, 'role'); w(s, 'aria-label'); w(s, 'lang'); });
    return z;
  };
  /* Namen und Rollen (Kriterium 4) */
  A.namen = function (wort) {
    var tb = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten [role="textbox"]'));
    var seiten = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-seite')), re = new RegExp(wort + '\\s*\\d+');
    return { textboxen: tb.length, ohneName: tb.filter(function (e) { return !(e.getAttribute('aria-label') || '').trim(); }).length,
      seiten: seiten.length, seiteFalsch: seiten.filter(function (e) { return e.getAttribute('role') !== 'group' || !re.test(e.getAttribute('aria-label') || ''); }).length,
      beispiel: seiten[0] ? seiten[0].getAttribute('role') + ' / ' + seiten[0].getAttribute('aria-label') + ' / ' + (tb[0] && tb[0].getAttribute('aria-label')) : '-' };
  };
  /* Sprache (Kriterium 5): eigenes lang an der Seite oder an allen Textrahmen der Seite */
  A.sprache = function () {
    var re = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, werte = [], fehlt = 0, ungueltig = [];
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-seite'), function (s) {
      var rl = Array.prototype.filter.call(s.querySelectorAll('.lw-rahmen[role="textbox"]'), function () { return true; }).map(function (r) { return r.getAttribute('lang'); });
      var sl = s.getAttribute('lang');
      if (sl) werte.push(sl); else if (rl.length && rl.every(Boolean) && rl.every(function (x) { return x === rl[0]; })) werte.push(rl[0]); else fehlt++;
    });
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten [lang]'), function (e) { if (!re.test(e.getAttribute('lang'))) ungueltig.push(e.getAttribute('lang')); });
    return { werte: werte.filter(function (x, i, a) { return a.indexOf(x) === i; }), fehlt: fehlt, ungueltig: ungueltig.length, fremd: !!document.querySelector('#lw-seiten x, body > x') };
  };
  /* Schreibmarke: in welchem Absatz, an welcher Textstelle (Zeichen ab Absatzanfang; Fortsetzung und erster Teil sind ganze Kopien) */
  A.ort = function () {
    var s = getSelection(), n = s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n), p = e && e.closest && e.closest('#lw-seiten .lw-rahmen > p.lw-b');
    if (!p) return { p: false, aktiv: document.activeElement && document.activeElement.className };
    var r = document.createRange(); r.selectNodeContents(p);
    try { r.setEnd(s.anchorNode, s.anchorOffset); } catch (x) { return { p: true, off: -1 }; }
    return { p: true, eigener: p.getAttribute('data-block') === A.block, inF: p.classList.contains('lw-fortsetzung'), inG: p.classList.contains('lw-geteilt'), off: r.toString().length,
      seite: Array.prototype.indexOf.call(document.querySelectorAll('#lw-seiten .lw-seite'), p.closest('.lw-seite')) + 1, frei: p.isContentEditable && p.getAttribute('aria-hidden') !== 'true' };
  };
  A.text = function () { var d = document.createElement('div'); d.innerHTML = A.absatz() || ''; return d.textContent; };
  /* Attribute der Sperre oder der Semantik im Modell? */
  A.modellSauber = function () { var j = JSON.stringify(LW.zustand.doc); return !/aria-hidden|aria-level|aria-label|contenteditable|tabindex|role=|lw-fortsetzung|lw-geteilt/.test(j); };
  /* Fortsetzungen: wie viele aria-hidden, und ob darin die Schreibmarke stehen kann (auch geerbtes contenteditable, wie A misst) */
  A.fortsetzungen = function () {
    var l = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-fortsetzung'));
    var fok = 'a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]';
    /* Wie A (pruef-a1a.js), aber ein Nachfahr mit tabIndex -1 gilt als nicht erreichbar: Die Probe hier enthält einen Link (Bedingung 2 von A),
       und die Sperre gibt ihm tabindex=-1. A's Selektor zählt a[href] und [tabindex] auch dann. */
    var erreichbar = function (e) { return e.isContentEditable || e.tabIndex >= 0 || Array.prototype.some.call(e.querySelectorAll(fok), function (k) { return k.isContentEditable || k.tabIndex >= 0; }); };
    return { n: l.length, versteckt: l.filter(function (e) { return e.getAttribute('aria-hidden') === 'true'; }).length,
      verstecktErreichbar: l.filter(function (e) { return e.getAttribute('aria-hidden') === 'true' && erreichbar(e); }).length };
  };
};

H.fuehreAus(async t => {
  const p = t.page;
  /* Ruhe des Seitenaufbaus: Seitenzahl, Zahl der Fortsetzungen und Höhe der letzten Seite 3 Messungen lang gleich (Zeitgeber in der Seite) */
  const ruhe = () => p.evaluate(() => new Promise((ok, nein) => {
    var letzt = null, gleich = 0, n = 0;
    var id = setInterval(function () {
      var s = document.querySelectorAll('#lw-seiten .lw-seite'), sig = s.length + '|' + document.querySelectorAll('#lw-seiten .lw-fortsetzung').length + '|' + (s.length ? s[s.length - 1].getBoundingClientRect().height : 0);
      gleich = sig === letzt ? gleich + 1 : 0; letzt = sig; n++;
      if (gleich >= 3) { clearInterval(id); ok(sig); } else if (n > 160) { clearInterval(id); nein(new Error('Seitenaufbau kommt nicht zur Ruhe')); }
    }, 250);
  }));

  /* ---------- Probe ---------- */
  await H.neuesDokumentUeberOberflaeche(t, 'A1a Probe');
  await t.lw(SEITE);
  const lage = await t.lw(n => {
    var res = {};
    LW.aendern('A1a Probe', function (d) {
      var st = Object.values(d.stories || {})[0];
      var finde = function (name) { return Object.keys(d.vorlagen).filter(function (k) { return d.vorlagen[k].name === name; })[0]; };
      var u1 = finde('Überschrift 1'), u2 = finde('Überschrift 2'), std = finde('Standard');
      res = { u1: u1, u2: u2, std: std };
      if (!u1 || !u2 || !std || !st) return;
      d.vorlagen.a1a9 = Object.assign({}, d.vorlagen[u1], { id: 'a1a9', name: 'A1a Ebene 9', ebene: 9, fest: false });
      var b = LW.neuerBlock;
      st.bloecke = [b(u1, 'A1A-UEBERSCHRIFT-1'), b(u2, 'A1A-UEBERSCHRIFT-2'), b('a1a9', 'A1A-EBENE-9'), b(std, 'A1A-STANDARD kurzer Absatz'),
        b(std, 'A1A-ANFANG <a href="https://example.org/">A1A-LINK</a> ' + Array(n).fill('Wort').join(' ') + ' A1A-ENDE')];
      __a1a.block = st.bloecke[4].id;
    });
    return res;
  }, WOERTER);
  if (!t.pruefe('Probe: Vorlagen «Überschrift 1», «Überschrift 2», «Standard» vorhanden', lage.u1 && lage.u2 && lage.std, lage)) return;
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 3 && document.querySelector('#lw-seiten .lw-geteilt') && document.querySelector('#lw-seiten .lw-fortsetzung'), null, 60000);
  await ruhe();

  /* ---------- Kriterium 1: Überschriften ---------- */
  const k1 = await t.lw(() => {
    var abw = [], ps = __a1a.ps();
    ps.forEach(function (p) {
      var e = __a1a.ebene(p.getAttribute('data-vorlage')), r = p.getAttribute('role'), lv = p.getAttribute('aria-level');
      if (e >= 1) { if (r !== 'heading' || lv !== String(Math.min(e, 6))) abw.push(p.getAttribute('data-vorlage') + ' ' + r + '/' + lv); }
      else if (r === 'heading') abw.push(p.getAttribute('data-vorlage') + ' heading bei Ebene 0');
    });
    var hole = function (m) { var p = ps.filter(function (x) { return x.textContent.indexOf(m) === 0; })[0]; return p ? { r: p.getAttribute('role'), lv: p.getAttribute('aria-level') } : null; };
    return { abw: abw.filter(function (x, i, a) { return a.indexOf(x) === i; }), u1: hole('A1A-UEBERSCHRIFT-1'), u9: hole('A1A-EBENE-9'), std: hole('A1A-STANDARD') };
  });
  t.pruefe('K1: Absatz «Überschrift 1» hat role=heading und aria-level=1', !!k1.u1 && k1.u1.r === 'heading' && k1.u1.lv === '1', k1.u1);
  t.pruefe('K1: Absatz «Standard» hat keine role=heading', !!k1.std && k1.std.r !== 'heading', k1.std);
  t.pruefe('K1: jeder Absatz mit Gliederungsebene hat heading/aria-level = min(Ebene, 6) (Ebene 9 -> 6), sonst keines', k1.abw.length === 0, k1.abw);

  /* ---------- Kriterium 2: geteilter Absatz genau einmal im Barrierefreiheitsbaum ---------- */
  const baum = await p.locator('#lw-seiten').ariaSnapshot();
  const k2 = { anfang: zaehle(baum, 'A1A-ANFANG'), ende: zaehle(baum, 'A1A-ENDE'), fo: await t.lw(() => __a1a.fortsetzungen()) };
  t.pruefe('K2: Probe hat Fortsetzungen', k2.fo.n > 0, k2.fo);
  t.pruefe('K2: Text des geteilten Absatzes genau einmal im Barrierefreiheitsbaum (ariaSnapshot)', k2.anfang === 1 && k2.ende === 1, k2);
  t.pruefe('K2: keine Fortsetzung mit aria-hidden, in der die Schreibmarke stehen kann', k2.fo.verstecktErreichbar === 0, k2.fo);

  /* ---------- Kriterium 4: Namen und Rollen (Dokument) ---------- */
  const k4d = await t.lw(() => __a1a.namen('Seite'));
  t.pruefe('K4: Dokument hat Textrahmen und Seiten', k4d.textboxen > 0 && k4d.seiten > 0, k4d);
  t.pruefe('K4: jeder Rahmen mit role=textbox hat einen nicht leeren aria-label (Dokument)', k4d.ohneName === 0, k4d);
  t.pruefe('K4: jede .lw-seite hat role=group und aria-label «Seite <Zahl>» (Dokument)', k4d.seiteFalsch === 0, k4d);

  /* ---------- Kriterium 3: Tippen im ersten Teil und in der Fortsetzung ---------- */
  await p.locator('#lw-seiten .lw-geteilt').first().click({ position: { x: 30, y: 8 } });
  await p.keyboard.type('A1AT1');
  await t.warte(() => (__a1a.absatz() || '').indexOf('A1AT1') >= 0, null, 10000).catch(() => null);
  await ruhe();
  await t.lw(() => {
    document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').scrollIntoView({ block: 'start', behavior: 'instant' });
    var e = document.querySelector('#lw-seiten .lw-fortsetzung'); while (e && e.scrollHeight <= e.clientHeight) e = e.parentElement; if (e) e.scrollTop -= 200;
  });
  await p.evaluate(() => new Promise(ok => { var l = null, n = 0, id = setInterval(function () { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect().top; n = r === l ? n + 1 : 0; l = r; if (n >= 3) { clearInterval(id); ok(); } }, 100); }));
  const pos = await t.lw(() => { var rr = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect(); return { x: rr.left + 40, y: rr.top + 12 }; });
  await p.mouse.click(pos.x, pos.y);
  const inF = await t.lw(() => { var e = __a1a.marke(); return !!(e && e.closest('.lw-fortsetzung')); });
  t.pruefe('K3: Klick in den sichtbaren Teil der Fortsetzung setzt die Schreibmarke in die Fortsetzung', inF, pos);
  await p.keyboard.type('A1AT2');
  await t.warte(() => (__a1a.absatz() || '').indexOf('A1AT2') >= 0, null, 10000).catch(() => null);
  await ruhe();
  const k3 = await t.lw(() => {
    var r = __a1a.absatz() || '', e = __a1a.marke(), rahmen = e && e.closest('#lw-seiten .lw-rahmen');
    return { t1: r.split('A1AT1').length - 1, t2: r.split('A1AT2').length - 1, ende: r.indexOf('A1A-ENDE') > 0, rahmen: !!rahmen && rahmen.getAttribute('contenteditable') === 'true', inF: !!(e && e.closest('.lw-fortsetzung')) };
  });
  t.pruefe('K3: Tippen im ersten Teil kommt genau einmal im Modell an', k3.t1 === 1, k3);
  t.pruefe('K3: Tippen in der Fortsetzung kommt genau einmal im Modell an', k3.t2 === 1, k3);
  t.pruefe('K3: Absatz bleibt ganz (Ende-Marke noch da), Schreibmarke danach in beschreibbarem Rahmen', k3.ende && k3.rahmen, k3);

  /* ---------- Bedingung 4 von A: Neuzeichnen mit Fokus im Rahmen der Fortsetzung ---------- */
  await t.lw(() => { window.__a1aAltF = document.querySelector('#lw-seiten .lw-fortsetzung'); });
  const ZUSATZ = ' Zusatz'.repeat(40);
  await p.keyboard.type(ZUSATZ + 'A1AT4');
  await t.warte(() => (__a1a.absatz() || '').indexOf('A1AT4') >= 0, null, 15000).catch(() => null);
  await ruhe();
  const b4 = await t.lw(z => {
    var tx = __a1a.text(), o = __a1a.ort(), f = document.querySelector('#lw-seiten .lw-fortsetzung');
    return { neu: !!f && f !== window.__a1aAltF, folge: tx.indexOf('A1AT2' + z + 'A1AT4') >= 0, t4: tx.split('A1AT4').length - 1, ort: o, imFokusFrei: Array.prototype.every.call(document.activeElement.querySelectorAll(':scope > .lw-fortsetzung'), function (x) { return x.isContentEditable && x.getAttribute('aria-hidden') !== 'true'; }) };
  }, ZUSATZ);
  t.pruefe('A-Bed. 4: Tippen in der Fortsetzung löst Neuzeichnen aus (neue Fortsetzung im DOM)', b4.neu, b4);
  t.pruefe('A-Bed. 4: nach dem Neuzeichnen ist die Fortsetzung im Rahmen mit Fokus beschreibbar und nicht versteckt, Schreibmarke darin', b4.imFokusFrei && b4.ort.inF && b4.ort.frei, b4);
  t.pruefe('A-Bed. 4: der Text steht genau einmal und lückenlos hinter der vorigen Eingabe (Schreibmarke blieb am Ort)', b4.folge && b4.t4 === 1, b4);

  /* ---------- Bedingung 3 von A: Tastaturweg über die Seitengrenze und zurück ---------- */
  const pfeil = async (taste, ziel) => { for (let i = 0; i < 25; i++) { const o = await t.lw(() => __a1a.ort()); if (o[ziel]) return { o, n: i }; await p.keyboard.press(taste); } return { o: await t.lw(() => __a1a.ort()), n: 25 }; };
  const tippeAmOrt = async (marke) => {
    const vor = await t.lw(() => __a1a.ort());
    await p.keyboard.type(marke);
    await t.warte(m => __a1a.text().indexOf(m) >= 0, marke, 15000).catch(() => null);
    await ruhe();
    const tx = await t.lw(() => __a1a.text());
    return { vor, n: tx.split(marke).length - 1, stelle: tx.indexOf(marke) };
  };
  const g = await t.lw(() => { var e = document.querySelector('#lw-seiten .lw-geteilt'); return e.clientHeight; });
  await p.locator('#lw-seiten .lw-geteilt').first().click({ position: { x: 30, y: Math.max(8, g - 8) } });
  /* Pfeiltasten über die Seitengrenze: Altbefund A8 (Liste für später; A, Kommentar 7561100546 in #19).
     Gelingt schon auf main nicht verlässlich (rund jeder zweite Lauf rot), darum keine Pflichtzeile, sondern vermerkt mit t.bekannt. */
  const runter = await pfeil('ArrowDown', 'inF');
  t.bekannt('A8', 'Pfeil runter bringt die Schreibmarke vom ersten Teil in die Fortsetzung (Altbefund, wackelt auf main)', runter.o.inF && runter.o.frei, runter);
  const hoch = await pfeil('ArrowUp', 'inG');
  t.bekannt('A8', 'Pfeil hoch bringt die Schreibmarke zurück in den ersten Teil (Altbefund, wackelt auf main)', hoch.o.inG && hoch.o.frei, hoch);

  /* Teil von A1a (Bedingung 3): Bekommt der Rahmen der Fortsetzung den Fokus, fällt die Sperre, bevor die Schreibmarke gesetzt wird.
     Danach die Schreibmarke ans Ende des Absatzes in der Fortsetzung setzen (sichtbarer Teil) und tippen. */
  await t.lw(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await ruhe();
  const fk = await t.lw(() => {
    var f = document.querySelector('#lw-seiten .lw-fortsetzung'), r = f && f.closest('.lw-rahmen');
    if (!f || !r) return { da: false };
    var vor = f.getAttribute('aria-hidden') === 'true' && !f.isContentEditable;
    r.focus();
    var frei = f.isContentEditable && f.getAttribute('aria-hidden') !== 'true';
    var w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT), last = null, n;
    while ((n = w.nextNode())) if (n.textContent.trim()) last = n;
    if (last) { var s = getSelection(), rg = document.createRange(); rg.setStart(last, last.textContent.length); rg.collapse(true); s.removeAllRanges(); s.addRange(rg); }
    return { da: true, vorGesperrt: vor, nachFokusFrei: frei, marke: !!last };
  });
  t.pruefe('A-Bed. 3: ohne Fokus gesperrt; focus() am Rahmen der Fortsetzung gibt sie sofort frei (vor dem Setzen der Schreibmarke)', fk.da && fk.vorGesperrt && fk.nachFokusFrei && fk.marke, fk);
  const imF = await t.lw(() => __a1a.ort());
  t.pruefe('A-Bed. 3: die Schreibmarke steht danach in der freien Fortsetzung', imF.inF && imF.frei, imF);
  const kr = await tippeAmOrt('A1AK1');
  t.pruefe('A-Bed. 3: Tippen in der Fortsetzung: genau einmal, an der Stelle der Schreibmarke', kr.n === 1 && kr.stelle === kr.vor.off, kr);
  /* zurück in den ersten Teil (per Klick, nicht per Pfeil) und tippen */
  await p.locator('#lw-seiten .lw-geteilt').first().click({ position: { x: 30, y: 8 } });
  await ruhe();
  const imG = await t.lw(() => __a1a.ort());
  t.pruefe('A-Bed. 3: Klick zurück in den ersten Teil setzt die Schreibmarke dorthin', imG.inG && imG.frei, imG);
  const kh = await tippeAmOrt('A1AK2');
  t.pruefe('A-Bed. 3: Tippen im ersten Teil danach: genau einmal, an der Stelle der Schreibmarke', kh.n === 1 && kh.stelle === kh.vor.off, kh);

  /* ---------- Bedingung 2 von A: Link in einer gesperrten Fortsetzung nicht mit Tab erreichbar ---------- */
  await t.lw(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  const b2 = await t.lw(() => {
    var l = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-fortsetzung'));
    var links = []; l.forEach(function (f) { Array.prototype.forEach.call(f.querySelectorAll('a[href]'), function (a) { links.push({ gesperrt: f.getAttribute('aria-hidden') === 'true', tab: a.tabIndex, attr: a.getAttribute('tabindex') }); }); });
    return { fortsetzungen: l.length, gesperrt: l.filter(function (f) { return f.getAttribute('aria-hidden') === 'true' && f.getAttribute('contenteditable') === 'false'; }).length, links: links };
  });
  t.pruefe('A-Bed. 2: ohne Fokus sind alle Fortsetzungen gesperrt (aria-hidden, contenteditable=false)', b2.fortsetzungen > 0 && b2.gesperrt === b2.fortsetzungen, b2);
  t.pruefe('A-Bed. 2: jeder Link in einer gesperrten Fortsetzung hat tabIndex -1', b2.links.length > 0 && b2.links.every(x => x.gesperrt && x.tab === -1), b2);
  /* echter Tastaturweg: Knopf hinter dem Rahmen der ersten Fortsetzung, dann ⇧Tab (der Link läge in der Reihenfolge direkt davor) */
  await t.lw(() => { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen'), k = document.createElement('button'); k.id = 'a1a-hinter'; k.textContent = 'x'; r.after(k); k.focus(); });
  await p.keyboard.press('Shift+Tab');
  const st = await t.lw(() => { var a = document.activeElement; return { tag: a.tagName, link: a.tagName === 'A', imRahmen: !!a.closest('.lw-rahmen'), rahmen: a.classList.contains('lw-rahmen') }; });
  t.pruefe('A-Bed. 2: ⇧Tab vom Knopf hinter dem Rahmen landet nicht auf dem Link der Fortsetzung', !st.link, st);
  await t.lw(() => { var k = document.getElementById('a1a-hinter'); if (k) k.remove(); });
  /* Tab ohne Maus in den Rahmen: Fortsetzung wird frei, Tippen kommt einmal an der Stelle der Schreibmarke an */
  await t.lw(() => { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen'), k = document.createElement('button'); k.id = 'a1a-vor'; k.textContent = 'x'; r.before(k); k.focus(); });
  await p.keyboard.press('Tab');
  const tb = await t.lw(() => { var a = document.activeElement, f = a.querySelector && a.querySelector(':scope > .lw-fortsetzung'); return { rahmen: a.classList.contains('lw-rahmen'), frei: !!f && f.isContentEditable && f.getAttribute('aria-hidden') !== 'true', link: f ? Array.prototype.map.call(f.querySelectorAll('a'), function (x) { return x.getAttribute('tabindex'); }) : null }; });
  await t.lw(() => { var k = document.getElementById('a1a-vor'); if (k) k.remove(); });
  t.pruefe('A-Bed. 3: Tab in den Rahmen gibt die Fortsetzung frei; der Link hat wieder seinen alten tabindex (keinen)', tb.rahmen && tb.frei && tb.link && tb.link.every(x => x === null), tb);
  const kt = await tippeAmOrt('A1AK3');
  t.pruefe('A-Bed. 3: Tippen nach Tab: genau einmal, an der Stelle der Schreibmarke', kt.vor.p && kt.n === 1 && kt.stelle === kt.vor.off, kt);

  /* ---------- Bedingung 1 von A: Enter in der Fortsetzung ---------- */
  await t.lw(() => { document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').scrollIntoView({ block: 'start', behavior: 'instant' }); var e = document.querySelector('#lw-seiten .lw-fortsetzung'); while (e && e.scrollHeight <= e.clientHeight) e = e.parentElement; if (e) e.scrollTop -= 200; });
  await p.evaluate(() => new Promise(ok => { var l = null, n = 0, id = setInterval(function () { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect().top; n = r === l ? n + 1 : 0; l = r; if (n >= 3) { clearInterval(id); ok(); } }, 100); }));
  const pos2 = await t.lw(() => { var rr = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect(); return { x: rr.left + 40, y: rr.top + 12 }; });
  await p.mouse.click(pos2.x, pos2.y);
  const vorEnter = await t.lw(() => __a1a.ort());
  await p.keyboard.press('Enter');
  await p.keyboard.type('A1AE');
  await t.warte(() => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, function (b) { if ((b.html || '').indexOf('A1AE') >= 0) n++; }); return n > 0; }, null, 15000).catch(() => null);
  await ruhe();
  const b1 = await t.lw(() => {
    var ps = Array.prototype.filter.call(document.querySelectorAll('#lw-seiten .lw-rahmen:not(.lw-master) > p.lw-b'), function (x) { return !x.classList.contains('lw-fortsetzung'); });
    var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, function (b) { n += (b.html || '').split('A1AE').length - 1; });
    return { vorher: null, falsch: ps.filter(function (x) { return x.getAttribute('aria-hidden') === 'true' || x.getAttribute('contenteditable') === 'false' || x.querySelector('[tabindex="-1"]'); }).length, absaetze: ps.length, imModell: n, inDom: Array.prototype.filter.call(document.querySelectorAll('#lw-seiten p.lw-b'), function (x) { return x.textContent.indexOf('A1AE') >= 0 && x.isContentEditable && x.getAttribute('aria-hidden') !== 'true'; }).length };
  });
  b1.vorher = vorEnter;
  t.pruefe('A-Bed. 1: Enter in der Fortsetzung: kein gewöhnlicher Absatz trägt aria-hidden, contenteditable=false oder tabindex=-1', vorEnter.inF && b1.falsch === 0, b1);
  t.pruefe('A-Bed. 1: der neue Absatz ist beschreibbar, der Text nach Enter steht genau einmal im Modell', b1.imModell === 1 && b1.inDom >= 1, b1);

  /* ---------- Kriterium 5: Sprache ---------- */
  await t.lw(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); LW.aendern('Sprache', d => { d.sprache = '"><x'; }); LW.editor.zeichne(); });
  await t.warte(() => LW.zustand.doc.sprache === '"><x' && document.querySelectorAll('#lw-seiten .lw-seite').length >= 3, null, 30000);
  await ruhe();
  const k5u = await t.lw(() => __a1a.sprache());
  t.pruefe('K5: ungültige Sprache «"><x» setzt kein ungültiges lang und kein Element <x>', k5u.ungueltig === 0 && !k5u.fremd, k5u);
  t.pruefe('K5: ungültige Sprache fällt auf lang="de-CH" zurück (jede Seite)', k5u.fehlt === 0 && k5u.werte.length === 1 && k5u.werte[0] === 'de-CH', k5u);
  await t.lw(() => { LW.aendern('Sprache', d => { d.sprache = 'fr-CH'; }); LW.editor.zeichne(); });
  await t.warte(() => LW.zustand.doc.sprache === 'fr-CH' && document.querySelectorAll('#lw-seiten .lw-seite').length >= 3, null, 30000);
  await ruhe();
  const k5f = await t.lw(() => __a1a.sprache());
  t.pruefe('K5: Sprache «fr-CH» setzt lang="fr-CH" (jede Seite)', k5f.fehlt === 0 && k5f.ungueltig === 0 && k5f.werte.length === 1 && k5f.werte[0] === 'fr-CH', k5f);

  /* ---------- Kriterium 6: Layout (innere Gegenprobe, nach Kriterium 5 am Dokument mit lang fr-CH) ---------- */
  await t.lw(() => { window.scrollTo(0, 0); document.getElementById('lw-seiten').scrollTop = 0; });
  const mit = await t.lw(() => __a1a.masse());
  const entfernt = await t.lw(() => __a1a.attributeWeg());
  const ohne = await t.lw(() => __a1a.masse());
  let abw = mit.liste.length === ohne.liste.length ? 0 : Infinity;
  if (isFinite(abw)) mit.liste.forEach((r, i) => r.forEach((v, j) => { abw = Math.max(abw, Math.abs(v - ohne.liste[i][j])); }));
  t.pruefe('K6: Rechtecke der ersten 3 Seiten, Rahmen und Absätze mit/ohne die neuen Attribute höchstens 0,5 px auseinander', abw <= 0.5, { abw, n: mit.liste.length, entfernt, fortsetzungen: mit.fortsetzungen });
  t.pruefe('K6: Rahmen stehen dort, wo das Modell sie hinlegt (höchstens 0,5 px)', mit.geprueft > 0 && mit.modellAbw <= 0.5, { modellAbw: mit.modellAbw, geprueft: mit.geprueft });

  /* ---------- Modell sauber: keine Attribute der Sperre oder der Semantik im Dokument ---------- */
  await t.lw(() => LW.editor.syncAusDom && LW.editor.syncAusDom());
  t.pruefe('Modell enthält keine Attribute der Sperre/Semantik (aria-hidden, contenteditable, tabindex, role, aria-*)', await t.lw(() => __a1a.modellSauber()));

  /* ---------- Kriterium 4: Präsentation mit 2 Folien ---------- */
  await t.lw(() => LW.neu('A1a Folien', 'praesentation'));
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'), null, 30000);
  await t.lw(() => { LW.aendern('Folie', d => { d.seiten.push(LW.neueSeite(d, 'titel-inhalt')); }); });
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 2, null, 20000);
  await ruhe();
  const k4p = await t.lw(() => __a1a.namen('Folie'));
  t.pruefe('K4: Präsentation hat Textrahmen und 2 Folien', k4p.textboxen > 0 && k4p.seiten >= 2, k4p);
  t.pruefe('K4: jeder Rahmen mit role=textbox hat einen nicht leeren aria-label (Präsentation)', k4p.ohneName === 0, k4p);
  t.pruefe('K4: jede .lw-seite hat role=group und aria-label «Folie <Zahl>» (Präsentation)', k4p.seiteFalsch === 0, k4p);
}, 'test-a1a');

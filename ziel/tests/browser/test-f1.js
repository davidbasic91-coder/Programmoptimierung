/* test-f1.js (Paket F1, BUG-10, SONST-Q04, IDEE-Q08): Bildwerkzeuge und zentrales Feldregister LW.felder.
   Ein Bild mit Standardfeldern anderer Module (Textumfluss, Rahmenstil, Spiegelung, Ebene, Muster …) oder ein Bildblock mit Umbruch
   darf nicht als «fremd» (Zusatzdaten eines anderen Werkzeugs) gelten. Echte Fremdtypen (Diagramm, Formel, Schaubild, Mermaid, Symbol)
   bleiben geschützt (Negativtest). Aufruf (in ziel/): node tests/browser/test-f1.js */
'use strict';
const H = require('../hilfen');

/* Standardfelder (SPEC F1, Ziel 1) mit je einem gültigen, nicht leeren Wert. */
const RAHMEN_FELDER = { stil: { fuellung: '#ffeecc' }, einpassen: 'fuellen', bildlage: { x: 0, y: 0 }, umfluss: 'rechteck', umflussAbstand: 5, ebene: 'e_1', verborgen: true,
  gruppe: 'g_1', gesperrt: true, spiegelH: true, spiegelV: true, anker: { block: 'b_x', art: 'eigen', dx: 1, dy: 2 }, objektformat: 'of_1', name: 'Logo',
  vonMuster: 'rm1', eigen: ['x'], geloest: true };
const BLOCK_FELDER = { umbruch: { seiteVorher: true }, davor: 3 };
/* Echte Fremdtypen: hier darf nichts verändert werden. */
const FREMD = { diagramm: { art: 'balken' }, formel: 'x^2', schaubild: { art: 'ablauf' }, mermaid: 'graph TD', symbol: { name: 'stern' } };

H.fuehreAus(async t => {
  await H.neuesDokumentUeberOberflaeche(t, 'F1');

  // 1) Register LW.felder (IDEE-Q08)
  const reg = await t.lw(a => {
    var F = LW.felder; if (!F || typeof F.bekanntRahmen !== 'function') return { da: false, ausfuellfelder: !!(F && F.alle && F.einfuegen && F.bearbeiten && F.hinweise) };
    var r = F.bekanntRahmen(), b = F.bekanntBlock();
    var fehlR = Object.keys(a.R).filter(k => !r[k]), fehlB = Object.keys(a.B).filter(k => !b[k]);
    var vorher = Object.keys(F.bekanntRahmen()).length;
    F.registriereRahmen(['testfeld_zz']); F.registriereRahmen(['testfeld_zz']); F.registriereBlock('blocktest_zz');
    var nach = F.bekanntRahmen(), nachB = F.bekanntBlock();
    var kopie = F.bekanntRahmen(); kopie.zerstoert = 1;
    var fr = { id: 'x', typ: 'bild', medienId: 'm', testfeld_zz: 1 }, fb = { id: 'x', typ: 'bild', medienId: 'm', blocktest_zz: 1 };
    return { da: true, fehlR, fehlB, vorher, nachher: Object.keys(nach).length, hatNeu: !!nach.testfeld_zz, hatBlock: !!nachB.blocktest_zz,
      kopieSchuetzt: !F.bekanntRahmen().zerstoert, grund: LW.bilder.fremd({ id: 'r', typ: 'bild', platzhalter: null, rolle: 'frei', bloecke: [], x: 1, y: 1, b: 1, h: 1, drehung: 5, alt: 'a', link: 'l', fassung: 'lern', medienId: 'm', dekorativ: false, material: 1, quelle: 1 }, false) === null && LW.bilder.fremd({ id: 'b', typ: 'bild', medienId: 'm', alt: '', dekorativ: false, b: 1, v: 1, ausrichtung: null, beschriftung: 'x', fassung: 'lern', material: 1, quelle: 1 }, true) === null,
      fremdR: LW.bilder.fremd(fr, false), fremdB: LW.bilder.fremd(fb, true) };
  }, { R: RAHMEN_FELDER, B: BLOCK_FELDER });
  t.pruefe('LW.felder (Feldregister) ist im Kern vorhanden', reg.da, reg);
  /* LW.felder gehört schon den Ausfüllfeldern (36-felder.js, lädt nach dem Kern und weist LW.felder neu zu): beides muss nebeneinander bestehen. */
  t.pruefe('LW.felder: Ausfüllfelder (alle, einfuegen, bearbeiten, hinweise) bleiben erhalten', await t.lw(() => !!(LW.felder && LW.felder.alle && LW.felder.einfuegen && LW.felder.bearbeiten && LW.felder.hinweise)));
  if (reg.da) {
    t.pruefe('LW.felder: alle Standardfelder der Rahmen registriert', reg.fehlR.length === 0, reg.fehlR);
    t.pruefe('LW.felder: Blockfelder umbruch und davor registriert', reg.fehlB.length === 0, reg.fehlB);
    t.pruefe('Bildwerkzeuge: Grundfelder von Rahmen und Block gelten weiter als bekannt', reg.grund, reg);
    t.pruefe('LW.felder: registriereRahmen/-Block nehmen Liste und Einzelnamen, doppelt ist harmlos', reg.hatNeu && reg.hatBlock && reg.nachher === reg.vorher + 1, reg);
    t.pruefe('LW.felder: bekanntRahmen() gibt eine Kopie (Aussen kann das Register nicht verändern)', reg.kopieSchuetzt, reg);
    t.pruefe('LW.felder: nachträglich angemeldetes Feld gilt in LW.bilder.fremd als bekannt', reg.fremdR === null && reg.fremdB === null, reg);
  }

  // 2) B.fremd: Standardfelder (BUG-10, SONST-Q04)
  const fr = await t.lw(a => {
    var rot = [], blockRot = [];
    Object.keys(a.R).forEach(k => { var o = { id: 'r1', typ: 'bild', medienId: 'm', x: 0, y: 0, b: 10, h: 10 }; o[k] = a.R[k]; if (LW.bilder.fremd(o, false) !== null) rot.push(k); });
    Object.keys(a.B).forEach(k => { var o = { id: 'b1', typ: 'bild', medienId: 'm', b: 100, v: 1 }; o[k] = a.B[k]; if (LW.bilder.fremd(o, true) !== null) blockRot.push(k); });
    var alle = { id: 'r1', typ: 'bild', medienId: 'm' }; Object.keys(a.R).forEach(k => { alle[k] = a.R[k]; });
    return { rot, blockRot, alleRahmen: LW.bilder.fremd(alle, false),
      muster: LW.bilder.fremd({ id: 'r1', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 0, y: 0, b: 1, h: 1, medienId: 'm', vonMuster: 'x', eigen: ['b'], geloest: false }, false),
      umbruch: LW.bilder.fremd({ id: 'b1', typ: 'bild', medienId: 'm', umbruch: { seiteVorher: true } }, true) };
  }, { R: RAHMEN_FELDER, B: BLOCK_FELDER });
  t.pruefe('Freies Bild mit Standardfeldern anderer Module (Umfluss, Stil, Spiegelung, Ebene …) gilt nicht als fremd', fr.rot.length === 0 && fr.alleRahmen === null, fr);
  t.pruefe('Bildblock mit umbruch/davor gilt nicht als fremd', fr.blockRot.length === 0 && fr.umbruch === null, fr);
  t.pruefe('Bildrahmen aus dem Muster (vonMuster, eigen, geloest) gilt nicht als fremd', fr.muster === null, fr.muster);
  t.pruefe('Feld mit Wert null oder fehlend zählt nicht (wie bisher)', await t.lw(() => LW.bilder.fremd({ id: 'r', typ: 'bild', medienId: 'm', umfluss: null, zzz: null }, false) === null));

  // 3) Kriterium 3: echte Fremdtypen bleiben geschützt (Negativtest)
  const neg = await t.lw(a => {
    var aus = {};
    Object.keys(a).forEach(k => {
      var r = { id: 'r1', typ: 'bild', medienId: 'm', x: 0, y: 0, b: 10, h: 10 }; r[k] = a[k];
      var b = { id: 'b1', typ: 'bild', medienId: 'm', b: 100, v: 1 }; b[k] = a[k];
      var rr = { id: 'r2', typ: 'bild', medienId: 'm', umfluss: 'rechteck', stil: {}, vonMuster: 'x' }; rr[k] = a[k];   // auch gemischt mit Standardfeldern
      aus[k] = { rahmen: LW.bilder.fremd(r, false), block: LW.bilder.fremd(b, true), gemischt: LW.bilder.fremd(rr, false) };
    });
    return aus;
  }, FREMD);
  Object.keys(FREMD).forEach(k => {
    t.pruefe('«' + k + '» bleibt fremd (Rahmen und Block)', neg[k].rahmen === k && neg[k].block === k, neg[k]);
    t.pruefe('«' + k + '» bleibt fremd, auch gemischt mit Standardfeldern (die Standardfelder werden nicht gemeldet)', neg[k].gemischt === k, neg[k]);
  });
  // und: ein unbekanntes Zusatzfeld sperrt weiterhin
  t.pruefe('Unbekanntes Zusatzfeld sperrt weiterhin', await t.lw(() => LW.bilder.fremd({ id: 'r', typ: 'bild', medienId: 'm', irgendwas: 1 }, false) === 'irgendwas'));

  // 4) Werkzeuge an echten Objekten: Zuschneiden, Drehen, Ersetzen, Rechtsklick, Doppelklick
  const vorb = await t.lw(async a => {
    function png(b, h) { var cv = document.createElement('canvas'); cv.width = b; cv.height = h; var c = cv.getContext('2d'); c.fillStyle = '#c33'; c.fillRect(0, 0, b, h); c.fillStyle = '#33c'; c.fillRect(0, 0, b / 2, h / 2); return new Promise(r => cv.toBlob(r, 'image/png')); }
    var m = await LW.medien.speichere(await LW.medien.ausBlob(await png(40, 20), 'a.png'), LW.zustand.doc.id), mid = m.id || m;
    var med = await LW.medien.hole(mid);
    LW.aendern('Bilder', d => {
      var s = d.seiten[0]; s.rahmen = s.rahmen || [];
      a.fall.forEach((f, i) => { var r = LW.neuerBildrahmen(med, 20 + i * 5, 20 + i * 30, 60); r.id = 'rf' + i; Object.assign(r, f); s.rahmen.push(r); });
      d.master = d.master || {}; d.master.elemente = (d.master.elemente || []).concat([{ id: 'mel1', typ: 'bild', platzhalter: null, rolle: 'frei', bloecke: [], x: 20, y: 140, b: 60, h: 30, medienId: mid }]);
      var st = Object.values(d.stories || {})[0];
      if (st) { var bb = LW.neuerBildblock(med, 80); bb.id = 'bbl1'; bb.umbruch = { seiteVorher: true }; st.bloecke.push(bb); }
    });
    return { mid, rahmen: a.fall.length, block: !!LW.block('bbl1') };
  }, { fall: [{ umfluss: 'rechteck', umflussAbstand: 5 }, { stil: { fuellung: '#ffeecc', radius: 3 } }, { spiegelH: true }, { vonMuster: 'mel1', eigen: ['x', 'y', 'b', 'h', 'medienId'] }, { ebene: 'e_1', name: 'Logo', gesperrt: false }] });
  t.pruefe('Vorbereitung: fünf freie Bilder und ein Bildblock mit Umbruch', vorb.rahmen === 5 && vorb.block, vorb);
  const erhalten = await t.lw(() => { var r = LW.zustand.doc.seiten[0].rahmen; return [['rf0', 'umfluss'], ['rf1', 'stil'], ['rf2', 'spiegelH'], ['rf3', 'vonMuster'], ['rf4', 'ebene']].filter(p => { var x = r.find(q => q.id === p[0]); return !x || x[p[1]] == null; }); });
  t.pruefe('Vorbereitung: die Standardfelder sind im Modell erhalten geblieben (nichts nachgeführt/entfernt)', erhalten.length === 0, erhalten);

  for (let i = 0; i < 5; i++) {
    const id = 'rf' + i;
    const r = await t.lw(async id => {
      var vorh = LW.zustand.doc.seiten[0].rahmen.find(r => r.id === id); if (!vorh) return { fehlt: true, zugeschnitten: false };
      var z = LW.bilder.ziel({ rahmenId: id }); var m0 = LW.zustand.doc.seiten[0].rahmen.find(r => r.id === id).medienId;
      var fremd = z && z.fremd;
      var ok1 = await LW.bilder.zuschneide(z, { l: 10, r: 10, o: 0, u: 0 });
      var r1 = LW.zustand.doc.seiten[0].rahmen.find(r => r.id === id), m1 = r1.medienId, b1 = r1.b;
      var ok2 = await LW.bilder.drehe(LW.bilder.ziel({ rahmenId: id }), 'rechts');
      var r2 = LW.zustand.doc.seiten[0].rahmen.find(r => r.id === id), m2 = r2.medienId;
      var blob = await (await fetch(document.querySelector('img') ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' : '')).blob();
      var ok3 = await LW.bilder.ersetze(LW.bilder.ziel({ rahmenId: id }), blob, 'neu.png');
      var m3 = LW.zustand.doc.seiten[0].rahmen.find(r => r.id === id).medienId;
      LW.objekte.waehle([id]); var menue = LW.objekte.menue().map(e => e && e.text).filter(Boolean);
      var offen0 = document.querySelectorAll('[role=dialog]').length;
      LW.melde('objekt-doppelklick', { rahmenId: id, typ: 'bild' });
      return { fremd, ok1, zugeschnitten: m1 !== m0 && b1 < 60, ok2, gedreht: m2 !== m1, ok3, ersetzt: m3 !== m2, menue, dialogNeu: document.querySelectorAll('[role=dialog]').length > offen0, dialogText: (document.querySelector('[role=dialog]') || {}).textContent };
    }, id);
    const klar = r.zugeschnitten && r.gedreht && r.ersetzt && r.menue.includes('Zuschneiden …') && r.menue.includes('Nach rechts drehen') && r.dialogNeu;
    t.pruefe('Freies Bild Fall ' + i + ': Zuschneiden, Drehen, Ersetzen, Rechtsklick, Doppelklick', klar, { fehlt: r.fehlt, fremd: r.fremd, ok: [r.ok1, r.ok2, r.ok3], menue: r.menue.length, dialogNeu: r.dialogNeu });
    await t.page.keyboard.press('Escape');
  }

  // Bildblock mit Umbruch: Werkzeuge
  const bl = await t.lw(async () => {
    var z = LW.bilder.ziel({ blockId: 'bbl1' }); if (!z) return { z: null };
    var m0 = z.block.medienId, fremd = z.fremd;
    var ok = await LW.bilder.drehe(z, 'rechts');
    var f = LW.block('bbl1');
    return { fremd, ok, gedreht: !!f && f.block.medienId !== m0 };
  });
  t.pruefe('Bildblock mit umbruch: Drehen funktioniert', bl.ok === true && bl.gedreht, bl);
}, 'Bildwerkzeuge und Feldregister (F1)');

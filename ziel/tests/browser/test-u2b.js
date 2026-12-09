/* test-u2b.js (Paket U2b, UX-12 Teil 1): Kästen und Formen direkt auf der Seite schreiben (docs/SPEC-runde-2.md, Paket U2b).
   Je Ja/Nein-Kriterium der SPEC eine Prüfung, dazu die Auflagen aus der Vorstudie (Issue #19) und die Bedingung von A für die
   dritte Hülle um LW.aendern (Test mit aktivem Schutz und mit Kommentaren).
   K1   Doppelklick auf den Text eines Kastens «Merken»: kein Dialog, Textfeld contenteditable="true" mit Fokus
   K2   «XYZ» tippen, daneben klicken: block.text enthält XYZ, genau 1 neuer Schritt (Name wie beim Dialog), 1 × ⌘Z entfernt XYZ
   K3   Esc mitten im Schreiben: Modell unverändert, kein neuer Schritt, Kasten danach wieder gewählt
   K4   Eingefügter fetter, farbiger Text bleibt nur <b> (kein style, kein <font>)
   K5   Rechtsklick «… bearbeiten …» und Enter auf dem gewählten Kasten öffnen den Dialog
   K6   Lösung GEHEIM: nie in der Ansicht und im PDF «Lernende», nie auf der Seite beschreibbar
   K7   Doppelklick auf ein Rechteck: «Hallo» direkt schreibbar, rahmen.text === 'Hallo', 1 Schritt
   K8   Linie mit Pfeil: Dialog «Form bearbeiten»; Blockpfeil pfeil-rechts: direkt schreibbar
   K9   PDF mit inline geändertem Kasten enthält den neuen Text; Formtext im Modell (im PDF steht er als Bild)
   K10  Zahl der Schaltflächen im Band unverändert; git diff an 10-editor.js leer
   Dazu: Titel, Tab, Enter (Zeilenumbruch), Feld bleibt beim automatischen Speichern offen, rascher zweiter Doppelklick, Fett im Band, Moduswechsel von aussen, ⌘S, Kommentare, Schutz, keine Seitenfehler (ladeSchrift).
   Aufruf (in ziel/tests): node browser/test-u2b.js */
'use strict';
const H = require('../hilfen'), path = require('path');
const { execFileSync } = require('child_process');

/* ---------- Hilfen in der Seite ---------- */
const schritte = t => t.lw(() => LW.verlaufStand().rueck);
const letzterSchritt = t => t.lw(() => LW.verlaufStand().letzter);
const dialoge = t => t.lw(() => [...document.querySelectorAll('[role=dialog]')].filter(d => d.getBoundingClientRect().width > 0).map(d => (d.innerText || '').replace(/\s+/g, ' ').slice(0, 40)));
async function schliesseDialoge(t) {
  for (let i = 0; i < 3 && (await dialoge(t)).length; i++) {
    await t.page.keyboard.press('Escape');
    await t.warte(() => ![...document.querySelectorAll('[role=dialog]')].some(d => d.getBoundingClientRect().width > 0), null, 3000).catch(() => {});
  }
}
async function neuesDok(t, titel) { await schliesseDialoge(t); await H.neuesDokumentUeberOberflaeche(t, titel); }
async function kastenAnlegen(t, art, text, loesung) {
  const id = await t.lw(o => {
    LW.fuehreAus('kasten.einfuegen', o.art);
    var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.typ === 'kasten') r = b.id; })));
    if (r) LW.aendern('Probe: Kasten füllen', d => { d.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === r) { b.text = o.text; if (o.loesung) b.loesung = o.loesung; } }))); });
    return r;
  }, { art: art || 'merken', text: text == null ? 'Ausgangstext' : text, loesung: loesung });
  await t.warte(i => { var e = document.querySelector('#lw-seiten [data-block="' + i + '"] .lw-kasten-text'); return !!e && e.textContent.length > 0; }, id);
  return id;
}
async function formAnlegen(t, form, text) {
  const id = await t.lw(o => {
    var vorher = {}; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(r => { vorher[r.id] = 1; }));
    LW.fuehreAus('form.einfuegen', o.form);
    var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => { if (x.typ === 'form' && !vorher[x.id]) r = x.id; }));
    if (r && o.text != null) LW.aendern('Probe: Form füllen', d => { d.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === r) x.text = o.text; })); });
    return r;
  }, { form, text });
  await t.warte(i => !!document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] .lw-form'), id);
  return id;
}
const kastenModell = (t, id) => t.lw(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = JSON.parse(JSON.stringify(b)); }))); return r; }, id);
const formModell = (t, id) => t.lw(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => { if (x.id === i) r = JSON.parse(JSON.stringify(x)); })); return r; }, id);
/* beschreibbares Feld in einem Kasten-Block oder einem Formrahmen */
const FELD = function (o) {
  var w = o.kasten ? document.querySelector('#lw-seiten [data-block="' + o.id + '"]') : document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + o.id + '"]');
  var f = w ? w.querySelector('[contenteditable="true"]') : null, a = document.activeElement;
  return { da: !!f, fokus: !!(f && a && (a === f || f.contains(a))), klasse: f ? f.className : '', text: f ? f.textContent : null, html: f ? f.innerHTML : null };
};
const feld = (t, id, kasten) => t.lw(FELD, { id, kasten: !!kasten });
async function mitte(t, sel) {
  await t.lw(s => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); var e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel);
  const b = await t.page.locator(sel).first().boundingBox();
  if (!b) throw new Error('nicht sichtbar: ' + sel);
  return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
}
/* Doppelklick, dann warten bis ein Dialog offen ist oder ein Feld den Fokus hat */
async function doppelklick(t, sel, id, kasten) {
  const p = await mitte(t, sel);
  await t.page.mouse.dblclick(p.x, p.y);
  await t.warte(new Function('o', 'var F = ' + FELD.toString() + '; return F(o).fokus || [...document.querySelectorAll("[role=dialog]")].some(function (d) { return d.getBoundingClientRect().width > 0; });'), { id, kasten: !!kasten }, 5000).catch(() => {});
  return feld(t, id, kasten);
}
const kastenText = id => '#lw-seiten [data-block="' + id + '"] .lw-kasten-text';
const formSel = id => '#lw-seiten .lw-rahmen[data-rahmen="' + id + '"] .lw-form';
/* Schreibmarke ans Ende des Felds (wie A's Skript, ohne Tastatur) und tippen */
async function tippe(t, text) {
  await t.lw(() => { var a = document.activeElement, h = a && a.closest ? a.closest('[contenteditable="true"]') : null; if (!h) return; var s = getSelection(); s.selectAllChildren(h); s.collapseToEnd(); });
  await t.page.keyboard.type(text);
}
/* Klick in den letzten leeren Absatz (daneben) */
async function klickDaneben(t) {
  const p = await t.lw(() => {
    var k = [...document.querySelectorAll('#lw-seiten .lw-seite [data-block]')].filter(e => !e.classList.contains('lw-fest') && e.getBoundingClientRect().height > 0);
    var e = k[k.length - 1]; if (!e) return null; var q = e.getBoundingClientRect(); return { x: Math.round(q.left + 20), y: Math.round(q.top + q.height / 2) };
  });
  await t.page.mouse.click(p.x, p.y);
}
const zu = (t, id, kasten) => t.warte(o => { var w = o.kasten ? document.querySelector('#lw-seiten [data-block="' + o.id + '"]') : document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + o.id + '"]'); return !!w && !w.querySelector('[contenteditable="true"]'); }, { id, kasten: !!kasten }, 5000).then(() => true, () => false);
async function pdfText(t) {
  const pdf = await H.download(t, 'export.pdf');
  return t.lw(async b => {
    var u8 = Uint8Array.from(atob(b), c => c.charCodeAt(0));
    var m = await import(new URL('lib/pdfjs-pdf.min.js', document.baseURI).href); m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker.min.js', document.baseURI).href;
    var doc = await m.getDocument({ data: u8.slice(0), isEvalSupported: false }).promise, txt = [];
    for (var i = 1; i <= doc.numPages; i++) txt.push((await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
    return txt.join('\n').replace(/\s+/g, ' ');
  }, pdf.bytes.toString('base64'));
}
const SEITENTEXT = () => (document.getElementById('lw-seiten') || {}).innerText || '';
async function modus(t, m) { await t.lw(x => LW.setzeModus(x), m); await t.warte(x => LW.zustand.modus === x && document.querySelector('#lw-seiten .lw-seite'), m); }
/* Kasten inline ändern: Doppelklick, tippen, daneben klicken. Rückgabe: { vor, nach, ok } */
async function kastenInline(t, id, text) {
  const vor = await schritte(t);
  const f = await doppelklick(t, kastenText(id), id, true);
  if (!(f.da && f.fokus)) { await schliesseDialoge(t); return { vor, nach: vor, ok: false }; }
  await tippe(t, text);
  await klickDaneben(t);
  await zu(t, id, true);
  await t.warte(v => LW.verlaufStand().rueck > v, vor, 5000).catch(() => {});
  return { vor, nach: await schritte(t), ok: true };
}

H.fuehreAus(async t => {
  const p = t.page;
  const RUECK = (process.platform === 'darwin' ? 'Meta' : 'Control') + '+z';

  /* ================= K1, K2: Doppelklick, tippen, daneben klicken, ⌘Z ================= */
  await neuesDok(t, 'U2b Kasten');
  const band0 = await t.lw(() => document.querySelectorAll('#lw-band button').length);
  let id = await kastenAnlegen(t);
  let f = await doppelklick(t, kastenText(id), id, true);
  let d = await dialoge(t);
  t.pruefe('K1 Doppelklick auf den Kastentext öffnet keinen Dialog', d.length === 0, d);
  t.pruefe('K1 Textfeld des Kastens ist contenteditable="true" und hat den Fokus', f.da && f.fokus, f);
  t.pruefe('K1 das Feld ist der Text (.lw-kasten-text), nicht die Lösung', /lw-kasten-text/.test(f.klasse), f.klasse);
  let vor = await schritte(t);
  if (f.da && f.fokus) {
    await tippe(t, ' XYZ');
    await klickDaneben(t);
    t.pruefe('K2 Verlassen schliesst das Feld', await zu(t, id, true));
    await t.warte(v => LW.verlaufStand().rueck > v, vor, 5000).catch(() => {});
  } else await schliesseDialoge(t);
  let m = await kastenModell(t, id);
  t.pruefe('K2 block.text enthält «XYZ»', /XYZ/.test(m.text), m.text);
  t.pruefe('K2 genau 1 neuer Rückgängig-Schritt', (await schritte(t)) - vor === 1, (await schritte(t)) - vor);
  t.pruefe('K2 Name des Schritts wie über den Dialog («Baustein ändern»)', (await letzterSchritt(t)) === 'Baustein ändern', await letzterSchritt(t));
  await p.keyboard.press(RUECK);
  const weg = await t.warte(i => { var r = null; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = b; }))); return r && !/XYZ/.test(r.text) && LW.verlaufStand().vor > 0; }, id, 3000).then(() => true, () => false);
  t.pruefe('K2 1 × ⌘Z entfernt «XYZ», der Ausgangstext ist wieder da', /XYZ/.test(m.text) && weg && (await kastenModell(t, id)).text === 'Ausgangstext', (await kastenModell(t, id)).text);
  if (!/XYZ/.test(m.text)) await t.lw(() => LW.wiederholen());   // nur falls K2 scheitert: ⌘Z nahm dann «Probe: Kasten füllen» zurück

  /* ================= Titel: Doppelklick auf die Beschriftung, Enter übernimmt ================= */
  vor = await schritte(t);
  f = await doppelklick(t, '#lw-seiten [data-block="' + id + '"] .lw-kasten-name', id, true);
  t.pruefe('Titel: Doppelklick auf die Beschriftung macht sie beschreibbar (kein Dialog)', f.da && f.fokus && /lw-kasten-name/.test(f.klasse) && !(await dialoge(t)).length, f);
  if (f.da && f.fokus) {
    await t.lw(() => { var a = document.activeElement; var s = getSelection(); s.selectAllChildren(a); });
    await p.keyboard.type('Mein Titel');
    await p.keyboard.press('Enter');
    await zu(t, id, true);
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  t.pruefe('Titel: Enter übernimmt die Beschriftung (block.titel), 1 Schritt', m.titel === 'Mein Titel' && (await schritte(t)) - vor === 1, { titel: m.titel, n: (await schritte(t)) - vor });

  /* ================= Enter im Text: Zeilenumbruch, Tab übernimmt und wählt den Kasten ================= */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' Z1');
    await p.keyboard.press('Enter');
    await p.keyboard.type('Z2');
    const zwischen = await feld(t, id, true);
    t.pruefe('Enter im Kastentext bleibt im Feld (Zeilenumbruch, kein neuer Absatz)', zwischen.da && /Z1/.test(zwischen.text) && /Z2/.test(zwischen.text), zwischen);
    await p.keyboard.press('Tab');
    await zu(t, id, true);
  } else { t.pruefe('Enter im Kastentext bleibt im Feld (Zeilenumbruch, kein neuer Absatz)', false); await schliesseDialoge(t); }
  m = await kastenModell(t, id);
  t.pruefe('Tab übernimmt: Text mit <br> im Modell, 1 Schritt', /Z1<br>Z2/.test(m.text) && (await schritte(t)) - vor === 1, { text: m.text, n: (await schritte(t)) - vor });
  t.pruefe('Tab: danach ist der Kasten wieder gewählt', f.da && await t.warte(i => LW.editor.festGewaehlt() === i, id, 3000).then(() => true, () => false));

  /* ================= Rascher zweiter Doppelklick und automatisches Speichern =================
     Gemessen vor der Behebung: (a) waehleWieder nahm 60 ms nach dem Schliessen einem gleich wieder geöffneten Feld den Fokus,
     (b) das automatische Speichern (1,5 s nach einer Änderung) schloss das Feld mitten im Tippen. Tab hat eben geändert, das Speichern steht an. */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  let rasch = false, gespeichert = false, offenDanach = null;
  if (f.da && f.fokus) {
    const t0 = await t.lw(() => performance.now());
    await t.warte(x => performance.now() - x > 200, t0, 3000).catch(() => {});
    rasch = (await feld(t, id, true)).fokus;
    await tippe(t, ' A');
    gespeichert = await t.warte(() => LW.zustand.speicher === 'gespeichert', null, 6000).then(() => true, () => false);
    offenDanach = await feld(t, id, true);
    await p.keyboard.type('B');
    await klickDaneben(t); await zu(t, id, true);
    await t.warte(v => LW.verlaufStand().rueck > v, vor, 5000).catch(() => {});
  } else await schliesseDialoge(t);
  t.pruefe('Rascher zweiter Doppelklick: das Feld behält den Fokus (kein späteres Wiederwählen)', rasch, f);
  t.pruefe('Automatisches Speichern bei offenem Feld: Feld bleibt offen mit Fokus', gespeichert && !!offenDanach && offenDanach.da && offenDanach.fokus, { gespeichert, offenDanach });
  m = await kastenModell(t, id);
  t.pruefe('Automatisches Speichern: « AB» ganz im Modell, 1 Schritt', / AB$/.test(m.text) && (await schritte(t)) - vor === 1, { text: m.text, n: (await schritte(t)) - vor });

  /* ================= K3: Esc ================= */
  vor = await schritte(t);
  const m0 = await kastenModell(t, id);
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' ABC');
    t.pruefe('K3 getippter Text steht im Feld', /ABC/.test((await feld(t, id, true)).text));
    await p.keyboard.press('Escape');
    await zu(t, id, true);
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  const domText = await t.lw(s => (document.querySelector(s) || {}).textContent, kastenText(id));
  t.pruefe('K3 Esc: Modell unverändert', JSON.stringify(m) === JSON.stringify(m0), m);
  t.pruefe('K3 Esc: kein neuer Rückgängig-Schritt', (await schritte(t)) === vor, (await schritte(t)) - vor);
  t.pruefe('K3 Esc: «ABC» ist nicht auf der Seite', !/ABC/.test(domText || ''), domText);
  t.pruefe('K3 Esc: danach ist der Kasten wieder gewählt (Fokus nicht in der Statusleiste)', f.da && await t.warte(i => LW.editor.festGewaehlt() === i, id, 3000).then(() => true, () => false));

  /* ================= ⌘Z im Feld: nimmt nur das Getippte im Feld zurück ================= */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' QQQ');
    await p.keyboard.press(RUECK);
    const nachZ = await feld(t, id, true);
    t.pruefe('⌘Z im offenen Feld: Feld bleibt offen, «QQQ» weg, Modell und Verlauf unverändert', nachZ.da && !/QQQ/.test(nachZ.text) && (await schritte(t)) === vor && (await t.lw(() => LW.verlaufStand().vor)) === 0, nachZ);
    await p.keyboard.press('Escape'); await zu(t, id, true);
  } else { t.pruefe('⌘Z im offenen Feld: Feld bleibt offen, «QQQ» weg, Modell und Verlauf unverändert', false); await schliesseDialoge(t); }

  /* ================= K4: Einfügen ================= */
  f = await doppelklick(t, kastenText(id), id, true);
  let einf = null;
  if (f.da && f.fokus) {
    await t.lw(() => { var a = document.activeElement; var s = getSelection(); s.selectAllChildren(a); s.collapseToEnd(); });
    const verhindert = await t.lw(i => {
      var fe = document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]');
      var dt = new DataTransfer(); dt.setData('text/html', '<b style="color:red;font-size:30px">FETT</b> <font color="red" face="Arial">FONT</font><div class="x">ZEILE</div>'); dt.setData('text/plain', 'FETT FONT');
      var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); fe.dispatchEvent(ev); return ev.defaultPrevented;
    }, id);
    t.pruefe('K4 Einfügen im Feld wird vom Feld behandelt (kein zweiter Kasten, kein Browser-Standard)', verhindert);
    await klickDaneben(t); await zu(t, id, true);
    einf = await t.lw(i => {
      var e = document.querySelector('#lw-seiten [data-block="' + i + '"] .lw-kasten-text'), r = null;
      LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.id === i) r = b.text; })));
      var h = document.createElement('div'); h.innerHTML = e.innerHTML + r; var tags = {}; h.querySelectorAll('*').forEach(n => { tags[n.localName] = 1; });
      var kaesten = 0; LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(x => (x.bloecke || []).forEach(b => { if (b.typ === 'kasten') kaesten++; })));
      return { html: e.innerHTML, modell: r, tags: Object.keys(tags), kaesten };
    }, id);
  } else await schliesseDialoge(t);
  t.pruefe('K4 eingefügter Text steht im Modell', !!einf && /FETT/.test(einf.modell) && /FONT/.test(einf.modell) && /ZEILE/.test(einf.modell), einf);
  t.pruefe('K4 <b> bleibt, kein style, kein <font>, nur b/i/u/br', !!einf && /<b>FETT<\/b>/.test(einf.modell) && !/style|<font/i.test(einf.html + einf.modell) && einf.tags.every(x => /^(b|i|u|br)$/.test(x)), einf);
  t.pruefe('K4 es entsteht kein zweiter Kasten', !einf || einf.kaesten === 1, einf);

  /* ================= Fett im Band bei offener Markierung im Feld: schliesst ohne Verlust (Entscheid A, Punkt 4) ================= */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' BANDFETT');
    await t.lw(() => { var a = document.activeElement, s = getSelection(); s.selectAllChildren(a); });
    const fk = p.locator('#lw-band button[data-befehl="text.fett"], #lw-band button[aria-label^="Fett"]').filter({ visible: true }).first();
    if (await fk.count()) await fk.click(); else await t.lw(() => LW.fuehreAus('text.fett'));
    await zu(t, id, true);
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  t.pruefe('Fett im Band: Feld zu, Text übernommen, genau 1 Schritt', /BANDFETT/.test(m.text) && (await schritte(t)) - vor === 1, { text: m.text, n: (await schritte(t)) - vor });

  /* ================= Moduswechsel von aussen und ⌘S bei offenem Feld ================= */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' MODUS');
    await modus(t, 'lernende'); await modus(t, 'bearbeiten');
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  t.pruefe('LW.setzeModus bei offenem Feld: Text übernommen, 1 Schritt, Feld zu', /MODUS/.test(m.text) && (await schritte(t)) - vor === 1 && !(await feld(t, id, true)).da, { text: m.text, n: (await schritte(t)) - vor });
  f = await doppelklick(t, kastenText(id), id, true);
  if (f.da && f.fokus) {
    await tippe(t, ' SICHERN');
    await p.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+s');
    await t.warte(() => [...document.querySelectorAll('.lw-toast')].some(x => /Gespeichert/.test(x.innerText)), null, 10000).catch(() => {});
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  const gesp = await t.lw(i => { var k = Object.keys(localStorage).filter(x => localStorage.getItem(x).indexOf('SICHERN') >= 0); return k.length; }, id);
  t.pruefe('⌘S bei offenem Feld: zuerst übernommen, dann gespeichert', /SICHERN/.test(m.text) && gesp > 0, { text: m.text, gesp });

  /* ================= K5: Dialog bleibt über Rechtsklick und Enter ================= */
  const kopf = '#lw-seiten [data-block="' + id + '"] .lw-kasten-kopf';
  let q = await mitte(t, kopf);
  await p.mouse.click(q.x, q.y);
  t.pruefe('K5 Klick wählt den Kasten', await t.warte(i => LW.editor.festGewaehlt() === i, id, 3000).then(() => true, () => false));
  await p.mouse.click(q.x, q.y, { button: 'right' });
  const eintrag = p.locator('[role=menuitem], .lw-menu button').filter({ hasText: /Baustein bearbeiten/ }).filter({ visible: true }).first();
  let menu = await eintrag.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
  t.pruefe('K5 Rechtsklick zeigt «Baustein bearbeiten …»', menu);
  if (menu) await eintrag.click();
  t.pruefe('K5 «Baustein bearbeiten …» öffnet den Dialog', await t.warte(() => { var x = document.querySelector('.lw-dialog--kasten'); return !!x && x.getBoundingClientRect().width > 0; }, null, 4000).then(() => true, () => false));
  await p.locator('.lw-dialog--kasten').getByRole('button', { name: /Abbrechen/ }).click().catch(() => {});
  await t.warte(i => !document.querySelector('.lw-dialog--kasten') && LW.editor.festGewaehlt() === i, id, 4000).catch(() => {});
  await p.keyboard.press('Enter');
  t.pruefe('K5 Enter auf dem gewählten Kasten öffnet den Dialog', await t.warte(() => { var x = document.querySelector('.lw-dialog--kasten'); return !!x && x.getBoundingClientRect().width > 0; }, null, 4000).then(() => true, () => false));
  await schliesseDialoge(t);

  /* ================= K6: Lösung ================= */
  await neuesDok(t, 'U2b Lösung');
  id = await kastenAnlegen(t, 'kq', 'Frage', 'GEHEIM');
  t.pruefe('K6 Kontrolle: in der Lehrfassung steht GEHEIM auf der Seite', /GEHEIM/.test(await t.lw(SEITENTEXT)));
  await modus(t, 'lernende'); const lernVor = await t.lw(SEITENTEXT); await modus(t, 'bearbeiten');
  t.pruefe('K6 Lernende vor der Änderung: kein GEHEIM', !/GEHEIM/.test(lernVor));
  f = await doppelklick(t, '#lw-seiten [data-block="' + id + '"] .lw-kasten-loesung-text', id, true);
  t.pruefe('K6 Doppelklick auf die Lösung macht nichts beschreibbar', !f.da, f);
  await schliesseDialoge(t);
  await t.warte(i => !document.querySelector('#lw-seiten [data-block="' + i + '"] [contenteditable="true"]'), id, 3000).catch(() => {});
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  let loesOffen = null;
  if (f.da && f.fokus) {
    loesOffen = await t.lw(i => { var b = document.querySelector('#lw-seiten [data-block="' + i + '"]'); return [...b.querySelectorAll('[contenteditable="true"]')].some(x => /GEHEIM/.test(x.textContent) || x.closest('.lw-kasten-loesung')); }, id);
    await tippe(t, ' NEU');
    await klickDaneben(t); await zu(t, id, true);
    await t.warte(v => LW.verlaufStand().rueck > v, vor, 5000).catch(() => {});
  } else await schliesseDialoge(t);
  t.pruefe('K6 bei offenem Feld ist die Lösung nicht beschreibbar', !loesOffen);
  m = await kastenModell(t, id);
  t.pruefe('K6 Inline-Änderung im Modell, Lösung bleibt erhalten', /NEU/.test(m.text) && m.loesung === 'GEHEIM', m);
  await modus(t, 'lernende');
  const lernNach = await t.lw(SEITENTEXT);
  const pdfLern = await pdfText(t);
  await modus(t, 'bearbeiten');
  t.pruefe('K6 Lernende nach der Änderung: kein GEHEIM', !/GEHEIM/.test(lernNach));
  t.pruefe('K6 PDF Lernende: kein GEHEIM', !/GEHEIM/.test(pdfLern), pdfLern.slice(0, 200));
  t.pruefe('K6 Kontrolle: PDF Lernende enthält den neuen Text', /NEU/.test(pdfLern), pdfLern.slice(0, 200));

  /* ================= K7: Rechteck ================= */
  await neuesDok(t, 'U2b Form');
  let fid = await formAnlegen(t, 'rechteck');
  vor = await schritte(t);
  f = await doppelklick(t, formSel(fid), fid, false);
  d = await dialoge(t);
  t.pruefe('K7 Doppelklick auf ein Rechteck: Feld in der Form beschreibbar mit Fokus, kein Dialog', f.da && f.fokus && d.length === 0, { f, d });
  if (f.da && f.fokus) {
    await tippe(t, 'Hallo');
    await klickDaneben(t); await zu(t, fid, false);
    await t.warte(v => LW.verlaufStand().rueck > v, vor, 5000).catch(() => {});
  } else await schliesseDialoge(t);
  let fm = await formModell(t, fid);
  t.pruefe('K7 rahmen.text === «Hallo», 1 Schritt «Form ändern»', fm.text === 'Hallo' && (await schritte(t)) - vor === 1 && (await letzterSchritt(t)) === 'Form ändern', { text: fm.text, n: (await schritte(t)) - vor, s: await letzterSchritt(t) });
  t.pruefe('K7 der Text steht danach in der Form auf der Seite', await t.lw(i => /Hallo/.test((document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"] .lw-form-text') || {}).textContent || ''), fid));
  /* Esc in der Form: Text bleibt, keine Änderung, Form wieder gewählt */
  vor = await schritte(t);
  f = await doppelklick(t, formSel(fid), fid, false);
  if (f.da && f.fokus) { await tippe(t, 'XX'); await p.keyboard.press('Escape'); await zu(t, fid, false); } else await schliesseDialoge(t);
  fm = await formModell(t, fid);
  t.pruefe('Form Esc: Modell unverändert, kein Schritt', fm.text === (f.da ? 'Hallo' : fm.text) && (await schritte(t)) === vor, { text: fm.text, n: (await schritte(t)) - vor });
  t.pruefe('Form Esc: Form danach wieder gewählt, «XX» nicht auf der Seite', f.da && (await t.lw(i => LW.objekte.gewaehlt().join() === i, fid)) && !(await t.lw(i => /XX/.test(document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + i + '"]').textContent), fid)));
  /* mehrzeilig mit Enter */
  vor = await schritte(t);
  f = await doppelklick(t, formSel(fid), fid, false);
  if (f.da && f.fokus) { await tippe(t, ''); await p.keyboard.press('Enter'); await p.keyboard.type('Welt'); await klickDaneben(t); await zu(t, fid, false); } else await schliesseDialoge(t);
  fm = await formModell(t, fid);
  t.pruefe('Form: Enter gibt eine neue Zeile («Hallo\\nWelt»)', fm.text === 'Hallo\nWelt', fm.text);
  /* «Form bearbeiten …» im Kontextmenü öffnet weiter den Dialog */
  await t.lw(i => LW.objekte.waehle([i]), fid);
  q = await mitte(t, formSel(fid));
  await p.mouse.click(q.x, q.y, { button: 'right' });
  const fe = p.locator('[role=menuitem], .lw-menu button').filter({ hasText: /Form bearbeiten/ }).filter({ visible: true }).first();
  menu = await fe.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
  if (menu) await fe.click();
  t.pruefe('Kontextmenü «Form bearbeiten …» öffnet den Dialog', menu && await t.warte(() => [...document.querySelectorAll('[role=dialog]')].some(x => x.getBoundingClientRect().width > 0 && /Form bearbeiten/.test(x.innerText)), null, 4000).then(() => true, () => false));
  await schliesseDialoge(t);
  /* Enter auf der gewählten Form: wie heute der Dialog (vorsichtige Lesart, SPEC sagt dazu nichts) */
  await t.lw(i => LW.objekte.waehle([i]), fid);
  await p.keyboard.press('Enter');
  t.pruefe('Enter auf der gewählten Form öffnet weiter den Dialog', await t.warte(() => [...document.querySelectorAll('[role=dialog]')].some(x => x.getBoundingClientRect().width > 0 && /Form bearbeiten/.test(x.innerText)), null, 4000).then(() => true, () => false));
  await schliesseDialoge(t);

  /* ================= K8: Linie mit Pfeil, Blockpfeil ================= */
  await neuesDok(t, 'U2b Pfeil');
  const lid = await formAnlegen(t, 'pfeil-linie');
  f = await doppelklick(t, formSel(lid), lid, false);
  d = await dialoge(t);
  t.pruefe('K8 Linie mit Pfeil: Dialog «Form bearbeiten», kein Inline-Feld', d.some(x => /Form bearbeiten/.test(x)) && !f.da, { d, f });
  await schliesseDialoge(t);
  await neuesDok(t, 'U2b Blockpfeil');
  const pid = await formAnlegen(t, 'pfeil-rechts', 'Weiter');
  f = await doppelklick(t, formSel(pid), pid, false);
  d = await dialoge(t);
  t.pruefe('K8 Blockpfeil pfeil-rechts: direkt beschreibbar (Feld mit Fokus), kein Dialog', f.da && f.fokus && !d.length && f.text === 'Weiter', { d, f });
  if (f.da) { await p.keyboard.press('Escape'); await zu(t, pid, false); } else await schliesseDialoge(t);

  /* ================= K9: PDF ================= */
  await neuesDok(t, 'U2b PDF');
  id = await kastenAnlegen(t, 'merken', 'KONTROLLE');
  fid = await formAnlegen(t, 'rechteck');
  const rk = await kastenInline(t, id, ' KASTENNEU');
  vor = await schritte(t);
  f = await doppelklick(t, formSel(fid), fid, false);
  if (f.da && f.fokus) { await tippe(t, 'FORMNEU'); await klickDaneben(t); await zu(t, fid, false); } else await schliesseDialoge(t);
  const pdf = await pdfText(t);
  t.pruefe('K9 PDF-Textauszug enthält den inline geänderten Kastentext', rk.ok && /KASTENNEU/.test(pdf), pdf.slice(0, 200));
  t.pruefe('K9 der inline geänderte Formtext steht im Modell (das PDF zeichnet ihn als Bild daraus)', (await formModell(t, fid)).text === 'FORMNEU', (await formModell(t, fid)).text);

  /* ================= K10: Band, 10-editor.js ================= */
  await t.lw(() => LW.objekte.abwaehlen());
  q = await mitte(t, '#lw-seiten [data-block="' + id + '"] .lw-kasten-kopf');
  await p.mouse.click(q.x, q.y);
  await t.warte(i => LW.editor.festGewaehlt() === i, id, 3000).catch(() => {});
  t.pruefe('K10 Zahl der Schaltflächen im Band unverändert (frisch 52, wie A misst)', band0 === 52, band0);
  const band1 = await t.lw(() => document.querySelectorAll('#lw-band button').length);
  await kastenInline(t, id, ' B');
  await p.mouse.click(q.x, q.y);
  await t.warte(i => LW.editor.festGewaehlt() === i, id, 3000).catch(() => {});
  const band2 = await t.lw(() => document.querySelectorAll('#lw-band button').length);
  t.pruefe('K10 Band vor und nach einer Inline-Änderung gleich', band1 === band2, { band1, band2, dlg: await dialoge(t) });
  let diff = 'unbekannt';
  try {
    const wurzel = path.resolve(__dirname, '..', '..', '..');
    const mb = execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    diff = execFileSync('git', ['diff', mb, '--', 'ziel/src/js/10-editor.js'], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch (e) { diff = 'git nicht verfügbar: ' + e.message; }
  t.pruefe('K10 git diff an 10-editor.js leer', diff === '', diff.slice(0, 200));

  /* ================= Hüllen: Kommentare und Schutz (Bedingung von A) ================= */
  await neuesDok(t, 'U2b Hüllen');
  await t.lw(() => LW.aendern('Probe: Text', d => { var st = Object.values(d.stories)[0]; st.bloecke = [LW.neuerBlock('standard', 'Erster Absatz mit Wort'), st.bloecke[st.bloecke.length - 1]]; }));
  await t.warte(() => /Erster Absatz/.test(document.getElementById('lw-seiten').innerText));
  const kid = await t.lw(() => {
    var p = [...document.querySelectorAll('#lw-seiten p.lw-b')].find(x => /Erster Absatz/.test(x.textContent)), tn = p.firstChild, r = document.createRange();
    r.setStart(tn, 0); r.setEnd(tn, 5); p.closest('.lw-rahmen').focus(); var s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return LW.kommentare.neu('Notiz zum Absatz');
  });
  t.pruefe('Hüllen: Kontrolle, Kommentar angelegt', !!kid, kid);
  id = await kastenAnlegen(t, 'merken', 'MitKommentar');
  const marke = () => t.lw(k => { var n = 0; LW.dossier.jederBlock(LW.zustand.doc, b => { if (b.html && b.html.indexOf('data-lw-kommentar="' + k + '"') >= 0) n++; }); return { n, liste: (LW.zustand.doc.kommentare || []).length }; }, kid);
  const mk0 = await marke();
  const rkm = await kastenInline(t, id, ' KOMM');
  const mk1 = await marke();
  t.pruefe('Hüllen mit Kommentar: Inline-Änderung übernommen, 1 Schritt, Kommentar und Marke bleiben', rkm.ok && /KOMM/.test((await kastenModell(t, id)).text) && rkm.nach - rkm.vor === 1 && mk1.n === mk0.n && mk1.n > 0 && mk1.liste === mk0.liste, { mk0, mk1, n: rkm.nach - rkm.vor });
  await p.keyboard.press(RUECK);
  await t.warte(i => { var r = null; LW.dossier.jederBlock(LW.zustand.doc, b => { if (b.id === i) r = b; }); return r && !/KOMM/.test(r.text); }, id, 3000).catch(() => {});
  t.pruefe('Hüllen mit Kommentar: ⌘Z nimmt nur die Inline-Änderung zurück, Kommentar bleibt', !/KOMM/.test((await kastenModell(t, id)).text) && (await marke()).n === mk0.n, await marke());
  /* Schutz setzen, während das Feld offen ist: zuerst übernommen, dann geschützt; danach keine Inline-Bearbeitung */
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  let schutz = null;
  if (f.da && f.fokus) {
    await tippe(t, ' VORSCHUTZ');
    schutz = await t.lw(() => LW.schutz.setzen('alles'));
    await zu(t, id, true);
  } else await schliesseDialoge(t);
  m = await kastenModell(t, id);
  t.pruefe('Hüllen mit Schutz: Schutz setzen bei offenem Feld übernimmt zuerst den Text (2 Schritte)', schutz === true && /VORSCHUTZ/.test(m.text) && (await schritte(t)) - vor === 2, { schutz, text: m.text, n: (await schritte(t)) - vor });
  if (!(await t.lw(() => !!LW.zustand.doc.schutz))) await t.lw(() => LW.schutz.setzen('alles'));
  await t.warte(() => !!LW.zustand.doc.schutz);
  vor = await schritte(t);
  f = await doppelklick(t, kastenText(id), id, true);
  t.pruefe('Hüllen mit Schutz: Doppelklick im geschützten Dokument öffnet kein Feld', !f.da, f);
  await schliesseDialoge(t);
  await p.keyboard.press(RUECK);
  t.pruefe('Hüllen mit Schutz: ⌘Z bleibt gesperrt', (await schritte(t)) === vor, (await schritte(t)) - vor);

  /* ================= Seitenfehler beim Einfügen einer Form (ladeSchrift, BUG-36-Folge) ================= */
  const netz = t.jsFehler.filter(e => /A network error occurred/.test(e));
  t.pruefe('Formen erzeugen keinen Seitenfehler «A network error occurred.» (ladeSchrift mit .catch)', netz.length === 0, netz.length);
}, 'test-u2b');

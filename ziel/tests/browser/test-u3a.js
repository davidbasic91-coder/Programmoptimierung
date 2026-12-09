/* test-u3a.js (Runde 2, Paket U3a: UX-03, Vault-Teil von UX-07, SOLL-05): Vault, grosses Fenster mit Vorschau und echten Blöcken.
   Im Browser fehlt window.claude und damit der Dateizugriff des Vaults. Der Test speist darum vor dem Laden eine Attrappe ein:
   window.claude.use('desktop') liefert nur fs (im Speicher, drei Vault-Ordner mit einer Probe-Notiz) und permissions.
   Das Recht «full-access» ist beim Start «denied» (sonst übernähme die Datei-Ablage 03-ablage-datei.js den Speicher der Attrappe);
   erst vor «Einlesen» setzt der Test es auf «granted». Alle anderen Fähigkeiten (db, user, sample …) bleiben null wie im Browser.
   Aufruf (in ziel/tests): node browser/test-u3a.js */
'use strict';
const H = require('../hilfen');

/* Attrappe für window.claude (läuft vor allen Skripten der Seite) */
function attrappe() {
  const NOTIZ = [
    '---', 'tags: [probe]', '---',
    '# Probe Notiz', '',
    '## Titel', '',
    '- A', '- B', '',
    '| x | y |', '|---|---|', '| 1 | 2 |', '',
    'Text mit **fett** und <script>alert(1)</script> & Co.', '',
    '## Zweiter Teil', '',
    'Noch ein Absatz.'
  ].join('\n');
  const dateien = new Map([['~/Desktop/BFS/BFS/Unterricht/Probe.md', NOTIZ]]);
  const ordner = new Set(['~/Desktop/BFS/BFS', '~/Desktop/BFS/BFS/Unterricht', '~/Desktop/BFS/Didaktik', '~/Desktop/BFS/BKU1']);
  const fehlt = p => { const e = new Error('ENOENT: ' + p); e.code = 'ENOENT'; return e; };
  const stat = async p => {
    if (ordner.has(p)) return { isDirectory: true, isFile: false, isSymbolicLink: false, mtimeMs: 1, size: 0 };
    if (dateien.has(p)) return { isDirectory: false, isFile: true, isSymbolicLink: false, mtimeMs: 1, size: dateien.get(p).length };
    throw fehlt(p);
  };
  const fs = {
    stat, lstat: stat,
    readdir: async p => {
      if (!ordner.has(p)) throw fehlt(p);
      const aus = [];
      ordner.forEach(o => { if (o.startsWith(p + '/') && !o.slice(p.length + 1).includes('/')) aus.push({ name: o.slice(p.length + 1), isDirectory: true, isFile: false, isSymbolicLink: false }); });
      dateien.forEach((v, d) => { if (d.startsWith(p + '/') && !d.slice(p.length + 1).includes('/')) aus.push({ name: d.slice(p.length + 1), isDirectory: false, isFile: true, isSymbolicLink: false }); });
      return aus;
    },
    readFile: async p => { if (dateien.has(p)) return dateien.get(p); throw fehlt(p); },
    mkdir: async p => { ordner.add(p); },
    writeFile: async (p, t) => { window.__vaultGeschrieben = (window.__vaultGeschrieben || 0) + 1; dateien.set(p, String(t)); },
    rename: async (a, b) => { if (dateien.has(a)) { dateien.set(b, dateien.get(a)); dateien.delete(a); } },
    exists: async p => ordner.has(p) || dateien.has(p)
  };
  const desktop = {
    fs,
    permissions: { state: async () => window.__vaultRecht || 'denied', request: async n => { const r = {}; (n || []).forEach(x => { r[x] = window.__vaultRecht || 'denied'; }); return r; } }
  };
  window.claude = { use: async name => (name === 'desktop' ? desktop : null) };
}

/* Alle Blöcke des offenen Dokuments, kurz */
const bloecke = () => { const aus = []; LW.alleBloecke(b => aus.push({ typ: b.typ, vorlage: b.vorlage || null, liste: b.liste || null, html: b.html || '', fassung: 'fassung' in b,
  zeilen: b.zeilen ? b.zeilen.length : 0, spalten: b.zeilen && b.zeilen[0] ? b.zeilen[0].length : 0, kopfzeilen: b.kopfzeilen, zellen: b.zeilen ? b.zeilen.map(z => z.map(c => c.html)) : null })); return aus; };
const rechteck = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; };

H.fuehreAus(async t => {
  const p = t.page;
  await p.setViewportSize({ width: 1280, height: 800 });
  await t.ctx.addInitScript(attrappe);
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);
  await t.warte(() => LW.vault && LW.vault.bereit && true);
  t.pruefe('Attrappe: der Vault hat Dateizugriff (V.grund() leer)', await t.lw(() => LW.vault.bereit().then(ok => ok && LW.vault.grund() === '')));

  /* ---------- Modell-Test V.mdZuBloecken (reine Funktion) ---------- */
  const modell = await t.lw(() => {
    if (typeof LW.vault.mdZuBloecken !== 'function') return null;
    const b = LW.vault.mdZuBloecken('## Titel\n\n- A\n- B\n\n| x | y |\n|---|---|\n| 1 | 2 |');
    const m = LW.vault.mdZuBloecken('Ein <script>alert(1)</script> & Ende **fett** und *schief*');
    return { b: b.map(x => ({ typ: x.typ, vorlage: x.vorlage, liste: x.liste, html: x.html, text: x.html ? LW.textAus(x.html) : '', zeilen: x.zeilen ? x.zeilen.length : 0,
      spalten: x.zeilen ? x.zeilen[0].length : 0, kopfzeilen: x.kopfzeilen, zellen: x.zeilen ? x.zeilen.map(z => z.map(c => LW.textAus(c.html))) : null, fassung: 'fassung' in x })), m: m.map(x => x.html) };
  });
  const mb = modell && modell.b;
  t.pruefe('V.mdZuBloecken liefert 4 Blöcke (u2 «Titel», 2 Listenabsätze «A»/«B», Tabelle 2 × 2 mit kopfzeilen 1)',
    !!mb && mb.length === 4 && mb[0].typ === 'absatz' && mb[0].vorlage === 'u2' && mb[0].text === 'Titel' && !mb[0].liste &&
    mb[1].liste && mb[1].text === 'A' && mb[2].liste && mb[2].text === 'B' && mb[1].liste.art === 'punkt' &&
    mb[3].typ === 'tabelle' && mb[3].zeilen === 2 && mb[3].spalten === 2 && mb[3].kopfzeilen === 1 && JSON.stringify(mb[3].zellen) === '[["x","y"],["1","2"]]', modell);
  t.pruefe('V.mdZuBloecken maskiert fremde Zeichen (<script>, &) und setzt fett/kursiv als <b>/<i>',
    !!modell && modell.m.length === 1 && modell.m[0].includes('&lt;script&gt;') && !modell.m[0].includes('<script') && modell.m[0].includes('&amp;') &&
    modell.m[0].includes('<b>fett</b>') && modell.m[0].includes('<i>schief</i>'), modell && modell.m);
  t.pruefe('Modellblöcke tragen kein Feld «fassung» (Vault-Text ist für alle)', !!mb && mb.every(x => !x.fassung), mb);

  /* ---------- Dokument und Reiter «Vaults» ---------- */
  await H.neuesDokumentUeberOberflaeche(t, 'Vault-Test');
  const breite = await t.lw(() => Math.round(document.getElementById('lw-panel').getBoundingClientRect().width));
  t.pruefe('#lw-panel ist beim Start 190 px breit', breite === 190, breite);
  await t.lw(() => LW.fuehreAus('vault.suche'));
  await t.warte(() => document.querySelector('#lw-panel #lw-vp-suche'));
  // Einlesen über den echten Knopf (erst jetzt mit Recht)
  await t.lw(() => { window.__vaultRecht = 'granted'; });
  await p.locator('#lw-panel .lw-vp-knoepfe button', { hasText: 'Einlesen' }).first().click();
  await t.warte(() => LW.vault.stand(false, 'bfs').dateien === 1 && !LW.vault.stand().laeuft);
  await p.locator('#lw-vp-suche').fill('Titel');
  await p.locator('#lw-vp-suche').press('Enter');
  await t.warte(() => document.querySelector('#lw-panel .lw-vp-eintrag[aria-selected="true"]'));

  /* Knöpfe im Reiter: vorher 5 (Einlesen, Ordner ändern, Abbrechen, An der Schreibmarke einfügen, Als Zitat einfügen) */
  const knoepfe = await t.lw(() => [...document.querySelectorAll('#lw-panel .lw-vp-knoepfe button, #lw-panel .lw-vp-aktionen button')].map(b => b.textContent.trim()));
  const gross = knoepfe.filter(x => x === 'Gross öffnen').length;
  t.pruefe('Reiter «Vaults» hat genau 1 neuen Knopf «Gross öffnen» (sonst dieselben Knöpfe)', gross === 1 && knoepfe.length === 6, knoepfe);

  /* Vorschau im Reiter: eigener Klassenname, keine Regel aus 68b */
  const vs = await t.lw(() => {
    const v = document.querySelector('#lw-panel .lw-vault-vorschau') || document.querySelector('#lw-panel .lw-vp-vorschau');
    if (!v) return null;
    const c = getComputedStyle(v);
    return { klasse: v.className, schatten: c.boxShadow, hg: c.backgroundColor, padding: c.paddingTop };
  });
  t.pruefe('Vault-Vorschau im Reiter: box-shadow none und kein Hintergrund aus 68b', !!vs && vs.schatten === 'none' && vs.hg === 'rgba(0, 0, 0, 0)', vs);
  const pille = await t.lw(() => { const b = document.querySelector('#lw-panel .lw-vp-pillen--klein .lw-vp-pille'); return b ? { min: parseFloat(getComputedStyle(b).minHeight), h: b.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(b).fontSize) } : null; });
  t.pruefe('.lw-vp-pille in .lw-vp-pillen--klein: min-height >= 24px', !!pille && pille.min >= 24 && pille.h >= 24, pille);
  t.pruefe('.lw-vp-pille: Schrift mindestens 12 px', !!pille && pille.fs >= 12, pille);

  /* Vorschau im Reiter zeigt Blöcke (nicht «## » und « | ») */
  await t.warte(() => { const i = document.querySelector('#lw-panel .lw-vault-inhalt'); return i && i.getAttribute('data-quelle') === 'datei'; });
  const vsInhalt = await t.lw(() => { const v = document.querySelector('#lw-panel .lw-vault-vorschau, #lw-panel .lw-vp-vorschau'); return v ? { text: v.textContent, h: !!v.querySelector('h2, h3:not(.lw-vp-titel), h4'), ul: !!v.querySelector('ul li'), tab: !!v.querySelector('table') } : null; });
  t.pruefe('Vorschau im Reiter zeigt Überschrift, Liste und Tabelle als Elemente', !!vsInhalt && vsInhalt.h && vsInhalt.ul && vsInhalt.tab, vsInhalt);

  /* ---------- Einfügen an der Schreibmarke (Reiter) ---------- */
  /* Gemeldet von A (#19): Die Leiste zeichnet ihr Blatt bei jeder Auswahländerung neu und hängt es erst danach ein. Danach müssen
     Status, Trefferliste und Vorschau im neuen Blatt stehen (Ablauf: Treffer wählen, in den Text klicken, «Einfügen»). */
  await t.lw(() => { window.__altBlatt = document.querySelector('#lw-panel-inhalt > .lw-panel-blatt'); });
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await t.warte(() => { const b = document.querySelector('#lw-panel-inhalt > .lw-panel-blatt'); return b && b !== window.__altBlatt; }, null, 5000).catch(() => null);
  const neuBlatt = await t.lw(() => {
    const b = document.querySelector('#lw-panel-inhalt > .lw-panel-blatt');
    return { neu: b !== window.__altBlatt, status: (b.querySelector('.lw-vp-stand') || {}).textContent || '', treffer: b.querySelectorAll('.lw-vp-eintrag').length,
      gewaehlt: b.querySelectorAll('.lw-vp-eintrag[aria-selected="true"]').length, vorschau: !!b.querySelector('.lw-vault-vorschau .lw-vault-inhalt') };
  });
  t.pruefe('Nach dem Klick in den Text: Leiste neu gezeichnet, Status, Treffer (gewählt) und Vorschau stehen da', neuBlatt.neu && !!neuBlatt.status.trim() && neuBlatt.treffer >= 1 && neuBlatt.gewaehlt === 1 && neuBlatt.vorschau, neuBlatt);
  await p.keyboard.insertText('Anfang');
  await t.lw(() => LW.editor.syncAusDom());
  const vorher = await t.lw(bloecke);
  await p.locator('#lw-panel .lw-vp-aktionen button', { hasText: 'An der Schreibmarke einfügen' }).click();
  await t.warte(n => { let z = 0; LW.alleBloecke(() => z++); return z > n; }, vorher.length);
  const nach = await t.lw(bloecke);
  const neu = nach.slice(vorher.length);
  const texte = await t.lw(l => l.map(b => b.html ? LW.textAus(b.html) : ''), neu);
  t.pruefe('Einfügen: Überschrift u2 «Titel», Listenabsätze «A» und «B», Tabelle 2 × 2 (kopfzeilen 1)',
    neu.some((b, i) => b.vorlage === 'u2' && texte[i] === 'Titel') && neu.some((b, i) => b.liste && texte[i] === 'A') && neu.some((b, i) => b.liste && texte[i] === 'B') &&
    neu.some(b => b.typ === 'tabelle' && b.zeilen === 2 && b.spalten === 2 && b.kopfzeilen === 1), { neu, texte });
  t.pruefe('Einfügen: keine <strong>-Absätze und kein «• »', neu.length > 0 && neu.every(b => !/<strong>/.test(b.html) && !/^•\s/.test(LW_text(b.html))), neu.map(b => b.html));
  const titel = await t.lw(() => LW.verlaufStand().letzter);
  t.pruefe('Letzter Rückgängig-Schritt heisst «Vault-Text einfügen»', titel === 'Vault-Text einfügen', titel);
  t.pruefe('Eingefügter Text trägt kein Feld «fassung»', neu.length > 0 && neu.every(b => !b.fassung), neu);
  t.pruefe('Eingefügter Text: <script> bleibt Text (maskiert)', nach.every(b => !/<script/i.test(b.html) && !(b.zellen || []).some(z => z.some(c => /<script/i.test(c)))), nach.map(b => b.html));
  await t.lw(() => LW.rueckgaengig());
  const zurueck = await t.lw(bloecke);
  t.pruefe('1 × ⌘Z entfernt alles Eingefügte', JSON.stringify(zurueck.map(b => b.html)) === JSON.stringify(vorher.map(b => b.html)), { vorher: vorher.map(b => b.html), zurueck: zurueck.map(b => b.html) });

  /* ---------- Als Zitat einfügen (Weg unverändert) ---------- */
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.press('End');
  const vorZitat = await t.lw(bloecke);
  await p.locator('#lw-panel .lw-vp-aktionen button', { hasText: 'Als Zitat einfügen' }).click();
  await t.warte(n => { let z = 0; LW.alleBloecke(() => z++); return z > n; }, vorZitat.length);
  const zitat = await t.lw(bloecke);
  const zt = await t.lw(l => l.map(b => LW.textAus(b.html)), zitat);
  t.pruefe('«Als Zitat einfügen»: zitat-Absatz und Quellenzeile «Vault: Probe › Titel …»', zitat.some(b => b.vorlage === 'zitat') && zt.some(x => /^Vault: Probe › Titel \(BFS: Unterricht\/Probe\.md\)$/.test(x)), { zitat, zt });
  t.pruefe('«Als Zitat einfügen»: Rückgängig-Schritt «Zitat einfügen»', (await t.lw(() => LW.verlaufStand().letzter)) === 'Zitat einfügen');
  await t.lw(() => LW.rueckgaengig());

  /* ---------- Einfügen ganz am Anfang eines Absatzes: davor (Reiter) ---------- */
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.press('Home');
  const vorAnfang = await t.lw(bloecke);
  await p.locator('#lw-panel .lw-vp-aktionen button', { hasText: 'An der Schreibmarke einfügen' }).click();
  await t.warte(n => { let z = 0; LW.alleBloecke(() => z++); return z > n; }, vorAnfang.length);
  const anfang = await t.lw(() => { const a = []; LW.alleBloecke(b => a.push(b.html ? LW.textAus(b.html) : b.typ)); return a; });
  t.pruefe('Schreibmarke am Anfang eines Absatzes: Blöcke kommen davor, der Absatz bleibt ganz', anfang[0] === 'Titel' && anfang.includes('Anfang') && anfang.indexOf('Anfang') > anfang.indexOf('tabelle'), anfang);
  await t.lw(() => LW.rueckgaengig());

  /* ---------- Grosses Fenster ---------- */
  // Schreibmarke in einen neuen leeren Absatz am Ende: Das Fenster nimmt den Fokus, eingefügt wird an der gemerkten Stelle
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  /* Das Ereignis «auswahl» kommt erst ~80 ms nach der letzten Änderung der Auswahl (10-editor.js). Ein schneller Klick auf «Gross öffnen» kam früher
     davor, und das Fenster nahm eine veraltete Schreibmarke (Fund von A). Damit das nicht vom Takt abhängt, hält der Test «auswahl» hier zurück,
     bis eingefügt ist: «Gross öffnen» muss die Schreibmarke selbst lesen. */
  await t.lw(() => { window.__auswahlGehalten = 0; window.__meldeEcht = LW.melde; LW.melde = function (n) { if (n === 'auswahl') { window.__auswahlGehalten++; return; } return window.__meldeEcht.apply(this, arguments); }; });
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  await t.lw(() => LW.editor.syncAusDom());
  await t.warte(() => { let z = 0; LW.alleBloecke(b => { if (b.typ === 'absatz' && !LW.textAus(b.html).trim()) z++; }); return z >= 1; });
  const knopfGross = p.locator('#lw-panel button', { hasText: 'Gross öffnen' });
  if (await knopfGross.count()) {
    await knopfGross.first().click();
    await t.warte(() => document.querySelector('.lw-dialog--vault'));
  }
  const fenster = await t.lw(() => {
    const d = document.querySelector('.lw-dialog--vault');
    if (!d) return null;
    const r = d.getBoundingClientRect();
    const knoepfe = [...d.querySelectorAll('button')].filter(b => /^(An der Schreibmarke einfügen|Als Zitat einfügen)$/.test(b.textContent.trim())).map(b => { const k = b.getBoundingClientRect(); return { text: b.textContent.trim(), l: k.left, t: k.top, r: k.right, b: k.bottom }; });
    return { w: r.width, liste: d.querySelectorAll('.lw-vp-liste .lw-vp-eintrag').length, vorschau: !!d.querySelector('.lw-vault-vorschau'), knoepfe, vw: innerWidth, vh: innerHeight };
  });
  t.pruefe('Fenster «Gross öffnen»: Breite >= 880 px bei 1280 px Browserbreite', !!fenster && fenster.w >= 880, fenster);
  t.pruefe('Fenster: Trefferliste, Vorschau und beide Einfügeknöpfe ganz im Sichtbereich', !!fenster && fenster.liste >= 1 && fenster.vorschau && fenster.knoepfe.length === 2 &&
    fenster.knoepfe.every(k => k.l >= 0 && k.t >= 0 && k.r <= fenster.vw && k.b <= fenster.vh), fenster);
  if (fenster) await t.warte(() => document.querySelector('.lw-dialog--vault .lw-vault-vorschau table'), null, 10000).catch(() => null);
  const fv = await t.lw(() => { const v = document.querySelector('.lw-dialog--vault .lw-vault-vorschau'); return v ? { h: !!v.querySelector('h2, h3:not(.lw-vp-titel)'), ul: !!v.querySelector('ul li'), tab: !!v.querySelector('table'), text: v.textContent } : null; });
  t.pruefe('Vorschau im Fenster: h2/h3, ul/li und table im DOM, kein «## » und kein « | »', !!fv && fv.h && fv.ul && fv.tab && !fv.text.includes('## ') && !fv.text.includes(' | '), fv);
  t.pruefe('Vorschau im Fenster: Suchwort ist markiert (mark)', await t.lw(() => !!document.querySelector('.lw-dialog--vault .lw-vault-inhalt mark')));
  const xss = await t.lw(() => { const v = document.querySelector('.lw-dialog--vault .lw-vault-vorschau'); return { script: !!document.querySelector('.lw-dialog--vault script'), text: v.textContent.includes('<script>alert(1)</script> & Co.') }; });
  t.pruefe('Vorschau: <script> und & stehen als Text da, kein Element', !xss.script && xss.text, xss);
  t.pruefe('Fokus steht nach dem Öffnen im Suchfeld des Fensters', await t.lw(() => document.activeElement && document.activeElement.id === 'lw-vg-suche'));
  // Schrift und Klickziele im Fenster und im Reiter
  const masse = await t.lw(() => {
    const klein = [], ziele = [];
    document.querySelectorAll('.lw-dialog--vault *, #lw-panel .lw-vp-aktionen *, #lw-panel .lw-vault-vorschau *').forEach(e => {
      if (!e.getClientRects().length) return;
      if ([...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12) klein.push(e.tagName + ' ' + getComputedStyle(e).fontSize);
      if (e.tagName === 'BUTTON' || e.tagName === 'INPUT') { const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 24) ziele.push((e.textContent.trim() || e.getAttribute('aria-label')) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); }
    });
    return { klein, ziele };
  });
  t.pruefe('Fenster und Reiter: keine Schrift unter 12 px', masse.klein.length === 0, masse.klein);
  t.pruefe('Fenster und Reiter: Klickziele mindestens 24 × 24 px', masse.ziele.length === 0, masse.ziele);
  // «Ganze Notiz» im Fenster: Vorschau zeigt alle Teile
  await p.locator('.lw-dialog--vault .lw-vp-pillen--klein button', { hasText: 'Ganze Notiz' }).click();
  await t.warte(() => { const i = document.querySelector('.lw-dialog--vault .lw-vault-inhalt'); return i && i.getAttribute('data-quelle') === 'datei' && /Zweiter Teil/.test(i.textContent); });
  /* Vorschau als Folge (Art, Text) und dieselbe Folge aus den eingefügten Blöcken: eine Quelle */
  const folgeVorschau = await t.lw(() => {
    const aus = [];
    document.querySelector('.lw-dialog--vault .lw-vault-inhalt').childNodes.forEach(k => {
      const tag = k.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol') k.querySelectorAll('li').forEach(li => aus.push((tag === 'ol' ? 'nummer' : 'punkt') + ':' + li.textContent));
      else if (tag === 'div') aus.push('tabelle:' + [...k.querySelectorAll('tr')].map(tr => [...tr.cells].map(c => c.textContent).join('|')).join('/'));
      else aus.push(tag + ':' + k.textContent);
    });
    return aus;
  });
  const vorFenster = await t.lw(bloecke);
  await t.lw(() => { window.__vorIds = []; LW.alleBloecke(b => window.__vorIds.push(b.id)); });
  await p.locator('.lw-dialog--vault .lw-dialog-fuss button', { hasText: 'An der Schreibmarke einfügen' }).click();
  await t.warte(() => !document.querySelector('.lw-dialog--vault'));
  t.pruefe('Einfügen im Fenster schliesst das Fenster', true);
  const nachFenster = await t.lw(bloecke);
  const folgeEingefuegt = await t.lw(() => {
    const h = { u1: 'h2', u2: 'h3', u3: 'h4' }, neu = [], vorIds = window.__vorIds || [];
    LW.alleBloecke(b => { neu.push(b); });
    return neu.filter(b => !vorIds.includes(b.id)).map(b => b.typ === 'tabelle' ? 'tabelle:' + b.zeilen.map(z => z.map(c => LW.textAus(c.html)).join('|')).join('/') :
      b.liste ? b.liste.art + ':' + LW.textAus(b.html) : (h[b.vorlage] || 'p') + ':' + LW.textAus(b.html)).filter(x => x !== 'p:');
  });
  t.pruefe('Fenster: eingefügt wird genau, was die Vorschau zeigt (gleiche Folge)', JSON.stringify(folgeEingefuegt) === JSON.stringify(folgeVorschau), { folgeVorschau, folgeEingefuegt });
  // Heutiges Verhalten von V.inhalt (nicht Teil von U3a): Bei «Ganze Notiz» steht der Dateiname als Überschrift 1 vor dem Inhalt, auch wenn die Notiz selbst mit einer H1 beginnt.
  t.pruefe('Fenster: «Ganze Notiz» bringt Dateiname, Überschrift 1 und alle Abschnitte mit', folgeEingefuegt[0] === 'h2:Probe' && folgeEingefuegt.includes('h2:Probe Notiz') && folgeEingefuegt.includes('h3:Zweiter Teil'), folgeEingefuegt);
  const gehalten = await t.lw(() => { LW.melde = window.__meldeEcht; return window.__auswahlGehalten; });
  t.pruefe('Fenster: der leere Absatz an der Schreibmarke ist ersetzt (kein leerer Absatz dazwischen), auch ohne Ereignis «auswahl» dazwischen',
    gehalten > 0 && nachFenster.length === vorFenster.length - 1 + folgeEingefuegt.length, { vor: vorFenster.length, nach: nachFenster.length, neu: folgeEingefuegt.length, gehalten });
  t.pruefe('Fenster: Rückgängig-Schritt «Vault-Text einfügen»', (await t.lw(() => LW.verlaufStand().letzter)) === 'Vault-Text einfügen');
  await t.lw(() => LW.rueckgaengig());
  t.pruefe('Fenster: 1 × ⌘Z stellt den Stand vor dem Einfügen her', JSON.stringify((await t.lw(bloecke)).map(b => b.html)) === JSON.stringify(vorFenster.map(b => b.html)));
  const breite2 = await t.lw(() => Math.round(document.getElementById('lw-panel').getBoundingClientRect().width));
  t.pruefe('#lw-panel bleibt nach dem Fenster 190 px breit', breite2 === 190, breite2);
  // Esc schliesst das Fenster
  await p.locator('#lw-panel button', { hasText: 'Gross öffnen' }).click();
  await t.warte(() => document.querySelector('.lw-dialog--vault'));
  await p.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('.lw-dialog--vault'));
  t.pruefe('Esc schliesst das Fenster', true);
  // «Als Zitat einfügen» im Fenster (Zitat-Weg unverändert, die gemerkte Schreibmarke wird vorher gesetzt)
  await p.locator('#lw-seiten [contenteditable="true"]').first().click();
  await p.keyboard.press('End');
  const vorZ2 = await t.lw(bloecke);
  await p.locator('#lw-panel button', { hasText: 'Gross öffnen' }).click();
  await t.warte(() => document.querySelector('.lw-dialog--vault .lw-vp-eintrag[aria-selected="true"]'));
  await p.locator('.lw-dialog--vault .lw-dialog-fuss button', { hasText: 'Als Zitat einfügen' }).click();
  await t.warte(() => !document.querySelector('.lw-dialog--vault'));
  const z2 = await t.lw(bloecke);
  t.pruefe('Fenster: «Als Zitat einfügen» fügt einen zitat-Absatz ein (Schritt «Zitat einfügen»)', z2.length > vorZ2.length && z2.some(b => b.vorlage === 'zitat') && (await t.lw(() => LW.verlaufStand().letzter)) === 'Zitat einfügen', { n: [vorZ2.length, z2.length] });
  await t.lw(() => LW.rueckgaengig());

  /* ---------- Vorlagen-Galerie (68b) behält ihre Kachel-Vorschau ---------- */
  await t.lw(() => LW.fuehreAus('vorlagenpaket.zeigen'));
  await t.warte(() => document.querySelector('.lw-dialog--vorlagenpakete .lw-vp-vorschau'));
  const gal = await t.lw(() => getComputedStyle(document.querySelector('.lw-dialog--vorlagenpakete .lw-vp-vorschau')).boxShadow);
  t.pruefe('Vorlagen-Galerie: Kachel-Vorschau hat weiter einen Schatten (box-shadow nicht none)', gal && gal !== 'none', gal);
  await p.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('.lw-dialog--vorlagenpakete'));
  /* Die Galerie fragt Schriften als .otf an (texgyreadventor), die es neben index.html nicht gibt. Das ist wie BUG-36 (nur .woff2/.ttf ist in
     hilfen.js als bekannt eingetragen) und liegt ausserhalb von U3a; hilfen.js darf dieses Paket nicht ändern. Darum nur hier ausgenommen. */
  const OTF = /\/schriften\/.+\.otf$/;
  const otf = t.anfragen.filter(a => OTF.test(a.replace(/^(FAIL|\d+) /, '')));
  t.anfragen = t.anfragen.filter(a => !OTF.test(a.replace(/^(FAIL|\d+) /, '')));
  if (otf.length) t.erwarteKonsole(/Failed to load resource: the server responded with a status of 404/);
},'U3a: Vault, grosses Fenster mit Vorschau und echten Blöcken');

/* Text ohne Tags (im Node-Teil, für die Prüfung auf «• ») */
function LW_text(html) { return String(html || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim(); }

/* test-u4.js (Paket U4, Runde 2): Claude-Reiter mit freiem Auftrag, Vorlagen und Kästen im Kontext.
   Funde: SOLL-01, UX-14 (Teil 2), IDEE-01, IDEE-02. Kriterien: SPEC-runde-2.md, Abschnitt «Paket U4».
   Im Test fehlt die Laufzeit des Artefakts (window.claude). Teil 1 läuft ohne sie. Für Teil 2 wird vor dem Neuladen eine Attrappe
   eingeschleust (claude.use('sample') -> Funktion, die zählt und eine feste Antwort { text } gibt). Was die echte Laufzeit tut
   (Anmeldung, Kontingent, Antwortzeit, echte Antworten von Claude), prüft dieser Test NICHT.
   Aufruf (in ziel/tests): node browser/test-u4.js */
'use strict';
const H = require('../hilfen'), path = require('path'), cp = require('child_process');

H.fuehreAus(async t => {
  const p = t.page;
  /* Kriterien des Pakets (nach der Umsetzung: t.pruefe) */
  const K = (was, bed, info) => t.pruefe(was, bed, info);
  /* Ein Schritt bricht nicht den ganzen Lauf ab: Eine Ausnahme wird als rote Prüfung gemeldet. */
  async function schritt(name, fn) {
    try { await fn(); } catch (e) { K(name + ': Abbruch', false, String(e && e.message || e).slice(0, 400)); await schliesseDialoge(); }
  }
  async function schliesseDialoge() {
    for (let i = 0; i < 6; i++) {
      const offen = await t.lw(() => {
        var d = document.querySelectorAll('[role=dialog]'); if (!d.length) return false;
        var x = d[d.length - 1], b = Array.prototype.find.call(x.querySelectorAll('button'), function (k) { return /^(Schliessen|Abbrechen)$/.test(k.textContent.trim()); });
        if (b) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
      });
      if (!offen) return;
      await t.warte(n => document.querySelectorAll('[role=dialog]').length < n, i + 99, 3000).catch(() => {});
      await t.lw(() => { var d = document.querySelectorAll('[role=dialog]'); if (!d.length) return; var b = Array.prototype.find.call(d[d.length - 1].querySelectorAll('button'), function (k) { return /verwerfen/i.test(k.textContent); }); if (b) b.click(); });
    }
  }
  const dialogText = () => t.lw(() => { var d = document.querySelectorAll('[role=dialog]'); return d.length ? d[d.length - 1].textContent : ''; });
  const dialogZahl = () => t.lw(() => document.querySelectorAll('[role=dialog]').length);
  async function knopfImDialog(text) {
    await t.lw(tx => { var d = document.querySelectorAll('[role=dialog]'); var b = Array.prototype.find.call(d[d.length - 1].querySelectorAll('button'), function (k) { return k.textContent.trim() === tx; }); if (!b) throw new Error('Knopf fehlt: ' + tx); b.click(); }, text);
  }
  /* Inhalt des Dokuments setzen: Blöcke im ersten Textrahmen der ersten Seite, Notiz, Kommentare */
  async function setzeInhalt(def) {
    await t.lw(def => {
      var ok = LW.aendern('Test U4', function (d) {
        var s = d.seiten[0], r = s.rahmen.filter(function (x) { return x.typ === 'text'; })[0];
        r.bloecke = def.bloecke.map(function (b) {
          if (b.typ === 'kasten') { var k = LW.kasten.neu(b.art || 'merken'); k.id = b.id; k.text = b.text || ''; if (b.loesung) k.loesung = b.loesung; if (b.fassung) k.fassung = b.fassung; return k; }
          var a = LW.neuerBlock('standard', b.html); a.id = b.id; if (b.fassung) a.fassung = b.fassung; return a;
        });
        s.notizen = def.notiz || '';
        if (def.kommentare) d.kommentare = def.kommentare; else delete d.kommentare;
      });
      if (!ok) throw new Error('LW.aendern ging nicht');
    }, def);
  }
  const block = id => t.lw(id => { var f = LW.hilfe.kontext.suche(LW.zustand.doc, id); return f ? JSON.parse(JSON.stringify(f.block)) : null; }, id);
  /* Kontext über den echten Befehl hilfe.kontext: Die Zwischenablage wird abgefangen, sonst der Rückfall-Dialog gelesen */
  async function kontextText() {
    await t.lw(() => { window.__u4k = null; if (navigator.clipboard) navigator.clipboard.writeText = function (x) { window.__u4k = x; return Promise.resolve(); }; LW.fuehreAus('hilfe.kontext'); });
    await t.warte(() => window.__u4k !== null || document.querySelector('[data-hilfe="kontext-text"]'));
    const tx = await t.lw(() => window.__u4k !== null ? window.__u4k : document.querySelector('[data-hilfe="kontext-text"]').value);
    await schliesseDialoge();
    return tx;
  }
  async function oeffneReiter() {
    await t.lw(() => LW.fuehreAus('hilfe.fenster'));
    await t.warte(() => document.querySelector('#lw-panel-inhalt [data-hilfe="kachel"]'));
  }
  async function neuZeichnen() {
    await t.lw(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); LW.zeigePanel('claude'); });
    await t.warte(() => document.querySelector('#lw-panel-inhalt [data-hilfe="kachel"]'));
  }
  /* Bedienelemente im Reiter, die man sieht (Knöpfe, Felder, Auswahlen; ohne die Aufklappzeile «summary») */
  const sichtbare = () => t.lw(() => Array.prototype.filter.call(document.querySelectorAll('#lw-panel-inhalt button, #lw-panel-inhalt input, #lw-panel-inhalt select, #lw-panel-inhalt textarea'),
    function (e) { return e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : e.getClientRects().length > 0; }).map(function (e) { return e.getAttribute('data-hilfe') || e.getAttribute('data-befehl') || e.tagName.toLowerCase() + (e.type ? ':' + e.type : ''); }));

  /* ================= Teil 1: ohne window.claude ================= */
  await H.neuesDokumentUeberOberflaeche(t, 'U4 ohne Claude');
  await setzeInhalt({ bloecke: [{ id: 'b_u4a', html: 'Erster Satz. Zweiter Satz.' }] });
  await t.warte(() => LW.hilfe && LW.hilfe.grund() !== LW.hilfe.grund.wartet && !/geprüft/.test(LW.hilfe.grund()), null, 10000).catch(() => {});
  t.pruefe('Ohne window.claude: Claude ist nicht da (Grund gesetzt)', await t.lw(() => !LW.hilfe.da() && !!LW.hilfe.grund()));
  await oeffneReiter();
  /* Stand vor U4 (gemessen im Charakterisierungslauf, Commit «Test: Charakterisierung Paket U4»): 3 Kacheln und der Schalter */
  const vorher = ['kachel', 'kachel', 'kachel', 'input:checkbox'];
  const ohne = await sichtbare();
  t.pruefe('Reiter: 3 Kacheln und der Schalter sind sichtbar wie vorher', ohne.filter(x => x === 'kachel').length === 3 && ohne.indexOf('input:checkbox') >= 0, ohne);
  await schritt('Reiter ohne Claude', async () => {
    const r = await t.lw(() => {
      var z = document.getElementById('lw-panel-inhalt'), knopf = z.querySelector('[data-hilfe="auftrag-senden"]'), bez = knopf && knopf.getAttribute('aria-describedby'), grund = bez ? document.getElementById(bez) : null, feld = z.querySelector('[data-hilfe="auftrag-feld"]');
      return { knopf: !!knopf, gesperrt: !!knopf && knopf.getAttribute('aria-disabled') === 'true', grund: grund ? grund.textContent : '', sichtbar: !!grund && grund.getClientRects().length > 0, feld: !!feld };
    });
    K('Ohne Claude: Knopf «Senden …» ist da und gesperrt', r.knopf && r.gesperrt, r);
    K('Ohne Claude: Der Grund ist sichtbar und mit dem Knopf verknüpft (aria-describedby)', /Claude/.test(r.grund) && r.sichtbar, r);
    K('Ohne Claude: Feld «Auftrag an Claude» bleibt zum Schreiben offen', r.feld, r);
    const zaehlerVor = await t.lw(() => LW.hilfe.anfragen);
    await t.lw(() => { var k = document.querySelector('[data-hilfe="auftrag-senden"]'); if (k) k.click(); });
    K('Ohne Claude: Klick auf den gesperrten Knopf öffnet keinen Sende-Dialog', (await dialogZahl()) === 0 && (await t.lw(() => LW.hilfe.anfragen)) === zaehlerVor);
    await schliesseDialoge();
  });
  await schritt('Manuelle Wege ohne Claude', async () => {
    const d = await t.lw(() => {
      var z = document.getElementById('lw-panel-inhalt'), det = z.querySelector('details[data-hilfe="von-hand"]');
      if (!det) return null;
      var kn = det.querySelectorAll('button[data-befehl]');
      return { offen: det.open, summary: det.querySelector('summary') ? det.querySelector('summary').textContent : '', befehle: Array.prototype.map.call(kn, function (b) { return b.getAttribute('data-befehl'); }),
        unsichtbar: Array.prototype.every.call(kn, function (b) { return !b.checkVisibility({ visibilityProperty: true }); }) };
    });
    K('Manuelle Wege stehen in einem zugeklappten Abschnitt «Von Hand mit Claude arbeiten»', !!d && !d.offen && /Von Hand mit Claude arbeiten/.test(d.summary), d);
    K('Der Abschnitt enthält «Kontext kopieren» und «Antwort prüfen»', !!d && d.befehle.indexOf('hilfe.kontext') >= 0 && d.befehle.indexOf('hilfe.vorschlaege') >= 0, d);
    K('Zugeklappt: seine Knöpfe sind unsichtbar', !!d && d.unsichtbar, d);
    await t.lw(() => { var det = document.querySelector('details[data-hilfe="von-hand"]'); det.open = true; });
    K('Aufgeklappt: die Knöpfe sind sichtbar', await t.lw(() => Array.prototype.every.call(document.querySelectorAll('details[data-hilfe="von-hand"] button[data-befehl]'), function (b) { return b.checkVisibility({ visibilityProperty: true }); })));
    await t.lw(() => { window.__u4k = null; if (navigator.clipboard) navigator.clipboard.writeText = function (x) { window.__u4k = x; return Promise.resolve(); }; document.querySelector('details[data-hilfe="von-hand"] [data-befehl="hilfe.kontext"]').click(); });
    await t.warte(() => window.__u4k !== null || document.querySelector('[data-hilfe="kontext-text"]'), null, 5000);
    K('Ohne Claude: «Kontext kopieren» aus dem Abschnitt liefert den Kontext', /\[b_u4a\] Erster Satz/.test(await t.lw(() => window.__u4k || (document.querySelector('[data-hilfe="kontext-text"]') || {}).value || '')));
    await schliesseDialoge();
    await t.lw(() => document.querySelector('details[data-hilfe="von-hand"] [data-befehl="hilfe.vorschlaege"]').click());
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="antwort"]'), null, 5000);
    K('Ohne Claude: «Antwort prüfen» aus dem Abschnitt öffnet den Dialog', true);
    await schliesseDialoge();
  });
  /* Kriterium: manuelle Wege über den Befehl (heute schon so, gilt weiter) */
  t.pruefe('hilfe.vorschlaege läuft ohne Claude (Befehl aktiv)', await t.lw(() => LW.befehlAktiv('hilfe.vorschlaege') === true));

  /* ================= Teil 2: mit Attrappe für window.claude ================= */
  await t.ctx.addInitScript(() => {
    window.__u4 = { zaehler: 0, antwort: '[]', letzte: '' };
    window.claude = { use: async function (n) {
      return n === 'sample' ? async function (auftrag) { window.__u4.zaehler += 1; window.__u4.letzte = auftrag; return { text: window.__u4.antwort }; } : null;
    } };
  });
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 30000);
  await H.neuesDokumentUeberOberflaeche(t, 'U4 mit Claude');
  await t.warte(() => LW.hilfe && LW.hilfe.da(), null, 15000);
  t.pruefe('Mit Attrappe: Claude ist verfügbar', await t.lw(() => LW.hilfe.da()));

  /* --- Bedienelemente --- */
  await setzeInhalt({ bloecke: [{ id: 'b_s1', html: 'Der erste Absatz ist lang. Er hat zwei Sätze.' }, { id: 'b_s2', html: 'Noch ein Absatz.' }] });
  await oeffneReiter();
  await schritt('Bedienelemente', async () => {
    const s = await sichtbare();
    const rest = vorher.slice(), neu = s.filter(x => { const i = rest.indexOf(x); if (i >= 0) { rest.splice(i, 1); return false; } return true; });
    K('Genau 3 neue sichtbare Bedienelemente (Feld, Knopf, Auswahl), alle alten noch da', rest.length === 0 && neu.length === 3 && ['auftrag-feld', 'auftrag-senden', 'vorlage'].every(x => neu.indexOf(x) >= 0), { vorher, jetzt: s });
    const r = await t.lw(() => {
      var z = document.getElementById('lw-panel-inhalt'), f = z.querySelector('[data-hilfe="auftrag-feld"]'), k = z.querySelector('[data-hilfe="auftrag-senden"]'), v = z.querySelector('[data-hilfe="vorlage"]');
      var lab = f && (f.getAttribute('aria-label') || (f.labels && f.labels[0] ? f.labels[0].textContent : ''));
      return { lab: lab, tag: f && f.tagName, knopf: k && k.textContent.trim(), optionen: v ? Array.prototype.map.call(v.options, function (o) { return o.textContent; }) : [],
        einordnung: (z.querySelector('[data-hilfe="einordnung"]') || {}).textContent || '',
        masse: [f, k, v].filter(Boolean).map(function (e) { var b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), parseFloat(getComputedStyle(e).fontSize)]; }) };
    });
    K('Feld heisst «Auftrag an Claude»', /Auftrag an Claude/.test(r.lab || ''), r);
    K('Knopf heisst «Senden …»', r.knopf === 'Senden …', r);
    K('Auswahl «Vorlage …» mit vier Vorlagen', r.optionen[0] === 'Vorlage …' && r.optionen.length === 5 &&
      ['Sprachlich vereinfachen', 'Musterlösung entwerfen', 'Operatoren und K-Stufe prüfen', 'Differenzierung erzeugen'].every(n => r.optionen.indexOf(n) >= 0), r.optionen);
    K('Einordnung: sagt, was Claude hier kann und was nicht (Absätze und Kästen, kein Chat, 12 000 Zeichen)', /Kästen/.test(r.einordnung) && /kein Chat/i.test(r.einordnung) && /12.?000/.test(r.einordnung) && /Layout/.test(r.einordnung), r.einordnung);
    K('Neue Elemente: mindestens 24 × 24 px und Schrift mindestens 12 px', r.masse.length === 3 && r.masse.every(m => m[0] >= 24 && m[1] >= 24 && m[2] >= 12), r.masse);
  });

  /* --- Vorlage füllt nur das Feld --- */
  await schritt('Vorlage', async () => {
    const z0 = await t.lw(() => window.__u4.zaehler);
    await p.selectOption('#lw-panel-inhalt [data-hilfe="vorlage"]', { label: 'Sprachlich vereinfachen' });
    const r = await t.lw(() => ({ feld: document.querySelector('[data-hilfe="auftrag-feld"]').value, wahl: document.querySelector('[data-hilfe="vorlage"]').value, dialoge: document.querySelectorAll('[role=dialog]').length, z: window.__u4.zaehler }));
    K('Vorlage füllt das Feld (höchstens 20 Wörter je Satz)', /20 Wörter/.test(r.feld), r);
    K('Vorlage sendet nichts und öffnet keinen Dialog', r.dialoge === 0 && r.z === z0, r);
  });

  /* --- Freier Auftrag: Anzeige vor dem Senden, Vorschläge, Übernehmen, Rückgängig --- */
  await schritt('Freier Auftrag', async () => {
    await p.fill('#lw-panel-inhalt [data-hilfe="auftrag-feld"]', 'Kürze jeden Absatz auf einen Satz');
    await t.lw(() => { window.__u4.zaehler = 0; window.__u4.antwort = JSON.stringify([{ block: 'b_s1', alt: 'Der erste Absatz ist lang. Er hat zwei Sätze.', neu: 'Der erste Absatz ist kurz.' }]); });
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="gesendet"]'), null, 5000);
    const d = await t.lw(() => ({ z: window.__u4.zaehler, gesendet: document.querySelector('[role=dialog] [data-hilfe="gesendet"]').textContent, ganz: document.querySelector('[role=dialog] [data-hilfe="auftrag"]').textContent, text: document.querySelector('[role=dialog]').textContent }));
    K('Vor dem Klick auf «An Claude senden» ist der Zähler 0', d.z === 0, d.z);
    K('Der Dialog zeigt den Text, der hinausgeht (Absatz mit Kennung und Auftrag)', /\[b_s1\] Der erste Absatz ist lang/.test(d.gesendet) && /Kürze jeden Absatz auf einen Satz/.test(d.gesendet), d.gesendet);
    K('Die ganze Anfrage enthält den Auftrag unter AUFGABE', /AUFGABE\nKürze jeden Absatz auf einen Satz/.test(d.ganz), d.ganz.slice(0, 600));
    K('Datenschutz-Satz bleibt wörtlich', /Sende keine Namen und keine Angaben von Lernenden\./.test(d.text));
    await p.click('[role=dialog] [data-knopf="senden"]');
    await t.warte(() => /Änderungen von Claude: 1 Vorschlag/.test(document.body.textContent) && document.querySelector('[data-hilfe="uebernehmen"]'), null, 8000);
    K('Nach dem Senden: Zähler 1, Dialog «Änderungen von Claude: 1 Vorschlag»', await t.lw(() => window.__u4.zaehler === 1 && /Änderungen von Claude: 1 Vorschlag/.test(document.querySelector('[role=dialog]').textContent)));
    await p.click('[role=dialog] [data-hilfe="uebernehmen"]');
    await t.warte(() => /Der erste Absatz ist kurz\./.test(LW.textAus(LW.hilfe.kontext.suche(LW.zustand.doc, 'b_s1').block.html)), null, 5000);
    K('«Übernehmen» ändert den Absatz', true);
    await schliesseDialoge();
    await t.lw(() => LW.rueckgaengig());
    const b = await block('b_s1');
    K('1 × Rückgängig stellt den Absatz her', b && LW_TEXT(b.html) === 'Der erste Absatz ist lang. Er hat zwei Sätze.', b && b.html);
  });

  /* --- Antwort «Hallo» --- */
  await schritt('Antwort ohne JSON', async () => {
    const vor = await t.lw(() => JSON.stringify(LW.zustand.doc.seiten));
    await neuZeichnen();
    await p.fill('#lw-panel-inhalt [data-hilfe="auftrag-feld"]', 'Mach etwas');
    await t.lw(() => { window.__u4.antwort = 'Hallo'; });
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-knopf="senden"]'), null, 5000);
    await p.click('[role=dialog] [data-knopf="senden"]');
    await t.warte(() => { var s = document.querySelector('[role=dialog] [data-hilfe="status"]'); return (s && s.className === 'lw-fehlertext' && s.textContent) || document.querySelector('.lw-toast'); }, null, 8000);
    const r = await t.lw(() => { var s = document.querySelector('[role=dialog] [data-hilfe="status"]'); return (s ? s.textContent : '') + ' ' + Array.prototype.map.call(document.querySelectorAll('.lw-toast'), function (x) { return x.textContent; }).join(' '); });
    K('Antwort «Hallo»: verständlicher Hinweis', /nicht lesbar|keine Liste/.test(r), r);
    K('Antwort «Hallo»: kein Vorschlags-Dialog', !/Änderungen von Claude:/.test(await dialogText()));
    await schliesseDialoge();
    K('Antwort «Hallo»: Dokument unverändert', (await t.lw(() => JSON.stringify(LW.zustand.doc.seiten))) === vor);
  });

  /* --- Kästen und Fassung im Kontext --- */
  await setzeInhalt({
    bloecke: [
      { id: 'b_p1', html: 'Offen <span data-lw-fassung="lehr">NURLEHR</span> sichtbar und <span data-lw-kommentar="k_u4">kommentiert</span>.' },
      { id: 'b_p2', html: 'LEHRBLOCK', fassung: 'lehr' },
      { id: 'b_k1', typ: 'kasten', art: 'merken', text: 'ABC', loesung: 'GEHEIM' },
      { id: 'b_k2', typ: 'kasten', art: 'kq', text: 'Kernfrage ohne Lösung' },
      { id: 'b_k3', typ: 'kasten', art: 'kq', text: 'Kernfrage mit Lösung', loesung: 'GEHEIM3' }
    ],
    notiz: 'NOTIZTEXT',
    kommentare: [{ id: 'k_u4', text: 'KOMMENTARTEXT', typ: 'text', blockId: 'b_p1', zitat: 'kommentiert' }]
  });
  const GEHEIM = ['GEHEIM', 'NURLEHR', 'LEHRBLOCK', 'NOTIZTEXT', 'KOMMENTARTEXT'];
  await schritt('Kontext (hilfe.kontext)', async () => {
    const kx = await kontextText();
    t.pruefe('Kontext: Absatz mit Kennung bleibt', /\[b_p1\] Offen/.test(kx), kx.slice(-600));
    K('Kontext: Kasten-Text «ABC» mit Kennung und Feldname', /\[b_k1 text\] ABC/.test(kx), kx.slice(-600));
    for (const g of GEHEIM) K('Kontext enthält nicht «' + g + '»', kx.indexOf(g) < 0, kx.slice(-600));
    K('Kontext: Kasten ohne Lösung bietet das Feld «loesung» an; Kasten mit Lösung und Art ohne Lösung («Merken») nicht', /\[b_k2 loesung\]/.test(kx) && !/\[b_k1 loesung\]/.test(kx) && !/\[b_k3 loesung\]/.test(kx), kx.slice(-300));
  });
  await schritt('Kontext bei Fassung «Alles» gewählt', async () => {
    const kx = await t.lw(() => { var alt = LW.zustand.exportFassung; LW.zustand.exportFassung = 'alle'; try { return LW.hilfe.kontext.baue(LW.zustand.doc, {}); } finally { LW.zustand.exportFassung = alt; } });
    K('Auch wenn für den Export «Alles» gewählt ist, bleibt der Kontext bei «Lernende»', GEHEIM.every(g => kx.indexOf(g) < 0), kx.slice(-400));
  });
  await schritt('Text vor dem Senden ohne Lehrer-Inhalte', async () => {
    await neuZeichnen();
    await p.fill('#lw-panel-inhalt [data-hilfe="auftrag-feld"]', 'Prüfe alles');
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="gesendet"]'), null, 5000);
    const d = await t.lw(() => document.querySelector('[role=dialog] [data-hilfe="gesendet"]').textContent + '\n' + document.querySelector('[role=dialog] [data-hilfe="auftrag"]').textContent);
    for (const g of GEHEIM) K('Text vor dem Senden enthält nicht «' + g + '»', d.indexOf(g) < 0);
    K('Text vor dem Senden enthält den Kasten «ABC»', /\[b_k1 text\] ABC/.test(d));
    await schliesseDialoge();
  });

  /* --- Änderung am Kasten, Maskierung --- */
  async function sendeUndUebernimm(antwort, auftrag) {
    await neuZeichnen();
    await p.fill('#lw-panel-inhalt [data-hilfe="auftrag-feld"]', auftrag || 'Ändere den Kasten');
    await t.lw(a => { window.__u4.antwort = a; }, antwort);
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-knopf="senden"]'), null, 5000);
    await p.click('[role=dialog] [data-knopf="senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="vorschlag-liste"]'), null, 8000);
  }
  await schritt('Kasten ändern', async () => {
    await sendeUndUebernimm(JSON.stringify([{ block: 'b_k1', feld: 'text', alt: 'ABC', neu: 'ABD' }]));
    K('Kasten-Änderung: Dialog mit 1 Vorschlag', /Änderungen von Claude: 1 Vorschlag/.test(await dialogText()));
    await p.click('[role=dialog] [data-hilfe="uebernehmen"]');
    await t.warte(() => LW.hilfe.kontext.suche(LW.zustand.doc, 'b_k1').block.text === 'ABD', null, 5000);
    const b = await block('b_k1');
    K('Kasten: block.text === «ABD», Lösung unverändert', b.text === 'ABD' && b.loesung === 'GEHEIM', b);
    K('Kasten: die Seite zeigt «ABD»', await t.lw(() => { var e = document.querySelector('#lw-seiten [data-block="b_k1"] .lw-kasten-text'); return !!e && e.textContent === 'ABD'; }));
    await schliesseDialoge();
    await t.lw(() => LW.rueckgaengig());
    K('Kasten: 1 × Rückgängig stellt «ABC» her', (await block('b_k1')).text === 'ABC');
    await sendeUndUebernimm(JSON.stringify([{ block: 'b_k1', feld: 'text', alt: 'ABC', neu: '<img src=x onerror="window.__u4.xss=1">' }]));
    await p.click('[role=dialog] [data-hilfe="uebernehmen"]');
    await t.warte(() => LW.hilfe.kontext.suche(LW.zustand.doc, 'b_k1').block.text !== 'ABC', null, 5000);
    const x = await t.lw(() => ({ text: LW.hilfe.kontext.suche(LW.zustand.doc, 'b_k1').block.text, img: document.querySelectorAll('#lw-seiten [data-block="b_k1"] img').length, xss: window.__u4.xss }));
    K('Kasten: «<img onerror>» landet maskiert, ohne Element', /&lt;img/.test(x.text) && x.img === 0 && x.xss === undefined, x);
    await schliesseDialoge();
    await t.lw(() => LW.rueckgaengig());
  });

  /* --- Musterlösung nur in Kästen ohne Lösung --- */
  await schritt('Musterlösung', async () => {
    await neuZeichnen();
    await p.selectOption('#lw-panel-inhalt [data-hilfe="vorlage"]', { label: 'Musterlösung entwerfen' });
    const feld = await t.lw(() => document.querySelector('[data-hilfe="auftrag-feld"]').value);
    K('Vorlage «Musterlösung entwerfen» füllt das Feld', /Musterlösung/.test(feld) && /ohne Lösung/.test(feld), feld);
    await t.lw(a => { window.__u4.antwort = a; }, JSON.stringify([{ block: 'b_k2', feld: 'loesung', alt: '', neu: 'Muster zwei' }, { block: 'b_k3', feld: 'loesung', alt: '', neu: 'Muster drei' }]));
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => document.querySelector('[role=dialog] [data-knopf="senden"]'), null, 5000);
    await p.click('[role=dialog] [data-knopf="senden"]');
    await t.warte(() => document.querySelectorAll('[role=dialog] [data-hilfe="aenderung"]').length === 2, null, 8000);
    const probleme = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('[role=dialog] [data-hilfe="aenderung"]'), function (z) { var pr = z.querySelector('[data-hilfe="problem"]'); return [z.getAttribute('data-block'), pr ? pr.textContent : '']; }));
    K('Musterlösung: Vorschlag für den Kasten mit Lösung ist als nicht möglich markiert', probleme.some(x => x[0] === 'b_k3' && /schon eine Lösung/.test(x[1])) && probleme.some(x => x[0] === 'b_k2' && !x[1]), probleme);
    await t.lw(() => { var z = document.querySelector('[role=dialog] [data-hilfe="aenderung"][data-block="b_k2"] [data-hilfe="uebernehmen"]'); z.click(); });
    await t.lw(() => { var z = document.querySelector('[role=dialog] [data-hilfe="aenderung"][data-block="b_k3"] [data-hilfe="uebernehmen"]'); if (z) z.click(); });
    const k3 = await block('b_k3'), k2 = await block('b_k2');
    K('Musterlösung: schreibt in den Kasten ohne Lösung', k2 && /Muster zwei/.test(k2.loesung || ''), k2);
    K('Musterlösung: schreibt nicht in den Kasten mit Lösung', k3 && k3.loesung === 'GEHEIM3', k3);
    await schliesseDialoge();
  });

  /* --- Auswahl ohne Lehr-Inhalte (Korrektur 1): Die markierte Stelle geht wie der übrige Kontext nur aus der Sicht «Lernende» hinaus --- */
  /* Markierung im Editor setzen: von (Block, Zeichen) bis (Block, Zeichen); ohne Zeichenangabe Anfang bzw. Ende des Blocks */
  async function markiere(vonId, vonZ, bisId, bisZ) {
    await t.lw(a => {
      function punkt(id, z, ende) {
        var b = document.querySelector('#lw-seiten [data-block="' + id + '"]'); if (!b) throw new Error('Block fehlt: ' + id);
        if (z == null) { var r0 = document.createRange(); r0.selectNodeContents(b); return ende ? [r0.endContainer, r0.endOffset] : [r0.startContainer, r0.startOffset]; }
        var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), n, rest = z;
        while ((n = w.nextNode())) { if (rest <= n.nodeValue.length) return [n, rest]; rest -= n.nodeValue.length; }
        throw new Error('Zeichen ' + z + ' fehlt in ' + id);
      }
      var p0 = punkt(a[0], a[1], false), p1 = punkt(a[2], a[3], true), r = document.createRange();
      r.setStart(p0[0], p0[1]); r.setEnd(p1[0], p1[1]);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    }, [vonId, vonZ, bisId, bisZ]);
  }
  /* Senden mit der gesetzten Markierung (Klick per Skript, damit die Markierung bleibt) -> { text, ganz } aus dem Sende-Dialog */
  async function sendeMitMarkierung() {
    await t.lw(() => {
      var f = document.querySelector('#lw-panel-inhalt [data-hilfe="auftrag-feld"]'); f.value = 'Vereinfache die Auswahl'; f.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#lw-panel-inhalt [data-hilfe="auftrag-senden"]').click();
    });
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="gesendet"]'), null, 5000);
    const d = await t.lw(() => ({ text: document.querySelector('[role=dialog] [data-hilfe="gesendet"]').textContent, ganz: document.querySelector('[role=dialog] [data-hilfe="auftrag"]').textContent }));
    await schliesseDialoge();
    return d;
  }
  const auswahlTeil = tx => { const m = /AUSWAHL \(markiert, in Absatz ([^)]*)\)\n([^\n]*)/.exec(tx || ''); return m ? { ids: m[1], text: m[2] } : null; };
  await schritt('Auswahl ohne Lehr-Inhalte', async () => {
    await setzeInhalt({ bloecke: [
      { id: 'b_m1', html: 'Lerntext vorne <span data-lw-fassung="lehr">LEHRMARKER</span> Lerntext hinten' },
      { id: 'b_m2', html: 'LEHRBLOCKMARKER', fassung: 'lehr' },
      { id: 'b_m3', html: 'Danach kommt Lernstoff' }
    ] });
    await neuZeichnen();
    await t.warte(() => document.querySelector('#lw-seiten [data-block="b_m1"]') && document.querySelector('#lw-seiten [data-block="b_m3"]'), null, 5000);
    /* (1) Absatz mit Textstelle «lehr» ganz markiert */
    await markiere('b_m1', null, 'b_m1', null);
    const d1 = await sendeMitMarkierung(), a1 = auswahlTeil(d1.ganz);
    K('Auswahl (Senden): Textstelle «lehr» fehlt im gezeigten Text und in der ganzen Anfrage', d1.text.indexOf('LEHRMARKER') < 0 && d1.ganz.indexOf('LEHRMARKER') < 0, a1);
    K('Auswahl (Senden): Lern-Text der Auswahl ist da, mit Kennung', !!a1 && /\[b_m1\]/.test(a1.ids) && /Lerntext vorne/.test(a1.text) && /Lerntext hinten/.test(a1.text), a1);
    /* Teilauswahl in einem Block: «ne LEHRMARKER Lerntext hin» (ab Zeichen 12 bis 38) -> nur der markierte Teil; die Lehr-Stelle steht wie in der Sicht «Lernende» als Lücke (___) */
    await markiere('b_m1', 12, 'b_m1', 38);
    const d1b = await sendeMitMarkierung(), a1b = auswahlTeil(d1b.ganz);
    K('Teilauswahl (Senden): nur der markierte Teil, ohne Lehr-Stelle', !!a1b && d1b.ganz.indexOf('LEHRMARKER') < 0 && /^ne\s+_*\s*Lerntext hin$/.test(a1b.text.trim()), a1b);
    /* (2) Block mit Fassung «lehr» in der Auswahl */
    await markiere('b_m1', null, 'b_m3', null);
    const d2 = await sendeMitMarkierung(), a2 = auswahlTeil(d2.ganz);
    K('Auswahl (Senden): Block «lehr» fehlt (Text und Kennung)', d2.ganz.indexOf('LEHRBLOCKMARKER') < 0 && d2.text.indexOf('LEHRBLOCKMARKER') < 0 && !!a2 && a2.ids.indexOf('b_m2') < 0, a2);
    K('Auswahl (Senden): die Lern-Blöcke um den Block «lehr» bleiben', !!a2 && /Lerntext vorne/.test(a2.text) && /Danach kommt Lernstoff/.test(a2.text) && a2.text.indexOf('LEHRMARKER') < 0, a2);
    /* (3) Kopierweg «Kontext für Claude kopieren» mit derselben Markierung */
    await markiere('b_m1', null, 'b_m3', null);
    const kx = await kontextText(), a3 = auswahlTeil(kx);
    K('Auswahl (Kopieren): weder Textstelle noch Block «lehr»', kx.indexOf('LEHRMARKER') < 0 && kx.indexOf('LEHRBLOCKMARKER') < 0, a3);
    K('Auswahl (Kopieren): Lern-Text der Auswahl ist da', !!a3 && /Lerntext vorne/.test(a3.text) && /Danach kommt Lernstoff/.test(a3.text), a3);
    await t.lw(() => window.getSelection().removeAllRanges());
  });
  /* Korrektur 2 (Entscheid des Auftraggebers): Die Markierung geht auf dem Mausweg mit (markieren, ins Feld klicken, tippen, auf «Senden …» klicken)
     und verfällt, wenn man danach ins Dokument klickt */
  async function mausweg(markiereId, klickDanachId) {
    await p.locator('#lw-seiten [data-block="' + markiereId + '"]').click({ clickCount: 3 });
    if (klickDanachId) await p.locator('#lw-seiten [data-block="' + klickDanachId + '"]').click();
    await p.locator('#lw-panel-inhalt [data-hilfe="auftrag-feld"]').click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type('Kürze das');
    await p.locator('#lw-panel-inhalt [data-hilfe="auftrag-senden"]').click();
    await t.warte(() => document.querySelector('[role=dialog] [data-hilfe="gesendet"]'), null, 5000);
    const d = await t.lw(() => ({ text: document.querySelector('[role=dialog] [data-hilfe="gesendet"]').textContent, ganz: document.querySelector('[role=dialog] [data-hilfe="auftrag"]').textContent }));
    await schliesseDialoge();
    return d;
  }
  await schritt('Auswahl auf dem Mausweg', async () => {
    await neuZeichnen();
    const d1 = await mausweg('b_m3'), a1 = auswahlTeil(d1.ganz);
    K('Mausweg: Markierung geht als AUSWAHL mit (gezeigt und ganze Anfrage)', !!a1 && /Danach kommt Lernstoff/.test(a1.text) && /AUSWAHL[^\n]*\n[^\n]*Danach kommt Lernstoff/.test(d1.text), a1);
    const d2 = await mausweg('b_m1'), a2 = auswahlTeil(d2.ganz);
    K('Mausweg: Markierung mit Textstelle «lehr» geht ohne sie mit', !!a2 && /Lerntext vorne/.test(a2.text) && (d2.text + d2.ganz).indexOf('LEHRMARKER') < 0, a2);
    const d3 = await mausweg('b_m3', 'b_m1');
    K('Mausweg: alte Markierung verfällt nach einem Klick ins Dokument ohne Markierung', !/AUSWAHL/.test(d3.ganz) && !/AUSWAHL/.test(d3.text), auswahlTeil(d3.ganz));
  });

  /* --- Text über 12 000 Zeichen --- */
  await schritt('Zu lang', async () => {
    await setzeInhalt({ bloecke: [{ id: 'b_lang', html: new Array(1301).join('Wort Wort ') }] });
    await neuZeichnen();
    await p.fill('#lw-panel-inhalt [data-hilfe="auftrag-feld"]', 'Kürze');
    await t.lw(() => { window.__u4.zaehler = 0; });
    await p.click('#lw-panel-inhalt [data-hilfe="auftrag-senden"]');
    await t.warte(() => Array.prototype.some.call(document.querySelectorAll('.lw-toast'), function (x) { return /zu lang/.test(x.textContent); }), null, 5000);
    K('Über 12 000 Zeichen: Meldung «zu lang», kein Sende-Dialog, nichts gesendet', (await dialogZahl()) === 0 && (await t.lw(() => window.__u4.zaehler)) === 0);
  });

  /* --- Privater Test --- */
  const priv = path.join(__dirname, '..', 'privat', 'test-kontext-claude.js');
  const r = cp.spawnSync(process.execPath, [priv], { cwd: path.dirname(priv), encoding: 'utf8' });
  t.pruefe('tests/privat/test-kontext-claude.js bleibt grün', r.status === 0, (r.stdout || '') + (r.stderr || ''));
  t.pruefe('tests/privat/test-kontext-claude.js deckt Kasten-Felder ab (baut Kästen, prüft Kontext, Lösung und Übernahme)', (function (q) { return /typ: 'kasten'/.test(q) && /\[b_k1 text\] ABC/.test(q) && /GEHEIM/.test(q) && /uebernehmen: Kasten-Text/.test(q); })(require('fs').readFileSync(priv, 'utf8')));
}, 'U4: Claude-Reiter, freier Auftrag, Kästen im Kontext');

/* Text ohne Marken (für Vergleiche ausserhalb der Seite) */
function LW_TEXT(html) { return String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&'); }

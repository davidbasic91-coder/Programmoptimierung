/* test-s1.js (Charakterisierungstest für Paket S1, docs/SPEC.md Abschnitt 3): hält das HEUTIGE Verhalten bei präparierten Eingaben fest.
   Jede Nutzlast prüft nur, ob JS ausgeführt wird (setzt window.__lwBoom = 1). Nichts geht nach aussen, es gibt keine Anfragen mit Nutzlast.
   Ist ein Fund heute da, steht die Prüfung als t.bekannt('<FUND-ID>', …) (grün im Lauf, sichtbar in der Ausgabe); das Paket S1 macht daraus t.pruefe.
   Schutz, der heute schon wirkt und bleiben muss, ist t.pruefe.
   Gemessen am 9.12.2026 (siehe Bericht): Der Zeichner entschärft html_legacy beim Anzeigen schon heute (SEC-03 zeigt sich nur noch im gespeicherten Modell);
   der Mermaid-Test setzt eine kleine Ersatz-Bibliothek ein (window.mermaid), weil lib/mermaid.min.js heute fehlt (BUG-03, Paket F2).
   Aufruf (in ziel/tests): node browser/test-s1.js */
'use strict';
const H = require('../hilfen'), fs = require('fs'), path = require('path');

/* Kleines Lernpfad-Dossier, wie der Import es kennt (Seite mit Daumenregister und Fussleiste). band = Inhalt von span.bico. */
const dossier = band => '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><title>T</title><style>.page{width:210mm}</style></head><body><section class="page" id="p1"><div class="thumbs"></div>'
  + (band ? '<div class="band a"><span class="bico">' + band + '</span><span class="tag">A1</span><span class="ti">Titel</span></div>' : '') + '<div class="faden2"></div></section></body></html>';
const SVG = (a, innen) => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (a || '') + '>' + (innen || '<path d="M1 1"/>') + '</svg>';

H.fuehreAus(async t => {
  const p = t.page;
  const neuDok = async titel => { await t.lw(x => LW.neu(x, 'dokument'), titel); await t.warte(x => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === x && document.querySelector('#lw-seiten [contenteditable="true"]'), titel, 30000); };
  const ZIEL = H.ZIEL;

  /* ---------- SEC-12 / ARCH-03: keine Pfade des Entwicklungsrechners im Quelltext (Node liest die Dateien) ---------- */
  const treffer = [];
  (function geh(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return geh(f);
      fs.readFileSync(f, 'utf8').split('\n').forEach((z, i) => { if (z.includes('/Users/davidbasic')) treffer.push(path.relative(ZIEL, f) + ':' + (i + 1)); });
    });
  })(path.join(ZIEL, 'src'));
  t.bekannt('SEC-12', 'Quelltext: «/Users/davidbasic» kommt in ziel/src/ nicht vor (0 Treffer)', treffer.length === 0, treffer);

  /* ---------- SEC-04 / SONST-02 (#8): SVG-Symbole beim Import eines Lernpfad-Dossiers ---------- */
  const faelle = {
    wurzelViewbox: SVG().replace('viewBox="0 0 24 24"', "viewBox='0 0 24 24\" onload=\"window.__lwBoom=1\" x=\"'"),
    wurzelFill: SVG().replace('fill="none"', "fill='none\" onload=\"window.__lwBoom=1\" y=\"'"),
    kindEreignis: SVG('', '<path d="M1 1" onmouseover="window.__lwBoom=1"/>'),
    kindHref: SVG('', '<path d="M1 1" href="javascript:window.__lwBoom=1"/>')
  };
  const svgErgebnis = {};
  for (const [name, svg] of Object.entries(faelle)) {
    svgErgebnis[name] = await t.lw(async h => {
      try {
        const r = LW.lpImport.liesSync(h, 'x.html'), a = Object.keys(r.assets).filter(k => /\.svg$/.test(k));
        if (!a.length) return { fehler: 'kein SVG-Asset', art: r.doc.seiten[0].bausteine.map(b => b.art) };
        const xml = atob(r.assets[a[0]].b64), d = new DOMParser().parseFromString(xml, 'image/svg+xml');
        if (d.querySelector('parsererror')) return { fehler: 'kein gültiges XML', xml: xml.slice(0, 200) };
        const boese = [];
        d.querySelectorAll('*').forEach(e => [...e.attributes].forEach(at => { if (/^on/i.test(at.name) || /^\s*javascript:/i.test(at.value)) boese.push(e.localName + '@' + at.name); }));
        return { boese };
      } catch (e) { return { abgelehnt: String(e.message).slice(0, 120) }; }
    }, dossier(svg));
  }
  const sauber = e => !!e && (e.abgelehnt !== undefined || (Array.isArray(e.boese) && e.boese.length === 0));
  t.pruefe('SVG-Import: ein normales Symbol wird übernommen (Asset ist gültiges SVG ohne Ereignis-Attribute)', await t.lw(async h => { const r = LW.lpImport.liesSync(h, 'x.html'); const a = Object.keys(r.assets).filter(k => /\.svg$/.test(k)); return a.length === 1 && !/ on\w+=/i.test(atob(r.assets[a[0]].b64)); }, dossier(SVG())));
  t.bekannt('SEC-04', 'SVG-Import: «"»-Ausbruch im viewBox-Attribut der Wurzel schleust kein Attribut ein', sauber(svgErgebnis.wurzelViewbox), svgErgebnis.wurzelViewbox);
  t.bekannt('SEC-04', 'SVG-Import: «"»-Ausbruch im fill-Attribut der Wurzel schleust kein Attribut ein', sauber(svgErgebnis.wurzelFill), svgErgebnis.wurzelFill);
  t.bekannt('SONST-02 (#8)', 'SVG-Import: Ereignis-Attribut an einem Kindelement bleibt nicht im gespeicherten SVG', sauber(svgErgebnis.kindEreignis), svgErgebnis.kindEreignis);
  t.bekannt('SONST-02 (#8)', 'SVG-Import: href="javascript:…" an einem Kindelement bleibt nicht im gespeicherten SVG', sauber(svgErgebnis.kindHref), svgErgebnis.kindHref);

  /* ---------- SEC-05: LW.saeubern und data-*-Attribute ---------- */
  const sae = await t.lw(() => {
    const o = {}, probe = (n, h) => { try { o[n] = LW.saeubern(h); } catch (e) { o[n] = 'WIRFT ' + e.name; } };
    probe('ungueltig', '<span data-a"b="1">x</span>'); probe('ereignis', '<span data-onclick="window.__lwBoom=1">x</span>');
    probe('fremd', '<span data-fremd="1">x</span>'); probe('intern', '<span data-lw-ref="ziel1">x</span>'); probe('skript', '<span onclick="window.__lwBoom=1" style="x">x</span><script>window.__lwBoom=1</script>');
    return o;
  });
  t.pruefe('Säubern: ungültiger data-Attributname lässt LW.saeubern nicht abstürzen', !/^WIRFT/.test(sae.ungueltig), sae.ungueltig);
  t.pruefe('Säubern: onclick-Attribut und <script> werden entfernt', !/onclick|<script/i.test(sae.skript), sae.skript);
  t.pruefe('Säubern: das interne data-lw-ref bleibt erhalten (Verweise im Text)', /data-lw-ref="ziel1"/.test(sae.intern), sae.intern);
  t.bekannt('SEC-05', 'Säubern: nur eine Positivliste interner data-*-Attribute überlebt (kein data-fremd, kein data-onclick, kein «"» im Namen)', !/data-fremd|data-onclick|data-a"b/.test(sae.fremd + sae.ereignis + sae.ungueltig), sae);

  /* ---------- SEC-07: Mermaid-Vorschau (mit Ersatz-Bibliothek, weil lib/mermaid.min.js fehlt, BUG-03) ---------- */
  await H.neuesDokumentUeberOberflaeche(t, 'S1-Mermaid');
  await t.lw(() => {
    window.mermaid = { initialize() {}, parse: async () => true, render: async (id) => ({ svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10" width="20" height="10" id="' + id + '"><rect width="20" height="10" fill="#ccc"/><g onclick="window.__lwBoom=1"><text x="1" y="8">A</text></g></svg>' }) };
    LW.fuehreAus('mermaid.einfuegen', 'fluss');
  });
  await t.warte(() => document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau svg, .lw-dialog--mermaid .lw-mm-vorschau img'), null, 30000);
  const mm = await t.lw(() => { const v = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau'); return { svg: v.querySelectorAll('svg').length, img: v.querySelectorAll('img').length, handler: v.querySelectorAll('[onclick]').length }; });
  t.pruefe('Mermaid: der Dialog öffnet und zeigt eine Vorschau (Grafik vorhanden)', mm.svg + mm.img >= 1, mm);
  t.bekannt('SEC-07', 'Mermaid-Vorschau zeigt ein <img> statt eines Inline-<svg> im DOM', mm.img === 1 && mm.svg === 0, mm);
  await t.lw(() => { const g = document.querySelector('.lw-dialog--mermaid .lw-mm-vorschau g'); if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  t.bekannt('SEC-07', 'Mermaid-Vorschau: ein Ereignis-Attribut im SVG führt beim Klick keinen Code aus', (await t.lw(() => window.__lwBoom)) === undefined, { handlerImDom: mm.handler });
  /* Der Klick hat (heute) die Nutzlast des Ersatz-SVG ausgeführt. Das ist oben gemeldet; die Marke wird zurückgesetzt, damit die späteren Prüfungen eigenständig sind. */
  await t.lw(() => { delete window.__lwBoom; delete window.mermaid; });
  await t.page.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('.lw-dialog--mermaid'), null, 10000);

  /* ---------- SEC-10: Vorlesen (mit Ersatz für speechSynthesis, ohne Ton) ---------- */
  await t.lw(() => LW.aendern('Text', d => { Object.values(d.stories)[0].bloecke = [LW.neuerBlock('standard', 'Dies ist ein Vorlesetext.')]; }));
  await t.warte(() => document.body.innerText.includes('Vorlesetext'));
  await t.lw(() => {
    const stimmen = [{ name: 'Netz-CH', lang: 'de-CH', localService: false, voiceURI: 'net', default: false }, { name: 'Lokal-DE', lang: 'de-DE', localService: true, voiceURI: 'lok', default: true }];
    window.SpeechSynthesisUtterance = function (x) { this.text = x; };
    const fake = { speaking: false, paused: false, pending: false, gesprochen: [], speak(u) { this.gesprochen.push({ text: u.text, stimme: u.voice && u.voice.name, lokal: u.voice && u.voice.localService }); this.speaking = true; }, cancel() { this.speaking = false; }, pause() {}, resume() {}, getVoices() { return stimmen; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    LW.fuehreAus('vorlesen.zeigen');
  });
  await t.warte(() => window.speechSynthesis.gesprochen.length > 0 && LW.vorlesen.zustand(), null, 15000);
  const vo = await t.lw(() => ({ z: LW.vorlesen.zustand(), gesprochen: window.speechSynthesis.gesprochen }));
  t.pruefe('Vorlesen: liest den Absatztext vor (Zustand «liest», Text an speak übergeben)', vo.z.zustand === 'liest' && vo.gesprochen[0].text === 'Dies ist ein Vorlesetext.', vo);
  t.bekannt('SEC-10', 'Vorlesen: bei verfügbarer lokaler Stimme wird nie eine Stimme mit localService === false als Standard gewählt', vo.gesprochen[0].lokal === true, vo.gesprochen[0]);
  await t.lw(() => LW.fuehreAus('vorlesen.stopp'));

  /* ---------- SEC-03: Projektdatei mit präpariertem html_legacy ---------- */
  const projekt = async (name, bauen, arg) => {
    const text = await t.lw(bauen, arg), f = path.join(ordner, name + '.json');
    fs.writeFileSync(f, text);
    await H.dateiUebergeben(t, 'projekt.laden', f);
  };
  const ordner = H.tempOrdner();
  const NUTZLAST = ['<img src="x" onerror="window.__lwBoom=1">', '<svg onload="window.__lwBoom=1"><rect/></svg>', '<style>body,#lw-dialoge,.lw-app{display:none !important}</style><p>Stil</p>',
    '<a href="javascript:window.__lwBoom=1">Link</a>', '<div id="lw-dialoge">falscher Dialog-Behälter</div>', '<math><mi><style><img src=x onerror="window.__lwBoom=1"></style></mi></math>'];
  await projekt('legacy', async ([h, nutz]) => {
    const r = LW.lpImport.liesSync(h, 'x.html');
    r.doc.seiten[0].bausteine = nutz.map((x, i) => ({ id: 'lg' + i, art: 'html_legacy', props: { html: x } }));
    const d = await LW.lernpfad.ausStudio(r.doc, r.assets, 'S1-Legacy', { css: r.css });
    return JSON.stringify({ format: 'lernwerkzeug', v: d.v || 2, doc: d, medien: {} });
  }, [dossier(null), NUTZLAST]);
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.titel === 'S1-Legacy' && document.querySelectorAll('#lw-seiten [data-art="html_legacy"]').length >= 6, null, 30000);
  await t.lw(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))));
  const lg = await t.lw(() => {
    let gespeichert = [], n = 0;
    LW.zustand.doc.seiten.forEach(s => s.rahmen.forEach(r => (r.bloecke || []).forEach(b => { if (b.art === 'html_legacy') { n++; gespeichert.push(b.props.html); } })));
    return { boom: window.__lwBoom, dialoge: document.querySelectorAll('#lw-dialoge').length, bodyAnzeige: getComputedStyle(document.body).display, appAnzeige: getComputedStyle(document.querySelector('.lw-app') || document.body).display, bloecke: n,
      gespeichertGefaehrlich: gespeichert.filter(x => /onerror|onload|javascript:|<script|<style/i.test(x)).length,
      gezeichnetGefaehrlich: [...document.querySelectorAll('#lw-seiten [data-art="html_legacy"] *')].filter(e => [...e.attributes].some(a => /^on/i.test(a.name) || /^\s*javascript:/i.test(a.value))).length };
  });
  t.pruefe('Projektdatei mit html_legacy öffnet (6 starre Bausteine)', lg.bloecke === 6, lg);
  t.pruefe('html_legacy: keine JS-Ausführung (window.__lwBoom bleibt ungesetzt)', lg.boom === undefined, lg);
  t.pruefe('html_legacy: im gezeichneten DOM bleiben keine Ereignis-Attribute und keine javascript:-Adressen', lg.gezeichnetGefaehrlich === 0, lg);
  t.pruefe('html_legacy: das Werkzeug bleibt sichtbar, es gibt genau einen #lw-dialoge', lg.dialoge === 1 && lg.bodyAnzeige !== 'none' && lg.appAnzeige !== 'none', lg);
  t.bekannt('SEC-03', 'html_legacy: auch das gespeicherte Modell nach dem Projekt-Import ist gesäubert (kein onerror/onload/javascript:/<script>/<style>)', lg.gespeichertGefaehrlich === 0, { gefaehrlichGespeichert: lg.gespeichertGefaehrlich, von: lg.bloecke });

  /* ---------- SEC-06 / SEC-62: Kennungen aus fremden Projektdateien ---------- */
  const idDatei = (titel, ids, seitenId) => projekt('ids-' + titel, async ([titel, ids, seitenId]) => {
    const d = JSON.parse(JSON.stringify(LW.zustand.doc)); d.titel = titel;
    if (seitenId) d.seiten[0].id = seitenId;
    Object.values(d.stories)[0].bloecke = ids.map(i => ({ id: i, typ: 'absatz', vorlage: 'standard', html: 'Text ' + i + '<span data-a"b="1">x</span>' }));
    return JSON.stringify({ format: 'lernwerkzeug', v: d.v || 2, doc: d, medien: {} });
  }, [titel, ids, seitenId]);
  /* Ausgangsdokument für die Kopien: normales Textfluss-Dokument */
  await neuDok('S1-Basis');
  await idDatei('S1-Ids', ['lw-dialoge', 'x"]y', 'lw-seiten'], 'lw-dialoge');
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.titel === 'S1-Ids' && document.querySelector('#lw-seiten .lw-seite'), null, 30000);
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  const ids = await t.lw(() => {
    const o = { alle: [] }; const d = LW.zustand.doc;
    d.seiten.forEach(s => { o.alle.push(s.id); s.rahmen.forEach(r => o.alle.push(r.id)); });
    LW.dossier.jederBlockAlle(d, b => o.alle.push(b.id));
    o.mitLwVorsilbe = o.alle.filter(x => /^lw-/.test(x));
    o.dialogeDa = document.querySelectorAll('#lw-dialoge').length;
    try { o.sprung = LW.editor.springeZu('x"]y'); } catch (e) { o.sprung = 'WIRFT ' + e.name; }
    LW.fuehreAus('zaehlen.zeigen');
    return o;
  });
  await t.warte(() => document.querySelector('#lw-dialoge [role=dialog]'));
  const verdeckt = await t.lw(() => { const dlg = document.querySelector('#lw-dialoge [role=dialog]'), r = dlg.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return !(e && dlg.contains(e)); });
  await p.keyboard.press('Escape');
  t.pruefe('Kennungen: Projektdatei mit id «lw-dialoge» (Seite/Block) und ungültigem data-Attribut öffnet', true);
  t.pruefe('Kennungen: genau ein #lw-dialoge, und ein geöffneter Dialog ist nicht verdeckt', ids.dialogeDa === 1 && verdeckt === false, { ids: ids.dialogeDa, verdeckt });
  t.pruefe('Kennungen: keine JS-Ausführung (window.__lwBoom bleibt ungesetzt)', (await t.lw(() => window.__lwBoom)) === undefined);
  t.bekannt('SEC-06', 'Kennungen: Seiten-, Rahmen- und Block-Kennungen mit «lw-»-Vorsilbe werden beim Laden ersetzt', ids.mitLwVorsilbe.length === 0, ids.mitLwVorsilbe);
  t.bekannt('SEC-62', 'Kennungen: springeZu mit «"]» in der Block-Kennung wirft nicht (CSS.escape)', !/^WIRFT/.test(String(ids.sprung)), ids.sprung);

  /* Prototyp-Name als Block-Kennung: löst heute einen JS-Fehler (pageerror) aus. Das ist der Fund (SEC-06), kein Zufall:
     Die Fehler nach dem Öffnen werden gezählt, als bekannt gemeldet und danach aus der Liste genommen, damit der Lauf nicht zusätzlich rot wird. */
  const jsVorher = t.jsFehler.length, konsoleVorher = t.konsole.length;
  await t.lw(() => { window.__fz = 0; window.addEventListener('error', () => { window.__fz++; }); });
  await neuDok('S1-Basis2');
  await idDatei('S1-Proto', ['__proto__', 'constructor'], null);
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.titel === 'S1-Proto' && document.querySelector('#lw-seiten .lw-seite'), null, 30000);
  await t.lw(() => new Promise(f => LW.editor.ueberlaufFertig(f)));
  await t.lw(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))));
  await t.warte(() => window.__fz > 0, null, 4000).catch(() => {});   // der Fehler kommt zeitversetzt (Zeitgeber der Seite); höchstens 4 s warten
  const neuJs = t.jsFehler.slice(jsVorher), neuKonsole = t.konsole.slice(konsoleVorher);
  t.bekannt('SEC-06', 'Kennungen: Prototyp-Namen («__proto__») als Block-Kennung lösen keinen JS-Fehler aus', neuJs.length === 0 && (await t.lw(() => window.__fz)) === 0 && !neuKonsole.some(k => /^LW Fluss/.test(k)), { pageerror: neuJs.map(x => x.slice(0, 120)), konsole: neuKonsole.map(x => x.slice(0, 80)) });
  t.jsFehler.splice(jsVorher);
  t.erwarteKonsole(/^LW Fluss TypeError/);

  t.pruefe('Am Ende: keine der Nutzlasten hat JS ausgeführt (window.__lwBoom)', (await t.lw(() => window.__lwBoom)) === undefined);
  t.jsFehler.splice(jsVorher);   // spät eintreffende Fehler derselben Ursache (SEC-06, oben gemeldet)
  fs.rmSync(ordner, { recursive: true, force: true });
}, 'S1 Charakterisierung (Sicherheit und Eingabe-Härtung)');

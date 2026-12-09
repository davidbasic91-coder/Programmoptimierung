/* test-s1-mehr.js (Paket S1): Prüfungen zu den Ja/Nein-Kriterien von S1, die test-s1.js nicht schon einzeln abdeckt.
   1. Eine präparierte Projektdatei mit allem zusammen (Kriterium 1): <img onerror> in html_legacy, «"»-Ausbruch und Ereignis im SVG des Bausteins,
      ungültiges data-Attribut im Text, Kennung «lw-dialoge» für Seite und Block, «__proto__» als Block-Kennung.
   2. Die Positivliste für html_legacy lässt den echten Inhalt stehen (Tabelle, Ausfüllfeld, Schaubild, Seitenverweis); Symbole im Band zeichnen weiter.
   3. LW.svgBereinige (gemeinsame SVG-Bereinigung, 00-kern.js) direkt.
   6./7. Korrekturrunden 1 und 2 aus dem Review von A (PR #30).
   4. Vorlesen (SEC-10): nur Netzstimmen -> keine still gewählt; Stimme ohne Angabe zählt als Stimme des Geräts.
   5. SEC-62: E.zeige mit «"]» in der Kennung wirft nicht.
   Jede Nutzlast setzt nur window.__lwBoom = 1. Aufruf (in ziel/tests): node browser/test-s1-mehr.js */
'use strict';
const H = require('../hilfen'), fs = require('fs'), path = require('path');

const dossier = '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><title>T</title><style>.page{width:210mm}</style></head><body>'
  + '<section class="page" id="p1"><div class="thumbs"></div><div class="faden2"></div></section><section class="page" id="p2"><div class="thumbs"></div><div class="faden2"></div></section></body></html>';

H.fuehreAus(async t => {
  const p = t.page, ordner = H.tempOrdner();
  const projekt = async (name, bauen, arg) => {
    const text = await t.lw(bauen, arg), f = path.join(ordner, name + '.json');
    fs.writeFileSync(f, text);
    await H.dateiUebergeben(t, 'projekt.laden', f);
  };

  /* ---------- 1. Alles in einer Projektdatei (Kriterium 1: SEC-03..06, SEC-62) ---------- */
  const BOESE = [
    '<img src="x" onerror="window.__lwBoom=1"><p>Bild</p>',
    '<svg viewBox=\'0 0 10 10" onload="window.__lwBoom=1\' width="10" height="10"><path d="M1 1h8" onclick="window.__lwBoom=1"/><a href="javascript:window.__lwBoom=1"><text>x</text></a><foreignObject><img src=x onerror="window.__lwBoom=1"></foreignObject></svg>',
    '<style>body,#lw-dialoge,.lw-app{display:none !important}</style><div style="position:fixed;inset:0;z-index:2147483647;background:#fff">Decke</div>',
    '<div id="lw-dialoge" class="lw-dialog lw-app">falscher Behälter</div><math><mi><style><img src=x onerror="window.__lwBoom=1"></style></mi></math>'
  ];
  await projekt('alles', async ([h, boese]) => {
    const r = LW.lpImport.liesSync(h, 'x.html');
    r.doc.seiten[0].bausteine = boese.map((x, i) => ({ id: 'lg' + i, art: 'html_legacy', props: { html: x } }));
    const d = await LW.lernpfad.ausStudio(r.doc, r.assets, 'S1-Alles', { css: r.css });
    d.seiten[0].id = 'lw-dialoge';
    const rb = d.seiten[0].rahmen[0].bloecke;
    rb[0].id = 'lw-dialoge'; rb[1].id = '__proto__'; rb[2].id = 'x"]y';
    d.seiten[1].rahmen[0].bloecke.push({ id: 'constructor', typ: 'absatz', vorlage: 'standard', html: 'Text <span data-a"b="1" data-onclick="window.__lwBoom=1">x</span>' });
    return JSON.stringify({ format: 'lernwerkzeug', v: d.v || 2, doc: d, medien: {} });
  }, [dossier, BOESE]);
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.titel === 'S1-Alles' && document.querySelectorAll('#lw-seiten [data-art="html_legacy"]').length >= 4, null, 30000);
  await t.lw(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))));
  const al = await t.lw(() => {
    const d = LW.zustand.doc, ids = [], legacy = [], text = [];
    d.seiten.forEach(s => { ids.push(s.id); s.rahmen.forEach(r => { ids.push(r.id); (r.bloecke || []).forEach(b => { ids.push(b.id); if (b.art === 'html_legacy') legacy.push(b.props.html); if (b.typ === 'absatz') text.push(b.html); }); }); });
    const dom = [...document.querySelectorAll('#lw-seiten [data-art="html_legacy"] *')];
    return {
      boom: window.__lwBoom, dialoge: document.querySelectorAll('#lw-dialoge').length, ungueltig: ids.filter(i => !LW.idGueltig(i)),
      legacyGefaehrlich: legacy.filter(x => { const t = document.createElement('template'); t.innerHTML = x;   // Attribute und Elemente zählen, nicht Text in Werten
        return [...t.content.querySelectorAll('*')].some(e => ['script', 'style', 'math', 'foreignobject'].includes(e.localName.toLowerCase()) || e.id === 'lw-dialoge'
          || [...e.attributes].some(a => /^on/i.test(a.name) || /javascript:/i.test(a.value) || (a.name === 'style' && /position\s*:\s*fixed/i.test(a.value)))); }),
      textGefaehrlich: text.filter(x => /data-a"|data-onclick|data-a&quot;/.test(x)), textDa: text.some(x => /Text/.test(x)),
      domGefaehrlich: dom.filter(e => [...e.attributes].some(a => /^on/i.test(a.name) || /javascript:/i.test(a.value)) || e.localName === 'math' || e.localName === 'foreignObject' || (e.getAttribute('style') || '').includes('fixed')).map(e => e.localName),
      bodyAnzeige: getComputedStyle(document.body).display
    };
  });
  t.pruefe('Kriterium 1: präparierte Projektdatei öffnet, keine JS-Ausführung (window.__lwBoom bleibt leer)', al.boom === undefined, al);
  t.pruefe('Kriterium 1: genau ein #lw-dialoge, das Werkzeug bleibt sichtbar', al.dialoge === 1 && al.bodyAnzeige !== 'none', al);
  t.pruefe('Kriterium 1 (SEC-06): alle Kennungen nach dem Laden gültig (keine «lw-», kein «__proto__», kein «"]»)', al.ungueltig.length === 0, al.ungueltig);
  t.pruefe('Kriterium 1 (SEC-03): gespeicherte html_legacy-Bausteine ohne Ereignisse, Skript, <style>, MathML, foreignObject, position:fixed', al.legacyGefaehrlich.length === 0, al.legacyGefaehrlich);
  t.pruefe('Kriterium 1 (SEC-05): Text ohne ungültiges oder fremdes data-Attribut, der Text selbst bleibt', al.textGefaehrlich.length === 0 && al.textDa, al);
  t.pruefe('Kriterium 1 (SEC-03): gezeichnete Bausteine ohne Ereignis-Attribute, javascript:, MathML, foreignObject und position:fixed', al.domGefaehrlich.length === 0, al.domGefaehrlich);
  await t.lw(() => LW.fuehreAus('zaehlen.zeigen'));
  await t.warte(() => document.querySelector('#lw-dialoge [role=dialog]'));
  const verdeckt = await t.lw(() => { const dlg = document.querySelector('#lw-dialoge [role=dialog]'), r = dlg.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return !(e && dlg.contains(e)); });
  t.pruefe('Kriterium 1: ein geöffneter Dialog ist nicht verdeckt', verdeckt === false);
  await p.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('#lw-dialoge [role=dialog]'));

  /* ---------- 2. Echter Inhalt eines starren Bausteins bleibt ---------- */
  const GUT = '<div class="aufgabe"><table class="tab"><tr><th colspan="2">Kopf</th></tr><tr><td>Zelle</td><td><input type="checkbox" data-feld-id="f_1"></td></tr></table>'
    + '<textarea data-feld-id="f_2" rows="3"></textarea><p>Siehe <a class="pl" data-seite="p_p2">2</a>.</p>'
    + '<svg viewBox="0 0 100 50" width="100" height="50"><rect x="1" y="1" width="98" height="48" fill="#eee" stroke="#333"/><text x="10" y="30" font-family="Century Gothic">Schaubild</text></svg>'
    + '<img data-asset="fehlt.png" alt="Bild"><span style="color:#c00;font-weight:bold">rot</span></div>';
  const gut = await t.lw(async ([h, gut]) => {
    const r = LW.lpImport.liesSync(h, 'x.html');
    r.doc.seiten[0].bausteine = [{ id: 'gut', art: 'html_legacy', props: { html: gut } }];
    const gespeichert = LW.lpZeichner.legacyHtml(gut);
    const d = await LW.lernpfad.ausStudio(r.doc, r.assets, 'S1-Gut', { css: r.css });
    await LW.ablage.speichern(d); await LW.oeffne(d.id);
    await new Promise(f => { const w = () => document.querySelector('#lw-seiten [data-art="html_legacy"] table') ? f() : setTimeout(w, 50); w(); });
    const b = document.querySelector('#lw-seiten [data-art="html_legacy"]');
    const normal = document.createElement('template'); normal.innerHTML = gut;   // gleiche Schreibweise wie nach dem Lesen (tbody, Endtags)
    return { gleich: gespeichert === normal.innerHTML, gespeichert, td: b.querySelectorAll('td').length, th: b.querySelector('th') && b.querySelector('th').getAttribute('colspan'),
      feld: b.querySelectorAll('[data-feld]').length, link: (b.querySelector('a.pl') || {}).getAttribute ? b.querySelector('a.pl').getAttribute('href') : null,
      rect: b.querySelectorAll('svg rect').length, schaubild: (b.querySelector('svg text') || {}).textContent, stil: (b.querySelector('span[style]') || { getAttribute: () => '' }).getAttribute('style'), klasse: !!b.querySelector('div.aufgabe table.tab') };
  }, [dossier, GUT]);
  t.pruefe('html_legacy: ein normaler Baustein bleibt im Modell gleich (bis auf die Schreibweise des HTML-Lesers)', gut.gleich, gut.gespeichert);
  t.pruefe('html_legacy: Tabelle, Klassen, Ausfüllfelder, Seitenverweis, Schaubild und Stil werden gezeichnet', gut.td === 2 && gut.th === '2' && gut.feld === 2 && gut.link === '#p_p2' && gut.rect === 1 && gut.schaubild === 'Schaubild' && /color/.test(gut.stil) && gut.klasse, gut);

  /* Symbol im Band: wird weiter als Inline-SVG gezeichnet (jetzt auch beim Zeichnen durch LW.svgBereinigeKnoten) */
  const sym = await t.lw(async () => {
    const h = '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><title>T</title></head><body><section class="page" id="p1"><div class="thumbs"></div>'
      + '<div class="band a"><span class="bico"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3z"/><circle cx="12" cy="12" r="4"/></svg></span><span class="tag">A1</span><span class="ti">Titel</span></div><div class="faden2"></div></section></body></html>';
    await LW.lernpfad.uebernimm(h, 'sym.html');
    await new Promise(f => { const w = () => document.querySelector('#lw-seiten svg[data-symbol]') ? f() : setTimeout(w, 50); w(); });
    const svg = document.querySelector('#lw-seiten svg[data-symbol]');
    return { path: svg.querySelectorAll('path').length, circle: svg.querySelectorAll('circle').length, viewBox: svg.getAttribute('viewBox'), stroke: svg.getAttribute('stroke') };
  });
  t.pruefe('Lernpfad-Symbol: wird nach Import und Bereinigung als SVG mit seinen Formen gezeichnet', sym.path === 1 && sym.circle === 1 && sym.viewBox === '0 0 24 24' && sym.stroke === 'currentColor', sym);

  /* ---------- 3. LW.svgBereinige ---------- */
  const sv = await t.lw(() => {
    const B = (x, o) => LW.svgBereinige(x, o);
    const kopf = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">';
    const roh = kopf + '<script>window.__lwBoom=1</script><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject><a href="https://example.org"><rect width="1" height="1"/></a>'
      + '<rect id="lw-dialoge" width="2" height="2" onclick="window.__lwBoom=1" fill="url(https://example.org/x)" style="fill:red"/><use href="https://example.org/s.svg#a"/><use xlink:href="#ok"/>'
      + '<image href="https://example.org/b.png"/><image href="data:image/png;base64,iVBORw0KGgo="/><animate attributeName="href" to="javascript:alert(1)"/><set attributeName="onclick" to="x"/>'
      + '<style>@import url(https://example.org/a.css); rect{fill:red}</style><style>rect{fill:blue}</style><path d="M0 0" data-x="1" aria-label="P"/></svg>';
    const a = B(roh), b = B(roh, { stil: true });
    return { a, b, kaputt: B('<svg><rect></svg>'), html: B('<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>'), leer: B('') };
  });
  const svA = sv.a || '';
  t.pruefe('LW.svgBereinige: Skript, foreignObject, a, animate/set und Ereignisse fallen weg', !/<script|foreignObject|<a[ >]|<animate|<set|onclick/i.test(svA), svA);
  t.pruefe('LW.svgBereinige: fremde Adressen (use, image, url() in fill) fallen weg; #… und data:image bleiben', !/example\.org/.test(svA) && /xlink:href="#ok"/.test(svA) && /data:image\/png/.test(svA) && /style="fill:red"/.test(svA), svA);
  t.pruefe('LW.svgBereinige: keine «lw-»-Kennung, data-* und aria-* bleiben, Form (path) bleibt', !/lw-dialoge/.test(svA) && /data-x="1"/.test(svA) && /aria-label="P"/.test(svA) && /<path/.test(svA), svA);
  t.pruefe('LW.svgBereinige: <style> nur mit {stil:true}, und auch dann nicht mit @import', !/<style/.test(svA) && /rect\{fill:blue\}/.test(sv.b || '') && !/@import/.test(sv.b || ''), sv.b);
  t.pruefe('LW.svgBereinige: kein gültiges SVG -> null', sv.kaputt === null && sv.html === null && sv.leer === null, sv);

  /* ---------- 4. Vorlesen: Netzstimmen nie als Vorgabe (SEC-10) ---------- */
  const neuDok = async titel => { await t.lw(x => LW.neu(x, 'dokument'), titel); await t.warte(x => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === x && document.querySelector('#lw-seiten [contenteditable="true"]'), titel, 30000); };
  await neuDok('S1-Vorlesen');
  await t.lw(() => LW.aendern('Text', d => { Object.values(d.stories)[0].bloecke = [LW.neuerBlock('standard', 'Dies ist ein Vorlesetext.')]; }));
  await t.warte(() => document.body.innerText.includes('Vorlesetext'));
  const stimmeSetzen = async stimmen => t.lw(stimmen => {
    window.SpeechSynthesisUtterance = function (x) { this.text = x; };
    const fake = { speaking: false, paused: false, pending: false, gesprochen: [], speak(u) { this.gesprochen.push({ text: u.text, stimme: u.voice && u.voice.name, lokal: u.voice && u.voice.localService }); this.speaking = true; }, cancel() { this.speaking = false; }, pause() {}, resume() {}, getVoices() { return stimmen; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  }, stimmen);
  /* nur Netzstimmen */
  await stimmeSetzen([{ name: 'Netz-CH', lang: 'de-CH', localService: false, voiceURI: 'net1', default: true }, { name: 'Netz-DE', lang: 'de-DE', localService: false, voiceURI: 'net2', default: false }]);
  await t.lw(() => LW.fuehreAus('vorlesen.zeigen'));
  await t.warte(() => LW.vorlesen.zustand() && document.querySelector('#lw-vl-stimme'), null, 15000);
  await t.warte(() => LW.vorlesen.zustand().zustand === 'pause', null, 15000);
  const nurNetz = await t.lw(() => { const w = document.querySelector('#lw-vl-stimme'), h = [...document.querySelectorAll('.lw-vorlesen .lw-vl-klein')].filter(x => !x.hidden).map(x => x.textContent);
    return { gesprochen: window.speechSynthesis.gesprochen.length, z: LW.vorlesen.zustand(), wahl: w.value, optionen: [...w.options].map(o => o.textContent), hinweis: h }; });
  t.pruefe('SEC-10: nur Netzstimmen: es wird nichts gesprochen, keine Stimme ist still gewählt, ein Hinweis erklärt es', nurNetz.gesprochen === 0 && nurNetz.wahl === '' && nurNetz.hinweis.some(x => /Netz/.test(x)) && nurNetz.optionen.filter(o => /aus dem Netz/.test(o)).length === 2, nurNetz);
  await t.page.selectOption('#lw-vl-stimme', { label: 'Netz-DE (de-DE) · aus dem Netz' });
  await t.warte(() => window.speechSynthesis.gesprochen.length > 0, null, 15000);
  const gewaehlt = await t.lw(() => window.speechSynthesis.gesprochen[0]);
  t.pruefe('SEC-10: eine selbst gewählte Netzstimme spricht', gewaehlt.stimme === 'Netz-DE' && gewaehlt.lokal === false, gewaehlt);
  await t.lw(() => LW.fuehreAus('vorlesen.stopp'));
  /* Die gemerkte Wahl (Netz-DE) gibt es im nächsten Gerät nicht: Dann gilt wieder die Vorgabe. Stimme ohne Angabe localService = Stimme des Geräts. */
  await neuDok('S1-Vorlesen2');
  await t.lw(() => LW.aendern('Text', d => { Object.values(d.stories)[0].bloecke = [LW.neuerBlock('standard', 'Noch ein Vorlesetext.')]; }));
  await t.warte(() => document.body.innerText.includes('Noch ein Vorlesetext'));
  await stimmeSetzen([{ name: 'A-Netz', lang: 'de-CH', localService: false, voiceURI: 'net1', default: true }, { name: 'Z-Geraet', lang: 'de-CH', voiceURI: 'lok', default: false }]);
  await t.lw(() => LW.fuehreAus('vorlesen.zeigen'));
  await t.warte(() => window.speechSynthesis.gesprochen.length > 0, null, 15000);
  const ohneAngabe = await t.lw(() => window.speechSynthesis.gesprochen[0]);
  t.pruefe('SEC-10: Vorgabe ist die Stimme des Geräts, auch wenn die Netzstimme Vorgabe des Browsers und alphabetisch vorn ist', ohneAngabe.stimme === 'Z-Geraet', ohneAngabe);
  await t.lw(() => LW.fuehreAus('vorlesen.stopp'));

  /* ---------- 5. SEC-62: CSS.escape beim Springen ---------- */
  const sprung = await t.lw(() => { try { return String(LW.editor.zeige(LW.zustand.doc.seiten[0].id, 'x"]y')); } catch (e) { return 'WIRFT ' + e.name; } });
  t.pruefe('SEC-62: E.zeige mit «"]» in der Block-Kennung wirft nicht', !/^WIRFT/.test(sprung), sprung);

  /* ---------- 6. Korrekturrunde 1 (Review A, PR #30) ---------- */
  /* (1) Kennungen der Studio-Seiten eines Lernpfads («lw-dialoge» usw.) kommen nicht ins DOM (59-lp-zeichner.js, 59-lernpfad.js) */
  await projekt('studio-ids', async h => {
    const r = LW.lpImport.liesSync(h, 'x.html');
    r.doc.seiten[0].id = 'lw-dialoge'; r.doc.seiten[1].id = 'lw-toasts';
    const d = await LW.lernpfad.ausStudio(r.doc, r.assets, 'S1-StudioIds', { css: r.css });
    return JSON.stringify({ format: 'lernwerkzeug', v: d.v || 2, doc: d, medien: {} });
  }, dossier);
  await t.warte(() => LW.zustand.doc && LW.zustand.doc.titel === 'S1-StudioIds' && document.querySelectorAll('#lw-seiten .lw-rahmen[data-rolle="haupt"]').length >= 2, null, 30000);
  const sid = await t.lw(() => ({
    dialoge: document.querySelectorAll('[id="lw-dialoge"]').length, toasts: document.querySelectorAll('[id="lw-toasts"]').length,
    echt: !document.getElementById('lw-dialoge').closest('#lw-seiten') && !document.getElementById('lw-toasts').closest('#lw-seiten'),
    seitenLw: [...document.querySelectorAll('#lw-seiten [id]')].filter(e => /^lw-/i.test(e.id)).map(e => e.id)
  }));
  t.pruefe('Korrektur 1 (SEC-06): Studio-Seiten mit Kennung «lw-dialoge»/«lw-toasts»: kein Element in #lw-seiten trägt eine «lw-»-Kennung, das echte Element bleibt eindeutig', sid.dialoge === 1 && sid.toasts === 1 && sid.echt && sid.seitenLw.length === 0, sid);
  await t.lw(() => LW.fuehreAus('zaehlen.zeigen'));
  await t.warte(() => document.querySelector('#lw-dialoge [role=dialog]'));
  const verdeckt2 = await t.lw(() => { const dlg = document.querySelector('#lw-dialoge [role=dialog]'), r = dlg.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return !(e && dlg.contains(e)); });
  t.pruefe('Korrektur 1: ein Dialog liegt im echten #lw-dialoge und ist nicht verdeckt', verdeckt2 === false);
  await p.keyboard.press('Escape');
  await t.warte(() => !document.querySelector('#lw-dialoge [role=dialog]'));

  /* (2) Inline-SVG im Band (starrer Baustein) behält kein style mit position:fixed an der Wurzel (LW.svgBereinigeKnoten, 00-kern.js) */
  const fix = await t.lw(async () => {
    const h = '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><title>T</title></head><body><section class="page" id="p1"><div class="thumbs"></div>'
      + '<div class="band a"><span class="bico"><svg class="ic lw-dialog" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:99999"><rect width="9999" height="9999" fill="red" style="position: f\\69xed"/><path d="M3 3h18v18H3z"/></svg></span><span class="tag">A1</span><span class="ti">Titel</span></div><div class="faden2"></div></section></body></html>';
    let fehler = null;
    try { await LW.lernpfad.uebernimm(h, 'fix.html'); } catch (e) { fehler = String(e && e.message || e); }
    const t0 = Date.now();
    /* Mit style an der Wurzel nimmt der Import das Band als starren Baustein (html_legacy), nicht als Symbol: wie im Fall von A */
    await new Promise(f => { const w = () => document.querySelector('#lw-seiten .band svg') || Date.now() - t0 > 20000 ? f() : setTimeout(w, 50); w(); });
    const svg = document.querySelector('#lw-seiten .band svg');
    if (!svg) return { fehler: fehler || 'kein SVG im Band gezeichnet', titel: LW.zustand.doc && LW.zustand.doc.titel, dialog: (document.querySelector('#lw-dialoge [role=dialog]') || {}).innerText, svgs: [...document.querySelectorAll('#lw-seiten svg')].map(e => e.outerHTML.slice(0, 300)), band: (document.querySelector('#lw-seiten .band') || {}).outerHTML };
    const svgs = [...document.querySelectorAll('#lw-seiten svg, #lw-seiten svg *')];
    const r = svg.getBoundingClientRect();
    return { fixed: svgs.filter(e => getComputedStyle(e).position === 'fixed').length, stilFixed: svgs.filter(e => /fixed|\\69/i.test(e.getAttribute('style') || '')).length,
      lwKlasse: svgs.filter(e => /(^|\s)lw-/.test(e.getAttribute('class') || '')).length, b: Math.round(r.width), h: Math.round(r.height), inSeite: (() => { const q = svg.closest('.lw-seite').getBoundingClientRect(); return r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1; })(), path: svg.querySelectorAll('path').length };
  });
  t.pruefe('Korrektur 2 (SEC-04): Inline-SVG mit style «position:fixed» (auch maskiert) überdeckt das Fenster nicht, keine «lw-»-Klasse', fix.fixed === 0 && fix.stilFixed === 0 && fix.lwKlasse === 0 && fix.inSeite, fix);
  t.pruefe('Korrektur 2: das Symbol selbst wird weiter gezeichnet', fix.path === 1, fix);
  const svStil = await t.lw(() => ({ fix: LW.svgBereinige('<svg xmlns="http://www.w3.org/2000/svg" style="position:sticky;top:0"><rect style="fill:red"/></svg>'), ok: LW.svgBereinige('<svg xmlns="http://www.w3.org/2000/svg" style="overflow:visible"/>') }));
  t.pruefe('Korrektur 2: LW.svgBereinige entfernt style mit position:fixed/sticky, harmlose Stile bleiben', !/sticky/.test(svStil.fix || '') && /fill:red/.test(svStil.fix || '') && /overflow:visible/.test(svStil.ok || ''), svStil);

  /* ---------- 7. Korrekturrunde 2 (Review A, PR #30): Positivliste für position (static, relative, absolute) ---------- */
  const fix2 = await t.lw(async () => {
    const h = '<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><title>T2</title></head><body><section class="page" id="p1"><div class="thumbs"></div>'
      + '<div class="band a"><span class="bico"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="--p:fixed;position:var(--p);left:0;top:0;width:100vw;height:100vh;z-index:99999"><path d="M3 3h18v18H3z"/></svg></span><span class="tag">A1</span><span class="ti">Titel</span></div>'
      + '<p class="deckel" style="--q:fixed;position:var(--q);left:0;top:0;width:100vw;height:100vh;z-index:99999">Deckel</p><div class="faden2"></div></section></body></html>';
    try { await LW.lernpfad.uebernimm(h, 'fix2.html'); } catch (e) { /* unten geprüft */ }
    const t0 = Date.now();
    await new Promise(f => { const w = () => (LW.zustand.doc && LW.zustand.doc.titel !== 'S1-StudioIds' && document.querySelector('#lw-seiten .band svg')) || Date.now() - t0 > 20000 ? f() : setTimeout(w, 50); w(); });
    const alle = [...document.querySelectorAll('#lw-seiten *')];
    return { svg: !!document.querySelector('#lw-seiten .band svg'), fixed: alle.filter(e => getComputedStyle(e).position === 'fixed').map(e => e.localName + '.' + (e.getAttribute('class') || '')),
      varStil: alle.filter(e => /var\(--[pq]\)/.test(e.getAttribute('style') || '')).length };
  });
  t.pruefe('Korrektur 2b (SEC-04): «--p:fixed;position:var(--p)» an Inline-SVG und an einem starren Baustein: nichts ist fixed, kein solcher style bleibt', fix2.svg && fix2.fixed.length === 0 && fix2.varStil === 0, fix2);
  const svPos = await t.lw(() => {
    const B = (stil, o) => LW.svgBereinige('<svg xmlns="http://www.w3.org/2000/svg" style="' + stil + '"><rect/></svg>', o) || '';
    return { var: B('--p:fixed;position:var(--p)'), inherit: B('position:inherit'), gross: B('POSITION : Fixed !important'), esc: B('posit\\69on:sticky'),
      abs: B('position:absolute;left:0'), rel: B('position: relative'), bg: B('background-position:center'),
      stilEl: LW.svgBereinige('<svg xmlns="http://www.w3.org/2000/svg"><style>--p:x; rect{position:var(--p)}</style><rect/></svg>', { stil: true }) || '',
      stilOk: LW.svgBereinige('<svg xmlns="http://www.w3.org/2000/svg"><style>rect{fill:blue}</style><rect/></svg>', { stil: true }) || '' };
  });
  t.pruefe('Korrektur 2b: LW.svgBereinige entfernt style mit position var(), inherit, gross geschrieben, maskiert', ['var', 'inherit', 'gross', 'esc'].every(k => !/style=/.test(svPos[k])), svPos);
  t.pruefe('Korrektur 2b: position static/relative/absolute und background-position bleiben', /position:absolute/.test(svPos.abs) && /position: relative/.test(svPos.rel) && /background-position/.test(svPos.bg), svPos);
  t.pruefe('Korrektur 2b: <style> im SVG mit position:var() fällt weg, harmloses <style> bleibt', !/<style/.test(svPos.stilEl) && /fill:blue/.test(svPos.stilOk), svPos);

  t.pruefe('Am Ende: keine Nutzlast hat JS ausgeführt', (await t.lw(() => window.__lwBoom)) === undefined);
  fs.rmSync(ordner, { recursive: true, force: true });
}, 'S1 Ja/Nein-Kriterien (Projektdatei, html_legacy, SVG, Vorlesen)');

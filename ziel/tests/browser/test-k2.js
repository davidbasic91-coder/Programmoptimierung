/* test-k2.js (Paket K2): Projektdatei-Medien, Grössenprüfung und «Original 1:1» (htmldossier) als Projektdatei.
   Funde: SONST-Q03, BUG-05 (Medien-IDs in Muster, Story, Lernpfad), SONST-01 (Typen GIF, WebP, SVG), SONST-Q08 (Grösse beim Speichern),
   TEST-13 (htmldossier), SONST-Q21 / IDEE-Q03 (fehlende Medien ehrlich melden).
   Die 40-MB-Grenze wird nicht mit echten 40 MB geprüft: LW.projektGrenze ist eine Schnittstelle (klar, geschuetzt, in Bytes), der Test setzt sie klein.
   Aufruf (in ziel/tests): node browser/test-k2.js */
'use strict';
const H = require('../hilfen'), fs = require('fs'), path = require('path');

const SVG_ROH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="10" height="10" onload="alert(1)"><script>alert(2)</script><rect width="10" height="10" fill="red" onclick="alert(3)"/></svg>';
const DOSSIER = '<!DOCTYPE html><html><head><title>Probe-Dossier</title><script>window.boese=1</script></head><body><section class="page"><h1 onclick="x()">Hallo Original</h1><p>Zweiter Absatz MARKE-K2</p></section><section class="page"><p>Seite zwei</p></section></body></html>';

H.fuehreAus(async t => {
  const ordner = H.tempOrdner();
  const p = t.page;

  /* ---------- 1. Medien: Muster-Bild, Story-Bild, Lernpfad-SVG ---------- */
  await H.neuesDokumentUeberOberflaeche(t, 'K2 Medien');
  const alt = await t.lw(async svgRoh => {
    var cv = document.createElement('canvas'); cv.width = 8; cv.height = 8;
    async function png(farbe) { var g = cv.getContext('2d'); g.fillStyle = farbe; g.fillRect(0, 0, 8, 8); var b = await new Promise(r => cv.toBlob(r, 'image/png')); return LW.medien.speichere(await LW.medien.ausBlob(b, 'p.png'), LW.zustand.doc.id); }
    var mp = await png('#f00'), ms = await png('#0f0');
    var mv = await LW.medien.speichere({ typ: 'image/svg+xml', b64: btoa(svgRoh), bpx: 40, hpx: 40, name: 'sym.svg' }, LW.zustand.doc.id);
    LW.aendern('Medien', d => {
      d.muster = { mx: { id: 'mx', name: 'M', basis: 'standard', hintergrund: null, elemente: [{ id: 'rm1', typ: 'bild', platzhalter: false, rolle: null, bloecke: [], x: 10, y: 10, b: 20, h: 20, medienId: mp.id }] } };
      var st = Object.values(d.stories)[0]; st.bloecke.push(LW.neuerBildblock(ms, 60));
      d.lernpfad = { medien: { 'sym.svg': mv.id } };
    });
    return { muster: mp.id, story: ms.id, svg: mv.id };
  }, SVG_ROH);
  const roh = await t.lw(() => LW.medienIds(LW.zustand.doc));
  t.pruefe('medienIds kennt Muster-, Story- und Lernpfad-Bild', [alt.muster, alt.story, alt.svg].every(i => roh.includes(i)), { alt, roh });

  const dl = await H.download(t, 'projekt.speichern');
  const datei = path.join(ordner, 'medien.lernwerk.json'); fs.writeFileSync(datei, dl.bytes);
  const o = JSON.parse(dl.bytes.toString('utf8'));
  t.pruefe('Projektdatei enthält alle 3 Medien', [alt.muster, alt.story, alt.svg].every(i => o.medien && o.medien[i]), Object.keys(o.medien || {}));

  // Speicher komplett leeren, Seite neu laden, Datei laden
  await t.lw(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht === 'bibliothek');
  await H.dateiUebergeben(t, 'projekt.laden', datei);
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.titel === 'K2 Medien', null, 30000);
  const neu = await t.lw(async () => {
    var d = LW.zustand.doc, st = Object.values(d.stories)[0], bild = st.bloecke.filter(b => b.typ === 'bild')[0];
    var ref = { muster: d.muster && d.muster.mx.elemente[0].medienId, story: bild && bild.medienId, svg: d.lernpfad && d.lernpfad.medien['sym.svg'] };
    var geladen = {};
    for (var k of Object.keys(ref)) { try { var m = await LW.medien.hole(ref[k]); geladen[k] = { typ: m.typ, text: m.typ === 'image/svg+xml' ? new TextDecoder().decode(m.bytes()) : '' }; } catch (e) { geladen[k] = null; } }
    return { ref, geladen };
  });
  for (const k of ['muster', 'story', 'svg']) {
    const was = { muster: 'Muster-Bild (PNG)', story: 'Story-Bild', svg: 'Lernpfad-SVG' }[k];
    (k === 'story' ? t.pruefe : t.bekannt.bind(t, 'SONST-Q03'))('Nach Leeren und Laden: ' + was + ' sichtbar (Medium da)', !!neu.geladen[k], neu);
    (k === 'story' ? t.pruefe : t.bekannt.bind(t, 'BUG-05'))('Nach Leeren und Laden: ' + was + ' unter neuer Kennung', !!neu.ref[k] && neu.ref[k] !== alt[k], { alt: alt[k], neu: neu.ref[k] });
  }
  t.bekannt('SONST-01', 'SVG bleibt SVG und ist bereinigt (kein Skript, kein onload/onclick)', !!neu.geladen.svg && neu.geladen.svg.typ === 'image/svg+xml' && /<svg/.test(neu.geladen.svg.text) && !/script|onload|onclick|alert/i.test(neu.geladen.svg.text), neu.geladen.svg);
  t.bekannt('SONST-01', 'SVG behält Inhalt und Namensraum', !!neu.geladen.svg && /<rect/.test(neu.geladen.svg.text) && /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(neu.geladen.svg.text), neu.geladen.svg);

  /* ---------- 2. Typfilter: GIF, WebP, SVG beim Einlesen; Unbekanntes bleibt draussen ---------- */
  const tf = await t.lw(svgRoh => {
    var gif = 'R0lGODlhAQABAAAAACw=', web = 'UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';
    var d = JSON.parse(JSON.stringify(LW.zustand.doc));
    var f = { format: 'lernwerkzeug', v: 2, doc: d, medien: {
      g: { typ: 'image/gif', b64: gif, bpx: 1, hpx: 1, name: 'g.gif' }, w: { typ: 'image/webp', b64: web, bpx: 1, hpx: 1, name: 'w.webp' },
      s: { typ: 'image/svg+xml', b64: btoa(svgRoh), bpx: 1, hpx: 1, name: 's.svg' }, x: { typ: 'image/bmp', b64: gif, bpx: 1, hpx: 1, name: 'x.bmp' },
      h: { typ: 'text/html', b64: btoa('<b>x</b>'), bpx: 1, hpx: 1, name: 'h.html' } } };
    var r = LW.projektPruefen(JSON.stringify(f)), m = r._medien || {};
    return { schluessel: Object.keys(m).sort(), svg: m.s ? atob(m.s.b64) : null };
  }, SVG_ROH);
  t.bekannt('SONST-01', 'Typfilter: GIF, WebP und SVG kommen durch', ['g', 'w', 's'].every(k => tf.schluessel.includes(k)), tf);
  t.pruefe('Typfilter: BMP und HTML bleiben draussen', !tf.schluessel.includes('x') && !tf.schluessel.includes('h'), tf);
  t.bekannt('SONST-01', 'Typfilter: SVG beim Einlesen bereinigt', tf.svg != null && !/script|onload|onclick/i.test(tf.svg), tf.svg);
  // SVG, das sich nicht bereinigen lässt (kein SVG): wird nicht übernommen
  const kaputt = await t.lw(() => {
    var d = JSON.parse(JSON.stringify(LW.zustand.doc));
    var r = LW.projektPruefen(JSON.stringify({ format: 'lernwerkzeug', v: 2, doc: d, medien: { k: { typ: 'image/svg+xml', b64: btoa('<html><body>kein svg</body></html>'), bpx: 1, hpx: 1, name: 'k.svg' } } }));
    return Object.keys(r._medien || {});
  });
  t.pruefe('Typfilter: «SVG» ohne svg-Wurzel wird nicht übernommen', kaputt.length === 0, kaputt);

  /* ---------- 3. Fehlende Medien ehrlich zählen (SONST-Q21, IDEE-Q03) ---------- */
  const fehl = await t.lw(async () => {
    var d = LW.zustand.doc, st = Object.values(d.stories)[0];
    st.bloecke.push({ id: LW.neueId('b'), typ: 'bild', medienId: 'm-gibt-es-nicht', alt: '', dekorativ: true, b: 40, v: 0.5 });
    var liste = [], medien = await LW.medien.alleVon(d, liste);
    return { liste, anzahl: Object.keys(medien).length };
  });
  t.bekannt('SONST-Q21', 'alleVon meldet das fehlende Medium', Array.isArray(fehl.liste) && fehl.liste.length === 1 && fehl.liste[0] === 'm-gibt-es-nicht', fehl);
  t.bekannt('SONST-Q21', 'alleVon liefert die vorhandenen Medien weiter', fehl.anzahl === 3, fehl);
  await H.download(t, 'projekt.speichern');
  await t.warte(() => /1 Bild fehlt|1 Medium fehlt|fehlt in der Ablage|fehlen/.test(document.body.innerText), null, 8000).catch(() => {});
  t.bekannt('SONST-Q21', 'Speichern meldet fehlende Medien in der Oberfläche', /(1 (Bild|Medium)|Ein (Bild|Medium)) (fehlt|konnte)|fehlen/.test(await p.locator('body').innerText()), 'Text im Seitentext nicht gefunden');

  /* ---------- 4. Grösse beim Speichern (SONST-Q08) ---------- */
  const g0 = await t.lw(() => LW.projektGrenze ? { klar: LW.projektGrenze.klar, geschuetzt: LW.projektGrenze.geschuetzt } : null);
  t.bekannt('SONST-Q08', 'Grenzen als Schnittstelle da: 40 MB und 54 MB', !!g0 && g0.klar === 40 * 1048576 && g0.geschuetzt === 54 * 1048576, g0);
  if (g0) {
    await t.lw(() => { LW.projektGrenze.klar = 2000; });
    await t.lw(() => { window.__dl = 0; var alt = LW.herunterladen; window.__dlAlt = alt; LW.herunterladen = function () { window.__dl++; return Promise.resolve(true); }; LW.fuehreAus('projekt.speichern'); });
    await t.warte(() => document.querySelector('[role=dialog]'), null, 20000);
    const dlgText = await p.locator('[role=dialog]').innerText();
    t.pruefe('Zu gross: Warnung nennt Grösse und Lesegrenze', /MB/.test(dlgText) && /(zu gross|grösser|nicht (mehr )?(öffnen|lesen))/i.test(dlgText), dlgText);
    t.pruefe('Zu gross: vor der Antwort wurde nichts gespeichert', (await t.lw(() => window.__dl)) === 0);
    await p.getByRole('button', { name: 'Abbrechen' }).click();
    await t.warte(() => !document.querySelector('[role=dialog]'));
    t.pruefe('Zu gross, Abbrechen: keine Datei', (await t.lw(() => window.__dl)) === 0);
    await t.lw(() => { LW.fuehreAus('projekt.speichern'); });
    await t.warte(() => document.querySelector('[role=dialog]'), null, 20000);
    await p.getByRole('button', { name: /Trotzdem speichern/ }).click();
    await t.warte(() => window.__dl === 1, null, 20000);
    t.pruefe('Zu gross, «Trotzdem speichern»: Datei wird geschrieben', (await t.lw(() => window.__dl)) === 1);
    // Unter der Grenze: keine Rückfrage
    await t.lw(() => { LW.projektGrenze.klar = 40 * 1048576; window.__dl = 0; LW.fuehreAus('projekt.speichern'); });
    await t.warte(() => window.__dl === 1, null, 20000);
    t.pruefe('Unter der Grenze: gespeichert ohne Rückfrage', !(await t.lw(() => !!document.querySelector('[role=dialog]'))));
    // Dieselbe Grenze gilt beim Laden
    await t.lw(() => { LW.projektGrenze.klar = 2000; LW.herunterladen = window.__dlAlt; });
    await H.dateiUebergeben(t, 'projekt.laden', datei);
    await t.warte(() => /zu gross/.test(document.body.innerText), null, 20000).catch(() => {});
    t.pruefe('Laden nutzt dieselbe Grenze (Datei grösser: «zu gross»)', /zu gross/.test(await p.locator('body').innerText()));
    await t.lw(() => { LW.projektGrenze.klar = 40 * 1048576; });
  } else {
    t.bekannt('SONST-Q08', 'Speichern warnt bei Dateien über der Lesegrenze (Grenze nicht prüfbar: LW.projektGrenze fehlt)', false);
  }

  /* ---------- 5. Original 1:1 (htmldossier) als Projektdatei (TEST-13) ---------- */
  await t.lw(async h => { await LW.htmlDossier.ausText(h, 'probe.html'); }, DOSSIER);
  await t.warte(() => LW.htmlDossier.offen(), null, 20000);
  const dossierId = await t.lw(() => LW.htmlDossier.offen().id);
  // Eine ungespeicherte Änderung im Rahmen soll in die Datei kommen
  await t.warte(() => { var f = document.querySelector('.lw-hd-rahmen'); return f && f.contentDocument && f.contentDocument.body && /Hallo Original/.test(f.contentDocument.body.innerText); }, null, 20000);
  await t.lw(() => { var fd = document.querySelector('.lw-hd-rahmen').contentDocument; fd.querySelector('p').textContent = 'Zweiter Absatz GEAENDERT-K2'; fd.dispatchEvent(new Event('input', { bubbles: true })); });
  const dd = await H.download(t, 'projekt.speichern');
  const od = JSON.parse(dd.bytes.toString('utf8'));
  t.bekannt('TEST-13', 'htmldossier: Projektdatei enthält art, html und keine Seiten', od.doc && od.doc.art === 'htmldossier' && typeof od.doc.html === 'string' && Array.isArray(od.doc.seiten) && od.doc.seiten.length === 0, od.doc && Object.keys(od.doc));
  t.bekannt('TEST-13', 'htmldossier: ungespeicherte Änderung aus dem Rahmen ist in der Datei', od.doc && /GEAENDERT-K2/.test(od.doc.html || ''), od.doc && (od.doc.html || '').slice(0, 200));
  const dpfad = path.join(ordner, 'dossier.lernwerk.json'); fs.writeFileSync(dpfad, dd.bytes);
  await t.lw(() => LW.htmlDossier.schliessen(true));
  await H.dateiUebergeben(t, 'projekt.laden', dpfad);
  let offen = true; try { await t.warte(id => LW.htmlDossier.offen() && LW.htmlDossier.offen().id !== id, dossierId, 20000); } catch (e) { offen = false; }
  t.bekannt('TEST-13', 'htmldossier: Projektdatei lässt sich wieder öffnen', offen, await t.lw(() => document.body.innerText.slice(0, 300)));
  if (offen) {
    const r = await t.lw(() => { var d = LW.htmlDossier.offen(); return { art: d.art, seiten: d.seiten.length, seitenZahl: d.seitenZahl, html: d.html, titel: d.titel }; });
    t.pruefe('htmldossier geladen: Art, 2 Seiten, Text da', r.art === 'htmldossier' && r.seiten === 0 && r.seitenZahl === 2 && /GEAENDERT-K2/.test(r.html) && /Hallo Original/.test(r.html), r);
    t.pruefe('htmldossier geladen: im Rahmen sichtbar', await t.lw(() => /GEAENDERT-K2/.test(document.querySelector('.lw-hd-rahmen').contentDocument.body.innerText)));
    t.pruefe('htmldossier geladen: ohne Skript und Ereignis', !/<script|onclick/i.test(r.html), r.html.slice(0, 300));
    t.pruefe('htmldossier geladen: Inhaltsregel (CSP) steht drin', /Content-Security-Policy/.test(r.html));
  }
  // Fremde Datei: html wird immer bereinigt, auch wenn die Datei Skript enthält; fehlendes html ist ein Fehler
  const fremd = await t.lw(() => {
    var mit = { art: null, html: '', id: 'fremd' };
    try { mit = LW.projektPruefen(JSON.stringify({ format: 'lernwerkzeug', v: 2, doc: { v: 2, id: 'fremd', art: 'htmldossier', titel: 'F', html: '<html><body><section class="page"><img src=x onerror="evil()"><script>evil()</script><p>ok</p></section></body></html>', seiten: [] } })); } catch (e) { mit.fehler = e.message; }
    var fehler = null; try { LW.projektPruefen(JSON.stringify({ format: 'lernwerkzeug', v: 2, doc: { v: 2, id: 'fremd', art: 'htmldossier', titel: 'F', seiten: [] } })); } catch (e) { fehler = e.message; }
    return { art: mit.art, html: mit.html, id: mit.id, fehler, ladefehler: mit.fehler };
  });
  t.bekannt('TEST-13', 'Fremdes htmldossier: Skript und Ereignisse entfernt', fremd.art === 'htmldossier' && !/evil|onerror|<script/i.test(fremd.html) && /ok/.test(fremd.html), fremd.html);
  t.bekannt('TEST-13', 'Fremdes htmldossier: neue Kennung', fremd.id !== 'fremd', fremd.id);
  t.bekannt('TEST-13', 'htmldossier ohne html: klare Fehlermeldung', typeof fremd.fehler === 'string' && /Original|HTML|Dossier/.test(fremd.fehler), fremd.fehler);
  // Gewöhnliche Dokumente ohne Seiten bleiben ein Fehler
  const ohneSeiten = await t.lw(() => { try { LW.projektPruefen(JSON.stringify({ format: 'lernwerkzeug', v: 2, doc: { v: 2, art: 'dokument', titel: 'x', seiten: [] } })); return null; } catch (e) { return e.message; } });
  t.pruefe('Dokument ohne Seiten bleibt ein Fehler', /keine Seiten/.test(ohneSeiten || ''), ohneSeiten);

  fs.rmSync(ordner, { recursive: true, force: true });
}, 'K2 Projektdatei-Medien, Grösse, htmldossier');

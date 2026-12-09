// Abnahmeprüfung von A für Paket A1a (docs/SPEC-runde-2.md, «Paket A1a: Editor-Semantik für Vorlesehilfen»): die sechs Ja/Nein-Prüfkriterien am gebauten Programm.
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit kurzem Messwert, dazu die Zusatzzeile «A1a-JS: 0 pageerror über den ganzen Lauf» (geht ins Ergebnis ein).
// Exit 0 = alles ok, 1 = mindestens eines ROT (auch ein Kriterium, dessen Messung selbst scheiterte: Zeile «FEHLER …», zählt als ROT),
// 2 = Prüfung selbst gescheitert (Absturz, Browser startet nicht, Seite lädt nicht).
//
// Aufruf:  node pruef-a1a.js <Pfad zu index.html>      (Playwright: NODE_PATH=/opt/node-tools/node_modules; chromium.launch() ohne Optionen)
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei. Mit URL (http…) wird das Programm unter der Adresse geprüft.
//   Die Datei wird über einen eigenen kleinen HTTP-Server (Node) ausgeliefert, der Ordner daneben (lib/, schriften/) mit. Nichts wird installiert oder verändert.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen), LW_NUR=A1a-3 (nur diese Zeilen; Komma),
//   LW_VORHER=<Pfad zur index.html des Stands VOR dem Paket> (nur für A1a-6, siehe dort; ohne Angabe läuft nur die innere Gegenprobe, A1a-6 ist dann ROT).
//   Quelltext-Kriterien (Zeilenzahlen, «Datei unverändert») hat dieses Paket in der SPEC nicht; deshalb gibt es hier keinen Quellbaum-Zugriff.
//
// Alles wird über die Oberfläche hergestellt (neues Dokument über den Dialog, Klicks und Tasten) und am Modell/DOM (Namensraum LW) und am
// Barrierefreiheitsbaum (locator.ariaSnapshot()) gemessen. Auf Zustände wird gewartet (waitForFunction), nie mit fester Wartezeit; «Ruhe» des Seitenaufbaus
// wird in der Seite mit einem Zeitgeber gemessen (wie in pruef-f2.js). Jede Prüfung läuft in eigenem Browser-Kontext und in try/catch.
//
// Probe-Dokument (wie in der SPEC: «Dokument mit Überschriftsvorlage, einem Textfluss mit geteiltem Absatz»): neues Dokument (Textfluss an), Blöcke:
//   «Überschrift 1» (Marke A1A-UEBERSCHRIFT-1), «Überschrift 2», eine Vorlage «A1a Ebene 9» mit ebene 9 (Obergrenze 6), «Standard» (Marke A1A-STANDARD),
//   dann ein einziger langer Absatz «Standard» mit 2000 Wörtern, der mit A1A-ANFANG beginnt und mit A1A-ENDE endet und über mehrere Seiten läuft
//   (Klassen lw-geteilt auf der ersten, lw-fortsetzung auf den folgenden Seiten; gelesen 10d-fluss.js zeichneTeile).
//   Selektoren (gelesen und an der laufenden Seite belegt): Seiten #lw-seiten .lw-seite (data-seite), Rahmen .lw-rahmen (role="textbox" nur beschreibbar,
//   10-editor.js:109), Absätze p.lw-b[data-block][data-vorlage]. Die Vorschaubilder (data-mini) tragen auch .lw-seite, liegen aber ausserhalb von #lw-seiten.
//
// Die Kriterien (Nummern = Reihenfolge der sechs Kästchen in der SPEC) und wie jedes gemessen wird:
//  A1a-1  «Absatz der Vorlage Überschrift 1 hat role=heading und aria-level=1; Standard hat keine role=heading.»
//         Jeder Absatz im Editor (ohne Master): erwartet heading, wenn LW.vorlageWerte(doc, vorlage).ebene >= 1, mit aria-level = min(ebene, 6); sonst kein
//         role=heading. Grün = Ü1 hat heading/1, Standard hat keines, und es gibt keine Abweichung (Ü2 -> 2, Ebene 9 -> 6; Ziel 1 der SPEC).
//  A1a-2  «Text eines geteilten Absatzes im Barrierefreiheitsbaum genau einmal.»  locator('#lw-seiten').ariaSnapshot(): Vorkommen der Marken A1A-ANFANG und
//         A1A-ENDE je genau 1. Dazu: Ist jedes .lw-fortsetzung aria-hidden="true", darf kein fokussierbares Element darin liegen. Ist das nicht so, gilt die
//         «im PR begründete Alternative»: Das Kriterium ist grün, wenn der Text genau einmal vorkommt; die Begründung im PR prüft dieses Skript nicht.
//  A1a-3  «Tippen und Schreibmarke im geteilten Absatz (auch im Fortsetzungsteil) wie vorher, kein pageerror.»  (a) Klick in den ersten Teil (.lw-geteilt), Tippen
//         von «A1AT1»; (b) Klick (Maus, an berechneter Stelle) in den sichtbaren Teil der ersten .lw-fortsetzung auf Seite 2, Tippen von «A1AT2». Grün = die
//         Schreibmarke steht vor dem Tippen wirklich in der Fortsetzung, beide Marken stehen danach genau einmal im Absatz des Modells, die Schreibmarke
//         liegt danach weiter in einem beschreibbaren Rahmen in #lw-seiten, kein pageerror. Die Tests test-fluss*.js werden hier NICHT ausgeführt (siehe Grenzen).
//  A1a-4  «Jeder Rahmen mit role=textbox hat nicht leeren aria-label; jede .lw-seite hat role=group und aria-label mit Seiten- oder Folienzahl.»
//         Geprüft im Dokument (Wort «Seite», Muster «Seite <Zahl>») und in einer Präsentation mit 2 Folien (Wort «Folie», Muster «Folie <Zahl>»; Ziel 3 der SPEC).
//  A1a-5  «sprache '"><x' setzt kein ungültiges lang; sprache 'fr-CH' setzt lang="fr-CH".»  doc.sprache wird per LW.aendern gesetzt, danach zeichnet
//         LW.editor.zeichne() alles neu. Gemessen wird das eigene lang-Attribut an .lw-seite und .lw-rahmen in #lw-seiten (nicht das geerbte der Seite, denn
//         <html lang="de-CH"> gibt es schon heute).
//  A1a-6  «Layout unverändert: Rechtecke der ersten 3 Seiten und ihrer Absätze vor/nach höchstens 0,5 px.»  Siehe Annahme 3.
//
// ANNAHMEN (wo die SPEC mehrdeutig ist; nicht geraten, sondern so gelesen):
//  1. A1a-5, ungültiger Wert: «setzt kein ungültiges lang» allein wäre heute trivial grün (es gibt gar kein lang). Ziel 4 der SPEC sagt «sonst de-CH». Gelesen wird
//     deshalb: Bei ungültiger Sprache trägt jede Seite (eigenes lang an der Seite oder an allen ihren Textrahmen) lang="de-CH", kein Element in #lw-seiten
//     trägt ein lang, das nicht dem Muster ^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$ entspricht, und der Wert '"><x' hat kein Element <x> erzeugt. «An der Seite oder am
//     Rahmen» wird so gemessen: ein lang an der Seite genügt, sonst muss es an jedem Textrahmen der Seite stehen.
//  2. A1a-4: «mit Seiten- oder Folienzahl» = Muster /(Seite|Folie)\s*\d+/; in der Präsentation wird das Wort «Folie» verlangt, im Dokument «Seite» (Ziel 3). Der genaue
//     Wortlaut («Seite 2 von 5») ist nur Beispiel der SPEC und wird nicht verlangt. Beim aria-label der Textrahmen wird nur «nicht leer» verlangt (so das Kästchen).
//  3. A1a-6 braucht einen Vergleich «vor/nach». Dieses Skript sieht nur den Stand nach dem Bau. Deshalb zwei Teile: (a) innere Gegenprobe im selben Stand: Rechtecke
//     der ersten 3 Seiten und aller ihrer Rahmen und Absätze, einmal mit und einmal ohne die neuen Attribute (role/aria-level an Absätzen, aria-hidden an
//     Fortsetzungen, aria-label an Rahmen, role/aria-label/lang an Seiten; entfernt per Skript), Abweichung höchstens 0,5 px (fängt CSS, das an den Attributen
//     hängt), und Rahmen stehen dort, wo das Modell sie hinlegt (x, y, b, h in mm mal Seitenmassstab, höchstens 0,5 px); (b) nur mit LW_VORHER=<index.html des
//     Stands vor dem Paket>: dasselbe Probe-Dokument in beiden Ständen, alle Rechtecke (relativ zu #lw-seiten) höchstens 0,5 px auseinander. Ohne LW_VORHER läuft nur (a), und die Zeile ist ROT (nicht gemessen ist nicht bestanden)
//     und die Zeile sagt das. Wer das Kriterium vollständig abnehmen will, setzt LW_VORHER auf den Bau von main.
//  4. A1a-2, «fokussierbar»: a[href], button, input, select, textarea, [tabindex], [contenteditable="true"] innerhalb des aria-hidden-Elements.
//  5. Erwartung gegen den heutigen Stand (main): A1a-1, -2, -4, -5 ROT (Neues). A1a-3 und A1a-6 sind Wächter («bleibt wie vorher») und heute grün.
//
// Grenzen (nicht geprüft, bewusst):
//  - Die vorhandenen Tests test-fluss*.js (privat/test-fluss.js, test-fluss-start.js) laufen nicht in diesem Skript; das Kästchen A1a-3 verweist auf sie. Hier nur das Tippen
//    in beiden Teilen. Kein Test der Schreibmarke mit Pfeiltasten über die Seitengrenze, kein Enter in der Fortsetzung.
//  - Das tatsächliche Vorlesen (VoiceOver, NVDA) ist nicht geprüft (SPEC Abschnitt 8: «Verhalten von Vorlesehilfen nicht geprüft»), nur der Chromium-Barrierefreiheitsbaum.
//  - Ob eine Fortsetzung mit aria-hidden für Vorlesehilfen bedienbar bleibt, ist offen (SPEC), und wird hier nicht beurteilt.
//  - Master-Elemente, Layout-Elemente und Objektrahmen (nur lesend, aria-hidden schon heute) sind nicht Gegenstand. Nur Chromium, nicht WebKit (Mac-App).
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');
const H = require(path.join(ZIEL, 'tests', 'hilfen.js'));

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* ---------- Ziel: URL, Datei oder gebautes neu/index.html ---------- */
const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
function dienen(wurzel) {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const datei = path.join(wurzel, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!datei.startsWith(wurzel)) { res.writeHead(403); res.end(); return; }
      fs.readFile(datei, (e, b) => {
        if (e) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream' }); res.end(b);
      });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}
async function dateiDienen(arg) {   // -> { url, server, text }
  const f = path.resolve(arg);
  if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
  const istOrdner = fs.statSync(f).isDirectory(), wurzel = istOrdner ? f : path.dirname(f), name = istOrdner ? 'index.html' : path.basename(f);
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, server: s, text: 'Datei ' + path.join(wurzel, name) + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}
async function ziel() {
  const arg = process.argv[2], z = { urlVorher: null, schliessen: [] };
  if (arg && /^https?:\/\//.test(arg)) { z.url = arg; z.bau = 'URL ' + arg; }
  else if (arg) { const d = await dateiDienen(arg); z.url = d.url; z.bau = d.text; z.schliessen.push(d.server); }
  else { H.baue(); const s = await dienen(H.NEU); z.url = 'http://127.0.0.1:' + s.address().port + '/index.html'; z.schliessen.push(s);
    z.bau = 'neu/index.html (' + (process.env.LW_KEIN_BAU === '1' ? 'nicht neu gebaut' : 'frisch gebaut') + ')'; }
  if (process.env.LW_VORHER) {
    if (/^https?:\/\//.test(process.env.LW_VORHER)) z.urlVorher = process.env.LW_VORHER;
    else { const d = await dateiDienen(process.env.LW_VORHER); z.urlVorher = d.url; z.schliessen.push(d.server); z.bau += '; Vorher-Stand ' + d.text; }
  }
  z.close = () => z.schliessen.forEach(s => { try { s.close(); } catch (e) { /* schon zu */ } });
  return z;
}

/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfung) ---------- */
const JSFEHLER = [];   // alle pageerror über den ganzen Lauf (Zusatzzeile A1a-JS)
const BEKANNT_404 = /Failed to load resource: the server responded with a status of 404/;   // Schriften, Run-Book «nur zwei 404 für Schriften»
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [], konsole: [] };
  page.on('pageerror', e => { const m = String(e.stack || e.message).slice(0, 400); t.jsFehler.push(m); JSFEHLER.push(m); });
  page.on('console', m => { if (m.type() === 'error' && !BEKANNT_404.test(m.text())) t.konsole.push(m.text().slice(0, 400)); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 30000, polling: 50 });
  t.bereit = async () => { await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000); };
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  /* Ruhe: Seitenzahl, Zahl der Fortsetzungen und die Höhe der letzten Seite bleiben 3 Messungen im Abstand von 250 ms gleich (Zeitgeber in der Seite) */
  t.ruhe = () => page.evaluate(() => new Promise((ok, nein) => {
    var letzt = null, gleich = 0, n = 0;
    var id = setInterval(function () {
      var s = document.querySelectorAll('#lw-seiten .lw-seite'), sig = s.length + '|' + document.querySelectorAll('#lw-seiten .lw-fortsetzung').length + '|' + (s.length ? s[s.length - 1].getBoundingClientRect().height : 0);
      gleich = sig === letzt ? gleich + 1 : 0; letzt = sig; n++;
      if (gleich >= 3) { clearInterval(id); ok(sig); } else if (n > 120) { clearInterval(id); nein(new Error('Seitenaufbau kommt nicht zur Ruhe')); }
    }, 250);
  }));
  return t;
}

/* ---------- Probe-Dokument ---------- */
const WOERTER = 2000;
async function probe(t, titel, opt) {
  opt = opt || {};
  await H.neuesDokumentUeberOberflaeche(t, titel);
  const info = await t.lw(arg => {
    var res = {};
    LW.aendern('A1a Probe', function (d) {
      var st = Object.values(d.stories || {})[0];
      var finde = function (name) { return Object.keys(d.vorlagen).filter(function (k) { return d.vorlagen[k].name === name; })[0]; };
      var u1 = finde('Überschrift 1'), u2 = finde('Überschrift 2'), std = finde('Standard');
      res.u1 = u1; res.u2 = u2; res.std = std;
      if (!u1 || !u2 || !std) return;
      d.vorlagen.a1a9 = Object.assign({}, d.vorlagen[u1], { id: 'a1a9', name: 'A1a Ebene 9', ebene: 9, fest: false });
      var b = LW.neuerBlock;
      st.bloecke = [b(u1, 'A1A-UEBERSCHRIFT-1'), b(u2, 'A1A-UEBERSCHRIFT-2'), b('a1a9', 'A1A-EBENE-9'), b(std, 'A1A-STANDARD kurzer Absatz'),
        b(std, 'A1A-ANFANG ' + Array(arg.n).fill('Wort').join(' ') + ' A1A-ENDE')];
    });
    window.__a1aBlock = Object.values(LW.zustand.doc.stories || {})[0].bloecke.filter(function (x) { return x.html.indexOf('A1A-ANFANG') === 0; })[0].id;
    return res;
  }, { n: WOERTER });
  if (!info.u1 || !info.u2 || !info.std) throw new Error('Lage nicht hergestellt: Vorlagen «Überschrift 1», «Überschrift 2» oder «Standard» fehlen im neuen Dokument.');
  await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 3 && document.querySelector('#lw-seiten .lw-geteilt') && document.querySelector('#lw-seiten .lw-fortsetzung'), null, 60000)
    .catch(() => { throw new Error('Lage nicht hergestellt: kein geteilter Absatz über mindestens 3 Seiten (lw-geteilt / lw-fortsetzung).'); });
  await t.ruhe();
  return info;
}
const fehlerText = t => 'JS-/Konsolenfehler ' + (t.jsFehler.length + t.konsole.length);

/* ================= A1a-1 Überschriften ================= */
async function a1a_1(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-1 Überschriften');
    const m = await t.lw(() => {
      var doc = LW.zustand.doc, abw = [], n = 0;
      var ebene = function (id) { var w = LW.vorlageWerte ? LW.vorlageWerte(doc, id) : null, v = w || doc.vorlagen[id]; return v && +v.ebene > 0 ? +v.ebene : 0; };
      var ps = Array.prototype.filter.call(document.querySelectorAll('#lw-seiten p.lw-b[data-block][data-vorlage]'), p => !p.closest('.lw-master'));
      ps.forEach(function (p) {
        var e = ebene(p.getAttribute('data-vorlage')), rolle = p.getAttribute('role'), lv = p.getAttribute('aria-level');
        n++;
        if (e >= 1) { if (rolle !== 'heading' || lv !== String(Math.min(e, 6))) abw.push(p.getAttribute('data-vorlage') + ': role=' + rolle + ' aria-level=' + lv + ' (erwartet heading/' + Math.min(e, 6) + ')'); }
        else if (rolle === 'heading') abw.push(p.getAttribute('data-vorlage') + ': role=heading bei Ebene 0');
      });
      var holeP = function (marke) { var p = ps.filter(x => x.textContent.indexOf(marke) === 0)[0]; return p ? { rolle: p.getAttribute('role'), stufe: p.getAttribute('aria-level'), tag: p.tagName } : null; };
      return { n: n, abw: abw.filter((x, i, a) => a.indexOf(x) === i), u1: holeP('A1A-UEBERSCHRIFT-1'), u2: holeP('A1A-UEBERSCHRIFT-2'), u9: holeP('A1A-EBENE-9'), std: holeP('A1A-STANDARD') };
    });
    if (!m.u1 || !m.std) throw new Error('Lage nicht hergestellt: Probe-Absätze nicht gezeichnet.');
    const ok = m.u1.rolle === 'heading' && m.u1.stufe === '1' && m.std.rolle !== 'heading' && m.abw.length === 0 && t.jsFehler.length === 0;
    const f = o => o ? 'role=' + o.rolle + ' aria-level=' + o.stufe : 'fehlt';
    return { ok, text: 'Ü1: ' + f(m.u1) + ' (erwartet heading/1); Standard: ' + f(m.std) + ' (erwartet kein heading); Ü2: ' + f(m.u2) + '; Ebene 9: ' + f(m.u9) + ' (erwartet Stufe 6); Abweichungen von ' + m.n + ' Absätzen: ' + m.abw.length + '; ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-2 geteilter Absatz genau einmal im Barrierefreiheitsbaum ================= */
function zaehle(s, marke) { return s.split(marke).length - 1; }
async function a1a_2(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-2 Geteilter Absatz');
    const baum = await t.page.locator('#lw-seiten').ariaSnapshot();
    const anfang = zaehle(baum, 'A1A-ANFANG'), ende = zaehle(baum, 'A1A-ENDE');
    const fo = await t.lw(() => {
      var l = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-fortsetzung'));
      var fok = 'a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]';
      /* Auch geerbtes contenteditable zählt (Hinweis von B): Steht die Fortsetzung in einem editierbaren Rahmen, kann die Schreibmarke hinein. */
      var erreichbar = e => !!(e.querySelector(fok) || e.matches(fok) || e.isContentEditable);
      return { n: l.length, versteckt: l.filter(e => e.getAttribute('aria-hidden') === 'true').length, fokussierbar: l.filter(erreichbar).length,
        fokussierbarVersteckt: l.filter(e => e.getAttribute('aria-hidden') === 'true' && erreichbar(e)).length };
    });
    if (!fo.n) throw new Error('Lage nicht hergestellt: keine .lw-fortsetzung gezeichnet.');
    const alle = fo.versteckt === fo.n;
    const ok = anfang === 1 && ende === 1 && fo.fokussierbarVersteckt === 0 && t.jsFehler.length === 0;
    return { ok, text: 'im Barrierefreiheitsbaum: Marke Anfang ' + anfang + ' ×, Marke Ende ' + ende + ' × (erwartet je 1); Fortsetzungen ' + fo.n + ', davon aria-hidden=true ' + fo.versteckt +
      ', davon mit fokussierbarem Inhalt ' + fo.fokussierbarVersteckt + ' (erwartet 0; Fortsetzungen insgesamt mit fokussierbarem Inhalt ' + fo.fokussierbar + ')' + (alle ? '' : (fo.versteckt ? ' (nicht alle: Alternative, Begründung im PR nicht geprüft)' : ' (keine: Alternative, Begründung im PR nicht geprüft)')) + '; ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-3 Tippen im ersten und im Fortsetzungsteil ================= */
/* Der lange Absatz wird über seine Kennung gefunden (die Marke A1A-ANFANG steht am Anfang und wird beim Tippen am Anfang zerrissen) */
const ABSATZ_PRUEFE = (marke) => { var r = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock) r = b.html; }); return !!r && r.indexOf(marke) >= 0; };
async function a1a_3(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-3 Tippen');
    // (a) erster Teil
    await t.page.locator('#lw-seiten .lw-geteilt').first().click({ position: { x: 30, y: 8 } });
    await t.page.keyboard.type('A1AT1');
    await t.warte(ABSATZ_PRUEFE, 'A1AT1', 8000)
      .catch(() => { throw new Error('Tippen im ersten Teil des geteilten Absatzes kommt nicht im Modell an (A1AT1).'); });
    await t.ruhe();
    // (b) Fortsetzungsteil: Maus an die erste sichtbare Stelle der ersten Fortsetzung (Klick auf das geclippte Element selbst ginge ins Leere)
    await t.lw(() => { document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').scrollIntoView({ block: 'start', behavior: 'instant' }); var e = document.querySelector('#lw-seiten .lw-fortsetzung'); while (e && e.scrollHeight <= e.clientHeight) e = e.parentElement; if (e) e.scrollTop -= 200; });   // Rahmen höher als das Fenster: Oberkante mit Abstand unter die Kopfleiste
    await t.page.evaluate(() => new Promise(ok => { var l = null, n = 0, id = setInterval(function () { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect().top; n = r === l ? n + 1 : 0; l = r; if (n >= 3) { clearInterval(id); ok(); } }, 100); }));   // Bildlauf ruhig
    const pos = await t.lw(() => {
      var f = document.querySelector('#lw-seiten .lw-fortsetzung'); if (!f) return null;
      var rr = f.closest('.lw-rahmen').getBoundingClientRect();
      return { x: rr.left + 40, y: rr.top + 12, rahmen: JSON.stringify([rr.left, rr.top, rr.width, rr.height].map(Math.round)), vp: innerHeight };
    });
    if (!pos) throw new Error('Lage nicht hergestellt: keine Fortsetzung.');
    await t.page.mouse.click(pos.x, pos.y);
    const stand = await t.lw(() => {
      var s = getSelection(), n = s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n);
      return { inFortsetzung: !!(e && e.closest && e.closest('.lw-fortsetzung')), inGeteilt: !!(e && e.closest && e.closest('.lw-geteilt')), inSeiten: !!(e && e.closest && e.closest('#lw-seiten')) };
    });
    if (!stand.inFortsetzung) throw new Error('Lage nicht hergestellt: die Schreibmarke steht nach dem Klick nicht in der Fortsetzung (Klick ' + pos.x.toFixed(0) + '/' + pos.y.toFixed(0) + ' in Rahmen ' + pos.rahmen + ', Fenster ' + pos.vp + ': ' + JSON.stringify(stand) + ').');
    await t.page.keyboard.type('A1AT2');
    await t.warte(ABSATZ_PRUEFE, 'A1AT2', 8000)
      .catch(() => { throw new Error('Tippen in der Fortsetzung kommt nicht im Modell an (A1AT2).'); });
    await t.ruhe();
    const m = await t.lw(() => {
      var r = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock) r = b.html; });
      var s = getSelection(), n = s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n), rahmen = e && e.closest && e.closest('#lw-seiten .lw-rahmen');
      return { t1: r.split('A1AT1').length - 1, t2: r.split('A1AT2').length - 1, schreibmarke: !!rahmen && rahmen.getAttribute('contenteditable') === 'true', ende: r.indexOf('A1A-ENDE') > 0 && r.length > 9000, ph: e && e.closest && e.closest('[aria-hidden="true"]') ? 'in aria-hidden' : 'nicht in aria-hidden' };
    });
    const ok = m.t1 === 1 && m.t2 === 1 && m.schreibmarke && m.ende && t.jsFehler.length === 0;
    return { ok, text: 'erster Teil: «A1AT1» ' + m.t1 + ' × im Modell; Fortsetzung (Schreibmarke dort vor dem Tippen: ja): «A1AT2» ' + m.t2 + ' × im Modell (erwartet je 1); Schreibmarke danach in beschreibbarem Rahmen: ' + (m.schreibmarke ? 'ja' : 'NEIN') + ' (' + m.ph + '); ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-4 Namen und Rollen ================= */
const NAMEN = (wort) => {
  var tb = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten [role="textbox"]'));
  var seiten = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-seite'));
  var re = new RegExp('(' + wort + ')\\s*\\d+');
  var ohneName = tb.filter(e => !(e.getAttribute('aria-label') || '').trim());
  var seiteFalsch = seiten.filter(e => e.getAttribute('role') !== 'group' || !re.test(e.getAttribute('aria-label') || ''));
  return { textboxen: tb.length, ohneName: ohneName.length, seiten: seiten.length, seiteFalsch: seiteFalsch.length,
    beispielSeite: seiten[0] ? (seiten[0].getAttribute('role') + ' / ' + seiten[0].getAttribute('aria-label')) : '-', beispielRahmen: tb[0] ? tb[0].getAttribute('aria-label') : '-' };
};
async function a1a_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-4 Namen');
    const d = await t.lw(NAMEN_SRC => new Function('return (' + NAMEN_SRC + ')')()('Seite'), NAMEN.toString());
    if (!d.textboxen || !d.seiten) throw new Error('Lage nicht hergestellt: keine Textrahmen/Seiten im Dokument.');
    // Präsentation mit 2 Folien (Dialog «Neues Dokument» legt nur Dokumente an; LW.neu ist der Weg der Bibliothek, gelesen 16-rahmen.js:300)
    await t.lw(() => LW.neu('A1a-4 Folien', 'praesentation'));
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'praesentation' && document.querySelector('#lw-seiten .lw-seite'), null, 30000)
      .catch(() => { throw new Error('Lage nicht hergestellt: Präsentation lässt sich nicht anlegen.'); });
    await t.lw(() => { LW.aendern('Folie', d => { d.seiten.push(LW.neueSeite(d, 'titel-inhalt')); }); });
    await t.warte(() => document.querySelectorAll('#lw-seiten .lw-seite').length >= 2, null, 20000);
    await t.ruhe();
    const p = await t.lw(NAMEN_SRC => new Function('return (' + NAMEN_SRC + ')')()('Folie'), NAMEN.toString());
    const ok = d.ohneName === 0 && d.seiteFalsch === 0 && p.textboxen > 0 && p.ohneName === 0 && p.seiteFalsch === 0 && t.jsFehler.length === 0;
    return { ok, text: 'Dokument: ' + d.textboxen + ' Textrahmen, davon ohne aria-label ' + d.ohneName + '; ' + d.seiten + ' Seiten, davon ohne role=group und «Seite <Zahl>» ' + d.seiteFalsch + ' (erste Seite: ' + d.beispielSeite + '); Präsentation: ' +
      p.textboxen + ' Textrahmen ohne Namen ' + p.ohneName + ', ' + p.seiten + ' Folien ohne role=group und «Folie <Zahl>» ' + p.seiteFalsch + ' (erste Folie: ' + p.beispielSeite + '); ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-5 Sprache ================= */
const LANG_RE = '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$';
const LANG_LESEN = (muster) => {
  var re = new RegExp(muster), seiten = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-seite')), eigen = [], ungueltig = [], fehlt = 0;
  seiten.forEach(function (s) {
    var rahmen = Array.prototype.filter.call(s.querySelectorAll('.lw-rahmen'), r => r.getAttribute('role') === 'textbox');
    var sl = s.getAttribute('lang');
    var rl = rahmen.map(r => r.getAttribute('lang'));
    if (sl) eigen.push(sl); else if (rahmen.length && rl.every(Boolean) && rl.every(x => x === rl[0])) eigen.push(rl[0]); else { fehlt++; }
  });
  Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten [lang]'), e => { if (!re.test(e.getAttribute('lang'))) ungueltig.push(e.getAttribute('lang')); });
  return { seiten: seiten.length, werte: eigen.filter((x, i, a) => a.indexOf(x) === i), fehlt: fehlt, ungueltig: ungueltig.slice(0, 3), fremdesElement: !!document.querySelector('x') };
};
async function a1a_5(browser, z) {
  const lesen = (t) => t.lw(a => new Function('return (' + a.src + ')')()(a.re), { src: LANG_LESEN.toString(), re: LANG_RE });
  const t1 = await oeffne(browser, z.url);
  let ungueltig, fr;
  try {
    await probe(t1, 'A1a-5 ungültig');
    await t1.lw(w => { LW.aendern('Sprache', d => { d.sprache = w; }); LW.editor.zeichne(); }, '"><x');
    await t1.warte(() => LW.zustand.doc.sprache === '"><x' && document.querySelectorAll('#lw-seiten .lw-seite').length >= 3, null, 30000); await t1.ruhe();
    ungueltig = await lesen(t1);
    if (t1.jsFehler.length) throw new Error('pageerror bei ungültiger Sprache: ' + t1.jsFehler[0].slice(0, 120));
  } finally { await t1.ctx.close(); }
  const t2 = await oeffne(browser, z.url);
  try {
    await probe(t2, 'A1a-5 fr-CH');
    await t2.lw(w => { LW.aendern('Sprache', d => { d.sprache = w; }); LW.editor.zeichne(); }, 'fr-CH');
    await t2.warte(() => LW.zustand.doc.sprache === 'fr-CH' && document.querySelectorAll('#lw-seiten .lw-seite').length >= 3, null, 30000); await t2.ruhe();
    fr = await lesen(t2);
    if (t2.jsFehler.length) throw new Error('pageerror bei fr-CH: ' + t2.jsFehler[0].slice(0, 120));
  } finally { await t2.ctx.close(); }
  const okUng = ungueltig.fehlt === 0 && ungueltig.ungueltig.length === 0 && !ungueltig.fremdesElement && ungueltig.werte.length === 1 && ungueltig.werte[0] === 'de-CH';
  const okFr = fr.fehlt === 0 && fr.ungueltig.length === 0 && fr.werte.length === 1 && fr.werte[0] === 'fr-CH';
  const f = x => x.seiten + ' Seiten, Werte {' + x.werte.join(', ') + '}, ohne eigenes lang ' + x.fehlt;
  return { ok: okUng && okFr, text: 'fr-CH: ' + f(fr) + ' (erwartet lang="fr-CH" überall); ungültig «"><x»: ' + f(ungueltig) + ', ungültige lang-Werte ' + ungueltig.ungueltig.length + ', Element <x> erzeugt: ' + (ungueltig.fremdesElement ? 'JA' : 'nein') + ' (erwartet Rückfall de-CH)' };
}

/* ================= A1a-6 Layout unverändert ================= */
const MASSE = () => {
  var cont = document.getElementById('lw-seiten'), c = cont.getBoundingClientRect(), doc = LW.zustand.doc;
  var rel = function (e) { var r = e.getBoundingClientRect(); return [r.left - c.left, r.top - c.top, r.width, r.height]; };
  var seiten = Array.prototype.slice.call(cont.querySelectorAll('.lw-seite')).slice(0, 3);
  return seiten.map(function (s, i) {
    var sr = s.getBoundingClientRect(), skala = sr.width / (doc.format.b * 96 / 25.4), modell = doc.seiten[i], soll = [];
    var einheiten = Array.prototype.slice.call(s.querySelectorAll('.lw-rahmen[data-rahmen], p.lw-b[data-block]'));
    var teile = einheiten.map(function (e) { return (e.tagName === 'P' ? (e.classList.contains('lw-fortsetzung') ? 'F' : 'P') : 'R') + ':' + rel(e).map(x => x.toFixed(2)).join(','); });
    if (modell) Array.prototype.forEach.call(s.querySelectorAll(':scope > .lw-rahmen[data-rahmen]'), function (r) {
      var m = modell.rahmen.filter(x => x.id === r.getAttribute('data-rahmen'))[0]; if (!m || +m.drehung) return;
      var rr = r.getBoundingClientRect(), mm = 96 / 25.4 * skala;
      soll.push(Math.max(Math.abs(rr.left - sr.left - m.x * mm), Math.abs(rr.top - sr.top - m.y * mm), Math.abs(rr.width - m.b * mm), Math.abs(rr.height - m.h * mm)));
    });
    return { seite: rel(s), teile: teile, modellAbw: soll.length ? Math.max.apply(null, soll) : 0, rahmenGeprueft: soll.length };
  });
};
const ATTR_WEG = () => {   // die neuen Attribute von A1a entfernen (nur an Absätzen, Fortsetzungen, Rahmen, Seiten)
  var z = 0, w = function (e, n) { if (e.hasAttribute(n)) { e.removeAttribute(n); z++; } };
  var c = document.getElementById('lw-seiten');
  Array.prototype.forEach.call(c.querySelectorAll('p.lw-b'), p => { if (p.getAttribute('role') === 'heading') w(p, 'role'); w(p, 'aria-level'); });
  Array.prototype.forEach.call(c.querySelectorAll('.lw-fortsetzung'), p => w(p, 'aria-hidden'));
  Array.prototype.forEach.call(c.querySelectorAll('.lw-rahmen[role="textbox"]'), r => { w(r, 'aria-label'); w(r, 'lang'); });
  Array.prototype.forEach.call(c.querySelectorAll('.lw-seite'), s => { w(s, 'role'); w(s, 'aria-label'); w(s, 'lang'); });
  return z;
};
function vergleiche(a, b) {   // -> { max, n, text }
  let max = 0, n = 0, schlecht = null;
  if (a.length !== b.length) return { max: Infinity, n: 0, text: 'Seitenzahl ' + a.length + ' gegen ' + b.length };
  a.forEach((sa, i) => {
    const sb = b[i];
    if (sa.teile.length !== sb.teile.length) { max = Infinity; schlecht = schlecht || 'Seite ' + (i + 1) + ': ' + sa.teile.length + ' gegen ' + sb.teile.length + ' Elemente'; return; }
    const paare = [['Seite ' + (i + 1), sa.seite, sb.seite]].concat(sa.teile.map((x, k) => ['Seite ' + (i + 1) + ' ' + x.split(':')[0] + k, x.split(':')[1].split(',').map(Number), sb.teile[k].split(':')[1].split(',').map(Number)]));
    paare.forEach(([name, p, q]) => { n++; const d = Math.max.apply(null, p.map((v, j) => Math.abs(v - q[j]))); if (d > max) { max = d; } if (d > 0.5 && !schlecht) schlecht = name + ' weicht um ' + d.toFixed(2) + ' px ab'; });
  });
  return { max, n, text: schlecht };
}
async function a1a_6(browser, z) {
  const t = await oeffne(browser, z.url);
  let nach, ohne, entfernt;
  try {
    await probe(t, 'A1a-6 Layout');
    await t.lw(() => { window.scrollTo(0, 0); document.getElementById('lw-seiten').scrollTop = 0; });
    nach = await t.lw(MASSE);
    entfernt = await t.lw(ATTR_WEG);
    await t.ruhe();
    ohne = await t.lw(MASSE);
    if (t.jsFehler.length) throw new Error('pageerror: ' + t.jsFehler[0].slice(0, 120));
  } finally { await t.ctx.close(); }
  const innen = vergleiche(nach, ohne);
  const modell = Math.max.apply(null, nach.map(s => s.modellAbw)), geprueft = nach.reduce((a, s) => a + s.rahmenGeprueft, 0);
  let aussen = null, aussenText = 'NICHT GEMESSEN, darum nicht bestanden (LW_VORHER=<index.html von main> setzen)';
  if (z.urlVorher) {
    const tv = await oeffne(browser, z.urlVorher);
    try {
      await probe(tv, 'A1a-6 Layout vorher');
      await tv.lw(() => { window.scrollTo(0, 0); document.getElementById('lw-seiten').scrollTop = 0; });
      const vor = await tv.lw(MASSE);
      aussen = vergleiche(vor, nach);
      aussenText = 'Vorher-Stand gegen jetzt: ' + aussen.n + ' Rechtecke, grösste Abweichung ' + (isFinite(aussen.max) ? aussen.max.toFixed(2) + ' px' : 'Aufbau verschieden') + (aussen.text ? ' (' + aussen.text + ')' : '');
    } finally { await tv.ctx.close(); }
  }
  // Ohne Vorher-Stand ist das Kriterium «vor/nach» nicht gemessen und gilt darum nicht als bestanden.
  const ok = innen.max <= 0.5 && modell <= 0.5 && geprueft > 0 && !!aussen && aussen.max <= 0.5;
  return { ok, text: 'ohne die neuen Attribute (' + entfernt + ' entfernt) gegen mit: ' + innen.n + ' Rechtecke, grösste Abweichung ' + (isFinite(innen.max) ? innen.max.toFixed(2) + ' px' : 'Aufbau verschieden') + (innen.text ? ' (' + innen.text + ')' : '') +
    '; Rahmen gegen Modell (' + geprueft + ' Rahmen): ' + modell.toFixed(2) + ' px; ' + aussenText };
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['A1a-1', 'Überschrift 1 hat role=heading und aria-level=1, Standard keine role=heading', a1a_1],
  ['A1a-2', 'Text des geteilten Absatzes im Barrierefreiheitsbaum genau einmal', a1a_2],
  ['A1a-3', 'Tippen und Schreibmarke im geteilten Absatz (auch Fortsetzung) wie vorher', a1a_3],
  ['A1a-4', 'Textrahmen mit aria-label, Seiten mit role=group und aria-label mit Seiten-/Folienzahl', a1a_4],
  ['A1a-5', 'ungültige Sprache setzt kein lang (de-CH), fr-CH setzt lang="fr-CH"', a1a_5],
  ['A1a-6', 'Layout unverändert (Rechtecke der ersten 3 Seiten und Absätze höchstens 0,5 px)', a1a_6]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  let z, browser, rot = 0, fehler = 0, gelaufen = 0;
  try {
    z = await ziel();
    console.log('Abnahme A1a gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    // Seite muss überhaupt laden, sonst Exit 2
    try { const t = await oeffne(browser, z.url); await t.ctx.close(); } catch (e) { throw new Error('Seite lädt nicht: ' + String(e && e.message || e).split('\n')[0]); }
    for (const [nr, name, fn] of KRITERIEN) {
      if (nur.length && nur.indexOf(nr) < 0) continue;
      const s = Date.now(); gelaufen++;
      try {
        const r = await fn(browser, z);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        rot++;
        console.log('FEHLER ' + nr + ' ' + name + ' | Messung gescheitert, gilt als ROT: ' + String(e && e.message || e).split('\n')[0].slice(0, 300) + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      }
    }
    gelaufen++;
    if (JSFEHLER.length) rot++;
    console.log((JSFEHLER.length ? 'ROT  ' : 'ok   ') + 'A1a-JS: ' + JSFEHLER.length + ' pageerror über den ganzen Lauf' + (JSFEHLER.length ? ' (erster: ' + JSFEHLER[0].split('\n')[0].slice(0, 160) + ')' : ''));
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gelaufen + ' Prüfzeilen ok' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gelaufen + ' Prüfzeilen ROT' : 'PRÜFUNG GESCHEITERT: Absturz oder Seite lädt nicht') + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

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

/* ================= Zusatzbedingungen B1 bis B4 (Fokus-Sperre der Fortsetzungen) =================
   Vereinbarte Variante: In Ruhe trägt jede .lw-fortsetzung aria-hidden="true" und contenteditable="false"; bei focusin auf ihren Rahmen fallen beide weg,
   bevor die Schreibmarke gesetzt wird; Fokus in einem anderen Rahmen sperrt sie wieder. Bekannte Grenze: Solange der Fokus im Rahmen der Fortsetzung steht, kommt der Text 2× im Baum vor.
   Die vier Zeilen verlangen am heutigen Stand (ohne Sperre) nichts Falsches; scharf werden sie erst am Bau. Aufruf einzeln über LW_NUR=A1a-B1 usw.
   Alle Wartezeiten sind Zustandswarten (Modell, Fokus, !LW.fluss.beschaeftigt()). */
const B_ZAEHLE = (marke) => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (typeof b.html === 'string') n += b.html.split(marke).length - 1; }); return n; };   // Vorkommen in allen Blöcken des Dokuments
const B_RUHE = () => !LW.fluss.beschaeftigt();
/* Zustand der Schreibmarke: wo (geteilt / fortsetzung / sonst), Block, gesperrte Vorfahren bis zum Rahmen */
const B_MARKE = () => {
  var s = getSelection(), n = s.rangeCount ? s.anchorNode : null, e = n && (n.nodeType === 3 ? n.parentElement : n);
  if (!e || !e.closest) return { da: false };
  var rahmen = e.closest('.lw-rahmen'), gesperrt = [], k = e;
  while (k) { if (k.getAttribute && (k.getAttribute('aria-hidden') === 'true' || k.getAttribute('contenteditable') === 'false')) gesperrt.push(k.tagName + (k.className ? '.' + String(k.className).split(' ')[0] : '')); if (k === rahmen) break; k = k.parentElement; }
  var b = e.closest('[data-block]'), z = 0;
  if (b) { var r = document.createRange(); r.selectNodeContents(b); try { r.setEnd(n, s.anchorOffset); z = r.toString().length; } catch (x) { z = -1; } }
  return { da: true, inSeiten: !!e.closest('#lw-seiten'), ort: e.closest('.lw-fortsetzung') ? 'fortsetzung' : e.closest('.lw-geteilt') ? 'geteilt' : 'sonst', block: b && b.getAttribute('data-block'), z: z,
    gesperrt: gesperrt, beschreibbar: !!e.isContentEditable && gesperrt.length === 0, rahmenFokus: !!rahmen && document.activeElement === rahmen, rahmen: rahmen ? rahmen.getAttribute('data-rahmen') : null };
};
async function bBildlaufRuhig(t) {
  await t.lw(() => { document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').scrollIntoView({ block: 'start', behavior: 'instant' }); var e = document.querySelector('#lw-seiten .lw-fortsetzung'); while (e && e.scrollHeight <= e.clientHeight) e = e.parentElement; if (e) e.scrollTop -= 200; });
  await t.page.evaluate(() => new Promise(ok => { var l = null, n = 0, id = setInterval(function () { var r = document.querySelector('#lw-seiten .lw-fortsetzung').closest('.lw-rahmen').getBoundingClientRect().top; n = r === l ? n + 1 : 0; l = r; if (n >= 3) { clearInterval(id); ok(); } }, 100); }));
}
/* Mausklick in den sichtbaren Teil der ersten Fortsetzung (wie A1a-3 b); die Schreibmarke muss danach wirklich in der Fortsetzung stehen */
async function bKlickFortsetzung(t) {
  await bBildlaufRuhig(t);
  const pos = await t.lw(() => { var f = document.querySelector('#lw-seiten .lw-fortsetzung'); if (!f) return null; var rr = f.closest('.lw-rahmen').getBoundingClientRect(); return { x: rr.left + 40, y: rr.top + 12 }; });
  if (!pos) throw new Error('Lage nicht hergestellt: keine Fortsetzung.');
  await t.page.mouse.click(pos.x, pos.y);
  await t.warte(() => { var s = getSelection(), n = s.rangeCount && s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n); return !!(e && e.closest && e.closest('#lw-seiten .lw-fortsetzung')); }, null, 8000)
    .catch(() => { throw new Error('Lage nicht hergestellt: Schreibmarke steht nach dem Mausklick nicht in der Fortsetzung.'); });
}
async function bRuhig(t) { await t.ruhe(); await t.warte(B_RUHE, null, 30000); }

/* ================= A1a-B1 Enter in der Fortsetzung ================= */
async function a1a_b1(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-B1 Enter');
    const vorher = await t.lw(() => Object.values(LW.zustand.doc.stories)[0].bloecke.length);
    await bKlickFortsetzung(t);
    await t.page.keyboard.press('Enter');
    await t.warte(n => Object.values(LW.zustand.doc.stories)[0].bloecke.length > n, vorher, 10000)
      .catch(() => { throw new Error('Enter in der Fortsetzung teilt den Absatz im Modell nicht (Blockzahl bleibt ' + vorher + ').'); });
    await bRuhig(t);
    const nach = await t.lw(() => {
      var ps = Array.prototype.filter.call(document.querySelectorAll('#lw-seiten p.lw-b[data-block]'), p => !p.closest('.lw-master') && !p.classList.contains('lw-fortsetzung'));
      var schlecht = ps.filter(function (p) { var k = p; while (k) { if (k.getAttribute('aria-hidden') === 'true' || k.getAttribute('contenteditable') === 'false') return true; if (k.classList && k.classList.contains('lw-rahmen')) break; k = k.parentElement; } return false; });
      return { absaetze: ps.length, schlecht: schlecht.length, beispiel: schlecht[0] ? schlecht[0].tagName + '[data-block=' + schlecht[0].getAttribute('data-block') + '] aria-hidden=' + schlecht[0].getAttribute('aria-hidden') + ' contenteditable=' + schlecht[0].getAttribute('contenteditable') : '', fortsetzungen: document.querySelectorAll('#lw-seiten .lw-fortsetzung').length };
    });
    const marke = await t.lw(B_MARKE);
    await t.page.keyboard.type('B1Z');
    await t.warte(m => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (typeof b.html === 'string') n += b.html.split(m).length - 1; }); return n >= 1; }, 'B1Z', 8000).catch(() => { /* gemessen unten */ });
    await bRuhig(t);
    const n = await t.lw(B_ZAEHLE_SRC => new Function('return (' + B_ZAEHLE_SRC + ')')()('B1Z'), B_ZAEHLE.toString());
    const marke2 = await t.lw(B_MARKE);
    const ok = nach.schlecht === 0 && marke.da && marke.beschreibbar && n === 1 && t.jsFehler.length === 0;
    return { ok, text: 'nach Enter in der Fortsetzung: ' + nach.absaetze + ' Absätze ausser Fortsetzungen, davon mit aria-hidden/contenteditable=false (selbst oder bis zum Rahmen) ' + nach.schlecht + (nach.beispiel ? ' (' + nach.beispiel + ')' : '') + ' (erwartet 0); Fortsetzungen danach ' + nach.fortsetzungen +
      '; Schreibmarke nach Enter: ' + (marke.da ? marke.ort + ', beschreibbar ' + (marke.beschreibbar ? 'ja' : 'NEIN') + (marke.gesperrt.length ? ' (gesperrt: ' + marke.gesperrt.join(',') + ')' : '') : 'keine') + '; getipptes «B1Z» im Modell ' + n + ' × (erwartet 1), Schreibmarke danach ' + (marke2.da ? marke2.ort : 'keine') + '; ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-B2 Links: unter aria-hidden nichts per Tab erreichbar ================= */
async function a1a_b2(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-B2 Links');
    await t.lw(() => {
      LW.aendern('A1a Link', function (d) {
        LW.dossier.jederBlockAlle(d, function (b) { if (b.id === window.__a1aBlock) b.html = b.html.replace(' A1A-ENDE', ' <a href="https://example.org/a1a">A1A-LINK</a> A1A-ENDE'); });
      });
    });
    await t.warte(() => { var f = document.querySelector('#lw-seiten .lw-fortsetzung a[href]'); return !!f; }, null, 30000)
      .catch(() => { throw new Error('Lage nicht hergestellt: kein Link (a[href]) in einer Fortsetzung gezeichnet.'); });
    await bRuhig(t);
    await t.lw(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); getSelection().removeAllRanges(); });   // Ruhe: Fokus nirgends im Text
    const m = await t.lw(() => {
      var fokusRahmen = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.lw-rahmen') : null;
      var fort = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-fortsetzung'));
      var fortMitLink = fort.filter(f => f.querySelector('a[href]')).length;
      var fortImFokusRahmen = fort.filter(f => fokusRahmen && f.closest('.lw-rahmen') === fokusRahmen).length;
      var versteckte = Array.prototype.slice.call(document.querySelectorAll('#lw-seiten [aria-hidden="true"]'));
      var tab = c => c.tabIndex >= 0 && c.getAttribute('tabindex') !== '-1' && !c.disabled;
      var schlecht = [];
      versteckte.forEach(function (v) {
        [v].concat(Array.prototype.slice.call(v.querySelectorAll('*'))).forEach(function (c) {
          if (tab(c) || c.isContentEditable) schlecht.push(c.tagName + (c.hasAttribute('href') ? '[href]' : '') + (c.isContentEditable ? ' contenteditable' : '') + (tab(c) ? ' tabIndex=' + c.tabIndex : '') + ' in ' + v.tagName + '.' + String(v.className).split(' ')[0]);
        });
      });
      return { fort: fort.length, fortMitLink: fortMitLink, fortImFokusRahmen: fortImFokusRahmen, versteckte: versteckte.length, versteckteFort: versteckte.filter(v => v.classList.contains('lw-fortsetzung')).length, schlecht: schlecht.length, beispiel: schlecht[0] || '', fokus: document.activeElement ? document.activeElement.tagName : '-' };
    });
    if (!m.fortMitLink) throw new Error('Lage nicht hergestellt: kein Link in einer Fortsetzung.');
    const ok = m.schlecht === 0 && m.fortImFokusRahmen === 0 && t.jsFehler.length === 0;
    return { ok, text: 'Ruhe (Fokus auf ' + m.fokus + ', ' + m.fortImFokusRahmen + ' Fortsetzungen im Fokus-Rahmen, erwartet 0): ' + m.fort + ' Fortsetzungen, davon mit Link ' + m.fortMitLink + ', davon aria-hidden=true ' + m.versteckteFort + '; unter ' + m.versteckte + ' aria-hidden-Elementen in den Seiten per Tab erreichbare oder bearbeitbare Elemente: ' + m.schlecht + ' (erwartet 0)' + (m.beispiel ? ' (z. B. ' + m.beispiel + ')' : '') + '; ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-B3 Tastaturweg über die Seitengrenze ================= */
async function a1a_b3(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-B3 Tastatur');
    // Schreibmarke ans Ende des sichtbaren ersten Teils: Mausklick auf das letzte Zeichen, das noch im sichtbaren Teil (.lw-geteilt) liegt (Zeilenende der letzten sichtbaren Zeile)
    const LETZTES = () => {   // Mittelpunkt des letzten Zeichens, das noch im sichtbaren Teil (.lw-geteilt) liegt
      var g = document.querySelector('#lw-seiten .lw-geteilt'); if (!g) return null;
      var gr = g.getBoundingClientRect(), w = document.createTreeWalker(g, NodeFilter.SHOW_TEXT), tn, letzt = null, aus = false;
      while (!aus && (tn = w.nextNode())) {
        for (var i = 0; i < tn.data.length; i++) {
          var r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1); var q = r.getClientRects()[0];
          if (!q || !q.height || !q.width) continue;
          if (q.bottom <= gr.bottom + 0.5) letzt = q; else { aus = true; break; }
        }
      }
      return letzt ? { x: letzt.left + letzt.width / 2, y: (letzt.top + letzt.bottom) / 2 } : null;
    };
    const LETZTES_SRC = LETZTES.toString();
    let start = await t.lw(s => new Function('return (' + s + ')')()(), LETZTES_SRC);
    if (start && (start.y < 120 || start.y > 780)) {   // Rahmen höher als das Fenster: den scrollbaren Vorfahren so schieben, dass das Zeichen in der Fenstermitte liegt
      await t.lw(dy => { var e = document.querySelector('#lw-seiten .lw-geteilt').closest('.lw-seite').parentElement; while (e && !(e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (e && e !== document.body && e !== document.documentElement) e.scrollTop += dy; else window.scrollBy(0, dy); }, start.y - 450);
      await t.page.evaluate(() => new Promise(ok => { var l = null, n = 0, id = setInterval(function () { var r = document.querySelector('#lw-seiten .lw-geteilt').getBoundingClientRect().top; n = r === l ? n + 1 : 0; l = r; if (n >= 3) { clearInterval(id); ok(); } }, 100); }));   // Bildlauf ruhig
      start = await t.lw(s => new Function('return (' + s + ')')()(), LETZTES_SRC);
    }
    if (!start) throw new Error('Lage nicht hergestellt: letztes sichtbares Zeichen des ersten Teils nicht gefunden.');
    await t.page.mouse.click(start.x, start.y);
    const stand = () => t.lw(B_MARKE);
    if ((await stand()).ort !== 'geteilt') throw new Error('Lage nicht hergestellt: die Schreibmarke steht nach dem Setzen nicht im ersten Teil (' + JSON.stringify(await stand()) + ').');
    const gehe = async (erste, weiter, ziel, max) => {   // Taste drücken, auf Änderung der Schreibmarke warten, bis sie im Ziel (geteilt/fortsetzung) steht
      let m = await stand(), n = 0, tasten = [];
      while (m.ort !== ziel && n < max) {
        const taste = n === 0 ? erste : weiter, vor = JSON.stringify([m.ort, m.block, m.z]);
        await t.page.keyboard.press(taste); tasten.push(taste.replace('Arrow', '')); n++;
        await t.warte(v => { var s = getSelection(); if (!s.rangeCount) return true; var m = (function () { var n = s.anchorNode, e = n && (n.nodeType === 3 ? n.parentElement : n), b = e && e.closest && e.closest('[data-block]'), z = 0; if (b) { var r = document.createRange(); r.selectNodeContents(b); try { r.setEnd(n, s.anchorOffset); z = r.toString().length; } catch (x) { z = -1; } } return JSON.stringify([e && e.closest && e.closest('.lw-fortsetzung') ? 'fortsetzung' : e && e.closest && e.closest('.lw-geteilt') ? 'geteilt' : 'sonst', b && b.getAttribute('data-block'), z]); })(); return m !== v; }, vor, 5000).catch(() => { /* Schreibmarke bewegt sich nicht: wird unten sichtbar */ });
        await t.page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));   // Bildfolge abwarten, damit die Auswahländerung verarbeitet ist
        m = await stand();
      }
      return { m, n, tasten: tasten.join('') };
    };
    const geteiltScroll = () => t.lw(() => { var g = document.querySelector('#lw-seiten .lw-geteilt'); return g ? Math.round(g.scrollTop) : -1; });
    const hin = await gehe('ArrowDown', 'ArrowRight', 'fortsetzung', 40);
    let rueck = null, mod = null, kurz = '';
    if (hin.m.ort === 'fortsetzung') {
      await t.page.keyboard.type('B3HIN');
      await t.warte(m => { var r = -1; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock && typeof b.html === 'string') r = b.html.split(m).length - 1; }); return r >= 1; }, 'B3HIN', 8000)
        .catch(() => { throw new Error('Tippen nach dem Weg in die Fortsetzung kommt nicht im Modell an (B3HIN); Schreibmarke: ' + JSON.stringify(hin.m)); });
      await bRuhig(t);
      rueck = await gehe('ArrowUp', 'ArrowLeft', 'geteilt', 60);
      if (rueck.m.ort === 'geteilt') {
        await t.page.keyboard.type('B3ZURUECK');
        await t.warte(m => { var r = -1; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock && typeof b.html === 'string') r = b.html.split(m).length - 1; }); return r >= 1; }, 'B3ZURUECK', 8000)
          .catch(() => { throw new Error('Tippen nach dem Rückweg kommt nicht im Modell an (B3ZURUECK); Schreibmarke: ' + JSON.stringify(rueck.m)); });
        await bRuhig(t);
      }
      mod = await t.lw(() => {
        var r = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock) r = b.html; });
        var alle = (m) => { var n = 0; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (typeof b.html === 'string') n += b.html.split(m).length - 1; }); return n; };
        return { hinB: r.split('B3HIN').length - 1, zurB: r.split('B3ZURUECK').length - 1, hinAlle: alle('B3HIN'), zurAlle: alle('B3ZURUECK'), iH: r.indexOf('B3HIN'), iZ: r.indexOf('B3ZURUECK') };
      });
    } else {
      kurz = 'Schreibmarke blieb im ersten Teil (Block-Zeichen ' + hin.m.z + ', Bildlauf im Teil ' + (await geteiltScroll()) + ' px)';
    }
    // Fokus ohne Maus in den Rahmen der Fortsetzung: Fokus erst nach aussen, dann element.focus() am Rahmen der ersten Fortsetzung
    await t.lw(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); getSelection().removeAllRanges(); });
    // Gemessen wird im selben Skriptlauf unmittelbar nach focus(): focusin ist dann verarbeitet, spätere Auswahländerungen (die Schreibmarke kann vom Editor weitergeschoben werden) noch nicht.
    const fo = await t.lw(() => {
      var f = document.querySelector('#lw-seiten .lw-fortsetzung'); if (!f) return null;
      var rEl = f.closest('.lw-rahmen'), id = rEl.getAttribute('data-rahmen'); rEl.focus({ preventScroll: true });
      var fort = Array.prototype.slice.call(rEl.querySelectorAll(':scope > .lw-fortsetzung')), ae = document.activeElement;
      return { rahmenFokus: ae === rEl, fort: fort.length, gesperrt: fort.filter(x => x.getAttribute('aria-hidden') === 'true' || x.getAttribute('contenteditable') === 'false' || !x.isContentEditable).length, id: id };
    });
    if (!fo) throw new Error('Lage nicht hergestellt: keine Fortsetzung für den Fokus-Test.');
    await bRuhig(t);
    const danach = await t.lw(id => { var ae = document.activeElement; return ae && ae.getAttribute && ae.getAttribute('data-rahmen') === id ? 'bleibt im Rahmen' : 'wandert weiter (Editor schiebt die Schreibmarke)'; }, fo.id);
    const hinOk = hin.m.ort === 'fortsetzung', rueckOk = !!rueck && rueck.m.ort === 'geteilt';
    const ok = hinOk && rueckOk && !!mod && mod.hinB === 1 && mod.zurB === 1 && mod.hinAlle === 1 && mod.zurAlle === 1 && mod.iH >= 0 && mod.iZ >= 0 && mod.iZ < mod.iH &&
      fo.rahmenFokus && fo.fort > 0 && fo.gesperrt === 0 && t.jsFehler.length === 0;
    const weg = (hinOk ? 'Weg hin ' + hin.n + ' Tasten (' + hin.tasten.slice(0, 12) + (hin.n > 12 ? '…' : '') + ') bis Fortsetzung' + (hin.m.gesperrt.length ? ' (Schreibmarke dort gesperrt: ' + hin.m.gesperrt.join(',') + ')' : '') : 'Weg hin: nach ' + hin.n + ' Tasten NICHT in der Fortsetzung (Ort «' + hin.m.ort + '»; ' + kurz + ')') +
      (mod ? ', «B3HIN» ' + mod.hinB + ' × im Block (alle Blöcke ' + mod.hinAlle + ')' : '') +
      (rueck ? '; Weg zurück ' + rueck.n + ' Tasten ' + (rueckOk ? 'bis erster Teil' : 'NICHT im ersten Teil angekommen (Ort «' + rueck.m.ort + '»)') : '; Weg zurück nicht versucht') +
      (mod ? ', «B3ZURUECK» ' + mod.zurB + ' × im Block (alle Blöcke ' + mod.zurAlle + '); Reihenfolge ZURUECK vor HIN: ' + (mod.iZ >= 0 && mod.iH >= 0 ? (mod.iZ < mod.iH ? 'ja' : 'NEIN') + ' (Zeichen ' + mod.iZ + ' gegen ' + mod.iH + ')' : 'nicht bestimmbar') : '');
    return { ok, text: weg + '; Fokus per element.focus() am Rahmen der Fortsetzung: Rahmen im Fokus ' + (fo.rahmenFokus ? 'ja' : 'NEIN') + ', unmittelbar danach gesperrte Fortsetzungen ' + fo.gesperrt + ' von ' + fo.fort + ' (erwartet 0; Tab-Weg nicht geprüft; später: Fokus ' + danach + '); ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= A1a-B4 Neuzeichnen des Rahmens mit der Schreibmarke in der Fortsetzung ================= */
async function a1a_b4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await probe(t, 'A1a-B4 Neuzeichnen');
    await bKlickFortsetzung(t);
    await t.lw(() => { var s = getSelection(), n = s.anchorNode, e = n.nodeType === 3 ? n.parentElement : n; window.__b4Alt = e.closest('.lw-fortsetzung'); });
    const vor = await t.lw(B_MARKE), blockId = await t.lw(() => window.__a1aBlock);
    // So viel tippen, dass der Umbruch neu läuft (jede Änderung verteilt neu und zeichnet die Teile neu)
    await t.page.keyboard.type('B4VOR ' + 'wort '.repeat(40));
    await t.warte(m => { var r = -1; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock && typeof b.html === 'string') r = b.html.split(m).length - 1; }); return r >= 1; }, 'B4VOR', 10000)
      .catch(() => { throw new Error('Tippen in der Fortsetzung kommt nicht im Modell an (B4VOR).'); });
    await bRuhig(t);
    const neuGezeichnet = await t.lw(() => !window.__b4Alt.isConnected).catch(() => null);
    const nach = await t.lw(B_MARKE);
    if (!nach.da) return { ok: false, text: 'nach dem Neuzeichnen (beschaeftigt() falsch; alte Fortsetzung ' + (neuGezeichnet ? 'ersetzt' : 'NICHT ersetzt') + ') keine Schreibmarke mehr im Dokument' + '; ' + fehlerText(t) };
    await t.page.keyboard.type('B4ENDE');
    await t.warte(m => { var r = -1; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock && typeof b.html === 'string') r = b.html.split(m).length - 1; }); return r >= 1; }, 'B4ENDE', 8000).catch(() => { /* gemessen unten */ });
    await bRuhig(t);
    const mod = await t.lw(() => { var r = null; LW.dossier.jederBlockAlle(LW.zustand.doc, b => { if (b.id === window.__a1aBlock) r = b.html; }); return { vor: r.split('B4VOR').length - 1, ende: r.split('B4ENDE').length - 1 }; });
    const ok = nach.inSeiten && nach.block === blockId && nach.beschreibbar && mod.vor === 1 && mod.ende === 1 && t.jsFehler.length === 0;
    return { ok, text: 'Schreibmarke vor dem Tippen: ' + vor.ort + '; nach dem Neuzeichnen (beschaeftigt() falsch, alte Fortsetzung ' + (neuGezeichnet === null ? '?' : neuGezeichnet ? 'ersetzt' : 'nicht ersetzt, Neuzeichnen nicht beobachtet') + '): ' + nach.ort + ', Block ' + (nach.block === blockId ? 'derselbe' : 'ANDERER (' + nach.block + ')') + ', beschreibbar ' + (nach.beschreibbar ? 'ja' : 'NEIN') + (nach.gesperrt.length ? ' (gesperrt: ' + nach.gesperrt.join(',') + ')' : '') + ', Rahmen im Fokus ' + (nach.rahmenFokus ? 'ja' : 'nein') + '; «B4VOR» ' + mod.vor + ' ×, danach getipptes «B4ENDE» ' + mod.ende + ' × im Modell (erwartet je 1); ' + fehlerText(t) };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['A1a-1', 'Überschrift 1 hat role=heading und aria-level=1, Standard keine role=heading', a1a_1],
  ['A1a-2', 'Text des geteilten Absatzes im Barrierefreiheitsbaum genau einmal', a1a_2],
  ['A1a-3', 'Tippen und Schreibmarke im geteilten Absatz (auch Fortsetzung) wie vorher', a1a_3],
  ['A1a-4', 'Textrahmen mit aria-label, Seiten mit role=group und aria-label mit Seiten-/Folienzahl', a1a_4],
  ['A1a-5', 'ungültige Sprache setzt kein lang (de-CH), fr-CH setzt lang="fr-CH"', a1a_5],
  ['A1a-6', 'Layout unverändert (Rechtecke der ersten 3 Seiten und Absätze höchstens 0,5 px)', a1a_6],
  ['A1a-B1', 'Enter in der Fortsetzung: kein Absatz ausser Fortsetzungen gesperrt, neuer Absatz beschreibbar', a1a_b1],
  ['A1a-B2', 'Links: unter aria-hidden nichts per Tab erreichbar oder bearbeitbar (in Ruhe)', a1a_b2],
  ['A1a-B3', 'Tastaturweg: Pfeiltasten über die Seitengrenze hin und zurück, Fokus ohne Maus hebt die Sperre auf', a1a_b3],
  ['A1a-B4', 'Neuzeichnen: Schreibmarke bleibt beschreibbar im selben Block, Tippen kommt genau einmal an', a1a_b4]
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

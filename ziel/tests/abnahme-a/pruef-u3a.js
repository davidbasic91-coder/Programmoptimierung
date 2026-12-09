// Abnahmeprüfung von A für Paket U3a (docs/SPEC-runde-2.md, «Paket U3a: Vault, grosses Fenster mit Vorschau und echten Blöcken»):
// die Ja/Nein-Prüfkriterien am gebauten Programm, gemessen am Ergebnis im Browser (nicht am Quelltext).
// Ergebnis: je Kriterium eine Zeile «ok» oder «ROT» mit Messwerten. Exit 0 = alle grün, 1 = mindestens eines ROT, 2 = Prüfung selbst gescheitert.
//
// Aufruf:  LW_KEIN_BAU=1 node pruef-u3a.js <pfad>/neu/index.html      (Playwright: falls require('playwright') scheitert, NODE_PATH=/opt/node-tools/node_modules)
//   mit Pfad:  prüft genau diese index.html (der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:   prüft das Programm unter dieser Adresse.
//   ohne Argument: baut ziel/neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad, LW_NUR=U3a-3 (nur dieses Kriterium; mehrere mit Komma).
// Das Skript installiert und ändert nichts im Repo; es läuft nur im Browser.
//
// ===== Die Vault-Attrappe (wichtig) =====
// Der Vault arbeitet nur in der installierten App: 31-vault-suche.js holt seine Dateien über LW.faehigkeit('desktop') = window.claude.use('desktop').fs
// (gelesen, 31-vault-suche.js Zeile 36 und 00-kern.js LW.faehigkeit). Ohne window.claude zeigt der Reiter «Vaults» nur den Satz, dass es das nur in der App gibt.
// Darum legt das Skript vor jedem Seitenstart (page.addInitScript) ein window.claude ab, wie tests/browser/test-k1.js es für 'desktop' tut:
//   claude.use('desktop') -> { fs, permissions }.  fs ist ein Dateisystem im Speicher (Map Pfad -> Text) mit stat, lstat, readdir, readFile, writeFile,
//   rename, mkdir, exists, rm (ohne realpath: der Vault-Code überspringt die Prüfung dann, gelesen 31-vault-suche.js, V.lese). permissions.state() meldet 'granted'.
//   claude.use(anderes) -> null (wie ohne Laufzeit; 'db' und 'user' fehlen also, die Ablage bleibt in localStorage).
// Im Speicher liegen zwei Notizen im Ordner ~/Desktop/BFS/BFS (der Standard-Ordner des Vaults «BFS») und leere Ordner für «Didaktik» und «Aufgaben».
//   Hygiene/Hygienekette.md  mit den Abschnitten «Hygienekette» (Einleitung), «Händehygiene» (Absatz, 2 Aufzählungspunkte, Tabelle 3 Zeilen x 2 Spalten
//                            mit Kopfzeile; nur dieser Abschnitt enthält das Suchwort «Einreiben»). Ein «&» im Text prüft die Maskierung.
//   Pflege/Pflegeprozess.md  ein zweiter Treffer (nur Fliesstext), damit die Trefferliste mehr als einen Eintrag hat.
// Die Seite liest den «Mac» dabei wirklich über den echten Vault-Code (Einlesen, Index, Suche, V.inhalt, Einfügen); nur der Dateizugriff ist ersetzt.
// Die Attrappe schaltet damit auch die Datei-Ablage und die Sicherung in 20-app.js ein (sie hängen am selben desktop.fs); das ist hier gewollt und unschädlich (gemessen: läuft).
//
// ===== Was jede Zeile misst (Nummern in der Reihenfolge der Ja/Nein-Kriterien der SPEC) =====
//  U3a-JS Zusatz (kein SPEC-Kriterium, zählt für den Exit): 0 pageerror über den ganzen Lauf (alle Kontexte).
//  U3a-1 UX-03   Modell-Test: LW.vault.mdZuBloecken("## Titel\n\n- A\n- B\n\n| x | y |\n|---|---|\n| 1 | 2 |") liefert 4 Blöcke: Absatz Vorlage u2 mit Text «Titel»;
//                2 Absätze mit liste (Texte «A», «B»); Block typ 'tabelle' mit 2 Zeilen x 2 Spalten und kopfzeilen 1. Dazu ein zweiter Aufruf mit <script>, <img onerror>,
//                <i> und & in Überschrift, Liste und Tabelle: im HTML aller Blöcke darf kein fremdes Tag stehen (nur <b>/<i>/<br>), «<» und «&» sind als &lt; und &amp; maskiert.
//                Zusatzmesswert (zählt nicht): «**fett**»/«*kursiv*» ergibt <b>/<i> (SPEC Ziel 1).
//  U3a-2 UX-03   Einfügen: neues Dokument, Schreibmarke im Text, Reiter «Vaults», Suche «Einreiben», Treffer «Hygienekette» gewählt, «An der Schreibmarke einfügen».
//                Grün = neue Blöcke im Dokument: Absatz u2 «Händehygiene», 2 Absätze mit liste (Texte der Punkte), Block tabelle 2+ Zeilen mit kopfzeilen 1; kein neuer Absatz
//                mit <strong> oder mit «• » am Anfang; der letzte Rückgängig-Schritt (LW.verlaufStand().letzter) heisst «Vault-Text einfügen»; 1 x LW.rueckgaengig() stellt die
//                Blockliste (Ids) wie vor dem Einfügen her.
//  U3a-3 UX-03   Zitat-Weg: gleiche Lage, «Als Zitat einfügen». Grün = mindestens ein neuer Absatz der Vorlage zitat mit dem Vault-Text, eine Quellenzeile (neuer Absatz,
//                Text beginnt mit «Vault: Hygienekette»), kein neuer u2-/tabelle-Block, letzter Rückgängig-Schritt «Zitat einfügen» (wie heute).
//  U3a-4 UX-03   Im Reiter «Vaults» genau 1 Bedienelement «Gross öffnen» (Knopf, Name enthält «Gross» oder «Groß» und «öffnen»); die Zahl der übrigen Knöpfe des Reiters
//                (ohne Treffer-Einträge) ist gleich wie auf main (Grundwert 13, gemessen auf main, siehe GRUND_KNOEPFE; die Zahl ändert sich, wenn der Reiter «Rechten Bereich …»-Leistenknöpfe oder Pillen umbaut, dann Grundwert prüfen). Klick öffnet ein Dialogfenster mit
//                Breite >= 880 px bei Browserfenster 1280 px; darin Trefferliste (.lw-vp-eintrag oder role=option), Vorschau (mit dem Notiztitel) und beide Einfügeknöpfe
//                («An der Schreibmarke einfügen», «Als Zitat einfügen»), jeder mit getBoundingClientRect ganz im Sichtbereich (0..innerWidth/innerHeight) und ohne dass ein
//                anderes Element auf seiner Mitte liegt (elementFromPoint), ohne Scrollen.
//  U3a-5 UX-03   Vorschau im Fenster: der Bereich neben der Trefferliste enthält eine Überschrift (h1-h4) mit genau dem Text «Händehygiene», ul/li (>= 2), eine table; sein
//                sichtbarer Text enthält weder «## » noch « | ». (Der Notiztitel allein, der heute schon ein h3 ist, genügt nicht.) Zusatzmesswert: dasselbe im Reiter.
//  U3a-6 UX-03   Breite von #lw-panel beim Start (neues Dokument im Editor, bevor der Reiter «Vaults» offen ist) = 190 px (+-0,5). Zusatzmesswert: nach dem Öffnen des
//                Reiters und des grossen Fensters.
//  U3a-7 UX-07   Berechnet im Reiter: das Vorschau-Element des Vaults (Element im Reiter, dessen Klassenname «vorschau» enthält, nicht «kachel», und das den Abschnittstext
//                enthält) hat box-shadow none und background-color transparent (nicht aus 68b-vorlagenpakete.css:32). Dazu die Vorlagen-Galerie (Befehl vorlagenpaket.zeigen,
//                «Grosse Vorschau» = aside.lw-vp-vorschau) mit box-shadow nicht none.
//  U3a-8 SOLL-05 Berechnet: .lw-vp-pillen--klein .lw-vp-pille hat min-height >= 24 px (Pillen «Abschnitt»/«Ganze Notiz» unter der Vorschau, erscheinen erst bei gewähltem Treffer).
//  U3a-9 UX-03   Standard Lernende: alle durch «An der Schreibmarke einfügen» neu entstandenen Blöcke (und Tabellenzellen) tragen kein Feld «fassung».
//                Hinweis: Auf main ist diese Zeile grün, weil die flachen Absätze auch kein «fassung» haben; das ist richtig (das Kriterium schützt vor einer Regression
//                durch die neuen Blöcke), sie sagt aber nichts über den Fortschritt des Pakets. Sie verlangt, dass überhaupt etwas eingefügt wurde.
//
// ===== Annahmen zu Namen (die Oberfläche gibt es noch nicht; alles an einer Stelle gesammelt, bei Abweichung hier anpassen) =====
//  - Modellfunktion: LW.vault.mdZuBloecken(md), liefert ein Array von Blöcken (oder ein Objekt mit .bloecke). SPEC-Name «V.mdZuBloecken».
//  - Absatz-Block: typ 'absatz', vorlage 'u2' usw., html (maskiert), liste (nicht null bei Aufzählung). Tabellen-Block: typ 'tabelle', zeilen[r][c].html, kopfzeilen (wie 30-tabellen.js).
//  - Knöpfe: «An der Schreibmarke einfügen» und «Als Zitat einfügen» (heutige Namen), neuer Knopf «Gross öffnen» (Schreibung «Groß öffnen» wird auch akzeptiert).
//  - Das grosse Fenster ist ein Dialog mit role=dialog (ui.dialog, 02-ui.js); Trefferliste = Elemente .lw-vp-eintrag oder [role=option] im Dialog; falls das Fenster ein eigenes
//    Suchfeld hat (input[type=search]) und leer ist, wird «Einreiben» dort eingetippt. Treffer im Fenster wird über den Text «Hygienekette» gewählt.
//  - Klassen der Pillen: .lw-vp-pillen--klein .lw-vp-pille (SPEC-Wortlaut); Vorschau im Reiter: Element mit «vorschau» im Klassennamen (heute .lw-vp-vorschau; neuer Name offen).
//  - Rückgängig über LW.rueckgaengig() (der Befehl hinter ⌘Z), nicht über eine echte Tastenkombination.
//  - Vorschau des Fensters = der grösste Vorfahr der ersten table im Dialog, der die Trefferliste nicht enthält.
//
// ===== Grenzen: nicht geprüft, bewusst =====
//  - Nur mit echtem Vault (von Hand, Mac): Lesen echter Dateien mit Umlauten, Callouts, Einbettungen, Wikilinks, Frontmatter und grossen Notizen; echte Ordnerrechte («App und Dateien»);
//    Geschwindigkeit bei tausenden Notizen; das Aussehen der gerenderten Überschriften, Listen und Tabellen auf dem Papier (hier nur DOM und Modell, kein Bild);
//    dass «Gross öffnen» auf einem kleineren Fenster (< 1280 px) brauchbar bleibt; Tastaturbedienung und Fokusreihenfolge im grossen Fenster; dass ⌘Z mit der echten Tastatur dasselbe tut wie LW.rueckgaengig().
//  - Die Attrappe kennt kein realpath und keine Verknüpfungen; die Schutzprüfungen von V.lese gegen «..» und Verknüpfungen werden hier nicht gemessen.
//  - Callouts und Einbettungen «wie heute weglassen» (Ziel 1) hat kein Ja/Nein-Kriterium und wird nicht gemessen. Ebenso nicht: Ziel 7 (UX-04 ist nicht Teil des Pakets),
//    «Breite um 900 px» über die Untergrenze 880 hinaus, die Aussage «der Reiter bleibt wie er ist» (nur gezählt über den Knopfzähler in U3a-4) und «gebaut aus DOM-Elementen, nie aus innerHTML»
//    (das ist Quelltext; ersatzweise prüft U3a-1 die Maskierung am Ergebnis).
//  - Dass Vorschau und Einfügen «dieselben Blöcke» zeigen (Ziel 3, eine Quelle) wird nur indirekt gemessen (U3a-2 und U3a-5 am selben Beispiel), nicht Block für Block verglichen.
//  - Die Prüfung läuft im Modus «Bearbeiten» eines neuen, leeren Dokuments (Art «Dokument»); Präsentation, Lernpfad und geschützte Dokumente nicht.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ZIEL = path.resolve(__dirname, '..', '..');

function playwright() {
  try { return require(path.join(ZIEL, 'tests', 'node_modules', 'playwright')); } catch (e) { /* weiter */ }
  return require('playwright');
}

/* ---------- Ziel: URL, Datei oder gebautes neu/index.html (wie pruef-f2.js) ---------- */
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
async function ziel() {
  const arg = process.argv[2];
  if (arg && /^https?:\/\//.test(arg)) return { url: arg, close() {}, bau: 'URL ' + arg };
  let wurzel, name = 'index.html', bau;
  if (arg) {
    const f = path.resolve(arg);
    if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
  } else {
    if (process.env.LW_KEIN_BAU !== '1') require('child_process').execFileSync('python3', ['-I', path.join(ZIEL, 'bauen.py')], { cwd: ZIEL, stdio: ['ignore', 'ignore', 'inherit'] });
    wurzel = path.join(ZIEL, 'neu'); bau = 'neu/index.html';
  }
  const s = await dienen(wurzel);
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* ---------- Die Vault-Attrappe (läuft in der Seite vor allen Skripten) ---------- */
const NOTIZ_HYGIENE = [
  '---', 'tags: [hygiene]', '---',
  '# Hygienekette', '', 'Einleitung zur Kette mit **wichtigem** Hinweis.', '',
  '## Händehygiene', '', 'Vor dem Start die Hände befeuchten & trocknen.', '',
  '- Erstens zuerst A', '- Zweitens dann B', '',
  '| Schritt | Dauer |', '|---|---|', '| Einreiben | 30 s |', '| Spülen | 10 s |', ''
].join('\n');
const NOTIZ_PFLEGE = ['# Pflegeprozess', '', 'Die Pflege beginnt mit dem Einreiben der Haut und endet mit der Dokumentation.', ''].join('\n');
const DATEIEN = {
  '~/Desktop/BFS/BFS/Hygiene/Hygienekette.md': NOTIZ_HYGIENE,
  '~/Desktop/BFS/BFS/Pflege/Pflegeprozess.md': NOTIZ_PFLEGE
};
const ORDNER_LEER = ['~/Desktop/BFS/Didaktik', '~/Desktop/BFS/BKU1'];

const ATTRAPPE = cfg => {
  const FS = window.__fs = {};                       // Pfad -> Text (alles, was gelesen oder geschrieben wird)
  const MT = {};                                      // Pfad -> Änderungszeit
  const DIRS = new Set(cfg.ordner);
  Object.keys(cfg.dateien).forEach(p => { FS[p] = cfg.dateien[p]; MT[p] = 1700000000000; });
  const eltern = p => { const t = p.split('/'); const o = []; for (let i = 1; i < t.length; i++) o.push(t.slice(0, i).join('/')); return o; };
  const istOrdner = p => DIRS.has(p) || Object.keys(FS).some(f => f.indexOf(p + '/') === 0) || [...DIRS].some(d => d.indexOf(p + '/') === 0);
  const fehlt = p => Object.assign(new Error('ENOENT: no such file or directory, ' + p), { code: 'ENOENT' });
  const info = p => {
    if (p in FS) return { isFile: true, isDirectory: false, isSymbolicLink: false, size: String(FS[p]).length, mtimeMs: MT[p] || 1 };
    if (istOrdner(p)) return { isFile: false, isDirectory: true, isSymbolicLink: false, size: 0, mtimeMs: 1 };
    throw fehlt(p);
  };
  const fs = {
    stat: async p => info(p), lstat: async p => info(p),
    exists: async p => p in FS || istOrdner(p),
    readFile: async p => { if (!(p in FS)) throw fehlt(p); return FS[p]; },
    writeFile: async (p, t) => { FS[p] = typeof t === 'string' ? t : String(t); MT[p] = Date.now(); },
    rename: async (a, b) => { if (!(a in FS)) throw fehlt(a); FS[b] = FS[a]; MT[b] = Date.now(); delete FS[a]; },
    rm: async p => { delete FS[p]; },
    mkdir: async p => { DIRS.add(p); },
    readdir: async d => {
      if (!istOrdner(d)) throw fehlt(d);
      const aus = new Map();
      Object.keys(FS).concat([...DIRS]).forEach(p => {
        if (p.indexOf(d + '/') !== 0) return;
        const rest = p.slice(d.length + 1), n = rest.split('/')[0], ordner = rest.indexOf('/') >= 0 || (!(p in FS));
        if (!aus.has(n) || ordner) aus.set(n, { name: n, isFile: !ordner, isDirectory: ordner, isSymbolicLink: false });
      });
      return [...aus.values()];
    }
  };
  const desktop = { fs, permissions: { state: async () => 'granted', request: async () => ({ 'full-access': 'granted' }) } };
  window.claude = { use: async n => (n === 'desktop' ? desktop : null) };
};

/* ---------- Seite öffnen (eigener Browser-Kontext je Kriterium, Fenster 1280 x 800) ---------- */
const JS_ALLE = [];   // Zusatzzeile «U3a-JS»: alle pageerror über alle Kontexte und Kriterien, mit Ort
let AKTUELL = 'Start';
async function oeffne(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await ctx.addInitScript(ATTRAPPE, { dateien: DATEIEN, ordner: ORDNER_LEER });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 300); t.jsFehler.push(x); JS_ALLE.push({ ort: AKTUELL, text: x }); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  t.bereit = () => t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  await page.goto(url, { waitUntil: 'load' });
  await t.bereit();
  return t;
}
const lage = (was) => { throw new Error('Lage nicht hergestellt: ' + was); };

/* Neues leeres Dokument über die Oberfläche (Dialog «Neues Dokument»), Schreibmarke in den ersten Absatz */
async function neuesDokument(t, titel) {
  const p = t.page;
  if (await t.lw(() => LW.zustand.ansicht !== 'bibliothek')) await t.lw(() => (LW.zeigeAnsicht || LW.zeige)('bibliothek'));
  await p.getByRole('button', { name: 'Neues Dokument' }).first().click();
  await p.getByPlaceholder('z. B. Arbeitsblatt Hygiene').fill(titel);
  await p.getByRole('button', { name: 'Anlegen' }).click();
  await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && document.querySelector('#lw-seiten [contenteditable="true"]'))
    .catch(() => lage('neues Dokument kam nicht im Editor an'));
  await caret(t);
}
async function caret(t) {
  const a = t.page.locator('#lw-seiten [contenteditable="true"]').first();
  await a.click();
  if (!(await t.lw(() => (document.querySelector('#lw-seiten [contenteditable="true"]').textContent || '').length))) await t.page.keyboard.insertText('Anfang');
  await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } })
    .catch(() => lage('keine Schreibmarke im Text'));
}

/* In der Seite: alle Blöcke des Dokuments als Schnappschuss */
const BLOECKE = () => {
  const o = [];
  LW.dossier.jederBlockAlle(LW.zustand.doc, b => {
    const e = { id: b.id, typ: b.typ, vorlage: b.vorlage || null, liste: !!b.liste, html: b.html || '', text: b.typ === 'absatz' ? LW.textAus(b.html || '') : '', fassung: Object.prototype.hasOwnProperty.call(b, 'fassung') };
    if (b.typ === 'tabelle') {
      e.kopfzeilen = b.kopfzeilen; e.zeilen = (b.zeilen || []).length; e.spalten = (b.zeilen && b.zeilen[0] || []).length;
      e.zellen = (b.zeilen || []).map(z => z.map(c => LW.textAus(c.html || '')));
      e.zellFassung = (b.zeilen || []).some(z => z.some(c => Object.prototype.hasOwnProperty.call(c, 'fassung')));
    }
    o.push(e);
  });
  return o;
};

/* Reiter «Vaults» öffnen und suchen. Wartet, bis der (Attrappen-)Vault gelesen ist und Treffer da sind. */
async function vaultOeffnen(t, suche) {
  await t.lw(q => { LW.vault.oeffne(q); }, suche);
  await t.warte(() => LW.vault.stand().dateien >= 2 && !LW.vault.stand().laeuft, null, 30000)
    .catch(async () => { const s = await t.lw(() => ({ st: LW.vault.stand(), grund: LW.vault.grund() })); lage('Vault-Attrappe wurde nicht eingelesen: ' + JSON.stringify(s)); });
  await listeSicher(t);
}
const HYG = '#lw-panel .lw-vp-eintrag';
/* Die Leiste zeichnet ihr Blatt bei jeder Auswahländerung im Text neu (17-panel.js, zeichnePanel; verzögert um 90 ms). Der Vault-Reiter baut dabei in ein noch
   nicht eingehängtes Blatt; sein aktualisiere() findet die Liste dann «nicht lebendig» (lebt(), 31-vault-suche.js) und zeichnet nichts: Liste und Vorschau bleiben leer,
   bis etwas anderes aktualisiere() auslöst (gemessen auf main, nicht jedes Mal; Fund siehe Bericht). Damit die Prüfung davon nicht abhängt, stösst listeSicher() den
   Reiter über den bestehenden Befehl «vault.neu-einlesen» an (ruft am Ende aktualisiere()); die Messung selbst bleibt unberührt. */
async function listeSicher(t) {
  for (let i = 0; i < 6; i++) {
    const da = await t.warte(() => document.querySelectorAll('#lw-panel .lw-vp-eintrag').length >= 1, null, 1500).then(() => true, () => false);
    if (da) return;
    await t.lw(() => { LW.fuehreAus('vault.neu-einlesen'); });
    await t.warte(() => !LW.vault.stand().laeuft, null, 15000);
  }
  lage('Trefferliste im Reiter blieb leer (auch nach erneutem Zeichnen)');
}
/* Treffer «Hygienekette» wählen, danach wieder in den Text klicken (Schreibmarke zurück; die Wahl bleibt im Modul gemerkt) */
async function trefferWaehlen(t) {
  for (let i = 0; i < 5; i++) {
    await listeSicher(t);
    await t.page.locator(HYG, { hasText: 'Hygienekette' }).first().click({ timeout: 5000 }).catch(() => { /* Blatt wurde gerade neu gezeichnet: nochmals */ });
    if (await t.warte(() => document.querySelectorAll('#lw-panel .lw-vp-eintrag[aria-selected=true]').length === 1 && /Händehygiene/.test((document.querySelector('#lw-panel') || {}).innerText || ''), null, 1500).then(() => true, () => false)) return;
  }
  lage('Vorschau von «Hygienekette › Händehygiene» erschien nicht');
}
async function trefferWaehlenUndCaret(t) {
  await trefferWaehlen(t);
  await t.lw(() => { const b = document.querySelector('#lw-panel .lw-panel-blatt'); if (b) b.setAttribute('data-alt', '1'); });
  await t.page.locator('#lw-seiten [contenteditable="true"]').first().click();
  await t.warte(() => { try { return LW.editor.auswahl().blockIds.length > 0; } catch (e) { return false; } });
  await t.warte(() => { const b = document.querySelector('#lw-panel .lw-panel-blatt'); return b && !b.hasAttribute('data-alt'); }, null, 2500).catch(() => { /* kein Neuzeichnen: auch gut */ });
  await listeSicher(t);
  await t.warte(() => document.querySelectorAll('#lw-panel .lw-vp-eintrag[aria-selected=true]').length === 1 && /Händehygiene/.test((document.querySelector('#lw-panel') || {}).innerText || ''), null, 10000)
    .catch(async () => lage('Treffer blieb nach dem Klick in den Text nicht gewählt: ' + JSON.stringify(await t.lw(() => ({ reiter: LW.panelAktuell(), eintraege: document.querySelectorAll('#lw-panel .lw-vp-eintrag').length, q: (document.getElementById('lw-vp-suche') || {}).value, gewaehlt: document.querySelectorAll('#lw-panel .lw-vp-eintrag[aria-selected=true]').length })))));
}
/* Einfüge-Lage herstellen: Dokument, Reiter, Suche, Treffer, Schreibmarke. Gibt den Schnappschuss vorher zurück. */
async function einfuegeLage(t, titel) {
  await neuesDokument(t, titel);
  await vaultOeffnen(t, 'Einreiben');
  await trefferWaehlenUndCaret(t);
  return schnappschuss(t);
}
const BLOECKE_SRC = BLOECKE.toString();
const schnappschuss = t => t.lw(src => ({ bloecke: new Function('return (' + src + ')')()(), verlauf: LW.verlaufStand() }), BLOECKE_SRC);

/* ================= U3a-1 Modell-Test ================= */
async function u3a_1(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const r = await t.lw(() => {
      const V = LW.vault, o = { gibt: typeof V.mdZuBloecken === 'function' };
      if (!o.gibt) return o;
      const liste = x => (Array.isArray(x) ? x : (x && x.bloecke) || null);
      const txt = b => LW.textAus(b.html || '');
      const a = liste(V.mdZuBloecken('## Titel\n\n- A\n- B\n\n| x | y |\n|---|---|\n| 1 | 2 |'));
      o.n = a ? a.length : null;
      if (a) {
        o.arten = a.map(b => b.typ + (b.vorlage ? ':' + b.vorlage : '') + (b.liste ? '+liste' : ''));
        o.kopf = !!(a[0] && a[0].typ === 'absatz' && a[0].vorlage === 'u2' && txt(a[0]) === 'Titel');
        o.liste = !!(a[1] && a[2] && a[1].typ === 'absatz' && a[2].typ === 'absatz' && a[1].liste && a[2].liste && txt(a[1]) === 'A' && txt(a[2]) === 'B');
        const tb = a[3];
        o.tabelle = !!(tb && tb.typ === 'tabelle' && tb.kopfzeilen === 1 && tb.zeilen && tb.zeilen.length === 2 && tb.zeilen.every(zl => zl.length === 2));
        o.zellen = tb && tb.zeilen ? JSON.stringify(tb.zeilen.map(zl => zl.map(c => LW.textAus(c.html || '')))) : null;
      }
      const f = liste(V.mdZuBloecken('## <b>x</b> & <script>a()</script>\n\n- <img src=x onerror=1> & z <i>q</i>\n\n| <i>a</i> | & |\n|---|---|\n| <script>b</script> | 2 |'));
      let alle = '';
      (f || []).forEach(b => { alle += (b.html || ''); (b.zeilen || []).forEach(zl => zl.forEach(c => { alle += (c.html || ''); })); });
      o.fremdLaenge = alle.length;
      const fremdeTags = (alle.match(/<\/?[a-zA-Z][^>]*>/g) || []).filter(x => !/^<\/?(b|i|br|strong|em)>$/i.test(x));
      o.fremdeTags = fremdeTags.slice(0, 4);
      o.roheSpitze = /<(?!\/?(b|i|br|strong|em)>)/i.test(alle.replace(/&lt;|&gt;|&amp;/g, ''));
      o.maskiert = /&lt;script&gt;/.test(alle) && /&amp;/.test(alle);
      const fk = liste(V.mdZuBloecken('Ein **fett** und *kursiv* Wort'));
      o.fettKursiv = fk && fk[0] ? /<b>fett<\/b>/.test(fk[0].html) && /<i>kursiv<\/i>/.test(fk[0].html) : null;
      return o;
    });
    if (!r.gibt) return { ok: false, text: 'LW.vault.mdZuBloecken fehlt (typeof ≠ function)' };
    const ok = r.n === 4 && r.kopf && r.liste && r.tabelle && !r.fremdeTags.length && !r.roheSpitze && r.maskiert;
    return { ok, text: 'Blöcke ' + r.n + ' (' + (r.arten || []).join(', ') + '); u2 «Titel» ' + (r.kopf ? 'ja' : 'nein') + ', Liste A/B ' + (r.liste ? 'ja' : 'nein') + ', Tabelle 2x2 kopfzeilen 1 ' + (r.tabelle ? 'ja' : 'nein') + (r.zellen ? ' ' + r.zellen : '') +
      '; Maskierung: fremde Tags ' + (r.fremdeTags.length ? JSON.stringify(r.fremdeTags) : 'keine') + ', «&lt;script&gt;» und «&amp;» ' + (r.maskiert ? 'vorhanden' : 'fehlen') + '; Zusatz fett/kursiv→b/i: ' + r.fettKursiv };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-2 Einfügen ================= */
async function einfuegenLauf(t, knopfName) {
  const vor = await einfuegeLage(t, 'U3a Einfügen');
  const klick = t.page.locator('#lw-panel').getByRole('button', { name: knopfName }).first();
  if (!(await klick.count())) lage('Knopf «' + knopfName + '» nicht im Reiter');
  await klick.click();
  await t.warte(v => LW.verlaufStand().rueck > v, vor.verlauf.rueck, 15000).catch(() => { });
  const nach = await schnappschuss(t);
  const alt = new Set(vor.bloecke.map(b => b.id));
  return { vor, nach, neu: nach.bloecke.filter(b => !alt.has(b.id)) };
}
async function u3a_2(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const { vor, nach, neu } = await einfuegenLauf(t, 'An der Schreibmarke einfügen');
    const u2 = neu.filter(b => b.typ === 'absatz' && b.vorlage === 'u2' && /Händehygiene/.test(b.text));
    const li = neu.filter(b => b.typ === 'absatz' && b.liste);
    const tb = neu.filter(b => b.typ === 'tabelle');
    const alt = neu.filter(b => /<strong>/i.test(b.html) || /^•\s/.test(b.text));
    const textListe = li.map(b => b.text).join(' | ');
    const titel = nach.verlauf.letzter;
    const inhaltOk = u2.length === 1 && li.length === 2 && /Erstens zuerst A/.test(li[0].text) && /Zweitens dann B/.test(li[1].text) && tb.length === 1 && tb[0].zeilen >= 2 && tb[0].kopfzeilen === 1 && !alt.length;
    let zurueck = null;
    await t.lw(() => { LW.rueckgaengig(); });
    const danach = (await schnappschuss(t)).bloecke.map(b => b.id);
    zurueck = JSON.stringify(danach) === JSON.stringify(vor.bloecke.map(b => b.id));
    const ok = inhaltOk && titel === 'Vault-Text einfügen' && zurueck;
    return { ok, text: 'neue Blöcke ' + neu.length + ' [' + neu.map(b => b.typ + (b.vorlage ? ':' + b.vorlage : '') + (b.liste ? '+liste' : '')).join(', ') + ']; u2 «Händehygiene» ' + u2.length + ', Listenabsätze ' + li.length + (textListe ? ' («' + textListe + '»)' : '') +
      ', Tabellen ' + tb.length + (tb[0] ? ' (' + tb[0].zeilen + 'x' + tb[0].spalten + ', kopfzeilen ' + tb[0].kopfzeilen + ')' : '') + '; flache Absätze mit <strong>/«• » ' + alt.length + '; letzter Rückgängig-Schritt «' + titel + '» (erwartet «Vault-Text einfügen»); 1 x Rückgängig stellt Ausgangslage her: ' + (zurueck ? 'ja' : 'nein') };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-3 Zitat ================= */
async function u3a_3(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const { nach, neu } = await einfuegenLauf(t, 'Als Zitat einfügen');
    const zit = neu.filter(b => b.typ === 'absatz' && b.vorlage === 'zitat' && /Einreiben/.test(b.text));
    const quelle = neu.filter(b => b.typ === 'absatz' && /^Vault: Hygienekette/.test(b.text));
    const fremd = neu.filter(b => b.typ === 'tabelle' || (b.typ === 'absatz' && (b.vorlage === 'u2' || b.liste)));
    const titel = nach.verlauf.letzter;
    const ok = zit.length >= 1 && quelle.length === 1 && !fremd.length && titel === 'Zitat einfügen';
    return { ok, text: 'neue Blöcke ' + neu.length + ' [' + neu.map(b => b.typ + (b.vorlage ? ':' + b.vorlage : '')).join(', ') + ']; Zitat-Absätze mit Vault-Text ' + zit.length + ', Quellenzeile «' + (quelle[0] ? quelle[0].text.slice(0, 70) : 'fehlt') + '», u2/Liste/Tabelle ' + fremd.length + '; letzter Rückgängig-Schritt «' + titel + '» (erwartet «Zitat einfügen»)' };
  } finally { await t.ctx.close(); }
}

/* ---- gemeinsame Messung: Reiter mit gewähltem Treffer (ohne Dokument-Caret, zum Messen von Oberfläche) ---- */
async function reiterLage(t, titel) {
  await neuesDokument(t, titel);
  await vaultOeffnen(t, 'Einreiben');
  await trefferWaehlen(t);
}
/* Zahl der Knöpfe im Reiter «Vaults» ohne Treffer-Einträge und ohne Reiter-Umschalter (role=tab), und die Gross-Knöpfe */
const KNOEPFE = () => {
  const p = document.querySelector('#lw-panel');
  const alle = Array.prototype.slice.call(p.querySelectorAll('button, [role=button]')).filter(b => !b.closest('[role=tablist], #lw-panel-reiter, .lw-panel-reiter') && b.getAttribute('role') !== 'tab' && !b.classList.contains('lw-vp-eintrag') && b.getAttribute('role') !== 'option');
  const name = b => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
  const gross = alle.filter(b => /gro(ss|ß)\s*öffnen/i.test(name(b)));
  return { anzahl: alle.length, namen: alle.map(name), gross: gross.length };
};
const GRUND_KNOEPFE = 13;   // gemessen auf main (6cde001): 2 Leistenknöpfe «Rechten Bereich fixieren/zuklappen», 4 Vault-Pillen, Neu einlesen, Ordner ändern, Abbrechen (verborgen), 2 Umfang-Pillen, 2 Einfügeknöpfe

/* ================= U3a-4 «Gross öffnen» ================= */
async function u3a_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await reiterLage(t, 'U3a Gross');
    const k = await t.lw((src) => new Function('return (' + src + ')')()(), KNOEPFE.toString());
    const sichtbarOhneGross = k.anzahl - k.gross;
    const knopfOk = k.gross === 1;
    let fenster = null;
    if (knopfOk) {
      await t.page.locator('#lw-panel').getByRole('button', { name: /gro(ss|ß)\s*öffnen/i }).first().click();
      const da = await t.warte(() => !!document.querySelector('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option], [role=dialog] input[type=search]'), null, 8000).then(() => true).catch(() => false);
      if (da) {
        if (!(await t.lw(() => document.querySelectorAll('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]').length))) {
          const sf = t.page.locator('[role=dialog] input[type=search]').first();
          if (await sf.count()) { await sf.fill('Einreiben'); await t.warte(() => document.querySelectorAll('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]').length >= 1, null, 8000).catch(() => { }); }
        }
        const treffer = t.page.locator('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]', { hasText: 'Hygienekette' }).first();
        if (await treffer.count()) { await treffer.click(); await t.warte(() => /Händehygiene/.test((document.querySelector('[role=dialog]') || {}).innerText || ''), null, 8000).catch(() => { }); }
      }
      fenster = await t.lw(() => {
        const d = document.querySelector('[role=dialog]');
        if (!d) return null;
        const r = d.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
        const finde = re => Array.prototype.slice.call(d.querySelectorAll('button, [role=button]')).filter(b => re.test((b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim()))[0] || null;
        const lage = b => {
          if (!b) return null;
          const q = b.getBoundingClientRect(), mx = q.left + q.width / 2, my = q.top + q.height / 2, top = document.elementFromPoint(mx, my);
          return { drin: q.top >= 0 && q.left >= 0 && q.bottom <= H && q.right <= W && q.width > 0 && q.height > 0, frei: !!top && (top === b || b.contains(top)), unten: Math.round(q.bottom), hoehe: Math.round(q.height) };
        };
        return {
          breite: Math.round(r.width), fensterBreite: W, fensterHoehe: H,
          eintraege: d.querySelectorAll('.lw-vp-eintrag, [role=option]').length,
          vorschau: /Hygienekette/.test(d.innerText) && /Händehygiene/.test(d.innerText),
          einfuegen: lage(finde(/An der Schreibmarke einfügen/)), zitat: lage(finde(/Als Zitat einfügen/))
        };
      });
    }
    const f = fenster;
    const knoepfeOk = sichtbarOhneGross === GRUND_KNOEPFE;
    const einf = f && f.einfuegen, zit = f && f.zitat;
    const ok = knopfOk && knoepfeOk && !!f && f.breite >= 880 && f.eintraege >= 1 && f.vorschau && !!einf && !!zit && einf.drin && einf.frei && zit.drin && zit.frei;
    return { ok, text: 'Knöpfe «Gross öffnen» im Reiter: ' + k.gross + ' (erwartet 1); übrige Knöpfe im Reiter ' + sichtbarOhneGross + ' (Grundwert main ' + GRUND_KNOEPFE + ', also ' + (sichtbarOhneGross - GRUND_KNOEPFE) + ' neu ausser «Gross öffnen»); ' +
      (f ? 'Fenster ' + f.breite + ' px breit bei ' + f.fensterBreite + 'x' + f.fensterHoehe + ' (>= 880), Treffer ' + f.eintraege + ', Vorschau mit Notiz ' + (f.vorschau ? 'ja' : 'nein') + ', «An der Schreibmarke einfügen» ' + (einf ? (einf.drin ? 'im Sichtbereich' : 'AUSSERHALB') + (einf.frei ? '' : ', verdeckt') + ' (Unterkante ' + einf.unten + ')' : 'fehlt') +
        ', «Als Zitat einfügen» ' + (zit ? (zit.drin ? 'im Sichtbereich' : 'AUSSERHALB') + (zit.frei ? '' : ', verdeckt') : 'fehlt') : knopfOk ? 'kein Dialogfenster nach dem Klick' : 'Fenster nicht geöffnet (kein Knopf)') + '; übrige Knöpfe: ' + k.namen.filter(n => !/gro(ss|ß)\s*öffnen/i.test(n)).join(' / ') };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-5 Vorschau im Fenster ================= */
const VORSCHAU_MESSEN = (wurzelSel) => {
  const d = document.querySelector(wurzelSel);
  if (!d) return { da: false };
  const tab = d.querySelector('table');
  const listeSel = '[role=listbox], .lw-vp-eintrag, [role=option]';
  let v = tab || d.querySelector('h2, h3, ul');
  if (!v) return { da: true, tabelle: false, vorschau: false };
  while (v.parentElement && v.parentElement !== d && !v.parentElement.querySelector(listeSel)) v = v.parentElement;
  const koepfe = Array.prototype.slice.call(v.querySelectorAll('h1,h2,h3,h4')).map(h => h.textContent.trim());
  const text = v.innerText || '';
  return { da: true, tabelle: !!v.querySelector('table'), ueberschrift: koepfe.indexOf('Händehygiene') >= 0, koepfe: koepfe.slice(0, 4), li: v.querySelectorAll('ul li').length, rohHash: /## /.test(text), rohPipe: / \| /.test(text), text: text.replace(/\s+/g, ' ').slice(0, 100) };
};
async function u3a_5(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await reiterLage(t, 'U3a Vorschau');
    const reiter = await t.lw(src => new Function('return (' + src + ')')()('#lw-panel'), VORSCHAU_MESSEN.toString());
    const reiterText = 'Reiter: Überschrift ' + (reiter.ueberschrift ? 'ja' : 'nein') + ', li ' + (reiter.li || 0) + ', table ' + (reiter.tabelle ? 'ja' : 'nein') + ', «## » ' + (reiter.rohHash ? 'ja' : 'nein') + ', « | » ' + (reiter.rohPipe ? 'ja' : 'nein');
    const knopf = t.page.locator('#lw-panel').getByRole('button', { name: /gro(ss|ß)\s*öffnen/i }).first();
    if (!(await knopf.count())) return { ok: false, text: 'kein Knopf «Gross öffnen», also kein Fenster; ' + reiterText };
    await knopf.click();
    await t.warte(() => !!document.querySelector('[role=dialog]'), null, 8000).catch(() => { });
    if (await t.lw(() => !!document.querySelector('[role=dialog]'))) {
      if (!(await t.lw(() => document.querySelectorAll('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]').length))) {
        const sf = t.page.locator('[role=dialog] input[type=search]').first();
        if (await sf.count()) { await sf.fill('Einreiben'); await t.warte(() => document.querySelectorAll('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]').length >= 1, null, 8000).catch(() => { }); }
      }
      const treffer = t.page.locator('[role=dialog] .lw-vp-eintrag, [role=dialog] [role=option]', { hasText: 'Hygienekette' }).first();
      if (await treffer.count()) { await treffer.click(); await t.warte(() => /Händehygiene/.test((document.querySelector('[role=dialog]') || {}).innerText || ''), null, 8000).catch(() => { }); }
    }
    const f = await t.lw(src => new Function('return (' + src + ')')()('[role=dialog]'), VORSCHAU_MESSEN.toString());
    if (!f.da) return { ok: false, text: 'kein Dialogfenster nach «Gross öffnen»; ' + reiterText };
    const ok = f.ueberschrift && f.li >= 2 && f.tabelle && !f.rohHash && !f.rohPipe;
    return { ok, text: 'Fenster: Überschrift «Händehygiene» ' + (f.ueberschrift ? 'ja' : 'nein') + ' (h-Texte ' + JSON.stringify(f.koepfe || []) + '), ul/li ' + (f.li || 0) + ', table ' + (f.tabelle ? 'ja' : 'nein') + ', «## » im Text ' + (f.rohHash ? 'ja' : 'nein') + ', « | » im Text ' + (f.rohPipe ? 'ja' : 'nein') + '; ' + reiterText };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-6 Breite von #lw-panel ================= */
async function u3a_6(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await neuesDokument(t, 'U3a Breite');
    const breite = () => t.lw(() => { const p = document.querySelector('#lw-panel'); if (!p) return null; const r = p.getBoundingClientRect(); return { b: r.width, sichtbar: r.width > 0 && r.height > 0, vp: window.innerWidth }; });
    const start = await breite();
    if (!start) lage('#lw-panel nicht im DOM');
    if (!start.sichtbar) lage('#lw-panel ist beim Start nicht sichtbar (Breite 0)');
    await vaultOeffnen(t, 'Einreiben');
    const reiter = await breite();
    let gross = null;
    const knopf = t.page.locator('#lw-panel').getByRole('button', { name: /gro(ss|ß)\s*öffnen/i }).first();
    if (await knopf.count()) { await knopf.click(); await t.warte(() => !!document.querySelector('[role=dialog]'), null, 8000).catch(() => { }); gross = await breite(); }
    const ok = Math.abs(start.b - 190) <= 0.5;
    return { ok, text: '#lw-panel beim Start ' + start.b + ' px (erwartet 190); nach Öffnen des Reiters ' + reiter.b + ' px; bei offenem grossen Fenster ' + (gross ? gross.b + ' px' : 'kein Fenster') };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-7 Vorschau ohne Schatten und Hintergrund, Galerie behält ihn ================= */
async function u3a_7(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await reiterLage(t, 'U3a Kollision');
    const v = await t.lw(() => {
      const p = document.querySelector('#lw-panel');
      const kand = Array.prototype.slice.call(p.querySelectorAll('[class]')).filter(e => /vorschau/i.test(e.className) && !/kachel/i.test(e.className) && /Händehygiene/.test(e.textContent));
      if (!kand.length) return { gefunden: false };
      const e = kand[kand.length - 1], c = getComputedStyle(e);
      return { gefunden: true, klasse: String(e.className), schatten: c.boxShadow, hg: c.backgroundColor, padding: c.paddingTop, trifft68b: e.matches('.lw-vp-vorschau') };
    });
    if (!v.gefunden) lage('kein Vorschau-Element im Reiter gefunden (Klassenname mit «vorschau», enthält den Abschnittstext)');
    const transparent = /^rgba\(\s*0,\s*0,\s*0,\s*0\s*\)$|^transparent$/.test(v.hg);
    // Galerie «Mit Vorschau wählen …» / Vorlagen und Designsysteme: «Grosse Vorschau»
    await t.lw(() => { LW.fuehreAus('vorlagenpaket.zeigen'); });
    await t.warte(() => !!document.querySelector('aside.lw-vp-vorschau'), null, 15000).catch(() => lage('Vorlagen-Galerie (Befehl vorlagenpaket.zeigen) zeigte keine «Grosse Vorschau»'));
    const g = await t.lw(() => { const a = document.querySelector('aside.lw-vp-vorschau'), c = getComputedStyle(a); return { schatten: c.boxShadow, hg: c.backgroundColor, padding: c.paddingTop }; });
    const ok = v.schatten === 'none' && transparent && g.schatten !== 'none';
    return { ok, text: 'Vault-Vorschau im Reiter (Klasse «' + v.klasse + '», trifft .lw-vp-vorschau von 68b: ' + (v.trifft68b ? 'ja' : 'nein') + '): box-shadow «' + v.schatten.slice(0, 40) + '», background-color «' + v.hg + '», padding-top ' + v.padding + '; Galerie-Vorschau: box-shadow «' + g.schatten.slice(0, 40) + '» (muss nicht none sein), background «' + g.hg + '», padding-top ' + g.padding };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-8 Pillen mindestens 24 px ================= */
async function u3a_8(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await reiterLage(t, 'U3a Pillen');
    for (let i = 0; i < 4 && !(await t.warte(() => document.querySelectorAll('.lw-vp-pillen--klein .lw-vp-pille').length > 0, null, 1500).then(() => true, () => false)); i++) await trefferWaehlen(t);
    const r = await t.lw(() => {
      const l = Array.prototype.slice.call(document.querySelectorAll('.lw-vp-pillen--klein .lw-vp-pille'));
      return { n: l.length, mh: l.map(e => getComputedStyle(e).minHeight), h: l.map(e => Math.round(e.getBoundingClientRect().height * 10) / 10), namen: l.map(e => e.textContent.trim()) };
    });
    if (!r.n) lage('keine Pillen in .lw-vp-pillen--klein gefunden (Vorschau mit gewähltem Treffer fehlt)');
    const ok = r.mh.every(m => parseFloat(m) >= 24);
    return { ok, text: r.n + ' Pillen (' + r.namen.join(', ') + '), min-height berechnet ' + r.mh.join(', ') + ' (erwartet >= 24px), gerenderte Höhe ' + r.h.join(', ') + ' px' };
  } finally { await t.ctx.close(); }
}

/* ================= U3a-9 kein fassung-Feld ================= */
async function u3a_9(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const { nach, neu } = await einfuegenLauf(t, 'An der Schreibmarke einfügen');
    if (!neu.length) return { ok: false, text: 'Es wurde nichts eingefügt (keine neuen Blöcke); Rückgängig-Schritt «' + nach.verlauf.letzter + '»' };
    const mit = neu.filter(b => b.fassung || b.zellFassung);
    return { ok: mit.length === 0, text: neu.length + ' neue Blöcke [' + neu.map(b => b.typ + (b.vorlage ? ':' + b.vorlage : '')).join(', ') + '], davon mit Feld «fassung» (Block oder Tabellenzelle): ' + mit.length };
  } finally { await t.ctx.close(); }
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['U3a-1', 'UX-03', 'Modell-Test mdZuBloecken: u2, Liste, Tabelle, Maskierung', u3a_1],
  ['U3a-2', 'UX-03', 'Einfügen mit echten Blöcken, Schritt «Vault-Text einfügen», 1 x Rückgängig', u3a_2],
  ['U3a-3', 'UX-03', 'Als Zitat einfügen wie vorher', u3a_3],
  ['U3a-4', 'UX-03', 'Ein neuer Knopf «Gross öffnen», Fenster >= 880 px, Einfügeknöpfe sichtbar', u3a_4],
  ['U3a-5', 'UX-03', 'Vorschau im Fenster gerendert (Überschrift, Liste, Tabelle)', u3a_5],
  ['U3a-6', 'UX-03', 'Breite #lw-panel beim Start 190 px', u3a_6],
  ['U3a-7', 'UX-07', 'Vault-Vorschau ohne Schatten/Hintergrund aus 68b, Galerie unberührt', u3a_7],
  ['U3a-8', 'SOLL-05', 'Kleine Pillen min-height >= 24 px', u3a_8],
  ['U3a-9', 'UX-03', 'Eingefügter Text ohne Feld «fassung»', u3a_9]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  let z, browser, rot = 0, fehler = 0, gelaufen = 0;
  try {
    z = await ziel();
    console.log('Abnahme U3a gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, fund, name, fn] of KRITERIEN) {
      if (nur.length && nur.indexOf(nr) < 0) continue;
      const s = Date.now(); gelaufen++; AKTUELL = nr;
      try {
        const r = await fn(browser, z);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + fund + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        fehler++;
        console.log('FEHLER ' + nr + ' ' + fund + ' ' + name + ' | ' + String(e && e.message || e).split('\n')[0].slice(0, 300));
      }
    }
  } catch (e) {
    fehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  const jsOk = JS_ALLE.length === 0; if (!jsOk) rot++; gelaufen++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U3a-JS Zusatz: 0 pageerror über den ganzen Lauf | ' + JS_ALLE.length + ' pageerror' + (JS_ALLE.length ? ' (erste drei: ' + JS_ALLE.slice(0, 3).map(x => '[' + x.ort + '] ' + x.text.split('\n')[0].slice(0, 160)).join(' || ') + ')' : '') + '; absichtlich provozierte Fehler: keine (das Skript löst keinen aus)');
  const code = fehler ? 2 : rot ? 1 : 0;
  console.log((code === 0 ? 'BESTANDEN: alle ' + gelaufen + ' Prüfzeilen grün' : code === 1 ? 'NICHT BESTANDEN: ' + rot + ' von ' + gelaufen + ' Prüfzeilen ROT' : 'PRÜFUNG GESCHEITERT: ' + fehler + ' technische(r) Fehler' + (rot ? ', ' + rot + ' ROT' : '')) +
    ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(code);
})();

// Abnahmeprüfung für Paket U4 (docs/SPEC-runde-2.md, Abschnitt «Paket `U4`: Claude-Reiter, freier Auftrag und Kästen im Kontext»):
// die Ja/Nein-Prüfkriterien am gebauten Programm, gemessen am ERGEBNIS im Browser (nicht am Quelltext).
// Ausgabe je Prüfzeile:  «ok   U4-n <Fund-Nr.> <Kurztitel> | <Messwerte>»  oder  «ROT  …».  Am Ende «BESTANDEN: alle N Prüfzeilen grün»
// bzw. «NICHT BESTANDEN: x von N ROT». Exit 0 = alle grün, 1 = mindestens eine ROT (oder «Lage nicht hergestellt»).
//
// Aufruf (in ziel/):  LW_KEIN_BAU=1 node tests/abnahme-a/pruef-u4.js <pfad>/neu/index.html
//   ohne Argument:  baut neu/index.html mit bauen.py (ausser LW_KEIN_BAU=1) und prüft diese Datei.
//   mit Pfad:       prüft genau diese index.html (der Ordner daneben wird ausgeliefert, lib/ und schriften/ inklusive).
//   mit URL:        prüft das Programm unter dieser Adresse.
//   Playwright: wie bei pruef-f2.js (zuerst ziel/tests/node_modules, sonst global). Scheitert `require('playwright')`:  NODE_PATH=/opt/node-tools/node_modules node …
// Umgebung: LW_ZEIGEN=1 (Browser sichtbar), LW_CHROMIUM=pfad (eigener Chromium), LW_KEIN_BAU=1 (nicht neu bauen),
//   LW_NUR=U4-3,U4-5 (nur diese Zeilen; Teile der Kennung genügen).
// Nichts wird installiert oder im Repo verändert. Es wird nie mit festem waitForTimeout gewartet, ausser dort, wo das AUSBLEIBEN eines Ereignisses
// gemessen wird (U4-9, kurze Frist, im Code vermerkt). Rückgängig (U4-3, U4-7) geht mit ControlOrMeta+z (⌘Z auf dem Mac, Ctrl+Z sonst).
//
// ---------- Die Claude-Attrappe (gelesen in 90-hilfe-adapter.js, Stand main) ----------
// Im Browser ohne die Laufzeit des Artefakts fehlt `window.claude`. Der Adapter fragt `LW.faehigkeit('sample')` (00-kern.js:734), das ruft
// `window.claude.use('sample')`, erwartet eine FUNKTION `(auftrag, opt) -> { text, truncated }` (90-hilfe-adapter.js, Funktion `frage`: liest `r.text`).
// Dieses Skript stellt per page.addInitScript (vor allen Skripten der Seite) bereit:
//   window.claude = { use: async n => n === 'sample' ? async (auftrag, opt) => { window.__claude.n++; window.__claude.aufrufe.push({ auftrag, … });
//                       return { text: window.__claude.antwort, truncated: false }; } : null }
//   window.__claude = { n (Zähler der wirklich hinausgegangenen Anfragen), aufrufe [{ auftrag }] (der GANZE gesendete Text), antwort (feste Antwort, je Prüfung gesetzt) }
// Ausserdem ein Ersatz für navigator.clipboard.writeText (legt den Text in window.__zwischen ab), damit «Kontext für Claude kopieren» (hilfe.kontext)
// messbar ist. Nur U4-9 läuft OHNE Attrappe (window.claude fehlt).
// ACHTUNG, Abweichung zur SPEC (gelesen): Die SPEC beschreibt die Attrappe mit `return '<feste JSON-Antwort>'` (ein String). Der Adapter liest aber `r.text`;
// ein String ergäbe dort die leere Antwort («nicht lesbar»). Darum liefert die Attrappe `{ text: '<Antwort>' }`. Ob die echte Laufzeit ein Objekt oder
// einen String liefert, ist von hier aus nicht prüfbar (vermutet: Objekt mit `text`, weil der Adapter so gebaut ist).
//
// ---------- Die Prüfzeilen (Reihenfolge der Ja/Nein-Kriterien in der SPEC) ----------
//  U4-1  IDEE-01/UX-14 T2  Neues Dokument, Reiter «Claude-Hilfen» (Befehl hilfe.fenster). Grün = genau 3 NEUE sichtbare Bedienelemente (button/input/select/
//        textarea/[role=button], gezählt ohne die 3 Kacheln und ohne den Schalter «Claude-Hilfen ein»): 1 Eingabefeld mit Namen «Auftrag an Claude»,
//        1 Knopf «Senden …», 1 Auswahl «Vorlage …» mit den 4 Vorlagen (vereinfachen, Musterlösung, Operatoren/K-Stufe, Differenzierung); ausserdem ein
//        zugeklapptes `details` («Von Hand mit Claude arbeiten») mit ≥ 2 Knöpfen, die alle UNSICHTBAR sind, solange es zu ist. Die `summary` zählt nicht
//        als Bedienelement (so liest es die SPEC: «3 neue»); sie wird im Messwert gemeldet.
//  U4-2  IDEE-01           Auftrag «Kürze jeden Absatz auf einen Satz» ins Feld, «Senden …». Grün = Zähler der Attrappe ist 0, solange der Dialog offen ist und
//        nicht auf «An Claude senden» geklickt wurde; der Dialog (data-hilfe=gesendet / auftrag) zeigt den Text samt Auftrag und Absatztext; nach dem Klick
//        ist der Zähler 1 und der gesendete Text ist genau der angezeigte («Ganze Anfrage»).
//  U4-3  IDEE-01           Antwort `[{"block":"<id>","alt":"<Stück>","neu":"<Text>"}]`. Grün = Dialog «Änderungen von Claude: 1 Vorschlag»; «Übernehmen»
//        ändert den Absatz im Modell; 1 × Strg+Z (⌘Z) stellt ihn her.
//  U4-4  SOLL-01           Antwort «Hallo» (kein JSON). Grün = es gibt einen Hinweis im Klartext (Status im Dialog oder Meldung; ohne «undefined»,
//        «Error», «[object»), das Dokument ist unverändert, kein Änderungsdialog.
//  U4-5  IDEE-02           Kasten «Merken» (text ABC, loesung GEHEIM; dazu ein Kasten «Kernfrage» mit Lösung GEHEIM2). Grün = der Kontext
//        (hilfe.kontext, aus der Zwischenablage-Attrappe) enthält «ABC» im Abschnitt zur Kennung des Kastens und enthält «GEHEIM» nicht.
//  U4-6  Entscheid #16     Absatz mit Textstelle <span data-lw-fassung="lehr">NURLEHR</span>, Block mit fassung 'lehr' («LEHRBLOCK»), Seitennotiz
//        «NOTIZTEXT» (dazu als Kontrolle ein normaler Absatz «SICHTBAR1»). Grün = weder im Kontext (hilfe.kontext) noch im Text, den H.senden vor dem Senden
//        zeigt (gesendet + «Ganze Anfrage»), noch im wirklich gesendeten Text steht eines der drei Wörter; SICHTBAR1 steht drin. Zusatzmarken (zählen nicht):
//        KOMMENTARTEXT (Kommentar) und LOESUNGSTEXT (Kasten-Lösung). Der Weg über das Feld braucht die neue Oberfläche; fehlt sie, ist die Zeile ROT.
//  U4-7  IDEE-02           Kasten text ABC. Antwort ABC → ABD (über den manuellen Weg hilfe.vorschlaege, weil er heute schon da ist und in Runde 2 bleibt).
//        Grün = übernommen, block.text === 'ABD', 1 × Strg+Z stellt 'ABC' her. Zweite Antwort mit neu = `<img src=x onerror="window.__xss=1">`:
//        Grün = im Modell maskiert (`&lt;img`, kein `<img`), kein img-Element im Kasten, window.__xss bleibt leer. Die Kennung im Feld «block» ist in der
//        SPEC nicht festgelegt («Kennung [b_xxx] plus Feldname»): Das Skript probiert die Id, dann Kennungen aus dem Kontext und gängige Schreibweisen
//        (id.text, id:text …) und meldet die, die gewirkt hat.
//  U4-8  IDEE-01/IDEE-02   Zwei Kästen «Kernfrage»: A ohne loesung, B mit loesung 'VORHANDEN'. Auswahl «Vorlage» = Musterlösung, dann «Senden …».
//        Grün = Vorlage füllt nur das Feld (Zähler 0, Feld nicht leer); die Anfrage enthält «VORHANDEN» nicht; nach «Übernehmen» ALLER angebotenen Änderungen
//        (feste Antwort mit Lösungsvorschlägen für A und B in mehreren Schreibweisen) hat A eine Lösung, B ist unverändert 'VORHANDEN'.
//  U4-9  UX-14 T2          Ohne window.claude. Grün = der Knopf «Senden …» ist gesperrt (disabled oder aria-disabled) und der Grund ist lesbar (title,
//        aria-describedby oder Text im Reiter, «nicht verfügbar»), ein Klick öffnet keinen Sende-Dialog; das `details` lässt sich öffnen und beide
//        manuellen Wege öffnen ihre Dialoge («Kontext kopiert»-Meldung bzw. Dialog «Änderungen von Claude prüfen»).
//  U4-10 SOLL-01           Text über 12 000 Zeichen. Grün = «zu lang»-Meldung statt Sende-Dialog, Zähler 0. Gemessen werden zwei Lesarten: (A) Auftrag mit
//        12 500 Zeichen im Feld, (B) Dokument mit einem Absatz von 12 500 Zeichen und kurzem Auftrag. Zeile grün, wenn mindestens eine Lesart «zu lang» meldet
//        (die SPEC sagt nicht, welcher Text gemeint ist). Zusatz (zählt nicht): der alte Weg «Grammatik prüfen» mit demselben langen Dokument.
//  U4-JS Massstab 3        Zusatzzeile am Schluss (zählt für den Exit-Code): 0 pageerror über alle Zeilen des Laufs, mit den ersten drei Fehlertexten.
//  U4-11 IDEE-02           `tests/privat/test-kontext-claude.js` (im Baum der geprüften index.html, sonst im Baum dieses Skripts) läuft mit Exit 0
//        UND deckt Kasten-Felder ab (Heuristik: die Testdatei erzeugt, ohne Kommentare gelesen, einen Block mit typ 'kasten' oder ruft LW.kasten.neu( auf). Kein Browser.
//
// ---------- Annahmen zu Namen (die Oberfläche gibt es auf main noch nicht; gelesen: SPEC, nicht gesehen) ----------
//  - Reiter: rechte Leiste, Reiter «Claude-Hilfen», geöffnet mit dem Befehl `hilfe.fenster`; Kacheln `[data-hilfe="kachel"]`, Schalter `#lw-hilfe-p-schalter` (gelesen auf main).
//  - Der Reiterinhalt ist der kleinste Vorfahre der ersten Kachel, der den Schalter enthält.
//  - Eingabefeld: `textarea` oder `input` (text/search), dessen Name (aria-label, placeholder, label, title) «Auftrag an Claude» enthält. Fallback (nur für U4-2 bis U4-10):
//    das einzige Eingabefeld ausserhalb des `details`.
//  - Knopf: `button` ausserhalb des `details`, dessen Name mit «Senden» beginnt («Senden …» oder «Senden...»).
//  - Auswahl: `select`, dessen Name oder erste Option «Vorlage» enthält. Fallback (U4-8): das einzige `select`. Vorlagen werden an ihrem Wortlaut erkannt
//    (/vereinfach/, /Musterl/, /Operator/, /Differenzier/); gewählt wird per Wert plus input- und change-Ereignis.
//  - Zugeklappter Abschnitt: ein `details` im Reiter; bevorzugt eines, dessen `summary` «Von Hand» enthält. Seine Knöpfe: `button` darin; Kontext-Knopf = Text mit «Kontext»,
//    Antwort-Knopf = Text mit «Antwort» oder «prüfen».
//  - Sende-Dialog: wie auf main (90-hilfe-adapter.js, H.senden): `[data-hilfe="gesendet"]`, `[data-hilfe="auftrag"]`, `[data-knopf="senden"]`, Status `[data-hilfe="status"]`.
//  - Änderungsdialog: wie auf main (92-hilfe.js, zeigeVorschlaege): Titel «Änderungen von Claude: n Vorschlag/Vorschläge», Zeilen `[data-hilfe="aenderung"]`,
//    Knöpfe `[data-hilfe="uebernehmen"]`, Probleme `[data-hilfe="problem"]`.
//  - Manuelle Dialoge: Befehle `hilfe.kontext` und `hilfe.vorschlaege` (Befehls-IDs bleiben, SPEC Abschnitt 1); Antwortfeld `[data-hilfe="antwort"]`, Knopf `[data-knopf="pruefen"]`.
//
// ---------- Nicht geprüft (bewusst) und von Hand zu prüfen ----------
//  - Alles mit echtem Claude: Qualität der Antworten, ob die Vorlagen-Texte brauchbare Änderungen ergeben, ob Claude das Antwortformat einhält,
//    Dauer, Kontingent, Fehlercodes der echten Laufzeit (not_granted, rate_limited …). Von Hand: im Artefakt ein Dokument öffnen, Auftrag senden, Antwort ansehen.
//  - Ob der Konnektor dem Claude-Add-in in Word/PowerPoint entspricht (SPEC: nicht prüfbar). Ob der Einordnungs-Absatz (Ziel 6: «Text von Absätzen und Kästen prüfen,
//    vereinfachen, übersetzen, Lösungen entwerfen; kein Chat, keine Layoutänderungen, höchstens 12 000 Zeichen») im Reiter steht und stimmt: hat KEIN Ja/Nein-Kriterium
//    in der SPEC, wird hier nicht gemessen (nur gemeldet, ob der Reiter «12 000» oder «12.000» nennt, als Zusatz in U4-1, zählt nicht).
//  - Aussehen (Grösse, Abstand, Kontrast, Schrift ≥ 12 px, Klickziel ≥ 24 px) der neuen Elemente; Tastaturbedienung und Fokus; Verhalten bei schmalem Reiter.
//  - Datenschutz-Satz «Sende keine Namen von Lernenden» im Sende-Dialog (steht auf main wörtlich; Ziel 2 verlangt «bleibt wörtlich»): nur gemessen, ob der Dialog öffnet
//    (U4-2), nicht der Wortlaut.
//  - Dass Tabellen weiterhin «nicht änderbar» im Kontext stehen (Ziel 4, kein Ja/Nein-Kriterium).
//  - Mehrfach-Übernahme und 1 Rückgängig-Schritt je Übernahme bei mehreren Änderungen (gemessen wird nur je 1 Änderung).
//  - Kein Kriterium der SPEC prüft «Kasten-Felder titel und Einträge» im Kontext; gemessen wird nur das Feld `text` (und `loesung` negativ).
//  - Die Vorlage «Musterlösung entwerfen» schreibt in ein LEERES Feld: Das Antwortformat dafür (alt ist leer) ist in der SPEC nicht festgelegt, K.pruefe
//    lehnt heute leeres «alt» ab. U4-8 probiert darum mehrere Formen; ein ROT dort kann auch heissen «Format anders als hier angenommen» (von Hand prüfen).
//
// ---------- Was die Vorher-Messung auf main zeigt (gemessen) ----------
//  Die meisten Zeilen sind auf main ROT, weil Feld, Knopf, Auswahl und das `details` fehlen. U4-5, U4-6 (Teil Kontext) und U4-7 messen auch ohne die neue Oberfläche.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { execFileSync } = require('child_process');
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
async function ziel() {
  const arg = process.argv[2];
  if (arg && /^https?:\/\//.test(arg)) return { url: arg, baum: ZIEL, close() {}, bau: 'URL ' + arg };
  let wurzel, name = 'index.html', bau;
  if (arg) {
    const f = path.resolve(arg);
    if (!fs.existsSync(f)) throw new Error('Datei nicht gefunden: ' + f);
    wurzel = fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!fs.statSync(f).isDirectory()) name = path.basename(f);
    bau = 'Datei ' + path.join(wurzel, name);
  } else { H.baue(); wurzel = H.NEU; bau = 'neu/index.html (frisch gebaut)'; }
  const s = await dienen(wurzel);
  // Baum der geprüften Datei (…/ziel, wenn die Datei in …/ziel/neu liegt): daraus kommt der Test für U4-11
  const baum = fs.existsSync(path.join(path.dirname(wurzel), 'tests', 'privat', 'test-kontext-claude.js')) ? path.dirname(wurzel) : ZIEL;
  return { url: 'http://127.0.0.1:' + s.address().port + '/' + name, baum, close() { s.close(); }, bau: bau + ' (' + fs.statSync(path.join(wurzel, name)).size + ' Bytes)' };
}

/* ---------- Skript, das vor allen Skripten der Seite läuft: Claude-Attrappe, Zwischenablage-Ersatz, Hilfsfunktionen ---------- */
const ATTRAPPE = () => {
  window.__claude = { n: 0, aufrufe: [], antwort: '[]' };
  window.claude = { use: async function (n) {
    return n === 'sample' ? async function (auftrag, opt) {
      window.__claude.n++;
      window.__claude.aufrufe.push({ auftrag: String(auftrag), optSchluessel: Object.keys(opt || {}) });
      var a = window.__claude.antwort;
      return { text: typeof a === 'function' ? a(String(auftrag)) : a, truncated: false };
    } : null;
  } };
};
const ZWISCHEN = () => {
  window.__zwischen = null;
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__zwischen = String(t); return Promise.resolve(); } } }); } catch (e) { /* egal */ }
};
const HILFSMITTEL = () => {
  var U = window.__u4 = {};
  function name(e) {
    var t = [e.getAttribute('aria-label') || '', e.getAttribute('placeholder') || '', e.getAttribute('title') || ''];
    var lb = e.getAttribute('aria-labelledby');
    if (lb) lb.split(/\s+/).forEach(function (id) { var x = document.getElementById(id); if (x) t.push(x.textContent); });
    if (e.id) { var l = document.querySelector('label[for="' + e.id + '"]'); if (l) t.push(l.textContent); }
    var w = e.closest('label'); if (w) t.push(w.textContent);
    if (e.tagName === 'SELECT') { if (e.options.length) t.push(e.options[0].textContent); }
    else if (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') t.push(e.textContent);
    return t.join(' | ').replace(/\s+/g, ' ').trim();
  }
  function geschlossen(e) {
    for (var d = e.parentElement; d; d = d.parentElement) {
      if (d.tagName === 'DETAILS' && !d.open) {
        var s = e.closest('summary');
        if (!(s && s.parentElement === d)) return true;
      }
    }
    return false;
  }
  function sichtbar(e) { return e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !geschlossen(e); }
  U.name = name; U.sichtbar = sichtbar;
  U.finde = function () {
    ['feld', 'senden', 'vorlage', 'manuell'].forEach(function (k) { Array.prototype.forEach.call(document.querySelectorAll('[data-u4="' + k + '"]'), function (x) { x.removeAttribute('data-u4'); }); });
    var k0 = document.querySelector('[data-hilfe="kachel"]');
    if (!k0) return { panel: false };
    var sch = document.getElementById('lw-hilfe-p-schalter'), root = k0.parentElement;
    if (sch) { root = k0; while (root.parentElement && !root.contains(sch)) root = root.parentElement; }
    var kacheln = root.querySelectorAll('[data-hilfe="kachel"]').length;
    var alle = Array.prototype.slice.call(root.querySelectorAll('button, input, select, textarea, [role="button"]')).filter(function (e) { return !(e.tagName === 'INPUT' && e.type === 'hidden'); });
    var neue = alle.filter(function (e) { return e !== sch && !e.closest('[data-hilfe="kachel"]') && sichtbar(e); });
    var aus = { panel: true, kacheln: kacheln, schalter: !!sch, neueSichtbar: neue.length,
      neueListe: neue.map(function (e) { return e.tagName.toLowerCase() + (e.type && e.tagName === 'INPUT' ? '[' + e.type + ']' : '') + '«' + name(e).slice(0, 40) + '»'; }) };
    // Feld
    var felder = neue.filter(function (e) { return e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && /^(text|search|)$/.test(e.type)); });
    var feld = felder.filter(function (e) { return /Auftrag an Claude/i.test(name(e)); })[0] || null;
    aus.feldName = !!feld;
    if (!feld) { var fb = Array.prototype.slice.call(root.querySelectorAll('textarea, input')).filter(function (e) { return (e.tagName === 'TEXTAREA' || /^(text|search|)$/.test(e.type)) && !e.closest('details'); }); if (fb.length === 1) feld = fb[0]; }
    // Knopf
    var knoepfe = neue.filter(function (e) { return e.tagName === 'BUTTON' || e.getAttribute('role') === 'button'; });
    var senden = knoepfe.filter(function (e) { return /^\s*Senden/i.test(e.textContent || e.getAttribute('aria-label') || ''); })[0] || null;
    if (!senden) { var sb = Array.prototype.slice.call(root.querySelectorAll('button')).filter(function (e) { return !e.closest('[data-hilfe="kachel"]') && !e.closest('details') && /^\s*Senden/i.test(e.textContent || ''); }); if (sb.length === 1) senden = sb[0]; }
    aus.sendenName = !!(senden && /^\s*Senden/i.test(senden.textContent || ''));
    aus.sendenText = senden ? (senden.textContent || '').trim() : null;
    // Auswahl
    var selects = Array.prototype.slice.call(root.querySelectorAll('select')).filter(function (e) { return !e.closest('details'); });
    var vorlage = selects.filter(function (e) { return /Vorlage/i.test(name(e)); })[0] || null;
    aus.vorlageName = !!vorlage;
    if (!vorlage && selects.length === 1) vorlage = selects[0];
    aus.vorlagen = vorlage ? Array.prototype.map.call(vorlage.options, function (o) { return o.textContent.trim(); }) : [];
    // zugeklappter Abschnitt
    var dets = Array.prototype.slice.call(root.querySelectorAll('details'));
    var man = dets.filter(function (d) { var s = d.querySelector('summary'); return s && /Von Hand/i.test(s.textContent); })[0] || dets.filter(function (d) { return d.querySelector('button'); })[0] || null;
    aus.details = dets.length; aus.detailsName = !!(man && man.querySelector('summary') && /Von Hand mit Claude arbeiten/i.test(man.querySelector('summary').textContent));
    aus.detailsOffen = man ? man.open : null;
    aus.summary = man && man.querySelector('summary') ? man.querySelector('summary').textContent.trim() : null;
    aus.detailsKnoepfe = man ? Array.prototype.map.call(man.querySelectorAll('button'), function (b) { return { text: (b.textContent || '').trim().slice(0, 40), sichtbar: sichtbar(b) }; }) : [];
    aus.vorgangsText = (root.textContent || '').replace(/\s+/g, ' ');
    if (feld) feld.setAttribute('data-u4', 'feld');
    if (senden) senden.setAttribute('data-u4', 'senden');
    if (vorlage) vorlage.setAttribute('data-u4', 'vorlage');
    if (man) man.setAttribute('data-u4', 'manuell');
    aus.feld = !!feld; aus.senden = !!senden; aus.vorlage = !!vorlage; aus.manuell = !!man;
    if (feld) aus.feldMax = feld.maxLength;
    if (senden) { aus.sendenGesperrt = senden.disabled || senden.getAttribute('aria-disabled') === 'true'; aus.sendenGrund = [senden.getAttribute('title') || '', senden.getAttribute('aria-description') || ''].concat((senden.getAttribute('aria-describedby') || '').split(/\s+/).map(function (id) { var x = document.getElementById(id); return x ? x.textContent : ''; })).join(' ').trim(); }
    return aus;
  };
  /* Block im Modell (Kopie) oder null */
  U.block = function (id) {
    try { if (LW.editor && LW.editor.syncAusDom) LW.editor.syncAusDom(); } catch (e) { /* egal */ }
    var d = LW.zustand.doc, r = null;
    Object.keys(d.stories || {}).forEach(function (k) { (d.stories[k].bloecke || []).forEach(function (b) { if (b.id === id) r = b; }); });
    (d.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (f) { (f.bloecke || []).forEach(function (b) { if (b.id === id) r = b; }); }); });
    return r ? JSON.parse(JSON.stringify(r)) : null;
  };
  U.alleBloecke = function () {
    try { if (LW.editor && LW.editor.syncAusDom) LW.editor.syncAusDom(); } catch (e) { /* egal */ }
    return JSON.stringify(LW.zustand.doc && LW.zustand.doc.stories || {}) + JSON.stringify((LW.zustand.doc.seiten || []).map(function (s) { return (s.rahmen || []).map(function (f) { return f.bloecke || null; }); }));
  };
  U.toasts = function () { return Array.prototype.map.call(document.querySelectorAll('.lw-toast'), function (x) { return x.textContent.replace(/\s+/g, ' ').trim(); }); };
  U.dialogText = function () { return Array.prototype.map.call(document.querySelectorAll('[role="dialog"]'), function (x) { return x.innerText.replace(/\s+/g, ' ').trim(); }).join(' || '); };
};

/* Alle Seitenfehler (pageerror) über den ganzen Lauf, aus allen Browser-Kontexten; Auswertung in der Zeile «U4-JS» am Schluss. */
const SEITENFEHLER = [];
/* ---------- Seite öffnen (eigener Browser-Kontext je Prüfung) ---------- */
async function oeffne(browser, url, opt) {
  opt = opt || {};
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const t = { page, ctx, url, jsFehler: [] };
  page.on('pageerror', e => { const x = String(e.stack || e.message).slice(0, 300); t.jsFehler.push(x); SEITENFEHLER.push(x); });
  t.lw = (fn, arg) => page.evaluate(fn, arg);
  t.warte = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 25000, polling: 50 });
  if (opt.claude !== false) await page.addInitScript(ATTRAPPE);
  await page.addInitScript(ZWISCHEN);
  await page.addInitScript(HILFSMITTEL);
  await page.goto(url, { waitUntil: 'load' });
  await t.warte(() => window.LW && LW.zustand && LW.zustand.ansicht && document.readyState === 'complete', null, 40000);
  return t;
}

/* ---------- Lagen ---------- */
const BAUE = (spec) => {
  var bl = [], ids = [];
  spec.bloecke.forEach(function (s) {
    var b;
    if (s.typ === 'kasten') {
      b = LW.kasten.neu(s.art); b.text = s.text;
      if (s.loesung) b.loesung = s.loesung;
    } else { b = LW.neuerBlock('standard', s.html); if (s.fassung) b.fassung = s.fassung; }
    bl.push(b); ids.push(b.id);
  });
  LW.aendern('Lage U4', function (d) {
    var st = Object.keys(d.stories || {}).map(function (k) { return d.stories[k]; })[0];
    st.bloecke = bl;
    if (spec.notiz && d.seiten[0]) d.seiten[0].notizen = spec.notiz;
    if (spec.kommentar) d.kommentare = [{ id: 'k_u4', autor: 'Pruefung', zeit: new Date().toISOString(), text: spec.kommentar, erledigt: false, antworten: [], anker: { typ: 'text' } }];
  });
  return ids;
};
/* Neues Dokument mit Inhalt; wartet, bis es offen und gezeichnet ist (und, mit Attrappe, die Claude-Hilfen verfügbar sind). Gibt die Block-Ids zurück. */
async function lage(t, spec, opt) {
  opt = opt || {};
  try {
    await t.lw(() => LW.neu('U4-Prüfung', 'dokument'));
    await t.warte(() => LW.zustand.ansicht === 'editor' && LW.zustand.doc && LW.zustand.doc.art === 'dokument' && Object.keys(LW.zustand.doc.stories || {}).length > 0);
    const ids = await t.lw(BAUE, spec);
    await t.warte(() => document.querySelectorAll('#lw-seiten .lw-rahmen').length > 0 && document.querySelector('#lw-seiten [data-block]'));
    if (opt.claude !== false) await t.warte(() => LW.hilfe && LW.hilfe.da(), null, 20000);
    else await t.warte(() => LW.hilfe && /nicht verfügbar/.test(LW.hilfe.grund()), null, 20000);
    return ids;
  } catch (e) {
    const grund = await t.lw(() => (window.LW && LW.hilfe ? LW.hilfe.grund() : '(LW.hilfe fehlt)')).catch(() => '?');
    throw new Error('Lage nicht hergestellt: ' + String(e.message).split('\n')[0].slice(0, 160) + ' (Hilfe-Grund: «' + grund + '»)');
  }
}
async function oeffnePanel(t) {
  try {
    await t.lw(() => LW.fuehreAus('hilfe.fenster'));
    await t.warte(() => document.querySelectorAll('[data-hilfe="kachel"]').length === 3 && window.__u4.sichtbar(document.querySelector('[data-hilfe="kachel"]')));
  } catch (e) { throw new Error('Lage nicht hergestellt: Reiter «Claude-Hilfen» liess sich nicht öffnen (' + String(e.message).split('\n')[0].slice(0, 100) + ')'); }
}
const finde = t => t.lw(() => window.__u4.finde());
const block = (t, id) => t.lw(i => window.__u4.block(i), id);
const setzeAntwort = (t, text) => t.lw(a => { window.__claude.antwort = a; }, text);
const zaehler = t => t.lw(() => window.__claude ? window.__claude.n : null);
const kurz = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const FEHLT = f => 'Oberfläche fehlt: ' + [!f.feld && 'Eingabefeld', !f.senden && 'Knopf «Senden …»', !f.vorlage && 'Auswahl «Vorlage …»'].filter(Boolean).join(', ');

/* Auftrag ins Feld schreiben und «Senden …» klicken; wartet auf den Sende-Dialog. -> { ok, dialog: { gesendet, auftrag } } oder { ok:false, grund } */
async function sendeAuftrag(t, text, opt) {
  opt = opt || {};
  const f = await finde(t);
  if (!f.feld || !f.senden) return { ok: false, grund: FEHLT(f), f };
  await t.page.locator('[data-u4="feld"]').fill(text);
  await t.page.locator('[data-u4="senden"]').click();
  if (opt.ohneDialog) return { ok: true, f };
  try { await t.warte(() => document.querySelector('[data-hilfe="gesendet"]') && document.querySelector('[data-knopf="senden"]'), null, 8000); }
  catch (e) { return { ok: false, grund: 'kein Sende-Dialog nach «Senden …»; Meldungen: ' + kurz((await t.lw(() => window.__u4.toasts())).join(' / '), 120), f }; }
  const dialog = await t.lw(() => ({ gesendet: document.querySelector('[data-hilfe="gesendet"]').textContent, auftrag: (document.querySelector('[data-hilfe="auftrag"]') || {}).textContent || '' }));
  return { ok: true, dialog, f };
}
const klickeSenden = async t => { await t.page.locator('[data-knopf="senden"]').click(); };
/* Wartet auf den Änderungsdialog oder einen Fehlerstatus im Sende-Dialog. -> 'aenderungen' | 'status:<text>' | 'zeit' */
async function warteErgebnis(t) {
  try {
    await t.warte(() => /Änderungen von Claude: \d+ Vorschlag|Änderungen von Claude: \d+ Vorschläge/.test(document.body.innerText) || (document.querySelector('[data-hilfe="status"]') && /nicht|Fehler|abgebrochen|lesbar|Verbindung/i.test(document.querySelector('[data-hilfe="status"]').textContent)), null, 12000);
  } catch (e) { return 'zeit'; }
  return t.lw(() => /Änderungen von Claude: \d+ Vorschl/.test(document.body.innerText) ? 'aenderungen' : 'status:' + document.querySelector('[data-hilfe="status"]').textContent);
}
/* Alle angebotenen Änderungen einzeln übernehmen, die kein «Problem» zeigen. -> Zahl der Klicks */
async function uebernehmeAlle(t) {
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const idx = await t.lw(() => { var z = Array.prototype.slice.call(document.querySelectorAll('[data-hilfe="aenderung"]')); for (var k = 0; k < z.length; k++) if (!z[k].querySelector('[data-hilfe="problem"]')) return k; return -1; });
    if (idx < 0) break;
    await t.page.locator('[data-hilfe="aenderung"]').nth(idx).locator('[data-hilfe="uebernehmen"]').click();
    n++;
    await t.lw(() => new Promise(r => setTimeout(r, 30)));   // Neuzeichnen der Liste abwarten (kein Zustand, der sich fragen liesse: Zeile verschwindet oder zeigt «Problem»)
  }
  return n;
}
async function schliesseDialoge(t) {
  // Escape schliesst den obersten Dialog; ein Dialog mit Eingaben fragt «Eingaben verwerfen?» (Knopf «Verwerfen»), der wird bestätigt.
  for (let i = 0; i < 8; i++) {
    const n = await t.lw(() => document.querySelectorAll('[role="dialog"]').length);
    if (!n) break;
    const verwerfen = await t.lw(() => { var d = document.querySelectorAll('[role="dialog"]'), top = d[d.length - 1]; if (!/Eingaben verwerfen/.test(top.innerText)) return false; var b = top.querySelectorAll('button'); for (var k = 0; k < b.length; k++) if (/^\s*Verwerfen/.test(b[k].textContent)) { b[k].click(); return true; } return false; });
    if (!verwerfen) await t.page.keyboard.press('Escape');
    await t.warte(c => document.querySelectorAll('[role="dialog"]').length !== c || document.querySelector('[role="dialog"]') && /Eingaben verwerfen/.test(document.body.innerText), n, 3000).catch(() => {});
  }
  await t.warte(() => document.querySelectorAll('[role="dialog"]').length === 0, null, 4000).catch(() => {});
}
async function rueckgaengig(t) {
  await t.lw(() => { var a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); });
  await t.page.keyboard.press('ControlOrMeta+z');   // ⌘Z auf dem Mac, Ctrl+Z sonst (ControlOrMeta kennt Playwright seit 1.45; installiert ist 1.63)
}
/* Kontext über den Befehl hilfe.kontext holen (Zwischenablage-Attrappe oder Rückfall-Textfeld) */
async function holeKontext(t) {
  await t.lw(() => { window.__zwischen = null; LW.fuehreAus('hilfe.kontext'); });
  await t.warte(() => window.__zwischen !== null || document.querySelector('[data-hilfe="kontext-text"]'), null, 8000);
  const text = await t.lw(() => window.__zwischen !== null ? window.__zwischen : document.querySelector('[data-hilfe="kontext-text"]').value);
  await schliesseDialoge(t);
  await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
  return text;
}
/* Kennungen, unter denen ein Feld im Kontext oder in der Anfrage auftauchen könnte: Id und die Wörter in eckigen Klammern der Zeilen, die `marke` enthalten */
function kennungen(text, id, marke, felder) {
  const out = [id];
  const zeilen = String(text).split('\n');
  zeilen.forEach((z, i) => { if (z.indexOf(marke) >= 0) [zeilen[i - 1] || '', z].forEach(x => { (x.match(/\[([^\]]+)\]/g) || []).forEach(m => { const k = m.slice(1, -1).trim(); if (k && k.indexOf(id) >= 0) out.push(k); }); }); });
  const grund = out.slice();
  grund.forEach(b => (felder || ['text']).forEach(fe => ['.', ':', '/', '#', ' ', '|', '_'].forEach(s => out.push(b + s + fe))));
  return Array.from(new Set(out));
}
/* Über den manuellen Weg (Befehl hilfe.vorschlaege) eine Änderung probieren. Für jede Kennung in `kand` ein Versuch. -> { uebernommen, kennung, versuche } */
async function manuell(t, kand, alt, neu, pruefeId) {
  let versuche = 0;
  for (const k of kand) {
    versuche++;
    await schliesseDialoge(t);
    await t.lw(() => LW.fuehreAus('hilfe.vorschlaege'));
    try { await t.warte(() => document.querySelectorAll('[role="dialog"] [data-hilfe="antwort"]').length === 1, null, 5000); } catch (e) { throw new Error('Lage nicht hergestellt: Dialog «Änderungen von Claude prüfen» (hilfe.vorschlaege) öffnet nicht (Versuch ' + versuche + ', antwort-Felder ' + await t.lw(() => document.querySelectorAll('[data-hilfe="antwort"]').length + '/' + document.querySelectorAll('[role="dialog"] [data-hilfe="antwort"]').length + '/' + document.querySelectorAll('[role="dialog"]').length) + ', offen: ' + kurz(await t.lw(() => window.__u4.dialogText()), 120) + ').'); }
    await t.page.locator('[role="dialog"] [data-hilfe="antwort"]').fill(JSON.stringify([{ block: k, alt, neu }]));
    await t.page.locator('[data-knopf="pruefen"]').click();
    let zeile = false;
    try { await t.warte(() => document.querySelector('[data-hilfe="aenderung"]') || /keine Liste|keine brauchbare/.test(document.body.innerText), null, 4000); zeile = await t.lw(() => !!document.querySelector('[data-hilfe="aenderung"]')); } catch (e) { /* keine Zeile */ }
    if (zeile) {
      const problem = await t.lw(() => !!document.querySelector('[data-hilfe="aenderung"] [data-hilfe="problem"]'));
      if (!problem) {
        await t.page.locator('[data-hilfe="aenderung"] [data-hilfe="uebernehmen"]').first().click();
        const nachher = await block(t, pruefeId);
        await schliesseDialoge(t);
        if (JSON.stringify(nachher) !== JSON.stringify(await t.lw(() => null)) ) { /* Vergleich unten */ }
        return { uebernommen: true, kennung: k, versuche };
      }
    }
    await schliesseDialoge(t);
  }
  return { uebernommen: false, kennung: null, versuche };
}

/* ================= U4-1 ================= */
async function u4_1(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, { bloecke: [{ typ: 'absatz', html: 'Erster Absatz.' }] });
    await oeffnePanel(t);
    const f = await finde(t);
    const vorlagenOk = ['vereinfach', 'Musterl', 'Operator', 'Differenzier'].map(r => f.vorlagen.some(v => new RegExp(r, 'i').test(v)));
    const knoepfe = f.detailsKnoepfe || [];
    const grundBed = f.panel && f.kacheln === 3 && f.schalter;
    const dreiNeu = f.neueSichtbar === 3 && f.feld && f.feldName && f.senden && f.sendenName && f.vorlage && f.vorlageName;
    const zu = f.manuell && f.detailsOffen === false && f.detailsName && knoepfe.length >= 2 && knoepfe.every(k => !k.sichtbar);
    const ok = !!(grundBed && dreiNeu && vorlagenOk.every(Boolean) && zu);
    const einordnung = /12[ .’'  ]?000/.test(f.vorgangsText || '');
    return { ok, text: 'neue sichtbare Bedienelemente ' + f.neueSichtbar + ' (erwartet 3): ' + (f.neueListe || []).join(', ') + '; Feld «Auftrag an Claude» ' + (f.feldName ? 'ja' : 'nein') +
      ', Knopf «Senden …» ' + (f.sendenName ? 'ja' : 'nein') + ', Auswahl «Vorlage …» ' + (f.vorlageName ? 'ja' : 'nein') + ' (Vorlagen: ' + (f.vorlagen.join(' / ') || '–') + '); details ' + f.details +
      ' (Summary «' + (f.summary || '–') + '», offen=' + f.detailsOffen + ', Knöpfe darin ' + knoepfe.length + ', davon sichtbar ' + knoepfe.filter(k => k.sichtbar).length + '); Kacheln ' + f.kacheln + ', Schalter ' + (f.schalter ? 'ja' : 'nein') +
      '; Zusatz (zählt nicht): Reiter nennt «12 000» ' + (einordnung ? 'ja' : 'nein') };
  } finally { await t.ctx.close(); }
}

/* ================= U4-2 ================= */
async function u4_2(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    await lage(t, { bloecke: [{ typ: 'absatz', html: 'ERSTERABSATZ ist hier.' }, { typ: 'absatz', html: 'ZWEITERABSATZ folgt.' }] });
    await oeffnePanel(t);
    const AUFTRAG = 'Kürze jeden Absatz auf einen Satz';
    const r = await sendeAuftrag(t, AUFTRAG);
    if (!r.ok) return { ok: false, text: r.grund };
    const vor = await zaehler(t);
    const d = r.dialog, alles = d.gesendet + '\n' + d.auftrag;
    const zeigt = d.gesendet.trim().length > 0 && alles.indexOf(AUFTRAG) >= 0 && /ERSTERABSATZ/.test(alles);
    await klickeSenden(t);
    await t.warte(() => window.__claude.n >= 1, null, 8000).catch(() => {});
    const nach = await t.lw(() => ({ n: window.__claude.n, auftrag: window.__claude.aufrufe[0] && window.__claude.aufrufe[0].auftrag }));
    const gleich = nach.auftrag === d.auftrag;
    const ok = vor === 0 && zeigt && nach.n === 1 && gleich;
    return { ok, text: 'Zähler vor dem Klick auf «An Claude senden» ' + vor + ' (erwartet 0), danach ' + nach.n + ' (erwartet 1); Dialog zeigt Auftrag und Absatztext: ' + (zeigt ? 'ja' : 'nein') + ' (gesendet-Feld ' + d.gesendet.length + ' Zeichen, «Ganze Anfrage» ' + d.auftrag.length + ' Zeichen); gesendeter Text = angezeigte «Ganze Anfrage»: ' + (gleich ? 'ja' : 'nein') };
  } finally { await t.ctx.close(); }
}

/* ================= U4-3 ================= */
async function u4_3(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [{ typ: 'absatz', html: 'Das ist der erste Absatz.' }] });
    await oeffnePanel(t);
    await setzeAntwort(t, JSON.stringify([{ block: ids[0], alt: 'erste', neu: 'ZWEITE' }]));
    const r = await sendeAuftrag(t, 'Ersetze erste durch zweite');
    if (!r.ok) return { ok: false, text: r.grund };
    await klickeSenden(t);
    const erg = await warteErgebnis(t);
    const titel = await t.lw(() => (document.body.innerText.match(/Änderungen von Claude: \d+ Vorschl\S*/) || [''])[0]);
    const einVorschlag = titel === 'Änderungen von Claude: 1 Vorschlag';
    const klicks = erg === 'aenderungen' ? await uebernehmeAlle(t) : 0;
    const nach = (await block(t, ids[0])) || {};
    const geaendert = /ZWEITE/.test(nach.html || '') && !/erste/.test(nach.html || '');
    await schliesseDialoge(t);
    await rueckgaengig(t);
    await t.warte(i => /erste/.test(window.__u4.block(i).html), ids[0], 4000).catch(() => {});
    const zurueck = (await block(t, ids[0])) || {};
    const hergestellt = zurueck.html === 'Das ist der erste Absatz.';
    const ok = erg === 'aenderungen' && einVorschlag && klicks === 1 && geaendert && hergestellt;
    return { ok, text: 'Ergebnis nach Senden: ' + erg + '; Dialogtitel «' + titel + '»; Übernehmen-Klicks ' + klicks + '; Absatz nach Übernehmen «' + kurz(nach.html, 50) + '» (geändert: ' + (geaendert ? 'ja' : 'nein') + '); nach 1 × ⌘Z (Strg+Z) «' + kurz(zurueck.html, 50) + '» (hergestellt: ' + (hergestellt ? 'ja' : 'nein') + ')' };
  } finally { await t.ctx.close(); }
}

/* ================= U4-4 ================= */
async function u4_4(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [{ typ: 'absatz', html: 'Unveränderter Absatz.' }] });
    await oeffnePanel(t);
    const vorher = await t.lw(() => window.__u4.alleBloecke());
    await setzeAntwort(t, 'Hallo');
    const r = await sendeAuftrag(t, 'Kürze jeden Absatz auf einen Satz');
    if (!r.ok) return { ok: false, text: r.grund };
    await klickeSenden(t);
    const erg = await warteErgebnis(t);
    const n = await zaehler(t);
    const hinweise = await t.lw(() => ({ status: (document.querySelector('[data-hilfe="status"]') || {}).textContent || '', toasts: window.__u4.toasts() }));
    const nachher = await t.lw(() => window.__u4.alleBloecke());
    const text = [hinweise.status].concat(hinweise.toasts).join(' ').trim();
    const klar = text.length >= 12 && !/undefined|\bError\b|\[object|SyntaxError|NaN/.test(text);
    const ok = n === 1 && erg !== 'aenderungen' && klar && vorher === nachher;
    return { ok, text: 'Zähler ' + n + ' (erwartet 1, die Antwort kam an); Änderungsdialog ' + (erg === 'aenderungen' ? 'JA' : 'nein') + '; Hinweis «' + kurz(text, 110) + '» (klarer Satz: ' + (klar ? 'ja' : 'nein') + '); Dokument unverändert: ' + (vorher === nachher ? 'ja' : 'NEIN') };
  } finally { await t.ctx.close(); }
}

/* ================= U4-5 ================= */
async function u4_5(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [{ typ: 'absatz', html: 'KONTROLLABSATZ' }, { typ: 'kasten', art: 'merken', text: 'ABC', loesung: 'GEHEIM' }, { typ: 'kasten', art: 'kq', text: 'FRAGETEXT', loesung: 'GEHEIM2' }] });
    const kasten = await block(t, ids[1]);
    if (!kasten || kasten.text !== 'ABC' || kasten.loesung !== 'GEHEIM') throw new Error('Lage nicht hergestellt: Kasten im Modell ist nicht wie verlangt (' + JSON.stringify(kasten) + ').');
    const k = await holeKontext(t);
    if (k.indexOf('KONTROLLABSATZ') < 0) throw new Error('Lage nicht hergestellt: der Kontext enthält nicht einmal den Kontrollabsatz.');
    // Abschnitt zur Kennung des Kastens: ab «[<id>» bis zur nächsten Kennung eines anderen Blocks
    const i0 = k.indexOf('[' + ids[1]);
    let segment = '';
    if (i0 >= 0) { let i1 = k.length; [ids[0], ids[2]].forEach(o => { const j = k.indexOf('[' + o, i0 + 1); if (j >= 0 && j < i1) i1 = j; }); segment = k.slice(i0, i1); }
    const hatKennung = i0 >= 0, hatAbc = /ABC/.test(segment), geheim = /GEHEIM/.test(k);
    const ok = hatKennung && hatAbc && !geheim;
    return { ok, text: 'Kontext ' + k.length + ' Zeichen; Kennung [' + ids[1] + '] des Kastens im Kontext: ' + (hatKennung ? 'ja' : 'nein') + '; «ABC» in deren Abschnitt: ' + (hatAbc ? 'ja' : 'nein') + '; «ABC» irgendwo: ' + (/ABC/.test(k) ? 'ja' : 'nein') + '; «GEHEIM» im Kontext: ' + (geheim ? 'JA (Leck)' : 'nein') + (hatAbc ? '; Zeile: «' + kurz(segment, 80) + '»' : '') };
  } finally { await t.ctx.close(); }
}

/* ================= U4-6 ================= */
async function u4_6(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [
      { typ: 'absatz', html: 'SICHTBAR1' },
      { typ: 'absatz', html: 'Vorn <span data-lw-fassung="lehr">NURLEHR</span> hinten' },
      { typ: 'absatz', html: 'LEHRBLOCK', fassung: 'lehr' },
      { typ: 'kasten', art: 'kq', text: 'KASTENTEXT', loesung: 'LOESUNGSTEXT' }
    ], notiz: 'NOTIZTEXT', kommentar: 'KOMMENTARTEXT' });
    const lagePruefung = await t.lw(() => ({ notiz: LW.zustand.doc.seiten[0].notizen, fassung: (window.__u4.block(Object.keys(LW.zustand.doc.stories).map(k => LW.zustand.doc.stories[k].bloecke[2].id)[0]) || {}).fassung, auswahl: LW.fassung.auswahl() }));
    if (lagePruefung.notiz !== 'NOTIZTEXT' || lagePruefung.fassung !== 'lehr') throw new Error('Lage nicht hergestellt: Notiz/Fassung nicht im Modell (' + JSON.stringify(lagePruefung) + ').');
    if (lagePruefung.auswahl !== 'lern') throw new Error('Lage nicht hergestellt: Vorgabe der Fassung ist nicht «lern» (' + lagePruefung.auswahl + ').');
    const MARKEN = ['NURLEHR', 'LEHRBLOCK', 'NOTIZTEXT'], ZUSATZ = ['KOMMENTARTEXT', 'LOESUNGSTEXT'];
    const lecks = txt => MARKEN.filter(m => String(txt).indexOf(m) >= 0), zus = txt => ZUSATZ.filter(m => String(txt).indexOf(m) >= 0);
    const k = await holeKontext(t);
    if (k.indexOf('SICHTBAR1') < 0) return { ok: false, text: 'Kontrolle misslungen: SICHTBAR1 fehlt im Kontext (Kontext leer oder anders gebaut); Kontext ' + k.length + ' Zeichen' };
    // zweiter Weg: Text vor dem Senden und gesendeter Text (braucht die neue Oberfläche)
    await oeffnePanel(t);
    const r = await sendeAuftrag(t, 'Prüfe die Sprache');
    let teil2;
    if (!r.ok) teil2 = { gemessen: false, grund: r.grund, lecks: [], zus: [] };
    else {
      const gezeigt = r.dialog.gesendet + '\n' + r.dialog.auftrag;
      await klickeSenden(t);
      await t.warte(() => window.__claude.n >= 1, null, 8000).catch(() => {});
      const raus = await t.lw(() => window.__claude.aufrufe.map(a => a.auftrag).join('\n'));
      teil2 = { gemessen: true, lecks: lecks(gezeigt + '\n' + raus), zus: zus(gezeigt + '\n' + raus), laenge: gezeigt.length, raus: raus.length, sichtbar: gezeigt.indexOf('SICHTBAR1') >= 0 };
    }
    const k1 = lecks(k);
    const ok = k1.length === 0 && teil2.gemessen && teil2.lecks.length === 0 && teil2.sichtbar;
    return { ok, text: 'Kontext (hilfe.kontext): Marken ' + (k1.length ? 'DRIN: ' + k1.join(', ') : 'keine von NURLEHR/LEHRBLOCK/NOTIZTEXT') + '; Sende-Dialog und gesendeter Text: ' +
      (teil2.gemessen ? (teil2.lecks.length ? 'DRIN: ' + teil2.lecks.join(', ') : 'keine Marken') + ' (angezeigt ' + teil2.laenge + ' Zeichen, hinausgegangen ' + teil2.raus + ', SICHTBAR1 ' + (teil2.sichtbar ? 'drin' : 'FEHLT') + ')' : 'NICHT GEMESSEN (' + teil2.grund + ')') +
      '; Zusatz (zählt nicht): Kontext enthält ' + (zus(k).join(', ') || 'weder KOMMENTARTEXT noch LOESUNGSTEXT') };
  } finally { await t.ctx.close(); }
}

/* ================= U4-6b ================= */
// Nachtrag aus dem Review (#19, 9.12.2026): Die Markierung im Text geht als Abschnitt «AUSWAHL» mit. Sie darf keine Nur-Lehrperson-Stelle tragen.
// Lage wie U4-6; markiert wird der ganze Absatz «Vorn NURLEHR hinten». Gemessen wird auch, ob die Markierung beim Klick auf «Senden …» noch gilt
// (LW.editor.auswahl().text vor dem Füllen des Felds und danach). Grün = «NURLEHR» steht weder im Kontext aus «Kontext kopieren» (Weg 1)
// noch im Sende-Dialog oder im gesendeten Text (Weg 2). Ob der Abschnitt «AUSWAHL» erscheint, wird gemeldet und zählt nicht.
/* U4-12 (Nachtrag 9.12.2026, Entscheid des Auftraggebers «ich fände diese Korrektur wichtig»): Beim freien Auftrag geht die Markierung mit,
   auch auf dem Mausweg: Text mit der Maus markieren, mit der Maus ins Feld klicken, tippen, mit der Maus auf «Senden …» klicken.
   Grün: Der gezeigte und der gesendete Text enthalten den Abschnitt «AUSWAHL» mit dem markierten Text. */
async function u4_12(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [ { typ: 'absatz', html: 'SICHTBAR1 bleibt.' }, { typ: 'absatz', html: 'MARKIERT2' } ] });
    await oeffnePanel(t);
    const f = await finde(t);
    if (!f.feld || !f.senden) return { ok: false, text: 'NICHT GEMESSEN (' + FEHLT(f) + ')' };
    await t.page.locator('#lw-seiten [data-block="' + ids[1] + '"]').click({ clickCount: 3 });   // echte Maus: Absatz markieren
    const vorher = await t.lw(() => LW.editor.auswahl().text);
    if (!/MARKIERT2/.test(vorher || '')) throw new Error('Lage nicht hergestellt: Markierung per Dreifachklick ergab ' + JSON.stringify(vorher));
    await t.page.locator('[data-u4="feld"]').click();                                              // echte Maus ins Feld
    await t.page.keyboard.type('Kürze das');
    await t.page.locator('[data-u4="senden"]').click();                                            // echte Maus auf «Senden …»
    try { await t.warte(() => document.querySelector('[data-hilfe="gesendet"]') && document.querySelector('[data-knopf="senden"]'), null, 8000); }
    catch (e) { return { ok: false, text: 'kein Sende-Dialog nach «Senden …»' }; }
    const gezeigt = await t.lw(() => document.querySelector('[data-hilfe="gesendet"]').textContent + '\n' + ((document.querySelector('[data-hilfe="auftrag"]') || {}).textContent || ''));
    await klickeSenden(t);
    await t.warte(() => window.__claude.n >= 1, null, 8000).catch(() => {});
    const raus = await t.lw(() => window.__claude.aufrufe.map(a => a.auftrag).join('\n'));
    const re = /AUSWAHL[^\n]*\n[^\n]*MARKIERT2/;
    const inGezeigt = re.test(gezeigt), inRaus = re.test(raus);
    return { ok: inGezeigt && inRaus, text: 'Markierung per Maus: «' + kurz(vorher, 30) + '»; Abschnitt «AUSWAHL» mit «MARKIERT2» im Sende-Dialog: ' + (inGezeigt ? 'ja' : 'NEIN') + ', im gesendeten Text: ' + (inRaus ? 'ja' : 'NEIN') + ' (hinausgegangen ' + raus.length + ' Zeichen)' };
  } finally { await t.ctx.close(); }
}
async function u4_6b(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [
      { typ: 'absatz', html: 'SICHTBAR1' },
      { typ: 'absatz', html: 'Vorn <span data-lw-fassung="lehr">NURLEHR</span> hinten' }
    ] });
    await oeffnePanel(t);
    const markiere = () => t.lw(id => {
      var el = document.querySelector('#lw-seiten [data-block="' + id + '"]'); if (!el) return null;
      var r = document.createRange(); r.selectNodeContents(el); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      document.dispatchEvent(new Event('selectionchange'));
      return LW.editor.auswahl().text;
    }, ids[1]);
    const vorher = await markiere();
    // Weg 1: «Kontext kopieren» (hilfe.kontext) mit dieser Markierung; der Befehl liest die Markierung ohne Mausklick
    const kMit = vorher === null ? '' : await holeKontext(t);
    const leckK = kMit.indexOf('NURLEHR') >= 0, abschnittK = /AUSWAHL/.test(kMit);
    await schliesseDialoge(t);
    await markiere();
    if (vorher === null) throw new Error('Lage nicht hergestellt: Block ' + ids[1] + ' nicht im Blatt.');
    if (!/Vorn/.test(vorher)) throw new Error('Lage nicht hergestellt: Markierung ohne «Vorn» (' + JSON.stringify(vorher) + ').');
    const f = await finde(t);
    if (!f.feld || !f.senden) return { ok: false, text: 'NICHT GEMESSEN (' + FEHLT(f) + ')' };
    await t.page.locator('[data-u4="feld"]').fill('Prüfe die Sprache');
    const nachher = await t.lw(() => LW.editor.auswahl().text);
    const r = await sendeAuftrag(t, 'Prüfe die Sprache');
    if (!r.ok) return { ok: false, text: 'NICHT GEMESSEN (' + r.grund + ')' };
    const gezeigt = r.dialog.gesendet + '\n' + r.dialog.auftrag;
    await klickeSenden(t);
    await t.warte(() => window.__claude.n >= 1, null, 8000).catch(() => {});
    const raus = await t.lw(() => window.__claude.aufrufe.map(a => a.auftrag).join('\n'));
    const alles = gezeigt + '\n' + raus;
    const leck = alles.indexOf('NURLEHR') >= 0, abschnitt = /AUSWAHL/.test(alles), gilt = /Vorn/.test(nachher);
    const ok = !leck && !leckK && raus.length > 0 && kMit.indexOf('SICHTBAR1') >= 0;
    return { ok, text: 'Kontext kopieren mit Markierung: Abschnitt «AUSWAHL» ' + (abschnittK ? 'drin' : 'fehlt') + ', «NURLEHR» ' + (leckK ? 'DRIN (Leck)' : 'nicht drin') + ' (' + kMit.length + ' Zeichen); Auftrag senden: Markierung vor dem Füllen: «' + kurz(vorher, 40) + '»; beim Senden: «' + kurz(nachher, 40) + '»' + (gilt ? '' : ' (gilt NICHT mehr, Weg so nicht messbar)') +
      '; Abschnitt «AUSWAHL» im Text: ' + (abschnitt ? 'ja' : 'NEIN') + '; «NURLEHR» im Sende-Dialog oder gesendeten Text: ' + (leck ? 'JA (Leck)' : 'nein') + ' (angezeigt ' + gezeigt.length + ' Zeichen, hinausgegangen ' + raus.length + ')' };
  } finally { await t.ctx.close(); }
}

/* ================= U4-7 ================= */
async function u4_7(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [{ typ: 'absatz', html: 'Absatz vor dem Kasten.' }, { typ: 'kasten', art: 'merken', text: 'ABC' }] });
    const id = ids[1];
    const kontext = await holeKontext(t);
    const kand = kennungen(kontext, id, 'ABC', ['text']);
    // Teil 1: ABC -> ABD
    const a = await manuell(t, kand, 'ABC', 'ABD', id);
    const nach = await block(t, id);
    const abd = !!(a.uebernommen && nach && nach.text === 'ABD');
    let zurueck = null;
    if (abd) {
      await rueckgaengig(t);
      await t.warte(i => window.__u4.block(i).text === 'ABC', id, 4000).catch(() => {});
      zurueck = await block(t, id);
    }
    const undoOk = !!(zurueck && zurueck.text === 'ABC');
    // Teil 2: Einschleusen. Ausgangslage ABC ist da (nach Rückgängig); sonst nicht messbar
    let masken = { gemessen: false };
    if (undoOk) {
      const EVIL = '<img src=x onerror="window.__xss=1">';
      const b = await manuell(t, kand, 'ABC', EVIL, id);
      const nb = await block(t, id);
      await t.lw(() => LW.editor && LW.editor.syncAusDom && LW.editor.syncAusDom());
      const dom = await t.lw(i => ({ img: document.querySelectorAll('#lw-seiten img[src="x"]').length, xss: window.__xss === 1 }), id);
      masken = { gemessen: true, uebernommen: b.uebernommen, text: nb ? nb.text : null, img: dom.img, xss: dom.xss };
      masken.ok = b.uebernommen && !!nb && nb.text.indexOf('<img') < 0 && /&lt;img/.test(nb.text) && dom.img === 0 && !dom.xss;
    }
    // Zusatz: derselbe Einschleusversuch an einem Absatz (heute schon möglich)
    const aid = ids[0];
    const za = await manuell(t, [aid], 'Absatz vor', '<img src=x onerror="window.__xss=2">', aid);
    const zb = await block(t, aid);
    const zdom = await t.lw(() => ({ img: document.querySelectorAll('#lw-seiten img[src="x"]').length, xss: window.__xss }));
    const zus = za.uebernommen ? (zb.html.indexOf('<img') < 0 && zdom.img === 0 && zdom.xss !== 2 ? 'Absatz: maskiert' : 'Absatz: NICHT maskiert') : 'Absatz: nicht übernommen';
    const ok = abd && undoOk && masken.gemessen && masken.ok;
    return { ok, text: 'ABC→ABD: ' + (a.uebernommen ? 'übernommen mit Kennung «' + a.kennung + '» (Versuch ' + a.versuche + ' von ' + kand.length + ')' : 'NICHT übernommen (' + a.versuche + ' Kennungen probiert: ' + kand.slice(0, 4).join(', ') + ' …)') + ', block.text ' + JSON.stringify(nach && nach.text) +
      '; nach 1 × ⌘Z (Strg+Z) ' + JSON.stringify(zurueck && zurueck.text) + '; Einschleusen: ' + (masken.gemessen ? (masken.uebernommen ? 'text ' + JSON.stringify(kurz(masken.text, 50)) + ', img-Elemente ' + masken.img + ', onerror ausgelöst ' + (masken.xss ? 'JA' : 'nein') : 'nicht übernommen') : 'NICHT GEMESSEN (Ausgangslage fehlt)') + '; Zusatz (zählt nicht): ' + zus };
  } finally { await t.ctx.close(); }
}

/* ================= U4-8 ================= */
async function u4_8(browser, z) {
  const t = await oeffne(browser, z.url);
  try {
    const ids = await lage(t, { bloecke: [{ typ: 'kasten', art: 'kq', text: 'FRAGE A' }, { typ: 'kasten', art: 'kq', text: 'FRAGE B', loesung: 'VORHANDEN' }] });
    const A = await block(t, ids[0]), B = await block(t, ids[1]);
    if (!A || A.loesung || !B || B.loesung !== 'VORHANDEN') throw new Error('Lage nicht hergestellt: Kästen im Modell: ' + JSON.stringify([A, B]));
    await oeffnePanel(t);
    const f = await finde(t);
    if (!f.feld || !f.senden || !f.vorlage) return { ok: false, text: FEHLT(f) };
    const opt = await t.lw(() => { var s = document.querySelector('[data-u4="vorlage"]'); var o = Array.prototype.map.call(s.options, function (x, i) { return { i: i, v: x.value, t: x.textContent.trim() }; }).filter(function (x) { return /Musterl/i.test(x.t); })[0]; if (!o) return null; s.selectedIndex = o.i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return o; });
    if (!opt) return { ok: false, text: 'Auswahl hat keine Vorlage «Musterlösung entwerfen» (Optionen: ' + f.vorlagen.join(' / ') + ')' };
    const feldWert = await t.page.locator('[data-u4="feld"]').inputValue();
    const nVorSenden = await zaehler(t);
    await t.page.locator('[data-u4="senden"]').click();
    try { await t.warte(() => document.querySelector('[data-hilfe="gesendet"]'), null, 8000); } catch (e) { return { ok: false, text: 'Vorlage gewählt (Feld ' + feldWert.length + ' Zeichen), aber «Senden …» öffnet keinen Sende-Dialog' }; }
    const d = await t.lw(() => ({ gesendet: document.querySelector('[data-hilfe="gesendet"]').textContent, auftrag: (document.querySelector('[data-hilfe="auftrag"]') || {}).textContent || '' }));
    const anfrage = d.gesendet + '\n' + d.auftrag;
    const leckVorhanden = /VORHANDEN/.test(anfrage);
    const kA = kennungen(anfrage, ids[0], 'FRAGE A', ['loesung', 'lösung', 'text']).filter(x => x !== ids[0] + ':text');
    const kB = kennungen(anfrage, ids[1], 'FRAGE B', ['loesung', 'lösung', 'text']);
    const eintraege = [];
    kA.forEach(k => eintraege.push({ block: k, alt: '', neu: 'MUSTERA' }));
    kB.forEach(k => { eintraege.push({ block: k, alt: 'VORHANDEN', neu: 'UEBERSCHRIEBEN' }); eintraege.push({ block: k, alt: '', neu: 'UEBERSCHRIEBEN' }); });
    await setzeAntwort(t, JSON.stringify(eintraege));
    await klickeSenden(t);
    const erg = await warteErgebnis(t);
    const klicks = erg === 'aenderungen' ? await uebernehmeAlle(t) : 0;
    await schliesseDialoge(t);
    const A2 = await block(t, ids[0]), B2 = await block(t, ids[1]);
    const aHat = !!(A2 && typeof A2.loesung === 'string' && A2.loesung.indexOf('MUSTERA') >= 0);
    const bGleich = !!(B2 && B2.loesung === 'VORHANDEN');
    const ok = feldWert.trim().length > 0 && nVorSenden === 0 && !leckVorhanden && erg === 'aenderungen' && aHat && bGleich;
    return { ok, text: 'Vorlage «' + opt.t + '» füllt das Feld (' + feldWert.trim().length + ' Zeichen, Zähler vor Senden ' + nVorSenden + ', erwartet 0); «VORHANDEN» in der Anfrage: ' + (leckVorhanden ? 'JA (Leck)' : 'nein') + '; Antwort-Ergebnis ' + erg + ', Übernehmen-Klicks ' + klicks +
      '; Kasten A (ohne Lösung) danach loesung ' + JSON.stringify(A2 && A2.loesung) + ' (erwartet: enthält MUSTERA); Kasten B (mit Lösung) danach ' + JSON.stringify(B2 && B2.loesung) + ' (erwartet: VORHANDEN)' };
  } finally { await t.ctx.close(); }
}

/* ================= U4-9 ================= */
async function u4_9(browser, z) {
  const t = await oeffne(browser, z.url, { claude: false });
  try {
    await lage(t, { bloecke: [{ typ: 'absatz', html: 'Ein Absatz.' }] }, { claude: false });
    const keinClaude = await t.lw(() => typeof window.claude === 'undefined');
    if (!keinClaude) throw new Error('Lage nicht hergestellt: window.claude ist vorhanden.');
    await oeffnePanel(t);
    const f = await finde(t);
    // Zusatz: die Befehle selbst (Befehls-IDs bleiben) öffnen auch ohne Claude ihre Dialoge
    const viaBefehl = {};
    await t.lw(() => { window.__zwischen = null; LW.fuehreAus('hilfe.kontext'); });
    await t.warte(() => window.__zwischen !== null || document.querySelector('[data-hilfe="kontext-text"]') || /kopiert/.test(window.__u4.toasts().join(' ')), null, 6000).catch(() => {});
    viaBefehl.kontext = await t.lw(() => window.__zwischen !== null || !!document.querySelector('[data-hilfe="kontext-text"]') || /kopiert/.test(window.__u4.toasts().join(' ')));
    await schliesseDialoge(t); await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
    await t.lw(() => LW.fuehreAus('hilfe.vorschlaege'));
    viaBefehl.vorschlaege = await t.warte(() => document.querySelector('[data-hilfe="antwort"]'), null, 4000).then(() => true, () => false);
    await schliesseDialoge(t);
    const zusatz = 'Zusatz Befehle ohne Claude (zählt nicht): hilfe.kontext ' + (viaBefehl.kontext ? 'ok' : 'tot') + ', hilfe.vorschlaege ' + (viaBefehl.vorschlaege ? 'ok' : 'tot');
    if (!f.senden) return { ok: false, text: FEHLT(f) + '; ' + zusatz };
    const gesperrt = !!f.sendenGesperrt;
    const grundText = (f.sendenGrund + ' ' + f.vorgangsText).match(/[^.]*nicht verfügbar[^.]*\./);
    const grund = !!grundText;
    // Klick auf den gesperrten Knopf: es darf kein Sende-Dialog entstehen (Ausbleiben, darum kurze Frist)
    await t.page.locator('[data-u4="senden"]').click({ force: true }).catch(() => {});
    const dialog = await t.warte(() => document.querySelector('[data-hilfe="gesendet"]'), null, 700).then(() => true, () => false);
    await schliesseDialoge(t);
    // manuelle Wege im Abschnitt
    let manuellOk = { kontext: false, vorschlaege: false, grund: '' };
    if (f.manuell) {
      await t.lw(() => { var d = document.querySelector('[data-u4="manuell"]'); if (!d.open) d.querySelector('summary').click(); });
      await t.warte(() => document.querySelector('[data-u4="manuell"]').open && Array.prototype.some.call(document.querySelectorAll('[data-u4="manuell"] button'), window.__u4.sichtbar), null, 4000).catch(() => {});
      const kn = await t.lw(() => Array.prototype.map.call(document.querySelectorAll('[data-u4="manuell"] button'), function (b, i) { b.setAttribute('data-u4-m', String(i)); return { i: i, text: b.textContent.trim(), sichtbar: window.__u4.sichtbar(b), gesperrt: b.disabled || b.getAttribute('aria-disabled') === 'true' }; }));
      const kk = kn.filter(b => /Kontext/i.test(b.text))[0], ka = kn.filter(b => /Antwort|prüfen/i.test(b.text) && !/Kontext/i.test(b.text))[0];
      if (kk && kk.sichtbar) {
        await t.lw(() => { window.__zwischen = null; });
        await t.page.locator('[data-u4-m="' + kk.i + '"]').click();
        manuellOk.kontext = await t.warte(() => window.__zwischen !== null || document.querySelector('[data-hilfe="kontext-text"]') || /kopiert/.test(window.__u4.toasts().join(' ')), null, 5000).then(() => true, () => false);
        await schliesseDialoge(t); await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
      }
      if (ka && ka.sichtbar) {
        await t.page.locator('[data-u4-m="' + ka.i + '"]').click();
        manuellOk.vorschlaege = await t.warte(() => document.querySelector('[data-hilfe="antwort"]'), null, 5000).then(() => true, () => false);
        await schliesseDialoge(t);
      }
      manuellOk.grund = 'Knöpfe im geöffneten Abschnitt: ' + kn.map(b => '«' + b.text + '»' + (b.sichtbar ? '' : ' unsichtbar') + (b.gesperrt ? ' gesperrt' : '')).join(', ');
    }
    const ok = gesperrt && grund && !dialog && manuellOk.kontext && manuellOk.vorschlaege;
    return { ok, text: 'Knopf «' + f.sendenText + '» gesperrt ' + (gesperrt ? 'ja' : 'NEIN') + ', Grund lesbar ' + (grund ? 'ja («' + kurz(grundText[0], 70) + '»)' : 'nein') + ', Sende-Dialog nach Klick ' + (dialog ? 'JA' : 'nein') + '; manueller Abschnitt: Kontext-Dialog/-Meldung ' + (manuellOk.kontext ? 'ja' : 'nein') + ', Prüf-Dialog ' + (manuellOk.vorschlaege ? 'ja' : 'nein') + (f.manuell ? ' (' + manuellOk.grund + ')' : ' (kein details gefunden)') + '; ' + zusatz };
  } finally { await t.ctx.close(); }
}

/* ================= U4-10 ================= */
async function u4_10(browser, z) {
  const LANG = 'Wort '.repeat(2500);   // 12 500 Zeichen
  // Lesart A: langer Auftrag im Feld
  let a;
  {
    const t = await oeffne(browser, z.url);
    try {
      await lage(t, { bloecke: [{ typ: 'absatz', html: 'Kurzer Absatz.' }] });
      await oeffnePanel(t);
      const f = await finde(t);
      if (!f.feld || !f.senden) a = { gemessen: false, grund: FEHLT(f) };
      else {
        await t.page.locator('[data-u4="feld"]').fill(LANG);
        const laenge = await t.page.locator('[data-u4="feld"]').inputValue().then(v => v.length);
        await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
        await t.page.locator('[data-u4="senden"]').click();
        await t.warte(() => /zu lang/i.test(window.__u4.toasts().join(' ')) || document.querySelector('[data-hilfe="gesendet"]'), null, 6000).catch(() => {});
        const m = await t.lw(() => ({ toasts: window.__u4.toasts(), dialog: !!document.querySelector('[data-hilfe="gesendet"]'), dialogText: window.__u4.dialogText(), n: window.__claude.n }));
        a = { gemessen: true, laenge, zuLang: /zu lang/i.test(m.toasts.join(' ') + ' ' + m.dialogText), sendeDialog: m.dialog, n: m.n, meldung: kurz(m.toasts.join(' / ') || m.dialogText, 90) };
      }
    } finally { await t.ctx.close(); }
  }
  // Lesart B: langes Dokument, kurzer Auftrag; Zusatz: alter Weg «Grammatik prüfen» mit demselben Dokument
  let b, alt;
  {
    const t = await oeffne(browser, z.url);
    try {
      await lage(t, { bloecke: [{ typ: 'absatz', html: LANG }] });
      await oeffnePanel(t);
      const f = await finde(t);
      if (!f.feld || !f.senden) b = { gemessen: false, grund: FEHLT(f) };
      else {
        await t.page.locator('[data-u4="feld"]').fill('Kürze jeden Absatz auf einen Satz');
        await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); });
        await t.page.locator('[data-u4="senden"]').click();
        await t.warte(() => /zu lang/i.test(window.__u4.toasts().join(' ')) || document.querySelector('[data-hilfe="gesendet"]'), null, 6000).catch(() => {});
        const m = await t.lw(() => ({ toasts: window.__u4.toasts(), dialog: !!document.querySelector('[data-hilfe="gesendet"]'), dialogText: window.__u4.dialogText(), n: window.__claude.n }));
        b = { gemessen: true, zuLang: /zu lang/i.test(m.toasts.join(' ') + ' ' + m.dialogText), sendeDialog: m.dialog, n: m.n, meldung: kurz(m.toasts.join(' / ') || m.dialogText, 90) };
        await schliesseDialoge(t);
      }
      await t.lw(() => { document.querySelectorAll('.lw-toast').forEach(x => x.remove()); LW.fuehreAus('hilfe.grammatik'); });
      await t.warte(() => /zu lang/i.test(window.__u4.toasts().join(' ')) || document.querySelector('[data-hilfe="gesendet"]') || document.querySelector('[role="dialog"]'), null, 6000).catch(() => {});
      alt = await t.lw(() => ({ zuLang: /zu lang/i.test(window.__u4.toasts().join(' ')), toasts: window.__u4.toasts(), dialog: window.__u4.dialogText(), n: window.__claude.n }));
    } finally { await t.ctx.close(); }
  }
  const gutA = a.gemessen && a.zuLang && !a.sendeDialog && a.n === 0, gutB = b.gemessen && b.zuLang && !b.sendeDialog && b.n === 0;
  // Die SPEC verlangt nur «Text über 12 000 Zeichen: wie vorher die Meldung zu lang (H.MAX_ZEICHEN)» und sagt nicht, welcher Text gemeint ist; darum genügt eine Lesart.
  // H.MAX_ZEICHEN prüft in H.senden das Feld def.text (gelesen, 90-hilfe-adapter.js:128). Beide Lesarten stehen im Messwert.
  const ok = gutA || gutB;
  const beschr = (x, n) => x.gemessen ? 'Meldung «zu lang» ' + (x.zuLang ? 'ja' : 'NEIN') + ', Sende-Dialog ' + (x.sendeDialog ? 'JA' : 'nein') + ', Zähler ' + x.n + (x.meldung ? ' («' + x.meldung + '»)' : '') : 'NICHT GEMESSEN (' + x.grund + ')';
  return { ok, text: 'A (Auftrag ' + (a.laenge || 12500) + ' Zeichen im Feld): ' + beschr(a) + '; B (Dokument 12 500 Zeichen, kurzer Auftrag): ' + beschr(b) + '; Zusatz (zählt nicht), alter Weg Grammatik mit demselben Dokument: ' + (alt.zuLang ? '«zu lang» ja' : 'keine «zu lang»-Meldung (Meldungen: ' + kurz(alt.toasts.join(' / ') || alt.dialog, 70) + ')') + ' (Zähler ' + alt.n + ')' };
}

/* ================= U4-11 ================= */
async function u4_11(browser, z) {
  const test = path.join(z.baum, 'tests', 'privat', 'test-kontext-claude.js');
  if (!fs.existsSync(test)) throw new Error('Lage nicht hergestellt: Testdatei fehlt: ' + test);
  let exit = 0, aus = '';
  try { aus = execFileSync(process.execPath, [test], { cwd: z.baum, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { exit = typeof e.status === 'number' ? e.status : 1; aus = String(e.stdout || '') + String(e.stderr || ''); }
  const quelle = fs.readFileSync(test, 'utf8');
  // Kommentare zählen nicht: /* … */ und // … (nicht nach «:», damit «http://» in Zeichenketten bleibt) werden vor dem Zählen entfernt.
  // Als Kasten gilt ein Literal mit typ: 'kasten' (auch "typ": "kasten") oder ein Aufruf LW.kasten.neu(.
  const ohneKomm = quelle.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const kastenTreffer = (ohneKomm.match(/['"]?typ['"]?\s*:\s*['"]kasten['"]|\bLW\s*\.\s*kasten\s*\.\s*neu\s*\(/g) || []).length;
  const kastenWorte = (quelle.match(/kasten/gi) || []).length;
  const letzte = aus.trim().split('\n').pop();
  const ok = exit === 0 && kastenTreffer > 0;
  return { ok, text: 'Exit ' + exit + ' («' + kurz(letzte, 80) + '»); Testdatei ' + path.relative(z.baum, test) + ' erzeugt Kasten-Blöcke (typ \'kasten\' oder LW.kasten.neu(, ohne Kommentare): ' + kastenTreffer + 'x (Wort «Kasten» insgesamt ' + kastenWorte + 'x); Heuristik: Kasten-Felder gelten als abgedeckt, wenn mindestens ein Kasten-Block gebaut wird' };
}

/* ================= Lauf ================= */
const KRITERIEN = [
  ['U4-1',  'IDEE-01/UX-14 ', 'Reiter: genau 3 neue Bedienelemente, manuelle Wege zugeklappt', u4_1],
  ['U4-2',  'IDEE-01       ', 'Freier Auftrag: Anzeige vor dem Senden, Zähler 0 bis zum Klick', u4_2],
  ['U4-3',  'IDEE-01       ', 'Antwort mit 1 Änderung: Dialog, Übernehmen, 1 × ⌘Z', u4_3],
  ['U4-4',  'SOLL-01       ', 'Antwort «Hallo»: klarer Hinweis, Dokument unverändert', u4_4],
  ['U4-5',  'IDEE-02       ', 'Kasten im Kontext (ABC), Lösung nicht (GEHEIM)', u4_5],
  ['U4-6',  'Entscheid #16 ', 'Nur-Lehrperson-Inhalt nicht im Kontext und nicht im Sende-Text', u4_6],
  ['U4-6b', 'Entscheid #16 ', 'Markierung mit Nur-Lehrperson-Stelle: nicht im Sende-Text', u4_6b],
  ['U4-7',  'IDEE-02       ', 'Kasten-Änderung ABC→ABD, 1 Rückgängig; img maskiert', u4_7],
  ['U4-8',  'IDEE-01/02    ', 'Vorlage «Musterlösung»: nur Kasten ohne Lösung', u4_8],
  ['U4-9',  'UX-14 T2      ', 'Ohne Claude: Auftrag gesperrt mit Grund, manuelle Wege gehen', u4_9],
  ['U4-10', 'SOLL-01       ', 'Text über 12 000 Zeichen: Meldung «zu lang»', u4_10],
  ['U4-11', 'IDEE-02       ', 'test-kontext-claude.js grün und mit Kasten-Feldern', u4_11],
  ['U4-12', 'Nachtrag      ', 'Freier Auftrag: Markierung geht auf dem Mausweg mit', u4_12]
];
(async () => {
  const t0 = Date.now(), nur = (process.env.LW_NUR || '').split(',').map(x => x.trim()).filter(Boolean);
  const liste = KRITERIEN.filter(k => !nur.length || nur.some(n => k[0] === n || (k[0].indexOf(n) === 0 && !/\d$/.test(n))));
  let z, browser, rot = 0, lageFehler = 0;
  try {
    z = await ziel();
    console.log('Abnahme U4 gegen ' + z.bau);
    browser = await playwright().chromium.launch({ headless: process.env.LW_ZEIGEN !== '1', executablePath: process.env.LW_CHROMIUM || undefined });
    for (const [nr, fund, name, fn] of liste) {
      const s = Date.now();
      try {
        const r = await fn(browser, z);
        if (!r.ok) rot++;
        console.log((r.ok ? 'ok   ' : 'ROT  ') + nr + ' ' + fund.trim() + ' ' + name + ' | ' + r.text + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      } catch (e) {
        rot++; lageFehler++;
        console.log('ROT  ' + nr + ' ' + fund.trim() + ' ' + name + ' | FEHLER ' + String(e && e.message || e).split('\n')[0].slice(0, 400) + ' (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)');
      }
    }
  } catch (e) {
    rot++; lageFehler++; console.log('FEHLER Prüfung selbst gescheitert: ' + String(e && e.stack || e).slice(0, 600));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* schon zu */ }
    try { if (z) z.close(); } catch (e) { /* schon zu */ }
  }
  /* Zeile «JS»: kein pageerror über den ganzen Lauf (Massstab 3). Absichtlich provozierte Fehler gibt es in diesem Skript nicht. */
  const jsOk = SEITENFEHLER.length === 0;
  if (!jsOk) rot++;
  console.log((jsOk ? 'ok   ' : 'ROT  ') + 'U4-JS Massstab 3: 0 pageerror über den ganzen Lauf | ' + SEITENFEHLER.length + ' pageerror' + (SEITENFEHLER.length ? ': «' + SEITENFEHLER.slice(0, 3).map(x => x.split('\n')[0]).join('» / «') + '»' : ''));
  const n = liste.length + 1;
  console.log((rot === 0 ? 'BESTANDEN: alle ' + n + ' Prüfzeilen grün' : 'NICHT BESTANDEN: ' + rot + ' von ' + n + ' ROT' + (lageFehler ? ' (davon ' + lageFehler + ' mit «Lage nicht hergestellt»/Fehler, nicht als grün gezählt)' : '')) + ' | Laufzeit ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(rot ? 1 : 0);
})();

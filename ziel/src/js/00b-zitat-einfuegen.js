/* == 00b-zitat-einfuegen.js: «Editor-Zitat-Einfuegen», window.einfuegenHtml(html, {vorlage,text,quelle}) -> true|false. Herkunft: David (Craft Anything), eigener Code; übernommen am 2026-11-27 aus lernwerkzeug/editor-zitat-einfuegen/zitat-einfuegen.js, Inhalt unverändert. Früh geladen, weil die Datei sich die Schreibmarke ab dem Laden merkt. Die Anbindung an den Editor steht in 10b-zitat-anbindung.js. == */
/*
 * zitat-einfuegen.js
 * einfuegenHtml(html, { vorlage, text, quelle }) -> true | false
 *
 * Grundregel: Alles wird VORHER an einer Kopie entschieden. Es läuft höchstens
 * EIN execCommand('insertHTML'); es gibt keine Probeläufe und kein internes
 * Undo (ein verworfener Versuch liesse sich sonst wiederherstellen).
 *
 * Gemessen in Chrome 158 und WebKit (macOS 27.2). Zwei Wege:
 *
 * «Einfrieren»: Nachbarblöcke (und beim Ersetzen auch die Zielblöcke) sind für
 * die Dauer des Befehls contenteditable="false" und inline-block, reine
 * Leerraum-Textknoten sind kurz geleert. Der Browser kann dann nichts in sie
 * hineinschachteln und nimmt Zielblöcke nur als Ganzes weg; Rückgängig setzt
 * dieselben Knoten wieder ein. Gilt für reines Einfügen zwischen Blöcken und
 * für Ersetzen, wenn danach nichts mehr folgt; in Chromium auch mit Folgendem
 * (WebKit setzt das Neue dann hinter den folgenden Block).
 *
 * «Inhalt ersetzen»: Die Auswahl läuft vom Anfang des ersten bis zum Ende des
 * letzten betroffenen Blocks. Gilt nur, wenn der Bereich in einem <p> oder in
 * losem Text beginnt (sonst verschachtelt der Browser das Neue).
 *
 * Geht keiner von beiden, wird der Block ohne Teilen NACH dem Cursor-Block
 * eingefügt; geht auch das nicht (oder wäre Markiertes nicht sauber
 * ersetzbar), ist die Rückgabe false und nichts wurde verändert.
 *
 * Nachgesäubert wird nur im eingefügten Bereich und nur durch Entfernen der
 * Hilfsattribute: Ohne sie räumt der Browser leere <span> u.ä. weg. Texte oder
 * Knoten nachträglich zu ändern, zerstört Rückgängig bzw. Wiederherstellen.
 */
(function () {
  'use strict';

  const ERLAUBT = new Set(['blockquote', 'p', 'em', 'strong', 'br']);
  const SAMT_INHALT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template',
    'noscript', 'svg', 'math', 'textarea', 'title', 'select', 'xmp', 'noembed', 'noframes',
    'applet', 'canvas', 'audio', 'video', 'frameset', 'head']);
  // Alles, was als eigener Block gilt (der Rest ist Text bzw. Inline-Inhalt).
  const BLOCK = /^(P|H[1-6]|DIV|ADDRESS|BLOCKQUOTE|UL|OL|LI|DL|DT|DD|TABLE|PRE|FIGURE|HR|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|NAV|MAIN|FORM|FIELDSET|DETAILS|CENTER)$/;
  // Nur solche Hüllen dürfen ohne Inhalt als leer gelten (und ohne Kennzeichen).
  const FORMATHUELLE = /^(STRONG|B|I|U|S|FONT|SPAN|EM)$/;
  // Angeschnittene Blöcke, von denen nach dem Schnitt nichts übrig sein kann.
  const SCHNITTBLOCK = /^(P|H[1-6]|DIV|ADDRESS|BLOCKQUOTE|UL|OL|LI|PRE)$/;
  // Diese lassen sich nicht einfrieren (gemessen).
  const NICHT_FRIERBAR = /^(svg|video|canvas)$/i;
  // Eigenschaften, die der Browser als «überflüssig» entfernt, wenn sie geerbt sind.
  const GEERBT = /^(color|caret-color|background-color|font(-.*)?|letter-spacing|word-spacing|line-height|text-(align|indent|transform|decoration.*)|white-space(-collapse)?|text-wrap.*|vertical-align|orphans|widows)$/;
  const EIS = 'display:inline-block !important;min-width:1px !important;min-height:1px !important;' +
    'visibility:visible !important;float:none !important;position:static !important';
  const LEERRAUM = /^[ \t\r\n\f]*$/;
  const MARKE = 'data-ze-schutz';
  const ENDE = 'data-ze-ende';
  // WebKit (gemessen) streicht contenteditable aus eingefügtem HTML, auch bei
  // Redo. Bestehende Elemente damit dürfen dort nicht neu eingefügt werden.
  const WEBKIT = navigator.vendor === 'Apple Computer, Inc.';
  // Nur in Chromium gemessen: «Einfrieren» ersetzt auch dann exakt, wenn noch
  // etwas folgt. Überall sonst gilt es nur, wenn nichts mehr folgt.
  const CHROMIUM = navigator.vendor === 'Google Inc.';

  /* ---------- Textfeld und gemerkte Stelle ---------- */

  let gemerkt = null; // { feld, range } oder null
  let fokusWeg = false; // Das gemerkte Feld hat den Fokus abgegeben.

  const element = knoten => (knoten && knoten.nodeType === 1 ? knoten : knoten && knoten.parentElement);

  function istBearbeitbarMarkiert(el) {
    const wert = el.getAttribute('contenteditable');
    return wert !== null && /^(|true|plaintext-only)$/i.test(wert);
  }

  function istSchreibschutz(el) {
    return el.hasAttribute('data-nurlesen') ||
      (el.getAttribute('contenteditable') || '').toLowerCase() === 'false';
  }

  // Äusserstes bearbeitbares Element; sonst das äusserste schreibgeschützte.
  function feldVon(knoten) {
    let bearbeitbar = null;
    let geschuetzt = null;
    for (let el = element(knoten); el; el = el.parentElement) {
      if (istBearbeitbarMarkiert(el)) bearbeitbar = el;
      else if (istSchreibschutz(el)) geschuetzt = el;
    }
    return bearbeitbar || geschuetzt;
  }

  function merken() {
    const auswahl = document.getSelection();
    if (!auswahl || !auswahl.rangeCount) return;
    const range = auswahl.getRangeAt(0).cloneRange();
    const anfang = feldVon(range.startContainer);
    const ende = feldVon(range.endContainer);
    if (!anfang && !ende) return; // Dialog, Knopf usw.: gemerkte Stelle bleibt.
    if (anfang && anfang !== ende) {
      // Dreifachklick kann knapp hinter dem Feld enden: dort ist nichts markiert.
      const rest = document.createRange();
      rest.setStart(anfang, anfang.childNodes.length);
      if (rest.compareBoundaryPoints(Range.START_TO_END, range) >= 0) {
        rest.setEnd(range.endContainer, range.endOffset);
        if (LEERRAUM.test(rest.toString())) range.setEnd(anfang, anfang.childNodes.length);
      }
    }
    if (anfang && anfang === feldVon(range.endContainer)) {
      // WebKit (gemessen): Beim Schliessen eines Dialogs bekommt das Feld den
      // Fokus zurück, mit dem Cursor ganz am Anfang. Das hat niemand gewählt.
      if (fokusWeg && gemerkt && gemerkt.feld === anfang && range.collapsed &&
          anfang.contains(gemerkt.range.startContainer) &&
          amAnfangVon(anfang, range.startContainer, range.startOffset)) return;
      fokusWeg = false;
      gemerkt = { feld: anfang, range };
    }
    else gemerkt = null; // Markierung über Feldgrenzen: kein eindeutiges Ziel.
  }

  // Ist (knoten, offset) ganz am Anfang von el?
  function amAnfangVon(el, knoten, offset) {
    const r = document.createRange();
    r.setStart(el, 0);
    r.setEnd(knoten, offset);
    const stueck = r.cloneContents();
    return r.toString().trim() === '' && !stueck.querySelector('br, img, hr');
  }

  function schreibgeschuetzt(feld, range) {
    for (const knoten of [range.startContainer, range.endContainer]) {
      for (let el = element(knoten); el; el = el.parentElement) {
        if (istSchreibschutz(el)) return true;
      }
    }
    // plaintext-only kann kein HTML aufnehmen.
    return !feld.isContentEditable ||
      (feld.getAttribute('contenteditable') || '').toLowerCase() === 'plaintext-only';
  }

  /* ---------- Filtern (inertes Dokument, Neuaufbau) ---------- */

  const hatInhalt = knoten => !LEERRAUM.test(knoten.textContent);

  // Geparstes HTML nur über die Prototyp-Getter lesen: <input name="childNodes">
  // in einem <form> überschreibt sonst die Eigenschaften (DOM Clobbering).
  const getter = (proto, name) => {
    const lesen = Object.getOwnPropertyDescriptor(proto, name).get;
    return knoten => lesen.call(knoten);
  };
  const kinderVon = getter(Node.prototype, 'childNodes');
  const typVon = getter(Node.prototype, 'nodeType');
  const datenVon = getter(CharacterData.prototype, 'data');
  const nameVon = getter(Element.prototype, 'localName');
  const raumVon = getter(Element.prototype, 'namespaceURI');
  const istBlockKnoten = knoten => knoten.nodeName === 'P' || knoten.nodeName === 'BLOCKQUOTE';

  function neuAufbauen(quelle, doc) {
    const ergebnis = [];
    for (const kind of Array.from(kinderVon(quelle))) {
      const typ = typVon(kind);
      if (typ === 3) {
        ergebnis.push(doc.createTextNode(datenVon(kind)));
        continue;
      }
      if (typ !== 1) continue; // Kommentare u.ä.
      const name = nameVon(kind);
      if (SAMT_INHALT.has(name)) continue;
      const kinder = neuAufbauen(kind, doc);
      const html = raumVon(kind) === 'http://www.w3.org/1999/xhtml';
      if (!html || !ERLAUBT.has(name)) {
        for (const k of kinder) ergebnis.push(k);
        continue;
      }
      if (name === 'br') {
        ergebnis.push(doc.createElement('br'));
        continue;
      }
      const neu = () => {
        const el = doc.createElement(name);
        const wert = name === 'blockquote' ? Element.prototype.getAttribute.call(kind, 'data-vorlage') : null;
        if (wert !== null) el.setAttribute('data-vorlage', wert);
        return el;
      };
      if (name === 'blockquote') {
        const el = neu();
        el.append(...kinder);
        ergebnis.push(el);
      } else if (name === 'p') {
        // Blöcke dürfen nie in einem <p> stehen: den Absatz darum herum teilen.
        let absatz = neu();
        for (const k of kinder) {
          if (istBlockKnoten(k)) {
            ergebnis.push(absatz, k);
            absatz = neu();
          } else absatz.append(k);
        }
        ergebnis.push(absatz);
      } else if (kinder.some(istBlockKnoten)) {
        ergebnis.push(...kinder); // em/strong um Blöcke: nur die Blöcke behalten.
      } else {
        const el = neu();
        el.append(...kinder);
        ergebnis.push(el);
      }
    }
    return ergebnis;
  }

  // Leere Elemente weg, Leerraum so vereinfachen, dass der Browser nichts umschreibt.
  function aufraeumen(wurzel) {
    wurzel.normalize();
    for (const el of [...wurzel.querySelectorAll('p, blockquote, em, strong')].reverse()) {
      if (!hatInhalt(el) && !el.querySelector('br')) {
        el.replaceWith(...el.childNodes);
      }
    }
    wurzel.normalize();
    for (const block of [wurzel, ...wurzel.querySelectorAll('p, blockquote')]) {
      leerraumVereinfachen(block);
    }
    wurzel.normalize();
  }

  function leerraumVereinfachen(block) {
    const texte = [];
    (function sammeln(k) {
      for (const kind of k.childNodes) {
        if (kind.nodeType === 3) texte.push(kind);
        else if (kind.nodeName === 'BR' || istBlockKnoten(kind)) texte.push(null);
        else if (kind.nodeType === 1) sammeln(kind);
      }
    })(block);
    // «null» ist eine Zeilen- oder Blockgrenze.
    let amAnfang = true;
    texte.forEach((t, i) => {
      if (!t) { amAnfang = true; return; }
      let daten = t.data.replace(/[ \t\r\n\f]+/g, ' ');
      if (amAnfang) daten = daten.replace(/^ /, '');
      if (!texte[i + 1]) daten = daten.replace(/ $/, '');
      if (daten) amAnfang = daten.endsWith(' ');
      t.data = daten;
    });
  }

  function filtern(html, vorlage, doc) {
    const geparst = new DOMParser().parseFromString('<body>' + html, 'text/html');
    const wurzel = doc.createElement('div');
    for (const k of neuAufbauen(geparst.body, doc)) wurzel.append(k);
    aufraeumen(wurzel);

    // Loser Text bzw. Inline-Inhalt auf oberster Ebene kommt in einen Absatz.
    const bloecke = [];
    let lose = null;
    const abschliessen = () => {
      if (lose && hatInhalt(lose)) bloecke.push(lose);
      lose = null;
    };
    for (const k of [...wurzel.childNodes]) {
      if (istBlockKnoten(k)) {
        abschliessen();
        if (hatInhalt(k)) bloecke.push(k);
      } else {
        if (!lose) lose = doc.createElement('p');
        lose.append(k);
      }
    }
    abschliessen();
    for (const p of bloecke) {
      while (p.firstChild && p.firstChild.nodeName === 'BR') p.firstChild.remove();
    }
    if (vorlage === 'zitat') {
      for (const b of bloecke) {
        if (b.nodeName === 'BLOCKQUOTE') b.setAttribute('data-vorlage', 'zitat');
        else for (const q of b.querySelectorAll('blockquote')) q.setAttribute('data-vorlage', 'zitat');
      }
    }
    return bloecke;
  }

  /* ---------- Was zählt als Inhalt? ---------- */

  function pfad(wurzel, knoten) {
    const weg = [];
    for (; knoten !== wurzel; knoten = knoten.parentNode) {
      weg.unshift(Array.prototype.indexOf.call(knoten.parentNode.childNodes, knoten));
    }
    return weg;
  }
  const folgen = (wurzel, weg) => weg.reduce((k, i) => k.childNodes[i], wurzel);

  const istBlock = k => k.nodeType === 1 && BLOCK.test(k.nodeName);
  const unsichtbar = k => k.nodeType === 8 || (k.nodeType === 3 && LEERRAUM.test(k.data));
  const istLose = k => !!k && !istBlock(k);

  function ohneKennzeichen(el) {
    return !Array.from(el.attributes).some(a =>
      /^(class|id|contenteditable)$/.test(a.name) || a.name.startsWith('data-'));
  }

  /*
   * Leer ist nur: Leerraum, Kommentare, höchstens ein <br> und reine
   * Formatierungshüllen ohne Kennzeichen. Alles andere (Symbole, Chips, Anker,
   * Bilder, eigene Elemente) ist Inhalt, auch ohne Text.
   */
  function istLeer(knotenListe) {
    let umbrueche = 0;
    const leer = k => {
      if (k.nodeType === 3) return LEERRAUM.test(k.data);
      if (k.nodeType !== 1) return true;
      if (k.nodeName === 'BR') return ++umbrueche <= 1;
      return FORMATHUELLE.test(k.nodeName) && ohneKennzeichen(k) &&
        Array.from(k.childNodes).every(leer);
    };
    return knotenListe.every(leer);
  }

  // Beim Schneiden entstandene leere Hüllen und Blockreste an der Schnittkante entfernen.
  function kanteSaeubern(wurzel, seite) {
    for (let k = wurzel[seite]; k; k = wurzel[seite]) {
      if (k.nodeType === 3 && k.data === '') { k.remove(); continue; }
      if (k.nodeType !== 1) return;
      const huelle = FORMATHUELLE.test(k.nodeName) && ohneKennzeichen(k);
      if (!huelle && !SCHNITTBLOCK.test(k.nodeName)) return;
      kanteSaeubern(k, seite);
      if (!istLeer(Array.from(k.childNodes))) return;
      if (!huelle && !ohneKennzeichen(k) && k.childNodes.length) return;
      k.remove();
    }
  }

  // Rest eines angeschnittenen Elements: Kopie der Hülle mit dem Stück darin.
  function rest(doc, huelle, vonKnoten, vonOffset, bisKnoten, bisOffset, seite) {
    const r = doc.createRange();
    r.setStart(vonKnoten, vonOffset);
    r.setEnd(bisKnoten, bisOffset);
    const kopie = huelle.cloneNode(false);
    kopie.append(r.cloneContents());
    kanteSaeubern(kopie, seite);
    return istLeer(Array.from(kopie.childNodes)) ? null : kopie;
  }

  /* ---------- Einheiten: Blöcke und lose Läufe ---------- */

  // Kinder [a, b) ohne unsichtbare Ränder, die denselben losen Lauf bilden.
  function lauf(kinder, index) {
    let a = index;
    let b = index + 1;
    while (a > 0 && istLose(kinder[a - 1])) a--;
    while (b < kinder.length && istLose(kinder[b])) b++;
    while (a < index && unsichtbar(kinder[a])) a++;
    while (b > index + 1 && unsichtbar(kinder[b - 1])) b--;
    return [a, b];
  }

  function sichtbarAb(kinder, i, schritt) {
    while (kinder[i] && unsichtbar(kinder[i])) i += schritt;
    return kinder[i] ? i : -1;
  }

  /*
   * Eine Grenze (knoten, offset) einordnen:
   * { zwischen: i }            zwischen zwei Blöcken
   * { a, b, art: 'block' }     in einem Block
   * { a, b, art: 'lauf' }      in oder an losem Text
   */
  function einordnen(feld, knoten, offset) {
    const kinder = feld.childNodes;
    let index = -1;
    if (knoten !== feld) {
      let k = knoten;
      while (k.parentNode !== feld) k = k.parentNode;
      index = Array.prototype.indexOf.call(kinder, k);
      if (unsichtbar(k)) {
        offset = index + 1;
        index = -1;
      }
    }
    if (index < 0) {
      const vor = sichtbarAb(kinder, offset - 1, -1);
      const nach = sichtbarAb(kinder, offset, 1);
      if (nach >= 0 && istLose(kinder[nach])) index = nach;
      else if (vor >= 0 && istLose(kinder[vor])) index = vor;
      else return { zwischen: offset };
    }
    if (istBlock(kinder[index])) return { a: index, b: index + 1, art: 'block' };
    const [a, b] = lauf(kinder, index);
    return { a, b, art: 'lauf' };
  }

  // Teil einer Einheit vor bzw. nach der Grenze; null, wenn nichts übrig bleibt.
  function teil(doc, feld, einheit, knoten, offset, vorne) {
    if (einheit.zwischen !== undefined) return null;
    const [huelle, von, bis] = einheit.art === 'lauf'
      ? [feld, einheit.a, einheit.b]
      : [feld.childNodes[einheit.a], 0, feld.childNodes[einheit.a].childNodes.length];
    const vergleich = (k, o) => {
      const r = doc.createRange();
      r.setStart(knoten, offset);
      return r.comparePoint(k, o);
    };
    // Grenze ausserhalb der Einheit auf deren Rand ziehen.
    if (vergleich(huelle, von) > 0) { knoten = huelle; offset = von; }
    else if (vergleich(huelle, bis) < 0) { knoten = huelle; offset = bis; }
    const kopie = einheit.art === 'lauf' ? doc.createElement('p') : huelle;
    return vorne
      ? rest(doc, kopie, huelle, von, knoten, offset, 'lastChild')
      : rest(doc, kopie, knoten, offset, huelle, bis, 'firstChild');
  }

  /* ---------- Was übersteht das Einfügen unverändert? ---------- */

  // Styles, die nur wiederholen, was ohnehin gilt, entfernt der Browser.
  function stilGefaehrdet(knotenListe) {
    return knotenListe.some(wurzel => {
      if (wurzel.nodeType !== 1) return false;
      return [wurzel, ...wurzel.querySelectorAll('[style]')].some(el => {
        if (!el.hasAttribute('style') || !el.style) return false;
        if (!el.style.length) return el !== wurzel;
        const eigen = getComputedStyle(el);
        const geerbt = getComputedStyle(el.parentElement);
        return Array.from(el.style).some(name => GEERBT.test(name) &&
          eigen.getPropertyValue(name) === geerbt.getPropertyValue(name));
      });
    });
  }

  const sperreGefaehrdet = k => WEBKIT && k.nodeType === 1 &&
    (k.hasAttribute('contenteditable') || !!k.querySelector('[contenteditable]'));

  // Blöcke in einem <p> (ungültiges HTML) würde der Browser auseinandernehmen.
  const blockImAbsatz = k => k.nodeType === 1 &&
    [k, ...k.querySelectorAll('p')].some(p => p.nodeName === 'P' &&
      Array.from(p.querySelectorAll('*')).some(istBlock));

  /*
   * «Inhalt ersetzen» lässt am Rand stehen, was keinen Text hat (gemessen),
   * ebenso Gesperrtes. In losem Text muss der Rand deshalb Text sein.
   */
  function randGefaehrdet(knoten, seite) {
    const lose = !istBlock(knoten);
    while (knoten) {
      if (knoten.nodeType === 8) return true;
      if (knoten.nodeType === 3) return false;
      if (istSchreibschutz(knoten)) return true;
      if (!knoten[seite]) {
        if (knoten.nodeName === 'BR') return lose && !(seite === 'firstChild' && knoten.nextSibling);
        if (/^(IMG|INPUT)$/.test(knoten.nodeName)) return lose;
        return !istBlock(knoten);
      }
      knoten = knoten[seite];
    }
    return false;
  }

  function umbruchAmRand(knoten, seite) {
    let blatt = knoten;
    while (blatt[seite]) blatt = blatt[seite];
    return blatt.nodeName === 'BR' && knoten.textContent !== '';
  }

  function leerraumAnpassen(el, anfang, ende) {
    const roh = Array.from(el.childNodes);
    const texte = [];
    (function sammeln(liste) {
      for (const k of liste) {
        if (k.nodeType === 3) texte.push(k);
        else if (k.nodeType === 1) sammeln(Array.from(k.childNodes));
      }
    })(roh);
    if (el.querySelector('pre, textarea, [style*="white-space"]')) return;
    // Eingerückter Quelltext würde zu &nbsp;: wie angezeigt vereinfachen.
    if (texte.some(t => /[\t\r\n\f]/.test(t.data))) leerraumVereinfachen(el);
    const rand = (seite, muster) => {
      let k = el;
      while (k && k.nodeType === 1) k = k[seite];
      if (k && k.nodeType === 3) {
        k.data = k.data.replace(muster, '');
        if (!k.data) k.remove();
      }
    };
    if (anfang) rand('firstChild', /^[ \t\r\n\f]+/);
    if (ende) rand('lastChild', /[ \t\r\n\f]+$/);
  }

  /* ---------- Ausführen ---------- */

  function einfrierbar(k) {
    return !!k && k.nodeType === 1 && !NICHT_FRIERBAR.test(k.localName);
  }

  // Liefert die Funktion, die alles exakt zurückstellt.
  function einfrieren(feld, elemente) {
    const zurueck = [];
    const tauen = () => { while (zurueck.length) zurueck.pop()(); };
    const attributSetzen = (el, name, wert) => {
      const alt = el.getAttribute(name);
      el.setAttribute(name, wert);
      zurueck.push(() => (alt === null ? el.removeAttribute(name) : el.setAttribute(name, alt)));
    };
    for (const k of Array.from(feld.childNodes)) {
      if (k.nodeType === 3 && LEERRAUM.test(k.data) && k.data) {
        const daten = k.data;
        k.data = '';
        zurueck.push(() => { k.data = daten; });
      }
    }
    for (const el of elemente) {
      // Ein leerer inline-block hat keine Ausdehnung: kurz füllen.
      if (!/^(BR|HR|IMG|INPUT)$/.test(el.nodeName) && LEERRAUM.test(el.textContent) &&
          !el.querySelector('br, img, input')) {
        const fuellung = document.createElement('span');
        fuellung.textContent = 'x';
        el.append(fuellung);
        zurueck.push(() => fuellung.remove());
      }
      attributSetzen(el, 'contenteditable', 'false');
      attributSetzen(el, 'style', (el.getAttribute('style') || '') + ';' + EIS);
    }
    return tauen;
  }

  // Darf zwischen den Kindern i-1 und i eingefroren eingefügt werden?
  function nachbarn(feld, i) {
    const kinder = feld.childNodes;
    const vor = sichtbarAb(kinder, i - 1, -1);
    const nach = sichtbarAb(kinder, i, 1);
    const liste = [];
    for (const index of [vor, nach]) {
      if (index < 0) continue;
      const k = kinder[index];
      if (!einfrierbar(k)) return null;
      // Loser Text daneben: der Browser zöge das Neue in den Text hinein.
      if (!istBlock(k)) {
        const [a, b] = lauf(kinder, index);
        if (Array.from(kinder).slice(a, b).some(x => x.nodeType === 3 && !unsichtbar(x))) return null;
      }
      liste.push(k);
    }
    return liste;
  }

  // Plan «reines Einfügen vor Kind i», oder null.
  function planDazwischen(feld, i) {
    const eis = nachbarn(feld, i);
    return eis && { a: i, b: i, links: null, rechts: null, eis };
  }

  /*
   * Plan «Kinder [a, b) durch links + Neu + rechts ersetzen», oder null, wenn
   * sich das nicht sicher ausführen lässt.
   */
  function planErsetzen(feld, a, b, links, rechts) {
    const kinder = feld.childNodes;
    if (a === b) {
      if (links || rechts) return null;
      return planDazwischen(feld, a);
    }
    const alt = Array.from(kinder).slice(a, b);
    const folgt = sichtbarAb(kinder, b, 1) >= 0;
    const reste = [links, rechts].filter(Boolean);
    // Die Reste werden neu eingefügt; geprüft wird an den Originalen.
    const betroffen = [links && alt[0], rechts && alt[alt.length - 1]].filter(Boolean);
    if (stilGefaehrdet(betroffen) || reste.some(blockImAbsatz) || reste.some(sperreGefaehrdet)) return null;

    const vor = sichtbarAb(kinder, a - 1, -1);
    const vorBlock = vor < 0 || (istBlock(kinder[vor]) && einfrierbar(kinder[vor]));
    const nurBloecke = alt.every(k => unsichtbar(k) || istBlock(k));
    const nachher = sichtbarAb(kinder, b, 1);
    const nachBlock = !folgt || (CHROMIUM && istBlock(kinder[nachher]) && einfrierbar(kinder[nachher]));
    if (nachBlock && vorBlock && alt.every(k => k.nodeType === 3 || einfrierbar(k) ||
        (k.nodeType === 8 && nurBloecke))) {
      const eis = alt.filter(k => k.nodeType === 1);
      if (vor >= 0) eis.push(kinder[vor]);
      if (folgt) eis.push(kinder[nachher]);
      return { a, b, links, rechts, eis };
    }

    // «Inhalt ersetzen»
    const taugtAlsAnfang = k => k.nodeName === 'P' || (istLose(k) && !unsichtbar(k));
    let start = a;
    let vorspann = null;
    if (!taugtAlsAnfang(alt[0])) {
      // Den <p> davor unverändert mitschreiben.
      if (vor < 0 || kinder[vor].nodeName !== 'P') return null;
      start = vor;
      vorspann = kinder[vor];
      if (stilGefaehrdet([vorspann]) || blockImAbsatz(vorspann) || sperreGefaehrdet(vorspann)) return null;
    }
    const erster = kinder[start];
    const letzter = kinder[b - 1];
    if (letzter.nodeName === 'TABLE' || letzter.nodeType === 8) return null;
    if (randGefaehrdet(erster, 'firstChild') || randGefaehrdet(letzter, 'lastChild')) return null;
    // Fällt der Rest weg, bliebe ein <br> am Rand mit leerem <p> stehen.
    if ((!vorspann && !links && umbruchAmRand(erster, 'firstChild')) ||
        (!rechts && umbruchAmRand(letzter, 'lastChild'))) return null;
    return { a: start, b, links, rechts, vorspann, anzahlVorspann: vorspann ? a - start : 0, eis: null };
  }

  // Die ganze Entscheidung bei Cursor ohne Markierung.
  function planCursor(doc, feld, knoten, offset) {
    const kinder = feld.childNodes;
    if (sichtbarAb(kinder, 0, 1) < 0) {
      let stelle = offset;
      if (knoten !== feld) stelle = kinder.length;
      return { a: stelle, b: stelle, links: null, rechts: null, eis: [] };
    }
    const e = einordnen(feld, knoten, offset);
    if (e.zwischen !== undefined) return planDazwischen(feld, e.zwischen);
    const block = e.art === 'block' ? kinder[e.a] : null;
    // Listen, Zitate, Überschriften, Hüllen usw.: nie teilen, dahinter setzen.
    if (block && block.nodeName !== 'P') return planDazwischen(feld, e.b);

    const links = teil(doc, feld, e, knoten, offset, true);
    const rechts = teil(doc, feld, e, knoten, offset, false);
    let plan = null;
    if (!links && !rechts) {
      // Leerer Absatz: er macht dem Block Platz.
      plan = planErsetzen(feld, e.a, e.b, null, null) || planDazwischen(feld, e.a);
    } else if (!links) {
      plan = planDazwischen(feld, e.a);
    } else if (!rechts) {
      plan = planDazwischen(feld, e.b);
    } else {
      if (rechts.id) rechts.removeAttribute('id');
      rechts.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    }
    if (!plan && block && links && rechts) plan = planErsetzen(feld, e.a, e.b, links, rechts) || planDazwischen(feld, e.b);
    // Loser Text: lässt er sich nicht dazwischen ergänzen, wird er in <p> gefasst.
    if (!plan && !block) plan = planErsetzen(feld, e.a, e.b, links, rechts) || planDazwischen(feld, e.b);
    return plan;
  }

  function tabellenzelle(feld, knoten) {
    let zelle = null;
    for (let el = element(knoten); el && el !== feld; el = el.parentElement) {
      if (!zelle && /^(TD|TH|CAPTION)$/.test(el.nodeName)) zelle = el;
      if (el.nodeName === 'TABLE') return { tabelle: el, zelle };
    }
    return { tabelle: null, zelle: null };
  }

  // Dreifachklick endet am Anfang des nächsten Blocks: den nicht anrühren.
  function endeZurueckziehen(feld, range) {
    const r = range.cloneRange();
    const ende = r.endContainer;
    let block = ende === feld ? null : element(ende);
    while (block && block !== feld && !istBlock(block)) block = block.parentElement;
    if (!block || block === feld || block.contains(r.startContainer)) return r;
    const davorInBlock = document.createRange();
    davorInBlock.setStart(block, 0);
    davorInBlock.setEnd(ende, r.endOffset);
    const inhalt = davorInBlock.cloneContents();
    if (davorInBlock.toString().trim() !== '' || !istLeerOhneUmbruch(inhalt)) return r;
    let k = block;
    while (k !== feld && !k.previousSibling) k = k.parentNode;
    if (k === feld) return r;
    // Direkt vor den Block (bzw. seine Hülle): dort ist nichts mehr von ihm markiert.
    r.setEndBefore(k);
    return r.collapsed ? range : r;
  }

  function istLeerOhneUmbruch(fragment) {
    return !fragment.querySelector('br') && istLeer(Array.from(fragment.childNodes));
  }

  // Würde die Markierung Geschütztes oder eine Tabellenstruktur zerstören?
  function markierungGefaehrlich(feld, range) {
    const geschuetzt = feld.querySelectorAll('[data-nurlesen], [contenteditable="false" i]');
    if (Array.from(geschuetzt).some(el => range.intersectsNode(el))) return true;
    const s = tabellenzelle(feld, range.startContainer);
    const e = tabellenzelle(feld, range.endContainer);
    if (!s.tabelle && !e.tabelle) return false;
    return s.tabelle !== e.tabelle || !s.zelle || s.zelle !== e.zelle;
  }

  // Liegt die Stelle vor Kind i mitten in losem Inhalt?
  function imLauf(kinder, i) {
    const vor = sichtbarAb(kinder, i - 1, -1);
    const nach = sichtbarAb(kinder, i, 1);
    return vor >= 0 && nach >= 0 && istLose(kinder[vor]) && istLose(kinder[nach]);
  }

  // Die ganze Entscheidung, wenn Text markiert ist (er wird ersetzt).
  function planMarkierung(doc, feld, range) {
    const kinder = feld.childNodes;
    const { startContainer: sk, startOffset: so, endContainer: ek, endOffset: eo } = range;
    // Eine Grenze direkt im Feld liegt nur dann «zwischen», wenn sie keinen
    // losen Lauf zerschneidet; sonst gehört sie wie eine Textstelle zum Lauf.
    const grenze = (knoten, offset) => (knoten === feld && !imLauf(kinder, offset)
      ? { zwischen: offset } : einordnen(feld, knoten, offset));
    const von = grenze(sk, so);
    const bis = grenze(ek, eo);
    const a = von.zwischen !== undefined ? von.zwischen : von.a;
    const b = bis.zwischen !== undefined ? bis.zwischen : bis.b;
    if (b < a) return null;
    const gleicheEinheit = von.a !== undefined && von.a === bis.a;
    if (gleicheEinheit && von.art === 'block' && kinder[a].nodeName !== 'P') {
      const vorne = teil(doc, feld, von, sk, so, true);
      const hinten = teil(doc, feld, bis, ek, eo, false);
      if (!vorne && !hinten) return planErsetzen(feld, a, b, null, null);
      // Liste, Überschrift usw.: Markiertes darin löschen, Block dahinter setzen.
      const r = doc.createRange();
      r.setStart(sk, so);
      r.setEnd(ek, eo);
      const marke = doc.createAttribute('data-ze-ziel');
      kinder[a].setAttributeNode(marke);
      const arbeit = feld.cloneNode(true);
      kinder[a].removeAttributeNode(marke);
      const r2 = doc.createRange();
      r2.setStart(folgen(arbeit, pfad(feld, sk)), so);
      r2.setEnd(folgen(arbeit, pfad(feld, ek)), eo);
      r2.deleteContents();
      const rumpf = arbeit.childNodes[a];
      rumpf.removeAttribute('data-ze-ziel');
      return planErsetzen(feld, a, b, rumpf, null);
    }
    const links = teil(doc, feld, von, sk, so, true);
    const rechts = teil(doc, feld, bis, ek, eo, false);
    if (gleicheEinheit && links && rechts) {
      if (rechts.id) rechts.removeAttribute('id');
      rechts.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    }
    return planErsetzen(feld, a, b, links, rechts);
  }

  function auswaehlen(feld, plan) {
    const r = document.createRange();
    if (plan.eis || plan.a === plan.b) {
      r.setStart(feld, plan.a);
      r.setEnd(feld, plan.b);
    } else {
      const erster = feld.childNodes[plan.a];
      const letzter = feld.childNodes[plan.b - 1];
      const leerElement = k => /^(BR|IMG|HR|INPUT)$/.test(k.nodeName);
      if (leerElement(erster)) r.setStartBefore(erster);
      else r.setStart(erster, 0);
      if (leerElement(letzter)) r.setEndAfter(letzter);
      else r.setEnd(letzter, letzter.nodeType === 1 ? letzter.childNodes.length : letzter.length);
    }
    const auswahl = document.getSelection();
    auswahl.removeAllRanges();
    auswahl.addRange(r);
  }

  // Cursor an den Anfang dessen setzen, was dem eingefügten Block folgt.
  function cursorHinter(feld, block) {
    let ziel = block.nextSibling;
    while (ziel && unsichtbar(ziel)) ziel = ziel.nextSibling;
    const r = document.createRange();
    if (!ziel) {
      r.setStartAfter(block);
    } else {
      const atom = e => e.nodeType === 1 &&
        (/^(BR|IMG|HR|INPUT)$/.test(e.nodeName) || istSchreibschutz(e) || !e.childNodes.length);
      while (ziel.nodeType === 1 && !atom(ziel)) {
        let kind = ziel.firstChild;
        while (kind && unsichtbar(kind) && kind.nextSibling) kind = kind.nextSibling;
        if (kind.nodeType === 1 && atom(kind) && kind.nodeName !== 'BR') break;
        ziel = kind;
      }
      if (ziel.nodeType === 3) r.setStart(ziel, 0);
      else r.setStartBefore(ziel);
    }
    r.collapse(true);
    const auswahl = document.getSelection();
    auswahl.removeAllRanges();
    auswahl.addRange(r);
  }

  function einfuegen(html, options) {
    const { vorlage } = options || {}; // «text» und «quelle» haben keine Wirkung.
    merken(); // selectionchange kommt verzögert: aktuellen Stand nachholen.
    if (!gemerkt || typeof html !== 'string') return false;
    const { feld } = gemerkt;
    let range = gemerkt.range;
    if (!feld.isConnected || !feld.contains(range.startContainer) ||
        !feld.contains(range.endContainer) || schreibgeschuetzt(feld, range)) return false;

    const inert = document.implementation.createHTMLDocument('');
    const neu = filtern(html, vorlage, inert);
    if (!neu.length) return false;

    // Entscheiden, ohne das Feld anzufassen.
    if (!range.collapsed) {
      range = endeZurueckziehen(feld, range);
      if (markierungGefaehrlich(feld, range)) return false;
    }
    // Gerechnet wird mit den Originalen; verändert werden nur Kopien (teil, rumpf).
    const plan = range.collapsed
      ? planCursor(document, feld, range.startContainer, range.startOffset)
      : planMarkierung(document, feld, range);
    if (!plan) return false;

    // Das Einzufügende zusammensetzen (im inerten Dokument: lädt nichts nach).
    const stueck = inert.createElement('div');
    const dazu = (knoten, bestehend) => {
      const kopie = inert.importNode(knoten, true);
      stueck.append(kopie);
      if (bestehend && kopie.nodeType === 1) {
        [kopie, ...kopie.querySelectorAll('*')].forEach(el => {
          if (el.localName !== 'br' && el.namespaceURI === 'http://www.w3.org/1999/xhtml') el.setAttribute(MARKE, '');
        });
      }
      return kopie;
    };
    const leerraum = (kopie, original, anfang, ende) => {
      if (kopie.nodeType !== 1 || !original) return;
      if (!/^(pre|break-spaces)/.test(getComputedStyle(original).whiteSpace)) leerraumAnpassen(kopie, anfang, ende);
    };
    for (let i = 0; i < (plan.anzahlVorspann || 0); i++) dazu(feld.childNodes[plan.a + i], true);
    const alterAnfang = feld.childNodes[plan.a + (plan.anzahlVorspann || 0)];
    const stil = k => (k && k.nodeType === 1 ? k : feld);
    if (plan.links) leerraum(dazu(plan.links, true), stil(alterAnfang), true, false);
    let endeBlock = null;
    for (const k of neu) endeBlock = dazu(k, false);
    endeBlock.setAttribute(ENDE, '');
    if (plan.rechts) {
      leerraum(dazu(plan.rechts, true), stil(feld.childNodes[plan.b - 1]), false, true);
    } else if (sichtbarAb(feld.childNodes, plan.b, 1) < 0) {
      const leer = inert.createElement('p');
      leer.append(inert.createElement('br'));
      stueck.append(leer);
    }
    const einzufuegen = stueck.innerHTML;

    const auswahl = document.getSelection();
    const alteAuswahl = auswahl.rangeCount ? auswahl.getRangeAt(0).cloneRange() : null;
    const alterFokus = document.activeElement;
    const alteStelle = { feld, range: gemerkt.range.cloneRange() };
    const abbrechen = () => {
      if (alterFokus && alterFokus !== document.activeElement) {
        if (alterFokus === document.body) feld.blur();
        else alterFokus.focus({ preventScroll: true });
      }
      auswahl.removeAllRanges();
      if (alteAuswahl) auswahl.addRange(alteAuswahl);
      gemerkt = alteStelle;
      return false;
    };

    feld.focus({ preventScroll: true });
    // Z.B. offener modaler Dialog: das Feld ist dann nicht erreichbar.
    if (!feld.contains(document.activeElement)) return abbrechen();

    // Natives input-Ereignis zurückhalten; am Schluss folgt genau eines.
    const schlucken = e => { if (feld.contains(e.target)) e.stopImmediatePropagation(); };
    window.addEventListener('input', schlucken, true);
    const stand = feld.innerHTML;
    let tauen = null;
    try {
      if (plan.eis) tauen = einfrieren(feld, plan.eis);
      auswaehlen(feld, plan);
      document.execCommand('insertHTML', false, einzufuegen);
    } finally {
      if (tauen) tauen();
      window.removeEventListener('input', schlucken, true);
    }
    endeBlock = feld.querySelector('[' + ENDE + ']');
    // Hilfsattribute aus dem eingefügten Bereich entfernen.
    for (const el of feld.querySelectorAll('[' + MARKE + '], [' + ENDE + ']')) {
      el.removeAttribute(MARKE);
      el.removeAttribute(ENDE);
    }
    if (!endeBlock) {
      if (feld.innerHTML === stand) return abbrechen(); // Browser hat nichts getan.
      // Nicht beobachtet: eingefügt, aber umgebaut. Kein internes Undo; melden
      // und speichern lassen (Cmd+Z nimmt es zurück).
      console.warn('einfuegenHtml: Der Browser hat das Eingefügte umgebaut.');
    } else {
      cursorHinter(feld, endeBlock);
    }
    gemerkt = { feld, range: auswahl.getRangeAt(0).cloneRange() };
    fokusWeg = false;
    feld.dispatchEvent(new InputEvent('input', { bubbles: true }));
    return true;
  }

  // Nach aussen nie eine Ausnahme.
  function einfuegenHtml(html, options) {
    try {
      return einfuegen(html, options);
    } catch (fehler) {
      console.error('einfuegenHtml:', fehler);
      return false;
    }
  }

  document.addEventListener('selectionchange', merken);

  const imGemerktenFeld = e => !!gemerkt && gemerkt.feld.contains(e.target);
  document.addEventListener('focusout', e => {
    if (imGemerktenFeld(e) && !gemerkt.feld.contains(e.relatedTarget)) fokusWeg = true;
  }, true);
  // Klickt oder tabbt jemand selbst ins Feld, gilt auch der Feldanfang.
  document.addEventListener('pointerdown', e => {
    if (imGemerktenFeld(e)) fokusWeg = false;
  }, true);
  document.addEventListener('keyup', e => {
    if (e.key === 'Tab' && imGemerktenFeld(e)) { fokusWeg = false; merken(); }
  }, true);
  window.einfuegenHtml = einfuegenHtml;
})();

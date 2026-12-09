/* == 59-lp-zeichner.js: Zeichner für Lernpfad-Dossiers (LW.lpZeichner), Port von web/zeichnen und web/kern/ableiten.js
   aus Davids Basic Skills Studio (eigener Code von David, Übernahme erlaubt am 27.11.2026, Eintrag in LIZENZEN.md).
   Das Studio-Modell (Bausteine mit props, Texte als {absaetze:[{laeufe}]}) wird in das HTML gezeichnet, das das Dossier-CSS
   erwartet. Texte tragen data-text="<Zeiger>" (JSON-Zeiger relativ zu props; Zeiger auf Dokumentwerte wie /zonen/… stehen an
   bs-t mit data-wurzel="doc"). Reine Funktionen des Modells: keine Ereignisse, kein Speicher, kein Netz.

   Schnittstelle:
     LW.lpZeichner.block(baustein, ctx)          -> HTMLElement (ein Wurzelelement, ohne Hülle)
     LW.lpZeichner.rahmen(doc, seitenIndex, ctx) -> { thumbs, fuss, label }   (Register, Fussleiste, Seitenmarke; null ohne Rahmen)
     LW.lpZeichner.seite(seite, doc, ctx)        -> div.lw-seite.lw-lp mit div.lw-rahmen.page[data-rolle=haupt] und div.page.lw-lp-geruest
     LW.lpZeichner.css(doc, assets)              -> Dossier-CSS, auf .lw-lp eingegrenzt (Port von begrenzeDossierCss)
     LW.lpZeichner.klartext(baustein, ctx?)      -> Text des Bausteins (Word, PowerPoint, Suche)
     LW.lpZeichner.texte(baustein)               -> [{ zeiger, text }] alle Textwerte in props
   ctx = { ansicht: 'bearbeiten'|'lernende'|'export' (Vorgabe 'export'), assets: { name: dataUrl },
           abgeleitet?: { nummern, einheiten, inhaltsverzeichnis } (sonst aus doc.seiten berechnet und in ctx gemerkt),
           doc?, seite?  (für block(): das Studio-Dokument mit zonen/seiten und die Seite des Bausteins; ohne sie fehlen Seitenzahlen) }
   doc braucht zum Zeichnen: meta.lang, zonen, seiten[] (id, vorlage, zone, label, zaehlt, zu, fortsetzung, toc, rahmen, bausteine). */
(function () {
  'use strict';
  const LW = window.LW = window.LW || {};
  const Z = LW.lpZeichner = {};
  /* Vorsatz aller Selektoren des Dossier-CSS. Dreifach, damit das Dossier-CSS gegen allgemeine Regeln des Werkzeugs
     (.lw-seite a[href] u. a.) gewinnt; die Reihenfolge der Dossier-Regeln untereinander bleibt gleich. */
  const PRAEFIX = Z.PRAEFIX = '.lw-lp.lw-lp.lw-lp';

  /* ---------- Textwerte (modell/text.js, soweit zum Zeichnen nötig) ---------- */
  const NICHT_TEXT = ['symbol', 'verweis', 'feld'];
  const istText = (w) => w !== null && typeof w === 'object' && Array.isArray(w.absaetze);
  const istTextLauf = (l) => l !== null && typeof l === 'object' && typeof l.text === 'string' && !NICHT_TEXT.some((k) => k in l);
  const textKlar = (t) => (istText(t) ? t.absaetze.map((a) => (a.laeufe || []).filter(istTextLauf).map((l) => l.text).join('')).join('\n') : '');
  const bauePfad = (teile) => teile.map((t) => '/' + String(t).replace(/~/g, '~0').replace(/\//g, '~1')).join('');
  Z.istText = istText;

  /* ---------- Abgeleitetes (kern/ableiten.js: Seitenzahlen, Nummern, Inhaltsverzeichnis) ---------- */
  const KUERZEL = { auftrag: 'A', wissen: 'W', loesung: 'L' };
  const ZAEHLUNGEN = new Set(['auftrag', 'wissen', 'loesung']);
  function nummerText(einheit, form) {
    if (!einheit || !Number.isInteger(einheit.nummer)) return '?';
    if (form === 'ordnung') return einheit.nummer + '.';
    if (form === 'zahl') return String(einheit.nummer);
    return (KUERZEL[einheit.zaehlung] || '') + einheit.nummer;
  }
  function verweisText(v, nummern) {
    const von = nummern[v && v.seite] === undefined ? null : nummern[v.seite];
    const bis = !v || v.bis === undefined ? von : (nummern[v.bis] === undefined ? null : nummern[v.bis]);
    if (von === null || bis === null) return '?';
    return von === bis ? String(von) : von + '–' + bis;
  }
  function berechneEinheiten(seiten) {
    const einheiten = {};
    const zaehler = { wissen: 0, loesung: 0 };
    const auftragJeZone = new Map();
    const letzte = { wissen: null, loesung: null };
    const letzterAuftragJeZone = new Map();
    for (const seite of seiten) {
      const z = seite.zaehlt;
      if (!ZAEHLUNGEN.has(z)) continue;
      const zone = seite.zone === undefined ? null : seite.zone;
      const vorige = z === 'auftrag' ? letzterAuftragJeZone.get(zone) : letzte[z];
      let einheit;
      if (seite.fortsetzung === true && vorige) einheit = Object.assign({}, vorige);
      else if (z === 'auftrag') {
        const n = (auftragJeZone.get(zone) || 0) + 1;
        auftragJeZone.set(zone, n);
        einheit = { zaehlung: z, nummer: n, zone: zone };
      } else { zaehler[z] += 1; einheit = { zaehlung: z, nummer: zaehler[z] }; }
      einheiten[seite.id] = einheit;
      if (z === 'auftrag') letzterAuftragJeZone.set(zone, einheit); else letzte[z] = einheit;
    }
    for (const seite of seiten) {
      if (ZAEHLUNGEN.has(seite.zaehlt) || seite.zu === undefined || seite.zu === null) continue;
      const ziel = einheiten[seite.zu];
      if (ziel) einheiten[seite.id] = Object.assign({}, ziel);
    }
    return einheiten;
  }
  function loeseNummernAuf(text, eigeneSeite, einheiten) {
    return Object.assign({}, text, { absaetze: text.absaetze.map((a) => Object.assign({}, a, {
      laeufe: (a.laeufe || []).map((l) => {
        if (!l || typeof l !== 'object' || !l.nummer || typeof l.nummer !== 'object') return l;
        const ziel = l.nummer.seite === undefined || l.nummer.seite === null ? eigeneSeite : l.nummer.seite;
        const r = Object.assign({}, l); delete r.nummer;
        r.text = nummerText(einheiten[ziel], l.nummer.form);
        return r;
      }),
    })) });
  }
  /** { nummern, einheiten, inhaltsverzeichnis } eines Studio-Dokuments (alles wird neu berechnet, nichts gespeichert). */
  function ableite(doc) {
    const seiten = (doc && doc.seiten) || [];
    const nummern = {};
    seiten.forEach((s, i) => { nummern[s.id] = i + 1; });
    const einheiten = berechneEinheiten(seiten);
    const verzeichnis = [];
    for (const seite of seiten) {
      const toc = seite.toc;
      if (!toc || typeof toc !== 'object' || toc.titel === undefined || toc.titel === null) continue;
      const text = typeof toc.titel === 'string' ? { absaetze: [{ laeufe: [{ text: toc.titel }] }] } : toc.titel;
      if (!istText(text)) continue;
      const titelText = loeseNummernAuf(text, seite.id, einheiten);
      verzeichnis.push({ seite: seite.id, ebene: toc.ebene === undefined ? null : toc.ebene, titel: textKlar(titelText), titel_text: titelText, seitenzahl: nummern[seite.id] });
    }
    return { nummern: nummern, einheiten: einheiten, inhaltsverzeichnis: verzeichnis };
  }
  Z.ableite = ableite;

  /* ---------- Kontext ---------- */
  const LEERES_DOK = { meta: {}, zonen: [], seiten: [] };
  function kontext(seite, doc, ctx) {
    ctx = ctx || {};
    doc = doc || ctx.doc || LEERES_DOK;
    const ansicht = ctx.ansicht || 'export';
    if (!['bearbeiten', 'lernende', 'export'].includes(ansicht)) throw new Error('Ansicht unbekannt: ' + ansicht);
    if (!ctx.abgeleitet || !ctx.abgeleitet.nummern) ctx.abgeleitet = ableite(doc);
    const ab = ctx.abgeleitet;
    return {
      dok: document, doc: doc, seite: seite || ctx.seite || { id: null, zone: null }, ansicht: ansicht,
      assets: ctx.assets || {}, abgeleitet: ab, nummern: ab.nummern || {}, einheiten: ab.einheiten || {},
      lang: (doc.meta && doc.meta.lang) || 'de-CH',
    };
  }
  const assetUrl = (k, name) => (k.assets && typeof k.assets[name] === 'string' ? k.assets[name] : '');

  /* ---------- Bereinigen (zeichnen/bereinigen.js): nichts Ausführbares, nichts von aussen ---------- */
  const ENTFERNEN = new Set(['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'foreignobject']);
  const ZIEL_ATTRIBUTE = new Set(['href', 'xlink:href', 'src', 'srcset', 'poster', 'ping', 'background', 'lowsrc', 'dynsrc', 'manifest', 'action', 'formaction', 'data', 'values', 'to', 'from', 'by']);
  const IMMER_ENTFERNEN = new Set(['action', 'formaction']);
  const LADE_ATTRIBUTE = new Set(['src', 'srcset', 'poster', 'background', 'lowsrc', 'dynsrc', 'ping']);
  const LINK_ELEMENTE = new Set(['a', 'area']);
  const ANIMATIONS_ATTRIBUTE = new Set(['values', 'to', 'from', 'by']);
  const FORM_ATTRIBUTE = new Set(['action', 'method', 'enctype', 'target', 'novalidate', 'accept-charset', 'autocomplete', 'name']);
  const FARB_ATTRIBUTE = new Set(['fill', 'stroke', 'filter', 'mask', 'clip-path', 'marker-start', 'marker-mid', 'marker-end', 'cursor']);
  const gefaehrlich = (w) => /^(?:javascript|vbscript):|^data:(?:text\/html|application\/xhtml)/i.test(String(w).replace(/[\u0000-\u0020]/g, ''));
  const adresseGefaehrlich = (w) => gefaehrlich(w) || String(w).split(/[,;]/).some(gefaehrlich);
  const heimisch = (w) => { const s = String(w).replace(/[\u0000-\u0020]/g, ''); return s === '' || s[0] === '#' || /^data:image\//i.test(s); };
  function srcsetAdressen(wert) {
    return String(wert).split(',').map((t) => t.trim().split(/\s+/)[0]).filter(Boolean);
  }
  function fremdeAdresse(name, attr, wert) {
    if (LADE_ATTRIBUTE.has(attr)) return attr === 'srcset' ? srcsetAdressen(wert).some((u) => !heimisch(u)) : !heimisch(wert);
    if (attr === 'href' || attr === 'xlink:href') return !LINK_ELEMENTE.has(name) && !heimisch(wert);
    if (ANIMATIONS_ATTRIBUTE.has(attr) && (name === 'animate' || name === 'set')) {
      return String(wert).split(';').some((u) => /^[\s\u0000-\u0020]*(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i.test(u) && !heimisch(u));
    }
    return false;
  }
  function cssKlartext(css) {
    return String(css).replace(/\/\*[^]*?(?:\*\/|$)/g, '').replace(/\\(?:([0-9a-fA-F]{1,6})[ \t\n\f\r]?|([^\n\r\f0-9a-fA-F]))/g, (m, hex, zeichen) => {
      if (zeichen !== undefined) return zeichen;
      const c = parseInt(hex, 16);
      return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : '\ufffd';
    });
  }
  /** true, wenn das CSS etwas lädt oder ausführt: erlaubt sind nur url(#frag) und url(data:image/…). */
  function cssGefaehrlich(css) {
    const k = cssKlartext(css);
    if (/@import|expression\s*\(|image-set\s*\(|(?:^|[^a-z-])src\s*\(|behavio[u]?r\s*:|-moz-binding/i.test(k)) return true;
    if (/@\s*import|expression\s*\(/i.test(String(css).replace(/\/\*[^]*?(?:\*\/|$)/g, ' '))) return true;
    const re = /url\s*\(/gi;
    let m;
    while ((m = re.exec(k))) {
      const z = /^\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/.exec(k.slice(re.lastIndex));
      if (!z) return true;
      const ziel = (z[1] !== undefined ? z[1] : z[2] !== undefined ? z[2] : z[3] || '').replace(/[\u0000-\u0020]/g, '');
      if (!(ziel.startsWith('#') || /^data:image\//i.test(ziel))) return true;
    }
    return false;
  }
  function bereinige(wurzel) {
    for (let n of Array.from(wurzel.children || [])) {
      const name = String(n.localName || n.tagName || '').toLowerCase();
      if (ENTFERNEN.has(name)) { n.remove(); continue; }
      if (name === 'style' && cssGefaehrlich(n.textContent || '')) { n.remove(); continue; }
      if (name === 'style') {   // fremdes Stylesheet im Baustein: nur auf das Dossier eingegrenzt (sonst wirkt es auf das ganze Werkzeug)
        try { n.textContent = begrenzeDossierCss(n.textContent || ''); } catch (e) { n.remove(); }
        continue;
      }
      let fremd = false;
      for (const a of Array.from(n.attributes || [])) {
        const attr = a.name.toLowerCase();
        if (attr.startsWith('on') || IMMER_ENTFERNEN.has(attr) || attr === 'form' || (attr === 'id' && /^lw-/i.test(a.value))   // keine Ids des Werkzeugs vortäuschen
          || (ZIEL_ATTRIBUTE.has(attr) && adresseGefaehrlich(a.value))
          || ((attr === 'style' || FARB_ATTRIBUTE.has(attr)) && cssGefaehrlich(a.value))) n.removeAttribute(a.name);
        else if (fremdeAdresse(name, attr, a.value)) { n.removeAttribute(a.name); fremd = true; }
      }
      if (fremd) n.setAttribute('data-entfernt', 'fremd');
      if (name === 'button' && (n.getAttribute('type') || '').toLowerCase() !== 'button') n.setAttribute('type', 'button');
      if (name === 'form') {
        const d = n.ownerDocument.createElement('div');
        for (const a of Array.from(n.attributes)) if (!FORM_ATTRIBUTE.has(a.name.toLowerCase())) d.setAttribute(a.name, a.value);
        while (n.firstChild) d.append(n.firstChild);
        n.replaceWith(d); n = d;
      }
      bereinige(n);
      if (n.content) bereinige(n.content);
    }
    return wurzel;
  }
  Z.bereinige = bereinige;

  /* ---------- html_legacy über eine Positivliste (S1, SEC-03) ----------
     Starre Bausteine kommen aus fremden Dateien (Dossier, Projektdatei). Erst bleibt nur, was auf der Liste steht (Elemente, Attribute), dann prüft
     bereinige() die Werte (Adressen, Stile). <style> fällt im Baustein ganz weg: Der Import nimmt jedes <style> des Dossiers schon ins Dossier-CSS
     (48-lp-import.js, «css» aus allen style-Knoten), das auf das Dossier eingegrenzt ist. SVG im Baustein geht durch LW.svgBereinigeKnoten (00-kern.js).
     Unbekannte HTML-Elemente werden ausgepackt (Inhalt bleibt), Elemente aus LEGACY_WEG und fremden Namensräumen (z. B. MathML) fallen mit Inhalt weg. */
  const HTML_NS = 'http://www.w3.org/1999/xhtml', SVG_NS = 'http://www.w3.org/2000/svg';
  const LEGACY_ELEMENTE = new Set(('a abbr address article aside b bdi bdo big blockquote br button caption center cite code col colgroup data dd del details dfn div dl dt em ' +
    'fieldset figcaption figure font footer h1 h2 h3 h4 h5 h6 header hgroup hr i img input ins kbd label legend li main mark meter nav ol optgroup option output p pre progress q ' +
    'rp rt ruby s samp section select small span strike strong sub summary sup table tbody td textarea tfoot th thead time tr tt u ul var wbr').split(' '));
  const LEGACY_WEG = new Set(['script', 'style', 'template', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'noscript', 'noembed', 'title', 'head', 'meta', 'link', 'base', 'form', 'dialog', 'portal', 'slot']);
  const LEGACY_ATTRIBUTE = new Set(('align alt bgcolor border cellpadding cellspacing checked cite class color cols colspan datetime dir disabled face for headers height hidden ' +
    'id label lang max maxlength min multiple open placeholder readonly rel reversed role rows rowspan scope selected size span start step style summary tabindex target title ' +
    'translate type valign value width wrap').split(' '));
  const LEGACY_NAME = new Set(['input', 'select', 'textarea', 'button', 'option']);
  function legacyAttribute(e, name) {
    for (const a of Array.from(e.attributes)) {
      const n = a.name.toLowerCase(), w = a.value;
      let ok = LEGACY_ATTRIBUTE.has(n) || n.startsWith('aria-')
        || (/^data-[a-z0-9][a-z0-9_.-]*$/.test(n) && !/^data-(lw-|block$|rahmen$|art$|text$)/.test(n))
        || (n === 'name' && LEGACY_NAME.has(name)) || (n === 'src' && name === 'img') || (n === 'href' && name === 'a');
      if (ok && n === 'id') ok = !/^lw-/i.test(w);
      if (ok && n === 'style') ok = !LW.cssPositionUeberdeckt(w);   // nichts über das Werkzeug legen (Positivliste, 00-kern.js)
      if (ok && n === 'class' && /(^|\s)lw-/i.test(w)) { e.setAttribute('class', w.split(/\s+/).filter((c) => c && !/^lw-/i.test(c)).join(' ')); continue; }
      if (!ok) e.removeAttribute(a.name);
    }
  }
  function legacyPositiv(wurzel) {
    for (const k of Array.from(wurzel.children || [])) {
      const name = String(k.localName || '').toLowerCase();
      if (k.namespaceURI === SVG_NS && name === 'svg') { LW.svgBereinigeKnoten(k); continue; }
      if (k.namespaceURI !== HTML_NS || LEGACY_WEG.has(name)) { k.remove(); continue; }
      legacyPositiv(k);
      if (!LEGACY_ELEMENTE.has(name)) { k.replaceWith(...Array.from(k.childNodes)); continue; }
      legacyAttribute(k, name);
    }
    return wurzel;
  }
  function legacyBereinige(wurzel) { return bereinige(legacyPositiv(wurzel)); }
  /** html_legacy-Text -> bereinigter Text (auch fürs Modell, z. B. beim Laden einer Projektdatei, 34-fassungen.js). */
  Z.legacyHtml = function (html) {
    const t = document.createElement('template');
    t.innerHTML = typeof html === 'string' ? html : '';
    legacyBereinige(t.content);
    return t.innerHTML;
  };

  /* ---------- kleine DOM-Helfer (zeichnen/hilfe.js) ---------- */
  function el(k, tag, klasse, ...kinder) {
    const e = k.dok.createElement(tag);
    if (klasse) e.className = klasse;
    for (const kind of kinder) {
      if (kind === null || kind === undefined) continue;
      e.append(typeof kind === 'string' ? k.dok.createTextNode(kind) : kind);
    }
    return e;
  }
  const mitText = (k, tag, klasse, text, zeiger, optionen) => fuelleText(el(k, tag, klasse), text, k, zeiger, optionen);
  const textOderErgaenzen = (t) => (t === null || t === undefined ? { absaetze: [{ laeufe: [{ text: 'ergänzen' }] }] } : t);
  function feldName(b, feldId) {
    if (!(b.felder || []).some((f) => f.id === feldId)) throw new Error('Feld ' + feldId + ' nicht in ' + b.id + ' angemeldet');
    return 'feld_' + b.id + '_' + feldId;
  }
  function textfeld(k, b, feldId, klasse) {
    const t = el(k, 'textarea', klasse || 'tf');
    t.setAttribute('aria-label', 'Ihre Antwort');
    t.setAttribute('data-feld', feldName(b, feldId));
    return t;
  }
  function kaestchen(k, b, feldId, aria) {
    const i = el(k, 'input', 'cb');
    i.setAttribute('type', 'checkbox');
    if (aria !== false) i.setAttribute('aria-label', 'ankreuzen');
    i.setAttribute('data-feld', feldName(b, feldId));
    return i;
  }
  function abstand(e, props) {
    const a = props && props.abstand_mm;
    if (!a) return e;
    if (a.vor !== undefined) e.style.marginTop = a.vor + 'mm';
    if (a.nach !== undefined) e.style.marginBottom = a.nach + 'mm';
    return e;
  }

  /* ---------- Text (zeichnen/text.js) ---------- */
  const INSEL = ['symbol', 'verweis', 'feld', 'nummer'];
  const ZEILE_EINFACH = 1.2;
  const RAHMEN_STANDARD = { staerke: 1, farbe: '#b98a5e' };
  const RAHMEN_ABSTAND = { oben: 1, unten: 1, links: 2, rechts: 2 };
  const AUSRICHTUNG = { links: 'left', mitte: 'center', rechts: 'right', block: 'justify' };
  const SEITEN = { oben: 'Top', unten: 'Bottom', links: 'Left', rechts: 'Right' };
  const zahl = (x) => String(Math.round(x * 1000) / 1000);
  function absatzStil(format) {
    const f = format || {};
    const st = {};
    if (AUSRICHTUNG[f.ausrichtung]) st.textAlign = AUSRICHTUNG[f.ausrichtung];
    if (typeof f.zeilenabstand === 'number') st.lineHeight = zahl(f.zeilenabstand * ZEILE_EINFACH);
    if (typeof f.abstandVor === 'number') st.marginTop = zahl(f.abstandVor) + 'pt';
    if (typeof f.abstandNach === 'number') st.marginBottom = zahl(f.abstandNach) + 'pt';
    if (typeof f.einzugLinks === 'number') st.marginLeft = zahl(f.einzugLinks) + 'cm';
    if (typeof f.einzugRechts === 'number') st.marginRight = zahl(f.einzugRechts) + 'cm';
    if (typeof f.erstzeile === 'number') st.textIndent = zahl(f.erstzeile) + 'cm';
    if (f.rahmen && typeof f.rahmen === 'object') {
      const linie = f.rahmen.linie || {};
      const css = zahl(typeof linie.staerke === 'number' ? linie.staerke : RAHMEN_STANDARD.staerke) + 'pt solid ' + (linie.farbe || RAHMEN_STANDARD.farbe);
      for (const [seite, S] of Object.entries(SEITEN)) {
        if (f.rahmen[seite] === true) { st['border' + S] = css; st['padding' + S] = RAHMEN_ABSTAND[seite] + 'pt'; }
      }
    }
    return st;
  }
  const seitenNummer = (k, id) => (k.nummern[id] === undefined ? '?' : String(k.nummern[id]));

  function mitUmbruch(k, ziel, s) {
    s.split('\n').forEach((t, i) => {
      if (i > 0) ziel.append(k.dok.createElement('br'));
      if (t) ziel.append(k.dok.createTextNode(t));
    });
  }
  function textLauf(l, k) {
    const m = l.marken || {};
    const tag = l.vorlage === 'klein' ? 'small' : m.fett ? 'b' : 'bs-l';
    const e = k.dok.createElement(tag);
    if (m.fett && m.block) e.setAttribute('data-block', '');
    let ziel = e;
    if (l.vorlage === 'klein' && m.fett) { ziel = k.dok.createElement('b'); e.append(ziel); }
    if (m.kursiv) { const i = k.dok.createElement('i'); ziel.append(i); ziel = i; }
    if (m.unterstrichen) { const u = k.dok.createElement('u'); ziel.append(u); ziel = u; }
    if (m.marker) { const mk = k.dok.createElement('mark'); mk.setAttribute('data-farbe', m.marker); ziel.append(mk); ziel = mk; }   // M-04
    if (l.vorlage && l.vorlage !== 'klein') e.setAttribute('class', 'v-' + l.vorlage);
    if (m.farbe) e.style.color = m.farbe;
    if (m.groesse) e.style.fontSize = m.groesse + 'pt';
    if (m.schrift) e.style.fontFamily = JSON.stringify(m.schrift === 'Century Gothic' ? 'Questrial' : m.schrift);
    mitUmbruch(k, ziel, l.text);
    return e;
  }
  function lauf(l, j, k) {
    let e;
    if (typeof l.text === 'string' && !INSEL.some((x) => x in l)) e = textLauf(l, k);
    else if (l.verweis) {
      e = k.dok.createElement('a');
      e.className = 'pl';
      e.setAttribute('href', '#' + l.verweis.seite);
      e.textContent = verweisText(l.verweis, k.nummern);
    } else if (l.nummer) {
      e = k.dok.createElement(l.marken && l.marken.fett ? 'b' : 'bs-l');
      const sid = l.nummer.seite === undefined || l.nummer.seite === null ? k.seite.id : l.nummer.seite;
      e.textContent = nummerText(k.einheiten[sid], l.nummer.form);
    } else if (l.symbol) {
      e = symbolElement(l.symbol, k, typeof l.klasse === 'string' ? ('sym ' + l.klasse).trim() : 'ic ');
    } else if (l.feld) {
      e = k.dok.createElement('bs-l');
      e.textContent = l.feld === 'seitenzahl' ? seitenNummer(k, k.seite.id)
        : l.feld === 'seiten_gesamt' ? String(k.doc.seiten.length)
          : l.feld === 'titel' ? ((k.doc.meta && k.doc.meta.titel) || '') : '';
    } else throw new Error('Lauf unbekannt ' + JSON.stringify(l));
    e.setAttribute('data-lauf', String(j));
    if (INSEL.some((x) => x in l)) e.setAttribute('data-insel', JSON.stringify(l));
    return e;
  }
  function brauchtPlatzhalter(absatz, folgt) {
    const ls = absatz.laeufe || [];
    const letzt = ls[ls.length - 1];
    if (!letzt) return true;
    return !folgt && typeof letzt.text === 'string' && !INSEL.some((x) => x in letzt) && letzt.text.endsWith('\n');
  }
  function schlicht(l) {
    if (l.nummer) return !l.marken;
    return typeof l.text === 'string' && !INSEL.some((x) => x in l) && !l.vorlage && !l.marken;
  }
  function gruppiere(k, p, elemente, laeufe) {
    let i = 0;
    while (i < elemente.length) {
      let j = i;
      while (j < elemente.length && schlicht(laeufe[j])) j++;
      if (j - i > 1) {
        const g = k.dok.createElement('bs-g');
        for (let n = i; n < j; n++) g.append(elemente[n]);
        p.append(g);
        i = j;
      } else { p.append(elemente[i]); i += 1; }
    }
  }
  function zeichneAbsatzFormat(p, a) {
    const stil = absatzStil(a.format);
    for (const [k, v] of Object.entries(stil)) p.style[k] = v;
    const liste = a.format && a.format.liste;
    if (liste && ['aufzaehlung', 'nummerierung'].includes(liste.art)) {
      p.setAttribute('data-liste', liste.art);
      p.setAttribute('data-ebene', String(liste.ebene >= 1 && liste.ebene <= 3 ? liste.ebene : 1));
    }
    if (typeof a.vorlage === 'string' && a.vorlage) p.setAttribute('data-vorlage', a.vorlage);
    if (Object.keys(stil).length || a.vorlage) p.setAttribute('data-format', '');
  }
  /** Füllt `container` mit einem Textwert. optionen: { flex, folgt, wurzel: 'doc' (Zeiger gilt im Dokument, nicht in props) }. */
  function fuelleText(container, text, k, zeiger, optionen) {
    optionen = optionen || {};
    if (!text || !Array.isArray(text.absaetze)) throw new Error('kein Textwert bei ' + zeiger);
    const t = k.dok.createElement('bs-t');
    t.setAttribute('data-text', zeiger);
    if (optionen.wurzel) t.setAttribute('data-wurzel', optionen.wurzel);
    t.setAttribute('lang', k.lang);
    t.setAttribute('spellcheck', 'true');
    if (k.ansicht === 'bearbeiten') t.className = 'bs-bearbeiten';
    const block = text.absaetze.length > 1;
    text.absaetze.forEach((a, i) => {
      const p = k.dok.createElement('bs-a');
      p.setAttribute('data-absatz', String(i));
      if (block) p.className = 'blk';
      zeichneAbsatzFormat(p, a);
      const laeufe = a.laeufe || [];
      const elemente = laeufe.map((l, j) => lauf(l, j, k));
      if (optionen.flex) gruppiere(k, p, elemente, laeufe); else elemente.forEach((e) => p.append(e));
      if (k.ansicht === 'bearbeiten' && brauchtPlatzhalter(a, optionen.folgt && i === text.absaetze.length - 1)) {
        const br = k.dok.createElement('br');
        br.setAttribute('data-platzhalter', '');
        p.append(br);
      }
      t.append(p);
    });
    container.append(t);
    return container;
  }
  // Absätze eines Textwerts in eigene Elemente verteilen (bausteine/paragraph.js absaetzeIn)
  function absaetzeIn(k, container, text, zeiger, verteile) {
    fuelleText(container, text, k, zeiger);
    const bt = container.children[container.children.length - 1];
    Array.from(bt.children).forEach((a, i) => {
      if (a.getAttribute('class') === 'blk') a.removeAttribute('class');
      verteile(bt, a, i, text.absaetze[i]);
    });
    return container;
  }

  /* ---------- Symbole (zeichnen/symbol.js): Bilder aus ctx.assets (Daten-URL), SVG-Symbole werden eingesetzt ---------- */
  const STANDARD = 'ic ';
  const istEigen = (doc) => !!doc && doc.design === 'eigen';
  const istBild = (symbol, k) => symbol.quelle === 'dossier' && /^sym-/.test(symbol.name) && istEigen(k.doc);
  const svgCache = new Map();
  function svgText(url) {
    if (typeof url !== 'string' || !url) return null;
    if (/^\s*<svg/i.test(url)) return url;
    if (svgCache.has(url)) return svgCache.get(url);
    let t = null;
    const m = /^data:([^,]*),([^]*)$/i.exec(url);
    if (m) {
      try {
        if (/;base64/i.test(m[1])) {
          const bin = atob(m[2]); const b = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
          t = new TextDecoder('utf-8').decode(b);
        } else t = decodeURIComponent(m[2]);
      } catch (e) { t = null; }
    }
    svgCache.set(url, t);
    return t;
  }
  function platzhalterSymbol(k, klasse, schluessel) {
    const p = k.dok.createElement('span');
    p.className = klasse;
    p.setAttribute('data-symbol', schluessel);
    p.setAttribute('data-vorgabe', '');
    return p;
  }
  function symbolElement(symbol, k, klasse) {
    klasse = klasse || STANDARD;
    if (klasse === STANDARD && istBild(symbol, k)) klasse = 'sym';
    const url = assetUrl(k, symbol.asset);
    if (istBild(symbol, k) && url) {
      const img = k.dok.createElement('img');
      img.setAttribute('class', klasse);
      img.setAttribute('src', url);
      img.setAttribute('alt', '');
      img.setAttribute('data-symbol', symbol.quelle + '/' + symbol.name);
      return img;
    }
    const text = svgText(url);
    if (text === null) return platzhalterSymbol(k, klasse, symbol.quelle + '/' + symbol.name);
    const t = k.dok.createElement('template');
    t.innerHTML = text.trim();
    bereinige(t.content);
    const svg = t.content.firstElementChild;
    if (!svg || svg.tagName.toLowerCase() !== 'svg') return platzhalterSymbol(k, klasse, symbol.quelle + '/' + symbol.name);
    LW.svgBereinigeKnoten(svg);   // S1: gemeinsame Positivliste auch für Symbole, die vor S1 ohne sie in die Ablage kamen
    svg.setAttribute('class', klasse);
    svg.setAttribute('data-symbol', symbol.quelle + '/' + symbol.name);
    return svg;
  }
  function symbolOderVorgabe(sym, vorgabe, k, klasse) {
    if (sym) return symbolElement(sym, k, klasse);
    const schluessel = vorgabe.quelle + '/' + vorgabe.name;
    if (assetUrl(k, schluessel)) return symbolElement(Object.assign({}, vorgabe, { asset: schluessel }), k, klasse);
    return platzhalterSymbol(k, klasse || STANDARD, schluessel);
  }
  const VORGABE_BAND = { quelle: 'dossier', name: 'pencil' };
  const VORGABE_LZBAR = { quelle: 'dossier', name: 'target' };
  /* M-07: Bausteine aus «Neue Seite aus Vorlage» haben noch kein Symbol: Vorgabe statt Absturz (Namen ENTWURF, David; fehlt das Bild, zeichnet symbolOderVorgabe einen Platzhalter) */
  const VORGABE_UEBER = { quelle: 'dossier', name: 'pencil' };
  const VORGABE_KQ = { quelle: 'dossier', name: 'target' };
  const VORGABE_KEYLINE = { quelle: 'dossier', name: 'pencil' };
  const VORGABE_LEGENDE = { quelle: 'dossier', name: 'pencil' };

  /* ---------- Bausteine (zeichnen/bausteine/*.js) ---------- */
  const B = {};

  function refElement(ref, k) {
    if (!ref) return null;
    if (istText(ref)) return mitText(k, 'span', 'ref', ref, '/ref');
    if (typeof ref.seite === 'string') return el(k, 'span', 'ref', 'S. ' + seitenNummer(k, ref.seite));
    return null;
  }
  B.band = (b, k) => {
    const p = b.props;
    return el(k, 'div', p.variante ? 'band ' + p.variante : 'band',
      el(k, 'span', 'bico', symbolOderVorgabe(p.symbole && p.symbole.symbol, VORGABE_BAND, k)),
      mitText(k, 'span', 'tag', p.tag, '/tag'), mitText(k, 'span', 'ti', p.titel, '/titel'), refElement(p.ref, k));
  };
  B.lzbar = (b, k) => {
    const p = b.props;
    const nr = el(k, 'b', null, 'LZ ' + p.nummer);
    nr.setAttribute('data-wert', '/nummer');
    const kk = el(k, 'span', 'k', 'K' + p.k);
    kk.setAttribute('data-wert', '/k');
    const leiste = el(k, 'div', p.gedaempft ? 'lzbar muted' : 'lzbar ',
      el(k, 'span', 'lzn', symbolOderVorgabe(p.symbole && p.symbole.symbol, VORGABE_LZBAR, k), nr), kk, mitText(k, 'span', 'lzt', p.text, '/text'));
    const i = p.innen_mm;
    if (i) leiste.style.padding = i.oben + 'mm ' + i.rechts + 'mm ' + i.unten + 'mm ' + i.links + 'mm';
    return abstand(leiste, p);
  };
  const SOZIAL_MUSTER = [['einzel', /einzel|\bea\b/], ['tandem', /tandem|partner|\bpa\b/], ['gruppe', /grupp|\bga\b/], ['plenum', /plenum/]];
  function sozialformSymbolName(klartext) {
    const s = String(klartext || '').toLowerCase();
    let best = null;
    for (const [name, muster] of SOZIAL_MUSTER) {
      const m = muster.exec(s);
      if (m && (best === null || m.index < best.index)) best = { name: name, index: m.index };
    }
    return best ? best.name : 'gruppe';
  }
  const klartextKurz = (t) => (t && Array.isArray(t.absaetze) ? t.absaetze.map((a) => (a.laeufe || []).map((l) => (typeof l.text === 'string' ? l.text : '')).join('')).join(' ') : '');
  const vorgabeMeta = (feld, p) => ({ quelle: 'werkstatt', name: feld === 'sozialform' ? sozialformSymbolName(klartextKurz(p.sozialform)) : feld });
  B.meta = (b, k) => {
    const p = b.props;
    const felder = ['zeit', 'sozialform', 'hilfsmittel'].map((s) => {
      const beschriftung = p.beschriftungen && p.beschriftungen[s];
      const span = el(k, 'span', null, beschriftung ? mitText(k, 'small', null, beschriftung, '/beschriftungen/' + s) : null);
      fuelleText(span, textOderErgaenzen(p[s]), k, '/' + s);
      const gespeichert = p.symbole && p.symbole[s];
      let sym;
      if (gespeichert) sym = symbolElement(gespeichert, k);
      else {
        const v = vorgabeMeta(s, p); const schl = v.quelle + '/' + v.name;
        sym = assetUrl(k, schl) ? symbolElement(Object.assign({}, v, { asset: schl }), k) : platzhalterSymbol(k, 'ic ', schl);
      }
      return el(k, 'div', null, sym, span);
    });
    return el(k, 'div', 'meta', ...felder);
  };
  function ueber(b, k) {
    return fuelleText(el(k, 'div', 'over', symbolOderVorgabe(b.props.symbole && b.props.symbole.symbol, VORGABE_UEBER, k)), b.props.ueber, k, '/ueber', { flex: true });
  }
  const HEADING_VARIANTEN = {
    'ww-top': (b, k) => el(k, 'div', 'ww-top', el(k, 'div', null, ueber(b, k), mitText(k, 'h1', null, b.props.text, '/text')), mitText(k, 'div', 'date', b.props.datum, '/datum')),
    nachhead: (b, k) => el(k, 'div', 'nachhead', ueber(b, k), mitText(k, 'h1', null, b.props.text, '/text'), mitText(k, 'p', null, b.props.zusatz, '/zusatz')),
    'story-h': (b, k) => mitText(k, 'div', 'story-h', b.props.text, '/text'),
  };
  B.heading = (b, k) => {
    const v = b.props.variante;
    if (v !== undefined) {
      if (!HEADING_VARIANTEN[v]) throw new Error('Überschrift-Variante unbekannt ' + v);
      return abstand(HEADING_VARIANTEN[v](b, k), b.props);
    }
    return abstand(mitText(k, 'h' + b.props.ebene, null, b.props.text, '/text'), b.props);
  };
  B.steps = (b, k) => {
    const p = b.props;
    return el(k, 'ol', 'steps', ...p.schritte.map((t, i) => {
      const li = el(k, 'li', null, mitText(k, 'span', null, t, '/schritte/' + i));
      if (p.schrittabstand_mm !== undefined) li.style.marginBottom = p.schrittabstand_mm + 'mm';
      return li;
    }));
  };
  function auswahlKnopf(k, b, feldId) {
    const feld = (b.felder || []).find((f) => f.id === feldId);
    if (!feld || feld.typ !== 'auswahl') return null;
    if (typeof feld.gruppe !== 'string' || !feld.gruppe) throw new Error('Feld ' + feldId + ' ohne Gruppe');
    const i = el(k, 'input', 'cb');
    i.setAttribute('type', 'radio');
    i.setAttribute('name', feld.gruppe);
    i.setAttribute('aria-label', 'auswählen');
    i.setAttribute('data-feld', feldName(b, feldId));
    i.setAttribute('data-gruppe', feld.gruppe);
    return i;
  }
  const STIL_KLASSE = { standard: 'tw', gl: 'gl', up: 'up', fill: 'fill', ampel: 'ampel', wc: 'wc-t' };
  B.table = (b, k) => {
    const p = b.props;
    if (!STIL_KLASSE[p.stil]) throw new Error('Tabellenstil unbekannt ' + p.stil);
    const tab = el(k, 'table', [STIL_KLASSE[p.stil]].concat(p.variante || []).join(' '));
    p.zeilen.forEach((z, r) => {
      const kopf = r < (p.kopfzeilen || 0);
      const tr = el(k, 'tr', z.variante && z.variante.length ? z.variante.join(' ') : null);
      z.zellen.forEach((zelle, c) => {
        let td;
        if (zelle.feld) {
          if (zelle.text) throw new Error('Zelle mit Text und Feld');
          const knopf = auswahlKnopf(k, b, zelle.feld);
          td = knopf ? el(k, 'td', 'cbc', knopf) : el(k, 'td', 'tfc', textfeld(k, b, zelle.feld));
        } else {
          td = el(k, kopf ? 'th' : 'td', zelle.variante && zelle.variante.length ? zelle.variante.join(' ') : null);
          if (p.stil === 'ampel' && !kopf && c === 0) td.append(el(k, 'span', null));
          let ziel = td;
          if (zelle.schriftgewicht !== undefined) {
            ziel = el(k, 'span', null);
            ziel.style.fontWeight = String(zelle.schriftgewicht);
            td.append(ziel);
          }
          fuelleText(ziel, zelle.text, k, '/zeilen/' + r + '/zellen/' + c + '/text', { folgt: !!zelle.unterzeile });
          if (zelle.unterzeile) td.append(fuelleText(el(k, 'span', 'small'), zelle.unterzeile, k, '/zeilen/' + r + '/zellen/' + c + '/unterzeile'));
        }
        const breite = p.spalten && p.spalten[c] ? p.spalten[c].breite : undefined;
        if (breite !== null && breite !== undefined) td.style.width = breite + 'mm';
        if (!kopf && p.zeilenhoehe_mm !== undefined) td.style.height = p.zeilenhoehe_mm + 'mm';
        if (!kopf && p.zellinnen_mm) {
          if (p.zellinnen_mm.oben !== undefined) td.style.paddingTop = p.zellinnen_mm.oben + 'mm';
          if (p.zellinnen_mm.unten !== undefined) td.style.paddingBottom = p.zellinnen_mm.unten + 'mm';
        }
        tr.append(td);
      });
      tab.append(tr);
    });
    return abstand(tab, p);
  };
  B.ticktable = (b, k) => {
    const p = b.props;
    const tab = el(k, 'table', ['tick'].concat(p.variante || []).join(' '));
    tab.append(el(k, 'tr', null, ...p.kopf.map((t, i) => fuelleText(el(k, 'th'), t, k, '/kopf/' + i))));
    p.zeilen.forEach((z, r) => {
      tab.append(el(k, 'tr', null, fuelleText(el(k, 'td'), z.text, k, '/zeilen/' + r + '/text'),
        ...z.felder.map((f) => el(k, 'td', 'cbc', auswahlKnopf(k, b, f) || kaestchen(k, b, f)))));
    });
    return abstand(tab, p);
  };
  B.end = (b, k) => {
    const p = b.props;
    const eintraege = p.fertig.map((f, i) => {
      const l = el(k, 'label', 'cbl', kaestchen(k, b, f.feld, false), mitText(k, 'span', null, f.text, '/fertig/' + i + '/text'));
      if (p.eintragabstand_mm !== undefined) l.style.marginBottom = p.eintragabstand_mm + 'mm';
      return l;
    });
    const fw = el(k, 'div', 'fw', mitText(k, 'b', null, p.beschriftungen.fertig, '/beschriftungen/fertig'), ...eintraege);
    const hilfeLabel = mitText(k, 'b', null, p.beschriftungen.hilfe, '/beschriftungen/hilfe');
    hilfeLabel.style.display = 'inline';
    const hilfe = el(k, 'div', 'help', hilfeLabel, ' ');
    fuelleText(hilfe, p.hilfe, k, '/hilfe');
    const sf = el(k, 'div', 'sf', mitText(k, 'b', null, p.beschriftungen.schneller, '/beschriftungen/schneller'));
    fuelleText(sf, p.schneller, k, '/schneller');
    sf.append(hilfe);
    for (const d of [fw, sf]) {
      const i = p.innen_mm;
      if (i) d.style.padding = i.oben + 'mm ' + i.rechts + 'mm ' + i.unten + 'mm ' + i.links + 'mm';
      if (p.schriftgroesse_pt !== undefined) d.style.fontSize = p.schriftgroesse_pt + 'pt';
    }
    return el(k, 'div', 'end', fw, sf);
  };
  B.notes = (b, k) => {
    const p = b.props;
    const n = el(k, 'div', 'notes', mitText(k, 'span', null, p.beschriftung, '/beschriftung'), textfeld(k, b, p.feld, 'tf '));
    n.style.height = p.hoehe_mm + 'mm';
    return n;
  };
  B.goto = (b, k) => {
    const p = b.props;
    let g;
    if (p.variante === undefined) g = mitText(k, 'div', 'goto', p.text, '/text', { flex: true });
    else if (p.variante === 'einzeln') g = el(k, 'div', 'goto', mitText(k, 'span', null, p.text, '/text'));
    else if (p.variante === 'zurueck') g = mitText(k, 'div', 'back', p.text, '/text');
    else throw new Error('goto-Variante unbekannt ' + p.variante);
    if (p.ton) {
      if (p.ton !== 'm') throw new Error('Ton unbekannt ' + p.ton);
      g.style.color = 'var(--m)';
    }
    return abstand(g, p);
  };
  B.image = (b, k) => {
    if (b.props.legende) throw new Error('image.legende wird nicht gezeichnet');
    const img = k.dok.createElement('img');
    if (b.props.variante && b.props.variante.length) img.className = b.props.variante.join(' ');
    img.setAttribute('src', assetUrl(k, b.props.bild.asset));
    img.setAttribute('alt', b.props.alt === undefined || b.props.alt === null ? '' : b.props.alt);
    img.setAttribute('data-asset', b.props.bild.asset);
    return img;
  };
  B.inhaltsverzeichnis = (b, k) => {
    const zeilen = (k.abgeleitet.inhaltsverzeichnis || []).filter((z) => (z.ebene === null || z.ebene === undefined ? 1 : z.ebene) <= (b.props.ebenen === undefined ? 3 : b.props.ebenen));
    return el(k, 'div', 'toc', ...zeilen.map((z) => {
      const i = k.doc.seiten.findIndex((s) => s.id === z.seite);
      const a = el(k, 'a', 'pl', seitenNummer(k, z.seite));
      a.setAttribute('href', '#' + z.seite);
      return el(k, 'div', 'tr l' + (z.ebene === null || z.ebene === undefined ? 1 : z.ebene), mitText(k, 'span', null, z.titel_text, '/seiten/' + i + '/toc/titel', { wurzel: 'doc' }), el(k, 'i', null), el(k, 'b', null, a));
    }));
  };
  B.html_legacy = (b, k) => {
    const t = k.dok.createElement('template');
    t.innerHTML = b.props.html;
    legacyBereinige(t.content);
    // Schaubilder (SVG) nennen «Century Gothic» ohne Ersatz; im Werkzeug steht der Name für Inter, das Dossier nimmt Questrial
    for (const f of t.content.querySelectorAll('[font-family*="Century Gothic"]')) f.setAttribute('font-family', 'Questrial, sans-serif');
    for (const f of t.content.querySelectorAll('[style*="Century Gothic"]')) f.setAttribute('style', f.getAttribute('style').replace(/(["'])?Century Gothic\1?/g, 'Questrial'));
    for (const f of t.content.querySelectorAll('[data-feld-id]')) f.setAttribute('data-feld', 'feld_' + b.id + '_' + f.getAttribute('data-feld-id'));
    for (const a of Array.from(t.content.querySelectorAll('a.pl[data-seite]'))) {
      const ziel = a.getAttribute('data-seite');
      const bis = a.getAttribute('data-bis');
      a.removeAttribute('data-seite');
      a.removeAttribute('data-bis');
      if (k.nummern[ziel] === undefined) { a.setAttribute('data-ziel-fehlt', ''); continue; }
      a.setAttribute('href', '#' + ziel);
      const text = a.textContent;
      if (/^\d+$/.test(text.trim())) a.textContent = String(k.nummern[ziel]);
      else if (bis !== null && k.nummern[bis] !== undefined) {
        const von = k.nummern[ziel]; const nach = k.nummern[bis];
        const m = /^(\s*)\d+(\s*[\u2013-]\s*)\d+(\s*)$/.exec(text);
        if (m) a.textContent = von === nach ? String(von) : m[1] + von + m[2] + nach + m[3];
      }
    }
    for (const z of Array.from(t.content.querySelectorAll('[data-seitenzahl-von]'))) {
      const ziel = z.getAttribute('data-seitenzahl-von');
      z.removeAttribute('data-seitenzahl-von');
      z.setAttribute('data-live-zahl', '');
      if (k.nummern[ziel] === undefined) z.setAttribute('data-ziel-fehlt', ''); else z.textContent = String(k.nummern[ziel]);
    }
    for (const img of t.content.querySelectorAll('img[data-asset]')) img.setAttribute('src', assetUrl(k, img.getAttribute('data-asset')));
    const kinder = Array.from(t.content.childNodes).filter((n) => !(n.nodeType === 3 && !n.textContent.trim()));
    if (kinder.length === 1 && kinder[0].nodeType === 1) return kinder[0];
    const w = k.dok.createElement('div');
    w.style.display = 'contents';
    w.append(t.content);
    return w;
  };
  B.paragraph = (b, k) => {
    const p = b.props;
    const v = p.variante || [];
    if (v.some((x) => typeof x !== 'string')) throw new Error('variante von ' + b.id + ' ist keine Klassenliste');
    const e = el(k, ['intro', 'more', 'example', 'finish', 'open'].includes(v[0]) ? 'div' : 'p', v.length ? v.join(' ') : null);
    if (v[0] === 'intro') {
      e.append(mitText(k, 'p', 'lead', p.lead, '/lead'));
      absaetzeIn(k, e, p.text, '/text', (bt, a) => bt.append(el(k, 'p', null, a)));
    } else {
      if (p.titel) e.append(mitText(k, 'b', null, p.titel, '/titel'));
      fuelleText(e, p.text, k, '/text');
    }
    return abstand(e, p);
  };
  B.kopf = (b, k) => abstand(mitText(k, 'div', 'kopf', b.props.text, '/text'), b.props);
  B.src = (b, k) => {
    const v = b.props.variante;
    if (v !== 'src' && v !== 'thsrc') throw new Error('src-Variante unbekannt ' + v);
    return abstand(mitText(k, 'div', v, b.props.text, '/text'), b.props);
  };
  B.merken = (b, k) => {
    const p = b.props;
    return abstand(el(k, 'div', 'merken', mitText(k, 'b', null, p.beschriftungen.merken, '/beschriftungen/merken', { flex: true }), mitText(k, 'div', null, p.text, '/text')), p);
  };
  const KEYLINE = {
    keyline: (p, k) => fuelleText(el(k, 'div', 'keyline', symbolOderVorgabe(p.symbole && p.symbole.symbol, VORGABE_KEYLINE, k)), p.text, k, '/text', { flex: true }),
    key: (p, k) => { const e = fuelleText(el(k, 'div', 'key'), p.text, k, '/text'); if (p.quelle) e.append(mitText(k, 'div', 'ks', p.quelle, '/quelle')); return e; },
    minikey: (p, k) => { const e = fuelleText(el(k, 'div', 'minikey'), p.text, k, '/text'); if (p.quelle) e.append(mitText(k, 'small', null, p.quelle, '/quelle')); return e; },
  };
  B.keyline = (b, k) => {
    const v = KEYLINE[b.props.variante];
    if (!v) throw new Error('keyline-Variante unbekannt ' + b.props.variante);
    return abstand(v(b.props, k), b.props);
  };
  B.kq = (b, k) => {
    const p = b.props;
    const label = fuelleText(el(k, 'span', 'kq-l', symbolOderVorgabe(p.symbole && p.symbole.symbol, VORGABE_KQ, k)), p.beschriftungen.kernfrage, k, '/beschriftungen/kernfrage', { flex: true });
    return abstand(el(k, 'div', 'kq', label, mitText(k, 'b', null, p.text, '/text')), p);
  };
  const LISTE_TOENE = new Set(['w', 'wi', 'a', 'lo']);
  function legende(p, k) {
    return p.eintraege.map((t, i) => {
      const kopf = p.koepfe[i];
      if (!kopf || !LISTE_TOENE.has(kopf.ton)) throw new Error('Legende ' + i + ' ohne gültigen Kopf');
      const bb = el(k, 'b', null, el(k, 'span', 'ico ' + kopf.ton, symbolOderVorgabe(kopf.symbol, VORGABE_LEGENDE, k)));
      fuelleText(bb, kopf.titel, k, '/koepfe/' + i + '/titel');
      return fuelleText(el(k, 'div', kopf.ton, bb), t, k, '/eintraege/' + i);
    });
  }
  function literatur(p, k) {
    const summe = (p.spalten || []).reduce((a, n) => a + n, 0);
    if (summe !== p.eintraege.length) throw new Error('lit: Spalten ergeben nicht ' + p.eintraege.length);
    let i = 0;
    return p.spalten.map((n) => {
      const spalte = el(k, 'div', null);
      for (const ende = i + n; i < ende; i++) {
        let ul = null;
        absaetzeIn(k, spalte, p.eintraege[i], '/eintraege/' + i, (bt, a, j, absatz) => {
          if (!(absatz.format && absatz.format.liste)) { ul = null; bt.append(a); return; }
          if (!ul) { ul = el(k, 'ul', null); bt.append(ul); }
          ul.append(el(k, 'li', null, a));
        });
      }
      return spalte;
    });
  }
  const LISTE = {
    six: (p, k) => el(k, 'ol', 'six', ...p.eintraege.map((t, i) => mitText(k, 'li', null, t, '/eintraege/' + i))),
    chips: (p, k) => el(k, 'div', p.variante.join(' '), ...p.eintraege.map((t, i) => mitText(k, 'span', null, t, '/eintraege/' + i, { flex: true }))),
    legend: (p, k) => el(k, 'div', 'legend', ...legende(p, k)),
    lit: (p, k) => el(k, 'div', 'lit', ...literatur(p, k)),
  };
  B.list = (b, k) => {
    const p = b.props;
    const v = LISTE[(p.variante || [])[0]];
    if (!v || (p.variante.length > 1 && p.variante.join(' ') !== 'chips four-c')) throw new Error('Listen-Variante unbekannt ' + JSON.stringify(p.variante));
    return abstand(v(p, k), p);
  };
  B.tiles = (b, k) => {
    const p = b.props;
    const kacheln = p.kacheln.map((t, i) => {
      const d = el(k, 'div', t.variante && t.variante.length ? t.variante.join(' ') : null);
      if (t.symbol) d.append(symbolElement(t.symbol, k));
      d.append(mitText(k, 'b', null, t.titel, '/kacheln/' + i + '/titel'));
      if (t.text) fuelleText(d, t.text, k, '/kacheln/' + i + '/text');
      if (t.liste) d.append(el(k, 'ul', 'mini', ...t.liste.map((x, j) => mitText(k, 'li', null, x, '/kacheln/' + i + '/liste/' + j))));
      return d;
    });
    return abstand(el(k, 'div', p.variante.join(' '), ...kacheln), p);
  };
  function alsTextLauf(k, container) {
    for (const a of Array.from(container.querySelectorAll('a.pl'))) {
      const l = k.dok.createElement('bs-l');
      l.setAttribute('data-lauf', a.getAttribute('data-lauf'));
      l.setAttribute('data-insel', a.getAttribute('data-insel'));
      l.textContent = a.textContent;
      a.replaceWith(l);
    }
    return container;
  }
  B.thfoot = (b, k) => {
    const p = b.props;
    const link = (klasse, ziel) => { const a = el(k, 'a', klasse); a.setAttribute('href', '#' + ziel.seite); return a; };
    let links = el(k, 'span', null);
    if (p.mehr) {
      links = link('more-z', p.mehr.ziel);
      links.append(symbolElement(p.mehr.symbol, k), alsTextLauf(k, fuelleText(el(k, 'span', null), p.mehr.text, k, '/mehr/text')));
    }
    let rechts = el(k, 'span', null);
    if (p.weiter) rechts = alsTextLauf(k, fuelleText(link('next-a', p.weiter.ziel), p.weiter.text, k, '/weiter/text'));
    return el(k, 'div', 'thfoot', links, rechts);
  };
  const AGENDA = { erledigt: 'done', jetzt: 'now', naechstes: 'next' };
  B.agenda = (b, k) => {
    const p = b.props;
    return el(k, 'div', 'agenda', ...p.punkte.map((pt, i) => {
      if (pt.zustand !== null && pt.zustand !== undefined && !AGENDA[pt.zustand]) throw new Error('Zustand unbekannt ' + pt.zustand);
      const num = el(k, 'div', 'num', String(i + 1));
      if (k.ansicht === 'bearbeiten') num.setAttribute('contenteditable', 'false');
      const txt = el(k, 'div', 'txt', mitText(k, 'b', null, pt.titel, '/punkte/' + i + '/titel'), mitText(k, 'span', null, pt.text, '/punkte/' + i + '/text'));
      if (pt.unterpunkte) txt.append(el(k, 'div', 'inpart', ...pt.unterpunkte.map((u, j) => mitText(k, 'i', u.aktiv ? 'on' : null, u.text, '/punkte/' + i + '/unterpunkte/' + j + '/text'))));
      const state = el(k, 'div', 'state');
      if (pt.zustand) {
        const label = p.beschriftungen && p.beschriftungen[pt.zustand];
        if (!label) throw new Error('Keine Beschriftung für Zustand ' + pt.zustand);
        fuelleText(state, label, k, '/beschriftungen/' + pt.zustand);
      }
      return el(k, 'div', pt.zustand ? 'ag ' + AGENDA[pt.zustand] : 'ag', num, txt, state);
    }));
  };
  B.wegbild = (b, k) => {
    const p = b.props;
    const zi = k.doc.zonen.findIndex((z) => z.id === k.seite.zone);
    const zone = k.doc.zonen[zi];
    if (!zone || !zone.teil) throw new Error('wegbild auf Seite ' + k.seite.id + ': die Zone hat keine Stationen');
    let img;
    if (p.bild_als === 'hintergrund') {
      img = el(k, 'div', 'bimg');
      img.setAttribute('aria-hidden', 'true');
      img.style.backgroundImage = 'url("' + assetUrl(k, p.bild.asset) + '")';
    } else {
      img = k.dok.createElement('img');
      img.setAttribute('src', assetUrl(k, p.bild.asset));
      img.setAttribute('alt', p.alt === undefined || p.alt === null ? '' : p.alt);
    }
    img.setAttribute('data-asset', p.bild.asset);
    const wh = fuelleText(el(k, 'div', 'wh', symbolElement(p.symbole.titel, k)), p.beschriftungen.titel, k, '/beschriftungen/titel', { flex: true });
    const wl = el(k, 'div', 'wl', ...zone.teil.stationen.map((st, j) => {
      if (!st.seite) throw new Error('Station ' + j + ' ohne Seite');
      const a = el(k, 'a', 'pl', seitenNummer(k, st.seite));
      a.setAttribute('href', '#' + st.seite);
      const seite = mitText(k, 'b', null, p.beschriftungen.seite, '/beschriftungen/seite');
      seite.append(a);
      return el(k, 'div', null, mitText(k, 'span', null, st.name, '/zonen/' + zi + '/teil/stationen/' + j + '/name', { wurzel: 'doc' }), seite);
    }));
    if (k.ansicht === 'bearbeiten') wl.setAttribute('contenteditable', 'false');
    return el(k, 'div', ['wwimg'].concat(p.variante || []).join(' '), img, el(k, 'div', 'wwway', wh, wl));
  };
  const MARKE_KLASSE = { flowh: null, flow4: null, introflow: 'tn' };
  B.kette = (b, k) => {
    const p = b.props;
    if (!(p.variante in MARKE_KLASSE)) throw new Error('Ketten-Variante unbekannt ' + p.variante);
    const kinder = [];
    p.glieder.forEach((g, i) => {
      if (i > 0 && p.beschriftungen && p.beschriftungen.pfeil) kinder.push(mitText(k, 'i', null, p.beschriftungen.pfeil, '/beschriftungen/pfeil'));
      const marke = el(k, 'span', MARKE_KLASSE[p.variante]);
      if (g.marke) fuelleText(marke, g.marke, k, '/glieder/' + i + '/marke');
      else { marke.append(String(i + 1)); if (k.ansicht === 'bearbeiten') marke.setAttribute('contenteditable', 'false'); }
      const d = el(k, 'div', g.hervorgehoben ? 'hi' : null, marke);
      if (g.titel) d.append(mitText(k, 'b', null, g.titel, '/glieder/' + i + '/titel'));
      fuelleText(d, g.text, k, '/glieder/' + i + '/text', { flex: true });
      kinder.push(d);
    });
    return el(k, 'div', p.variante, ...kinder);
  };
  B.refl = (b, k) => el(k, 'div', 'refl', ...b.props.eintraege.map((e, i) => {
    const d = fuelleText(el(k, 'div', null), e.beschriftung, k, '/eintraege/' + i + '/beschriftung', { flex: true });
    d.append(textfeld(k, b, e.feld));
    return d;
  }));
  B.scale = (b, k) => el(k, 'div', 'scale', ...b.props.stufen.map((s, i) => fuelleText(
    el(k, 'div', null, mitText(k, 'b', null, s.titel, '/stufen/' + i + '/titel')), s.text, k, '/stufen/' + i + '/text')));
  B.story = (b, k) => {
    const p = b.props;
    const img = k.dok.createElement('img');
    img.setAttribute('src', assetUrl(k, p.bild.asset));
    img.setAttribute('alt', p.alt === undefined || p.alt === null ? '' : p.alt);
    img.setAttribute('data-asset', p.bild.asset);
    const text = p.absaetze_in_div
      ? absaetzeIn(k, el(k, 'div'), p.text, '/text', (bt, a) => bt.append(el(k, 'p', null, a)))
      : mitText(k, 'p', null, p.text, '/text');
    return el(k, 'div', ['story'].concat(p.variante || []).join(' '), img, text);
  };
  B.karten = (b, k) => {
    const stil = b.props.variante[0];
    const karten = b.props.karten.map((c, i) => {
      const d = el(k, 'div', null);
      const z = '/karten/' + i;
      if (c.kopf) d.append(mitText(k, 'span', null, c.kopf, z + '/kopf'));
      if (c.frage) d.append(mitText(k, 'i', 'qt', c.frage, z + '/frage'));
      if (c.titel) d.append(mitText(k, stil === 'ev' ? 'p' : 'b', null, c.titel, z + '/titel'));
      if (c.text) fuelleText(d, c.text, k, z + '/text');
      if (c.hinweis) d.append(mitText(k, 'small', null, c.hinweis, z + '/hinweis'));
      if (c.marke) d.append(mitText(k, 'span', c.marke.ton, c.marke.text, z + '/marke/text'));
      if (c.feld) {
        const t = textfeld(k, b, c.feld, 'tf');
        if (c.aria) t.setAttribute('aria-label', c.aria);
        d.append(t);
      }
      return d;
    });
    return el(k, 'div', b.props.variante.join(' '), ...karten);
  };
  B.textfield = (b, k) => {
    const felder = (b.felder || []).filter((f) => f.typ === 'text');
    if (!felder.length) throw new Error('textfield ' + b.id + ' ohne Textfeld');
    const wurzel = el(k, 'div', 'bs-textfield');
    for (const f of felder) {
      const kasten = el(k, 'div', 'notes', textfeld(k, b, f.id, 'tf '));
      kasten.style.height = '24mm';
      wurzel.append(kasten);
    }
    return wurzel;
  };
  B.textbox = (b, k) => {
    const p = b.props;
    const kasten = el(k, 'div', 'bs-textbox');
    const s = kasten.style;
    s.boxSizing = 'border-box'; s.border = '1px solid #e3d3c4'; s.borderRadius = '2mm'; s.background = '#fff';
    if (typeof p.breite === 'number') s.width = p.breite + 'mm';
    if (typeof p.hoehe === 'number') s.height = p.hoehe + 'mm';
    if (typeof p.innen === 'number') s.padding = p.innen + 'mm';
    s.overflow = 'hidden';
    fuelleText(kasten, p.text, k, '/text');
    return abstand(kasten, p);
  };
  Z.ARTEN = Object.keys(B);

  /* ---------- Rahmen (zeichnen/rahmen.js): Register und Fussleiste ---------- */
  const JETZT = { hier: 'Sie sind hier', wissen: 'Wissen dazu', ueberblick: 'Überblick' };
  const hatKlasse = (e, c) => (e.getAttribute('class') || '').split(/\s+/).includes(c);
  const istFrei = (seite) => !!seite.rahmen && seite.rahmen.art === 'frei';
  function pl(k, seiteId) {
    const a = el(k, 'a', 'pl', seitenNummer(k, seiteId));
    a.setAttribute('href', '#' + seiteId);
    return a;
  }
  function freiesStueck(seite, k, html, klasse) {
    const t = k.dok.createElement('template');
    t.innerHTML = typeof html === 'string' ? html : '';
    bereinige(t.content);
    for (const a of Array.from(t.content.querySelectorAll('[data-seite]'))) {
      const ziel = a.getAttribute('data-seite');
      a.setAttribute('href', '#' + ziel);
      if (hatKlasse(a, 'pl')) a.textContent = seitenNummer(k, ziel);
      a.removeAttribute('data-seite');
    }
    for (const z of t.content.querySelectorAll('[data-seitenzahl]')) {
      z.textContent = seitenNummer(k, seite.id);
      z.removeAttribute('data-seitenzahl');
    }
    const wurzeln = Array.from(t.content.childNodes).filter((n) => !(n.nodeType === 3 && !n.textContent.trim()));
    if (wurzeln.length === 1 && wurzeln[0].nodeType === 1 && hatKlasse(wurzeln[0], klasse)) return wurzeln[0];
    const w = el(k, 'div', klasse);
    w.append(t.content);
    return w;
  }
  function daumenregister(seite, k) {
    if (istFrei(seite)) return freiesStueck(seite, k, seite.rahmen.register, 'thumbs');
    const doc = k.doc;
    return el(k, 'div', 'thumbs', ...(doc.zonen || []).map((z, i) => {
      const erste = doc.seiten.find((s) => s.zone === z.id);
      const a = el(k, 'a', (z.id === seite.zone ? 'on ' : '') + 'k' + i, z.titel);
      a.setAttribute('href', '#' + (erste ? erste.id : ''));
      return a;
    }));
  }
  function fussleiste(seite, k) {
    if (istFrei(seite)) return freiesStueck(seite, k, seite.rahmen.fuss, 'faden2');
    const doc = k.doc;
    const r = seite.rahmen || {};
    const si = doc.seiten.indexOf(seite);
    const zi = (doc.zonen || []).findIndex((z) => z.id === seite.zone);
    if (zi < 0) throw new Error('Seite ' + seite.id + ' hat einen Rahmen, aber keine Zone');
    const zone = doc.zonen[zi];
    const tabs = el(k, 'div', 'tabs', ...doc.zonen.map((z, n) => {
      if (!z.teil) return null;
      const c = zi === n ? 'on' : zi > n ? 'done' : '';
      const bb = el(k, 'b', null, (c === 'done' ? '✓ ' : '') + z.titel);
      return el(k, 'div', 'tab ' + c, bb, mitText(k, 'small', null, z.teil.datum, '/zonen/' + n + '/teil/datum', { wurzel: 'doc' }));
    }));
    let track;
    if (zone.teil) {
      const i = r.station === undefined || r.station === null ? -1 : r.station;
      const vor = r.jetzt && r.jetzt !== 'hier';
      const naechste = vor ? -9 : i + 1;
      track = el(k, 'div', 'track2', ...zone.teil.stationen.map((st, j) => {
        let c = ''; let lab = ''; let d = '';
        if (j < i) { c = 'done'; d = '✓'; } else if (j === i) { c = 'now'; lab = JETZT[r.jetzt || 'hier']; } else if (j === naechste) { c = 'next'; lab = 'als Nächstes'; }
        if (st.bruecke) c += ' br';
        const pg = el(k, 'span', 'pg', ...(lab ? [lab] : ['S. ', pl(k, st.seite)]));
        return el(k, 'div', 'sn ' + c, el(k, 'span', 'd', d), mitText(k, 'span', 'nm', st.name, '/zonen/' + zi + '/teil/stationen/' + j + '/name', { wurzel: 'doc' }), pg);
      }));
    } else {
      const f = zone.fuss;
      track = f
        ? el(k, 'div', 'track2 zone', symbolElement(f.symbol, k), mitText(k, 'b', null, f.titel, '/zonen/' + zi + '/fuss/titel', { wurzel: 'doc' }), mitText(k, 'span', null, f.text, '/zonen/' + zi + '/fuss/text', { wurzel: 'doc' }))
        : el(k, 'div', 'track2 zone');
    }
    const pnr = el(k, 'div', 'pnr2', seitenNummer(k, seite.id));
    const wo = el(k, 'span', null);
    if (r.wo) { wo.append(k.dok.createTextNode('Sie sind hier: ')); wo.append(mitText(k, 'b', null, r.wo, '/seiten/' + si + '/rahmen/wo', { wurzel: 'doc' })); }
    const cap = el(k, 'div', 'cap2', wo);
    if (r.weiter) {
      const nx = el(k, 'span', 'nx', 'als Nächstes: ', mitText(k, 'b', null, r.weiter.text, '/seiten/' + si + '/rahmen/weiter/text', { wurzel: 'doc' }));
      if (r.weiter.seite) { nx.append(k.dok.createTextNode(' · S. ')); nx.append(pl(k, r.weiter.seite)); }
      nx.append(k.dok.createTextNode(' →'));
      cap.append(nx);
    }
    return el(k, 'div', 'faden2', el(k, 'div', 'row', tabs, track, pnr), cap);
  }

  /* ---------- Seitenvorlagen ---------- */
  const SEITENVORLAGEN = { titelseite: { klasse: 'page cover', rahmen: false, seitenzahl: false } };
  ['landkarte', 'inhaltsverzeichnis', 'kapitel', 'auftakt', 'praxissituation', 'wegweiser', 'auftrag', 'wissen', 'zusammenfassung',
    'ergebnissicherung', 'lerncheck', 'loesung', 'nachschlagen', 'glossar', 'literatur', 'frei']
    .forEach((n) => { SEITENVORLAGEN[n] = { klasse: 'page', rahmen: true }; });
  Z.SEITENVORLAGEN = SEITENVORLAGEN;

  /* ---------- Absichern fürs Bearbeiten ---------- */
  const NICHT_EDITIERBAR = 'svg, img, textarea, input, [data-insel], [data-wert], .thumbs, .faden2, .page-label, [data-art="html_legacy"], [data-art="inhaltsverzeichnis"], [data-zusatz]';
  function absichern(e) {
    const ziele = Array.from(e.querySelectorAll(NICHT_EDITIERBAR));
    if (e.matches(NICHT_EDITIERBAR)) ziele.push(e);
    for (const x of ziele) x.setAttribute('contenteditable', 'false');
    for (const a of e.querySelectorAll('a')) a.setAttribute('tabindex', '-1');
    for (const f of e.querySelectorAll('textarea')) f.setAttribute('readonly', '');
    for (const f of e.querySelectorAll('input')) f.setAttribute('disabled', '');
  }

  /* ---------- Öffentliche Schnittstelle ---------- */
  function zeichneBaustein(b, k) {
    const f = B[b.art];
    if (!f) throw new Error('keine Vorlage für Bausteinart ' + b.art);
    const e = f(b, k);
    if (b.props) abstand(e, b.props);
    e.setAttribute('data-baustein', b.id);
    e.setAttribute('data-art', b.art);
    if (k.ansicht === 'bearbeiten') absichern(e);
    return e;
  }
  function defekt(b, fehler) {
    const d = document.createElement('div');
    d.className = 'lp-defekt';
    d.setAttribute('data-defekt', B[b.art] ? 'zeichnen' : 'unbekannte-art');
    d.setAttribute('data-baustein', b.id);
    d.setAttribute('data-art', b.art);
    d.setAttribute('contenteditable', 'false');
    d.textContent = (B[b.art] ? 'Baustein nicht darstellbar' : 'Baustein unbekannt') + ' (' + b.art + ')';
    d.title = fehler && fehler.message ? fehler.message : '';
    return d;
  }
  function sicher(b, k) {
    try { return zeichneBaustein(b, k); } catch (e) { return defekt(b, e); }
  }
  Z.block = function (baustein, ctx) {
    ctx = ctx || {};
    return sicher(baustein, kontext(ctx.seite, ctx.doc, ctx));
  };
  Z.rahmen = function (doc, seitenIndex, ctx) {
    const s = doc.seiten[seitenIndex];
    const sv = s && (SEITENVORLAGEN[s.vorlage] || null);
    if (!s || !sv || !sv.rahmen) return { thumbs: null, fuss: null, label: null };
    const k = kontext(s, doc, ctx);
    let fuss = null;
    try { fuss = fussleiste(s, k); } catch (e) { fuss = null; }
    // Die Seitenmarke gibt es nur beim Bearbeiten (im Original und in der Lernenden- und Exportansicht fehlt sie)
    const label = k.ansicht === 'bearbeiten' ? el(k, 'span', 'page-label', s.label || '') : null;
    return { thumbs: daumenregister(s, k), fuss: fuss, label: label };
  };
  Z.seite = function (seite, doc, ctx) {
    ctx = ctx || {};
    const k = kontext(seite, doc, ctx);
    const sv = SEITENVORLAGEN[seite.vorlage];
    if (!sv) throw new Error('Seitenvorlage unbekannt ' + seite.vorlage);
    const wurzel = el(k, 'div', 'lw-seite lw-lp');
    wurzel.setAttribute('data-ansicht', k.ansicht);
    wurzel.setAttribute('data-vorlage', seite.vorlage);
    const haupt = el(k, 'div', 'lw-rahmen ' + sv.klasse);
    haupt.setAttribute('data-rolle', 'haupt');
    if (LW.idGueltig(seite.id)) haupt.id = seite.id;   // SEC-06 (Review A, PR #30): Kennung aus fremder Datei, z. B. «lw-dialoge», nie ins DOM
    haupt.setAttribute('data-lp-seite', seite.id);
    haupt.setAttribute('data-ansicht', k.ansicht);
    if (k.ansicht === 'bearbeiten') haupt.setAttribute('contenteditable', 'true');
    for (const b of seite.bausteine || []) haupt.append(sicher(b, k));
    wurzel.append(haupt);
    const geruest = el(k, 'div', 'page lw-lp-geruest');
    geruest.setAttribute('contenteditable', 'false');
    if (k.ansicht === 'bearbeiten') geruest.append(el(k, 'span', 'page-label', seite.label || ''));
    if (sv.rahmen) {
      let i = doc.seiten.indexOf(seite);
      if (i < 0) i = doc.seiten.findIndex((s) => s.id === seite.id);
      if (i >= 0) {
        const r = Z.rahmen(doc, i, ctx);
        if (r.thumbs) geruest.append(r.thumbs);
        if (r.fuss) geruest.append(r.fuss);
      }
    }
    wurzel.append(geruest);
    return wurzel;
  };

  /* ---------- Klartext und Textzeiger ---------- */
  function sammleTexte(wert, pfad, aus) {
    if (Array.isArray(wert)) wert.forEach((w, i) => sammleTexte(w, pfad + '/' + i, aus));
    else if (wert !== null && typeof wert === 'object') {
      if (istText(wert)) { aus.push({ zeiger: pfad, text: wert }); return; }
      for (const k of Object.keys(wert)) sammleTexte(wert[k], pfad + bauePfad([k]), aus);
    }
  }
  /** Alle Textwerte in props eines Bausteins (html_legacy: keine, dessen Text steckt im HTML). */
  Z.texte = function (baustein) {
    const aus = [];
    if (baustein && baustein.props && baustein.art !== 'html_legacy') sammleTexte(baustein.props, '', aus);
    return aus;
  };
  const BLOCK_TAGS = /^(div|p|li|tr|h[1-6]|ul|ol|table|section|br)$/i;
  function htmlKlartext(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    bereinige(t.content);
    let s = '';
    const geh = function (n) {
      if (n.nodeType === 3) { s += n.nodeValue; return; }
      if (n.nodeType !== 1) return;
      const tag = n.localName;
      if (tag === 'style' || tag === 'script' || tag === 'svg') return;
      if (tag === 'br') { s += '\n'; return; }
      if ((tag === 'td' || tag === 'th') && n.previousElementSibling) s += '\t';
      for (const c of n.childNodes) geh(c);
      if (BLOCK_TAGS.test(tag) && !/\n$/.test(s)) s += '\n';
    };
    for (const c of t.content.childNodes) geh(c);
    return s.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /** Text eines Bausteins in Lesereihenfolge, Absätze durch Zeilenumbruch (für Word, PowerPoint, Suche). */
  Z.klartext = function (baustein, ctx) {
    if (!baustein || !baustein.props) return '';
    if (baustein.art === 'html_legacy') return htmlKlartext(baustein.props.html || '');
    const alle = Z.texte(baustein);
    if (!alle.length) return '';
    const nach = new Map(alle.map((x) => [x.zeiger, x.text]));
    let reihe = null;
    try {
      const e = zeichneBaustein(baustein, kontext(null, null, Object.assign({}, ctx || {}, { ansicht: 'export' })));
      reihe = Array.from(e.querySelectorAll('[data-text]')).filter((x) => !x.hasAttribute('data-wurzel')).map((x) => x.getAttribute('data-text'));
    } catch (er) { reihe = null; }
    const geordnet = reihe ? reihe.filter((z, i) => nach.has(z) && reihe.indexOf(z) === i) : [];
    for (const x of alle) if (!geordnet.includes(x.zeiger)) geordnet.push(x.zeiger);
    return geordnet.map((z) => textKlar(nach.get(z))).filter((t) => t !== '').join('\n');
  };

  /* ---------- Dossier-CSS eingrenzen (ui/buehne.js begrenzeDossierCss, zeichnen/design.js) ---------- */
  function teileSelektoren(text) {
    const teile = [];
    let tiefe = 0; let start = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '(' || c === '[') tiefe++;
      else if (c === ')' || c === ']') tiefe--;
      else if (c === ',' && tiefe === 0) { teile.push(text.slice(start, i).trim()); start = i + 1; }
    }
    teile.push(text.slice(start).trim());
    return teile.filter(Boolean);
  }
  /** design.css nennt Bilder relativ (url(sha256-….jpg)): auf Daten-URLs aus `assets` umschreiben. */
  function schreibeUrls(css, assets) {
    return css.replace(/url\(\s*(["']?)([^)"']*?)\1\s*\)/g, (alt, q, ziel) => {
      if (!ziel || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(ziel)) return alt;
      return assets && typeof assets[ziel] === 'string' ? 'url("' + assets[ziel] + '")' : alt;
    });
  }
  /** Das Dossier-CSS nennt eine Seite mit #t1p; die Seite heisst im Modell p_t1p: Selektor-Ids und [id^=…] umschreiben. */
  function schreibeSeitenIds(css, seitenIds) {
    const roh = new Set(Array.from(seitenIds).filter((i) => i.startsWith('p_')).map((i) => i.slice(2)));
    if (!roh.size) return css;
    const stapel = [];
    let aus = ''; let vorspann = ''; let i = 0;
    const n = css.length;
    const imSelektor = () => stapel.length === 0 || stapel[stapel.length - 1] === 'grp';
    while (i < n) {
      const c = css[i];
      if (c === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); const bis = e < 0 ? n : e + 2; aus += css.slice(i, bis); i = bis; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < n && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
        j = Math.min(j + 1, n);
        aus += css.slice(i, j); vorspann += css.slice(i, j); i = j; continue;
      }
      if ((c === 'u' || c === 'U') && /^url\(/i.test(css.slice(i, i + 4))) {
        let j = i + 4;
        while (j < n && css[j] !== ')') {
          if (css[j] === '"' || css[j] === "'") { const q = css[j]; j++; while (j < n && css[j] !== q) j += css[j] === '\\' ? 2 : 1; }
          j++;
        }
        j = Math.min(j + 1, n);
        aus += css.slice(i, j); vorspann += css.slice(i, j); i = j; continue;
      }
      if (c === '{') { stapel.push(/^\s*@(media|supports|layer|container|document)\b/i.test(vorspann) ? 'grp' : 'decl'); vorspann = ''; aus += c; i++; continue; }
      if (c === '}') { stapel.pop(); vorspann = ''; aus += c; i++; continue; }
      if (c === ';') { vorspann = ''; aus += c; i++; continue; }
      if (c === '[' && imSelektor()) {
        const m = /^\[(\s*id\s*)(\^=|=)(\s*)(["'])([^"'\\]*)\4(\s*[is]?\s*\])/i.exec(css.slice(i, i + 200));
        if (m) {
          const wert = m[5];
          const trifft = m[2] === '=' ? roh.has(wert) : wert !== '' && Array.from(roh).some((r) => r.startsWith(wert));
          if (trifft) {
            const neu = '[' + m[1] + m[2] + m[3] + m[4] + 'p_' + wert + m[4] + m[6];
            aus += neu; vorspann += neu; i += m[0].length; continue;
          }
        }
      }
      if (c === '#' && imSelektor()) {
        const m = /^[A-Za-z0-9_-]+/.exec(css.slice(i + 1));
        if (m) {
          const nach = css[i + 1 + m[0].length];
          const ganz = nach === undefined || !/[\\]/.test(nach);
          if (ganz && roh.has(m[0])) { aus += '#p_' + m[0]; vorspann += '#p_' + m[0]; i += 1 + m[0].length; continue; }
          aus += '#' + m[0]; vorspann += '#' + m[0]; i += 1 + m[0].length; continue;
        }
      }
      aus += c; vorspann += c; i++;
    }
    return aus;
  }
  // Auf der Wurzel (html, body, :root) bleiben nur Schrift, Farbe, Zeilenhöhe und Variablen: Rand, Polster, Hintergrund und Zoom
  // des Dossiers dürfen nicht auf das Blatt des Werkzeugs durchschlagen.
  const WURZEL_ERLAUBT = /^(--|font-family$|font-size$|font-weight$|font-style$|color$|line-height$|letter-spacing$|hyphens$|-webkit-hyphens$)/;
  function deklarationen(regel, nurWurzel) {
    const st = regel.style;
    const roh = st.cssText;
    if (!nurWurzel && !/url\(|src\(|@import|expression|image-set|behavio|binding|position/i.test(roh)) return roh;
    const teile = [];
    for (let i = 0; i < st.length; i++) {
      const name = st[i];
      if (nurWurzel && !WURZEL_ERLAUBT.test(name)) continue;
      const wert = st.getPropertyValue(name);
      if (cssGefaehrlich(wert)) continue;
      const pr = st.getPropertyPriority(name);
      if (name === 'position' && !/^(static|relative|absolute)$/i.test(String(wert).trim())) { teile.push('position:absolute' + (pr ? ' !' + pr : '')); continue; }   // nichts über das Werkzeug legen
      teile.push(name + ':' + wert + (pr ? ' !' + pr : ''));
    }
    return teile.join(';');
  }
  /** Dossier-CSS als Text, jeder Selektor mit PRAEFIX davor; html, body und :root werden zum Präfix selbst; @media, @page und
      @font-face entfallen (Druck und Bildschirmzoom des Dossiers, Schriften bettet das Werkzeug ein). */
  function begrenzeDossierCss(text) {
    const blatt = new CSSStyleSheet();
    blatt.replaceSync(text);
    let aus = '';
    for (const regel of blatt.cssRules) {
      if (!(regel instanceof CSSStyleRule)) continue;
      const wurzel = []; const rest = [];
      for (const s of teileSelektoren(regel.selectorText)) {
        if (s === '*') { wurzel.push('*'); rest.push(PRAEFIX + ' *'); continue; }
        const m = /^(html|body|:root)(?![\w-])/.exec(s);
        if (m) {
          const nach = s.slice(m[0].length);
          if (nach === '') wurzel.push(PRAEFIX); else rest.push(PRAEFIX + nach);
        } else rest.push(PRAEFIX + ' ' + s);
      }
      const bare = wurzel.filter((s) => s !== '*');
      if (bare.length) { const d = deklarationen(regel, true); if (d) aus += bare.join(', ') + ' { ' + d + ' }\n'; }
      if (wurzel.includes('*')) rest.push(PRAEFIX);
      if (rest.length) { const d = deklarationen(regel, false); if (d) aus += rest.join(', ') + ' { ' + d + ' }\n'; }
    }
    return aus;
  }
  Z.begrenzeDossierCss = begrenzeDossierCss;
  /** Das Dossier-CSS des Dokuments (doc.designCss, doc.css oder doc.lernpfad.css; sonst leer), mit Seiten-Ids und Bildern des
      Dokuments, auf .lw-lp eingegrenzt. `assets`: { name: dataUrl } für url(…) im CSS. */
  Z.css = function (doc, assets) {
    doc = doc || {};
    const roh = doc.designCss || doc.css || (doc.lernpfad && doc.lernpfad.css) || '';
    if (!roh) return '';
    // «Century Gothic» ist im Werkzeug als Name für Inter angemeldet (69-seitenvorlagen.css); das Dossier soll Questrial zeigen
    let t = schreibeUrls(String(roh).replace(/(["'])Century Gothic\1\s*,\s*/g, ''), assets || {});
    const ids = new Set(((doc.seiten || []).map((s) => s.id)).concat(doc.seitenIds || []));
    t = schreibeSeitenIds(t, ids);
    return begrenzeDossierCss(t);
  };
})();

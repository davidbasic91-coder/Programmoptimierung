/* == 80-pruefregeln-lp.js: Prüfregeln für Lernpfad-Dokumente (Paket D) ==
   Herkunft: Basic Skills Studio, web/regeln/ (regelmotor.js, abbildung.js, befunde.js) und web/kern/ableiten.js (nur Seitenzahlen und Zählung),
   Davids eigener Code, Übernahme erlaubt (David 27.11.2026), siehe LIZENZEN.md. Der Regelmotor steht hier Zeichen für Zeichen wie im Studio
   (ohne import/export, ohne ladeRegeln); die Regeltabelle kommt aus LW.pruefregelnDaten (= regeln.json des Studios).
   Einzige Abweichung (S1, SEC-12): Im Herkunftskommentar und in VORLAGE.pfad (nirgends gelesen) steht statt des Pfads auf dem Rechner des
   Entwicklers die neutrale Angabe «lernende.app, app/src/dossier_pruefen.js». Das Verhalten ist unverändert.
   Das Studio las das Modell der Lernpfad-Bausteine (Seiten mit Vorlage, Bausteine meta, steps, end, lzbar, table). Das Lernwerkzeug speichert dasselbe Modell
   in doc.lernpfad und in den Blöcken { typ: 'lp', art, props } (docs/LERNPFAD-SPEZ.md). Dieser Adapter baut daraus das Studio-Dokument zurück, bildet es wie
   abbildung.js auf die Eingabeform des Motors ab und übersetzt die Befunde wie befunde.js (Stelle, «Auftrag n» als «A1» usw.).
   Schnittstelle (von 80-pruefregeln.js am Anfang von pruefe, zeitbilanz, struktur aufgerufen, wenn doc.lernpfad gesetzt ist):
     LW.pruefregelnLp.pruefe(doc, { aus, hinweise }) -> [{ regel, stufe: 'rot', text, blockId, seitenId }]  (wie LW.regeln.pruefe; Hinweise der Regel N in opt.hinweise)
     LW.pruefregelnLp.studioDoc(doc)  -> Studio-Dokument;  .abbildung(doc) -> Ergebnis von bildeEingabe;  .struktur(doc) -> { teile, faelle, abschnitte }
     LW.pruefregelnLp.zeitbilanz(doc) -> wie LW.regeln.zeitbilanz;  .motor(eingabe, tabelle) = pruefe des Studios.
   Nicht übernommen: Befunde, die keine Prüfregeln sind (leerer Baustein, «ergänzen», ungeprüft, Überlauf, Verweis ohne Ziel). */
(function () {
  'use strict';
  var LW = window.LW;

  /* ==== Regelmotor des Studios (regelmotor.js, unverändert) ==== */
  // Rule engine of Basic Skills Studio (package H1a).
  //
  // Origin: a port of the dossier checker of lernende.app, decided by David [E P9, VERTRAG.md 11.5]:
  //   path    lernende.app, app/src/dossier_pruefen.js
  //   copied  2026-11-15 (byte-identical copy next to this file: dossier_pruefen.kopie.js)
  //   sha256  0171294d6c893bfbeb5037f0ea7adfbed7f6f914b27252c22b5c54b15508b0cd
  // Behaviour is meant to be identical to the template: same verdict, same finding texts in the same order.
  // Differences to the template (all intended):
  //   - thresholds, word lists, the operator list and the K table come from the rule table (regeln.json), not from literals;
  //   - each rule is switched on by the table (ab_version / bis_version), not by hard-wired ab2/ab3/ab4 flags;
  //   - every finding is an object { regel, stufe, ort, text }; `text` is the template's string, character for character;
  //   - pruefe() never throws: form errors (formFehler, verbatim), table errors and internal errors become findings.
  // Input form: the inhalt.json form that dossier_pruefen.js expects (see berichte/H1a.md, "Eingabeform").

  const VORLAGE = {
    pfad: "lernende.app, app/src/dossier_pruefen.js",
    kopiert: "2026-11-15",
    sha256: "0171294d6c893bfbeb5037f0ea7adfbed7f6f914b27252c22b5c54b15508b0cd",
  };

  // Every rule id the engine can execute, with the thresholds each one needs (name -> kind).
  const SCHWELLEN = {
    "faelle-erst-ab-version": {},
    "faelle-struktur": {},
    "phasen-abfolge": { min_auftraege: "zahl" },
    "zeit-raster": { schritt_minuten: "zahl" },
    "sozialform": { erlaubt: "textliste" },
    "schritte-anzahl": { max: "zahl" },
    "kein-beurteilen-bewerten": { woerter: "textliste" },
    "operator-erstes-wort": {},
    "operator-zweiter": {},
    "operator-zweiter-satz": {},
    "schneller-sicherung-optional": {},
    "satz-max-woerter": { max_woerter: "zahl" },
    "fertig-anzahl": { min: "zahl", max: "zahl" },
    "nutzt-ausgefuellt": { ab_auftrag: "zahl" },
    "sicherung-zitiert-frage": {},
    "quelle-format": { muster: "regex", trenner: "text" },
    "verweise-nur-zurueck": {},
    "zeitbudget-teil": { anteil: "zahl", minuten_je_wechsel: "zahl" },
    "zeitbudget-teil-lernzeit": { organisation_vorgabe: "zahl", pause_vorgabe: "zahl", reserve_teiler: "zahl", reserve_rundung: "zahl", minuten_je_wechsel: "zahl" },
    "auftragsdichte": { auftraege: "zahl", je_minuten: "zahl" },
    "k-reihenfolge": {},
    "k-lernziel-teil": {},
    "k-sicherung-teil": {},
    "ankerfrage-in-sicherung": {},
    "lernziel-abgedeckt": {},
    "glossar-anzahl": { min: "zahl" },
    "glossar-definition": {},
    "fassungen-kind-mmb": { fachrichtungen: "textliste" },
  };
  const REGEL_IDS = Object.keys(SCHWELLEN);
  const GELTUNGEN = ["aufgabe", "teil", "dossier"];

  // Checks the rule table. Returns a list of messages (empty = usable).
  function regelnPruefen(regeln) {
    const fehler = [];
    const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
    const textListe = (x) => Array.isArray(x) && x.every((y) => typeof y === "string");
    if (!obj(regeln)) return ["Regeltabelle: muss ein Objekt sein."];
    const listen = obj(regeln.listen) ? regeln.listen : {};
    if (!obj(listen.operatoren) || !textListe(listen.operatoren.werte)) fehler.push("Regeltabelle: «listen.operatoren.werte» muss eine Liste von Texten sein.");
    if (!obj(listen.k_tabelle) || !Array.isArray(listen.k_tabelle.werte)
      || !listen.k_tabelle.werte.every((e) => Array.isArray(e) && e.length === 3 && typeof e[0] === "string" && Number.isInteger(e[1]) && typeof e[2] === "string")) {
      fehler.push("Regeltabelle: «listen.k_tabelle.werte» muss eine Liste von [Wort, Stufe, Zusatz] sein.");
    }
    if (!Array.isArray(regeln.regeln)) return fehler.concat(["Regeltabelle: «regeln» muss eine Liste sein."]);
    const gesehen = new Set();
    regeln.regeln.forEach((r, i) => {
      const wo = obj(r) && typeof r.id === "string" ? `Regel «${r.id}»` : `Regel ${i + 1}`;
      if (!obj(r)) { fehler.push(`${wo}: ist kein Objekt.`); return; }
      if (!Object.prototype.hasOwnProperty.call(SCHWELLEN, r.id)) { fehler.push(`${wo}: unbekannte Regel, der Motor kann sie nicht ausführen.`); return; }
      if (gesehen.has(r.id)) fehler.push(`${wo}: kommt doppelt vor.`);
      gesehen.add(r.id);
      if (!GELTUNGEN.includes(r.geltung)) fehler.push(`${wo}: «geltung» muss aufgabe, teil oder dossier sein.`);
      if (!Number.isInteger(r.ab_version) || r.ab_version < 0) fehler.push(`${wo}: «ab_version» muss eine ganze Zahl ab 0 sein.`);
      if (r.bis_version !== undefined && !Number.isInteger(r.bis_version)) fehler.push(`${wo}: «bis_version» muss eine ganze Zahl sein.`);
      if (typeof r.text !== "string" || !r.text.trim()) fehler.push(`${wo}: «text» fehlt.`);
      if (typeof r.quelle !== "string" || !r.quelle.trim()) fehler.push(`${wo}: «quelle» fehlt.`);
      if (!obj(r.schwellen)) { fehler.push(`${wo}: «schwellen» muss ein Objekt sein.`); return; }
      for (const [name, art] of Object.entries(SCHWELLEN[r.id])) {
        const v = r.schwellen[name];
        let ok;
        if (art === "zahl") ok = typeof v === "number" && Number.isFinite(v);
        else if (art === "textliste") ok = textListe(v);
        else if (art === "text") ok = typeof v === "string";
        else { ok = typeof v === "string"; if (ok) { try { new RegExp(v, "u"); } catch { ok = false; } } }
        if (!ok) fehler.push(`${wo}: Schwelle «${name}» fehlt oder hat die falsche Art (${art}).`);
      }
    });
    return fehler;
  }

  // Single check of the standard version (port of pruefe() in the template). Expects a dossier for which formFehler() is null
  // and a usable rule table. Returns { gruen, befunde, hinweise, zeit }; befunde and hinweise are { regel, stufe, ort, text }.
  function pruefeStandard(d, regeln) {
    const regelVon = new Map(regeln.regeln.map((r) => [r.id, r]));
    // pruefregeln counts only as a whole number, everything else is 0 (template L169)
    const version = Number.isInteger(d.pruefregeln) ? d.pruefregeln : 0;
    const aktiv = (id) => {
      const r = regelVon.get(id);
      return r !== undefined && version >= r.ab_version && (r.bis_version === undefined || version <= r.bis_version);
    };
    const S = (id) => (regelVon.has(id) ? regelVon.get(id).schwellen : {});

    const OPERATOREN = new Set(regeln.listen.operatoren.werte);
    const SOZIAL = new Set(S("sozialform").erlaubt || []);
    const KEIN_OPERATOR = new Set(S("kein-beurteilen-bewerten").woerter || []);
    const K6_AB = regelVon.has("kein-beurteilen-bewerten") ? regelVon.get("kein-beurteilen-bewerten").ab_version : "";
    // Regex constants of rule N, O2, K6: verbatim from the template (L68-80)
    const BUCHSTABE = "[\\p{L}\\p{Nl}\\p{No}]";
    const VERWEIS_KOPF = "(?:Teil ([0-9]+),?\\s+)?Auftr(?:ag|äge|ägen)\\s+";
    const VERWEIS_TRENNER = "(?:\\s*(?:,|und|bis|sowie|–|—|-)\\s*[0-9]+(?![0-9])%s)*";
    const MENGE = "(?!\\s+(?!(?:und|bis|sowie)(?![\\p{L}\\p{N}_]))" + BUCHSTABE + ")(?!\\s*[%(])(?![-–—](?:[0-9]|" + BUCHSTABE + "))(?!\\s*[-–—]\\s*[0-9]+\\s+(?!(?:und|bis|sowie)(?![\\p{L}\\p{N}_]))" + BUCHSTABE + ")";
    const VERWEIS = new RegExp(VERWEIS_KOPF + "([0-9]+" + VERWEIS_TRENNER.replace("%s", MENGE) + ")", "gu");
    const VERWEIS_ALLE = new RegExp(VERWEIS_KOPF + "([0-9]+" + VERWEIS_TRENNER.replace("%s", "") + ")", "gu");
    const VERWEIS_ZAHLEN = /(\s*(?:,|und|bis|sowie|–|—|-)\s*)?([0-9]+)/gu;
    const UND_SIE = /(?<![\p{L}\p{N}_])und ([\p{L}\p{N}_]+) Sie(?![\p{L}\p{N}_])/gu;
    const K6_SIE = /(?<![\p{L}\p{N}_])([\p{L}\p{N}_]+)[,:;»“”"')]*\s+[Ss]ie(?![\p{L}\p{N}_])/gu;
    const WORT_SIE = /(?<![\p{L}\p{N}_])([\p{L}\p{N}_]+)[,:;»“”"')]*\s+Sie(?![\p{L}\p{N}_])/gu;
    const ZITAT = /«[^»]*»|„[^“”]*[“”]|"[^"]*"/gu;
    const zahl = (s) => {
      const t = s.replace(/^0+/u, "") || "0";
      return [t, t.length <= 15 ? Number(t) : null];
    };
    const KTAB = regeln.listen.k_tabelle.werte;
    const kStufe = (schritt) => {
      const t = schritt.trim();
      if (t === "") return 0;
      const ende = t.search(/\s/u);
      const wort = (ende < 0 ? t : t.slice(0, ende)).toLowerCase();
      const kandidaten = KTAB.filter((e) => e[0] === wort);
      if (!kandidaten.length) return 0;
      const rest = (ende < 0 ? "" : t.slice(ende)).replace(/«[^»]*»|„[^“”]*[“”]|"[^"]*"/gu, " ");
      const satz = rest.split(/[.!?;]/u)[0].trim();
      for (const e of kandidaten) {
        if (e[2] && new RegExp("(?:^|\\s)" + e[2] + "(?=\\s*(?:[,:]|$)|\\s+(?:und|oder|sowie)\\s)", "u").test(satz)) return e[1];
      }
      for (const e of kandidaten) {
        if (!e[2]) return e[1];
      }
      return 0;
    };
    const lernzielK = (ziel) => {
      const lz = Array.isArray(d.lernziele) ? d.lernziele : [];
      if (!Number.isInteger(ziel) || ziel < 0 || ziel >= lz.length || !lz[ziel] || typeof lz[ziel] !== "object" || Array.isArray(lz[ziel])) return null;
      const m = typeof lz[ziel].k === "string" ? /^K([1-5])$/.exec(lz[ziel].k) : null;
      return m ? Number(m[1]) : null;
    };
    const gefuellt = (x) => x !== undefined && x !== null && x !== false && x !== 0 && x !== "" && !(Array.isArray(x) && x.length === 0);
    const kurz = (s, n) => Array.from(s).slice(0, n).join("");
    const FELDNAME = (f) => (f === "nutzt" ? "Nutzt" : "Hilfsmittel");
    const BEISPIELE = "«nennen», «beschreiben» oder «erklären»", ERSATZ_K6 = "«begründen» oder «vergleichen»";   // beide Listen stehen in «operatoren»
    const liste = (xs) => "[" + xs.map((x) => (x.includes("'") && !x.includes('"')) ? '"' + x + '"' : "'" + x.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'").join(", ") + "]";
    const saetze = (text) => text.split(/(?<=[.!?»])\s+/u).filter((s) => s.trim() !== "");
    const textListe = (x) => Array.isArray(x) && x.every((y) => typeof y === "string");
    const ganzzahl = (x) => typeof x === "number" && Number.isInteger(x);
    const woerter = (s) => (s.match(/[\p{L}\p{N}_\-]+/gu) || []).length;

    const zitateLeer = (t) => t.replace(ZITAT, (x) => " ".repeat(x.length));
    const o2Treffer = (schritt, undStellen) => {
      const t = zitateLeer(schritt);
      const anfang = t.length - t.trimStart().length;
      const enden = [...t.matchAll(/(?<=[.!?»])\s+/gu)].map((x) => x.index).concat([t.length]);
      const treffer = [];
      for (const m of t.matchAll(WORT_SIE)) {
        const wort = m[1];
        const w = wort.toLowerCase();
        if (m.index === anfang || undStellen.has(m.index) || !OPERATOREN.has(w) || KEIN_OPERATOR.has(w)) continue;
        if ((w === "stellen" || w === "setzen") && /^\s+sich(?![\p{L}\p{N}_])/u.test(t.slice(m.index + m[0].length))) continue;
        const ende = enden.find((e) => e >= m.index + m[0].length);
        if (t.slice(0, ende).trimEnd().endsWith("?")) continue;
        treffer.push(wort);
      }
      return treffer;
    };
    const k6Treffer = (text, ohneAnfang) => {
      const anfang = text.length - text.trimStart().length;
      return [...text.matchAll(K6_SIE)].filter((m) => KEIN_OPERATOR.has(m[1].toLowerCase()) && !(ohneAnfang && m.index === anfang)).map((m) => m[1]);
    };

    const rot = [];
    const zeit = [];
    const hinweise = [];
    const melde = (regel, ort, text) => rot.push({ regel, stufe: "rot", ort, text });
    const fragen = d.ankerfall.fragen;
    const benutzt = new Set();
    const T80 = S("zeitbudget-teil");
    const TL = S("zeitbudget-teil-lernzeit");
    const minutenFeld = (x, vorgabe) => (Number.isSafeInteger(x) && x >= 0 ? x : vorgabe);
    const organisation = minutenFeld(d.organisation_minuten, TL.organisation_vorgabe);
    const pause = minutenFeld(d.pause_minuten, TL.pause_vorgabe);
    const anzahl = new Map(d.teile.map((t) => [t.nr, t.auftraege.length]));
    // FALL (template L181-241)
    const [faelle, teilFall] = (() => {
      const ak = d.ankerfall !== null && typeof d.ankerfall === "object" && !Array.isArray(d.ankerfall) ? d.ankerfall : {};
      const gesetzt = (x) => x !== undefined && x !== null;
      const hatFaelle = gesetzt(ak.faelle);
      const hatFall = d.teile.some((t) => gesetzt(t.fall));
      if (!hatFaelle && !hatFall) return [null, new Map()];
      if (!aktiv("faelle-struktur")) {
        if (aktiv("faelle-erst-ab-version")) {
          melde("faelle-erst-ab-version", {}, `FALL «ankerfall.faelle» und «fall» gelten erst ab pruefregeln ${regelVon.get("faelle-erst-ab-version").bis_version + 1}`);
        }
        return [null, new Map()];
      }
      let liste = null;
      if (hatFaelle) {
        if (Array.isArray(ak.faelle) && ak.faelle.length >= 1) liste = ak.faelle;
        else melde("faelle-struktur", {}, "FALL «ankerfall.faelle» muss eine Liste mit mindestens einem Fall sein");
      }
      const formOk = [];
      if (liste !== null) {
        liste.forEach((f, idx) => {
          const ok = f !== null && typeof f === "object" && !Array.isArray(f) && typeof f.titel === "string" && textListe(f.text) && typeof f.person === "string"
            && textListe(f.fragen) && (!gesetzt(f.kopf) || typeof f.kopf === "string");
          formOk.push(ok);
          if (!ok) melde("faelle-struktur", { fall: idx + 1 }, `FALL Fall ${idx + 1}: «titel» und «person» müssen Text sein, «text» und «fragen» Listen von Texten, «kopf» Text`);
        });
        if (formOk.every(Boolean)) {
          const personen = [];
          for (const f of liste) if (!personen.includes(f.person)) personen.push(f.person);
          const erwartet = {
            titel: liste.map((f) => f.titel).join(" / "), text: liste.flatMap((f) => f.text),
            person: personen.length === 1 ? personen[0] : personen.slice(0, -1).join(", ") + " und " + personen[personen.length - 1], fragen: liste.flatMap((f) => f.fragen),
          };
          const beschreibung = {
            titel: "die Titel der Fälle, mit « / » verbunden", text: "die Absätze aller Fälle der Reihe nach",
            person: "die Personen der Fälle, mit «und» verbunden", fragen: "die Fragen aller Fälle der Reihe nach",
          };
          for (const feld of ["titel", "text", "person", "fragen"]) {
            const ist = ak[feld];
            const soll = erwartet[feld];
            const gleich = Array.isArray(soll) ? Array.isArray(ist) && ist.length === soll.length && ist.every((x, i) => x === soll[i]) : ist === soll;
            if (!gleich) melde("faelle-struktur", { feld: "ankerfall." + feld }, `FALL «ankerfall.${feld}» passt nicht zu «ankerfall.faelle» (${beschreibung[feld]})`);
          }
        }
      }
      const zuordnung = new Map();
      d.teile.forEach((t, ti) => {
        const f = t.fall;
        if (liste !== null) {
          if (!gesetzt(f)) melde("faelle-struktur", { teil: t.nr }, `Teil ${t.nr}: Es gibt Ankerfälle, aber der Teil sagt nicht, zu welchem Fall er gehört.`);
          else if (!ganzzahl(f) || !(f >= 0 && f < liste.length)) melde("faelle-struktur", { teil: t.nr }, `Teil ${t.nr}: Diesen Fall gibt es nicht. Erlaubt sind die Fälle 0 bis ${liste.length - 1}.`);
          else if (formOk[f]) zuordnung.set(ti, f);
        } else if (gesetzt(f) && !hatFaelle) {
          melde("faelle-struktur", { teil: t.nr }, `FALL Teil ${t.nr}: «fall» ist gesetzt, aber «ankerfall.faelle» fehlt`);
        }
      });
      if (liste !== null) {
        const benutzt = new Set(zuordnung.values());
        liste.forEach((f, k) => {
          if (formOk[k] && zuordnung.size === d.teile.length && !benutzt.has(k)) melde("faelle-struktur", { fall: k + 1 }, `Fall ${k + 1} «${f.titel}»: Kein Teil gehört zu diesem Fall.`);
        });
      }
      return [liste, zuordnung];
    })();
    for (const [ti, t] of d.teile.entries()) {
      const n = t.nr;
      const minuten = d.minuten_pro_teil;
      let summe = d.lerncheck_zeit;
      let wechsel = 0;
      let letzte = null;
      const fallNr = teilFall.has(ti) ? teilFall.get(ti) : null;
      const fragenHier = fallNr !== null ? faelle[fallNr].fragen : fragen;
      const phasen = t.auftraege.map((a) => a.phase);
      if (aktiv("phasen-abfolge")) {
        const folgeOk = phasen.length >= S("phasen-abfolge").min_auftraege && phasen[0] === "Einstieg" && phasen[phasen.length - 1] === "Sicherung"
          && phasen.slice(1, -1).every((p) => p === "Erarbeitung");
        if (!folgeOk) melde("phasen-abfolge", { teil: n }, `Teil ${n}: Die Phasen stehen nicht in der richtigen Reihenfolge (jetzt: ${phasen.map((p) => p || "ohne Phase").join(", ")}). Zuerst Einstieg, dann Erarbeitung, zuletzt Sicherung, mindestens ${S("phasen-abfolge").min_auftraege} Aufträge.`);
      }
      t.auftraege.forEach((a, idx) => {
        const i = idx + 1;
        const wo = `Teil ${n}, Auftrag ${i}`;
        const ort = { teil: n, auftrag: i };
        benutzt.add(a.ziel);
        if (aktiv("zeit-raster")) {
          const schritt = S("zeit-raster").schritt_minuten;
          if (a.zeit % schritt) melde("zeit-raster", { ...ort, feld: "zeit" }, `${wo}: Die Zeit ${a.zeit} Min. passt nicht ins Raster von ${schritt} Minuten. Nimm zum Beispiel ${Math.max(schritt, Math.round(a.zeit / schritt) * schritt)} Min.`);
        }
        summe += a.zeit;
        for (const s of a.sozialform) {
          if (aktiv("sozialform") && !SOZIAL.has(s)) melde("sozialform", { ...ort, feld: "sozialform" }, `${wo}: Die Sozialform «${s}» gibt es nicht. Erlaubt sind ${[...SOZIAL].join(", ")}.`);
          if (letzte && s !== letzte) wechsel += 1;
          letzte = s;
        }
        if (aktiv("schritte-anzahl") && a.schritte.length > S("schritte-anzahl").max) melde("schritte-anzahl", { ...ort, feld: "schritte" }, `${wo}: ${a.schritte.length} Schritte sind zu viele. Ein Auftrag hat höchstens ${S("schritte-anzahl").max} Schritte.`);
        const k6 = aktiv("kein-beurteilen-bewerten");
        a.schritte.forEach((s, jdx) => {
          const j = jdx + 1;
          const ortS = { ...ort, schritt: j, feld: "schritte" };
          const erstesWort = s.split(/\s+/u).filter(Boolean)[0] || "";
          if (k6 && KEIN_OPERATOR.has(erstesWort.toLowerCase())) melde("kein-beurteilen-bewerten", ortS, `${wo}, Schritt ${j}: «${erstesWort}» ist kein erlaubtes Verb. Schreibe zum Beispiel ${ERSATZ_K6}.`);
          else if (aktiv("operator-erstes-wort") && !OPERATOREN.has(erstesWort.toLowerCase())) melde("operator-erstes-wort", ortS, `${wo}, Schritt ${j}: Der Schritt beginnt mit «${erstesWort}». Beginne mit einem Verb aus der Liste in der Grundform, zum Beispiel ${BEISPIELE}.`);
          const nachUnd = [...s.matchAll(UND_SIE)].map((x) => [x[1], x.index + 4]);
          const zweit = nachUnd.map((x) => x[0]).filter((w) => OPERATOREN.has(w.toLowerCase()) && !(k6 && KEIN_OPERATOR.has(w.toLowerCase())));
          if (aktiv("operator-zweiter") && zweit.length) melde("operator-zweiter", ortS, `${wo}, Schritt ${j}: Ein zweites Verb, «${zweit[0]}», steht im selben Schritt. Mache einen eigenen Schritt daraus.`);
          if (k6) {
            for (const w of k6Treffer(s, true)) melde("kein-beurteilen-bewerten", ortS, `${wo}, Schritt ${j}: «${w}» ist kein erlaubtes Verb. Schreibe zum Beispiel ${ERSATZ_K6}.`);
          }
          if (aktiv("operator-zweiter-satz")) {
            for (const w of o2Treffer(s, new Set(nachUnd.map((x) => x[1])))) melde("operator-zweiter-satz", ortS, `${wo}, Schritt ${j}: Ein zweites Verb, «${w}», steht in einem neuen Satz. Mache einen eigenen Schritt daraus.`);
          }
        });
        const schneller = aktiv("schneller-sicherung-optional") && a.phase === "Sicherung" ? (typeof a.schneller === "string" ? a.schneller : "") : a.schneller;
        if (k6 && typeof schneller === "string") {
          for (const w of k6Treffer(schneller, false)) melde("kein-beurteilen-bewerten", { ...ort, feld: "schneller" }, `${wo}, Schneller fertig: «${w}» ist kein erlaubtes Verb. Schreibe zum Beispiel ${ERSATZ_K6}.`);
        }
        if (aktiv("satz-max-woerter")) {
          const max = S("satz-max-woerter").max_woerter;
          const texte = [...a.schritte, ...a.fertig, schneller, a.hilfe];
          for (const x of texte) {
            for (const s of saetze(x)) {
              if (woerter(s) > max) melde("satz-max-woerter", ort, `${wo}: Dieser Satz hat ${woerter(s)} Wörter: «${kurz(s, 50)}…». Kürze ihn auf höchstens ${max} Wörter.`);
            }
          }
        }
        if (aktiv("fertig-anzahl")) {
          const F = S("fertig-anzahl");
          if (!(a.fertig.length >= F.min && a.fertig.length <= F.max)) melde("fertig-anzahl", { ...ort, feld: "fertig" }, `${wo}: ${a.fertig.length} Punkte bei «Fertig, wenn». Es sollen mindestens ${F.min} und höchstens ${F.max} sein.`);
        }
        if (aktiv("nutzt-ausgefuellt") && i >= S("nutzt-ausgefuellt").ab_auftrag && !gefuellt(a.nutzt)) melde("nutzt-ausgefuellt", { ...ort, feld: "nutzt" }, `${wo}: Das Feld «Nutzt» ist leer. Schreibe hinein, was der Auftrag aus früheren Aufträgen braucht.`);
        if (aktiv("sicherung-zitiert-frage") && a.phase === "Sicherung" && !fragenHier.some((f) => a.schritte.join(" ").includes(f))) {
          if (fallNr === null) melde("sicherung-zitiert-frage", { ...ort, feld: "schritte" }, `${wo}: Die Sicherung nennt keine Frage des Ankerfalls. Schreibe eine der Fragen wörtlich hinein.`);
          else melde("sicherung-zitiert-frage", { ...ort, feld: "schritte" }, `${wo}: Die Sicherung nennt keine Frage von Fall ${fallNr + 1}. Schreibe eine der Fragen wörtlich hinein.`);
        }
        if (aktiv("quelle-format")) {
          const Q = S("quelle-format");
          const muster = new RegExp(Q.muster, "u");
          const quelle = typeof a.quelle === "string" ? a.quelle : "";
          const quelleOk = quelle !== "" && quelle.split(Q.trenner).every((p) => muster.test(p));
          if (!quelleOk) melde("quelle-format", { ...ort, feld: "quelle" }, `${wo}: ${quelle === "" ? "Die Quelle fehlt." : `Die Quelle «${quelle}» hat nicht die richtige Form.`} Erlaubt ist «neu» oder zum Beispiel «A-GB123-45».`);
        }
        if (aktiv("verweise-nur-zurueck")) {
          for (const feld of ["nutzt", "hilfsmittel"]) {
            const ortN = { ...ort, feld };
            const text = typeof a[feld] === "string" ? a[feld] : "";
            const gemeldet = new Set();
            const strikt = new Map();
            for (const m of text.matchAll(VERWEIS)) {
              strikt.set(m.index, m[2].match(/[0-9]+/gu).length);
              const [teilS, teilZ] = m[1] === undefined ? [String(n), n] : zahl(m[1]);
              for (const x of m[2].match(/[0-9]+/gu)) {
                const [nummerS, nummer] = zahl(x);
                let schluessel;
                let satz;
                if (teilZ === null || !anzahl.has(teilZ)) {
                  schluessel = teilS + ":";
                  satz = `${wo}: Im Feld «${FELDNAME(feld)}» steht ein Verweis auf Teil ${teilS}. Diesen Teil gibt es nicht.`;
                } else if (teilZ > n) {
                  schluessel = teilS + ":";
                  satz = `${wo}: Im Feld «${FELDNAME(feld)}» steht ein Verweis auf Teil ${teilS}. Er kommt erst nach Teil ${n}. Verweise nur auf frühere Teile.`;
                } else if (nummer === null || !(nummer >= 1 && nummer <= anzahl.get(teilZ))) {
                  schluessel = teilS + ":" + nummerS;
                  satz = `${wo}: Im Feld «${FELDNAME(feld)}» steht ein Verweis auf Auftrag ${nummerS}. Diesen Auftrag gibt es in Teil ${teilS} nicht.`;
                } else if (teilZ === n && nummer >= i) {
                  schluessel = teilS + ":" + nummerS;
                  satz = `${wo}: Im Feld «${FELDNAME(feld)}» steht ein Verweis auf Auftrag ${nummerS}. Er steht in Teil ${teilS} nicht vor diesem Auftrag. Verweise nur auf frühere Aufträge.`;
                } else {
                  continue;
                }
                if (gemeldet.has(schluessel)) continue;
                gemeldet.add(schluessel);
                melde("verweise-nur-zurueck", ortN, satz);
              }
            }
            for (const m of text.matchAll(VERWEIS_ALLE)) {
              const [teilS, teilZ] = m[1] === undefined ? [String(n), n] : zahl(m[1]);
              for (const [, trenner, x] of [...m[2].matchAll(VERWEIS_ZAHLEN)].slice(strikt.get(m.index) || 0)) {
                const [nummerS, nummer] = zahl(x);
                const grossNachWort = teilZ !== null && anzahl.has(teilZ) && (nummer === null || nummer > anzahl.get(teilZ)) && ["und", "bis", "sowie"].includes((trenner || "").trim());
                if ((teilZ !== null && anzahl.has(teilZ) && nummer !== null && nummer >= 1 && nummer <= anzahl.get(teilZ)) || grossNachWort) {
                  const h = `${wo}: Im Feld «${FELDNAME(feld)}» steht ${nummerS} hinter einem Verweis auf Teil ${teilS}. Das Werkzeug liest die Zahl als Menge und prüft sie nicht als Auftrag.`;
                  if (!hinweise.some((x) => x.text === h)) hinweise.push({ regel: "verweise-nur-zurueck", stufe: "hinweis", ort: ortN, text: h });
                }
              }
            }
          }
        }
      });
      // Time budget: the active T rule supplies the minutes per change of Sozialform; without any T rule, zeitbudget-teil's value (report only)
      const tL = aktiv("zeitbudget-teil-lernzeit");
      const t80 = aktiv("zeitbudget-teil");
      summe += (tL ? TL.minuten_je_wechsel : T80.minuten_je_wechsel || 0) * wechsel;
      if (tL) {
        const lernzeit = minuten - organisation - pause;
        const grenze = lernzeit - Math.floor((lernzeit + TL.reserve_rundung) / TL.reserve_teiler);
        if (summe > grenze) melde("zeitbudget-teil-lernzeit", { teil: n }, `Teil ${n}: ${summe} Minuten sind verplant, möglich sind höchstens ${grenze.toFixed(0)} Minuten.`);
      }
      if (t80) {
        const grenze = T80.anteil * minuten;
        if (summe > grenze) melde("zeitbudget-teil", { teil: n }, `Teil ${n}: ${summe} Minuten sind verplant, möglich sind höchstens ${grenze.toFixed(0)} Minuten.`);
      }
      if (aktiv("auftragsdichte")) {
        const E = S("auftragsdichte");
        const grenzeE = Math.floor(E.auftraege * minuten / E.je_minuten);
        if (t.auftraege.length > grenzeE) melde("auftragsdichte", { teil: n }, `Teil ${n}: ${t.auftraege.length} Aufträge sind zu viele. Bei ${minuten} Minuten sind höchstens ${grenzeE} Aufträge möglich.`);
      }
      const ks = t.auftraege.map((a) => lernzielK(a.ziel));
      if (aktiv("k-reihenfolge")) {
        t.auftraege.forEach((a, idx) => {
          const i = idx + 1;
          if (i > 1 && ks[i - 1] !== null && ks[i - 2] !== null && ks[i - 1] < ks[i - 2] && a.phase !== "Sicherung") {
            melde("k-reihenfolge", { teil: n, auftrag: i }, `Teil ${n}, Auftrag ${i}: Die Stufe fällt von K${ks[i - 2]} auf K${ks[i - 1]}. Sie soll nicht sinken, ausser vor der Sicherung.`);
          }
        });
      }
      const kZiel = aktiv("k-lernziel-teil");
      const kSich = aktiv("k-sicherung-teil");
      if (kZiel || kSich) {
        const sicherungen = t.auftraege.filter((a) => a.phase === "Sicherung");
        for (const i of Array.isArray(t.ziele) ? t.ziele : []) {
          const k = lernzielK(i);
          if (k === null) continue;
          if (kZiel && !t.auftraege.filter((a) => a.ziel === i).some((a) => a.schritte.some((s) => kStufe(s) >= k))) melde("k-lernziel-teil", { teil: n, lernziel: i + 1 }, `Teil ${n}: Zu Lernziel ${i + 1} (K${k}) gibt es keinen Auftrag mit einem Verb dieser Stufe oder höher.`);
          if (kSich && sicherungen.length > 0 && !sicherungen.some((a) => a.schritte.some((s) => kStufe(s) >= k))) melde("k-sicherung-teil", { teil: n, lernziel: i + 1 }, `Teil ${n}: Die Sicherung nimmt Lernziel ${i + 1} (K${k}) nicht auf. Nimm ein Verb dieser Stufe oder höher.`);
        }
      }
      zeit.push({ teil: n, verplant: summe, minuten, wechsel });
    }
    if (aktiv("ankerfrage-in-sicherung")) {
      if (faelle !== null) {
        d.teile.forEach((t, ti) => {
          if (!teilFall.has(ti)) return;
          const sichTeil = t.auftraege.filter((a) => a.phase === "Sicherung").map((a) => a.schritte.join(" ")).join(" ");
          for (const f of faelle[teilFall.get(ti)].fragen) {
            if (!sichTeil.includes(f)) melde("ankerfrage-in-sicherung", { teil: t.nr }, `Teil ${t.nr}: Die Frage «${kurz(f, 40)}…» steht nicht in der Sicherung des Teils.`);
          }
        });
      } else {
        const sich = d.teile.flatMap((t) => t.auftraege).filter((a) => a.phase === "Sicherung").map((a) => a.schritte.join(" ")).join(" ");
        for (const f of fragen) {
          if (!sich.includes(f)) melde("ankerfrage-in-sicherung", { feld: "ankerfall.fragen" }, `Die Frage «${kurz(f, 40)}…» des Ankerfalls steht in keiner Sicherung.`);
        }
      }
    }
    if (aktiv("lernziel-abgedeckt")) {
      for (let k = 0; k < d.lernziele.length; k++) {
        if (!benutzt.has(k)) melde("lernziel-abgedeckt", { lernziel: k + 1 }, `Lernziel ${k + 1} kommt in keinem Auftrag vor.`);
      }
    }
    const glossar = Array.isArray(d.glossar) ? d.glossar : [];
    if (aktiv("glossar-anzahl")) {
      const min = S("glossar-anzahl").min;
      if (glossar.length < min) melde("glossar-anzahl", { feld: "glossar" }, `Glossar: Es hat ${glossar.length} Einträge. Es braucht mindestens ${min}.`);
    }
    if (aktiv("glossar-definition")) {
      glossar.forEach((g, idx) => {
        const begriff = Array.isArray(g) && g.length > 0 && typeof g[0] === "string" ? g[0] : "";
        const definition = Array.isArray(g) && g.length > 1 && typeof g[1] === "string" ? g[1] : "";
        if (definition.trim() === "") melde("glossar-definition", { feld: "glossar", eintrag: idx + 1 }, `Glossar, Eintrag ${idx + 1} «${begriff}»: Die Erklärung fehlt.`);
      });
    }
    return { gruen: rot.length === 0, befunde: rot, zeit, hinweise };
  }

  // Version of the dossier for the field fr («Kind» or «MmB»). Verbatim from the template (L407-434).
  function fassung(d, fr) {
    if (fr !== "Kind" && fr !== "MmB") return null;
    const istObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
    const ak = istObj(d.ankerfall) ? d.ankerfall : {};
    const av = istObj(ak.varianten) ? ak.varianten : {};
    const hatAk = istObj(av[fr]);
    const hatAuftrag = (Array.isArray(d.teile) ? d.teile : []).some((t) => (Array.isArray(t.auftraege) ? t.auftraege : []).some((a) => istObj(a.varianten) && Object.prototype.hasOwnProperty.call(a.varianten, fr)));
    if (!hatAk && !hatAuftrag) return null;
    const f = JSON.parse(JSON.stringify(d));
    f.fachrichtung = fr;
    if (hatAk) f.ankerfall = JSON.parse(JSON.stringify(av[fr]));
    else if (istObj(f.ankerfall)) delete f.ankerfall.varianten;
    if (hatAk && !(istObj(f.ankerfall) && f.ankerfall.faelle !== undefined && f.ankerfall.faelle !== null)) {
      for (const t of Array.isArray(f.teile) ? f.teile : []) if (istObj(t)) delete t.fall;
    }
    for (const t of Array.isArray(f.teile) ? f.teile : []) {
      for (const a of Array.isArray(t.auftraege) ? t.auftraege : []) {
        const v = a.varianten;
        delete a.varianten;
        if (istObj(v) && typeof v[fr] === "string") a.fassung_zusatz = v[fr];
      }
    }
    return f;
  }

  // One sentence per Teil: Einstieg «…» → Erarbeitung «…» (baut auf: …) → … → Sicherung «…» (greift auf: first question, cut to 60 characters).
  // Verbatim from the template (L437-454); no thresholds, not a rule.
  function abfolgeSatz(teil, ankerfall) {
    let fragen = ankerfall && Array.isArray(ankerfall.fragen) ? ankerfall.fragen : [];
    const faelle = ankerfall && Array.isArray(ankerfall.faelle) ? ankerfall.faelle : null;
    const fall = teil.fall;
    if (faelle && typeof fall === "number" && Number.isInteger(fall) && fall >= 0 && fall < faelle.length && faelle[fall] !== null && typeof faelle[fall] === "object" && !Array.isArray(faelle[fall]) && Array.isArray(faelle[fall].fragen)) {
      fragen = faelle[fall].fragen;
    }
    const erste = fragen.length && typeof fragen[0] === "string" ? Array.from(fragen[0]) : [];
    const frage = (erste.length > 60 ? erste.slice(0, 60).join("") + "…" : erste.join("")) || "—";
    const teile = teil.auftraege.map((a) => {
      let satz = `${a.phase} «${typeof a.titel === "string" ? a.titel : ""}»`;
      if (a.phase === "Erarbeitung") satz += ` (baut auf: ${(typeof a.nutzt === "string" ? a.nutzt.trim() : "") || "—"})`;
      else if (a.phase === "Sicherung") satz += ` (greift auf: ${frage})`;
      return satz;
    });
    return teile.join(" → ");
  }

  // Standard plus every version (port of pruefeMitFassungen, template L459-472).
  function pruefeMitFassungen(d, regeln) {
    const r = pruefeStandard(d, regeln);
    const befunde = [...r.befunde];
    const hinweise = [...r.hinweise];
    const regelF = regeln.regeln.find((x) => x.id === "fassungen-kind-mmb");
    const version = Number.isInteger(d.pruefregeln) ? d.pruefregeln : 0;
    const aktivF = regelF !== undefined && version >= regelF.ab_version && (regelF.bis_version === undefined || version <= regelF.bis_version);
    if (aktivF) {
      const texteStd = new Set(r.befunde.map((b) => b.text));
      const hinweiseStd = new Set(r.hinweise.map((h) => h.text));
      for (const fr of regelF.schwellen.fachrichtungen) {
        const f = fassung(d, fr);
        if (f === null) continue;
        const rf = pruefeStandard(f, regeln);
        for (const b of rf.befunde) if (!texteStd.has(b.text)) befunde.push({ ...b, ort: { ...b.ort, fassung: fr }, text: "[Fassung " + fr + "] " + b.text });
        for (const h of rf.hinweise) if (!hinweiseStd.has(h.text)) hinweise.push({ ...h, ort: { ...h.ort, fassung: fr }, text: "[Fassung " + fr + "] " + h.text });
      }
    }
    return { gruen: befunde.length === 0, befunde, zeit: r.zeit, hinweise };
  }

  // Entry point for the studio. Never throws. Order: rule table, form (formFehler), then the check with all versions.
  // Returns { gruen, befunde, hinweise, zeit, formfehler, regelfehler }.
  function pruefe(dossier, regeln) {
    const leer = (befunde, felder) => ({ gruen: false, befunde, hinweise: [], zeit: [], formfehler: null, regelfehler: [], ...felder });
    let regelfehler;
    try { regelfehler = regelnPruefen(regeln); } catch (e) { console.warn("LW Prüfregeln:", e); regelfehler = ["Die Regeltabelle lässt sich nicht lesen. Lade die Seite neu."]; }
    if (regelfehler.length) return leer(regelfehler.map((t) => ({ regel: "regeltabelle", stufe: "fehler", ort: null, text: t })), { regelfehler });
    let ff;
    try { ff = formFehler(dossier); } catch (e) { console.warn("LW Prüfregeln:", e); ff = "Der Inhalt lässt sich nicht lesen. Lade die Seite neu."; }
    if (ff !== null) return leer([{ regel: "form", stufe: "fehler", ort: null, text: ff }], { formfehler: ff });
    try {
      return { ...pruefeMitFassungen(dossier, regeln), formfehler: null, regelfehler: [] };
    } catch (e) {
      return leer([{ regel: "intern", stufe: "fehler", ort: null, text: "Die Prüfung ist abgebrochen. Lade die Seite neu und versuche es noch einmal." }], {});
    }
  }

  // Form check before the rule check. Verbatim from the template (L479-543).
  const istText = (x) => typeof x === "string";
  const istZahl = (x) => typeof x === "number" && Number.isFinite(x);
  const istTextListe = (x) => Array.isArray(x) && x.every(istText);
  const istObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const istFall = (f) => istObjekt(f) && istText(f.titel) && istText(f.person) && istTextListe(f.text) && istTextListe(f.fragen) && (f.kopf === undefined || f.kopf === null || istText(f.kopf));

  function formFehler(x) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return "Der Inhalt muss ein Objekt sein.";
    if (!istText(x.titel) || !x.titel.trim() || Array.from(x.titel).length > 200) return "«titel» fehlt oder ist zu lang.";
    if (!istZahl(x.minuten_pro_teil) || x.minuten_pro_teil <= 0) return "«minuten_pro_teil» muss eine Zahl über 0 sein.";
    if (!istZahl(x.lerncheck_zeit)) return "«lerncheck_zeit» muss eine Zahl sein.";
    if (!Array.isArray(x.lernziele)) return "«lernziele» muss eine Liste sein.";
    if (!x.ankerfall || typeof x.ankerfall !== "object" || !istTextListe(x.ankerfall.fragen)) return "«ankerfall.fragen» muss eine Liste von Texten sein.";
    if (x.pruefregeln !== undefined && x.pruefregeln !== 1 && x.pruefregeln !== 2 && x.pruefregeln !== 3 && x.pruefregeln !== 4) return "«pruefregeln» muss 1, 2, 3 oder 4 sein.";
    for (const feld of ["organisation_minuten", "pause_minuten"]) {
      if (x[feld] !== undefined && !(Number.isSafeInteger(x[feld]) && x[feld] >= 0)) return `«${feld}» muss eine ganze Zahl ab 0 sein.`;
    }
    if (x.ankerfall.status !== undefined && x.ankerfall.status !== null && !istText(x.ankerfall.status)) return "«ankerfall.status» muss Text sein.";
    if (x.ankerfall.faelle !== undefined && x.ankerfall.faelle !== null && (!Array.isArray(x.ankerfall.faelle) || !x.ankerfall.faelle.every(istFall))) return "«ankerfall.faelle» muss eine Liste von Fällen sein (titel und person Text, text und fragen Listen von Texten, kopf Text).";
    if (x.ankerfall.varianten !== undefined) {
      const v = x.ankerfall.varianten;
      if (!istObjekt(v)) return "«ankerfall.varianten» muss ein Objekt sein.";
      for (const fr of Object.keys(v)) {
        if (fr !== "Kind" && fr !== "MmB") return `«ankerfall.varianten» kennt nur «Kind» und «MmB», nicht «${fr}».`;
        const a = v[fr];
        if (!istObjekt(a) || !istTextListe(a.fragen)) return `«ankerfall.varianten.${fr}» braucht «fragen» als Liste von Texten.`;
        if ((a.titel !== undefined && !istText(a.titel)) || (a.person !== undefined && !istText(a.person)) || (a.text !== undefined && !istTextListe(a.text))) return `«ankerfall.varianten.${fr}»: «titel» und «person» müssen Text sein, «text» eine Liste von Texten.`;
        if (a.faelle !== undefined && a.faelle !== null && (!Array.isArray(a.faelle) || !a.faelle.every(istFall))) return `«ankerfall.varianten.${fr}.faelle» muss eine Liste von Fällen sein.`;
      }
    }
    if (!Array.isArray(x.teile) || x.teile.length < 1 || x.teile.length > 12) return "«teile» muss 1 bis 12 Teile enthalten.";
    for (const t of x.teile) {
      if (!t || typeof t !== "object" || !istZahl(t.nr)) return "Jeder Teil braucht eine Nummer «nr».";
      if (t.fall !== undefined && t.fall !== null && !istZahl(t.fall)) return `Teil ${t.nr}: «fall» muss eine Zahl sein.`;
      if (!Array.isArray(t.auftraege) || t.auftraege.length < 1 || t.auftraege.length > 30) return `Teil ${t.nr}: «auftraege» muss 1 bis 30 Aufträge enthalten.`;
      for (const a of t.auftraege) {
        const wo = `Teil ${t.nr}`;
        if (!a || typeof a !== "object") return `${wo}: ein Auftrag ist kein Objekt.`;
        if (!istText(a.phase)) return `${wo}: «phase» fehlt.`;
        if (!istZahl(a.ziel)) return `${wo}: «ziel» muss eine Zahl sein.`;
        if (!istZahl(a.zeit)) return `${wo}: «zeit» muss eine Zahl sein.`;
        if (!istTextListe(a.sozialform)) return `${wo}: «sozialform» muss eine Liste von Texten sein.`;
        if (!istTextListe(a.schritte) || a.schritte.some((s) => !s.trim())) return `${wo}: «schritte» muss eine Liste nicht leerer Texte sein.`;
        if (!istTextListe(a.fertig)) return `${wo}: «fertig» muss eine Liste von Texten sein.`;
        const schnellerFrei = Number.isInteger(x.pruefregeln) && x.pruefregeln >= 3 && a.phase === "Sicherung" && (a.schneller === undefined || a.schneller === null);
        if ((!istText(a.schneller) && !schnellerFrei) || !istText(a.hilfe)) return `${wo}: «schneller» und «hilfe» müssen Text sein.`;
        if (a.nutzt !== undefined && a.nutzt !== null && !istText(a.nutzt)) return `${wo}: «nutzt» muss Text sein.`;
        for (const f of ["k", "k_slp"]) if (a[f] !== undefined && a[f] !== null && !(a[f] === "" || /^K[1-5]$/.test(a[f]))) return `${wo}: «${f}» muss K1 bis K5 oder leer sein.`;
        if (a.quelle !== undefined && a.quelle !== null && !istText(a.quelle)) return `${wo}: «quelle» muss Text sein.`;
        if (a.qr !== undefined && typeof a.qr !== "boolean") return `${wo}: «qr» muss wahr oder falsch sein.`;
        if (a.loesung !== undefined && !istTextListe(a.loesung)) return `${wo}: «loesung» muss eine Liste von Texten sein.`;
        if (a.varianten !== undefined && (!istObjekt(a.varianten) || Object.keys(a.varianten).some((fr) => !istText(a.varianten[fr])))) return `${wo}: «varianten» muss ein Objekt mit Texten sein.`;
        if (a.zusatzfall !== undefined && a.zusatzfall !== null && !istText(a.zusatzfall)) return `${wo}: «zusatzfall» muss Text sein.`;
        if (a.herkunft !== undefined && a.herkunft !== null && !istText(a.herkunft)) return `${wo}: «herkunft» muss Text sein.`;
        if (a.vorschlag !== undefined && a.vorschlag !== null && !istTextListe(a.vorschlag)) return `${wo}: «vorschlag» muss eine Liste von Texten sein.`;
      }
    }
    return null;
  }

  /* ==== Zählung der Seiten (ableiten.js: nummern, einheiten; mehr braucht die Prüfung nicht) ==== */
  var KUERZEL = { auftrag: 'A', wissen: 'W', loesung: 'L' };
  var ZAEHLUNGEN = new Set(['auftrag', 'wissen', 'loesung']);
  function nummerText(einheit, form) {
    if (form === undefined) form = 'kuerzel';
    if (!einheit || !Number.isInteger(einheit.nummer)) return '?';
    if (form === 'ordnung') return einheit.nummer + '.';
    if (form === 'zahl') return String(einheit.nummer);
    return (KUERZEL[einheit.zaehlung] || '') + einheit.nummer;
  }
  function seitenbereich(verweis, nummern) {
    var v = verweis && verweis.seite, von = nummern[v] === undefined ? null : nummern[v];
    var bis = !verweis || verweis.bis === undefined ? von : (nummern[verweis.bis] === undefined ? null : nummern[verweis.bis]);
    return { von: von, bis: bis };
  }
  function verweisText(verweis, nummern) {
    var b = seitenbereich(verweis, nummern);
    if (b.von === null || b.bis === null) return '?';
    return b.von === b.bis ? String(b.von) : b.von + '–' + b.bis;
  }
  function berechneEinheiten(seiten) {
    var einheiten = {}, zaehler = { wissen: 0, loesung: 0 }, auftragJeZone = new Map(), letzte = { wissen: null, loesung: null }, letzterAuftragJeZone = new Map();
    seiten.forEach(function (seite) {
      var z = seite.zaehlt;
      if (!ZAEHLUNGEN.has(z)) return;
      var zone = seite.zone === undefined || seite.zone === null ? null : seite.zone;
      var vorige = z === 'auftrag' ? letzterAuftragJeZone.get(zone) : letzte[z], einheit;
      if (seite.fortsetzung === true && vorige) einheit = Object.assign({}, vorige);
      else if (z === 'auftrag') {
        var n = (auftragJeZone.get(zone) || 0) + 1;
        auftragJeZone.set(zone, n);
        einheit = { zaehlung: z, nummer: n, zone: zone };
      } else { zaehler[z] += 1; einheit = { zaehlung: z, nummer: zaehler[z] }; }
      einheiten[seite.id] = einheit;
      if (z === 'auftrag') letzterAuftragJeZone.set(zone, einheit); else letzte[z] = einheit;
    });
    seiten.forEach(function (seite) {   // Zusammenfassungen: die Einheit der Seite, auf die sie zeigen
      if (ZAEHLUNGEN.has(seite.zaehlt) || seite.zu === undefined || seite.zu === null) return;
      if (einheiten[seite.zu]) einheiten[seite.id] = Object.assign({}, einheiten[seite.zu]);
    });
    return einheiten;
  }
  function ableite(doc) {
    var seiten = doc.seiten || [], nummern = {};
    seiten.forEach(function (s, i) { nummern[s.id] = i + 1; });
    return { nummern: nummern, einheiten: berechneEinheiten(seiten) };
  }

  /* ==== Studio-Dokument aus dem LW-Dokument (Gegenstück zu LW.lernpfad.zuStudio) ==== */
  var NICHT_AM_BAUSTEIN = { typ: 1 };
  function baustein(b) { var o = {}; Object.keys(b).forEach(function (k) { if (!NICHT_AM_BAUSTEIN[k]) o[k] = b[k]; }); return o; }
  function studioDoc(doc) {
    var lp = doc.lernpfad || {}, st = Object.assign({}, lp.studio || {});
    st.seiten = (doc.seiten || []).map(function (s) {
      var o = Object.assign({}, s.lp || {}), bs = [];
      if (o.id === undefined) o.id = s.id;
      (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b && b.typ === 'lp') bs.push(baustein(b)); }); });
      o.bausteine = bs;
      return o;
    });
    return st;
  }

  /* ==== Abbildung Studio-Dokument -> Eingabe des Motors (abbildung.js) ==== */
  var NEUTRAL_ZIEL = -1;
  var STILL_IMMER = [
    { regel: 'faelle-erst-ab-version', grund: 'Das Format kennt keine Fälle des Ankerfalls (ankerfall.faelle, teil.fall).' },
    { regel: 'faelle-struktur', grund: 'Das Format kennt keine Fälle des Ankerfalls (ankerfall.faelle, teil.fall).' },
    { regel: 'sozialform', grund: 'props.sozialform ist freier Text (VERTRAG 3.2); die Regel prüft Kürzel (Einzel, Tandem, Gruppe, Plenum). Eine Zerlegung in Kürzel ist nicht festgelegt.' },
    { regel: 'nutzt-ausgefuellt', grund: 'Das Format hat kein Feld «nutzt».' },
    { regel: 'sicherung-zitiert-frage', grund: 'Das Format hat keine Fragen des Ankerfalls (ankerfall.fragen).' },
    { regel: 'ankerfrage-in-sicherung', grund: 'Das Format hat keine Fragen des Ankerfalls (ankerfall.fragen).' },
    { regel: 'quelle-format', grund: 'Das Format hat kein Feld «quelle» am Auftrag.' },
    { regel: 'verweise-nur-zurueck', grund: 'Kein Feld «nutzt»; «Auftrag n» im Text zählt im Dossier je Zone ohne Einstieg und Sicherung, die Regel zählt jeden Auftrag des Teils.' },
    { regel: 'zeitbudget-teil', grund: 'Das Format hat keine Minuten je Teil (minuten_pro_teil) und keine Zeit für den Lerncheck.' },
    { regel: 'zeitbudget-teil-lernzeit', grund: 'Das Format hat keine Minuten je Teil (minuten_pro_teil) und keine Zeit für den Lerncheck.' },
    { regel: 'auftragsdichte', grund: 'Das Format hat keine Minuten je Teil (minuten_pro_teil).' }
  ];
  var GLOSSAR_STILL = [
    { regel: 'glossar-anzahl', grund: 'Das Dokument hat keine Seite mit Vorlage «glossar» und einer Tabelle mit zwei Spalten.' },
    { regel: 'glossar-definition', grund: 'Das Dokument hat keine Seite mit Vorlage «glossar» und einer Tabelle mit zwei Spalten.' }
  ];
  function istObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function klarText(wert, seiteId, abg) {
    if (typeof wert === 'string') return wert;
    if (!istObj(wert) || !Array.isArray(wert.absaetze)) return '';
    var einheiten = abg.einheiten || {}, nummern = abg.nummern || {};
    return wert.absaetze.map(function (a) {
      return (Array.isArray(a && a.laeufe) ? a.laeufe : []).map(function (l) {
        if (!istObj(l)) return '';
        if (typeof l.text === 'string') return l.text;
        if (istObj(l.nummer)) return nummerText(einheiten[l.nummer.seite !== undefined && l.nummer.seite !== null ? l.nummer.seite : seiteId], l.nummer.form);
        if (istObj(l.verweis)) return verweisText(l.verweis, nummern);
        return '';
      }).join('');
    }).join(' ');
  }
  function ersterBaustein(seite, art) { return (seite.bausteine || []).find(function (b) { return b && b.art === art; }) || null; }
  function minutenAus(text) { var m = /^\s*(\d+)\s*Min\.?\s*$/u.exec(text || ''); return m ? Number(m[1]) : null; }
  function phaseVon(seite) {
    if (seite.vorlage === 'ergebnissicherung') return 'Sicherung';
    if (seite.vorlage === 'auftrag') return seite.zaehlt === 'auftrag' ? 'Erarbeitung' : 'Einstieg';
    return null;
  }
  function lernzieleAus(doc) {
    var bars = new Map(), luecken = [], lernziele;
    (doc.seiten || []).forEach(function (seite) {
      (seite.bausteine || []).forEach(function (b) {
        if (!b || b.art !== 'lzbar' || !istObj(b.props) || !Number.isInteger(b.props.nummer) || b.props.nummer < 1) return;
        var n = b.props.nummer;
        if (!bars.has(n)) bars.set(n, { nummer: n, seite: seite.id, baustein: b.id, ks: new Set(), gedaempft: b.props.gedaempft === true });
        bars.get(n).ks.add(Number.isInteger(b.props.k) ? b.props.k : null);
      });
    });
    if (Array.isArray(doc.lz) && doc.lz.length) {
      lernziele = doc.lz.map(function (l) { return { k: istObj(l) && Number.isInteger(l.k_slp) && l.k_slp >= 1 && l.k_slp <= 5 ? 'K' + l.k_slp : null }; });
      return { lernziele: lernziele, bars: bars, quelle: 'lz', luecken: luecken };
    }
    var max = Math.max.apply(null, [0].concat(Array.from(bars.keys())));
    lernziele = [];
    for (var n2 = 1; n2 <= max; n2++) {
      var b2 = bars.get(n2), ks = b2 ? Array.from(b2.ks) : [];
      var k = ks.length === 1 && Number.isInteger(ks[0]) && ks[0] >= 1 && ks[0] <= 5 ? 'K' + ks[0] : null;
      if (b2 && ks.length > 1) luecken.push({ seite: b2.seite, was: 'Lernziel ' + n2 + ': verschiedene K-Stufen in den Lernzielbalken' });
      lernziele.push({ k: k });
    }
    return { lernziele: lernziele, bars: bars, quelle: 'lzbar', luecken: luecken };
  }
  function glossarAus(doc, abg) {
    var gefunden = false, eintraege = [], ort = null;
    (doc.seiten || []).forEach(function (seite) {
      if (seite.vorlage !== 'glossar') return;
      (seite.bausteine || []).forEach(function (b) {
        if (!b || b.art !== 'table' || !istObj(b.props) || !Array.isArray(b.props.zeilen)) return;
        var spalten = Array.isArray(b.props.spalten) ? b.props.spalten.length : 0;
        if (spalten !== 2) return;
        gefunden = true;
        if (!ort) ort = { seite: seite.id, baustein: b.id };
        var kopf = Number.isInteger(b.props.kopfzeilen) ? b.props.kopfzeilen : 0;
        b.props.zeilen.slice(kopf).forEach(function (z) {
          var zellen = istObj(z) && Array.isArray(z.zellen) ? z.zellen : [];
          var t = function (i) { return istObj(zellen[i]) ? klarText(zellen[i].text, seite.id, abg) : ''; };
          eintraege.push([t(0), t(1)]);
        });
      });
    });
    return { gefunden: gefunden, eintraege: eintraege, ort: ort };
  }
  function bildeEingabe(doc, abgeleitet) {
    var abg = abgeleitet || ableite(doc), seiten = Array.isArray(doc && doc.seiten) ? doc.seiten : [];
    var luecken = [], ortStill = new Set(), still = STILL_IMMER.slice();
    var lz = lernzieleAus(doc);
    luecken.push.apply(luecken, lz.luecken);
    var teile = [], teilVonZone = new Map();
    seiten.forEach(function (seite) {
      var phase = phaseVon(seite);
      if (!phase) return;
      var zone = seite.zone === undefined ? null : seite.zone;
      if (!teilVonZone.has(zone)) { var t = { nr: teile.length + 1, zone: zone, auftraege: [], seiten: [] }; teilVonZone.set(zone, t); teile.push(t); }
      teilVonZone.get(zone).auftraege.push({ seite: seite, phase: phase });
    });
    seiten.forEach(function (seite) {
      var t = teilVonZone.get(seite.zone === undefined ? null : seite.zone);
      if (t && !phaseVon(seite)) t.seiten.push(seite);
    });
    var orte = { teile: [], lernziele: lz.bars, glossar: null, lernzielQuelle: lz.quelle }, zeitbilanz = [];
    var zonenTitel = new Map((Array.isArray(doc && doc.zonen) ? doc.zonen : []).map(function (z) { return [z.id, z.titel]; }));
    var eingabeTeile = teile.slice(0, 12).map(function (t) {
      var ortTeil = { nr: t.nr, zone: t.zone, auftraege: [], ziele: new Map() }, summe = 0, ohneZeit = [];
      orte.teile.push(ortTeil);
      var auftraege = t.auftraege.slice(0, 30).map(function (sp, idx) {
        var seite = sp.seite, phase = sp.phase, i = idx + 1;
        var meta = ersterBaustein(seite, 'meta'), steps = ersterBaustein(seite, 'steps'), end = ersterBaustein(seite, 'end'), bar = ersterBaustein(seite, 'lzbar');
        var einheit = abg.einheiten && abg.einheiten[seite.id];
        var name = phase === 'Erarbeitung' && einheit ? 'Auftrag ' + nummerText(einheit, 'zahl') : (typeof seite.label === 'string' && seite.label.trim() ? seite.label.trim() : phase);
        ortTeil.auftraege.push({ seite: seite.id, phase: phase, name: name, steps: steps && steps.id, end: end && end.id, meta: meta && meta.id, lzbar: bar && bar.id });
        var P = function (b) { return b && istObj(b.props) ? b.props : {}; };
        var zeit = minutenAus(klarText(P(meta).zeit, seite.id, abg));
        if (zeit === null) {
          ortStill.add(t.nr + '|' + i + '|zeit');
          luecken.push({ seite: seite.id, was: meta ? 'Zeit nicht in der Form «n Min.»' : 'keine Metaleiste (Zeit)' });
          ohneZeit.push(seite.id);
          zeit = 0;
        }
        summe += zeit;
        var schritte = (Array.isArray(P(steps).schritte) ? P(steps).schritte : []).map(function (s) { return klarText(s, seite.id, abg); }).filter(function (s) { return s.trim() !== ''; });
        if (!steps) luecken.push({ seite: seite.id, was: 'kein Baustein «Schritte»' });
        var fertig = (Array.isArray(P(end).fertig) ? P(end).fertig : []).map(function (f) { return klarText(istObj(f) && 'text' in f && !('absaetze' in f) ? f.text : f, seite.id, abg); });
        if (!end) luecken.push({ seite: seite.id, was: 'kein Baustein «Fertig, wenn» (end)' });
        var hilfe = P(end).hilfe !== undefined && P(end).hilfe !== null ? klarText(P(end).hilfe, seite.id, abg) : '';
        var schneller = P(end).schneller !== undefined && P(end).schneller !== null ? klarText(P(end).schneller, seite.id, abg) : '';
        var ziel = NEUTRAL_ZIEL;
        if (bar && Number.isInteger(P(bar).nummer) && P(bar).nummer >= 1) ziel = P(bar).nummer - 1;
        else { ortStill.add(t.nr + '|' + i + '|ziel'); luecken.push({ seite: seite.id, was: 'kein Lernzielbalken (Lernziel des Auftrags)' }); }
        return { phase: phase, ziel: ziel, zeit: zeit, sozialform: [], schritte: schritte, fertig: fertig, hilfe: hilfe, schneller: schneller };
      });
      var ziele = [];
      t.seiten.forEach(function (s) {
        (s.bausteine || []).forEach(function (b) {
          if (b && b.art === 'lzbar' && istObj(b.props) && Number.isInteger(b.props.nummer) && b.props.nummer >= 1) {
            var z = b.props.nummer - 1;
            if (ziele.indexOf(z) < 0) { ziele.push(z); ortTeil.ziele.set(z, { seite: s.id, baustein: b.id }); }
          }
        });
      });
      var zt = zonenTitel.get(t.zone);
      zeitbilanz.push({ teil: t.nr, zone: t.zone, titel: zt === undefined ? null : zt, minuten: summe, ohneZeit: ohneZeit });
      return { nr: t.nr, ziele: ziele, auftraege: auftraege };
    });
    if (teile.length > 12) luecken.push({ seite: null, was: teile.length + ' Teile; der Regelmotor prüft höchstens 12' });
    var glossar = glossarAus(doc, abg);
    orte.glossar = glossar.ort;
    if (!glossar.gefunden) still.push.apply(still, GLOSSAR_STILL);
    if (!eingabeTeile.length) return { eingabe: null, still: still, ortStill: ortStill, orte: orte, luecken: luecken, zeitbilanz: zeitbilanz };
    var meta2 = istObj(doc.meta) ? doc.meta : {};
    var titel = typeof meta2.titel === 'string' && meta2.titel.trim() ? Array.from(meta2.titel).slice(0, 200).join('') : 'ohne Titel';
    var eingabe = { titel: titel, minuten_pro_teil: 1, lerncheck_zeit: 0, lernziele: lz.lernziele, ankerfall: { fragen: [] }, teile: eingabeTeile, glossar: glossar.eintraege };
    var version = istObj(doc.regeln) ? doc.regeln.version : undefined;
    if ([1, 2, 3, 4].indexOf(version) >= 0) eingabe.pruefregeln = version;
    else if (version !== undefined && version !== 0) luecken.push({ seite: null, was: 'Regelversion ' + JSON.stringify(version) + ' kennt der Regelmotor nicht; geprüft wird mit Version 0' });
    return { eingabe: eingabe, still: still, ortStill: ortStill, orte: orte, luecken: luecken, zeitbilanz: zeitbilanz };
  }

  /* ==== Befunde des Motors an Stelle im Dokument (befunde.js: befundeDesMotors, stelle, anzeigeText) ==== */
  var FELD_BAUSTEIN = { schritte: 'steps', fertig: 'end', hilfe: 'end', schneller: 'end', zeit: 'meta', sozialform: 'meta', hilfsmittel: 'meta', nutzt: 'meta', quelle: 'meta' };
  var ZUSATZ_OPERATOREN = ['befestigen', 'bilden', 'füllen', 'gehen', 'kreuzen'];   // E P79
  function textWerte(wert, aus) {
    if (istObj(wert) && Array.isArray(wert.absaetze)) { aus.push(wert); return; }
    if (Array.isArray(wert)) { wert.forEach(function (w) { textWerte(w, aus); }); return; }
    if (istObj(wert)) Object.keys(wert).forEach(function (k) { textWerte(wert[k], aus); });
  }
  function bausteinMitText(doc, seiteId, ids, ausschnitt, abg) {
    var seite = (doc.seiten || []).find(function (s) { return s.id === seiteId; });
    if (!seite || !ausschnitt) return null;
    for (var i = 0; i < ids.length; i++) {
      var b = ids[i] && seite.bausteine.find(function (x) { return x && x.id === ids[i]; });
      if (!b) continue;
      var ts = []; textWerte(b.props, ts);
      for (var j = 0; j < ts.length; j++) if (klarText(ts[j], seiteId, abg).includes(ausschnitt)) return b.id;
    }
    return null;
  }
  function stelle(b, abbildung, doc, abg) {
    var ort = istObj(b.ort) ? b.ort : {}, orte = abbildung.orte;
    if (Number.isFinite(ort.teil)) {
      var t = orte.teile.find(function (x) { return x.nr === ort.teil; });
      if (!t) return { seite: null, baustein: null };
      if (Number.isFinite(ort.auftrag)) {
        var a = t.auftraege[ort.auftrag - 1];
        if (!a) return { seite: null, baustein: null };
        if (ort.feld && FELD_BAUSTEIN[ort.feld]) return { seite: a.seite, baustein: a[FELD_BAUSTEIN[ort.feld]] || null };
        if (ort.feld === 'ziel') return { seite: a.seite, baustein: a.lzbar || null };
        var m = /«([^»]*?)…?»/u.exec(b.text);
        return { seite: a.seite, baustein: bausteinMitText(doc, a.seite, [a.steps, a.end], m ? m[1] : null, abg) };
      }
      if (Number.isFinite(ort.lernziel) && t.ziele.has(ort.lernziel - 1)) return t.ziele.get(ort.lernziel - 1);
      return { seite: t.auftraege[0] ? t.auftraege[0].seite : null, baustein: null };
    }
    if (Number.isFinite(ort.lernziel)) {
      var bar = orte.lernziele.get(ort.lernziel);
      return bar ? { seite: bar.seite, baustein: bar.baustein } : { seite: null, baustein: null };
    }
    if (ort.feld === 'glossar' && orte.glossar) return orte.glossar;
    return { seite: null, baustein: null };
  }
  function anzeigeText(text, ort, abbildung) {
    if (!istObj(ort) || !Number.isFinite(ort.teil) || !Number.isFinite(ort.auftrag)) return text;
    var t = abbildung.orte.teile.find(function (x) { return x.nr === ort.teil; }), a = t && t.auftraege[ort.auftrag - 1];
    if (!a || !a.name) return text;
    return text.replace('Teil ' + ort.teil + ', Auftrag ' + ort.auftrag, (abbildung.orte.teile.length > 1 ? 'Teil ' + ort.teil + ', ' : '') + a.name);
  }
  function gedaempft(abbildung, nummer) { var bar = abbildung.orte.lernziele.get(nummer); return Boolean(bar && bar.gedaempft); }
  function erstesWortDesBefunds(text) { var m = /: Der Schritt beginnt mit «([^»]*)»\./u.exec(text); return m ? m[1] : null; }
  function tabelleOhne(regeln, still) {
    var weg = new Set(still.map(function (s) { return s.regel; }));
    return Object.assign({}, regeln, { regeln: regeln.regeln.filter(function (r) { return !weg.has(r.id); }) });
  }

  /* Alle Befunde der Prüfregeln (Stufe 'hinweis' = rot im Panel, 'info' = Hinweise der Regel N). */
  function befunde(doc) {
    var sd = studioDoc(doc), abg = ableite(sd), abbildung = bildeEingabe(sd, abg), roh = [], fehler = null;
    if (!abbildung.eingabe) return { befunde: [], fehler: null, abbildung: abbildung, studio: sd, abg: abg };
    var r = pruefe(abbildung.eingabe, tabelleOhne(LW.pruefregelnDaten, abbildung.still));
    var fb = r.befunde.find(function (b) { return b.stufe === 'fehler'; });
    if (fb) return { befunde: [], fehler: fb.text, abbildung: abbildung, studio: sd, abg: abg };
    function nimm(b, stufe) {
      var o = istObj(b.ort) ? b.ort : {};
      if (o.feld && abbildung.ortStill.has(o.teil + '|' + o.auftrag + '|' + o.feld)) return;
      if (b.regel === 'lernziel-abgedeckt' && o.lernziel !== undefined && gedaempft(abbildung, o.lernziel)) return;   // E P80
      if (b.regel === 'operator-erstes-wort') {
        var wort = erstesWortDesBefunds(b.text);
        if (wort !== null && ZUSATZ_OPERATOREN.indexOf(wort.toLowerCase()) >= 0) return;   // E P79
      }
      var s = stelle(b, abbildung, sd, abg);
      roh.push({ regel: b.regel, stufe: stufe, seite: s.seite, baustein: s.baustein, text: anzeigeText(b.text, b.ort, abbildung) });
    }
    r.befunde.forEach(function (b) { nimm(b, 'hinweis'); });
    r.hinweise.forEach(function (h) { nimm(h, 'info'); });
    var gesehen = new Set(), liste = [];
    roh.forEach(function (b) {   // wie im Studio: gleiche Regel, Stelle und Text nur einmal
      var id = [b.regel, b.seite, b.baustein, '', b.text].join('|');
      if (gesehen.has(id)) return;
      gesehen.add(id); liste.push(b);
    });
    return { befunde: liste, fehler: fehler, abbildung: abbildung, studio: sd, abg: abg };
  }

  /* ==== Schnittstelle zum Lernwerkzeug ==== */
  var P = LW.pruefregelnLp = { motor: pruefe, studioDoc: studioDoc, abbildung: function (doc) { return bildeEingabe(studioDoc(doc)); }, befunde: befunde };
  P.pruefe = function (doc, opt) {
    var aus = (opt && opt.aus) || [], hinweise = (opt && opt.hinweise) || null, b = befunde(doc), out = [];
    var nr = b.abg ? b.abg.nummern : {};
    b.befunde.forEach(function (x, i) {
      if (aus.indexOf(x.regel) >= 0) return;
      if (x.stufe === 'info') { if (hinweise && !hinweise.some(function (h) { return h.text === x.text; })) hinweise.push({ regel: x.regel, stufe: 'hinweis', text: x.text, blockId: x.baustein, seitenId: x.seite }); return; }
      out.push({ regel: x.regel, stufe: 'rot', text: x.text, blockId: x.baustein, seitenId: x.seite, _s: nr[x.seite] === undefined ? 1e9 : nr[x.seite], _i: i });
    });
    out.sort(function (a, c) { return a._s - c._s || a._i - c._i; });   // wie im Studio: nach Seite, dann Reihenfolge des Motors
    out.forEach(function (x) { delete x._s; delete x._i; });
    return out;
  };
  /* Zeitbilanz wie im Studio: je Teil die Summe der Zeiten der Aufträge (nur «n Min.»), Sollzeit gibt es im Lernpfad nicht. */
  P.zeitbilanz = function (doc) {
    var sd = studioDoc(doc), abg = ableite(sd), a = bildeEingabe(sd, abg), summe = 0, seiten = [], auftraege = [];
    a.orte.teile.forEach(function (t, ti) {
      var eing = a.eingabe && a.eingabe.teile[ti];
      t.auftraege.forEach(function (x, i) {
        var zt = eing ? eing.auftraege[i].zeit : 0;
        if (a.ortStill.has(t.nr + '|' + (i + 1) + '|zeit')) return;   // ohne Zeit in der Form «n Min.»: zählt nicht
        summe += zt;
        auftraege.push({ minuten: zt, titel: x.name, seitenId: x.seite, blockId: x.meta, nr: abg.nummern[x.seite], kopfId: x.meta });
        seiten.push({ seitenId: x.seite, nr: abg.nummern[x.seite], minuten: zt });
      });
    });
    return { summeMin: summe, sollMin: null, differenz: null, proSeite: seiten, auftraege: auftraege };
  };
  /* Struktur in der Form von LW.regeln.struktur: Teile mit Aufträgen (Phase, Zeit, Lernziel, Schritte), Fälle gibt es im Lernpfad nicht. */
  P.struktur = function (doc) {
    var a = bildeEingabe(studioDoc(doc)), teile = [], abschnitte = [];
    if (a.eingabe) a.eingabe.teile.forEach(function (et, ti) {
      var ot = a.orte.teile[ti], t = { nr: et.nr, implizit: false, blockId: null, seitenId: ot.auftraege[0] && ot.auftraege[0].seite, auftraege: [], ziele: et.ziele.slice(), minuten: null, fallRoh: '' };
      et.auftraege.forEach(function (ea, i) {
        var oa = ot.auftraege[i];
        var ab = { titel: oa.name, seitenId: oa.seite, blockId: oa.meta, metaId: oa.meta, phase: ea.phase, ziel: ea.ziel >= 0 ? ea.ziel : null, zeit: ea.zeit, sozialform: ea.sozialform,
          schritte: ea.schritte, fertig: ea.fertig, schneller: ea.schneller, hilfe: ea.hilfe, hatNutzt: false, nutzt: '', hilfsmittel: '', teil: t, i: i + 1 };
        t.auftraege.push(ab); abschnitte.push(ab);
      });
      teile.push(t);
    });
    return { teile: teile, faelle: [], abschnitte: abschnitte };
  };
})();

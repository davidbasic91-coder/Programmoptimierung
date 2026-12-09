/* == 06b-story.js: Story-Modell (K-01). Der Text eines verketteten oder fliessenden Textes liegt in doc.stories[id].bloecke;
   die Reihenfolge der Rahmen steht nur in doc.stories[id].rahmen (eine Wahrheit, keine Zeiger an den Rahmen).
   Ein einzelner Rahmen ohne «story» ist seine eigene (implizite) Story: rahmen.bloecke wie bisher.
   Bei einem Rahmen mit «story» ist rahmen.bloecke eine Ansicht (Entscheid S): nicht aufzählbar, also nie in JSON, nie im
   Rückgängig-Abbild der Seite, nie gespeichert; der Getter liefert ein eingefrorenes Array (push/splice werfen, statt still
   Text zu verlieren), der Setter ersetzt den Anteil des Rahmens in der Story.
   Wie viele Blöcke jeder Rahmen zeigt, misst 10d-fluss.js (K-02b, LW.fluss.teil); vor dem ersten Messen steht alles im ersten Rahmen. == */
(function () {
  'use strict';
  var LW = window.LW, S = LW.story = {};

  function hatStories(doc) { return !!(doc && doc.stories && Object.keys(doc.stories).length); }
  S.ist = function (doc, r) { return !!(r && r.story && doc && doc.stories && doc.stories[r.story]); };
  /* Einheitliche Sicht für beide Fälle: { id (null = implizit), bloecke, rahmen: [ids] } */
  S.von = function (doc, r) {
    if (S.ist(doc, r)) { var st = doc.stories[r.story]; return { id: st.id, bloecke: st.bloecke, rahmen: st.rahmen.slice() }; }
    return { id: null, bloecke: (r && r.bloecke) || [], rahmen: r ? [r.id] : [] };
  };
  /* Alle Blöcke einer Story (auch Übersatz), nur lesen; für Module ausserhalb (Prüfregel NX-03: kein direktes .bloecke ausserhalb dieser Datei) */
  S.bloeckeVon = function (doc, storyId) { var st = doc && doc.stories && doc.stories[storyId]; return (st && st.bloecke) || []; };
  S.alle = function (doc) { return doc && doc.stories ? Object.keys(doc.stories).map(function (k) { return doc.stories[k]; }) : []; };
  /* Rahmen einer Story in Kettenfolge, mit Seite; ein Rahmen, den es nicht mehr gibt, wird übersprungen */
  S.rahmenListe = function (doc, id) {
    var st = doc && doc.stories && doc.stories[id], wo = {};
    if (!st) return [];
    (doc.seiten || []).forEach(function (s, si) { (s.rahmen || []).forEach(function (r) { wo[r.id] = { rahmen: r, seite: s, si: si }; }); });
    return st.rahmen.map(function (rid) { return wo[rid]; }).filter(Boolean);
  };
  /* Ids der Stories, die einen Rahmen auf einer der Seiten haben (für Rückgängig mit opt.seiten) */
  S.aufSeiten = function (doc, seitenIds) {
    var m = {};
    if (!hatStories(doc)) return m;
    (doc.seiten || []).forEach(function (s) {
      if (seitenIds.indexOf(s.id) < 0) return;
      (s.rahmen || []).forEach(function (r) { if (S.ist(doc, r)) m[r.story] = 1; });
    });
    return m;
  };
  /* Ids der Seiten, auf denen eine der Stories einen Rahmen hat (zum Neuzeichnen) */
  S.seitenVon = function (doc, storyIds) {
    var out = [];
    if (!storyIds.length || !doc || !doc.seiten) return out;
    doc.seiten.forEach(function (s) {
      if ((s.rahmen || []).some(function (r) { return r.story && storyIds.indexOf(r.story) >= 0; })) out.push(s.id);
    });
    return out;
  };
  /* K-09: Musterseiten (doc.muster, seite.muster, Rahmen mit vonMuster, Musterseiten der Musteransicht) kennen ältere Programme nicht: sie zeigten die
     Musterobjekte doppelt oder gar nicht. Ohne diese Felder bleibt das Dokument v2. */
  function hatMuster(doc) {
    if (!doc) return false;
    if (doc.muster && typeof doc.muster === 'object' && Object.keys(doc.muster).length) return true;
    return (doc.seiten || []).some(function (s) { return !!(s && (s.muster || s.musterSeite || (s.rahmen || []).some(function (r) { return r && r.vonMuster; }))); });
  }
  LW.braucheV3 = function (doc) { return hatStories(doc) || hatMuster(doc) || !!(LW.ebenen && LW.ebenen.braucheV3(doc)); };   // K-08: Ebenen und verborgene Objekte (13f-ebenen.js)

  /* ---------- Ansicht rahmen.bloecke (K-01b) ---------- */
  function teil(st, rid) { return LW.fluss && LW.fluss.teil ? LW.fluss.teil(st.id, rid, st) : null; }
  S.anteil = function (doc, r) {
    var st = doc.stories[r.story], t = teil(st, r.id), n = st.bloecke.length, von, bis;
    if (t) { von = t[0]; bis = t[1]; }
    else if (st.rahmen[0] === r.id) { von = 0; bis = n; }       // vor dem ersten Verteilen: alles im ersten Rahmen
    else { von = n; bis = n; }
    if (st.rahmen[st.rahmen.length - 1] === r.id) bis = n;      // Übersatz gehört zur Ansicht des letzten Rahmens
    return Object.freeze(st.bloecke.slice(von, bis));
  };
  function ersetzeAnteil(doc, r, neu) {
    if (!Array.isArray(neu)) throw new Error('Blöcke müssen eine Liste sein.');
    var st = doc.stories[r.story], alt = S.anteil(doc, r), von = alt.length ? st.bloecke.indexOf(alt[0]) : -1;
    /* Ein leerer Rahmen der Kette schreibt beim Zurücklesen eine leere Zeile zum Weiterschreiben (10-editor.js leseRahmen).
       Die gehört nicht in die Story, sonst wächst sie mit jedem Zurücklesen um eine Leerzeile. */
    if (!alt.length && neu.every(function (b) { return b && b.typ === 'absatz' && !String(b.html || '').replace(/<br\s*\/?>|\s|&nbsp;|​/gi, ''); })) return;
    if (von < 0) { var t = teil(st, r.id); von = t ? t[0] : st.bloecke.length; }
    Array.prototype.splice.apply(st.bloecke, [von, alt.length].concat(neu));
    if (LW.fluss && LW.fluss.ungueltig) LW.fluss.ungueltig(st.id, r.id, neu.length);   // K-02b: der Rahmen zeigt jetzt neu.length Blöcke
  }
  function ansicht(doc, r) {
    delete r.bloecke;   // gespeicherte Altlast oder Vorgabe aus migriere
    Object.defineProperty(r, 'bloecke', { configurable: true, enumerable: false,
      get: function () { return S.anteil(doc, r); }, set: function (neu) { ersetzeAnteil(doc, r, neu); } });
  }
  /* Bringt die Ansicht an jedem Rahmen einer Story an (nach Laden, Rückgängig, jeder Änderung). Räumt auf:
     - Rahmen mit «story», die es nicht gibt oder in deren Kette er nicht steht (z. B. Kopie eines verketteten Rahmens):
       wird ein leerer einzelner Rahmen, mit Hinweis in der Konsole (Kopie mit Text kommt mit K-02a).
     - Kettenglieder, deren Rahmen fehlt, fallen aus der Kette. Eine Story ohne Rahmen bleibt, solange sie Text hat
       (z. B. nach dem Löschen aller ihrer Rahmen bis zum Rückgängig); nur eine leere Story ohne Rahmen wird entfernt. */
  S.ansichtAnbringen = function (doc) {
    if (!doc || !doc.seiten) return;
    var mit = hatStories(doc);
    if (!mit && !doc.stories) return;   // schneller Weg: Dokument ohne Stories (Regelfall)
    var da = {}, inKette = {};
    if (mit) Object.keys(doc.stories).forEach(function (k) { doc.stories[k].rahmen.forEach(function (rid) { inKette[rid] = k; }); });
    doc.seiten.forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (!r.story) return;
      if (S.ist(doc, r) && inKette[r.id] === r.story && !da[r.id]) { da[r.id] = 1; ansicht(doc, r); return; }
      // gehört nicht (mehr) zur Kette, z. B. Kopie eines verketteten Rahmens (bis K-02a: wird ein leerer einzelner Rahmen)
      var eigene = Object.getOwnPropertyDescriptor(r, 'bloecke');
      delete r.story;
      if (eigene && eigene.get) delete r.bloecke;
      if (!Array.isArray(r.bloecke)) r.bloecke = [];
      if (window.console) console.warn('Story: Rahmen ' + r.id + ' gehört zu keiner Kette mehr und ist jetzt ein einzelner Rahmen.');
    }); });
    if (mit) Object.keys(doc.stories).forEach(function (k) {
      var st = doc.stories[k];
      st.rahmen = st.rahmen.filter(function (rid) { return da[rid]; });
      if (!st.rahmen.length && !st.bloecke.length) delete doc.stories[k];
    });
    if (doc.stories && !Object.keys(doc.stories).length) delete doc.stories;
  };

  /* ---------- Verketten und Entketten (K-02a, reine Logik; läuft nur innerhalb LW.aendern) ---------- */
  function finde(doc, id) {
    var out = null;
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (r.id === id && !out) out = { rahmen: r, seite: s }; }); });
    return out;
  }
  function leerer(b) { return b && b.typ === 'absatz' && !String(b.html || '').replace(/<br\s*\/?>|&nbsp;|\s|​/gi, ''); }
  function storyVon(doc, rid) {
    var hit = null;
    Object.keys(doc.stories || {}).forEach(function (k) { if (!hit && doc.stories[k].rahmen.indexOf(rid) >= 0) hit = doc.stories[k]; });
    return hit;
  }
  /* Rahmen wird wieder einzeln und leer (eigenes Feld bloecke statt Ansicht) */
  function einzelnLeer(r) { delete r.story; delete r.bloecke; r.bloecke = []; }
  function fliessNeu(st, rid) { if (LW.fluss && LW.fluss.ungueltig) LW.fluss.ungueltig(st.id, rid); }
  function pruefeRahmen(doc, f, was) {
    if (!f) throw new Error('Der ' + was + ' Rahmen wurde nicht gefunden. Musterrahmen lassen sich nicht verketten.');
    if (f.rahmen.typ !== 'text') throw new Error('Verketten geht nur zwischen Textrahmen.');
    if (f.rahmen.vonMuster) throw new Error('Rahmen aus dem Muster lassen sich nicht verketten.');
    if (f.seite.lp) throw new Error('Auf Lernpfad-Seiten lassen sich Rahmen nicht verketten.');
    if (doc.art === 'praesentation' && f.rahmen.rolle === 'haupt') throw new Error('Der Haupttext einer Folie lässt sich nicht verketten.');
    var st = S.ist(doc, f.rahmen) ? doc.stories[f.rahmen.story] : null;
    if (st && st.art === 'haupt') throw new Error('Der Haupttext des Dokuments lässt sich nicht von Hand verketten.');
  }
  /* Hängt den Text von Rahmen «zu» hinten an die Kette von Rahmen «von». Verketten über Seiten ist erlaubt (auch in Präsentationen).
     Ist «zu» der Anfang einer eigenen Kette, wird die ganze Kette angehängt. Leere Zeilen am Anfang und Ende des Zieltexts fallen weg. */
  S.verketten = function (doc, aId, bId) {
    var fa = finde(doc, aId), fb = finde(doc, bId);
    pruefeRahmen(doc, fa, 'erste'); pruefeRahmen(doc, fb, 'zweite');
    if (aId === bId) throw new Error('Ein Rahmen lässt sich nicht mit sich selbst verketten.');
    var sta = S.ist(doc, fa.rahmen) ? doc.stories[fa.rahmen.story] : null;
    var stb = S.ist(doc, fb.rahmen) ? doc.stories[fb.rahmen.story] : null;
    if (sta && stb && sta === stb) throw new Error('Das würde die Kette zu einem Kreis schliessen.');
    if (sta && sta.rahmen[sta.rahmen.length - 1] !== aId) throw new Error('Verketten geht nur am Ende der Kette.');
    if (stb && stb.rahmen[0] !== bId) throw new Error('Der zweite Rahmen muss der Anfang seiner Kette sein.');
    var dazu = (stb ? stb.bloecke : (fb.rahmen.bloecke || [])).slice();
    while (dazu.length && leerer(dazu[0])) dazu.shift();
    while (dazu.length && leerer(dazu[dazu.length - 1])) dazu.pop();
    var neueRahmen = stb ? stb.rahmen.slice() : [bId];
    if (!sta) {
      sta = { id: LW.neueId('st'), art: 'text', rahmen: [aId], bloecke: (fa.rahmen.bloecke || []).slice() };
      if (!doc.stories) doc.stories = {};
      doc.stories[sta.id] = sta; fa.rahmen.story = sta.id;
    }
    if (stb) delete doc.stories[stb.id];
    sta.bloecke = sta.bloecke.concat(dazu);
    neueRahmen.forEach(function (rid) { var f = finde(doc, rid); sta.rahmen.push(rid); if (f) f.rahmen.story = sta.id; });
    fliessNeu(sta, aId);
    S.ansichtAnbringen(doc);
    return sta.id;
  };
  /* Löst die Kette hinter dem Rahmen. Die Folgerahmen werden einzelne leere Rahmen; der Text bleibt ganz vorne
     (als Übersatz im letzten verbleibenden Rahmen). Bleibt nur ein Rahmen übrig, wird die Story aufgelöst. */
  S.entkettenNach = function (doc, rahmenId) {
    var f = finde(doc, rahmenId), st = f && S.ist(doc, f.rahmen) ? doc.stories[f.rahmen.story] : null, i = st ? st.rahmen.indexOf(rahmenId) : -1;
    if (i < 0 || i >= st.rahmen.length - 1) throw new Error('Dieser Rahmen hat keinen Folgerahmen.');
    var weg = st.rahmen.slice(i + 1);
    st.rahmen = st.rahmen.slice(0, i + 1);
    weg.forEach(function (rid) { var g = finde(doc, rid); if (g) einzelnLeer(g.rahmen); });
    fliessNeu(st, rahmenId);
    if (st.rahmen.length === 1) S.aufloesen(doc, st.id);
    S.ansichtAnbringen(doc);
  };
  /* Ein Rahmen verschwindet (gelöscht oder entfernt): raus aus der Kette, der Text bleibt in der Story und fliesst weiter.
     Darf vor oder nach dem Entfernen des Rahmens von der Seite aufgerufen werden. Gibt false zurück, wenn der Rahmen in keiner Kette war.
     Ohne Rahmen bleibt die Story mit ihrem Text bestehen (für Rückgängig; ansichtAnbringen räumt nur leere Stories ab). */
  S.rahmenEntfernt = function (doc, rahmenId) {
    var st = storyVon(doc, rahmenId);
    if (!st) return false;
    var i = st.rahmen.indexOf(rahmenId), f = finde(doc, rahmenId);
    st.rahmen.splice(i, 1);
    if (f) einzelnLeer(f.rahmen);
    var rest = st.rahmen[i - 1] || st.rahmen[i];
    if (rest) fliessNeu(st, rest);
    if (st.rahmen.length === 1 && st.art !== 'haupt') S.aufloesen(doc, st.id);   // die Hauptstory (K-03) bleibt auch mit einer Seite
    S.ansichtAnbringen(doc);
    return true;
  };
  /* Story mit nur noch einem Rahmen: Story weg, Blöcke zurück in rahmen.bloecke. Gibt true zurück, wenn aufgelöst wurde. */
  S.aufloesen = function (doc, storyId) {
    var st = doc.stories && doc.stories[storyId];
    if (!st) return false;
    if (st.rahmen.length > 1) throw new Error('Die Kette hat noch mehrere Rahmen.');
    var f = st.rahmen.length ? finde(doc, st.rahmen[0]) : null;
    if (!f) return false;
    var bl = st.bloecke.slice();
    delete f.rahmen.story; delete f.rahmen.bloecke; f.rahmen.bloecke = bl;
    delete doc.stories[storyId];
    if (!Object.keys(doc.stories).length) delete doc.stories;
    S.ansichtAnbringen(doc);
    return true;
  };

  /* ---------- Hauptstory (K-03a): der Text aller Hauptrahmen eines Dokuments fliesst als eine Story ----------
     Seiten mit Lernpfad (seite.lp) bleiben feste Seiten. Verlustfrei: Jede Seite ab Seite 2 beginnt mit «Seitenumbruch davor»
     (umbruch.ausFluss merkt, dass der Fluss ihn gesetzt hat), ausser die Vorseite war übervoll (opt.voll[seitenId]): dann fliesst ihr Rest weiter.
     Gibt { id, seiten } zurück oder wirft mit Grund. */
  S.hauptstory = function (doc) {
    return S.alle(doc).filter(function (st) { return st.art === 'haupt'; })[0] || null;
  };
  S.hauptstoryBilden = function (doc, opt) {
    opt = opt || {};
    if (S.hauptstory(doc)) throw new Error('Der Textfluss ist schon eingeschaltet.');
    if (doc.art !== 'dokument') throw new Error('Textfluss gibt es nur in Dokumenten, nicht in Präsentationen.');
    var liste = [];
    (doc.seiten || []).forEach(function (seite) {
      if (seite.lp) return;
      var h = (seite.rahmen || []).filter(function (r) { return r.rolle === 'haupt' && r.typ === 'text' && !r.vonMuster; })[0];
      if (h) liste.push({ seite: seite, rahmen: h });
    });
    if (!liste.length) throw new Error('Dieses Dokument hat keine Seiten mit Haupttext.');
    liste.forEach(function (x) { if (S.ist(doc, x.rahmen)) throw new Error('Ein Haupttext ist schon mit einem anderen Rahmen verknüpft. Hebe die Verknüpfung zuerst auf.'); });
    var st = { id: LW.neueId ? LW.neueId('st') : 'st_haupt', art: 'haupt', rahmen: [], bloecke: [] };
    liste.forEach(function (x, i) {
      var bl = (x.rahmen.bloecke || []).slice();
      if (i > 0 && bl.length && !(opt.voll || {})[liste[i - 1].seite.id]) {
        var b0 = bl[0], u = {};
        Object.keys(b0.umbruch || {}).forEach(function (k) { u[k] = b0.umbruch[k]; });
        if (!u.seiteVorher) { u.seiteVorher = true; u.ausFluss = true; b0.umbruch = u; }
      }
      st.bloecke = st.bloecke.concat(bl);
      st.rahmen.push(x.rahmen.id);
      delete x.rahmen.bloecke;
      x.rahmen.story = st.id;
    });
    if (!doc.stories) doc.stories = {};
    doc.stories[st.id] = st;
    doc.fluss = 'an';
    fliessNeu(st, st.rahmen[0]);
    S.ansichtAnbringen(doc);
    return { id: st.id, seiten: liste.length };
  };
  /* Zurück zu einzelnen Seiten: jeder Hauptrahmen behält, was er gerade zeigt (Übersatz in den letzten); vom Fluss gesetzte Seitenumbrüche fallen weg */
  S.hauptstoryAufloesen = function (doc) {
    var st = S.hauptstory(doc);
    doc.fluss = 'aus';
    if (!st) return false;
    var teile = S.rahmenListe(doc, st.id).map(function (x) { return { r: x.rahmen, bl: S.anteil(doc, x.rahmen).slice() }; });
    st.bloecke.forEach(function (b) { if (b.umbruch && b.umbruch.ausFluss) { var u = {}; Object.keys(b.umbruch).forEach(function (k) { if (k !== 'ausFluss' && k !== 'seiteVorher') u[k] = b.umbruch[k]; }); if (Object.keys(u).length) b.umbruch = u; else delete b.umbruch; } });
    teile.forEach(function (t) { delete t.r.story; delete t.r.bloecke; t.r.bloecke = t.bl.length ? t.bl : [LW.neuerBlock ? LW.neuerBlock('standard') : { id: 'b', typ: 'absatz', html: '' }]; });
    delete doc.stories[st.id];
    if (!Object.keys(doc.stories).length) delete doc.stories;
    S.ansichtAnbringen(doc);
    return true;
  };

  /* ---------- Übergangszugriff auf Blöcke (NX-03) ----------
     LW.rahmenBloecke(rahmen, doc?) liefert die sichtbaren Blöcke eines Rahmens: bei einem Rahmen einer Kette seinen Anteil an der Story
     (eingefroren, wie die Ansicht), sonst sein eigenes Feld; nie undefined. NUR LESEN. Schreiben geht nur über das Muster
     «Kopie ändern, dann r.bloecke = n» (der Setter der Ansicht ersetzt den Anteil in der Story; push/splice an der Ansicht werfen).
     Ohne doc gilt das offene Dokument. pruefen.sh zählt die direkten .bloecke-Zugriffe ausserhalb dieser Datei: die Zahl darf nie steigen
     (Grundwert werkzeuge/q01/bloecke-grundwert.txt); wer eine Stelle umstellt, senkt den Grundwert. */
  LW.rahmenBloecke = function (r, doc) {
    if (!r) return [];
    var eigene = Object.getOwnPropertyDescriptor(r, 'bloecke');
    if (eigene && eigene.get) return r.bloecke || [];                    // Ansicht ist angebracht
    if (eigene && Array.isArray(eigene.value)) return eigene.value;     // eigenes Feld (auch in einer Kopie, die Rahmen tragen die Blöcke echt)
    doc = doc || (LW.zustand && LW.zustand.doc);
    if (r.story && doc && S.ist(doc, r)) return S.anteil(doc, r);        // Kette, Ansicht noch nicht angebracht
    return [];
  };

  /* ---------- NX-01: Hauptrahmen zu einem Textstrom verbinden (freiwillig, mit Vorschau und Bestätigung) ----------
     Für Dokumente ohne Fluss (auch migrierte). Gleiche Grundlage wie «Textfluss einschalten» (fluss.einschalten, 10d-fluss.js:
     hauptstoryBilden, übervolle Seiten gemessen, ein Rückgängig-Schritt); neu ist die Vorschau: Das Verbinden wird einmal probeweise
     ausgeführt und gemessen (Seitenzahl, Übersatz), sofort zurückgenommen, und erst nach «Verbinden» wirklich ausgeführt.
     Alle Wortlaute unten sind ENTWURF. */
  function haupttexte(doc) {
    var n = 0;
    (doc.seiten || []).forEach(function (s) {
      if (s.lp) return;
      if ((s.rahmen || []).some(function (r) { return r.rolle === 'haupt' && r.typ === 'text' && !r.vonMuster; })) n++;
    });
    return n;
  }
  function grundVerbinden() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.';
    if (doc.art !== 'dokument') return 'Einen Textstrom gibt es nur in Dokumenten, nicht in Präsentationen.';
    if (doc.lernpfad) return 'Im Lernpfad-Dossier bleiben die Seiten fest.';
    if (S.hauptstory(doc)) return 'Die Hauptrahmen sind schon zu einem Textstrom verbunden.';
    if (!haupttexte(doc)) return 'Dieses Dokument hat keine Seiten mit Haupttext.';
    return true;
  }
  /* Seiten, deren Haupttext unten hinausragt (gemessen, wie 10d-fluss.js); ferne Seiten werden nur für die Messung kurz sichtbar */
  function messeVoll(doc) {
    var voll = {}, E = LW.editor;
    if (E && LW.fluss && LW.fluss.uebervoll) return LW.fluss.uebervoll(doc);   // falls 10d-fluss.js die Messung später anbietet
    if (!E || !E.seiteEl) return voll;
    doc.seiten.forEach(function (s) {
      var sEl = E.seiteEl(s.id), h = (s.rahmen || []).filter(function (r) { return r.rolle === 'haupt'; })[0];
      var rEl = sEl && h ? sEl.querySelector('.lw-rahmen[data-rahmen="' + h.id + '"]') : null;
      if (!rEl) return;
      var fern = sEl.classList.contains('lw-fern'); if (fern) sEl.classList.add('lw-misst');
      if (rEl.scrollHeight - rEl.clientHeight > 2) voll[s.id] = true;
      if (fern) sEl.classList.remove('lw-misst');
    });
    return voll;
  }
  /* Probelauf auf dem offenen Dokument: verbinden, den Fluss von selbst verteilen und neue Seiten anlegen lassen (wie beim echten Verbinden),
     warten bis Seitenzahl und Übersatz ruhen, zählen, zurücknehmen. Antwortet mit { vorher, nachher, uebersatz } oder null (nichts geändert). */
  var probeLaeuft = false, flussFertig = 0;
  S.probeLaeuft = function () { return probeLaeuft; };   // K1 (BUG-06): 16-rahmen.js speichert währenddessen nicht von selbst
  var PROBE_TITEL = 'Hauptrahmen verbinden (Probe)';
  LW.an('fluss-fertig', function () { flussFertig++; });   // 10d-fluss.js meldet jede fertige Verteilung
  function probeVerbinden(voll) {
    return new Promise(function (ok) {
      var doc = LW.zustand.doc, vorher = doc.seiten.length, F = LW.fluss, letzte = '', ruhig = 0, t0 = Date.now(), z0 = flussFertig;
      if (LW.aendern(PROBE_TITEL, function (d) { S.hauptstoryBilden(d, { voll: voll }); }) === false) { ok(null); return; }
      /* K1 (BUG-06): Zurücknehmen nur, wenn der oberste Schritt noch die Probe ist. Hat die Person währenddessen etwas geändert, läge sonst IHRE Eingabe
         obenauf und ginge verloren, die Probe bliebe stehen. Dann bleibt alles, wie es ist (kein stilles Löschen), und die Person erfährt es (Antwort { gestoert: true }). */
      function ende(erg) {
        var v = LW.verlaufListe(), oben = v.stand ? v.schritte[v.stand - 1] : null;
        if (!oben || oben.titel !== PROBE_TITEL) { ok({ gestoert: true }); return; }
        LW.rueckgaengig(); if (LW.verlaufVorVerwerfen) LW.verlaufVorVerwerfen(); ok(erg);   // Probe nicht als «Wiederholen» stehen lassen (00-kern.js, M2)
      }
      (function tick() {
        var d2 = LW.zustand.doc;
        if (d2 !== doc) { ok(null); return; }   // inzwischen anderes Dokument: nichts mehr anfassen
        var st = S.hauptstory(d2), u = st && F && F.uebersatz ? F.uebersatz(st.id) : 0, schluessel = d2.seiten.length + '/' + u + '/' + flussFertig;
        ruhig = schluessel === letzte ? ruhig + 1 : 0; letzte = schluessel;
        // bei Übersatz kommen noch Seiten dazu: länger warten
        if ((ruhig >= (u ? 16 : 5) && (flussFertig > z0 || !F)) || Date.now() - t0 > 25000) ende({ vorher: vorher, nachher: d2.seiten.length, uebersatz: u });
        else setTimeout(tick, 120);
      })();
    });
  }
  LW.befehl('fluss.verbinden', { titel: 'Hauptrahmen zu einem Textstrom verbinden', aktiv: grundVerbinden, ausfuehren: function () {
    var g = grundVerbinden(); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    if (probeLaeuft) return false;
    LW.editor.syncAusDom();
    var doc = LW.zustand.doc, voll = messeVoll(doc), n = Object.keys(voll).length;
    try { S.hauptstoryBilden(S.kopie(doc), { voll: voll }); }   // erst auf einer Kopie: Grund als Hinweis
    catch (e) { LW.ui.toast(e.message, 'hinweis'); return false; }
    probeLaeuft = true;
    LW.ui.toast('Die Vorschau wird berechnet …', 'hinweis');
    probeVerbinden(voll).then(function (p) {
      probeLaeuft = false;
      if (!p) return;
      if (p.gestoert) { LW.ui.toast('Du hast das Dokument während der Vorschau geändert. Die Hauptrahmen sind jetzt schon verbunden, deine Änderung bleibt erhalten. Mit ⌘Z nimmst du beides schrittweise zurück.', 'hinweis', { dauer: 15000 }); return; }
      var zeilen = 'Seiten vorher ' + p.vorher + ', nachher ' + p.nachher + '. ' +
        (n ? (n === 1 ? 'Eine zu volle Seite fliesst' : n + ' zu volle Seiten fliessen') + ' auf die nächste Seite weiter. ' : 'Keine Seite ist zu voll; jede Seite beginnt wie bisher. ') +
        (p.uebersatz ? p.uebersatz + ' Absätze passen noch nicht in den Textstrom (Übersatz). ' : '') +
        'Mit ⌘Z stellst du alles in einem Schritt wieder her.';
      return LW.ui.frage('Hauptrahmen zu einem Textstrom verbinden?', zeilen, 'Verbinden').then(function (ja) {
        if (!ja) return;
        var g2 = grundVerbinden(); if (g2 !== true) { LW.ui.toast(g2, 'hinweis'); return; }
        LW.editor.syncAusDom();
        var v2 = messeVoll(LW.zustand.doc);
        var ok = LW.aendern('Hauptrahmen verbinden', function (x) { S.hauptstoryBilden(x, { voll: v2 }); });
        if (ok !== false) LW.ui.toast('Die Hauptrahmen sind verbunden: Der Text läuft über die Seiten weiter.', 'hinweis');
      });
    }, function (e) { probeLaeuft = false; console.error('LW verbinden', e); });
    return true;
  } });

  /* ---------- Kopien (K-01d) ---------- */
  /* Tiefe Kopie, in der jeder Rahmen seine sichtbaren Blöcke als echtes Feld trägt (Stories bleiben erhalten).
     Für alles, was ein Dokument per JSON kopiert und danach rahmen.bloecke liest (Exporte, Vorschau Lernende):
     JSON.stringify übergeht die Ansicht (nicht aufzählbar), eine reine JSON-Kopie hätte bei verketteten Rahmen leere Rahmen. */
  S.anteileEintragen = function (doc, k) {
    if (!hatStories(doc) || !doc.seiten) return k;
    doc.seiten.forEach(function (s, si) { (s.rahmen || []).forEach(function (r, ri) {
      if (S.ist(doc, r)) k.seiten[si].rahmen[ri].bloecke = JSON.parse(JSON.stringify(S.anteil(doc, r)));
    }); });
    return k;
  };
  S.kopie = function (doc) { return LW.kopieDokument(doc); };   // K1: gleiche Kopie wie LW.kopieDokument (00-kern.js)
  /* Rückweg «als Modell 2»: Kopie ohne Stories. Jeder verkettete Rahmen bekommt seinen sichtbaren Anteil als eigene Blöcke,
     der Übersatz kommt in den letzten Rahmen der Kette (so zeigt ihn die Ansicht schon). Text einer Story ohne Rahmen
     kommt auf die erste Seite in einen neuen Rahmen, damit nichts verloren geht. Das Original bleibt unverändert. */
  LW.alsV2 = function (doc) {
    var k = S.kopie(doc);
    (k.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (r.story) { delete r.story; if (!Array.isArray(r.bloecke)) r.bloecke = []; }
    }); });
    if (k.stories) {
      Object.keys(k.stories).forEach(function (id) {
        var st = doc.stories[id];
        if (st && !S.rahmenListe(doc, id).length && st.bloecke.length && k.seiten[0]) {
          k.seiten[0].rahmen.push({ id: (LW.neueId ? LW.neueId('r') : 'r_' + id), typ: 'text', rolle: 'frei', platzhalter: null,
            x: 20, y: 20, b: 100, h: 60, bloecke: JSON.parse(JSON.stringify(st.bloecke)) });
        }
      });
      delete k.stories;
    }
    k.v = 2;
    return k;
  };

  /* Laden: nach der Migration die Ansicht anbringen (06-modell.js bleibt unverändert; Aufrufer lesen LW.migriere zur Laufzeit) */
  var migriereAlt = LW.migriere;
  if (migriereAlt) LW.migriere = function (doc) {
    var d = migriereAlt.apply(this, arguments);
    if (d && !d.nurLesen) S.ansichtAnbringen(d);
    return d;
  };
})();

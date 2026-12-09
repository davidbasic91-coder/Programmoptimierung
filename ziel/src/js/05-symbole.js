/* == 05-symbole.js: Liniensymbole für das Menüband (und alle, die sie brauchen). Besitzer: Paket Band ==
   Aufruf wie immer: LW.ui.sym('NAME'). Die Symbole werden mit LW.glas.symbol im 24er-Kasten angelegt.
   1. LUCIDE: unverändert aus dem Symbolvorrat (58-vorrat.js) übernommen, mit denselben Namen. Lucide Icons, ISC-Lizenz
      (docs/LIZENZ-lucide.txt). Hier noch einmal, weil das Band auch ohne das Modul 58-vorrat gebaut wird und vor ihm lädt.
   2. EIGEN: selbst gezeichnet für dieses Werkzeug (keine fremde Vorlage).
   Namen: klemmbrett bild organigramm diagramm-balken stern bausteine ordner video verbindung raster palette kompass lesezeichen brief abschluss stift-linie haken-doppelt buch-offen auge klemmbrett-haken sanduhr buch lautsprecher pfeil-austausch sprechblase verlauf zugang sortieren notizbuch stift mikrofon person-plus flagge drucker schloss | schere einzug aus-links aus-mitte aus-rechts zeilenabstand tabelle-stil formen formel kasten omega textbaustein beschriftung master folie-nummer ausrichten seite-quer seite-plus kopffuss trennung uebergang animation fussnote feld abc-haken welle globus vergleich lineal abspielen referent folie-runter folie-hoch seite-runter seite-hoch */
(function () {
  'use strict';
  var LW = window.LW;
  if (!LW || !LW.glas || !LW.glas.symbol) return;
  var LUCIDE = {
    'klemmbrett': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M12 11h4" /><path d="M12 16h4" /><path d="M8 11h.01" /><path d="M8 16h.01" />',
    'bild': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
    'organigramm': '<rect x="16" y="16" width="6" height="6" rx="1" /><rect x="2" y="16" width="6" height="6" rx="1" /><rect x="9" y="2" width="6" height="6" rx="1" /><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" /><path d="M12 12V8" />',
    'diagramm-balken': '<path d="M3 3v16a2 2 0 0 0 2 2h16" /><path d="M7 16h8" /><path d="M7 11h12" /><path d="M7 6h3" />',
    'stern': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />',
    'bausteine': '<path d="M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2" /><rect x="14" y="2" width="8" height="8" rx="1" />',
    'ordner': '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
    'video': '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" /><rect x="2" y="6" width="14" height="12" rx="2" />',
    'verbindung': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />',
    'raster': '<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M3 9h18" /><path d="M3 15h18" /><path d="M9 3v18" /><path d="M15 3v18" />',
    'palette': '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" /><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />',
    'kompass': '<circle cx="12" cy="12" r="10" /><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />',
    'lesezeichen': '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />',
    'brief': '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" /><rect x="2" y="4" width="20" height="16" rx="2" />',
    'abschluss': '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" /><path d="M22 10v6" /><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />',
    'stift-linie': '<path d="M13 21h8" /><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />',
    'haken-doppelt': '<path d="M18 6 7 17l-5-5" /><path d="m22 10-7.5 7.5L13 16" />',
    'buch-offen': '<path d="M12 5v16" /><path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />',
    'auge': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" />',
    'klemmbrett-haken': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="m9 14 2 2 4-4" />',
    'sanduhr': '<path d="M5 22h14" /><path d="M5 2h14" /><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" /><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />',
    'buch': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />',
    'lautsprecher': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /><path d="M16 9a5 5 0 0 1 0 6" /><path d="M19.364 18.364a9 9 0 0 0 0-12.728" />',
    'pfeil-austausch': '<path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" />',
    'sprechblase': '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />',
    'verlauf': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" />',
    'zugang': '<circle cx="16" cy="4" r="1" /><path d="m18 19 1-7-6 1" /><path d="m5 8 3-3 5.5 3-2.36 3.5" /><path d="M4.24 14.5a5 5 0 0 0 6.88 6" /><path d="M13.76 17.5a5 5 0 0 0-6.88-6" />',
    'sortieren': '<path d="m3 16 4 4 4-4" /><path d="M7 20V4" /><path d="m21 8-4-4-4 4" /><path d="M17 4v16" />',
    'notizbuch': '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" /><path d="M2 6h4" /><path d="M2 10h4" /><path d="M2 14h4" /><path d="M2 18h4" /><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />',
    'stift': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />',
    'mikrofon': '<path d="M12 19v3" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><rect x="9" y="2" width="6" height="13" rx="3" />',
    'person-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" x2="19" y1="8" y2="14" /><line x1="22" x2="16" y1="11" y2="11" />',
    'flagge': '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528" />',
    'drucker': '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6" /><rect x="6" y="14" width="12" height="8" rx="1" />',
    'schloss': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />'
  };
  var EIGEN = {
    'schere': '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2 20 20"/><path d="M8.2 15.8 20 4"/>',
    'einzug': '<path d="M11 6h10"/><path d="M11 12h10"/><path d="M11 18h10"/><path d="m3 9 3 3-3 3"/>',
    'aus-links': '<path d="M4 6h16"/><path d="M4 12h10"/><path d="M4 18h13"/>',
    'aus-mitte': '<path d="M4 6h16"/><path d="M7 12h10"/><path d="M5.5 18h13"/>',
    'aus-rechts': '<path d="M4 6h16"/><path d="M10 12h10"/><path d="M7 18h13"/>',
    'zeilenabstand': '<path d="M11 6h10"/><path d="M11 12h10"/><path d="M11 18h10"/><path d="M5 5v14"/><path d="m2.5 7.5 2.5-2.5 2.5 2.5"/><path d="m2.5 16.5 2.5 2.5 2.5-2.5"/>',
    'tabelle-stil': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" fill="currentColor"/><path d="M3 14.5h18"/><path d="M10 9v11"/>',
    'formen': '<circle cx="7.5" cy="16.5" r="4.5"/><rect x="13.5" y="12.5" width="7.5" height="7.5" rx="1"/><path d="M12 2.5 16.5 10h-9z"/>',
    'formel': '<path d="M2.5 13H5l2.5 7 4-16h10"/><path d="m14.5 11 6 7"/><path d="m20.5 11-6 7"/>',
    'kasten': '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7.5 5v14"/><path d="M11.5 10h6"/><path d="M11.5 14h4"/>',
    'omega': '<path d="M4 20h5v-2.5a7.5 7.5 0 1 1 6 0V20h5"/>',
    'textbaustein': '<path d="M4 6h16"/><path d="M4 12h9"/><path d="M4 18h6"/><path d="M18 14v6"/><path d="M15 17h6"/>',
    'beschriftung': '<rect x="3" y="3" width="18" height="12" rx="2"/><path d="m3 12 4.5-4 4 3.5 3-2.5 6.5 5"/><path d="M6 20h12"/>',
    'master': '<rect x="2.5" y="9" width="14" height="10" rx="1.5"/><path d="M7.5 9V6.5A1.5 1.5 0 0 1 9 5h11a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 20 15h-3.5"/>',
    'folie-nummer': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10.5 10.5 2-1.5v6"/><path d="M10.5 15h4"/>',
    'ausrichten': '<path d="M4 3v18"/><rect x="8" y="5" width="12" height="5" rx="1"/><rect x="8" y="14" width="7" height="5" rx="1"/>',
    'seite-quer': '<rect x="3" y="3" width="7.5" height="10.5" rx="1.5"/><rect x="9" y="15" width="12" height="6.5" rx="1.5"/><path d="M14 4.5a5 5 0 0 1 5 5v2"/><path d="m16.5 9 2.5 2.5L21.5 9"/>',
    'seite-plus': '<path d="M11 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6l5 5v3"/><path d="M13 3v5h5"/><path d="M17.5 14v6"/><path d="M14.5 17h6"/>',
    'kopffuss': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 7.5h14"/><path d="M5 16.5h14"/>',
    'trennung': '<rect x="2.5" y="8" width="6" height="8" rx="1.5"/><path d="M10.5 12h3"/><rect x="15.5" y="8" width="6" height="8" rx="1.5"/>',
    'uebergang': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M11 5v14"/><path d="m14.5 9.5 2.5 2.5-2.5 2.5"/>',
    'animation': '<path d="M2 8h4"/><path d="M2 12h3"/><path d="M2 16h4"/><path d="m15 5 2.2 4.5 4.8.7-3.5 3.4.8 4.9-4.3-2.3-4.3 2.3.8-4.9L8 10.2l4.8-.7z"/>',
    'fussnote': '<path d="M4 8h9"/><path d="M4 13h9"/><path d="M4 18h6"/><path d="M17 6.5 19 5v7"/>',
    'feld': '<rect x="2.5" y="7" width="19" height="10" rx="2.5"/><path d="M7 10.5v3"/>',
    'abc-haken': '<path d="M5 14 10 3l5 11"/><path d="M6.8 10h6.4"/><path d="m11 18 3 3 6.5-6.5"/>',
    'welle': '<path d="M5 7h14"/><path d="M2.5 15c2.4-3.6 4-3.6 6.3 0s4 3.6 6.4 0 4-3.6 6.3 0"/>',
    'globus': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3.2 3 3.2 15 0 18"/><path d="M12 3c-3.2 3-3.2 15 0 18"/>',
    'vergleich': '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/><path d="M5.5 9h2"/><path d="M16.5 9h2"/><path d="M16.5 13h2"/>',
    'lineal': '<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3"/><path d="M10.2 8v4"/><path d="M13.8 8v3"/><path d="M17.5 8v4"/>',
    'abspielen': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="m10.5 7.5 4 2.5-4 2.5z"/><path d="M12 16v4"/><path d="M8 20h8"/>',
    'referent': '<rect x="2.5" y="4" width="13" height="9" rx="1.5"/><path d="M9 13v3"/><path d="M6 16.5h6"/><circle cx="18.5" cy="11" r="2"/><path d="M15 20a3.5 3.5 0 0 1 7 0"/>',
    'folie-runter': '<rect x="2.5" y="3" width="19" height="10" rx="1.5"/><path d="M12 15.5v6"/><path d="m9 18.5 3 3 3-3"/>',
    'folie-hoch': '<rect x="2.5" y="3" width="19" height="10" rx="1.5"/><path d="M12 21.5v-6"/><path d="m9 18.5 3-3 3 3"/>',
    'seite-runter': '<rect x="3" y="3" width="11" height="18" rx="1.5"/><path d="M6 8h5"/><path d="M6 12h5"/><path d="M18.5 8v8"/><path d="m16 13.5 2.5 2.5 2.5-2.5"/>',
    'seite-hoch': '<rect x="3" y="3" width="11" height="18" rx="1.5"/><path d="M6 8h5"/><path d="M6 12h5"/><path d="M18.5 16V8"/><path d="m16 10.5 2.5-2.5 2.5 2.5"/>'
  };
  Object.keys(LUCIDE).forEach(function (n) { LW.glas.symbol(n, LUCIDE[n], 24); });
  Object.keys(EIGEN).forEach(function (n) { LW.glas.symbol(n, EIGEN[n], 24); });
  LW.SYMBOLE_BAND = Object.keys(LUCIDE).concat(Object.keys(EIGEN));
})();

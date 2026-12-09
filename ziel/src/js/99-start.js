/* == 99-start.js: startet das Werkzeug, wenn alle Module geladen sind. Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW;
  function los() { try { LW.start(); } catch (e) { console.error('Start', e); document.body.insertAdjacentText('afterbegin', 'Das Werkzeug konnte nicht starten: ' + e.message); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
})();

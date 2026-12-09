/* 10c-ferne-seiten: Seiten weit ausserhalb des Sichtfelds bekommen die Klasse lw-fern (40-seite.css: content-visibility:auto),
   damit der Browser sie nicht mitrechnet und -malt. Die Seitenmasse bleiben fest, die Bildlaufleiste springt nicht.
   Beim Drucken wird die Klasse überall entfernt und danach neu gesetzt. */
(function () {
  'use strict';
  var LW = window.LW; if (!LW || !window.IntersectionObserver) return;
  var beh = null, beob = null, kinder = null, druckt = false;

  function beiSicht(liste) {
    if (druckt) return;
    for (var i = 0; i < liste.length; i++) {
      var e = liste[i]; if (!e.target.isConnected) continue;
      e.target.classList.toggle('lw-fern', !e.isIntersecting);
    }
  }
  function beobachte(s) { if (s.nodeType === 1 && s.classList.contains('lw-seite')) beob.observe(s); }
  function alleNeu() {   // frische Messung aller Seiten (jede Beobachtung meldet sich einmal von selbst)
    if (!beob || !beh) return;
    beob.disconnect();
    Array.prototype.forEach.call(beh.children, beobachte);
  }
  function einrichten() {
    var b = document.getElementById('lw-seiten');
    if (!b || b === beh) return;
    if (beob) { beob.disconnect(); kinder.disconnect(); }
    beh = b;
    var flaeche = document.getElementById('lw-arbeitsflaeche');
    beob = new IntersectionObserver(beiSicht, { root: flaeche || null, rootMargin: '1500px 0px', threshold: 0 });
    /* nur direkte Kinder (Seiten kommen und gehen), ohne subtree: Änderungen im Seiteninhalt lösen nichts aus */
    kinder = new MutationObserver(function (liste) {
      for (var i = 0; i < liste.length; i++) {
        Array.prototype.forEach.call(liste[i].addedNodes, beobachte);
        Array.prototype.forEach.call(liste[i].removedNodes, function (s) { if (s.nodeType === 1) beob.unobserve(s); });
      }
    });
    kinder.observe(beh, { childList: true });
    alleNeu();
  }
  function ferneAb() {
    if (!beh) return;
    Array.prototype.forEach.call(beh.querySelectorAll('.lw-seite.lw-fern'), function (s) { s.classList.remove('lw-fern'); });
  }
  function vorDruck() { druckt = true; ferneAb(); }
  function nachDruck() { druckt = false; alleNeu(); }

  window.addEventListener('beforeprint', vorDruck);
  window.addEventListener('afterprint', nachDruck);
  if (window.matchMedia) {   // Absicherung, falls die Druck-Ereignisse ausbleiben
    var mq = window.matchMedia('print');
    var stelle = function (e) { if (e.matches) vorDruck(); else if (druckt) nachDruck(); };
    if (mq.addEventListener) mq.addEventListener('change', stelle); else if (mq.addListener) mq.addListener(stelle);
  }
  LW.an('start', einrichten);
  LW.an('doc-geladen', einrichten);
  LW.an('ansicht', function (a) { if (a === 'editor') { einrichten(); alleNeu(); } });
  if (document.readyState !== 'loading') einrichten(); else document.addEventListener('DOMContentLoaded', einrichten);
})();

/* Tivù per LG, Samsung e telefoni Android: accende l'app installata e la tiene aggiornata da sola.
   Nel pacchetto c'e' una copia completa, che parte anche senza sito. Venti secondi dopo l'accensione si guarda se sul sito
   c'e' una versione piu' nuova: si scarica tutta insieme e vale dalla volta dopo. Se una versione scaricata non riesce a
   partire per tre volte si torna alla copia del pacchetto. Reinstallare serve solo se cambia questo file. */
(function () {
  "use strict";
  var QUI = "@VERSIONE@", FILE = ["@FILE@"], SITO = "https://tivuplayer.github.io/", K = "tivu.pacco", P = "tivu.paccoProve", N = "tivu.paccoNo";
  function leggi(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function togli(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function piuNuova(a, b) { a = String(a).split("."); b = String(b).split("."); for (var i = 0; i < 3; i++) { var d = (+a[i] || 0) - (+b[i] || 0); if (d) return d > 0; } return false; }
  var p = leggi(K), prove = leggi(P) || 0;
  if (p && (!p.js || !p.corpo || !piuNuova(p.v, QUI))) { togli(K); togli(P); p = null; }
  if (p && prove >= 3) { scrivi(N, p.v); togli(K); togli(P); p = null; }
  function copione(o) { var s = document.createElement("script"); if (o.src) { s.src = o.src; s.async = false; } else s.text = o.testo; document.head.appendChild(s); }
  if (p) {
    scrivi(P, prove + 1); var l = document.querySelector('link[rel="stylesheet"]'); if (l) l.parentNode.removeChild(l);
    var st = document.createElement("style"); st.textContent = p.css; document.head.appendChild(st); document.body.innerHTML = p.corpo;
    for (var i = 0; i < p.js.length; i++) copione({ testo: p.js[i] });
    var iv = setInterval(function () { if (window.T && window.T.dati && window.T.dati.canali.length && window.T.lettore.canale) { clearInterval(iv); setTimeout(function () { togli(P); }, 5000); } }, 1000);
  } else for (var j = 0; j < FILE.length; j++) copione({ src: FILE[j] });

  function prendi(u, ok) { var x = new XMLHttpRequest(); x.open("GET", SITO + u + (u.indexOf("?") < 0 ? "?t=" : "&t=") + Date.now(), true); x.timeout = 20000; x.onload = function () { if (x.status === 200 && x.responseText) ok(x.responseText); }; x.send(); }
  function cerca() {
    prendi("app/base.js", function (base) {
      var v = (/versione: "([\d.]+)"/.exec(base) || [])[1]; if (!v || !piuNuova(v, p ? p.v : QUI) || leggi(N) === v) return;
      prendi("index.html", function (h) {
        var js = [], css = (/<link rel="stylesheet" href="([^"]+)"/.exec(h) || [])[1], corpo = (/<body[^>]*>([\s\S]*)<\/body>/.exec(h) || [])[1], r = /<script defer src="([^"]+)"/g, m; while ((m = r.exec(h))) js.push(m[1]);
        if (!css || !corpo || js.length < 5) return; var testi = {}, tutti = js.concat(css), mancano = tutti.length;
        tutti.forEach(function (f) { prendi(f, function (t) {
          testi[f] = t; if (--mancano) return; var b = testi["app/base.js"] || ""; if (b.indexOf('versione: "' + v + '"') < 0) return;   // pubblicazione a meta': si riprova la volta dopo
          togli(P); scrivi(K, { v: v, corpo: corpo, css: testi[css], js: js.map(function (x) { return testi[x]; }) });
        }); });
      });
    });
  }
  setTimeout(cerca, window.TIVU_CERCA_DOPO || 20000);
})();

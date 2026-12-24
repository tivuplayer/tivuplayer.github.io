/* Tivù Player - accensione: prima il canale, poi tutto il resto. */
(function () {
  "use strict";
  const T = window.T, D = T.dati, L = T.lettore, S = T.schermo, G = T.guida, mem = T.mem;
  T.registraTasti(); S.misura(); L.avvia();
  // il browser del televisore a volte consegna i tasti con calma: glieli si chiede per qualche secondo
  if (T.inTv() && !T.app) { let n = 0; S.fuoco(); const iv = setInterval(() => { S.fuoco(); if (++n > 15) clearInterval(iv); }, 500); } else { const b = T.$("fuoco"); if (b) b.parentNode.removeChild(b); }
  function parti() {
    if (!D.giro.length) throw new Error("nessun canale");
    const p = T.param.canale, chiesto = p && (D.numero(+p) || D.perChiave[T.chiave(p)]);
    let c = chiesto || D.perChiave[mem.leggi("v3.ultimo", "")] || D.numero(1) || D.giro[0];
    S.vai(c, { subito: true }); setTimeout(S.misura, 0);
    // il resto non deve rubare tempo al primo canale
    let fatto = false; const resto = () => {
      if (fatto) return; fatto = true; G.carica(); D.caricaLoghi(); D.caricaStato(); D.caricaConsigli();
      if (D.propria && !mem.leggi("v3.chiesto", false)) setTimeout(() => { if (!S.pila.length) T.menu.regione(true); }, 2500); else if (D.propria && !mem.leggi("v3.sintoniaChiesta", false)) setTimeout(T.sintonia.chiedi, 6000);
      if (!T.inTv() && !T.app) T.copione("app/trasmetti.js").catch(() => {});
      try { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js"); } catch (e) {}
    };
    T.su("parte", () => setTimeout(resto, 300)); setTimeout(resto, 2500);
  }
  function guasto() {
    T.di("stato", { s: "errore", errore: { tipo: "rete" } }); T.$("sTitolo").textContent = "Non riesco a caricare i canali"; T.$("sTesto").textContent = "Controlla la connessione. Riprovo da solo.";
    setTimeout(() => D.avvia().then(parti).catch(guasto), 6000);
  }
  D.avvia().then(parti).catch(e => { if (e && e.message !== "lista" && e.message !== "nessun canale") setTimeout(() => { throw e; }, 0); guasto(); });
  // la guida si tiene aggiornata da sola anche se la TV resta accesa per giorni
  setInterval(() => { if (!document.hidden && navigator.onLine !== false) { G.carica(); D.caricaStato(); } }, 20 * 60000);
})();

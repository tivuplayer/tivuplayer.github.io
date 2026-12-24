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
      if (!T.inTv() && !T.app && !T.guscio) T.copione("app/trasmetti.js").catch(() => {});
      try { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js"); } catch (e) {}
    };
    T.su("parte", () => setTimeout(resto, 300)); setTimeout(resto, 2500);
  }
  function guasto() {
    T.di("stato", { s: "errore", errore: { tipo: "rete" } }); T.$("sTitolo").textContent = "Non riesco a caricare i canali"; T.$("sTesto").textContent = "Controlla la connessione. Riprovo da solo.";
    setTimeout(() => D.avvia().then(parti).catch(guasto), 6000);
  }
  D.avvia().then(parti).catch(e => { if (e && e.message !== "lista" && e.message !== "nessun canale") setTimeout(() => { throw e; }, 0); guasto(); });
  // ---------- versione nuova ----------
  // La copia salvata si aggiorna da sola ma vale dalla pagina dopo, e il browser di molti televisori riprende la pagina di ieri
  // senza ricaricarla. Qui ci si accorge della versione nuova e, quando e' scaricata tutta, ci si passa senza disturbare: subito se
  // il televisore e' appena acceso e nessuno ha premuto niente, altrimenti al ritorno dallo standby o da un'altra app, o dal menu.
  const N = T.nuova = { v: "" }, nata = Date.now(); let toccato = false, vista = 0, via = 0;
  ["keydown", "pointerdown", "touchstart"].forEach(e => document.addEventListener(e, () => { toccato = true; }, true));
  const num = v => String(v).split(".").reduce((a, x) => a * 1000 + (+x || 0), 0), quale = t => (/versione: "([\d.]+)"/.exec(t || "") || [])[1] || "0";
  const gia = () => { try { return sessionStorage.getItem("tivu.passata") === N.v; } catch (e) { return true; } };   // una volta sola per versione: mai in tondo
  N.passa = () => { try { sessionStorage.setItem("tivu.passata", N.v); } catch (e) {} location.reload(); };
  function pronta(v) {
    if (N.v) return; N.v = v;
    if (T.piatta.tv && !toccato && !S.pila.length && !document.hidden && Date.now() - nata < 9e4 && !gia()) return N.passa();
    if (T.inTv() && !gia()) T.avviso("Tivù " + v + " è pronta: Menu, Aggiorna Tivù", 7000);
  }
  N.cerca = () => {
    if (T.sede || N.v || navigator.onLine === false || Date.now() - vista < 6e4) return; vista = Date.now();
    T.prendi("app/base.js?t=" + Date.now()).then(r => {
      const v = r.ok ? quale(r.testo) : "0"; if (num(v) <= num(T.versione)) return;
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller; if (!sw || !window.caches) return pronta(v);
      let n = 0; const chiedi = () => sw.postMessage({ t: "aggiorna" }); chiedi();
      const iv = setInterval(() => { if (++n > 40) return clearInterval(iv); if (n % 12 === 0) chiedi(); caches.match("./app/base.js").then(x => x ? x.text() : "").then(t => { if (num(quale(t)) >= num(v)) { clearInterval(iv); pronta(quale(t)); } }).catch(() => clearInterval(iv)); }, 1500);
    });
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { via = Date.now(); return; } if (!via || Date.now() - via < 6e4) return; via = 0;
    if (N.v && !gia() && (T.inTv() || !L.partito)) N.passa(); else N.cerca();
  });
  const accendi = S.accendi; S.accendi = () => { if (N.v && !gia()) N.passa(); else accendi(); };
  setTimeout(N.cerca, 12000);
  // la guida si tiene aggiornata da sola anche se la TV resta accesa per giorni
  setInterval(() => { if (!document.hidden && navigator.onLine !== false) { G.carica(); D.caricaStato(); N.cerca(); } }, 20 * 60000);
})();

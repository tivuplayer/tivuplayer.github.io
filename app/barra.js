/* Tivù Player - la barra del tempo: si sceglie un punto qualsiasi della trasmissione, fin dove il canale lo permette.
   Televisore: freccia su dai comandi, sinistra e destra per spostarsi (tenendo premuto si corre), OK per andarci. Mouse e dito: si clicca o si trascina.
   La barra copre il programma in onda e un pezzetto prima: la guida sbaglia spesso di qualche minuto, e l'inizio vero puo' essere li'.
   Con le frecce si va anche piu' indietro, nei programmi precedenti. I tempi sono in minuti, come nella guida. */
(function () {
  "use strict";
  const T = window.T, $ = T.$, S = T.schermo, L = T.lettore, G = T.guida, B = T.barra = { cur: null };
  const PRIMA = S.PRIMA, box = $("scorri"), pista = $("rPista");
  let anc = null, tieni = null, va = null, dito = false, sopra = null, prof = null, passi = 0, tP = 0, tC = 0, tV = 0;
  const margine = p => T.dentro(p[1] / 4, 5, PRIMA);

  // cosa copre la barra, dov'e' chi guarda e fin dove si puo' andare. Niente se il canale non torna indietro
  B.arco = () => {
    const c = S.canale; if (!c || L.canale !== c || (T.trasmetti && T.trasmetti.attiva) || L.registrato()) return null;
    const ora = T.adessoMin(), f = L.finestra(); if (f) tieni = { c: c, sec: f.fine - f.inizio - 3 }; else if (L.partito && !L.dietro() && S.passatoSec(c) >= 60) tieni = { c: c, sec: 0 };   // il lettore del televisore a volte non dice niente, ma il passato c'e' (La7)
    else if (!tieni || tieni.c !== c || !(va || L.dietro())) return null;   // mentre si salta la barra resta dov'e'
    const sec = Math.max(tieni.sec, S.passatoSec(c)); if (sec < 60) return null;
    const vecchio = ora - sec / 60, vista = B.cur != null ? B.cur : va ? va.min : ora - (S.ritardo || 0) / 60;
    let p = anc && anc.c === c ? anc.p : null; if (!p || vista < p[0] - margine(p) || vista >= p[0] + p[1]) p = G.ora(c, vista).p; anc = { c: c, p: p };
    const da = p ? vecchio < p[0] ? Math.max(vecchio, p[0] - margine(p)) : p[0] : vecchio, a = p ? p[0] + p[1] : ora;
    return { c: c, p: p, ora: ora, vista: vista, vecchio: vecchio, da: da, a: a, min: Math.max(da, vecchio), max: Math.min(a, ora) };
  };
  // il programma del punto scelto, anche se la guida lo fa cominciare un po' dopo
  B.oraProg = () => B.cur == null ? null : anc && anc.p ? Math.max(B.cur, anc.p[0]) : B.cur;

  const quanto = m => m < 0.34 ? "in diretta" : m < 1 ? "meno di un minuto fa" : m < 60 ? Math.round(m) + " min fa" : Math.floor(m / 60) + " h " + T.due(Math.floor(m % 60)) + " min fa";
  const metti = (e, x, l) => { e.style.left = x + "%"; if (l != null) e.style.width = Math.max(0, l) + "%"; };
  B.disegna = () => {
    const f = $("fascia"), a = (!T.inTv() || S.aperta) && !f.hidden ? B.arco() : null; box.hidden = !a; if (a) { if (!f.hasAttribute("data-scorri")) segna(); f.setAttribute("data-scorri", "1"); } else { f.removeAttribute("data-scorri"); if (B.cur != null) B.cur = null, segna(); return; }
    const x = m => T.dentro((m - a.da) / (a.a - a.da) * 100, 0, 100), z = x(a.min), v = x(a.vista), n = B.cur != null ? a.vista : sopra;
    metti($("rZona"), z, x(a.max) - z); metti($("rVisto"), z, v - z); metti($("rPomo"), v); $("rInizio").hidden = !(a.p && a.da < a.p[0]); if (a.p) metti($("rInizio"), x(a.p[0]));
    $("rDa").textContent = T.oraMin(a.da); $("rA").textContent = a.p ? T.oraMin(a.a) : "Adesso";
    const b = $("rNuvola"); b.hidden = n == null; if (n != null) {
      const q = quanto(a.ora - n), t = T.oraMin(n) + (a.p && Math.abs(n - a.p[0]) < 0.26 ? "  inizio in guida" : ""); if (b._t !== t + q) { b._t = t + q; T.metti(b, [T.el("b", "", t), T.el("span", "", q)]); }
      const w = pista.offsetWidth, m = b.offsetWidth / 2 + 1, c = x(n) / 100 * w; b.style.left = T.dentro(c, m, Math.max(m, w - m)) + "px";
    }
    box.setAttribute("aria-valuetext", T.oraMin(a.vista) + ", " + quanto(a.ora - a.vista));
  };
  function segna() { const f = $("fascia"); f.className = f.className.replace(" su-barra", "") + (B.cur != null && T.inTv() ? " su-barra" : ""); const a = $("rAiuto"); a.hidden = !T.inTv(); if (!a.hidden) a.textContent = B.cur != null ? "Sinistra e destra per spostarti, OK per andarci" : "Freccia su: scegli il punto"; }
  const ridisegna = () => { segna(); S.aggiorna(); };

  // si guarda quanto passato c'e' oltre l'inizio del programma, per chi vuole andare ancora piu' indietro
  function approfondisci(a) {
    if (prof && prof.c === a.c && Date.now() - prof.t < 6e5) return; prof = { c: a.c, t: Date.now() }; const sec = Math.min(6 * 3600, ((a.p ? a.ora - a.p[0] : 0) + 180) * 60);
    L.quanto(a.c, sec).then(q => { if (S.canale !== a.c || !q) return; S.notaPassato(a.c, q.sec, sec); if (B.cur != null) ridisegna(); });
  }

  // ---------- andare in un punto ----------
  B.vai = min => {
    const a = B.arco(), c = S.canale; B.cur = null; if (!a) return ridisegna(); min = T.dentro(min, a.vecchio, a.ora); const sec = (a.ora - min) * 60, p = a.p;
    if (sec < 20) { if (S.ritardo || L.dietro()) S.inDiretta(true); return ridisegna(); }
    S.riparti(p && min < p[0] ? p : null); if (L.inPausa()) L.pausa(false); const f = L.finestra(), n = ++tV;
    if (f && f.fine - sec > f.inizio + 1) { L.vaiA(f.fine - sec); L.aggiusta(c, sec, 2); S.ritardo = sec; return ridisegna(); }
    va = { c: c, min: min }; ridisegna();
    L.indietro(c, sec).then(si => { if (n !== tV || S.canale !== c) return; va = null; if (si < 0) return ridisegna();   // nel frattempo si e' chiesto altro
      S.tempo(); if (!si) { S.notaPassato(c, 0, 0); T.avviso("Adesso non riesco a tornare indietro su " + c.nome); } else if (si < sec - 45) T.avviso("Più indietro non si può: riparto da " + Math.floor(si / 60) + " minuti fa", 4500); ridisegna(); });
  };
  T.su("parte", () => { if (va) { va = null; ridisegna(); } });
  T.su("canale", () => { va = null; tV++; if (B.cur != null) { B.cur = null; segna(); } });

  // ---------- telecomando ----------
  B.entra = () => { const a = B.arco(); if (!a) return false; clearTimeout(tC); B.cur = a.vista; passi = 0; approfondisci(a); ridisegna(); return true; };
  B.annulla = () => { clearTimeout(tC); if (B.cur == null || dito) return false; B.cur = null; ridisegna(); return true; };
  B.conferma = () => { clearTimeout(tC); const m = B.cur; if (m == null) return; B.vai(m); if (T.inTv()) tC = setTimeout(() => { if (B.cur == null && S.aperta) S.nascondi(); }, 3500); };
  B.muovi = d => {
    const a = B.arco(); if (!a || B.cur == null) return; const t = Date.now(); passi = t - tP < 350 ? passi + 1 : 0; tP = t;
    let m = B.cur + d * (passi < 4 ? 0.5 : passi < 10 ? 1 : passi < 20 ? 2 : 5); if (a.p && (B.cur - a.p[0]) * (m - a.p[0]) < 0) m = a.p[0];   // ci si ferma sull'inizio
    if (a.ora - m < 0.34) m = a.ora; B.cur = T.dentro(m, a.vecchio + 0.1, a.ora); ridisegna();
  };
  // avanti veloce e indietro del telecomando: si sceglie il punto e si parte da soli appena ci si ferma
  B.corri = d => { if (!B.arco()) return false; if (!S.aperta) S.dettagli(); if (B.cur == null && !B.entra()) return false; B.muovi(d); clearTimeout(tC); tC = setTimeout(B.conferma, 1100); return true; };
  B.tasto = k => {
    if (k !== "riavvolgi" && k !== "avanti") clearTimeout(tC); if (B.cur == null) return k === "su" && S.aperta && B.entra();
    if (k === "sx" || k === "dx") { B.muovi(k === "dx" ? 1 : -1); return true; } if (k === "ok" || k === "play" || k === "playpausa") { B.conferma(); return true; }
    if (k === "giu") return B.annulla(); return k === "su";
  };

  // ---------- mouse e dito ----------
  const punto = x => { const a = B.arco(); if (!a) return null; const r = pista.getBoundingClientRect(), m = a.da + (x - r.left) / r.width * (a.a - a.da), q = a.p && Math.abs(m - a.p[0]) / (a.a - a.da) * r.width < 7 ? a.p[0] : m; return T.dentro(q, a.min, a.max); };
  const giu = x => { const m = punto(x); if (m == null) return false; const a = B.arco(); clearTimeout(tC); dito = true; sopra = null; B.cur = m; approfondisci(a); S.tieniSu(); B.disegna(); return true; };
  const sposta = x => { if (!dito) return; const m = punto(x); if (m == null) return; B.cur = m; S.tieniSu(); B.disegna(); };
  const su = vale => { if (!dito) return; dito = false; const m = B.cur; S.tieniSu(); if (vale && m != null) B.vai(m); else { B.cur = null; ridisegna(); } };
  let toccata = 0;
  box.addEventListener("mousedown", e => { if (e.button || Date.now() - toccata < 800 || !giu(e.clientX)) return; e.preventDefault(); const m = x => sposta(x.clientX), f = () => { document.removeEventListener("mousemove", m); document.removeEventListener("mouseup", f); su(true); }; document.addEventListener("mousemove", m); document.addEventListener("mouseup", f); });
  box.addEventListener("mousemove", e => { if (dito || Date.now() - toccata < 800) return; sopra = punto(e.clientX); B.disegna(); }); box.addEventListener("mouseleave", () => { sopra = null; if (!dito) B.disegna(); });
  box.addEventListener("click", e => { e.stopPropagation(); });
  box.addEventListener("touchstart", e => { toccata = Date.now(); if (e.touches.length === 1 && giu(e.touches[0].clientX) && e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
  box.addEventListener("touchmove", e => { sposta(e.touches[0].clientX); if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });
  box.addEventListener("touchend", e => { toccata = Date.now(); if (e.cancelable) e.preventDefault(); e.stopPropagation(); su(true); }, { passive: false }); box.addEventListener("touchcancel", () => su(false));
})();

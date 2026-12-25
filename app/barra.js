/* Tivù Player - la barra del tempo: si sceglie un punto qualsiasi della trasmissione, fin dove il canale lo permette.
   Televisore: freccia su dai comandi, poi sinistra e destra: 5 secondi a tocco, tenendo premuto si corre. Mouse e dito: si clicca o si trascina.
   La barra copre il programma in onda e un pezzetto prima: la guida sbaglia spesso di qualche minuto, e l'inizio vero puo' essere li'.
   Con le frecce si va anche piu' indietro, nei programmi precedenti. I tempi sono in minuti, come nella guida. */
(function () {
  "use strict";
  const T = window.T, $ = T.$, S = T.schermo, L = T.lettore, G = T.guida, B = T.barra = { cur: null, attiva: false, spostato: false };
  const PRIMA = S.PRIMA, box = $("scorri"), pista = $("rPista");
  let anc = null, tieni = null, va = null, dito = false, sopra = null, prof = null, tP = 0, tC = 0, tV = 0, partenza = 0, premuto = false, raffica = 0, verso = 0, tieniDa = 0, resto = 0, fermo = 0, veloce = false;
  const esci = () => { B.attiva = false; B.cur = null; veloce = false; };
  const margine = p => T.dentro(p[1] / 4, 5, PRIMA);

  // cosa copre la barra, dov'e' chi guarda e fin dove si puo' andare. Niente se il canale non torna indietro
  B.arco = () => {
    const c = S.canale; if (!c || L.canale !== c || (T.trasmetti && T.trasmetti.attiva) || L.registrato()) return null;
    const ora = T.adessoMin(), f = L.finestra(); if (f) tieni = { c: c, sec: f.fine - f.inizio - 3 }; else if (L.partito && !L.dietro() && S.passatoSec(c) >= 60) tieni = { c: c, sec: 0 };   // il lettore del televisore a volte non dice niente, ma il passato c'e' (La7)
    else if (!tieni || tieni.c !== c || !(va || L.dietro())) return null;   // mentre si salta la barra resta dov'e'
    const sec = Math.max(tieni.sec, S.passatoSec(c)); if (sec < 60) return null;
    const vecchio = ora - sec / 60, vista = B.cur != null ? B.cur : va ? va.min : ora - (B.spostato && f ? f.ritardo : S.ritardo || 0) / 60;
    let p = anc && anc.c === c ? anc.p : null; if (!p || vista < p[0] - margine(p) || vista >= p[0] + p[1]) p = G.ora(c, vista).p; anc = { c: c, p: p };
    const da = p ? vecchio < p[0] ? Math.max(vecchio, p[0] - margine(p)) : p[0] : vecchio, a = p ? p[0] + p[1] : ora;
    return { c: c, p: p, ora: ora, vista: vista, vecchio: vecchio, da: da, a: a, min: Math.max(da, vecchio), max: Math.min(a, ora) };
  };
  // il programma del punto scelto, anche se la guida lo fa cominciare un po' dopo
  B.oraProg = () => B.cur == null ? null : anc && anc.p ? Math.max(B.cur, anc.p[0]) : B.cur;

  const quanto = m => m < 0.34 ? "in diretta" : m < 1 ? "meno di un minuto fa" : m < 60 ? Math.round(m) + " min fa" : Math.floor(m / 60) + " h " + T.due(Math.floor(m % 60)) + " min fa";
  const metti = (e, x, l) => { e.style.left = x + "%"; if (l != null) e.style.width = Math.max(0, l) + "%"; };
  B.disegna = () => {
    const f = $("fascia"), a = (!T.inTv() || S.aperta) && !f.hidden ? B.arco() : null; box.hidden = !a; if (a) { if (!f.hasAttribute("data-scorri")) segna(); f.setAttribute("data-scorri", "1"); } else { f.removeAttribute("data-scorri"); if (B.cur != null || B.attiva) esci(), segna(); return; }
    const x = m => T.dentro((m - a.da) / (a.a - a.da) * 100, 0, 100), z = x(a.min), v = x(a.vista), n = B.cur != null || B.attiva ? a.vista : sopra;
    metti($("rZona"), z, x(a.max) - z); metti($("rVisto"), z, v - z); metti($("rPomo"), v); $("rInizio").hidden = !(a.p && a.da < a.p[0]); if (a.p) metti($("rInizio"), x(a.p[0]));
    $("rDa").textContent = T.oraMin(a.da); $("rA").textContent = a.p ? T.oraMin(a.a) : "Adesso";
    const b = $("rNuvola"); b.hidden = n == null; if (n != null) {
      const d = B.attiva && B.cur != null ? Math.round((B.cur - partenza) * 60) : 0, s = Math.round((a.ora - n) * 60), q = d && Math.abs(d) < 60 && s > 2 ? Math.abs(d) + " secondi " + (d < 0 ? "indietro" : "avanti") : (d || B.spostato) && s < 60 ? s < 3 ? "in diretta" : s + " secondi fa" : quanto(a.ora - n);
      const t = T.oraMin(n) + (B.attiva ? ":" + T.due((Math.floor(n * 60 + 0.01) % 60 + 60) % 60) : "") + (a.p && Math.abs(n - a.p[0]) < 0.26 ? "  inizio in guida" : ""); if (b._t !== t + q) { b._t = t + q; T.metti(b, [T.el("b", "", t), T.el("span", "", q)]); }
      const w = pista.offsetWidth, m = b.offsetWidth / 2 + 1, c = x(n) / 100 * w; b.style.left = T.dentro(c, m, Math.max(m, w - m)) + "px";
    }
    box.setAttribute("aria-valuetext", T.oraMin(a.vista) + ", " + quanto(a.ora - a.vista));
  };
  function segna() { const f = $("fascia"); f.className = f.className.replace(" su-barra", "") + (B.attiva && T.inTv() ? " su-barra" : ""); const a = $("rAiuto"); a.hidden = !T.inTv(); if (!a.hidden) a.textContent = B.attiva ? "Sinistra e destra: 5 secondi. Tieni premuto per correre" : "Freccia su: scegli il punto"; }
  const ridisegna = () => { segna(); S.aggiorna(); };

  // si guarda quanto passato c'e' oltre l'inizio del programma, per chi vuole andare ancora piu' indietro
  function approfondisci(a) {
    if (prof && prof.c === a.c && Date.now() - prof.t < 6e5) return; prof = { c: a.c, t: Date.now() }; const sec = Math.min(6 * 3600, ((a.p ? a.ora - a.p[0] : 0) + 180) * 60);
    L.quanto(a.c, sec).then(q => { if (S.canale !== a.c || !q) return; S.notaPassato(a.c, q.sec, sec); if (B.cur != null) ridisegna(); });
  }

  // ---------- andare in un punto ----------
  // «d»: di quanti secondi ci si sposta da dove si guarda; dentro la memoria del lettore il salto e' esatto
  B.vai = (min, d) => {
    const a = B.arco(), c = S.canale; B.cur = null; if (!a) return ridisegna(); min = T.dentro(min, a.vecchio, a.ora); let sec = (a.ora - min) * 60; const p = a.p, f0 = d && !va ? L.finestra() : null;
    if (sec < 20 && !(d < 0) && !(f0 && f0.pos + d < f0.fine - 1)) { if (S.ritardo || L.dietro() || B.spostato) S.inDiretta(true); return ridisegna(); }
    S.riparti(p && min < p[0] ? p : null); if (L.inPausa()) L.pausa(false); const f = L.finestra(), n = ++tV; B.spostato = true;
    if (f0 && (d > 0 || f0.pos + d > f0.inizio + L.margine())) { L.vaiA(f0.pos + d); if (Math.abs(d) > 120) L.aggiusta(c, sec, 2); S.tempo(); return ridisegna(); }
    if (f0) {   // oltre la memoria del lettore: i secondi si contano dalla fine vera della lista, cosi' si riapre gia' nel punto giusto. Se il canale non conserva di piu' ci si ferma dove comincia
      const oltre = f0.ritardo - d + Math.max(0, L.bordo() - f0.fine); if (Math.abs(d) <= 120) { if (S.passatoSec(c) < Math.max(oltre + 15, L.bordo() - f0.inizio + 30)) {   /* se in piu' c'e' solo qualche pezzo non vale la pena di riaprire */ if (f0.pos > f0.inizio + L.margine() + 1) L.vaiA(f0.inizio); S.tempo(); T.avviso("Più indietro non si può su " + c.nome); return ridisegna(); } sec = oltre; }
    }
    if (d < 0) sec = Math.max(sec, 30);   // senza memoria si riapre il canale: proprio sul filo della diretta i pezzi non ci sono ancora
    if (f && f.fine - sec > f.inizio + 1) { L.vaiA(f.fine - sec); L.aggiusta(c, sec, 2); S.ritardo = sec; return ridisegna(); }
    va = { c: c, min: min }; ridisegna();
    L.indietro(c, sec).then(si => { if (n !== tV || S.canale !== c) return; va = null; if (si > 0 && f0 && Math.abs(d) <= 120) L.aggiusta(c, f0.ritardo - d, 1, 4); if (si < 0) return ridisegna();   // nel frattempo si e' chiesto altro
      S.tempo(); if (!si) { S.notaPassato(c, 0, 0); T.avviso("Adesso non riesco a tornare indietro su " + c.nome); } else if (si < sec - 45) T.avviso("Più indietro non si può: riparto da " + Math.floor(si / 60) + " minuti fa", 4500); ridisegna(); });
  };
  T.su("parte", () => { if (va) { va = null; ridisegna(); } });
  T.su("canale", () => { va = null; tV++; B.spostato = false; if (B.cur != null || B.attiva) { clearTimeout(tC); esci(); segna(); } });

  // ---------- telecomando ----------
  // Un tocco vale 5 secondi esatti; tenendo premuto si corre, sempre piu' svelti. Appena ci si ferma il video va li' da solo.
  // Si resta sulla barra, cosi' si continua a saltare; se non si tocca piu' niente si chiude.
  B.entra = () => { const a = B.arco(); if (!a) return false; clearTimeout(tC); B.attiva = true; B.cur = null; approfondisci(a); ridisegna(); return true; };
  B.annulla = () => { clearTimeout(tC); if (!B.attiva || dito) return false; const v = veloce; esci(); ridisegna(); if (v) S.nascondi(); return true; };
  const chiudi = () => { clearTimeout(tC); tC = setTimeout(() => { if (B.attiva && B.cur == null && S.aperta && !L.inPausa()) { esci(); S.nascondi(); } }, 5000); };
  B.conferma = () => { clearTimeout(tC); const m = B.cur; if (m == null) return; B.vai(m, (m - partenza) * 60); if (T.inTv()) chiudi(); };
  document.addEventListener("keyup", () => { premuto = false; }, true);
  B.muovi = d => {
    const a = B.arco(); if (!a || !B.attiva) return; const t = Date.now(), dt = t - tP, fitti = dt < 170 ? raffica + 1 : 0;
    const corre = dt < 700 && verso === d && (premuto || fitti > 6); raffica = fitti; premuto = true; tP = t; if (!corre) { tieniDa = t; resto = 0; } verso = d;   // certi telecomandi, tenuti premuti, mandano tante pressioni staccate
    clearTimeout(tC); tC = setTimeout(B.conferma, 800); if (t < fermo && corre) return; if (B.cur == null) partenza = B.cur = a.vista;
    let s = 5; if (corre) { const h = t - tieniDa; resto += (h < 1000 ? 30 : h < 2500 ? 90 : h < 5000 ? 300 : 900) * Math.min(dt, 250) / 1000; s = Math.floor(resto / 5) * 5; resto -= s; if (!s) return; }
    let m = B.cur + d * s / 60; if (corre && a.p && (B.cur - a.p[0]) * (m - a.p[0]) < 0) { m = a.p[0]; fermo = t + 700; }   // correndo ci si ferma sull'inizio
    B.cur = T.dentro(m, Math.min(B.cur, a.vecchio + 0.1), a.ora); ridisegna();
  };
  // senza passare dalla barra: i tasti avanti e indietro, e le frecce quando si e' in pausa o indietro nel tempo
  B.corri = d => { if (!B.arco()) return false; if (!B.attiva) { const era = S.aperta; if (!era) S.dettagli(); if (!B.entra()) return false; veloce = !era; } B.muovi(d); return true; };
  B.fuori = () => L.inPausa() || L.dietro() || B.spostato || S.ritardo > 60;
  B.tasto = k => {
    if (!B.attiva) return k === "su" && S.aperta && B.entra();
    if (k === "sx" || k === "dx") { B.muovi(k === "dx" ? 1 : -1); return true; } if (k === "riavvolgi" || k === "avanti") return false;
    if (k === "ok" || k === "play" || k === "playpausa") { if (B.cur != null) B.conferma(); else { L.pausa(k === "play" ? false : undefined); S.tempo(); S.azioni(); chiudi(); } return true; }
    if (k === "giu") return B.annulla(); if (k === "su") return true; clearTimeout(tC); return false;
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

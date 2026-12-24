/* Tivù Player - la sintonia: quali canali si vedono davvero da qui, con questa rete e questo apparecchio.
   Come un televisore: la prima volta si cercano i canali, chi non c'e' resta fuori dall'elenco.
   Due passaggi: prima si bussa agli indirizzi, tanti insieme, senza toccare il video; poi i pochi che un sito non puo'
   leggere (la Rai, per esempio) si aprono uno per uno col lettore dell'apparecchio, che e' l'unico a poter rispondere.
   Il primo passaggio si ripete anche da solo, una volta al giorno, in silenzio. */
(function () {
  "use strict";
  const T = window.T, $ = T.$, D = T.dati, L = T.lettore, S = T.schermo, mem = T.mem;
  const Z = T.sintonia = { el: $("sintonia"), lavora: false }; let giro = 0;

  // ---------- bussare a un indirizzo ----------
  // si = trasmette e si puo' leggere; no = risponde che non c'e'; tardi = non risponde in tempo;
  // boh = non si fa leggere da noi: lo puo' dire solo il lettore dell'apparecchio
  const esito = r => r.stato === 404 || r.stato === 410 || r.stato >= 500 ? "no" : r.tardi ? "tardi" : "boh";
  const righe = t => t.split(/\r?\n/).map(x => x.trim()).filter(x => x && x[0] !== "#"), da = (u, r) => { try { return new URL(u, r.url).href; } catch (e) { return ""; } };
  function lista(u, giu) {
    return T.prendi(u, { ms: 9000 }).then(r => {
      if (!r.ok) return esito(r); if (!/#EXTM3U/.test(r.testo || "")) return "boh"; const l = righe(r.testo); if (!l.length) return "no";
      if (/#EXT-X-STREAM-INF/.test(r.testo)) return giu ? "boh" : lista(da(l[0], r), true);
      const x = da(l[l.length - 1], r); return T.bussa(x).then(p => p.ok ? "si" : esito(p));
    });
  }
  function bussa(p) {
    const k = p.e === "app" ? L.tipo(p.url) : p.e; if (k === "hls") return lista(p.url);
    if (k === "dash") return T.prendi(p.url, { ms: 9000 }).then(r => r.ok ? (/<MPD/.test(r.testo || "") ? "si" : "boh") : esito(r));
    if (k === "ts" || (k === "file" && p.e === "app")) return T.bussa(p.url).then(r => r.ok ? "si" : esito(r)); return Promise.resolve("boh");
  }
  // un canale: basta una fonte buona. Se non e' la prima ci si ricorda qual e', cosi' poi parte al primo colpo
  function canale(c) {
    const passi = L.scaletta(c), vie = []; passi.forEach(p => { if (!vie.some(x => x.url === p.url && (x.e === "hls" || p.e === "nativo"))) vie.push(p); });
    let boh = false, tardi = false, i = 0; const avanti = () => {
      if (i >= vie.length) { const n = T.app ? passi : passi.filter(p => p.e === "nativo"); return { c: c, s: (boh || tardi) && n.length ? "boh" : tardi ? "tardi" : "no", passi: n }; }
      const p = vie[i++]; return (p.e === "nativo" ? Promise.resolve("boh") : bussa(p)).then(r => {
        if (r === "si") { if (i > 1) { const v = mem.leggi("v3.strade", {}); v[c.k] = { e: p.e, u: p.fonte }; mem.scrivi("v3.strade", v); } return { c: c, s: "si" }; }
        if (r === "boh") boh = true; if (r === "tardi") tardi = true; return avanti();
      });
    }; return avanti();
  }
  function insieme(l, quanti, mio, visto, pausa) {   // «quanti» alla volta; una sintonia nuova ferma quella vecchia
    const coda = l.slice(), uno = () => { if (mio !== giro || !coda.length) return Promise.resolve(); const c = coda.shift(); return canale(c).catch(() => ({ c: c, s: "boh", passi: [] })).then(r => { if (mio === giro) visto(r); return pausa ? T.dopo(pausa) : 0; }).then(uno); };
    const p = []; for (let i = 0; i < quanti; i++) p.push(uno()); return Promise.all(p);
  }
  const daCercare = () => D.canali.filter(c => D.nascosti.indexOf(c.k) < 0);

  // ---------- da sola, in silenzio, mentre guardi ----------
  Z.piano = () => {
    if (Z.lavora || !D.propria || document.hidden || navigator.onLine === false || Date.now() - mem.leggi("v3.sintonia", 0) < 24 * 36e5) return; const n = navigator.connection;
    if (T.cfg.qualita === "risparmio" || (n && (n.saveData || /2g|^3g/.test(n.effectiveType || "")))) return;
    const mio = ++giro, l = daCercare(), r = {}; let si = 0, tot = 0;
    insieme(l, 2, mio, x => { tot++; if (x.s === "si") { si++; r[x.c.k] = true; } else if (x.s === "no") r[x.c.k] = false; }, 250).then(() => {
      if (mio !== giro || si < tot * .25) return;   // quasi niente risponde: e' la rete di casa, non i canali
      mem.scrivi("v3.sintonia", Date.now()); D.sintonizzati(r, false);
    });
  };

  // ---------- davanti a te, con la barra che avanza ----------
  let bottoni = [], qui = 0, chiusa = null;
  const azioni = l => { bottoni = l; qui = 0; disegna(); }, disegna = () => T.metti($("zAzioni"), bottoni.map((b, i) => { const e = T.el("button", "z-b" + (i === qui && T.inTv() ? " sel" : ""), b[0]); e.type = "button"; e.addEventListener("click", () => { e.blur(); b[1](); }); return e; }));
  const testo = (t, s) => { $("zTitolo").textContent = t; $("zTesto").textContent = s; };
  const canali = n => n === 1 ? "canale" : "canali";
  Z.tasto = k => { if (k === "sx" || k === "su") qui = Math.max(0, qui - 1); else if (k === "dx" || k === "giu") qui = Math.min(bottoni.length - 1, qui + 1); else if (k === "ok") { if (bottoni[qui]) bottoni[qui][1](); return true; } disegna(); return true; };
  Z.alChiudere = () => { giro++; Z.lavora = false; const f = chiusa; chiusa = null; if (f) f(); };
  Z.chiedi = () => {
    if (Z.lavora || S.pila.length) return; mem.scrivi("v3.sintoniaChiesta", true); S.apri(Z); Z.el.className = "chiede"; testo("Sintonizziamo i canali?", "Controllo quali canali si vedono davvero da casa tua e tolgo dall'elenco gli altri. Ci vogliono un paio di minuti; puoi farlo anche dopo, dal menu."); T.svuota($("zUltimi"));
    azioni([["Sintonizza", Z.apri], ["Più tardi", () => S.chiudi(Z)]]);
  };
  Z.apri = () => {
    if (Z.lavora) return; if (navigator.onLine === false) return T.avviso("Sei senza rete: riprova quando torna"); const prima = S.canale, l = daCercare(), mio = ++giro; Z.lavora = true;
    S.chiudiTutto(); if (S.pila.indexOf(Z) < 0) S.apri(Z); Z.lavora = true; const m = giro; Z.el.className = ""; mem.scrivi("v3.sintoniaChiesta", true);
    const r = {}, boh = []; let si = 0, fatti = 0, tot = l.length; $("zResta").textContent = ""; T.svuota($("zUltimi"));
    const segna = () => { $("zSi").textContent = si; $("zSiN").textContent = canali(si) + (si === 1 ? " trovato" : " trovati"); $("zBarra").style.width = Math.round(fatti / tot * 100) + "%"; };
    const trovato = c => { si++; r[c.k] = true; const u = $("zUltimi"), e = T.el("div", "z-c"), g = T.el("div", "logo"); T.logo(g, c); e.appendChild(g); e.appendChild(T.el("span", "", c.num + "  " + c.nome)); u.insertBefore(e, u.firstChild); while (u.childNodes.length > (S.tel ? 4 : 6)) u.removeChild(u.lastChild); };
    chiusa = () => { if (prima) S.vai(prima, { subito: true }); };
    testo("Cerco i canali", "Resta acceso così: finisco da solo."); azioni([["Interrompi", () => S.chiudi(Z)]]); segna();
    L.ferma(); const zitto = () => { if (L.video) L.video.muted = true; };
    insieme(l, T.piatta.tv ? 4 : 6, m, x => { if (x.s === "si") { fatti++; trovato(x.c); } else if (x.s === "boh") boh.push(x); else { fatti++; r[x.c.k] = false; } segna(); }).then(() => {
      if (m !== giro) return; if (boh.length) testo("Provo gli ultimi uno per uno", "Sono i canali che si aprono solo col lettore del televisore, come quelli della Rai.");
      boh.sort((a, b) => a.c.num - b.c.num); let i = 0;
      const avanti = () => {
        if (m !== giro) return null; if (i >= boh.length) return null; const x = boh[i++]; $("zResta").textContent = x.c.num + "  " + x.c.nome;
        return new Promise(fine => {
          let fatto = false; const via = ok => { if (fatto) return; fatto = true; clearTimeout(t); Z.ascolta = null; fatti++; if (ok) trovato(x.c); else r[x.c.k] = false; segna(); fine(); }, t = setTimeout(() => via(false), 9000 * x.passi.length);
          if (!x.passi.length) return via(false); Z.ascolta = s => { if (L.canale !== x.c) return; if (s.s === "ok") via(true); else if (s.s === "errore") via(false); }; L.apri(x.c, { dasolo: true, prova: x.passi }); zitto();
        }).then(avanti);
      }; return avanti();
    }).then(() => { if (m === giro) finita(l, r, si, prima); });
  };
  T.su("stato", s => { if (Z.ascolta) Z.ascolta(s); });
  function finita(l, r, si, prima) {
    Z.el.className = "finita";
    L.ferma(); if (L.video && !L.muto) L.video.muted = false; Z.lavora = false; $("zResta").textContent = ""; $("zBarra").style.width = "100%";
    if (si < Math.min(10, l.length * .1)) { testo("Non ho trovato quasi niente", "Sembra un problema della rete, non dei canali: non cambio l'elenco. Controlla la connessione e riprova."); return azioni([["Riprova", () => { S.chiudi(Z); Z.apri(); }], ["Chiudi", () => S.chiudi(Z)]]); }
    mem.scrivi("v3.sintonia", Date.now()); D.sintonizzati(r, true); const no = l.filter(c => r[c.k] === false), grandi = no.filter(c => c.num < 60);
    testo(si + " " + canali(si) + " si vedono da qui", (no.length ? no.length + " non rispondono: li trovi in fondo all'elenco, fra i «Senza segnale»" + (no.some(c => c.num < 10) ? "; quelli dall'1 al 9 restano al loro posto. " : ". ") : "Rispondono tutti. ") + (grandi.length ? "Fra i nazionali mancano " + grandi.slice(0, 8).map(c => c.nome).join(", ") + (grandi.length > 8 ? " e altri " + (grandi.length - 8) : "") + "." : ""));
    const c = prima && r[prima.k] !== false ? prima : D.numero(1) && r[(D.numero(1) || {}).k] ? D.numero(1) : D.giro[0]; chiusa = () => { if (c) S.vai(c, { subito: true }); }; azioni([["Guarda la TV", () => S.chiudi(Z)]]);
  }

  T.su("parte", () => { if (!Z.lavora) { clearTimeout(Z._t); Z._t = setTimeout(Z.piano, 45000); } });
})();

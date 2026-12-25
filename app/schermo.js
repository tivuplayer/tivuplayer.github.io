/* Tivù Player - lo schermo: fascia del canale, cambio canale, numeri del telecomando, avvisi, tasto Indietro. */
(function () {
  "use strict";
  const T = window.T, $ = T.$, D = T.dati, L = T.lettore, G = T.guida, mem = T.mem;
  const S = T.schermo = { canale: null };
  const H = document.documentElement;

  // ---------- icone (Material Icons, Apache 2.0) ----------
  const ICO = {
    prec: "M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z", succ: "M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
    ruota: "M16.48 2.52c3.27 1.55 5.61 4.72 5.97 8.48h1.5C23.44 4.84 18.29 0 12 0l-.66.03 3.81 3.81 1.33-1.32zm-6.25-.77c-.59-.59-1.54-.59-2.12 0L1.75 8.11c-.59.59-.59 1.54 0 2.12l12.02 12.02c.59.59 1.54.59 2.12 0l6.36-6.36c.59-.59.59-1.54 0-2.12L10.23 1.75zm4.6 19.44L2.81 9.17l6.36-6.36 12.02 12.02-6.36 6.36zm-7.31.29C4.25 19.94 1.91 16.76 1.55 13H.05C.56 19.16 5.71 24 12 24l.66-.03-3.81-3.81-1.33 1.32z",
    play: "M8 5v14l11-7z", pausa: "M6 19h4V5H6v14zm8-14v14h4V5h-4z", lista: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
    guida: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z",
    stella: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z", stellaV: "M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z",
    audio: "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z", muto: "M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.77v2.06A7 7 0 0 1 19 12zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z",
    pieno: "M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z", ridotto: "M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z", pip: "M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14c0 1.1.9 1.98 2 1.98h18A2 2 0 0 0 23 19V5a2 2 0 0 0-2-2zm0 16.01H3V4.98h18v14.03z",
    chiudi: "M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z",
    menu: "M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z", dacapo: "M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z", meno: "M11 18V6l-8.5 6L11 18zm.5-6l8.5 6V6l-8.5 6z", piu: "M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z", cerca: "M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z",
    lingua: "M20 4H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM4 12h4v2H4v-2zm10 6H4v-2h10v2zm6 0h-4v-2h4v2zm0-4H10v-2h10v2z", cast: "M1 18v3h3a3 3 0 0 0-3-3zm0-4v2a5 5 0 0 1 5 5h2a7 7 0 0 0-7-7zm0-4v2a9 9 0 0 1 9 9h2A11 11 0 0 0 1 10zm20-7H3a2 2 0 0 0-2 2v3h2V5h18v14h-7v2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"
  };
  T.icona = n => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", ICO[n]); s.appendChild(p); return s; };
  T.metti = (box, figli) => { T.svuota(box); figli.forEach(f => f && box.appendChild(f)); return box; };
  // logo del canale; finche' non c'e' (o se manca) il nome scritto
  T.logo = (box, c) => {
    const u = c ? D.logo(c) : ""; if (box._u === (u || c.k)) return; box._u = u || c.k; T.svuota(box); box.style.backgroundImage = "";
    const nome = () => { T.svuota(box); box.appendChild(T.el("span", "", c.nome)); }; if (!u) return nome();
    const i = new Image(); i.onload = () => { if (box._u === u) { T.svuota(box); box.style.backgroundImage = 'url("' + u + '")'; } }; i.onerror = () => { if (box._u === u) nome(); }; i.src = u; if (!i.complete) nome();
  };

  // ---------- grandezza: sulla TV tutto e' proporzionale allo schermo, a qualsiasi risoluzione ----------
  S.misura = () => {
    const w = window.innerWidth || 1280, h = window.innerHeight || 720, tv = T.inTv(), tel = !tv && (T.piatta.tel || w < 700), ritto = tel && h > w, vert = ritto && !S.largo && !S.mini; let b;   // «ritto»: telefono in piedi; se il video e' a tutto schermo (S.largo) l'elenco sotto non c'e'
    if (tv) b = Math.min(w / 96, h / 54) * T.cfg.testo; else if (tel) b = T.dentro(Math.min(w, h) / 25, 13, 18) * T.cfg.testo; else b = T.dentro(Math.min(w / 90, h / 50), 11, 26) * T.cfg.testo;
    H.style.fontSize = b.toFixed(2) + "px"; H.className = (tv ? "tv" : tel ? "tel" : "pc") + (vert ? " verticale" : ritto ? " ritto" : "") + (T.app ? " nativa" : "") + (S.mouse && !tv ? " con-mouse" : "") + (S.guida ? " con-guida" : "") + (S.com && tel ? " toccato" : "") + (S.mini ? " mini" : ""); if (T.guscio) T.guscio.pieno(!vert);
    S.vert = vert; S.ritto = ritto; S.tel = tel; H.style.setProperty("--bx", ""); if (tv && !T.cfg.bordo) { H.style.setProperty("--bx", "1.2rem"); H.style.setProperty("--by", ".8rem"); } else H.style.setProperty("--by", "");
    if (T.app && T.app.riquadro) { const r = $("schermo").getBoundingClientRect(), g = !!S.guida; if (g !== S._riq) { S._riq = g; T.app.riquadro(g ? r.left / w : 0, g ? r.top / h : 0, g ? r.width / w : 1, g ? r.height / h : 1); } }
    T.di("misura");
  };
  let mT = 0; window.addEventListener("resize", () => { clearTimeout(mT); mT = setTimeout(S.misura, 60); });

  // ---------- strati: quello in cima riceve i tasti, Indietro lo chiude ----------
  const pila = S.pila = [];
  S.sopra = () => pila[pila.length - 1] || null;
  S.apri = s => { if (pila.indexOf(s) < 0) pila.push(s); if (s.el) s.el.hidden = false; via(); if (!S.vert) nascondi(); else if (S.com) comandi(0); return s; };
  S.chiudi = s => { const i = pila.indexOf(s); if (i < 0) return; pila.splice(i, 1); if (s.el) s.el.hidden = true; if (s.alChiudere) s.alChiudere(); const x = S.sopra(); if (x && x.torna) x.torna(); };
  S.chiudiTutto = () => { while (pila.length) S.chiudi(pila[pila.length - 1]); };
  let chiedeUscita = 0; const visto = {};
  S.indietro = da => {   // un solo Indietro puo' arrivare per piu' strade (tasto, storia del browser, uscita dallo schermo intero): vale la prima
    const t = Date.now(); da = da || "tasto"; for (const x in visto) if (x !== da && t - visto[x] < 400) return; visto[da] = t;
    if (numero) return annullaNumero(); const s = S.sopra(); if (s) { if (s.indietro && s.indietro()) return; return S.chiudi(s); }
    if (T.barra && T.barra.annulla()) return; if (S.aperta) return nascondi(); if (!$("fascia").hidden && !S.vert && T.inTv()) return nascondi();
    if ((document.fullscreenElement || S.largo) && !T.inTv()) return S.pieno(false);
    if (!T.inTv() && !S.tel) return nascondi();
    if (t - chiedeUscita < 3500) { S.uscito = true; return T.esci(); }
    chiedeUscita = t; T.avviso(T.inTv() ? "Premi ancora Indietro per spegnere Tivù" : "Premi ancora Indietro per uscire", 3500);
  };
  if (T.piatta.tv || T.piatta.tel) try { history.replaceState({ t: 0 }, ""); history.pushState({ t: 1 }, ""); window.addEventListener("popstate", () => { if (S.uscito) return; history.pushState({ t: 1 }, ""); S.indietro("storia"); }); } catch (e) {}

  // ---------- avvisi ----------
  let aT = 0; T.avviso = (testo, ms) => { const a = $("avviso"); a.textContent = testo; a.hidden = false; clearTimeout(aT); aT = setTimeout(() => { a.hidden = true; }, ms || 3000); };

  // ---------- fascia ----------
  let fT = 0;
  const minuti = m => m < 1 ? "sta per finire" : m < 60 ? "ancora " + Math.round(m) + " min" : "ancora " + Math.floor(m / 60) + " h" + (Math.round(m % 60) ? " " + Math.round(m % 60) + " min" : "");
  // l'ora di quello che si vede: indietro rispetto a adesso se si guarda dall'inizio. Si riparte un po' prima del titolo, e quel poco non conta
  S.PRIMA = 15; let riparte = null; const oraVista = () => { const b = T.barra && T.barra.oraProg(); if (b != null) return b; const m = T.adessoMin() - (S.ritardo || 0) / 60; return riparte && m < riparte[0] && m > riparte[0] - S.PRIMA - 1 ? riparte[0] : m; };
  S.riparti = p => { riparte = p; };
  S.aggiorna = () => {
    const c = S.canale; $("fOra").textContent = T.ora(); $("orologio").textContent = T.ora(); if (!c) return; if (T.barra) T.barra.disegna();
    const m = oraVista(), x = G.ora(c, m), p = x.p, n = String(c.num);
    $("fNum").textContent = n; $("fNum").className = n.length > 3 ? "lungo" : ""; $("fNome").textContent = p ? c.nome : c.gruppo === "Nazionali" ? "" : c.gruppi.join(" · "); T.logo($("fLogo"), c);
    const st = $("fStella"); st.hidden = !D.ePref(c); if (!st.firstChild) st.appendChild(T.icona("stella"));
    $("fCat").textContent = D.cat !== "tutti" && D.cat !== "nascosti" ? D.nomeCat(D.cat) : ""; dati();
    $("fTitolo").textContent = p ? p[2] : c.nome;
    const tempo = !!p; $("fDa").textContent = p ? T.oraMin(p[0]) : ""; $("fA").textContent = p ? T.oraMin(p[0] + p[1]) : ""; $("fBarra").parentNode.style.display = tempo ? "" : "none";
    if (p) { $("fBarra").style.width = T.dentro((m - p[0]) / p[1] * 100, 1, 100) + "%"; $("fNota").textContent = [minuti(p[0] + p[1] - m), p[4]].filter(Boolean).join(" · "); } else $("fNota").textContent = G.dati ? "Programmi non disponibili" : "";
    $("fPoi").textContent = x.poi ? T.oraMin(x.poi[0]) + "  " + x.poi[2] : "";
  };
  function dati() {
    const b = $("fDati"), h = L.partito ? L.altezza() : 0, v = [h >= 2000 ? "4K" : h >= 1000 ? "FULL HD" : h >= 700 ? "HD" : ""].filter(Boolean), t = L.partito ? L.tracce() : null;
    if (t && t.sub.length) v.push("SOTT."); if (t && t.audio.length > 1) v.push("AUDIO " + t.audio.length); const s = v.join("|"); if (b._s === s) return; b._s = s; T.metti(b, v.map(x => T.el("i", "", x)));
  }
  const mostra = S.mostra = ms => {
    S.aggiorna(); const f = $("fascia"); f.hidden = false; f.style.opacity = ""; $("orologio").hidden = true; clearTimeout(fT);
    if (!S.aperta && !S.vert) fT = setTimeout(scade, ms || (T.inTv() ? 5000 : 3500)); if (S.com) comandi(ms || 3500);
  };
  const scade = () => { if (S.com && L.inPausa()) fT = setTimeout(scade, 3000); else nascondi(); };   // sul telefono in pausa i comandi restano
  function nascondi() {
    if (S.com) comandi(0);
    clearTimeout(fT); const f = $("fascia"); S.aperta = false; f.className = ""; $("fTrama").hidden = true; if (S.vert) return S.aggiorna();
    if (S.azioneSotto && f.querySelector(".az:hover")) { fT = setTimeout(nascondi, 2500); return; }
    f.hidden = true; $("orologio").hidden = !T.cfg.orologio || !!pila.length; if (S.mouse) H.className += " fermo";
  }
  S.nascondi = nascondi; S.tieniSu = () => { if (S.aperta || $("fascia").hidden || S.vert) return; clearTimeout(fT); fT = setTimeout(scade, 4500); };
  function via() { $("orologio").hidden = true; }
  // OK: la fascia si apre, con la trama e i comandi
  S.dettagli = () => {
    if (!S.canale) return; S.aperta = true; const f = $("fascia"); f.className = "aperta"; mostra(); clearTimeout(fT); azioni(); S.az = 0; segnaAz();
    const c = S.canale, p = G.ora(c, oraVista()).p, t = $("fTrama"); t.hidden = true;
    if (p) G.trama(c, p).then(x => { if (S.aperta && S.canale === c) { t.textContent = x; t.hidden = !x; } });
  };
  function elencoAzioni() {
    const c = S.canale, t = L.partito ? L.tracce() : { audio: [], sub: [] }, tv = T.inTv(), l = [], capo = c && S.capo();
    if (tv) l.push({ i: "lista", n: "Canali", f: () => T.elenco.apri() }, { i: "guida", n: "Guida TV", f: () => T.guidaTv.apri() });
    if (S.tel) pulsanteCapo(capo);
    else if (capo) l.push({ i: "dacapo", n: capo.tutto ? "Dall'inizio" : "Indietro di " + Math.floor(capo.sec / 60) + " min", f: S.daCapo });
    if (!S.tel && (S.ritardo > 20 || L.dietro())) l.push({ i: "play", n: "Torna in diretta", f: S.inDiretta });
    if (L.dietro() || S.ritardo > 60) l.push({ i: "meno", n: "Indietro di 30 secondi", muta: 1, f: () => S.sposta(-30) }, { i: "piu", n: "Avanti di 30 secondi", muta: 1, f: () => S.sposta(30) });
    if (S.vert) [-1, 1].forEach(d => { const v = S.accanto(d); if (v) l.push({ i: d < 0 ? "prec" : "succ", n: (d < 0 ? "Canale precedente: " : "Canale successivo: ") + v.num + " " + v.nome, muta: 1, ch: 1, f: () => S.accanto(d, true) }); });
    if (!S.tel) l.push({ id: "pausa", i: L.inPausa() ? "play" : "pausa", n: L.inPausa() ? "Riprendi" : "Pausa", muta: !tv, f: () => { L.pausa(); if (S.aperta) azioni(); } });
    if (!tv) { l.push({ i: L.zitto() ? "muto" : "audio", n: "Audio", muta: 1, f: () => { L.silenzio(); azioni(); } }); if (!S.tel) l.push({ vol: 1 }); }
    if (!tv && !S.vert) l.push({ i: "lista", n: "Canali", f: () => T.elenco.apri() }); if (!tv && !S.tel) l.push({ i: "guida", n: "Guida TV", f: () => T.guidaTv.apri() });
    l.push({ i: c && D.ePref(c) ? "stella" : "stellaV", n: tv ? (c && D.ePref(c) ? "Togli dai preferiti" : "Aggiungi ai preferiti") : "Preferito", muta: !tv, attiva: c && D.ePref(c), f: S.preferito });
    if (t.audio.length > 1 || t.sub.length) l.push({ i: "lingua", n: "Audio e sottotitoli", muta: !tv, f: () => T.menu.tracce() });
    if (!tv && T.trasmetti && T.trasmetti.pronta) l.push({ i: "cast", n: "Trasmetti", muta: 1, attiva: T.trasmetti.attiva, f: () => T.trasmetti.apri() });
    if (!tv && !(S.vert && L.dietro()) && (T.guscio ? T.guscio.finestrella() : document.pictureInPictureEnabled && L.video && L.video.requestPictureInPicture)) l.push({ i: "pip", n: "Finestrella", muta: 1, f: S.pip });
    if (!tv && (H.requestFullscreen || H.webkitRequestFullscreen || S.tel || (L.video && L.video.webkitEnterFullscreen))) l.push({ i: document.fullscreenElement || S.largo ? "ridotto" : "pieno", n: document.fullscreenElement || S.largo ? "Esci da schermo intero" : "Schermo intero", muta: 1, f: () => S.pieno() });
    if (S.tel && S.largo && giro()) l.push({ i: "ruota", n: S.ritto ? "Gira in orizzontale" : "Gira in verticale", muta: 1, f: S.ruota });
    l.push({ i: "menu", n: "Menu", muta: S.tel, f: () => T.menu.apri() });
    return l;
  }
  function pulsanteCapo(k) {   // sul telefono ha un posto suo, con la scritta
    const b = $("fCapo"), via = L.dietro() || S.ritardo > (k ? 60 : 20), t = via ? "Torna in diretta" : k ? k.tutto ? "Dall'inizio" : "Indietro di " + Math.floor(k.sec / 60) + " min" : ""; b.hidden = !t; $("fascia").parentNode.className = t ? "con-capo" : ""; if (b._t === t) return; b._t = t;
    T.metti(b, t ? [T.icona(via ? "play" : "dacapo"), T.el("span", "", t)] : []);
  }
  $("fCapo").addEventListener("click", e => { e.stopPropagation(); $("fCapo").blur(); if (L.dietro() || S.ritardo > 60 || !S.capo()) S.inDiretta(); else S.daCapo(); });
  function azioni() {
    const b = $("azioni"); if (T.inTv() && !S.aperta) return; S.azs = elencoAzioni();
    T.metti(b, S.azs.map((a, i) => {
      if (a.vol) { const v = T.el("div", "vol"), x = T.el("i"), y = T.el("b"); y.style.width = (L.zitto() ? 0 : L.volume() * 100) + "%"; x.appendChild(y); v.appendChild(x); v.title = "Volume"; const m = e => { const r = x.getBoundingClientRect(); L.volume(T.dentro((e.clientX - r.left) / r.width, 0, 1)); y.style.width = L.volume() * 100 + "%"; }; v.addEventListener("mousedown", e => { m(e); const su = () => { document.removeEventListener("mousemove", m); document.removeEventListener("mouseup", su); }; document.addEventListener("mousemove", m); document.addEventListener("mouseup", su); }); return v; }
      const e = T.el("button", "az" + (a.attiva ? " attiva" : "") + (a.ch ? " ch" : "")); e.type = "button"; e.appendChild(T.icona(a.i)); if (!a.muta) e.appendChild(T.el("span", "", a.n)); e.title = a.n; e.setAttribute("aria-label", a.n); e.addEventListener("click", ev => { ev.stopPropagation(); e.blur(); a.f(); }); a.el = e; return e;
    })); if (S.aperta && T.inTv()) segnaAz(); if (S.com) disegnaCom();
  }
  S.azioni = azioni;
  // ---------- telefono: i comandi sopra il video, canale prima, pausa, canale dopo ----------
  // Compaiono toccando il video e restano finche' si tocca: cosi' si cambia canale piu' volte di fila senza cercarli.
  S.accanto = (d, vai) => { const v = S.canale && D.vicino(S.canale, d); if (!v || v === S.canale) return null; if (vai) S.vai(v); return v; };
  let cT = 0; const comandi = S.comandi = ms => {
    clearTimeout(cT); const si = S.tel && ms !== 0 && !pila.length; S.com = !!si; H.className = H.className.replace(" toccato", "") + (si ? " toccato" : ""); $("comandi").hidden = !si || !$("segnale").hidden; if (!si) return;
    disegnaCom(); if (S.vert) { const via = () => { if (L.inPausa()) cT = setTimeout(via, 3000); else comandi(0); }; cT = setTimeout(via, ms || 3500); }
  };
  function disegnaCom() {
    const p = L.inPausa(), un = (cl, i, nome, sotto, f) => { const b = T.el("button", cl); b.type = "button"; b.setAttribute("aria-label", nome); b.appendChild(T.icona(i)); if (sotto) b.appendChild(T.el("span", "", sotto)); b.addEventListener("click", e => { e.stopPropagation(); b.blur(); f(); }); return b; };
    const ch = d => { const v = S.accanto(d); return v ? un(d < 0 ? "k-prec" : "k-succ", d < 0 ? "prec" : "succ", (d < 0 ? "Canale precedente: " : "Canale successivo: ") + v.num + " " + v.nome, v.num + "  " + v.nome, () => { S.accanto(d, true); }) : null; };
    T.metti($("comandi"), [ch(-1), un("k-pausa", p ? "play" : "pausa", p ? "Riprendi" : "Pausa", "", () => { L.pausa(); mostra(4500); azioni(); }), ch(1), S.vert ? un("k-pieno", "pieno", "Schermo intero", "", () => S.pieno(true)) : null]);
  }
  T.su("misura", () => { if (S.largo) azioni(); });
  const giro = () => !!T.guscio || !T.piatta.ios && window.screen && screen.orientation && typeof screen.orientation.lock === "function";
  const gira = verso => { if (T.guscio) return T.guscio.verso(verso); try { return screen.orientation.lock(verso).catch(() => { T.avviso("Gira il telefono: se l'immagine non segue, togli il blocco della rotazione", 5000); }); } catch (e) {} };
  // la scelta resta: chi preferisce l'orizzontale lo ritrova, gli altri vedono il video nel verso in cui tengono il telefono
  S.ruota = () => { const verso = S.ritto ? "landscape" : "portrait"; mem.scrivi("v3.verso", verso); gira(verso); mostra(4500); };
  function segnaAz() { if (!T.inTv() || !S.azs) return; S.az = T.dentro(S.az || 0, 0, S.azs.length - 1); S.azs.forEach((a, i) => { if (a.el) a.el.className = "az" + (a.attiva ? " attiva" : "") + (i === S.az ? " sel" : ""); }); }
  S.preferito = () => { const c = S.canale; if (!c) return; const si = D.cambiaPref(c); T.avviso(si ? c.nome + " è tra i preferiti" : c.nome + " tolto dai preferiti"); S.aggiorna(); azioni(); };
  // ---------- dall'inizio ----------
  // Si puo' ripartire dall'inizio del programma? Basta la memoria della diretta, oppure i pezzi gia' trasmessi che il canale conserva
  // (L.quanto): si guarda in sottofondo appena il canale parte, cosi' il comando c'e' anche se il canale e' stato appena messo.
  const MARGINE = 30; let passato = null;
  // «sec» secondi di passato, misurati adesso. Se c'era tutto quello chiesto, il punto piu' vecchio resta quello e la distanza cresce col tempo
  // «pieno»: si e' trovato tutto quello che si era chiesto, quindi potrebbe essercene altro. Una ricerca piu' corta non cancella una piu' lunga appena fatta
  S.notaPassato = (c, sec, chiesti) => { const pieno = sec > 0 && sec >= chiesti - 1; if (pieno && Date.now() - (passato ? passato.t : 0) < 6e5 && S.passatoSec(c) > sec) return; passato = { c: c, sec: sec, t: Date.now(), pieno: pieno }; };
  S.passatoSec = c => passato && passato.c === c ? passato.sec + (passato.pieno ? (Date.now() - passato.t) / 1000 : 0) : 0;
  const daQuando = p => (T.adessoMin() - p[0]) * 60 + MARGINE;   // la guida non e' al secondo: si parte un po' prima
  S.capo = () => {
    const c = S.canale, p = c && G.ora(c, oraVista()).p, f = L.finestra(); if (!p || T.trasmetti && T.trasmetti.attiva) return null; const sec = daQuando(p);
    if (f && f.fine - f.inizio > 60 && f.fine - sec + MARGINE > f.inizio - 5) return { p: p, sec: sec, tutto: true };
    const q = S.passatoSec(c), m = Math.max(q, f ? f.fine - f.inizio - 5 : 0); if (q >= sec - 10) return { p: p, sec: sec, tutto: true };
    return m >= 300 ? { p: p, sec: m, tutto: false } : null;
  };
  let pT = 0, riprovo = 0; const guardaPrima = (c, ms) => { clearTimeout(pT); pT = setTimeout(() => {
    if (S.canale !== c || !L.partito || T.app || document.hidden || L.dietro()) return; const p = G.ora(c).p;
    const sec = p ? Math.min(daQuando(p) + S.PRIMA * 60, 6 * 3600) : 2 * 3600;   // senza guida non c'e' un inizio, ma la barra serve lo stesso
    L.quanto(c, sec).then(q => { if (S.canale !== c) return; S.notaPassato(c, q ? q.sec : 0, sec); if (!$("fascia").hidden) { S.aggiorna(); azioni(); } suggerisci(); if (L.incerto && riprovo++ < 3) guardaPrima(c, 25000); });
  }, ms); };
  T.su("parte", c => { if (passato && passato.c !== c) passato = null; riprovo = 0; guardaPrima(c, 1200); }); T.su("guida", () => { if (S.canale && !passato) guardaPrima(S.canale, 500); }); setInterval(() => { if (S.canale && L.partito) guardaPrima(S.canale, 0); }, 11 * 60000);
  // si dice una volta sola, la prima volta che serve: programma cominciato da un pezzo su un canale appena messo
  function suggerisci() { const k = S.capo(); if (!k || !k.tutto || k.sec < 300 || mem.leggi("v3.dettoCapo") || pila.length || S.aperta) return; mem.scrivi("v3.dettoCapo", 1); T.avviso("Vuoi vederlo dall'inizio? " + (T.inTv() ? "Premi OK e scegli Dall'inizio" : "C'è il comando Dall'inizio"), 7000); }
  // la guida sbaglia, a volte di dieci minuti: le prime volte si dice come andare ancora piu' indietro
  let avT = 4000; const seMai = (c, sec) => { const n = mem.leggi("v3.dettoBarra", 0), f = L.finestra(), va = n < 4 && (S.passatoSec(c) > sec + 90 || (f && f.fine - f.inizio > sec + 90)); avT = va ? 9000 : 4000; if (!va) return ""; mem.scrivi("v3.dettoBarra", n + 1); return T.inTv() ? ". Se era già cominciato: OK, freccia su, e vai più indietro" : ". Se era già cominciato, vai più indietro sulla barra"; };
  S.daCapo = () => {
    const c = S.canale, k = S.capo(); if (!k) return; const f = L.finestra(), t = k.p[2], detto = () => { if (k.tutto) riparte = k.p; tempo(); S.aggiorna(); azioni(); T.avviso(k.tutto ? "«" + t + "» dall'inizio" + seMai(c, k.sec) : "Indietro di " + Math.floor(k.sec / 60) + " minuti", avT); }; nascondi();
    if (f && f.fine - k.sec + MARGINE > f.inizio - 5) { L.vaiA(f.fine - k.sec); L.aggiusta(c, k.sec, 2); return detto(); }
    T.avviso("Torno all'inizio…", 9000); L.indietro(c, k.sec).then(si => { if (S.canale !== c || si < 0) return; if (si) detto(); else { S.notaPassato(c, 0, 0); azioni(); T.avviso("Adesso non riesco a tornare indietro su " + c.nome); } });
  };
  // dalla guida o dall'elenco: si va sul canale e si riparte dall'inizio di quello che c'e' in onda
  S.dallInizio = c => {
    S.vai(c, { subito: true }); const p = G.ora(c).p; if (!p || T.app) return; const sec = daQuando(p); T.avviso("Cerco l'inizio di «" + p[2] + "»…", 9000);
    const chiesti = Math.min(sec + (S.PRIMA - 0.5) * 60, 6 * 3600); L.quanto(c, chiesti).then(q => { if (S.canale !== c) return 0; S.notaPassato(c, q ? q.sec : 0, chiesti); return q && q.sec >= 60 ? L.indietro(c, Math.min(sec, q.sec)) : 0; }).then(si => { if (S.canale !== c || si < 0) return; if (si >= sec - 10) riparte = p; tempo(); S.aggiorna(); azioni(); T.avviso(si >= sec - 10 ? "«" + p[2] + "» dall'inizio" + seMai(c, sec) : si ? "L'inizio non c'è più: riparto da " + Math.floor(si / 60) + " minuti fa" : c.nome + " non conserva l'inizio: lo vedi in diretta", Math.max(5000, avT)); });
  };
  S.inDiretta = resta => { riparte = null; if (T.barra) T.barra.spostato = false; L.diretta(); S.ritardo = 0; if (resta !== true) nascondi(); T.avviso("Sei in diretta"); };
  S.sposta = s => {
    const f = L.finestra(), r = f ? f.ritardo : S.ritardo || 0; if (s < 0 && T.barra && (!f || f.pos + s < f.inizio) && S.canale && S.passatoSec(S.canale) > r - s) return T.barra.vai(T.adessoMin() - (r - s) / 60);   // oltre la memoria della diretta
    if (!L.salta(s)) T.avviso("Questo canale non permette di tornare indietro"); tempo(); S.aggiorna(); };
  T.su("buco", s => { if (s > 45) T.avviso("Il canale non ha conservato questo pezzo: salto avanti di " + Math.max(1, Math.round(s / 60)) + " min", 5000); });
  T.su("dietro", () => { if (S.canale) T.avviso("Da qui in poi " + S.canale.nome + " si vede in diretta"); });
  S.pip = () => { if (T.guscio) return T.guscio.riduci(); const v = L.video; try { if (document.pictureInPictureElement) document.exitPictureInPicture(); else v.requestPictureInPicture().catch(() => T.avviso("La finestrella non è disponibile adesso")); } catch (e) {} };
  S.pieno = si => {
    if (T.guscio) { S.largo = si === undefined ? !S.largo : si; S.misura(); if (S.largo) { S.com = true; mostra(4500); } gira(S.largo && mem.leggi("v3.verso", "") === "landscape" ? "landscape" : ""); return azioni(); }
    const v = L.video, ora = !!(document.fullscreenElement || document.webkitFullscreenElement); if (si === undefined) si = !(ora || S.largo);
    if (S.tel && (H.requestFullscreen || H.webkitRequestFullscreen || S.ritto || S.largo)) { S.largo = si; S.misura(); if (si) { S.com = true; mostra(4500); azioni(); } }   // iPhone in piedi: niente schermo intero vero, ma il video prende tutta la pagina
    try {
      if (si && !ora) { const q = H.requestFullscreen ? H.requestFullscreen({ navigationUI: "hide" }) : H.webkitRequestFullscreen ? H.webkitRequestFullscreen() : S.largo ? null : v.webkitEnterFullscreen(); if (q && q.then) q.then(() => { if (S.tel && giro() && mem.leggi("v3.verso", "") === "landscape") gira("landscape"); }).catch(() => {}); }
      if (!si && ora) uscitoDaNoi = Date.now(), (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } catch (e) {}
  };
  // ---------- televisore: via le barre del browser ----------
  // Il browser concede lo schermo intero solo dopo un gesto: si prova subito, e se dice no si entra al primo tasto o clic.
  const intera = () => !!(document.fullscreenElement || document.webkitFullscreenElement), chiedi = H.requestFullscreen || H.webkitRequestFullscreen;
  const barre = () => !!chiedi && T.inTv() && !T.app && !T.sede && !S.uscito && !libero && !intera(); let entrato = 0, uscitoDaNoi = 0, libero = false, tI = 0;
  S.togliBarre = () => { if (!barre()) return false; try { const q = H.requestFullscreen ? H.requestFullscreen({ navigationUI: "hide" }) : H.webkitRequestFullscreen(); if (q && q.catch) q.catch(() => {}); } catch (e) { return false; } return true; };
  const invita = ms => { clearTimeout(tI); tI = setTimeout(() => { if (!barre()) return; S.invito = true; if (L.muto) $("audioTocca").firstChild.textContent = "Premi OK per audio e schermo intero"; else T.avviso("Premi OK per lo schermo intero", 15000); }, ms); };
  let gesto = false; const primo = () => { const era = gesto && !S.invito; gesto = true; if (S.invito) { S.invito = false; $("avviso").hidden = true; } if (S.togliBarre() && !era) { entrato = Date.now(); return true; } return false; };
  S.appenaIntero = () => Date.now() - entrato < 700;
  document.addEventListener("keydown", e => { const k = T.tasto(e); if (k === "indietro" || !k) return; const invitato = S.invito; if (primo() && k === "ok" && invitato) { S.sveglia(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  ["pointerdown", "mousedown", "click"].forEach(n => document.addEventListener(n, primo, true));
  const cambiato = () => {
    if (intera()) { uscitoDaNoi = 0; return; } if (!T.inTv() || T.app || T.sede || S.uscito) return;
    // Indietro del telecomando fa uscire dallo schermo intero senza dirlo alla pagina: vale come un Indietro, e si rientra
    if (Date.now() - uscitoDaNoi < 1000) return; if (!T.piatta.tv) { libero = true; return; }   // un computer in modalita' TV: chi esce resta fuori
    const aperto = !!S.sopra() || S.aperta; S.indietro("schermo"); if (aperto) setTimeout(S.togliBarre, 60); invita(aperto ? 900 : 4000);
  };
  document.addEventListener("fullscreenchange", cambiato); document.addEventListener("webkitfullscreenchange", () => { if (!("onfullscreenchange" in document)) cambiato(); });
  S.fuoco = () => { if (!T.inTv() || T.app) return; try { window.focus(); const b = $("fuoco"), a = document.activeElement; if (b && (!a || a === document.body)) b.focus({ preventScroll: true }); } catch (e) {} };
  T.su("parte", () => { if (S.provato) return; S.provato = true; S.togliBarre(); invita(900); });

  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) { try { screen.orientation.unlock(); } catch (e) {} if (S.largo) { S.largo = false; S.misura(); } } azioni(); });

  // ---------- cambio canale ----------
  // La fascia del nuovo canale compare subito; se tieni premuto il tasto si apre solo il canale su cui ti fermi.
  let zT = 0, zA = 0;
  S.vai = (c, o) => {
    if (!c) return; o = o || {}; const prima = S.canale; if (prima && prima !== c && L.canale === prima) S.precedente = prima;
    S.canale = c; S.ritardo = 0; riparte = null; S.aperta = false; $("fascia").className = ""; $("fTrama").hidden = true; $("segnale").hidden = true; mostra(); azioni();
    clearTimeout(zT); const t = Date.now(), fretta = t - zA < 400 && !o.subito; zA = t;
    if (fretta) zT = setTimeout(() => sintonizza(c), 350); else sintonizza(c);
  };
  function sintonizza(c) { if (T.trasmetti && T.trasmetti.attiva) { T.trasmetti.manda(c); D.visto(c); return; } if (L.canale === c && (L.partito || L.stato === "cerco")) return; L.apri(c); }
  S.passo = d => { if (T.cfg.inverti) d = -d; const v = D.vicino(S.canale, d); if (v && v !== S.canale) S.vai(v); else mostra(); };
  S.scambia = () => { const p = S.precedente || D.perChiave[D.recenti[1]]; if (p) S.vai(p, { subito: true }); else mostra(); };
  T.su("parte", c => { D.visto(c); mem.scrivi("v3.ultimo", c.k); $("segnale").hidden = true; if (S.canale === c && !pila.length) mostra(S.vert ? 0 : 4000); azioni(); sessione(c); });

  // ---------- numeri del telecomando ----------
  let numero = "", nT = 0;
  function annullaNumero() { numero = ""; clearTimeout(nT); $("numero").hidden = true; }
  S.cifra = k => {
    numero = (numero + k).slice(-4); const b = $("numero"), n = +numero, c = numero === "0" ? null : D.numero(n);
    b.firstElementChild.textContent = numero; b.lastElementChild.textContent = numero === "0" ? "Canale precedente" : c ? c.nome : ""; b.hidden = false; clearTimeout(nT);
    nT = setTimeout(S.confermaNumero, numero.length >= 3 ? 1000 : 1900);
  };
  S.confermaNumero = () => {
    if (!numero) return false; const n = +numero, zero = numero === "0"; annullaNumero(); if (zero) { S.scambia(); return true; } const c = D.numero(n);
    if (c) { S.chiudiTutto(); if (D.giro.indexOf(c) < 0) D.scegliCat("tutti"); S.vai(c, { subito: true }); } else T.avviso("Il canale " + n + " non c'è"); return true;
  };

  // ---------- segnale ----------
  // l'ultima carta dal browser: il canale si passa a VLC, se c'e'. Su iPhone col suo collegamento, sul computer con una lista di un canale solo
  S.conVlc = c => {
    const u = c.fonti.filter(L.misto)[0] || c.fonti[0], a = T.el("a"); if (T.piatta.ios) a.href = "vlc-x-callback://x-callback-url/stream?url=" + encodeURIComponent(u); else { a.href = URL.createObjectURL(new Blob(["#EXTM3U\n#EXTINF:-1," + c.nome + "\n" + u + "\n"], { type: "audio/x-mpegurl" })); a.download = c.nome.replace(/[^\w .-]+/g, "") + ".m3u"; }
    document.body.appendChild(a); a.click(); setTimeout(() => document.body.removeChild(a), 1000);
  };
  const MOTIVI = {
    rete: ["Nessun segnale", "Il canale non risponde. Riprovo da solo tra poco."], tempo: ["Nessun segnale", "Il canale non risponde. Riprovo da solo tra poco."],
    stato: ["Canale non disponibile", "In questo momento non trasmette, oppure si vede solo da una connessione italiana. Riprovo da solo tra poco."],
    formato: ["Formato non supportato", "Questo apparecchio non sa leggere il video di questo canale."], protetto: ["Canale protetto", "Si vede solo nell'app ufficiale del canale."],
    misto: ["Il browser blocca questo canale", "Il suo indirizzo è http, e i browser non lo aprono da un sito sicuro. " + (T.piatta.android && T.piatta.tel ? "L'app Tivù sì: scaricala e aggiungi lì la tua lista." : T.piatta.ios ? "Su iPhone si può aprire con VLC." : "L'app Tivù per televisori e Android sì.")],
    chiuso: ["Non si apre da qui", "Questo canale non si lascia leggere dai siti web. " + (T.guscio ? "" : T.piatta.android && T.piatta.tel ? "Con l'app Tivù può partire." : "Si vede con l'app Tivù installata sul televisore.")]
  };
  T.su("stato", x => {
    clearTimeout(S.sT); const a = $("attesa");
    if (x.s === "cerco" || x.s === "attesa") S.sT = setTimeout(() => { a.hidden = false; }, x.s === "cerco" ? 900 : 300); else a.hidden = true;
    if (x.s !== "errore") { if (x.s === "ok") $("segnale").hidden = true; return; }
    const e = x.errore || {}, senza = navigator.onLine === false, m = senza ? ["Sei senza connessione", "Il canale riparte da solo appena torna internet."] : L.canale && D.spento(L.canale) === 2 ? MOTIVI.chiuso : MOTIVI[e.tipo] || MOTIVI.rete;
    $("sTitolo").textContent = m[0]; $("sTesto").textContent = m[1]; $("segnale").hidden = false;
    const b = $("sAzioni"); T.svuota(b); const t = (n, f) => { const y = T.el("button", "tasto", n); y.type = "button"; y.addEventListener("click", ev => { ev.stopPropagation(); f(); }); b.appendChild(y); return y; };
    const app = T.inTv() && !T.app && !T.sede && (m === MOTIVI.chiuso || m === MOTIVI.formato || m === MOTIVI.misto);   // dal browser del televisore no, dall'app si'
    if (app && m === MOTIVI.formato) $("sTitolo").textContent = "Non si apre dal browser";
    if (T.inTv()) $("sTesto").textContent = app ? "Con l'app Tivù può partire: Menu, App per questo televisore. Su e giù cambiano canale." : m[1] + " Su e giù cambiano canale.";
    else { const ch = (d, nome) => { const y = t("", () => S.accanto(d, true)); y.className += " freccia"; y.appendChild(T.icona(d < 0 ? "prec" : "succ")); y.setAttribute("aria-label", nome); }; if (S.com) comandi(8000); if ((m === MOTIVI.chiuso || m === MOTIVI.misto || m === MOTIVI.formato) && T.menu.perAndroid()) t("Scarica l'app", T.menu.apk); if (m === MOTIVI.misto && T.menu.puoSbloccare()) t("Sblocca", T.menu.sblocca); if (m === MOTIVI.misto && !T.piatta.android) t("Apri con VLC", () => S.conVlc(L.canale)); if (S.tel) ch(-1, "Canale precedente"); if (m !== MOTIVI.misto) t("Riprova", () => L.apri(L.canale, { dasolo: true })); if (S.tel) ch(1, "Canale successivo"); else t("Canale successivo", () => S.accanto(1, true)); if (e.tipo === "formato" && !T.app && !T.sede) t("Versione classica", () => { location.href = "classica.html"; }); }
    if (!pila.length) mostra(8000);
  });
  T.su("muto", si => { const b = $("audioTocca"); b.hidden = !si; b.firstChild.textContent = T.inTv() ? "Premi OK per l'audio" : S.tel ? "Tocca per l'audio" : "Clicca per l'audio"; azioni(); });
  T.su("trasmetti", () => { if (!$("fascia").hidden) azioni(); });
  T.su("tocca", si => { const b = $("audioTocca"); b.hidden = !si; b.firstChild.textContent = T.inTv() ? "Premi OK per accendere" : "Tocca per accendere"; S.daToccare = si; });
  S.sveglia = () => {   // il primo tasto o tocco sblocca l'audio: i browser non lo permettono prima
    L.sblocca(); let r = false; if (S.daToccare) { S.daToccare = false; $("audioTocca").hidden = true; if (L.video) { L.video.muted = false; L.muto = false; L.video.play().catch(() => {}); } r = true; } if (L.muto) r = L.audioOn() || r; return r;
  };
  $("audioTocca").addEventListener("click", e => { e.stopPropagation(); S.sveglia(); });
  T.su("pausa", () => { azioni(); tempo(); }); T.su("tracce", () => { dati(); if (!S.aperta) azioni(); }); T.su("volume", azioni); T.su("pref", () => { S.aggiorna(); azioni(); });
  T.su("guida", S.aggiorna); T.su("loghi", S.aggiorna); T.su("canali", () => { if (S.canale && D.perChiave[S.canale.k]) S.canale = D.perChiave[S.canale.k]; S.aggiorna(); });
  function tempo() {   // pausa e ritardo rispetto alla diretta
    const f = L.finestra(), b = $("tempoPausa"), p = L.inPausa(); if (f || !L.dietro()) S.ritardo = f && f.ritardo > 20 ? f.ritardo : 0;
    const r = Math.floor(S.ritardo), t = r >= 60 ? Math.floor(r / 60) + " min " + T.due(r % 60) + " s" : r + " s"; b.hidden = !(p || (S.ritardo && !$("fascia").hidden)) || !!S.guida; if (!b.hidden) b.textContent = p ? "In pausa" + (S.ritardo ? " · " + t + " dietro la diretta" : "") : t + " dietro la diretta";
  }
  T.su("tempo", tempo); S.tempo = tempo;
  setInterval(() => { if (document.hidden) return; if (L.partito) tempo(); if (!$("fascia").hidden || !$("orologio").hidden) S.aggiorna(); }, 1000);

  // schermo sempre acceso, tasti multimediali del sistema
  let luce = null; const accendi = () => { if (T.guscio) return T.guscio.accesa(!L.inPausa()); try { if (navigator.wakeLock && !document.hidden && !luce) navigator.wakeLock.request("screen").then(l => { luce = l; l.addEventListener("release", () => { luce = null; }); }).catch(() => {}); } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && L.partito) accendi(); }); T.su("parte", accendi); T.su("pausa", () => { if (T.guscio) accendi(); });
  // quello che dice il telefono all'app: il tasto (o il gesto) Indietro, e l'entrata e l'uscita dalla finestrella, dove resta solo il video
  window.__tivuGuscio = (ev, si) => { if (ev === "indietro") S.indietro(); else if (ev === "mini") { S.mini = !!si; if (si) { S.chiudiTutto(); nascondi(); } S.misura(); azioni(); } };
  function sessione(c) {
    const m = navigator.mediaSession; if (!m || !window.MediaMetadata) return; const p = G.ora(c).p, u = D.logo(c);
    try {
      m.metadata = new window.MediaMetadata({ title: p ? p[2] : c.nome, artist: p ? c.nome : "Tivù", artwork: u ? [{ src: u, sizes: "192x108", type: "image/webp" }] : [] });
      const h = { play: () => L.pausa(false), pause: () => L.pausa(true), nexttrack: () => S.accanto(1, true), previoustrack: () => S.accanto(-1, true) }; Object.keys(h).forEach(k => { try { m.setActionHandler(k, h[k]); } catch (e) {} });
    } catch (e) {}
  }

  // ---------- tasti ----------
  S.tasto = (k, e) => {
    if (S.spento) { S.accendi(); return true; }
    if (/^[0-9]$/.test(k) && !(S.sopra() && S.sopra().scrive)) { S.cifra(k); return true; }
    if (numero && k === "ok") return S.confermaNumero();
    if (S.sveglia() && k === "ok") return true;
    if (k === "indietro") { S.indietro(); return true; }
    if (S.promemoria && k === "ok") { const p = S.promemoria; S.promemoria = null; $("avviso").hidden = true; S.chiudiTutto(); S.vai(p, { subito: true }); return true; }
    const s = S.sopra(); if (s) return s.tasto ? s.tasto(k, e) : false;
    if (T.barra && !S.sopra() && T.barra.tasto(k)) return true;
    if (S.aperta) {
      if (k === "sx" || k === "dx") { S.az += k === "dx" ? 1 : -1; segnaAz(); return true; }
      if (k === "ok") { const a = S.azs[S.az]; if (a && a.f) a.f(); return true; }
      if (k === "su" || k === "giu") { nascondi(); return true; }
    }
    if ((k === "sx" || k === "dx") && T.inTv() && T.barra && T.barra.fuori() && T.barra.corri(k === "dx" ? 1 : -1)) return true;   // indietro nel tempo o in pausa le frecce spostano; canali e guida sono fra i comandi
    switch (k) {
      case "su": case "ch+": S.passo(k === "ch+" && T.cfg.inverti ? -1 : 1); return true;
      case "giu": case "ch-": S.passo(k === "ch-" && T.cfg.inverti ? 1 : -1); return true;
      case "sx": case "lista": case "l": T.elenco.apri(); return true;
      case "dx": case "guida": case "verde": case "g": T.guidaTv.apri(); return true;
      case "ok": case "info": case "i": if (T.inTv()) S.dettagli(); else mostra(6000); return true;
      case "rosso": S.preferito(); return true; case "giallo": case "precedente": S.scambia(); return true;
      case "blu": case "menu": T.menu.apri(); return true;
      case " ": case "playpausa": case "k": L.pausa(); mostra(); return true; case "play": L.pausa(false); return true; case "pausa": L.pausa(true); mostra(); return true; case "stop": if (S.ritardo) S.inDiretta(); return true;
      case "riavvolgi": case "j": case "avanti": { const d = k === "avanti" ? 1 : -1; if (T.inTv() && T.barra && T.barra.corri(d)) return true; S.sposta(d * 15); mostra(); return true; }
      case "m": case "muto": L.silenzio(); mostra(); return true; case "f": S.pieno(); return true; case "/": case "c": T.cercaTv.apri(); return true;
      case "+": case "-": L.volume(L.volume() + (k === "+" ? 0.05 : -0.05)); mostra(); return true;
    } return false;
  };
  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = T.tasto(e), campo = /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || "");
    if (campo && k !== "indietro" && k !== "su" && k !== "giu" && k !== "ok") return; if (campo && k === "indietro" && e.keyCode === 8) return;
    if (S.tasto(k, e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // ---------- mouse e dita ----------
  const zona = $("sopra"); let toc = null, clicT = 0, ultimoTocco = 0;
  const muovi = e => { if (e.pointerType === "touch" || Date.now() - ultimoTocco < 800) return; if (!S.mouse) { S.mouse = true; S.misura(); } H.className = H.className.replace(" fermo", ""); if (!pila.length && !T.inTv()) { S.azioneSotto = true; if ($("fascia").hidden) { mostra(3000); azioni(); } else { clearTimeout(fT); if (!S.aperta) fT = setTimeout(nascondi, 3000); } } };
  document.addEventListener("touchstart", () => { ultimoTocco = Date.now(); }, { passive: true, capture: true });   // il browser fa seguire a ogni tocco un finto movimento del mouse
  let mx = 0, my = 0; document.addEventListener("mousemove", e => { if (Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) < 4) return; mx = e.clientX; my = e.clientY; muovi(e); });
  document.addEventListener("wheel", e => { if (pila.length || S.vert) return; L.volume(L.volume() + (e.deltaY < 0 ? 0.05 : -0.05)); mostra(); }, { passive: true });
  document.addEventListener("mousedown", () => { S.sveglia(); });
  zona.addEventListener("click", () => {
    if (Date.now() - ultimoTocco < 700 || S.appenaIntero()) return; if (S.guida) return S.chiudi(T.guidaTv); if (pila.length) return S.chiudiTutto(); if (T.inTv()) return S.dettagli();
    if (clicT) { clearTimeout(clicT); clicT = 0; S.pieno(); return; } clicT = setTimeout(() => { clicT = 0; L.pausa(); mostra(); }, 260);
  });
  const tutto = $("schermo"), suTasto = e => !!(e.target.closest && e.target.closest("button"));   // anche sopra il cartello «Nessun segnale»
  tutto.addEventListener("touchstart", e => { const t = e.touches[0]; toc = e.touches.length === 1 && !suTasto(e) ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { passive: true });
  tutto.addEventListener("touchmove", e => { if (toc && e.cancelable) e.preventDefault(); }, { passive: false });   // altrimenti scorrere in giu' ricarica la pagina
  tutto.addEventListener("touchend", e => {
    ultimoTocco = Date.now(); if (!toc) return; if (e.cancelable) e.preventDefault(); const t = e.changedTouches[0], dx = t.clientX - toc.x, dy = t.clientY - toc.y, ax = Math.abs(dx), ay = Math.abs(dy); toc = null; if (S.sveglia()) return;
    if (ay > 45 && ay > ax * 1.3) return S.passo(dy < 0 ? 1 : -1); if (ax > 45 && ax > ay * 1.3) { if (S.ritto) return S.passo(dx < 0 ? 1 : -1); return dx > 0 ? T.elenco.apri() : T.menu.apri(); }
    if (ax + ay > 24) return; if (S.guida) return S.chiudi(T.guidaTv); if (clicT) { clearTimeout(clicT); clicT = 0; return S.pieno(); } clicT = setTimeout(() => { clicT = 0; }, 280);
    if (S.com) return S.vert ? comandi(0) : nascondi(); S.com = true; mostra(4500); azioni();
  });

  // ---------- timer di spegnimento ----------
  let spT = 0; S.timer = min => { clearTimeout(spT); S.spegneAlle = min ? Date.now() + min * 6e4 : 0; if (min) spT = setTimeout(() => { T.avviso("Buonanotte. Premi un tasto per restare", 20000); S.saluto = setTimeout(S.spegni, 20000); }, Math.max(1000, min * 6e4 - 20000)); };
  S.spegni = () => { S.spento = true; L.ferma(); L.stato = "spento"; S.chiudiTutto(); nascondi(); $("avviso").hidden = true; $("attesa").hidden = true; $("segnale").hidden = true; try { if (T.app && T.app.dormi) T.app.dormi(); if (T.guscio) T.guscio.accesa(false); if (luce) luce.release(); } catch (e) {} };
  S.accendi = () => { S.spento = false; if (S.canale) { L.canale = null; S.vai(S.canale, { subito: true }); } };
  document.addEventListener("keydown", () => { if (S.saluto) { clearTimeout(S.saluto); S.saluto = 0; S.spegneAlle = 0; $("avviso").hidden = true; } }, true);
  zona.addEventListener("pointerdown", () => { if (S.spento) S.accendi(); if (S.saluto) { clearTimeout(S.saluto); S.saluto = 0; S.spegneAlle = 0; } });

  // ---------- promemoria ----------
  S.prom = mem.leggi("v3.promemoria", []);
  S.eProm = (c, p) => S.prom.some(x => x.k === c.k && x.s === p[0]);
  S.ricorda = (c, p) => { const era = S.eProm(c, p); S.prom = S.prom.filter(x => !(x.k === c.k && x.s === p[0])); if (!era) S.prom.push({ k: c.k, s: p[0], t: p[2] }); mem.scrivi("v3.promemoria", S.prom); T.avviso(era ? "Promemoria tolto" : "Te lo ricordo alle " + T.oraMin(p[0]) + ", mentre guardi la TV"); };
  setInterval(() => {
    const m = T.adessoMin(); let cambia = false; S.prom = S.prom.filter(x => { if (x.s - m > 1) return true; cambia = true; const c = D.perChiave[x.k]; if (!c || m - x.s > 5 || c === S.canale) return false; S.promemoria = c; T.avviso("Sta per iniziare «" + x.t + "» su " + c.nome + (T.inTv() ? ". Premi OK per vederlo" : ""), 25000); setTimeout(() => { if (S.promemoria === c) S.promemoria = null; }, 25000); return false; }); if (cambia) mem.scrivi("v3.promemoria", S.prom);
  }, 15000);
  $("avviso").addEventListener("click", () => { $("avviso").hidden = true; if (S.promemoria) { const c = S.promemoria; S.promemoria = null; S.vai(c, { subito: true }); } });
})();

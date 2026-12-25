/* Tivù Player - elenco canali, guida TV, menu, ricerca. Le liste disegnano solo le righe che si vedono:
   con 20 o con 5000 canali la velocita' e' la stessa. */
(function () {
  "use strict";
  const T = window.T, $ = T.$, D = T.dati, L = T.lettore, G = T.guida, S = T.schermo, mem = T.mem;
  const rem = () => parseFloat(document.documentElement.style.fontSize) || 16;

  // ---------- lista che disegna solo cio' che si vede ----------
  function Righe(box, altezza, disegna, scelto) {
    const den = box.firstElementChild, nodi = []; let voci = [], h = 80, da = -1, sel = -1, chiesto = 0;
    const R = {
      metti(v, i) { voci = v; h = Math.round(altezza() * rem()); den.style.height = v.length * h + "px"; da = -1; sel = i == null ? -1 : T.dentro(i, 0, v.length - 1); R.vista(sel, true); R.disegna(true); },
      disegna(tutto) {
        const alto = box.clientHeight || 600, n = Math.ceil(alto / h) + 3, primo = Math.max(0, Math.min(Math.floor(box.scrollTop / h) - 1, Math.max(0, voci.length - n)));
        if (primo === da && !tutto) return; da = primo;
        while (nodi.length < Math.min(n, voci.length)) { const e = T.el("div"); e.setAttribute("role", "option"); den.appendChild(e); nodi.push(e); e.addEventListener("click", () => { if (e._i != null) { R.sel(e._i, true); scelto(voci[e._i], e._i); } }); }
        for (let k = 0; k < nodi.length; k++) { const i = primo + ((k - primo % nodi.length + nodi.length) % nodi.length), e = nodi[k]; if (i >= voci.length || i >= primo + n) { e.style.display = "none"; e._i = null; continue; } if (e._i !== i || tutto) { e.style.display = ""; e.style.top = i * h + "px"; e._i = i; disegna(e, voci[i], i, i === sel); } }
      },
      sel(i, fermo) { const v = sel; sel = T.dentro(i, 0, voci.length - 1); if (!fermo) R.vista(sel); R.disegna(); nodi.forEach(e => { if (e._i === v || e._i === sel) disegna(e, voci[e._i], e._i, e._i === sel); }); },
      vista(i, centro) { if (i < 0) { box.scrollTop = 0; return; } const a = box.clientHeight || 600, y = i * h, m = h * 1.5; if (centro || y < box.scrollTop + m || y + h > box.scrollTop + a - m) box.scrollTop = centro ? y - (a - h) / 2 : y < box.scrollTop + m ? y - m : y + h - a + m; },
      get i() { return sel; }, get voce() { return voci[sel]; }, get n() { return voci.length; }, get voci() { return voci; }, pagina: () => Math.max(1, Math.floor((box.clientHeight || 600) / h) - 1)
    };
    box.addEventListener("scroll", () => { if (!chiesto) chiesto = requestAnimationFrame(() => { chiesto = 0; R.disegna(); }); }, { passive: true });
    return R;
  }
  const barra = (m, p) => { const b = T.el("div", "barra"), i = T.el("i"); i.style.width = T.dentro((m - p[0]) / p[1] * 100, 1, 100) + "%"; b.appendChild(i); return b; };
  // «stasera»: il programma principale della sera, quello in onda alle 21:30
  function momento(q) { if (q === "ora") return T.adessoMin(); const d = new Date(); if (q === "sera") d.setHours(21, 30, 0, 0); else { d.setDate(d.getDate() + 1); d.setHours(21, 30, 0, 0); } return d / 60000; }

  // ---------- elenco canali ----------
  const E = T.elenco = { el: $("elenco") }; let cat = "tutti", cats = [], suCat = false, quando = "ora", sT = 0;
  const righe = Righe($("eRighe"), () => S.tel ? 4.6 : 5, (e, c, i, sel) => {
    const m = momento(quando), x = quando === "poi" ? G.ora(c).poi : G.ora(c, m).p, via = L.guasti[c.k] ? D.spento(c) || 1 : c === S.canale && L.partito ? 0 : D.spento(c);
    e.className = "can" + (sel && !S.tel && !suCat ? " sel" : "") + (c === S.canale ? " ora" : "") + (x ? "" : " solo") + (via ? " ko" : ""); e.setAttribute("aria-selected", c === S.canale ? "true" : "false");
    let n = e._n; if (!n) { n = e._n = { n: T.el("div", "n"), l: T.el("div", "logo"), t: T.el("div", "t"), b: T.el("b"), s: T.el("span") }; n.t.appendChild(n.b); n.t.appendChild(n.s); e.appendChild(n.n); e.appendChild(n.l); e.appendChild(n.t); }
    n.n.textContent = c.num; T.logo(n.l, c); n.b.textContent = c.nome + ["", " · senza segnale", " · non si apre qui"][via]; if (D.ePref(c)) n.b.appendChild(T.icona("stella"));
    n.s.textContent = x ? (quando === "ora" ? "" : T.oraMin(x[0]) + "  ") + x[2] : ""; n.s.style.display = x ? "" : "none"; if (n.t.childNodes.length > 2) n.t.removeChild(n.t.lastChild); if (x && quando === "ora") n.t.appendChild(barra(m, x));
  }, c => {
    if (S.tel && quando !== "ora") { const p = quando === "poi" ? G.ora(c).poi : G.ora(c, momento(quando)).p; if (p) return T.menu.programma(c, p); }
    entra(c);
  });
  function entra(c) { if (!c) return; if (cat !== D.cat) D.scegliCat(cat); if (!S.vert) S.chiudi(E); S.vai(c, { subito: true }); if (S.vert) E.rifai(true); }
  function disegnaCat() {
    cats = D.categorie(); const b = $("eCat"); T.metti(b, cats.map((c, i) => { const e = T.el("button", "cat" + (c.id === cat ? " qui" : "") + (suCat && c.id === cat ? " sel" : ""), c.nome); e.type = "button"; e.addEventListener("click", ev => { ev.stopPropagation(); e.blur(); E.cat(c.id); }); return e; }));
    const i = cats.findIndex(c => c.id === cat), e = b.children[i]; if (e) { if (S.tel) b.scrollLeft = e.offsetLeft - (b.clientWidth - e.offsetWidth) / 2; else b.scrollTop = e.offsetTop - (b.clientHeight - e.offsetHeight) / 2; }
  }
  E.cat = id => { cat = id; if (S.vert) D.scegliCat(id); disegnaCat(); E.rifai(); };
  E.rifai = fermo => {
    const v = D.della(cat), i = v.indexOf(S.canale), box = $("eRighe"), y = box.scrollTop, era = righe.voce; $("eTitolo").textContent = D.nomeCat(cat) || "Canali"; $("eConta").textContent = v.length + (v.length === 1 ? " canale" : " canali");
    if (fermo) { const k = era ? v.indexOf(era) : i; righe.metti(v, k < 0 ? 0 : k); box.scrollTop = y; righe.disegna(true); } else righe.metti(v, i < 0 ? 0 : i); scheda();
  };
  // a destra, sulla TV e sul PC: che cosa c'e' sul canale scelto
  function scheda() {
    const b = $("eScheda"), c = righe.voce; clearTimeout(sT); if (S.tel) return; if (!c) { T.svuota(b); b.appendChild(T.el("p", "sch-o", "Nessun canale in questa categoria.")); return; }
    const x = G.ora(c), m = T.adessoMin(), l = T.el("div", "logo sch-logo"); T.logo(l, c); const n = [l];
    if (x.p) { n.push(T.el("div", "sch-t", x.p[2]), T.el("div", "sch-o", T.oraMin(x.p[0]) + " – " + T.oraMin(x.p[0] + x.p[1]) + (x.p[4] ? " · " + x.p[4] : ""))); const d = T.el("div", "sch-d"); n.push(d); sT = setTimeout(() => G.trama(c, x.p).then(t => { d.textContent = t; }), 250); }
    else n.push(T.el("div", "sch-t", c.nome), T.el("div", "sch-o", c.gruppi.join(", ")));
    const i = G.indice(c, m), poi = G.di(c).slice(i + 1, i + 7); if (poi.length) { const p = T.el("div", "sch-p"); poi.forEach(y => { const r = T.el("div"); r.appendChild(T.el("i", "", T.oraMin(y[0]))); r.appendChild(document.createTextNode(y[2])); p.appendChild(r); }); n.push(p); }
    T.metti(b, n);
  }
  const aiuto = (b, l) => T.metti(b, l.map(x => { const u = T.el("u"); if (x[2]) { const s = T.el("s"); s.style.background = x[2]; u.appendChild(s); } if (x[0]) u.appendChild(T.el("b", "", x[0] + " ")); u.appendChild(document.createTextNode(x[1])); return u; }));
  const COL = { r: "#e23b2e", v: "#2fa84f", g: "#e8b91e", b: "#3b7be0" };
  E.apri = () => {
    if (S.tel && !S.vert) verticale();
    if (S.vert) return; if (S.pila.indexOf(E) >= 0) return S.chiudi(E); suCat = false; cat = D.cat; S.apri(E); disegnaCat(); E.rifai();
    aiuto($("eAiuto"), T.inTv() ? [["◀", "Categorie"], ["OK", "Guarda"], ["", "Preferito", COL.r], ["", "Cerca", COL.b]] : [["◀", "Categorie"], ["Invio", "Guarda"], ["/", "Cerca"]]);
  };
  E.torna = () => { disegnaCat(); E.rifai(true); };
  E.tasto = k => {
    if (suCat) {
      const i = cats.findIndex(c => c.id === cat);
      if (k === "su" || k === "giu") { const n = cats[(i + (k === "su" ? -1 : 1) + cats.length) % cats.length]; E.cat(n.id); return true; }
      if (k === "dx" || k === "ok") { suCat = false; disegnaCat(); righe.sel(righe.i); return true; } if (k === "sx") { S.chiudi(E); return true; }
    } else {
      if (k === "su" || k === "giu") { const n = righe.n; if (n) { const i = righe.i + (k === "su" ? -1 : 1); if (i < 0 || i >= n) righe.sel((i + n) % n); else righe.sel(i); scheda(); } return true; }
      if (k === "ch+" || k === "ch-") { righe.sel(righe.i + (k === "ch+" ? -1 : 1) * righe.pagina()); scheda(); return true; }
      if (k === "sx") { suCat = true; disegnaCat(); righe.sel(righe.i); return true; } if (k === "dx") { S.chiudi(E); T.guidaTv.apri(righe.voce); return true; } if (k === "ok") { entra(righe.voce); return true; }
    }
    if (k === "rosso" && righe.voce) { D.cambiaPref(righe.voce); E.torna(); return true; } if (k === "blu" || k === "/" || k === "c") { T.cercaTv.apri(); return true; } if (k === "verde" || k === "guida" || k === "g") { S.chiudi(E); T.guidaTv.apri(righe.voce); return true; } if (k === "lista" || k === "l") { S.chiudi(E); return true; } return false;
  };
  E.el.addEventListener("click", e => { if (e.target === E.el || e.target.id === "eScheda") S.chiudi(E); });
  // telefono in verticale: l'elenco e' fisso sotto il video
  function verticale() {
    const q = $("eQuando"); T.metti(q, [["ora", "In onda"], ["poi", "Dopo"], ["sera", "Stasera"], ["domani", "Domani"]].map(x => { const b = T.el("button", quando === x[0] ? "qui" : "", x[1]); b.type = "button"; b.addEventListener("click", () => { quando = x[0]; verticale(); }); return b; }));
    const c = T.el("button", "lente"); c.type = "button"; c.setAttribute("aria-label", "Cerca"); c.appendChild(T.icona("cerca")); c.addEventListener("click", () => T.cercaTv.apri()); q.appendChild(c); cat = D.cat; disegnaCat(); E.rifai(quando !== "ora");
  }
  let eraVert = null;
  T.su("misura", () => { if (S.vert !== eraVert) { eraVert = S.vert; const i = S.pila.indexOf(E); if (i >= 0) S.chiudi(E); if (S.vert) { S.mostra(); S.azioni(); verticale(); } else { quando = "ora"; S.nascondi(); S.mostra(4000); S.azioni(); } } else if (S.vert || S.pila.indexOf(E) >= 0) E.rifai(true); });
  const inVista = () => S.vert || S.pila.indexOf(E) >= 0;
  ["guida", "loghi", "canali", "guasto", "pref"].forEach(ev => T.su(ev, () => { if (!inVista()) return; if (ev === "canali" || ev === "pref") { if (S.vert) cat = D.cat; disegnaCat(); E.rifai(true); } else { righe.disegna(true); if (ev === "guida") scheda(); } }));
  T.su("canale", () => { if (S.vert) { righe.disegna(true); disegnaCat(); } });
  setInterval(() => { if (!document.hidden && inVista()) righe.disegna(true); }, 30000);

  // ---------- guida TV a griglia ----------
  const Q = T.guidaTv = { el: $("guida") }; const AMP = 150; let gC = [], gR = 0, gP = 0, gT = 0, gDa = 0, celle = {}, tT = 0;
  const visibili = () => Math.max(3, Math.floor((window.innerHeight / rem() - (S.tel ? 10.6 : 23)) / 4.2));
  const programmi = (c, a, b) => {   // i programmi nella finestra; dove manca la guida una casella «vuota»
    const l = G.di(c), out = []; let t = a, i = Math.max(0, G.indice(c, a)); for (; i < l.length && l[i][0] < b; i++) { const p = l[i]; if (p[0] + p[1] <= a) continue; if (p[0] > t + 1) out.push({ v: 1, a: t, b: p[0] }); out.push({ p: p, a: p[0], b: p[0] + p[1] }); t = p[0] + p[1]; } if (t < b) out.push({ v: 1, a: t, b: b }); return out;
  };
  const scelta = () => { const c = gC[gR]; if (!c) return null; const l = programmi(c, gDa, gDa + AMP); return l.filter(x => x.a <= gT && x.b > gT)[0] || l[0]; };
  Q.apri = c => {
    if (S.ritto) { if (S.largo) S.pieno(false); return T.avviso("Tocca «Stasera» qui sotto per vedere i programmi"); } if (S.pila.indexOf(Q) >= 0) return S.chiudi(Q); if (!G.dati) G.carica();
    gC = D.giro.slice(); c = c || S.canale; if (gC.indexOf(c) < 0) { gC = D.della("tutti"); } gR = Math.max(0, gC.indexOf(c)); gT = T.adessoMin(); gDa = Math.floor((gT - 20) / 30) * 30; const n = 6; gP = T.dentro(gR - 2, 0, Math.max(0, gC.length - n));
    S.guida = true; S.apri(Q); S.misura(); $("fascia").hidden = true; $("tempoPausa").hidden = true;
    aiuto($("gAiuto"), T.inTv() ? [["OK", "Guarda o ricorda"], ["", "Adesso", COL.r], ["", "Stasera", COL.g], ["", "Domani", COL.b], ["Indietro", "Chiudi"]] : [["Invio", "Guarda o ricorda"], ["O", "Adesso"], ["S", "Stasera"], ["D", "Domani"], ["Esc", "Chiudi"]]); disegnaGuida();
  };
  Q.alChiudere = () => { S.guida = false; S.misura(); S.mostra(3000); };
  function disegnaGuida() {
    const n = visibili(), g = $("gGriglia"); if (gR < gP) gP = gR; if (gR >= gP + n) gP = gR - n + 1; const s = scelta(), m = T.adessoMin(), fine = gDa + AMP, pc = t => (t - gDa) / AMP * 100;
    $("gGiorno").textContent = T.giorno(gDa + 30); const ore = []; for (let t = gDa; t < fine; t += 30) { const o = T.el("span", "", T.oraMin(t)); o.style.left = pc(t) + "%"; ore.push(o); } if (m > gDa && m < fine) { const q = T.el("i"); q.style.left = pc(m) + "%"; ore.push(q); } T.metti($("gOre"), ore); g.style.height = n * 4.2 + "rem";
    const fr = document.createDocumentFragment();
    for (let r = gP; r < Math.min(gC.length, gP + n); r++) {
      const c = gC[r], e = T.el("div", "gr" + (c === S.canale ? " ora" : "")); e.style.top = (r - gP) * 4.2 + "rem"; const h = T.el("div", "gc"); h.appendChild(T.el("b", "", c.num)); const lg = T.el("div", "logo"); T.logo(lg, c); h.appendChild(lg); h.appendChild(T.el("span", "nm", c.nome)); h.addEventListener("click", () => { S.chiudi(Q); S.vai(c, { subito: true }); }); e.appendChild(h);
      const riga = T.el("div", "gp"); programmi(c, gDa, fine).forEach(x => {
        const a = Math.max(x.a, gDa), b = Math.min(x.b, fine), w = (b - a) / AMP * 100, si = r === gR && s && s.a === x.a; const d = T.el("div", "pr" + (x.v ? " vuoto" : "") + (x.a <= m && x.b > m ? " vivo" : "") + (w < 5 ? " stretto" : "") + (si ? " sel" : "")); d.style.left = pc(a) + "%"; d.style.width = w + "%"; if (x.p && x.a <= m && x.b > m && !si) { const q = ((m - a) / (b - a) * 100).toFixed(1) + "%"; d.style.backgroundImage = "linear-gradient(to right, rgba(240,98,75,.26) " + q + ", rgba(240,98,75,0) " + q + ")"; }
        if (x.p) { const t = T.el("b", "", w < 2.5 ? "" : x.p[2]); if (S.eProm(c, x.p)) t.insertBefore(T.el("span", "cam"), t.firstChild); d.appendChild(t); if (w >= 6) d.appendChild(T.el("i", "", T.oraMin(x.p[0]) + (x.p[4] ? " · " + x.p[4] : ""))); d.title = x.p[2]; } else d.appendChild(T.el("b", "", w > 12 ? "Programmi non disponibili" : ""));
        d.addEventListener("click", () => { if (trascinato) return; const era = r === gR && scelta() && scelta().a === x.a; gR = r; gT = Math.max(x.a, gDa); if (era || S.tel) Q.tasto("ok"); else disegnaGuida(); }); riga.appendChild(d);
      });
      e.appendChild(riga); fr.appendChild(e);
    }
    T.svuota(g); g.appendChild(fr); schedaGuida(s);
  }
  function schedaGuida(s) {
    const c = gC[gR], b = $("gScheda"); clearTimeout(tT); if (!c) return T.svuota(b); const p = s && s.p, d = T.el("div", "sch-d"), m = T.adessoMin();
    T.metti(b, [T.el("div", "sch-c", c.num + "  " + c.nome), T.el("div", "sch-t", p ? p[2] : "Programmi non disponibili"), p ? T.el("div", "sch-o", T.giorno(p[0]).replace(/^./, x => x.toUpperCase()) + " " + T.oraMin(p[0]) + " – " + T.oraMin(p[0] + p[1]) + [G.genere(p), p[4], p[0] <= m && p[0] + p[1] > m ? "in onda adesso" : ""].filter(Boolean).map(x => " · " + x).join("")) : null, d]);
    if (p) tT = setTimeout(() => G.trama(c, p).then(t => { d.textContent = t; }), 200);
  }
  Q.tasto = k => {
    const s = scelta(), m = T.adessoMin();
    if (k === "su" || k === "giu") { gR = (gR + (k === "su" ? -1 : 1) + gC.length) % gC.length; } else if (k === "ch+" || k === "ch-") gR = T.dentro(gR + (k === "ch+" ? -1 : 1) * visibili(), 0, gC.length - 1);
    else if (k === "dx") { if (!s) return true; if (s.b >= gDa + AMP - 5) { if (s.b > m + 58 * 60) return true; gDa = Math.ceil((s.b - AMP + 45) / 30) * 30; } gT = s.b + .01; }
    else if (k === "sx") { if (!s) return true; if (s.a <= gDa) { if (gDa <= m - 180) { S.chiudi(Q); return true; } gDa -= 30; gT = Math.max(gDa, s.a - 1); if (s.a <= gDa) gT = gDa; } else gT = Math.max(gDa, s.a - 1); }
    else if (k === "ok") {
      const c = gC[gR]; if (!s || !s.p || (s.a <= m && s.b > m)) { S.chiudi(Q); S.vai(c, { subito: true }); } else T.menu.programma(c, s.p); return true;
    } else if (k === "rosso" || k === "o") { gT = m; gDa = Math.floor((m - 20) / 30) * 30; } else if (k === "giallo" || k === "s") { gT = momento("sera"); gDa = Math.floor((gT - 40) / 30) * 30; } else if (k === "blu" || k === "d") { const d = momento("domani"); gT = gT > m + 12 * 60 ? d + (gT > d - 60 ? 1440 : 0) : d; if (gT > m + 58 * 60) gT = d; gDa = Math.floor((gT - 40) / 30) * 30; }
    else if (k === "verde" || k === "guida" || k === "g") { S.chiudi(Q); return true; } else return false;
    disegnaGuida(); return true;
  };
  Q.torna = disegnaGuida; let trascinato = false, gt = null;
  $("gGriglia").addEventListener("wheel", e => { const d = e.deltaX || (e.shiftKey ? e.deltaY : 0); if (d) { gDa += d > 0 ? 30 : -30; gT = T.dentro(gT, gDa, gDa + AMP - 1); } else { gP = T.dentro(gP + (e.deltaY > 0 ? 1 : -1), 0, Math.max(0, gC.length - visibili())); gR = T.dentro(gR, gP, gP + visibili() - 1); } disegnaGuida(); }, { passive: true });
  $("gGriglia").addEventListener("touchstart", e => { const t = e.touches[0]; gt = { x: t.clientX, y: t.clientY, p: gP, d: gDa }; trascinato = false; }, { passive: true });
  $("gGriglia").addEventListener("touchmove", e => { if (!gt) return; if (e.cancelable) e.preventDefault(); const t = e.touches[0], dx = t.clientX - gt.x, dy = t.clientY - gt.y; if (Math.abs(dx) + Math.abs(dy) < 12) return; trascinato = true; const p = T.dentro(gt.p - Math.round(dy / (4.2 * rem())), 0, Math.max(0, gC.length - visibili())), d = gt.d - Math.round(dx / ($("gGriglia").clientWidth * .8 / AMP) / 30) * 30; if (p === gP && d === gDa) return; gP = p; gDa = d; gR = T.dentro(gR, gP, gP + visibili() - 1); gT = T.dentro(gT, gDa, gDa + AMP - 1); disegnaGuida(); }, { passive: false });
  T.su("guida", () => { if (S.guida) disegnaGuida(); }); T.su("loghi", () => { if (S.guida) disegnaGuida(); }); T.su("misura", () => { if (S.guida) disegnaGuida(); }); setInterval(() => { if (S.guida && !document.hidden) disegnaGuida(); }, 60000);

  // ---------- pannello laterale: menu e scelte, uno dentro l'altro ----------
  const F = { el: $("foglio"), storia: [] }; let velo = null;
  function foglio(o) { if (S.pila.indexOf(F) < 0) { F.storia = []; S.apri(F); velo = T.el("div"); velo.id = "velo"; velo.addEventListener("click", () => S.chiudi(F)); document.body.appendChild(velo); } F.storia.push(o); o.i = o.i || 0; disegnaFoglio(); }
  F.alChiudere = () => { F.storia = []; if (velo) { velo.parentNode.removeChild(velo); velo = null; } if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  F.indietro = () => { if (F.storia.length > 1) { F.storia.pop(); disegnaFoglio(); return true; } return false; };
  function disegnaFoglio() {
    const o = F.storia[F.storia.length - 1]; if (!o) return; F.scrive = false; const v = F.voci = o.voci(); $("oTitolo").textContent = o.titolo; $("oSotto").textContent = o.sotto || ""; $("oSotto").className = o.figura ? "libero" : ""; if (o.figura) $("oSotto").appendChild(o.figura()); o.i = T.dentro(o.i, 0, v.length - 1);
    T.metti($("oVoci"), v.map((x, i) => {
      if (x.campo) { const d = T.el("div", "voce" + (i === o.i && !S.tel ? " sel" : "")); d.appendChild(document.createTextNode(x.nome)); const c = T.el(x.lungo ? "textarea" : "input"); c.id = x.id; if (!x.lungo) c.type = x.tipo || "text"; c.placeholder = x.segna || ""; c.value = o[x.id] || ""; c.addEventListener("input", () => { o[x.id] = c.value; }); d.appendChild(c); x.el = d; x.c = c; return d; }
      const e = T.el("button", "voce" + (i === o.i && !S.tel ? " sel" : "") + (x.scelta ? " scelta" : "")); e.type = "button"; const val = x.valore != null ? x.valore : x.scelta ? "✓" : x.dentro ? "›" : ""; if (val !== "") e.appendChild(T.el("span", "", (x.gira && T.inTv() && i === o.i ? "◀ " + val + " ▶" : val))); e.appendChild(document.createTextNode(x.nome)); if (x.sotto) e.appendChild(T.el("small", "", x.sotto));
      e.addEventListener("click", () => { o.i = i; e.blur(); premi(x); }); x.el = e; return e;
    })); vistaFoglio();
  }
  function vistaFoglio() { const o = F.storia[F.storia.length - 1], x = F.voci[o.i], b = $("oVoci"); b.style.maxHeight = S.tel ? "" : (F.el.clientHeight - b.offsetTop - parseFloat(getComputedStyle(F.el).paddingBottom)) + "px"; if (x && x.el && !S.tel) { const y = x.el.offsetTop; if (y < b.scrollTop + 60) b.scrollTop = y - 60; if (y + x.el.offsetHeight > b.scrollTop + b.clientHeight - 60) b.scrollTop = y + x.el.offsetHeight - b.clientHeight + 60; } }
  function premi(x) { if (x.gira) { x.gira(1); return disegnaFoglio(); } if (x.dentro) return x.dentro(); if (x.fai) { const r = x.fai(); if (r === "resta") return disegnaFoglio(); if (r === "indietro") { F.indietro(); return; } if (r !== "aperto") S.chiudi(F); } }
  F.tasto = (k, e) => {
    const o = F.storia[F.storia.length - 1], x = F.voci[o.i]; if (!o) return false;
    if (k === "su" || k === "giu") { o.i = (o.i + (k === "su" ? -1 : 1) + F.voci.length) % F.voci.length; if (document.activeElement) document.activeElement.blur(); disegnaFoglio(); return true; }
    if (k === "sx" || k === "dx") { if (x && x.gira) { x.gira(k === "sx" ? -1 : 1); disegnaFoglio(); } else if (k === "dx" && x && x.dentro) x.dentro(); else if (k === "sx") { if (!F.indietro()) S.chiudi(F); } return true; }
    if (k === "ok") { if (x && x.campo) { if (document.activeElement === x.c) { x.c.blur(); o.i++; disegnaFoglio(); } else { x.c.focus(); if (T.app && T.app.tastiera) T.app.tastiera(); } } else if (x) premi(x); return true; } if (k === "blu" || k === "menu") { S.chiudi(F); return true; } return false;
  };
  const M = T.menu = {}; const gira = (l, v, metti) => d => { let i = l.findIndex(x => x[0] === v()); i = (i + d + l.length) % l.length; metti(l[i][0]); }; const nomeDi = (l, v) => (l.filter(x => x[0] === v)[0] || l[0])[1];
  const cfg = (k, l, dopo) => ({ valore: nomeDi(l, T.cfg[k]), gira: gira(l, () => T.cfg[k], v => { T.cfg[k] = v; T.salvaCfg(); if (dopo) dopo(v); }) });
  const FORM = [["adatta", "Originale"], ["riempi", "Riempi (taglia i bordi)"], ["allarga", "Allarga"]], QUAL = [["auto", "Automatica"], ["massima", "Massima"], ["risparmio", "Risparmio dati"]], TESTI = [[1, "Normali"], [1.12, "Grandi"], [1.25, "Molto grandi"]], SI = [[true, "Sì"], [false, "No"]], TIMER = [[0, "Spento"], [30, "30 minuti"], [60, "1 ora"], [90, "1 ora e mezza"], [120, "2 ore"]]; let timer = 0;
  M.apri = () => {
    if (S.pila.indexOf(F) >= 0) return S.chiudi(F); const tv = T.inTv();
    foglio({ titolo: "Menu", voci: () => {
      const c = S.canale, t = L.tracce(), l = [{ nome: "Cerca", sotto: "Canali e programmi", fai: () => { S.chiudi(F); T.cercaTv.apri(); return "aperto"; } }];
      if (!S.spegneAlle) timer = 0; l.push({ nome: "Timer di spegnimento", valore: S.spegneAlle ? "alle " + T.ora(S.spegneAlle) : "Spento", gira: gira(TIMER, () => timer, v => { timer = v; S.timer(v); }) });
      if (t.audio.length > 1 || t.sub.length) l.push({ nome: "Audio e sottotitoli", dentro: M.tracce }); l.push(Object.assign({ nome: "Formato immagine" }, cfg("formato", FORM, L.formato)));
      if (c) l.push({ nome: "Questo canale", valore: c.nome, dentro: M.canale }); l.push({ nome: "Regione", valore: T.cfg.regione || "Non scelta", dentro: () => M.regione() }); if (D.propria) l.push({ nome: "Sintonizza i canali", sotto: "Cerca quali si vedono da qui", fai: () => { S.chiudi(F); T.sintonia.apri(); return "aperto"; } }); l.push({ nome: "Liste di canali", valore: D.lista ? D.lista.name : "Tivù", dentro: M.liste }); l.push({ nome: "Impostazioni", dentro: M.impostazioni }); l.push({ nome: tv ? "Tasti del telecomando" : S.tel ? "Come si usa" : "Tasti e comandi", dentro: M.tasti }); if (!T.app && !T.sede && !M.perAndroid()) l.push({ nome: tv ? "App per questo televisore" : "Scarica l'app", sotto: tv ? "Senza la barra del browser" : "Televisore, telefono, computer", dentro: M.scarica }); l.push({ nome: "Informazioni", dentro: M.info }); if (M.perAndroid()) l.unshift({ nome: "Scarica l'app per Android", sotto: "Il file arriva subito, senza uscire da Tivù", fai: M.apk }); if (T.nuova && T.nuova.v) l.unshift({ nome: "Aggiorna Tivù", sotto: "La versione " + T.nuova.v + " è pronta", fai: T.nuova.passa }); if (tv) l.push({ nome: "Spegni", fai: () => { S.chiudi(F); S.spegni(); } }); return l;
    } });
  };
  M.impostazioni = () => foglio({ titolo: "Impostazioni", voci: () => [
    Object.assign({ nome: "Qualità video" }, cfg("qualita", QUAL, L.qualita)), Object.assign({ nome: "Grandezza dei testi" }, cfg("testo", TESTI, S.misura)), Object.assign({ nome: "Orologio sempre visibile" }, cfg("orologio", SI)), Object.assign({ nome: "Freccia su", sotto: "Quale canale mette" }, cfg("inverti", [[false, "Il successivo"], [true, "Il precedente"]])),
    T.inTv() ? Object.assign({ nome: "Margine ai bordi", sotto: "Per i televisori che tagliano l'immagine" }, cfg("bordo", SI, S.misura)) : null, Object.assign({ nome: "Aspetto" }, cfg("modo", [["auto", "Automatico"], ["tv", "Televisore"], ["schermo", "Computer o telefono"]], S.misura)), { nome: "Aggiorna canali e guida", fai: () => { mem.togli("v3.righe"); mem.togli("v3.tessereAt"); D.righe = null; D.avvia().then(() => { D.caricaLoghi(); return G.carica(true); }).then(() => T.avviso(G.stato ? "Guida TV non disponibile, riprova più tardi" : "Canali e guida aggiornati"), () => T.avviso("Non riesco ad aggiornare i canali")); } },
    { nome: "Ripristina tutto", sotto: "Cancella preferiti e impostazioni", dentro: () => foglio({ titolo: "Ripristinare tutto?", sotto: "Preferiti, regione, promemoria e impostazioni tornano come la prima volta. Le tue liste restano.", voci: () => [{ nome: "No, lascia com'è", fai: () => "indietro" }, { nome: "Sì, ripristina", fai: () => { const v = []; for (let i = 0; i < localStorage.length; i++) if (/^tivu\.v3/.test(localStorage.key(i))) v.push(localStorage.key(i)); v.forEach(k => localStorage.removeItem(k)); localStorage.setItem("tivu.v3.portati", "true"); location.reload(); } }] }) }
  ].filter(Boolean) });
  M.tracce = () => foglio({ titolo: "Audio e sottotitoli", voci: () => { const t = L.tracce(), l = []; if (t.audio.length > 1) t.audio.forEach((n, i) => l.push({ nome: "Audio: " + n, scelta: i === t.a, fai: () => { L.scegliAudio(i); return "resta"; } })); if (t.sub.length) { l.push({ nome: "Sottotitoli spenti", scelta: t.s < 0, fai: () => { L.scegliSub(-1); return "resta"; } }); t.sub.forEach((n, i) => l.push({ nome: "Sottotitoli: " + n, scelta: i === t.s, fai: () => { L.scegliSub(i); return "resta"; } })); } if (!l.length) l.push({ nome: "Questo canale ha una sola traccia audio", fai: () => {} }); return l; } });
  M.canale = () => { const c = S.canale; foglio({ titolo: c.num + "  " + c.nome, voci: () => {
    const l = [{ nome: D.ePref(c) ? "Togli dai preferiti" : "Aggiungi ai preferiti", fai: () => { D.cambiaPref(c); S.aggiorna(); return "resta"; } }]; const f = L.fonti(c), m = mem.leggi("v3.fonteScelta", {})[c.k];
    if (L.puoRitardare()) l.push({ nome: "Ritarda l'audio", sotto: "Se le voci arrivano prima delle labbra", valore: L.ritardo(c) + " ms", gira: d => L.mettiRitardo(c, L.ritardo(c) + d * 100) });
    if (f.length > 1) l.push({ nome: "Fonte", valore: m ? (f.filter(x => x.u === m)[0] || f[0]).nome : "Automatica", gira: d => { const v = [""].concat(f.map(x => x.u)); L.scegliFonte(c, v[(v.indexOf(m || "") + d + v.length) % v.length]); } });
    const nas = D.nascosti.indexOf(c.k) >= 0; l.push({ nome: nas ? "Mostra di nuovo nell'elenco" : "Nascondi questo canale", sotto: nas ? "" : "Lo ritrovi nella categoria Nascosti", fai: () => { D.nascondi(c, !nas); T.avviso(nas ? c.nome + " è di nuovo nell'elenco" : c.nome + " nascosto"); if (!nas) S.passo(1); } }); l.push({ nome: "Riapri il canale", fai: () => { L.apri(c, { dasolo: true }); } }); l.push({ nome: "Dettagli tecnici", sotto: "Da fotografare se un canale non parte", dentro: () => M.dettagli(c) }); return l;
  } }); };
  M.dettagli = c => { const v = document.createElement("video"), ms = window.MediaSource; foglio({ titolo: c.num + "  " + c.nome, sotto: "Tivù " + T.versione + " · " + new Date().toLocaleString("it-IT") + "\nStato: " + (L.partito ? "in onda, " + L.altezza() + "p" : L.stato || "-") + (L.partito && L.ritardo(c) ? " · audio +" + L.ritardo(c) + " ms" + (L.puoRitardare() ? "" : " (non applicabile con questo lettore)") : "") + "\n\n" + (L.diario.length ? L.diario.map((x, i) => (i + 1) + ". " + x).join("\n") : "nessun tentativo") + "\n\nHLS dell'apparecchio: " + (v.canPlayType("application/vnd.apple.mpegurl") || "no") + " · MSE: " + (ms ? "sì" : "no") + " · schermo intero: " + (document.fullscreenElement || document.webkitFullscreenElement ? "sì" : "no") + "\n" + navigator.userAgent, voci: () => [{ nome: "Riapri il canale", fai: () => { L.apri(c, { dasolo: true }); } }] }); };
  M.regione = prima => foglio({ prima: prima, titolo: "In che regione sei?", sotto: "I canali locali vanno al 10 e dal 71 in poi, come sul televisore.", i: Math.max(0, D.REGIONI.indexOf(T.cfg.regione) + 1), voci: () => [["", prima ? "Più tardi" : "Nessuna"]].concat(D.REGIONI.map(r => [r, r])).map(r => { const n = r[0] ? D.canali.filter(c => c.gruppi.indexOf(r[0]) >= 0).length : 0; return { nome: r[1], valore: n ? n + (n === 1 ? " canale" : " canali") : T.cfg.regione === r[0] && !prima ? "✓" : "", scelta: !prima && T.cfg.regione === r[0], fai: () => { T.cfg.regione = r[0]; T.salvaCfg(); mem.scrivi("v3.chiesto", true); D.rinumera(); if (prima) setTimeout(T.sintonia.chiedi, 60); else if (r[0]) T.avviso(n ? r[0] + ": " + n + (n === 1 ? " canale locale" : " canali locali") : "Per ora nessun canale locale in " + r[0]); } }; }) });
  M.programma = (c, p) => {
    const o = { titolo: p[2], sotto: "", voci: () => { const m = T.adessoMin(), l = [], vivo = p[0] <= m && p[0] + p[1] > m; l.push({ nome: vivo ? "Guarda adesso" : "Vai su " + c.nome, fai: () => { S.chiudiTutto(); if (D.giro.indexOf(c) < 0) D.scegliCat("tutti"); S.vai(c, { subito: true }); return "aperto"; } }); if (vivo && !T.app && m - p[0] > 1) l.push({ nome: "Guarda dall'inizio", fai: () => { S.chiudiTutto(); if (D.giro.indexOf(c) < 0) D.scegliCat("tutti"); S.dallInizio(c); return "aperto"; } }); if (p[0] > m) l.unshift({ nome: S.eProm(c, p) ? "Togli il promemoria" : "Ricordamelo", fai: () => { S.ricorda(c, p); } }); return l; } };
    const capo = c.nome + " · " + T.giorno(p[0]) + " " + T.oraMin(p[0]) + " – " + T.oraMin(p[0] + p[1]) + (p[4] ? "\n" + p[4] : ""); o.sotto = capo; foglio(o); G.trama(c, p).then(t => { if (t) { o.sotto = capo + "\n\n" + t; if (F.storia[F.storia.length - 1] === o) disegnaFoglio(); } });
  };
  M.liste = () => { let tutte = []; const o = { titolo: "Liste di canali", sotto: "Tivù ha già la sua. Puoi aggiungere una lista M3U tua.", voci: () => [{ nome: "Tivù", scelta: !D.lista, sotto: "Canali in chiaro italiani", fai: () => usa(T.liste.BASE) }].concat(tutte.map(l => ({ nome: l.name, sotto: (l.count || 0) + " canali", scelta: !!D.lista && D.lista.id === l.id, dentro: () => foglio({ titolo: l.name, voci: () => [{ nome: "Guarda questa lista", fai: () => usa(l.id) }, { nome: "Elimina", fai: () => { T.liste.togli(l.id).then(() => { if (D.lista && D.lista.id === l.id) usa(T.liste.BASE); }); T.avviso("Lista eliminata"); } }] }) })), [{ nome: "Aggiungi una lista", dentro: aggiungi }]) }; foglio(o); T.liste.tutte().then(l => { tutte = l; if (F.storia[F.storia.length - 1] === o) disegnaFoglio(); }); };
  function usa(id) { D.usaLista(id).then(() => { D.scegliCat("tutti"); const c = D.perChiave[S.canale && S.canale.k] || D.giro[0]; S.chiudiTutto(); if (c) S.vai(c, { subito: true }); T.avviso((D.lista ? D.lista.name : "Tivù") + ": " + D.canali.length + " canali"); }, () => T.avviso("Non riesco ad aprire questa lista")); return "aperto"; }
  // una lista di indirizzi http dal browser non parte: meglio dirlo subito, con la strada giusta, che canale per canale
  function bloccati() {
    const l = D.lista && D.canali, n = l ? l.filter(c => c.fonti.every(L.misto)).length : 0; if (!n) return; const tutti = n === l.length; $("avviso").hidden = true;
    foglio({ titolo: (tutti ? "Tutti i canali usano" : n === 1 ? "Un canale usa" : n + " canali su " + l.length + " usano") + " indirizzi http", sotto: "La lista è salvata, ma il browser blocca gli indirizzi http quando la pagina è sicura, com'è Tivù. Non dipende dalla lista.\n\n" + (M.perAndroid() ? "Nell'app Tivù per Android si aprono: scaricala e aggiungi lì la stessa lista." : T.inTv() ? "Nell'app Tivù per questo televisore si aprono: Menu, App per questo televisore. Poi aggiungi lì la stessa lista." : (M.puoSbloccare() ? "Puoi sbloccarli in questo browser, oppure aprirli" : "Si aprono") + " nell'app Tivù per Android e per i televisori. Da qui puoi anche passarli a VLC, uno alla volta."),
      voci: () => (M.perAndroid() ? [{ nome: "Scarica l'app per Android", fai: M.apk }] : T.inTv() ? [{ nome: "App per questo televisore", dentro: M.scarica }] : M.puoSbloccare() ? [{ nome: "Sblocca i canali http", dentro: M.sblocca }] : []).concat([{ nome: "Ho capito", fai: () => {} }]) });
  }
  function aggiungi() {
    const salva = (o, s) => { if (!s || !s.trim()) { T.avviso("Scrivi l'indirizzo della lista"); return "resta"; } T.avviso("Leggo la lista…", 20000); T.liste.aggiungi((o.nomeLista || "").trim(), s).then(r => { usa(r.id); setTimeout(bloccati, 1500); }, e => T.avviso(e.message, 6000)); return "resta"; };
    const o = { titolo: "Aggiungi una lista", sotto: "Incolla l'indirizzo di una lista M3U, oppure scegli un file.", voci: () => [{ nome: "Nome", campo: 1, id: "nomeLista", segna: "La mia lista" }, { nome: "Indirizzo", campo: 1, id: "indirizzo", tipo: "url", segna: "https://" }, { nome: "Aggiungi", fai: () => salva(o, o.indirizzo) }].concat(T.inTv() ? [] : [{ nome: "Da file", fai: () => { const f = T.el("input"); f.type = "file"; f.accept = ".m3u,.m3u8,.txt,audio/x-mpegurl,application/x-mpegurl"; f.addEventListener("change", () => { const x = f.files[0]; if (!x) return; const r = new FileReader(); r.onload = () => { if (!o.nomeLista) o.nomeLista = x.name.replace(/\.\w+$/, ""); salva(o, r.result); }; r.readAsText(x); }); f.click(); return "resta"; } }]) }; foglio(o);
  }
  M.tasti = () => foglio({ titolo: T.inTv() ? "Tasti del telecomando" : S.tel ? "Come si usa" : "Tasti e comandi", voci: () => (T.inTv() ? [["Su e giù, CH+ e CH−", "Cambia canale"], ["0 – 9", "Vai al numero"], ["0", "Canale precedente"], ["OK", "Programma e comandi"], ["Sinistra", "Elenco canali"], ["Destra", "Guida TV"], ["Rosso", "Preferito"], ["Verde", "Guida TV"], ["Giallo", "Canale precedente"], ["Blu", "Menu"], ["Pausa", "Ferma la diretta"], ["OK, su, poi sinistra e destra", "Salta di 5 secondi; tieni premuto per correre"], ["In pausa o indietro nel tempo", "Sinistra e destra saltano subito"], ["Indietro", "Chiudi"]] : S.tel ? [["Tocca il video, poi ‹ o ›", "Canale prima o dopo"], ["Scorri su o giù sul video", "Cambia canale"], ["Due tocchi sul video", "Schermo intero"], ["A schermo intero, l'icona del telefono", "Verticale o orizzontale"], ["In orizzontale, scorri a destra", "Elenco canali"], ["In orizzontale, scorri a sinistra", "Menu"]] : [["↑ ↓", "Cambia canale"], ["0 – 9", "Vai al numero"], ["0", "Canale precedente"], ["←", "Elenco canali"], ["→", "Guida TV"], ["Spazio o clic", "Pausa"], ["Rotella, + −", "Volume"], ["M", "Muto"], ["F o doppio clic", "Schermo intero"], ["/", "Cerca"]]).map(x => ({ nome: x[1], valore: x[0], fai: () => "resta" })) });
  // Tivù aperta nel browser di un telefono Android: il file dell'app si scarica da qui, senza passare da un'altra pagina.
  // Sta nello stesso sito (cartella firmate): e' lo stesso, gia' firmato, della pubblicazione su GitHub
  M.perAndroid = () => T.piatta.android && T.piatta.tel && !T.app && !T.guscio && !T.sede;
  const prendi = f => { const a = T.el("a"); a.href = "firmate/" + f; a.download = f; a.hidden = true; document.body.appendChild(a); a.click(); setTimeout(() => document.body.removeChild(a), 1000); };
  M.apk = () => {
    prendi("Tivu-Android.apk"); mem.scrivi("v3.invito", 1); invito();
    foglio({ titolo: "Tivù per Android", sotto: "Il file si sta scaricando: è piccolo, bastano pochi secondi. Se il browser chiede conferma, scarica comunque.\n\n1. Apri Tivu-Android.apk dalla notifica, oppure da Download.\n2. La prima volta Android chiede il permesso: accendi «Consenti da questa origine» e torna indietro.\n3. Tocca Installa. Se Play Protect avvisa che non conosce l'app, scegli «Altri dettagli» e poi «Installa comunque».\n\nSu un Samsung l'installazione può essere fermata da «Blocco automatico»: spegnilo in Impostazioni, Sicurezza e privacy, e poi riaccendilo.",
      voci: () => [{ nome: "Ho capito", fai: () => {} }, { nome: "Scarica di nuovo", fai: () => { prendi("Tivu-Android.apk"); T.avviso("Scarico di nuovo il file"); return "resta"; } }, { nome: "App per televisore e computer", fai: () => { location.href = "scarica.html"; } }] }); return "aperto";
  };
  function invito() { const si = M.perAndroid() && S.vert && !mem.leggi("v3.invito", 0), e = $("invito"); if (e.hidden === !si) return; e.hidden = !si; if (S.vert) E.rifai(); }
  $("iScarica").addEventListener("click", e => { e.stopPropagation(); M.apk(); }); $("iVia").appendChild(T.icona("chiudi")); $("iVia").addEventListener("click", e => { e.stopPropagation(); mem.scrivi("v3.invito", 1); invito(); T.avviso("La ritrovi nel Menu", 2500); }); T.su("misura", invito);
  // Chrome ed Edge sul computer possono aprire gli indirizzi http, se glielo si permette per questo sito soltanto
  M.puoSbloccare = () => location.protocol === "https:" && !T.inTv() && !T.piatta.tel && !T.piatta.android && !T.piatta.ios && /Chrom(e|ium)\/\d/.test(navigator.userAgent);
  M.sblocca = () => {
    foglio({ titolo: "Sblocca i canali http", sotto: "Si fa una volta sola, e vale soltanto per Tivù:\n\n1. Clicca l'icona a sinistra dell'indirizzo, in alto, e apri «Impostazioni sito».\n2. Cerca «Contenuti non sicuri» e scegli «Consenti».\n3. Torna qui e ricarica la pagina.\n\nGli indirizzi http non sono cifrati: usali solo con liste di cui ti fidi. Alcuni canali rifiutano comunque i siti web, e partono solo nell'app.",
      voci: () => [{ nome: "Ricarica la pagina", fai: () => { location.reload(); return "resta"; } }, { nome: "Chiudi", fai: () => {} }] }); return "aperto";
  };
  M.scarica = () => {   // sul televisore il file serve di solito al computer: si passa dal telefono o dal PC
    if (!T.inTv()) { location.href = "scarica.html"; return; } const lg = T.piatta.webos, sa = T.piatta.tizen;
    foglio({ titolo: "App per questo televisore", sotto: (lg || sa ? "Si installa da un computer, una volta sola. " : "") + "Inquadra il codice col telefono, oppure apri dal computer:\ntivuplayer.github.io/scarica", figura: () => { const i = T.el("img", "qr"); i.src = "scarica-qr.svg"; i.alt = "Codice QR di tivuplayer.github.io/scarica"; return i; }, voci: () => (T.piatta.android ? [{ nome: "Scarica adesso", sotto: "Se questo browser sa scaricare i file, come Downloader", fai: () => { prendi("Tivu-GoogleTV.apk"); return "resta"; } }] : []).concat([{ nome: "Fatto", fai: () => "indietro" }]) });
  };
  M.info = () => foglio({ titolo: "Tivù " + T.versione, sotto: "Tivù non trasmette nulla: apre i flussi in chiaro che i canali pubblicano su internet. Alcuni si vedono solo dall'Italia.", voci: () => { const n = D.della("tutti").length, tutti = D.canali.length, g = D.della("tutti").filter(G.ha).length, h = L.altezza(); return [{ nome: "Canali", valore: String(n), sotto: tutti > n ? "Altri " + (tutti - n) + " qui non si aprono o li hai nascosti" : "", fai: () => "resta" }, { nome: "Con la guida TV", valore: String(g), fai: () => "resta" }, { nome: "Immagine", valore: L.partito && h ? h + "p · aperto in " + (L.msApertura / 1000).toFixed(1).replace(".", ",") + " s" : "nessuna", fai: () => "resta" }, { nome: "Lettore", valore: L.passo ? { hls: "HLS", dash: "DASH", ts: "MPEG-TS", nativo: "Dell'apparecchio", app: "App per TV" }[L.passo.e] : "–", sotto: L.diario ? L.diario.slice(-3).join("\n") : "", fai: () => "resta" }].concat(T.guscio ? [{ nome: "App per Android", valore: T.guscio.versione(), fai: () => "resta" }] : [], T.app || T.sede ? [] : [{ nome: "Apri la versione classica", sotto: "La vecchia Tivù Player", fai: () => { location.href = "classica.html"; } }]); } });

  // ---------- cerca ----------
  const C = T.cercaTv = { el: $("cerca"), get scrive() { return !T.inTv(); } }; let testo = "", dove = 0, tC = 0; const TAS = "abcdefghijklmnopqrstuvwxyz0123456789".split("").concat(["spazio", "canc", "tutto"]);
  const trovati = Righe($("cRighe"), () => S.tel ? 4.6 : 5, (e, x, i, sel) => { const c = x.c, p = x.p; e.className = "can" + (sel && !S.tel && dove < 0 ? " sel" : "") + (p ? "" : " solo"); T.svuota(e); e.appendChild(T.el("div", "n", c.num)); const l = T.el("div", "logo"); T.logo(l, c); e.appendChild(l); const t = T.el("div", "t"), m = T.adessoMin(); t.appendChild(T.el("b", "", p ? c.nome + " · " + (p[0] <= m ? "in onda adesso" : T.giorno(p[0]) + " " + T.oraMin(p[0])) : c.nome)); if (p) t.appendChild(T.el("span", "", p[2])); e.appendChild(t); }, x => apriTrovato(x));
  function apriTrovato(x) { if (!x) return; const m = T.adessoMin(); if (x.p && x.p[0] > m) return M.programma(x.c, x.p); S.chiudiTutto(); if (D.giro.indexOf(x.c) < 0) D.scegliCat("tutti"); S.vai(x.c, { subito: true }); if (S.vert) E.rifai(); }
  function tastiera() { T.metti($("cTasti"), TAS.map((k, i) => { const b = T.el("button", (k.length > 1 ? "largo" : "") + (i === dove ? " sel" : ""), { spazio: "Spazio", canc: "Cancella", tutto: "Svuota" }[k] || k.toUpperCase()); b.type = "button"; b.addEventListener("click", () => { dove = i; batti(k); }); return b; })); }
  function batti(k) { testo = k === "canc" ? testo.slice(0, -1) : k === "tutto" ? "" : testo + (k === "spazio" ? " " : k); $("cTesto").value = testo; tastiera(); cerca(); }
  function cerca() { clearTimeout(tC); tC = setTimeout(() => { const r = D.cerca(testo); trovati.metti(r.canali.slice(0, 60).map(c => ({ c: c })).concat(r.programmi), 0); let v = $("cRighe").querySelector(".c-vuoto"); if (v) v.parentNode.removeChild(v); if (!trovati.n) { v = T.el("div", "c-vuoto", testo.trim() ? "Nessun canale o programma con «" + testo.trim() + "»." : "Scrivi il nome di un canale o di un programma: cerco anche nella guida dei prossimi giorni."); $("cRighe").appendChild(v); } }, 120); }
  C.apri = () => { S.chiudi(E); testo = ""; dove = 0; $("cTesto").value = ""; $("cTesto").readOnly = T.inTv(); S.apri(C); tastiera(); cerca(); if (!T.inTv()) setTimeout(() => $("cTesto").focus(), 30); }; C.alChiudere = () => $("cTesto").blur();
  $("cTesto").addEventListener("input", () => { testo = $("cTesto").value; cerca(); });
  C.tasto = k => {
    if (T.inTv()) {
      if (dove < 0) { if (k === "su" || k === "giu") { trovati.sel(trovati.i + (k === "su" ? -1 : 1)); return true; } if (k === "sx") { dove = 0; tastiera(); trovati.sel(trovati.i); return true; } if (k === "ok") { apriTrovato(trovati.voce); return true; } return true; }
      const riga = dove < 36 ? Math.floor(dove / 6) : 6, col = dove < 36 ? dove % 6 : (dove - 36) * 2;
      if (k === "ok") { batti(TAS[dove]); return true; } if (k === "dx") { if (dove < 36 ? col === 5 : dove === 38) { if (trovati.n) { dove = -1; tastiera(); trovati.sel(trovati.i < 0 ? 0 : trovati.i); } } else { dove++; tastiera(); } return true; } if (k === "sx") { if (col > 0) { dove--; tastiera(); } return true; }
      if (k === "giu") { dove = riga >= 5 ? (riga === 5 ? 36 + Math.min(2, col >> 1) : dove) : dove + 6; tastiera(); return true; } if (k === "su") { dove = riga === 6 ? 30 + col : riga > 0 ? dove - 6 : dove; tastiera(); return true; } if (/^[a-z ]$/.test(k)) { batti(k === " " ? "spazio" : k); return true; } if (k === "giallo") { batti("canc"); return true; } return true;
    }
    if (k === "su" || k === "giu") { dove = -1; trovati.sel(trovati.i + (k === "su" ? -1 : 1)); return true; } if (k === "ok") { apriTrovato(trovati.voce); return true; } return false;
  };
})();

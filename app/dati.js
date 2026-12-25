/* Tivù Player - canali e guida TV: dalla lista M3U a un elenco ordinato come quello di un televisore. */
(function () {
  "use strict";
  const T = window.T, mem = T.mem, TAB = window.TIVU_CANALI || { nomi: {}, regioni: {}, gruppi: {}, filmdiserie: [] };
  const RAMO = "https://raw.githubusercontent.com/tivuplayer/tivuplayer.github.io/epg/";
  const D = T.dati = { canali: [], perChiave: {}, giro: [], cat: "tutti", lista: null };
  D.REGIONI = Object.keys(TAB.regioni);

  // ---------- lettura della lista M3U ----------
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  const entita = s => String(s || "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (t, e) => e[0] === "#" ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || t);
  function attributi(s) { const a = {}; s.replace(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g, (_, k, x, y) => { a[k.toLowerCase()] = x != null ? x : y || ""; return ""; }); return a; }
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
  D.leggiM3U = (testo, base) => {
    const out = []; let testa = {}, info = null, gruppo = "";
    String(testo || "").replace(/^\ufeff/, "").split(/\r?\n/).forEach(riga => {
      riga = riga.trim(); if (!riga) return;
      if (/^#EXTM3U/i.test(riga)) { testa = Object.assign(testa, attributi(riga)); return; }
      if (/^#EXTINF/i.test(riga)) {
        const a = attributi(riga); const nudo = riga.replace(/=("[^"]*"|'[^']*')/g, m => "=" + new Array(m.length).join("_")); const v = nudo.indexOf(",");
        info = { a: a, nome: entita(v < 0 ? a["tvg-name"] : riga.slice(v + 1)).trim() }; return;
      }
      if (/^#EXTGRP:/i.test(riga)) { gruppo = riga.slice(8).trim(); return; }
      if (riga[0] === "#") return;
      let u = riga; const bar = u.indexOf("|"); if (bar > 0) u = u.slice(0, bar).trim();
      const assoluto = /^[a-z][\w+.-]*:\/\/\S+$/i.test(u);
      if (/[\s<>"{}]/.test(u) || (!assoluto && !(info && base))) { info = null; gruppo = ""; return; }
      if (!assoluto) try { u = new URL(u, base).href; } catch (e) { info = null; return; }
      const a = info ? info.a : {}, nome = (info && info.nome) || a["tvg-name"] || "Canale " + (out.length + 1);
      out.push({ nome: nome, url: u, logo: a["tvg-logo"] || "", gruppo: entita(a["group-title"] || gruppo).split(";")[0].trim(), id: a["tvg-id"] || "", num: +a["tvg-chno"] || 0 });
      info = null; gruppo = "";
    });
    return { righe: out, guida: testa["url-tvg"] || testa["x-tvg-url"] || "" };
  };

  // ---------- dai nomi della lista ai canali del televisore ----------
  // Numeri veri del digitale terrestre per i nazionali; i canali della regione scelta stanno al 10-19 e dal 71,
  // come su un televisore; ogni altra regione ha il suo blocco. Doppioni uniti: diventano fonti di riserva.
  D.costruisci = (righe, propria) => {
    const out = [], per = {}, perUrl = {};
    righe.forEach(r => {
      const base = T.chiave(r.nome); if (!base) return;
      const t = TAB.nomi[base] || {}; const vecchia = hash(r.nome + "\n" + r.url); if (propria && t.u) r = Object.assign({}, r, { url: t.u });
      if (t.via && propria) return;
      let g = (propria && (t.g || TAB.gruppi[T.chiave(r.gruppo)])) || r.gruppo || "Altri";
      const gia = perUrl[r.url] || (per[base] && per[base].gruppo === g ? per[base] : null);
      if (gia && T.chiave(gia.lista) === base) { if (gia.fonti.indexOf(r.url) < 0) gia.fonti.push(r.url); if (gia.gruppi.indexOf(g) < 0) gia.gruppi.push(g); gia.vecchie.push(vecchia); return; }
      let k = base; if (per[k]) { k = base + "." + T.chiave(g); let n = 2; while (per[k]) k = base + "." + n++; }
      const c = { k: k, num: 0, nome: t.m || r.nome, lista: r.nome, logo: r.logo, gruppo: g, gruppi: [g], cat: (t.c || "").split(" ").filter(Boolean), fonti: [r.url].concat(t.f || []), rivedi: t.r || [], id: t.e === "-" ? "" : t.e || r.id.toLowerCase(), certo: !!t.e, muta: t.e === "-", vecchie: [vecchia], lcn: t.n || r.num || 0, per: t.per || "" };
      if (propria && TAB.filmdiserie.indexOf(T.chiave(r.gruppo)) >= 0 && c.cat.indexOf("film") < 0 && c.cat.indexOf("sport") < 0) c.cat.push("film");
      if (!c.cat.length && /^sport$/i.test(r.gruppo)) c.cat.push("sport");
      per[k] = c; perUrl[r.url] = c; out.push(c);
    });
    out.forEach(c => { if (c.per && per[c.per]) { per[c.per].fonti = per[c.per].fonti.concat(c.fonti); } });
    // un codice della guida scritto uguale su canali diversi e' quasi sempre sbagliato: resta solo a chi ha quel nome
    const conta = {}; out.forEach(c => { if (c.id && !c.certo) conta[c.id] = (conta[c.id] || 0) + 1; });
    out.forEach(c => { if (c.id && !c.certo && conta[c.id] > 1 && T.chiave(c.id.replace(/\.[a-z]{2}$/, "")) !== T.chiave(c.nome)) c.id = ""; });
    // numeri
    const usati = {}; const prendi = (c, n) => { while (usati[n]) n++; usati[n] = c; c.num = n; };
    out.forEach(c => { if (c.lcn && !usati[c.lcn]) { usati[c.lcn] = c; c.num = c.lcn; } });
    const mia = T.cfg.regione, slot = []; let i;
    for (i = 10; i <= 19; i++) slot.push(i); for (i = 71; i <= 99; i++) slot.push(i);
    const resto = {};
    out.forEach(c => {
      if (c.num) return;
      if (mia && c.gruppi.indexOf(mia) >= 0) { while (slot.length && usati[slot[0]]) slot.shift(); if (slot.length) { usati[slot[0]] = c; c.num = slot.shift(); return; } }
      const b = !propria ? 1 : TAB.regioni[c.gruppo] || (c.gruppo === "Web TV" ? 160 : 101);   // una lista personale si conta da 1
      prendi(c, Math.max(b, resto[b] || 0)); resto[b] = c.num + 1;
    });
    out.sort((a, b) => a.num - b.num);
    return out;
  };

  D.imposta = (righe, propria) => {
    D.righe = righe; D.propria = propria; const attuale = D.canali;
    D.canali = D.costruisci(righe, propria); D.perChiave = {}; D.canali.forEach(c => { D.perChiave[c.k] = c; });
    portaPreferiti(); D.rifaGiro(); if (attuale.length) T.di("canali");
  };
  D.numero = n => { for (let i = 0; i < D.canali.length; i++) if (D.canali[i].num === n) return D.canali[i]; return null; };

  // ---------- preferiti, nascosti, recenti: legati al nome del canale, non all'indirizzo che cambia ----------
  D.pref = mem.leggi("v3.pref", []); D.nascosti = mem.leggi("v3.nascosti", []); D.recenti = mem.leggi("v3.recenti", []);
  D.ePref = c => D.pref.indexOf(c.k) >= 0;
  D.cambiaPref = c => { const i = D.pref.indexOf(c.k); if (i < 0) D.pref.push(c.k); else D.pref.splice(i, 1); mem.scrivi("v3.pref", D.pref); if (D.cat === "pref") D.rifaGiro(); T.di("pref", c); return i < 0; };
  D.nascondi = (c, si) => { const i = D.nascosti.indexOf(c.k); if (si && i < 0) D.nascosti.push(c.k); if (!si && i >= 0) D.nascosti.splice(i, 1); mem.scrivi("v3.nascosti", D.nascosti); D.rifaGiro(); T.di("canali"); };
  D.visto = c => { D.recenti = [c.k].concat(D.recenti.filter(k => k !== c.k)).slice(0, 20); mem.scrivi("v3.recenti", D.recenti); };
  function portaPreferiti() {   // la prima volta: preferiti e ultimo canale della versione classica
    if (mem.leggi("v3.portati", false) || !D.canali.length) return;
    mem.scrivi("v3.portati", true);
    const da = {}; D.canali.forEach(c => c.vecchie.forEach(v => { da[v] = c.k; }));
    try {
      for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (!/^tivu\.favs\./.test(n)) continue; (JSON.parse(localStorage.getItem(n)) || []).forEach(v => { const k = da[v]; if (k && D.pref.indexOf(k) < 0) D.pref.push(k); }); }
      if (D.pref.length) mem.scrivi("v3.pref", D.pref);
      const u = JSON.parse(localStorage.getItem("tivu.last") || "null"); if (u && da[u.key] && !mem.leggi("v3.ultimo")) mem.scrivi("v3.ultimo", da[u.key]);
    } catch (e) {}
  }

  // ---------- categorie ----------
  const TIPI = [["film", "Cinema e serie"], ["sport", "Sport"], ["bimbi", "Bambini"], ["notizie", "Notizie"], ["cultura", "Cultura"], ["musica", "Musica"]];
  const visibile = c => D.nascosti.indexOf(c.k) < 0, saldo = c => D.propria && c.num < 10,   // i canali dall'1 al 9 ci sono sempre, anche se qui non partono: su un televisore Rai 2 non sparisce
    perso = c => D.spento(c) && !saldo(c), buono = c => visibile(c) && !perso(c);   // cio' che non si apre sta fuori dagli elenchi, in fondo, fra i «senza segnale»
  D.categorie = () => {
    const l = [{ id: "tutti", nome: "Tutti i canali" }], ha = f => D.canali.some(c => buono(c) && f(c));
    if (D.pref.some(k => D.perChiave[k])) l.push({ id: "pref", nome: "Preferiti" });
    if (D.recenti.length > 2) l.push({ id: "recenti", nome: "Ultimi visti" });
    if (D.propria) {
      l.push({ id: "g:Nazionali", nome: "Nazionali" });
      if (T.cfg.regione && ha(c => c.gruppi.indexOf(T.cfg.regione) >= 0)) l.push({ id: "g:" + T.cfg.regione, nome: T.cfg.regione });
      TIPI.forEach(t => { if (ha(c => c.cat.indexOf(t[0]) >= 0)) l.push({ id: "c:" + t[0], nome: t[1] }); });
      if (ha(c => c.gruppo === "Web TV")) l.push({ id: "g:Web TV", nome: "Web TV" });
    }
    const fatti = { Nazionali: 1, "Web TV": 1 }; if (D.propria) fatti.Sport = 1; if (T.cfg.regione) fatti[T.cfg.regione] = 1;
    const altri = []; D.canali.forEach(c => c.gruppi.forEach(g => { if (buono(c) && !(D.propria && fatti[g]) && altri.indexOf(g) < 0) altri.push(g); }));
    if (D.propria) altri.sort(); altri.forEach(g => l.push({ id: "g:" + g, nome: g }));
    if (D.canali.some(c => visibile(c) && perso(c))) l.push({ id: "spenti", nome: "Senza segnale" });
    if (D.nascosti.some(k => D.perChiave[k])) l.push({ id: "nascosti", nome: "Nascosti" });
    return l;
  };
  D.nomeCat = id => { const x = D.categorie().filter(c => c.id === id)[0]; return x ? x.nome : ""; };
  D.della = id => {
    if (id === "nascosti") return D.canali.filter(c => !visibile(c)); if (id === "spenti") return D.canali.filter(c => visibile(c) && perso(c));
    if (id === "pref") return D.pref.map(k => D.perChiave[k]).filter(c => c && visibile(c)).sort((a, b) => a.num - b.num);
    if (id === "recenti") return D.recenti.map(k => D.perChiave[k]).filter(c => c && visibile(c));
    const g = id.slice(0, 2) === "g:" ? id.slice(2) : "", t = id.slice(0, 2) === "c:" ? id.slice(2) : "";
    return D.canali.filter(c => buono(c) && (g ? c.gruppi.indexOf(g) >= 0 : t ? c.cat.indexOf(t) >= 0 : true));
  };
  // il «giro» e' l'elenco in cui si muovono i tasti canale su e giu'
  D.rifaGiro = () => { D.giro = D.della(D.cat); if (!D.giro.length) { D.cat = "tutti"; D.giro = D.della("tutti"); } };
  D.scegliCat = id => { D.cat = id; mem.scrivi("v3.cat", id); D.rifaGiro(); };
  D.vicino = (c, passo) => {
    const g = D.giro; if (!g.length) return null; let i = g.indexOf(c);
    if (i < 0) { i = 0; while (i < g.length && c && g[i].num < c.num) i++; if (passo > 0) i--; }
    const n = g.length, a = k => g[((i + passo * k) % n + n) % n];
    for (let k = 1; k < n; k++) if (!perso(a(k))) return a(k);   // i canali spenti si saltano, come dopo la sintonia di un televisore
    return a(1);
  };

  // ---------- canali spenti: fuori dagli elenchi e dallo zapping, ma il numero li apre lo stesso ----------
  // Lo dicono un controllo fatto ogni 4 ore (stato.json) e l'esperienza di questo apparecchio, che ha sempre l'ultima parola:
  // se qui un canale e' partito vale tre giorni, se non parte tre volte di fila lo si salta per sei ore; la sintonia
  // (app/sintonia.js) vale una settimana.
  const TRE = 3 * 864e5, qui = mem.leggi("v3.provati", {}), leggeDaSolo = !!document.createElement("video").canPlayType("application/vnd.apple.mpegurl"); let fuori = {};
  // una versione nuova puo' aver corretto proprio i canali che qui non partivano: si riprovano tutti
  const di = mem.leggi("v3.provatiDi", "");
  if (di !== T.versione) { for (const k in qui) if (qui[k].n) delete qui[k]; mem.scrivi("v3.provati", qui); mem.togli("v3.natNo"); if (di) mem.togli("v3.sintonia"); mem.scrivi("v3.provatiDi", T.versione); }
  const mettiStato = d => { fuori = {}; if (!d || Date.now() - d.t * 1000 > TRE) return; (d.spenti || []).forEach(u => { fuori[u] = 1; }); if (!T.app && !T.sede) (d.chiusi || []).forEach(u => { fuori[u] = 2; }); };
  mettiStato(mem.leggi("v3.stato", null));
  D.spento = c => {   // 0 acceso, 1 spento, 2 chiuso ai siti (se il browser ha un lettore suo si prova almeno una volta)
    const q = qui[c.k], fresco = q && Date.now() - q.t < (q.s && q.n ? 7 * 864e5 : q.n ? TRE / 12 : TRE); if (fresco && !q.n) return 0; if (fresco && q.n >= 3) return 1;
    let r = 0; for (let i = 0; i < c.fonti.length; i++) { const x = fuori[c.fonti[i]]; if (!x) return 0; r = Math.max(r, x); } return r === 2 && leggeDaSolo && !(fresco && q.n) ? 0 : r;
  };
  D.esito = (c, ok) => { const prima = D.spento(c), q = qui[c.k], n = ok ? 0 : (q && q.n || 0) + 1; if (ok && q && !q.n && Date.now() - q.t < 432e5) return; qui[c.k] = { t: Date.now(), n: n }; mem.scrivi("v3.provati", qui); if (D.spento(c) !== prima) { D.rifaGiro(); T.di("canali", c); } };
  // esito della sintonia: {chiave: true | false}. Un canale che qui e' partito davvero da poco non si tocca (salvo prova col video)
  D.sintonizzati = (r, certo) => { for (const k in r) { const q = qui[k]; if (!r[k] && !certo && q && !q.n && !q.s && Date.now() - q.t < TRE) continue; if (r[k] && q && !q.n && !q.s && Date.now() - q.t < TRE) continue; qui[k] = { t: Date.now(), n: r[k] ? 0 : 3, s: 1 }; } mem.scrivi("v3.provati", qui); D.rifaGiro(); T.di("canali"); };
  D.caricaStato = () => {
    if (Date.now() - mem.leggi("v3.statoAt", 0) < 3 * 36e5) return;
    T.insisti(RAMO + "stato.json").then(r => { let d = null; if (r.ok) try { d = JSON.parse(r.testo); } catch (e) {} if (!d || !d.t) return; mem.scrivi("v3.stato", d); mem.scrivi("v3.statoAt", Date.now()); mettiStato(d); D.rifaGiro(); T.di("canali"); });
  };
  D.cerca = q => {
    const p = T.semplice(q).split(/\s+/).filter(Boolean); if (!p.length) return { canali: [], programmi: [] };
    const tutte = s => { s = T.semplice(s); return p.every(x => s.indexOf(x) >= 0); };
    const canali = D.canali.filter(c => visibile(c) && (tutte(c.nome) || String(c.num) === q.trim())), programmi = [], m = T.adessoMin();
    D.canali.forEach(c => { if (!visibile(c)) return; G.di(c).forEach(x => { if (x[0] + x[1] > m && tutte(x[2] + " " + (x[4] || ""))) programmi.push({ c: c, p: x }); }); });
    programmi.sort((a, b) => a.p[0] - b.p[0]); return { canali: canali, programmi: programmi.slice(0, 80) };
  };

  // ---------- liste dell'utente (stesso archivio della versione classica) ----------
  let db = null;
  const apriDb = () => db || (db = new Promise(res => {
    try {
      const r = indexedDB.open("tivu", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("playlists", { keyPath: "id" }); r.result.createObjectStore("epg", { keyPath: "id" }); };
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null);
    } catch (e) { res(null); }
  }));
  const fai = (modo, fn) => apriDb().then(d => new Promise(res => { if (!d) return res(null); try { const q = fn(d.transaction("playlists", modo).objectStore("playlists")); q.onsuccess = () => res(q.result === undefined ? true : q.result); q.onerror = () => res(null); } catch (e) { res(null); } }));
  const L = T.liste = {
    BASE: "default",
    tutte: () => fai("readonly", s => s.getAll()).then(l => (l || []).filter(x => x.id !== L.BASE && !/^default/.test(x.id)).sort((a, b) => (a.created || 0) - (b.created || 0))),
    togli: id => fai("readwrite", s => s.delete(id)),
    salva: r => fai("readwrite", s => s.put(r)),
    aggiungi(nome, sorgente) {   // sorgente = indirizzo oppure testo di una lista
      const link = /^https?:\/\/\S+$/i.test(sorgente.trim()) ? sorgente.trim() : "";
      const ok = testo => {
        const x = D.leggiM3U(testo, link || location.href); if (!x.righe.length) throw new Error("In questa lista non ci sono canali.");
        const r = { id: "l" + Date.now().toString(36), name: nome || "La mia lista", src: link ? "url" : "text", url: link, text: testo, created: Date.now(), updated: Date.now(), count: x.righe.length, epgAuto: x.guida, epgUrl: "" };
        return L.salva(r).then(() => r);
      };
      if (!link) return Promise.resolve().then(() => ok(sorgente));
      const misto = location.protocol === "https:" && /^http:/i.test(link);
      const dallApp = () => new Promise(si => {   // nell'app per Android TV la lista la scarica l'app, senza i divieti dei siti
        const n = Date.now() % 1e9, t = setTimeout(() => fine(n, 0), 60000), fine = (k, stato) => { if (k !== n) return; clearTimeout(t); window.__tivuLetta = null; si({ ok: stato === 200, stato: stato, testo: stato === 200 ? T.app.letta() : "" }); };
        window.__tivuLetta = fine; T.app.leggi(link, n);
      });
      return (T.app && T.app.leggi ? dallApp() : T.prendi(link, { ms: 25000 })).then(r => { if (!r.ok && T.app && !T.app.leggi) throw new Error("Per questa lista serve l'app Tivù nuova: si scarica da tivuplayer.github.io/scarica e si installa sopra questa."); if (!r.ok && misto && !T.app && !r.stato) throw new Error("Questa lista ha un indirizzo http, che il browser blocca. Nell'app Tivù si apre; da qui puoi scaricarla e scegliere «Da file»."); if (!r.ok) throw new Error(r.stato ? "Il server ha risposto con un errore (" + r.stato + ")." : T.app && T.app.leggi ? "Non riesco a leggere questa lista. Controlla l'indirizzo." : "Questo server non lascia leggere la lista a un sito web. Nell'app Tivù si apre; da qui puoi scaricarla e scegliere «Da file»."); return ok(r.testo); });
    }
  };

  // ---------- guida TV ----------
  const G = T.guida = { dati: null, quando: 0, stato: "" }; let trame = null;
  const VUOTO = [];
  G.di = c => {
    const d = G.dati; if (!d || !c) return VUOTO;
    if (c._g === d) return c._p;
    let id = null;
    if (!c.muta) [c.id, d.nomi[T.chiave(c.nome)], d.nomi[T.chiave(c.lista)]].some(x => { if (x && d.c[x]) { id = x; return true; } return false; });
    c._g = d; c._idg = id; const p = id ? d.c[id] : null;
    return c._p = p || VUOTO;
  };
  G.ha = c => G.di(c).length > 0;
  G.indice = (c, m) => { const l = G.di(c); let a = 0, b = l.length - 1, r = -1; while (a <= b) { const x = (a + b) >> 1; if (l[x][0] <= m) { r = x; a = x + 1; } else b = x - 1; } return r; };
  // cosa c'e' adesso e cosa c'e' dopo
  G.ora = (c, m) => { m = m == null ? T.adessoMin() : m; const l = G.di(c), i = G.indice(c, m), p = i >= 0 && l[i][0] + l[i][1] > m ? l[i] : null; return { p: p, poi: l[i + 1] || null }; };
  G.trama = (c, p) => {
    const cerca = () => (trame && c._idg && trame[c._idg] && trame[c._idg][p[0]]) || p[5] || "";
    if (trame || !G.dati || G.dati.propria) return Promise.resolve(cerca());
    return T.prendi(RAMO + "trame.json", { ms: 20000 }).then(r => { if (r.ok) try { trame = JSON.parse(r.testo); } catch (e) {} return cerca(); });
  };
  const GEN = { n: "Notizie", f: "Film", s: "Serie TV", c: "Bambini", p: "Sport", d: "Documentario", m: "Musica", i: "Intrattenimento" };
  G.genere = p => GEN[p && p[3]] || "";
  const metti = (d, t) => { G.dati = d; G.quando = t; trame = null; T.di("guida"); };
  let persa = 0, pT = 0;
  G.carica = forza => {
    if (D.lista) return caricaPropria(D.lista);
    if (!G.dati) { const s = mem.leggi("v3.guida", null); if (s && s.d && Date.now() - s.t < 48 * 36e5) metti(s.d, s.t); }
    if (!forza && G.dati && Date.now() - G.quando < 25 * 6e4) return Promise.resolve();   // pesa 55 kB: una correzione deve vedersi presto
    return T.prendi(RAMO + "guida.json", { ms: 20000 }).then(r => {
      let d = null; if (r.ok) try { d = JSON.parse(r.testo); } catch (e) {}
      if (d && d.c) { metti(d, Date.now()); mem.scrivi("v3.guida", { t: Date.now(), d: d }); G.stato = ""; persa = 0; }
      else { G.stato = G.dati ? "" : "guida non disponibile"; T.di("guida"); if (persa < 6) { clearTimeout(pT); pT = setTimeout(() => G.carica(true), [4, 12, 30, 60, 120, 300][persa++] * 1000); } }
    });
  };
  // liste personali con la propria guida XMLTV: la legge un lavoratore a parte, cosi' il video non se ne accorge
  function caricaPropria(l) {
    const url = [l.epgUrl, l.epgAuto].join(",").split(/[\s,]+/).filter(u => /^https?:/i.test(u));
    const base = T.prendi(RAMO + "guida.json", { ms: 20000 }).then(r => { try { return r.ok ? JSON.parse(r.testo) : null; } catch (e) { return null; } });
    return base.then(b => {
      if (b) metti(b, Date.now()); if (!url.length || !window.Worker) return;
      return new Promise(res => {
        let w; try { w = new Worker("app/xmltv.js"); } catch (e) { return res(); }
        const fine = () => { try { w.terminate(); } catch (e) {} res(); }, t = setTimeout(fine, 120000);
        w.onmessage = e => { clearTimeout(t); const d = e.data; if (d && d.c && Object.keys(d.c).length && D.lista === l) { d.propria = true; if (b) { for (const k in b.c) if (!d.c[k]) d.c[k] = b.c[k]; for (const k in b.nomi) if (!d.nomi[k]) d.nomi[k] = b.nomi[k]; } metti(d, Date.now()); } G.stato = d && d.errori && d.errori.length ? "una guida non si legge" : ""; fine(); };
        w.onerror = fine; w.postMessage({ url: url });
      });
    });
  }

  // ---------- loghi: riquadri gia' pronti, tutti della stessa forma ----------
  let tess = mem.leggi("v3.tessere", null);
  D.logo = c => tess && tess[c.logo] ? RAMO + "tessere/" + tess[c.logo] : "";
  D.caricaLoghi = () => {
    if (tess && Date.now() - mem.leggi("v3.tessereAt", 0) < 24 * 36e5) return;
    T.insisti(RAMO + "tessere.json").then(r => { let d = null; if (r.ok) try { d = JSON.parse(r.testo); } catch (e) {} if (!d) return; tess = d; mem.scrivi("v3.tessere", d); mem.scrivi("v3.tessereAt", Date.now()); T.di("loghi"); });
  };

  // ---------- avvio: subito con l'ultima lista salvata, poi si controlla se ce n'e' una nuova ----------
  let scelta = 0;   // cambia a ogni lista aperta: le risposte arrivate per quella di prima non la sostituiscono
  D.avvia = () => {
    const io = ++scelta;
    D.cat = mem.leggi("v3.cat", "tutti");
    const id = mem.leggi("v3.lista", L.BASE);
    const mia = id === L.BASE ? Promise.resolve(null) : fai("readonly", s => s.get(id));
    return mia.then(r => {
      if (io !== scelta) return;
      if (r && r.text) { D.lista = r; D.imposta(D.leggiM3U(r.text, r.url || location.href).righe, false); if (r.url && Date.now() - (r.updated || 0) > 12 * 36e5) rinfresca(r); return; }
      D.lista = null;
      const s = mem.leggi("v3.righe", null);
      const rete = () => Promise.all(["lista.m3u", "altri.m3u"].map(f => T.prendi(T.sede + f, { ms: T.sede ? 5000 : 15000 }).then(x => x.ok || !T.sede ? x : T.prendi(f)))).then(x => {
        let righe = x[0].ok ? D.leggiM3U(x[0].testo, location.href).righe : [];
        if (!righe.length) return false;
        righe = righe.concat(x[1].ok ? D.leggiM3U(x[1].testo, location.href).righe.map(r => { r.piu = 1; return r; }) : (mem.leggi("v3.righe", null) || []).filter(r => r.piu));
        if (io !== scelta) { mem.scrivi("v3.righe", righe); return true; }   // intanto si guarda una lista propria: questa serve per la prossima volta
        if (JSON.stringify(righe) !== JSON.stringify(D.righe)) { D.imposta(righe, true); mem.scrivi("v3.righe", righe); }
        return true;
      });
      if (s && s.length) { D.imposta(s, true); setTimeout(rete, 6000); return; }
      return Promise.all([rete(), D.caricaConsigli(1500)]).then(r => { if (!r[0]) throw new Error("lista"); });
    });
  };
  function rinfresca(r) { T.prendi(r.url, { ms: 25000 }).then(x => { if (!x.ok) return; const y = D.leggiM3U(x.testo, r.url); if (!y.righe.length) return; r.text = x.testo; r.updated = Date.now(); r.count = y.righe.length; if (y.guida) r.epgAuto = y.guida; L.salva(r); if (D.lista === r) D.imposta(y.righe, false); }); }
  D.usaLista = id => { mem.scrivi("v3.lista", id); D.righe = null; G.dati = null; mem.togli("v3.cat"); return D.avvia().then(() => G.carica(true)); };
  D.rinumera = () => D.imposta(D.righe, D.propria);

  // consigli condivisi: quale indirizzo e quale ritardo dell'audio vanno bene per un canale
  D.consigli = {};
  const mettiConsigli = f => { const m = {}; for (const h in f) { m[h] = f[h]; if (f[h].n) m[T.chiave(f[h].n)] = f[h]; } D.consigli = m; };
  mettiConsigli(mem.leggi("v3.fonti", {}));
  D.caricaConsigli = ms => {
    const metti = mettiConsigli;
    return T.prendi(T.sede + "fonti.json", { ms: ms || 15000 }).then(r => { if (r.ok) try { const f = JSON.parse(r.testo); metti(f); mem.scrivi("v3.fonti", f); } catch (e) {} });
  };
  D.consiglio = c => { for (let i = 0; i < c.vecchie.length; i++) if (D.consigli[c.vecchie[i]]) return D.consigli[c.vecchie[i]]; return D.consigli[T.chiave(c.lista)] || null; };
})();

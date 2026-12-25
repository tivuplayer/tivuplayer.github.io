/* Tivù Player - il sintonizzatore: apre un canale, tiene vivo il segnale, passa da solo a una fonte di riserva.
   Tre idee lo rendono veloce: le liste dei canali vicini sono gia' pronte prima che tu prema il tasto; si parte
   dalla qualita' che la tua linea regge davvero (misurata sui canali precedenti); si ricorda, canale per canale,
   la strada che ha funzionato l'ultima volta. */
(function () {
  "use strict";
  const T = window.T, mem = T.mem;
  const L = T.lettore = { canale: null, passo: null, stato: "fermo", partito: false, muto: false };
  let video = null, giro = 0, hls = null, dash = null, ts = null, guardia = 0, riprova = 0, tentativi = 0, inPausa = false, voluto = false /* si guarda indietro perche' lo si e' chiesto */, avanza = null, altezza = 0;
  const LIB = { hls: "lib/hls-1.7.3.min.js", ts: "lib/mpegts-1.8.2.js" };
  // dash.js recente vuole un motore recente: ai televisori piu' vecchi si da' la versione che capiscono
  const moderno = (() => { try { new Function("a", "a ??= 1; return a?.b"); return true; } catch (e) { return false; } })();
  LIB.dash = moderno ? "lib/dash-5.2.1.min.js" : "lib/dash-3.2.2.min.js";
  const MSE = !!(window.MediaSource || window.ManagedMediaSource);
  const misto = u => location.protocol === "https:" && /^http:/i.test(u);

  // ---------- che cos'e' un indirizzo e con che cosa si apre ----------
  function tipo(u) {
    const p = u.split(/[?#]/)[0].toLowerCase();
    if (/\.m3u8?$/.test(p) || /\/hls\//.test(p) || /[?&](type|format|output)=(m3u8|hls)/i.test(u)) return "hls";
    if (/\.mpd$/.test(p) || /\/manifest\(format=mpd/.test(p)) return "dash";
    if (/\.(ts|flv)$/.test(p) || /\/(live|movie|series)\/[^/]+\/[^/]+\/\d+$/.test(p) || /^https?:\/\/[^/]+\/[^/]+\/[^/]+\/\d+$/.test(p)) return "ts";   // gli indirizzi delle liste personali, senza estensione
    if (/\.(mp4|m4v|webm|mkv|avi|mpe?g|wmv|mov|mp3|aac|m4a|ogg|opus)$/.test(p)) return "file";
    return "";
  }
  // il lettore dell'apparecchio si scarta solo quando lo stesso indirizzo parte con un altro motore: un canale spento da' lo stesso errore
  // il lettore dell'apparecchio non apre i canali di questo sito: dove c'e' una riserva si comincia da quella
  const HLS = "application/vnd.apple.mpegurl", sito = u => u.split("/")[2], sordi = mem.leggi("v3.sordi", {}), sordo = s => s.e === "nativo" && Date.now() - (sordi[sito(s.url)] || 0) < 3 * 864e5;
  const segnaSordo = (u, no) => { const k = sito(u); if (no === (Date.now() - (sordi[k] || 0) < 864e5)) return; if (no) sordi[k] = Date.now(); else if (sordi[k]) delete sordi[k]; else return; mem.scrivi("v3.sordi", sordi); };
  const natNo = {}; let natFalliti = mem.leggi("v3.natNo", 0);
  const nativo = u => !!video.canPlayType("application/vnd.apple.mpegurl") && natFalliti < 3 && !natNo[u];
  // lo smistatore della Rai non da' mai ai siti il permesso di leggere: inutile bussare con hls.js, lo apre il lettore dell'apparecchio.
  // Le app installate su LG e Samsung quel permesso non devono chiederlo: li' hls.js legge tutto.
  const chiuso = u => !T.sede && (esiti[u] === "chiuso" || /\/relinker\/relinkerServlet/i.test(u));
  // Un indirizzo http in una pagina https: si prova com'e' (il browser di solito lo blocca in due millesimi, ma chi ha dato a Tivù il permesso «Contenuti
  // non sicuri», in Chrome ed Edge sul computer, lo apre), poi la stessa strada in https, infine il lettore dell'apparecchio, che nei televisori vecchi e' meno severo
  let libero = mem.leggi("v3.http", 0); L.httpLibero = si => { if (si !== undefined && !!si !== !!libero) mem.scrivi("v3.http", libero = si ? 1 : 0); return !!libero; };
  function passiDi(u0) {
    if (T.app || !misto(u0)) return passi(u0, u0); const s = passi(u0.replace(/^http:/i, "https:").replace(/^(https:\/\/[^/]+):80(?=[/?#]|$)/i, "$1"), u0), v = passi(u0, u0); const mse = x => x.e !== "nativo"; return v.filter(mse).concat(s, v.filter(x => !mse(x)));
  }
  function passi(u, u0) {
    if (T.app) return [{ e: "app", url: u0, fonte: u0 }];   // il lettore del televisore apre tutto, senza i limiti dei siti web
    const k = tipo(u), l = [], m = e => l.push({ e: e, url: u, fonte: u0, misto: misto(u0) && !(libero && misto(u)) });
    if (k === "dash") { if (MSE) m("dash"); }
    else if (k === "file") m("nativo");
    else if (k === "ts") { if (MSE) m("ts"); if (/\.ts(\?|$)/i.test(u)) l.push({ e: "hls", url: u.replace(/\.ts(\?|$)/i, ".m3u8$1"), fonte: u0, misto: misto(u0) && !(libero && misto(u)) }); if (T.sede && !T.guscio) m("nativo"); }   // il lettore del televisore conosce audio e video che la pagina non sa aprire
    else if (chiuso(u) && nativo(u)) m("nativo");
    else { if (MSE) m("hls"); if (nativo(u) || !MSE) m("nativo"); if (!k && MSE) m("ts"); if (T.sede && !nativo(u)) m("nativo"); }
    return l;
  }
  function scaletta(c) {
    let l = []; c.fonti.forEach(u => { l = l.concat(passiDi(u)); });
    const metti = (e, u) => { const i = l.findIndex(s => s.fonte === u && (!e || s.e === e)); if (i > 0) l.unshift(l.splice(i, 1)[0]); return i >= 0; };
    const v = (mem.leggi("v3.strade", {}))[c.k], f = T.dati.consiglio(c);
    if (!(v && metti(v.e, v.u)) && f && f.u) metti({ native: "nativo", hls: "hls", dash: "dash", ts: "ts" }[f.e], f.u);
    const rotti = v && v.e === "nativo" ? [] : l.filter(sordo).map(s => s.fonte); if (rotti.length && l.some(s => rotti.indexOf(s.fonte) < 0)) l = l.filter(s => rotti.indexOf(s.fonte) < 0).concat(l.filter(s => rotti.indexOf(s.fonte) >= 0));
    if (L.ritardo(c, f && f.da)) { const v = s => s.e !== "hls" ? 2 : f && f.da && s.fonte !== f.da ? 1 : 0; l = [0, 1, 2].reduce((a, n) => a.concat(l.filter(s => v(s) === n)), []); }   // l'audio si corregge solo li', e prima sulla fonte misurata
    const mia = (mem.leggi("v3.fonteScelta", {}))[c.k];
    if (mia) { const su = l.filter(s => s.fonte === mia); if (su.length) l = su.concat(l.filter(s => s.fonte !== mia)); }
    return l;
  }
  L.misto = u => misto(u); L.scaletta = c => scaletta(c); L.tipo = tipo; L.passiDi = passiDi;

  // ---------- velocita' della linea ----------
  const banda = () => { const v = +mem.leggi("bw", 0); return v > 250000 && v < 8e7 ? v : 0; };
  const segnaBanda = v => { if (v > 250000 && v < 8e7) { const o = banda(); mem.scrivi("bw", Math.round(o ? o * 0.65 + v * 0.35 : v)); } };
  function stima() {
    const c = navigator.connection; if (c && c.saveData) return 600000;
    if (c && /(^|-)2g/.test(c.effectiveType || "")) return 400000; if (c && /^3g/.test(c.effectiveType || "")) return 900000;
    return banda() || (c && c.downlink ? Math.max(800000, c.downlink * 7e5) : 2500000);
  }
  const risparmio = () => T.cfg.qualita === "risparmio" || !!(navigator.connection && navigator.connection.saveData);
  function tetto(lv) { if (!risparmio()) return -1; let b = 0; lv.forEach((x, i) => { if ((x.height && x.height <= 540) || (!x.height && x.bitrate <= 1.6e6)) b = i; }); return b; }
  // livello di partenza: il piu' alto che la linea scarica in un attimo, senza esagerare
  function primo(lv) {
    if (T.cfg.qualita === "massima") return lv.length - 1;
    const s = stima() * 0.4; let b = 0; lv.forEach((x, i) => { if (x.bitrate <= s && (x.height || 0) <= 1080) b = i; }); return b;
  }

  // ---------- canali vicini gia' pronti ----------
  const liste = {}, pezzi = {}, esiti = {}; let ultimoCambio = 0, preparo = 0;
  const fresca = u => { const x = liste[u]; return x && Date.now() - x.t < (x.madre ? 25000 : 4500) ? x : null; };
  function tieni(u, testo, vero) {
    const madre = /#EXT-X-STREAM-INF/i.test(testo); liste[u] = { t: Date.now(), testo: testo, url: vero || u, madre: madre };
    const k = Object.keys(liste); if (k.length > 24) { k.sort((a, b) => liste[a].t - liste[b].t); delete liste[k[0]]; } return liste[u];
  }
  let lente = 0; const leggiLista = u => { const x = fresca(u); if (x) return Promise.resolve(x); return T.prendi(u, { ms: 5000 }).then(r => { if (r.tardi) lente++; if (r.ok && /#EXTM3U/.test(r.testo || "")) { esiti[u] = "ok"; return tieni(u, r.testo, r.url); } if (!r.tardi) esiti[u] = r.stato ? "no" : "chiuso"; return null; }); };
  function variante(x) {   // la stessa qualita' da cui partira' il lettore
    const r = x.testo.split(/\r?\n/), v = [];
    for (let i = 0; i < r.length; i++) { const m = /^#EXT-X-STREAM-INF.*?[:,]BANDWIDTH=(\d+)/i.exec(r[i]); if (!m) continue; let j = i + 1; while (j < r.length && (!r[j].trim() || r[j][0] === "#")) j++; if (r[j]) v.push({ bitrate: +m[1], height: +((/RESOLUTION=\d+x(\d+)/i.exec(r[i]) || [])[1] || 0), u: r[j].trim() }); }
    v.sort((a, b) => a.bitrate - b.bitrate); if (!v.length) return null; try { return new URL(v[primo(v)].u, x.url).href; } catch (e) { return null; }
  }
  function pezzoIniziale(x) {
    if (/#EXT-X-(ENDLIST|KEY|MAP|BYTERANGE)/i.test(x.testo)) return null;
    const s = x.testo.split(/\r?\n/).map(l => l.trim()).filter(l => l && l[0] !== "#"); if (s.length < 3) return null;
    try { return new URL(s[s.length - 3], x.url).href; } catch (e) { return null; }
  }
  function prepara(c, conPezzo) {
    if (!c || T.app) return; const s = scaletta(c)[0]; if (!s || s.e !== "hls") return;
    leggiLista(s.url).then(x => {
      if (!x) return null; if (!x.madre) return x; const v = variante(x); return v ? leggiLista(v) : null;
    }).then(x => {
      const u = x && conPezzo && pezzoIniziale(x); if (!u || pezzi[u]) return;
      const k = Object.keys(pezzi); if (k.length >= 4) { k.sort((a, b) => pezzi[a].t - pezzi[b].t); delete pezzi[k[0]]; }
      pezzi[u] = { t: Date.now(), dati: null };
      T.prendi(u, { ms: 8000, binario: true }).then(r => { if (r.ok && r.dati && r.dati.byteLength < 6e6) pezzi[u] = { t: Date.now(), dati: r.dati }; else delete pezzi[u]; });
    });
  }
  function preparaVicini(c) {
    clearInterval(preparo); if (T.app) return;
    const n = navigator.connection, lenta = risparmio() || (n && /(^|-)2g|^3g/.test(n.effectiveType || ""));
    const fai = () => { if (document.hidden || !L.partito || inPausa) return; const cambio = Date.now() - ultimoCambio < 20000 && !lenta; [1, -1].forEach(d => { const v = T.dati.vicino(c, d); if (v && v !== c) prepara(v, cambio); }); };
    setTimeout(fai, 400); let giri = 0; if (!lenta) preparo = setInterval(() => { giri++; if (Date.now() - ultimoCambio < 60000 || giri % 5 === 0) fai(); }, 4000);   // fermi su un canale basta tenere fresche le liste, ogni 20 s
  }
  // hls.js chiede liste e pezzi da qui: se sono gia' pronti non passa dalla rete.
  // Se si guarda «dall'inizio» (d) la lista arriva gia' allungata coi pezzi trasmessi prima
  function caricatori(o, d) {
    const vesti = (x, testo, url) => {
      if (!d || x.type === "subtitleTrack" || !/#EXTINF/.test(testo)) return testo; const m = d.m[x.url] = d.m[x.url] || {}, t = T.passato.allunga(testo, m, (l, r) => primoPezzo(l, r, d, m, x.url));
      if (m.altri && !m.pronti) { m.pronti = 1; Object.keys(m.altri).forEach(k => { d.altri[new URL(k, url).href] = m.altri[k].map(v => new URL(v, url).href); }); } return t;
    };
    const Base = window.Hls.DefaultConfig.loader, st = n => { const t = performance.now(); return { aborted: false, loaded: n, total: n, retry: 0, chunkCount: 1, bwEstimate: 0, loading: { start: t, first: t, end: t }, parsing: { start: 0, end: 0 }, buffering: { start: 0, first: 0, end: 0 } }; };
    o.pLoader = class extends Base {
      load(x, cfg, cb) {
        const p = fresca(x.url); if (p) { liste[x.url] = p.madre ? p : null; if (!p.madre) delete liste[x.url]; this.context = x; const s = st(p.testo.length); this.stats = s; setTimeout(() => { if (!this.finita) cb.onSuccess({ url: p.url, data: vesti(x, p.testo, p.url), code: 200 }, s, x, null); }, 0); return; }
        const ok = cb.onSuccess; super.load(x, cfg, Object.assign({}, cb, { onSuccess: (r, s, c, n) => { if (typeof r.data === "string") { if (/#EXT-X-STREAM-INF/i.test(r.data)) tieni(x.url, r.data, r.url); else if (d) r.data = vesti(x, r.data, r.url || x.url); } ok(r, s, c, n); } }));
      }
      abort() { this.finita = true; super.abort(); }
      destroy() { this.finita = true; super.destroy(); }
    };
    o.fLoader = class extends Base {
      load(x, cfg, cb) {
        const p = !x.rangeEnd && pezzi[x.url];
        if (p && p.dati && Date.now() - p.t < 14000) { delete pezzi[x.url]; this.context = x; const s = st(p.dati.byteLength); this.stats = s; setTimeout(() => { if (!this.finita) cb.onSuccess({ url: x.url, data: p.dati, code: 200 }, s, x, null); }, 0); return; }
        const l = d && d.altri[x.url]; if (!l) return super.load(x, cfg, cb);
        // un pezzo vecchio il cui nome porta un orario arrotondato: se non c'e' si prova il secondo accanto
        this.context = x; const via = i => {
          const b = this.sotto = new Base(o); b.load(Object.assign({}, x, { url: i ? l[i - 1] : x.url }), cfg, Object.assign({}, cb, {
            onSuccess: (r, s, c, n) => { Object.assign(this.stats, s); cb.onSuccess(r, this.stats, x, n); }, onProgress: cb.onProgress && ((s, c, r, n) => { Object.assign(this.stats, s); cb.onProgress(this.stats, x, r, n); }),
            onError: (e, c, n, s) => { if (!this.finita && i < l.length && e.code >= 400 && e.code < 500) return via(i + 1); if (s) Object.assign(this.stats, s); cb.onError(e, x, n, this.stats); }, onTimeout: (s, c, n) => { Object.assign(this.stats, s); cb.onTimeout(this.stats, x, n); }
          })); Object.assign(this.stats, b.stats);
        }; via(0);
      }
      abort() { this.finita = true; if (this.sotto) this.sotto.abort(); super.abort(); }
      destroy() { this.finita = true; if (this.sotto) this.sotto.destroy(); super.destroy(); }
    };
  }

  // ---------- rivedere dall'inizio ----------
  // «dietro» c'e' quando si guarda un punto piu' vecchio di quello che il canale pubblica: t e' l'istante che si vede (circa), passo la fonte.
  // Si parte qualche secondo dentro la lista: se l'orologio dell'audio comincia un filo dopo quello del video, hls.js prenderebbe
  // l'audio dalla diretta e il video dall'inizio, e resterebbe fermo ad aspettare.
  // Se il canale conserva di piu' la lista comincia un minuto e mezzo prima (dietro.prima): tornare ancora un po' indietro non fa riaprire niente.
  const ANTICIPO = 5, COMODO = 90;
  let dietro = null; L.dietro = () => !!dietro;
  const P = T.passato, passati = {};
  // le durate vere misurate da «sonda», per lista. Una lista mai misurata (altra qualita') usa quelle di una coi numeri uguali
  const misure = {}, nuda = u => String(u).split("?")[0];
  function tempiDi(u, x, r) { const qui = Date.now(), m = misure[nuda(u)]; if (m) return m.quando && qui - m.t < 12e5 ? m : null; for (const k in misure) { const m = misure[k]; if (m.quando && qui - m.t < 12e5 && k.split("/")[2] === nuda(u).split("/")[2] && Math.abs(m.dur - r.dur) < m.dur * 0.08 && Math.abs(x.seq - m.base - (qui - m.t) / 1000 / m.dur) < 5) return m; } return null; }
  function primoPezzo(x, r, d, m, u) {
    if (!r) return x.seq; const qui = Date.now(), dec = v => Math.abs(x.seq - v.base - (qui - v.t) / 1000 / v.tempi.dur) < 12;
    // le altre qualita' (e l'audio) numerate allo stesso modo si allungano in modo identico: stesso primo pezzo, stesse durate
    if (d.capo && dec(d.capo)) { m.tempi = d.capo.tempi; return Math.min(d.primo, x.seq); }
    const s = (qui - d.t) / 1000 + d.prima - x.durata, t = m.tempi = tempiDi(u, x, r), n = Math.max(0, Math.ceil(t ? x.seq - t.quale(t.quando(x.seq) + s) : s / r.dur)); let da = Math.max(0, x.seq - n);
    if (d.primo == null) { d.primo = da; d.capo = { base: x.seq, t: qui, tempi: t || (m.tempi = P.tempi(x.seq, r.dur, [])) }; } else if (Math.abs(da - d.primo) < 12) da = d.primo; return Math.min(da, x.seq);
  }
  // c'e' quel pezzo, e che ore segna? Si leggono solo i primi byte. {si, ora}
  // risposte che non sono arrivate in tempo: non vuol dire che il pezzo manchi (rete lenta, telefono carico)
  const guarda = (u, scale, tutto) => new Promise(si => {
    let fatto = false, k = null; const fine = (c, ora, b) => { if (fatto) return; fatto = true; clearTimeout(t); si({ si: c, ora: ora == null ? null : ora, b: b }); try { if (k) k.abort(); } catch (e) {} }, t = setTimeout(() => { if (!ci) lente++; fine(ci, null); }, 5000); let ci = false;
    try {
      if (window.fetch && window.AbortController && window.ReadableStream) {
        k = new AbortController(); fetch(u, { signal: k.signal }).then(r => {
          if (!(r.status === 200 || r.status === 206)) return fine(false); ci = true; if (!r.body || !r.body.getReader) return fine(true); const l = r.body.getReader(); let b = new Uint8Array(0);
          const via = () => l.read().then(q => { if (q.value) { const n = new Uint8Array(b.length + q.value.length); n.set(b); n.set(q.value, b.length); b = n; } if (tutto) return q.done || b.length > 65536 ? fine(true, null, b) : via(); const o = b.length > 400 || q.done ? P.orologio(b, scale) : null; if (o != null || q.done || b.length > 65536) return fine(true, o); return via(); }); return via();
        }).catch(() => fine(ci)); return;
      }
      const x = k = new XMLHttpRequest(); x.open("GET", u, true); x.onreadystatechange = () => { if (x.readyState >= 2) fine(x.status === 200 || x.status === 206); }; x.onerror = () => fine(false); x.send();
    } catch (e) { fine(false); }
  });
  // fin dove arrivano i pezzi di questa lista, al massimo «sec» secondi fa. Uno solo non basta: a volte ne sopravvive qualcuno
  // isolato, e in mezzo ci sono buchi di mezz'ora (Rai): si guarda ogni pochi minuti e vale il passato fino al primo buco. Intanto si leggono i loro orologi
  // «bucate»: liste con dei buchi. Li' ogni qualita' ha i suoi: si guarda solo quella controllata («fissa», per fonte)
  const bucate = {}, fisse = {};
  function sonda(l, sec) {
    const x = P.leggi(l.testo), qui = Math.max(0, x.durata - 3 * (x.td || 4)); if (x.fine || !x.segs.length) return Promise.resolve(0); if (qui >= sec) return Promise.resolve(sec);
    bucate[nuda(l.url)] = false; const r = P.regola(x); if (!r) return Promise.resolve(qui); const quale = u => new URL(u, l.url).href, t0 = Date.now(), giu = sec + ANTICIPO - x.durata, n = Math.ceil(giu / r.dur) + 1, qua = Math.min(n, Math.ceil(60 / r.dur)), punti = {}; let zero = null, scale = null; delete misure[nuda(l.url)];
    const mappa = /^#EXT-X-MAP:.*URI="([^"]+)"/im.exec(l.testo), inizio = mappa ? guarda(quale(mappa[1]), null, true).then(q => { if (q.b) scale = P.scale(q.b); }) : Promise.resolve();
    const c = n => r.nomi(n).reduce((q, u) => q.then(a => a.si ? a : guarda(quale(u), scale)), Promise.resolve({ si: false })).then(a => { if (a.si && a.ora != null) punti[n] = a.ora; return a.si; });
    // un buco di pochi secondi non conta, si scavalca guardando: basta che ci siano i pezzi poco prima e poco dopo
    const lato = Math.ceil(40 / r.dur), cc = n => c(n).then(si => si || (n > lato + 1 && Promise.all([c(n - lato), c(n + lato)]).then(q => q[0] && q[1])));
    // quanti secondi prima della lista comincia il pezzo n, dal suo orologio. Se dice cose strane (orologio ripartito) non vale
    const vera = n => { if (zero == null || punti[n] == null) return null; const d = P.prima(zero, punti[n]), a = n * r.dur; return Math.abs(d - a) <= Math.max(20, a * 0.4) ? d : null; };
    const fissa = () => { const p = Object.keys(punti).map(Number).filter(n => n > 0 && vera(n) != null).map(n => [x.seq - n, vera(n)]).sort((a, b) => a[0] - b[0]); return p.length && p.every((a, i) => !i || a[1] < p[i - 1][1]) ? Object.assign(P.tempi(x.seq, r.dur, p), { t: t0 }) : { base: x.seq, dur: r.dur, t: t0 }; };
    const precisa = giri => {   // il pezzo «n» non e' dove dovrebbe: si misura anche in mezzo e si corregge
      const t = misure[nuda(l.url)] = fissa(), v = vera(n); if (!t.quando || v == null || Math.abs(v - n * r.dur) < 4) return Promise.resolve(sec); const m = x.seq - Math.floor(t.quale(giu)), altri = [n >> 2, n - (n >> 2), m].filter(a => a > qua && punti[a] == null);
      return Promise.all(altri.map(c)).then(q => { const t = fissa(); if (m > n && !q[altri.indexOf(m)] && punti[m] == null) { misure[nuda(l.url)] = t; return Math.min(sec, x.durata + (vera(n) || 0) - ANTICIPO); } const w = vera(m); if (giri && w != null && Math.abs(w - giu) > 8) { const z = m + Math.round((giu - w) / r.dur); return c(z).then(() => { misure[nuda(l.url)] = fissa(); return sec; }); } misure[nuda(l.url)] = t; return sec; });
    };
    const k = T.dentro(Math.ceil(sec / 360), 2, 10), l1 = [qua]; for (let i = 1; i <= k; i++) { const v = Math.round(n * i / k); if (v > l1[l1.length - 1]) l1.push(v); }
    return inizio.then(() => Promise.all([guarda(quale(x.segs[0].u), scale).then(a => { zero = a.ora; })].concat(l1.map(cc)))).then(q => {
      q.shift(); const no = q.indexOf(false); if (no < 0) return precisa(1); bucate[nuda(l.url)] = true; if (!no) return qui; let a = l1[no - 1], b = l1[no], giri = 5;
      // chi ha un buco ne ha altri, e magari si e' caduti su un pezzo rimasto isolato: il tratto che si propone si ricontrolla fitto, due volte
      const fine = () => { misure[nuda(l.url)] = fissa(); const v = vera(a); return Math.max(qui, x.durata + (v == null ? a * r.dur : v) - 60); };
      const fitto = volte => { const f = []; for (let i = 1; i <= 14; i++) { const v = Math.round(qua + (a - qua) * i / 14) - volte; if (v > (f.length ? f[f.length - 1] : qua) && punti[v] == null) f.push(v); } if (!volte || !f.length) return fine(); return Promise.all(f.map(cc)).then(q => { const j = q.indexOf(false); if (j >= 0) a = j ? f[j - 1] : qua; return fitto(volte - 1); }); };
      const meta = () => { if (!giri-- || b - a < 2) return fitto(2); const m = (a + b) >> 1; return c(m).then(s => { if (s) a = m; else b = m; return meta(); }); }; return meta();
    });
  }
  // video e audio devono partire dallo stesso istante: o si conoscono le durate vere di tutti e due, o di nessuno
  function insieme(l) {
    const m = l.map(u => misure[nuda(u)]); if (m.length < 2 || m.every(a => a && a.quando)) return; const b = m.find(a => a && a.quando); if (!b) return;
    if (m.every(a => a && Math.abs(a.base - b.base) < 3 && Math.abs(a.dur - b.dur) < b.dur * 0.08)) l.forEach(u => { misure[nuda(u)] = b; }); else l.forEach((u, i) => { misure[nuda(u)] = { base: 0, dur: 0, t: 0 }; if (m[i]) m[i].quando = null; });
  }
  function esplora(p, sec) {
    if (p.e === "dash") return T.prendi(p.url, { ms: 6000 }).then(r => { const m = r.ok && /type="dynamic"/.test(r.testo) && /timeShiftBufferDepth="P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?"/.exec(r.testo); return m ? Math.min(sec, (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) - 30) : 0; });
    delete fisse[p.url]; return leggiLista(p.url).then(x => {
      if (!x) return 0; if (!x.madre) return sonda(x, sec); const v = variante(x); if (!v) return 0;
      const r = x.testo.split(/\r?\n/), i = r.findIndex(a => a.trim() && a[0] !== "#" && new URL(a.trim(), x.url).href === v), g = i > 0 && (/AUDIO="([^"]+)"/.exec(r.slice(0, i).reverse().find(a => /^#EXT-X-STREAM-INF/i.test(a)) || "") || [])[1];
      const a = g ? r.filter(q => /^#EXT-X-MEDIA/i.test(q) && /TYPE=AUDIO/.test(q) && q.indexOf('GROUP-ID="' + g + '"') >= 0 && /URI="/.test(q)) : [], s = a.find(q => /DEFAULT=YES/.test(q)) || a[0];
      return Promise.all([v].concat(s ? [new URL(/URI="([^"]+)"/.exec(s)[1], x.url).href] : []).map(u => leggiLista(u).then(y => { if (!y || y.madre) return 0; return sonda(y, sec).then(q => { const m = misure[nuda(y.url)]; if (m) misure[nuda(u)] = m; if (bucate[nuda(y.url)]) fisse[p.url] = v; return q; }); }))).then(q => { insieme([v].concat(s ? [new URL(/URI="([^"]+)"/.exec(s)[1], x.url).href] : [])); return Math.min.apply(null, q); });
    });
  }
  // quanti secondi indietro si puo' andare su un canale, e con quale fonte: prima quella in onda, poi le altre. Vale qualche minuto
  L.quanto = (c, sec) => {
    const s = passati[c.k]; if (s && Date.now() - s.t < 6e5 && (s.sec >= sec || s.sec < s.chiesti)) return Promise.resolve(s.sec > 0 ? { sec: Math.min(s.sec, sec), passo: s.passo } : null);
    if (T.app || !MSE || !P) return Promise.resolve(null); const visti = {}, l = (L.canale === c && L.passo ? [L.passo] : []).concat(scaletta(c), (c.rivedi || []).reduce((a, u) => a.concat(passiDi(u)), [])).filter(p => (p.e === "hls" || p.e === "dash") && !p.misto && !visti[p.url] && (visti[p.url] = 1)).slice(0, 6); let m = { sec: 0, passo: null };
    const via = i => i >= l.length || m.sec >= sec ? m : esplora(l[i], sec).catch(() => 0).then(q => { if (q > m.sec) m = { sec: q, passo: l[i] }; return via(i + 1); });
    const t0 = Date.now(), l0 = lente; L.incerto = false; return Promise.resolve(via(0)).then(() => { const g = passati[c.k]; if (g && g.t >= t0 && g.sec > m.sec && g.passo) return { sec: Math.min(g.sec, sec), passo: g.passo };   // un'altra ricerca, insieme a questa, e' arrivata piu' indietro
      L.incerto = m.sec < sec && lente > l0;   // poco passato, ma qualcuno non ha risposto: vale solo per poco, poi si riguarda
      passati[c.k] = { t: Date.now() - (L.incerto ? 5.8e5 : 0), sec: m.sec, chiesti: sec, passo: m.passo }; return m.sec > 0 ? m : null; });
  };
  // apre il canale «sec» secondi fa; la promessa dice se ce l'ha fatta (0: no, si resta sulla diretta; -1: intanto e' stato chiesto altro)
  let salto = 0;
  L.indietro = (c, sec, nuovo) => { const n = ++salto; return L.quanto(c, sec).then(q => {
    if (n !== salto) return -1; if (!q || q.sec < Math.min(sec, 60) || L.canale !== c) return 0;
    const f = !nuovo && L.finestra(); if (L.passo && L.passo.url === q.passo.url && f && f.fine - q.sec > f.inizio) { L.vaiA(f.fine - q.sec); L.aggiusta(c, q.sec, 2); return q.sec; }
    const tutto = passati[c.k]; return new Promise(si => { L.apri(c, { dasolo: true, dietro: { prima: T.dentro((tutto ? tutto.sec : 0) - q.sec - 15, ANTICIPO, COMODO), t: Date.now() - q.sec * 1000, passo: q.passo }, esito: ok => { if (!ok) passati[c.k] = { t: Date.now(), sec: 0, chiesti: 1e9, passo: null }; si(ok ? q.sec : 0); } }); });
  }); };
  // dopo un salto nella lista allungata i conti si rifanno sull'orologio del pezzo arrivato: se si e' finiti altrove ci si sposta
  L.aggiusta = (c, sec, giri, fino) => {   // «fino»: quanto puo' restare fuori; per i salti piccoli si corregge senza mai riaprire
    if (T.app || !hls || !dietro) return; let n = salto, k = 0;
    const via = () => {
      if (n !== salto || L.canale !== c || !dietro || inPausa || ++k > 60) return; if (!L.partito || !video || video.seeking || video.readyState < 3) return void setTimeout(via, 250);
      const f = L.finestra(), e = f ? f.ritardo - sec : 0; if (Math.abs(e) < (fino || 12)) return; if (giri-- > 0 && Math.abs(e) < 600) { L.vaiA(f.fine - sec); n = salto; k = 0; return void setTimeout(via, 500); } if (!fino) L.indietro(c, sec, true);
    }; setTimeout(via, 500);
  };
  // manca un pezzo vecchio: invece di restare fermi si cerca il primo che c'e' dopo, e ci si va. Se non ce n'e' piu' si torna in diretta
  let manca = null, cerco = false;
  function scavalca(h, sn) {
    const d = h.latestLevelDetails, l = d && d.fragments, mio = giro, qui = dietro; if (cerco || !qui || !l || !l.length) return; let i = sn - l[0].sn; if (i < 0 || i >= l.length) return; const ora = video.currentTime;
    if (L.partito) { if (l[i].start - ora > 2) return; while (i < l.length - 1 && l[i].start + l[i].duration <= ora) i++; } cerco = true; manca = null;   // fermi per altro, prima del buco: non c'entra
    const c = n => [l[i + n].url].concat(qui.altri[l[i + n].url] || []).reduce((q, u) => q.then(si => si || guarda(u, null).then(a => a.si)), Promise.resolve(false)), vivi = () => mio === giro && hls === h && dietro === qui;
    const p = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597].filter(n => i + n < l.length - 1);
    Promise.all(p.map(c)).then(q => {
      const k = q.indexOf(true); if (!vivi()) return; if (k < 0) { T.di("dietro", false); return L.apri(L.canale, { dasolo: true }); }
      let a = k ? p[k - 1] : 0, b = p[k]; const stringi = () => { if (b - a < 2) return b; const m = (a + b) >> 1; return c(m).then(si => { if (si) b = m; else a = m; return stringi(); }); };
      return Promise.resolve(stringi()).then(n => { if (!vivi()) return; const f = l[i + n], t = f.start + 0.3, da = L.partito ? video.currentTime : l[i].start; salto++; if (L.partito) { video.currentTime = t; T.di("tempo"); } else { h.stopLoad(); h.startLoad(t); } T.di("buco", t - da); });
    }).catch(() => {}).then(() => { cerco = false; });
  }
  const riapri = () => L.apri(L.canale, { dasolo: true, dietro: dietro && { t: dietro.t, passo: dietro.passo } });

  // ---------- audio in ritardo, per i canali fuori sincrono ----------
  // Certe fonti trasmettono l'audio in anticipo sull'immagine. Con hls.js lo si scrive gia' spostato nella memoria del video (sposta): vale subito,
  // senza un tocco, anche sui televisori. Con dash.js e mpegts.js passa da un effetto audio, che il browser accende solo dopo un gesto.
  // Il lettore dell'apparecchio non lascia correggere niente: per questi canali si comincia da hls.js (scaletta).
  let aud = null, onda = null;
  // quello regolato a mano vale sempre; quello consigliato solo per la fonte su cui e' stato misurato («da»): un'altra puo' essere gia' a posto
  L.ritardo = (c, fonte) => { const m = mem.leggi("v3.ritardi", {}); if (c.k in m) return m[c.k]; const f = T.dati.consiglio(c); if (!fonte && c === L.canale && L.passo) fonte = L.passo.fonte; return f && f.a && (!f.da || !fonte || fonte === f.da) ? f.a : 0; };
  L.mettiRitardo = (c, ms) => { const m = mem.leggi("v3.ritardi", {}); m[c.k] = T.dentro(ms, 0, 3000); mem.scrivi("v3.ritardi", m); if (L.canale !== c) return; if (!L.passo || L.passo.e !== "hls") return applicaRitardo(); clearTimeout(rT); rT = setTimeout(() => { if (L.canale === c && L.ritardo(c) !== spostato) riapri(); }, 700); };
  L.puoRitardare = () => !!L.passo && (L.passo.e === "hls" || (!!(window.AudioContext || window.webkitAudioContext) && L.passo.e !== "nativo" && L.passo.e !== "app"));
  let spostato = 0, rT = 0; L.spostato = () => spostato;
  function sposta(h, c, fonte) {
    const ms = L.ritardo(c, fonte); spostato = 0; if (!ms) return;
    h.on(window.Hls.Events.BUFFER_CREATED, (_, d) => { const t = d.tracks || {}, b = t.audio && t.audio.buffer; if (!b || !t.video || b._sp) return;
      try {   // hls.js riscrive questo orologio a ogni pezzo: gli si lascia vedere il suo valore, e sotto se ne aggiunge un po'
        const P = Object.getOwnPropertyDescriptor(window.SourceBuffer.prototype, "timestampOffset") || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(b), "timestampOffset"), piu = ms / 1000;
        Object.defineProperty(b, "timestampOffset", { configurable: true, get() { return P.get.call(b) - piu; }, set(v) { P.set.call(b, v + piu); } }); b._sp = ms; b.timestampOffset = 0; spostato = ms;
      } catch (e) {}
    });
    // il primo pezzo comincia con un tratto senza audio: chi ci cade dentro resterebbe fermo ad aspettarlo
    h.on(window.Hls.Events.FRAG_BUFFERED, () => {
      if (hls !== h || !spostato || !video) return; const q = video.buffered, t = video.currentTime; let salto = 0;
      for (let i = 0; i < q.length; i++) { if (q.start(i) <= t && q.end(i) > t + 0.05) return; if (!salto && q.start(i) > t && q.start(i) - t < ms / 1000 + 0.5) salto = q.start(i); }
      if (salto) video.currentTime = salto + 0.05;
    });
  }
  function applicaRitardo() {
    const ms = L.canale && L.puoRitardare() ? L.ritardo(L.canale) - spostato : 0;
    try {
      if (ms <= 0) { if (aud) aud.d.delayTime.value = 0; return; }
      if (!onda) { onda = new (window.AudioContext || window.webkitAudioContext)(); onda.onstatechange = applicaRitardo; }
      L.sblocca(); if (!aud && onda.state !== "running") return;   // prima di un tasto il browser lo terrebbe muto: meglio sfasato che senza voce
      if (!aud) { const s = onda.createMediaElementSource(video), d = onda.createDelay(3); s.connect(d); d.connect(onda.destination); aud = { s: s, d: d }; }
      aud.d.delayTime.value = ms / 1000;
    } catch (e) {}
  }
  L.sblocca = () => { if (onda && onda.state !== "running" && onda.resume) try { const q = onda.resume(); if (q && q.catch) q.catch(() => {}); } catch (e) {} };

  // ---------- video ----------
  let usato = false; const da = p => " · " + p.url.split("/")[2];
  function nuovoVideo() {   // un video collegato al ritardo dell'audio resterebbe muto col lettore dell'apparecchio: si cambia
    const v = document.createElement("video"); v.id = "video"; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.autoplay = false; v.preload = "auto"; v.disableRemotePlayback = false;
    if (video) { v.muted = video.muted; v.volume = video.volume; video.parentNode.replaceChild(v, video); } else T.$("schermo").insertBefore(v, T.$("schermo").firstChild);
    if (aud) try { aud.s.disconnect(); aud.d.disconnect(); } catch (e) {}
    video = L.video = v; aud = null; usato = false; formato();
    v.addEventListener("playing", () => { if (v !== video) return; if (L.partito) stato("ok"); });
    v.addEventListener("waiting", () => { if (v === video && L.partito && !inPausa) stato("attesa"); });
    v.addEventListener("pause", () => { if (v === video && L.partito && !v.ended) { T.di("pausa", true); } });
    v.addEventListener("play", () => { if (v === video) T.di("pausa", false); });
    v.addEventListener("resize", () => { if (v === video) T.di("tracce"); });
    v.addEventListener("ended", () => { if (v === video && L.partito) perso("fine"); });
    v.addEventListener("enterpictureinpicture", () => T.di("pip", true)); v.addEventListener("leavepictureinpicture", () => T.di("pip", false));
  }
  function formato() { if (video) video.className = "f-" + T.cfg.formato; if (T.app && T.app.formato) T.app.formato(T.cfg.formato); }
  L.formato = formato;
  function stato(s, dati) { if (L.stato === s && !dati) return; L.stato = s; T.di("stato", { s: s, errore: dati || null }); }

  function smonta() {
    clearInterval(guardia); clearTimeout(riprova); avanza = null;
    if (hls) { const h = hls; hls = null; try { h.destroy(); } catch (e) {} }
    if (dash) { const d = dash; dash = null; try { d.reset(); } catch (e) {} }
    if (ts) { const t = ts; ts = null; try { t.destroy(); } catch (e) {} }
    if (T.app) try { T.app.ferma(); } catch (e) {}
    L.passo = null; L.tracceHls = null; spostato = 0;
  }
  function vuota() { try { T.svuota(video); video.removeAttribute("src"); video.load(); } catch (e) {} }

  // ---------- un tentativo ----------
  const GRAVI = { stato: 6, protetto: 5, misto: 4, rete: 3, tempo: 2, formato: 1 };
  function prova(p, mio, limite) {
    return new Promise((si, no) => {
      let fatto = false, t = 0, vita = Date.now(), rifiuto = null; const t0 = Date.now(), eventi = [];
      const su = (e, f) => { video.addEventListener(e, f); eventi.push([e, f]); };
      const chiudi = () => { fatto = true; clearTimeout(t); avanza = null; eventi.forEach(x => x[0] === "fine" ? x[1]() : video.removeEventListener(x[0], x[1])); };
      const ok = () => { if (!fatto) { chiudi(); si(); } }, ko = e => { if (!fatto) { chiudi(); no(e); } };
      avanza = () => { vita = Date.now(); };
      // il tempo misura l'immobilita': finche' arrivano dati si aspetta
      const conta = () => { const f = Date.now() - vita, tot = Date.now() - t0; if (f >= limite || tot > (dietro ? 16000 : Math.max(limite * 4, 40000))) return ko({ tipo: "tempo" }); t = setTimeout(conta, Math.max(250, limite - f)); };
      t = setTimeout(conta, limite);
      const parti = () => {
        const q = video.play(); if (!q || !q.catch) return;
        q.catch(e => {
          if (fatto && !L.partito) return; if (!e || e.name !== "NotAllowedError" || mio !== giro) return;
          if (!video.muted) { L.muto = true; video.muted = true; T.di("muto", true); const r = video.play(); if (r && r.catch) r.catch(() => { T.di("tocca", true); ok(); }); }
          else { T.di("tocca", true); ok(); }
        });
      };
      if (p.e !== "app") {
        su("loadeddata", parti); su("playing", ok); su("timeupdate", () => { if (video.currentTime > 0 && !video.paused) ok(); }); su("progress", avanza); su("loadedmetadata", avanza);
        su("error", () => { const c = video.error && video.error.code; if (rifiuto && rifiuto()) return; ko({ tipo: p.misto ? "misto" : c === 2 ? "rete" : "formato", det: "video " + c }); });
      }
      const vecchio = () => mio !== giro;
      if (p.e === "hls") T.copione(LIB.hls).then(() => {
        if (vecchio() || fatto) return; const H = window.Hls; if (!H || !H.isSupported()) return ko({ tipo: "formato" });
        const piccolo = T.piatta.tv, o = {
          enableWorker: true, startFragPrefetch: true, testBandwidth: false, abrEwmaDefaultEstimate: stima(), abrBandWidthUpFactor: 0.8, capLevelToPlayerSize: false, capLevelOnFPSDrop: true, fpsDroppedMonitoringPeriod: 4000, fpsDroppedMonitoringThreshold: 0.15,
          startPosition: dietro ? dietro.prima : -1, maxBufferLength: piccolo ? 18 : 30, maxMaxBufferLength: piccolo ? 40 : 90, maxBufferSize: (piccolo ? 30 : 60) * 1e6, backBufferLength: piccolo ? 20 : 60, liveSyncDurationCount: 3, liveMaxLatencyDurationCount: Infinity,
          manifestLoadingMaxRetry: 1, manifestLoadingTimeOut: 10000, levelLoadingMaxRetry: 3, fragLoadingMaxRetry: 4, enableWebVTT: true, enableCEA708Captions: false, renderTextTracksNatively: true
        };
        caricatori(o, dietro); const h = hls = new H(o), E = H.Events; if (L.canale) sposta(h, L.canale, p.fonte); const vivo = () => { if (avanza) avanza(); };
        h.on(E.MANIFEST_PARSED, () => { vivo(); try { h.startLevel = primo(h.levels); h.autoLevelCapping = tetto(h.levels); } catch (e) {}
          const v = dietro && fisse[p.url], i = v ? h.levels.findIndex(l => [].concat(l.url, l.uri).some(u => u && nuda(u) === nuda(v))) : -1; if (i >= 0) try { h.startLevel = i; h.loadLevel = i; } catch (e) {} });
        [E.LEVEL_LOADED, E.FRAG_LOADED, E.FRAG_BUFFERED].forEach(e => h.on(e, vivo));
        // chi e' tornato indietro fin quasi al bordo e aspetta un pezzo lento: se intanto la lista lo perde, la libreria salterebbe in diretta.
        // Si resta invece nel punto piu' vecchio che c'e', con un po' piu' di agio
        h.on(E.LEVEL_UPDATED, (_, d) => { const x = d.details; if (hls !== h || !voluto || !L.partito || !x || !x.live || video.readyState > 3 || video.currentTime >= x.fragmentStart) return; video.currentTime = x.fragmentStart + Math.min(L.margine() * 1.5, (x.edge - x.fragmentStart) / 2); T.di("tempo"); });
        h.on(E.BUFFER_CODECS, (_, d) => { const a = L.tracceHls || {}; L.tracceHls = { audio: a.audio || !!(d.audio || d.audiovideo), video: a.video || !!(d.video || d.audiovideo) }; });
        h.on(E.LEVEL_SWITCHED, () => { if (hls === h) { segnaBanda(h.bandwidthEstimate); T.di("tracce"); } });
        [E.AUDIO_TRACKS_UPDATED, E.SUBTITLE_TRACKS_UPDATED].forEach(e => h.on(e, () => { if (T.cfg.sottotitoli && h.subtitleTracks.length) h.subtitleTrack = 0; else h.subtitleTrack = -1; T.di("tracce"); }));
        let curato = 0;
        h.on(E.ERROR, (_, d) => {
          if (hls !== h) return; if (dietro && d.details === "fragLoadError" && d.frag && d.frag.type === "main" && (!d.response || !d.response.code || (d.response.code >= 400 && d.response.code < 500))) { if (L.partito) manca = manca == null ? d.frag.sn : Math.min(manca, d.frag.sn); else scavalca(h, d.frag.sn); }
          if (!d.fatal) return;
          const c = d.response && d.response.code, er = { det: d.details + (c ? " " + c : ""), tipo: d.type === "keySystemError" ? "protetto" : d.type === "networkError" ? (c >= 400 ? "stato" : p.misto ? "misto" : "rete") : "formato", codice: c };
          if (d.type === "networkError" && !c && !/TimeOut/i.test(d.details) && /manifest/i.test(d.details)) esiti[p.url] = "chiuso";
          if (!L.partito) return ko(er);
          if (d.type === "mediaError" && Date.now() - curato > 15000) { curato = Date.now(); h.recoverMediaError(); video.play(); return; }
          perso(er);
        });
        h.loadSource(p.url); h.attachMedia(video);
      }).catch(() => ko({ tipo: "rete" }));
      else if (p.e === "dash") T.copione(LIB.dash).then(() => {
        if (vecchio() || fatto) return; if (!window.dashjs) return ko({ tipo: "formato" });
        const d = dash = window.dashjs.MediaPlayer().create(), E = window.dashjs.MediaPlayer.events;
        try { d.updateSettings(moderno ? { debug: { logLevel: 0 }, streaming: { delay: { liveDelayFragmentCount: 3 }, retryAttempts: { MPD: 1 } } } : { debug: { logLevel: 0 }, streaming: { liveDelayFragmentCount: 3, retryAttempts: { MPD: 1 } } }); } catch (e) {}
        d.on(E.ERROR, ev => { if (dash !== d) return; const er = (ev && ev.error) || {}, m = String(er.message || er); const x = { det: "dash " + (er.code || "") + " " + m.slice(0, 80), tipo: /protection|key|drm|license/i.test(m) ? "protetto" : /download|manifest|xhr|load/i.test(m) || (er.code >= 10 && er.code < 40) ? "rete" : "formato" }; if (!L.partito) ko(x); else perso(x); });
        try { d.on(E.STREAM_INITIALIZED, () => { if (avanza) avanza(); }); d.on(E.FRAGMENT_LOADING_COMPLETED, () => { if (avanza) avanza(); }); } catch (e) {}
        d.initialize(video, p.url + (dietro ? "#t=posix:" + Math.round(dietro.t / 1000) : ""), true);
      }).catch(() => ko({ tipo: "rete" }));
      else if (p.e === "ts") T.copione(LIB.ts).then(() => {
        if (vecchio() || fatto) return; const M = window.mpegts; if (!M || !M.isSupported()) return ko({ tipo: "formato" });
        const t2 = ts = M.createPlayer({ type: /\.flv(\?|$)/i.test(p.url) ? "flv" : "mpegts", isLive: true, url: p.url }, { enableWorker: false, enableStashBuffer: true, stashInitialSize: 131072, lazyLoad: false, liveBufferLatencyChasing: true, liveBufferLatencyMaxLatency: 30, liveBufferLatencyMinRemain: 4 });
        try { M.LoggingControl.enableAll = false; } catch (e) {}
        t2.on(M.Events.ERROR, (a, b, i) => { if (ts !== t2) return; const x = { det: "ts " + b, tipo: a === M.ErrorTypes.NETWORK_ERROR ? (i && i.code >= 400 ? "stato" : p.misto ? "misto" : "rete") : "formato", codice: i && i.code }; if (!L.partito) ko(x); else perso(x); });
        // un filo senza fine porta sempre dati: se dopo un bel po' non ne esce un'immagine, il formato non e' di questo lettore (audio mp2 e ac3, video hevc)
        let dal = 0; t2.on(M.Events.STATISTICS_INFO, s => { if (!L.partito && ts === t2 && s && s.speed > 0) { dal = dal || Date.now(); if (Date.now() - dal > 12000 && video.readyState < 3) return ko({ tipo: "formato", det: "ts senza immagine" }); } if (avanza) avanza(); }); t2.attachMediaElement(video); t2.load();
      }).catch(() => ko({ tipo: "rete" }));
      else if (p.e === "app") { L.daApp = (ev, x) => { if (vecchio()) return; if (ev === "parte") { L.partito ? stato("ok") : ok(); } else if (ev === "attesa") { if (avanza) avanza(); if (L.partito) stato("attesa"); } else if (ev === "vivo") { if (avanza) avanza(); } else if (ev === "errore") { const er = { tipo: x && x.tipo || "rete", det: x && x.det, codice: x && x.codice }; if (L.partito) perso(er); else ko(er); } }; L.nApp = T.app.apri(p.url); }
      else {
        // certi televisori non caricano niente finche' non si dice «parti», e altri non capiscono che e' una diretta se
        // l'indirizzo non finisce in .m3u8 (la Rai): glielo si dice subito, e solo se lo rifiutano si prova senza dirlo.
        T.svuota(video);   // l'indirizzo del canale di prima, se era dichiarato cosi', vincerebbe su quello nuovo
        const cambia = () => { video.src = p.url; video.load(); parti(); };
        if (!tipo(p.url) && video.canPlayType(HLS)) {
          const s = document.createElement("source"); let detto = true; s.src = p.url; s.type = HLS;
          rifiuto = () => { if (!detto || fatto || vecchio()) return false; detto = false; vita = Date.now(); T.svuota(video); cambia(); return true; };
          s.addEventListener("error", () => { if (!rifiuto()) ko({ tipo: "formato", det: "video s" }); }); video.removeAttribute("src"); video.appendChild(s); video.load(); parti();
        } else cambia();
      }
    });
  }

  // ---------- apertura di un canale ----------
  L.apri = (c, o) => {
    o = o || {}; const mio = ++giro; clearTimeout(riprova); clearInterval(preparo);
    if (!video) nuovoVideo();
    if (!o.dasolo) { ultimoCambio = Date.now(); tentativi = 0; salto++; }
    dietro = o.dietro ? { prima: o.dietro.prima || ANTICIPO, t: o.dietro.t, passo: o.dietro.passo, m: {}, altri: {} } : null; manca = null; cerco = false;
    inPausa = voluto = false; smonta(); L.canale = c; inProva = !!o.prova; L.partito = false; L.t0 = Date.now(); L.msApertura = 0; altezza = 0;
    if (!o.dasolo) { L.stato = ""; T.di("canale", c); }
    stato("cerco");
    const l = o.prova || (dietro ? [dietro.passo] : scaletta(c)); let peggio = null, i = 0, negato = ""; const diario = L.diario = [], natDubbio = {};
    const avanti = () => {
      if (mio !== giro) return;
      if (i >= l.length && dietro) { if (o.esito) o.esito(false); else T.di("dietro", false); return L.apri(c, { dasolo: true }); }   // indietro non si va: si torna alla diretta
      if (i >= l.length) return finita(peggio || { tipo: "formato" });
      const p = l[i++]; if (p.e === "nativo" && (aud || (usato && T.piatta.tv))) nuovoVideo(); else if (i > 1) vuota();   // sui televisori il lettore di casa vuole un video mai usato da altri
      if (p.e !== "nativo" && p.e !== "app") usato = true;
      // «ultimo» se dopo non c'e' altro da provare: aspettando invano questo indirizzo, i suoi altri motori verrebbero scartati (via, qui sotto).
      // Un canale con una fonte sola, lenta, deve avere tutto il tempo per partire
      const t1 = Date.now(), dopo = l.slice(i), sola = !dopo.some(x => x.url !== p.url), ultimo = sola && !dopo.some(x => p.e !== "nativo" && x.e === "nativo" && !tipo(p.url));
      prova(p, mio, o.prova ? 7000 : p.e === "nativo" && sola ? 22000 : ultimo ? 15000 : 5000).then(() => {
        if (mio !== giro) return;
        L.passo = p; L.partito = true; tentativi = 0; L.msApertura = Date.now() - L.t0; diario.push(p.e + " ok " + (Date.now() - t1) + " ms" + da(p));
        if (misto(p.url)) L.httpLibero(true); const s = mem.leggi("v3.strade", {}); if (!dietro && (!s[c.k] || s[c.k].u !== p.fonte || s[c.k].e !== p.e)) { s[c.k] = { e: p.e, u: p.fonte }; mem.scrivi("v3.strade", s); }
        if (p.e === "nativo") segnaSordo(p.url, false); else if (negato && negato !== p.url) segnaSordo(negato, true);
        if (p.e === "nativo") { if (natFalliti) mem.scrivi("v3.natNo", natFalliti = 0); }
        else if (natDubbio[p.url] && !natNo[p.url]) { natNo[p.url] = 1; mem.scrivi("v3.natNo", ++natFalliti); }
        segnaGuasto(c, false); ultimoBuono = Date.now(); if (inProva) { L.stato = ""; return stato("ok"); } T.dati.esito(c, true); applicaRitardo(); if (dietro) { if (p.e === "dash") { const f = L.finestra(), v = f && f.fine - (Date.now() - dietro.t) / 1000; if (f && Math.abs(f.pos - v) > 45) L.vaiA(v, true); } if (o.esito) o.esito(true); } L.stato = ""; stato("ok"); T.di("parte", c); T.di("tracce"); sorveglia(mio); if (!dietro) preparaVicini(c);
        // immagine senza audio: spesso e' un audio che il browser non sa decodificare ma il televisore si'
        if (p.e === "hls") setTimeout(() => { if (mio === giro && L.tracceHls && L.tracceHls.video && !L.tracceHls.audio && nativo(p.url) && !p.sordo) { p.sordo = true; const st = mem.leggi("v3.strade", {}); st[c.k] = { e: "nativo", u: p.fonte }; mem.scrivi("v3.strade", st); L.apri(c, { dasolo: true }); } }, 4000);
      }, e => {
        if (mio !== giro) return; diario.push(p.e + " " + e.tipo + (e.det ? " (" + e.det + ")" : "") + " " + (Date.now() - t1) + " ms" + da(p));
        if (!peggio || (GRAVI[e.tipo] || 0) >= (GRAVI[peggio.tipo] || 0)) peggio = e;
        if (p.e === "nativo" && e.tipo === "formato" && Date.now() - t1 < 2000) natDubbio[p.url] = 1;
        if (p.e === "nativo") negato = p.url;
        smonta(); const via = f => { for (let j = l.length - 1; j >= i; j--) if (l[j].url === p.url && f(l[j])) l.splice(j, 1); };
        // indirizzo muto o rifiutato: inutile insistere con altri motori, tranne quello dell'apparecchio se il primo ha solo aspettato
        if (chiuso(p.url)) via(x => x.e !== "nativo"); else if (e.tipo === "stato" || e.tipo === "protetto") via(() => true); else if (e.tipo === "tempo") via(x => p.e === "nativo" || x.e !== "nativo" || !!tipo(p.url));
        avanti();
      });
    };
    avanti();
  };
  const guasti = L.guasti = {};
  let ultimoBuono = 0;
  function segnaGuasto(c, si) { const era = !!guasti[c.k]; if (si) guasti[c.k] = Date.now(); else delete guasti[c.k]; if (era !== si) T.di("guasto", c); }
  let inProva = false;
  function finita(e) {   // nessuna strada: come un televisore, «nessun segnale», e intanto si riprova da soli
    if (inProva) { smonta(); vuota(); return stato("errore", e); }   // sintonia: si passa al prossimo
    smonta(); vuota(); segnaGuasto(L.canale, true);
    // conta contro il canale solo se la rete e' buona: un altro canale e' partito da poco, e non e' un nuovo tentativo dello stesso
    if (!tentativi && navigator.onLine !== false && Date.now() - ultimoBuono < 6e5) T.dati.esito(L.canale, false);
    stato("errore", e);
    const fra = e.tipo === "protetto" || e.tipo === "misto" ? 0 : [8, 15, 30, 60][Math.min(tentativi++, 3)] * 1000;
    if (fra) riprova = setTimeout(() => { if (!document.hidden) L.apri(L.canale, { dasolo: true }); }, fra);
  }
  function perso(e) {   // il canale andava e si e' interrotto: si riapre subito, poi con piu' calma
    if (!L.partito) return; const c = L.canale; stato("attesa");
    const mio = ++giro; smonta(); L.partito = false; if (tentativi++ > 4) return finita(e === "fine" ? { tipo: "rete" } : e);
    if (dietro) dietro.t += 1000 * (tentativi > 1 ? 20 : 1);   // un pezzo che non c'e' si scavalca
    riprova = setTimeout(() => { if (mio === giro) riapri(); }, tentativi === 1 ? 200 : 2500);
  }
  L.bordo = () => bordo();   // la fine vera della lista, qualche pezzo dopo la diretta che si vede
  const bordo = () => { const d = hls && hls.latestLevelDetails, f = d ? null : L.finestra(); return d ? d.edge : f ? f.fine : 0; };
  function sorveglia(mio) {
    clearInterval(guardia); if (T.app) return; let ult = -1, fermo = 0, saltoV = salto, sali = 0, attesaSali = 12000;
    guardia = setInterval(() => {
      if (mio !== giro || !L.partito) return; if (video.paused || inPausa || document.hidden) { fermo = 0; ult = video.currentTime; return; }
      const t = video.currentTime; if (dietro) { const b = bordo(); if (b) dietro.t = Date.now() - (b - t) * 1000; }
      if (dietro && ult >= 0 && t - ult > 45 && saltoV === salto) T.di("buco", t - ult); saltoV = salto;   // il lettore ha scavalcato un buco da solo
      if (t !== ult) { if (fermo > 3) stato("ok"); ult = t; fermo = 0; } else fermo++;
      if (fermo && manca != null && hls && dietro) scavalca(hls, manca);
      if (fermo === 3) stato("attesa");
      if (fermo === 7 && hls) { try { hls.startLoad(); const v = hls.liveSyncPosition; if (v && !dietro && !voluto && Math.abs(v - t) > 8 && v - t < 60) video.currentTime = v; } catch (e) {} }   // chi e' tornato indietro resta dov'e', e aspetta il suo pezzo
      if (fermo >= (voluto ? 24 : 14)) { fermo = 0; perso({ tipo: "rete" }); return; }
      if (hls && hls.levels && Date.now() - sali > 8000) {   // quando la linea lo permette si risale di qualita' senza aspettare minuti
        sali = Date.now(); segnaBanda(hls.bandwidthEstimate); const h = hls, cur = h.currentLevel;
        if (h.autoLevelEnabled && cur >= 0 && cur < (h.autoLevelCapping < 0 ? h.levels.length - 1 : h.autoLevelCapping) && !risparmio()) {
          let sc = 0; try { sc = video.buffered.length ? video.buffered.end(video.buffered.length - 1) - t : 0; } catch (e) {}
          const td = (h.latestLevelDetails && h.latestLevelDetails.targetduration) || (h.levels[cur].details && h.levels[cur].details.targetduration) || 4;
          if (sc > Math.min(8, td * 1.5) && Date.now() - L.t0 > attesaSali && h.bandwidthEstimate > h.levels[cur + 1].bitrate * 0.9) { h.nextAutoLevel = cur + 1; attesaSali = Date.now() - L.t0 + 8000; }
        }
      }
    }, 1000);
  }

  // ---------- comandi ----------
  L.ferma = () => { giro++; smonta(); if (video) vuota(); L.partito = false; stato("fermo"); };
  L.inPausa = () => inPausa;
  L.pausa = si => {
    if (!L.partito) return; if (si === undefined) si = !inPausa; inPausa = si;
    if (T.app) { T.app.pausa(si); T.di("pausa", si); return; }
    if (si) video.pause(); else { const f = L.finestra(); if (f && f.pos < f.inizio + 1) L.diretta(); const q = video.play(); if (q && q.catch) q.catch(() => {}); }
  };
  // quanto si puo' tornare indietro in questa diretta
  L.finestra = () => {
    if (T.app) { try { const x = JSON.parse(T.app.finestra()); return x && x.fine ? x : null; } catch (e) { return null; } }
    if (!video || !L.partito) return null; const s = video.seekable; if (!s || !s.length) return null;
    let a = s.start(0), b = s.end(s.length - 1); if (hls && hls.liveSyncPosition) b = Math.min(b, hls.liveSyncPosition + 1);
    if (dash && b - a > 60) { let d = 0; try { d = dash.getTargetLiveDelay(); } catch (e) {} b -= T.dentro(d || 12, 6, 40); }   // proprio sul filo della diretta i pezzi non ci sono ancora
    if (!isFinite(b) || b <= a) return null; return { inizio: a, fine: b, pos: video.currentTime, ritardo: Math.max(0, b - video.currentTime), durata: b - a };
  };
  // quanto stare lontani dal bordo vecchio: dal vivo la lista perde un pezzo alla volta, e chi resta fuori viene riportato sulla diretta
  L.margine = () => { if (T.app || dietro) return 1; const d = hls && hls.latestLevelDetails; return d ? Math.min(20, (d.targetduration || 6) * 1.5 + 3) : dash ? 4 : 8; };
  L.vaiA = (t, dasolo) => { manca = null; if (!dasolo) salto++; const f = L.finestra(); if (!f) return false; t = T.dentro(t, Math.min(f.inizio + L.margine(), f.fine), f.fine); voluto = t < f.fine - 4; if (T.app) T.app.vaiA(t); else video.currentTime = t; if (inPausa) L.pausa(false); T.di("tempo"); return true; };
  L.salta = s => { const f = L.finestra(); return !!f && f.durata > 45 && L.vaiA(f.pos + s); };
  L.diretta = () => { salto++; if (dietro) return L.apri(L.canale, { dasolo: true }); const f = L.finestra(); if (f) L.vaiA(f.fine); };
  L.registrato = () => !T.app && !!video && isFinite(video.duration) && video.duration > 0 && !(hls && hls.liveSyncPosition != null) && !dash;
  L.audioOn = () => { if (!L.muto) return false; L.muto = false; if (video) { video.muted = false; const q = video.play(); if (q && q.catch) q.catch(() => { video.muted = true; L.muto = true; T.di("muto", true); video.play(); }); } L.sblocca(); T.di("muto", false); return true; };
  L.silenzio = si => { if (si === undefined) si = !video.muted; L.muto = false; video.muted = si; if (T.app) T.app.muto(si); T.di("muto", false); T.di("volume"); };
  L.zitto = () => !!video && video.muted;
  L.volume = v => { if (v != null && video) { video.volume = T.cfg.volume = T.dentro(v, 0, 1); if (v > 0) { video.muted = false; L.muto = false; T.di("muto", false); } T.salvaCfg(); T.di("volume"); } return video ? video.volume : 1; };
  L.tracce = () => {
    const r = { audio: [], sub: [], a: -1, s: -1 };
    if (T.app) { try { return JSON.parse(T.app.tracce()); } catch (e) { return r; } }
    const LING = { it: "Italiano", ita: "Italiano", en: "Inglese", eng: "Inglese", de: "Tedesco", deu: "Tedesco", ger: "Tedesco", fr: "Francese", fra: "Francese", es: "Spagnolo", spa: "Spagnolo", qad: "Audiodescrizione", qaa: "Lingua originale", mul: "Lingua originale" };
    const nome = (t, i) => LING[(t.lang || t.language || "").toLowerCase()] || t.name || t.label || t.lang || "Traccia " + (i + 1);
    if (hls) { r.audio = hls.audioTracks.map(nome); r.a = hls.audioTrack; r.sub = hls.subtitleTracks.map(nome); r.s = hls.subtitleTrack; }
    else if (video) { const a = video.audioTracks, s = video.textTracks; if (a) for (let i = 0; i < a.length; i++) { r.audio.push(nome(a[i], i)); if (a[i].enabled) r.a = i; } if (s) for (let i = 0; i < s.length; i++) { r.sub.push(nome(s[i], i)); if (s[i].mode === "showing") r.s = i; } }
    return r;
  };
  L.scegliAudio = i => { if (T.app) T.app.audio(i); else if (hls) hls.audioTrack = i; else if (video.audioTracks) for (let j = 0; j < video.audioTracks.length; j++) video.audioTracks[j].enabled = j === i; T.di("tracce"); };
  L.scegliSub = i => { T.cfg.sottotitoli = i >= 0; T.salvaCfg(); if (T.app) T.app.sottotitoli(i); else if (hls) { hls.subtitleDisplay = i >= 0; hls.subtitleTrack = i; } else if (video.textTracks) for (let j = 0; j < video.textTracks.length; j++) video.textTracks[j].mode = j === i ? "showing" : "disabled"; T.di("tracce"); };
  L.altezza = () => { if (T.app) { try { return +T.app.altezza() || 0; } catch (e) { return 0; } } return (video && video.videoHeight) || 0; };
  L.qualita = q => { T.cfg.qualita = q; T.salvaCfg(); if (hls && hls.levels) { hls.autoLevelCapping = tetto(hls.levels); if (q === "massima") hls.nextLoadLevel = hls.levels.length - 1; } };
  L.fonti = c => { const v = L.passo; return c.fonti.map((u, i) => ({ u: u, nome: i ? "Riserva " + i : "Principale", attiva: !!v && v.fonte === u })); };
  L.scegliFonte = (c, u) => { const m = mem.leggi("v3.fonteScelta", {}); if (u) m[c.k] = u; else delete m[c.k]; mem.scrivi("v3.fonteScelta", m); L.apri(c, { dasolo: true }); };

  // ---------- il mondo intorno ----------
  // torna la rete: si riaggancia subito. TV in standby o app in sottofondo: si lascia la linea e al ritorno si riapre in diretta.
  window.addEventListener("online", () => { if (L.canale && !L.partito && L.stato !== "fermo") L.apri(L.canale, { dasolo: true }); });
  let via = 0;
  document.addEventListener("visibilitychange", () => {
    if (!L.canale || L.stato === "fermo" || L.stato === "spento") return;
    if (document.hidden) { via = Date.now(); if (T.piatta.tv && !T.app) { giro++; smonta(); vuota(); L.partito = false; } return; }
    if (T.app) return;
    if (T.piatta.tv) { riapri(); return; }
    if (inPausa) return;   // se l'avevi messo in pausa tu, resta in pausa
    const lungo = Date.now() - via > 60000; if (L.partito && lungo && !dietro) L.diretta();
    if (!L.partito) riapri(); else if (video.paused) { const q = video.play(); if (q && q.catch) q.catch(() => T.di("tocca", true)); }
  });
  window.__tivuApp = (ev, dati) => { let x = null; try { x = dati ? (typeof dati === "string" ? JSON.parse(dati) : dati) : null; } catch (e) {} if (x && x.n && x.n !== L.nApp) return; if (ev === "tracce") return T.di("tracce"); if (L.daApp) L.daApp(ev, x); };
  L.avvia = () => { if (!video) nuovoVideo(); video.volume = T.dentro(+T.cfg.volume || 1, 0.05, 1); if (!T.app) T.copione(LIB.hls).catch(() => {}); };
})();

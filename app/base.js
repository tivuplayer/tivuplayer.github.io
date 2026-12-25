/* Tivù Player - base comune: che apparecchio e', tasti del telecomando, memoria, rete.
   Il codice dell'app e' scritto apposta senza le novita' recenti di JavaScript e CSS: deve partire
   anche sui televisori di qualche anno fa, che hanno un motore web vecchio e non si aggiornano. */
(function () {
  "use strict";
  const T = window.T = { versione: "3.6.1" };

  // ---------- apparecchio ----------
  const UA = navigator.userAgent || "";
  const media = q => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
  const param = {}; location.search.replace(/[?&]([^=&]+)=?([^&]*)/g, (_, k, v) => { param[k] = decodeURIComponent(v); return ""; });
  const android = /Android/i.test(UA), tocco = (navigator.maxTouchPoints || 0) > 0 || "ontouchstart" in window;
  let tv = /smart-?tv|tizen|web0s|webos|netcast|hbbtv|viera|bravia|aquos|googletv|android ?tv|crkey|philipstv|nettv|opera ?tv|inettvbrowser|large ?screen|roku|fire ?tv|vidaa|whaletv|zeasn|titanos|dlnadoc|sonydtv|hisense|\bvizio\b|\bmibox\b|shield ?android|\bAFT[A-Z0-9]{1,8}\b|\bTV\b/i.test(UA)
    || (android && !/Mobile/i.test(UA) && !tocco) || (media("(pointer: none)") && media("(hover: none)"));
  if (window.TivuAndroid) tv = true; if (window.TivuTelefono) tv = false;   // ci sono telefoni Hisense e TCL
  const ios = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  T.param = param;
  // nei pacchetti per LG e Samsung l'app sta dentro il televisore: lista e consigli freschi si prendono dal sito
  T.sede = /^https?:$/.test(location.protocol) ? "" : "https://tivuplayer.github.io/";
  T.guscio = window.TivuTelefono || null;   // dentro l'app per telefoni e tablet Android: schermo intero, rotazione, finestrella e Indietro li fa il telefono (android-tel)
  T.app = window.TivuAndroid || null;   // dentro l'app per Android TV: il video lo fa il lettore del televisore
  T.piatta = { tv: tv, ios: ios, android: android, tizen: /tizen/i.test(UA), webos: /web0s|webos/i.test(UA), tel: !tv && (ios || (android && tocco) || (media("(pointer: coarse)") && !media("(pointer: fine)"))) };

  // ---------- memoria (stesso prefisso della versione classica, cosi' le impostazioni si ritrovano) ----------
  const ram = {};
  T.mem = {
    leggi(k, d) {   // un valore rovinato (tipo diverso da quello atteso) vale come assente
      if (k in ram) return ram[k];
      try { const v = localStorage.getItem("tivu." + k); if (v != null) { const x = JSON.parse(v); if (d == null || (typeof x === typeof d && x !== null && Array.isArray(x) === Array.isArray(d))) return ram[k] = x; } } catch (e) {}
      return d;
    },
    scrivi(k, v) { ram[k] = v; try { localStorage.setItem("tivu." + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    togli(k) { delete ram[k]; try { localStorage.removeItem("tivu." + k); } catch (e) {} }
  };
  // impostazioni della versione 3
  const DEF = { regione: "", modo: "auto", testo: 1, bordo: true, formato: "adatta", qualita: "auto", volume: 1, inverti: false, orologio: false, sottotitoli: false };
  T.cfg = Object.assign({}, DEF, T.mem.leggi("v3", {}));
  for (const k in DEF) if (k !== "qualita" && k !== "testo" && typeof T.cfg[k] !== typeof DEF[k]) T.cfg[k] = DEF[k];
  T.cfg.volume = Math.max(0, Math.min(1, T.cfg.volume)) || 0;
  T.salvaCfg = () => T.mem.scrivi("v3", T.cfg);
  if (param.tv === "1") T.cfg.modo = "tv";
  T.inTv = () => T.cfg.modo === "tv" || (T.cfg.modo === "auto" && T.piatta.tv);

  // ---------- piccoli attrezzi ----------
  T.$ = id => document.getElementById(id);
  T.el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo != null) e.textContent = testo; return e; };
  T.svuota = e => { while (e.firstChild) e.removeChild(e.firstChild); return e; };
  T.semplice = s => { s = String(s || ""); if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return s.toLowerCase(); };
  T.chiave = s => T.semplice(s).replace(/[^a-z0-9]/g, "");
  T.due = n => (n < 10 ? "0" : "") + n;
  T.ora = t => { const d = t == null ? new Date() : new Date(t); return T.due(d.getHours()) + ":" + T.due(d.getMinutes()); };
  T.oraMin = m => T.ora(m * 60000);
  T.adessoMin = () => Date.now() / 60000;
  const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  T.giorno = m => {
    const d = new Date(m * 60000), o = new Date(); d.setHours(0, 0, 0, 0); o.setHours(0, 0, 0, 0);
    const n = Math.round((d - o) / 864e5);
    return n === 0 ? "oggi" : n === 1 ? "domani" : n === -1 ? "ieri" : GIORNI[d.getDay()] + " " + d.getDate();
  };
  T.dentro = (n, a, b) => n < a ? a : n > b ? b : n;
  T.dopo = ms => new Promise(r => setTimeout(r, ms));

  // ---------- eventi interni ----------
  const ascolti = {};
  T.su = (ev, fn) => { (ascolti[ev] || (ascolti[ev] = [])).push(fn); };
  T.di = (ev, dati) => { const l = ascolti[ev] || []; for (let i = 0; i < l.length; i++) try { l[i](dati); } catch (e) { setTimeout(() => { throw e; }, 0); } };

  // ---------- rete ----------
  // Una richiesta con tempo massimo. Risponde {ok, stato, testo|dati, url}; con stato 0 il server non ha
  // risposto oppure non permette la lettura da un sito web.
  T.prendi = (url, o) => new Promise(res => {
    o = o || {};
    const x = new XMLHttpRequest(); let finito = false;
    const fine = r => { if (!finito) { finito = true; res(r); } };
    try { x.open("GET", url, true); } catch (e) { return fine({ ok: false, stato: 0 }); }
    if (o.binario) x.responseType = "arraybuffer";
    x.timeout = o.ms || 15000;
    x.onload = () => fine({ ok: x.status >= 200 && x.status < 300, stato: x.status, url: x.responseURL || url, testo: o.binario ? null : x.responseText, dati: o.binario ? x.response : null });
    x.onerror = () => fine({ ok: false, stato: 0 });
    x.ontimeout = () => fine({ ok: false, stato: 0, tardi: true });
    x.send();
    if (o.ferma) o.ferma(() => { fine({ ok: false, stato: 0, fermata: true }); try { x.abort(); } catch (e) {} });
  });
  // come T.prendi, ma se la rete inciampa (o il server e' occupato) riprova piu' tardi da sola
  T.insisti = (url, o, volte) => T.prendi(url, o).then(r => r.ok || (r.stato > 0 && r.stato < 429) || (volte = volte || 0) >= 4 ? r : new Promise(res => setTimeout(() => res(T.insisti(url, o, volte + 1)), [4, 12, 40, 120][volte] * 1000)));
  // bussa soltanto: arrivata la risposta chiude, senza scaricare il pezzo di video
  T.bussa = (url, ms) => new Promise(res => {
    const x = new XMLHttpRequest(); let finito = false; const fine = r => { if (finito) return; finito = true; res(r); try { x.abort(); } catch (e) {} };
    try { x.open("GET", url, true); } catch (e) { return fine({ ok: false, stato: 0 }); } x.timeout = ms || 8000;
    x.onreadystatechange = () => { if (x.readyState >= 2 && x.status) fine({ ok: x.status < 300, stato: x.status }); }; x.onerror = () => fine({ ok: false, stato: 0 }); x.ontimeout = () => fine({ ok: false, stato: 0, tardi: true }); x.send();
  });
  const copioni = {};
  T.copione = src => copioni[src] || (copioni[src] = new Promise((si, no) => {
    const s = document.createElement("script"); s.src = src; s.async = true;
    s.onload = si; s.onerror = () => { if (T.sede && s.src.indexOf(T.sede)) { s.parentNode.removeChild(s); return T.copione(T.sede + src).then(si, no); } delete copioni[src]; no(new Error("non caricato: " + src)); };
    document.head.appendChild(s);
  }));

  // ---------- tasti: ogni marca usa i suoi codici, qui diventano nomi uguali per tutti ----------
  const NOMI = {
    ArrowUp: "su", ArrowDown: "giu", ArrowLeft: "sx", ArrowRight: "dx", Up: "su", Down: "giu", Left: "sx", Right: "dx", Enter: "ok", Select: "ok",
    Escape: "indietro", Backspace: "indietro", GoBack: "indietro", BrowserBack: "indietro", XF86Back: "indietro",
    PageUp: "ch+", ChannelUp: "ch+", XF86RaiseChannel: "ch+", PageDown: "ch-", ChannelDown: "ch-", XF86LowerChannel: "ch-",
    MediaTrackNext: "ch+", MediaTrackPrevious: "ch-", MediaPlayPause: "playpausa", MediaPlay: "play", MediaPause: "pausa", MediaStop: "stop",
    MediaRewind: "riavvolgi", MediaFastForward: "avanti", ColorF0Red: "rosso", ColorF1Green: "verde", ColorF2Yellow: "giallo", ColorF3Blue: "blu",
    Guide: "guida", Info: "info", ContextMenu: "menu", Menu: "menu", ChannelList: "lista", LaunchApplication1: "lista", LastChannel: "precedente", AudioVolumeMute: "muto"
  };
  const CODICI = {
    13: "ok", 27: "indietro", 8: "indietro", 461: "indietro", 10009: "indietro", 37: "sx", 38: "su", 39: "dx", 40: "giu", 33: "ch+", 34: "ch-", 427: "ch+", 428: "ch-",
    403: "rosso", 404: "verde", 405: "giallo", 406: "blu", 457: "info", 458: "guida", 459: "lista", 10073: "lista", 10190: "precedente", 10133: "menu", 18: "", 93: "menu",
    415: "play", 19: "pausa", 10252: "playpausa", 179: "playpausa", 413: "stop", 412: "riavvolgi", 417: "avanti", 449: "muto"
  };
  T.tasto = e => {
    const k = e.key, c = e.keyCode || e.which || 0;
    if (/^[0-9]$/.test(k || "")) return k;
    if (c >= 48 && c <= 57 && !e.shiftKey) return String(c - 48);
    if (c >= 96 && c <= 105) return String(c - 96);
    return NOMI[k] || CODICI[c] || (k && k.length === 1 ? k.toLowerCase() : "");
  };
  // Samsung consegna alla pagina solo i tasti che l'app chiede
  T.registraTasti = () => {
    try {
      const d = window.tizen && window.tizen.tvinputdevice; if (!d) return;
      ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "ChannelUp", "ChannelDown", "PreviousChannel", "ChannelList", "Guide", "Info", "ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue", "MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaRewind", "MediaFastForward"]
        .forEach(k => { try { d.registerKey(k); } catch (e) {} });
    } catch (e) {}
  };
  T.esci = () => {
    try { if (T.app && T.app.esci) return T.app.esci(); if (T.guscio) return T.guscio.esci(); } catch (e) {}
    try { if (window.tizen && window.tizen.application) return window.tizen.application.getCurrentApplication().exit(); } catch (e) {}
    try { if (window.webOS && window.webOS.platformBack) return window.webOS.platformBack(); } catch (e) {}
    try { window.close(); } catch (e) {}
    try { if (history.length > 1) history.go(-1); } catch (e) {}
  };
})();

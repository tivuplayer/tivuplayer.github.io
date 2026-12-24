/* Tivù Player - dal telefono o dal PC alla TV: Chromecast con Chrome, AirPlay con Safari. Il telefono diventa il telecomando.
   Si carica solo dove serve, quando il primo canale e' gia' partito. */
(function () {
  "use strict";
  const T = window.T, L = T.lettore, S = T.schermo, D = T.dati, G = T.guida, $ = T.$; const C = T.trasmetti = { pronta: false, attiva: false }; let ctx = null, giro = 0;
  const cambia = () => T.di("trasmetti");

  // Safari: il video passa alla Apple TV da solo, basta aprire la scelta
  if (window.WebKitPlaybackTargetAvailabilityEvent && L.video && L.video.webkitShowPlaybackTargetPicker) {
    L.video.addEventListener("webkitplaybacktargetavailabilitychanged", e => { C.pronta = e.availability === "available"; cambia(); });
    C.apri = () => L.video.webkitShowPlaybackTargetPicker(); C.manda = () => {}; return;
  }
  if (!window.chrome) return;

  const tipo = u => /\.mpd($|\?)/i.test(u) ? "application/dash+xml" : /\.mp4($|\?)/i.test(u) ? "video/mp4" : "application/x-mpegURL";
  const nomeTv = () => { try { return ctx.getCurrentSession().getCastDevice().friendlyName; } catch (e) { return "TV"; } };
  function cartello(titolo, testo) {
    $("sTitolo").textContent = titolo; $("sTesto").textContent = testo; $("attesa").hidden = true; const b = $("sAzioni"); T.svuota(b);
    const x = T.el("button", "tasto", "Torna a guardare qui"); x.type = "button"; x.addEventListener("click", e => { e.stopPropagation(); ctx.endCurrentSession(true); }); b.appendChild(x); $("segnale").hidden = false;
  }
  C.apri = () => { if (!ctx) return; if (C.attiva) { ctx.endCurrentSession(true); return; } ctx.requestSession().catch(() => {}); };
  C.manda = c => {
    const s = ctx && ctx.getCurrentSession(); if (!s || !c) return; const mio = ++giro, M = window.chrome.cast.media, f = c.fonti.slice(0, 3); L.ferma(); cartello("Accendo " + c.nome + " su " + nomeTv() + "…", "Un attimo.");
    const prova = i => {
      if (mio !== giro) return; if (i >= f.length) { cartello(c.nome + " non si può trasmettere", "Questo canale non si apre su " + nomeTv() + ". Prova con un altro."); return; }
      const info = new M.MediaInfo(f[i], tipo(f[i])), md = new M.GenericMediaMetadata(), p = G.ora(c).p, logo = D.logo(c); md.title = c.nome; md.subtitle = p ? p[2] : ""; if (/^https:/.test(logo)) md.images = [new window.chrome.cast.Image(logo)];
      info.metadata = md; info.streamType = tipo(f[i]) === "video/mp4" ? M.StreamType.BUFFERED : M.StreamType.LIVE;
      s.loadMedia(new M.LoadRequest(info)).then(() => { if (mio === giro) cartello("In onda su " + nomeTv(), "Cambia canale da qui: la TV ti segue."); }, () => prova(i + 1));
    };
    prova(0);
  };
  window.__onGCastApiAvailable = si => {
    try {
      const F = window.cast && window.cast.framework; if (!si || !F) return; ctx = F.CastContext.getInstance();
      ctx.setOptions({ receiverApplicationId: window.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID, autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
      const stato = () => { C.pronta = ctx.getCastState() !== F.CastState.NO_DEVICES_AVAILABLE; cambia(); }; ctx.addEventListener(F.CastContextEventType.CAST_STATE_CHANGED, stato); stato();
      ctx.addEventListener(F.CastContextEventType.SESSION_STATE_CHANGED, e => {
        const X = F.SessionState; if (e.sessionState === X.SESSION_STARTED) { C.attiva = true; C.manda(S.canale); cambia(); }
        else if (e.sessionState === X.SESSION_RESUMED) { C.attiva = true; L.ferma(); cartello("In onda su " + nomeTv(), "Cambia canale da qui: la TV ti segue."); cambia(); }
        else if (e.sessionState === X.SESSION_ENDED) { C.attiva = false; giro++; $("segnale").hidden = true; cambia(); if (S.canale) L.apri(S.canale); }
      });
    } catch (e) { C.pronta = false; }
  };
  T.copione("https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1").catch(() => {});
})();

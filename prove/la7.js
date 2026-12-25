// La7 sul sito vero, piu' volte e nell'ordine in cui la barra non era comparsa: racconta cosa risponde la ricerca del passato. Uso: node prove/la7.js [giri]
const { chromium } = require('playwright'); const B = process.env.SITO || 'https://tivuplayer.github.io/', GIRI = +process.argv[2] || 3;
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let ok = 0, ko = 0;
  for (let g = 0; g < GIRI; g++) {
    const c = await b.newContext({ ignoreHTTPSErrors: true, locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1920, height: 1080 }, userAgent: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 8.0) AppleWebKit/537.36 (KHTML, like Gecko) 108.0.5359.1/8.0 TV Safari/537.36' }), p = await c.newPage();
    await c.addInitScript(() => { localStorage.setItem('tivu.v3.chiesto', 'true'); localStorage.setItem('tivu.v3.sintoniaChiesta', 'true'); });
    await p.goto(B); await p.waitForFunction(() => window.T && T.dati && T.dati.canali.length > 100, null, { timeout: 20000 });
    await p.evaluate(() => {
      const S = window.__s = [], t0 = Date.now(), d = x => S.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + x), q = T.lettore.quanto, pr = T.prendi, n = T.schermo.notaPassato, x = XMLHttpRequest.prototype.open, f = window.fetch;
      T.lettore.quanto = (c, s) => { d('QUANTO ' + c.nome + ' ' + Math.round(s)); return q(c, s).then(r => { d('QUANTO ' + c.nome + ' ' + Math.round(s) + ' -> ' + (r ? Math.round(r.sec) + ' ' + r.passo.e + ' ' + r.passo.url.slice(0, 90) : r)); return r; }); };
      T.schermo.notaPassato = (c, s, k) => { d('NOTA ' + c.nome + ' ' + Math.round(s) + ' su ' + Math.round(k)); return n(c, s, k); };
      T.su('parte', c => d('PARTE ' + (c && c.nome) + ' dietro ' + T.lettore.dietro())); T.su('canale', () => d('CANALE'));
      window.fetch = (u, o) => { const a = Date.now(), k = String(u && u.url || u); return f(u, o).then(r => { if (/m3u8|\.ts|\.m4s|\.aac/.test(k) && (!r.ok || Date.now() - a > 1500)) d('fetch ' + r.status + ' ' + (Date.now() - a) + 'ms ' + k.slice(-70)); return r; }, e => { if (/m3u8|\.ts/.test(k)) d('fetch ' + e.name + ' ' + (Date.now() - a) + 'ms ' + k.slice(-70)); throw e; }); };
      XMLHttpRequest.prototype.open = function (m, u) { const a = Date.now(); this.addEventListener('loadend', () => { if (/m3u8|\.ts/.test(u) && (this.status !== 200 && this.status !== 206 || Date.now() - a > 1500)) d('xhr ' + this.status + ' ' + (Date.now() - a) + 'ms ' + String(u).slice(-70)); }); return x.apply(this, arguments); };
    });
    const metti = async n => { await p.evaluate(n => T.schermo.vai(T.dati.numero(n), { subito: true }), n); return p.waitForFunction(n => T.lettore.canale.num === n && T.lettore.partito && T.lettore.video.currentTime > 0, n, { timeout: 15000 }).then(() => true, () => false); };
    if (g % 2) await p.evaluate(() => { const f = T.guida.di; T.guida.di = c => c.num === 7 ? [] : f(c); });   // come se la guida non sapesse niente
    if (g % 2 === 0) for (const n of [7, 9]) { if (!await metti(n)) continue; await p.evaluate(async () => { const c = T.lettore.canale, q = await T.lettore.quanto(c, 1500); if (q) await T.lettore.indietro(c, q.sec); await new Promise(r => setTimeout(r, 4000)); }); }
    const su = await metti(7), t = Date.now(); const arco = await p.waitForFunction(() => T.barra.arco(), null, { timeout: 25000 }).then(() => true, () => false), ms = Date.now() - t;
    await p.evaluate(() => { if (!T.schermo.aperta) T.schermo.dettagli(); }); await p.waitForTimeout(300); await p.keyboard.press('ArrowUp'); for (let i = 0; i < 60; i++) { await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(45); } await p.keyboard.up('ArrowLeft');
    const m = await p.evaluate(() => T.barra.cur); await p.keyboard.press('Enter'); await p.waitForTimeout(8000);
    const v = await p.evaluate(m => { const f = T.lettore.finestra(); return [f && Math.round(f.ritardo), m != null && Math.round((T.adessoMin() - m) * 60), T.lettore.stato, T.lettore.dietro(), T.lettore.diario]; }, m), bene = su && m != null && Math.abs(v[0] - v[1]) < 45;
    if (bene) ok++; else ko++; console.log(bene ? 'LA7 ok' : 'LA7 KO', g % 2 ? 'appena messo, senza guida' : 'dopo 7-indietro-9', 'parte', su, 'barra pronta', arco, ms + ' ms', JSON.stringify(v)); for (const r of await p.evaluate(() => window.__s)) console.log('LA7   ', r); await c.close();
  }
  console.log('LA7 totale', ok + ' ok', ko + ' ko'); await b.close();
})();

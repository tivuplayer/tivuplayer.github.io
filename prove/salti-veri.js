// I salti di 5 secondi col telecomando sui canali veri: dalla diretta indietro, poi avanti e indietro, e quanto si sposta davvero il video.
// Uso: PARTE=i/n node prove/salti-veri.js (serve prove/https.js acceso)
const { chromium } = require('playwright'), [I, N] = (process.env.PARTE || '1/1').split('/').map(Number); let ok = 0; const male = [];
(async () => {
  const fs = require('fs'), PEM = require('path').join(__dirname, 'lavoro/c.pem'), mio = fs.existsSync(PEM) ? ['--ignore-certificate-errors-spki-list=' + require('crypto').createHash('sha256').update(new (require('crypto').X509Certificate)(fs.readFileSync(PEM)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')] : [];
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', ...mio] }); let coda = null;
  const lavora = async () => {
    const c = await b.newContext({ locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }), p = await c.newPage(); await c.addInitScript(() => { ['chiesto', 'sintoniaChiesta'].forEach(k => localStorage.setItem('tivu.v3.' + k, 'true')); localStorage.setItem('tivu.v3.dettoCapo', '1'); });
    await p.goto((process.env.SITO || 'https://localhost:8443/') + '?tv=1'); await p.waitForFunction(() => window.T && T.dati.canali.length > 100 && T.guida.dati, null, { timeout: 30000 }); if (!coda) coda = (await p.evaluate(() => T.dati.canali.map(c => c.num))).filter((_, i) => i % N === I - 1);
    const fermo = () => p.waitForFunction(() => T.barra.cur == null && T.lettore.partito && T.lettore.stato === 'ok' && !T.lettore.video.seeking && T.lettore.video.readyState > 2, null, { timeout: 15000, polling: 100 }).then(() => true, () => false), pos = () => p.evaluate(() => { const f = T.lettore.finestra(); return { v: T.lettore.video.currentTime, r: f && f.ritardo, t: performance.now() / 1000 }; });
    for (let n; (n = coda.shift());) try {
      const nome = await p.evaluate(n => { T.schermo.chiudiTutto(); T.schermo.nascondi(); T.schermo.vai(T.dati.numero(n), { subito: true }); return n + ' ' + T.schermo.canale.nome; }, n); if (!await p.waitForFunction(n => T.lettore.canale && T.lettore.canale.num === n && (T.lettore.partito || T.lettore.stato === 'errore'), n, { timeout: 16000 }).then(() => p.evaluate(() => T.lettore.partito), () => false)) continue;
      if (!await p.waitForFunction(() => T.barra.arco(), null, { timeout: 10000 }).then(() => true, () => false)) continue; await p.waitForTimeout(800);
      await p.evaluate(() => { if (!T.schermo.aperta) T.schermo.dettagli(); }); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(200); const r = [], premi = async (t, k) => { for (let i = 0; i < k; i++) { await p.keyboard.press(t); await p.waitForTimeout(220); } };
      let t0 = Date.now(); await premi('ArrowLeft', 6); await p.waitForTimeout(750); let bene = await fermo(); const ms = Date.now() - t0 - 2100; await p.waitForTimeout(2500); bene = await fermo() && bene; r.push(['apre', ms, bene]);
      for (const [t, k, s] of [['ArrowLeft', 1, -5], ['ArrowLeft', 3, -15], ['ArrowRight', 2, 10]]) { await p.evaluate(() => T.barra.attiva || (T.schermo.aperta || T.schermo.dettagli(), T.barra.entra())); const a = await pos(); await premi(t, k); await p.waitForTimeout(700); const q = await fermo(), z = await pos(), d = Math.round((z.v - a.v - (z.t - a.t)) * 10) / 10; await p.waitForTimeout(1500); const y = await pos(), va = y.v - z.v, si = q && d - s > -4 && d - s < 1.5 && va > 0.7; bene = bene && si; r.push([s, d, Math.round(va * 10) / 10, si ? '' : 'MALE']); }
      if (bene) ok++; else male.push(nome + ' ' + JSON.stringify(r) + ' ' + await p.evaluate(() => T.lettore.diario.slice(-2).join(' ; '))); console.log(bene ? 'SALTI ok' : 'SALTI MALE', nome, JSON.stringify(r));
    } catch (e) { male.push(n + ' INTOPPO ' + e.message.slice(0, 100)); } await c.close();
  };
  await Promise.all([lavora(), lavora()]); await b.close(); console.log('SALTI buoni ' + ok + ', male ' + male.length); male.forEach(x => console.log('SALTI MALE ' + x));
})().catch(e => { console.log('SALTI ERRORE', e.message.slice(0, 300)); process.exit(1); });

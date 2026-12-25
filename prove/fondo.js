// Una diretta come la Rai (un minuto di memoria) con la rete lenta: tornando fin quasi al punto piu' vecchio, il pezzo chiesto puo' sparire dalla
// lista prima di arrivare. Non si deve finire in diretta. Chi invece sta in diretta e resta a lungo senza dati, in diretta deve tornare. Uso: node fondo.js
const { avvia, TV, B, dormi } = require('./comune'); let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO fondo', n, x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  const uno = async (nome, indietro) => {
    const { b, c, p, errs } = await avvia(TV, { mem: { 'v3.chiesto': true, 'v3.dettoCapo': 1 }, lista: `#EXTM3U\n#EXTINF:-1 group-title="Nazionali",Rai 1\n${B}live/20/sinc/master.m3u8` }); let attesa = 0, fermi = 0; await c.route('**/*.ts', async r => { if (attesa) { fermi++; await dormi(attesa); } return r.continue().catch(() => {}); });
    await p.goto(B); await p.waitForFunction(() => T.lettore.partito && T.lettore.video.currentTime > 1, null, { timeout: 15000 }); await dormi(1500); const D = () => p.evaluate(() => { const f = T.lettore.finestra(), v = T.lettore.video; return { su: +(v.currentTime - f.inizio).toFixed(1), ritardo: +f.ritardo.toFixed(1), pronto: v.readyState, t: v.currentTime }; });
    if (indietro) { attesa = 15000; await p.evaluate(() => { const f = T.lettore.finestra(); T.lettore.vaiA(f.inizio + 1); }); } else { attesa = 1e6; await p.evaluate(() => { const v = T.lettore.video; T.lettore.video.currentTime = T.lettore.finestra().inizio + 1; }); }
    const a = await D(); let min = 99; for (let t = 0; t < 32; t++) { await dormi(1000); const x = await D(); min = Math.min(min, x.ritardo); if (t === 14) attesa = Math.min(attesa, 300); } const z = await D(); console.log('  ' + nome, JSON.stringify(a), '->', JSON.stringify(z), 'pezzi lenti', fermi, 'ritardo minimo', min);
    if (indietro) { vero(nome + ': resta indietro', min > 8, { a, z, min }); vero(nome + ': il video va', z.pronto >= 2 && z.t > 0 && await p.evaluate(t => T.lettore.video.currentTime > t || new Promise(s => setTimeout(() => s(T.lettore.video.currentTime > t), 1500)), z.t), z); } else vero(nome + ': torna in diretta', z.ritardo < 8, { a, z }); vero(nome + ': nessun errore', !errs.length, errs); await b.close();
  };
  await Promise.all([uno('indietro', true), uno('fermo', false)]); console.log('fondo', ok + ' ok', ko + ' ko'); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('fondo ERRORE', e.message.slice(0, 300)); process.exit(1); });

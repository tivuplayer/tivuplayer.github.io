// Il passato di un canale non e' sempre intero: buchi di minuti, pezzi che spariscono mentre si guarda, qualita' contate in modo diverso.
// Uso: node buchi.js voragine|sparito|resto|avanti|scala|alta|bassa
const { avvia, TV, B, dormi } = require('./comune'); const quale = process.argv[2] || 'voragine'; let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO', quale, n, x === undefined ? '' : JSON.stringify(x)); };
const T0 = Math.floor(Date.now() / 1000) - 1200 - ['voragine', 'sparito', 'resto', 'avanti', 'scala', 'alta', 'bassa'].indexOf(quale) * 7, X = `${B}live/20/x4/master.m3u8`, U = `${B}passato/${T0}/${/scala|alta|bassa/.test(quale) ? quale : 'bucato'}/`;
(async () => {
  const { b, p, errs } = await avvia(TV, { lista: `#EXTM3U\n#EXTINF:-1 group-title="Nazionali",Rai 1\n${X}\n#EXTINF:-1 group-title="Nazionali",Rai 3\n${U}master.m3u8`, mem: { 'v3.chiesto': true, 'v3.dettoCapo': 1, 'v3.dettoBarra': 9 } });
  await p.addInitScript(() => { let V; window.__liste = {}; Object.defineProperty(window, 'Hls', { configurable: true, get: () => V, set(H) { V = class extends H { constructor(o) { super(o); window.__h = this; this.on('hlsLevelUpdated', (e, d) => { if (window.T && T.lettore.dietro()) __liste[d.level] = [d.details.startSN, d.details.edge - d.details.fragmentStart]; }); } }; } }); });
  const buca = (a, z) => p.evaluate(u => fetch(u).then(r => r.text()), `${U}buca-${Math.round(a)}-${Math.round(z)}`), attendi = (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 9000, polling: 100 }).then(() => true, () => false), ora = () => (Date.now() / 1000 - T0) / 4;
  await p.goto(B); const parte = () => attendi(() => window.T && T.lettore.partito && T.lettore.canale === T.schermo.canale && T.lettore.video.currentTime > 0, null, 12000); await parte(); await attendi(() => T.guida.dati); if (quale === 'voragine') await buca(90, 190);
  await p.evaluate(() => { const c = T.dati.giro[1], m = Math.floor(T.adessoMin()), q = [[m - 72, 60, 'Quello di prima'], [m - 12, 50, 'Il film di prova'], [m + 38, 60, 'Quello dopo']]; T.guida.di = (f => x => x === c ? q : f(x))(T.guida.di); window.__c = c; window.__detti = []; const a = T.avviso; T.avviso = (t, ms) => { __detti.push(t); return a(t, ms); }; });
  // che secondo della trasmissione si vede, dai pixel (a giri di 200 s): quanto dista dal secondo s
  const scarto = async s => { const v = await p.evaluate(() => { const v = T.lettore.video, c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 2, 2); return (g.getImageData(0, 0, 1, 1).data[0] - 6) / 1.2; }); return Math.round((((v - s) % 200 + 300) % 200 - 100) * 10) / 10; };
  await p.keyboard.press('ArrowUp'); vero('parte', await parte());
  // resta una qualita' sola: o il comando non c'e', o porta nel punto giusto e ci resta
  if (quale === 'alta' || quale === 'bassa') {
    await dormi(5000); const q = await p.evaluate(() => Math.round(T.schermo.passatoSec(window.__c))); console.log('  passato', q, 's'); if (q >= 300) { await p.evaluate(() => T.schermo.daCapo()); vero('ci va', await attendi(() => T.lettore.dietro() && T.lettore.partito && T.lettore.stato === 'ok')); const r = await p.evaluate(() => T.schermo.ritardo); let via = 0; const a = await p.evaluate(() => T.lettore.video.currentTime); for (let i = 0; i < 25; i++) { await dormi(1000); if (await p.evaluate(() => !T.lettore.dietro() || T.lettore.stato !== 'ok')) via++; } const z = await p.evaluate(() => [T.lettore.video.currentTime, T.schermo.ritardo]); vero('ci resta', !via && z[0] - a > 22 && z[0] - a < 28 && Math.abs(z[1] - r) < 12, [via, a, z, r]); } else vero('niente passato', q < 100, q);
    vero('niente errori', !errs.length, errs); console.log(quale, ok + ' ok', ko + ' ko', errs); return b.close();
  }
  vero('si puo\' tornare indietro', await attendi(() => T.schermo.passatoSec(window.__c) >= 60)); const q = await p.evaluate(() => Math.round(T.schermo.passatoSec(window.__c)));
  const scorre = async n => { const a = await p.evaluate(() => T.lettore.video.currentTime); await dormi(2500); const z = await p.evaluate(() => T.lettore.video.currentTime); vero('scorre ' + n, z - a > 1.8 && z - a < 4, [a, z]); };
  if (quale === 'voragine') {
    vero('il passato si ferma al buco', q >= 300 && q <= 440, q); await p.evaluate(() => T.schermo.daCapo()); vero('ci va', await attendi(() => T.lettore.dietro() && T.lettore.partito && T.lettore.stato === 'ok')); await dormi(1500);
    vero('dopo il buco', await p.evaluate(() => { const r = T.schermo.ritardo; return r > 250 && r < 440; }), await p.evaluate(() => [T.schermo.ritardo, T.lettore.diario])); await scorre('dopo il salto'); vero('dice di quanto', await p.evaluate(() => __detti.some(t => /^Indietro di \d+ minut/.test(t))), await p.evaluate(() => __detti));
  } else {
    vero('il passato c\'e\' tutto', q > 700, q); await p.evaluate(() => T.schermo.daCapo()); vero('ci va', await attendi(() => T.lettore.dietro() && T.lettore.partito && T.lettore.stato === 'ok' && T.lettore.video.currentTime > 5)); await dormi(1200);
    if (quale === 'scala') {
      const d0 = await scarto(await p.evaluate(() => T.lettore.video.currentTime)), l = await p.evaluate(() => __h.levels.length); for (let i = 0; i < l; i++) { await p.evaluate(i => { __h.currentLevel = i; }, i); await attendi(i => __liste[i] && !T.lettore.video.seeking && T.lettore.video.readyState > 2, i); await dormi(1500); }
      const x = await p.evaluate(() => __liste), k = Object.keys(x); vero('tutte le qualita\' cominciano dallo stesso pezzo', k.length > 1 && k.every(i => x[i][0] === x[k[0]][0]), x); const d1 = await scarto(await p.evaluate(() => T.lettore.video.currentTime)); vero('cambiando qualita\' si resta li\'', Math.abs(d1 - d0) < 5, [d0, d1]); await scorre('dopo il cambio');
    } else {
      const o = ora(), dove = await p.evaluate(() => __h.latestLevelDetails.fragments.find(f => f.start + f.duration > T.lettore.video.currentTime).sn - 1000), [a, z] = quale === 'sparito' ? [o - 75, o - 40] : quale === 'resto' ? [0, o - 3] : [dove + 9, dove + 40]; await buca(a, z); const t = Date.now();
      if (quale !== 'avanti') await p.evaluate(() => T.barra.vai(T.adessoMin() - 4)); const meta = (Math.round(z)) * 4;
      if (quale === 'resto') { vero('si torna in diretta', await attendi(() => T.lettore.partito && !T.lettore.dietro() && T.lettore.stato === 'ok' && T.lettore.video.currentTime > 0, null, 14000), await p.vista()); vero('e lo dice', await p.evaluate(() => __detti.some(t => /in diretta/.test(t))), await p.evaluate(() => __detti)); }
      else { let pausa = 0, ult = -1, da = Date.now(); const fine = Date.now() + (quale === 'avanti' ? 52000 : 12000); let su = false; while (Date.now() < fine) { const v = await p.evaluate(() => [T.lettore.video.currentTime, __detti.some(t => /non ha conservato/.test(t)), T.lettore.stato, T.lettore.video.seeking]); if (v[0] !== ult) { ult = v[0]; da = Date.now(); } pausa = Math.max(pausa, Date.now() - da); if (v[1] && v[2] === 'ok' && !v[3]) { su = true; break; } await dormi(100); }
        vero('salta il buco e lo dice', su, [await p.vista(), await p.evaluate(() => [__detti, T.lettore.diario])]); await dormi(600); const d = await scarto(meta); vero('riparte dal primo pezzo che c\'e\'', Math.abs(d) < 9, d); console.log('  oltre il buco in', Date.now() - t, 'ms, fermo al massimo', pausa, 'ms, scarto', d); vero('senza lunghe attese', pausa < 6000, pausa); }
      await scorre('dopo');
    }
  }
  vero('niente errori', !errs.length, errs); console.log(quale, ok + ' ok', ko + ' ko', errs); await b.close();
})().catch(e => { console.log(quale, 'ERRORE', e.message.slice(0, 300)); process.exit(1); });

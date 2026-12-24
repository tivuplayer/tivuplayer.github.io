// canali che passano da uno smistatore senza permesso di lettura per i siti (la Rai): li puo' aprire solo il lettore dell'apparecchio
const { avvia, TV, B, dormi } = require('./comune'); const quale = process.argv[2] || 'buono'; let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO', quale, n, x === undefined ? '' : JSON.stringify(x)); };
const R = k => `http://smista.localhost:8100/relinker/relinkerServlet.htm?cont=${k}&output=7&forceUserAgent=rainet/4.0.5`, U = c => `${B}live/20/${c}/master.m3u8`, lista = l => '#EXTM3U\n' + l.map(x => `#EXTINF:-1 tvg-id="" group-title="Nazionali",${x[0]}\n${x[1]}`).join('\n');
(async () => {
  const L = { buono: [['Rai 1', R('a1')], ['Rai 2', R('a2')], ['Rai 3', R('a3')], ['Rete 4', U('x4')], ['Canale 5', U('x5')]],
    lento: [['Rai 1', R('lento1')], ['Rai 2', U('x2')]],
    rifiuta: [['Rai 1', R('a1')], ['Rai 2', R('a2')], ['Rai 3', U('x3')]],
    tipo: [['Rai 1', R('a1')], ['Rai 2', R('a2')], ['Rai 3', U('x3')]],
    sordo: [['Rai 1', R('no1')], ['Rai 1', U('r1')], ['Rai 2', R('no2')], ['Rai 2', U('r2')], ['Rai 3', R('no3')], ['Rai 3', U('r3')], ['Rete 4', R('no4')]] }[quale];
  const { b, p, errs } = await avvia(TV, { lista: lista(L), mem: { 'v3.chiesto': true }, init: quale === 'rifiuta' ? () => {   // un televisore che non vuole sentirsi dire il tipo: si riprova senza
    const a = HTMLMediaElement.prototype.appendChild; HTMLMediaElement.prototype.appendChild = function (s) { if (/relinker/.test(s.src)) s.src = '/non-lo-capisco'; return a.call(this, s); };
  } : quale === 'tipo' ? () => {   // un televisore che senza .m3u8 non capisce che e' una diretta, finche' non glielo si dice
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src'); Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, /relinker/.test(v) ? '/non-lo-capisco' : v); } });
  } : undefined }); const k = (x, d = 200) => p.keyboard.press(x).then(() => dormi(d)), V = () => p.vista();
  await p.goto(B); let num = 1; const parte = (ms = 9000) => p.waitForFunction(n => T.lettore.canale && T.lettore.canale.num === n && T.lettore.partito && T.lettore.video.currentTime > 0, num, { timeout: ms }).then(() => true, () => false), su = async () => { num++; await k('ArrowUp', 60); }, giu = async () => { num--; await k('ArrowDown', 60); };
  if (quale === 'buono') {
    vero('Rai 1 parte', await parte(), await V()); let v = await V(); console.log('  ' + v.ms + ' ms: ' + v.diario.join(' | ')); vero('col lettore dell\'apparecchio', await p.evaluate(() => T.lettore.passo.e) === 'nativo', v); vero('al primo colpo', v.diario.length === 1, v);
    for (const n of [2, 3]) { await su(); vero('Rai ' + n + ' parte', await parte(), await V()); v = await V(); console.log('  ' + v.ms + ' ms: ' + v.diario.join(' | ')); vero('svelta', v.ms < 1500, v); const q = await p.evaluate(() => [T.lettore.video.currentSrc, T.lettore.video.children.length]); vero('Rai ' + n + ' e\' proprio lei', new RegExp('cont=a' + n + '&').test(q[0]) && q[1] === 1, q); }
    await su(); vero('si passa a un canale normale', await parte(), await V()); await dormi(500); await giu(); vero('e si torna sulla Rai', await parte(), await V()); vero('un solo video in pagina', await p.evaluate(() => document.querySelectorAll('video').length) === 1); vero('audio acceso', await p.evaluate(() => !T.lettore.video.muted));
    await p.reload(); vero('riaccendendo riparte', await parte(), await V()); v = await V(); vero('al primo colpo', v.canale === '3 Rai 3' && v.diario.length === 1, v);
  }
  if (quale === 'lento') { const t0 = Date.now(), r = []; p.on('request', x => /relinker|live\/20/.test(x.url()) && r.length < 12 && r.push((Date.now() - t0) + ' ' + x.url().slice(-40))); vero('smistatore lento 9 s: si aspetta e parte', await parte(30000), [await V(), r, await p.evaluate(() => [T.lettore.video.readyState, T.lettore.video.networkState])]); console.log('  ' + (await V()).diario.join(' | ')); }
  if (quale === 'tipo' || quale === 'rifiuta') { vero('senza .m3u8: glielo si dice e parte', await parte(), await V()); let v = await V(); console.log('  ' + v.ms + ' ms: ' + v.diario.join(' | ')); vero('senza perdere tempo', v.ms < 2500, v); await su(); vero('anche il secondo', await parte(), await V()); await su(); vero('poi un canale normale', await parte(), await V()); }
  if (quale === 'sordo') {
    vero('Rai 1 rifiutata: riserva', await parte(), await V()); let v = await V(); console.log('  ' + v.ms + ' ms: ' + v.diario.join(' | ')); await su(); vero('Rai 2', await parte(), await V()); v = await V(); vero('Rai 2 va subito sulla riserva', !/smista/.test(v.diario.join()), v); await su(); await parte(); v = await V(); vero('Rai 3 anche', !/smista/.test(v.diario.join()), v); console.log('  ' + v.ms + ' ms: ' + v.diario.join(' | '));
    await su(); await p.waitForFunction(() => T.lettore.canale.num === 4 && T.lettore.stato === 'errore', null, { timeout: 12000 }).catch(() => {}); v = await V(); vero('senza riserva: lo dice', v.stato === 'errore', v);
    await p.evaluate(() => T.menu.canale()); await dormi(300); vero('voce nel menu del canale', /Dettagli tecnici/.test(await p.evaluate(() => document.body.innerText))); await p.evaluate(() => T.menu.dettagli(T.schermo.canale)); await dormi(300); const t = await p.evaluate(() => document.body.innerText); vero('dettagli tecnici leggibili', /HLS dell'apparecchio/.test(t) && /nativo/.test(t), t.slice(0, 400)); await p.foto('r-dettagli');
  }
  console.log(quale, ok + ' ok', ko + ' ko', errs); await b.close();
})().catch(e => { console.log(quale, 'ERRORE', e.message.slice(0, 300)); process.exit(1); });

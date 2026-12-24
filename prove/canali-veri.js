// Apre con l'app i canali veri, uno per uno, e dice quanti partono, in quanto tempo e perche' gli altri no.
// Serve la rete vera. Da fuori Italia Rai, Mediaset e altri sono bloccati: conta il confronto nel tempo, non il numero.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); const S = path.join(__dirname, 'lavoro'), N = +process.env.INSIEME || 4, SOLO = +process.env.QUANTI || 999; fs.mkdirSync(S, { recursive: true });
(async () => {
  const PEM = path.join(S, 'c.pem'), mio = fs.existsSync(PEM) ? ['--ignore-certificate-errors-spki-list=' + require('crypto').createHash('sha256').update(new (require('crypto').X509Certificate)(fs.readFileSync(PEM)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')] : [];   // vale solo il certificato di prova: quelli scaduti dei canali contano come sul sito vero
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', ...mio] }), esiti = []; let coda = null; const sito = process.env.SITO || 'https://localhost:8443/';
  const lavora = async () => {
    const c = await b.newContext({ locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }); await c.addInitScript(() => { localStorage.setItem('tivu.v3.chiesto', 'true'); localStorage.setItem('tivu.v3.sintoniaChiesta', 'true'); }); const p = await c.newPage(); p.on('pageerror', e => esiti.push({ errore: String(e.stack).slice(0, 300) }));
    await p.goto(sito); await p.waitForFunction(() => window.T && T.dati.canali.length, null, { timeout: 20000 }); if (!coda) coda = (await p.evaluate(() => T.dati.canali.map(c => c.num))).slice(0, SOLO);
    for (let n; (n = coda.shift());) {
      await p.evaluate(n => T.schermo.vai(T.dati.numero(n), { subito: true }), n); await p.waitForFunction(n => T.lettore.canale && T.lettore.canale.num === n && (T.lettore.partito || T.lettore.stato === 'errore'), n, { timeout: 25000 }).catch(() => {});
      const x = await p.evaluate(() => ({ num: T.schermo.canale.num, nome: T.schermo.canale.nome, ok: T.lettore.partito, ms: T.lettore.msApertura, h: T.lettore.altezza(), d: T.lettore.diario.length ? T.lettore.diario.slice(-4) : ['stato ' + T.lettore.stato + ', dopo ' + (Date.now() - T.lettore.t0) + ' ms, ' + JSON.stringify(T.lettore.scaletta(T.lettore.canale).map(x => x.e))] }));
      if (x.ok) { const t = await p.evaluate(() => T.lettore.video.currentTime); await p.waitForTimeout(1500); x.scorre = (await p.evaluate(() => T.lettore.video.currentTime)) - t > .5; if (!x.scorre) { await p.waitForTimeout(6000); x.scorre = (await p.evaluate(() => T.lettore.partito && T.lettore.video.currentTime)) - t > 2; x.singhiozza = true; } } esiti.push(x);
    } await c.close();
  };
  await Promise.all(Array.from({ length: N }, (_, i) => new Promise(r => setTimeout(r, i * 1500)).then(lavora))); await b.close();
  const l = esiti.filter(x => x.num).sort((a, b) => a.num - b.num), ok = l.filter(x => x.ok), t = ok.map(x => x.ms).sort((a, b) => a - b); fs.writeFileSync(path.join(S, 'canali-veri.json'), JSON.stringify(l, null, 1));
  console.log(`PARTITI ${ok.length} su ${l.length}; fermi dopo la partenza ${ok.filter(x => !x.scorre).length}; tempo di apertura: meta' entro ${t[t.length >> 1]} ms, 9 su 10 entro ${t[Math.floor(t.length * .9)]} ms`);
  esiti.filter(x => x.errore).forEach(x => console.log('ERRORE PAGINA', x.errore)); console.log('\nNON PARTITI'); l.filter(x => !x.ok).forEach(x => console.log(' ', x.num, x.nome, '|', x.d.join(' ; '))); console.log('\nPARTITI'); console.log(ok.map(x => `${x.num} ${x.nome} ${x.ms}ms ${x.h}p${!x.scorre ? ' FERMO' : x.singhiozza ? ' (singhiozza)' : ''}`).join(', '));
})().catch(e => { console.log('ERRORE', e.message); process.exit(1); });

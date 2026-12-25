// Una lista personale come quelle vere: indirizzi http senza estensione, flussi TS continui, nessun permesso per i siti.
// Dal browser (https) si spiega perche' non partono e si va all'app; nel pacchetto per i televisori partono. Uso: node lista-mia.js web|pacco
const { avvia, TV, TEL, PC, dormi } = require('./comune'), http = require('http'), path = require('path'), fs = require('fs'), { spawn, execFileSync } = require('child_process'), quale = process.argv[2] || 'web'; let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO', quale, n, x === undefined ? '' : JSON.stringify(x)); };
const PO = quale === 'web' ? 8190 : quale === 'server' ? 8192 : 8191, H = quale === 'server' ? 'http://10.0.2.2:8192' /* il computer, visto dal telefono finto */ : `http://127.0.0.1:${PO}`, figli = [];
const AUDIO = { aac: ['-c:a', 'aac'], mp3: ['-c:a', 'libmp3lame'], mp2: ['-c:a', 'mp2'], ac3: ['-c:a', 'ac3'] };
const srv = http.createServer((q, s) => {   // un server come quelli delle liste: un filo di dati senza fine
  const u = q.url.split('?')[0]; if (u === '/lista.m3u') { s.writeHead(200, { 'Content-Type': 'audio/x-mpegurl' }); return s.end(LISTA); } const n = /\/(\d+)(\.ts)?$/.exec(u); if (!n || n[1] === '404') { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': 'video/mp2t' }); const f = spawn('ffmpeg', ['-loglevel', 'error', '-re', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '25', '-pix_fmt', 'yuv420p', ...AUDIO[{ 102: 'mp3', 103: 'mp2', 104: 'ac3' }[n[1]] || 'aac'], '-ac', '2', '-f', 'mpegts', 'pipe:1']); figli.push(f); f.stdout.pipe(s); q.on('close', () => f.kill());
}).listen(PO);
const LISTA = ['#EXTM3U', ['Sport mio', `${H}/live/utente/parola/101.ts`], ['Senza estensione', `${H}/utente/parola/101`], ['Audio mp3', `${H}/live/utente/parola/102`], ['Spento', `${H}/live/utente/parola/404`]].concat(quale === 'server' ? [['Audio mp2', `${H}/live/utente/parola/103`], ['Audio ac3', `${H}/live/utente/parola/104`]] : []).map(x => typeof x === 'string' ? x : `#EXTINF:-1 group-title="Miei",${x[0]}\n${x[1]}`).join('\n');
if (quale !== 'server') (async () => {
  if (quale === 'web') {
    require('./https.js'); await dormi(500);
    for (const [n, ctx] of [['tel', TEL], ['pc', PC], ['tv', TV]]) {
      const { b, p, errs } = await avvia({ ...ctx, ignoreHTTPSErrors: true }, { mem: { 'v3.chiesto': true, 'v3.dettoCapo': 1, 'v3.sintoniaChiesta': true } }); await p.goto('https://localhost:8443/'); await p.waitForFunction(() => window.T && T.dati.canali.length > 3); await dormi(600);
      const r = await p.evaluate(u => T.liste.aggiungi('x', u).then(() => 'si', e => e.message), H + '/lista.m3u'); vero(n + ': lista http, dice dell\'app', /app Tivù/.test(r), r);
      await p.evaluate(() => T.menu.liste()); await dormi(300); await p.click('text=Aggiungi una lista'); await dormi(300);
      if (n === 'tv') await p.evaluate(t => T.liste.aggiungi('Mia', t).then(r => T.dati.usaLista(r.id)).then(() => T.schermo.vai(T.dati.giro[0], { subito: true })), LISTA); else { const [f] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Da file')]); await f.setFiles({ name: 'Mia.m3u', mimeType: 'audio/x-mpegurl', buffer: Buffer.from(LISTA) }); await dormi(2600); vero(n + ': lo spiega appena aggiunta', /Tutti i canali usano indirizzi http/.test(await p.textContent('#foglio')), await p.textContent('#foglio')); await p.foto('mia-' + n + '-1'); await p.evaluate(() => T.schermo.chiudiTutto()); }
      vero(n + ': la lista c\'e\'', await p.evaluate(() => T.dati.canali.length) === 4); vero(n + ': dice la causa', await p.waitForFunction(() => !document.getElementById('segnale').hidden && /Il browser blocca/.test(document.getElementById('sTitolo').textContent), null, { timeout: 20000 }).then(() => true, () => false), await p.vista()); await p.foto('mia-' + n + '-2'); const t = await p.textContent('#segnale');
      vero(n + ': la strada giusta', n === 'tel' ? /Scarica l'app/.test(t) : n === 'pc' ? /Apri con VLC/.test(t) : /App per questo televisore/.test(t), t);
      if (n === 'pc') { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('text=Apri con VLC')]); vero('pc: passa il canale a VLC', d && /\/live\/utente\/parola\/101\.ts/.test(fs.readFileSync(await d.path(), 'utf8')), d && d.suggestedFilename()); }
      vero(n + ': nessun errore', !errs.length, errs); await b.close();
    }
  } else {
    const QUI = path.join(__dirname, 'lavoro', 'pacco-mia'); execFileSync('node', [path.join(__dirname, '../tools/pacchetto.js'), 'lg', QUI]);
    const { b, c, p, errs } = await avvia({ ...TV, userAgent: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 WebAppManager' }, { mem: { 'v3.chiesto': true, 'v3.dettoCapo': 1 }, args: ['--disable-web-security', '--allow-file-access-from-files'] }); await c.route('https://tivuplayer.github.io/**', r => r.abort());
    await p.goto('file://' + QUI + '/index.html'); await p.waitForFunction(() => window.T && T.liste); await dormi(800); vero('legge la lista dal suo indirizzo http', await p.evaluate(u => T.liste.aggiungi('Mia', u).then(r => T.dati.usaLista(r.id)).then(() => T.dati.canali.length, e => e.message), H + '/lista.m3u') === 4);
    for (const nome of ['Sport mio', 'Senza estensione', 'Audio mp3']) { await p.evaluate(n => T.schermo.vai(T.dati.canali.filter(c => c.nome === n)[0], { subito: true }), nome); const si = await p.waitForFunction(n => T.lettore.canale && T.lettore.canale.nome === n && T.lettore.partito && T.lettore.video.currentTime > 1, nome, { timeout: 15000 }).then(() => true, () => false); vero(nome + ' parte', si, await p.vista()); console.log('  ' + nome, await p.evaluate(() => T.lettore.diario.join(' | '))); }
    vero('nessun errore', !errs.length, errs); await b.close(); fs.rmSync(QUI, { recursive: true, force: true });
  }
  figli.forEach(f => f.kill()); console.log(quale, ok + ' ok', ko + ' ko'); process.exit(ko ? 1 : 0);
})().catch(e => { figli.forEach(f => f.kill()); console.log(quale, 'ERRORE', e.message.slice(0, 400)); process.exit(1); });

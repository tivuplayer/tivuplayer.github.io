// Una lista personale con indirizzi http nell'app per telefoni: si legge dal suo indirizzo e i canali partono. Il server e' il computer
// (prove/lista-mia.js server). Audio mp2 e ac3 sono solo raccontati: dipendono dai decoder del telefono
const { _android } = require('playwright'), { execSync, spawn } = require('child_process'), path = require('path'), TV = process.argv[2] === 'tv', P = TV ? 'io.github.tivuplayer.tv' : 'io.github.tivuplayer.telefono', H = 'http://10.0.2.2:8192'; let ok = 0, ko = 0;
const vero = (n, c, x) => { c ? ok++ : ko++; console.log(c ? '  ok   lista:' : '  KO   lista:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); }, dormi = ms => new Promise(r => setTimeout(r, ms)), adb = c => { try { return execSync('adb ' + c, { encoding: 'utf8' }); } catch (e) { return String(e.stdout) + e.stderr; } };
const s = spawn('node', [path.join(__dirname, 'lista-mia.js'), 'server'], { stdio: 'inherit' }), fine = n => { s.kill(); process.exit(n); };
(async () => {
  adb('shell am force-stop ' + P); await dormi(1500); adb(`install -r ${TV ? 'android' : 'android-tel'}/app/build/outputs/apk/debug/app-debug.apk`); const [d] = await _android.devices(); if (TV) adb('reverse tcp:8100 tcp:8100'); adb(`shell am start -W -n ${P}/` + (TV ? '.Tv --es sito "http://localhost:8100/"' : '.Telefono'));
  const w = await d.webView({ pkg: P }, { timeout: 40000 }), p = await w.page(); await p.waitForFunction(() => window.T && T.dati && T.dati.canali.length > 100, null, { timeout: 40000 });
  vero('si legge da un indirizzo http', await p.evaluate(u => T.liste.aggiungi('Mia', u).then(r => T.dati.usaLista(r.id)).then(() => T.dati.canali.length, e => e.message), H + '/lista.m3u') === 6);
  console.log('  FORMATI', await p.evaluate(() => ['audio/mpeg', 'audio/mp4;codecs="mp3"', 'audio/mp4;codecs="mp4a.40.34"', 'audio/mp4;codecs="ac-3"', 'video/mp4;codecs="hvc1.1.6.L93.B0"'].map(x => x + ' ' + (window.MediaSource && MediaSource.isTypeSupported(x))).join(' | ')));
  for (const n of ['Sport mio', 'Audio mp3', 'Senza estensione', 'Audio mp2', 'Audio ac3', 'Sport mio']) {
    await p.evaluate(n => T.schermo.vai(T.dati.canali.filter(c => c.nome === n)[0], { subito: true }), n); const si = await p.waitForFunction(n => T.lettore.canale && T.lettore.canale.nome === n && T.lettore.partito && (T.app || T.lettore.video.currentTime > 1), n, { timeout: 24000 }).then(() => true, () => false), g = await p.evaluate(() => { const v = T.lettore.video, b = v && v.buffered; return T.lettore.diario.concat([T.lettore.stato + (T.app || !v ? '' : ' pronto ' + v.readyState + ' t ' + v.currentTime.toFixed(1) + ' coda ' + (b.length ? b.start(0).toFixed(1) + '-' + b.end(b.length - 1).toFixed(1) : 'vuota') + (v.error ? ' errore ' + v.error.message : ''))]); });
    if (/mp2|ac3/.test(n)) console.log('  FORMATO', n, si ? 'parte' : 'NON parte', JSON.stringify(g)); else vero(n + ' parte', si, g);
  }
  console.log('LISTA', ok + ' ok', ko + ' ko'); await d.close(); fine(ko ? 1 : 0);
})().catch(e => { console.log('LISTA ERRORE', e.message.slice(0, 300)); fine(1); });

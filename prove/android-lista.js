// Una lista personale con indirizzi http nell'app per telefoni: si legge dal suo indirizzo e i canali partono. Il server e' il computer
// (prove/lista-mia.js server). Audio mp2 e ac3 sono solo raccontati: dipendono dai decoder del telefono
const { _android } = require('playwright'), { execSync, spawn } = require('child_process'), path = require('path'), P = 'io.github.tivuplayer.telefono', H = 'http://10.0.2.2:8192'; let ok = 0, ko = 0;
const vero = (n, c, x) => { c ? ok++ : ko++; console.log(c ? '  ok   lista:' : '  KO   lista:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); }, dormi = ms => new Promise(r => setTimeout(r, ms)), adb = c => { try { return execSync('adb ' + c, { encoding: 'utf8' }); } catch (e) { return String(e.stdout) + e.stderr; } };
const s = spawn('node', [path.join(__dirname, 'lista-mia.js'), 'server'], { stdio: 'inherit' }), fine = n => { s.kill(); process.exit(n); };
(async () => {
  adb('shell am force-stop ' + P); await dormi(1500); adb('install -r android-tel/app/build/outputs/apk/debug/app-debug.apk'); const [d] = await _android.devices(); adb(`shell am start -W -n ${P}/.Telefono`);
  const w = await d.webView({ pkg: P }, { timeout: 40000 }), p = await w.page(); await p.waitForFunction(() => window.T && T.dati && T.dati.canali.length > 100, null, { timeout: 40000 });
  vero('si legge da un indirizzo http', await p.evaluate(u => T.liste.aggiungi('Mia', u).then(r => T.dati.usaLista(r.id)).then(() => T.dati.canali.length, e => e.message), H + '/lista.m3u') === 6);
  for (const n of ['Sport mio', 'Senza estensione', 'Audio mp3', 'Audio mp2', 'Audio ac3']) {
    await p.evaluate(n => T.schermo.vai(T.dati.canali.filter(c => c.nome === n)[0], { subito: true }), n); const si = await p.waitForFunction(n => T.lettore.canale && T.lettore.canale.nome === n && T.lettore.partito && T.lettore.video.currentTime > 1, n, { timeout: 30000 }).then(() => true, () => false), g = await p.evaluate(() => T.lettore.diario);
    if (/mp2|ac3/.test(n)) console.log('  FORMATO', n, si ? 'parte' : 'NON parte', JSON.stringify(g)); else vero(n + ' parte', si, g);
  }
  console.log('LISTA', ok + ' ok', ko + ' ko'); await d.close(); fine(ko ? 1 : 0);
})().catch(e => { console.log('LISTA ERRORE', e.message.slice(0, 300)); fine(1); });

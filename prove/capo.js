// «Dall'inizio» sul telefono: il pulsante non copre i testi, e compare anche se la prima volta la rete era troppo lenta. E con
// «inciampo» guida, loghi e canali spenti arrivano anche se la prima richiesta si perde. Uso: node capo.js posto|lento|inciampo
const { avvia, TEL, B, dormi } = require('./comune'); const quale = process.argv[2] || 'posto', T0 = Math.floor(Date.now() / 1000) - 1200, U = `${B}passato/${T0}/num/master.m3u8`; let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO capo', quale, n, x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  const { b, c, p, errs } = await avvia(TEL, { lista: `#EXTM3U\n#EXTINF:-1 group-title="Nazionali",Rai 1\n${U}\n#EXTINF:-1 group-title="Nazionali",Rai 2\n${U}`, mem: { 'v3.chiesto': true, 'v3.dettoCapo': 1 }, init: () => { const f = () => {}; window.TivuTelefono = { pieno: f, verso: f, accesa: f, riduci: f, esci: f, finestrella: () => true, versione: () => 'x' }; } });
  // con «lento» i pezzi vecchi, chiesti coi fetch, per i primi secondi non rispondono
  let lento = quale === 'lento', perse = 0; if (lento) await c.route(/\/passato\/.*\.(ts|m4s)/, async r => { if (lento && r.request().resourceType() === 'fetch') { perse++; await dormi(6500); } return r.continue().catch(() => {}); });
  if (quale === 'inciampo') {
    const viste = {}; await c.route(/\/epg\/(guida|stato|tessere)\.json/, r => { const f = r.request().url().split('/').pop(); viste[f] = (viste[f] || 0) + 1; return viste[f] === 1 ? r.abort() : r.fallback(); });
    await p.goto(B); await p.waitForFunction(() => window.T && T.lettore.partito, null, { timeout: 12000 }); await dormi(1500); vero('la prima volta non arriva niente', !(await p.evaluate(() => T.guida.dati)), viste);
    const t = Date.now(); vero('poi la guida arriva da sola', await p.waitForFunction(() => T.guida.dati && T.guida.ora(T.dati.numero(1)).p, null, { timeout: 12000 }).then(() => true, () => false), viste); vero('e anche i loghi', await p.waitForFunction(() => localStorage['tivu.v3.tessere'], null, { timeout: 12000 }).then(() => true, () => false), viste); vero('senza insistere troppo', Object.values(viste).every(n => n <= 4) && viste['stato.json'] > 1, viste);
    vero('la fascia mostra il programma', !!(await p.textContent('#fTitolo')).trim()); console.log('capo', quale, ok + ' ok', ko + ' ko', Math.round((Date.now() - t) / 1000) + ' s'); await b.close(); return process.exit(ko ? 1 : 0);
  }
  await p.goto(B); await p.waitForFunction(() => T.lettore.partito && T.guida.dati, null, { timeout: 15000 });
  await p.evaluate(() => { const m = Math.floor(T.adessoMin()), q = [[m - 60, 48, 'Prima'], [m - 12, 50, 'Il film di prova con un titolo piuttosto lungo'], [m + 38, 60, 'Quello dopo']]; T.guida.di = (f => x => x.num === 1 ? q : f(x))(T.guida.di); T.schermo.aggiorna(); });
  if (quale === 'lento') { await dormi(9000); vero('la rete lenta non fa trovare niente', perse > 0 && !(await p.evaluate(() => T.schermo.capo())), perse); lento = false; vero('ma poi riguarda, e il comando compare', await p.waitForFunction(() => T.schermo.capo(), null, { timeout: 40000 }).then(() => true, () => false), await p.evaluate(() => [T.lettore.incerto, T.schermo.passatoSec(T.schermo.canale)])); }
  else {
    vero('il comando', await p.waitForFunction(() => T.schermo.capo(), null, { timeout: 15000 }).then(() => true, () => false)); await p.evaluate(() => T.schermo.aggiorna()); await dormi(300);
    const v = async n => { const r = await p.evaluate(() => { const a = document.getElementById('fCapo').getBoundingClientRect(); return !a.width ? ['nascosto'] : ['fNome', 'fNota', 'fA', 'fTitolo', 'fPoi', 'fOra', 'rA'].filter(i => { const e = document.getElementById(i), g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(), z = e.getBoundingClientRect(); return e.offsetParent && q.width && Math.min(q.right, z.right) > a.left && q.top < a.bottom - 2 && q.bottom > a.top + 2; }); }); vero(n + ': non copre niente', !r.length, r); await p.foto('capo-' + n); };
    await v('piedi'); await p.evaluate(() => { T.schermo.pieno(true); T.schermo.dettagli(); }); await dormi(600); await v('intero'); await p.setViewportSize({ width: 844, height: 390 }); await dormi(400); await p.evaluate(() => T.schermo.dettagli()); await dormi(300); await v('oriz');
  }
  vero('niente errori', !errs.length, errs); console.log('capo', quale, ok + ' ok', ko + ' ko'); await b.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('capo ERRORE', quale, e.message.slice(0, 300)); process.exit(1); });

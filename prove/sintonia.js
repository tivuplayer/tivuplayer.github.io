// la sintonia: chi trasmette resta, chi non risponde esce dall'elenco, chi non si fa leggere si prova col lettore dell'apparecchio
const { avvia, TV, PC, TEL, B, dormi } = require('./comune'); const quale = process.argv[2] || 'tutta'; let ok = 0, ko = 0; const vero = (n, c, x) => { c ? ok++ : ko++; if (!c) console.log('  KO', quale, n, x === undefined ? '' : JSON.stringify(x)); };
const U = c => `${B}live/20/${c}/master.m3u8`, R = k => `http://smista.localhost:8100/relinker/relinkerServlet.htm?cont=${k}&output=7`, lista = l => '#EXTM3U\n' + l.map(x => `#EXTINF:-1 tvg-id="" group-title="${x[2] || 'Nazionali'}",${x[0]}\n${x[1]}`).join('\n');
const L = [['Rai 1', R('a1')], ['Rai 2', R('no2')], ['Rai 3', R('no3')], ['Rai 3', U('r3')], ['Rete 4', U('ko')], ['Canale 5', U('x5')], ['Italia 1', U('cors')], ['La 7', U('ko')], ['Tv 8', U('muto')], ['Nove', U('x9')]].concat(Array.from({ length: 14 }, (_, i) => ['Prova ' + (i + 1), U(i % 3 ? 'p' + i : 'ko'), i < 7 ? 'Lazio' : 'Web TV']));
(async () => {
  const ctx = quale === 'tel' ? TEL : quale === 'pc' ? PC : TV, prima = quale === 'prima', o = { lista: lista(L), sintonia: 1, mem: prima ? {} : { 'v3.chiesto': true, 'v3.sintoniaChiesta': quale !== 'invito' } };
  if (quale === 'rete') o.lista = lista(L.map(x => [x[0], U('ko'), x[2]]).concat([['Rai 1', U('x1')]]));
  const { b, c, p, errs } = await avvia(ctx, o), k = (x, d = 250) => p.keyboard.press(x).then(() => dormi(d)), V = () => p.vista(), nomi = id => p.evaluate(id => T.dati.della(id).map(c => c.nome), id), testo = () => p.textContent('#sintonia');
  await c.route('**/altri.m3u', r => r.fulfill({ body: lista([['Canale In Piu', U('piu1')], ['Canale In Meno', U('ko')]]) }));
  await p.goto(B); await p.waitForFunction(() => T.lettore.partito || T.schermo.pila.length, null, { timeout: 12000 }); const tutti = await p.evaluate(() => T.dati.canali.length); vero('le due liste insieme', await p.evaluate(() => T.dati.canali.some(c => c.nome === 'Canale In Piu')));
  if (prima) {   // prima accensione: regione, poi sintonia, come un televisore
    await p.waitForFunction(() => T.schermo.pila.length, null, { timeout: 8000 }); vero('chiede la regione', /In che regione sei/.test(await p.textContent('#foglio'))); await p.keyboard.press('ArrowDown'); await dormi(200); await k('Enter', 600);
    vero('poi propone la sintonia', /Sintonizziamo i canali/.test(await testo())); await p.foto('z-chiede'); await k('ArrowRight'); await k('Enter', 500); vero('piu\' tardi: si guarda la TV', !(await V()).pila.length); await p.reload(); await dormi(9000); vero('non lo richiede piu\'', !(await V()).pila.length);
  } else if (quale === 'invito') { await p.waitForFunction(() => !document.getElementById('sintonia').hidden, null, { timeout: 12000 }).catch(() => {}); vero('chi c\'era gia\' riceve l\'invito una volta', /Sintonizziamo i canali/.test(await testo())); await k('Escape', 400); vero('Indietro chiude', !(await V()).pila.length); vero('segnato', await p.evaluate(() => localStorage['tivu.v3.sintoniaChiesta'] === 'true')); }
  else if (quale === 'piano') {   // da sola, senza toccare il video: esce solo chi risponde «non esiste»
    const t = await p.evaluate(() => { T.sintonia.piano(); return T.lettore.video.currentTime; }); await p.waitForFunction(() => localStorage['tivu.v3.sintonia'], null, { timeout: 40000 }).catch(() => {}); const l = await nomi('tutti'), s = await nomi('spenti');
    vero('fuori chi non esiste', !l.includes('Rete 4') && s.includes('Rete 4') && s.includes('Canale In Meno'), [l, s]); vero('i dubbi restano', l.includes('Rai 1') && l.includes('Rai 2') && l.includes('Italia 1') && l.includes('TV8'), l); vero('il video non se ne accorge', await p.evaluate(t => T.lettore.partito && T.lettore.video.currentTime > t + 2, t)); vero('nessuna finestra', !(await V()).pila.length);
  } else {
    if (quale === 'tel') { await p.evaluate(() => T.sintonia.apri()); } else { await p.evaluate(() => T.menu.apri()); await dormi(250); vero('voce nel menu', /Sintonizza i canali/.test(await p.textContent('#foglio'))); await p.click('text=Sintonizza i canali'); }
    await dormi(1200); await p.foto('z-corso-' + quale); vero('avanza', /trovat/.test(await testo()), await testo());
    if (quale === 'ferma') { await k('Escape', 900); vero('interrotta: si torna al canale', await p.waitForFunction(() => T.lettore.partito, null, { timeout: 6000 }).then(() => true, () => false)); await dormi(1500); vero('e l\'elenco non cambia', (await nomi('tutti')).length === tutti, (await nomi('tutti')).length); }
    else {
      const t0 = Date.now(); await p.waitForFunction(() => /Guarda la TV|Riprova/.test(document.getElementById('zAzioni').textContent), null, { timeout: 55000 }).catch(() => {}); console.log('  finita in ' + Math.round((Date.now() - t0) / 1000) + ' s: ' + (await p.textContent('#zTitolo')) + ' | ' + (await p.textContent('#zTesto'))); await p.foto('z-fine-' + quale); const l = await nomi('tutti'), s = await nomi('spenti');
      if (quale === 'rete') { vero('se non trova quasi niente non cambia l\'elenco', /problema della rete/.test(await testo()) && l.length === tutti, [await testo(), l.length, tutti]); }
      else {
        vero('restano quelli buoni', ['Rai 1', 'Rai 3', 'Canale 5', 'Italia 1', 'NOVE', 'Prova 2', 'Canale In Piu'].every(n => l.includes(n)), l); vero('fuori quelli muti', ['Rai 2', 'Rete 4', 'La7', 'TV8', 'Prova 1', 'Canale In Meno'].every(n => s.includes(n) && !l.includes(n)), s); vero('dice chi manca', /mancano .*Rai 2, Rete 4, La7, TV8/.test(await testo()), await testo());
        vero('Rai 3 ricorda la fonte buona', await p.evaluate(() => /r3/.test(JSON.parse(localStorage['tivu.v3.strade']).rai3.u))); if (quale === 'tel') await p.click('text=Guarda la TV'); else await k('Enter', 300); vero('si torna a guardare', await p.waitForFunction(() => T.lettore.partito && T.schermo.canale.num === 1 && !T.schermo.pila.length, null, { timeout: 8000 }).then(() => true, () => false), await V()); vero('con l\'audio', await p.evaluate(() => !T.lettore.video.muted));
        if (quale !== 'tel') { await k('ArrowUp', 1200); vero('lo zapping salta i muti', (await V()).canale === '3 Rai 3', await V()); }
        vero('categoria Senza segnale', await p.evaluate(() => T.dati.categorie().some(c => c.id === 'spenti'))); await p.reload(); await p.waitForFunction(() => T.dati.canali.length, null, { timeout: 8000 }); vero('resta dopo il riavvio', !(await nomi('tutti')).includes('Rete 4'));
        await p.evaluate(() => T.schermo.vai(T.dati.numero(4), { subito: true })); await dormi(700); vero('il numero lo apre lo stesso', (await V()).canale === '4 Rete 4');
      }
    }
  }
  console.log(quale, ok + ' ok', ko + ' ko', errs); await b.close();
})().catch(e => { console.log(quale, 'ERRORE', e.message.slice(0, 300)); process.exit(1); });

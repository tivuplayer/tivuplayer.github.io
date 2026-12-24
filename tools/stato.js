// Controlla gli indirizzi della lista e scrive stato.json: l'app, facendo zapping, salta i canali spenti.
// Uso: node tools/stato.js lista.m3u,altri.m3u cartella   (gira ogni 4 ore insieme alla guida; guarda anche le riserve di app/canali.js)
//   spenti  il server non c'e' piu' o dice «non esiste» (due volte, a distanza): 404, 410, 5xx, nome o connessione inesistente, certificato scaduto
//   chiusi  il canale trasmette ma non si lascia leggere dai siti web: parte nell'app o col lettore del televisore
// Un 403 NON conta: di solito e' il blocco fuori dall'Italia, e questo controllo gira all'estero.
const fs = require('fs'), path = require('path'), [, , LISTA = 'lista.m3u', DOVE = 'out'] = process.argv, ATTESA = +(process.env.ATTESA || 20) * 1000;
const O = process.env.SITO || 'https://tivuplayer.github.io', H = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', Origin: O, Referer: O + '/' };
const l = []; let nome = ''; LISTA.split(',').forEach(f => fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach(r => { if (/^#EXTINF/.test(r)) nome = r.slice(r.lastIndexOf(',') + 1).trim(); else if (/^https?:/.test(r)) l.push({ nome, u: r.trim() }); }));
const ctx = { window: {} }; require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../app/canali.js'), 'utf8'), ctx); const TAB = ctx.window.TIVU_CANALI.nomi; for (const k in TAB) (TAB[k].u ? [TAB[k].u] : []).concat(TAB[k].f || []).forEach(u => { if (!l.some(c => c.u === u)) l.push({ nome: (TAB[k].m || k) + ' (riserva)', u }); });
const MORTI = /ENOTFOUND|ECONNREFUSED|EHOSTUNREACH|CERT_|ERR_TLS|SELF_SIGNED|UNABLE_TO_VERIFY/, morto = st => st === 404 || st === 410 || st >= 500;
async function prendi(u) {   // un passaggio alla volta: il permesso serve anche a chi rimanda altrove
  let web = true; for (let i = 0; i < 6; i++) {
    let r; try { r = await fetch(u, { headers: H, redirect: 'manual', signal: AbortSignal.timeout(12000) }); } catch (e) { return { st: 0, err: ((e.cause && (e.cause.code || e.cause.message)) || e.name) + '' }; }
    const p = r.headers.get('access-control-allow-origin'); if (p !== '*' && p !== O) web = false; const v = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && v) { u = new URL(v, u).href; if (r.body) r.body.cancel().catch(() => {}); continue; }
    let t = ''; if (r.body) { const b = r.body.getReader(), pz = []; let n = 0; try { for (;;) { const x = await b.read(); if (x.done) break; pz.push(x.value); n += x.value.length; if (n > 4e5) break; } } catch (e) {} b.cancel().catch(() => {}); t = Buffer.concat(pz).toString('utf8'); }
    return { st: r.status, web, t, url: u };
  } return { st: 0, err: 'troppi rimandi' };
}
async function esamina(c) {
  const via = (r, dove) => r.st ? { s: morto(r.st) ? 'spento' : 'incerto', d: dove + r.st } : { s: MORTI.test(r.err) ? 'spento' : 'incerto', d: dove + r.err };
  const r = await prendi(c.u); if (r.st !== 200) return via(r, ''); if (/<MPD/.test(r.t)) return { s: r.web ? 'ok' : 'chiuso', d: '' }; if (!/#EXTM3U/.test(r.t)) return { s: 'incerto', d: 'non e\' una diretta' };
  if (!/#EXT-X-STREAM-INF/.test(r.t)) return { s: r.web ? 'ok' : 'chiuso', d: '' };
  let ultimo; for (const x of [...new Set(r.t.split(/\r?\n/).filter(x => x && x[0] !== '#'))].slice(0, 5)) { const q = await prendi(new URL(x, r.url).href); if (q.st === 200 && /#EXTM3U/.test(q.t)) return { s: r.web && q.web ? 'ok' : 'chiuso', d: '' }; ultimo = q; }
  return ultimo ? via(ultimo, 'qualita\' ') : { s: 'incerto', d: 'elenco vuoto' };
}
const giro = async chi => { const coda = chi.slice(); await Promise.all(Array.from({ length: 24 }, async () => { for (let c; (c = coda.shift());) c.e = await esamina(c).catch(e => ({ s: 'incerto', d: e.message })); })); };
(async () => {
  await giro(l); const dubbi = l.filter(c => c.e.s === 'spento'); if (dubbi.length) { await new Promise(r => setTimeout(r, ATTESA)); await giro(dubbi); }
  const di = s => l.filter(c => c.e.s === s); for (const s of ['ok', 'chiuso', 'spento', 'incerto']) console.log('STATO ' + s + ' [' + di(s).length + ']' + (s === 'ok' ? '' : ': ' + di(s).map(c => c.nome + (c.e.d ? ' (' + c.e.d + ')' : '')).join(', ')));
  if (di('spento').length > l.length / 3) { console.log('::warning::troppi canali spenti: e\' la rete di questa macchina, non scrivo'); process.exit(0); }
  fs.mkdirSync(DOVE, { recursive: true }); fs.writeFileSync(path.join(DOVE, 'stato.json'), JSON.stringify({ t: Math.floor(Date.now() / 1000), spenti: di('spento').map(c => c.u), chiusi: di('chiuso').map(c => c.u) })); process.exit(0);
})();

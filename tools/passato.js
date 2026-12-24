// Quanto si puo' tornare indietro su ogni canale? Uso: node tools/passato.js MINUTI lista.m3u altri.m3u
//   finestra   i minuti di passato che il canale stesso pubblica nella sua lista
//   resta      se i pezzi usciti dalla lista si scaricano ancora dopo MINUTI: allora chi guardava da prima puo' tornare indietro
const fs = require('fs'), path = require('path'), vm = require('vm'), O = 'https://tivuplayer.github.io', H = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', Origin: O, Referer: O + '/' };
const MIN = +process.argv[2] || 10, l = []; process.argv.slice(3).forEach(f => { let n = ''; fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach(r => { if (/^#EXTINF/.test(r)) n = r.slice(r.lastIndexOf(',') + 1).trim(); else if (/^https?:/.test(r)) l.push({ n, u: r.trim() }); }); });
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/canali.js'), 'utf8'), ctx); const N = ctx.window.TIVU_CANALI.nomi; for (const k in N) (N[k].f || []).forEach(u => { if (!l.some(x => x.u === u)) l.push({ n: (N[k].m || k) + ' (riserva)', u }); });
const prendi = async u => { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(15000) }); return { st: r.status, u: r.url, t: r.ok ? await r.text() : (r.body && r.body.cancel(), '') }; };
const ultimo = m => { const p = m.t.split(/\r?\n/).filter(x => x && x[0] !== '#'); return p.length ? new URL(p[0], m.u).href : ''; };
async function guarda(c) {
  let m = await prendi(c.u); if (m.st !== 200) { c.no = m.st; return; }
  if (/<MPD/.test(m.t)) { const d = /timeShiftBufferDepth="PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?"/.exec(m.t); c.sec = d ? (+d[1] || 0) * 3600 + (+d[2] || 0) * 60 + (+d[3] || 0) : 0; c.tipo = 'dash'; return; }
  if (/#EXT-X-STREAM-INF/.test(m.t)) { const r = m.t.split(/\r?\n/), i = r.findIndex(x => /^#EXT-X-STREAM-INF/.test(x)); m = await prendi(new URL(r.slice(i + 1).find(x => x && x[0] !== '#'), m.u).href); if (m.st !== 200) { c.no = m.st; return; } }
  c.sec = (m.t.match(/#EXTINF:[\d.]+/g) || []).reduce((a, x) => a + parseFloat(x.slice(8)), 0); c.tipo = /EXT-X-ENDLIST/.test(m.t) ? 'registrato' : 'hls'; c.data = /PROGRAM-DATE-TIME/.test(m.t); c.pezzo = ultimo(m);
}
(async () => {
  const giro = async (a, f) => { const q = a.slice(); await Promise.all(Array.from({ length: 24 }, async () => { for (let c; (c = q.shift());) await f(c).catch(e => { c.err = (e.cause && e.cause.code) || e.name; }); })); };
  await giro(l, guarda); await new Promise(r => setTimeout(r, MIN * 6e4)); await giro(l.filter(c => c.pezzo && c.tipo === 'hls'), async c => { const r = await fetch(c.pezzo, { headers: { ...H, Range: 'bytes=0-999' }, signal: AbortSignal.timeout(15000) }); c.resta = r.status; if (r.body) r.body.cancel().catch(() => {}); });
  const v = l.filter(c => c.sec != null).sort((a, b) => b.sec - a.sec); for (const c of v) console.log(`PASSATO ${Math.round(c.sec)} s | ${c.tipo}${c.data ? ' con data' : ''} | dopo ${MIN} min: ${c.resta || c.err || '-'} | ${c.n} | ${c.u.split('/')[2]}`);
  const q = f => v.filter(f).length; console.log(`RIASSUNTO letti ${v.length} su ${l.length}; finestra oltre 5 min ${q(c => c.sec > 300 && c.tipo !== 'registrato')}, oltre 30 min ${q(c => c.sec > 1800 && c.tipo !== 'registrato')}, oltre 2 ore ${q(c => c.sec > 7200 && c.tipo !== 'registrato')}; pezzi che restano ${q(c => c.resta === 200 || c.resta === 206)} su ${q(c => c.pezzo && c.tipo === 'hls')}`);
  console.log('NON LETTI ' + l.filter(c => c.sec == null).map(c => c.n + ' ' + (c.no || c.err)).join(', '));
})();

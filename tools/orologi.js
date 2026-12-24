// L'orologio dei pezzi di un canale nelle ultime due ore: dove le durate dichiarate non bastano. Uso: SOLO='Giallo|Food' node tools/orologi.js
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..') + '/'; global.window = { T: {} }; require(R + 'app/passato.js'); const P = window.T.passato, SOLO = new RegExp(process.env.SOLO || 'Giallo|Food', 'i'), UA = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36' };
const prendi = async (u, bin) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(9000) }); if (!r.ok) return { u: r.url, no: r.status }; return { u: r.url, d: bin ? new Uint8Array(await r.arrayBuffer()) : await r.text(), lm: Date.parse(r.headers.get('last-modified')) / 1000 }; };
(async () => {
  const l = fs.readFileSync(R + 'lista.m3u', 'utf8').split(/\r?\n/), c = []; l.forEach((r, i) => { if (/^#EXTINF/.test(r) && SOLO.test(r.split(',').pop())) c.push([r.split(',').pop().trim(), l[i + 1].trim()]); });
  await Promise.all(c.map(async ([nome, url]) => { const o = []; try {
    const m = await prendi(url), v = m.d.split(/\r?\n/), k = v.findIndex(x => /^#EXT-X-STREAM-INF/.test(x)), a = (v.find(x => /TYPE=AUDIO/.test(x) && /URI=/.test(x)) || '').match(/URI="([^"]+)"/);
    for (const [che, u] of [['video', k < 0 ? m.u : new URL(v.slice(k + 1).find(x => x && x[0] !== '#'), m.u).href], ['audio', a && new URL(a[1], m.u).href]]) {
      if (!u) continue; const q = await prendi(u), x = P.leggi(q.d), r = P.regola(x); o.push(`${che}: ${x.segs.length} pezzi da ${[...new Set(x.segs.map(s => s.d))].join(' ')} TD ${x.td} regola ${r ? r.dur.toFixed(3) : 'NO'} ${x.segs[0].u.slice(0, 120)}`); if (!r) continue;
      const mp = /^#EXT-X-MAP:.*URI="([^"]+)"/im.exec(q.d), sc = mp ? P.scale((await prendi(new URL(mp[1], q.u).href, true)).d) : null, N = Math.ceil(7200 / r.dur), passo = Math.max(1, Math.round(N / 90)), n = []; for (let i = 0; i <= N; i += passo) n.push(i);
      const ris = {}, fila = n.slice(); await Promise.all(Array.from({ length: 12 }, async () => { for (let i; (i = fila.shift()) != null;) for (const nm of i ? r.nomi(i) : [x.segs[0].u]) { const z = await prendi(new URL(nm, q.u).href, true).catch(e => ({ no: e.name })); if (z.d) { ris[i] = [P.orologio(z.d, sc), z.lm]; break; } ris[i] = [null, null, z.no]; } }));
      const z = ris[0]; o.push('  ' + n.map(i => { const e = ris[i]; return i + ':' + (e[2] ? 'x' + e[2] : (e[0] == null ? '?' : Math.round(P.prima(z[0], e[0]) - i * r.dur)) + (e[1] ? '/' + Math.round(z[1] - e[1] - i * r.dur) : '')); }).join(' '));
    } } catch (e) { o.push('INTOPPO ' + e.message); } console.log(['OROLOGI ' + nome].concat(o).join('\nOROLOGI ')); }));
})();

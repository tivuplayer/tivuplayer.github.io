// Cerca indirizzi migliori: confronta i canali di Tivù con due raccolte pubbliche (Free-TV e iptv-org) e prova tutto dal vero.
// Uso: node tools/cerca.js lista.m3u   (a mano o da Actions; non cambia niente, stampa soltanto)
//   ok       si legge da un sito web e arriva il video          chiuso   trasmette ma non ai siti web
//   vietato  403/451: quasi sempre il blocco fuori dall'Italia   rotto    non risponde, non esiste, manda la lista ma non il video
const fs = require('fs'), vm = require('vm'), path = require('path'), O = 'https://tivuplayer.github.io', H = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', Origin: O, Referer: O + '/' };
const RACCOLTE = ['https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_italy.m3u8', ...['it', 'it_rakuten', 'it_samsung', 'sm', 'va'].map(x => `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${x}.m3u`)];
// ritrasmissioni non ufficiali: indirizzi IP nudi, operatori esteri, copie. Non si usano.
const NO = /^https?:\/\/\d+\.\d+\.\d+\.\d+|team-tv|cdn-redge|netplus\.ch|antik\.sk|fastly\.net\/|:81\/|dailymotion/i;
const norma = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|[ⓖⓢⓨ]/g, ' ').replace(/\b(hd|sd|tv|canale|italy|italia it)\b/g, ' ').replace(/[^a-z0-9]/g, '');
const leggi = t => { const o = []; let n = ''; t.split(/\r?\n/).forEach(r => { if (/^#EXTINF/.test(r)) n = r.slice(r.lastIndexOf(',') + 1).trim(); else if (/^https?:/.test(r)) o.push({ n, u: r.trim() }); }); return o; };
async function prendi(u, max = 4e5) {
  let web = true; for (let i = 0; i < 7; i++) {
    let r; try { r = await fetch(u, { headers: H, redirect: 'manual', signal: AbortSignal.timeout(12000) }); } catch (e) { return { st: 0, err: ((e.cause && (e.cause.code || e.cause.message)) || e.name) + '' }; }
    const p = r.headers.get('access-control-allow-origin'); if (p !== '*' && p !== O) web = false; const v = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && v) { u = new URL(v, u).href; if (r.body) r.body.cancel().catch(() => {}); continue; }
    const pz = []; let n = 0; if (r.body) { const b = r.body.getReader(); try { for (;;) { const x = await b.read(); if (x.done) break; pz.push(x.value); n += x.value.length; if (n > max) break; } } catch (e) {} b.cancel().catch(() => {}); }
    return { st: r.status, web, t: Buffer.concat(pz).toString('latin1'), n, url: u };
  } return { st: 0, err: 'troppi rimandi' };
}
const no = r => ({ s: r.st === 403 || r.st === 451 ? 'vietato' : 'rotto', d: String(r.st || r.err) });
async function prova(u) {
  const r = await prendi(u); if (r.st !== 200) return no(r); if (/<MPD/.test(r.t)) return { s: r.web ? 'ok' : 'chiuso', d: 'dash' }; if (!/#EXTM3U/.test(r.t)) return { s: 'rotto', d: 'non e\' una lista' };
  let web = r.web, m = r, inf = ''; if (/#EXT-X-STREAM-INF/.test(r.t)) { const l = r.t.split(/\r?\n/), c = []; l.forEach((x, i) => { if (/^#EXT-X-STREAM-INF/.test(x)) c.push([+(/BANDWIDTH=(\d+)/.exec(x) || [])[1] || 0, x, l.slice(i + 1).find(y => y && y[0] !== '#')]); }); c.sort((a, b) => b[0] - a[0]); if (!c[0] || !c[0][2]) return { s: 'rotto', d: 'elenco vuoto' };
    inf = ((/RESOLUTION=\d+x(\d+)/.exec(c[0][1]) || [])[1] || '?') + 'p ' + ((/CODECS="([^"]+)/.exec(c[0][1]) || [])[1] || '') + ' x' + c.length; m = await prendi(new URL(c[0][2], r.url).href); if (m.st !== 200) return no(m); web = web && m.web; }
  const p = m.t.split(/\r?\n/).filter(x => x && x[0] !== '#'); if (!p.length) return { s: 'rotto', d: 'nessun pezzo' }; if (/#EXT-X-ENDLIST/.test(m.t)) inf += ' REGISTRATO'; if (/METHOD=SAMPLE-AES|KEYFORMAT="com/.test(m.t)) return { s: 'chiuso', d: 'protetto' };
  const s = await prendi(new URL(p[p.length - 1], m.url).href, 2e5); if (s.st !== 200 && s.st !== 206) { const x = no(s); return { s: x.s, d: 'pezzo ' + x.d }; } if (s.n < 500) return { s: 'rotto', d: 'pezzo vuoto' }; return { s: web && s.web ? 'ok' : 'chiuso', d: inf.trim() };
}
(async () => {
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/canali.js'), 'utf8'), ctx); const N = ctx.window.TIVU_CANALI.nomi, miei = leggi(fs.readFileSync(process.argv[2] || 'lista.m3u', 'utf8'));
  const altri = (await Promise.all(RACCOLTE.map(u => fetch(u).then(r => r.text()).then(leggi).catch(() => [])))).flat().filter(x => !NO.test(x.u)), per = {}; altri.forEach(x => { const k = norma(x.n); (per[k] = per[k] || new Set()).add(x.u); });
  const gruppi = {}; const metti = (k, n, u, da) => { const g = gruppi[k] = gruppi[k] || { n, l: [] }; if (!g.l.some(x => x.u === u)) g.l.push({ u, da }); };
  miei.forEach(x => metti(norma(x.n), x.n, x.u, 'nostro')); Object.keys(N).forEach(k => (N[k].f || []).forEach(u => { const g = Object.keys(gruppi).find(q => q === norma(N[k].m || k) || q === k); if (g) metti(g, '', u, 'riserva'); }));
  Object.keys(gruppi).forEach(k => (per[k] || []).forEach(u => metti(k, '', u, 'raccolte'))); const nostri = new Set(Object.keys(gruppi)); altri.forEach(x => { const k = norma(x.n); if (k && !nostri.has(k)) metti(k, x.n, x.u, 'nuovo'); });
  const coda = Object.values(gruppi).flatMap(g => g.l), tot = coda.length; await Promise.all(Array.from({ length: 40 }, async () => { for (let c; (c = coda.shift());) c.e = await prova(c.u).catch(e => ({ s: 'rotto', d: e.message })); }));
  console.log('PROVATI ' + tot); Object.keys(gruppi).sort().forEach(k => { const g = gruppi[k], nuovo = !nostri.has(k); g.l.forEach(x => console.log((nuovo ? 'NUOVO ' : 'CANALE ') + g.n + ' | ' + x.da + ' | ' + x.e.s + ' | ' + x.e.d + ' | ' + x.u)); });
})();

// banco di prova: serve l'app nuova, la guida e una diretta finta. Tutto in locale.
// /live/<ritardo ms>/<canale>/...  aggiunge un ritardo a ogni risposta, come una rete vera; canale «ko» = 404, «muto» = non risponde
const http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..') + '/', SP = path.join(__dirname, 'lavoro') + '/';
const TT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.m3u': 'text/plain; charset=utf-8', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.m4s': 'video/mp4', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const vero = fs.readFileSync(R + 'lista.m3u', 'utf8'); let n = 0; const porta = +process.argv[2] || 8100;
const finta = ms => { n = 0; return vero.split('\n').map(l => /^https?:/.test(l) ? `http://localhost:${porta}/live/${ms}/${++n}/master.m3u8` : l).join('\n'); };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname), h = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }; let ms = 0, f;
  if (p === '/lista.m3u' && !u.searchParams.has('vera')) { s.writeHead(200, { ...h, 'Content-Type': 'text/plain; charset=utf-8' }); return s.end(finta(process.env.MS || 0)); }
  const l = /^\/live\/(\d+)\/([^/]+)\/(.*)$/.exec(p);
  if (l) { ms = +l[1]; if (l[2] === 'muto') return; if (l[2] === 'ko') { s.writeHead(404, h); return s.end(); } if (l[2] === 'cors') delete h['Access-Control-Allow-Origin']; f = SP + (l[2] === 'vp9' ? 'live9/' : l[2] === 'dash' ? 'dash/' : l[2] === 'vp9m' ? 'live9m/' : 'live/') + path.basename(l[3]); }
  else f = p.startsWith('/epgm/') ? SP + 'epg/' + p.slice(6) : R + (p === '/' ? 'index.html' : p.slice(1));
  setTimeout(() => fs.readFile(f, (e, d) => { if (e) { s.writeHead(404, h); return s.end('no'); } h['Content-Type'] = TT[path.extname(f)] || 'application/octet-stream'; s.writeHead(200, h); s.end(d); }), ms);
}).listen(porta, () => console.log('pronto', porta));

// Misura di quanto audio e video di un canale sono sfasati. Uso: node tools/sincronia.js SECONDI nome=indirizzo ...
// Si registra la diretta senza toccarla e si guarda dove cadono i cambi d'inquadratura e gli stacchi dell'audio: nella pubblicita' e nelle sigle
// coincidono, quindi lo spostamento che li fa combaciare meglio e' lo sfasamento. «audio +1500» = l'audio arriva 1,5 s DOPO il video, «-1500» prima.
// Per sapere se fidarsi, la stessa misura si ripete su una copia sfasata apposta: deve ritrovarla.
const { execFile } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const corri = (c, a, max = 4e8) => new Promise(r => execFile(c, a, { maxBuffer: max, encoding: 'buffer' }, (e, o, x) => r({ e, o, x: String(x || '') })));
const D = process.env.DOVE || fs.mkdtempSync(path.join(os.tmpdir(), 'sinc-')), SEC = +process.argv[2] || 240;
function misura(scatti, buio, aud, a0, sposta) {   // scatti: [[t, forza]]; aud: energia ogni 10 ms da a0
  const n = aud.length, nov = new Float32Array(n), W = 12; for (let i = W; i < n - W; i++) { let p = 0, d = 0; for (let k = 1; k <= W; k++) { p += aud[i - k]; d += aud[i + k - 1]; } nov[i] = Math.min(25, Math.abs(d - p) / W); }
  const punti = []; for (let l = -300; l <= 300; l += 2) { let s = 0, w = 0; for (const [t, f] of scatti) { const i = Math.round((t - a0 + sposta) * 100) + l; if (i < W || i >= n - W) continue; let m = 0; for (let k = -2; k <= 2; k++) m = Math.max(m, nov[i + k]); s += m * f; w += f; } punti.push([l * 10, w ? s / w : 0]); }
  const v = punti.map(x => x[1]), me = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - me) ** 2, 0) / v.length) || 1; punti.sort((a, b) => b[1] - a[1]); const p = punti[0], lontano = punti.find(x => Math.abs(x[0] - p[0]) > 200);
  return { ms: p[0], z: (p[1] - me) / sd, z2: lontano ? (lontano[1] - me) / sd : 0 };
}
// secondo criterio, il piu' chiaro: fra uno spot e l'altro l'immagine stacca mentre l'audio tace per un attimo. Si conta quanti stacchi cadono in un
// silenzio breve, per ogni spostamento: dove sono molti piu' di quelli attesi per caso, li' audio e video combaciano
function silenzi(scatti, en, a0) {
  const n = en.length, m = new Uint8Array(n); let quanti = 0, forte = 0; for (let i = 0; i < n; i++) { if (i % 50 === 0) { const v = Array.from(en.slice(Math.max(0, i - 300), i + 300)).sort((a, b) => a - b); forte = v[Math.floor(v.length * 0.7)]; } m[i] = en[i] < Math.min(forte - 22, -38) ? 1 : 0; }
  const q = new Uint8Array(n); let pieni = 0; for (let i = 0; i < n;) { if (!m[i]) { i++; continue; } let j = i; while (j < n && m[j]) j++; if (j - i >= 6 && j - i <= 150) { quanti++; for (let k = Math.max(0, i - 3); k < Math.min(n, j + 3); k++) if (!q[k]) { q[k] = 1; pieni++; } } i = j; }
  const p = pieni / n, z = [], c = []; for (let l = -300; l <= 300; l += 2) { let s = 0, w = 0; for (const [t] of scatti) { const i = Math.round((t - a0) * 100) + l; if (i >= 0 && i < n) { w++; s += q[i]; } } z.push((s - w * p) / Math.sqrt(w * p * (1 - p) + 1e-9)); c.push([s, w * p]); }
  const g = z.map((_, i) => { let a = 0; for (let k = -2; k <= 2; k++) a += z[i + k] || 0; return a / 5; }); let b = 0; g.forEach((x, i) => { if (x > g[b]) b = i; }); let v = -1; g.forEach((x, i) => { if (Math.abs(i - b) > 20 && (v < 0 || x > g[v])) v = i; });
  // il centro del picco, non la sua punta
  let a1 = 0, w1 = 0; for (let i = Math.max(0, b - 15); i <= Math.min(g.length - 1, b + 15); i++) if (g[i] > g[b] * 0.5) { a1 += i * g[i]; w1 += g[i]; } return { ms: Math.round((a1 / w1 * 2 - 300) * 10), z: g[b], c: c[b], ms2: (v * 2 - 300) * 10, z2: g[v], quanti, zero: g[150] };
}
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' }, prendi = async (u, bin) => { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return bin ? Buffer.from(await r.arrayBuffer()) : { t: await r.text(), u: r.url }; } catch (e) { if (i > 1) throw e; } };
// audio «impacchettato»: AAC nudo, con l'orologio in un'etichetta ID3 davanti a ogni pezzo
function etichetta(b) {
  let i = 0, pts = null; while (b.length > i + 10 && b.toString('latin1', i, i + 3) === 'ID3') { const n = 10 + ((b[i + 6] & 127) << 21 | (b[i + 7] & 127) << 14 | (b[i + 8] & 127) << 7 | b[i + 9] & 127), k = b.indexOf('com.apple.streaming.transportStreamTimestamp\0', i, 'latin1'); if (k >= 0 && k < i + n) pts = Number(b.readBigUInt64BE(k + 45) & 0x1ffffffffn) / 90000; i += n; }
  return i ? { pts, dati: b.subarray(i) } : null;
}
const quadri = b => { let i = 0, n = 0; while (i + 7 <= b.length && b[i] === 255 && (b[i + 1] & 0xf6) === 0xf0) { const l = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; if (l < 7) break; i += l; n++; } return n; };
// i pezzi si scaricano come fa il lettore: una traccia per volta, con i loro orologi. Un'interruzione dichiarata (DISCONTINUITY) azzera gli orologi: si riparte da li'
// Se il canale conserva i pezzi gia' trasmessi (app/passato.js) si prendono le ultime ore in un attimo: PASSATO = minuti
const pw = { window: { T: {} } }; require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../app/passato.js'), 'utf8'), pw); const P = pw.window.T.passato, INDIETRO = +process.env.PASSATO || 0;
async function vecchia(url, f) {
  const m = await prendi(url), g = P.regola(P.leggi(m.t)); if (!g || !INDIETRO) return null; const uno = async q => { for (const s of g.nomi(q)) { const r = await fetch(new URL(s, m.u).href, { headers: UA, signal: AbortSignal.timeout(30000) }).catch(() => null); if (r && r.ok) return Buffer.from(await r.arrayBuffer()); if (r && r.body) r.body.cancel().catch(() => {}); } return null; };
  let k = Math.ceil(INDIETRO * 60 / g.dur), n = 0, pts = null; fs.writeFileSync(f, ''); if (!(await uno(k))) return null;
  while (k > 0) { const l = await Promise.all(Array.from({ length: Math.min(8, k) }, (_, i) => uno(k - i).then(b => b || uno(k - i)))); for (const b of l) { if (!b) return n * g.dur > 1800 ? { durata: n * g.dur, n, rotture: 0, pts, scarto: 0 } : null; const e = etichetta(b); if (e && pts === null) pts = e.pts; fs.appendFileSync(f, e ? e.dati : b); n++; } k -= l.length; }
  return { durata: n * g.dur, n, rotture: 0, pts, scarto: 0 };
}
async function traccia(url, f, fine) {
  const visti = new Set(); let durata = 0, n = 0, rotture = 0, testa = null, pts = null, attesi = 0, scarto = 0; fs.writeFileSync(f, '');
  while (Date.now() < fine) {
    const m = await prendi(url), l = m.t.split(/\r?\n/); let sn = +(/MEDIA-SEQUENCE:(\d+)/.exec(m.t) || [])[1] || 0, d = 0, rotto = false; const mappa = /EXT-X-MAP:URI="([^"]+)/.exec(m.t);
    for (const r of l) { if (/^#EXTINF:/.test(r)) d = parseFloat(r.slice(8)); else if (/^#EXT-X-DISCONTINUITY$/.test(r)) rotto = true; else if (r && r[0] !== '#') { if (!visti.has(sn)) { visti.add(sn); if (rotto && n) { fs.writeFileSync(f, ''); durata = 0; rotture++; testa = null; pts = null; scarto = 0; } if (mappa && !testa) { testa = await prendi(new URL(mappa[1], m.u).href, true); fs.appendFileSync(f, testa); } let z = await prendi(new URL(r, m.u).href, true); const e = etichetta(z); if (e) { z = e.dati; if (e.pts !== null) { if (pts === null) attesi = pts = e.pts; if (Math.abs(e.pts - attesi) > Math.abs(scarto)) scarto = e.pts - attesi; attesi += quadri(z) * 1024 / 48000; } } fs.appendFileSync(f, z); durata += d; n++; } rotto = false; sn++; } }
    if (/EXT-X-ENDLIST/.test(m.t)) break; await new Promise(r => setTimeout(r, 3000));
  }
  return { durata, n, rotture, pts, scarto };
}
async function esamina(nome, url) {
  const b = path.join(D, nome.replace(/\W/g, '')), dire = s => console.log('SINC ' + nome + ' | ' + s); let f = b + '-v.ts', fa = f, orol = null;
  if (/^https?:/.test(url)) {
    const m = await prendi(url), l = m.t.split(/\r?\n/), v = []; let u = m.u, ua = ''; l.forEach((r, i) => { if (/^#EXT-X-STREAM-INF/.test(r)) v.push([+(/RESOLUTION=\d+x(\d+)/.exec(r) || [])[1] || 0, +(/[:,]BANDWIDTH=(\d+)/.exec(r) || [])[1] || 0, l.slice(i + 1).find(y => y && y[0] !== '#'), (/AUDIO="([^"]+)/.exec(r) || [])[1]]); });
    if (v.length) { v.sort((x, y) => Math.abs(x[0] - (INDIETRO ? 400 : 540)) - Math.abs(y[0] - (INDIETRO ? 400 : 540)) || x[1] - y[1]); u = new URL(v[0][2], m.u).href; const g = l.filter(r => /^#EXT-X-MEDIA:.*TYPE=AUDIO/.test(r) && r.includes('GROUP-ID="' + v[0][3] + '"') && /URI="/.test(r)), a = g.find(r => /DEFAULT=YES/.test(r)) || g[0]; if (a) ua = new URL(/URI="([^"]+)/.exec(a)[1], m.u).href; }
    const fine = Date.now() + SEC * 1000; if (ua) fa = b + '-a.ts'; let r = await Promise.all([vecchia(u, f), ua ? vecchia(ua, fa) : null]); if (!r[0] || (ua && !r[1])) r = await Promise.all([traccia(u, f, fine), ua ? traccia(ua, fa, fine) : null]); orol = r[1] && r[1].pts; dire('registrati ' + r.map(x => x ? `${x.durata.toFixed(0)} s in ${x.n} pezzi, ${x.rotture} rotture${x.pts != null ? `, orologio ${x.pts.toFixed(3)} (salto massimo ${Math.round(x.scarto * 1000)} ms)` : ''}` : 'audio insieme al video').join(' | '));
  } else fs.copyFileSync(url, f);
  const sonda = async x => (JSON.parse(String((await corri('ffprobe', ['-v', 'error', '-of', 'json', '-show_entries', 'stream=codec_type,codec_name,start_time,duration,width,height,r_frame_rate,sample_rate', x])).o) || '{}').streams || []), v = (await sonda(f)).find(s => s.codec_type === 'video'), a = (await sonda(fa)).find(s => s.codec_type === 'audio'); if (a && orol != null) a.start_time = orol; if (!v || !a) return dire('manca ' + (v ? 'l\'audio' : 'il video'));
  dire(`${v.codec_name} ${v.width}x${v.height} ${v.r_frame_rate}, ${a.codec_name} ${a.sample_rate} | orologi: video ${(+v.start_time).toFixed(3)} audio ${(+a.start_time).toFixed(3)} (audio-video ${Math.round((a.start_time - v.start_time) * 1000)} ms) | durate ${(+v.duration).toFixed(1)} ${(+a.duration).toFixed(1)}`);
  const [fr, pk, pc] = await Promise.all([corri('ffmpeg', ['-loglevel', 'error', '-copyts', '-i', f, '-an', '-vf', "scale=160:90,select='gte(scene,0)',metadata=print:file=-", '-f', 'null', '-']), corri('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', fa]), corri('ffmpeg', ['-loglevel', 'error', '-i', fa, '-vn', '-ac', '1', '-ar', '8000', '-af', 'aresample=async=1:min_hard_comp=0.05', '-f', 's16le', '-'])]);
  const fot = []; let t = 0; String(fr.o).split('\n').forEach(r => { let m = /pts_time:([\d.]+)/.exec(r); if (m) t = +m[1]; else if ((m = /scene_score=([\d.]+)/.exec(r))) fot.push([t, +m[1]]); });
  let pkt = String(pk.o).split('\n').map(parseFloat).filter(x => !isNaN(x)); if (orol != null) pkt = [orol]; let buchi = 0, buco = 0; for (let i = 1; i < pkt.length; i++) { const d = pkt[i] - pkt[i - 1]; if (Math.abs(d) > 0.08) { buchi++; buco += d; } } let vb = 0; for (let i = 1; i < fot.length; i++) if (fot[i][0] - fot[i - 1][0] > 0.2) vb++;
  const pcm = new Int16Array(pc.o.buffer, pc.o.byteOffset, pc.o.length >> 1), n = Math.floor(pcm.length / 80), en = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 80; k++) { const x = pcm[i * 80 + k]; s += x * x; } en[i] = Math.max(-70, 10 * Math.log10(s / 80 / 1.07e9 + 1e-10)); }
  // uno scatto vero sta da solo: i movimenti veloci danno punteggi alti per molti fotogrammi di fila
  const scatti = fot.filter((x, i) => x[1] > 0.2 && [-3, -2, -1, 1, 2, 3].every(k => !fot[i + k] || fot[i + k][1] < x[1] * 0.6)).map(x => [x[0], 1]), a0 = pkt[0], m = misura(scatti, null, en, a0, 0), c = misura(scatti, null, en, a0 - 1.5, 0), g = [0, 1, 2].map(k => { const z = scatti.filter((_, i) => i % 3 === k); return misura(z, null, en, a0, 0).ms; });
  if (process.env.DATI) { console.log('DATI ' + nome + ' scatti ' + JSON.stringify(fot.filter(x => x[1] > 0.12).map(x => [+x[0].toFixed(2), +x[1].toFixed(2)]))); const g = Buffer.from(Uint8Array.from(en, x => Math.round((x + 70) * 3))).toString('base64'); for (let i = 0; i < g.length; i += 8000) console.log('DATI ' + nome + ' audio ' + a0.toFixed(3) + ' ' + g.slice(i, i + 8000)); }
  dire(`${scatti.length} cambi d'inquadratura, buchi audio ${buchi} (${buco.toFixed(2)} s), buchi video ${vb}`);
  const k = silenzi(scatti, en, a0), Q = 4, fine = fot.length ? fot[fot.length - 1][0] : 0, da = fot.length ? fot[0][0] : 0, parti = Array.from({ length: Q }, (_, i) => silenzi(scatti.filter(x => x[0] >= da + (fine - da) * i / Q && x[0] < da + (fine - da) * (i + 1) / Q), en, a0));
  dire(`SILENZI audio ${k.ms > 0 ? '+' : ''}${k.ms} ms | z ${k.z.toFixed(1)} (${k.c[0]} stacchi in un silenzio, attesi per caso ${k.c[1].toFixed(1)}; ${k.quanti} silenzi) | secondo ${k.ms2} ms z ${k.z2.toFixed(1)} | a zero z ${k.zero.toFixed(1)} | ${k.z > 5 && k.z > k.z2 * 1.6 ? 'SICURO' : 'incerto'} | per quarti ${parti.map(x => x.ms + ' (z ' + x.z.toFixed(1) + ')').join(', ')}`);
  dire(`SFASAMENTO audio ${m.ms > 0 ? '+' : ''}${m.ms} ms | forza ${m.z.toFixed(1)} (secondo ${m.z2.toFixed(1)}) ${m.z > 5 && m.z > m.z2 * 1.35 ? 'SICURO' : 'incerto'} | per terzi ${g.join(', ')} | controprova con 1500 in meno: ${c.ms}`);
}
(async () => { const l = process.argv.slice(3).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }); await Promise.all(l.map(([n, u]) => esamina(n, u).catch(e => console.log('SINC ' + n + ' | errore ' + e.message.slice(0, 200))))); })();

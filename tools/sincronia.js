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
async function esamina(nome, url) {
  const f = path.join(D, nome.replace(/\W/g, '') + '.ts'), dire = s => console.log('SINC ' + nome + ' | ' + s);
  if (/^https?:/.test(url)) { const r = await corri('ffmpeg', ['-loglevel', 'error', '-y', '-user_agent', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', '-live_start_index', '0', '-i', url, '-t', String(SEC), '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', '-copyts', f]); if (!fs.existsSync(f) || fs.statSync(f).size < 1e5) return dire('non registrato: ' + r.x.trim().split('\n').slice(-2).join(' / ').slice(0, 300)); }
  else fs.copyFileSync(url, f);
  const q = JSON.parse(String((await corri('ffprobe', ['-v', 'error', '-of', 'json', '-show_entries', 'stream=codec_type,codec_name,start_time,duration,width,height,r_frame_rate,sample_rate', f])).o) || '{}'), v = q.streams.find(s => s.codec_type === 'video'), a = q.streams.find(s => s.codec_type === 'audio');
  dire(`${v.codec_name} ${v.width}x${v.height} ${v.r_frame_rate}, ${a.codec_name} ${a.sample_rate} | orologi: video ${(+v.start_time).toFixed(3)} audio ${(+a.start_time).toFixed(3)} (audio-video ${Math.round((a.start_time - v.start_time) * 1000)} ms) | durate ${(+v.duration).toFixed(1)} ${(+a.duration).toFixed(1)}`);
  const [fr, pk, pc] = await Promise.all([corri('ffmpeg', ['-loglevel', 'error', '-copyts', '-i', f, '-an', '-vf', "scale=160:90,select='gte(scene,0)',metadata=print:file=-", '-f', 'null', '-']), corri('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', f]), corri('ffmpeg', ['-loglevel', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '8000', '-af', 'aresample=async=1:min_hard_comp=0.05', '-f', 's16le', '-'])]);
  const fot = []; let t = 0; String(fr.o).split('\n').forEach(r => { let m = /pts_time:([\d.]+)/.exec(r); if (m) t = +m[1]; else if ((m = /scene_score=([\d.]+)/.exec(r))) fot.push([t, +m[1]]); });
  const pkt = String(pk.o).split('\n').map(parseFloat).filter(x => !isNaN(x)); let buchi = 0, buco = 0; for (let i = 1; i < pkt.length; i++) { const d = pkt[i] - pkt[i - 1]; if (Math.abs(d) > 0.08) { buchi++; buco += d; } } let vb = 0; for (let i = 1; i < fot.length; i++) if (fot[i][0] - fot[i - 1][0] > 0.2) vb++;
  const pcm = new Int16Array(pc.o.buffer, pc.o.byteOffset, pc.o.length >> 1), n = Math.floor(pcm.length / 80), en = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 80; k++) { const x = pcm[i * 80 + k]; s += x * x; } en[i] = Math.max(-70, 10 * Math.log10(s / 80 / 1.07e9 + 1e-10)); }
  // uno scatto vero sta da solo: i movimenti veloci danno punteggi alti per molti fotogrammi di fila
  const scatti = fot.filter((x, i) => x[1] > 0.2 && [-3, -2, -1, 1, 2, 3].every(k => !fot[i + k] || fot[i + k][1] < x[1] * 0.6)).map(x => [x[0], 1]), a0 = pkt[0], m = misura(scatti, null, en, a0, 0), c = misura(scatti, null, en, a0 - 1.5, 0), g = [0, 1, 2].map(k => { const z = scatti.filter((_, i) => i % 3 === k); return misura(z, null, en, a0, 0).ms; });
  dire(`${scatti.length} cambi d'inquadratura, buchi audio ${buchi} (${buco.toFixed(2)} s), buchi video ${vb}`);
  dire(`SFASAMENTO audio ${m.ms > 0 ? '+' : ''}${m.ms} ms | forza ${m.z.toFixed(1)} (secondo ${m.z2.toFixed(1)}) ${m.z > 5 && m.z > m.z2 * 1.35 ? 'SICURO' : 'incerto'} | per terzi ${g.join(', ')} | controprova con 1500 in meno: ${c.ms}`);
}
(async () => { const l = process.argv.slice(3).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }); await Promise.all(l.map(([n, u]) => esamina(n, u).catch(e => console.log('SINC ' + n + ' | errore ' + e.message.slice(0, 200))))); })();

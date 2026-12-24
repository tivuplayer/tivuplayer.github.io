// Una diretta che, come quelle vere, pubblica solo gli ultimi sei pezzi ma conserva quelli gia' trasmessi.
// /passato/<istante in cui e' cominciata>/<come chiama i pezzi>/<lista o pezzo>.   Fa parte del banco di prova.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), D = path.join(__dirname, 'lavoro/passata') + '/'; let aac = null;
const due = n => String(n).padStart(2, '0'), data = s => { const d = new Date(Math.floor(s) * 1000); return `${d.getUTCFullYear()}${due(d.getUTCMonth() + 1)}${due(d.getUTCDate())}T${due(d.getUTCHours())}${due(d.getUTCMinutes())}${due(d.getUTCSeconds())}`; };
function quadri() { if (aac) return aac; const b = fs.readFileSync(D + 'a.adts'); aac = []; for (let i = 0; i + 7 <= b.length;) { const l = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; aac.push(b.subarray(i, i + l)); i += l; } return aac; }
const qa = i => Math.round(i * 187.5), id3 = pts => { const d = Buffer.concat([Buffer.from('com.apple.streaming.transportStreamTimestamp\0', 'latin1'), Buffer.alloc(8)]); d.writeBigUInt64BE(BigInt(Math.round(pts * 90000)), d.length - 8); const p = Buffer.concat([Buffer.from('PRIV'), Buffer.from([0, 0, 0, d.length, 0, 0]), d]), n = p.length; return Buffer.concat([Buffer.from([73, 68, 51, 4, 0, 0, n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127]), p]); };
const buchi = {};   // pezzi spariti dal server: /passato/<istante>/<come chiama i pezzi>/buca-<da>-<a>
exports.passato = (p, h, s) => {
  const m = /^\/passato\/(\d+)\/(\w+)\/(.+)$/.exec(p); if (!m) return false; const t0 = +m[1], st = m[2], f = m[3], pos = Date.now() / 1000 - t0, ora = Math.floor(pos / 4), S0 = 1000;
  const manda = (c, tipo, d) => { h['Content-Type'] = tipo; s.writeHead(c, h); s.end(d); }, no = () => manda(404, 'text/plain', 'no');
  const bu = /^buca-(\d+)-(\d+)$/.exec(f); if (bu) { buchi[t0 + st] = [+bu[1], +bu[2]]; return manda(200, 'text/plain', 'fatto'), true; } const buco = i => !!buchi[t0 + st] && i >= buchi[t0 + st][0] && i < buchi[t0 + st][1];
  // gli orari nei nomi non sono mai precisi: qualche pezzo vecchio risulta un secondo dopo
  const nome = (v, i) => { const a = v === 'a' ? 'aac' : v; return st === 'ora' ? `Live_${a === 'aac' ? 'aac' : (a === '0' ? '1080_5000k' : '408_900k')}_${data(t0 + i * 4 + 0.4 + (i < ora - 8 && i % 3 === 0 ? 1 : 0))}_${S0 + i}.${v === 'a' ? 'aac' : 'ts'}` : st === 'caso' ? `x${v}_${crypto.createHash('md5').update(v + i).digest('hex').replace(/\d/g, 'z')}.ts` : st === 'fmp4' ? `segment_${v === 'a' ? 9 : v}_${S0 + i}.m4s` : `p${v}_${S0 + i}.ts`; };
  if (st === 'dash') {
    if (f === 'x.mpd') return manda(200, 'application/dash+xml', fs.readFileSync(D + 'd/x.mpd', 'utf8').replace(/<MPD[\s\S]*?>/, `<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="dynamic" availabilityStartTime="${new Date(t0 * 1000).toISOString()}" publishTime="${new Date().toISOString()}" minimumUpdatePeriod="PT8S" timeShiftBufferDepth="PT18M" suggestedPresentationDelay="PT12S" minBufferTime="PT4S">`).replace(/<Period[^>]*>/, '<Period id="0" start="PT0S">')), true;
    const n = +(/-(\d+)\.m4s$/.exec(f) || [])[1] || 0; if (n > ora) return no(), true; return fs.readFile(D + 'd/' + path.basename(f), (e, d) => e ? no() : manda(200, 'video/mp4', d)), true;
  }
  if (st === 'vp9' || st === 'vp9m') { const w = st === 'vp9' ? 'w' : 'z';   // per i motori senza H.264: un'unica lista, senza scelta di qualita'
    if (f === 'master.m3u8') { const r = ['#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-TARGETDURATION:4', '#EXT-X-MEDIA-SEQUENCE:' + (S0 + ora - 6), '#EXT-X-MAP:URI="i' + w + '.mp4"']; for (let i = ora - 6; i < ora; i++) r.push('#EXTINF:4.00000,', `${w}_${S0 + i}.m4s`); return manda(200, 'application/vnd.apple.mpegurl', r.join('\n') + '\n'), true; }
    const n = +(/^[wz]_(\d+)/.exec(f) || [])[1] - S0; if (n >= ora) return no(), true; return fs.readFile(D + (f === 'i' + w + '.mp4' ? f : `${w}_${String(n).padStart(5, '0')}.m4s`), (e, d) => e ? no() : manda(200, 'video/mp4', d)), true;
  }
  if (st === 'storto' && f !== 'master.m3u8') {   // pezzi da 8 secondi, ma attorno alla pubblicita' (dal decimo al quattordicesimo minuto) da 4: il conto «numero per durata» sbaglia di minuti
    const P = []; for (let k = 0; k < 375;) { const n = k >= 150 && k < 210 ? 1 : 2; P.push([k, n]); k += n; } let u = 0; while (P[u + 1] && P[u + 1][0] + P[u + 1][1] <= ora) u++; const l = /^([01a])\.m3u8$/.exec(f);
    if (l) { const r = ['#EXTM3U', '#EXT-X-VERSION:6', '#EXT-X-TARGETDURATION:8', '#EXT-X-MEDIA-SEQUENCE:' + (S0 + u - 5)]; for (let i = u - 5; i <= u; i++) r.push(`#EXTINF:${(P[i][1] * 4).toFixed(5)},`, `q${l[1]}_${S0 + i}.ts`); return manda(200, 'application/vnd.apple.mpegurl', r.join('\n') + '\n'), true; }
    const g = /^q([01a])_(\d+)\.ts$/.exec(f), i = g ? +g[2] - S0 : -1; if (!(i >= 0 && i <= u)) return no(), true; const b = []; for (let k = 0; k < P[i][1]; k++) b.push(fs.readFileSync(D + `ts${g[1] === 'a' ? 2 : g[1]}_${String(P[i][0] + k).padStart(5, '0')}.ts`)); return manda(200, 'video/mp2t', Buffer.concat(b)), true;
  }
  if (f === 'master.m3u8') return manda(200, 'application/vnd.apple.mpegurl', `#EXTM3U\n#EXT-X-VERSION:6\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="Italiano",LANGUAGE="ita",DEFAULT=YES,AUTOSELECT=YES,URI="a.m3u8"\n#EXT-X-STREAM-INF:BANDWIDTH=900000,RESOLUTION=160x90,CODECS="avc1.42c00b,mp4a.40.2",AUDIO="aud"\n1.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=320x180,CODECS="avc1.42c00d,mp4a.40.2",AUDIO="aud"\n0.m3u8\n`), true;
  // «data»: l'orologio scritto per l'audio e' un po' avanti, come su Nove, Boing e le radio Mediaset. «isole»: del passato resta solo qualche pezzo
  const l = /^([01a])\.m3u8$/.exec(f);
  if (l) {
    const v = l[1], r = ['#EXTM3U', '#EXT-X-VERSION:6', '#EXT-X-TARGETDURATION:4', '#EXT-X-MEDIA-SEQUENCE:' + (S0 + ora - 6)]; if (st === 'fmp4') r.push(`#EXT-X-MAP:URI="init_${v}.mp4"`);
    for (let i = ora - 6; i < ora; i++) { if (st === 'pubb' && i === ora - 2) r.push('#EXT-X-DISCONTINUITY'); if (st === 'fmp4' || st === 'data') r.push('#EXT-X-PROGRAM-DATE-TIME:' + new Date((t0 + i * 4) * 1000 + (st === 'data' && v === 'a' ? 1152 : 0)).toISOString()); r.push(`#EXTINF:${v === 'a' ? ((qa(i + 1) - qa(i)) * 1024 / 48000).toFixed(5) : st === 'scala' && v === '1' ? '3.80000' : '4.00000'},`, st === 'pubb' && i >= ora - 2 ? 'spot-' + nome(v, i) : nome(v, i)); }
    return manda(200, 'application/vnd.apple.mpegurl', r.join('\n') + '\n'), true;
  }
  const g = /^init_([01a])\.mp4$/.exec(f); if (g) return fs.readFile(D + `i${g[1] === 'a' ? 2 : g[1]}.mp4`, (e, d) => e ? no() : manda(200, 'video/mp4', d)), true;
  const pulito = f.replace('spot-', ''), v = /aac/.test(f) || /^pa_|^xa_|^segment_9/.test(pulito) ? 'a' : /408|^p1_|^x1_|^segment_1_/.test(pulito) ? '1' : '0'; let i = +(/_(\d+)\.\w+$/.exec(f) || [])[1] - S0; if (st === 'caso') { i = -1; for (let q = ora - 8; q < ora; q++) if (nome(v, q) === f) i = q; }
  if (!(i >= 0 && i < ora) || nome(v, i) !== pulito) return no(), true;
  // «alta», «bassa»: del passato e' rimasta una qualita' sola, e solo per un quarto d'ora
  if ((st === 'alta' || st === 'bassa') && i < ora - 8 && (v === (st === 'alta' ? '1' : '0') || i < ora - 200)) return no(), true;
  if (st === 'isolati' && i < ora - 45 && i % 9) return no(), true;   // dei minuti passati resta solo un pezzo qua e la'
  if (buco(i) || st === 'corto' && i < (pos - 420) / 4 || st === 'niente' && i < ora - 8 || st === 'buco' && i >= 80 && i < 83 || st === 'isole' && i < ora - 8 && !(i > (pos - 1000) / 4 && i < (pos - 690) / 4)) return no(), true;
  if (st === 'ora' && v === 'a') { const q = quadri(); return manda(200, 'audio/aac', Buffer.concat([id3(1.4 + qa(i) * 1024 / 48000)].concat(q.slice(qa(i), qa(i + 1))))), true; }
  const n = String(i).padStart(5, '0'), k = v === 'a' ? 2 : v; return fs.readFile(D + (st === 'fmp4' ? `m${k}_${n}.m4s` : `ts${k}_${n}.ts`), (e, d) => e ? no() : manda(200, st === 'fmp4' ? 'video/mp4' : 'video/mp2t', d)), true;
};

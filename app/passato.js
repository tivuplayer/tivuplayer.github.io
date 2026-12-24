/* Tivù Player - il passato di un canale. Una diretta pubblica solo gli ultimi pezzi, ma spesso quelli gia' trasmessi restano
   sul server per ore. Qui si legge la lista, si capisce con che regola il canale chiama i suoi pezzi (un numero che sale, un
   orario) e la si allunga all'indietro: cosi' un programma si rivede dall'inizio anche se il canale e' stato appena messo.
   Se la regola non e' certa non si inventa niente. */
(function () {
  "use strict";
  const T = window.T, P = T.passato = {};
  // un orario scritto nel nome (20261224T143203, 2026/12/24/14/32/03) oppure un numero qualsiasi
  const PEZZI = /(20[2-4]\d)([-_\/]?)(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])([T_\-\/]?)([01]\d|2[0-3])([-_:\/]?)([0-5]\d)\7([0-5]\d)|\d+/g;
  const due = n => (n < 10 ? "0" : "") + n;
  const zeri = (n, l) => { let s = String(n); while (s.length < l) s = "0" + s; return s; };

  P.leggi = testo => {
    const x = { testa: [], segs: [], seq: 0, seqDetta: false, fine: false, no: false, td: 0 }; let via = null, tag = [];
    String(testo).split(/\r?\n/).forEach(r => {
      r = r.trim(); if (!r) return; let m;
      if (r[0] !== "#") { if (via === null) return; x.segs.push({ u: r, d: via, tag: tag }); via = null; tag = []; return; }
      if ((m = /^#EXTINF:\s*([\d.]+)/i.exec(r))) { via = +m[1]; tag.push(r); }
      else if ((m = /^#EXT-X-MEDIA-SEQUENCE:\s*(\d+)/i.exec(r))) { x.seq = +m[1]; x.seqDetta = true; }
      else if ((m = /^#EXT-X-TARGETDURATION:\s*(\d+)/i.exec(r))) { x.td = +m[1]; x.testa.push(r); }
      else if (/^#EXT-X-ENDLIST/i.test(r)) x.fine = true;
      else if (/^#EXT-X-(BYTERANGE|I-FRAMES-ONLY|SKIP|PLAYLIST-TYPE)/i.test(r) || (/^#EXT-X-KEY/i.test(r) && !/METHOD=NONE/i.test(r))) x.no = true;
      else if (/^#EXT-X-(PART|PRELOAD-HINT|RENDITION-REPORT|SERVER-CONTROL)/i.test(r)) return;
      else if (/^#EXT(M3U|-X-(VERSION|INDEPENDENT-SEGMENTS|DISCONTINUITY-SEQUENCE|START|ALLOW-CACHE))/i.test(r)) x.testa.push(r);
      else tag.push(r);
    });
    x.durata = x.segs.reduce((a, s) => a + s.d, 0); return x;
  };

  function spezza(u) {
    const q = u.indexOf("?"), nudo = q < 0 ? u : u.slice(0, q), n = []; let osso = "", i = 0, m; PEZZI.lastIndex = 0;
    while ((m = PEZZI.exec(nudo))) {
      osso += nudo.slice(i, m.index) + "\u0001"; i = m.index + m[0].length;
      if (m[1]) n.push({ ora: true, v: Date.UTC(+m[1], m[3] - 1, +m[4], +m[6], +m[8], +m[9]) / 1000, scrivi: (s1 => (s2 => (s3 => v => { const d = new Date(v * 1000); return d.getUTCFullYear() + s1 + due(d.getUTCMonth() + 1) + s1 + due(d.getUTCDate()) + s2 + due(d.getUTCHours()) + s3 + due(d.getUTCMinutes()) + s3 + due(d.getUTCSeconds()); })(m[7]))(m[5]))(m[2]) });
      else n.push({ ora: false, v: +m[0], t: m[0], scrivi: (l => v => zeri(v, l))(m[0][0] === "0" ? m[0].length : 0) });
    }
    return { osso: osso + nudo.slice(i), coda: q < 0 ? "" : u.slice(q), n: n };
  }
  // un orario arrotondato al secondo: si cerca la frazione che spiega tutti quelli visti, dato quanto dura un pezzo
  function frazione(v, d) { let a = 0, b = 1; for (let k = 0; k < v.length; k++) { const r = v[k] - v[0] - d[k]; a = Math.max(a, r); b = Math.min(b, r + 1); } return a < b ? { f: (a + b) / 2, largo: (b - a) / 2 } : null; }

  // la regola: dato un pezzo n posti prima del primo della lista, i nomi che puo' avere (il primo e' il piu' probabile)
  P.regola = x => {
    let s = x.segs; if (x.fine || x.no || !x.seqDetta || s.length < 3) return null; let z = s.map(a => spezza(a.u)); const p = z[0];
    // conta solo il primo tratto continuo: piu' avanti qualche canale infila la pubblicita', con nomi suoi
    let q = 1; while (q < z.length && z[q].osso === p.osso && z[q].coda === p.coda && !s[q].tag.some(r => /^#EXT-X-DISCONTINUITY/i.test(r))) q++;
    if (q < 3) return null; s = s.slice(0, q); z = z.slice(0, q);
    const cum = [0]; for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + s[i - 1].d);
    const dur = cum[s.length - 1] / (s.length - 1), pari = s.slice(0, -1).every(a => Math.abs(a.d - dur) < Math.max(0.06, dur * 0.02)), voci = []; let cresce = false; if (!(dur > 0.5)) return null;
    for (let j = 0; j < p.n.length; j++) {
      const v = z.map(a => a.n[j].v), c = p.n[j]; if (z.some(a => a.n[j].ora !== c.ora) || (!c.ora && v[0] > 9e15)) { if (z.every(a => a.n[j].t === c.t)) { voci.push(null); continue; } return null; }
      if (v.every(a => a === v[0])) { voci.push(null); continue; }
      const passo = v[1] - v[0]; if (passo > 0 && v.every((a, k) => a === v[0] + passo * k) && (!c.ora || (pari && Math.abs(dur - passo) < 0.02))) { voci.push({ c: c, v: v[0], passo: passo, ora: c.ora }); cresce = true; continue; }
      if (!pari) return null; const f = frazione(v, v.map((_, k) => k * dur)); if (!f) return null; voci.push({ c: c, v: v[0], f: f }); cresce = true;
    }
    if (!cresce) return null;
    const scrivi = (n, altro) => {
      let i = 0; let male = false;
      const t = p.osso.replace(/\u0001/g, () => { const a = voci[i], c = p.n[i++]; if (!a) return c.ora ? c.scrivi(c.v) : c.t; const v = a.f ? Math.floor(a.v + a.f.f - n * dur) + altro : a.v - a.passo * n + (a.ora ? altro : 0); if (v < 0) male = true; return c.scrivi(v); });
      return male ? "" : t + p.coda;
    };
    const incerta = voci.some(a => a && (a.f || a.ora));   // un orario puo' sbagliare di un secondo: si tengono pronti i nomi accanto
    return { dur: dur, incerta: incerta, nomi: n => { const l = [scrivi(n, 0)]; if (incerta) l.push(scrivi(n, -1), scrivi(n, 1)); return l.filter(Boolean); } };
  };

  // ---------- l'orologio dentro i pezzi ----------
  // I pezzi non durano tutti uguale (attorno alla pubblicita' ce ne sono di corti): su un'ora si sbaglierebbe di minuti.
  // Ma ognuno porta scritto il suo orologio: PTS nei TS, tfdt negli mp4, un'etichetta ID3 nell'audio. Bastano i primi byte.
  const GIRO = 8589934592 / 90000, u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0, u64 = (b, i) => u32(b, i) * 4294967296 + u32(b, i + 4);
  const cerca = (b, t, da) => { const w = [0, 1, 2, 3].map(k => t.charCodeAt(k)); for (let i = da || 0; i + 4 <= b.length; i++) if (b[i] === w[0] && b[i + 1] === w[1] && b[i + 2] === w[2] && b[i + 3] === w[3]) return i; return -1; };
  P.scale = b => { const r = {}; let i = -1; while ((i = cerca(b, "tkhd", i + 1)) >= 0) { const id = u32(b, i + (b[i + 4] ? 24 : 16)), m = cerca(b, "mdhd", i); if (m < 0 || m + 28 > b.length) break; r[id] = u32(b, m + (b[m + 4] ? 24 : 16)); } return r; };
  P.orologio = (b, scale) => {   // in secondi, oppure null
    if (b[0] === 0x47 && b[188] === 0x47) {
      for (let i = 0; i + 188 <= b.length && b[i] === 0x47; i += 188) {
        if (!(b[i + 1] & 0x40) || !(b[i + 3] & 0x10)) continue; const p = i + 4 + (b[i + 3] & 0x20 ? 1 + b[i + 4] : 0); if (p + 14 > i + 188 || b[p] || b[p + 1] || b[p + 2] !== 1 || b[p + 3] < 0xc0 || b[p + 3] > 0xef || !(b[p + 7] & 0x80)) continue;
        return ((b[p + 9] & 14) * 536870912 + b[p + 10] * 4194304 + (b[p + 11] & 254) * 16384 + b[p + 12] * 128 + (b[p + 13] >> 1)) / 90000;
      } return null;
    }
    if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) { let i = cerca(b, "PRIV"); for (; i >= 0 && i < 400; i++) if (b[i] === 0 && b[i - 1] === 0x70 && b[i - 2] === 0x6d && b[i - 3] === 0x61) return u64(b, i + 1) / 90000; return null; }   // «…Timestamp»
    const h = cerca(b, "tfhd"), t = h < 0 ? -1 : cerca(b, "tfdt", h); if (t < 0 || t + 16 > b.length || !scale) return null; const s = scale[u32(b, h + 8)]; return s ? (b[t + 4] ? u64(b, t + 8) : u32(b, t + 8)) / s : null;
  };
  P.prima = (a, b) => { let d = a - b; if (d < -GIRO / 2) d += GIRO; return d; };   // secondi da b ad a; l'orologio dei TS ricomincia ogni 26 ore
  // da qualche pezzo misurato [numero, secondi prima del pezzo «base»] a tutti gli altri; fuori dalle misure vale la durata media
  P.tempi = (base, dur, punti) => {
    const p = punti.concat([[base, 0]]).sort((a, b) => a[0] - b[0]);
    const quando = n => { if (n >= base) return (base - n) * dur; if (n <= p[0][0]) return p[0][1] + (p[0][0] - n) * dur; let i = 0; while (p[i + 1][0] < n) i++; return p[i][1] + (p[i + 1][1] - p[i][1]) * (n - p[i][0]) / (p[i + 1][0] - p[i][0]); };
    const quale = s => { if (s <= 0) return base - s / dur; if (s >= p[0][1]) return p[0][0] - (s - p[0][1]) / dur; let i = 0; while (p[i + 1][1] > s) i++; return p[i + 1][0] - (p[i + 1][0] - p[i][0]) * (s - p[i + 1][1]) / (p[i][1] - p[i + 1][1]); };
    return { base: base, dur: dur, vero: punti.length > 0, quando: quando, quale: quale, dura: n => Math.max(0.1, quando(n) - quando(n + 1)) };
  };

  function vecchio(m, q) { const n = m.r.nomi(m.base - q); if (n.length > 1) m.altri[n[0]] = n.slice(1); m.prima.push("#EXTINF:" + (m.tempi && q < m.base ? m.tempi.dura(q) : m.r.dur).toFixed(5) + ",\n" + (n[0] || "mancante.ts")); }
  // la lista con davanti i pezzi da «da» (numero di sequenza) in poi. «m» e' la memoria di quella lista: regola e pezzi gia' visti
  P.allunga = (testo, m, da) => {
    const x = P.leggi(testo); if (x.fine || x.no || !x.segs.length) return testo;
    if (!m.r) { m.r = P.regola(x); m.base = x.seq; m.da = da(x, m.r); m.prima = []; m.altri = {}; m.mappa = m.mappaOra = (x.segs[0].tag.filter(r => /^#EXT-X-MAP/i.test(r))[0]) || ""; if (!m.r) return testo;
      for (let q = m.da; q < m.base; q++) vecchio(m, q); m.visto = m.base - 1;
      const g = /^#EXT-X-PROGRAM-DATE-TIME:(.+)$/im.exec(x.segs[0].tag.join("\n")), t = g ? Date.parse(g[1]) : NaN; m.data = t ? "#EXT-X-PROGRAM-DATE-TIME:" + new Date(t - (m.tempi ? m.tempi.quando(m.da) - m.tempi.quando(m.base) : (m.base - m.da) * m.r.dur) * 1000).toISOString() : ""; }
    // quelli usciti dalla lista mentre si guardava si tengono com'erano, senza indovinarli
    x.segs.forEach((s, i) => { const q = x.seq + i; if (q <= m.visto) return; while (m.visto + 1 < q) vecchio(m, ++m.visto); m.visto = q;
      const mappa = s.tag.filter(r => /^#EXT-X-MAP/i.test(r))[0], t = s.tag.filter(r => !/^#EXT-X-MAP/i.test(r)); if (mappa && mappa !== m.mappaOra) t.unshift(m.mappaOra = mappa); m.prima.push(t.join("\n") + "\n" + s.u); });
    if (x.seq < m.da) return testo; const td = Math.max(x.td, Math.ceil(m.r.dur * (m.tempi && m.tempi.vero ? 1.5 : 1))), testa = x.testa.filter(r => !/^#EXT-X-(TARGETDURATION|START)/i.test(r));
    return testa.concat(["#EXT-X-TARGETDURATION:" + td, "#EXT-X-MEDIA-SEQUENCE:" + m.da], m.mappa ? [m.mappa] : [], m.data ? [m.data] : [], m.prima.slice(0, x.seq + x.segs.length - m.da)).join("\n") + "\n";
  };
})();

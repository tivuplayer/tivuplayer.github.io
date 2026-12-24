/* Tivù Player - legge le guide XMLTV delle liste personali in un lavoratore a parte, un pezzo alla volta:
   una guida da 100 MB non blocca il video ne' riempie la memoria. Una guida che non si apre non ferma le altre. */
"use strict";
const chiave = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const ent = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (t, e) => e[0] === "#" ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || t).replace(/\s+/g, " ").trim();
const attr = (b, a) => { const m = new RegExp("\\b" + a + "\\s*=\\s*[\"']([^\"']*)").exec(b.slice(0, b.indexOf(">") + 1)); return m ? ent(m[1]) : ""; };
const tag = (b, t) => { const m = new RegExp("<" + t + "\\b[^>]*>([\\s\\S]*?)</" + t + ">").exec(b); return m ? ent(m[1]) : ""; };
function minuti(s) { const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(?:\d\d)?\s*(?:([+-])(\d\d):?(\d\d))?/.exec(s || ""); if (!m) return NaN; let t = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 60000; if (m[6]) t -= (m[6] === "+" ? 1 : -1) * (m[7] * 60 + +m[8]); return t; }
const GEN = [["c", /cartoni|kids|bambini|ragazzi|animazion|anime/i], ["p", /\bsports?\b|calcio/i], ["n", /notizi|news|informazion|attualit/i], ["f", /\bfilm|cinema|movie/i], ["s", /serie|telefilm|series|soap|fiction/i], ["d", /document|cultura|storia/i], ["m", /music/i], ["i", /intratten|show|reality|variet/i]];
const da = Date.now() / 60000 - 240, a = da + 240 + 60 * 60, c = {}, nomi = {}; let n = 0;
function blocco(t, b) {
  if (t === "channel") { const id = attr(b, "id").toLowerCase(); b.replace(/<display-name\b[^>]*>([\s\S]*?)<\/display-name>/g, (_, x) => { const k = chiave(ent(x).replace(/^(it|ita)\s*[-:|]\s*/i, "").replace(/\b(f?hd|uhd|4k)\b/gi, "")); if (k && !nomi[k]) nomi[k] = id; return ""; }); return; }
  const s = minuti(attr(b, "start")); let e = minuti(attr(b, "stop")); if (!(e > s)) e = s + 60; if (!(e > da && s < a) || n > 60000) return; const id = attr(b, "channel").toLowerCase(), cat = (b.match(/<category\b[^>]*>[\s\S]*?<\/category>/g) || []).join(" "); let g = ""; for (const x of GEN) if (x[1].test(cat)) { g = x[0]; break; }
  (c[id] || (c[id] = [])).push([s, e - s, tag(b, "title") || "Senza titolo", g, tag(b, "sub-title").slice(0, 90), tag(b, "desc").slice(0, 300)]); n++;
}
function leggi(url) {
  return fetch(url).then(r => {
    if (!r.ok) throw new Error(String(r.status)); let buf = ""; const dec = new TextDecoder();
    const mangia = fine => { let p = 0; for (;;) { const x = buf.indexOf("<programme", p), y = buf.indexOf("<channel", p); if (x < 0 && y < 0) { p = Math.max(p, buf.length - 16); break; } const s = y < 0 || (x >= 0 && x < y) ? x : y, t = s === x ? "programme" : "channel", f = buf.indexOf("</" + t + ">", s); if (f < 0) { p = s; break; } blocco(t, buf.slice(s, f + t.length + 3)); p = f + t.length + 3; } buf = fine ? "" : buf.slice(p); };
    const scorri = l => l.read().then(x => { if (x.done) { buf += dec.decode(); mangia(true); return; } buf += dec.decode(x.value, { stream: true }); mangia(); return scorri(l); });
    if (!r.body) return r.text().then(t => { buf = t; mangia(true); });
    // compressa o no? Si guardano i primi due byte, non il nome del file
    const l = r.body.getReader(); return l.read().then(x => {
      const p = x.value || new Uint8Array(0), gz = p[0] === 0x1f && p[1] === 0x8b; let primo = p;
      const s = new ReadableStream({ pull(k) { if (primo) { k.enqueue(primo); primo = null; return; } return l.read().then(y => { if (y.done) k.close(); else k.enqueue(y.value); }); } });
      if (gz && typeof DecompressionStream === "undefined") throw new Error("compressa"); return scorri((gz ? s.pipeThrough(new DecompressionStream("gzip")) : s).getReader());
    });
  });
}
self.onmessage = e => {
  const errori = []; let f = Promise.resolve(); e.data.url.forEach(u => { f = f.then(() => leggi(u)).catch(x => { errori.push(u + " " + x.message); }); });
  f.then(() => { for (const k in c) { c[k].sort((x, y) => x[0] - y[0]); c[k] = c[k].filter((x, i, l) => !i || x[0] !== l[i - 1][0]); for (let i = 0; i < c[k].length - 1; i++) c[k][i][1] = Math.min(c[k][i][1], c[k][i + 1][0] - c[k][i][0]); } for (const k in nomi) if (!c[nomi[k]]) delete nomi[k]; self.postMessage({ v: 1, t: Date.now() / 1000, nomi: nomi, c: c, errori: errori }); });
};

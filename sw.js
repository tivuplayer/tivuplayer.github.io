// Tivù Player: tiene in memoria l'app, cosi' si accende subito anche con la rete lenta. I canali non passano di qui.
// La copia salvata parte per prima; intanto si scarica la versione nuova, che vale dalla volta dopo: come un televisore,
// che non chiede mai di aggiornare una pagina. Sui televisori ci pensa app/avvio.js, che la fa valere appena puo'.
const C = "tivu-v30", LOGHI = "tivu-loghi";
const APP = ["./", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./lista.m3u", "./altri.m3u", "./fonti.json", "./lib/hls-1.7.3.min.js", "./app/stile.css", "./app/base.js", "./app/canali.js", "./app/dati.js", "./app/passato.js", "./app/lettore.js", "./app/schermo.js", "./app/barra.js", "./app/pannelli.js", "./app/sintonia.js", "./app/avvio.js", "./app/xmltv.js", "./app/trasmetti.js"];
const RAMO = "https://raw.githubusercontent.com/tivuplayer/tivuplayer.github.io/epg/";
self.addEventListener("message", e => { if (e.data && e.data.t === "skipWaiting") self.skipWaiting(); if (e.data && e.data.t === "aggiorna") e.waitUntil(aggiorna(15000)); });
// GitHub dichiara i file validi 10 minuti: senza togliere quel permesso il browser riuserebbe pezzi vecchi senza passare di qui
const pulita = r => r.arrayBuffer().then(b => new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || "", "Cache-Control": "no-cache" } }));
// tutti o nessuno: mai una pagina nuova con un pezzo vecchio
const scarica = modo => Promise.all(APP.map(u => fetch(new Request(u, { cache: modo })).then(r => { if (!r.ok) throw new Error(u); return pulita(r); }).then(r => [u, r]))).then(l => caches.open(C).then(c => Promise.all(l.map(x => c.put(x[0], x[1])))));
self.addEventListener("install", e => { e.waitUntil(scarica("reload").then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== LOGHI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
let controllo = 0;
function aggiorna(ogni) { if (Date.now() - controllo < (ogni || 60000)) return Promise.resolve(); controllo = Date.now(); return scarica("no-cache").catch(() => {}); }
// si aspetta che la pagina abbia preso tutti i suoi pezzi e che il canale sia partito
const piuTardi = () => new Promise(r => setTimeout(r, 8000)).then(aggiorna);
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return; const u = new URL(r.url);
  if (r.url.startsWith(RAMO + "tessere/") || r.url.startsWith(RAMO + "logos/")) {   // i loghi cambiano di rado
    e.respondWith(caches.open(LOGHI).then(c => c.match(r.url).then(x => x || fetch(r.url).then(y => { if (y.ok) c.put(r.url, y.clone()); return y; })))); return;
  }
  if (u.origin !== location.origin) return;
  const dir = new URL("./", location.href).pathname, nome = "./" + u.pathname.slice(dir.length);
  if (nome === "./index.html" || nome === "./") { e.respondWith(caches.open(C).then(c => c.match("./")).then(x => x || fetch(r))); e.waitUntil(piuTardi()); return; }
  if (nome === "./lista.m3u" || nome === "./altri.m3u" || nome === "./fonti.json") { e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(C).then(c => c.put(nome, y)); } return x; }).catch(() => caches.match(nome).then(x => x || Response.error()))); return; }
  if (APP.indexOf(nome) >= 0 && !u.search) { e.respondWith(caches.open(C).then(c => c.match(nome)).then(x => x || fetch(r))); return; }
  if (/^\.\/lib\//.test(nome)) e.respondWith(caches.open(C).then(c => c.match(nome).then(x => x || fetch(r).then(y => { if (y.ok) c.put(nome, y.clone()); return y; }))));
});

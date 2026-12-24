// Tivù Player: tiene in memoria l'app, cosi' si accende subito anche con la rete lenta. I canali non passano di qui.
// La copia salvata parte per prima; intanto si scarica la versione nuova, che vale dalla volta dopo: come un televisore,
// che non chiede mai di aggiornare una pagina.
const C = "tivu-v30", LOGHI = "tivu-loghi";
const APP = ["./", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./lista.m3u", "./fonti.json", "./lib/hls-1.7.3.min.js", "./app/stile.css", "./app/base.js", "./app/canali.js", "./app/dati.js", "./app/lettore.js", "./app/schermo.js", "./app/pannelli.js", "./app/avvio.js", "./app/xmltv.js", "./app/trasmetti.js"];
const RAMO = "https://raw.githubusercontent.com/tivuplayer/tivuplayer.github.io/epg/";
self.addEventListener("message", e => { if (e.data && e.data.t === "skipWaiting") self.skipWaiting(); });
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(APP.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== LOGHI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// i file dell'app si aggiornano tutti insieme: mai una pagina nuova con un pezzo vecchio
let controllo = 0;
function aggiorna() {
  if (Date.now() - controllo < 60000) return Promise.resolve(); controllo = Date.now();
  return caches.open(C).then(c => Promise.all(APP.map(u => fetch(new Request(u, { cache: "no-cache" })).then(r => { if (!r.ok) throw new Error(u); return [u, r]; }))).then(l => Promise.all(l.map(x => c.put(x[0], x[1]))))).catch(() => {});
}
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return; const u = new URL(r.url);
  if (r.url.startsWith(RAMO + "tessere/") || r.url.startsWith(RAMO + "logos/")) {   // i loghi cambiano di rado
    e.respondWith(caches.open(LOGHI).then(c => c.match(r.url).then(x => x || fetch(r.url).then(y => { if (y.ok) c.put(r.url, y.clone()); return y; })))); return;
  }
  if (u.origin !== location.origin) return;
  const dir = new URL("./", location.href).pathname, nome = "./" + u.pathname.slice(dir.length);
  if (nome === "./index.html" || nome === "./") { e.respondWith(caches.open(C).then(c => c.match("./")).then(x => x || fetch(r))); e.waitUntil(aggiorna()); return; }
  if (nome === "./lista.m3u" || nome === "./fonti.json") { e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(C).then(c => c.put(nome, y)); } return x; }).catch(() => caches.match(nome).then(x => x || Response.error()))); return; }
  if (APP.indexOf(nome) >= 0 && !u.search) { e.respondWith(caches.open(C).then(c => c.match(nome)).then(x => x || fetch(r))); return; }
  if (/^\.\/lib\//.test(nome)) e.respondWith(caches.open(C).then(c => c.match(nome).then(x => x || fetch(r).then(y => { if (y.ok) c.put(nome, y.clone()); return y; }))));
});

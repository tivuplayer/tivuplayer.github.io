// Copia l'app in una cartella, pronta per diventare un pacchetto per televisori: node tools/pacchetto.js lg|samsung|android cartella
// Dentro, al posto dei copioni di index.html, c'e' tv/accendi.js: parte dalla copia locale e si aggiorna da sola dal sito.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), [, , per, dove] = process.argv, L = f => fs.readFileSync(path.join(R, f), 'utf8');
const V = /versione: "([\d.]+)"/.exec(L('app/base.js'))[1]; fs.rmSync(dove, { recursive: true, force: true }); fs.mkdirSync(path.join(dove, 'lib'), { recursive: true });
const copia = (da, a) => fs.cpSync(path.join(R, da), path.join(dove, a || path.basename(da)), { recursive: true });
['app', 'lista.m3u', 'altri.m3u', 'fonti.json', 'icon.svg', 'icon-192.png', 'manifest.webmanifest'].forEach(f => copia(f)); fs.readdirSync(path.join(R, 'lib')).filter(f => /\.js$/.test(f)).forEach(f => copia('lib/' + f, 'lib/' + f));
const FILE = []; let h = L('index.html').replace(/<script defer src="([^"]+)"><\/script>\n/g, (_, f) => { FILE.push(f); return ''; }); if (FILE.length < 5) throw new Error('index.html: non trovo i copioni');
fs.writeFileSync(path.join(dove, 'index.html'), h.replace('</body>', '<script src="accendi.js"></script>\n</body>')); fs.writeFileSync(path.join(dove, 'accendi.js'), L('tv/accendi.js').replace('@VERSIONE@', V).replace('["@FILE@"]', JSON.stringify(FILE)));
if (per === 'lg') { ['icona-80.png', 'icona-130.png', 'avvio-1920x1080.png'].forEach(f => copia('tv/' + f)); fs.writeFileSync(path.join(dove, 'appinfo.json'), JSON.stringify(Object.assign(JSON.parse(L('tv/lg/appinfo.json')), { version: V }), null, 2)); }
else if (per === 'samsung') { copia('tv/icona-512x423.png'); fs.writeFileSync(path.join(dove, 'config.xml'), L('tv/samsung/config.xml').replace(/( id="[^"]*" version=")[^"]*/, '$1' + V)); }
console.log(per, V, FILE.length + ' copioni');

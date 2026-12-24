const { chromium } = require('playwright'), fs = require('fs'); const B = exports.B = 'http://localhost:8100/', SP = require('path').join(__dirname, 'lavoro') + '/', RAMO = 'https://raw.githubusercontent.com/tivuplayer/tivuplayer.github.io/epg/';
exports.TV = { viewport: { width: 1920, height: 1080 }, userAgent: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 8.0) AppleWebKit/537.36 (KHTML, like Gecko) 108.0.5359.1/8.0 TV Safari/537.36' };
exports.PC = { viewport: { width: 1440, height: 900 } };
exports.TEL = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' };
exports.dormi = ms => new Promise(r => setTimeout(r, ms));
exports.avvia = async (ctx, o = {}) => {
  const b = await chromium.launch({ args: ['--autoplay-policy=' + (o.autoplay === false ? 'document-user-activation-required' : 'no-user-gesture-required')].concat(o.args || []) });
  const c = await b.newContext({ locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', ...ctx }); const errs = [], fuori = [];
  await c.route(u => !/(^|\.)localhost$|^127\./.test(u.hostname) && u.protocol !== 'file:', r => { const u = r.request().url(); if (u.startsWith(RAMO) && !o.senzaGuida) { const f = SP + 'epg/' + u.slice(RAMO.length); if (fs.existsSync(f)) return r.fulfill({ path: f, headers: { 'Access-Control-Allow-Origin': '*' } }).catch(() => {}); } fuori.push(u); return r.abort(); });
  if (o.lista) await c.route('**/lista.m3u', r => r.fulfill({ body: o.lista, contentType: 'text/plain' }));
  if (o.mem && o.mem['v3.chiesto'] && !o.sintonia) o.mem = Object.assign({ 'v3.sintoniaChiesta': true, 'v3.sintonia': Date.now() }, o.mem);   // la sintonia ha le sue prove
  if (o.mem) await c.addInitScript(m => { try { if (!localStorage.getItem('tivu.__prova')) { localStorage.setItem('tivu.__prova', '1'); for (const k in m) localStorage.setItem('tivu.' + k, JSON.stringify(m[k])); } } catch (e) {} }, o.mem);
  if (process.env.AVANTI) await c.addInitScript(ms => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ms); } static now() { return D.now() + ms; } }; }, process.env.AVANTI * 3600000);   // AVANTI=5: come se fossero 5 ore piu' tardi. Le prove devono passare a qualunque ora
  if (o.init) await c.addInitScript(o.init);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  p.foto = n => p.screenshot({ path: SP + 'foto/' + n + '.png' }); p.vista = () => p.evaluate(() => ({ canale: T.schermo.canale && T.schermo.canale.num + ' ' + T.schermo.canale.nome, stato: T.lettore.stato, partito: T.lettore.partito, ms: T.lettore.msApertura, diario: T.lettore.diario, pila: T.schermo.pila.map(x => x.el && x.el.id), t: T.lettore.video && +T.lettore.video.currentTime.toFixed(1) }));
  return { b, c, p, errs, fuori };
};

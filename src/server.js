// شغّلها: node mystery-local.js
const http = require('http'), os = require('os'), { WebSocketServer } = require('ws');
const PAGE = require('../dist/index.html');
const port = +process.env.PORT || 8080;
const ips = Object.entries(os.networkInterfaces()).flatMap(([n, a]) => a.filter(x => x.family === 'IPv4' && !x.internal).map(x => ({ n, ip: x.address })))
  .sort((a, b) => score(b) - score(a));
function score(x) { return (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.ip) ? 2 : 0) + (/wi-?fi|wlan|^en\d|wlp/i.test(x.n) ? 1 : 0) - (/vethernet|docker|vmware|virtualbox|utun|tailscale/i.test(x.n) ? 4 : 0); }
const base = `http://${ips[0] ? ips[0].ip : 'localhost'}:${port}/`;
const srv = http.createServer((q, s) => {
  if (q.url.split('?')[0] !== '/') { s.statusCode = 404; return s.end(); }
  const local = /^(localhost|127\.)/.test(q.headers.host || '');
  s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('cache-control', 'no-store');
  s.end(PAGE.replace('<head>', () => `<head><script>window.MM_LOCAL=1;${local ? `window.MM_BASE=${JSON.stringify(base)}` : ''}</script>`));
});
const rooms = new Map(); let n = 0;
const tx = (w, o) => w && w.readyState === 1 && w.send(JSON.stringify(o));
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 65536 });
wss.on('error', () => {});
wss.on('connection', w => {
  w.alive = true; w.on('pong', () => w.alive = true); w.on('error', () => {});
  w.on('message', d => {
    let o; try { o = JSON.parse(d); } catch { return; } if (!o) return;
    if (o.k === 'host' && !w.room && typeof o.id === 'string') { if (rooms.has(o.id)) return tx(w, { k: 'busy' }); w.room = { id: o.id, host: w, m: new Map() }; rooms.set(o.id, w.room); return tx(w, { k: 'ok' }); }
    if (o.k === 'join' && !w.room) { const r = rooms.get(o.id); if (!r) return tx(w, { k: 'none' }); w.room = r; w.cid = ++n; r.m.set(w.cid, w); tx(r.host, { k: 'c', c: w.cid }); return tx(w, { k: 'ok' }); }
    if (!w.room) return;
    if (w.room.host === w) { const t = w.room.m.get(o.c); if (o.k === 'd') tx(t, { k: 'd', m: o.m }); if (o.k === 'x' && t) t.close(); }
    else if (o.k === 'd') tx(w.room.host, { k: 'd', c: w.cid, m: o.m });
  });
  w.on('close', () => { const r = w.room; if (!r) return; if (r.host === w) { rooms.delete(r.id); r.m.forEach(x => x.close()); } else { r.m.delete(w.cid); tx(r.host, { k: 'x', c: w.cid }); } });
});
setInterval(() => wss.clients.forEach(w => { if (!w.alive) return w.terminate(); w.alive = false; w.ping(); }), 5000);
srv.on('error', e => { console.log(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Close the other copy, or run with PORT=8081` : e.message); process.exit(1); });
srv.listen(port, () => {
  console.log('\n  The game is running. Host, open this on your phone (same Wi-Fi):\n\n     ' + base + '\n');
  if (ips.length > 1) console.log('  If it does not open, try: ' + ips.slice(1).map(x => `http://${x.ip}:${port}/`).join('  ') + '\n');
  console.log('  Keep this window open. Ctrl+C to stop.\n');
});

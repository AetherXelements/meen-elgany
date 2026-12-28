// نسخة الواي فاي: نفس واجهة PeerJS بس عن طريق السيرفر المحلي
if (window.MM_LOCAL) {
  class Em { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); } emit(e, x) { (this.h[e] || []).forEach(f => f(x)); } }
  class Conn extends Em { constructor(tx, shut) { super(); this.tx = tx; this.shut = shut; this.open = true; } send(m) { this.tx(m); } close() { if (this.open) { this.open = false; this.shut(); this.emit('close'); } } }
  const url = () => (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  window.Peer = class extends Em {
    constructor(id) {
      super(); this.destroyed = false; this.disconnected = false;
      if (typeof id !== 'string') { setTimeout(() => this.destroyed || this.emit('open')); return; }
      const cs = new Map(), ws = this.ws = new WebSocket(url()), tx = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
      ws.onopen = () => tx({ k: 'host', id });
      ws.onmessage = e => {
        const o = JSON.parse(e.data);
        if (o.k === 'ok') this.emit('open');
        if (o.k === 'busy') this.emit('error', { type: 'unavailable-id' });
        if (o.k === 'c') { const c = new Conn(m => tx({ k: 'd', c: o.c, m }), () => tx({ k: 'x', c: o.c })); c.seen = Date.now(); cs.set(o.c, c); this.emit('connection', c); }
        if (o.k === 'd' && cs.has(o.c)) cs.get(o.c).emit('data', o.m);
        if (o.k === 'x' && cs.has(o.c)) { const c = cs.get(o.c); cs.delete(o.c); c.open = false; c.emit('close'); }
      };
      ws.onclose = () => { cs.forEach(c => { c.open = false; c.emit('close'); }); if (!this.destroyed) this.emit('error', { type: 'network' }); };
    }
    connect(id) {
      const ws = this.ws = new WebSocket(url()), c = new Conn(m => ws.readyState === 1 && ws.send(JSON.stringify({ k: 'd', m })), () => ws.close());
      c.open = false;
      ws.onopen = () => ws.send(JSON.stringify({ k: 'join', id }));
      ws.onmessage = e => { const o = JSON.parse(e.data); if (o.k === 'ok') { c.open = true; c.emit('open'); } if (o.k === 'd') c.emit('data', o.m); if (o.k === 'none') this.emit('error', { type: 'peer-unavailable' }); };
      ws.onclose = () => { c.open = false; c.emit('close'); };
      return c;
    }
    reconnect() {}
    destroy() { this.destroyed = true; if (this.ws) this.ws.close(); }
  };
}

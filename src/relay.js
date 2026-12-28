// توصيل عن طريق سيرفرات وسيطة مجانية (MQTT)، عشان اللعبة تشتغل على داتا الموبايل.
// كل الرسايل متشفرة: مفتاح لكل لاعب لوحده (ECDH)، فالسيرفر أو لاعب تاني مايقدرش يقرا الكارت.
const BROKERS = window.MM_BROKERS || (window.MM_LOCAL || window.MM_SOLO ? [] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']);
class Bus { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); } emit(e, x) { (this.h[e] || []).forEach(f => f(x)); } }
const utf = new TextEncoder(), unutf = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

class Mq extends Bus {
  constructor(url, topic) {
    super(); this.ready = false; this.dead = false; this.buf = new Uint8Array(0); this.last = Date.now();
    const ws = this.ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
    ws.onopen = () => this.pkt(0x10, [...this.str('MQTT'), 4, 2, 0, 60, ...this.str('meg' + rid(16))]);
    ws.onmessage = e => { this.last = Date.now(); const a = new Uint8Array(e.data), n = new Uint8Array(this.buf.length + a.length); n.set(this.buf); n.set(a, this.buf.length); this.buf = n; this.parse(topic); };
    ws.onclose = ws.onerror = () => this.close();
    this.timer = setInterval(() => { if (Date.now() - this.last > 40000) this.close(); else if (this.ready) this.pkt(0xC0, []); }, 15000);
  }
  str(s) { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  pkt(type, body) { if (this.ws.readyState !== 1) return; const len = []; let n = body.length; do { let d = n % 128; n = n >> 7; len.push(n ? d | 128 : d); } while (n); this.ws.send(new Uint8Array([type, ...len, ...body])); }
  pub(topic, text) { this.pkt(0x30, [...this.str(topic), ...utf.encode(text)]); }
  parse(topic) {
    for (;;) {
      const b = this.buf; let n = 0, i = 1, shift = 0, d;
      do { if (i >= b.length) return; d = b[i++]; n |= (d & 127) << shift; shift += 7; } while (d & 128);
      if (b.length < i + n) return;
      const type = b[0] >> 4, p = b.slice(i, i + n); this.buf = b.slice(i + n);
      if (type === 2) { if (p[1]) return this.close(); this.pkt(0x82, [0, 1, ...this.str(topic), 0]); }
      if (type === 9) { this.ready = true; this.emit('ready'); }
      if (type === 3) this.emit('msg', unutf.decode(p.slice(2 + (p[0] << 8 | p[1]))));
    }
  }
  check() { if (!this.ready) return; const t = Date.now(); this.pkt(0xC0, []); setTimeout(() => { if (this.last < t) this.close(); }, 4000); }
  close() { if (this.dead) return; this.dead = true; this.ready = false; clearInterval(this.timer); try { this.ws.close(); } catch {} this.emit('close'); }
}

const EC = { name: 'ECDH', namedCurve: 'P-256' };
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', utf.encode(s)));
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function roomKeys(code) { return { base: 'meen-elgany/' + [...await hash('topic:' + code)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''), key: await aes(await hash('key:' + code)) }; }
const keyPair = async () => { const k = await crypto.subtle.generateKey(EC, false, ['deriveBits']); return { priv: k.privateKey, pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) }; };
const shared = async (priv, pub) => aes(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', unb64(pub), EC, false, []) }, priv, 256));
const seal = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)); const d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf.encode(JSON.stringify(o)))); let s = ''; for (const x of d) s += String.fromCharCode(x); return { i: b64(iv), d: btoa(s) }; };
const unseal = async (key, m) => JSON.parse(unutf.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.i) }, key, unb64(m.d))));

class RConn extends Bus {
  constructor(key, out, bye) { super(); this.key = key; this.out = out; this.bye = bye; this.open = true; this.seen = Date.now(); this.q = Promise.resolve(); this.r = Promise.resolve(); }
  send(o) { this.q = this.q.then(async () => { if (this.open) this.out(await seal(this.key, o)); }).catch(() => {}); }
  recv(m) { this.r = this.r.then(async () => { const o = await unseal(this.key, m); if (this.open) this.emit('data', o); }).catch(() => {}); }
  close() { if (!this.open) return; this.open = false; if (this.bye) this.bye(); this.emit('close'); }
}

// الهوست: بيفضل فاتح على كل السيرفرات، ويرجع لوحده لو قطع
function relayHost(code, url, onConn, onState) {
  let stop = false, mq, cs = new Map();
  const boot = Promise.all([roomKeys(code), keyPair()]);
  const go = async () => {
    const [k, me] = await boot; if (stop) return;
    const m = mq = new Mq(url, k.base + '/h');
    m.on('ready', () => onState());
    m.on('close', () => { cs.forEach(c => c.close()); cs = new Map(); onState(); if (!stop) setTimeout(go, 3000); });
    m.on('msg', async t => {
      try {
        const o = JSON.parse(t), to = k.base + '/p/' + o.c; if (!/^[a-z0-9]{12}$/.test(o.c)) return;
        if (o.t === 'hi') {
          const { k: pub } = await unseal(k.key, o); const c = new RConn(await shared(me.priv, pub), e => m.pub(to, JSON.stringify({ t: 'd', ...e })), () => cs.delete(o.c));
          cs.set(o.c, c); onConn(c); m.pub(to, JSON.stringify({ t: 'hi', ...await seal(k.key, { k: me.pub }) }));
        } else if (cs.has(o.c)) cs.get(o.c).recv(o); else m.pub(to, JSON.stringify({ t: 'x' }));
      } catch {}
    });
  };
  go().catch(() => {});
  return { get ready() { return !!mq && mq.ready; }, check() { if (mq) mq.check(); }, destroy() { stop = true; if (mq) mq.close(); } };
}

// اللاعب: محاولة واحدة على سيرفر واحد
function relayJoin(code, url, onConn) {
  let stop = false, mq, conn, again;
  (async () => {
    const [k, me] = await Promise.all([roomKeys(code), keyPair()]); if (stop) return;
    const id = rid(12), m = mq = new Mq(url, k.base + '/p/' + id), send = o => m.pub(k.base + '/h', JSON.stringify({ c: id, ...o }));
    m.on('ready', async () => { const hi = { t: 'hi', ...await seal(k.key, { k: me.pub }) }; send(hi); again = setInterval(() => conn || send(hi), 3000); });
    m.on('msg', async t => { try { const o = JSON.parse(t);
      if (o.t === 'hi') { const { k: pub } = await unseal(k.key, o), key = await shared(me.priv, pub); if (conn) { conn.key = key; return; } conn = new RConn(key, e => send({ t: 'd', ...e })); onConn(conn); }
      else if (o.t === 'x') { if (conn) conn.close(); } else if (conn) conn.recv(o); } catch {} });
    m.on('close', () => { clearInterval(again); if (conn) conn.close(); });
  })().catch(() => {});
  return { get ready() { return !!mq && mq.ready; }, destroy() { stop = true; clearInterval(again); if (mq) mq.close(); if (conn) conn.close(); } };
}

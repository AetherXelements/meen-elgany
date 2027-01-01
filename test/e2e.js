// node test/e2e.js local | peer
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const MODE = process.argv[2] || 'local', [SH, OF] = (process.argv[3] || '0/1').split('/').map(Number), PORT = (MODE === 'local' ? 8080 : MODE === 'peer' ? 8081 : 8082) + SH * 10, BASE = `http://localhost:${PORT}/`;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const cases = new Function(fs.readFileSync(path.join(__dirname, '../src/cases.js'), 'utf8') + ';return CASES')().filter(c => !c.secret);
let child, H, P = [];
const end = c => { if (child) child.kill(); process.exit(c); };
(async () => {
  if (MODE === 'relay') { const { Aedes } = require('aedes'), ws = require('ws'), a = Aedes.createBroker ? await Aedes.createBroker() : new Aedes(); const sv = http.createServer(); new ws.WebSocketServer({ server: sv, handleProtocols: () => 'mqtt' }).on('connection', c => a.handle(ws.createWebSocketStream(c))); sv.listen(9100 + SH); }
  if (MODE === 'local') { child = spawn('node', [path.join(__dirname, '../dist/mystery-local.js')], { env: { ...process.env, PORT }, stdio: 'inherit' }); await new Promise(r => setTimeout(r, 1200)); }
  else {
    if (MODE === 'peer') require('peer').PeerServer({ port: 9000 + SH, path: '/', host: '0.0.0.0' });
    http.createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(fs.readFileSync(path.join(__dirname, '../dist/index.html'))); }).listen(PORT);
  }
  const b = await chromium.launch(), errs = [];
  const mk = async d => {
    const c = await b.newContext({ ...devices[d] }); await c.addInitScript(() => { window.MM_ALL = 1; });
    if (MODE === 'peer') await c.addInitScript(sh => { window.MM_PEER = { host: 'localhost', port: 9000 + sh, path: '/', secure: false, config: { iceServers: [] } }; }, SH);
    await c.addInitScript(([m, sh]) => { if (m === 'relay') { window.MM_NOPEER = 1; window.MM_BROKERS = ['ws://localhost:' + (9100 + sh) + '/']; } else window.MM_BROKERS = []; }, [MODE, SH]);
    const p = await c.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p;
  };
  H = await mk('Pixel 7'); await H.goto(BASE);
  const names = ['منى', 'علي', '<b>x</b>', 'نور', 'سيف', 'زكي', 'هدى'], N = id => { const k = cases.find(c => c.id === id), m = k.roles.filter(r => !r.opt).length; return Math.min(Math.max(m, 5), 7); };
  for (let i = 0; i < 7; i++) P.push(await mk(i % 2 ? 'iPhone 13' : 'Pixel 7'));
  const st = () => H.evaluate(() => JSON.parse(localStorage.mm_host));
  let A = []; const all7 = P; const allOn = () => H.waitForFunction(n => document.querySelectorAll('.row .ok').length === n, P.length, { timeout: 45000 });
  const play = async (id, first) => {
    P = all7.slice(0, N(id)); await require('./pick')(s => H.click(s), id, N(id));
    const inp = await H.$$('[data-n]'); for (let i = 0; i < inp.length; i++) await inp[i].fill(names[i] || '');
    await H.click('[data-a=open]');
    const url = BASE + '#r=' + (await st()).code, tk = (await st()).players.map(p => !!p.tok); for (let i = 0; i < P.length; i++) if (!tk[i]) { if (!P[i].url().includes('#r=')) await P[i].goto(url); await P[i].click(`[data-a=claim][data-i="${i}"]`); }
    await allOn();
  };
  const c = cases[0];
  await play('ring', true); ok(true, '5 phones joined');
  await H.screenshot({ path: __dirname + '/lobby.png' });
  await H.click('[data-a=start]'); for (const p of P) await p.click('[data-a=card]');
  const S = await st();
  for (let i = 0; i < 5; i++) {
    const t = await P[i].innerText('#app'), r = c.roles[S.players[i].role];
    ok(t.includes(r.secret) && t.includes(r.defense) && (!r.crime || t.includes(r.crime)) && t.includes('إنت الجاني') === !!r.guilty, `player ${i} sees own card`);
    ok(!c.roles.some(q => q !== r && (t.includes(q.secret) || (q.crime && t.includes(q.crime)))) && !t.includes(c.truth), `player ${i} sees no other secret`);
  }
  await P[0].screenshot({ path: __dirname + '/card.png', fullPage: true });
  await H.screenshot({ path: __dirname + '/host.png' });
  const t0 = Date.now(); await H.click('[data-a=hint]'); await Promise.all(P.map(p => p.getByText(c.hints[0]).waitFor())); ok(true, `hint on all phones in ${Date.now() - t0}ms`);
  await P[1].reload(); await P[1].getByText(c.hints[0]).waitFor(); ok(true, 'player refresh keeps seat');
  await H.reload(); await H.waitForTimeout(500); await allOn(); ok(true, 'host refresh: all reconnect');
  await H.click('[data-a=hint]'); await Promise.all(P.map(p => p.getByText(c.hints[1]).waitFor())); ok(true, 'hint after host refresh');
  const X = await mk('Pixel 7'); await X.goto(P[0].url()); await X.getByText('إنت مين؟').waitFor();
  ok(await X.locator('[data-a=claim]:not([disabled])').count() === 0 && !(await X.innerText('#app')).includes(c.hints[0]), 'extra phone gets no seat or hints'); await X.close();
  const vote = async (p, ids) => { await p.locator('[data-a=vote]').waitFor(); for (const v of ids) await p.check(`[name=v][value="${v}"]`); await p.click('[data-a=vote]'); await p.getByText('صوتك وصل').waitFor(); };
  await H.click('[data-a=vote]'); for (const p of P) await vote(p, ['r0']);
  await H.getByText('صوّت ٥ من ٥').waitFor(); ok(!(await P[0].innerText('#app')).includes('التصويت لحد'), 'verdict hidden from players');
  await H.click('[data-a=revote]'); for (const p of P) await p.getByText(c.backup).waitFor(); ok(true, 'backup hint + revote');
  for (const p of P) await vote(p, ['r' + c.answers[0]]); await H.getByText('صوّت ٥ من ٥').waitFor();
  await H.click('[data-a=reveal]'); for (const p of P) await p.getByText('مسكتوها صح!').waitFor(); ok((await P[0].innerText('#app')).includes(c.truth), 'reveal on all phones');
  for (const k of cases.slice(1).filter(k => !k.codes).filter((_, i) => i % OF === SH)) {
    await H.click('[data-a=new]'); await play(k.id, false); await H.click('[data-a=start]');
    const pl = (await st()).players, roleOf = i => k.roles[pl[i].role];
    for (const p of P) if (await p.getByText('وريني الكارت').count()) await p.click('[data-a=card]');
    for (let h = 0; h < k.hints.length; h++) {
      await H.click('[data-a=hint]'); await Promise.all(P.map(p => p.getByText(k.hints[h]).waitFor()));
      for (let i = 0; i < P.length; i++) { const txt = await P[i].innerText('#app');
        if ((k.rule ? txt.replaceAll(k.rule, '') : txt).includes('قول سرك دلوقتي') !== !!(roleOf(i).tell && h + 1 >= roleOf(i).tell)) ok(false, 'secret prompt timing ' + k.id);
        if (k.roles.some(q => q !== roleOf(i) && (txt.includes(q.secret) || (q.crime && txt.includes(q.crime))))) ok(false, 'other card leaked ' + k.id);
        k.roles.forEach(q => (q.late || []).forEach((l, n) => { if (l && txt.includes(l) !== (q === roleOf(i) && n <= h)) ok(false, `private hint leak ${k.id}`); }));
        if (JSON.stringify(await P[i].evaluate(() => document.body.innerText)).includes(k.truth)) ok(false, 'truth leak'); }
    }
    await H.click('[data-a=vote]'); const used = pl.map(p => p.role), dt = k.roles.some(q => q.det), a = k.answers.filter(x => typeof x !== 'number' || used.includes(x)).map(x => typeof x === 'number' ? 'r' + x : x);
    let voted = 0; for (let i = 0; i < P.length; i++) { if (dt && !roleOf(i).det) { await P[i].getByText('المحقق بيقرر').waitFor(); ok(await P[i].locator('[data-a=vote]').count() === 0, 'only detective decides'); } else if (roleOf(i).outAt) { await P[i].getByText('إنت خرجت من اللعبة').waitFor(); ok(await P[i].locator('[data-a=vote]').count() === 0, 'dead player cannot vote'); } else { if (k.rule && !i) ok((await P[i].innerText('#app')).length > 0, 'rule case ' + k.id); await vote(P[i], a); voted++; } }
    if (dt) await H.waitForFunction(() => document.body.innerText.includes('لحد دلوقتي صح')); else await H.getByText('صوّت ' + '٠١٢٣٤٥٦٧'[voted] + ' من ' + '٠١٢٣٤٥٦٧'[voted]).waitFor();
    if (k.roles.some(q => q.weight)) ok(await H.getByText('صوته بصوتين').count() > 0, 'double vote shown to host');
    await H.click('[data-a=reveal]');
    await Promise.all(P.map(p => p.getByText(dt ? 'المحقق حلّها صح!' : 'مسكتوها صح!').waitFor())); ok(true, 'full game ' + k.id);
  }
  ok(await P[0].evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  ok(!errs.length, 'no page errors ' + errs.join('|')); await b.close(); end(process.exitCode || 0);
})().catch(async e => { console.log('FAIL', e.message); try { console.log('HOST:', (await H.innerText('body')).slice(0, 400)); console.log('P0:', (await P[0].innerText('body')).slice(0, 300)); } catch {} end(1); });

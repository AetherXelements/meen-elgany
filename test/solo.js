const {chromium,devices}=require('playwright'),fs=require('fs'),http=require('http');
const cases=new Function(fs.readFileSync(__dirname+'/../src/cases.js','utf8')+';return CASES')().filter(c=>!c.secret);
const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{const b=await chromium.launch();const errs=[];
http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(q.url=='/'?'<iframe sandbox="allow-scripts allow-same-origin" style="border:0;width:100%;height:95vh" src="/g"></iframe>':fs.readFileSync(__dirname+'/../dist/one/index.html'))}).listen(8700+(+process.argv[2]));
const cx=await b.newContext(devices['iPhone 13']);await cx.addInitScript(()=>{window.MM_ALL=1});const pg=await cx.newPage();pg.setDefaultTimeout(8000);pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('http://localhost:'+(8700+(+process.argv[2]))+'/');const p=pg.frameLocator('iframe');const click=s=>p.locator(s).first().click();
const half=+process.argv[2];for(const c of cases.filter(c=>!c.codes).filter((_,i)=>i%4===half)){for(const n of [c.roles.filter(r=>!r.opt).length,c.roles.length]){await require('./pick')(click,c.id,n);for(let i=0;i<n;i++)await p.locator(`[data-n="${i}"]`).fill(i<n?'لاعب'+i:'');
await click('[data-a=open]');await click('[data-a=start]');let secrets=0;
for(let i=0;i<n;i++){await click(`[data-a=pass][data-i="${i}"]`);const cov=await p.locator('#app').innerText();if(c.roles.some(r=>cov.includes(r.secret)))ok(false,'cover leaks');await click('[data-a=pshow]');const t=await p.locator('#app').innerText();if(c.roles.filter(r=>t.includes(r.secret)).length===1&&!t.includes(c.truth)&&!c.roles.some(r=>(r.late||[]).some(l=>l&&t.includes(l))))secrets++;await click('[data-a=phide]');await click('[data-a=pback]')}
for(let i=0;i<c.hints.length;i++)await click('[data-a=hint]');await click('[data-a=hints]');await click('[data-a=back]');await click('[data-a=vote]');
for(let i=0;i<n;i++){if(!await p.locator(`[data-a=pass][data-i="${i}"]`).count())continue;await click(`[data-a=pass][data-i="${i}"]`);await click('[data-a=pshow]');for(const a of c.answers.filter(a=>typeof a!='number'||!c.roles[a].opt||n===c.roles.length))await p.locator(`[name=sv][value="${typeof a=='number'?'r'+a:a}"]`).check();await click('[data-a=pvote]');await click('[data-a=pback]')}
await click('[data-a=reveal]');const t=await p.locator('#app').innerText();ok(secrets===n&&(t.includes('مسكتوها صح!')||t.includes('المحقق حلّها صح!')),`one phone: ${c.id} with ${n}`);await click('[data-a=new]')}}
ok(!errs.length,'no errors '+errs);await b.close();process.exit()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)})

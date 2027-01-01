// حد اسمه مكتوب ومادخلش: node test/late.js
const{chromium,devices}=require('playwright'),fs=require('fs'),http=require('http'),pick=require('./pick');const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(fs.readFileSync(__dirname+'/../dist/index.html'))}).listen(8611);require('peer').PeerServer({port:9611,path:'/',host:'0.0.0.0'});
const b=await chromium.launch(),errs=[],mk=async()=>{const c=await b.newContext(devices['Pixel 7']);await c.addInitScript(()=>{window.MM_BROKERS=[];window.MM_PEER={host:'localhost',port:9611,path:'/',secure:false,config:{iceServers:[]}}});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));return p};
const st=()=>H.evaluate(()=>JSON.parse(localStorage.mm_host)),H=await mk();await H.goto('http://localhost:8611/');await pick(s=>H.click(s),'sleep',7);
ok(await H.locator('[data-n]').count()===7,'7 players: 7 name boxes');for(let i=0;i<6;i++)await H.fill(`[data-n="${i}"]`,'ل'+i);await H.click('[data-a=open]');ok((await H.innerText('#err')).includes('٧'),'6 names: asks for 7');
await H.fill('[data-n="6"]','ل6');await H.click('[data-a=open]');const code=(await st()).code,P=[];
const join=async i=>{const p=await mk();P.push(p);await p.goto('http://localhost:8611/#r='+code);await p.click(`[data-a=claim][data-i="${i}"]`);await p.getByText('أهلاً').waitFor()};
for(const i of [0,2,5])await join(i);ok(await H.locator('[data-a=dropout]').count()===0,'only 3 joined: no button yet');await join(6);
await H.click('[data-a=dropout]');let s=await st();ok(s.players.map(p=>p.n).join()==='ل0,ل2,ل5,ل6'&&s.players.map(p=>p.role).sort().join()==='0,1,2,3','7 written, 4 came: roles dealt to those here');
await H.click('[data-a=new]');await H.click('[data-a=new]');await pick(s=>H.click(s),'lastdance',6);await H.fill('[data-n="4"]','غايب1');await H.fill('[data-n="5"]','غايب2');await H.click('[data-a=open]');
await H.click('[data-a=fewer]');s=await st();ok(s.n===4&&await H.locator('[data-a=case]').count()>=3,'case needs 6, 4 came: cases for 4 offered');await H.click('[data-a=case][data-i=horror]');await H.click('[data-a=open]');
await H.locator('.row .ok').nth(3).waitFor();await H.click('[data-a=start]');for(const p of P)await p.locator('[data-a=tab][data-i=card]').first().waitFor();ok(true,'same phones, new case, no rejoin');
ok(!errs.length,'no page errors '+errs);await b.close();process.exit()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})

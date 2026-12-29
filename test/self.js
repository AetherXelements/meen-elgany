// وضع "هلعب معاكم": node test/self.js relay|peer [case] [عدد اللاعيبة] [win|lose]   (U = لينك اللايف). مابيطبعش أي نص من القضية
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs');const [,,M='peer',ID='clocks',N0='4',END='win']=process.argv,N=+N0,U=process.env.U,O=+(process.env.PO||0);
const k=new Function(fs.readFileSync(__dirname+'/../src/cases.js','utf8')+';return CASES')().find(c=>c.id===ID),T=[M,ID,N,END].join(' ');
const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+T+': '+m);if(!c)process.exitCode=1};
(async()=>{let errs=0;const port=8400+O,rp=9400+O;
http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(fs.readFileSync(__dirname+'/../dist/index.html'))}).listen(port);
if(M==='peer'&&!U)require('peer').PeerServer({port:rp,path:'/',host:'0.0.0.0'});
if(M==='relay'){const{Aedes}=require('aedes'),ws=require('ws'),a=Aedes.createBroker?await Aedes.createBroker():new Aedes(),sv=http.createServer();new ws.WebSocketServer({server:sv,handleProtocols:()=>'mqtt'}).on('connection',c=>a.handle(ws.createWebSocketStream(c)));sv.listen(rp)}
const b=await chromium.launch(U?{proxy:{server:process.env.HTTPS_PROXY}}:{});const mk=async d=>{const c=await b.newContext(devices[d]);if(!U)await c.addInitScript(([m,rp])=>{if(m==='relay'){window.MM_NOPEER=1;window.MM_BROKERS=['ws://localhost:'+rp+'/']}else{window.MM_BROKERS=[];window.MM_PEER={host:'localhost',port:rp,path:'/',secure:false,config:{iceServers:[]}}}},[M,rp]);const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',()=>errs++);return p};
const base=U||`http://localhost:${port}/`,H=await mk('Pixel 7'),all=p=>p.evaluate(()=>document.documentElement.querySelector('#app').textContent+document.querySelector('#app').innerHTML);
await H.goto(base);if(k.secret){const t=await all(H);ok(!t.includes(k.intro)&&t.includes(k.hook),'home shows only title and hook');await H.click('[data-a=manage]');ok(await H.locator(`[data-a=ed][data-i=${ID}]`).count()===0,'editor cannot open it');await H.click('[data-a=back]')}
await H.click(`[data-a=case][data-i=${ID}]`);if(!k.secret)await H.check('[data-self]');for(let i=0;i<N;i++)await H.fill(`[data-n="${i}"]`,'ل'+i);await H.click('[data-a=open]');
const st=()=>H.evaluate(()=>JSON.parse(localStorage.mm_host)),s0=await st();ok(await H.locator('[data-role]').count()===0&&await H.locator('[data-a=start]').isDisabled(),'lobby: no role list, waits for everyone');
const seat=s0.players.map(p=>p.role),P=[H];for(let i=1;i<N;i++)P.push(await mk(i%2?'iPhone 13':'Pixel 7'));
await Promise.all(P.slice(1).map(async(p,i)=>{await p.goto(base+'#r='+s0.code);await p.click(`[data-a=claim][data-i="${i+1}"]`,{timeout:45000})}));
const leaks=async(step,what)=>{const bad=[];for(const[i,p]of P.entries()){const t=await all(p);if(t.includes(k.truth)||(what!=='backup'&&k.backup&&t.includes(k.backup))||k.hints.slice(step).some(h=>t.includes(h.replace(/"/g,'&quot;'))||t.includes(h))||k.roles.some((r,j)=>j!==seat[i]&&(t.includes(r.secret)||t.includes(r.defense)||(r.crime&&t.includes(r.crime))))||/\(الجاني\)|لحد دلوقتي (صح|غلط)/.test(t))bad.push(i)}return bad};
ok(!(await leaks(0)).length,'lobby: nothing leaks');await H.click('[data-a=start]:not([disabled])');
await Promise.all(P.map(p=>p.click('[data-a=card]')));for(const[i,p]of P.entries())if(!(await p.innerText('#app')).includes(k.roles[seat[i]].secret))ok(false,'own card '+i);ok(true,'each phone, host too, has its own card');
let badStep=0;const out=n=>P.filter((_,i)=>{const o=k.roles[seat[i]].outAt;return !(o&&n>=o)});
for(let n=0;n<=k.hints.length;n++){const A=out(n);if((await leaks(n)).length)badStep++;
if(n===0){await A[1].click('[data-a=ready]');await A[2].getByText('جاهزين ١ من').waitFor();await A[1].click('[data-a=ready]');await A[2].getByText('جاهزين ٠ من').waitFor();ok((await st()).hint===0,'ready can be taken back')}
if(n===1){for(const p of A.slice(0,-1)){await p.click('[data-a=ready]')}await H.waitForTimeout(500);ok((await st()).hint===1,'one missing: no clue yet');await H.click('details[data-k=tools] > summary');ok(await A[1].locator('[data-k=tools]').count()===0,'only host has tools');await H.click('[data-a=skip]');await Promise.all(A.map(p=>p.getByText('جاهزين ٠ من').waitFor()));continue}
if(n===2&&process.env.SHOT){await H.screenshot({path:__dirname+'/self.png'})}
if(n===3){await H.reload();await H.locator('[data-a=ready]').waitFor();ok(!(await leaks(3)).length,'host refresh: still hidden');await H.click('[data-a=card]');await H.waitForFunction(n=>document.querySelectorAll('[data-k=tools] .row .ok').length===n,N,{timeout:45000})}
for(const p of A)await p.click('[data-a=ready]',{timeout:30000});
if(n<k.hints.length)await Promise.all(P.map(p=>p.waitForFunction(h=>document.querySelector('#app').textContent.includes(h),k.hints[n])));else await Promise.all(A.map(p=>p.locator('[data-a=vote]').waitFor()))}
ok(!badStep,'no future clue, other card or truth on any phone, '+k.hints.length+' clues');
const ids=k.answers.filter(a=>typeof a!=='number'||seat.includes(a)).map(a=>typeof a==='number'?'r'+a:a),A=out(99),opts=await A[1].$$eval('[name=v]',x=>x.map(i=>i.value)),wrong=opts.filter(o=>!ids.includes(o)).slice(0,ids.length);
const vote=async v=>{for(const[i,p]of A.entries()){for(const x of v)await p.check(`[name=v][value=${x}]`);await p.click('[data-a=vote]');if(i<A.length-1)await p.getByText('صوتك وصل').waitFor();if(i===1&&(await leaks(99,'backup')).length)ok(false,'vote leaks')}};
await vote(wrong);await Promise.all(A.map(p=>p.getByText('إعادة تصويت').first().waitFor()));ok((await A[0].innerText('#app')).includes(k.backup),'wrong vote: backup clue and second vote by itself');
await vote(END==='win'?ids:wrong);await Promise.all(P.map(p=>p.waitForFunction(t=>document.querySelector('#app').textContent.includes(t),k.truth)));ok((await H.innerText('#app')).includes(END==='win'?'مسكتوها صح!':'التصويت طلع غلط'),'reveal by itself on all phones');
await H.click('[data-a=new] >> nth=-1');await H.locator('[data-a=case]').first().waitFor();await H.click('[data-a=case][data-i=cafe]');await H.uncheck('[data-self]').catch(()=>{});await H.click('[data-a=open]');await H.locator('[data-role]').first().waitFor();await H.click('[data-a=shuffle]');ok(true,'normal host mode still works after');
ok(!errs,'no page errors');await b.close();process.exit()})().catch(e=>{console.log('FAIL',T,String(e.message).split('\n')[0].slice(0,160),(e.stack.match(/self\.js:\d+:\d+/)||[''])[0]);process.exit(1)})

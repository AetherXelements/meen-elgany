// يجرب كل سيرفر وسيط حقيقي لوحده والطريق المباشر مقفول. U = لينك الموقع، من غيره بيجرب dist
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs');
const urls=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const set=process.argv[2]==='all'?[null]:process.argv[2]?[urls[+process.argv[2]]]:urls;
(async()=>{const sv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(fs.readFileSync(__dirname+'/../dist/index.html'))}).listen(0);
const U=process.env.U||`http://localhost:${sv.address().port}/`;
const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost'}});
await Promise.all(set.map(async u=>{const name=u||'all relays';const pages=[];try{
 const open=async d=>{const c=await b.newContext(devices[d]);await c.addInitScript(u=>{window.MM_NOPEER=1;if(u)window.MM_BROKERS=[u]},u);const p=await c.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>{console.log('FAIL page error',e.message);process.exitCode=1});pages.push(p);return p};
 const H=await open('Pixel 7');await H.goto(U);await H.locator('[data-a=case]').first().click();for(let i=0;i<4;i++)await H.fill(`[data-n="${i}"]`,'ل'+i);await H.click('[data-a=open]');
 const code=await H.evaluate(()=>JSON.parse(localStorage.mm_host).code);const P=[];for(let i=0;i<4;i++)P.push(await open(i%2?'iPhone 13':'Pixel 7'));
 const t=Date.now();await Promise.all(P.map(async(p,i)=>{await p.goto(U+'#r='+code);await p.getByText('ل'+i,{exact:true}).first().click()}));const join=Date.now()-t;
 await H.waitForFunction(()=>document.querySelectorAll('.row .ok').length===4);await H.click('[data-a=start]');await Promise.all(P.map(p=>p.click('[data-a=card]')));
 const h=Date.now();await H.click('[data-a=hint]');await Promise.all(P.map(p=>p.getByText('الدليل').first().waitFor()));
 await H.reload();await H.waitForFunction(()=>document.querySelectorAll('.row .ok').length===4||!document.body.innerText.includes('بنفتح الأوضة'));await H.click('[data-a=hint]');await Promise.all(P.map(p=>p.waitForFunction(()=>(document.body.innerText.match(/الدليل/g)||[]).length>=2)));
 console.log('ok host refresh',name);console.log('ok',name,'4 joined in',join+'ms','hint in',Date.now()-h+'ms');}catch(e){process.exitCode=1;console.log('FAIL',name,e.message.slice(0,300),'| host:',pages[0]&&(await pages[0].innerText('body').catch(()=>'')).slice(0,80))}}));
await b.close();process.exit()})();

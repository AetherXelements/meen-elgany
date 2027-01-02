const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs');
const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)process.exitCode=1};
(async()=>{http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(fs.readFileSync(__dirname+'/../dist/one/index.html'))}).listen(8110);
const b=await chromium.launch();const cx=await b.newContext(devices['Pixel 7']);await cx.addInitScript(()=>{window.MM_ALL=1});const p=await cx.newPage();const list=async()=>{const s=new Set();for(const t of ['normal','special']){await p.click(`[data-a=cat][data-i=${t}]`);for(let n=4;n<=10;n++){await p.click(`[data-a=num][data-i="${n}"]`);for(const x of await p.$$eval('[data-a=case]',e=>e.map(y=>y.dataset.i)))s.add(x)}}await p.click('[data-a=cat][data-i=normal]');await p.click('[data-a=num][data-i="4"]');return s.size};p.setDefaultTimeout(6000);p.on('pageerror',e=>ok(false,'page error '+e.message));
await p.goto('http://localhost:8110/');const f=(k,v)=>p.fill(`[data-e="${k}"]`,v);
ok(await list()===41,'all cases listed');
await p.click('[data-a=manage]');await p.screenshot({path:'test/manage.png'});
await p.click('[data-a=ed][data-i=ring]');await f('title','خاتم جديد');await p.click('[data-a=edsave]');
await p.click('[data-a=edhide][data-i=cafe]');
await p.click('[data-a=ednew]');await p.click('[data-a=edsave]');ok(await p.locator('#err').isVisible(),'empty case refused');
await f('title','قضيتي');await f('intro','قصة');await f('hints','دليل ١\nدليل ٢');await f('backup','احتياطي');await f('truth','الحقيقة كذا');
for(let i=0;i<4;i++){await p.locator(`details[data-k=er${i}] > summary`).click();await f(`r${i}.name`,'شخص'+i);await f(`r${i}.secret`,'سر رقم'+i);await f(`r${i}.knows`,'أ\nب')}
await p.click('[data-a=edradd]');ok(await p.locator('[data-e="r4.name"]').count()===1&&await p.inputValue('[data-e="r1.secret"]')==='سر رقم1','add character keeps typed text');
await p.locator('details[data-k=er4] > summary').click();await p.click('[data-a=edrdel][data-i="4"]');await p.click('[data-a=edrdel][data-i="4"]');
await p.check('[data-e="r2.guilty"]');await p.screenshot({path:'test/editor.png'});await p.click('[data-a=edsave]');
await p.reload();const t=await p.innerText('#app');ok(t.includes('خاتم جديد')&&t.includes('قضيتي')&&!t.includes('آخر طلب في القهوة'),'edit + add + hide survive refresh');
await p.locator('.card',{hasText:'قضيتي'}).locator('[data-a=case]').click();for(let i=0;i<4;i++)await p.fill(`[data-n="${i}"]`,'ل'+i);await p.click('[data-a=open]');await p.click('[data-a=start]');await p.click('[data-a=hint]');await p.click('[data-a=vote]');
for(let i=0;i<4;i++){await p.click(`[data-a=pass][data-i="${i}"]`);await p.click('[data-a=pshow]');await p.check('[name=sv][value=r2]');await p.click('[data-a=pvote]');await p.click('[data-a=pback]')}await p.click('[data-a=reveal]');ok((await p.innerText('#app')).includes('مسكتوها صح!'),'own case plays to the end');
await p.click('[data-a=new]');await p.click('[data-a=manage]');await p.click('[data-a=edreset][data-i=ring]');await p.click('[data-a=edreset][data-i=ring]');await p.click('[data-a=edhide][data-i=cafe]');const d=p.locator('[data-a=eddel]');await d.click();await d.click();await p.click('[data-a=back]');
ok(await list()===41&&(await p.innerText('#app')).includes('خاتم تيتة'),'restore + delete');await b.close();process.exit()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})

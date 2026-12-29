const {chromium,devices}=require('playwright'),{PNG}=require('pngjs'),jsQR=require('jsqr');const U=process.env.U;
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY}});const mk=async d=>{const p=await(await b.newContext(devices[d])).newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>console.log('pageerror',e.message));return p};
const H=await mk('Pixel 7');await H.goto(U);console.log('title',await H.title());await H.click('[data-a=case][data-i=ring]');for(let i=0;i<4;i++)await H.fill(`[data-n="${i}"]`,'ل'+i);await H.click('[data-a=open]');
const q=PNG.sync.read(await H.locator('#qr').screenshot());const link=jsQR(new Uint8ClampedArray(q.data),q.width,q.height).data;console.log('QR',link);
const P=await Promise.all(['iPhone 13','Pixel 7','iPhone 13','Pixel 7'].map(mk));
await Promise.all(P.map(async(p,i)=>{await p.goto(link);await p.click(`[data-a=claim][data-i="${i}"]`)}));console.log('ok 4 joined from the QR link');
await H.waitForFunction(()=>document.querySelectorAll('.row .ok').length===4);await H.click('[data-a=start]');for(const p of P){await p.click('[data-a=card]');await p.locator('.who').waitFor()}console.log('ok cards');
await H.click('[data-a=hint]');await Promise.all(P.map(p=>p.getByText('العلبة اتقفلت والمفتاح رجع').waitFor()));console.log('ok hint');
await H.click('[data-a=vote]');for(const p of P){await p.check('[name=v][value=r2]');await p.click('[data-a=vote]');await p.getByText('صوتك وصل').waitFor()}await H.click('[data-a=reveal]');await Promise.all(P.map(p=>p.getByText('مسكتوها صح!').waitFor()));console.log('ok vote + reveal');await b.close();process.exit()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})

const fs=require('fs');const r=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/^\/\/# sourceMappingURL.*$/gm,'');
let h=r('src/template.html');
for(const [k,f] of [['QR','node_modules/qrcode-generator/dist/qrcode.js'],['PEER','node_modules/peerjs/dist/peerjs.min.js'],['LAN','src/lan.js'],['CASES','src/cases.js'],['RELAY','src/relay.js'],['APP','src/app.js']]) h=h.replace('/*'+k+'*/',()=>safe(r(f)));
fs.mkdirSync(__dirname+'/dist',{recursive:true});fs.writeFileSync(__dirname+'/dist/index.html',h);fs.writeFileSync(__dirname+'/index.html',h);
// نسخة الموبايل الواحد: من غير اتصال
let one=r('src/template.html').replace('<title>مين الجاني؟</title>',()=>'<title>مين الجاني؟</title>\n<meta name="claude:search" content="لعبة جرائم وألغاز بالمصري (murder mystery party game) على موبايل واحد. الهوست بيختار قضية ويكتب الأسماء، والموبايل بيلف على اللاعيبة، كل واحد يشوف كارته ويصوّت في السر. كروت بسيطة من غير رسوم.">')
 .replace('<script>/*QR*/</script>\n<script>/*PEER*/</script>\n<script>/*LAN*/</script>',()=>'<script>window.MM_SOLO=1;</script>').replace('/*CASES*/',()=>r('src/cases.js')).replace('/*RELAY*/',()=>r('src/relay.js')).replace('/*APP*/',()=>r('src/app.js'));
fs.mkdirSync(__dirname+'/dist/one',{recursive:true});fs.writeFileSync(__dirname+'/dist/one/index.html',one);
require('esbuild').buildSync({entryPoints:[__dirname+'/src/server.js'],bundle:true,platform:'node',target:'node16',loader:{'.html':'text'},outfile:__dirname+'/dist/mystery-local.js'});
console.log('page',h.length,'local',fs.statSync(__dirname+'/dist/mystery-local.js').size);

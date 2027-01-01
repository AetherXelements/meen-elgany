// مراجعة القضايا نفسها: node test/cases.js
const cases=new Function(require('fs').readFileSync(__dirname+'/../src/cases.js','utf8')+';return CASES')();
let bad=0;const cardsName=(c,r,i)=>i!==2&&c.roles.slice(0,5).some(q=>q.name!=='عمر'&&q.name!=='نور'&&q.card.includes(r.name)&&r.name!=='ليلى');const f=(c,m)=>{bad++;console.log('FAIL',c.id,c.secret?m.replace(/names culprit.*/,'names culprit'):m)};
// كل عدد لوحده: مفيش اسم حد مش بيلعب في أي كلام بيظهر لحد (كروت، أدلة، قصة، أحداث)
const nameRe=n=>new RegExp('(^|[^\\u0600-\\u06ff])[ولب]?'+n.replace(/^(ال)?(كابتن|دكتور|دكتورة|الدكتور|الدكتورة|مدام|عم|الأستاذ|الأستاذة|أستاذ|الحاج|الحاجة|المهندس|الريس|خالو|عمتو|ماما|دادة) /,'')+'($|[^\\u0600-\\u06ff])');
const same={'هزار':1};
function check(c){const core=c.roles.filter(r=>!r.opt).length;if(c.roles.some(r=>r.npc||r.say)||c.absent)f(c,'unplayed characters are gone');if(!(c.codes?c.codes.every(x=>c.why[x.code]):c.why&&c.why.length===c.hints.length)||!((c.real||c.events||[]).length>=5))f(c,'needs the full story and a meaning for each clue');
const order=c.join||c.roles.map((_,i)=>i).filter(i=>c.roles[i].opt);for(let n=core;n<c.roles.length;n++){const on=c.roles.map((_,i)=>i).filter(i=>!c.roles[i].opt||order.slice(0,n-core).includes(i)),off=c.roles.filter((_,i)=>!on.includes(i)),has=x=>x==null||on.includes(x);
const T=[['story',[c.intro,c.rule,c.truth,c.backup,...(c.real||[])].join(' ')],...c.hints.map((h,i)=>['clue '+(i+1),h+' '+(c.why[i]||'')]),...(c.codes||[]).filter(x=>has(x.need)).map(x=>[x.code,x.place+' '+x.text+' '+c.why[x.code]]),...(c.events||[]).filter(e=>has(e[2])).map(e=>['event '+e[0],e[1]]),...(c.sheet||[]).filter(x=>!x.t||has(x.need)).map(x=>['sheet',x.t||x]),...(c.show||[]).map(x=>['show',[x.mem,x.news,x.night].join(' ')]),...on.map(i=>{const r=c.roles[i];return ['card '+r.name,[r.secret,r.defense,r.crime,r.help,r.goal,r.card,...(r.knows||[]),...(r.late||[]),...(r.msg||[]),...Object.entries(r.conf||{}).filter(([k])=>c.codes.some(x=>x.code===k&&has(x.need))).map(x=>x[1])].join(' ')]})];
T.forEach(([w,t])=>off.forEach(o=>nameRe(o.name).test(t)&&f(c,n+' players: '+w+' mentions '+(c.secret?'a missing role':o.name))))}}
{const LV=['سهل','متوسط','صعب','خاص'];for(let n=4;n<=10;n++)LV.forEach(l=>{const k=cases.filter(c=>c.level===l&&n>=c.roles.filter(r=>!r.opt).length&&n<=c.roles.length).length;if(k<3){bad++;console.log('FAIL',n,'players',l,k)}})}
for(const c of cases){check(c);if(c.codes){if(c.roles.some(r=>!r.card)||new Set(c.codes.map(x=>x.code)).size!==c.codes.length||c.codes.some(x=>!x.place||!x.text||x.round>c.rounds.length)||!c.roles[c.answers[0]].guilty)f(c,'code case setup');if(c.roles.some(r=>!r.msg||r.msg.length!==c.rounds.length||Object.keys(r.conf||{}).some(k=>!c.codes.some(x=>x.code===k))))f(c,'secret clues');const core=c.roles.filter(r=>!r.opt).length;for(let n=core;n<=c.roles.length;n++){const on=c.roles.map((_,i)=>i).filter((o=>j=>!c.roles[j].opt||o.includes(j))((c.join||c.roles.map((_,i)=>i).filter(i=>c.roles[i].opt)).slice(0,n-core))),cs=c.codes.filter(x=>x.need==null||on.includes(x.need));if(on.length!==n)f(c,'wrong roles for '+n)}
if(new Set(c.show.flatMap(x=>x.hot)).size!==c.roles.length||c.codes.some(x=>x.need!=null&&!c.roles[x.need].opt)||(c.id==='lastdance'&&c.roles.some((r,i)=>r.opt&&cardsName(c,r,i)))||/حرامي|سرق|شبكة/.test(c.rule+c.intro))f(c,'rounds setup');
if(c.id!=='lastdance'){const short=r=>r.name.split(' ').pop(),nx=c.roles.findIndex(r=>r.opt&&!r.npc)-1,need=i=>c.roles[i].opt&&!c.roles[i].npc?i:nx,T=[];
T.push([[c.intro,c.rule,c.truth,...c.show.flatMap(s=>[s.mem,s.news||'']),...c.sheet.filter(x=>!x.t)].join(' '),need(0),'public']);
c.codes.forEach(x=>T.push([x.place+' '+x.text,x.need==null?need(0):x.need,x.code]));c.sheet.filter(x=>x.t).forEach(x=>T.push([x.t,x.need,'sheet']));c.events.forEach(e=>T.push([e[1],e[2]==null?need(0):e[2],'event '+e[0]]));
c.roles.forEach((r,i)=>T.push([[r.card,...r.msg,...Object.values(r.conf)].join(' '),need(i),r.name]));
T.forEach(([t,m,w])=>c.roles.forEach((o,j)=>{if(o.opt&&!o.npc&&j>m&&new RegExp('(^|[^\\u0600-\\u06ff])[ولب]?'+short(o)+'($|[^\\u0600-\\u06ff])').test(t))f(c,w+' mentions missing role '+o.name)}));
const K=c.roles[c.answers[0]],TF=c.roles[c.thief];c.codes.filter(x=>x.round<4&&x.text.includes(K.name)).forEach(x=>f(c,x.code+' names killer early'));
if([c.intro,c.rule,...c.show.map(s=>s.mem)].some(t=>c.roles.some(r=>new RegExp('(^|[^\\u0600-\\u06ff])[ولب]?'+short(r)+'($|[^\\u0600-\\u06ff])').test(t))))f(c,'public text names someone');
if(/قاتلة|ست |لابسة/.test([c.intro,c.rule,...c.codes.map(x=>x.text),...c.show.flatMap(s=>[s.mem,s.news||''])].join(' ')))f(c,'gender hint');
c.roles.forEach(r=>{if(r!==K&&(r.card.includes(K.name)||r.card.includes(TF.name)&&r!==TF))f(c,r.name+' card points at someone')});
}
continue}const core=c.roles.filter(r=>!r.opt),g=c.roles.map((r,i)=>r.guilty?i:-1).filter(i=>i>=0),n=c.answers.filter(a=>typeof a==='number'),names=g.map(i=>c.roles[i].name),det=c.roles.some(r=>r.det);
if(JSON.stringify(g)!==JSON.stringify(n.slice().sort()))f(c,'guilty flags != answers');
if(!c.backup||!c.truth||c.roles.some(r=>!r.secret||!r.defense||!r.knows.length))f(c,'missing text');
if(c.roles.some(r=>!!r.guilty!==!!r.crime))f(c,'crime text only for culprits');
if(det&&(c.roles.filter(r=>r.det).length!==1||c.roles.some(r=>!r.det&&!r.help)))f(c,'detective setup');
if(c.level==='صعب'&&c.hints.length<10)f(c,'hard case needs 10 clues');
if(c.roles.some(r=>(r.tell||0)>c.hints.length||(r.late||[]).length>c.hints.length))f(c,'timing past last clue');
const pub=[c.intro,c.rule||'',c.backup,c.truth,...c.hints,...core.flatMap(r=>[r.secret,r.defense,...r.knows,...(r.late||[])])].join(' ');
c.roles.filter(r=>r.opt&&!r.guilty).forEach(o=>new RegExp('(^|[^\\u0600-\\u06ff])'+o.name+'($|[^\\u0600-\\u06ff])').test(pub)&&f(c,'mentions optional '+o.name));
if(g.length!==c.roles.length-det)c.hints.forEach((h,i)=>names.forEach(x=>h.includes(x)&&f(c,'clue '+(i+1)+' names culprit')));
c.roles.forEach(r=>{if(!r.guilty)[...r.knows,...(r.late||[]),r.secret,r.defense].forEach(k=>names.forEach(x=>k.includes(x)&&!c.secret&&console.log('check',c.id,'|',r.name,'->',k)))})}
const lv={};cases.forEach(c=>(lv[c.level]=lv[c.level]||[]).push(c.id+':'+c.hints.length));console.log(cases.length,lv);console.log('culprit seats',cases.filter(c=>!c.secret).map(c=>c.answers.join('+')).join(' '));
console.log(bad?bad+' problems':'ok   all case checks');process.exitCode=bad?1:0;

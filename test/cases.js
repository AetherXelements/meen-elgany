// مراجعة القضايا نفسها: node test/cases.js
const cases=new Function(require('fs').readFileSync(__dirname+'/../src/cases.js','utf8')+';return CASES')();
let bad=0;const cardsName=(c,r,i)=>i!==2&&c.roles.slice(0,5).some(q=>q.name!=='عمر'&&q.name!=='نور'&&q.card.includes(r.name)&&r.name!=='ليلى');const f=(c,m)=>{bad++;console.log('FAIL',c.id,c.secret?m.replace(/names culprit.*/,'names culprit'):m)};
for(const c of cases){if(c.codes){if(c.roles.some(r=>!r.card)||new Set(c.codes.map(x=>x.code)).size!==c.codes.length||c.codes.some(x=>!x.place||!x.text||x.round>c.rounds.length)||!c.roles[c.answers[0]].guilty)f(c,'code case setup');for(const x of c.codes)if(!c.show[x.round-1].spots.some(y=>y[1]===x.code))f(c,'no phone spot '+x.code);for(let n=4;n<=c.roles.length;n++){const on=c.roles.map((_,i)=>i).filter((i=>j=>!c.roles[j].opt||i-->0)(n-4)),cs=c.codes.filter(x=>x.need==null||on.includes(x.need));if(on.length!==n||c.show.some(x=>x.spots.filter(y=>!y[1]||cs.some(z=>z.code===y[1])).length>(n>7?1:2)*(n-(n>7?0:1))))f(c,'too many places for '+n)}
if(new Set(c.show.flatMap(x=>x.hot)).size!==c.roles.length||c.codes.some(x=>x.need!=null&&!c.roles[x.need].opt)||c.roles.some((r,i)=>r.opt&&cardsName(c,r,i))||/حرامي|سرق|شبكة/.test(c.rule+c.intro))f(c,'rounds setup');continue}const core=c.roles.filter(r=>!r.opt),g=c.roles.map((r,i)=>r.guilty?i:-1).filter(i=>i>=0),n=c.answers.filter(a=>typeof a==='number'),names=g.map(i=>c.roles[i].name),det=c.roles.some(r=>r.det);
if(JSON.stringify(g)!==JSON.stringify(n.slice().sort()))f(c,'guilty flags != answers');
if(core.length<4||!c.backup||!c.truth||c.roles.some(r=>!r.secret||!r.defense||!r.knows.length))f(c,'missing text');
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

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const PEER_OPTS = window.MM_PEER || {};           // للاختبار بس
const hostId = code => 'meen-elgany-' + code;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const net = t => { if ($('#net').textContent !== t) $('#net').textContent = t; };
const EXTRA = { suicide: 'انتحار', accident: 'حادثة', none: 'مفيش حرامي، محدش سرق' };
const extras = c => [...(c.kind === 'death' ? ['suicide', 'accident'] : ['none']).map(id => ({ id, label: EXTRA[id] })), ...(c.extra || [])];
const ruleHTML = t => t ? `<div class="card"><h2>${t.includes('\n') ? 'قواعد القضية' : 'قاعدة خاصة'}</h2><p class="full">${esc(t)}</p></div>` : '';
const detOf = c => c.roles.findIndex(r => r.det);
// ترتيب دخول الأدوار الإضافية. القضية مقفولة على أعدادها: كل شخصية مذكورة ليها لاعب
const joinOrder = c => c.join || c.roles.map((r, i) => i).filter(i => c.roles[i].opt);
const minP = c => c.roles.filter(r => !r.opt).length;
const fitsN = (c, n) => n >= minP(c) && n <= c.roles.length;
// الأقسام: كل شاشة لعب مقسومة، وقسم واحد بس ظاهر. tabs: [id, الاسم, فيه جديد, المحتوى]. MM_ALL للاختبار: كله ظاهر
const ALL = !!window.MM_ALL;
const tabsHTML = (tabs, cur) => tabs.map(([id, , , h]) => `<section data-t="${id}" ${id === cur || ALL ? '' : 'hidden'}>${h}</section>`).join('') + `<nav class="tabs" aria-label="أقسام اللعبة">${tabs.map(([id, l, dot]) => `<button data-a="tab" data-i="${id}" ${id === cur ? 'aria-current="page"' : ''}>${l}${dot && id !== cur ? '<i class="dot"></i><span class="sr">فيه جديد</span>' : ''}</button>`).join('')}</nav>`;
const realHTML = r => r && r.length ? `<ol class="time">${r.map(x => { const m = Array.isArray(x) ? x : (i => i > 0 ? [x.slice(0, i), x.slice(i + 2)] : ['', x])(x.search(/: /)); return `<li>${m[0] ? `<b>${esc(m[0])}</b><br>` : ''}${esc(m[1])}</li>`; }).join('')}</ol>` : '';
const whyHTML = w => w && w.length ? `<div class="card"><h2>كل دليل كان معناه إيه</h2>${w.map((x, i) => `<div class="clue"><p><b>${ar(i + 1)}.</b> ${esc(x[0])}</p>${x[1] ? `<p class="why">${esc(x[1])}</p>` : ''}</div>`).join('')}</div>` : '';
// أدلة قضايا الجولات: مجمعة بالجولة، الأحدث فوق
const cluesHTML = (l, unit, now) => { const rs = [...new Set(l.map(x => x.r))].sort((a, b) => b - a); return rs.map(r => `<div class="card"><h2>أدلة ${esc(unit)} ${ar(r)}${r === now ? ' <span class="new">جديد</span>' : ''}</h2>${l.filter(x => x.r === r).map(x => `<div class="clue"><p>${x.p ? `<b class="place">${esc(x.p)}</b><br>` : ''}<span>${esc(x.t)}</span></p>${x.w ? `<p class="why">${esc(x.w)}</p>` : ''}</div>`).join('')}</div>`).join('') || '<div class="card"><p class="mut">لسه مفيش أدلة.</p></div>'; };
// الكارت الطويل: سطور بعنوان، وقوايم
const fmtCard = t => t.split('\n').map(l => { l = l.trim(); if (!l) return ''; if (l.startsWith('- ')) return `<li>${esc(l.slice(2))}</li>`; const m = l.match(/^([^:"]{2,30}):\s*(.*)$/); return m ? `<h3>${esc(m[1])}:</h3>${m[2] ? `<p>${esc(m[2])}</p>` : ''}` : `<p>${esc(l)}</p>`; }).join('').replace(/(<li>.*?<\/li>)+/g, x => `<ul>${x}</ul>`);

let lock = null;
async function wake() { try { if (document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch {} }

const RULES = `<div class="card"><h2>اللعبة في ٥ خطوات</h2><ol>
<li>كل واحد بيشوف كارته لوحده. ممنوع توري موبايلك لحد.</li>
<li>كل واحد يعرّف نفسه بالشخصية ويقول دفاعه.</li>
<li>الأدلة بتنزل بالدور. بعد كل دليل اتكلموا واسألوا بعض.</li>
<li>صوّتوا في السر من الموبايل.</li>
<li>الحقيقة بتظهر للكل، ومعاها القصة كاملة ومعنى كل دليل.</li></ol></div>
<div class="card"><h2>مين يكدب؟</h2><ul>
<li>البريء يقول اللي يعرفه. الجاني من حقه يكدب.</li>
<li>كل واحد عنده سر شخصي. السر مش هو الجريمة، ووجود سر مش معناه إنك الجاني.</li>
<li>لو حد واجهك بتفصيلة صح عن سرك، لازم تعترف بالسر. مش مطلوب منك تعترف بالجريمة.</li>
<li>لو موبايلك قالك "قول سرك دلوقتي"، قوله للناس بطريقتك.</li></ul></div>
<div class="card"><h2>مين يكسب؟</h2><ul>
<li>لو التصويت طلع صح الأبرياء كسبوا. لو غلط الجاني كسب.</li>
<li>لو في أكتر من جاني، لازم تمسكوهم كلهم.</li>
<li>في قضايا الموت دايماً في اختيار "انتحار" و"حادثة"، وفي السرقة "مفيش حرامي"، حتى لو مش هما الحل.</li>
<li>لو غلط أو تعادل، الهوست يقدر ينزل دليل احتياطي ويعيد التصويت مرة واحدة.</li></ul></div>
<div class="card"><h2>القضايا الخاصة</h2><ul>
<li>كل قضية خاصة ليها قاعدة، وبتظهر للكل قبل اللعب.</li>
<li><b>المحقق:</b> لاعب واحد بيستجوب، وهو لوحده اللي بيقرر.</li>
<li><b>الكرسي الساخن:</b> واحد يقعد دقيقتين والكل يسأله، ولازم يرد. من حقه يكدب إلا في اللي كارته بيقول لازم يقول الحقيقة فيه.</li></ul></div>
<div class="card"><h2>الهوست</h2><p>في العادي مابيلعبش. شايف القصة كلها ومعنى كل دليل، وبيدير القعدة. لو اختار يلعب معاكم، بيبقى لاعب زيكم ومايعرفش الحل، واللعبة بتمشي لوحدها.</p></div>`;

const normCode = t => String(t || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 12);
const codeBox = msg => `<div class="card"><h2>لقيت ورقة؟</h2><p>اكتب الكود اللي عليها، والدليل هيتفتح للكل.</p><input data-code data-keep="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" aria-label="الكود" placeholder="مثلاً: X9"><p role="status" data-codemsg><b>${esc(msg || '')}</b></p><button data-a="code">افتح الدليل</button></div>`;
const keepCode = f => { const old = [...document.querySelectorAll('[data-keep]')].map(a => [a.dataset.keep, a.value, document.activeElement === a]); f(); old.forEach(([k, v, on]) => { const b = $(`[data-keep="${k}"]`); if (b) { b.value = v; if (on) b.focus({ preventScroll: true }); } }); };
const clock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return t ? ar(Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')) : 'الوقت خلص'; };
let hotEnd = 0;                                    // عداد الكرسي الساخن على الموبايل ده
setInterval(() => { const e = $('[data-left]'); if (e) e.textContent = clock(hotEnd - Date.now()); }, 500);
const hotHTML = name => `<div class="card"><h2>الكرسي الساخن: ${esc(name)}</h2><p>يقعد قدام الكل. أي حد يسأله أي سؤال، ولازم يرد، لحد ما الوقت يخلص.</p><p class="clock" data-left>${clock(hotEnd - Date.now())}</p></div>`;
const memHTML = (m, news, nt) => `${news ? `<div class="card"><h2>${esc(nt || 'مفاجأة!')}</h2><p class="bad">${esc(news)}</p></div>` : ''}${m.length ? `<div class="card"><h2>الروح فاكرة</h2>${m.map((x, i) => `<div class="row"><span><b>${ar(i + 1)}.</b> ${esc(x)}</span></div>`).reverse().join('')}</div>` : ''}`;
const askedHTML = a => a.length ? a.map(x => `<div class="row"><span>${esc(x.q)}</span><b>${esc(x.a || 'الروح بتفكر...')}</b></div>`).reverse().join('') : '';
const lateHTML = l => l.length ? `<div class="secret"><h3>أدلتك السرية (محدش شايفها غيرك)</h3><ul>${l.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
const whoHTML = c => `<h2>${esc(c.name)}</h2><p class="mut">${esc(c.job)}</p><p class="who ${c.guilty ? 'g' : ''}">${c.det ? 'إنت المحقق' : c.guilty ? 'إنت الجاني' : 'إنت مش الجاني'}</p>`;
const cardHTML = c => c.card ? `${whoHTML(c)}${lateHTML(c.late || [])}<div class="text">${fmtCard(c.card)}</div>` : `${whoHTML(c)}${lateHTML((c.late || []).filter(Boolean))}
${c.crime ? `<h3>جريمتك (ماتقولهاش لحد)</h3><p>${esc(c.crime)}</p>` : ''}${c.help ? `<h3>موقفك من المحقق</h3><p>${esc(c.help)}</p>` : ''}${c.goal ? `<h3>هدفك الخاص</h3><p>${esc(c.goal)}</p>` : ''}<h3>${c.det ? 'ابدأ بـ' : 'دفاعك (قوله للناس)'}</h3><p>${esc(c.defense)}</p><h3>اللي تعرفه</h3><ul>${c.knows.map(k => `<li>${esc(k)}</li>`).join('')}</ul><h3>سرك الشخصي (خبيه)</h3><p>${esc(c.secret)}</p>${c.telling ? '<p class="bad">قول سرك دلوقتي للناس.</p>' : ''}`;
const ghostHTML = (out, words, unit) => out.length ? `<div class="card"><h2>اللي راحوا</h2><p>${out.map(esc).join('، ')}</p>${words.length ? `<h3>كلام الأرواح</h3>${words.map(x => `<div class="row"><span>${esc(unit)} ${ar(x.r)}، ${esc(x.n)}: <b>${esc(x.w)}</b></span></div>`).reverse().join('')}` : ''}</div>` : '';
const goneHTML = g => g && g.length ? `<div class="card"><p class="bad">خرج من اللعبة: ${g.map(esc).join('، ')}</p></div>` : '';
const hintsHTML = (h, w) => h.length ? `<div class="card"><h2>الأدلة</h2>${h.map((x, i) => `<div class="clue ${i === h.length - 1 ? 'last' : ''}"><p><b>${ar(i + 1)}.</b> <span>${esc(x)}</span>${i === h.length - 1 ? ' <span class="new">جديد</span>' : ''}</p>${w && w[i] && w[i][1] ? `<p class="why">${esc(w[i][1])}</p>` : ''}</div>`).reverse().join('')}</div>` : '<div class="card"><p class="mut">لسه مفيش أدلة.</p></div>';
const resultHTML = r => `<div class="card"><h2>${r.det ? (r.win ? 'المحقق حلّها صح!' : 'المحقق غلط') : r.win ? 'مسكتوها صح!' : 'التصويت طلع غلط'}</h2><p class="big">${r.answer.map(esc).join(' و')}</p><p>${esc(r.truth)}</p>${r.thief ? `<p><b>${esc(r.thief.label)}:</b> ${esc(r.thief.name)}. ${r.thief.win ? 'مسكتوه!' : 'ماحدش كشفه.'}</p>` : ''}<h3>${r.det ? 'قرار المحقق' : 'الأصوات'}</h3>${r.tally.map(t => `<div class="row"><span>${esc(t[0])}</span><b>${r.det ? (t[1] ? 'اتهمه' : '') : ar(t[1])}</b></div>`).join('')}</div>`;
const secretsHTML = r => (r.secrets || []).length ? `<div class="card"><h2>أسرار الكل</h2>${r.secrets.map(x => `<div class="clue"><p><b>${esc(x[0])}</b><br>${esc(x[1])}</p></div>`).join('')}</div>` : '';
const fullHTML = r => `<div class="card"><h2>القصة كاملة بالترتيب</h2>${realHTML(r.real) || `<p>${esc(r.truth)}</p>`}</div>`;

/* ================= الهوست ================= */
function Host() {
  let S = store.get('mm_host') || { phase: 'home' };
  let peer = null, retry = 0, dirty = false, page = null;
  const conns = new Map();                         // conn -> token
  const L = Object.assign({ edit: {}, hide: [] }, store.get('mm_cases'));   // تعديلات الهوست على موبايله
  const allCases = () => [...CASES.map(c => L.edit[c.id] || c), ...Object.values(L.edit).filter(c => !CASES.some(x => x.id === c.id))];
  // وضع "هلعب معاكم": موبايل الهوست بيعرض شاشة اللاعب العادية، ومابياخدش غير view بتاعه
  const canSelf = c => !window.MM_SOLO && detOf(c) < 0 && !c.codes;
  const listed = () => allCases().filter(c => !L.hide.includes(c.id) && !(c.secret && window.MM_SOLO));
  const selfOn = () => S.self && ['play', 'vote', 'reveal'].includes(S.phase);
  let ui = null;
  const mine = { open: true, seen: Infinity, close() {}, send: m => { if (ui && m.t === 'view') ui.got(m); } };
  const active = () => S.players.filter(p => !isOut(p));
  const isReady = p => p.rdy === S.hint;
  const half = n => n * 2 > (S.phase === 'vote' ? voters() : active()).length;
  function nextStep() { if (S.hint < kase().hints.length) S.hint++; else startVote(); }
  function startVote() { S.hot = null; S.players.forEach(p => { p.vote = null; p.th = null; }); S.phase = 'vote'; }
  function closeVote() {
    if (S.round === 1 && verdict() !== 'right') { S.players.forEach(p => p.vote = null); S.backup = true; S.round = 2; } else S.phase = 'reveal';
  }
  function autoRun() {
    if (!S.self) return;
    if (S.phase === 'play' && active().every(isReady)) nextStep();
    else if (S.phase === 'vote' && voters().every(p => p.vote)) closeVote();
  }
  const kase = () => allCases().find(c => c.id === S.caseId);
  const isOut = p => { const n = who(p).outAt; return !!n && S.hint >= n; };
  const det = () => detOf(kase()) >= 0;
  const voters = () => S.players.filter(p => !isOut(p) && (!det() || who(p).det));
  const telling = p => { const n = who(p).tell; return !!n && S.hint >= n; };
  // رسايل الروح السرية: المفتاح رقم الجولة (msg) أو كود الدليل (conf). مابتوصلش غير لما الهوست يبعت
  const msgOf = (r, k) => typeof k === 'number' ? (r.msg && r.msg[k - 1] ? `${unit()} ${ar(k)}: ${r.msg[k - 1]}` : '') : (r.conf || {})[k] || '';
  const unsent = () => [...Array(rnd()).keys()].map(i => i + 1).concat(S.found || []).filter(k => !(S.sent || []).includes(k) && S.players.some(p => msgOf(who(p), k)));
  const cardOf = p => { if (who(p).card) { const { name, job, card, guilty } = who(p); return { name, job, card, guilty, late: (S.sent || []).map(k => msgOf(who(p), k)).filter(Boolean).reverse() }; } const { name, job, secret, knows, defense, guilty, goal, late, crime, help, det } = who(p); return { name, job, secret, knows, defense, guilty, goal, crime, help, det, telling: telling(p), late: (late || []).slice(0, S.hint).filter(Boolean) }; };
  const save = () => store.set('mm_host', S);
  const online = p => p.tok && [...conns].some(([c, t]) => t === p.tok && c.open);
  const who = p => kase().roles[p.role];
  const options = () => { const c = kase(); return [...S.players.filter(p => !isOut(p) && !who(p).det).map(p => ({ id: 'r' + p.role, label: `${who(p).name} (${p.n})` })), ...extras(c)]; };
  const answers = () => kase().answers.filter(a => typeof a !== 'number' || S.players.some(p => p.role === a)).map(a => typeof a === 'number' ? 'r' + a : a);
  const tally = () => options().map(o => [o.label, voters().reduce((n, p) => n + ((p.vote || []).includes(o.id) ? who(p).weight || 1 : 0), 0), o.id]).sort((a, b) => b[1] - a[1]);
  const fits = v => det() ? v.length > 0 : v.length === answers().length;
  function verdict() {
    if (det()) { const v = (voters()[0] || {}).vote || []; return !v.length ? 'empty' : v.length === answers().length && v.every(x => answers().includes(x)) ? 'right' : 'wrong'; }
    const t = tally(), k = answers().length, top = t.slice(0, k);
    if (!top[k - 1][1]) return 'empty';
    if (t[k] && t[k][1] === top[k - 1][1]) return 'tie';
    return top.every(x => answers().includes(x[2])) ? 'right' : 'wrong';
  }
  const plays = i => (S.players || []).some(p => p.role === i);
  const coded = () => kase().codes ? kase().codes.filter(c => c.need == null || plays(c.need)) : null;
  // القصة الأصلية للهوست: real في القضايا العادية، events في قضايا الجولات. why: معنى كل دليل
  const real = () => kase().real || (kase().events || []).filter(e => e[2] == null || plays(e[2])).map(e => [e[0], e[1]]);
  const whys = () => coded() ? coded().map(c => [`${c.place}: ${c.text}`, (kase().why || {})[c.code] || '']) : kase().hints.map((h, i) => [h, (kase().why || [])[i] || '']);
  function useCode(raw, force) {
    const v = normCode(raw), c = (coded() || []).find(x => normCode(x.code) === v); S.found = S.found || [];
    if (!v) return 'اكتب الكود الأول.';
    if (!c) return 'الكود ده مش موجود. راجع الورقة.';
    if (S.found.includes(c.code)) return 'الدليل ده مفتوح خلاص.';
    if (!force && c.round > (S.rnd || 1)) return 'الكود ده لسه وقته ماجاش. احتفظ بالورقة.';
    S.found.push(c.code); return 'اتفتح للكل!';
  }
  // قضايا الجولات: S.paper = ورق حقيقي مستخبي، غير كده الهوست بيظهر أدلة الجولة للكل بزرار
  const rnd = () => S.rnd || 1;
  const show = () => (kase().show || []).slice(0, rnd());
  const now = () => (kase().show || [])[rnd() - 1] || {};
  const unit = () => kase().unit || 'الجولة';
  // show[].out: دور بيروح أول الجولة دي ويبقى روح. words: كلمة واحدة من كل روح في كل جولة
  const ghosts = () => show().map(x => x.out).filter(i => i != null && plays(i));
  const gone = () => show().map(x => x.out).filter(i => i != null).map(roleName).filter(Boolean);
  const ghostWords = () => (S.words || []).map(x => ({ r: x.r, n: roleName(x.i), w: x.w }));
  const banned = () => kase().roles.map(r => r.name).concat(S.players.map(p => p.n));
  const wordOk = w => w && w.length <= 20 && !/\s/.test(w) && !banned().some(b => b.length > 1 && w.includes(b));
  const roleName = i => { const p = S.players.find(q => q.role === i); return p ? `${who(p).name} (${p.n})` : ''; };
  const hots = () => { const x = now(), l = [].concat(x.hot == null ? [] : x.hot).filter(i => plays(i) && !ghosts().includes(i)); return l.length ? l : x.hotElse != null && plays(x.hotElse) ? [x.hotElse] : []; };
  // أدلة الجولة اللي لسه ماظهرتش للكل
  const hidden = () => (coded() || []).filter(c => c.round <= rnd() && !(S.found || []).includes(c.code));
  const thief = () => coded() && rnd() >= (kase().newsAt || 1) && S.players.some(p => p.role === kase().thief) ? 'r' + kase().thief : '';
  const thiefOpts = () => S.players.map(p => ({ id: 'r' + p.role, label: roleName(p.role) }));
  const thOk = t => !thief() || thiefOpts().some(o => o.id === t);
  function thiefResult() { if (!thief()) return null; const t = thiefOpts().map(o => [o.id, S.players.filter(p => p.th === o.id).length]).sort((a, b) => b[1] - a[1]); return { label: kase().thiefLabel || 'الحرامي', name: roleName(kase().thief), win: t[0][0] === thief() && t[0][1] > 0 && t[0][1] > (t[1] || [0, 0])[1] }; }
  const clues = w => (S.found || []).map(k => coded().find(c => c.code === k)).filter(Boolean).map(c => ({ r: c.round, p: S.paper ? c.code : c.place, t: c.text, ...(w ? { w: (kase().why || {})[c.code] } : {}) }));
  function hintList() { return coded() ? [] : [...kase().hints.slice(0, S.hint), ...(S.backup && kase().backup ? ['دليل احتياطي: ' + kase().backup] : [])]; }
  function result() { const o = options(); return { win: verdict() === 'right', answer: answers().map(a => o.find(x => x.id === a).label), truth: kase().truth, real: real(), why: whys(), thief: thiefResult(), det: det(), secrets: S.players.map(p => [`${who(p).name} (${p.n})`, who(p).secret]).filter(x => x[1]), tally: tally().map(x => x.slice(0, 2)) }; }

  // اللي بيتبعت للاعب: كارته هو بس
  function view(tok) {
    const v = { t: 'view', phase: S.phase };
    if (!S.players || S.phase === 'setup' || S.phase === 'home') return { ...v, phase: 'wait' };
    const me = S.players.findIndex(p => p.tok && p.tok === tok), p = S.players[me], c = kase();
    v.title = c.title; v.intro = c.intro; v.rule = c.rule;
    if (!p) { v.names = S.players.map((q, i) => ({ i, n: q.n, taken: !!q.tok })); return v; }
    v.name = p.n;
    if (S.phase === 'lobby') return v;
    v.card = cardOf(p); v.out = isOut(p); v.gone = S.players.filter(isOut).map(q => `${who(q).name} (${q.n})`); v.gid = S.gid; v.hints = hintList(); if (coded()) v.clues = clues();
    v.cast = S.players.map(q => `${who(q).name}، ${who(q).job} (${q.n})`);
    if (S.self) {
      v.host = mine.tok === tok;
      if (S.phase === 'play') { const w = active().filter(q => !isReady(q)); v.rdy = { me: isReady(p), n: active().length - w.length, of: active().length, wait: w.map(q => q.n), last: S.hint >= c.hints.length, first: !S.hint }; v.skip = v.host && w.length > 0 && half(v.rdy.n); }
      if (S.phase === 'vote') { v.voted = voters().filter(q => q.vote).length; v.votersN = voters().length; v.skip = v.host && v.voted < v.votersN && half(v.voted); }
      if (v.host) v.tools = { link: link(), people: S.players.map((q, i) => ({ i, n: q.n, on: online(q), me: q.tok === tok })) };
    }
    if (coded()) v.codes = { r: rnd(), of: kase().rounds.length, paper: !!S.paper, mem: show().map(x => x.mem).filter(Boolean), news: now().news || '', nt: kase().newsTitle, unit: unit(), out: gone(), ghost: ghosts().includes(p.role), words: ghostWords(), word: ghosts().includes(p.role) && !(S.words || []).some(x => x.r === rnd() && x.i === p.role), ban: kase().show && kase().show.some(x => x.out != null) ? banned() : [], hot: S.hot ? { name: S.hot.name, left: S.hot.end - Date.now() } : null, asks: (S.asks || []).map(x => ({ q: x.q, a: x.a })), ask: kase().show && !(S.asks || []).some(x => x.r === rnd()) };
    if (det()) v.det = who(p).det ? 'me' : (S.players.find(q => who(q).det) || {}).n;
    if (S.phase === 'vote') Object.assign(v, det() && !who(p).det ? {} : { options: options(), picks: det() ? 0 : answers().length, vote: p.vote, round: S.round, thief: thief() ? thiefOpts() : null, thiefQ: kase().thiefQ || 'مين الحرامي؟', thiefL: kase().thiefLabel || 'الحرامي', th: p.th });
    if (S.phase === 'reveal') v.result = result();
    return v;
  }
  const push = () => conns.forEach((tok, c) => { if (c.open) try { c.send(view(tok)); } catch {} });
  function change() { save(); push(); draw(); }

  let relays = [], relayCode = '', peerUp = false, peerMsg = '';
  const state = () => { if (S.solo) return; net(peerUp || relays.some(x => x.ready) ? '' : peerMsg || 'بنفتح الأوضة...'); };
  function attach(c) {
    c.on('data', m => onMsg(c, m));
    const gone = () => { if (conns.delete(c)) draw(true); };
    c.on('close', gone); c.on('error', gone);
  }
  function connect() {
    if (!S.code || S.solo) return;
    if (relayCode !== S.code) { relays.forEach(x => x.destroy()); relayCode = S.code; relays = BROKERS.map(u => relayHost(S.code, u, attach, state)); }
    else relays.forEach(x => x.check());
    if (window.MM_NOPEER) return state();
    if (peer && !peer.destroyed) { if (peer.disconnected) { try { peer.reconnect(); } catch {} } return; }
    clearTimeout(retry);
    state();
    const me = peer = new Peer(hostId(S.code), PEER_OPTS);
    me.on('open', () => { peerUp = true; peerMsg = ''; state(); });
    me.on('disconnected', () => { if (peer === me && !me.destroyed) { peerUp = false; peerMsg = 'النت قطع، بنرجع...'; state(); setTimeout(() => { if (peer === me) connect(); }, 2000); } });
    me.on('error', e => {
      if (e.type === 'peer-unavailable' || e.type === 'webrtc') return;
      if (peer !== me) return;
      peerUp = false; peerMsg = (e.type === 'unavailable-id' ? 'الأوضة مفتوحة في صفحة تانية أو لسه بتقفل. بنحاول تاني...' : 'مش عارفين نوصل لخدمة الاتصال. اتأكد من النت، بنحاول تاني...'); state();
      peer = null; me.destroy(); clearTimeout(retry); retry = setTimeout(connect, 3000);
    });
    me.on('connection', attach);
  }
  function onMsg(c, m) {
    if (!m || typeof m !== 'object' || typeof m.tok !== 'string' || m.tok.length < 16) return;
    c.seen = Date.now();
    const fresh = conns.get(c) !== m.tok;
    conns.set(c, m.tok);
    if (m.t === 'ping') { c.send({ t: 'pong' }); if (fresh) { c.send(view(m.tok)); draw(true); } return; }
    if (m.t === 'claim' && S.players) {
      const p = S.players[m.i];
      if (p && !p.tok && !S.players.some(q => q.tok === m.tok)) p.tok = m.tok;
    }
    if (m.t === 'code' && S.phase === 'play' && coded() && S.paper && S.players.some(q => q.tok === m.tok)) { const n = (S.found || []).length, msg = useCode(m.v); c.send({ t: 'code', msg, ok: S.found.length > n }); if (S.found.length > n) { save(); push(); draw(true); } return; }
    if ((m.t === 'word' || m.t === 'ask') && S.phase === 'play' && coded()) {
      const p = S.players.find(q => q.tok === m.tok), q = String(m.v || '').trim().slice(0, 140);
      const w = String(m.v || '').trim();
      if (p && m.t === 'word' && ghosts().includes(p.role) && wordOk(w) && !(S.words || []).some(x => x.r === rnd() && x.i === p.role)) (S.words = S.words || []).push({ r: rnd(), i: p.role, w });
      if (p && m.t === 'ask' && q && kase().show && !(S.asks || []).some(x => x.r === rnd())) (S.asks = S.asks || []).push({ r: rnd(), q, a: '' });
      save(); push(); draw(true); return;
    }
    if (m.t === 'vote' && S.phase === 'vote') {
      const p = S.players.find(q => q.tok === m.tok), ids = options().map(o => o.id);
      const v = Array.isArray(m.v) ? [...new Set(m.v)].filter(x => ids.includes(x)) : [];
      if (p && voters().includes(p) && fits(v) && thOk(m.th)) { p.vote = v; p.th = m.th; }
    }
    if (m.t === 'ready' && S.self && S.phase === 'play') { const p = S.players.find(q => q.tok === m.tok); if (p && !isOut(p) && m.v === S.hint) p.rdy = m.on ? S.hint : null; }
    if (S.self && ['ready', 'vote'].includes(m.t)) { autoRun(); save(); push(); draw(true); return; }
    save(); c.send(view(m.tok));
    if (m.t === 'claim') push();
    draw(true);
  }
  setInterval(() => { let d = false; conns.forEach((t, c) => { if (Date.now() - c.seen > 15000) { conns.delete(c); try { c.close(); } catch {} d = true; } }); if (d) draw(true); }, 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { connect(); wake(); } });
  window.addEventListener('online', connect);

  function deal() {
    const c = kase(), on = joinOrder(c).slice(0, S.players.length - minP(c));
    const pool = c.roles.map((r, i) => i).filter(i => !c.roles[i].opt || on.includes(i));
    for (let i = pool.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    S.players.forEach((p, i) => p.role = pool[i]);
  }

  const realBox = () => `<div class="card" data-k="events"><h2>القصة الأصلية (ليك إنت بس)</h2><p class="who g">${kase().answers.map(a => typeof a === 'number' ? kase().roles[a].name : (extras(kase()).find(e => e.id === a) || {}).label).map(esc).join(' و')}</p><p>${esc(kase().truth)}</p>${realHTML(real())}</div>`;
  const whyBox = () => `<div class="card"><h2>الأدلة كلها ومعناها (ليك إنت بس)</h2>${whys().map((x, i) => `<div class="clue"><p><b>${ar(i + 1)}.</b> ${esc(x[0])}</p>${x[1] ? `<p class="why">${esc(x[1])}</p>` : ''}</div>`).join('')}${kase().backup ? `<div class="clue"><p><b>الاحتياطي:</b> ${esc(kase().backup)}</p></div>` : ''}</div>`;
  const sheetBox = () => kase().sheet ? `<details class="card" data-k="sheet"><summary>ورقة الروح: ترد بإيه على الأسئلة</summary><ul>${kase().sheet.filter(t => !t.t || plays(t.need)).map(t => `<li>${esc(t.t || t)}</li>`).join('')}</ul></details>` : '';
  const tellBox = () => `<div class="card"><h2>القصة اللي الناس عارفاها</h2><p>${esc(kase().intro)}</p></div>${kase().rule ? `<details class="card" data-k="rule"><summary>${kase().codes ? 'قواعد القضية' : 'القاعدة الخاصة'}</summary><p class="full">${esc(kase().rule)}</p></details>` : ''}`;
  const storyTab = () => realBox() + whyBox() + sheetBox() + tellBox();
  const casts = () => `<div class="card"><h2>الكروت كلها</h2><p class="mut">ليك إنت بس. دوس على أي حد.</p>${S.players.map((p, i) => `<details data-k="c${i}"><summary>${esc(p.n)}: ${esc(who(p).name)} ${who(p).guilty ? '<span class="bad">(الجاني)</span>' : ''}</summary>${cardHTML({ ...who(p), late: [] })}${who(p).msg || (who(p).late || []).some(Boolean) ? `<h3>الأدلة السرية بتاعته</h3><ul>${who(p).msg ? kase().rounds.map((x, i) => i + 1).concat((coded() || []).map(c => c.code)).filter(k => msgOf(who(p), k)).map(k => `<li>${(S.sent || []).includes(k) ? '<b>وصلت.</b> ' : ''}${typeof k === 'number' ? '' : `لما ${k} يظهر: `}${esc(msgOf(who(p), k))}</li>`).join('') : who(p).late.map((x, n) => x ? `<li>مع الدليل ${ar(n + 1)}: ${esc(x)}</li>` : '').join('')}</ul>` : ''}</details>`).join('')}</div>`;
  const slips = () => `<details class="card" data-k="slips"><summary>${S.paper ? 'أماكن الورق' : 'اظهر دليل واحد لوحده'} (ليك إنت بس)</summary><p>${S.paper ? 'اكتب كل كود على ورقة وخبيها في مكانها قبل اللعب.' : 'لو عايز تظهر دليل واحد لوحده، دوس عليه من هنا.'}</p>${kase().rounds.map((n, i) => `<h3>الجولة ${ar(i + 1)}: ${esc(n)}</h3>${coded().filter(c => c.round === i + 1).map(c => `<div class="row"><span><b dir="ltr">${esc(c.code)}</b>: ${esc(c.place)}</span>${S.phase === 'play' ? ((S.found || []).includes(c.code) ? '<span class="ok">اتفتح</span>' : `<button class="alt sm" data-a="ucode" data-i="${esc(c.code)}">افتحه</button>`) : ''}</div>`).join('')}`).join('')}</details>`;
  let codeMsg = '';
  const sayBox = () => `<details class="card" data-k="say"><summary>اللي هتقوله للناس قبل اللعب</summary><h3>القصة</h3><p>${esc(kase().intro)}</p><h3>القواعد</h3><p class="full">${esc(kase().rule || '')}</p></details>`;
  const modeBox = () => kase().phoneOnly ? '' : `<div class="card"><h2>${S.paper ? 'الأدلة على ورق مستخبي' : 'كل اللعبة على الموبايل'}</h2><p>${S.paper ? 'هتخبي ' + ar(coded().length) + ' ورقة في الشقة، واللاعيبة يكتبوا الأكواد.' : 'مفيش ورق. في كل جولة بتظهر أدلة للكل، وبتبعت لكل واحد دليل سري.'}</p><button class="alt" data-a="mode">${S.paper ? 'خليها كلها على الموبايل' : 'عايز أخبي ورق حقيقي'}</button></div>${S.paper ? slips() : ''}`;
  const askHost = () => { const x = (S.asks || []).find(y => y.r === rnd()); return !x ? '<p class="mut">مستني سؤالهم. هيظهر هنا لوحده.</p>' : x.a ? `<p>${esc(x.q)} <b>${esc(x.a)}</b></p>` : `<p><b>${esc(x.q)}</b></p>${['أيوه', 'لأ', 'مش فاكر'].map(t => `<button class="alt" data-a="answer" data-i="${t}">${t}</button>`).join('')}<button class="alt" data-a="unask">السؤال ماينفعش، يسألوا تاني</button>`; };
  // شاشة الجولة: خطوات بالترتيب، واللي خلصت بيتعلم عليها
  const codeHost = () => { const r = rnd(), n = kase().rounds.length, x = now(), c = kase(); let k = 0;
    const step = (done, t, h) => `<li class="step ${done ? 'done' : ''}"><h3><span class="num">${done ? '✓' : ar(k + 1)}</span>${(k++, t)}</h3>${h}</li>`;
    const sec = c.roles.some(x => x.msg), asked = (S.asks || []).some(y => y.r === r && y.a);
    return `<div class="card"><h2>${esc(unit())} ${ar(r)} من ${ar(n)}</h2><p class="mut">امشي بالترتيب من فوق لتحت.</p><ol class="steps">
      ${x.news || x.mem ? step(false, 'اقرا للناس', `${x.news ? `<p><b>${esc(c.newsTitle || 'المفاجأة')}:</b> ${esc(x.news)}</p>` : ''}${x.mem ? `<p><b>بصوت الروح:</b> ${esc(x.mem)}</p>` : ''}`) : ''}
      ${S.paper ? step(!hidden().length, 'الورق المستخبي', `<p class="mut">اتفتح ${ar((S.found || []).length)} من ${ar(coded().length)}.</p>`) : step(!hidden().length, 'الأدلة اللي للكل', hidden().length ? `<button data-a="drop">اظهر أدلة ${esc(unit())} للكل (${ar(hidden().length)})</button>` : '<p class="mut">ظهرت عند الكل.</p>')}
      ${S.solo ? '<li class="step"><button class="alt" data-a="hints">وري الناس الأدلة</button></li>' : ''}
      ${sec ? step(!unsent().length, 'الأدلة السرية', unsent().length ? `<button data-a="sendm">ابعت لكل واحد دليله السري${unsent().includes(r) ? '' : ' الجديد'}</button>` : '<p class="mut">وصلت لكل واحد جوه كارته.</p>') : ''}
      ${step((S.hd || []).includes(r) && !S.hot, 'الكرسي الساخن', `${S.hot ? '<button class="alt" data-a="unhot">خلّص الكرسي الساخن</button>' : hots().map(i => `<button class="${(S.hd || []).includes(r) ? 'alt' : ''}" data-a="hot" data-i="${i}">حط ${esc(roleName(i))} على الكرسي الساخن</button>`).join('')}${kase().show ? `<details data-k="hot2"><summary>حد تاني</summary><p class="mut">خلي الناس ترفع إيديها، ودوس على اللي عليه أكتر إيدين.</p>${kase().roles.map((x, i) => plays(i) && !hots().includes(i) && !ghosts().includes(i) ? `<button class="alt" data-a="hot2" data-i="${i}">حط ${esc(roleName(i))} على الكرسي الساخن</button>` : '').join('')}</details>` : ''}`)}
      ${kase().show && !S.solo ? step(asked, 'سؤال الروح', askHost()) : ''}
      ${r < n ? step(false, `اقفل ${esc(unit())}`, `${x.night ? `<p><b>اقراها بالليل:</b> ${esc(x.night)}</p>` : ''}<button data-a="round">ابدأ ${esc(unit())} ${ar(r + 1)}</button>`) : step(false, 'التصويت', '<button class="red" data-a="vote">ابدأ التصويت</button>')}</ol>
      ${r < n ? '<details data-k="early"><summary>عايز تصوّتوا بدري؟</summary><button class="red" data-a="vote">ابدأ التصويت دلوقتي</button></details>' : ''}</div>${S.hot ? hotHTML(S.hot.name) : ''}${ghostHTML(gone(), ghostWords(), unit())}${S.paper ? codeBox(codeMsg) : ''}${(S.found || []).length ? cluesHTML(clues(true), unit(), r) : ''}${slips()}`; };
  const people = () => `<div class="card"><h2>اللاعيبة</h2>${S.players.map((p, i) => `<div class="row"><span>${esc(p.n)}</span><span class="${online(p) ? 'ok' : 'bad'}">${online(p) ? 'متصل' : p.tok ? 'فصل، بيرجع لوحده' : 'لسه مادخلش'}</span>${p.tok && p.tok !== mine.tok ? `<button class="alt sm" data-a="free" data-i="${i}">فك الاسم</button>` : ''}</div>`).join('')}</div>`;
  // حد كتبوا اسمه وماجاش: يتشال وتتوزع الأدوار على الموجودين
  const late = () => S.players.filter(p => !p.tok), canDrop = () => late().length > 0 && S.players.length - late().length >= minP(kase());
  const came = () => S.players.length - late().length;
  const dropBox = () => canDrop() ? `<div class="card"><p>لسه مادخلش: ${late().map(p => esc(p.n)).join('، ')}.</p><button class="alt" data-a="dropout">العب من غيرهم (${ar(came())} لاعيبة)</button></div>` : late().length && !S.self && counts().includes(came()) ? `<div class="card"><p>القضية دي ماتنفعش لـ ${ar(came())} بس.</p><button class="alt" data-a="fewer">اختار قضية لـ ${ar(came())} لاعيبة</button></div>` : '';
  const link = () => (window.MM_BASE || location.href.split('#')[0]) + '#r=' + S.code;
  const invite = () => { const q = qrcode(0, 'M'); q.addData(link()); q.make(); return `<div id="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><button class="alt" data-a="share">ابعت اللينك</button><div id="link"></div>`; };
  const passList = (label, done) => `<div class="card"><h2>لف الموبايل على اللاعيبة</h2>${S.players.map((p, i) => S.phase === 'vote' && !voters().includes(p) ? '' : `<div class="row"><span>${esc(p.n)}</span><span class="ok">${done(p) ? 'تم' : ''}</span><button class="alt sm" data-a="pass" data-i="${i}">${label}</button></div>`).join('')}</div>`;
  const passScreen = () => { const p = S.players[page.pass];
    if (page.step === 'cover') return `<h1>ادي الموبايل لـ ${esc(p.n)}</h1><div class="card"><p>محدش يبص غير ${esc(p.n)}.</p><button data-a="pshow">أنا ${esc(p.n)}، وريني</button></div>`;
    if (page.step === 'done') return '<h1>رجّع الموبايل للهوست</h1><div class="card"><p>الشاشة الجاية للهوست بس.</p><button data-a="pback">أنا الهوست</button></div>';
    if (S.phase === 'play') return `<div class="card">${cardHTML(cardOf(p))}</div><button data-a="phide">قريت، اخفي الكارت</button>`;
    const k = det() ? 9 : answers().length;
    return `<h1>${esc(p.n)}، ${det() ? 'قرارك' : 'صوّت'}</h1><div class="card"><h2>${det() ? 'اتهم واحد أو أكتر' : k > 1 ? `اختار ${ar(k)}` : 'مين الجاني؟'}</h2>${options().map(o => `<label class="pick"><input type="${k > 1 ? 'checkbox' : 'radio'}" name="sv" value="${o.id}">${esc(o.label)}</label>`).join('')}${thief() ? `<h2>${esc(kase().thiefQ || 'مين الحرامي؟')}</h2>${thiefOpts().map(o => `<label class="pick"><input type="radio" name="sth" value="${o.id}">${esc(o.label)}</label>`).join('')}` : ''}<p id="err" class="bad" role="alert"></p><button data-a="pvote">سجّل صوتي</button></div>`; };
  const secretNote = () => { const x = S.hint && S.players.filter(p => (who(p).late || [])[S.hint - 1]).map(p => p.n); return x && x.length ? `<div class="card"><p><b>معلومة سرية مع الدليل ده لـ: ${x.map(esc).join('، ')}.</b> ${S.solo ? 'اديله الموبايل يشوف كارته تاني.' : 'وصلت على موبايله لوحده.'}</p></div>` : ''; };
  const tellNote = () => { const x = S.hint ? S.players.filter(p => who(p).tell === S.hint) : []; return x.length ? `<div class="card"><p><b>وقت السر: ${x.map(p => esc(p.n)).join('، ')} لازم يقول سره للناس دلوقتي.</b> اديله الكلمة. السر الشخصي بس، مش الجريمة.</p></div>` : ''; };
  const hintScreen = () => `<h1>الأدلة</h1>${coded() ? memHTML(show().map(x => x.mem).filter(Boolean), now().news, kase().newsTitle) : ''}${coded() ? cluesHTML(clues(), unit(), rnd()) : hintsHTML(hintList())}<button data-a="back">رجوع لشاشة الهوست</button>`;
  const tail = '<button class="alt" data-a="rules">القواعد</button><button class="alt" data-a="new">غيّر القضية أو العدد</button>';

  const roles = () => `
      <details class="card" data-k="roles"><summary>توزيع الأدوار (عشوائي، وتقدر تغيره)</summary>${S.players.map((p, i) => `<label>${esc(p.n)}<select data-role="${i}">${kase().roles.map((r, j) => plays(j) ? `<option value="${j}" ${p.role === j ? 'selected' : ''}>${esc(r.name)}، ${esc(r.job)}${r.det ? ' (المحقق)' : r.guilty ? ' (الجاني)' : ''}</option>` : '').join('')}</select></label>`).join('')}<button class="alt" data-a="shuffle">وزّع عشوائي تاني</button></details>`;
  const startBox = () => '<p id="err" class="bad" role="alert"></p><button class="go" data-a="start">ابعت الكروت وابدأ</button>';
  const prep = () => `<details class="card" data-k="prep"><summary>القصة الأصلية (ليك إنت بس)</summary>${realBox()}</details>`;

  // الرئيسية: النوع، وبعده العدد، وبعده القضايا المقفولة على العدد ده
  const counts = () => [...new Set(listed().flatMap(c => c.roles.map((r, i) => i + 1).filter(n => fitsN(c, n))))].sort((a, b) => a - b);
  const isSpecial = c => c.level === 'خاص';
  const brief = t => { const m = t.split(/(?<=[.!؟])\s/); let s = m[0]; for (const x of m.slice(1)) { if ((s + x).length > 190) break; s += ' ' + x; } return s; };
  const meta = c => [c.kind === 'death' ? 'جريمة' : 'سرقة', detOf(c) >= 0 ? 'لاعب واحد محقق' : '', c.codes ? `${ar(c.rounds.length)} جولات` : `${ar(c.hints.length)} أدلة`].filter(Boolean).join('، ');
  const homeCard = c => `<div class="card game"><h3>${esc(c.title)}</h3><p class="mut">${meta(c)}</p>${c.secret ? '<p class="ok">إنت كمان بتلعب، ومحدش يعرف الحل</p>' : ''}${c.tag ? `<p class="ok">${esc(c.tag)}</p>` : ''}<p>${esc(c.hook || brief(c.intro))}</p><button data-a="case" data-i="${c.id}">العب دي</button></div>`;
  const chip = (a, i, t, on) => `<button class="chip" data-a="${a}" data-i="${i}" aria-pressed="${!!on}">${t}</button>`;
  const games = () => { const sp = S.cat === 'special', l = listed().filter(c => isSpecial(c) === sp && fitsN(c, S.n)); if (!l.length) return '<div class="card"><p>مفيش قضايا للعدد ده هنا. جرب النوع التاني.</p></div>';
    return sp ? `<h2>قضايا خاصة لـ ${ar(S.n)} لاعيبة</h2>${l.map(homeCard).join('')}` : ['سهل', 'متوسط', 'صعب'].map(v => { const x = l.filter(c => c.level === v); return x.length ? `<h2>${v}، لـ ${ar(S.n)} لاعيبة</h2>${x.map(homeCard).join('')}` : ''; }).join(''); };
  const tabs = ['now', 'story', 'cards', 'people'], htab = () => tabs.includes(tab) ? tab : 'now';
  const peopleTab = () => `${S.solo ? '' : people()}${S.solo ? '' : `<div class="card"><h2>QR لحد فصل أو اتأخر</h2>${invite()}</div>`}${tail}`;
  let tab = 'now', shownAt = '';
  const screens = {
    home: () => `<h1>مين الجاني؟</h1><div class="card"><h2>نوع القضية</h2><div class="chips two">${chip('cat', 'normal', 'عادية', S.cat === 'normal')}${chip('cat', 'special', 'خاصة', S.cat === 'special')}</div><p class="mut">${S.cat === 'special' ? 'كل قضية ليها قاعدة مختلفة.' : 'سهل، متوسط، صعب. نفس القواعد دايماً.'}</p><h2>عدد اللاعيبة</h2><p class="mut">ماتعدش نفسك لو إنت الهوست.</p><div class="chips">${counts().map(n => chip('num', n, ar(n), S.n === n)).join('')}</div></div>
      ${S.cat && S.n ? games() : '<p>اختار النوع والعدد، والقضايا هتظهر هنا.</p>'}<button class="alt" data-a="rules">القواعد</button><button class="alt" data-a="manage">عدّل أو زوّد أو شيل قضايا</button>`,
    setup: () => { const c = kase(); return `<h1>${esc(c.title)}</h1><div class="card"><p class="mut">${esc(c.level)}، ${meta(c)}</p><p>${esc(c.hook || c.intro)}</p>${c.rule && !c.codes ? `<p><b>القاعدة الخاصة:</b> ${esc(c.rule)}</p>` : ''}</div><div class="card"><h2>اكتب ${ar(S.n)} أسماء</h2><p class="mut">${c.secret ? 'اكتب اسمك إنت في أول خانة.' : 'ماتكتبش اسمك، إنت الهوست.'}</p>
      ${Array.from({ length: S.n }, (_, i) => `<input data-n="${i}" maxlength="24" autocomplete="off" aria-label="لاعب ${ar(i + 1)}" placeholder="لاعب ${ar(i + 1)}" value="${esc((S.names || [])[i] || '')}">`).join('')}
      ${!c.secret && canSelf(c) ? `<label class="pick"><input type="checkbox" data-self ${S.wantSelf ? 'checked' : ''}><span>أنا واحد من الـ${ar(S.n)} ومش عايز أشوف الحل. اسمي في أول خانة.</span></label>` : ''}
      <p id="err" class="bad" role="alert"></p><button data-a="open">افتح الأوضة</button><button class="alt" data-a="home">رجوع للقضايا</button></div>`; },
    lobby: () => S.self ? `<h1>${esc(kase().title)}</h1><div class="card"><h2>صوّروا الـ QR</h2><p>كل واحد يفتح اللينك ويدوس على اسمه. إنت دخلت خلاص باسم ${esc(S.players[0].n)}. ماتقفلش الصفحة دي طول اللعب.</p>${invite()}</div>${people()}${dropBox()}<div class="card"><p>الأدوار هتتوزع في السر، ومحدش هيشوف الحل، ولا إنت.</p><p id="err" class="bad" role="alert"></p><button data-a="start" ${S.players.every(p => p.tok) ? '' : 'disabled'}>${S.players.every(p => p.tok) ? 'وزّع الكروت وابدأ' : 'مستنيين الكل يدخل'}</button></div><div class="card"><h2>القصة</h2><p>${esc(kase().intro)}</p></div>${ruleHTML(kase().rule)}${tail}` : `<h1>${esc(kase().title)}</h1><div class="card"><h2>صوّروا الـ QR</h2><p>كل واحد يفتح اللينك ويدوس على اسمه. ماتقفلش الصفحة دي طول اللعب.</p>${invite()}</div>${people()}${dropBox()}${startBox()}${prep()}${coded() ? sayBox() + modeBox() : ''}${roles()}<button class="alt" data-a="solo">نلعب على موبايل واحد بدل الـ QR</button>${tail}`,
    slobby: () => `<h1>${esc(kase().title)}</h1><div class="card"><h2>القصة</h2><p>اقراها للناس بصوت عالي.</p><p>${esc(kase().intro)}</p></div>${ruleHTML(kase().rule)}${startBox()}${prep()}${coded() ? modeBox() : ''}${roles()}${tail}`,
    play: () => { const h = kase().hints, next = S.hint < h.length;
      const nowTab = coded() ? codeHost() : `<div class="card">${next ? `<h2>الدليل الجاي (${ar(S.hint + 1)} من ${ar(h.length)})</h2><p>${esc(h[S.hint])}</p>${whys()[S.hint][1] ? `<p class="why">${esc(whys()[S.hint][1])}</p>` : ''}<button data-a="hint">ابعته للكل</button>` : '<h2>الأدلة خلصت</h2>'}${S.solo && S.hint ? '<button class="alt" data-a="hints">اعرض الأدلة للناس</button>' : ''}<button class="${next ? 'alt' : 'red'}" data-a="vote">${det() ? 'المحقق يقرر' : 'ابدأ التصويت'}</button></div>`;
      return `<h1>${esc(kase().title)}</h1>` + tabsHTML([
        ['now', coded() ? esc(unit()) : 'الأدلة', false, `${nowTab}${tellNote()}${secretNote()}${S.solo ? passList('وريه كارته', p => p.saw) : ''}${goneHTML(S.players.filter(isOut).map(p => `${who(p).name} (${p.n})`))}${hintsHTML(hintList(), whys())}`],
        ['story', 'القصة', false, storyTab()], ['cards', 'الكروت', false, casts()], ['people', 'اللاعيبة', false, peopleTab()]], htab()); },
    vote: () => { const o = options(), n = voters().filter(p => p.vote).length, v = verdict(), all = n === voters().length;
      return `<h1>التصويت</h1>` + tabsHTML([['now', 'التصويت', false, `<div class="card"><h2>${det() ? 'المحقق بيقرر' : `صوّت ${ar(n)} من ${ar(voters().length)}`}</h2>${voters().map(p => `<div class="row"><span>${esc(p.n)}${who(p).weight > 1 ? ' (صوته بصوتين)' : ''}</span><span>${p.vote ? p.vote.map(x => esc(o.find(y => y.id === x).label)).join(' + ') + (p.th && thief() ? `، و${kase().thiefLabel || 'الحرامي'}: ` + esc((thiefOpts().find(y => y.id === p.th) || {}).label || '') : '') : '<span class="mut">لسه</span>'}</span></div>`).join('')}
      ${n ? `<p><b>${{ right: 'التصويت لحد دلوقتي صح.', wrong: 'التصويت لحد دلوقتي غلط.', tie: 'لحد دلوقتي تعادل.', empty: '' }[v]}</b> (إنت بس اللي شايف ده)</p>` : ''}
      ${!coded() && S.round === 1 && n && v !== 'right' ? `<button class="alt" data-a="revote">${kase().backup ? 'دليل احتياطي وإعادة تصويت' : 'إعادة تصويت'}</button>` : ''}<button class="red" data-a="reveal" ${n ? '' : 'disabled'}>${all ? 'اكشف الحقيقة' : 'اقفل التصويت واكشف الحقيقة'}</button></div>${S.solo ? passList('خليه يصوّت', p => p.vote) : ''}`], ['story', 'القصة', false, storyTab()], ['cards', 'الكروت', false, casts()], ['people', 'اللاعيبة', false, peopleTab()]], htab()); },
    reveal: () => { const r = result(); return `<h1>الحقيقة</h1>` + tabsHTML([['now', 'الحل', false, resultHTML(r) + '<button data-a="new">قضية جديدة بنفس الناس</button>'], ['story', 'القصة كاملة', false, fullHTML(r) + secretsHTML(r)], ['cards', 'الأدلة', false, whyHTML(r.why)], ['people', 'الكروت', false, casts() + tail]], htab()); }
  };
  function draw(soft) {
    if (selfOn() && !(page && (page === 'manage' || page.edit))) {
      page = null;
      if (!ui) { ui = Player('', m => onMsg(mine, { ...m, tok: mine.tok })); $('#app').innerHTML = ''; }
      ui.got(view(mine.tok)); return;
    }
    if (soft && (page || S.phase === 'home' || S.phase === 'setup')) return;
    if (soft && document.activeElement && (document.activeElement.tagName === 'SELECT' || document.activeElement.matches('[data-code]'))) { dirty = true; return; }
    dirty = false;
    const open = [...document.querySelectorAll('details[open]')].map(d => d.dataset.k);
    $('#app').innerHTML = page === 'rules' ? RULES + '<button data-a="back">رجوع</button>' : page === 'hints' ? hintScreen() : page === 'manage' ? manage() : page && page.edit ? editor() : page ? passScreen() : screens[S.solo && S.phase === 'lobby' ? 'slobby' : S.phase]();
    document.querySelectorAll('details').forEach(d => d.open = open.includes(d.dataset.k));
    const at = [S.phase, page && (page.pass != null ? page.step + page.pass : typeof page), tab, S.phase === 'play' ? rnd() : 0, S.caseId].join(); if (!soft && at !== shownAt) scrollTo(0, 0); shownAt = at;
  }
  /* ---- محرر القضايا ---- */
  const manage = () => `<h1>القضايا</h1><p>التعديلات بتتحفظ على الموبايل ده بس.</p><button data-a="ednew">قضية جديدة</button>
    ${allCases().filter(c => !(c.secret && window.MM_SOLO)).map(c => { const own = !CASES.some(x => x.id === c.id), hid = L.hide.includes(c.id); return `<div class="card"><h2>${esc(c.title)}</h2><p class="mut">${own ? 'قضيتك' : L.edit[c.id] ? 'متعدلة' : 'أصلية'}${hid ? '، متشالة من القايمة' : ''}</p>
      ${c.secret ? '<p class="mut">مقفولة عشان ماتشوفش الحل.</p>' : `<button class="alt" data-a="ed" data-i="${c.id}">عدّل</button>`}${own ? `<button class="red" data-a="eddel" data-i="${c.id}">امسحها خالص</button>` : `<button class="alt" data-a="edhide" data-i="${c.id}">${hid ? 'رجّعها للقايمة' : 'شيلها من القايمة'}</button>${L.edit[c.id] ? `<button class="alt" data-a="edreset" data-i="${c.id}">رجّع الأصلية</button>` : ''}`}</div>`; }).join('')}<button data-a="back">رجوع</button>`;
  const fld = (l, k, v, rows) => `<label>${l}${rows ? `<textarea data-e="${k}" rows="${rows}">${esc(v || '')}</textarea>` : `<input data-e="${k}" value="${esc(v || '')}">`}</label>`;
  const chk = (l, k, v) => `<label class="pick"><input type="checkbox" data-e="${k}" ${v ? 'checked' : ''}>${l}</label>`;
  const sel = (l, k, v, o) => `<label>${l}<select data-e="${k}">${o.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  const editor = () => { const c = page.edit, sp = c.answers.find(a => typeof a !== 'number') || ''; return `<h1>${c.title ? esc(c.title) : 'قضية جديدة'}</h1>
    <div class="card">${fld('اسم القضية', 'title', c.title)}${sel('الصعوبة', 'level', c.level, ['سهل', 'متوسط', 'صعب', 'خاص'].map(x => [x, x]))}${sel('النوع', 'kind', c.kind, [['death', 'جريمة موت'], ['theft', 'سرقة']])}${fld('القصة (الكل بيقراها)', 'intro', c.intro, 5)}${fld('قاعدة خاصة للكل (اختياري)', 'rule', c.rule, 3)}</div>
    <div class="card"><h2>الشخصيات</h2>${c.roles.map((x, i) => `<details data-k="er${i}"><summary>${ar(i + 1)}. ${esc(x.name || 'شخصية جديدة')}${x.guilty ? ' (الجاني)' : ''}</summary>${fld('الاسم', `r${i}.name`, x.name)}${fld('شغله أو علاقته', `r${i}.job`, x.job)}${chk('هو الجاني', `r${i}.guilty`, x.guilty)}${x.card != null ? fld('الكارت كله', `r${i}.card`, x.card, 14) : `${fld('سره الشخصي (مش الجريمة)', `r${i}.secret`, x.secret, 3)}${fld('الجريمة، لو هو الجاني', `r${i}.crime`, x.crime, 2)}${fld('اللي يعرفه (كل معلومة في سطر)', `r${i}.knows`, x.knows.join('\n'), 4)}${fld('دفاعه', `r${i}.defense`, x.defense, 2)}${chk('دور إضافي، يتشال لو العدد قليل', `r${i}.opt`, x.opt)}
      <details data-k="es${i}"><summary>قواعد خاصة للدور ده (اختياري)</summary>${fld('هدف خاص', `r${i}.goal`, x.goal, 2)}${sel('لازم يقول سره', `r${i}.tell`, x.tell || '', [['', 'لو حد واجهه بس'], ...c.hints.map((h, n) => [n + 1, 'بعد الدليل ' + ar(n + 1)])])}${chk('هو المحقق (هو لوحده اللي بيقرر)', `r${i}.det`, x.det)}${fld('موقفه من المحقق', `r${i}.help`, x.help, 2)}${chk('صوته بصوتين', `r${i}.weight`, x.weight > 1)}${sel('يخرج من اللعبة', `r${i}.outAt`, x.outAt || '', [['', 'لأ'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, 'بعد الدليل ' + ar(n)])])}${fld('معلومات سرية: سطر لكل دليل بالترتيب، وسيب السطر فاضي لو مفيش', `r${i}.late`, (x.late || []).join('\n'), 4)}</details>`}
      <button class="red" data-a="edrdel" data-i="${i}">امسح الشخصية</button></details>`).join('')}<button class="alt" data-a="edradd">زوّد شخصية</button></div>
    <div class="card"><h2>الأدلة والحل</h2>${c.codes ? fld('الأكواد: كل واحد في سطر (كود | جولة | مكان | الدليل)', 'codes', c.codes.map(x => [x.code, x.round, x.place, x.text].join(' | ')).join('\n'), 14) : fld('الأدلة (كل دليل في سطر، بالترتيب)', 'hints', c.hints.join('\n'), 7)}${fld('الدليل الاحتياطي', 'backup', c.backup, 2)}${sel('لو الحل مش شخص', 'sp', sp, [['', 'الحل شخص من فوق'], ['suicide', 'انتحار'], ['accident', 'حادثة'], ['none', 'مفيش حرامي'], ...(c.extra || []).map(e => [e.id, e.label])])}${fld('الحقيقة (بتظهر في الآخر)', 'truth', c.truth, 4)}</div>
    <p id="err" class="card bad" role="alert" hidden></p><button data-a="edsave">احفظ القضية</button><button class="alt" data-a="edcopy">انسخ القضية كنص</button><div id="copy"></div><button class="alt" data-a="edcancel">الغي التعديل</button>`; };
  const lines = (t, keep) => { const a = t.split('\n').map(x => x.trim()); if (!keep) return a.filter(Boolean); while (a.length && !a[a.length - 1]) a.pop(); return a; };
  function readForm() {
    const c = page.edit, g = k => { const e = document.querySelector(`[data-e="${k}"]`); return e.type === 'checkbox' ? e.checked : e.value.trim(); };
    ['title', 'level', 'kind', 'intro', 'rule', 'backup', 'truth'].forEach(k => c[k] = g(k)); if (c.codes) c.codes = lines(g('codes')).map(l => { const [code, round, place, ...t] = l.split('|').map(y => y.trim()); return { code, round: Math.min(Math.max(+round || 1, 1), c.rounds.length), place: place || '', text: t.join(' | '), ...(((c.codes || []).find(o => o.code === code) || {}).need != null ? { need: c.codes.find(o => o.code === code).need } : {}) }; }); else c.hints = lines(g('hints'));
    c.roles.forEach((x, i) => { const f = k => g(`r${i}.${k}`); if (x.card != null) { ['name', 'job', 'guilty', 'card'].forEach(k => x[k] = f(k)); return; } ['name', 'job', 'secret', 'defense', 'goal', 'guilty', 'opt', 'crime', 'help', 'det'].forEach(k => x[k] = f(k)); x.knows = lines(f('knows')); x.late = lines(document.querySelector(`[data-e="r${i}.late"]`).value, true); x.weight = f('weight') ? 2 : 1; x.outAt = +f('outAt') || 0; x.tell = +f('tell') || 0; });
    const sp = g('sp'); c.answers = [...c.roles.map((x, i) => x.guilty ? i : -1).filter(i => i >= 0), ...(sp ? [sp] : [])]; return c;
  }
  function problem(c) {
    const g = c.roles.filter(x => x.guilty), sp = c.answers.find(a => typeof a !== 'number');
    if (!c.title || !c.intro) return 'اكتب اسم القضية والقصة.';
    if (c.roles.some(x => !x.name || !(x.secret || x.card))) return 'كل شخصية لازم يبقى ليها اسم وسر.';
    if (minP(c) < 3) return 'لازم ٣ شخصيات أساسية على الأقل.';
    if (!g.length && !sp) return 'علّم على الجاني، أو اختار حل مش شخص.';
    if (g.length && sp) return 'اختار جاني، أو حل مش شخص. مش الاتنين.';
    if (sp && !extras(c).some(e => e.id === sp)) return 'الحل ده مش مناسب لنوع القضية.';
    if (g.length && g.every(x => x.opt)) return 'لازم جاني واحد على الأقل مايبقاش دور إضافي.';
    if (c.roles.filter(x => x.det).length > 1 || c.roles.some(x => x.det && (x.guilty || x.opt))) return 'المحقق واحد بس، وماينفعش يبقى الجاني أو دور إضافي.';
    if (g.some(x => x.outAt)) return 'الجاني ماينفعش يخرج من اللعبة.';
    if (c.codes) { if (!c.truth || !c.codes.length || c.codes.some(x => !normCode(x.code) || !x.text) || new Set(c.codes.map(x => normCode(x.code))).size < c.codes.length) return 'كل كود لازم يبقى مختلف وليه نص، ولازم تكتب الحقيقة.'; }
    else if (!c.hints.length || !c.backup || !c.truth) return 'اكتب دليل واحد على الأقل، والدليل الاحتياطي، والحقيقة.';
  }
  const blank = () => ({ name: '', job: '', secret: '', knows: [], defense: '' });
  const keepL = () => store.set('mm_cases', L);
  const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); };
  const sure = b => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'متأكد؟ دوس تاني'; return false; };
  const joinMine = () => { mine.tok = S.selfTok; conns.set(mine, mine.tok); };
  const acts = {
    rules() { page = 'rules'; draw(); }, back() { page = null; draw(); },
    home() { S.phase = 'home'; change(); },
    tab(i) { tab = i; draw(); },
    cat(i) { S.cat = i; change(); }, num(i) { S.n = +i; change(); },
    fewer() { S.names = S.players.filter(p => p.tok).map(p => p.n); S.n = S.names.length; S.cat = isSpecial(kase()) ? 'special' : 'normal'; S.phase = 'home'; change(); },
    case(i) { S.caseId = i; if (!fitsN(kase(), S.n)) S.n = minP(kase()); S.phase = 'setup'; change(); },
    open() {
      const names = [...document.querySelectorAll('[data-n]')].map(x => x.value.trim()); S.names = names;
      const list = names.filter(Boolean), c = kase();
      if (list.length < S.n) return $('#err').textContent = `القضية دي مقفولة على ${ar(S.n)} لاعيبة. اكتب كل الأسماء، أو ارجع وغيّر العدد.`;
      if (new Set(list).size < list.length) return $('#err').textContent = 'في اسمين زي بعض. غيّر واحد فيهم.';
      const old = S.players || [];
      S.players = list.map(n => ({ n, tok: (old.find(p => p.n === n) || {}).tok || null }));
      S.code = S.code || rid(10); S.phase = 'lobby'; S.hint = 0; S.found = []; S.rnd = 1; S.asks = []; S.sent = []; S.words = []; S.hd = []; tab = 'now'; S.hot = null; codeMsg = ''; S.backup = false; S.round = 1; S.gid = rid(6); S.solo = !!window.MM_SOLO;
      const box = $('[data-self]'); if (box) S.wantSelf = box.checked;
      S.self = !!(c.secret || (canSelf(c) && S.wantSelf)); conns.delete(mine);
      S.players.forEach(p => { if (p.tok && p.tok === S.selfTok) p.tok = null; });
      if (S.self) { S.selfTok = S.selfTok || rid(24); joinMine(); S.players[0].tok = S.selfTok; }
      deal(); change(); connect(); wake();
    },
    manage() { page = 'manage'; draw(); },
    ednew() { page = { edit: { id: 'u' + rid(8), title: '', level: 'سهل', kind: 'death', intro: '', roles: [blank(), blank(), blank(), blank()], hints: [], backup: '', truth: '', answers: [] } }; draw(); },
    ed(i) { page = { edit: JSON.parse(JSON.stringify(allCases().find(c => c.id === i))) }; draw(); },
    edradd() { const c = readForm(); c.roles.push(c.codes ? { name: '', job: '', card: '' } : blank()); redraw(); },
    edrdel(i, b) { if (sure(b)) { const c = readForm(), sp = c.answers.filter(a => typeof a !== 'number'); c.roles.splice(i, 1); c.answers = [...c.roles.map((x, j) => x.guilty ? j : -1).filter(j => j >= 0), ...sp]; redraw(); } },
    edsave() { const c = readForm(), e = problem(c); if (e) { $('#err').hidden = false; $('#err').textContent = e; return; } L.edit[c.id] = c; keepL(); page = 'manage'; draw(); },
    edcancel(i, b) { if (sure(b)) { page = 'manage'; draw(); } },
    edhide(i) { L.hide = L.hide.includes(i) ? L.hide.filter(x => x !== i) : [...L.hide, i]; keepL(); redraw(); },
    eddel(i, b) { if (sure(b)) { delete L.edit[i]; keepL(); redraw(); } },
    edreset(i, b) { if (sure(b)) { delete L.edit[i]; keepL(); redraw(); } },
    async edcopy(i, b) { const t = JSON.stringify(readForm(), null, 1); try { await navigator.clipboard.writeText(t); b.textContent = 'اتنسخت'; } catch { $('#copy').innerHTML = `<textarea readonly rows="6" aria-label="نص القضية">${esc(t)}</textarea>`; } },
    code() { codeMsg = useCode($('[data-code]').value); change(); },
    ucode(i, b) { if (sure(b)) { codeMsg = useCode(i, true); change(); } },
    round() { tab = 'now'; S.rnd = Math.min(rnd() + 1, kase().rounds.length); S.hot = null; change(); },
    mode() { S.paper = !S.paper; change(); },
    hot(i) { hotEnd = Date.now() + 120000; S.hot = { name: roleName(+i), end: hotEnd }; S.hd = (S.hd || []).concat(rnd()); change(); },
    hot2(i) { acts.hot(i); },
    drop() { S.found = (S.found || []).concat(hidden().map(c => c.code)); change(); },
    sendm() { S.sent = (S.sent || []).concat(unsent()); change(); },
    unhot() { S.hot = null; change(); },
    answer(i) { const x = (S.asks || []).find(y => y.r === rnd()); if (x) x.a = i; change(); },
    unask() { S.asks = (S.asks || []).filter(y => y.r !== rnd()); change(); },
    solo() { S.solo = true; change(); relays.forEach(x => x.destroy()); relays = []; relayCode = ''; peerUp = false; if (peer) { const p = peer; peer = null; p.destroy(); } net(''); },
    hints() { page = 'hints'; draw(); },
    pass(i) { page = { pass: +i, step: 'cover' }; draw(); },
    pshow() { page.step = 'show'; draw(); },
    phide() { S.players[page.pass].saw = true; page.step = 'done'; save(); draw(); },
    pvote() { const v = [...document.querySelectorAll('[name=sv]:checked')].map(x => x.value), k = det() ? 1 : answers().length;
      if (!fits(v)) return $('#err').textContent = k > 1 ? `لازم تختار ${ar(k)} بالظبط.` : 'اختار واحد الأول.';
      const th = ($('[name=sth]:checked') || {}).value; if (!thOk(th)) return $('#err').textContent = 'لسه السؤال التاني: ' + (kase().thiefQ || 'مين الحرامي؟');
      S.players[page.pass].vote = v; S.players[page.pass].th = th; page.step = 'done'; save(); draw(); },
    pback() { page = null; draw(); },
    shuffle() { deal(); change(); },
    dropout() { if (!canDrop()) return; S.players = S.players.filter(p => p.tok); S.names = S.players.map(p => p.n); S.n = S.players.length; deal(); change(); },
    start() {
      const used = S.players.map(p => p.role), c = kase();
      if (new Set(used).size < used.length) return $('#err').textContent = 'في اتنين واخدين نفس الدور.';
      if (c.roles.some((r, i) => !r.opt && !used.includes(i))) return $('#err').textContent = 'في دور أساسي مش متوزع: ' + c.roles.filter((r, i) => !r.opt && !used.includes(i)).map(r => r.name).join('، ');
      S.phase = 'play'; tab = 'now'; change();
    },
    hint() { if (S.hint < kase().hints.length) { S.hint++; S.players.forEach(p => { if ((who(p).late || [])[S.hint - 1] || who(p).tell === S.hint) p.saw = false; }); change(); } },
    vote() { startVote(); tab = 'now'; change(); },
    skip() { if (S.phase === 'play') nextStep(); else if (S.phase === 'vote') closeVote(); change(); },
    revote() { S.players.forEach(p => { p.vote = null; p.th = null; }); S.backup = true; S.round = 2; change(); },
    reveal() { S.phase = 'reveal'; tab = 'now'; change(); },
    free(i, b) { if (sure(b)) { S.players[i].tok = null; change(); } },
    new(i, b) { if (S.phase === 'reveal' || sure(b)) { if (ui) { ui.stop(); ui = null; } S.names = S.players.map(p => p.n); S.n = S.n || S.names.length; S.phase = 'home'; change(); } },
    async share() { const url = link(); try { if (navigator.share) await navigator.share({ title: 'مين الجاني؟', url }); else { await navigator.clipboard.writeText(url); net('اللينك اتنسخ'); setTimeout(() => net(''), 2000); } } catch (e) { if (e.name !== 'AbortError') $('#link').innerHTML = `<input readonly aria-label="اللينك" value="${esc(url)}">`; } }
  };
  $('#app').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && (!ui || b.dataset.h)) acts[b.dataset.a](b.dataset.i, b); });
  $('#app').addEventListener('change', e => { if (e.target.dataset.role) { const p = S.players[e.target.dataset.role], v = +e.target.value, q = S.players.find(x => x !== p && x.role === v); if (q) q.role = p.role; p.role = v; save(); document.querySelectorAll('[data-role]').forEach((x, i) => x.value = S.players[i].role); $('#err').textContent = ''; } });
  $('#app').addEventListener('focusout', () => setTimeout(() => dirty && draw(true), 50));
  // قضية اتشالت أو اتغيرت من نسخة قديمة: ارجع للرئيسية بنفس الأسماء
  if (S.phase !== 'home' && (!kase() || (S.phase !== 'setup' && (S.players || []).some(p => !kase().roles[p.role])))) { S.names = (S.players || []).map(p => p.n); S.phase = 'home'; S.self = false; save(); }
  S.cat = S.cat || 'normal';
  if (S.hot) hotEnd = S.hot.end;
  if (S.self) joinMine();
  draw(); connect(); if (S.code) wake();
}

/* ================= اللاعب ================= */
// local: شاشة لاعب على موبايل الهوست نفسه، من غير اتصال
function Player(code, local) {
  const key = 'mm_tok_' + code, tok = local ? '' : store.get(key) || rid(24); if (!local) store.set(key, tok);
  const off = new AbortController();
  const born = Date.now(); let codeMsg = '', th = '';
  let peer, conn, links = [], seen = 0, started = 0, V = null, shown = false, lateSeen = 0, page = null, picks = [], last = '', tab = 'now', clueSeen = 0;
  const say = m => { if (local) { local(m); return true; } try { if (conn && conn.open) { conn.send({ ...m, tok }); return true; } } catch {} net('مش متصل دلوقتي، استنى ثانية وجرب تاني'); return false; };
  function connect() {
    started = Date.now(); links.forEach(x => x.destroy()); links = []; conn = null; if (peer) { const p = peer; peer = null; p.destroy(); }
    net(V ? 'الاتصال قطع، بنرجعك...' : 'بنوصلك بالأوضة...');
    const mine = started;
    // أول طريق يرد هو اللي بنستخدمه: مباشر أو عن طريق سيرفر وسيط
    const use = c => {
      c.on('data', m => { if (started !== mine) return; if (!conn || !conn.open) conn = c; if (c !== conn) return; seen = Date.now(); net(''); if (m.t === 'view') got(m); if (m.t === 'code') { codeMsg = String(m.msg); const i = $('[data-code]'); if (m.ok && i) i.value = ''; draw(); } });
      c.on('close', () => { if (c === conn) { conn = null; seen = 0; } });
    };
    const hello = c => c.send({ t: 'ping', tok });
    links = BROKERS.map(u => relayJoin(code, u, c => { use(c); hello(c); }));
    if (window.MM_NOPEER) return;
    const me = peer = new Peer(PEER_OPTS);
    me.on('open', () => { if (peer !== me) return; const c = me.connect(hostId(code), { reliable: true }); use(c); c.on('open', () => hello(c)); });
    me.on('error', e => { if (peer !== me || (conn && conn.open)) return; if (!BROKERS.length) seen = 0; net(e.type === 'peer-unavailable' ? 'بندور على أوضة الهوست... خليك هنا، هندخلك لوحدنا.' : 'بنحاول نوصلك من طريق تاني...'); });
  }
  if (!local) setInterval(() => {
    const alive = Date.now() - seen < 11000;
    const up = links.filter(x => x.ready).length;
    if (!alive && BROKERS.length && Date.now() - Math.max(seen, born) > 12000) net(`لسه مش متصل. ${up ? 'النت تمام، بس صفحة الهوست مش بترد: خلي الهوست يفتحها ويعملها ريفريش.' : 'السيرفرات مش بتفتح من النت ده.'} (${up}/${links.length}${peer && peer.open ? '+' : '-'})`);
    if (alive) { try { conn.send({ t: 'ping', tok }); } catch {} } else if (Date.now() - started > (seen ? 6000 : 14000)) connect();
  }, 3000);
  if (!local) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { wake(); if (Date.now() - seen > 8000 && Date.now() - started > 3000) connect(); } });

  function got(v) {
    const j = JSON.stringify(v); if (j === last) return; last = j;
    if (!V || V.phase !== v.phase || V.gid !== v.gid || V.round !== v.round) { picks = v.vote || []; th = v.th || ''; page = null; tab = 'now'; if (V && V.gid !== v.gid) { shown = false; lateSeen = 0; clueSeen = 0; } }
    V = v; if (v.codes && v.codes.hot) hotEnd = Date.now() + v.codes.hot.left; draw();
  }
  const wordBox = c => c.ghost ? `<div class="card"><h2>إنت دلوقتي روح</h2><p>ماتتكلمش وماتشاورش. لسه بتوصلك أدلة سرية، وهتصوّت في الآخر.</p>${c.word ? '<p>ابعت للعايشين كلمة واحدة، من غير مسافات ومن غير أسماء ناس.</p><input data-word data-keep="word" maxlength="20" aria-label="كلمتك للعايشين"><p id="werr" class="bad" role="alert"></p><button data-a="word">ابعت الكلمة</button>' : '<p class="mut">كلمتك وصلت. الكلمة الجاية بكرة.</p>'}</div>` : '';
  const nClues = () => V.clues ? V.clues.length : V.hints.length;
  const secretNew = () => V.card && V.card.late.length > lateSeen;
  const codePart = () => { const c = V.codes, n = V.clues.filter(x => x.r === c.r).length; return `${c.hot ? hotHTML(c.hot.name) : ''}${wordBox(c)}<div class="card"><h2>${esc(c.unit)} ${ar(c.r)} من ${ar(c.of)}</h2>${c.r === 1 ? `<p>${esc(V.intro)}</p>` : ''}${n ? `<button class="${nClues() > clueSeen ? '' : 'alt'}" data-a="tab" data-i="clues">أدلة ${esc(c.unit)} للكل (${ar(n)})</button>` : '<p class="mut">مستنيين الهوست يظهر الأدلة.</p>'}${secretNew() ? '<button class="gold" data-a="tab" data-i="card">وصلك دليل سري، افتح كارتك</button>' : ''}</div>${memHTML(c.mem, c.news, c.nt)}${c.ask || c.asks.length ? `<div class="card"><h2>اسأل الروح</h2>${c.ask ? '<p>سؤال واحد للجروب كله، إجابته أيوه أو لأ. اتفقوا عليه، وواحد بس يبعته.</p><input data-ask data-keep="ask" maxlength="140" aria-label="سؤالكم للروح"><button data-a="ask">ابعت السؤال</button>' : ''}${askedHTML(c.asks)}</div>` : ''}${ghostHTML(c.out, c.words, c.unit)}${c.paper ? codeBox(codeMsg) : ''}`; };
  const outBox = '<div class="card"><h2>إنت خرجت من اللعبة</h2><p>اقرا للناس اللي في كارتك تحت "اللي تعرفه"، وبعدها اسكت خالص. مش هتصوّت.</p></div>';
  const ready = () => (V.picks ? picks.length === V.picks : picks.length > 0) && (!V.thief || !!th);
  const cardBox = () => (shown && (ALL || tab === 'card') && (lateSeen = V.card.late.length), cardBoxHTML());
  const cardBoxHTML = () => `<div class="card">${shown ? cardHTML(V.card) + '<button class="alt" data-a="card">اخفي الكارت</button>' : `<h2>كارتك السري</h2>${V.card.late.length > lateSeen ? '<p class="bad">في حاجة سرية جديدة وصلتلك جوه الكارت.</p>' : ''}<p>اتأكد إن محدش باصص على موبايلك.</p><button data-a="card">وريني الكارت</button>`}</div>`;
  const readyBox = () => { const x = V.rdy; if (!x || V.out) return ''; return `<div class="card"><h2>جاهزين ${ar(x.n)} من ${ar(x.of)}</h2><p>${x.last ? 'الأدلة خلصت. لما الكل يدوس، التصويت هيبدأ.' : x.first ? 'اقروا كروتكم وعرّفوا نفسكم. لما الكل يدوس، أول دليل هينزل.' : 'لما الكل يدوس، الدليل الجاي هينزل.'}</p>${x.n ? `<p class="mut">مستنيين: ${x.wait.map(esc).join('، ')}</p>` : ''}<button class="${x.me ? 'alt' : ''}" data-a="ready">${x.me ? 'استنوا، لسه مش جاهز' : x.last ? 'جاهز للتصويت' : 'جاهز'}</button></div>`; };
  const tools = () => V.tools ? `<details class="card" data-k="tools"><summary>أدوات الهوست</summary>${V.skip ? `<p>لو حد موبايله فصل ومش راجع:</p><button class="alt" data-a="skip" data-h="1">${V.phase === 'vote' ? 'اقفل التصويت من غيره' : 'كمّل من غيره'}</button>` : ''}${V.tools.people.map(p => `<div class="row"><span>${esc(p.n)}</span><span class="${p.on ? 'ok' : 'bad'}">${p.on ? 'متصل' : 'فصل'}</span>${p.me ? '' : `<button class="alt sm" data-a="free" data-h="1" data-i="${p.i}">فك الاسم</button>`}</div>`).join('')}<div id="qr">${(() => { const q = qrcode(0, 'M'); q.addData(V.tools.link); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); })()}</div><button class="alt" data-a="share" data-h="1">ابعت اللينك</button><div id="link"></div>${V.phase === 'reveal' ? '' : '<button class="red" data-a="new" data-h="1">اقفل اللعبة دي</button>'}</details>${V.phase === 'reveal' ? '<button data-a="new" data-h="1">قضية جديدة بنفس الناس</button>' : ''}` : '';
  const story = () => `<div class="card"><h2>القصة</h2><p>${esc(V.intro)}</p></div><div class="card"><h2>الشخصيات</h2><ul>${V.cast.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>${ruleHTML(V.rule)}`;
  const clueTab = () => V.clues ? cluesHTML(V.clues, V.codes.unit, V.phase === 'play' ? V.codes.r : 0) : hintsHTML(V.hints);
  // أقسام اللاعب: قضايا الجولات ليها قسم للأدلة لوحده، والعادية الأدلة هي أول قسم
  const sections = (name, main) => { const sep = V.clues || V.phase !== 'play'; if (sep ? tab === 'clues' : tab === 'now') clueSeen = nClues(); const c = cardBox();
    return tabsHTML([['now', name, false, main + (sep ? '' : clueTab())], ...(sep ? [['clues', 'الأدلة', nClues() > clueSeen, clueTab()]] : []), ['card', 'كارتي', secretNew(), c], ['story', 'القصة', false, story() + '<button class="alt" data-a="rules">القواعد العامة</button>']], tab); };
  function draw() {
    const open = [...document.querySelectorAll('details[open]')].map(d => d.dataset.k);
    let h;
    if (page === 'rules') h = RULES + '<button data-a="back">رجوع</button>';
    else if (!V || V.phase === 'wait') h = '<h1>مين الجاني؟</h1><div class="card"><p>استنى الهوست يجهز القضية. خلي الصفحة مفتوحة.</p></div>';
    else if (V.names) h = `<h1>${esc(V.title)}</h1><div class="card"><h2>إنت مين؟</h2>${V.names.map(n => `<button class="alt" data-a="claim" data-i="${n.i}" ${n.taken ? 'disabled' : ''}>${esc(n.n)}${n.taken ? ' (دخل)' : ''}</button>`).join('')}</div>`;
    else if (V.phase === 'lobby') h = `<h1>أهلاً ${esc(V.name)}</h1><div class="card"><h2>${esc(V.title)}</h2><p>${esc(V.intro)}</p><p><b>استنى الهوست يوزع الكروت.</b></p></div>${ruleHTML(V.rule)}`;
    else if (V.phase === 'play') h = `<h1>${esc(V.title)}</h1>` + sections(V.codes ? esc(V.codes.unit) : 'الأدلة', `${goneHTML(V.gone)}${V.out ? outBox : ''}${V.det ? `<div class="card"><p><b>${V.det === 'me' ? 'إنت المحقق. اسأل الكل، والقرار ليك لوحدك.' : 'المحقق: ' + esc(V.det) + '. هو اللي بيسأل وهو اللي بيقرر.'}</b></p></div>` : ''}${V.card.telling ? '<div class="card"><p class="bad">قول سرك الشخصي للناس دلوقتي. افتح كارتك لو نسيته.</p></div>' : ''}${!V.codes && secretNew() ? '<button class="gold" data-a="tab" data-i="card">وصلك دليل سري، افتح كارتك</button>' : ''}${!V.codes && !V.hints.length ? '<button class="gold" data-a="tab" data-i="card">ابدأ من هنا: اقرا كارتك السري</button>' : ''}${V.codes ? codePart() : ''}${readyBox()}${tools()}`);
    else if (V.phase === 'vote' && V.out) h = '<h1>التصويت</h1>' + sections('التصويت', outBox + tools());
    else if (V.phase === 'vote' && !V.options) h = `<h1>المحقق بيقرر</h1><div class="card"><p>${esc(V.det)} بيختار هيتهم مين. استنى.</p></div>`, h = '<h1>المحقق بيقرر</h1>' + sections('القرار', h.replace('<h1>المحقق بيقرر</h1>', ''));
    else if (V.phase === 'vote') h = `<h1>${V.det ? 'قرارك' : 'صوّت'}</h1>` + sections('التصويت', `<div class="card">${V.round > 1 ? `<p class="bad">إعادة تصويت: الاتهام الأول ماكانش صح أو كان تعادل.${V.codes ? '' : ' بصوا على الدليل الاحتياطي.'}</p>` : ''}${V.vote ? `<h2>صوتك وصل</h2><p>${V.vote.map(x => esc(V.options.find(o => o.id === x).label)).join(' + ')}${V.thief && V.th ? `، و${V.thiefL}: ` + esc(V.thief.find(o => o.id === V.th).label) : ''}</p><p class="mut">${V.votersN ? `صوّت ${ar(V.voted)} من ${ar(V.votersN)}. تقدر تغيره لحد ما الكل يصوّت.` : 'تقدر تغيره لحد ما الهوست يكشف.'}</p>` : ''}
      <h2>${V.det ? 'اتهم واحد أو أكتر' : V.picks > 1 ? `اختار ${ar(V.picks)}` : 'مين الجاني؟'}</h2>${V.options.map(o => `<label class="pick"><input type="${V.picks !== 1 ? 'checkbox' : 'radio'}" name="v" value="${o.id}" ${picks.includes(o.id) ? 'checked' : ''}>${esc(o.label)}</label>`).join('')}${V.thief ? `<h2>${esc(V.thiefQ)}</h2>${V.thief.map(o => `<label class="pick"><input type="radio" name="th" value="${o.id}" ${th === o.id ? 'checked' : ''}>${esc(o.label)}</label>`).join('')}` : ''}<button data-a="vote" ${ready() ? '' : 'disabled'}>${V.vote ? 'غيّر صوتي' : 'ابعت صوتي'}</button></div>${tools()}`);
    else h = '<h1>الحقيقة</h1>' + tabsHTML([['now', 'الحل', false, resultHTML(V.result) + tools()], ['story', 'القصة كاملة', false, fullHTML(V.result) + secretsHTML(V.result)], ['clues', 'الأدلة', false, whyHTML(V.result.why)], ['card', 'كارتي', false, cardBox()]], tab);
    keepCode(() => $('#app').innerHTML = h + (page || (V && V.card) ? '' : '<button class="alt" data-a="rules">القواعد</button>'));
    document.querySelectorAll('details').forEach(d => d.open = open.includes(d.dataset.k));
  }
  $('#app').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.dataset.h) return; wake();
    const a = b.dataset.a;
    if (a === 'rules') page = 'rules'; if (a === 'back') page = null; if (a === 'card') shown = !shown;
    if (a === 'tab') { tab = b.dataset.i; draw(); scrollTo(0, 0); return; }
    if (a === 'claim') return say({ t: 'claim', i: +b.dataset.i });
    if (a === 'vote') return say({ t: 'vote', v: picks, th });
    if (a === 'ready') return say({ t: 'ready', v: V.hints.length, on: !V.rdy.me });
    if (a === 'look') { b.disabled = true; if (!say({ t: 'look', v: b.dataset.i })) b.disabled = false; return; }
    if (a === 'word') { const w = $('[data-word]').value.trim(); if (!w || /\s/.test(w)) return $('#werr').textContent = 'كلمة واحدة بس، من غير مسافات.'; if (V.codes.ban.some(b => b.length > 1 && w.includes(b))) return $('#werr').textContent = 'ممنوع اسم حد من اللي بيلعبوا.'; say({ t: 'word', v: w }); return; }
    if (a === 'ask') { const i = $('[data-ask]'); if (i.value.trim()) say({ t: 'ask', v: i.value }); return; }
    if (a === 'code') return say({ t: 'code', v: $('[data-code]').value });
    draw();
  }, { signal: off.signal });
  $('#app').addEventListener('change', e => {
    if (e.target.name === 'th') { th = e.target.value; $('[data-a=vote]').disabled = !ready(); return; }
    if (e.target.name !== 'v') return;
    if (V.picks === 1) picks = [e.target.value]; else if (e.target.checked) picks = [...picks, e.target.value].slice(-(V.picks || 99)); else picks = picks.filter(x => x !== e.target.value);
    document.querySelectorAll('[name=v]').forEach(i => i.checked = picks.includes(i.value));
    $('[data-a=vote]').disabled = !ready();
  }, { signal: off.signal });
  if (local) return { got, stop: () => off.abort() };
  draw(); connect();
}
const room = (location.hash.match(/r=([a-z0-9]{10})/) || [])[1];
window.addEventListener('hashchange', () => location.reload());
room ? Player(room) : Host();

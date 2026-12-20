/* Korean Sakura: всё приложение — вход учеников, уроки, словарь, тренировки, админ.
   Подключается после uroki.js и slovar.js. */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HG=/[\u3131-\u318E\uAC00-\uD7A3]+(?:[ ][\u3131-\u318E\uAC00-\uD7A3]+)*/g;
const kw=s=>esc(s).replace(HG,m=>`<span class="k" data-s="${m}">${m}</span>`);
const SAY='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
const today=()=>new Date().toLocaleDateString('sv-SE');

/* ---------- Слова и переводы ---------- */
const DICT=new Map(),SND=new Map();
VOCAB.forEach(r=>{if(!DICT.has(r[0]))DICT.set(r[0],r[1]);if(r[5]&&!SND.has(r[0]))SND.set(r[0],r[5])});
LESSONS.forEach(l=>l.words.forEach(([k,r])=>DICT.set(k,r)));
DRAMA.forEach(([k,r])=>DICT.set(k,r));PHRASEBOOK.forEach(([,ps])=>ps.forEach(([k,r])=>DICT.has(k)||DICT.set(k,r)));
const ru=k=>DICT.get(k)||'';

/* ---------- Озвучка: запись носителя, если есть, иначе голос браузера (только корейский) ---------- */
let audioEl=null;
function tts(t){try{const u=new SpeechSynthesisUtterance(t);u.lang='ko-KR';u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){toast('Озвучка недоступна в этом браузере')}}
function speak(t){t=String(t).trim();try{audioEl&&audioEl.pause()}catch(e){}const p=SND.get(t);if(!p)return tts(t);
audioEl=new Audio(VOCAB_SND+p);audioEl.onerror=()=>tts(t);audioEl.play().catch(()=>tts(t))}

/* ---------- Профили учеников (на этом устройстве) ---------- */
const KS_PREFIX='ks-user-',KS_PROFILES='ks-profiles',KS_LAST='ks-last-profile';
const BASE=()=>({done:[],notes:[],current:0,days:[],words:[],known:[],okc:{},xp:{},dark:false});
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('Хранилище браузера недоступно')}}};
const profiles=()=>{const p=ls.get(KS_PROFILES,[]);if(p.length&&!p.some(x=>x.admin))p[0].admin=true;return p};
const setProfiles=p=>ls.set(KS_PROFILES,p);
async function hashPin(pin){if(!pin)return '';if(window.crypto&&crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ks:'+pin));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('')}return 'p:'+pin}
let user=null,S=BASE();
const save=()=>{if(user)ls.set(KS_PREFIX+user.id,S)};
function touch(){const d=today();if(!S.days.includes(d))S.days.push(d)}
function streak(){let n=0,d=new Date();const set=new Set(S.days);if(!set.has(today()))d.setDate(d.getDate()-1);while(set.has(d.toLocaleDateString('sv-SE'))){n++;d.setDate(d.getDate()-1)}return n}
const xpToday=()=>S.xp[today()]||0;
function addXP(n){const d=today();S.xp={[d]:(S.xp[d]||0)+n};touch();save()}
function addWord(k){if(S.words.includes(k))return false;S.words.push(k);touch();save();return true}

/* ---------- Мелочи интерфейса ---------- */
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2400)}
function dialog(html,on){$('dlg').innerHTML=html;$('ov').classList.add('open');const f=$('dlg').querySelector('input');f&&setTimeout(()=>f.focus(),30);$('dlg').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.x=='cancel')closeDlg();else if(b.dataset.x)on(b.dataset.x)}}
const closeDlg=()=>$('ov').classList.remove('open');
$('ov').addEventListener('click',e=>{if(e.target.id=='ov')closeDlg()});
document.addEventListener('keydown',e=>{if(e.key=='Escape')closeDlg()});
function applyTheme(){document.documentElement.dataset.theme=S.dark?'dark':'light'}

/* ---------- Экран входа ---------- */
let pickIdx=-1;
function login(mode){document.body.classList.add('locked');const list=profiles();mode=mode||(list.length?'pick':'new');let b='';
if(mode=='pick')b=`<h2>Кто учится сегодня?</h2><div class="plist">${list.map((p,i)=>`<button class="pbtn ${p.blocked?'blk':''}" data-pick="${i}"><span class="pe">${esc(p.emoji||'🌸')}</span><span>${esc(p.name)}${p.admin?' <small class="mut">· админ</small>':''}${p.blocked?' <small style="color:var(--bad)">· заблокирован</small>':''}</span>${p.pin?'<span class="mut sm">PIN</span>':''}</button>`).join('')}</div><div id="pinBox"></div><button class="btn" data-lg="new">+ Новый ученик</button><p class="sm mut" style="margin:0">Профили хранятся в этом браузере. У каждого ученика свой прогресс, заметки и слова.</p>`;
else b=`<h2>Новый ученик</h2><label class="sm mut" for="npName">Имя</label><input id="npName" maxlength="30" autocomplete="off"><label class="sm mut" for="npPin">PIN-код (необязательно, 4–8 цифр)</label><input id="npPin" maxlength="8" inputmode="numeric" type="password"><div class="emos">${['🌸','🌿','🐯','🦊','🐼','⭐'].map((e,i)=>`<button type="button" class="emo ${i?'':'on'}" data-emo="${e}">${e}</button>`).join('')}</div><button class="btn p" data-lg="create">Начать обучение</button>${list.length?'<button class="btn" data-lg="pick">← К списку учеников</button>':''}<p id="lgMsg" role="status" class="sm" style="margin:0;color:var(--bad)"></p>${list.length?'':'<p class="sm mut" style="margin:0">Первый ученик на этом устройстве становится администратором.</p>'}`;
$('login').innerHTML=`<div class="lbox"><div class="lart" aria-hidden="true"></div><div class="lin"><div class="logo" style="margin-bottom:6px"><b>한국어</b><span>Korean Sakura</span></div>${b}</div></div>`;$('login').hidden=false;
setTimeout(()=>{const f=$('login').querySelector('input');f&&f.focus()},40)}
async function createProfile(){const name=$('npName').value.trim(),pin=$('npPin').value.trim();if(!name)return $('lgMsg').textContent='Введите имя.';if(pin&&!/^\d{4,8}$/.test(pin))return $('lgMsg').textContent='PIN — от 4 до 8 цифр.';
const list=profiles();if(list.some(p=>p.name.toLowerCase()==name.toLowerCase()))return $('lgMsg').textContent='Такое имя уже есть. Выберите его в списке.';
const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);const emoji=document.querySelector('.emo.on')?.dataset.emo||'🌸';
const p={id,name,emoji,pin:await hashPin(pin),admin:!list.length,created:today()};list.push(p);setProfiles(list);
let data=null;if(list.length==1)data=ls.get('hangul-study-v1',null);start(p,data)}
function pick(i){const p=profiles()[i];if(p.blocked){$('pinBox').innerHTML=`<p class="tip sm">Профиль «${esc(p.name)}» заблокирован. Попросите администратора разблокировать его.</p>`;return}
if(!p.pin)return open(p);pickIdx=i;$('pinBox').innerHTML=`<label class="sm" for="pinIn">${esc(p.name)}, введите PIN-код:</label><div style="display:flex;gap:8px;margin-top:6px"><input id="pinIn" type="password" inputmode="numeric"><button class="btn p" data-lg="pin">Войти</button></div><p id="lgMsg" class="sm" style="margin:6px 0 0;color:var(--bad)"></p>`;$('pinIn').focus()}
async function checkPin(){const list=profiles(),p=list[pickIdx];if(!p)return;if(await hashPin($('pinIn').value.trim())===p.pin){p.fails=0;setProfiles(list);open(p)}
else{p.fails=(p.fails||0)+1;if(p.fails>=5&&!p.admin){p.blocked=true;setProfiles(list);login('pick');toast('Профиль заблокирован после 5 неверных попыток')}else{setProfiles(list);$('lgMsg').textContent=`Неверный PIN-код. Осталось попыток: ${p.admin?'без ограничений':5-p.fails}.`}}}
function open(p){start(p,ls.get(KS_PREFIX+p.id,null))}
function migrate(d){const s=Object.assign(BASE(),d||{});if(!Array.isArray(s.notes))s.notes=[];s.words=(s.words||[]).filter(x=>typeof x=='string');s.known=(s.known||[]).filter(x=>typeof x=='string');if(typeof s.xp!='object'||!s.xp)s.xp={};if(typeof s.okc!='object'||!s.okc)s.okc={};s.done=(s.done||[]).filter(i=>i>=0&&i<25);if(typeof s.current!='number')s.current=0;return s}
function start(p,data){user={id:p.id,name:p.name,emoji:p.emoji,admin:!!p.admin};ls.set(KS_LAST,p.id);S=migrate(data);touch();save();applyTheme();$('login').hidden=true;$('login').innerHTML='';document.body.classList.remove('locked');$('ava').textContent=p.emoji||p.name[0];render()}
function logout(){save();user=null;localStorage.removeItem(KS_LAST);$('menu').classList.remove('open');login()}

/* ---------- Страницы ---------- */
const NAV=[['home','Главная'],['lessons','Уроки'],['dict','Словарь'],['train','Тренировки'],['phrases','Разговорник'],['dramas','Дорамы'],['culture','Культура']];
const GROUPS=[['Алфавит и чтение',0,10],['Первые фразы',10,12],['Грамматика',12,25]];
const stat=i=>S.done.includes(i)?'done':S.current===i?'cur':'';
function lrow(i,compact){const l=LESSONS[i],s=stat(i);return `<a class="lrow ${s}" href="#lesson-${i+1}"><span class="num">${s=='done'?'✓':i+1}</span><span class="lt"><b>${esc(l.t)}</b><small>${esc(l.sub)}${s=='cur'?' · <em>вы здесь</em>':''}</small></span>${compact?'':`<span class="gl ${l.g.replace(/ /g,'').length>3?'sm2':''}">${esc(l.g)}</span>`}<span class="chev" aria-hidden="true">›</span></a>`}
const MOTTOS=[['오늘 걷지 않으면 내일은 뛰어야 한다','Не пойдёшь сегодня — завтра придётся бежать'],['천 리 길도 한 걸음부터','Путь в тысячу ли начинается с одного шага'],['시작이 반이다','Начало — уже половина дела'],['티끌 모아 태산','Из пылинок собирается гора'],['배움에는 끝이 없다','Учёбе нет конца']];
const WOTD=[['사랑','любовь','사랑해요. — Я люблю (тебя).'],['행복','счастье','행복해요. — Я счастлив.'],['친구','друг','제 친구예요. — Это мой друг.'],['꿈','мечта, сон','제 꿈은 한국 여행이에요. — Моя мечта — поездка в Корею.'],['봄','весна','봄이 왔어요. — Пришла весна.']];
const dayN=()=>Math.floor(Date.now()/864e5);
const V={};
V.home=()=>{const l=LESSONS[S.current],m=MOTTOS[dayN()%MOTTOS.length],w=WOTD[dayN()%WOTD.length],xp=xpToday(),st=streak(),learn=S.words.filter(k=>!S.known.includes(k)).length;
const nx=[...new Set([0,1,2,3,4].map(k=>Math.min(24,Math.max(0,S.current-1)+k)))];
const wk=[...Array(7)].map((_,j)=>{const d=new Date();const off=(d.getDay()+6)%7;d.setDate(d.getDate()-off+j);return S.days.includes(d.toLocaleDateString('sv-SE'))});
return `<section class="hero"><div class="petals" aria-hidden="true">${'<i></i>'.repeat(9)}</div><div class="hin"><span class="eyebrow">Девиз дня</span><p class="motto ko">${m[0]}</p><p class="mru">${m[1]}</p>
<div class="cont"><div><small class="mut">${S.done.length?'Продолжить с того места':'Начните с первого урока'}</small><b>Урок ${S.current+1}. ${esc(l.t)}</b><div class="bar"><i style="width:${Math.round(S.done.length/25*100)}%"></i></div></div><a class="btn p" href="#lesson-${S.current+1}">${S.done.length?'Продолжить':'Начать'}</a></div></div></section>
<div class="wrap"><div class="col">
<section class="stats"><div class="box stat"><span class="sm mut">Цель на сегодня</span><b>${xp} <span class="sm mut">из 20 очков</span></b><div class="bar"><i style="width:${Math.min(100,xp*5)}%"></i></div></div>
<div class="box stat"><span class="sm mut">Учебная серия</span><b>${st} <span class="sm mut">${st==1?'день':st>1&&st<5?'дня':'дней'} подряд</span></b><div class="week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((d,i)=>`<span class="${wk[i]?'on':''}">${d}</span>`).join('')}</div></div>
<div class="box stat"><span class="sm mut">Мои слова</span><b>${learn} <span class="sm mut">на повторении</span></b><a href="#train" style="font-weight:700">${learn?'Повторить за 5 минут →':'Добавить слова из словаря →'}</a></div></section>
<section class="box"><div class="bh"><h2>Мой путь</h2><a href="#lessons" style="font-weight:700">Все 25 уроков →</a></div><div class="list">${nx.map(i=>lrow(i)).join('')}</div></section></div>
<aside class="side"><div class="floral" aria-hidden="true"></div><section class="box"><div class="sm mut">Слово дня</div><div class="ko" style="font-size:44px;line-height:1.3;margin-top:4px">${w[0]}</div><div class="sm mut">[${TR(w[0])}]</div><div style="font-size:18px;font-weight:700;margin:6px 0 10px">${w[1]}</div><div class="ko quote">${esc(w[2])}</div>
<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" style="flex:1" data-say="${w[0]}">${SAY} Слушать</button><button class="btn p" style="flex:1" data-add="${w[0]}">В мои слова</button></div></section>
<section class="box"><div class="bh"><b>Мой прогресс</b><span class="sm mut">${S.done.length} из 25</span></div><div class="mini sm">${[[S.known.length,'слов выучено'],[S.words.length,'моих слов'],[S.done.length,'уроков пройдено'],[S.days.length,'дней занятий']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('')}</div></section>
<section class="box"><label for="note"><b>Мои заметки</b></label><textarea id="note" rows="3" style="margin-top:10px" placeholder="Запишите правило или новое слово…"></textarea><button class="btn p" id="addNote" style="width:100%;margin-top:10px">Сохранить</button>${S.notes.length?`<a href="#notes" class="sm" style="display:block;margin-top:10px;font-weight:700">Все заметки (${S.notes.length}) →</a>`:''}</section></aside></div>`};

V.lessons=()=>`<div class="wrap"><div class="col full"><div class="bh"><h1>Уроки</h1><span class="mut">Пройдено ${S.done.length} из 25</span></div><div class="bar"><i style="width:${S.done.length/25*100}%"></i></div>
<div class="groups">${GROUPS.map(([t,a,b])=>`<section class="box"><h2>${t} <span class="sm mut">уроки ${a+1}–${b}</span></h2><div class="list">${LESSONS.slice(a,b).map((l,j)=>lrow(a+j)).join('')}</div></section>`).join('')}</div></div></div>`;

V.lesson=i=>{const l=LESSONS[i];if(!l)return V.lessons();if(S.current!==i){S.current=i;save()}const d=S.done.includes(i);let n=0;
const block=b=>typeof b=='string'?`<p>${kw(b)}</p>`:Array.isArray(b)?`<div class="scroll"><table><thead><tr>${b[0].map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.slice(1).map(r=>`<tr>${r.map(c=>`<td>${kw(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:b.ul?`<ul>${b.ul.map(x=>`<li>${kw(x)}</li>`).join('')}</ul>`:`<div class="tip">${kw(b.note)}</div>`;
const secs=[],toc=[];const add=(h,html)=>{n++;toc.push(`<button class="chip" data-jump="s${n}">${n}. ${esc(h)}</button>`);secs.push(`<section class="box" id="s${n}"><h2><span class="sn">${n}</span>${kw(h)}</h2>${html}</section>`)};
l.sec.forEach(([h,bs])=>add(h,bs.map(block).join('')));
if(l.dialog)add('Диалог',l.dialog.map(([w,k,r])=>`<div class="row"><div class="ko"><b class="who">${w}</b> ${esc(k)}</div><div class="tr">${esc(r)}</div><button class="say" data-say="${esc(k)}" aria-label="Слушать">${SAY}</button></div>`).join(''));
add('Примеры',l.ex.map(([k,r,rd])=>`<div class="row"><div><div class="ko">${esc(k)}</div><div class="rd">[${esc(rd)}]</div></div><div class="tr">${esc(r)}</div><button class="say" data-say="${esc(k)}" aria-label="Слушать">${SAY}</button></div>`).join(''));
add('Новые слова',`<div class="wl">${l.words.map(([k,r])=>`<div><span class="k ko" data-s="${esc(k)}">${esc(k)}</span><span class="mut" style="text-align:right">${esc(r)}</span></div>`).join('')}</div><button class="btn p s" style="margin-top:14px" data-addall="${i}">Добавить все слова в мои слова</button>`);
return `<div class="wrap"><aside class="lside"><label for="pick" class="sm mut" style="font-weight:700">Выбрать урок</label><select id="pick">${LESSONS.map((x,j)=>`<option value="${j+1}" ${j==i?'selected':''}>${j+1}. ${esc(x.t)}${S.done.includes(j)?' ✓':''}</option>`).join('')}</select>
<nav class="box list slist" aria-label="Все уроки">${GROUPS.map(([t,a,b])=>`<div class="gt">${t}</div>${LESSONS.slice(a,b).map((x,j)=>lrow(a+j,true)).join('')}`).join('')}</nav></aside>
<div class="col"><div class="lhead"><span class="eyebrow">Урок ${i+1} из 25 · ${l.cat=='abc'?'алфавит и чтение':'фразы и грамматика'}</span><h1>${kw(l.t)} <span class="ko gl2">${esc(l.g)}</span></h1><p class="mut" style="margin:8px 0 0">${esc(l.intro)} Нажмите на любое корейское слово, чтобы его услышать.</p>
<div class="chips" style="margin-top:14px">${toc.join('')}</div></div>
${secs.join('')}
<div class="lnav">${i>0?`<a class="btn" href="#lesson-${i}">← Урок ${i}</a>`:'<span></span>'}<button class="btn ${d?'g':'p'}" id="done" data-i="${i}">${d?'✓ Урок пройден':'Отметить урок пройденным'}</button>${i<24?`<a class="btn" href="#lesson-${i+2}">Урок ${i+2} →</a>`:'<span></span>'}</div></div></div>`};

let dq='',dl='all',dlim=60,dt=-1;
const topicOf=k=>WORD_TOPICS[k]||[];
const TCOUNT=TOPICS.map((_,i)=>VOCAB.filter(r=>topicOf(r[0]).includes(i)).length);
V.dict=()=>{const q=dq.toLowerCase();let rows=dl=='mine'?S.words.map(k=>VOCAB.find(r=>r[0]==k)||[k,ru(k),'',0,'','','']):VOCAB.filter(r=>dl=='all'||String(r[3])==dl);
if(dt>=0)rows=rows.filter(r=>topicOf(r[0]).includes(dt));
if(q)rows=rows.filter(r=>r[0].includes(dq)||String(r[1]).toLowerCase().includes(q));const tot=rows.length;rows=rows.slice(0,dlim);
return `<div class="wrap"><div class="col full"><div class="bh"><h1>Словарь</h1><span class="mut">${VOCAB.length} слов уровней 1–2 · у вас ${S.words.length} в «Моих словах»</span></div>
<section class="box tbar"><label for="dtsel" class="sm mut" style="font-weight:700;display:block;margin-bottom:8px">Темы</label><select id="dtsel" class="tsel"><option value="-1">Все темы</option>${TOPICS.map(([,n],i)=>`<option value="${i}" ${dt==i?'selected':''}>${esc(n)} (${TCOUNT[i]})</option>`).join('')}</select><div class="chips tchips"><button class="chip ${dt<0?'on':''}" data-dt="-1">Все темы</button>${TOPICS.map(([,n],i)=>`<button class="chip ${dt==i?'on':''}" data-dt="${i}">${esc(n)} <span class="cnt">${TCOUNT[i]}</span></button>`).join('')}</div></section>
${dt>=0?`<div class="thead"><h2 style="margin:0">${esc(TOPICS[dt][1])}</h2><button class="btn p" data-ttrain="${dt}">Тренировать эту тему</button></div>`:''}
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><input id="dq" placeholder="Поиск по-корейски или по-русски" value="${esc(dq)}" style="flex:1 1 260px" aria-label="Поиск по словарю"><div class="chips">${[['all','Все уровни'],['1','Уровень 1'],['2','Уровень 2'],['mine','Мои слова']].map(([k,t])=>`<button class="chip ${dl==k?'on':''}" data-dl="${k}">${t}</button>`).join('')}</div></div>
<div class="dcols">${rows.map(r=>{const mine=S.words.includes(r[0]),kn=S.known.includes(r[0]);return `<div class="dw"><div class="dtop"><span class="ko dk">${esc(r[0])}</span><button class="say sm3" data-say="${esc(r[0])}" aria-label="Слушать">${SAY}</button><button class="say sm3 ${mine?'on':''}" data-star="${esc(r[0])}" aria-label="${mine?'Убрать из моих слов':'В мои слова'}">${mine?(kn?'✓':'★'):'☆'}</button><span class="rd">[${esc(TR(r[0]))}]</span>${r[2]?`<span class="badge b-n">${esc(r[2])}</span>`:''}</div><div class="dtr">${esc(r[1])}</div>${r[6]?`<div class="ko dex">${esc(r[6])}</div>`:''}</div>`}).join('')||'<p class="mut">Ничего не найдено.</p>'}</div>
${tot>dlim?`<button class="btn" id="more" style="align-self:center">Показать ещё (${tot-dlim})</button>`:''}
<p class="sm mut" style="margin:0">Словарь: Базовый словарь корейского языка (한국어기초사전), Национальный институт корейского языка, <a href="https://krdict.korean.go.kr" target="_blank" rel="noopener">krdict.korean.go.kr</a>, лицензия CC BY-SA 2.0 KR. Записи произношения — dicmedia.korean.go.kr. Темы распределены для этого сайта.</p></div></div>`};

let mode='cards',qi=0,shown=false,ans=null,built=[],opts=null,tt2=-1,tpool=null;
function pool(){if(tt2>=0){if(!tpool)tpool=VOCAB.filter(r=>topicOf(r[0]).includes(tt2)).map(r=>r[0]).filter((k,i,a)=>a.indexOf(k)==i).sort(()=>Math.random()-.5);if(tpool.length>=4)return tpool}let p=S.words.filter(k=>!S.known.includes(k)&&ru(k));if(p.length<4){const extra=LESSONS[S.current].words.map(w=>w[0]).concat(LESSONS.slice(0,Math.max(3,S.current+1)).flatMap(l=>l.words.map(w=>w[0])));p=[...new Set(p.concat(extra))].filter(k=>!S.known.includes(k))}return p.length>=4?p:[...new Set(LESSONS.flatMap(l=>l.words.map(w=>w[0])))]}
function nextQ(){qi++;shown=false;ans=null;built=[];opts=null;render()}
function mark(k,ok){if(tt2<0&&!S.words.includes(k))S.words.push(k);S.okc[k]=(S.okc[k]||0)+(ok?1:0);if(ok){addXP(2);if(S.okc[k]>=3&&!S.known.includes(k)){S.known.push(k);toast('Слово «'+k+'» выучено!')}}else{S.okc[k]=0}save()}
V.train=()=>{const p=pool(),k=p[qi%p.length],r=ru(k);let body='';
const mkopts=()=>{if(!opts){const all=[...new Set(p.concat(LESSONS.flatMap(l=>l.words.map(w=>w[0]))))].filter(x=>x!=k&&ru(x)!=r).sort(()=>Math.random()-.5).slice(0,3);opts=[k,...all].sort(()=>Math.random()-.5)}return opts};
if(mode=='cards')body=`<div class="sm mut">Карточка ${qi%p.length+1} из ${p.length} · нажмите, чтобы перевернуть</div><button class="flash" id="flip"><span class="big">${esc(k)}</span><span class="mut sm">[${esc(TR(k))}]</span>${shown?`<span style="font-size:22px;font-weight:700;text-align:center">${esc(r)}</span>`:'<span class="mut sm">показать перевод</span>'}</button>
<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn" data-say="${esc(k)}">${SAY} Слушать</button><button class="btn" data-mk="0">Ещё не помню</button><button class="btn g" data-mk="1">Знаю</button></div>`;
if(mode=='choice'){mkopts();body=`<div class="sm mut">Выберите перевод</div><div class="flash" style="cursor:default"><span class="big">${esc(k)}</span><button class="btn s" data-say="${esc(k)}">${SAY} Слушать</button></div><div class="opts">${opts.map(o=>`<button data-opt="${esc(o)}" class="${ans?(o==k?'good':o==ans?'wrong':''):''}" ${ans?'disabled':''}>${esc(ru(o))}</button>`).join('')}</div>${ans?'<button class="btn p" id="nx">Дальше →</button>':''}`}
if(mode=='listen'){mkopts();body=`<div class="sm mut">Послушайте и выберите, что прозвучало</div><button class="flash" data-say="${esc(k)}" style="min-height:180px">${SAY.replace('width="18" height="18"','width="54" height="54"')}<span class="mut sm">нажмите, чтобы послушать ещё раз</span></button><div class="opts">${opts.map(o=>`<button data-opt="${esc(o)}" class="${ans?(o==k?'good':o==ans?'wrong':''):''}" ${ans?'disabled':''}><span class="ko" style="font-size:20px">${esc(o)}</span>${ans?`<br><small class="mut">${esc(ru(o))}</small>`:''}</button>`).join('')}</div>${ans?'<button class="btn p" id="nx">Дальше →</button>':''}`}
if(mode=='build'){const ch=[...k.replace(/ /g,'')];if(!opts)opts=ch.map((c,j)=>[c,j]).sort(()=>Math.random()-.5);const fin=built.length==ch.length,ok=fin&&built.map(j=>ch[j]).join('')==ch.join('');
body=`<div class="sm mut">Соберите слово: <b style="color:var(--ink)">${esc(r)}</b></div><div class="slot">${built.map(j=>ch[j]).join('')||'&nbsp;'}</div><div class="tiles">${opts.map(([c,j])=>`<button data-tile="${j}" ${built.includes(j)?'disabled':''}>${c}</button>`).join('')}</div>${fin?`<p style="font-weight:800;color:${ok?'var(--ok)':'var(--bad)'}">${ok?'Верно! 잘했어요!':'Правильно: '+esc(k)}</p><button class="btn p" id="nx">Дальше →</button>`:'<button class="btn" id="clr">Стереть</button>'}`}
return `<div class="wrap"><div class="col"><h1>Тренировки</h1>${tt2>=0?`<div class="tip" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0"><span>Тема: <b>${esc(TOPICS[tt2][1])}</b> · ${pool().length} слов</span><button class="btn s" data-ttrain="-1">Тренировать мои слова</button></div>`:''}<div class="chips">${[['cards','Карточки'],['choice','Слово → перевод'],['listen','На слух'],['build','Собери слово']].map(([m,t])=>`<button class="chip ${mode==m?'on':''}" data-mode="${m}">${t}</button>`).join('')}</div>
<section class="box tbox">${body}</section></div>
<aside class="side"><section class="box"><span class="sm mut">Цель на сегодня</span><b style="font-size:28px;display:block">${xpToday()} <span class="sm mut">из 20 очков</span></b><div class="bar"><i style="width:${Math.min(100,xpToday()*5)}%"></i></div><p class="sm mut" style="margin:8px 0 0">+2 очка за верный ответ. Слово считается выученным после трёх верных ответов подряд.</p></section>
<section class="box"><b>Откуда слова</b><p class="sm" style="margin:6px 0 0">Сначала тренируются «Мои слова». Пока их меньше четырёх, берутся слова из ваших уроков. Добавляйте слова звёздочкой в <a href="#dict">Словаре</a> или кнопкой в уроке.</p></section></aside></div>`};

V.phrases=()=>`<div class="wrap"><div class="col full"><h1>Разговорник</h1><div class="pgrid">${PHRASEBOOK.map(([c,ps])=>`<section class="box"><h2>${esc(c)}</h2>${ps.map(([k,r])=>`<div class="row"><span class="ko">${esc(k)}</span><span class="tr">${esc(r)}</span><button class="say" data-say="${esc(k)}" aria-label="Слушать">${SAY}</button></div>`).join('')}</section>`).join('')}</div></div></div>`;
V.dramas=()=>`<div class="wrap"><div class="col full"><h1>Фразы из дорам</h1><p class="mut" style="margin:0">Короткие реплики, которые звучат почти в каждой дораме. Нажмите ☆, чтобы добавить фразу в свои слова.</p><div class="dgrid">${DRAMA.map(([k,r])=>`<section class="box dcard"><div class="ko" style="font-size:28px;line-height:1.3">${esc(k)}</div><div class="rd">[${esc(TR(k))}]</div><div style="font-weight:700;margin:4px 0 12px">${esc(r)}</div><div style="display:flex;gap:8px"><button class="say" data-say="${esc(k)}" aria-label="Слушать">${SAY}</button><button class="say" data-star="${esc(k)}" aria-label="В мои слова">${S.words.includes(k)?'★':'☆'}</button></div></section>`).join('')}</div></div></div>`;
V.culture=()=>`<div class="wrap"><div class="col full"><h1>Культура</h1><div class="pgrid">${CULTURE.map(([t,x])=>`<section class="box"><h2>${esc(t)}</h2><p style="margin:0">${kw(x)}</p></section>`).join('')}</div><p class="sm mut">Больше о Корее: <a href="https://www.korea.net/" target="_blank" rel="noopener">korea.net</a></p></div></div>`;
V.notes=()=>`<div class="wrap"><div class="col full"><h1>Мои заметки</h1><section class="box"><label for="note"><b>Новая заметка</b></label><textarea id="note" rows="3" style="margin-top:10px"></textarea><button class="btn p" id="addNote" style="margin-top:10px">Сохранить</button></section>
${S.notes.map((n,i)=>`<section class="box"><p style="margin:0 0 10px;white-space:pre-wrap">${kw(n)}</p><div style="display:flex;gap:8px"><button class="btn s" data-ned="${i}">Изменить</button><button class="btn s" data-ndel="${i}">Удалить</button></div></section>`).join('')||'<p class="mut">Заметок пока нет.</p>'}</div></div>`;
V.about=()=>`<div class="wrap"><div class="col full"><h1>О курсе</h1><section class="box"><p>Korean Sakura — курс корейского языка с нуля: хангыль, правила чтения и 25 уроков первого уровня. Уроки написаны для этого сайта, порядок тем — по мотивам курса <a href="https://lingust.ru/korean" target="_blank" rel="noopener">Lingust</a>.</p><p>Словарь: Базовый словарь корейского языка (한국어기초사전), Национальный институт корейского языка, <a href="https://krdict.korean.go.kr" target="_blank" rel="noopener">krdict.korean.go.kr</a>, лицензия CC BY-SA 2.0 KR.</p><p style="margin:0">Полезно: <a href="https://lingust.ru/korean" target="_blank" rel="noopener">Lingust</a> · <a href="https://krdict.korean.go.kr" target="_blank" rel="noopener">Корейско-русский словарь krdict</a> · <a href="https://www.korea.net/" target="_blank" rel="noopener">Korea.net</a></p></section></div></div>`;

/* ---------- Режим администратора (профили на этом устройстве) ---------- */
let uq='';
V.admin=()=>{if(!user.admin)return `<div class="wrap"><div class="col full"><h1>Нет доступа</h1><p>Этот раздел доступен только администратору.</p></div></div>`;
const list=profiles(),us=list.map((p,i)=>({...p,i})).filter(p=>p.name.toLowerCase().includes(uq.toLowerCase()));
const info=p=>{const d=ls.get(KS_PREFIX+p.id,{});return{done:(d.done||[]).length,last:(d.days||[]).slice(-1)[0]||'—'}};
return `<div class="adm"><div class="admi"><b>Режим администратора</b><a href="#home">← Вернуться к урокам</a></div></div>
<div class="wrap"><div class="col full"><div class="bh"><h1>Ученики</h1><div style="display:flex;gap:10px;flex-wrap:wrap"><input id="uq" placeholder="Поиск по имени" value="${esc(uq)}" style="width:240px" aria-label="Поиск по имени"><button class="btn p" data-u="add">+ Добавить ученика</button></div></div>
<div class="stats"><div class="box stat"><span class="sm mut">Всего</span><b>${list.length}</b></div><div class="box stat"><span class="sm mut">Активны</span><b>${list.filter(p=>!p.blocked).length}</b></div><div class="box stat"><span class="sm mut">Заблокированы</span><b style="color:var(--bad)">${list.filter(p=>p.blocked).length}</b></div></div>
<div class="box scroll" style="padding:0"><table class="stack" style="margin:0"><thead><tr><th>Ученик (логин)</th><th>PIN</th><th>Последнее занятие</th><th>Уроков</th><th>Статус</th><th>Действия</th></tr></thead><tbody>
${us.map(p=>{const f=info(p);return `<tr><td><b>${esc(p.emoji||'🌸')} ${esc(p.name)}</b>${p.admin?' <span class="badge b-n">админ</span>':''}</td><td>${p.pin?'есть':'нет'}</td><td class="mut">${esc(f.last)}</td><td>${f.done}</td><td><span class="badge ${p.blocked?'b-bad':'b-ok'}">${p.blocked?'Заблокирован':'Активен'}</span></td>
<td><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn s" data-u="name" data-i="${p.i}">Изменить логин</button><button class="btn s" data-u="pin" data-i="${p.i}">PIN-код</button>${p.id==user.id?'':`<button class="btn s ${p.blocked?'g':''}" data-u="block" data-i="${p.i}">${p.blocked?'Разблокировать':'Заблокировать'}</button><button class="btn s" data-u="admin" data-i="${p.i}">${p.admin?'Снять админа':'Сделать админом'}</button><button class="btn s" data-u="del" data-i="${p.i}">Удалить</button>`}</div></td></tr>`}).join('')}</tbody></table></div>
<div class="tip sm">Сейчас профили хранятся в этом браузере, поэтому администратор управляет учениками этого устройства. После 5 неверных PIN-кодов профиль блокируется, разблокировать его можно здесь. Чтобы ученики входили с любого устройства по почте и паролю, нужно подключить облачный вход (Supabase). Тогда пароли будут меняться через письмо, и их не увидит никто, даже администратор.</div></div></div>`};
async function adminAct(a,i){const list=profiles(),p=list[i];const done=(m)=>{setProfiles(list);closeDlg();render();toast(m)};
if(a=='add')return dialog(`<h2>Новый ученик</h2><label class="sm mut" for="dn">Имя (логин)</label><input id="dn" maxlength="30"><label class="sm mut" for="dp">PIN-код (необязательно)</label><input id="dp" inputmode="numeric" maxlength="8"><div class="dact"><button class="btn" data-x="cancel">Отмена</button><button class="btn p" data-x="ok">Добавить</button></div>`,async()=>{const n=$('dn').value.trim(),pin=$('dp').value.trim();if(!n)return toast('Введите имя');if(list.some(x=>x.name.toLowerCase()==n.toLowerCase()))return toast('Такое имя уже есть');if(pin&&!/^\d{4,8}$/.test(pin))return toast('PIN — от 4 до 8 цифр');list.push({id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:n,emoji:'🌸',pin:await hashPin(pin),created:today()});done('Ученик добавлен')});
if(a=='name')return dialog(`<h2>Логин: ${esc(p.name)}</h2><label class="sm mut" for="dn">Новое имя (логин)</label><input id="dn" maxlength="30" value="${esc(p.name)}"><div class="dact"><button class="btn" data-x="cancel">Отмена</button><button class="btn p" data-x="ok">Сохранить</button></div>`,()=>{const n=$('dn').value.trim();if(!n)return toast('Введите имя');if(list.some((x,j)=>j!=i&&x.name.toLowerCase()==n.toLowerCase()))return toast('Такое имя уже есть');p.name=n;if(p.id==user.id)user.name=n;done('Логин изменён')});
if(a=='pin')return dialog(`<h2>PIN-код: ${esc(p.name)}</h2><p style="margin:0">Старый PIN никто не видит. Можно задать новый или убрать его совсем.</p><label class="sm mut" for="dp">Новый PIN (4–8 цифр)</label><input id="dp" inputmode="numeric" maxlength="8"><div class="dact"><button class="btn" data-x="clear">Убрать PIN</button><button class="btn p" data-x="set">Сохранить</button></div>`,async x=>{if(x=='clear'){p.pin='';p.fails=0;return done('PIN убран')}const pin=$('dp').value.trim();if(!/^\d{4,8}$/.test(pin))return toast('PIN — от 4 до 8 цифр');p.pin=await hashPin(pin);p.fails=0;p.blocked=false;done('Новый PIN сохранён')});
if(a=='block'){p.blocked=!p.blocked;p.fails=0;return done(p.blocked?p.name+' заблокирован(а)':p.name+' разблокирован(а)')}
if(a=='admin'){p.admin=!p.admin;if(!list.some(x=>x.admin))list.find(x=>x.id==user.id).admin=true;return done(p.admin?p.name+' теперь администратор':'Права администратора сняты')}
if(a=='del')return dialog(`<h2>Удалить профиль?</h2><p style="margin:0">Профиль «${esc(p.name)}» и весь его прогресс будут удалены с этого устройства. Вернуть их нельзя.</p><div class="dact"><button class="btn" data-x="cancel">Отмена</button><button class="btn p" data-x="ok">Удалить</button></div>`,()=>{list.splice(i,1);try{localStorage.removeItem(KS_PREFIX+p.id)}catch(e){}done('Профиль удалён')})}

/* ---------- Маршруты ---------- */
function render(){if(!user)return;let h=(location.hash||'#home').slice(1),m=h.match(/^lesson-(\d+)$/);if(!V[h]&&!m)h='home';const key=m?'lessons':h;
$('nav').innerHTML=NAV.map(([k,t])=>`<a href="#${k}" class="${key==k?'on':''}">${t}</a>`).join('');
$('menu').innerHTML=`<div class="sm mut" style="padding:8px 12px">${esc(user.emoji||'')} ${esc(user.name)}${user.admin?' · администратор':''}</div>${user.admin?'<button data-go="admin">Режим администратора</button>':''}<button data-go="notes">Мои заметки</button><button data-go="about">О курсе и источники</button><button id="theme">${S.dark?'Светлая тема':'Тёмная тема'}</button><button id="logout">Сменить ученика / выйти</button>`;
$('app').innerHTML=m?V.lesson(Math.min(24,Math.max(0,+m[1]-1))):V[h]()}
let last=location.hash;window.addEventListener('hashchange',()=>{if(location.hash!==last){last=location.hash;render();window.scrollTo(0,0)}});

document.addEventListener('click',async e=>{const t=e.target.closest('[data-say],[data-add],[data-addall],[data-star],[data-dl],[data-dt],[data-ttrain],[data-mode],[data-mk],[data-opt],[data-tile],[data-u],[data-jump],[data-go],[data-pick],[data-lg],[data-emo],[data-ned],[data-ndel],.k,#flip,#nx,#clr,#done,#addNote,#ava,#logout,#theme,#more');
if(!t){if(!e.target.closest('.me'))$('menu').classList.remove('open');return}const d=t.dataset;
if(d.lg){if(d.lg=='create')createProfile();else if(d.lg=='pin')checkPin();else login(d.lg);return}
if(d.pick!==undefined)return pick(+d.pick);
if(d.emo){document.querySelectorAll('.emo').forEach(b=>b.classList.toggle('on',b===t));return}
if(t.id=='ava'){const o=$('menu').classList.toggle('open');t.setAttribute('aria-expanded',o);return}
if(d.go){$('menu').classList.remove('open');location.hash=d.go;return}
if(t.id=='logout')return logout();
if(t.id=='theme'){S.dark=!S.dark;save();applyTheme();$('menu').classList.remove('open');render();return}
if(d.jump){document.getElementById(d.jump).scrollIntoView({behavior:'smooth'});return}
if(d.say!==undefined)return speak(d.say);
if(t.classList.contains('k'))return speak(d.s);
if(d.add){toast(addWord(d.add)?'Слово «'+d.add+'» добавлено в мои слова':'Это слово уже есть в моих словах');render();return}
if(d.star){const k=d.star;if(S.words.includes(k)){S.words=S.words.filter(x=>x!==k);S.known=S.known.filter(x=>x!==k);toast('Убрано из моих слов')}else{addWord(k);toast('Добавлено в мои слова')}save();render();return}
if(d.addall){let c=0;LESSONS[+d.addall].words.forEach(([k])=>{if(addWord(k))c++});toast(c?'Добавлено слов: '+c:'Все слова уже в ваших словах');return}
if(d.dl){dl=d.dl;dlim=60;render();return}
if(d.dt!==undefined){dt=+d.dt;dlim=60;render();return}
if(d.ttrain!==undefined){tt2=+d.ttrain;tpool=null;qi=0;shown=false;ans=null;built=[];opts=null;mode='cards';if(location.hash=='#train')render();else location.hash='train';return}
if(t.id=='more'){dlim+=60;render();return}
if(d.mode){mode=d.mode;qi=0;shown=false;ans=null;built=[];opts=null;render();return}
if(t.id=='flip'){shown=!shown;render();return}
if(d.mk){const p=pool();mark(p[qi%p.length],d.mk=='1');nextQ();return}
if(d.opt&&!ans){const p=pool(),k=p[qi%p.length];ans=d.opt;mark(k,ans==k);render();return}
if(d.tile){built.push(+d.tile);const p=pool(),k=p[qi%p.length],ch=[...k.replace(/ /g,'')];if(built.length==ch.length)mark(k,built.map(j=>ch[j]).join('')==ch.join(''));render();return}
if(t.id=='clr'){built=[];render();return}
if(t.id=='nx')return nextQ();
if(t.id=='done'){const i=+d.i;if(!S.done.includes(i)){S.done.push(i);S.current=Math.min(24,i+1);addXP(5);toast('Урок '+(i+1)+' пройден! +5 очков')}save();render();return}
if(t.id=='addNote'){const v=$('note').value.trim();if(!v)return toast('Заметка пустая');S.notes.unshift(v);save();render();toast('Заметка сохранена');return}
if(d.ndel){S.notes.splice(+d.ndel,1);save();render();return}
if(d.ned){const i=+d.ned;return dialog(`<h2>Изменить заметку</h2><textarea id="ned" rows="5">${esc(S.notes[i])}</textarea><div class="dact"><button class="btn" data-x="cancel">Отмена</button><button class="btn p" data-x="ok">Сохранить</button></div>`,()=>{S.notes[i]=$('ned').value;save();closeDlg();render()})}
if(d.u)return adminAct(d.u,+d.i);
});
document.addEventListener('change',e=>{if(e.target.id=='pick')location.hash='lesson-'+e.target.value;if(e.target.id=='dtsel'){dt=+e.target.value;dlim=60;render()}});
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id=='pinIn')checkPin();if(e.key=='Enter'&&(e.target.id=='npName'||e.target.id=='npPin'))createProfile()});
document.addEventListener('input',e=>{const id=e.target.id;if(id=='dq'||id=='uq'){if(id=='dq'){dq=e.target.value;dlim=60}else uq=e.target.value;const pos=e.target.selectionStart;render();const f=$(id);f.focus();f.setSelectionRange(pos,pos)}});

/* ---------- Запуск ---------- */
const lastId=ls.get(KS_LAST,null),lp=profiles().find(p=>p.id===lastId);
if(lp&&!lp.blocked&&!lp.pin)open(lp);else login();
}

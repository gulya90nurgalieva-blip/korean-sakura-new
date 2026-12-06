/* Korean Sakura: вход для учеников, словарь уровней 1–2, тренировка на слух.
   Этот файл подключается после основного скрипта в index.html. */

/* ===== Облачный вход (Supabase) =====
   Пока url и key пустые, ученики входят в профиль на этом устройстве.
   Когда вы создадите проект Supabase, вставьте сюда Project URL и anon public key. */
const CLOUD = { url: '', key: '' };

const KS_PREFIX = 'ks-user-';
const KS_PROFILES = 'ks-profiles';
const KS_LAST = 'ks-last-profile';
const BASE_STATE = () => ({done:[],notes:[],saved:[],theme:'spring',dark:false,motion:false,current:0,days:[],words:[],known:[],learning:[]});
let user = null;      // {id, name, kind:'local'|'cloud'}
let cloud = null;     // клиент Supabase, если настроен
let cloudTimer = null;

/* ---------- Хранение прогресса отдельно для каждого ученика ---------- */
save = function () {
  if (!user) return;
  try { localStorage.setItem(KS_PREFIX + user.id, JSON.stringify(state)); }
  catch (e) { $('playing').textContent = 'Хранилище браузера недоступно'; }
  if (user.kind === 'cloud' && cloud) {
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(pushCloud, 1500);
  }
};
async function pushCloud() {
  if (!cloud || !user || user.kind !== 'cloud') return;
  const { error } = await cloud.from('progress').upsert({ user_id: user.id, data: state, updated_at: new Date().toISOString() });
  if (error) console.warn('Не удалось сохранить в облако', error);
}
function profiles() { try { return JSON.parse(localStorage.getItem(KS_PROFILES) || '[]'); } catch (e) { return []; } }
function setProfiles(p) { localStorage.setItem(KS_PROFILES, JSON.stringify(p)); }
async function hashPin(pin) {
  if (!pin) return '';
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ks:' + pin));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return 'p:' + pin;
}

function applyState(data) {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, BASE_STATE(), data || {});
  document.body.dataset.theme = state.theme;
  document.body.classList.toggle('dark', !!state.dark);
  document.body.classList.toggle('still', !!state.motion);
  $('motion').checked = !!state.motion;
  progress(); notes(); renderUserBar(); show('home');
}

function startSession(u, data) {
  user = u;
  localStorage.setItem(KS_LAST, u.kind + ':' + u.id);
  $('loginOverlay')?.remove();
  document.body.classList.remove('locked');
  applyState(data);
  save();
}

function logout() {
  if (cloud && user && user.kind === 'cloud') { pushCloud(); cloud.auth.signOut(); }
  stopAudio();
  user = null;
  localStorage.removeItem(KS_LAST);
  renderLogin();
}

function renderUserBar() {
  let bar = $('userBar');
  if (!bar) {
    document.querySelector('header').insertAdjacentHTML('beforeend', '<div id="userBar" class="userbar"></div>');
    bar = $('userBar');
  }
  bar.innerHTML = user ? `<span title="${user.kind === 'cloud' ? 'Прогресс сохраняется в аккаунте' : 'Прогресс сохраняется на этом устройстве'}">👤 ${esc(user.name)}</span> <button onclick="logout()">Выйти</button>` : '';
}

/* ---------- Экран входа ---------- */
function renderLogin(mode) {
  document.body.classList.add('locked');
  $('loginOverlay')?.remove();
  const list = profiles();
  mode = mode || (CLOUD.url && CLOUD.key ? 'cloud' : (list.length ? 'pick' : 'new'));
  let body = '';
  if (mode === 'cloud') {
    body = `<h2>Вход в аккаунт</h2>
      <p class="muted">Ваш прогресс сохранится в аккаунте и будет доступен с любого устройства.</p>
      <input id="lgEmail" type="email" placeholder="Электронная почта" autocomplete="email">
      <input id="lgPass" type="password" placeholder="Пароль (не меньше 6 символов)" autocomplete="current-password">
      <button class="primary" onclick="cloudLogin()">Войти</button>
      <button onclick="cloudSignup()">Зарегистрироваться</button>
      <p id="lgMsg" role="status"></p>
      <p class="muted small"><a href="#" onclick="renderLogin(profiles().length?'pick':'new');return false">Войти без аккаунта, только на этом устройстве</a></p>`;
  } else if (mode === 'pick') {
    body = `<h2>Кто учится сегодня?</h2>
      <div class="profiles">${list.map((p, i) => `<button onclick="pickProfile(${i})"><span>${esc(p.emoji || '🌸')}</span>${esc(p.name)}${p.pin ? ' 🔒' : ''}</button>`).join('')}</div>
      <div id="pinBox"></div>
      <button onclick="renderLogin('new')">+ Новый ученик</button>
      ${CLOUD.url && CLOUD.key ? `<button onclick="renderLogin('cloud')">Войти в аккаунт</button>` : ''}
      <p class="muted small">Профили хранятся в этом браузере. У каждого ученика свой прогресс, заметки и слова.</p>`;
  } else {
    body = `<h2>Новый ученик</h2>
      <input id="npName" maxlength="30" placeholder="Ваше имя">
      <input id="npPin" maxlength="8" inputmode="numeric" placeholder="PIN-код (необязательно)">
      <div class="theme-row">${['🌸','🌿','🐯','🦊','🐼','⭐'].map((e, i) => `<button type="button" class="emo${i ? '' : ' selected'}" onclick="document.querySelectorAll('.emo').forEach(b=>b.classList.remove('selected'));this.classList.add('selected')">${e}</button>`).join('')}</div>
      <button class="primary" onclick="createProfile()">Начать обучение</button>
      ${list.length ? `<button onclick="renderLogin('pick')">← К списку учеников</button>` : ''}
      ${CLOUD.url && CLOUD.key ? `<button onclick="renderLogin('cloud')">Войти в аккаунт</button>` : ''}
      <p id="lgMsg" role="status"></p>
      <p class="muted small">PIN нужен, чтобы другой человек на этом компьютере не открыл ваш профиль.</p>`;
  }
  document.body.insertAdjacentHTML('beforeend', `<div id="loginOverlay" class="login"><div class="panel loginbox"><h1>안녕하세요! 👋</h1>${body}</div></div>`);
  setTimeout(() => document.querySelector('#loginOverlay input')?.focus(), 50);
}

async function createProfile() {
  const name = $('npName').value.trim();
  if (!name) { $('lgMsg').textContent = 'Введите имя.'; return; }
  const list = profiles();
  if (list.some(p => p.name.toLowerCase() === name.toLowerCase())) { $('lgMsg').textContent = 'Такое имя уже есть. Выберите его в списке или введите другое.'; return; }
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const emoji = document.querySelector('.emo.selected')?.textContent || '🌸';
  const p = { id, name, emoji, pin: await hashPin($('npPin').value.trim()) };
  list.push(p); setProfiles(list);
  // Первый ученик получает прогресс, который был накоплен до появления профилей.
  let data = null;
  if (list.length === 1) { try { data = JSON.parse(localStorage.getItem('hangul-study-v1') || 'null'); } catch (e) {} }
  startSession({ id, name, kind: 'local' }, data);
}

function pickProfile(i) {
  const p = profiles()[i];
  if (p.pin) {
    $('pinBox').innerHTML = `<p>${esc(p.name)}, введите PIN-код:</p><input id="pinIn" type="password" inputmode="numeric" onkeydown="if(event.key==='Enter')checkPin(${i})"><button class="primary" onclick="checkPin(${i})">Войти</button><p id="lgMsg"></p>`;
    $('pinIn').focus();
    return;
  }
  openProfile(p);
}
async function checkPin(i) {
  const p = profiles()[i];
  if (await hashPin($('pinIn').value.trim()) === p.pin) openProfile(p);
  else $('lgMsg').textContent = 'Неверный PIN-код.';
}
function openProfile(p) {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KS_PREFIX + p.id) || 'null'); } catch (e) {}
  startSession({ id: p.id, name: p.name, kind: 'local' }, data);
}

/* ---------- Облачный вход ---------- */
async function loadCloud() {
  if (!(CLOUD.url && CLOUD.key)) return null;
  if (cloud) return cloud;
  await new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = ok; s.onerror = fail; document.head.appendChild(s);
  });
  cloud = window.supabase.createClient(CLOUD.url, CLOUD.key);
  return cloud;
}
async function cloudLogin() {
  const msg = $('lgMsg'); msg.textContent = 'Входим…';
  try {
    await loadCloud();
    const { data, error } = await cloud.auth.signInWithPassword({ email: $('lgEmail').value.trim(), password: $('lgPass').value });
    if (error) { msg.textContent = error.message.includes('Invalid') ? 'Неверная почта или пароль.' : error.message.includes('confirm') ? 'Подтвердите почту: откройте письмо и нажмите ссылку.' : 'Ошибка: ' + error.message; return; }
    await openCloudUser(data.user);
  } catch (e) { msg.textContent = 'Не удалось подключиться. Проверьте интернет.'; }
}
async function cloudSignup() {
  const msg = $('lgMsg'); msg.textContent = 'Создаём аккаунт…';
  try {
    await loadCloud();
    const email = $('lgEmail').value.trim(), password = $('lgPass').value;
    if (password.length < 6) { msg.textContent = 'Пароль должен быть не короче 6 символов.'; return; }
    const { data, error } = await cloud.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
    if (error) { msg.textContent = 'Ошибка: ' + error.message; return; }
    if (data.session) await openCloudUser(data.user);
    else msg.textContent = 'Готово! Мы отправили письмо на ' + email + '. Откройте его, нажмите ссылку и потом войдите.';
  } catch (e) { msg.textContent = 'Не удалось подключиться. Проверьте интернет.'; }
}
async function openCloudUser(u) {
  const { data } = await cloud.from('progress').select('data').eq('user_id', u.id).maybeSingle();
  startSession({ id: u.id, name: (u.email || 'Ученик').split('@')[0], kind: 'cloud' }, data ? data.data : null);
}

/* ---------- Озвучка: только корейский, настоящие записи, где они есть ---------- */
const SND = {};
if (typeof VOCAB !== 'undefined') for (const r of VOCAB) if (r[5] && !SND[r[0]]) SND[r[0]] = VOCAB_SND + r[5];
let audioEl = null;
function recordingFor(t) { const k = String(t).trim().replace(/[?!.。]+$/, ''); return SND[k] || null; }
const ttsSpeak = speak;
speak = function (t, lang = 'ko-KR') {
  if (lang !== 'ko-KR') return;          // русский текст больше не читается роботом
  const url = recordingFor(t);
  if (url) { playRecording(url, t); return; }
  ttsSpeak(t, 'ko-KR');
};
function playRecording(url, label, onend, word) {
  stopAudio();
  audioEl = new Audio(url);
  audioEl.playbackRate = Number($('rate').value) || 1;
  audioEl.volume = Number($('volume')?.value || 1);
  $('playing').textContent = '🎙 ' + label + ' (запись диктора)';
  const fb = word || label;
  const myToken = token;
  audioEl.onended = () => { if (onend && myToken === token) onend(); else $('playing').textContent = '🎧 Прослушивание завершено'; };
  audioEl.onerror = () => { if (myToken === token) ttsSpeak(fb, 'ko-KR'); };
  audioEl.play().catch(e => { if (myToken === token && e.name !== 'AbortError') ttsSpeak(fb, 'ko-KR'); });
}
const oldStop = stopAudio;
stopAudio = function () { if (audioEl) { audioEl.pause(); audioEl = null; } oldStop(); };
const oldPause = pauseAudio, oldResume = resumeAudio;
pauseAudio = function () { if (audioEl) audioEl.pause(); oldPause(); };
resumeAudio = function () { if (audioEl) audioEl.play(); oldResume(); };
// «Урок целиком»: только корейские буквы и примеры, без чтения объяснений и переводов
playLesson = function (i = state.current) {
  stopAudio();
  const l = lessons[i];
  queue = [...l.letters.map(x => [x[2], 'ko-KR']), ...l.examples.map(x => [x[0], 'ko-KR'])];
  nextAudio(token);
};
// в очереди тоже используем записи диктора, если они есть
const ttsNext = nextAudio;
nextAudio = function (id) {
  if (id !== token) return;
  const item = queue[0];
  if (item) {
    const url = recordingFor(item[0]);
    if (url) {
      queue.shift();
      const keep = queue.slice();
      playRecording(url, item[0], () => { queue = keep; nextAudio(token); });
      return;
    }
  }
  ttsNext(id);
};

/* ---------- Уроки: убираем озвучку объяснения роботом ---------- */
const lessonOpen = openLesson;
openLesson = function (i) {
  lessonOpen(i);
  document.querySelectorAll('#main button').forEach(b => { if (b.textContent.includes('Объяснение')) b.remove(); });
  // Задание на слух: выбор перевода вместо ввода текста
  const quiz = document.querySelector('.quiz');
  const h = [...quiz.querySelectorAll('h3')].find(x => x.textContent.includes('на слух'));
  if (h) {
    while (h.nextSibling) h.nextSibling.remove();
    h.remove();
    const ex = lessons[i].examples;
    const pick = ex[Math.floor(Math.random() * ex.length)];
    const wrong = lessons.flatMap(l => l.examples).filter(x => x[1] !== pick[1]).sort(() => Math.random() - .5).slice(0, 3);
    const opts = [pick, ...wrong].sort(() => Math.random() - .5);
    quiz.insertAdjacentHTML('beforeend', `<h3>Проверьте понимание на слух</h3><p>Нажмите ♫, послушайте и выберите перевод.</p><button class="primary" onclick="speak(this.dataset.ko)" data-ko="${esc(pick[0])}">♫ Прослушать задание</button><div class="opts">${opts.map(o => `<button onclick="this.classList.add(this.dataset.ok?'correct':'wrong');$('listenResult').textContent=this.dataset.ok?'Верно! 잘했어요!':'Попробуйте ещё раз.'" ${o === pick ? 'data-ok="1"' : ''}>${esc(o[1])}</button>`).join('')}</div><p id="listenResult" role="status"></p>`);
  }
};

/* ---------- Большой словарь уровней 1–2 ---------- */
let dictLevel = 'all', dictQuery = '', dictLimit = 60, cardIdx = 0, cardDeck = [];
function vocabRows() {
  const base = typeof VOCAB !== 'undefined' ? VOCAB : [];
  const course = lessons.flatMap(l => l.examples).map(([ko, ru]) => [ko, ru, '', 0, '', '', '']);
  let rows = dictLevel === 'course' ? course : dictLevel === 'mine' ? [...course, ...base].filter(r => state.words.includes(r[0])) : base.filter(r => dictLevel === 'all' || String(r[3]) === dictLevel);
  if (dictLevel === 'mine') rows = rows.filter((r, i, a) => a.findIndex(x => x[0] === r[0]) === i);
  const q = dictQuery.trim().toLowerCase();
  if (q) rows = rows.filter(r => r[0].includes(q) || r[1].toLowerCase().includes(q));
  return rows;
}
function vocabItem(r) {
  const [ko, ru, pos, lv, pr, , ex] = r;
  const known = state.known.includes(ko);
  return `<div class="vword${known ? ' known' : ''}"><div><b lang="ko">${esc(ko)}</b> ${pr ? `<small class="muted">[${esc(pr)}]</small>` : ''} ${pos ? `<small class="tag">${esc(pos)}</small>` : ''} ${lv ? `<small class="tag">ур. ${lv}</small>` : ''}<div>${esc(ru)}</div>${ex ? `<div class="vex" lang="ko">${esc(ex)} <button class="mini" onclick="speak(this.dataset.ko)" data-ko="${esc(ex)}" title="Прослушать пример">🔊</button></div>` : ''}</div><div class="vbtns"><button onclick="speak(this.dataset.ko)" data-ko="${esc(ko)}" title="${recordingFor(ko) ? 'Запись диктора' : 'Озвучка'}">${recordingFor(ko) ? '🎙' : '🔊'}</button><button data-word="${esc(ko)}" onclick="saveWord(this)" title="В мои слова">${state.words.includes(ko) ? '★' : '☆'}</button></div></div>`;
}
function renderDict() {
  const rows = vocabRows();
  $('dictList').innerHTML = (rows.length ? rows.slice(0, dictLimit).map(vocabItem).join('') : '<p>Ничего не найдено</p>') + (rows.length > dictLimit ? `<button onclick="dictLimit+=60;renderDict()">Показать ещё (${rows.length - dictLimit})</button>` : '');
  $('dictCount').textContent = rows.length + ' слов';
}
function setDictLevel(l) { dictLevel = l; dictLimit = 60; document.querySelectorAll('.lvbtn').forEach(b => b.classList.toggle('selected', b.dataset.l === l)); renderDict(); }

function startCards() {
  cardDeck = vocabRows().filter(r => !state.known.includes(r[0])).sort(() => Math.random() - .5).slice(0, 20);
  cardIdx = 0; showCard();
}
function showCard(reveal) {
  const box = $('cardBox');
  if (!cardDeck.length) { box.innerHTML = '<p>В этом наборе все слова уже отмечены как выученные 🎉</p>'; return; }
  if (cardIdx >= cardDeck.length) { box.innerHTML = `<p>Набор пройден! 잘했어요! Выучено слов: ${state.known.length}.</p><button class="primary" onclick="startCards()">Ещё 20 слов</button>`; markDay(); return; }
  const r = cardDeck[cardIdx];
  box.innerHTML = `<div class="flash"><small>${cardIdx + 1} из ${cardDeck.length}</small><div class="big" lang="ko">${esc(r[0])}</div><button onclick="speak(this.dataset.ko)" data-ko="${esc(r[0])}">${recordingFor(r[0]) ? '🎙' : '🔊'} Послушать</button>${reveal ? `<p class="ans">${esc(r[1])}</p>${r[6] ? `<p class="vex" lang="ko">${esc(r[6])}</p>` : ''}<button class="primary" onclick="cardKnown(true)">✓ Знаю</button> <button onclick="cardKnown(false)">↻ Повторить позже</button>` : `<p></p><button class="primary" onclick="showCard(true)">Показать перевод</button>`}</div>`;
}
function cardKnown(ok) {
  const w = cardDeck[cardIdx][0];
  if (ok) { if (!state.known.includes(w)) state.known.push(w); }
  else { cardDeck.push(cardDeck[cardIdx]); }
  save(); cardIdx++; showCard();
}

/* ---------- Тренировка на слух (записи дикторов) ---------- */
let listenItem = null, listenScore = { ok: 0, all: 0 }, listenLevel = '1';
function listenNext() {
  const pool = (typeof VOCAB !== 'undefined' ? VOCAB : []).filter(r => r[5] && String(r[3]) === listenLevel);
  if (!pool.length) { $('listenBox').innerHTML = '<p>Словарь не загрузился.</p>'; return; }
  listenItem = pool[Math.floor(Math.random() * pool.length)];
  const wrong = pool.filter(r => r[1] !== listenItem[1]).sort(() => Math.random() - .5).slice(0, 3);
  const opts = [listenItem, ...wrong].sort(() => Math.random() - .5);
  $('listenBox').innerHTML = `<p>Счёт: ${listenScore.ok} из ${listenScore.all}</p><button class="primary" onclick="playRecording(VOCAB_SND+listenItem[5],'слово',null,listenItem[0])">♫ Прослушать слово</button><div class="opts">${opts.map(o => `<button onclick="listenAnswer(this,${o === listenItem})">${esc(o[1])}</button>`).join('')}</div><p id="listenRes" role="status"></p>`;
  playRecording(VOCAB_SND + listenItem[5], 'слово', null, listenItem[0]);
}
function listenAnswer(b, ok) {
  if (b.parentNode.dataset.done) return;
  b.parentNode.dataset.done = 1;
  listenScore.all++; if (ok) listenScore.ok++;
  b.classList.add(ok ? 'correct' : 'wrong');
  $('listenRes').innerHTML = (ok ? 'Верно! 잘했어요! ' : 'Это было: ') + `<b lang="ko">${esc(listenItem[0])}</b> — ${esc(listenItem[1])} <button class="primary" onclick="listenNext()">Дальше →</button>`;
  if (ok) markDay();
}

/* ---------- Новые страницы ---------- */
const prevShow = show;
show = function (k) {
  const m = $('main');
  if (k === 'dict') {
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('selected', b.dataset.page === k));
    m.innerHTML = `<section class="panel"><h2>Словарь</h2><p>${typeof VOCAB !== 'undefined' ? VOCAB.length : 0} слов уровней 1–2 (это уровень TOPIK I) с переводом на русский и примерами. 🎙 означает запись живого диктора.</p>
      <div class="theme-row">${[['all', 'Все'], ['1', 'Уровень 1'], ['2', 'Уровень 2'], ['course', 'Из уроков'], ['mine', '★ Мои слова']].map(([l, n]) => `<button class="lvbtn${dictLevel === l ? ' selected' : ''}" data-l="${l}" onclick="setDictLevel('${l}')">${n}</button>`).join('')}</div><p></p>
      <input placeholder="Поиск по-корейски или по-русски" value="${esc(dictQuery)}" oninput="dictQuery=this.value;dictLimit=60;renderDict()">
      <p class="muted"><span id="dictCount"></span> · Выучено: ${state.known.length} · <a href="#" onclick="show('cards');return false">Учить карточками →</a></p>
      <div id="dictList"></div><p class="muted small">Источник: Базовый словарь корейского языка (한국어기초사전), Национальный институт корейского языка, лицензия CC BY-SA 2.0 KR. Подробнее в разделе «Ресурсы».</p></section>`;
    renderDict(); window.scrollTo(0, 0); return;
  }
  if (k === 'cards') {
    m.innerHTML = `<section class="panel"><h2>Карточки</h2><p>Набор из 20 слов, которые вы ещё не отметили как выученные. Сейчас выбран раздел: <b>${{ all: 'все слова', '1': 'уровень 1', '2': 'уровень 2', course: 'слова из уроков', mine: 'мои слова' }[dictLevel]}</b>. Сменить раздел можно в <a href="#" onclick="show('dict');return false">словаре</a>.</p><div id="cardBox"></div></section>`;
    startCards(); window.scrollTo(0, 0); return;
  }
  if (k === 'audio') {
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('selected', b.dataset.page === k));
    m.innerHTML = `<section class="panel"><h2>Тренировка на слух</h2><p>Слово читает живой диктор. Послушайте и выберите правильный перевод.</p><div class="theme-row">${[['1', 'Уровень 1'], ['2', 'Уровень 2']].map(([l, n]) => `<button class="${listenLevel === l ? 'selected' : ''}" onclick="listenLevel='${l}';show('audio');listenNext()">${n}</button>`).join('')}</div><div id="listenBox"><p></p><button class="primary" onclick="listenNext()">▶ Начать</button></div></section>
      <section class="panel"><h2>Примеры уроков</h2><p>Звучат только корейские слова и фразы.</p>${lessons.map(l => `<div class="example"><span>${l.i + 1}. ${l.title}</span><button onclick="playLesson(${l.i})">▶ Слушать</button></div>`).join('')}</section>`;
    window.scrollTo(0, 0); return;
  }
  prevShow(k);
  if (k === 'resources') m.insertAdjacentHTML('beforeend', `<section class="panel"><h3>Источники и лицензии</h3>
    <p><b>Словарь уровней 1–2, переводы, примеры и записи дикторов</b>: <a href="https://krdict.korean.go.kr/rus/mainAction" target="_blank" rel="noopener">Базовый словарь корейского языка (한국어기초사전)</a>, Национальный институт корейского языка. Лицензия <a href="https://creativecommons.org/licenses/by-sa/2.0/kr/" target="_blank" rel="noopener">CC BY-SA 2.0 KR</a>. Данные подготовлены проектом <a href="https://github.com/basickorean/basickorean-vocab" target="_blank" rel="noopener">basickorean-vocab</a>; на этом сайте выбраны слова уровней 1–2 и сокращены переводы. Список слов этого сайта (файл slovar.js) распространяется на тех же условиях.</p>
    <p><b>Уровни слов</b>: 국제 통용 한국어 표준 교육과정 (Международная стандартная программа корейского языка), Национальный институт корейского языка.</p>
    <p><b>Ещё полезно</b>: <a href="https://tatoeba.org/ru" target="_blank" rel="noopener">Tatoeba</a> (предложения с переводом), <a href="https://lingualibre.org" target="_blank" rel="noopener">Lingua Libre</a> (произношение), <a href="https://www.topikguide.com/previous-papers/" target="_blank" rel="noopener">прошлые варианты TOPIK</a>.</p></section>`);
};
// быстрый доступ «Карточки» на главной теперь ведёт в настоящие карточки
const homeShow = show;
show = function (k) { homeShow(k); if (k === 'home') document.querySelectorAll('.quick button').forEach(b => { if (b.textContent.includes('Карточки')) b.setAttribute('onclick', "show('cards')"); }); };

/* ---------- Стили для новых частей ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
body.locked{overflow:hidden}
.login{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:linear-gradient(135deg,#ffe3efee,#fff6fbee);backdrop-filter:blur(6px);padding:16px}
.dark .login{background:#201c2bee}
.loginbox{max-width:420px;width:100%;text-align:center}
.loginbox input{width:100%;margin:6px 0;box-sizing:border-box}
.loginbox button{margin:5px 3px}
.profiles{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:10px 0}
.profiles button{min-width:110px;padding:12px}
.profiles button span{display:block;font-size:30px}
.emo.selected,.lvbtn.selected,.theme-row button.selected{outline:2px solid #ed7ba5}
.userbar{display:flex;gap:6px;align-items:center;font-size:13px;white-space:nowrap}
.userbar button{padding:4px 8px}
.small{font-size:12px}.muted{opacity:.75}
.vword{display:flex;justify-content:space-between;gap:10px;padding:10px 4px;border-bottom:1px solid var(--line)}
.vword b{font-size:19px}.vword.known b:after{content:" ✓";color:#3a9b63;font-size:14px}
.vex{font-size:14px;opacity:.85;margin-top:3px}
.vbtns{display:flex;gap:4px;align-items:start}
.tag{border:1px solid var(--line);border-radius:8px;padding:0 5px;font-size:11px}
button.mini{padding:0 4px;font-size:12px}
.flash{text-align:center;padding:14px}.flash .big{font-size:46px;margin:14px 0}.flash .ans{font-size:20px}
.opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:10px 0}
@media(max-width:480px){.opts{grid-template-columns:1fr}}
</style>`);

/* ---------- Запуск ---------- */
(async function boot() {
  const last = localStorage.getItem(KS_LAST) || '';
  if (CLOUD.url && CLOUD.key) {
    try {
      await loadCloud();
      const { data } = await cloud.auth.getSession();
      if (data.session) { await openCloudUser(data.session.user); return; }
    } catch (e) { console.warn(e); }
  }
  if (last.startsWith('local:')) {
    const p = profiles().find(x => x.id === last.slice(6));
    if (p && !p.pin) { openProfile(p); return; }
  }
  renderLogin();
})();

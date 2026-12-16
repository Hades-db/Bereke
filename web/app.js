/* Bereke — клиентское приложение (PWA). Экраны по UI-макетам: вход, главная, каталог, карточка товара,
   анкета → KYC → скоринг → договор с SMS-подписью, график платежей, профиль, чат поддержки. */
const S = {
  me: null, tab: 'home', products: [], categories: [], cat: 'all', brand: 'Все', sort: 'popular', q: '', favs: new Set(JSON.parse(localStorage.getItem('bereke_favs') || '[]')),
  active: null, color: null, storage: null, months: 12, down: 0, calc: null,
  flow: false, step: 1, draft: null, application: null, installments: [], form: {}, consent: true, previews: {},
  scoring: null, signFor: null, signCode: '', otpSent: false, devCode: '', phoneRaw: '',
  instId: null, chat: false, chatLog: null, notifSeen: false, resendUntil: 0, resendFn: null,
};
const $ = (id) => document.getElementById(id);
const CAT_ICON = { phones: 'phone', laptops: 'laptop', tablets: 'tablet', tv: 'tv', audio: 'headphones', watches: 'watch', appliances: 'fridge', gaming: 'gamepad', jewelry: 'gem', gold: 'goldbar' };
const CAT_SHORT = { phones: 'Смартфоны', laptops: 'Ноутбуки', tablets: 'Планшеты', tv: 'Телевизоры', audio: 'Аудио', watches: 'Часы', appliances: 'Для дома', gaming: 'Игры', jewelry: 'Украшения', gold: 'Золото' };
const colorLabel = (p) => ({ jewelry: 'Металл', gold: 'Проба' })[p.category] || 'Цвет';
const grams = (v) => { const m = String(v || '').match(/^(\d+(?:[.,]\d+)?)\s*г$/); return m ? Number(m[1].replace(',', '.')) : 0; };
const variantOf = (device, p) => device.replace(p.name, '').trim();
const catName = (id) => (S.categories.find((c) => c.id === id) || {}).name || 'Каталог';
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const dLong = (iso, capital) => { if (!iso) return '—'; const [y, m, d] = iso.split('-').map(Number); const mm = capital ? cap(MON[m - 1]) : MON[m - 1]; return `${d} ${mm}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
const monthsTxt = (n) => `${n} ${plural(n, 'месяц', 'месяца', 'месяцев')}`;
const title = (p) => {
  if (p.category === 'jewelry' || p.category === 'gold') return p.name; // бренд показываем отдельно
  const m = p.name.match(/^([А-Яа-яЁё][А-Яа-яЁё\s]*?)\s+([A-Za-z0-9].*)$/); // «Холодильник RB38» → «Холодильник Samsung RB38»
  if (m) return `${m[1]} ${p.brand} ${m[2]}`;
  return p.brand === 'Xiaomi' && p.name.startsWith('Xiaomi') ? p.name : `${p.brand} ${p.name}`;
};
const colorsOf = (p) => (p.colors && p.colors.length ? p.colors : [{ name: p.color_name, hex: p.color_hex }]);
const tinted = (p, colorName) => { const c = colorsOf(p).find((x) => x.name === colorName) || colorsOf(p)[0]; return { ...p, color_hex: c.hex, color_name: c.name }; };
const maskPhone = (ph) => { const d = ph.replace(/\D/g, ''); return `+996 (${d.slice(3, 6)}) ••• •${d.slice(-2)}`; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const available = () => Math.max(0, S.me.credit_limit - S.installments.filter((i) => i.status === 'Активна').reduce((s, i) => s + i.remaining, 0));

function toast(msg, isErr) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div'); t.className = 'toast' + (isErr ? ' err' : '');
  t.innerHTML = I(isErr ? 'info' : 'check', 17, 2.2) + `<span>${esc(msg)}</span>`;
  $('device').appendChild(t); requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}
async function act(fn) { try { await fn(); } catch (e) { toast(e.message, true); } render(); }
function go(fn) { fn(); render(); $('screen').scrollTop = 0; }

/* ---------- boot & data ---------- */
async function boot() {
  const tick = () => { const d = new Date(); $('clock').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  tick(); setInterval(tick, 30000); setInterval(tickResend, 1000);
  [S.products, S.categories] = await Promise.all([API.get('/products'), API.get('/categories')]);
  if (API.token) { try { await loadUser(); } catch { API.setToken(''); } }
  render();
}
async function loadUser() {
  S.me = await API.get('/me');
  const [inst, apps] = await Promise.all([API.get('/installments'), API.get('/applications')]);
  S.installments = inst;
  S.application = apps.find((a) => ['review', 'approved', 'rejected'].includes(a.status)) || null;
}

/* ---------- router ---------- */
function goTab(t) { go(() => { S.tab = t; S.active = null; S.flow = false; S.instId = null; S.chat = false; }); }
function back() {
  go(() => {
    if (S.chat) S.chat = false;
    else if (S.active) S.active = null;
    else if (S.instId) S.instId = null;
    else if (S.flow && !S.application && S.draft && S.step === 2) { saveForm(); S.step = 1; }
    else S.flow = false;
  });
}
function render() {
  const el = $('screen'), y = el.scrollTop;
  const hl = S.active || S.flow ? 'catalog' : S.instId ? 'payments' : S.tab;
  const tabs = [['home', 'home', 'Главная'], ['catalog', 'grid', 'Каталог'], ['payments', 'wallet', 'Платежи'], ['profile', 'user', 'Профиль']];
  const pending = !!(S.draft || S.application);
  $('tabBar').innerHTML = tabs.map(([k, ic, l]) => `<button class="tab ${hl === k ? 'active' : ''}" onclick="goTab('${k}')">${I(ic, 24, hl === k ? 2 : 1.6)}<span>${l}</span>${k === 'home' && pending ? '<span class="dot"></span>' : ''}</button>`).join('');
  $('tabBar').classList.toggle('hidden', !S.me || S.chat);
  el.style.paddingBottom = S.chat || !S.me ? '0' : '';
  if (!S.me) el.innerHTML = authView();
  else if (S.chat) el.innerHTML = chatView();
  else if (S.active) el.innerHTML = productView();
  else if (S.flow) el.innerHTML = flowView();
  else if (S.instId) el.innerHTML = scheduleView();
  else el.innerHTML = { home: homeView, catalog: catalogView, payments: paymentsView, profile: profileView }[S.tab]();
  el.scrollTop = y;
  tickResend();
  if (S.chat) { const b = $('chatBody'); if (b) b.scrollTop = b.scrollHeight; }
  if (S.flow && S.application && S.application.status === 'approved' && S.signFor !== S.application.id) sendSignCode();
}
const navbar = (t, { sub = '', backBtn = true, right = '' } = {}) => `<div class="navbar"><div class="l">${backBtn ? `<button class="nbtn" onclick="back()">${I('left', 22, 2)}</button>` : ''}</div>
  <div class="ttl"><h1>${esc(t)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div><div class="r">${right}</div></div>`;
const bellBtn = () => `<button class="nbtn" onclick="openSheet('notifSheet')">${I('bell', 21)}${S.notifSeen ? '' : '<span class="pip"></span>'}</button>`;
const themeBtn = () => `<button class="nbtn" title="Тема оформления" onclick="Theme.toggle()">${I(Theme.isDark() ? 'sun' : 'moon', 20)}</button>`;
const chatBtn = () => `<button class="nbtn" onclick="openChat()">${I('chat', 21)}</button>`;

/* ---------- OTP inputs ---------- */
const otpBoxes = (id, val = '') => `<div class="otp-row" id="${id}">${[0, 1, 2, 3].map((i) => `<input class="otp-box ${val[i] ? 'filled' : ''}" inputmode="numeric" autocomplete="one-time-code" maxlength="1" value="${esc(val[i] || '')}" oninput="otpInput(this)" onkeydown="otpKey(event,this)" onpaste="otpPaste(event,this)">`).join('')}</div>`;
const otpVal = (id) => [...document.querySelectorAll(`#${id} input`)].map((x) => x.value).join('');
function otpInput(el) {
  el.value = el.value.replace(/\D/g, '').slice(-1); el.classList.toggle('filled', !!el.value);
  if (el.value && el.nextElementSibling) el.nextElementSibling.focus();
  const id = el.parentElement.id; if (otpVal(id).length === 4) (id === 'otpLogin' ? verifyOtp : sign)();
}
function otpKey(e, el) { if (e.key === 'Backspace' && !el.value && el.previousElementSibling) el.previousElementSibling.focus(); }
function otpPaste(e, el) {
  const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4); if (!d) return; e.preventDefault();
  [...el.parentElement.children].forEach((x, i) => { x.value = d[i] || ''; x.classList.toggle('filled', !!x.value); });
  if (d.length === 4) (el.parentElement.id === 'otpLogin' ? verifyOtp : sign)();
}
function startResend(sec, fn) { S.resendUntil = Date.now() + sec * 1000; S.resendFn = fn; }
function tickResend() {
  const el = $('resend'); if (!el) return;
  const left = Math.ceil((S.resendUntil - Date.now()) / 1000);
  el.innerHTML = left > 0 ? `Отправить повторно через ${left} сек` : `<button onclick="${S.resendFn}">Отправить код повторно</button>`;
}

/* ---------- auth ---------- */
function authView() {
  return `<div class="auth">
    <div class="brand">${Brand.logo(40)}</div>
    <h1>Вход по номеру телефона</h1><p class="lead">Войдите или зарегистрируйтесь</p>
    <div class="phone-row"><div class="cc">${Brand.flag()}<span>+996</span>${I('down', 14, 2)}</div>
      <input class="input" id="phone" inputmode="tel" placeholder="(700) 123-456" value="${esc(S.phoneRaw)}" maxlength="13" oninput="this.value=fmtPhone(this.value);S.phoneRaw=this.value" onkeydown="if(event.key==='Enter')requestOtp()"></div>
    ${S.otpSent ? `<div class="otp-lbl">Введите код из SMS</div>${otpBoxes('otpLogin', S.devCode)}<div class="resend" id="resend"></div>
      ${S.devCode ? `<div class="resend" style="margin-top:4px">Демо: код подставлен автоматически</div>` : ''}` : ''}
    <button class="btn btn-primary" style="margin-top:20px" onclick="${S.otpSent ? 'verifyOtp()' : 'requestOtp()'}">${S.otpSent ? 'Продолжить' : 'Получить код'} ${I('arrow', 18, 2)}</button>
    <button class="face" onclick="toast('Face ID станет доступен после первого входа')">${I('faceid', 36, 1.4)}</button>
    <label class="check legal"><input type="checkbox" id="agree" ${S.consent ? 'checked' : ''} onchange="S.consent=this.checked"><span class="box">${I('check', 12, 3)}</span>
      <span>Согласен с <a href="#" onclick="openTerms();return false">правилами сервиса</a> и <a href="#" onclick="openTerms();return false">политикой конфиденциальности</a> Bereke</span></label>
  </div>`;
}
function fmtPhone(v) { const d = v.replace(/\D/g, '').slice(0, 9); if (!d) return ''; let s = '(' + d.slice(0, 3); if (d.length >= 3) s += ')'; if (d.length > 3) s += ' ' + d.slice(3, 6); if (d.length > 6) s += '-' + d.slice(6); return s; }
const fullPhone = () => '+996' + S.phoneRaw.replace(/\D/g, '');
function requestOtp(resend) {
  act(async () => {
    if (!S.consent) throw new Error('Примите правила сервиса, чтобы продолжить');
    const r = await API.post('/auth/request-otp', { phone: fullPhone() });
    S.otpSent = true; S.devCode = r.dev_code || ''; startResend(59, 'requestOtp(true)');
    if (resend) toast('Код отправлен повторно');
  });
  setTimeout(() => { const f = document.querySelector('#otpLogin input'); if (f && !S.devCode) f.focus(); }, 50);
}
function verifyOtp() {
  act(async () => {
    const code = otpVal('otpLogin'); if (code.length < 4) throw new Error('Введите 4 цифры из SMS');
    const r = await API.post('/auth/verify', { phone: fullPhone(), code });
    API.setToken(r.token); S.otpSent = false; S.devCode = '';
    if (r.user.role === 'admin') { location.href = 'admin.html'; return; }
    await loadUser(); S.tab = 'home';
  });
}
function openTerms() {
  $('docBody').innerHTML = `<div class="doc-text"><h4>Правила сервиса Bereke</h4><p>Сервис позволяет приобрести технику в рассрочку у партнёров Bereke. Решение принимается на основании данных ID-карты, селфи и кредитной истории (КИБ «Ишеним»).</p>
    <h4>Персональные данные</h4><p>Данные обрабатываются в соответствии с Законом КР «Об информации персонального характера», хранятся в зашифрованном виде и не передаются третьим лицам, кроме кредитного бюро и платёжных партнёров.</p>
    <h4>Досрочное погашение</h4><p>Без комиссий и штрафов, в любой день — полностью или частично.</p></div>`;
  openSheet('docSheet');
}

/* ---------- home ---------- */
function homeView() {
  const first = (S.me.name || '').split(' ')[1] || (S.me.name || '').split(' ')[0] || '';
  const a = S.application, d = S.draft;
  const next = S.installments.filter((i) => i.status === 'Активна' && i.next_date).sort((x, y) => x.next_date.localeCompare(y.next_date))[0];
  const pop = [...S.products].sort((x, y) => y.popular - x.popular).slice(0, 6);
  const appCard = a ? ({
    review: ['clock', 'badge-amber', 'На проверке', `Заявка ${a.number}`, 'Специалист проверит данные в течение 15 минут'],
    approved: ['check', 'badge-solid', 'Одобрено', 'Подпишите договор', `${a.device} · ${fmt(a.monthly)}/мес`],
    rejected: ['xcircle', 'badge-red', 'Отказ', `Заявка ${a.number}`, a.score_note],
  })[a.status] : d ? ['docs', 'badge-gray', 'Черновик', 'Продолжите оформление', `${d.product.name} ${d.storage} · ${fmt(d.calc.monthly)}/мес`] : null;
  return `<div class="homebar">${Brand.logo(28)}<div class="hbtns" style="display:flex">${themeBtn()}${chatBtn()}${bellBtn()}</div></div>
  <div class="hello"><div class="h">Саламатсызбы${first ? ', ' + esc(first) : ''}!</div><div class="subtitle">Любая техника в рассрочку — без переплаты и визита в банк</div></div>
  <div class="sec">
    <div class="limit-hero"><div class="orn">${Brand.mark(120, '#fff')}</div><div class="k">Ваш лимит рассрочки</div><div class="v num">${fmt(available())}</div>
      <div class="s">Без первого взноса · 0% переплаты до 12 месяцев</div><button class="btn" onclick="goTab('catalog')">Выбрать технику</button></div>
    <div class="sec-h"><h3>Категории</h3><button onclick="openCat('all')">Весь каталог</button></div>
    <div class="cats">${S.categories.map((c) => { const top = S.products.filter((p) => p.category === c.id).sort((a, b) => b.popular - a.popular)[0];
      return `<button class="cat" onclick="openCat('${c.id}')"><div class="art">${top ? Art.render(top, 36, 'back', 46) : I(CAT_ICON[c.id], 24)}</div><span>${CAT_SHORT[c.id] || esc(c.name)}</span></button>`; }).join('')}</div>
    ${(() => { const bar = S.products.find((p) => p.category === 'gold' && /золот/i.test(p.name)); return bar ? `<button class="gold-promo" onclick="openProduct(${bar.id})">
      <div><div class="k">Золото в рассрочку</div><div class="t">Слитки НБКР 999,9</div><div class="s">от ${fmt((bar.option_prices[0] || bar.price) / 12)}/мес · цена фиксируется в договоре</div></div>
      <div class="art">${Art.render({ ...bar, _v: bar.storages[2] || bar.storages[0] }, 86, 'back', 70)}</div></button>` : ''; })()}
    ${appCard ? `<button class="card" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center" onclick="go(()=>{S.flow=true})">
      <div class="next-card" style="border:0;padding:0;margin:0"><div class="ico">${I(appCard[0], 20, 2)}</div></div>
      <div style="flex:1;min-width:0"><span class="badge ${appCard[1]}">${appCard[2]}</span><div style="font-weight:600;margin-top:6px">${esc(appCard[3])}</div><div class="subtitle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(appCard[4])}</div></div>
      <span class="muted">${I('right', 18, 2)}</span></button>` : ''}
    ${next ? `<button class="next-card" style="width:100%;text-align:left" onclick="openSchedule(${next.id})"><div class="ico">${I('calendar', 20, 1.9)}</div>
      <div style="flex:1"><div class="subtitle" style="margin:0">Ближайший платёж · ${dLong(next.next_date)}</div><div style="font-size:18px;font-weight:700" class="num">${fmt(next.next_amount)}</div><div class="subtitle" style="margin:0">${esc(next.device)}</div></div>
      <span class="muted">${I('right', 18, 2)}</span></button>` : ''}
    <div class="sec-h" style="margin-top:14px"><h3>Популярное</h3><button onclick="openCat('all')">Все</button></div>
    <div class="hscroll">${pop.map((p) => `<button class="mini" onclick="openProduct(${p.id})"><div class="img">${Art.render(p, 92, 'back', 118)}</div><div class="n">${esc(title(p).replace(p.brand + ' ', ''))}</div><div class="p num">от ${fmt(p.price / 12)}/мес</div></button>`).join('')}</div>
    <div class="sec-h" style="margin-top:18px"><h3>Как это работает</h3></div>
    <div class="how"><div><b>1</b>Выберите товар и срок</div><div><b>2</b>Загрузите ID-карту и селфи</div><div><b>3</b>Подпишите договор по SMS</div></div>
  </div>`;
}

/* ---------- catalog ---------- */
function openCat(id) { go(() => { S.cat = id; S.brand = 'Все'; S.tab = 'catalog'; S.active = null; S.flow = false; S.instId = null; S.chat = false; }); }
function catalogView() {
  const q = S.q.toLowerCase(), cat = q ? 'all' : S.cat;
  const inCat = S.products.filter((p) => cat === 'all' || p.category === cat);
  const brands = ['Все', ...[...new Set(inCat.map((p) => p.brand))].sort()];
  if (!brands.includes(S.brand) && S.brand !== '♥') S.brand = 'Все';
  let list = inCat.filter((p) => (S.brand === 'Все' || (S.brand === '♥' ? S.favs.has(p.id) : p.brand === S.brand)) && (p.name + ' ' + p.brand + ' ' + catName(p.category)).toLowerCase().includes(q));
  list.sort((a, b) => S.sort === 'price_asc' ? a.price - b.price : S.sort === 'price_desc' ? b.price - a.price : b.popular - a.popular);
  return `${navbar(q ? 'Поиск' : cat === 'all' ? 'Каталог' : catName(cat), { backBtn: false, right: bellBtn() })}
  <div class="sec">
    <label class="search">${I('search', 18, 2)}<input id="search" placeholder="Поиск: iPhone, телевизор, PS5…" value="${esc(S.q)}" oninput="S.q=this.value;render();const s=$('search');s.focus();s.setSelectionRange(99,99)"></label>
    <div class="cat-tabs">${[{ id: 'all', name: 'Все' }, ...S.categories].map((c) => `<button class="${cat === c.id ? 'on' : ''}" onclick="S.cat='${c.id}';S.brand='Все';S.q='';render()">${c.id === 'all' ? I('grid', 18, 1.8) : I(CAT_ICON[c.id], 18, 1.8)}${c.id === 'all' ? 'Все' : CAT_SHORT[c.id]}</button>`).join('')}</div>
    <div class="chips scroll" style="margin-top:10px">${[...brands, ...(S.favs.size ? ['♥'] : [])].map((b) => `<button class="chip ${S.brand === b ? 'on' : ''}" onclick="S.brand='${b}';render()">${b === '♥' ? I('heart', 15, 2) + 'Избранное' : b}</button>`).join('')}</div>
    <div class="toolbar"><span class="muted">${list.length} ${plural(list.length, 'товар', 'товара', 'товаров')}</span>
      <select class="select-ghost" onchange="S.sort=this.value;render()">${[['popular', 'Популярные'], ['price_asc', 'Сначала дешевле'], ['price_desc', 'Сначала дороже']].map(([v, l]) => `<option value="${v}" ${S.sort === v ? 'selected' : ''}>${l} ▾</option>`).join('')}</select></div>
    <div class="grid">${list.map((p) => `<button class="pcard" onclick="openProduct(${p.id})">
      <div class="img"><span class="zero">0%</span>${Art.render(p, 112, 'back', 140)}</div>
      <div class="dots">${colorsOf(p).map((c) => `<span style="background:${esc(c.hex)}"></span>`).join('')}</div>
      ${['jewelry', 'gold'].includes(p.category) ? `<div class="full" style="margin:0 0 2px">${esc(p.brand)}</div>` : ''}<div class="nm">${esc(title(p))}</div><div class="mo num">от ${fmt(p.price / 12)}/мес</div><div class="full num">${fmt(p.price)}</div></button>`).join('')}</div>
    ${list.length ? '' : `<div class="empty" style="padding-top:30px"><p>Ничего не найдено</p></div>`}
  </div>`;
}

/* ---------- product ---------- */
async function openProduct(id) {
  S.active = S.products.find((p) => p.id === id);
  S.color = colorsOf(S.active)[0].name; S.storage = S.active.storages[S.active.category === 'phones' ? Math.min(1, S.active.storages.length - 1) : 0]; S.months = 12; S.down = 20; S.calc = null;
  S.flow = false; $('screen').scrollTop = 0;
  await recalc();
}
async function recalc() {
  try { S.calc = await API.post('/calc', { product_id: S.active.id, storage: S.storage, months: S.months, down_pct: S.down }); }
  catch (e) { toast(e.message, true); }
  render();
}
function toggleFav(id) { S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id); localStorage.setItem('bereke_favs', JSON.stringify([...S.favs])); toast(S.favs.has(id) ? 'Добавлено в избранное' : 'Убрано из избранного'); render(); }
function productView() {
  const p = S.active, c = S.calc, fav = S.favs.has(p.id);
  return `${navbar(title(p), { right: `<button class="nbtn" onclick="S.active=null;goTab('catalog');setTimeout(()=>$('search')&&$('search').focus(),50)">${I('search', 20)}</button><button class="nbtn ${fav ? 'on' : ''}" onclick="toggleFav(${p.id})">${fav ? I('heart', 20, 2).replace('fill="none"', 'fill="currentColor"') : I('heart', 20)}</button>` })}
  <div class="hero">${Art.render({ ...tinted(p, S.color), _v: S.storage }, p.category === 'phones' ? 196 : 180, 'duo', 300)}${c ? `<span class="price-tag num">${fmt(c.price)}</span>` : ''}</div>
  <div class="pad">
    <div class="lbl">${colorLabel(p)}</div>
    <div class="chips">${colorsOf(p).map((x) => `<button class="chip soft ${S.color === x.name ? 'on' : ''}" onclick="S.color='${esc(x.name)}';render()"><span class="sw" style="background:${esc(x.hex)}"></span>${esc(x.name)}</button>`).join('')}</div>
    <div class="lbl">${esc(p.option_label || 'Память')}</div>
    <div class="chips row4" style="grid-template-columns:repeat(${Math.min(4, Math.max(p.storages.length, 2))},1fr)">${p.storages.map((s) => `<button class="chip ${S.storage === s ? 'on' : ''}" onclick="S.storage='${esc(s)}';recalc()">${esc(s)}</button>`).join('')}</div>
    <div class="lbl">Срок рассрочки</div>
    <div class="chips row4">${[3, 6, 12, 24].map((m) => `<button class="chip ${S.months === m ? 'on' : ''}" onclick="S.months=${m};recalc()">${m} мес</button>`).join('')}</div>
    <div class="lbl">Первый взнос <span class="num">${S.down}%${c ? ` (${fmt(c.down_amount)})` : ''}</span></div>
    <input type="range" min="0" max="50" step="10" value="${S.down}" style="--p:${S.down * 2}%" oninput="this.style.setProperty('--p',this.value*2+'%')" onchange="S.down=Number(this.value);recalc()">
    ${c ? `<div class="slider-meta num">${fmt(c.price - c.down_amount)} в рассрочку</div>
    <div class="pay-box"><div class="m">Ежемесячный платёж: <b class="num">${fmt(c.monthly)}/мес</b></div>
      <div class="d">Срок: ${monthsTxt(c.months)} • Переплата: ${fmt(c.overpayment)} • Первый взнос: ${fmt(c.down_amount)}</div></div>` : ''}
    ${p.category === 'gold' && c && grams(S.storage) ? `<div class="note-gold">${I('goldbar', 18, 1.8)}<div><b class="num">${fmt(c.price / grams(S.storage))} за грамм</b><span>Цена слитка зафиксирована в договоре на день оформления. Слиток с сертификатом НБКР выдаётся сразу после подписания.</span></div></div>` : ''}
    ${p.category === 'jewelry' ? `<div class="note-gold">${I('gem', 18, 1.8)}<div><b>Сертификат и пробирное клеймо</b><span>Изделие с биркой и паспортом. Размер можно уточнить при получении — бесплатная подгонка в салоне.</span></div></div>` : ''}
    ${S.months === 24 ? `<p class="subtitle" style="margin:-6px 0 12px">На 24 месяца действует наценка 12% — до 12 месяцев без переплаты.</p>` : ''}
    <button class="btn btn-primary" onclick="startApplication()">Оформить рассрочку<span class="tail">${I('right', 18, 2.2)}</span></button>
    <div class="secure">${I('shield', 14, 2)}Без скрытых комиссий · досрочно без штрафов</div>
  </div>`;
}
function startApplication() {
  if (S.application && S.application.status !== 'rejected' && !confirm('У вас уже есть заявка в работе. Заменить её новой?')) return;
  go(() => {
    S.draft = { product: S.active, color: S.color, storage: S.storage, months: S.months, down: S.down, calc: S.calc };
    S.application = null; S.step = 1; S.flow = true; S.active = null;
    S.form = { ...S.form, name: S.form.name ?? S.me.name, pin: S.form.pin ?? S.me.pin };
  });
}

/* ---------- application flow ---------- */
const stepbar = (n) => `<div class="stepbar"><div class="top"><span>Шаг ${n} из 3</span><b>${[0, 33, 66, 100][n]}%</b></div><div class="track"><i style="width:${[0, 33, 66, 100][n]}%"></i></div></div>`;
function flowView() {
  const a = S.application, d = S.draft;
  if (S.scoring) return scoringView();
  if (a && a.status === 'approved') return contractView(a);
  if (a && a.status === 'review') return `${navbar('Заявка')}<div class="status-hero"><div class="circle" style="background:var(--accent-50);color:var(--amber-ink)">${I('clock', 34, 1.8)}</div>
    <h2>Заявка на рассмотрении</h2><p>${esc(a.device)} · ${fmt(a.monthly)}/мес<br>Специалист проверит данные в течение 15 минут. Мы пришлём уведомление.</p></div>
    <div class="sec"><div class="list"><div class="li"><span class="grow muted">Номер заявки</span><b>${esc(a.number)}</b></div><div class="li"><span class="grow muted">Скоринг</span><span>${esc(a.score_note)}</span></div></div>
    <button class="btn btn-tinted" onclick="act(loadUser)">${I('refresh', 18, 2)}Обновить статус</button></div>`;
  if (a && a.status === 'rejected') return `${navbar('Заявка')}<div class="status-hero"><div class="circle" style="background:var(--danger-50);color:var(--danger)">${I('xcircle', 34, 1.8)}</div>
    <h2>Не удалось одобрить</h2><p>${esc(a.score_note)}.<br>Попробуйте модель дешевле, больший первый взнос или другой срок.</p></div>
    <div class="sec"><button class="btn btn-primary" onclick="S.application=null;goTab('catalog')">Подобрать другой вариант</button></div>`;
  if (!d) return `${navbar('Заявка')}<div class="empty"><div class="circle">${I('bag', 32, 1.5)}</div><h3>Нет активной заявки</h3><p>Выберите товар в каталоге</p><button class="btn btn-primary" style="max-width:220px" onclick="goTab('catalog')">В каталог</button></div>`;
  const f = S.form;
  if (S.step === 1) return `${navbar('Оформление заявки')}${stepbar(1)}<div class="sec">
    <div class="card order"><div class="th">${Art.render({ ...tinted(d.product, d.color), _v: d.storage }, 44, 'back', 42)}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(title(d.product))} ${esc(d.storage)}</div><div class="subtitle">${esc(d.color)} · ${fmt(d.calc.monthly)}/мес × ${d.months}</div></div>
      <button class="nbtn" onclick="if(confirm('Удалить черновик заявки?')){S.draft=null;goTab('catalog')}">${I('trash', 18)}</button></div>
    <div class="title" style="margin-top:6px">Анкета заёмщика</div><div class="subtitle" style="margin-bottom:14px">Справки о доходе не нужны — укажите данные как есть</div>
    <div class="field"><label>Место работы</label><input class="input" id="f_employer" value="${esc(f.employer || '')}" placeholder="ОсОО «Ала-Тоо Ритейл»"></div>
    <div class="field"><label>Должность</label><input class="input" id="f_position" value="${esc(f.position || '')}" placeholder="Менеджер по продажам"></div>
    <div class="field"><label>Ежемесячный доход, сом</label><input class="input num" id="f_income" inputmode="numeric" value="${esc(f.income || '')}" placeholder="65 000" oninput="this.value=this.value.replace(/\\D/g,'').replace(/\\B(?=(\\d{3})+(?!\\d))/g,' ')"></div>
    <div class="field"><label>Контактное лицо</label><input class="input" id="f_contact" value="${esc(f.contact || '')}" placeholder="+996 550 987 654 (брат)"></div>
    <button class="btn btn-primary" style="margin-top:4px" onclick="nextStep()">Далее<span class="tail">${I('right', 18, 2.2)}</span></button></div>`;
  const m = S.me, pinOk = /^[12]\d{13}$/.test(f.pin || '');
  return `${navbar('Верификация KYC')}${stepbar(2)}<div class="sec">
    <div class="title">Подтверждение личности</div><div class="subtitle" style="margin-bottom:14px">Загрузите документы для моментального скоринга</div>
    ${docTile('id', 'ID-карта (лицевая сторона)', m.kyc_id, Brand.idFront())}
    ${docTile('id_back', 'ID-карта (оборотная сторона)', m.kyc_id_back, Brand.idBack())}
    ${docTile('selfie', 'Селфи с документом', m.kyc_selfie, Brand.selfie())}
    <div class="field" style="margin-top:14px"><label>ПИН-код (ИНН)</label><div class="input-wrap"><input class="input num" id="f_pin" inputmode="numeric" maxlength="14" value="${esc(f.pin || '')}" placeholder="14 цифр с ID-карты" oninput="this.value=this.value.replace(/\\D/g,'');S.form.pin=this.value;this.nextElementSibling.classList.toggle('hidden',!/^[12]\\d{13}$/.test(this.value))"><span class="ok ${pinOk ? '' : 'hidden'}">${I('check', 12, 3)}</span></div></div>
    <div class="field"><label>ФИО (по паспорту)</label><input class="input" id="f_name" value="${esc(f.name || '')}" placeholder="Токтогулов Азамат Маратович" oninput="S.form.name=this.value"></div>
    <label class="check" style="margin:4px 0 16px"><input type="checkbox" ${S.consent ? 'checked' : ''} onchange="S.consent=this.checked"><span class="box">${I('check', 12, 3)}</span><span>Я даю согласие на проверку кредитной истории в КИБ «Ишеним»</span></label>
    <button class="btn btn-primary" onclick="submitApplication()">Отправить на скоринг</button></div>`;
}
function docTile(kind, t, done, art) {
  const pv = S.previews[kind], round = kind === 'selfie';
  return `<label class="doc ${done ? 'done' : ''}"><div class="wrap"><div class="thumb ${round ? 'round' : ''}">${done ? (pv ? `<img src="${pv.url}" alt="">` : art) : I('upload', 20, 1.8)}</div>${done ? `<span class="tick">${I('check', 10, 3.2)}</span>` : ''}</div>
    <div class="grow"><div class="t">${t}</div>${done ? `<div class="s ok">${kind === 'selfie' ? 'Проверено • Селфи с паспортом' : 'Загружено • ' + esc(pv ? pv.name : (kind === 'id' ? 'id_front.jpg' : 'id_back.jpg'))}</div><div class="a">${kind === 'selfie' ? 'Переснять' : 'Изменить'}</div>` : `<div class="s">Загрузить фото</div>`}</div>
    ${done ? '' : `<span class="muted">${I('camera', 20, 1.7)}</span>`}
    <input type="file" accept="image/*" ${round ? 'capture="user"' : 'capture="environment"'} class="hidden" onchange="uploadKyc('${kind}',this)"></label>`;
}
function saveForm() {
  const v = (id) => ($(id) ? $(id).value : undefined);
  ['employer', 'position', 'income', 'contact', 'pin', 'name'].forEach((k) => { const x = v('f_' + k); if (x !== undefined) S.form[k] = x; });
}
function nextStep() {
  saveForm(); const f = S.form;
  if (!f.employer || f.employer.trim().length < 2) return toast('Укажите место работы', true);
  if (!Number((f.income || '').replace(/\D/g, ''))) return toast('Укажите ежемесячный доход', true);
  if (!f.contact || f.contact.trim().length < 3) return toast('Укажите контактное лицо', true);
  go(() => { S.step = 2; });
}
function uploadKyc(kind, input) {
  const file = input.files[0]; if (!file) return;
  saveForm(); S.previews[kind] = { url: URL.createObjectURL(file), name: file.name };
  act(async () => {
    const fd = new FormData(); fd.append('file', file);
    S.me = await API.req('POST', '/kyc/' + kind, fd, true);
    toast(kind === 'selfie' ? 'Личность подтверждена' : 'Документ распознан');
  });
}
const SCORE_STEPS = ['Проверка ID-карты', 'Сверка селфи с фото документа', 'Запрос в КИБ «Ишеним»', 'Расчёт лимита и решения'];
function scoringView() {
  return `${navbar('Скоринг', { backBtn: false })}${stepbar(3)}<div class="status-hero" style="padding-top:44px"><div class="spinner"></div><h2>Рассматриваем заявку</h2><p>Обычно это занимает меньше минуты</p></div>
  <div class="sec"><div class="list checklist">${SCORE_STEPS.map((t, i) => `<div class="li"><span class="st ${i < S.scoring.step ? 'ok' : i === S.scoring.step ? 'run' : 'wait'}">${i < S.scoring.step ? I('check', 12, 3) : ''}</span>
    <span class="grow" style="${i > S.scoring.step ? 'color:var(--muted)' : ''}">${t}</span></div>`).join('')}</div></div>`;
}
async function submitApplication() {
  saveForm(); const f = S.form, d = S.draft, m = S.me;
  try {
    if (!m.kyc_id || !m.kyc_id_back || !m.kyc_selfie) throw new Error('Загрузите обе стороны ID-карты и селфи');
    if (!/^[12]\d{13}$/.test(f.pin || '')) throw new Error('ПИН должен содержать 14 цифр и начинаться с 1 или 2');
    if (!f.name || f.name.trim().split(/\s+/).length < 2) throw new Error('Укажите ФИО как в паспорте');
    if (!S.consent) throw new Error('Нужно согласие на проверку в КИБ');
    S.me = await API.patch('/me', { name: f.name.trim(), pin: f.pin });
    const req = API.post('/applications', { product_id: d.product.id, storage: d.storage, color: d.color, months: d.months, down_pct: d.down,
      employer: [f.employer, f.position].filter(Boolean).join(', '), income: Number((f.income || '').replace(/\D/g, '')), contact: f.contact });
    req.catch(() => {});
    S.scoring = { step: 0 }; render(); $('screen').scrollTop = 0;
    for (let i = 1; i <= SCORE_STEPS.length; i++) { await sleep(650); S.scoring.step = i; render(); }
    S.application = await req; S.draft = null; S.signFor = null;
  } catch (e) { toast(e.message, true); }
  S.scoring = null; render(); $('screen').scrollTop = 0;
}
const spark = (x, y, s) => `<svg class="spark" style="left:${x}px;top:${y}px" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0Z"/></svg>`;
function contractView(a) {
  const p = S.products.find((x) => x.id === a.product_id);
  return `${navbar('Оформление договора')}<div class="sec">
    <div class="approved">${spark(18, 14, 14)}${spark(36, 44, 8)}${spark(318, 18, 10)}${spark(300, 46, 14)}<h2>Заявка одобрена!</h2><p>Доступный лимит: ${fmt(S.me.credit_limit)}</p></div>
    <div class="card contract"><div class="h">Договор рассрочки № ${esc(a.number)}</div>
      <div class="kv"><span class="k">${p && ['jewelry', 'gold'].includes(p.category) ? 'Товар' : 'Устройство'}:</span><span class="v">${esc(p ? title(p) : '')} ${esc(a.storage)}</span></div>
      <div class="kv"><span class="k">Категория:</span><span class="v">${esc(p ? catName(p.category) : '')}</span></div>
      <div class="kv"><span class="k">${p ? colorLabel(p) : 'Цвет'}:</span><span class="v">${esc(a.color)}</span></div>
      <div class="kv"><span class="k">Полная стоимость:</span><span class="v num">${fmt(a.price)}</span></div>
      <div class="kv"><span class="k">Первый взнос:</span><span class="v num">${fmt(a.down_amount)}${a.down_amount ? ' (при получении)' : ''}</span></div>
      <div class="kv"><span class="k">Сумма рассрочки:</span><span class="v num">${fmt(a.financed)}</span></div>
      <div class="kv"><span class="k">Срок:</span><span class="v">${monthsTxt(a.months)} • Ежемесячно: ${fmt(a.monthly)}/мес</span></div>
      <button class="linkrow" onclick="openContract()">${I('doc', 16, 2)}Читать полный текст договора (PDF)</button></div>
    <div class="card sms-card"><div class="h">Введите код из SMS для подписания договора</div><div class="s">Код отправлен на номер ${esc(maskPhone(S.me.phone))}</div>
      ${otpBoxes('otpSign', S.signCode)}<div class="resend" id="resend"></div></div>
    <button class="btn btn-primary" onclick="sign()">Подписать договор</button>
    <div class="secure">${I('lock', 14, 2)}Простая электронная подпись · соединение защищено</div></div>`;
}
function openContract() {
  const a = S.application, m = S.me, today = new Date().toLocaleDateString('ru-RU');
  $('docBody').innerHTML = `<div class="doc-text"><h4>Договор рассрочки № ${esc(a.number)}</h4><p style="text-align:center">г. Бишкек, ${today}</p>
    <h4>1. Стороны</h4><p>ОсОО «Береке Финанс» (Продавец) и ${esc(m.name)}, ПИН ${esc(m.pin)}, тел. ${esc(m.phone)} (Покупатель).</p>
    <h4>2. Предмет договора</h4><p>Продавец передаёт Покупателю товар ${esc(a.device)} (${esc(a.color)}) стоимостью ${fmt(a.price)}, с оплатой в рассрочку.</p>
    <h4>3. Порядок оплаты</h4><p>Первый взнос — ${fmt(a.down_amount)}. Сумма рассрочки — ${fmt(a.financed)}, вносится ${a.months} ежемесячными платежами по ${fmt(a.monthly)}. Переплата — ${fmt(a.overpayment)}. Платежи списываются автоматически с привязанной карты.</p>
    ${(S.products.find((x) => x.id === a.product_id) || {}).category === 'gold' ? `<h4>3.1. Цена драгоценного металла</h4><p>Стоимость слитка (${esc(a.storage)}, ${esc(a.color)}) определена по учётной цене НБКР на ${today} и не изменяется в течение срока рассрочки. Слиток передаётся с сертификатом НБКР в момент подписания договора.</p>` : ''}
    <h4>4. Досрочное погашение</h4><p>Покупатель вправе погасить задолженность досрочно полностью или частично без комиссий и штрафов.</p>
    <h4>5. Просрочка</h4><p>При просрочке платежа Продавец направляет уведомление. Неустойка — 0,1% от суммы просроченного платежа за каждый день, не более 10% от суммы платежа.</p>
    <h4>6. Подписание</h4><p>Договор подписывается простой электронной подписью (код из SMS), что равнозначно собственноручной подписи.</p></div>`;
  openSheet('docSheet');
}
function sendSignCode(resend) {
  const a = S.application; if (!a) return; S.signFor = a.id;
  API.post(`/applications/${a.id}/sign-code`).then((r) => {
    S.signCode = r.dev_code || ''; startResend(59, 'sendSignCode(true)');
    document.querySelectorAll('#otpSign input').forEach((x, i) => { x.value = S.signCode[i] || ''; x.classList.toggle('filled', !!x.value); });
    if (resend) toast('Код отправлен повторно');
  }).catch((e) => toast(e.message, true));
}
let signing = false;
function sign() {
  if (signing) return;
  const code = otpVal('otpSign'); if (code.length < 4) return toast('Введите 4 цифры из SMS', true);
  signing = true;
  act(async () => {
    try {
      const inst = await API.post(`/applications/${S.application.id}/sign`, { code });
      S.application = null; S.signCode = ''; S.flow = false; await loadUser();
      S.tab = 'payments'; S.instId = inst.id; $('screen').scrollTop = 0; toast('Договор подписан. Рассрочка активна');
    } finally { signing = false; }
  });
}

/* ---------- payments ---------- */
function contractCard(i, clickable) {
  const p = { ...tinted(i.product, i.color), _v: variantOf(i.device, i.product) }, left = i.months_total - i.months_paid, closed = i.status === 'Погашена';
  return `<div class="card ${clickable ? 'contract-card' : ''}" ${clickable ? `onclick="openSchedule(${i.id})"` : ''}>
    <div class="cc-top"><div class="th">${Art.render(p, 42, 'back', 38)}</div><div style="flex:1;min-width:0"><div class="n">${esc(title(i.product))} ${esc(i.device.replace(i.product.name, '').trim())}</div>
      <div class="s">Остаток: <b class="num">${fmt(i.remaining)}</b> из ${fmt(i.financed)}</div></div>
      ${clickable ? `<span class="badge ${closed ? 'badge-gray' : 'badge-green'}">${closed ? 'Погашена' : 'Активна'}</span>` : ''}</div>
    <div class="cc-prog"><span>${i.months_paid} из ${i.months_total} оплачено</span><span>${closed ? 'Погашена полностью' : `Осталось ${monthsTxt(left)}`}</span></div>
    <div class="progress"><i style="width:${Math.round(i.months_paid / i.months_total * 100)}%"></i></div></div>`;
}
function paymentsView() {
  const next = S.installments.filter((i) => i.status === 'Активна' && i.next_date).sort((a, b) => a.next_date.localeCompare(b.next_date))[0];
  return `${navbar('Платежи', { backBtn: false, right: bellBtn() })}<div class="sec">
    ${next ? `<div class="next-card"><div class="ico">${I('calendar', 20, 1.9)}</div><div style="flex:1"><div class="subtitle" style="margin:0">Ближайший платёж · ${dLong(next.next_date)}</div>
      <div style="font-size:20px;font-weight:700" class="num">${fmt(next.next_amount)}</div></div><button class="btn btn-primary btn-sm" onclick="payAct(${next.id},'pay')">Оплатить</button></div>` : ''}
    ${S.installments.length ? `<div class="sec-h"><h3>Мои договоры</h3></div>${S.installments.map((i) => contractCard(i, true)).join('')}`
      : `<div class="empty"><div class="circle">${I('calendar', 30, 1.5)}</div><h3>Нет активных рассрочек</h3><p>Здесь появится график платежей после подписания договора</p><button class="btn btn-primary" style="max-width:220px" onclick="goTab('catalog')">Выбрать технику</button></div>`}
  </div>`;
}
function openSchedule(id) { go(() => { S.instId = id; S.tab = 'payments'; S.flow = false; S.active = null; }); }
function scheduleView() {
  const i = S.installments.find((x) => x.id === S.instId); if (!i) { S.instId = null; return paymentsView(); }
  const today = new Date().toISOString().slice(0, 10), closed = i.status === 'Погашена';
  const nextNo = (i.schedule.find((s) => !s.paid) || {}).number;
  const visa = S.me.card.includes('Visa');
  return `${navbar('График платежей', { sub: `Договор № ${i.number}` })}<div class="sec">
    ${contractCard(i, false)}
    <div class="sched">${i.schedule.map((s) => {
      const isNext = s.number === nextNo, late = !s.paid && s.due_date < today;
      const chip = s.paid ? `<span class="badge badge-green">${I('check', 11, 3)}Оплачено</span>` : late ? `<span class="badge badge-red">Просрочен</span>` : isNext ? `<span class="badge badge-solid">Ближайший</span>` : `<span class="badge badge-gray">Ожидается</span>`;
      return `<div class="srow ${isNext ? 'next' : ''}"><div class="d">${dLong(s.due_date, true)}${isNext && i.auto_pay ? '<small>Автосписание</small>' : ''}</div><div class="a num">${fmt(s.amount)}</div><div class="c">${chip}</div></div>`;
    }).join('')}</div>
    ${closed ? `<div class="status-hero" style="padding-top:6px"><span class="badge badge-green">${I('check', 11, 3)}Рассрочка погашена полностью</span></div>` : `
    <div class="list"><div class="li"><span class="bank ${visa ? 'visa' : ''}"></span><div class="grow"><div class="t" style="font-weight:600">Автосписание</div><div class="s">${esc(S.me.card)} / ${visa ? 'Visa' : 'MBank'}</div></div>
      <span class="v" style="color:${i.auto_pay ? 'var(--brand)' : 'var(--muted)'};font-weight:600">${i.auto_pay ? 'Активно' : 'Выключено'}</span><button class="toggle ${i.auto_pay ? 'on' : ''}" onclick="payAct(${i.id},'autopay')"></button></div></div>
    <button class="btn btn-primary" onclick="payAct(${i.id},'pay')">Внести платёж ${fmt(i.next_amount)}</button>
    <button class="btn btn-outline" style="margin-top:10px" onclick="payAct(${i.id},'pay-early')">Досрочное погашение</button>`}
  </div>`;
}
function payAct(id, what) {
  const inst = S.installments.find((i) => i.id === id);
  if (what === 'pay-early' && !confirm(`Погасить остаток ${fmt(inst.remaining)} с карты ${S.me.card}? Комиссий и штрафов нет.`)) return;
  if (what === 'pay' && !confirm(`Списать ${fmt(inst.next_amount)} с карты ${S.me.card}?`)) return;
  act(async () => {
    const r = await API.post(`/installments/${id}/${what}`); S.installments = await API.get('/installments');
    if (what === 'autopay') toast(r.auto_pay ? 'Автосписание включено' : 'Автосписание выключено');
    else toast(r.status === 'Погашена' ? 'Рассрочка полностью погашена' : 'Платёж принят');
  });
}

/* ---------- profile ---------- */
function profileView() {
  const m = S.me, ok = m.kyc_id && m.kyc_id_back && m.kyc_selfie, active = S.installments.filter((i) => i.status === 'Активна').length;
  const initials = (m.name || 'Клиент').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const used = m.credit_limit - available();
  const li = (ic, t, v, on, cls = '') => `<button class="li ${cls}" onclick="${on}">${I(ic, 20, 1.7)}<span class="grow t">${t}</span><span class="v">${v || ''}${cls ? '' : `<span class="chev">${I('right', 16, 2)}</span>`}</span></button>`;
  return `${navbar('Профиль', { backBtn: false })}<div class="sec">
    <div class="card pcard-user"><div class="avatar">${S.previews.selfie ? `<img src="${S.previews.selfie.url}" alt="">` : esc(initials)}</div>
      <div style="flex:1;min-width:0"><div style="font-size:16px;font-weight:700">${esc(m.name || 'Клиент Bereke')}</div><div class="subtitle">${esc(m.phone)}</div>
      <span class="badge ${ok ? 'badge-green' : 'badge-amber'}" style="margin-top:6px">${ok ? I('check', 11, 3) + 'KYC подтверждён' : 'KYC не пройден'}</span></div></div>
    <div class="card"><div style="font-size:15px;font-weight:700">Ваш лимит: <span class="num">${fmt(m.credit_limit)}</span></div>
      <div class="progress" style="margin-top:10px"><i style="width:${Math.min(100, used / m.credit_limit * 100)}%"></i></div>
      <div class="cc-prog" style="margin-top:6px"><span class="muted">Использовано ${fmt(used)}</span><span>Доступно ${fmt(available())}</span></div></div>
    <div class="card"><div style="font-size:14px;font-weight:600;margin-bottom:10px">Оформление</div>
      <div class="theme-seg">${[['auto', 'auto', 'Авто'], ['light', 'sun', 'Светлая'], ['dark', 'moon', 'Тёмная']].map(([m, ic, l]) => `<button class="${Theme.mode() === m ? 'on' : ''}" onclick="Theme.set('${m}')">${I(ic, 16, 1.8)}${l}</button>`).join('')}</div>
      <div class="subtitle" style="margin-top:8px">«Авто» — как в настройках телефона</div></div>
    <div class="list">
      ${li('docs', 'Мои договоры', active ? `<span class="badge badge-green">${active} ${plural(active, 'активный', 'активных', 'активных')}</span>` : `${S.installments.length}`, "goTab('payments')")}
      ${li('card', 'Привязанные карты', esc(m.card.split(' ')[0]) + ', Visa', 'changeCard()')}
      ${li('globe', 'Язык: Русский', 'Кыргызча', "toast('Кыргызча версия — в следующем релизе')")}
      ${li('shield', 'Настройки безопасности & Face ID', '', "toast('Вход по Face ID будет доступен в мобильном приложении')")}
      ${li('chat', 'Поддержка', '', 'openChat()')}
      ${li('info', 'О приложении Bereke', 'v0.3.0', "openTerms()")}
      ${li('logout', 'Выйти из профиля', '', 'logout()', 'danger')}
    </div></div>`;
}
function changeCard() { act(async () => { S.me = await API.post('/me/card'); toast('Карта для автосписания: ' + S.me.card); }); }
function logout() { if (!confirm('Выйти из профиля?')) return; API.setToken(''); Object.assign(S, { me: null, draft: null, application: null, installments: [], tab: 'home', otpSent: false, flow: false, instId: null, active: null, form: {}, previews: {} }); render(); }

/* ---------- chat ---------- */
function openChat() {
  if (!S.chatLog) S.chatLog = [{ me: false, t: 'Здравствуйте! Чем могу помочь?' }];
  closeSheet('notifSheet'); go(() => { S.chat = true; });
}
function chatView() {
  return `<div class="chat-screen"><div class="navbar" style="grid-template-columns:44px 1fr 44px"><div class="l"><button class="nbtn" onclick="back()">${I('left', 22, 2)}</button></div>
    <div class="chat-head"><div class="chat-ava">${Brand.mark(22)}</div><div><div style="font-weight:600;font-size:15px">Поддержка Bereke</div><div class="online">● Онлайн</div></div></div><div></div></div>
    <div class="chat-body" id="chatBody"><div class="chat-label">Чат поддержки</div>
      ${S.chatLog.map((x) => `<div class="msg ${x.me ? 'me' : 'bot'}">${x.typing ? '<span class="typing"><i></i><i></i><i></i></span>' : esc(x.t)}</div>`).join('')}</div>
    <div class="quick">${['Досрочное погашение', 'Изменить карту', 'Проверить лимит', 'Какие документы нужны?'].map((q) => `<button onclick="chat('${q}')">${q}</button>`).join('')}</div>
    <div class="composer"><button class="nbtn" onclick="toast('Отправка файлов — в мобильном приложении')">${I('clip', 20, 1.8)}</button>
      <input id="chatInput" placeholder="Сообщение..." onkeydown="if(event.key==='Enter')chat()" oninput="$('sendBtn').innerHTML=this.value?I('send',20,1.9):I('mic',20,1.8)">
      <button class="nbtn send" id="sendBtn" onclick="chat()">${I('mic', 20, 1.8)}</button></div></div>`;
}
function botReply(t) {
  t = t.toLowerCase();
  const act = S.installments.find((i) => i.status === 'Активна');
  if (t.includes('досроч')) return act ? `Остаток по договору ${act.number} — ${fmt(act.remaining)}. Погасить досрочно можно в разделе «Платежи» → «Досрочное погашение», без комиссий и штрафов.` : 'Досрочное погашение доступно в любой день без комиссий и штрафов: «Платежи» → «Досрочное погашение».';
  if (t.includes('карт')) return `Сейчас для автосписания привязана ${S.me.card}. Изменить карту можно в «Профиль» → «Привязанные карты».`;
  if (t.includes('лимит')) return `Ваш лимит — ${fmt(S.me.credit_limit)}, доступно ${fmt(available())}. Лимит растёт при своевременных платежах.`;
  if (t.includes('документ')) return 'Нужна только ID-карта гражданина КР (обе стороны) и селфи с документом. Справки о доходе не требуются.';
  if (t.includes('получ') || t.includes('доставк')) return 'После подписания договора доставим покупку курьером по Бишкеку на следующий день или выдадим в пункте партнёра.';
  return 'Спасибо за обращение! Оператор подключится в течение минуты.';
}
function chat(text) {
  const input = $('chatInput'); text = (text || (input && input.value) || '').trim(); if (!text) return;
  S.chatLog.push({ me: true, t: text }, { me: false, typing: true }); render();
  setTimeout(() => { S.chatLog.pop(); S.chatLog.push({ me: false, t: botReply(text) }); if (S.chat) render(); }, 900);
}

/* ---------- sheets ---------- */
function openSheet(id) {
  if (id === 'notifSheet') {
    S.notifSeen = true;
    const next = S.installments.find((i) => i.status === 'Активна');
    const item = (ic, bg, color, t, s, when) => `<div class="li"><div class="notif-ico" style="background:${bg};color:${color}">${I(ic, 18, 1.9)}</div><div class="grow"><div class="t" style="font-weight:600">${t}</div><div class="s" style="line-height:1.4">${s}</div></div><span class="muted" style="font-size:11px;align-self:flex-start">${when}</span></div>`;
    $('notifList').innerHTML = `<div class="list">
      ${next ? item('calendar', 'var(--brand-50)', 'var(--brand)', 'Напоминание о платеже', `${fmt(next.next_amount)} по договору ${esc(next.number)} спишется ${dLong(next.next_date)}`, 'сейчас') : ''}
      ${S.application && S.application.status === 'approved' ? item('check', 'var(--brand-50)', 'var(--brand)', 'Заявка одобрена', 'Подпишите договор по SMS, чтобы получить покупку', 'сейчас') : ''}
      ${item('shield', 'var(--accent-50)', 'var(--amber-ink)', 'Персональный лимит', `Вам доступно до ${fmt(S.me ? S.me.credit_limit : 150000)} без первого взноса`, 'вчера')}
      ${item('percent', 'var(--violet-50)', 'var(--violet)', '0% на Samsung Galaxy', 'Рассрочка без переплаты на 12 месяцев до конца месяца', '2 дн')}</div>`;
    render();
  }
  $(id).classList.add('open');
}
function closeSheet(id) { $(id).classList.remove('open'); }

document.addEventListener('bereke-theme', () => render());
document.addEventListener('bereke-demo', () => {
  const b = document.createElement('div'); b.className = 'demo-badge';
  b.innerHTML = '<b>Демо</b><span>данные хранятся в браузере</span><a href="#" onclick="Mock.reset();return false">Сбросить</a><a href="admin.html">CRM →</a>';
  document.body.appendChild(b);
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();

/* Bereke — клиентское приложение (PWA). Экраны по UI-макетам: вход, главная, каталог, карточка товара,
   анкета → KYC → скоринг → договор с SMS-подписью, график платежей, профиль, чат поддержки. */
const S = {
  me: null, tab: 'home', products: [], categories: [], cat: 'all', brand: 'Все', sort: 'popular', q: '', favs: new Set(JSON.parse(localStorage.getItem('bereke_favs') || '[]')),
  active: null, color: null, storage: null, months: 12, down: 0, calc: null,
  flow: false, step: 1, draft: null, application: null, installments: [], form: {}, consent: true, previews: {},
  scoring: null, signFor: null, signCode: '', otpSent: false, devCode: '', phoneRaw: localStorage.getItem('bereke_last_phone') || '',
  screen: 'splash', sec: false, af: null, pin: null, onb: 0,
  notifs: [], unread: 0, lastNid: 0, ns: null, nset: false,
  pay: null, cards: [], txs: [], cardsScr: false, histAll: false,
  scan: null, act: null, apps: [], ordersScr: false, ordF: 'active', fromOrders: false, kycScr: false, kycLater: false, kycRun: null, kycDone: false, kycBack: null, pdScr: false, ctScr: false, ctEdit: null,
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
/* лимит за вычетом долга; подписанный, но ещё не полученный товар тоже занимает лимит (как на сервере, check_limit) */
const available = () => Math.max(0, S.me.credit_limit - S.installments.filter((i) => i.status === 'Активна').reduce((s, i) => s + i.remaining, 0) - (S.apps || []).filter((a) => a.status === 'awaiting').reduce((s, a) => s + a.financed, 0));
/* «от … /мес» — лучшее предложение банков на 12 месяцев с учётом переплаты, считает сервер */
const fromTxt = (p) => (p.monthly_from ? `от ${fmt(p.monthly_from)}/мес` : 'с первым взносом');
const untilTxt = (iso) => new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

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
  const started = Date.now();
  try {
    [S.products, S.categories] = await Promise.all([API.get('/products'), API.get('/categories')]);
    if (API.token) { try { await loadUser(); } catch { API.setToken(''); S.me = null; } }
  } catch (e) { toast('Нет соединения с сервером', true); }
  await sleep(Math.max(0, SPLASH_MS - (Date.now() - started)));   // заставка показывается не меньше SPLASH_MS
  if (S.me) { const q = Quick.get(); S.screen = q && q.phone === S.me.phone ? 'lock' : null; S.pin = { mode: 'lock', buf: '', tries: 0 }; }
  else S.screen = localStorage.getItem('bereke_onboarded') ? 'login' : 'onboarding';
  render(); hideSplash();
  if (S.screen === 'lock' && (Quick.get() || {}).faceid) setTimeout(faceUnlock, 700);
}
async function loadUser() {
  S.me = await API.get('/me');
  const [inst, apps] = await Promise.all([API.get('/installments'), API.get('/applications')]);
  S.installments = inst;
  S.apps = apps;
  const cur = S.application && apps.find((a) => a.id === S.application.id);  // открытый заказ не подменяем другим
  S.application = cur && ['awaiting', 'offers', 'review', 'approved', 'rejected', 'canceled'].includes(cur.status) ? cur : apps.find((a) => ['awaiting', 'offers', 'review', 'approved'].includes(a.status)) || null;
  await Promise.all([loadNotifySettings(), loadNotifs(true), loadPayData()]);
}

/* ---------- router ---------- */
function goTab(t) { if (S.scan) stopCamera(); go(() => { S.scan = null; S.ret = null; S.ordersScr = false; S.fromOrders = false; S.tab = t; S.active = null; S.flow = false; S.instId = null; S.chat = false; S.sec = false; S.nset = false; S.pay = null; S.cardsScr = false; S.kycScr = false; S.pdScr = false; S.ctScr = false; S.ctEdit = null; }); }
function back() {
  if (S.pay) return payBack();
  go(() => {
    if (S.ret) S.ret = null;
    else if (S.chat) S.chat = false;
    else if (S.flow && S.fromOrders) { S.flow = false; S.fromOrders = false; S.ordersScr = true; }
    else if (S.pdScr) S.pdScr = false;
    else if (S.ctScr) { S.ctScr = false; S.ctEdit = null; }
    else if (S.kycScr) { S.kycScr = false; S.kycBack = null; }
    else if (S.sec) S.sec = false;
    else if (S.nset) S.nset = false;
    else if (S.cardsScr) S.cardsScr = false;
    else if (S.active) S.active = null;
    else if (S.instId) S.instId = null;
    else if (S.flow && !S.application && S.draft && S.step === 2) { S.step = 1; }
    else S.flow = false;
  });
}
function render() {
  const el = $('screen'), y = el.scrollTop;
  const hl = S.ordersScr ? 'profile' : S.active || S.flow ? 'catalog' : S.instId ? 'payments' : S.sec || S.nset || S.cardsScr || S.pdScr || S.ctScr || S.kycScr ? 'profile' : S.pay ? 'payments' : S.tab;
  const kycGate = !!(S.me && !S.screen && !S.me.kyc_verified && !S.kycLater) || !!(S.me && (S.kycRun || S.kycDone));
  const tabs = [['home', 'home', 'Главная'], ['catalog', 'grid', 'Каталог'], ['payments', 'wallet', 'Платежи'], ['profile', 'user', 'Профиль']];
  const pending = !!(S.draft || S.application);
  const tabHtml = (list) => list.map(([k, ic, l]) => `<button class="tab ${hl === k ? 'active' : ''}" onclick="goTab('${k}')">${I(ic, 24, hl === k ? 2 : 1.6)}<span>${l}</span>${k === 'home' && pending ? '<span class="dot"></span>' : ''}</button>`).join('');
  $('tabBar').innerHTML = tabHtml(tabs.slice(0, 2)) + `<button class="tab scan-tab ${S.scan ? 'active' : ''}" onclick="openScanner()" aria-label="Сканер QR"><span class="scan-btn">${I('qr', 26, 2)}</span><span>Сканер</span></button>` + tabHtml(tabs.slice(2));
  const authScreen = S.screen === 'splash' ? '' : S.screen || (!S.me ? 'login' : '');
  $('tabBar').classList.toggle('hidden', !!S.scan || !!S.act || !!authScreen || S.screen === 'splash' || !S.me || S.chat || (kycGate && !S.kycScr) || !!S.kycRun || (S.pay && ['3ds', 'processing'].includes(S.pay.step)));
  el.style.paddingBottom = authScreen || S.chat || !S.me ? '0' : '';
  if (S.screen === 'splash') el.innerHTML = '';
  else if (authScreen) { S.screen = authScreen; el.innerHTML = authRender(); }
  else if (S.scan && S.me && !authScreen) el.innerHTML = scannerView();
  else if (S.act && S.me && !authScreen) el.innerHTML = actView();
  else if (S.ret && S.me && !authScreen) el.innerHTML = buyerRetView();
  else if (S.ordersScr && S.me && !authScreen) el.innerHTML = ordersView();
  else if (S.pdScr) el.innerHTML = personalView();
  else if (kycGate || S.kycScr) el.innerHTML = kycView();
  else if (S.chat) el.innerHTML = chatView();
  else if (S.ctScr) el.innerHTML = contactsView();
  else if (S.sec) el.innerHTML = securityView();
  else if (S.nset) el.innerHTML = notifSettingsView();
  else if (S.pay) el.innerHTML = payView();
  else if (S.cardsScr) el.innerHTML = cardsView();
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
const bellBtn = () => `<button class="nbtn" aria-label="Уведомления" onclick="openNotifSheet()">${I('bell', 21)}<span class="bell-cnt" style="${S.unread ? '' : 'display:none'}">${S.unread > 9 ? '9+' : S.unread}</span></button>`;
const themeBtn = () => `<button class="nbtn" title="Тема оформления" onclick="Theme.toggle()">${I(Theme.isDark() ? 'sun' : 'moon', 20)}</button>`;
const chatBtn = () => `<button class="nbtn" onclick="openChat()">${I('chat', 21)}</button>`;

/* ---------- OTP inputs ---------- */
const otpBoxes = (id, val = '') => `<div class="otp-row" id="${id}">${[0, 1, 2, 3].map((i) => `<input class="otp-box ${val[i] ? 'filled' : ''}" inputmode="numeric" autocomplete="one-time-code" maxlength="1" value="${esc(val[i] || '')}" oninput="otpInput(this)" onkeydown="otpKey(event,this)" onpaste="otpPaste(event,this)">`).join('')}</div>`;
const OTP_DONE = { otp3ds: () => confirm3ds(), otpLogin: () => verifyOtp(), otpSign: () => sign(), otpReg: () => flowCheck(), otpReset: () => flowCheck(), otpRet: () => confirmRet() };
const otpVal = (id) => [...document.querySelectorAll(`#${id} input`)].map((x) => x.value).join('');
function otpInput(el) {
  el.value = el.value.replace(/\D/g, '').slice(-1); el.classList.toggle('filled', !!el.value);
  if (el.value && el.nextElementSibling) el.nextElementSibling.focus();
  const id = el.parentElement.id; if (otpVal(id).length === 4) OTP_DONE[id]();
}
function otpKey(e, el) { if (e.key === 'Backspace' && !el.value && el.previousElementSibling) el.previousElementSibling.focus(); }
function otpPaste(e, el) {
  const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4); if (!d) return; e.preventDefault();
  [...el.parentElement.children].forEach((x, i) => { x.value = d[i] || ''; x.classList.toggle('filled', !!x.value); });
  if (d.length === 4) OTP_DONE[el.parentElement.id]();
}
function startResend(sec, fn) { S.resendUntil = Date.now() + sec * 1000; S.resendFn = fn; }
function tickResend() {
  const el = $('resend'); if (!el) return;
  const left = Math.ceil((S.resendUntil - Date.now()) / 1000);
  el.innerHTML = left > 0 ? `Отправить повторно через ${left} сек` : `<button onclick="${S.resendFn}">Отправить код повторно</button>`;
}

/* ---------- auth: см. auth.js (заставка, онбординг, вход, регистрация, PIN) ---------- */
function openTerms() {
  $('docTitle').textContent = 'Правила';
  $('docBody').innerHTML = `<div class="doc-text"><h4>Правила сервиса Bereke</h4>${API.demo ? '<p><b>Это демо-версия.</b> Данные остаются в вашем браузере и никуда не отправляются.</p>' : ''}
    <h4>1. Что делает Bereke</h4><p>Bereke передаёт вашу заявку банкам, МФК и МКК и показывает их ответы. Рассрочку даёт организация, которую вы выбрали, товар продаёт магазин. Решение принимает сама организация, Bereke одобрение не обещает.</p>
    <h4>2. Сколько это стоит</h4><p>У большинства предложений есть переплата, она зависит от организации и срока. Сумма переплаты и полная стоимость видны до подписания договора. Платёж «от» в каталоге рассчитан по самому выгодному предложению на 12 месяцев, ваш может быть выше.</p>
    <h4>3. Кто получает ваши данные</h4><p><b>Государственные базы через «Түндүк» и кредитное бюро «Ишеним»</b> — ПИН и данные документа, чтобы подтвердить личность, доход и кредитную историю.</p>
    <p><b>Все банки, МФК и МКК, которым уходит заявка</b> — профиль, результаты проверки, селфи с документом и контактное лицо. Их список показан перед отправкой заявки, без вашего согласия она не уходит.</p>
    <p><b>Магазин</b> — имя, первая буква фамилии, товар и номер договора, чтобы выдать покупку.</p>
    <p><b>Платёжные и SMS-сервисы</b> — то, что нужно для оплаты и отправки кодов. Номер карты и CVV Bereke не хранит.</p>
    <p>Контактному лицу организация может позвонить, только если не сможет связаться с вами. Для рекламы данные никому не передаются.</p>
    <h4>4. Лимит и срок ответов</h4><p>Сумма всех ваших рассрочек не может быть больше лимита. Ответы банков действуют 3 дня, подписанный договор ждёт получения товара 72 часа, потом отменяется без оплаты.</p>
    <h4>5. Просрочка</h4><p>Неустойка — 0,1% от просроченного платежа за каждый день, но не больше 10% этого платежа. Она видна в графике и добавляется к платежу.</p>
    <h4>6. Досрочное погашение</h4><p>Без комиссий и штрафов, в любой день — полностью или частично.</p>
    <h4>7. Возврат и обмен</h4><p>Товар с браком можно вернуть или обменять в магазине. Исправную технику с гарантией, украшения и слитки по закону не возвращают, если магазин сам не согласится. Возврат закрывает рассрочку.</p></div>`;
  openSheet('docSheet');
}

/* ---------- home ---------- */
function homeView() {
  const first = firstName(S.me.name);
  const a = S.application, d = S.draft;
  const next = S.installments.filter((i) => i.status === 'Активна' && i.next_date).sort((x, y) => x.next_date.localeCompare(y.next_date))[0];
  const pop = [...S.products].sort((x, y) => y.popular - x.popular).slice(0, 6);
  const okN = a && a.offers ? a.offers.filter((o) => o.status === 'approved').length : 0;
  const appCard = a ? ({
    awaiting: ['qr', 'badge-amber', 'Ждёт получения', 'Заберите товар в магазине', `${a.device} · отсканируйте QR продавца`],
    offers: ['bag', 'badge-solid', `Одобрили ${okN} из ${(a.offers || []).length}`, 'Выберите банк или МКК', `${a.device} · от ${fmt(Math.min(...a.offers.filter((o) => o.status === 'approved').map((o) => o.monthly)))}/мес`],
    review: ['clock', 'badge-amber', 'На проверке', `Заявка ${a.number}`, 'Специалист проверит данные в течение 15 минут'],
    approved: ['check', 'badge-solid', a.lender ? a.lender.name : 'Одобрено', 'Подпишите договор', `${a.device} · ${fmt(a.monthly)}/мес`],
    rejected: ['xcircle', 'badge-red', 'Отказ', `Заявка ${a.number}`, a.score_note],
  })[a.status] : d ? ['docs', 'badge-gray', 'Черновик', 'Продолжите оформление', `${d.product.name} ${d.storage} · ${fmt(d.calc.price)}`] : null;
  return `<div class="homebar">${Brand.logo(28)}<div class="hbtns" style="display:flex">${themeBtn()}${chatBtn()}${bellBtn()}</div></div>
  <div class="hello"><div class="h">Саламатсызбы${first ? ', ' + esc(first) : ''}!</div><div class="subtitle">Техника и золото в рассрочку — банки и МКК соревнуются за вашу заявку</div></div>
  <div class="sec">
    ${retStrip()}
    ${S.me.blocked ? `<div class="card kyc-banner"><div class="ic">${I('info', 22, 1.8)}</div><div class="grow"><b>Новые покупки приостановлены</b><div class="s">Платить по договорам можно как обычно. Поддержка: +996 312 000 000</div></div></div>` : ''}
    ${S.me.kyc_verified ? '' : `<button class="card kyc-banner" onclick="go(()=>{S.kycScr=true})"><div class="ic">${I('id', 22, 1.8)}</div><div class="grow"><b>Пройдите идентификацию</b><div class="s">ID-карта и селфи — 2 минуты. Без неё заявку не отправить</div></div><span>${I('right', 18, 2)}</span></button>`}
    <div class="limit-hero"><div class="orn">${Brand.mark(120, '#fff')}</div><div class="k">Доступный лимит рассрочки</div><div class="v num">${fmt(available())}</div>
      <div class="s">Одна заявка — ответы 6 банков, МФК и МКК</div><button class="btn" onclick="goTab('catalog')">Выбрать технику</button></div>
    ${(S.apps || []).filter((x) => ACTIVE.includes(x.status)).length > 1 ? (() => { const act = S.apps.filter((x) => ACTIVE.includes(x.status)), w = act.filter((x) => x.status === 'awaiting').length;
      return `<button class="card" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center" onclick="openOrders('active')"><div class="next-card" style="border:0;padding:0;margin:0"><div class="ico">${I('bag', 20, 2)}</div></div>
      <div style="flex:1;min-width:0"><span class="badge badge-solid">${act.length} ${plural(act.length, 'заказ', 'заказа', 'заказов')} в работе</span><div style="font-weight:600;margin-top:6px">Мои заказы</div><div class="subtitle">${w ? `${w} ждут получения в магазине` : 'Выберите банк или подпишите договор'}</div></div><span class="muted">${I('right', 18, 2)}</span></button>`; })() : appCard ? `<button class="card" style="width:100%;text-align:left;display:flex;gap:12px;align-items:center" onclick="go(()=>{S.flow=true})">
      <div class="next-card" style="border:0;padding:0;margin:0"><div class="ico">${I(appCard[0], 20, 2)}</div></div>
      <div style="flex:1;min-width:0"><span class="badge ${appCard[1]}">${appCard[2]}</span><div style="font-weight:600;margin-top:6px">${esc(appCard[3])}</div><div class="subtitle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(appCard[4])}</div></div>
      <span class="muted">${I('right', 18, 2)}</span></button>` : ''}
    ${reminderCard()}
    <div class="sec-h"><h3>Категории</h3><button onclick="openCat('all')">Весь каталог</button></div>
    <div class="cats">${S.categories.map((c) => { const top = S.products.filter((p) => p.category === c.id).sort((a, b) => b.popular - a.popular)[0];
      return `<button class="cat" onclick="openCat('${c.id}')"><div class="art">${top ? Art.render(top, 36, 'back', 46) : I(CAT_ICON[c.id], 24)}</div><span>${CAT_SHORT[c.id] || esc(c.name)}</span></button>`; }).join('')}</div>
    ${(() => { const bar = S.products.find((p) => p.category === 'gold' && /золот/i.test(p.name)); return bar ? `<button class="gold-promo" onclick="openProduct(${bar.id})">
      <div><div class="k">Золото в рассрочку</div><div class="t">Слитки НБКР 999,9</div><div class="s">${fromTxt(bar)} · цена фиксируется в договоре</div></div>
      <div class="art">${Art.render({ ...bar, _v: bar.storages[2] || bar.storages[0] }, 86, 'back', 70)}</div></button>` : ''; })()}
    <div class="sec-h" style="margin-top:14px"><h3>Популярное</h3><button onclick="openCat('all')">Все</button></div>
    <div class="hscroll">${pop.map((p) => `<button class="mini" onclick="openProduct(${p.id})"><div class="img">${Art.render(p, 92, 'back', 118)}</div><div class="n">${esc(title(p).replace(p.brand + ' ', ''))}</div><div class="p num">${fromTxt(p)}</div></button>`).join('')}</div>
    <div class="sec-h" style="margin-top:18px"><h3>Как это работает</h3></div>
    <div class="how"><div><b>1</b>Выберите товар, срок и взнос</div><div><b>2</b>Получите ответы банков и МКК</div><div><b>3</b>Выберите условия и подпишите по SMS</div></div>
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
      <div class="img ${(p.photos || []).length ? 'photo' : ''}">${soldOut(p) ? '<span class="zero">Нет в наличии</span>' : ''}${Art.render(p, 112, 'back', 140)}</div>
      <div class="dots">${colorsOf(p).map((c) => `<span style="background:${esc(c.hex)}"></span>`).join('')}</div>
      ${['jewelry', 'gold'].includes(p.category) ? `<div class="full" style="margin:0 0 2px">${esc(p.brand)}</div>` : ''}<div class="nm">${esc(title(p))}</div><div class="mo num">${fromTxt(p)}</div><div class="full num">${fmt(p.price)}</div>${p.seller ? `<div class="by">${esc(p.seller.name)}</div>` : ''}</button>`).join('')}</div>
    ${list.length ? '' : `<div class="empty" style="padding-top:30px"><p>Ничего не найдено</p></div>`}
    ${list.length ? '<p class="from-note">Платёж «от» — за 12 месяцев по самому выгодному предложению, с переплатой. Точные условия дадут банки.</p>' : ''}
  </div>`;
}

/* ---------- product ---------- */
/* остаток варианта: null — магазин не ведёт учёт, 5 означает «5 и больше» */
const stockOf = (p, v) => { const n = (p.stocks || [])[p.storages.indexOf(v)]; return n === undefined ? null : n; };
const soldOut = (p) => p.storages.every((v) => stockOf(p, v) === 0);
async function openProduct(id) {
  S.active = S.products.find((p) => p.id === id);
  S.color = colorsOf(S.active)[0].name; S.shot = 0;
  const def = S.active.category === 'phones' ? Math.min(1, S.active.storages.length - 1) : 0;
  S.storage = S.active.storages[stockOf(S.active, S.active.storages[def]) === 0 ? Math.max(0, S.active.storages.findIndex((s) => stockOf(S.active, s) !== 0)) : def]; S.months = 12; S.down = 20; S.calc = null;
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
  const p = S.active, c = S.calc, fav = S.favs.has(p.id), left = stockOf(p, S.storage);
  const need = c ? c.price - c.down_amount : 0, free = available(), over = need > free, stop = left === 0 ? 'Нет в наличии' : S.me.blocked ? 'Новые покупки приостановлены' : '';
  return `${navbar(title(p), { right: `<button class="nbtn" onclick="S.active=null;goTab('catalog');setTimeout(()=>$('search')&&$('search').focus(),50)">${I('search', 20)}</button><button class="nbtn ${fav ? 'on' : ''}" onclick="toggleFav(${p.id})">${fav ? I('heart', 20, 2).replace('fill="none"', 'fill="currentColor"') : I('heart', 20)}</button>` })}
  <div class="hero ${(p.photos || []).length ? 'photo' : ''}">${(p.photos || []).length ? `<div class="shots" onscroll="shotMoved(this)">${p.photos.map((s, i) => `<img src="${esc(s)}" alt="${esc(title(p))}, фото ${i + 1}">`).join('')}</div>${p.photos.length > 1 ? `<div class="shot-dots">${p.photos.map((_, i) => `<i class="${i === (S.shot || 0) ? 'on' : ''}"></i>`).join('')}</div>` : ''}` : Art.render({ ...tinted(p, S.color), _v: S.storage }, p.category === 'phones' ? 196 : 180, 'duo', 300)}${c ? `<span class="price-tag num">${fmt(c.price)}</span>` : ''}</div>
  <div class="pad">
    <div class="lbl">${colorLabel(p)}</div>
    <div class="chips">${colorsOf(p).map((x) => `<button class="chip soft ${S.color === x.name ? 'on' : ''}" onclick="S.color='${esc(x.name)}';render()"><span class="sw" style="background:${esc(x.hex)}"></span>${esc(x.name)}</button>`).join('')}</div>
    <div class="lbl">${esc(p.option_label || 'Память')}</div>
    <div class="chips row4" style="grid-template-columns:repeat(${Math.min(4, Math.max(p.storages.length, 2))},1fr)">${p.storages.map((s) => `<button class="chip ${S.storage === s ? 'on' : ''}" ${stockOf(p, s) === 0 ? 'disabled title="Нет в наличии"' : ''} onclick="S.storage='${esc(s)}';recalc()">${esc(s)}</button>`).join('')}</div>
    ${left === 0 ? '<div class="stock-n out">Нет в наличии</div>' : left != null && left < 4 ? `<div class="stock-n">Осталось ${left} шт.</div>` : ''}
    <div class="lbl">Срок рассрочки</div>
    <div class="chips row4">${[3, 6, 12, 24].map((m) => `<button class="chip ${S.months === m ? 'on' : ''}" onclick="S.months=${m};recalc()">${m} мес</button>`).join('')}</div>
    <div class="lbl">Первый взнос <span class="num">${S.down}%${c ? ` (${fmt(c.down_amount)})` : ''}</span></div>
    <input type="range" min="0" max="50" step="10" value="${S.down}" style="--p:${S.down * 2}%" oninput="this.style.setProperty('--p',this.value*2+'%')" onchange="S.down=Number(this.value);recalc()">
    ${c ? `<div class="slider-meta num">${fmt(c.price - c.down_amount)} в рассрочку</div>
    <div class="pay-box"><div class="m">Платёж примерно: <b class="num">${c.monthly ? `от ${fmt(c.monthly)}/мес` : '—'}</b></div>
      <div class="d">Срок: ${monthsTxt(c.months)} • Первый взнос: ${fmt(c.down_amount)} • ${c.overpayment ? `Переплата от ${fmt(c.overpayment)}` : 'Есть предложение без переплаты'}. Точные условия — в ответах банков и МКК</div></div>` : ''}
    ${over && !stop ? `<div class="tdk-note limit-note">${I('info', 18, 1.8)}<span>${free > 0 ? `В рассрочку нужно ${fmt(need)}, а доступный лимит — <b>${fmt(free)}</b>. ${c.price / 2 <= free ? 'Увеличьте первый взнос.' : 'Выберите товар дешевле.'}` : 'Лимит уже занят. Он освободится, когда погасите действующую рассрочку.'}</span></div>` : ''}
    ${p.description ? `<div class="lbl">О товаре</div><p class="p-desc">${esc(p.description)}</p>` : ''}
    ${sellerBlock(p.seller)}
    ${p.category === 'gold' && c && grams(S.storage) ? `<div class="note-gold">${I('goldbar', 18, 1.8)}<div><b class="num">${fmt(c.price / grams(S.storage))} за грамм</b><span>Цена слитка зафиксирована в договоре на день оформления. Слиток с сертификатом НБКР заберёте в магазине после подписания.</span></div></div>` : ''}
    ${p.category === 'jewelry' ? `<div class="note-gold">${I('gem', 18, 1.8)}<div><b>Сертификат и пробирное клеймо</b><span>Изделие с биркой и паспортом. Размер можно уточнить при получении — бесплатная подгонка в салоне.</span></div></div>` : ''}
    <button class="btn btn-primary" ${stop || over ? 'disabled' : ''} onclick="startApplication()">${stop || 'Оформить рассрочку'}<span class="tail">${I('right', 18, 2.2)}</span></button>
    <div class="secure">${I('shield', 14, 2)}Одна заявка — ответы нескольких банков · досрочно без штрафов</div>
  </div>`;
}
/* ---------- оформление: данные из профиля → контактное лицо → селфи с документом → ответы банков и МКК ---------- */
const stepbar = (n, t = 3) => `<div class="stepbar"><div class="top"><span>Шаг ${n} из ${t}</span><b>${Math.round(n / t * 100)}%</b></div><div class="track"><i style="width:${Math.round(n / t * 100)}%"></i></div></div>`;
function startApplication() {
  if (!S.me.kyc_verified) { toast('Сначала пройдите идентификацию по ID-карте', true); return go(() => { S.kycScr = true; S.kycBack = 'product'; }); }
  go(() => {
    S.draft = { product: S.active, color: S.color, storage: S.storage, months: S.months, down: S.down, calc: S.calc };
    S.application = null; S.step = 1; S.flow = true; S.active = null;
    const c = (S.me.contacts || [])[0] || {};
    S.form = { relation: c.relation || '', cname: c.name || '', cphone: c.phone ? fmtPhone(c.phone.replace(/^\+996/, '')) : '', pick: c.phone ? 0 : -1 };
  });
}
const CREDIT_RU = { good: 'Без просрочек', none: 'Нет кредитной истории', bad: 'Есть просрочки' };
const lenderLogo = (o, s = 40) => `<span class="lg" style="width:${s}px;height:${s}px;background:${o.color}">${esc(o.name.split(/[\s-]+/).filter((w) => /^[А-ЯA-Z]/.test(w)).map((w) => w[0]).slice(0, 2).join(''))}</span>`;
function sellerBlock(sl, compact) {
  if (!sl) return '';
  return compact ? `<div class="seller-line">${I('store', 14, 1.8)}<span>${esc(sl.name)}</span></div>`
    : `<div class="seller-card"><div class="sc-ic">${I('store', 20, 1.8)}</div><div class="grow"><div class="k">Продавец</div><b>${esc(sl.name)}</b><div class="s">${esc(sl.legal_name)}${sl.inn ? ' · ИНН ' + esc(sl.inn) : ''}</div><div class="s">${I('home', 12, 1.8)} ${esc(sl.address)}</div>${sl.hours ? `<div class="s">${I('clock', 12, 1.8)} ${esc(sl.hours)}</div>` : ''}</div></div>`;
}
function flowView() {
  const a = S.application, d = S.draft;
  if (S.scoring) return scoringView();
  if (a && a.status === 'awaiting') return awaitingView(a);
  if (a && a.status === 'offers') return offersView(a);
  if (a && a.status === 'approved') return contractView(a);
  if (a && a.status === 'review') return `${navbar('Заявка')}<div class="status-hero"><div class="circle" style="background:var(--accent-50);color:var(--amber-ink)">${I('clock', 34, 1.8)}</div>
    <h2>Заявка на рассмотрении</h2><p>${esc(a.device)} · ${fmt(a.monthly)}/мес<br>Мы пришлём уведомление о решении.</p></div>
    <div class="sec"><button class="btn btn-tinted" onclick="act(loadUser)">${I('refresh', 18, 2)}Обновить статус</button></div>`;
  if (a && a.status === 'rejected') return rejectedView(a);
  if (!d) return `${navbar('Заявка')}<div class="empty"><div class="circle">${I('bag', 32, 1.5)}</div><h3>Нет активной заявки</h3><p>Выберите товар в каталоге</p><button class="btn btn-primary" style="max-width:220px" onclick="goTab('catalog')">В каталог</button></div>`;
  const f = S.form, m = S.me, tk = m.tunduk || {}, pi = pinInfo(m.pin);
  const order = `<div class="card order"><div class="th">${Art.render({ ...tinted(d.product, d.color), _v: d.storage }, 44, 'back', 42)}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(title(d.product))} ${esc(d.storage)}</div><div class="subtitle">${esc(d.color)} · ${fmt(d.calc.price)} · ${d.months} мес${d.calc.down_amount ? ` · взнос ${fmt(d.calc.down_amount)}` : ''}</div>${sellerBlock(d.product.seller, true)}</div>
      <button class="nbtn" onclick="if(confirm('Удалить черновик заявки?')){S.draft=null;goTab('catalog')}">${I('trash', 18)}</button></div>`;
  if (S.step === 1) return `${navbar('Оформление рассрочки')}${stepbar(1)}<div class="sec">${order}
    <div class="sec-h" style="margin-top:4px"><h3>Ваши данные</h3><button onclick="go(()=>{S.pdScr=true})">Профиль</button></div>
    <div class="list kvlist">
      <div class="li"><span class="grow muted">ФИО</span><b>${esc(m.name)}</b></div>
      <div class="li"><span class="grow muted">ПИН · дата рождения</span><b class="num">${esc(m.pin)}${pi ? ' · ' + pi.birth : ''}</b></div>
      <div class="li"><span class="grow muted">ID-карта</span><b class="num">${esc(m.passport || '—')}</b></div>
      <div class="li"><span class="grow muted">Телефон</span><b class="num">${esc(m.phone)}</b></div>
      <div class="li"><span class="grow muted">Адрес</span><b>${esc([m.city, m.address].filter(Boolean).join(', '))}</b></div>
      <div class="li"><span class="grow muted">Работа (Соцфонд)</span><b>${esc(tk.employer || '—')}</b></div>
      <div class="li"><span class="grow muted">Доход (Соцфонд)</span><b class="num">${tk.income ? fmt(tk.income) + '/мес' : '—'}</b></div>
    </div>
    <div class="sec-h" style="margin-top:6px"><h3>Контактное лицо</h3></div>
    <div class="subtitle" style="margin:-4px 0 10px">Кто может подтвердить ваши данные. Выберите из семьи или укажите другого человека</div>
    <div class="chips scroll" style="margin-bottom:10px">${(m.contacts || []).map((c, i) => `<button class="chip ${f.pick === i ? 'on' : ''}" onclick="pickContact(${i})">${esc(c.relation)} · ${esc(c.name.split(' ').slice(-1)[0])}</button>`).join('')}<button class="chip ${f.pick === -1 ? 'on' : ''}" onclick="pickContact(-1)">${I('plus', 14, 2)}Другой</button></div>
    <div class="field"><label>Кем приходится</label>${relSelect('f_relation', f.relation)}</div>
    <div class="field"><label>Фамилия и имя</label><input class="input" id="f_cname" value="${esc(f.cname || '')}" placeholder="Токтогулов Бакыт"></div>
    <div class="field"><label>Телефон</label>${contactPhone('f_cphone', f.cphone)}</div>
    <button class="btn btn-primary" style="margin-top:4px" onclick="nextStep()">Далее<span class="tail">${I('right', 18, 2.2)}</span></button></div>`;
  const fresh = m.selfie_doc_fresh;
  return `${navbar('Подтверждение')}${stepbar(2)}<div class="sec">
    <div class="title">Селфи с документом</div><div class="subtitle" style="margin-bottom:14px">Держите ID-карту рядом с лицом — так банк убедится, что заявку отправляете именно вы</div>
    <label class="doc ${fresh ? 'done' : ''}"><div class="wrap"><div class="thumb round">${fresh ? (S.previews.selfie_doc ? `<img src="${S.previews.selfie_doc.url}" alt="">` : Brand.selfie()) : I('camera', 20, 1.8)}</div>${fresh ? `<span class="tick">${I('check', 10, 3.2)}</span>` : ''}</div>
      <div class="grow"><div class="t">Селфи с ID-картой</div>${fresh ? `<div class="s ok">Сделано · лицо совпадает с документом</div><div class="a">Переснять</div>` : '<div class="s">Сделать фото фронтальной камерой</div>'}</div>
      <input type="file" accept="image/*" capture="user" class="hidden" onchange="uploadKyc('selfie_doc',this)"></label>
    <div class="card send-to"><div class="h">Заявку получат</div><div class="lgs">${LENDERS_UI.map((o) => lenderLogo(o, 30)).join('')}</div>
      <div class="s">${LENDERS_UI.map((o) => o.name).join(', ')}. Каждый ответит со своими условиями — выберете сами. Отказ одной организации не влияет на решения других.</div></div>
    <label class="check" style="margin:4px 0 16px"><input type="checkbox" ${S.consent ? 'checked' : ''} onchange="S.consent=this.checked"><span class="box">${I('check', 12, 3)}</span><span>Согласен(на) передать этим организациям заявку, данные профиля, селфи, контактное лицо и результаты проверки через Түндүк для принятия решения</span></label>
    <button class="btn btn-primary" onclick="submitApplication()">Отправить заявку</button></div>`;
}
const LENDERS_UI = [['Ак-Суу Банк', '#1F6FB2'], ['Нарын Капитал Банк', '#7A3FB0'], ['Санарип Финанс', '#2F8F3A'], ['Сары-Челек Финанс', '#0E9F8A'], ['Кутман Кредит', '#E07A1F'], ['Ырыс Микрокредит', '#C2405A']].map(([name, color]) => ({ name, color }));
function pickContact(i) {
  saveForm(); const c = (S.me.contacts || [])[i];
  S.form = { ...S.form, pick: i, ...(c ? { relation: c.relation, cname: c.name, cphone: fmtPhone(c.phone.replace(/^\+996/, '')) } : { relation: '', cname: '', cphone: '' }) };
  render();
}
function saveForm() {
  const v = (id) => ($(id) ? $(id).value : undefined);
  [['relation', 'f_relation'], ['cname', 'f_cname'], ['cphone', 'f_cphone']].forEach(([k, id]) => { const x = v(id); if (x !== undefined) S.form[k] = x; });
}
function nextStep() {
  saveForm(); const f = S.form;
  try { checkContacts([{ relation: f.relation, name: f.cname, phone: f.cphone }, { relation: 'x', name: 'xx', phone: '000000000' }], S.me.phone.replace(/\s/g, '')); }
  catch (e) { return toast(e.message.replace('Контакт 1: ', ''), true); }
  go(() => { S.step = 2; });
}
function uploadKyc(kind, input) {
  const file = input.files[0]; if (!file) return;
  if (S.flow) saveForm();
  S.previews[kind] = { url: URL.createObjectURL(file), name: file.name };
  act(async () => {
    const fd = new FormData(); fd.append('file', file);
    S.me = await API.req('POST', '/kyc/' + kind, fd, true);
    toast(kind === 'selfie_doc' ? 'Селфи с документом сделано' : kind === 'selfie' ? 'Селфи загружено' : 'Документ распознан');
  });
}
function docTile(kind, t, done, art) {
  const pv = S.previews[kind], round = kind === 'selfie';
  return `<label class="doc ${done ? 'done' : ''}"><div class="wrap"><div class="thumb ${round ? 'round' : ''}">${done ? (pv ? `<img src="${pv.url}" alt="">` : art) : I('upload', 20, 1.8)}</div>${done ? `<span class="tick">${I('check', 10, 3.2)}</span>` : ''}</div>
    <div class="grow"><div class="t">${t}</div>${done ? `<div class="s ok">${round ? 'Загружено • лицо распознано' : 'Загружено • ' + esc(pv ? pv.name : (kind === 'id' ? 'id_front.jpg' : 'id_back.jpg'))}</div><div class="a">${round ? 'Переснять' : 'Изменить'}</div>` : `<div class="s">${round ? 'Фронтальная камера, без очков' : 'Загрузить фото'}</div>`}</div>
    ${done ? '' : `<span class="muted">${I('camera', 20, 1.7)}</span>`}
    <input type="file" accept="image/*" ${round ? 'capture="user"' : 'capture="environment"'} class="hidden" onchange="uploadKyc('${kind}',this)"></label>`;
}
const SCORE_STEPS = ['Проверка данных через Түндүк', 'Соцфонд: подтверждение дохода', 'Кредитная история «Ишеним»', 'Отправка заявки в банки и МКК', 'Получение решений'];
function scoringView() {
  return `${navbar('Рассмотрение', { backBtn: false })}${stepbar(3)}<div class="status-hero" style="padding-top:44px"><div class="spinner"></div><h2>Отправляем заявку</h2><p>Банки и МКК отвечают обычно меньше чем за минуту</p></div>
  <div class="sec"><div class="list checklist">${SCORE_STEPS.map((t, i) => `<div class="li"><span class="st ${i < S.scoring.step ? 'ok' : i === S.scoring.step ? 'run' : 'wait'}">${i < S.scoring.step ? I('check', 12, 3) : ''}</span>
    <span class="grow" style="${i > S.scoring.step ? 'color:var(--muted)' : ''}">${t}</span></div>`).join('')}</div></div>`;
}
async function submitApplication() {
  saveForm(); const f = S.form, d = S.draft;
  try {
    if (!S.me.selfie_doc_fresh) throw new Error('Сделайте селфи с ID-картой');
    if (!S.consent) throw new Error('Нужно согласие на передачу заявки');
    const req = API.post('/applications', { product_id: d.product.id, storage: d.storage, color: d.color, months: d.months, down_pct: d.down,
      contact: { relation: f.relation, name: f.cname, phone: '+996' + String(f.cphone || '').replace(/\D/g, '') } });
    req.catch(() => {});
    S.scoring = { step: 0 }; render(); $('screen').scrollTop = 0;
    for (let i = 1; i <= SCORE_STEPS.length; i++) { await sleep(600); S.scoring.step = i; render(); }
    S.application = await req; S.draft = null; S.signFor = null; S.me = await API.get('/me'); S.apps = await API.get('/applications'); loadNotifs(true);
  } catch (e) { toast(e.message, true); }
  S.scoring = null; render(); $('screen').scrollTop = 0;
}
function offersView(a) {
  const ok = a.offers.filter((o) => o.status === 'approved').sort((x, y) => x.overpayment - y.overpayment), no = a.offers.filter((o) => o.status !== 'approved');
  const p = S.products.find((x) => x.id === a.product_id);
  return `${navbar('Ответы банков', { sub: a.number })}<div class="sec">
    <div class="offers-hero"><div class="big num">${ok.length} из ${a.offers.length}</div><div><b>одобрили рассрочку</b><div class="s">${esc(p ? title(p) : a.device)} ${esc(a.storage)} · ${fmt(a.price)}${a.down_amount ? ` · взнос ${fmt(a.down_amount)}` : ''}</div></div></div>
    <div class="subtitle" style="margin:0 0 12px">Выберите, у кого оформить. Сравните ежемесячный платёж и переплату — договор заключается с выбранной организацией.${a.offers_until ? ` Ответы действуют до ${untilTxt(a.offers_until)}.` : ''}</div>
    ${ok.map((o) => `<div class="offer ${o.best ? 'best' : ''}">${o.best ? '<span class="best-tag">Выгоднее всего</span>' : ''}
      <div class="o-top">${lenderLogo(o)}<div class="grow"><b>${esc(o.name)}</b><div class="s">${o.type} · ${o.months} мес</div></div><span class="badge badge-green">${I('check', 11, 3)}Одобрено</span></div>
      <div class="o-nums"><div><span>Платёж</span><b class="num">${fmt(o.monthly)}/мес</b></div><div><span>Переплата</span><b class="num">${o.overpayment ? fmt(o.overpayment) : '0 сом'}</b></div><div><span>Наценка</span><b class="num">${o.markup_pct}%</b></div></div>
      <div class="o-total">Всего к оплате <b class="num">${fmt(o.total)}</b></div>
      <button class="btn ${o.best ? 'btn-primary' : 'btn-outline'}" onclick="chooseLender('${o.code}')">Выбрать ${esc(o.name)}</button></div>`).join('')}
    ${no.length ? `<div class="sec-h" style="margin-top:6px"><h3>Отказали</h3></div><div class="list">${no.map((o) => `<div class="li declined">${lenderLogo(o, 32)}<div class="grow"><b>${esc(o.name)}</b><div class="s">${esc(o.reason)}</div></div><span class="badge badge-gray">Отказ</span></div>`).join('')}</div>` : ''}
    <div class="secure">${I('shield', 14, 2)}Названия банков и МКК в демо вымышленные</div></div>`;
}
function chooseLender(code) {
  act(async () => { S.application = await API.post(`/applications/${S.application.id}/choose`, { lender: code }); S.signFor = null; S.apps = await API.get('/applications'); $('screen').scrollTop = 0; });
}
function rejectedView(a) {
  const no = a.offers || [];
  return `${navbar('Заявка')}<div class="status-hero"><div class="circle" style="background:var(--danger-50);color:var(--danger)">${I('xcircle', 34, 1.8)}</div>
    <h2>Не удалось одобрить</h2><p>${no.length ? 'Ни одна организация не одобрила заявку' : esc(a.score_note)}.<br>Попробуйте модель дешевле, больший первый взнос или другой срок.</p></div>
    <div class="sec">${no.length ? `<div class="list">${no.map((o) => `<div class="li declined">${lenderLogo(o, 32)}<div class="grow"><b>${esc(o.name)}</b><div class="s">${esc(o.reason)}</div></div></div>`).join('')}</div>` : ''}
    <button class="btn btn-primary" onclick="S.application=null;goTab('catalog')">Подобрать другой вариант</button></div>`;
}
const spark = (x, y, s) => `<svg class="spark" style="left:${x}px;top:${y}px" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0Z"/></svg>`;
function contractView(a) {
  const p = S.products.find((x) => x.id === a.product_id), L = a.lender || { name: 'Bereke' };
  return `${navbar('Оформление договора')}<div class="sec">
    <div class="approved">${spark(18, 14, 14)}${spark(36, 44, 8)}${spark(318, 18, 10)}${spark(300, 46, 14)}<h2>${esc(L.name)}</h2><p>одобрил рассрочку · ${fmt(a.monthly)}/мес</p></div>
    <div class="card contract"><div class="h">Договор рассрочки № ${esc(a.number)}</div>
      <div class="kv"><span class="k">Кредитор:</span><span class="v">${esc(L.name)}${L.type ? ` (${L.type})` : ''}</span></div>
      ${a.seller ? `<div class="kv"><span class="k">Продавец:</span><span class="v">${esc(a.seller.name)}, ${esc(a.seller.legal_name)}</span></div>` : ''}
      <div class="kv"><span class="k">${p && ['jewelry', 'gold'].includes(p.category) ? 'Товар' : 'Устройство'}:</span><span class="v">${esc(p ? title(p) : '')} ${esc(a.storage)}, ${esc(a.color)}</span></div>
      <div class="kv"><span class="k">Стоимость товара:</span><span class="v num">${fmt(a.price)}</span></div>
      <div class="kv"><span class="k">Первый взнос:</span><span class="v num">${fmt(a.down_amount)}${a.down_amount ? ' (продавцу при получении)' : ''}</span></div>
      <div class="kv"><span class="k">Сумма рассрочки:</span><span class="v num">${fmt(a.financed)}</span></div>
      <div class="kv"><span class="k">Переплата:</span><span class="v num">${fmt(a.overpayment)}</span></div>
      <div class="kv"><span class="k">Срок:</span><span class="v">${monthsTxt(a.months)} • ${fmt(a.monthly)}/мес</span></div>
      ${a.contact_info ? `<div class="kv"><span class="k">Контактное лицо:</span><span class="v">${esc(a.contact_info.name)} (${esc(a.contact_info.relation.toLowerCase())})</span></div>` : ''}
      <button class="linkrow" onclick="openContract()">${I('doc', 16, 2)}Читать полный текст договора (PDF)</button>
      <button class="linkrow" onclick="S.application={...S.application,status:'offers'};render()">${I('left', 16, 2)}Выбрать другой банк</button></div>
    ${S.signErr && S.signErr.id === a.id ? `<div class="tdk-note limit-note">${I('info', 18, 1.8)}<span><b>Подписать сейчас нельзя.</b> ${esc(S.signErr.msg)}</span></div>
    <button class="btn btn-primary" onclick="S.application=null;goTab('catalog')">Подобрать другой вариант</button>
    ${S.signErr.gone ? '' : '<button class="btn btn-ghost" style="margin-top:10px" onclick="cancelAwaiting()">Отказаться от покупки</button>'}</div>` : `<div class="card sms-card"><div class="h">Введите код из SMS для подписания договора</div><div class="s">Код отправлен на номер ${esc(maskPhone(S.me.phone))}</div>
      ${otpBoxes('otpSign', S.signCode)}<div class="resend" id="resend"></div></div>
    <button class="btn btn-primary" onclick="sign()">Подписать договор</button>
    <div class="secure">${I('lock', 14, 2)}Простая электронная подпись · соединение защищено</div></div>`}`;
}
function openContract() {
  const a = S.application, m = S.me, today = new Date().toLocaleDateString('ru-RU'), L = a.lender || { name: 'Bereke', type: '' }, sl = a.seller;
  $('docTitle').textContent = 'Договор';
  $('docBody').innerHTML = `<div class="doc-text"><h4>Договор рассрочки № ${esc(a.number)}</h4><p style="text-align:center">г. Бишкек, ${today}</p>
    <h4>1. Стороны</h4><p>${esc(L.type || '')} «${esc(L.name)}» (Кредитор); ${sl ? `${esc(sl.legal_name)}, магазин «${esc(sl.name)}», ИНН ${esc(sl.inn)}, ${esc(sl.address)} (Продавец); ` : ''}${esc(m.name)}, ПИН ${esc(m.pin)}, ID-карта ${esc(m.passport)}, проживает: ${esc(m.city)}, ${esc(m.address)}, тел. ${esc(m.phone)} (Покупатель). Сервис Bereke — оператор платформы.</p>
    <h4>2. Предмет договора</h4><p>Продавец передаёт Покупателю товар ${esc(a.device)} (${esc(a.color)}) стоимостью ${fmt(a.price)}. Кредитор оплачивает Продавцу стоимость товара за вычетом первого взноса, Покупатель возвращает её Кредитору в рассрочку.</p>
    <h4>3. Порядок оплаты</h4><p>Первый взнос — ${fmt(a.down_amount)}. Сумма рассрочки — ${fmt(a.financed)}, вносится ${a.months} ежемесячными платежами по ${fmt(a.monthly)}. Переплата — ${fmt(a.overpayment)}. Платежи списываются автоматически с привязанной карты.</p>
    ${a.contact_info ? `<h4>3.1. Контактное лицо</h4><p>${esc(a.contact_info.name)} (${esc(a.contact_info.relation.toLowerCase())}), тел. ${esc(a.contact_info.phone)}. Кредитор связывается с контактным лицом, только если не может связаться с Покупателем.</p>` : ''}
    <h4>4. Досрочное погашение</h4><p>Покупатель вправе погасить задолженность досрочно полностью или частично без комиссий и штрафов.</p>
    <h4>5. Просрочка</h4><p>При просрочке платежа Кредитор направляет уведомление. Неустойка — 0,1% от суммы просроченного платежа за каждый день, не более 10% от суммы платежа.</p>
    <h4>6. Подписание</h4><p>Договор подписывается простой электронной подписью (код из SMS), что равнозначно собственноручной подписи.</p></div>`;
  openSheet('docSheet');
}
function sendSignCode(resend) {
  const a = S.application; if (!a) return; S.signFor = a.id; S.signErr = null;
  API.post(`/applications/${a.id}/sign-code`).then((r) => {
    S.signCode = r.dev_code || ''; startResend(59, 'sendSignCode(true)');
    document.querySelectorAll('#otpSign input').forEach((x, i) => { x.value = S.signCode[i] || ''; x.classList.toggle('filled', !!x.value); });
    if (resend) toast('Код отправлен повторно');
  }).catch(async (e) => { // лимит занят, магазин приостановлен, ответы истекли: показываем причину вместо поля для кода
    if (resend) return toast(e.message, true);
    S.apps = await API.get('/applications').catch(() => S.apps);
    S.signErr = { id: a.id, msg: e.message, gone: !S.apps.some((x) => x.id === a.id && x.status === 'approved') }; if (S.application && S.application.id === a.id) render();
  });
}
let signing = false;
function sign() {
  if (signing) return;
  const code = otpVal('otpSign'); if (code.length < 4) return toast('Введите 4 цифры из SMS', true);
  signing = true;
  act(async () => {
    try {
      S.application = await API.post(`/applications/${S.application.id}/sign`, { code });
      S.signCode = ''; $('screen').scrollTop = 0; loadNotifs(true); S.apps = await API.get('/applications'); toast('Договор подписан. Заберите товар в магазине');
    } finally { signing = false; }
  });
}

/* ---------- payments ---------- */
function contractCard(i, clickable) {
  const p = { ...tinted(i.product, i.color), _v: variantOf(i.device, i.product) }, left = i.months_total - i.months_paid, back = i.status === 'Возврат', closed = back || i.status === 'Погашена';
  return `<div class="card ${clickable ? 'contract-card' : ''}" ${clickable ? `onclick="openSchedule(${i.id})"` : ''}>
    <div class="cc-top"><div class="th">${Art.render(p, 42, 'back', 38)}</div><div style="flex:1;min-width:0"><div class="n">${esc(title(i.product))} ${esc(i.device.replace(i.product.name, '').trim())}</div>
      <div class="s">Остаток: <b class="num">${fmt(i.remaining)}</b> из ${fmt(i.financed)}</div></div>
      ${clickable ? `<span class="badge ${closed ? 'badge-gray' : 'badge-green'}">${back ? 'Возврат' : closed ? 'Погашена' : 'Активна'}</span>` : ''}</div>
    <div class="cc-prog"><span>${i.months_paid} из ${i.months_total} оплачено</span><span>${back ? 'Товар возвращён' : closed ? 'Погашена полностью' : `Осталось ${monthsTxt(left)}`}</span></div>
    <div class="progress"><i style="width:${Math.round(i.months_paid / i.months_total * 100)}%"></i></div></div>`;
}
function paymentsView() {
  const next = S.installments.filter((i) => i.status === 'Активна' && i.next_date).sort((a, b) => a.next_date.localeCompare(b.next_date))[0];
  return `${navbar('Платежи', { backBtn: false, right: bellBtn() })}<div class="sec">
    ${(S.apps || []).some((x) => x.status === 'awaiting') ? `<button class="card await-strip" onclick="openOrders('active')">${I('qr', 22, 2)}<div class="grow"><b>${S.apps.filter((x) => x.status === 'awaiting').length} ${plural(S.apps.filter((x) => x.status === 'awaiting').length, 'заказ ждёт', 'заказа ждут', 'заказов ждут')} получения</b><div class="s">График начнётся после выдачи товара · Мои заказы</div></div><span>${I('right', 18, 2)}</span></button>` : ''}
    ${next ? `<div class="next-card"><div class="ico">${I('calendar', 20, 1.9)}</div><div style="flex:1"><div class="subtitle" style="margin:0">Ближайший платёж · ${dLong(next.next_date)}</div>
      <div style="font-size:20px;font-weight:700" class="num">${fmt(next.next_amount)}</div>${next.next_penalty ? `<div class="fine">в т.ч. неустойка ${fmt(next.next_penalty)}</div>` : ''}</div><button class="btn btn-primary btn-sm" onclick="openPay(${next.id})">Оплатить</button></div>` : ''}
    <button class="remind-row" onclick="openCards()">${I('card', 18, 1.9)}<span class="grow">Автосписание: <b style="color:var(--ink)">${esc(S.me.card)}</b></span><b>Карты</b></button>
    ${S.installments.length ? `<div class="sec-h"><h3>Мои договоры</h3></div>${S.installments.map((i) => contractCard(i, true)).join('')}`
      : `<div class="empty"><div class="circle">${I('calendar', 30, 1.5)}</div><h3>Нет активных рассрочек</h3><p>Здесь появится график платежей после подписания договора</p><button class="btn btn-primary" style="max-width:220px" onclick="goTab('catalog')">Выбрать технику</button></div>`}
    ${historyBlock()}
  </div>`;
}
function openSchedule(id) { go(() => { S.instId = id; S.tab = 'payments'; S.flow = false; S.active = null; }); }
function scheduleView() {
  const i = S.installments.find((x) => x.id === S.instId); if (!i) { S.instId = null; return paymentsView(); }
  const today = todayISO(), back = i.status === 'Возврат', closed = back || i.status === 'Погашена';
  const nextNo = (i.schedule.find((s) => !s.paid) || {}).number;
  const visa = S.me.card.includes('Visa');
  return `${navbar('График платежей', { sub: `Договор № ${i.number}` })}<div class="sec">
    ${contractCard(i, false)}
    <div class="sched">${i.schedule.map((s) => {
      const isNext = !back && s.number === nextNo, late = !s.paid && s.due_date < today;
      const chip = s.paid ? `<span class="badge badge-green">${I('check', 11, 3)}Оплачено</span>` : back ? '<span class="badge badge-gray">Отменён</span>' : late ? `<span class="badge badge-red">Просрочен</span>` : isNext ? `<span class="badge badge-solid">Ближайший</span>` : `<span class="badge badge-gray">Ожидается</span>`;
      const rtx = s.paid && (S.txs || []).find((t) => t.status === 'success' && t.installment_id === i.id && t.payments.includes(s.number));
      const fine = s.penalty ? `<small class="fine">в т.ч. неустойка ${fmt(s.penalty)}</small>` : '';
      return `<div class="srow ${isNext ? 'next' : ''} ${rtx ? 'tap' : ''}" ${rtx ? `onclick="openReceipt(${rtx.id})" title="Открыть чек"` : ''}><div class="d">${dLong(s.due_date, true)}${isNext && i.auto_pay ? '<small>Автосписание</small>' : ''}</div><div class="a num">${fmt(s.amount + (s.penalty || 0))}${fine}</div><div class="c">${chip}</div></div>`;
    }).join('')}</div>
    ${closed ? `<div class="status-hero" style="padding-top:6px"><span class="badge badge-green">${I('check', 11, 3)}${back ? 'Товар возвращён, платить больше не нужно' : 'Рассрочка погашена полностью'}</span></div>` : `
    <button class="remind-row" onclick="go(()=>{S.nset=true;S.instId=null;S.tab='profile'})">${I('bell', 18, 1.9)}<span class="grow">${((S.ns || {}).days || []).length ? 'Напомним ' + S.ns.days.map((d) => (d ? `за ${d} ${dayWord(d)}` : 'в день платежа')).join(', ') + ' в ' + S.ns.time : 'Напоминания выключены'}</span><b>Изменить</b></button>
    <button class="remind-row" onclick="downloadIcs()">${I('calendar', 18, 1.9)}<span class="grow">Добавить даты платежей в календарь</span><b>.ics</b></button>
    <div class="list"><div class="li"><span class="bank ${visa ? 'visa' : ''}"></span><div class="grow"><div class="t" style="font-weight:600">Автосписание</div><div class="s">${esc(S.me.card)} · <button class="link-btn" style="font-size:12px" onclick="openCards()">Сменить</button></div></div>
      <span class="v" style="color:${i.auto_pay ? 'var(--brand)' : 'var(--muted)'};font-weight:600">${i.auto_pay ? 'Активно' : 'Выключено'}</span><button class="toggle ${i.auto_pay ? 'on' : ''}" onclick="payAct(${i.id},'autopay')"></button></div></div>
    <button class="btn btn-primary" onclick="openPay(${i.id},'next')">${I('card', 18, 1.9)}Оплатить картой ${fmt(i.next_amount)}</button>
    <button class="btn btn-outline" style="margin-top:10px" onclick="openPay(${i.id},'full')">Досрочное погашение</button>`}
  </div>`;
}
function payAct(id, what) {
  const inst = S.installments.find((i) => i.id === id);
  if (what === 'pay-early' && !confirm(`Погасить остаток ${fmt(inst.remaining + (inst.penalty || 0))} с карты ${S.me.card}? Комиссий и штрафов нет.`)) return;
  if (what === 'pay' && !confirm(`Списать ${fmt(inst.next_amount)} с карты ${S.me.card}?`)) return;
  act(async () => {
    const r = await API.post(`/installments/${id}/${what}`); S.installments = await API.get('/installments'); loadNotifs(true);
    if (what === 'autopay') toast(r.auto_pay ? 'Автосписание включено' : 'Автосписание выключено');
    else toast(r.status === 'Погашена' ? 'Рассрочка полностью погашена' : 'Платёж принят');
  });
}

/* ---------- profile ---------- */
function profileView() {
  const m = S.me, ok = m.kyc_verified, active = S.installments.filter((i) => i.status === 'Активна').length;
  const initials = (m.name || 'Клиент').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const used = m.credit_limit - available();
  const li = (ic, t, v, on, cls = '') => `<button class="li ${cls}" onclick="${on}">${I(ic, 20, 1.7)}<span class="grow t">${t}</span><span class="v">${v || ''}${cls ? '' : `<span class="chev">${I('right', 16, 2)}</span>`}</span></button>`;
  return `${navbar('Профиль', { backBtn: false })}<div class="sec">
    <div class="card pcard-user"><div class="avatar">${S.previews.selfie ? `<img src="${S.previews.selfie.url}" alt="">` : esc(initials)}</div>
      <div style="flex:1;min-width:0"><div style="font-size:16px;font-weight:700">${esc(m.name || 'Клиент Bereke')}</div><div class="subtitle">${esc(m.phone)}</div>
      <span class="badge ${ok ? 'badge-green' : 'badge-amber'}" style="margin-top:6px">${ok ? I('check', 11, 3) + 'Личность подтверждена' : 'Идентификация не пройдена'}</span></div></div>
    <div class="card"><div style="font-size:15px;font-weight:700">Ваш лимит: <span class="num">${fmt(m.credit_limit)}</span></div>
      <div class="progress" style="margin-top:10px"><i style="width:${Math.min(100, used / m.credit_limit * 100)}%"></i></div>
      <div class="cc-prog" style="margin-top:6px"><span class="muted">Использовано ${fmt(used)}</span><span>Доступно ${fmt(available())}</span></div></div>
    <div class="card"><div style="font-size:14px;font-weight:600;margin-bottom:10px">Оформление</div>
      <div class="theme-seg">${[['auto', 'auto', 'Авто'], ['light', 'sun', 'Светлая'], ['dark', 'moon', 'Тёмная']].map(([m, ic, l]) => `<button class="${Theme.mode() === m ? 'on' : ''}" onclick="Theme.set('${m}')">${I(ic, 16, 1.8)}${l}</button>`).join('')}</div>
      <div class="subtitle" style="margin-top:8px">«Авто» — как в настройках телефона</div></div>
    <div class="list">
      ${li('user', 'Личные данные', esc(m.city || ''), 'go(()=>{S.pdScr=true})')}
      ${li('chat', 'Контакты семьи', `${(m.contacts || []).length}`, 'go(()=>{S.ctScr=true;S.ctEdit=null})')}
      ${li('id', 'Идентификация', ok ? '<span class="badge badge-green">Пройдена</span>' : '<span class="badge badge-amber">Пройти</span>', 'go(()=>{S.kycScr=true})')}
      ${li('bag', 'Мои заказы', (() => { const n = (S.apps || []).filter((x) => ACTIVE.includes(x.status)).length; return n ? `<span class="badge badge-amber">${n} в работе</span>` : `${(S.apps || []).length}`; })(), "openOrders()")}
      ${li('docs', 'Мои договоры', active ? `<span class="badge badge-green">${active} ${plural(active, 'активный', 'активных', 'активных')}</span>` : `${S.installments.length}`, "goTab('payments')")}
      ${li('bell', 'Уведомления', S.unread ? `<span class="badge badge-red">${S.unread}</span>` : ((S.ns || {}).days || []).length ? 'Напоминания вкл.' : '', 'go(()=>{S.nset=true})')}
      ${li('card', 'Мои карты', `${(S.cards || []).length} · ${esc((m.card || '').replace(' •••• ', ' ··'))}`, 'openCards()')}
      ${li('globe', 'Язык: Русский', 'Кыргызча', "toast('Кыргызча версия — в следующем релизе')")}
      ${li('shield', 'Настройки безопасности & Face ID', Quick.get() ? (Quick.get().faceid ? 'Face ID' : 'Код') : '', 'go(()=>{S.sec=true})')}
      ${li('chat', 'Поддержка', '', 'openChat()')}
      ${li('info', 'О приложении Bereke', 'v0.5.0', 'openAbout()')}
      ${li('logout', 'Выйти из профиля', '', 'logout()', 'danger')}
    </div></div>`;
}
function changeCard() { act(async () => { S.me = await API.post('/me/card'); toast('Карта для автосписания: ' + S.me.card); }); }
/* logout(): см. auth.js */

/* ---------- chat ---------- */
function openChat() {
  if (!S.chatLog) S.chatLog = [{ me: false, t: 'Здравствуйте! Я бот Bereke и отвечаю на частые вопросы. Выберите вопрос ниже или напишите свой.' }];
  closeSheet('notifSheet'); go(() => { S.chat = true; });
}
function chatView() {
  return `<div class="chat-screen"><div class="navbar" style="grid-template-columns:44px 1fr 44px"><div class="l"><button class="nbtn" onclick="back()">${I('left', 22, 2)}</button></div>
    <div class="chat-head"><div class="chat-ava">${Brand.mark(22)}</div><div><div style="font-weight:600;font-size:15px">Поддержка Bereke</div><div class="online">Отвечает бот</div></div></div><div></div></div>
    <div class="chat-body" id="chatBody"><div class="chat-label">Чат поддержки</div>
      ${S.chatLog.map((x) => `<div class="msg ${x.me ? 'me' : 'bot'}">${x.typing ? '<span class="typing"><i></i><i></i><i></i></span>' : esc(x.t)}</div>`).join('')}</div>
    <div class="quick">${['Досрочное погашение', 'Изменить карту', 'Проверить лимит', 'Как получить товар?', 'Какие документы нужны?'].map((q) => `<button onclick="chat('${q}')">${q}</button>`).join('')}</div>
    <div class="composer"><button class="nbtn" onclick="toast('Отправка файлов — в мобильном приложении')">${I('clip', 20, 1.8)}</button>
      <input id="chatInput" placeholder="Сообщение..." onkeydown="if(event.key==='Enter')chat()" oninput="$('sendBtn').innerHTML=this.value?I('send',20,1.9):I('mic',20,1.8)">
      <button class="nbtn send" id="sendBtn" onclick="chat()">${I('mic', 20, 1.8)}</button></div></div>`;
}
function botReply(t) {
  t = t.toLowerCase();
  const act = S.installments.find((i) => i.status === 'Активна');
  if (t.includes('досроч')) return act ? `Остаток по договору ${act.number} — ${fmt(act.remaining)}. ${act.penalty ? ` И неустойка ${fmt(act.penalty)}.` : ''} Погасить досрочно можно в разделе «Платежи» → «Досрочное погашение», без комиссий.` : 'Досрочное погашение доступно в любой день без комиссий и штрафов: «Платежи» → «Досрочное погашение».';
  if (t.includes('карт')) return `Сейчас для автосписания привязана ${S.me.card}. Изменить карту можно в «Профиль» → «Мои карты».`;
  if (t.includes('лимит')) return `Ваш лимит — ${fmt(S.me.credit_limit)}, доступно ${fmt(available())}. Лимит освобождается по мере погашения рассрочки.`;
  if (t.includes('документ')) return 'Нужна только ID-карта гражданина КР (обе стороны) и селфи с документом. Справки о доходе не требуются.';
  if (t.includes('получ') || t.includes('доставк')) return 'Доставки пока нет. После подписания договора заберите товар в магазине в течение 72 часов: адрес и часы работы есть в «Мои заказы». Продавец покажет QR — отсканируйте его кнопкой «Сканер».';
  if (t.includes('просроч') || t.includes('неустой')) return 'Неустойка — 0,1% от просроченного платежа за каждый день, но не больше 10% этого платежа. Она видна в графике и добавляется к платежу.';
  if (t.includes('возврат') || t.includes('вернуть') || t.includes('обмен')) return 'Возврат и обмен оформляет магазин, а вы подтверждаете кодом из SMS. Вернуть можно товар с браком. Исправную технику, украшения и слитки по закону не возвращают, если магазин сам не согласится.';
  return 'На этот вопрос у меня нет ответа. Позвоните в поддержку: +996 312 000 000.';
}
function chat(text) {
  const input = $('chatInput'); text = (text || (input && input.value) || '').trim(); if (!text) return;
  S.chatLog.push({ me: true, t: text }, { me: false, typing: true }); render();
  setTimeout(() => { S.chatLog.pop(); S.chatLog.push({ me: false, t: botReply(text) }); if (S.chat) render(); }, 900);
}

/* ---------- sheets ---------- */
function openSheet(id) {
  if (id === 'notifSheet') return openNotifSheet();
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
function shotMoved(el) { const i = Math.round(el.scrollLeft / el.clientWidth); if (i === S.shot) return; S.shot = i; document.querySelectorAll('.shot-dots i').forEach((x, k) => x.classList.toggle('on', k === i)); }

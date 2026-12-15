const S = {
  me: null, tab: 'catalog', products: [], brand: 'Все', sort: 'popular', q: '',
  active: null, storage: null, months: 12, down: 0, calc: null,
  draft: null, application: null, installments: [], form: null, consent: false,
  scoring: null, signSent: false, signCode: '', otpSent: false, devCode: '', phone: '',
};
const $ = (id) => document.getElementById(id);
const BRANDS = ['Все', 'Apple', 'Samsung', 'Xiaomi'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dLong = (iso) => { if (!iso) return '—'; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const plusMonth = () => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); };
const LOGO = (s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#146C43"/><path d="M32 14C26 22 25 30 32 38C39 30 38 22 32 14Z" fill="#E8A33A"/><path d="M15 32C15 43 23 49 31 49C31 39 24 33 15 32Z" fill="#fff"/><path d="M49 32C49 43 41 49 33 49C33 39 40 33 49 32Z" fill="#fff"/></svg>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(msg, isErr) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div'); t.className = 'toast' + (isErr ? ' err' : '');
  t.innerHTML = I(isErr ? 'info' : 'check', 18, 2.2) + `<span>${esc(msg)}</span>`;
  $('device').appendChild(t); requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}
async function act(fn) {
  try { await fn(); } catch (e) { toast(e.message, true); }
  render();
}

async function boot() {
  $('chatAva').innerHTML = I('chat', 18, 2); $('chatSend').innerHTML = I('send', 18, 2);
  const tick = () => { const d = new Date(); $('clock').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  tick(); setInterval(tick, 30000);
  S.products = await API.get('/products');
  if (API.token) { try { await loadUser(); } catch { API.setToken(''); } }
  render();
}
async function loadUser() {
  S.me = await API.get('/me');
  const [inst, apps] = await Promise.all([API.get('/installments'), API.get('/applications')]);
  S.installments = inst;
  S.application = apps.find((a) => ['review', 'approved', 'rejected'].includes(a.status)) || null;
}

function goTab(t) { S.tab = t; S.active = null; render(); $('screen').scrollTop = 0; }
function render() {
  const el = $('screen'), y = el.scrollTop;
  const pending = (S.draft || S.application) ? 1 : 0;
  const tabs = [['catalog', 'grid', 'Каталог'], ['cart', 'bag', 'Заявка'], ['payments', 'calendar', 'Платежи'], ['profile', 'user', 'Профиль']];
  $('tabBar').innerHTML = tabs.map(([k, ic, l]) => `<button class="tab ${S.tab === k ? 'active' : ''}" onclick="goTab('${k}')">${I(ic, 25, S.tab === k ? 2 : 1.6)}<span>${l}</span>${k === 'cart' && pending ? '<span class="dot">1</span>' : ''}</button>`).join('');
  $('tabBar').classList.toggle('hidden', !S.me);
  if (!S.me) el.innerHTML = authView();
  else if (S.active) el.innerHTML = productView();
  else el.innerHTML = { catalog: catalogView, cart: cartView, payments: paymentsView, profile: profileView }[S.tab]();
  el.scrollTop = y;
}
const navbar = (title, back) => `<div class="navbar"><button class="back" onclick="${back}">${I('left', 26, 2.2)}</button><h1>${esc(title)}</h1><span></span></div>`;

/* ---------- auth ---------- */
function authView() {
  if (S.otpSent) return `<div class="auth">
    <button class="back" style="color:var(--brand);margin-left:-8px;width:40px;height:40px" onclick="S.otpSent=false;render()">${I('left', 26, 2.2)}</button>
    <h1 style="margin-top:12px">Введите код</h1>
    <p class="lead">Мы отправили SMS с кодом на номер<br><b style="color:var(--ink)">${esc(S.phone)}</b></p>
    <input class="otp" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="4" value="${esc(S.devCode)}" oninput="if(this.value.length===4)verifyOtp()">
    ${S.devCode ? `<p class="muted" style="font-size:13px;margin-top:10px;text-align:center">Демо: код подставлен автоматически</p>` : ''}
    <div style="text-align:center;margin-top:22px"><button class="link" onclick="requestOtp(true)">Отправить код повторно</button></div>
    <div style="margin-top:auto"><button class="btn btn-primary" onclick="verifyOtp()">Продолжить</button></div></div>`;
  return `<div class="auth">
    <div class="mark">${LOGO(64)}</div>
    <h1>Смартфон в рассрочку<br>без переплат</h1>
    <p class="lead">Войдите по номеру телефона — оформление займёт пару минут, понадобится только ID-карта.</p>
    <div class="input-prefix"><span>+996</span><input id="phone" inputmode="tel" placeholder="700 123 456" value="${esc(S.phoneRaw || '')}" maxlength="11" oninput="this.value=fmtPhone(this.value)" onkeydown="if(event.key==='Enter')requestOtp()"></div>
    <div class="perks">
      <div class="perk"><div class="ico">${I('percent', 18, 2)}</div>0% переплаты на срок до 12 месяцев</div>
      <div class="perk"><div class="ico">${I('id', 18, 1.8)}</div>Только ID-карта, без справок и поручителей</div>
      <div class="perk"><div class="ico">${I('clock', 18, 1.8)}</div>Решение за 2 минуты, досрочно — без штрафов</div>
    </div>
    <div style="margin-top:auto;padding-top:28px"><button class="btn btn-primary" onclick="requestOtp()">Получить код</button>
    <p class="legal">Нажимая «Получить код», вы соглашаетесь с условиями обслуживания и политикой обработки персональных данных</p></div></div>`;
}
function fmtPhone(v) { const d = v.replace(/\D/g, '').slice(0, 9); return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(' '); }
function requestOtp(resend) {
  act(async () => {
    if (!resend) { S.phoneRaw = $('phone').value; S.phone = '+996 ' + S.phoneRaw; }
    const r = await API.post('/auth/request-otp', { phone: S.phone });
    S.otpSent = true; S.devCode = r.dev_code || '';
    if (resend) toast('Код отправлен повторно');
  });
}
function verifyOtp() {
  act(async () => {
    const r = await API.post('/auth/verify', { phone: S.phone, code: $('otp').value });
    API.setToken(r.token); S.otpSent = false; S.devCode = '';
    if (r.user.role === 'admin') { location.href = 'admin.html'; return; }
    await loadUser();
  });
}

/* ---------- catalog ---------- */
function catalogView() {
  let list = S.products.filter((p) => (S.brand === 'Все' || p.brand === S.brand) && (p.name + ' ' + p.brand).toLowerCase().includes(S.q.toLowerCase()));
  list.sort((a, b) => S.sort === 'price_asc' ? a.price - b.price : S.sort === 'price_desc' ? b.price - a.price : b.popular - a.popular);
  const hero = S.products.find((p) => /16 pro/i.test(p.name)) || S.products[0];
  const used = S.installments.filter((i) => i.status === 'Активна').reduce((s, i) => s + i.remaining, 0);
  return `<div class="topbar"><div class="logo">${LOGO(30)}Bereke</div>
    <div class="hbtns"><button class="hbtn" onclick="openSheet('chatSheet')">${I('chat', 20)}</button><button class="hbtn" onclick="openSheet('notifSheet')">${I('bell', 20)}${S.notifSeen ? '' : '<span class="pip"></span>'}</button></div></div>
  <label class="search">${I('search', 18, 2)}<input id="search" placeholder="Поиск" value="${esc(S.q)}" oninput="S.q=this.value;render();const s=$('search');s.focus();s.setSelectionRange(99,99)"></label>
  ${S.q ? '' : `<div class="promo"><span class="tag">0% · 0 сом · до 12 мес</span><h3>Новый смартфон без переплаты</h3><p>Без первого взноса. Решение онлайн за 2 минуты.</p>
    ${hero ? `<div class="art">${Art.render(hero, 150)}</div>` : ''}</div>
  <div class="limit-strip"><div class="ico">${I('shield', 20, 1.8)}</div><div style="flex:1"><div style="font-size:13px" class="muted">Доступный лимит</div><div style="font-weight:700;font-size:17px" class="num">${fmt(Math.max(0, S.me.credit_limit - used))}</div></div>
    <span class="badge badge-green">${S.me.kyc_id && S.me.kyc_selfie ? 'Подтверждён' : 'Предварительный'}</span></div>`}
  <div class="pills">${BRANDS.map((b) => `<button class="pill ${S.brand === b ? 'on' : ''}" onclick="S.brand='${b}';render()">${b}</button>`).join('')}</div>
  <div class="toolbar"><span class="muted">${list.length} ${plural(list.length, 'модель', 'модели', 'моделей')}</span>
    <select class="select-ghost" onchange="S.sort=this.value;render()">
      <option value="popular" ${S.sort === 'popular' ? 'selected' : ''}>Популярные ▾</option>
      <option value="price_asc" ${S.sort === 'price_asc' ? 'selected' : ''}>Сначала дешевле ▾</option>
      <option value="price_desc" ${S.sort === 'price_desc' ? 'selected' : ''}>Сначала дороже ▾</option></select></div>
  <div class="grid">${list.map((p) => `<button class="pcard" onclick="openProduct(${p.id})">
    <div class="img"><span class="zero">0%</span>${Art.render(p, 128)}</div>
    <div class="swatches"><span class="sw" style="background:${esc(p.color_hex)}"></span></div>
    <div class="nm">${esc(p.brand === 'Xiaomi' && p.name.startsWith('Xiaomi') ? p.name : p.brand + ' ' + p.name)}</div>
    <div class="mo num">${fmt(p.price / 12)} <small>/мес</small></div>
    <div class="full num">${fmt(p.price)} · ${esc(p.storages[0])}</div></button>`).join('')}</div>
  ${list.length ? '' : `<div class="empty" style="padding-top:30px"><p>Ничего не найдено</p></div>`}`;
}
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };

async function openProduct(id) {
  S.active = S.products.find((p) => p.id === id);
  S.storage = S.active.storages[0]; S.months = 12; S.down = 0; S.calc = null;
  $('screen').scrollTop = 0;
  await recalc();
}
async function recalc() {
  try { S.calc = await API.post('/calc', { product_id: S.active.id, storage: S.storage, months: S.months, down_pct: S.down }); }
  catch (e) { toast(e.message, true); }
  render();
}
function productView() {
  const p = S.active, c = S.calc;
  const title = p.brand === 'Xiaomi' && p.name.startsWith('Xiaomi') ? p.name : `${p.brand} ${p.name}`;
  return `${navbar(p.brand, 'S.active=null;render()')}
  <div class="hero">${Art.render(p, 240, 'duo')}</div>
  <div class="ptitle"><h2>${esc(title)}</h2><span class="stock">В наличии · доставка завтра</span></div>
  <div class="opt-label"><span>Цвет</span><b>${esc(p.color_name)}</b></div>
  <div class="pills"><button class="pill on" style="display:flex;align-items:center;gap:8px"><span class="sw" style="background:${esc(p.color_hex)};width:16px;height:16px"></span>${esc(p.color_name)}</button></div>
  <div class="opt-label"><span>Память</span></div>
  <div class="pad"><div class="seg">${p.storages.map((s) => `<button class="${S.storage === s ? 'on' : ''}" onclick="S.storage='${esc(s)}';recalc()">${esc(s)}</button>`).join('')}</div></div>
  <div class="section-title">Рассрочка</div>
  <div class="pad"><div class="card">
    <div class="muted" style="font-size:13px">Ежемесячный платёж</div>
    <div class="big-pay num"><b>${c ? fmt(c.monthly) : '—'}</b><span class="muted">× ${S.months} мес</span></div>
    <div style="margin:16px 0 6px;font-size:13px" class="muted">Срок</div>
    <div class="seg">${[3, 6, 12, 24].map((m) => `<button class="${S.months === m ? 'on' : ''}" onclick="S.months=${m};recalc()">${m} мес</button>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;margin:18px 0 0;font-size:13px"><span class="muted">Первый взнос</span><b class="num">${S.down}% · ${c ? fmt(c.down_amount) : ''}</b></div>
    <input type="range" min="0" max="50" step="10" value="${S.down}" style="--p:${S.down * 2}%" oninput="this.style.setProperty('--p',this.value*2+'%')" onchange="S.down=Number(this.value);recalc()">
    ${c ? `<div style="margin-top:6px">
      <div class="kv"><span class="k">Стоимость</span><span class="v num">${fmt(c.price)}</span></div>
      <div class="kv"><span class="k">Переплата</span><span class="v num" style="color:${c.overpayment ? 'var(--ink)' : 'var(--brand)'}">${c.overpayment ? fmt(c.overpayment) : '0 сом'}</span></div>
      <div class="kv"><span class="k">Итого</span><span class="v num">${fmt(c.total)}</span></div></div>` : ''}
    <div class="note">${I('info', 18, 1.8)}<span>${S.months === 24 ? 'На 24 месяца действует наценка 12%. Выберите до 12 месяцев, чтобы не переплачивать.' : 'Без скрытых комиссий и страховок. Досрочное погашение — без штрафов.'}</span></div>
  </div></div>
  <div class="cta-bar"><div class="sum"><b class="num">${c ? fmt(c.monthly) : ''}</b><span>в месяц</span></div><button class="btn btn-primary" onclick="startApplication()">Оформить</button></div>`;
}
function startApplication() {
  if (S.application && S.application.status !== 'rejected' && !confirm('У вас уже есть заявка в работе. Заменить её новой?')) return;
  S.draft = { product: S.active, storage: S.storage, months: S.months, down: S.down, calc: S.calc };
  S.application = null; S.consent = false; S.tab = 'cart'; S.active = null; render(); $('screen').scrollTop = 0;
}

/* ---------- application ---------- */
function cartView() {
  const a = S.application, d = S.draft;
  if (S.scoring) return scoringView();
  if (a && a.status === 'review') return `<div class="large-title">Заявка</div><div class="status-hero">
    <div class="circle" style="background:var(--accent-50);color:#B45309">${I('clock', 38, 1.7)}</div>
    <h2>Заявка на рассмотрении</h2><p>${esc(a.device)}<br>Специалист проверит данные в течение 15 минут. Мы пришлём уведомление.</p></div>
    <div class="group"><div class="row plain"><span class="grow muted">Номер заявки</span><span class="num">${esc(a.number)}</span></div>
    <div class="row plain"><span class="grow muted">Платёж</span><span class="num">${fmt(a.monthly)} × ${a.months}</span></div></div>
    <div class="pad"><button class="btn btn-tinted" onclick="act(loadUser)">${I('refresh', 18, 2)}Обновить статус</button></div>`;
  if (a && a.status === 'rejected') return `<div class="large-title">Заявка</div><div class="status-hero">
    <div class="circle" style="background:var(--danger-50);color:var(--danger)">${I('xcircle', 38, 1.7)}</div>
    <h2>Не удалось одобрить</h2><p>${esc(a.score_note)}. Попробуйте выбрать модель дешевле, увеличить первый взнос или срок.</p></div>
    <div class="pad"><button class="btn btn-primary" onclick="S.application=null;goTab('catalog')">Подобрать другой вариант</button></div>`;
  if (a && a.status === 'approved') return `<div class="large-title">Заявка</div><div class="status-hero">
    <div class="circle" style="background:var(--brand);color:#fff">${I('check', 40, 2.4)}</div>
    <h2>Рассрочка одобрена</h2><p>Осталось подписать договор — это займёт минуту</p></div>
    <div class="section-title">Условия</div>
    <div class="group">
      <div class="row plain"><span class="grow muted">Устройство</span><span>${esc(a.device)}</span></div>
      <div class="row plain"><span class="grow muted">Ежемесячно</span><b class="num">${fmt(a.monthly)}</b></div>
      <div class="row plain"><span class="grow muted">Срок</span><span>${a.months} мес</span></div>
      <div class="row plain"><span class="grow muted">Первый платёж</span><span>${dLong(plusMonth())}</span></div>
      <div class="row plain"><span class="grow muted">Переплата</span><span class="num">${fmt(a.overpayment)}</span></div>
    </div>
    <div class="group"><button class="row" onclick="toast('Договор откроется после подписания в разделе «Профиль»')"><div class="ico" style="background:#5E6AD2">${I('doc', 18, 1.8)}</div><div class="grow"><div class="t">Договор рассрочки</div><div class="s">PDF · ${esc(a.number)}</div></div><span class="chev">${I('right', 18, 2)}</span></button></div>
    <div class="pad">${S.signSent ? `<div style="font-size:13px;margin:4px 4px 8px" class="muted">Код подписи отправлен на ${esc(S.me.phone)}</div>
      <input class="otp" id="signCode" inputmode="numeric" maxlength="4" value="${esc(S.signCode)}">
      <button class="btn btn-primary" style="margin-top:12px" onclick="sign()">${I('lock', 18, 2)}Подписать договор</button>`
      : `<button class="btn btn-primary" onclick="sendSignCode()">Подписать по SMS</button>`}
      <p class="muted" style="font-size:12px;text-align:center;margin-top:10px;line-height:1.4">Подписание простой электронной подписью равнозначно собственноручной</p></div>`;
  if (!d) return `<div class="large-title">Заявка</div><div class="empty"><div class="circle">${I('bag', 36, 1.5)}</div>
    <h3>Пока нет заявок</h3><p>Выберите смартфон в каталоге и рассчитайте комфортный платёж</p>
    <button class="btn btn-primary" style="max-width:240px" onclick="goTab('catalog')">Перейти в каталог</button></div>`;
  const m = S.me, f = S.form || {}, kyc = m.kyc_id && m.kyc_selfie;
  return `<div class="large-title">Оформление</div>
  <div class="steps"><div class="on"></div><div class="${kyc ? 'on' : ''}"></div><div></div></div>
  <div class="pad"><div class="card order"><div class="th">${Art.render(d.product, 52)}</div>
    <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(d.product.name)}, ${esc(d.storage)}</div>
    <div class="muted num" style="font-size:13px;margin-top:2px">${fmt(d.calc.monthly)} × ${d.months} мес · взнос ${d.down}%</div></div>
    <button class="hbtn" style="box-shadow:none;background:var(--bg)" onclick="if(confirm('Удалить заявку?')){S.draft=null;render()}">${I('trash', 18)}</button></div></div>
  <div class="section-title">1. Подтверждение личности</div>
  <div class="pad">${docTile('id', 'id', 'ID-карта или паспорт', 'Лицевая сторона, без бликов', m.kyc_id)}
    ${docTile('selfie', 'face', 'Селфи', 'Проверка, что это вы', m.kyc_selfie)}</div>
  <div class="section-title">2. О вас</div>
  <div class="pad">
    <div class="field"><label>ФИО как в документе</label><input class="input" id="f_name" value="${esc(f.name ?? m.name)}" placeholder="Токтогулов Азамат"></div>
    <div class="field"><label>Место работы и должность</label><input class="input" id="f_employer" value="${esc(f.employer || '')}" placeholder="ОсОО «Ала-Тоо», менеджер"></div>
    <div class="field"><label>Ежемесячный доход, сом</label><input class="input" id="f_income" inputmode="numeric" value="${esc(f.income || '')}" placeholder="50 000"></div>
    <div class="field"><label>Контактное лицо</label><input class="input" id="f_contact" value="${esc(f.contact || '')}" placeholder="+996 550 000 000, брат"></div>
    <label class="check" style="margin:6px 2px 18px"><input type="checkbox" ${S.consent ? 'checked' : ''} onchange="saveForm();S.consent=this.checked;render()"><span class="box">${I('check', 14, 3)}</span>
      <span>Согласен на обработку персональных данных и запрос в кредитное бюро «Ишеним»</span></label>
    <button class="btn btn-primary" ${S.consent ? '' : 'disabled'} onclick="submitApplication()">Отправить заявку</button></div>`;
}
function docTile(kind, icon, t, s, done) {
  return `<label class="doc-tile ${done ? 'done' : ''}"><div class="ico">${I(done ? 'check' : icon, 22, done ? 2.4 : 1.7)}</div>
    <div style="flex:1"><div class="t">${t}</div><div class="s">${done ? 'Загружено и распознано' : s}</div></div>
    <span class="${done ? 'link' : 'chev'}" style="font-size:14px">${done ? 'Заменить' : I('right', 18, 2)}</span>
    <input type="file" accept="image/*" ${kind === 'selfie' ? 'capture="user"' : 'capture="environment"'} class="hidden" onchange="uploadKyc('${kind}',this)"></label>`;
}
function saveForm() {
  if (!$('f_name')) return;
  S.form = { name: $('f_name').value, employer: $('f_employer').value, income: $('f_income').value.replace(/\D/g, ''), contact: $('f_contact').value };
}
function uploadKyc(kind, input) {
  if (!input.files[0]) return;
  saveForm();
  act(async () => {
    const fd = new FormData(); fd.append('file', input.files[0]);
    S.me = await API.req('POST', '/kyc/' + kind, fd, true);
    toast(kind === 'id' ? 'Документ распознан' : 'Селфи принято');
  });
}
const SCORE_STEPS = ['Проверка документа', 'Сверка селфи с фото в ID', 'Запрос в кредитное бюро', 'Расчёт решения'];
function scoringView() {
  return `<div class="status-hero" style="padding-top:70px"><div class="spinner"></div><h2>Рассматриваем заявку</h2><p>Обычно это занимает меньше минуты</p></div>
  <div class="group checklist" style="margin-top:18px">${SCORE_STEPS.map((t, i) => `<div class="row plain">
    <span class="st ${i < S.scoring.step ? 'ok' : i === S.scoring.step ? 'run' : 'wait'}">${i < S.scoring.step ? I('check', 13, 3) : ''}</span>
    <span class="grow" style="${i > S.scoring.step ? 'color:var(--muted)' : ''}">${t}</span></div>`).join('')}</div>`;
}
async function submitApplication() {
  saveForm(); const f = S.form, d = S.draft;
  try {
    if (!S.me.kyc_id || !S.me.kyc_selfie) throw new Error('Загрузите документ и селфи');
    if (f.name && f.name.trim() !== S.me.name) S.me = await API.patch('/me', { name: f.name.trim() });
    const req = API.post('/applications', { product_id: d.product.id, storage: d.storage, months: d.months, down_pct: d.down,
      employer: f.employer || '', income: Number(f.income) || 0, contact: f.contact || '' });
    req.catch(() => {});
    S.scoring = { step: 0 }; render(); $('screen').scrollTop = 0;
    for (let i = 1; i <= SCORE_STEPS.length; i++) { await sleep(650); S.scoring.step = i; render(); }
    S.application = await req; S.draft = null; S.form = null; S.signSent = false;
  } catch (e) { toast(e.message, true); }
  S.scoring = null; render();
}
function sendSignCode() {
  act(async () => { const r = await API.post(`/applications/${S.application.id}/sign-code`); S.signSent = true; S.signCode = r.dev_code || ''; });
}
function sign() {
  act(async () => {
    await API.post(`/applications/${S.application.id}/sign`, { code: $('signCode').value });
    S.application = null; S.signSent = false; await loadUser(); S.tab = 'payments'; toast('Договор подписан. Рассрочка активна');
  });
}

/* ---------- payments ---------- */
function paymentsView() {
  const active = S.installments.filter((i) => i.status === 'Активна');
  const next = active.filter((i) => i.next_date).sort((a, b) => a.next_date.localeCompare(b.next_date))[0];
  const visa = S.me.card.includes('Visa');
  return `<div class="large-title">Платежи</div>
  ${next ? `<div class="next-pay"><div class="lbl">Ближайший платёж · ${dLong(next.next_date)}</div><div class="amt num">${fmt(next.next_amount)}</div>
    <div class="sub">${esc(next.device)}${next.auto_pay ? ' · спишется автоматически' : ''}</div>
    <button class="btn" onclick="payAct(${next.id},'pay')">Оплатить сейчас</button></div>` : ''}
  <div class="group"><button class="row" onclick="act(async()=>{S.me=await API.post('/me/card');toast('Карта для списаний изменена')})">
    <span class="bank-card ${visa ? 'visa' : ''}"></span><div class="grow"><div class="t">${esc(S.me.card)}</div><div class="s">Карта для автосписания</div></div><span class="link" style="font-size:14px">Сменить</span></button></div>
  ${S.installments.length ? `<div class="section-title">Мои рассрочки</div>` : ''}
  ${S.installments.map((i) => {
    const pct = Math.round(i.months_paid / i.months_total * 100), closed = i.status === 'Погашена';
    return `<div class="pad"><div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-weight:600;font-size:16px">${esc(i.device)}</div><div class="muted" style="font-size:13px">Договор ${esc(i.number)}</div></div>
        <span class="badge ${closed ? 'badge-gray' : 'badge-green'}">${closed ? 'Погашена' : 'Активна'}</span></div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div style="display:flex;justify-content:space-between;font-size:13px" class="muted"><span>Оплачено ${i.months_paid} из ${i.months_total}</span><span class="num">Осталось ${fmt(i.remaining)}</span></div>
      ${closed ? '' : `<div class="kv" style="margin-top:8px"><span class="k">Автоплатёж</span><button class="toggle ${i.auto_pay ? 'on' : ''}" onclick="payAct(${i.id},'autopay')"></button></div>`}
      <details class="sched"><summary>График платежей ${I('down', 18, 2)}</summary>
        ${i.schedule.map((s) => `<div class="sched-row ${s.paid ? 'paid' : ''}"><span><span class="mark">${s.paid ? I('check', 11, 3) : ''}</span>${dLong(s.due_date)}</span><span class="num">${fmt(s.amount)}</span></div>`).join('')}</details>
      ${closed ? '' : `<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-tinted btn-sm" style="flex:1;height:42px" onclick="payAct(${i.id},'pay')">Внести платёж</button>
        <button class="btn btn-outline btn-sm" style="flex:1;height:42px" onclick="payAct(${i.id},'pay-early')">Погасить всё</button></div>`}
    </div></div>`;
  }).join('') || `<div class="empty" style="padding-top:40px"><div class="circle">${I('calendar', 34, 1.5)}</div><h3>Нет активных рассрочек</h3><p>Здесь появится график платежей после подписания договора</p></div>`}`;
}
function payAct(id, what) {
  const inst = S.installments.find((i) => i.id === id);
  if (what === 'pay-early' && !confirm(`Погасить остаток ${fmt(inst.remaining)} с карты ${S.me.card}?`)) return;
  if (what === 'pay' && !confirm(`Списать ${fmt(inst.next_amount)} с карты ${S.me.card}?`)) return;
  act(async () => {
    const r = await API.post(`/installments/${id}/${what}`); S.installments = await API.get('/installments');
    if (what !== 'autopay') toast(r.status === 'Погашена' ? 'Рассрочка полностью погашена' : 'Платёж принят');
  });
}

/* ---------- profile ---------- */
function profileView() {
  const m = S.me, ok = m.kyc_id && m.kyc_selfie;
  const initials = (m.name || 'Клиент').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const used = S.installments.filter((i) => i.status === 'Активна').reduce((s, i) => s + i.remaining, 0);
  const row = (ic, color, t, v, on) => `<button class="row" onclick="${on || ''}"><div class="ico" style="background:${color}">${I(ic, 18, 1.8)}</div><span class="grow t">${t}</span><span class="v">${v || ''}<span class="chev">${I('right', 18, 2)}</span></span></button>`;
  return `<div style="text-align:center;padding:20px 16px 18px"><div class="avatar">${esc(initials)}</div>
    <div class="h2">${esc(m.name || 'Клиент Bereke')}</div><div class="muted" style="margin-top:2px">${esc(m.phone)}</div></div>
  <div class="card limit-card"><div style="display:flex;justify-content:space-between;font-size:13px" class="muted"><span>Лимит рассрочки</span><span class="num">${fmt(m.credit_limit)}</span></div>
    <div class="h2 num" style="margin-top:4px">${fmt(Math.max(0, m.credit_limit - used))} <span class="muted" style="font-size:14px;font-weight:500">доступно</span></div>
    <div class="bar"><i style="width:${Math.min(100, used / m.credit_limit * 100)}%"></i></div>
    <div class="muted" style="font-size:12px">Используется ${fmt(used)}</div></div>
  <div class="group">
    ${row('shield', '#34C759', 'Подтверждение личности', ok ? 'Пройдено' : 'Не пройдено')}
    ${row('doc', '#5E6AD2', 'Договоры', S.installments.length)}
    ${row('card', '#0A84FF', 'Карты', esc(m.card.split(' ')[0]), "goTab('payments')")}
  </div>
  <div class="group">
    ${row('bell', '#FF9F0A', 'Уведомления', '', "openSheet('notifSheet')")}
    ${row('globe', '#64D2FF', 'Язык', 'Русский', "toast('Кыргызча версия — в следующем релизе')")}
    ${row('help', '#8E8E93', 'Поддержка', '', "openSheet('chatSheet')")}
  </div>
  <div class="group"><button class="row plain" style="justify-content:center;color:var(--danger);font-weight:500" onclick="logout()">Выйти</button></div>
  <p class="muted" style="text-align:center;font-size:12px;margin:8px 0 10px">Bereke 0.2.0</p>`;
}
function logout() { if (!confirm('Выйти из аккаунта?')) return; API.setToken(''); Object.assign(S, { me: null, draft: null, application: null, installments: [], tab: 'catalog', otpSent: false }); render(); }

/* ---------- sheets / chat ---------- */
function openSheet(id) {
  if (id === 'notifSheet') {
    S.notifSeen = true;
    const next = S.installments.find((i) => i.status === 'Активна');
    const item = (ic, bg, color, t, s, when) => `<div class="row"><div class="notif-ico" style="background:${bg};color:${color}">${I(ic, 18, 1.9)}</div><div class="grow"><div class="t" style="font-weight:600;font-size:14px">${t}</div><div class="s" style="line-height:1.35">${s}</div></div><span class="muted" style="font-size:12px;align-self:flex-start">${when}</span></div>`;
    $('notifList').innerHTML = `<div class="group">
      ${next ? item('calendar', 'var(--brand-50)', 'var(--brand)', 'Напоминание о платеже', `${fmt(next.next_amount)} по рассрочке ${esc(next.device)} — ${dLong(next.next_date)}`, 'сейчас') : ''}
      ${item('shield', 'var(--accent-50)', '#B45309', 'Персональный лимит', `Вам доступно до ${fmt(S.me ? S.me.credit_limit : 150000)} без первого взноса`, 'вчера')}
      ${item('percent', '#EEF0FF', '#5E6AD2', '0% на Samsung Galaxy', 'Рассрочка без переплаты на 12 месяцев до конца месяца', '2 дн')}</div>`;
    render();
  }
  $(id).classList.add('open');
}
function closeSheet(id) { $(id).classList.remove('open'); }
function chat(text) {
  const input = $('chatInput'); text = (text || input.value).trim(); if (!text) return;
  const box = $('chatHistory'); box.insertAdjacentHTML('beforeend', `<div class="msg me">${esc(text)}</div>`); input.value = ''; box.scrollTop = box.scrollHeight;
  const t = text.toLowerCase();
  const reply = t.includes('документ') ? 'Нужна только ID-карта или паспорт гражданина КР и селфи в приложении. Справки о доходе не требуются.'
    : t.includes('досроч') ? 'Погасить досрочно можно в любой день без штрафов: «Платежи» → «Погасить досрочно».'
    : t.includes('получ') ? 'После подписания договора доставим телефон курьером по Бишкеку на следующий день или выдадим в пункте партнёра.'
    : 'Спасибо! Оператор подключится в течение минуты.';
  setTimeout(() => { box.insertAdjacentHTML('beforeend', `<div class="msg bot">${esc(reply)}</div>`); box.scrollTop = box.scrollHeight; }, 600);
}

document.addEventListener('bereke-demo', () => {
  const b = document.createElement('div'); b.className = 'demo-badge';
  b.innerHTML = '<b>Демо</b><span>данные хранятся в браузере</span><a href="#" onclick="Mock.reset();return false">Сбросить</a><a href="admin.html">CRM →</a>';
  document.body.appendChild(b);
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();

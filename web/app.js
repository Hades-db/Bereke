const S = {
  me: null, tab: 'catalog', products: [], brand: 'Все', color: 'Все', sort: 'popular', q: '',
  active: null, storage: null, months: 12, down: 0, calc: null,
  draft: null,        // {product, storage, months, down, calc}
  application: null,  // server application awaiting decision / signing
  installments: [], otpSent: false, devCode: '', error: '', busy: false, signCode: '',
};
const $ = (id) => document.getElementById(id);
const BRANDS = ['Все', 'Apple', 'Samsung', 'Xiaomi'];

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.querySelector('.phone-frame').appendChild(t); setTimeout(() => t.remove(), 2600);
}
async function act(fn) {
  S.error = '';
  try { await fn(); } catch (e) { S.error = e.message; toast(e.message); }
  render();
}

async function boot() {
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

function goTab(t) { S.tab = t; S.active = null; render(); }
function render() {
  const el = $('screen');
  document.querySelectorAll('.tab-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab));
  $('tabBar').classList.toggle('hidden', !S.me);
  $('cartLabel').textContent = S.draft || S.application ? 'Заявка (1)' : 'Заявка';
  if (!S.me) el.innerHTML = authView();
  else if (S.active) el.innerHTML = productView();
  else el.innerHTML = { catalog: catalogView, cart: cartView, payments: paymentsView, profile: profileView }[S.tab]();
}

/* ---------- auth ---------- */
function authView() {
  return `<div style="padding-top:16px">
    <div class="banner"><span class="banner-tag">Береке в каждый дом</span><h2>Смартфоны в честную рассрочку 0-0-12</h2><p>Оформление онлайн по ID-карте без визита в банк.</p></div>
    <div class="card"><h3 style="margin-bottom:6px">Вход по номеру телефона</h3>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px">Отправим SMS-код для входа или регистрации</p>
    <input class="input" id="phone" value="${esc(S.phone || '+996 ')}" placeholder="+996 XXX XXX XXX" style="margin-bottom:10px">
    ${S.otpSent ? `<input class="input" id="otp" maxlength="4" value="${esc(S.devCode)}" placeholder="Код из SMS" style="margin-bottom:6px;text-align:center;font-weight:700;letter-spacing:6px">
      ${S.devCode ? '<p style="font-size:11px;color:var(--text-muted);margin-bottom:10px">Dev-режим: код подставлен автоматически</p>' : ''}
      <button class="btn btn-primary" onclick="verifyOtp()">Подтвердить и войти</button>`
    : `<button class="btn btn-primary" onclick="requestOtp()">Получить SMS-код</button>`}
    </div></div>`;
}
function requestOtp() {
  act(async () => {
    S.phone = $('phone').value;
    const r = await API.post('/auth/request-otp', { phone: S.phone });
    S.otpSent = true; S.devCode = r.dev_code || '';
  });
}
function verifyOtp() {
  act(async () => {
    const r = await API.post('/auth/verify', { phone: $('phone').value, code: $('otp').value });
    API.setToken(r.token); S.otpSent = false; S.devCode = '';
    await loadUser();
    if (S.me.role === 'admin') location.href = 'admin.html';
  });
}

/* ---------- catalog ---------- */
function catalogView() {
  const colors = ['Все', ...new Set(S.products.map((p) => p.color_name))];
  let list = S.products.filter((p) =>
    (S.brand === 'Все' || p.brand === S.brand) && (S.color === 'Все' || p.color_name === S.color) &&
    (p.name + ' ' + p.brand).toLowerCase().includes(S.q.toLowerCase()));
  list.sort((a, b) => S.sort === 'price_asc' ? a.price - b.price : S.sort === 'price_desc' ? b.price - a.price : b.popular - a.popular);
  return `<div class="banner"><span class="banner-tag">Акция • 0% переплаты</span><h2>Новый смартфон без нагрузки на бюджет</h2><p>Первый взнос от 0 сом • Срок до 24 месяцев</p></div>
  <div class="search-row"><input class="input" id="search" placeholder="Поиск модели или бренда..." value="${esc(S.q)}" oninput="S.q=this.value;render();const s=$('search');s.focus();s.setSelectionRange(99,99)"></div>
  <div class="chips">${BRANDS.map((b) => `<button class="chip ${S.brand === b ? 'active' : ''}" onclick="S.brand='${b}';render()">${b}</button>`).join('')}</div>
  <div class="filter-bar">
    <select class="select-mini" onchange="S.color=this.value;render()">${colors.map((c) => `<option ${S.color === c ? 'selected' : ''} value="${esc(c)}">Цвет: ${esc(c)}</option>`).join('')}</select>
    <select class="select-mini" onchange="S.sort=this.value;render()">
      <option value="popular" ${S.sort === 'popular' ? 'selected' : ''}>По популярности</option>
      <option value="price_asc" ${S.sort === 'price_asc' ? 'selected' : ''}>Сначала дешевле</option>
      <option value="price_desc" ${S.sort === 'price_desc' ? 'selected' : ''}>Сначала дороже</option></select></div>
  <div class="product-grid">${list.map((p) => `<div class="product-card" onclick="openProduct(${p.id})"><div>
    <div class="phone-art">${phoneSvg(46, 76)}<span class="color-dot" style="background:${esc(p.color_hex)}"></span></div>
    <div class="p-brand">${esc(p.brand)} • ${esc(p.color_name)}</div><div class="p-title">${esc(p.name)}</div></div>
    <div><div class="p-monthly">от ${fmt(p.price / 12)}/мес</div><div class="p-full">${fmt(p.price)}</div></div></div>`).join('') || '<p style="color:var(--text-muted)">Ничего не найдено</p>'}</div>`;
}
const phoneSvg = (w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 46 76" fill="none"><rect x="2" y="2" width="42" height="72" rx="9" fill="#18181B"/><rect x="5" y="5" width="36" height="66" rx="7" fill="#27272A"/><rect x="16" y="8" width="14" height="4" rx="2" fill="#09090B"/></svg>`;

async function openProduct(id) {
  S.active = S.products.find((p) => p.id === id);
  S.storage = S.active.storages[0]; S.months = 12; S.down = 0;
  await recalc();
}
async function recalc() {
  try { S.calc = await API.post('/calc', { product_id: S.active.id, storage: S.storage, months: S.months, down_pct: S.down }); }
  catch (e) { toast(e.message); }
  render();
}
function productView() {
  const p = S.active, c = S.calc;
  return `<button class="btn btn-outline btn-sm" style="margin-bottom:12px" onclick="S.active=null;render()">← Назад в каталог</button>
  <div class="card"><div class="phone-art" style="height:140px">${phoneSvg(64, 108)}</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><span class="p-brand">${esc(p.brand)} • ${esc(p.color_name)}</span><h2 style="font-size:20px;margin-top:2px">${esc(p.name)}</h2></div><span class="badge badge-green">В наличии</span></div>
    <div style="margin-top:12px"><div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:6px">Объём памяти</div>
    <div class="chips" style="margin-bottom:0">${p.storages.map((s) => `<button class="chip ${S.storage === s ? 'active' : ''}" onclick="S.storage='${esc(s)}';recalc()">${esc(s)}</button>`).join('')}</div></div></div>
  <div class="card"><h3 style="font-size:16px;margin-bottom:4px">Калькулятор рассрочки</h3>
    <p style="font-size:12px;color:var(--text-muted)">Настройте срок и первоначальный взнос</p>
    <div class="term-grid">${[3, 6, 12, 24].map((m) => `<button class="term-btn ${S.months === m ? 'active' : ''}" onclick="S.months=${m};recalc()">${m} мес</button>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;font-size:13px"><span>Первоначальный взнос (${S.down}%)</span><span class="num">${c ? fmt(c.down_amount) : ''}</span></div>
    <input type="range" min="0" max="50" step="10" value="${S.down}" onchange="S.down=Number(this.value);recalc()">
    ${c ? `<div class="calc-summary">
      <div class="calc-row"><span>Ежемесячный платёж</span><span class="num" style="font-size:18px;color:var(--primary)">${fmt(c.monthly)}</span></div>
      <div class="calc-row"><span>Переплата</span><span class="num">${c.overpayment ? fmt(c.overpayment) : '0 сом (честная 0%)'}</span></div>
      <div class="calc-row"><span>Итоговая стоимость</span><span class="num">${fmt(c.total)}</span></div></div>` : ''}
    <button class="btn btn-accent" style="margin-top:14px" onclick="startApplication()">Оформить в рассрочку</button></div>`;
}
function startApplication() {
  if (S.application && S.application.status !== 'rejected' && !confirm('У вас уже есть заявка в работе. Заменить новой?')) return;
  S.draft = { product: S.active, storage: S.storage, months: S.months, down: S.down, calc: S.calc };
  S.application = null; S.tab = 'cart'; S.active = null; render();
}

/* ---------- application (cart) ---------- */
function cartView() {
  const a = S.application, d = S.draft;
  if (a && a.status === 'review') return `<div class="card" style="text-align:center;padding:30px 16px"><div style="font-size:40px">🕐</div><h3 style="margin:8px 0">Заявка ${esc(a.number)} на проверке</h3>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px">${esc(a.device)} • ${esc(a.score_note)}.<br>Сотрудник Bereke рассмотрит её в ближайшее время.</p>
    <button class="btn btn-outline" onclick="act(loadUser)">Обновить статус</button></div>`;
  if (a && a.status === 'rejected') return `<div class="card" style="text-align:center;padding:30px 16px"><div style="font-size:40px">⛔</div><h3 style="margin:8px 0">В рассрочке отказано</h3>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px">${esc(a.device)} • ${esc(a.score_note)}</p>
    <button class="btn btn-primary" onclick="S.application=null;goTab('catalog')">В каталог</button></div>`;
  if (a && a.status === 'approved') return `<div class="card" style="border-color:var(--primary)"><span class="badge badge-green">Одобрено</span>
    <h2 style="font-size:20px;margin:10px 0 6px">Рассрочка одобрена!</h2>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px"><strong>${esc(a.device)}</strong> • ${fmt(a.monthly)} × ${a.months} мес.</p>
    <div style="background:var(--bg);padding:12px;border-radius:14px;margin-bottom:14px">
    ${S.signSent ? `<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">Подписание договора простой ЭЦП: введите SMS-код</div>
      <input class="input" id="signCode" maxlength="4" value="${esc(S.signCode)}" style="text-align:center;font-weight:800;letter-spacing:6px">`
    : `<div style="font-size:13px">Договор будет подписан простой электронной подписью (SMS-код).</div>`}</div>
    ${S.signSent ? `<button class="btn btn-primary" onclick="sign()">Подписать договор и активировать</button>` : `<button class="btn btn-primary" onclick="sendSignCode()">Получить SMS-код</button>`}</div>`;
  if (!d) return `<div class="card" style="text-align:center;padding:36px 16px"><div style="font-size:40px;margin-bottom:10px">🛒</div><h3 style="margin-bottom:6px">Заявок пока нет</h3>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">Выберите смартфон и рассчитайте комфортный платёж</p><button class="btn btn-primary" onclick="goTab('catalog')">Перейти в каталог</button></div>`;
  const m = S.me, f = S.form || {};
  return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
    <span class="badge badge-amber">${d.months} мес. • взнос ${d.down}%</span><button class="btn btn-outline btn-sm" onclick="S.draft=null;render()">Удалить</button></div>
    <h3>${esc(d.product.name)} (${esc(d.storage)})</h3>
    <p style="font-size:13px;color:var(--text-muted);margin:4px 0">Ежемесячный платёж: <strong style="color:var(--primary)">${fmt(d.calc.monthly)}</strong></p></div>
  <div class="card"><h3 style="font-size:15px;margin-bottom:10px">Шаг 1. Верификация личности (KYC)</h3>
    ${kycBox('id', 'Фото ID-карты / паспорта', m.kyc_id, '📷')}${kycBox('selfie', 'Селфи с документом', m.kyc_selfie, '🤳')}
    <h3 style="font-size:15px;margin:14px 0 10px">Шаг 2. Анкета заёмщика</h3>
    <input class="input" id="f_name" value="${esc(f.name ?? m.name)}" placeholder="ФИО как в документе" style="margin-bottom:8px">
    <input class="input" id="f_employer" value="${esc(f.employer || '')}" placeholder="Место работы и должность" style="margin-bottom:8px">
    <input class="input" id="f_income" type="number" value="${esc(f.income || '')}" placeholder="Ежемесячный доход, сом" style="margin-bottom:8px">
    <input class="input" id="f_contact" value="${esc(f.contact || '')}" placeholder="Контактное лицо: телефон (кем приходится)" style="margin-bottom:14px">
    <button class="btn btn-primary" onclick="submitApplication()">Отправить на скоринг</button></div>`;
}
function kycBox(kind, label, done, icon) {
  return `<label class="kyc-box ${done ? 'done' : ''}" style="display:flex"><div><strong style="font-size:13px">${label}</strong>
    <div style="font-size:12px;color:var(--text-muted)">${done ? '✓ Загружено' : 'Нажмите, чтобы загрузить фото'}</div></div><span>${done ? '✅' : icon}</span>
    <input type="file" accept="image/*" ${kind === 'selfie' ? 'capture="user"' : ''} class="hidden" onchange="uploadKyc('${kind}',this)"></label>`;
}
function saveForm() {
  S.form = { name: $('f_name')?.value, employer: $('f_employer')?.value, income: $('f_income')?.value, contact: $('f_contact')?.value };
}
function uploadKyc(kind, input) {
  if (!input.files[0]) return;
  saveForm();
  act(async () => {
    const fd = new FormData(); fd.append('file', input.files[0]);
    S.me = await API.req('POST', '/kyc/' + kind, fd, true);
  });
}
function submitApplication() {
  saveForm(); const f = S.form, d = S.draft;
  act(async () => {
    if (!S.me.kyc_id || !S.me.kyc_selfie) throw new Error('Загрузите фото документа и селфи');
    if (f.name && f.name.trim() !== S.me.name) S.me = await API.patch('/me', { name: f.name.trim() });
    S.application = await API.post('/applications', {
      product_id: d.product.id, storage: d.storage, months: d.months, down_pct: d.down,
      employer: f.employer || '', income: Number(f.income) || 0, contact: f.contact || '',
    });
    S.draft = null; S.form = null; S.signSent = false;
  });
}
function sendSignCode() {
  act(async () => { const r = await API.post(`/applications/${S.application.id}/sign-code`); S.signSent = true; S.signCode = r.dev_code || ''; });
}
function sign() {
  act(async () => {
    await API.post(`/applications/${S.application.id}/sign`, { code: $('signCode').value });
    S.application = null; S.signSent = false; await loadUser(); S.tab = 'payments'; toast('Договор подписан, рассрочка активна');
  });
}

/* ---------- payments ---------- */
function paymentsView() {
  return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:12px;color:var(--text-muted)">Карта для автосписания</div>
    <strong style="font-size:14px">💳 ${esc(S.me.card)}</strong></div><button class="btn btn-outline btn-sm" onclick="act(async()=>{S.me=await API.post('/me/card')})">Изменить</button></div></div>
  ${S.installments.map((i) => {
    const pct = Math.round(i.months_paid / i.months_total * 100), closed = i.status === 'Погашена';
    return `<div class="card"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="badge ${closed ? 'badge-green' : 'badge-amber'}">${i.status}</span><span style="font-size:12px;color:var(--text-muted)">${esc(i.number)}</span></div>
    <h3 style="margin-bottom:4px">${esc(i.device)}</h3><div style="font-size:13px;color:var(--text-muted)">Оплачено ${i.months_paid} из ${i.months_total} платежей</div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="calc-summary">
      <div class="calc-row"><span>Ближайший платёж (${fdate(i.next_date)})</span><span class="num">${fmt(i.next_amount)}</span></div>
      <div class="calc-row"><span>Остаток долга</span><span class="num">${fmt(i.remaining)}</span></div>
      <div class="calc-row"><span>Автоплатёж</span><span class="num" style="color:var(--primary)">${i.auto_pay ? 'Включён ✓' : 'Выключен'}</span></div></div>
    <details style="margin-top:10px"><summary style="font-size:13px;cursor:pointer">График платежей</summary>
      ${i.schedule.map((s) => `<div class="sched ${s.paid ? 'paid' : ''}"><span>${s.number}. ${fdate(s.due_date)}</span><span class="num">${fmt(s.amount)}</span></div>`).join('')}</details>
    ${closed ? '' : `<div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn btn-outline btn-sm" style="flex:1" onclick="payAct(${i.id},'pay')">Внести 1 платёж</button>
      <button class="btn btn-primary btn-sm" style="flex:1" onclick="payAct(${i.id},'pay-early')">Погасить досрочно</button></div>
      <button class="btn btn-outline btn-sm" style="width:100%;margin-top:8px" onclick="payAct(${i.id},'autopay')">${i.auto_pay ? 'Отключить' : 'Включить'} автоплатёж</button>`}</div>`;
  }).join('') || `<div class="card" style="text-align:center;color:var(--text-muted)">Активных рассрочек пока нет</div>`}`;
}
function payAct(id, what) {
  if (what === 'pay-early' && !confirm('Погасить весь остаток долга?')) return;
  act(async () => { await API.post(`/installments/${id}/${what}`); S.installments = await API.get('/installments'); });
}

/* ---------- profile ---------- */
function profileView() {
  const m = S.me, ok = m.kyc_id && m.kyc_selfie;
  const initials = (m.name || 'К').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return `<div class="card"><div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
    <div style="width:48px;height:48px;border-radius:16px;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">${esc(initials)}</div>
    <div><h3>${esc(m.name || 'Без имени')}</h3><div style="font-size:13px;color:var(--text-muted)">${esc(m.phone)}</div></div></div>
    <span class="badge ${ok ? 'badge-green' : 'badge-amber'}">${ok ? 'KYC пройден' : 'KYC не пройден'} • Лимит ${fmt(m.credit_limit)}</span></div>
  <div class="card"><h3 style="font-size:15px;margin-bottom:10px">Документы и настройки</h3>
    <div class="calc-row" style="padding:8px 0;border-bottom:1px solid var(--border)"><span>Паспорт / ID-карта</span><span style="color:${m.kyc_id ? 'var(--primary)' : 'var(--text-muted)'};font-weight:600">${m.kyc_id ? 'Загружен ✓' : 'Не загружен'}</span></div>
    <div class="calc-row" style="padding:8px 0"><span>Договоры рассрочки</span><span style="font-weight:600">${S.installments.length} шт.</span></div></div>
  <button class="btn btn-outline" style="color:var(--danger);border-color:var(--danger-light)" onclick="logout()">Выйти из аккаунта</button>`;
}
function logout() { API.setToken(''); S.me = null; S.draft = null; S.application = null; S.installments = []; S.tab = 'catalog'; render(); }

/* ---------- sheets / chat ---------- */
function openSheet(id) {
  if (id === 'notifSheet') {
    $('notifDot').style.display = 'none';
    const next = S.installments.find((i) => i.status === 'Активна');
    $('notifList').innerHTML = next
      ? `<div class="card" style="background:var(--primary-light);border-color:var(--primary)"><strong style="font-size:13px;color:var(--primary)">Напоминание о платеже</strong><p style="font-size:13px;margin-top:4px">Плановый платёж по рассрочке ${esc(next.device)} (${fmt(next.next_amount)}) — ${fdate(next.next_date)}.</p></div>`
      : `<p style="font-size:13px;color:var(--text-muted)">Новых уведомлений нет</p>`;
  }
  $(id).classList.add('open');
}
function closeSheet(id) { $(id).classList.remove('open'); }
function chat(text) {
  const input = $('chatInput'); text = (text || input.value).trim(); if (!text) return;
  const box = $('chatHistory'); box.insertAdjacentHTML('beforeend', `<div class="chat-msg chat-user">${esc(text)}</div>`); input.value = '';
  const t = text.toLowerCase();
  const reply = t.includes('документ') ? 'Нужен только паспорт или ID-карта гражданина КР и селфи в приложении.'
    : t.includes('досроч') ? 'Погасить рассрочку досрочно можно без штрафов в любой день во вкладке «Платежи».'
    : 'Оператор подключится в течение минуты. Рассрочка оформляется на 3, 6, 12 или 24 месяца.';
  setTimeout(() => { box.insertAdjacentHTML('beforeend', `<div class="chat-msg chat-bot">${esc(reply)}</div>`); box.scrollTop = box.scrollHeight; }, 350);
}
boot();

document.addEventListener('bereke-demo', () => {
  const b = document.createElement('div');
  b.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);background:#D97706;color:#fff;font:600 11px sans-serif;padding:3px 10px;border-radius:99px;z-index:99';
  b.innerHTML = 'ДЕМО-РЕЖИМ · данные в браузере · <a href="#" style="color:#fff" onclick="Mock.reset();return false">сбросить</a> · <a href="admin.html" style="color:#fff">CRM</a>';
  document.body.appendChild(b);
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

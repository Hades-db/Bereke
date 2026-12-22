/* Вход в кабинет и подключение нового магазина: телефон → реквизиты → магазин → счёт → документы → проверка. */
const CITIES = ['Бишкек', 'Ош', 'Джалал-Абад', 'Каракол', 'Токмок', 'Нарын', 'Талас', 'Баткен', 'Кара-Балта', 'Узген', 'Кызыл-Кия', 'Балыкчы', 'Чолпон-Ата', 'Другой'];
const BANKS = ['MBank', 'Айыл Банк', 'Бакай Банк', 'Демир Банк', 'Компаньон', 'Оптима Банк', 'РСК Банк', 'Другой'];
const JOIN_STEPS = ['Телефон', 'Кто продаёт', 'Магазин', 'Счёт для выплат', 'Документы'];
const DOCS = [['reg', 'Свидетельство о регистрации или патент', 'doc'], ['id', 'ID-карта руководителя', 'id'], ['store', 'Фото магазина: вход или витрина', 'store']];
const opt = (list, v, ph) => `${ph ? `<option value="" ${v ? '' : 'selected'} disabled>${ph}</option>` : ''}${list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}`;
const field = (label, input, hint) => `<div class="field"><label>${label}</label>${input}${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;

/* Фото уменьшаем в браузере: быстрее отправка, а снимок с телефона весит мегабайты */
async function shrink(file, max = 720, q = 0.8) {
  if (!/^image\//.test(file.type)) throw new Error('Нужно фото: JPG, PNG или WebP');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Не удалось открыть фото')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}

function loginView() {
  if (S.join) return joinView();
  return `<div class="login-box"><div class="brand-row" style="margin-bottom:20px;justify-content:center">${Brand.mark(28)}<span class="brand-name">Bereke Бизнес</span></div>
    <div class="card" style="padding:24px"><h3 style="font-size:20px;margin-bottom:4px">Кабинет магазина</h3>
    <p class="muted" style="font-size:14px;margin-bottom:18px">Для владельцев и сотрудников магазинов-партнёров.</p>
    ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
    ${field('Ваш телефон', `<input class="input" id="ph" type="tel" autocomplete="tel" value="${esc(S.phone)}" ${S.otp ? '' : 'onkeydown="if(event.key===\'Enter\')reqOtp()"'}>`)}
    ${S.otp ? `${field('Код из SMS', codeInput('cd', S.dev, 'login()'))}<button class="btn btn-primary" style="width:100%" onclick="login()">Войти</button>`
      : `<button class="btn btn-primary" style="width:100%" onclick="reqOtp()">Получить код</button>`}
    </div>
    <button class="card j-cta" onclick="startJoin()">${I('store', 24, 1.8)}<span><b>Подключить магазин</b><small>Продавайте в рассрочку. Заявка занимает около 5 минут</small></span>${I('right', 18, 2)}</button>
    <p class="muted" style="font-size:12px;line-height:1.6">Демо, «Ай-Стор Бишкек»: владелец +996 555 100 101, менеджер +996 555 100 121, кассир +996 555 100 131. «Золотой Запас»: +996 555 100 108.</p></div>`;
}
const codeInput = (id, v, enter) => `<input class="input" id="${id}" value="${esc(v || '')}" maxlength="4" inputmode="numeric" autocomplete="one-time-code" style="letter-spacing:8px;font-weight:600" onkeydown="if(event.key==='Enter')${enter}">`;
async function reqOtp() { try { S.phone = $('ph').value; const r = await API.post('/auth/request-otp', { phone: S.phone }); S.otp = true; S.dev = r.dev_code || ''; S.err = ''; } catch (e) { S.err = e.message; } view(); }
async function login() {
  try {
    const r = await API.post('/auth/verify', { phone: $('ph').value, code: $('cd').value });
    API.token = r.token;
    try { await API.get('/seller/me'); } catch { API.post('/auth/logout').catch(() => {}); API.token = ''; throw new Error('Этот номер не привязан к магазину. Попросите владельца добавить вас или подключите свой магазин'); }
    setTok(r.token); S.otp = false; S.err = ''; S.page = ''; load();
  } catch (e) { S.err = /не найден/.test(e.message) ? 'Этот номер не привязан к магазину. Попросите владельца добавить вас или подключите свой магазин' : e.message; S.otp = false; view(); }
}

/* ---------- заявка на подключение ---------- */
function startJoin() { S.err = ''; S.otp = false; S.join = { step: 0, sent: false, f: { phone: '', kind: 'ИП', city: 'Бишкек', hours: '10:00–20:00', docs: {} } }; view(); scrollTo(0, 0); }
const jf = (k, attrs = '') => `<input class="input" value="${esc(S.join.f[k] || '')}" oninput="S.join.f.${k}=this.value" ${attrs}>`;
function joinView() {
  const j = S.join, f = j.f, ip = f.kind === 'ИП';
  const body = [
    () => `${field('Телефон владельца магазина', jf('phone', `type="tel" autocomplete="tel" placeholder="+996 555 123 456" ${j.sent ? 'disabled' : ''}`), 'По этому номеру вы будете входить в кабинет')}
      ${j.sent ? field('Код из SMS', codeInput('jcode', j.dev, 'joinNext()')) : ''}`,
    () => `<div class="field"><label>Форма</label><div class="seg j-seg">${['ИП', 'ОсОО'].map((k) => `<button class="${f.kind === k ? 'on' : ''}" onclick="S.join.f.kind='${k}';view()">${k === 'ИП' ? 'ИП или патент' : 'ОсОО'}</button>`).join('')}</div></div>
      ${field('Юридическое название', jf('legal_name', `placeholder="${ip ? 'ИП Асанов Нурлан Бекович' : 'ОсОО «Название»'}"`), 'Как в свидетельстве: покупатель увидит его в договоре')}
      ${field('ИНН', jf('inn', 'inputmode="numeric" maxlength="17" placeholder="14 цифр"'), ip ? 'У предпринимателя это личный ПИН с ID-карты' : 'У организации начинается с 0')}
      ${field('ФИО руководителя', jf('head', 'autocomplete="name" placeholder="Асанов Нурлан Бекович"'))}`,
    () => `${field('Название магазина', jf('name', 'placeholder="Например, Мобайл Плюс"'), 'Так магазин будет называться в приложении покупателя')}
      ${field('Город', `<select class="input" onchange="S.join.f.city=this.value">${opt(CITIES, f.city)}</select>`)}
      ${field('Адрес', jf('address', 'placeholder="ул. Киевская 120, ТЦ, 2 этаж"'), 'Сюда покупатель придёт за товаром')}
      ${field('Часы работы', jf('hours', 'placeholder="10:00–20:00"'))}`,
    () => `<p class="muted j-p">На этот счёт раз в неделю приходят деньги за выданные товары.</p>
      ${field('Банк', `<select class="input" onchange="S.join.f.bank=this.value">${opt(BANKS, f.bank, 'Выберите банк')}</select>`)}
      ${field('Расчётный счёт', jf('account', 'inputmode="numeric" maxlength="19" placeholder="16 цифр"'), ip ? 'Счёт должен быть открыт на вас как на предпринимателя' : 'Счёт должен быть открыт на организацию')}`,
    () => `<p class="muted j-p">Снимите документы целиком, чтобы текст читался. Покупатели их не увидят.</p>
      ${DOCS.map(([k, t, ic]) => `<label class="j-doc ${f.docs[k] ? 'ok' : ''}">${f.docs[k] ? `<img src="${f.docs[k]}" alt="">` : `<span class="j-ic">${I(ic, 22, 1.7)}</span>`}<span><b>${t}</b><small>${f.docs[k] ? 'Готово, нажмите, чтобы заменить' : 'Сфотографировать или выбрать файл'}</small></span>${I(f.docs[k] ? 'check' : 'camera', 20, 2)}<input type="file" accept="image/*" class="hidden" onchange="joinDoc('${k}',this.files[0])"></label>`).join('')}
      <label class="check j-check"><input type="checkbox" ${f.agree ? 'checked' : ''} onchange="S.join.f.agree=this.checked"><span class="box">${I('check', 12, 3)}</span><span>Данные верны, принимаю условия партнёрского договора Bereke</span></label>
      <p class="o-note">В договоре указаны вознаграждение Bereke, сроки выплат и правила возврата. Магазин начнёт продавать после проверки заявки.</p>`,
  ][j.step]();
  return `<div class="login-box j-box"><div class="j-top"><button class="nbtn" onclick="joinBack()" aria-label="Назад">${I('left', 22, 2)}</button><div class="grow"><b>Подключение магазина</b><small>Шаг ${j.step + 1} из 5</small></div></div>
    <div class="j-bar"><i style="width:${(j.step + 1) * 20}%"></i></div>
    <div class="card" style="padding:22px"><h3 style="font-size:19px;margin-bottom:14px">${JOIN_STEPS[j.step]}</h3>${j.err ? `<div class="err">${esc(j.err)}</div>` : ''}${body}
      <button class="btn btn-primary" id="jnext" style="width:100%;margin-top:6px" onclick="joinNext()">${j.step === 0 && !j.sent ? 'Получить код' : j.step === 4 ? 'Отправить заявку' : 'Продолжить'}</button></div></div>`;
}
function joinBack() { const j = S.join; j.err = ''; if (j.step === 0) S.join = null; else if (j.step === 1) { if (!confirm('Выйти из заявки? Заполненные данные не сохранятся.')) return; S.join = null; } else j.step--; view(); scrollTo(0, 0); }
async function joinDoc(k, file) { if (!file) return; try { S.join.f.docs[k] = await shrink(file, 1000, 0.75); S.join.err = ''; } catch (e) { S.join.err = e.message; } view(); }
function joinProblem() {
  const f = S.join.f, d = (v) => String(v || '').replace(/\s/g, ''), t = (v) => String(v || '').trim();
  return [
    () => '',
    () => (t(f.legal_name).length < 3 ? 'Укажите юридическое название' : !/^\d{14}$/.test(d(f.inn)) ? 'ИНН — 14 цифр' : f.kind === 'ИП' && !/^[12]/.test(d(f.inn)) ? 'ИНН предпринимателя начинается с 1 или 2' : f.kind === 'ОсОО' && !/^0/.test(d(f.inn)) ? 'ИНН организации начинается с 0' : t(f.head).split(/\s+/).length < 2 ? 'Укажите фамилию и имя руководителя' : ''),
    () => (t(f.name).length < 2 ? 'Укажите название магазина' : t(f.address).length < 5 ? 'Укажите адрес магазина' : ''),
    () => (!f.bank ? 'Выберите банк' : !/^\d{16}$/.test(d(f.account)) ? 'Расчётный счёт — 16 цифр' : ''),
    () => (DOCS.some(([k]) => !f.docs[k]) ? 'Добавьте все три фото' : !f.agree ? 'Примите условия партнёрского договора' : ''),
  ][S.join.step]();
}
let joinBusy = false;
async function joinNext() {
  const j = S.join; if (joinBusy) return;
  j.err = joinProblem(); if (j.err) { view(); return scrollTo(0, 0); }
  joinBusy = true; $('jnext').disabled = true;
  try {
    if (j.step === 0 && !j.sent) { const r = await API.post('/seller/register/start', { phone: j.f.phone }); j.sent = true; j.dev = r.dev_code || ''; }
    else if (j.step === 0) { j.f.ticket = (await API.post('/seller/register/check', { phone: j.f.phone, code: $('jcode').value })).ticket; j.step = 1; }
    else if (j.step < 4) j.step++;
    else { const r = await API.post('/seller/register', j.f); setTok(r.token); S.join = null; S.page = ''; S.review = Date.now(); joinBusy = false; await load(); return pollReview(); }
  } catch (e) { j.err = e.message; if (j.step === 0 && j.sent && /код/i.test(e.message) && !/Неверный/.test(e.message)) j.sent = false; }
  joinBusy = false; view(); scrollTo(0, 0);
}
async function pollReview() {
  if (!S.review || !API.token) return;
  try { S.me = await API.get('/seller/me'); } catch { /* сеть: повторим */ }
  if (S.me && S.me.status !== 'pending') S.reviewed = true;
  view();
  if (!S.reviewed) setTimeout(pollReview, 1500);
}
function reviewView() {
  const t = (Date.now() - S.review) / 1000, done = S.reviewed, list = [['Реквизиты и ИНН', 2], ['Документы руководителя', 5], ['Магазин и адрес', 8]];
  return `<div class="login-box"><div class="card" style="padding:26px"><div class="done-ic ${done ? '' : 'wait'}">${I(done ? 'check' : 'shield', 38, 2.2)}</div>
    <h3 style="font-size:20px;text-align:center;margin:14px 0 6px">${done ? 'Магазин подключён' : 'Проверяем заявку'}</h3>
    <p class="muted" style="text-align:center;font-size:14px;margin-bottom:16px">${done ? 'Добавьте товары, и покупатели сразу увидят их в приложении.' : `${esc(S.me.name)} · обычно это занимает до одного рабочего дня`}</p>
    ${list.map(([l, s]) => { const ok = done || t > s; return `<div class="j-chk ${ok ? 'ok' : ''}">${ok ? I('check', 16, 2.6) : '<i class="spin"></i>'}<span>${l}</span></div>`; }).join('')}
    <button class="btn btn-primary" style="width:100%;margin-top:16px" onclick="S.review=null;S.reviewed=false;go('catalog')">${done ? 'Добавить товары' : 'Пока заполнить каталог'}</button>
    ${done ? `<button class="btn btn-ghost" style="width:100%;margin-top:8px" onclick="S.review=null;S.reviewed=false;go('staff')">Пригласить сотрудников</button>` : ''}
    <p class="o-note" style="text-align:center">Демо: проверка имитируется, заявка одобряется сама.</p></div></div>`;
}

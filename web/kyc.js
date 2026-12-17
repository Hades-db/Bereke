/* Идентификация после регистрации (ID-карта + селфи → проверка через Түндүк), личные данные и контакты семьи в профиле. */
const TDK_STEPS = ['ГРС: ID-карта действительна', 'Сверка лица с фото в документе', 'ГРС: адрес прописки', 'Соцфонд: место работы и доход', 'ИБ «Ишеним»: кредитная история'];

function kycView() {
  const m = S.me, done = m.kyc_id && m.kyc_id_back && m.kyc_selfie, gate = !S.kycScr;
  if (S.kycRun) return `${navbar('Идентификация', { backBtn: false })}<div class="status-hero" style="padding-top:40px"><div class="spinner"></div><h2>Проверяем через Түндүк</h2><p>Запрашиваем данные из государственных баз — это займёт несколько секунд</p></div>
    <div class="sec"><div class="list checklist">${TDK_STEPS.map((t, i) => `<div class="li"><span class="st ${i < S.kycRun.step ? 'ok' : i === S.kycRun.step ? 'run' : 'wait'}">${i < S.kycRun.step ? I('check', 12, 3) : ''}</span><span class="grow" style="${i > S.kycRun.step ? 'color:var(--muted)' : ''}">${t}</span></div>`).join('')}</div></div>`;
  if (m.kyc_verified) return `${navbar('Идентификация', { backBtn: false })}<div class="sec" style="padding-top:26px;text-align:center">
    <div class="done-ic">${I('shield', 38, 2)}</div><h2 style="margin:16px 0 6px">Личность подтверждена</h2><p class="subtitle">Данные получены через Түндүк. Теперь можно оформлять рассрочку — заявка уйдёт сразу в несколько банков и МКК.</p></div>
    <div class="sec">${tundukList(m)}<button class="btn btn-primary" onclick="kycFinish()">${S.kycBack === 'product' ? 'Вернуться к товару' : S.kycDone ? 'Перейти к покупкам' : 'Готово'}</button></div>`;
  return `${navbar('Идентификация', { backBtn: !gate, right: gate ? `<button class="nbtn txt" onclick="kycLater()">Позже</button>` : '' })}<div class="sec">
    <div class="kyc-hero"><div class="ic">${I('id', 26, 1.8)}</div><div><b>Подтвердите личность по ID-карте</b><div class="s">Это нужно банкам и МКК, чтобы рассмотреть заявку. Займёт 2 минуты, делается один раз.</div></div></div>
    <div class="sec-h"><h3>1. Фото документа и лица</h3></div>
    ${docTile('id', 'ID-карта — лицевая сторона', m.kyc_id, Brand.idFront())}
    ${docTile('id_back', 'ID-карта — оборотная сторона', m.kyc_id_back, Brand.idBack())}
    ${docTile('selfie', 'Селфи — лицо крупно', m.kyc_selfie, Brand.selfie())}
    <div class="sec-h" style="margin-top:8px"><h3>2. Проверьте данные</h3><button onclick="go(()=>{S.pdScr=true})">Изменить</button></div>
    <div class="list kvlist"><div class="li"><span class="grow muted">ФИО</span><b>${esc(m.name || '—')}</b></div><div class="li"><span class="grow muted">ПИН</span><b class="num">${esc(m.pin || '—')}</b></div><div class="li"><span class="grow muted">ID-карта</span><b class="num">${esc(m.passport || '—')}</b></div></div>
    <div class="tdk-note">${I('shield', 18, 1.8)}<span>По вашему согласию запросим через <b>Түндүк</b>: ГРС — паспорт и прописка, Соцфонд — место работы и доход, ИБ «Ишеним» — кредитную историю. Справки не нужны.</span></div>
    <button class="btn btn-primary" ${done ? '' : 'disabled'} onclick="kycVerify()">Проверить через Түндүк</button>
    ${done ? '' : '<div class="secure">Загрузите 3 фото, чтобы продолжить</div>'}</div>`;
}
function tundukList(m) {
  const t = m.tunduk; if (!t) return '';
  const cr = { good: ['Без просрочек', 'ok'], none: ['Нет кредитной истории', ''], bad: ['Есть просрочки', 'bad'] }[t.credit];
  return `<div class="list kvlist tdk-list">
    <div class="li"><span class="grow muted">Паспорт (ГРС)</span><b class="ok">${I('check', 12, 3)} ${esc(t.passport)}</b></div>
    <div class="li"><span class="grow muted">Прописка</span><b>${esc(t.registration)}</b></div>
    <div class="li"><span class="grow muted">Место работы</span><b>${esc(t.employer)}</b></div>
    <div class="li"><span class="grow muted">Доход (Соцфонд, 6 мес)</span><b class="num">${fmt(t.income)}/мес</b></div>
    <div class="li"><span class="grow muted">Стаж на месте</span><b class="num">${t.employed_months} мес</b></div>
    <div class="li"><span class="grow muted">Кредитная история</span><b class="${cr[1]}">${cr[0]}${t.credit === 'good' && t.active_loans ? ` · ${t.active_loans} ${plural(t.active_loans, 'кредит', 'кредита', 'кредитов')}` : ''}</b></div>
  </div>`;
}
function kycLater() { go(() => { S.kycLater = true; }); toast('Идентификацию можно пройти в профиле'); }
async function kycVerify() {
  S.kycRun = { step: 0 }; render(); $('screen').scrollTop = 0;
  try {
    const req = API.post('/kyc/verify'); req.catch(() => {});
    for (let i = 1; i <= TDK_STEPS.length; i++) { await sleep(550); S.kycRun.step = i; render(); }
    S.me = await req; S.kycDone = true;
  } catch (e) { toast(e.message, true); }
  S.kycRun = null; render(); $('screen').scrollTop = 0;
}
function kycFinish() {
  const back = S.kycBack, first = S.kycDone; go(() => { S.kycDone = false; S.kycScr = false; S.kycBack = null; S.kycLater = false; if (first && back !== 'product') S.tab = 'catalog'; });
}

/* ---------- профиль: личные данные ---------- */
function personalView() {
  const m = S.me, i = pinInfo(m.pin);
  return `${navbar('Личные данные')}<div class="sec">
    <div class="list kvlist">
      <div class="li"><span class="grow muted">ФИО</span><b>${esc(m.name || '—')}</b></div>
      <div class="li"><span class="grow muted">Дата рождения</span><b class="num">${i ? i.birth : '—'}</b></div>
      <div class="li"><span class="grow muted">ПИН</span><b class="num">${esc(m.pin || '—')}</b></div>
      <div class="li"><span class="grow muted">ID-карта</span><b class="num">${esc(m.passport || '—')}</b></div>
      <div class="li"><span class="grow muted">Телефон</span><b class="num">${esc(m.phone)}</b></div>
    </div>
    ${m.kyc_verified ? '<p class="subtitle" style="margin:-4px 0 14px">ФИО, ПИН и документ подтверждены идентификацией. Чтобы изменить их, напишите в поддержку.</p>' : `
    <div class="field"><label>ФИО</label><input class="input" id="pd_name" value="${esc(m.name || '')}"></div>
    <div class="field"><label>ПИН</label><input class="input num" id="pd_pin" inputmode="numeric" maxlength="14" value="${esc(m.pin || '')}" oninput="this.value=this.value.replace(/\\D/g,'')"></div>
    <div class="field"><label>Номер ID-карты</label><input class="input num" id="pd_passport" maxlength="9" value="${esc(m.passport || '')}" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'')"></div>`}
    <div class="field"><label>Город проживания</label><select class="input" id="pd_city">${['', ...CITIES].map((c) => `<option value="${c}" ${m.city === c ? 'selected' : ''}>${c || 'Выберите город'}</option>`).join('')}</select></div>
    <div class="field"><label>Адрес проживания</label><input class="input" id="pd_address" value="${esc(m.address || '')}" placeholder="ул. Токтогула 112, кв. 5"></div>
    <button class="btn btn-primary" onclick="savePersonal()">Сохранить</button>
    ${m.kyc_verified ? `<div class="sec-h" style="margin-top:20px"><h3>Данные Түндүк</h3><span class="muted" style="font-size:12px">${new Date(m.tunduk.checked_at).toLocaleDateString('ru-RU')}</span></div>${tundukList(m)}` : ''}</div>`;
}
function savePersonal() {
  const v = (id) => ($(id) ? $(id).value.trim() : undefined), body = { city: v('pd_city'), address: v('pd_address') };
  if (!S.me.kyc_verified) Object.assign(body, { name: v('pd_name'), pin: v('pd_pin'), passport: v('pd_passport') });
  act(async () => {
    if (!body.city) throw new Error('Выберите город');
    if (body.pin !== undefined && !pinInfo(body.pin)) throw new Error('ПИН — 14 цифр с ID-карты');
    S.me = await API.patch('/me', body); S.pdScr = false; toast('Данные сохранены');
  });
}

/* ---------- профиль: контакты семьи ---------- */
function contactsView() {
  if (!S.ctEdit) S.ctEdit = (S.me.contacts || []).map((c) => ({ ...c, phone: fmtPhone(c.phone.replace(/^\+996/, '')) }));
  while (S.ctEdit.length < 2) S.ctEdit.push({ relation: '' });
  return `${navbar('Контакты семьи')}<div class="sec">
    <p class="subtitle" style="margin-bottom:12px">Минимум 2 человека. Банк свяжется с ними, только если не сможет дозвониться до вас.</p>
    ${contactsEditor(S.ctEdit, 'pc', 'ctRemove')}
    ${S.ctEdit.length < 4 ? `<button class="btn btn-ghost" style="margin-bottom:14px" onclick="ctSave();S.ctEdit.push({relation:''});render()">${I('plus', 18, 2)}Добавить контакт</button>` : ''}
    <button class="btn btn-primary" onclick="saveContacts()">Сохранить</button></div>`;
}
function ctSave() { (S.ctEdit || []).forEach((c, i) => ['relation', 'name', 'phone'].forEach((k) => { const el = $(`pc${i}_${k}`); if (el) c[k] = el.value; })); }
function ctRemove(i) { ctSave(); S.ctEdit.splice(i, 1); render(); }
function saveContacts() {
  ctSave();
  act(async () => {
    checkContacts(S.ctEdit, S.me.phone.replace(/\s/g, ''));
    S.me = await API.put('/me/contacts', { contacts: S.ctEdit.map((c) => ({ relation: c.relation, name: c.name.trim(), phone: '+996' + String(c.phone).replace(/\D/g, '').replace(/^996/, '') })) });
    S.ctScr = false; S.ctEdit = null; toast('Контакты сохранены');
  });
}

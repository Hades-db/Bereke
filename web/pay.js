/* Bereke — оплата картой: выбор суммы и карты, новая карта (Луна, срок, CVV, определение платёжной системы),
   подтверждение 3-D Secure, чек об оплате (PNG), отказ банка, «Мои карты», история платежей. */
const BRAND_NAME = { elcart: 'Элкарт', visa: 'Visa', mastercard: 'Mastercard', mir: 'МИР', unionpay: 'UnionPay', card: 'Карта' };
const TEST_CARDS = [['4111 1111 1111 1111', 'Успешная оплата'], ['4000 0000 0000 0002', 'Отказ банка']];
const brandOfNum = (n) => (n.startsWith('9417') ? 'elcart' : /^220[0-4]/.test(n) ? 'mir' : n.startsWith('4') ? 'visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'mastercard' : n.startsWith('62') ? 'unionpay' : 'card');
const luhnOk = (n) => n.length >= 13 && [...n].reverse().map(Number).reduce((s, d, i) => s + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : d), 0) % 10 === 0;

/* ---------- визуал карты ---------- */
function brandMark(b) {
  if (b === 'mastercard') return `<span class="bm-mc"><i></i><i></i></span>`;
  if (b === 'visa') return `<span class="bm-visa">VISA</span>`;
  if (b === 'mir') return `<span class="bm-txt">МИР</span>`;
  if (b === 'elcart') return `<span class="bm-txt">ЭЛКАРТ</span>`;
  if (b === 'unionpay') return `<span class="bm-txt">UnionPay</span>`;
  return '';
}
function cardArt(c, { size = 'md', live = false } = {}) {
  const num = c.number ? c.number : `•••• •••• •••• ${c.last4 || '••••'}`;
  return `<div class="card-art ${size} b-${c.brand || 'card'}" ${live ? 'id="liveCard"' : ''}><div class="ca-inner">
    <div class="ca-front"><div class="ca-top"><span class="ca-bank" ${live ? 'id="caBank"' : ''}>${esc(c.bank || BRAND_NAME[c.brand] || 'Банковская карта')}</span>${I('wifi', 18, 1.8)}</div>
      <div class="ca-chip"></div><div class="ca-num num" ${live ? 'id="caNum"' : ''}>${esc(num)}</div>
      <div class="ca-bot"><div><small>Владелец</small><span ${live ? 'id="caHolder"' : ''}>${esc(c.holder || 'CARDHOLDER')}</span></div><div><small>Срок</small><span ${live ? 'id="caExp"' : ''}>${esc(c.exp || 'ММ/ГГ')}</span></div>
      <div class="ca-brand" ${live ? 'id="caBrand"' : ''}>${brandMark(c.brand)}</div></div></div>
    ${live ? `<div class="ca-back"><div class="ca-stripe"></div><div class="ca-cvv"><small>CVV</small><span id="caCvv">•••</span></div><div class="ca-note">Код на обороте карты. Bereke не хранит CVV</div></div>` : ''}</div></div>`;
}
const cardIcon = (c) => `<span class="card-mini b-${c.brand}">${c.brand === 'mastercard' ? '<span class="bm-mc"><i></i><i></i></span>' : c.brand === 'visa' ? '<b>VISA</b>' : `<b>${esc((BRAND_NAME[c.brand] || '').slice(0, 4).toUpperCase())}</b>`}</span>`;

/* ---------- данные ---------- */
async function loadPayData() {
  try { [S.cards, S.txs] = await Promise.all([API.get('/cards'), API.get('/transactions')]); } catch { S.cards = S.cards || []; S.txs = S.txs || []; }
}
const instById = (id) => S.installments.find((i) => i.id === id);
const unpaidOf = (i) => i.schedule.filter((p) => !p.paid);
const dueSum = (list) => list.reduce((s, x) => s + x.amount + (x.penalty || 0), 0), fineSum = (list) => list.reduce((s, x) => s + (x.penalty || 0), 0);
function payAmount(p) {
  const i = instById(p.instId), un = unpaidOf(i);
  const pays = p.mode === 'full' ? un : p.mode === 'count' ? un.slice(0, p.count) : un.slice(0, 1);
  return { pays, sum: dueSum(pays), fine: fineSum(pays) };
}

/* ---------- маршрут оплаты ---------- */
async function openPay(instId, mode = 'next') {
  await loadPayData();
  const def = (S.cards.find((c) => c.is_default) || S.cards[0] || {}).id || null;
  go(() => { S.pay = { step: 'amount', instId, mode, count: 2, cardId: def, nc: null }; });
}
function payBack() {
  const p = S.pay; if (!p) return;
  if (p.step === 'newcard' && !p.saveOnly) return go(() => { p.step = 'amount'; });
  if (p.step === '3ds') { API.post(`/transactions/${p.tx.id}/cancel`).catch(() => {}); return go(() => { p.step = 'amount'; p.tx = null; }); }
  closePay();
}
function closePay() { const p = S.pay; go(() => { S.pay = null; if (p && !p.saveOnly && p.instId) S.instId = p.instId; }); }
function payView() {
  const p = S.pay;
  return { amount: payAmountView, newcard: newCardView, '3ds': tdsView, processing: processingView, success: successView, fail: failView }[p.step]();
}

function payAmountView() {
  const p = S.pay, i = instById(p.instId), un = unpaidOf(i), next = un[0];
  if (!next) { S.pay = null; return scheduleView(); }
  p.count = Math.min(Math.max(2, p.count), Math.max(2, un.length - 1));
  const { sum, fine } = payAmount(p);
  const opt = (mode, title, sub, amount, extra = '') => `<div class="pay-opt ${p.mode === mode ? 'on' : ''}" role="button" tabindex="0" onclick="S.pay.mode='${mode}';render()"><i class="radio"></i>
    <div class="grow"><div class="t">${title}</div><div class="s">${sub}</div>${extra}</div><b class="num">${fmt(amount)}</b></div>`;
  const countSum = dueSum(un.slice(0, p.count));
  return `${navbar('Оплата', { sub: `Договор № ${i.number}` })}<div class="sec">
    <div class="sec-h" style="margin-top:0"><h3>Что оплатить</h3></div>
    ${opt('next', 'Ближайший платёж', `Платёж ${next.number} из ${i.months_total} · ${dLong(next.due_date)}`, dueSum([next]))}
    ${un.length > 2 ? opt('count', 'Несколько платежей', `Платежи ${next.number}–${next.number + p.count - 1} · график сдвинется`, countSum,
      `<div class="stepper" onclick="event.stopPropagation()"><button onclick="S.pay.mode='count';S.pay.count--;render()" ${p.count <= 2 ? 'disabled' : ''}>−</button><span class="num">${p.count}</span><button onclick="S.pay.mode='count';S.pay.count++;render()" ${p.count >= un.length - 1 ? 'disabled' : ''}>+</button></div>`) : ''}
    ${un.length > 1 ? opt('full', 'Погасить полностью', `${un.length} ${plural(un.length, 'платёж', 'платежа', 'платежей')} · ${fineSum(un) ? 'с неустойкой за просрочку' : 'без комиссий и штрафов'}`, dueSum(un)) : ''}
    <div class="sec-h"><h3>Карта</h3><button onclick="go(()=>{S.pay.step='newcard';S.pay.nc=null})">+ Новая</button></div>
    <div class="list">${S.cards.map((c) => `<button class="li pay-card ${p.cardId === c.id ? 'on' : ''}" onclick="S.pay.cardId=${c.id};render()">${cardIcon(c)}
      <div class="grow"><div class="t">${esc(c.label)}</div><div class="s">${esc(c.bank || c.brand_name)} · до ${esc(c.exp)}${c.is_default ? ' · основная' : ''}</div></div><i class="radio"></i></button>`).join('')}
      <button class="li" onclick="go(()=>{S.pay.step='newcard';S.pay.nc=null})"><span class="card-mini add">${I('card', 16, 1.8)}</span><span class="grow t">Оплатить новой картой</span><span class="chev">${I('right', 16, 2)}</span></button></div>
    <div class="card pay-sum"><div class="kv"><span class="k">К оплате</span><span class="v num" style="font-size:18px">${fmt(sum)}</span></div>${fine ? `<div class="kv"><span class="k">Из них неустойка</span><span class="v num">${fmt(fine)}</span></div>` : ''}<div class="kv"><span class="k">Комиссия</span><span class="v green">0 сом</span></div></div>
    <button class="btn btn-primary" ${p.cardId ? '' : 'disabled'} onclick="startCheckout()">${I('lock', 17, 2)}Оплатить ${fmt(sum)}</button>
    <div class="secure">${I('shield', 14, 2)}Защищено 3-D Secure · данные карты не хранятся в Bereke</div></div>`;
}

/* ---------- новая карта ---------- */
function newCardView() {
  const p = S.pay, nc = p.nc || (p.nc = { number: '', exp: '', cvv: '', holder: '', save: true, def: !!p.saveOnly && !S.cards.length });
  const digits = nc.number.replace(/\D/g, ''), brand = brandOfNum(digits);
  return `${navbar(p.saveOnly ? 'Добавить карту' : 'Новая карта')}<div class="sec">
    <div class="card-stage">${cardArt({ brand, number: nc.number || '0000 0000 0000 0000', holder: nc.holder || 'CARDHOLDER', exp: nc.exp || 'ММ/ГГ' }, { size: 'lg', live: true })}</div>
    <div class="field"><label>Номер карты</label><div class="input-wrap"><input class="input num" id="ncNum" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="23" value="${esc(nc.number)}" oninput="ncInput()" onblur="ncCheck('num')">
      <span class="nc-brand" id="ncBrand">${digits.length >= 2 ? esc(BRAND_NAME[brand]) : ''}</span></div><div class="ferr" id="errNum"></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="field"><label>Срок действия</label><input class="input num" id="ncExp" inputmode="numeric" autocomplete="cc-exp" placeholder="ММ/ГГ" maxlength="5" value="${esc(nc.exp)}" oninput="ncInput()" onblur="ncCheck('exp')"><div class="ferr" id="errExp"></div></div>
      <div class="field"><label>CVV</label><input class="input num" id="ncCvv" type="password" inputmode="numeric" autocomplete="cc-csc" placeholder="•••" maxlength="3" value="${esc(nc.cvv)}" oninput="ncInput()" onfocus="flipCard(true)" onblur="flipCard(false);ncCheck('cvv')"><div class="ferr" id="errCvv"></div></div>
    </div>
    <div class="field"><label>Имя на карте</label><input class="input" id="ncHolder" autocomplete="cc-name" placeholder="AZAMAT TOKTOGULOV" value="${esc(nc.holder)}" oninput="ncInput()" style="text-transform:uppercase"></div>
    <div class="list">
      ${p.saveOnly ? '' : `<div class="li"><div class="grow"><div class="t">Сохранить карту</div><div class="s">Для следующих платежей — без повторного ввода</div></div><button class="toggle ${nc.save ? 'on' : ''}" onclick="S.pay.nc.save=!S.pay.nc.save;ncKeep();render()"></button></div>`}
      <div class="li" style="${nc.save || p.saveOnly ? '' : 'opacity:.5'}"><div class="grow"><div class="t">Основная для автосписания</div><div class="s">Ежемесячные платежи будут списываться с неё</div></div><button class="toggle ${nc.def ? 'on' : ''}" ${nc.save || p.saveOnly ? '' : 'disabled'} onclick="S.pay.nc.def=!S.pay.nc.def;ncKeep();render()"></button></div>
    </div>
    <div class="test-cards">${I('info', 15, 1.9)}<span>Тестовые карты:</span>${TEST_CARDS.map(([n, l]) => `<button onclick="fillTestCard('${n}')">${l} ·${n.slice(-5)}</button>`).join('')}</div>
    <button class="btn btn-primary" onclick="ncSubmit()">${p.saveOnly ? 'Сохранить карту' : `Оплатить ${fmt(payAmount(p).sum)}`}</button>
    <div class="secure">${I('lock', 14, 2)}Номер передаётся банку в зашифрованном виде (PCI DSS)</div></div>`;
}
function ncKeep() { const nc = S.pay.nc; ['Num', 'Exp', 'Cvv', 'Holder'].forEach((k) => { const el = $('nc' + k); if (el) nc[{ Num: 'number', Exp: 'exp', Cvv: 'cvv', Holder: 'holder' }[k]] = el.value; }); }
function ncInput() {
  const n = $('ncNum'), e = $('ncExp'), c = $('ncCvv'), h = $('ncHolder');
  const d = n.value.replace(/\D/g, '').slice(0, 19); n.value = d.replace(/(.{4})/g, '$1 ').trim();
  let ex = e.value.replace(/\D/g, '').slice(0, 4); if (ex.length > 2) ex = ex.slice(0, 2) + '/' + ex.slice(2); e.value = ex;
  c.value = c.value.replace(/\D/g, '').slice(0, 3); h.value = h.value.replace(/[^A-Za-z .'-]/g, '').toUpperCase();
  ncKeep();
  const brand = brandOfNum(d);
  $('caNum').textContent = (d + '0000000000000000'.slice(d.length)).replace(/(.{4})/g, '$1 ').trim();
  $('caExp').textContent = ex || 'ММ/ГГ'; $('caHolder').textContent = h.value || 'CARDHOLDER'; $('caCvv').textContent = c.value ? c.value.replace(/./g, '•') : '•••';
  $('caBrand').innerHTML = brandMark(brand); $('caBank').textContent = BRAND_NAME[brand] === 'Карта' ? 'Банковская карта' : BRAND_NAME[brand];
  $('liveCard').className = `card-art lg b-${brand}${$('liveCard').classList.contains('flipped') ? ' flipped' : ''}`;
  $('ncBrand').textContent = d.length >= 2 ? BRAND_NAME[brand] : '';
  if (d.length >= 16 && luhnOk(d) && document.activeElement === n) e.focus();
  if (ex.length === 5 && document.activeElement === e) c.focus();
}
function flipCard(on) { const el = $('liveCard'); if (el) el.classList.toggle('flipped', on); }
function ncErrors() {
  const nc = S.pay.nc, d = nc.number.replace(/\D/g, ''), m = nc.exp.match(/^(\d{2})\/(\d{2})$/), t = new Date();
  const exp = !m || +m[1] < 1 || +m[1] > 12 ? 'Формат ММ/ГГ' : (2000 + +m[2] < t.getFullYear() || (2000 + +m[2] === t.getFullYear() && +m[1] < t.getMonth() + 1)) ? 'Срок действия истёк' : '';
  return { num: d.length < 13 || !luhnOk(d) ? 'Проверьте номер карты' : '', exp, cvv: /^\d{3}$/.test(nc.cvv) ? '' : '3 цифры на обороте' };
}
function ncCheck(k) { ncKeep(); const e = ncErrors(), el = $('err' + k[0].toUpperCase() + k.slice(1)); if (el) el.textContent = e[k]; const inp = $({ num: 'ncNum', exp: 'ncExp', cvv: 'ncCvv' }[k]); if (inp) inp.classList.toggle('bad', !!e[k]); }
function fillTestCard(n) { const nc = S.pay.nc; Object.assign(nc, { number: n, exp: '12/29', cvv: '123', holder: nc.holder || 'AZAMAT TOKTOGULOV' }); render(); }
function ncSubmit() {
  ncKeep(); const e = ncErrors();
  if (e.num || e.exp || e.cvv) { ['num', 'exp', 'cvv'].forEach(ncCheck); return toast(e.num || e.exp || e.cvv, true); }
  const nc = S.pay.nc, body = { number: nc.number, exp: nc.exp, cvv: nc.cvv, holder: nc.holder, save: !!nc.save, make_default: !!nc.def };
  if (S.pay.saveOnly) return act(async () => { const c = await API.post('/cards', body); await loadPayData(); S.pay = null; S.cardsScr = true; toast(`Карта ${c.label} добавлена`); });
  startCheckout(body);
}

/* ---------- 3-D Secure ---------- */
function startCheckout(newCard) {
  const p = S.pay;
  act(async () => {
    const body = { mode: p.mode, count: p.count, ...(newCard ? { new_card: newCard } : { card_id: p.cardId }) };
    const r = await API.post(`/installments/${p.instId}/checkout`, body);
    Object.assign(p, { step: '3ds', tx: r.tx, dev: r.dev_code || '', phone: r.phone }); $('screen').scrollTop = 0;
  });
}
function tdsView() {
  const p = S.pay, tx = p.tx, c = tx.card || {}, now = new Date();
  const bank = { visa: 'Visa Secure', mastercard: 'Mastercard ID Check', elcart: 'Элкарт · 3-D Secure', mir: 'Mir Accept' }[c.brand] || '3-D Secure';
  return `<div class="tds"><div class="tds-head"><button class="nbtn" onclick="payBack()">${I('close', 20, 2)}</button><span>${bank}</span>${cardIcon(c)}</div>
    <div class="tds-body"><div class="tds-lock">${I('lock', 26, 1.8)}</div><h2>Подтверждение платежа</h2>
      <p class="muted" style="font-size:13px;margin:4px 0 16px">Страница банка-эмитента вашей карты</p>
      <div class="tds-table">
        <div><span>Магазин</span><b>Bereke Finance</b></div><div><span>Сумма</span><b class="num">${fmt(tx.amount)}</b></div>
        <div><span>Дата</span><b class="num">${now.toLocaleDateString('ru-RU')} ${now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b></div>
        <div><span>Карта</span><b>${esc(c.label || '')}</b></div></div>
      <div class="otp-lbl" style="margin-top:20px">Одноразовый пароль из SMS</div>
      <p class="muted" style="font-size:12px;text-align:center;margin:0 0 12px">Отправлен на ${esc(maskPhone(p.phone || S.me.phone))}</p>
      ${otpBoxes('otp3ds', p.dev)}${p.dev ? `<div class="resend" style="margin-top:8px">Демо: код подставлен автоматически</div>` : ''}
      <button class="btn btn-primary" style="margin-top:20px" onclick="confirm3ds()">Подтвердить</button>
      <button class="btn btn-ghost" style="margin-top:10px" onclick="payBack()">Отменить платёж</button>
      <p class="muted" style="font-size:11px;text-align:center;margin-top:14px">Никому не сообщайте этот код, даже сотрудникам банка</p></div></div>`;
}
let confirming = false;
async function confirm3ds() {
  if (confirming) return; const code = otpVal('otp3ds'); if (code.length < 4) return toast('Введите 4 цифры из SMS', true);
  confirming = true; const p = S.pay;
  go(() => { p.step = 'processing'; });
  try {
    const [r] = await Promise.all([API.post(`/transactions/${p.tx.id}/confirm`, { code }), sleep(1300)]);
    p.tx = r.tx; p.step = r.tx.status === 'success' ? 'success' : 'fail';
    const k = S.installments.findIndex((i) => i.id === r.installment.id); if (k >= 0) S.installments[k] = r.installment;
    loadPayData(); loadNotifs(true);
  } catch (e) { p.step = '3ds'; toast(e.message, true); }
  confirming = false; render(); $('screen').scrollTop = 0;
}
const processingView = () => `<div class="pay-result"><div class="spinner"></div><h2>Обрабатываем платёж</h2><p>Не закрывайте приложение — это займёт несколько секунд</p></div>`;

/* ---------- результат и чек ---------- */
const txTitle = (t) => (t.kind === 'autopay' ? 'Автосписание' : t.kind === 'early' ? 'Досрочное погашение' : t.payments.length > 1 ? `Платежи ${t.payments[0]}–${t.payments[t.payments.length - 1]} из ${t.months_total}` : `Платёж ${t.payments[0]} из ${t.months_total}`);
function receiptRows(t) {
  const d = new Date(t.created_at);
  return [['Статус', t.status === 'success' ? 'Успешно' : 'Отклонено'], ['Операция', t.number], ['Дата и время', `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`],
    ['Получатель', 'ОсОО «Береке Финанс»'], ['Договор', t.contract], ['Назначение', txTitle(t)], ['Товар', t.device], ['Карта', t.card ? t.card.label : '—'], ...(t.penalty ? [['В т.ч. неустойка', fmt(t.penalty)]] : []), ['Комиссия', '0 сом'],
    ...(t.reason ? [['Причина', t.reason]] : [])];
}
const receiptCard = (t) => `<div class="receipt"><div class="rc-amount num">${fmt(t.amount)}</div>${receiptRows(t).map(([k, v]) => `<div class="kv"><span class="k">${k}</span><span class="v ${k === 'Статус' ? (t.status === 'success' ? 'green' : 'red') : ''}">${esc(v)}</span></div>`).join('')}
  <div class="rc-stamp">${Brand.mark(18)}<span>Bereke Finance · ИНН 01512202610081</span></div></div>`;
function successView() {
  const t = S.pay.tx, i = instById(t.installment_id), closed = i && i.status === 'Погашена';
  return `<div class="pay-result ok"><div class="success-ic">${I('check', 40, 2.6)}</div><h2>${closed ? 'Рассрочка погашена!' : 'Платёж прошёл'}</h2>
    <p>${closed ? 'Договор закрыт — спасибо, что выбрали Bereke' : i ? `Следующий платёж ${fmt(i.next_amount)} — ${dLong(i.next_date)}` : ''}</p></div>
    <div class="sec">${receiptCard(t)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0"><button class="btn btn-ghost" onclick="saveReceipt(S.pay.tx)">${I('upload', 17, 1.9)}Сохранить</button><button class="btn btn-ghost" onclick="shareReceipt(S.pay.tx)">${I('send', 17, 1.9)}Поделиться</button></div>
    <button class="btn btn-primary" onclick="closePay()">Готово</button></div>`;
}
function failView() {
  const t = S.pay.tx;
  return `<div class="pay-result fail"><div class="fail-ic">${I('close', 38, 2.6)}</div><h2>Платёж отклонён</h2><p>${esc(t.reason || 'Банк не подтвердил операцию')}. Деньги не списаны.</p></div>
    <div class="sec">${receiptCard(t)}
    <button class="btn btn-primary" style="margin-top:12px" onclick="retryOtherCard()">Выбрать другую карту</button>
    <button class="btn btn-ghost" style="margin-top:10px" onclick="closePay()">Отмена</button></div>`;
}
function openReceipt(txId) {
  const t = (S.txs || []).find((x) => x.id === txId); if (!t) return;
  $('docTitle').textContent = 'Чек';
  $('docBody').innerHTML = receiptCard(t) + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px"><button class="btn btn-ghost" onclick="saveReceipt(S.txs.find((x)=>x.id===${txId}))">${I('upload', 17, 1.9)}Сохранить</button><button class="btn btn-ghost" onclick="shareReceipt(S.txs.find((x)=>x.id===${txId}))">${I('send', 17, 1.9)}Поделиться</button></div>`;
  document.querySelector('#docSheet h3').textContent = 'Чек об оплате'; openSheet('docSheet');
}
function receiptText(t) { return `Bereke — чек об оплате\n${fmt(t.amount)}\n` + receiptRows(t).map(([k, v]) => `${k}: ${v}`).join('\n'); }
async function shareReceipt(t) {
  const text = receiptText(t);
  if (navigator.share) { try { await navigator.share({ title: 'Чек Bereke', text }); return; } catch { return; } }
  try { await navigator.clipboard.writeText(text); toast('Чек скопирован — вставьте в мессенджер'); } catch { saveReceipt(t); }
}
function saveReceipt(t) {
  const rows = receiptRows(t), W = 720, H = 300 + rows.length * 54, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), F = '-apple-system, Segoe UI, Roboto, Arial, sans-serif';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#1EA672'; g.fillRect(0, 0, W, 110);
  g.fillStyle = '#fff'; g.font = `700 40px ${F}`; g.fillText('Bereke', 48, 70); g.font = `400 22px ${F}`; g.textAlign = 'right'; g.fillText('Чек об оплате', W - 48, 68);
  g.textAlign = 'center'; g.fillStyle = '#15171A'; g.font = `700 56px ${F}`; g.fillText(fmt(t.amount), W / 2, 196);
  rows.forEach(([k, v], n) => {
    const y = 270 + n * 54; g.textAlign = 'left'; g.fillStyle = '#7C838B'; g.font = `400 24px ${F}`; g.fillText(k, 48, y);
    g.textAlign = 'right'; g.fillStyle = k === 'Статус' ? (t.status === 'success' ? '#17895D' : '#E04848') : '#15171A'; g.font = `600 24px ${F}`; g.fillText(String(v).slice(0, 38), W - 48, y);
    g.strokeStyle = '#EEF0F2'; g.beginPath(); g.moveTo(48, y + 20); g.lineTo(W - 48, y + 20); g.stroke();
  });
  g.textAlign = 'center'; g.fillStyle = '#9AA1A8'; g.font = `400 18px ${F}`; g.fillText('ОсОО «Береке Финанс» · г. Бишкек · bereke.kg', W / 2, H - 28);
  const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = `bereke-chek-${t.number}.png`; document.body.appendChild(a); a.click(); a.remove();
  toast('Чек сохранён');
}

/* ---------- история и карты ---------- */
function historyBlock() {
  const txs = (S.txs || []).slice(0, S.histAll ? 100 : 5);
  if (!txs.length) return '';
  return `<div class="sec-h"><h3>История платежей</h3>${(S.txs || []).length > 5 ? `<button onclick="S.histAll=!S.histAll;render()">${S.histAll ? 'Свернуть' : 'Все'}</button>` : ''}</div>
    <div class="list">${txs.map((t) => { const d = new Date(t.created_at);
      return `<button class="li" onclick="openReceipt(${t.id})">${t.card ? cardIcon(t.card) : `<span class="card-mini add">${I('card', 16)}</span>`}<div class="grow"><div class="t">${txTitle(t)}</div>
        <div class="s">${esc(t.contract)} · ${t.card ? '•• ' + esc(t.card.last4) : ''} · ${d.toLocaleDateString('ru-RU')}</div></div>
        <div style="text-align:right"><div class="num" style="font-weight:700;${t.status === 'success' ? '' : 'color:var(--danger);text-decoration:line-through'}">${t.status === 'success' ? '−' : ''}${fmt(t.amount)}</div>
        <div class="s" style="font-size:11px;color:${t.status === 'success' ? 'var(--brand)' : 'var(--danger)'}">${t.status === 'success' ? 'Успешно' : 'Отклонён'}</div></div></button>`; }).join('')}</div>`;
}
async function openCards() { await loadPayData(); go(() => { S.cardsScr = true; S.tab = 'profile'; S.instId = null; }); }
function cardsView() {
  return `${navbar('Мои карты')}<div class="sec">
    ${S.cards.map((c) => `<div class="card-row">${cardArt(c, { size: 'md' })}<div class="card-acts">
      ${c.is_default ? `<span class="badge badge-green">${I('check', 11, 3)}Основная для автосписания</span>` : `<button class="link-btn" onclick="cardAct(${c.id},'default')">Сделать основной</button>`}
      <button class="link-btn" style="color:var(--danger)" onclick="cardAct(${c.id},'delete')">Удалить</button></div></div>`).join('') || `<div class="empty" style="padding-top:20px"><div class="circle">${I('card', 30, 1.5)}</div><h3>Нет привязанных карт</h3><p>Добавьте карту, чтобы платить в приложении и подключить автосписание</p></div>`}
    <button class="btn btn-primary" onclick="go(()=>{S.pay={step:'newcard',saveOnly:true,nc:null}})">${I('card', 18, 1.9)}Добавить карту</button>
    <div class="secure">${I('shield', 14, 2)}Храним только последние 4 цифры и токен банка</div></div>`;
}
function cardAct(id, what) {
  const c = S.cards.find((x) => x.id === id);
  if (what === 'delete' && !confirm(`Удалить карту ${c.label}?${c.is_default ? ' Основной станет другая карта.' : ''}`)) return;
  act(async () => {
    S.cards = what === 'delete' ? await API.req('DELETE', `/cards/${id}`) : await API.post(`/cards/${id}/default`);
    S.me = await API.get('/me'); toast(what === 'delete' ? 'Карта удалена' : `Основная карта: ${c.label}`);
  });
}
function retryOtherCard() {
  const t = S.pay.tx, used = t && t.card ? t.card.id : null;
  go(() => { S.pay.cardId = (S.cards.find((c) => c.id !== used) || {}).id || S.pay.cardId; S.pay.step = 'amount'; S.pay.tx = null; });
}

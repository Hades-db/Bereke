/* «Мои заказы»: все рассрочки и их этапы — выбор банка, подписание, получение товара в магазине, график. */
const ACTIVE = ['offers', 'approved', 'awaiting', 'review'];
const STAGES = ['Заявка', 'Банк выбран', 'Договор подписан', 'Товар получен'];
const stageOf = (a) => ({ offers: 1, review: 1, approved: 2, awaiting: 3, signed: 4 })[a.status] || 0;
function orderMeta(a) {
  const ok = (a.offers || []).filter((o) => o.status === 'approved');
  const left = a.handover_deadline ? Math.max(0, Date.parse(a.handover_deadline) - Date.now()) : 0, hl = `${Math.floor(left / 3600e3)} ч ${String(Math.floor(left % 3600e3 / 60e3)).padStart(2, '0')} мин`;
  return {
    offers: ['badge-solid', `Одобрили ${ok.length} из ${(a.offers || []).length}`, 'Выберите банк или МКК', 'Выбрать банк'],
    review: ['badge-amber', 'На рассмотрении', 'Ждём решения', 'Открыть'],
    approved: ['badge-solid', 'Подпишите договор', a.lender ? a.lender.name : 'Банк выбран', 'Подписать'],
    awaiting: ['badge-amber', 'Ждёт получения', `Заберите в магазине · осталось ${hl}`, 'Забрать товар'],
    signed: ['badge-green', 'Товар получен', a.handed_at ? `Выдан ${new Date(a.handed_at).toLocaleDateString('ru-RU')}` : 'Рассрочка активна', 'График платежей'],
    rejected: ['badge-red', 'Отказ', a.score_note || 'Организации не одобрили заявку', ''],
    canceled: ['badge-gray', 'Отменён', 'Рассрочка не начиналась, платить не нужно', ''],
  }[a.status] || ['badge-gray', a.status_ru || a.status, '', ''];
}
function openOrders(f) { if (S.scan) stopCamera(); go(() => { S.ordersScr = true; S.ordF = f || S.ordF || 'active'; S.flow = false; S.active = null; S.instId = null; S.scan = null; }); }
function ordersView() {
  const all = S.apps || [], f = S.ordF;
  const cnt = { active: all.filter((a) => ACTIVE.includes(a.status)).length, signed: all.filter((a) => a.status === 'signed').length, all: all.length };
  const list = all.filter((a) => f === 'all' || (f === 'active' ? ACTIVE.includes(a.status) : a.status === 'signed'));
  const wait = all.filter((a) => a.status === 'awaiting').length;
  return `${navbar('Мои заказы', { backBtn: false, right: bellBtn() })}<div class="sec">
    ${wait ? `<button class="card await-strip" onclick="openScanner()">${I('qr', 22, 2)}<div class="grow"><b>${wait} ${plural(wait, 'заказ ждёт', 'заказа ждут', 'заказов ждут')} получения</b><div class="s">В магазине отсканируйте QR продавца — рассрочка начнётся после выдачи</div></div><span>${I('right', 18, 2)}</span></button>` : ''}
    <div class="chips" style="margin-bottom:12px">${[['active', 'В работе'], ['signed', 'Получены'], ['all', 'Все']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" onclick="S.ordF='${k}';render()">${l} <span class="cnt">${cnt[k]}</span></button>`).join('')}</div>
    ${list.map(orderCard).join('') || `<div class="empty" style="padding-top:30px"><div class="circle">${I('bag', 30, 1.5)}</div><h3>${f === 'active' ? 'Нет заказов в работе' : 'Пока пусто'}</h3><p>Выберите товар в каталоге и оформите рассрочку</p><button class="btn btn-primary" style="max-width:220px" onclick="goTab('catalog')">В каталог</button></div>`}
  </div>`;
}
function orderCard(a) {
  const p = S.products.find((x) => x.id === a.product_id), m = orderMeta(a), st = stageOf(a), dead = ['rejected', 'canceled'].includes(a.status);
  return `<div class="card order-card ${dead ? 'dead' : ''}" onclick="openOrder(${a.id})">
    <div class="oc-top"><div class="th">${p ? Art.render({ ...tinted(p, a.color), _v: a.storage }, 44, 'back', 42) : I('bag', 22)}</div>
      <div class="grow"><div class="n">${esc(p ? title(p) : a.device)} ${esc(a.storage)}</div><div class="s">${esc(a.number)} · ${new Date(a.created_at).toLocaleDateString('ru-RU')}${a.seller ? ' · ' + esc(a.seller.name) : ''}</div></div>
      <span class="badge ${m[0]}">${m[1]}</span></div>
    ${dead ? '' : `<div class="stages">${STAGES.map((t, i) => `<div class="${i < st ? 'done' : i === st ? 'cur' : ''}"><i></i><span>${t}</span></div>`).join('')}</div>`}
    <div class="oc-bot"><div class="s">${esc(m[2])}</div>${a.status !== 'rejected' && a.status !== 'canceled' && a.monthly ? `<b class="num">${fmt(a.monthly)}/мес</b>` : ''}</div>
    ${m[3] ? `<button class="btn ${['awaiting', 'approved', 'offers'].includes(a.status) ? 'btn-primary' : 'btn-ghost'}" onclick="event.stopPropagation();openOrder(${a.id})">${a.status === 'awaiting' ? I('qr', 18, 2) : ''}${m[3]}</button>` : ''}</div>`;
}
function openOrder(id) {
  const a = (S.apps || []).find((x) => x.id === id); if (!a) return;
  if (a.status === 'signed') { const inst = S.installments.find((i) => i.number === a.number); if (inst) return go(() => { S.ordersScr = false; S.instId = inst.id; S.tab = 'payments'; }); }
  go(() => { S.application = a; S.draft = null; S.signFor = null; S.flow = true; S.fromOrders = true; S.ordersScr = false; });
}

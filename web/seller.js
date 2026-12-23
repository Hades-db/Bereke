/* Кабинет магазина. Страницы переключаются через #hash, окна рисуются отдельно в #modal,
   поэтому обновление списка заказов не сбивает открытую форму. Вознаграждение Bereke отдельной строкой не показывается. */
API.token = localStorage.getItem('bereke_seller_token') || '';
const setTok = (t) => { API.token = t; t ? localStorage.setItem('bereke_seller_token', t) : localStorage.removeItem('bereke_seller_token'); };
const S = { me: null, products: [], sales: [], cats: [], orders: null, all: null, pay: null, staff: null, period: localStorage.getItem('bereke_seller_period') || '30', err: '', otp: false, dev: '',
  phone: '+996 555 100 101', page: '', cat: '', q: '', tab: 'wait', hq: '', hs: '', lim: 30, m: null, join: null, review: null };
const $ = (id) => document.getElementById(id), phone = () => innerWidth <= 900;
const PERIODS = [['7', '7 дней'], ['30', '30 дней'], ['90', '90 дней'], ['365', '12 месяцев']];
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], MONF = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const sum = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '), som = (n) => sum(n) + ' сом';
const short = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' млн' : n >= 1e3 ? Math.round(n / 1e3) + ' тыс' : String(Math.round(n)));
const pct = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',') + '%';
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const n1 = n % 10; return n > 10 && n < 20 ? c : n1 > 1 && n1 < 5 ? b : n1 === 1 ? a : c; };
const dt = (iso) => (iso ? new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const day = (iso) => { const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso); return `${d.getDate()} ${['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][d.getMonth()]}`; };
const STATUS = { pending: 'Магазин на проверке. Товары появятся у покупателей после одобрения заявки.', blocked: 'Магазин приостановлен: товары не видны покупателям, выдавать заказы нельзя. Свяжитесь с менеджером: +996 312 000 000.' };
const ROLE = { owner: 'Владелец', manager: 'Менеджер', cashier: 'Кассир' };
const ROLE_NOTE = { manager: 'Заказы, возвраты, товары и статистика. Не видит выплаты и сотрудников.', cashier: 'Только выдача заказов. Не видит товары, продажи и деньги.' };
/* исправные изделия из драгметаллов и технику с гарантией по закону не возвращают (как NO_RETURN на сервере) */
const NO_RETURN = ['jewelry', 'gold', 'phones', 'laptops', 'tablets', 'tv', 'audio', 'watches', 'appliances', 'gaming'];
const REASONS = { defect: 'Брак или неисправность', unsuitable: 'Не подошёл', other: 'Другая причина' };
const PAGES = [['home', 'Главная', 'chart', 'stats'], ['orders', 'Заказы', 'bag', 'orders'], ['catalog', 'Каталог', 'grid', 'catalog'], ['payouts', 'Выплаты', 'wallet', 'payouts'], ['staff', 'Сотрудники', 'user', 'staff'], ['shop', 'Магазин', 'store', 'shop']];
const can = (p) => S.me && S.me.perms.includes(p);
const pages = () => PAGES.filter((p) => can(p[3]));

/* ---------- загрузка ---------- */
async function load() {
  if (!API.token) return view();
  try {
    S.me = await API.get('/seller/me');
    const g = (p, url, d) => (can(p) ? API.get(url) : d);
    [S.cats, S.orders, S.products, S.sales, S.pay, S.staff] = await Promise.all([API.get('/categories'), g('orders', '/seller/orders', null), g('catalog', '/seller/products', []), g('stats', '/seller/sales', []), g('payouts', '/seller/payouts', null), g('staff', '/seller/staff', null)]);
    S.all = await API.get('/seller/orders/all');
    S.sales.forEach((x) => (x.at = new Date(x.signed_at))); S.err = '';
  } catch (e) { if (/авториз|продавц|заблок|сесси/i.test(e.message)) { setTok(''); S.me = null; } S.err = e.message; }
  view();
}
let busy = false;
/* один запрос за раз: двойное нажатие не создаст два товара или два возврата */
async function act(fn, msg) { if (busy) return false; busy = true; try { await fn(); await load(); if (msg) toast(msg); return true; } catch (e) { toast(e.message, true); return false; } finally { busy = false; } }
function toast(msg, bad) { let t = $('otoast'); if (!t) { t = document.createElement('div'); t.id = 'otoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.className = 'otoast' + (bad ? ' bad' : ''); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3500); }
/* новые заказы и ответы покупателей приходят сами */
async function poll() {
  if (!API.token || !S.me || !S.orders || document.hidden || busy) return;
  try {
    const o = await API.get('/seller/orders'); if (JSON.stringify(o) === JSON.stringify(S.orders)) return;
    const had = new Set(S.orders.awaiting.map((x) => x.id)), fresh = o.awaiting.filter((x) => !had.has(x.id));
    const answered = o.handed.some((x) => { const y = S.orders.handed.find((z) => z.id === x.id); return y && y.return && y.return.status === 'pending' && (!x.return || x.return.status !== 'pending'); });
    if (fresh.length) toast(`Новый заказ: ${fresh[0].device}, ${fresh[0].buyer}`); else if (answered) toast('Покупатель ответил на возврат');
    if ($('root').contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { S.orders = o; return; }
    if (!busy) await load();
  } catch { /* нет сети: повторим позже */ }
}
setInterval(poll, 15000);

/* ---------- каркас и переходы ---------- */
function go(p) { closeM(true); if (location.hash === '#' + p) { S.page = p; view(); } else location.hash = p; scrollTo(0, 0); }
addEventListener('hashchange', () => { closeM(true); S.page = location.hash.slice(1); S.lim = 30; view(); scrollTo(0, 0); });
function curPage() {
  const p = S.page || location.hash.slice(1), ok = pages().map((x) => x[0]);
  return ok.includes(p) || p === 'more' ? p : ok[0];
}
function view() {
  const root = $('root');
  if (!API.token) { document.body.classList.remove('has-bar'); return void (root.innerHTML = loginView()); }
  if (!S.me) return void (root.innerHTML = `<div class="o-loading">${S.err ? `<div class="err">${esc(S.err)}</div><button class="btn btn-outline btn-sm" onclick="load()">Повторить</button>` : 'Загружаем…'}</div>`);
  if (S.review) { document.body.classList.remove('has-bar'); return void (root.innerHTML = reviewView()); }
  document.body.classList.add('has-bar');
  const page = curPage(), n = S.orders ? S.orders.awaiting.length : 0;
  const cnt = { orders: n ? `<span class="badge badge-amber o-cnt">${n}</span>` : '', catalog: `<span class="badge badge-gray o-cnt">${S.products.length}</span>` };
  root.innerHTML = `<div class="admin-shell">
  <aside class="side"><div class="logo">${Brand.mark(28, '#3DDC97')}Bereke <span class="o-role">Бизнес</span></div>
    ${pages().map(([id, l, ic]) => `<a href="#${id}" class="${page === id ? 'on' : ''}">${I(ic, 18)}${l}${cnt[id] || ''}</a>`).join('')}
    <div class="o-sep"></div>
    <a href="#" onclick="Theme.toggle();return false">${I(Theme.isDark() ? 'sun' : 'moon', 18)}${Theme.isDark() ? 'Светлая тема' : 'Тёмная тема'}</a>
    <div class="who">${esc(S.me.contact)}<br><span style="color:#8FA197">${ROLE[S.me.role]} · ${esc(S.me.name)}</span><br><a href="#" style="padding:6px 0 0;color:#8FA197" onclick="logout();return false">Выйти</a></div></aside>
  <main class="admin-wrap o-wrap">${STATUS[S.me.status] ? `<div class="s-banner ${S.me.status}">${I('info', 18)}<span>${STATUS[S.me.status]}</span></div>` : ''}
    ${{ home: homeView, orders: ordersView, catalog: catalogView, payouts: payoutsView, staff: staffView, shop: shopView, more: moreView }[page]()}</main></div>
  ${tabbar(page, n)}`;
  bindChart(); $('tip').hidden = true;
}
function tabbar(page, n) {
  const t = (id, l, ic, c) => `<button class="${page === id ? 'on' : ''}" onclick="go('${id}')">${I(ic, 22, 1.8)}${c ? `<i>${c}</i>` : ''}<span>${l}</span></button>`;
  const more = ['payouts', 'staff', 'shop', 'more'].includes(page) ? page : 'more', left = can('stats') ? t('home', 'Главная', 'chart') : '';
  return `<nav class="s-bar ${can('stats') ? '' : 'few'}">${left}${t('orders', 'Заказы', 'bag', n)}<button class="s-give" onclick="openGive()"><b>${I('qr', 24, 2)}</b><span>Выдать</span></button>${can('catalog') ? t('catalog', 'Каталог', 'grid') : ''}${t(more, 'Ещё', 'settings').replace(`go('${more}')`, "go('more')")}</nav>`;
}
const head = (title, sub, tools = '') => `<div class="admin-top o-top"><div><h1>${title}</h1>${sub ? `<div class="o-sub">${sub}</div>` : ''}</div>${tools ? `<div class="o-tools">${tools}</div>` : ''}</div>`;
function keep(id) { const el = $(id), pos = el.selectionStart; view(); const n = $(id); n.focus(); n.setSelectionRange(pos, pos); }

/* ---------- окна ---------- */
const MODALS = { ho: () => hoView(), give: () => giveView(), order: () => orderView(), ret: () => retView(), product: () => productView(), import: () => importView(), staff: () => staffForm(), shop: () => shopForm(), req: () => reqForm(), payout: () => payoutView() };
const DRAWER = ['order', 'product', 'import', 'payout'];
function openM(type, data = {}) { S.m = { type, ...data }; modal(true); }
function modal(first) {
  const m = S.m; if (!m) return void ($('modal').innerHTML = '');
  const box = $('mbox'), top = box && !first ? box.scrollTop : 0, a = !first && document.activeElement && document.activeElement.id, wide = DRAWER.includes(m.type);
  $('modal').innerHTML = `<div class="dr-bg ${first ? 'in' : ''}" onclick="bgClose()"></div><div class="${wide ? 'drawer' : 's-modal'} ${first ? 'in' : ''}" id="mbox" role="dialog" aria-modal="true"><button class="dr-x" onclick="closeM()" aria-label="Закрыть">${I('x', 20, 2)}</button>${MODALS[m.type]()}</div>`;
  $('mbox').scrollTop = top; if (a && $(a)) $(a).focus();
  document.body.style.overflow = 'hidden';
}
/* случайное нажатие мимо окна не должно терять заполненную форму */
function bgClose() { if (['order', 'payout', 'give'].includes(S.m.type)) closeM(); }
function closeM(silent) {
  if (!S.m) return;
  if (!silent && S.m.type === 'product' && S.m.dirty && !confirm('Закрыть без сохранения?')) return;
  clearInterval(hoTimer); hoTimer = null; const done = S.m.step === 'done'; S.m = null; document.body.style.overflow = ''; modal(); if (done) load();
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.m) closeM(); });

/* ---------- главная ---------- */
function range(days) { const now = new Date(), from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1), pf = new Date(from); pf.setDate(pf.getDate() - days); return { from, to: new Date(now.getTime() + 1), prev: { from: pf, to: from } }; }
const inR = (d, r) => d >= r.from && d < r.to;
function stats(r) { const xs = S.sales.filter((x) => inR(x.at, r)), gmv = xs.reduce((a, x) => a + x.price, 0); return { n: xs.length, gmv, avg: xs.length ? gmv / xs.length : 0, xs }; }
function delta(cur, prev) {
  if (!prev) return cur ? '<span class="o-delta">новое</span>' : '';
  const d = (cur - prev) / prev * 100; if (Math.abs(d) < 0.5) return '<span class="o-delta">≈ как раньше</span>';
  return `<span class="o-delta ${d > 0 ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${d > 400 ? 'в ' + (Math.round(cur / prev * 10) / 10).toString().replace('.', ',') + ' раза' : pct(Math.abs(d))}</span>`;
}
const kpi = (k, v, sub, d) => `<div class="stat-card"><div class="k">${k}</div><div class="stat-val num">${v}</div><div class="d">${d || ''}${sub ? `<span>${sub}</span>` : ''}</div></div>`;
const catName = (id) => (S.cats.find((c) => c.id === id) || {}).name || id;
function attention() {
  const n = S.orders.awaiting.length, ret = (S.all || []).filter((x) => x.return && x.return.status === 'pending').length, out = S.products.filter((p) => p.active && (p.stocks || []).some((x) => x === 0)).length;
  const row = (ic, t, s, p) => `<button class="s-att" onclick="${p}">${I(ic, 20, 1.9)}<span><b>${t}</b><small>${s}</small></span>${I('right', 16, 2)}</button>`;
  const xs = [n && row('bag', `${n} ${plural(n, 'заказ ждёт', 'заказа ждут', 'заказов ждут')} выдачи`, 'Покупатель придёт в магазин', "S.tab='wait';go('orders')"),
    ret && row('refresh', `${ret} ${plural(ret, 'возврат ждёт', 'возврата ждут', 'возвратов ждут')} покупателя`, 'Нужен код из SMS', "S.tab='all';S.hs='ret';go('orders')"),
    out && row('info', 'Закончились варианты товаров', `${out} ${plural(out, 'товар', 'товара', 'товаров')}: обновите остаток`, "S.cat='';S.q='';S.zero=true;go('catalog')")].filter(Boolean);
  return xs.length ? `<div class="s-atts">${xs.join('')}</div>` : '';
}
function homeView() {
  const days = +S.period, r = range(days), cur = stats(r), prev = stats(r.prev), lbl = 'за ' + PERIODS.find((x) => x[0] === S.period)[1], shown = S.products.filter((p) => p.active).length;
  const top = S.products.map((p) => { const xs = cur.xs.filter((x) => x.product_id === p.id); return { p, n: xs.length, gmv: xs.reduce((a, x) => a + x.price, 0) }; }).filter((x) => x.n).sort((a, b) => b.gmv - a.gmv).slice(0, 5);
  return `${head(esc(S.me.name), esc(S.me.address), `<div class="seg" role="group" aria-label="Период">${PERIODS.map(([v, l]) => `<button class="${S.period === v ? 'on' : ''}" onclick="S.period='${v}';localStorage.setItem('bereke_seller_period','${v}');view()">${l}</button>`).join('')}</div>`)}
    ${attention()}
    <div class="stat-grid">${kpi('Продажи', `${sum(cur.n)} шт.`, lbl, delta(cur.n, prev.n))}${kpi('Оборот', som(cur.gmv), 'по цене товаров', delta(cur.gmv, prev.gmv))}${kpi('Средний чек', som(cur.avg), lbl, delta(cur.avg, prev.avg))}
      ${S.pay ? `<button class="stat-card s-kbtn" onclick="go('payouts')"><div class="k">Ближайшая выплата</div><div class="stat-val num">${som(Math.max(0, S.pay.expected))}</div><div class="d">${day(S.pay.next_date)}</div></button>` : kpi('На витрине', `${shown} из ${S.products.length}`, 'товаров')}</div>
    <div class="card"><div class="card-head"><h3>Оборот по месяцам</h3></div>${chart()}</div>
    <div class="o-grid2">
      <div class="card"><div class="card-head"><h3>Самые продаваемые</h3><span class="muted o-small">${lbl}</span></div>
        ${top.map((x) => `<div class="feed"><div class="p-th sm">${Art.render(x.p, 32, 'back', 36)}</div><div class="feed-b"><b>${esc(x.p.brand)} ${esc(x.p.name)}</b><div class="sub">${x.n} ${plural(x.n, 'продажа', 'продажи', 'продаж')}</div></div><div class="feed-v num">${som(x.gmv)}</div></div>`).join('') || '<div class="o-empty">Продаж за период нет</div>'}</div>
      <div class="card"><div class="card-head"><h3>Последние продажи</h3></div>
        ${S.sales.slice(0, 5).map((x) => `<div class="feed"><div class="feed-ic">${I('bag', 16, 2)}</div><div class="feed-b"><b>${esc(x.device)}${x.color ? ', ' + esc(x.color) : ''}</b><div class="sub">${esc(x.buyer)} · ${dt(x.signed_at)}</div></div><div class="feed-v num">${som(x.price)}</div></div>`).join('') || '<div class="o-empty">Продаж пока нет</div>'}</div></div>`;
}

/* ---------- заказы ---------- */
const leftTxt = (iso) => { const ms = Math.max(0, Date.parse(iso) - Date.now()); return `${Math.floor(ms / 3600e3)} ч ${String(Math.floor(ms % 3600e3 / 60e3)).padStart(2, '0')} мин`; };
const serialL = (x) => (x.category === 'phones' ? 'IMEI ' : '№ ') + x.imei;
function badge(x) {
  if (x.return && x.return.status === 'pending') return `<span class="badge badge-amber">${x.return.kind === 'return' ? 'Возврат' : 'Обмен'}: ждём покупателя</span>`;
  return { awaiting: '<span class="badge badge-amber">Ждёт выдачи</span>', signed: `<span class="badge badge-green">${x.return ? 'Обменян' : 'Выдан'}</span>`, returned: '<span class="badge badge-red">Возврат</span>', canceled: '<span class="badge badge-gray">Отменён</span>' }[x.status] || '';
}
const HF = [['', 'Все'], ['signed', 'Выданы'], ['ret', 'Возвраты и обмены'], ['canceled', 'Отменены']];
const hist = () => { const q = S.hq.trim().toLowerCase(); return (S.all || []).filter((x) => (!S.hs || (S.hs === 'ret' ? x.return || x.status === 'returned' : x.status === S.hs)) && (!q || [x.number, x.buyer, x.device, x.imei].join(' ').toLowerCase().includes(q))); };
function ordersView() {
  const w = S.orders.awaiting, xs = hist(), wait = S.tab === 'wait';
  return `${head('Заказы', '', `<div class="seg"><button class="${wait ? 'on' : ''}" onclick="S.tab='wait';view()">К выдаче${w.length ? ` · ${w.length}` : ''}</button><button class="${wait ? '' : 'on'}" onclick="S.tab='all';view()">История</button></div>`)}
  ${wait ? `<div id="orders">${w.map((x) => `<div class="card s-ord"><div class="so-m"><b>${esc(x.device)}, ${esc(x.color)}</b><div class="sub">${esc(x.buyer)} · договор ${esc(x.number)}</div></div>
      <div class="so-i"><span>Цена</span><b class="num">${som(x.price)}</b></div><div class="so-i"><span>Взнос в кассу</span><b class="num">${x.down ? som(x.down) : 'нет'}</b></div><div class="so-i"><span>Осталось</span><b class="num">${leftTxt(x.deadline)}</b></div>
      <button class="btn btn-primary" onclick="startHo(${x.id})">${I('qr', 18, 2)}Выдать</button></div>`).join('') || `<div class="card s-empty">${I('bag', 34, 1.5)}<b>Заказов к выдаче нет</b><p>Когда покупатель подпишет договор на ваш товар, заказ появится здесь.</p></div>`}
      <p class="o-note">Товар выдаётся по QR: покупатель сканирует код и подписывает акт. Через 72 часа невыданный заказ отменяется, товар возвращается в остаток.</p></div>`
    : `<div class="card"><div class="s-filters"><div class="o-search">${I('search', 16)}<input id="hq" placeholder="Договор, покупатель, товар, IMEI" value="${esc(S.hq)}" oninput="S.hq=this.value;S.lim=30;keep('hq')"></div>
        <div class="chips">${HF.map(([v, l]) => `<button class="${S.hs === v ? 'on' : ''}" onclick="S.hs='${v}';S.lim=30;view()">${l}</button>`).join('')}</div>
        <button class="btn btn-outline btn-sm" onclick="exportOrders()" ${xs.length ? '' : 'disabled'}>${I('download', 16, 2)}Excel</button></div>
      ${xs.slice(0, S.lim).map((x) => `<button class="s-row" onclick="openOrder(${x.id})"><span class="sr-m"><b>${esc(x.device)}, ${esc(x.color)}</b><small>${esc(x.buyer)} · ${esc(x.number)}</small></span><span class="sr-d num">${dt(x.handed_at || x.created_at)}</span><span class="sr-s">${badge(x)}</span><span class="sr-v num">${som(x.price)}</span></button>`).join('') || `<div class="o-empty">${S.all && S.all.length ? 'Ничего не нашли' : 'История пока пустая'}</div>`}
      ${xs.length > S.lim ? `<button class="btn btn-outline btn-sm o-more" onclick="S.lim+=50;view()">Показать ещё (${xs.length - S.lim})</button>` : ''}</div>`}`;
}
function exportOrders() {
  const st = { awaiting: 'Ждёт выдачи', signed: 'Выдан', returned: 'Возврат', canceled: 'Отменён' };
  Xlsx.save([['Договор', 'Статус', 'Дата заказа', 'Дата выдачи', 'Покупатель', 'Товар', 'Цвет', 'IMEI или номер', 'Цена, сом', 'Первый взнос, сом', 'Срок, мес', 'Кредитор', 'Выдал', 'Возврат или обмен'],
    ...hist().map((x) => [x.number, st[x.status], dt(x.created_at), x.handed_at ? dt(x.handed_at) : '', x.buyer, x.device, x.color, x.imei, x.price, x.down, x.months, x.lender, x.handed_by, x.return ? `${x.return.kind === 'return' ? 'Возврат' : 'Обмен'}: ${REASONS[x.return.reason]}${x.return.status === 'pending' ? ' (ждём покупателя)' : ''}` : ''])], `Bereke заказы ${new Date().toISOString().slice(0, 10)}.xlsx`, 'Заказы');
}
const openOrder = (id) => openM('order', { id });
const kv = (rows) => `<div class="o-kv">${rows.filter(([, v]) => v).map(([k, v]) => `<div><span class="muted">${k}</span><b>${v}</b></div>`).join('')}</div>`;
function orderView() {
  const x = S.all.find((o) => o.id === S.m.id), r = x.return, age = x.handed_at ? (Date.now() - Date.parse(x.handed_at)) / 864e5 : 0;
  return `<div class="dr-h"><div><h2>${esc(x.device)}</h2><div class="sub">${esc(x.color)} · договор ${esc(x.number)}</div></div></div>${badge(x)}
    <div class="dr-sec">Заказ</div>${kv([['Покупатель', esc(x.buyer)], ['Цена', som(x.price)], ['Первый взнос', x.down ? som(x.down) : 'нет'], ['Рассрочка', `${x.months} мес${x.lender ? ', ' + esc(x.lender) : ''}`], ['Подписан', dt(x.created_at)]])}
    ${x.handed_at ? `<div class="dr-sec">Выдача</div>${kv([['Выдан', dt(x.handed_at)], ['Кто выдал', esc(x.handed_by)], [x.category === 'phones' ? 'IMEI' : 'Номер', esc(x.imei)]])}` : ''}
    ${r ? `<div class="dr-sec">${r.kind === 'return' ? 'Возврат' : 'Обмен'}</div>${kv([['Причина', REASONS[r.reason]], ['Комментарий', esc(r.note)], ['Оформил', esc(r.staff)], ['Состояние', r.status === 'pending' ? 'Ждём код покупателя' : 'Подтверждён ' + dt(r.at)], ['Вернуть взнос из кассы', r.down ? som(r.down) : ''], ['Платежи вернёт кредитор', r.paid ? som(r.paid) : '']])}` : ''}
    <div class="dr-act">${x.status === 'awaiting' ? `<button class="btn btn-primary" onclick="startHo(${x.id})">${I('qr', 18, 2)}Выдать</button>` : ''}
    ${r && r.status === 'pending' && can('returns') ? `<button class="btn btn-outline" onclick="cancelRet(${r.id})">Отменить оформление</button>` : ''}
    ${x.status === 'signed' && !(r && r.status === 'pending') && can('returns') ? (age <= 365 ? `<button class="btn btn-outline" onclick="openRet(${x.id})">${I('refresh', 18, 2)}Оформить возврат или обмен</button>` : '<p class="o-note">Срок возврата по этому заказу прошёл.</p>') : ''}</div>`;
}

/* ---------- возврат и обмен ---------- */
const openRet = (id) => openM('ret', { id, kind: 'return', reason: 'defect', note: '', serial: '' });
function retView() {
  const m = S.m, x = S.all.find((o) => o.id === m.id), late = Date.now() - Date.parse(x.handed_at) > 14 * 864e5, ex = m.kind === 'exchange', noRet = NO_RETURN.includes(x.category);
  return `<h2>Возврат или обмен</h2><div class="sub">${esc(x.device)}, ${esc(x.color)} · ${esc(x.buyer)}</div>
    <div class="seg j-seg" style="margin:14px 0">${[['return', 'Возврат'], ['exchange', 'Обмен на такой же']].map(([k, l]) => `<button class="${m.kind === k ? 'on' : ''}" onclick="S.m.kind='${k}';modal()">${l}</button>`).join('')}</div>
    ${field('Причина', `<select class="input" onchange="S.m.reason=this.value;modal()">${Object.entries(REASONS).filter(([k]) => k !== 'unsuitable' || !noRet).map(([k, l]) => `<option value="${k}" ${m.reason === k ? 'selected' : ''} ${k === 'unsuitable' && late ? 'disabled' : ''}>${l}${k === 'unsuitable' && late ? ' (прошло больше 14 дней)' : ''}</option>`).join('')}</select>`)}
    ${noRet ? '<p class="o-note" style="margin:-4px 0 12px">Исправный товар этой категории по закону не возвращают. Если вы сами согласны его принять, выберите «Другая причина».</p>' : ''}
    ${field(m.reason === 'other' ? 'Опишите причину' : 'Комментарий, по желанию', `<input class="input" id="rnote" maxlength="300" value="${esc(m.note)}" oninput="S.m.note=this.value">`)}
    ${ex ? field(x.category === 'phones' ? 'IMEI нового телефона' : 'Номер нового товара', `<input class="input num" id="rserial" value="${esc(m.serial)}" oninput="S.m.serial=this.value" ${x.category === 'phones' ? 'inputmode="numeric" maxlength="20" placeholder="15 цифр"' : ''}>`) : ''}
    <div class="s-info">${ex ? 'График платежей не изменится. В договор запишется номер нового товара.' : `Рассрочка закроется.${x.down ? ` Верните покупателю первый взнос <b>${som(x.down)}</b> из кассы.` : ''} Внесённые платежи вернёт кредитор.`} Покупатель подтверждает кодом из SMS в своём приложении.</div>
    <button class="btn btn-primary" style="width:100%;height:46px" onclick="sendRet()">Отправить покупателю</button>`;
}
async function sendRet() { const m = S.m; if (await act(() => API.post(`/seller/orders/${m.id}/return`, { kind: m.kind, reason: m.reason, note: m.note, new_serial: m.kind === 'exchange' ? m.serial : '' }), 'Отправлено. Ждём подтверждения покупателя')) openOrder(m.id); }
async function cancelRet(id) { if (await act(() => API.post(`/seller/returns/${id}/cancel`), 'Оформление отменено')) modal(); }

/* ---------- выдача: IMEI → одноразовый QR → покупатель подписывает акт ---------- */
const qrSvg = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); };
let hoTimer = null;
function openGive() { const w = S.orders.awaiting; if (w.length === 1) return startHo(w[0].id); openM('give'); }
function giveView() {
  const w = S.orders.awaiting;
  return `<h2>Какой заказ выдаём?</h2>${w.length ? w.map((x) => `<button class="s-row" onclick="startHo(${x.id})"><span class="sr-m"><b>${esc(x.buyer)}</b><small>${esc(x.device)}, ${esc(x.color)}</small></span>${I('right', 16, 2)}</button>`).join('') : '<div class="o-empty">Сейчас нет заказов к выдаче. Заказ появится, когда покупатель подпишет договор.</div>'}`;
}
function startHo(id) { if (S.me.status === 'blocked') return toast(STATUS.blocked, true); openM('ho', { order: S.orders.awaiting.find((o) => o.id === id), step: 'imei', imei: '', photo: null }); setTimeout(() => $('hoImei') && $('hoImei').focus(), 50); }
function hoView() {
  const h = S.m, x = h.order, phone = x.category === 'phones';
  let body = '';
  if (h.step === 'imei') body = `<h2>Выдача заказа ${esc(x.number)}</h2><div class="sub">${esc(x.buyer)} · ${esc(x.device)}, ${esc(x.color)}</div>
    <div class="ho-check"><div>${I('check', 14, 2.4)}Проверьте товар вместе с покупателем: внешний вид, комплектность, включение</div>${x.down ? `<div>${I('check', 14, 2.4)}Получите первый взнос <b>${som(x.down)}</b></div>` : ''}<div>${I('check', 14, 2.4)}Сверьте ФИО покупателя с ID-картой</div></div>
    <div class="field"><label>${phone ? 'IMEI телефона (*#06# или на коробке)' : 'Серийный номер или артикул'}</label><input class="input num" id="hoImei" value="${esc(h.imei)}" placeholder="${phone ? '15 цифр' : 'Например, SN4F8K21'}" ${phone ? 'inputmode="numeric" maxlength="20"' : ''} oninput="S.m.imei=this.value"></div>
    <label class="field ho-photo"><span>${I('camera', 18, 1.8)}${h.photo ? 'Фото товара прикреплено' : 'Фото выданного товара (по желанию)'}</span><input type="file" accept="image/*" capture="environment" class="hidden" onchange="S.m.photo=this.files[0];modal()"></label>
    <button class="btn btn-primary" style="width:100%;height:46px" onclick="hoQr()">${I('qr', 18, 2)}Показать QR покупателю</button>`;
  else if (h.step === 'qr') { const exp = h.left <= 0;
    body = `<h2>Покажите QR покупателю</h2><div class="sub">${esc(x.buyer)} сканирует его кнопкой в центре меню приложения Bereke</div>
    <div class="ho-qr ${exp ? 'expired' : ''}">${qrSvg(h.qr.payload)}${exp ? '<div class="ho-exp">QR устарел</div>' : ''}</div>
    <div class="ho-code">Код для ручного ввода: <b class="num">${h.qr.code.slice(0, 3)} ${h.qr.code.slice(3)}</b></div>
    <div class="ho-st ${h.status}">${exp ? 'Время вышло — покажите новый QR' : h.status === 'scanned' ? `${I('check', 14, 2.4)}Покупатель проверяет товар и подписывает акт <span class="num">${Math.floor(h.left / 60)}:${String(h.left % 60).padStart(2, '0')}</span>` : `Ждём сканирования · <span class="num">${Math.floor(h.left / 60)}:${String(h.left % 60).padStart(2, '0')}</span>`}</div>
    ${exp ? `<button class="btn btn-primary" style="width:100%;height:46px" onclick="hoQr()">Показать новый QR</button>` : ''}
    <div class="o-note">${x.category === 'phones' ? 'IMEI' : 'Серийный номер'} ${esc(h.qr.imei)} будет указан в акте. QR одноразовый и действует 3 минуты. После сканирования у покупателя 15 минут, чтобы проверить товар и подписать акт.</div>`; }
  else body = `<div class="ho-done">${I('check', 40, 2.4)}</div><h2 style="text-align:center">Товар выдан</h2><div class="sub" style="text-align:center">${esc(x.buyer)} подписал(а) акт приёма-передачи по договору ${esc(x.number)}. Рассрочка активна, оплату за товар перечислит ${esc(x.lender || 'кредитор')}.</div>
    <button class="btn btn-primary" style="width:100%;height:46px;margin-top:16px" onclick="closeM()">Готово</button>`;
  return body;
}
async function hoQr() {
  const h = S.m;
  try {
    const qr = await API.post(`/seller/orders/${h.order.id}/handover`, { imei: h.imei });
    if (h.photo) { const fd = new FormData(); fd.append('file', h.photo); await API.req('POST', `/seller/handovers/${qr.id}/photo`, fd, true).catch(() => {}); }
    qr.imei = h.imei.replace(/[\s-]/g, '').toUpperCase();
    Object.assign(h, { step: 'qr', qr, status: 'pending', until: Date.now() + qr.ttl * 1000, left: qr.ttl }); modal();
    clearInterval(hoTimer); let n = 0;
    hoTimer = setInterval(async () => {
      if (!S.m || S.m.type !== 'ho' || S.m.step !== 'qr') return clearInterval(hoTimer);
      S.m.left = Math.max(0, Math.round((S.m.until - Date.now()) / 1000));
      if (++n % 2 === 0 || !S.m.left) { try { const st = await API.get(`/seller/handovers/${qr.id}`); S.m.status = st.status; if (['pending', 'scanned'].includes(st.status)) S.m.left = st.left, S.m.until = Date.now() + st.left * 1000; if (st.status === 'confirmed') { clearInterval(hoTimer); S.m.step = 'done'; } } catch { /* сеть */ } }
      if (S.m.left <= 0 && S.m.status !== 'scanned') clearInterval(hoTimer);
      modal();
    }, 1000);
  } catch (e) { toast(e.message, true); }
}
function priceTag(id) {
  const p = S.products.find((x) => x.id === id), w = window.open('', '_blank', 'width=420,height=560');
  if (!w) return toast('Разрешите всплывающие окна для печати ценника', true);
  w.document.write(`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>Ценник ${esc(p.brand)} ${esc(p.name)}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:24px;color:#15171A}svg{width:220px;height:220px}h1{font-size:20px;margin:10px 0 4px}p{margin:2px 0;color:#555}.m{font-size:22px;font-weight:800;color:#12704C;margin-top:8px}</style></head>
    <body>${qrSvg('bereke:p:' + p.id)}<h1>${esc(p.brand)} ${esc(p.name)}</h1><p>${som(p.price)}</p>${p.monthly_from ? `<div class="m">от ${som(p.monthly_from)}/мес</div><p style="font-size:12px">на 12 месяцев, с переплатой. Точный платёж назовёт банк</p>` : ''}<p>Отсканируйте в приложении Bereke — рассрочка онлайн</p><p style="font-size:12px;margin-top:10px">${esc(S.me.name)}</p><script>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
}

/* ---------- каталог ---------- */
const varPrice = (p, i) => (p.option_prices && p.option_prices.length ? p.option_prices[i] : p.price + i * (p.option_step || 0));
function stockTxt(p) {
  const s = (p.stocks || []).filter((x) => x != null); if (!s.length) return '<span class="muted">не ведётся</span>';
  const n = s.reduce((a, b) => a + b, 0); return n ? `${n} шт.${s.includes(0) ? '<small class="red">часть закончилась</small>' : ''}` : '<b class="red">Нет в наличии</b>';
}
function catalogView() {
  const q = S.q.trim().toLowerCase(), list = S.products.filter((p) => (!S.cat || p.category === S.cat) && (!S.zero || (p.stocks || []).includes(0)) && (!q || (p.brand + ' ' + p.name).toLowerCase().includes(q)));
  const used = S.cats.filter((c) => S.products.some((p) => p.category === c.id));
  return `${head('Каталог', `${S.products.length} ${plural(S.products.length, 'товар', 'товара', 'товаров')}, на витрине ${S.products.filter((p) => p.active).length}`, `<button class="btn btn-outline btn-sm" onclick="openM('import',{})">${I('upload', 16, 2)}Из Excel</button><button class="btn btn-primary btn-sm" onclick="openProduct()">${I('plus', 16, 2)}Добавить товар</button>`)}
  <div class="card" id="catalog"><div class="s-filters"><div class="o-search">${I('search', 16)}<input id="q" placeholder="Поиск по названию" value="${esc(S.q)}" oninput="S.q=this.value;keep('q')"></div>
    <div class="chips"><button class="${!S.cat && !S.zero ? 'on' : ''}" onclick="S.cat='';S.zero=false;view()">Все</button>${used.map((c) => `<button class="${S.cat === c.id ? 'on' : ''}" onclick="S.cat='${c.id}';view()">${esc(c.name)}</button>`).join('')}<button class="${S.zero ? 'on' : ''}" onclick="S.zero=!S.zero;view()">Закончились</button></div></div>
    ${list.map((p) => `<div class="s-prod ${p.active ? '' : 'off'}"><button class="sp-main" onclick="openProduct(${p.id})"><span class="p-th">${Art.render(p, 46, 'back', 52)}</span><span class="sr-m"><b>${esc(p.brand)} ${esc(p.name)}</b><small>${esc(p.storages.join(' / '))}</small></span></button>
      <div class="sp-i"><span>Цена от</span><b class="num">${som(Math.min(...p.storages.map((_, i) => varPrice(p, i))))}</b></div><div class="sp-i"><span>Остаток</span><div>${stockTxt(p)}</div></div><div class="sp-i"><span>Продано</span><b class="num">${p.sold}</b></div>
      <div class="sp-a"><label class="o-switch" title="Показывать покупателям"><input type="checkbox" ${p.active ? 'checked' : ''} onchange="toggle(${p.id})"><span></span>${p.active ? 'На витрине' : 'Скрыт'}</label><button class="btn btn-ghost btn-sm" onclick="priceTag(${p.id})" title="Ценник с QR" aria-label="Ценник с QR">${I('qr', 16, 2)}</button></div></div>`).join('')
      || (S.products.length ? '<div class="o-empty">Ничего не нашли</div>' : `<div class="s-empty">${I('grid', 34, 1.5)}<b>Товаров пока нет</b><p>Добавьте первый товар или загрузите весь список из Excel.</p></div>`)}</div>`;
}
const toggle = (id) => { const p = S.products.find((x) => x.id === id); act(() => API.put('/seller/products/' + id, { active: !p.active }), p.active ? 'Товар скрыт с витрины' : 'Товар снова на витрине'); };
const PALETTE = { 'чёрн': '#232325', 'черн': '#232325', 'бел': '#F2F2F0', 'сер': '#8E9196', 'син': '#2D4F8A', 'голуб': '#9DC3E6', 'зел': '#4E7A58', 'красн': '#C8323A', 'роз': '#E8B9C4', 'фиол': '#7B62B0', 'золот': '#D9AE55', 'серебр': '#CFD3D6', 'black': '#232325', 'white': '#F2F2F0', 'gray': '#8E9196', 'grey': '#8E9196', 'blue': '#2D4F8A', 'green': '#4E7A58', 'red': '#C8323A', 'pink': '#E8B9C4', 'gold': '#D9AE55', 'silver': '#CFD3D6' };
const hexOf = (name) => { const n = name.toLowerCase(); const k = Object.keys(PALETTE).find((x) => n.includes(x)); return k ? PALETTE[k] : '#5A5D62'; };

function openProduct(id) {
  const p = id && S.products.find((x) => x.id === id);
  openM('product', { id: id || null, dirty: false, f: p ? { category: p.category, brand: p.brand, name: p.name, option_label: p.option_label || 'Вариант', description: p.description || '', photos: [...(p.photos || [])],
    vars: p.storages.map((name, i) => ({ name, price: varPrice(p, i), stock: (p.stocks || [])[i] ?? '' })), colors: (p.colors && p.colors.length ? p.colors : [{ name: p.color_name, hex: p.color_hex }]).map((c) => ({ ...c })) }
    : { category: 'phones', brand: '', name: '', option_label: 'Память', description: '', photos: [], vars: [{ name: '', price: '', stock: '' }], colors: [{ name: '', hex: '#232325' }] } });
}
const pf = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], S.m.f)[last] = v; S.m.dirty = true; };
const pin = (path, v, attrs = '') => `<input class="input" value="${esc(v)}" oninput="pf('${path}',this.value)" ${attrs}>`;
function productView() {
  const { f, id } = S.m;
  return `<div class="dr-h"><div><h2>${id ? 'Товар' : 'Новый товар'}</h2></div></div>
    <div class="dr-sec" style="margin-top:0">Фото</div><div class="p-photos">${f.photos.map((s, i) => `<div class="pp"><img src="${esc(s)}" alt="Фото ${i + 1}">${i ? `<button class="pp-main" onclick="photoMain(${i})">Сделать главным</button>` : '<span class="pp-main on">Главное</span>'}<button class="pp-x" onclick="S.m.f.photos.splice(${i},1);S.m.dirty=true;modal()" aria-label="Удалить фото">${I('x', 14, 2.4)}</button></div>`).join('')}
      ${f.photos.length < 4 ? `<label class="pp add">${I('camera', 22, 1.7)}<span>Добавить</span><input type="file" accept="image/*" multiple class="hidden" id="pfile" onchange="addPhotos(this.files)"></label>` : ''}</div>
    <p class="o-note">До 4 фото. Без фото покупатель увидит рисунок товара.</p>
    <div class="dr-sec">Описание</div><div class="o-form2">${field('Категория', `<select class="input" onchange="pf('category',this.value)">${S.cats.map((c) => `<option value="${c.id}" ${c.id === f.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`)}${field('Бренд', pin('brand', f.brand, 'id="np_brand" placeholder="Apple"'))}</div>
    ${field('Модель', pin('name', f.name, 'id="np_name" placeholder="iPhone 16"'))}
    ${field('Что важно знать покупателю', `<textarea class="input p-area" maxlength="1500" placeholder="Новый, гарантия 12 месяцев, полный комплект" oninput="pf('description',this.value)">${esc(f.description)}</textarea>`)}
    <div class="dr-sec">Варианты и цены</div>${field('Чем отличаются варианты', pin('option_label', f.option_label, 'placeholder="Память, размер, диагональ"'))}
    <div class="p-vars"><div class="pv h"><span>Вариант</span><span>Цена, сом</span><span>Остаток</span><i></i></div>${f.vars.map((v, i) => `<div class="pv">${pin(`vars.${i}.name`, v.name, `aria-label="Вариант" placeholder="128 ГБ" maxlength="20"`)}${pin(`vars.${i}.price`, v.price, 'aria-label="Цена" inputmode="numeric" placeholder="79900"')}${pin(`vars.${i}.stock`, v.stock, 'aria-label="Остаток" inputmode="numeric" placeholder="—"')}<button onclick="S.m.f.vars.splice(${i},1);S.m.dirty=true;modal()" ${f.vars.length < 2 ? 'disabled' : ''} aria-label="Убрать вариант">${I('x', 16, 2)}</button></div>`).join('')}</div>
    ${f.vars.length < 12 ? `<button class="btn btn-ghost btn-sm" onclick="S.m.f.vars.push({name:'',price:'',stock:''});modal()">${I('plus', 16, 2)}Ещё вариант</button>` : ''}
    <p class="o-note">Остаток уменьшается сам, когда покупатель подписал договор. Пустое поле: остаток не ведётся, товар всегда в наличии.</p>
    <div class="dr-sec">Цвета</div>${f.colors.map((c, i) => `<div class="pc"><input type="color" value="${esc(c.hex)}" oninput="pf('colors.${i}.hex',this.value)" aria-label="Цвет">${pin(`colors.${i}.name`, c.name, `placeholder="Чёрный" aria-label="Название цвета" onchange="autoHex(${i},this.value)"`)}<button onclick="S.m.f.colors.splice(${i},1);S.m.dirty=true;modal()" ${f.colors.length < 2 ? 'disabled' : ''} aria-label="Убрать цвет">${I('x', 16, 2)}</button></div>`).join('')}
    ${f.colors.length < 10 ? `<button class="btn btn-ghost btn-sm" onclick="S.m.f.colors.push({name:'',hex:'#8E9196'});modal()">${I('plus', 16, 2)}Ещё цвет</button>` : ''}
    <div class="dr-act s-stick"><button class="btn btn-primary" onclick="saveProduct()">${id ? 'Сохранить' : 'Добавить в каталог'}</button>${id ? `<button class="btn btn-ghost s-delb" onclick="del(${id})">${I('trash', 16, 2)}Удалить товар</button>` : ''}</div>`;
}
function autoHex(i, name) {
  const h = hexOf(name); if (h !== '#5A5D62') { S.m.f.colors[i].hex = h; const el = document.querySelectorAll('.pc input[type=color]')[i]; if (el) el.value = h; } // без перерисовки: иначе пропадёт нажатие на «Сохранить»
}
function photoMain(i) { const ph = S.m.f.photos; ph.unshift(ph.splice(i, 1)[0]); S.m.dirty = true; modal(); }
async function addPhotos(files) { const m = S.m; for (const x of [...files].slice(0, 4 - m.f.photos.length)) { try { m.f.photos.push(await shrink(x)); m.dirty = true; } catch (e) { toast(e.message, true); } } if (S.m === m) modal(); }
const int = (v) => { const s = String(v ?? '').replace(/[\s ]/g, '').replace(/[.,]0+$/, ''); return /^\d+$/.test(s) ? +s : NaN; };
async function saveProduct() {
  const { f, id } = S.m, vars = f.vars.map((v) => ({ name: String(v.name).trim(), price: int(v.price), stock: String(v.stock).trim() === '' ? null : int(v.stock) }));
  if (!f.brand.trim() || !f.name.trim()) return toast('Укажите бренд и модель', true);
  if (vars.length === 1 && !vars[0].name) vars[0].name = 'Стандарт';
  if (vars.some((v) => !v.name)) return toast('Назовите каждый вариант', true);
  if (vars.some((v) => !(v.price > 0))) return toast('Укажите цену каждого варианта', true);
  if (vars.some((v) => Number.isNaN(v.stock))) return toast('Остаток — целое число', true);
  const colors = f.colors.map((c) => ({ name: c.name.trim(), hex: c.hex })).filter((c) => c.name); if (!colors.length) colors.push({ name: 'Стандарт', hex: '#5A5D62' });
  const p = id && S.products.find((x) => x.id === id);
  const body = { category: f.category, brand: f.brand.trim(), name: f.name.trim(), price: vars[0].price, option_label: f.option_label.trim() || 'Вариант', option_step: 0, storages: vars.map((v) => v.name), option_prices: vars.map((v) => v.price), stocks: vars.some((v) => v.stock != null) ? vars.map((v) => v.stock) : [],
    colors, color_name: colors[0].name, color_hex: colors[0].hex, description: f.description, photos: f.photos, active: p ? p.active : true };
  if (await act(() => (id ? API.put('/seller/products/' + id, { full: body }) : API.post('/seller/products', body)), id ? 'Сохранено' : S.me.status === 'active' ? 'Товар добавлен, покупатели его уже видят' : 'Товар добавлен')) closeM(true);
}
async function del(id) { const p = S.products.find((x) => x.id === id); if (!confirm(`Удалить «${p.brand} ${p.name}» из каталога?\nПокупатели больше не увидят товар. История продаж сохранится.`)) return; if (await act(() => API.req('DELETE', '/seller/products/' + id), 'Товар удалён')) closeM(true); }

/* ---------- загрузка каталога из Excel: одна строка — один вариант ---------- */
const COLS = ['Категория', 'Бренд', 'Модель', 'Что за вариант', 'Вариант', 'Цена, сом', 'Остаток', 'Цвета', 'Описание'];
function saveCatalog() {
  const rows = S.products.flatMap((p) => p.storages.map((v, i) => [catName(p.category), p.brand, p.name, p.option_label, v, varPrice(p, i), (p.stocks || [])[i] ?? '', (p.colors && p.colors.length ? p.colors : [{ name: p.color_name }]).map((c) => c.name).join(', '), i ? '' : p.description || '']));
  Xlsx.save([COLS, ...(rows.length ? rows : [['Смартфоны', 'Apple', 'iPhone 16', 'Память', '128 ГБ', 79900, 5, 'Чёрный, Белый', 'Новый, гарантия 12 месяцев'], ['Смартфоны', 'Apple', 'iPhone 16', 'Память', '256 ГБ', 89900, 3, 'Чёрный, Белый', '']])], 'Bereke каталог.xlsx', 'Каталог');
}
async function readImport(file) {
  if (!file) return; const m = S.m; m.err = ''; m.items = null;
  try {
    const rows = await Xlsx.read(file), low = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').trim(), hd = (rows[0] || []).map(low);
    const ix = { cat: 'категор', brand: 'бренд', name: 'модель', label: 'что за', price: 'цена', stock: 'остат', colors: 'цвет', desc: 'описан' }, c = {};
    Object.entries(ix).forEach(([k, s]) => (c[k] = hd.findIndex((h) => h.startsWith(s)))); c.variant = hd.findIndex((h) => h === 'вариант');
    const miss = [['cat', 'Категория'], ['brand', 'Бренд'], ['name', 'Модель'], ['price', 'Цена, сом']].filter(([k]) => c[k] < 0).map((x) => x[1]);
    if (miss.length) throw new Error(`В первой строке нет столбцов: ${miss.join(', ')}. Скачайте файл-образец`);
    const map = new Map(), bad = []; m.file = file.name;
    rows.slice(1).forEach((r, i) => {
      const at = (k) => (c[k] >= 0 ? r[c[k]] || '' : ''), n = i + 2, cat = S.cats.find((x) => low(x.name) === low(at('cat')) || x.id === low(at('cat'))), price = int(at('price')), stock = at('stock') === '' ? null : int(at('stock'));
      const e = !cat ? `нет категории «${at('cat')}»` : !at('brand') || !at('name') ? 'нет бренда или модели' : !(price > 0 && price <= 1e7) ? 'неверная цена' : Number.isNaN(stock) ? 'остаток не целое число' : at('variant').length > 20 ? 'вариант длиннее 20 символов' : '';
      if (e) return bad.push([n, e]);
      const key = low(at('brand') + ' ' + at('name')), it = map.get(key) || { category: cat.id, brand: at('brand'), name: at('name'), option_label: at('label') || 'Вариант', option_step: 0, storages: [], option_prices: [], stocks: [], colors: [], description: '' };
      const v = at('variant') || 'Стандарт'; if (it.storages.includes(v)) return bad.push([n, `вариант «${v}» повторяется`]); if (it.storages.length >= 12) return bad.push([n, 'больше 12 вариантов']);
      it.storages.push(v); it.option_prices.push(price); it.stocks.push(stock); if (!it.description) it.description = at('desc').slice(0, 1500);
      const old = S.products.find((p) => low(p.brand + ' ' + p.name) === key); it.old = !!old;
      at('colors').split(',').map((x) => x.trim()).filter(Boolean).forEach((name) => { if (!it.colors.some((x) => low(x.name) === low(name))) it.colors.push((old && (old.colors || []).find((x) => low(x.name) === low(name))) || { name, hex: hexOf(name) }); });
      it.keep = old ? (old.colors && old.colors.length ? old.colors : [{ name: old.color_name, hex: old.color_hex }]) : null; map.set(key, it);
    });
    m.items = [...map.values()].map(({ keep: k, ...it }) => { const cs = it.colors.length ? it.colors.slice(0, 10) : k || [{ name: 'Стандарт', hex: '#5A5D62' }]; return { ...it, colors: cs, color_name: cs[0].name, color_hex: cs[0].hex, price: it.option_prices[0], stocks: it.stocks.some((x) => x != null) ? it.stocks : [] }; });
    m.bad = bad; if (m.items.length > 300) throw new Error('За раз можно загрузить до 300 товаров. Разделите файл');
    if (!m.items.length && !bad.length) throw new Error('В файле нет товаров');
  } catch (e) { m.err = e.message; m.items = null; }
  if (S.m === m) modal();
}
function importView() {
  const m = S.m, it = m.items, up = it ? it.filter((x) => x.old).length : 0;
  return `<div class="dr-h"><div><h2>Товары из Excel</h2><div class="sub">Удобно, когда товаров много или меняются цены</div></div></div>
    <div class="s-step"><i>1</i><div><b>${S.products.length ? 'Скачайте свой каталог' : 'Скачайте образец'}</b><p>Одна строка — один вариант товара.</p><button class="btn btn-outline btn-sm" onclick="saveCatalog()">${I('download', 16, 2)}Скачать файл</button></div></div>
    <div class="s-step"><i>2</i><div><b>Измените цены и остатки, добавьте товары</b><p>Категории: ${S.cats.map((c) => esc(c.name)).join(', ')}.</p></div></div>
    <div class="s-step"><i>3</i><div><b>Загрузите файл обратно</b><p>Подойдёт .xlsx или .csv.</p><label class="btn btn-primary btn-sm">${I('upload', 16, 2)}Выбрать файл<input type="file" class="hidden" id="impfile" accept=".xlsx,.csv" onchange="readImport(this.files[0])"></label></div></div>
    ${m.err ? `<div class="s-info bad">${esc(m.err)}</div>` : ''}
    ${it ? `<div class="dr-sec">${esc(m.file)}</div><div class="dr-stats"><div><span>Новых</span><b>${it.length - up}</b></div><div><span>Обновится</span><b>${up}</b></div><div><span>Строк с ошибкой</span><b class="${m.bad.length ? 'red' : ''}">${m.bad.length}</b></div></div>
      ${m.bad.length ? `<div class="s-info bad">${m.bad.slice(0, 8).map(([n, e]) => `Строка ${n}: ${esc(e)}`).join('<br>')}${m.bad.length > 8 ? `<br>и ещё ${m.bad.length - 8}` : ''}<br>Эти строки не загрузятся.</div>` : ''}
      ${it.slice(0, 30).map((x) => `<div class="dr-row"><div><b>${esc(x.brand)} ${esc(x.name)}</b><div class="sub">${esc(x.storages.join(' / '))}</div></div><div class="r num">${som(x.price)}<div class="sub">${x.old ? 'обновится' : 'новый'}</div></div></div>`).join('')}${it.length > 30 ? `<p class="o-note">И ещё ${it.length - 30}</p>` : ''}
      ${it.length ? `<div class="dr-act s-stick"><button class="btn btn-primary" onclick="doImport()">Загрузить ${it.length} ${plural(it.length, 'товар', 'товара', 'товаров')}</button></div>` : ''}` : ''}`;
}
async function doImport() { const items = S.m.items.map(({ old, ...x }) => x); let r; if (await act(async () => { r = await API.post('/seller/products/import', { items }); })) { closeM(true); toast(`Добавлено ${r.added}, обновлено ${r.updated}`); } }

/* ---------- выплаты ---------- */
function payoutsView() {
  const p = S.pay, year = p.payouts.filter((x) => Date.now() - Date.parse(x.at) < 365 * 864e5).reduce((a, x) => a + x.amount, 0);
  return `${head('Выплаты', `${esc(p.bank)} ${esc(p.account_mask)}`)}
    <div class="stat-grid s-3"><div class="stat-card s-next"><div class="k">Ближайшая выплата, ${day(p.next_date)}</div><div class="stat-val num">${som(p.expected)}</div><div class="d">${p.pending.length} ${plural(p.pending.length, 'заказ', 'заказа', 'заказов')}</div></div>
      ${kpi('Перечислено за 12 месяцев', som(year), `${p.payouts.length} ${plural(p.payouts.length, 'перевод', 'перевода', 'переводов')}`)}${kpi('Последний перевод', p.payouts[0] ? som(p.payouts[0].amount) : '—', p.payouts[0] ? day(p.payouts[0].at) : 'пока не было')}</div>
    <div class="card"><div class="card-head"><h3>Войдут в ближайшую выплату</h3></div>${payItems(p.pending) || '<div class="o-empty">Пока пусто. Заказ попадает сюда после выдачи товара</div>'}</div>
    <div class="card"><div class="card-head"><h3>Переводы</h3></div>${p.payouts.slice(0, S.lim).map((x) => `<button class="s-row" onclick="openM('payout',{id:${x.id}})"><span class="sr-m"><b>${day(x.at)} ${new Date(x.at).getFullYear()}</b><small>${esc(x.reference)} · ${x.items.length} ${plural(x.items.length, 'заказ', 'заказа', 'заказов')}</small></span><span class="sr-s"><span class="badge badge-green">Перечислено</span></span><span class="sr-v num">${som(x.amount)}</span></button>`).join('') || '<div class="o-empty">Переводов пока не было</div>'}
      ${p.payouts.length > S.lim ? `<button class="btn btn-outline btn-sm o-more" onclick="S.lim+=50;view()">Показать ещё (${p.payouts.length - S.lim})</button>` : ''}</div>
    <p class="o-note">Выплаты приходят по понедельникам за товары, выданные на прошлой неделе. Суммы к перечислению рассчитаны по партнёрскому договору: первый взнос вы уже получили в кассу. Возврат после перевода вычитается из следующей выплаты.</p>`;
}
const payItems = (xs) => xs.map((x) => `<div class="dr-row"><div><b>${esc(x.device)}</b><div class="sub">${esc(x.number)}${x.returned ? ' · возврат' : ` · цена ${som(x.price)}${x.down ? `, взнос ${som(x.down)}` : ''}`}</div></div><div class="r num ${x.amount < 0 ? 'red' : ''}"><b>${x.amount < 0 ? '−' : ''}${som(Math.abs(x.amount))}</b></div></div>`).join('');
function payoutView() { const x = S.pay.payouts.find((p) => p.id === S.m.id); return `<div class="dr-h"><div><h2 class="num">${som(x.amount)}</h2><div class="sub">${dt(x.at)} · ${esc(x.reference)}</div></div></div>${payItems(x.items)}`; }

/* ---------- сотрудники ---------- */
function staffView() {
  return `${head('Сотрудники', 'Каждый входит по своему номеру и видит только нужное', `<button class="btn btn-primary btn-sm" onclick="openM('staff',{id:null,name:'',phone:'',role:'cashier'})">${I('plus', 16, 2)}Добавить</button>`)}
    <div class="card">${S.staff.map((u) => `<div class="s-row s-static"><span class="s-ava">${esc(u.name.split(' ').map((x) => x[0]).slice(0, 2).join(''))}</span><span class="sr-m"><b>${esc(u.name)}${u.you ? ' (вы)' : ''}</b><small>${esc(u.phone)}</small></span><span class="sr-d">Выдал заказов: ${u.handed}</span><span class="sr-s"><span class="badge ${u.role === 'owner' ? 'badge-green' : 'badge-gray'}">${ROLE[u.role]}</span></span>${u.role === 'owner' ? '<span class="s-w"></span>' : `<button class="btn btn-outline btn-sm s-w" onclick="editStaff(${u.id})">Изменить</button>`}</div>`).join('')}</div>
    <div class="card"><div class="card-head"><h3>Кто что может</h3></div>${Object.entries(ROLE_NOTE).map(([k, t]) => `<div class="dr-row"><div><b>${ROLE[k]}</b><div class="sub">${t}</div></div></div>`).join('')}<div class="dr-row"><div><b>Владелец</b><div class="sub">Всё, включая выплаты, счёт и сотрудников.</div></div></div></div>`;
}
const editStaff = (id) => { const u = S.staff.find((x) => x.id === id); openM('staff', { id, name: u.name, phone: u.phone, role: u.role }); };
function staffForm() {
  const m = S.m;
  return `<h2>${m.id ? 'Сотрудник' : 'Новый сотрудник'}</h2><div style="height:12px"></div>${field('Имя и фамилия', `<input class="input" id="stName" value="${esc(m.name)}" oninput="S.m.name=this.value">`)}
    ${field('Телефон', `<input class="input" id="stPhone" type="tel" value="${esc(m.phone)}" ${m.id ? 'disabled' : ''} placeholder="+996 555 123 456" oninput="S.m.phone=this.value">`, m.id ? '' : 'Сотрудник войдёт в кабинет по SMS на этот номер')}
    <div class="s-roles">${['cashier', 'manager'].map((k) => `<button class="${m.role === k ? 'on' : ''}" onclick="S.m.role='${k}';modal()"><b>${ROLE[k]}</b><small>${ROLE_NOTE[k]}</small></button>`).join('')}</div>
    <button class="btn btn-primary" style="width:100%;height:46px" onclick="saveStaff()">${m.id ? 'Сохранить' : 'Добавить'}</button>${m.id ? `<button class="btn btn-ghost s-delb" style="width:100%;margin-top:8px" onclick="removeStaff(${m.id})">Убрать доступ</button>` : ''}`;
}
async function saveStaff() { const { id, name, phone: ph, role } = S.m; if (await act(() => (id ? API.put('/seller/staff/' + id, { name, role }) : API.post('/seller/staff', { name, phone: ph, role })), id ? 'Сохранено' : 'Сотрудник добавлен и может войти')) closeM(true); }
async function removeStaff(id) { if (!confirm('Убрать доступ? Сотрудник сразу выйдет из кабинета.')) return; if (await act(() => API.req('DELETE', '/seller/staff/' + id), 'Доступ убран')) closeM(true); }

/* ---------- магазин ---------- */
function shopView() {
  const m = S.me;
  return `${head('Магазин', 'Эти данные видит покупатель')}
    <div class="card"><div class="card-head"><h3>Витрина</h3><button class="btn btn-outline btn-sm" onclick="openM('shop',{name:S.me.name,address:S.me.address,hours:S.me.hours})">Изменить</button></div>${kv([['Название', esc(m.name)], ['Адрес', esc(m.address)], ['Часы работы', esc(m.hours) || 'не указаны']])}</div>
    <div class="card"><div class="card-head"><h3>Счёт для выплат</h3><button class="btn btn-outline btn-sm" onclick="openM('req',{bank:S.me.bank,account:'',sent:false})">Изменить</button></div>${kv([['Банк', esc(m.bank)], ['Расчётный счёт', esc(m.account_mask)]])}<p class="o-note">Счёт меняется только с кодом из SMS на телефон владельца.</p></div>
    <div class="card"><div class="card-head"><h3>Реквизиты</h3></div>${kv([['Юридическое название', esc(m.legal_name)], ['ИНН', esc(m.inn)], ['Руководитель', esc(m.head)], ['Телефон владельца', esc(m.phone)]])}<p class="o-note">Чтобы изменить реквизиты, позвоните менеджеру: +996 312 000 000. Они указаны в подписанных договорах.</p></div>`;
}
function shopForm() {
  const m = S.m, i = (k, a = '') => `<input class="input" id="sh_${k}" value="${esc(m[k])}" oninput="S.m.${k}=this.value" ${a}>`;
  return `<h2>Витрина</h2><div style="height:12px"></div>${field('Название', i('name'))}${field('Адрес с городом', i('address'))}${field('Часы работы', i('hours', 'placeholder="10:00–20:00"'))}<button class="btn btn-primary" style="width:100%;height:46px" onclick="saveShop()">Сохранить</button>`;
}
async function saveShop() { const { name, address, hours } = S.m; if (await act(() => API.put('/seller/shop', { name, address, hours }), 'Сохранено')) closeM(true); }
function reqForm() {
  const m = S.m;
  return `<h2>Счёт для выплат</h2><div style="height:12px"></div>${field('Банк', `<select class="input" ${m.sent ? 'disabled' : ''} onchange="S.m.bank=this.value">${opt(BANKS, m.bank, BANKS.includes(m.bank) ? '' : 'Выберите банк')}</select>`)}
    ${field('Новый расчётный счёт', `<input class="input num" id="rqAcc" inputmode="numeric" maxlength="19" placeholder="16 цифр" value="${esc(m.account)}" ${m.sent ? 'disabled' : ''} oninput="S.m.account=this.value">`)}
    ${m.sent ? field('Код из SMS', codeInput('rqCode', m.dev, 'saveReq()')) : ''}<button class="btn btn-primary" style="width:100%;height:46px" onclick="saveReq()">${m.sent ? 'Подтвердить' : 'Получить код'}</button>`;
}
async function saveReq() {
  const m = S.m; if (!BANKS.includes(m.bank)) return toast('Выберите банк', true);
  if (!/^\d{16}$/.test(m.account.replace(/\s/g, ''))) return toast('Расчётный счёт — 16 цифр', true);
  if (!m.sent) { try { const r = await API.post('/seller/shop/requisites-code'); m.sent = true; m.dev = r.dev_code || ''; modal(); } catch (e) { toast(e.message, true); } return; }
  if (await act(() => API.put('/seller/shop/requisites', { bank: m.bank, account: m.account, code: $('rqCode').value }), 'Счёт изменён')) closeM(true);
}

/* ---------- «Ещё» на телефоне ---------- */
function moreView() {
  const row = (ic, t, s, on) => `<button class="s-row" onclick="${on}"><span class="s-ic">${I(ic, 20, 1.8)}</span><span class="sr-m"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${I('right', 16, 2)}</button>`;
  return `${head(esc(S.me.contact), `${ROLE[S.me.role]} · ${esc(S.me.name)}`)}<div class="card">
    ${can('payouts') ? row('wallet', 'Выплаты', `${day(S.pay.next_date)} придёт ${som(Math.max(0, S.pay.expected))}`, "go('payouts')") : ''}${can('staff') ? row('user', 'Сотрудники', `${S.staff.length} ${plural(S.staff.length, 'человек', 'человека', 'человек')}`, "go('staff')") : ''}${can('shop') ? row('store', 'Магазин', 'Адрес, счёт, реквизиты', "go('shop')") : ''}
    ${row(Theme.isDark() ? 'sun' : 'moon', Theme.isDark() ? 'Светлая тема' : 'Тёмная тема', '', 'Theme.toggle()')}${row('logout', 'Выйти', '', 'logout()')}</div>`;
}

let chartData = [];
function chart() {
  const now = new Date(), ms = [], N = phone() ? 6 : 12;
  for (let i = N - 1; i >= 0; i--) { const from = new Date(now.getFullYear(), now.getMonth() - i, 1), to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1), xs = S.sales.filter((x) => x.at >= from && x.at < to);
    ms.push({ label: MON[from.getMonth()] + (i === N - 1 || from.getMonth() === 0 ? ' ' + String(from.getFullYear()).slice(2) : ''), full: MONF[from.getMonth()] + ' ' + from.getFullYear(), n: xs.length, gmv: xs.reduce((a, x) => a + x.price, 0) }); }
  chartData = ms;
  const W = phone() ? 360 : 760, H = 220, L = 56, R = 8, T = 14, B = 28, max = Math.max(1, ...ms.map((x) => x.gmv)), p10 = Math.pow(10, Math.floor(Math.log10(max / 4))), f = max / 4 / p10;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p10, top = Math.ceil(max / step) * step, y = (v) => T + (H - T - B) * (1 - v / top), gw = (W - L - R) / N, bw = Math.min(26, gw * 0.55);
  let g = '';
  for (let v = 0; v <= top + 1; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${v ? short(v) : '0'}</text>`;
  ms.forEach((m, i) => { const x = L + gw * i + (gw - bw) / 2, yt = y(m.gmv), h = y(0) - yt, r = Math.min(4, h);
    if (h > 0) g += `<path class="sb" d="M${x},${y(0)} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${y(0)} Z"/>`;
    g += `<text x="${L + gw * i + gw / 2}" y="${H - 8}" text-anchor="middle" class="ax">${m.label}</text><rect class="hit" data-i="${i}" x="${L + gw * i}" y="${T}" width="${gw}" height="${H - T - B}"/>`; });
  return `<div class="viz" id="viz"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Оборот магазина по месяцам">${g}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="base"/></svg></div>`;
}
function bindChart() {
  const v = $('viz'), tip = $('tip'); if (!v) return;
  v.querySelectorAll('.hit').forEach((h) => {
    h.addEventListener('mouseenter', () => { const m = chartData[+h.dataset.i]; h.classList.add('on'); tip.innerHTML = `<b>${m.full}</b><div>Оборот<span class="num">${som(m.gmv)}</span></div><div>Продаж<span class="num">${m.n}</span></div>`; tip.hidden = false; });
    h.addEventListener('mousemove', (e) => { tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px'; tip.style.top = e.clientY + 14 + 'px'; });
    h.addEventListener('mouseleave', () => { tip.hidden = true; h.classList.remove('on'); });
  });
}
function logout() { API.post('/auth/logout').catch(() => {}); setTok(''); Object.assign(S, { me: null, orders: null, all: null, page: '', join: null, review: null }); history.replaceState(null, '', location.pathname); view(); }
let wasPhone = phone();
addEventListener('resize', () => { if (wasPhone !== phone()) { wasPhone = phone(); view(); } });
document.addEventListener('bereke-theme', () => view());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
load();

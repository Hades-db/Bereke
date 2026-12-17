/* Панель владельца Bereke: деньги, отчёты, пользователи, продавцы, операции и выплаты.
   Все суммы считаются из записей базы (/api/owner/dataset): договоров, графиков платежей, списаний и выплат. */
API.token = localStorage.getItem('bereke_owner_token') || '';
const setOwnerToken = (t) => { API.token = t; t ? localStorage.setItem('bereke_owner_token', t) : localStorage.removeItem('bereke_owner_token'); };

const O = {
  raw: null, tab: (location.hash || '#dash').slice(1), period: localStorage.getItem('bereke_owner_period') || '30', real: localStorage.getItem('bereke_owner_real') === '1',
  err: '', busy: false, login: { step: 'pass', phone: '+996 700 000 000', dev: '' }, drawer: null, chartTable: false,
  q: '', uf: 'all', sf: 'all', tf: 'all', tk: 'all', rep: 'fin', limit: 50, toast: '',
};
const $ = (id) => document.getElementById(id);
const TABS = [['dash', 'chart', 'Дашборд'], ['apps', 'doc', 'Заявки'], ['reports', 'docs', 'Отчёты'], ['users', 'user', 'Пользователи'], ['sellers', 'store', 'Продавцы'], ['txs', 'card', 'Операции'], ['payouts', 'wallet', 'Выплаты'], ['remind', 'bell', 'Напоминания'], ['staff', 'shield', 'Доступы']];
const PERIODS = [['7', '7 дней'], ['30', '30 дней'], ['90', '90 дней'], ['365', '12 месяцев'], ['all', 'Всё время']];
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONF = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const KIND = { autopay: 'Автосписание', payment: 'Оплата картой', early: 'Досрочное погашение' };
const ROLE = { owner: 'Владелец', seller: 'Кабинет продавца', admin: 'Сотрудник' };
const SST = { active: ['Активен', 'badge-green'], pending: ['На проверке', 'badge-amber'], blocked: ['Заблокирован', 'badge-red'] };

/* ---------- форматирование ---------- */
const sum = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const som = (n) => sum(n) + ' сом';
const short = (n) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + ' млн' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + ' тыс' : String(Math.round(n)));
const pct = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',') + '%';
const dstr = (d) => d.toLocaleDateString('ru-RU');
const dtstr = (d) => d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const localDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const commission = (price, p) => Math.floor(price * p / 100 + 0.5);
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const n1 = n % 10; return n > 10 && n < 20 ? c : n1 > 1 && n1 < 5 ? b : n1 === 1 ? a : c; };

/* ---------- модель: индексы и расчёты по сырым данным ---------- */
let M = null;
function build() {
  const r = O.raw, keep = (x) => !O.real || !x.demo, now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sellers = new Map(r.sellers.map((s) => [s.id, s])), cats = new Map(r.categories.map((c) => [c.id, c.name]));
  const users = r.users.filter(keep).map((u) => ({ ...u, created: new Date(u.created_at), apps: [], debt: 0, overdue: 0, paid: 0, maxLate: 0 }));
  const userById = new Map(users.map((u) => [u.id, u]));
  const apps = r.apps.filter(keep).map((a) => {
    const fin = a.total - a.down, com = commission(a.price, a.commission_pct);
    return { ...a, created: new Date(a.created_at), signed: a.inst ? new Date(a.inst.created_at) : null, fin, com, owed: a.price - a.down - com, markupRate: fin ? a.overpayment / fin : 0, pays: [], debt: 0, overdue: 0, paid: 0, late: 0 };
  });
  const appById = new Map(apps.map((a) => [a.id, a]));
  const pays = [];
  for (const [aid, n, due, amount, paid] of r.payments) {
    const a = appById.get(aid); if (!a) continue;
    const p = { a, n, due: localDay(due), amount, paidAt: paid ? new Date(paid) : null };
    a.pays.push(p); pays.push(p);
    if (!p.paidAt) { a.debt += amount; if (p.due < today) { a.overdue += amount; a.late = Math.max(a.late, Math.round((today - p.due) / 864e5)); } } else a.paid += amount;
  }
  apps.forEach((a) => { const u = userById.get(a.user_id); if (u) { u.apps.push(a); u.debt += a.debt; u.overdue += a.overdue; u.paid += a.paid; u.maxLate = Math.max(u.maxLate, a.late); } a.user = u; a.seller = sellers.get(a.seller_id); a.catName = cats.get(a.category) || a.category; });
  const txs = r.txs.map(([id, number, aid, uid, kind, status, amount, reason, at, card]) => ({ id, number, a: appById.get(aid), user: userById.get(uid), kind, status, amount, reason, at: new Date(at), card })).filter((t) => t.a);
  const payouts = r.payouts.filter(keep).map((p) => ({ ...p, at: new Date(p.created_at), seller: sellers.get(p.seller_id) }));
  const signed = apps.filter((a) => a.signed);
  const sel = r.sellers.map((s) => {
    const mine = signed.filter((a) => a.seller_id === s.id), paidOut = payouts.filter((p) => p.seller_id === s.id).reduce((x, p) => x + p.amount, 0);
    return { ...s, products: r.products.filter((p) => p.seller_id === s.id && !p.deleted), owedAll: mine.reduce((x, a) => x + a.owed, 0), paidOut, balance: mine.reduce((x, a) => x + a.owed, 0) - paidOut, overdue: mine.reduce((x, a) => x + a.overdue, 0), debt: mine.reduce((x, a) => x + a.debt, 0) };
  });
  M = { today, now, users, userById, apps, appById, signed, pays, txs, payouts, sellers: sel, sellerById: new Map(sel.map((s) => [s.id, s])), cats, staff: r.staff };
}
function range(p = O.period) {
  const end = new Date(M.now.getTime() + 1);
  if (p === 'all') return { from: new Date(2000, 0, 1), to: end, prev: null, label: 'за всё время' };
  const days = +p, from = new Date(M.today); from.setDate(from.getDate() - days + 1);
  const pf = new Date(from); pf.setDate(pf.getDate() - days);
  return { from, to: end, prev: { from: pf, to: from }, label: 'за ' + PERIODS.find((x) => x[0] === p)[1] };
}
const inR = (d, r) => d && d >= r.from && d < r.to;
function metrics(r) {
  const signed = M.signed.filter((a) => inR(a.signed, r)), appsIn = M.apps.filter((a) => inR(a.created, r));
  const paidIn = M.pays.filter((p) => inR(p.paidAt, r));
  const gmv = signed.reduce((x, a) => x + a.price, 0), fin = signed.reduce((x, a) => x + a.fin, 0), com = signed.reduce((x, a) => x + a.com, 0), down = signed.reduce((x, a) => x + a.down, 0);
  const collected = paidIn.reduce((x, p) => x + p.amount, 0), markup = Math.round(paidIn.reduce((x, p) => x + p.amount * p.a.markupRate, 0));
  const payouts = M.payouts.filter((p) => inR(p.at, r)).reduce((x, p) => x + p.amount, 0);
  const decided = appsIn.filter((a) => a.status !== 'review' && a.status !== 'new'), okd = decided.filter((a) => ['signed', 'approved', 'offers'].includes(a.status));
  return { contracts: signed.length, gmv, fin, com, down, markup, revenue: com + markup, collected, payouts, net: collected - payouts, apps: appsIn.length,
    approval: decided.length ? okd.length / decided.length * 100 : 0, newUsers: M.users.filter((u) => inR(u.created, r)).length, avg: signed.length ? gmv / signed.length : 0,
    txFail: M.txs.filter((t) => t.status === 'declined' && inR(t.at, r)).length };
}
function snapshot() {
  const debt = M.signed.reduce((x, a) => x + a.debt, 0), overdue = M.signed.reduce((x, a) => x + a.overdue, 0);
  const active = M.signed.filter((a) => a.inst.status === 'active');
  return { debt, overdue, npl: debt ? overdue / debt * 100 : 0, active: active.length, overdueContracts: M.signed.filter((a) => a.overdue > 0).length,
    sellerDebt: M.sellers.reduce((x, s) => x + Math.max(0, s.balance), 0), users: M.users.length, withContract: M.users.filter((u) => u.apps.some((a) => a.inst && a.inst.status === 'active')).length,
    blocked: M.users.filter((u) => u.blocked).length };
}
function months(n = 12) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = new Date(M.today.getFullYear(), M.today.getMonth() - i, 1), to = new Date(M.today.getFullYear(), M.today.getMonth() - i + 1, 1);
    out.push({ from, to, key: monKey(from), label: MON[from.getMonth()] + (from.getMonth() === 0 || i === n - 1 ? ' ' + String(from.getFullYear()).slice(2) : ''), full: MONF[from.getMonth()] + ' ' + from.getFullYear(), m: metrics({ from, to }) });
  }
  return out;
}

/* ---------- загрузка и действия ---------- */
async function load(silent) {
  if (!API.token) return view();
  O.extra = null;
  if (!silent) { O.busy = true; view(); }
  try { O.raw = await API.get('/owner/dataset'); O.err = ''; build(); }
  catch (e) { if (/авториз|владельц|заблок/i.test(e.message)) setOwnerToken(''); O.err = e.message; }
  O.busy = false; view();
}
const act = async (fn, ok) => { try { O.err = ''; await fn(); await load(true); if (ok) toast(ok); } catch (e) { toast(e.message, true); } };
function toast(msg, bad) { O.toast = msg; let t = $('otoast'); if (!t) { t = document.createElement('div'); t.id = 'otoast'; document.body.appendChild(t); } t.className = 'otoast' + (bad ? ' bad' : ''); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200); }
function go(tab) { O.extra = null; O.tab = tab; O.limit = 50; O.q = ''; O.drawer = null; history.replaceState(null, '', '#' + tab); view(); window.scrollTo(0, 0); }
function setPeriod(p) { O.period = p; localStorage.setItem('bereke_owner_period', p); view(); }
function setReal(v) { O.real = v; localStorage.setItem('bereke_owner_real', v ? '1' : '0'); build(); view(); }
function csv(name, head, rows) {
  const cell = (v) => { const s = typeof v === 'number' ? String(Math.round(v * 10) / 10).replace('.', ',') : String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const text = '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = `bereke-${name}-${dayKey(new Date())}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- каркас ---------- */
function view() {
  if (!API.token) return ($('root').innerHTML = loginView());
  if (!M) return ($('root').innerHTML = `<div class="o-loading">${O.err ? `<div class="err">${esc(O.err)}</div>` : 'Загружаем данные…'}</div>`);
  const t = TABS.find((x) => x[0] === O.tab) || TABS[0], body = { dash: dashView, apps: appsView, remind: remindView, reports: reportsView, users: usersView, sellers: sellersView, txs: txsView, payouts: payoutsView, staff: staffView }[t[0]]();
  const s = snapshot();
  $('root').innerHTML = `<div class="admin-shell">
  <aside class="side"><div class="logo">${Brand.mark(28, '#3DDC97')}Bereke <span class="o-role">Владелец</span></div>
    ${TABS.map(([id, ic, name]) => `<a href="#${id}" class="${t[0] === id ? 'on' : ''}" onclick="go('${id}');return false">${I(ic, 18)}${name}${id === 'apps' && M.apps.some((a) => a.status === 'review') ? `<span class="badge badge-amber o-cnt">${M.apps.filter((a) => a.status === 'review').length}</span>` : ''}${id === 'sellers' && M.sellers.some((x) => x.status === 'pending') ? `<span class="badge badge-amber o-cnt">${M.sellers.filter((x) => x.status === 'pending').length}</span>` : ''}${id === 'users' && s.overdueContracts ? `<span class="badge badge-red o-cnt">${s.overdueContracts}</span>` : ''}</a>`).join('')}
    <div class="o-sep"></div>
    <a href="admin.html">${I('store', 18)}Кабинет продавца</a><a href="index.html">${I('grid', 18)}Клиентское приложение</a>
    <a href="#" onclick="Theme.toggle();return false">${I(Theme.isDark() ? 'sun' : 'moon', 18)}${Theme.isDark() ? 'Светлая тема' : 'Тёмная тема'}</a>
    <div class="who">Владелец Bereke<br><a href="#" style="padding:6px 0 0;color:#8FA197" onclick="logout();return false">Выйти</a></div></aside>
  <main class="admin-wrap o-wrap">
    <nav class="o-mnav">${TABS.map(([id, , name]) => `<button class="${t[0] === id ? 'on' : ''}" onclick="go('${id}')">${name}</button>`).join('')}</nav>
    <div class="admin-top o-top"><div><h1>${t[2]}</h1><div class="o-sub">${M.today.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })} · данные на ${M.now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}${API.demo ? ' · демо-режим' : ''}</div></div>
      <div class="o-tools">${['staff', 'apps', 'remind'].includes(t[0]) ? '' : `<div class="seg" role="group" aria-label="Период">${PERIODS.map(([v, l]) => `<button class="${O.period === v ? 'on' : ''}" onclick="setPeriod('${v}')">${l}</button>`).join('')}</div>`}
        <label class="o-switch" title="Скрыть сгенерированную демо-историю и показать только операции из приложения"><input type="checkbox" ${O.real ? 'checked' : ''} onchange="setReal(this.checked)"><span></span>Только реальные</label>
        <button class="btn btn-outline btn-sm" onclick="load()" ${O.busy ? 'disabled' : ''}>${I('refresh', 16, 2)}${O.busy ? 'Обновляем…' : 'Обновить'}</button></div></div>
    ${O.err ? `<div class="err">${esc(O.err)}</div>` : ''}
    ${body}
  </main></div>${O.drawer ? drawerView() : ''}`;
  bindChart();
}
function logout() { API.post('/auth/logout').catch(() => {}); setOwnerToken(''); M = null; O.raw = null; O.login = { step: 'pass', phone: '+996 700 000 000', dev: '' }; view(); }

/* ---------- вход: пароль + код из SMS ---------- */
function loginView() {
  const L = O.login;
  return `<div class="login-box"><div class="brand-row" style="margin-bottom:20px;justify-content:center">${Brand.mark(28)}<span class="brand-name">Bereke · Владелец</span></div>
    <div class="card" style="padding:24px">${L.step === 'pass' ? `<h3 style="font-size:20px;margin-bottom:4px">Панель владельца</h3>
      <p class="muted" style="font-size:14px;margin-bottom:18px">Финансы, отчёты, пользователи и продавцы. Вход — пароль и код из SMS.</p>
      ${O.err ? `<div class="err">${esc(O.err)}</div>` : ''}
      <div class="field"><label>Телефон</label><input class="input" id="ph" value="${esc(L.phone)}" autocomplete="username"></div>
      <div class="field"><label>Пароль</label><input class="input" id="pw" type="password" value="Owner2026" autocomplete="current-password" onkeydown="if(event.key==='Enter')ownerLogin()"></div>
      <button class="btn btn-primary" style="width:100%" onclick="ownerLogin()">Продолжить</button>
      <p class="muted" style="font-size:12px;margin-top:12px">Демо-доступ: +996 700 000 000 / Owner2026</p>`
    : `<h3 style="font-size:20px;margin-bottom:4px">Подтверждение входа</h3>
      <p class="muted" style="font-size:14px;margin-bottom:18px">Код отправлен на ${esc(L.masked)}</p>
      ${O.err ? `<div class="err">${esc(O.err)}</div>` : ''}
      <div class="field"><label>Код из SMS</label><input class="input" id="cd" value="${esc(L.dev)}" maxlength="4" inputmode="numeric" style="letter-spacing:8px;font-weight:600" onkeydown="if(event.key==='Enter')owner2fa()"></div>
      <button class="btn btn-primary" style="width:100%" onclick="owner2fa()">Войти</button>
      <button class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" onclick="O.login.step='pass';O.err='';view()">Назад</button>`}</div></div>`;
}
async function ownerLogin() {
  try {
    O.login.phone = $('ph').value;
    const r = await API.post('/auth/login', { phone: O.login.phone, password: $('pw').value });
    if (!r.need_2fa) { API.post('/auth/logout').catch(() => {}); throw new Error('Этот аккаунт не имеет доступа к панели владельца'); }
    O.login = { ...O.login, step: 'code', masked: r.phone.replace(/(\d{3}) (\d{3}) (\d{3})$/, '$1 *** $3'), dev: r.dev_code || '' }; O.err = '';
  } catch (e) { O.err = e.message; }
  view();
}
async function owner2fa() {
  try {
    const r = await API.post('/auth/2fa', { phone: O.login.phone, code: $('cd').value });
    if (r.user.role !== 'owner') throw new Error('Нет доступа к панели владельца');
    setOwnerToken(r.token); O.err = ''; load();
  } catch (e) { O.err = e.message; view(); }
}

/* ---------- дашборд ---------- */
function delta(cur, prev, goodUp = true) {
  if (prev == null) return '';
  if (!prev) return cur ? '<span class="o-delta">новое</span>' : '';
  const d = (cur - prev) / prev * 100, up = d >= 0, good = up === goodUp;
  if (Math.abs(d) < 0.5) return '<span class="o-delta">≈ как раньше</span>';
  return `<span class="o-delta ${good ? 'good' : 'bad'}">${up ? '▲' : '▼'} ${d > 400 ? 'в ' + (Math.round(cur / prev * 10) / 10).toString().replace('.', ',') + ' раза' : pct(Math.abs(d))}</span>`;
}
function kpi(label, val, sub, d) { return `<div class="stat-card"><div class="k">${label}</div><div class="stat-val num">${val}</div><div class="d">${d || ''}${sub ? `<span>${sub}</span>` : ''}</div></div>`; }
function dashView() {
  const r = range(), m = metrics(r), p = r.prev ? metrics(r.prev) : null, s = snapshot(), vs = p ? 'к прошлому периоду' : '';
  const ms = months(12);
  const byCat = [...M.cats].map(([id, name]) => { const xs = M.signed.filter((a) => a.category === id && inR(a.signed, r)); return { id, name, n: xs.length, gmv: xs.reduce((x, a) => x + a.price, 0) }; }).filter((c) => c.n).sort((a, b) => b.gmv - a.gmv);
  const top = M.sellers.map((x) => { const xs = M.signed.filter((a) => a.seller_id === x.id && inR(a.signed, r)); return { ...x, n: xs.length, gmv: xs.reduce((y, a) => y + a.price, 0), com: xs.reduce((y, a) => y + a.com, 0) }; }).filter((x) => x.n).sort((a, b) => b.gmv - a.gmv).slice(0, 6);
  const aging = agingBuckets(), maxAging = Math.max(1, ...aging.map((b) => b.amount)), maxCat = Math.max(1, ...byCat.map((c) => c.gmv));
  const recent = [...M.txs].sort((a, b) => b.at - a.at).slice(0, 7);
  return `<div class="stat-grid">
    ${kpi('Оборот продаж (GMV)', som(m.gmv), `${m.contracts} ${plural(m.contracts, 'договор', 'договора', 'договоров')} ${r.label}`, delta(m.gmv, p && p.gmv))}
    ${kpi('Выручка Bereke', som(m.revenue), `комиссия ${short(m.com)} + наценка ${short(m.markup)}`, delta(m.revenue, p && p.revenue))}
    ${kpi('Получено от клиентов', som(m.collected), vs, delta(m.collected, p && p.collected))}
    ${kpi('Выплачено продавцам', som(m.payouts), `к выплате сейчас ${short(s.sellerDebt)} сом`, delta(m.payouts, p && p.payouts))}
  </div><div class="stat-grid">
    ${kpi('Портфель к получению', som(s.debt), `${s.active} ${plural(s.active, 'активный договор', 'активных договора', 'активных договоров')}`)}
    ${kpi('Просрочено', `<span style="color:${s.overdue ? 'var(--danger)' : 'inherit'}">${som(s.overdue)}</span>`, `${pct(s.npl)} портфеля · ${s.overdueContracts} ${plural(s.overdueContracts, 'договор', 'договора', 'договоров')}`)}
    ${kpi('Пользователи', sum(s.users), `+${m.newUsers} ${r.label} · с рассрочкой ${s.withContract}`, delta(m.newUsers, p && p.newUsers))}
    ${kpi('Заявки и одобрение', `${sum(m.apps)} · ${pct(m.approval)}`, `средний чек ${som(m.avg)}`, delta(m.apps, p && p.apps))}
  </div>
  <div class="card"><div class="card-head"><h3>Выдано и получено по месяцам</h3><div class="o-legend"><span><i style="background:var(--s1)"></i>Выдано в рассрочку</span><span><i style="background:var(--s2)"></i>Получено от клиентов</span>
    <button class="btn btn-ghost btn-sm" onclick="O.chartTable=!O.chartTable;view()">${O.chartTable ? 'График' : 'Таблица'}</button></div></div>
    ${O.chartTable ? monthTable(ms) : barChart(ms)}
    <div class="o-note">Выдано — сумма рассрочки без первоначального взноса (её Bereke перечисляет продавцу за вычетом комиссии). Получено — платежи клиентов по графику, включая автосписания и досрочные погашения.</div></div>
  <div class="o-grid2">
    <div class="card"><div class="card-head"><h3>Продажи по категориям</h3><span class="muted o-small">${r.label}</span></div>
      ${byCat.length ? byCat.map((c) => `<div class="hbar"><div class="hbar-l">${esc(c.name)}<span>${c.n} шт.</span></div><div class="hbar-t"><i style="width:${Math.max(1.5, c.gmv / maxCat * 100)}%"></i></div><div class="hbar-v num">${som(c.gmv)}</div></div>`).join('') : '<div class="o-empty">Нет продаж за период</div>'}</div>
    <div class="card"><div class="card-head"><h3>Просрочка по срокам</h3><a href="#reports" onclick="O.rep='overdue';go('reports');return false" class="o-link">Должники →</a></div>
      ${aging.map((b) => `<div class="hbar"><div class="hbar-l">${b.label}<span>${b.n} ${plural(b.n, 'договор', 'договора', 'договоров')}</span></div><div class="hbar-t"><i class="red" style="width:${b.amount ? Math.max(1.5, b.amount / maxAging * 100) : 0}%"></i></div><div class="hbar-v num">${som(b.amount)}</div></div>`).join('')}
      <div class="o-note">Сумма неоплаченных платежей, у которых прошёл срок. Риск растёт с длительностью: 90+ дней — проблемный долг (NPL).</div></div>
  </div>
  <div class="o-grid2">
    <div class="card"><div class="card-head"><h3>Лучшие продавцы</h3><a href="#sellers" onclick="go('sellers');return false" class="o-link">Все продавцы →</a></div>
      <div class="table-wrap"><table><tr><th>Продавец</th><th class="r">Договоров</th><th class="r">Оборот</th><th class="r">Комиссия</th></tr>
      ${top.map((x) => `<tr class="tap" onclick="openSeller(${x.id})"><td><b>${esc(x.name)}</b><div class="sub">${esc(x.address.split(',')[0])} · ${pct(x.commission_pct)}</div></td><td class="r num">${x.n}</td><td class="r num">${som(x.gmv)}</td><td class="r num">${som(x.com)}</td></tr>`).join('') || '<tr><td colspan="4" class="o-empty">Нет продаж за период</td></tr>'}</table></div></div>
    <div class="card"><div class="card-head"><h3>Последние операции</h3><a href="#txs" onclick="go('txs');return false" class="o-link">Все операции →</a></div>
      ${recent.map((t) => `<div class="feed"><div class="feed-ic ${t.status === 'declined' ? 'bad' : ''}">${I(t.status === 'declined' ? 'xcircle' : t.kind === 'autopay' ? 'refresh' : 'card', 16, 2)}</div><div class="feed-b"><b>${esc(t.user ? t.user.name : '—')}</b><div class="sub">${KIND[t.kind]} · ${esc(t.a.number)} · ${dtstr(t.at)}${t.status === 'declined' ? ' · ' + esc(t.reason) : ''}</div></div><div class="feed-v num ${t.status === 'declined' ? 'muted' : ''}">${t.status === 'declined' ? '<s>' + som(t.amount) + '</s>' : '+' + som(t.amount)}</div></div>`).join('') || '<div class="o-empty">Операций пока нет</div>'}</div>
  </div>`;
}
function agingBuckets() {
  const B = [['1–30 дней', 1, 30], ['31–60 дней', 31, 60], ['61–90 дней', 61, 90], ['Более 90 дней', 91, 1e9]].map(([label, lo, hi]) => ({ label, lo, hi, amount: 0, set: new Set() }));
  M.pays.forEach((p) => { if (p.paidAt || p.due >= M.today) return; const d = Math.round((M.today - p.due) / 864e5), b = B.find((x) => d >= x.lo && d <= x.hi); b.amount += p.amount; b.set.add(p.a.id); });
  return B.map((b) => ({ ...b, n: b.set.size }));
}
function barChart(ms) {
  const W = 760, H = 250, L = 56, R = 8, T = 14, Bm = 28, max = Math.max(1, ...ms.map((x) => Math.max(x.m.fin, x.m.collected)));
  const step = niceStep(max / 4), top = Math.ceil(max / step) * step, y = (v) => T + (H - T - Bm) * (1 - v / top);
  const gw = (W - L - R) / ms.length, bw = Math.min(18, (gw - 10) / 2);
  let g = '';
  for (let v = 0; v <= top + 1; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${v ? short(v) : '0'}</text>`;
  const bar = (x, v, cls) => { const h = Math.max(0, y(0) - y(v)); if (!h) return ''; const r = Math.min(4, bw / 2, h); const yt = y(v); return `<path class="${cls}" d="M${x},${y(0)} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + bw - r} Q${x + bw},${yt} ${x + bw},${yt + r} V${y(0)} Z"/>`; };
  ms.forEach((mo, i) => {
    const cx = L + gw * i + gw / 2;
    g += bar(cx - bw - 1, mo.m.fin, 's1') + bar(cx + 1, mo.m.collected, 's2');
    g += `<text x="${cx}" y="${H - 8}" text-anchor="middle" class="ax">${mo.label}</text><rect class="hit" data-i="${i}" x="${L + gw * i}" y="${T}" width="${gw}" height="${H - T - Bm}"/>`;
  });
  chartData = ms;
  return `<div class="viz" id="viz"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Выдано и получено по месяцам за 12 месяцев">${g}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="base"/></svg></div>`;
}
let chartData = [];
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function bindChart() {
  const v = $('viz'), tip = $('tip'); if (!v) return;
  v.querySelectorAll('.hit').forEach((h) => {
    h.addEventListener('mouseenter', () => { const mo = chartData[+h.dataset.i]; v.querySelectorAll('.hit').forEach((x) => x.classList.toggle('on', x === h));
      tip.innerHTML = `<b>${mo.full}</b><div><i style="background:var(--s1)"></i>Выдано<span class="num">${som(mo.m.fin)}</span></div><div><i style="background:var(--s2)"></i>Получено<span class="num">${som(mo.m.collected)}</span></div><div class="t2">Договоров<span class="num">${mo.m.contracts}</span></div><div class="t2">Выручка<span class="num">${som(mo.m.revenue)}</span></div>`; tip.hidden = false; });
    h.addEventListener('mousemove', (e) => { const w = tip.offsetWidth; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; });
    h.addEventListener('mouseleave', () => { tip.hidden = true; h.classList.remove('on'); });
  });
}
function monthTable(ms) {
  return `<div class="table-wrap"><table><tr><th>Месяц</th><th class="r">Договоров</th><th class="r">Выдано</th><th class="r">Получено</th><th class="r">Выручка</th></tr>
    ${ms.map((x) => `<tr><td>${x.full}</td><td class="r num">${x.m.contracts}</td><td class="r num">${som(x.m.fin)}</td><td class="r num">${som(x.m.collected)}</td><td class="r num">${som(x.m.revenue)}</td></tr>`).join('')}</table></div>`;
}

/* ---------- отчёты ---------- */
const REPS = [['fin', 'Финансы по месяцам', 'finance'], ['sellers', 'По продавцам', 'sellers'], ['cats', 'По категориям', 'categories'], ['overdue', 'Просрочка и должники', 'overdue'], ['terms', 'Сроки и взносы', 'terms']];
function reportsView() {
  const r = range(), rep = REPORT[O.rep](r);
  return `<div class="card"><div class="card-head o-wrapc"><div class="seg">${REPS.map(([id, n]) => `<button class="${O.rep === id ? 'on' : ''}" onclick="O.rep='${id}';view()">${n}</button>`).join('')}</div>
    <button class="btn btn-outline btn-sm" onclick="exportReport()">${I('download', 16, 2)}Скачать CSV (Excel)</button></div>
    <p class="o-note" style="margin:0 0 12px">${rep.note} Суммы — в сомах.</p>
    <div class="table-wrap"><table class="rep"><tr>${rep.head.map((h, i) => `<th class="${i && rep.num !== false ? 'r' : ''}">${h}</th>`).join('')}</tr>
    ${rep.rows.map((row) => `<tr>${row.map((c, i) => `<td class="${i && rep.num !== false ? 'r num' : ''}">${typeof c === 'number' ? (rep.money && rep.money[i] ? sum(c) : rep.pctCols && rep.pctCols[i] ? pct(c) : sum(c)) : esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${rep.head.length}" class="o-empty">Нет данных за период</td></tr>`}
    ${rep.total ? `<tr class="total">${rep.total.map((c, i) => `<td class="${i && rep.num !== false ? 'r num' : ''}">${typeof c === 'number' ? (rep.money && rep.money[i] ? sum(c) : rep.pctCols && rep.pctCols[i] ? pct(c) : sum(c)) : esc(c)}</td>`).join('')}</tr>` : ''}</table></div></div>`;
}
function exportReport() { const rep = REPORT[O.rep](range()), name = REPS.find((x) => x[0] === O.rep)[2]; csv('report-' + name, rep.head, rep.total ? [...rep.rows, rep.total] : rep.rows); }
const flags = (n, idx) => { const o = {}; idx.forEach((i) => (o[i] = 1)); return o; };
const REPORT = {
  fin(r) {
    const from = O.period === 'all' ? (M.signed.length ? new Date(Math.min(...M.signed.map((a) => a.signed))) : M.today) : r.from, list = [];
    for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d < r.to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const rr = { from: new Date(Math.max(d, r.from)), to: new Date(Math.min(new Date(d.getFullYear(), d.getMonth() + 1, 1), r.to)) }, m = metrics(rr);
      list.push([MONF[d.getMonth()] + ' ' + d.getFullYear(), m.contracts, m.gmv, m.down, m.fin, m.com, m.markup, m.revenue, m.collected, m.payouts, m.net]);
    }
    const tot = metrics(r);
    return { head: ['Месяц', 'Договоров', 'Оборот (GMV)', 'Перв. взносы', 'Выдано', 'Комиссия продавцов', 'Наценка получена', 'Выручка Bereke', 'Получено от клиентов', 'Выплачено продавцам', 'Денежный поток'],
      rows: list.reverse(), total: ['Итого ' + r.label, tot.contracts, tot.gmv, tot.down, tot.fin, tot.com, tot.markup, tot.revenue, tot.collected, tot.payouts, tot.net], money: flags(0, [2, 3, 4, 5, 6, 7, 8, 9, 10]),
      note: 'Оборот — цена проданных в рассрочку товаров. Первоначальный взнос клиент платит продавцу; Bereke перечисляет продавцу «выдано» за вычетом комиссии. Выручка = комиссия продавцов (в момент сделки) + наценка 24-месячных рассрочек (по мере оплаты). Денежный поток = получено от клиентов − выплачено продавцам. Месяц неполный, если период начинается или заканчивается внутри него.' };
  },
  sellers(r) {
    const rows = M.sellers.map((s) => { const xs = M.signed.filter((a) => a.seller_id === s.id && inR(a.signed, r)), paidIn0 = M.pays.filter((p) => p.a.seller_id === s.id && inR(p.paidAt, r)).reduce((x, p) => x + p.amount * p.a.markupRate, 0), paidIn = Math.round(paidIn0);
      return [s.name, SST[s.status][0], xs.length, xs.reduce((x, a) => x + a.price, 0), s.commission_pct, xs.reduce((x, a) => x + a.com, 0), xs.reduce((x, a) => x + a.com, 0) + paidIn, M.payouts.filter((p) => p.seller_id === s.id && inR(p.at, r)).reduce((x, p) => x + p.amount, 0), s.balance, s.overdue]; }).sort((a, b) => b[3] - a[3]);
    const t = (i) => rows.reduce((x, r2) => x + r2[i], 0);
    return { head: ['Продавец', 'Статус', 'Договоров', 'Оборот', 'Комиссия, %', 'Комиссия', 'Выручка Bereke', 'Выплачено', 'К выплате сейчас', 'Просрочка клиентов'], rows,
      total: ['Итого', '', t(2), t(3), t(3) ? t(5) / t(3) * 100 : 0, t(5), t(6), t(7), t(8), t(9)], money: flags(0, [3, 5, 6, 7, 8, 9]), pctCols: flags(0, [4]),
      note: `Продажи и выплаты ${r.label}. «К выплате» и «просрочка» — на сегодня. Выручка по продавцу — комиссия плюс наценка, полученная от его клиентов.` };
  },
  cats(r) {
    const all = M.signed.filter((a) => inR(a.signed, r)), g = all.reduce((x, a) => x + a.price, 0);
    const rows = [...M.cats].map(([id, name]) => { const xs = all.filter((a) => a.category === id), port = M.signed.filter((a) => a.category === id), debt = port.reduce((x, a) => x + a.debt, 0), od = port.reduce((x, a) => x + a.overdue, 0);
      return [name, xs.length, xs.reduce((x, a) => x + a.price, 0), g ? xs.reduce((x, a) => x + a.price, 0) / g * 100 : 0, xs.length ? xs.reduce((x, a) => x + a.price, 0) / xs.length : 0, xs.length ? xs.reduce((x, a) => x + a.months, 0) / xs.length : 0, xs.reduce((x, a) => x + a.com, 0), debt, debt ? od / debt * 100 : 0]; }).sort((a, b) => b[2] - a[2]);
    const t = (i) => rows.reduce((x, r2) => x + r2[i], 0), debt = t(7), od = M.signed.reduce((x, a) => x + a.overdue, 0);
    return { head: ['Категория', 'Договоров', 'Оборот', 'Доля', 'Средний чек', 'Средний срок, мес', 'Комиссия', 'Портфель сейчас', 'Просрочка портфеля'], rows,
      total: ['Итого', t(1), t(2), 100, t(1) ? t(2) / t(1) : 0, all.length ? all.reduce((x, a) => x + a.months, 0) / all.length : 0, t(6), debt, debt ? od / debt * 100 : 0], money: flags(0, [2, 4, 6, 7]), pctCols: flags(0, [3, 8]),
      note: `Продажи ${r.label}; портфель и просрочка — на сегодня по всем договорам категории.` };
  },
  overdue() {
    const rows = M.signed.filter((a) => a.overdue > 0).sort((a, b) => b.late - a.late || b.overdue - a.overdue)
      .map((a) => [a.number, a.user ? a.user.name : '—', a.user ? a.user.phone : '', a.seller ? a.seller.name : '—', a.device, a.late, a.pays.filter((p) => !p.paidAt && p.due < M.today).length, a.overdue, a.debt, a.inst.auto_pay ? 'Вкл.' : 'Выкл.']);
    const t = (i) => rows.reduce((x, r2) => x + r2[i], 0);
    return { head: ['Договор', 'Клиент', 'Телефон', 'Продавец', 'Товар', 'Дней просрочки', 'Платежей', 'Просрочено', 'Остаток долга', 'Автосписание'], rows, num: true,
      total: rows.length ? ['Итого', rows.length + ' ' + plural(rows.length, 'договор', 'договора', 'договоров'), '', '', '', '', t(6), t(7), t(8), ''] : null, money: flags(0, [7, 8]),
      note: 'Все договоры с неоплаченными платежами после срока, на сегодня (период не влияет). Клиенты получают напоминания на 1, 3 и 7 день просрочки; неустойка 0,1% в день.' };
  },
  terms(r) {
    const all = M.signed.filter((a) => inR(a.signed, r)), g = all.reduce((x, a) => x + a.price, 0) || 1;
    all.forEach((a) => (a.down_pct_calc = a.price ? a.down / a.price * 100 : 0));
    const rows2 = [3, 6, 12, 24].map((mo) => { const xs = all.filter((a) => a.months === mo); return [mo + ' мес', xs.length, xs.reduce((x, a) => x + a.price, 0), xs.reduce((x, a) => x + a.price, 0) / g * 100, xs.length ? xs.reduce((x, a) => x + a.down_pct_calc, 0) / xs.length : 0, xs.reduce((x, a) => x + a.overpayment, 0)]; });
    const t = (i) => rows2.reduce((x, r2) => x + r2[i], 0);
    return { head: ['Срок', 'Договоров', 'Оборот', 'Доля оборота', 'Средний взнос', 'Наценка по договорам'], rows: rows2, total: ['Итого', t(1), t(2), all.length ? 100 : 0, all.length ? all.reduce((x, a) => x + a.down_pct_calc, 0) / all.length : 0, t(5)],
      money: flags(0, [2, 5]), pctCols: flags(0, [3, 4]), note: `Структура продаж ${r.label} по сроку рассрочки. Наценка 12% есть только у 24-месячных договоров; 3–12 месяцев — без переплаты для клиента, доход Bereke — комиссия продавца.` };
  },
};

/* ---------- пользователи ---------- */
const UF = [['all', 'Все'], ['active', 'С рассрочкой'], ['overdue', 'Просрочка'], ['nokyc', 'Без KYC'], ['new', 'Новые за период'], ['blocked', 'Заблокированы']];
function userStatus(u) { return u.blocked ? ['Заблокирован', 'badge-red'] : u.overdue ? [`Просрочка ${u.maxLate} дн.`, 'badge-red'] : !u.kyc ? ['Без KYC', 'badge-gray'] : u.apps.some((a) => a.inst && a.inst.status === 'active') ? ['Платит', 'badge-green'] : ['Активен', 'badge-gray']; }
function usersView() {
  const r = range(), q = O.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const list = M.users.filter((u) => ({ all: true, active: u.apps.some((a) => a.inst && a.inst.status === 'active'), overdue: u.overdue > 0, nokyc: !u.kyc, new: inR(u.created, r), blocked: u.blocked }[O.uf]))
    .filter((u) => !q || u.name.toLowerCase().includes(q) || (qd.length >= 3 && (u.phone.replace(/\D/g, '').includes(qd) || u.pin.includes(qd))))
    .sort((a, b) => (O.uf === 'overdue' ? b.overdue - a.overdue : b.created - a.created));
  const cnt = (f) => M.users.filter((u) => ({ all: true, active: u.apps.some((a) => a.inst && a.inst.status === 'active'), overdue: u.overdue > 0, nokyc: !u.kyc, new: inR(u.created, r), blocked: u.blocked }[f])).length;
  const tot = { debt: list.reduce((x, u) => x + u.debt, 0), paid: list.reduce((x, u) => x + u.paid, 0) };
  return `<div class="card"><div class="card-head o-wrapc"><div class="chips">${UF.map(([id, n]) => `<button class="${O.uf === id ? 'on' : ''}" onclick="O.uf='${id}';O.limit=50;view()">${n} <span>${cnt(id)}</span></button>`).join('')}</div>
    <div class="o-search">${I('search', 16)}<input id="q" placeholder="Имя, телефон или ПИН" value="${esc(O.q)}" oninput="O.q=this.value;O.limit=50;rerenderKeep('q')"></div></div>
    <div class="o-sumline">${list.length} ${plural(list.length, 'пользователь', 'пользователя', 'пользователей')} · долг ${som(tot.debt)} · оплачено ${som(tot.paid)}
      <button class="btn btn-ghost btn-sm" onclick="exportUsers()">${I('download', 15, 2)}CSV</button></div>
    <div class="table-wrap"><table><tr><th>Пользователь</th><th>Телефон</th><th>KYC</th><th class="r">Договоры</th><th class="r">Долг</th><th class="r">Оплачено</th><th class="r">Лимит</th><th>Статус</th></tr>
    ${list.slice(0, O.limit).map((u) => { const st = userStatus(u), act = u.apps.filter((a) => a.inst && a.inst.status === 'active').length; return `<tr class="tap" onclick="openUser(${u.id})"><td><b>${esc(u.name || 'Без имени')}</b><div class="sub">с ${dstr(u.created)}${u.demo ? '' : ' · <span class="o-real">из приложения</span>'}</div></td><td class="num">${esc(u.phone)}</td>
      <td>${u.kyc ? `<span class="badge badge-green">${I('check', 12, 3)}Да</span>` : '<span class="badge badge-gray">Нет</span>'}</td><td class="r num">${act}/${u.apps.filter((a) => a.inst).length}</td>
      <td class="r num">${u.debt ? som(u.debt) : '—'}${u.overdue ? `<div class="sub red">просрочено ${som(u.overdue)}</div>` : ''}</td><td class="r num">${u.paid ? som(u.paid) : '—'}</td><td class="r num">${som(u.credit_limit)}</td><td><span class="badge ${st[1]}">${st[0]}</span></td></tr>`; }).join('') || '<tr><td colspan="8" class="o-empty">Никого не нашли</td></tr>'}</table></div>
    ${list.length > O.limit ? `<button class="btn btn-outline btn-sm o-more" onclick="O.limit+=100;view()">Показать ещё ${Math.min(100, list.length - O.limit)} из ${list.length - O.limit}</button>` : ''}</div>`;
}
function rerenderKeep(id) { const el = $(id), pos = el.selectionStart; view(); const n = $(id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
function exportUsers() {
  csv('users', ['ФИО', 'Телефон', 'ПИН', 'Регистрация', 'KYC', 'Активных договоров', 'Всего договоров', 'Долг', 'Просрочено', 'Оплачено', 'Лимит', 'Статус'],
    M.users.map((u) => [u.name, u.phone, u.pin, dstr(u.created), u.kyc ? 'да' : 'нет', u.apps.filter((a) => a.inst && a.inst.status === 'active').length, u.apps.filter((a) => a.inst).length, u.debt, u.overdue, u.paid, u.credit_limit, userStatus(u)[0]]));
}
function openUser(id) { O.drawer = { type: 'user', id, anim: true }; view(); }
function userDrawer(u) {
  const txs = M.txs.filter((t) => t.user && t.user.id === u.id).sort((a, b) => b.at - a.at).slice(0, 8), st = userStatus(u);
  return `<div class="dr-h"><div><h2>${esc(u.name || 'Без имени')}</h2><div class="sub">${esc(u.phone)} · клиент с ${dstr(u.created)}</div></div><span class="badge ${st[1]}">${st[0]}</span></div>
    <div class="dr-stats"><div><span>Оплачено</span><b class="num">${som(u.paid)}</b></div><div><span>Остаток долга</span><b class="num">${som(u.debt)}</b></div><div><span>Просрочено</span><b class="num ${u.overdue ? 'red' : ''}">${som(u.overdue)}</b></div></div>
    <div class="dr-sec">Профиль</div>
    <div class="o-kv"><div><span>ПИН</span><b class="num">${esc(u.pin || '—')}</b></div><div><span>KYC (ID + селфи)</span><b>${u.kyc ? 'Пройден' : 'Не пройден'}</b></div><div><span>Карта для автосписания</span><b>${esc(u.card || '—')}</b></div>
      <div><span>Кредитный лимит</span><b><span class="o-inline"><input class="input" id="ulim" type="number" step="10000" value="${u.credit_limit}"><button class="btn btn-outline btn-sm" onclick="saveLimit(${u.id})">Сохранить</button></span></b></div></div>
    <div class="dr-sec">Договоры · ${u.apps.length}</div>
    ${u.apps.slice().reverse().map((a) => `<div class="dr-row"><div><b>${esc(a.device)}</b><div class="sub">${esc(a.number)} · ${a.seller ? esc(a.seller.name) : '—'} · ${dstr(a.created)}</div></div><div class="r">${a.inst ? `<b class="num">${som(a.total)}</b><div class="sub">${a.inst.status === 'closed' ? 'погашен' : `оплачено ${a.pays.filter((p) => p.paidAt).length} из ${a.pays.length}`}${a.overdue ? ` · <span class="red">просрочка ${a.late} дн.</span>` : ''}</div>${a.act ? `<button class="o-actbtn" onclick="openAct(${a.id})">${I('doc', 13, 2)}Акт выдачи · ${esc(a.act.imei)}</button>` : ''}` : `<span class="badge ${a.status === 'rejected' ? 'badge-red' : a.status === 'canceled' ? 'badge-gray' : 'badge-amber'}">${{ review: 'На проверке', approved: 'Банк выбран', offers: 'Ждёт выбора банка', awaiting: 'Ждёт выдачи', canceled: 'Отменена', rejected: 'Отказ', new: 'Новая' }[a.status]}</span>`}</div></div>`).join('') || '<div class="o-empty">Заявок нет</div>'}
    <div class="dr-sec">Последние операции</div>
    ${txs.map((t) => `<div class="dr-row"><div><b>${KIND[t.kind]}</b><div class="sub">${dtstr(t.at)} · ${esc(t.card || '—')}${t.status === 'declined' ? ' · ' + esc(t.reason) : ''}</div></div><div class="r num ${t.status === 'declined' ? 'muted' : ''}">${t.status === 'declined' ? 'отказ' : som(t.amount)}</div></div>`).join('') || '<div class="o-empty">Операций нет</div>'}
    <div class="dr-act">${u.blocked ? `<button class="btn btn-primary" onclick="blockUser(${u.id},false)">Разблокировать</button>` : `<button class="btn btn-danger-solid" onclick="blockUser(${u.id},true)">Заблокировать доступ</button>`}
      <p class="o-note">${u.blocked ? 'Пользователь не может войти в приложение. Договоры и график платежей продолжают действовать.' : 'Блокировка завершает все сессии и запрещает вход. Договоры и автосписания продолжают действовать.'}</p></div>`;
}
const saveLimit = (id) => act(() => API.put('/owner/users/' + id, { credit_limit: Number($('ulim').value) }), 'Лимит сохранён');
function blockUser(id, v) { if (v && !confirm('Заблокировать доступ пользователя к приложению?')) return; act(() => API.put('/owner/users/' + id, { blocked: v }), v ? 'Пользователь заблокирован' : 'Доступ восстановлен'); }

/* ---------- продавцы ---------- */
const SF = [['all', 'Все'], ['active', 'Активные'], ['pending', 'На проверке'], ['blocked', 'Заблокированы']];
function sellersView() {
  const r = range(), list = M.sellers.filter((s) => O.sf === 'all' || s.status === O.sf).map((s) => { const xs = M.signed.filter((a) => a.seller_id === s.id && inR(a.signed, r)); return { ...s, n: xs.length, gmv: xs.reduce((x, a) => x + a.price, 0), com: xs.reduce((x, a) => x + a.com, 0) }; }).sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || b.gmv - a.gmv);
  const act2 = M.sellers.filter((s) => s.status === 'active');
  const m = metrics(r);
  return `<div class="stat-grid">${kpi('Активных продавцов', `${act2.length} из ${M.sellers.length}`, `${M.sellers.filter((s) => s.status === 'pending').length} ждут проверки`)}
    ${kpi('Оборот продавцов', som(m.gmv), r.label)}${kpi('Комиссия Bereke', som(m.com), m.gmv ? `в среднем ${pct(m.com / m.gmv * 100)}` : r.label)}
    ${kpi('К выплате продавцам', som(M.sellers.reduce((x, s) => x + Math.max(0, s.balance), 0)), 'по подписанным договорам')}</div>
  <div class="card"><div class="card-head o-wrapc"><div class="chips">${SF.map(([id, n]) => `<button class="${O.sf === id ? 'on' : ''}" onclick="O.sf='${id}';view()">${n} <span>${M.sellers.filter((s) => id === 'all' || s.status === id).length}</span></button>`).join('')}</div>
    <button class="btn btn-primary btn-sm" onclick="O.drawer={type:'seller',id:0,anim:true};view()">${I('plus', 16, 2)}Добавить продавца</button></div>
    <div class="table-wrap"><table><tr><th>Продавец</th><th class="r">Товаров</th><th class="r">Договоров</th><th class="r">Оборот</th><th class="r">Комиссия</th><th class="r">Доход Bereke</th><th class="r">К выплате</th><th>Статус</th></tr>
    ${list.map((s) => `<tr class="tap" onclick="openSeller(${s.id})"><td><b>${esc(s.name)}</b><div class="sub">${esc(s.legal_name)} · ${esc(s.address.split(',')[0])}</div></td><td class="r num">${s.products.length}</td><td class="r num">${s.n}</td><td class="r num">${som(s.gmv)}</td><td class="r num">${pct(s.commission_pct)}</td><td class="r num">${som(s.com)}</td><td class="r num">${s.balance > 0 ? som(s.balance) : '—'}</td><td><span class="badge ${SST[s.status][1]}">${SST[s.status][0]}</span></td></tr>`).join('') || '<tr><td colspan="8" class="o-empty">Продавцов нет</td></tr>'}</table></div>
    <p class="o-note">Оборот, договоры и доход — ${r.label}. Товары заблокированных продавцов и продавцов на проверке не показываются в приложении.</p></div>`;
}
function openSeller(id) { O.drawer = { type: 'seller', id, anim: true }; view(); }
function sellerDrawer(s) {
  const isNew = !s, x = s || { name: '', legal_name: '', inn: '', address: '', phone: '', contact: '', bank: '', account: '', commission_pct: 5, status: 'pending', products: [], balance: 0 };
  const f = (k, label, ph = '', type = 'text') => `<div class="field"><label>${label}</label><input class="input" id="s_${k}" type="${type}" value="${esc(x[k])}" placeholder="${ph}"${type === 'number' ? ' step="0.5" min="0" max="30"' : ''}></div>`;
  const all = s ? M.signed.filter((a) => a.seller_id === s.id) : [], pays = s ? M.payouts.filter((p) => p.seller_id === s.id).sort((a, b) => b.at - a.at).slice(0, 6) : [];
  return `<div class="dr-h"><div><h2>${isNew ? 'Новый продавец' : esc(x.name)}</h2><div class="sub">${isNew ? 'Магазин-партнёр, который продаёт товары в рассрочку через Bereke' : `${esc(x.legal_name)} · партнёр с ${dstr(new Date(x.created_at))}`}</div></div>${isNew ? '' : `<span class="badge ${SST[x.status][1]}">${SST[x.status][0]}</span>`}</div>
    ${isNew ? '' : `<div class="dr-stats"><div><span>Оборот всего</span><b class="num">${som(all.reduce((y, a) => y + a.price, 0))}</b></div><div><span>Выплачено</span><b class="num">${som(x.paidOut)}</b></div><div><span>К выплате</span><b class="num">${som(Math.max(0, x.balance))}</b></div></div>
    ${x.balance > 0 ? `<div class="dr-pay"><div><b>${som(x.balance)}</b><div class="sub">${all.length} ${plural(all.length, 'договор', 'договора', 'договоров')}: цена − взнос клиента − комиссия ${pct(x.commission_pct)}, минус прошлые выплаты</div></div><button class="btn btn-primary btn-sm" onclick="payout(${x.id})" ${x.status === 'blocked' ? 'disabled title="Продавец заблокирован"' : ''}>Выплатить</button></div>` : ''}`}
    <div class="dr-sec">Условия и статус</div>
    <div class="o-form2">${f('commission_pct', 'Комиссия Bereke, %', '5', 'number')}<div class="field"><label>Статус</label><select class="input" id="s_status">${Object.entries(SST).map(([k, [n]]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <div class="dr-sec">Реквизиты</div>
    <div class="o-form2">${f('name', 'Название магазина', 'Например, Техно Плюс')}${f('legal_name', 'Юридическое лицо', 'ОсОО «…» или ИП …')}${f('inn', 'ИНН', '14 цифр')}${f('address', 'Адрес', 'Город, улица, дом')}
      ${f('contact', 'Контактное лицо', 'ФИО')}${f('phone', 'Телефон — вход в кабинет по SMS', '+996 …')}${f('bank', 'Банк', 'Айыл Банк')}${f('account', 'Расчётный счёт', '16 цифр')}</div>
    <div class="dr-act"><button class="btn btn-primary" onclick="saveSeller(${isNew ? 0 : x.id})">${isNew ? 'Добавить продавца' : 'Сохранить изменения'}</button></div>
    ${isNew ? '' : `<div class="dr-sec">Товары · ${x.products.length}</div>${x.products.map((p) => `<div class="dr-row"><div><b>${esc(p.brand)} ${esc(p.name)}</b><div class="sub">${esc(M.cats.get(p.category) || p.category)}</div></div><div class="r">${p.active ? '<span class="badge badge-green">На витрине</span>' : '<span class="badge badge-gray">Скрыт</span>'}</div></div>`).join('') || '<div class="o-empty">Товары продавец добавляет сам в кабинете продавца</div>'}
    <div class="dr-sec">Последние выплаты</div>${pays.map((p) => `<div class="dr-row"><div><b>${esc(p.reference)}</b><div class="sub">${dtstr(p.at)} · ${esc(x.bank)} ${esc(x.account ? '•••• ' + x.account.slice(-4) : '')}</div></div><div class="r num">${som(p.amount)}</div></div>`).join('') || '<div class="o-empty">Выплат ещё не было</div>'}`}`;
}
function saveSeller(id) {
  const b = {}; ['name', 'legal_name', 'inn', 'address', 'contact', 'phone', 'bank', 'account', 'status'].forEach((k) => (b[k] = $('s_' + k).value.trim()));
  b.commission_pct = Number($('s_commission_pct').value);
  if (b.inn && !/^\d{14}$/.test(b.inn)) return toast('ИНН — 14 цифр', true);
  if (b.account && !/^\d{16}$/.test(b.account)) return toast('Расчётный счёт — 16 цифр', true);
  act(async () => { const s = id ? await API.put('/owner/sellers/' + id, b) : await API.post('/owner/sellers', b); O.drawer = { type: 'seller', id: s.id }; }, id ? 'Изменения сохранены' : 'Продавец добавлен');
}
function payout(id) { const s = M.sellerById.get(id); if (!confirm(`Перечислить ${som(s.balance)} продавцу «${s.name}» на счёт ${s.account || '—'}?`)) return; act(() => API.post(`/owner/sellers/${id}/payout`), 'Выплата создана'); }

/* ---------- операции ---------- */
function txsView() {
  const r = range(), q = O.q.trim().toLowerCase();
  const list = M.txs.filter((t) => inR(t.at, r) && (O.tf === 'all' || t.status === O.tf) && (O.tk === 'all' || t.kind === O.tk))
    .filter((t) => !q || t.number.includes(q) || t.a.number.toLowerCase().includes(q) || (t.user && t.user.name.toLowerCase().includes(q))).sort((a, b) => b.at - a.at);
  const ok = list.filter((t) => t.status === 'success'), bad = list.filter((t) => t.status === 'declined');
  return `<div class="stat-grid">${kpi('Успешных операций', sum(ok.length), som(ok.reduce((x, t) => x + t.amount, 0)))}${kpi('Автосписания', sum(ok.filter((t) => t.kind === 'autopay').length), som(ok.filter((t) => t.kind === 'autopay').reduce((x, t) => x + t.amount, 0)))}
    ${kpi('Досрочные погашения', sum(ok.filter((t) => t.kind === 'early').length), som(ok.filter((t) => t.kind === 'early').reduce((x, t) => x + t.amount, 0)))}${kpi('Отказы банка', sum(bad.length), som(bad.reduce((x, t) => x + t.amount, 0)) + ' не списано')}</div>
  <div class="card"><div class="card-head o-wrapc"><div class="chips">${[['all', 'Все'], ['success', 'Успешные'], ['declined', 'Отказы']].map(([id, n]) => `<button class="${O.tf === id ? 'on' : ''}" onclick="O.tf='${id}';O.limit=50;view()">${n}</button>`).join('')}
      <select class="select-mini" onchange="O.tk=this.value;O.limit=50;view()">${[['all', 'Все типы'], ...Object.entries(KIND)].map(([v, n]) => `<option value="${v}" ${O.tk === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="o-search">${I('search', 16)}<input id="q" placeholder="Клиент, договор или № операции" value="${esc(O.q)}" oninput="O.q=this.value;O.limit=50;rerenderKeep('q')"></div></div>
    <div class="o-sumline">${list.length} ${plural(list.length, 'операция', 'операции', 'операций')} ${r.label}<button class="btn btn-ghost btn-sm" onclick="exportTxs()">${I('download', 15, 2)}CSV</button></div>
    <div class="table-wrap"><table><tr><th>Дата</th><th>№ операции</th><th>Клиент</th><th>Договор</th><th>Тип</th><th>Карта</th><th class="r">Сумма</th><th>Статус</th></tr>
    ${list.slice(0, O.limit).map((t) => `<tr><td class="num">${dtstr(t.at)}</td><td class="num">${esc(t.number)}</td><td>${t.user ? `<a href="#" onclick="openUser(${t.user.id});return false">${esc(t.user.name)}</a>` : '—'}</td><td class="num">${esc(t.a.number)}</td><td>${KIND[t.kind]}</td><td>${esc(t.card || '—')}</td>
      <td class="r num">${som(t.amount)}</td><td>${t.status === 'success' ? '<span class="badge badge-green">Проведена</span>' : `<span class="badge badge-red" title="${esc(t.reason)}">Отказ</span><div class="sub">${esc(t.reason)}</div>`}</td></tr>`).join('') || '<tr><td colspan="8" class="o-empty">Операций за период нет</td></tr>'}</table></div>
    ${list.length > O.limit ? `<button class="btn btn-outline btn-sm o-more" onclick="O.limit+=100;view()">Показать ещё ${Math.min(100, list.length - O.limit)} из ${list.length - O.limit}</button>` : ''}</div>`;
}
function exportTxs() {
  const r = range(); csv('transactions', ['Дата', '№ операции', 'Клиент', 'Телефон', 'Договор', 'Продавец', 'Тип', 'Карта', 'Сумма', 'Статус', 'Причина отказа'],
    M.txs.filter((t) => inR(t.at, r)).sort((a, b) => b.at - a.at).map((t) => [dtstr(t.at), t.number, t.user ? t.user.name : '', t.user ? t.user.phone : '', t.a.number, t.a.seller ? t.a.seller.name : '', KIND[t.kind], t.card, t.amount, t.status === 'success' ? 'Проведена' : 'Отказ', t.reason]));
}

/* ---------- выплаты ---------- */
function payoutsView() {
  const r = range(), due = M.sellers.filter((s) => s.balance > 0).sort((a, b) => b.balance - a.balance), hist = M.payouts.filter((p) => inR(p.at, r)).sort((a, b) => b.at - a.at);
  return `<div class="card"><div class="card-head"><h3>К выплате сейчас · ${som(due.reduce((x, s) => x + s.balance, 0))}</h3></div>
    <div class="table-wrap"><table><tr><th>Продавец</th><th>Банк и счёт</th><th class="r">Договоров без выплаты</th><th class="r">Сумма</th><th></th></tr>
    ${due.map((s) => { const last = M.payouts.filter((p) => p.seller_id === s.id).reduce((m, p) => (p.at > m ? p.at : m), new Date(0)); const n = M.signed.filter((a) => a.seller_id === s.id && a.signed > last).length;
      return `<tr><td><b>${esc(s.name)}</b><div class="sub">${esc(s.legal_name)}</div></td><td>${esc(s.bank)}<div class="sub num">${esc(s.account)}</div></td><td class="r num">${n}</td><td class="r num"><b>${som(s.balance)}</b></td><td class="r"><button class="btn btn-primary btn-sm" onclick="payout(${s.id})" ${s.status === 'blocked' ? 'disabled' : ''}>Выплатить</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="o-empty">Все продавцы рассчитаны</td></tr>'}</table></div>
    <p class="o-note">По договорам, подписанным после последней выплаты. Демо-история: выплаты по понедельникам за прошлую неделю. Перевод выполняется банком по реквизитам продавца.</p></div>
  <div class="card"><div class="card-head"><h3>История выплат · ${som(hist.reduce((x, p) => x + p.amount, 0))} ${r.label}</h3>
    <button class="btn btn-ghost btn-sm" onclick="csv('payouts',['Дата','Платёжное поручение','Продавец','Банк','Счёт','Сумма'],M.payouts.filter((p)=>inR(p.at,range())).map((p)=>[dtstr(p.at),p.reference,p.seller.name,p.seller.bank,p.seller.account,p.amount]))">${I('download', 15, 2)}CSV</button></div>
    <div class="table-wrap"><table><tr><th>Дата</th><th>Поручение</th><th>Продавец</th><th>Счёт</th><th class="r">Сумма</th></tr>
    ${hist.slice(0, O.limit).map((p) => `<tr><td class="num">${dtstr(p.at)}</td><td class="num">${esc(p.reference)}</td><td><a href="#" onclick="openSeller(${p.seller_id});return false">${esc(p.seller.name)}</a></td><td class="num">${esc(p.seller.bank)} •••• ${esc((p.seller.account || '').slice(-4))}</td><td class="r num">${som(p.amount)}</td></tr>`).join('') || '<tr><td colspan="5" class="o-empty">Выплат за период нет</td></tr>'}</table></div>
    ${hist.length > O.limit ? `<button class="btn btn-outline btn-sm o-more" onclick="O.limit+=100;view()">Показать ещё</button>` : ''}</div>`;
}

/* ---------- сотрудники ---------- */
function staffView() {
  const sName = (id) => (M.sellerById.get(id) || {}).name || '';
  return `<div class="card"><div class="card-head"><h3>Доступы к системе</h3></div>
    <div class="table-wrap"><table><tr><th>Пользователь</th><th>Телефон</th><th>Роль</th><th>Что доступно</th><th>С</th></tr>
    ${M.staff.map((s) => `<tr><td><b>${esc(s.name)}</b>${s.seller_id ? `<div class="sub">${esc(sName(s.seller_id))}</div>` : ''}</td><td class="num">${esc(s.phone)}</td><td><span class="badge ${s.role === 'owner' ? 'badge-solid' : 'badge-gray'}">${ROLE[s.role] || s.role}</span></td>
      <td class="o-small">${s.role === 'owner' ? 'Всё: финансы, отчёты, заявки, напоминания, пользователи, продавцы, выплаты' : s.role === 'seller' ? 'Свой магазин: дашборд продаж и каталог товаров' : 'Нет доступа к интерфейсу'}</td><td class="num">${dstr(new Date(s.created_at))}</td></tr>`).join('')}</table></div>
    <p class="o-note">Владелец входит по паролю и коду из SMS; восстановление пароля владельца по SMS отключено. Продавец входит по SMS-коду на телефон магазина — телефон задаётся в карточке продавца. Продавцы не видят комиссию, выплаты и данные других магазинов.</p></div>`;
}

/* ---------- заявки (модерация) ---------- */
const AST = { awaiting: ['Ждёт получения товара', 'badge-amber'], canceled: ['Отменена', 'badge-gray'], offers: ['Ждёт выбора банка', 'badge-amber'], review: ['На проверке', 'badge-amber'], approved: ['Одобрено', 'badge-green'], signed: ['Подписано', 'badge-green'], rejected: ['Отказ', 'badge-red'], new: ['Новая', 'badge-gray'] };
const scoreColor = (v) => v >= 60 ? 'background:var(--brand-50);color:var(--brand-700)' : v >= 30 ? 'background:var(--accent-50);color:var(--amber-ink)' : 'background:var(--danger-50);color:var(--danger)';
async function extra(key, fn) {
  if (O.extra && O.extra.key === key) return O.extra.data;
  O.extra = { key, data: null };
  try { O.extra.data = await fn(); } catch (e) { O.extra.data = { error: e.message }; }
  view(); return null;
}
function appsView() {
  O.af = O.af || 'review';
  const data = O.extra && O.extra.key === 'apps:' + O.af ? O.extra.data : (extra('apps:' + O.af, () => API.get('/admin/applications' + (O.af === 'all' ? '' : '?status=' + O.af))), null);
  const cnt = (st) => (st === 'all' ? M.apps.length : M.apps.filter((a) => a.status === st).length), q = O.q.trim().toLowerCase();
  const list = Array.isArray(data) ? data.filter((a) => !q || a.number.toLowerCase().includes(q) || a.client.toLowerCase().includes(q) || a.device.toLowerCase().includes(q)) : [];
  return `<div class="card"><div class="card-head o-wrapc"><div class="chips">${[['review', 'На проверке'], ['offers', 'Ждут выбора банка'], ['awaiting', 'Ждут выдачи товара'], ['approved', 'Банк выбран, ждут подписи'], ['signed', 'Подписано'], ['rejected', 'Отказ'], ['all', 'Все']].map(([id, n]) => `<button class="${O.af === id ? 'on' : ''}" onclick="O.af='${id}';O.limit=50;view()">${n} <span>${cnt(id)}</span></button>`).join('')}</div>
    <div class="o-search">${I('search', 16)}<input id="q" placeholder="Клиент, договор или товар" value="${esc(O.q)}" oninput="O.q=this.value;rerenderKeep('q')"></div></div>
    ${data && data.error ? `<div class="err">${esc(data.error)}</div>` : ''}
    <div class="table-wrap"><table><tr><th>Заявка</th><th>Клиент</th><th>Товар и условия</th><th class="r">Сумма</th><th>Скоринг</th><th>KYC</th><th>Статус</th><th></th></tr>
    ${!data ? '<tr><td colspan="8" class="o-empty">Загружаем…</td></tr>' : list.slice(0, O.limit).map((a) => `<tr><td class="num">${esc(a.number)}<div class="sub">${new Date(a.created_at).toLocaleDateString('ru-RU')}</div></td>
      <td><b>${esc(a.client)}</b><div class="sub">${esc(a.phone)}${a.pin ? ` · ПИН ${esc(a.pin)}` : ''}</div></td>
      <td>${esc(a.device)}${a.color ? `, ${esc(a.color)}` : ''}<div class="sub">${a.months} мес · ${esc(a.employer)}, доход ${som(a.income)}</div></td>
      <td class="r num"><b>${som(a.total)}</b><div class="sub">${som(a.monthly)}/мес</div></td><td><span class="score" style="${scoreColor(a.score)}">${a.score}</span><div class="sub">${esc(a.score_note)}</div></td>
      <td>${a.kyc === 'Проверен' ? `<span class="badge badge-green">${I('check', 12, 3)}Да</span>` : '<span class="badge badge-gray">Нет</span>'}</td><td><span class="badge ${AST[a.status][1]}">${AST[a.status][0]}</span></td>
      <td class="r" style="white-space:nowrap">${a.status === 'review' ? `<button class="btn btn-primary btn-sm" onclick="decide(${a.id},'approve')">Одобрить</button> <button class="btn btn-outline btn-sm" onclick="decide(${a.id},'reject')">Отклонить</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="8" class="o-empty">${O.af === 'review' ? 'Все заявки рассмотрены — новые появятся, когда скоринг отправит заявку на ручную проверку' : 'Заявок нет'}</td></tr>`}</table></div>
    ${list.length > O.limit ? `<button class="btn btn-outline btn-sm o-more" onclick="O.limit+=100;view()">Показать ещё ${Math.min(100, list.length - O.limit)} из ${list.length - O.limit}</button>` : ''}
    <p class="o-note">Скоринг одобряет заявку автоматически при нагрузке до 35% дохода, при 35–50% — отправляет на ручную проверку, выше — отказ. Клиент получает уведомление о решении.</p></div>`;
}
const decide = (id, d) => act(async () => { await API.post(`/admin/applications/${id}/${d}`); O.extra = null; }, d === 'approve' ? 'Заявка одобрена — клиент получил уведомление' : 'Заявка отклонена');

/* ---------- напоминания ---------- */
function remindView() {
  const data = O.extra && O.extra.key === 'remind' ? O.extra.data : (extra('remind', async () => { const [stats, upcoming] = await Promise.all([API.get('/admin/stats'), API.get('/admin/upcoming?days=14')]); return { stats, upcoming }; }), null);
  if (!data) return '<div class="card"><div class="o-empty">Загружаем…</div></div>';
  if (data.error) return `<div class="err">${esc(data.error)}</div>`;
  const s = data.stats, R = O.runRes;
  return `<div class="stat-grid">${kpi('Отправлено уведомлений', sum(s.notifications || 0), 'push в приложении')}${kpi('Из них SMS', sum(s.sms_sent || 0), 'по настройкам клиента')}
    ${kpi('Платежей за 14 дней', sum(data.upcoming.filter((u) => u.days >= 0).length), som(data.upcoming.filter((u) => u.days >= 0).reduce((x, u) => x + u.amount, 0)))}${kpi('Просрочено', sum(data.upcoming.filter((u) => u.days < 0).length), som(data.upcoming.filter((u) => u.days < 0).reduce((x, u) => x + u.amount, 0)))}</div>
  <div class="card"><div class="card-head"><h3>Рассылка напоминаний</h3></div>
    <p class="o-note" style="margin:0 0 12px">Ежедневная задача: напоминания за 3 и 1 день, в день платежа — автосписание с карты, при просрочке — уведомления на 1, 3 и 7 день. В продакшене запускается планировщиком в 10:00; здесь можно прогнать её на любую дату.</p>
    <div class="o-tools"><input class="input" type="date" id="runDate" value="${O.runDate || dayKey(new Date())}" style="width:170px;height:38px;font-size:14px">
      <button class="btn btn-primary btn-sm" onclick="runReminders()">${I('send', 16, 2)}Запустить рассылку</button>
      ${R ? `<span class="badge badge-green">${R.date.split('-').reverse().join('.')}: напоминаний ${R.created.reminder}, автосписаний ${R.created.autopay}${R.created.autopay_fail ? `, отказов ${R.created.autopay_fail}` : ''}, «день платежа» ${R.created.due}, просрочек ${R.created.overdue}</span>` : ''}</div></div>
  <div class="card"><div class="card-head"><h3>Платежи на ближайшие 14 дней и просроченные</h3></div>
    <div class="table-wrap"><table><tr><th>Дата платежа</th><th>Клиент</th><th>Договор</th><th class="r">Сумма</th><th>Способ</th><th>Статус</th></tr>
    ${data.upcoming.slice(0, O.limit).map((u) => `<tr><td class="num"><b>${u.due_date.split('-').reverse().join('.')}</b><div class="sub">${u.days < 0 ? 'просрочка ' + -u.days + ' дн.' : u.days === 0 ? 'сегодня' : 'через ' + u.days + ' дн.'}</div></td>
      <td><b>${esc(u.client)}</b><div class="sub">${esc(u.phone)}</div></td><td class="num">${esc(u.number)}</td><td class="r num"><b>${som(u.amount)}</b></td>
      <td>${u.auto_pay ? '<span class="badge badge-green">Автосписание</span>' : '<span class="badge badge-gray">Вручную</span>'}</td>
      <td>${u.days < 0 ? '<span class="badge badge-red">Просрочен</span>' : u.days <= 3 ? '<span class="badge badge-amber">Напомнили</span>' : '<span class="badge badge-gray">Ожидается</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="o-empty">В ближайшие 14 дней платежей нет</td></tr>'}</table></div>
    ${data.upcoming.length > O.limit ? `<button class="btn btn-outline btn-sm o-more" onclick="O.limit+=100;view()">Показать ещё</button>` : ''}</div>`;
}
const runReminders = () => act(async () => { O.runDate = $('runDate').value; O.runRes = await API.post('/admin/reminders/run', { date: O.runDate }); O.extra = null; }, 'Рассылка выполнена');

/* ---------- боковая панель ---------- */
function drawerView() {
  const d = O.drawer, body = d.type === 'user' ? (M.userById.get(d.id) ? userDrawer(M.userById.get(d.id)) : '<div class="o-empty">Пользователь скрыт фильтром</div>') : sellerDrawer(d.id ? M.sellerById.get(d.id) : null);
  const anim = d.anim ? ' in' : ''; d.anim = false;
  return `<div class="dr-bg${anim}" onclick="O.drawer=null;view()"></div><aside class="drawer${anim}" role="dialog" aria-modal="true"><button class="dr-x" onclick="O.drawer=null;view()" aria-label="Закрыть">${I('x', 20, 2)}</button>${body}</aside>`;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && O.drawer) { O.drawer = null; view(); } });
document.addEventListener('bereke-theme', () => view());
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.some((x) => x[0] === t) && t !== O.tab) go(t); });
if (!TABS.some((x) => x[0] === O.tab)) O.tab = 'dash';
load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- акт выдачи: пакет доказательств для споров ---------- */
async function openAct(appId) {
  const w = window.open('', '_blank', 'width=760,height=900'); if (!w) return toast('Разрешите всплывающие окна', true);
  w.document.write('<p style="font-family:system-ui;padding:20px">Загружаем акт…</p>');
  try {
    const r = await API.get('/owner/acts/' + appId), e = r.evidence || {}, g = e.geo;
    const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
    w.document.open(); w.document.write(`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>Акт выдачи ${esc(r.number)}</title><style>body{font-family:system-ui,sans-serif;color:#15171A;padding:28px;max-width:720px;margin:auto;font-size:14px;line-height:1.5}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin:14px 0}td{border:1px solid #ddd;padding:7px 10px;vertical-align:top}td:first-child{width:38%;color:#555}code{font-size:12px;word-break:break-all}.n{color:#666;font-size:12px}</style></head><body>
      <h1>Акт приёма-передачи · договор ${esc(r.number)}</h1><p>${esc(r.act_text)}</p>
      <h2 style="font-size:16px">Доказательства подписания</h2><table>
      ${row('Покупатель', esc(r.buyer) + ', тел. ' + esc(e.phone || ''))}${row('Продавец', esc(r.seller))}${row('IMEI / серийный номер', esc(r.imei))}
      ${row('QR создан продавцом', new Date(r.created_at).toLocaleString('ru-RU'))}${row('QR отсканирован покупателем', e.scanned_at ? new Date(e.scanned_at).toLocaleString('ru-RU') : '—')}${row('Акт подписан (код из SMS)', e.confirmed_at ? new Date(e.confirmed_at).toLocaleString('ru-RU') : '—')}
      ${row('Геолокация покупателя', g ? `${g.lat}, ${g.lng}${g.accuracy ? ' (±' + g.accuracy + ' м)' : ''} · <a href="https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=18/${g.lat}/${g.lng}">на карте</a>` : 'не передана покупателем')}
      ${row('Устройство', esc(e.device || '—'))}${row('IP-адрес', esc(e.ip || '—'))}${row('Фото товара от продавца', r.photo ? 'приложено' : 'нет')}
      ${row('SHA-256 акта и доказательств', '<code>' + esc(r.act_hash) + '</code>')}</table>
      <p class="n">Хеш позволяет доказать, что текст акта и данные подписания не менялись после подписи. Сформировано в панели владельца Bereke ${new Date().toLocaleString('ru-RU')}.</p>
      <script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close();
  } catch (e) { w.document.body.innerHTML = '<p style="font-family:system-ui;padding:20px;color:#c00">' + esc(e.message) + '</p>'; }
}

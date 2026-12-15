/* Demo-режим: полная эмуляция API в браузере (localStorage). Включается автоматически,
   если бэкенд недоступен (например, статический хостинг) — для презентаций без сервера. */
const Mock = (() => {
  const KEY = 'bereke_mock_v1', TERMS = [3, 6, 12, 24], ADMIN = '+996555000000';
  const SEED = [
    ['Apple', 'iPhone 15', 89900, 'Чёрный титан', '#27272A', ['128 ГБ', '256 ГБ', '512 ГБ'], 10],
    ['Apple', 'iPhone 16 Pro', 124900, 'Пустынный титан', '#C2A887', ['256 ГБ', '512 ГБ', '1 ТБ'], 9],
    ['Samsung', 'Galaxy S24 Ultra', 108500, 'Серый', '#71717A', ['256 ГБ', '512 ГБ'], 8],
    ['Samsung', 'Galaxy A55 5G', 38900, 'Лайм', '#BEF264', ['128 ГБ', '256 ГБ'], 7],
    ['Xiaomi', 'Xiaomi 14T Pro', 54500, 'Синий', '#2563EB', ['256 ГБ', '512 ГБ'], 6],
    ['Xiaomi', 'Redmi Note 13 Pro+', 31900, 'Белый', '#F4F4F5', ['256 ГБ', '512 ГБ'], 8],
  ];
  const RU = { new: 'Новая', review: 'На проверке', approved: 'Одобрено', rejected: 'Отказ', signed: 'Подписано' };
  let db = JSON.parse(localStorage.getItem(KEY) || 'null') || {
    users: [{ id: 1, phone: ADMIN, name: 'Администратор Bereke', role: 'admin', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_selfie: false }],
    sessions: {}, products: SEED.map((s, i) => ({ id: i + 1, brand: s[0], name: s[1], price: s[2], color_name: s[3], color_hex: s[4], storages: s[5], popular: s[6], active: true })),
    apps: [], insts: [], otp: {},
  };
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const err = (status, detail) => Object.assign(new Error(detail), { status, detail });
  const phoneFmt = (p) => `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7, 10)} ${p.slice(10)}`;
  const normPhone = (p) => {
    const d = String(p).replace(/\D/g, '');
    if (d.startsWith('996') && d.length === 12) return '+' + d;
    if (d.length === 9) return '+996' + d;
    throw err(422, 'Неверный номер телефона (формат +996 XXX XXX XXX)');
  };
  const addMonths = (d, n) => { const t = new Date(d.getFullYear(), d.getMonth() + n, 1); t.setDate(Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); return t; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function calc(price, months, pct) {
    if (!TERMS.includes(months)) throw err(422, 'Недопустимый срок');
    if (pct < 0 || pct > 50) throw err(422, 'Недопустимый первоначальный взнос');
    const down = Math.round(price * pct / 100), rem = price - down, fin = rem * (months === 24 ? 1.12 : 1);
    return { price, months, down_pct: pct, down_amount: down, monthly: Math.round(fin / months), overpayment: Math.round(fin - rem), total: Math.round(down + fin) };
  }
  function score(income, monthly, total, limit) {
    if (total > limit) return [10, 'rejected', `Сумма превышает лимит ${limit} сом`];
    if (income <= 0) return [20, 'review', 'Доход не указан — ручная проверка'];
    const r = monthly / income, pts = Math.max(0, Math.min(100, Math.round(100 - r * 150))), pc = Math.round(r * 100) + '%';
    return r <= 0.35 ? [pts, 'approved', `Нагрузка ${pc} от дохода`] : r <= 0.5 ? [pts, 'review', `Повышенная нагрузка ${pc} — ручная проверка`] : [pts, 'rejected', `Нагрузка ${pc} от дохода слишком высокая`];
  }
  const meOut = (u) => ({ id: u.id, phone: phoneFmt(u.phone), name: u.name, role: u.role, credit_limit: u.credit_limit, card: u.card, kyc_id: u.kyc_id, kyc_selfie: u.kyc_selfie });
  const appOut = (a, admin) => {
    const u = db.users.find((x) => x.id === a.user_id);
    const o = { id: a.id, number: a.number, device: a.device, storage: a.storage, months: a.months, down_pct: a.down_pct, down_amount: a.down_amount, monthly: a.monthly, overpayment: a.overpayment, total: a.total, status: a.status, status_ru: RU[a.status], score_note: a.score_note, created_at: a.created_at };
    return admin ? { ...o, client: u.name || 'Без имени', phone: phoneFmt(u.phone), kyc: u.kyc_id && u.kyc_selfie ? 'Проверен' : 'Не пройден', score: a.score, employer: a.employer, income: a.income, contact: a.contact } : o;
  };
  const instOut = (i) => {
    const a = db.apps.find((x) => x.id === i.application_id), un = i.payments.filter((p) => !p.paid), nx = un[0];
    return { id: i.id, number: a.number, device: a.device, total: a.total, monthly: a.monthly, months_total: i.payments.length, months_paid: i.payments.length - un.length,
      next_date: nx ? nx.due_date : null, next_amount: nx ? nx.amount : 0, remaining: un.reduce((s, p) => s + p.amount, 0), auto_pay: i.auto_pay,
      status: i.status === 'closed' ? 'Погашена' : 'Активна', schedule: i.payments.map((p) => ({ number: p.number, due_date: p.due_date, amount: p.amount, paid: p.paid })) };
  };

  async function handle(method, url, body, token, isForm) {
    const [path, qs] = url.split('?'); let m;
    const ok = (v) => { save(); return JSON.parse(JSON.stringify(v)); };
    if (method === 'POST' && path === '/auth/request-otp') { const ph = normPhone(body.phone); db.otp[ph + ':login'] = '4829'; return ok({ sent: true, dev_code: '4829' }); }
    if (method === 'POST' && path === '/auth/verify') {
      const ph = normPhone(body.phone);
      if (db.otp[ph + ':login'] !== String(body.code).trim()) throw err(400, 'Неверный код');
      let u = db.users.find((x) => x.phone === ph);
      if (!u) { u = { id: db.users.length + 1, phone: ph, name: '', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_selfie: false }; db.users.push(u); }
      const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id;
      return ok({ token: t, user: meOut(u) });
    }
    if (method === 'GET' && path === '/products') return ok(db.products.filter((p) => p.active).sort((a, b) => b.popular - a.popular));
    if (method === 'POST' && path === '/calc') {
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      return calc(p.price + p.storages.indexOf(body.storage) * 10000, body.months, body.down_pct);
    }
    const u = db.users.find((x) => x.id === db.sessions[token]);
    if (!u) throw err(401, 'Требуется авторизация');
    const admin = () => { if (u.role !== 'admin') throw err(403, 'Только для сотрудников Bereke'); };
    if (path === '/me') { if (method === 'PATCH') { if (!body.name || body.name.trim().length < 2) throw err(422, 'Укажите ФИО'); u.name = body.name.trim(); save(); } return meOut(u); }
    if (method === 'POST' && path === '/me/card') { u.card = u.card.includes('4821') ? 'Visa MBank •••• 9104' : 'Элкарт •••• 4821'; return ok(meOut(u)); }
    if (method === 'POST' && (m = path.match(/^\/kyc\/(id|selfie)$/))) { u[m[1] === 'id' ? 'kyc_id' : 'kyc_selfie'] = true; return ok(meOut(u)); }
    if (method === 'POST' && path === '/applications') {
      if (!u.kyc_id || !u.kyc_selfie) throw err(400, 'Сначала пройдите KYC: фото документа и селфи');
      if (!u.name) throw err(400, 'Укажите ФИО в профиле');
      if (!body.employer || body.employer.trim().length < 2 || !(body.income > 0) || !body.contact || body.contact.trim().length < 3) throw err(422, 'Проверьте заполнение полей');
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      const c = calc(p.price + p.storages.indexOf(body.storage) * 10000, body.months, body.down_pct);
      const [pts, st, note] = score(body.income, c.monthly, c.total, u.credit_limit);
      const a = { id: db.apps.length + 1, number: `BRK-${new Date().getFullYear()}-${db.apps.length + 101}`, user_id: u.id, device: `${p.name} ${body.storage}`, storage: body.storage,
        months: c.months, down_pct: c.down_pct, down_amount: c.down_amount, monthly: c.monthly, overpayment: c.overpayment, total: c.total,
        employer: body.employer.trim(), income: body.income, contact: body.contact.trim(), score: pts, score_note: note, status: st, created_at: new Date().toISOString() };
      db.apps.push(a); return ok(appOut(a));
    }
    if (method === 'GET' && path === '/applications') return ok(db.apps.filter((a) => a.user_id === u.id).reverse().map((a) => appOut(a)));
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/(sign-code|sign)$/))) {
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!a) throw err(404, 'Заявка не найдена');
      if (a.status !== 'approved') throw err(400, 'Заявка не одобрена или уже подписана');
      if (m[2] === 'sign-code') { db.otp[u.phone + ':sign' + a.id] = '7319'; return ok({ sent: true, dev_code: '7319' }); }
      if (db.otp[u.phone + ':sign' + a.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      const fin = Math.round(a.total - a.down_amount), base = Math.round(fin / a.months), start = new Date(), payments = [];
      for (let n = 1; n <= a.months; n++) payments.push({ number: n, due_date: iso(addMonths(start, n)), amount: n < a.months ? base : fin - base * (a.months - 1), paid: false });
      const i = { id: db.insts.length + 1, application_id: a.id, user_id: u.id, status: 'active', auto_pay: true, payments };
      a.status = 'signed'; db.insts.push(i); return ok(instOut(i));
    }
    if (method === 'GET' && path === '/installments') return ok(db.insts.filter((i) => i.user_id === u.id).reverse().map(instOut));
    if (method === 'POST' && (m = path.match(/^\/installments\/(\d+)\/(pay|pay-early|autopay)$/))) {
      const i = db.insts.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!i) throw err(404, 'Рассрочка не найдена');
      if (m[2] === 'autopay') i.auto_pay = !i.auto_pay;
      else {
        const un = i.payments.filter((p) => !p.paid); if (!un.length) throw err(400, 'Рассрочка уже погашена');
        (m[2] === 'pay' ? [un[0]] : un).forEach((p) => (p.paid = true));
        if (i.payments.every((p) => p.paid)) i.status = 'closed';
      }
      return ok(instOut(i));
    }
    /* admin */
    if (path.startsWith('/admin/')) admin();
    if (path === '/admin/stats') {
      const today = iso(new Date()), pays = db.insts.flatMap((i) => i.payments).filter((p) => !p.paid), by = {};
      db.apps.forEach((a) => (by[a.status] = (by[a.status] || 0) + 1));
      const out = pays.reduce((s, p) => s + p.amount, 0), od = pays.filter((p) => p.due_date < today).reduce((s, p) => s + p.amount, 0);
      return ok({ issued_total: db.apps.filter((a) => a.status === 'signed').reduce((s, a) => s + a.total, 0), applications: by, overdue_amount: od, outstanding: out, npl_pct: out ? Math.round(od / out * 1000) / 10 : 0, products: db.products.filter((p) => p.active).length });
    }
    if (method === 'GET' && path === '/admin/applications') { const st = new URLSearchParams(qs || '').get('status'); return ok(db.apps.filter((a) => !st || a.status === st).reverse().map((a) => appOut(a, true))); }
    if (method === 'POST' && (m = path.match(/^\/admin\/applications\/(\d+)\/(approve|reject)$/))) {
      const a = db.apps.find((x) => x.id === +m[1]); if (!a) throw err(404, 'Заявка не найдена');
      if (!['review', 'new'].includes(a.status)) throw err(400, 'Заявка уже обработана');
      a.status = m[2] === 'approve' ? 'approved' : 'rejected'; return ok(appOut(a, true));
    }
    if (path === '/admin/products') {
      if (method === 'GET') return ok(db.products);
      if (!body.brand || !body.name || !(body.price > 0) || !body.storages?.length) throw err(422, 'Проверьте заполнение полей');
      const p = { id: db.products.length + 1, popular: 5, active: true, ...body }; db.products.push(p); return ok(p);
    }
    if (method === 'PUT' && (m = path.match(/^\/admin\/products\/(\d+)$/))) { const p = db.products.find((x) => x.id === +m[1]); Object.assign(p, body, { id: p.id }); return ok(p); }
    if (path === '/admin/clients') return ok(db.users.filter((x) => x.role === 'client').reverse().map((x) => ({ id: x.id, name: x.name, phone: phoneFmt(x.phone), credit_limit: x.credit_limit })));
    if (method === 'PUT' && (m = path.match(/^\/admin\/clients\/(\d+)\/limit$/))) { const c = db.users.find((x) => x.id === +m[1]); c.credit_limit = body.credit_limit; return ok({ id: c.id, credit_limit: c.credit_limit }); }
    throw err(404, 'Не найдено');
  }
  return { handle, reset: () => { localStorage.removeItem(KEY); location.reload(); } };
})();

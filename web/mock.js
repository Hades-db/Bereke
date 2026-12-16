/* Demo-режим: полная эмуляция API в браузере (localStorage). Включается автоматически,
   если бэкенд недоступен (например, статический хостинг) — для презентаций без сервера. */
const Mock = (() => {
  const KEY = 'bereke_mock_v7', TERMS = [3, 6, 12, 24], ADMIN = '+996555000000';
  // Сгенерировано из backend/app/main.py (SEED_PRODUCTS, CATEGORIES): category, brand, name, price, variants, label, step, popular, colors[, variant prices]
  const SEED = [["phones", "Apple", "iPhone 16 Pro", 124900, ["128 ГБ", "256 ГБ", "512 ГБ", "1 ТБ"], "Память", 10000, 10, [["Desert Titanium", "#C8A68A"], ["Natural Titanium", "#BDB6AA"], ["Black Titanium", "#3B3B3D"]]], ["phones", "Apple", "iPhone 15", 79900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 10000, 9, [["Black", "#2E3035"], ["Blue", "#D5DEE6"], ["Pink", "#F2D9DA"]]], ["phones", "Samsung", "Galaxy S24 Ultra", 108500, ["256 ГБ", "512 ГБ"], "Память", 10000, 8, [["Titanium Gray", "#7E7D79"], ["Titanium Black", "#2F3033"], ["Titanium Violet", "#4F4A5C"]]], ["phones", "Samsung", "Galaxy A55 5G", 38900, ["128 ГБ", "256 ГБ"], "Память", 5000, 7, [["Awesome Navy", "#2B3445"], ["Awesome Lilac", "#CDBFE0"], ["Awesome Iceblue", "#C7DDEA"]]], ["phones", "Xiaomi", "Xiaomi 14T Pro", 54500, ["256 ГБ", "512 ГБ"], "Память", 8000, 6, [["Titan Blue", "#3E5A7A"], ["Titan Black", "#2B2B2D"], ["Titan Gray", "#9A9C9E"]]], ["phones", "Xiaomi", "Redmi Note 13 Pro+", 31900, ["256 ГБ", "512 ГБ"], "Память", 5000, 8, [["Moonlight White", "#EEECE8"], ["Midnight Black", "#232427"], ["Aurora Purple", "#9C86C7"]]], ["laptops", "Apple", "MacBook Air 13 M3", 109900, ["8/256 ГБ", "16/512 ГБ", "24/1 ТБ"], "Конфигурация", 25000, 9, [["Midnight", "#2E3642"], ["Starlight", "#E3DCD0"], ["Space Gray", "#7D7E80"]]], ["laptops", "ASUS", "Vivobook 15 OLED", 52900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 7000, 7, [["Quiet Blue", "#3A4A66"], ["Cool Silver", "#C9CCCF"]]], ["laptops", "Lenovo", "IdeaPad Slim 5", 64900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 8000, 6, [["Cloud Grey", "#8E9196"], ["Abyss Blue", "#2D3B55"]]], ["tablets", "Apple", "iPad Air 11 M2", 69900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 12000, 8, [["Space Gray", "#6E6F72"], ["Blue", "#9DB3C9"], ["Purple", "#C8B9D8"]]], ["tablets", "Samsung", "Galaxy Tab S9 FE", 36900, ["128 ГБ", "256 ГБ"], "Память", 6000, 6, [["Gray", "#6F7378"], ["Mint", "#BFE3D3"], ["Lavender", "#CFC4E6"]]], ["tv", "Samsung", "Crystal UHD DU8000", 42900, ["50\"", "55\"", "65\""], "Диагональ", 12000, 8, [["Black", "#1F2022"]]], ["tv", "LG", "OLED evo C4", 129900, ["48\"", "55\""], "Диагональ", 20000, 7, [["Dark Silver", "#3A3B3E"]]], ["tv", "Xiaomi", "TV A Pro 2025", 24900, ["43\"", "50\"", "55\""], "Диагональ", 6000, 7, [["Black", "#1E1F21"]]], ["audio", "Apple", "AirPods Pro 2", 24900, ["USB-C"], "Версия", 0, 9, [["White", "#F4F4F2"]]], ["audio", "Sony", "WH-1000XM5", 32900, ["Стандарт"], "Комплект", 0, 7, [["Black", "#2A2A2C"], ["Silver", "#D9D6CF"], ["Midnight Blue", "#2C3A55"]]], ["audio", "JBL", "Tune 770NC", 9900, ["Стандарт"], "Комплект", 0, 6, [["Black", "#232325"], ["Blue", "#3E63B6"], ["White", "#EDEDEB"]]], ["watches", "Apple", "Watch Series 10", 39900, ["42 мм", "46 мм"], "Размер", 3000, 8, [["Jet Black", "#26272A"], ["Rose Gold", "#E3C3B5"], ["Silver", "#D6D8DA"]]], ["watches", "Samsung", "Galaxy Watch7", 22900, ["40 мм", "44 мм"], "Размер", 2500, 6, [["Green", "#4E5B4C"], ["Cream", "#E8E2D6"], ["Silver", "#C9CBCD"]]], ["appliances", "Samsung", "Холодильник RB38", 59900, ["385 л"], "Объём", 0, 7, [["Нержавейка", "#B9BDC1"], ["Графит", "#5A5D62"], ["Белый", "#F2F2F0"]]], ["appliances", "LG", "Стиральная машина AI DD", 34900, ["7 кг", "9 кг"], "Загрузка", 6000, 7, [["Белый", "#F3F3F1"], ["Графит", "#4D5055"]]], ["appliances", "Dyson", "Пылесос V15 Detect", 54900, ["Absolute"], "Комплектация", 0, 6, [["Yellow/Nickel", "#D8B13A"]]], ["gaming", "Sony", "PlayStation 5 Slim", 46900, ["Digital", "с дисководом"], "Версия", 6000, 9, [["White", "#F2F2F0"]]], ["gaming", "Nintendo", "Switch OLED", 29900, ["64 ГБ"], "Память", 0, 7, [["Neon Red/Blue", "#E60012"], ["White", "#EDEDEB"]]], ["jewelry", "SOKOLOV", "Кольцо с бриллиантом 0,3 кт", 89900, ["16", "16,5", "17", "17,5", "18"], "Размер", 0, 9, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"]]], ["jewelry", "SOKOLOV", "Серьги с бриллиантами", 64900, ["Пара"], "Комплект", 0, 8, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"]]], ["jewelry", "Bereke Gold", "Цепь «Бисмарк» 585", 54900, ["45 см", "50 см", "55 см"], "Длина", 6000, 8, [["Жёлтое золото 585", "#D9AE55"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Bereke Gold", "Обручальные кольца, пара", 39900, ["Подбор размера в салоне"], "Размеры", 0, 7, [["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Pandora", "Браслет Moments с шармами", 14900, ["17 см", "19 см", "21 см"], "Длина", 0, 6, [["Серебро 925", "#CFD3D6"], ["Розовое золото", "#E2A88F"]]], ["gold", "НБКР", "Мерный слиток золота 999,9", 11900, ["1 г", "2 г", "5 г", "10 г"], "Вес", 0, 9, [["Золото 999,9", "#D8B04C"]], [11900, 23400, 57500, 113900]], ["gold", "НБКР", "Мерный слиток серебра 999", 8900, ["50 г", "100 г", "250 г"], "Вес", 0, 6, [["Серебро 999", "#CDD1D5"]], [8900, 16900, 40900]]];
  const CATS = [["phones", "Смартфоны"], ["laptops", "Ноутбуки"], ["tablets", "Планшеты"], ["tv", "Телевизоры"], ["audio", "Наушники и аудио"], ["watches", "Умные часы"], ["appliances", "Бытовая техника"], ["gaming", "Игровые консоли"], ["jewelry", "Ювелирные украшения"], ["gold", "Золото и слитки"]];
  const RU = { new: 'Новая', review: 'На проверке', approved: 'Одобрено', rejected: 'Отказ', signed: 'Подписано' };
  let db = JSON.parse(localStorage.getItem(KEY) || 'null') || {
    users: [{ id: 1, phone: ADMIN, name: 'Администратор Bereke', role: 'admin', credit_limit: 150000, card: 'Элкарт •••• 4821', pin: '', kyc_id: false, kyc_id_back: false, kyc_selfie: false },
      { id: 2, phone: '+996777123456', name: 'Токтогулов Азамат', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', pin: '', kyc_id: false, kyc_id_back: false, kyc_selfie: false, pw: 'demo:Bereke2026', failed: 0, lockedUntil: 0 }],
    sessions: {}, products: SEED.map((s, i) => ({ id: i + 1, category: s[0], brand: s[1], name: s[2], price: s[3], storages: s[4], option_label: s[5], option_step: s[6], option_prices: s[9] || [], popular: s[7], color_name: s[8][0][0], color_hex: s[8][0][1], colors: s[8].map(([name, hex]) => ({ name, hex })), active: true })),
    apps: [], insts: [], otp: {}, notifs: [], cards: [], txs: [],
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
  const variantPrice = (p, v) => { const i = p.storages.indexOf(v); return p.option_prices && p.option_prices.length === p.storages.length ? p.option_prices[i] : p.price + i * (p.option_step ?? 10000); };
  const sha = async (t) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  const pwHash = async (ph, pw) => 'sha256:' + await sha('bereke:' + ph + ':' + pw);
  const pwCheck = async (u, pw) => (u.pw && u.pw.startsWith('demo:') ? u.pw === 'demo:' + pw : u.pw === await pwHash(u.phone, pw));
  const pwProblem = (pw) => (!pw || pw.length < 8 ? 'Пароль должен быть не короче 8 символов' : !/[A-Za-zА-Яа-яЁё]/.test(pw) || !/\d/.test(pw) ? 'Пароль должен содержать буквы и цифры' : null);
  const otpNew = (ph, purpose) => { const c = String(Math.floor(1000 + Math.random() * 9000)); db.otp[ph + ':' + purpose] = c; return c; };
  const session = (u) => { const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id; return { token: t, user: meOut(u) }; };
  const newUser = (ph) => { const u = { id: db.users.length + 1, phone: ph, name: '', pin: '', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_id_back: false, kyc_selfie: false, failed: 0, lockedUntil: 0 }; db.users.push(u); return u; };
  const kycDone = (u) => !!(u.kyc_id && u.kyc_id_back && u.kyc_selfie);
  const colorsOf = (p) => p.colors && p.colors.length ? p.colors : [{ name: p.color_name, hex: p.color_hex }];
  const meOut = (u) => ({ id: u.id, phone: phoneFmt(u.phone), name: u.name, role: u.role, credit_limit: u.credit_limit, card: u.card, pin: u.pin || '', has_password: !!u.pw, kyc_id: !!u.kyc_id, kyc_id_back: !!u.kyc_id_back, kyc_selfie: !!u.kyc_selfie });
  const appOut = (a, admin) => {
    const u = db.users.find((x) => x.id === a.user_id);
    const o = { id: a.id, number: a.number, device: a.device, storage: a.storage, color: a.color, product_id: a.product_id, price: a.price, financed: a.total - a.down_amount, months: a.months, down_pct: a.down_pct, down_amount: a.down_amount, monthly: a.monthly, overpayment: a.overpayment, total: a.total, status: a.status, status_ru: RU[a.status], score_note: a.score_note, created_at: a.created_at };
    return admin ? { ...o, client: u.name || 'Без имени', phone: phoneFmt(u.phone), kyc: kycDone(u) ? 'Проверен' : 'Не пройден', pin: u.pin || '', score: a.score, employer: a.employer, income: a.income, contact: a.contact } : o;
  };
  const instOut = (i) => {
    const a = db.apps.find((x) => x.id === i.application_id), un = i.payments.filter((p) => !p.paid), nx = un[0];
    const p = db.products.find((x) => x.id === a.product_id);
    return { id: i.id, number: a.number, device: a.device, color: a.color, product: { ...p, colors: colorsOf(p) }, price: a.price, down_amount: a.down_amount, financed: a.total - a.down_amount, total: a.total, monthly: a.monthly, months_total: i.payments.length, months_paid: i.payments.length - un.length,
      next_date: nx ? nx.due_date : null, next_amount: nx ? nx.amount : 0, remaining: un.reduce((s, p) => s + p.amount, 0), auto_pay: i.auto_pay,
      status: i.status === 'closed' ? 'Погашена' : 'Активна', schedule: i.payments.map((p) => ({ number: p.number, due_date: p.due_date, amount: p.amount, paid: p.paid })) };
  };

  /* ---------- уведомления и напоминания (зеркало backend/app/notify.py) ---------- */
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const DEF_NS = { push: true, sms: true, days: [3, 1, 0], time: '10:00', autopay: true, status: true, promo: false };
  const nsOf = (u) => ({ ...DEF_NS, ...(u.ns || {}) });
  const money = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' сом';
  const dayLong = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MON[m - 1]}`; };
  const pluralD = (n) => { n = Math.abs(n); return n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'дня' : 'дней'; };
  const diffDays = (a, b) => Math.round((Date.UTC(...a.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...b.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))) / 86400000);
  const isoAdd = (iso, d) => { const [y, m, dd] = iso.split('-').map(Number); return iso2(new Date(Date.UTC(y, m - 1, dd + d))); };
  const iso2 = (d) => d.toISOString().slice(0, 10);
  const todayIso = () => iso(new Date());
  const PAY_KINDS = ['reminder', 'due', 'autopay', 'autopay_fail', 'overdue'];
  function notify(u, kind, title, body, instId = null, key = null) {
    if (!db.notifs) db.notifs = [];
    if (key && db.notifs.some((n) => n.key === key)) return null;
    const sms = PAY_KINDS.includes(kind) && nsOf(u).sms;
    const n = { id: (db.notifs.reduce((m, x) => Math.max(m, x.id), 0) + 1), user_id: u.id, kind, title, body, installment_id: instId, key, read: false, sms, created_at: new Date().toISOString() };
    db.notifs.push(n); return n;
  }
  const leftOf = (i) => i.payments.filter((p) => !p.paid).reduce((s, p) => s + p.amount, 0);
  function generateReminders(today, userId, allowAutopay = true) {
    const st = { reminder: 0, due: 0, autopay: 0, autopay_fail: 0, overdue: 0 };
    const rows = db.insts.filter((i) => i.status === 'active' && (!userId || i.user_id === userId))
      .flatMap((i) => i.payments.filter((p) => !p.paid).map((p) => [p, i])).sort((x, y) => x[0].due_date.localeCompare(y[0].due_date));
    for (const [p, i] of rows) {
      if (p.paid) continue;
      const u = db.users.find((x) => x.id === i.user_id), s = nsOf(u), a = db.apps.find((x) => x.id === i.application_id);
      const days = diffDays(p.due_date, today), head = `${money(p.amount)} по договору ${a.number}`;
      if (days > 0) {
        if (s.days.includes(days) && notify(u, 'reminder', `Платёж через ${days} ${pluralD(days)}`, `${head} — ${dayLong(p.due_date)}. ${i.auto_pay ? `Спишем автоматически с карты ${u.card}.` : 'Оплатите в приложении до конца дня платежа.'}`, i.id, `rem:${i.id}:${p.number}:${days}`)) st.reminder++;
        continue;
      }
      if (i.auto_pay && allowAutopay) {
        const card = defaultCard(u), tx = newTx(u, i, card, 'autopay', [p]), reason = declineOf(card);
        if (!reason) {
          settle(u, i, tx, [p]); const left = leftOf(i);
          if (s.autopay && notify(u, 'autopay', 'Автосписание выполнено', `Списано ${money(p.amount)} с карты ${cardLabel(card)} · договор ${a.number}. ` + (left ? `Осталось ${money(left)}.` : 'Рассрочка полностью погашена!'), i.id, `auto:${i.id}:${p.number}`)) st.autopay++;
          continue;
        }
        tx.status = 'declined'; tx.reason = reason;
        if (notify(u, 'autopay_fail', 'Автосписание не прошло', `Не удалось списать ${money(p.amount)} с карты ${cardLabel(card)}: ${reason}. Оплатите в приложении или привяжите другую карту.`, i.id, `autofail:${i.id}:${p.number}`)) st.autopay_fail++;
      }
      if (days === 0) { if (s.days.includes(0) && notify(u, 'due', 'Сегодня день платежа', `${head}. Оплатите в приложении до 23:59, чтобы не было просрочки.`, i.id, `due:${i.id}:${p.number}`)) st.due++; continue; }
      for (const step of [1, 3, 7]) if (-days >= step && notify(u, 'overdue', `Платёж просрочен на ${step} ${pluralD(step)}`, `${head} (срок был ${dayLong(p.due_date)}). Оплатите сейчас — неустойка 0,1% за каждый день просрочки.`, i.id, `over:${i.id}:${p.number}:${step}`)) st.overdue++;
    }
    save(); return st;
  }
  const nOut = (n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, installment_id: n.installment_id, read: n.read, sms: n.sms, created_at: n.created_at });
  /* ---------- карты и платежи (зеркало backend/app/payments.py) ---------- */
  const BRANDS = { elcart: 'Элкарт', visa: 'Visa', mastercard: 'Mastercard', mir: 'МИР', unionpay: 'UnionPay', card: 'Карта' };
  const DECLINES = { '0002': 'Недостаточно средств на карте', '0069': 'Банк отклонил операцию' };
  const luhn = (n) => [...n].reverse().map(Number).reduce((s, d, i) => s + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : d), 0) % 10 === 0;
  const brandOf = (n) => (n.startsWith('9417') ? 'elcart' : /^220[0-4]/.test(n) ? 'mir' : n.startsWith('4') ? 'visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'mastercard' : n.startsWith('62') ? 'unionpay' : 'card');
  const cardLabel = (c) => (c ? `${BRANDS[c.brand] || 'Карта'} •••• ${c.last4}` : 'карта не привязана');
  const cardOut = (c) => ({ id: c.id, brand: c.brand, brand_name: BRANDS[c.brand] || 'Карта', bank: c.bank, last4: c.last4, holder: c.holder, exp: `${String(c.mm).padStart(2, '0')}/${String(c.yy % 100).padStart(2, '0')}`, is_default: !!c.is_default, label: cardLabel(c) });
  const nextId = (arr) => arr.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  function ensureCards(u) {
    if (!db.cards) db.cards = []; if (!db.txs) db.txs = [];
    if (db.cards.some((c) => c.user_id === u.id)) return;
    [['elcart', 'Айыл Банк', '4821', 9, 2028, true], ['visa', 'MBank', '9104', 3, 2028, false]].forEach(([brand, bank, last4, mm, yy, def]) =>
      db.cards.push({ id: nextId(db.cards), user_id: u.id, brand, bank, last4, holder: 'CARDHOLDER', mm, yy, saved: true, is_default: def }));
    u.card = 'Элкарт •••• 4821';
  }
  const savedCards = (u) => { ensureCards(u); return db.cards.filter((c) => c.user_id === u.id && c.saved).sort((a, b) => (b.is_default - a.is_default) || a.id - b.id); };
  const defaultCard = (u) => savedCards(u).find((c) => c.is_default) || null;
  const setDefault = (u, card) => { db.cards.filter((c) => c.user_id === u.id).forEach((c) => (c.is_default = c === card)); u.card = card ? cardLabel(card) : 'Карта не привязана'; };
  function validateCard(number, exp, cvv) {
    const num = String(number || '').replace(/\D/g, '');
    if (num.length < 13 || num.length > 19 || !luhn(num)) throw err(422, 'Проверьте номер карты');
    const m2 = String(exp || '').match(/^\s*(\d{2})\s*\/\s*(\d{2})\s*$/);
    if (!m2 || +m2[1] < 1 || +m2[1] > 12) throw err(422, 'Срок действия в формате ММ/ГГ');
    const mm = +m2[1], yy = 2000 + +m2[2], t = new Date();
    if (yy < t.getFullYear() || (yy === t.getFullYear() && mm < t.getMonth() + 1)) throw err(422, 'Срок действия карты истёк');
    if (!/^\d{3}$/.test(cvv || '')) throw err(422, 'CVV — 3 цифры на обороте карты');
    return { num, mm, yy };
  }
  function addCard(u, b, saved = true) {
    const { num, mm, yy } = validateCard(b.number, b.exp, b.cvv); ensureCards(u);
    const brand = brandOf(num), c = { id: nextId(db.cards), user_id: u.id, brand, bank: { elcart: 'Элкарт', mir: 'МИР' }[brand] || '', last4: num.slice(-4), holder: String(b.holder || '').toUpperCase().slice(0, 60), mm, yy, saved, is_default: false };
    db.cards.push(c);
    if (saved && (b.make_default || !defaultCard(u))) setDefault(u, c);
    return c;
  }
  const declineOf = (c) => { if (!c) return 'Карта не привязана'; const t = new Date(); if (c.yy < t.getFullYear() || (c.yy === t.getFullYear() && c.mm < t.getMonth() + 1)) return 'Срок действия карты истёк'; return DECLINES[c.last4] || null; };
  const txNumber = (tx) => { const d = new Date(tx.created_at); return `${String(d.getFullYear() % 100).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(tx.id).padStart(6, '0')}`; };
  const txOut = (tx) => { const i = db.insts.find((x) => x.id === tx.installment_id), a = db.apps.find((x) => x.id === i.application_id), c = db.cards.find((x) => x.id === tx.card_id);
    return { id: tx.id, number: txNumber(tx), kind: tx.kind, status: tx.status, reason: tx.reason || '', amount: tx.amount, created_at: tx.created_at, card: c ? cardOut(c) : null, contract: a.number, device: a.device, installment_id: i.id, payments: tx.nums, months_total: i.payments.length }; };
  const newTx = (u, i, card, kind, pays) => { const tx = { id: nextId(db.txs), user_id: u.id, installment_id: i.id, card_id: card ? card.id : null, kind, status: 'pending', amount: pays.reduce((s, p) => s + p.amount, 0), nums: pays.map((p) => p.number), reason: '', created_at: new Date().toISOString() }; db.txs.push(tx); return tx; };
  function settle(u, i, tx, pays) {
    pays.forEach((p) => (p.paid = true)); tx.status = 'success';
    if (i.payments.every((p) => p.paid)) i.status = 'closed';
    if (tx.kind === 'autopay') return;
    const a = db.apps.find((x) => x.id === i.application_id), card = cardLabel(db.cards.find((x) => x.id === tx.card_id));
    if (i.status === 'closed') notify(u, 'closed', pays.length > 1 ? 'Рассрочка погашена досрочно' : 'Рассрочка полностью погашена', `Оплачено ${money(tx.amount)} с карты ${card}. Договор ${a.number} закрыт без комиссий и штрафов.`, i.id);
    else { const nn = i.payments.find((p) => !p.paid), n = pays.length, what = n > 1 ? `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'платёж' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'платежа' : 'платежей'}` : 'Платёж';
      notify(u, 'paid', 'Платёж принят', `${what} на ${money(tx.amount)} с карты ${card} · договор ${a.number}. Следующий — ${money(nn.amount)} ${dayLong(nn.due_date)}. Осталось ${money(leftOf(i))}.`, i.id); }
  }
  async function handle(method, url, body, token, isForm) {
    const [path, qs] = url.split('?'); let m;
    const ok = (v) => { save(); return JSON.parse(JSON.stringify(v)); };
    if (method === 'POST' && path === '/auth/login') {
      const ph = normPhone(body.phone), u = db.users.find((x) => x.phone === ph);
      if (u && u.lockedUntil > Date.now()) throw err(429, `Слишком много попыток. Попробуйте через ${Math.max(1, Math.round((u.lockedUntil - Date.now()) / 60000))} мин. или восстановите пароль`);
      if (u && !u.pw) throw err(400, 'Для этого номера пароль не задан — войдите по SMS-коду или восстановите пароль');
      if (!u || !(await pwCheck(u, body.password || ''))) {
        if (u) { u.failed = (u.failed || 0) + 1; if (u.failed >= 5) { u.failed = 0; u.lockedUntil = Date.now() + 5 * 60000; } save(); }
        throw err(401, 'Неверный номер телефона или пароль');
      }
      u.failed = 0; u.lockedUntil = 0; return ok(session(u));
    }
    if (method === 'POST' && (m = path.match(/^\/auth\/(register|reset)\/start$/))) {
      const ph = normPhone(body.phone), u = db.users.find((x) => x.phone === ph);
      if (m[1] === 'register' && u && u.pw) throw err(409, 'Этот номер уже зарегистрирован — войдите или восстановите пароль');
      if (m[1] === 'reset' && !u) throw err(404, 'Аккаунт с этим номером не найден — зарегистрируйтесь');
      return ok({ sent: true, dev_code: otpNew(ph, m[1]) });
    }
    if (method === 'POST' && (m = path.match(/^\/auth\/check-code\/(register|reset)$/))) {
      if (db.otp[normPhone(body.phone) + ':' + m[1]] !== String(body.code).trim()) throw err(400, 'Неверный код');
      return { ok: true };
    }
    if (method === 'POST' && (m = path.match(/^\/auth\/(register|reset)$/))) {
      const ph = normPhone(body.phone); let u = db.users.find((x) => x.phone === ph);
      const pr = pwProblem(body.password); if (pr) throw err(422, pr);
      if (m[1] === 'register' && u && u.pw) throw err(409, 'Этот номер уже зарегистрирован — войдите или восстановите пароль');
      if (m[1] === 'reset' && !u) throw err(404, 'Аккаунт с этим номером не найден');
      if (db.otp[ph + ':' + m[1]] !== String(body.code).trim()) throw err(400, 'Код недействителен или истёк, запросите новый');
      delete db.otp[ph + ':' + m[1]];
      if (!u) u = newUser(ph);
      if (body.name && body.name.trim()) u.name = body.name.trim();
      u.pw = await pwHash(ph, body.password); u.failed = 0; u.lockedUntil = 0;
      if (m[1] === 'reset') Object.keys(db.sessions).forEach((t) => { if (db.sessions[t] === u.id) delete db.sessions[t]; });
      return ok(session(u));
    }
    if (method === 'POST' && path === '/auth/logout') { delete db.sessions[token]; return ok({ ok: true }); }
    if (method === 'POST' && path === '/auth/request-otp') { const ph = normPhone(body.phone); db.otp[ph + ':login'] = '4829'; return ok({ sent: true, dev_code: '4829' }); }
    if (method === 'POST' && path === '/auth/verify') {
      const ph = normPhone(body.phone);
      if (db.otp[ph + ':login'] !== String(body.code).trim()) throw err(400, 'Неверный код');
      let u = db.users.find((x) => x.phone === ph);
      if (!u) { u = { id: db.users.length + 1, phone: ph, name: '', pin: '', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_id_back: false, kyc_selfie: false }; db.users.push(u); }
      const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id;
      return ok({ token: t, user: meOut(u) });
    }
    if (method === 'GET' && path === '/categories') return ok(CATS.map(([id, name]) => ({ id, name, count: db.products.filter((p) => p.active && p.category === id).length })));
    if (method === 'GET' && path === '/products') { const cat = new URLSearchParams(qs || '').get('category'); return ok(db.products.filter((p) => p.active && (!cat || p.category === cat)).sort((a, b) => b.popular - a.popular).map((p) => ({ ...p, colors: colorsOf(p) }))); }
    if (method === 'POST' && path === '/calc') {
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      return calc(variantPrice(p, body.storage), body.months, body.down_pct);
    }
    const u = db.users.find((x) => x.id === db.sessions[token]);
    if (!u) throw err(401, 'Требуется авторизация');
    const admin = () => { if (u.role !== 'admin') throw err(403, 'Только для сотрудников Bereke'); };
    if (path === '/me') {
      if (method === 'PATCH') {
        if (body.name != null) { if (body.name.trim().length < 2) throw err(422, 'Укажите ФИО'); u.name = body.name.trim(); }
        if (body.pin != null) { if (!/^[12]\d{13}$/.test(body.pin)) throw err(422, 'ПИН должен содержать 14 цифр'); u.pin = body.pin; }
        save();
      }
      return meOut(u);
    }
    if (method === 'POST' && path === '/me/password') {
      if (u.pw && !(await pwCheck(u, body.old_password || ''))) throw err(400, 'Текущий пароль указан неверно');
      const pr = pwProblem(body.new_password); if (pr) throw err(422, pr);
      u.pw = await pwHash(u.phone, body.new_password); return ok(meOut(u));
    }
    if (method === 'POST' && path === '/me/card') { const cs = savedCards(u); if (cs.length) { const cur = cs.findIndex((c) => c.is_default); setDefault(u, cs[(cur + 1) % cs.length]); } return ok(meOut(u)); }
    if (method === 'POST' && (m = path.match(/^\/kyc\/(id|id_back|selfie)$/))) { u['kyc_' + m[1]] = true; return ok(meOut(u)); }
    if (method === 'POST' && path === '/applications') {
      if (!kycDone(u)) throw err(400, 'Загрузите обе стороны ID-карты и селфи с документом');
      if (!u.name || !u.pin) throw err(400, 'Укажите ФИО и ПИН как в паспорте');
      if (!body.employer || body.employer.trim().length < 2 || !(body.income > 0) || !body.contact || body.contact.trim().length < 3) throw err(422, 'Проверьте заполнение полей');
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      const c = calc(variantPrice(p, body.storage), body.months, body.down_pct);
      const cn = colorsOf(p).map((c) => c.name), color = cn.includes(body.color) ? body.color : cn[0];
      const [pts, st, note] = score(body.income, c.monthly, c.total, u.credit_limit);
      const a = { id: db.apps.length + 1, number: `BR-${4901 + db.apps.length}-${String(new Date().getFullYear() % 100).padStart(2, '0')}`, user_id: u.id, product_id: p.id, price: c.price, color, device: `${p.name} ${body.storage}`, storage: body.storage,
        months: c.months, down_pct: c.down_pct, down_amount: c.down_amount, monthly: c.monthly, overpayment: c.overpayment, total: c.total,
        employer: body.employer.trim(), income: body.income, contact: body.contact.trim(), score: pts, score_note: note, status: st, created_at: new Date().toISOString() };
      db.apps.push(a);
      if (st === 'review') notify(u, 'status', 'Заявка на проверке', `Заявка ${a.number} на ${a.device} передана специалисту. Ответим в течение 15 минут.`);
      return ok(appOut(a));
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
      a.status = 'signed'; db.insts.push(i);
      notify(u, 'contract', `Договор ${a.number} подписан`, `Первый платёж ${money(payments[0].amount)} — ${dayLong(payments[0].due_date)}. Напомним заранее, а в день платежа спишем с карты ${u.card}.`, i.id);
      return ok(instOut(i));
    }
    if (method === 'GET' && path === '/installments') return ok(db.insts.filter((i) => i.user_id === u.id).reverse().map(instOut));
    if (method === 'POST' && (m = path.match(/^\/installments\/(\d+)\/(pay|pay-early|autopay|checkout)$/))) {
      const i = db.insts.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!i) throw err(404, 'Рассрочка не найдена');
      if (m[2] === 'autopay') { i.auto_pay = !i.auto_pay; return ok(instOut(i)); }
      const un = i.payments.filter((p) => !p.paid); if (!un.length) throw err(400, 'Рассрочка уже погашена');
      if (m[2] !== 'checkout') {
        const card = defaultCard(u), r = declineOf(card); if (r) throw err(402, r);
        const pays = m[2] === 'pay' ? [un[0]] : un, tx = newTx(u, i, card, m[2] === 'pay' ? 'payment' : 'early', pays);
        settle(u, i, tx, pays); return ok(instOut(i));
      }
      let pays = un.slice(0, 1), kind = 'payment';
      if (body.mode === 'full') { pays = un; kind = 'early'; }
      else if (body.mode === 'count') { if (!(body.count >= 1 && body.count <= un.length)) throw err(422, `Можно оплатить от 1 до ${un.length} платежей`); pays = un.slice(0, body.count); if (body.count === un.length) kind = 'early'; }
      let card;
      if (body.new_card) card = addCard(u, body.new_card, body.new_card.save !== false);
      else if (body.card_id) { card = db.cards.find((c) => c.id === body.card_id && c.user_id === u.id && c.saved); if (!card) throw err(404, 'Карта не найдена'); }
      else card = defaultCard(u);
      if (!card) throw err(400, 'Выберите карту для оплаты');
      const tx = newTx(u, i, card, kind, pays); const code = String(Math.floor(1000 + Math.random() * 9000)); db.otp[u.phone + ':3ds' + tx.id] = code;
      return ok({ tx: txOut(tx), phone: u.phone, dev_code: code });
    }
    if (method === 'POST' && (m = path.match(/^\/transactions\/(\d+)\/(confirm|cancel)$/))) {
      const tx = (db.txs || []).find((x) => x.id === +m[1] && x.user_id === u.id); if (!tx) throw err(404, 'Операция не найдена');
      if (m[2] === 'cancel') { if (tx.status === 'pending') { tx.status = 'canceled'; tx.reason = 'Отменено клиентом'; } return ok(txOut(tx)); }
      if (tx.status !== 'pending') throw err(400, 'Операция уже завершена');
      if (db.otp[u.phone + ':3ds' + tx.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      delete db.otp[u.phone + ':3ds' + tx.id];
      const i = db.insts.find((x) => x.id === tx.installment_id), pays = i.payments.filter((p) => tx.nums.includes(p.number));
      const reason = declineOf(db.cards.find((c) => c.id === tx.card_id));
      if (pays.some((p) => p.paid)) { tx.status = 'canceled'; tx.reason = 'Платёж уже внесён'; }
      else if (reason) { tx.status = 'declined'; tx.reason = reason; }
      else settle(u, i, tx, pays);
      return ok({ tx: txOut(tx), installment: instOut(i) });
    }
    if (method === 'GET' && path === '/transactions') return ok((db.txs || []).filter((t) => t.user_id === u.id && ['success', 'declined'].includes(t.status)).sort((a, b) => b.id - a.id).slice(0, 100).map(txOut));
    if (path === '/cards') {
      if (method === 'GET') return ok(savedCards(u).map(cardOut));
      const c = addCard(u, body, true); return ok(cardOut(c));
    }
    if ((m = path.match(/^\/cards\/(\d+)(\/default)?$/))) {
      const c = (db.cards || []).find((x) => x.id === +m[1] && x.user_id === u.id && x.saved); if (!c) throw err(404, 'Карта не найдена');
      if (m[2]) setDefault(u, c);
      else if (method === 'DELETE') { c.saved = false; if (c.is_default) { const rest = savedCards(u).filter((x) => x.id !== c.id); setDefault(u, rest[0] || null); } }
      return ok(savedCards(u).map(cardOut));
    }
    if (method === 'GET' && path === '/notifications') {
      generateReminders(todayIso(), u.id);
      const items = (db.notifs || []).filter((n) => n.user_id === u.id).sort((a, b) => b.id - a.id).slice(0, 100);
      return ok({ items: items.map(nOut), unread: items.filter((n) => !n.read).length });
    }
    if (method === 'POST' && path === '/notifications/read') { (db.notifs || []).forEach((n) => { if (n.user_id === u.id && (!body.ids || body.ids.includes(n.id))) n.read = true; }); return ok({ ok: true }); }
    if (path === '/me/notify') {
      if (method === 'PUT') { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time || '')) throw err(422, 'Неверное время'); u.ns = { ...DEF_NS, ...body, days: [...new Set((body.days || []).filter((d) => [0, 1, 2, 3, 5, 7].includes(d)))].sort((a, b) => b - a) }; save(); }
      return nsOf(u);
    }
    if (method === 'POST' && path === '/notifications/simulate') {
      const shift = { remind3: 3, remind1: 1, due: 0, overdue: -3 }[body.scenario]; if (shift === undefined) throw err(422, 'Неизвестный сценарий');
      const next = db.insts.filter((i) => i.user_id === u.id && i.status === 'active').flatMap((i) => i.payments.filter((p) => !p.paid)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
      if (!next) throw err(400, 'Нет предстоящих платежей — оформите рассрочку');
      const when = isoAdd(next.due_date, -shift);
      return ok({ date: when, created: generateReminders(when, u.id, body.scenario !== 'overdue') });
    }
    /* admin */
    if (path.startsWith('/admin/')) admin();
    if (path === '/admin/stats') {
      const today = iso(new Date()), pays = db.insts.flatMap((i) => i.payments).filter((p) => !p.paid), by = {};
      db.apps.forEach((a) => (by[a.status] = (by[a.status] || 0) + 1));
      const out = pays.reduce((s, p) => s + p.amount, 0), od = pays.filter((p) => p.due_date < today).reduce((s, p) => s + p.amount, 0);
      return ok({ issued_total: db.apps.filter((a) => a.status === 'signed').reduce((s, a) => s + a.total, 0), applications: by, overdue_amount: od, outstanding: out, npl_pct: out ? Math.round(od / out * 1000) / 10 : 0, products: db.products.filter((p) => p.active).length, notifications: (db.notifs || []).length, sms_sent: (db.notifs || []).filter((n) => n.sms).length });
    }
    if (method === 'POST' && path === '/admin/reminders/run') { const when = (body && body.date) || todayIso(); if (!/^\d{4}-\d{2}-\d{2}$/.test(when)) throw err(422, 'Дата в формате ГГГГ-ММ-ДД'); return ok({ date: when, created: generateReminders(when) }); }
    if (method === 'GET' && path === '/admin/upcoming') {
      const n = Number(new URLSearchParams(qs || '').get('days') || 14), t = todayIso();
      return ok(db.insts.filter((i) => i.status === 'active').flatMap((i) => i.payments.filter((p) => !p.paid && diffDays(p.due_date, t) <= n).map((p) => {
        const a = db.apps.find((x) => x.id === i.application_id), cu = db.users.find((x) => x.id === i.user_id);
        return { due_date: p.due_date, days: diffDays(p.due_date, t), amount: p.amount, number: a.number, client: cu.name || '—', phone: phoneFmt(cu.phone), auto_pay: i.auto_pay };
      })).sort((a, b) => a.due_date.localeCompare(b.due_date)));
    }
    if (method === 'GET' && path === '/admin/applications') { const st = new URLSearchParams(qs || '').get('status'); return ok(db.apps.filter((a) => !st || a.status === st).reverse().map((a) => appOut(a, true))); }
    if (method === 'POST' && (m = path.match(/^\/admin\/applications\/(\d+)\/(approve|reject)$/))) {
      const a = db.apps.find((x) => x.id === +m[1]); if (!a) throw err(404, 'Заявка не найдена');
      if (!['review', 'new'].includes(a.status)) throw err(400, 'Заявка уже обработана');
      a.status = m[2] === 'approve' ? 'approved' : 'rejected';
      const cu = db.users.find((x) => x.id === a.user_id);
      if (a.status === 'approved') notify(cu, 'status', 'Заявка одобрена', `${a.device}: ${money(a.monthly)} × ${a.months} мес. Подпишите договор в приложении.`);
      else notify(cu, 'status', 'Заявка отклонена', `К сожалению, по заявке ${a.number} отказ. Попробуйте другую модель или срок.`);
      return ok(appOut(a, true));
    }
    if (path === '/admin/products') {
      if (method === 'GET') return ok(db.products.map((p) => ({ ...p, colors: colorsOf(p) })));
      if (!body.brand || !body.name || !(body.price > 0) || !body.storages?.length) throw err(422, 'Проверьте заполнение полей');
      if (body.category && !CATS.some(([id]) => id === body.category)) throw err(422, 'Неизвестная категория');
      const p = { id: db.products.length + 1, popular: 5, active: true, category: 'phones', option_label: 'Память', option_step: 10000, ...body }; db.products.push(p); return ok(p);
    }
    if (method === 'PUT' && (m = path.match(/^\/admin\/products\/(\d+)$/))) { const p = db.products.find((x) => x.id === +m[1]); Object.assign(p, body, { id: p.id }); return ok(p); }
    if (path === '/admin/clients') return ok(db.users.filter((x) => x.role === 'client').reverse().map((x) => ({ id: x.id, name: x.name, phone: phoneFmt(x.phone), credit_limit: x.credit_limit })));
    if (method === 'PUT' && (m = path.match(/^\/admin\/clients\/(\d+)\/limit$/))) { const c = db.users.find((x) => x.id === +m[1]); c.credit_limit = body.credit_limit; return ok({ id: c.id, credit_limit: c.credit_limit }); }
    throw err(404, 'Не найдено');
  }
  return { handle, reset: () => { localStorage.removeItem(KEY); location.reload(); } };
})();

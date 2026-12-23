/* Demo-режим: полная эмуляция API в браузере (localStorage). Включается автоматически,
   если бэкенд недоступен (например, статический хостинг) — для презентаций без сервера. */
const Mock = (() => {
  const KEY = 'bereke_mock_v13', TERMS = [3, 6, 12, 24];
  const BLOCKED = 'Аккаунт заблокирован. Обратитесь в поддержку Bereke: +996 312 000 000', BUY_BLOCKED = 'Новые покупки приостановлены. Платить по договорам можно как обычно. Поддержка: +996 312 000 000';
  // Сгенерировано из backend/app/main.py (SEED_PRODUCTS, CATEGORIES): category, brand, name, price, variants, label, step, popular, colors[, variant prices]
  const SEED = [["phones", "Apple", "iPhone 16 Pro", 124900, ["128 ГБ", "256 ГБ", "512 ГБ", "1 ТБ"], "Память", 10000, 10, [["Desert Titanium", "#C8A68A"], ["Natural Titanium", "#BDB6AA"], ["Black Titanium", "#3B3B3D"]]], ["phones", "Apple", "iPhone 15", 79900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 10000, 9, [["Black", "#2E3035"], ["Blue", "#D5DEE6"], ["Pink", "#F2D9DA"]]], ["phones", "Samsung", "Galaxy S24 Ultra", 108500, ["256 ГБ", "512 ГБ"], "Память", 10000, 8, [["Titanium Gray", "#7E7D79"], ["Titanium Black", "#2F3033"], ["Titanium Violet", "#4F4A5C"]]], ["phones", "Samsung", "Galaxy A55 5G", 38900, ["128 ГБ", "256 ГБ"], "Память", 5000, 7, [["Awesome Navy", "#2B3445"], ["Awesome Lilac", "#CDBFE0"], ["Awesome Iceblue", "#C7DDEA"]]], ["phones", "Xiaomi", "Xiaomi 14T Pro", 54500, ["256 ГБ", "512 ГБ"], "Память", 8000, 6, [["Titan Blue", "#3E5A7A"], ["Titan Black", "#2B2B2D"], ["Titan Gray", "#9A9C9E"]]], ["phones", "Xiaomi", "Redmi Note 13 Pro+", 31900, ["256 ГБ", "512 ГБ"], "Память", 5000, 8, [["Moonlight White", "#EEECE8"], ["Midnight Black", "#232427"], ["Aurora Purple", "#9C86C7"]]], ["laptops", "Apple", "MacBook Air 13 M3", 109900, ["8/256 ГБ", "16/512 ГБ", "24/1 ТБ"], "Конфигурация", 25000, 9, [["Midnight", "#2E3642"], ["Starlight", "#E3DCD0"], ["Space Gray", "#7D7E80"]]], ["laptops", "ASUS", "Vivobook 15 OLED", 52900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 7000, 7, [["Quiet Blue", "#3A4A66"], ["Cool Silver", "#C9CCCF"]]], ["laptops", "Lenovo", "IdeaPad Slim 5", 64900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 8000, 6, [["Cloud Grey", "#8E9196"], ["Abyss Blue", "#2D3B55"]]], ["tablets", "Apple", "iPad Air 11 M2", 69900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 12000, 8, [["Space Gray", "#6E6F72"], ["Blue", "#9DB3C9"], ["Purple", "#C8B9D8"]]], ["tablets", "Samsung", "Galaxy Tab S9 FE", 36900, ["128 ГБ", "256 ГБ"], "Память", 6000, 6, [["Gray", "#6F7378"], ["Mint", "#BFE3D3"], ["Lavender", "#CFC4E6"]]], ["tv", "Samsung", "Crystal UHD DU8000", 42900, ["50\"", "55\"", "65\""], "Диагональ", 12000, 8, [["Black", "#1F2022"]]], ["tv", "LG", "OLED evo C4", 129900, ["48\"", "55\""], "Диагональ", 20000, 7, [["Dark Silver", "#3A3B3E"]]], ["tv", "Xiaomi", "TV A Pro 2025", 24900, ["43\"", "50\"", "55\""], "Диагональ", 6000, 7, [["Black", "#1E1F21"]]], ["audio", "Apple", "AirPods Pro 2", 24900, ["USB-C"], "Версия", 0, 9, [["White", "#F4F4F2"]]], ["audio", "Sony", "WH-1000XM5", 32900, ["Стандарт"], "Комплект", 0, 7, [["Black", "#2A2A2C"], ["Silver", "#D9D6CF"], ["Midnight Blue", "#2C3A55"]]], ["audio", "JBL", "Tune 770NC", 9900, ["Стандарт"], "Комплект", 0, 6, [["Black", "#232325"], ["Blue", "#3E63B6"], ["White", "#EDEDEB"]]], ["watches", "Apple", "Watch Series 10", 39900, ["42 мм", "46 мм"], "Размер", 3000, 8, [["Jet Black", "#26272A"], ["Rose Gold", "#E3C3B5"], ["Silver", "#D6D8DA"]]], ["watches", "Samsung", "Galaxy Watch7", 22900, ["40 мм", "44 мм"], "Размер", 2500, 6, [["Green", "#4E5B4C"], ["Cream", "#E8E2D6"], ["Silver", "#C9CBCD"]]], ["appliances", "Samsung", "Холодильник RB38", 59900, ["385 л"], "Объём", 0, 7, [["Нержавейка", "#B9BDC1"], ["Графит", "#5A5D62"], ["Белый", "#F2F2F0"]]], ["appliances", "LG", "Стиральная машина AI DD", 34900, ["7 кг", "9 кг"], "Загрузка", 6000, 7, [["Белый", "#F3F3F1"], ["Графит", "#4D5055"]]], ["appliances", "Dyson", "Пылесос V15 Detect", 54900, ["Absolute"], "Комплектация", 0, 6, [["Yellow/Nickel", "#D8B13A"]]], ["gaming", "Sony", "PlayStation 5 Slim", 46900, ["Digital", "с дисководом"], "Версия", 6000, 9, [["White", "#F2F2F0"]]], ["gaming", "Nintendo", "Switch OLED", 29900, ["64 ГБ"], "Память", 0, 7, [["Neon Red/Blue", "#E60012"], ["White", "#EDEDEB"]]], ["jewelry", "SOKOLOV", "Кольцо с бриллиантом 0,3 кт", 89900, ["16", "16,5", "17", "17,5", "18"], "Размер", 0, 9, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"]]], ["jewelry", "SOKOLOV", "Серьги с бриллиантами", 64900, ["Пара"], "Комплект", 0, 8, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"]]], ["jewelry", "Bereke Gold", "Цепь «Бисмарк» 585", 54900, ["45 см", "50 см", "55 см"], "Длина", 6000, 8, [["Жёлтое золото 585", "#D9AE55"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Bereke Gold", "Обручальные кольца, пара", 39900, ["Подбор размера в салоне"], "Размеры", 0, 7, [["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Pandora", "Браслет Moments с шармами", 14900, ["17 см", "19 см", "21 см"], "Длина", 0, 6, [["Серебро 925", "#CFD3D6"], ["Розовое золото", "#E2A88F"]]], ["gold", "НБКР", "Мерный слиток золота 999,9", 11900, ["1 г", "2 г", "5 г", "10 г"], "Вес", 0, 9, [["Золото 999,9", "#D8B04C"]], [11900, 23400, 57500, 113900]], ["gold", "НБКР", "Мерный слиток серебра 999", 8900, ["50 г", "100 г", "250 г"], "Вес", 0, 6, [["Серебро 999", "#CDD1D5"]], [8900, 16900, 40900]]];
  const CATS = [["phones", "Смартфоны"], ["laptops", "Ноутбуки"], ["tablets", "Планшеты"], ["tv", "Телевизоры"], ["audio", "Наушники и аудио"], ["watches", "Умные часы"], ["appliances", "Бытовая техника"], ["gaming", "Игровые консоли"], ["jewelry", "Ювелирные украшения"], ["gold", "Золото и слитки"]];
  const RU = { new: 'Новая', offers: 'Ждёт выбора банка', awaiting: 'Ждёт получения товара', canceled: 'Отменена', review: 'На проверке', approved: 'Одобрено', rejected: 'Отказ', signed: 'Подписано', returned: 'Возврат' };
  let db = JSON.parse(localStorage.getItem(KEY) || 'null') || {
    users: [
      { id: 2, phone: '+996777123456', name: 'Токтогулов Азамат Маратович', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', pin: '22505199500482', passport: 'ID0123456', city: 'Бишкек', address: 'мкр. Джал-29, д. 14, кв. 7',
        contacts: [{ relation: 'Мама', name: 'Токтогулова Гульнара', phone: '+996555123789' }, { relation: 'Супруга', name: 'Токтогулова Айпери', phone: '+996700456321' }], kyc_id: false, kyc_id_back: false, kyc_selfie: false, pw: 'demo:Bereke2026', failed: 0, lockedUntil: 0 }],
    sessions: {}, products: SEED.map((s, i) => ({ id: i + 1, category: s[0], brand: s[1], name: s[2], price: s[3], storages: s[4], option_label: s[5], option_step: s[6], option_prices: s[9] || [], popular: s[7], color_name: s[8][0][0], color_hex: s[8][0][1], colors: s[8].map(([name, hex]) => ({ name, hex })), active: true })),
    apps: [], insts: [], otp: {}, notifs: [], cards: [], txs: [], sellers: [], payouts: [], created: new Date().toISOString(),
  };
  let lastSaved = null;
  const save = () => {
    const next = JSON.stringify(db);
    try { localStorage.setItem(KEY, next); lastSaved = next; }
    catch { db = lastSaved ? JSON.parse(lastSaved) : db; throw err(507, 'Память демо-режима заполнена. Удалите часть фото товаров'); }
  };
  // кабинет продавца и приложение покупателя в соседних вкладках: перечитываем общее хранилище перед каждым запросом
  const sync = () => { const cur = localStorage.getItem(KEY); if (cur && cur !== lastSaved) { db = JSON.parse(cur); lastSaved = cur; } };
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
  // ограничение числа SMS есть только на сервере (create_otp): в демо сообщения не отправляются
  const otpNew = (ph, purpose) => { const c = String(Math.floor(1000 + Math.random() * 9000)); db.otp[ph + ':' + purpose] = c; return c; };
  const session = (u) => { const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id; return { token: t, user: meOut(u) }; };
  const newUser = (ph) => { const u = { id: nextId(db.users), created_at: new Date().toISOString(), phone: ph, name: '', pin: '', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_id_back: false, kyc_selfie: false, failed: 0, lockedUntil: 0 }; db.users.push(u); return u; };
  const kycDone = (u) => !!(u.kyc_id && u.kyc_id_back && u.kyc_selfie);
  const colorsOf = (p) => p.colors && p.colors.length ? p.colors : [{ name: p.color_name, hex: p.color_hex }];
  const meOut = (u) => { const b = u.pin && birthOf(u.pin); return { id: u.id, phone: phoneFmt(u.phone), name: u.name, role: u.role, credit_limit: u.credit_limit, card: u.card, pin: u.pin || '', has_password: !!u.pw, kyc_id: !!u.kyc_id, kyc_id_back: !!u.kyc_id_back, kyc_selfie: !!u.kyc_selfie,
    passport: u.passport || '', city: u.city || '', address: u.address || '', contacts: u.contacts || [], birth_date: b ? iso(b) : null, kyc_verified: !!u.kyc_verified, tunduk: u.tunduk || null, blocked: !!u.blocked, selfie_doc_fresh: !!(u.selfieDocAt && Date.now() - u.selfieDocAt < 3600e3) }; };
  const retOf = (a) => [...(db.returns || [])].reverse().find((x) => x.application_id === a.id && ['pending', 'confirmed'].includes(x.status)) || null;
  const buyerReturn = (a) => { const r = retOf(a); return r && { id: r.id, kind: r.kind, reason: r.reason, note: r.note, status: r.status, down: r.down, paid: r.paid, new_serial: r.new_serial, act_text: r.act_text, created_at: r.created_at }; };
  const pubProduct = (p) => ({ ...p, colors: colorsOf(p), description: p.description || '', photos: p.photos || [], monthly_from: monthlyFrom(p), stocks: (p.stocks || []).map((n) => (n == null ? null : Math.min(n, 5))), seller: sellerCard(p.seller_id) });
  const stockLeft = (p, v) => { const n = (p.stocks || [])[p.storages.indexOf(v)]; return n === undefined ? null : n; };
  const stockAdd = (p, v, n) => { const c = stockLeft(p, v); if (c == null) return false; p.stocks[p.storages.indexOf(v)] = Math.max(0, c + n); return true; };
  const prodOf = (a) => db.products.find((x) => x.id === a.product_id);
  const release = (a) => { if (a.reserved) { stockAdd(prodOf(a), a.storage, 1); a.reserved = false; } };
  const OFFER_TTL = 3 * 864e5; // столько действуют ответы банков
  const appOut = (a, admin) => {
    const u = db.users.find((x) => x.id === a.user_id);
    const o = { id: a.id, number: a.number, device: a.device, storage: a.storage, color: a.color, product_id: a.product_id, price: a.price, financed: a.total - a.down_amount, months: a.months, down_pct: a.down_pct, down_amount: a.down_amount, monthly: a.monthly, overpayment: a.overpayment, total: a.total, status: a.status, status_ru: RU[a.status], score_note: a.score_note, created_at: a.created_at, contact_info: a.contact_info || null, offers: a.offers || [], lender: lenderInfo(a.lender), seller: sellerCard(a.seller_id), offers_until: ['offers', 'approved'].includes(a.status) ? new Date(Date.parse(a.created_at) + OFFER_TTL).toISOString() : null, handover_deadline: a.handover_deadline || null, handed_at: a.handed_at || null, return: buyerReturn(a) };
    return admin ? { ...o, client: u.name || 'Без имени', phone: phoneFmt(u.phone), kyc: kycDone(u) ? 'Проверен' : 'Не пройден', pin: u.pin || '', score: a.score, employer: a.employer, income: a.income, contact: a.contact } : o;
  };
  const instOut = (i) => {
    const a = db.apps.find((x) => x.id === i.application_id), un = i.status === 'returned' ? [] : i.payments.filter((p) => !p.paid), nx = un[0];
    const p = db.products.find((x) => x.id === a.product_id), fine = (x) => (x.paid ? x.penalty || 0 : un.includes(x) ? owed(x) - x.amount : 0);
    return { id: i.id, number: a.number, device: a.device, color: a.color, product: pubProduct(p), price: a.price, down_amount: a.down_amount, financed: a.total - a.down_amount, total: a.total, monthly: a.monthly, months_total: i.payments.length, months_paid: i.payments.filter((p) => p.paid).length,
      next_date: nx ? nx.due_date : null, next_amount: nx ? owed(nx) : 0, next_penalty: nx ? fine(nx) : 0, remaining: un.reduce((s, p) => s + p.amount, 0), penalty: un.reduce((s, p) => s + fine(p), 0), auto_pay: i.auto_pay,
      status: { closed: 'Погашена', returned: 'Возврат' }[i.status] || 'Активна', schedule: i.payments.map((p) => ({ number: p.number, due_date: p.due_date, amount: p.amount, paid: p.paid, penalty: fine(p) })) };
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
  /* неустойка по договору: 0,1% в день от просроченного платежа, но не больше 10% */
  const penalty = (amount, due, today) => { const d = diffDays(today, due); return d <= 0 ? 0 : Math.min(Math.floor((amount * d + 500) / 1000), Math.floor((amount * 10 + 50) / 100)); };
  const owed = (p, today = todayIso()) => p.amount + penalty(p.amount, p.due_date, today);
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
      const days = diffDays(p.due_date, today), due = owed(p, today), head = `${money(due)} по договору ${a.number}`;
      if (days > 0) {
        if (s.days.includes(days) && notify(u, 'reminder', `Платёж через ${days} ${pluralD(days)}`, `${head} — ${dayLong(p.due_date)}. ${i.auto_pay ? `Спишем автоматически с карты ${u.card}.` : 'Оплатите в приложении до конца дня платежа.'}`, i.id, `rem:${i.id}:${p.number}:${days}`)) st.reminder++;
        continue;
      }
      if (i.auto_pay && allowAutopay) {
        const card = defaultCard(u), reason = declineOf(card);
        // одна неудачная попытка в день с той же карты, а не при каждом открытии приложения
        const tried = reason && db.txs.some((t) => t.installment_id === i.id && t.kind === 'autopay' && t.status === 'declined' && t.card_id === (card ? card.id : null) && t.nums.length === 1 && t.nums[0] === p.number && iso(new Date(t.created_at)) === todayIso());
        const tx = tried ? {} : newTx(u, i, card, 'autopay', [p], today);
        if (!reason) {
          settle(u, i, tx, [p], today); const left = leftOf(i);
          if (s.autopay && notify(u, 'autopay', 'Автосписание выполнено', `Списано ${money(due)} с карты ${cardLabel(card)} · договор ${a.number}. ` + (left ? `Осталось ${money(left)}.` : 'Рассрочка полностью погашена!'), i.id, `auto:${i.id}:${p.number}`)) st.autopay++;
          continue;
        }
        tx.status = 'declined'; tx.reason = reason;
        if (notify(u, 'autopay_fail', 'Автосписание не прошло', `Не удалось списать ${money(due)} с карты ${cardLabel(card)}: ${reason}. Оплатите в приложении или привяжите другую карту.`, i.id, `autofail:${i.id}:${p.number}`)) st.autopay_fail++;
      }
      if (days === 0) { if (s.days.includes(0) && notify(u, 'due', 'Сегодня день платежа', `${head}. Оплатите в приложении до 23:59, чтобы не было просрочки.`, i.id, `due:${i.id}:${p.number}`)) st.due++; continue; }
      const step = [7, 3, 1].find((n) => -days >= n); // одно сообщение с настоящим числом дней
      if (step && notify(u, 'overdue', `Платёж просрочен на ${-days} ${pluralD(-days)}`, `${head} (срок был ${dayLong(p.due_date)}). В сумме неустойка ${money(due - p.amount)}: 0,1% в день, но не больше 10% платежа.`, i.id, `over:${i.id}:${p.number}:${step}`)) st.overdue++;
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
    return { id: tx.id, number: txNumber(tx), kind: tx.kind, status: tx.status, reason: tx.reason || '', amount: tx.amount, penalty: Math.max(0, tx.amount - i.payments.filter((p) => tx.nums.includes(p.number)).reduce((s, p) => s + p.amount, 0)), created_at: tx.created_at, card: c ? cardOut(c) : null, contract: a.number, device: a.device, installment_id: i.id, payments: tx.nums, months_total: i.payments.length }; };
  const newTx = (u, i, card, kind, pays, today) => { const tx = { id: nextId(db.txs), user_id: u.id, installment_id: i.id, card_id: card ? card.id : null, kind, status: 'pending', amount: pays.reduce((s, p) => s + owed(p, today), 0), nums: pays.map((p) => p.number), reason: '', created_at: new Date().toISOString() }; db.txs.push(tx); return tx; };
  function settle(u, i, tx, pays, today = iso(new Date(tx.created_at))) {
    const at = new Date().toISOString(); pays.forEach((p) => { p.paid = true; p.paid_at = at; p.penalty = owed(p, today) - p.amount; });
    const fine = pays.reduce((s, p) => s + p.penalty, 0); tx.status = 'success';
    if (i.payments.every((p) => p.paid)) i.status = 'closed';
    if (tx.kind === 'autopay') return;
    const a = db.apps.find((x) => x.id === i.application_id), card = cardLabel(db.cards.find((x) => x.id === tx.card_id));
    if (i.status === 'closed') notify(u, 'closed', pays.length > 1 ? 'Рассрочка погашена досрочно' : 'Рассрочка полностью погашена', `Оплачено ${money(tx.amount)} с карты ${card}. Договор ${a.number} закрыт${fine ? `, в сумме неустойка ${money(fine)}` : ' без комиссий и штрафов'}.`, i.id);
    else { const nn = i.payments.find((p) => !p.paid), n = pays.length, what = n > 1 ? `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'платёж' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'платежа' : 'платежей'}` : 'Платёж';
      notify(u, 'paid', 'Платёж принят', `${what} на ${money(tx.amount)} с карты ${card} · договор ${a.number}. Следующий — ${money(owed(nn))} ${dayLong(nn.due_date)}. Осталось ${money(leftOf(i))}.`, i.id); }
  }
  /* ---------- продавцы и демо-история (зеркало backend/app/history.py) ---------- */
  const onSale = (p) => { if (!p.active || p.deleted) return false; const s = p.seller_id && db.sellers.find((x) => x.id === p.seller_id); return !s || s.status === 'active'; };
  const commission = (price, pct) => Math.floor(price * pct / 100 + 0.5);
  const hsh = (k, j) => (k * 7919 + j * 104729) % 1000;
  const dOf = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const atIso = (d, h, mi = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi).toISOString();
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  let loading = null;
  async function ready() {
    if (db.histLoaded || db.sellers.length) return;
    if (!loading) loading = fetch('demo-history.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const data = await loading; if (!data || db.sellers.length) return;
    loadHistory(data); db.histLoaded = true; save();
  }
  const BRAND_RU = { elcart: 'Элкарт', visa: 'Visa', mastercard: 'Mastercard' };
  const DEMO_STAFF = { 'Ай-Стор Бишкек': [['Нурлан Асанов', '+996555100121', 'manager'], ['Айгерим Токоева', '+996555100131', 'cashier']] };
  function loadHistory(data) {
    const today = dOf(todayIso()), DECL = 'Недостаточно средств на карте';
    const sellers = data.sellers.map(([name, legal_name, inn, address, phone, contact, bank, account, commission_pct, status, off, prods], i) => {
      const s = { id: i + 1, name, legal_name, inn, address, phone, contact, bank, account, commission_pct, status, head: contact, kind: legal_name.split(' ')[0], hours: '10:00–20:00', created_at: atIso(addDays(today, off), 11) };
      prods.forEach((pi) => { const p = db.products[pi]; p.seller_id = s.id; if (name === 'Ай-Стор Бишкек') p.stocks = p.storages.map((_, k) => 4 + (pi + k) * 5 % 11); });
      db.users.push({ id: nextId(db.users), phone, name: contact, role: 'seller', seller_id: s.id, seller_role: 'owner', staff_name: contact, credit_limit: 0, card: '', pin: '', created_at: s.created_at });
      (DEMO_STAFF[name] || []).forEach(([n, ph, role]) => db.users.push({ id: nextId(db.users), phone: ph, name: n, role: 'seller', seller_id: s.id, seller_role: role, staff_name: n, credit_limit: 0, card: '', pin: '', created_at: s.created_at }));
      return s;
    });
    db.sellers = sellers;
    // демо-клиенты идут после сотрудников и демо-клиента презентации; номера договоров — до заявок из приложения
    const base = nextId(db.users), users = data.users.map(([name, phone, pin, off, limit, brand, bank, last4, blocked, kyc], i) => {
      const u = { id: base + i, phone, name, pin: pin || '', role: 'client', credit_limit: limit, card: `${BRAND_RU[brand]} •••• ${last4}`, kyc_id: !!kyc, kyc_id_back: !!kyc, kyc_selfie: !!kyc,
        blocked: !!blocked, demo: true, created_at: atIso(addDays(today, off), 9 + i % 12, i % 60) };
      db.cards.push({ id: nextId(db.cards), user_id: u.id, brand, bank, last4, holder: 'CARDHOLDER', mm: 1 + i % 12, yy: 2027 + i % 4, saved: true, is_default: true });
      u.cardId = db.cards[db.cards.length - 1].id; return u;
    });
    db.users.push(...users);
    const own = db.apps; db.apps = []; const ownInst = db.insts; db.insts = []; const owed = {};
    data.apps.forEach(([ui, pi, vi, ci, months, down, off, status, employer, income, contact, pts, note, auto, kind, param, hh, mm], idx) => {
      const k = idx + 1, p = db.products[pi], u = users[ui], v = p.storages[vi], c = calc(variantPrice(p, v), months, down), day = addDays(today, off), s = sellers.find((x) => x.id === p.seller_id);
      const a = { id: k, number: `BR-${4900 + k}-${String(day.getFullYear() % 100).padStart(2, '0')}`, user_id: u.id, product_id: p.id, price: c.price, color: colorsOf(p)[ci].name, device: `${p.name} ${v}`, storage: v,
        months, down_pct: down, down_amount: c.down_amount, monthly: c.monthly, overpayment: c.overpayment, total: c.total, employer, income, contact, score: pts, score_note: note, status,
        seller_id: s.id, commission_pct: s.commission_pct, demo: true, created_at: atIso(day, hh, mm) };
      db.apps.push(a);
      if (status !== 'signed') return;
      (owed[s.id] = owed[s.id] || []).push([day, c.price - c.down_amount - commission(c.price, s.commission_pct), a]);
      const fin = Math.round(c.total - c.down_amount), b = Math.round(fin / months), dues = [];
      const inst = { id: db.insts.length + 1, application_id: a.id, user_id: u.id, status: 'active', auto_pay: !!auto, created_at: new Date(Date.parse(a.created_at) + 20 * 60000).toISOString(), payments: [] };
      for (let n = 1; n <= months; n++) { const due = addMonths(day, n); dues.push(due); inst.payments.push({ number: n, due_date: iso(due), amount: n < months ? b : fin - b * (months - 1), paid: false, paid_at: null }); }
      db.insts.push(inst); a.handed_at = inst.created_at; a.handed_by = s.contact;
      const earlyDay = kind === 2 ? addDays(today, -param) : null, early = [], tx = (o) => db.txs.push({ id: db.txs.length + 1, user_id: u.id, installment_id: inst.id, card_id: u.cardId, reason: '', ...o });
      let firstOver = true;
      inst.payments.forEach((pay, j0) => {
        const j = j0 + 1, due = dues[j0], h = hsh(k, j), late = kind === 3 && h % 3 === 0;
        if ((kind === 1 && due > addDays(today, -param)) || (!(earlyDay && due > earlyDay) && due > today)) {
          if (kind === 1 && due < today && firstOver) { firstOver = false; tx({ kind: 'autopay', status: 'declined', amount: pay.amount, nums: [j], reason: DECL, created_at: atIso(due, 10) }); }
          return;
        }
        pay.paid = true;
        if (earlyDay && due > earlyDay) { pay.paid_at = atIso(earlyDay, 15, 10); early.push(pay); return; }
        let d = due, how = auto ? 'autopay' : 'payment';
        if (late) { d = addDays(due, 1 + h % 6); if (d > today) d = today; how = 'payment'; tx({ kind: 'autopay', status: 'declined', amount: pay.amount, nums: [j], reason: DECL, created_at: atIso(due, 10) }); }
        else if (!auto) { d = addDays(due, -(h % 4)); const lo = addDays(dues[0], -25); if (d < lo) d = lo; }
        pay.paid_at = atIso(d, how === 'autopay' ? 10 : 11 + h % 10, h % 60);
        tx({ kind: how, status: 'success', amount: pay.amount, nums: [j], created_at: pay.paid_at });
      });
      if (early.length) tx({ kind: 'early', status: 'success', amount: early.reduce((x, y) => x + y.amount, 0), nums: early.map((x) => x.number), created_at: early[0].paid_at });
      if (inst.payments.every((x) => x.paid)) inst.status = 'closed';
    });
    // заявки и договоры, оформленные до загрузки истории, переносим в конец
    own.forEach((a) => { const old = a.id; a.id = db.apps.length + 1; db.apps.push(a); ownInst.filter((i) => i.application_id === old).forEach((i) => { const oi = i.id; i.id = db.insts.length + 1; i.application_id = a.id; db.insts.push(i); db.txs.filter((t) => t.installment_id === oi && !t.moved).forEach((t) => { t.installment_id = i.id; t.moved = 1; }); }); });
    db.txs.forEach((t) => delete t.moved);
    const pays = [];
    Object.entries(owed).forEach(([sid, rows]) => {
      const first = rows.reduce((m, r) => (r[0] < m ? r[0] : m), rows[0][0]);
      for (let mon = addDays(first, 7 - (first.getDay() + 6) % 7); mon <= today; mon = addDays(mon, 7)) {
        const from = addDays(mon, -7), week = rows.filter(([d]) => d >= from && d < mon);
        if (week.length) pays.push([mon, +sid, week.reduce((x, r) => x + r[1], 0), week.map((r) => r[2])]);
      }
    });
    pays.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    db.payouts = pays.map(([d, sid, amount, paid], i) => { paid.forEach((a) => (a.payout_id = i + 1)); return { id: i + 1, seller_id: sid, amount, reference: `ПП-${String(i + 1).padStart(6, '0')}`, demo: true, created_at: atIso(d, 11, 30) }; });
    users.forEach((u) => delete u.cardId);
  }
  /* ---------- кабинет магазина (зеркало backend/app/seller.py) ---------- */
  const PERMS = { owner: ['catalog', 'orders', 'payouts', 'returns', 'shop', 'staff', 'stats'], manager: ['catalog', 'orders', 'returns', 'stats'], cashier: ['orders'] };
  const BANKS = ['MBank', 'Айыл Банк', 'Бакай Банк', 'Демир Банк', 'Компаньон', 'Оптима Банк', 'РСК Банк', 'Другой'];
  const staffName = (u) => u.staff_name || u.name || phoneFmt(u.phone);
  const maskAcc = (a) => (a ? '•••• ' + a.slice(-4) : '');
  const clean = (v) => String(v || '').replace(/'/g, '’').replace(/[<>\\`]/g, '').replace(/\s+/g, ' ').trim();
  const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  function freePhone(raw) {
    const ph = normPhone(raw), u = db.users.find((x) => x.phone === ph);
    if (u && u.blocked) throw err(403, 'Этот номер заблокирован. Поддержка: +996 312 000 000');
    if (u && u.seller_id) throw err(409, 'Этот номер уже привязан к магазину — войдите в кабинет');
    return ph;
  }
  function checkReq(bank, account) {
    const acc = String(account || '').replace(/\s/g, '');
    if (!BANKS.includes(bank)) throw err(422, 'Выберите банк');
    if (!/^\d{16}$/.test(acc)) throw err(422, 'Расчётный счёт — 16 цифр');
    return { bank, account: acc };
  }
  function shopRegisterApi(path, b) {
    const ph = freePhone(b.phone);
    if (path === '/seller/register/start') return { sent: true, dev_code: otpNew(ph, 'shop') };
    if (path === '/seller/register/check') { useOtp(ph, 'shop', b.code); const t = Math.random().toString(16).slice(2, 10); db.otp[ph + ':shop-ticket'] = t; return { ticket: t }; }
    const inn = String(b.inn || '').replace(/\s/g, ''), head = String(b.head || '').trim(), docs = b.docs || {};
    if (!['ИП', 'ОсОО'].includes(b.kind)) throw err(422, 'Выберите ИП или ОсОО');
    if (String(b.legal_name || '').trim().length < 3 || clean(b.name).length < 2 || String(b.address || '').trim().length < 5) throw err(422, 'Проверьте заполнение полей');
    if (b.kind === 'ИП' && !birthOf(inn)) throw err(422, 'ИНН предпринимателя — это его ПИН: 14 цифр, начинается с 1 или 2');
    if (b.kind === 'ОсОО' && !/^0\d{13}$/.test(inn)) throw err(422, 'ИНН организации — 14 цифр, начинается с 0');
    if (head.split(/\s+/).length < 2) throw err(422, 'Укажите фамилию и имя руководителя');
    if (!CITIES.includes(b.city)) throw err(422, 'Выберите город');
    const req = checkReq(b.bank, b.account);
    if (!b.agree) throw err(422, 'Примите условия партнёрского договора');
    if (db.sellers.some((x) => x.inn === inn)) throw err(409, 'Магазин с этим ИНН уже подключён. Попросите владельца добавить вас в сотрудники');
    if (!['reg', 'id', 'store'].every((k) => IMG_RE.test(docs[k] || ''))) throw err(422, 'Нужно фото в формате JPG, PNG или WebP');
    useOtp(ph, 'shop-ticket', b.ticket);
    const now = new Date().toISOString(), s = { id: nextId(db.sellers), name: clean(b.name), legal_name: b.legal_name.trim(), inn, address: `${b.city}, ${b.address.trim()}`, phone: ph, contact: head, head, kind: b.kind, hours: String(b.hours || '').trim(), ...req, docs: { reg: true, id: true, store: true }, commission_pct: 5, status: 'pending', applied_at: now, created_at: now };
    db.sellers.push(s);
    let u = db.users.find((x) => x.phone === ph);
    if (!u) { u = { id: nextId(db.users), phone: ph, name: head, role: 'seller', credit_limit: 0, card: '', pin: '', created_at: now }; db.users.push(u); }
    Object.assign(u, { seller_id: s.id, seller_role: 'owner', staff_name: head });
    return session(u);
  }
  function productData(b, old) {
    const d = { category: b.category || 'phones', brand: clean(b.brand), name: clean(b.name), price: b.price, option_label: clean(b.option_label) || 'Вариант', option_step: b.option_step ?? 10000, storages: (b.storages || []).map(clean), option_prices: b.option_prices || [], stocks: b.stocks || [], active: b.active !== false };
    if (!CATS.some(([id]) => id === d.category)) throw err(422, 'Неизвестная категория');
    if (!d.brand || !d.name) throw err(422, 'Укажите бренд и модель');
    const n = d.storages.length;
    if (!n || n > 12 || !d.storages.every((x) => x && x.length <= 20)) throw err(422, 'Название варианта — до 20 символов, вариантов — до 12');
    if (new Set(d.storages).size !== n) throw err(422, 'Варианты не должны повторяться');
    if (d.option_prices.length && (d.option_prices.length !== n || !d.option_prices.every((x) => x > 0 && x <= 1e7))) throw err(422, 'Укажите цену каждого варианта');
    if (d.option_prices.length) d.price = d.option_prices[0];
    if (!(d.price > 0 && d.price <= 1e7)) throw err(422, 'Проверьте цену');
    if (d.stocks.length && (d.stocks.length !== n || !d.stocks.every((x) => x == null || (Number.isInteger(x) && x >= 0 && x <= 1e5)))) throw err(422, 'Проверьте остатки');
    const hex = (h) => (/^#[0-9A-Fa-f]{6}$/.test(h || '') ? h : '#5A5D62');
    d.colors = (b.colors || []).slice(0, 10).map((c) => ({ name: clean(c.name), hex: hex(c.hex) })).filter((c) => c.name);
    d.color_name = d.colors.length ? d.colors[0].name : clean(b.color_name); d.color_hex = d.colors.length ? d.colors[0].hex : hex(b.color_hex);
    d.description = String(b.description || '').replace(/[<>]/g, '').trim().slice(0, 1500);
    const kept = (old && old.photos) || []; d.photos = (b.photos || []).slice(0, 4);
    if (!d.photos.every((x) => kept.includes(x) || IMG_RE.test(x))) throw err(422, 'Нужно фото в формате JPG, PNG или WebP');
    d.popular = old ? old.popular : 5; return d;
  }
  /* выплаты: раз в неделю, за товары, выданные до понедельника */
  const netOf = (a) => a.price - a.down_amount - commission(a.price, a.commission_pct || 0);
  const lastMonday = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7); };
  const openDeductions = (s) => (db.returns || []).filter((r) => r.seller_id === s.id && r.kind === 'return' && r.status === 'confirmed' && !r.deducted_payout_id && db.apps.find((a) => a.id === r.application_id).payout_id);
  function runPayouts(s) {
    const cut = lastMonday().toISOString(), due = db.apps.filter((a) => a.seller_id === s.id && a.status === 'signed' && !a.payout_id && a.handed_at && a.handed_at < cut);
    const back = openDeductions(s).filter((r) => r.confirmed_at < cut), amount = due.reduce((x, a) => x + netOf(a), 0) - back.reduce((x, r) => x + netOf(db.apps.find((a) => a.id === r.application_id)), 0);
    if (!due.length || amount <= 0) return;
    const p = { id: nextId(db.payouts), seller_id: s.id, amount, demo: false, created_at: atIso(lastMonday(), 11, 30) }; p.reference = `ПП-${String(p.id).padStart(6, '0')}`;
    db.payouts.push(p); due.forEach((a) => (a.payout_id = p.id)); back.forEach((r) => (r.deducted_payout_id = p.id));
  }
  function payoutsOut(s) {
    runPayouts(s);
    const item = (a) => ({ number: a.number, device: a.device, price: a.price, down: a.down_amount, amount: netOf(a), handed_at: a.handed_at || null });
    const minus = (r) => { const a = db.apps.find((x) => x.id === r.application_id); return { ...item(a), amount: -netOf(a), returned: true }; };
    const mine = db.apps.filter((a) => a.seller_id === s.id), pending = [...mine.filter((a) => a.status === 'signed' && !a.payout_id).sort((a, b) => b.handed_at.localeCompare(a.handed_at)).map(item), ...openDeductions(s).map(minus)], nx = addDays(lastMonday(), 7);
    return { bank: s.bank, account_mask: maskAcc(s.account), next_date: iso(nx), expected: pending.reduce((x, i) => x + i.amount, 0), pending,
      payouts: db.payouts.filter((p) => p.seller_id === s.id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).map((p) => ({ id: p.id, reference: p.reference, amount: p.amount, at: p.created_at,
        items: [...mine.filter((a) => a.payout_id === p.id).map(item), ...(db.returns || []).filter((r) => r.deducted_payout_id === p.id).map(minus)] })) };
  }
  function sellerApi(u, method, path, body) {
    if (u.blocked) throw err(403, BLOCKED);
    if (!u.seller_id || !PERMS[u.seller_role]) throw err(403, 'Только для продавцов — партнёров Bereke');
    const s = db.sellers.find((x) => x.id === u.seller_id), b = body || {}; let m;
    const need = (p) => { if (!PERMS[u.seller_role].includes(p)) throw err(403, 'Недостаточно прав — обратитесь к владельцу магазина'); };
    const own = (id) => { const p = db.products.find((x) => x.id === id && x.seller_id === s.id && !x.deleted); if (!p) throw err(404, 'Товар не найден'); return p; };
    const out = (p) => ({ ...p, colors: colorsOf(p), description: p.description || '', photos: p.photos || [], monthly_from: monthlyFrom(p), stocks: p.stocks || [], sold: db.apps.filter((a) => a.product_id === p.id && a.status === 'signed').length });
    const meS = () => ({ name: s.name, legal_name: s.legal_name, address: s.address, hours: s.hours || '', status: s.status, applied: !!s.applied_at, contact: staffName(u), phone: phoneFmt(u.phone), role: u.seller_role, perms: PERMS[u.seller_role],
      ...(u.seller_role === 'owner' ? { inn: s.inn, kind: s.kind || '', head: s.head || '', bank: s.bank, account_mask: maskAcc(s.account) } : {}) });
    if (method === 'GET' && path === '/seller/me') { if (s.status === 'pending' && s.applied_at && Date.now() - Date.parse(s.applied_at) > 8000) s.status = 'active'; return meS(); }
    if (method === 'POST' && (m = path.match(/^\/seller\/orders\/(\d+)\/return$/))) { need('returns'); return createReturn(u, s, +m[1], b); }
    if (method === 'POST' && (m = path.match(/^\/seller\/returns\/(\d+)\/cancel$/))) {
      need('returns'); const r = (db.returns || []).find((x) => x.id === +m[1] && x.seller_id === s.id); if (!r) throw err(404, 'Возврат не найден');
      if (r.status !== 'pending') throw err(400, 'Покупатель уже ответил'); r.status = 'canceled'; return { ok: true };
    }
    if (/^\/seller\/(orders|handovers)/.test(path)) { const r = sellerOrdersApi(u, s, method, path, b); if (r) return r; }
    if (path.startsWith('/seller/shop')) {
      need('shop');
      if (path === '/seller/shop/requisites-code') return { sent: true, phone: phoneFmt(u.phone), dev_code: otpNew(u.phone, 'requisites') };
      if (path === '/seller/shop/requisites') { const q = checkReq(b.bank, b.account); useOtp(u.phone, 'requisites', b.code); Object.assign(s, q); return meS(); }
      if (clean(b.name).length < 2 || String(b.address || '').trim().length < 5) throw err(422, 'Проверьте заполнение полей');
      Object.assign(s, { name: clean(b.name), address: b.address.trim(), hours: String(b.hours || '').trim() }); return meS();
    }
    if (path.startsWith('/seller/staff')) {
      need('staff');
      const ord = { owner: 0, manager: 1, cashier: 2 }, list = () => db.users.filter((x) => x.seller_id === s.id).sort((x, y) => ord[x.seller_role] - ord[y.seller_role] || x.id - y.id)
        .map((x) => ({ id: x.id, name: staffName(x), phone: phoneFmt(x.phone), role: x.seller_role, handed: db.apps.filter((a) => a.seller_id === s.id && a.handed_by_id === x.id).length, you: x.id === u.id }));
      const check = () => { if (!['manager', 'cashier'].includes(b.role)) throw err(422, 'Выберите роль: менеджер или кассир'); if (String(b.name || '').trim().length < 2) throw err(422, 'Укажите имя сотрудника'); return b.name.trim(); };
      if (method === 'GET') return list();
      if ((m = path.match(/^\/seller\/staff\/(\d+)$/))) {
        const x = db.users.find((y) => y.id === +m[1] && y.seller_id === s.id); if (!x) throw err(404, 'Сотрудник не найден');
        if (x.seller_role === 'owner') throw err(400, 'Владельца магазина нельзя изменить или удалить');
        if (method === 'DELETE') Object.assign(x, { seller_id: null, seller_role: null, staff_name: '' }); else Object.assign(x, { staff_name: check(), seller_role: b.role });
        return list();
      }
      const name = check(), ph = normPhone(b.phone); let x = db.users.find((y) => y.phone === ph);
      if (x && x.blocked) throw err(409, 'Этот номер нельзя добавить');
      if (x && x.seller_id) throw err(409, x.seller_id === s.id ? 'Этот сотрудник уже добавлен' : 'Этот номер уже работает в другом магазине');
      if (!x) { x = { id: nextId(db.users), phone: ph, name, role: 'seller', credit_limit: 0, card: '', pin: '', created_at: new Date().toISOString() }; db.users.push(x); }
      Object.assign(x, { seller_id: s.id, seller_role: b.role, staff_name: name }); return list();
    }
    if (path === '/seller/payouts') { need('payouts'); return payoutsOut(s); }
    if (path.startsWith('/seller/products')) need('catalog');
    if (path === '/seller/products') {
      if (method === 'GET') return db.products.filter((p) => p.seller_id === s.id && !p.deleted).sort((x, y) => y.id - x.id).map(out);
      const p = { ...productData(b), id: nextId(db.products), seller_id: s.id, deleted: false }; db.products.push(p); return out(p);
    }
    if (method === 'POST' && path === '/seller/products/import') {
      const key = (x, y) => (x + ' ' + y).toLowerCase(), plan = (b.items || []).map((it) => { const old = db.products.find((p) => p.seller_id === s.id && !p.deleted && key(p.brand, p.name) === key(clean(it.brand), clean(it.name))); return [old, productData(it, old)]; });
      if (!plan.length || plan.length > 300) throw err(422, 'За раз можно загрузить от 1 до 300 товаров');
      let added = 0, updated = 0;
      plan.forEach(([old, d]) => { if (old) { delete d.photos; delete d.active; if (!d.description) delete d.description; Object.assign(old, d); updated++; } else { db.products.push({ ...d, id: nextId(db.products), seller_id: s.id, deleted: false }); added++; } });
      return { added, updated };
    }
    if ((m = path.match(/^\/seller\/products\/(\d+)$/))) {
      const p = own(+m[1]);
      if (method === 'DELETE') { p.deleted = true; p.active = false; p.photos = []; return { ok: true }; }
      if (b.full) Object.assign(p, productData(b.full, p));
      if (b.active != null) p.active = !!b.active;
      if (b.price != null) { if (!(b.price > 0 && b.price <= 1e7)) throw err(422, 'Проверьте цену'); const sh = b.price - p.price; if ((p.option_prices || []).some((x) => x + sh <= 0)) throw err(422, 'Проверьте цены вариантов'); p.option_prices = (p.option_prices || []).map((x) => x + sh); p.price = b.price; }
      return out(p);
    }
    if (method === 'GET' && path === '/seller/sales') {
      need('stats');
      return db.apps.filter((a) => a.seller_id === s.id && a.status === 'signed').sort((x, y) => y.id - x.id).map((a) => {
        const i = db.insts.find((x) => x.application_id === a.id);
        return { number: a.number, signed_at: (i && i.created_at) || a.created_at, product_id: a.product_id, device: a.device, color: a.color, category: prodOf(a).category, price: a.price, months: a.months, buyer: buyerShort(db.users.find((x) => x.id === a.user_id)) };
      });
    }
    throw err(404, 'Не найдено');
  }
  /* ---------- Түндүк и кредиторы (зеркало backend/app/tunduk.py и lenders.py) ---------- */
  const EMPLOYERS = ['ОсОО «Ала-Тоо Ритейл»', 'Министерство образования КР', 'ОсОО «Бишкек Сервис»', 'Мегаком', 'Кыргызтелеком', 'Городская больница №4', 'ОсОО «Строй Инвест»', 'Шоро', 'Таможенная служба КР', 'Индивидуальный предприниматель (патент)'];
  const STREETS = ['ул. Токтогула', 'пр. Чуй', 'ул. Киевская', 'мкр. Джал', 'ул. Ахунбаева', 'ул. Московская', 'мкр. Асанбай', 'ул. Ленина'];
  const hstr = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) % 1000003; return h; };
  const birthOf = (pin) => { const d = +pin.slice(1, 3), m = +pin.slice(3, 5), y = +pin.slice(5, 9), t = new Date(y, m - 1, d); return /^[12]\d{13}$/.test(pin) && t.getDate() === d && t.getMonth() === m - 1 ? t : null; };
  const ageOf = (pin) => { const b = birthOf(pin); if (!b) return null; const t = new Date(); return t.getFullYear() - b.getFullYear() - (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate()) ? 1 : 0); };
  function tundukCheck(pin, city) {
    const h = hstr(pin), credit = h % 10 === 0 ? 'bad' : h % 10 === 1 || h % 10 === 2 ? 'none' : 'good';
    return { passport: 'Действителен', name_match: true, registration: `${city || 'г. Бишкек'}, ${STREETS[h % STREETS.length]}, ${10 + h % 140}`, employer: EMPLOYERS[Math.floor(h / 7) % EMPLOYERS.length],
      income: 30000 + Math.floor(h / 13) % 13 * 7000, employed_months: 4 + Math.floor(h / 17) % 70, credit, active_loans: credit !== 'good' ? 0 : Math.floor(h / 19) % 3 };
  }
  const LENDERS = [['aksuu', 'Ак-Суу Банк', 'Банк', '#1F6FB2', { 3: 0, 6: 0, 12: 5, 24: 15 }, 400000, 0.40, true, false, 6, 10], ['naryn', 'Нарын Капитал Банк', 'Банк', '#7A3FB0', { 3: 0, 6: 2, 12: 7, 24: 17 }, 500000, 0.45, false, false, 3, 10],
    ['sanarip', 'Санарип Финанс', 'МФК', '#2F8F3A', { 3: 1, 6: 3, 12: 9, 24: 20 }, 300000, 0.50, true, false, 6, 15], ['sarychelek', 'Сары-Челек Финанс', 'МФК', '#0E9F8A', { 3: 2, 6: 4, 12: 10, 24: 22 }, 250000, 0.50, false, false, 3, 12],
    ['kutman', 'Кутман Кредит', 'МКК', '#E07A1F', { 3: 3, 6: 7, 12: 14, 24: 28 }, 150000, 0.60, false, true, 0, 8], ['yrys', 'Ырыс Микрокредит', 'МКК', '#C2405A', { 3: 4, 6: 8, 12: 15, 24: 30 }, 120000, 0.60, false, true, 0, 10]];
  const lenderInfo = (code) => { const x = LENDERS.find((l) => l[0] === code); return x ? { code: x[0], name: x[1], type: x[2], color: x[3] } : null; };
  const bestTerms = (amount, months) => { const ps = LENDERS.filter((l) => amount <= l[5]).map((l) => l[4][months]); if (!ps.length) return null; const total = pyRound(amount * (1 + Math.min(...ps) / 100)); return { monthly: pyRound(total / months), overpayment: total - amount }; };
  const monthlyFrom = (p) => (bestTerms(p.price, 12) || { monthly: 0 }).monthly;
  const pyRound = (x) => { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : f % 2 === 0 ? f : f + 1; };
  function lenderOffers(pin, tk, price, down, months, load = 0) {
    const amount = price - down, out = LENDERS.map(([code, name, type, color, markup, maxSum, maxRatio, needHist, takeBad, minEmp, rnd]) => {
      const pct = markup[months], total = pyRound(amount * (1 + pct / 100)), monthly = pyRound(total / months);
      const reason = amount > maxSum ? `Сумма больше лимита организации (${String(maxSum).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} сом)` : tk.credit === 'bad' && !takeBad ? 'Просрочки в кредитной истории'
        : tk.credit === 'none' && needHist ? 'Нужна кредитная история' : (monthly + load) / Math.max(1, tk.income) > maxRatio ? 'Высокая нагрузка относительно дохода'
        : tk.employed_months < minEmp ? `Стаж на текущей работе меньше ${minEmp} мес.` : hstr(pin + code + price) % 100 < rnd ? 'Не прошла внутренняя проверка организации' : '';
      return { code, name, type, color, status: reason ? 'declined' : 'approved', reason, months, markup_pct: pct, monthly: reason ? 0 : monthly, overpayment: reason ? 0 : total - amount, total: reason ? 0 : total + down };
    });
    const best = out.filter((o) => o.status === 'approved').sort((a, b) => a.overpayment - b.overpayment || a.code.localeCompare(b.code))[0];
    if (best) best.best = true;
    return out;
  }
  const RELATIONS = ['Мама', 'Папа', 'Супруг', 'Супруга', 'Брат', 'Сестра', 'Сын', 'Дочь', 'Дядя', 'Тётя', 'Бабушка', 'Дедушка', 'Другой родственник', 'Друг', 'Коллега'];
  const CITIES = ['Бишкек', 'Ош', 'Джалал-Абад', 'Каракол', 'Токмок', 'Нарын', 'Талас', 'Баткен', 'Кара-Балта', 'Узген', 'Кызыл-Кия', 'Балыкчы', 'Чолпон-Ата', 'Другой'];
  function cleanContact(c, own) {
    if (!c || !RELATIONS.includes(c.relation)) throw err(422, 'Укажите, кем вам приходится контакт');
    if (!c.name || c.name.trim().length < 2) throw err(422, 'Проверьте заполнение полей');
    const phone = normPhone(c.phone); if (phone === own) throw err(422, 'Номер контакта не должен совпадать с вашим');
    return { relation: c.relation, name: c.name.trim(), phone };
  }
  function cleanContacts(list, own) {
    const out = (list || []).map((c) => cleanContact(c, own));
    if (out.length < 2) throw err(422, 'Укажите минимум 2 контакта членов семьи');
    if (out.length > 4) throw err(422, 'Можно указать не больше 4 контактов');
    if (new Set(out.map((c) => c.phone)).size !== out.length) throw err(422, 'Номера контактов не должны повторяться');
    return out;
  }
  function checkIdentity(b) {
    const name = String(b.name || '').trim().split(/\s+/).filter(Boolean).join(' ');
    if (name.split(' ').length < 2) throw err(422, 'Укажите фамилию, имя и отчество как в паспорте');
    if (!birthOf(String(b.pin || ''))) throw err(422, 'ПИН — 14 цифр с ID-карты, начинается с 1 или 2');
    const a = ageOf(b.pin); if (a < 18 || a > 75) throw err(422, 'Рассрочка доступна с 18 до 75 лет');
    const passport = String(b.passport || '').toUpperCase().replace(/\s/g, '');
    if (!/^(ID|AN|AC)\d{7}$/.test(passport)) throw err(422, 'Номер документа: ID и 7 цифр (например, ID1234567)');
    if (!CITIES.includes(b.city)) throw err(422, 'Выберите город');
    if (String(b.address || '').trim().length < 5) throw err(422, 'Укажите адрес проживания: улица, дом, квартира');
    return { name, pin: b.pin, passport, city: b.city, address: b.address.trim() };
  }
  const sellerCard = (id) => { const s = db.sellers.find((x) => x.id === id); return s ? { id: s.id, name: s.name, legal_name: s.legal_name, address: s.address, inn: s.inn, hours: s.hours || '', active: s.status === 'active' } : null; };
  const checkShop = (a) => { const s = db.sellers.find((x) => x.id === a.seller_id); if (s && s.status !== 'active') throw err(403, 'Магазин временно приостановлен. Не вносите взнос: от покупки можно отказаться бесплатно'); };
  const canBuy = (u) => { if (u.blocked) throw err(403, BUY_BLOCKED); };
  /* что покупатель уже взял: активные рассрочки и подписанные, но не выданные договоры */
  function checkLimit(u, amount) {
    const act = db.insts.filter((i) => i.user_id === u.id && i.status === 'active'), wait = db.apps.filter((a) => a.user_id === u.id && a.status === 'awaiting');
    const free = Math.max(0, u.credit_limit - Math.round(act.reduce((s, i) => s + leftOf(i), 0) + wait.reduce((s, a) => s + a.total - a.down_amount, 0)));
    if (amount > free) throw err(400, `Нужно ${money(amount)}, а доступный лимит — ${money(free)}. ${free ? 'Увеличьте первый взнос или выберите товар дешевле' : 'Лимит освободится, когда погасите действующую рассрочку'}`);
    return act.reduce((s, i) => s + db.apps.find((a) => a.id === i.application_id).monthly, 0) + wait.reduce((s, a) => s + a.monthly, 0);
  }
  /* ---------- выдача товара по QR (зеркало backend/app/handover.py) ---------- */
  const QR_TTL = 180e3, ACT_TTL = 15 * 60e3, WINDOW = 72 * 3600e3, QR_PREFIX = 'BRK1:';
  function expireAwaiting() {
    const now = Date.now();
    db.apps.filter((a) => ['offers', 'approved'].includes(a.status) && !a.demo && Date.parse(a.created_at) + OFFER_TTL < now).forEach((a) => {
      a.status = 'canceled'; notify(db.users.find((x) => x.id === a.user_id), 'status', 'Ответы банков истекли', `Заявка ${a.number} на ${a.device} закрыта: предложения действуют 3 дня. Долга нет, можно отправить новую заявку.`);
    });
    db.apps.filter((a) => a.status === 'awaiting' && Date.parse(a.handover_deadline) < now).forEach((a) => {
      a.status = 'canceled'; release(a); const cu = db.users.find((x) => x.id === a.user_id);
      notify(cu, 'status', `Договор ${a.number} отменён`, `Товар ${a.device} не был выдан в течение 72 часов. Рассрочка не начиналась, платить ничего не нужно.`);
    });
  }
  const luhnOk = (d) => [...d].reverse().map(Number).reduce((s, n, i) => s + (i % 2 ? (n * 2 > 9 ? n * 2 - 9 : n * 2) : n), 0) % 10 === 0;
  function checkSerial(cat, v) {
    v = String(v || '').replace(/[\s-]/g, '').toUpperCase();
    if (cat === 'phones') { if (!/^\d{15}$/.test(v) || !luhnOk(v)) throw err(422, 'IMEI — 15 цифр (набрать *#06# на телефоне или посмотреть на коробке)'); }
    else if (!/^[A-Z0-9]{4,30}$/.test(v)) throw err(422, 'Укажите серийный номер или артикул изделия (от 4 символов)');
    return v;
  }
  const buyerShort = (cu) => { const p = (cu.name || '').split(/\s+/).filter(Boolean); return p.length >= 2 ? `${p[1]} ${p[0][0]}.` : p[0] || 'Покупатель'; };
  function actText(a, h) {
    const cu = db.users.find((x) => x.id === a.user_id), s = db.sellers.find((x) => x.id === a.seller_id) || {}, L = lenderInfo(a.lender) || { name: '—' }, p = db.products.find((x) => x.id === a.product_id);
    return `АКТ ПРИЁМА-ПЕРЕДАЧИ ТОВАРА к договору рассрочки № ${a.number}. Продавец: ${s.legal_name}, магазин «${s.name}», ИНН ${s.inn}, ${s.address}. `
      + `Покупатель: ${cu.name}, ПИН ${cu.pin}, ID-карта ${cu.passport}, тел. ${phoneFmt(cu.phone)}. Кредитор: ${L.name}. Товар: ${a.device}, ${a.color}; ${p.category === 'phones' ? 'IMEI' : 'Серийный номер / артикул'}: ${h.imei}. `
      + `Стоимость ${a.price} сом, первый взнос ${a.down_amount} сом, сумма рассрочки ${Math.round(a.total - a.down_amount)} сом, ${a.months} платежей по ${Math.round(a.monthly)} сом. `
      + 'Покупатель подтверждает, что получил указанный товар, проверил комплектность, внешний вид и работоспособность и претензий не имеет. Акт подписан простой электронной подписью (код из SMS) после сканирования одноразового QR-кода продавца.';
  }
  function handoverApi(u, method, path, body) {
    let m; if (!db.handovers) db.handovers = [];
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/cancel$/))) {
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id); if (!a) throw err(404, 'Заявка не найдена');
      if (!['offers', 'approved', 'awaiting'].includes(a.status)) throw err(400, 'Эту заявку уже нельзя отменить');
      a.status = 'canceled'; release(a); return appOut(a);
    }
    if (method === 'POST' && path === '/handover/scan') {
      canBuy(u); expireAwaiting(); let h = null;
      if (body.payload) { const p = String(body.payload).trim(); if (!p.startsWith(QR_PREFIX)) throw err(400, 'Это не QR выдачи товара Bereke'); h = db.handovers.find((x) => x.token === p.slice(QR_PREFIX.length)); }
      else if (/^\d{6}$/.test(String(body.code || '').trim())) { const mine = db.apps.filter((a) => a.user_id === u.id && a.status === 'awaiting').map((a) => a.id); h = [...db.handovers].reverse().find((x) => x.code === String(body.code).trim() && mine.includes(x.application_id) && ['pending', 'scanned'].includes(x.status)); }
      if (!h) throw err(404, 'Код не найден. Попросите продавца показать QR заново');
      const a = db.apps.find((x) => x.id === h.application_id);
      if (a.user_id !== u.id) throw err(403, 'Этот QR оформлен на другого покупателя');
      if (a.status !== 'awaiting') throw err(400, 'Товар по этому договору уже выдан или договор отменён');
      if (h.status === 'confirmed') throw err(400, 'Товар уже выдан');
      if (Date.parse(h.expires_at) < Date.now() || h.status === 'expired') { h.status = 'expired'; throw err(400, 'QR-код устарел — попросите продавца показать новый'); }
      checkShop(a);
      if (h.status === 'pending') Object.assign(h, { status: 'scanned', scanned_at: new Date().toISOString(), expires_at: new Date(Date.now() + ACT_TTL).toISOString() }); // повторный скан срок не продлевает
      h.act_text = actText(a, h);
      const code = String(Math.floor(1000 + Math.random() * 9000)); db.otp[u.phone + ':act' + h.id] = code;
      return { handover_id: h.id, application: appOut(a), imei: h.imei, is_imei: db.products.find((x) => x.id === a.product_id).category === 'phones', photo: !!h.photo, act_text: h.act_text, expires_at: h.expires_at, phone: phoneFmt(u.phone), dev_code: code };
    }
    if (method === 'POST' && (m = path.match(/^\/handover\/(\d+)\/confirm$/))) {
      const h = db.handovers.find((x) => x.id === +m[1]); if (!h) throw err(404, 'Выдача не найдена');
      const a = db.apps.find((x) => x.id === h.application_id);
      if (a.user_id !== u.id) throw err(403, 'Этот акт оформлен на другого покупателя');
      canBuy(u); if (a.status !== 'awaiting') throw err(400, 'Товар по этому договору уже выдан или договор отменён');
      checkShop(a);
      if (h.status === 'expired' || Date.parse(h.expires_at) < Date.now()) throw err(400, 'Время на подпись акта вышло. Попросите продавца показать новый QR');
      if (h.status !== 'scanned') throw err(400, 'Сначала отсканируйте QR продавца');
      if (!body.agree) throw err(422, 'Подтвердите, что товар получен и проверен');
      if (db.otp[u.phone + ':act' + h.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      delete db.otp[u.phone + ':act' + h.id];
      const now = new Date().toISOString();
      h.evidence = { confirmed_at: now, scanned_at: h.scanned_at, geo: body.geo || null, device: navigator.userAgent.slice(0, 200), ip: 'демо-режим', phone: phoneFmt(u.phone), imei: h.imei, photo: !!h.photo, staff: h.staff_name };
      h.status = 'confirmed'; h.confirmed_at = now; h.hashInput = h.act_text + JSON.stringify(h.evidence, Object.keys(h.evidence).sort());
      const fin = Math.round(a.total - a.down_amount), base = Math.round(fin / a.months), start = new Date(), payments = [];
      for (let n = 1; n <= a.months; n++) payments.push({ number: n, due_date: iso(addMonths(start, n)), amount: n < a.months ? base : fin - base * (a.months - 1), paid: false });
      const i = { id: nextId(db.insts), application_id: a.id, user_id: u.id, status: 'active', auto_pay: true, payments, created_at: now };
      a.status = 'signed'; a.handed_at = now; a.handed_by_id = h.staff_id; a.handed_by = h.staff_name; db.insts.push(i);
      notify(u, 'contract', 'Товар получен — рассрочка активна', `${a.device}: акт по договору ${a.number} подписан. Первый платёж ${money(payments[0].amount)} — ${dayLong(payments[0].due_date)}, спишем с карты ${u.card}.`, i.id);
      return instOut(i);
    }
    return null;
  }
  const serialOf = (a) => { const x = (db.returns || []).filter((r) => r.application_id === a.id && r.kind === 'exchange' && r.status === 'confirmed').pop(); if (x) return x.new_serial; const h = (db.handovers || []).find((y) => y.application_id === a.id && y.status === 'confirmed'); return h ? h.imei : ''; };
  const orderOut = (a) => { const r = retOf(a);
    return { id: a.id, number: a.number, device: a.device, color: a.color, category: prodOf(a).category, buyer: buyerShort(db.users.find((x) => x.id === a.user_id)), price: a.price, down: a.down_amount, months: a.months,
      lender: (lenderInfo(a.lender) || {}).name || '', status: a.status, created_at: a.created_at, deadline: a.handover_deadline || null, handed_at: a.handed_at || null, handed_by: a.handed_by || '', imei: serialOf(a),
      return: r && { id: r.id, kind: r.kind, reason: r.reason, note: r.note, status: r.status, down: r.down, paid: r.paid, staff: r.staff_name, at: r.confirmed_at || r.created_at } }; };
  /* ---------- возвраты и обмены (зеркало backend/app/returns.py) ---------- */
  const NO_RETURN = ['jewelry', 'gold', 'phones', 'laptops', 'tablets', 'tv', 'audio', 'watches', 'appliances', 'gaming'];
  const REASONS = { defect: 'Брак или неисправность', unsuitable: 'Не подошёл', other: 'Другая причина' };
  function returnText(a, r) {
    const cu = db.users.find((x) => x.id === a.user_id), s = db.sellers.find((x) => x.id === a.seller_id);
    const head = `по договору рассрочки № ${a.number}. Продавец: ${s.legal_name}, магазин «${s.name}», ИНН ${s.inn}. Покупатель: ${cu.name}, тел. ${phoneFmt(cu.phone)}. Товар: ${a.device}, ${a.color}${r.old_serial ? ', № ' + r.old_serial : ''}. Причина: ${REASONS[r.reason].toLowerCase()}. `;
    return r.kind === 'exchange' ? `АКТ ОБМЕНА ТОВАРА ${head}Взамен передан такой же товар, № ${r.new_serial}. График платежей не меняется. Подписан кодом из SMS.`
      : `АКТ ВОЗВРАТА ТОВАРА ${head}Договор рассрочки прекращается, новых платежей нет. Первый взнос ${r.down} сом возвращает продавец, внесённые платежи ${r.paid} сом возвращает кредитор на карту покупателя. Подписан кодом из SMS.`;
  }
  const paidSum = (a) => { const i = db.insts.find((x) => x.application_id === a.id); return i ? i.payments.filter((p) => p.paid).reduce((x, p) => x + p.amount, 0) : 0; };
  function createReturn(u, s, id, b) {
    const a = db.apps.find((x) => x.id === id && x.seller_id === s.id); if (!a) throw err(404, 'Заказ не найден');
    if (a.status !== 'signed' || !a.handed_at) throw err(400, 'Вернуть можно только выданный товар');
    if (!db.returns) db.returns = [];
    if (db.returns.some((r) => r.application_id === a.id && r.status === 'pending')) throw err(400, 'По этому заказу уже ждём подтверждения покупателя');
    if (!['return', 'exchange'].includes(b.kind) || !REASONS[b.reason]) throw err(422, 'Выберите, что оформить, и причину');
    if (b.reason === 'unsuitable' && NO_RETURN.includes(prodOf(a).category)) throw err(400, 'Исправный товар этой категории по закону не возвращают и не меняют');
    const days = b.reason === 'unsuitable' ? 14 : 365, note = String(b.note || '').trim().slice(0, 300);
    if (Date.now() - Date.parse(a.handed_at) > days * 864e5) throw err(400, `Срок для этой причины — ${days} дней с выдачи, он прошёл`);
    if (b.reason === 'other' && note.length < 5) throw err(422, 'Опишите причину');
    const old = serialOf(a), ret = b.kind === 'return'; let nw = '';
    if (!ret) { nw = checkSerial(prodOf(a).category, b.new_serial); if (nw === old) throw err(422, 'Это номер прежнего товара — введите номер нового'); if (stockLeft(prodOf(a), a.storage) === 0) throw err(400, 'На складе нет такого же товара для обмена'); }
    const r = { id: nextId(db.returns), application_id: a.id, seller_id: s.id, kind: b.kind, reason: b.reason, note, old_serial: old, new_serial: nw, status: 'pending', down: ret ? a.down_amount : 0, paid: ret ? paidSum(a) : 0, staff_name: staffName(u), created_at: new Date().toISOString() };
    r.act_text = returnText(a, r); db.returns.push(r);
    notify(db.users.find((x) => x.id === a.user_id), 'status', 'Подтвердите ' + (ret ? 'возврат' : 'обмен'), `Магазин оформил ${ret ? 'возврат' : 'обмен'} по договору ${a.number}. Откройте «Мои заказы» и подтвердите кодом из SMS.`);
    return orderOut(a);
  }
  function buyerReturnApi(u, method, path, body) {
    const m = path.match(/^\/returns\/(\d+)\/(code|confirm|decline)$/); if (!m || method !== 'POST') return null;
    const r = (db.returns || []).find((x) => x.id === +m[1]), a = r && db.apps.find((x) => x.id === r.application_id);
    if (!a || a.user_id !== u.id) throw err(404, 'Возврат не найден');
    if (r.status !== 'pending') throw err(400, 'Этот возврат уже закрыт');
    if (m[2] === 'code') return { sent: true, phone: phoneFmt(u.phone), dev_code: otpNew(u.phone, 'return' + r.id) };
    if (m[2] === 'decline') { r.status = 'declined'; return appOut(a); }
    const p = prodOf(a);
    if (r.kind === 'exchange' && stockLeft(p, a.storage) === 0) throw err(400, 'Товара для обмена больше нет на складе — обратитесь к продавцу');
    useOtp(u.phone, 'return' + r.id, body.code);
    r.status = 'confirmed'; r.confirmed_at = new Date().toISOString();
    if (r.kind === 'return') {
      const paid = paidSum(a); if (paid !== r.paid) { r.paid = paid; r.act_text = returnText(a, r); }
      a.status = 'returned'; const i = db.insts.find((x) => x.application_id === a.id); if (i) i.status = 'returned';
      if (r.reason !== 'defect') stockAdd(p, a.storage, 1);
      notify(u, 'status', 'Возврат оформлен', `Договор ${a.number} закрыт, платить больше не нужно.`);
    } else { stockAdd(p, a.storage, -1); notify(u, 'status', 'Обмен оформлен', `Новый товар № ${r.new_serial} записан в договор ${a.number}. График не изменился.`); }
    return appOut(a);
  }
  const useOtp = (ph, purpose, code) => { const k = ph + ':' + purpose; if (!db.otp[k] || db.otp[k] !== String(code || '').trim()) throw err(400, 'Неверный код'); delete db.otp[k]; };
  function sellerOrdersApi(u, s, method, path, body) {
    let m; if (!db.handovers) db.handovers = [];
    if (method === 'GET' && path === '/seller/orders') {
      expireAwaiting();
      return { awaiting: db.apps.filter((a) => a.seller_id === s.id && a.status === 'awaiting').map(orderOut),
        handed: db.apps.filter((a) => a.seller_id === s.id && a.handed_at).sort((a, b) => b.handed_at.localeCompare(a.handed_at)).slice(0, 10).map(orderOut) };
    }
    if (method === 'GET' && path === '/seller/orders/all') {
      expireAwaiting();
      return db.apps.filter((a) => a.seller_id === s.id && ['awaiting', 'signed', 'returned', 'canceled'].includes(a.status) && (a.handover_deadline || a.handed_at)).sort((a, b) => b.id - a.id).map(orderOut);
    }
    if (method === 'POST' && (m = path.match(/^\/seller\/orders\/(\d+)\/handover$/))) {
      expireAwaiting();
      const a = db.apps.find((x) => x.id === +m[1] && x.seller_id === s.id); if (!a) throw err(404, 'Заказ не найден');
      if (a.status !== 'awaiting') throw err(400, 'Заказ уже выдан или отменён');
      if (a.user_id === u.id) throw err(403, 'Нельзя выдать товар самому себе — попросите другого сотрудника магазина');
      if (s.status !== 'active') throw err(403, 'Магазин приостановлен, выдавать товар нельзя. Свяжитесь с менеджером: +996 312 000 000');
      const imei = checkSerial(prodOf(a).category, body.imei);
      db.handovers.filter((x) => x.application_id === a.id && ['pending', 'scanned'].includes(x.status)).forEach((x) => (x.status = 'expired'));
      const busy = new Set(db.handovers.filter((x) => ['pending', 'scanned'].includes(x.status)).map((x) => x.code)); let code;
      do code = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); while (busy.has(code));
      const tok = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
      const h = { id: nextId(db.handovers), application_id: a.id, seller_id: s.id, staff_id: u.id, staff_name: staffName(u), imei, token: tok, code, expires_at: new Date(Date.now() + QR_TTL).toISOString(), status: 'pending', photo: false, created_at: new Date().toISOString() };
      db.handovers.push(h); return { id: h.id, payload: QR_PREFIX + tok, code, expires_at: h.expires_at, ttl: QR_TTL / 1000, status: h.status };
    }
    if ((m = path.match(/^\/seller\/handovers\/(\d+)(\/photo)?$/))) {
      const h = db.handovers.find((x) => x.id === +m[1] && x.seller_id === s.id); if (!h) throw err(404, 'Выдача не найдена');
      if (['pending', 'scanned'].includes(h.status) && Date.parse(h.expires_at) < Date.now()) h.status = 'expired';
      if (m[2]) { h.photo = true; return { id: h.id, photo: true }; }
      return { id: h.id, status: h.status, imei: h.imei, photo: !!h.photo, left: Math.max(0, Math.round((Date.parse(h.expires_at) - Date.now()) / 1000)) };
    }
    return null;
  }
  async function handle(method, url, body, token, isForm) {
    sync();
    await ready();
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
      u.failed = 0; u.lockedUntil = 0;
      return ok(session(u));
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
      let data = null, contacts = null;
      if (m[1] === 'register') {
        data = checkIdentity(body); contacts = cleanContacts(body.contacts, ph);
        if (db.users.some((x) => x.pin === data.pin && x.phone !== ph)) throw err(409, 'Аккаунт с этим ПИН уже есть — войдите со своего номера');
      }
      if (db.otp[ph + ':' + m[1]] !== String(body.code).trim()) throw err(400, 'Код недействителен или истёк, запросите новый');
      delete db.otp[ph + ':' + m[1]];
      if (!u) u = newUser(ph);
      if (data) Object.assign(u, data, { contacts, role: 'client', credit_limit: u.credit_limit || 150000 }); // у сотрудника магазина лимита не было
      u.pw = await pwHash(ph, body.password); u.failed = 0; u.lockedUntil = 0;
      if (m[1] === 'register') return ok({ registered: true, phone: phoneFmt(ph) });
      if (m[1] === 'reset') Object.keys(db.sessions).forEach((t) => { if (db.sessions[t] === u.id) delete db.sessions[t]; });
      return ok(session(u));
    }
    if (method === 'POST' && path === '/auth/logout') { delete db.sessions[token]; return ok({ ok: true }); }
    if (method === 'POST' && path === '/auth/request-otp') { const ph = normPhone(body.phone); db.otp[ph + ':login'] = '4829'; return ok({ sent: true, dev_code: '4829' }); }
    if (method === 'POST' && path === '/auth/verify') {
      const ph = normPhone(body.phone);
      if (db.otp[ph + ':login'] !== String(body.code).trim()) throw err(400, 'Неверный код');
      let u = db.users.find((x) => x.phone === ph);
      if (!u) throw err(404, 'Аккаунт с этим номером не найден — зарегистрируйтесь');
      const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id;
      return ok({ token: t, user: meOut(u) });
    }
    if (method === 'GET' && path === '/categories') return ok(CATS.map(([id, name]) => ({ id, name, count: db.products.filter((p) => onSale(p) && p.category === id).length })));
    if (method === 'GET' && path === '/products') { const cat = new URLSearchParams(qs || '').get('category'); return ok(db.products.filter((p) => onSale(p) && (!cat || p.category === cat)).sort((a, b) => b.popular - a.popular).map(pubProduct)); }
    if (method === 'POST' && path === '/calc') {
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || p.deleted || !p.active || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      const c = calc(variantPrice(p, body.storage), body.months, body.down_pct), t = bestTerms(c.price - c.down_amount, c.months) || { monthly: 0, overpayment: 0 };
      return { ...c, ...t, total: c.price + t.overpayment };
    }
    if (method === 'POST' && path.startsWith('/seller/register')) return ok(shopRegisterApi(path, body || {}));
    const u = db.users.find((x) => x.id === db.sessions[token]);
    if (!u) throw err(401, 'Требуется авторизация');
    if (path === '/me') {
      if (method === 'PATCH') {
        const diff = ['name', 'pin', 'passport'].filter((k) => body[k] != null && String(body[k]).trim().toUpperCase() !== String(u[k] || '').toUpperCase());
        if ((diff.length && u.kyc_verified) || (diff.includes('pin') && u.tunduk)) throw err(400, 'ФИО, ПИН и документ подтверждены идентификацией — для изменения обратитесь в поддержку');
        if (body.name != null) { if (body.name.trim().length < 2) throw err(422, 'Укажите ФИО'); u.name = body.name.trim(); }
        if (body.pin != null) { if (!/^[12]\d{13}$/.test(body.pin)) throw err(422, 'ПИН должен содержать 14 цифр'); u.pin = body.pin; }
        if (body.passport != null) { if (!/^(ID|AN|AC)\d{7}$/i.test(body.passport)) throw err(422, 'Номер документа: ID и 7 цифр'); u.passport = body.passport.toUpperCase(); }
        if (body.city != null) { if (!CITIES.includes(body.city)) throw err(422, 'Выберите город'); u.city = body.city; }
        if (body.address != null) { if (body.address.trim().length < 5) throw err(422, 'Укажите адрес проживания'); u.address = body.address.trim(); }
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
    if (method === 'PUT' && path === '/me/contacts') { u.contacts = cleanContacts(body.contacts, u.phone); return ok(meOut(u)); }
    if (method === 'POST' && (m = path.match(/^\/kyc\/(id|id_back|selfie|selfie_doc)$/))) { if (m[1] === 'selfie_doc') u.selfieDocAt = Date.now(); else { u['kyc_' + m[1]] = true; u.kyc_verified = false; } return ok(meOut(u)); }
    if (method === 'POST' && path === '/kyc/verify') {
      if (!kycDone(u)) throw err(400, 'Загрузите обе стороны ID-карты и селфи');
      if (!u.pin || !u.name) throw err(400, 'Заполните ФИО и ПИН в профиле');
      u.tunduk = { ...tundukCheck(u.pin, u.city), checked_at: new Date().toISOString() }; u.kyc_verified = true; u.credit_limit = u.credit_limit || 150000; return ok(meOut(u));
    }
    if (method === 'POST' && path === '/applications') {
      canBuy(u);
      if (!u.kyc_verified || !u.tunduk) throw err(400, 'Сначала пройдите идентификацию в профиле');
      if (!(u.selfieDocAt && Date.now() - u.selfieDocAt < 3600e3)) throw err(400, 'Сделайте селфи с документом для подтверждения заявки');
      const contact = cleanContact(body.contact, u.phone);
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !onSale(p) || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      if (stockLeft(p, body.storage) === 0) throw err(400, 'Этот вариант закончился — выберите другой');
      const c = calc(variantPrice(p, body.storage), body.months, body.down_pct), seller = db.sellers.find((x) => x.id === p.seller_id);
      const cn = colorsOf(p).map((c) => c.name), color = cn.includes(body.color) ? body.color : cn[0], tk = u.tunduk;
      const offers = lenderOffers(u.pin, tk, c.price, c.down_amount, c.months, checkLimit(u, c.price - c.down_amount)), okd = offers.filter((o) => o.status === 'approved'), best = okd.find((o) => o.best);
      const a = { id: nextId(db.apps), seller_id: seller ? seller.id : null, commission_pct: seller ? seller.commission_pct : 0, demo: false, number: `BR-${4901 + db.apps.length}-${String(new Date().getFullYear() % 100).padStart(2, '0')}`, user_id: u.id, product_id: p.id, price: c.price, color, device: `${p.name} ${body.storage}`, storage: body.storage,
        months: c.months, down_pct: c.down_pct, down_amount: c.down_amount, monthly: best ? best.monthly : c.monthly, overpayment: best ? best.overpayment : 0, total: best ? best.total : c.total,
        employer: tk.employer, income: tk.income, contact: `${contact.name} (${contact.relation.toLowerCase()}), ${phoneFmt(contact.phone)}`, contact_info: contact, offers, lender: null,
        score: Math.round(okd.length / offers.length * 100), score_note: okd.length ? `Одобрили ${okd.length} из ${offers.length}` : 'Все организации отказали', status: okd.length ? 'offers' : 'rejected', created_at: new Date().toISOString() };
      db.apps.push(a);
      if (okd.length) notify(u, 'status', `Одобрили ${okd.length} из ${offers.length}`, `Заявка ${a.number} на ${a.device}: выберите банк или МКК с удобными условиями.`);
      return ok(appOut(a));
    }
    const staleOffer = 'Заявка отменена или ответы банков истекли — отправьте новую';
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/choose$/))) {
      canBuy(u); expireAwaiting();
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id); if (!a) throw err(404, 'Заявка не найдена');
      if (a.status === 'canceled') throw err(400, staleOffer);
      if (!['offers', 'approved'].includes(a.status)) throw err(400, 'Заявка уже оформлена или закрыта');
      const o = (a.offers || []).find((x) => x.code === body.lender && x.status === 'approved'); if (!o) throw err(400, 'Эта организация не одобрила заявку');
      Object.assign(a, { lender: o.code, status: 'approved', monthly: o.monthly, overpayment: o.overpayment, total: o.total });
      return ok(appOut(a));
    }
    { const r = handoverApi(u, method, path, body || {}) || buyerReturnApi(u, method, path, body || {}); if (r) return ok(r); }
    if (method === 'GET' && path === '/applications') { expireAwaiting(); } 
    if (method === 'GET' && path === '/applications') return ok(db.apps.filter((a) => a.user_id === u.id).reverse().map((a) => appOut(a)));
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/(sign-code|sign)$/))) {
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!a) throw err(404, 'Заявка не найдена');
      canBuy(u); expireAwaiting();
      if (a.status === 'canceled') throw err(400, staleOffer);
      if (a.status !== 'approved') throw err(400, 'Заявка не одобрена или уже подписана');
      checkShop(a); checkLimit(u, a.price - a.down_amount);
      if (m[2] === 'sign-code') { db.otp[u.phone + ':sign' + a.id] = '7319'; return ok({ sent: true, dev_code: '7319' }); }
      if (db.otp[u.phone + ':sign' + a.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      if (stockLeft(prodOf(a), a.storage) === 0) throw err(400, 'Товар закончился, пока вы оформляли заявку. Долга нет — выберите другой вариант');
      a.reserved = stockAdd(prodOf(a), a.storage, -1); a.status = 'awaiting'; a.handover_deadline = new Date(Date.now() + WINDOW).toISOString();
      notify(u, 'contract', `Договор ${a.number} подписан${a.lender ? ' · ' + lenderInfo(a.lender).name : ''}`, `Заберите ${a.device} в магазине в течение 72 часов: продавец покажет QR, отсканируйте его кнопкой в центре меню. До получения товара платить ничего не нужно.`);
      return ok(appOut(a));
    }
    if (method === 'GET' && path === '/installments') return ok(db.insts.filter((i) => i.user_id === u.id).reverse().map(instOut));
    if (method === 'POST' && (m = path.match(/^\/installments\/(\d+)\/(pay|pay-early|autopay|checkout)$/))) {
      const i = db.insts.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!i) throw err(404, 'Рассрочка не найдена');
      if (m[2] === 'autopay') { i.auto_pay = !i.auto_pay; return ok(instOut(i)); }
      if (i.status === 'returned') throw err(400, 'Товар возвращён — платить больше не нужно');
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
      if (i.status === 'returned') { tx.status = 'canceled'; tx.reason = 'Товар возвращён'; }
      else if (pays.some((p) => p.paid)) { tx.status = 'canceled'; tx.reason = 'Платёж уже внесён'; }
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
    if (path.startsWith('/seller/')) return ok(sellerApi(u, method, path, body));
    throw err(404, 'Не найдено');
  }
  return { handle, reset: () => { localStorage.removeItem(KEY); location.reload(); } };
})();

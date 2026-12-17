/* Demo-режим: полная эмуляция API в браузере (localStorage). Включается автоматически,
   если бэкенд недоступен (например, статический хостинг) — для презентаций без сервера. */
const Mock = (() => {
  const KEY = 'bereke_mock_v11', TERMS = [3, 6, 12, 24], OWNER = '+996700000000';
  const BLOCKED = 'Аккаунт заблокирован. Обратитесь в поддержку Bereke: +996 312 000 000';
  // Сгенерировано из backend/app/main.py (SEED_PRODUCTS, CATEGORIES): category, brand, name, price, variants, label, step, popular, colors[, variant prices]
  const SEED = [["phones", "Apple", "iPhone 16 Pro", 124900, ["128 ГБ", "256 ГБ", "512 ГБ", "1 ТБ"], "Память", 10000, 10, [["Desert Titanium", "#C8A68A"], ["Natural Titanium", "#BDB6AA"], ["Black Titanium", "#3B3B3D"]]], ["phones", "Apple", "iPhone 15", 79900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 10000, 9, [["Black", "#2E3035"], ["Blue", "#D5DEE6"], ["Pink", "#F2D9DA"]]], ["phones", "Samsung", "Galaxy S24 Ultra", 108500, ["256 ГБ", "512 ГБ"], "Память", 10000, 8, [["Titanium Gray", "#7E7D79"], ["Titanium Black", "#2F3033"], ["Titanium Violet", "#4F4A5C"]]], ["phones", "Samsung", "Galaxy A55 5G", 38900, ["128 ГБ", "256 ГБ"], "Память", 5000, 7, [["Awesome Navy", "#2B3445"], ["Awesome Lilac", "#CDBFE0"], ["Awesome Iceblue", "#C7DDEA"]]], ["phones", "Xiaomi", "Xiaomi 14T Pro", 54500, ["256 ГБ", "512 ГБ"], "Память", 8000, 6, [["Titan Blue", "#3E5A7A"], ["Titan Black", "#2B2B2D"], ["Titan Gray", "#9A9C9E"]]], ["phones", "Xiaomi", "Redmi Note 13 Pro+", 31900, ["256 ГБ", "512 ГБ"], "Память", 5000, 8, [["Moonlight White", "#EEECE8"], ["Midnight Black", "#232427"], ["Aurora Purple", "#9C86C7"]]], ["laptops", "Apple", "MacBook Air 13 M3", 109900, ["8/256 ГБ", "16/512 ГБ", "24/1 ТБ"], "Конфигурация", 25000, 9, [["Midnight", "#2E3642"], ["Starlight", "#E3DCD0"], ["Space Gray", "#7D7E80"]]], ["laptops", "ASUS", "Vivobook 15 OLED", 52900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 7000, 7, [["Quiet Blue", "#3A4A66"], ["Cool Silver", "#C9CCCF"]]], ["laptops", "Lenovo", "IdeaPad Slim 5", 64900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 8000, 6, [["Cloud Grey", "#8E9196"], ["Abyss Blue", "#2D3B55"]]], ["tablets", "Apple", "iPad Air 11 M2", 69900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 12000, 8, [["Space Gray", "#6E6F72"], ["Blue", "#9DB3C9"], ["Purple", "#C8B9D8"]]], ["tablets", "Samsung", "Galaxy Tab S9 FE", 36900, ["128 ГБ", "256 ГБ"], "Память", 6000, 6, [["Gray", "#6F7378"], ["Mint", "#BFE3D3"], ["Lavender", "#CFC4E6"]]], ["tv", "Samsung", "Crystal UHD DU8000", 42900, ["50\"", "55\"", "65\""], "Диагональ", 12000, 8, [["Black", "#1F2022"]]], ["tv", "LG", "OLED evo C4", 129900, ["48\"", "55\""], "Диагональ", 20000, 7, [["Dark Silver", "#3A3B3E"]]], ["tv", "Xiaomi", "TV A Pro 2025", 24900, ["43\"", "50\"", "55\""], "Диагональ", 6000, 7, [["Black", "#1E1F21"]]], ["audio", "Apple", "AirPods Pro 2", 24900, ["USB-C"], "Версия", 0, 9, [["White", "#F4F4F2"]]], ["audio", "Sony", "WH-1000XM5", 32900, ["Стандарт"], "Комплект", 0, 7, [["Black", "#2A2A2C"], ["Silver", "#D9D6CF"], ["Midnight Blue", "#2C3A55"]]], ["audio", "JBL", "Tune 770NC", 9900, ["Стандарт"], "Комплект", 0, 6, [["Black", "#232325"], ["Blue", "#3E63B6"], ["White", "#EDEDEB"]]], ["watches", "Apple", "Watch Series 10", 39900, ["42 мм", "46 мм"], "Размер", 3000, 8, [["Jet Black", "#26272A"], ["Rose Gold", "#E3C3B5"], ["Silver", "#D6D8DA"]]], ["watches", "Samsung", "Galaxy Watch7", 22900, ["40 мм", "44 мм"], "Размер", 2500, 6, [["Green", "#4E5B4C"], ["Cream", "#E8E2D6"], ["Silver", "#C9CBCD"]]], ["appliances", "Samsung", "Холодильник RB38", 59900, ["385 л"], "Объём", 0, 7, [["Нержавейка", "#B9BDC1"], ["Графит", "#5A5D62"], ["Белый", "#F2F2F0"]]], ["appliances", "LG", "Стиральная машина AI DD", 34900, ["7 кг", "9 кг"], "Загрузка", 6000, 7, [["Белый", "#F3F3F1"], ["Графит", "#4D5055"]]], ["appliances", "Dyson", "Пылесос V15 Detect", 54900, ["Absolute"], "Комплектация", 0, 6, [["Yellow/Nickel", "#D8B13A"]]], ["gaming", "Sony", "PlayStation 5 Slim", 46900, ["Digital", "с дисководом"], "Версия", 6000, 9, [["White", "#F2F2F0"]]], ["gaming", "Nintendo", "Switch OLED", 29900, ["64 ГБ"], "Память", 0, 7, [["Neon Red/Blue", "#E60012"], ["White", "#EDEDEB"]]], ["jewelry", "SOKOLOV", "Кольцо с бриллиантом 0,3 кт", 89900, ["16", "16,5", "17", "17,5", "18"], "Размер", 0, 9, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"]]], ["jewelry", "SOKOLOV", "Серьги с бриллиантами", 64900, ["Пара"], "Комплект", 0, 8, [["Белое золото 585", "#E4E4E1"], ["Жёлтое золото 585", "#D9AE55"]]], ["jewelry", "Bereke Gold", "Цепь «Бисмарк» 585", 54900, ["45 см", "50 см", "55 см"], "Длина", 6000, 8, [["Жёлтое золото 585", "#D9AE55"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Bereke Gold", "Обручальные кольца, пара", 39900, ["Подбор размера в салоне"], "Размеры", 0, 7, [["Жёлтое золото 585", "#D9AE55"], ["Розовое золото 585", "#E2A88F"], ["Белое золото 585", "#E4E4E1"]]], ["jewelry", "Pandora", "Браслет Moments с шармами", 14900, ["17 см", "19 см", "21 см"], "Длина", 0, 6, [["Серебро 925", "#CFD3D6"], ["Розовое золото", "#E2A88F"]]], ["gold", "НБКР", "Мерный слиток золота 999,9", 11900, ["1 г", "2 г", "5 г", "10 г"], "Вес", 0, 9, [["Золото 999,9", "#D8B04C"]], [11900, 23400, 57500, 113900]], ["gold", "НБКР", "Мерный слиток серебра 999", 8900, ["50 г", "100 г", "250 г"], "Вес", 0, 6, [["Серебро 999", "#CDD1D5"]], [8900, 16900, 40900]]];
  const CATS = [["phones", "Смартфоны"], ["laptops", "Ноутбуки"], ["tablets", "Планшеты"], ["tv", "Телевизоры"], ["audio", "Наушники и аудио"], ["watches", "Умные часы"], ["appliances", "Бытовая техника"], ["gaming", "Игровые консоли"], ["jewelry", "Ювелирные украшения"], ["gold", "Золото и слитки"]];
  const RU = { new: 'Новая', offers: 'Ждёт выбора банка', awaiting: 'Ждёт получения товара', canceled: 'Отменена', review: 'На проверке', approved: 'Одобрено', rejected: 'Отказ', signed: 'Подписано' };
  let db = JSON.parse(localStorage.getItem(KEY) || 'null') || {
    users: [
      { id: 2, phone: '+996777123456', name: 'Токтогулов Азамат Маратович', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', pin: '22505199500482', passport: 'ID0123456', city: 'Бишкек', address: 'мкр. Джал-29, д. 14, кв. 7',
        contacts: [{ relation: 'Мама', name: 'Токтогулова Гульнара', phone: '+996555123789' }, { relation: 'Супруга', name: 'Токтогулова Айпери', phone: '+996700456321' }], kyc_id: false, kyc_id_back: false, kyc_selfie: false, pw: 'demo:Bereke2026', failed: 0, lockedUntil: 0 },
      { id: 3, phone: OWNER, name: 'Владелец Bereke', role: 'owner', credit_limit: 0, card: '', pin: '', kyc_id: false, kyc_id_back: false, kyc_selfie: false, pw: 'demo:Owner2026', failed: 0, lockedUntil: 0 }],
    sessions: {}, products: SEED.map((s, i) => ({ id: i + 1, category: s[0], brand: s[1], name: s[2], price: s[3], storages: s[4], option_label: s[5], option_step: s[6], option_prices: s[9] || [], popular: s[7], color_name: s[8][0][0], color_hex: s[8][0][1], colors: s[8].map(([name, hex]) => ({ name, hex })), active: true })),
    apps: [], insts: [], otp: {}, notifs: [], cards: [], txs: [], sellers: [], payouts: [], created: new Date().toISOString(),
  };
  let lastSaved = null;
  const save = () => { lastSaved = JSON.stringify(db); localStorage.setItem(KEY, lastSaved); };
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
  const otpNew = (ph, purpose) => { const c = String(Math.floor(1000 + Math.random() * 9000)); db.otp[ph + ':' + purpose] = c; return c; };
  const session = (u) => { const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id; return { token: t, user: meOut(u) }; };
  const newUser = (ph) => { const u = { id: nextId(db.users), created_at: new Date().toISOString(), phone: ph, name: '', pin: '', role: 'client', credit_limit: 150000, card: 'Элкарт •••• 4821', kyc_id: false, kyc_id_back: false, kyc_selfie: false, failed: 0, lockedUntil: 0 }; db.users.push(u); return u; };
  const kycDone = (u) => !!(u.kyc_id && u.kyc_id_back && u.kyc_selfie);
  const colorsOf = (p) => p.colors && p.colors.length ? p.colors : [{ name: p.color_name, hex: p.color_hex }];
  const meOut = (u) => { const b = u.pin && birthOf(u.pin); return { id: u.id, phone: phoneFmt(u.phone), name: u.name, role: u.role, credit_limit: u.credit_limit, card: u.card, pin: u.pin || '', has_password: !!u.pw, kyc_id: !!u.kyc_id, kyc_id_back: !!u.kyc_id_back, kyc_selfie: !!u.kyc_selfie,
    passport: u.passport || '', city: u.city || '', address: u.address || '', contacts: u.contacts || [], birth_date: b ? iso(b) : null, kyc_verified: !!u.kyc_verified, tunduk: u.tunduk || null, selfie_doc_fresh: !!(u.selfieDocAt && Date.now() - u.selfieDocAt < 3600e3) }; };
  const appOut = (a, admin) => {
    const u = db.users.find((x) => x.id === a.user_id);
    const o = { id: a.id, number: a.number, device: a.device, storage: a.storage, color: a.color, product_id: a.product_id, price: a.price, financed: a.total - a.down_amount, months: a.months, down_pct: a.down_pct, down_amount: a.down_amount, monthly: a.monthly, overpayment: a.overpayment, total: a.total, status: a.status, status_ru: RU[a.status], score_note: a.score_note, created_at: a.created_at, contact_info: a.contact_info || null, offers: a.offers || [], lender: lenderInfo(a.lender), seller: sellerCard(a.seller_id), handover_deadline: a.handover_deadline || null, handed_at: a.handed_at || null };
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
    const at = new Date().toISOString(); pays.forEach((p) => { p.paid = true; p.paid_at = at; }); tx.status = 'success';
    if (i.payments.every((p) => p.paid)) i.status = 'closed';
    if (tx.kind === 'autopay') return;
    const a = db.apps.find((x) => x.id === i.application_id), card = cardLabel(db.cards.find((x) => x.id === tx.card_id));
    if (i.status === 'closed') notify(u, 'closed', pays.length > 1 ? 'Рассрочка погашена досрочно' : 'Рассрочка полностью погашена', `Оплачено ${money(tx.amount)} с карты ${card}. Договор ${a.number} закрыт без комиссий и штрафов.`, i.id);
    else { const nn = i.payments.find((p) => !p.paid), n = pays.length, what = n > 1 ? `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'платёж' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'платежа' : 'платежей'}` : 'Платёж';
      notify(u, 'paid', 'Платёж принят', `${what} на ${money(tx.amount)} с карты ${card} · договор ${a.number}. Следующий — ${money(nn.amount)} ${dayLong(nn.due_date)}. Осталось ${money(leftOf(i))}.`, i.id); }
  }
  /* ---------- продавцы, демо-история и панель владельца (зеркало backend/app/history.py и owner.py) ---------- */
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
  function loadHistory(data) {
    const today = dOf(todayIso()), DECL = 'Недостаточно средств на карте';
    const sellers = data.sellers.map(([name, legal_name, inn, address, phone, contact, bank, account, commission_pct, status, off, prods], i) => {
      const s = { id: i + 1, name, legal_name, inn, address, phone, contact, bank, account, commission_pct, status, created_at: atIso(addDays(today, off), 11) };
      prods.forEach((pi) => (db.products[pi].seller_id = s.id));
      db.users.push({ id: nextId(db.users), phone, name: contact, role: 'seller', seller_id: s.id, credit_limit: 0, card: '', pin: '', created_at: s.created_at }); return s;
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
      (owed[s.id] = owed[s.id] || []).push([day, c.price - c.down_amount - commission(c.price, s.commission_pct)]);
      const fin = Math.round(c.total - c.down_amount), b = Math.round(fin / months), dues = [];
      const inst = { id: db.insts.length + 1, application_id: a.id, user_id: u.id, status: 'active', auto_pay: !!auto, created_at: new Date(Date.parse(a.created_at) + 20 * 60000).toISOString(), payments: [] };
      for (let n = 1; n <= months; n++) { const due = addMonths(day, n); dues.push(due); inst.payments.push({ number: n, due_date: iso(due), amount: n < months ? b : fin - b * (months - 1), paid: false, paid_at: null }); }
      db.insts.push(inst); a.handed_at = inst.created_at;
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
        const from = addDays(mon, -7), amount = rows.filter(([d]) => d >= from && d < mon).reduce((x, r) => x + r[1], 0);
        if (amount) pays.push([mon, +sid, amount]);
      }
    });
    pays.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    db.payouts = pays.map(([d, sid, amount], i) => ({ id: i + 1, seller_id: sid, amount, reference: `ПП-${String(i + 1).padStart(6, '0')}`, demo: true, created_at: atIso(d, 11, 30) }));
    users.forEach((u) => delete u.cardId);
  }
  function ensureSellerUser(s) {
    if (!s.phone) return;
    s.phone = normPhone(s.phone);
    const acc = db.users.find((x) => x.seller_id === s.id && x.role === 'seller'), other = db.users.find((x) => x.phone === s.phone);
    if (other && other !== acc) throw err(409, 'Этот телефон уже используется другим аккаунтом Bereke');
    if (acc) { acc.phone = s.phone; acc.name = s.contact || s.name; }
    else db.users.push({ id: nextId(db.users), phone: s.phone, name: s.contact || s.name, role: 'seller', seller_id: s.id, credit_limit: 0, card: '', pin: '', created_at: new Date().toISOString() });
  }
  function sellerApi(u, method, path, body) {
    if (u.role !== 'seller' || !u.seller_id) throw err(403, 'Только для продавцов — партнёров Bereke');
    const s = db.sellers.find((x) => x.id === u.seller_id); let m;
    const own = (id) => { const p = db.products.find((x) => x.id === id && x.seller_id === s.id && !x.deleted); if (!p) throw err(404, 'Товар не найден'); return p; };
    const out = (p) => ({ ...p, colors: colorsOf(p), sold: db.apps.filter((a) => a.product_id === p.id && a.status === 'signed').length });
    { const r = sellerOrdersApi(u, s, method, path, body || {}); if (r) return r; }
    if (method === 'GET' && path === '/seller/me') return { name: s.name, legal_name: s.legal_name, address: s.address, status: s.status, contact: u.name, phone: u.phone };
    if (path === '/seller/products') {
      if (method === 'GET') return db.products.filter((p) => p.seller_id === s.id && !p.deleted).sort((a, b) => b.id - a.id).map(out);
      if (!body.brand || !body.name || !(body.price > 0) || !body.storages?.length || !body.color_name) throw err(422, 'Проверьте заполнение полей');
      if (!CATS.some(([id]) => id === body.category)) throw err(422, 'Неизвестная категория');
      const p = { option_label: 'Память', option_step: 10000, option_prices: [], color_hex: '#27272A', colors: [], popular: 5, active: true, ...body, id: nextId(db.products), seller_id: s.id, deleted: false };
      db.products.push(p); return out(p);
    }
    if ((m = path.match(/^\/seller\/products\/(\d+)$/))) {
      const p = own(+m[1]);
      if (method === 'DELETE') { p.deleted = true; p.active = false; return { ok: true }; }
      if (body.active != null) p.active = !!body.active;
      if (body.price != null) { if (!(body.price > 0 && body.price <= 1e7)) throw err(422, 'Проверьте цену'); p.price = body.price; }
      return out(p);
    }
    if (method === 'GET' && path === '/seller/sales') return db.apps.filter((a) => a.seller_id === s.id && a.status === 'signed').sort((a, b) => b.id - a.id).map((a) => {
      const cu = db.users.find((x) => x.id === a.user_id), parts = (cu.name || '').split(/\s+/).filter(Boolean), i = db.insts.find((x) => x.application_id === a.id);
      return { number: a.number, signed_at: (i && i.created_at) || a.created_at, product_id: a.product_id, device: a.device, color: a.color, category: db.products.find((p) => p.id === a.product_id).category,
        price: a.price, months: a.months, buyer: parts.length >= 2 ? `${parts[1]} ${parts[0][0]}.` : parts[0] || 'Покупатель' };
    });
    throw err(404, 'Не найдено');
  }
  const sellerOut = (s) => ({ id: s.id, name: s.name, legal_name: s.legal_name, inn: s.inn, address: s.address, phone: s.phone, contact: s.contact, bank: s.bank, account: s.account, commission_pct: s.commission_pct, status: s.status, created_at: s.created_at });
  function ownerApi(u, method, path, body) {
    if (u.role !== 'owner') throw err(403, 'Только для владельца Bereke');
    let m;
    if (method === 'GET' && path === '/owner/dataset') {
      const prod = (id) => db.products.find((p) => p.id === id), instOf = (aid) => db.insts.find((i) => i.application_id === aid), appOfInst = {};
      db.insts.forEach((i) => (appOfInst[i.id] = i.application_id));
      return {
        generated_at: new Date().toISOString(), categories: CATS.map(([id, name]) => ({ id, name })), sellers: db.sellers.map(sellerOut),
        users: db.users.filter((x) => x.role === 'client').map((x) => ({ id: x.id, name: x.name, phone: phoneFmt(x.phone), pin: x.pin || '', created_at: x.created_at || db.created, kyc: kycDone(x), blocked: !!x.blocked, credit_limit: x.credit_limit, card: x.card, demo: !!x.demo })),
        staff: db.users.filter((x) => x.role !== 'client').map((x) => ({ id: x.id, name: x.name, phone: phoneFmt(x.phone), role: x.role, seller_id: x.seller_id || null, created_at: x.created_at || db.created })),
        products: db.products.map((p) => ({ id: p.id, seller_id: p.seller_id || null, category: p.category, brand: p.brand, name: p.name, active: p.active, deleted: !!p.deleted })),
        apps: db.apps.map((a) => { const i = instOf(a.id); return { id: a.id, number: a.number, user_id: a.user_id, product_id: a.product_id, seller_id: a.seller_id || null, category: prod(a.product_id).category, device: a.device, price: a.price, down: a.down_amount, total: a.total, months: a.months, overpayment: a.overpayment, commission_pct: a.commission_pct || 0, status: a.status, created_at: a.created_at, demo: !!a.demo, handed_at: a.handed_at || null, act: (() => { const h = (db.handovers || []).find((x) => x.application_id === a.id && x.status === 'confirmed'); return h ? { imei: h.imei, geo: !!(h.evidence && h.evidence.geo), photo: !!h.photo } : null; })(),
          inst: i ? { id: i.id, created_at: i.created_at || a.created_at, auto_pay: i.auto_pay, status: i.status } : null }; }),
        payments: db.insts.flatMap((i) => i.payments.map((p) => [i.application_id, p.number, p.due_date, p.amount, p.paid ? p.paid_at || i.created_at || db.created : null])),
        txs: db.txs.filter((t) => ['success', 'declined'].includes(t.status)).map((t) => [t.id, txNumber(t), appOfInst[t.installment_id], t.user_id, t.kind, t.status, t.amount, t.reason || '', t.created_at, cardLabel(db.cards.find((c) => c.id === t.card_id)).replace('карта не привязана', '')]),
        payouts: db.payouts,
      };
    }
    if (method === 'PUT' && (m = path.match(/^\/owner\/users\/(\d+)$/))) {
      const c = db.users.find((x) => x.id === +m[1] && x.role === 'client'); if (!c) throw err(404, 'Пользователь не найден');
      if (body.credit_limit != null) { if (!(body.credit_limit > 0 && body.credit_limit <= 1e7)) throw err(422, 'Лимит от 1 до 10 000 000 сом'); c.credit_limit = body.credit_limit; }
      if (body.blocked != null) { c.blocked = !!body.blocked; if (c.blocked) Object.keys(db.sessions).forEach((t) => { if (db.sessions[t] === c.id) delete db.sessions[t]; }); }
      return { id: c.id, credit_limit: c.credit_limit, blocked: !!c.blocked };
    }
    const checkSeller = (b) => {
      if (b.name != null && String(b.name).trim().length < 2) throw err(422, 'Укажите название магазина');
      if (b.inn && !/^\d{14}$/.test(b.inn)) throw err(422, 'ИНН — 14 цифр');
      if (b.account && !/^\d{16}$/.test(b.account)) throw err(422, 'Расчётный счёт — 16 цифр');
      if (b.commission_pct != null && !(b.commission_pct >= 0 && b.commission_pct <= 30)) throw err(422, 'Комиссия от 0 до 30%');
      if (b.status != null && !['pending', 'active', 'blocked'].includes(b.status)) throw err(422, 'Неизвестный статус');
      const o = {}; ['name', 'legal_name', 'inn', 'address', 'phone', 'contact', 'bank', 'account', 'commission_pct', 'status'].forEach((k) => { if (b[k] != null) o[k] = b[k]; }); return o;
    };
    if (method === 'POST' && path === '/owner/sellers') {
      if (!body.name) throw err(422, 'Укажите название магазина');
      const s = { id: nextId(db.sellers), legal_name: '', inn: '', address: '', phone: '', contact: '', bank: '', account: '', commission_pct: 5, status: 'pending', created_at: new Date().toISOString(), ...checkSeller(body) };
      ensureSellerUser(s); db.sellers.push(s); return sellerOut(s);
    }
    if ((m = path.match(/^\/owner\/sellers\/(\d+)(\/payout)?$/))) {
      const s = db.sellers.find((x) => x.id === +m[1]); if (!s) throw err(404, 'Продавец не найден');
      if (!m[2]) { const upd = checkSeller(body), old = { ...s }; Object.assign(s, upd); try { ensureSellerUser(s); } catch (e) { Object.assign(s, old); throw e; } return sellerOut(s); }
      if (s.status === 'blocked') throw err(400, 'Продавец заблокирован — выплаты приостановлены');
      const owe = db.apps.filter((a) => a.seller_id === s.id && a.status === 'signed').reduce((x, a) => x + a.price - a.down_amount - commission(a.price, a.commission_pct || 0), 0);
      const amount = owe - db.payouts.filter((p) => p.seller_id === s.id).reduce((x, p) => x + p.amount, 0);
      if (amount <= 0) throw err(400, 'Нет суммы к выплате');
      const p = { id: nextId(db.payouts), seller_id: s.id, amount, reference: `ПП-${String(db.payouts.length + 1).padStart(6, '0')}`, demo: false, created_at: new Date().toISOString() };
      db.payouts.push(p); return p;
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
  const pyRound = (x) => { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : f % 2 === 0 ? f : f + 1; };
  function lenderOffers(pin, tk, price, down, months) {
    const amount = price - down, out = LENDERS.map(([code, name, type, color, markup, maxSum, maxRatio, needHist, takeBad, minEmp, rnd]) => {
      const pct = markup[months], total = pyRound(amount * (1 + pct / 100)), monthly = pyRound(total / months);
      const reason = amount > maxSum ? `Сумма больше лимита организации (${String(maxSum).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} сом)` : tk.credit === 'bad' && !takeBad ? 'Просрочки в кредитной истории'
        : tk.credit === 'none' && needHist ? 'Нужна кредитная история' : monthly / Math.max(1, tk.income) > maxRatio ? 'Высокая нагрузка относительно дохода'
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
  const sellerCard = (id) => { const s = db.sellers.find((x) => x.id === id); return s ? { id: s.id, name: s.name, legal_name: s.legal_name, address: s.address, inn: s.inn } : null; };
  /* ---------- выдача товара по QR (зеркало backend/app/handover.py) ---------- */
  const QR_TTL = 180e3, WINDOW = 72 * 3600e3, QR_PREFIX = 'BRK1:';
  function expireAwaiting() {
    const now = Date.now();
    db.apps.filter((a) => a.status === 'awaiting' && Date.parse(a.handover_deadline) < now).forEach((a) => {
      a.status = 'canceled'; const cu = db.users.find((x) => x.id === a.user_id);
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
      a.status = 'canceled'; return appOut(a);
    }
    if (method === 'POST' && path === '/handover/scan') {
      expireAwaiting(); let h = null;
      if (body.payload) { const p = String(body.payload).trim(); if (!p.startsWith(QR_PREFIX)) throw err(400, 'Это не QR выдачи товара Bereke'); h = db.handovers.find((x) => x.token === p.slice(QR_PREFIX.length)); }
      else if (/^\d{6}$/.test(String(body.code || '').trim())) { const mine = db.apps.filter((a) => a.user_id === u.id && a.status === 'awaiting').map((a) => a.id); h = [...db.handovers].reverse().find((x) => x.code === String(body.code).trim() && mine.includes(x.application_id) && ['pending', 'scanned'].includes(x.status)); }
      if (!h) throw err(404, 'Код не найден. Попросите продавца показать QR заново');
      const a = db.apps.find((x) => x.id === h.application_id);
      if (a.user_id !== u.id) throw err(403, 'Этот QR оформлен на другого покупателя');
      if (a.status !== 'awaiting') throw err(400, 'Товар по этому договору уже выдан или договор отменён');
      if (h.status === 'confirmed') throw err(400, 'Товар уже выдан');
      if (Date.parse(h.expires_at) < Date.now() || h.status === 'expired') { h.status = 'expired'; throw err(400, 'QR-код устарел — попросите продавца показать новый'); }
      h.status = 'scanned'; h.scanned_at = new Date().toISOString(); h.act_text = actText(a, h);
      const code = String(Math.floor(1000 + Math.random() * 9000)); db.otp[u.phone + ':act' + h.id] = code;
      return { handover_id: h.id, application: appOut(a), imei: h.imei, is_imei: db.products.find((x) => x.id === a.product_id).category === 'phones', photo: !!h.photo, act_text: h.act_text, expires_at: h.expires_at, phone: phoneFmt(u.phone), dev_code: code };
    }
    if (method === 'POST' && (m = path.match(/^\/handover\/(\d+)\/confirm$/))) {
      const h = db.handovers.find((x) => x.id === +m[1]); if (!h) throw err(404, 'Выдача не найдена');
      const a = db.apps.find((x) => x.id === h.application_id);
      if (a.user_id !== u.id) throw err(403, 'Этот акт оформлен на другого покупателя');
      if (h.status !== 'scanned' || a.status !== 'awaiting') throw err(400, 'Сначала отсканируйте QR продавца');
      if (!body.agree) throw err(422, 'Подтвердите, что товар получен и проверен');
      if (db.otp[u.phone + ':act' + h.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      delete db.otp[u.phone + ':act' + h.id];
      const now = new Date().toISOString();
      h.evidence = { confirmed_at: now, scanned_at: h.scanned_at, geo: body.geo || null, device: navigator.userAgent.slice(0, 200), ip: 'демо-режим', phone: phoneFmt(u.phone), imei: h.imei, photo: !!h.photo };
      h.status = 'confirmed'; h.confirmed_at = now; h.hashInput = h.act_text + JSON.stringify(h.evidence, Object.keys(h.evidence).sort());
      const fin = Math.round(a.total - a.down_amount), base = Math.round(fin / a.months), start = new Date(), payments = [];
      for (let n = 1; n <= a.months; n++) payments.push({ number: n, due_date: iso(addMonths(start, n)), amount: n < a.months ? base : fin - base * (a.months - 1), paid: false });
      const i = { id: nextId(db.insts), application_id: a.id, user_id: u.id, status: 'active', auto_pay: true, payments, created_at: now };
      a.status = 'signed'; a.handed_at = now; db.insts.push(i);
      notify(u, 'contract', 'Товар получен — рассрочка активна', `${a.device}: акт по договору ${a.number} подписан. Первый платёж ${money(payments[0].amount)} — ${dayLong(payments[0].due_date)}, спишем с карты ${u.card}.`, i.id);
      return instOut(i);
    }
    return null;
  }
  function sellerOrdersApi(u, s, method, path, body) {
    let m; if (!db.handovers) db.handovers = [];
    if (method === 'GET' && path === '/seller/orders') {
      expireAwaiting();
      const row = (a) => { const h = db.handovers.find((x) => x.application_id === a.id && x.status === 'confirmed'), cu = db.users.find((x) => x.id === a.user_id);
        return { id: a.id, number: a.number, device: a.device, color: a.color, category: db.products.find((p) => p.id === a.product_id).category, buyer: buyerShort(cu), price: a.price, down: a.down_amount,
          lender: (lenderInfo(a.lender) || {}).name || '', deadline: a.handover_deadline || null, handed_at: a.handed_at || null, imei: h ? h.imei : '' }; };
      return { awaiting: db.apps.filter((a) => a.seller_id === s.id && a.status === 'awaiting').map(row),
        handed: db.apps.filter((a) => a.seller_id === s.id && a.handed_at).sort((a, b) => b.handed_at.localeCompare(a.handed_at)).slice(0, 10).map(row) };
    }
    if (method === 'POST' && (m = path.match(/^\/seller\/orders\/(\d+)\/handover$/))) {
      expireAwaiting();
      const a = db.apps.find((x) => x.id === +m[1] && x.seller_id === s.id); if (!a) throw err(404, 'Заказ не найден');
      if (a.status !== 'awaiting') throw err(400, 'Заказ уже выдан или отменён');
      const imei = checkSerial(db.products.find((p) => p.id === a.product_id).category, body.imei);
      db.handovers.filter((x) => x.application_id === a.id && ['pending', 'scanned'].includes(x.status)).forEach((x) => (x.status = 'expired'));
      const busy = new Set(db.handovers.filter((x) => ['pending', 'scanned'].includes(x.status)).map((x) => x.code)); let code;
      do code = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); while (busy.has(code));
      const tok = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
      const h = { id: nextId(db.handovers), application_id: a.id, seller_id: s.id, imei, token: tok, code, expires_at: new Date(Date.now() + QR_TTL).toISOString(), status: 'pending', photo: false, created_at: new Date().toISOString() };
      db.handovers.push(h); return { id: h.id, payload: QR_PREFIX + tok, code, expires_at: h.expires_at, ttl: QR_TTL / 1000, status: h.status };
    }
    if ((m = path.match(/^\/seller\/handovers\/(\d+)(\/photo)?$/))) {
      const h = db.handovers.find((x) => x.id === +m[1] && x.seller_id === s.id); if (!h) throw err(404, 'Выдача не найдена');
      if (['pending', 'scanned'].includes(h.status) && Date.parse(h.expires_at) < Date.now()) h.status = 'expired';
      if (m[2]) { h.photo = true; return { id: h.id, photo: true }; }
      return { id: h.id, status: h.status, imei: h.imei, photo: !!h.photo };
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
      if (u.blocked) throw err(403, BLOCKED);
      if (u.role === 'owner') { const c = String(Math.floor(1000 + Math.random() * 9000)); db.otp[ph + ':2fa'] = c; return ok({ need_2fa: true, phone: phoneFmt(ph), dev_code: c }); }
      return ok(session(u));
    }
    if (method === 'POST' && path === '/auth/2fa') {
      const ph = normPhone(body.phone), u = db.users.find((x) => x.phone === ph);
      if (!db.otp[ph + ':2fa'] || db.otp[ph + ':2fa'] !== String(body.code).trim()) throw err(400, 'Неверный код');
      delete db.otp[ph + ':2fa']; if (!u || u.blocked) throw err(403, BLOCKED);
      return ok(session(u));
    }
    if (method === 'POST' && (m = path.match(/^\/auth\/(register|reset)\/start$/))) {
      const ph = normPhone(body.phone), u = db.users.find((x) => x.phone === ph);
      if (m[1] === 'register' && u && u.pw) throw err(409, 'Этот номер уже зарегистрирован — войдите или восстановите пароль');
      if (m[1] === 'reset' && !u) throw err(404, 'Аккаунт с этим номером не найден — зарегистрируйтесь');
      if (m[1] === 'reset' && u.role === 'owner') throw err(403, 'Пароль владельца восстанавливается только через службу безопасности');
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
      if (data) Object.assign(u, data, { contacts });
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
      if (u && u.blocked) throw err(403, BLOCKED);
      if (u && u.role === 'owner') throw err(403, 'Владелец входит по паролю и SMS-коду');
      if (!u) throw err(404, 'Аккаунт с этим номером не найден — зарегистрируйтесь');
      const t = Math.random().toString(16).slice(2) + Date.now().toString(16); db.sessions[t] = u.id;
      return ok({ token: t, user: meOut(u) });
    }
    if (method === 'GET' && path === '/categories') return ok(CATS.map(([id, name]) => ({ id, name, count: db.products.filter((p) => onSale(p) && p.category === id).length })));
    if (method === 'GET' && path === '/products') { const cat = new URLSearchParams(qs || '').get('category'); return ok(db.products.filter((p) => onSale(p) && (!cat || p.category === cat)).sort((a, b) => b.popular - a.popular).map((p) => ({ ...p, colors: colorsOf(p), seller: sellerCard(p.seller_id) }))); }
    if (method === 'POST' && path === '/calc') {
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || p.deleted || !p.active || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      return calc(variantPrice(p, body.storage), body.months, body.down_pct);
    }
    const u = db.users.find((x) => x.id === db.sessions[token]);
    if (!u) throw err(401, 'Требуется авторизация');
    if (u.blocked) throw err(403, BLOCKED);
    const admin = () => { if (u.role !== 'owner') throw err(403, 'Только для владельца Bereke'); };
    if (path === '/me') {
      if (method === 'PATCH') {
        if (body.name != null) { if (body.name.trim().length < 2) throw err(422, 'Укажите ФИО'); u.name = body.name.trim(); }
        if (body.pin != null) { if (!/^[12]\d{13}$/.test(body.pin)) throw err(422, 'ПИН должен содержать 14 цифр'); if (u.kyc_verified && body.pin !== u.pin) throw err(400, 'ПИН подтверждён идентификацией — для изменения обратитесь в поддержку'); u.pin = body.pin; }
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
      u.tunduk = { ...tundukCheck(u.pin, u.city), checked_at: new Date().toISOString() }; u.kyc_verified = true; return ok(meOut(u));
    }
    if (method === 'POST' && path === '/applications') {
      if (!u.kyc_verified || !u.tunduk) throw err(400, 'Сначала пройдите идентификацию в профиле');
      if (!(u.selfieDocAt && Date.now() - u.selfieDocAt < 3600e3)) throw err(400, 'Сделайте селфи с документом для подтверждения заявки');
      const contact = cleanContact(body.contact, u.phone);
      const p = db.products.find((x) => x.id === body.product_id);
      if (!p || !onSale(p) || !p.storages.includes(body.storage)) throw err(404, 'Товар не найден');
      const c = calc(variantPrice(p, body.storage), body.months, body.down_pct), seller = db.sellers.find((x) => x.id === p.seller_id);
      const cn = colorsOf(p).map((c) => c.name), color = cn.includes(body.color) ? body.color : cn[0], tk = u.tunduk;
      const offers = lenderOffers(u.pin, tk, c.price, c.down_amount, c.months), okd = offers.filter((o) => o.status === 'approved'), best = okd.find((o) => o.best);
      const a = { id: nextId(db.apps), seller_id: seller ? seller.id : null, commission_pct: seller ? seller.commission_pct : 0, demo: false, number: `BR-${4901 + db.apps.length}-${String(new Date().getFullYear() % 100).padStart(2, '0')}`, user_id: u.id, product_id: p.id, price: c.price, color, device: `${p.name} ${body.storage}`, storage: body.storage,
        months: c.months, down_pct: c.down_pct, down_amount: c.down_amount, monthly: best ? best.monthly : c.monthly, overpayment: best ? best.overpayment : 0, total: best ? best.total : c.total,
        employer: tk.employer, income: tk.income, contact: `${contact.name} (${contact.relation.toLowerCase()}), ${phoneFmt(contact.phone)}`, contact_info: contact, offers, lender: null,
        score: Math.round(okd.length / offers.length * 100), score_note: okd.length ? `Одобрили ${okd.length} из ${offers.length}` : 'Все организации отказали', status: okd.length ? 'offers' : 'rejected', created_at: new Date().toISOString() };
      db.apps.push(a);
      if (okd.length) notify(u, 'status', `Одобрили ${okd.length} из ${offers.length}`, `Заявка ${a.number} на ${a.device}: выберите банк или МКК с удобными условиями.`);
      return ok(appOut(a));
    }
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/choose$/))) {
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id); if (!a) throw err(404, 'Заявка не найдена');
      if (!['offers', 'approved'].includes(a.status)) throw err(400, 'Заявка уже оформлена или закрыта');
      const o = (a.offers || []).find((x) => x.code === body.lender && x.status === 'approved'); if (!o) throw err(400, 'Эта организация не одобрила заявку');
      Object.assign(a, { lender: o.code, status: 'approved', monthly: o.monthly, overpayment: o.overpayment, total: o.total });
      return ok(appOut(a));
    }
    { const r = handoverApi(u, method, path, body || {}); if (r) return ok(r); }
    if (method === 'GET' && path === '/applications') { expireAwaiting(); } 
    if (method === 'GET' && path === '/applications') return ok(db.apps.filter((a) => a.user_id === u.id).reverse().map((a) => appOut(a)));
    if (method === 'POST' && (m = path.match(/^\/applications\/(\d+)\/(sign-code|sign)$/))) {
      const a = db.apps.find((x) => x.id === +m[1] && x.user_id === u.id);
      if (!a) throw err(404, 'Заявка не найдена');
      if (a.status !== 'approved') throw err(400, 'Заявка не одобрена или уже подписана');
      if (m[2] === 'sign-code') { db.otp[u.phone + ':sign' + a.id] = '7319'; return ok({ sent: true, dev_code: '7319' }); }
      if (db.otp[u.phone + ':sign' + a.id] !== String(body.code).trim()) throw err(400, 'Неверный код');
      a.status = 'awaiting'; a.handover_deadline = new Date(Date.now() + WINDOW).toISOString();
      notify(u, 'contract', `Договор ${a.number} подписан${a.lender ? ' · ' + lenderInfo(a.lender).name : ''}`, `Заберите ${a.device} в магазине в течение 72 часов: продавец покажет QR, отсканируйте его кнопкой в центре меню. До получения товара платить ничего не нужно.`);
      return ok(appOut(a));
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
      if (method === 'GET') return ok(db.products.map((p) => ({ ...p, colors: colorsOf(p), seller: (db.sellers.find((x) => x.id === p.seller_id) || {}).name || '' })));
      if (!body.brand || !body.name || !(body.price > 0) || !body.storages?.length) throw err(422, 'Проверьте заполнение полей');
      if (body.category && !CATS.some(([id]) => id === body.category)) throw err(422, 'Неизвестная категория');
      if (body.seller_id && !db.sellers.some((x) => x.id === body.seller_id)) throw err(422, 'Неизвестный продавец');
      const p = { id: nextId(db.products), seller_id: null, popular: 5, active: true, category: 'phones', option_label: 'Память', option_step: 10000, ...body }; db.products.push(p); return ok(p);
    }
    if (method === 'PUT' && (m = path.match(/^\/admin\/products\/(\d+)$/))) { const p = db.products.find((x) => x.id === +m[1]); Object.assign(p, body, { id: p.id }); return ok(p); }
    if (method === 'GET' && path === '/admin/sellers') return ok([...db.sellers].sort((a, b) => a.name.localeCompare(b.name)).map((x) => ({ id: x.id, name: x.name, status: x.status })));
    if (method === 'GET' && (m = path.match(/^\/owner\/acts\/(\d+)$/))) {
      if (u.role !== 'owner') throw err(403, 'Только для владельца Bereke');
      const h = (db.handovers || []).find((x) => x.application_id === +m[1] && x.status === 'confirmed'); if (!h) throw err(404, 'Акт выдачи не найден');
      const a = db.apps.find((x) => x.id === h.application_id), s2 = db.sellers.find((x) => x.id === a.seller_id) || {};
      return ok({ number: a.number, act_text: h.act_text, act_hash: await sha(h.hashInput), evidence: h.evidence, imei: h.imei, photo: !!h.photo, seller: s2.name || '', buyer: db.users.find((x) => x.id === a.user_id).name, created_at: h.created_at });
    }
    if (path.startsWith('/owner/')) return ok(ownerApi(u, method, path, body));
    if (path.startsWith('/seller/')) return ok(sellerApi(u, method, path, body));
    if (path === '/admin/clients') return ok(db.users.filter((x) => x.role === 'client').reverse().map((x) => ({ id: x.id, name: x.name, phone: phoneFmt(x.phone), credit_limit: x.credit_limit })));
    if (method === 'PUT' && (m = path.match(/^\/admin\/clients\/(\d+)\/limit$/))) { const c = db.users.find((x) => x.id === +m[1]); c.credit_limit = body.credit_limit; return ok({ id: c.id, credit_limit: c.credit_limit }); }
    throw err(404, 'Не найдено');
  }
  return { handle, reset: () => { localStorage.removeItem(KEY); location.reload(); } };
})();

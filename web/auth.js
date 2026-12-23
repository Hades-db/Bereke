/* Bereke — запуск и вход: заставка, онбординг, вход по паролю/SMS, регистрация, восстановление пароля,
   код быстрого входа (PIN) с Face ID и экран блокировки, настройки безопасности. */
const SPLASH_MS = 2600;
/* «Токтогулов Азамат Маратович» → «Азамат» (Фамилия Имя Отчество, как в паспорте КР) */
const firstName = (n) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return w.length >= 2 ? w[1] : w[0] || ''; };
const PIN_TRIES = 5;

/* ---------- код быстрого входа: хранится только хеш, локально на устройстве ---------- */
const Quick = {
  get() { try { return JSON.parse(localStorage.getItem('bereke_quick')); } catch { return null; } },
  save(q) { q ? localStorage.setItem('bereke_quick', JSON.stringify(q)) : localStorage.removeItem('bereke_quick'); },
  async hash(phone, pin) {
    const t = `bereke-pin:${phone}:${pin}`;
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) | 0; return 'h' + h; // запасной вариант без WebCrypto
  },
  async set(pin) { const old = this.get(); this.save({ phone: S.me.phone, hash: await this.hash(S.me.phone, pin), faceid: !!(old && old.faceid) }); },
  async check(pin) { const q = this.get(); return !!q && q.hash === (await this.hash(q.phone, pin)); },
  setFace(v) { const q = this.get(); if (q) { q.faceid = v; this.save(q); } },
};

/* ---------- заставка ---------- */
function hideSplash() {
  const sp = $('splash'); if (!sp || sp.style.display === 'none') return;
  sp.classList.add('leave');
  setTimeout(() => { sp.style.display = 'none'; $('device').classList.remove('is-splash'); }, 480);
}
function replaySplash() {
  const sp = $('splash'), n = sp.cloneNode(true);
  n.classList.remove('leave'); n.style.display = ''; sp.replaceWith(n);
  $('device').classList.add('is-splash');
  setTimeout(hideSplash, SPLASH_MS);
}

/* ---------- маршрут экранов входа ---------- */
function authRender() {
  const key = S.screen + ':' + ((S.af && S.af.step) || '') + ':' + (S.onb || 0) + ':' + ((S.pin && S.pin.mode) || '');
  const anim = key !== S.lastAuthKey ? 'enter' : ''; S.lastAuthKey = key;
  const v = { onboarding: onbView, login: loginView, sms: smsView, register: () => codeFlowView('register'), forgot: () => codeFlowView('forgot'), regdone: regDoneView,
    setpin: pinView, lock: pinView, faceid: faceOfferView }[S.screen] || loginView;
  return `<div class="aw ${anim}">${v()}</div>`;
}
function authGo(screen, extra = {}) { go(() => { S.screen = screen; Object.assign(S, extra); }); }

/* ---------- онбординг ---------- */
const ONB = [
  { t: 'Техника и золото<br>в рассрочку', p: 'Смартфоны, ноутбуки, телевизоры, украшения и слитки НБКР — более 30 товаров с оплатой частями.', art: () => {
    const f = (re) => S.products.find((p) => re.test(p.name)) || S.products[0];
    const it = (p, h, w, style, d) => (p ? `<div class="it" style="${style};animation-delay:${d}s">${Art.render(p, h, 'back', w)}</div>` : '');
    return `<div class="blob"></div>${it(f(/MacBook/), 120, 170, 'left:2%;top:16%', 0.05)}${it(f(/16 Pro/), 190, 120, 'left:36%;top:8%', 0)}
      ${it(f(/слиток золота/i), 110, 90, 'right:2%;bottom:6%', 0.12)}${it(f(/Кольцо/), 80, 80, 'right:6%;top:6%', 0.18)}${it(f(/AirPods/), 70, 80, 'left:8%;bottom:8%', 0.22)}`; } },
  { t: 'Оформление<br>за 3 минуты', p: 'ID-карта и селфи. Доход и кредитную историю проверим через Түндүк — без справок и визита в банк.', art: () => `<div class="blob"></div>
    <div class="it" style="width:210px;height:132px;border-radius:14px;overflow:hidden;transform:rotate(-8deg);left:12%;top:20%">${Brand.idFront()}</div>
    <div class="it" style="width:104px;height:104px;right:10%;bottom:14%;animation-delay:.12s">${Brand.selfie()}</div>
    <div class="it" style="right:8%;bottom:12%;width:34px;height:34px;border-radius:50%;background:var(--brand);color:#fff;display:flex;align-items:center;justify-content:center;animation-delay:.3s">${I('check', 18, 3)}</div>
    <div class="mini-sched it" style="left:6%;bottom:16%;animation-delay:.2s">${I('shield', 16, 2)}Личность подтверждена</div>` },
  { t: 'Банки соревнуются<br>за вашу заявку', p: 'Одна заявка — ответы нескольких банков и МКК. Выберите условия сами, досрочно — без штрафов.', art: () => `<div class="blob"></div>
    <div class="it zero-badge">6<small>ответов на заявку</small></div>
    <div class="mini-sched it" style="left:2%;top:18%;animation-delay:.1s"><span class="badge badge-green">${I('check', 11, 3)}Оплачено</span>15 января · 6 991 сом</div>
    <div class="mini-sched it" style="right:0;top:70%;animation-delay:.18s"><span class="badge badge-solid">Ближайший</span>15 февраля</div>
    <div class="mini-sched it" style="left:0;bottom:2%;animation-delay:.26s">${I('calendar', 15, 2)}Досрочно — без штрафов</div>` },
];
function onbView() {
  const i = S.onb || 0, s = ONB[i], last = i === ONB.length - 1;
  return `<div class="onb" onpointerdown="S.onbX=event.clientX" onpointerup="onbSwipe(event)">
    <div class="onb-top">${Brand.logo(24)}<button onclick="finishOnb()">${last ? '' : 'Пропустить'}</button></div>
    <div class="onb-art">${s.art()}</div>
    <h2>${s.t}</h2><p>${s.p}</p>
    <div class="onb-dots">${ONB.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="btn btn-primary" onclick="${last ? 'finishOnb()' : 'onbNext(1)'}">${last ? 'Начать' : 'Далее'}<span class="tail">${I('right', 18, 2.2)}</span></button></div>`;
}
function onbNext(d) { const n = (S.onb || 0) + d; if (n < 0) return; if (n >= ONB.length) return finishOnb(); S.onb = n; render(); }
function onbSwipe(e) { const dx = e.clientX - (S.onbX ?? e.clientX); if (Math.abs(dx) > 50) onbNext(dx < 0 ? 1 : -1); }
function finishOnb() { localStorage.setItem('bereke_onboarded', '1'); S.onb = 0; authGo(S.me ? null : 'login'); }

/* ---------- вход по паролю ---------- */
const phoneField = (id = 'phone') => `<div class="field"><label>Номер телефона</label><div class="phone-row"><div class="cc">${Brand.flag()}<span>+996</span>${I('down', 14, 2)}</div>
  <input class="input" id="${id}" inputmode="tel" autocomplete="tel" placeholder="(700) 123-456" value="${esc(S.phoneRaw)}" maxlength="13" oninput="this.value=fmtPhone(this.value);S.phoneRaw=this.value"></div></div>`;
const pwField = (id, label, ph, extra = '') => `<div class="field"><label>${label}</label><div class="pw-wrap"><input class="input" id="${id}" type="password" autocomplete="${id === 'pwLogin' || id === 'pwOld' ? 'current-password' : 'new-password'}" placeholder="${ph}" ${extra}>
  <button class="eye" type="button" onclick="togglePw('${id}',this)" aria-label="Показать пароль">${I('eye', 20, 1.8)}</button></div></div>`;
function togglePw(id, b) { const x = $(id); x.type = x.type === 'password' ? 'text' : 'password'; b.innerHTML = I(x.type === 'password' ? 'eye' : 'eyeoff', 20, 1.8); }
function fmtPhone(v) { const d = v.replace(/\D/g, '').slice(0, 9); if (!d) return ''; let s = '(' + d.slice(0, 3); if (d.length >= 3) s += ')'; if (d.length > 3) s += ' ' + d.slice(3, 6); if (d.length > 6) s += '-' + d.slice(6); return s; }
const fullPhone = () => '+996' + S.phoneRaw.replace(/\D/g, '');
const needPhone = () => { if (S.phoneRaw.replace(/\D/g, '').length !== 9) throw new Error('Введите номер полностью: 9 цифр после +996'); };

function loginView() {
  const q = Quick.get();
  return `<div class="auth">
    <div class="brand" style="margin:6px 0 22px">${Brand.logo(36)}</div>
    <div class="title-l">Добро пожаловать</div><div class="lead-l">Войдите, чтобы покупать в рассрочку и управлять платежами</div>
    ${phoneField()}
    ${pwField('pwLogin', 'Пароль', 'Введите пароль', `onkeydown="if(event.key==='Enter')doLogin()"`)}
    <div class="forgot-row"><button class="link-btn" onclick="startForgot()">Забыли пароль?</button></div>
    <div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="doLogin()">Войти</button>
      ${q && q.faceid ? `<button class="btn btn-ghost" style="width:52px;padding:0;flex-shrink:0" title="Face ID" onclick="authGo('lock',{pin:{mode:'lock',buf:'',tries:0}})">${I('faceid', 24, 1.6)}</button>` : ''}</div>
    <div class="divider">или</div>
    <button class="btn btn-ghost" onclick="authGo('sms',{otpSent:false})">${I('chat', 18, 1.8)}Войти по SMS-коду</button>
    <div class="demo-hint">${I('info', 18, 1.8)}<div>Демо-аккаунт:<br><b>+996 777 123 456</b> · <b>Bereke2026</b></div><button onclick="fillDemo()">Заполнить</button></div>
    <div class="auth-foot">Нет аккаунта? <button onclick="startRegister()">Зарегистрироваться</button></div>
  </div>`;
}
function fillDemo() { S.phoneRaw = '(777) 123-456'; render(); $('pwLogin').value = 'Bereke2026'; }
function doLogin() {
  act(async () => {
    needPhone(); const pw = $('pwLogin').value; if (!pw) throw new Error('Введите пароль');
    await afterAuth(await API.post('/auth/login', { phone: fullPhone(), password: pw }));
  });
}
async function afterAuth(r, msg) {
  API.setToken(r.token);
  if (r.user.role === 'admin') { location.href = 'admin.html'; return; }
  localStorage.setItem('bereke_last_phone', S.phoneRaw);
  await loadUser(); S.tab = 'home'; S.otpSent = false; S.devCode = ''; S.af = null;
  const q = Quick.get();
  const greet = msg || `Добро пожаловать${firstName(S.me.name) ? ', ' + firstName(S.me.name) : ''}!`;
  if (!q || q.phone !== S.me.phone) { S.pin = { mode: 'set', buf: '', first: '' }; S.afterPin = 'app'; S.screen = 'setpin'; S.pendingToast = greet; }
  else { S.screen = null; toast(greet); }
  $('screen').scrollTop = 0;
}

/* ---------- вход по SMS ---------- */
function smsView() {
  return `<div class="auth"><div class="back-row"><button class="nbtn" onclick="authGo('login')">${I('left', 22, 2)}</button></div>
    <div class="title-l">Вход по SMS</div><div class="lead-l">Отправим одноразовый код на ваш номер</div>
    ${phoneField()}
    ${S.otpSent ? `<div class="otp-lbl">Введите код из SMS</div>${otpBoxes('otpLogin', S.devCode)}<div class="resend" id="resend"></div>
      ${S.devCode ? `<div class="resend" style="margin-top:4px">Демо: код подставлен автоматически</div>` : ''}` : ''}
    <button class="btn btn-primary" style="margin-top:18px" onclick="${S.otpSent ? 'verifyOtp()' : 'requestOtp()'}">${S.otpSent ? 'Войти' : 'Получить код'} ${I('arrow', 18, 2)}</button>
    <div class="auth-foot">Нет аккаунта? <button onclick="startRegister()">Зарегистрироваться</button></div></div>`;
}
function requestOtp(resend) {
  act(async () => {
    needPhone();
    const r = await API.post('/auth/request-otp', { phone: fullPhone() });
    S.otpSent = true; S.devCode = r.dev_code || ''; startResend(59, 'requestOtp(true)');
    if (resend) toast('Код отправлен повторно');
  });
}
function verifyOtp() {
  act(async () => {
    const code = otpVal('otpLogin'); if (code.length < 4) throw new Error('Введите 4 цифры из SMS');
    try { await afterAuth(await API.post('/auth/verify', { phone: fullPhone(), code })); }
    catch (e) { if (/зарегистрируйтесь/.test(e.message)) { S.otpSent = false; S.devCode = ''; } throw e; }
  });
}

/* ---------- регистрация и восстановление пароля (телефон → SMS → пароль) ---------- */
function startRegister() { authGo('register', { af: { kind: 'register', step: 1, p: {}, contacts: [{ relation: 'Мама' }, { relation: '' }] }, regConsent: true }); }
function startForgot() { authGo('forgot', { af: { kind: 'reset', step: 1 } }); }
const RULES = [['len', 'Не короче 8 символов'], ['mix', 'Буквы и цифры'], ['eq', 'Пароли совпадают']];
const pwRules = (a, b) => ({ len: a.length >= 8, mix: /[A-Za-zА-Яа-яЁё]/.test(a) && /\d/.test(a), eq: !!a && a === b });
function pwLive() {
  const a = ($('pw1') || {}).value || '', b = ($('pw2') || {}).value || '', r = pwRules(a, b);
  RULES.forEach(([k]) => { const el = $('rule_' + k); if (el) el.classList.toggle('ok', r[k]); });
  const score = [a.length >= 8, a.length >= 12, /[a-zа-яё]/.test(a) && /[A-ZА-ЯЁ]/.test(a), /\d/.test(a), /[^A-Za-zА-Яа-яЁё0-9]/.test(a)].filter(Boolean).length;
  const bar = $('pwStrength'); if (bar) { bar.style.width = (a ? Math.max(15, score * 20) : 0) + '%'; bar.style.background = score <= 2 ? 'var(--danger)' : score === 3 ? 'var(--accent)' : 'var(--brand)'; }
  const lbl = $('pwStrengthLbl'); if (lbl) lbl.textContent = !a ? '' : score <= 2 ? 'Слабый пароль' : score === 3 ? 'Средний пароль' : 'Надёжный пароль';
  const btn = $('pwBtn'); if (btn) btn.disabled = !(r.len && r.mix && r.eq);
}
const pwBlock = (btnText, onclick) => `${pwField('pw1', 'Пароль', 'Минимум 8 символов', 'oninput="pwLive()"')}
  <div class="strength"><i id="pwStrength" style="width:0"></i></div><div class="subtitle" id="pwStrengthLbl" style="margin:-6px 0 10px;min-height:16px"></div>
  ${pwField('pw2', 'Повторите пароль', 'Ещё раз', 'oninput="pwLive()"')}
  <div class="rules">${RULES.map(([k, t]) => `<div id="rule_${k}"><i>${I('check', 10, 3.4)}</i>${t}</div>`).join('')}</div>
  <button class="btn btn-primary" id="pwBtn" disabled onclick="${onclick}">${btnText}</button>`;
function codeFlowView(screen) {
  const f = S.af, reg = f.kind === 'register', step = f.step, total = reg ? 5 : 3, pc = Math.round(step / total * 100);
  const head = `<div class="back-row"><button class="nbtn" onclick="${step > 1 ? 'regSave();S.af.step--;render()' : "authGo('login')"}">${I('left', 22, 2)}</button></div>
    <div class="stepbar"><div class="top"><span>Шаг ${step} из ${total}${reg ? ' · ' + ['', 'Телефон', 'Код из SMS', 'Личные данные', 'Контакты семьи', 'Пароль'][step] : ''}</span><b>${pc}%</b></div><div class="track"><i style="width:${pc}%"></i></div></div>`;
  if (reg && step === 3) return `<div class="auth">${head}${regPersonView()}</div>`;
  if (reg && step === 4) return `<div class="auth">${head}${regContactsView()}</div>`;
  if (step === 1) return `<div class="auth">${head}
    <div class="title-l">${reg ? 'Создайте аккаунт' : 'Восстановление пароля'}</div>
    <div class="lead-l">${reg ? 'Укажите номер телефона — на него придёт код подтверждения' : 'Укажите номер, к которому привязан аккаунт. Мы пришлём код для сброса пароля'}</div>
    ${phoneField()}
    ${reg ? `<label class="check" style="margin:4px 0 18px"><input type="checkbox" ${S.regConsent ? 'checked' : ''} onchange="S.regConsent=this.checked"><span class="box">${I('check', 12, 3)}</span>
      <span>Принимаю <a href="#" onclick="openTerms();return false">правила сервиса</a> и даю согласие на обработку персональных данных</span></label>` : '<div style="height:6px"></div>'}
    <button class="btn btn-primary" onclick="flowStart()">Получить код ${I('arrow', 18, 2)}</button>
    <div class="auth-foot">${reg ? 'Уже есть аккаунт?' : 'Вспомнили пароль?'} <button onclick="authGo('login')">Войти</button></div></div>`;
  if (step === 2) return `<div class="auth">${head}
    <div class="title-l">Подтвердите номер</div><div class="lead-l">Код отправлен на ${esc(maskPhone(fullPhone()))}</div>
    ${otpBoxes(reg ? 'otpReg' : 'otpReset', f.dev || '')}<div class="resend" id="resend"></div>
    ${f.dev ? `<div class="resend" style="margin-top:4px">Демо: код подставлен автоматически</div>` : ''}
    <button class="btn btn-primary" style="margin-top:22px" onclick="flowCheck()">Подтвердить</button></div>`;
  return `<div class="auth">${head}
    <div class="title-l">${reg ? 'Придумайте пароль' : 'Новый пароль'}</div>
    <div class="lead-l">${reg ? 'По номеру телефона и этому паролю вы будете входить в Bereke' : 'После сохранения все другие сеансы будут завершены'}</div>
    ${reg ? `<label class="check" style="margin:0 0 14px"><input type="checkbox" id="tdkConsent" ${f.tdk ? 'checked' : ''} onchange="S.af.tdk=this.checked"><span class="box">${I('check', 12, 3)}</span>
      <span>Согласен(на) на запрос моих данных через <b>Түндүк</b> — ГРС (паспорт, прописка), Соцфонд (место работы, доход), ИБ «Ишеним» (кредитная история) — и передачу заявок банкам и МКК</span></label>` : ''}
    ${pwBlock(reg ? 'Зарегистрироваться' : 'Сохранить и войти', 'flowFinish()')}</div>`;
}
function flowStart(resend) {
  act(async () => {
    needPhone(); const f = S.af;
    if (f.kind === 'register' && !S.regConsent) throw new Error('Примите правила сервиса, чтобы продолжить');
    const r = await API.post(`/auth/${f.kind}/start`, { phone: fullPhone() });
    f.dev = r.dev_code || ''; f.step = 2; startResend(59, 'flowStart(true)');
    if (resend) toast('Код отправлен повторно');
  });
}
function flowCheck() {
  const f = S.af, code = otpVal(f.kind === 'register' ? 'otpReg' : 'otpReset');
  if (code.length < 4) return toast('Введите 4 цифры из SMS', true);
  act(async () => { await API.post(`/auth/check-code/${f.kind}`, { phone: fullPhone(), code }); f.code = code; f.step = 3; });
}
function flowFinish() {
  const f = S.af, pw = $('pw1').value;
  act(async () => {
    if (f.kind === 'register') {
      if (!f.tdk) throw new Error('Нужно согласие на проверку через Түндүк');
      const p = f.p, r = await API.post('/auth/register', { phone: fullPhone(), code: f.code, password: pw, name: p.name, pin: p.pin, passport: p.passport, city: p.city, address: p.address,
        contacts: f.contacts.map((c) => ({ relation: c.relation, name: c.name, phone: '+996' + String(c.phone || '').replace(/\D/g, '') })) });
      S.af = null; S.regName = p.name; S.screen = 'regdone'; S.regPhone = r.phone;
      return;
    }
    await afterAuth(await API.post(`/auth/${f.kind}`, { phone: fullPhone(), code: f.code, password: pw }), 'Пароль изменён');
  });
}

/* ---------- регистрация: личные данные и контакты семьи ---------- */
const CITIES = ['Бишкек', 'Ош', 'Джалал-Абад', 'Каракол', 'Токмок', 'Нарын', 'Талас', 'Баткен', 'Кара-Балта', 'Узген', 'Кызыл-Кия', 'Балыкчы', 'Чолпон-Ата', 'Другой'];
const RELATIONS = ['Мама', 'Папа', 'Супруг', 'Супруга', 'Брат', 'Сестра', 'Сын', 'Дочь', 'Дядя', 'Тётя', 'Бабушка', 'Дедушка', 'Другой родственник', 'Друг', 'Коллега'];
function pinInfo(pin) {
  if (!/^[12]\d{13}$/.test(pin || '')) return null;
  const d = +pin.slice(1, 3), m = +pin.slice(3, 5), y = +pin.slice(5, 9), b = new Date(y, m - 1, d);
  if (b.getDate() !== d || b.getMonth() !== m - 1) return null;
  const t = new Date(), age = t.getFullYear() - y - (t.getMonth() < m - 1 || (t.getMonth() === m - 1 && t.getDate() < d) ? 1 : 0);
  return { birth: b.toLocaleDateString('ru-RU'), age, sex: pin[0] === '1' ? 'жен.' : 'муж.' };
}
function pinHint(v) {
  const el = $('pinHint'); if (!el) return; const i = pinInfo(v);
  el.className = 'hint ' + (v.length < 14 ? '' : i && i.age >= 18 && i.age <= 75 ? 'ok' : 'bad');
  el.textContent = v.length < 14 ? `${v.length} из 14 цифр` : !i ? 'Проверьте ПИН: дата рождения не распознана' : i.age < 18 || i.age > 75 ? `Возраст ${i.age} — рассрочка доступна с 18 до 75 лет` : `Дата рождения ${i.birth} · ${i.sex}`;
}
function regSave() {
  const f = S.af; if (!f || f.kind !== 'register') return; const v = (id) => ($(id) ? $(id).value : undefined);
  if (f.step === 3) ['name', 'pin', 'passport', 'city', 'address'].forEach((k) => { const x = v('r_' + k); if (x !== undefined) f.p[k] = x; });
  if (f.step === 4) f.contacts.forEach((c, i) => { ['relation', 'name', 'phone'].forEach((k) => { const x = v(`c${i}_${k}`); if (x !== undefined) c[k] = x; }); });
}
function regPersonView() {
  const p = S.af.p, i = pinInfo(p.pin || '');
  return `<div class="title-l">Личные данные</div><div class="lead-l">Как в ID-карте. Эти данные подставятся в заявки на рассрочку</div>
    <div class="field"><label>Фамилия, имя, отчество</label><input class="input" id="r_name" autocomplete="name" placeholder="Токтогулов Азамат Маратович" value="${esc(p.name || '')}"></div>
    <div class="field"><label>ПИН (персональный номер)</label><input class="input num" id="r_pin" inputmode="numeric" maxlength="14" placeholder="14 цифр на ID-карте" value="${esc(p.pin || '')}" oninput="this.value=this.value.replace(/\D/g,'');pinHint(this.value)">
      <div class="hint ${p.pin && p.pin.length === 14 ? (i ? 'ok' : 'bad') : ''}" id="pinHint">${i ? `Дата рождения ${i.birth} · ${i.sex}` : 'Дата рождения определится автоматически'}</div></div>
    <div class="field"><label>Номер ID-карты</label><input class="input num" id="r_passport" maxlength="9" placeholder="ID1234567" style="text-transform:uppercase" value="${esc(p.passport || '')}" oninput="this.value=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'')"></div>
    <div class="field"><label>Город проживания</label><select class="input" id="r_city">${['', ...CITIES].map((c) => `<option value="${c}" ${p.city === c ? 'selected' : ''}>${c || 'Выберите город'}</option>`).join('')}</select></div>
    <div class="field"><label>Адрес проживания</label><input class="input" id="r_address" placeholder="ул. Токтогула 112, кв. 5" value="${esc(p.address || '')}"></div>
    <button class="btn btn-primary" onclick="regPersonNext()">Далее ${I('arrow', 18, 2)}</button>`;
}
function regPersonNext() {
  regSave(); const p = S.af.p, i = pinInfo(p.pin);
  try {
    if (String(p.name || '').trim().split(/\s+/).length < 2) throw new Error('Укажите фамилию, имя и отчество как в паспорте');
    if (!i) throw new Error('ПИН — 14 цифр с ID-карты, начинается с 1 или 2');
    if (i.age < 18 || i.age > 75) throw new Error('Рассрочка доступна с 18 до 75 лет');
    if (!/^(ID|AN|AC)\d{7}$/.test(p.passport || '')) throw new Error('Номер ID-карты: ID и 7 цифр, например ID1234567');
    if (!p.city) throw new Error('Выберите город');
    if (String(p.address || '').trim().length < 5) throw new Error('Укажите адрес: улица, дом, квартира');
  } catch (e) { return toast(e.message, true); }
  go(() => { S.af.step = 4; });
}
const relSelect = (id, val) => `<select class="input" id="${id}">${['', ...RELATIONS].map((r) => `<option value="${r}" ${val === r ? 'selected' : ''}>${r || 'Кем приходится'}</option>`).join('')}</select>`;
const contactPhone = (id, val) => `<div class="phone-row"><div class="cc">${Brand.flag()}<span>+996</span></div><input class="input num" id="${id}" inputmode="tel" placeholder="(700) 123-456" value="${esc(val || '')}" oninput="this.value=fmtPhone(this.value)"></div>`;
function contactsEditor(list, prefix, onRemove) {
  return list.map((c, i) => `<div class="contact-card"><div class="cc-h"><b>Контакт ${i + 1}${i < 2 ? '' : ' · по желанию'}</b>${list.length > 2 ? `<button class="link-btn" onclick="${onRemove}(${i})">Удалить</button>` : ''}</div>
    ${relSelect(`${prefix}${i}_relation`, c.relation)}
    <input class="input" id="${prefix}${i}_name" placeholder="Фамилия и имя" value="${esc(c.name || '')}">
    ${contactPhone(`${prefix}${i}_phone`, c.phone)}</div>`).join('');
}
function regContactsView() {
  const f = S.af;
  return `<div class="title-l">Контакты семьи</div><div class="lead-l">Минимум 2 человека. Мы свяжемся с ними, только если не сможем дозвониться до вас</div>
    ${contactsEditor(f.contacts, 'c', 'regRemoveContact')}
    ${f.contacts.length < 4 ? `<button class="btn btn-ghost" style="margin-bottom:14px" onclick="regSave();S.af.contacts.push({relation:''});render()">${I('plus', 18, 2)}Добавить контакт</button>` : ''}
    <button class="btn btn-primary" onclick="regContactsNext()">Далее ${I('arrow', 18, 2)}</button>`;
}
function regRemoveContact(i) { regSave(); S.af.contacts.splice(i, 1); render(); }
function checkContacts(list, own) {
  if (list.length < 2) throw new Error('Укажите минимум 2 контакта членов семьи');
  const seen = new Set();
  list.forEach((c, i) => {
    const n = `Контакт ${i + 1}: `, d = String(c.phone || '').replace(/\D/g, '').replace(/^996/, '');
    if (!c.relation) throw new Error(n + 'укажите, кем приходится');
    if (String(c.name || '').trim().length < 2) throw new Error(n + 'укажите имя');
    if (d.length !== 9) throw new Error(n + 'номер — 9 цифр после +996');
    if ('+996' + d === own) throw new Error(n + 'номер не должен совпадать с вашим');
    if (seen.has(d)) throw new Error('Номера контактов не должны повторяться'); seen.add(d);
  });
}
function regContactsNext() {
  regSave();
  try { checkContacts(S.af.contacts, fullPhone()); } catch (e) { return toast(e.message, true); }
  go(() => { S.af.step = 5; S.af.tdk = S.af.tdk ?? true; });
}
function regDoneView() {
  return `<div class="auth" style="text-align:center;padding-top:70px"><div class="done-ic">${I('check', 40, 2.4)}</div>
    <div class="title-l" style="margin-top:20px">Аккаунт создан</div>
    <div class="lead-l">${esc(firstName(S.regName))}, теперь войдите по номеру <b>${esc(S.regPhone || '')}</b> и паролю.<br>После входа пройдите идентификацию по ID-карте — это займёт 2 минуты.</div>
    <button class="btn btn-primary" style="margin-top:10px" onclick="authGo('login')">Войти</button></div>`;
}


/* ---------- PIN: установка, подтверждение, экран блокировки ---------- */
const keypad = (face) => `<div class="keypad">${[['1', ''], ['2', 'АБВ'], ['3', 'ГДЕ'], ['4', 'ЖЗИ'], ['5', 'КЛМ'], ['6', 'НОП'], ['7', 'РСТ'], ['8', 'УФХ'], ['9', 'ЦЧШ']]
  .map(([d, l]) => `<button onclick="pinKey('${d}')">${d}<small>${l}</small></button>`).join('')}
  ${face ? `<button class="fn" onclick="faceUnlock()" aria-label="Face ID">${I('faceid', 30, 1.5)}</button>` : '<span></span>'}
  <button onclick="pinKey('0')">0</button><button class="fn" onclick="pinDel()" aria-label="Стереть">${I('backspace', 28, 1.6)}</button></div>`;
const dots = () => `<div class="pin-dots" id="pinDots">${[0, 1, 2, 3].map((i) => `<i class="${i < S.pin.buf.length ? 'on' : ''}"></i>`).join('')}</div>`;
function pinView() {
  const p = S.pin, lock = S.screen === 'lock', q = Quick.get();
  if (lock) {
    const nm = (S.me && S.me.name) || '', first = firstName(nm);
    const initials = (nm || 'Клиент').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return `<div class="lock"><div class="avatar">${esc(initials)}</div><h2>Здравствуйте${first ? ', ' + esc(first) : ''}!</h2>
      <p id="pinMsg" class="${p.err ? 'err' : ''}">${p.msg || 'Введите код доступа'}</p>${dots()}${keypad(q && q.faceid)}
      <div class="links"><button class="link-btn" onclick="logout(true)">Выйти</button><button class="link-btn" onclick="forgotPin()">Забыли код?</button></div></div>`;
  }
  const confirm = p.mode === 'confirm';
  return `<div class="lock"><div class="back-row" style="width:100%;display:flex;justify-content:space-between;align-items:center;margin:-18px 0 18px">
      <span></span><button class="link-btn" onclick="skipPin()">${S.afterPin === 'sec' ? 'Отмена' : 'Пропустить'}</button></div>
    <div class="big-ic" style="width:64px;height:64px;border-radius:20px;background:var(--brand-50);color:var(--brand);display:flex;align-items:center;justify-content:center;margin-bottom:14px">${I('lock', 30, 1.8)}</div>
    <h2>${confirm ? 'Повторите код' : 'Код быстрого входа'}</h2>
    <p id="pinMsg" class="${p.err ? 'err' : ''}">${p.msg || (confirm ? 'Введите те же 4 цифры ещё раз' : 'Придумайте 4 цифры, чтобы входить без пароля')}</p>${dots()}${keypad(false)}</div>`;
}
function paintDots(cls) {
  const d = $('pinDots'); if (!d) return;
  [...d.children].forEach((x, i) => x.classList.toggle('on', i < S.pin.buf.length));
  d.classList.remove('shake', 'ok'); if (cls) { void d.offsetWidth; d.classList.add(cls); }
}
function pinMsg(t, err) { S.pin.msg = t; S.pin.err = !!err; const m = $('pinMsg'); if (m) { m.textContent = t; m.classList.toggle('err', !!err); } }
function pinDel() { if (S.pin.busy) return; S.pin.buf = S.pin.buf.slice(0, -1); paintDots(); }
async function pinKey(d) {
  const p = S.pin; if (!p || p.busy || p.buf.length >= 4) return;
  p.buf += d; paintDots(); if (p.buf.length < 4) return;
  p.busy = true; await sleep(140);
  if (p.mode === 'set') { Object.assign(p, { first: p.buf, buf: '', mode: 'confirm', msg: '', err: false, busy: false }); render(); return; }
  if (p.mode === 'confirm') {
    if (p.buf === p.first) { await Quick.set(p.buf); paintDots('ok'); await sleep(250); p.busy = false; return pinDone(); }
    paintDots('shake'); await sleep(420); Object.assign(p, { buf: '', first: '', mode: 'set', busy: false }); pinMsg('Коды не совпадают — придумайте код заново', true); render(); return;
  }
  if (await Quick.check(p.buf)) { paintDots('ok'); await sleep(260); p.busy = false; return unlock(); }
  p.tries = (p.tries || 0) + 1; paintDots('shake'); await sleep(420); p.buf = ''; paintDots(); p.busy = false;
  if (p.tries >= PIN_TRIES) return logout(true, 'Код введён неверно 5 раз — войдите по паролю');
  pinMsg(`Неверный код. Осталось попыток: ${PIN_TRIES - p.tries}`, true);
}
function pinDone() {
  toast(S.pendingToast ? S.pendingToast + ' Код доступа сохранён' : 'Код доступа сохранён'); S.pendingToast = null;
  if (S.afterPin === 'sec') return authGo(null, { sec: true });
  authGo('faceid');
}
function skipPin() { authGo(null, S.afterPin === 'sec' ? { sec: true } : {}); if (S.pendingToast) { toast(S.pendingToast); S.pendingToast = null; } }
function unlock() { authGo(null); toast(`С возвращением${S.me && firstName(S.me.name) ? ', ' + firstName(S.me.name) : ''}!`); }
function forgotPin() { logout(true, 'Войдите по паролю — затем задайте новый код доступа'); }

/* ---------- Face ID (имитация: в браузере нет доступа к биометрии) ---------- */
function faceScan(cb) {
  const o = document.createElement('div'); o.className = 'faceid-scan';
  o.innerHTML = `<div class="faceid-box">${I('faceid', 56, 1.4)}<span>Face ID</span></div>`;
  $('device').appendChild(o);
  setTimeout(() => { const b = o.firstChild; b.classList.add('done'); b.querySelector('span').textContent = 'Готово'; b.querySelector('svg').outerHTML = I('check', 56, 2.2); }, 1100);
  setTimeout(() => { o.remove(); cb && cb(); }, 1550);
}
function faceUnlock() { if (S.pin.busy) return; faceScan(unlock); }
function faceOfferView() {
  return `<div class="offer"><div class="big-ic">${I('faceid', 52, 1.4)}</div><h2>Входить по Face ID?</h2>
    <p>Открывайте Bereke взглядом — без пароля и кода. Код доступа останется запасным способом входа.</p>
    <div class="acts"><button class="btn btn-primary" onclick="Quick.setFace(true);faceScan(()=>{authGo(null);toast('Face ID включён')})">Включить Face ID</button>
      <button class="btn btn-ghost" onclick="authGo(null)">Не сейчас</button></div></div>`;
}

/* ---------- выход ---------- */
async function logout(skipConfirm, msg) {
  if (!skipConfirm && !confirm('Выйти из профиля?')) return;
  API.post('/auth/logout').catch(() => {});
  API.setToken(''); Quick.save(null);
  Object.assign(S, { me: null, draft: null, application: null, installments: [], tab: 'home', otpSent: false, flow: false, instId: null, active: null,
    chat: false, sec: false, nset: false, notifs: [], unread: 0, lastNid: 0, notifInit: false, ns: null, simDate: null, pay: null, cards: [], txs: [], cardsScr: false, form: {}, previews: {}, pin: null, screen: 'login', phoneRaw: localStorage.getItem('bereke_last_phone') || '' });
  render(); $('screen').scrollTop = 0;
  if (msg) toast(msg, true);
}

/* ---------- настройки безопасности (из профиля) ---------- */
function securityView() {
  const q = Quick.get(), on = !!q, face = !!(q && q.faceid);
  return `${navbar('Безопасность')}<div class="sec">
    <div class="list">
      <div class="li">${I('lock', 20, 1.7)}<div class="grow"><div class="t">Код быстрого входа</div><div class="s">${on ? 'Включён · 4 цифры' : 'Вход без пароля по 4 цифрам'}</div></div>
        <button class="toggle ${on ? 'on' : ''}" onclick="${on ? "Quick.save(null);toast('Код доступа отключён');render()" : "authGo('setpin',{pin:{mode:'set',buf:'',first:''},afterPin:'sec',sec:false})"}"></button></div>
      ${on ? `<button class="li" onclick="authGo('setpin',{pin:{mode:'set',buf:'',first:''},afterPin:'sec',sec:false})">${I('refresh', 20, 1.7)}<span class="grow t">Изменить код доступа</span><span class="chev">${I('right', 16, 2)}</span></button>` : ''}
      <div class="li" style="${on ? '' : 'opacity:.5'}">${I('faceid', 20, 1.6)}<div class="grow"><div class="t">Вход по Face ID</div><div class="s">${on ? 'Работает вместе с кодом доступа' : 'Сначала включите код доступа'}</div></div>
        <button class="toggle ${face ? 'on' : ''}" ${on ? '' : 'disabled'} onclick="${face ? "Quick.setFace(false);toast('Face ID выключен');render()" : "Quick.setFace(true);faceScan(()=>{toast('Face ID включён');render()})"}"></button></div>
    </div>
    <div class="card"><div style="font-size:15px;font-weight:600;margin-bottom:12px">${S.me.has_password ? 'Сменить пароль' : 'Задать пароль'}</div>
      ${S.me.has_password ? pwField('pwOld', 'Текущий пароль', 'Введите текущий пароль') : ''}
      ${pwBlock(S.me.has_password ? 'Сменить пароль' : 'Сохранить пароль', 'changePassword()')}
      ${S.me.has_password ? `<div style="text-align:center;margin-top:12px"><button class="link-btn" onclick="logout(true);startForgot()">Не помню текущий пароль</button></div>` : ''}</div>
    <div class="list"><button class="li danger" onclick="logout()">${I('logout', 20, 1.7)}<span class="grow t">Выйти из профиля</span></button></div></div>`;
}
function changePassword() {
  act(async () => {
    S.me = await API.post('/me/password', { old_password: ($('pwOld') || {}).value || '', new_password: $('pw1').value });
    toast('Пароль изменён');
  });
}

/* ---------- о приложении ---------- */
function openAbout() {
  $('aboutBody').innerHTML = `<div class="about-head">${Brand.logo(34)}<div class="subtitle" style="margin-top:8px">Версия 0.5.0 · одна заявка — ответы банков</div></div>
    <div class="list"><button class="li" onclick="closeSheet('aboutSheet');setTimeout(replaySplash,250)">${I('refresh', 20, 1.7)}<span class="grow t">Показать заставку</span></button>
      <button class="li" onclick="closeSheet('aboutSheet');authGo('onboarding',{onb:0})">${I('info', 20, 1.7)}<span class="grow t">Показать приветствие</span></button>
      <button class="li" onclick="openTerms()">${I('doc', 20, 1.7)}<span class="grow t">Правила сервиса</span></button>
      ${API.demo ? `<button class="li danger" onclick="if(confirm('Сбросить все демо-данные: заявки, договоры, пользователей?'))Mock.reset()">${I('trash', 20, 1.7)}<span class="grow t">Сбросить демо-данные</span></button>` : ''}</div>`;
  openSheet('aboutSheet');
}

/* клавиатура компьютера для экрана кода */
document.addEventListener('keydown', (e) => {
  if (!['lock', 'setpin'].includes(S.screen) || !S.pin) return;
  if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinDel();
});

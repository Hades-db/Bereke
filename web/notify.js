/* Bereke — уведомления и напоминания о платежах: лента, баннеры как push, системные уведомления (PWA),
   карточка-напоминание на главной, настройки, экспорт графика в календарь, демо-сценарии. */
const NOTIF_POLL_MS = 20000;
const NK = {
  reminder: ['calendar', 'var(--accent-50)', 'var(--amber-ink)'],
  due: ['clock', 'var(--brand-50)', 'var(--brand)'],
  autopay: ['card', 'var(--brand-50)', 'var(--brand)'],
  autopay_fail: ['card', 'var(--danger-50)', 'var(--danger)'],
  overdue: ['info', 'var(--danger-50)', 'var(--danger)'],
  paid: ['check', 'var(--brand-50)', 'var(--brand)'],
  closed: ['shield', 'var(--brand-50)', 'var(--brand)'],
  contract: ['doc', 'var(--violet-50)', 'var(--violet)'],
  status: ['bag', 'var(--brand-50)', 'var(--brand)'],
  promo: ['percent', 'var(--violet-50)', 'var(--violet)'],
};
const nIcon = (k, size = 18) => { const [ic, bg, c] = NK[k] || NK.status; return `<div class="notif-ico" style="background:${bg};color:${c}">${I(ic, size, 1.9)}</div>`; };
const todayISO = () => { if (S.simDate) return S.simDate; const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const daysTo = (iso) => Math.round((new Date(iso + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
const dayWord = (n) => plural(Math.abs(n), 'день', 'дня', 'дней');

/* ---------- загрузка ленты, баннеры ---------- */
async function loadNotifs(banners = true) {
  if (!S.me || !API.token) return;
  try {
    const r = await API.get('/notifications');
    const fresh = S.notifInit ? r.items.filter((n) => n.id > S.lastNid && !n.read) : [];
    S.notifInit = true;
    S.notifs = r.items; S.unread = r.unread; S.lastNid = r.items.reduce((m, n) => Math.max(m, n.id), S.lastNid || 0);
    paintBells();
    if (banners && fresh.length) { fresh.slice(0, 3).reverse().forEach((n) => queueBanner(n)); if (fresh.some((n) => ['autopay', 'closed'].includes(n.kind))) refreshInst(); }
  } catch { /* сеть недоступна — попробуем в следующий раз */ }
}
async function refreshInst() { try { S.installments = await API.get('/installments'); if (!S.screen && !document.activeElement.matches('input,textarea')) render(); } catch { } }
function paintBells() {
  document.querySelectorAll('.bell-cnt').forEach((el) => { el.textContent = S.unread > 9 ? '9+' : S.unread; el.style.display = S.unread ? '' : 'none'; });
}
const bQueue = []; let bShowing = false;
function queueBanner(n) { bQueue.push(n); if (!bShowing) nextBanner(); sysNotify(n); }
function nextBanner() {
  const n = bQueue.shift(); if (!n) { bShowing = false; return; }
  bShowing = true;
  const b = document.createElement('div'); b.className = 'push-banner';
  b.innerHTML = `<div class="pb-app">${Brand.mark(16, '#fff')}</div><div class="pb-main"><div class="pb-top"><b>BEREKE</b><span>сейчас</span></div>
    <div class="pb-t">${esc(n.title)}</div><div class="pb-b">${esc(n.body)}</div></div>`;
  b.onclick = () => { b.remove(); openNotif(n.id); };
  let y0 = null; b.onpointerdown = (e) => { y0 = e.clientY; }; b.onpointerup = (e) => { if (y0 !== null && y0 - e.clientY > 20) hide(); };
  $('device').appendChild(b); requestAnimationFrame(() => b.classList.add('show'));
  const hide = () => { b.classList.remove('show'); setTimeout(() => { b.remove(); nextBanner(); }, 320); };
  setTimeout(hide, 5200);
}
function sysNotify(n) {
  if (!(S.ns || {}).push || !('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  const opt = { body: n.body, icon: 'icon.svg', badge: 'icon.svg', tag: 'bereke-' + n.id };
  if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((r) => r.showNotification(n.title, opt)).catch(() => {});
  else try { new Notification(n.title, opt); } catch { }
}
setInterval(() => { if (S.me && !S.screen) loadNotifs(true); }, NOTIF_POLL_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.me && !S.screen) loadNotifs(true); });

/* ---------- лента ---------- */
function groupLabel(iso) {
  const d = new Date(iso), t = new Date(); const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(t) - day(d)) / 86400000);
  return diff === 0 ? 'Сегодня' : diff === 1 ? 'Вчера' : `${d.getDate()} ${MON[d.getMonth()]}`;
}
function renderNotifList() {
  const items = S.notifs || [];
  if (!items.length) return `<div class="empty" style="padding:30px 20px"><div class="circle">${I('bell', 30, 1.5)}</div><h3>Пока тихо</h3><p>Здесь появятся напоминания о платежах, автосписания и статусы заявок</p></div>`;
  let html = '', last = '';
  for (const n of items) {
    const g = groupLabel(n.created_at);
    if (g !== last) { html += `${last ? '</div>' : ''}<div class="n-group">${g}</div><div class="list">`; last = g; }
    const t = new Date(n.created_at);
    html += `<button class="li n-item ${n.read ? '' : 'unread'}" onclick="openNotif(${n.id})">${nIcon(n.kind)}<div class="grow"><div class="t" style="font-weight:600">${esc(n.title)}</div>
      <div class="s" style="line-height:1.4">${esc(n.body)}</div></div><div class="n-meta"><span>${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</span>${n.sms ? '<span class="sms-tag">SMS</span>' : ''}${n.read ? '' : '<i class="udot"></i>'}</div></button>`;
  }
  return html + '</div>';
}
function openNotifSheet() {
  const paint = () => {
    $('notifHead').innerHTML = `<button class="done" style="text-align:left;padding-left:6px;${S.unread ? '' : 'visibility:hidden'}" onclick="readAll()">Прочитать</button><h3>Уведомления</h3><button class="done" onclick="closeSheet('notifSheet')">Готово</button>`;
    $('notifList').innerHTML = renderNotifList() + `<button class="linkrow" style="margin:6px auto 4px;justify-content:center;width:100%" onclick="closeSheet('notifSheet');go(()=>{S.nset=true;S.tab='profile'})">${I('settings', 16, 1.9)}Настройки уведомлений</button>`;
  };
  paint(); S.paintNotifSheet = paint;
  $('notifSheet').classList.add('open');
  loadNotifs(false).then(() => { if ($('notifSheet').classList.contains('open')) paint(); });
}
async function readAll() { await API.post('/notifications/read', {}).catch(() => {}); (S.notifs || []).forEach((n) => (n.read = true)); S.unread = 0; paintBells(); S.paintNotifSheet && S.paintNotifSheet(); }
async function openNotif(id) {
  const n = (S.notifs || []).find((x) => x.id === id);
  if (n && !n.read) { n.read = true; S.unread = Math.max(0, S.unread - 1); paintBells(); API.post('/notifications/read', { ids: [id] }).catch(() => {}); }
  closeSheet('notifSheet');
  if (!n) return;
  if (n.installment_id && S.installments.some((i) => i.id === n.installment_id)) { await refreshInst(); openSchedule(n.installment_id); }
  else if (n.kind === 'status') go(() => { S.flow = true; });
}

/* ---------- карточка-напоминание на главной ---------- */
function reminderCard() {
  const next = S.installments.filter((i) => i.status === 'Активна' && i.next_date).sort((a, b) => a.next_date.localeCompare(b.next_date))[0];
  if (!next) return '';
  const d = daysTo(next.next_date);
  const [cls, ic, title, sub] = d < 0 ? ['late', 'info', `Просрочка ${-d} ${dayWord(d)}`, `Оплатите ${fmt(next.next_amount)}${next.next_penalty ? `, в т.ч. неустойка ${fmt(next.next_penalty)}` : ''}`]
    : d === 0 ? ['today', 'clock', 'Сегодня день платежа', next.auto_pay ? `Спишем ${fmt(next.next_amount)} с карты ${S.me.card}` : `Оплатите ${fmt(next.next_amount)} до 23:59`]
    : d <= 3 ? ['soon', 'calendar', `Платёж через ${d} ${dayWord(d)}`, `${fmt(next.next_amount)} · ${dLong(next.next_date)}${next.auto_pay ? ' · автосписание' : ''}`]
    : ['', 'calendar', `Ближайший платёж · ${dLong(next.next_date)}`, ''];
  if (!cls) return `<button class="next-card" style="width:100%;text-align:left" onclick="openSchedule(${next.id})"><div class="ico">${I('calendar', 20, 1.9)}</div>
      <div style="flex:1"><div class="subtitle" style="margin:0">${title}</div><div style="font-size:18px;font-weight:700" class="num">${fmt(next.next_amount)}</div><div class="subtitle" style="margin:0">${esc(next.device)}${next.auto_pay ? ' · автосписание' : ''}</div></div>
      <span class="muted">${I('right', 18, 2)}</span></button>`;
  return `<div class="remind-card ${cls}"><div class="rc-ico">${I(ic, 20, 2)}</div><div style="flex:1;min-width:0"><div class="rc-t">${title}</div><div class="rc-s">${sub}</div><div class="rc-d">${esc(next.device)} · договор ${esc(next.number)}</div></div>
    <button class="btn btn-sm ${cls === 'late' ? 'btn-danger-solid' : 'btn-primary'}" onclick="openPay(${next.id})">Оплатить</button></div>`;
}

/* ---------- настройки ---------- */
async function loadNotifySettings() { try { S.ns = await API.get('/me/notify'); } catch { S.ns = S.ns || { push: true, sms: true, days: [3, 1, 0], time: '10:00', autopay: true, status: true, promo: false }; } }
function saveNs(patch, quiet) {
  S.ns = { ...S.ns, ...patch }; render();
  API.put('/me/notify', S.ns).then((r) => { S.ns = r; if (!quiet) toast('Настройки сохранены'); }).catch((e) => toast(e.message, true));
}
async function togglePush() {
  if (S.ns.push) return saveNs({ push: false });
  if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { } }
  saveNs({ push: true }, true);
  toast('Notification' in window && Notification.permission === 'granted' ? 'Push-уведомления включены' : 'Включено в приложении. Системные уведомления запрещены в настройках браузера');
}
const permText = () => (!('Notification' in window) ? 'Баннеры внутри приложения' : Notification.permission === 'granted' ? 'Разрешены в системе' : Notification.permission === 'denied' ? 'Запрещены в настройках браузера — только баннеры' : 'Нужно разрешение системы');
function notifSettingsView() {
  const s = S.ns || {}, days = s.days || [];
  const tg = (on, act) => `<button class="toggle ${on ? 'on' : ''}" onclick="${act}"></button>`;
  const hasInst = S.installments.some((i) => i.status === 'Активна');
  return `${navbar('Уведомления')}<div class="sec">
    <div class="sec-h" style="margin-top:0"><h3>Каналы</h3></div>
    <div class="list">
      <div class="li">${I('bell', 20, 1.7)}<div class="grow"><div class="t">Push-уведомления</div><div class="s">${s.push ? permText() : 'Выключены'}</div></div>${tg(s.push, 'togglePush()')}</div>
      <div class="li">${I('chat', 20, 1.7)}<div class="grow"><div class="t">SMS о платежах</div><div class="s">Дублируем напоминания на ${esc(S.me.phone)}</div></div>${tg(s.sms, `saveNs({sms:${!s.sms}})`)}</div>
    </div>
    <div class="sec-h"><h3>Напоминания о платежах</h3></div>
    <div class="card">
      <div class="chips">${[[3, 'За 3 дня'], [1, 'За 1 день'], [0, 'В день платежа']].map(([d, l]) => `<button class="chip soft ${days.includes(d) ? 'on' : ''}" onclick="saveNs({days:${JSON.stringify(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}})">${days.includes(d) ? I('check', 13, 2.6) : ''}${l}</button>`).join('')}</div>
      <div class="lbl" style="margin-top:14px">Время напоминаний</div>
      <div class="chips row4" style="grid-template-columns:repeat(4,1fr)">${['09:00', '10:00', '12:00', '18:00'].map((t) => `<button class="chip ${s.time === t ? 'on' : ''}" onclick="saveNs({time:'${t}'})">${t}</button>`).join('')}</div>
      <div class="subtitle" style="margin-top:10px">${days.length ? `Напомним ${days.map((d) => (d ? `за ${d} ${dayWord(d)}` : 'в день платежа')).join(', ')} в ${s.time} по Бишкеку` : 'Напоминания выключены — следите за графиком сами'}</div>
    </div>
    <div class="list">
      <div class="li">${I('card', 20, 1.7)}<div class="grow"><div class="t">Автосписания и платежи</div><div class="s">Чек после каждого списания</div></div>${tg(s.autopay, `saveNs({autopay:${!s.autopay}})`)}</div>
      <div class="li">${I('bag', 20, 1.7)}<div class="grow"><div class="t">Статус заявок</div><div class="s">Одобрение, отказ, подписание</div></div>${tg(s.status, `saveNs({status:${!s.status}})`)}</div>
      <div class="li">${I('percent', 20, 1.7)}<div class="grow"><div class="t">Акции и предложения</div><div class="s">Не чаще раза в неделю</div></div>${tg(s.promo, `saveNs({promo:${!s.promo}})`)}</div>
    </div>
    <div class="card"><div style="display:flex;gap:12px;align-items:center">${nIcon('reminder', 20)}<div style="flex:1"><div style="font-weight:600">Календарь телефона</div><div class="subtitle">Все даты платежей с напоминаниями за 3 и за 1 день</div></div></div>
      <button class="btn btn-outline" style="margin-top:12px;height:42px" onclick="downloadIcs()" ${hasInst ? '' : 'disabled'}>${I('calendar', 18, 1.9)}Добавить график в календарь</button></div>
    <div class="card demo-card"><div style="font-weight:600;display:flex;gap:8px;align-items:center">${I('info', 18, 1.9)}Проверить напоминания</div>
      ${S.simDate ? `<div class="sim-chip">${I('calendar', 14, 2)}Демо-дата: ${dLong(S.simDate)}<button onclick="S.simDate=null;render()">Сбросить</button></div>` : ''}
      <div class="subtitle" style="margin:4px 0 12px">Демонстрация: система отработает так, как будто до ближайшего платежа осталось N дней${hasInst ? '' : '. Сначала оформите рассрочку'}</div>
      <div class="demo-grid">${[['remind3', 'За 3 дня'], ['remind1', 'За 1 день'], ['due', 'День платежа'], ['overdue', 'Просрочка']].map(([k, l]) => `<button class="btn btn-ghost btn-sm" ${hasInst ? '' : 'disabled'} onclick="simulate('${k}')">${l}</button>`).join('')}</div></div>
  </div>`;
}
function simulate(sc) {
  act(async () => {
    const r = await API.post('/notifications/simulate', { scenario: sc });
    const total = Object.values(r.created).reduce((a, b) => a + b, 0);
    S.simDate = r.date;
    S.installments = await API.get('/installments');
    await loadNotifs(true);
    if (!total) toast(sc.startsWith('remind') ? 'Уже отправлено или выключено в настройках' : 'Нет новых уведомлений для этого сценария');
  });
}

/* ---------- экспорт в календарь (.ics) ---------- */
function downloadIcs() {
  const icsEsc = (t) => String(t).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = [];
  S.installments.filter((i) => i.status === 'Активна').forEach((i) => i.schedule.filter((p) => !p.paid).forEach((p) => {
    const d = p.due_date.replace(/-/g, ''), nx = new Date(p.due_date + 'T00:00:00'); nx.setDate(nx.getDate() + 1);
    const d2 = `${nx.getFullYear()}${String(nx.getMonth() + 1).padStart(2, '0')}${String(nx.getDate()).padStart(2, '0')}`;
    const title = `Bereke: платёж ${fmt(p.amount)}`, desc = `Договор ${i.number}, ${i.device}. Платёж ${p.number} из ${i.months_total}.${i.auto_pay ? ' Автосписание с карты ' + S.me.card + '.' : ''}`;
    ev.push(['BEGIN:VEVENT', `UID:bereke-${i.number}-${p.number}@bereke.kg`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`,
      `SUMMARY:${icsEsc(title)}`, `DESCRIPTION:${icsEsc(desc)}`,
      'BEGIN:VALARM', 'TRIGGER:-P3D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Через 3 дня ' + title)}`, 'END:VALARM',
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Завтра ' + title)}`, 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  }));
  if (!ev.length) return toast('Нет предстоящих платежей', true);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bereke//Payments//RU', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Bereke — платежи', ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); a.download = 'bereke-platezhi.ics';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(`В календарь добавлено платежей: ${ev.length}`);
}

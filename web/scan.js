/* Сканер QR (кнопка в центре нижнего меню): выдача товара по одноразовому QR продавца и QR на ценниках.
   Камера → BarcodeDetector (Android/Chrome) или jsQR (остальные браузеры). Без камеры — фото QR или 6 цифр под кодом. */
let scanStream = null, scanTimer = null, jsqrLoading = null;

function openScanner() { stopCamera(); go(() => { S.scan = { manual: false, err: '', busy: false }; S.act = null; }); setTimeout(startCamera, 60); }
function closeScanner() { stopCamera(); go(() => { S.scan = null; }); }
function stopCamera() { clearTimeout(scanTimer); scanTimer = null; if (scanStream) { scanStream.getTracks().forEach((t) => t.stop()); scanStream = null; } }
function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  return (jsqrLoading = jsqrLoading || new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/jsQR.js'; sc.onload = () => res(window.jsQR); sc.onerror = rej; document.head.appendChild(sc); }));
}
async function decodeFrame(source, w, h) {
  if ('BarcodeDetector' in window) {
    try { const d = new BarcodeDetector({ formats: ['qr_code'] }), r = await d.detect(source); if (r.length) return r[0].rawValue; return null; } catch { /* нет поддержки qr_code — jsQR */ }
  }
  const jsQR = await loadJsQR(), c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0, w, h);
  const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
  return r ? r.data : null;
}
async function startCamera() {
  const v = $('scanVideo'); if (!v || !S.scan) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return scanNoCamera('Камера недоступна в этом браузере');
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (!S.scan || !$('scanVideo')) return stopCamera();
    v.srcObject = scanStream; await v.play();
    $('scanBox').classList.add('live');
    const tick = async () => {
      if (!scanStream || !S.scan) return;
      try { if (v.videoWidth) { const r = await decodeFrame(v, Math.min(640, v.videoWidth), Math.round(Math.min(640, v.videoWidth) * v.videoHeight / v.videoWidth)); if (r) { stopCamera(); return handleQr(r); } } } catch { /* пропускаем кадр */ }
      scanTimer = setTimeout(tick, 220);
    };
    tick();
  } catch (e) { scanNoCamera(e && e.name === 'NotAllowedError' ? 'Нет доступа к камере — разрешите его в настройках браузера' : 'Камера не найдена'); }
}
function scanNoCamera(msg) { if (!S.scan) return; S.scan.err = msg; S.scan.manual = true; render(); }
function scanPhoto(input) {
  const f = input.files[0]; if (!f) return; const img = new Image();
  img.onload = async () => { const k = Math.min(1, 1000 / Math.max(img.width, img.height)), r = await decodeFrame(img, Math.round(img.width * k), Math.round(img.height * k)).catch(() => null); URL.revokeObjectURL(img.src); r ? handleQr(r) : toast('QR на фото не найден — сфотографируйте ближе и ровнее', true); };
  img.src = URL.createObjectURL(f);
}
function scanCode() {
  const c = ($('scanCode') || {}).value || ''; if (!/^\d{6}$/.test(c)) return toast('Введите 6 цифр под QR-кодом продавца', true);
  openAct({ code: c });
}
function handleQr(text) {
  const t = String(text).trim(), prod = t.match(/^bereke:p:(\d+)$/) || t.match(/[#?&]p=(\d+)/);
  if (t.startsWith('BRK1:')) return openAct({ payload: t });
  if (prod) { const id = +prod[1]; if (S.products.some((p) => p.id === id)) { stopCamera(); S.scan = null; S.tab = 'catalog'; return openProduct(id); } }
  toast('Это не QR Bereke. Отсканируйте QR продавца или ценника', true); if (S.scan) setTimeout(startCamera, 1200);
}
function openAct(q) {
  act(async () => {
    try {
      const r = await API.post('/handover/scan', q);
      stopCamera(); S.scan = null; S.act = { ...r, agree: false, geo: null, geoState: 'wait' }; S.flow = false; S.active = null; $('screen').scrollTop = 0;
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => { if (S.act) { S.act.geo = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy) }; S.act.geoState = 'ok'; render(); } },
        () => { if (S.act) { S.act.geoState = 'denied'; render(); } }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
      else S.act.geoState = 'denied';
    } catch (e) { if (S.scan && !S.scan.manual) setTimeout(startCamera, 1500); throw e; }
  });
}
function scannerView() {
  const sc = S.scan;
  return `<div class="scan-screen"><div class="scan-top"><button class="nbtn light" onclick="closeScanner()" aria-label="Закрыть">${I('x', 22, 2)}</button><b>Сканер QR</b><span style="width:36px"></span></div>
    <div class="scan-box ${sc.manual ? 'off' : ''}" id="scanBox"><video id="scanVideo" playsinline muted></video><div class="scan-frame"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div>
      ${sc.manual ? `<div class="scan-off">${I('camera', 30, 1.6)}<span>${esc(sc.err || 'Камера выключена')}</span></div>` : ''}</div>
    <div class="scan-hint">Наведите камеру на QR-код, который покажет продавец при выдаче товара. Так вы подтвердите, что товар у вас в руках.</div>
    <div class="scan-actions">
      <div class="scan-code"><input class="input num" id="scanCode" inputmode="numeric" maxlength="6" placeholder="6 цифр под QR" oninput="this.value=this.value.replace(/\\D/g,'')" onkeydown="if(event.key==='Enter')scanCode()"><button class="btn btn-primary" onclick="scanCode()">OK</button></div>
      <label class="btn btn-ghost scan-photo">${I('upload', 18, 1.8)}Распознать с фото<input type="file" accept="image/*" class="hidden" onchange="scanPhoto(this)"></label>
      <div class="scan-note">QR на ценнике в магазине откроет карточку товара с рассрочкой</div></div></div>`;
}

/* ---------- акт приёма-передачи ---------- */
function actView() {
  const r = S.act, a = r.application, p = S.products.find((x) => x.id === a.product_id), L = a.lender || { name: '—' };
  return `${navbar('Получение товара', { backBtn: false, right: `<button class="nbtn txt" onclick="go(()=>{S.act=null})">Отмена</button>` })}<div class="sec">
    <div class="act-hero">${I('shield', 22, 1.8)}<div><b>QR продавца подтверждён</b><div class="s">Проверьте товар и подпишите акт. Рассрочка начнётся только после вашей подписи. Время на проверку — до ${new Date(r.expires_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}.</div></div></div>
    <div class="card order"><div class="th">${p ? Art.render({ ...tinted(p, a.color), _v: a.storage }, 44, 'back', 42) : ''}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(p ? title(p) : a.device)} ${esc(a.storage)}</div><div class="subtitle">${esc(a.color)} · договор ${esc(a.number)}</div></div></div>
    <div class="list kvlist">
      <div class="li"><span class="grow muted">${r.is_imei ? 'IMEI' : 'Серийный номер'}</span><b class="num">${esc(r.imei)}</b></div>
      <div class="li"><span class="grow muted">Продавец</span><b>${esc(a.seller ? a.seller.name : '—')}</b></div>
      <div class="li"><span class="grow muted">Кредитор</span><b>${esc(L.name)}</b></div>
      <div class="li"><span class="grow muted">Стоимость</span><b class="num">${fmt(a.price)}</b></div>
      ${a.down_amount ? `<div class="li"><span class="grow muted">Первый взнос продавцу</span><b class="num">${fmt(a.down_amount)}</b></div>` : ''}
      <div class="li"><span class="grow muted">Платёж</span><b class="num">${fmt(a.monthly)} × ${a.months} мес</b></div>
    </div>
    ${r.is_imei ? `<div class="tdk-note">${I('info', 18, 1.8)}<span>Сверьте IMEI: наберите <b>*#06#</b> на полученном телефоне или посмотрите на коробке. Если номер не совпадает — не подписывайте акт.</span></div>` : ''}
    <details class="act-text"><summary>${I('doc', 16, 2)}Полный текст акта</summary><p>${esc(r.act_text)}</p></details>
    <div class="geo-row ${r.geoState}">${I(r.geoState === 'ok' ? 'check' : 'info', 14, 2)}${r.geoState === 'ok' ? `Местоположение зафиксировано (±${r.geo.accuracy} м)` : r.geoState === 'denied' ? 'Местоположение не передано — акт будет подписан без него' : 'Определяем местоположение…'}</div>
    <label class="check" style="margin:6px 0 14px"><input type="checkbox" ${r.agree ? 'checked' : ''} onchange="S.act.agree=this.checked"><span class="box">${I('check', 12, 3)}</span>
      <span>Товар получил, проверил комплектность, внешний вид и работу. ${r.is_imei ? 'IMEI совпадает. ' : ''}Претензий к продавцу не имею.</span></label>
    <div class="card sms-card"><div class="h">Код из SMS для подписи акта</div><div class="s">Отправлен на ${esc(r.phone)}</div>${otpBoxes('otpAct', r.dev_code || '')}</div>
    <button class="btn btn-primary" onclick="confirmAct()">Подтвердить получение</button>
    <div class="secure">${I('lock', 14, 2)}Простая электронная подпись · время, место и устройство сохраняются в акте</div></div>`;
}
function confirmAct() {
  const r = S.act, code = otpVal('otpAct');
  if (!r.agree) return toast('Отметьте, что товар получен и проверен', true);
  if (code.length < 4) return toast('Введите 4 цифры из SMS', true);
  act(async () => {
    const inst = await API.post(`/handover/${r.handover_id}/confirm`, { code, agree: true, geo: r.geo });
    S.act = null; S.application = null; await loadUser(); S.tab = 'payments'; S.instId = inst.id; $('screen').scrollTop = 0;
    toast('Товар получен — рассрочка активна');
  });
}

/* ---------- договор подписан, ждём выдачи ---------- */
function awaitingView(a) {
  const shut = a.seller && a.seller.active === false, p = S.products.find((x) => x.id === a.product_id), left = Math.max(0, Date.parse(a.handover_deadline) - Date.now()), h = Math.floor(left / 3600e3), m = Math.floor(left % 3600e3 / 60e3);
  return `${navbar('Получение товара', { sub: a.number })}<div class="sec">
    <div class="await-hero"><div class="ic">${I('bag', 28, 1.8)}</div><h2>Договор подписан</h2><p>Заберите товар в магазине — рассрочка начнётся только после того, как вы его получите</p>
      <div class="timer num">${h} ч ${String(m).padStart(2, '0')} мин</div><div class="s">осталось, потом договор отменится сам</div></div>
    <div class="card order"><div class="th">${p ? Art.render({ ...tinted(p, a.color), _v: a.storage }, 44, 'back', 42) : ''}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(p ? title(p) : a.device)} ${esc(a.storage)}</div><div class="subtitle">${esc(a.color)} · ${a.lender ? esc(a.lender.name) + ' · ' : ''}${fmt(a.monthly)}/мес</div></div></div>
    ${a.seller ? sellerBlock(a.seller) : ''}
    ${shut ? `<div class="tdk-note limit-note">${I('info', 18, 1.8)}<span><b>Магазин временно приостановлен.</b> Не вносите первый взнос. От покупки можно отказаться бесплатно, либо договор отменится сам, когда выйдет время.</span></div>` : `<div class="steps-v"><div><b>1</b><span>Приходите в магазин${a.down_amount ? ` и внесите первый взнос ${fmt(a.down_amount)}` : ''}</span></div><div><b>2</b><span>Продавец проверит товар с вами и покажет QR-код</span></div><div><b>3</b><span>Нажмите «Сканер» в центре нижнего меню, отсканируйте QR и подпишите акт</span></div></div>
    <button class="btn btn-primary" onclick="openScanner()">${I('qr', 20, 2)}Открыть сканер</button>`}
    <button class="btn btn-ghost" style="margin-top:10px" onclick="cancelAwaiting()">Отказаться от покупки</button>
    <button class="btn btn-ghost" style="margin-top:10px" onclick="openOrders('active')">${I('bag', 18, 1.8)}Все мои заказы</button>
    <div class="secure">${I('shield', 14, 2)}Пока товар не выдан, долга нет и деньги продавцу не перечисляются</div></div>`;
}
function cancelAwaiting() {
  if (!confirm('Отказаться от покупки? Договор будет отменён, платить ничего не нужно.')) return;
  act(async () => { await API.post(`/applications/${S.application.id}/cancel`); S.application = null; S.flow = false; await loadUser(); toast('Покупка отменена'); });
}

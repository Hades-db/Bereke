<p align="center"><img src="banner.png" width="100%"></p>

<div align="center">
  
# 🎯 About the Project

</div>

**bereke** eliminates complex paperwork and hidden fees when purchasing smartphones on installment plans:
- **Customers** browse the smartphone catalog, customize installment terms (3, 6, 12, or 24 months) and down payments via an interactive slider, complete digital KYC verification (ID card/passport + selfie), and receive instant scoring decisions.
- **Business (Admin Panel / CRM)** manages the smartphone catalog and installment limits, reviews applications (when manual moderation is required), and monitors sales analytics and portfolio health (NPL).

---

<div align="center">
  
# 🛠️ Tech Stack

</div>

| Layer | Technologies | Purpose |
| :--- | :--- | :--- |
| **Mobile App** | Flutter (Dart), Riverpod, GoRouter | Cross-platform client app for iOS & Android |
| **Admin / CRM** | React / Next.js | Web dashboard for moderation and analytics |
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2 | Business logic, scoring integration, schedule calculation |
| **Database** | PostgreSQL 16, SQLAlchemy 2.0, Alembic | ACID-compliant storage for contracts, schedules, and transactions |
| **Cache & Queue** | Redis, Celery / Taskiq | OTP codes, payment reminders, recurring billing tasks |
| **Object Storage** | MinIO (S3) | Encrypted storage for KYC documents and product images |
| **Integrations (KG)** | Nikita.kg / SMSPro.kg, PayBox / Elcard | SMS OTP verification and recurring card acquiring |

---

<div align="center">
  
## 📁 Planned Repository Structure

</div>

```text
bereke/
├── mobile/          # Flutter mobile application (iOS / Android)
├── backend/         # FastAPI backend and REST API
├── admin/           # Admin panel / CRM web interface
├── docs/            # Technical specifications, DB schemas, and API docs
├── .gitignore       # Git ignore rules
├── LICENSE          # Proprietary license (All Rights Reserved)
└── README.md        # Project documentation
```


---

## 🚀 MVP (запуск локально)

Рабочий MVP: FastAPI + SQLite (через `DATABASE_URL` переключается на PostgreSQL), веб-клиент (мобильный вид) и CRM-админка.
Сейчас фактическая структура: `backend/` (API + бизнес-логика + тесты) и `web/` (клиент `index.html` и CRM `admin.html`); Flutter-приложение и Next.js-админка из плана — следующий этап.

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

- Клиент (PWA, ставится на телефон/ПК как приложение): http://localhost:8000/ — заставка, онбординг, вход по паролю или SMS; демо-клиент `+996 777 123 456` / `Bereke2026` (в dev-режиме SMS-коды возвращаются API и подставляются сами)
- Кабинет продавца (CRM магазина): http://localhost:8000/admin — вход по SMS-коду на телефон магазина; демо: `+996 555 100 101` (Ай-Стор Бишкек), `…102` (Мобайл Плюс), `…103` (Электро Сити), `…106` (Алтын Зергер), `…110` (заблокированный магазин)
- Панель владельца: http://localhost:8000/owner — `+996 700 000 000` / `Owner2026` + код из SMS (дашборд, отчёты, пользователи, продавцы, операции, выплаты)
- Swagger: http://localhost:8000/docs
- Тесты: `cd backend && python -m pytest`

**Реализовано:** заставка с анимацией и онбординг; вход по паролю (PBKDF2, блокировка после 5 ошибок на 5 минут) или SMS-коду; регистрация и восстановление пароля через SMS; код быстрого входа (PIN) с имитацией Face ID и экраном блокировки; уведомления и напоминания о платежах (за 3/1 день, в день платежа — автосписание, просрочка на 1/3/7 день, события договора), баннеры как push и системные уведомления PWA, настройки каналов и времени, экспорт графика в календарь (.ics), рассылка из CRM на любую дату; оплата картой в приложении (ближайший платёж, несколько платежей, полное погашение) с 3-D Secure, чеком (PNG) и историей платежей, привязка карт (Элкарт/Visa/Mastercard/МИР, проверка Луна и срока), выбор основной карты для автосписания; каталог по 10 категориям (смартфоны, ноутбуки, планшеты, ТВ, аудио, часы, бытовая техника, консоли, ювелирные украшения, золото и мерные слитки НБКР) с поиском, брендами и вариантами (память/диагональ/размер/вес; у слитков — своя цена для каждого веса), калькулятор (3/6/12/24 мес, взнос до 50%, наценка 12% на 24 мес),
KYC-загрузка (обе стороны ID-карты + селфи с документом, ПИН), анкета, правило-скоринг (одобрить / ручная проверка / отказ), подписание по SMS,
график платежей, платёж / досрочное погашение / автоплатёж; кабинет продавца (`web/admin.html`, API `backend/app/seller.py`): дашборд магазина (продажи, оборот, средний чек, товары на витрине, топ товаров, последние продажи, оборот по месяцам) и каталог (добавить, скрыть/показать, удалить — удалённый товар остаётся в истории продаж); комиссия и выплаты Bereke продавцу не показываются.

**Миграции:** схема БД изменилась (категории, варианты и цены вариантов, цвета, оборотная сторона ID, ПИН) — для локальной SQLite удалите `backend/bereke.db` перед запуском; в продакшене нужны Alembic-миграции.

**Напоминания:** ежедневная задача `generate_reminders()` (`backend/app/notify.py`) сейчас выполняется при старте сервера, при открытии ленты клиентом и из CRM; в продакшене — планировщик (Celery beat / cron) в 10:00, push через FCM/APNs.

**Покупатель (новый порядок):** регистрация в 5 шагов — телефон, код из SMS, личные данные (ФИО, ПИН с автоматической датой рождения, номер ID-карты, город и адрес), контакты семьи (минимум 2, до 4) и пароль с согласием на запросы через Түндүк; после регистрации — вход по номеру и паролю. После первого входа — идентификация: обе стороны ID-карты и селфи, затем проверка через Түндүк (ГРС: паспорт и прописка, Соцфонд: место работы и доход, ИБ «Ишеним»: кредитная история) — `backend/app/tunduk.py`, сейчас эмуляция до подключения шлюза. В каталоге у товара указан продавец (магазин, юрлицо, ИНН, адрес). Оформление: данные подставляются из профиля и Түндүк, покупатель указывает контактное лицо и кем оно приходится (из семьи или другое), делает селфи с ID-картой; заявка уходит 6 кредиторам (банки, МФК, МКК — `backend/app/lenders.py`, названия вымышленные), каждый решает по своим лимитам и предлагает свою наценку; покупатель видит одобрения и отказы с причинами и сам выбирает, с кем подписать договор.

**Роли:** `client` — покупатель, `seller` — магазин-партнёр (кабинет продавца), `owner` — владелец Bereke. Модерация заявок, напоминания и лимиты клиентов — в панели владельца.

**Панель владельца (`web/owner.html`):** роль `owner`, вход по паролю и коду из SMS (восстановление пароля по SMS для владельца отключено). Дашборд за период (7/30/90 дней, 12 месяцев, всё время) со сравнением с прошлым периодом: оборот (GMV), выручка Bereke (комиссия продавцов + полученная наценка), поступления от клиентов, выплаты продавцам, портфель, просрочка по срокам, продажи по категориям, лучшие продавцы, лента операций; отчёты по месяцам, продавцам, категориям, должникам и срокам с выгрузкой в CSV (Excel); заявки на ручной проверке (одобрить/отклонить); рассылка напоминаний и платежи на 14 дней; пользователи (поиск, фильтры, карточка, лимит, блокировка доступа); продавцы (реквизиты, комиссия, статус: товары неактивных продавцов скрываются с витрины), выплаты продавцам; все операции; сотрудники. Отчёты считаются из `/api/owner/dataset` (`backend/app/owner.py`). Модель денег: клиент платит первоначальный взнос продавцу, Bereke перечисляет продавцу цену − взнос − комиссия и получает от клиента платежи по графику.

**Демо-история:** при первом запуске в пустую базу загружается год работы бизнеса из `web/demo-history.json` (10 продавцов, ~280 клиентов, 290 заявок с платежами, просрочками, досрочными погашениями и выплатами; генератор — `backend/tools/gen_history.py`, даты относительно текущего дня). Записи помечены `demo` — в панели владельца переключатель «Только реальные» показывает лишь операции из приложения. Отключить загрузку: `BEREKE_DEMO_HISTORY=0`.

**Карты:** номер и CVV не сохраняются — только токен, последние 4 цифры и срок (PCI DSS). Тестовые карты: `4111 1111 1111 1111` — успешно, `4000 0000 0000 0002` — отказ «Недостаточно средств». В продакшене форма ввода карты и 3-D Secure — у эквайера (PayBox / Элкарт / MBank).

**Заглушки (нужны для продакшена):** реальная отправка SMS (Nikita.kg/SMSPro.kg) — `create_otp`; списание с карты (PayBox/Элкарт) — `pay_one`;
хранение KYC в MinIO/S3 и шифрование (сейчас — локальная папка `uploads/`); Alembic-миграции; Redis/Celery для напоминаний; `BEREKE_DEV=0` отключает выдачу dev-кодов.

### Демо без сервера (для презентации)

Демо-клиент: `+996 777 123 456` / пароль `Bereke2026`. PIN-код быстрого входа хранится только как хеш в `localStorage` браузера; в нативном приложении — в Keychain/Keystore, а Face ID — через системную биометрию.


Папка `web/` — полностью статическая. Если бэкенд недоступен, приложение само переходит в **демо-режим**: API эмулируется в браузере (`web/mock.js`, данные в localStorage, SMS-код `4829`, подпись `7319`, сотрудник CRM `+996 555 000 000`).
Достаточно выложить `web/` на любой статический хостинг (GitHub Pages, Netlify) или открыть локально:

```bash
cd web && python3 -m http.server 8001   # http://localhost:8001 и /admin.html
```

Кроссплатформенность: адаптивный PWA (манифест + service worker) работает на iOS, Android и десктопе; нативные Flutter-клиенты — следующий этап поверх того же REST API.

### Публикация на GitHub Pages

1. Смержите ветку в `main`.
2. В репозитории: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Workflow `.github/workflows/pages.yml` выкладывает папку `web/` при каждом пуше в `main` (или вручную: Actions → *Deploy demo to GitHub Pages* → Run workflow).

Приложение будет доступно по адресу `https://<owner>.github.io/<repo>/` (CRM — `/admin.html`). Все пути относительные, поэтому работает в подкаталоге; на Pages бэкенда нет, поэтому автоматически включается демо-режим.

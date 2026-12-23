from datetime import datetime, date, timezone
from sqlalchemy import String, Integer, Float, Boolean, DateTime, Date, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


now = utcnow
DEFAULT_LIMIT = 150000  # лимит рассрочки нового покупателя, сом


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120), default="")
    role: Mapped[str] = mapped_column(String(10), default="client")  # client | seller (только кабинет магазина)
    credit_limit: Mapped[int] = mapped_column(Integer, default=DEFAULT_LIMIT)
    kyc_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    kyc_selfie: Mapped[str | None] = mapped_column(String(255), nullable=True)
    kyc_id_back: Mapped[str | None] = mapped_column(String(255), nullable=True)
    pin: Mapped[str | None] = mapped_column(String(14), nullable=True)  # персональный идентификационный номер КР
    passport: Mapped[str | None] = mapped_column(String(12), nullable=True)  # номер ID-карты, например ID1234567
    city: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(String(160), default="")  # адрес проживания
    contacts: Mapped[list] = mapped_column(JSON, default=list)  # контакты семьи: [{"relation", "name", "phone"}]
    kyc_verified: Mapped[bool] = mapped_column(Boolean, default=False)  # идентификация пройдена (документы + Түндүк)
    tunduk: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # ответ Түндүк: прописка, Соцфонд, кредитная история
    kyc_selfie_doc: Mapped[str | None] = mapped_column(String(255), nullable=True)  # селфи с документом при оформлении
    selfie_doc_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    card: Mapped[str] = mapped_column(String(60), default="Элкарт •••• 4821")
    password_hash: Mapped[str | None] = mapped_column(String(200), nullable=True)
    failed_logins: Mapped[int] = mapped_column(Integer, default=0)
    notify_settings: Mapped[dict] = mapped_column(JSON, default=dict)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    blocked: Mapped[bool] = mapped_column(Boolean, default=False)  # новые покупки и кабинет магазина закрыты; войти и платить по договорам можно
    demo: Mapped[bool] = mapped_column(Boolean, default=False)  # запись из демо-истории (web/demo-history.json)
    # доступ в кабинет магазина даёт seller_id, а не role: сотрудник магазина может одновременно быть покупателем с тем же номером
    seller_id: Mapped[int | None] = mapped_column(ForeignKey("sellers.id"), nullable=True)
    seller_role: Mapped[str | None] = mapped_column(String(10), nullable=True)  # owner | manager | cashier
    staff_name: Mapped[str] = mapped_column(String(80), default="")  # имя сотрудника, указанное магазином (ФИО покупателя магазину не видно)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Session(Base):
    __tablename__ = "sessions"
    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Otp(Base):
    __tablename__ = "otps"
    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), index=True)
    purpose: Mapped[str] = mapped_column(String(40))
    code: Mapped[str] = mapped_column(String(8))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Seller(Base):
    """Продавец (магазин-партнёр): продаёт товары в рассрочку, Bereke платит ему цену за вычетом взноса и комиссии."""
    __tablename__ = "sellers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    legal_name: Mapped[str] = mapped_column(String(120), default="")
    inn: Mapped[str] = mapped_column(String(14), default="")
    address: Mapped[str] = mapped_column(String(160), default="")
    phone: Mapped[str] = mapped_column(String(20), default="")
    contact: Mapped[str] = mapped_column(String(80), default="")
    bank: Mapped[str] = mapped_column(String(40), default="")
    account: Mapped[str] = mapped_column(String(34), default="")
    commission_pct: Mapped[float] = mapped_column(Float, default=5.0)
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending | active | blocked
    kind: Mapped[str] = mapped_column(String(10), default="")  # ИП | ОсОО
    head: Mapped[str] = mapped_column(String(80), default="")  # руководитель, подписавший партнёрский договор
    hours: Mapped[str] = mapped_column(String(40), default="")  # часы работы для покупателей
    docs: Mapped[dict] = mapped_column(JSON, default=dict)  # {"reg", "id", "store"} — файлы, приложенные к заявке
    applied_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # заявка подана через кабинет
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Payout(Base):
    """Выплата продавцу (банковский перевод по реквизитам)."""
    __tablename__ = "payouts"
    id: Mapped[int] = mapped_column(primary_key=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("sellers.id"), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    reference: Mapped[str] = mapped_column(String(20), default="")
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    category: Mapped[str] = mapped_column(String(20), default="phones", index=True)
    brand: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(80))
    price: Mapped[int] = mapped_column(Integer)
    color_name: Mapped[str] = mapped_column(String(40))
    color_hex: Mapped[str] = mapped_column(String(9))
    storages: Mapped[list] = mapped_column(JSON)  # варианты товара (память, диагональ, объём ...)
    option_label: Mapped[str] = mapped_column(String(30), default="Память")
    option_step: Mapped[int] = mapped_column(Integer, default=10000)  # доплата за каждый следующий вариант
    option_prices: Mapped[list] = mapped_column(JSON, default=list)  # точная цена каждого варианта (слитки по весу)
    colors: Mapped[list] = mapped_column(JSON, default=list)  # [{"name": .., "hex": ..}]
    description: Mapped[str] = mapped_column(String(1500), default="")
    photos: Mapped[list] = mapped_column(JSON, default=list)  # адреса фото (media/...), первое — главное
    stocks: Mapped[list] = mapped_column(JSON, default=list)  # остаток каждого варианта; null — не отслеживается
    popular: Mapped[int] = mapped_column(Integer, default=5)
    seller_id: Mapped[int | None] = mapped_column(ForeignKey("sellers.id"), nullable=True, index=True)
    seller: Mapped["Seller | None"] = relationship()
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)  # удалён продавцом: скрыт везде, остаётся в истории продаж
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Application(Base):
    __tablename__ = "applications"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(20), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    device: Mapped[str] = mapped_column(String(120))
    storage: Mapped[str] = mapped_column(String(20))
    color: Mapped[str] = mapped_column(String(40), default="")
    price: Mapped[int] = mapped_column(Integer)
    months: Mapped[int] = mapped_column(Integer)
    down_pct: Mapped[int] = mapped_column(Integer)
    down_amount: Mapped[int] = mapped_column(Integer)
    monthly: Mapped[float] = mapped_column(Float)
    overpayment: Mapped[float] = mapped_column(Float)
    total: Mapped[float] = mapped_column(Float)
    employer: Mapped[str] = mapped_column(String(200), default="")
    income: Mapped[int] = mapped_column(Integer, default=0)
    contact: Mapped[str] = mapped_column(String(200), default="")
    score: Mapped[int] = mapped_column(Integer, default=0)
    score_note: Mapped[str] = mapped_column(String(255), default="")
    # new | review | approved | rejected | signed
    status: Mapped[str] = mapped_column(String(12), default="new")  # offers — ждёт выбора кредитора; approved — выбран, ждёт подписи
    contact_info: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # контактное лицо по заявке {"relation", "name", "phone"}
    offers: Mapped[list] = mapped_column(JSON, default=list)  # ответы банков и МКК
    lender: Mapped[str | None] = mapped_column(String(20), nullable=True)  # выбранный кредитор
    handover_deadline: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # договор подписан — товар нужно выдать до
    handed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # акт приёма-передачи подписан покупателем
    seller_id: Mapped[int | None] = mapped_column(ForeignKey("sellers.id"), nullable=True, index=True)
    commission_pct: Mapped[float] = mapped_column(Float, default=0.0)  # комиссия продавца на момент сделки
    reserved: Mapped[bool] = mapped_column(Boolean, default=False)  # единица товара снята с остатка под этот заказ
    handed_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # сотрудник, выдавший товар
    handed_by: Mapped[str] = mapped_column(String(80), default="")
    payout_id: Mapped[int | None] = mapped_column(ForeignKey("payouts.id"), nullable=True)  # каким переводом оплачен продавцу
    demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    returns: Mapped[list["ReturnRequest"]] = relationship(order_by="ReturnRequest.id")
    user: Mapped[User] = relationship()
    product: Mapped[Product] = relationship()
    installment: Mapped["Installment | None"] = relationship(back_populates="application", uselist=False)


class Installment(Base):
    __tablename__ = "installments"
    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(12), default="active")  # active | closed | returned
    auto_pay: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    application: Mapped[Application] = relationship(back_populates="installment")
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="installment", order_by="Payment.number", cascade="all, delete-orphan"
    )


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    installment_id: Mapped[int] = mapped_column(ForeignKey("installments.id"))
    number: Mapped[int] = mapped_column(Integer)
    due_date: Mapped[date] = mapped_column(Date)
    amount: Mapped[int] = mapped_column(Integer)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    penalty: Mapped[int] = mapped_column(Integer, default=0)  # уплаченная неустойка; у неоплаченного платежа считается на сегодня
    installment: Mapped[Installment] = relationship(back_populates="payments")


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    # reminder | due | autopay | overdue | paid | closed | contract | status | promo
    kind: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(String(400))
    installment_id: Mapped[int | None] = mapped_column(ForeignKey("installments.id"), nullable=True)
    dedupe_key: Mapped[str | None] = mapped_column(String(80), unique=True, nullable=True)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    sms: Mapped[bool] = mapped_column(Boolean, default=False)  # продублировано по SMS
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Card(Base):
    """Привязанная карта. Номер и CVV не храним (PCI DSS): только токен эквайера, последние 4 цифры и срок."""
    __tablename__ = "cards"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    brand: Mapped[str] = mapped_column(String(16))  # elcart | visa | mastercard | mir | unionpay | card
    bank: Mapped[str] = mapped_column(String(40), default="")
    last4: Mapped[str] = mapped_column(String(4))
    holder: Mapped[str] = mapped_column(String(60), default="")
    exp_month: Mapped[int] = mapped_column(Integer)
    exp_year: Mapped[int] = mapped_column(Integer)
    token: Mapped[str] = mapped_column(String(64))
    saved: Mapped[bool] = mapped_column(Boolean, default=True)  # False — разовая карта, не показываем в списке
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Transaction(Base):
    __tablename__ = "transactions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    installment_id: Mapped[int] = mapped_column(ForeignKey("installments.id"))
    card_id: Mapped[int | None] = mapped_column(ForeignKey("cards.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(12))  # payment | early | autopay
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | success | declined | canceled
    amount: Mapped[int] = mapped_column(Integer)
    payment_numbers: Mapped[list] = mapped_column(JSON, default=list)
    reason: Mapped[str] = mapped_column(String(160), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    card: Mapped[Card | None] = relationship()
    installment: Mapped[Installment] = relationship()


class Handover(Base):
    """Выдача товара: продавец вводит IMEI/серийный номер и показывает одноразовый QR, покупатель сканирует и подписывает акт."""
    __tablename__ = "handovers"
    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), index=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("sellers.id"))
    staff_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    staff_name: Mapped[str] = mapped_column(String(80), default="")
    imei: Mapped[str] = mapped_column(String(40))
    photo: Mapped[str | None] = mapped_column(String(255), nullable=True)
    token: Mapped[str] = mapped_column(String(40), unique=True, index=True)  # содержимое QR
    code: Mapped[str] = mapped_column(String(6))  # для ручного ввода, если камера недоступна
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | scanned | confirmed | expired
    scanned_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    evidence: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # геолокация, устройство, IP, время
    act_text: Mapped[str] = mapped_column(String(2000), default="")
    act_hash: Mapped[str] = mapped_column(String(64), default="")  # SHA-256 акта и доказательств — нельзя подменить задним числом
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class ReturnRequest(Base):
    """Возврат или обмен: оформляет магазин, подтверждает покупатель кодом из SMS."""
    __tablename__ = "returns"
    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), index=True)
    seller_id: Mapped[int] = mapped_column(ForeignKey("sellers.id"), index=True)
    kind: Mapped[str] = mapped_column(String(10))  # return | exchange
    reason: Mapped[str] = mapped_column(String(20))  # defect | unsuitable | other
    note: Mapped[str] = mapped_column(String(300), default="")
    old_serial: Mapped[str] = mapped_column(String(40), default="")
    new_serial: Mapped[str] = mapped_column(String(40), default="")
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending | confirmed | declined | canceled
    down: Mapped[int] = mapped_column(Integer, default=0)  # первый взнос, который возвращает магазин
    paid: Mapped[int] = mapped_column(Integer, default=0)  # платежи по графику, которые возвращает кредитор
    staff_name: Mapped[str] = mapped_column(String(80), default="")
    deducted_payout_id: Mapped[int | None] = mapped_column(ForeignKey("payouts.id"), nullable=True)  # из какой выплаты удержан возврат
    act_text: Mapped[str] = mapped_column(String(2000), default="")
    act_hash: Mapped[str] = mapped_column(String(64), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

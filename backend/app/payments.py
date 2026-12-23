"""Карты и платежи: проверка номера (Луна), определение платёжной системы, токенизация, списание.

Продакшен: номер карты вводится в форме эквайера (PayBox / Элкарт / MBank), Bereke получает только токен.
Здесь эквайер эмулируется: карты с номером на ...0002 отклоняются («Недостаточно средств»).
"""
import re
import secrets
from datetime import date, datetime, time, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session as DB

from .models import Card, Transaction, Installment, Payment, User, utcnow
from . import notify as N
from .services import penalty

BRANDS = {"elcart": "Элкарт", "visa": "Visa", "mastercard": "Mastercard", "mir": "МИР", "unionpay": "UnionPay", "card": "Карта"}
DECLINES = {"0002": "Недостаточно средств на карте", "0069": "Банк отклонил операцию"}


def luhn_ok(number: str) -> bool:
    digits = [int(d) for d in number][::-1]
    total = sum(d if i % 2 == 0 else (d * 2 - 9 if d * 2 > 9 else d * 2) for i, d in enumerate(digits))
    return total % 10 == 0


def detect_brand(number: str) -> str:
    if number.startswith("9417"):
        return "elcart"
    if re.match(r"^220[0-4]", number):
        return "mir"
    if number.startswith("4"):
        return "visa"
    if re.match(r"^(5[1-5]|2[2-7])", number):
        return "mastercard"
    if number.startswith("62"):
        return "unionpay"
    return "card"


def validate_card(number: str, exp: str, cvv: str) -> tuple[str, int, int]:
    """Возвращает (номер, месяц, год) или бросает ValueError с понятным текстом."""
    num = re.sub(r"\D", "", number or "")
    if not 13 <= len(num) <= 19 or not luhn_ok(num):
        raise ValueError("Проверьте номер карты")
    m = re.match(r"^\s*(\d{2})\s*/\s*(\d{2})\s*$", exp or "")
    if not m or not 1 <= int(m.group(1)) <= 12:
        raise ValueError("Срок действия в формате ММ/ГГ")
    month, year = int(m.group(1)), 2000 + int(m.group(2))
    today = date.today()
    if (year, month) < (today.year, today.month):
        raise ValueError("Срок действия карты истёк")
    if not re.fullmatch(r"\d{3}", cvv or ""):
        raise ValueError("CVV — 3 цифры на обороте карты")
    return num, month, year


def label(c: Card | None) -> str:
    return f"{BRANDS.get(c.brand, 'Карта')} •••• {c.last4}" if c else "карта не привязана"


def card_out(c: Card) -> dict:
    return {"id": c.id, "brand": c.brand, "brand_name": BRANDS.get(c.brand, "Карта"), "bank": c.bank, "last4": c.last4,
            "holder": c.holder, "exp": f"{c.exp_month:02d}/{c.exp_year % 100:02d}", "is_default": c.is_default, "label": label(c)}


def saved_cards(db: DB, user: User) -> list[Card]:
    ensure_cards(db, user)
    return list(db.scalars(select(Card).where(Card.user_id == user.id, Card.saved == True).order_by(Card.is_default.desc(), Card.id)))  # noqa: E712


def ensure_cards(db: DB, user: User):
    """У демо-клиентов сразу есть две карты, как в прежней версии (Элкарт 4821 и Visa MBank 9104)."""
    if db.scalars(select(Card).where(Card.user_id == user.id)).first():
        return
    holder = "CARDHOLDER"
    for brand, bank, last4, mm, yy, default in (("elcart", "Айыл Банк", "4821", 9, 2028, True), ("visa", "MBank", "9104", 3, 2028, False)):
        db.add(Card(user_id=user.id, brand=brand, bank=bank, last4=last4, holder=holder, exp_month=mm, exp_year=yy,
                    token="tok_" + secrets.token_hex(12), is_default=default))
    user.card = "Элкарт •••• 4821"
    db.flush()


def default_card(db: DB, user: User) -> Card | None:
    ensure_cards(db, user)
    return db.scalars(select(Card).where(Card.user_id == user.id, Card.saved == True, Card.is_default == True)).first()  # noqa: E712


def set_default(db: DB, user: User, card: Card | None):
    for c in db.scalars(select(Card).where(Card.user_id == user.id)):
        c.is_default = c is card
    user.card = label(card) if card else "Карта не привязана"


def add_card(db: DB, user: User, number: str, exp: str, cvv: str, holder: str = "", saved: bool = True, make_default: bool = False) -> Card:
    num, month, year = validate_card(number, exp, cvv)
    ensure_cards(db, user)
    brand = detect_brand(num)
    bank = {"elcart": "Элкарт", "mir": "МИР"}.get(brand, "")
    c = Card(user_id=user.id, brand=brand, bank=bank, last4=num[-4:], holder=(holder or "").upper()[:60], exp_month=month, exp_year=year,
             token="tok_" + secrets.token_hex(12), saved=saved)
    db.add(c)
    db.flush()
    if saved and (make_default or not default_card(db, user)):
        set_default(db, user, c)
    return c


def decline_reason(c: Card | None) -> str | None:
    if not c:
        return "Карта не привязана"
    today = date.today()
    if (c.exp_year, c.exp_month) < (today.year, today.month):
        return "Срок действия карты истёк"
    return DECLINES.get(c.last4)


def receipt_number(tx: Transaction) -> str:
    return f"{tx.created_at:%y%m%d}-{tx.id:06d}"


def tx_out(tx: Transaction) -> dict:
    a = tx.installment.application
    base = sum(p.amount for p in tx.installment.payments if p.number in tx.payment_numbers)
    return {"id": tx.id, "number": receipt_number(tx), "kind": tx.kind, "status": tx.status, "reason": tx.reason, "amount": tx.amount, "penalty": max(0, tx.amount - base),
            "created_at": tx.created_at.isoformat() + "Z", "card": card_out(tx.card) if tx.card else None, "contract": a.number,
            "device": a.device, "installment_id": tx.installment_id, "payments": tx.payment_numbers, "months_total": len(tx.installment.payments)}


def settle(db: DB, user: User, inst: Installment, tx: Transaction, payments: list[Payment], today: date | None = None):
    """Проводит успешное списание: отмечает платежи, закрывает договор, отправляет уведомление.
    Неустойка фиксируется на день, когда клиент увидел сумму к оплате, а не на день ответа банка."""
    now, on = utcnow(), today or tx.created_at.replace(tzinfo=timezone.utc).astimezone().date()
    for p in payments:
        p.paid_at, p.penalty = now, penalty(p.amount, p.due_date, on)
    fine = sum(p.penalty for p in payments)
    tx.status = "success"
    if all(p.paid_at for p in inst.payments):
        inst.status = "closed"
    a, left, card = inst.application, N.remaining(inst), label(tx.card)
    if tx.kind == "autopay":
        return
    if inst.status == "closed":
        title = "Рассрочка погашена досрочно" if len(payments) > 1 else "Рассрочка полностью погашена"
        N.notify(db, user, "closed", title, f"Оплачено {N.money(tx.amount)} с карты {card}. Договор {a.number} закрыт" + (f", в сумме неустойка {N.money(fine)}." if fine else " без комиссий и штрафов."), inst.id)
    else:
        nn = next(p for p in inst.payments if not p.paid_at)
        what = f"{len(payments)} {N.plural_days(len(payments)).replace('день', 'платёж').replace('дня', 'платежа').replace('дней', 'платежей')}" if len(payments) > 1 else "Платёж"
        N.notify(db, user, "paid", "Платёж принят", f"{what} на {N.money(tx.amount)} с карты {card} · договор {a.number}. "
                 f"Следующий — {N.money(N.owed(nn))} {N.day_long(nn.due_date)}. Осталось {N.money(left)}.", inst.id)


def autopay_charge(db: DB, user: User, inst: Installment, pay: Payment, today: date) -> tuple[bool, Card | None, str]:
    card = default_card(db, user)
    # одна попытка в день с той же карты: иначе каждый запуск задачи давал бы новый отказ в истории клиента
    day = datetime.combine(date.today(), time()).astimezone(timezone.utc).replace(tzinfo=None)
    for old in db.scalars(select(Transaction).where(Transaction.installment_id == inst.id, Transaction.kind == "autopay", Transaction.status == "declined", Transaction.created_at >= day)):
        if old.payment_numbers == [pay.number] and old.card_id == (card.id if card else None):
            return False, card, old.reason
    tx = Transaction(user_id=user.id, installment_id=inst.id, card_id=card.id if card else None, kind="autopay",
                     amount=N.owed(pay, today), payment_numbers=[pay.number])
    db.add(tx)
    reason = decline_reason(card)
    if reason:
        tx.status, tx.reason = "declined", reason
        db.flush()
        return False, card, reason
    db.flush()
    settle(db, user, inst, tx, [pay], today)
    return True, card, ""

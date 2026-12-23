"""Уведомления и напоминания о платежах.

generate_reminders() — ежедневная задача: напоминания за N дней, автосписание в день платежа,
уведомления о просрочке. Вызывается при запуске, из CRM (рассылка на дату) и при открытии ленты уведомлений.
"""
import logging
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session as DB

from .models import Notification, Installment, Payment, User, utcnow
from .services import penalty

log = logging.getLogger("bereke.notify")

DEFAULT_SETTINGS = {"push": True, "sms": True, "days": [3, 1, 0], "time": "10:00", "autopay": True, "status": True, "promo": False}
PAYMENT_KINDS = {"reminder", "due", "autopay", "autopay_fail", "overdue"}
OVERDUE_STEPS = (1, 3, 7)
MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]


def settings_of(u: User) -> dict:
    return {**DEFAULT_SETTINGS, **(u.notify_settings or {})}


def money(n) -> str:
    return f"{round(n):,}".replace(",", " ") + " сом"


def day_long(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]}"


def plural_days(n: int) -> str:
    n = abs(n)
    return "день" if n % 10 == 1 and n % 100 != 11 else "дня" if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else "дней"


def send_sms(phone: str, text: str):
    # Продакшен: шлюз Nikita.kg / SMSPro.kg. Сейчас — только журнал.
    log.info("SMS → %s: %s", phone, text)


def notify(db: DB, user: User, kind: str, title: str, body: str, inst_id: int | None = None, key: str | None = None) -> Notification | None:
    if key and db.scalars(select(Notification).where(Notification.dedupe_key == key)).first():
        return None
    s = settings_of(user)
    sms = kind in PAYMENT_KINDS and s["sms"]
    n = Notification(user_id=user.id, kind=kind, title=title, body=body, installment_id=inst_id, dedupe_key=key, sms=sms)
    db.add(n)
    if sms:
        send_sms(user.phone, f"Bereke: {title}. {body}")
    return n


def owed(p: Payment, today: date | None = None) -> int:
    """Сколько нужно внести по платежу: сумма по графику и неустойка, если он просрочен."""
    return p.amount + penalty(p.amount, p.due_date, today or date.today())


def remaining(inst: Installment) -> int:
    return sum(p.amount for p in inst.payments if not p.paid_at)


def generate_reminders(db: DB, today: date | None = None, user_id: int | None = None, allow_autopay: bool = True) -> dict:
    """Создаёт напоминания на дату `today` и выполняет автосписания. Повторный запуск ничего не дублирует."""
    today = today or date.today()
    stats = {"reminder": 0, "due": 0, "autopay": 0, "autopay_fail": 0, "overdue": 0}
    q = select(Payment, Installment).join(Installment, Payment.installment_id == Installment.id).where(
        Payment.paid_at.is_(None), Installment.status == "active").order_by(Payment.due_date)
    if user_id:
        q = q.where(Installment.user_id == user_id)
    for pay, inst in db.execute(q).all():
        if pay.paid_at:  # мог быть погашен автосписанием выше в этом же проходе
            continue
        user = db.get(User, inst.user_id)
        s, a = settings_of(user), inst.application
        days = (pay.due_date - today).days
        due, fine = owed(pay, today), owed(pay, today) - pay.amount
        head = f"{money(due)} по договору {a.number}"
        if days > 0:
            if days in s["days"]:
                how = f"Спишем автоматически с карты {user.card}." if inst.auto_pay else "Оплатите в приложении до конца дня платежа."
                if notify(db, user, "reminder", f"Платёж через {days} {plural_days(days)}", f"{head} — {day_long(pay.due_date)}. {how}",
                          inst.id, f"rem:{pay.id}:{days}"):
                    stats["reminder"] += 1
            continue
        if inst.auto_pay and allow_autopay:
            from .payments import autopay_charge, label  # продакшен: рекуррентное списание по токену через эквайринг
            ok, card, reason = autopay_charge(db, user, inst, pay, today)
            if ok:
                left = remaining(inst)
                if s["autopay"] and notify(db, user, "autopay", "Автосписание выполнено",
                                           f"Списано {money(due)} с карты {label(card)} · договор {a.number}. "
                                           + (f"Осталось {money(left)}." if left else "Рассрочка полностью погашена!"),
                                           inst.id, f"auto:{pay.id}"):
                    stats["autopay"] += 1
                continue
            if notify(db, user, "autopay_fail", "Автосписание не прошло",
                      f"Не удалось списать {money(due)} с карты {label(card)}: {reason}. Оплатите в приложении или привяжите другую карту.",
                      inst.id, f"autofail:{pay.id}"):
                stats["autopay_fail"] = stats.get("autopay_fail", 0) + 1
        if days == 0:
            if 0 in s["days"] and notify(db, user, "due", "Сегодня день платежа",
                                         f"{head}. Оплатите в приложении до 23:59, чтобы не было просрочки.", inst.id, f"due:{pay.id}"):
                stats["due"] += 1
            continue
        late = -days
        step = max((n for n in OVERDUE_STEPS if late >= n), default=None)  # одно сообщение с настоящим числом дней
        if step and notify(db, user, "overdue", f"Платёж просрочен на {late} {plural_days(late)}",
                           f"{head} (срок был {day_long(pay.due_date)}). В сумме неустойка {money(fine)}: 0,1% в день, но не больше 10% платежа.",
                           inst.id, f"over:{pay.id}:{step}"):
            stats["overdue"] += 1
    db.commit()
    return stats


def notification_out(n: Notification) -> dict:
    return {"id": n.id, "kind": n.kind, "title": n.title, "body": n.body, "installment_id": n.installment_id,
            "read": n.read, "sms": n.sms, "created_at": n.created_at.isoformat() + "Z"}

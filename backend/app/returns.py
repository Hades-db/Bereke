"""Возврат и обмен товара. Магазин оформляет, покупатель подтверждает в приложении кодом из SMS.

Одной стороны недостаточно: магазин не может закрыть рассрочку за покупателя, а покупатель — вернуть товар без магазина.
Сроки ниже — рабочие допущения, перед запуском их нужно сверить с юристом.
"""
import hashlib
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session as DB

from . import notify as N
from . import stock
from .db import get_db
from .handover import check_serial, order_out, serials
from .main import DEV_MODE, application_out, check_otp, create_otp, current_user, fmt_phone
from .models import utcnow, User, Application, ReturnRequest
from .seller import need, staff_name

router = APIRouter(prefix="/api")
REASONS = {"defect": "Брак или неисправность", "unsuitable": "Не подошёл", "other": "Другая причина"}
RETURN_DAYS, WARRANTY_DAYS = 14, 365  # «не подошёл» — 14 дней, брак — в течение гарантии
# Исправные изделия из драгметаллов и сложную технику с гарантией по перечню Кабмина КР не возвращают и не меняют.
# Сейчас это весь каталог; для новых категорий (одежда, мебель) причина «Не подошёл» снова станет доступна.
NO_RETURN = {"jewelry", "gold", "phones", "laptops", "tablets", "tv", "audio", "watches", "appliances", "gaming"}


class ReturnIn(BaseModel):
    kind: str
    reason: str
    note: str = Field(default="", max_length=300)
    new_serial: str = ""


def act_text(a: Application, r: ReturnRequest) -> str:
    s = a.product.seller
    head = (f"по договору рассрочки № {a.number}. Продавец: {s.legal_name}, магазин «{s.name}», ИНН {s.inn}. Покупатель: {a.user.name}, "
            f"тел. {fmt_phone(a.user.phone)}. Товар: {a.device}, {a.color}" + (f", № {r.old_serial}" if r.old_serial else "") + f". Причина: {REASONS[r.reason].lower()}. ")
    if r.kind == "exchange":
        return f"АКТ ОБМЕНА ТОВАРА {head}Взамен передан такой же товар, № {r.new_serial}. График платежей не меняется. Подписан кодом из SMS."
    return (f"АКТ ВОЗВРАТА ТОВАРА {head}Договор рассрочки прекращается, новых платежей нет. Первый взнос {r.down} сом возвращает продавец, "
            f"внесённые платежи {r.paid} сом возвращает кредитор на карту покупателя. Подписан кодом из SMS.")


@router.post("/seller/orders/{app_id}/return")
def create_return(app_id: int, body: ReturnIn, user: User = Depends(need("returns")), db: DB = Depends(get_db)):
    a = db.get(Application, app_id)
    if not a or a.seller_id != user.seller_id:
        raise HTTPException(404, "Заказ не найден")
    if a.status != "signed" or not a.handed_at:
        raise HTTPException(400, "Вернуть можно только выданный товар")
    if any(r.status == "pending" for r in a.returns):
        raise HTTPException(400, "По этому заказу уже ждём подтверждения покупателя")
    if body.kind not in ("return", "exchange") or body.reason not in REASONS:
        raise HTTPException(422, "Выберите, что оформить, и причину")
    if body.reason == "unsuitable" and a.product.category in NO_RETURN:
        raise HTTPException(400, "Исправный товар этой категории по закону не возвращают и не меняют")
    days = RETURN_DAYS if body.reason == "unsuitable" else WARRANTY_DAYS
    if utcnow() - a.handed_at > timedelta(days=days):
        raise HTTPException(400, f"Срок для этой причины — {days} дней с выдачи, он прошёл")
    if body.reason == "other" and len(body.note.strip()) < 5:
        raise HTTPException(422, "Опишите причину")
    old, new = serials(db, user.seller_id).get(a.id, ""), ""
    if body.kind == "exchange":
        new = check_serial(a.product.category, body.new_serial)
        if new == old:
            raise HTTPException(422, "Это номер прежнего товара — введите номер нового")
        if stock.left(a.product, a.storage) == 0:
            raise HTTPException(400, "На складе нет такого же товара для обмена")
    paid = sum(p.amount for p in a.installment.payments if p.paid_at) if a.installment else 0
    r = ReturnRequest(application_id=a.id, seller_id=user.seller_id, kind=body.kind, reason=body.reason, note=body.note.strip(), old_serial=old, new_serial=new,
                      down=a.down_amount if body.kind == "return" else 0, paid=paid if body.kind == "return" else 0, staff_name=staff_name(user))
    r.act_text = act_text(a, r)
    db.add(r)
    N.notify(db, a.user, "status", "Подтвердите " + ("возврат" if r.kind == "return" else "обмен"),
             f"Магазин оформил {'возврат' if r.kind == 'return' else 'обмен'} по договору {a.number}. Откройте «Мои заказы» и подтвердите кодом из SMS.")
    db.commit()
    db.refresh(a)
    return order_out(a, serials(db, user.seller_id))


@router.post("/seller/returns/{rid}/cancel")
def cancel_return(rid: int, user: User = Depends(need("returns")), db: DB = Depends(get_db)):
    r = db.get(ReturnRequest, rid)
    if not r or r.seller_id != user.seller_id:
        raise HTTPException(404, "Возврат не найден")
    if r.status != "pending":
        raise HTTPException(400, "Покупатель уже ответил")
    r.status = "canceled"
    db.commit()
    return {"ok": True}


# ---------- покупатель ----------
def mine(db: DB, user: User, rid: int) -> tuple[ReturnRequest, Application]:
    r = db.get(ReturnRequest, rid)
    a = db.get(Application, r.application_id) if r else None
    if not a or a.user_id != user.id:
        raise HTTPException(404, "Возврат не найден")
    if r.status != "pending":
        raise HTTPException(400, "Этот возврат уже закрыт")
    return r, a


@router.post("/returns/{rid}/code")
def return_code(rid: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    r, _ = mine(db, user, rid)
    code = create_otp(db, user.phone, f"return:{r.id}")
    return {"sent": True, "phone": fmt_phone(user.phone), **({"dev_code": code} if DEV_MODE else {})}


class CodeOnly(BaseModel):
    code: str


@router.post("/returns/{rid}/confirm")
def confirm_return(rid: int, body: CodeOnly, user: User = Depends(current_user), db: DB = Depends(get_db)):
    r, a = mine(db, user, rid)
    if r.kind == "exchange" and stock.left(a.product, a.storage) == 0:
        raise HTTPException(400, "Товара для обмена больше нет на складе — обратитесь к продавцу")
    check_otp(db, user.phone, f"return:{r.id}", body.code.strip())
    r.status, r.confirmed_at = "confirmed", utcnow()
    if r.kind == "return":
        paid = sum(p.amount for p in a.installment.payments if p.paid_at) if a.installment else 0
        if paid != r.paid:  # между оформлением и подтверждением мог пройти платёж
            r.paid = paid
            r.act_text = act_text(a, r)
        a.status = "returned"
        if a.installment:
            a.installment.status = "returned"
        if r.reason != "defect":
            stock.add(a.product, a.storage, 1)
    else:
        stock.add(a.product, a.storage, -1)
    r.act_hash = hashlib.sha256((r.act_text + r.confirmed_at.isoformat()).encode()).hexdigest()
    N.notify(db, user, "status", "Возврат оформлен" if r.kind == "return" else "Обмен оформлен",
             f"Договор {a.number} закрыт, платить больше не нужно." if r.kind == "return" else f"Новый товар № {r.new_serial} записан в договор {a.number}. График не изменился.")
    db.commit()
    return application_out(a)


@router.post("/returns/{rid}/decline")
def decline_return(rid: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    r, a = mine(db, user, rid)
    r.status = "declined"
    db.commit()
    return application_out(a)

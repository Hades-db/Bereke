"""Выдача товара по одноразовому QR продавца и акт приёма-передачи.

Порядок: покупатель выбирает кредитора и подписывает договор → статус «Ждёт получения» (72 часа, долга нет,
деньги продавцу не перечисляются) → в магазине продавец вводит IMEI/серийный номер и показывает QR, живущий 3 минуты →
покупатель сканирует QR, проверяет акт и за 15 минут подписывает его кодом из SMS → договор активен, график от даты выдачи.
Доказательства (время, геолокация с согласия, устройство, IP, IMEI, фото) хранятся вместе с SHA-256 акта.
"""
import hashlib
import json
import random
import re
import secrets
import uuid
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session as DB

from . import notify as N
from . import lenders as LND
from . import services
from . import stock
from .db import get_db
from .main import (current_user, buyer, check_shop, OFFER_TTL, application_out, installment_out, check_otp, create_otp, own_application, fmt_phone,
                   DEV_MODE, UPLOAD_DIR)
from .models import utcnow, User, Application, Installment, Payment, Handover, ReturnRequest, Seller
from .seller import need, staff_name

router = APIRouter(prefix="/api")
QR_TTL = timedelta(minutes=3)
ACT_MINUTES = 15  # после сканирования: спокойно проверить товар, прочитать акт и ввести код
HANDOVER_WINDOW = timedelta(hours=72)
QR_PREFIX = "BRK1:"


def expire_awaiting(db: DB):
    """Не выданные за 72 часа договоры отменяются: долга у покупателя нет, деньги продавцу не уходят.
    Так же закрываются заявки, по которым покупатель за 3 дня не подписал договор."""
    now = utcnow()
    for a in db.scalars(select(Application).where(Application.status.in_(("offers", "approved")), Application.created_at < now - OFFER_TTL, Application.demo == False)):  # noqa: E712
        a.status = "canceled"
        N.notify(db, a.user, "status", "Ответы банков истекли", f"Заявка {a.number} на {a.device} закрыта: предложения действуют 3 дня. Долга нет, можно отправить новую заявку.")
    for a in db.scalars(select(Application).where(Application.status == "awaiting", Application.handover_deadline < now)):
        a.status = "canceled"
        stock.release(a)
        N.notify(db, a.user, "status", f"Договор {a.number} отменён", f"Товар {a.device} не был выдан в течение 72 часов. Рассрочка не начиналась, платить ничего не нужно.")
    db.commit()


def luhn(d: str) -> bool:
    s = 0
    for i, ch in enumerate(reversed(d)):
        n = int(ch) * (2 if i % 2 else 1)
        s += n - 9 if n > 9 else n
    return s % 10 == 0


def check_serial(category: str, value: str) -> str:
    v = re.sub(r"[\s-]", "", value or "").upper()
    if category == "phones":
        if not re.fullmatch(r"\d{15}", v) or not luhn(v):
            raise HTTPException(422, "IMEI — 15 цифр (набрать *#06# на телефоне или посмотреть на коробке)")
    elif not re.fullmatch(r"[A-Z0-9]{4,30}", v):
        raise HTTPException(422, "Укажите серийный номер или артикул изделия (от 4 символов)")
    return v


def act_text(a: Application, h: Handover) -> str:
    u, s, lender = a.user, db_seller(a), LND.lender_info(a.lender) or {"name": "—"}
    what = "IMEI" if a.product.category == "phones" else "Серийный номер / артикул"
    return (f"АКТ ПРИЁМА-ПЕРЕДАЧИ ТОВАРА к договору рассрочки № {a.number}. "
            f"Продавец: {s.legal_name}, магазин «{s.name}», ИНН {s.inn}, {s.address}. "
            f"Покупатель: {u.name}, ПИН {u.pin}, ID-карта {u.passport}, тел. {fmt_phone(u.phone)}. "
            f"Кредитор: {lender['name']}. Товар: {a.device}, {a.color}; {what}: {h.imei}. Стоимость {a.price} сом, "
            f"первый взнос {a.down_amount} сом, сумма рассрочки {round(a.total - a.down_amount)} сом, {a.months} платежей по {round(a.monthly)} сом. "
            f"Покупатель подтверждает, что получил указанный товар, проверил комплектность, внешний вид и работоспособность "
            f"и претензий не имеет. Акт подписан простой электронной подписью (код из SMS) после сканирования одноразового QR-кода продавца.")


def db_seller(a: Application) -> Seller:
    return a.product.seller


def act_out(h: Handover, extra: dict | None = None) -> dict:
    a = h.application if hasattr(h, "application") else None
    return {"handover_id": h.id, "application": application_out(a), "imei": h.imei, "is_imei": a.product.category == "phones",
            "photo": bool(h.photo), "act_text": h.act_text, "expires_at": h.expires_at.isoformat() + "Z", **(extra or {})}


# ---------- покупатель ----------
@router.post("/applications/{app_id}/cancel")
def cancel_application(app_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    a = own_application(db, user, app_id)
    if a.status not in ("offers", "approved", "awaiting"):
        raise HTTPException(400, "Эту заявку уже нельзя отменить")
    a.status = "canceled"
    stock.release(a)
    db.commit()
    return application_out(a)


class ScanIn(BaseModel):
    payload: str | None = None  # текст QR
    code: str | None = None  # 6 цифр под QR, если камера недоступна


def find_handover(db: DB, user: User, body: ScanIn) -> Handover:
    expire_awaiting(db)
    h = None
    if body.payload:
        p = body.payload.strip()
        if not p.startswith(QR_PREFIX):
            raise HTTPException(400, "Это не QR выдачи товара Bereke")
        h = db.scalars(select(Handover).where(Handover.token == p[len(QR_PREFIX):])).first()
    elif body.code and re.fullmatch(r"\d{6}", body.code.strip()):
        mine = select(Application.id).where(Application.user_id == user.id, Application.status == "awaiting")
        h = db.scalars(select(Handover).where(Handover.code == body.code.strip(), Handover.application_id.in_(mine),
                                              Handover.status.in_(("pending", "scanned"))).order_by(Handover.id.desc())).first()
    if not h:
        raise HTTPException(404, "Код не найден. Попросите продавца показать QR заново")
    a = db.get(Application, h.application_id)
    if a.user_id != user.id:
        raise HTTPException(403, "Этот QR оформлен на другого покупателя")
    if a.status != "awaiting":
        raise HTTPException(400, "Товар по этому договору уже выдан или договор отменён")
    if h.status == "confirmed":
        raise HTTPException(400, "Товар уже выдан")
    if h.expires_at < utcnow() or h.status == "expired":
        h.status = "expired"
        db.commit()
        raise HTTPException(400, "QR-код устарел — попросите продавца показать новый")
    h.application = a
    return h


@router.post("/handover/scan")
def scan(body: ScanIn, user: User = Depends(buyer), db: DB = Depends(get_db)):
    h = find_handover(db, user, body)
    check_shop(h.application)
    if h.status == "pending":  # повторное сканирование срок не продлевает
        h.status, h.scanned_at, h.expires_at = "scanned", utcnow(), utcnow() + timedelta(minutes=ACT_MINUTES)
    h.act_text = act_text(h.application, h)
    db.commit()
    code = create_otp(db, user.phone, f"act:{h.id}", ACT_MINUTES)
    return act_out(h, {"phone": fmt_phone(user.phone), **({"dev_code": code} if DEV_MODE else {})})


class GeoIn(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    accuracy: float | None = None


class ConfirmActIn(BaseModel):
    code: str
    agree: bool
    geo: GeoIn | None = None


@router.post("/handover/{hid}/confirm")
def confirm(hid: int, body: ConfirmActIn, request: Request, user: User = Depends(buyer), db: DB = Depends(get_db)):
    h = db.get(Handover, hid)
    if not h:
        raise HTTPException(404, "Выдача не найдена")
    a = db.get(Application, h.application_id)
    if a.user_id != user.id:
        raise HTTPException(403, "Этот акт оформлен на другого покупателя")
    if a.status != "awaiting":
        raise HTTPException(400, "Товар по этому договору уже выдан или договор отменён")
    check_shop(a)
    if h.status == "expired" or h.expires_at < utcnow():
        raise HTTPException(400, "Время на подпись акта вышло. Попросите продавца показать новый QR")
    if h.status != "scanned":
        raise HTTPException(400, "Сначала отсканируйте QR продавца")
    if not body.agree:
        raise HTTPException(422, "Подтвердите, что товар получен и проверен")
    check_otp(db, user.phone, f"act:{h.id}", body.code.strip())
    now = utcnow()
    evidence = {"confirmed_at": now.isoformat() + "Z", "scanned_at": h.scanned_at.isoformat() + "Z", "geo": body.geo.model_dump() if body.geo else None,
                "device": request.headers.get("user-agent", "")[:200], "ip": request.client.host if request.client else "",
                "phone": fmt_phone(user.phone), "imei": h.imei, "photo": bool(h.photo), "staff": h.staff_name}
    h.status, h.confirmed_at, h.evidence = "confirmed", now, evidence
    h.act_hash = hashlib.sha256((h.act_text + json.dumps(evidence, sort_keys=True, ensure_ascii=False)).encode()).hexdigest()
    inst = Installment(application_id=a.id, user_id=user.id)
    for row in services.build_schedule(date.today(), a.months, a.total, a.down_amount):
        inst.payments.append(Payment(**row))
    a.status, a.handed_at = "signed", now
    a.handed_by_id, a.handed_by = h.staff_id, h.staff_name
    db.add(inst)
    db.flush()
    first = inst.payments[0]
    N.notify(db, user, "contract", "Товар получен — рассрочка активна",
             f"{a.device}: акт по договору {a.number} подписан. Первый платёж {N.money(first.amount)} — {N.day_long(first.due_date)}, спишем с карты {user.card}.", inst.id)
    db.commit()
    return installment_out(inst)


# ---------- продавец ----------
def buyer_short(u: User) -> str:
    parts = (u.name or "").split()
    return f"{parts[1]} {parts[0][0]}." if len(parts) >= 2 else (parts[0] if parts else "Покупатель")


def serials(db: DB, seller_id: int) -> dict[int, str]:
    """Какой именно экземпляр сейчас у покупателя: номер из акта выдачи либо из последнего обмена."""
    out = {h.application_id: h.imei for h in db.scalars(select(Handover).where(Handover.seller_id == seller_id, Handover.status == "confirmed"))}
    q = select(ReturnRequest).where(ReturnRequest.seller_id == seller_id, ReturnRequest.kind == "exchange", ReturnRequest.status == "confirmed")
    out.update({r.application_id: r.new_serial for r in db.scalars(q.order_by(ReturnRequest.id))})
    return out


def order_out(a: Application, imei: dict[int, str]) -> dict:
    r = next((x for x in reversed(a.returns) if x.status in ("pending", "confirmed")), None)
    return {"id": a.id, "number": a.number, "device": a.device, "color": a.color, "category": a.product.category, "buyer": buyer_short(a.user),
            "price": a.price, "down": a.down_amount, "months": a.months, "lender": (LND.lender_info(a.lender) or {}).get("name", ""),
            "status": a.status, "created_at": a.created_at.isoformat() + "Z",
            "deadline": a.handover_deadline.isoformat() + "Z" if a.handover_deadline else None,
            "handed_at": a.handed_at.isoformat() + "Z" if a.handed_at else None, "handed_by": a.handed_by, "imei": imei.get(a.id, ""),
            "return": {"id": r.id, "kind": r.kind, "reason": r.reason, "note": r.note, "status": r.status, "down": r.down, "paid": r.paid,
                       "staff": r.staff_name, "at": (r.confirmed_at or r.created_at).isoformat() + "Z"} if r else None}


@router.get("/seller/orders")
def orders(user: User = Depends(need("orders")), db: DB = Depends(get_db)):
    expire_awaiting(db)
    wait = db.scalars(select(Application).where(Application.seller_id == user.seller_id, Application.status == "awaiting").order_by(Application.id))
    done = db.scalars(select(Application).where(Application.seller_id == user.seller_id, Application.handed_at.is_not(None)).order_by(Application.handed_at.desc()).limit(10))
    imei = serials(db, user.seller_id)
    return {"awaiting": [order_out(a, imei) for a in wait], "handed": [order_out(a, imei) for a in done]}


@router.get("/seller/orders/all")
def all_orders(user: User = Depends(need("orders")), db: DB = Depends(get_db)):
    """История: только заказы с подписанным договором. Чужие отказы банков магазину не показываем."""
    expire_awaiting(db)
    rows = db.scalars(select(Application).where(
        Application.seller_id == user.seller_id, Application.status.in_(("awaiting", "signed", "returned", "canceled")),
        Application.handover_deadline.is_not(None) | Application.handed_at.is_not(None)).order_by(Application.id.desc()))
    imei = serials(db, user.seller_id)
    return [order_out(a, imei) for a in rows]


class HandoverIn(BaseModel):
    imei: str


@router.post("/seller/orders/{app_id}/handover")
def start_handover(app_id: int, body: HandoverIn, user: User = Depends(need("orders")), db: DB = Depends(get_db)):
    expire_awaiting(db)
    a = db.get(Application, app_id)
    if not a or a.seller_id != user.seller_id:
        raise HTTPException(404, "Заказ не найден")
    if a.status != "awaiting":
        raise HTTPException(400, "Заказ уже выдан или отменён")
    if a.user_id == user.id:
        raise HTTPException(403, "Нельзя выдать товар самому себе — попросите другого сотрудника магазина")
    if a.product.seller.status != "active":
        raise HTTPException(403, "Магазин приостановлен, выдавать товар нельзя. Свяжитесь с менеджером: +996 312 000 000")
    imei = check_serial(a.product.category, body.imei)
    for old in db.scalars(select(Handover).where(Handover.application_id == a.id, Handover.status.in_(("pending", "scanned")))):
        old.status = "expired"
    pending = set(db.scalars(select(Handover.code).where(Handover.status.in_(("pending", "scanned")))))
    code = next(c for c in (f"{random.randint(0, 999999):06d}" for _ in range(100)) if c not in pending)
    h = Handover(application_id=a.id, seller_id=user.seller_id, staff_id=user.id, staff_name=staff_name(user), imei=imei, token=secrets.token_urlsafe(18), code=code, expires_at=utcnow() + QR_TTL)
    db.add(h)
    db.commit()
    return {"id": h.id, "payload": QR_PREFIX + h.token, "code": h.code, "expires_at": h.expires_at.isoformat() + "Z", "ttl": int(QR_TTL.total_seconds()), "status": h.status}


def own_handover(db: DB, user: User, hid: int) -> Handover:
    h = db.get(Handover, hid)
    if not h or h.seller_id != user.seller_id:
        raise HTTPException(404, "Выдача не найдена")
    if h.status in ("pending", "scanned") and h.expires_at < utcnow():
        h.status = "expired"
        db.commit()
    return h


@router.get("/seller/handovers/{hid}")
def handover_status(hid: int, user: User = Depends(need("orders")), db: DB = Depends(get_db)):
    h = own_handover(db, user, hid)
    return {"id": h.id, "status": h.status, "imei": h.imei, "photo": bool(h.photo), "left": max(0, round((h.expires_at - utcnow()).total_seconds()))}


@router.post("/seller/handovers/{hid}/photo")
async def handover_photo(hid: int, file: UploadFile = File(...), user: User = Depends(need("orders")), db: DB = Depends(get_db)):
    h = own_handover(db, user, hid)
    data = await file.read()
    if not data or len(data) > 8 * 1024 * 1024 or not (file.content_type or "").startswith("image/"):
        raise HTTPException(400, "Нужно фото до 8 МБ")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    path = UPLOAD_DIR / f"handover-{h.id}-{uuid.uuid4().hex[:8]}"
    path.write_bytes(data)
    h.photo = str(path)
    db.commit()
    return {"id": h.id, "photo": True}

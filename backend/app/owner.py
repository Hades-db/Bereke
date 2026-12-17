"""Панель владельца: полный срез данных для отчётов и управление пользователями и продавцами.

Отчёты (оборот, выручка, поступления, выплаты, просрочка) считаются в браузере из /api/owner/dataset —
одна реализация и для сервера, и для демо-режима. Для больших объёмов агрегаты переносятся в SQL.
"""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session as DB

from . import payments as P
from . import services
from .db import get_db
from .main import current_user, fmt_phone, norm_phone, kyc_done, CATEGORIES
from .models import utcnow, User, Session, Seller, Payout, Product, Application, Installment, Payment, Transaction, Handover

router = APIRouter(prefix="/api/owner")


def owner_user(user: User = Depends(current_user)) -> User:
    if user.role != "owner":
        raise HTTPException(403, "Только для владельца Bereke")
    return user


def iso(d: datetime | None) -> str | None:
    return d.isoformat() + "Z" if d else None


def seller_out(s: Seller) -> dict:
    return {"id": s.id, "name": s.name, "legal_name": s.legal_name, "inn": s.inn, "address": s.address, "phone": s.phone,
            "contact": s.contact, "bank": s.bank, "account": s.account, "commission_pct": s.commission_pct, "status": s.status,
            "created_at": iso(s.created_at)}


def payout_out(p: Payout) -> dict:
    return {"id": p.id, "seller_id": p.seller_id, "amount": p.amount, "reference": p.reference, "created_at": iso(p.created_at), "demo": p.demo}


@router.get("/dataset")
def dataset(_: User = Depends(owner_user), db: DB = Depends(get_db)):
    users = list(db.scalars(select(User).order_by(User.id)))
    apps = list(db.scalars(select(Application).order_by(Application.id)))
    insts = {i.application_id: i for i in db.scalars(select(Installment))}
    products = {p.id: p for p in db.scalars(select(Product))}
    app_of_inst = {i.id: i.application_id for i in insts.values()}
    pays = db.execute(select(Payment.installment_id, Payment.number, Payment.due_date, Payment.amount, Payment.paid_at)
                      .order_by(Payment.installment_id, Payment.number)).all()
    acts = {h.application_id: h for h in db.scalars(select(Handover).where(Handover.status == "confirmed"))}
    txs = list(db.scalars(select(Transaction).where(Transaction.status.in_(("success", "declined"))).order_by(Transaction.id)))
    return {
        "generated_at": iso(utcnow()),
        "categories": [{"id": c, "name": n} for c, n in CATEGORIES],
        "sellers": [seller_out(s) for s in db.scalars(select(Seller).order_by(Seller.id))],
        "users": [{"id": u.id, "name": u.name, "phone": fmt_phone(u.phone), "pin": u.pin or "", "created_at": iso(u.created_at),
                   "kyc": kyc_done(u), "blocked": u.blocked, "credit_limit": u.credit_limit, "card": u.card, "demo": u.demo}
                  for u in users if u.role == "client"],
        "staff": [{"id": u.id, "name": u.name, "phone": fmt_phone(u.phone), "role": u.role, "seller_id": u.seller_id, "created_at": iso(u.created_at)}
                  for u in users if u.role != "client"],
        "products": [{"id": p.id, "seller_id": p.seller_id, "category": p.category, "brand": p.brand, "name": p.name, "active": p.active, "deleted": p.deleted}
                     for p in products.values()],
        "apps": [{"id": a.id, "number": a.number, "user_id": a.user_id, "product_id": a.product_id, "seller_id": a.seller_id,
                  "category": products[a.product_id].category, "device": a.device, "price": a.price, "down": a.down_amount,
                  "total": round(a.total), "months": a.months, "overpayment": round(a.overpayment), "commission_pct": a.commission_pct,
                  "status": a.status, "created_at": iso(a.created_at), "demo": a.demo, "handed_at": iso(a.handed_at),
                  "act": ({"imei": h.imei, "geo": bool((h.evidence or {}).get("geo")), "photo": bool(h.photo)} if (h := acts.get(a.id)) else None),
                  "inst": ({"id": i.id, "created_at": iso(i.created_at), "auto_pay": i.auto_pay, "status": i.status}
                           if (i := insts.get(a.id)) else None)} for a in apps],
        # [id заявки, № платежа, срок, сумма, когда оплачен]
        "payments": [[app_of_inst[iid], n, d.isoformat(), amt, iso(paid)] for iid, n, d, amt, paid in pays],
        # [id, № операции, id заявки, id клиента, тип, статус, сумма, причина, когда, карта]
        "txs": [[t.id, P.receipt_number(t), app_of_inst[t.installment_id], t.user_id, t.kind, t.status, t.amount, t.reason,
                 iso(t.created_at), P.label(t.card) if t.card else ""] for t in txs],
        "payouts": [payout_out(p) for p in db.scalars(select(Payout).order_by(Payout.id))],
    }


class UserPatch(BaseModel):
    credit_limit: int | None = Field(default=None, gt=0, le=10_000_000)
    blocked: bool | None = None


@router.put("/users/{uid}")
def update_user(uid: int, body: UserPatch, _: User = Depends(owner_user), db: DB = Depends(get_db)):
    u = db.get(User, uid)
    if not u or u.role != "client":
        raise HTTPException(404, "Пользователь не найден")
    if body.credit_limit is not None:
        u.credit_limit = body.credit_limit
    if body.blocked is not None:
        u.blocked = body.blocked
        if u.blocked:  # завершаем все сессии заблокированного
            for s in db.scalars(select(Session).where(Session.user_id == u.id)):
                db.delete(s)
    db.commit()
    return {"id": u.id, "credit_limit": u.credit_limit, "blocked": u.blocked}


class SellerIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    legal_name: str | None = Field(default=None, max_length=120)
    inn: str | None = Field(default=None, pattern=r"^(\d{14})?$")
    address: str | None = Field(default=None, max_length=160)
    phone: str | None = Field(default=None, max_length=20)
    contact: str | None = Field(default=None, max_length=80)
    bank: str | None = Field(default=None, max_length=40)
    account: str | None = Field(default=None, pattern=r"^(\d{16})?$")
    commission_pct: float | None = Field(default=None, ge=0, le=30)
    status: str | None = Field(default=None, pattern=r"^(pending|active|blocked)$")


@router.post("/sellers")
def create_seller(body: SellerIn, _: User = Depends(owner_user), db: DB = Depends(get_db)):
    if not body.name:
        raise HTTPException(422, "Укажите название магазина")
    s = Seller(**{k: v for k, v in body.model_dump().items() if v is not None})
    db.add(s)
    db.flush()
    ensure_seller_user(db, s)
    db.commit()
    return seller_out(s)


@router.put("/sellers/{sid}")
def update_seller(sid: int, body: SellerIn, _: User = Depends(owner_user), db: DB = Depends(get_db)):
    s = db.get(Seller, sid)
    if not s:
        raise HTTPException(404, "Продавец не найден")
    for k, v in body.model_dump().items():
        if v is not None:
            setattr(s, k, v)
    ensure_seller_user(db, s)
    db.commit()
    return seller_out(s)


def ensure_seller_user(db: DB, s: Seller):
    """Доступ в кабинет продавца: вход по SMS-коду на телефон магазина."""
    if not s.phone:
        return
    s.phone = norm_phone(s.phone)
    acc = db.scalars(select(User).where(User.seller_id == s.id)).first()
    other = db.scalars(select(User).where(User.phone == s.phone)).first()
    if other and other is not acc:
        raise HTTPException(409, "Этот телефон уже используется другим аккаунтом Bereke")
    if acc:
        acc.phone = s.phone
        acc.name = s.contact or s.name
    else:
        db.add(User(phone=s.phone, name=s.contact or s.name, role="seller", seller_id=s.id, credit_limit=0, card=""))


def seller_balance(db: DB, s: Seller) -> int:
    """К выплате = Σ(цена − первоначальный взнос − комиссия) по подписанным договорам − уже выплачено."""
    owed = sum(a.price - a.down_amount - services.commission(a.price, a.commission_pct)
               for a in db.scalars(select(Application).where(Application.seller_id == s.id, Application.status == "signed")))
    paid = db.scalar(select(func.coalesce(func.sum(Payout.amount), 0)).where(Payout.seller_id == s.id)) or 0
    return owed - paid


@router.post("/sellers/{sid}/payout")
def payout(sid: int, _: User = Depends(owner_user), db: DB = Depends(get_db)):
    s = db.get(Seller, sid)
    if not s:
        raise HTTPException(404, "Продавец не найден")
    if s.status == "blocked":
        raise HTTPException(400, "Продавец заблокирован — выплаты приостановлены")
    amount = seller_balance(db, s)
    if amount <= 0:
        raise HTTPException(400, "Нет суммы к выплате")
    n = (db.scalar(select(func.count(Payout.id))) or 0) + 1
    p = Payout(seller_id=s.id, amount=amount, reference=f"ПП-{n:06d}")
    db.add(p)
    db.commit()
    return payout_out(p)


@router.get("/acts/{app_id}")
def act(app_id: int, _: User = Depends(owner_user), db: DB = Depends(get_db)):
    """Пакет доказательств выдачи товара: текст акта, время, геолокация, устройство, IP, IMEI и хеш."""
    h = db.scalars(select(Handover).where(Handover.application_id == app_id, Handover.status == "confirmed")).first()
    if not h:
        raise HTTPException(404, "Акт выдачи не найден")
    a = db.get(Application, app_id)
    return {"number": a.number, "act_text": h.act_text, "act_hash": h.act_hash, "evidence": h.evidence, "imei": h.imei, "photo": bool(h.photo),
            "seller": a.product.seller.name if a.product.seller else "", "buyer": a.user.name, "created_at": iso(h.created_at)}

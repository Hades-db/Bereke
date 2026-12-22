"""Загрузка демо-истории бизнеса (web/demo-history.json) в базу при первом запуске.

Те же правила повторены в web/mock.js (loadHistory) — данные в демо-режиме браузера совпадают по смыслу.
Все записи помечены demo=True: в панели владельца их можно скрыть и видеть только реальные операции.
"""
import json
import logging
from datetime import date, datetime, timedelta
from pathlib import Path

from sqlalchemy import select, func
from sqlalchemy.orm import Session as DB

from . import services
from .models import User, Seller, Payout, Product, Application, Installment, Payment, Card, Transaction

log = logging.getLogger("bereke.history")
KG_OFFSET = timedelta(hours=6)  # время в истории — местное (Бишкек), в базе храним UTC
DECLINE = "Недостаточно средств на карте"
DEMO_STAFF = {"Ай-Стор Бишкек": [("Нурлан Асанов", "+996555100121", "manager"), ("Айгерим Токоева", "+996555100131", "cashier")]}
BRAND_RU = {"elcart": "Элкарт", "visa": "Visa", "mastercard": "Mastercard"}


def hsh(k: int, j: int) -> int:
    return (k * 7919 + j * 104729) % 1000


def at(d: date, hour: int, minute: int = 0) -> datetime:
    return datetime(d.year, d.month, d.day, hour, minute) - KG_OFFSET


def plan_payments(k: int, kind: int, param: int, auto: bool, dues: list[date], today: date):
    """Для каждого платежа: (дата оплаты | None, способ, опоздал ли). Возвращает также дату досрочного погашения."""
    early_day = today - timedelta(days=param) if kind == 2 else None
    out = []
    for j, due in enumerate(dues, 1):
        h = hsh(k, j)
        late = kind == 3 and h % 3 == 0
        if kind == 1 and due > today - timedelta(days=param):
            out.append((None, None, False))
            continue
        if early_day and due > early_day:
            out.append((early_day, "early", False))
            continue
        if due > today:
            out.append((None, None, False))
            continue
        if late:
            paid = min(today, due + timedelta(days=1 + h % 6))
            out.append((paid, "payment", True))
        elif auto:
            out.append((due, "autopay", False))
        else:
            out.append((max(dues[0] - timedelta(days=25), due - timedelta(days=h % 4)), "payment", False))
    return out


def load(db: DB, path: Path, today: date | None = None) -> bool:
    if not path.exists() or db.scalar(select(func.count(Seller.id))):
        return False
    today = today or date.today()
    data = json.loads(path.read_text())
    products = list(db.scalars(select(Product).order_by(Product.id)))
    sellers = []
    for name, legal, inn, addr, phone, contact, bank, acc, pct, status, off, prods in data["sellers"]:
        s = Seller(name=name, legal_name=legal, inn=inn, address=addr, phone=phone, contact=contact, bank=bank, account=acc,
                   commission_pct=pct, status=status, created_at=at(today + timedelta(days=off), 11))
        db.add(s)
        db.flush()
        for pi in prods:
            products[pi].seller_id = s.id
            if name == "Ай-Стор Бишкек":  # остальные магазины остаток не ведут
                products[pi].stocks = [4 + (pi + k) * 5 % 11 for k in range(len(products[pi].storages))]
        db.add(User(phone=phone, name=contact, role="seller", seller_id=s.id, seller_role="owner", staff_name=contact, credit_limit=0, card="", created_at=s.created_at))
        s.head, s.kind, s.hours = contact, legal.split()[0], "10:00–20:00"
        for st_name, st_phone, st_role in DEMO_STAFF.get(name, []):
            db.add(User(phone=st_phone, name=st_name, role="seller", seller_id=s.id, seller_role=st_role, staff_name=st_name, credit_limit=0, card="", created_at=s.created_at))
        sellers.append(s)
    users, cards = [], []
    for i, (name, phone, pin, off, limit, brand, bank, last4, blocked, kyc) in enumerate(data["users"]):
        u = User(phone=phone, name=name, pin=pin or None, credit_limit=limit, blocked=bool(blocked), demo=True,
                 card=f"{BRAND_RU[brand]} •••• {last4}", created_at=at(today + timedelta(days=off), 9 + i % 12, i % 60),
                 kyc_id="demo" if kyc else None, kyc_id_back="demo" if kyc else None, kyc_selfie="demo" if kyc else None)
        db.add(u)
        users.append(u)
    db.flush()
    for i, (u, row) in enumerate(zip(users, data["users"])):
        c = Card(user_id=u.id, brand=row[5], bank=row[6], last4=row[7], holder="CARDHOLDER", exp_month=1 + i % 12,
                 exp_year=2027 + i % 4, token="demo", saved=True, is_default=True)
        db.add(c)
        cards.append(c)
    db.flush()
    owed_by_seller: dict[int, list[tuple[date, int, Application]]] = {}
    for k, (ui, pi, vi, ci, months, down, off, status, employer, income, contact, pts, note, auto, kind, param, hh, mm) in enumerate(data["apps"], 1):
        p, u = products[pi], users[ui]
        c = services.calc(services.final_price(p.price, p.storages, p.storages[vi], p.option_step, p.option_prices), months, down)
        day = today + timedelta(days=off)
        seller = next(s for s in sellers if s.id == p.seller_id)
        a = Application(number=f"BR-{4900 + k}-{day.year % 100:02d}", user_id=u.id, product_id=p.id, device=f"{p.name} {p.storages[vi]}",
                        storage=p.storages[vi], color=(p.colors or [{"name": p.color_name}])[ci]["name"], price=c["price"],
                        months=months, down_pct=down, down_amount=c["down_amount"], monthly=c["monthly"], overpayment=c["overpayment"],
                        total=c["total"], employer=employer, income=income, contact=contact, score=pts, score_note=note, status=status,
                        seller_id=seller.id, commission_pct=seller.commission_pct, demo=True, created_at=at(day, hh, mm))
        db.add(a)
        db.flush()
        if status != "signed":
            continue
        owed_by_seller.setdefault(seller.id, []).append((day, c["price"] - c["down_amount"] - services.commission(c["price"], seller.commission_pct), a))
        inst = Installment(application_id=a.id, user_id=u.id, auto_pay=bool(auto), created_at=a.created_at + timedelta(minutes=20))
        a.handed_at, a.handed_by = inst.created_at, seller.contact
        rows = services.build_schedule(day, months, c["total"], c["down_amount"])
        for r in rows:
            inst.payments.append(Payment(**r))
        db.add(inst)
        db.flush()
        plan = plan_payments(k, kind, param, bool(auto), [r["due_date"] for r in rows], today)
        early = [pay for pay, (d, how, _) in zip(inst.payments, plan) if how == "early"]
        first_unpaid_overdue = True
        for j, (pay, (d, how, late)) in enumerate(zip(inst.payments, plan), 1):
            if d is None:
                if kind == 1 and pay.due_date < today and first_unpaid_overdue:
                    first_unpaid_overdue = False
                    db.add(Transaction(user_id=u.id, installment_id=inst.id, card_id=cards[ui].id, kind="autopay", status="declined",
                                       amount=pay.amount, payment_numbers=[pay.number], reason=DECLINE, created_at=at(pay.due_date, 10)))
                continue
            if how == "early":
                pay.paid_at = at(d, 15, 10)
                continue
            if late:
                db.add(Transaction(user_id=u.id, installment_id=inst.id, card_id=cards[ui].id, kind="autopay", status="declined",
                                   amount=pay.amount, payment_numbers=[pay.number], reason=DECLINE, created_at=at(pay.due_date, 10)))
            pay.paid_at = at(d, 10 if how == "autopay" else 11 + hsh(k, j) % 10, hsh(k, j) % 60)
            db.add(Transaction(user_id=u.id, installment_id=inst.id, card_id=cards[ui].id, kind=how, status="success",
                               amount=pay.amount, payment_numbers=[pay.number], created_at=pay.paid_at))
        if early:
            db.add(Transaction(user_id=u.id, installment_id=inst.id, card_id=cards[ui].id, kind="early", status="success",
                               amount=sum(x.amount for x in early), payment_numbers=[x.number for x in early], created_at=early[0].paid_at))
        if all(x.paid_at for x in inst.payments):
            inst.status = "closed"
    # еженедельные выплаты продавцам по понедельникам за сделки прошлой недели
    payouts = []
    for sid, rows in owed_by_seller.items():
        first = min(r[0] for r in rows)
        monday = first + timedelta(days=7 - first.weekday())
        while monday <= today:
            week = [r for r in rows if monday - timedelta(days=7) <= r[0] < monday]
            if week:
                payouts.append((monday, sid, sum(r[1] for r in week), [r[2] for r in week]))
            monday += timedelta(days=7)
    for n, (d, sid, amount, paid) in enumerate(sorted(payouts, key=lambda x: x[:2]), 1):
        out = Payout(seller_id=sid, amount=amount, reference=f"ПП-{n:06d}", demo=True, created_at=at(d, 11, 30))
        db.add(out)
        db.flush()
        for a in paid:
            a.payout_id = out.id
    db.commit()
    log.info("demo history loaded: %d sellers, %d users, %d applications, %d payouts",
             len(sellers), len(users), len(data["apps"]), len(payouts))
    return True

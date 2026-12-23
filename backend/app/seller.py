"""Кабинет продавца (web/admin.html): подключение магазина, сотрудники, каталог, продажи и выплаты.

Роли внутри магазина: owner — всё; manager — каталог, заказы, возвраты, продажи; cashier — только выдача заказов.
"""
import re
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session as DB

from . import images, services
from . import tunduk as T
from .db import get_db
from .main import (current_user, BLOCKED_MSG, product_out, ProductIn, PhoneIn, CATEGORY_IDS, CITIES, DEV_MODE, MEDIA_DIR, UPLOAD_DIR,
                   check_otp, create_otp, find_user, fmt_phone, new_session, norm_phone)
from .models import utcnow, User, Seller, Payout, Product, Application, Otp, ReturnRequest

router = APIRouter(prefix="/api/seller")
PERMS = {"owner": {"orders", "returns", "catalog", "stats", "payouts", "staff", "shop"},
         "manager": {"orders", "returns", "catalog", "stats"}, "cashier": {"orders"}}
KG = timedelta(hours=6)  # местное время Бишкека
REVIEW_TIME = timedelta(seconds=8)  # демо: столько «идёт» проверка новой заявки
BANKS = ("MBank", "Айыл Банк", "Бакай Банк", "Демир Банк", "Компаньон", "Оптима Банк", "РСК Банк", "Другой")
DEFAULT_COMMISSION = 5.0


def seller_user(user: User = Depends(current_user)) -> User:
    if user.blocked:
        raise HTTPException(403, BLOCKED_MSG)
    if not user.seller_id or user.seller_role not in PERMS:
        raise HTTPException(403, "Только для продавцов — партнёров Bereke")
    return user


def need(perm: str):
    def dep(user: User = Depends(seller_user)) -> User:
        if perm not in PERMS[user.seller_role]:
            raise HTTPException(403, "Недостаточно прав — обратитесь к владельцу магазина")
        return user
    return dep


def staff_name(u: User) -> str:
    return u.staff_name or u.name or fmt_phone(u.phone)


# ---------- подключение магазина ----------
def free_phone(db: DB, raw: str) -> str:
    phone = norm_phone(raw)
    u = find_user(db, phone)
    if u and u.blocked:
        raise HTTPException(403, "Этот номер заблокирован. Поддержка: +996 312 000 000")
    if u and u.seller_id:
        raise HTTPException(409, "Этот номер уже привязан к магазину — войдите в кабинет")
    return phone


@router.post("/register/start")
def register_start(body: PhoneIn, db: DB = Depends(get_db)):
    code = create_otp(db, free_phone(db, body.phone), "shop")
    return {"sent": True, **({"dev_code": code} if DEV_MODE else {})}


class CheckIn(PhoneIn):
    code: str


@router.post("/register/check")
def register_check(body: CheckIn, db: DB = Depends(get_db)):
    """SMS-код живёт 5 минут, а анкета длинная: меняем его на билет, действующий час."""
    phone = free_phone(db, body.phone)
    check_otp(db, phone, "shop", body.code.strip())
    ticket = secrets.token_hex(4)
    db.add(Otp(phone=phone, purpose="shop-ticket", code=ticket, expires_at=utcnow() + timedelta(hours=1)))
    db.commit()
    return {"ticket": ticket}


class DocsIn(BaseModel):
    reg: str
    id: str
    store: str


class RegisterIn(PhoneIn):
    ticket: str
    kind: str
    legal_name: str = Field(min_length=3, max_length=120)
    inn: str
    head: str = Field(max_length=80)
    name: str = Field(min_length=2, max_length=80)
    city: str
    address: str = Field(min_length=5, max_length=110)
    hours: str = Field(default="", max_length=40)
    bank: str
    account: str
    docs: DocsIn
    agree: bool


def check_requisites(bank: str, account: str) -> tuple[str, str]:
    acc = re.sub(r"\s", "", account or "")
    if bank not in BANKS:
        raise HTTPException(422, "Выберите банк")
    if not re.fullmatch(r"\d{16}", acc):
        raise HTTPException(422, "Расчётный счёт — 16 цифр")
    return bank, acc


@router.post("/register")
def register(body: RegisterIn, db: DB = Depends(get_db)):
    phone = free_phone(db, body.phone)
    inn = re.sub(r"\s", "", body.inn)
    if body.kind not in ("ИП", "ОсОО"):
        raise HTTPException(422, "Выберите ИП или ОсОО")
    if body.kind == "ИП" and not (re.fullmatch(r"[12]\d{13}", inn) and T.birth_date(inn)):
        raise HTTPException(422, "ИНН предпринимателя — это его ПИН: 14 цифр, начинается с 1 или 2")
    if body.kind == "ОсОО" and not re.fullmatch(r"0\d{13}", inn):
        raise HTTPException(422, "ИНН организации — 14 цифр, начинается с 0")
    if len(body.head.split()) < 2:
        raise HTTPException(422, "Укажите фамилию и имя руководителя")
    if body.city not in CITIES:
        raise HTTPException(422, "Выберите город")
    bank, account = check_requisites(body.bank, body.account)
    if not body.agree:
        raise HTTPException(422, "Примите условия партнёрского договора")
    if db.scalars(select(Seller).where(Seller.inn == inn)).first():
        raise HTTPException(409, "Магазин с этим ИНН уже подключён. Попросите владельца добавить вас в сотрудники")
    for v in body.docs.model_dump().values():
        images.decode(v)  # сначала проверяем файлы: билет одноразовый
    check_otp(db, phone, "shop-ticket", body.ticket.strip())
    docs = {k: images.save(v, UPLOAD_DIR / "sellers") for k, v in body.docs.model_dump().items()}
    s = Seller(name=clean(body.name), legal_name=body.legal_name.strip(), inn=inn, address=f"{body.city}, {body.address.strip()}", phone=phone,
               contact=body.head.strip(), head=body.head.strip(), bank=bank, account=account, kind=body.kind, hours=body.hours.strip(),
               docs=docs, commission_pct=DEFAULT_COMMISSION, status="pending", applied_at=utcnow())
    db.add(s)
    db.flush()
    u = find_user(db, phone)
    if not u:
        u = User(phone=phone, name=s.head, role="seller", credit_limit=0, card="")
        db.add(u)
    u.seller_id, u.seller_role, u.staff_name = s.id, "owner", s.head
    db.commit()
    return new_session(db, u)


@router.get("/me")
def me(user: User = Depends(seller_user), db: DB = Depends(get_db)):
    s = db.get(Seller, user.seller_id)
    if DEV_MODE and s.status == "pending" and s.applied_at and utcnow() - s.applied_at > REVIEW_TIME:
        s.status = "active"  # демо: настоящую проверку заявок будет делать сотрудник Bereke
        db.commit()
    out = {"name": s.name, "legal_name": s.legal_name, "address": s.address, "hours": s.hours, "status": s.status, "applied": bool(s.applied_at),
           "contact": staff_name(user), "phone": fmt_phone(user.phone), "role": user.seller_role, "perms": sorted(PERMS[user.seller_role])}
    if user.seller_role == "owner":
        out.update({"inn": s.inn, "kind": s.kind, "head": s.head, "bank": s.bank, "account_mask": mask(s.account)})
    return out


def mask(acc: str) -> str:
    return f"•••• {acc[-4:]}" if acc else ""


class ShopIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    address: str = Field(min_length=5, max_length=160)
    hours: str = Field(default="", max_length=40)


@router.put("/shop")
def edit_shop(body: ShopIn, user: User = Depends(need("shop")), db: DB = Depends(get_db)):
    s = db.get(Seller, user.seller_id)
    s.name, s.address, s.hours = clean(body.name), body.address.strip(), body.hours.strip()
    db.commit()
    return me(user, db)


@router.post("/shop/requisites-code")
def requisites_code(user: User = Depends(need("shop")), db: DB = Depends(get_db)):
    code = create_otp(db, user.phone, "requisites")
    return {"sent": True, "phone": fmt_phone(user.phone), **({"dev_code": code} if DEV_MODE else {})}


class RequisitesIn(BaseModel):
    bank: str
    account: str
    code: str


@router.put("/shop/requisites")
def edit_requisites(body: RequisitesIn, user: User = Depends(need("shop")), db: DB = Depends(get_db)):
    """Счёт для выплат меняется только с кодом из SMS: украденный телефон кассира не уведёт деньги магазина."""
    bank, account = check_requisites(body.bank, body.account)
    check_otp(db, user.phone, "requisites", body.code.strip())
    s = db.get(Seller, user.seller_id)
    s.bank, s.account = bank, account
    db.commit()
    return me(user, db)


# ---------- сотрудники ----------
class StaffIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    role: str


class NewStaffIn(StaffIn, PhoneIn):
    pass


def check_staff(body: StaffIn) -> str:
    if body.role not in ("manager", "cashier"):
        raise HTTPException(422, "Выберите роль: менеджер или кассир")
    if len(body.name.strip()) < 2:
        raise HTTPException(422, "Укажите имя сотрудника")
    return body.name.strip()


@router.get("/staff")
def staff(user: User = Depends(need("staff")), db: DB = Depends(get_db)):
    cnt = dict(db.execute(select(Application.handed_by_id, func.count()).where(Application.seller_id == user.seller_id).group_by(Application.handed_by_id)).all())
    rows = db.scalars(select(User).where(User.seller_id == user.seller_id))
    order = {"owner": 0, "manager": 1, "cashier": 2}
    return [{"id": u.id, "name": staff_name(u), "phone": fmt_phone(u.phone), "role": u.seller_role, "handed": cnt.get(u.id, 0), "you": u.id == user.id}
            for u in sorted(rows, key=lambda x: (order.get(x.seller_role, 3), x.id))]


@router.post("/staff")
def add_staff(body: NewStaffIn, user: User = Depends(need("staff")), db: DB = Depends(get_db)):
    name, phone = check_staff(body), norm_phone(body.phone)
    u = find_user(db, phone)
    if u and u.blocked:
        raise HTTPException(409, "Этот номер нельзя добавить")
    if u and u.seller_id:
        raise HTTPException(409, "Этот сотрудник уже добавлен" if u.seller_id == user.seller_id else "Этот номер уже работает в другом магазине")
    if not u:
        u = User(phone=phone, name=name, role="seller", credit_limit=0, card="")
        db.add(u)
    u.seller_id, u.seller_role, u.staff_name = user.seller_id, body.role, name
    db.commit()
    return staff(user, db)


def own_staff(db: DB, user: User, uid: int) -> User:
    u = db.get(User, uid)
    if not u or u.seller_id != user.seller_id:
        raise HTTPException(404, "Сотрудник не найден")
    if u.seller_role == "owner":
        raise HTTPException(400, "Владельца магазина нельзя изменить или удалить")
    return u


@router.put("/staff/{uid}")
def edit_staff(uid: int, body: StaffIn, user: User = Depends(need("staff")), db: DB = Depends(get_db)):
    u = own_staff(db, user, uid)
    u.staff_name, u.seller_role = check_staff(body), body.role
    db.commit()
    return staff(user, db)


@router.delete("/staff/{uid}")
def remove_staff(uid: int, user: User = Depends(need("staff")), db: DB = Depends(get_db)):
    """Доступ пропадает сразу. Покупательский аккаунт с этим номером, если он есть, не затрагивается."""
    u = own_staff(db, user, uid)
    u.seller_id, u.seller_role, u.staff_name = None, None, ""
    db.commit()
    return staff(user, db)


# ---------- каталог ----------
def clean(v: str) -> str:
    """Текст магазина попадает в приложение покупателя: убираем символы разметки и кода."""
    return re.sub(r"\s+", " ", re.sub(r"[<>\\`]", "", (v or "").replace("'", "’"))).strip()


def own_product(db: DB, user: User, pid: int) -> Product:
    p = db.get(Product, pid)
    if not p or p.seller_id != user.seller_id or p.deleted:
        raise HTTPException(404, "Товар не найден")
    return p


@router.get("/products")
def products(user: User = Depends(need("catalog")), db: DB = Depends(get_db)):
    sold = sold_count(db, user.seller_id)
    rows = db.scalars(select(Product).where(Product.seller_id == user.seller_id, Product.deleted == False).order_by(Product.id.desc()))  # noqa: E712
    return [{**product_out(p, full=True), "sold": sold.get(p.id, 0)} for p in rows]


def sold_count(db: DB, seller_id: int) -> dict[int, int]:
    return dict(db.execute(select(Application.product_id, func.count()).where(Application.seller_id == seller_id, Application.status == "signed")
                           .group_by(Application.product_id)).all())


class SellerProductIn(ProductIn):
    seller_id: None = None
    price: int = Field(gt=0, le=10_000_000)
    description: str = Field(default="", max_length=1500)
    photos: list[str] = Field(default=[], max_length=4)  # новые — data URL, прежние — media/...
    stocks: list[int | None] = []


def product_data(body: SellerProductIn, old: Product | None = None) -> dict:
    d = body.model_dump()
    if d["category"] not in CATEGORY_IDS:
        raise HTTPException(422, "Неизвестная категория")
    for k in ("brand", "name", "option_label", "color_name"):
        d[k] = clean(d[k])
    if not d["brand"] or not d["name"]:
        raise HTTPException(422, "Укажите бренд и модель")
    d["storages"] = [clean(x) for x in d["storages"]]
    if not all(0 < len(x) <= 20 for x in d["storages"]) or len(d["storages"]) > 12:
        raise HTTPException(422, "Название варианта — до 20 символов, вариантов — до 12")
    if len(set(d["storages"])) != len(d["storages"]):
        raise HTTPException(422, "Варианты не должны повторяться")
    n = len(d["storages"])
    if d["option_prices"] and (len(d["option_prices"]) != n or not all(0 < x <= 10_000_000 for x in d["option_prices"])):
        raise HTTPException(422, "Укажите цену каждого варианта")
    if d["option_prices"]:
        d["price"] = d["option_prices"][0]
    if d["stocks"] and (len(d["stocks"]) != n or not all(x is None or 0 <= x <= 100_000 for x in d["stocks"])):
        raise HTTPException(422, "Проверьте остатки")
    d["colors"] = [{"name": clean(c["name"]), "hex": c["hex"] if re.fullmatch(r"#[0-9A-Fa-f]{6}", c["hex"]) else "#5A5D62"} for c in d["colors"][:10]]
    d["colors"] = [c for c in d["colors"] if c["name"]]
    if d["colors"]:
        d["color_name"], d["color_hex"] = d["colors"][0]["name"], d["colors"][0]["hex"]
    if not re.fullmatch(r"#[0-9A-Fa-f]{6}", d["color_hex"]):
        d["color_hex"] = "#5A5D62"
    d["description"] = re.sub(r"[<>]", "", d["description"]).strip()
    kept = set(old.photos or []) if old else set()
    d["photos"] = [x if x in kept else "media/" + images.save(x, MEDIA_DIR) for x in d["photos"]]
    d["popular"] = old.popular if old else 5  # место в витрине магазин сам себе не назначает
    d.pop("seller_id")
    return d


@router.post("/products")
def add_product(body: SellerProductIn, user: User = Depends(need("catalog")), db: DB = Depends(get_db)):
    p = Product(**product_data(body), seller_id=user.seller_id)
    db.add(p)
    db.commit()
    return {**product_out(p, full=True), "sold": 0}


class ImportIn(BaseModel):
    items: list[SellerProductIn] = Field(min_length=1, max_length=300)


@router.post("/products/import")
def import_products(body: ImportIn, user: User = Depends(need("catalog")), db: DB = Depends(get_db)):
    """Загрузка из Excel: товар с тем же брендом и моделью обновляется, фото и описание сохраняются."""
    key = lambda b, n: (b + " " + n).lower()
    mine = {key(p.brand, p.name): p for p in db.scalars(select(Product).where(Product.seller_id == user.seller_id, Product.deleted == False))}  # noqa: E712
    added = updated = 0
    for it in body.items:
        old = mine.get(key(clean(it.brand), clean(it.name)))
        d = product_data(it, old)
        if old:
            d.pop("photos"), d.pop("active")
            if not d["description"]:
                d.pop("description")
            for k, v in d.items():
                setattr(old, k, v)
            updated += 1
        else:
            p = Product(**d, seller_id=user.seller_id)
            db.add(p)
            mine[key(p.brand, p.name)] = p
            added += 1
    db.commit()
    return {"added": added, "updated": updated}


class ProductPatch(BaseModel):
    active: bool | None = None
    price: int | None = Field(default=None, gt=0, le=10_000_000)
    full: SellerProductIn | None = None  # полное редактирование карточки


@router.put("/products/{pid}")
def edit_product(pid: int, body: ProductPatch, user: User = Depends(need("catalog")), db: DB = Depends(get_db)):
    p = own_product(db, user, pid)
    if body.full is not None:
        for k, v in product_data(body.full, p).items():
            setattr(p, k, v)
    if body.active is not None:
        p.active = body.active
    if body.price is not None:
        shift = body.price - p.price
        if p.option_prices:
            if min(p.option_prices) + shift <= 0:
                raise HTTPException(422, "Проверьте цены вариантов")
            p.option_prices = [x + shift for x in p.option_prices]
        p.price = body.price
    db.commit()
    return {**product_out(p, full=True), "sold": sold_count(db, user.seller_id).get(p.id, 0)}


@router.delete("/products/{pid}")
def delete_product(pid: int, user: User = Depends(need("catalog")), db: DB = Depends(get_db)):
    p = own_product(db, user, pid)
    p.deleted, p.active = True, False  # история продаж и отчёты сохраняют ссылку на товар
    db.commit()
    return {"ok": True}


@router.get("/sales")
def sales(user: User = Depends(need("stats")), db: DB = Depends(get_db)):
    rows = db.scalars(select(Application).where(Application.seller_id == user.seller_id, Application.status == "signed").order_by(Application.id.desc()))
    out = []
    for a in rows:
        parts = (a.user.name or "").split()
        buyer = f"{parts[1]} {parts[0][0]}." if len(parts) >= 2 else (parts[0] if parts else "Покупатель")
        out.append({"number": a.number, "signed_at": (a.installment.created_at if a.installment else a.created_at).isoformat() + "Z",
                    "product_id": a.product_id, "device": a.device, "color": a.color, "category": a.product.category,
                    "price": a.price, "months": a.months, "buyer": buyer})
    return out


# ---------- выплаты ----------
def net(a: Application) -> int:
    """Сколько кредитор перечисляет магазину: цена − первый взнос (он уже в кассе) − вознаграждение по партнёрскому договору."""
    return a.price - a.down_amount - services.commission(a.price, a.commission_pct)


def last_monday(moment: datetime | None = None) -> datetime:
    """Полночь последнего понедельника по Бишкеку, в UTC."""
    local = (moment or utcnow()) + KG
    day = datetime(local.year, local.month, local.day) - timedelta(days=local.weekday())
    return day - KG


def run_payouts(db: DB, seller_id: int):
    """Демо: еженедельный перевод за товары, выданные до понедельника. В продакшене запись создаётся по факту перевода кредитора."""
    if not DEV_MODE:
        return
    cutoff = last_monday()
    due = list(db.scalars(select(Application).where(Application.seller_id == seller_id, Application.status == "signed",
                                                    Application.payout_id.is_(None), Application.handed_at < cutoff)))
    back = [r for r in open_deductions(db, seller_id) if r.confirmed_at < cutoff]
    amount = sum(net(a) for a in due) - sum(net(db.get(Application, r.application_id)) for r in back)
    if not due or amount <= 0:
        return
    n = (db.scalar(select(func.max(Payout.id))) or 0) + 1
    p = Payout(seller_id=seller_id, amount=amount, reference=f"ПП-{n:06d}", created_at=cutoff + timedelta(hours=11, minutes=30))
    db.add(p)
    db.flush()
    for a in due:
        a.payout_id = p.id
    for r in back:
        r.deducted_payout_id = p.id
    db.commit()


def open_deductions(db: DB, seller_id: int) -> list[ReturnRequest]:
    """Возвраты товаров, за которые магазин уже получил деньги: сумма удерживается из ближайшей выплаты."""
    return list(db.scalars(select(ReturnRequest).join(Application, Application.id == ReturnRequest.application_id).where(
        ReturnRequest.seller_id == seller_id, ReturnRequest.kind == "return", ReturnRequest.status == "confirmed",
        ReturnRequest.deducted_payout_id.is_(None), Application.payout_id.is_not(None))))


@router.get("/payouts")
def payouts(user: User = Depends(need("payouts")), db: DB = Depends(get_db)):
    run_payouts(db, user.seller_id)
    s = db.get(Seller, user.seller_id)
    item = lambda a: {"number": a.number, "device": a.device, "price": a.price, "down": a.down_amount, "amount": net(a),
                      "handed_at": a.handed_at.isoformat() + "Z" if a.handed_at else None}
    minus = lambda r: {**item(db.get(Application, r.application_id)), "amount": -net(db.get(Application, r.application_id)), "returned": True}
    wait = db.scalars(select(Application).where(Application.seller_id == s.id, Application.status == "signed", Application.payout_id.is_(None)).order_by(Application.handed_at.desc()))
    pending = [item(a) for a in wait] + [minus(r) for r in open_deductions(db, s.id)]
    items: dict[int, list] = {}
    for a in db.scalars(select(Application).where(Application.seller_id == s.id, Application.payout_id.is_not(None)).order_by(Application.id)):
        items.setdefault(a.payout_id, []).append(item(a))
    for r in db.scalars(select(ReturnRequest).where(ReturnRequest.seller_id == s.id, ReturnRequest.deducted_payout_id.is_not(None))):
        items.setdefault(r.deducted_payout_id, []).append(minus(r))
    rows = db.scalars(select(Payout).where(Payout.seller_id == s.id).order_by(Payout.created_at.desc(), Payout.id.desc()))
    return {"bank": s.bank, "account_mask": mask(s.account), "next_date": (last_monday() + KG + timedelta(days=7)).date().isoformat(),
            "expected": sum(x["amount"] for x in pending), "pending": pending,
            "payouts": [{"id": p.id, "reference": p.reference, "amount": p.amount, "at": p.created_at.isoformat() + "Z", "items": items.get(p.id, [])} for p in rows]}

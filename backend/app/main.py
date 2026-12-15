import os
import random
import secrets
import uuid
from datetime import datetime, timedelta, date
from pathlib import Path

from fastapi import FastAPI, Depends, HTTPException, Header, UploadFile, File
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session as DB

from . import services
from .db import Base, engine, get_db, SessionLocal
from .models import utcnow  # noqa
from .models import User, Session, Otp, Product, Application, Installment, Payment

DEV_MODE = os.getenv("BEREKE_DEV", "1") == "1"  # dev: OTP codes are returned in API response
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
WEB_DIR = Path(__file__).resolve().parent.parent.parent / "web"
ADMIN_PHONE = "+996555000000"

app = FastAPI(title="Bereke API", version="0.1.0")


# ---------- helpers ----------
def norm_phone(p: str) -> str:
    digits = "".join(c for c in p if c.isdigit())
    if digits.startswith("996") and len(digits) == 12:
        return "+" + digits
    if len(digits) == 9:
        return "+996" + digits
    raise HTTPException(422, "Неверный номер телефона (формат +996 XXX XXX XXX)")


def fmt_phone(p: str) -> str:
    return f"{p[:4]} {p[4:7]} {p[7:10]} {p[10:]}"


def product_colors(p: Product) -> list[dict]:
    return p.colors or [{"name": p.color_name, "hex": p.color_hex}]


def product_out(p: Product) -> dict:
    return {
        "id": p.id, "brand": p.brand, "name": p.name, "price": p.price,
        "color_name": p.color_name, "color_hex": p.color_hex, "colors": product_colors(p),
        "storages": p.storages, "popular": p.popular, "active": p.active,
    }


def create_otp(db: DB, phone: str, purpose: str) -> str:
    code = f"{random.randint(0, 9999):04d}"
    db.add(Otp(phone=phone, purpose=purpose, code=code, expires_at=utcnow() + timedelta(minutes=5)))
    db.commit()
    return code  # real deployment: send via SMS gateway (Nikita.kg / SMSPro.kg)


def check_otp(db: DB, phone: str, purpose: str, code: str):
    otp = db.scalars(
        select(Otp).where(Otp.phone == phone, Otp.purpose == purpose, Otp.used == False)  # noqa: E712
        .order_by(Otp.id.desc())
    ).first()
    if not otp or otp.expires_at < utcnow() or otp.attempts >= 5:
        raise HTTPException(400, "Код недействителен или истёк, запросите новый")
    otp.attempts += 1
    if otp.code != code:
        db.commit()
        raise HTTPException(400, "Неверный код")
    otp.used = True
    db.commit()


def current_user(authorization: str = Header(default=""), db: DB = Depends(get_db)) -> User:
    token = authorization.removeprefix("Bearer ").strip()
    s = db.get(Session, token) if token else None
    if not s:
        raise HTTPException(401, "Требуется авторизация")
    return db.get(User, s.user_id)


def admin_user(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Только для сотрудников Bereke")
    return user


def paid_count(inst: Installment) -> int:
    return sum(1 for p in inst.payments if p.paid_at)


def installment_out(inst: Installment) -> dict:
    a = inst.application
    unpaid = [p for p in inst.payments if not p.paid_at]
    nxt = unpaid[0] if unpaid else None
    return {
        "id": inst.id, "number": a.number, "device": a.device, "color": a.color,
        "product": product_out(a.product), "price": a.price, "down_amount": a.down_amount,
        "financed": round(a.total - a.down_amount),
        "total": round(a.total), "monthly": round(a.monthly),
        "months_total": len(inst.payments), "months_paid": paid_count(inst),
        "next_date": nxt.due_date.isoformat() if nxt else None,
        "next_amount": nxt.amount if nxt else 0,
        "remaining": sum(p.amount for p in unpaid),
        "auto_pay": inst.auto_pay,
        "status": "Погашена" if inst.status == "closed" else "Активна",
        "schedule": [
            {"number": p.number, "due_date": p.due_date.isoformat(), "amount": p.amount, "paid": bool(p.paid_at)}
            for p in inst.payments
        ],
    }


STATUS_RU = {"new": "Новая", "review": "На проверке", "approved": "Одобрено", "rejected": "Отказ", "signed": "Подписано"}


def application_out(a: Application, admin: bool = False) -> dict:
    out = {
        "id": a.id, "number": a.number, "device": a.device, "storage": a.storage, "color": a.color,
        "product_id": a.product_id, "price": a.price, "financed": round(a.total - a.down_amount),
        "months": a.months, "down_pct": a.down_pct, "down_amount": a.down_amount,
        "monthly": round(a.monthly), "overpayment": round(a.overpayment), "total": round(a.total),
        "status": a.status, "status_ru": STATUS_RU[a.status], "score_note": a.score_note,
        "created_at": a.created_at.isoformat(),
    }
    if admin:
        out.update({
            "client": a.user.name or "Без имени", "phone": fmt_phone(a.user.phone),
            "kyc": "Проверен" if kyc_done(a.user) else "Не пройден", "pin": a.user.pin or "",
            "score": a.score, "employer": a.employer, "income": a.income, "contact": a.contact,
        })
    return out


# ---------- auth ----------
class PhoneIn(BaseModel):
    phone: str


class VerifyIn(PhoneIn):
    code: str


@app.post("/api/auth/request-otp")
def request_otp(body: PhoneIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    code = create_otp(db, phone, "login")
    return {"sent": True, **({"dev_code": code} if DEV_MODE else {})}


@app.post("/api/auth/verify")
def verify(body: VerifyIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    check_otp(db, phone, "login", body.code.strip())
    user = db.scalars(select(User).where(User.phone == phone)).first()
    if not user:
        user = User(phone=phone)
        db.add(user)
        db.commit()
    token = secrets.token_hex(24)
    db.add(Session(token=token, user_id=user.id))
    db.commit()
    return {"token": token, "user": me_out(user)}


def kyc_done(u: User) -> bool:
    return bool(u.kyc_id and u.kyc_id_back and u.kyc_selfie)


def me_out(u: User) -> dict:
    return {
        "id": u.id, "phone": fmt_phone(u.phone), "name": u.name, "role": u.role,
        "credit_limit": u.credit_limit, "card": u.card, "pin": u.pin or "",
        "kyc_id": bool(u.kyc_id), "kyc_id_back": bool(u.kyc_id_back), "kyc_selfie": bool(u.kyc_selfie),
    }


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    pin: str | None = Field(default=None, pattern=r"^[12]\d{13}$")


@app.get("/api/me")
def me(user: User = Depends(current_user)):
    return me_out(user)


@app.patch("/api/me")
def update_me(body: ProfileIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    if body.name is not None:
        user.name = body.name.strip()
    if body.pin is not None:
        user.pin = body.pin
    db.commit()
    return me_out(user)


@app.post("/api/me/card")
def change_card(user: User = Depends(current_user), db: DB = Depends(get_db)):
    user.card = "Visa MBank •••• 9104" if "4821" in user.card else "Элкарт •••• 4821"
    db.commit()
    return me_out(user)


KYC_FIELDS = {"id": "kyc_id", "id_back": "kyc_id_back", "selfie": "kyc_selfie"}


@app.post("/api/kyc/{kind}")
async def upload_kyc(kind: str, file: UploadFile = File(...), user: User = Depends(current_user),
                     db: DB = Depends(get_db)):
    if kind not in KYC_FIELDS:
        raise HTTPException(404, "Неизвестный тип документа")
    data = await file.read()
    if not data or len(data) > 8 * 1024 * 1024:
        raise HTTPException(400, "Файл пустой или больше 8 МБ")
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(400, "Нужно изображение")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    path = UPLOAD_DIR / f"{user.id}-{kind}-{uuid.uuid4().hex[:8]}"
    path.write_bytes(data)
    setattr(user, KYC_FIELDS[kind], str(path))
    db.commit()
    return me_out(user)


# ---------- catalog ----------
@app.get("/api/products")
def products(db: DB = Depends(get_db)):
    rows = db.scalars(select(Product).where(Product.active == True).order_by(Product.popular.desc()))  # noqa: E712
    return [product_out(p) for p in rows]


class CalcIn(BaseModel):
    product_id: int
    storage: str
    color: str | None = None
    months: int
    down_pct: int = 0


@app.post("/api/calc")
def calc(body: CalcIn, db: DB = Depends(get_db)):
    p = db.get(Product, body.product_id)
    if not p or not p.active or body.storage not in p.storages:
        raise HTTPException(404, "Товар не найден")
    try:
        return services.calc(services.final_price(p.price, p.storages, body.storage), body.months, body.down_pct)
    except ValueError as e:
        raise HTTPException(422, str(e))


# ---------- applications ----------
class ApplicationIn(CalcIn):
    employer: str = Field(min_length=2, max_length=200)
    income: int = Field(gt=0)
    contact: str = Field(min_length=3, max_length=200)


@app.post("/api/applications")
def create_application(body: ApplicationIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    if not kyc_done(user):
        raise HTTPException(400, "Загрузите обе стороны ID-карты и селфи с документом")
    if not user.name or not user.pin:
        raise HTTPException(400, "Укажите ФИО и ПИН как в паспорте")
    p = db.get(Product, body.product_id)
    if not p or not p.active or body.storage not in p.storages:
        raise HTTPException(404, "Товар не найден")
    try:
        c = services.calc(services.final_price(p.price, p.storages, body.storage), body.months, body.down_pct)
    except ValueError as e:
        raise HTTPException(422, str(e))
    colors = [c["name"] for c in product_colors(p)]
    color = body.color if body.color in colors else colors[0]
    pts, decision, note = services.score(body.income, c["monthly"], c["total"], user.credit_limit)
    n = (db.scalar(select(func.count(Application.id))) or 0) + 1
    app_row = Application(
        number=f"BR-{4900 + n}-{date.today().year % 100:02d}", user_id=user.id, product_id=p.id,
        device=f"{p.name} {body.storage}", storage=body.storage, color=color, price=c["price"], months=c["months"],
        down_pct=c["down_pct"], down_amount=c["down_amount"], monthly=c["monthly"],
        overpayment=c["overpayment"], total=c["total"], employer=body.employer.strip(),
        income=body.income, contact=body.contact.strip(), score=pts, score_note=note, status=decision,
    )
    db.add(app_row)
    db.commit()
    return application_out(app_row)


@app.get("/api/applications")
def my_applications(user: User = Depends(current_user), db: DB = Depends(get_db)):
    rows = db.scalars(select(Application).where(Application.user_id == user.id).order_by(Application.id.desc()))
    return [application_out(a) for a in rows]


def own_application(db: DB, user: User, app_id: int) -> Application:
    a = db.get(Application, app_id)
    if not a or a.user_id != user.id:
        raise HTTPException(404, "Заявка не найдена")
    return a


@app.post("/api/applications/{app_id}/sign-code")
def sign_code(app_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    a = own_application(db, user, app_id)
    if a.status != "approved":
        raise HTTPException(400, "Заявка не одобрена")
    code = create_otp(db, user.phone, f"sign:{a.id}")
    return {"sent": True, **({"dev_code": code} if DEV_MODE else {})}


class SignIn(BaseModel):
    code: str


@app.post("/api/applications/{app_id}/sign")
def sign(app_id: int, body: SignIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    a = own_application(db, user, app_id)
    if a.status != "approved":
        raise HTTPException(400, "Заявка не одобрена или уже подписана")
    check_otp(db, user.phone, f"sign:{a.id}", body.code.strip())
    inst = Installment(application_id=a.id, user_id=user.id)
    for row in services.build_schedule(date.today(), a.months, a.total, a.down_amount):
        inst.payments.append(Payment(**row))
    a.status = "signed"
    db.add(inst)
    db.commit()
    return installment_out(inst)


# ---------- installments / payments ----------
def own_installment(db: DB, user: User, inst_id: int) -> Installment:
    inst = db.get(Installment, inst_id)
    if not inst or inst.user_id != user.id:
        raise HTTPException(404, "Рассрочка не найдена")
    return inst


@app.get("/api/installments")
def installments(user: User = Depends(current_user), db: DB = Depends(get_db)):
    rows = db.scalars(select(Installment).where(Installment.user_id == user.id).order_by(Installment.id.desc()))
    return [installment_out(i) for i in rows]


def close_if_done(inst: Installment):
    if all(p.paid_at for p in inst.payments):
        inst.status = "closed"


@app.post("/api/installments/{inst_id}/pay")
def pay_one(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    nxt = next((p for p in inst.payments if not p.paid_at), None)
    if not nxt:
        raise HTTPException(400, "Рассрочка уже погашена")
    nxt.paid_at = utcnow()  # real deployment: charge the linked card via acquirer
    close_if_done(inst)
    db.commit()
    return installment_out(inst)


@app.post("/api/installments/{inst_id}/pay-early")
def pay_early(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    now = utcnow()
    unpaid = [p for p in inst.payments if not p.paid_at]
    if not unpaid:
        raise HTTPException(400, "Рассрочка уже погашена")
    for p in unpaid:
        p.paid_at = now
    close_if_done(inst)
    db.commit()
    return installment_out(inst)


@app.post("/api/installments/{inst_id}/autopay")
def toggle_autopay(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    inst.auto_pay = not inst.auto_pay
    db.commit()
    return installment_out(inst)


# ---------- admin ----------
@app.get("/api/admin/stats")
def admin_stats(_: User = Depends(admin_user), db: DB = Depends(get_db)):
    issued = db.scalar(select(func.coalesce(func.sum(Application.total), 0)).where(Application.status == "signed")) or 0
    by_status = dict(db.execute(select(Application.status, func.count()).group_by(Application.status)).all())
    today = date.today()
    overdue = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.paid_at.is_(None), Payment.due_date < today)
    ) or 0
    outstanding = db.scalar(select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.paid_at.is_(None))) or 0
    return {
        "issued_total": round(issued), "applications": by_status,
        "overdue_amount": overdue, "outstanding": outstanding,
        "npl_pct": round(overdue / outstanding * 100, 1) if outstanding else 0.0,
        "products": db.scalar(select(func.count(Product.id)).where(Product.active == True)),  # noqa: E712
    }


@app.get("/api/admin/applications")
def admin_applications(status: str | None = None, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    q = select(Application).order_by(Application.id.desc())
    if status:
        q = q.where(Application.status == status)
    return [application_out(a, admin=True) for a in db.scalars(q)]


@app.post("/api/admin/applications/{app_id}/{decision}")
def admin_decide(app_id: int, decision: str, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    if decision not in ("approve", "reject"):
        raise HTTPException(404, "Неизвестное действие")
    a = db.get(Application, app_id)
    if not a:
        raise HTTPException(404, "Заявка не найдена")
    if a.status not in ("review", "new"):
        raise HTTPException(400, "Заявка уже обработана")
    a.status = "approved" if decision == "approve" else "rejected"
    db.commit()
    return application_out(a, admin=True)


class ColorIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    hex: str = "#27272A"


class ProductIn(BaseModel):
    brand: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=80)
    price: int = Field(gt=0)
    color_name: str
    color_hex: str = "#27272A"
    storages: list[str] = Field(min_length=1)
    colors: list[ColorIn] = []
    popular: int = 5
    active: bool = True


@app.get("/api/admin/products")
def admin_products(_: User = Depends(admin_user), db: DB = Depends(get_db)):
    return [product_out(p) for p in db.scalars(select(Product).order_by(Product.id))]


@app.post("/api/admin/products")
def admin_add_product(body: ProductIn, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    p = Product(**body.model_dump())
    db.add(p)
    db.commit()
    return product_out(p)


@app.put("/api/admin/products/{pid}")
def admin_edit_product(pid: int, body: ProductIn, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Товар не найден")
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    db.commit()
    return product_out(p)


class LimitIn(BaseModel):
    credit_limit: int = Field(gt=0, le=10_000_000)


@app.get("/api/admin/clients")
def admin_clients(_: User = Depends(admin_user), db: DB = Depends(get_db)):
    return [{"id": u.id, "name": u.name, "phone": fmt_phone(u.phone), "credit_limit": u.credit_limit}
            for u in db.scalars(select(User).where(User.role == "client").order_by(User.id.desc()))]


@app.put("/api/admin/clients/{uid}/limit")
def admin_set_limit(uid: int, body: LimitIn, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    u = db.get(User, uid)
    if not u:
        raise HTTPException(404, "Клиент не найден")
    u.credit_limit = body.credit_limit
    db.commit()
    return {"id": u.id, "credit_limit": u.credit_limit}


# ---------- seed & static ----------
SEED_PRODUCTS = [  # brand, name, price, storages, popularity, colors
    ("Apple", "iPhone 16 Pro", 124900, ["128 ГБ", "256 ГБ", "512 ГБ", "1 ТБ"], 10,
     [("Desert Titanium", "#C8A68A"), ("Natural Titanium", "#BDB6AA"), ("Black Titanium", "#3B3B3D")]),
    ("Apple", "iPhone 15", 79900, ["128 ГБ", "256 ГБ", "512 ГБ"], 9,
     [("Black", "#2E3035"), ("Blue", "#D5DEE6"), ("Pink", "#F2D9DA")]),
    ("Samsung", "Galaxy S24 Ultra", 108500, ["256 ГБ", "512 ГБ"], 8,
     [("Titanium Gray", "#7E7D79"), ("Titanium Black", "#2F3033"), ("Titanium Violet", "#4F4A5C")]),
    ("Samsung", "Galaxy A55 5G", 38900, ["128 ГБ", "256 ГБ"], 7,
     [("Awesome Navy", "#2B3445"), ("Awesome Lilac", "#CDBFE0"), ("Awesome Iceblue", "#C7DDEA")]),
    ("Xiaomi", "Xiaomi 14T Pro", 54500, ["256 ГБ", "512 ГБ"], 6,
     [("Titan Blue", "#3E5A7A"), ("Titan Black", "#2B2B2D"), ("Titan Gray", "#9A9C9E")]),
    ("Xiaomi", "Redmi Note 13 Pro+", 31900, ["256 ГБ", "512 ГБ"], 8,
     [("Moonlight White", "#EEECE8"), ("Midnight Black", "#232427"), ("Aurora Purple", "#9C86C7")]),
]


def seed(db: DB):
    if not db.scalar(select(func.count(Product.id))):
        for b, n, pr, st, po, cols in SEED_PRODUCTS:
            db.add(Product(brand=b, name=n, price=pr, color_name=cols[0][0], color_hex=cols[0][1], storages=st,
                           popular=po, colors=[{"name": c, "hex": h} for c, h in cols]))
    if not db.scalars(select(User).where(User.phone == ADMIN_PHONE)).first():
        db.add(User(phone=ADMIN_PHONE, name="Администратор Bereke", role="admin"))
    db.commit()


@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)


@app.get("/admin")
def admin_page():
    return FileResponse(WEB_DIR / "admin.html")


# Web client is served from the root; relative asset paths also let /web run on any static host (demo mode).
if WEB_DIR.exists():
    app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")

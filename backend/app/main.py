import logging
import re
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
from .models import User, Session, Otp, Product, Application, Installment, Payment, Notification, Card, Transaction, Seller
from . import payments as P
from . import notify as N
from . import history
from . import tunduk as T
from . import lenders as LND

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s: %(message)s")
DEV_MODE = os.getenv("BEREKE_DEV", "1") == "1"  # dev: OTP codes are returned in API response
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
WEB_DIR = Path(__file__).resolve().parent.parent.parent / "web"
DEMO_PHONE, DEMO_PASSWORD = "+996777123456", "Bereke2026"  # демо-клиент для презентации
DEMO_PROFILE = {  # демо-клиент зарегистрирован, но идентификацию по паспорту ещё не проходил
    "name": "Токтогулов Азамат Маратович", "pin": "22505199500482", "passport": "ID0123456", "city": "Бишкек",
    "address": "мкр. Джал-29, д. 14, кв. 7",
    "contacts": [{"relation": "Мама", "name": "Токтогулова Гульнара", "phone": "+996555123789"},
                 {"relation": "Супруга", "name": "Токтогулова Айпери", "phone": "+996700456321"}],
}
OWNER_PHONE, OWNER_PASSWORD = "+996700000000", "Owner2026"  # владелец: панель owner.html, вход по паролю + SMS-код
DEMO_HISTORY = os.getenv("BEREKE_DEMO_HISTORY", "1") == "1"  # загрузить демо-историю бизнеса в пустую базу
BLOCKED_MSG = "Аккаунт заблокирован. Обратитесь в поддержку Bereke: +996 312 000 000"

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
        "id": p.id, "category": p.category, "brand": p.brand, "name": p.name, "price": p.price,
        "option_label": p.option_label, "option_step": p.option_step, "option_prices": p.option_prices or [],
        "color_name": p.color_name, "color_hex": p.color_hex, "colors": product_colors(p),
        "storages": p.storages, "popular": p.popular, "active": p.active, "seller_id": p.seller_id,
        "seller": seller_card(p.seller),
    }


def seller_card(s) -> dict | None:
    """Кто продаёт товар — показывается покупателю в каталоге и в договоре."""
    if not s:
        return None
    return {"id": s.id, "name": s.name, "legal_name": s.legal_name, "address": s.address, "inn": s.inn}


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
    user = db.get(User, s.user_id)
    if user.blocked:
        raise HTTPException(403, BLOCKED_MSG)
    return user


def admin_user(user: User = Depends(current_user)) -> User:
    """Операции Bereke (модерация заявок, напоминания, лимиты) — в панели владельца."""
    if user.role != "owner":
        raise HTTPException(403, "Только для владельца Bereke")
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


STATUS_RU = {"new": "Новая", "offers": "Ждёт выбора банка", "awaiting": "Ждёт получения товара", "canceled": "Отменена", "review": "На проверке", "approved": "Одобрено", "rejected": "Отказ", "signed": "Подписано"}


def application_out(a: Application, admin: bool = False) -> dict:
    out = {
        "id": a.id, "number": a.number, "device": a.device, "storage": a.storage, "color": a.color,
        "product_id": a.product_id, "price": a.price, "financed": round(a.total - a.down_amount),
        "months": a.months, "down_pct": a.down_pct, "down_amount": a.down_amount,
        "monthly": round(a.monthly), "overpayment": round(a.overpayment), "total": round(a.total),
        "status": a.status, "status_ru": STATUS_RU[a.status], "score_note": a.score_note,
        "created_at": a.created_at.isoformat(), "contact_info": a.contact_info, "offers": a.offers or [],
        "lender": LND.lender_info(a.lender), "seller": seller_card(a.product.seller if a.product else None),
        "handover_deadline": a.handover_deadline.isoformat() + "Z" if a.handover_deadline else None,
        "handed_at": a.handed_at.isoformat() + "Z" if a.handed_at else None,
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
    if user and user.blocked:
        raise HTTPException(403, BLOCKED_MSG)
    if user and user.role == "owner":
        raise HTTPException(403, "Владелец входит по паролю и SMS-коду")
    if not user:  # аккаунт создаётся только регистрацией (личные данные + контакты семьи)
        raise HTTPException(404, "Аккаунт с этим номером не найден — зарегистрируйтесь")
    token = secrets.token_hex(24)
    db.add(Session(token=token, user_id=user.id))
    db.commit()
    return {"token": token, "user": me_out(user)}


MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 5


def new_session(db: DB, user: User) -> dict:
    token = secrets.token_hex(24)
    db.add(Session(token=token, user_id=user.id))
    db.commit()
    return {"token": token, "user": me_out(user)}


def find_user(db: DB, phone: str) -> User | None:
    return db.scalars(select(User).where(User.phone == phone)).first()


def set_password(user: User, password: str):
    problem = services.password_problem(password)
    if problem:
        raise HTTPException(422, problem)
    user.password_hash = services.hash_password(password)
    user.failed_logins = 0
    user.locked_until = None


class LoginIn(PhoneIn):
    password: str


@app.post("/api/auth/login")
def login(body: LoginIn, db: DB = Depends(get_db)):
    """Вход по телефону и паролю. После 5 неверных попыток вход блокируется на 5 минут."""
    phone = norm_phone(body.phone)
    user = find_user(db, phone)
    if user and user.locked_until and user.locked_until > utcnow():
        mins = max(1, round((user.locked_until - utcnow()).total_seconds() / 60))
        raise HTTPException(429, f"Слишком много попыток. Попробуйте через {mins} мин. или восстановите пароль")
    if user and not user.password_hash:
        raise HTTPException(400, "Для этого номера пароль не задан — войдите по SMS-коду или восстановите пароль")
    if not user or not services.check_password(body.password, user.password_hash):
        if user:
            user.failed_logins += 1
            if user.failed_logins >= MAX_FAILED_LOGINS:
                user.failed_logins, user.locked_until = 0, utcnow() + timedelta(minutes=LOCK_MINUTES)
            db.commit()
        raise HTTPException(401, "Неверный номер телефона или пароль")
    user.failed_logins, user.locked_until = 0, None
    if user.blocked:
        db.commit()
        raise HTTPException(403, BLOCKED_MSG)
    if user.role == "owner":  # второй фактор: код из SMS на телефон владельца
        db.commit()
        code = create_otp(db, phone, "2fa")
        return {"need_2fa": True, "phone": fmt_phone(phone), **({"dev_code": code} if DEV_MODE else {})}
    return new_session(db, user)


@app.post("/api/auth/2fa")
def login_2fa(body: VerifyIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    check_otp(db, phone, "2fa", body.code.strip())
    user = find_user(db, phone)
    if not user or user.blocked:
        raise HTTPException(403, BLOCKED_MSG)
    return new_session(db, user)


@app.post("/api/auth/register/start")
def register_start(body: PhoneIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    user = find_user(db, phone)
    if user and user.password_hash:
        raise HTTPException(409, "Этот номер уже зарегистрирован — войдите или восстановите пароль")
    code = create_otp(db, phone, "register")
    return {"sent": True, **({"dev_code": code} if DEV_MODE else {})}


class CodeIn(PhoneIn):
    code: str


@app.post("/api/auth/check-code/{purpose}")
def check_code(purpose: str, body: CodeIn, db: DB = Depends(get_db)):
    """Проверяет SMS-код без расходования: экран переходит к вводу пароля только с верным кодом."""
    if purpose not in ("register", "reset"):
        raise HTTPException(404, "Неизвестная операция")
    phone = norm_phone(body.phone)
    otp = db.scalars(select(Otp).where(Otp.phone == phone, Otp.purpose == purpose, Otp.used == False)  # noqa: E712
                     .order_by(Otp.id.desc())).first()
    if not otp or otp.expires_at < utcnow() or otp.attempts >= 5:
        raise HTTPException(400, "Код недействителен или истёк, запросите новый")
    if otp.code != body.code.strip():
        otp.attempts += 1
        db.commit()
        raise HTTPException(400, "Неверный код")
    return {"ok": True}


RELATIONS = ("Мама", "Папа", "Супруг", "Супруга", "Брат", "Сестра", "Сын", "Дочь", "Дядя", "Тётя", "Бабушка", "Дедушка", "Другой родственник", "Друг", "Коллега")
CITIES = ("Бишкек", "Ош", "Джалал-Абад", "Каракол", "Токмок", "Нарын", "Талас", "Баткен", "Кара-Балта", "Узген", "Кызыл-Кия", "Балыкчы", "Чолпон-Ата", "Другой")


class ContactIn(BaseModel):
    relation: str
    name: str = Field(min_length=2, max_length=80)
    phone: str


def clean_contact(c: ContactIn, own_phone: str) -> dict:
    if c.relation not in RELATIONS:
        raise HTTPException(422, "Укажите, кем вам приходится контакт")
    phone = norm_phone(c.phone)
    if phone == own_phone:
        raise HTTPException(422, "Номер контакта не должен совпадать с вашим")
    return {"relation": c.relation, "name": c.name.strip(), "phone": phone}


def clean_contacts(items: list[ContactIn], own_phone: str) -> list[dict]:
    out = [clean_contact(c, own_phone) for c in items]
    if len(out) < 2:
        raise HTTPException(422, "Укажите минимум 2 контакта членов семьи")
    if len(out) > 4:
        raise HTTPException(422, "Можно указать не больше 4 контактов")
    if len({c["phone"] for c in out}) != len(out):
        raise HTTPException(422, "Номера контактов не должны повторяться")
    return out


def check_identity(name: str, pin: str, passport: str, city: str, address: str) -> dict:
    name = " ".join(name.split())
    if len(name.split()) < 2:
        raise HTTPException(422, "Укажите фамилию, имя и отчество как в паспорте")
    if not re.fullmatch(r"[12]\d{13}", pin or "") or not T.birth_date(pin):
        raise HTTPException(422, "ПИН — 14 цифр с ID-карты, начинается с 1 или 2")
    a = T.age(pin)
    if a < 18 or a > 75:
        raise HTTPException(422, "Рассрочка доступна с 18 до 75 лет")
    passport = (passport or "").upper().replace(" ", "")
    if not re.fullmatch(r"(ID|AN|AC)\d{7}", passport):
        raise HTTPException(422, "Номер документа: ID и 7 цифр (например, ID1234567)")
    if city not in CITIES:
        raise HTTPException(422, "Выберите город")
    if len((address or "").strip()) < 5:
        raise HTTPException(422, "Укажите адрес проживания: улица, дом, квартира")
    return {"name": name, "pin": pin, "passport": passport, "city": city, "address": address.strip()}


class RegisterIn(CodeIn):
    password: str
    name: str = Field(default="", max_length=120)
    pin: str = ""
    passport: str = ""
    city: str = ""
    address: str = Field(default="", max_length=160)
    contacts: list[ContactIn] = []


@app.post("/api/auth/register")
def register(body: RegisterIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    if services.password_problem(body.password):
        raise HTTPException(422, services.password_problem(body.password))
    user = find_user(db, phone)
    if user and user.password_hash:
        raise HTTPException(409, "Этот номер уже зарегистрирован — войдите или восстановите пароль")
    data = check_identity(body.name, body.pin, body.passport, body.city, body.address)
    contacts = clean_contacts(body.contacts, phone)
    if db.scalars(select(User).where(User.pin == data["pin"], User.phone != phone)).first():
        raise HTTPException(409, "Аккаунт с этим ПИН уже есть — войдите со своего номера")
    check_otp(db, phone, "register", body.code.strip())
    if not user:
        user = User(phone=phone)
        db.add(user)
    for k, v in data.items():
        setattr(user, k, v)
    user.contacts = contacts
    set_password(user, body.password)
    db.commit()
    return {"registered": True, "phone": fmt_phone(phone)}  # вход — отдельно, по номеру и паролю


@app.post("/api/auth/reset/start")
def reset_start(body: PhoneIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    owner = find_user(db, phone)
    if owner and owner.role == "owner":
        raise HTTPException(403, "Пароль владельца восстанавливается только через службу безопасности")
    if not find_user(db, phone):
        raise HTTPException(404, "Аккаунт с этим номером не найден — зарегистрируйтесь")
    code = create_otp(db, phone, "reset")
    return {"sent": True, **({"dev_code": code} if DEV_MODE else {})}


class ResetIn(CodeIn):
    password: str


@app.post("/api/auth/reset")
def reset(body: ResetIn, db: DB = Depends(get_db)):
    phone = norm_phone(body.phone)
    if services.password_problem(body.password):
        raise HTTPException(422, services.password_problem(body.password))
    user = find_user(db, phone)
    if not user:
        raise HTTPException(404, "Аккаунт с этим номером не найден")
    check_otp(db, phone, "reset", body.code.strip())
    set_password(user, body.password)
    for s in db.scalars(select(Session).where(Session.user_id == user.id)):
        db.delete(s)  # после смены пароля завершаем все прежние сессии
    db.commit()
    return new_session(db, user)


class PasswordChangeIn(BaseModel):
    old_password: str
    new_password: str


@app.post("/api/me/password")
def change_password(body: PasswordChangeIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    if user.password_hash and not services.check_password(body.old_password, user.password_hash):
        raise HTTPException(400, "Текущий пароль указан неверно")
    set_password(user, body.new_password)
    db.commit()
    return me_out(user)


@app.post("/api/auth/logout")
def logout(authorization: str = Header(default=""), db: DB = Depends(get_db)):
    s = db.get(Session, authorization.removeprefix("Bearer ").strip())
    if s:
        db.delete(s)
        db.commit()
    return {"ok": True}


def kyc_done(u: User) -> bool:
    return bool(u.kyc_id and u.kyc_id_back and u.kyc_selfie)


def me_out(u: User) -> dict:
    return {
        "id": u.id, "phone": fmt_phone(u.phone), "name": u.name, "role": u.role,
        "credit_limit": u.credit_limit, "card": u.card, "pin": u.pin or "", "has_password": bool(u.password_hash),
        "kyc_id": bool(u.kyc_id), "kyc_id_back": bool(u.kyc_id_back), "kyc_selfie": bool(u.kyc_selfie),
        "passport": u.passport or "", "city": u.city, "address": u.address, "contacts": u.contacts or [],
        "birth_date": (b.isoformat() if (b := T.birth_date(u.pin or "")) else None),
        "kyc_verified": u.kyc_verified, "tunduk": u.tunduk,
        "selfie_doc_fresh": bool(u.selfie_doc_at and u.selfie_doc_at > utcnow() - timedelta(hours=1)),
    }


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    pin: str | None = Field(default=None, pattern=r"^[12]\d{13}$")
    passport: str | None = Field(default=None, pattern=r"^(ID|AN|AC|id|an|ac)\d{7}$")
    city: str | None = None
    address: str | None = Field(default=None, min_length=5, max_length=160)


@app.get("/api/me")
def me(user: User = Depends(current_user)):
    return me_out(user)


class ContactsIn(BaseModel):
    contacts: list[ContactIn]


@app.put("/api/me/contacts")
def put_contacts(body: ContactsIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    user.contacts = clean_contacts(body.contacts, user.phone)
    db.commit()
    return me_out(user)


@app.post("/api/kyc/verify")
def kyc_verify(user: User = Depends(current_user), db: DB = Depends(get_db)):
    """Идентификация: документы загружены → запрос в Түндүк (ГРС, прописка, Соцфонд, «Ишеним»)."""
    if not kyc_done(user):
        raise HTTPException(400, "Загрузите обе стороны ID-карты и селфи")
    if not user.pin or not user.name:
        raise HTTPException(400, "Заполните ФИО и ПИН в профиле")
    user.tunduk = {**T.check(user.pin, user.city), "checked_at": utcnow().isoformat() + "Z"}
    user.kyc_verified = True
    db.commit()
    return me_out(user)


@app.patch("/api/me")
def update_me(body: ProfileIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    if body.name is not None:
        user.name = body.name.strip()
    if body.pin is not None:
        if user.kyc_verified and body.pin != user.pin:
            raise HTTPException(400, "ПИН подтверждён идентификацией — для изменения обратитесь в поддержку")
        user.pin = body.pin
    if body.passport is not None:
        user.passport = body.passport.upper()
    if body.city is not None:
        if body.city not in CITIES:
            raise HTTPException(422, "Выберите город")
        user.city = body.city
    if body.address is not None:
        user.address = body.address.strip()
    db.commit()
    return me_out(user)


@app.post("/api/me/card")
def change_card(user: User = Depends(current_user), db: DB = Depends(get_db)):
    """Переключает основную карту на следующую сохранённую (быстрая кнопка «Сменить»)."""
    cards = P.saved_cards(db, user)
    if cards:
        cur = next((i for i, c in enumerate(cards) if c.is_default), -1)
        P.set_default(db, user, cards[(cur + 1) % len(cards)])
    db.commit()
    return me_out(user)


KYC_FIELDS = {"id": "kyc_id", "id_back": "kyc_id_back", "selfie": "kyc_selfie", "selfie_doc": "kyc_selfie_doc"}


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
    if kind == "selfie_doc":
        user.selfie_doc_at = utcnow()
    elif user.kyc_verified:  # новые фото документа — нужна повторная идентификация
        user.kyc_verified = False
    db.commit()
    return me_out(user)


# ---------- catalog ----------
CATEGORIES = [
    ("phones", "Смартфоны"), ("laptops", "Ноутбуки"), ("tablets", "Планшеты"), ("tv", "Телевизоры"),
    ("audio", "Наушники и аудио"), ("watches", "Умные часы"), ("appliances", "Бытовая техника"), ("gaming", "Игровые консоли"),
    ("jewelry", "Ювелирные украшения"), ("gold", "Золото и слитки"),
]
CATEGORY_IDS = {c for c, _ in CATEGORIES}


def on_sale(db: DB):
    """Товар на витрине, только если продавец активен (или товар без продавца — собственный)."""
    inactive = select(Seller.id).where(Seller.status != "active")
    return (Product.deleted == False) & (Product.seller_id.is_(None) | Product.seller_id.not_in(inactive))  # noqa: E712


@app.get("/api/categories")
def categories(db: DB = Depends(get_db)):
    counts = dict(db.execute(select(Product.category, func.count()).where(Product.active == True, on_sale(db))  # noqa: E712
                             .group_by(Product.category)).all())
    return [{"id": c, "name": n, "count": counts.get(c, 0)} for c, n in CATEGORIES]


@app.get("/api/products")
def products(category: str | None = None, db: DB = Depends(get_db)):
    q = select(Product).where(Product.active == True, on_sale(db)).order_by(Product.popular.desc())  # noqa: E712
    if category:
        q = q.where(Product.category == category)
    return [product_out(p) for p in db.scalars(q)]


class CalcIn(BaseModel):
    product_id: int
    storage: str
    color: str | None = None
    months: int
    down_pct: int = 0


@app.post("/api/calc")
def calc(body: CalcIn, db: DB = Depends(get_db)):
    p = db.get(Product, body.product_id)
    if not p or not p.active or p.deleted or body.storage not in p.storages:
        raise HTTPException(404, "Товар не найден")
    try:
        return services.calc(services.final_price(p.price, p.storages, body.storage, p.option_step, p.option_prices), body.months, body.down_pct)
    except ValueError as e:
        raise HTTPException(422, str(e))


# ---------- applications ----------
class ApplicationIn(CalcIn):
    contact: ContactIn  # контактное лицо по заявке и кем приходится


@app.post("/api/applications")
def create_application(body: ApplicationIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    """Данные клиента берутся из профиля и Түндүк; заявка уходит всем банкам и МКК, клиент выбирает предложение."""
    if not user.kyc_verified or not user.tunduk:
        raise HTTPException(400, "Сначала пройдите идентификацию в профиле")
    if not (user.selfie_doc_at and user.selfie_doc_at > utcnow() - timedelta(hours=1)):
        raise HTTPException(400, "Сделайте селфи с документом для подтверждения заявки")
    contact = clean_contact(body.contact, user.phone)
    p = db.get(Product, body.product_id)
    if not p or not p.active or p.deleted or body.storage not in p.storages:
        raise HTTPException(404, "Товар не найден")
    seller = db.get(Seller, p.seller_id) if p.seller_id else None
    if seller and seller.status != "active":
        raise HTTPException(404, "Товар не найден")
    try:
        c = services.calc(services.final_price(p.price, p.storages, body.storage, p.option_step, p.option_prices), body.months, body.down_pct)
    except ValueError as e:
        raise HTTPException(422, str(e))
    colors = [x["name"] for x in product_colors(p)]
    color = body.color if body.color in colors else colors[0]
    tk = user.tunduk
    offers = LND.offers(user.pin, tk, c["price"], c["down_amount"], c["months"])
    ok = [o for o in offers if o["status"] == "approved"]
    best = next((o for o in ok if o.get("best")), None)
    n = (db.scalar(select(func.count(Application.id))) or 0) + 1
    app_row = Application(
        number=f"BR-{4900 + n}-{date.today().year % 100:02d}", user_id=user.id, product_id=p.id,
        device=f"{p.name} {body.storage}", storage=body.storage, color=color, price=c["price"], months=c["months"],
        down_pct=c["down_pct"], down_amount=c["down_amount"], monthly=best["monthly"] if best else c["monthly"],
        overpayment=best["overpayment"] if best else 0, total=best["total"] if best else c["total"],
        employer=tk["employer"], income=tk["income"], contact=f'{contact["name"]} ({contact["relation"].lower()}), {fmt_phone(contact["phone"])}',
        contact_info=contact, offers=offers, score=round(len(ok) / len(offers) * 100),
        score_note=f"Одобрили {len(ok)} из {len(offers)}" if ok else "Все организации отказали",
        status="offers" if ok else "rejected",
        seller_id=seller.id if seller else None, commission_pct=seller.commission_pct if seller else 0.0,
    )
    db.add(app_row)
    db.flush()
    if ok:
        N.notify(db, user, "status", f"Одобрили {len(ok)} из {len(offers)}", f"Заявка {app_row.number} на {app_row.device}: выберите банк или МКК с удобными условиями.")
    db.commit()
    return application_out(app_row)


class ChooseIn(BaseModel):
    lender: str


@app.post("/api/applications/{app_id}/choose")
def choose_lender(app_id: int, body: ChooseIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    a = own_application(db, user, app_id)
    if a.status not in ("offers", "approved"):
        raise HTTPException(400, "Заявка уже оформлена или закрыта")
    o = next((x for x in a.offers or [] if x["code"] == body.lender and x["status"] == "approved"), None)
    if not o:
        raise HTTPException(400, "Эта организация не одобрила заявку")
    a.lender, a.status = o["code"], "approved"
    a.monthly, a.overpayment, a.total = o["monthly"], o["overpayment"], o["total"]
    db.commit()
    return application_out(a)


@app.get("/api/applications")
def my_applications(user: User = Depends(current_user), db: DB = Depends(get_db)):
    expire_awaiting(db)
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
    # договор подписан, но активируется только актом приёма-передачи в магазине (handover.py)
    a.status, a.handover_deadline = "awaiting", utcnow() + timedelta(hours=72)
    lender = LND.lender_info(a.lender)
    N.notify(db, user, "contract", f"Договор {a.number} подписан" + (f" · {lender['name']}" if lender else ""),
             f"Заберите {a.device} в магазине в течение 72 часов: продавец покажет QR, отсканируйте его кнопкой в центре меню. До получения товара платить ничего не нужно.")
    db.commit()
    return application_out(a)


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


def unpaid_of(inst: Installment) -> list[Payment]:
    return [p for p in inst.payments if not p.paid_at]


def instant_pay(db: DB, user: User, inst: Installment, payments: list[Payment], kind: str):
    """Быстрая оплата основной картой без 3-D Secure (совместимость со старыми клиентами и тестами)."""
    card = P.default_card(db, user)
    reason = P.decline_reason(card)
    if reason:
        raise HTTPException(402, reason)
    tx = Transaction(user_id=user.id, installment_id=inst.id, card_id=card.id, kind=kind, amount=sum(p.amount for p in payments),
                     payment_numbers=[p.number for p in payments])
    db.add(tx)
    db.flush()
    P.settle(db, user, inst, tx, payments)
    db.commit()


@app.post("/api/installments/{inst_id}/pay")
def pay_one(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    unpaid = unpaid_of(inst)
    if not unpaid:
        raise HTTPException(400, "Рассрочка уже погашена")
    instant_pay(db, user, inst, unpaid[:1], "payment")
    return installment_out(inst)


@app.post("/api/installments/{inst_id}/pay-early")
def pay_early(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    unpaid = unpaid_of(inst)
    if not unpaid:
        raise HTTPException(400, "Рассрочка уже погашена")
    instant_pay(db, user, inst, unpaid, "early")
    return installment_out(inst)


# ---------- cards ----------
@app.get("/api/cards")
def list_cards(user: User = Depends(current_user), db: DB = Depends(get_db)):
    cards = [P.card_out(c) for c in P.saved_cards(db, user)]
    db.commit()
    return cards


class NewCardIn(BaseModel):
    number: str
    exp: str
    cvv: str
    holder: str = ""
    save: bool = True
    make_default: bool = False


@app.post("/api/cards")
def add_card(body: NewCardIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    try:
        c = P.add_card(db, user, body.number, body.exp, body.cvv, body.holder, True, body.make_default)
    except ValueError as e:
        raise HTTPException(422, str(e))
    db.commit()
    return P.card_out(c)


def own_card(db: DB, user: User, card_id: int) -> Card:
    c = db.get(Card, card_id)
    if not c or c.user_id != user.id or not c.saved:
        raise HTTPException(404, "Карта не найдена")
    return c


@app.post("/api/cards/{card_id}/default")
def card_default(card_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    P.set_default(db, user, own_card(db, user, card_id))
    db.commit()
    return [P.card_out(c) for c in P.saved_cards(db, user)]


@app.delete("/api/cards/{card_id}")
def card_delete(card_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    c = own_card(db, user, card_id)
    c.saved = False
    if c.is_default:
        rest = [x for x in P.saved_cards(db, user) if x.id != c.id]
        P.set_default(db, user, rest[0] if rest else None)
    db.commit()
    return [P.card_out(x) for x in P.saved_cards(db, user)]


# ---------- checkout with 3-D Secure ----------
class CheckoutIn(BaseModel):
    mode: str = "next"  # next | count | full
    count: int = 1
    card_id: int | None = None
    new_card: NewCardIn | None = None


@app.post("/api/installments/{inst_id}/checkout")
def checkout(inst_id: int, body: CheckoutIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    unpaid = unpaid_of(inst)
    if not unpaid:
        raise HTTPException(400, "Рассрочка уже погашена")
    if body.mode == "full":
        pays, kind = unpaid, "early"
    elif body.mode == "count":
        if not 1 <= body.count <= len(unpaid):
            raise HTTPException(422, f"Можно оплатить от 1 до {len(unpaid)} платежей")
        pays, kind = unpaid[:body.count], ("early" if body.count == len(unpaid) else "payment")
    else:
        pays, kind = unpaid[:1], "payment"
    if body.new_card:
        nc = body.new_card
        try:
            card = P.add_card(db, user, nc.number, nc.exp, nc.cvv, nc.holder, nc.save, nc.make_default)
        except ValueError as e:
            raise HTTPException(422, str(e))
    elif body.card_id:
        card = own_card(db, user, body.card_id)
    else:
        card = P.default_card(db, user)
    if not card:
        raise HTTPException(400, "Выберите карту для оплаты")
    tx = Transaction(user_id=user.id, installment_id=inst.id, card_id=card.id, kind=kind, amount=sum(p.amount for p in pays),
                     payment_numbers=[p.number for p in pays])
    db.add(tx)
    db.flush()
    code = create_otp(db, user.phone, f"3ds:{tx.id}")  # продакшен: код 3-D Secure отправляет банк-эмитент
    return {"tx": P.tx_out(tx), "phone": user.phone, **({"dev_code": code} if DEV_MODE else {})}


def own_tx(db: DB, user: User, tx_id: int) -> Transaction:
    tx = db.get(Transaction, tx_id)
    if not tx or tx.user_id != user.id:
        raise HTTPException(404, "Операция не найдена")
    return tx


class ConfirmIn(BaseModel):
    code: str


@app.post("/api/transactions/{tx_id}/confirm")
def confirm_tx(tx_id: int, body: ConfirmIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    tx = own_tx(db, user, tx_id)
    if tx.status != "pending":
        raise HTTPException(400, "Операция уже завершена")
    check_otp(db, user.phone, f"3ds:{tx.id}", body.code.strip())
    inst = tx.installment
    pays = [p for p in inst.payments if p.number in tx.payment_numbers]
    if any(p.paid_at for p in pays):
        tx.status, tx.reason = "canceled", "Платёж уже внесён"
    elif reason := P.decline_reason(tx.card):
        tx.status, tx.reason = "declined", reason
    else:
        P.settle(db, user, inst, tx, pays)
    db.commit()
    return {"tx": P.tx_out(tx), "installment": installment_out(inst)}


@app.post("/api/transactions/{tx_id}/cancel")
def cancel_tx(tx_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    tx = own_tx(db, user, tx_id)
    if tx.status == "pending":
        tx.status, tx.reason = "canceled", "Отменено клиентом"
        db.commit()
    return P.tx_out(tx)


@app.get("/api/transactions")
def transactions(user: User = Depends(current_user), db: DB = Depends(get_db)):
    rows = db.scalars(select(Transaction).where(Transaction.user_id == user.id, Transaction.status.in_(["success", "declined"]))
                      .order_by(Transaction.id.desc()).limit(100))
    return [P.tx_out(t) for t in rows]


@app.post("/api/installments/{inst_id}/autopay")
def toggle_autopay(inst_id: int, user: User = Depends(current_user), db: DB = Depends(get_db)):
    inst = own_installment(db, user, inst_id)
    inst.auto_pay = not inst.auto_pay
    db.commit()
    return installment_out(inst)


# ---------- notifications ----------
@app.get("/api/notifications")
def notifications(user: User = Depends(current_user), db: DB = Depends(get_db)):
    N.generate_reminders(db, date.today(), user.id)  # ленивое выполнение ежедневной задачи для клиента
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.id.desc()).limit(100)).all()
    return {"items": [N.notification_out(n) for n in rows], "unread": sum(1 for n in rows if not n.read)}


class ReadIn(BaseModel):
    ids: list[int] | None = None  # None — прочитать все


@app.post("/api/notifications/read")
def notifications_read(body: ReadIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    q = select(Notification).where(Notification.user_id == user.id, Notification.read == False)  # noqa: E712
    if body.ids is not None:
        q = q.where(Notification.id.in_(body.ids))
    for n in db.scalars(q):
        n.read = True
    db.commit()
    return {"ok": True}


class NotifySettingsIn(BaseModel):
    push: bool = True
    sms: bool = True
    days: list[int] = [3, 1, 0]
    time: str = Field(default="10:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    autopay: bool = True
    status: bool = True
    promo: bool = False


@app.get("/api/me/notify")
def get_notify(user: User = Depends(current_user)):
    return N.settings_of(user)


@app.put("/api/me/notify")
def put_notify(body: NotifySettingsIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    data = body.model_dump()
    data["days"] = sorted({d for d in data["days"] if d in (0, 1, 2, 3, 5, 7)}, reverse=True)
    user.notify_settings = data
    db.commit()
    return N.settings_of(user)


SCENARIOS = {"remind3": 3, "remind1": 1, "due": 0, "overdue": -3}


class SimulateIn(BaseModel):
    scenario: str


@app.post("/api/notifications/simulate")
def simulate(body: SimulateIn, user: User = Depends(current_user), db: DB = Depends(get_db)):
    """Демо: прогоняет ежедневную задачу «как будто сегодня» N дней до ближайшего платежа."""
    if not DEV_MODE:
        raise HTTPException(403, "Доступно только в демо-режиме")
    if body.scenario not in SCENARIOS:
        raise HTTPException(422, "Неизвестный сценарий")
    pay = db.scalars(select(Payment).join(Installment, Payment.installment_id == Installment.id).where(
        Installment.user_id == user.id, Installment.status == "active", Payment.paid_at.is_(None)).order_by(Payment.due_date)).first()
    if not pay:
        raise HTTPException(400, "Нет предстоящих платежей — оформите рассрочку")
    when = pay.due_date - timedelta(days=SCENARIOS[body.scenario])
    stats = N.generate_reminders(db, when, user.id, allow_autopay=body.scenario != "overdue")
    return {"date": when.isoformat(), "created": stats}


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
        "notifications": db.scalar(select(func.count(Notification.id))) or 0,
        "sms_sent": db.scalar(select(func.count(Notification.id)).where(Notification.sms == True)) or 0,  # noqa: E712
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
    if decision == "approve":
        N.notify(db, a.user, "status", "Заявка одобрена", f"{a.device}: {N.money(a.monthly)} × {a.months} мес. Подпишите договор в приложении.")
    else:
        N.notify(db, a.user, "status", "Заявка отклонена", f"К сожалению, по заявке {a.number} отказ. Попробуйте другую модель или срок.")
    db.commit()
    return application_out(a, admin=True)


class RunRemindersIn(BaseModel):
    date: str | None = None


@app.post("/api/admin/reminders/run")
def admin_run_reminders(body: RunRemindersIn, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    try:
        when = date.fromisoformat(body.date) if body.date else date.today()
    except ValueError:
        raise HTTPException(422, "Дата в формате ГГГГ-ММ-ДД")
    return {"date": when.isoformat(), "created": N.generate_reminders(db, when)}


@app.get("/api/admin/upcoming")
def admin_upcoming(days: int = 14, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    today = date.today()
    rows = db.execute(select(Payment, Installment).join(Installment, Payment.installment_id == Installment.id).where(
        Payment.paid_at.is_(None), Installment.status == "active", Payment.due_date <= today + timedelta(days=days))
        .order_by(Payment.due_date)).all()
    return [{"due_date": p.due_date.isoformat(), "days": (p.due_date - today).days, "amount": p.amount, "number": i.application.number,
             "client": i.application.user.name or "—", "phone": fmt_phone(i.application.user.phone), "auto_pay": i.auto_pay} for p, i in rows]


class ColorIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    hex: str = "#27272A"


class ProductIn(BaseModel):
    category: str = "phones"
    option_label: str = Field(default="Память", max_length=30)
    option_step: int = Field(default=10000, ge=0)
    option_prices: list[int] = []
    brand: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=80)
    price: int = Field(gt=0)
    color_name: str
    color_hex: str = "#27272A"
    storages: list[str] = Field(min_length=1)
    colors: list[ColorIn] = []
    popular: int = 5
    active: bool = True
    seller_id: int | None = None


@app.get("/api/admin/products")
def admin_products(_: User = Depends(admin_user), db: DB = Depends(get_db)):
    names = dict(db.execute(select(Seller.id, Seller.name)).all())
    return [{**product_out(p), "seller": names.get(p.seller_id, "")} for p in db.scalars(select(Product).order_by(Product.id))]


@app.get("/api/admin/sellers")
def admin_sellers(_: User = Depends(admin_user), db: DB = Depends(get_db)):
    return [{"id": s.id, "name": s.name, "status": s.status} for s in db.scalars(select(Seller).order_by(Seller.name))]


@app.post("/api/admin/products")
def admin_add_product(body: ProductIn, _: User = Depends(admin_user), db: DB = Depends(get_db)):
    if body.category not in CATEGORY_IDS:
        raise HTTPException(422, "Неизвестная категория")
    if body.seller_id and not db.get(Seller, body.seller_id):
        raise HTTPException(422, "Неизвестный продавец")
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
# category, brand, name, base price, variants, variant label, price step per variant, popularity, colours[, exact variant prices]
SEED_PRODUCTS = [
    ("phones", "Apple", "iPhone 16 Pro", 124900, ["128 ГБ", "256 ГБ", "512 ГБ", "1 ТБ"], "Память", 10000, 10,
     [("Desert Titanium", "#C8A68A"), ("Natural Titanium", "#BDB6AA"), ("Black Titanium", "#3B3B3D")]),
    ("phones", "Apple", "iPhone 15", 79900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 10000, 9,
     [("Black", "#2E3035"), ("Blue", "#D5DEE6"), ("Pink", "#F2D9DA")]),
    ("phones", "Samsung", "Galaxy S24 Ultra", 108500, ["256 ГБ", "512 ГБ"], "Память", 10000, 8,
     [("Titanium Gray", "#7E7D79"), ("Titanium Black", "#2F3033"), ("Titanium Violet", "#4F4A5C")]),
    ("phones", "Samsung", "Galaxy A55 5G", 38900, ["128 ГБ", "256 ГБ"], "Память", 5000, 7,
     [("Awesome Navy", "#2B3445"), ("Awesome Lilac", "#CDBFE0"), ("Awesome Iceblue", "#C7DDEA")]),
    ("phones", "Xiaomi", "Xiaomi 14T Pro", 54500, ["256 ГБ", "512 ГБ"], "Память", 8000, 6,
     [("Titan Blue", "#3E5A7A"), ("Titan Black", "#2B2B2D"), ("Titan Gray", "#9A9C9E")]),
    ("phones", "Xiaomi", "Redmi Note 13 Pro+", 31900, ["256 ГБ", "512 ГБ"], "Память", 5000, 8,
     [("Moonlight White", "#EEECE8"), ("Midnight Black", "#232427"), ("Aurora Purple", "#9C86C7")]),
    ("laptops", "Apple", "MacBook Air 13 M3", 109900, ["8/256 ГБ", "16/512 ГБ", "24/1 ТБ"], "Конфигурация", 25000, 9,
     [("Midnight", "#2E3642"), ("Starlight", "#E3DCD0"), ("Space Gray", "#7D7E80")]),
    ("laptops", "ASUS", "Vivobook 15 OLED", 52900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 7000, 7,
     [("Quiet Blue", "#3A4A66"), ("Cool Silver", "#C9CCCF")]),
    ("laptops", "Lenovo", "IdeaPad Slim 5", 64900, ["16/512 ГБ", "16/1 ТБ"], "Конфигурация", 8000, 6,
     [("Cloud Grey", "#8E9196"), ("Abyss Blue", "#2D3B55")]),
    ("tablets", "Apple", "iPad Air 11 M2", 69900, ["128 ГБ", "256 ГБ", "512 ГБ"], "Память", 12000, 8,
     [("Space Gray", "#6E6F72"), ("Blue", "#9DB3C9"), ("Purple", "#C8B9D8")]),
    ("tablets", "Samsung", "Galaxy Tab S9 FE", 36900, ["128 ГБ", "256 ГБ"], "Память", 6000, 6,
     [("Gray", "#6F7378"), ("Mint", "#BFE3D3"), ("Lavender", "#CFC4E6")]),
    ("tv", "Samsung", "Crystal UHD DU8000", 42900, ['50"', '55"', '65"'], "Диагональ", 12000, 8,
     [("Black", "#1F2022")]),
    ("tv", "LG", "OLED evo C4", 129900, ['48"', '55"'], "Диагональ", 20000, 7,
     [("Dark Silver", "#3A3B3E")]),
    ("tv", "Xiaomi", "TV A Pro 2025", 24900, ['43"', '50"', '55"'], "Диагональ", 6000, 7,
     [("Black", "#1E1F21")]),
    ("audio", "Apple", "AirPods Pro 2", 24900, ["USB-C"], "Версия", 0, 9,
     [("White", "#F4F4F2")]),
    ("audio", "Sony", "WH-1000XM5", 32900, ["Стандарт"], "Комплект", 0, 7,
     [("Black", "#2A2A2C"), ("Silver", "#D9D6CF"), ("Midnight Blue", "#2C3A55")]),
    ("audio", "JBL", "Tune 770NC", 9900, ["Стандарт"], "Комплект", 0, 6,
     [("Black", "#232325"), ("Blue", "#3E63B6"), ("White", "#EDEDEB")]),
    ("watches", "Apple", "Watch Series 10", 39900, ["42 мм", "46 мм"], "Размер", 3000, 8,
     [("Jet Black", "#26272A"), ("Rose Gold", "#E3C3B5"), ("Silver", "#D6D8DA")]),
    ("watches", "Samsung", "Galaxy Watch7", 22900, ["40 мм", "44 мм"], "Размер", 2500, 6,
     [("Green", "#4E5B4C"), ("Cream", "#E8E2D6"), ("Silver", "#C9CBCD")]),
    ("appliances", "Samsung", "Холодильник RB38", 59900, ["385 л"], "Объём", 0, 7,
     [("Нержавейка", "#B9BDC1"), ("Графит", "#5A5D62"), ("Белый", "#F2F2F0")]),
    ("appliances", "LG", "Стиральная машина AI DD", 34900, ["7 кг", "9 кг"], "Загрузка", 6000, 7,
     [("Белый", "#F3F3F1"), ("Графит", "#4D5055")]),
    ("appliances", "Dyson", "Пылесос V15 Detect", 54900, ["Absolute"], "Комплектация", 0, 6,
     [("Yellow/Nickel", "#D8B13A")]),
    ("gaming", "Sony", "PlayStation 5 Slim", 46900, ["Digital", "с дисководом"], "Версия", 6000, 9,
     [("White", "#F2F2F0")]),
    ("gaming", "Nintendo", "Switch OLED", 29900, ["64 ГБ"], "Память", 0, 7,
     [("Neon Red/Blue", "#E60012"), ("White", "#EDEDEB")]),
    ("jewelry", "SOKOLOV", "Кольцо с бриллиантом 0,3 кт", 89900, ["16", "16,5", "17", "17,5", "18"], "Размер", 0, 9,
     [("Белое золото 585", "#E4E4E1"), ("Жёлтое золото 585", "#D9AE55"), ("Розовое золото 585", "#E2A88F")]),
    ("jewelry", "SOKOLOV", "Серьги с бриллиантами", 64900, ["Пара"], "Комплект", 0, 8,
     [("Белое золото 585", "#E4E4E1"), ("Жёлтое золото 585", "#D9AE55")]),
    ("jewelry", "Bereke Gold", "Цепь «Бисмарк» 585", 54900, ["45 см", "50 см", "55 см"], "Длина", 6000, 8,
     [("Жёлтое золото 585", "#D9AE55"), ("Белое золото 585", "#E4E4E1")]),
    ("jewelry", "Bereke Gold", "Обручальные кольца, пара", 39900, ["Подбор размера в салоне"], "Размеры", 0, 7,
     [("Жёлтое золото 585", "#D9AE55"), ("Розовое золото 585", "#E2A88F"), ("Белое золото 585", "#E4E4E1")]),
    ("jewelry", "Pandora", "Браслет Moments с шармами", 14900, ["17 см", "19 см", "21 см"], "Длина", 0, 6,
     [("Серебро 925", "#CFD3D6"), ("Розовое золото", "#E2A88F")]),
    ("gold", "НБКР", "Мерный слиток золота 999,9", 11900, ["1 г", "2 г", "5 г", "10 г"], "Вес", 0, 9,
     [("Золото 999,9", "#D8B04C")], [11900, 23400, 57500, 113900]),
    ("gold", "НБКР", "Мерный слиток серебра 999", 8900, ["50 г", "100 г", "250 г"], "Вес", 0, 6,
     [("Серебро 999", "#CDD1D5")], [8900, 16900, 40900]),
]


def seed(db: DB):
    if not db.scalar(select(func.count(Product.id))):
        for cat, b, n, pr, st, lbl, step, po, cols, *prices in SEED_PRODUCTS:
            db.add(Product(category=cat, brand=b, name=n, price=pr, storages=st, option_label=lbl, option_step=step,
                           option_prices=prices[0] if prices else [],
                           popular=po, color_name=cols[0][0], color_hex=cols[0][1],
                           colors=[{"name": c, "hex": h} for c, h in cols]))
    if not find_user(db, DEMO_PHONE):
        db.add(User(phone=DEMO_PHONE, password_hash=services.hash_password(DEMO_PASSWORD), **DEMO_PROFILE))
    if not find_user(db, OWNER_PHONE):
        db.add(User(phone=OWNER_PHONE, name="Владелец Bereke", role="owner", password_hash=services.hash_password(OWNER_PASSWORD)))
    db.commit()
    if DEMO_HISTORY:
        history.load(db, WEB_DIR / "demo-history.json")


@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        N.generate_reminders(db)  # ежедневная задача; в продакшене — планировщик (Celery beat / cron) в 10:00


@app.get("/admin")
def admin_page():
    return FileResponse(WEB_DIR / "admin.html")


@app.get("/owner")
def owner_page():
    return FileResponse(WEB_DIR / "owner.html")


from .owner import router as owner_router  # noqa: E402  (импорт после зависимостей, на которые ссылается роутер)
from .seller import router as seller_router  # noqa: E402
from .handover import router as handover_router, expire_awaiting  # noqa: E402
app.include_router(owner_router)
app.include_router(seller_router)
app.include_router(handover_router)


# Web client is served from the root; relative asset paths also let /web run on any static host (demo mode).
if WEB_DIR.exists():
    app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")

"""Кабинет продавца (web/admin.html): свои товары и свои продажи. Комиссия и выплаты Bereke здесь не показываются."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session as DB

from .db import get_db
from .main import current_user, product_out, ProductIn, CATEGORY_IDS
from .models import User, Seller, Product, Application

router = APIRouter(prefix="/api/seller")


def seller_user(user: User = Depends(current_user)) -> User:
    if user.role != "seller" or not user.seller_id:
        raise HTTPException(403, "Только для продавцов — партнёров Bereke")
    return user


def own_product(db: DB, user: User, pid: int) -> Product:
    p = db.get(Product, pid)
    if not p or p.seller_id != user.seller_id or p.deleted:
        raise HTTPException(404, "Товар не найден")
    return p


@router.get("/me")
def me(user: User = Depends(seller_user), db: DB = Depends(get_db)):
    s = db.get(Seller, user.seller_id)
    return {"name": s.name, "legal_name": s.legal_name, "address": s.address, "status": s.status,
            "contact": user.name, "phone": user.phone}


@router.get("/products")
def products(user: User = Depends(seller_user), db: DB = Depends(get_db)):
    sold = dict(db.execute(select(Application.product_id, func.count()).where(Application.seller_id == user.seller_id, Application.status == "signed")
                           .group_by(Application.product_id)).all())
    rows = db.scalars(select(Product).where(Product.seller_id == user.seller_id, Product.deleted == False).order_by(Product.id.desc()))  # noqa: E712
    return [{**product_out(p), "sold": sold.get(p.id, 0)} for p in rows]


class SellerProductIn(ProductIn):
    seller_id: None = None


@router.post("/products")
def add_product(body: SellerProductIn, user: User = Depends(seller_user), db: DB = Depends(get_db)):
    if body.category not in CATEGORY_IDS:
        raise HTTPException(422, "Неизвестная категория")
    p = Product(**{**body.model_dump(), "seller_id": user.seller_id})
    db.add(p)
    db.commit()
    return {**product_out(p), "sold": 0}


class ProductPatch(BaseModel):
    active: bool | None = None
    price: int | None = Field(default=None, gt=0, le=10_000_000)


@router.put("/products/{pid}")
def edit_product(pid: int, body: ProductPatch, user: User = Depends(seller_user), db: DB = Depends(get_db)):
    p = own_product(db, user, pid)
    if body.active is not None:
        p.active = body.active
    if body.price is not None:
        p.price = body.price
    db.commit()
    return product_out(p)


@router.delete("/products/{pid}")
def delete_product(pid: int, user: User = Depends(seller_user), db: DB = Depends(get_db)):
    p = own_product(db, user, pid)
    p.deleted, p.active = True, False  # история продаж и отчёты сохраняют ссылку на товар
    db.commit()
    return {"ok": True}


@router.get("/sales")
def sales(user: User = Depends(seller_user), db: DB = Depends(get_db)):
    rows = db.scalars(select(Application).where(Application.seller_id == user.seller_id, Application.status == "signed").order_by(Application.id.desc()))
    out = []
    for a in rows:
        parts = (a.user.name or "").split()
        buyer = f"{parts[1]} {parts[0][0]}." if len(parts) >= 2 else (parts[0] if parts else "Покупатель")
        out.append({"number": a.number, "signed_at": (a.installment.created_at if a.installment else a.created_at).isoformat() + "Z",
                    "product_id": a.product_id, "device": a.device, "color": a.color, "category": a.product.category,
                    "price": a.price, "months": a.months, "buyer": buyer})
    return out

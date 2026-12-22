"""Остатки магазина: товар снимается с остатка при подписании договора и возвращается при отмене."""
from .models import Application, Product


def left(p: Product, storage: str) -> int | None:
    """Сколько штук варианта осталось; None — магазин не ведёт остаток."""
    if not p.stocks or storage not in p.storages:
        return None
    i = p.storages.index(storage)
    return p.stocks[i] if i < len(p.stocks) else None


def add(p: Product, storage: str, n: int) -> bool:
    cur = left(p, storage)
    if cur is None:
        return False
    i = p.storages.index(storage)
    p.stocks = [max(0, cur + n) if k == i else v for k, v in enumerate(p.stocks)]  # новый список: JSON-поле не видит правок на месте
    return True


def reserve(a: Application):
    a.reserved = add(a.product, a.storage, -1)


def release(a: Application):
    if a.reserved:
        add(a.product, a.storage, 1)
        a.reserved = False

"""Business logic: installment calculation, scoring, payment schedule."""
import calendar
from datetime import date

TERMS = (3, 6, 12, 24)
MAX_DOWN_PCT = 50
STORAGE_STEP = 10000  # price bump per storage tier (as in the prototype)
MARKUP_24 = 0.12  # only the 24-month plan carries markup


def add_months(d: date, n: int) -> date:
    m = d.month - 1 + n
    y, m = d.year + m // 12, m % 12 + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def final_price(base: int, storages: list, storage: str, step: int = STORAGE_STEP, prices: list | None = None) -> int:
    i = storages.index(storage)
    if prices and len(prices) == len(storages):  # у варианта своя цена (например, слиток 1/2/5/10 г)
        return int(prices[i])
    return base + i * step


def calc(price: int, months: int, down_pct: int) -> dict:
    if months not in TERMS:
        raise ValueError("Недопустимый срок")
    if not 0 <= down_pct <= MAX_DOWN_PCT:
        raise ValueError("Недопустимый первоначальный взнос")
    down = round(price * down_pct / 100)
    remainder = price - down
    financed = remainder * (1 + (MARKUP_24 if months == 24 else 0))
    return {
        "price": price,
        "months": months,
        "down_pct": down_pct,
        "down_amount": down,
        "monthly": round(financed / months),
        "overpayment": round(financed - remainder),
        "total": round(down + financed),
    }


def score(income: int, monthly: int, total: int, limit: int) -> tuple[int, str, str]:
    """Return (score 0-100, decision approved|review|rejected, note)."""
    if total > limit:
        return 10, "rejected", f"Сумма превышает лимит {limit} сом"
    if income <= 0:
        return 20, "review", "Доход не указан — ручная проверка"
    ratio = monthly / income
    pts = max(0, min(100, round(100 - ratio * 150)))
    if ratio <= 0.35:
        return pts, "approved", f"Нагрузка {ratio:.0%} от дохода"
    if ratio <= 0.5:
        return pts, "review", f"Повышенная нагрузка {ratio:.0%} — ручная проверка"
    return pts, "rejected", f"Нагрузка {ratio:.0%} от дохода слишком высокая"


def build_schedule(start: date, months: int, total: int, down: int) -> list[dict]:
    financed = round(total - down)
    base = round(financed / months)  # matches the displayed monthly payment
    rows = []
    for i in range(1, months + 1):
        amount = base if i < months else financed - base * (months - 1)
        rows.append({"number": i, "due_date": add_months(start, i), "amount": amount})
    return rows

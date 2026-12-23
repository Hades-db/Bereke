"""Банки, МФК и МКК, которые рассматривают заявку на рассрочку. Названия вымышленные (демо).

Каждый кредитор сам решает по данным Түндүк (доход, стаж, кредитная история) и своим лимитам,
и предлагает свою наценку на срок. Клиент выбирает предложение сам. Та же логика — в web/mock.js (lenderOffers).
"""
from .tunduk import hstr

# code, name, type, color, наценка % за весь срок {мес: %}, макс. сумма, макс. нагрузка, нужна история, берёт с просрочками, мин. стаж, % случайных отказов
LENDERS = [
    ("aksuu", "Ак-Суу Банк", "Банк", "#1F6FB2", {3: 0, 6: 0, 12: 5, 24: 15}, 400000, 0.40, True, False, 6, 10),
    ("naryn", "Нарын Капитал Банк", "Банк", "#7A3FB0", {3: 0, 6: 2, 12: 7, 24: 17}, 500000, 0.45, False, False, 3, 10),
    ("sanarip", "Санарип Финанс", "МФК", "#2F8F3A", {3: 1, 6: 3, 12: 9, 24: 20}, 300000, 0.50, True, False, 6, 15),
    ("sarychelek", "Сары-Челек Финанс", "МФК", "#0E9F8A", {3: 2, 6: 4, 12: 10, 24: 22}, 250000, 0.50, False, False, 3, 12),
    ("kutman", "Кутман Кредит", "МКК", "#E07A1F", {3: 3, 6: 7, 12: 14, 24: 28}, 150000, 0.60, False, True, 0, 8),
    ("yrys", "Ырыс Микрокредит", "МКК", "#C2405A", {3: 4, 6: 8, 12: 15, 24: 30}, 120000, 0.60, False, True, 0, 10),
]
BY_CODE = {x[0]: x for x in LENDERS}


def lender_info(code: str | None) -> dict | None:
    x = BY_CODE.get(code or "")
    return {"code": x[0], "name": x[1], "type": x[2], "color": x[3]} if x else None


def best_terms(amount: int, months: int) -> dict | None:
    """Самые выгодные условия среди организаций для суммы и срока. От них считаются все «от … /мес» в каталоге и на ценниках,
    чтобы не обещать платёж ниже того, что реально предложит банк. None — такую сумму не даёт никто."""
    pct = min((x[4][months] for x in LENDERS if amount <= x[5]), default=None)
    if pct is None:
        return None
    total = round(amount * (1 + pct / 100))
    return {"monthly": round(total / months), "overpayment": total - amount}


def offers(pin: str, tunduk: dict, price: int, down: int, months: int, load: int = 0) -> list[dict]:
    """load — ежемесячные платежи по уже оформленным в Bereke рассрочкам: они входят в долговую нагрузку."""
    amount = price - down
    out = []
    for code, name, kind, color, markup, max_sum, max_ratio, need_hist, take_bad, min_emp, rnd in LENDERS:
        pct = markup[months]
        total = round(amount * (1 + pct / 100))
        monthly = round(total / months)
        reason = None
        if amount > max_sum:
            reason = f"Сумма больше лимита организации ({max_sum:,} сом)".replace(",", " ")
        elif tunduk["credit"] == "bad" and not take_bad:
            reason = "Просрочки в кредитной истории"
        elif tunduk["credit"] == "none" and need_hist:
            reason = "Нужна кредитная история"
        elif (monthly + load) / max(1, tunduk["income"]) > max_ratio:
            reason = "Высокая нагрузка относительно дохода"
        elif tunduk["employed_months"] < min_emp:
            reason = f"Стаж на текущей работе меньше {min_emp} мес."
        elif hstr(pin + code + str(price)) % 100 < rnd:
            reason = "Не прошла внутренняя проверка организации"
        out.append({"code": code, "name": name, "type": kind, "color": color, "status": "declined" if reason else "approved",
                    "reason": reason or "", "months": months, "markup_pct": pct, "monthly": monthly if not reason else 0,
                    "overpayment": total - amount if not reason else 0, "total": total + down if not reason else 0})
    best = sorted((o for o in out if o["status"] == "approved"), key=lambda o: (o["overpayment"], o["code"]))
    if best:
        best[0]["best"] = True
    return out

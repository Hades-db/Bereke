"""Генератор демо-истории бизнеса для панели владельца: продавцы, клиенты, заявки за ~12 месяцев.

Даты хранятся смещениями в днях от «сегодня», поэтому история всегда выглядит актуальной.
Результат — web/demo-history.json; его читают и бэкенд (backend/app/history.py), и демо-режим браузера (web/mock.js).
Запуск: cd backend && python tools/gen_history.py
"""
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app import services  # noqa: E402
from app.main import SEED_PRODUCTS  # noqa: E402

rnd = random.Random(2026)
OUT = ROOT.parent / "web" / "demo-history.json"

# name, legal name, ИНН, city, phone, contact, bank, account, commission %, status, days ago, product indexes in SEED_PRODUCTS
SELLERS = [
    ("Ай-Стор Бишкек", "ОсОО «Ай Стор Азия»", "Бишкек, пр. Чуй 155", "Чынгыз Абдыкадыров", 5.0, "active", 420, [0, 1, 6, 9, 14, 17]),
    ("Мобайл Плюс", "ОсОО «Мобайл Плюс КГ»", "Бишкек, ул. Киевская 77", "Айгерим Сатыбалдиева", 5.5, "active", 410, [2, 3, 10, 18]),
    ("Электро Сити", "ОсОО «Электро Сити»", "Бишкек, ул. Ахунбаева 98", "Руслан Ким", 6.0, "active", 400, [11, 12, 13, 19, 20, 21]),
    ("Нур Электроникс", "ИП Нурланов Б. Т.", "Ош, ул. Ленина 205", "Бакыт Нурланов", 6.0, "active", 380, [4, 5, 7, 8]),
    ("ГеймХаб", "ОсОО «Гейм Хаб»", "Бишкек, ТРЦ «Asia Mall»", "Эрлан Токтосунов", 5.0, "active", 360, [22, 23, 15, 16]),
    ("Алтын Зергер", "ОсОО «Алтын Зергер»", "Бишкек, ул. Токтогула 112", "Гульнара Осмонова", 8.0, "active", 300, [24, 25, 27]),
    ("Ак-Шумкар Ювелир", "ИП Жумабаева А. К.", "Каракол, ул. Торекулова 40", "Асель Жумабаева", 8.5, "active", 260, [26, 28]),
    ("Золотой Запас", "ОсОО «Золотой Запас»", "Бишкек, ул. Московская 190", "Максат Исаков", 1.5, "active", 240, [29, 30]),
    ("Смарт Зона Ош", "ОсОО «Смарт Зона»", "Ош, ул. Курманжан Датка 60", "Азиз Юсупов", 6.0, "pending", 4, []),
    ("ТехноМаркет Токмок", "ИП Сыдыков Н. А.", "Токмок, ул. Ленина 31", "Нурбек Сыдыков", 6.0, "blocked", 200, []),
]
BANKS = ["Айыл Банк", "Оптима Банк", "Бакай Банк", "MBank", "Демир Банк", "КИКБ"]

MALE = ["Азамат", "Бакыт", "Нурлан", "Эрлан", "Тимур", "Канат", "Улан", "Бектур", "Максат", "Данияр", "Адилет", "Чынгыз", "Талант", "Руслан", "Айбек", "Эмиль", "Мирлан", "Нурбек", "Жыргал", "Санжар"]
FEMALE = ["Айгерим", "Асель", "Бермет", "Гульнара", "Жылдыз", "Айжан", "Нургуль", "Алина", "Айпери", "Медина", "Эльмира", "Динара", "Каныкей", "Салтанат", "Чолпон", "Айзада", "Назира", "Мээрим"]
SUR = ["Абдыкадыров", "Токтогулов", "Сатыбалдиев", "Осмонов", "Жумабаев", "Исаков", "Нурланов", "Асанов", "Бакиров", "Мамытов", "Касымов", "Турдубаев", "Алыкулов", "Эсенов", "Шаршеев", "Омуралиев", "Кадыров", "Садыков", "Бейшеналиев", "Кулматов", "Ниязов", "Абдраев", "Сулайманов", "Жээнбеков"]
EMPLOYERS = ["ОсОО «Бишкек Сервис»", "Министерство образования", "Айыл Банк", "Кумтор Голд Компани", "Мегаком", "Своё дело (ИП)", "Городская больница №4", "Дордой Плаза", "Шоро", "Бакай Банк", "Таможенная служба", "Кыргызтелеком", "Ош Сут", "ОсОО «Строй Инвест»", "Школа-гимназия №5", "Такси «Намба»"]
PREFIX = ["700", "701", "702", "703", "705", "707", "709", "550", "551", "552", "554", "556", "770", "771", "772", "775", "779", "220", "222", "500", "501", "502", "505", "508"]
TODAY_GUARD = {"+996555000000", "+996777123456", "+996700000000"}


def person():
    female = rnd.random() < 0.45
    s = rnd.choice(SUR)
    name = (s[:-2] + "ова" if s.endswith("ов") else s[:-2] + "ева" if s.endswith("ев") else s) if female else s
    first = rnd.choice(FEMALE if female else MALE)
    return f"{name} {first}", female


def phone(used):
    while True:
        p = "+996" + rnd.choice(PREFIX) + f"{rnd.randint(0, 999999):06d}"
        if p not in used and p not in TODAY_GUARD:
            used.add(p)
            return p


def pin(female):
    y, m, d = rnd.randint(1968, 2004), rnd.randint(1, 12), rnd.randint(1, 28)
    return f"{1 if female else 2}{d:02d}{m:02d}{y}{rnd.randint(0, 99999):05d}"


def main():
    sellers = []
    for name, legal, addr, contact, pct, status, ago, prods in SELLERS:
        inn = ("0" if legal.startswith("ОсОО") else "2") + "".join(str(rnd.randint(0, 9)) for _ in range(13))
        acc = "12" + "".join(str(rnd.randint(0, 9)) for _ in range(14))
        sellers.append([name, legal, inn, addr, phone(set()), contact, rnd.choice(BANKS), acc, pct, status, -ago, prods])
    for i, s in enumerate(sellers):  # фиксированные номера для входа в кабинет продавца: +996 555 100 101, 102, …
        s[4] = f"+996555100{101 + i}"
    seller_of = {pi: si for si, s in enumerate(sellers) for pi in s[11]}

    # popularity-weighted products, jewelry/gold a bit rarer
    weights = [p[7] ** 2 * (0.6 if p[0] in ("jewelry", "gold") else 1) for p in SEED_PRODUCTS]
    n_apps = 290
    offs = sorted(-round(362 * rnd.random() ** 1.55) for _ in range(n_apps))
    used = set()
    users = []  # name, phone, pin, created_off, limit, card_brand, card_bank, last4, blocked, kyc
    apps = []
    pool = []
    for off in offs:
        # repeat buyers: ~22% of applications come from an existing client
        if pool and rnd.random() < 0.22:
            ui = rnd.choice(pool)
        else:
            nm, fem = person()
            brand = rnd.choices(["elcart", "visa", "mastercard"], [45, 35, 20])[0]
            last4 = f"{rnd.randint(1000, 9999)}"
            users.append([nm, phone(used), pin(fem), off - rnd.randint(0, 25), rnd.choice([80000, 100000, 120000, 150000, 200000]),
                          brand, rnd.choice(BANKS), last4, 0, 1])
            ui = len(users) - 1
            pool.append(ui)
        pi = rnd.choices(range(len(SEED_PRODUCTS)), weights)[0]
        cat, b, n, price, variants, lbl, step, po, cols, *prices = SEED_PRODUCTS[pi]
        vi = min(len(variants) - 1, int(rnd.random() ** 1.8 * len(variants)))
        ci = rnd.randrange(len(cols))
        months = rnd.choices([3, 6, 12, 24], [12, 30, 38, 20])[0]
        down = rnd.choices([0, 10, 20, 30], [40, 25, 22, 13])[0]
        c = services.calc(services.final_price(price, variants, variants[vi], step, prices[0] if prices else None), months, down)
        if off >= -2:
            status = rnd.choices(["review", "approved", "rejected", "signed"], [30, 20, 15, 35])[0]
        else:
            status = rnd.choices(["signed", "rejected"], [83, 17])[0]
        ratio = {"review": rnd.uniform(0.37, 0.48), "rejected": rnd.uniform(0.55, 0.9)}.get(status, rnd.uniform(0.1, 0.32))
        income = max(15000, round(c["monthly"] / ratio / 1000) * 1000)
        u = users[ui]
        if status != "rejected" and u[4] < c["total"]:
            u[4] = (c["total"] // 10000 + 2) * 10000
        pts, dec, note = services.score(income, c["monthly"], c["total"], u[4])
        if dec != status and status == "review":  # нагрузка в норме, но есть другой повод для ручной проверки
            pts, note = min(pts, 55), "Стаж на текущей работе меньше 6 месяцев — ручная проверка"
        elif dec != status and status == "rejected":
            pts, note = min(pts, 20), "Просрочки в кредитной истории (Ишеним) — отказ"
        elif dec != status and status in ("approved", "signed"):
            note = f"Нагрузка {c['monthly'] / income:.0%} от дохода"
        kind, param, auto = 0, 0, 1
        if status == "signed":
            r = rnd.random()
            if r < 0.06 and off <= -40:
                kind, param, auto = 1, rnd.randint(4, min(80, -off - 32)), 0  # просрочка
            elif r < 0.15 and off <= -60:
                kind, param = 2, rnd.randint(2, -off - 32)  # досрочное погашение
            elif r < 0.27:
                kind = 3  # иногда платит с опозданием
            if kind != 1:
                auto = 1 if rnd.random() < 0.72 else 0
        contact = f"Брат, +996 {rnd.choice(PREFIX)} {rnd.randint(100, 999)} {rnd.randint(100, 999)}"
        apps.append([ui, pi, vi, ci, months, down, off, status, rnd.choice(EMPLOYERS), income, contact, pts, note, auto, kind, param,
                     rnd.randint(9, 20), rnd.randint(0, 59)])
        if seller_of.get(pi) is None:
            raise SystemExit(f"product {pi} has no seller")

    # registered users without purchases (some without KYC), two blocked
    for _ in range(46):
        nm, fem = person()
        brand = rnd.choices(["elcart", "visa", "mastercard"], [45, 35, 20])[0]
        users.append([nm, phone(used), pin(fem) if rnd.random() < 0.5 else "", -rnd.randint(0, 330), 150000, brand, rnd.choice(BANKS),
                      f"{rnd.randint(1000, 9999)}", 0, 1 if rnd.random() < 0.45 else 0])
    for ui in rnd.sample(range(len(users) - 46, len(users)), 2):
        users[ui][8] = 1
    users_sorted = sorted(range(len(users)), key=lambda i: users[i][3])
    remap = {old: new for new, old in enumerate(users_sorted)}
    users = [users[i] for i in users_sorted]
    for a in apps:
        a[0] = remap[a[0]]
    data = {"v": 1, "note": "Демо-история: смещения дат в днях от сегодняшнего дня; см. backend/tools/gen_history.py",
            "sellers": sellers, "users": users, "apps": apps}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"{OUT}: {len(sellers)} sellers, {len(users)} users, {len(apps)} applications, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()

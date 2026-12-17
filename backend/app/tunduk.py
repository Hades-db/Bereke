"""Түндүк (СМЭВ «Тундук») — межведомственная проверка клиента. Сейчас эмуляция до подключения договора.

Продакшен: запросы через шлюз Түндүк к ГРС (паспорт, прописка), Соцфонду (место работы, доход за 6 мес)
и ИБ «Ишеним» (кредитная история) — только с согласия клиента, отметка о согласии хранится в профиле.
Результат детерминирован от ПИН, поэтому одинаков на сервере и в браузерном демо (web/mock.js, tundukCheck).
"""
from datetime import date

EMPLOYERS = ["ОсОО «Ала-Тоо Ритейл»", "Министерство образования КР", "ОсОО «Бишкек Сервис»", "Мегаком", "Кыргызтелеком",
             "Городская больница №4", "ОсОО «Строй Инвест»", "Шоро", "Таможенная служба КР", "Индивидуальный предприниматель (патент)"]
STREETS = ["ул. Токтогула", "пр. Чуй", "ул. Киевская", "мкр. Джал", "ул. Ахунбаева", "ул. Московская", "мкр. Асанбай", "ул. Ленина"]


def hstr(s: str) -> int:
    h = 0
    for ch in s:
        h = (h * 31 + ord(ch)) % 1000003
    return h


def birth_date(pin: str) -> date | None:
    """ПИН КР: 1 — женщина, 2 — мужчина, затем ДДММГГГГ и 5 цифр."""
    try:
        return date(int(pin[5:9]), int(pin[3:5]), int(pin[1:3]))
    except (ValueError, IndexError):
        return None


def age(pin: str, today: date | None = None) -> int | None:
    b, t = birth_date(pin), today or date.today()
    return t.year - b.year - ((t.month, t.day) < (b.month, b.day)) if b else None


def check(pin: str, city: str) -> dict:
    h = hstr(pin)
    credit = "bad" if h % 10 == 0 else "none" if h % 10 in (1, 2) else "good"
    return {
        "passport": "Действителен", "name_match": True,
        "registration": f"{city or 'г. Бишкек'}, {STREETS[h % len(STREETS)]}, {10 + h % 140}",
        "employer": EMPLOYERS[(h // 7) % len(EMPLOYERS)],
        "income": 30000 + (h // 13) % 13 * 7000,  # средняя зарплата по отчислениям в Соцфонд за 6 месяцев
        "employed_months": 4 + (h // 17) % 70,
        "credit": credit,  # good — без просрочек, none — нет истории, bad — просрочки
        "active_loans": 0 if credit != "good" else (h // 19) % 3,
    }

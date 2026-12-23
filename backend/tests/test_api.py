import io
import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/t.db"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp()
os.environ["BEREKE_SMS_LIMIT"] = "1000"  # одни и те же номера входят во многих тестах; сам лимит проверяет test_sms_limit

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app import services


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def register(c, phone):
    digits = "".join(ch for ch in phone if ch.isdigit())
    code = c.post("/api/auth/register/start", json={"phone": phone}).json()["dev_code"]
    r = c.post("/api/auth/register", json=dict(phone=phone, code=code, password="Secret123", name="Тестов Тест Тестович", pin=f"2{int(digits[-7:-5]) % 28 + 1:02d}{int(digits[-9:-7]) % 12 + 1:02d}1990{digits[-5:]}",
               passport="ID" + digits[-7:], city="Бишкек", address="ул. Тестовая 1",
               contacts=[{"relation": "Мама", "name": "Тестова Мама", "phone": "+996 555 999 001"}, {"relation": "Брат", "name": "Тестов Брат", "phone": "+996 555 999 002"}]))
    assert r.status_code == 200, r.text


def login(c, phone):
    code = c.post("/api/auth/request-otp", json={"phone": phone}).json()["dev_code"]
    r = c.post("/api/auth/verify", json={"phone": phone, "code": code})
    if r.status_code == 404:  # вход по SMS — только для зарегистрированных
        register(c, phone)
        code = c.post("/api/auth/request-otp", json={"phone": phone}).json()["dev_code"]
        r = c.post("/api/auth/verify", json={"phone": phone, "code": code})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["token"]}


GOOD_PIN = "22505199500482"  # по Түндүк: доход 93 000, стаж 1+ год, хорошая кредитная история
IMG = lambda: {"file": ("a.jpg", io.BytesIO(b"\xff\xd8\xff" + b"0" * 2000), "image/jpeg")}
CONTACT = {"relation": "Брат", "name": "Бакыт Исаков", "phone": "+996 550 987 654"}


def verified(c, phone, pin=GOOD_PIN, name="Исаков Бекзат Маратович"):
    """Клиент с заполненным профилем и пройденной идентификацией (документы + Түндүк)."""
    h = login(c, phone)
    c.patch("/api/me", json={"name": name, "pin": pin, "passport": "ID1234567", "city": "Бишкек", "address": "ул. Токтогула 10, кв 5"}, headers=h)
    for k in ("id", "id_back", "selfie"):
        c.post(f"/api/kyc/{k}", files=IMG(), headers=h)
    me = c.post("/api/kyc/verify", headers=h).json()
    assert me["kyc_verified"] and me["tunduk"]["income"] > 0
    return h


def apply(c, h, name="iPhone 15", months=12, down=0, choose=True):
    p = next(x for x in c.get("/api/products").json() if x["name"] == name)
    c.post("/api/kyc/selfie_doc", files=IMG(), headers=h)
    a = c.post("/api/applications", headers=h, json=dict(product_id=p["id"], storage=p["storages"][0], months=months, down_pct=down, contact=CONTACT)).json()
    if choose and a["status"] == "offers":
        best = next(o for o in a["offers"] if o.get("best"))
        a = c.post(f"/api/applications/{a['id']}/choose", json={"lender": best["code"]}, headers=h).json()
    return a


IMEI = "490154203237518"  # корректный IMEI (контрольная сумма Луна)


def handover(c, h, a, seller_phone="+996 555 100 101", serial=IMEI):
    """Выдача в магазине: продавец показывает QR, покупатель сканирует и подписывает акт."""
    sh = login(c, seller_phone)
    qr = c.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": serial}, headers=sh).json()
    act = c.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=h).json()
    return c.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True, "geo": {"lat": 42.87, "lng": 74.59, "accuracy": 20}}, headers=h).json()


def sign(c, h, a):
    code = c.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    a = c.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    assert a["status"] == "awaiting"
    return handover(c, h, a)


def test_calc_rules():
    assert services.calc(89900, 12, 0)["overpayment"] == 0
    c = services.calc(100000, 24, 0)
    assert c["overpayment"] == 12000 and c["monthly"] == 4667
    with pytest.raises(ValueError):
        services.calc(1000, 5, 0)


def test_schedule_sums():
    rows = services.build_schedule(__import__("datetime").date(2026, 1, 31), 6, 100000, 10000)
    assert sum(r["amount"] for r in rows) == 90000
    assert rows[0]["due_date"].isoformat() == "2026-02-28"


def test_auth_wrong_code_and_unauth(client):
    client.post("/api/auth/request-otp", json={"phone": "+996700111222"})
    r = client.post("/api/auth/verify", json={"phone": "+996700111222", "code": "abcd"})
    assert r.status_code == 400
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/installments").status_code == 401
    code = client.post("/api/auth/request-otp", json={"phone": "+996700111222"}).json()["dev_code"]
    r = client.post("/api/auth/verify", json={"phone": "+996700111222", "code": code})
    assert r.status_code == 404 and "зарегистрируйтесь" in r.json()["detail"]  # аккаунт создаётся только регистрацией


def test_full_flow(client):
    h = login(client, "+996 700 123 456")
    prods = client.get("/api/products").json()
    p0 = next(p for p in prods if p["name"] == "iPhone 15")
    pid = p0["id"]
    assert len(p0["colors"]) == 3 and p0["seller"]["name"] == "Ай-Стор Бишкек" and p0["seller"]["legal_name"].startswith("ОсОО")
    body = dict(product_id=pid, storage=p0["storages"][0], months=12, color="Blue", down_pct=0, contact=CONTACT)
    # без идентификации заявку не отправить
    assert client.post("/api/applications", json=body, headers=h).status_code == 400
    assert client.post("/api/kyc/verify", headers=h).status_code == 400  # документы не загружены
    client.patch("/api/me", json={"name": "Токтогулов Азамат Маратович", "pin": GOOD_PIN, "city": "Бишкек", "address": "ул. Ленина 1"}, headers=h)
    assert client.patch("/api/me", json={"pin": "12345"}, headers=h).status_code == 422
    for k in ("id", "id_back", "selfie"):
        client.post(f"/api/kyc/{k}", files=IMG(), headers=h)
    me = client.post("/api/kyc/verify", headers=h).json()
    assert me["kyc_verified"] and me["tunduk"]["employer"] and me["birth_date"] == "1995-05-25"
    assert client.patch("/api/me", json={"pin": "21509199501234"}, headers=h).status_code == 400  # ПИН подтверждён
    # нужно свежее селфи с документом и корректное контактное лицо
    assert client.post("/api/applications", json=body, headers=h).status_code == 400
    client.post("/api/kyc/selfie_doc", files=IMG(), headers=h)
    assert client.post("/api/applications", json={**body, "contact": {**CONTACT, "relation": "Сосед"}}, headers=h).status_code == 422
    assert client.post("/api/applications", json={**body, "contact": {**CONTACT, "phone": "+996 700 123 456"}}, headers=h).status_code == 422
    a = client.post("/api/applications", json=body, headers=h).json()
    assert a["status"] == "offers" and a["color"] == "Blue" and len(a["offers"]) == 6 and a["contact_info"]["relation"] == "Брат"
    ok = [o for o in a["offers"] if o["status"] == "approved"]
    assert ok and sum(1 for o in ok if o.get("best")) == 1
    declined = [o for o in a["offers"] if o["status"] == "declined"]
    assert all(o["reason"] for o in declined)
    # нельзя выбрать отказавшую организацию и нельзя подписать до выбора
    if declined:
        assert client.post(f"/api/applications/{a['id']}/choose", json={"lender": declined[0]["code"]}, headers=h).status_code == 400
    assert client.post(f"/api/applications/{a['id']}/sign-code", headers=h).status_code == 400
    pick = max(ok, key=lambda o: o["overpayment"])  # клиент может выбрать любое одобрение, не только лучшее
    a = client.post(f"/api/applications/{a['id']}/choose", json={"lender": pick["code"]}, headers=h).json()
    assert a["status"] == "approved" and a["lender"]["code"] == pick["code"] and a["monthly"] == pick["monthly"]

    # sign with wrong then right code
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    wrong = "0000" if code != "0000" else "1111"
    assert client.post(f"/api/applications/{a['id']}/sign", json={"code": wrong}, headers=h).status_code == 400
    a = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    assert a["status"] == "awaiting" and a["handover_deadline"] and client.get("/api/installments", headers=h).json() == []  # до выдачи долга нет
    inst = handover(client, h, a)
    assert inst["months_total"] == 12 and inst["months_paid"] == 0 and inst["product"]["id"] == pid
    assert inst["remaining"] == pick["total"] - a["down_amount"]

    # another user can't touch it
    h2 = login(client, "+996 700 999 888")
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h2).status_code == 404

    r = client.post(f"/api/installments/{inst['id']}/pay", headers=h).json()
    assert r["months_paid"] == 1
    r = client.post(f"/api/installments/{inst['id']}/pay-early", headers=h).json()
    assert r["status"] == "Погашена" and r["remaining"] == 0
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=h).status_code == 400


def test_no_owner_panel(client):
    # панель владельца убрана: служебных API и аккаунта владельца нет
    h = verified(client, "+996 555 111 000")
    for path in ("/api/admin/stats", "/api/admin/applications", "/api/owner/dataset"):
        assert client.get(path, headers=h).status_code == 404
    assert client.post("/api/auth/login", json={"phone": "+996 700 000 000", "password": "Owner2026"}).status_code == 401


def test_all_lenders_decline(client):
    h = verified(client, "+996 777 000 111", pin="11111199000000")  # плохая или пустая история, небольшой доход
    tk = client.get("/api/me", headers=h).json()["tunduk"]
    a = apply(client, h, name="MacBook Air 13 M3", months=3)
    assert a["status"] == "rejected" and all(o["status"] == "declined" for o in a["offers"]), (tk, a["offers"])


def test_categories(client):
    cats = client.get("/api/categories").json()
    assert len(cats) == 10 and all(c["count"] > 0 for c in cats)
    tvs = client.get("/api/products?category=tv").json()
    assert tvs and all(p["category"] == "tv" and p["option_label"] == "Диагональ" for p in tvs)
    tv = tvs[0]
    big = client.post("/api/calc", json=dict(product_id=tv["id"], storage=tv["storages"][1], months=12)).json()
    assert big["price"] == tv["price"] + tv["option_step"]


def test_gold_and_jewelry(client):
    bar = client.get("/api/products?category=gold").json()[0]
    assert bar["option_label"] == "Вес" and len(bar["option_prices"]) == len(bar["storages"])
    for i, w in enumerate(bar["storages"]):
        c = client.post("/api/calc", json=dict(product_id=bar["id"], storage=w, months=12)).json()
        assert c["price"] == bar["option_prices"][i]
    ring = next(p for p in client.get("/api/products?category=jewelry").json() if "Кольцо" in p["name"])
    prices = {client.post("/api/calc", json=dict(product_id=ring["id"], storage=s, months=6)).json()["price"] for s in ring["storages"]}
    assert prices == {ring["price"]}  # размер кольца не меняет цену


def test_password_auth(client):
    # демо-клиент входит по паролю
    r = client.post("/api/auth/login", json={"phone": "+996 777 123 456", "password": "Bereke2026"})
    assert r.status_code == 200 and r.json()["user"]["has_password"]
    assert client.post("/api/auth/login", json={"phone": "+996 777 123 456", "password": "wrong123"}).status_code == 401
    # регистрация: занятый номер, слабый пароль, неверный и верный код
    assert client.post("/api/auth/register/start", json={"phone": "+996777123456"}).status_code == 409
    ph = "+996 701 222 333"
    code = client.post("/api/auth/register/start", json={"phone": ph}).json()["dev_code"]
    bad = "0000" if code != "0000" else "1111"
    assert client.post("/api/auth/check-code/register", json={"phone": ph, "code": bad}).status_code == 400
    assert client.post("/api/auth/check-code/register", json={"phone": ph, "code": code}).status_code == 200
    reg = dict(phone=ph, code=code, password="Secret123", name="Абдыкадыров Нурлан Бакытович", pin="21003199012345", passport="id 7654321",
               city="Ош", address="ул. Ленина 205, кв 3",
               contacts=[{"relation": "Мама", "name": "Абдыкадырова Жылдыз", "phone": "+996 555 333 222"}, {"relation": "Брат", "name": "Абдыкадыров Улан", "phone": "+996 700 333 222"}])
    assert client.post("/api/auth/register", json={**reg, "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "password": "onlyletters"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "name": "Нурлан"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "pin": "21003201512345"}).json()["detail"] == "Рассрочка доступна с 18 до 75 лет"
    assert client.post("/api/auth/register", json={**reg, "passport": "123"}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "contacts": reg["contacts"][:1]}).json()["detail"] == "Укажите минимум 2 контакта членов семьи"
    assert client.post("/api/auth/register", json={**reg, "contacts": [reg["contacts"][0]] * 2}).status_code == 422
    assert client.post("/api/auth/register", json={**reg, "contacts": [reg["contacts"][0], {**reg["contacts"][1], "relation": "Сосед"}]}).status_code == 422
    r = client.post("/api/auth/register", json=reg)
    assert r.status_code == 200 and r.json() == {"registered": True, "phone": "+996 701 222 333"}  # токен не выдаётся: дальше вход
    r = client.post("/api/auth/login", json={"phone": ph, "password": "Secret123"})
    me = r.json()["user"]
    assert me["name"] == "Абдыкадыров Нурлан Бакытович" and me["passport"] == "ID7654321" and len(me["contacts"]) == 2 and not me["kyc_verified"]
    old = {"Authorization": "Bearer " + r.json()["token"]}
    # контакты семьи можно изменить в профиле (минимум 2)
    assert client.put("/api/me/contacts", json={"contacts": reg["contacts"][:1]}, headers=old).status_code == 422
    assert len(client.put("/api/me/contacts", json={"contacts": reg["contacts"] + [{"relation": "Супруга", "name": "Айжан", "phone": "+996 777 333 222"}]}, headers=old).json()["contacts"]) == 3
    # блокировка после 5 неверных паролей
    for _ in range(5):
        client.post("/api/auth/login", json={"phone": ph, "password": "Wrong1234"})
    assert client.post("/api/auth/login", json={"phone": ph, "password": "Secret123"}).status_code == 429
    # восстановление пароля снимает блокировку и завершает старые сессии
    assert client.post("/api/auth/reset/start", json={"phone": "+996 709 000 000"}).status_code == 404
    code = client.post("/api/auth/reset/start", json={"phone": ph}).json()["dev_code"]
    r = client.post("/api/auth/reset", json={"phone": ph, "code": code, "password": "NewPass2026"})
    assert r.status_code == 200
    assert client.get("/api/me", headers=old).status_code == 401
    assert client.post("/api/auth/login", json={"phone": ph, "password": "NewPass2026"}).status_code == 200
    # смена пароля из профиля
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert client.post("/api/me/password", json={"old_password": "nope", "new_password": "Another2026"}, headers=h).status_code == 400
    assert client.post("/api/me/password", json={"old_password": "NewPass2026", "new_password": "Another2026"}, headers=h).status_code == 200
    client.post("/api/auth/logout", headers=h)
    assert client.get("/api/me", headers=h).status_code == 401


def test_notifications_and_reminders(client):
    h = verified(client, "+996 700 555 777")
    assert client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).status_code == 400
    inst = sign(client, h, apply(client, h, months=3))
    feed = client.get("/api/notifications", headers=h).json()
    assert feed["unread"] == 3 and feed["items"][0]["title"] == "Товар получен — рассрочка активна" and feed["items"][2]["title"].startswith("Одобрили")
    # напоминание за 3 дня, повтор не дублирует
    r = client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).json()
    assert r["created"]["reminder"] == 1
    assert client.post("/api/notifications/simulate", json={"scenario": "remind3"}, headers=h).json()["created"]["reminder"] == 0
    # клиент отключил «за 1 день» — такое напоминание не создаётся
    s = client.put("/api/me/notify", json={"push": True, "sms": False, "days": [3, 0], "time": "09:00"}, headers=h).json()
    assert s["days"] == [3, 0] and s["sms"] is False
    assert client.post("/api/notifications/simulate", json={"scenario": "remind1"}, headers=h).json()["created"]["reminder"] == 0
    # просрочка (без автосписания) и автосписание в день платежа
    r = client.post("/api/notifications/simulate", json={"scenario": "overdue"}, headers=h).json()
    assert r["created"]["overdue"] == 1  # одно сообщение, а не по одному на каждый порог
    r = client.post("/api/notifications/simulate", json={"scenario": "due"}, headers=h).json()
    assert r["created"]["autopay"] == 1
    assert client.get("/api/installments", headers=h).json()[0]["months_paid"] == 1
    kinds = [n["kind"] for n in client.get("/api/notifications", headers=h).json()["items"]]
    assert {"contract", "reminder", "overdue", "autopay"} <= set(kinds)
    client.post(f"/api/installments/{inst['id']}/pay", headers=h)
    assert client.get("/api/notifications", headers=h).json()["items"][0]["kind"] == "paid"
    client.post("/api/notifications/read", json={}, headers=h)
    assert client.get("/api/notifications", headers=h).json()["unread"] == 0


def test_cards_and_checkout(client):
    h = verified(client, "+996 700 444 333")
    cards = client.get("/api/cards", headers=h).json()
    assert [c["last4"] for c in cards] == ["4821", "9104"] and cards[0]["is_default"]
    bad = lambda **kw: client.post("/api/cards", json={"number": "4111111111111111", "exp": "12/30", "cvv": "123", **kw}, headers=h)
    assert bad(number="4111111111111112").status_code == 422
    assert bad(exp="01/20").json()["detail"] == "Срок действия карты истёк"
    assert bad(cvv="12").status_code == 422
    visa = bad(make_default=True).json()
    assert visa["brand"] == "visa" and visa["is_default"] and "number" not in visa
    assert client.get("/api/me", headers=h).json()["card"] == "Visa •••• 1111"
    inst = sign(client, h, apply(client, h, months=6))
    # оплата 2 платежей сохранённой картой с 3-D Secure
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "count", "count": 2, "card_id": cards[1]["id"]}, headers=h).json()
    assert r["tx"]["status"] == "pending" and r["tx"]["payments"] == [1, 2]
    wrong = "0000" if r["dev_code"] != "0000" else "1111"
    assert client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": wrong}, headers=h).status_code == 400
    ok = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert ok["tx"]["status"] == "success" and ok["installment"]["months_paid"] == 2 and ok["tx"]["card"]["last4"] == "9104"
    assert "Visa •••• 9104" in client.get("/api/notifications", headers=h).json()["items"][0]["body"]
    # отказ банка по новой разовой карте
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "next", "new_card": {"number": "4000 0000 0000 0002", "exp": "12/30", "cvv": "123", "save": False}}, headers=h).json()
    d = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert d["tx"]["status"] == "declined" and d["tx"]["reason"] == "Недостаточно средств на карте" and d["installment"]["months_paid"] == 2
    assert len(client.get("/api/cards", headers=h).json()) == 3  # разовая карта не сохранилась
    hist = client.get("/api/transactions", headers=h).json()
    assert [t["status"] for t in hist] == ["declined", "success"]
    # автосписание с отклоняемой карты не проходит и уведомляет
    bad_card = client.post("/api/cards", json={"number": "4000000000000002", "exp": "12/30", "cvv": "123", "make_default": True}, headers=h).json()
    s = client.post("/api/notifications/simulate", json={"scenario": "due"}, headers=h).json()
    assert s["created"]["autopay_fail"] == 1 and s["created"]["autopay"] == 0
    assert client.get("/api/installments", headers=h).json()[0]["months_paid"] == 2
    # удаление основной карты переназначает основную
    left = client.delete(f"/api/cards/{bad_card['id']}", headers=h).json()
    assert any(c["is_default"] for c in left) and all(c["id"] != bad_card["id"] for c in left)
    # полное погашение
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "full"}, headers=h).json()
    ok = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()
    assert ok["installment"]["status"] == "Погашена" and ok["tx"]["kind"] == "early"


def test_seller_cabinet(client):
    h = login(client, "+996 555 100 101")  # Ай-Стор Бишкек
    me = client.get("/api/seller/me", headers=h).json()
    assert me["name"] == "Ай-Стор Бишкек" and me["status"] == "active"
    prods = client.get("/api/seller/products", headers=h).json()
    assert len(prods) == 6 and all(p["seller_id"] == prods[0]["seller_id"] for p in prods) and sum(p["sold"] for p in prods) > 0
    sales = client.get("/api/seller/sales", headers=h).json()
    assert sales and all("commission" not in x and "phone" not in x for x in sales)
    assert sales[0]["buyer"].endswith(".")
    # чужой товар недоступен; клиент не попадает в кабинет
    other = next(p for p in client.get("/api/products").json() if p["seller_id"] != prods[0]["seller_id"])
    assert client.put(f"/api/seller/products/{other['id']}", json={"active": False}, headers=h).status_code == 404
    assert client.get("/api/seller/products", headers=login(client, "+996 700 999 111")).status_code == 403
    # добавить → скрыть → показать → удалить
    body = dict(category="phones", brand="Apple", name="iPhone 16e", price=69900, color_name="Black", color_hex="#222222",
                storages=["128 ГБ", "256 ГБ"], option_label="Память", option_step=10000, colors=[{"name": "Black", "hex": "#222222"}, {"name": "White", "hex": "#F4F4F2"}])
    p = client.post("/api/seller/products", json=body, headers=h).json()
    catalog = lambda: {x["id"] for x in client.get("/api/products").json()}
    assert p["id"] in catalog()
    client.put(f"/api/seller/products/{p['id']}", json={"active": False}, headers=h)
    assert p["id"] not in catalog()
    client.put(f"/api/seller/products/{p['id']}", json={"active": True, "price": 67900}, headers=h)
    assert next(x for x in client.get("/api/products").json() if x["id"] == p["id"])["price"] == 67900
    assert client.delete(f"/api/seller/products/{p['id']}", headers=h).json() == {"ok": True}
    assert p["id"] not in catalog() and p["id"] not in {x["id"] for x in client.get("/api/seller/products", headers=h).json()}
    assert client.post("/api/calc", json={"product_id": p["id"], "storage": "128 ГБ", "months": 6}).status_code == 404


def test_handover_by_seller_qr(client):
    h = verified(client, "+996 700 321 654")
    a = apply(client, h)
    code = client.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    a = client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()
    sh = login(client, "+996 555 100 101")
    orders = client.get("/api/seller/orders", headers=sh).json()
    assert any(o["id"] == a["id"] and o["buyer"].endswith(".") for o in orders["awaiting"])
    other_seller = login(client, "+996 555 100 103")
    assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=other_seller).status_code == 404
    assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": "490154203237519"}, headers=sh).status_code == 422  # не проходит Луна
    qr = client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": "4901 5420 3237 518"}, headers=sh).json()
    assert qr["payload"].startswith("BRK1:") and len(qr["code"]) == 6 and qr["ttl"] == 180
    assert client.post(f"/api/seller/handovers/{qr['id']}/photo", files=IMG(), headers=sh).json()["photo"]
    # чужой покупатель не может отсканировать, мусорный QR не принимается, подписать без скана нельзя
    stranger = verified(client, "+996 700 321 655")
    assert client.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=stranger).status_code == 403
    assert client.post("/api/handover/scan", json={"code": qr["code"]}, headers=stranger).status_code == 404
    assert client.post("/api/handover/scan", json={"payload": "https://example.com"}, headers=h).status_code == 400
    assert client.post(f"/api/handover/{qr['id']}/confirm", json={"code": "1234", "agree": True}, headers=h).status_code == 400
    # ручной ввод 6 цифр, акт с IMEI и продавцом
    act = client.post("/api/handover/scan", json={"code": qr["code"]}, headers=h).json()
    assert "490154203237518" in act["act_text"] and "ОсОО «Ай Стор Азия»" in act["act_text"] and act["is_imei"]
    assert client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": False}, headers=h).status_code == 422
    inst = client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True, "geo": {"lat": 42.87, "lng": 74.59}}, headers=h).json()
    assert inst["months_paid"] == 0 and client.get(f"/api/seller/handovers/{qr['id']}", headers=sh).json()["status"] == "confirmed"
    assert client.post("/api/handover/scan", json={"payload": qr["payload"]}, headers=h).status_code == 400  # повторно нельзя
    assert any(o["id"] == a["id"] and o["imei"] == IMEI for o in client.get("/api/seller/orders", headers=sh).json()["handed"])
    # отказ от покупки до выдачи и автоотмена через 72 часа
    a2 = apply(client, h, months=6, down=50)  # полная сумма уже не помещается в лимит
    code = client.post(f"/api/applications/{a2['id']}/sign-code", headers=h).json()["dev_code"]
    a2 = client.post(f"/api/applications/{a2['id']}/sign", json={"code": code}, headers=h).json()
    assert client.post(f"/api/applications/{a2['id']}/cancel", headers=h).json()["status"] == "canceled"
    a3 = apply(client, h, months=3, down=50)
    code = client.post(f"/api/applications/{a3['id']}/sign-code", headers=h).json()["dev_code"]
    client.post(f"/api/applications/{a3['id']}/sign", json={"code": code}, headers=h)
    from app.db import SessionLocal
    from app.models import Application
    from datetime import datetime, timedelta
    with SessionLocal() as db:
        db.get(Application, a3["id"]).handover_deadline = datetime.utcnow() - timedelta(minutes=1)
        db.commit()
    st = {x["id"]: x["status"] for x in client.get("/api/applications", headers=h).json()}
    assert st[a3["id"]] == "canceled"
    assert client.post(f"/api/seller/orders/{a3['id']}/handover", json={"imei": IMEI}, headers=sh).status_code == 400


JPG = "data:image/jpeg;base64," + __import__("base64").b64encode(b"\xff\xd8\xff" + b"0" * 500).decode()
SHOP = dict(kind="ОсОО", legal_name="ОсОО «Тест Маркет»", inn="01234567890123", head="Асанов Нурлан", name="Тест Маркет", city="Бишкек", address="ул. Киевская 5",
            hours="10:00–19:00", bank="MBank", account="1234567890123456", docs={"reg": JPG, "id": JPG, "store": JPG}, agree=True)


def shop_ticket(c, phone):
    code = c.post("/api/seller/register/start", json={"phone": phone}).json()["dev_code"]
    return c.post("/api/seller/register/check", json={"phone": phone, "code": code}).json()["ticket"]


def awaiting(c, h, **kw):
    a = apply(c, h, **kw)
    code = c.post(f"/api/applications/{a['id']}/sign-code", headers=h).json()["dev_code"]
    return c.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=h).json()


def test_shop_registration(client, monkeypatch):
    phone = "+996 555 300 100"
    t = shop_ticket(client, phone)
    post = lambda **kw: client.post("/api/seller/register", json={**SHOP, "phone": phone, "ticket": t, **kw})
    assert post(inn="11234567890123").status_code == 422  # у организации ИНН начинается с 0
    assert post(kind="ИП").status_code == 422
    assert post(account="123").status_code == 422
    assert post(agree=False).status_code == 422
    assert post(docs={"reg": JPG, "id": JPG, "store": "data:text/html;base64,AAAA"}).status_code == 422
    assert post(ticket="00000000").status_code == 400
    r = post()
    assert r.status_code == 200, r.text
    h = {"Authorization": "Bearer " + r.json()["token"]}
    assert client.get("/api/seller/me", headers=h).json()["status"] == "pending"
    p = client.post("/api/seller/products", json=dict(brand="Тест", name="Модель", price=5000, color_name="Чёрный", storages=["Стандарт"]), headers=h).json()
    assert p["id"] not in {x["id"] for x in client.get("/api/products").json()}  # до проверки товаров на витрине нет
    from app import seller as mod
    from datetime import timedelta
    monkeypatch.setattr(mod, "REVIEW_TIME", timedelta(0))
    assert client.get("/api/seller/me", headers=h).json()["status"] == "active"
    assert p["id"] in {x["id"] for x in client.get("/api/products").json()}
    assert client.post("/api/seller/register/start", json={"phone": phone}).status_code == 409
    other = "+996 555 300 101"
    assert client.post("/api/seller/register", json={**SHOP, "phone": other, "ticket": shop_ticket(client, other)}).status_code == 409  # тот же ИНН
    # магазин из истории «на проверке» сам не активируется
    assert client.get("/api/seller/me", headers=login(client, "+996 555 100 109")).json()["status"] == "pending"
    # смена счёта — только с кодом
    assert client.put("/api/seller/shop/requisites", json=dict(bank="MBank", account="1111222233334444", code="0"), headers=h).status_code == 400
    code = client.post("/api/seller/shop/requisites-code", headers=h).json()["dev_code"]
    assert client.put("/api/seller/shop/requisites", json=dict(bank="Бакай Банк", account="1111 2222 3333 4444", code=code), headers=h).json()["account_mask"] == "•••• 4444"


def test_staff_roles(client):
    h = login(client, "+996 555 100 101")
    team = client.get("/api/seller/staff", headers=h).json()
    assert [x["role"] for x in team] == ["owner", "manager", "cashier"]
    cash, mgr = login(client, "+996 555 100 131"), login(client, "+996 555 100 121")
    assert client.get("/api/seller/orders", headers=cash).status_code == 200
    for path in ("products", "sales", "payouts", "staff"):
        assert client.get("/api/seller/" + path, headers=cash).status_code == 403
    assert client.get("/api/seller/products", headers=mgr).status_code == 200 and client.get("/api/seller/payouts", headers=mgr).status_code == 403
    assert "bank" not in client.get("/api/seller/me", headers=cash).json()
    # покупатель Bereke становится кассиром и не теряет свой аккаунт
    buyer = verified(client, "+996 700 600 700")
    add = lambda **kw: client.post("/api/seller/staff", json={"name": "Бек", "phone": "+996 700 600 700", "role": "cashier", **kw}, headers=h)
    assert add(role="owner").status_code == 422
    u = next(x for x in add().json() if x["name"] == "Бек")
    assert add().status_code == 409 and client.get("/api/seller/orders", headers=buyer).status_code == 200
    a = awaiting(client, buyer)
    assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=buyer).status_code == 403  # сам себе не выдаёт
    handover(client, buyer, a, seller_phone="+996 555 100 131")
    row = next(x for x in client.get("/api/seller/orders/all", headers=h).json() if x["id"] == a["id"])
    assert row["handed_by"] == "Айгерим Токоева"
    assert next(x for x in client.get("/api/seller/staff", headers=h).json() if x["role"] == "cashier" and x["name"] == "Айгерим Токоева")["handed"] == 1
    assert client.delete(f"/api/seller/staff/{u['id']}", headers=h).status_code == 200
    assert client.get("/api/seller/orders", headers=buyer).status_code == 403 and client.get("/api/me", headers=buyer).json()["kyc_verified"]
    assert client.delete(f"/api/seller/staff/{team[0]['id']}", headers=h).status_code == 400


def test_stock_photos_import(client):
    h = login(client, "+996 555 100 101")
    body = dict(category="phones", brand="Nokia", name="X1 <b>'", price=1, color_name="Чёрный", storages=["64 ГБ", "128 ГБ"], option_prices=[20000, 24000],
                stocks=[1, None], photos=[JPG], description="Новый, гарантия год", popular=99)
    p = client.post("/api/seller/products", json=body, headers=h).json()
    assert p["name"] == "X1 b’" and p["price"] == 20000 and p["popular"] == 5
    assert client.get("/" + p["photos"][0]).status_code == 200 and client.get("/media/..%2f..%2fbereke.db").status_code == 404
    assert client.post("/api/seller/products", json={**body, "photos": ["https://evil.example/x.jpg"]}, headers=h).status_code == 422
    assert client.post("/api/seller/products", json={**body, "stocks": [1]}, headers=h).status_code == 422
    # последняя штука: отложена первому, второму подписать нельзя; отмена возвращает на склад
    b1, b2 = verified(client, "+996 700 810 001"), verified(client, "+996 700 810 002")
    a1, a2 = apply(client, b1, name=p["name"]), apply(client, b2, name=p["name"])
    left = lambda: next(x for x in client.get("/api/seller/products", headers=h).json() if x["id"] == p["id"])["stocks"]
    def sign_only(b, a):
        code = client.post(f"/api/applications/{a['id']}/sign-code", headers=b).json()["dev_code"]
        return client.post(f"/api/applications/{a['id']}/sign", json={"code": code}, headers=b)
    assert sign_only(b1, a1).status_code == 200 and left() == [0, None]
    assert sign_only(b2, a2).status_code == 400
    client.post(f"/api/applications/{a1['id']}/cancel", headers=b1)
    assert left() == [1, None] and sign_only(b2, a2).status_code == 200
    # правка карточки сохраняет прежнее фото; импорт обновляет цену и остаток, фото не трогает
    e = client.put(f"/api/seller/products/{p['id']}", json={"full": {**body, "name": p["name"], "photos": p["photos"], "stocks": [7, 2]}}, headers=h).json()
    assert e["photos"] == p["photos"] and e["stocks"] == [7, 2]
    items = [{**body, "name": p["name"], "photos": [], "option_prices": [21000, 25000], "stocks": [3, 3], "description": ""}, {**body, "name": "X2", "photos": []}]
    assert client.post("/api/seller/products/import", json={"items": items}, headers=h).json() == {"added": 1, "updated": 1}
    e = next(x for x in client.get("/api/seller/products", headers=h).json() if x["id"] == p["id"])
    assert e["price"] == 21000 and e["photos"] and e["description"] == "Новый, гарантия год"


def test_returns_and_payouts(client):
    h = login(client, "+996 555 100 101")
    pay = client.get("/api/seller/payouts", headers=h).json()
    assert pay["payouts"] and all(sum(i["amount"] for i in x["items"]) == x["amount"] for x in pay["payouts"])
    b = verified(client, "+996 700 820 001")
    a = awaiting(client, b, down=20)
    inst = handover(client, b, a)
    exp = client.get("/api/seller/payouts", headers=h).json()
    row = next(x for x in exp["pending"] if x["number"] == a["number"])
    assert 0 < row["amount"] < a["price"] - a["down_amount"]
    url = f"/api/seller/orders/{a['id']}/return"
    cash = login(client, "+996 555 100 131")
    assert client.post(url, json={"kind": "return", "reason": "defect"}, headers=cash).status_code == 403
    # обмен: нужен другой номер, график не меняется
    assert client.post(url, json={"kind": "exchange", "reason": "defect", "new_serial": IMEI}, headers=h).status_code == 422
    r = client.post(url, json={"kind": "exchange", "reason": "defect", "new_serial": "356938035643809"}, headers=h).json()["return"]
    assert client.post(url, json={"kind": "return", "reason": "defect"}, headers=h).status_code == 400  # один уже ждёт ответа
    code = client.post(f"/api/returns/{r['id']}/code", headers=b).json()["dev_code"]
    assert client.post(f"/api/returns/{r['id']}/confirm", json={"code": code}, headers=h).status_code == 404  # магазин не подтвердит за покупателя
    assert client.post(f"/api/returns/{r['id']}/confirm", json={"code": code}, headers=b).json()["status"] == "signed"
    assert next(x for x in client.get("/api/seller/orders/all", headers=h).json() if x["id"] == a["id"])["imei"] == "356938035643809"
    # возврат: рассрочка закрыта, платить нельзя, сумма не ждёт выплаты
    client.post(f"/api/installments/{inst['id']}/pay", headers=b)
    assert "по закону" in client.post(url, json={"kind": "return", "reason": "unsuitable"}, headers=h).json()["detail"]
    r = client.post(url, json={"kind": "return", "reason": "other", "note": "Продавец выдал не тот цвет"}, headers=h).json()["return"]
    assert r["down"] == a["down_amount"] and r["paid"] > 0
    code = client.post(f"/api/returns/{r['id']}/code", headers=b).json()["dev_code"]
    assert client.post(f"/api/returns/{r['id']}/confirm", json={"code": code}, headers=b).json()["status"] == "returned"
    i = client.get("/api/installments", headers=b).json()[0]
    assert i["status"] == "Возврат" and i["remaining"] == 0
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=b).status_code == 400
    assert a["number"] not in {x["number"] for x in client.get("/api/seller/payouts", headers=h).json()["pending"]}
    # возврат уже оплаченного магазину товара удерживается из следующей выплаты
    a = awaiting(client, b, months=6)
    handover(client, b, a)
    from app.db import SessionLocal
    from app.models import Application
    from datetime import timedelta
    with SessionLocal() as db:
        x = db.get(Application, a["id"])
        x.handed_at -= timedelta(days=8)
        db.commit()
    p = client.get("/api/seller/payouts", headers=h).json()
    assert a["number"] in {i["number"] for i in p["payouts"][0]["items"]} and sum(i["amount"] for i in p["payouts"][0]["items"]) == p["payouts"][0]["amount"]
    r = client.post(f"/api/seller/orders/{a['id']}/return", json={"kind": "return", "reason": "defect"}, headers=h).json()["return"]
    code = client.post(f"/api/returns/{r['id']}/code", headers=b).json()["dev_code"]
    client.post(f"/api/returns/{r['id']}/confirm", json={"code": code}, headers=b)
    assert next(x for x in client.get("/api/seller/payouts", headers=h).json()["pending"] if x["number"] == a["number"])["amount"] < 0


def db_edit(fn):
    from app.db import SessionLocal
    with SessionLocal() as db:
        fn(db)
        db.commit()


def restock():
    """Предыдущие тесты раскупают iPhone 15: возвращаем остаток."""
    from app.models import Product
    db_edit(lambda db: setattr(db.query(Product).filter_by(name="iPhone 15").one(), "stocks", [50, 50, 50]))


def test_honest_prices(client):
    """«От … /мес» нигде не ниже лучшего ответа банка на тех же условиях."""
    restock()
    h = verified(client, "+996 700 600 001")
    p = next(x for x in client.get("/api/products").json() if x["name"] == "iPhone 15")
    for months in (3, 6, 12, 24):
        c = client.post("/api/calc", json=dict(product_id=p["id"], storage=p["storages"][0], months=months, down_pct=20)).json()
        ok = [o for o in apply(client, h, months=months, down=20, choose=False)["offers"] if o["status"] == "approved"]
        assert ok and c["monthly"] <= min(o["monthly"] for o in ok) and c["overpayment"] <= min(o["overpayment"] for o in ok)
    assert p["monthly_from"] == 6991 > p["price"] / 12
    from app.lenders import best_terms
    assert best_terms(450000, 12)["overpayment"] == 31500 and best_terms(600000, 12) is None  # крупную сумму даёт один банк или никто


def test_credit_limit(client):
    h = verified(client, "+996 700 600 002")
    first, second = apply(client, h, down=0), apply(client, h, down=0)  # две заявки сразу, обе одобрены
    for a, status in ((first, 200), (second, 400)):
        r = client.post(f"/api/applications/{a['id']}/sign-code", headers=h)
        assert r.status_code == status
        if status == 200:
            assert client.post(f"/api/applications/{a['id']}/sign", json={"code": r.json()["dev_code"]}, headers=h).json()["status"] == "awaiting"
    assert "доступный лимит" in r.json()["detail"]
    assert "доступный лимит" in apply(client, h, choose=False)["detail"]
    assert apply(client, h, down=50, choose=False)["status"] == "offers"
    staff = verified(client, "+996 555 100 121")  # менеджер магазина тоже покупатель: лимит появляется после идентификации
    assert client.get("/api/me", headers=staff).json()["credit_limit"] == 150000
    # платежи по действующим договорам входят в нагрузку
    from app.lenders import offers
    tk = {"income": 40000, "credit": "good", "employed_months": 40}
    ok = lambda load: sum(o["status"] == "approved" for o in offers(GOOD_PIN, tk, 80000, 0, 12, load))
    assert ok(0) > ok(12000) > ok(30000) == 0


def test_penalty(client):
    from datetime import date, timedelta
    d = date(2026, 3, 1)
    assert [services.penalty(10000, d, d + timedelta(days=n)) for n in (-5, 0, 1, 7, 100, 400)] == [0, 0, 10, 70, 1000, 1000]
    from app.models import Installment
    h = verified(client, "+996 700 600 003")
    inst = sign(client, h, apply(client, h, months=6))

    def shift(db):
        i = db.get(Installment, inst["id"])
        i.auto_pay = False
        for p in i.payments:
            p.due_date = date.today() + timedelta(days=30 * (p.number - 1) - 40)
    db_edit(shift)
    i = client.get("/api/installments", headers=h).json()[0]
    f1, f2 = i["schedule"][0]["penalty"], i["schedule"][1]["penalty"]
    assert f1 == (i["monthly"] * 40 + 500) // 1000 and f2 == (i["monthly"] * 10 + 500) // 1000 and i["penalty"] == f1 + f2 and i["schedule"][2]["penalty"] == 0
    assert i["next_amount"] == i["monthly"] + f1 and i["remaining"] == inst["remaining"]
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "next"}, headers=h).json()
    assert r["tx"]["amount"] == i["monthly"] + f1 and r["tx"]["penalty"] == f1
    i = client.post(f"/api/transactions/{r['tx']['id']}/confirm", json={"code": r["dev_code"]}, headers=h).json()["installment"]
    assert i["schedule"][0] | {"due_date": ""} == {"number": 1, "due_date": "", "amount": i["monthly"], "paid": True, "penalty": f1} and i["penalty"] == f2
    r = client.post(f"/api/installments/{inst['id']}/checkout", json={"mode": "full"}, headers=h).json()
    assert r["tx"]["amount"] == i["remaining"] + f2
    # отказ автосписания повторяется раз в день, а не при каждом открытии приложения
    client.post("/api/cards", json={"number": "4000000000000002", "exp": "12/30", "cvv": "123", "make_default": True}, headers=h)
    client.post(f"/api/installments/{inst['id']}/autopay", headers=h)
    for _ in range(3):
        feed = client.get("/api/notifications", headers=h).json()["items"]
    assert sum(t["status"] == "declined" for t in client.get("/api/transactions", headers=h).json()) == 1
    late = [n for n in feed if n["kind"] == "overdue"]
    assert late and "неустойка" in late[0]["body"] and "на 10 дней" in late[0]["title"]


def test_act_has_time(client):
    """QR живёт 3 минуты, а после сканирования у покупателя 15 минут на проверку товара и подпись."""
    from datetime import timedelta
    from app.models import Handover
    b, sh = verified(client, "+996 700 600 004"), login(client, "+996 555 100 101")
    a = awaiting(client, b)

    def start():
        q = client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=sh).json()
        return q, client.post("/api/handover/scan", json={"payload": q["payload"]}, headers=b).json()
    older = lambda hid, m: db_edit(lambda db: setattr(db.get(Handover, hid), "expires_at", db.get(Handover, hid).expires_at - timedelta(minutes=m)))
    q, act = start()
    older(q["id"], 16)
    r = client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True}, headers=b)
    assert r.status_code == 400 and "Время на подпись" in r.json()["detail"]
    q, act = start()
    older(q["id"], 10)  # прошло 10 минут — раньше акт уже не подписывался
    st = client.get(f"/api/seller/handovers/{q['id']}", headers=sh).json()
    assert st["status"] == "scanned" and 280 <= st["left"] <= 300
    client.post("/api/handover/scan", json={"payload": q["payload"]}, headers=b)
    assert client.get(f"/api/seller/handovers/{q['id']}", headers=sh).json()["left"] <= 300  # повторный скан срок не продлевает


def test_blocking(client):
    from app.models import User, Seller
    b, sh = verified(client, "+996 700 600 005"), login(client, "+996 555 100 101")
    inst = sign(client, b, apply(client, b, down=50))
    a = awaiting(client, b, down=50)
    draft = apply(client, b, months=3, down=50)
    shop = lambda st: db_edit(lambda db: setattr(db.query(Seller).filter_by(name="Ай-Стор Бишкек").one(), "status", st))
    q = client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=sh).json()
    act = client.post("/api/handover/scan", json={"payload": q["payload"]}, headers=b).json()
    shop("blocked")
    try:
        assert client.post(f"/api/seller/orders/{a['id']}/handover", json={"imei": IMEI}, headers=sh).status_code == 403
        assert client.post("/api/handover/scan", json={"payload": q["payload"]}, headers=b).status_code == 403
        assert client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True}, headers=b).status_code == 403
        assert client.post(f"/api/applications/{draft['id']}/sign-code", headers=b).status_code == 403
        x = next(x for x in client.get("/api/applications", headers=b).json() if x["id"] == a["id"])
        assert x["status"] == "awaiting" and x["seller"]["active"] is False
    finally:
        shop("active")
    # заблокированный покупатель входит и платит, но не покупает; кабинет магазина заблокированному сотруднику закрыт
    db_edit(lambda db: [setattr(db.query(User).filter_by(phone=p).one(), "blocked", True) for p in ("+996700600005", "+996555100131")])
    b, cash = login(client, "+996 700 600 005"), login(client, "+996 555 100 131")
    assert client.get("/api/me", headers=b).json()["blocked"] and "detail" in apply(client, b, choose=False)
    assert client.post(f"/api/handover/{act['handover_id']}/confirm", json={"code": act["dev_code"], "agree": True}, headers=b).status_code == 403
    assert client.post(f"/api/installments/{inst['id']}/pay", headers=b).json()["months_paid"] == 1
    assert "заблокирован" in client.get("/api/seller/me", headers=cash).json()["detail"]
    db_edit(lambda db: setattr(db.query(User).filter_by(phone="+996555100131").one(), "blocked", False))


def test_offers_expire_and_identity_locked(client):
    from datetime import timedelta
    from app.models import Application
    h = verified(client, "+996 700 600 006")
    a = apply(client, h)
    assert a["offers_until"].endswith("Z")
    db_edit(lambda db: setattr(db.get(Application, a["id"]), "created_at", db.get(Application, a["id"]).created_at - timedelta(days=3, minutes=1)))
    r = client.post(f"/api/applications/{a['id']}/sign-code", headers=h)
    assert r.status_code == 400 and "истекли" in r.json()["detail"]
    assert client.get("/api/applications", headers=h).json()[0]["status"] == "canceled"
    me = client.get("/api/me", headers=h).json()
    for body in ({"name": "Чужое Имя"}, {"passport": "ID7654321"}, {"pin": "22505199500483"}):
        assert client.patch("/api/me", json=body, headers=h).status_code == 400
    assert client.patch("/api/me", json={"name": me["name"], "passport": me["passport"], "address": "ул. Новая 5"}, headers=h).json()["address"] == "ул. Новая 5"


def test_sms_limit(client, monkeypatch):
    from app import main
    monkeypatch.setattr(main, "SMS_LIMIT", 3)
    codes = [client.post("/api/auth/request-otp", json={"phone": "+996700600007"}) for _ in range(4)]
    assert [r.status_code for r in codes] == [200, 200, 200, 429] and "через 10 мин" in codes[3].json()["detail"]
    assert client.post("/api/auth/request-otp", json={"phone": "+996700600008"}).status_code == 200  # другие номера не задеты
